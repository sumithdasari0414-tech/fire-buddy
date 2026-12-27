const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const MAX_ATTEMPTS = 8;
const MAX_RETRY_DELAY_MS = 5 * 60 * 1000;

export type OutboxState = 'pending' | 'leased' | 'delivered' | 'dead-letter';
export type OutboxFailureClass = 'timeout' | 'rate_limited' | 'unavailable' | 'invalid_request' | 'forbidden';

export interface ProviderOutboxRecord {
  readonly id: string;
  readonly idempotencyKey: string;
  readonly requestFingerprint: string;
  readonly provider: 'maps' | 'places' | 'translation' | 'firms' | 'notification';
  readonly action: string;
  readonly resourceId: string;
  readonly state: OutboxState;
  readonly attemptCount: number;
  readonly maxAttempts: number;
  readonly nextAttemptAt: number;
  readonly leaseOwner?: string;
  readonly leaseExpiresAt?: number;
  readonly lastFailure?: OutboxFailureClass;
  readonly createdAt: number;
  readonly updatedAt: number;
}
export type EnqueueResult =
  | { readonly ok: true; readonly created: true; readonly record: ProviderOutboxRecord }
  | { readonly ok: true; readonly replay: true; readonly record: ProviderOutboxRecord }
  | { readonly ok: false; readonly code: 'idempotency_conflict' | 'invalid_record' };

export function createOutboxRecord(input: {
  id: string; idempotencyKey: string; requestFingerprint: string;
  provider: ProviderOutboxRecord['provider']; action: string; resourceId: string;
  now: number; maxAttempts?: number;
}): ProviderOutboxRecord | null {
  const maxAttempts = input.maxAttempts ?? 5;
  if (![input.id, input.idempotencyKey, input.requestFingerprint, input.action, input.resourceId]
    .every((value) => typeof value === 'string' && SAFE_ID.test(value))
    || !['maps', 'places', 'translation', 'firms', 'notification'].includes(input.provider)
    || !Number.isFinite(input.now) || input.now < 0
    || !Number.isSafeInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > MAX_ATTEMPTS) return null;
  return Object.freeze({
    id: input.id,
    idempotencyKey: input.idempotencyKey,
    requestFingerprint: input.requestFingerprint,
    provider: input.provider,
    action: input.action,
    resourceId: input.resourceId,
    state: 'pending',
    attemptCount: 0,
    maxAttempts,
    nextAttemptAt: input.now,
    createdAt: input.now,
    updatedAt: input.now,
  });
}

/** Idempotency comparison is deterministic; changed request content never reuses an outbox entry. */
export function enqueueOutbox(
  existing: ProviderOutboxRecord | null,
  proposed: ProviderOutboxRecord,
): EnqueueResult {
  if (!proposed || proposed.state !== 'pending' || proposed.attemptCount !== 0
    || !SAFE_ID.test(proposed.idempotencyKey) || !SAFE_ID.test(proposed.requestFingerprint)) {
    return { ok: false, code: 'invalid_record' };
  }
  if (!existing) return { ok: true, created: true, record: proposed };
  if (existing.idempotencyKey !== proposed.idempotencyKey
    || existing.requestFingerprint !== proposed.requestFingerprint
    || existing.resourceId !== proposed.resourceId || existing.action !== proposed.action) {
    return { ok: false, code: 'idempotency_conflict' };
  }
  return { ok: true, replay: true, record: existing };
}

export function claimOutboxDelivery(
  record: ProviderOutboxRecord,
  workerId: string,
  now: number,
  leaseMs = 30_000,
): ProviderOutboxRecord | null {
  if (!record || !SAFE_ID.test(workerId) || !Number.isFinite(now) || now < 0
    || !Number.isSafeInteger(leaseMs) || leaseMs < 1000 || leaseMs > 120_000
    || record.state === 'delivered' || record.state === 'dead-letter'
    || record.attemptCount >= record.maxAttempts || record.nextAttemptAt > now
    || (record.state === 'leased' && (record.leaseExpiresAt ?? Number.POSITIVE_INFINITY) > now)) return null;
  return Object.freeze({
    ...record,
    state: 'leased',
    attemptCount: record.attemptCount + 1,
    leaseOwner: workerId,
    leaseExpiresAt: now + leaseMs,
    updatedAt: now,
  });
}

function ownsLiveLease(record: ProviderOutboxRecord, workerId: string, now: number): boolean {
  return record.state === 'leased' && record.leaseOwner === workerId
    && Number.isFinite(record.leaseExpiresAt) && (record.leaseExpiresAt as number) > now;
}

export function completeOutboxDelivery(
  record: ProviderOutboxRecord,
  workerId: string,
  now: number,
): ProviderOutboxRecord | null {
  if (!ownsLiveLease(record, workerId, now)) return null;
  const { leaseOwner: _leaseOwner, leaseExpiresAt: _leaseExpiresAt, ...base } = record;
  return Object.freeze({ ...base, state: 'delivered', updatedAt: now });
}

export function failOutboxDelivery(
  record: ProviderOutboxRecord,
  workerId: string,
  failure: OutboxFailureClass,
  now: number,
): ProviderOutboxRecord | null {
  if (!ownsLiveLease(record, workerId, now)) return null;
  const retryable = ['timeout', 'rate_limited', 'unavailable'].includes(failure);
  const canRetry = retryable && record.attemptCount < record.maxAttempts;
  const { leaseOwner: _leaseOwner, leaseExpiresAt: _leaseExpiresAt, ...base } = record;
  if (!canRetry) {
    return Object.freeze({ ...base, state: 'dead-letter', lastFailure: failure, updatedAt: now });
  }
  const delay = Math.min(MAX_RETRY_DELAY_MS, 1000 * 2 ** Math.min(record.attemptCount - 1, 8));
  return Object.freeze({
    ...base,
    state: 'pending',
    nextAttemptAt: now + delay,
    lastFailure: failure,
    updatedAt: now,
  });
}

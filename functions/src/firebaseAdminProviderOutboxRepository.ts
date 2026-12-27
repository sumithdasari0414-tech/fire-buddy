import type { Firestore } from 'firebase-admin/firestore';
import {
  claimOutboxDelivery,
  completeOutboxDelivery,
  enqueueOutbox,
  failOutboxDelivery,
  createOutboxRecord,
  type EnqueueResult,
  type OutboxFailureClass,
  type ProviderOutboxRecord,
} from './providerOutboxContract';

const PROVIDERS: readonly ProviderOutboxRecord['provider'][] = [
  'maps', 'places', 'translation', 'firms', 'notification',
];
const STATES: readonly ProviderOutboxRecord['state'][] = [
  'pending', 'leased', 'delivered', 'dead-letter',
];
const FAILURES: readonly OutboxFailureClass[] = [
  'timeout', 'rate_limited', 'unavailable', 'invalid_request', 'forbidden',
];
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

function parseRecord(value: unknown, expectedIdempotencyKey: string): ProviderOutboxRecord | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const r = value as Record<string, unknown>;
  if (
    typeof r.id !== 'string' || !SAFE_ID.test(r.id)
    || typeof r.idempotencyKey !== 'string' || !SAFE_ID.test(r.idempotencyKey)
    || r.idempotencyKey !== expectedIdempotencyKey
    || typeof r.requestFingerprint !== 'string' || !SAFE_ID.test(r.requestFingerprint)
    || typeof r.provider !== 'string' || !PROVIDERS.includes(r.provider as ProviderOutboxRecord['provider'])
    || typeof r.action !== 'string' || !SAFE_ID.test(r.action)
    || typeof r.resourceId !== 'string' || !SAFE_ID.test(r.resourceId)
    || typeof r.state !== 'string' || !STATES.includes(r.state as ProviderOutboxRecord['state'])
    || !Number.isSafeInteger(r.attemptCount) || Number(r.attemptCount) < 0
    || !Number.isSafeInteger(r.maxAttempts) || Number(r.maxAttempts) < 1 || Number(r.maxAttempts) > 8
    || Number(r.attemptCount) > Number(r.maxAttempts)
    || !Number.isFinite(r.nextAttemptAt) || Number(r.nextAttemptAt) < 0
    || !Number.isFinite(r.createdAt) || Number(r.createdAt) < 0
    || !Number.isFinite(r.updatedAt) || Number(r.updatedAt) < 0
    || (r.lastFailure !== undefined && (typeof r.lastFailure !== 'string'
      || !FAILURES.includes(r.lastFailure as OutboxFailureClass)))
  ) return null;
  if (r.state === 'leased') {
    if (typeof r.leaseOwner !== 'string' || !SAFE_ID.test(r.leaseOwner)
      || !Number.isFinite(r.leaseExpiresAt) || Number(r.leaseExpiresAt) < 0) return null;
  } else if (r.leaseOwner !== undefined || r.leaseExpiresAt !== undefined) {
    return null;
  }
  const parsed: ProviderOutboxRecord = {
    id: r.id as string,
    idempotencyKey: r.idempotencyKey as string,
    requestFingerprint: r.requestFingerprint as string,
    provider: r.provider as ProviderOutboxRecord['provider'],
    action: r.action as string,
    resourceId: r.resourceId as string,
    state: r.state as ProviderOutboxRecord['state'],
    attemptCount: r.attemptCount as number,
    maxAttempts: r.maxAttempts as number,
    nextAttemptAt: r.nextAttemptAt as number,
    createdAt: r.createdAt as number,
    updatedAt: r.updatedAt as number,
    ...(r.leaseOwner === undefined ? {} : { leaseOwner: r.leaseOwner as string }),
    ...(r.leaseExpiresAt === undefined ? {} : { leaseExpiresAt: r.leaseExpiresAt as number }),
    ...(r.lastFailure === undefined ? {} : { lastFailure: r.lastFailure as OutboxFailureClass }),
  };
  return Object.freeze(parsed);
}

/**
 * Durable Firestore transaction adapter for the inert outbox state machine.
 * It does not send provider requests, expose a callable, or activate a worker.
 */
export class FirebaseAdminProviderOutboxRepository {
  constructor(private readonly firestore: Firestore) {}

  async enqueue(record: ProviderOutboxRecord): Promise<EnqueueResult> {
    const ref = this.firestore.collection('providerOutbox').doc(record.idempotencyKey);
    return this.firestore.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      const existing = snapshot.exists ? parseRecord(snapshot.data(), record.idempotencyKey) : null;
      if (snapshot.exists && !existing) return { ok: false, code: 'invalid_record' } as const;
      const result = enqueueOutbox(existing, record);
      if (result.ok && 'created' in result && result.created) tx.create(ref, record);
      return result;
    });
  }

  async claim(idempotencyKey: string, workerId: string, now: number, leaseMs = 30_000) {
    const ref = this.firestore.collection('providerOutbox').doc(idempotencyKey);
    return this.firestore.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists) return null;
      const record = parseRecord(snapshot.data(), idempotencyKey);
      if (!record) return null;
      const claimed = claimOutboxDelivery(record, workerId, now, leaseMs);
      if (claimed) tx.set(ref, { ...claimed });
      return claimed;
    });
  }

  async complete(idempotencyKey: string, workerId: string, now: number) {
    const ref = this.firestore.collection('providerOutbox').doc(idempotencyKey);
    return this.firestore.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists) return null;
      const record = parseRecord(snapshot.data(), idempotencyKey);
      if (!record) return null;
      const completed = completeOutboxDelivery(record, workerId, now);
      if (completed) tx.set(ref, { ...completed });
      return completed;
    });
  }

  async fail(
    idempotencyKey: string,
    workerId: string,
    failure: OutboxFailureClass,
    now: number,
  ) {
    const ref = this.firestore.collection('providerOutbox').doc(idempotencyKey);
    return this.firestore.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists) return null;
      const record = parseRecord(snapshot.data(), idempotencyKey);
      if (!record) return null;
      const updated = failOutboxDelivery(record, workerId, failure, now);
      if (updated) tx.set(ref, { ...updated });
      return updated;
    });
  }
}

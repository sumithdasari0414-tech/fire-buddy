import { FieldValue, type Firestore } from 'firebase-admin/firestore';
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

const FAILURES: readonly OutboxFailureClass[] = [
  'timeout', 'rate_limited', 'unavailable', 'invalid_request', 'forbidden',
];
function parseRecord(value: unknown): ProviderOutboxRecord | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const r = value as Record<string, unknown>;
  const base = createOutboxRecord({
    id: String(r.id ?? ''),
    idempotencyKey: String(r.idempotencyKey ?? ''),
    requestFingerprint: String(r.requestFingerprint ?? ''),
    provider: r.provider as ProviderOutboxRecord['provider'],
    action: String(r.action ?? ''),
    resourceId: String(r.resourceId ?? ''),
    now: Number(r.createdAt),
    maxAttempts: Number(r.maxAttempts),
  });
  if (!base || !['pending', 'leased', 'delivered', 'dead-letter'].includes(String(r.state))
    || !Number.isSafeInteger(r.attemptCount) || Number(r.attemptCount) < 0
    || Number(r.attemptCount) > Number(r.maxAttempts)
    || !Number.isFinite(r.nextAttemptAt) || !Number.isFinite(r.updatedAt)
    || (r.lastFailure !== undefined && !FAILURES.includes(r.lastFailure as OutboxFailureClass))) return null;
  if (r.state === 'leased' && (typeof r.leaseOwner !== 'string' || !Number.isFinite(r.leaseExpiresAt))) return null;
  if (r.state !== 'leased' && (r.leaseOwner !== undefined || r.leaseExpiresAt !== undefined)) return null;
  return r as unknown as ProviderOutboxRecord;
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
      const existing = snapshot.exists ? parseRecord(snapshot.data()) : null;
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
      const record = parseRecord(snapshot.data());
      if (!record) return null;
      const claimed = claimOutboxDelivery(record, workerId, now, leaseMs);
      if (claimed) tx.update(ref, {
        state: claimed.state,
        attemptCount: claimed.attemptCount,
        leaseOwner: claimed.leaseOwner,
        leaseExpiresAt: claimed.leaseExpiresAt,
        updatedAt: claimed.updatedAt,
      });
      return claimed;
    });
  }

  async complete(idempotencyKey: string, workerId: string, now: number) {
    const ref = this.firestore.collection('providerOutbox').doc(idempotencyKey);
    return this.firestore.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists) return null;
      const record = parseRecord(snapshot.data());
      if (!record) return null;
      const completed = completeOutboxDelivery(record, workerId, now);
      if (completed) tx.update(ref, {
        state: completed.state,
        updatedAt: completed.updatedAt,
        leaseOwner: FieldValue.delete(),
        leaseExpiresAt: FieldValue.delete(),
      });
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
      const record = parseRecord(snapshot.data());
      if (!record) return null;
      const updated = failOutboxDelivery(record, workerId, failure, now);
      if (updated) tx.update(ref, {
        state: updated.state,
        nextAttemptAt: updated.nextAttemptAt,
        lastFailure: updated.lastFailure,
        updatedAt: updated.updatedAt,
        leaseOwner: FieldValue.delete(),
        leaseExpiresAt: FieldValue.delete(),
      });
      return updated;
    });
  }
}

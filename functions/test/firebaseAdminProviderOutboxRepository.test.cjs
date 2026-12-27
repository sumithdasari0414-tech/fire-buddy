const test = require('node:test');
const assert = require('node:assert/strict');
const { FirebaseAdminProviderOutboxRepository } = require('../lib/firebaseAdminProviderOutboxRepository');
const { createOutboxRecord } = require('../lib/providerOutboxContract');

class FakeFirestore {
  constructor() { this.documents = new Map(); }
  collection(name) {
    return { doc: (id) => ({ path: `${name}/${id}`, id }) };
  }
  async runTransaction(work) {
    const working = new Map([...this.documents].map(([path, value]) => [path, structuredClone(value)]));
    const tx = {
      get: async (ref) => {
        const value = working.get(ref.path);
        return { exists: value !== undefined, data: () => value === undefined ? undefined : structuredClone(value) };
      },
      create: (ref, value) => {
        if (working.has(ref.path)) throw new Error('already-exists');
        working.set(ref.path, structuredClone(value));
      },
      set: (ref, value) => { working.set(ref.path, structuredClone(value)); },
      update: (ref, value) => {
        if (!working.has(ref.path)) throw new Error('not-found');
        working.set(ref.path, structuredClone(value));
      },
    };
    const result = await work(tx);
    this.documents = working;
    return result;
  }
}
const record = () => createOutboxRecord({
  id: 'outbox-a', idempotencyKey: 'idem-a', requestFingerprint: 'fingerprint-a',
  provider: 'maps', action: 'route.lookup', resourceId: 'incident-a', now: 1000,
});

test('Firestore outbox persists one idempotent record and rejects changed request content', async () => {
  const db = new FakeFirestore();
  const repository = new FirebaseAdminProviderOutboxRepository(db);
  assert.equal((await repository.enqueue(record())).created, true);
  assert.equal((await repository.enqueue(record())).replay, true);
  const collision = createOutboxRecord({
    id: 'outbox-a', idempotencyKey: 'idem-a', requestFingerprint: 'different-fingerprint',
    provider: 'maps', action: 'route.lookup', resourceId: 'incident-a', now: 1000,
  });
  assert.deepEqual(await repository.enqueue(collision), { ok: false, code: 'idempotency_conflict' });
  assert.equal(db.documents.size, 1);
});

test('Firestore transaction lease prevents duplicate claims and allows one completion', async () => {
  const db = new FakeFirestore();
  const repository = new FirebaseAdminProviderOutboxRepository(db);
  await repository.enqueue(record());
  const claimed = await repository.claim('idem-a', 'worker-a', 1000);
  assert.equal(claimed.state, 'leased');
  assert.equal(await repository.claim('idem-a', 'worker-b', 1001), null);
  const completed = await repository.complete('idem-a', 'worker-a', 1100);
  assert.equal(completed.state, 'delivered');
  assert.equal(await repository.claim('idem-a', 'worker-b', 40_000), null);
});

test('Firestore outbox records retry bounded failures and expose terminal dead-letter state', async () => {
  const db = new FakeFirestore();
  const repository = new FirebaseAdminProviderOutboxRepository(db);
  await repository.enqueue(record());
  await repository.claim('idem-a', 'worker-a', 1000);
  const retry = await repository.fail('idem-a', 'worker-a', 'timeout', 2000);
  assert.equal(retry.state, 'pending');
  assert.equal(retry.nextAttemptAt, 3000);
  await repository.claim('idem-a', 'worker-a', 3000);
  const dead = await repository.fail('idem-a', 'worker-a', 'forbidden', 4000);
  assert.equal(dead.state, 'dead-letter');
  assert.equal(db.documents.get('providerOutbox/idem-a').lastFailure, 'forbidden');
});

test('Firestore adapter fails closed on malformed persisted outbox records', async () => {
  const db = new FakeFirestore();
  db.documents.set('providerOutbox/idem-a', { state: 'leased', attemptCount: 'not-a-number' });
  const repository = new FirebaseAdminProviderOutboxRepository(db);
  assert.equal(await repository.claim('idem-a', 'worker-a', 1000), null);
});

test('Firestore adapter rejects coerced fields and document/key identity mismatch', async () => {
  const db = new FakeFirestore();
  db.documents.set('providerOutbox/idem-a', {
    ...record(), id: 42,
  });
  const repository = new FirebaseAdminProviderOutboxRepository(db);
  assert.equal(await repository.claim('idem-a', 'worker-a', 1000), null);

  db.documents.set('providerOutbox/idem-a', {
    ...record(), idempotencyKey: 'idem-other',
  });
  assert.equal(await repository.claim('idem-a', 'worker-a', 1000), null);
});

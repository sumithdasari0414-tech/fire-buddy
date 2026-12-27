const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createOutboxRecord, enqueueOutbox, claimOutboxDelivery,
  completeOutboxDelivery, failOutboxDelivery,
} = require('../lib/providerOutboxContract');

const input = {
  id: 'outbox-1', idempotencyKey: 'idem-1', requestFingerprint: 'fingerprint-1',
  provider: 'maps', action: 'route.lookup', resourceId: 'incident-1', now: 1000,
};
test('outbox creation validates bounded identifiers and retry count', () => {
  assert.equal(createOutboxRecord({ ...input, id: '../path' }), null);
  assert.equal(createOutboxRecord({ ...input, maxAttempts: 99 }), null);
  assert.equal(createOutboxRecord(input).state, 'pending');
});
test('enqueue replays identical request and rejects idempotency content collision', () => {
  const first = createOutboxRecord(input);
  assert.equal(enqueueOutbox(null, first).created, true);
  assert.equal(enqueueOutbox(first, createOutboxRecord(input)).replay, true);
  assert.deepEqual(enqueueOutbox(first, createOutboxRecord({ ...input, requestFingerprint: 'fingerprint-2' })), {
    ok: false, code: 'idempotency_conflict',
  });
});
test('a single worker claims a due record and a second worker cannot claim a live lease', () => {
  const record = createOutboxRecord(input);
  const claimed = claimOutboxDelivery(record, 'worker-a', 1000);
  assert.equal(claimed.state, 'leased');
  assert.equal(claimed.attemptCount, 1);
  assert.equal(claimOutboxDelivery(claimed, 'worker-b', 1001), null);
  assert.equal(claimOutboxDelivery(claimed, 'worker-b', 31_000)?.state, 'leased');
});
test('retryable failure returns to pending with bounded backoff; permanent or exhausted failure dead-letters', () => {
  const claimed = claimOutboxDelivery(createOutboxRecord(input), 'worker-a', 1000);
  const retry = failOutboxDelivery(claimed, 'worker-a', 'timeout', 2000);
  assert.equal(retry.state, 'pending');
  assert.equal(retry.nextAttemptAt, 3000);
  const reclaimed = claimOutboxDelivery(retry, 'worker-a', 3000);
  const dead = failOutboxDelivery(reclaimed, 'worker-a', 'forbidden', 4000);
  assert.equal(dead.state, 'dead-letter');

  let exhausted = createOutboxRecord({ ...input, maxAttempts: 1 });
  exhausted = claimOutboxDelivery(exhausted, 'worker-a', 1000);
  exhausted = failOutboxDelivery(exhausted, 'worker-a', 'unavailable', 2000);
  assert.equal(exhausted.state, 'dead-letter');
});
test('only the current live lease owner can mark a delivery complete or failed', () => {
  const claimed = claimOutboxDelivery(createOutboxRecord(input), 'worker-a', 1000);
  assert.equal(completeOutboxDelivery(claimed, 'worker-b', 1100), null);
  assert.equal(failOutboxDelivery(claimed, 'worker-b', 'timeout', 1100), null);
  assert.equal(completeOutboxDelivery(claimed, 'worker-a', 1100).state, 'delivered');
  assert.equal(completeOutboxDelivery(claimed, 'worker-a', 31_000), null);
});

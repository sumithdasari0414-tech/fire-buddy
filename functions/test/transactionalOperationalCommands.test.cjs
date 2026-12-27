const test = require('node:test');
const assert = require('node:assert/strict');
const { TransactionalOperationalCommands } = require('../lib/transactionalOperationalCommands');

class InMemoryTransactionRunner {
  constructor(documents = []) {
    this.documents = new Map(documents.map(([path, value]) => [path, structuredClone(value)]));
    this.failPath = null;
  }

  async runTransaction(work) {
    const working = new Map([...this.documents].map(([path, value]) => [path, structuredClone(value)]));
    const tx = {
      get: async (path) => working.has(path) ? structuredClone(working.get(path)) : null,
      findStaffMembershipsByUid: async () => [],
      create: (path, value) => {
        if (this.failPath === path) throw new Error('synthetic transaction write failure');
        if (working.has(path)) throw new Error('document-already-exists');
        working.set(path, structuredClone(value));
      },
      update: (path, patch) => {
        if (!working.has(path)) throw new Error('document-not-found');
        working.set(path, { ...working.get(path), ...structuredClone(patch) });
      },
    };
    const result = await work(tx);
    this.documents = working;
    return result;
  }
}

const actorA = {
  uid: 'dispatcher-a', role: 'dispatcher', organizationId: 'department-a',
  stationIds: ['station-a'], membershipActive: true,
};
const actorB = {
  uid: 'dispatcher-b', role: 'dispatcher', organizationId: 'department-a',
  stationIds: ['station-a'], membershipActive: true,
};
const incident = {
  provenance: 'verified-backend', organizationId: 'department-a',
  stationId: 'station-a', status: 'assigned', version: 1,
};
const dispatch = (overrides = {}) => ({
  provenance: 'verified-backend', organizationId: 'department-a',
  stationId: 'station-a', incidentId: 'incident-a', incidentVersion: 1,
  status: 'draft', version: 1, ...overrides,
});
function createService(store) {
  let next = 0;
  return new TransactionalOperationalCommands(store, () => `event-${String(++next).padStart(3, '0')}`);
}
function seed(overrides = {}) {
  return new InMemoryTransactionRunner([
    ['incidents/incident-a', { ...incident }],
    ['dispatches/dispatch-a', dispatch(overrides)],
  ]);
}
function command(actor, action, overrides = {}) {
  return {
    actor, dispatchId: 'dispatch-a',
    expectedDispatchVersion: overrides.expectedDispatchVersion ?? 1,
    expectedIncidentVersion: overrides.expectedIncidentVersion ?? 1,
    action, reason: overrides.reason ?? 'Reviewed operational decision',
    idempotencyKey: overrides.idempotencyKey ?? 'dispatch-request-key-001',
  };
}

test('request-approval records the requesting actor and audit/event atomically', async () => {
  const store = seed();
  const result = await createService(store).executeDispatchCommand(command(actorA, 'request-approval'));
  assert.deepEqual(result, { ok: true, id: 'dispatch-a', version: 2 });
  const saved = store.documents.get('dispatches/dispatch-a');
  assert.equal(saved.status, 'pending-approval');
  assert.equal(saved.approvalRequestedByUid, actorA.uid);
  assert.equal(typeof saved.approvalRequestedAt, 'string');
  assert.equal(store.documents.get('dispatchEvents/event-001').actorUid, actorA.uid);
  assert.equal(store.documents.get('auditLogs/event-001').action, 'dispatch.request-approval');
  assert.equal(store.documents.get('dispatchIdempotency/dispatch-request-key-001').resultingVersion, 2);
});

test('the same actor cannot approve the dispatch they requested', async () => {
  const store = seed({ status: 'pending-approval', version: 2, approvalRequestedByUid: actorA.uid });
  const before = new Map(store.documents);
  const result = await createService(store).executeDispatchCommand(command(actorA, 'approve', {
    expectedDispatchVersion: 2,
    idempotencyKey: 'dispatch-approval-key-001',
  }));
  assert.deepEqual(result, { ok: false, code: 'permission-denied' });
  assert.deepEqual(store.documents, before);
});

test('approval fails closed when legacy dispatch lacks a requester identity', async () => {
  const store = seed({ status: 'pending-approval', version: 2 });
  const result = await createService(store).executeDispatchCommand(command(actorB, 'approve', {
    expectedDispatchVersion: 2,
    idempotencyKey: 'dispatch-approval-key-002',
  }));
  assert.deepEqual(result, { ok: false, code: 'permission-denied' });
});

test('a different authorized actor can approve a pending request', async () => {
  const store = seed({ status: 'pending-approval', version: 2, approvalRequestedByUid: actorA.uid });
  const result = await createService(store).executeDispatchCommand(command(actorB, 'approve', {
    expectedDispatchVersion: 2,
    idempotencyKey: 'dispatch-approval-key-003',
  }));
  assert.deepEqual(result, { ok: true, id: 'dispatch-a', version: 3 });
  const saved = store.documents.get('dispatches/dispatch-a');
  assert.equal(saved.status, 'approved');
  assert.equal(saved.approvedByUid, actorB.uid);
  assert.equal(typeof saved.approvedAt, 'string');
});

test('dispatch and incident must have the exact same station, not merely the same organization', async () => {
  const store = seed();
  store.documents.set('incidents/incident-a', { ...incident, stationId: 'station-b' });
  const result = await createService(store).executeDispatchCommand(command(actorA, 'request-approval'));
  assert.deepEqual(result, { ok: false, code: 'permission-denied' });
  assert.equal(store.documents.get('dispatches/dispatch-a').status, 'draft');
});

test('dispatch with missing or malformed station scope fails closed', async () => {
  for (const stationId of [null, undefined, '../station-a']) {
    const store = seed({ stationId });
    const result = await createService(store).executeDispatchCommand(command(actorA, 'request-approval'));
    assert.deepEqual(result, { ok: false, code: 'permission-denied' });
  }
});

test('same idempotency key replays the exact original request without a second event', async () => {
  const store = seed();
  const service = createService(store);
  const input = command(actorA, 'request-approval');
  const first = await service.executeDispatchCommand(input);
  const replay = await service.executeDispatchCommand(input);
  assert.deepEqual(first, { ok: true, id: 'dispatch-a', version: 2 });
  assert.deepEqual(replay, { ok: true, id: 'dispatch-a', version: 2, idempotentReplay: true });
  assert.equal([...store.documents.keys()].filter((path) => path.startsWith('dispatchEvents/')).length, 1);
});

test('reusing an idempotency key with different command content conflicts', async () => {
  const store = seed();
  const service = createService(store);
  await service.executeDispatchCommand(command(actorA, 'request-approval'));
  const result = await service.executeDispatchCommand(command(actorA, 'request-approval', {
    reason: 'A materially different approval request',
  }));
  assert.deepEqual(result, { ok: false, code: 'conflict' });
});

test('audit write failure rolls back dispatch state, event and idempotency reservation', async () => {
  const store = seed();
  store.failPath = 'auditLogs/event-001';
  const service = createService(store);
  await assert.rejects(
    service.executeDispatchCommand(command(actorA, 'request-approval')),
    /synthetic transaction write failure/,
  );
  assert.equal(store.documents.get('dispatches/dispatch-a').status, 'draft');
  assert.equal(store.documents.has('dispatchEvents/event-001'), false);
  assert.equal(store.documents.has('dispatchIdempotency/dispatch-request-key-001'), false);
});

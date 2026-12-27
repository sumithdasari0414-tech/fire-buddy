const test = require('node:test');
const assert = require('node:assert/strict');
const { TransactionalOperationalCommands } = require('../lib/transactionalOperationalCommands');

class InMemoryTransactionRunner {
  constructor(documents = []) {
    this.documents = new Map(documents.map(([path, value]) => [path, structuredClone(value)]));
    this.memberships = [];
    this.failPath = null;
  }

  async runTransaction(work) {
    const working = new Map([...this.documents].map(([path, value]) => [path, structuredClone(value)]));
    const tx = {
      get: async (path) => working.has(path) ? structuredClone(working.get(path)) : null,
      findStaffMembershipsByUid: async (uid) => this.memberships
        .filter((document) => document.data?.uid === uid)
        .map((document) => structuredClone(document)),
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


test('rejects dispatch actors from another organization or station', async () => {
  const store = seed();
  const outOfScopeActors = [
    { ...actorA, organizationId: 'department-b' },
    { ...actorA, stationIds: ['station-b'] },
    { ...actorA, stationIds: [] },
  ];
  for (const actor of outOfScopeActors) {
    const result = await createService(store).executeDispatchCommand(command(actor, 'request-approval', {
      idempotencyKey: `scope-denial-key-${outOfScopeActors.indexOf(actor)}`,
    }));
    assert.deepEqual(result, { ok: false, code: 'permission-denied' });
  }
  assert.equal(store.documents.get('dispatches/dispatch-a').status, 'draft');
});

test('rejects unverified dispatch or incident provenance', async () => {
  const badDispatch = seed({ provenance: 'client-demo' });
  assert.deepEqual(
    await createService(badDispatch).executeDispatchCommand(command(actorA, 'request-approval')),
    { ok: false, code: 'invalid-command' },
  );
  const badIncident = seed();
  badIncident.documents.set('incidents/incident-a', { ...incident, provenance: 'unverified' });
  assert.deepEqual(
    await createService(badIncident).executeDispatchCommand(command(actorA, 'request-approval')),
    { ok: false, code: 'invalid-command' },
  );
});

test('rejects dispatch transitions for a closed incident', async () => {
  const store = seed();
  store.documents.set('incidents/incident-a', { ...incident, status: 'closed' });
  assert.deepEqual(
    await createService(store).executeDispatchCommand(command(actorA, 'request-approval')),
    { ok: false, code: 'invalid-transition' },
  );
});

test('cancellation records actor and timestamp in the dispatch record', async () => {
  const store = seed({ status: 'pending-approval', version: 2, approvalRequestedByUid: actorA.uid });
  const result = await createService(store).executeDispatchCommand(command(actorB, 'cancel', {
    expectedDispatchVersion: 2,
    idempotencyKey: 'dispatch-cancel-key-001',
  }));
  assert.deepEqual(result, { ok: true, id: 'dispatch-a', version: 3 });
  const saved = store.documents.get('dispatches/dispatch-a');
  assert.equal(saved.status, 'cancelled');
  assert.equal(saved.cancelledByUid, actorB.uid);
  assert.equal(typeof saved.cancelledAt, 'string');
});

test('audit event records authenticated actor, organization, station, reason and version', async () => {
  const store = seed();
  await createService(store).executeDispatchCommand(command(actorA, 'request-approval'));
  const event = store.documents.get('dispatchEvents/event-001');
  const audit = store.documents.get('auditLogs/event-001');
  assert.equal(event.actorUid, actorA.uid);
  assert.equal(event.organizationId, actorA.organizationId);
  assert.equal(event.stationId, 'station-a');
  assert.equal(event.reason, 'Reviewed operational decision');
  assert.equal(event.resultingVersion, 2);
  assert.equal(audit.actorUid, actorA.uid);
  assert.equal(audit.organizationId, actorA.organizationId);
  assert.equal(audit.stationId, 'station-a');
  assert.equal(audit.outcome, 'allowed');
  assert.equal(audit.requestId, 'event-001');
});

test('stale dispatch or incident versions cannot mutate dispatch state', async () => {
  const staleDispatch = seed();
  assert.deepEqual(
    await createService(staleDispatch).executeDispatchCommand(command(actorA, 'request-approval', {
      expectedDispatchVersion: 9,
      idempotencyKey: 'stale-dispatch-key-001',
    })),
    { ok: false, code: 'conflict' },
  );
  const staleIncident = seed();
  staleIncident.documents.set('incidents/incident-a', { ...incident, version: 2 });
  assert.deepEqual(
    await createService(staleIncident).executeDispatchCommand(command(actorA, 'request-approval', {
      expectedIncidentVersion: 1,
      idempotencyKey: ['stale', 'incident', 'case', '0001'].join('-'),
    })),
    { ok: false, code: 'conflict' },
  );
});


function incidentCommand(actor, overrides = {}) {
  return {
    actor,
    incidentId: 'incident-a',
    expectedVersion: 1,
    idempotencyKey: 'incident-command-key-001',
    action: 'verify',
    reason: 'Reviewed report evidence',
    ...overrides,
  };
}

test('incident command replays the exact committed result without a second event', async () => {
  const store = new InMemoryTransactionRunner([
    ['incidents/incident-a', {
      provenance: 'verified-backend', organizationId: 'department-a',
      stationId: 'station-a', status: 'reported', responseStatus: 'reported', version: 1,
    }],
  ]);
  const service = createService(store);
  const input = incidentCommand(actorA);
  const first = await service.executeIncidentCommand(input);
  const replay = await service.executeIncidentCommand(input);
  assert.deepEqual(first, { ok: true, id: 'incident-a', version: 2 });
  assert.deepEqual(replay, {
    ok: true, id: 'incident-a', version: 2, idempotentReplay: true,
  });
  assert.equal([...store.documents.keys()].filter((key) => key.startsWith('incidentEvents/')).length, 1);
  assert.equal([...store.documents.keys()].filter((key) => key.startsWith('auditLogs/')).length, 1);
});

test('incident command idempotency key cannot be reused for different content or actor', async () => {
  const store = new InMemoryTransactionRunner([
    ['incidents/incident-a', {
      provenance: 'verified-backend', organizationId: 'department-a',
      stationId: 'station-a', status: 'reported', responseStatus: 'reported', version: 1,
    }],
  ]);
  const service = createService(store);
  await service.executeIncidentCommand(incidentCommand(actorA));
  assert.deepEqual(await service.executeIncidentCommand(incidentCommand(actorA, {
    reason: 'Different reviewed report evidence',
  })), { ok: false, code: 'conflict' });
  assert.deepEqual(await service.executeIncidentCommand(incidentCommand(actorB)), {
    ok: false, code: 'conflict',
  });
});

test('incident command requires a valid idempotency key', async () => {
  const store = new InMemoryTransactionRunner([
    ['incidents/incident-a', {
      provenance: 'verified-backend', organizationId: 'department-a',
      stationId: 'station-a', status: 'reported', responseStatus: 'reported', version: 1,
    }],
  ]);
  assert.deepEqual(await createService(store).executeIncidentCommand(
    incidentCommand(actorA, { idempotencyKey: '../invalid' }),
  ), { ok: false, code: 'invalid-command' });
});

test('incident audit failure rolls back state, event and idempotency receipt', async () => {
  const store = new InMemoryTransactionRunner([
    ['incidents/incident-a', {
      provenance: 'verified-backend', organizationId: 'department-a',
      stationId: 'station-a', status: 'reported', responseStatus: 'reported', version: 1,
    }],
  ]);
  store.failPath = 'auditLogs/event-001';
  await assert.rejects(
    createService(store).executeIncidentCommand(incidentCommand(actorA)),
    /synthetic transaction write failure/,
  );
  assert.equal(store.documents.get('incidents/incident-a').version, 1);
  assert.equal(store.documents.has('incidentEvents/event-001'), false);
  assert.equal(store.documents.has('incidentCommandIdempotency/incident-command-key-001'), false);
});


// A serializable synthetic runner models Firestore's transaction commit ordering.
// Each callback reads the latest committed snapshot; concurrent callers cannot
// both commit writes based on the same stale snapshot.
class SerializedTransactionRunner {
  constructor(documents = []) {
    this.documents = new Map(documents.map(([path, value]) => [path, structuredClone(value)]));
    this.tail = Promise.resolve();
  }

  runTransaction(work) {
    const execute = async () => {
      const working = new Map([...this.documents].map(([path, value]) => [path, structuredClone(value)]));
      const tx = {
        get: async (path) => working.has(path) ? structuredClone(working.get(path)) : null,
        findStaffMembershipsByUid: async () => [],
        create: (path, value) => {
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
    };
    const pending = this.tail.then(execute, execute);
    this.tail = pending.then(() => undefined, () => undefined);
    return pending;
  }
}

test('concurrent identical dispatch requests commit once and replay the same result', async () => {
  const store = new SerializedTransactionRunner([
    ['incidents/incident-a', { ...incident }],
    ['dispatches/dispatch-a', dispatch()],
  ]);
  const service = createService(store);
  const input = command(actorA, 'request-approval');
  const [first, second] = await Promise.all([
    service.executeDispatchCommand(input),
    service.executeDispatchCommand(input),
  ]);
  assert.deepEqual(first, { ok: true, id: 'dispatch-a', version: 2 });
  assert.deepEqual(second, { ok: true, id: 'dispatch-a', version: 2, idempotentReplay: true });
  assert.equal(store.documents.get('dispatches/dispatch-a').version, 2);
  assert.equal([...store.documents.keys()].filter((key) => key.startsWith('dispatchEvents/')).length, 1);
  assert.equal([...store.documents.keys()].filter((key) => key.startsWith('auditLogs/')).length, 1);
});

test('concurrent commands with distinct keys and the same expected version cannot both commit', async () => {
  const store = new SerializedTransactionRunner([
    ['incidents/incident-a', { ...incident }],
    ['dispatches/dispatch-a', dispatch()],
  ]);
  const service = createService(store);
  const [first, second] = await Promise.all([
    service.executeDispatchCommand(command(actorA, 'request-approval', {
      idempotencyKey: 'concurrent-request-key-01',
    })),
    service.executeDispatchCommand(command(actorB, 'request-approval', {
      idempotencyKey: 'concurrent-request-key-02',
    })),
  ]);
  const outcomes = [first, second];
  assert.equal(outcomes.filter((result) => result.ok).length, 1);
  assert.equal(outcomes.filter((result) => !result.ok && result.code === 'conflict').length, 1);
  assert.equal(store.documents.get('dispatches/dispatch-a').version, 2);
  assert.equal([...store.documents.keys()].filter((key) => key.startsWith('dispatchEvents/')).length, 1);
});

test('organization and station isolation applies to every dispatch transition', async () => {
  const outOfScopeActors = [
    { ...actorB, organizationId: 'department-b' },
    { ...actorB, stationIds: ['station-b'] },
  ];
  const cases = [
    { action: 'request-approval', state: 'draft', version: 1, key: 'scope-request-key-001' },
    { action: 'approve', state: 'pending-approval', version: 2, approvalRequestedByUid: actorA.uid, key: 'scope-approve-key-001' },
    { action: 'cancel', state: 'pending-approval', version: 2, approvalRequestedByUid: actorA.uid, key: 'scope-cancel-key-001' },
  ];
  for (const [actorIndex, outOfScopeActor] of outOfScopeActors.entries()) {
    for (const item of cases) {
      const store = seed({
        status: item.state,
        version: item.version,
        ...(item.approvalRequestedByUid ? { approvalRequestedByUid: item.approvalRequestedByUid } : {}),
      });
      const result = await createService(store).executeDispatchCommand(command(outOfScopeActor, item.action, {
        expectedDispatchVersion: item.version,
        idempotencyKey: `scope-${actorIndex}-${item.key}`,
      }));
      assert.deepEqual(result, { ok: false, code: 'permission-denied' }, `${actorIndex}:${item.action}`);
      assert.equal(store.documents.get('dispatches/dispatch-a').version, item.version, `${actorIndex}:${item.action}`);
    }
  }
});

test('dispatch audit records conform to the strict required-field schema', async () => {
  const store = seed();
  await createService(store).executeDispatchCommand(command(actorA, 'request-approval'));
  const audit = store.documents.get('auditLogs/event-001');
  assert.deepEqual(Object.keys(audit).sort(), [
    'action', 'actorUid', 'eventId', 'occurredAt', 'organizationId',
    'outcome', 'requestId', 'resourceId', 'resourceType', 'stationId',
  ].sort());
  assert.equal(audit.eventId, 'event-001');
  assert.equal(audit.action, 'dispatch.request-approval');
  assert.equal(audit.resourceType, 'dispatch');
  assert.equal(audit.resourceId, 'dispatch-a');
  assert.equal(audit.actorUid, actorA.uid);
  assert.equal(audit.organizationId, 'department-a');
  assert.equal(audit.stationId, 'station-a');
  assert.equal(audit.outcome, 'allowed');
  assert.equal(audit.requestId, audit.eventId);
  assert.equal(Number.isNaN(Date.parse(audit.occurredAt)), false);
});

test('audit records are append-only at the transaction boundary: duplicate event IDs abort all writes', async () => {
  const sentinel = {
    eventId: 'event-001', action: 'immutable-existing-audit',
    resourceType: 'test', resourceId: 'sentinel', actorUid: 'system',
    organizationId: 'department-a', stationId: 'station-a',
    outcome: 'allowed', occurredAt: '2026-01-01T00:00:00.000Z', requestId: 'event-001',
  };
  const store = seed();
  store.documents.set('auditLogs/event-001', structuredClone(sentinel));
  await assert.rejects(
    createService(store).executeDispatchCommand(command(actorA, 'request-approval')),
    /document-already-exists/,
  );
  assert.deepEqual(store.documents.get('auditLogs/event-001'), sentinel);
  assert.equal(store.documents.get('dispatches/dispatch-a').status, 'draft');
  assert.equal(store.documents.has('dispatchEvents/event-001'), false);
  assert.equal(store.documents.has('dispatchIdempotency/dispatch-request-key-001'), false);
});


test('assignment requires an active canonical responder membership at the target station', async () => {
  const store = seed();
  store.documents.set('stations/station-a', { organizationId: 'department-a' });
  store.memberships = [{
    path: 'organizations/department-a/staff/responder-a',
    data: {
      uid: 'responder-a', organizationId: 'department-a',
      role: 'responder', status: 'active', stationIds: ['station-a'],
    },
  }];
  const result = await createService(store).executeIncidentCommand({
    actor: actorA, incidentId: 'incident-a', expectedVersion: 1,
    idempotencyKey: 'assign-valid-responder', action: 'assign',
    reason: 'Assign to verified station member', targetStationId: 'station-a',
    assigneeUid: 'responder-a',
  });
  assert.deepEqual(result, { ok: true, id: 'incident-a', version: 2 });
  assert.equal(store.documents.get('incidents/incident-a').assignedToUid, 'responder-a');
});

test('assignment denies missing, ambiguous, inactive, wrong-station and unauthorized assignee memberships', async () => {
  const invalidMembershipSets = [
    [],
    [
      { path: 'organizations/department-a/staff/responder-a', data: { uid: 'responder-a', organizationId: 'department-a', role: 'responder', status: 'active', stationIds: ['station-a'] } },
      { path: 'organizations/department-b/staff/responder-a', data: { uid: 'responder-a', organizationId: 'department-b', role: 'responder', status: 'active', stationIds: ['station-a'] } },
    ],
    [{ path: 'organizations/department-a/staff/responder-a', data: { uid: 'responder-a', organizationId: 'department-a', role: 'responder', status: 'suspended', stationIds: ['station-a'] } }],
    [{ path: 'organizations/department-a/staff/responder-a', data: { uid: 'responder-a', organizationId: 'department-a', role: 'responder', status: 'active', stationIds: ['station-b'] } }],
    [{ path: 'organizations/department-a/staff/responder-a', data: { uid: 'responder-a', organizationId: 'department-a', role: 'viewer', status: 'active', stationIds: ['station-a'] } }],
    [{ path: 'organizations/department-b/staff/responder-a', data: { uid: 'responder-a', organizationId: 'department-a', role: 'responder', status: 'active', stationIds: ['station-a'] } }],
  ];
  for (const memberships of invalidMembershipSets) {
    const store = seed();
    store.documents.set('stations/station-a', { organizationId: 'department-a' });
    store.memberships = memberships;
    const result = await createService(store).executeIncidentCommand({
      actor: actorA, incidentId: 'incident-a', expectedVersion: 1,
      idempotencyKey: `assign-denied-${invalidMembershipSets.indexOf(memberships)}`,
      action: 'assign', reason: 'Attempt assignment to invalid member',
      targetStationId: 'station-a', assigneeUid: 'responder-a',
    });
    assert.deepEqual(result, { ok: false, code: 'permission-denied' });
    assert.equal(store.documents.get('incidents/incident-a').assignedToUid, undefined);
  }
});

test('assignment denies a target station owned by another organization', async () => {
  const store = seed();
  store.documents.set('stations/station-b', { organizationId: 'department-b' });
  store.memberships = [{
    path: 'organizations/department-b/staff/responder-b',
    data: { uid: 'responder-b', organizationId: 'department-b', role: 'responder', status: 'active', stationIds: ['station-b'] },
  }];
  const result = await createService(store).executeIncidentCommand({
    actor: { ...actorA, role: 'admin', stationIds: [] }, incidentId: 'incident-a',
    expectedVersion: 1, idempotencyKey: 'assign-cross-tenant-station',
    action: 'assign', reason: 'Attempt cross organization station assignment',
    targetStationId: 'station-b', assigneeUid: 'responder-b',
  });
  assert.deepEqual(result, { ok: false, code: 'permission-denied' });
});

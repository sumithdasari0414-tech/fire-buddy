const test = require('node:test');
const assert = require('node:assert/strict');
const { IncidentIntakeService } = require('../lib/incidentIntake');

class InMemoryTransactionRunner {
  constructor() {
    this.documents = new Map();
    this.failPath = null;
  }

  async runTransaction(work) {
    const working = new Map(this.documents);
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

const reportedAt = '2026-12-14T10:00:00.000Z';
const validDraft = {
  category: 'fire',
  location: { latitude: 17.385, longitude: 78.4867, accuracyMeters: 25 },
  description: 'Smoke reported near the north entrance',
};
function createService(store, ids = ['incident-001', 'audit-001']) {
  let index = 0;
  return new IncidentIntakeService(store, () => ids[index++], () => reportedAt);
}

test('creates an unverified, unrouted incident with idempotency receipt and audit in one transaction', async () => {
  const store = new InMemoryTransactionRunner();
  const result = await createService(store).submit({
    requestId: 'request-001',
    source: 'citizen_sos',
    actorUid: 'citizen-uid-1',
    draft: validDraft,
  });

  assert.deepEqual(result, { ok: true, incidentId: 'incident-001', replayed: false });
  assert.equal(store.documents.size, 3);
  const incident = store.documents.get('incidents/incident-001');
  assert.equal(incident.verificationStatus, 'pending');
  assert.equal(incident.responseStatus, 'reported');
  assert.equal(incident.aiAssessment.status, 'pending');
  assert.equal(incident.severity, null);
  assert.equal(incident.priorityScore, null);
  assert.equal(incident.organizationId, null);
  assert.equal(incident.stationId, null);
  assert.equal(incident.routingStatus, 'unassigned');
  assert.equal(incident.provenance, 'verified-backend');
  assert.equal(store.documents.get('auditLogs/audit-001').eventType, 'incident.created');
});

test('replays the same request without creating another incident or audit event', async () => {
  const store = new InMemoryTransactionRunner();
  const service = createService(store);
  const first = await service.submit({ requestId: 'request-002', source: 'citizen_sos', draft: validDraft });
  const replay = await service.submit({ requestId: 'request-002', source: 'citizen_sos', draft: validDraft });

  assert.deepEqual(first, { ok: true, incidentId: 'incident-001', replayed: false });
  assert.deepEqual(replay, { ok: true, incidentId: 'incident-001', replayed: true });
  assert.equal(store.documents.size, 3);
});

test('rejects reuse of a request ID for different content or identity', async () => {
  const store = new InMemoryTransactionRunner();
  const service = createService(store);
  await service.submit({ requestId: 'request-003', source: 'citizen_sos', draft: validDraft, actorUid: 'citizen-1' });
  const conflict = await service.submit({
    requestId: 'request-003',
    source: 'citizen_sos',
    draft: { ...validDraft, description: 'Different report content' },
    actorUid: 'citizen-1',
  });
  assert.deepEqual(conflict, { ok: false, code: 'idempotency-conflict' });
  assert.equal(store.documents.size, 3);
});

test('does not persist malformed drafts or malformed request identities', async () => {
  const store = new InMemoryTransactionRunner();
  const service = createService(store);
  assert.deepEqual(await service.submit({
    requestId: '../bad', source: 'citizen_sos', draft: validDraft,
  }), { ok: false, code: 'invalid-request' });
  assert.deepEqual(await service.submit({
    requestId: 'request-004', source: 'citizen_sos', draft: { category: 'fire' },
  }), { ok: false, code: 'invalid-draft' });
  assert.equal(store.documents.size, 0);
});

test('does not commit a partial incident when an audit write fails', async () => {
  const store = new InMemoryTransactionRunner();
  store.failPath = 'auditLogs/audit-001';
  const service = createService(store);
  await assert.rejects(service.submit({
    requestId: 'request-005', source: 'manual_report', draft: validDraft,
  }), /synthetic transaction write failure/);
  assert.equal(store.documents.size, 0);
});

test('flags inaccurate location and leaves assessment pending', async () => {
  const store = new InMemoryTransactionRunner();
  const service = createService(store);
  const result = await service.submit({
    requestId: 'request-006',
    source: 'ai_detection',
    sourceEventId: 'provider-event-6',
    draft: {
      category: 'smoke',
      location: { latitude: 17.385, longitude: 78.4867, accuracyMeters: 350 },
    },
  });
  assert.equal(result.ok, true);
  const incident = store.documents.get('incidents/incident-001');
  assert.equal(incident.location.reviewRequired, true);
  assert.equal(incident.aiAssessment.status, 'pending');
  assert.equal(incident.severity, null);
});

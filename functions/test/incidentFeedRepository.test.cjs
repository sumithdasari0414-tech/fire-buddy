const test = require('node:test');
const assert = require('node:assert/strict');
const { FirebaseAdminIncidentFeedRepository } = require('../lib/firebaseAdminIncidentFeedRepository');

function makeDoc(id, data) {
  return { id, exists: true, data: () => data };
}
function makeFirestore(records) {
  const calls = [];
  const collection = {
    where(field, op, value) { calls.push(['where', field, op, value]); return this; },
    orderBy(field, direction) { calls.push(['orderBy', field, direction]); return this; },
    limit(count) { calls.push(['limit', count]); this.requestedLimit = count; return this; },
    startAfter(doc) { calls.push(['startAfter', doc.id]); return this; },
    async get() { return { docs: records.slice(0, this.requestedLimit) }; },
    doc(id) { return { get: async () => records.find((item) => item.id === id) ?? { id, exists: false, data: () => null } }; },
  };
  return { firestore: { collection: () => collection }, calls };
}

const scope = { organizationId: 'org-a', role: 'dispatcher', stationIds: ['station-a'] };

test('station feed is constrained by canonical organization and station scope', async () => {
  const records = [
    makeDoc('inc-a', { organizationId: 'org-a', stationId: 'station-a', title: 'Visible', severity: 'high' }),
    makeDoc('inc-b', { organizationId: 'org-b', stationId: 'station-a', title: 'Other tenant' }),
    makeDoc('inc-c', { organizationId: null, stationId: null, title: 'Unassigned SOS' }),
  ];
  const { firestore, calls } = makeFirestore(records);
  const page = await new FirebaseAdminIncidentFeedRepository(firestore).list({ scope, limit: 10 });
  assert.deepEqual(page.items.map((item) => item.id), ['inc-a']);
  assert.equal(JSON.stringify(page).includes('Unassigned SOS'), false);
  assert.ok(calls.some((call) => call[1] === 'organizationId' && call[3] === 'org-a'));
  assert.ok(calls.some((call) => call[1] === 'stationId' && call[2] === 'in'));
});

test('admin feed is organization scoped and never includes null-organization intake', async () => {
  const records = [
    makeDoc('inc-a', { organizationId: 'org-a', stationId: 'station-a', title: 'Visible' }),
    makeDoc('inc-b', { organizationId: null, stationId: null, title: 'Unassigned' }),
  ];
  const { firestore, calls } = makeFirestore(records);
  const page = await new FirebaseAdminIncidentFeedRepository(firestore)
    .list({ scope: { organizationId: 'org-a', role: 'admin', stationIds: [] }, limit: 10 });
  assert.deepEqual(page.items.map((item) => item.id), ['inc-a']);
  assert.equal(calls.some((call) => call[1] === 'stationId'), false);
});

test('cursor must resolve to a record in the same authorized scope', async () => {
  const records = [makeDoc('inc-x', { organizationId: 'org-b', stationId: 'station-a' })];
  const { firestore } = makeFirestore(records);
  await assert.rejects(
    () => new FirebaseAdminIncidentFeedRepository(firestore).list({ scope, limit: 10, cursor: 'inc-x' }),
    /incident_feed_cursor_invalid/,
  );
});

test('page size is bounded and a next cursor is returned only when another row exists', async () => {
  const records = [
    makeDoc('inc-a', { organizationId: 'org-a', stationId: 'station-a', title: 'A' }),
    makeDoc('inc-b', { organizationId: 'org-a', stationId: 'station-a', title: 'B' }),
  ];
  const { firestore } = makeFirestore(records);
  const page = await new FirebaseAdminIncidentFeedRepository(firestore).list({ scope, limit: 1 });
  assert.equal(page.items.length, 1);
  assert.equal(page.nextCursor, 'inc-a');
  await assert.rejects(
    () => new FirebaseAdminIncidentFeedRepository(firestore).list({ scope, limit: 51 }),
    /incident_feed_request_invalid/,
  );
});

test('partially routed records with an organization but no station fail closed', async () => {
  const records = [
    makeDoc('inc-unrouted', { organizationId: 'org-a', stationId: null, routingStatus: 'unassigned' }),
  ];
  const { firestore } = makeFirestore(records);
  await assert.rejects(
    () => new FirebaseAdminIncidentFeedRepository(firestore)
      .list({ scope: { organizationId: 'org-a', role: 'admin', stationIds: [] }, limit: 10 }),
    /incident_feed_record_scope_invalid/,
  );
});

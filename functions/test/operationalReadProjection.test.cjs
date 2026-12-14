const test = require('node:test');
const assert = require('node:assert/strict');
const {
  OperationalReadProjectionService,
  OPERATIONAL_READ_PAGE_MAX,
} = require('../lib/operationalReadProjection.js');

const identity = { uid: 'staff-1', emailVerified: true, signInProvider: 'password' };
const membership = {
  uid: 'staff-1', organizationId: 'org-1', role: 'dispatcher',
  status: 'active', stationIds: ['station-1'],
};
const incident = (id, overrides = {}) => ({
  id,
  data: {
    organizationId: 'org-1', stationId: 'station-1',
    provenance: 'verified-backend', version: 3,
    responseStatus: 'reported', status: 'reported',
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    ...overrides,
  },
});
function service(documents, linked = {}) {
  const pages = {
    async readPage(_collection, _scope, pageSize, cursor) {
      assert.ok(pageSize <= OPERATIONAL_READ_PAGE_MAX);
      const start = cursor ? documents.findIndex((doc) => doc.id === cursor) + 1 : 0;
      const selected = documents.slice(start, start + pageSize + 1);
      const hasMore = selected.length > pageSize;
      const page = selected.slice(0, pageSize);
      return {
        documents: page,
        hasMore,
        nextCursor: hasMore ? page[page.length - 1].id : null,
      };
    },
  };
  const resources = {
    async findById(collection, id) {
      return collection === 'incidents' ? linked[id] ?? null : null;
    },
  };
  return new OperationalReadProjectionService(pages, resources);
}

test('incident projection returns canonical scope/version/status and omits raw private fields', async () => {
  const svc = service([incident('incident-1', { callerPhone: '+100000000', address: 'private', latitude: 10 })]);
  const page = await svc.listIncidents({ identity, membership, pageSize: 10 });
  assert.equal(page.items.length, 1);
  assert.deepEqual(page.items[0], {
    id: 'incident-1', organizationId: 'org-1', stationId: 'station-1',
    version: 3, status: 'reported', provenance: 'verified-backend',
    createdAt: '2026-12-01T00:00:00.000Z',
  });
});

test('incident projection excludes unassigned citizen SOS and malformed canonical records', async () => {
  const docs = [
    incident('citizen-sos', { organizationId: null, stationId: null, source: 'citizen_sos', routingStatus: 'unassigned' }),
    incident('bad-provenance', { provenance: 'client' }),
    incident('bad-version', { version: '3' }),
    incident('wrong-station', { stationId: 'station-2' }),
    incident('valid'),
  ];
  const page = await service(docs).listIncidents({ identity, membership });
  assert.deepEqual(page.items.map((item) => item.id), ['valid']);
});

test('dispatch projection requires a same-scope linked incident and matching version', async () => {
  const linkedIncident = {
    id: 'incident-1',
    data: {
      organizationId: 'org-1', stationId: 'station-1',
      provenance: 'verified-backend', version: 7, responseStatus: 'reported',
    },
  };
  const docs = [{
    id: 'dispatch-1',
    data: {
      organizationId: 'org-1', stationId: 'station-1',
      provenance: 'verified-backend', incidentId: 'incident-1',
      version: 2, incidentVersion: 7, status: 'draft',
      responderUid: 'private-user', vehicleId: 'private-vehicle',
    },
  }];
  const page = await service(docs, { 'incident-1': linkedIncident })
    .listDispatches({ identity, membership });
  assert.deepEqual(page.items, [{
    id: 'dispatch-1', organizationId: 'org-1', stationId: 'station-1',
    incidentId: 'incident-1', version: 2, incidentVersion: 7,
    status: 'draft', provenance: 'verified-backend',
  }]);
});

test('dispatch projection excludes stale versions, unassigned SOS links and closed incidents', async () => {
  const doc = {
    id: 'dispatch-1',
    data: {
      organizationId: 'org-1', stationId: 'station-1',
      provenance: 'verified-backend', incidentId: 'incident-1',
      version: 2, incidentVersion: 6, status: 'draft',
    },
  };
  const stale = { id: 'incident-1', data: {
    organizationId: 'org-1', stationId: 'station-1',
    provenance: 'verified-backend', version: 7, responseStatus: 'reported',
  }};
  const page = await service([doc], { 'incident-1': stale })
    .listDispatches({ identity, membership });
  assert.equal(page.items.length, 0);

  const unassigned = { id: 'incident-1', data: {
    organizationId: 'org-1', stationId: 'station-1',
    provenance: 'verified-backend', version: 6, responseStatus: 'reported',
    source: 'citizen_sos', routingStatus: 'unassigned',
  }};
  const unassignedPage = await service([doc], { 'incident-1': unassigned })
    .listDispatches({ identity, membership });
  assert.equal(unassignedPage.items.length, 0);

  const closed = { id: 'incident-1', data: {
    organizationId: 'org-1', stationId: 'station-1',
    provenance: 'verified-backend', version: 6, status: 'closed', responseStatus: 'closed',
  }};
  const closedPage = await service([doc], { 'incident-1': closed })
    .listDispatches({ identity, membership });
  assert.equal(closedPage.items.length, 0);
});

test('station users cannot project another station and oversized pages are rejected', async () => {
  const svc = service([incident('outside', { stationId: 'station-2' })]);
  const page = await svc.listIncidents({ identity, membership });
  assert.equal(page.items.length, 0);
  await assert.rejects(
    svc.listIncidents({ identity, membership, pageSize: 51 }),
    /pageSize must be an integer/,
  );
});

test('pagination preserves stable cursor boundaries without duplicates', async () => {
  const svc = service([incident('a'), incident('b'), incident('c')]);
  const first = await svc.listIncidents({ identity, membership, pageSize: 1 });
  const second = await svc.listIncidents({ identity, membership, pageSize: 1, cursor: first.nextCursor });
  assert.equal(first.hasMore, true);
  assert.equal(second.items.length, 1);
  assert.notEqual(first.items[0].id, second.items[0].id);
});

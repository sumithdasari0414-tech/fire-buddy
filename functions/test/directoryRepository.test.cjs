const test = require('node:test');
const assert = require('node:assert/strict');
const { FirebaseAdminDirectoryRepository } = require('../lib/firebaseAdminDirectoryRepository');

function doc(id, data) { return { id, exists: true, data: () => data }; }
function fakeFirestore(recordsByPath) {
  const calls = [];
  const firestore = {
    collection(path) {
      calls.push(['collection', path]);
      const records = recordsByPath[path] ?? [];
      const state = { filters: [], order: null, requestedLimit: 0, cursor: null };
      const query = {
        where(field, op, value) { calls.push(['where', path, field, op, value]); state.filters.push([field, op, value]); return this; },
        orderBy(field, direction) { calls.push(['orderBy', path, field, direction]); state.order = [field, direction]; return this; },
        limit(count) { state.requestedLimit = count; return this; },
        startAfter(anchor) { state.cursor = anchor.id; return this; },
        async get() {
          let rows = records.filter((row) => state.filters.every(([field, op, value]) => {
            if (String(field) === '__name__') return op === 'in' && value.includes(row.id);
            const actual = row.data()[field];
            return op === '==' ? actual === value : op === 'in' && value.includes(actual);
          }));
          if (state.order) {
            const [field, direction] = state.order;
            rows = [...rows].sort((a, b) => {
              const av = field === '__name__' ? a.id : a.data()[field];
              const bv = field === '__name__' ? b.id : b.data()[field];
              return (av < bv ? -1 : av > bv ? 1 : 0) * (direction === 'desc' ? -1 : 1);
            });
          }
          if (state.cursor) {
            const index = rows.findIndex((row) => row.id === state.cursor);
            rows = index < 0 ? [] : rows.slice(index + 1);
          }
          return { docs: rows.slice(0, state.requestedLimit) };
        },
        doc(id) { return { get: async () => records.find((row) => row.id === id) ?? { id, exists: false, data: () => null } }; },
      };
      return query;
    },
  };
  return { firestore, calls };
}

const scope = { organizationId: 'org-a', role: 'dispatcher', stationIds: ['station-a'] };

test('station directory is rooted in canonical organization path and bounded to assigned station IDs', async () => {
  const path = 'organizations/org-a/stations';
  const records = [
    doc('station-a', { name: 'Alpha', city: 'Hyderabad', latitude: 17.4, phone: 'private' }),
    doc('station-b', { name: 'Beta', city: 'Secunderabad' }),
  ];
  const { firestore, calls } = fakeFirestore({ [path]: records });
  const page = await new FirebaseAdminDirectoryRepository(firestore).listStations({ scope, limit: 10 });
  assert.deepEqual(page.items.map((item) => item.id), ['station-a']);
  assert.equal(JSON.stringify(page).includes('latitude'), false);
  assert.equal(JSON.stringify(page).includes('private'), false);
  assert.ok(calls.some((call) => call[0] === 'collection' && call[1] === path));
  assert.ok(calls.some((call) => String(call[2]) === '__name__' && call[3] === 'in'));
});

test('vehicle directory is tenant/station scoped and excludes coordinates and crew fields', async () => {
  const records = [
    doc('vehicle-a', { organizationId: 'org-a', stationId: 'station-a', label: 'Engine 1', status: 'available', location: { lat: 1, lng: 2 }, crew: ['x'], createdAt: 3 }),
    doc('vehicle-b', { organizationId: 'org-a', stationId: 'station-b', label: 'Engine 2', status: 'assigned', createdAt: 2 }),
    doc('vehicle-c', { organizationId: 'org-b', stationId: 'station-a', label: 'Other tenant', createdAt: 1 }),
  ];
  const { firestore, calls } = fakeFirestore({ vehicles: records });
  const page = await new FirebaseAdminDirectoryRepository(firestore).listVehicles({ scope, limit: 10 });
  assert.deepEqual(page.items.map((item) => item.id), ['vehicle-a']);
  assert.equal(JSON.stringify(page).includes('crew'), false);
  assert.equal(JSON.stringify(page).includes('location'), false);
  assert.ok(calls.some((call) => call[2] === 'organizationId' && call[4] === 'org-a'));
  assert.ok(calls.some((call) => call[2] === 'stationId' && call[3] === 'in'));
});

test('station and vehicle cursors must be inside the caller scope', async () => {
  const stationPath = 'organizations/org-a/stations';
  const { firestore: stationDb } = fakeFirestore({
    [stationPath]: [doc('station-b', { name: 'B' })],
  });
  await assert.rejects(
    () => new FirebaseAdminDirectoryRepository(stationDb).listStations({ scope, limit: 10, cursor: 'station-b' }),
    /station_directory_cursor_invalid/,
  );

  const { firestore: vehicleDb } = fakeFirestore({
    vehicles: [doc('vehicle-b', { organizationId: 'org-b', stationId: 'station-a', createdAt: 1 })],
  });
  await assert.rejects(
    () => new FirebaseAdminDirectoryRepository(vehicleDb).listVehicles({ scope, limit: 10, cursor: 'vehicle-b' }),
    /vehicle_directory_cursor_invalid/,
  );
});

test('directory requests reject caller scope, oversized pages and missing station membership', async () => {
  const { firestore } = fakeFirestore({});
  const repository = new FirebaseAdminDirectoryRepository(firestore);
  await assert.rejects(() => repository.listStations({ scope: { ...scope, organizationId: '' }, limit: 10 }), /station_directory_request_invalid/);
  await assert.rejects(() => repository.listStations({ scope: { ...scope, organizationId: undefined }, limit: 10 }), /station_directory_request_invalid/);
  await assert.rejects(() => repository.listVehicles({ scope, limit: 51 }), /vehicle_directory_request_invalid/);
  await assert.rejects(() => repository.listVehicles({ scope: { ...scope, stationIds: [] }, limit: 10 }), /vehicle_directory_request_invalid/);
});

test('malformed vehicle ownership fails closed instead of entering a directory', async () => {
  const { firestore } = fakeFirestore({
    vehicles: [doc('vehicle-x', { organizationId: 'org-a', stationId: null, createdAt: 1 })],
  });
  await assert.rejects(
    () => new FirebaseAdminDirectoryRepository(firestore).listVehicles({ scope: { ...scope, role: 'admin', stationIds: [] }, limit: 10 }),
    /vehicle_directory_record_scope_invalid/,
  );
});

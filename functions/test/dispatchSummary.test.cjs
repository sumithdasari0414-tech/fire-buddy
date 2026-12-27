const test = require('node:test');
const assert = require('node:assert/strict');
const { toPublicDispatchSummary } = require('../lib/dispatchSummary');

test('dispatch summary exposes only ID, normalized status and valid creation time', () => {
  const summary = toPublicDispatchSummary('dispatch-a', {
    status: 'EN_ROUTE', createdAt: '2026-12-27T10:00:00.000Z',
    responderUid: 'PRIVATE', vehicleId: 'PRIVATE', route: 'PRIVATE',
    coordinates: 'PRIVATE', phone: 'PRIVATE', address: 'PRIVATE',
    incidentNarrative: 'PRIVATE', organizationId: 'PRIVATE', stationId: 'PRIVATE',
  });
  assert.deepEqual(Object.keys(summary).sort(), ['createdAt', 'id', 'status']);
  assert.deepEqual(summary, {
    id: 'dispatch-a', status: 'en_route', createdAt: '2026-12-27T10:00:00.000Z',
  });
  assert.equal(JSON.stringify(summary).includes('PRIVATE'), false);
});

test('unknown statuses and malformed dates are normalized safely', () => {
  assert.deepEqual(toPublicDispatchSummary('dispatch-b', {
    status: 'execute-now', createdAt: 'invalid',
  }), { id: 'dispatch-b', status: 'unknown' });
});

test('date conversion failures do not leak source values', () => {
  const summary = toPublicDispatchSummary('dispatch-c', {
    status: 'completed', createdAt: { toDate: () => { throw new Error('bad timestamp'); } },
  });
  assert.deepEqual(summary, { id: 'dispatch-c', status: 'completed' });
});

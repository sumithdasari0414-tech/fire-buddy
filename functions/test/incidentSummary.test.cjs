const test = require('node:test');
const assert = require('node:assert/strict');
const { toPublicIncidentSummary } = require('../lib/incidentSummary');

test('incident summary contains only explicitly allowlisted non-contact fields', () => {
  const summary = toPublicIncidentSummary('incident-a', {
    title: 'Warehouse fire', city: 'Shamshabad', severity: 'high',
    responseStatus: 'verified', 'created at': '2026-12-27T10:00:00.000Z',
    phone: 'PRIVATE', email: 'PRIVATE', address: 'PRIVATE',
    latitude: 17.2, longitude: 78.4, description: 'PRIVATE',
    callerName: 'PRIVATE', exactLocation: 'PRIVATE', organizationId: 'PRIVATE',
    stationId: 'PRIVATE', rawDocument: { secret: 'PRIVATE' },
  });
  assert.deepEqual(Object.keys(summary).sort(), [
    'city', 'id', 'incidentDate', 'severity', 'status', 'title',
  ]);
  assert.equal(JSON.stringify(summary).includes('PRIVATE'), false);
});

test('invalid status, severity and date values are omitted', () => {
  const summary = toPublicIncidentSummary('incident-b', {
    title: '  Valid title  ', city: '  City  ',
    severity: 'extreme', status: 'dispatch-now',
    'created at': 'not-a-date',
  });
  assert.deepEqual(summary, { id: 'incident-b', title: 'Valid title', city: 'City' });
});

test('control characters are removed and oversized labels are omitted', () => {
  const summary = toPublicIncidentSummary('incident-c', {
    title: 'Safe\u0000Title',
    city: 'x'.repeat(81),
  });
  assert.equal(summary.title, 'SafeTitle');
  assert.equal('city' in summary, false);
});

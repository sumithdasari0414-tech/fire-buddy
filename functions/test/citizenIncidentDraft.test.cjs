const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCitizenIncidentDraft } = require('../lib/citizenIncidentDraft');

test('accepts a bounded coordinate-based draft as unverified and non-operational', () => {
  const result = parseCitizenIncidentDraft({
    category: 'smoke',
    location: { latitude: 52.0116, longitude: 4.2132, accuracyMeters: 35 },
    description: 'Smoke reported near the building',
  });
  assert.equal(result.initialStatus, 'unverified');
  assert.equal(result.operationalSideEffects, false);
  assert.equal(result.location.kind, 'coordinates');
});

test('accepts a bounded manual location', () => {
  const result = parseCitizenIncidentDraft({
    category: 'fire',
    location: { description: 'Main entrance, north side' },
  });
  assert.equal(result.location.kind, 'manual');
});

test('rejects unknown categories', () => {
  assert.equal(parseCitizenIncidentDraft({
    category: 'unknown',
    location: { description: 'Main entrance' },
  }), null);
});

test('rejects additional top-level properties', () => {
  assert.equal(parseCitizenIncidentDraft({
    category: 'fire',
    location: { description: 'Main entrance' },
    dispatchNow: true,
  }), null);
});

test('rejects invalid coordinates and accuracy bounds', () => {
  for (const location of [
    { latitude: 91, longitude: 0, accuracyMeters: 10 },
    { latitude: 0, longitude: 181, accuracyMeters: 10 },
    { latitude: 0, longitude: 0, accuracyMeters: 10001 },
    { latitude: NaN, longitude: 0, accuracyMeters: 10 },
  ]) {
    assert.equal(parseCitizenIncidentDraft({ category: 'fire', location }), null);
  }
});

test('rejects malformed or oversized descriptions', () => {
  for (const description of ['', '  padded  ', 'x'.repeat(501), 'line\nbreak']) {
    assert.equal(parseCitizenIncidentDraft({
      category: 'other',
      location: { description: 'Lobby' },
      description,
    }), null);
  }
});

test('rejects location objects with extra or missing fields', () => {
  assert.equal(parseCitizenIncidentDraft({
    category: 'hazard',
    location: { latitude: 0, longitude: 0, accuracyMeters: 5, address: 'secret' },
  }), null);
  assert.equal(parseCitizenIncidentDraft({
    category: 'hazard',
    location: { latitude: 0, longitude: 0 },
  }), null);
});

test('rejects arrays and null payloads', () => {
  assert.equal(parseCitizenIncidentDraft([]), null);
  assert.equal(parseCitizenIncidentDraft(null), null);
});

test('does not coerce numeric strings', () => {
  assert.equal(parseCitizenIncidentDraft({
    category: 'medical',
    location: { latitude: '52.0', longitude: '4.2', accuracyMeters: 20 },
  }), null);
});


test('rejects client-supplied provenance, ownership, timestamps and dispatch instructions', () => {
  const forbiddenFields = [
    'source', 'sourceEventId', 'reportedAt', 'createdAt', 'createdByUid',
    'organizationId', 'stationId', 'routingStatus', 'severity',
    'priorityScore', 'assignedToUid', 'dispatchNow',
  ];
  for (const field of forbiddenFields) {
    const payload = {
      category: 'fire',
      location: { description: 'North entrance' },
      [field]: field === 'dispatchNow' ? true : 'client-controlled',
    };
    assert.equal(parseCitizenIncidentDraft(payload), null, field);
  }
});

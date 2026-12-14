const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCitizenIncidentDraft } = require('../lib/citizenIncidentDraft');
const { createIncidentRecord, findExactSourceDuplicate } = require('../lib/incidentRecord');

const reportedAt = '2026-12-14T10:00:00.000Z';

function citizenDraft() {
  return parseCitizenIncidentDraft({
    category: 'fire',
    location: { latitude: 17.385, longitude: 78.4867, accuracyMeters: 25 },
    description: 'Smoke reported near the north entrance',
  });
}

test('creates a canonical citizen incident with unknown AI and severity fields', () => {
  const incident = createIncidentRecord({
    id: 'demo-inc-001',
    draft: citizenDraft(),
    source: 'citizen_sos',
    reportedAt,
  });

  assert.equal(incident.id, 'demo-inc-001');
  assert.equal(incident.verificationStatus, 'pending');
  assert.equal(incident.responseStatus, 'reported');
  assert.equal(incident.aiAssessment.status, 'pending');
  assert.equal(incident.aiAssessment.confidence, null);
  assert.equal(incident.severity, null);
  assert.equal(incident.priorityScore, null);
  assert.equal(incident.dispatchId, null);
  assert.equal(incident.location.address, null);
  assert.equal(incident.location.reviewRequired, false);
  assert.equal(incident.history.length, 1);
});

test('flags inaccurate and manually described locations for review', () => {
  const inaccurate = parseCitizenIncidentDraft({
    category: 'smoke',
    location: { latitude: 17.385, longitude: 78.4867, accuracyMeters: 350 },
  });
  const manual = parseCitizenIncidentDraft({
    category: 'smoke',
    location: { description: 'North entrance beside reception' },
  });

  assert.equal(createIncidentRecord({ id: 'demo-inc-002', draft: inaccurate, source: 'manual_report', reportedAt }).location.reviewRequired, true);
  assert.equal(createIncidentRecord({ id: 'demo-inc-003', draft: manual, source: 'citizen_sos', reportedAt }).location.reviewRequired, true);
});

test('AI detection intake remains pending until a real assessment is supplied', () => {
  const incident = createIncidentRecord({
    id: 'demo-inc-004',
    draft: citizenDraft(),
    source: 'ai_detection',
    sourceEventId: 'provider-event-44',
    reportedAt,
  });
  assert.equal(incident.source, 'ai_detection');
  assert.equal(incident.aiAssessment.status, 'pending');
  assert.equal(incident.aiAssessment.modelVersion, null);
  assert.equal(incident.severity, null);
});

test('correlates an exact repeated source event without merging incidents', () => {
  const first = createIncidentRecord({
    id: 'demo-inc-005',
    draft: citizenDraft(),
    source: 'external_sensor',
    sourceEventId: 'sensor-event-9',
    reportedAt,
  });
  const candidate = findExactSourceDuplicate(first, {
    source: 'external_sensor',
    sourceEventId: 'sensor-event-9',
  });

  assert.deepEqual(candidate, {
    kind: 'duplicate-candidate',
    existingIncidentId: 'demo-inc-005',
    incomingSourceEventId: 'sensor-event-9',
  });
  assert.equal(first.verificationStatus, 'pending');
  assert.equal(first.responseStatus, 'reported');
});

test('does not correlate reports from different sources or missing event IDs', () => {
  const first = createIncidentRecord({
    id: 'demo-inc-006',
    draft: citizenDraft(),
    source: 'external_sensor',
    sourceEventId: 'sensor-event-9',
    reportedAt,
  });
  assert.equal(findExactSourceDuplicate(first, {
    source: 'ai_detection',
    sourceEventId: 'sensor-event-9',
  }), null);
  assert.equal(findExactSourceDuplicate(first, {
    source: 'external_sensor',
    sourceEventId: null,
  }), null);
});

test('rejects malformed identifiers and timestamps', () => {
  assert.throws(() => createIncidentRecord({
    id: '../bad',
    draft: citizenDraft(),
    source: 'citizen_sos',
    reportedAt,
  }), /invalid-incident-id/);
  assert.throws(() => createIncidentRecord({
    id: 'demo-inc-007',
    draft: citizenDraft(),
    source: 'citizen_sos',
    reportedAt: 'not-a-time',
  }), /invalid-reported-at/);
  assert.throws(() => createIncidentRecord({
    id: 'demo-inc-008',
    draft: citizenDraft(),
    source: 'unknown',
    reportedAt,
  }), /invalid-incident-source/);
});

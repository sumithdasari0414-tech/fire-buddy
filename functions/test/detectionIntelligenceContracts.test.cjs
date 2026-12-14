const test = require('node:test');
const assert = require('node:assert/strict');
const {
  parseDetectionEvent,
  parseClassificationAssessment,
  parseVerificationDecision,
  parseSeverityRecommendation,
  parseSpreadRiskAssessment,
  parsePriorityRecommendation,
} = require('../lib/detectionIntelligenceContracts');

const timestamp = '2026-12-14T10:00:00.000Z';

test('accepts a provider-originated detection record with explicit provenance', () => {
  const parsed = parseDetectionEvent({
    detectionId: 'det-001',
    incidentId: null,
    source: 'image_upload',
    sourceReference: 'upload-001',
    occurredAt: timestamp,
    receivedAt: timestamp,
    location: { latitude: 17.385, longitude: 78.4867, accuracyMeters: 25 },
    processingStatus: 'received',
    evidenceReference: 'evidence-001',
    sourceEventId: null,
  });
  assert.ok(parsed);
  assert.equal(parsed.schemaVersion, 1);
});

test('rejects demo/synthetic source labels and invalid coordinates', () => {
  const base = {
    detectionId: 'det-002',
    incidentId: null,
    sourceReference: 'upload-002',
    occurredAt: timestamp,
    receivedAt: timestamp,
    location: null,
    processingStatus: 'received',
    evidenceReference: 'evidence-002',
    sourceEventId: null,
  };
  assert.equal(parseDetectionEvent({ ...base, source: 'demo' }), null);
  assert.equal(parseDetectionEvent({
    ...base, source: 'camera_stream',
    location: { latitude: 120, longitude: 78, accuracyMeters: null },
  }), null);
});

test('keeps model classification distinct from human verification', () => {
  const parsed = parseClassificationAssessment({
    assessmentId: 'assess-001',
    detectionId: 'det-001',
    incidentId: null,
    classification: 'possible_fire_evidence',
    confidence: 0.73,
    modelProvider: 'configured-provider',
    modelVersion: 'model-v1',
    assessedAt: timestamp,
    evidenceReference: 'evidence-001',
    limitations: ['Single still image; no temporal context'],
  });
  assert.ok(parsed);
  assert.equal(parsed.humanVerificationRequired, true);
  assert.equal(parseClassificationAssessment({
    ...parsed, confidence: 1.4,
  }), null);
});

test('verification decisions require a reason and do not auto-merge incidents', () => {
  assert.deepEqual(parseVerificationDecision({
    decision: 'request_information', reason: 'Need a second independent source',
  }), {
    decision: 'request_information', reason: 'Need a second independent source',
  });
  assert.equal(parseVerificationDecision({ decision: 'approve', reason: 'ok' }), null);
});

test('severity recommendation requires provider metadata or human override provenance', () => {
  const base = {
    assessmentId: 'sev-001', incidentId: 'incident-001', recommendation: 'high',
    confidence: 0.62, supportingEvidenceReferences: ['evidence-001'],
    missingInformation: ['Building occupancy not confirmed'], assessedAt: timestamp,
    modelProvider: 'configured-provider', modelVersion: 'model-v1',
    status: 'model_recommendation', overrideReason: null, reviewedByUid: null,
  };
  assert.ok(parseSeverityRecommendation(base));
  assert.equal(parseSeverityRecommendation({
    ...base, modelProvider: null, modelVersion: null,
  }), null);
});

test('spread risk requires sources and uncertainty; no unsupported estimate accepted', () => {
  const base = {
    assessmentId: 'spread-001', incidentId: 'incident-001', risk: 'moderate',
    contributingFactors: ['Adjacent structures reported'],
    dataSources: ['Verified building footprint dataset'],
    uncertainty: ['Wind data unavailable'], assessedAt: timestamp,
    modelProvider: 'configured-provider', modelVersion: 'model-v1',
    status: 'model_estimate',
  };
  assert.ok(parseSpreadRiskAssessment(base));
  assert.equal(parseSpreadRiskAssessment({ ...base, dataSources: [] }), null);
});

test('priority recommendation can never authorise dispatch', () => {
  const base = {
    recommendationId: 'priority-001', incidentId: 'incident-001',
    suggestedPriority: 'high', rationale: ['Human-verified high severity'],
    missingInformation: ['Resource availability not synchronised'],
    assessedAt: timestamp, status: 'decision_support_only',
    reviewedByUid: null, overrideReason: null, dispatchAuthorised: false,
  };
  assert.ok(parsePriorityRecommendation(base));
  assert.equal(parsePriorityRecommendation({ ...base, dispatchAuthorised: true }), null);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  authorizeCitizenEvidenceUpload,
  MAX_CITIZEN_EVIDENCE_BYTES,
  createCitizenEvidenceStorageObject,
} = require('../lib/evidenceUploadPolicy');

const actor = { uid: 'citizen-a' };
const incident = { id: 'incident-a', source: 'citizen_sos', createdByUid: 'citizen-a' };
const request = {
  incidentId: 'incident-a',
  contentType: 'image/jpeg',
  sizeBytes: 1024,
  evidenceConsent: true,
};

test('only the authenticated owner with explicit evidence consent receives an upload authorization decision', () => {
  assert.deepEqual(authorizeCitizenEvidenceUpload(actor, incident, request), {
    allowed: true,
    incidentId: 'incident-a',
    contentType: 'image/jpeg',
    sizeBytes: 1024,
  });
  assert.equal(authorizeCitizenEvidenceUpload({ uid: 'citizen-b' }, incident, request).reason, 'incident_not_owned');
  assert.equal(authorizeCitizenEvidenceUpload(actor, incident, { ...request, evidenceConsent: false }).reason, 'consent_required');
});

test('evidence policy rejects unsupported media and invalid or oversized files', () => {
  assert.equal(authorizeCitizenEvidenceUpload(actor, incident, { ...request, contentType: 'text/html' }).reason, 'content_type_unsupported');
  assert.equal(authorizeCitizenEvidenceUpload(actor, incident, { ...request, sizeBytes: MAX_CITIZEN_EVIDENCE_BYTES + 1 }).reason, 'size_invalid');
  assert.equal(authorizeCitizenEvidenceUpload(actor, incident, { ...request, sizeBytes: 0 }).reason, 'size_invalid');
  assert.equal(authorizeCitizenEvidenceUpload(actor, { ...incident, source: 'manual' }, request).reason, 'incident_invalid');
});


test('storage descriptor uses server-controlled path and rejects caller path injection', () => {
  const decision = authorizeCitizenEvidenceUpload(actor, incident, request);
  assert.deepEqual(createCitizenEvidenceStorageObject(decision, 'evidence-1'), {
    objectPath: 'citizen-evidence/incident-a/evidence-1',
    contentType: 'image/jpeg',
    sizeBytes: 1024,
    incidentId: 'incident-a',
  });
  assert.equal(createCitizenEvidenceStorageObject(decision, '../outside'), null);
  assert.equal(createCitizenEvidenceStorageObject({ allowed: false, reason: 'consent_required' }, 'evidence-1'), null);
});

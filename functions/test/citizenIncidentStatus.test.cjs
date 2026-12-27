const test = require('node:test');
const assert = require('node:assert/strict');
const { canReadCitizenIncidentStatus } = require('../lib/citizenIncidentStatus');

test('citizen can read only their own citizen SOS incident status', () => {
  assert.equal(canReadCitizenIncidentStatus('citizen-a', {
    source: 'citizen_sos', createdByUid: 'citizen-a',
  }), true);
  assert.equal(canReadCitizenIncidentStatus('citizen-b', {
    source: 'citizen_sos', createdByUid: 'citizen-a',
  }), false);
});

test('non-citizen sources, missing ownership and malformed identities deny', () => {
  assert.equal(canReadCitizenIncidentStatus('citizen-a', {
    source: 'manual_report', createdByUid: 'citizen-a',
  }), false);
  assert.equal(canReadCitizenIncidentStatus('citizen-a', { source: 'citizen_sos' }), false);
  assert.equal(canReadCitizenIncidentStatus('bad/uid', {
    source: 'citizen_sos', createdByUid: 'bad/uid',
  }), false);
  assert.equal(canReadCitizenIncidentStatus('citizen-a', null), false);
});

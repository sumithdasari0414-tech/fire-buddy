const test = require('node:test');
const assert = require('node:assert/strict');
const {
  authorizeDepartmentCentralIntakeRead,
  authorizeStationIncidentRead,
} = require('../lib/departmentIntakeAuthorization');

const membership = {
  uid: 'staff-a',
  organizationId: 'department-a',
  status: 'active',
  capabilities: [{ capability: 'citizen_sos_intake_view', organizationId: 'department-a' }],
  stationIds: ['station-a'],
};
const unassignedCitizenReport = {
  organizationId: 'department-a',
  stationId: null,
  source: 'citizen_sos',
  routingStatus: 'unassigned',
};

test('explicit central-intake capability can read only its department-owned unassigned SOS', () => {
  assert.deepEqual(authorizeDepartmentCentralIntakeRead({
    authenticatedUid: 'staff-a', membership, incident: unassignedCitizenReport,
  }), { allowed: true, organizationId: 'department-a' });
});

test('ordinary staff without explicit central-intake capability are denied', () => {
  const ordinary = { ...membership, capabilities: [] };
  assert.deepEqual(authorizeDepartmentCentralIntakeRead({
    authenticatedUid: 'staff-a', membership: ordinary, incident: unassignedCitizenReport,
  }), { allowed: false, reason: 'capability_missing' });
});

test('cross-department reports are denied', () => {
  assert.deepEqual(authorizeDepartmentCentralIntakeRead({
    authenticatedUid: 'staff-a', membership,
    incident: { ...unassignedCitizenReport, organizationId: 'department-b' },
  }), { allowed: false, reason: 'incident_not_department_owned' });
});

test('unowned reports remain inaccessible even to a capability-bearing member', () => {
  assert.deepEqual(authorizeDepartmentCentralIntakeRead({
    authenticatedUid: 'staff-a', membership,
    incident: { ...unassignedCitizenReport, organizationId: null },
  }), { allowed: false, reason: 'incident_not_department_owned' });
});

test('station users cannot read unassigned reports or reports assigned elsewhere', () => {
  assert.equal(authorizeStationIncidentRead({
    authenticatedUid: 'staff-a', membership, incident: unassignedCitizenReport,
    stationIds: ['station-a'],
  }), false);
  assert.equal(authorizeStationIncidentRead({
    authenticatedUid: 'staff-a', membership,
    incident: { ...unassignedCitizenReport, stationId: 'station-b' },
    stationIds: ['station-a'],
  }), false);
});

test('station users can read only explicitly assigned incidents in their department and station scope', () => {
  assert.equal(authorizeStationIncidentRead({
    authenticatedUid: 'staff-a', membership,
    incident: { ...unassignedCitizenReport, stationId: 'station-a', routingStatus: 'assigned' },
    stationIds: ['station-a'],
  }), true);
});

test('inactive and mismatched identities are denied', () => {
  assert.deepEqual(authorizeDepartmentCentralIntakeRead({
    authenticatedUid: 'staff-a', membership: { ...membership, status: 'suspended' },
    incident: unassignedCitizenReport,
  }), { allowed: false, reason: 'membership_inactive' });
  assert.deepEqual(authorizeDepartmentCentralIntakeRead({
    authenticatedUid: 'staff-b', membership, incident: unassignedCitizenReport,
  }), { allowed: false, reason: 'identity_mismatch' });
});


test('department intake rejects malformed, duplicate and cross-department grants', () => {
  const invalidMemberships = [
    { ...membership, capabilities: [{ capability: 'root', organizationId: 'department-a' }] },
    { ...membership, capabilities: [{ capability: 'citizen_sos_intake_view', organizationId: 'department-b' }] },
    { ...membership, capabilities: [{ capability: 'citizen_sos_intake_view', organizationId: 'department-a', extra: true }] },
    { ...membership, capabilities: [
      { capability: 'citizen_sos_intake_view', organizationId: 'department-a' },
      { capability: 'citizen_sos_intake_view', organizationId: 'department-a' },
    ] },
    { ...membership, stationIds: ['station-a', '../other'] },
  ];
  for (const invalid of invalidMemberships) {
    assert.deepEqual(authorizeDepartmentCentralIntakeRead({
      authenticatedUid: 'staff-a', membership: invalid, incident: unassignedCitizenReport,
    }), { allowed: false, reason: 'membership_invalid' });
  }
});

test('unknown requested capability is denied', () => {
  assert.deepEqual(authorizeDepartmentCentralIntakeRead({
    authenticatedUid: 'staff-a', membership, incident: unassignedCitizenReport,
    requiredCapability: 'superuser',
  }), { allowed: false, reason: 'capability_missing' });
});

test('station read cannot widen scope beyond canonical membership station IDs', () => {
  assert.equal(authorizeStationIncidentRead({
    authenticatedUid: 'staff-a', membership,
    incident: { ...unassignedCitizenReport, stationId: 'station-b', routingStatus: 'assigned' },
    stationIds: ['station-b'],
  }), false);
  assert.equal(authorizeStationIncidentRead({
    authenticatedUid: 'staff-a', membership,
    incident: { ...unassignedCitizenReport, stationId: 'station-a', routingStatus: 'assigned' },
    stationIds: ['station-a', 'station-b'],
  }), false);
});

test('station read rejects malformed scope lists', () => {
  for (const stationIds of [null, [], ['../station-a']]) {
    assert.equal(authorizeStationIncidentRead({
      authenticatedUid: 'staff-a', membership,
      incident: { ...unassignedCitizenReport, stationId: 'station-a', routingStatus: 'assigned' },
      stationIds,
    }), false);
  }
});


test('malformed helper arguments fail closed without throwing', () => {
  assert.deepEqual(authorizeDepartmentCentralIntakeRead(null), {
    allowed: false, reason: 'identity_mismatch',
  });
  assert.equal(authorizeStationIncidentRead(null), false);
  assert.deepEqual(authorizeDepartmentCentralIntakeRead({
    authenticatedUid: 'staff-a', membership, incident: null,
  }), { allowed: false, reason: 'incident_not_unassigned_citizen_sos' });
  assert.equal(authorizeStationIncidentRead({
    authenticatedUid: 'staff-a', membership, incident: null, stationIds: ['station-a'],
  }), false);
});

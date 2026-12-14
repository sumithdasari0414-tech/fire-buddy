const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCanonicalStaffMembership } = require('../lib/staffMembership');

const base = {
  uid: 'staff-a',
  organizationId: 'department-a',
  role: 'dispatcher',
  status: 'active',
  stationIds: ['station-a'],
};

test('legacy membership defaults capabilities to empty for every existing role', () => {
  for (const role of ['viewer', 'responder', 'dispatcher', 'admin']) {
    const parsed = parseCanonicalStaffMembership('staff-a', { ...base, role });
    assert.equal(parsed.valid, true);
    assert.deepEqual(parsed.membership.capabilities, []);
  }
});

test('explicit known capability is retained only for its canonical organization', () => {
  const parsed = parseCanonicalStaffMembership('staff-a', {
    ...base,
    capabilities: [{ capability: 'citizen_sos_intake_view', organizationId: 'department-a' }],
  });
  assert.equal(parsed.valid, true);
  assert.deepEqual(parsed.membership.capabilities, [
    { capability: 'citizen_sos_intake_view', organizationId: 'department-a' },
  ]);
});

test('unknown, malformed, duplicate and cross-organization capability grants are rejected', () => {
  const invalidGrants = [
    [{ capability: 'superuser', organizationId: 'department-a' }],
    ['citizen_sos_intake_view'],
    [{ capability: 'citizen_sos_intake_view', organizationId: 'department-b' }],
    [
      { capability: 'citizen_sos_intake_view', organizationId: 'department-a' },
      { capability: 'citizen_sos_intake_view', organizationId: 'department-a' },
    ],
    [{ capability: 'citizen_sos_verify', organizationId: 'department-a', role: 'admin' }],
    null,
  ];
  for (const capabilities of invalidGrants) {
    const parsed = parseCanonicalStaffMembership('staff-a', { ...base, capabilities });
    assert.equal(parsed.valid, false);
    assert.equal(parsed.reason, 'membership_capabilities_invalid');
  }
});

test('station membership does not create a department intake capability', () => {
  const parsed = parseCanonicalStaffMembership('staff-a', base);
  assert.equal(parsed.valid, true);
  assert.deepEqual(parsed.membership.stationIds, ['station-a']);
  assert.deepEqual(parsed.membership.capabilities, []);
});

test('inactive membership can be parsed but remains inactive for downstream authorization', () => {
  const parsed = parseCanonicalStaffMembership('staff-a', {
    ...base, status: 'suspended',
    capabilities: [{ capability: 'citizen_sos_verify', organizationId: 'department-a' }],
  });
  assert.equal(parsed.valid, true);
  assert.equal(parsed.membership.status, 'suspended');
});

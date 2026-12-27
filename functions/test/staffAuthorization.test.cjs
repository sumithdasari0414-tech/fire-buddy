const test = require('node:test');
const assert = require('node:assert/strict');
const { authorizeOperationalRequest } = require('../lib/staffAuthorization');

const identity = {
  uid: 'staff-a',
  emailVerified: true,
  signInProvider: 'password',
};
const membership = {
  uid: 'staff-a',
  organizationId: 'department-a',
  role: 'dispatcher',
  status: 'active',
  stationIds: ['station-a'],
};
const resource = { organizationId: 'department-a', stationId: 'station-a' };
const input = (overrides = {}) => ({
  identity, authUserDisabled: false, membership, resource,
  allowedRoles: ['dispatcher'], ...overrides,
});

test('valid verified staff identity is authorized only for its canonical station', () => {
  assert.deepEqual(authorizeOperationalRequest(input()), {
    allowed: true, uid: 'staff-a', organizationId: 'department-a',
    stationId: 'station-a', role: 'dispatcher',
  });
});

test('anonymous and unverified identities are denied', () => {
  assert.deepEqual(authorizeOperationalRequest(input({
    identity: { ...identity, signInProvider: 'anonymous' },
  })), { allowed: false, reason: 'anonymous_identity' });
  assert.deepEqual(authorizeOperationalRequest(input({
    identity: { ...identity, emailVerified: false },
  })), { allowed: false, reason: 'email_unverified' });
});

test('malformed identity objects fail closed without throwing', () => {
  for (const malformed of [
    { uid: 'staff-a', emailVerified: true, signInProvider: 7 },
    { uid: 'staff-a', emailVerified: true, signInProvider: '  ' },
    { uid: 'staff-a', emailVerified: true },
    null,
  ]) {
    assert.deepEqual(authorizeOperationalRequest(input({ identity: malformed })), {
      allowed: false, reason: 'identity_missing',
    });
  }
});

test('disabled or indeterminate Auth user state is denied', () => {
  assert.deepEqual(authorizeOperationalRequest(input({ authUserDisabled: true })), {
    allowed: false, reason: 'auth_user_disabled',
  });
  assert.deepEqual(authorizeOperationalRequest(input({ authUserDisabled: undefined })), {
    allowed: false, reason: 'auth_user_disabled',
  });
});

test('malformed resource and allowed-role inputs fail closed', () => {
  for (const overrides of [
    { resource: null },
    { resource: [] },
    { allowedRoles: null },
    { allowedRoles: ['dispatcher', 'superuser'] },
  ]) {
    assert.deepEqual(authorizeOperationalRequest(input(overrides)), {
      allowed: false, reason: 'membership_scope_invalid',
    });
  }
});

test('organization mismatch, missing station and cross-station access are denied', () => {
  assert.deepEqual(authorizeOperationalRequest(input({
    resource: { organizationId: 'department-b', stationId: 'station-a' },
  })), { allowed: false, reason: 'organization_mismatch' });
  assert.deepEqual(authorizeOperationalRequest(input({
    resource: { organizationId: 'department-a', stationId: null },
  })), { allowed: false, reason: 'station_scope_missing' });
  assert.deepEqual(authorizeOperationalRequest(input({
    resource: { organizationId: 'department-a', stationId: 'station-b' },
  })), { allowed: false, reason: 'station_not_permitted' });
});

test('organization admin can authorize organization-level resources but not other organizations', () => {
  const admin = { ...membership, role: 'admin', stationIds: [] };
  assert.equal(authorizeOperationalRequest(input({
    membership: admin, resource: { organizationId: 'department-a', stationId: null },
    allowedRoles: ['admin'],
  })).allowed, true);
  assert.deepEqual(authorizeOperationalRequest(input({
    membership: admin, resource: { organizationId: 'department-b', stationId: null },
    allowedRoles: ['admin'],
  })), { allowed: false, reason: 'organization_mismatch' });
});

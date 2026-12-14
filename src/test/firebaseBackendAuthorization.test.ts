import { describe, expect, it } from 'vitest';
import {
  authorizeOperationalRequest,
  type CanonicalStaffMembership,
  type VerifiedFirebaseIdentity,
} from '../../functions/src/staffAuthorization';

const identity: VerifiedFirebaseIdentity = {
  uid: 'staff-1', emailVerified: true, signInProvider: 'password',
};
const membership: CanonicalStaffMembership = {
  uid: 'staff-1', organizationId: 'org-1', role: 'dispatcher',
  status: 'active', stationIds: ['station-1'],
};
const resource = { organizationId: 'org-1', stationId: 'station-1' };
const allowedRoles = ['dispatcher', 'admin'] as const;
const authorize = (overrides: Partial<Parameters<typeof authorizeOperationalRequest>[0]> = {}) =>
  authorizeOperationalRequest({
    identity, membership, resource, authUserDisabled: false, allowedRoles, ...overrides,
  });

describe('Firebase trusted-backend authorization policy', () => {
  it('allows an active dispatcher for a station in their canonical organization membership', () => {
    expect(authorize()).toEqual({
      allowed: true, uid: 'staff-1', organizationId: 'org-1', stationId: 'station-1', role: 'dispatcher',
    });
  });

  it('rejects missing, anonymous and unverified identities', () => {
    expect(authorize({ identity: null })).toEqual({ allowed: false, reason: 'identity_missing' });
    expect(authorize({ identity: { ...identity, signInProvider: 'anonymous' } }))
      .toEqual({ allowed: false, reason: 'anonymous_identity' });
    expect(authorize({ identity: { ...identity, emailVerified: false } }))
      .toEqual({ allowed: false, reason: 'email_unverified' });
  });

  it('rejects disabled Auth users and missing membership', () => {
    expect(authorize({ authUserDisabled: true }))
      .toEqual({ allowed: false, reason: 'auth_user_disabled' });
    expect(authorize({ membership: null }))
      .toEqual({ allowed: false, reason: 'membership_missing' });
  });

  it('rejects mismatched UID, suspended membership and malformed membership scope', () => {
    expect(authorize({ membership: { ...membership, uid: 'staff-2' } }))
      .toEqual({ allowed: false, reason: 'membership_identity_mismatch' });
    expect(authorize({ membership: { ...membership, status: 'suspended' } }))
      .toEqual({ allowed: false, reason: 'membership_inactive' });
    expect(authorize({ membership: { ...membership, organizationId: '', stationIds: null as never } }))
      .toEqual({ allowed: false, reason: 'membership_scope_invalid' });
  });

  it('rejects whitespace-only identity and malformed station membership entries', () => {
    expect(authorize({ identity: { ...identity, uid: '   ' } }))
      .toEqual({ allowed: false, reason: 'identity_missing' });
    expect(authorize({ membership: { ...membership, stationIds: ['station-1', '   '] } }))
      .toEqual({ allowed: false, reason: 'membership_scope_invalid' });
  });

  it('rejects a role outside the operation allowlist', () => {
    expect(authorize({ allowedRoles: ['viewer'] }))
      .toEqual({ allowed: false, reason: 'role_not_permitted' });
  });

  it('rejects cross-organization and cross-station access', () => {
    expect(authorize({ resource: { organizationId: 'org-2', stationId: 'station-1' } }))
      .toEqual({ allowed: false, reason: 'organization_mismatch' });
    expect(authorize({ resource: { organizationId: 'org-1', stationId: 'station-2' } }))
      .toEqual({ allowed: false, reason: 'station_not_permitted' });
  });

  it('requires station scope for non-admin roles', () => {
    expect(authorize({ resource: { organizationId: 'org-1' } }))
      .toEqual({ allowed: false, reason: 'station_scope_missing' });
  });

  it('allows an organization admin across stations but never across organizations', () => {
    const adminMembership = { ...membership, role: 'admin' as const, stationIds: [] };
    expect(authorize({
      membership: adminMembership,
      resource: { organizationId: 'org-1', stationId: 'station-other' },
    }).allowed).toBe(true);
    expect(authorize({
      membership: adminMembership,
      resource: { organizationId: 'org-2', stationId: 'station-other' },
    })).toEqual({ allowed: false, reason: 'organization_mismatch' });
  });
});

import { describe, expect, it } from 'vitest';
import {
  authorizeOperationalRequest,
  type BackendStaffRole,
  type CanonicalStaffMembership,
} from '../../functions/src/staffAuthorization';

const identity = { uid: 'staff-1', emailVerified: true, signInProvider: 'password' };
const roles: BackendStaffRole[] = ['viewer', 'responder', 'dispatcher', 'admin'];

function membership(role: BackendStaffRole, overrides: Partial<CanonicalStaffMembership> = {}): CanonicalStaffMembership {
  return {
    uid: identity.uid,
    organizationId: 'org-a',
    role,
    status: 'active',
    stationIds: ['station-a'],
    ...overrides,
  };
}
function authorize(
  role: BackendStaffRole,
  resource: { organizationId: string; stationId?: string | null },
  overrides: Partial<CanonicalStaffMembership> = {},
  allowedRoles: readonly BackendStaffRole[] = roles,
) {
  return authorizeOperationalRequest({
    identity,
    authUserDisabled: false,
    membership: membership(role, overrides),
    resource,
    allowedRoles,
  });
}

describe('staff authorization organization/station matrix', () => {
  it.each(roles)('%s can read a resource inside its canonical organization and station scope', (role) => {
    expect(authorize(role, { organizationId: 'org-a', stationId: 'station-a' }).allowed).toBe(true);
  });

  it.each(roles)('%s is denied when resource organization differs', (role) => {
    expect(authorize(role, { organizationId: 'org-b', stationId: 'station-a' }))
      .toMatchObject({ allowed: false, reason: 'organization_mismatch' });
  });

  it.each(['viewer', 'responder', 'dispatcher'] as const)('%s is denied for a station outside membership', (role) => {
    expect(authorize(role, { organizationId: 'org-a', stationId: 'station-b' }))
      .toMatchObject({ allowed: false, reason: 'station_not_permitted' });
  });

  it('organization admin remains organization-scoped but is not limited to one station', () => {
    expect(authorize('admin', { organizationId: 'org-a', stationId: 'station-b' }).allowed).toBe(true);
    expect(authorize('admin', { organizationId: 'org-b', stationId: 'station-b' }))
      .toMatchObject({ allowed: false, reason: 'organization_mismatch' });
  });

  it.each(['viewer', 'responder', 'dispatcher'] as const)('%s cannot access an organization-wide resource without station scope', (role) => {
    expect(authorize(role, { organizationId: 'org-a', stationId: null }))
      .toMatchObject({ allowed: false, reason: 'station_scope_missing' });
    expect(authorize(role, { organizationId: 'org-a', stationId: 'station-a' }, { stationIds: [] }))
      .toMatchObject({ allowed: false, reason: 'station_not_permitted' });
  });

  it.each(roles)('%s is denied when membership is suspended or revoked', (role) => {
    for (const status of ['suspended', 'revoked'] as const) {
      expect(authorize(role, { organizationId: 'org-a', stationId: 'station-a' }, { status }))
        .toMatchObject({ allowed: false, reason: 'membership_inactive' });
    }
  });

  it.each(['viewer', 'responder', 'dispatcher'] as const)('%s cannot use a role omitted from the operation allowlist', (role) => {
    expect(authorize(role, { organizationId: 'org-a', stationId: 'station-a' }, {}, ['admin']))
      .toMatchObject({ allowed: false, reason: 'role_not_permitted' });
  });
});

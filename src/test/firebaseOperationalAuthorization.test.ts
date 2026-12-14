import { describe, expect, it } from 'vitest';
import { authorizeStaffForOperationalResource } from '../../functions/src/operationalAuthorization';

const identity = { uid: 'staff-1', emailVerified: true, signInProvider: 'password' };
const membership = {
  path: 'organizations/org-1/staff/staff-1',
  data: { uid: 'staff-1', organizationId: 'org-1', role: 'responder', status: 'active', stationIds: ['station-1'] },
};
function setup(resource: unknown) {
  return {
    identity,
    authUserDisabled: false,
    collection: 'incidents',
    resourceId: 'incident-1',
    allowedRoles: ['viewer', 'responder', 'dispatcher', 'admin'] as const,
    membershipRepository: { findMembershipDocumentsByUid: async () => [membership] },
    resourceRepository: { findById: async () => resource ? { id: 'incident-1', data: resource } : null },
  };
}

describe('authorizeStaffForOperationalResource', () => {
  it('authorizes a responder only when server-read org and station match', async () => {
    const result = await authorizeStaffForOperationalResource(setup({
      organizationId: 'org-1', stationId: 'station-1',
    }));
    expect(result.authorized).toBe(true);
    if (result.authorized) {
      expect(result.decision.uid).toBe('staff-1');
      expect(result.decision.stationId).toBe('station-1');
      expect(result.resource.resourceId).toBe('incident-1');
    }
  });

  it('denies cross-organization and cross-station access', async () => {
    expect(await authorizeStaffForOperationalResource(setup({
      organizationId: 'org-other', stationId: 'station-1',
    }))).toEqual({ authorized: false, reason: 'organization_mismatch' });
    expect(await authorizeStaffForOperationalResource(setup({
      organizationId: 'org-1', stationId: 'station-2',
    }))).toEqual({ authorized: false, reason: 'station_not_permitted' });
  });

  it('denies legacy records without explicit ownership scope', async () => {
    expect(await authorizeStaffForOperationalResource(setup({
      title: 'Legacy incident', city: 'Example',
    }))).toEqual({ authorized: false, reason: 'resource_document_invalid' });
  });

  it('denies roles not permitted for the server-selected operation', async () => {
    const input = { ...setup({ organizationId: 'org-1', stationId: 'station-1' }), allowedRoles: ['admin'] as const };
    expect(await authorizeStaffForOperationalResource(input))
      .toEqual({ authorized: false, reason: 'role_not_permitted' });
  });

  it('fails closed for inactive or ambiguous memberships', async () => {
    const inactive = {
      ...setup({ organizationId: 'org-1', stationId: 'station-1' }),
      membershipRepository: {
        findMembershipDocumentsByUid: async () => [{
          ...membership,
          data: { ...membership.data, status: 'suspended' },
        }],
      },
    };
    expect(await authorizeStaffForOperationalResource(inactive))
      .toEqual({ authorized: false, reason: 'membership_inactive' });
    const ambiguous = {
      ...setup({ organizationId: 'org-1', stationId: 'station-1' }),
      membershipRepository: {
        findMembershipDocumentsByUid: async () => [membership, { ...membership, path: 'organizations/org-2/staff/staff-1' }],
      },
    };
    expect(await authorizeStaffForOperationalResource(ambiguous))
      .toEqual({ authorized: false, reason: 'membership_ambiguous' });
  });
  it('rejects disabled, anonymous and unverified identities before repository reads', async () => {
    let membershipReads = 0;
    let resourceReads = 0;
    const base = setup({ organizationId: 'org-1', stationId: 'station-1' });
    const input = {
      ...base,
      membershipRepository: {
        findMembershipDocumentsByUid: async () => {
          membershipReads += 1;
          return [membership];
        },
      },
      resourceRepository: {
        findById: async () => {
          resourceReads += 1;
          return { id: 'incident-1', data: { organizationId: 'org-1', stationId: 'station-1' } };
        },
      },
    };

    expect(await authorizeStaffForOperationalResource({ ...input, authUserDisabled: true }))
      .toEqual({ authorized: false, reason: 'auth_user_disabled' });
    expect(await authorizeStaffForOperationalResource({
      ...input,
      identity: { ...identity, signInProvider: 'anonymous' },
    })).toEqual({ authorized: false, reason: 'anonymous_identity' });
    expect(await authorizeStaffForOperationalResource({
      ...input,
      identity: { ...identity, emailVerified: false },
    })).toEqual({ authorized: false, reason: 'email_unverified' });

    expect(membershipReads).toBe(0);
    expect(resourceReads).toBe(0);
  });

  it('does not read an operational resource when canonical membership lookup fails', async () => {
    let resourceReads = 0;
    const input = {
      ...setup({ organizationId: 'org-1', stationId: 'station-1' }),
      membershipRepository: { findMembershipDocumentsByUid: async () => { throw new Error('synthetic lookup failure'); } },
      resourceRepository: {
        findById: async () => {
          resourceReads += 1;
          return { id: 'incident-1', data: { organizationId: 'org-1', stationId: 'station-1' } };
        },
      },
    };
    expect(await authorizeStaffForOperationalResource(input))
      .toEqual({ authorized: false, reason: 'membership_lookup_failed' });
    expect(resourceReads).toBe(0);
  });

});

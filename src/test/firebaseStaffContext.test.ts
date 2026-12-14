import { describe, expect, it, vi } from 'vitest';
import { resolveAuthenticatedStaffContext } from '../../functions/src/staffContext';
import type { FirebaseAdminAuthAdapter } from '../../functions/src/authentication';
import type { StaffMembershipRepository } from '../../functions/src/staffMembershipResolver';

const auth: FirebaseAdminAuthAdapter = {
  verifyIdToken: vi.fn(async () => ({
    uid: 'staff-1', email_verified: true, firebase: { sign_in_provider: 'password' },
  })),
  getUser: vi.fn(async () => ({ uid: 'staff-1', disabled: false, emailVerified: true })),
};

describe('authenticated staff context composition', () => {
  it('joins verified Auth UID to server-resolved canonical membership', async () => {
    const memberships: StaffMembershipRepository = {
      findMembershipDocumentsByUid: vi.fn(async (uid) => [{
        path: 'organizations/org-1/staff/staff-1',
        data: {
          uid, organizationId: 'org-1', role: 'dispatcher',
          status: 'active', stationIds: ['station-1'],
        },
      }]),
    };
    const result = await resolveAuthenticatedStaffContext('Bearer synthetic-token', auth, memberships);
    expect(result.identity.uid).toBe('staff-1');
    expect(result.membership.found).toBe(true);
    if (result.membership.found) {
      expect(result.membership.membership.uid).toBe(result.identity.uid);
    }
    expect(memberships.findMembershipDocumentsByUid).toHaveBeenCalledWith('staff-1');
  });

  it('does not query membership when authentication fails', async () => {
    const memberships: StaffMembershipRepository = {
      findMembershipDocumentsByUid: vi.fn(async () => []),
    };
    const invalidAuth: FirebaseAdminAuthAdapter = {
      verifyIdToken: vi.fn(async () => { throw new Error('invalid'); }),
      getUser: vi.fn(async () => ({ uid: 'staff-1', disabled: false, emailVerified: true })),
    };
    await expect(resolveAuthenticatedStaffContext('Bearer invalid-token', invalidAuth, memberships))
      .rejects.toMatchObject({ code: 'token_invalid_or_revoked' });
    expect(memberships.findMembershipDocumentsByUid).not.toHaveBeenCalled();
  });
});

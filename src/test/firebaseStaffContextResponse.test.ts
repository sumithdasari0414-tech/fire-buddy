import { describe, expect, it } from 'vitest';
import { toPublicActiveStaffContext } from '../../functions/src/staffContextResponse';
import type { resolveAuthenticatedStaffContext } from '../../functions/src/staffContext';

type Context = Awaited<ReturnType<typeof resolveAuthenticatedStaffContext>>;

const base = {
  identity: { uid: 'staff-1', emailVerified: true, signInProvider: 'password' },
  authUserDisabled: false as const,
};

describe('public active staff context projection', () => {
  it('returns only minimal self membership fields for an active member', () => {
    const context = {
      ...base,
      membership: {
        found: true as const,
        documentPath: 'organizations/org-1/staff/staff-1',
        membership: {
          uid: 'staff-1', organizationId: 'org-1', role: 'dispatcher' as const,
          status: 'active' as const, stationIds: ['station-1'],
        },
      },
    } satisfies Context;
    expect(toPublicActiveStaffContext(context)).toEqual({
      uid: 'staff-1', organizationId: 'org-1', role: 'dispatcher',
      stationIds: ['station-1'],
    });
    expect(toPublicActiveStaffContext(context)).not.toHaveProperty('documentPath');
  });

  it('returns no public context for missing, ambiguous or invalid membership', () => {
    expect(toPublicActiveStaffContext({
      ...base, membership: { found: false, reason: 'membership_missing' },
    })).toBeNull();
    expect(toPublicActiveStaffContext({
      ...base, membership: { found: false, reason: 'membership_ambiguous' },
    })).toBeNull();
  });

  it('returns no public context for suspended or revoked members', () => {
    for (const status of ['suspended', 'revoked'] as const) {
      expect(toPublicActiveStaffContext({
        ...base,
        membership: {
          found: true,
          documentPath: 'organizations/org-1/staff/staff-1',
          membership: {
            uid: 'staff-1', organizationId: 'org-1', role: 'dispatcher',
            status, stationIds: ['station-1'],
          },
        },
      })).toBeNull();
    }
  });
});

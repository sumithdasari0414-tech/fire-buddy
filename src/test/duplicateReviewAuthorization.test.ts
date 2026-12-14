import { describe, expect, it } from 'vitest';
import { toDuplicateReviewActor } from '../../functions/src/duplicateReviewAuthorization';

const membership = {
  found: true as const,
  documentPath: 'organizations/org-a/staff/staff-a',
  membership: {
    uid: 'staff-a', organizationId: 'org-a', role: 'dispatcher' as const,
    status: 'active' as const, stationIds: ['station-a'],
  },
};

describe('duplicate review actor derivation', () => {
  it('derives actor scope from active canonical membership', () => {
    expect(toDuplicateReviewActor({ identity: { uid: 'staff-a' }, membership }))
      .toEqual({
        uid: 'staff-a', role: 'dispatcher', organizationId: 'org-a',
        stationIds: ['station-a'], membershipActive: true,
      });
  });
  it('allows organization administrators without station-list query limits', () => {
    const manyStations = Array.from({ length: 40 }, (_, index) => `station-${index}`);
    const adminMembership = {
      found: true as const,
      documentPath: 'organizations/org-a/staff/admin-a',
      membership: {
        uid: 'admin-a', organizationId: 'org-a', role: 'admin' as const,
        status: 'active' as const, stationIds: manyStations,
      },
    };
    expect(toDuplicateReviewActor({ identity: { uid: 'admin-a' }, membership: adminMembership })?.stationIds)
      .toHaveLength(40);
  });
  it('rejects dispatchers with no bounded station scope', () => {
    const noStations = {
      found: true as const,
      documentPath: 'organizations/org-a/staff/staff-a',
      membership: { ...membership.membership, stationIds: [] },
    };
    expect(toDuplicateReviewActor({ identity: { uid: 'staff-a' }, membership: noStations })).toBeNull();
  });
  it('rejects missing, mismatched, inactive and underprivileged memberships', () => {
    expect(toDuplicateReviewActor({ identity: { uid: 'staff-a' }, membership: { found: false, reason: 'membership_missing' } })).toBeNull();
    expect(toDuplicateReviewActor({ identity: { uid: 'other' }, membership })).toBeNull();
    expect(toDuplicateReviewActor({ identity: { uid: 'staff-a' }, membership: { ...membership, membership: { ...membership.membership, status: 'suspended' } } })).toBeNull();
    expect(toDuplicateReviewActor({ identity: { uid: 'staff-a' }, membership: { ...membership, membership: { ...membership.membership, role: 'responder' } } })).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { authorizeOperationalRequest } from '../../functions/src/staffAuthorization';

const identity = { uid: 'staff-1', emailVerified: true, signInProvider: 'password' };
const membership = {
  uid: 'staff-1',
  organizationId: 'org-1',
  role: 'responder' as const,
  status: 'active' as const,
  stationIds: ['station-1'],
};
const input = {
  identity,
  authUserDisabled: false,
  membership,
  resource: { organizationId: 'org-1', stationId: 'station-1' },
  allowedRoles: ['viewer', 'responder', 'dispatcher', 'admin'] as const,
};

describe('pure staff authorization policy identifier validation', () => {
  it('accepts a valid same-organization and same-station identity', () => {
    expect(authorizeOperationalRequest(input)).toMatchObject({
      allowed: true, uid: 'staff-1', organizationId: 'org-1', stationId: 'station-1', role: 'responder',
    });
  });

  it('rejects malformed authenticated UIDs before membership evaluation', () => {
    for (const uid of ['staff/1', 'staff' + String.fromCharCode(10) + '1', 's'.repeat(129), ' staff-1', 'staff' + String.fromCharCode(133) + '1']) {
      expect(authorizeOperationalRequest({ ...input, identity: { ...identity, uid } }))
        .toEqual({ allowed: false, reason: 'identity_missing' });
    }
  });

  it('rejects malformed membership UIDs', () => {
    expect(authorizeOperationalRequest({
      ...input, membership: { ...membership, uid: 'staff/1' },
    })).toEqual({ allowed: false, reason: 'membership_identity_mismatch' });
  });

  it('rejects malformed organization scope on either side', () => {
    expect(authorizeOperationalRequest({
      ...input, membership: { ...membership, organizationId: 'org/1' },
    })).toEqual({ allowed: false, reason: 'membership_scope_invalid' });
    expect(authorizeOperationalRequest({
      ...input, resource: { organizationId: 'org' + String.fromCharCode(10) + '1', stationId: 'station-1' },
    })).toEqual({ allowed: false, reason: 'membership_scope_invalid' });
    expect(authorizeOperationalRequest({
      ...input, membership: { ...membership, organizationId: 'org' + String.fromCharCode(133) + '1' },
    })).toEqual({ allowed: false, reason: 'membership_scope_invalid' });
  });

  it('rejects malformed station membership entries and resource station IDs', () => {
    expect(authorizeOperationalRequest({
      ...input, membership: { ...membership, stationIds: ['station/other'] },
    })).toEqual({ allowed: false, reason: 'membership_scope_invalid' });
    expect(authorizeOperationalRequest({
      ...input, resource: { organizationId: 'org-1', stationId: 'station' + String.fromCharCode(10) + '1' },
    })).toEqual({ allowed: false, reason: 'membership_scope_invalid' });
    expect(authorizeOperationalRequest({
      ...input, resource: { organizationId: 'org-1', stationId: 'station' + String.fromCharCode(133) + '1' },
    })).toEqual({ allowed: false, reason: 'membership_scope_invalid' });
  });

  it('retains organization-wide admin scope without requiring a station assignment', () => {
    expect(authorizeOperationalRequest({
      ...input,
      membership: { ...membership, role: 'admin', stationIds: [] },
      resource: { organizationId: 'org-1', stationId: null },
    })).toMatchObject({ allowed: true, role: 'admin', stationId: null });
  });
});

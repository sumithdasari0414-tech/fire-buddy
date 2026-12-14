import { describe, expect, it } from 'vitest';
import { parseCanonicalStaffMembership } from '../../functions/src/staffMembership';

const validMembership = {
  uid: 'staff-1',
  organizationId: 'org-1',
  role: 'dispatcher',
  status: 'active',
  stationIds: ['station-1', 'station-2'],
};

describe('canonical staff membership parser', () => {
  it('parses a valid server-read membership and defaults legacy capabilities to empty', () => {
    expect(parseCanonicalStaffMembership('staff-1', validMembership)).toEqual({
      valid: true,
      membership: { ...validMembership, capabilities: [] },
    });
  });

  it('rejects missing documents and mismatched UIDs', () => {
    expect(parseCanonicalStaffMembership('staff-1', null))
      .toEqual({ valid: false, reason: 'membership_document_missing' });
    expect(parseCanonicalStaffMembership('staff-1', { ...validMembership, uid: 'staff-2' }))
      .toEqual({ valid: false, reason: 'membership_uid_mismatch' });
  });

  it('rejects missing organization, unknown role and invalid status', () => {
    expect(parseCanonicalStaffMembership('staff-1', { ...validMembership, organizationId: ' ' }))
      .toEqual({ valid: false, reason: 'membership_fields_invalid' });
    expect(parseCanonicalStaffMembership('staff-1', { ...validMembership, role: 'superuser' }))
      .toEqual({ valid: false, reason: 'membership_role_invalid' });
    expect(parseCanonicalStaffMembership('staff-1', { ...validMembership, status: 'pending' }))
      .toEqual({ valid: false, reason: 'membership_status_invalid' });
  });

  it('rejects missing, blank or malformed station scope', () => {
    expect(parseCanonicalStaffMembership('staff-1', { ...validMembership, stationIds: undefined }))
      .toEqual({ valid: false, reason: 'membership_station_scope_invalid' });
    expect(parseCanonicalStaffMembership('staff-1', { ...validMembership, stationIds: ['station-1', ' '] }))
      .toEqual({ valid: false, reason: 'membership_station_scope_invalid' });
  });

  it('normalizes whitespace and removes duplicate station IDs', () => {
    expect(parseCanonicalStaffMembership('staff-1', {
      ...validMembership, organizationId: ' org-1 ', stationIds: [' station-1 ', 'station-1'],
    })).toEqual({
      valid: true,
      membership: { ...validMembership, organizationId: 'org-1', stationIds: ['station-1'], capabilities: [] },
    });
  });

  it('rejects membership fields inherited from a prototype', () => {
    const inherited = Object.create(validMembership) as object;
    expect(parseCanonicalStaffMembership('staff-1', inherited))
      .toEqual({ valid: false, reason: 'membership_uid_mismatch' });
    const missingStationIds = { ...validMembership };
    delete (missingStationIds as { stationIds?: string[] }).stationIds;
    Object.setPrototypeOf(missingStationIds, { stationIds: ['station-1'] });
    expect(parseCanonicalStaffMembership('staff-1', missingStationIds))
      .toEqual({ valid: false, reason: 'membership_station_scope_invalid' });
  });

  it('rejects path-like, control-character and overlong UID or organization IDs', () => {
    expect(parseCanonicalStaffMembership('staff/1', validMembership))
      .toEqual({ valid: false, reason: 'membership_uid_mismatch' });
    expect(parseCanonicalStaffMembership('staff-1', { ...validMembership, uid: 'staff/1' }))
      .toEqual({ valid: false, reason: 'membership_uid_mismatch' });
    expect(parseCanonicalStaffMembership('staff-1', { ...validMembership, organizationId: 'org/1' }))
      .toEqual({ valid: false, reason: 'membership_fields_invalid' });
    expect(parseCanonicalStaffMembership('staff-1', { ...validMembership, organizationId: 'o'.repeat(129) }))
      .toEqual({ valid: false, reason: 'membership_fields_invalid' });
  });

  it('rejects control characters even when whitespace normalization would trim them', () => {
    expect(parseCanonicalStaffMembership('staff-1', {
      ...validMembership, organizationId: 'org-1' + String.fromCharCode(10),
    })).toEqual({ valid: false, reason: 'membership_fields_invalid' });
    expect(parseCanonicalStaffMembership('staff-1', {
      ...validMembership, stationIds: ['station-1' + String.fromCharCode(10)],
    })).toEqual({ valid: false, reason: 'membership_station_scope_invalid' });
    expect(parseCanonicalStaffMembership('staff-1', {
      ...validMembership, organizationId: 'org-1' + String.fromCharCode(133),
    })).toEqual({ valid: false, reason: 'membership_fields_invalid' });
    expect(parseCanonicalStaffMembership('staff-1', {
      ...validMembership, stationIds: ['station-1' + String.fromCharCode(133)],
    })).toEqual({ valid: false, reason: 'membership_station_scope_invalid' });
  });

  it('rejects path-like, control-character and overlong station IDs', () => {
    for (const stationId of ['station/other', 'station' + String.fromCharCode(10) + 'other', 's'.repeat(129)]) {
      expect(parseCanonicalStaffMembership('staff-1', {
        ...validMembership, stationIds: [stationId],
      })).toEqual({ valid: false, reason: 'membership_station_scope_invalid' });
    }
  });

  it('permits organization admins with an explicit empty station list', () => {
    expect(parseCanonicalStaffMembership('staff-1', {
      ...validMembership, role: 'admin', stationIds: [],
    })).toEqual({
      valid: true,
      membership: { ...validMembership, role: 'admin', stationIds: [], capabilities: [] },
    });
  });
});

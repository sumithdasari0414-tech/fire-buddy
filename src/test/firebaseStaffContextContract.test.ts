import { describe, expect, it } from 'vitest';
import { parsePublicStaffContext } from '../integrations/firebase/staffContextContract';

describe('parsePublicStaffContext', () => {
  it('accepts a minimal valid staff context', () => {
    expect(parsePublicStaffContext({
      uid: 'staff-1',
      organizationId: 'org-1',
      role: 'dispatcher',
      stationIds: ['station-1'],
    })).toEqual({
      uid: 'staff-1',
      organizationId: 'org-1',
      role: 'dispatcher',
      stationIds: ['station-1'],
    });
  });

  it('strips unexpected fields from the response', () => {
    expect(parsePublicStaffContext({
      uid: 'staff-1',
      organizationId: 'org-1',
      role: 'viewer',
      stationIds: [],
      documentPath: 'private/path',
      auditMetadata: { secret: true },
    })).toEqual({
      uid: 'staff-1', organizationId: 'org-1', role: 'viewer', stationIds: [],
    });
  });

  it('rejects malformed roles, identifiers and station scopes', () => {
    const valid = {
      uid: 'staff-1', organizationId: 'org-1', role: 'dispatcher', stationIds: ['station-1'],
    };
    expect(() => parsePublicStaffContext({ ...valid, role: 'owner' })).toThrow();
    expect(() => parsePublicStaffContext({ ...valid, uid: '' })).toThrow();
    expect(() => parsePublicStaffContext({ ...valid, uid: 'staff' + String.fromCharCode(133) + '1' })).toThrow();
    expect(() => parsePublicStaffContext({ ...valid, organizationId: 'org' + String.fromCharCode(133) + '1' })).toThrow();
    expect(() => parsePublicStaffContext({ ...valid, stationIds: ['station' + String.fromCharCode(133) + '1'] })).toThrow();
    expect(() => parsePublicStaffContext({ ...valid, stationIds: ['station-1', 'station-1'] })).toThrow();
    expect(() => parsePublicStaffContext({ ...valid, stationIds: Array(101).fill('station') })).toThrow();
    expect(() => parsePublicStaffContext(null)).toThrow();
  });
});

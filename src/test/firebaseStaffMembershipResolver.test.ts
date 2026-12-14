import { describe, expect, it, vi } from 'vitest';
import {
  resolveCanonicalStaffMembership,
  type StaffMembershipRepository,
} from '../../functions/src/staffMembershipResolver';

const uid = 'staff-1';
const data = {
  uid,
  organizationId: 'org-1',
  role: 'dispatcher',
  status: 'active',
  stationIds: ['station-1'],
};
function repository(documents: Array<{ path: string; data: unknown }> = []): StaffMembershipRepository {
  return { findMembershipDocumentsByUid: vi.fn(async () => documents) };
}

describe('canonical staff membership resolver', () => {
  it('resolves exactly one server-selected organization membership with normalized capabilities', async () => {
    const repo = repository([{ path: 'organizations/org-1/staff/staff-1', data }]);
    await expect(resolveCanonicalStaffMembership(uid, repo)).resolves.toEqual({
      found: true,
      membership: { ...data, capabilities: [] },
      documentPath: 'organizations/org-1/staff/staff-1',
    });
  });

  it('does not query for an invalid UID', async () => {
    const repo = repository();
    await expect(resolveCanonicalStaffMembership(' ', repo)).resolves.toEqual({
      found: false, reason: 'identity_uid_invalid',
    });
    expect(repo.findMembershipDocumentsByUid).not.toHaveBeenCalled();
  });

  it('rejects malformed, overlong and control-character UIDs before querying the repository', async () => {
    const repo = repository();
    for (const invalidUid of ['staff/1', ' staff-1', 'x'.repeat(129), 'staff' + String.fromCharCode(0x85) + '1']) {
      await expect(resolveCanonicalStaffMembership(invalidUid, repo)).resolves.toEqual({
        found: false, reason: 'identity_uid_invalid',
      });
    }
    expect(repo.findMembershipDocumentsByUid).not.toHaveBeenCalled();
  });

  it('fails closed when no membership exists', async () => {
    await expect(resolveCanonicalStaffMembership(uid, repository())).resolves.toEqual({
      found: false, reason: 'membership_missing',
    });
  });

  it('fails closed instead of selecting one when multiple organizations match', async () => {
    await expect(resolveCanonicalStaffMembership(uid, repository([
      { path: 'organizations/org-1/staff/staff-1', data },
      { path: 'organizations/org-2/staff/staff-1', data: { ...data, organizationId: 'org-2' } },
    ]))).resolves.toEqual({ found: false, reason: 'membership_ambiguous' });
  });

  it('rejects paths outside the canonical organizations/{org}/staff/{uid} shape', async () => {
    await expect(resolveCanonicalStaffMembership(uid, repository([
      { path: 'staff/staff-1', data },
    ]))).resolves.toEqual({ found: false, reason: 'membership_path_invalid' });
  });

  it('rejects a document whose organization does not match its path', async () => {
    await expect(resolveCanonicalStaffMembership(uid, repository([
      { path: 'organizations/org-1/staff/staff-1', data: { ...data, organizationId: 'org-2' } },
    ]))).resolves.toEqual({ found: false, reason: 'membership_document_invalid' });
  });

  it('rejects a document whose UID does not match the authenticated UID', async () => {
    await expect(resolveCanonicalStaffMembership(uid, repository([
      { path: 'organizations/org-1/staff/staff-1', data: { ...data, uid: 'staff-2' } },
    ]))).resolves.toEqual({ found: false, reason: 'membership_document_invalid' });
  });

  it('fails closed when the trusted repository lookup errors', async () => {
    const repo: StaffMembershipRepository = {
      findMembershipDocumentsByUid: vi.fn(async () => { throw new Error('private database detail'); }),
    };
    await expect(resolveCanonicalStaffMembership(uid, repo)).resolves.toEqual({
      found: false, reason: 'membership_lookup_failed',
    });
  });
});

import { describe, expect, it, vi } from 'vitest';
import {
  FirebaseAdminStaffMembershipRepository,
  type AdminMembershipFirestore,
} from '../../functions/src/firebaseAdminMembershipRepository';

describe('Firebase Admin staff membership repository adapter', () => {
  it('queries the staff collection group by the authenticated UID and returns document paths', async () => {
    const docs = [{
      ref: { path: 'organizations/org-1/staff/staff-1' },
      data: () => ({
        uid: 'staff-1', organizationId: 'org-1', role: 'dispatcher',
        status: 'active', stationIds: ['station-1'],
      }),
    }];
    const get = vi.fn(async () => ({ docs }));
    const limit = vi.fn(() => ({ get }));
    const where = vi.fn(() => ({ where, limit, get }));
    const collectionGroup = vi.fn(() => ({ where, limit, get }));
    const firestore = { collectionGroup } as unknown as AdminMembershipFirestore;
    const repository = new FirebaseAdminStaffMembershipRepository(firestore);

    await expect(repository.findMembershipDocumentsByUid('staff-1')).resolves.toEqual([{
      path: 'organizations/org-1/staff/staff-1',
      data: {
        uid: 'staff-1', organizationId: 'org-1', role: 'dispatcher',
        status: 'active', stationIds: ['station-1'],
      },
    }]);
    expect(collectionGroup).toHaveBeenCalledWith('staff');
    expect(where).toHaveBeenCalledWith('uid', '==', 'staff-1');
    expect(limit).toHaveBeenCalledWith(2);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('does not issue a Firestore query for blank UIDs', async () => {
    const collectionGroup = vi.fn();
    const repository = new FirebaseAdminStaffMembershipRepository(
      { collectionGroup } as unknown as AdminMembershipFirestore,
    );
    await expect(repository.findMembershipDocumentsByUid(' ')).resolves.toEqual([]);
    expect(collectionGroup).not.toHaveBeenCalled();
  });

  it('propagates repository failures for the resolver to convert to a fail-closed result', async () => {
    const get = vi.fn(async () => { throw new Error('private Firestore error'); });
    const limit = vi.fn(() => ({ get }));
    const where = vi.fn(() => ({ where, limit, get }));
    const collectionGroup = vi.fn(() => ({ where, limit, get }));
    const repository = new FirebaseAdminStaffMembershipRepository(
      { collectionGroup } as unknown as AdminMembershipFirestore,
    );
    await expect(repository.findMembershipDocumentsByUid('staff-1'))
      .rejects.toThrow('private Firestore error');
  });
});

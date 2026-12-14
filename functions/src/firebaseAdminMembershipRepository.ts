/**
 * Firebase Admin Firestore adapter for canonical staff memberships.
 *
 * This adapter must receive an Admin SDK Firestore instance from trusted
 * server code. Never construct it with a browser Firebase client.
 */
import type {
  StaffMembershipDocument,
  StaffMembershipRepository,
} from './staffMembershipResolver';

interface AdminMembershipQueryDocument {
  ref: { path: string };
  data(): unknown;
}
interface AdminMembershipQuerySnapshot {
  docs: readonly AdminMembershipQueryDocument[];
}
interface AdminMembershipQuery {
  where(field: 'uid', operator: '==', value: string): AdminMembershipQuery;
  limit(count: number): AdminMembershipQuery;
  get(): Promise<AdminMembershipQuerySnapshot>;
}
export interface AdminMembershipFirestore {
  collectionGroup(collectionId: 'staff'): AdminMembershipQuery;
}

export class FirebaseAdminStaffMembershipRepository implements StaffMembershipRepository {
  constructor(private readonly firestore: AdminMembershipFirestore) {}

  async findMembershipDocumentsByUid(uid: string): Promise<readonly StaffMembershipDocument[]> {
    if (!uid.trim()) return [];
    const snapshot = await this.firestore
      .collectionGroup('staff')
      .where('uid', '==', uid)
      // Two results are sufficient to fail closed on ambiguous membership;
      // do not scan an unbounded number of documents for a single identity.
      .limit(2)
      .get();

    return snapshot.docs.map((document) => ({
      path: document.ref.path,
      data: document.data(),
    }));
  }
}

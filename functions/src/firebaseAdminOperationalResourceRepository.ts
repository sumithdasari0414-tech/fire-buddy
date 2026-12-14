/**
 * Firebase Admin Firestore repository for exact operational-resource lookup.
 * This adapter is server-only and must never be imported by browser code.
 */
import type {
  OperationalResourceCollection,
  OperationalResourceDocument,
  OperationalResourceRepository,
} from './operationalResource';

interface AdminDocumentSnapshot {
  id: string;
  exists: boolean;
  data(): unknown;
}
interface AdminDocumentReference {
  get(): Promise<AdminDocumentSnapshot>;
}
interface AdminCollectionReference {
  doc(id: string): AdminDocumentReference;
}
export interface AdminOperationalFirestore {
  collection(name: OperationalResourceCollection): AdminCollectionReference;
}

export class FirebaseAdminOperationalResourceRepository implements OperationalResourceRepository {
  constructor(private readonly firestore: AdminOperationalFirestore) {}

  async findById(
    collection: OperationalResourceCollection,
    id: string,
  ): Promise<OperationalResourceDocument | null> {
    const snapshot = await this.firestore.collection(collection).doc(id).get();
    if (!snapshot.exists) return null;
    return { id: snapshot.id, data: snapshot.data() };
  }
}

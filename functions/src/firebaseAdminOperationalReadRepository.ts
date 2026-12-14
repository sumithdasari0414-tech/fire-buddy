import { FieldPath, type Firestore, type Query, type QueryDocumentSnapshot } from 'firebase-admin/firestore';
import type { OperationalResourceCollection } from './operationalResource';
import {
  InvalidOperationalReadCursorError,
  type OperationalReadScope,
} from './operationalReadProjection';

export interface OperationalReadPageDocument {
  readonly id: string;
  readonly data: unknown;
}
export interface OperationalReadPageRepository {
  readPage(
    collection: Extract<OperationalResourceCollection, 'incidents' | 'dispatches'>,
    scope: OperationalReadScope,
    pageSize: number,
    cursorId?: string,
  ): Promise<{
    readonly documents: readonly OperationalReadPageDocument[];
    readonly hasMore: boolean;
    readonly nextCursor: string | null;
  }>;
}

/** Admin SDK only. Every query is scoped from the authenticated membership, never request-body scope. */
export class FirebaseAdminOperationalReadRepository implements OperationalReadPageRepository {
  constructor(private readonly firestore: Firestore) {}

  async readPage(
    collection: Extract<OperationalResourceCollection, 'incidents' | 'dispatches'>,
    scope: OperationalReadScope,
    pageSize: number,
    cursorId?: string,
  ) {
    if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 50) {
      throw new RangeError('Invalid operational read page size.');
    }
    let query: Query = this.firestore.collection(collection)
      .where('organizationId', '==', scope.organizationId);
    if (!scope.organizationWide) {
      if (scope.stationIds.length < 1 || scope.stationIds.length > 30) {
        throw new Error('Membership station scope is invalid.');
      }
      query = query.where('stationId', 'in', [...scope.stationIds]);
    }
    query = query.orderBy(FieldPath.documentId(), 'asc');

    if (cursorId !== undefined) {
      const cursor = await this.firestore.collection(collection).doc(cursorId).get();
      const data = cursor.data();
      const stationId = data?.stationId;
      const allowed = cursor.exists &&
        data?.organizationId === scope.organizationId &&
        data?.provenance === 'verified-backend' &&
        typeof stationId === 'string' &&
        (scope.organizationWide || scope.stationIds.includes(stationId)) &&
        !(data?.source === 'citizen_sos' && data?.routingStatus === 'unassigned');
      if (!allowed) throw new InvalidOperationalReadCursorError();
      query = query.startAfter(cursor);
    }

    const snapshot = await query.limit(pageSize + 1).get();
    const hasMore = snapshot.docs.length > pageSize;
    const selected = snapshot.docs.slice(0, pageSize);
    const documents = selected.map((document: QueryDocumentSnapshot) => ({
      id: document.id,
      data: document.data(),
    }));
    return {
      documents,
      hasMore,
      nextCursor: hasMore && selected.length > 0 ? selected[selected.length - 1].id : null,
    };
  }
}

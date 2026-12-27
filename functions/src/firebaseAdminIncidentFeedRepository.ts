import type { BackendStaffRole } from './staffAuthorization';
import { toPublicIncidentSummary, type PublicIncidentSummary } from './incidentSummary';

const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const MAX_PAGE_SIZE = 50;

export interface IncidentFeedScope {
  readonly organizationId: string;
  readonly role: BackendStaffRole;
  readonly stationIds: readonly string[];
}
export interface IncidentFeedPage {
  readonly items: readonly PublicIncidentSummary[];
  readonly nextCursor: string | null;
  readonly observedAt: string;
}
export interface IncidentFeedDocument {
  readonly id: string;
  readonly exists: boolean;
  data(): unknown;
}
export interface IncidentFeedSnapshot {
  readonly docs: readonly IncidentFeedDocument[];
}
export interface IncidentFeedQuery {
  where(field: string, operator: '==' | 'in', value: unknown): IncidentFeedQuery;
  orderBy(field: string, direction: 'asc' | 'desc'): IncidentFeedQuery;
  limit(count: number): IncidentFeedQuery;
  startAfter(document: IncidentFeedDocument): IncidentFeedQuery;
  get(): Promise<IncidentFeedSnapshot>;
}
export interface IncidentFeedCollection extends IncidentFeedQuery {
  doc(id: string): { get(): Promise<IncidentFeedDocument> };
}
export interface IncidentFeedFirestore {
  collection(name: 'incidents'): IncidentFeedCollection;
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
}

function validScope(scope: IncidentFeedScope): boolean {
  if (!scope || !SAFE_ID.test(scope.organizationId)
    || !['viewer', 'responder', 'dispatcher', 'admin'].includes(scope.role)
    || !Array.isArray(scope.stationIds) || scope.stationIds.length > 30
    || scope.stationIds.some((id) => typeof id !== 'string' || !SAFE_ID.test(id))) return false;
  return scope.role === 'admin' || scope.stationIds.length > 0;
}

/**
 * Lists only records with server-stored organization ownership. Station users
 * are additionally constrained by canonical station IDs. Reports whose
 * organizationId/stationId remain null are never added to an operational queue.
 */
export class FirebaseAdminIncidentFeedRepository {
  constructor(private readonly firestore: IncidentFeedFirestore) {}

  async list(input: {
    scope: IncidentFeedScope;
    limit: number;
    cursor?: string | null;
  }): Promise<IncidentFeedPage> {
    if (!validScope(input.scope) || !Number.isSafeInteger(input.limit)
      || input.limit < 1 || input.limit > MAX_PAGE_SIZE
      || (input.cursor !== undefined && input.cursor !== null
        && (typeof input.cursor !== 'string' || !SAFE_ID.test(input.cursor)))) {
      throw new Error('incident_feed_request_invalid');
    }

    const collection = this.firestore.collection('incidents');
    let query = collection
      .where('organizationId', '==', input.scope.organizationId)
      .orderBy('createdAt', 'desc');

    if (input.scope.role !== 'admin') {
      query = query.where('stationId', 'in', [...new Set(input.scope.stationIds)]);
    }

    if (input.cursor) {
      const anchor = await collection.doc(input.cursor).get();
      const anchorData = anchor.exists ? record(anchor.data()) : null;
      if (!anchor.exists || !anchorData
        || anchorData.organizationId !== input.scope.organizationId
        || typeof anchorData.stationId !== 'string'
        || !SAFE_ID.test(anchorData.stationId)
        || (input.scope.role !== 'admin'
          && !input.scope.stationIds.includes(anchorData.stationId))) {
        throw new Error('incident_feed_cursor_invalid');
      }
      query = query.startAfter(anchor);
    }

    const snapshot = await query.limit(input.limit + 1).get();
    const visible: IncidentFeedDocument[] = [];
    for (const document of snapshot.docs) {
      const data = record(document.data());
      if (!data || !SAFE_ID.test(document.id)
        || data.organizationId !== input.scope.organizationId) continue;
      // No role receives station-unassigned or malformed operational records.
      // Central intake records with null organization are already excluded by
      // the organization query; malformed partially-routed records fail closed.
      if (typeof data.stationId !== 'string' || !SAFE_ID.test(data.stationId)) {
        throw new Error('incident_feed_record_scope_invalid');
      }
      if (input.scope.role !== 'admin' && !input.scope.stationIds.includes(data.stationId)) {
        continue;
      }
      visible.push(document);
    }

    const hasMore = visible.length > input.limit;
    const pageDocuments = visible.slice(0, input.limit);
    const items = pageDocuments.map((document) =>
      toPublicIncidentSummary(document.id, record(document.data())!));

    return Object.freeze({
      items: Object.freeze(items),
      nextCursor: hasMore ? pageDocuments[pageDocuments.length - 1]?.id ?? null : null,
      observedAt: new Date().toISOString(),
    });
  }
}

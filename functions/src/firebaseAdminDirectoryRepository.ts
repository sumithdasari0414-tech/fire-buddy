import type { BackendStaffRole } from './staffAuthorization';
import { toPublicStationSummary, type PublicStationSummary } from './stationSummary';
import { toPublicVehicleSummary, type PublicVehicleSummary } from './vehicleSummary';

const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const MAX_PAGE_SIZE = 50;
const MAX_STATIONS = 30;

export interface DirectoryScope {
  readonly organizationId: string;
  readonly role: BackendStaffRole;
  readonly stationIds: readonly string[];
}
export interface DirectoryDocument {
  readonly id: string;
  readonly exists: boolean;
  data(): unknown;
}
export interface DirectorySnapshot { readonly docs: readonly DirectoryDocument[]; }
export interface DirectoryQuery {
  where(field: string, operator: '==' | 'in', value: unknown): DirectoryQuery;
  orderBy(field: string, direction: 'asc' | 'desc'): DirectoryQuery;
  limit(count: number): DirectoryQuery;
  startAfter(document: DirectoryDocument): DirectoryQuery;
  get(): Promise<DirectorySnapshot>;
}
export interface DirectoryCollection extends DirectoryQuery {
  doc(id: string): { get(): Promise<DirectoryDocument> };
}
export interface DirectoryFirestore {
  collection(path: string): DirectoryCollection;
}
export interface StationDirectoryPage {
  readonly items: readonly PublicStationSummary[];
  readonly nextCursor: string | null;
  readonly observedAt: string;
}
export interface VehicleDirectoryPage {
  readonly items: readonly PublicVehicleSummary[];
  readonly nextCursor: string | null;
  readonly observedAt: string;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
}
function validScope(scope: DirectoryScope): boolean {
  return !!scope && SAFE_ID.test(scope.organizationId)
    && ['viewer', 'responder', 'dispatcher', 'admin'].includes(scope.role)
    && Array.isArray(scope.stationIds) && scope.stationIds.length <= MAX_STATIONS
    && scope.stationIds.every((id) => typeof id === 'string' && SAFE_ID.test(id))
    && (scope.role === 'admin' || scope.stationIds.length > 0);
}
function validPage(limit: number, cursor?: string | null): boolean {
  return Number.isSafeInteger(limit) && limit >= 1 && limit <= MAX_PAGE_SIZE
    && (cursor === undefined || cursor === null || (typeof cursor === 'string' && SAFE_ID.test(cursor)));
}
function makePage<T>(items: T[], limit: number, cursor: string | null): {
  items: readonly T[]; nextCursor: string | null; observedAt: string;
} {
  const hasMore = items.length > limit;
  const pageItems = items.slice(0, limit);
  return Object.freeze({
    items: Object.freeze(pageItems),
    nextCursor: hasMore ? cursor : null,
    observedAt: new Date().toISOString(),
  });
}

/**
 * Server-only directory reads against the proposed canonical ownership model:
 * organizations/{organizationId}/stations/{stationId}, and root vehicles
 * carrying immutable organizationId/stationId fields. No browser reads.
 */
export class FirebaseAdminDirectoryRepository {
  constructor(private readonly firestore: DirectoryFirestore) {}

  async listStations(input: {
    scope: DirectoryScope; limit: number; cursor?: string | null;
  }): Promise<StationDirectoryPage> {
    if (!validScope(input.scope) || !validPage(input.limit, input.cursor)) {
      throw new Error('station_directory_request_invalid');
    }
    const collection = this.firestore.collection(`organizations/${input.scope.organizationId}/stations`);
    let query = collection.orderBy('name', 'asc');
    if (input.scope.role !== 'admin') {
      query = query.where('__name__', 'in', [...new Set(input.scope.stationIds)]);
    }
    if (input.cursor) {
      const anchor = await collection.doc(input.cursor).get();
      if (!anchor.exists || !SAFE_ID.test(anchor.id)
        || (input.scope.role !== 'admin' && !input.scope.stationIds.includes(anchor.id))) {
        throw new Error('station_directory_cursor_invalid');
      }
      query = query.startAfter(anchor);
    }
    const snapshot = await query.limit(input.limit + 1).get();
    const items: PublicStationSummary[] = [];
    for (const doc of snapshot.docs) {
      const data = asRecord(doc.data());
      if (!data || !SAFE_ID.test(doc.id)) continue;
      if (typeof data.name !== 'string' || data.name.trim().length === 0) continue;
      if (input.scope.role !== 'admin' && !input.scope.stationIds.includes(doc.id)) continue;
      items.push(toPublicStationSummary(doc.id, data));
    }
    const hasMore = items.length > input.limit;
    const pageItems = items.slice(0, input.limit);
    return Object.freeze({
      items: Object.freeze(pageItems),
      nextCursor: hasMore ? pageItems[pageItems.length - 1]?.id ?? null : null,
      observedAt: new Date().toISOString(),
    });
  }

  async listVehicles(input: {
    scope: DirectoryScope; limit: number; cursor?: string | null;
  }): Promise<VehicleDirectoryPage> {
    if (!validScope(input.scope) || !validPage(input.limit, input.cursor)) {
      throw new Error('vehicle_directory_request_invalid');
    }
    const collection = this.firestore.collection('vehicles');
    let query = collection.where('organizationId', '==', input.scope.organizationId);
    if (input.scope.role !== 'admin') {
      query = query.where('stationId', 'in', [...new Set(input.scope.stationIds)]);
    }
    query = query.orderBy('createdAt', 'desc');
    if (input.cursor) {
      const anchor = await collection.doc(input.cursor).get();
      const data = anchor.exists ? asRecord(anchor.data()) : null;
      if (!anchor.exists || !data || data.organizationId !== input.scope.organizationId
        || typeof data.stationId !== 'string' || !SAFE_ID.test(data.stationId)
        || (input.scope.role !== 'admin' && !input.scope.stationIds.includes(data.stationId))) {
        throw new Error('vehicle_directory_cursor_invalid');
      }
      query = query.startAfter(anchor);
    }
    const snapshot = await query.limit(input.limit + 1).get();
    const items: PublicVehicleSummary[] = [];
    for (const doc of snapshot.docs) {
      const data = asRecord(doc.data());
      if (!data || !SAFE_ID.test(doc.id) || data.organizationId !== input.scope.organizationId
        || typeof data.stationId !== 'string' || !SAFE_ID.test(data.stationId)) {
        throw new Error('vehicle_directory_record_scope_invalid');
      }
      if (input.scope.role !== 'admin' && !input.scope.stationIds.includes(data.stationId)) continue;
      items.push(toPublicVehicleSummary(doc.id, data));
    }
    const hasMore = items.length > input.limit;
    const pageItems = items.slice(0, input.limit);
    return Object.freeze({
      items: Object.freeze(pageItems),
      nextCursor: hasMore ? pageItems[pageItems.length - 1]?.id ?? null : null,
      observedAt: new Date().toISOString(),
    });
  }
}

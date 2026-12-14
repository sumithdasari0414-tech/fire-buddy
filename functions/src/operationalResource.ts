/**
 * Resolve ownership scope from a server-read operational record.
 * Never accept organizationId or stationId from the caller as authority.
 */
export const OPERATIONAL_RESOURCE_COLLECTIONS = [
  'incidents', 'dispatches', 'vehicles', 'alerts', 'stations',
] as const;
export type OperationalResourceCollection = (typeof OPERATIONAL_RESOURCE_COLLECTIONS)[number];

export interface OperationalResourceDocument {
  id: string;
  data: unknown;
}

export interface OperationalResourceRepository {
  findById(collection: OperationalResourceCollection, id: string): Promise<OperationalResourceDocument | null>;
}

export type OperationalResourceResolution =
  | { found: true; collection: OperationalResourceCollection; resourceId: string; organizationId: string; stationId: string | null; data: Record<string, unknown> }
  | { found: false; reason: 'resource_id_invalid' | 'resource_type_invalid' | 'resource_not_found' | 'resource_document_invalid' | 'resource_lookup_failed' };

const allowedCollections: readonly string[] = OPERATIONAL_RESOURCE_COLLECTIONS;

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function boundedId(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 160
    || value !== value.trim() || value.includes('/')) return false;
  return ![...value].some((character) => {
    const code = character.charCodeAt(0);
    return code <= 31 || code >= 127 && code <= 159;
  });
}

/**
 * Returns the exact server-read data snapshot alongside its verified ownership
 * scope. Callers must project a minimal DTO from this same snapshot to avoid a
 * second read and a time-of-check/time-of-use gap.
 */
export async function resolveOperationalResourceScope(
  collection: string,
  resourceId: string,
  repository: OperationalResourceRepository,
): Promise<OperationalResourceResolution> {
  if (!allowedCollections.includes(collection)) return { found: false, reason: 'resource_type_invalid' };
  if (!boundedId(resourceId)) return { found: false, reason: 'resource_id_invalid' };

  let document: OperationalResourceDocument | null;
  try {
    document = await repository.findById(collection as OperationalResourceCollection, resourceId);
  } catch {
    return { found: false, reason: 'resource_lookup_failed' };
  }

  if (!document) return { found: false, reason: 'resource_not_found' };
  if (document.id !== resourceId) return { found: false, reason: 'resource_document_invalid' };
  const data = record(document.data);
  if (!data || !boundedId(data.organizationId)) return { found: false, reason: 'resource_document_invalid' };

  const stationId = collection === 'stations' ? resourceId : data.stationId;
  if (!boundedId(stationId)) return { found: false, reason: 'resource_document_invalid' };

  return {
    found: true,
    collection: collection as OperationalResourceCollection,
    resourceId,
    organizationId: data.organizationId,
    stationId,
    data,
  };
}

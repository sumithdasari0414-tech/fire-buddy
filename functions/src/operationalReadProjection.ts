import {
  authorizeOperationalRequest,
  type BackendStaffRole,
  type CanonicalStaffMembership,
  type VerifiedFirebaseIdentity,
} from './staffAuthorization';
import type { OperationalResourceRepository } from './operationalResource';

export const OPERATIONAL_READ_PAGE_DEFAULT = 25;
export const OPERATIONAL_READ_PAGE_MAX = 50;

const ROLES: readonly BackendStaffRole[] = ['viewer', 'responder', 'dispatcher', 'admin'];
const INCIDENT_STATUSES = new Set([
  'unverified', 'reported', 'acknowledged', 'verified', 'assigned',
  'responders_notified', 'dispatch_ready', 'dispatched', 'en_route',
  'arrived', 'contained', 'resolved', 'closed',
]);
const DISPATCH_STATUSES = new Set(['draft', 'pending-approval', 'approved', 'cancelled']);
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export interface OperationalReadPageRepository {
  readPage(
    collection: 'incidents' | 'dispatches',
    scope: OperationalReadScope,
    pageSize: number,
    cursorId?: string,
  ): Promise<{
    readonly documents: readonly { readonly id: string; readonly data: unknown }[];
    readonly hasMore: boolean;
    readonly nextCursor: string | null;
  }>;
}

export interface OperationalReadScope {
  readonly organizationId: string;
  readonly stationIds: readonly string[];
  readonly organizationWide: boolean;
}
export interface OperationalIncidentSnapshot {
  readonly id: string;
  readonly organizationId: string;
  readonly stationId: string;
  readonly version: number;
  readonly status: string;
  readonly provenance: 'verified-backend';
  readonly schemaVersion?: number;
  readonly severity?: 'low' | 'medium' | 'high' | 'critical';
  readonly createdAt?: string;
  readonly updatedAt?: string;
}
export interface OperationalDispatchSnapshot {
  readonly id: string;
  readonly organizationId: string;
  readonly stationId: string;
  readonly incidentId: string;
  readonly version: number;
  readonly incidentVersion: number;
  readonly status: 'draft' | 'pending-approval' | 'approved' | 'cancelled';
  readonly provenance: 'verified-backend';
  readonly createdAt?: string;
  readonly updatedAt?: string;
}
export interface OperationalReadPage<T> {
  readonly items: readonly T[];
  readonly pageSize: number;
  readonly hasMore: boolean;
  readonly nextCursor: string | null;
}
export class InvalidOperationalReadCursorError extends Error {
  constructor() {
    super('Invalid or stale operational read cursor.');
    this.name = 'InvalidOperationalReadCursorError';
  }
}
export class OperationalReadScopeError extends Error {
  constructor() {
    super('Operational read scope is not authorized.');
    this.name = 'OperationalReadScopeError';
  }
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
}
function safeId(value: unknown): value is string {
  return typeof value === 'string' && SAFE_ID.test(value);
}
function version(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}
function iso(value: unknown): string | undefined {
  let date: Date | null = null;
  if (value instanceof Date) date = value;
  else if (typeof value === 'string') date = new Date(value);
  else if (value && typeof value === 'object' && 'toDate' in value &&
      typeof (value as { toDate?: unknown }).toDate === 'function') {
    try { date = (value as { toDate: () => Date }).toDate(); } catch { return undefined; }
  }
  return date && Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}
function validScopeRecord(
  identity: VerifiedFirebaseIdentity,
  membership: CanonicalStaffMembership,
  data: Record<string, unknown>,
): data is Record<string, unknown> & { organizationId: string; stationId: string; provenance: 'verified-backend' } {
  if (data.provenance !== 'verified-backend' ||
      data.organizationId !== membership.organizationId ||
      !safeId(data.stationId) ||
      (data.source === 'citizen_sos' && data.routingStatus === 'unassigned')) return false;
  const decision = authorizeOperationalRequest({
    identity,
    authUserDisabled: false,
    membership,
    resource: { organizationId: data.organizationId, stationId: data.stationId },
    allowedRoles: ROLES,
  });
  return decision.allowed;
}
function pageSize(value: unknown): number {
  if (value === undefined) return OPERATIONAL_READ_PAGE_DEFAULT;
  if (!Number.isSafeInteger(value) || (value as number) < 1 || (value as number) > OPERATIONAL_READ_PAGE_MAX) {
    throw new RangeError('pageSize must be an integer between 1 and 50.');
  }
  return value as number;
}
function validCursor(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (!safeId(value)) throw new InvalidOperationalReadCursorError();
  return value;
}
function scopeFor(membership: CanonicalStaffMembership): OperationalReadScope {
  if (!ROLES.includes(membership.role) || membership.status !== 'active' ||
      !safeId(membership.organizationId) || !Array.isArray(membership.stationIds) ||
      membership.stationIds.length > 30 || membership.stationIds.some((id) => !safeId(id)) ||
      (membership.role !== 'admin' && membership.stationIds.length === 0)) {
    throw new OperationalReadScopeError();
  }
  return {
    organizationId: membership.organizationId,
    stationIds: membership.stationIds,
    organizationWide: membership.role === 'admin',
  };
}

export class OperationalReadProjectionService {
  constructor(
    private readonly pages: OperationalReadPageRepository,
    private readonly resources: OperationalResourceRepository,
  ) {}

  async listIncidents(input: {
    identity: VerifiedFirebaseIdentity;
    membership: CanonicalStaffMembership;
    pageSize?: unknown;
    cursor?: unknown;
  }): Promise<OperationalReadPage<OperationalIncidentSnapshot>> {
    const size = pageSize(input.pageSize);
    const cursor = validCursor(input.cursor);
    const scope = scopeFor(input.membership);
    const page = await this.pages.readPage('incidents', scope, size, cursor);
    const items: OperationalIncidentSnapshot[] = [];
    for (const document of page.documents) {
      const data = record(document.data);
      if (!data || !validScopeRecord(input.identity, input.membership, data) || !version(data.version)) continue;
      const status = typeof data.responseStatus === 'string' ? data.responseStatus : data.status;
      if (typeof status !== 'string' || !INCIDENT_STATUSES.has(status)) continue;
      const severity = ['low', 'medium', 'high', 'critical'].includes(String(data.severity))
        ? data.severity as OperationalIncidentSnapshot['severity'] : undefined;
      items.push({
        id: document.id,
        organizationId: data.organizationId,
        stationId: data.stationId,
        version: data.version,
        status,
        provenance: 'verified-backend',
        ...(version(data.schemaVersion) ? { schemaVersion: data.schemaVersion } : {}),
        ...(severity ? { severity } : {}),
        ...(iso(data.createdAt) ? { createdAt: iso(data.createdAt) } : {}),
        ...(iso(data.updatedAt) ? { updatedAt: iso(data.updatedAt) } : {}),
      });
    }
    return { items, pageSize: size, hasMore: page.hasMore, nextCursor: page.nextCursor };
  }

  async listDispatches(input: {
    identity: VerifiedFirebaseIdentity;
    membership: CanonicalStaffMembership;
    pageSize?: unknown;
    cursor?: unknown;
  }): Promise<OperationalReadPage<OperationalDispatchSnapshot>> {
    const size = pageSize(input.pageSize);
    const cursor = validCursor(input.cursor);
    const scope = scopeFor(input.membership);
    const page = await this.pages.readPage('dispatches', scope, size, cursor);
    const items: OperationalDispatchSnapshot[] = [];
    for (const document of page.documents) {
      const data = record(document.data);
      if (!data || !validScopeRecord(input.identity, input.membership, data) ||
          !version(data.version) || !version(data.incidentVersion) ||
          !safeId(data.incidentId) || typeof data.status !== 'string' ||
          !DISPATCH_STATUSES.has(data.status)) continue;
      const incident = await this.resources.findById('incidents', data.incidentId);
      const linked = record(incident?.data);
      if (!incident || !linked || linked.organizationId !== data.organizationId ||
          linked.stationId !== data.stationId || linked.provenance !== 'verified-backend' ||
          linked.source === 'citizen_sos' && linked.routingStatus === 'unassigned' ||
          linked.status === 'closed' || linked.responseStatus === 'closed' ||
          linked.version !== data.incidentVersion ||
          !validScopeRecord(input.identity, input.membership, linked)) continue;
      items.push({
        id: document.id,
        organizationId: data.organizationId,
        stationId: data.stationId,
        incidentId: data.incidentId,
        version: data.version,
        incidentVersion: data.incidentVersion,
        status: data.status as OperationalDispatchSnapshot['status'],
        provenance: 'verified-backend',
        ...(iso(data.createdAt) ? { createdAt: iso(data.createdAt) } : {}),
        ...(iso(data.updatedAt) ? { updatedAt: iso(data.updatedAt) } : {}),
      });
    }
    return { items, pageSize: size, hasMore: page.hasMore, nextCursor: page.nextCursor };
  }
}

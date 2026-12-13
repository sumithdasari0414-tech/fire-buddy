/**
 * Server-owned audit event construction.
 *
 * Call only after Firebase Admin SDK authentication, canonical membership
 * resolution, resource resolution, and authorizeOperationalRequest succeed.
 * Actor and organization are taken from the authorization decision, never
 * from request-body fields. Persist the returned value with Admin SDK only.
 */
import type { AuthorizationDecision } from './staffAuthorization';

export const BACKEND_AUDIT_ENTITY_TYPES = [
  'incident', 'dispatch', 'vehicle', 'station', 'alert',
] as const;
export type BackendAuditEntityType = (typeof BACKEND_AUDIT_ENTITY_TYPES)[number];

export interface ServerAuditEvent {
  action: string;
  actorUid: string;
  actorRole: string;
  organizationId: string;
  stationId: string | null;
  entityType: BackendAuditEntityType;
  entityId: string;
  requestId: string;
  createdAt: Date;
  detail: string;
}

export function buildServerAuditEvent(input: {
  authorization: AuthorizationDecision;
  action: string;
  entityType: BackendAuditEntityType;
  entityId: string;
  requestId: string;
  serverTime: Date;
  detail?: string;
}): ServerAuditEvent {
  if (!input.authorization.allowed) {
    throw new Error('A successful server authorization decision is required.');
  }
  const action = input.action.trim();
  if (!/^[a-z][a-z0-9_.-]{0,79}$/i.test(action)) {
    throw new Error('Audit action is invalid.');
  }
  if (!BACKEND_AUDIT_ENTITY_TYPES.includes(input.entityType)) {
    throw new Error('Audit entity type is invalid.');
  }
  const entityId = input.entityId.trim();
  if (!entityId || entityId.length > 160 || entityId.includes('/')
    || [...entityId].some((character) => {
      const code = character.charCodeAt(0);
      return code <= 31 || code >= 127 && code <= 159;
    })) {
    throw new Error('Audit entity ID is invalid.');
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.requestId)) {
    throw new Error('Audit request ID must be a UUID.');
  }
  if (!(input.serverTime instanceof Date) || !Number.isFinite(input.serverTime.getTime())) {
    throw new Error('Server timestamp is invalid.');
  }
  if (input.detail !== undefined) {
    if (typeof input.detail !== 'string' || input.detail.length > 1000) {
      throw new Error('Audit detail is invalid or too long.');
    }
    // Prevent multiline/control-character log injection in audit viewers.
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u001f\u007f-\u009f]/.test(input.detail)) {
      throw new Error('Audit detail contains unsupported control characters.');
    }
  }

  return {
    action,
    actorUid: input.authorization.uid,
    actorRole: input.authorization.role,
    organizationId: input.authorization.organizationId,
    stationId: input.authorization.stationId,
    entityType: input.entityType,
    entityId,
    requestId: input.requestId,
    createdAt: new Date(input.serverTime.getTime()),
    detail: input.detail?.trim() ?? '',
  };
}

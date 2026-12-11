// Append-only audit trail in Firestore (`auditLogs`).
// Every dispatcher / lifecycle action is recorded here. Writes never throw into
// the caller's critical path — a failed audit write is logged, not fabricated.
import {
  Timestamp,
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './client';
import { COLLECTIONS } from './schema';

export type AuditEntityType = 'incident' | 'dispatch' | 'vehicle' | 'station' | 'alert';

export interface AuditLog {
  id: string;
  action: string;
  actor: string;
  entityType: AuditEntityType;
  entityId: string;
  detail: string;
  createdAt: Date | null;
  /** Structural completeness only; does not prove the actor or event is authentic. */
  integrityVerified?: boolean;
}

export interface AuditInput {
  action: string;
  actor: string;
  entityType: AuditEntityType;
  entityId: string;
  detail?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Client-side audit writes are intentionally unavailable.
 *
 * Firestore rules deny all client writes to auditLogs. Privileged audit events
 * must be created by a trusted server after authenticating the actor and
 * validating the event. Reject rather than silently swallowing the denial:
 * callers must never interpret a client-side audit attempt as success.
 */
export async function writeAuditLog(_input: AuditInput): Promise<void> {
  throw new Error('Audit events can only be written by the trusted server-side audit service.');
}

function pick(data: Record<string, unknown>, ...keys: string[]): unknown {
  for (const k of keys) if (data[k] !== undefined && data[k] !== null) return data[k];
  return undefined;
}

const AUDIT_ENTITY_TYPES: readonly AuditEntityType[] = [
  'incident', 'dispatch', 'vehicle', 'station', 'alert',
];

function asAuditString(raw: unknown): string | null {
  return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : null;
}

export function mapAuditLog(id: string, data: Record<string, unknown>): AuditLog {
  const rawEntityType = pick(data, 'entity type', 'entityType');
  const entityTypeValid = typeof rawEntityType === 'string'
    && AUDIT_ENTITY_TYPES.includes(rawEntityType as AuditEntityType);
  const action = asAuditString(pick(data, 'action'));
  const actor = asAuditString(pick(data, 'actor'));
  const entityId = asAuditString(pick(data, 'entity id', 'entityId'));
  const created = pick(data, 'created at', 'createdAt');
  const createdAt = created instanceof Timestamp
    ? created.toDate()
    : created instanceof Date && Number.isFinite(created.getTime()) ? created : null;
  return {
    id,
    action: action ?? 'unknown',
    actor: actor ?? 'unknown',
    entityType: entityTypeValid ? rawEntityType as AuditEntityType : 'incident',
    entityId: entityId ?? '',
    detail: asAuditString(pick(data, 'detail')) ?? '',
    createdAt,
    integrityVerified: Boolean(action && actor && entityTypeValid && entityId && createdAt),
  };
}

/** Bound audit feed reads to a finite page. */
export function normalizeAuditLogLimit(max: number): number {
  if (!Number.isFinite(max)) return 100;
  return Math.min(500, Math.max(1, Math.floor(max)));
}

/** Realtime subscription to the newest audit entries. */
export function subscribeAuditLogs(
  onData: (logs: AuditLog[]) => void,
  onError: (message: string) => void,
  max = 100,
): () => void {
  if (!isFirebaseConfigured) {
    onError('Firebase is not configured');
    return () => {};
  }
  try {
    return onSnapshot(
      query(collection(db, COLLECTIONS.auditLogs), orderBy('created at', 'desc'), limit(normalizeAuditLogLimit(max))),
      (snap) => onData(snap.docs.map((d) => mapAuditLog(d.id, d.data()))),
      () => onError('Audit feed unavailable'),
    );
  } catch {
    onError('Audit feed unavailable');
    return () => {};
  }
}

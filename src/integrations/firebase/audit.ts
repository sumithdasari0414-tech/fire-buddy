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

export type AuditEntityType = 'incident' | 'dispatch' | 'vehicle' | 'station' | 'alert' | 'unknown';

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

function safeAuditText(raw: unknown, maxLength: number): string | null {
  if (typeof raw !== 'string') return null;
  const value = [...raw].filter((character) => {
    const code = character.charCodeAt(0);
    return code > 31 && code !== 127;
  }).join('').trim();
  return value ? value.slice(0, maxLength) : null;
}

function safeAuditId(raw: unknown, maxLength: number): string | null {
  if (typeof raw !== 'string' || !raw || raw.length > maxLength
    || raw !== raw.trim() || raw.includes('/')) return null;
  return [...raw].some((character) => {
    const code = character.charCodeAt(0);
    return code <= 31 || code === 127;
  }) ? null : raw;
}

export function mapAuditLog(id: string, data: Record<string, unknown>): AuditLog {
  const safeId = safeAuditId(id, 160);
  const rawEntityType = pick(data, 'entity type', 'entityType');
  const entityTypeValid = typeof rawEntityType === 'string'
    && AUDIT_ENTITY_TYPES.includes(rawEntityType as AuditEntityType);
  const actionValue = pick(data, 'action');
  const rawAction = safeAuditId(actionValue, 80);
  const action = rawAction && /^[a-z][a-z0-9_.-]{0,79}$/i.test(rawAction) ? rawAction : null;
  const actor = safeAuditId(pick(data, 'actor'), 128);
  const entityId = safeAuditId(pick(data, 'entity id', 'entityId'), 160);
  const detail = safeAuditText(pick(data, 'detail'), 1000);
  const created = pick(data, 'created at', 'createdAt');
  let createdAt: Date | null = null;
  try {
    if (created instanceof Timestamp) createdAt = created.toDate();
    else if (created instanceof Date && Number.isFinite(created.getTime())) createdAt = created;
  } catch {
    createdAt = null;
  }
  if (!(createdAt instanceof Date) || !Number.isFinite(createdAt.getTime())) createdAt = null;
  return {
    id: safeId ?? '',
    action: action ?? 'unknown',
    actor: actor ?? 'unknown',
    entityType: entityTypeValid ? rawEntityType as AuditEntityType : 'unknown',
    entityId: entityId ?? '',
    detail: detail ?? '',
    createdAt,
    integrityVerified: Boolean(safeId && action && actor && entityTypeValid && entityId && createdAt),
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

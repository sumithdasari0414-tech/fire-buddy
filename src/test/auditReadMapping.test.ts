import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/firebase/client', () => ({ db: {}, isFirebaseConfigured: false }));
vi.mock('firebase/firestore', () => ({
  Timestamp: class Timestamp {
    constructor(private value: Date) {}
    static fromDate(value: Date) { return new Timestamp(value); }
    toDate() { return this.value; }
  },
  collection: vi.fn(), limit: vi.fn(), onSnapshot: vi.fn(), orderBy: vi.fn(), query: vi.fn(),
}));

import { Timestamp } from 'firebase/firestore';
import { mapAuditLog, normalizeAuditLogLimit } from '@/integrations/firebase/audit';

describe('audit read-model integrity', () => {
  it('maps a structurally complete audit event and its server timestamp field', () => {
    const createdAt = new Date('2026-12-11T12:00:00.000Z');
    const log = mapAuditLog('audit-1', {
      action: 'incident.updated', actor: 'synthetic-operator', entityType: 'incident',
      entityId: 'incident-1', detail: 'Synthetic change', createdAt: Timestamp.fromDate(createdAt),
    });
    expect(log.action).toBe('incident.updated');
    expect(log.actor).toBe('synthetic-operator');
    expect(log.entityType).toBe('incident');
    expect(log.entityId).toBe('incident-1');
    expect(log.createdAt).toEqual(createdAt);
    expect(log.integrityVerified).toBe(true);
  });

  it('marks incomplete or unknown audit fields as unverified instead of inventing identity or entity type', () => {
    const log = mapAuditLog('audit-2', { action: '', actor: '', entityType: 'mystery', entityId: '' });
    expect(log.action).toBe('unknown');
    expect(log.actor).toBe('unknown');
    expect(log.entityType).toBe('unknown');
    expect(log.entityId).toBe('');
    expect(log.createdAt).toBeNull();
    expect(log.integrityVerified).toBe(false);
  });

  it('marks audit timestamps unavailable when a Firestore timestamp adapter throws', () => {
    const brokenTimestamp = Timestamp.fromDate(new Date('2026-12-12T00:00:00.000Z'));
    vi.spyOn(brokenTimestamp, 'toDate').mockImplementation(() => { throw new Error('malformed timestamp'); });
    const log = mapAuditLog('audit-bad-time', {
      action: 'incident.updated', actor: 'synthetic-operator', entityType: 'incident',
      entityId: 'incident-1', createdAt: brokenTimestamp,
    });
    expect(log.createdAt).toBeNull();
    expect(log.integrityVerified).toBe(false);
  });

  it('bounds audit feed page size', () => {
    expect(normalizeAuditLogLimit(0)).toBe(1);
    expect(normalizeAuditLogLimit(1000)).toBe(500);
  });
});

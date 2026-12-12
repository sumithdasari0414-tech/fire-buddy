import { describe, expect, it } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import { mapAuditLog, normalizeAuditLogLimit, writeAuditLog } from '../integrations/firebase/audit';

describe('audit log mapper integrity', () => {
  it('maps only bounded, validated audit fields', () => {
    const log = mapAuditLog('audit-1', {
      action: 'incident.acknowledge',
      actor: 'staff-1',
      'entity type': 'incident',
      'entity id': 'incident-1',
      detail: 'Reviewed by authorized staff',
      'created at': new Timestamp(1_000, 0),
      organizationId: 'private-org',
      callerPhone: '+100000000',
      rawPayload: { private: true },
    });
    expect(log).toEqual({
      id: 'audit-1',
      action: 'incident.acknowledge',
      actor: 'staff-1',
      entityType: 'incident',
      entityId: 'incident-1',
      detail: 'Reviewed by authorized staff',
      createdAt: new Date(1_000_000),
      integrityVerified: true,
    });
  });

  it('does not fabricate an incident entity type for malformed values', () => {
    const log = mapAuditLog('audit-2', {
      action: 'incident.acknowledge',
      actor: 'staff-1',
      entityType: 'unexpected-type',
      entityId: 'incident-1',
      createdAt: new Date(1_000_000),
    });
    expect(log.entityType).toBe('unknown');
    expect(log.integrityVerified).toBe(false);
  });

  it('rejects malformed action, actor, entity and document identifiers', () => {
    const log = mapAuditLog('audit/child', {
      action: 'invalid action with spaces',
      actor: 'staff/1',
      entityType: 'dispatch',
      entityId: 'dispatch/1',
      createdAt: new Date(1_000_000),
    });
    expect(log.id).toBe('');
    expect(log.action).toBe('unknown');
    expect(log.actor).toBe('unknown');
    expect(log.entityId).toBe('');
    expect(log.integrityVerified).toBe(false);
  });


  it('does not mark a malformed audit document ID as integrity verified', () => {
    const log = mapAuditLog('audit/child', {
      action: 'dispatch.assigned',
      actor: 'staff-1',
      entityType: 'dispatch',
      entityId: 'dispatch-1',
      createdAt: new Date(1_000_000),
    });
    expect(log.id).toBe('');
    expect(log.integrityVerified).toBe(false);
  });



  it('rejects control characters and padding in audit action names', () => {
    for (const action of [
      ' incident.updated ',
      'incident' + String.fromCharCode(10) + 'updated',
    ]) {
      const log = mapAuditLog('audit-5', {
        action,
        actor: 'staff-1',
        entityType: 'incident',
        entityId: 'incident-1',
        createdAt: new Date(1_000_000),
      });
      expect(log.action).toBe('unknown');
      expect(log.integrityVerified).toBe(false);
    }
  });

  it('rejects overlong audit actions rather than truncating them', () => {
    const log = mapAuditLog('audit-4', {
      action: 'a'.repeat(81),
      actor: 'staff-1',
      entityType: 'incident',
      entityId: 'incident-1',
      createdAt: new Date(1_000_000),
    });
    expect(log.action).toBe('unknown');
    expect(log.integrityVerified).toBe(false);
  });

  it('bounds detail text and strips control characters', () => {
    const detail = 'Reviewed' + String.fromCharCode(10) + 'by staff ' + 'x'.repeat(1200);
    const log = mapAuditLog('audit-3', {
      action: 'dispatch.assigned',
      actor: 'staff-1',
      entityType: 'dispatch',
      entityId: 'dispatch-1',
      detail,
    });
    expect(log.detail).toHaveLength(1000);
    expect(log.detail).not.toContain(String.fromCharCode(10));
  });

  it('bounds audit subscription limits', () => {
    expect(normalizeAuditLogLimit(Number.NaN)).toBe(100);
    expect(normalizeAuditLogLimit(0)).toBe(1);
    expect(normalizeAuditLogLimit(1.9)).toBe(1);
    expect(normalizeAuditLogLimit(999)).toBe(500);
  });

  it('rejects browser-side audit writes', async () => {
    await expect(writeAuditLog({
      action: 'incident.acknowledge',
      actor: 'staff-1',
      entityType: 'incident',
      entityId: 'incident-1',
    })).rejects.toThrow(/trusted server-side audit service/);
  });
});

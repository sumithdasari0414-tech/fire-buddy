import { describe, expect, it } from 'vitest';
import { buildServerAuditEvent } from '../../functions/src/serverAudit';
import type { AuthorizationDecision } from '../../functions/src/staffAuthorization';

const authorized: AuthorizationDecision = {
  allowed: true, uid: 'staff-1', organizationId: 'org-1', stationId: 'station-1', role: 'dispatcher',
};
const denied: AuthorizationDecision = { allowed: false, reason: 'role_not_permitted' };
const input = {
  authorization: authorized,
  action: 'dispatch.approved',
  entityType: 'dispatch' as const,
  entityId: 'dispatch-1',
  stationId: 'station-1',
  requestId: '123e4567-e89b-42d3-a456-426614174000',
  serverTime: new Date('2026-12-11T12:00:00.000Z'),
  detail: 'Synthetic approval',
};

describe('server-owned audit event construction', () => {
  it('derives actor, role and organization from successful authorization', () => {
    expect(buildServerAuditEvent(input)).toEqual({
      action: 'dispatch.approved',
      actorUid: 'staff-1',
      actorRole: 'dispatcher',
      organizationId: 'org-1',
      stationId: 'station-1',
      entityType: 'dispatch',
      entityId: 'dispatch-1',
      requestId: input.requestId,
      createdAt: input.serverTime,
      detail: 'Synthetic approval',
    });
  });

  it('rejects a denied authorization decision', () => {
    expect(() => buildServerAuditEvent({ ...input, authorization: denied }))
      .toThrow('A successful server authorization decision is required.');
  });


  it('rejects audit action names outside the bounded identifier format', () => {
    for (const action of ['incident acknowledge', 'incident/acknowledge', '1incident.acknowledge', 'incident\\nacknowledge']) {
      expect(() => buildServerAuditEvent({ ...input, action })).toThrow(/action is invalid/);
    }
  });

  it('rejects entity IDs containing path separators or control characters', () => {
    for (const entityId of ['incidents/incident-1', 'incident' + String.fromCharCode(10) + '1', 'incident' + String.fromCharCode(0) + 'id', 'incident' + String.fromCharCode(133) + 'id']) {
      expect(() => buildServerAuditEvent({ ...input, entityId })).toThrow(/entity ID is invalid/);
    }
  });

  it('accepts an entity ID at the maximum documented length', () => {
    const event = buildServerAuditEvent({ ...input, entityId: 'i'.repeat(160) });
    expect(event.entityId).toBe('i'.repeat(160));
  });

  it('rejects invalid action, entity, request ID, timestamp and oversized detail', () => {
    expect(() => buildServerAuditEvent({ ...input, action: ' ' })).toThrow('Audit action is invalid.');
    expect(() => buildServerAuditEvent({ ...input, entityId: ' ' })).toThrow('Audit entity ID is invalid.');
    expect(() => buildServerAuditEvent({ ...input, requestId: 'not-a-uuid' }))
      .toThrow('Audit request ID must be a UUID.');
    expect(() => buildServerAuditEvent({ ...input, serverTime: new Date('invalid') }))
      .toThrow('Server timestamp is invalid.');
    expect(() => buildServerAuditEvent({ ...input, detail: 'x'.repeat(1001) }))
      .toThrow('Audit detail is invalid or too long.');
    expect(() => buildServerAuditEvent({ ...input, detail: 'line one\nforged event' }))
      .toThrow('Audit detail contains unsupported control characters.');
    expect(() => buildServerAuditEvent({ ...input, detail: 'line one' + String.fromCharCode(133) + 'forged event' }))
      .toThrow('Audit detail contains unsupported control characters.');
    expect(() => buildServerAuditEvent({ ...input, detail: 42 as unknown as string }))
      .toThrow('Audit detail is invalid or too long.');
  });

  it('does not accept caller-supplied actor or organization overrides', () => {
    const event = buildServerAuditEvent({
      ...input,
      ...({ actorUid: 'forged-user', actorRole: 'admin', organizationId: 'org-forged', stationId: 'station-forged' } as object),
    });
    expect(event.actorUid).toBe('staff-1');
    expect(event.actorRole).toBe('dispatcher');
    expect(event.organizationId).toBe('org-1');
    expect(event.stationId).toBe('station-1');
  });
});

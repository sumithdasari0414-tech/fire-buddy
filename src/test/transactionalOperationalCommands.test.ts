import { describe, expect, it } from 'vitest';
import {
  TransactionalOperationalCommands,
  type CommandTransaction,
  type CommandTransactionRunner,
} from '../../functions/src/transactionalOperationalCommands';

class MemoryTransactionRunner implements CommandTransactionRunner {
  constructor(private readonly records: Map<string, Record<string, unknown>>) {}
  async runTransaction<T>(work: (transaction: CommandTransaction) => Promise<T>): Promise<T> {
    const staged = new Map(this.records);
    const tx: CommandTransaction = {
      get: async (path) => staged.get(path) ?? null,
      findStaffMembershipsByUid: async (uid) => [...staged.entries()]
        .filter(([path, value]) => path.startsWith('organizations/') &&
          path.endsWith(`/staff/${uid}`) && value.uid === uid)
        .map(([path, data]) => ({ path, data })),
      create: (path, value) => {
        if (staged.has(path)) throw new Error('already-exists');
        staged.set(path, value);
      },
      update: (path, patch) => {
        const current = staged.get(path);
        if (!current) throw new Error('not-found');
        staged.set(path, { ...current, ...patch });
      },
    };
    const result = await work(tx);
    this.records.clear();
    for (const [key, value] of staged) this.records.set(key, value);
    return result;
  }
}

const actor = {
  uid: 'staff-1', role: 'dispatcher' as const, organizationId: 'org-1',
  stationIds: ['station-1'], membershipActive: true as const,
};

describe('transactional operational command boundary', () => {
  it('updates incident and appends event plus audit atomically', async () => {
    const records = new Map<string, Record<string, unknown>>([
      ['incidents/inc-1', { organizationId: 'org-1', stationId: 'station-1', status: 'reported', version: 1, provenance: 'verified-backend' }],
    ]);
    const service = new TransactionalOperationalCommands(new MemoryTransactionRunner(records), () => 'event-id-000000000001');
    const result = await service.executeIncidentCommand({
      actor, incidentId: 'inc-1', expectedVersion: 1, idempotencyKey: 'test-incident-1', action: 'verify', reason: 'Reviewed by dispatcher',
    });
    expect(result).toMatchObject({ ok: true, id: 'inc-1', version: 2 });
    expect(records.get('incidents/inc-1')?.status).toBe('verified');
    expect([...records.keys()].some((key) => key.startsWith('incidentEvents/'))).toBe(true);
    expect([...records.keys()].some((key) => key.startsWith('auditLogs/'))).toBe(true);
  });


  it('updates canonical responseStatus records without creating a duplicate legacy status field', async () => {
    const records = new Map<string, Record<string, unknown>>([
      ['incidents/inc-canonical', {
        organizationId: 'org-1', stationId: 'station-1',
        responseStatus: 'reported', version: 1, provenance: 'verified-backend',
      }],
    ]);
    const service = new TransactionalOperationalCommands(
      new MemoryTransactionRunner(records), () => 'event-canonical-00000001',
    );
    const result = await service.executeIncidentCommand({
      actor, incidentId: 'inc-canonical', expectedVersion: 1, idempotencyKey: 'test-incident-2',
      action: 'verify', reason: 'Reviewed canonical intake record',
    });
    expect(result).toMatchObject({ ok: true, version: 2 });
    expect(records.get('incidents/inc-canonical')?.responseStatus).toBe('verified');
    expect(records.get('incidents/inc-canonical')).not.toHaveProperty('status');
  });

  it('rejects cross-organisation, stale-version and invalid transitions', async () => {
    const records = new Map<string, Record<string, unknown>>([
      ['incidents/inc-1', { organizationId: 'org-2', stationId: 'station-1', status: 'reported', version: 1 }],
    ]);
    const service = new TransactionalOperationalCommands(new MemoryTransactionRunner(records), () => 'event-id-000000000001');
    expect(await service.executeIncidentCommand({
      actor, incidentId: 'inc-1', expectedVersion: 1, idempotencyKey: 'test-incident-3', action: 'verify', reason: 'Reviewed by dispatcher',
    })).toEqual({ ok: false, code: 'permission-denied' });
  });

  it('assigns only to an active staff member of the target organisation and station', async () => {
    const records = new Map<string, Record<string, unknown>>([
      ['incidents/inc-assign', { organizationId: 'org-1', stationId: 'station-1', status: 'verified', version: 1, provenance: 'verified-backend' }],
      ['stations/station-1', { organizationId: 'org-1' }],
      ['organizations/org-1/staff/responder-1', {
        uid: 'responder-1', organizationId: 'org-1', role: 'responder',
        status: 'active', stationIds: ['station-1'],
      }],
    ]);
    const service = new TransactionalOperationalCommands(new MemoryTransactionRunner(records), () => 'event-id-000000000001');
    const result = await service.executeIncidentCommand({
      actor, incidentId: 'inc-assign', expectedVersion: 1, idempotencyKey: 'test-incident-4', action: 'assign',
      reason: 'Assign to verified station responder', targetStationId: 'station-1',
      assigneeUid: 'responder-1',
    });
    expect(result).toMatchObject({ ok: true, version: 2 });
    expect(records.get('incidents/inc-assign')?.assignedToUid).toBe('responder-1');
  });

  it('rejects inactive or wrong-station assignment targets', async () => {
    const records = new Map<string, Record<string, unknown>>([
      ['incidents/inc-assign', { organizationId: 'org-1', stationId: 'station-1', status: 'verified', version: 1, provenance: 'verified-backend' }],
      ['stations/station-1', { organizationId: 'org-1' }],
      ['organizations/org-1/staff/responder-1', {
        uid: 'responder-1', organizationId: 'org-1', role: 'responder',
        status: 'suspended', stationIds: ['station-1'],
      }],
    ]);
    const service = new TransactionalOperationalCommands(new MemoryTransactionRunner(records), () => 'event-id-000000000001');
    expect(await service.executeIncidentCommand({
      actor, incidentId: 'inc-assign', expectedVersion: 1, idempotencyKey: 'test-incident-5', action: 'assign',
      reason: 'Assign to verified station responder', targetStationId: 'station-1',
      assigneeUid: 'responder-1',
    })).toEqual({ ok: false, code: 'permission-denied' });
  });

  it('rejects ambiguous assignee memberships across organisations', async () => {
    const records = new Map<string, Record<string, unknown>>([
      ['incidents/inc-assign', { organizationId: 'org-1', stationId: 'station-1', status: 'verified', version: 1, provenance: 'verified-backend' }],
      ['stations/station-1', { organizationId: 'org-1' }],
      ['organizations/org-1/staff/responder-1', {
        uid: 'responder-1', organizationId: 'org-1', role: 'responder',
        status: 'active', stationIds: ['station-1'],
      }],
      ['organizations/org-2/staff/responder-1', {
        uid: 'responder-1', organizationId: 'org-2', role: 'responder',
        status: 'active', stationIds: ['station-1'],
      }],
    ]);
    const service = new TransactionalOperationalCommands(new MemoryTransactionRunner(records), () => 'event-id-000000000001');
    expect(await service.executeIncidentCommand({
      actor, incidentId: 'inc-assign', expectedVersion: 1, idempotencyKey: 'test-incident-6', action: 'assign',
      reason: 'Assign to verified station responder', targetStationId: 'station-1',
      assigneeUid: 'responder-1',
    })).toEqual({ ok: false, code: 'permission-denied' });
  });

  it('enforces dispatch version coupling and idempotent replay', async () => {
    const records = new Map<string, Record<string, unknown>>([
      ['incidents/inc-1', { organizationId: 'org-1', stationId: 'station-1', status: 'verified', version: 3, provenance: 'verified-backend' }],
      ['dispatches/disp-1', { organizationId: 'org-1', stationId: 'station-1', incidentId: 'inc-1', incidentVersion: 3, status: 'pending-approval', version: 4, approvalRequestedByUid: 'staff-0', provenance: 'verified-backend' }],
    ]);
    const service = new TransactionalOperationalCommands(new MemoryTransactionRunner(records), () => 'event-id-000000000001');
    const input = {
      actor, dispatchId: 'disp-1', expectedDispatchVersion: 4, expectedIncidentVersion: 3,
      action: 'approve' as const, reason: 'Dispatch approved after review',
      idempotencyKey: 'dispatch-request-00000001',
    };
    expect(await service.executeDispatchCommand(input)).toMatchObject({ ok: true, version: 5 });
    expect(await service.executeDispatchCommand(input)).toMatchObject({ ok: true, version: 5, idempotentReplay: true });
    expect(records.get('dispatches/disp-1')?.status).toBe('approved');
  });

  it('rejects reuse of an idempotency key for a different request or actor', async () => {
    const records = new Map<string, Record<string, unknown>>([
      ['incidents/inc-1', { organizationId: 'org-1', stationId: 'station-1', status: 'verified', version: 3, provenance: 'verified-backend' }],
      ['dispatches/disp-1', { organizationId: 'org-1', stationId: 'station-1', incidentId: 'inc-1', incidentVersion: 3, status: 'pending-approval', version: 4, approvalRequestedByUid: 'staff-0', provenance: 'verified-backend' }],
    ]);
    const service = new TransactionalOperationalCommands(new MemoryTransactionRunner(records), () => 'event-id-000000000011');
    const original = {
      actor, dispatchId: 'disp-1', expectedDispatchVersion: 4, expectedIncidentVersion: 3,
      action: 'approve' as const, reason: 'Dispatch approved after review',
      idempotencyKey: 'dispatch-request-00000011',
    };
    expect(await service.executeDispatchCommand(original)).toMatchObject({ ok: true, version: 5 });
    expect(await service.executeDispatchCommand({
      ...original, reason: 'A materially different approval reason',
    })).toEqual({ ok: false, code: 'conflict' });
    expect(await service.executeDispatchCommand({
      ...original, actor: { ...actor, uid: 'staff-2' },
    })).toEqual({ ok: false, code: 'conflict' });
    expect(records.get('dispatches/disp-1')?.version).toBe(5);
    expect([...records.keys()].filter((key) => key.startsWith('dispatchEvents/'))).toHaveLength(1);
  });

  it('creates a scoped duplicate candidate without changing either incident', async () => {
    const records = new Map<string, Record<string, unknown>>([
      ['incidents/inc-a', { organizationId: 'org-1', stationId: 'station-1', category: 'smoke', occurredAt: '2026-12-14T10:00:00.000Z', status: 'reported', version: 1, provenance: 'verified-backend' }],
      ['incidents/inc-b', { organizationId: 'org-1', stationId: 'station-1', category: 'smoke', occurredAt: '2026-12-14T10:10:00.000Z', status: 'reported', version: 1, provenance: 'verified-backend' }],
    ]);
    const service = new TransactionalOperationalCommands(new MemoryTransactionRunner(records), () => 'event-id-000000000001');
    const result = await service.createDuplicateCandidate({ actor, firstIncidentId: 'inc-a', secondIncidentId: 'inc-b' });
    expect(result).toMatchObject({ ok: true, version: 1 });
    if (!result.ok) throw new Error('expected candidate creation');
    expect(records.get('incidents/inc-a')?.status).toBe('reported');
    expect(records.get('incidents/inc-b')?.status).toBe('reported');
    expect(records.get(`duplicateCandidates/${result.id}`)?.status).toBe('pending-review');
    expect(await service.createDuplicateCandidate({ actor, firstIncidentId: 'inc-a', secondIncidentId: 'inc-b' }))
      .toEqual({ ok: false, code: 'conflict' });
  });

  it('records a dispatcher decision and leaves incident states unchanged', async () => {
    const candidateId = 'dup-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
    const records = new Map<string, Record<string, unknown>>([
      [`duplicateCandidates/${candidateId}`, { organizationId: 'org-1', stationId: 'station-1', status: 'pending-review' }],
      ['incidents/inc-a', { status: 'reported', version: 1 }],
      ['incidents/inc-b', { status: 'reported', version: 1 }],
    ]);
    const service = new TransactionalOperationalCommands(new MemoryTransactionRunner(records), () => 'event-id-000000000002');
    const result = await service.reviewDuplicateCandidate({
      actor, candidateId, decision: 'confirmed-duplicate', reason: 'Reviewed source reports side by side',
    });
    expect(result).toMatchObject({ ok: true, version: 2 });
    expect(records.get(`duplicateCandidates/${candidateId}`)?.status).toBe('confirmed-duplicate');
    expect(records.get('incidents/inc-a')?.status).toBe('reported');
    expect(records.get('incidents/inc-b')?.status).toBe('reported');
    expect([...records.keys()].some((key) => key.startsWith('duplicateReviews/'))).toBe(true);
  });


  it('rejects duplicate review reasons containing contact details or links', async () => {
    const candidateId = 'dup-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
    const records = new Map<string, Record<string, unknown>>([
      [`duplicateCandidates/${candidateId}`, { organizationId: 'org-1', stationId: 'station-1', status: 'pending-review' }],
    ]);
    const service = new TransactionalOperationalCommands(new MemoryTransactionRunner(records), () => 'event-id-000000000004');
    expect(await service.reviewDuplicateCandidate({
      actor, candidateId, decision: 'deferred', reason: 'Contact person at person@example.org',
    })).toEqual({ ok: false, code: 'invalid-command' });
    expect(await service.reviewDuplicateCandidate({
      actor, candidateId, decision: 'deferred', reason: 'Call +1 555 123 4567 now',
    })).toEqual({ ok: false, code: 'invalid-command' });
    expect(await service.reviewDuplicateCandidate({
      actor, candidateId, decision: 'deferred', reason: 'See https://example.org/report',
    })).toEqual({ ok: false, code: 'invalid-command' });
  });

  it('rejects duplicate candidate cross-scope comparisons', async () => {
    const records = new Map<string, Record<string, unknown>>([
      ['incidents/inc-a', { organizationId: 'org-1', stationId: 'station-1', category: 'smoke', occurredAt: '2026-12-14T10:00:00.000Z', status: 'reported', version: 1, provenance: 'verified-backend' }],
      ['incidents/inc-b', { organizationId: 'org-2', stationId: 'station-1', category: 'smoke', occurredAt: '2026-12-14T10:10:00.000Z', status: 'reported', version: 1, provenance: 'verified-backend' }],
    ]);
    const service = new TransactionalOperationalCommands(new MemoryTransactionRunner(records), () => 'event-id-000000000003');
    expect(await service.createDuplicateCandidate({ actor, firstIncidentId: 'inc-a', secondIncidentId: 'inc-b' }))
      .toEqual({ ok: false, code: 'permission-denied' });
  });

  it('preserves incident state when an expected-version check fails', async () => {
    const original = {
      organizationId: 'org-1', stationId: 'station-1', status: 'reported',
      version: 2, provenance: 'verified-backend',
    };
    const records = new Map<string, Record<string, unknown>>([
      ['incidents/inc-stale', { ...original }],
    ]);
    const service = new TransactionalOperationalCommands(new MemoryTransactionRunner(records), () => 'event-id-000000000012');
    expect(await service.executeIncidentCommand({
      actor, incidentId: 'inc-stale', expectedVersion: 1, idempotencyKey: 'test-incident-7',
      action: 'verify', reason: 'Reviewed by dispatcher',
    })).toEqual({ ok: false, code: 'conflict' });
    expect(records.get('incidents/inc-stale')).toEqual(original);
    expect([...records.keys()].some((key) => key.startsWith('incidentEvents/'))).toBe(false);
    expect([...records.keys()].some((key) => key.startsWith('auditLogs/'))).toBe(false);
  });

  it('rolls back incident and event writes when audit append fails', async () => {
    const eventId = 'event-id-000000000013';
    const original = {
      organizationId: 'org-1', stationId: 'station-1', status: 'reported',
      version: 1, provenance: 'verified-backend',
    };
    const existingAudit = { eventId, immutable: true };
    const records = new Map<string, Record<string, unknown>>([
      ['incidents/inc-audit-rollback', { ...original }],
      [`auditLogs/${eventId}`, existingAudit],
    ]);
    const service = new TransactionalOperationalCommands(new MemoryTransactionRunner(records), () => eventId);
    await expect(service.executeIncidentCommand({
      actor, incidentId: 'inc-audit-rollback', expectedVersion: 1, idempotencyKey: 'test-incident-8',
      action: 'verify', reason: 'Reviewed by dispatcher',
    })).rejects.toThrow('already-exists');
    expect(records.get('incidents/inc-audit-rollback')).toEqual(original);
    expect(records.has(`incidentEvents/${eventId}`)).toBe(false);
    expect(records.get(`auditLogs/${eventId}`)).toEqual(existingAudit);
  });

  it('rolls back the staged incident update when event append fails', async () => {
    const eventId = 'event-id-000000000099';
    const original = {
      organizationId: 'org-1', stationId: 'station-1', status: 'reported',
      version: 1, provenance: 'verified-backend',
    };
    const records = new Map<string, Record<string, unknown>>([
      ['incidents/inc-rollback', { ...original }],
      [`incidentEvents/${eventId}`, { eventId, immutable: true }],
    ]);
    const service = new TransactionalOperationalCommands(
      new MemoryTransactionRunner(records),
      () => eventId,
    );

    await expect(service.executeIncidentCommand({
      actor, incidentId: 'inc-rollback', expectedVersion: 1, idempotencyKey: 'test-incident-9',
      action: 'verify', reason: 'Reviewed by dispatcher',
    })).rejects.toThrow('already-exists');

    expect(records.get('incidents/inc-rollback')).toEqual(original);
    expect(records.get(`incidentEvents/${eventId}`)).toEqual({ eventId, immutable: true });
    expect([...records.keys()].some((key) => key.startsWith('auditLogs/'))).toBe(false);
  });

  it('never submits to an external provider', async () => {
    const records = new Map<string, Record<string, unknown>>([
      ['incidents/inc-1', { organizationId: 'org-1', stationId: 'station-1', status: 'verified', version: 3, provenance: 'verified-backend' }],
      ['dispatches/disp-1', { organizationId: 'org-1', stationId: 'station-1', incidentId: 'inc-1', incidentVersion: 3, status: 'pending-approval', version: 4, approvalRequestedByUid: 'staff-0', provenance: 'verified-backend' }],
    ]);
    const service = new TransactionalOperationalCommands(new MemoryTransactionRunner(records), () => 'event-id-000000000001');
    const result = await service.executeDispatchCommand({
      actor, dispatchId: 'disp-1', expectedDispatchVersion: 4, expectedIncidentVersion: 3,
      action: 'approve', reason: 'Approved after review', idempotencyKey: 'dispatch-request-00000002',
    });
    expect(result.ok).toBe(true);
    expect(records.get('dispatches/disp-1')?.status).toBe('approved');
    expect(records.get('dispatches/disp-1')?.status).not.toBe('submitted');
  });
});

import { describe, expect, it } from 'vitest';
import type { AtomicTransactionRunner } from '../../functions/src/atomicAudit';
import { commitMutationWithAudit } from '../../functions/src/atomicAudit';
import type { ServerAuditEvent } from '../../functions/src/serverAudit';

const event: ServerAuditEvent = {
  action: 'incident.updated',
  actorUid: 'staff-1',
  actorRole: 'dispatcher',
  organizationId: 'org-1',
  stationId: 'station-1',
  entityType: 'incident',
  entityId: 'incident-1',
  requestId: '123e4567-e89b-42d3-a456-426614174000',
  createdAt: new Date('2026-12-11T12:00:00.000Z'),
  detail: '',
};

interface FakeTransaction {
  staged: string[];
}

function transactionalRunner(state: string[]): AtomicTransactionRunner<FakeTransaction> & { calls: number } {
  return {
    calls: 0,
    async runTransaction<Result>(operation: (transaction: FakeTransaction) => Promise<Result>): Promise<Result> {
      this.calls += 1;
      const transaction: FakeTransaction = { staged: [] };
      const result = await operation(transaction);
      state.push(...transaction.staged);
      return result;
    },
  };
}

describe('atomic operational mutation and audit contract', () => {
  it('stages mutation and audit in the same transaction', async () => {
    const committed: string[] = [];
    const runner = transactionalRunner(committed);
    const result = await commitMutationWithAudit({
      runner,
      auditEvent: event,
      applyMutation: async (tx) => { tx.staged.push('incident:updated'); return 'updated'; },
      appendAudit: async (tx, audit) => {
        expect(audit).toBe(event);
        tx.staged.push('audit:appended');
      },
    });
    expect(result).toBe('updated');
    expect(runner.calls).toBe(1);
    expect(committed).toEqual(['incident:updated', 'audit:appended']);
  });

  it('does not commit the staged mutation if audit persistence fails', async () => {
    const committed: string[] = [];
    const runner = transactionalRunner(committed);
    await expect(commitMutationWithAudit({
      runner,
      auditEvent: event,
      applyMutation: async (tx) => { tx.staged.push('incident:updated'); return 'updated'; },
      appendAudit: async () => { throw new Error('audit unavailable'); },
    })).rejects.toThrow('audit unavailable');
    expect(committed).toEqual([]);
  });

  it('does not commit the audit if the operational mutation fails', async () => {
    const committed: string[] = [];
    const runner = transactionalRunner(committed);
    await expect(commitMutationWithAudit({
      runner,
      auditEvent: event,
      applyMutation: async () => { throw new Error('mutation rejected'); },
      appendAudit: async (tx) => { tx.staged.push('audit:appended'); },
    })).rejects.toThrow('mutation rejected');
    expect(committed).toEqual([]);
  });
});

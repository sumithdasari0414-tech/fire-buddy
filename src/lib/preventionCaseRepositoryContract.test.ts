import { describe, expect, it } from 'vitest';
import { toPreventionCaseAuditProjection, validatePreventionCaseRecord } from './preventionCaseRepositoryContract';

describe('prevention case repository and audit contracts', () => {
  it('accepts explicit provenance and versioned case records', () => {
    expect(validatePreventionCaseRecord({
      id: 'case-1', buildingId: 'building-1', assessmentId: 'assessment-1',
      status: 'open', assignedRole: 'building-safety-manager',
      createdAt: '2026-12-27T10:00:00.000Z', updatedAt: '2026-12-27T10:00:00.000Z',
      dataMode: 'local-demo', sourceReference: 'demo-source-1', auditVersion: 1,
    })).toBe(true);
  });
  it('rejects missing provenance, unsafe identifiers and unsupported statuses', () => {
    expect(validatePreventionCaseRecord({ id: 'case-1' })).toBe(false);
    expect(validatePreventionCaseRecord({
      id: 'bad/id', buildingId: 'b1', assessmentId: 'a1', status: 'open',
      assignedRole: 'building-safety-manager', createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(), dataMode: 'owner-verified-staging',
      sourceReference: 'src-1', auditVersion: 1,
    })).toBe(false);
  });
  it('creates a minimal immutable audit projection', () => {
    const result = toPreventionCaseAuditProjection({
      caseId: 'case-1', buildingId: 'building-1', previousStatus: 'open',
      nextStatus: 'acknowledged', actorRole: 'building-safety-manager',
      occurredAt: '2026-12-27T10:00:00.000Z', dataMode: 'local-demo',
    });
    expect(result).toEqual(expect.objectContaining({ caseId: 'case-1', nextStatus: 'acknowledged' }));
    expect(Object.isFrozen(result)).toBe(true);
    expect(() => toPreventionCaseAuditProjection({
      caseId: 'bad/id', buildingId: 'b1', previousStatus: null, nextStatus: 'open',
      actorRole: 'building-safety-manager', occurredAt: 'invalid', dataMode: 'local-demo',
    })).toThrow();
  });
});

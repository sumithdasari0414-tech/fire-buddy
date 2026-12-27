import type { PreventionCase, PreventionCaseStatus } from './preventionCaseWorkflow';

export type PreventionCaseDataMode = 'local-demo' | 'synthetic-staging' | 'owner-verified-staging';

export interface PreventionCaseRecord extends PreventionCase {
  dataMode: PreventionCaseDataMode;
  sourceReference: string;
  auditVersion: 1;
}

export interface PreventionCaseAuditProjection {
  caseId: string;
  buildingId: string;
  previousStatus: PreventionCaseStatus | null;
  nextStatus: PreventionCaseStatus;
  actorRole: PreventionCase['assignedRole'];
  occurredAt: string;
  dataMode: PreventionCaseDataMode;
}

const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export function validatePreventionCaseRecord(value: unknown): value is PreventionCaseRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === 'string' && SAFE_ID.test(item.id)
    && typeof item.buildingId === 'string' && SAFE_ID.test(item.buildingId)
    && typeof item.assessmentId === 'string' && SAFE_ID.test(item.assessmentId)
    && ['open', 'acknowledged', 'in-review', 'resolved', 'dismissed'].includes(String(item.status))
    && ['building-safety-manager', 'qualified-maintenance'].includes(String(item.assignedRole))
    && typeof item.createdAt === 'string' && Number.isFinite(Date.parse(item.createdAt))
    && typeof item.updatedAt === 'string' && Number.isFinite(Date.parse(item.updatedAt))
    && ['local-demo', 'synthetic-staging', 'owner-verified-staging'].includes(String(item.dataMode))
    && typeof item.sourceReference === 'string' && SAFE_ID.test(item.sourceReference)
    && item.auditVersion === 1;
}

export function toPreventionCaseAuditProjection(input: {
  caseId: string;
  buildingId: string;
  previousStatus: PreventionCaseStatus | null;
  nextStatus: PreventionCaseStatus;
  actorRole: PreventionCase['assignedRole'];
  occurredAt: string;
  dataMode: PreventionCaseDataMode;
}): PreventionCaseAuditProjection {
  if (!SAFE_ID.test(input.caseId) || !SAFE_ID.test(input.buildingId)
    || !Number.isFinite(Date.parse(input.occurredAt))) throw new Error('prevention_case_audit_invalid');
  return Object.freeze({ ...input });
}

/**
 * Server-only transactional command service.
 *
 * This module is intentionally NOT exported from functions/src/index.ts and
 * therefore exposes no callable or production mutation endpoint. It provides
 * the transaction boundary and invariants for a future, explicitly approved
 * non-operational pilot. It never contacts an emergency provider.
 */

import { parseCanonicalStaffMembership } from './staffMembership';

export type CommandRole = 'viewer' | 'responder' | 'dispatcher' | 'admin';
export interface VerifiedCommandActor {
  readonly uid: string;
  readonly role: CommandRole;
  readonly organizationId: string;
  readonly stationIds: readonly string[];
  readonly membershipActive: true;
}
export interface CommandTransaction {
  get(path: string): Promise<Record<string, unknown> | null>;
  findStaffMembershipsByUid(uid: string): Promise<readonly { path: string; data: Record<string, unknown> }[]>;
  create(path: string, value: Record<string, unknown>): void;
  update(path: string, patch: Record<string, unknown>): void;
}
export interface CommandTransactionRunner {
  runTransaction<T>(work: (transaction: CommandTransaction) => Promise<T>): Promise<T>;
}
export type CommandResult =
  | { readonly ok: true; readonly id: string; readonly version: number; readonly idempotentReplay?: true }
  | { readonly ok: false; readonly code: 'not-found' | 'permission-denied' | 'conflict' | 'invalid-command' | 'invalid-transition' };

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const REASON_MIN = 8;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const validActor = (actor: VerifiedCommandActor): boolean =>
  !!actor && typeof actor === 'object' &&
  safeId(actor.uid) && safeId(actor.organizationId) &&
  ['viewer', 'responder', 'dispatcher', 'admin'].includes(actor.role) &&
  actor.membershipActive === true &&
  Array.isArray(actor.stationIds) && actor.stationIds.every((id) => safeId(id));

function canAccess(actor: VerifiedCommandActor, record: Record<string, unknown>): boolean {
  if (record.organizationId !== actor.organizationId || typeof record.stationId !== 'string') return false;
  return actor.role === 'admin' || actor.stationIds.includes(record.stationId);
}
function hasRole(actor: VerifiedCommandActor, roles: readonly CommandRole[]): boolean {
  return roles.includes(actor.role);
}
function reasonValid(reason: string): boolean {
  return typeof reason === 'string' && reason.trim().length >= REASON_MIN && reason.length <= 500;
}
function safeId(value: unknown): value is string {
  return typeof value === 'string' && ID.test(value);
}
function nextIncidentStatus(
  status: unknown,
  action: 'verify' | 'assign' | 'contain' | 'close' | 'reopen',
): string | null {
  const transitions: Record<string, Partial<Record<typeof action, string>>> = {
    reported: { verify: 'verified' },
    verified: { assign: 'assigned' },
    assigned: { assign: 'assigned', contain: 'contained' },
    contained: { assign: 'assigned', close: 'closed' },
    closed: { reopen: 'reported' },
  };
  return typeof status === 'string' ? transitions[status]?.[action] ?? null : null;
}

export class TransactionalOperationalCommands {
  constructor(
    private readonly store: CommandTransactionRunner,
    private readonly createEventId: () => string,
  ) {}

  async executeIncidentCommand(input: {
    actor: VerifiedCommandActor;
    incidentId: string;
    expectedVersion: number;
    action: 'verify' | 'assign' | 'contain' | 'close' | 'reopen' | 'classify';
    reason: string;
    targetStationId?: string;
    assigneeUid?: string;
    severity?: 'low' | 'medium' | 'high' | 'critical';
    severityProvenance?: 'qualified-review' | 'external-provider' | 'unverified-report';
    evidenceReference?: string;
  }): Promise<CommandResult> {
    if (!validActor(input.actor) || !safeId(input.incidentId) ||
        !Number.isSafeInteger(input.expectedVersion) || input.expectedVersion < 0 ||
        !reasonValid(input.reason)) return { ok: false, code: 'invalid-command' };

    const roleRequirements: Record<typeof input.action, readonly CommandRole[]> = {
      verify: ['dispatcher', 'admin'],
      assign: ['dispatcher', 'admin'],
      contain: ['responder', 'dispatcher', 'admin'],
      close: ['dispatcher', 'admin'],
      reopen: ['admin'],
      classify: ['dispatcher', 'admin'],
    };
    if (!hasRole(input.actor, roleRequirements[input.action])) {
      return { ok: false, code: 'permission-denied' };
    }
    if (input.action === 'assign' &&
        (!safeId(input.targetStationId) || !safeId(input.assigneeUid) ||
         (input.actor.role !== 'admin' && !input.actor.stationIds.includes(input.targetStationId)))) {
      return { ok: false, code: 'permission-denied' };
    }
    if (input.action === 'classify' &&
        (!input.severity || !input.severityProvenance || !safeId(input.evidenceReference))) {
      return { ok: false, code: 'invalid-command' };
    }

    return this.store.runTransaction(async (tx) => {
      const path = `incidents/${input.incidentId}`;
      const current = await tx.get(path);
      if (!current) return { ok: false, code: 'not-found' } as const;
      if (!canAccess(input.actor, current)) return { ok: false, code: 'permission-denied' } as const;
      if (current.provenance !== 'verified-backend') return { ok: false, code: 'invalid-command' } as const;
      if (current.version !== input.expectedVersion || !Number.isSafeInteger(current.version)) {
        return { ok: false, code: 'conflict' } as const;
      }

      if (input.action === 'assign') {
        const targetStation = await tx.get(`stations/${input.targetStationId}`);
        if (!targetStation || targetStation.organizationId !== current.organizationId) {
          return { ok: false, code: 'permission-denied' } as const;
        }
        const membershipDocuments = await tx.findStaffMembershipsByUid(input.assigneeUid!);
        // Match the existing canonical resolver: zero or multiple organization
        // memberships are ambiguous and must never be selected by convenience.
        if (membershipDocuments.length !== 1 ||
            membershipDocuments[0].path !== `organizations/${current.organizationId}/staff/${input.assigneeUid}`) {
          return { ok: false, code: 'permission-denied' } as const;
        }
        const membership = parseCanonicalStaffMembership(input.assigneeUid!, membershipDocuments[0].data);
        if (!membership.valid || membership.membership.organizationId !== current.organizationId ||
            membership.membership.status !== 'active' ||
            !membership.membership.stationIds.includes(input.targetStationId!) ||
            !['responder', 'dispatcher', 'admin'].includes(membership.membership.role)) {
          return { ok: false, code: 'permission-denied' } as const;
        }
      }

      const eventId = this.createEventId();
      if (!safeId(eventId)) return { ok: false, code: 'invalid-command' } as const;
      const now = new Date().toISOString();
      const patch: Record<string, unknown> = {
        version: input.expectedVersion + 1,
        updatedAt: now,
        updatedBy: input.actor.uid,
      };
      if (input.action === 'classify') {
        patch.severity = input.severity;
        patch.severityProvenance = input.severityProvenance;
        patch.severityEvidenceReference = input.evidenceReference;
      } else {
        const status = nextIncidentStatus(current.status, input.action);
        if (!status) return { ok: false, code: 'invalid-transition' } as const;
        if (input.action === 'reopen' && input.actor.role !== 'admin') {
          return { ok: false, code: 'permission-denied' } as const;
        }
        patch.status = status;
        if (input.action === 'assign') {
          patch.stationId = input.targetStationId;
          patch.assignedToUid = input.assigneeUid;
        }
      }

      const resultingVersion = input.expectedVersion + 1;
      tx.update(path, patch);
      tx.create(`incidentEvents/${eventId}`, {
        eventId, incidentId: input.incidentId, organizationId: current.organizationId,
        stationId: input.action === 'assign' ? input.targetStationId : current.stationId,
        action: input.action, fromStatus: current.status ?? null,
        toStatus: patch.status ?? current.status ?? null,
        severity: patch.severity ?? current.severity ?? null,
        severityProvenance: patch.severityProvenance ?? current.severityProvenance ?? null,
        assignedToUid: patch.assignedToUid ?? current.assignedToUid ?? null,
        actorUid: input.actor.uid, reason: input.reason.trim(),
        resultingVersion, occurredAt: now,
      });
      tx.create(`auditLogs/${eventId}`, {
        eventId, action: `incident.${input.action}`, resourceType: 'incident',
        resourceId: input.incidentId, actorUid: input.actor.uid,
        organizationId: current.organizationId, stationId: current.stationId,
        outcome: 'allowed', occurredAt: now, requestId: eventId,
      });
      return { ok: true, id: input.incidentId, version: resultingVersion } as const;
    });
  }

  async executeDispatchCommand(input: {
    actor: VerifiedCommandActor;
    dispatchId: string;
    expectedDispatchVersion: number;
    expectedIncidentVersion: number;
    action: 'request-approval' | 'approve' | 'cancel';
    reason: string;
    idempotencyKey: string;
  }): Promise<CommandResult> {
    if (!validActor(input.actor) || !safeId(input.dispatchId) ||
        !Number.isSafeInteger(input.expectedDispatchVersion) || input.expectedDispatchVersion < 0 ||
        !Number.isSafeInteger(input.expectedIncidentVersion) || input.expectedIncidentVersion < 0 ||
        !reasonValid(input.reason) || !/^[A-Za-z0-9._:-]{16,128}$/.test(input.idempotencyKey)) {
      return { ok: false, code: 'invalid-command' };
    }
    if (!hasRole(input.actor, ['dispatcher', 'admin'])) {
      return { ok: false, code: 'permission-denied' };
    }

    return this.store.runTransaction(async (tx) => {
      const dispatchPath = `dispatches/${input.dispatchId}`;
      const dispatch = await tx.get(dispatchPath);
      if (!dispatch) return { ok: false, code: 'not-found' } as const;
      if (!canAccess(input.actor, dispatch)) return { ok: false, code: 'permission-denied' } as const;
      if (dispatch.provenance !== 'verified-backend') return { ok: false, code: 'invalid-command' } as const;

      const idempotencyPath = `dispatchIdempotency/${input.idempotencyKey}`;
      const replay = await tx.get(idempotencyPath);
      if (replay) {
        if (replay.dispatchId === input.dispatchId && replay.action === input.action &&
            Number.isSafeInteger(replay.resultingVersion)) {
          return { ok: true, id: input.dispatchId, version: Number(replay.resultingVersion), idempotentReplay: true } as const;
        }
        return { ok: false, code: 'conflict' } as const;
      }

      const incidentId = dispatch.incidentId;
      if (!safeId(incidentId)) return { ok: false, code: 'invalid-command' } as const;
      const incident = await tx.get(`incidents/${incidentId}`);
      if (!incident) return { ok: false, code: 'not-found' } as const;
      if (!canAccess(input.actor, incident)) return { ok: false, code: 'permission-denied' } as const;
      if (incident.provenance !== 'verified-backend' || incident.organizationId !== dispatch.organizationId) {
        return { ok: false, code: 'invalid-command' } as const;
      }
      if (incident.version !== input.expectedIncidentVersion ||
          dispatch.incidentVersion !== input.expectedIncidentVersion ||
          dispatch.version !== input.expectedDispatchVersion) {
        return { ok: false, code: 'conflict' } as const;
      }
      if (incident.status === 'closed') return { ok: false, code: 'invalid-transition' } as const;

      const transitions: Record<string, Partial<Record<typeof input.action, string>>> = {
        draft: { 'request-approval': 'pending-approval', cancel: 'cancelled' },
        'pending-approval': { approve: 'approved', cancel: 'cancelled' },
        approved: { cancel: 'cancelled' },
      };
      const nextState = typeof dispatch.status === 'string'
        ? transitions[dispatch.status]?.[input.action]
        : undefined;
      if (!nextState) return { ok: false, code: 'invalid-transition' } as const;

      const now = new Date().toISOString();
      const eventId = this.createEventId();
      if (!safeId(eventId)) return { ok: false, code: 'invalid-command' } as const;
      const resultingVersion = input.expectedDispatchVersion + 1;
      tx.update(dispatchPath, {
        status: nextState, version: resultingVersion,
        incidentVersion: input.expectedIncidentVersion,
        updatedAt: now, updatedBy: input.actor.uid,
      });
      tx.create(`dispatchEvents/${eventId}`, {
        eventId, dispatchId: input.dispatchId, incidentId,
        organizationId: dispatch.organizationId, stationId: dispatch.stationId,
        action: input.action, fromStatus: dispatch.status, toStatus: nextState,
        actorUid: input.actor.uid, reason: input.reason.trim(),
        resultingVersion, occurredAt: now,
      });
      tx.create(idempotencyPath, {
        dispatchId: input.dispatchId, action: input.action,
        resultingVersion, actorUid: input.actor.uid, createdAt: now,
      });
      tx.create(`auditLogs/${eventId}`, {
        eventId, action: `dispatch.${input.action}`, resourceType: 'dispatch',
        resourceId: input.dispatchId, actorUid: input.actor.uid,
        organizationId: dispatch.organizationId, stationId: dispatch.stationId,
        outcome: 'allowed', occurredAt: now, requestId: eventId,
      });
      return { ok: true, id: input.dispatchId, version: resultingVersion } as const;
    });
  }
}

/** Compile-time capability statement; there is no callable export or provider transport. */
export const TRANSACTIONAL_COMMANDS_CAPABILITIES = Object.freeze({
  firestoreAdapterConnected: false,
  callableExported: false,
  productionMutationsEnabled: false,
  externalDispatchEnabled: false,
  eventHistoryAppendedInTransaction: true,
  auditAppendedInTransaction: true,
  dispatchIdempotencyReservedInTransaction: true,
});

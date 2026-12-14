import { createHash } from 'node:crypto';

import { parseCitizenIncidentDraft } from './citizenIncidentDraft';
import { createIncidentRecord, type IncidentSource } from './incidentRecord';
import type { CommandTransactionRunner } from './transactionalOperationalCommands';

const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const SOURCES: readonly IncidentSource[] = [
  'citizen_sos',
  'manual_report',
  'ai_detection',
  'external_sensor',
];

export type IncidentIntakeResult =
  | { readonly ok: true; readonly incidentId: string; readonly replayed: boolean }
  | {
      readonly ok: false;
      readonly code:
        | 'invalid-request'
        | 'invalid-draft'
        | 'invalid-generated-id'
        | 'idempotency-conflict'
        | 'idempotency-record-inconsistent';
    };

export interface SubmitIncidentIntakeInput {
  /** Must be generated once by the client/provider and reused for transport retries. */
  readonly requestId: string;
  /** Set by trusted server code, never copied from a client source field. */
  readonly source: IncidentSource;
  readonly draft: unknown;
  /** Derived from Firebase Auth by a future callable wrapper; never caller-selected. */
  readonly actorUid?: string;
  /** Provider event identity, when supplied by a trusted ingestion adapter. */
  readonly sourceEventId?: string;
}

function validId(value: unknown): value is string {
  return typeof value === 'string' && SAFE_ID.test(value);
}

function fingerprint(input: {
  source: IncidentSource;
  draft: unknown;
  actorUid: string | null;
  sourceEventId: string | null;
}): string {
  return createHash('sha256').update(JSON.stringify(input)).digest('hex');
}

/**
 * Server-only incident intake transaction.
 *
 * Creates one unverified incident, an idempotency receipt and an audit event
 * atomically. It assigns no organization/station, performs no geocoding or AI
 * assessment, and sends no notifications or dispatch. It is deliberately not
 * exported as a callable until an isolated staging project and owner approval
 * exist.
 */
export class IncidentIntakeService {
  constructor(
    private readonly store: CommandTransactionRunner,
    private readonly createId: () => string,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  async submit(input: SubmitIncidentIntakeInput): Promise<IncidentIntakeResult> {
    if (
      !input ||
      !validId(input.requestId) ||
      !SOURCES.includes(input.source) ||
      (input.actorUid !== undefined && !validId(input.actorUid)) ||
      (input.sourceEventId !== undefined && !validId(input.sourceEventId))
    ) {
      return { ok: false, code: 'invalid-request' };
    }

    const draft = parseCitizenIncidentDraft(input.draft);
    if (!draft) return { ok: false, code: 'invalid-draft' };

    const actorUid = input.actorUid ?? null;
    const sourceEventId = input.sourceEventId ?? null;
    const reportedAt = this.now();
    const incidentId = this.createId();
    const auditEventId = this.createId();

    if (!validId(incidentId) || !validId(auditEventId)) {
      return { ok: false, code: 'invalid-generated-id' };
    }

    let incident: ReturnType<typeof createIncidentRecord>;
    try {
      incident = createIncidentRecord({
        id: incidentId,
        draft,
        source: input.source,
        reportedAt,
        ...(sourceEventId ? { sourceEventId } : {}),
        ...(actorUid ? { reporterReference: actorUid } : {}),
      });
    } catch {
      return { ok: false, code: 'invalid-request' };
    }

    const requestFingerprint = fingerprint({
      source: input.source,
      draft,
      actorUid,
      sourceEventId,
    });

    const storedIncident = {
      ...incident,
      // Unrouted reports remain outside station-scoped operational queues until
      // an authorized review/routing workflow assigns canonical ownership.
      organizationId: null,
      stationId: null,
      routingStatus: 'unassigned',
      createdByUid: actorUid,
      createdAt: reportedAt,
      updatedAt: reportedAt,
      schemaVersion: 1,
      // Backend provenance describes the trusted writer, not human verification.
      provenance: 'verified-backend',
    };

    return this.store.runTransaction(async (tx) => {
      const idempotencyPath = `incidentIntakeRequests/${input.requestId}`;
      const existingRequest = await tx.get(idempotencyPath);

      if (existingRequest) {
        if (
          existingRequest.source !== input.source ||
          existingRequest.requestFingerprint !== requestFingerprint ||
          !validId(existingRequest.incidentId)
        ) {
          return { ok: false, code: 'idempotency-conflict' } as const;
        }

        const existingIncident = await tx.get(`incidents/${existingRequest.incidentId}`);
        if (!existingIncident) {
          return { ok: false, code: 'idempotency-record-inconsistent' } as const;
        }
        return {
          ok: true,
          incidentId: existingRequest.incidentId,
          replayed: true,
        } as const;
      }

      tx.create(`incidents/${incidentId}`, storedIncident);
      tx.create(idempotencyPath, {
        incidentId,
        source: input.source,
        requestFingerprint,
        createdAt: reportedAt,
        schemaVersion: 1,
      });
      tx.create(`auditLogs/${auditEventId}`, {
        eventType: 'incident.created',
        entityType: 'incident',
        entityId: incidentId,
        source: input.source,
        actorUid,
        occurredAt: reportedAt,
        schemaVersion: 1,
      });

      return { ok: true, incidentId, replayed: false } as const;
    });
  }
}

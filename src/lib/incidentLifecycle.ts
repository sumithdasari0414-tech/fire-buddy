/**
 * Pure incident lifecycle policy. Persistence, authorization and atomic event
 * append must be implemented together in a trusted backend transaction.
 */
export type IncidentStatus = "reported" | "verified" | "assigned" | "contained" | "closed";
export type IncidentSeverity = "low" | "medium" | "high" | "critical" | "unverified";
export type DataProvenance = "synthetic-demo" | "external-provider" | "verified-backend" | "unavailable-or-stale";

export interface IncidentState {
  readonly id: string;
  readonly organisationId: string;
  readonly stationId: string;
  readonly status: IncidentStatus;
  readonly severity: IncidentSeverity;
  readonly provenance: DataProvenance;
  readonly version: number;
  readonly assignedTo?: string;
}

export interface IncidentEvent {
  readonly eventId: string;
  readonly incidentId: string;
  readonly fromStatus: IncidentStatus;
  readonly toStatus: IncidentStatus;
  readonly actorUid: string;
  readonly occurredAt: string;
  readonly reason: string;
  readonly resultingVersion: number;
}

export type IncidentTransitionResult =
  | { readonly ok: true; readonly next: IncidentState; readonly event: IncidentEvent }
  | { readonly ok: false; readonly reason: "invalid-transition" | "missing-reason" | "invalid-actor" | "invalid-version" | "untrusted-provenance" };

const ALLOWED: Readonly<Record<IncidentStatus, readonly IncidentStatus[]>> = {
  reported: ["verified", "closed"],
  verified: ["assigned", "closed"],
  assigned: ["contained", "closed"],
  contained: ["closed", "assigned"],
  closed: [],
};

export function transitionIncident(
  current: IncidentState,
  input: { nextStatus: IncidentStatus; actorUid: string; expectedVersion: number; eventId: string; occurredAt: string; reason: string },
): IncidentTransitionResult {
  if (!input.actorUid.trim() || !input.eventId.trim()) return { ok: false, reason: "invalid-actor" };
  if (!Number.isSafeInteger(input.expectedVersion) || input.expectedVersion !== current.version) {
    return { ok: false, reason: "invalid-version" };
  }
  if (current.provenance === "unavailable-or-stale") return { ok: false, reason: "untrusted-provenance" };
  if (input.reason.trim().length < 8) return { ok: false, reason: "missing-reason" };
  if (!ALLOWED[current.status].includes(input.nextStatus)) return { ok: false, reason: "invalid-transition" };

  const next: IncidentState = { ...current, status: input.nextStatus, version: current.version + 1 };
  return {
    ok: true,
    next,
    event: {
      eventId: input.eventId,
      incidentId: current.id,
      fromStatus: current.status,
      toStatus: input.nextStatus,
      actorUid: input.actorUid,
      occurredAt: input.occurredAt,
      reason: input.reason.trim(),
      resultingVersion: next.version,
    },
  };
}

/** Conservative candidate matching only; a trusted service must confirm duplicates. */
export function buildDuplicateCandidateKey(input: {
  organisationId: string;
  stationId: string;
  category: string;
  timeBucket: string;
}): string {
  return [input.organisationId, input.stationId, input.category, input.timeBucket]
    .map((part) => part.trim().toLowerCase())
    .join(":");
}

export const INCIDENT_LIFECYCLE_CAPABILITIES = Object.freeze({
  persistsCurrentRecord: false,
  appendsImmutableEventHistory: false,
  performsDuplicateConfirmation: false,
  performsAuthorization: false,
});

import type { CitizenIncidentDraft } from './citizenIncidentDraft';

export type IncidentSource =
  | 'citizen_sos'
  | 'manual_report'
  | 'ai_detection'
  | 'external_sensor';

export type IncidentCategory = CitizenIncidentDraft['category'];
export type IncidentVerificationStatus = 'pending' | 'verified' | 'rejected';
export type IncidentResponseStatus =
  | 'reported'
  | 'verified'
  | 'assigned'
  | 'responders_notified'
  | 'en_route'
  | 'arrived'
  | 'contained'
  | 'resolved'
  | 'closed';

export interface IncidentRecord {
  readonly id: string;
  readonly category: IncidentCategory;
  readonly description: string | null;
  readonly reporterReference: string | null;
  readonly location: {
    readonly latitude: number | null;
    readonly longitude: number | null;
    readonly accuracyMeters: number | null;
    readonly manualDescription: string | null;
    readonly address: null;
    readonly reviewRequired: boolean;
  };
  readonly source: IncidentSource;
  readonly sourceEventId: string | null;
  readonly detectionTimestamp: string;
  readonly evidenceReferences: readonly string[];
  readonly aiAssessment: {
    readonly status: 'pending';
    readonly modelVersion: null;
    readonly confidence: null;
    readonly assessedAt: null;
  };
  readonly verificationStatus: IncidentVerificationStatus;
  readonly severity: null;
  readonly priorityScore: null;
  readonly assignedResourceIds: readonly string[];
  readonly dispatchId: null;
  readonly responseStatus: IncidentResponseStatus;
  readonly version: 1;
  readonly history: readonly [{
    readonly event: 'incident.created';
    readonly actor: 'intake';
    readonly occurredAt: string;
    readonly status: 'reported';
  }];
}

export interface CreateIncidentRecordInput {
  readonly id: string;
  readonly draft: CitizenIncidentDraft;
  readonly source: IncidentSource;
  readonly reportedAt: string;
  readonly sourceEventId?: string;
  readonly reporterReference?: string;
}

const INCIDENT_SOURCES: readonly IncidentSource[] = ['citizen_sos', 'manual_report', 'ai_detection', 'external_sensor'];
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const SOURCE_EVENT_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,159}$/;
const LOCATION_REVIEW_THRESHOLD_METERS = 100;

function isCanonicalIsoTimestamp(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString() === value;
}

/**
 * Creates a canonical, in-memory incident record from an already validated
 * draft. This function performs no persistence, notification or dispatch.
 * IDs and timestamps are injected so tests can remain deterministic.
 */
export function createIncidentRecord(input: CreateIncidentRecordInput): IncidentRecord {
  if (!input || !SAFE_ID.test(input.id)) throw new Error('invalid-incident-id');
  if (!isCanonicalIsoTimestamp(input.reportedAt)) throw new Error('invalid-reported-at');
  if (!INCIDENT_SOURCES.includes(input.source)) throw new Error('invalid-incident-source');
  if (input.sourceEventId !== undefined && (typeof input.sourceEventId !== 'string' || !SOURCE_EVENT_ID.test(input.sourceEventId))) {
    throw new Error('invalid-source-event-id');
  }
  if (input.reporterReference !== undefined && (typeof input.reporterReference !== 'string' || !SAFE_ID.test(input.reporterReference))) {
    throw new Error('invalid-reporter-reference');
  }
  if (!input.draft || input.draft.initialStatus !== 'unverified' || input.draft.operationalSideEffects !== false) {
    throw new Error('invalid-incident-draft');
  }

  const location = input.draft.location;
  let latitude: number | null = null;
  let longitude: number | null = null;
  let accuracyMeters: number | null = null;
  let manualDescription: string | null = null;
  let reviewRequired = true;

  if (location.kind === 'coordinates') {
    latitude = location.latitude;
    longitude = location.longitude;
    accuracyMeters = location.accuracyMeters;
    reviewRequired = accuracyMeters > LOCATION_REVIEW_THRESHOLD_METERS;
  } else {
    manualDescription = location.description;
  }

  return {
    id: input.id,
    category: input.draft.category,
    description: input.draft.description ?? null,
    reporterReference: input.reporterReference ?? null,
    location: {
      latitude,
      longitude,
      accuracyMeters,
      manualDescription,
      address: null,
      reviewRequired,
    },
    source: input.source,
    sourceEventId: input.sourceEventId ?? null,
    detectionTimestamp: input.reportedAt,
    evidenceReferences: [],
    // No AI provider/model is connected by this contract. Never invent a score.
    aiAssessment: {
      status: 'pending',
      modelVersion: null,
      confidence: null,
      assessedAt: null,
    },
    verificationStatus: 'pending',
    severity: null,
    priorityScore: null,
    assignedResourceIds: [],
    dispatchId: null,
    responseStatus: 'reported',
    version: 1,
    history: [{
      event: 'incident.created',
      actor: 'intake',
      occurredAt: input.reportedAt,
      status: 'reported',
    }],
  };
}

export interface DuplicateCandidate {
  readonly kind: 'duplicate-candidate';
  readonly existingIncidentId: string;
  readonly incomingSourceEventId: string;
}

/**
 * Exact source-event correlation only. This creates an advisory candidate;
 * it never merges records, changes verification, or dispatches resources.
 */
export function findExactSourceDuplicate(
  existing: Pick<IncidentRecord, 'id' | 'source' | 'sourceEventId'>,
  incoming: Pick<IncidentRecord, 'source' | 'sourceEventId'>,
): DuplicateCandidate | null {
  if (!existing.sourceEventId || !incoming.sourceEventId) return null;
  if (existing.source !== incoming.source || existing.sourceEventId !== incoming.sourceEventId) return null;
  return {
    kind: 'duplicate-candidate',
    existingIncidentId: existing.id,
    incomingSourceEventId: incoming.sourceEventId,
  };
}

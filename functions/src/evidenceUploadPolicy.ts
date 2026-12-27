const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const ALLOWED_CONTENT_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
export const MAX_CITIZEN_EVIDENCE_BYTES = 10 * 1024 * 1024;

export interface EvidenceUploadActor {
  uid: string;
}
export interface EvidenceUploadIncident {
  id: string;
  source: string;
  createdByUid: string;
}
export interface EvidenceUploadRequest {
  incidentId: string;
  contentType: string;
  sizeBytes: number;
  evidenceConsent: boolean;
}
export type EvidenceUploadDecision =
  | { allowed: true; incidentId: string; contentType: string; sizeBytes: number }
  | { allowed: false; reason: 'actor_invalid' | 'incident_not_owned' | 'incident_invalid' | 'consent_required' | 'content_type_unsupported' | 'size_invalid' };

/** Server-side policy contract only; it does not create a Storage object or signed URL. */
export function authorizeCitizenEvidenceUpload(
  actor: EvidenceUploadActor,
  incident: EvidenceUploadIncident | null,
  request: EvidenceUploadRequest,
): EvidenceUploadDecision {
  if (!actor || typeof actor.uid !== 'string' || !SAFE_ID.test(actor.uid)) {
    return { allowed: false, reason: 'actor_invalid' };
  }
  if (!incident || !SAFE_ID.test(incident.id) || incident.source !== 'citizen_sos'
    || typeof incident.createdByUid !== 'string' || !SAFE_ID.test(incident.createdByUid)) {
    return { allowed: false, reason: 'incident_invalid' };
  }
  if (incident.id !== request.incidentId || incident.createdByUid !== actor.uid) {
    return { allowed: false, reason: 'incident_not_owned' };
  }
  if (request.evidenceConsent !== true) return { allowed: false, reason: 'consent_required' };
  if (typeof request.contentType !== 'string' || !ALLOWED_CONTENT_TYPES.has(request.contentType.toLowerCase())) {
    return { allowed: false, reason: 'content_type_unsupported' };
  }
  if (!Number.isSafeInteger(request.sizeBytes) || request.sizeBytes < 1
    || request.sizeBytes > MAX_CITIZEN_EVIDENCE_BYTES) {
    return { allowed: false, reason: 'size_invalid' };
  }
  return {
    allowed: true,
    incidentId: incident.id,
    contentType: request.contentType.toLowerCase(),
    sizeBytes: request.sizeBytes,
  };
}

import { getAuth } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';

import { firebaseApp, isFirebaseConfigured } from './client';
import { parsePublicIncidentSummary, type PublicIncidentSummary } from './incidentSummaryContract';
import { isValidFirebaseDocumentId } from './resourceId';

export type CitizenIncidentStatusErrorCode =
  | 'backend_not_configured'
  | 'sign_in_required'
  | 'incident_id_invalid'
  | 'incident_status_unavailable';

export class CitizenIncidentStatusError extends Error {
  constructor(readonly code: CitizenIncidentStatusErrorCode) {
    super(code);
    this.name = 'CitizenIncidentStatusError';
  }
}

/** Retrieves the minimal status of the authenticated citizen's own SOS report. */
export async function getMyCitizenIncidentStatus(incidentId: string): Promise<PublicIncidentSummary> {
  if (!isFirebaseConfigured) throw new CitizenIncidentStatusError('backend_not_configured');
  if (!isValidFirebaseDocumentId(incidentId)) {
    throw new CitizenIncidentStatusError('incident_id_invalid');
  }
  if (!getAuth(firebaseApp).currentUser) {
    throw new CitizenIncidentStatusError('sign_in_required');
  }

  try {
    const callable = httpsCallable<{ incidentId: string }, unknown>(
      getFunctions(firebaseApp, 'us-central1'),
      'getMyCitizenIncidentStatus',
      { timeout: 10_000 },
    );
    const response = await callable({ incidentId });
    return parsePublicIncidentSummary(response.data, incidentId);
  } catch {
    throw new CitizenIncidentStatusError('incident_status_unavailable');
  }
}

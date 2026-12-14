import { getAuth } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';

import { firebaseApp, isFirebaseConfigured } from './client';
import { parsePublicIncidentSummary, type PublicIncidentSummary } from './incidentSummaryContract';
import { isValidFirebaseDocumentId } from './resourceId';

export type IncidentSummaryClientErrorCode =
  | 'backend_not_configured'
  | 'sign_in_required'
  | 'incident_id_invalid'
  | 'incident_summary_unavailable';

export class IncidentSummaryClientError extends Error {
  constructor(readonly code: IncidentSummaryClientErrorCode) {
    super(code);
    this.name = 'IncidentSummaryClientError';
  }
}

/** Retrieves one server-authorized, privacy-minimized incident summary. */
export async function getAuthorizedIncidentSummary(incidentId: string): Promise<PublicIncidentSummary> {
  if (!isFirebaseConfigured) throw new IncidentSummaryClientError('backend_not_configured');
  if (!isValidFirebaseDocumentId(incidentId)) {
    throw new IncidentSummaryClientError('incident_id_invalid');
  }
  if (!getAuth(firebaseApp).currentUser) throw new IncidentSummaryClientError('sign_in_required');

  try {
    const callable = httpsCallable<{ incidentId: string }, unknown>(
      getFunctions(firebaseApp, 'us-central1'),
      'getAuthorizedIncidentSummary',
      { timeout: 10_000 },
    );
    const response = await callable({ incidentId });
    return parsePublicIncidentSummary(response.data, incidentId);
  } catch (error) {
    if (error instanceof IncidentSummaryClientError) throw error;
    throw new IncidentSummaryClientError('incident_summary_unavailable');
  }
}

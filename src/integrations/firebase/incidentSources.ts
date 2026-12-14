import { getAuth } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';

import { firebaseApp, isFirebaseConfigured } from './client';
import {
  parsePublicIncidentSourcesResponse,
  type PublicIncidentSourcesResponse,
} from './incidentSourcesContract';
import { isValidFirebaseDocumentId } from './resourceId';

export type IncidentSourcesClientErrorCode =
  | 'backend_not_configured'
  | 'sign_in_required'
  | 'incident_id_invalid'
  | 'incident_sources_unavailable';

export class IncidentSourcesClientError extends Error {
  constructor(readonly code: IncidentSourcesClientErrorCode) {
    super(code);
    this.name = 'IncidentSourcesClientError';
  }
}

export async function getAuthorizedIncidentSources(
  incidentId: string,
): Promise<PublicIncidentSourcesResponse> {
  if (!isFirebaseConfigured) throw new IncidentSourcesClientError('backend_not_configured');
  if (!isValidFirebaseDocumentId(incidentId)) {
    throw new IncidentSourcesClientError('incident_id_invalid');
  }
  if (!getAuth(firebaseApp).currentUser) throw new IncidentSourcesClientError('sign_in_required');

  try {
    const callable = httpsCallable<{ incidentId: string }, unknown>(
      getFunctions(firebaseApp, 'us-central1'),
      'getAuthorizedIncidentSources',
      { timeout: 10_000 },
    );
    const response = await callable({ incidentId });
    return parsePublicIncidentSourcesResponse(response.data, incidentId);
  } catch {
    throw new IncidentSourcesClientError('incident_sources_unavailable');
  }
}

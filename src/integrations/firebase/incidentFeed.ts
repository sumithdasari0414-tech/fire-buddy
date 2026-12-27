import { getAuth } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';

import { firebaseApp, isFirebaseConfigured } from './client';
import { parsePublicIncidentFeedPage, type PublicIncidentFeedPage } from './incidentFeedContract';

export type IncidentFeedClientErrorCode =
  | 'backend_not_configured'
  | 'sign_in_required'
  | 'incident_feed_unavailable';

export class IncidentFeedClientError extends Error {
  constructor(readonly code: IncidentFeedClientErrorCode) {
    super(code);
    this.name = 'IncidentFeedClientError';
  }
}

/** Fetches a bounded page from the staff-authorized Firebase callable only. */
export async function listAuthorizedIncidents(input: {
  limit?: number;
  cursor?: string | null;
} = {}): Promise<PublicIncidentFeedPage> {
  if (!isFirebaseConfigured) throw new IncidentFeedClientError('backend_not_configured');
  if (!getAuth(firebaseApp).currentUser) throw new IncidentFeedClientError('sign_in_required');
  const limit = input.limit ?? 25;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50
    || (input.cursor !== undefined && input.cursor !== null
      && (typeof input.cursor !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(input.cursor)))) {
    throw new IncidentFeedClientError('incident_feed_unavailable');
  }

  try {
    const callable = httpsCallable<{ limit: number; cursor?: string }, unknown>(
      getFunctions(firebaseApp, 'us-central1'),
      'listAuthorizedIncidents',
      { timeout: 15_000 },
    );
    const response = await callable({
      limit,
      ...(typeof input.cursor === 'string' ? { cursor: input.cursor } : {}),
    });
    return parsePublicIncidentFeedPage(response.data);
  } catch (error) {
    if (error instanceof IncidentFeedClientError) throw error;
    throw new IncidentFeedClientError('incident_feed_unavailable');
  }
}

import { getAuth } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';

import { firebaseApp, isFirebaseConfigured } from './client';
import { parsePublicStationSummary, type PublicStationSummary } from './stationSummaryContract';
import { isValidFirebaseDocumentId } from './resourceId';

export type StationSummaryClientErrorCode =
  | 'backend_not_configured'
  | 'sign_in_required'
  | 'station_id_invalid'
  | 'station_summary_unavailable';

export class StationSummaryClientError extends Error {
  constructor(readonly code: StationSummaryClientErrorCode) {
    super(code);
    this.name = 'StationSummaryClientError';
  }
}

/** Retrieves one server-authorized, privacy-minimized station summary. */
export async function getAuthorizedStationSummary(stationId: string): Promise<PublicStationSummary> {
  if (!isFirebaseConfigured) throw new StationSummaryClientError('backend_not_configured');
  if (!isValidFirebaseDocumentId(stationId)) {
    throw new StationSummaryClientError('station_id_invalid');
  }
  if (!getAuth(firebaseApp).currentUser) throw new StationSummaryClientError('sign_in_required');

  try {
    const callable = httpsCallable<{ stationId: string }, unknown>(
      getFunctions(firebaseApp, 'us-central1'),
      'getAuthorizedStationSummary',
      { timeout: 10_000 },
    );
    const response = await callable({ stationId });
    return parsePublicStationSummary(response.data, stationId);
  } catch {
    throw new StationSummaryClientError('station_summary_unavailable');
  }
}

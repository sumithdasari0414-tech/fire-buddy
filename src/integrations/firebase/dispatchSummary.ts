import { getAuth } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';

import { firebaseApp, isFirebaseConfigured } from './client';
import { parsePublicDispatchSummary, type PublicDispatchSummary } from './dispatchSummaryContract';
import { isValidFirebaseDocumentId } from './resourceId';

export type DispatchSummaryClientErrorCode =
  | 'backend_not_configured'
  | 'sign_in_required'
  | 'dispatch_id_invalid'
  | 'dispatch_summary_unavailable';

export class DispatchSummaryClientError extends Error {
  constructor(readonly code: DispatchSummaryClientErrorCode) {
    super(code);
    this.name = 'DispatchSummaryClientError';
  }
}

export async function getAuthorizedDispatchSummary(dispatchId: string): Promise<PublicDispatchSummary> {
  if (!isFirebaseConfigured) throw new DispatchSummaryClientError('backend_not_configured');
  if (!isValidFirebaseDocumentId(dispatchId)) {
    throw new DispatchSummaryClientError('dispatch_id_invalid');
  }
  if (!getAuth(firebaseApp).currentUser) throw new DispatchSummaryClientError('sign_in_required');

  try {
    const callable = httpsCallable<{ dispatchId: string }, unknown>(
      getFunctions(firebaseApp, 'us-central1'),
      'getAuthorizedDispatchSummary',
      { timeout: 10_000 },
    );
    const response = await callable({ dispatchId });
    return parsePublicDispatchSummary(response.data, dispatchId);
  } catch {
    throw new DispatchSummaryClientError('dispatch_summary_unavailable');
  }
}

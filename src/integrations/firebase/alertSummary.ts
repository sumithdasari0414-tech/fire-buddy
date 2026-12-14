import { getAuth } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';

import { firebaseApp, isFirebaseConfigured } from './client';
import { parsePublicAlertSummary, type PublicAlertSummary } from './alertSummaryContract';
import { isValidFirebaseDocumentId } from './resourceId';

export type AlertSummaryClientErrorCode =
  | 'backend_not_configured'
  | 'sign_in_required'
  | 'alert_id_invalid'
  | 'alert_summary_unavailable';

export class AlertSummaryClientError extends Error {
  constructor(readonly code: AlertSummaryClientErrorCode) {
    super(code);
    this.name = 'AlertSummaryClientError';
  }
}

export async function getAuthorizedAlertSummary(alertId: string): Promise<PublicAlertSummary> {
  if (!isFirebaseConfigured) throw new AlertSummaryClientError('backend_not_configured');
  if (!isValidFirebaseDocumentId(alertId)) {
    throw new AlertSummaryClientError('alert_id_invalid');
  }
  if (!getAuth(firebaseApp).currentUser) throw new AlertSummaryClientError('sign_in_required');

  try {
    const callable = httpsCallable<{ alertId: string }, unknown>(
      getFunctions(firebaseApp, 'us-central1'),
      'getAuthorizedAlertSummary',
      { timeout: 10_000 },
    );
    const response = await callable({ alertId });
    return parsePublicAlertSummary(response.data, alertId);
  } catch {
    throw new AlertSummaryClientError('alert_summary_unavailable');
  }
}

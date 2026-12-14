import { getAuth } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';

import { firebaseApp, isFirebaseConfigured } from './client';
import { parsePublicStaffContext, type PublicStaffContext } from './staffContextContract';

export type StaffContextClientErrorCode =
  | 'backend_not_configured'
  | 'sign_in_required'
  | 'staff_context_unavailable';

export class StaffContextClientError extends Error {
  constructor(readonly code: StaffContextClientErrorCode) {
    super(code);
    this.name = 'StaffContextClientError';
  }
}

/**
 * Fetches the signed-in caller's canonical staff context.
 * Firebase Auth SDK supplies and refreshes the callable ID token. No UID,
 * organization, role or station selector is accepted from the caller.
 */
export async function getMyStaffContext(): Promise<PublicStaffContext> {
  if (!isFirebaseConfigured) {
    throw new StaffContextClientError('backend_not_configured');
  }

  const user = getAuth(firebaseApp).currentUser;
  if (!user) {
    throw new StaffContextClientError('sign_in_required');
  }

  try {
    const callable = httpsCallable<void, unknown>(
      getFunctions(firebaseApp, 'us-central1'),
      'getMyStaffContext',
      { timeout: 10_000 },
    );
    const response = await callable();
    const context = parsePublicStaffContext(response.data);

    if (context.uid !== user.uid) {
      throw new StaffContextClientError('staff_context_unavailable');
    }
    return context;
  } catch (error) {
    if (error instanceof StaffContextClientError) throw error;
    throw new StaffContextClientError('staff_context_unavailable');
  }
}

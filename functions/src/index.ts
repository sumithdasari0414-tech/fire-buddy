import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

import { authenticateFirebaseStaffRequest, StaffAuthenticationError } from './authentication';
import { FirebaseAdminStaffAuthAdapter } from './firebaseAdminAuthAdapter';
import { FirebaseAdminStaffMembershipRepository } from './firebaseAdminMembershipRepository';
import { resolveAuthenticatedStaffContext } from './staffContext';

const app = getApps()[0] ?? initializeApp();
const auth = new FirebaseAdminStaffAuthAdapter(getAuth(app));
const memberships = new FirebaseAdminStaffMembershipRepository(getFirestore(app));

/**
 * Returns only the caller's canonical, active staff membership.
 *
 * This endpoint is read-only. It does not expose incident records, contacts,
 * dispatches, vehicles, stations or any operational mutation capability.
 * The caller cannot select a UID, organization, role or station scope.
 */
export const getMyStaffContext = onCall(
  { timeoutSeconds: 10, maxInstances: 5 },
  async (request) => {
    const authorizationHeader = request.rawRequest.headers.authorization;
    try {
      // Authenticate before performing any membership lookup. The helper
      // verifies token revocation and re-reads the Auth user disabled state.
      await authenticateFirebaseStaffRequest(authorizationHeader, auth);
      const context = await resolveAuthenticatedStaffContext(
        authorizationHeader,
        auth,
        memberships,
      );

      if (!context.membership.found || context.membership.membership.status !== 'active') {
        throw new HttpsError('permission-denied', 'An active staff membership is required.');
      }

      const membership = context.membership.membership;
      return {
        uid: context.identity.uid,
        organizationId: membership.organizationId,
        role: membership.role,
        stationIds: [...membership.stationIds],
      };
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      if (error instanceof StaffAuthenticationError) {
        throw new HttpsError('unauthenticated', 'A valid verified staff sign-in is required.');
      }
      // Do not expose Firestore paths, membership data or provider errors.
      throw new HttpsError('permission-denied', 'Staff membership could not be verified.');
    }
  },
);

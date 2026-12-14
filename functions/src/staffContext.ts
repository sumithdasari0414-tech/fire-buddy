/**
 * Composes verified Firebase Auth identity with trusted canonical membership.
 *
 * This is a server-side context loader, not an HTTP/Callable endpoint and not
 * an authorization grant. Callers must still resolve resource scope and run
 * authorizeOperationalRequest before accessing operational records.
 */
import {
  authenticateFirebaseStaffRequest,
  type FirebaseAdminAuthAdapter,
} from './authentication';
import {
  resolveCanonicalStaffMembership,
  type StaffMembershipRepository,
} from './staffMembershipResolver';

export async function resolveAuthenticatedStaffContext(
  authorizationHeader: string | undefined,
  adminAuth: FirebaseAdminAuthAdapter,
  memberships: StaffMembershipRepository,
) {
  const authenticated = await authenticateFirebaseStaffRequest(authorizationHeader, adminAuth);
  const membership = await resolveCanonicalStaffMembership(
    authenticated.identity.uid,
    memberships,
  );
  return {
    identity: authenticated.identity,
    authUserDisabled: authenticated.authUserDisabled,
    membership,
  };
}

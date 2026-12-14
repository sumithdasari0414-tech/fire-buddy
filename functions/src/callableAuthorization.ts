import {
  authenticateFirebaseStaffRequest,
  StaffAuthenticationError,
  type FirebaseAdminAuthAdapter,
} from './authentication';
import {
  authorizeStaffForOperationalResource,
  type OperationalAuthorizationResult,
} from './operationalAuthorization';
import type { BackendStaffRole } from './staffAuthorization';
import type { StaffMembershipRepository } from './staffMembershipResolver';
import type {
  OperationalResourceCollection,
  OperationalResourceRepository,
} from './operationalResource';

export class CallableAuthorizationError extends Error {
  constructor(
    readonly code: 'unauthenticated' | 'permission-denied',
    message: string,
  ) {
    super(message);
    this.name = 'CallableAuthorizationError';
  }
}

export interface AuthorizedOperationalResource {
  collection: OperationalResourceCollection;
  resourceId: string;
  data: Record<string, unknown>;
}

/**
 * Shared callable boundary for read-only operational resource access.
 * Authentication, membership lookup, resource scope and role authorization
 * always run in the same order; all internal lookup failures fail closed.
 */
export async function requireAuthorizedOperationalResource(input: {
  authorizationHeader: string | undefined;
  collection: OperationalResourceCollection;
  resourceId: string;
  allowedRoles: readonly BackendStaffRole[];
  auth: FirebaseAdminAuthAdapter;
  membershipRepository: StaffMembershipRepository;
  resourceRepository: OperationalResourceRepository;
  deniedMessage: string;
}): Promise<AuthorizedOperationalResource> {
  try {
    const authenticated = await authenticateFirebaseStaffRequest(
      input.authorizationHeader,
      input.auth,
    );
    const result: OperationalAuthorizationResult = await authorizeStaffForOperationalResource({
      identity: authenticated.identity,
      authUserDisabled: authenticated.authUserDisabled,
      collection: input.collection,
      resourceId: input.resourceId,
      allowedRoles: input.allowedRoles,
      membershipRepository: input.membershipRepository,
      resourceRepository: input.resourceRepository,
    });
    if (result.authorized === false) {
      throw new CallableAuthorizationError('permission-denied', input.deniedMessage);
    }
    return result.resource;
  } catch (error) {
    if (error instanceof CallableAuthorizationError) throw error;
    if (error instanceof StaffAuthenticationError) {
      throw new CallableAuthorizationError('unauthenticated', 'A valid verified staff sign-in is required.');
    }
    throw new CallableAuthorizationError('permission-denied', input.deniedMessage);
  }
}

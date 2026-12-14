/**
 * Composes canonical staff identity/membership with server-derived resource
 * ownership. This is an authorization gate, not a data-returning endpoint.
 */
import { authorizeOperationalRequest, type BackendStaffRole, type AuthorizationDecision, type VerifiedFirebaseIdentity } from './staffAuthorization';
import type { StaffMembershipResolution, StaffMembershipRepository } from './staffMembershipResolver';
import { resolveCanonicalStaffMembership } from './staffMembershipResolver';
import {
  resolveOperationalResourceScope,
  type OperationalResourceCollection,
  type OperationalResourceRepository,
} from './operationalResource';

export type OperationalAuthorizationResult =
  | { authorized: true; decision: Extract<AuthorizationDecision, { allowed: true }>; resource: { collection: OperationalResourceCollection; resourceId: string; data: Record<string, unknown> } }
  | { authorized: false; reason: string };

export async function authorizeStaffForOperationalResource(input: {
  identity: VerifiedFirebaseIdentity;
  authUserDisabled: boolean;
  collection: string;
  resourceId: string;
  allowedRoles: readonly BackendStaffRole[];
  membershipRepository: StaffMembershipRepository;
  resourceRepository: OperationalResourceRepository;
}): Promise<OperationalAuthorizationResult> {
  // Reject invalid or disabled identities before any membership or resource
  // repository access. A null membership makes the pure policy stop after
  // identity checks, before it evaluates organization/station scope.
  const identityPreflight = authorizeOperationalRequest({
    identity: input.identity,
    authUserDisabled: input.authUserDisabled,
    membership: null,
    resource: { organizationId: '', stationId: null },
    allowedRoles: input.allowedRoles,
  });
  if (identityPreflight.allowed === false
    && identityPreflight.reason !== 'membership_missing') {
    return { authorized: false, reason: identityPreflight.reason };
  }

  const membership: StaffMembershipResolution = await resolveCanonicalStaffMembership(
    input.identity.uid,
    input.membershipRepository,
  );
  if (membership.found === false) return { authorized: false, reason: membership.reason };

  const resource = await resolveOperationalResourceScope(
    input.collection,
    input.resourceId,
    input.resourceRepository,
  );
  if (resource.found === false) return { authorized: false, reason: resource.reason };

  const decision = authorizeOperationalRequest({
    identity: input.identity,
    authUserDisabled: input.authUserDisabled,
    membership: membership.membership,
    resource: {
      organizationId: resource.organizationId,
      stationId: resource.stationId,
    },
    allowedRoles: input.allowedRoles,
  });
  if (decision.allowed === false) return { authorized: false, reason: decision.reason };

  return {
    authorized: true,
    decision,
    resource: { collection: resource.collection, resourceId: resource.resourceId, data: resource.data },
  };
}

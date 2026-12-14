import type { VerifiedCommandActor } from './transactionalOperationalCommands';
import type { StaffMembershipResolution } from './staffMembershipResolver';

export interface DuplicateReviewStaffContext {
  readonly identity: { readonly uid: string };
  readonly membership: StaffMembershipResolution;
}

/** Builds mutation authority only from the server-resolved canonical membership. */
export function toDuplicateReviewActor(
  context: DuplicateReviewStaffContext,
): VerifiedCommandActor | null {
  if (!context || !context.identity || !context.membership ||
      context.membership.found !== true) return null;
  const membership = context.membership.membership;
  if (membership.status !== 'active' ||
      !['dispatcher', 'admin'].includes(membership.role) ||
      context.identity.uid !== membership.uid ||
      !Array.isArray(membership.stationIds) ||
      (membership.role === 'dispatcher' &&
        (membership.stationIds.length === 0 || membership.stationIds.length > 30))) return null;
  return Object.freeze({
    uid: membership.uid,
    role: membership.role,
    organizationId: membership.organizationId,
    stationIds: Object.freeze([...membership.stationIds]),
    membershipActive: true,
  });
}

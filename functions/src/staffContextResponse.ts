import type { resolveAuthenticatedStaffContext } from './staffContext';

export interface PublicActiveStaffContext {
  uid: string;
  organizationId: string;
  role: 'viewer' | 'responder' | 'dispatcher' | 'admin';
  stationIds: string[];
}

/**
 * Projects a resolved context into the minimal self-service response.
 * Inactive, missing and ambiguous memberships never produce a public context.
 */
export function toPublicActiveStaffContext(
  context: Awaited<ReturnType<typeof resolveAuthenticatedStaffContext>>,
): PublicActiveStaffContext | null {
  if (!context.membership.found || context.membership.membership.status !== 'active') {
    return null;
  }
  const membership = context.membership.membership;
  return {
    uid: context.identity.uid,
    organizationId: membership.organizationId,
    role: membership.role,
    stationIds: [...membership.stationIds],
  };
}

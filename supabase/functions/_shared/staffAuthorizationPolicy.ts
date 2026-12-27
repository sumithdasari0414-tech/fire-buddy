export const STAFF_ROLES = ['viewer', 'responder', 'dispatcher', 'admin'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export interface StaffTokenClaims {
  role?: unknown;
  email_verified?: unknown;
  firebase?: { sign_in_provider?: unknown };
}

export type StaffAuthorizationDenial =
  | 'anonymous_account'
  | 'unverified_email'
  | 'role_not_permitted';

/** Pure claim policy shared by the Edge Function middleware and regression tests. */
export function evaluateStaffClaims(
  claims: StaffTokenClaims,
  allowedRoles: readonly StaffRole[] = STAFF_ROLES,
): StaffAuthorizationDenial | null {
  if (claims.firebase?.sign_in_provider === 'anonymous') return 'anonymous_account';
  if (claims.email_verified !== true) return 'unverified_email';

  const role = claims.role;
  if (
    typeof role !== 'string' ||
    !STAFF_ROLES.includes(role as StaffRole) ||
    !allowedRoles.includes(role as StaffRole)
  ) {
    return 'role_not_permitted';
  }

  return null;
}


/**
 * Resolve authorization from the canonical Firestore staff membership.
 * Custom claims are a consistency check, not a substitute for active membership.
 * Ambiguous, malformed, suspended or out-of-scope membership data fails closed.
 */
export function resolveCanonicalStaffRole(
  expectedUid: string,
  raw: unknown,
  allowedRoles: readonly StaffRole[] = STAFF_ROLES,
): StaffRole | null {
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(expectedUid)) return null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const membership = raw as Record<string, unknown>;
  if (membership.uid !== expectedUid || membership.status !== 'active') return null;
  if (typeof membership.organizationId !== 'string' ||
      !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(membership.organizationId.trim())) return null;
  if (!Array.isArray(membership.stationIds) ||
      !membership.stationIds.every((stationId) =>
        typeof stationId === 'string' &&
        /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(stationId.trim()))) return null;
  if (typeof membership.role !== 'string' ||
      !STAFF_ROLES.includes(membership.role as StaffRole) ||
      !allowedRoles.includes(membership.role as StaffRole)) return null;
  return membership.role as StaffRole;
}

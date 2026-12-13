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

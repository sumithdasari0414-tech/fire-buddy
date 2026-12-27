/**
 * Firebase trusted-backend authorization policy.
 *
 * This module is deliberately SDK-independent and contains no network or
 * Firestore access. A Cloud Function must verify the ID token (including
 * revocation), fetch the Auth user disabled state, load canonical membership
 * from Firestore using Admin SDK, resolve the resource from Firestore, and
 * then call this policy. Never pass request-body role/scope values here.
 */
export const BACKEND_STAFF_ROLES = ['viewer', 'responder', 'dispatcher', 'admin'] as const;
export type BackendStaffRole = (typeof BACKEND_STAFF_ROLES)[number];

export const DEPARTMENT_OPERATIONAL_CAPABILITIES = [
  'citizen_sos_intake_view',
  'citizen_sos_verify',
  'citizen_sos_classify',
  'citizen_sos_assign',
  'citizen_sos_reassign',
] as const;
export type DepartmentOperationalCapability =
  (typeof DEPARTMENT_OPERATIONAL_CAPABILITIES)[number];

export interface DepartmentCapabilityGrant {
  capability: DepartmentOperationalCapability;
  organizationId: string;
}

export interface VerifiedFirebaseIdentity {
  uid: string;
  emailVerified: boolean;
  signInProvider: string;
}

export interface CanonicalStaffMembership {
  uid: string;
  organizationId: string;
  role: BackendStaffRole;
  status: 'active' | 'suspended' | 'revoked';
  stationIds: readonly string[];
  /** Parsed legacy-compatible membership always normalizes this to []; optional for typed legacy fixtures. */
  capabilities?: readonly DepartmentCapabilityGrant[];
}

export interface OperationalResourceScope {
  organizationId: string;
  stationId?: string | null;
}

export type AuthorizationFailure =
  | 'identity_missing'
  | 'anonymous_identity'
  | 'email_unverified'
  | 'auth_user_disabled'
  | 'membership_missing'
  | 'membership_identity_mismatch'
  | 'membership_inactive'
  | 'membership_scope_invalid'
  | 'role_not_permitted'
  | 'organization_mismatch'
  | 'station_scope_missing'
  | 'station_not_permitted';

export type AuthorizationDecision =
  | { allowed: true; uid: string; organizationId: string; stationId: string | null; role: BackendStaffRole }
  | { allowed: false; reason: AuthorizationFailure };

const deny = (reason: AuthorizationFailure): AuthorizationDecision => ({ allowed: false, reason });
const ROLES: readonly string[] = BACKEND_STAFF_ROLES;

function validIdentifier(value: unknown, maxLength = 128): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > maxLength
    || value !== value.trim() || value.includes('/')) return false;
  return ![...value].some((character) => {
    const code = character.charCodeAt(0);
    return code <= 31 || code >= 127 && code <= 159;
  });
}

export function authorizeOperationalRequest(input: {
  identity: VerifiedFirebaseIdentity | null;
  authUserDisabled: boolean;
  membership: CanonicalStaffMembership | null;
  resource: OperationalResourceScope;
  allowedRoles: readonly BackendStaffRole[];
}): AuthorizationDecision {
  if (!input || typeof input !== 'object') return deny('identity_missing');
  const { identity, membership, resource, allowedRoles } = input;

  if (!identity || typeof identity !== 'object' ||
      !validIdentifier(identity.uid) ||
      !validIdentifier(identity.signInProvider)) return deny('identity_missing');
  if (identity.signInProvider === 'anonymous') return deny('anonymous_identity');
  if (identity.emailVerified !== true) return deny('email_unverified');
  if (input.authUserDisabled !== false) return deny('auth_user_disabled');
  if (!resource || typeof resource !== 'object' || Array.isArray(resource) ||
      !Array.isArray(allowedRoles) ||
      allowedRoles.some((role) => typeof role !== 'string' || !ROLES.includes(role))) {
    return deny('membership_scope_invalid');
  }
  if (!membership) return deny('membership_missing');
  if (!validIdentifier(membership.uid) || membership.uid !== identity.uid) return deny('membership_identity_mismatch');
  if (membership.status !== 'active') return deny('membership_inactive');
  if (!validIdentifier(membership.organizationId) || !validIdentifier(resource.organizationId)
    || !Array.isArray(membership.stationIds)
    || membership.stationIds.some((stationId) => !validIdentifier(stationId))
    || (resource.stationId !== undefined && resource.stationId !== null
      && !validIdentifier(resource.stationId))
    || !ROLES.includes(membership.role)) return deny('membership_scope_invalid');
  if (!allowedRoles.includes(membership.role)) return deny('role_not_permitted');
  if (membership.organizationId !== resource.organizationId) return deny('organization_mismatch');

  // Organization admins are organization-scoped. Other roles must hold an
  // explicit station membership for any station-scoped operational record.
  if (membership.role !== 'admin') {
    if (!resource.stationId) return deny('station_scope_missing');
    if (!membership.stationIds.includes(resource.stationId)) return deny('station_not_permitted');
  }

  return {
    allowed: true,
    uid: identity.uid,
    organizationId: membership.organizationId,
    stationId: resource.stationId?.trim() || null,
    role: membership.role,
  };
}

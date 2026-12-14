/**
 * Trusted authorization policy primitives.
 * These checks must run in a trusted backend after verifying Firebase Auth,
 * session revocation and App Check. Never feed browser-stored roles or scopes
 * into this function as authoritative identity claims.
 */
export type StaffRole = "viewer" | "responder" | "dispatcher" | "admin";
export type ProtectedPermission =
  | "incident:read"
  | "incident:create"
  | "incident:transition"
  | "dispatch:read"
  | "dispatch:manage"
  | "vehicle:read"
  | "vehicle:manage"
  | "staff:manage"
  | "audit:read";

export interface VerifiedStaffContext {
  /** Populated only from verified identity and server-side membership lookup. */
  readonly uid: string;
  readonly sessionValid: boolean;
  readonly appCheckValid: boolean;
  readonly membershipActive: boolean;
  readonly role: StaffRole;
  readonly organisationId: string;
  readonly stationIds: readonly string[];
}

export interface ProtectedResourceScope {
  readonly organisationId: string;
  readonly stationId?: string;
}

export type AuthorizationDecision =
  | { allowed: true }
  | { allowed: false; reason: "invalid-session" | "app-check-failed" | "membership-inactive" | "organisation-mismatch" | "station-scope-mismatch" | "role-forbidden" | "invalid-context" };

const ROLE_PERMISSIONS: Readonly<Record<StaffRole, readonly ProtectedPermission[]>> = {
  viewer: ["incident:read", "dispatch:read", "vehicle:read"],
  responder: ["incident:read", "incident:transition", "dispatch:read", "vehicle:read"],
  dispatcher: ["incident:read", "incident:create", "incident:transition", "dispatch:read", "dispatch:manage", "vehicle:read", "vehicle:manage"],
  admin: ["incident:read", "incident:create", "incident:transition", "dispatch:read", "dispatch:manage", "vehicle:read", "vehicle:manage", "staff:manage", "audit:read"],
};

/**
 * Policy-only decision. The caller must supply context built by trusted
 * authentication/membership services, never data copied from the browser.
 */
export function authorizeTrustedRequest(
  context: VerifiedStaffContext | null,
  permission: ProtectedPermission,
  resource: ProtectedResourceScope,
): AuthorizationDecision {
  if (!context || !context.uid || !context.organisationId || !Array.isArray(context.stationIds)) {
    return { allowed: false, reason: "invalid-context" };
  }
  if (!context.sessionValid) return { allowed: false, reason: "invalid-session" };
  if (!context.appCheckValid) return { allowed: false, reason: "app-check-failed" };
  if (!context.membershipActive) return { allowed: false, reason: "membership-inactive" };
  if (context.organisationId !== resource.organisationId) {
    return { allowed: false, reason: "organisation-mismatch" };
  }
  if (resource.stationId && !context.stationIds.includes(resource.stationId)) {
    return { allowed: false, reason: "station-scope-mismatch" };
  }
  if (!ROLE_PERMISSIONS[context.role]?.includes(permission)) {
    return { allowed: false, reason: "role-forbidden" };
  }
  return { allowed: true };
}

export const SECURITY_ARCHITECTURE_CAPABILITIES = Object.freeze({
  verifiesFirebaseTokens: false,
  resolvesMembershipFromDatabase: false,
  enforcesAppCheckAtRuntime: false,
  policyPrimitiveOnly: true,
});

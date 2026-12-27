import { evaluateStaffClaims, STAFF_ROLES, type StaffRole } from "./staffAuthorizationPolicy.ts";

function assertEquals<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) throw new Error(`${message}: expected ${String(expected)}, received ${String(actual)}`);
}

const verified = (role: StaffRole) => ({
  role,
  email_verified: true,
  firebase: { sign_in_provider: "password" },
});

Deno.test("accepts each supported role when verified", () => {
  for (const role of STAFF_ROLES) {
    assertEquals(evaluateStaffClaims(verified(role)), null, `role ${role}`);
  }
});

Deno.test("rejects anonymous accounts before role evaluation", () => {
  assertEquals(
    evaluateStaffClaims({ ...verified("admin"), firebase: { sign_in_provider: "anonymous" } }),
    "anonymous_account",
    "anonymous account",
  );
});

Deno.test("rejects missing and unverified email claims", () => {
  assertEquals(evaluateStaffClaims({ role: "viewer" }), "unverified_email", "missing email verification");
  assertEquals(evaluateStaffClaims({ ...verified("viewer"), email_verified: false }), "unverified_email", "unverified email");
});

Deno.test("rejects unknown, missing and malformed role claims", () => {
  assertEquals(evaluateStaffClaims({ email_verified: true }), "role_not_permitted", "missing role");
  assertEquals(evaluateStaffClaims({ ...verified("viewer"), role: "superuser" }), "role_not_permitted", "unknown role");
  assertEquals(evaluateStaffClaims({ ...verified("viewer"), role: 7 }), "role_not_permitted", "non-string role");
});

Deno.test("enforces endpoint-specific role allowlists", () => {
  assertEquals(evaluateStaffClaims(verified("viewer"), ["dispatcher", "admin"]), "role_not_permitted", "viewer denied");
  assertEquals(evaluateStaffClaims(verified("dispatcher"), ["dispatcher", "admin"]), null, "dispatcher allowed");
});


import { resolveCanonicalStaffRole } from "./staffAuthorizationPolicy.ts";

const activeMembership = (uid: string, role: StaffRole = "dispatcher") => ({
  uid,
  organizationId: "department-a",
  role,
  status: "active",
  stationIds: ["station-a"],
});

Deno.test("resolves role only from one well-formed active canonical membership", () => {
  assertEquals(resolveCanonicalStaffRole("staff-1", activeMembership("staff-1")), "dispatcher", "active membership");
  assertEquals(resolveCanonicalStaffRole("staff-1", activeMembership("staff-1", "admin"), ["dispatcher", "admin"]), "admin", "allowlisted admin");
});

Deno.test("rejects missing, malformed, ambiguous-by-caller and inactive membership records", () => {
  assertEquals(resolveCanonicalStaffRole("staff-1", null), null, "missing membership");
  assertEquals(resolveCanonicalStaffRole("staff-1", activeMembership("staff-2")), null, "UID mismatch");
  assertEquals(resolveCanonicalStaffRole("staff-1", { ...activeMembership("staff-1"), status: "suspended" }), null, "suspended membership");
  assertEquals(resolveCanonicalStaffRole("staff-1", { ...activeMembership("staff-1"), organizationId: "../other" }), null, "invalid organization");
  assertEquals(resolveCanonicalStaffRole("staff-1", { ...activeMembership("staff-1"), stationIds: ["../station"] }), null, "invalid station");
  assertEquals(resolveCanonicalStaffRole("staff-1", { ...activeMembership("staff-1"), stationIds: "station-a" }), null, "malformed station list");
});

Deno.test("canonical membership role must be explicitly allowed", () => {
  assertEquals(resolveCanonicalStaffRole("staff-1", activeMembership("staff-1", "viewer"), ["dispatcher", "admin"]), null, "viewer denied");
});

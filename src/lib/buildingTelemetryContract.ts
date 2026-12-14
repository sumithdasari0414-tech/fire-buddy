/**
 * Phase B pilot boundary.
 * This module validates read-only observations only. It does not connect to a
 * provider, verify cryptographic signatures, authorize a building owner, or
 * perform writes. Those controls belong to an approved server-side adapter.
 */

export type TelemetryQuality = "verified" | "owner-reported" | "estimated" | "unknown";
export type TelemetryKind =
  | "ambient-temperature"
  | "relative-humidity"
  | "detector-health"
  | "panel-fault"
  | "inspection-status";

export interface ProviderAuthorization {
  providerId: string;
  buildingId: string;
  tenantId: string;
  authorizedBy: string;
  authorizationRef: string;
  approvedAt: string;
  expiresAt: string;
  scopes: readonly ["observations:read"];
  status: "approved" | "revoked" | "pending";
}

export interface BuildingTelemetryObservation {
  observationId: string;
  providerId: string;
  buildingId: string;
  tenantId: string;
  kind: TelemetryKind;
  value: number | string | boolean;
  unit: "celsius" | "percent" | "state" | "boolean";
  observedAt: string;
  receivedAt: string;
  quality: TelemetryQuality;
  sourceReference: string;
  schemaVersion: "1";
}

export type ObservationRejection =
  | "integration-disabled"
  | "authorization-missing-or-invalid"
  | "provider-mismatch"
  | "building-scope-mismatch"
  | "tenant-scope-mismatch"
  | "read-scope-not-granted"
  | "observation-id-invalid"
  | "source-reference-invalid"
  | "timestamp-invalid"
  | "observation-stale"
  | "observation-from-future"
  | "quality-unknown"
  | "schema-version-unsupported"
  | "kind-unit-mismatch"
  | "value-invalid";

export type ObservationValidation =
  | { accepted: true; observation: BuildingTelemetryObservation; ageMs: number }
  | { accepted: false; reason: ObservationRejection };

export interface ReadOnlyTelemetryAdapter {
  readonly mode: "read-only";
  readonly providerId: string;
  readObservations(input: {
    tenantId: string;
    buildingId: string;
    since: string;
    until: string;
    limit: number;
  }): Promise<readonly BuildingTelemetryObservation[]>;
}

export interface PilotGate {
  enabled: boolean;
  authorization: ProviderAuthorization | null;
  allowedProviderIds: readonly string[];
}

const MAX_OBSERVATION_AGE_MS = 15 * 60 * 1000;
const MAX_FUTURE_SKEW_MS = 2 * 60 * 1000;
const SAFE_ID = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/;

export function validatePilotGate(
  gate: PilotGate,
  scope: { providerId: string; tenantId: string; buildingId: string },
  now = Date.now(),
): ObservationRejection | null {
  if (!gate.enabled) return "integration-disabled";
  const auth = gate.authorization;
  if (!auth || auth.status !== "approved" || !SAFE_ID.test(auth.authorizationRef) ||
      !SAFE_ID.test(auth.authorizedBy) || !Number.isFinite(Date.parse(auth.approvedAt)) ||
      !Number.isFinite(Date.parse(auth.expiresAt)) ||
      Date.parse(auth.approvedAt) > now || Date.parse(auth.expiresAt) <= now) {
    return "authorization-missing-or-invalid";
  }
  if (!gate.allowedProviderIds.includes(scope.providerId) || auth.providerId !== scope.providerId) {
    return "provider-mismatch";
  }
  if (auth.tenantId !== scope.tenantId) return "tenant-scope-mismatch";
  if (auth.buildingId !== scope.buildingId) return "building-scope-mismatch";
  if (auth.scopes.length !== 1 || auth.scopes[0] !== "observations:read") return "read-scope-not-granted";
  return null;
}

export function validateBuildingObservation(
  observation: BuildingTelemetryObservation,
  expected: { providerId: string; tenantId: string; buildingId: string },
  now = Date.now(),
): ObservationValidation {
  if (!SAFE_ID.test(observation.observationId)) return { accepted: false, reason: "observation-id-invalid" };
  if (!SAFE_ID.test(observation.sourceReference)) return { accepted: false, reason: "source-reference-invalid" };
  if (observation.providerId !== expected.providerId) return { accepted: false, reason: "provider-mismatch" };
  if (observation.tenantId !== expected.tenantId) return { accepted: false, reason: "tenant-scope-mismatch" };
  if (observation.buildingId !== expected.buildingId) return { accepted: false, reason: "building-scope-mismatch" };
  if (observation.schemaVersion !== "1") return { accepted: false, reason: "schema-version-unsupported" };
  if (observation.quality === "unknown") return { accepted: false, reason: "quality-unknown" };

  const observed = Date.parse(observation.observedAt);
  const received = Date.parse(observation.receivedAt);
  if (!Number.isFinite(observed) || !Number.isFinite(received)) return { accepted: false, reason: "timestamp-invalid" };
  if (observed > now + MAX_FUTURE_SKEW_MS || received > now + MAX_FUTURE_SKEW_MS) {
    return { accepted: false, reason: "observation-from-future" };
  }
  const ageMs = now - observed;
  if (ageMs > MAX_OBSERVATION_AGE_MS) return { accepted: false, reason: "observation-stale" };

  const numericValue = typeof observation.value === "number" && Number.isFinite(observation.value)
    ? observation.value
    : null;
  const unitMatches =
    (observation.kind === "ambient-temperature" && observation.unit === "celsius" && numericValue !== null && numericValue >= -80 && numericValue <= 100) ||
    (observation.kind === "relative-humidity" && observation.unit === "percent" && numericValue !== null && numericValue >= 0 && numericValue <= 100) ||
    ((observation.kind === "detector-health" || observation.kind === "inspection-status") &&
      observation.unit === "state" && typeof observation.value === "string" && observation.value.length <= 64) ||
    (observation.kind === "panel-fault" && observation.unit === "boolean" && typeof observation.value === "boolean");
  if (!unitMatches) return { accepted: false, reason: "kind-unit-mismatch" };
  if (typeof observation.value === "string" && observation.value.length > 64) {
    return { accepted: false, reason: "value-invalid" };
  }
  return { accepted: true, observation, ageMs };
}

/**
 * The gate deliberately defaults to disabled. A production adapter must be
 * implemented server-side and must independently authenticate provider
 * identity, verify signatures/replay controls, and enforce tenant scope.
 */
export const DEFAULT_PILOT_GATE: PilotGate = {
  enabled: false,
  authorization: null,
  allowedProviderIds: [],
};

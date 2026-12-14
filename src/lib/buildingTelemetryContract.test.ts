import { describe, expect, it } from "vitest";
import {
  DEFAULT_PILOT_GATE,
  validateBuildingObservation,
  validatePilotGate,
  type BuildingTelemetryObservation,
  type PilotGate,
} from "./buildingTelemetryContract";

const now = Date.parse("2026-12-14T12:00:00.000Z");
const scope = { providerId: "provider-a", tenantId: "tenant-a", buildingId: "building-a" };
const authorization = {
  providerId: "provider-a",
  tenantId: "tenant-a",
  buildingId: "building-a",
  authorizedBy: "building-owner-1",
  authorizationRef: "consent-record-1",
  approvedAt: "2026-12-01T00:00:00.000Z",
  expiresAt: "2027-01-01T00:00:00.000Z",
  scopes: ["observations:read"] as const,
  status: "approved" as const,
};
const enabledGate: PilotGate = { enabled: true, authorization, allowedProviderIds: ["provider-a"] };
const observation: BuildingTelemetryObservation = {
  observationId: "obs-001",
  providerId: "provider-a",
  buildingId: "building-a",
  tenantId: "tenant-a",
  kind: "ambient-temperature",
  value: 31,
  unit: "celsius",
  observedAt: "2026-12-14T11:55:00.000Z",
  receivedAt: "2026-12-14T11:56:00.000Z",
  quality: "verified",
  sourceReference: "sensor-ref-01",
  schemaVersion: "1",
};

describe("read-only building telemetry contract", () => {
  it("keeps the integration disabled by default", () => {
    expect(DEFAULT_PILOT_GATE.enabled).toBe(false);
    expect(validatePilotGate(DEFAULT_PILOT_GATE, scope, now)).toBe("integration-disabled");
  });

  it("accepts only an approved, unexpired, exact-scope read authorization", () => {
    expect(validatePilotGate(enabledGate, scope, now)).toBeNull();
    expect(validatePilotGate({ ...enabledGate, authorization: { ...authorization, status: "revoked" } }, scope, now)).toBe("authorization-missing-or-invalid");
    expect(validatePilotGate({ ...enabledGate, authorization: { ...authorization, expiresAt: "2026-12-14T11:59:59.000Z" } }, scope, now)).toBe("authorization-missing-or-invalid");
    expect(validatePilotGate({ ...enabledGate, authorization: { ...authorization, scopes: ["observations:read", "observations:write"] as never } }, scope, now)).toBe("read-scope-not-granted");
  });

  it("rejects tenant, building, and provider scope mismatches", () => {
    expect(validatePilotGate(enabledGate, { ...scope, tenantId: "tenant-b" }, now)).toBe("tenant-scope-mismatch");
    expect(validatePilotGate(enabledGate, { ...scope, buildingId: "building-b" }, now)).toBe("building-scope-mismatch");
    expect(validatePilotGate(enabledGate, { ...scope, providerId: "provider-b" }, now)).toBe("provider-mismatch");
  });

  it("accepts a well-formed recent observation", () => {
    const result = validateBuildingObservation(observation, scope, now);
    expect(result.accepted).toBe(true);
    if (result.accepted) expect(result.ageMs).toBe(5 * 60 * 1000);
  });

  it("rejects stale, future-dated, and unknown-quality observations", () => {
    expect(validateBuildingObservation({ ...observation, observedAt: "2026-12-14T11:00:00.000Z" }, scope, now)).toEqual({ accepted: false, reason: "observation-stale" });
    expect(validateBuildingObservation({ ...observation, observedAt: "2026-12-14T12:10:00.000Z" }, scope, now)).toEqual({ accepted: false, reason: "observation-from-future" });
    expect(validateBuildingObservation({ ...observation, quality: "unknown" }, scope, now)).toEqual({ accepted: false, reason: "quality-unknown" });
  });

  it("rejects unit mismatches and invalid numeric values", () => {
    expect(validateBuildingObservation({ ...observation, unit: "percent" }, scope, now)).toEqual({ accepted: false, reason: "kind-unit-mismatch" });
    expect(validateBuildingObservation({ ...observation, value: 140 }, scope, now)).toEqual({ accepted: false, reason: "kind-unit-mismatch" });
  });

  it("rejects cross-building and cross-tenant observations", () => {
    expect(validateBuildingObservation({ ...observation, buildingId: "other-building" }, scope, now)).toEqual({ accepted: false, reason: "building-scope-mismatch" });
    expect(validateBuildingObservation({ ...observation, tenantId: "other-tenant" }, scope, now)).toEqual({ accepted: false, reason: "tenant-scope-mismatch" });
  });
});

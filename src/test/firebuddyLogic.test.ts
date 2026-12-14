import { describe, it, expect, vi } from "vitest";

vi.mock("@/integrations/firebase/client", () => ({ db: {}, isFirebaseConfigured: false }));
vi.mock("@/integrations/firebase/contacts", () => ({ auth: { currentUser: null }, ensureUser: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/integrations/supabase/invokeStaffFunction", () => ({ invokeStaffFunction: vi.fn() }));

import { GeoPoint } from "firebase/firestore";
import { nextStatus, setIncidentStatus } from "@/integrations/firebase/lifecycle";
import { severityFromFrp } from "@/integrations/firebase/firms";
import { mapFirestoreIncident, normalizeIncidentFetchLimit } from "@/integrations/firebase/incidents";
import { asLifecycle, isValidVehicleFix, mapVehicle } from "@/integrations/firebase/vehicles";
import { normalizeAuditLogLimit } from "@/integrations/firebase/audit";

describe("incident lifecycle", () => {
  it("requires dispatcher approval (dispatch_ready) before dispatched", () => {
    expect(nextStatus("verified")).toBe("dispatch_ready");
    expect(nextStatus("dispatch_ready")).toBe("dispatched");
  });
  it("ends at resolved", () => expect(nextStatus("resolved")).toBeNull());
  it("falls back to unverified for unknown statuses", () => expect(asLifecycle("bogus")).toBe("unverified"));
  it("blocks lifecycle writes in the non-operational demo even before backend configuration is checked", async () => {
    await expect(setIncidentStatus("synthetic-incident", "acknowledged"))
      .rejects.toThrow("Operational incident, dispatch, and responder updates are disabled");
  });
});

describe("FIRMS severity from fire radiative power", () => {
  it("rates 25 MW and above as critical", () => expect(severityFromFrp(25, "low")).toBe("critical"));
  it("rates 10–25 MW as high", () => expect(severityFromFrp(12, "nominal")).toBe("high"));
  it("downgrades 3–10 MW low-confidence detections to medium", () => expect(severityFromFrp(5, "low")).toBe("medium"));
  it("treats missing FRP as low unless confidence is high", () => {
    expect(severityFromFrp(null, "nominal")).toBe("low");
    expect(severityFromFrp(null, "high")).toBe("medium");
  });
});

describe("audit feed reads", () => {
  it("bounds audit subscription page sizes", () => {
    expect(normalizeAuditLogLimit(100)).toBe(100);
    expect(normalizeAuditLogLimit(900)).toBe(500);
    expect(normalizeAuditLogLimit(0)).toBe(1);
    expect(normalizeAuditLogLimit(-2)).toBe(1);
    expect(normalizeAuditLogLimit(Number.NaN)).toBe(100);
  });
});

describe("Firestore incident reads", () => {
  it("bounds requested page sizes and normalizes invalid values", () => {
    expect(normalizeIncidentFetchLimit(25)).toBe(25);
    expect(normalizeIncidentFetchLimit(1000)).toBe(100);
    expect(normalizeIncidentFetchLimit(0)).toBe(1);
    expect(normalizeIncidentFetchLimit(-5)).toBe(1);
    expect(normalizeIncidentFetchLimit(3.9)).toBe(3);
    expect(normalizeIncidentFetchLimit(Number.NaN)).toBe(50);
    expect(normalizeIncidentFetchLimit(Number.POSITIVE_INFINITY)).toBe(50);
  });
});

describe("Firestore incident mapping", () => {
  it("withholds coordinates without explicit provenance and maps legacy status wording", () => {
    const m = mapFirestoreIncident({ id: "a", location: new GeoPoint(17.38, 78.48), status: "on scene", severity: "HIGH" });
    expect(m.locationVerified).toBe(false);
    expect(Number.isNaN(m.location.lat)).toBe(true);
    expect(Number.isNaN(m.location.lng)).toBe(true);
    expect(m.location.street).toBe("Location unverified");
    expect(m.status).toBe("arrived");
    expect(m.statusVerified).toBe(true);
    expect(m.severity).toBe("high");
  });
  it("retains a compatibility fallback but marks unknown severity as unverified", () => {
    const mapped = mapFirestoreIncident({ id: "b", severity: "extreme" });
    expect(mapped.severity).toBe("medium");
    expect(mapped.severityVerified).toBe(false);
  });
  it("marks recognized source severity as verified", () => {
    const mapped = mapFirestoreIncident({ id: "c", severity: "critical" });
    expect(mapped.severity).toBe("critical");
    expect(mapped.severityVerified).toBe(true);
  });
  it("marks missing and unknown lifecycle statuses as unverified", () => {
    const missing = mapFirestoreIncident({ id: "missing-status" });
    const unknown = mapFirestoreIncident({ id: "unknown-status", status: "awaiting_supervisor" });
    const known = mapFirestoreIncident({ id: "known-status", status: "dispatch_ready" });
    const contained = mapFirestoreIncident({ id: "contained-status", status: "contained" });
    expect(missing.status).toBe("unverified");
    expect(missing.statusVerified).toBe(false);
    expect(unknown.status).toBe("unverified");
    expect(unknown.statusVerified).toBe(false);
    expect(known.status).toBe("dispatch_ready");
    expect(known.statusVerified).toBe(true);
    expect(contained.status).toBe("unverified");
    expect(contained.statusVerified).toBe(false);
  });
  it("does not fabricate missing coordinates, false-alarm scores, or spread predictions", () => {
    const mapped = mapFirestoreIncident({ id: "missing-data", status: "unverified" });
    expect(mapped.locationVerified).toBe(false);
    expect(Number.isNaN(mapped.location.lat)).toBe(true);
    expect(Number.isNaN(mapped.location.lng)).toBe(true);
    expect(mapped.falseAlarmScore).toBeNull();
    expect(mapped.spreadPrediction).toBe("unknown");
  });
  it("does not convert missing or partial injury/death counts into zero impact", () => {
    const missing = mapFirestoreIncident({ id: "missing-impact" });
    const partial = mapFirestoreIncident({ id: "partial-impact", injuries: 2 });
    const complete = mapFirestoreIncident({ id: "complete-impact", injuries: 2, deaths: 1 });
    expect(missing.humansDetected).toBeNull();
    expect(partial.humansDetected).toBeNull();
    expect(complete.humansDetected).toBe(3);
    expect(missing.aiRecommendation).toContain("Injuries: not reported, deaths: not reported");
    expect(partial.aiRecommendation).toContain("Injuries: 2, deaths: not reported");
  });
});

describe("vehicle telemetry validation", () => {
  it("accepts valid coordinates and bounded optional speed", () => {
    expect(isValidVehicleFix({ lat: 17.38, lng: 78.48, speedKmh: 42 })).toBe(true);
    expect(isValidVehicleFix({ lat: -90, lng: 180 })).toBe(true);
  });
  it("rejects non-finite, out-of-range and placeholder coordinates", () => {
    expect(isValidVehicleFix({ lat: Number.NaN, lng: 1 })).toBe(false);
    expect(isValidVehicleFix({ lat: 91, lng: 1 })).toBe(false);
    expect(isValidVehicleFix({ lat: 0, lng: 0 })).toBe(false);
  });
  it("rejects impossible speed values", () => {
    expect(isValidVehicleFix({ lat: 1, lng: 1, speedKmh: -1 })).toBe(false);
    expect(isValidVehicleFix({ lat: 1, lng: 1, speedKmh: 251 })).toBe(false);
  });
  it("does not map invalid stored coordinates or speeds as live telemetry", () => {
    const mapped = mapVehicle("V-1", { latitude: 200, longitude: 10, speedKmh: 400 });
    expect(mapped.location).toBeNull();
    expect(mapped.speedKmh).toBeNull();
  });
});

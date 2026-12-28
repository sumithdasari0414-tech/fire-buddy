import { describe, it, expect, vi } from "vitest";

vi.mock("@/integrations/firebase/client", () => ({ db: {}, isFirebaseConfigured: false }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/integrations/firebase/edgeFunctions", () => ({ invokeFirebaseFunction: vi.fn() }));

import { GeoPoint } from "firebase/firestore";
import { nextStatus, setIncidentStatus } from "@/integrations/firebase/lifecycle";
import { severityFromFrp } from "@/integrations/firebase/firms";
import { mapFirestoreIncident } from "@/integrations/firebase/incidents";
import { asLifecycle } from "@/integrations/firebase/vehicles";

describe("incident lifecycle", () => {
  it("requires dispatcher approval (dispatch_ready) before dispatched", () => {
    expect(nextStatus("verified")).toBe("dispatch_ready");
    expect(nextStatus("dispatch_ready")).toBe("dispatched");
  });
  it("ends at resolved", () => {
    expect(nextStatus("resolved")).toBeNull();
  });
  it("falls back to unverified for unknown statuses", () => {
    expect(asLifecycle("bogus")).toBe("unverified");
  });
  it("refuses to write when Firebase is not configured", async () => {
    await expect(setIncidentStatus("x", "acknowledged")).rejects.toThrow("Firebase is not configured");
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

describe("Firestore incident mapping", () => {
  it("keeps real coordinates and maps legacy status wording", () => {
    const m = mapFirestoreIncident({ id: "a", location: new GeoPoint(17.38, 78.48), status: "on scene", severity: "HIGH" });
    expect(m.location).toMatchObject({ lat: 17.38, lng: 78.48 });
    expect(m.status).toBe("arrived");
    expect(m.severity).toBe("high");
  });
  it("defaults unknown severity to medium", () => {
    expect(mapFirestoreIncident({ id: "b", severity: "extreme" }).severity).toBe("medium");
  });
});


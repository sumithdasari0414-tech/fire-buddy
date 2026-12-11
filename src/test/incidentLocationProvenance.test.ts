import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/firebase/client", () => ({
  db: {},
  isFirebaseConfigured: true,
}));

vi.mock("firebase/firestore", async (importOriginal) => {
  const actual = await importOriginal<typeof import("firebase/firestore")>();
  return { ...actual };
});

import { GeoPoint } from "firebase/firestore";
import { mapFirestoreIncident } from "@/integrations/firebase/incidents";

const point = (latitude: number, longitude: number) => {
  const value = Object.create(GeoPoint.prototype) as GeoPoint;
  Object.defineProperties(value, {
    latitude: { value, configurable: true },
    longitude: { value: longitude, configurable: true },
  });
  Object.defineProperty(value, "latitude", { value: latitude, configurable: true });
  return value;
};
const base = {
  location: point(17.385, 78.4867),
  "location name": "Synthetic Street",
  city: "Synthetic City",
  severity: "high",
  status: "active",
  description: "Synthetic test incident",
};

describe("incident location provenance mapping", () => {
  it("withholds coordinates and street details unless provenance is explicitly verified", () => {
    const incident = mapFirestoreIncident({ id: "synthetic-1", ...base });
    expect(incident.locationVerified).toBe(false);
    expect(Number.isNaN(incident.location.lat)).toBe(true);
    expect(Number.isNaN(incident.location.lng)).toBe(true);
    expect(incident.location.street).toBe("Location unverified");
  });

  it("accepts the spaced verified flag with valid GeoPoint coordinates", () => {
    const incident = mapFirestoreIncident({
      id: "synthetic-2",
      ...base,
      "location verified": true,
    });
    expect(incident.locationVerified).toBe(true);
    expect(incident.location).toMatchObject({
      lat: 17.385,
      lng: 78.4867,
      street: "Synthetic Street",
    });
  });

  it("accepts the camelCase verified flag", () => {
    const incident = mapFirestoreIncident({
      id: "synthetic-3",
      ...base,
      locationVerified: true,
    });
    expect(incident.locationVerified).toBe(true);
  });

  it("rejects invalid coordinates even when the verification flag is true", () => {
    for (const [latitude, longitude] of [[91, 10], [10, 181], [0, 0], [Number.NaN, 20]]) {
      const incident = mapFirestoreIncident({
        id: "synthetic-invalid",
        ...base,
        location: point(latitude, longitude),
        locationVerified: true,
      });
      expect(incident.locationVerified).toBe(false);
      expect(incident.location.street).toBe("Location unverified");
    }
  });

  it("does not treat a false verification flag as verified", () => {
    const incident = mapFirestoreIncident({
      id: "synthetic-4",
      ...base,
      locationVerified: false,
      "location verified": false,
    });
    expect(incident.locationVerified).toBe(false);
  });
});

import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/firebase/client", () => ({
  db: {},
  firebaseApp: {},
  isFirebaseConfigured: true,
}));

vi.mock("firebase/firestore", () => {
  class GeoPoint {
    constructor(public latitude: number, public longitude: number) {}
  }
  class Timestamp {
    constructor(private value: Date) {}
    static fromDate(value: Date) { return new Timestamp(value); }
    toDate() { return this.value; }
  }
  return { GeoPoint, Timestamp };
});

import { GeoPoint, Timestamp } from "firebase/firestore";
import { mapDispatch } from "@/integrations/firebase/dispatches";
import {
  mapFirestoreIncident,
  normalizeIncidentFetchLimit,
  type FirestoreIncident,
} from "@/integrations/firebase/incidents";

describe("Firestore read-model contract", () => {
  it("normalizes incident read limits to finite integers from 1 through 100", () => {
    expect(normalizeIncidentFetchLimit(Number.NaN)).toBe(50);
    expect(normalizeIncidentFetchLimit(Number.POSITIVE_INFINITY)).toBe(50);
    expect(normalizeIncidentFetchLimit(-4)).toBe(1);
    expect(normalizeIncidentFetchLimit(0)).toBe(1);
    expect(normalizeIncidentFetchLimit(5.8)).toBe(5);
    expect(normalizeIncidentFetchLimit(500)).toBe(100);
  });

  it("maps a verified incident location and preserves valid source fields", () => {
    const incident = mapFirestoreIncident({
      id: "synthetic-incident-01",
      location: new GeoPoint(17.385, 78.4867),
      locationVerified: true,
      severity: "critical",
      status: "responding",
      title: "Synthetic test incident",
      "incident date": Timestamp.fromDate(new Date("2026-01-02T03:04:05.000Z")),
      injuries: 2,
      deaths: 1,
      "false alarm score": 42,
      "spread prediction": "rapid",
    } as unknown as FirestoreIncident);

    expect(incident.locationVerified).toBe(true);
    expect(incident.location).toEqual({
      lat: 17.385,
      lng: 78.4867,
      street: "Unknown location",
      city: "",
      pincode: "",
    });
    expect(incident.severity).toBe("critical");
    expect(incident.severityVerified).toBe(true);
    expect(incident.status).toBe("en_route");
    expect(incident.statusVerified).toBe(true);
    expect(incident.falseAlarmScore).toBe(42);
    expect(incident.spreadPrediction).toBe("rapid");
    expect(incident.humansDetected).toBe(3);
  });

  it("does not fabricate coordinates when the source has no GeoPoint", () => {
    const incident = mapFirestoreIncident({
      id: "synthetic-incident-02",
      severity: "unrecognized",
      status: "unrecognized",
      latitude: 17.4,
      longitude: 78.5,
      "false alarm score": 101,
      "spread prediction": "unrecognized",
    } as unknown as FirestoreIncident);

    expect(incident.locationVerified).toBe(false);
    expect(Number.isNaN(incident.location.lat)).toBe(true);
    expect(Number.isNaN(incident.location.lng)).toBe(true);
    expect(incident.severity).toBe("medium");
    expect(incident.severityVerified).toBe(false);
    expect(incident.status).toBe("unverified");
    expect(incident.statusVerified).toBe(false);
    expect(incident.falseAlarmScore).toBeNull();
    expect(incident.spreadPrediction).toBe("unknown");
  });

  it("omits incident and dispatch dates when timestamp adapters throw", () => {
    const brokenTimestamp = Timestamp.fromDate(new Date('2026-02-03T04:05:06.000Z'));
    vi.spyOn(brokenTimestamp, 'toDate').mockImplementation(() => { throw new Error('malformed timestamp'); });
    const incident = mapFirestoreIncident({
      id: 'synthetic-incident-bad-time', 'incident date': brokenTimestamp,
    } as unknown as FirestoreIncident);
    expect(incident.timestamp).toBe('—');
    expect(incident.reportedAt).toBe('Unknown');

    const dispatch = mapDispatch('synthetic-dispatch-bad-time', {
      status: 'approved', requestedAt: brokenTimestamp,
      history: [{ action: 'requested', actor: 'synthetic-operator', at: brokenTimestamp }],
    });
    expect(dispatch.requestedAt).toBeNull();
    expect(dispatch.history[0].at).toBeNull();
  });

  it("maps dispatch aliases, timestamps, location and valid history entries", () => {
    const requestedAt = new Date("2026-02-03T04:05:06.000Z");
    const dispatch = mapDispatch("synthetic-dispatch-01", {
      incidentId: "synthetic-incident-01",
      location: new GeoPoint(17.38, 78.48),
      stationId: "synthetic-station-01",
      stationName: "Synthetic station",
      status: "APPROVED",
      requestedBy: "synthetic-operator",
      requestedAt: Timestamp.fromDate(requestedAt),
      history: [
        { action: "requested", actor: "synthetic-operator", at: Timestamp.fromDate(requestedAt) },
        null,
        "invalid",
      ],
    });

    expect(dispatch.id).toBe("synthetic-dispatch-01");
    expect(dispatch.incidentId).toBe("synthetic-incident-01");
    expect(dispatch.incidentLocation).toEqual({ lat: 17.38, lng: 78.48 });
    expect(dispatch.status).toBe("approved");
    expect(dispatch.statusVerified).toBe(true);
    expect(dispatch.referencesVerified).toBe(true);
    expect(dispatch.requestedAt).toEqual(requestedAt);
    expect(dispatch.history).toHaveLength(1);
    expect(dispatch.history[0].action).toBe("requested");
    expect(dispatch.history[0].at).toEqual(requestedAt);
  });

  it("marks unknown and missing dispatch statuses as unverified, not actionable pending requests", () => {
    const unknown = mapDispatch("synthetic-dispatch-02", {
      status: "sent_to_service", incidentId: "incident-1", stationId: "station-1",
    });
    const missing = mapDispatch("synthetic-dispatch-03", {
      incidentId: "incident-1", stationId: "station-1",
    });
    expect(unknown.status).toBe("pending_approval");
    expect(unknown.statusVerified).toBe(false);
    expect(missing.statusVerified).toBe(false);
    expect(unknown.referencesVerified).toBe(true);
    expect(missing.referencesVerified).toBe(true);
  });

  it("does not mark incomplete dispatch ownership references as verified", () => {
    const dispatch = mapDispatch("synthetic-dispatch-04", { status: "approved", incidentId: " ", stationId: null });
    expect(dispatch.referencesVerified).toBe(false);
    expect(dispatch.incidentId).toBe("");
    expect(dispatch.stationId).toBe("");
  });

  it("rejects invalid or placeholder dispatch coordinates", () => {
    expect(mapDispatch("synthetic-dispatch-05", { location: new GeoPoint(0, 0) }).incidentLocation).toBeNull();
    expect(mapDispatch("synthetic-dispatch-06", { location: new GeoPoint(95, 200) }).incidentLocation).toBeNull();
  });

  it("does not infer a dispatch location when the source location is absent", () => {
    expect(mapDispatch("synthetic-dispatch-03", {}).incidentLocation).toBeNull();
  });
});

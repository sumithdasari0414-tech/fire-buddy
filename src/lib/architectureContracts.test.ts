import { describe, expect, it } from "vitest";
import { authorizeTrustedRequest } from "./securityArchitecture";
import { transitionIncident } from "./incidentLifecycle";
import { validateDispatchMutation } from "./dispatchConsistency";
import { isDataFresh, isRetryableFailure, retryDelayMs } from "./reliabilityArchitecture";

const context = {
  uid: "staff-1", sessionValid: true, appCheckValid: true, membershipActive: true,
  role: "dispatcher" as const, organisationId: "org-1", stationIds: ["station-1"],
};

describe("trusted security policy", () => {
  it("allows only role-permitted requests inside the verified organisation and station", () => {
    expect(authorizeTrustedRequest(context, "dispatch:manage", { organisationId: "org-1", stationId: "station-1" })).toEqual({ allowed: true });
    expect(authorizeTrustedRequest(context, "staff:manage", { organisationId: "org-1" })).toEqual({ allowed: false, reason: "role-forbidden" });
    expect(authorizeTrustedRequest(context, "dispatch:manage", { organisationId: "org-2" })).toEqual({ allowed: false, reason: "organisation-mismatch" });
    expect(authorizeTrustedRequest(context, "dispatch:manage", { organisationId: "org-1", stationId: "station-2" })).toEqual({ allowed: false, reason: "station-scope-mismatch" });
  });
  it("fails closed for invalid session, App Check and inactive membership", () => {
    expect(authorizeTrustedRequest({ ...context, sessionValid: false }, "incident:read", { organisationId: "org-1" })).toEqual({ allowed: false, reason: "invalid-session" });
    expect(authorizeTrustedRequest({ ...context, appCheckValid: false }, "incident:read", { organisationId: "org-1" })).toEqual({ allowed: false, reason: "app-check-failed" });
    expect(authorizeTrustedRequest({ ...context, membershipActive: false }, "incident:read", { organisationId: "org-1" })).toEqual({ allowed: false, reason: "membership-inactive" });
  });
});

describe("incident lifecycle policy", () => {
  const incident = {
    id: "inc-1", organisationId: "org-1", stationId: "station-1",
    status: "reported" as const, severity: "unverified" as const,
    provenance: "verified-backend" as const, version: 3,
  };
  it("creates a versioned state transition and matching event", () => {
    const result = transitionIncident(incident, {
      nextStatus: "verified", actorUid: "staff-1", expectedVersion: 3,
      eventId: "event-1", occurredAt: "2026-12-14T12:00:00.000Z", reason: "Verified by authorised review",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.next.version).toBe(4);
      expect(result.event.resultingVersion).toBe(4);
      expect(result.event.fromStatus).toBe("reported");
    }
  });
  it("rejects stale versions, short reasons and unavailable data", () => {
    const base = { nextStatus: "verified" as const, actorUid: "staff-1", expectedVersion: 3, eventId: "event-2", occurredAt: "2026-12-14T12:00:00.000Z", reason: "Verified after review" };
    expect(transitionIncident(incident, { ...base, expectedVersion: 2 })).toEqual({ ok: false, reason: "invalid-version" });
    expect(transitionIncident(incident, { ...base, reason: "no" })).toEqual({ ok: false, reason: "missing-reason" });
    expect(transitionIncident({ ...incident, provenance: "unavailable-or-stale" }, base)).toEqual({ ok: false, reason: "untrusted-provenance" });
  });
});

describe("dispatch consistency policy", () => {
  const dispatch = { id: "d-1", incidentId: "inc-1", incidentVersion: 4, dispatchVersion: 2, state: "pending-approval" as const };
  const incident = { version: 4, status: "verified" as const };
  it("checks versions and allows approval with idempotency key", () => {
    expect(validateDispatchMutation(dispatch, {
      action: "approve", expectedIncidentVersion: 4, expectedDispatchVersion: 2,
      idempotencyKey: "request-key-00000001",
    }, incident)).toEqual({ ok: true, nextState: "approved", idempotencyKey: "request-key-00000001" });
  });
  it("rejects stale versions and invalid idempotency keys", () => {
    expect(validateDispatchMutation(dispatch, {
      action: "approve", expectedIncidentVersion: 3, expectedDispatchVersion: 2,
      idempotencyKey: "request-key-00000001",
    }, incident)).toEqual({ ok: false, reason: "stale-incident-version" });
    expect(validateDispatchMutation(dispatch, {
      action: "approve", expectedIncidentVersion: 4, expectedDispatchVersion: 2,
      idempotencyKey: "short",
    }, incident)).toEqual({ ok: false, reason: "invalid-idempotency-key" });
  });
});

describe("reliability and provenance policy", () => {
  it("distinguishes retryable errors and bounds exponential retry delays", () => {
    expect(isRetryableFailure("DEPENDENCY_UNAVAILABLE")).toBe(true);
    expect(isRetryableFailure("AUTHORIZATION")).toBe(false);
    expect(retryDelayMs(3)).toBe(2000);
    expect(retryDelayMs(30)).toBe(8000);
  });
  it("never treats stale or unavailable data as fresh", () => {
    expect(isDataFresh({ provenance: "verified-backend", observedAt: "2026-12-14T11:59:00.000Z" }, Date.parse("2026-12-14T12:00:00.000Z"))).toBe(true);
    expect(isDataFresh({ provenance: "unavailable-or-stale", observedAt: "2026-12-14T11:59:00.000Z" }, Date.parse("2026-12-14T12:00:00.000Z"))).toBe(false);
  });
});

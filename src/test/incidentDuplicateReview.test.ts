import { describe, expect, it } from "vitest";
import { detectDuplicateCandidate, reviewDuplicateCandidate, DUPLICATE_REVIEW_CAPABILITIES, type DuplicateIncidentSignal } from "../lib/incidentDuplicateReview";
const signal = (overrides: Partial<DuplicateIncidentSignal> = {}): DuplicateIncidentSignal => ({
  incidentId: "incident-1", organisationId: "org-1", stationId: "station-1",
  category: "smoke", occurredAt: "2026-12-14T10:00:00.000Z", provenance: "verified-backend", ...overrides,
});
describe("duplicate incident candidate review", () => {
  it("creates a candidate for same-scope, same-category reports in the review window", () => {
    const result = detectDuplicateCandidate(signal(), signal({ incidentId: "incident-2", occurredAt: "2026-12-14T10:10:00.000Z" }));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.candidate).toMatchObject({ status: "pending-review", automaticAction: "none", firstIncidentId: "incident-1", secondIncidentId: "incident-2" });
  });
  it("does not create a candidate for different categories or reports outside the window", () => {
    expect(detectDuplicateCandidate(signal(), signal({ incidentId: "incident-2", category: "gas leak" }))).toEqual({ ok: true, candidate: null });
    expect(detectDuplicateCandidate(signal(), signal({ incidentId: "incident-2", occurredAt: "2026-12-14T11:00:00.000Z" }))).toEqual({ ok: true, candidate: null });
  });
  it("rejects cross-organisation, cross-station and stale-source comparisons", () => {
    expect(detectDuplicateCandidate(signal(), signal({ incidentId: "incident-2", organisationId: "org-2" }))).toEqual({ ok: false, reason: "cross-scope" });
    expect(detectDuplicateCandidate(signal(), signal({ incidentId: "incident-2", stationId: "station-2" }))).toEqual({ ok: false, reason: "cross-scope" });
    expect(detectDuplicateCandidate(signal(), signal({ incidentId: "incident-2", provenance: "unavailable-or-stale" }))).toEqual({ ok: false, reason: "untrusted-provenance" });
  });
  it("requires a dispatcher or admin to record a reasoned human decision", () => {
    const result = detectDuplicateCandidate(signal(), signal({ incidentId: "incident-2" }));
    if (!result.ok || !result.candidate) throw new Error("expected candidate");
    expect(reviewDuplicateCandidate(result.candidate, { reviewerUid: "viewer-1", reviewerRole: "viewer", decision: "confirmed-duplicate", reason: "Reviewed both reports", reviewedAt: "2026-12-14T10:20:00.000Z" })).toEqual({ ok: false, reason: "permission-denied" });
    expect(reviewDuplicateCandidate(result.candidate, { reviewerUid: "dispatcher-1", reviewerRole: "dispatcher", decision: "distinct-incidents", reason: "Different source observations", reviewedAt: "2026-12-14T10:20:00.000Z" })).toMatchObject({ ok: true, review: { decision: "distinct-incidents" } });
  });
  it("does not merge, close, suppress or dispatch either incident", () => {
    expect(DUPLICATE_REVIEW_CAPABILITIES).toEqual({ automaticMerge: false, automaticClosure: false, automaticSuppression: false, automaticDispatch: false, incidentMutation: false, requiresHumanReview: true });
  });
});

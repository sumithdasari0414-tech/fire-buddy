/**
 * Conservative duplicate-incident candidate and human-review policy.
 * This module never merges, closes, suppresses or dispatches an incident.
 */
export type DuplicateReviewStatus = "pending-review" | "confirmed-duplicate" | "distinct-incidents" | "deferred";
export type DuplicateReviewerRole = "viewer" | "responder" | "dispatcher" | "admin";
export interface DuplicateIncidentSignal {
  readonly incidentId: string; readonly organisationId: string; readonly stationId: string;
  readonly category: string; readonly occurredAt: string;
  readonly provenance: "synthetic-demo" | "external-provider" | "verified-backend" | "unavailable-or-stale";
}
export interface DuplicateCandidate {
  readonly candidateId: string; readonly firstIncidentId: string; readonly secondIncidentId: string;
  readonly organisationId: string; readonly stationId: string; readonly category: string;
  readonly timeDifferenceMinutes: number; readonly reasons: readonly string[];
  readonly status: "pending-review"; readonly automaticAction: "none";
}
export interface DuplicateReview {
  readonly candidateId: string; readonly reviewerUid: string; readonly reviewerRole: DuplicateReviewerRole;
  readonly decision: Exclude<DuplicateReviewStatus, "pending-review">;
  readonly reason: string; readonly reviewedAt: string;
}
export type DuplicateCandidateResult =
  | { readonly ok: true; readonly candidate: DuplicateCandidate | null }
  | { readonly ok: false; readonly reason: "invalid-input" | "untrusted-provenance" | "cross-scope" };
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const VALID_CATEGORY = /^[a-z0-9][a-z0-9 _-]{0,63}$/;

export function detectDuplicateCandidate(first: DuplicateIncidentSignal, second: DuplicateIncidentSignal, windowMinutes = 15): DuplicateCandidateResult {
  if (!first || !second || !SAFE_ID.test(first.incidentId) || !SAFE_ID.test(second.incidentId) ||
      first.incidentId === second.incidentId || !SAFE_ID.test(first.organisationId) ||
      !SAFE_ID.test(second.organisationId) || !SAFE_ID.test(first.stationId) ||
      !SAFE_ID.test(second.stationId) || !VALID_CATEGORY.test(first.category.trim().toLowerCase()) ||
      !VALID_CATEGORY.test(second.category.trim().toLowerCase()) ||
      !Number.isFinite(windowMinutes) || windowMinutes < 1 || windowMinutes > 60) {
    return { ok: false, reason: "invalid-input" };
  }
  if (first.provenance === "unavailable-or-stale" || second.provenance === "unavailable-or-stale") {
    return { ok: false, reason: "untrusted-provenance" };
  }
  if (first.organisationId !== second.organisationId || first.stationId !== second.stationId) {
    return { ok: false, reason: "cross-scope" };
  }
  const firstTime = Date.parse(first.occurredAt), secondTime = Date.parse(second.occurredAt);
  if (!Number.isFinite(firstTime) || !Number.isFinite(secondTime)) return { ok: false, reason: "invalid-input" };
  if (first.category.trim().toLowerCase() !== second.category.trim().toLowerCase()) return { ok: true, candidate: null };
  const difference = Math.abs(firstTime - secondTime) / 60000;
  if (difference > windowMinutes) return { ok: true, candidate: null };
  const ids = [first.incidentId, second.incidentId].sort();
  return { ok: true, candidate: {
    candidateId: `dup:${ids[0]}:${ids[1]}`, firstIncidentId: ids[0], secondIncidentId: ids[1],
    organisationId: first.organisationId, stationId: first.stationId,
    category: first.category.trim().toLowerCase(),
    timeDifferenceMinutes: Math.round(difference * 100) / 100,
    reasons: ["same organisation", "same station", "same reported category", "reported within configured review window"],
    status: "pending-review", automaticAction: "none",
  }};
}
export type DuplicateReviewResult =
  | { readonly ok: true; readonly review: DuplicateReview }
  | { readonly ok: false; readonly reason: "invalid-review" | "permission-denied" | "already-reviewed" };
export function reviewDuplicateCandidate(candidate: DuplicateCandidate, input: {
  reviewerUid: string; reviewerRole: DuplicateReviewerRole;
  decision: Exclude<DuplicateReviewStatus, "pending-review">; reason: string; reviewedAt: string;
}): DuplicateReviewResult {
  if (candidate.status !== "pending-review") return { ok: false, reason: "already-reviewed" };
  if (!SAFE_ID.test(input.reviewerUid) || input.reason.trim().length < 8 || input.reason.length > 500 ||
      !Number.isFinite(Date.parse(input.reviewedAt)) ||
      !["confirmed-duplicate", "distinct-incidents", "deferred"].includes(input.decision)) {
    return { ok: false, reason: "invalid-review" };
  }
  if (!["dispatcher", "admin"].includes(input.reviewerRole)) return { ok: false, reason: "permission-denied" };
  return { ok: true, review: {
    candidateId: candidate.candidateId, reviewerUid: input.reviewerUid, reviewerRole: input.reviewerRole,
    decision: input.decision, reason: input.reason.trim(), reviewedAt: input.reviewedAt,
  }};
}
/** A human decision is recorded separately; it never mutates either incident. */
export const DUPLICATE_REVIEW_CAPABILITIES = Object.freeze({
  automaticMerge: false, automaticClosure: false, automaticSuppression: false,
  automaticDispatch: false, incidentMutation: false, requiresHumanReview: true,
});

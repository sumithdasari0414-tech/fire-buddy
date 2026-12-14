/**
 * Phase D: local/domain workflow only. No persistence, messaging, or dispatch.
 */
export type PreventionCaseStatus = "open" | "acknowledged" | "in-review" | "resolved" | "dismissed";
export interface PreventionCase {
  id: string;
  buildingId: string;
  assessmentId: string;
  status: PreventionCaseStatus;
  assignedRole: "building-safety-manager" | "qualified-maintenance";
  createdAt: string;
  updatedAt: string;
  resolutionNote?: string;
}
export type PreventionTransition =
  | { ok: true; value: PreventionCase }
  | { ok: false; reason: "invalid-transition" | "missing-resolution-note" | "invalid-actor" };

const transitions: Record<PreventionCaseStatus, readonly PreventionCaseStatus[]> = {
  open: ["acknowledged", "dismissed"],
  acknowledged: ["in-review", "dismissed"],
  "in-review": ["resolved", "acknowledged"],
  resolved: [],
  dismissed: [],
};

export function transitionPreventionCase(
  current: PreventionCase,
  next: PreventionCaseStatus,
  actorRole: PreventionCase["assignedRole"],
  now = new Date().toISOString(),
  resolutionNote?: string,
): PreventionTransition {
  if (actorRole !== current.assignedRole) return { ok: false, reason: "invalid-actor" };
  if (!transitions[current.status].includes(next)) return { ok: false, reason: "invalid-transition" };
  if (next === "resolved" && (!resolutionNote || resolutionNote.trim().length < 8)) {
    return { ok: false, reason: "missing-resolution-note" };
  }
  return {
    ok: true,
    value: {
      ...current,
      status: next,
      updatedAt: now,
      ...(next === "resolved" ? { resolutionNote: resolutionNote?.trim() } : {}),
    },
  };
}

/** This workflow cannot issue emergency alerts, calls, evacuation orders, or dispatch. */
export const PREVENTION_WORKFLOW_CAPABILITIES = Object.freeze({
  persistsData: false,
  sendsNotifications: false,
  triggersEmergencyActions: false,
});

import { describe, expect, it } from "vitest";
import { PREVENTION_WORKFLOW_CAPABILITIES, transitionPreventionCase, type PreventionCase } from "./preventionCaseWorkflow";

const sample: PreventionCase = {
  id: "case-1", buildingId: "building-1", assessmentId: "assessment-1",
  status: "open", assignedRole: "building-safety-manager",
  createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("prevention case workflow", () => {
  it("allows the assigned role to acknowledge a case", () => {
    const result = transitionPreventionCase(sample, "acknowledged", "building-safety-manager");
    expect(result.ok).toBe(true);
  });
  it("rejects a different role", () => {
    expect(transitionPreventionCase(sample, "acknowledged", "qualified-maintenance")).toEqual({ ok: false, reason: "invalid-actor" });
  });
  it("requires a resolution note", () => {
    const inReview = { ...sample, status: "in-review" as const };
    expect(transitionPreventionCase(inReview, "resolved", "building-safety-manager")).toEqual({ ok: false, reason: "missing-resolution-note" });
  });
  it("does not allow reopening a resolved case", () => {
    const resolved = { ...sample, status: "resolved" as const };
    expect(transitionPreventionCase(resolved, "open", "building-safety-manager").ok).toBe(false);
  });
  it("has no persistence or external/emergency capabilities", () => {
    expect(PREVENTION_WORKFLOW_CAPABILITIES).toEqual({ persistsData: false, sendsNotifications: false, triggersEmergencyActions: false });
  });
});

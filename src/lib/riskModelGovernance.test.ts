import { describe, expect, it } from "vitest";
import { evaluateModelReleaseGate, mayTriggerEmergencyAction, type ModelValidationEvidence } from "./riskModelGovernance";

const complete: ModelValidationEvidence = {
  modelId: "model-a", modelVersion: "1.0", targetDefinition: "expert-reviewed hazard label",
  predictionHorizon: "review window", datasetReference: "dataset-ref",
  expertLabelingApproved: true, temporalHoldoutComplete: true, geographicHoldoutComplete: true,
  calibrationReviewed: true, falseNegativeAnalysisComplete: true, subgroupAnalysisComplete: true,
  driftPlanApproved: true, independentReviewer: "reviewer-role",
  reviewedAt: "2026-01-01T00:00:00.000Z", approvalExpiresAt: "2027-01-01T00:00:00.000Z",
};

describe("risk model governance", () => {
  it("fails closed when evidence is absent or incomplete", () => {
    expect(evaluateModelReleaseGate(null).enabled).toBe(false);
    expect(evaluateModelReleaseGate({ ...complete, calibrationReviewed: false }).enabled).toBe(false);
  });
  it("rejects expired or future review evidence", () => {
    expect(evaluateModelReleaseGate(complete, Date.parse("2028-01-01T00:00:00.000Z")).enabled).toBe(false);
    expect(evaluateModelReleaseGate({ ...complete, reviewedAt: "2028-01-01T00:00:00.000Z" }, Date.parse("2027-01-01T00:00:00.000Z")).enabled).toBe(false);
  });
  it("only opens when all required review evidence is present and current", () => {
    expect(evaluateModelReleaseGate(complete, Date.parse("2026-06-01T00:00:00.000Z"))).toEqual({ enabled: true, modelId: "model-a", modelVersion: "1.0" });
  });
  it("never permits emergency action from a risk band", () => {
    expect(mayTriggerEmergencyAction("urgent-inspection")).toBe(false);
  });
});

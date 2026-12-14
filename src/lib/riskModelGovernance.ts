/**
 * Phase C governance contract. This is a gate, not a trained or validated model.
 * Numerical fire probabilities remain prohibited until independent validation.
 */
export interface ModelValidationEvidence {
  modelId: string;
  modelVersion: string;
  targetDefinition: string;
  predictionHorizon: string;
  datasetReference: string;
  expertLabelingApproved: boolean;
  temporalHoldoutComplete: boolean;
  geographicHoldoutComplete: boolean;
  calibrationReviewed: boolean;
  falseNegativeAnalysisComplete: boolean;
  subgroupAnalysisComplete: boolean;
  driftPlanApproved: boolean;
  independentReviewer: string | null;
  reviewedAt: string | null;
  approvalExpiresAt: string | null;
}

export type ModelGateResult =
  | { enabled: true; modelId: string; modelVersion: string }
  | { enabled: false; reason: string };

export function evaluateModelReleaseGate(
  evidence: ModelValidationEvidence | null,
  now = Date.now(),
): ModelGateResult {
  if (!evidence) return { enabled: false, reason: "No validation evidence supplied." };
  const requiredText = [evidence.modelId, evidence.modelVersion, evidence.targetDefinition,
    evidence.predictionHorizon, evidence.datasetReference, evidence.independentReviewer];
  if (requiredText.some((value) => typeof value !== "string" || value.trim().length === 0)) {
    return { enabled: false, reason: "Model identity, target, dataset, and independent reviewer must be documented." };
  }
  if (![evidence.reviewedAt, evidence.approvalExpiresAt].every(
    (value) => typeof value === "string" && Number.isFinite(Date.parse(value)),
  )) return { enabled: false, reason: "Review and expiry timestamps are required." };
  if (Date.parse(evidence.reviewedAt as string) > now ||
      Date.parse(evidence.approvalExpiresAt as string) <= now) {
    return { enabled: false, reason: "Validation approval is not currently valid." };
  }
  const checks = [
    evidence.expertLabelingApproved, evidence.temporalHoldoutComplete,
    evidence.geographicHoldoutComplete, evidence.calibrationReviewed,
    evidence.falseNegativeAnalysisComplete, evidence.subgroupAnalysisComplete,
    evidence.driftPlanApproved,
  ];
  if (checks.some((check) => check !== true)) {
    return { enabled: false, reason: "Independent validation acceptance criteria are incomplete." };
  }
  return { enabled: true, modelId: evidence.modelId, modelVersion: evidence.modelVersion };
}

/** Risk bands are review prioritization only; they are never emergency signals. */
export function mayTriggerEmergencyAction(_band: string): false {
  return false;
}

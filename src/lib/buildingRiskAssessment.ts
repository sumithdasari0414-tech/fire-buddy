export type DataQuality = "verified" | "owner-reported" | "estimated" | "unknown";
export type RiskBand = "unknown" | "routine" | "attention" | "urgent-inspection";

export interface BuildingRiskInput {
  buildingName: string;
  temperatureC: number | null;
  humidityPct: number | null;
  occupancyRange: "low" | "moderate" | "high" | null;
  detectorStatus: "operational" | "fault" | "unknown";
  inspectionDaysOverdue: number | null;
  observedAt: string | null;
  quality: DataQuality;
  isSynthetic: true;
}

export interface RiskAssessment {
  band: RiskBand;
  factors: string[];
  dataWarnings: string[];
  nextActions: string[];
  rulesVersion: "demo-rules-1.0";
  assessedAt: string;
  isSynthetic: true;
}

const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function assessBuildingRisk(input: BuildingRiskInput, now = Date.now()): RiskAssessment {
  const dataWarnings: string[] = [];
  const factors: string[] = [];
  const nextActions: string[] = [];

  if (input.quality === "unknown") dataWarnings.push("Input provenance is unknown.");
  if (!input.observedAt || !Number.isFinite(Date.parse(input.observedAt))) {
    dataWarnings.push("Observation timestamp is missing or invalid.");
  } else if (now - Date.parse(input.observedAt) > MAX_AGE_MS || Date.parse(input.observedAt) > now + 5 * 60_000) {
    dataWarnings.push("Observation is stale or timestamp is in the future.");
  }

  const requiredMissing = input.temperatureC === null || input.humidityPct === null ||
    input.occupancyRange === null || input.detectorStatus === "unknown" ||
    input.inspectionDaysOverdue === null;
  const outOfRange = (input.temperatureC !== null && (!Number.isFinite(input.temperatureC) || input.temperatureC < -80 || input.temperatureC > 80)) ||
    (input.humidityPct !== null && (!Number.isFinite(input.humidityPct) || input.humidityPct < 0 || input.humidityPct > 100)) ||
    (input.inspectionDaysOverdue !== null && (!Number.isInteger(input.inspectionDaysOverdue) || input.inspectionDaysOverdue < 0));

  if (outOfRange) dataWarnings.push("One or more numeric inputs are outside accepted demo ranges.");
  if (requiredMissing || outOfRange || dataWarnings.length > 0) {
    return {
      band: "unknown",
      factors: [],
      dataWarnings: [...dataWarnings, ...(requiredMissing ? ["One or more required demo inputs are missing."] : [])],
      nextActions: ["Verify the source, timestamp, and completeness of building data before any review."],
      rulesVersion: "demo-rules-1.0",
      assessedAt: new Date(now).toISOString(),
      isSynthetic: true,
    };
  }

  if (input.detectorStatus === "fault") {
    factors.push("Demo record reports a fire-detection system fault.");
    nextActions.push("Have a qualified building-safety professional review the reported detector fault.");
  }
  if ((input.inspectionDaysOverdue ?? 0) > 0) {
    factors.push("A safety inspection is overdue in the demo record.");
    nextActions.push("Review the inspection record and arrange qualified maintenance if confirmed.");
  }
  if ((input.temperatureC ?? 0) >= 38) {
    factors.push("The illustrative temperature input is elevated; its indoor/outdoor context must be checked.");
    nextActions.push("Verify the temperature source and whether it represents indoor or outdoor conditions.");
  }
  if ((input.humidityPct ?? 0) < 20) {
    factors.push("The illustrative humidity input is low; this is contextual information only.");
  }
  if (input.occupancyRange === "high") {
    factors.push("The demo occupancy category is high; review whether safety arrangements are suitable.");
  }

  const seriousDeficiencyCount = [
    input.detectorStatus === "fault",
    (input.inspectionDaysOverdue ?? 0) > 30,
  ].filter(Boolean).length;

  const band: RiskBand = seriousDeficiencyCount >= 2
    ? "urgent-inspection"
    : factors.length > 0
      ? "attention"
      : "routine";

  if (factors.length === 0) nextActions.push("Continue the scheduled inspection and maintenance programme.");
  return {
    band,
    factors,
    dataWarnings,
    nextActions,
    rulesVersion: "demo-rules-1.0",
    assessedAt: new Date(now).toISOString(),
    isSynthetic: true,
  };
}

import { describe, expect, it } from "vitest";
import { assessBuildingRisk, type BuildingRiskInput } from "./buildingRiskAssessment";

const completeInput: BuildingRiskInput = {
  buildingName: "Synthetic building",
  temperatureC: 27,
  humidityPct: 45,
  occupancyRange: "moderate",
  detectorStatus: "operational",
  inspectionDaysOverdue: 0,
  observedAt: "2026-12-14T10:00:00.000Z",
  quality: "verified",
  isSynthetic: true,
};

describe("assessBuildingRisk", () => {
  it("returns routine for complete illustrative inputs without review factors", () => {
    expect(assessBuildingRisk(completeInput, Date.parse("2026-12-14T11:00:00.000Z")).band).toBe("routine");
  });

  it("returns unknown when required values are missing", () => {
    expect(assessBuildingRisk({ ...completeInput, temperatureC: null }, Date.parse("2026-12-14T11:00:00.000Z")).band).toBe("unknown");
  });

  it("returns unknown for stale observations", () => {
    const result = assessBuildingRisk(completeInput, Date.parse("2026-12-16T11:00:00.000Z"));
    expect(result.band).toBe("unknown");
    expect(result.dataWarnings.join(" ")).toContain("stale");
  });

  it("returns unknown for out-of-range measurements", () => {
    const result = assessBuildingRisk({ ...completeInput, humidityPct: 140 }, Date.parse("2026-12-14T11:00:00.000Z"));
    expect(result.band).toBe("unknown");
    expect(result.dataWarnings.join(" ")).toContain("outside accepted");
  });

  it("returns unknown for unknown provenance", () => {
    expect(assessBuildingRisk({ ...completeInput, quality: "unknown" }, Date.parse("2026-12-14T11:00:00.000Z")).band).toBe("unknown");
  });

  it("explains multiple serious demo deficiencies as urgent inspection review", () => {
    const result = assessBuildingRisk({ ...completeInput, detectorStatus: "fault", inspectionDaysOverdue: 45 }, Date.parse("2026-12-14T11:00:00.000Z"));
    expect(result.band).toBe("urgent-inspection");
    expect(result.factors.length).toBeGreaterThanOrEqual(2);
  });

  it("never returns a fire probability or a live operational action", () => {
    const result = assessBuildingRisk({ ...completeInput, detectorStatus: "fault" }, Date.parse("2026-12-14T11:00:00.000Z"));
    expect(result).not.toHaveProperty("probability");
    expect(result.nextActions.join(" ")).not.toMatch(/dispatch|evacuate|call emergency/i);
    expect(result.isSynthetic).toBe(true);
  });
});

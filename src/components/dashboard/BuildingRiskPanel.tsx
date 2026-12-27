import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Building2, ClipboardCheck, Database, ShieldCheck } from "lucide-react";
import { assessBuildingRisk, type BuildingRiskInput } from "@/lib/buildingRiskAssessment";
import { transitionPreventionCase, type PreventionCase, type PreventionCaseStatus } from "@/lib/preventionCaseWorkflow";

const DEMO_BUILDINGS: BuildingRiskInput[] = [
  {
    buildingName: "Sample Commercial Tower",
    temperatureC: 39,
    humidityPct: 34,
    occupancyRange: "high",
    detectorStatus: "fault",
    inspectionDaysOverdue: 42,
    observedAt: "2026-12-14T08:00:00.000Z",
    quality: "owner-reported",
    isSynthetic: true,
  },
  {
    buildingName: "Sample Residential Block",
    temperatureC: 29,
    humidityPct: 48,
    occupancyRange: "moderate",
    detectorStatus: "operational",
    inspectionDaysOverdue: 0,
    observedAt: "2026-12-14T08:00:00.000Z",
    quality: "estimated",
    isSynthetic: true,
  },
  {
    buildingName: "Sample Warehouse",
    temperatureC: null,
    humidityPct: 41,
    occupancyRange: "low",
    detectorStatus: "unknown",
    inspectionDaysOverdue: 12,
    observedAt: null,
    quality: "unknown",
    isSynthetic: true,
  },
];

const bandLabels = {
  unknown: "UNKNOWN — VERIFY DATA",
  routine: "ROUTINE REVIEW",
  attention: "PREVENTIVE ATTENTION",
  "urgent-inspection": "URGENT INSPECTION REVIEW",
};

const bandStyles = {
  unknown: "border-muted-foreground/30 bg-muted/30 text-muted-foreground",
  routine: "border-success/30 bg-success/10 text-success",
  attention: "border-warning/30 bg-warning/10 text-warning",
  "urgent-inspection": "border-critical/30 bg-critical/10 text-critical",
};

export function BuildingRiskPanel() {
  const [selected, setSelected] = useState(0);
  const building = DEMO_BUILDINGS[selected];
  const assessment = useMemo(() => assessBuildingRisk(building), [building]);
  const [caseStatus, setCaseStatus] = useState<PreventionCaseStatus>("open");
  const [resolutionNote, setResolutionNote] = useState("");
  const [caseMessage, setCaseMessage] = useState("");

  useEffect(() => {
    setCaseStatus("open");
    setResolutionNote("");
    setCaseMessage("");
  }, [selected]);

  const demoCase: PreventionCase = {
    id: `demo-case-${selected}`,
    buildingId: `demo-building-${selected}`,
    assessmentId: `demo-assessment-${selected}`,
    status: caseStatus,
    assignedRole: "building-safety-manager",
    createdAt: "2026-12-27T00:00:00.000Z",
    updatedAt: "2026-12-27T00:00:00.000Z",
  };

  const applyCaseTransition = (next: PreventionCaseStatus) => {
    const result = transitionPreventionCase(
      demoCase,
      next,
      "building-safety-manager",
      new Date().toISOString(),
      resolutionNote,
    );
    if (result.ok === false) {
      setCaseMessage(result.reason === "missing-resolution-note"
        ? "Add a resolution note of at least 8 characters before resolving."
        : "This demo case transition was rejected.");
      return;
    }
    setCaseStatus(result.value.status);
    setCaseMessage(`Demo case moved to ${result.value.status}.`);
  };

  return (
    <div className="h-full overflow-y-auto">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-4">
        <div>
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            <h1 className="text-lg font-bold tracking-tight">BUILDING FIRE-RISK INTELLIGENCE</h1>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Explainable preventive review prototype · rules engine demo-rules-1.0</p>
        </div>
        <span className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[10px] font-mono font-semibold text-amber-300">SYNTHETIC DATA · NOT LIVE</span>
      </header>

      <div className="space-y-4 p-4">
        <div role="note" className="flex gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <p>This prototype does not predict that a fire will occur. It demonstrates how reported building conditions can be prioritised for human review. It is not a fire alarm, safety certification, or emergency service.</p>
        </div>

        <section className="rounded-lg border border-border bg-card p-4">
          <label htmlFor="demo-building" className="mb-2 block text-xs font-mono uppercase tracking-wide text-muted-foreground">Select a synthetic building</label>
          <select id="demo-building" value={selected} onChange={(event) => setSelected(Number(event.target.value))} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
            {DEMO_BUILDINGS.map((item, index) => <option key={item.buildingName} value={index}>{item.buildingName}</option>)}
          </select>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Metric label="Temperature input" value={building.temperatureC === null ? "Unknown" : `${building.temperatureC}°C`} />
            <Metric label="Humidity input" value={building.humidityPct === null ? "Unknown" : `${building.humidityPct}%`} />
            <Metric label="Occupancy range" value={building.occupancyRange ?? "Unknown"} />
            <Metric label="Detector status" value={building.detectorStatus} />
          </div>
          <p className="mt-3 text-[10px] text-muted-foreground">All values are fabricated demonstration values. Temperature context is not verified as indoor or outdoor.</p>
        </section>

        <section className="rounded-lg border border-border bg-card p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="h-4 w-4" /> Preventive review assessment</h2>
            <span className="text-[10px] font-mono text-muted-foreground">RULES · {assessment.rulesVersion}</span>
          </div>
          <div className={`inline-flex rounded border px-3 py-2 text-xs font-bold tracking-wide ${bandStyles[assessment.band]}`}>{bandLabels[assessment.band]}</div>
          {assessment.band === "unknown" ? (
            <div className="mt-3 space-y-1 text-xs text-warning">{assessment.dataWarnings.map((warning) => <p key={warning}>• {warning}</p>)}</div>
          ) : (
            <div className="mt-4">
              <h3 className="mb-2 text-xs font-mono uppercase text-muted-foreground">Contributing factors</h3>
              {assessment.factors.length ? <ul className="space-y-1 text-sm">{assessment.factors.map((factor) => <li key={factor}>• {factor}</li>)}</ul> : <p className="text-sm text-muted-foreground">No review factors are present in this synthetic example. This does not establish that the building is safe.</p>}
            </div>
          )}
          <div className="mt-4 border-t border-border pt-3">
            <h3 className="mb-2 flex items-center gap-2 text-xs font-mono uppercase text-muted-foreground"><ClipboardCheck className="h-4 w-4" /> Suggested human review</h3>
            <ul className="space-y-1 text-sm">{assessment.nextActions.map((action) => <li key={action}>• {action}</li>)}</ul>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold"><Database className="h-4 w-4" /> Data quality and provenance</h2>
          <div className="grid gap-2 text-xs sm:grid-cols-3">
            <Metric label="Quality" value={building.quality} />
            <Metric label="Observation time" value={building.observedAt ?? "Not supplied"} />
            <Metric label="Data source" value="Synthetic fixture" />
          </div>
          {assessment.dataWarnings.length > 0 && <p className="mt-3 text-xs text-warning">{assessment.dataWarnings.join(" ")}</p>}
        </section>

        <section className="rounded-lg border border-border p-4">
          <h2 className="mb-2 text-sm font-semibold">Prevention queue</h2>
          <p className="text-xs text-muted-foreground">Human-review recommendations only. This demo queue is local to this screen: it does not persist, contact anyone, or send notifications.</p>
          <div className="mt-3 rounded-md border border-border bg-secondary/50 p-3">
            <p className="text-xs font-semibold">{building.buildingName}</p>
            <p className="mt-1 text-xs text-muted-foreground">{assessment.nextActions[0]}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="rounded border border-border px-2 py-1 text-[10px] font-mono uppercase">LOCAL DEMO · {caseStatus}</span>
              {caseStatus === "open" && (
                <button type="button" onClick={() => applyCaseTransition("acknowledged")} className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-secondary">
                  Acknowledge review
                </button>
              )}
              {caseStatus === "acknowledged" && (
                <button type="button" onClick={() => applyCaseTransition("in-review")} className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-secondary">
                  Start review
                </button>
              )}
              {caseStatus === "in-review" && (
                <div className="w-full space-y-2">
                  <label htmlFor="demo-resolution-note" className="block text-xs font-medium">Resolution note (required to close this demo case)</label>
                  <textarea id="demo-resolution-note" value={resolutionNote} onChange={(event) => setResolutionNote(event.target.value)} maxLength={500} rows={2} className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs" />
                  <button type="button" onClick={() => applyCaseTransition("resolved")} className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-secondary">
                    Resolve demo case
                  </button>
                </div>
              )}
              {caseStatus === "resolved" && <span className="text-xs text-success">Demo review completed locally.</span>}
            </div>
            {caseMessage && <p role="status" className="mt-2 text-xs text-muted-foreground">{caseMessage}</p>}
            <span className="mt-2 inline-block text-[10px] font-mono text-muted-foreground">LOCAL STATE ONLY · NOT SAVED · NO NOTIFICATION OR DISPATCH</span>
          </div>
        </section>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 rounded-md border border-border bg-secondary/40 p-3"><p className="text-[10px] uppercase text-muted-foreground">{label}</p><p className="mt-1 break-words text-sm font-semibold capitalize">{value}</p></div>;
}

// Legacy browser-side read adapter for Firestore `incidents`.
// Active Firestore rules currently deny all browser reads and writes. This
// mapper remains for controlled emulator fixtures and future server DTO work;
// it does not grant access or imply that operational data is available.
import { collection, getDocs, limit, query, Timestamp, GeoPoint } from "firebase/firestore";
import { db, isFirebaseConfigured } from "./client";
import { isValidFirebaseDocumentId } from './resourceId';
import type { Incident } from "@/data/mockData";
import { asLifecycle } from "./vehicles";

export type FirestoreIncident = { id: string } & Record<string, unknown>;

/** Bound client reads so callers cannot accidentally request an unbounded collection scan. */
export function normalizeIncidentFetchLimit(max: number): number {
  if (!Number.isFinite(max)) return 50;
  return Math.min(100, Math.max(1, Math.floor(max)));
}

export async function fetchIncidents(max = 50): Promise<FirestoreIncident[]> {
  if (!isFirebaseConfigured) throw new Error('Firebase is not configured');
  const snap = await getDocs(query(collection(db, "incidents"), limit(normalizeIncidentFetchLimit(max))));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

const SEVERITIES: Incident["severity"][] = ["low", "medium", "high", "critical"];

function asString(v: unknown, fallback = "", maxLength = 1000): string {
  if (typeof v !== 'string') return fallback;
  const normalized = [...v].filter((character) => {
    const code = character.charCodeAt(0);
    return code > 31 && code !== 127;
  }).join('').trim();
  return normalized ? normalized.slice(0, maxLength) : fallback;
}

function asOptionalPercent(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100 ? v : null;
}

function asOptionalCount(v: unknown): number | null {
  return typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : null;
}

function asOptionalAmount(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
}

function asSpreadPrediction(v: unknown): Incident["spreadPrediction"] {
  return v === "contained" || v === "slow" || v === "moderate" || v === "rapid" ? v : "unknown";
}

function asTimestamp(v: unknown): Date | null {
  let date: Date | null = null;
  if (v instanceof Timestamp) {
    try { date = v.toDate(); } catch { return null; }
  }
  else if (typeof v === "string") {
    const parsed = new Date(v);
    date = Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (!date || !Number.isFinite(date.getTime())
    || date.getTime() > Date.now() + 5 * 60 * 1000) return null;
  return date;
}

function relativeTime(date: Date | null): string {
  if (!date) return "Unknown";
  const diffMin = Math.max(0, Math.round((Date.now() - date.getTime()) / 60000));
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  const hrs = Math.round(diffMin / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  return `${Math.round(hrs / 24)} d ago`;
}

function formatTimestamp(date: Date | null): string {
  if (!date) return "—";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** Map a Firestore incident document to the app's `Incident` interface. */
export function mapFirestoreIncident(doc: FirestoreIncident): Incident {
  const rawGeo = doc["location"] instanceof GeoPoint ? (doc["location"] as GeoPoint) : null;
  const explicitlyVerified =
    doc["location verified"] === true || doc["locationVerified"] === true;
  const validGeo = rawGeo !== null
    && Number.isFinite(rawGeo.latitude)
    && rawGeo.latitude >= -90
    && rawGeo.latitude <= 90
    && Number.isFinite(rawGeo.longitude)
    && rawGeo.longitude >= -180
    && rawGeo.longitude <= 180
    && !(rawGeo.latitude === 0 && rawGeo.longitude === 0);
  const geo = explicitlyVerified && validGeo ? rawGeo : null;
  const rawSeverity = asString(doc["severity"], '', 20).toLowerCase();
  const severityVerified = SEVERITIES.includes(rawSeverity as Incident["severity"]);
  // Keep the legacy enum shape for compatibility, but consumers must honor the
  // explicit provenance flag and must not present this fallback as a verified rating.
  const severity = (severityVerified ? rawSeverity : "medium") as Incident["severity"];

  const rawStatus = asString(doc["status"], '', 40).toLowerCase().replace(/[\s-]+/g, "_");
  // Legacy / provider wording mapped onto the responder lifecycle.
  const statusAliases: Record<string, Incident["status"]> = {
    active: "unverified",
    new: "unverified",
    open: "unverified",
    responding: "en_route",
    on_scene: "arrived",
    closed: "resolved",
  };
  const knownLifecycleValues = ["unverified", "acknowledged", "verified", "dispatch_ready", "dispatched", "en_route", "arrived", "resolved"];
  const statusVerified = rawStatus.length > 0
    && (Object.prototype.hasOwnProperty.call(statusAliases, rawStatus) || knownLifecycleValues.includes(rawStatus));
  const status: Incident["status"] = statusAliases[rawStatus] ?? asLifecycle(rawStatus, "unverified");

  const incidentDate = asTimestamp(doc["incident date"]) ?? asTimestamp(doc["created at"]);
  const locationName = asString(doc["location name"], "Unknown location", 120);
  const title = asString(doc["title"], "Fire incident", 120);
  const fireType = asString(doc["fire type"], '', 60);
  const injuries = asOptionalCount(doc["injuries"]);
  const deaths = asOptionalCount(doc["deaths"]);
  const estimatedDamage = asOptionalAmount(doc["estimated damage"]);
  const impactCountsVerified = injuries !== null && deaths !== null;

  return {
    id: isValidFirebaseDocumentId(doc.id) ? doc.id : '',
    type: "fire",
    severity,
    severityVerified,
    locationVerified: geo !== null,
    location: {
      lat: geo?.latitude ?? Number.NaN,
      lng: geo?.longitude ?? Number.NaN,
      street: geo ? locationName : "Location unverified",
      city: asString(doc["city"], "", 80),
      pincode: asString(doc["pincode"], "", 10),
    },
    reportedAt: relativeTime(incidentDate),
    timestamp: formatTimestamp(incidentDate),
    status,
    statusVerified,
    description: asString(doc["description"], title, 1000),
    falseAlarmScore: asOptionalPercent(doc["false alarm score"]),
    spreadPrediction: asSpreadPrediction(doc["spread prediction"] ?? doc["spreadPrediction"]),
    affectedArea: asString(doc["affected area"], "—", 120),
    buildingType: fireType ? `${fireType.charAt(0).toUpperCase()}${fireType.slice(1)}` : "—",
    detectionSource: "manual",
    humansDetected: impactCountsVerified ? injuries + deaths : null,
    aiRecommendation: asString(
      doc["ai recommendation"],
      `Cause: ${asString(doc["cause"], "under investigation", 120)}. Injuries: ${injuries ?? "not reported"}, deaths: ${deaths ?? "not reported"}. Estimated damage: ${estimatedDamage === null ? "not reported" : `₹${estimatedDamage.toLocaleString("en-IN")}`}.`,
      1000
    ),
  };
}

/** Fetch incidents from Firestore mapped to the app's Incident shape. */
export async function fetchMappedIncidents(max = 50): Promise<Incident[]> {
  const docs = await fetchIncidents(max);
  return docs.map(mapFirestoreIncident);
}

/** Dev-only connection test: logs the result of reading `incidents` to the console. */
export async function testFirestoreConnection() {
  if (!isFirebaseConfigured) {
    console.warn("[firebase] Config placeholders not filled in — skipping connection test.");
    return;
  }
  try {
    const docs = await fetchIncidents();
    console.log(`[firebase] Connection check succeeded. Document count: ${docs.length}`);
  } catch (err) {
    const errorName = err instanceof Error ? err.name : 'UnknownError';
    console.error(`[firebase] Connection check failed [${errorName}]`);
  }
}

// Legacy browser-side read adapter for Firestore `sources`.
// Active Firestore rules currently deny all browser reads and writes. This
// mapper remains for controlled fixtures and future server DTO work; it does
// not grant access or imply that source data is available to browser clients.
import { collection, getDocs, limit, query, where, Timestamp } from "firebase/firestore";
import { db, isFirebaseConfigured } from "./client";
import { isValidFirebaseDocumentId } from './resourceId';

export interface IncidentSource {
  id: string;
  incidentId: string;
  sourceName: string;
  sourceType: string;
  sourceUrl: string;
  publicationDate: string; // formatted, or "Unknown"
  notes: string;
}

function boundedText(value: unknown, maxLength: number, fallback = ""): string {
  if (typeof value !== 'string') return fallback;
  const normalized = [...value].filter((character) => {
    const code = character.charCodeAt(0);
    return code > 31 && code !== 127;
  }).join('').trim();
  return normalized ? normalized.slice(0, maxLength) : fallback;
}

function firstField(doc: Record<string, unknown>, ...keys: string[]): unknown {
  for (const k of keys) {
    if (Object.prototype.hasOwnProperty.call(doc, k)
      && doc[k] !== undefined && doc[k] !== null) return doc[k];
  }
  return undefined;
}

function formatDate(v: unknown): string {
  let d: Date | null = null;
  if (v instanceof Timestamp) {
    try { d = v.toDate(); } catch { return "Unknown"; }
  }
  else if (typeof v === "string") {
    const parsed = new Date(v);
    d = isNaN(parsed.getTime()) ? null : parsed;
  }
  if (!d || !Number.isFinite(d.getTime())) return "Unknown";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Validate and map a raw Firestore source document, with sensible fallbacks. */
function safeSourceUrl(value: unknown): string {
  if (typeof value !== "string" || !value.trim() || value.length > 2048) return "";
  if ([...value].some((character) => {
    const code = character.charCodeAt(0);
    return code <= 32 || code === 127;
  })) return "";
  try {
    const parsed = new URL(value.trim());
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      parsed.username ||
      parsed.password
    ) return "";
    return parsed.toString();
  } catch {
    return "";
  }
}

/** Map a Firestore source document; links are restricted to absolute HTTP(S) URLs. */
export function mapSource(id: string, doc: Record<string, unknown>): IncidentSource {
  const rawType = boundedText(firstField(doc, "source type", "sourceType"), 40).toLowerCase();
  const sourceType = ['official', 'government', 'news', 'social', 'other'].includes(rawType)
    ? rawType
    : 'Unknown';
  return {
    id: isValidFirebaseDocumentId(id) ? id : '',
    incidentId: isValidFirebaseDocumentId(firstField(doc, "incident id", "incidentId"))
      ? firstField(doc, "incident id", "incidentId") as string
      : "Unknown",
    sourceName: boundedText(firstField(doc, "source name", "sourceName"), 120, "Unknown source"),
    sourceType,
    sourceUrl: safeSourceUrl(firstField(doc, "source url", "sourceUrl")),
    publicationDate: formatDate(firstField(doc, "publicationdate", "publication date", "publicationDate")),
    notes: boundedText(doc["notes"], 500, "—"),
  };
}

/** Bound source reads to a finite page. */
export function normalizeSourceFetchLimit(max: number): number {
  if (!Number.isFinite(max)) return 20;
  return Math.min(100, Math.max(1, Math.floor(max)));
}

/** Fetch sources linked to an incident. Returns [] on no matches. */
export async function fetchSourcesForIncident(incidentId: string, max = 20): Promise<IncidentSource[]> {
  if (!isFirebaseConfigured) throw new Error('Firebase is not configured');
  if (!isValidFirebaseDocumentId(incidentId)) throw new Error('A valid incident ID is required');
  const safeLimit = normalizeSourceFetchLimit(max);
  const col = collection(db, "sources");
  // Support both spaced and camelCase field conventions.
  // Treat the two supported field conventions as one read operation. If either
  // query is denied or unavailable, surface the failure instead of presenting
  // an incomplete result as "no verification sources on record".
  const [spaced, camel] = await Promise.all([
    getDocs(query(col, where("incident id", "==", incidentId), limit(safeLimit))),
    getDocs(query(col, where("incidentId", "==", incidentId), limit(safeLimit))),
  ]);
  const docs = [...spaced.docs, ...camel.docs];
  const seen = new Set<string>();
  return docs
    .filter((d) => (seen.has(d.id) ? false : (seen.add(d.id), true)))
    .map((d) => mapSource(d.id, d.data()));
}

// Verified fire stations and realtime station alerts, Firestore only.
// Stations are NOT invented here: only documents that actually exist in the
// Firestore `stations` collection are used. If the collection is empty the UI
// shows an honest empty state instead of fabricated stations.
import {
  GeoPoint,
  Timestamp,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './client';
import { assertOperationalWritesUnavailable } from './demoSafety';

export interface VerifiedStation {
  id: string;
  name: string;
  location: { lat: number; lng: number };
  address: string;
  phone: string;
  engines: number | null;
  ambulances: number | null
  status: 'operational' | 'busy' | 'offline';
  verified: boolean;
}

export interface StationAlert {
  id: string;
  incidentId: string;
  stationId: string;
  stationName: string;
  location: { lat: number; lng: number } | null;
  severity: string;
  acknowledged: boolean;
  createdAt: Date | null;
}

function pick(data: Record<string, unknown>, ...keys: string[]): unknown {
  for (const k of keys) if (data[k] !== undefined && data[k] !== null) return data[k];
  return undefined;
}

function asStatus(raw: unknown): VerifiedStation['status'] | null {
  if (typeof raw !== 'string') return null;
  const v = raw.trim().toLowerCase();
  return v === 'operational' || v === 'busy' || v === 'offline' ? v : null;
}

function asNum(raw: unknown): number | null {
  if (typeof raw !== 'number' && (typeof raw !== 'string' || raw.trim() === '')) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function validDocumentId(value: string): boolean {
  if (!value || value.length > 160 || value !== value.trim() || value.includes('/')) return false;
  return ![...value].some((character) => {
    const code = character.charCodeAt(0);
    return code <= 31 || code === 127;
  });
}

function safeDocumentId(raw: unknown): string {
  return typeof raw === 'string' && validDocumentId(raw) ? raw : '';
}

function boundedText(raw: unknown, maxLength: number, fallback = '—'): string {
  if (typeof raw !== 'string') return fallback;
  const normalized = [...raw].filter((character) => {
    const code = character.charCodeAt(0);
    return code > 31 && code !== 127;
  }).join('').trim();
  return normalized ? normalized.slice(0, maxLength) : fallback;
}

function asCount(raw: unknown): number | null {
  const value = asNum(raw);
  return value !== null && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export function mapStation(id: string, data: Record<string, unknown>): VerifiedStation | null {
  if (!validDocumentId(id)) return null;
  const geo = pick(data, 'location', 'position');
  let lat: number | null = null;
  let lng: number | null = null;
  if (geo instanceof GeoPoint) {
    lat = geo.latitude;
    lng = geo.longitude;
  } else {
    lat = asNum(pick(data, 'latitude', 'lat'));
    lng = asNum(pick(data, 'longitude', 'lng'));
  }
  // Require explicit verification, a recognized status and valid coordinates.
  // Missing fields must never be interpreted as operational/verified defaults.
  const status = asStatus(pick(data, 'status'));
  if (
    pick(data, 'verified') !== true ||
    status === null ||
    lat === null ||
    lng === null ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180 ||
    (lat === 0 && lng === 0)
  ) return null;

  const name = boundedText(pick(data, 'name', 'station name'), 120, '');
  if (!name) return null;

  return {
    id,
    name,
    location: { lat, lng },
    address: boundedText(pick(data, 'address'), 200),
    phone: boundedText(pick(data, 'phone', 'contact'), 40),
    engines: asCount(pick(data, 'engines')),
    ambulances: asCount(pick(data, 'ambulances')),
    status,
    verified: true,
  };
}

/** Realtime subscription to verified stations. */
export function subscribeStations(
  onData: (stations: VerifiedStation[]) => void,
  onError: (message: string) => void,
): () => void {
  if (!isFirebaseConfigured) {
    onError('Firebase is not configured');
    return () => {};
  }
  try {
    return onSnapshot(
      query(collection(db, 'stations'), limit(200)),
      (snap) => {
        const stations = snap.docs
          .map((d) => mapStation(d.id, d.data()))
          .filter((s): s is VerifiedStation => s !== null && s.verified);
        onData(stations);
      },
      () => onError('Station feed unavailable'),
    );
  } catch {
    onError('Station feed unavailable');
    return () => {};
  }
}

function safeTimestampDate(value: unknown): Date | null {
  if (!(value instanceof Timestamp)) return null;
  try {
    const date = value.toDate();
    return date instanceof Date && Number.isFinite(date.getTime()) ? date : null;
  } catch {
    return null;
  }
}

function validCoordinates(point: unknown): point is { lat: number; lng: number } {
  if (!point || typeof point !== 'object') return false;
  const coordinates = point as Record<string, unknown>;
  const lat = coordinates.lat;
  const lng = coordinates.lng;
  return typeof lat === 'number' && Number.isFinite(lat) && lat >= -90 && lat <= 90
    && typeof lng === 'number' && Number.isFinite(lng) && lng >= -180 && lng <= 180
    && !(lat === 0 && lng === 0);
}

/** Great-circle distance in km — used only to rank real stations. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  if (!validCoordinates(a) || !validCoordinates(b)) return Number.POSITIVE_INFINITY;
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Nearest station that is actually available (not offline). */
export function nearestAvailableStation(
  stations: VerifiedStation[],
  point: { lat: number; lng: number },
): VerifiedStation | null {
  if (!validCoordinates(point)) return null;
  const available = stations.filter((s) => s.verified && s.status !== 'offline'
    && validCoordinates(s.location));
  if (!available.length) return null;
  return [...available].sort((a, b) => distanceKm(a.location, point) - distanceKm(b.location, point))[0];
}

/**
 * Create a realtime alert/assignment for a station. Deterministic id keeps one
 * alert per incident+station. No vehicle is dispatched automatically.
 */
export async function createStationAlert(params: {
  incidentId: string;
  station: VerifiedStation;
  location: { lat: number; lng: number };
  severity: string;
  locationName?: string;
}): Promise<void> {
  assertOperationalWritesUnavailable();
  if (!isFirebaseConfigured) throw new Error('Firebase is not configured');
  const id = `${params.incidentId}__${params.station.id}`;
  const ref = doc(db, 'alerts', id);
  const existing = await getDoc(ref);
  if (existing.exists()) return;
  await setDoc(ref, {
    'incident id': params.incidentId,
    'station id': params.station.id,
    'station name': params.station.name,
    location: new GeoPoint(params.location.lat, params.location.lng),
    'location name': params.locationName ?? `${params.location.lat.toFixed(4)}, ${params.location.lng.toFixed(4)}`,
    severity: params.severity,
    status: 'notified',
    acknowledged: false,
    'created at': serverTimestamp(),
  });
}

export function mapAlert(id: string, data: Record<string, unknown>): StationAlert {
  const geo = pick(data, 'location');
  const created = pick(data, 'created at', 'createdAt');
  const locationVerified = pick(data, 'location verified', 'locationVerified') === true;
  const validGeo = geo instanceof GeoPoint
    && Number.isFinite(geo.latitude) && geo.latitude >= -90 && geo.latitude <= 90
    && Number.isFinite(geo.longitude) && geo.longitude >= -180 && geo.longitude <= 180
    && !(geo.latitude === 0 && geo.longitude === 0);
  const rawSeverity = pick(data, 'severity');
  const severity = typeof rawSeverity === 'string'
    && ['low', 'medium', 'high', 'critical'].includes(rawSeverity.toLowerCase())
    ? rawSeverity.toLowerCase()
    : 'unknown';
  return {
    id: safeDocumentId(id),
    incidentId: safeDocumentId(pick(data, 'incident id', 'incidentId')),
    stationId: safeDocumentId(pick(data, 'station id', 'stationId')),
    stationName: boundedText(pick(data, 'station name', 'stationName'), 120, ''),
    location: locationVerified && validGeo && geo instanceof GeoPoint
      ? { lat: geo.latitude, lng: geo.longitude }
      : null,
    severity,
    acknowledged: pick(data, 'acknowledged') === true,
    createdAt: safeTimestampDate(created),
  };
}

/** Realtime subscription to station alerts. */
export function subscribeAlerts(
  onData: (alerts: StationAlert[]) => void,
  onError: (message: string) => void,
): () => void {
  if (!isFirebaseConfigured) {
    onError('Firebase is not configured');
    return () => {};
  }
  try {
    return onSnapshot(
      query(collection(db, 'alerts'), limit(100)),
      (snap) => onData(snap.docs.map((d) => mapAlert(d.id, d.data()))),
      () => onError('Station feed unavailable'),
    );
  } catch {
    onError('Station feed unavailable');
    return () => {};
  }
}

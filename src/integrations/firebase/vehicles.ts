// Real emergency-vehicle telemetry backed by the Firestore `vehicles` collection.
// A device may submit only its own validated location fix through this client helper.
// Role/ownership enforcement remains authoritative in Firestore Security Rules.
import {
  GeoPoint, Timestamp, collection, doc, limit, onSnapshot, query, serverTimestamp, setDoc,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './client';
import { assertOperationalWritesUnavailable } from './demoSafety';

export type VehicleType = 'fire_engine' | 'ambulance' | 'police' | 'other';
export const LIFECYCLE = [
  'unverified', 'acknowledged', 'verified', 'dispatch_ready', 'dispatched', 'en_route', 'arrived', 'resolved',
] as const;
export type LifecycleStatus = (typeof LIFECYCLE)[number];

export function asLifecycle(raw: unknown, fallback: LifecycleStatus = 'unverified'): LifecycleStatus {
  const v = typeof raw === 'string' ? raw.trim().toLowerCase().replace(/[\s-]+/g, '_') : '';
  return (LIFECYCLE as readonly string[]).includes(v) ? (v as LifecycleStatus) : fallback;
}

export interface LiveVehicle {
  id: string;
  callsign: string;
  type: VehicleType;
  status: LifecycleStatus;
  /** Source status belongs to the recognized lifecycle vocabulary. */
  statusVerified?: boolean;
  /** Coordinates are explicitly marked verified by the source. */
  locationVerified?: boolean;
  /** Assignment and station references are present as non-empty identifiers. */
  assignmentVerified?: boolean;
  stationVerified?: boolean;
  /** Telemetry timestamp is within the accepted freshness window. */
  telemetryFresh?: boolean;
  location: { lat: number; lng: number } | null;
  speedKmh: number | null;
  assignedIncidentId: string | null;
  stationId: string | null;
  updatedAt: Date | null;
}

export function isValidVehicleFix(fix: { lat: number; lng: number; speedKmh?: number | null }): boolean {
  return Number.isFinite(fix.lat) && Number.isFinite(fix.lng) &&
    fix.lat >= -90 && fix.lat <= 90 && fix.lng >= -180 && fix.lng <= 180 &&
    !(fix.lat === 0 && fix.lng === 0) &&
    (fix.speedKmh == null || (Number.isFinite(fix.speedKmh) && fix.speedKmh >= 0 && fix.speedKmh <= 250));
}

export const VEHICLE_TELEMETRY_MAX_AGE_MS = 5 * 60 * 1000;

function asNonEmptyString(raw: unknown): string | null {
  return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : null;
}

function safeIdentifier(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 160
    || raw !== raw.trim() || raw.includes('/')) return null;
  return [...raw].some((character) => {
    const code = character.charCodeAt(0);
    return code <= 31 || code === 127;
  }) ? null : raw;
}

function boundedDisplayText(raw: unknown, maxLength: number): string | null {
  if (typeof raw !== 'string') return null;
  const value = [...raw].filter((character) => {
    const code = character.charCodeAt(0);
    return code > 31 && code !== 127;
  }).join('').trim();
  return value ? value.slice(0, maxLength) : null;
}

function asDate(raw: unknown): Date | null {
  return raw instanceof Timestamp ? raw.toDate() : raw instanceof Date && Number.isFinite(raw.getTime()) ? raw : null;
}

export function isVehicleTelemetryFresh(updatedAt: Date | null, now = Date.now(), maxAgeMs = VEHICLE_TELEMETRY_MAX_AGE_MS): boolean {
  if (!updatedAt || !Number.isFinite(now) || !Number.isFinite(maxAgeMs) || maxAgeMs < 0) return false;
  const age = now - updatedAt.getTime();
  return age >= 0 && age <= maxAgeMs;
}

function pick(data: Record<string, unknown>, ...keys: string[]): unknown {
  for (const key of keys) if (data[key] !== undefined && data[key] !== null) return data[key];
  return undefined;
}

function asType(raw: unknown): VehicleType {
  const v = typeof raw === 'string' ? raw.trim().toLowerCase().replace(/[\s-]+/g, '_') : '';
  return v === 'fire_engine' || v === 'ambulance' || v === 'police' ? v : 'other';
}

function validPoint(lat: number, lng: number) {
  return Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 &&
    !(lat === 0 && lng === 0);
}

export function mapVehicle(id: string, data: Record<string, unknown>, now = Date.now()): LiveVehicle {
  const geo = pick(data, 'location', 'position');
  const lat = geo instanceof GeoPoint ? geo.latitude : Number(pick(data, 'latitude', 'lat'));
  const lng = geo instanceof GeoPoint ? geo.longitude : Number(pick(data, 'longitude', 'lng'));
  const pointValid = validPoint(lat, lng);
  const locationVerified = pick(data, 'location verified', 'locationVerified') === true && pointValid;
  const rawSpeed = pick(data, 'speed kmh', 'speedKmh', 'speed');
  const speed = typeof rawSpeed === 'number' ? rawSpeed : Number.NaN;
  const updatedAt = asDate(pick(data, 'updated at', 'updatedAt', 'last seen', 'lastSeen'));
  const rawStatus = pick(data, 'status');
  const statusVerified = typeof rawStatus === 'string'
    && (LIFECYCLE as readonly string[]).includes(rawStatus.trim().toLowerCase().replace(/[\s-]+/g, '_'));
  const assignedIncidentId = asNonEmptyString(pick(data, 'assigned incident', 'assignedIncidentId', 'incident id'));
  const stationId = asNonEmptyString(pick(data, 'station id', 'stationId'));
  const callsign = boundedDisplayText(pick(data, 'callsign', 'call sign', 'name'), 60);
  return {
    id: safeIdentifier(id) ?? '',
    callsign: callsign ?? 'Unknown vehicle',
    type: asType(pick(data, 'type', 'vehicle type')),
    status: asLifecycle(rawStatus, 'unverified'),
    statusVerified,
    location: locationVerified ? { lat, lng } : null,
    locationVerified,
    speedKmh: Number.isFinite(speed) && speed >= 0 && speed <= 250 ? speed : null,
    assignedIncidentId: safeIdentifier(assignedIncidentId),
    assignmentVerified: safeIdentifier(assignedIncidentId) !== null,
    stationId: safeIdentifier(stationId),
    stationVerified: safeIdentifier(stationId) !== null,
    updatedAt,
    telemetryFresh: isVehicleTelemetryFresh(updatedAt, now),
  };
}

export function subscribeVehicles(
  onData: (vehicles: LiveVehicle[]) => void,
  onError: (message: string) => void,
): () => void {
  if (!isFirebaseConfigured) { onError('Firebase is not configured'); return () => {}; }
  try {
    return onSnapshot(query(collection(db, 'vehicles'), limit(200)), (snap) =>
      onData(snap.docs.map((d) => mapVehicle(d.id, d.data()))),
    () => onError('Vehicle feed unavailable'));
  } catch {
    onError('Vehicle feed unavailable');
    return () => {};
  }
}

/** Persist only a validated location/speed fix; lifecycle and assignment fields are not accepted. */
export async function reportVehicleLocation(
  vehicleId: string,
  fix: { lat: number; lng: number; speedKmh?: number | null },
): Promise<void> {
  assertOperationalWritesUnavailable();
  if (!isFirebaseConfigured) throw new Error('Firebase is not configured');
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(vehicleId)) throw new Error('Invalid vehicle ID');
  if (!isValidVehicleFix(fix)) throw new Error('Invalid GPS fix; location and speed must be within valid bounds');
  const payload: Record<string, unknown> = {
    location: new GeoPoint(fix.lat, fix.lng),
    'updated at': serverTimestamp(),
  };
  if (fix.speedKmh !== undefined && fix.speedKmh !== null) payload['speed kmh'] = fix.speedKmh;
  await setDoc(doc(db, 'vehicles', vehicleId), payload, { merge: true });
}

export async function setVehicleStatus(vehicleId: string, status: LifecycleStatus): Promise<void> {
  assertOperationalWritesUnavailable();
  if (!isFirebaseConfigured) throw new Error('Firebase is not configured');
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(vehicleId)) throw new Error('Invalid vehicle ID');
  if (!(LIFECYCLE as readonly string[]).includes(status)) throw new Error('Invalid vehicle lifecycle status');
  await setDoc(doc(db, 'vehicles', vehicleId), { status, 'updated at': serverTimestamp() }, { merge: true });
}

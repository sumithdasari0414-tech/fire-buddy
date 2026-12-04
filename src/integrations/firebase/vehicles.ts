// Real emergency-vehicle telemetry backed by the Firestore `vehicles` collection.
// A device may submit only its own validated location fix through this client helper.
// Role/ownership enforcement remains authoritative in Firestore Security Rules.
import {
  GeoPoint, Timestamp, collection, doc, onSnapshot, query, serverTimestamp, setDoc,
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

export function mapVehicle(id: string, data: Record<string, unknown>): LiveVehicle {
  const geo = pick(data, 'location', 'position');
  const geoPoint = geo instanceof GeoPoint && validPoint(geo.latitude, geo.longitude)
    ? { lat: geo.latitude, lng: geo.longitude } : null;
  const lat = Number(pick(data, 'latitude', 'lat'));
  const lng = Number(pick(data, 'longitude', 'lng'));
  const fallbackPoint = validPoint(lat, lng) ? { lat, lng } : null;
  const rawSpeed = pick(data, 'speed kmh', 'speedKmh', 'speed');
  const speed = typeof rawSpeed === 'number' ? rawSpeed : Number.NaN;
  const updated = pick(data, 'updated at', 'updatedAt', 'last seen', 'lastSeen');

  return {
    id,
    callsign: (pick(data, 'callsign', 'call sign', 'name') as string) || id,
    type: asType(pick(data, 'type', 'vehicle type')),
    status: asLifecycle(pick(data, 'status'), 'unverified'),
    location: geoPoint ?? fallbackPoint,
    speedKmh: Number.isFinite(speed) && speed >= 0 && speed <= 250 ? speed : null,
    assignedIncidentId: (pick(data, 'assigned incident', 'assignedIncidentId', 'incident id') as string) || null,
    stationId: (pick(data, 'station id', 'stationId') as string) || null,
    updatedAt: updated instanceof Timestamp ? updated.toDate() : updated instanceof Date ? updated : null,
  };
}

export function subscribeVehicles(
  onData: (vehicles: LiveVehicle[]) => void,
  onError: (message: string) => void,
): () => void {
  if (!isFirebaseConfigured) { onError('Firebase is not configured'); return () => {}; }
  try {
    return onSnapshot(query(collection(db, 'vehicles')), (snap) =>
      onData(snap.docs.map((d) => mapVehicle(d.id, d.data()))),
    (err) => onError(err instanceof Error ? err.message : 'Vehicle feed unavailable'));
  } catch (err) {
    onError(err instanceof Error ? err.message : 'Vehicle feed unavailable');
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
  await setDoc(doc(db, 'vehicles', vehicleId), { status, 'updated at': serverTimestamp() }, { merge: true });
}

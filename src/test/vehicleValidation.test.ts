import { describe, expect, it, vi } from 'vitest';

vi.mock('firebase/firestore', () => ({
  GeoPoint: class GeoPoint { constructor(public latitude: number, public longitude: number) {} },
  Timestamp: class Timestamp { constructor(private value: Date) {} toDate() { return this.value; } },
  collection: vi.fn(), doc: vi.fn(), onSnapshot: vi.fn(), query: vi.fn(),
  serverTimestamp: vi.fn(), setDoc: vi.fn(),
}));
vi.mock('@/integrations/firebase/client', () => ({ db: {}, isFirebaseConfigured: false }));

import { GeoPoint, Timestamp } from 'firebase/firestore';
import { isVehicleTelemetryFresh, mapVehicle, VEHICLE_TELEMETRY_MAX_AGE_MS } from '@/integrations/firebase/vehicles';

describe('vehicle read-model provenance and telemetry validation', () => {
  const now = new Date('2026-12-11T12:00:00.000Z');

  it('requires explicit location provenance and recognized status', () => {
    const vehicle = mapVehicle('vehicle-1', {
      location: new GeoPoint(47.6, -122.3), status: 'en_route',
      stationId: 'station-1', assignedIncidentId: 'incident-1',
      updatedAt: new Date(now.getTime() - 30_000), locationVerified: true,
    }, now.getTime());
    expect(vehicle.location).toEqual({ lat: 47.6, lng: -122.3 });
    expect(vehicle.locationVerified).toBe(true);
    expect(vehicle.statusVerified).toBe(true);
    expect(vehicle.stationVerified).toBe(true);
    expect(vehicle.assignmentVerified).toBe(true);
    expect(vehicle.telemetryFresh).toBe(true);
  });

  it('does not treat a GeoPoint alone as verified location', () => {
    const vehicle = mapVehicle('vehicle-2', {
      location: new GeoPoint(47.6, -122.3), status: 'unknown',
      updatedAt: new Date(now.getTime() - 30_000),
    }, now.getTime());
    expect(vehicle.location).toBeNull();
    expect(vehicle.locationVerified).toBe(false);
    expect(vehicle.status).toBe('unverified');
    expect(vehicle.statusVerified).toBe(false);
  });

  it('rejects invalid and placeholder coordinates even with a verification flag', () => {
    for (const point of [new GeoPoint(0, 0), new GeoPoint(91, 181)]) {
      const vehicle = mapVehicle('vehicle-3', {
        location: point, locationVerified: true, status: 'arrived',
      }, now.getTime());
      expect(vehicle.location).toBeNull();
      expect(vehicle.locationVerified).toBe(false);
    }
  });

  it('marks missing, stale and future telemetry timestamps as not fresh', () => {
    expect(isVehicleTelemetryFresh(null, now.getTime())).toBe(false);
    expect(isVehicleTelemetryFresh(new Date(now.getTime() - VEHICLE_TELEMETRY_MAX_AGE_MS - 1), now.getTime())).toBe(false);
    expect(isVehicleTelemetryFresh(new Date(now.getTime() + 1), now.getTime())).toBe(false);
    expect(isVehicleTelemetryFresh(new Date(now.getTime() - VEHICLE_TELEMETRY_MAX_AGE_MS), now.getTime())).toBe(true);
  });

  it('does not infer assignment or station ownership from absent or blank identifiers', () => {
    const vehicle = mapVehicle('vehicle-4', {
      stationId: '  ', assignedIncidentId: '', status: 'dispatch_ready',
    }, now.getTime());
    expect(vehicle.stationId).toBeNull();
    expect(vehicle.stationVerified).toBe(false);
    expect(vehicle.assignedIncidentId).toBeNull();
    expect(vehicle.assignmentVerified).toBe(false);
  });

  it('rejects malformed speed values', () => {
    const vehicle = mapVehicle('vehicle-5', { speedKmh: 251, updatedAt: Timestamp ? new Date(now) : null }, now.getTime());
    expect(vehicle.speedKmh).toBeNull();
  });
});

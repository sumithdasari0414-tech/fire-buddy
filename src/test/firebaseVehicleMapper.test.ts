import { describe, expect, it } from 'vitest';
import { GeoPoint, Timestamp } from 'firebase/firestore';
import {
  isValidVehicleFix,
  isVehicleTelemetryFresh,
  mapVehicle,
  reportVehicleLocation,
  setVehicleStatus,
} from '../integrations/firebase/vehicles';

describe('vehicle telemetry validation', () => {
  it('accepts only valid geographic and speed values', () => {
    expect(isValidVehicleFix({ lat: 17.4, lng: 78.4, speedKmh: 80 })).toBe(true);
    expect(isValidVehicleFix({ lat: 0, lng: 0 })).toBe(false);
    expect(isValidVehicleFix({ lat: 91, lng: 78.4 })).toBe(false);
    expect(isValidVehicleFix({ lat: 17.4, lng: 181 })).toBe(false);
    expect(isValidVehicleFix({ lat: 17.4, lng: 78.4, speedKmh: -1 })).toBe(false);
    expect(isValidVehicleFix({ lat: 17.4, lng: 78.4, speedKmh: 251 })).toBe(false);
    expect(isValidVehicleFix({ lat: Number.NaN, lng: 78.4 })).toBe(false);
  });

  it('marks telemetry fresh only inside the accepted non-future age window', () => {
    const now = 1_000_000;
    expect(isVehicleTelemetryFresh(new Date(now - 1_000), now)).toBe(true);
    expect(isVehicleTelemetryFresh(new Date(now - 6 * 60 * 1000), now)).toBe(false);
    expect(isVehicleTelemetryFresh(new Date(now + 1), now)).toBe(false);
    expect(isVehicleTelemetryFresh(null, now)).toBe(false);
  });
});

describe('vehicle mapper provenance and privacy', () => {
  it('does not expose coordinates without explicit verification', () => {
    const vehicle = mapVehicle('vehicle-1', { location: new GeoPoint(17.4, 78.4) });
    expect(vehicle.location).toBeNull();
    expect(vehicle.locationVerified).toBe(false);
  });

  it('exposes only valid explicitly verified coordinates', () => {
    const vehicle = mapVehicle('vehicle-2', {
      location: new GeoPoint(17.4, 78.4),
      locationVerified: true,
      updatedAt: new Timestamp(1_000, 0),
    }, 1_000_000);
    expect(vehicle.location).toEqual({ lat: 17.4, lng: 78.4 });
    expect(vehicle.locationVerified).toBe(true);
    expect(vehicle.telemetryFresh).toBe(true);
  });

  it('omits telemetry timestamps when a Firestore timestamp adapter throws', () => {
    const brokenTimestamp = Timestamp.fromDate(new Date('2026-12-12T00:00:00.000Z'));
    vi.spyOn(brokenTimestamp, 'toDate').mockImplementation(() => { throw new Error('malformed timestamp'); });
    const vehicle = mapVehicle('vehicle-bad-time', { updatedAt: brokenTimestamp }, 1_000_000);
    expect(vehicle.updatedAt).toBeNull();
    expect(vehicle.telemetryFresh).toBe(false);
  });

  it('rejects null-island coordinates even when verified', () => {
    const vehicle = mapVehicle('vehicle-3', {
      location: new GeoPoint(0, 0), locationVerified: true,
    });
    expect(vehicle.location).toBeNull();
  });

  it('marks unknown lifecycle status and malformed assignment IDs unverified', () => {
    const vehicle = mapVehicle('vehicle-4', {
      status: 'provider-new-state',
      assignedIncidentId: 'incidents/incident-1',
      stationId: ' station-1 ',
    });
    expect(vehicle.status).toBe('unverified');
    expect(vehicle.statusVerified).toBe(false);
    expect(vehicle.assignedIncidentId).toBeNull();
    expect(vehicle.assignmentVerified).toBe(false);
    expect(vehicle.stationId).toBeNull();
    expect(vehicle.stationVerified).toBe(false);
  });

  it('bounds and sanitizes callsigns and speed values', () => {
    const vehicle = mapVehicle('vehicle-5', {
      callsign: 'Rescue' + String.fromCharCode(10) + 'Unit'.repeat(30),
      speedKmh: 300,
    });
    expect(vehicle.callsign).toHaveLength(60);
    expect(vehicle.callsign).not.toContain(String.fromCharCode(10));
    expect(vehicle.speedKmh).toBeNull();
  });

  it('rejects malformed vehicle document IDs', () => {
    expect(mapVehicle('vehicles/child', {}).id).toBe('');
    expect(mapVehicle('vehicle' + String.fromCharCode(10) + 'id', {}).id).toBe('');
  });
});

describe('vehicle client write hard-stop', () => {
  it('blocks telemetry and status writes before any Firebase access', async () => {
    await expect(reportVehicleLocation('vehicle-1', { lat: 17.4, lng: 78.4 }))
      .rejects.toThrow(/Operational incident, dispatch, and responder updates are disabled/);
    await expect(setVehicleStatus('vehicle-1', 'en_route'))
      .rejects.toThrow(/Operational incident, dispatch, and responder updates are disabled/);
  });
});

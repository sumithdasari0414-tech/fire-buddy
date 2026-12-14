import { describe, expect, it, vi } from 'vitest';
import { GeoPoint, Timestamp } from 'firebase/firestore';
import { createStationAlert, mapAlert, mapStation } from '../integrations/firebase/stations';

describe('verified station mapper', () => {

  it('rejects malformed station document IDs', () => {
    const validData = {
      name: 'Station 1', verified: true, status: 'operational',
      location: new GeoPoint(17.4, 78.4),
    };
    expect(mapStation('station/child', validData)).toBeNull();
    expect(mapStation('station' + String.fromCharCode(10) + '1', validData)).toBeNull();
    expect(mapStation('s'.repeat(161), validData)).toBeNull();
  });

  it('requires explicit verification, recognized status and valid coordinates', () => {
    expect(mapStation('station-1', {
      name: 'Station 1', status: 'operational', location: new GeoPoint(17.4, 78.4),
    })).toBeNull();
    expect(mapStation('station-1', {
      name: 'Station 1', verified: true, status: 'unknown', location: new GeoPoint(17.4, 78.4),
    })).toBeNull();
    expect(mapStation('station-1', {
      name: 'Station 1', verified: true, status: 'operational', location: new GeoPoint(0, 0),
    })).toBeNull();
  });

  it('bounds station display fields and accepts only nonnegative integer resource counts', () => {
    const station = mapStation('station-2', {
      name: '  ' + 'S'.repeat(150) + '  ',
      verified: true,
      status: 'busy',
      latitude: 17.4,
      longitude: 78.4,
      address: 'A'.repeat(300),
      phone: 'P'.repeat(60),
      engines: 2,
      ambulances: -1,
    });
    expect(station).not.toBeNull();
    expect(station?.name).toHaveLength(120);
    expect(station?.address).toHaveLength(200);
    expect(station?.phone).toHaveLength(40);
    expect(station?.engines).toBe(2);
    expect(station?.ambulances).toBeNull();
  });


  it('strips control characters from station and alert display text', () => {
    const station = mapStation('station-4', {
      name: 'Main' + String.fromCharCode(10) + 'Station',
      verified: true,
      status: 'operational',
      latitude: 17.4,
      longitude: 78.4,
      address: 'Block' + String.fromCharCode(9) + 'Road',
    });
    expect(station?.name).toBe('MainStation');
    expect(station?.address).toBe('BlockRoad');

    const alert = mapAlert('alert-7', {
      stationName: 'Station' + String.fromCharCode(10) + 'Name',
    });
    expect(alert.stationName).toBe('StationName');
  });

  it('rejects malformed count values rather than presenting negative or fractional resources', () => {
    const station = mapStation('station-3', {
      name: 'Station 3', verified: true, status: 'operational',
      latitude: 17.4, longitude: 78.4, engines: 1.5, ambulances: 'not-a-number',
    });
    expect(station?.engines).toBeNull();
    expect(station?.ambulances).toBeNull();
  });
});


describe('station distance and availability helpers', () => {
  it('returns zero distance for identical coordinates', async () => {
    const { distanceKm } = await import('../integrations/firebase/stations');
    expect(distanceKm({ lat: 17.4, lng: 78.4 }, { lat: 17.4, lng: 78.4 })).toBe(0);
  });


  it('rejects invalid coordinates in distance and nearest-station queries', async () => {
    const { distanceKm, nearestAvailableStation } = await import('../integrations/firebase/stations');
    expect(distanceKm({ lat: Number.NaN, lng: 78.4 }, { lat: 17.4, lng: 78.4 }))
      .toBe(Number.POSITIVE_INFINITY);
    expect(nearestAvailableStation([], { lat: 0, lng: 0 })).toBeNull();
    const malformedStations = [{ id: 'broken', status: 'busy', verified: true, location: null }] as unknown as Parameters<typeof nearestAvailableStation>[0];
    expect(nearestAvailableStation(malformedStations, { lat: 17.4, lng: 78.4 })).toBeNull();
  });

  it('selects the nearest non-offline station and returns null when none are available', async () => {
    const { nearestAvailableStation } = await import('../integrations/firebase/stations');
    const stations = [
      { id: 'offline-near', name: 'Offline', location: { lat: 17.401, lng: 78.4 }, address: '', phone: '', engines: 1, ambulances: 0, status: 'offline' as const, verified: true },
      { id: 'busy-far', name: 'Busy', location: { lat: 18, lng: 78.4 }, address: '', phone: '', engines: 1, ambulances: 0, status: 'busy' as const, verified: true },
      { id: 'operational-near', name: 'Operational', location: { lat: 17.41, lng: 78.4 }, address: '', phone: '', engines: 1, ambulances: 0, status: 'operational' as const, verified: true },
    ];
    expect(nearestAvailableStation(stations, { lat: 17.4, lng: 78.4 })?.id).toBe('operational-near');
    expect(nearestAvailableStation(stations.slice(0, 1), { lat: 17.4, lng: 78.4 })).toBeNull();
  });
});


describe('station alert write safety boundary', () => {
  it('blocks client-side station alert creation in the non-operational prototype', async () => {
    await expect(createStationAlert({
      incidentId: 'incident-synthetic',
      station: {
        id: 'station-synthetic',
        name: 'Synthetic Station',
        location: { lat: 17.4, lng: 78.4 },
        address: 'Synthetic',
        phone: '000',
        engines: 1,
        ambulances: 0,
        status: 'operational',
        verified: true,
      },
      location: { lat: 17.4, lng: 78.4 },
      severity: 'low',
    })).rejects.toThrow(/Operational incident, dispatch, and responder updates are disabled/);
  });
});

describe('station alert mapper privacy and provenance', () => {
  it('does not expose alert coordinates without explicit verification', () => {
    const alert = mapAlert('alert-1', { location: new GeoPoint(17.4, 78.4) });
    expect(alert.location).toBeNull();
  });

  it('exposes only valid explicitly verified coordinates', () => {
    const alert = mapAlert('alert-2', {
      location: new GeoPoint(17.4, 78.4),
      locationVerified: true,
    });
    expect(alert.location).toEqual({ lat: 17.4, lng: 78.4 });
  });

  it('rejects invalid and null-island coordinates even when marked verified', () => {
    expect(mapAlert('alert-3', {
      location: new GeoPoint(0, 0), locationVerified: true,
    }).location).toBeNull();
  });


  it('rejects path-like and malformed alert, incident and station document IDs', () => {
    const alert = mapAlert('alert/child', {
      incidentId: 'incidents/incident-1',
      stationId: 'stations/station-1',
    });
    expect(alert.id).toBe('');
    expect(alert.incidentId).toBe('');
    expect(alert.stationId).toBe('');
  });

  it('normalizes severity to known values and uses unknown instead of a fabricated default', () => {
    expect(mapAlert('alert-4', { severity: 'CRITICAL' }).severity).toBe('critical');
    expect(mapAlert('alert-5', { severity: 'provider-new-value' }).severity).toBe('unknown');
    expect(mapAlert('alert-6', {}).severity).toBe('unknown');
  });

  it('omits alert timestamps when Firestore conversion throws or returns an invalid date', () => {
    const brokenTimestamp = Timestamp.fromDate(new Date('2026-12-12T00:00:00.000Z'));
    vi.spyOn(brokenTimestamp, 'toDate').mockImplementation(() => { throw new Error('malformed timestamp'); });
    expect(mapAlert('alert-bad-date', { createdAt: brokenTimestamp }).createdAt).toBeNull();
    const invalidDateTimestamp = Timestamp.fromDate(new Date('2026-12-13T00:00:00.000Z'));
    vi.spyOn(invalidDateTimestamp, 'toDate').mockReturnValue(new Date(Number.NaN));
    expect(mapAlert('alert-invalid-date', { createdAt: invalidDateTimestamp }).createdAt).toBeNull();
  });

  it('rejects non-string identity/display fields and bounds accepted text', () => {
    const alert = mapAlert('a'.repeat(200), {
      incidentId: { forged: true },
      stationId: 42,
      stationName: 'S'.repeat(200),
      acknowledged: 'true',
      createdAt: new Timestamp(1, 0),
    });
    expect(alert.id).toBe('');
    expect(alert.incidentId).toBe('');
    expect(alert.stationId).toBe('');
    expect(alert.stationName).toHaveLength(120);
    expect(alert.acknowledged).toBe(false);
    expect(alert.createdAt).toEqual(new Date(1000));
  });
});

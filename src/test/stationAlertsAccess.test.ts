import { beforeEach, describe, expect, it, vi } from 'vitest';

const firestoreMocks = vi.hoisted(() => ({
  collection: vi.fn(),
  onSnapshot: vi.fn(),
  query: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  GeoPoint: class GeoPoint {},
  Timestamp: class Timestamp {},
  collection: firestoreMocks.collection,
  onSnapshot: firestoreMocks.onSnapshot,
  query: firestoreMocks.query,
}));

vi.mock('@/integrations/firebase/client', () => ({
  db: {},
  isFirebaseConfigured: true,
}));

import { createStationAlert, subscribeAlerts, subscribeStations, type VerifiedStation } from '@/integrations/firebase/stations';

describe('station alert browser access boundary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });


  it('does not subscribe to the unscoped stations collection', () => {
    const onData = vi.fn();
    const onError = vi.fn();

    const unsubscribe = subscribeStations(onData, onError);

    expect(onError).toHaveBeenCalledWith(
      'Station feed unavailable: authorized staff access is not connected',
    );
    expect(onData).not.toHaveBeenCalled();
    expect(firestoreMocks.collection).not.toHaveBeenCalled();
    expect(firestoreMocks.query).not.toHaveBeenCalled();
    expect(firestoreMocks.onSnapshot).not.toHaveBeenCalled();
    expect(typeof unsubscribe).toBe('function');
  });

  it('does not subscribe to the unscoped alerts collection', () => {
    const onData = vi.fn();
    const onError = vi.fn();

    const unsubscribe = subscribeAlerts(onData, onError);

    expect(onError).toHaveBeenCalledWith(
      'Station alert feed unavailable: authorized staff access is not connected',
    );
    expect(onData).not.toHaveBeenCalled();
    expect(firestoreMocks.collection).not.toHaveBeenCalled();
    expect(firestoreMocks.query).not.toHaveBeenCalled();
    expect(firestoreMocks.onSnapshot).not.toHaveBeenCalled();
    expect(typeof unsubscribe).toBe('function');
  });

  it('rejects browser-side station alert creation without database access', async () => {
    const station: VerifiedStation = {
      id: 'station-1',
      name: 'Test Station',
      location: { lat: 17.4, lng: 78.4 },
      address: 'Test address',
      phone: '—',
      engines: null,
      ambulances: null,
      status: 'operational',
      verified: true,
    };

    await expect(createStationAlert({
      incidentId: 'incident-1',
      station,
      location: station.location,
      severity: 'high',
    })).rejects.toThrow('Browser-side station alert creation is disabled');

    expect(firestoreMocks.collection).not.toHaveBeenCalled();
    expect(firestoreMocks.query).not.toHaveBeenCalled();
    expect(firestoreMocks.onSnapshot).not.toHaveBeenCalled();
  });
});

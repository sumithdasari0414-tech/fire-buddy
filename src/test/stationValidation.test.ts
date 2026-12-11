import { describe, expect, it, vi } from 'vitest';

vi.mock('firebase/firestore', () => ({
  GeoPoint: class GeoPoint {
    constructor(public latitude: number, public longitude: number) {}
  },
  Timestamp: class Timestamp {},
  collection: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  onSnapshot: vi.fn(),
  query: vi.fn(),
  serverTimestamp: vi.fn(),
  setDoc: vi.fn(),
}));

vi.mock('@/integrations/firebase/client', () => ({
  db: {},
  isFirebaseConfigured: false,
}));

import { mapStation } from '@/integrations/firebase/stations';

const validStation = {
  verified: true,
  status: 'operational',
  name: 'Synthetic Station',
  latitude: 47.6,
  longitude: -122.3,
};

describe('station mapping validation', () => {
  it('accepts only explicitly verified stations with recognized status and valid coordinates', () => {
    expect(mapStation('station-1', validStation)).toMatchObject({
      id: 'station-1',
      name: 'Synthetic Station',
      status: 'operational',
      verified: true,
      location: { lat: 47.6, lng: -122.3 },
    });
  });

  it('rejects records without an explicit verified flag', () => {
    const { verified: _verified, ...unverified } = validStation;
    expect(mapStation('station-2', unverified)).toBeNull();
    expect(mapStation('station-3', { ...validStation, verified: false })).toBeNull();
  });

  it('rejects missing or unknown station status instead of assuming operational', () => {
    expect(mapStation('station-4', { ...validStation, status: undefined })).toBeNull();
    expect(mapStation('station-5', { ...validStation, status: 'available-ish' })).toBeNull();
  });

  it('rejects out-of-range, missing and placeholder coordinates', () => {
    expect(mapStation('station-6', { ...validStation, latitude: 91 })).toBeNull();
    expect(mapStation('station-7', { ...validStation, longitude: -181 })).toBeNull();
    expect(mapStation('station-8', { ...validStation, latitude: undefined })).toBeNull();
    expect(mapStation('station-9', { ...validStation, latitude: 0, longitude: 0 })).toBeNull();
  });

  it('rejects missing or blank station names', () => {
    expect(mapStation('station-10', { ...validStation, name: undefined })).toBeNull();
    expect(mapStation('station-11', { ...validStation, name: '   ' })).toBeNull();
  });
});

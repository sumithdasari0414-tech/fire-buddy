import { describe, expect, it } from 'vitest';
import { hasVerifiedCoordinates } from '@/lib/locationVerification';

describe('verified coordinate boundary', () => {
  it('accepts only explicitly verified coordinates within geographic bounds', () => {
    expect(hasVerifiedCoordinates({
      locationVerified: true,
      location: { lat: 17.385, lng: 78.4867 },
    })).toBe(true);
  });

  it('rejects missing or explicitly unverified provenance', () => {
    expect(hasVerifiedCoordinates({
      location: { lat: 17.385, lng: 78.4867 },
    })).toBe(false);
    expect(hasVerifiedCoordinates({
      locationVerified: false,
      location: { lat: 17.385, lng: 78.4867 },
    })).toBe(false);
    expect(hasVerifiedCoordinates(null)).toBe(false);
  });

  it('rejects non-finite and out-of-range coordinates', () => {
    expect(hasVerifiedCoordinates({
      locationVerified: true,
      location: { lat: Number.NaN, lng: 78.4867 },
    })).toBe(false);
    expect(hasVerifiedCoordinates({
      locationVerified: true,
      location: { lat: 91, lng: 78.4867 },
    })).toBe(false);
    expect(hasVerifiedCoordinates({
      locationVerified: true,
      location: { lat: 17.385, lng: 181 },
    })).toBe(false);
  });
});

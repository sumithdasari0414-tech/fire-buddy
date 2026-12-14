import { describe, expect, it } from 'vitest';
import { toPublicVehicleSummary } from '../../functions/src/vehicleSummary';

describe('toPublicVehicleSummary', () => {
  it('returns only allowlisted vehicle directory fields', () => {
    expect(toPublicVehicleSummary('vehicle-1', {
      label: 'Engine 4', status: 'available', organizationId: 'private-org',
      stationId: 'private-station', latitude: 18.5, longitude: 73.8,
      crew: ['private crew'], driverPhone: '+100000000', route: ['private route'],
    })).toEqual({ id: 'vehicle-1', label: 'Engine 4', status: 'available' });
  });

  it('uses a bounded label and does not trust unknown status values', () => {
    expect(toPublicVehicleSummary('vehicle-2', {
      label: 'x'.repeat(41), status: 'responding',
    })).toEqual({ id: 'vehicle-2', status: 'unknown' });
  });

  it('accepts a legacy callSign as a display label', () => {
    expect(toPublicVehicleSummary('vehicle-3', { callSign: 'Rescue 2' })).toEqual({
      id: 'vehicle-3', label: 'Rescue 2',
    });
  });
});

import { describe, expect, it } from 'vitest';
import { parsePublicVehicleSummary } from '../../src/integrations/firebase/vehicleSummaryContract';

describe('parsePublicVehicleSummary', () => {
  it('whitelists supported fields', () => {
    expect(parsePublicVehicleSummary({
      id: 'vehicle-1', label: 'Engine 4', status: 'available',
      latitude: 18.5, crew: ['private'],
    }, 'vehicle-1')).toEqual({ id: 'vehicle-1', label: 'Engine 4', status: 'available' });
  });

  it('rejects mismatched IDs, malformed status and oversized labels', () => {
    expect(() => parsePublicVehicleSummary({ id: 'other' }, 'vehicle-1')).toThrow();
    expect(() => parsePublicVehicleSummary({ id: 'vehicle-1', status: 'responding' }, 'vehicle-1')).toThrow();
    expect(() => parsePublicVehicleSummary({ id: 'vehicle-1', label: 'bad' + String.fromCharCode(133) + 'label' }, 'vehicle-1')).toThrow();
    expect(() => parsePublicVehicleSummary({ id: 'vehicle-1', label: 'x'.repeat(41) }, 'vehicle-1')).toThrow();
    expect(() => parsePublicVehicleSummary([], 'vehicle-1')).toThrow();
  });
});

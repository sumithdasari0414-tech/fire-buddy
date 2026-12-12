import { describe, expect, it } from 'vitest';
import { toPublicStationSummary } from '../../functions/src/stationSummary';

describe('toPublicStationSummary', () => {
  it('returns only bounded public directory fields', () => {
    expect(toPublicStationSummary('station-1', {
      name: 'Central Station', city: 'Pune', organizationId: 'org-private',
      latitude: 18.5, longitude: 73.8, address: 'private address',
      phone: '+100000000', contactName: 'private contact', stationIds: ['other'],
    })).toEqual({ id: 'station-1', name: 'Central Station', city: 'Pune' });
  });

  it('omits malformed or oversized labels', () => {
    expect(toPublicStationSummary('station-2', {
      name: 'x'.repeat(121), city: 'x'.repeat(81),
    })).toEqual({ id: 'station-2' });
  });
});

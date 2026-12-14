import { describe, expect, it } from 'vitest';
import { parsePublicStationSummary } from '../../src/integrations/firebase/stationSummaryContract';

describe('parsePublicStationSummary', () => {
  it('whitelists supported fields and strips unexpected properties', () => {
    expect(parsePublicStationSummary({
      id: 'station-1', name: 'Central Station', city: 'Pune',
      latitude: 18.5, longitude: 73.8, phone: '+100000000',
    }, 'station-1')).toEqual({ id: 'station-1', name: 'Central Station', city: 'Pune' });
  });

  it('rejects mismatched IDs, malformed payloads and oversized labels', () => {
    expect(() => parsePublicStationSummary({ id: 'other' }, 'station-1')).toThrow();
    expect(() => parsePublicStationSummary(null, 'station-1')).toThrow();
    expect(() => parsePublicStationSummary({ id: 'station-1', name: 'bad' + String.fromCharCode(133) + 'label' }, 'station-1')).toThrow();
    expect(() => parsePublicStationSummary({ id: 'station-1', name: 'x'.repeat(121) }, 'station-1')).toThrow();
  });
});

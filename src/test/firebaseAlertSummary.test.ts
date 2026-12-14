import { describe, expect, it } from 'vitest';
import { toPublicAlertSummary } from '../../functions/src/alertSummary';

describe('toPublicAlertSummary', () => {
  it('returns only allowlisted alert directory fields', () => {
    expect(toPublicAlertSummary('alert-1', {
      title: 'Synthetic weather alert', city: 'Synthetic City', severity: 'high', status: 'active',
      organizationId: 'private-org', stationId: 'private-station',
      latitude: 18.5, longitude: 73.8, address: 'private address',
      reporterPhone: '+100000000', description: 'private details', responseNotes: 'private notes',
    })).toEqual({
      id: 'alert-1', title: 'Synthetic weather alert', city: 'Synthetic City',
      severity: 'high', status: 'active',
    });
  });

  it('omits oversized text and unknown severity, and normalizes unknown status', () => {
    expect(toPublicAlertSummary('alert-2', {
      title: 'x'.repeat(121), city: 'Synthetic City', severity: 'extreme', status: 'investigating',
    })).toEqual({ id: 'alert-2', city: 'Synthetic City', status: 'unknown' });
  });
});

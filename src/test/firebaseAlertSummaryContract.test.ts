import { describe, expect, it } from 'vitest';
import { parsePublicAlertSummary } from '../../src/integrations/firebase/alertSummaryContract';

describe('parsePublicAlertSummary', () => {
  it('accepts supported fields and strips unexpected properties', () => {
    expect(parsePublicAlertSummary({
      id: 'alert-1', title: 'Synthetic alert', city: 'Synthetic City',
      severity: 'high', status: 'active', latitude: 18.5, reporterPhone: 'private',
    }, 'alert-1')).toEqual({
      id: 'alert-1', title: 'Synthetic alert', city: 'Synthetic City',
      severity: 'high', status: 'active',
    });
  });

  it('rejects mismatched IDs, invalid enums, malformed payloads and oversized text', () => {
    expect(() => parsePublicAlertSummary({ id: 'other' }, 'alert-1')).toThrow();
    expect(() => parsePublicAlertSummary({ id: 'alert-1', status: 'investigating' }, 'alert-1')).toThrow();
    expect(() => parsePublicAlertSummary({ id: 'alert-1', severity: 'extreme' }, 'alert-1')).toThrow();
    expect(() => parsePublicAlertSummary({ id: 'alert-1', title: 'bad' + String.fromCharCode(133) + 'label' }, 'alert-1')).toThrow();
    expect(() => parsePublicAlertSummary({ id: 'alert-1', title: 'x'.repeat(121) }, 'alert-1')).toThrow();
    expect(() => parsePublicAlertSummary([], 'alert-1')).toThrow();
  });
});

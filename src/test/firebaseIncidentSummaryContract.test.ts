import { describe, expect, it } from 'vitest';
import { parsePublicIncidentSummary } from '../../src/integrations/firebase/incidentSummaryContract';

describe('parsePublicIncidentSummary', () => {
  it('returns only supported summary fields and strips unexpected properties', () => {
    expect(parsePublicIncidentSummary({
      id: 'incident-1',
      title: 'Warehouse fire',
      city: 'Pune',
      severity: 'high',
      status: 'en_route',
      incidentDate: '2026-12-11T10:00:00.000Z',
      callerPhone: '+100000000',
      address: 'private address',
    }, 'incident-1')).toEqual({
      id: 'incident-1',
      title: 'Warehouse fire',
      city: 'Pune',
      severity: 'high',
      status: 'en_route',
      incidentDate: '2026-12-11T10:00:00.000Z',
    });
  });

  it('rejects an ID mismatch, unknown enum values and invalid dates', () => {
    expect(() => parsePublicIncidentSummary({ id: 'other' }, 'incident-1')).toThrow();
    expect(() => parsePublicIncidentSummary({ id: 'incident-1', severity: 'urgent' }, 'incident-1')).toThrow();
    expect(() => parsePublicIncidentSummary({ id: 'incident-1', incidentDate: 'invalid' }, 'incident-1')).toThrow();
  });

  it('rejects oversized text and malformed payloads', () => {
    expect(() => parsePublicIncidentSummary({ id: 'incident-1', title: 'x'.repeat(121) }, 'incident-1')).toThrow();
    expect(() => parsePublicIncidentSummary({ id: 'incident-1', title: 'bad' + String.fromCharCode(133) + 'label' }, 'incident-1')).toThrow();
    expect(() => parsePublicIncidentSummary({ id: 'incident' + String.fromCharCode(133) + '1' }, 'incident' + String.fromCharCode(133) + '1')).toThrow();
    expect(() => parsePublicIncidentSummary(null, 'incident-1')).toThrow();
  });
});

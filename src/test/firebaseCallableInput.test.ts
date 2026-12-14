import { describe, expect, it } from 'vitest';
import { parseCallableResourceId } from '../../functions/src/callableInput';

describe('callable resource identifier parsing', () => {
  it('accepts a bounded Firestore document ID', () => {
    expect(parseCallableResourceId({ incidentId: 'incident-2026_001' }, 'incidentId'))
      .toBe('incident-2026_001');
  });

  it('rejects missing, null, array and primitive payloads', () => {
    for (const data of [undefined, null, [], 'incident-1', 1, true]) {
      expect(parseCallableResourceId(data, 'incidentId')).toBeNull();
    }
  });


  it('rejects unexpected caller-selected scope or identity fields', () => {
    expect(parseCallableResourceId({
      incidentId: 'incident-1', uid: 'attacker', organizationId: 'org-2',
    }, 'incidentId')).toBeNull();
    expect(parseCallableResourceId({
      incidentId: 'incident-1', stationId: 'station-2',
    }, 'incidentId')).toBeNull();
  });

  it('rejects absent and non-string fields', () => {
    for (const data of [{}, { incidentId: null }, { incidentId: 42 }, { incidentId: {} }]) {
      expect(parseCallableResourceId(data, 'incidentId')).toBeNull();
    }
  });

  it('rejects empty and whitespace-only identifiers', () => {
    for (const incidentId of ['', ' ', '\t', ' incident-1', 'incident-1 ']) {
      expect(parseCallableResourceId({ incidentId }, 'incidentId')).toBeNull();
    }
  });

  it('rejects path separators and control characters', () => {
    for (const incidentId of ['org/incident-1', 'incident\u0000id', 'incident\n1', 'incident\u007fid', 'incident\u0085id']) {
      expect(parseCallableResourceId({ incidentId }, 'incidentId')).toBeNull();
    }
  });

  it('rejects identifiers longer than the documented bound', () => {
    expect(parseCallableResourceId({ incidentId: 'x'.repeat(161) }, 'incidentId')).toBeNull();
    expect(parseCallableResourceId({ incidentId: 'x'.repeat(160) }, 'incidentId')).toBe('x'.repeat(160));
  });

  it('rejects invalid field selectors', () => {
    expect(parseCallableResourceId({ incidentId: 'incident-1' }, '')).toBeNull();
    expect(parseCallableResourceId({ incidentId: 'incident-1' }, '../incidentId')).toBeNull();
  });

  it('rejects identifiers inherited from the payload prototype', () => {
    const inherited = Object.create({ incidentId: 'incident-1' }) as object;
    expect(parseCallableResourceId(inherited, 'incidentId')).toBeNull();
  });

  it('does not coerce objects or numbers into identifiers', () => {
    expect(parseCallableResourceId({ incidentId: { toString: () => 'incident-1' } }, 'incidentId')).toBeNull();
    expect(parseCallableResourceId({ incidentId: 0 }, 'incidentId')).toBeNull();
  });
});

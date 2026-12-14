import { describe, expect, it } from 'vitest';
import { normalizeIncidentFetchLimit } from '../integrations/firebase/incidents';
import { normalizeSourceFetchLimit } from '../integrations/firebase/sources';

describe('bounded Firestore browser read limits', () => {
  it('uses a finite default for invalid incident limits', () => {
    expect(normalizeIncidentFetchLimit(Number.NaN)).toBe(50);
    expect(normalizeIncidentFetchLimit(Number.POSITIVE_INFINITY)).toBe(50);
    expect(normalizeIncidentFetchLimit(Number.NEGATIVE_INFINITY)).toBe(50);
  });

  it('clamps and floors incident limits', () => {
    expect(normalizeIncidentFetchLimit(0)).toBe(1);
    expect(normalizeIncidentFetchLimit(-5)).toBe(1);
    expect(normalizeIncidentFetchLimit(1.9)).toBe(1);
    expect(normalizeIncidentFetchLimit(50.9)).toBe(50);
    expect(normalizeIncidentFetchLimit(1000)).toBe(100);
  });

  it('uses a finite default for invalid source limits', () => {
    expect(normalizeSourceFetchLimit(Number.NaN)).toBe(20);
    expect(normalizeSourceFetchLimit(Number.POSITIVE_INFINITY)).toBe(20);
    expect(normalizeSourceFetchLimit(Number.NEGATIVE_INFINITY)).toBe(20);
  });

  it('clamps and floors source limits', () => {
    expect(normalizeSourceFetchLimit(0)).toBe(1);
    expect(normalizeSourceFetchLimit(-5)).toBe(1);
    expect(normalizeSourceFetchLimit(1.9)).toBe(1);
    expect(normalizeSourceFetchLimit(20.9)).toBe(20);
    expect(normalizeSourceFetchLimit(1000)).toBe(100);
  });
});

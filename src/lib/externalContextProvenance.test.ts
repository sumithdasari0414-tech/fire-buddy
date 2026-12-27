import { describe, expect, it } from 'vitest';
import { assessContextFreshness, validateExternalContextProvenance } from './externalContextProvenance';

describe('external context provenance', () => {
  const now = Date.parse('2026-12-27T12:00:00.000Z');
  it('classifies current, expired, future and invalid source timestamps', () => {
    expect(assessContextFreshness({
      observedAt: '2026-12-27T11:50:00.000Z', retrievedAt: '2026-12-27T11:55:00.000Z',
      expiresAt: '2026-12-27T12:30:00.000Z',
    }, now)).toBe('fresh');
    expect(assessContextFreshness({
      observedAt: '2026-12-27T10:00:00.000Z', retrievedAt: '2026-12-27T10:05:00.000Z',
      expiresAt: '2026-12-27T11:00:00.000Z',
    }, now)).toBe('stale');
    expect(assessContextFreshness({
      observedAt: '2026-12-27T12:10:00.000Z', retrievedAt: '2026-12-27T12:11:00.000Z',
      expiresAt: '2026-12-27T13:00:00.000Z',
    }, now)).toBe('future-dated');
    expect(assessContextFreshness({ observedAt: 'bad', retrievedAt: 'bad', expiresAt: 'bad' }, now)).toBe('unknown');
  });
  it('validates provider identity, references and timestamps', () => {
    expect(validateExternalContextProvenance({
      provider: 'weather', sourceName: 'Provider API', sourceReference: 'weather-feed-1',
      observedAt: '2026-12-27T11:50:00.000Z', retrievedAt: '2026-12-27T11:55:00.000Z',
      expiresAt: '2026-12-27T12:30:00.000Z', freshness: 'fresh',
    })).toBe(true);
    expect(validateExternalContextProvenance({ provider: 'unknown' })).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { parsePublicIncidentFeedPage } from '../../src/integrations/firebase/incidentFeedContract';

describe('parsePublicIncidentFeedPage', () => {
  it('accepts bounded allowlisted incident summaries and a valid cursor', () => {
    expect(parsePublicIncidentFeedPage({
      items: [{ id: 'inc-1', title: 'Warehouse', city: 'Hyderabad', phone: 'private' }],
      nextCursor: 'inc-1',
      observedAt: '2026-12-27T10:00:00.000Z',
      raw: 'private',
    })).toEqual({
      items: [{ id: 'inc-1', title: 'Warehouse', city: 'Hyderabad' }],
      nextCursor: 'inc-1',
      observedAt: '2026-12-27T10:00:00.000Z',
    });
  });

  it('rejects malformed timestamps, oversized pages, invalid cursors and duplicate IDs', () => {
    expect(() => parsePublicIncidentFeedPage({ items: [], nextCursor: 'bad/id', observedAt: new Date().toISOString() })).toThrow();
    expect(() => parsePublicIncidentFeedPage({ items: [], nextCursor: null, observedAt: 'invalid' })).toThrow();
    expect(() => parsePublicIncidentFeedPage({ items: Array.from({ length: 51 }, (_, i) => ({ id: 'i' + i })), nextCursor: null, observedAt: new Date().toISOString() })).toThrow();
    expect(() => parsePublicIncidentFeedPage({ items: [{ id: 'same' }, { id: 'same' }], nextCursor: null, observedAt: new Date().toISOString() })).toThrow();
  });
});

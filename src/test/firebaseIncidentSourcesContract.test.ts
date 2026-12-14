import { describe, expect, it } from 'vitest';
import { parsePublicIncidentSourcesResponse } from '../integrations/firebase/incidentSourcesContract';

describe('incident sources response contract', () => {
  it('accepts valid sources and strips unexpected fields', () => {
    expect(parsePublicIncidentSourcesResponse({
      incidentId: 'incident-1',
      sources: [{
        id: 'source-1',
        sourceName: 'Official Bulletin',
        sourceType: 'official',
        sourceUrl: 'https://example.org/bulletin',
        publicationDate: '2026-12-12T10:00:00.000Z',
        notes: 'must not pass',
        reporterPhone: '+100000000',
      }],
    }, 'incident-1')).toEqual({
      incidentId: 'incident-1',
      sources: [{
        id: 'source-1',
        sourceName: 'Official Bulletin',
        sourceType: 'official',
        sourceUrl: 'https://example.org/bulletin',
        publicationDate: '2026-12-12T10:00:00.000Z',
      }],
    });
  });

  it('rejects malformed response identity and oversized source lists', () => {
    expect(() => parsePublicIncidentSourcesResponse(null, 'incident-1')).toThrow(/malformed/);
    expect(() => parsePublicIncidentSourcesResponse({
      incidentId: 'incident-2', sources: [],
    }, 'incident-1')).toThrow(/identity/);
    const controlledId = 'incident' + String.fromCharCode(133) + '1';
    expect(() => parsePublicIncidentSourcesResponse({
      incidentId: controlledId, sources: [],
    }, controlledId)).toThrow(/identity/);
    expect(() => parsePublicIncidentSourcesResponse({
      incidentId: 'incident-1', sources: Array.from({ length: 21 }, () => ({})),
    }, 'incident-1')).toThrow(/list/);
  });

  it('rejects unsafe source URLs and invalid IDs', () => {
    for (const source of [
      { id: 'source-1', sourceName: 'X', sourceType: 'official', sourceUrl: 'javascript:alert(1)' },
      { id: 'source/child', sourceName: 'X', sourceType: 'official', sourceUrl: 'https://example.org' },
      { id: 'source-2', sourceName: 'X', sourceType: 'official', sourceUrl: 'https://user:pass@example.org' },
      { id: 'source-3', sourceName: 'X', sourceType: 'official', sourceUrl: 'https://example.org\n.evil.test' },
      { id: 'source-4', sourceName: 'X', sourceType: 'official', sourceUrl: 'https://example.org/with space' },
      { id: 'source-5', sourceName: 'X', sourceType: 'official', sourceUrl: 'https://example.org' + String.fromCharCode(133) + '.evil.test' },
    ]) {
      expect(() => parsePublicIncidentSourcesResponse({
        incidentId: 'incident-1', sources: [source],
      }, 'incident-1')).toThrow();
    }
  });


  it('rejects padded and control-character source IDs and display names', () => {
    for (const source of [
      { id: ' source-1 ', sourceName: 'Name', sourceType: 'official', sourceUrl: 'https://example.org' },
      { id: 'source' + String.fromCharCode(10) + '1', sourceName: 'Name', sourceType: 'official', sourceUrl: 'https://example.org' },
      { id: 'source-1', sourceName: 'Name' + String.fromCharCode(10), sourceType: 'official', sourceUrl: 'https://example.org' },
    ]) {
      expect(() => parsePublicIncidentSourcesResponse({
        incidentId: 'incident-1', sources: [source],
      }, 'incident-1')).toThrow(/invalid/);
    }
  });

  it('rejects unknown source types and malformed publication dates', () => {
    expect(() => parsePublicIncidentSourcesResponse({
      incidentId: 'incident-1',
      sources: [{ id: 'source-1', sourceName: 'X', sourceType: 'secret', sourceUrl: 'https://example.org' }],
    }, 'incident-1')).toThrow(/invalid/);
    expect(() => parsePublicIncidentSourcesResponse({
      incidentId: 'incident-1',
      sources: [{ id: 'source-1', sourceName: 'X', sourceType: 'official', sourceUrl: 'https://example.org', publicationDate: 'invalid' }],
    }, 'incident-1')).toThrow(/date/);
  });
});

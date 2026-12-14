import { describe, expect, it } from 'vitest';
import { toPublicIncidentSources } from '../../functions/src/incidentSources';

describe('public incident source projection', () => {
  it('returns only allowlisted provenance fields', () => {
    expect(toPublicIncidentSources([{
      id: 'source-1',
      data: {
        sourceName: 'Municipal Fire Service',
        sourceType: 'official',
        sourceUrl: 'https://example.org/bulletin',
        publicationDate: '2026-12-12T10:00:00.000Z',
        notes: 'private internal note',
        reporterPhone: '+100000000',
        organizationId: 'org-private',
        stationId: 'station-private',
      },
    }])).toEqual([{
      id: 'source-1',
      sourceName: 'Municipal Fire Service',
      sourceType: 'official',
      sourceUrl: 'https://example.org/bulletin',
      publicationDate: '2026-12-12T10:00:00.000Z',
    }]);
  });

  it('rejects unsafe URLs, missing names and malformed source IDs', () => {
    expect(toPublicIncidentSources([
      { id: 'source-1', data: { sourceName: 'Unsafe', sourceUrl: 'javascript:alert(1)' } },
      { id: 'source-2', data: { sourceUrl: 'https://example.org/no-name' } },
      { id: 'source/child', data: { sourceName: 'Path', sourceUrl: 'https://example.org' } },
      { id: 'source' + String.fromCharCode(10) + 'control', data: { sourceName: 'Control', sourceUrl: 'https://example.org' } },
      { id: 'source' + String.fromCharCode(133) + 'control', data: { sourceName: 'Control', sourceUrl: 'https://example.org' } },
      { id: ' source-padded ', data: { sourceName: 'Padded', sourceUrl: 'https://example.org' } },
      { id: 'source-3', data: { sourceName: 'Credentials', sourceUrl: 'https://user:pass@example.org' } },
      { id: 'source-4', data: { sourceName: 'Embedded newline', sourceUrl: 'https://example.org\n.evil.test/path' } },
      { id: 'source-6', data: { sourceName: 'C1 URL control', sourceUrl: 'https://example.org' + String.fromCharCode(133) + '.evil.test/path' } },
    ])).toEqual([]);
  });

  it('skips source documents with missing or non-object data without failing the projection', () => {
    expect(toPublicIncidentSources([
      { id: 'source-null-data', data: null as unknown as Record<string, unknown> },
      { id: 'source-array-data', data: [] as unknown as Record<string, unknown> },
    ])).toEqual([]);
  });

  it('normalizes unknown source types and omits malformed dates', () => {
    expect(toPublicIncidentSources([{
      id: 'source-4',
      data: {
        sourceName: 'News Desk',
        sourceType: 'provider-private-type',
        sourceUrl: 'https://example.org/story',
        publicationDate: 'not-a-date',
      },
    }])).toEqual([{
      id: 'source-4',
      sourceName: 'News Desk',
      sourceType: 'unknown',
      sourceUrl: 'https://example.org/story',
    }]);
  });

  it('omits a publication date when a timestamp adapter throws', () => {
    const result = toPublicIncidentSources([{
      id: 'source-bad-date',
      data: {
        sourceName: 'News Desk',
        sourceUrl: 'https://example.org/story',
        publicationDate: { toDate: () => { throw new Error('malformed timestamp'); } },
      },
    }]);
    expect(result).toEqual([{
      id: 'source-bad-date',
      sourceName: 'News Desk',
      sourceType: 'unknown',
      sourceUrl: 'https://example.org/story',
    }]);
  });

  it('deduplicates IDs and caps results at twenty', () => {
    const documents = Array.from({ length: 25 }, (_, index) => ({
      id: `source-${index}`,
      data: { sourceName: `Source ${index}`, sourceUrl: `https://example.org/${index}` },
    }));
    documents.push(documents[0]);
    const result = toPublicIncidentSources(documents);
    expect(result).toHaveLength(20);
    expect(new Set(result.map((source) => source.id)).size).toBe(20);
  });

  it('bounds text and strips control characters', () => {
    const result = toPublicIncidentSources([{
      id: 'source-5',
      data: {
        sourceName: 'A'.repeat(130) + String.fromCharCode(10),
        sourceUrl: 'https://example.org',
      },
    }]);
    expect(result[0].sourceName).toHaveLength(120);
    expect(result[0].sourceName).not.toContain(String.fromCharCode(10));
    expect(toPublicIncidentSources([{
      id: 'source-c1', data: { sourceName: 'Name' + String.fromCharCode(133) + 'Injected', sourceUrl: 'https://example.org' },
    }])[0].sourceName).toBe('NameInjected');
  });
});

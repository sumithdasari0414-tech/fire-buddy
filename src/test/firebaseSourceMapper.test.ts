import { describe, expect, it, vi } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import { mapSource } from '../integrations/firebase/sources';

describe('Firestore incident source mapper', () => {
  it('accepts absolute HTTP and HTTPS source URLs', () => {
    expect(mapSource('source-1', { sourceUrl: 'https://example.org/report?id=1' }).sourceUrl)
      .toBe('https://example.org/report?id=1');
    expect(mapSource('source-2', { 'source url': 'http://example.org/report' }).sourceUrl)
      .toBe('http://example.org/report');
  });

  it('rejects executable, local, relative and credential-bearing URLs', () => {
    for (const sourceUrl of [
      'javascript:alert(1)',
      'data:text/html,example',
      'file:///etc/passwd',
      '/relative/report',
      'https://user:password@example.org/report',
      'https://example.org\\n.evil.test/path',
      'https://example.org/path with space',
      'not a URL',
      '',
      null,
      42,
    ]) {
      expect(mapSource('source-1', { sourceUrl }).sourceUrl).toBe('');
    }
  });

  it('maps supported legacy and camelCase source field names', () => {
    expect(mapSource('source-1', {
      incidentId: 'incident-1',
      sourceName: 'Municipal Fire Service',
      sourceType: 'official',
      sourceUrl: 'https://example.org/incident',
      publicationDate: '2026-12-01T10:00:00.000Z',
      notes: 'Verified bulletin',
    })).toMatchObject({
      id: 'source-1',
      incidentId: 'incident-1',
      sourceName: 'Municipal Fire Service',
      sourceType: 'official',
      sourceUrl: 'https://example.org/incident',
      publicationDate: '2026-12-01',
      notes: 'Verified bulletin',
    });
  });

  it('uses Unknown for invalid or throwing Firestore publication timestamps', () => {
    const invalidTimestamp = Timestamp.fromDate(new Date('2026-01-01T00:00:00.000Z'));
    vi.spyOn(invalidTimestamp, 'toDate').mockImplementation(() => { throw new Error('malformed timestamp'); });
    expect(mapSource('source-bad-date', { publicationDate: invalidTimestamp }).publicationDate).toBe('Unknown');
    const invalidDateTimestamp = Timestamp.fromDate(new Date('2026-01-02T00:00:00.000Z'));
    vi.spyOn(invalidDateTimestamp, 'toDate').mockReturnValue(new Date(Number.NaN));
    expect(mapSource('source-invalid-date', { publicationDate: invalidDateTimestamp }).publicationDate).toBe('Unknown');
  });

  it('uses safe fallbacks for absent or malformed fields', () => {
    expect(mapSource('source-2', {})).toEqual({
      id: 'source-2',
      incidentId: 'Unknown',
      sourceName: 'Unknown source',
      sourceType: 'Unknown',
      sourceUrl: '',
      publicationDate: 'Unknown',
      notes: '—',
    });
  });
  it('bounds source names, types and notes and rejects malformed identifiers', () => {
    const source = mapSource('source/child', {
      incidentId: 'incident/child',
      sourceName: 'N'.repeat(140) + String.fromCharCode(10),
      sourceType: 'provider-private-type',
      sourceUrl: 'https://example.org',
      notes: 'X'.repeat(600) + String.fromCharCode(10),
    });
    expect(source.id).toBe('');
    expect(source.incidentId).toBe('Unknown');
    expect(source.sourceName).toHaveLength(120);
    expect(source.sourceName).not.toContain(String.fromCharCode(10));
    expect(source.sourceType).toBe('Unknown');
    expect(source.notes).toHaveLength(500);
    expect(source.notes).not.toContain(String.fromCharCode(10));
  });

  it('rejects oversized source URLs', () => {
    expect(mapSource('source-1', {
      sourceName: 'Source',
      sourceUrl: 'https://example.org/' + 'x'.repeat(2100),
    }).sourceUrl).toBe('');
  });

});

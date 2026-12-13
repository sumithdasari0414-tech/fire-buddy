import { describe, expect, it } from 'vitest';
import { isValidFirebaseDocumentId } from '../integrations/firebase/resourceId';

describe('Firebase document ID client validation', () => {
  it('accepts bounded non-empty IDs', () => {
    expect(isValidFirebaseDocumentId('incident-2026_001')).toBe(true);
    expect(isValidFirebaseDocumentId('x'.repeat(160))).toBe(true);
  });

  it('rejects empty, padded and oversized IDs', () => {
    for (const value of ['', ' ', ' incident-1', 'incident-1 ', 'x'.repeat(161)]) {
      expect(isValidFirebaseDocumentId(value)).toBe(false);
    }
  });

  it('rejects path separators and ASCII control characters', () => {
    for (const value of ['org/incident-1', 'incident\n1', 'incident\u0000id', 'incident\u007fid', 'incident\u0085id']) {
      expect(isValidFirebaseDocumentId(value)).toBe(false);
    }
  });

  it('rejects non-string inputs without coercion', () => {
    for (const value of [null, undefined, 1, {}, [], true]) {
      expect(isValidFirebaseDocumentId(value)).toBe(false);
    }
  });
});

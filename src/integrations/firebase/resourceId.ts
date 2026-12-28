/** Firestore document IDs are single path segments, never empty or reserved dots. */
export function isValidFirebaseDocumentId(value: unknown): value is string {
  return typeof value === 'string'
    && value.length > 0
    && value.length <= 1500
    && value !== '.'
    && value !== '..'
    && !value.includes('/');
}


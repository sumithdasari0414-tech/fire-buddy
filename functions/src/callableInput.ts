const RESOURCE_ID_MAX_LENGTH = 160;

/**
 * Parse a single Firestore document ID from untrusted callable input.
 * Rejects path separators, control characters and surrounding whitespace so
 * callers cannot accidentally turn an ID into a document path.
 */
export function parseCallableResourceId(
  data: unknown,
  field: string,
): string | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  if (!/^[A-Za-z][A-Za-z0-9]{0,31}$/.test(field)) return null;
  const keys = Object.keys(data);
  if (keys.length !== 1 || keys[0] !== field) return null;

  if (!Object.prototype.hasOwnProperty.call(data, field)) return null;
  const value = (data as Record<string, unknown>)[field];
  if (typeof value !== 'string') return null;
  if (value.length === 0 || value.length > RESOURCE_ID_MAX_LENGTH) return null;
  if (value.trim() !== value || value.includes('/')) return null;
  // C0, DEL and C1 control characters are intentionally rejected in document IDs.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f-\u009f]/.test(value)) return null;
  return value;
}

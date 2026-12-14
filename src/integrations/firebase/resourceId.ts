/** Client-side shape check matching the trusted callable document-ID boundary. */
export function isValidFirebaseDocumentId(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 160) return false;
  if (value.trim() !== value || value.includes('/')) return false;
  return ![...value].some((character) => {
    const code = character.charCodeAt(0);
    return code <= 31 || code >= 127 && code <= 159;
  });
}

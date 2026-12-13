export const PUBLIC_SOURCE_TYPES = [
  'official', 'government', 'news', 'social', 'other', 'unknown',
] as const;
export type PublicSourceType = (typeof PUBLIC_SOURCE_TYPES)[number];

export interface PublicIncidentSource {
  id: string;
  sourceName: string;
  sourceType: PublicSourceType;
  sourceUrl: string;
  publicationDate?: string;
}

interface SourceDocument {
  id: string;
  data: Record<string, unknown>;
}

function boundedText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  const normalized = [...value].filter((character) => {
    const code = character.charCodeAt(0);
    return code > 31 && (code < 127 || code > 159);
  }).join('').trim();
  return normalized.slice(0, maxLength);
}

function safeSourceUrl(value: unknown): string {
  if (typeof value !== 'string' || value.length > 2048) return '';
  // URL parsers may normalize embedded whitespace and control characters; reject them
  // rather than normalizing an ambiguous provenance destination.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u0020\u007f-\u009f]/.test(value)) return '';
  try {
    const parsed = new URL(value.trim());
    if ((parsed.protocol !== 'https:' && parsed.protocol !== 'http:')
      || parsed.username || parsed.password) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function parseDate(value: unknown): string | null {
  let parsed: Date | null = null;
  if (value instanceof Date) parsed = value;
  else if (typeof value === 'string') parsed = new Date(value);
  else if (value && typeof value === 'object' && 'toDate' in value
    && typeof (value as { toDate?: unknown }).toDate === 'function') {
    try {
      parsed = (value as { toDate: () => Date }).toDate();
    } catch {
      return null;
    }
  }
  return parsed instanceof Date && !Number.isNaN(parsed.getTime())
    ? parsed.toISOString()
    : null;
}

function validSourceId(value: string): boolean {
  if (!value || value.length > 160 || value !== value.trim() || value.includes('/')) return false;
  return ![...value].some((character) => {
    const code = character.charCodeAt(0);
    return code <= 31 || code >= 127 && code <= 159;
  });
}

function sourceField(data: Record<string, unknown>, ...keys: string[]): unknown {
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(data, key)
      && data[key] !== undefined && data[key] !== null) return data[key];
  }
  return undefined;
}

/**
 * Project at most 20 source records to a minimal provenance DTO. Notes,
 * reporter identity, contact details, ownership fields and raw source data
 * are never returned.
 */
export function toPublicIncidentSources(
  documents: readonly SourceDocument[],
): PublicIncidentSource[] {
  const seen = new Set<string>();
  const result: PublicIncidentSource[] = [];
  for (const document of documents) {
    if (result.length >= 20) break;
    if (!document || typeof document.id !== 'string' || !validSourceId(document.id)
      || seen.has(document.id)) continue;
    seen.add(document.id);

    const data = document.data && typeof document.data === 'object' && !Array.isArray(document.data)
      ? document.data : {};
    const sourceName = boundedText(sourceField(data, 'source name', 'sourceName'), 120);
    const sourceUrl = safeSourceUrl(sourceField(data, 'source url', 'sourceUrl'));
    if (!sourceName || !sourceUrl) continue;

    const rawType = boundedText(sourceField(data, 'source type', 'sourceType'), 40).toLowerCase();
    const sourceType = (PUBLIC_SOURCE_TYPES as readonly string[]).includes(rawType)
      ? rawType as PublicSourceType
      : 'unknown';
    const publicationDate = parseDate(sourceField(
      data, 'publicationdate', 'publication date', 'publicationDate',
    ));
    result.push({
      id: document.id,
      sourceName,
      sourceType,
      sourceUrl,
      ...(publicationDate ? { publicationDate } : {}),
    });
  }
  return result;
}

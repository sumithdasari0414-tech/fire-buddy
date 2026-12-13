import {
  PUBLIC_SOURCE_TYPES,
  type PublicIncidentSource,
  type PublicSourceType,
} from '../../../functions/src/incidentSources';

function hasControlCharacters(value: string): boolean {
  return [...value].some((character) => {
    const code = character.charCodeAt(0);
    return code <= 31 || code >= 127 && code <= 159;
  });
}

export interface PublicIncidentSourcesResponse {
  incidentId: string;
  sources: PublicIncidentSource[];
}

export function parsePublicIncidentSourcesResponse(
  value: unknown,
  expectedIncidentId: string,
): PublicIncidentSourcesResponse {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Incident sources response is malformed.');
  }
  const data = value as Record<string, unknown>;
  if (data.incidentId !== expectedIncidentId || typeof data.incidentId !== 'string'
    || hasControlCharacters(data.incidentId)) {
    throw new Error('Incident sources response identity does not match the request.');
  }
  if (!Array.isArray(data.sources) || data.sources.length > 20) {
    throw new Error('Incident sources response list is invalid.');
  }

  const sources = data.sources.map((item): PublicIncidentSource => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error('Incident source entry is malformed.');
    }
    const source = item as Record<string, unknown>;
    if (typeof source.id !== 'string' || !source.id.trim() || source.id.length > 160
      || source.id !== source.id.trim() || source.id.includes('/') || hasControlCharacters(source.id)
      || typeof source.sourceName !== 'string' || !source.sourceName.trim()
      || source.sourceName !== source.sourceName.trim() || source.sourceName.length > 120
      || hasControlCharacters(source.sourceName)
      || typeof source.sourceType !== 'string'
      || !(PUBLIC_SOURCE_TYPES as readonly string[]).includes(source.sourceType)
      || typeof source.sourceUrl !== 'string' || source.sourceUrl.length > 2048
      || [...source.sourceUrl].some((character) => {
        const code = character.charCodeAt(0);
        return code <= 32 || code >= 127 && code <= 159;
      })) {
      throw new Error('Incident source entry is invalid.');
    }
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(source.sourceUrl);
    } catch {
      throw new Error('Incident source URL is invalid.');
    }
    if ((parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:')
      || parsedUrl.username || parsedUrl.password) {
      throw new Error('Incident source URL is invalid.');
    }

    const result: PublicIncidentSource = {
      id: source.id,
      sourceName: source.sourceName,
      sourceType: source.sourceType as PublicSourceType,
      sourceUrl: parsedUrl.toString(),
    };
    if (source.publicationDate !== undefined) {
      if (typeof source.publicationDate !== 'string'
        || Number.isNaN(new Date(source.publicationDate).getTime())) {
        throw new Error('Incident source publication date is invalid.');
      }
      result.publicationDate = new Date(source.publicationDate).toISOString();
    }
    return result;
  });

  return { incidentId: expectedIncidentId, sources };
}

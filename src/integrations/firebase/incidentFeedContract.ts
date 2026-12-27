import { parsePublicIncidentSummary, type PublicIncidentSummary } from './incidentSummaryContract';

const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export interface PublicIncidentFeedPage {
  items: PublicIncidentSummary[];
  nextCursor: string | null;
  observedAt: string;
}

export function parsePublicIncidentFeedPage(value: unknown): PublicIncidentFeedPage {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('incident_feed_response_invalid');
  }
  const candidate = value as Record<string, unknown>;
  if (!Array.isArray(candidate.items) || candidate.items.length > 50
    || (candidate.nextCursor !== null
      && (typeof candidate.nextCursor !== 'string' || !SAFE_ID.test(candidate.nextCursor)))
    || typeof candidate.observedAt !== 'string'
    || !Number.isFinite(Date.parse(candidate.observedAt))) {
    throw new Error('incident_feed_response_invalid');
  }

  const seen = new Set<string>();
  const items = candidate.items.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error('incident_feed_response_invalid');
    }
    const id = (item as Record<string, unknown>).id;
    if (typeof id !== 'string' || !SAFE_ID.test(id) || seen.has(id)) {
      throw new Error('incident_feed_response_invalid');
    }
    seen.add(id);
    return parsePublicIncidentSummary(item, id);
  });

  return {
    items,
    nextCursor: candidate.nextCursor as string | null,
    observedAt: new Date(candidate.observedAt).toISOString(),
  };
}

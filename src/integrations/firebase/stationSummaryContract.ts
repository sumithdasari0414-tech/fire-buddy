export interface PublicStationSummary {
  id: string;
  name?: string;
  city?: string;
}

function boundedText(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max
    && ![...value].some((character) => {
      const code = character.charCodeAt(0);
      return code <= 31 || code >= 127 && code <= 159;
    });
}

/** Validate and whitelist the station summary returned by the trusted callable. */
export function parsePublicStationSummary(value: unknown, expectedId: string): PublicStationSummary {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('station_summary_response_invalid');
  }
  const candidate = value as Record<string, unknown>;
  if (!boundedText(candidate.id, 160) || candidate.id !== expectedId) {
    throw new Error('station_summary_response_invalid');
  }
  const summary: PublicStationSummary = { id: candidate.id };
  if (candidate.name !== undefined) {
    if (!boundedText(candidate.name, 120)) throw new Error('station_summary_response_invalid');
    summary.name = candidate.name;
  }
  if (candidate.city !== undefined) {
    if (!boundedText(candidate.city, 80)) throw new Error('station_summary_response_invalid');
    summary.city = candidate.city;
  }
  return summary;
}

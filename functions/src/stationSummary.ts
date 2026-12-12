/** Minimal station directory projection; never expose coordinates or contacts. */
export interface PublicStationSummary {
  id: string;
  name?: string;
  city?: string;
}

function boundedText(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= max ? trimmed : undefined;
}

export function toPublicStationSummary(id: string, data: Record<string, unknown>): PublicStationSummary {
  const summary: PublicStationSummary = { id };
  const name = boundedText(data.name, 120);
  const city = boundedText(data.city, 80);
  if (name) summary.name = name;
  if (city) summary.city = city;
  return summary;
}

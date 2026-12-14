/** Minimal station directory projection; never expose coordinates or contacts. */
export interface PublicStationSummary {
  id: string;
  name?: string;
  city?: string;
}

function boundedText(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  // Strip C0/C1 control characters before applying the output bound. This
  // prevents multiline/control payloads from reaching UI labels or logs.
  // eslint-disable-next-line no-control-regex
  const normalized = value.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim();
  return normalized.length > 0 && normalized.length <= max ? normalized : undefined;
}

export function toPublicStationSummary(id: string, data: Record<string, unknown>): PublicStationSummary {
  const summary: PublicStationSummary = { id };
  const name = boundedText(data.name, 120);
  const city = boundedText(data.city, 80);
  if (name) summary.name = name;
  if (city) summary.city = city;
  return summary;
}

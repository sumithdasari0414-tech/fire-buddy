/** Minimal alert summary; never expose reporter, contact, location or response details. */
export interface PublicAlertSummary {
  id: string;
  title?: string;
  city?: string;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  status?: 'active' | 'acknowledged' | 'resolved' | 'unknown';
}

const severities = new Set(['low', 'medium', 'high', 'critical']);
const statuses = new Set(['active', 'acknowledged', 'resolved']);

function boundedText(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  // Strip C0/C1 control characters before applying the output bound. This
  // prevents multiline/control payloads from reaching UI labels or logs.
  // eslint-disable-next-line no-control-regex
  const normalized = value.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim();
  return normalized.length > 0 && normalized.length <= max ? normalized : undefined;
}

export function toPublicAlertSummary(id: string, data: Record<string, unknown>): PublicAlertSummary {
  const summary: PublicAlertSummary = { id };
  const title = boundedText(data.title, 120);
  const city = boundedText(data.city, 80);
  if (title) summary.title = title;
  if (city) summary.city = city;
  if (typeof data.severity === 'string' && severities.has(data.severity)) {
    summary.severity = data.severity as PublicAlertSummary['severity'];
  }
  if (typeof data.status === 'string') {
    summary.status = statuses.has(data.status) ? data.status as PublicAlertSummary['status'] : 'unknown';
  }
  return summary;
}

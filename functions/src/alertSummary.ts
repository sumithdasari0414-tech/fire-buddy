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
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= max ? trimmed : undefined;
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

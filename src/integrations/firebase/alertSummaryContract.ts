export interface PublicAlertSummary {
  id: string;
  title?: string;
  city?: string;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  status?: 'active' | 'acknowledged' | 'resolved' | 'unknown';
}

const severities = new Set(['low', 'medium', 'high', 'critical']);
const statuses = new Set(['active', 'acknowledged', 'resolved', 'unknown']);

function boundedText(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max
    && ![...value].some((character) => {
      const code = character.charCodeAt(0);
      return code <= 31 || code >= 127 && code <= 159;
    });
}

export function parsePublicAlertSummary(value: unknown, expectedId: string): PublicAlertSummary {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('alert_summary_response_invalid');
  }
  const candidate = value as Record<string, unknown>;
  if (!boundedText(candidate.id, 160) || candidate.id !== expectedId) {
    throw new Error('alert_summary_response_invalid');
  }
  const summary: PublicAlertSummary = { id: candidate.id };
  if (candidate.title !== undefined) {
    if (!boundedText(candidate.title, 120)) throw new Error('alert_summary_response_invalid');
    summary.title = candidate.title;
  }
  if (candidate.city !== undefined) {
    if (!boundedText(candidate.city, 80)) throw new Error('alert_summary_response_invalid');
    summary.city = candidate.city;
  }
  if (candidate.severity !== undefined) {
    if (typeof candidate.severity !== 'string' || !severities.has(candidate.severity)) {
      throw new Error('alert_summary_response_invalid');
    }
    summary.severity = candidate.severity as PublicAlertSummary['severity'];
  }
  if (candidate.status !== undefined) {
    if (typeof candidate.status !== 'string' || !statuses.has(candidate.status)) {
      throw new Error('alert_summary_response_invalid');
    }
    summary.status = candidate.status as PublicAlertSummary['status'];
  }
  return summary;
}

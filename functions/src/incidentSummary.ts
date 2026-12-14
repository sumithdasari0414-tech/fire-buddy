/**
 * Minimal, non-contact incident response projection.
 * Never return exact coordinates, addresses, caller details, descriptions,
 * contact information, impact counts, raw documents, or ownership metadata.
 */
export interface PublicIncidentSummary {
  id: string;
  title?: string;
  city?: string;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  status?: 'unverified' | 'reported' | 'acknowledged' | 'verified' | 'assigned' | 'responders_notified' | 'dispatch_ready' | 'dispatched' | 'en_route' | 'arrived' | 'contained' | 'resolved' | 'closed';
  incidentDate?: string;
}

const SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;
const STATUSES = [
  'unverified', 'reported', 'acknowledged', 'verified', 'assigned',
  'responders_notified', 'dispatch_ready', 'dispatched', 'en_route',
  'arrived', 'contained', 'resolved', 'closed',
] as const;

function boundedText(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  // Strip C0/C1 control characters before applying the output bound. This
  // prevents multiline/control payloads from reaching UI labels or logs.
  // eslint-disable-next-line no-control-regex
  const normalized = value.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim();
  return normalized.length > 0 && normalized.length <= max ? normalized : undefined;
}

function parseDate(value: unknown): Date | null {
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value : null;
  if (typeof value === 'string') {
    const parsed = new Date(value);
    return Number.isFinite(parsed.getTime()) ? parsed : null;
  }
  if (value && typeof value === 'object' && 'toDate' in value
    && typeof (value as { toDate?: unknown }).toDate === 'function') {
    try {
      const parsed = (value as { toDate: () => Date }).toDate();
      return parsed instanceof Date && Number.isFinite(parsed.getTime()) ? parsed : null;
    } catch {
      return null;
    }
  }
  return null;
}

export function toPublicIncidentSummary(
  id: string,
  data: Record<string, unknown>,
): PublicIncidentSummary {
  const summary: PublicIncidentSummary = { id };
  const title = boundedText(data.title, 120);
  const city = boundedText(data.city, 80);
  const severity = typeof data.severity === 'string' && SEVERITIES.includes(data.severity as typeof SEVERITIES[number])
    ? data.severity as PublicIncidentSummary['severity'] : undefined;
  const rawStatus = data.responseStatus ?? data.status;
  const status = typeof rawStatus === 'string' && STATUSES.includes(rawStatus as typeof STATUSES[number])
    ? rawStatus as PublicIncidentSummary['status'] : undefined;
  const incidentDate = parseDate(data['incident date'] ?? data['created at']);

  if (title) summary.title = title;
  if (city) summary.city = city;
  if (severity) summary.severity = severity;
  if (status) summary.status = status;
  if (incidentDate) summary.incidentDate = incidentDate.toISOString();
  return summary;
}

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
  status?: 'unverified' | 'acknowledged' | 'verified' | 'dispatch_ready' | 'dispatched' | 'en_route' | 'arrived' | 'resolved';
  incidentDate?: string;
}

const SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;
const STATUSES = [
  'unverified', 'acknowledged', 'verified', 'dispatch_ready',
  'dispatched', 'en_route', 'arrived', 'resolved',
] as const;

function boundedText(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= max ? trimmed : undefined;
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
  const status = typeof data.status === 'string' && STATUSES.includes(data.status as typeof STATUSES[number])
    ? data.status as PublicIncidentSummary['status'] : undefined;
  const incidentDate = parseDate(data['incident date'] ?? data['created at']);

  if (title) summary.title = title;
  if (city) summary.city = city;
  if (severity) summary.severity = severity;
  if (status) summary.status = status;
  if (incidentDate) summary.incidentDate = incidentDate.toISOString();
  return summary;
}

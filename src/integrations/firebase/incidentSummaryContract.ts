export type IncidentSummarySeverity = 'low' | 'medium' | 'high' | 'critical';
export type IncidentSummaryStatus =
  | 'unverified' | 'reported' | 'acknowledged' | 'verified' | 'assigned'
  | 'responders_notified' | 'dispatch_ready' | 'dispatched' | 'en_route'
  | 'arrived' | 'contained' | 'resolved' | 'closed';

export interface PublicIncidentSummary {
  id: string;
  title?: string;
  city?: string;
  severity?: IncidentSummarySeverity;
  status?: IncidentSummaryStatus;
  incidentDate?: string;
}

const SEVERITIES = new Set<IncidentSummarySeverity>(['low', 'medium', 'high', 'critical']);
const STATUSES = new Set<IncidentSummaryStatus>([
  'unverified', 'reported', 'acknowledged', 'verified', 'assigned',
  'responders_notified', 'dispatch_ready', 'dispatched', 'en_route',
  'arrived', 'contained', 'resolved', 'closed',
]);

function boundedText(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max
    && ![...value].some((character) => {
      const code = character.charCodeAt(0);
      return code <= 31 || code >= 127 && code <= 159;
    });
}

/** Whitelist and validate the server response; never pass raw callable data to UI. */
export function parsePublicIncidentSummary(value: unknown, expectedId: string): PublicIncidentSummary {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('incident_summary_response_invalid');
  }
  const candidate = value as Record<string, unknown>;
  if (!boundedText(candidate.id, 160) || candidate.id !== expectedId) {
    throw new Error('incident_summary_response_invalid');
  }

  const summary: PublicIncidentSummary = { id: candidate.id };
  if (candidate.title !== undefined) {
    if (!boundedText(candidate.title, 120)) throw new Error('incident_summary_response_invalid');
    summary.title = candidate.title;
  }
  if (candidate.city !== undefined) {
    if (!boundedText(candidate.city, 80)) throw new Error('incident_summary_response_invalid');
    summary.city = candidate.city;
  }
  if (candidate.severity !== undefined) {
    if (typeof candidate.severity !== 'string' || !SEVERITIES.has(candidate.severity as IncidentSummarySeverity)) {
      throw new Error('incident_summary_response_invalid');
    }
    summary.severity = candidate.severity as IncidentSummarySeverity;
  }
  if (candidate.status !== undefined) {
    if (typeof candidate.status !== 'string' || !STATUSES.has(candidate.status as IncidentSummaryStatus)) {
      throw new Error('incident_summary_response_invalid');
    }
    summary.status = candidate.status as IncidentSummaryStatus;
  }
  if (candidate.incidentDate !== undefined) {
    if (typeof candidate.incidentDate !== 'string' || !Number.isFinite(Date.parse(candidate.incidentDate))) {
      throw new Error('incident_summary_response_invalid');
    }
    summary.incidentDate = new Date(candidate.incidentDate).toISOString();
  }
  return summary;
}

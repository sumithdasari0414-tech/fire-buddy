export interface PublicIncidentSummary {
  incidentId: string;
  status: string;
}

/** Validate the minimal response expected from the authenticated callable. */
export function parsePublicIncidentSummary(value: unknown, expectedIncidentId: string): PublicIncidentSummary {
  if (!value || typeof value !== 'object') throw new Error('Invalid incident summary');
  const record = value as Record<string, unknown>;
  if (record.incidentId !== expectedIncidentId || typeof record.status !== 'string') {
    throw new Error('Invalid incident summary');
  }
  return { incidentId: expectedIncidentId, status: record.status };
}



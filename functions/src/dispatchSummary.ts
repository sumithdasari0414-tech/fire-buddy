export const DISPATCH_STATUSES = [
  'pending', 'assigned', 'en_route', 'arrived', 'completed', 'cancelled', 'unknown',
] as const;
export type PublicDispatchStatus = (typeof DISPATCH_STATUSES)[number];

export interface PublicDispatchSummary {
  id: string;
  status: PublicDispatchStatus;
  createdAt?: string;
}

function parseDate(value: unknown): string | null {
  let parsed: Date | null = null;
  if (value instanceof Date) parsed = value;
  else if (typeof value === 'string') parsed = new Date(value);
  else if (value && typeof value === 'object' && 'toDate' in value
    && typeof (value as { toDate?: unknown }).toDate === 'function') {
    try {
      parsed = (value as { toDate: () => Date }).toDate();
    } catch {
      return null;
    }
  }
  return parsed instanceof Date && Number.isFinite(parsed.getTime())
    ? parsed.toISOString()
    : null;
}

/**
 * Minimal dispatch DTO. Never expose responder identity, vehicle, route,
 * precise location, contact details, incident narrative or raw document data.
 */
export function toPublicDispatchSummary(
  id: string,
  data: Record<string, unknown>,
): PublicDispatchSummary {
  const rawStatus = data.status;
  const status = typeof rawStatus === 'string'
    && (DISPATCH_STATUSES as readonly string[]).includes(rawStatus.toLowerCase())
    ? rawStatus.toLowerCase() as PublicDispatchStatus
    : 'unknown';
  const createdAt = parseDate(data['created at'] ?? data.createdAt);
  return {
    id,
    status,
    ...(createdAt ? { createdAt } : {}),
  };
}

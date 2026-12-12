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
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  if (typeof value === 'string') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }
  if (value && typeof value === 'object' && 'toDate' in value
    && typeof (value as { toDate?: unknown }).toDate === 'function') {
    const parsed = (value as { toDate: () => Date }).toDate();
    return parsed instanceof Date && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : null;
  }
  return null;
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

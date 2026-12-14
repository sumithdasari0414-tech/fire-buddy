/** Minimal vehicle directory projection; never expose live location or crew data. */
export interface PublicVehicleSummary {
  id: string;
  label?: string;
  status?: 'available' | 'assigned' | 'out_of_service' | 'unknown';
}

const allowedStatuses = new Set(['available', 'assigned', 'out_of_service']);

function boundedText(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  // Strip C0/C1 control characters before applying the output bound. This
  // prevents multiline/control payloads from reaching UI labels or logs.
  // eslint-disable-next-line no-control-regex
  const normalized = value.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim();
  return normalized.length > 0 && normalized.length <= max ? normalized : undefined;
}

export function toPublicVehicleSummary(id: string, data: Record<string, unknown>): PublicVehicleSummary {
  const summary: PublicVehicleSummary = { id };
  const label = boundedText(data.label ?? data.callSign, 40);
  if (label) summary.label = label;
  if (typeof data.status === 'string') {
    summary.status = allowedStatuses.has(data.status) ? data.status as PublicVehicleSummary['status'] : 'unknown';
  }
  return summary;
}

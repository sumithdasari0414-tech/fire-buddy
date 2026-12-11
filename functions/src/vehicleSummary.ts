/** Minimal vehicle directory projection; never expose live location or crew data. */
export interface PublicVehicleSummary {
  id: string;
  label?: string;
  status?: 'available' | 'assigned' | 'out_of_service' | 'unknown';
}

const allowedStatuses = new Set(['available', 'assigned', 'out_of_service']);

function boundedText(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= max ? trimmed : undefined;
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

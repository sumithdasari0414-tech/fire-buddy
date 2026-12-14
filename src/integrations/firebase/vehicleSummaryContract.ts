export interface PublicVehicleSummary {
  id: string;
  label?: string;
  status?: 'available' | 'assigned' | 'out_of_service' | 'unknown';
}

const statuses = new Set(['available', 'assigned', 'out_of_service', 'unknown']);

function boundedText(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max
    && ![...value].some((character) => {
      const code = character.charCodeAt(0);
      return code <= 31 || code >= 127 && code <= 159;
    });
}

export function parsePublicVehicleSummary(value: unknown, expectedId: string): PublicVehicleSummary {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('vehicle_summary_response_invalid');
  }
  const candidate = value as Record<string, unknown>;
  if (!boundedText(candidate.id, 160) || candidate.id !== expectedId) {
    throw new Error('vehicle_summary_response_invalid');
  }
  const summary: PublicVehicleSummary = { id: candidate.id };
  if (candidate.label !== undefined) {
    if (!boundedText(candidate.label, 40)) throw new Error('vehicle_summary_response_invalid');
    summary.label = candidate.label;
  }
  if (candidate.status !== undefined) {
    if (typeof candidate.status !== 'string' || !statuses.has(candidate.status)) {
      throw new Error('vehicle_summary_response_invalid');
    }
    summary.status = candidate.status as PublicVehicleSummary['status'];
  }
  return summary;
}

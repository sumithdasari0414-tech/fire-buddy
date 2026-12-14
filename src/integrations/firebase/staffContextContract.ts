export type StaffRole = 'viewer' | 'responder' | 'dispatcher' | 'admin';

export interface PublicStaffContext {
  uid: string;
  organizationId: string;
  role: StaffRole;
  stationIds: string[];
}

const STAFF_ROLES = new Set<StaffRole>(['viewer', 'responder', 'dispatcher', 'admin']);

function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 256
    && ![...value].some((character) => {
      const code = character.charCodeAt(0);
      return code <= 31 || code >= 127 && code <= 159;
    });
}

/**
 * Treat callable responses as untrusted input even though the endpoint is
 * authenticated. Reject malformed or over-broad response payloads.
 */
export function parsePublicStaffContext(value: unknown): PublicStaffContext {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('staff_context_response_invalid');
  }

  const candidate = value as Record<string, unknown>;
  if (
    !nonEmptyString(candidate.uid) ||
    !nonEmptyString(candidate.organizationId) ||
    typeof candidate.role !== 'string' ||
    !STAFF_ROLES.has(candidate.role as StaffRole) ||
    !Array.isArray(candidate.stationIds) ||
    candidate.stationIds.length > 100 ||
    !candidate.stationIds.every(nonEmptyString)
  ) {
    throw new Error('staff_context_response_invalid');
  }

  const stationIds = [...new Set(candidate.stationIds as string[])];
  if (stationIds.length !== candidate.stationIds.length) {
    throw new Error('staff_context_response_invalid');
  }

  // Whitelist fields rather than returning arbitrary server payload properties.
  return {
    uid: candidate.uid,
    organizationId: candidate.organizationId,
    role: candidate.role as StaffRole,
    stationIds,
  };
}

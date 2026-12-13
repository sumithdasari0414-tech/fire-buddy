/**
 * Runtime validation for a membership document read by a trusted server.
 *
 * This parser does not select the Firestore document or prove its provenance.
 * The caller must obtain the document through a server-controlled lookup path
 * and pass the authenticated UID as expectedUid. No request-body fields belong
 * in this function.
 */
import {
  BACKEND_STAFF_ROLES,
  type BackendStaffRole,
  type CanonicalStaffMembership,
} from './staffAuthorization';

export type MembershipParseFailure =
  | 'membership_document_missing'
  | 'membership_uid_mismatch'
  | 'membership_fields_invalid'
  | 'membership_role_invalid'
  | 'membership_status_invalid'
  | 'membership_station_scope_invalid';

export type MembershipParseResult =
  | { valid: true; membership: CanonicalStaffMembership }
  | { valid: false; reason: MembershipParseFailure };

function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function hasOwn(data: Record<string, unknown>, field: string): boolean {
  return Object.prototype.hasOwnProperty.call(data, field);
}

function validDocumentId(value: string, allowSurroundingWhitespace = false): boolean {
  const normalized = value.trim();
  if (normalized.length === 0 || normalized.length > 128 || normalized.includes('/')) return false;
  if (!allowSurroundingWhitespace && normalized !== value) return false;
  return ![...value].some((character) => {
    const code = character.charCodeAt(0);
    return code <= 31 || code >= 127 && code <= 159;
  });
}

export function parseCanonicalStaffMembership(
  expectedUid: string,
  raw: unknown,
): MembershipParseResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, reason: 'membership_document_missing' };
  }

  const data = raw as Record<string, unknown>;
  if (!nonEmptyString(expectedUid) || !validDocumentId(expectedUid)
    || !hasOwn(data, 'uid') || !nonEmptyString(data.uid) || !validDocumentId(data.uid)
    || data.uid !== expectedUid) {
    return { valid: false, reason: 'membership_uid_mismatch' };
  }
  if (!hasOwn(data, 'organizationId') || !nonEmptyString(data.organizationId)
    || !validDocumentId(data.organizationId, true)) {
    return { valid: false, reason: 'membership_fields_invalid' };
  }
  if (!hasOwn(data, 'role') || typeof data.role !== 'string'
    || !BACKEND_STAFF_ROLES.includes(data.role as BackendStaffRole)) {
    return { valid: false, reason: 'membership_role_invalid' };
  }
  if (!hasOwn(data, 'status') || (data.status !== 'active'
    && data.status !== 'suspended' && data.status !== 'revoked')) {
    return { valid: false, reason: 'membership_status_invalid' };
  }
  if (!hasOwn(data, 'stationIds') || !Array.isArray(data.stationIds)
    || data.stationIds.some((stationId) => !nonEmptyString(stationId)
      || !validDocumentId(stationId, true))) {
    return { valid: false, reason: 'membership_station_scope_invalid' };
  }

  return {
    valid: true,
    membership: {
      uid: data.uid,
      organizationId: data.organizationId.trim(),
      role: data.role as BackendStaffRole,
      status: data.status,
      stationIds: [...new Set((data.stationIds as string[]).map((stationId) => stationId.trim()))],
    },
  };
}

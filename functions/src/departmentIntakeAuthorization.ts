/**
 * Pure authorization policy for the future department-specific citizen SOS
 * intake projection. This is deliberately not wired to a callable or queue.
 *
 * It accepts only server-resolved canonical membership/resource documents.
 * No browser-supplied department, station, role, or capability is trusted.
 * Until membership schema and jurisdiction ownership are formally approved,
 * callers must not grant the capability and unassigned reports stay hidden.
 */
import {
  DEPARTMENT_OPERATIONAL_CAPABILITIES,
  type DepartmentCapabilityGrant,
  type DepartmentOperationalCapability,
} from './staffAuthorization';

export type DepartmentIntakeCapability = DepartmentOperationalCapability;

export interface DepartmentIntakeMembership {
  uid: string;
  organizationId: string;
  status: 'active' | 'suspended' | 'revoked';
  capabilities: readonly DepartmentCapabilityGrant[];
  stationIds: readonly string[];
}

export interface DepartmentIntakeIncident {
  organizationId: string | null;
  stationId: string | null;
  source: string;
  routingStatus: string;
}

export type DepartmentIntakeDecision =
  | { allowed: true; organizationId: string }
  | { allowed: false; reason:
      | 'identity_mismatch'
      | 'membership_inactive'
      | 'membership_invalid'
      | 'capability_missing'
      | 'incident_not_department_owned'
      | 'incident_not_unassigned_citizen_sos'
    };

/**
 * A queue reader must have an explicit capability on an active membership
 * and the report must already have trusted department ownership. Null
 * organization/station values are never wildcards.
 */
export function authorizeDepartmentCentralIntakeRead(input: {
  authenticatedUid: string;
  membership: DepartmentIntakeMembership | null;
  incident: DepartmentIntakeIncident;
  requiredCapability?: DepartmentIntakeCapability;
}): DepartmentIntakeDecision {
  if (!input || typeof input !== 'object') {
    return { allowed: false, reason: 'identity_mismatch' };
  }
  const membership = input.membership;
  if (!membership || typeof input.authenticatedUid !== 'string' ||
      membership.uid !== input.authenticatedUid) {
    return { allowed: false, reason: 'identity_mismatch' };
  }
  if (membership.status !== 'active') {
    return { allowed: false, reason: 'membership_inactive' };
  }
  if (!validId(membership.uid) || !validId(membership.organizationId) ||
      !Array.isArray(membership.capabilities) ||
      !Array.isArray(membership.stationIds) ||
      membership.stationIds.some((stationId) => !validId(stationId))) {
    return { allowed: false, reason: 'membership_invalid' };
  }
  const seen = new Set<string>();
  for (const grant of membership.capabilities) {
    if (!grant || typeof grant !== 'object' || Array.isArray(grant) ||
        Object.keys(grant).sort().join(',') !== 'capability,organizationId' ||
        !DEPARTMENT_OPERATIONAL_CAPABILITIES.includes(grant.capability) ||
        grant.organizationId !== membership.organizationId ||
        seen.has(grant.capability)) {
      return { allowed: false, reason: 'membership_invalid' };
    }
    seen.add(grant.capability);
  }
  const requiredCapability = input.requiredCapability ?? 'citizen_sos_intake_view';
  if (!DEPARTMENT_OPERATIONAL_CAPABILITIES.includes(requiredCapability)) {
    return { allowed: false, reason: 'capability_missing' };
  }
  if (!membership.capabilities.some((grant) =>
    grant.capability === requiredCapability &&
    grant.organizationId === membership.organizationId)) {
    return { allowed: false, reason: 'capability_missing' };
  }
  if (!input.incident || typeof input.incident !== 'object' ||
      Array.isArray(input.incident) ||
      (input.incident.organizationId !== null && !validId(input.incident.organizationId)) ||
      (input.incident.stationId !== null && !validId(input.incident.stationId)) ||
      typeof input.incident.source !== 'string' ||
      typeof input.incident.routingStatus !== 'string') {
    return { allowed: false, reason: 'incident_not_unassigned_citizen_sos' };
  }
  if (input.incident.organizationId !== membership.organizationId) {
    return { allowed: false, reason: 'incident_not_department_owned' };
  }
  if (input.incident.source !== 'citizen_sos' ||
      input.incident.routingStatus !== 'unassigned' ||
      input.incident.stationId !== null) {
    return { allowed: false, reason: 'incident_not_unassigned_citizen_sos' };
  }
  return { allowed: true, organizationId: membership.organizationId };
}

export function authorizeStationIncidentRead(input: {
  authenticatedUid: string;
  membership: DepartmentIntakeMembership | null;
  incident: DepartmentIntakeIncident;
  stationIds: readonly string[];
}): boolean {
  if (!input || typeof input !== 'object') return false;
  const membership = input.membership;
  if (!membership || membership.uid !== input.authenticatedUid ||
      membership.status !== 'active' || !validId(membership.uid) ||
      !validId(membership.organizationId) ||
      !Array.isArray(membership.stationIds) ||
      !membership.stationIds.every((stationId) => validId(stationId)) ||
      !Array.isArray(input.stationIds) ||
      !input.stationIds.every((stationId) =>
        validId(stationId) && membership.stationIds.includes(stationId))) {
    return false;
  }
  return !!input.incident && typeof input.incident === 'object' && !Array.isArray(input.incident) &&
    input.incident.organizationId === membership.organizationId &&
    typeof input.incident.stationId === 'string' &&
    validId(input.incident.stationId) &&
    membership.stationIds.includes(input.incident.stationId) &&
    input.stationIds.includes(input.incident.stationId);
}

function validId(value: unknown): value is string {
  return typeof value === 'string' &&
    /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(value);
}

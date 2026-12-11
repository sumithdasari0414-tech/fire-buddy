/**
 * Pure cross-record consistency checks for use by trusted server handlers.
 *
 * These checks establish identifier/scope consistency only. They do not
 * authenticate callers, prove that records were issued by trusted systems,
 * or replace Firestore rules / server-side authorization.
 */
export interface OperationalLinkRecord {
  id?: unknown;
  organizationId?: unknown;
  stationId?: unknown;
  incidentId?: unknown;
  assignedIncidentId?: unknown;
  vehicleId?: unknown;
}

export interface LinkValidationResult {
  valid: boolean;
  issues: string[];
}

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function result(issues: string[]): LinkValidationResult {
  return { valid: issues.length === 0, issues };
}

/** An incident must explicitly name a station in the same organization. */
export function validateIncidentStationLink(
  incident: OperationalLinkRecord,
  station: OperationalLinkRecord,
): LinkValidationResult {
  const issues: string[] = [];
  if (!nonEmpty(incident.id)) issues.push('incident_id_missing');
  if (!nonEmpty(station.id)) issues.push('station_id_missing');
  if (!nonEmpty(incident.organizationId)) issues.push('incident_organization_missing');
  if (!nonEmpty(station.organizationId)) issues.push('station_organization_missing');
  if (!nonEmpty(incident.stationId)) issues.push('incident_station_missing');
  if (nonEmpty(incident.stationId) && nonEmpty(station.id) && incident.stationId !== station.id) {
    issues.push('incident_station_mismatch');
  }
  if (nonEmpty(incident.organizationId) && nonEmpty(station.organizationId)
    && incident.organizationId !== station.organizationId) {
    issues.push('organization_mismatch');
  }
  return result(issues);
}

/**
 * A dispatch must point to the supplied incident and station, and all records
 * must share an explicit organization. If a vehicle is supplied, its station
 * and incident assignment must also match exactly.
 */
export function validateDispatchRecordLinks(
  dispatch: OperationalLinkRecord,
  incident: OperationalLinkRecord,
  station: OperationalLinkRecord,
  vehicle?: OperationalLinkRecord | null,
): LinkValidationResult {
  const issues: string[] = [];
  if (!nonEmpty(dispatch.id)) issues.push('dispatch_id_missing');
  if (!nonEmpty(dispatch.incidentId)) issues.push('dispatch_incident_missing');
  if (!nonEmpty(dispatch.stationId)) issues.push('dispatch_station_missing');
  if (!nonEmpty(incident.id)) issues.push('incident_id_missing');
  if (!nonEmpty(station.id)) issues.push('station_id_missing');

  if (nonEmpty(dispatch.incidentId) && nonEmpty(incident.id) && dispatch.incidentId !== incident.id) {
    issues.push('dispatch_incident_mismatch');
  }
  if (nonEmpty(dispatch.stationId) && nonEmpty(station.id) && dispatch.stationId !== station.id) {
    issues.push('dispatch_station_mismatch');
  }
  if (!nonEmpty(incident.stationId)) issues.push('incident_station_missing');
  else if (nonEmpty(station.id) && incident.stationId !== station.id) issues.push('incident_station_mismatch');

  const organizationIds = [dispatch.organizationId, incident.organizationId, station.organizationId];
  if (organizationIds.some((value) => !nonEmpty(value))) issues.push('organization_scope_missing');
  else if (new Set(organizationIds as string[]).size !== 1) issues.push('organization_mismatch');

  const dispatchHasVehicle = nonEmpty(dispatch.vehicleId);
  if (dispatchHasVehicle && !vehicle) issues.push('dispatch_vehicle_unresolved');
  if (!dispatchHasVehicle && vehicle) issues.push('unexpected_vehicle_reference');

  if (vehicle) {
    if (!nonEmpty(vehicle.id)) issues.push('vehicle_id_missing');
    else if (dispatchHasVehicle && vehicle.id !== dispatch.vehicleId) issues.push('dispatch_vehicle_mismatch');
    if (!nonEmpty(vehicle.stationId)) issues.push('vehicle_station_missing');
    else if (nonEmpty(station.id) && vehicle.stationId !== station.id) issues.push('vehicle_station_mismatch');
    if (!nonEmpty(vehicle.assignedIncidentId)) issues.push('vehicle_incident_assignment_missing');
    else if (nonEmpty(incident.id) && vehicle.assignedIncidentId !== incident.id) {
      issues.push('vehicle_incident_assignment_mismatch');
    }
    if (!nonEmpty(vehicle.organizationId)) issues.push('vehicle_organization_missing');
    else if (nonEmpty(incident.organizationId) && vehicle.organizationId !== incident.organizationId) {
      issues.push('vehicle_organization_mismatch');
    }
  }

  return result(issues);
}

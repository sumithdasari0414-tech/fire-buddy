import { describe, expect, it } from 'vitest';
import {
  validateDispatchRecordLinks,
  validateIncidentStationLink,
} from '@/integrations/firebase/recordIntegrity';

const incident = { id: 'incident-1', organizationId: 'org-1', stationId: 'station-1' };
const station = { id: 'station-1', organizationId: 'org-1' };
const dispatch = {
  id: 'dispatch-1', organizationId: 'org-1',
  incidentId: 'incident-1', stationId: 'station-1',
};
const dispatchWithVehicle = { ...dispatch, vehicleId: 'vehicle-1' };
const vehicle = {
  id: 'vehicle-1', organizationId: 'org-1',
  stationId: 'station-1', assignedIncidentId: 'incident-1',
};

describe('operational cross-record consistency', () => {
  it('accepts an incident explicitly linked to a station in the same organization', () => {
    expect(validateIncidentStationLink(incident, station)).toEqual({ valid: true, issues: [] });
  });

  it('rejects missing station and organization scope on an incident', () => {
    const result = validateIncidentStationLink(
      { id: 'incident-1', organizationId: '', stationId: '' },
      { id: 'station-1', organizationId: 'org-1' },
    );
    expect(result.valid).toBe(false);
    expect(result.issues).toContain('incident_organization_missing');
    expect(result.issues).toContain('incident_station_missing');
  });

  it('rejects incident references that point to a different station or organization', () => {
    const result = validateIncidentStationLink(
      { ...incident, stationId: 'station-other', organizationId: 'org-other' },
      station,
    );
    expect(result.issues).toContain('incident_station_mismatch');
    expect(result.issues).toContain('organization_mismatch');
  });

  it('accepts dispatch, incident, station and optional vehicle when every link matches', () => {
    expect(validateDispatchRecordLinks(dispatchWithVehicle, incident, station, vehicle))
      .toEqual({ valid: true, issues: [] });
  });

  it('rejects a dispatch linked to a different incident or station', () => {
    const result = validateDispatchRecordLinks(
      { ...dispatch, incidentId: 'incident-other', stationId: 'station-other' },
      incident, station,
    );
    expect(result.issues).toContain('dispatch_incident_mismatch');
    expect(result.issues).toContain('dispatch_station_mismatch');
  });

  it('rejects cross-organization dispatch references', () => {
    const result = validateDispatchRecordLinks(
      { ...dispatch, organizationId: 'org-other' }, incident, station,
    );
    expect(result.issues).toContain('organization_mismatch');
  });

  it('rejects absent organization scope instead of inferring it', () => {
    const result = validateDispatchRecordLinks(
      { ...dispatch, organizationId: undefined }, incident, station,
    );
    expect(result.issues).toContain('organization_scope_missing');
  });


  it('rejects a dispatch vehicle id when the vehicle record was not resolved', () => {
    const result = validateDispatchRecordLinks(
      dispatchWithVehicle, incident, station,
    );
    expect(result.issues).toContain('dispatch_vehicle_unresolved');
  });

  it('rejects a supplied vehicle whose id differs from the dispatch reference', () => {
    const result = validateDispatchRecordLinks(
      dispatchWithVehicle, incident, station,
      { ...vehicle, id: 'vehicle-other' },
    );
    expect(result.issues).toContain('dispatch_vehicle_mismatch');
  });

  it('rejects a vehicle assigned to another station or incident', () => {
    const result = validateDispatchRecordLinks(
      dispatchWithVehicle, incident, station,
      { ...vehicle, stationId: 'station-other', assignedIncidentId: 'incident-other' },
    );
    expect(result.issues).toContain('vehicle_station_mismatch');
    expect(result.issues).toContain('vehicle_incident_assignment_mismatch');
  });

  it('rejects an unassigned vehicle supplied to a dispatch validation', () => {
    const result = validateDispatchRecordLinks(
      dispatchWithVehicle, incident, station,
      { ...vehicle, assignedIncidentId: '' },
    );
    expect(result.issues).toContain('unexpected_vehicle_reference');
    expect(result.issues).toContain('vehicle_incident_assignment_missing');
  });
});

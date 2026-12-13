import { describe, expect, it } from 'vitest';
import { toPublicIncidentSummary } from '../../functions/src/incidentSummary';
import { toPublicStationSummary } from '../../functions/src/stationSummary';
import { toPublicVehicleSummary } from '../../functions/src/vehicleSummary';
import { toPublicAlertSummary } from '../../functions/src/alertSummary';

describe('public summary text normalization', () => {
  it('removes C0 and C1 control characters from incident labels', () => {
    expect(toPublicIncidentSummary('incident-1', {
      title: '  Warehouse\\nfire\\u0085  ',
      city: 'Pune\\tCentral',
    })).toEqual({
      id: 'incident-1',
      title: 'Warehousefire',
      city: 'PuneCentral',
    });
  });

  it('removes control characters from station directory labels', () => {
    expect(toPublicStationSummary('station-1', {
      name: 'Station\\u001bOne',
      city: 'Hyderabad\\u009f',
    })).toEqual({ id: 'station-1', name: 'StationOne', city: 'Hyderabad' });
  });

  it('removes control characters from vehicle labels without changing status policy', () => {
    expect(toPublicVehicleSummary('vehicle-1', {
      label: 'Engine\\r\\n 12',
      status: 'available',
    })).toEqual({ id: 'vehicle-1', label: 'Engine 12', status: 'available' });
  });

  it('removes control characters from alert labels', () => {
    expect(toPublicAlertSummary('alert-1', {
      title: 'Road\\u0000 closure',
      city: 'Secunderabad\\u007f',
    })).toEqual({ id: 'alert-1', title: 'Road closure', city: 'Secunderabad' });
  });
});

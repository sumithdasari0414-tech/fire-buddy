import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/firebase/client', () => ({ db: {}, isFirebaseConfigured: true }));

import { setIncidentStatus } from '@/integrations/firebase/lifecycle';
import {
  approveDispatch,
  attachExternalReference,
  completeDispatch,
  rejectDispatch,
  requestDispatch,
  type DispatchRecord,
} from '@/integrations/firebase/dispatches';
import { reportVehicleLocation, setVehicleStatus } from '@/integrations/firebase/vehicles';

const blockedMessage =
  'Operational incident, dispatch, and responder updates are disabled in this non-operational demonstration.';

const syntheticDispatch = {
  id: 'synthetic-dispatch-001',
  incidentId: 'synthetic-incident-001',
  incidentLocation: null,
  stationId: 'synthetic-station-001',
  stationName: 'Synthetic station',
  vehicleId: 'synthetic-vehicle-001',
  vehicleCallsign: 'TEST-01',
  status: 'approved',
  dispatcherAction: 'approved',
  dispatcherId: 'synthetic-dispatcher',
  requestedBy: 'synthetic-operator',
  requestedAt: null,
  decidedAt: null,
  decisionNote: null,
  externalReference: null,
  history: [],
} as DispatchRecord;

describe('non-operational demo write boundary', () => {
  it('blocks incident lifecycle writes even when Firebase is configured', async () => {
    await expect(setIncidentStatus('synthetic-incident-001', 'acknowledged'))
      .rejects.toThrow(blockedMessage);
  });

  it('blocks every dispatch mutation before any Firestore operation', async () => {
    await expect(requestDispatch({
      incidentId: 'synthetic-incident-001',
      incidentLocation: null,
      stationId: 'synthetic-station-001',
      stationName: 'Synthetic station',
      requestedBy: 'synthetic-operator',
    })).rejects.toThrow(blockedMessage);

    await expect(approveDispatch(syntheticDispatch, 'synthetic-dispatcher'))
      .rejects.toThrow(blockedMessage);
    await expect(rejectDispatch(syntheticDispatch, 'synthetic-dispatcher'))
      .rejects.toThrow(blockedMessage);
    await expect(completeDispatch(syntheticDispatch, 'synthetic-dispatcher'))
      .rejects.toThrow(blockedMessage);
    await expect(attachExternalReference('synthetic-dispatch-001', 'TEST-REF', 'synthetic-system'))
      .rejects.toThrow(blockedMessage);
  });

  it('blocks responder GPS and vehicle-status writes even when Firebase is configured', async () => {
    await expect(reportVehicleLocation('synthetic-vehicle-001', { lat: 17.38, lng: 78.48 }))
      .rejects.toThrow(blockedMessage);
    await expect(setVehicleStatus('synthetic-vehicle-001', 'acknowledged'))
      .rejects.toThrow(blockedMessage);
  });
});

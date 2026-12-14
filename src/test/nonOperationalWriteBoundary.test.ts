import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const firebaseMutationMocks = vi.hoisted(() => ({
  addDoc: vi.fn(), collection: vi.fn(() => ({})), deleteDoc: vi.fn(), doc: vi.fn(() => ({})), getDoc: vi.fn(),
  serverTimestamp: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(),
}));

vi.mock('@/integrations/firebase/client', () => ({ db: {}, firebaseApp: {}, isFirebaseConfigured: true }));
vi.mock('firebase/firestore', () => ({
  GeoPoint: class GeoPoint {},
  Timestamp: { now: vi.fn(), fromDate: vi.fn() },
  addDoc: firebaseMutationMocks.addDoc,
  arrayUnion: vi.fn(),
  collection: firebaseMutationMocks.collection,
  deleteDoc: firebaseMutationMocks.deleteDoc,
  doc: firebaseMutationMocks.doc,
  getDoc: firebaseMutationMocks.getDoc,
  onSnapshot: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(() => ({})),
  serverTimestamp: firebaseMutationMocks.serverTimestamp,
  setDoc: firebaseMutationMocks.setDoc,
  updateDoc: firebaseMutationMocks.updateDoc,
}));
vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(() => ({})),
  onAuthStateChanged: vi.fn(),
  signInAnonymously: vi.fn(),
}));

import { setIncidentStatus } from '@/integrations/firebase/lifecycle';
import { ingestFirmsDetections, storeDetections } from '@/integrations/firebase/firms';
import {
  approveDispatch,
  attachExternalReference,
  completeDispatch,
  rejectDispatch,
  requestDispatch,
  type DispatchRecord,
} from '@/integrations/firebase/dispatches';
import { reportVehicleLocation, setVehicleStatus } from '@/integrations/firebase/vehicles';
import { addContact, removeContact, updateContact } from '@/integrations/firebase/contacts';
import { saveEmergencyServices } from '@/integrations/firebase/emergencyServices';
import { createStationAlert, type VerifiedStation } from '@/integrations/firebase/stations';

beforeEach(() => vi.clearAllMocks());

afterEach(() => {
  expect(firebaseMutationMocks.collection).not.toHaveBeenCalled();
  expect(firebaseMutationMocks.addDoc).not.toHaveBeenCalled();
  expect(firebaseMutationMocks.deleteDoc).not.toHaveBeenCalled();
  expect(firebaseMutationMocks.doc).not.toHaveBeenCalled();
  expect(firebaseMutationMocks.getDoc).not.toHaveBeenCalled();
  expect(firebaseMutationMocks.serverTimestamp).not.toHaveBeenCalled();
  expect(firebaseMutationMocks.setDoc).not.toHaveBeenCalled();
  expect(firebaseMutationMocks.updateDoc).not.toHaveBeenCalled();
  vi.clearAllMocks();
});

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

  it('blocks NASA FIRMS persistence and ingestion before any provider or Firestore work', async () => {
    await expect(storeDetections([])).rejects.toThrow(blockedMessage);
    await expect(ingestFirmsDetections()).rejects.toThrow(blockedMessage);
  });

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

  it('blocks station alerts and nearby-facility cache writes in the demo', async () => {
    const station = {
      id: 'synthetic-station-001',
      name: 'Synthetic station',
      location: { lat: 17.38, lng: 78.48 },
      address: 'Synthetic address',
      phone: '0000000000',
      engines: null,
      ambulances: null,
      status: 'operational',
      verified: true,
    } as VerifiedStation;

    await expect(createStationAlert({
      incidentId: 'synthetic-incident-001',
      station,
      location: { lat: 17.38, lng: 78.48 },
      severity: 'low',
    })).rejects.toThrow(blockedMessage);

    await expect(saveEmergencyServices([{
      id: 'synthetic-place-001',
      name: 'Synthetic facility',
      category: 'test',
      location: { lat: 17.38, lng: 78.48 },
    }])).rejects.toThrow(blockedMessage);
  });

  it('blocks personal emergency-contact storage changes in the demo', async () => {
    await expect(addContact('synthetic-user', {
      name: 'Synthetic contact',
      phone: '0000000000',
      source: 'manual',
    })).rejects.toThrow(blockedMessage);

    await expect(updateContact('synthetic-contact', {
      name: 'Synthetic contact',
      phone: '0000000000',
    })).rejects.toThrow(blockedMessage);

    await expect(removeContact('synthetic-contact')).rejects.toThrow(blockedMessage);
  });

  it('blocks responder GPS and vehicle-status writes even when Firebase is configured', async () => {
    await expect(reportVehicleLocation('synthetic-vehicle-001', { lat: 17.38, lng: 78.48 }))
      .rejects.toThrow(blockedMessage);
    await expect(setVehicleStatus('synthetic-vehicle-001', 'acknowledged'))
      .rejects.toThrow(blockedMessage);
  });
});

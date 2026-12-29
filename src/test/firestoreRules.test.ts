// @vitest-environment node
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  GeoPoint,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';

const projectId = 'demo-firebuddy-rules';
let testEnv: RulesTestEnvironment;

function staff(role: 'viewer' | 'responder' | 'dispatcher' | 'admin', uid = `${role}-1`) {
  return testEnv.authenticatedContext(uid, {
    role,
    email_verified: true,
    firebase: { sign_in_provider: 'password' },
  }).firestore();
}

async function seed(path: string, id: string, data: Record<string, unknown>) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), path, id), data);
  });
}

describe('proposed Firestore security rules', () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId,
      firestore: { rules: readFileSync('firestore.rules.proposed', 'utf8') },
    });
  });

  beforeEach(async () => testEnv.clearFirestore());
  afterAll(async () => testEnv.cleanup());

  it('denies anonymous and unassigned users operational reads and writes', async () => {
    await seed('incidents', 'incident-1', { status: 'unverified' });
    const anonymousDb = testEnv.unauthenticatedContext().firestore();
    const unassignedDb = testEnv.authenticatedContext('unassigned-user').firestore();

    await assertFails(getDoc(doc(anonymousDb, 'incidents', 'incident-1')));
    await assertFails(getDocs(collection(unassignedDb, 'incidents')));
    await assertFails(setDoc(doc(unassignedDb, 'stations', 'station-1'), { name: 'Untrusted' }));
  });

  it('keeps provenance sources server-managed and station writes admin-only', async () => {
    await seed('sources', 'source-1', { name: 'Trusted sensor feed' });
    const viewerDb = staff('viewer');
    const adminDb = staff('admin');

    await assertSucceeds(getDoc(doc(viewerDb, 'sources', 'source-1')));
    await assertFails(setDoc(doc(viewerDb, 'sources', 'source-2'), { name: 'Forged source' }));
    await assertSucceeds(setDoc(doc(adminDb, 'stations', 'station-admin'), { name: 'Verified Station' }));
    await assertFails(setDoc(doc(viewerDb, 'stations', 'station-user'), { name: 'Unverified Station' }));
  });

  it('allows assigned staff to read incidents but limits responder lifecycle transitions', async () => {
    await seed('incidents', 'incident-1', {
      status: 'unverified',
      'status updated at': new Date('2026-01-01T00:00:00Z'),
    });
    const viewerDb = staff('viewer');
    const responderDb = staff('responder');

    await assertSucceeds(getDoc(doc(viewerDb, 'incidents', 'incident-1')));
    await assertSucceeds(updateDoc(doc(responderDb, 'incidents', 'incident-1'), {
      status: 'acknowledged',
      'status updated at': serverTimestamp(),
      'acknowledged at': serverTimestamp(),
    }));
    await assertFails(updateDoc(doc(responderDb, 'incidents', 'incident-1'), {
      status: 'verified',
      'status updated at': serverTimestamp(),
    }));
  });

  it('requires dispatchers to approve a pending request without changing its owner', async () => {
    await seed('dispatches', 'dispatch-1', {
      'incident id': 'incident-1',
      'station id': 'station-1',
      status: 'pending_approval',
      'requested by': 'responder-1',
      'dispatcher id': null,
      'external reference': null,
      'requested at': new Date('2026-01-01T00:00:00Z'),
      'dispatcher action': 'requested',
      'decided at': null,
      'decision note': null,
      history: [],
    });
    const responderDb = staff('responder');
    const dispatcherDb = staff('dispatcher');

    await assertFails(updateDoc(doc(responderDb, 'dispatches', 'dispatch-1'), {
      status: 'approved', 'dispatcher id': 'responder-1',
    }));
    await assertSucceeds(updateDoc(doc(dispatcherDb, 'dispatches', 'dispatch-1'), {
      status: 'approved',
      'dispatcher id': 'dispatcher-1',
      'dispatcher action': 'approved',
      'decided at': serverTimestamp(),
    }));
    await assertFails(updateDoc(doc(dispatcherDb, 'dispatches', 'dispatch-1'), {
      'requested by': 'dispatcher-1',
    }));
  });

  it('allows a dispatcher to complete an approved dispatch', async () => {
    await seed('dispatches', 'dispatch-2', {
      'incident id': 'incident-1',
      'station id': 'station-1',
      status: 'approved',
      'requested by': 'responder-1',
      'dispatcher id': 'dispatcher-1',
      'external reference': null,
      'requested at': new Date('2026-01-01T00:00:00Z'),
      'dispatcher action': 'approved',
      'decided at': new Date('2026-01-01T00:01:00Z'),
      'decision note': null,
      history: [],
    });
    const dispatcherDb = staff('dispatcher');

    await assertSucceeds(updateDoc(doc(dispatcherDb, 'dispatches', 'dispatch-2'), {
      status: 'completed',
      'dispatcher action': 'completed',
      history: [{ action: 'completed', actor: 'dispatcher-1' }],
    }));
  });

  it('keeps external dispatch references backend-only', async () => {
    await seed('dispatches', 'dispatch-external', {
      'incident id': 'incident-1',
      'station id': 'station-1',
      status: 'approved',
      'requested by': 'responder-1',
      'dispatcher id': 'dispatcher-1',
      'external reference': null,
      'requested at': new Date('2026-01-01T00:00:00Z'),
      'dispatcher action': 'approved',
      'decided at': new Date('2026-01-01T00:01:00Z'),
      'decision note': null,
      history: [],
    });
    const dispatcherDb = staff('dispatcher');
    await assertFails(updateDoc(doc(dispatcherDb, 'dispatches', 'dispatch-external'), {
      'external reference': 'external-123',
    }));
  });

  it('keeps emergency contacts private to their owner and protects ownerUid', async () => {
    const ownerDb = testEnv.authenticatedContext('citizen-1').firestore();
    const otherDb = testEnv.authenticatedContext('citizen-2').firestore();
    const contact = doc(ownerDb, 'emergencyContacts', 'contact-1');
    await assertSucceeds(setDoc(contact, {
      ownerUid: 'citizen-1', name: 'Trusted Contact', phone: '+15551234567',
      relation: 'family', source: 'manual', createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    }));
    await assertSucceeds(getDoc(contact));
    await assertFails(getDoc(doc(otherDb, 'emergencyContacts', 'contact-1')));
    await assertFails(updateDoc(contact, { ownerUid: 'citizen-2' }));
    await assertSucceeds(updateDoc(contact, { name: 'Updated Contact', updatedAt: serverTimestamp() }));
    await assertSucceeds(deleteDoc(contact));
  });

  it('allows station alerts only from dispatchers and acknowledgement only from responders', async () => {
    const dispatcherDb = staff('dispatcher');
    const responderDb = staff('responder');
    const alert = doc(dispatcherDb, 'alerts', 'incident-1__station-1');

    await assertSucceeds(setDoc(alert, {
      'incident id': 'incident-1',
      'station id': 'station-1',
      'station name': 'Station 1',
      location: new GeoPoint(12.9, 77.6),
      status: 'notified',
      acknowledged: false,
      'created at': serverTimestamp(),
    }));
    await assertSucceeds(updateDoc(doc(responderDb, 'alerts', 'incident-1__station-1'), {
      acknowledged: true,
      status: 'acknowledged',
    }));
    await seed('alerts', 'incident-2__station-1', {
      'incident id': 'incident-2',
      'station id': 'station-1',
      'station name': 'Station 1',
      location: new GeoPoint(12.9, 77.6),
      status: 'notified',
      acknowledged: false,
      'created at': new Date('2026-01-01T00:00:00Z'),
    });
    await assertFails(updateDoc(doc(responderDb, 'alerts', 'incident-2__station-1'), {
      status: 'paged',
    }));
    await assertFails(setDoc(doc(responderDb, 'alerts', 'other-alert'), {
      status: 'notified', acknowledged: false, location: new GeoPoint(0, 0), 'created at': serverTimestamp(),
    }));
  });

  it('rejects extra dispatch fields and audit records with forged actors', async () => {
    const dispatcherDb = staff('dispatcher');
    const viewerDb = staff('viewer');
    const dispatchData = {
      'incident id': 'incident-1',
      'incident location': new GeoPoint(12.9, 77.6),
      'station id': 'station-1',
      'station name': 'Station 1',
      'vehicle id': null,
      'vehicle callsign': null,
      status: 'pending_approval',
      'dispatcher action': 'requested',
      'dispatcher id': null,
      'requested by': 'dispatcher-1',
      'requested at': serverTimestamp(),
      'decided at': null,
      'decision note': null,
      'external reference': null,
      history: [{ action: 'requested', actor: 'dispatcher-1', at: new Date(), note: '' }],
    };

    await assertFails(setDoc(doc(dispatcherDb, 'dispatches', 'dispatch-extra'), {
      ...dispatchData,
      privileged: true,
    }));
    await assertSucceeds(setDoc(doc(viewerDb, 'auditLogs', 'audit-1'), {
      action: 'incident.viewed',
      actor: 'viewer-1',
      'entity type': 'incident',
      'entity id': 'incident-1',
      detail: 'Opened incident record',
      metadata: {},
      'created at': serverTimestamp(),
    }));
    await assertFails(setDoc(doc(viewerDb, 'auditLogs', 'audit-forged'), {
      action: 'dispatch.approved',
      actor: 'dispatcher-1',
      'entity type': 'dispatch',
      'entity id': 'dispatch-1',
      detail: 'Forged action',
      metadata: {},
      'created at': serverTimestamp(),
    }));
    await assertFails(updateDoc(doc(viewerDb, 'auditLogs', 'audit-1'), { detail: 'Changed later' }));
  });

  it('validates cached emergency service fields and denies extra data', async () => {
    const responderDb = staff('responder');
    const service = {
      'place id': 'place-1',
      name: 'Fire Station',
      category: 'fire_station',
      address: null,
      phone: null,
      'maps uri': null,
      location: new GeoPoint(12.9, 77.6),
      'seen at': serverTimestamp(),
    };

    await assertSucceeds(setDoc(doc(responderDb, 'emergencyServices', 'place-1'), service));
    await assertFails(setDoc(doc(responderDb, 'emergencyServices', 'place-2'), {
      ...service,
      'place id': 'place-2',
      secret: 'unexpected',
    }));
  });

  it('limits vehicle GPS reports to the responder vehicle claim', async () => {
    await seed('vehicles', 'vehicle-1', {
      location: new GeoPoint(12.8, 77.5),
      'speed kmh': 10,
      status: 'unverified',
    });
    await seed('vehicles', 'vehicle-2', {
      location: new GeoPoint(12.8, 77.5),
      'speed kmh': 10,
      status: 'unverified',
    });
    const responderDb = testEnv.authenticatedContext('responder-1', {
      role: 'responder',
      email_verified: true,
      firebase: { sign_in_provider: 'password' },
      vehicleId: 'vehicle-1',
    }).firestore();

    await assertSucceeds(updateDoc(doc(responderDb, 'vehicles', 'vehicle-1'), {
      location: new GeoPoint(12.91, 77.61),
      'speed kmh': 42,
      'updated at': serverTimestamp(),
    }));
    await assertFails(updateDoc(doc(responderDb, 'vehicles', 'vehicle-2'), {
      location: new GeoPoint(12.91, 77.61),
      'updated at': serverTimestamp(),
    }));
    await assertFails(updateDoc(doc(responderDb, 'vehicles', 'vehicle-1'), {
      'speed kmh': 350,
      'updated at': serverTimestamp(),
    }));
  });

  it('allows dispatchers to update vehicle status with a valid lifecycle value', async () => {
    await seed('vehicles', 'vehicle-status', { status: 'verified' });
    const dispatcherDb = staff('dispatcher');

    await assertSucceeds(updateDoc(doc(dispatcherDb, 'vehicles', 'vehicle-status'), {
      status: 'dispatched',
      'updated at': serverTimestamp(),
    }));
    await assertFails(updateDoc(doc(dispatcherDb, 'vehicles', 'vehicle-status'), {
      status: 'teleported',
      'updated at': serverTimestamp(),
    }));
  });
});

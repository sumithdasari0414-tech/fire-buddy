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

  it('keeps emergency contacts private to their owner and protects ownerUid', async () => {
    const ownerDb = testEnv.authenticatedContext('citizen-1').firestore();
    const otherDb = testEnv.authenticatedContext('citizen-2').firestore();
    const contact = doc(ownerDb, 'emergencyContacts', 'contact-1');
    const createdAt = new Date('2026-01-01T00:00:00Z');

    await assertSucceeds(setDoc(contact, {
      ownerUid: 'citizen-1', name: 'Trusted Contact', phone: '+15551234567',
      relation: 'family', source: 'manual', createdAt, updatedAt: createdAt,
    }));
    await assertSucceeds(getDoc(contact));
    await assertFails(getDoc(doc(otherDb, 'emergencyContacts', 'contact-1')));
    await assertFails(updateDoc(contact, { ownerUid: 'citizen-2' }));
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
    await assertFails(setDoc(doc(responderDb, 'alerts', 'other-alert'), {
      status: 'notified', acknowledged: false, location: new GeoPoint(0, 0), 'created at': serverTimestamp(),
    }));
  });
});

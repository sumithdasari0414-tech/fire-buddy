import { readFile } from 'node:fs/promises';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  GeoPoint,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';

const projectId = 'demo-firebuddy-rules';
const rules = await readFile('firestore.rules', 'utf8');
const env = await initializeTestEnvironment({
  projectId,
  firestore: { rules },
});

const passed = [];
async function check(name, action) {
  await action();
  passed.push(name);
  console.log(`PASS: ${name}`);
}

try {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'incidents/incident-1'), {
      status: 'unverified',
      'status updated at': new Date('2026-01-01T00:00:00.000Z'),
      severity: 'high',
      title: 'Synthetic test incident',
    });
    await setDoc(doc(db, 'dispatches/dispatch-1'), {
      status: 'pending_approval',
      'requested by': 'responder-1',
      'dispatcher id': null,
      'external reference': null,
      'requested at': new Date('2026-01-01T00:00:00.000Z'),
    });
    await setDoc(doc(db, 'vehicles/vehicle-1'), { location: new GeoPoint(17.3, 78.4), 'updated at': new Date('2026-01-01T00:00:00.000Z') });
    await setDoc(doc(db, 'vehicles/vehicle-2'), { location: new GeoPoint(17.3, 78.4), 'updated at': new Date('2026-01-01T00:00:00.000Z') });
    await setDoc(doc(db, 'emergencyContacts/contact-1'), {
      ownerUid: 'owner-1',
      name: 'Synthetic contact',
      phone: '+12345678901',
      relation: 'test',
      source: 'manual',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    });
  });

  const anonymous = env.authenticatedContext('anon-1', {
    email_verified: true,
    role: 'admin',
    firebase: { sign_in_provider: 'anonymous' },
  }).firestore();
  const ordinary = env.authenticatedContext('ordinary-1', {
    email_verified: true,
    firebase: { sign_in_provider: 'password' },
  }).firestore();
  const unverifiedAdmin = env.authenticatedContext('unverified-1', {
    email_verified: false,
    role: 'admin',
    firebase: { sign_in_provider: 'password' },
  }).firestore();
  const viewer = env.authenticatedContext('viewer-1', {
    email_verified: true,
    role: 'viewer',
    firebase: { sign_in_provider: 'password' },
  }).firestore();
  const responder = env.authenticatedContext('responder-1', {
    email_verified: true,
    role: 'responder',
    vehicleId: 'vehicle-1',
    firebase: { sign_in_provider: 'password' },
  }).firestore();
  const dispatcher = env.authenticatedContext('dispatcher-1', {
    email_verified: true,
    role: 'dispatcher',
    firebase: { sign_in_provider: 'password' },
  }).firestore();
  const admin = env.authenticatedContext('admin-1', {
    email_verified: true,
    role: 'admin',
    firebase: { sign_in_provider: 'password' },
  }).firestore();

  await check('anonymous account cannot read incidents, even with a forged admin role', () =>
    assertFails(getDoc(doc(anonymous, 'incidents/incident-1'))));
  await check('ordinary signed-in account without a staff role cannot read incidents', () =>
    assertFails(getDoc(doc(ordinary, 'incidents/incident-1'))));
  await check('unverified email cannot gain staff access from an admin claim', () =>
    assertFails(getDoc(doc(unverifiedAdmin, 'incidents/incident-1'))));
  await check('viewer can read operational incidents', () =>
    assertSucceeds(getDoc(doc(viewer, 'incidents/incident-1'))));
  await check('viewer cannot create operational incidents', () =>
    assertFails(setDoc(doc(viewer, 'incidents/client-created'), { status: 'unverified' })));
  await check('viewer cannot read audit logs', () =>
    assertFails(getDocs(collection(viewer, 'auditLogs'))));
  await check('dispatcher can read audit logs', () =>
    assertSucceeds(getDocs(collection(dispatcher, 'auditLogs'))));
  await check('responder can acknowledge an unverified incident', () =>
    assertSucceeds(updateDoc(doc(responder, 'incidents/incident-1'), {
      status: 'acknowledged',
      'status updated at': serverTimestamp(),
    })));
  await check('responder cannot approve a dispatch', () =>
    assertFails(updateDoc(doc(responder, 'dispatches/dispatch-1'), {
      status: 'approved',
      'dispatcher id': 'responder-1',
      'decided at': serverTimestamp(),
    })));
  await check('dispatcher can approve a pending dispatch', () =>
    assertSucceeds(updateDoc(doc(dispatcher, 'dispatches/dispatch-1'), {
      status: 'approved',
      'dispatcher id': 'dispatcher-1',
      'decided at': serverTimestamp(),
    })));
  await check('responder can update only their assigned vehicle location', () =>
    assertSucceeds(updateDoc(doc(responder, 'vehicles/vehicle-1'), {
      location: new GeoPoint(17.4, 78.5),
      'updated at': serverTimestamp(),
      'speed kmh': 45,
    })));
  await check('responder cannot update another vehicle location', () =>
    assertFails(updateDoc(doc(responder, 'vehicles/vehicle-2'), {
      location: new GeoPoint(17.4, 78.5),
      'updated at': serverTimestamp(),
    })));
  await check('responder cannot create station alerts', () =>
    assertFails(setDoc(doc(responder, 'alerts/alert-1'), {
      status: 'notified',
      acknowledged: false,
      location: new GeoPoint(17.4, 78.5),
      'created at': serverTimestamp(),
    })));
  await check('dispatcher can create a station alert', () =>
    assertSucceeds(setDoc(doc(dispatcher, 'alerts/alert-1'), {
      status: 'notified',
      acknowledged: false,
      location: new GeoPoint(17.4, 78.5),
      'created at': serverTimestamp(),
    })));
  await check('responder can add a bounded emergency-service cache entry', () =>
    assertSucceeds(setDoc(doc(responder, 'emergencyServices/place-1'), {
      'place id': 'place-1',
      name: 'Synthetic station',
      category: 'fire_station',
      address: 'Synthetic test address',
      phone: null,
      'maps uri': null,
      location: new GeoPoint(17.4, 78.5),
      'seen at': serverTimestamp(),
      'incident ids': [],
    })));
  await check('admin can read and create station registry entries', async () => {
    await assertSucceeds(getDocs(collection(admin, 'stations')));
    await assertSucceeds(setDoc(doc(admin, 'stations/station-1'), { name: 'Synthetic station' }));
  });
  await check('anonymous user cannot read private emergency contacts', () =>
    assertFails(getDoc(doc(anonymous, 'emergencyContacts/contact-1'))));
  await check('only the contact owner can read a personal emergency contact', () =>
    assertSucceeds(getDoc(doc(env.authenticatedContext('owner-1', {
      email_verified: false,
      firebase: { sign_in_provider: 'anonymous' },
    }).firestore(), 'emergencyContacts/contact-1'))));
  await check('another signed-in user cannot read someone else emergency contact', () =>
    assertFails(getDoc(doc(viewer, 'emergencyContacts/contact-1'))));
  await check('client SOS collection access is denied by default', () =>
    assertFails(getDoc(doc(viewer, 'sos_alerts/sos-1'))));

  console.log(`\n${passed.length} Firestore rules checks passed.`);
} finally {
  await env.cleanup();
}

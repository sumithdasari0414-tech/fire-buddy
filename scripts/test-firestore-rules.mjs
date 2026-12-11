import { readFile } from 'node:fs/promises';
import {
  initializeTestEnvironment,
  assertFails,
} from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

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
    await setDoc(doc(db, 'incidents/incident-1'), { status: 'synthetic' });
    await setDoc(doc(db, 'sources/source-1'), { label: 'synthetic' });
    await setDoc(doc(db, 'stations/station-1'), { label: 'synthetic' });
    await setDoc(doc(db, 'vehicles/vehicle-1'), { status: 'synthetic' });
    await setDoc(doc(db, 'alerts/alert-1'), { status: 'synthetic' });
    await setDoc(doc(db, 'emergencyServices/place-1'), { label: 'synthetic' });
    await setDoc(doc(db, 'dispatches/dispatch-1'), { status: 'synthetic' });
    await setDoc(doc(db, 'auditLogs/audit-1'), { action: 'synthetic.seed' });
    await setDoc(doc(db, 'emergencyContacts/contact-1'), { label: 'synthetic' });
    await setDoc(doc(db, 'sos_alerts/sos-1'), { label: 'synthetic' });
  });

  const identities = [
    ['anonymous', env.authenticatedContext('anon-1', {
      email_verified: true, role: 'admin',
      firebase: { sign_in_provider: 'anonymous' },
    }).firestore()],
    ['unroled', env.authenticatedContext('ordinary-1', {
      email_verified: true,
      firebase: { sign_in_provider: 'password' },
    }).firestore()],
    ['unverified admin', env.authenticatedContext('unverified-1', {
      email_verified: false, role: 'admin',
      firebase: { sign_in_provider: 'password' },
    }).firestore()],
    ['viewer', env.authenticatedContext('viewer-1', {
      email_verified: true, role: 'viewer',
      firebase: { sign_in_provider: 'password' },
    }).firestore()],
    ['responder', env.authenticatedContext('responder-1', {
      email_verified: true, role: 'responder',
      firebase: { sign_in_provider: 'password' },
    }).firestore()],
    ['dispatcher', env.authenticatedContext('dispatcher-1', {
      email_verified: true, role: 'dispatcher',
      firebase: { sign_in_provider: 'password' },
    }).firestore()],
    ['admin', env.authenticatedContext('admin-1', {
      email_verified: true, role: 'admin',
      firebase: { sign_in_provider: 'password' },
    }).firestore()],
  ];

  const protectedCollections = [
    'incidents', 'sources', 'stations', 'vehicles', 'alerts',
    'emergencyServices', 'dispatches', 'auditLogs',
    'emergencyContacts', 'sos_alerts',
  ];

  for (const [identity, db] of identities) {
    for (const collectionName of protectedCollections) {
      await check(`deny ${identity} read of ${collectionName}`, () =>
        assertFails(getDoc(doc(db, `${collectionName}/protected-record`))));
      await check(`deny ${identity} create in ${collectionName}`, () =>
        assertFails(setDoc(doc(db, `${collectionName}/client-created-${identity.replace(/\\W/g, '-')}`), { synthetic: true })));
      await check(`deny ${identity} update in ${collectionName}`, () =>
        assertFails(updateDoc(doc(db, `${collectionName}/${collectionName === 'incidents' ? 'incident-1' : collectionName === 'dispatches' ? 'dispatch-1' : collectionName === 'stations' ? 'station-1' : collectionName === 'vehicles' ? 'vehicle-1' : collectionName === 'alerts' ? 'alert-1' : collectionName === 'emergencyServices' ? 'place-1' : collectionName === 'auditLogs' ? 'audit-1' : collectionName === 'emergencyContacts' ? 'contact-1' : collectionName === 'sos_alerts' ? 'sos-1' : 'source-1'}`), { syntheticUpdate: true })));
      await check(`deny ${identity} delete in ${collectionName}`, () =>
        assertFails(deleteDoc(doc(db, `${collectionName}/${collectionName === 'incidents' ? 'incident-1' : collectionName === 'dispatches' ? 'dispatch-1' : collectionName === 'stations' ? 'station-1' : collectionName === 'vehicles' ? 'vehicle-1' : collectionName === 'alerts' ? 'alert-1' : collectionName === 'emergencyServices' ? 'place-1' : collectionName === 'auditLogs' ? 'audit-1' : collectionName === 'emergencyContacts' ? 'contact-1' : collectionName === 'sos_alerts' ? 'sos-1' : 'source-1'}`))));
    }
    await check(`deny ${identity} nested operational read`, () =>
      assertFails(getDoc(doc(db, 'incidents/incident-1/privateNotes/note-1'))));
    await check(`deny ${identity} nested operational write`, () =>
      assertFails(setDoc(doc(db, 'incidents/incident-1/privateNotes/client-note'), { synthetic: true })));
    await check(`deny ${identity} forged audit event`, () =>
      assertFails(setDoc(doc(db, 'auditLogs/forged'), {
        actor: identity, action: 'forged.client.event',
      })));
  }

  const unknown = env.authenticatedContext('unknown-collection-user', {
    email_verified: true, role: 'admin',
    firebase: { sign_in_provider: 'password' },
  }).firestore();
  await check('deny access to unknown collections', () =>
    assertFails(getDoc(doc(unknown, 'unlistedCollection/record-1'))));
  await check('deny writes to unknown collections', () =>
    assertFails(setDoc(doc(unknown, 'unlistedCollection/client-write'), { synthetic: true })));
  await check('deny nested unknown collection reads', () =>
    assertFails(getDoc(doc(unknown, 'unlistedCollection/record-1/nested/child-1'))));

  console.log(`\\n${passed.length} Firestore rules checks passed.`);
} finally {
  await env.cleanup();
}

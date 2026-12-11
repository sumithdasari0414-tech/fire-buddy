import { readFile } from 'node:fs/promises';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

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
      title: 'Synthetic test incident',
    });
    await setDoc(doc(db, 'auditLogs/audit-1'), {
      action: 'synthetic.seed',
      actor: 'trusted-test-seed',
    });
    await setDoc(doc(db, 'emergencyContacts/contact-1'), {
      ownerUid: 'owner-1',
      name: 'Synthetic contact',
      phone: '+12345678901',
    });
    await setDoc(doc(db, 'vehicles/vehicle-1'), {
      status: 'available',
    });
    await setDoc(doc(db, 'dispatches/dispatch-1'), {
      status: 'pending_approval',
    });
    await setDoc(doc(db, 'alerts/alert-1'), {
      status: 'notified',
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

  await check('anonymous account cannot read incidents even with forged admin claim', () =>
    assertFails(getDoc(doc(anonymous, 'incidents/incident-1'))));
  await check('ordinary account without staff role cannot read incidents', () =>
    assertFails(getDoc(doc(ordinary, 'incidents/incident-1'))));
  await check('unverified email cannot read incidents with admin claim', () =>
    assertFails(getDoc(doc(unverifiedAdmin, 'incidents/incident-1'))));
  await check('verified viewer can read demo incidents', () =>
    assertSucceeds(getDoc(doc(viewer, 'incidents/incident-1'))));
  await check('verified responder can read demo incidents', () =>
    assertSucceeds(getDoc(doc(responder, 'incidents/incident-1'))));
  await check('verified dispatcher can read audit feed', () =>
    assertSucceeds(getDoc(doc(dispatcher, 'auditLogs/audit-1'))));
  await check('viewer cannot read audit feed', () =>
    assertFails(getDoc(doc(viewer, 'auditLogs/audit-1'))));

  const writeAttempts = [
    ['viewer incident creation', () => setDoc(doc(viewer, 'incidents/client-created'), { status: 'unverified' })],
    ['responder incident lifecycle update', () => updateDoc(doc(responder, 'incidents/incident-1'), { status: 'arrived' })],
    ['dispatcher dispatch approval', () => updateDoc(doc(dispatcher, 'dispatches/dispatch-1'), { status: 'approved' })],
    ['admin station registry creation', () => setDoc(doc(admin, 'stations/station-1'), { name: 'Synthetic station' })],
    ['responder vehicle telemetry update', () => updateDoc(doc(responder, 'vehicles/vehicle-1'), { status: 'en_route' })],
    ['dispatcher station alert creation', () => setDoc(doc(dispatcher, 'alerts/client-alert'), { status: 'notified' })],
    ['responder emergency-service cache creation', () => setDoc(doc(responder, 'emergencyServices/place-1'), { name: 'Synthetic station' })],
    ['client audit event forgery', () => setDoc(doc(dispatcher, 'auditLogs/forged'), { actor: 'dispatcher-1', action: 'forged' })],
    ['client emergency-contact creation', () => setDoc(doc(viewer, 'emergencyContacts/client-contact'), { ownerUid: 'viewer-1', name: 'Synthetic', phone: '+12345678901' })],
    ['anonymous write with forged admin role', () => setDoc(doc(anonymous, 'incidents/anonymous-write'), { status: 'verified' })],
  ];
  for (const [name, action] of writeAttempts) {
    await check(`deny ${name}`, () => assertFails(action()));
  }

  await check('personal emergency contacts are not readable in the demo', () =>
    assertFails(getDoc(doc(env.authenticatedContext('owner-1', {
      email_verified: true,
      role: 'viewer',
      firebase: { sign_in_provider: 'password' },
    }).firestore(), 'emergencyContacts/contact-1'))));
  await check('SOS collection remains inaccessible', () =>
    assertFails(getDoc(doc(dispatcher, 'sos_alerts/sos-1'))));

  console.log(`\\n${passed.length} Firestore rules checks passed.`);
} finally {
  await env.cleanup();
}

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { FirebaseAdminStaffAuthAdapter } from '../functions/src/firebaseAdminAuthAdapter';
import { authenticateFirebaseStaffRequest, StaffAuthenticationError } from '../functions/src/authentication';
import { resolveAuthenticatedStaffContext } from '../functions/src/staffContext';
import { FirebaseAdminStaffMembershipRepository } from '../functions/src/firebaseAdminMembershipRepository';
import { resolveCanonicalStaffMembership } from '../functions/src/staffMembershipResolver';

const projectId = 'demo-firebuddy-rules';
const app = initializeApp({ projectId }, `staff-membership-emulator-${randomUUID()}`);
const db = getFirestore(app);
const adminAuth = getAuth(app);
const uid = `synthetic-${randomUUID()}`;
const orgA = `org-a-${randomUUID()}`;
const orgB = `org-b-${randomUUID()}`;
const pathA = `organizations/${orgA}/staff/${uid}`;
const pathB = `organizations/${orgB}/staff/${uid}`;
const email = `${randomUUID()}@firebuddy-emulator.test`;
const password = `Synthetic-${randomUUID()}-Aa1!`;
let authUid: string | undefined;
const membership = (organizationId: string) => ({
  uid, organizationId, role: 'dispatcher', status: 'active', stationIds: ['station-test'],
});

try {
  const repository = new FirebaseAdminStaffMembershipRepository(db);

  const createdUser = await adminAuth.createUser({ uid, email, password, emailVerified: true });
  authUid = createdUser.uid;
  const signInResponse = await fetch(
    'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-api-key',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  );
  assert.equal(signInResponse.ok, true, 'Auth emulator should issue a synthetic staff ID token');
  const signInPayload = await signInResponse.json() as { idToken?: string };
  assert.ok(signInPayload.idToken);
  const authAdapter = new FirebaseAdminStaffAuthAdapter(adminAuth);
  const authenticated = await authenticateFirebaseStaffRequest(
    `Bearer ${signInPayload.idToken}`,
    authAdapter,
  );
  assert.equal(authenticated.identity.uid, createdUser.uid);
  assert.equal(authenticated.identity.emailVerified, true);

  await adminAuth.updateUser(createdUser.uid, { disabled: true });
  await assert.rejects(
    authenticateFirebaseStaffRequest(`Bearer ${signInPayload.idToken}`, authAdapter),
    (error: unknown) => error instanceof StaffAuthenticationError && ['auth_user_disabled', 'token_invalid_or_revoked'].includes(error.code),
  );
  await adminAuth.updateUser(createdUser.uid, { disabled: false });

  const missing = await resolveCanonicalStaffMembership(uid, repository);
  assert.deepEqual(missing, { found: false, reason: 'membership_missing' });
  const contextWithoutMembership = await resolveAuthenticatedStaffContext(
    `Bearer ${signInPayload.idToken}`, authAdapter, repository,
  );
  assert.equal(contextWithoutMembership.identity.uid, createdUser.uid);
  assert.deepEqual(contextWithoutMembership.membership, { found: false, reason: 'membership_missing' });

  await db.doc(pathA).set(membership(orgA));
  const found = await resolveCanonicalStaffMembership(uid, repository);
  assert.equal(found.found, true);
  if (found.found) {
    assert.equal(found.documentPath, pathA);
    assert.equal(found.membership.uid, uid);
    assert.equal(found.membership.uid, authenticated.identity.uid);
    assert.equal(found.membership.organizationId, orgA);
    assert.equal(found.membership.role, 'dispatcher');
  }

  const resolvedContext = await resolveAuthenticatedStaffContext(
    `Bearer ${signInPayload.idToken}`, authAdapter, repository,
  );
  assert.equal(resolvedContext.identity.uid, createdUser.uid);
  assert.equal(resolvedContext.membership.found, true);

  await db.doc(pathB).set(membership(orgB));
  const ambiguous = await resolveCanonicalStaffMembership(uid, repository);
  assert.deepEqual(ambiguous, { found: false, reason: 'membership_ambiguous' });
  const ambiguousContext = await resolveAuthenticatedStaffContext(
    `Bearer ${signInPayload.idToken}`, authAdapter, repository,
  );
  assert.deepEqual(ambiguousContext.membership, { found: false, reason: 'membership_ambiguous' });

  console.log('Firebase Admin membership emulator integration: PASS');
} finally {
  await db.doc(pathA).delete().catch(() => undefined);
  await db.doc(pathB).delete().catch(() => undefined);
  if (authUid) await adminAuth.deleteUser(authUid).catch(() => undefined);
  await deleteApp(app);
}

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { FirebaseAdminStaffMembershipRepository } from '../functions/src/firebaseAdminMembershipRepository';
import { resolveCanonicalStaffMembership } from '../functions/src/staffMembershipResolver';

const projectId = 'demo-firebuddy-rules';
const app = initializeApp({ projectId }, `staff-membership-emulator-${randomUUID()}`);
const db = getFirestore(app);
const uid = `synthetic-${randomUUID()}`;
const orgA = `org-a-${randomUUID()}`;
const orgB = `org-b-${randomUUID()}`;
const pathA = `organizations/${orgA}/staff/${uid}`;
const pathB = `organizations/${orgB}/staff/${uid}`;
const membership = (organizationId: string) => ({
  uid, organizationId, role: 'dispatcher', status: 'active', stationIds: ['station-test'],
});

try {
  const repository = new FirebaseAdminStaffMembershipRepository(db);

  const missing = await resolveCanonicalStaffMembership(uid, repository);
  assert.deepEqual(missing, { found: false, reason: 'membership_missing' });

  await db.doc(pathA).set(membership(orgA));
  const found = await resolveCanonicalStaffMembership(uid, repository);
  assert.equal(found.found, true);
  if (found.found) {
    assert.equal(found.documentPath, pathA);
    assert.equal(found.membership.uid, uid);
    assert.equal(found.membership.organizationId, orgA);
    assert.equal(found.membership.role, 'dispatcher');
  }

  await db.doc(pathB).set(membership(orgB));
  const ambiguous = await resolveCanonicalStaffMembership(uid, repository);
  assert.deepEqual(ambiguous, { found: false, reason: 'membership_ambiguous' });

  console.log('Firebase Admin membership emulator integration: PASS');
} finally {
  await db.doc(pathA).delete().catch(() => undefined);
  await db.doc(pathB).delete().catch(() => undefined);
  await deleteApp(app);
}

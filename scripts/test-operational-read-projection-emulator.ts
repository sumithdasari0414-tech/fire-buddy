import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';

const projectId = 'demo-firebuddy-rules';
const baseUrl = `http://127.0.0.1:5001/${projectId}/us-central1`;
const app = initializeApp({ projectId }, `operational-read-emulator-${randomUUID()}`);
const db = getFirestore(app);
const adminAuth = getAuth(app);

async function call(name: string, token: string | null, data: Record<string, unknown> = {}) {
  return fetch(`${baseUrl}/${name}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ data }),
  });
}
async function result(response: Response) {
  const body = await response.json() as { result?: Record<string, unknown>; error?: unknown };
  return body.result;
}
async function expectDenied(response: Response, label: string) {
  assert.ok(response.status === 400 || response.status === 401 || response.status === 403 || response.status === 409,
    `${label}: expected a callable denial, received ${response.status}`);
}

async function main() {
  const uid = `projection-${randomUUID()}`;
  const orgA = `projection-org-a-${randomUUID()}`;
  const orgB = `projection-org-b-${randomUUID()}`;
  const stationA = `projection-station-a-${randomUUID()}`;
  const stationB = `projection-station-b-${randomUUID()}`;
  const email = `${randomUUID()}@firebuddy-emulator.test`;
  const password = `Synthetic-${randomUUID()}-Aa1!`;
  const paths: string[] = [];
  let createdUid: string | undefined;
  try {
    const user = await adminAuth.createUser({ uid, email, password, emailVerified: true });
    createdUid = user.uid;
    const signIn = await fetch(
      'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-api-key',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password, returnSecureToken: true }),
      },
    );
    assert.equal(signIn.ok, true, 'Auth emulator must issue a staff ID token');
    const token = (await signIn.json() as { idToken: string }).idToken;
    const membershipPath = `organizations/${orgA}/staff/${uid}`;
    paths.push(membershipPath);
    const membershipRef = db.doc(membershipPath);
    await membershipRef.set({
      uid, organizationId: orgA, role: 'dispatcher', status: 'active', stationIds: [stationA],
    });

    const incidentA = 'projection-incident-a';
    const incidentB = 'projection-incident-b';
    const incidentOtherStation = 'projection-incident-other-station';
    const incidentOtherOrg = 'projection-incident-other-org';
    const incidentUnassigned = 'projection-incident-unassigned-sos';
    const dispatchA = 'projection-dispatch-a';
    const incidentRecords = [
      [incidentA, { organizationId: orgA, stationId: stationA, provenance: 'verified-backend', version: 1, status: 'reported', responseStatus: 'reported', createdAt: new Date('2026-12-01T00:00:00.000Z') }],
      [incidentB, { organizationId: orgA, stationId: stationA, provenance: 'verified-backend', version: 4, status: 'verified', responseStatus: 'verified', createdAt: new Date('2026-12-02T00:00:00.000Z') }],
      [incidentOtherStation, { organizationId: orgA, stationId: stationB, provenance: 'verified-backend', version: 1, status: 'reported', responseStatus: 'reported', createdAt: new Date() }],
      [incidentOtherOrg, { organizationId: orgB, stationId: stationA, provenance: 'verified-backend', version: 1, status: 'reported', responseStatus: 'reported', createdAt: new Date() }],
      [incidentUnassigned, { organizationId: null, stationId: null, routingStatus: 'unassigned', source: 'citizen_sos', provenance: 'verified-backend', version: 1, status: 'reported', responseStatus: 'reported', createdAt: new Date() }],
    ] as const;
    for (const [id, data] of incidentRecords) {
      const path = `incidents/${id}`; paths.push(path); await db.doc(path).set(data);
    }
    const dispatchPath = `dispatches/${dispatchA}`;
    paths.push(dispatchPath);
    await db.doc(dispatchPath).set({
      organizationId: orgA, stationId: stationA, provenance: 'verified-backend',
      incidentId: incidentA, version: 1, incidentVersion: 1, status: 'draft',
      createdAt: new Date('2026-12-01T00:00:00.000Z'),
    });

    const unauthenticated = await call('listAuthorizedIncidentSnapshots', null, {});
    await expectDenied(unauthenticated, 'unauthenticated caller');

    const extraScope = await call('listAuthorizedIncidentSnapshots', token, {
      organizationId: orgB, stationId: stationB, pageSize: 10,
    });
    assert.equal(extraScope.status, 400, 'Caller-supplied organization/station scope must be rejected');

    const tooLarge = await call('listAuthorizedIncidentSnapshots', token, { pageSize: 51 });
    assert.equal(tooLarge.status, 400, 'Page sizes above the server maximum must be rejected');

    const firstResponse = await call('listAuthorizedIncidentSnapshots', token, { pageSize: 1 });
    assert.equal(firstResponse.status, 200, 'Active station member should read permitted incident snapshots');
    const firstPage = await result(firstResponse) as {
      items: Array<Record<string, unknown>>; pageSize: number; hasMore: boolean; nextCursor: string | null;
    };
    assert.equal(firstPage.pageSize, 1);
    assert.equal(firstPage.items.length, 1);
    assert.equal(firstPage.hasMore, true);
    assert.ok(firstPage.nextCursor);
    assert.equal(firstPage.items[0].organizationId, orgA);
    assert.equal(firstPage.items[0].stationId, stationA);
    assert.equal(firstPage.items[0].provenance, 'verified-backend');

    const secondResponse = await call('listAuthorizedIncidentSnapshots', token, {
      pageSize: 1, cursor: firstPage.nextCursor!,
    });
    assert.equal(secondResponse.status, 200, 'A scoped cursor should continue the same page query');
    const secondPage = await result(secondResponse) as { items: Array<Record<string, unknown>>; nextCursor: string | null };
    assert.equal(secondPage.items.length, 1);
    assert.notEqual(secondPage.items[0].id, firstPage.items[0].id, 'Pagination must not duplicate records');

    const invalidCursor = await call('listAuthorizedIncidentSnapshots', token, { cursor: 'missing-cursor-record' });
    assert.equal(invalidCursor.status, 400, 'Missing cursor documents must be rejected');
    const foreignCursor = await call('listAuthorizedIncidentSnapshots', token, { cursor: incidentOtherOrg });
    assert.equal(foreignCursor.status, 400, 'Cross-organization cursors must be rejected');
    const otherStationCursor = await call('listAuthorizedIncidentSnapshots', token, { cursor: incidentOtherStation });
    assert.equal(otherStationCursor.status, 400, 'Cross-station cursors must be rejected');
    const unassignedCursor = await call('listAuthorizedIncidentSnapshots', token, { cursor: incidentUnassigned });
    assert.equal(unassignedCursor.status, 400, 'Unassigned citizen SOS cursors must be rejected');

    // Invalid-provenance records are omitted, but remain valid same-scope
    // cursor anchors so they cannot make subsequent pages permanently fail.
    const malformedId = 'projection-incident-0';
    const malformedPath = `incidents/${malformedId}`;
    paths.push(malformedPath);
    await db.doc(malformedPath).set({
      organizationId: orgA, stationId: stationA, provenance: 'client',
      version: 1, status: 'reported', responseStatus: 'reported', createdAt: new Date(),
    });
    const malformedFirst = await call('listAuthorizedIncidentSnapshots', token, { pageSize: 1 });
    assert.equal(malformedFirst.status, 200);
    const malformedFirstPage = await result(malformedFirst) as {
      items: Array<Record<string, unknown>>; hasMore: boolean; nextCursor: string | null;
    };
    assert.equal(malformedFirstPage.items.length, 0, 'Malformed provenance must never be projected');
    assert.equal(malformedFirstPage.hasMore, true);
    assert.equal(malformedFirstPage.nextCursor, malformedId);
    const afterMalformed = await call('listAuthorizedIncidentSnapshots', token, {
      pageSize: 1, cursor: malformedFirstPage.nextCursor!,
    });
    assert.equal(afterMalformed.status, 200, 'Same-scope cursor anchors must work even when the anchor record is omitted');
    const afterMalformedPage = await result(afterMalformed) as { items: Array<Record<string, unknown>> };
    assert.equal(afterMalformedPage.items[0].id, incidentA);
    await db.doc(malformedPath).delete();

    const dispatchResponse = await call('listAuthorizedDispatchSnapshots', token, { pageSize: 10 });
    assert.equal(dispatchResponse.status, 200, 'Active station member should read permitted dispatch snapshots');
    const dispatchPage = await result(dispatchResponse) as { items: Array<Record<string, unknown>> };
    assert.equal(dispatchPage.items.length, 1);
    const dispatchSnapshot = dispatchPage.items[0];
    assert.deepEqual({
      id: dispatchSnapshot.id, organizationId: dispatchSnapshot.organizationId,
      stationId: dispatchSnapshot.stationId, incidentId: dispatchSnapshot.incidentId,
      version: dispatchSnapshot.version, incidentVersion: dispatchSnapshot.incidentVersion,
      status: dispatchSnapshot.status, provenance: dispatchSnapshot.provenance,
    }, {
      id: dispatchA, organizationId: orgA, stationId: stationA, incidentId: incidentA,
      version: 1, incidentVersion: 1, status: 'draft', provenance: 'verified-backend',
    });

    // Prove a read snapshot is accepted by the existing authorized command,
    // then prove stale versions are rejected. All records are synthetic emulator data.
    const incidentCommand = await call('executeAuthorizedIncidentCommand', token, {
      incidentId: incidentA, expectedVersion: firstPage.items.find(x => x.id === incidentA)?.version ?? 1,
      action: 'verify', reason: 'Synthetic emulator verification review',
    });
    assert.equal(incidentCommand.status, 200, 'Canonical incident snapshot version should be command-compatible');
    const staleIncidentCommand = await call('executeAuthorizedIncidentCommand', token, {
      incidentId: incidentA, expectedVersion: 1,
      action: 'verify', reason: 'Synthetic stale version verification',
    });
    await expectDenied(staleIncidentCommand, 'stale incident version');

    await db.doc(dispatchPath).update({ incidentVersion: 2 });
    const freshDispatchResponse = await call('listAuthorizedDispatchSnapshots', token, { pageSize: 10 });
    assert.equal(freshDispatchResponse.status, 200);
    const freshDispatch = (await result(freshDispatchResponse) as { items: Array<Record<string, unknown>> }).items[0];
    const dispatchCommand = await call('executeAuthorizedDispatchCommand', token, {
      dispatchId: dispatchA, expectedDispatchVersion: freshDispatch.version,
      expectedIncidentVersion: freshDispatch.incidentVersion, action: 'request-approval',
      reason: 'Synthetic emulator dispatch approval request',
      idempotencyKey: `projection-idempotency-${randomUUID()}`,
    });
    assert.equal(dispatchCommand.status, 200, 'Canonical dispatch snapshot versions should be command-compatible');
    const staleDispatchCommand = await call('executeAuthorizedDispatchCommand', token, {
      dispatchId: dispatchA, expectedDispatchVersion: 1, expectedIncidentVersion: 1,
      action: 'request-approval', reason: 'Synthetic stale dispatch command',
      idempotencyKey: `projection-idempotency-${randomUUID()}`,
    });
    await expectDenied(staleDispatchCommand, 'stale dispatch snapshot');

    const audit = await db.collection('auditLogs').where('resourceId', '==', incidentA).get();
    assert.ok(audit.docs.some((doc) => doc.data().action === 'incident.verify'),
      'Authorized incident command should retain existing audit creation');
    const dispatchAudit = await db.collection('auditLogs').where('resourceId', '==', dispatchA).get();
    assert.ok(dispatchAudit.docs.some((doc) => doc.data().action === 'dispatch.request-approval'),
      'Authorized dispatch command should retain existing audit creation');

    await membershipRef.update({ status: 'suspended' });
    await expectDenied(await call('listAuthorizedIncidentSnapshots', token, {}), 'inactive membership');
    await membershipRef.update({ status: 'active' });

    const secondMembershipPath = `organizations/${orgB}/staff/${uid}`;
    paths.push(secondMembershipPath);
    await db.doc(secondMembershipPath).set({
      uid, organizationId: orgB, role: 'dispatcher', status: 'active', stationIds: [stationA],
    });
    await expectDenied(await call('listAuthorizedIncidentSnapshots', token, {}), 'ambiguous memberships');
    await db.doc(secondMembershipPath).delete();
    await membershipRef.update({ organizationId: orgB });
    await expectDenied(await call('listAuthorizedIncidentSnapshots', token, {}), 'membership document/path organization mismatch');

    console.log('Operational read projection emulator integration: PASS');
    console.log('Covered: authenticated membership, station/org isolation, unassigned SOS exclusion, bounded pages, cursor validation, snapshot-command compatibility, stale versions, and existing audit writes.');
  } finally {
    await Promise.all(paths.map(async (path) => db.doc(path).delete().catch(() => undefined)));
    if (createdUid) await adminAuth.deleteUser(createdUid).catch(() => undefined);
    await deleteApp(app);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

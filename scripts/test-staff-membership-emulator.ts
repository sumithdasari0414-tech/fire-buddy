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
import { commitFirebaseMutationWithAudit } from '../functions/src/firebaseAdminAtomicAudit';
import { FirebaseAdminCommandTransactionRunner } from '../functions/src/firebaseAdminCommandTransactionRunner';
import { TransactionalOperationalCommands } from '../functions/src/transactionalOperationalCommands';
import { FirebaseAdminDuplicateCandidateQueue } from '../functions/src/duplicateCandidateQueue';

async function callStaffContext(idToken: string, data: Record<string, unknown> = {}) {
  return fetch(
    'http://127.0.0.1:5001/demo-firebuddy-rules/us-central1/getMyStaffContext',
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ data }),
    },
  );
}

async function callIncidentSummary(
  idToken: string,
  incidentId: string,
  extraFields: Record<string, unknown> = {},
) {
  return fetch(
    'http://127.0.0.1:5001/demo-firebuddy-rules/us-central1/getAuthorizedIncidentSummary',
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ data: { ...extraFields, incidentId } }),
    },
  );
}



async function callDispatchSummary(idToken: string, dispatchId: string) {
  return fetch(
    'http://127.0.0.1:5001/demo-firebuddy-rules/us-central1/getAuthorizedDispatchSummary',
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ data: { dispatchId } }),
    },
  );
}

async function callIncidentSources(idToken: string, incidentId: string) {
  return fetch(
    'http://127.0.0.1:5001/demo-firebuddy-rules/us-central1/getAuthorizedIncidentSources',
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ data: { incidentId } }),
    },
  );
}

async function callAlertSummary(idToken: string, alertId: string) {
  return fetch(
    'http://127.0.0.1:5001/demo-firebuddy-rules/us-central1/getAuthorizedAlertSummary',
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ data: { alertId } }),
    },
  );
}

async function callVehicleSummary(idToken: string, vehicleId: string) {
  return fetch(
    'http://127.0.0.1:5001/demo-firebuddy-rules/us-central1/getAuthorizedVehicleSummary',
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ data: { vehicleId } }),
    },
  );
}

async function callStationSummary(idToken: string, stationId: string) {
  return fetch(
    'http://127.0.0.1:5001/demo-firebuddy-rules/us-central1/getAuthorizedStationSummary',
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ data: { stationId } }),
    },
  );
}


async function callCreateDuplicateCandidate(idToken: string, firstIncidentId: string, secondIncidentId: string) {
  return fetch('http://127.0.0.1:5001/demo-firebuddy-rules/us-central1/createDuplicateCandidate', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ data: { firstIncidentId, secondIncidentId } }),
  });
}
async function callListDuplicateCandidates(idToken: string) {
  return fetch('http://127.0.0.1:5001/demo-firebuddy-rules/us-central1/listPendingDuplicateCandidates', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ data: { limit: 25 } }),
  });
}
async function callReviewDuplicateCandidate(idToken: string, candidateId: string) {
  return fetch('http://127.0.0.1:5001/demo-firebuddy-rules/us-central1/reviewDuplicateCandidate', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ data: {
      candidateId, decision: 'distinct-incidents',
      reason: 'Synthetic emulator reports reviewed separately',
    } }),
  });
}

async function main() {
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
let syntheticIncidentId: string | undefined;
const commandTestDocumentPaths: string[] = [];
const commandTestCandidateIds: string[] = [];
const extraCommandPaths: string[] = [];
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
  const noMembershipCallable = await callStaffContext(signInPayload.idToken);
  assert.equal(noMembershipCallable.status, 403, 'Callable must deny users without a staff membership');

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

  const activeCallable = await callStaffContext(signInPayload.idToken, {
    uid: 'attacker-selected-uid', organizationId: 'attacker-selected-org', role: 'admin',
  });
  assert.equal(activeCallable.status, 200, 'Callable should return the authenticated user membership');
  const activePayload = await activeCallable.json() as { result?: { uid?: string; organizationId?: string; role?: string; stationIds?: string[] } };
  assert.deepEqual(activePayload.result, {
    uid: createdUser.uid, organizationId: orgA, role: 'dispatcher', stationIds: ['station-test'],
  }, 'Callable must ignore caller-selected identity and scope fields');

  const resolvedContext = await resolveAuthenticatedStaffContext(
    `Bearer ${signInPayload.idToken}`, authAdapter, repository,
  );
  assert.equal(resolvedContext.identity.uid, createdUser.uid);
  assert.equal(resolvedContext.membership.found, true);

  // Read-only incident summary callable: authorized station scope receives
  // a minimal DTO; cross-station and unscoped records are denied.
  const incidentId = `synthetic-incident-${randomUUID()}`;
  syntheticIncidentId = incidentId;
  const incidentRef = db.collection('incidents').doc(incidentId);
  await incidentRef.set({
    organizationId: orgA,
    stationId: 'station-test',
    title: 'Synthetic warehouse fire',
    city: 'Synthetic City',
    severity: 'high',
    status: 'en_route',
    'incident date': new Date('2026-12-11T10:00:00.000Z'),
    description: 'Must not be returned',
    callerPhone: '+100000000',
    address: 'Must not be returned',
    latitude: 18.5,
    longitude: 73.8,
  });
  const allowedIncident = await callIncidentSummary(signInPayload.idToken, incidentId);
  assert.equal(allowedIncident.status, 200, 'Matching station membership should permit the summary');
  const incidentPayload = await allowedIncident.json() as { result?: Record<string, unknown> };
  assert.deepEqual(incidentPayload.result, {
    id: incidentId,
    title: 'Synthetic warehouse fire',
    city: 'Synthetic City',
    severity: 'high',
    status: 'en_route',
    incidentDate: '2026-12-11T10:00:00.000Z',
  }, 'Callable must return only the allowlisted summary DTO');
  assert.equal('callerPhone' in (incidentPayload.result ?? {}), false);
  assert.equal('address' in (incidentPayload.result ?? {}), false);
  assert.equal('latitude' in (incidentPayload.result ?? {}), false);
  const sourceOfficialId = `synthetic-source-official-${randomUUID()}`;
  const sourceNewsId = `synthetic-source-news-${randomUUID()}`;
  const sourceUnsafeId = `synthetic-source-unsafe-${randomUUID()}`;
  const sourceRefs = [
    db.collection('sources').doc(sourceOfficialId),
    db.collection('sources').doc(sourceNewsId),
    db.collection('sources').doc(sourceUnsafeId),
  ];
  await Promise.all([
    sourceRefs[0].set({
      'incident id': incidentId,
      'source name': 'Synthetic Municipal Bulletin',
      'source type': 'official',
      'source url': 'https://example.org/official-bulletin',
      publicationDate: '2026-12-12T10:00:00.000Z',
      notes: 'Private reviewer note',
      reporterPhone: '+100000000',
    }),
    sourceRefs[1].set({
      incidentId,
      sourceName: 'Synthetic Local News',
      sourceType: 'news',
      sourceUrl: 'https://example.org/local-news',
      publicationDate: '2026-12-12T11:00:00.000Z',
      privateContact: 'not-returned',
    }),
    sourceRefs[2].set({
      incidentId,
      sourceName: 'Unsafe Source',
      sourceType: 'official',
      sourceUrl: 'javascript:alert(1)',
    }),
  ]);
  const allowedSources = await callIncidentSources(signInPayload.idToken, incidentId);
  assert.equal(allowedSources.status, 200, 'Authorized incident members should read its bounded source list');
  const sourcesPayload = await allowedSources.json() as {
    result?: { incidentId?: string; sources?: Array<Record<string, unknown>> };
  };
  assert.equal(sourcesPayload.result?.incidentId, incidentId);
  assert.deepEqual(sourcesPayload.result?.sources, [
    {
      id: sourceOfficialId,
      sourceName: 'Synthetic Municipal Bulletin',
      sourceType: 'official',
      sourceUrl: 'https://example.org/official-bulletin',
      publicationDate: '2026-12-12T10:00:00.000Z',
    },
    {
      id: sourceNewsId,
      sourceName: 'Synthetic Local News',
      sourceType: 'news',
      sourceUrl: 'https://example.org/local-news',
      publicationDate: '2026-12-12T11:00:00.000Z',
    },
  ], 'Callable must return only valid allowlisted source provenance');
  assert.equal('notes' in (sourcesPayload.result?.sources?.[0] ?? {}), false);
  assert.equal('reporterPhone' in (sourcesPayload.result?.sources?.[0] ?? {}), false);



  const unexpectedFieldsIncident = await callIncidentSummary(signInPayload.idToken, incidentId, {
    uid: 'attacker-selected-uid', organizationId: orgB, stationId: 'station-other',
  });
  assert.equal(unexpectedFieldsIncident.status, 400, 'Callable must reject caller-selected identity and scope fields');
    const pathLikeIncident = await callIncidentSummary(signInPayload.idToken, '../other-org/incident');
  assert.equal(pathLikeIncident.status, 400, 'Callable must reject path-like resource IDs');
  const paddedIncident = await callIncidentSummary(signInPayload.idToken, ' incident-with-padding ');
  assert.equal(paddedIncident.status, 400, 'Callable must reject padded resource IDs');
  const oversizedIncident = await callIncidentSummary(signInPayload.idToken, 'i'.repeat(161));
  assert.equal(oversizedIncident.status, 400, 'Callable must reject oversized resource IDs');

  await incidentRef.update({ stationId: 'station-not-assigned' });
  const crossStationSources = await callIncidentSources(signInPayload.idToken, incidentId);
  assert.equal(crossStationSources.status, 403, 'Cross-station incident source access must be denied');
  const crossStationIncident = await callIncidentSummary(signInPayload.idToken, incidentId);
  assert.equal(crossStationIncident.status, 403, 'Cross-station incident access must be denied');
  await incidentRef.update({ stationId: 'station-test' });
  await incidentRef.update({ stationId: null });
  const unscopedIncident = await callIncidentSummary(signInPayload.idToken, incidentId);
  assert.equal(unscopedIncident.status, 403, 'Unscoped incident access must be denied');
  await incidentRef.delete();


  // Read-only station summary callable: same-organization, assigned station
  // membership receives only the minimal directory DTO.
  const stationRef = db.collection('stations').doc('station-test');
  await stationRef.set({
    organizationId: orgA,
    name: 'Synthetic Central Station',
    city: 'Synthetic City',
    latitude: 18.5,
    longitude: 73.8,
    address: 'Must not be returned',
    phone: '+100000000',
    contactName: 'Must not be returned',
    staffing: ['private roster'],
  });
  const allowedStation = await callStationSummary(signInPayload.idToken, 'station-test');
  assert.equal(allowedStation.status, 200, 'Assigned station membership should permit the summary');
  const stationPayload = await allowedStation.json() as { result?: Record<string, unknown> };
  assert.deepEqual(stationPayload.result, {
    id: 'station-test',
    name: 'Synthetic Central Station',
    city: 'Synthetic City',
  }, 'Callable must return only the allowlisted station DTO');
  assert.equal('latitude' in (stationPayload.result ?? {}), false);
  assert.equal('phone' in (stationPayload.result ?? {}), false);

  await stationRef.update({ organizationId: orgB });
  const crossOrganizationStation = await callStationSummary(signInPayload.idToken, 'station-test');
  assert.equal(crossOrganizationStation.status, 403, 'Cross-organization station access must be denied');
  await stationRef.delete();


  // Read-only vehicle summary: expose only bounded label and normalized status.
  const vehicleRef = db.collection('vehicles').doc('vehicle-test');
  await vehicleRef.set({
    organizationId: orgA,
    stationId: 'station-test',
    label: 'Synthetic Engine 4',
    status: 'available',
    latitude: 18.5,
    longitude: 73.8,
    crew: ['private crew'],
    driverPhone: '+100000000',
    route: ['private route'],
    assignment: 'private dispatch assignment',
  });
  const allowedVehicle = await callVehicleSummary(signInPayload.idToken, 'vehicle-test');
  assert.equal(allowedVehicle.status, 200, 'Assigned station membership should permit vehicle summary');
  const vehiclePayload = await allowedVehicle.json() as { result?: Record<string, unknown> };
  assert.deepEqual(vehiclePayload.result, {
    id: 'vehicle-test',
    label: 'Synthetic Engine 4',
    status: 'available',
  }, 'Callable must return only the allowlisted vehicle DTO');
  assert.equal('latitude' in (vehiclePayload.result ?? {}), false);
  assert.equal('crew' in (vehiclePayload.result ?? {}), false);

  await vehicleRef.update({ stationId: 'station-not-assigned' });
  const crossStationVehicle = await callVehicleSummary(signInPayload.idToken, 'vehicle-test');
  assert.equal(crossStationVehicle.status, 403, 'Cross-station vehicle access must be denied');
  await vehicleRef.delete();

// Read-only alert summary: return only public directory fields, deny cross-station access.
  const alertId = `synthetic-alert-${randomUUID()}`;
  const alertRef = db.collection('alerts').doc(alertId);
  await alertRef.set({
    organizationId: orgA,
    stationId: 'station-test',
    title: 'Synthetic weather alert',
    city: 'Synthetic City',
    severity: 'high',
    status: 'active',
    latitude: 18.5,
    longitude: 73.8,
    address: 'Must not be returned',
    reporterPhone: '+100000000',
    description: 'Private narrative details',
    responseNotes: 'Private responder notes',
  });
  const allowedAlert = await callAlertSummary(signInPayload.idToken, alertId);
  assert.equal(allowedAlert.status, 200, 'Assigned station membership should permit alert summary');
  const alertPayload = await allowedAlert.json() as { result?: Record<string, unknown> };
  assert.deepEqual(alertPayload.result, {
    id: alertId,
    title: 'Synthetic weather alert',
    city: 'Synthetic City',
    severity: 'high',
    status: 'active',
  }, 'Callable must return only the allowlisted alert DTO');
  assert.equal('reporterPhone' in (alertPayload.result ?? {}), false);
  assert.equal('address' in (alertPayload.result ?? {}), false);
  assert.equal('responseNotes' in (alertPayload.result ?? {}), false);


  // Read-only dispatch summary exposes lifecycle metadata only and enforces
  // the same server-derived organization/station boundary.
  const dispatchId = `synthetic-dispatch-${randomUUID()}`;
  const dispatchRef = db.collection('dispatches').doc(dispatchId);
  await dispatchRef.set({
    organizationId: orgA,
    stationId: 'station-test',
    status: 'assigned',
    'created at': new Date('2026-12-12T10:00:00.000Z'),
    responderUid: 'private-responder',
    vehicleId: 'private-vehicle',
    route: ['private-route'],
    latitude: 18.5,
    longitude: 73.8,
    callerPhone: '+100000000',
    incidentDescription: 'Private dispatch narrative',
  });
  const allowedDispatch = await callDispatchSummary(signInPayload.idToken, dispatchId);
  assert.equal(allowedDispatch.status, 200, 'Assigned station membership should permit dispatch summary');
  const dispatchPayload = await allowedDispatch.json() as { result?: Record<string, unknown> };
  assert.deepEqual(dispatchPayload.result, {
    id: dispatchId,
    status: 'assigned',
    createdAt: '2026-12-12T10:00:00.000Z',
  }, 'Callable must return only the minimal dispatch summary');
  assert.equal('responderUid' in (dispatchPayload.result ?? {}), false);
  assert.equal('vehicleId' in (dispatchPayload.result ?? {}), false);
  assert.equal('route' in (dispatchPayload.result ?? {}), false);
  assert.equal('callerPhone' in (dispatchPayload.result ?? {}), false);
  await dispatchRef.update({ stationId: 'station-not-assigned' });
  const crossStationDispatch = await callDispatchSummary(signInPayload.idToken, dispatchId);
  assert.equal(crossStationDispatch.status, 403, 'Cross-station dispatch access must be denied');
  await dispatchRef.delete();

  await alertRef.update({ stationId: 'station-not-assigned' });
  const crossStationAlert = await callAlertSummary(signInPayload.idToken, alertId);
  assert.equal(crossStationAlert.status, 403, 'Cross-station alert access must be denied');
  await alertRef.delete();

    await db.doc(pathB).set(membership(orgB));
  const ambiguousCallable = await callStaffContext(signInPayload.idToken);
  assert.equal(ambiguousCallable.status, 403, 'Callable must deny ambiguous memberships');
  const ambiguous = await resolveCanonicalStaffMembership(uid, repository);
  assert.deepEqual(ambiguous, { found: false, reason: 'membership_ambiguous' });
  const ambiguousContext = await resolveAuthenticatedStaffContext(
    `Bearer ${signInPayload.idToken}`, authAdapter, repository,
  );
  assert.deepEqual(ambiguousContext.membership, { found: false, reason: 'membership_ambiguous' });

  await db.doc(pathB).delete();
  await db.doc(pathA).update({ status: 'suspended' });
  const suspendedCallable = await callStaffContext(signInPayload.idToken);
  assert.equal(suspendedCallable.status, 403, 'Callable must deny suspended memberships');


  // Exercise the new operational transaction adapter against the real
  // Firestore emulator. Actor context is freshly derived from canonical
  // membership; all records and identifiers are synthetic.
  await db.doc(pathA).set(membership(orgA));
  const commandContext = await resolveAuthenticatedStaffContext(
    `Bearer ${signInPayload.idToken}`, authAdapter, repository,
  );
  assert.equal(commandContext.membership.found, true);
  if (!commandContext.membership.found) throw new Error('Expected canonical command membership');
  const commandActor = {
    uid: commandContext.identity.uid,
    role: commandContext.membership.membership.role,
    organizationId: commandContext.membership.membership.organizationId,
    stationIds: commandContext.membership.membership.stationIds,
    membershipActive: true as const,
  };
  const commandService = new TransactionalOperationalCommands(
    new FirebaseAdminCommandTransactionRunner(db),
    () => randomUUID(),
  );
  const commandIncidentA = `synthetic-command-a-${randomUUID()}`;
  const commandIncidentB = `synthetic-command-b-${randomUUID()}`;
  const commandIncidentAPath = `incidents/${commandIncidentA}`;
  const commandIncidentBPath = `incidents/${commandIncidentB}`;
  commandTestDocumentPaths.push(commandIncidentAPath, commandIncidentBPath);
  await Promise.all([
    db.doc(commandIncidentAPath).set({
      organizationId: orgA, stationId: 'station-test', status: 'reported',
      category: 'smoke', occurredAt: '2026-12-14T10:00:00.000Z',
      version: 1, provenance: 'verified-backend',
    }),
    db.doc(commandIncidentBPath).set({
      organizationId: orgA, stationId: 'station-test', status: 'reported',
      category: 'smoke', occurredAt: '2026-12-14T10:08:00.000Z',
      version: 1, provenance: 'verified-backend',
    }),
  ]);
  const verifiedCommand = await commandService.executeIncidentCommand({
    actor: commandActor, incidentId: commandIncidentA, expectedVersion: 1,
    idempotencyKey: `emulator-incident-${commandIncidentA}`,
    action: 'verify', reason: 'Emulator reviewer verified synthetic report',
  });
  assert.equal(verifiedCommand.ok, true, 'Incident state command should commit through Admin transaction adapter');
  assert.equal((await db.doc(commandIncidentAPath).get()).get('status'), 'verified');
  if (!verifiedCommand.ok) throw new Error('Expected incident command success');

  const candidateCommand = await commandService.createDuplicateCandidate({
    actor: commandActor, firstIncidentId: commandIncidentA, secondIncidentId: commandIncidentB,
  });
  assert.equal(candidateCommand.ok, true, 'Scoped duplicate candidate should be created transactionally');
  if (!candidateCommand.ok) throw new Error('Expected duplicate candidate success');
  const candidatePath = `duplicateCandidates/${candidateCommand.id}`;
  commandTestCandidateIds.push(candidateCommand.id);
  commandTestDocumentPaths.push(candidatePath);
  const reviewCommand = await commandService.reviewDuplicateCandidate({
    actor: commandActor, candidateId: candidateCommand.id,
    decision: 'distinct-incidents', reason: 'Synthetic emulator reports reviewed separately',
  });
  assert.equal(reviewCommand.ok, true, 'Human duplicate review should commit transactionally');
  const [candidateAfterReview, incidentAAfterReview, incidentBAfterReview] = await Promise.all([
    db.doc(candidatePath).get(), db.doc(commandIncidentAPath).get(), db.doc(commandIncidentBPath).get(),
  ]);
  assert.equal(candidateAfterReview.get('status'), 'distinct-incidents');
  assert.equal(incidentAAfterReview.get('status'), 'verified');
  assert.equal(incidentBAfterReview.get('status'), 'reported');
  assert.equal((await db.collection('duplicateReviews').where('candidateId', '==', candidateCommand.id).get()).size, 1);
  assert.equal((await db.collection('auditLogs').where('resourceId', '==', candidateCommand.id).get()).size >= 2, true);

  const queue = new FirebaseAdminDuplicateCandidateQueue(db);
  const pendingQueue = await queue.listPending({
    organizationId: orgA, role: 'dispatcher', stationIds: ['station-test'],
  }, 25);
  assert.equal(pendingQueue.some((item) => item.candidateId === candidateCommand.id), false,
    'Already-reviewed candidate must not appear in pending queue');
  const otherStationCandidateId = `dup-other-station-${randomUUID()}`;
  const otherStationCandidatePath = `duplicateCandidates/${otherStationCandidateId}`;
  extraCommandPaths.push(otherStationCandidatePath);
  await db.doc(otherStationCandidatePath).set({
    candidateId: otherStationCandidateId, firstIncidentId: commandIncidentA,
    secondIncidentId: commandIncidentB, organizationId: orgA, stationId: 'station-other',
    category: 'smoke', timeDifferenceMinutes: 8, status: 'pending-review',
    automaticAction: 'none', createdAt: new Date().toISOString(),
  });
  const stationScopedQueue = await queue.listPending({
    organizationId: orgA, role: 'dispatcher', stationIds: ['station-test'],
  }, 25);
  assert.equal(stationScopedQueue.some((item) => item.candidateId === otherStationCandidateId), false,
    'Dispatcher queue must exclude candidates from another station');

  const otherOrgCandidateId = `dup-other-org-${randomUUID()}`;
  const otherOrgCandidatePath = `duplicateCandidates/${otherOrgCandidateId}`;
  extraCommandPaths.push(otherOrgCandidatePath);
  await db.doc(otherOrgCandidatePath).set({
    candidateId: otherOrgCandidateId, firstIncidentId: commandIncidentA,
    secondIncidentId: commandIncidentB, organizationId: orgB, stationId: 'station-test',
    category: 'smoke', timeDifferenceMinutes: 8, status: 'pending-review',
    automaticAction: 'none', createdAt: new Date().toISOString(),
  });
  const adminQueue = await queue.listPending({
    organizationId: orgA, role: 'admin', stationIds: [],
  }, 25);
  assert.equal(adminQueue.some((item) => item.candidateId === otherStationCandidateId), true,
    'Organization admin queue may include all stations in its own organization');
  assert.equal(adminQueue.some((item) => item.candidateId === otherOrgCandidateId), false,
    'Organization admin queue must exclude candidates from another organization');


  // Exercise the authenticated callable workflow in the emulator. The review
  // feature flag is enabled only for this isolated test process by CI.
  const callableIncidentA = `synthetic-callable-a-${randomUUID()}`;
  const callableIncidentB = `synthetic-callable-b-${randomUUID()}`;
  const callableIncidentAPath = `incidents/${callableIncidentA}`;
  const callableIncidentBPath = `incidents/${callableIncidentB}`;
  extraCommandPaths.push(callableIncidentAPath, callableIncidentBPath);
  await Promise.all([
    db.doc(callableIncidentAPath).set({
      organizationId: orgA, stationId: 'station-test', status: 'reported',
      category: 'smoke', occurredAt: '2026-12-14T10:01:00.000Z',
      version: 1, provenance: 'verified-backend',
    }),
    db.doc(callableIncidentBPath).set({
      organizationId: orgA, stationId: 'station-test', status: 'reported',
      category: 'smoke', occurredAt: '2026-12-14T10:09:00.000Z',
      version: 1, provenance: 'verified-backend',
    }),
  ]);
  const createCallable = await callCreateDuplicateCandidate(signInPayload.idToken, callableIncidentA, callableIncidentB);
  assert.equal(createCallable.status, 200, 'Authenticated dispatcher can create an advisory candidate');
  const createPayload = await createCallable.json() as { result?: { candidateId?: string; status?: string } };
  assert.equal(createPayload.result?.status, 'pending-review');
  assert.ok(createPayload.result?.candidateId);
  const callableCandidateId = createPayload.result!.candidateId!;
  commandTestCandidateIds.push(callableCandidateId);
  extraCommandPaths.push(`duplicateCandidates/${callableCandidateId}`);
  const queueCallable = await callListDuplicateCandidates(signInPayload.idToken);
  assert.equal(queueCallable.status, 200, 'Authenticated dispatcher can read scoped pending queue');
  const queuePayload = await queueCallable.json() as { result?: { candidates?: Array<Record<string, unknown>> } };
  const publicCandidate = queuePayload.result?.candidates?.find((item) => item.candidateId === callableCandidateId);
  assert.ok(publicCandidate, 'Queue returns the newly created candidate');
  assert.equal('reporterPhone' in (publicCandidate ?? {}), false);
  assert.equal('address' in (publicCandidate ?? {}), false);
  const reviewCallable = await callReviewDuplicateCandidate(signInPayload.idToken, callableCandidateId);
  assert.equal(reviewCallable.status, 200, 'Authenticated dispatcher can record a reasoned human review');
  const reviewedCandidate = await db.doc(`duplicateCandidates/${callableCandidateId}`).get();
  assert.equal(reviewedCandidate.get('status'), 'distinct-incidents');
  assert.equal((await db.doc(callableIncidentAPath).get()).get('status'), 'reported');
  assert.equal((await db.doc(callableIncidentBPath).get()).get('status'), 'reported');
  const queueAfterReview = await callListDuplicateCandidates(signInPayload.idToken);
  const queueAfterReviewPayload = await queueAfterReview.json() as { result?: { candidates?: Array<Record<string, unknown>> } };
  assert.equal(queueAfterReviewPayload.result?.candidates?.some((item) => item.candidateId === callableCandidateId), false,
    'Reviewed candidate must leave pending queue');


  // Verify the real Admin SDK transaction adapter: mutation and audit commit
  // together, and an existing audit ID prevents a replayed mutation.
  const auditRequestId = randomUUID();
  const mutationRef = db.collection('auditAdapterTests').doc(randomUUID());
  const auditEvent = {
    action: 'emulator_test_mutation',
    actorUid: createdUser.uid,
    actorRole: 'dispatcher',
    organizationId: orgA,
    stationId: 'station-test',
    entityType: 'incident' as const,
    entityId: 'synthetic-incident',
    requestId: auditRequestId,
    createdAt: new Date(),
    detail: 'Synthetic transaction adapter test',
  };
  await commitFirebaseMutationWithAudit({
    firestore: db,
    auditEvent,
    applyMutation: async (transaction) => {
      transaction.create(mutationRef, { value: 'first-commit' });
      return 'committed';
    },
  });
  const auditRef = db.collection('auditLogs').doc(`${createdUser.uid}_${auditRequestId}`);
  const [mutationAfterCommit, auditAfterCommit] = await Promise.all([mutationRef.get(), auditRef.get()]);
  assert.equal(mutationAfterCommit.get('value'), 'first-commit');
  assert.equal(auditAfterCommit.exists, true);
  assert.ok(auditAfterCommit.get('createdAt')?.toDate, 'Audit timestamp must be a Firestore server timestamp');

  await assert.rejects(commitFirebaseMutationWithAudit({
    firestore: db,
    auditEvent,
    applyMutation: async (transaction) => {
      transaction.set(mutationRef, { value: 'must-not-commit' });
      return 'replayed';
    },
  }));
  const mutationAfterReplay = await mutationRef.get();
  assert.equal(mutationAfterReplay.get('value'), 'first-commit', 'Mutation must roll back when audit creation fails');

  // A mutation callback failure must leave neither the resource nor its audit.
  const failedMutationRef = db.collection('auditAdapterTests').doc(randomUUID());
  const failedAuditRequestId = randomUUID();
  const failedAuditEvent = { ...auditEvent, requestId: failedAuditRequestId };
  await assert.rejects(commitFirebaseMutationWithAudit({
    firestore: db,
    auditEvent: failedAuditEvent,
    applyMutation: async (transaction) => {
      transaction.create(failedMutationRef, { value: 'must-roll-back' });
      throw new Error('synthetic mutation failure');
    },
  }), /synthetic mutation failure/);
  const failedAuditRef = db.collection('auditLogs').doc(`${createdUser.uid}_${failedAuditRequestId}`);
  const [failedMutationAfterRollback, failedAuditAfterRollback] = await Promise.all([
    failedMutationRef.get(),
    failedAuditRef.get(),
  ]);
  assert.equal(failedMutationAfterRollback.exists, false, 'Failed mutation must not persist');
  assert.equal(failedAuditAfterRollback.exists, false, 'Failed mutation must not leave an audit record');
  await Promise.all([failedMutationRef.delete(), failedAuditRef.delete()]);

  await Promise.all([mutationRef.delete(), auditRef.delete()]);

  console.log('Firebase Admin Auth/Firestore/Functions callable emulator integration: PASS');
} finally {
  await db.collection('incidents').where('title', '==', 'Synthetic warehouse fire').get().then(snapshot => Promise.all(snapshot.docs.map(doc => doc.ref.delete()))).catch(() => undefined);
  if (syntheticIncidentId) {
    for (const field of ['incident id', 'incidentId']) {
      await db.collection('sources').where(field, '==', syntheticIncidentId).get()
        .then(snapshot => Promise.all(snapshot.docs.map(doc => doc.ref.delete()))).catch(() => undefined);
    }
  }
  await db.collection('stations').doc('station-test').delete().catch(() => undefined);
  await db.collection('vehicles').doc('vehicle-test').delete().catch(() => undefined);
  await db.collection('alerts').where('title', '==', 'Synthetic weather alert').get().then(snapshot => Promise.all(snapshot.docs.map(doc => doc.ref.delete()))).catch(() => undefined);
  await db.collection('dispatches').where('status', '==', 'assigned').get().then(snapshot => Promise.all(snapshot.docs.filter(doc => String(doc.id).startsWith('synthetic-dispatch-')).map(doc => doc.ref.delete()))).catch(() => undefined);
  await Promise.all([...commandTestDocumentPaths, ...extraCommandPaths].map((path) => db.doc(path).delete().catch(() => undefined)));
  for (const candidateId of commandTestCandidateIds) {
    await db.collection('duplicateReviews').where('candidateId', '==', candidateId).get()
      .then(snapshot => Promise.all(snapshot.docs.map(document => document.ref.delete()))).catch(() => undefined);
    await db.collection('auditLogs').where('resourceId', '==', candidateId).get()
      .then(snapshot => Promise.all(snapshot.docs.map(document => document.ref.delete()))).catch(() => undefined);
  }
  for (const path of commandTestDocumentPaths.filter((value) => value.startsWith('incidents/'))) {
    const incidentId = path.split('/')[1];
    await db.collection('incidentEvents').where('incidentId', '==', incidentId).get()
      .then(snapshot => Promise.all(snapshot.docs.map(document => document.ref.delete()))).catch(() => undefined);
    await db.collection('auditLogs').where('resourceId', '==', incidentId).get()
      .then(snapshot => Promise.all(snapshot.docs.map(document => document.ref.delete()))).catch(() => undefined);
  }
  await db.doc(pathA).delete().catch(() => undefined);
  await db.doc(pathB).delete().catch(() => undefined);
  if (authUid) await adminAuth.deleteUser(authUid).catch(() => undefined);
  await deleteApp(app);
}

}

main().catch((error: unknown) => {
  console.error('Firebase Admin emulator integration failed:', error);
  process.exitCode = 1;
});

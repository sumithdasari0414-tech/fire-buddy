import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { FirebaseAdminCommandTransactionRunner } from '../functions/src/firebaseAdminCommandTransactionRunner';
import { IncidentIntakeService } from '../functions/src/incidentIntake';

async function main() {
  const projectId = 'demo-firebuddy-rules';
  const app = initializeApp({ projectId }, `incident-intake-emulator-${randomUUID()}`);
  const db = getFirestore(app);
  const id = randomUUID();
  const incidentId = `synthetic-incident-${id}`;
  const auditId = `synthetic-audit-${id}`;
  const requestId = `synthetic-request-${id}`;
  const collisionIncidentId = `synthetic-atomic-incident-${id}`;
  const collisionRequestId = `synthetic-atomic-request-${id}`;
  const collisionAuditId = `synthetic-atomic-audit-${id}`;
  const fixedTime = '2026-12-14T10:00:00.000Z';
  let generatedIds = [incidentId, auditId];
  const runner = new FirebaseAdminCommandTransactionRunner(db);
  const service = new IncidentIntakeService(
    runner,
    () => generatedIds.shift() ?? `unused-${randomUUID()}`,
    () => fixedTime,
  );
  const draft = {
    category: 'fire',
    location: { latitude: 17.385, longitude: 78.4867, accuracyMeters: 25 },
    description: 'Synthetic smoke report for emulator verification',
  };

  try {
    const created = await service.submit({
      requestId,
      source: 'citizen_sos',
      actorUid: `synthetic-user-${id}`,
      draft,
    });
    assert.deepEqual(created, { ok: true, incidentId, replayed: false });

    const incidentSnapshot = await db.doc(`incidents/${incidentId}`).get();
    const requestSnapshot = await db.doc(`incidentIntakeRequests/${requestId}`).get();
    const auditSnapshot = await db.doc(`auditLogs/${auditId}`).get();
    assert.equal(incidentSnapshot.exists, true);
    assert.equal(requestSnapshot.exists, true);
    assert.equal(auditSnapshot.exists, true);

    const incident = incidentSnapshot.data()!;
    assert.equal(incident.verificationStatus, 'pending');
    assert.equal(incident.responseStatus, 'reported');
    assert.equal(incident.aiAssessment.status, 'pending');
    assert.equal(incident.severity, null);
    assert.equal(incident.priorityScore, null);
    assert.equal(incident.organizationId, null);
    assert.equal(incident.stationId, null);
    assert.equal(incident.routingStatus, 'unassigned');
    assert.equal(auditSnapshot.data()?.entityId, incidentId);

    const replay = await service.submit({
      requestId,
      source: 'citizen_sos',
      actorUid: `synthetic-user-${id}`,
      draft,
    });
    assert.deepEqual(replay, { ok: true, incidentId, replayed: true });

    const conflict = await service.submit({
      requestId,
      source: 'citizen_sos',
      actorUid: `synthetic-user-${id}`,
      draft: { ...draft, description: 'Different synthetic content' },
    });
    assert.deepEqual(conflict, { ok: false, code: 'idempotency-conflict' });

    // Force the third write in the next transaction to collide with an
    // existing audit ID. Firestore must roll back the incident and receipt.
    await db.doc(`auditLogs/${collisionAuditId}`).create({ marker: 'synthetic-collision' });
    generatedIds = [collisionIncidentId, collisionAuditId];
    const collisionService = new IncidentIntakeService(
      runner,
      () => generatedIds.shift() ?? `unused-${randomUUID()}`,
      () => fixedTime,
    );
    await assert.rejects(collisionService.submit({
      requestId: collisionRequestId,
      source: 'manual_report',
      draft,
    }));
    assert.equal((await db.doc(`incidents/${collisionIncidentId}`).get()).exists, false);
    assert.equal((await db.doc(`incidentIntakeRequests/${collisionRequestId}`).get()).exists, false);

    console.log('PASS: synthetic incident intake persistence, idempotent replay, conflict handling and transaction rollback');
  } finally {
    await Promise.all([
      db.doc(`incidents/${incidentId}`).delete(),
      db.doc(`incidentIntakeRequests/${requestId}`).delete(),
      db.doc(`auditLogs/${auditId}`).delete(),
      db.doc(`incidents/${collisionIncidentId}`).delete(),
      db.doc(`incidentIntakeRequests/${collisionRequestId}`).delete(),
      db.doc(`auditLogs/${collisionAuditId}`).delete(),
    ]);
    await deleteApp(app);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

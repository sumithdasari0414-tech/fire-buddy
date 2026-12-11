import { initializeApp, deleteApp } from 'npm:firebase-admin@12/app';
import { getAuth } from 'npm:firebase-admin@12/auth';
import { FieldValue, getFirestore } from 'npm:firebase-admin@12/firestore';
import { claimIdempotencyKey, type IdempotencyDatabase } from './roleChangeIdempotency.ts';
import { runAuditedRoleChange } from './auditedRoleChange.ts';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function context() {
  const app = initializeApp({ projectId: 'demo-firebuddy-role-tests' }, `role-test-${crypto.randomUUID()}`);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const user = await auth.createUser({
    email: `staff-${crypto.randomUUID()}@example.test`,
    emailVerified: true,
    password: 'emulator-only-password',
  });
  const database: IdempotencyDatabase<FirebaseFirestore.DocumentReference, Record<string, unknown>> = {
    runTransaction: (work) => db.runTransaction((tx) => work({
      get: async (ref) => {
        const snapshot = await tx.get(ref);
        return { exists: snapshot.exists };
      },
      create: (ref, data) => { tx.create(ref, data); },
    })),
  };
  return { app, auth, db, user, database };
}

async function close(app: ReturnType<typeof initializeApp>) {
  await deleteApp(app);
}

Deno.test('Firebase Auth and Firestore emulators complete an idempotent role change', async () => {
  const { app, auth, db, user, database } = await context();
  try {
    const requestId = crypto.randomUUID();
    const requestRef = db.collection('roleChangeRequests').doc(`${user.uid}_${requestId}`);
    const auditRef = db.collection('auditLogs');
    const claimed = await claimIdempotencyKey(database, requestRef, {
      requestId, actorUid: 'synthetic-admin', targetUid: user.uid,
      requestedRole: 'dispatcher', status: 'processing',
    });
    assert(claimed, 'first role-change request must be admitted');

    await runAuditedRoleChange({
      writeIntent: async () => { await auditRef.add({
        requestId, action: 'role.set.requested', actor: 'synthetic-admin',
        targetUid: user.uid, createdAt: FieldValue.serverTimestamp(),
      }); },
      applyClaims: () => auth.setCustomUserClaims(user.uid, { role: 'dispatcher' }),
      revokeTokens: () => auth.revokeRefreshTokens(user.uid),
      writeApplied: async () => { await auditRef.add({
        requestId, action: 'role.set.applied', actor: 'synthetic-admin',
        targetUid: user.uid, createdAt: FieldValue.serverTimestamp(),
      }); },
      markCompleted: async () => { await requestRef.update({ status: 'completed' }); },
      markForReview: async () => { await requestRef.update({ status: 'requires_review' }); },
    });

    const savedUser = await auth.getUser(user.uid);
    const savedRequest = await requestRef.get();
    const audit = await auditRef.where('requestId', '==', requestId).get();
    assert(savedUser.customClaims?.role === 'dispatcher', 'Firebase custom claim must be applied');
    assert(savedRequest.get('status') === 'completed', 'request must be marked completed');
    assert(audit.size === 2, 'intent and completion audit records must both exist');

    const replay = await claimIdempotencyKey(database, requestRef, {
      requestId, actorUid: 'synthetic-admin', targetUid: user.uid,
      requestedRole: 'admin', status: 'processing',
    });
    assert(!replay, 'replay with altered role payload must be rejected');
    assert((await auth.getUser(user.uid)).customClaims?.role === 'dispatcher', 'replay must not mutate claims');
  } finally {
    await close(app);
  }
});

Deno.test('Firestore emulator serializes concurrent duplicate role-change claims', async () => {
  const { app, db, user, database } = await context();
  try {
    const requestId = crypto.randomUUID();
    const ref = db.collection('roleChangeRequests').doc(`${user.uid}_${requestId}`);
    const record = { requestId, actorUid: user.uid, targetUid: user.uid, status: 'processing' };
    const outcomes = await Promise.all([
      claimIdempotencyKey(database, ref, record),
      claimIdempotencyKey(database, ref, record),
    ]);
    assert(outcomes.filter(Boolean).length === 1, 'exactly one concurrent transaction must claim the request');
    assert((await ref.get()).exists, 'claimed request record must persist');
  } finally {
    await close(app);
  }
});

Deno.test('Firebase Auth claim-change partial failure leaves a locked reconciliation record', async () => {
  const { app, auth, db, user, database } = await context();
  try {
    const requestId = crypto.randomUUID();
    const ref = db.collection('roleChangeRequests').doc(`${user.uid}_${requestId}`);
    const auditRef = db.collection('auditLogs');
    assert(await claimIdempotencyKey(database, ref, {
      requestId, actorUid: 'synthetic-admin', targetUid: user.uid, status: 'processing',
    }), 'request must be admitted');

    let rejected = false;
    try {
      await runAuditedRoleChange({
        writeIntent: async () => { await auditRef.add({ requestId, action: 'role.set.requested' }); },
        applyClaims: () => auth.setCustomUserClaims(user.uid, { role: 'responder' }),
        revokeTokens: async () => { throw new Error('synthetic token revocation failure'); },
        writeApplied: async () => { await auditRef.add({ requestId, action: 'role.set.applied' }); },
        markCompleted: async () => { await ref.update({ status: 'completed' }); },
        markForReview: async () => { await ref.update({ status: 'requires_review' }); },
      });
    } catch { rejected = true; }

    assert(rejected, 'partial role change must propagate failure');
    assert((await auth.getUser(user.uid)).customClaims?.role === 'responder', 'test must confirm claims changed before failure');
    assert((await ref.get()).get('status') === 'requires_review', 'partial request must be locked for review');
    assert(!(await claimIdempotencyKey(database, ref, {
      requestId, actorUid: 'synthetic-admin', targetUid: user.uid, status: 'processing',
    })), 'failed request must not be replayed');
  } finally {
    await close(app);
  }
});

Deno.test('completion-state persistence failure is converted to operator review', async () => {
  const { app, auth, db, user, database } = await context();
  try {
    const requestId = crypto.randomUUID();
    const ref = db.collection('roleChangeRequests').doc(`${user.uid}_${requestId}`);
    const auditRef = db.collection('auditLogs');
    await claimIdempotencyKey(database, ref, {
      requestId, actorUid: 'synthetic-admin', targetUid: user.uid, status: 'processing',
    });
    let rejected = false;
    try {
      await runAuditedRoleChange({
        writeIntent: async () => { await auditRef.add({ requestId, action: 'role.set.requested' }); },
        applyClaims: () => auth.setCustomUserClaims(user.uid, { role: 'viewer' }),
        revokeTokens: () => auth.revokeRefreshTokens(user.uid),
        writeApplied: async () => { await auditRef.add({ requestId, action: 'role.set.applied' }); },
        markCompleted: async () => { throw new Error('synthetic completion write failure'); },
        markForReview: async () => { await ref.update({ status: 'requires_review' }); },
      });
    } catch { rejected = true; }
    assert(rejected, 'completion persistence failure must propagate');
    assert((await ref.get()).get('status') === 'requires_review', 'completion write failure must leave request in review');
    assert((await auditRef.where('requestId', '==', requestId).get()).size === 2, 'both audit events must remain available for reconciliation');
  } finally {
    await close(app);
  }
});

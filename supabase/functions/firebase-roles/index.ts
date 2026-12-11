// Trusted role assignment for FireBuddy staff (Firebase custom claims).
// The Firebase Admin SDK is the authority for identity and role verification.
// The bootstrap lock serializes first-admin claims; a failed provisioning attempt
// requires an operator to inspect and explicitly reset the lock.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { cert, getApps, initializeApp } from 'npm:firebase-admin@12/app';
import { getAuth } from 'npm:firebase-admin@12/auth';
import { FieldValue, getFirestore } from 'npm:firebase-admin@12/firestore';
import { runAuditedRoleChange } from '../_shared/auditedRoleChange.ts';
import { claimIdempotencyKey, type IdempotencyDatabase } from '../_shared/roleChangeIdempotency.ts';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

const ROLES = ['viewer', 'responder', 'dispatcher', 'admin'] as const;
const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('list'), idToken: z.string().min(20).max(8192) }),
  z.object({ action: z.literal('bootstrap'), idToken: z.string().min(20).max(8192) }),
  z.object({
    action: z.literal('setRole'), idToken: z.string().min(20).max(8192),
    requestId: z.string().uuid(),
    email: z.string().email().max(254), role: z.enum(ROLES).nullable(),
    vehicleId: z.string().max(80).regex(/^[A-Za-z0-9_-]+$/).nullable().optional(),
  }),
]);

function admin() {
  if (getApps().length) return getApps()[0];
  const raw = Deno.env.get('FIREBASE_SERVICE_ACCOUNT');
  if (!raw) return null;
  try {
    return initializeApp({ credential: cert(JSON.parse(raw)) });
  } catch (error) {
    const errorName = error instanceof Error ? error.name : 'UnknownError';
    console.error(`Firebase Admin configuration is invalid [${errorName}]`);
    return null;
  }
}

async function writeAudit(db: ReturnType<typeof getFirestore>, input: {
  action: string; actor: string; targetUid: string; detail: string; metadata?: Record<string, unknown>;
}) {
  await db.collection('auditLogs').add({
    action: input.action,
    actor: input.actor,
    'entity type': 'user',
    'entity id': input.targetUid,
    detail: input.detail,
    metadata: input.metadata ?? {},
    'created at': FieldValue.serverTimestamp(),
  });
}

async function readJsonBody(
  req: Request,
  maxBytes: number,
): Promise<{ value: unknown; error: 'too_large' | 'invalid' | null }> {
  if (!req.body) return { value: null, error: 'invalid' };
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return { value: null, error: 'too_large' };
      }
      chunks.push(value);
    }
  } catch {
    return { value: null, error: 'invalid' };
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return { value: JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)), error: null };
  } catch {
    return { value: null, error: 'invalid' };
  }
}

async function hasAdmin(auth: ReturnType<typeof getAuth>): Promise<boolean> {
  let page = await auth.listUsers(1000);
  for (;;) {
    if (page.users.some((u) => u.customClaims?.role === 'admin' && !u.disabled && u.emailVerified)) return true;
    if (!page.pageToken) return false;
    page = await auth.listUsers(1000, page.pageToken);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const length = Number(req.headers.get('content-length') ?? 0);
  if (length > 16_384) return json({ error: 'Request too large' }, 413);

  const app = admin();
  if (!app) return json({ error: 'Role service is not configured' }, 503);

  // Content-Length is advisory; enforce the limit against streamed bytes as well.
  const bodyResult = await readJsonBody(req, 16_384);
  if (bodyResult.error === 'too_large') return json({ error: 'Request too large' }, 413);
  if (bodyResult.error) return json({ error: 'Invalid JSON body' }, 400);
  const parsed = Body.safeParse(bodyResult.value);
  if (!parsed.success) return json({ error: 'Invalid request' }, 400);
  const body = parsed.data;
  const auth = getAuth(app);
  const db = getFirestore(app);

  let caller;
  try { caller = await auth.verifyIdToken(body.idToken, true); }
  catch { return json({ error: 'Invalid, expired, or revoked sign-in' }, 401); }
  if (caller.firebase?.sign_in_provider === 'anonymous' || !caller.email_verified) {
    return json({ error: 'A verified staff email account is required.' }, 403);
  }

  if (body.action === 'bootstrap') {
    const allowed = (Deno.env.get('FIREBASE_BOOTSTRAP_ADMIN_EMAIL') ?? '').trim().toLowerCase();
    if (!allowed || caller.email?.toLowerCase() !== allowed) return json({ error: 'Not the designated first admin.' }, 403);
    try {
      if (await hasAdmin(auth)) return json({ error: 'An active verified admin already exists.' }, 409);
    } catch (error) {
      const errorName = error instanceof Error ? error.name : 'UnknownError';
      console.error(`Unable to verify existing administrator state [${errorName}]`);
      return json({ error: 'Administrator state could not be verified. Retry after the identity service is available.' }, 503);
    }

    const lockRef = db.collection('systemLocks').doc('firstAdmin');
    try {
      const acquired = await db.runTransaction(async (tx) => {
        const snap = await tx.get(lockRef);
        if (snap.exists) return false;
        tx.create(lockRef, {
          status: 'provisioning',
          claimantUid: caller.uid,
          claimantEmail: caller.email,
          createdAt: FieldValue.serverTimestamp(),
        });
        return true;
      });
      if (!acquired) return json({ error: 'First-admin bootstrap has already been claimed or requires operator review.' }, 409);

      const firstAdminUser = await auth.getUser(caller.uid);
      await runAuditedRoleChange({
        writeIntent: () => writeAudit(db, {
          action: 'role.bootstrap_admin.requested',
          actor: caller.uid,
          targetUid: caller.uid,
          detail: 'Designated first administrator bootstrap requested',
        }),
        applyClaims: () => auth.setCustomUserClaims(caller.uid, {
          ...(firstAdminUser.customClaims ?? {}),
          role: 'admin',
        }),
        revokeTokens: () => auth.revokeRefreshTokens(caller.uid),
        writeApplied: () => writeAudit(db, {
          action: 'role.bootstrap_admin.applied',
          actor: caller.uid,
          targetUid: caller.uid,
          detail: 'Designated first administrator provisioned',
        }),
      });
      await lockRef.update({ status: 'completed', completedAt: FieldValue.serverTimestamp() });
      return json({ ok: true });
    } catch (error) {
      const errorName = error instanceof Error ? error.name : 'UnknownError';
      console.error(`First-admin bootstrap failed; lock retained for operator review [${errorName}]`);
      try { await lockRef.update({ status: 'failed', failedAt: FieldValue.serverTimestamp() }); } catch { /* preserve original failure */ }
      return json({ error: 'First-admin setup did not complete. An operator must review the bootstrap lock and audit state.' }, 500);
    }
  }

  if (caller.role !== 'admin') return json({ error: 'Admin role required.' }, 403);

  if (body.action === 'list') {
    try {
      const users = [];
      let page = await auth.listUsers(1000);
      for (;;) {
        users.push(...page.users);
        if (!page.pageToken) break;
        page = await auth.listUsers(1000, page.pageToken);
      }
      return json({
        users: users.filter((u) => u.email).map((u) => ({
          uid: u.uid, email: u.email ?? null, emailVerified: u.emailVerified, disabled: u.disabled,
          role: (u.customClaims?.role as string) ?? null,
          vehicleId: (u.customClaims?.vehicleId as string) ?? null,
        })),
      });
    } catch (error) {
      const errorName = error instanceof Error ? error.name : 'UnknownError';
      console.error(`Staff directory lookup failed [${errorName}]`);
      return json({ error: 'Staff directory is temporarily unavailable.' }, 503);
    }
  }

  let target;
  try {
    target = await auth.getUserByEmail(body.email);
  } catch (error) {
    const code = typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
    if (code === 'auth/user-not-found') return json({ error: 'No account with that email.' }, 404);
    const errorName = error instanceof Error ? error.name : 'UnknownError';
    console.error(`Staff account lookup failed [${errorName}]`);
    return json({ error: 'Staff account lookup is temporarily unavailable.' }, 503);
  }
  if (target.uid === caller.uid && body.role !== 'admin') {
    return json({ error: 'Admins cannot remove their own admin role.' }, 400);
  }
  if (body.role !== null && (target.disabled || !target.emailVerified)) {
    return json({ error: 'Enable the account and verify its email before assigning a staff role.' }, 409);
  }
  if (body.role === 'responder' && !body.vehicleId) {
    return json({ error: 'A responder must be assigned a vehicle ID.' }, 400);
  }

  const claims: Record<string, unknown> = { ...(target.customClaims ?? {}) };
  if (body.role) claims.role = body.role;
  else delete claims.role;
  if (body.role === 'responder' && body.vehicleId) claims.vehicleId = body.vehicleId;
  else delete claims.vehicleId;

  // Claim a caller-scoped idempotency key before any audit or identity mutation.
  // Existing keys are never replayed automatically: ambiguous partial failures
  // require operator reconciliation before a fresh request is authorized.
  const requestRef = db.collection('roleChangeRequests').doc(`${caller.uid}_${body.requestId}`);
  const idempotencyDb: IdempotencyDatabase<typeof requestRef, Record<string, unknown>> = {
    runTransaction: (work) => db.runTransaction((tx) => work({
      get: async (ref) => {
        const snapshot = await tx.get(ref);
        return { exists: snapshot.exists };
      },
      create: (ref, data) => { tx.create(ref, data); },
    })),
  };
  try {
    const claimed = await claimIdempotencyKey(idempotencyDb, requestRef, {
      requestId: body.requestId,
      actorUid: caller.uid,
      targetUid: target.uid,
      requestedRole: body.role,
      status: 'processing',
      createdAt: FieldValue.serverTimestamp(),
    });
    if (!claimed) return json({ error: 'This role-change request was already submitted or requires operator reconciliation. Do not retry it with the same request ID.' }, 409);
  } catch (error) {
    const errorName = error instanceof Error ? error.name : 'UnknownError';
    console.error(`Role-change idempotency claim failed [${errorName}]`);
    return json({ error: 'Role-change request protection is temporarily unavailable.' }, 503);
  }

  try {
    await runAuditedRoleChange({
      writeIntent: () => writeAudit(db, {
        action: 'role.set.requested',
        actor: caller.uid,
        targetUid: target.uid,
        detail: 'Staff role change requested',
        metadata: { requestId: body.requestId, requestedRole: body.role, vehicleId: body.role === 'responder' ? body.vehicleId : null },
      }),
      applyClaims: () => auth.setCustomUserClaims(
        target.uid,
        Object.keys(claims).length ? claims : null,
      ),
      revokeTokens: () => auth.revokeRefreshTokens(target.uid),
      writeApplied: () => writeAudit(db, {
        action: 'role.set.applied',
        actor: caller.uid,
        targetUid: target.uid,
        detail: 'Staff role change applied and refresh tokens revoked',
        metadata: { requestId: body.requestId, role: body.role, vehicleId: body.role === 'responder' ? body.vehicleId : null },
      }),
      markCompleted: async () => { await requestRef.update({ status: 'completed', completedAt: FieldValue.serverTimestamp() }); },
      markForReview: async () => { await requestRef.update({ status: 'requires_review', failedAt: FieldValue.serverTimestamp() }); },
    });
  } catch (error) {
    const errorName = error instanceof Error ? error.name : 'UnknownError';
    console.error(`Role change workflow failed; request requires operator reconciliation [${errorName}]`);
    return json({ error: 'Role change could not be fully confirmed. The request is locked for operator reconciliation; do not resubmit it.' }, 500);
  }
  return json({ ok: true, requestId: body.requestId });
});

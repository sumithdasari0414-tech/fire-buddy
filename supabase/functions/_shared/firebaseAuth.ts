import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { cert, getApps, initializeApp } from 'npm:firebase-admin@12/app';
import { getAuth, type DecodedIdToken } from 'npm:firebase-admin@12/auth';
import { FieldValue, getFirestore } from 'npm:firebase-admin@12/firestore';

export type StaffRole = 'viewer' | 'responder' | 'dispatcher' | 'admin';
export interface StaffPrincipal { uid: string; email: string | undefined; role: StaffRole }
const ROLES: StaffRole[] = ['viewer', 'responder', 'dispatcher', 'admin'];
const headers = { ...corsHeaders, 'Content-Type': 'application/json' };

function deny(status: number, error: string) {
  return new Response(JSON.stringify({ error }), { status, headers });
}
function firebaseApp() {
  if (getApps().length) return getApps()[0];
  const raw = Deno.env.get('FIREBASE_SERVICE_ACCOUNT');
  if (!raw) return null;
  try { return initializeApp({ credential: cert(JSON.parse(raw)) }); }
  catch (error) { console.error('[firebase-auth] Admin SDK configuration failed:', error); return null; }
}
async function rateLimit(uid: string, functionName: string, maxPerMinute: number) {
  const app = firebaseApp();
  if (!app) throw new Error('Firebase Admin is not configured');
  const db = getFirestore(app);
  const bytes = new TextEncoder().encode(`${functionName}:${uid}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const id = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  const ref = db.collection('_functionRateLimits').doc(id);
  const window = Math.floor(Date.now() / 60_000);
  return db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    const oldWindow = Number(snap.get('window'));
    const count = oldWindow === window ? Number(snap.get('count')) || 0 : 0;
    if (count >= maxPerMinute) return false;
    tx.set(ref, { window, count: count + 1, updatedAt: FieldValue.serverTimestamp() });
    return true;
  });
}

async function inspectBodySize(
  req: Request,
  maxBytes: number,
): Promise<'ok' | 'too_large' | 'unreadable'> {
  if (!req.body) return 'ok';
  const reader = req.clone().body?.getReader();
  if (!reader) return 'unreadable';
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return 'ok';
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return 'too_large';
      }
    }
  } catch {
    return 'unreadable';
  } finally {
    reader.releaseLock();
  }
}

/** Fail-closed Firebase ID-token, verified-email, role and quota gate. */
export async function authorizeStaff(
  req: Request,
  functionName: string,
  allowedRoles: StaffRole[] | undefined = ROLES,
  maxPerMinute = 30,
): Promise<{ principal: StaffPrincipal | null; response: Response | null }> {
  if (req.method !== 'POST') return { principal: null, response: deny(405, 'Method not allowed') };
  // Reject obviously oversized requests before identity work; the header is advisory only.
  const declaredLength = Number(req.headers.get('content-length') ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > 131_072) {
    return { principal: null, response: deny(413, 'Request too large') };
  }
  const match = /^Bearer\s+(.+)$/i.exec(req.headers.get('authorization') ?? '');
  if (!match) return { principal: null, response: deny(401, 'Firebase sign-in is required') };
  if (match[1].length > 8_192) return { principal: null, response: deny(401, 'Firebase sign-in is invalid') };
  const app = firebaseApp();
  if (!app) return { principal: null, response: deny(503, 'Identity service is not configured') };
  let decoded: DecodedIdToken;
  try { decoded = await getAuth(app).verifyIdToken(match[1], true); }
  catch { return { principal: null, response: deny(401, 'Firebase sign-in is invalid, expired, or revoked') }; }
  const role = decoded.role as StaffRole | undefined;
  if (decoded.firebase?.sign_in_provider === 'anonymous' || decoded.email_verified !== true) {
    return { principal: null, response: deny(403, 'A verified staff email account is required') };
  }
  if (!role || !ROLES.includes(role) || !(allowedRoles ?? ROLES).includes(role)) {
    return { principal: null, response: deny(403, 'Your staff role is not permitted to use this service') };
  }
  try {
    if (!await rateLimit(decoded.uid, functionName, maxPerMinute)) {
      return { principal: null, response: deny(429, 'Request limit reached. Try again shortly.') };
    }
  } catch (error) {
    console.error(`[${functionName}] Rate-limit check failed closed:`, error);
    return { principal: null, response: deny(503, 'Request protection is temporarily unavailable') };
  }

  // Count the actual stream after identity, role and quota checks. Do not call
  // arrayBuffer(): it would allocate the entire untrusted body before checking its size.
  const bodyStatus = await inspectBodySize(req, 131_072);
  if (bodyStatus === 'too_large') {
    return { principal: null, response: deny(413, 'Request too large') };
  }
  if (bodyStatus === 'unreadable') {
    return { principal: null, response: deny(400, 'Request body could not be read') };
  }

  return { principal: { uid: decoded.uid, email: decoded.email, role }, response: null };
}

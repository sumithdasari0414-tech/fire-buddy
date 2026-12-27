import { inspectRequestBodySize } from './requestBody.ts';
import { evaluateStaffClaims, resolveCanonicalStaffRole, STAFF_ROLES, type StaffRole } from './staffAuthorizationPolicy.ts';
export type { StaffRole } from './staffAuthorizationPolicy.ts';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { cert, getApps, initializeApp } from 'npm:firebase-admin@12/app';
import { getAuth, type DecodedIdToken } from 'npm:firebase-admin@12/auth';
import { FieldValue, getFirestore } from 'npm:firebase-admin@12/firestore';

export interface StaffPrincipal { uid: string; email: string | undefined; role: StaffRole }
const headers = { ...corsHeaders, 'Content-Type': 'application/json' };

function deny(status: number, error: string) {
  return new Response(JSON.stringify({ error }), { status, headers });
}
function firebaseApp() {
  if (getApps().length) return getApps()[0];
  const raw = Deno.env.get('FIREBASE_SERVICE_ACCOUNT');
  if (!raw) return null;
  try { return initializeApp({ credential: cert(JSON.parse(raw)) }); }
  catch (error) {
    const errorName = error instanceof Error ? error.name : 'UnknownError';
    console.error(`[firebase-auth] Admin SDK configuration failed [${errorName}]`);
    return null;
  }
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

/** Fail-closed Firebase ID-token, verified-email, role and quota gate. */
export async function authorizeStaff(
  req: Request,
  functionName: string,
  allowedRoles: readonly StaffRole[] | undefined = STAFF_ROLES,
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
  const claimDenial = evaluateStaffClaims(decoded, allowedRoles ?? STAFF_ROLES);
  if (claimDenial === 'anonymous_account') {
    return { principal: null, response: deny(403, 'Anonymous accounts are not permitted') };
  }
  if (claimDenial === 'unverified_email') {
    return { principal: null, response: deny(403, 'A verified staff email account is required') };
  }
  if (claimDenial === 'role_not_permitted') {
    return { principal: null, response: deny(403, 'Your staff role is not permitted to use this service') };
  }
  // A signed custom role claim is not sufficient: require exactly one active,
  // canonical Firestore membership and ensure the claim has not drifted.
  let role: StaffRole | null = null;
  try {
    const membershipSnapshot = await getFirestore(app)
      .collectionGroup('staff')
      .where('uid', '==', decoded.uid)
      .limit(2)
      .get();
    if (membershipSnapshot.docs.length !== 1) {
      return { principal: null, response: deny(403, 'An active staff membership is required') };
    }
    role = resolveCanonicalStaffRole(decoded.uid, membershipSnapshot.docs[0].data(), allowedRoles ?? STAFF_ROLES);
    if (!role || role !== decoded.role) {
      return { principal: null, response: deny(403, 'Staff membership does not authorize this service') };
    }
  } catch (error) {
    const errorName = error instanceof Error ? error.name : 'UnknownError';
    console.error(`[${functionName}] Canonical staff membership lookup failed [${errorName}]`);
    return { principal: null, response: deny(503, 'Staff authorization is temporarily unavailable') };
  }

  try {
    if (!await rateLimit(decoded.uid, functionName, maxPerMinute)) {
      return { principal: null, response: deny(429, 'Request limit reached. Try again shortly.') };
    }
  } catch (error) {
    const errorName = error instanceof Error ? error.name : 'UnknownError';
    console.error(`[${functionName}] Rate-limit check failed closed [${errorName}]`);
    return { principal: null, response: deny(503, 'Request protection is temporarily unavailable') };
  }

  // Count the actual stream after identity, role and quota checks. Do not call
  // arrayBuffer(): it would allocate the entire untrusted body before checking its size.
  const bodyStatus = await inspectRequestBodySize(req, 131_072);
  if (bodyStatus === 'too_large') {
    return { principal: null, response: deny(413, 'Request too large') };
  }
  if (bodyStatus === 'unreadable') {
    return { principal: null, response: deny(400, 'Request body could not be read') };
  }

  return { principal: { uid: decoded.uid, email: decoded.email, role }, response: null };
}

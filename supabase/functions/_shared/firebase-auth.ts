import { corsHeaders as supabaseCorsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'npm:jose@6.3.1';

const firebaseProjectId = Deno.env.get('FIREBASE_PROJECT_ID') || 'fire-buddy-f33c5';
const firebaseJwks = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
);

const allowedHeaders = new Set(
  (supabaseCorsHeaders['Access-Control-Allow-Headers'] || '')
    .split(',')
    .map((header) => header.trim())
    .filter(Boolean),
);
allowedHeaders.add('x-firebase-id-token');

export const firebaseCorsHeaders = {
  ...supabaseCorsHeaders,
  'Access-Control-Allow-Headers': [...allowedHeaders].join(', '),
};

export interface FirebaseIdentity {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  role: string | null;
  vehicleId: string | null;
  signInProvider: string | null;
}

export class FirebaseAuthError extends Error {
  constructor() {
    super('A valid Firebase sign-in is required.');
    this.name = 'FirebaseAuthError';
  }
}

function getStringClaim(payload: JWTPayload, key: string): string | null {
  return typeof payload[key] === 'string' ? payload[key] as string : null;
}

/**
 * Verify a client-issued Firebase ID token without a service-account private key.
 * Signature keys are Google's public Secure Token keys. This validates identity;
 * privileged Firebase Admin operations still require a trusted server identity.
 */
export async function requireFirebaseIdentity(req: Request): Promise<FirebaseIdentity> {
  const token = req.headers.get('x-firebase-id-token');
  if (!token || token.length > 16_384) throw new FirebaseAuthError();

  try {
    const { payload } = await jwtVerify(token, firebaseJwks, {
      algorithms: ['RS256'],
      issuer: `https://securetoken.google.com/${firebaseProjectId}`,
      audience: firebaseProjectId,
      clockTolerance: 5,
      maxTokenAge: '1 hour',
    });

    const now = Math.floor(Date.now() / 1000);
    if (
      typeof payload.sub !== 'string' ||
      payload.sub.length === 0 ||
      payload.sub.length > 128 ||
      typeof payload.auth_time !== 'number' ||
      payload.auth_time > now + 5
    ) {
      throw new FirebaseAuthError();
    }

    const firebase = payload.firebase;
    const signInProvider =
      firebase && typeof firebase === 'object' && 'sign_in_provider' in firebase &&
      typeof firebase.sign_in_provider === 'string'
        ? firebase.sign_in_provider
        : null;

    return {
      uid: payload.sub,
      email: getStringClaim(payload, 'email'),
      emailVerified: payload.email_verified === true,
      role: getStringClaim(payload, 'role'),
      vehicleId: getStringClaim(payload, 'vehicleId'),
      signInProvider,
    };
  } catch {
    throw new FirebaseAuthError();
  }
}

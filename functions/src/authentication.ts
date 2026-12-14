/**
 * Server-side Firebase ID-token verification boundary.
 *
 * The adapter is supplied by a trusted Firebase Admin SDK instance. This
 * function never trusts client-provided UID, role, organization or station.
 * It verifies token revocation and re-reads the Auth user before returning a
 * policy-ready identity. No HTTP/Callable endpoint is exported here.
 */
import type { VerifiedFirebaseIdentity } from './staffAuthorization';

export interface DecodedFirebaseStaffToken {
  uid: string;
  email_verified?: boolean;
  firebase?: { sign_in_provider?: string };
}

export interface FirebaseAdminAuthAdapter {
  verifyIdToken(token: string, checkRevoked: true): Promise<DecodedFirebaseStaffToken>;
  getUser(uid: string): Promise<{
    uid: string;
    disabled: boolean;
    emailVerified: boolean;
  }>;
}

export type AuthenticationFailureCode =
  | 'authorization_header_missing'
  | 'authorization_header_invalid'
  | 'token_invalid_or_revoked'
  | 'auth_user_unavailable'
  | 'auth_user_disabled'
  | 'anonymous_identity'
  | 'sign_in_provider_invalid'
  | 'email_unverified';

export class StaffAuthenticationError extends Error {
  constructor(readonly code: AuthenticationFailureCode) {
    super(code);
    this.name = 'StaffAuthenticationError';
  }
}

export interface AuthenticatedStaffContext {
  identity: VerifiedFirebaseIdentity;
  authUserDisabled: false;
}

function validFirebaseUid(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 128 || value.trim() !== value) {
    return false;
  }
  return ![...value].some((character) => {
    const code = character.charCodeAt(0);
    return code <= 31 || code >= 127 && code <= 159;
  });
}

export async function authenticateFirebaseStaffRequest(
  authorizationHeader: string | undefined,
  adminAuth: FirebaseAdminAuthAdapter,
): Promise<AuthenticatedStaffContext> {
  if (!authorizationHeader) {
    throw new StaffAuthenticationError('authorization_header_missing');
  }

  const match = /^Bearer ([^\s]+)$/i.exec(authorizationHeader.trim());
  if (!match || match[1].length > 8192) {
    throw new StaffAuthenticationError('authorization_header_invalid');
  }

  let decoded: DecodedFirebaseStaffToken;
  try {
    decoded = await adminAuth.verifyIdToken(match[1], true);
  } catch {
    throw new StaffAuthenticationError('token_invalid_or_revoked');
  }

  if (!validFirebaseUid(decoded.uid)) {
    throw new StaffAuthenticationError('token_invalid_or_revoked');
  }

  let user: Awaited<ReturnType<FirebaseAdminAuthAdapter['getUser']>>;
  try {
    user = await adminAuth.getUser(decoded.uid);
  } catch {
    throw new StaffAuthenticationError('auth_user_unavailable');
  }

  if (!validFirebaseUid(user.uid) || user.uid !== decoded.uid) {
    throw new StaffAuthenticationError('auth_user_unavailable');
  }
  if (user.disabled) {
    throw new StaffAuthenticationError('auth_user_disabled');
  }

  const signInProvider = decoded.firebase?.sign_in_provider;
  if (!signInProvider || signInProvider === 'anonymous') {
    throw new StaffAuthenticationError('anonymous_identity');
  }
  // The currently approved Firebase project enables email/password sign-in only.
  // Reject unexpected providers until a provider-specific review adds them.
  if (signInProvider !== 'password') {
    throw new StaffAuthenticationError('sign_in_provider_invalid');
  }
  if (decoded.email_verified !== true || user.emailVerified !== true) {
    throw new StaffAuthenticationError('email_unverified');
  }

  return {
    identity: {
      uid: user.uid,
      emailVerified: true,
      signInProvider,
    },
    authUserDisabled: false,
  };
}

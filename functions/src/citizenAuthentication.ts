/**
 * Citizen Firebase authentication boundary.
 *
 * Unlike staff authentication, citizen reports do not require a staff role,
 * verified email or a specific sign-in provider. They do require a valid,
 * non-revoked token, a matching live Auth user and an enabled account.
 */
import type { FirebaseAdminAuthAdapter } from './authentication';

export type CitizenAuthenticationFailureCode =
  | 'authorization_header_missing'
  | 'authorization_header_invalid'
  | 'token_invalid_or_revoked'
  | 'auth_user_unavailable'
  | 'auth_user_disabled'
  | 'anonymous_identity';

export class CitizenAuthenticationError extends Error {
  constructor(readonly code: CitizenAuthenticationFailureCode) {
    super(code);
    this.name = 'CitizenAuthenticationError';
  }
}

function validUid(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 128 ||
      value.trim() !== value) return false;
  return ![...value].some((character) => {
    const code = character.charCodeAt(0);
    return code <= 31 || (code >= 127 && code <= 159);
  });
}

export async function authenticateFirebaseCitizenRequest(
  authorizationHeader: string | undefined,
  adminAuth: FirebaseAdminAuthAdapter,
): Promise<{ readonly uid: string }> {
  if (!authorizationHeader) {
    throw new CitizenAuthenticationError('authorization_header_missing');
  }
  const match = /^Bearer ([^\s]+)$/i.exec(authorizationHeader.trim());
  if (!match || match[1].length > 8192) {
    throw new CitizenAuthenticationError('authorization_header_invalid');
  }

  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(match[1], true);
  } catch {
    throw new CitizenAuthenticationError('token_invalid_or_revoked');
  }
  if (!validUid(decoded.uid)) {
    throw new CitizenAuthenticationError('token_invalid_or_revoked');
  }

  let user;
  try {
    user = await adminAuth.getUser(decoded.uid);
  } catch {
    throw new CitizenAuthenticationError('auth_user_unavailable');
  }
  if (!validUid(user.uid) || user.uid !== decoded.uid) {
    throw new CitizenAuthenticationError('auth_user_unavailable');
  }
  if (user.disabled) {
    throw new CitizenAuthenticationError('auth_user_disabled');
  }

  const provider = decoded.firebase?.sign_in_provider;
  if (typeof provider !== 'string' || provider.length === 0 || provider === 'anonymous') {
    throw new CitizenAuthenticationError('anonymous_identity');
  }

  return Object.freeze({ uid: user.uid });
}

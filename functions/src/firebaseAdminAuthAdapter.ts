/**
 * Thin adapter over a trusted Firebase Admin Auth instance.
 * The underlying Admin SDK performs signature/issuer/audience checks and,
 * when requested, checks refresh-token revocation.
 */
import type {
  DecodedFirebaseStaffToken,
  FirebaseAdminAuthAdapter,
} from './authentication';

export interface FirebaseAdminAuthInstance {
  verifyIdToken(token: string, checkRevoked: true): Promise<DecodedFirebaseStaffToken>;
  getUser(uid: string): Promise<{
    uid: string;
    disabled: boolean;
    emailVerified: boolean;
  }>;
}

export class FirebaseAdminStaffAuthAdapter implements FirebaseAdminAuthAdapter {
  constructor(private readonly auth: FirebaseAdminAuthInstance) {}

  verifyIdToken(token: string, checkRevoked: true): Promise<DecodedFirebaseStaffToken> {
    return this.auth.verifyIdToken(token, checkRevoked);
  }

  getUser(uid: string): Promise<{
    uid: string;
    disabled: boolean;
    emailVerified: boolean;
  }> {
    return this.auth.getUser(uid);
  }
}

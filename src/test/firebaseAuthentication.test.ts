import { describe, expect, it, vi } from 'vitest';
import {
  authenticateFirebaseStaffRequest,
  StaffAuthenticationError,
  type FirebaseAdminAuthAdapter,
} from '../../functions/src/authentication';

const decoded = {
  uid: 'staff-1',
  email_verified: true,
  firebase: { sign_in_provider: 'password' },
};
const user = { uid: 'staff-1', disabled: false, emailVerified: true };
function adapter(overrides: Partial<FirebaseAdminAuthAdapter> = {}): FirebaseAdminAuthAdapter {
  return {
    verifyIdToken: vi.fn(async () => decoded),
    getUser: vi.fn(async () => user),
    ...overrides,
  };
}
async function expectAuthError(
  promise: Promise<unknown>,
  code: StaffAuthenticationError['code'],
) {
  await expect(promise).rejects.toMatchObject({ name: 'StaffAuthenticationError', code });
}

describe('Firebase Admin staff authentication boundary', () => {
  it('verifies a bearer token with revocation checking and re-reads Auth user state', async () => {
    const admin = adapter();
    const result = await authenticateFirebaseStaffRequest('Bearer synthetic-token', admin);
    expect(admin.verifyIdToken).toHaveBeenCalledWith('synthetic-token', true);
    expect(admin.getUser).toHaveBeenCalledWith('staff-1');
    expect(result).toEqual({
      identity: { uid: 'staff-1', emailVerified: true, signInProvider: 'password' },
      authUserDisabled: false,
    });
  });

  it('rejects missing and malformed bearer headers before calling Admin SDK', async () => {
    const admin = adapter();
    await expectAuthError(authenticateFirebaseStaffRequest(undefined, admin), 'authorization_header_missing');
    await expectAuthError(authenticateFirebaseStaffRequest('Basic abc', admin), 'authorization_header_invalid');
    await expectAuthError(authenticateFirebaseStaffRequest('Bearer a b', admin), 'authorization_header_invalid');
    expect(admin.verifyIdToken).not.toHaveBeenCalled();
  });

  it('rejects oversized tokens', async () => {
    await expectAuthError(
      authenticateFirebaseStaffRequest('Bearer ' + 'x'.repeat(8193), adapter()),
      'authorization_header_invalid',
    );
  });

  it('rejects invalid or revoked tokens without exposing SDK errors', async () => {
    const admin = adapter({
      verifyIdToken: vi.fn(async () => { throw new Error('internal verifier details'); }),
    });
    await expectAuthError(
      authenticateFirebaseStaffRequest('Bearer bad-token', admin),
      'token_invalid_or_revoked',
    );
  });

  it('rejects deleted or mismatched Auth user records', async () => {
    const admin = adapter({ getUser: vi.fn(async () => { throw new Error('not found'); }) });
    await expectAuthError(
      authenticateFirebaseStaffRequest('Bearer synthetic-token', admin),
      'auth_user_unavailable',
    );
    const mismatch = adapter({ getUser: vi.fn(async () => ({ ...user, uid: 'different-uid' })) });
    await expectAuthError(
      authenticateFirebaseStaffRequest('Bearer synthetic-token', mismatch),
      'auth_user_unavailable',
    );
  });

  it('rejects disabled Auth users', async () => {
    const admin = adapter({ getUser: vi.fn(async () => ({ ...user, disabled: true })) });
    await expectAuthError(
      authenticateFirebaseStaffRequest('Bearer synthetic-token', admin),
      'auth_user_disabled',
    );
  });

  it('rejects anonymous and missing sign-in provider identities', async () => {
    const anonymous = adapter({
      verifyIdToken: vi.fn(async () => ({ ...decoded, firebase: { sign_in_provider: 'anonymous' } })),
    });
    await expectAuthError(
      authenticateFirebaseStaffRequest('Bearer synthetic-token', anonymous),
      'anonymous_identity',
    );
    const missing = adapter({
      verifyIdToken: vi.fn(async () => ({ uid: 'staff-1', email_verified: true })),
    });
    await expectAuthError(
      authenticateFirebaseStaffRequest('Bearer synthetic-token', missing),
      'anonymous_identity',
    );
  });

  it('requires email verification in both token and current Auth user record', async () => {
    const tokenUnverified = adapter({
      verifyIdToken: vi.fn(async () => ({ ...decoded, email_verified: false })),
    });
    await expectAuthError(
      authenticateFirebaseStaffRequest('Bearer synthetic-token', tokenUnverified),
      'email_unverified',
    );
    const userUnverified = adapter({
      getUser: vi.fn(async () => ({ ...user, emailVerified: false })),
    });
    await expectAuthError(
      authenticateFirebaseStaffRequest('Bearer synthetic-token', userUnverified),
      'email_unverified',
    );
  });
  it('rejects empty, whitespace, overlong and control-character decoded UIDs before a user lookup', async () => {
    for (const uid of ['', '   ', 'x'.repeat(129), 'staff' + String.fromCharCode(133) + '1']) {
      const admin = adapter({
        verifyIdToken: vi.fn(async () => ({ ...decoded, uid })),
      });
      await expectAuthError(
        authenticateFirebaseStaffRequest('Bearer synthetic-token', admin),
        'token_invalid_or_revoked',
      );
      expect(admin.getUser).not.toHaveBeenCalled();
    }
  });

  it('rejects decoded tokens without an explicit verified-email claim', async () => {
    const admin = adapter({
      verifyIdToken: vi.fn(async () => ({
        uid: 'staff-1',
        firebase: { sign_in_provider: 'password' },
      })),
    });
    await expectAuthError(
      authenticateFirebaseStaffRequest('Bearer synthetic-token', admin),
      'email_unverified',
    );
  });

  it('rejects sign-in providers that are not enabled in the approved project configuration', async () => {
    for (const signInProvider of ['custom-provider-not-configured', 'google.com', 'phone']) {
      const admin = adapter({
        verifyIdToken: vi.fn(async () => ({
          ...decoded,
          firebase: { sign_in_provider: signInProvider },
        })),
      });
      await expectAuthError(
        authenticateFirebaseStaffRequest('Bearer synthetic-token', admin),
        'sign_in_provider_invalid',
      );
      expect(admin.getUser).toHaveBeenCalledWith('staff-1');
    }
  });

});

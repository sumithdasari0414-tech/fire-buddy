const test = require('node:test');
const assert = require('node:assert/strict');
const {
  authenticateFirebaseCitizenRequest,
  CitizenAuthenticationError,
} = require('../lib/citizenAuthentication');

function adapter(overrides = {}) {
  return {
    verifyIdToken: async (token, checkRevoked) => {
      assert.equal(token, 'valid-token');
      assert.equal(checkRevoked, true);
      return { uid: 'citizen-001', firebase: { sign_in_provider: 'google.com' } };
    },
    getUser: async (uid) => ({ uid, disabled: false, emailVerified: false }),
    ...overrides,
  };
}
const bearer = 'Bearer valid-token';

test('accepts enabled non-anonymous citizen account without staff-only email verification', async () => {
  const result = await authenticateFirebaseCitizenRequest(bearer, adapter());
  assert.deepEqual(result, { uid: 'citizen-001' });
  assert.equal(Object.isFrozen(result), true);
});

test('checks token revocation and rejects invalid or revoked tokens', async () => {
  await assert.rejects(
    authenticateFirebaseCitizenRequest(bearer, adapter({
      verifyIdToken: async (_token, checkRevoked) => {
        assert.equal(checkRevoked, true);
        throw new Error('revoked');
      },
    })),
    (error) => error instanceof CitizenAuthenticationError &&
      error.code === 'token_invalid_or_revoked',
  );
});

test('rejects anonymous identities', async () => {
  await assert.rejects(
    authenticateFirebaseCitizenRequest(bearer, adapter({
      verifyIdToken: async () => ({
        uid: 'citizen-001', firebase: { sign_in_provider: 'anonymous' },
      }),
    })),
    (error) => error.code === 'anonymous_identity',
  );
});

test('rejects disabled accounts and Auth lookup failures', async () => {
  await assert.rejects(
    authenticateFirebaseCitizenRequest(bearer, adapter({
      getUser: async (uid) => ({ uid, disabled: true, emailVerified: false }),
    })),
    (error) => error.code === 'auth_user_disabled',
  );
  await assert.rejects(
    authenticateFirebaseCitizenRequest(bearer, adapter({
      getUser: async () => { throw new Error('unavailable'); },
    })),
    (error) => error.code === 'auth_user_unavailable',
  );
});

test('rejects missing, malformed and mismatched identity data', async () => {
  await assert.rejects(
    authenticateFirebaseCitizenRequest(undefined, adapter()),
    (error) => error.code === 'authorization_header_missing',
  );
  await assert.rejects(
    authenticateFirebaseCitizenRequest('Bearer a b', adapter()),
    (error) => error.code === 'authorization_header_invalid',
  );
  await assert.rejects(
    authenticateFirebaseCitizenRequest(bearer, adapter({
      getUser: async () => ({ uid: 'different-user', disabled: false, emailVerified: false }),
    })),
    (error) => error.code === 'auth_user_unavailable',
  );
  await assert.rejects(
    authenticateFirebaseCitizenRequest(bearer, adapter({
      verifyIdToken: async () => ({ uid: 'bad\nuid', firebase: { sign_in_provider: 'password' } }),
    })),
    (error) => error.code === 'token_invalid_or_revoked',
  );
});

import { describe, expect, it, vi } from 'vitest';
import {
  FirebaseAdminStaffAuthAdapter,
  type FirebaseAdminAuthInstance,
} from '../../functions/src/firebaseAdminAuthAdapter';

describe('Firebase Admin staff auth adapter', () => {
  it('delegates token verification with revocation checking and reads current Auth state', async () => {
    const verifyIdToken = vi.fn(async () => ({
      uid: 'staff-1',
      email_verified: true,
      firebase: { sign_in_provider: 'password' },
    }));
    const getUser = vi.fn(async () => ({
      uid: 'staff-1', disabled: false, emailVerified: true,
    }));
    const adapter = new FirebaseAdminStaffAuthAdapter({
      verifyIdToken, getUser,
    } as unknown as FirebaseAdminAuthInstance);

    await expect(adapter.verifyIdToken('synthetic-token', true)).resolves.toMatchObject({
      uid: 'staff-1', email_verified: true,
    });
    await expect(adapter.getUser('staff-1')).resolves.toEqual({
      uid: 'staff-1', disabled: false, emailVerified: true,
    });
    expect(verifyIdToken).toHaveBeenCalledWith('synthetic-token', true);
    expect(getUser).toHaveBeenCalledWith('staff-1');
  });
});

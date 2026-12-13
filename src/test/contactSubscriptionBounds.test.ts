import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  addDoc: vi.fn(),
  collection: vi.fn(() => 'contacts-collection'),
  deleteDoc: vi.fn(),
  doc: vi.fn(),
  getAuth: vi.fn(() => ({})),
  limit: vi.fn((count: number) => ({ type: 'limit', count })),
  onSnapshot: vi.fn(),
  query: vi.fn((...args: unknown[]) => args),
  serverTimestamp: vi.fn(),
  signInAnonymously: vi.fn(),
  updateDoc: vi.fn(),
  where: vi.fn((...args: unknown[]) => ({ type: 'where', args })),
}));
vi.mock('firebase/auth', () => ({
  getAuth: mocks.getAuth,
  onAuthStateChanged: vi.fn(),
  signInAnonymously: mocks.signInAnonymously,
}));
vi.mock('firebase/firestore', () => ({
  addDoc: mocks.addDoc,
  collection: mocks.collection,
  deleteDoc: mocks.deleteDoc,
  doc: mocks.doc,
  limit: mocks.limit,
  onSnapshot: mocks.onSnapshot,
  query: mocks.query,
  serverTimestamp: mocks.serverTimestamp,
  updateDoc: mocks.updateDoc,
  where: mocks.where,
}));
vi.mock('@/integrations/firebase/client', () => ({
  db: {}, firebaseApp: {}, isFirebaseConfigured: true,
}));
vi.mock('@/integrations/firebase/demoSafety', () => ({
  assertOperationalWritesUnavailable: vi.fn(),
}));

import { subscribeContacts } from '@/integrations/firebase/contacts';

describe('personal contact subscription bounds', () => {
  beforeEach(() => vi.clearAllMocks());

  it('limits a signed-in user contact feed to 100 records', () => {
    const unsubscribe = vi.fn();
    mocks.onSnapshot.mockReturnValue(unsubscribe);

    const stop = subscribeContacts('synthetic-user-1', vi.fn(), vi.fn());

    expect(mocks.collection).toHaveBeenCalledWith({}, 'emergencyContacts');
    expect(mocks.where).toHaveBeenCalledWith('ownerUid', '==', 'synthetic-user-1');
    expect(mocks.limit).toHaveBeenCalledWith(100);
    expect(mocks.query).toHaveBeenCalledWith(
      'contacts-collection',
      { type: 'where', args: ['ownerUid', '==', 'synthetic-user-1'] },
      { type: 'limit', count: 100 },
    );
    stop();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('rejects blank owner IDs before opening a Firestore listener', () => {
    const onError = vi.fn();
    subscribeContacts('   ', vi.fn(), onError);
    expect(mocks.onSnapshot).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledTimes(1);
  });
});

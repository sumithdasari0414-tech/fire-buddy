import { beforeEach, describe, expect, it, vi } from 'vitest';

const firestore = vi.hoisted(() => ({
  addDoc: vi.fn(),
  collection: vi.fn(() => ({})),
  deleteDoc: vi.fn(),
  doc: vi.fn(() => ({})),
  getDocs: vi.fn(),
  limit: vi.fn(() => ({})),
  onSnapshot: vi.fn(),
  query: vi.fn(() => ({})),
  serverTimestamp: vi.fn(),
  updateDoc: vi.fn(),
  where: vi.fn(() => ({})),
}));
const authSdk = vi.hoisted(() => ({
  getAuth: vi.fn(() => ({})),
  onAuthStateChanged: vi.fn(),
  signInAnonymously: vi.fn(),
}));

vi.mock('@/integrations/firebase/client', () => ({
  db: {},
  firebaseApp: {},
  isFirebaseConfigured: false,
}));
vi.mock('firebase/firestore', () => ({
  ...firestore,
  GeoPoint: class GeoPoint {},
  Timestamp: class Timestamp {},
}));
vi.mock('firebase/auth', () => authSdk);

import { ensureUser, subscribeContacts } from '@/integrations/firebase/contacts';
import { fetchIncidents } from '@/integrations/firebase/incidents';

describe('Firebase reads and authentication fail closed without explicit configuration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('does not start anonymous authentication when Firebase is not configured', async () => {
    await expect(ensureUser()).rejects.toThrow('Firebase is not configured');
    expect(authSdk.onAuthStateChanged).not.toHaveBeenCalled();
    expect(authSdk.signInAnonymously).not.toHaveBeenCalled();
  });

  it('does not subscribe to personal contacts when Firebase is not configured', () => {
    const onError = vi.fn();
    const onData = vi.fn();

    const unsubscribe = subscribeContacts('synthetic-user', onData, onError);

    expect(typeof unsubscribe).toBe('function');
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({
      message: 'Firebase is not configured',
    }));
    expect(firestore.onSnapshot).not.toHaveBeenCalled();
    expect(firestore.query).not.toHaveBeenCalled();
  });

  it('rejects an empty contact owner identity before creating a query', () => {
    const onError = vi.fn();
    const onData = vi.fn();

    subscribeContacts('   ', onData, onError);

    expect(onError).toHaveBeenCalledWith(expect.objectContaining({
      message: 'A signed-in account is required',
    }));
    expect(firestore.onSnapshot).not.toHaveBeenCalled();
  });

  it('does not attempt incident collection reads when Firebase is not configured', async () => {
    await expect(fetchIncidents()).rejects.toThrow('Firebase is not configured');
    expect(firestore.getDocs).not.toHaveBeenCalled();
    expect(firestore.query).not.toHaveBeenCalled();
  });
});

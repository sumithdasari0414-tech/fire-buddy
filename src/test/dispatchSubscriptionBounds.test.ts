import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  collection: vi.fn(() => 'dispatch-collection'),
  doc: vi.fn(),
  getDoc: vi.fn(),
  limit: vi.fn((count: number) => ({ type: 'limit', count })),
  onSnapshot: vi.fn(),
  orderBy: vi.fn(() => 'requested-at-desc'),
  query: vi.fn((...args: unknown[]) => args),
}));
vi.mock('firebase/firestore', () => ({
  GeoPoint: class GeoPoint {},
  Timestamp: class Timestamp {},
  addDoc: vi.fn(),
  collection: mocks.collection,
  doc: mocks.doc,
  getDoc: mocks.getDoc,
  limit: mocks.limit,
  onSnapshot: mocks.onSnapshot,
  orderBy: mocks.orderBy,
  query: mocks.query,
  serverTimestamp: vi.fn(),
  updateDoc: vi.fn(),
}));
vi.mock('@/integrations/firebase/client', () => ({ db: {}, isFirebaseConfigured: true }));
vi.mock('@/integrations/firebase/demoSafety', () => ({
  assertOperationalWritesUnavailable: vi.fn(),
}));
vi.mock('@/integrations/firebase/schema', () => ({ COLLECTIONS: { dispatches: 'dispatches' } }));
vi.mock('@/integrations/firebase/audit', () => ({ writeAuditLog: vi.fn() }));
vi.mock('@/integrations/firebase/lifecycle', () => ({ setIncidentStatus: vi.fn() }));
vi.mock('@/integrations/firebase/vehicles', () => ({ setVehicleStatus: vi.fn() }));

import { subscribeDispatches } from '@/integrations/firebase/dispatches';

describe('dispatch subscription bounds', () => {
  beforeEach(() => vi.clearAllMocks());

  it('limits realtime dispatch reads to the newest 100 records', () => {
    const unsubscribe = vi.fn();
    mocks.onSnapshot.mockReturnValue(unsubscribe);

    const stop = subscribeDispatches(vi.fn(), vi.fn());

    expect(mocks.collection).toHaveBeenCalledWith({}, 'dispatches');
    expect(mocks.orderBy).toHaveBeenCalledWith('requested at', 'desc');
    expect(mocks.limit).toHaveBeenCalledWith(100);
    expect(mocks.query).toHaveBeenCalledWith(
      'dispatch-collection',
      'requested-at-desc',
      { type: 'limit', count: 100 },
    );
    expect(mocks.onSnapshot).toHaveBeenCalledTimes(1);
    stop();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });
});

import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(() => ({})),
  limit: vi.fn(() => ({})),
  onSnapshot: vi.fn(),
  query: vi.fn(() => ({})),
}));

vi.mock('@/integrations/firebase/client', () => ({ db: {}, isFirebaseConfigured: true }));
vi.mock('@/integrations/firebase/incidents', () => ({
  mapFirestoreIncident: (doc: { id: string }) => ({ id: doc.id }),
}));

describe('incident feed privacy and failure handling', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('removes the legacy persistent incident cache when the feed module loads', async () => {
    localStorage.setItem('firewatch_incidents_cache_v1', JSON.stringify([
      { id: 'legacy-private-record', location: { lat: 17.38, lng: 78.48 } },
    ]));

    await import('@/hooks/useIncidents');

    expect(localStorage.getItem('firewatch_incidents_cache_v1')).toBeNull();
  });

  it('does not persist incident snapshots in localStorage', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const firestore = await import('firebase/firestore');
    vi.mocked(firestore.onSnapshot).mockImplementation(((...args: unknown[]) => {
      const onData = args[1] as ((snapshot: unknown) => void) | undefined;
      onData?.({
        docs: [{ id: 'synthetic-incident', data: () => ({}) }],
        metadata: { fromCache: false },
      });
      return vi.fn();
    }) as never);

    const { useIncidents } = await import('@/hooks/useIncidents');
    const { result, unmount } = renderHook(() => useIncidents());

    await waitFor(() => expect(result.current.status).toBe('live'));
    expect(setItem).not.toHaveBeenCalled();
    expect(result.current.incidents).toHaveLength(1);
    unmount();
  });

  it('returns a generic feed error and never exposes raw provider exception details', async () => {
    vi.useFakeTimers();
    const firestore = await import('firebase/firestore');
    vi.mocked(firestore.onSnapshot).mockImplementation(((...args: unknown[]) => {
      const onError = args[2] as ((error: Error) => void) | undefined;
      onError?.(new Error('private-project-id permission denied with provider metadata'));
      return vi.fn();
    }) as never);

    const { useIncidents } = await import('@/hooks/useIncidents');
    const { result, unmount } = renderHook(() => useIncidents());

    await act(async () => {
      expect(result.current.error).toBe('Incident feed unavailable');
    });
    expect(result.current.error).not.toContain('private-project-id');
    unmount();
  });
});

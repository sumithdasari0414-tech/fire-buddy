import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onSnapshot } from 'firebase/firestore';
import { clearLegacyIncidentCache, useIncidents } from '@/hooks/useIncidents';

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

const mockedOnSnapshot = vi.mocked(onSnapshot);

describe('incident feed privacy and failure handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('removes the legacy persistent incident cache', () => {
    localStorage.setItem('firewatch_incidents_cache_v1', JSON.stringify([
      { id: 'legacy-private-record', location: { lat: 17.38, lng: 78.48 } },
    ]));

    clearLegacyIncidentCache();

    expect(localStorage.getItem('firewatch_incidents_cache_v1')).toBeNull();
  });

  it('labels cached snapshots stale even when the browser is online', async () => {
    const originalOnline = Object.getOwnPropertyDescriptor(navigator, 'onLine');
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
    mockedOnSnapshot.mockImplementation(((...args: unknown[]) => {
      const onData = args[1] as ((snapshot: unknown) => void) | undefined;
      onData?.({
        docs: [{ id: 'cached-synthetic-incident', data: () => ({}) }],
        metadata: { fromCache: true },
      });
      return vi.fn();
    }) as never);

    try {
      const { result, unmount } = renderHook(() => useIncidents());

      await waitFor(() => expect(result.current.status).toBe('stale'));
      expect(result.current.stale).toBe(true);
      unmount();
    } finally {
      if (originalOnline) Object.defineProperty(navigator, 'onLine', originalOnline);
      else Reflect.deleteProperty(navigator, 'onLine');
    }
  });

  it('does not persist incident snapshots in localStorage', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    mockedOnSnapshot.mockImplementation(((...args: unknown[]) => {
      const onData = args[1] as ((snapshot: unknown) => void) | undefined;
      onData?.({
        docs: [{ id: 'synthetic-incident', data: () => ({}) }],
        metadata: { fromCache: false },
      });
      return vi.fn();
    }) as never);

    const { result, unmount } = renderHook(() => useIncidents());

    await waitFor(() => expect(result.current.status).toBe('live'));
    expect(setItem).not.toHaveBeenCalled();
    expect(result.current.incidents).toHaveLength(1);
    unmount();
  });

  it('does not schedule automatic retries for Firestore permission-denied', () => {
    vi.useFakeTimers();
    mockedOnSnapshot.mockImplementation(((...args: unknown[]) => {
      const onError = args[2] as ((error: Error & { code?: string }) => void) | undefined;
      onError?.(Object.assign(new Error('permission denied'), { code: 'permission-denied' }));
      return vi.fn();
    }) as never);

    const { result, unmount } = renderHook(() => useIncidents());

    expect(result.current.status).toBe('error');
    expect(result.current.error).toBe('Incident feed unavailable');
    expect(vi.getTimerCount()).toBe(0);
    unmount();
  });

  it('applies jitter to transient retry delays without exceeding the first backoff cap', async () => {
    vi.useFakeTimers();
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    let listenerCalls = 0;
    mockedOnSnapshot.mockImplementation(((...args: unknown[]) => {
      listenerCalls += 1;
      const onError = args[2] as ((error: Error & { code?: string }) => void) | undefined;
      if (listenerCalls === 1) {
        onError?.(Object.assign(new Error('temporary outage'), { code: 'unavailable' }));
      }
      return vi.fn();
    }) as never);

    const { unmount } = renderHook(() => useIncidents());
    expect(mockedOnSnapshot).toHaveBeenCalledTimes(1);
    await act(async () => { vi.advanceTimersByTime(499); });
    expect(mockedOnSnapshot).toHaveBeenCalledTimes(1);
    await act(async () => { vi.advanceTimersByTime(1); });
    expect(mockedOnSnapshot).toHaveBeenCalledTimes(2);
    unmount();
    random.mockRestore();
  });

  it('continues bounded backoff retries for transient unavailable errors', async () => {
    vi.useFakeTimers();
    let listenerCalls = 0;
    mockedOnSnapshot.mockImplementation(((...args: unknown[]) => {
      listenerCalls += 1;
      const onError = args[2] as ((error: Error & { code?: string }) => void) | undefined;
      if (listenerCalls === 1) {
        onError?.(Object.assign(new Error('temporary outage'), { code: 'unavailable' }));
      }
      return vi.fn();
    }) as never);

    const { unmount } = renderHook(() => useIncidents());

    expect(mockedOnSnapshot).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(1);

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });

    expect(mockedOnSnapshot).toHaveBeenCalledTimes(2);
    unmount();
  });

  it('returns a generic feed error and never exposes raw provider exception details', async () => {
    vi.useFakeTimers();
    mockedOnSnapshot.mockImplementation(((...args: unknown[]) => {
      const onError = args[2] as ((error: Error) => void) | undefined;
      onError?.(new Error('private-project-id permission denied with provider metadata'));
      return vi.fn();
    }) as never);

    const { result, unmount } = renderHook(() => useIncidents());

    await act(async () => {
      expect(result.current.error).toBe('Incident feed unavailable');
    });
    expect(result.current.error).not.toContain('private-project-id');
    expect(result.current.incidents).toHaveLength(0);
    unmount();
  });
});

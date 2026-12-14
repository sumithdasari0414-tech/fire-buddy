import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearLegacyIncidentCache, useIncidents } from '@/hooks/useIncidents';
import { incidentRepository, IncidentRepositoryError } from '@/repositories/incidentRepository';

const listIncidents = vi.spyOn(incidentRepository, 'listIncidents');

const syntheticIncident = { id: 'synthetic-incident-01' } as never;

describe('incident feed repository boundary and privacy', () => {
  beforeEach(() => {
    listIncidents.mockReset();
    localStorage.clear();
  });

  it('removes the legacy persistent incident cache', () => {
    localStorage.setItem('firewatch_incidents_cache_v1', JSON.stringify([
      { id: 'legacy-private-record', location: { lat: 17.38, lng: 78.48 } },
    ]));

    clearLegacyIncidentCache();

    expect(localStorage.getItem('firewatch_incidents_cache_v1')).toBeNull();
  });

  it('uses a bounded repository request and reports unavailable when no trusted adapter is configured', async () => {
    listIncidents.mockRejectedValue(new IncidentRepositoryError('not_configured'));

    const { result, unmount } = renderHook(() => useIncidents());

    await waitFor(() => expect(result.current.status).toBe('unavailable'));
    expect(result.current.error).toBe('Incident feed unavailable');
    expect(result.current.incidents).toHaveLength(0);
    expect(listIncidents).toHaveBeenCalledWith({ limit: 50 });
    unmount();
  });

  it('treats an explicit permission denial as unavailable data without exposing details', async () => {
    listIncidents.mockRejectedValue(new IncidentRepositoryError('permission_denied'));

    const { result, unmount } = renderHook(() => useIncidents());

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBe('Incident feed unavailable');
    expect(result.current.incidents).toHaveLength(0);
    unmount();
  });

  it('preserves stale provenance from a repository response', async () => {
    listIncidents.mockResolvedValue({
      items: [syntheticIncident],
      nextCursor: null,
      source: 'trusted_backend',
      freshness: 'stale',
      observedAt: '2026-12-14T00:00:00.000Z',
    });

    const { result, unmount } = renderHook(() => useIncidents());

    await waitFor(() => expect(result.current.status).toBe('stale'));
    expect(result.current.stale).toBe(true);
    expect(result.current.incidents).toHaveLength(1);
    unmount();
  });

  it('does not persist incident snapshots in localStorage', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    listIncidents.mockResolvedValue({
      items: [syntheticIncident],
      nextCursor: null,
      source: 'trusted_backend',
      freshness: 'live',
      observedAt: '2026-12-14T00:00:00.000Z',
    });

    const { result, unmount } = renderHook(() => useIncidents());

    await waitFor(() => expect(result.current.status).toBe('live'));
    expect(setItem).not.toHaveBeenCalled();
    expect(result.current.incidents).toHaveLength(1);
    setItem.mockRestore();
    unmount();
  });

  it('sanitizes repository failures instead of exposing provider details', async () => {
    listIncidents.mockRejectedValue(new Error('private-project-id permission denied with provider metadata'));

    const { result, unmount } = renderHook(() => useIncidents());

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBe('Incident feed unavailable');
    expect(result.current.error).not.toContain('private-project-id');
    expect(result.current.incidents).toHaveLength(0);
    unmount();
  });

  it('reloads through the same repository boundary', async () => {
    listIncidents.mockResolvedValue({
      items: [],
      nextCursor: null,
      source: 'demo',
      freshness: 'live',
      observedAt: null,
    });

    const { result, unmount } = renderHook(() => useIncidents());
    await waitFor(() => expect(result.current.status).toBe('live'));

    await act(async () => {
      result.current.reload();
    });

    await waitFor(() => expect(listIncidents).toHaveBeenCalledTimes(2));
    unmount();
  });
});

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  IncidentFeedClientError,
  listAuthorizedIncidents,
} from '@/integrations/firebase/incidentFeed';
import type { PublicIncidentSummary } from '@/integrations/firebase/incidentSummaryContract';

export type AuthorizedIncidentFeedStatus =
  | 'loading' | 'available' | 'empty' | 'error' | 'unavailable';

export interface AuthorizedIncidentFeedState {
  items: PublicIncidentSummary[];
  status: AuthorizedIncidentFeedStatus;
  error: string | null;
  nextCursor: string | null;
  observedAt: string | null;
  hasMore: boolean;
  loadingMore: boolean;
  loadMore: () => Promise<void>;
  reload: () => Promise<void>;
}

/**
 * Read-only staff feed. It never caches operational records across sessions
 * and exposes only the minimal incident-summary contract.
 */
export function useAuthorizedIncidentFeed(pageSize = 25): AuthorizedIncidentFeedState {
  const [items, setItems] = useState<PublicIncidentSummary[]>([]);
  const [status, setStatus] = useState<AuthorizedIncidentFeedStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [observedAt, setObservedAt] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const activeRequest = useRef(0);
  const requestSequence = useRef(0);
  const generation = useRef(0);

  const loadPage = useCallback(async (cursor: string | null, replace: boolean) => {
    if (activeRequest.current !== 0) return;
    const requestId = ++requestSequence.current;
    activeRequest.current = requestId;
    const currentGeneration = generation.current;
    if (replace) {
      setStatus('loading');
      setError(null);
      setItems([]);
      setNextCursor(null);
      setObservedAt(null);
    } else {
      setLoadingMore(true);
    }
    try {
      const page = await listAuthorizedIncidents({
        limit: pageSize,
        ...(cursor ? { cursor } : {}),
      });
      if (currentGeneration !== generation.current) return;
      setItems((current) => {
        const combined = replace ? page.items : [...current, ...page.items];
        const seen = new Set<string>();
        return combined.filter((item) => {
          if (seen.has(item.id)) return false;
          seen.add(item.id);
          return true;
        });
      });
      setNextCursor(page.nextCursor);
      setObservedAt(page.observedAt);
      setStatus(page.items.length === 0 && replace ? 'empty' : 'available');
      setError(null);
    } catch (cause) {
      if (currentGeneration !== generation.current) return;
      const unavailable = cause instanceof IncidentFeedClientError
        && cause.code === 'backend_not_configured';
      setStatus(unavailable ? 'unavailable' : 'error');
      setError('Authorized incident feed is unavailable.');
      if (replace) setItems([]);
    } finally {
      if (activeRequest.current === requestId) activeRequest.current = 0;
      setLoadingMore(false);
    }
  }, [pageSize]);

  const reload = useCallback(async () => {
    generation.current += 1;
    activeRequest.current = 0;
    await loadPage(null, true);
  }, [loadPage]);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore || activeRequest.current !== 0) return;
    await loadPage(nextCursor, false);
  }, [loadPage, loadingMore, nextCursor]);

  useEffect(() => {
    void loadPage(null, true);
    return () => {
      generation.current += 1;
    };
  }, [loadPage]);

  return {
    items,
    status,
    error,
    nextCursor,
    observedAt,
    hasMore: nextCursor !== null,
    loadingMore,
    loadMore,
    reload,
  };
}

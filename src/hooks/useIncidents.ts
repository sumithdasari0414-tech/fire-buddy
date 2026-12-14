// Shared incident-feed store backed by an application repository boundary.
// Dashboard components never query Firestore directly. The active repository
// remains fail-closed until a trusted, bounded incident-list callable exists.
import { useEffect, useState } from 'react';
import { incidentRepository, IncidentRepositoryError } from '@/repositories/incidentRepository';
import type { Incident } from '@/data/mockData';

export type FeedStatus = 'loading' | 'live' | 'stale' | 'error' | 'unavailable';

export interface IncidentsState {
  incidents: Incident[];
  loading: boolean;
  error: string | null;
  stale: boolean;
  status: FeedStatus;
  reload: () => void;
}

// Remove the legacy persistent incident cache. Incident details and locations
// must not survive sign-out, browser restarts, or use of a shared device.
const LEGACY_CACHE_KEY = 'firewatch_incidents_cache_v1';

export function clearLegacyIncidentCache(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LEGACY_CACHE_KEY);
  } catch {
    // Storage may be disabled; no incident data is written to it anymore.
  }
}

clearLegacyIncidentCache();
const MAX_INCIDENT_PAGE_SIZE = 50;

interface StoreState {
  incidents: Incident[];
  status: FeedStatus;
  error: string | null;
}

let state: StoreState = { incidents: [], status: 'loading', error: null };
let subscriberCount = 0;
let requestInFlight = false;
let requestGeneration = 0;
const listeners = new Set<() => void>();

function setState(patch: Partial<StoreState>): void {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function loadIncidents(force = false): void {
  if (requestInFlight && !force) return;
  requestInFlight = true;
  const generation = ++requestGeneration;
  setState({ incidents: [], status: 'loading', error: null });

  void incidentRepository.listIncidents({ limit: MAX_INCIDENT_PAGE_SIZE })
    .then((page) => {
      if (generation !== requestGeneration) return;
      setState({
        incidents: page.items,
        status: page.freshness === 'unavailable' ? 'unavailable' : page.freshness,
        error: page.freshness === 'unavailable' ? 'Incident feed unavailable' : null,
      });
    })
    .catch((error: unknown) => {
      if (generation !== requestGeneration) return;
      const code = error instanceof IncidentRepositoryError ? error.code : 'unavailable';
      setState({
        incidents: [],
        status: code === 'not_configured' ? 'unavailable' : 'error',
        error: 'Incident feed unavailable',
      });
    })
    .finally(() => {
      if (generation === requestGeneration) requestInFlight = false;
    });
}

export function useIncidents(): IncidentsState {
  const [, setTick] = useState(0);

  useEffect(() => {
    const rerender = () => setTick((tick) => tick + 1);
    listeners.add(rerender);
    subscriberCount += 1;
    if (subscriberCount === 1) loadIncidents();

    return () => {
      listeners.delete(rerender);
      subscriberCount = Math.max(0, subscriberCount - 1);
    };
  }, []);

  const reload = () => {
    if (subscriberCount > 0) loadIncidents(true);
  };

  return {
    incidents: state.incidents,
    loading: state.status === 'loading',
    error: state.status === 'error' || state.status === 'unavailable' ? state.error : null,
    stale: state.status === 'stale',
    status: state.status,
    reload,
  };
}

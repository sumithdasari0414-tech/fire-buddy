// Shared realtime incident store.
// A single Firestore onSnapshot listener is shared by every component that
// calls useIncidents() — no duplicate reads. Includes:
//   - realtime live updates
//   - auto-retry with exponential backoff on listener failure
//   - cache freshness detection (cached snapshots are never labelled live)
//   - no persistent browser storage for incident records
//   - proper listener teardown when no subscribers remain
import { useEffect, useState } from "react";
import { collection, limit, onSnapshot, query } from "firebase/firestore";
import { db, isFirebaseConfigured } from "@/integrations/firebase/client";
import { mapFirestoreIncident } from "@/integrations/firebase/incidents";
import type { Incident } from "@/data/mockData";

export type FeedStatus = "loading" | "live" | "stale" | "error";

export interface IncidentsState {
  incidents: Incident[];
  loading: boolean;
  error: string | null;
  /** True when Firestore serves a cached snapshot that is not yet server-confirmed. */
  stale: boolean;
  status: FeedStatus;
  reload: () => void;
}

// Remove the legacy persistent incident cache. Incident details and locations
// must not survive sign-out, browser restarts, or use of a shared device.
const LEGACY_CACHE_KEY = "firewatch_incidents_cache_v1";

export function clearLegacyIncidentCache(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(LEGACY_CACHE_KEY);
  } catch {
    // Storage may be disabled; no incident data is written to it anymore.
  }
}

clearLegacyIncidentCache();
const MAX_DOCS = 50;
const RETRY_BASE_MS = 1000;
const RETRY_MAX_MS = 30000;

interface StoreState {
  incidents: Incident[];
  status: FeedStatus;
  error: string | null;
}

// Module-level shared store.
let state: StoreState = { incidents: [], status: "loading", error: null };
let unsubscribe: (() => void) | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryAttempt = 0;
let subscriberCount = 0;
const listeners = new Set<() => void>();

function setState(patch: Partial<StoreState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function clearRetry() {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
}

// Authorization and request/configuration failures will not recover by retrying.
// In particular, permission-denied must not create a repeating request loop.
const NON_RETRYABLE_FIRESTORE_CODES = new Set([
  "permission-denied",
  "unauthenticated",
  "invalid-argument",
  "failed-precondition",
  "unimplemented",
  "not-found",
  "already-exists",
]);

function shouldRetryListenerError(error: unknown): boolean {
  if (!error || typeof error !== "object" || !("code" in error)) return true;
  const rawCode = (error as { code?: unknown }).code;
  if (typeof rawCode !== "string") return true;
  const code = rawCode.replace(/^firestore\//, "");
  return !NON_RETRYABLE_FIRESTORE_CODES.has(code);
}

function scheduleRetry() {
  clearRetry();
  const exponentialCap = Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** retryAttempt);
  // Equal jitter spreads reconnects across clients while preserving a floor
  // that prevents immediate retry loops. The delay never exceeds the cap.
  const minimumDelay = Math.ceil(exponentialCap / 2);
  const jitterRange = exponentialCap - minimumDelay;
  const delay = minimumDelay + Math.floor(Math.random() * (jitterRange + 1));
  retryAttempt += 1;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    if (subscriberCount > 0) startListener();
  }, delay);
}

function startListener() {
  if (unsubscribe || !isFirebaseConfigured) {
    if (!isFirebaseConfigured) setState({ status: "error", error: "Firebase is not configured" });
    return;
  }
  try {
    let listenerFailed = false;
    const unsubscribeListener = onSnapshot(
      query(collection(db, "incidents"), limit(MAX_DOCS)),
      (snap) => {
        retryAttempt = 0; // healthy connection resets backoff
        const incidents = snap.docs.map((d) => mapFirestoreIncident({ id: d.id, ...d.data() }));
        // A cache snapshot is never proof of current server state, even if the
        // browser reports that it is online and a server refresh may follow.
        setState({ incidents, status: snap.metadata.fromCache ? "stale" : "live", error: null });
      },
      (error) => {
        // Do not persist or replay incident records after a failed subscription.
        // Provider details are not exposed to the UI. Retry transient failures
        // only; authorization/configuration failures wait for explicit reload.
        listenerFailed = true;
        unsubscribe = null;
        setState({ incidents: [], status: "error", error: "Incident feed unavailable" });
        if (shouldRetryListenerError(error)) scheduleRetry();
        else clearRetry();
      }
    );
    // A synchronous SDK/mock error can fire before onSnapshot returns its
    // unsubscribe function. Do not retain a dead handle that blocks retries.
    if (listenerFailed) unsubscribeListener();
    else unsubscribe = unsubscribeListener;
  } catch (error) {
    unsubscribe = null;
    setState({ incidents: [], status: "error", error: "Incident feed unavailable" });
    if (shouldRetryListenerError(error)) scheduleRetry();
    else clearRetry();
  }
}

function stopListener() {
  clearRetry();
  retryAttempt = 0;
  if (unsubscribe) {
    unsubscribe();
    unsubscribe = null;
  }
}

export function useIncidents(): IncidentsState {
  const [, setTick] = useState(0);

  useEffect(() => {
    const rerender = () => setTick((t) => t + 1);
    listeners.add(rerender);
    subscriberCount += 1;
    if (subscriberCount === 1) startListener(); // first subscriber opens the shared feed
    return () => {
      listeners.delete(rerender);
      subscriberCount -= 1;
      if (subscriberCount === 0) stopListener(); // last unsubscribe tears down the listener
    };
  }, []);

  const reload = () => {
    // Manual retry: tear down and restart the shared listener immediately.
    stopListener();
    setState({ status: "loading", error: null });
    startListener();
  };

  return {
    incidents: state.incidents,
    loading: state.status === "loading",
    error: state.status === "error" ? state.error : null,
    stale: state.status === "stale",
    status: state.status,
    reload,
  };
}

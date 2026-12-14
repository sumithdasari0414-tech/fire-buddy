// Shows whether the optional data connection is reachable or stale.
import { WifiOff, RefreshCw } from 'lucide-react';
import { useIncidents } from '@/hooks/useIncidents';

export function ConnectionStatusBanner() {
  const { status, stale, error, reload } = useIncidents();

  if (status === 'live' || status === 'loading') return null;
  const incidentFeedUnavailable = error === 'Incident feed unavailable';

  return (
    <div role="status" aria-live="polite" data-testid="connection-status-banner" className="flex items-center justify-between gap-3 px-4 py-1.5 bg-warning/10 border-b border-warning/30">
      <div className="flex items-center gap-2 min-w-0">
        <WifiOff className="w-3.5 h-3.5 text-warning flex-shrink-0" aria-hidden="true" />
        <p className="text-[11px] font-mono text-warning truncate">
          {incidentFeedUnavailable
            ? 'INCIDENT FEED UNAVAILABLE — no trusted read adapter is configured; no incident request is sent.'
            : stale
              ? 'DATA CONNECTION UNREACHABLE — showing cached or demo content. Manual retry available.'
              : `DATA SOURCE OFFLINE — ${error ?? 'no cached data available'}. Manual retry available.`}
        </p>
      </div>
      {!incidentFeedUnavailable && (
        <button
          type="button"
          aria-label="Retry data connection"
          onClick={reload}
          className="flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono text-warning border border-warning/40 rounded hover:bg-warning/10 transition-colors flex-shrink-0"
        >
          <RefreshCw className="w-2.5 h-2.5" aria-hidden="true" /> RETRY
        </button>
      )}
    </div>
  );
}

import { useAuthorizedIncidentFeed } from '@/hooks/useAuthorizedIncidentFeed';
import { RefreshCw, ShieldCheck, Clock3, AlertTriangle, ChevronDown } from 'lucide-react';

function queryObservationLabel(observedAt: string | null): string {
  if (!observedAt) return 'Query time unavailable';
  const parsed = Date.parse(observedAt);
  if (!Number.isFinite(parsed) || parsed > Date.now() + 5 * 60_000) return 'Query timestamp unverified';
  return `Query observed ${new Date(parsed).toLocaleString()}`;
}

/** Read-only operational projection. It intentionally has no assignment or dispatch controls. */
export function AuthorizedIncidentFeedPanel() {
  const feed = useAuthorizedIncidentFeed(25);

  return (
    <section className="h-full overflow-y-auto" aria-labelledby="authorized-feed-title">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
        <div>
          <h1 id="authorized-feed-title" className="flex items-center gap-2 text-sm font-bold tracking-tight">
            <ShieldCheck className="h-4 w-4" /> AUTHORIZED INCIDENT FEED
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">Read-only server projection · no assignment or dispatch actions</p>
        </div>
        <button type="button" onClick={() => void feed.reload()} disabled={feed.status === 'loading'}
          className="inline-flex items-center gap-2 rounded border border-border px-3 py-2 text-xs disabled:opacity-50">
          <RefreshCw className="h-3 w-3" /> Refresh
        </button>
      </header>

      <div className="space-y-3 p-4">
        <div role="note" className="flex items-center gap-2 rounded border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          This feed requires an authenticated staff membership. Query time is not source freshness; no live operational status is claimed.
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span>{feed.items.length} records in this page</span>
          <span className="inline-flex items-center gap-1"><Clock3 className="h-3 w-3" />{queryObservationLabel(feed.observedAt)}</span>
        </div>

        {feed.status === 'loading' && <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading authorized incident summaries…</p>}
        {feed.status === 'unavailable' && <p role="status" className="rounded border border-border p-4 text-sm">Trusted backend is not configured. No demo data is substituted.</p>}
        {feed.status === 'error' && <div role="alert" className="rounded border border-destructive/30 p-4 text-sm">{feed.error ?? 'Incident feed unavailable.'}</div>}
        {feed.status === 'empty' && <p className="rounded border border-border p-6 text-center text-sm text-muted-foreground">No authorized incident summaries were returned.</p>}

        {feed.items.length > 0 && (
          <ul className="divide-y divide-border rounded border border-border">
            {feed.items.map((item) => (
              <li key={item.id} className="space-y-1 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold">{item.id}</span>
                  <span className="rounded bg-secondary px-2 py-1 text-[10px] uppercase">{item.status ?? 'status unverified'}</span>
                </div>
                <p className="text-sm font-medium">{item.title ?? 'Incident title unavailable'}</p>
                <p className="text-xs text-muted-foreground">{item.city ?? 'Area unavailable'}{item.incidentDate ? ` · ${new Date(item.incidentDate).toLocaleString()}` : ''}</p>
                {item.severity && <p className="text-[11px] text-muted-foreground">Reported severity: {item.severity}</p>}
              </li>
            ))}
          </ul>
        )}

        {feed.hasMore && (
          <button type="button" onClick={() => void feed.loadMore()} disabled={feed.loadingMore}
            className="inline-flex items-center gap-2 rounded border border-border px-3 py-2 text-xs disabled:opacity-50">
            <ChevronDown className="h-3 w-3" /> {feed.loadingMore ? 'Loading…' : 'Load more'}
          </button>
        )}
      </div>
    </section>
  );
}

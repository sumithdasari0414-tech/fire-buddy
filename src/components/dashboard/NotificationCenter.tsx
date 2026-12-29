import { Bell, CheckCheck, AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { useIncidentNotifications } from '@/hooks/useIncidentNotifications';

export function NotificationCenter() {
  const { notifications, unread, markRead, status, reload } = useIncidentNotifications();

  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-border">
        <div>
          <h2 className="text-sm font-bold tracking-tight">INCIDENT UPDATES</h2>
          <p className="text-xs text-muted-foreground">{unread} unread in this session</p>
        </div>
        <button disabled={!unread} onClick={() => markRead(notifications.map(item => item.key))}
          className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-xs disabled:opacity-50">
          <CheckCheck className="h-4 w-4" /> Mark all read
        </button>
      </div>
      {(status === 'stale' || status === 'error') && (
        <div role="status" className="flex items-center justify-between gap-3 bg-warning/10 p-3 text-sm text-warning">
          <span>{status === 'stale' ? 'Showing cached incident updates.' : 'Incident feed unavailable.'}</span>
          <button onClick={reload} className="inline-flex items-center gap-1 underline"><RefreshCw className="h-4 w-4" /> Retry</button>
        </div>
      )}
      <div className="flex-1 overflow-y-auto divide-y divide-border">
        {status === 'loading' && <p role="status" className="p-4 text-sm text-muted-foreground">Loading incident updates…</p>}
        {status === 'live' && notifications.length === 0 && <p className="p-4 text-sm text-muted-foreground">No incidents in the current feed.</p>}
        {notifications.map(({ key, incident, read }) => {
          const Icon = incident.status === 'resolved' ? CheckCircle2 : ['critical', 'high'].includes(incident.severity) ? AlertTriangle : Bell;
          return (
            <div key={key} className={`flex items-start gap-3 p-4 ${!read ? 'bg-secondary/30' : ''}`}>
              <Icon className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{incident.id} · {incident.severity} · {incident.status.replace(/_/g, ' ')}</p>
                <p className="text-xs text-muted-foreground">{incident.location.street} · {incident.reportedAt}</p>
              </div>
              {!read && <button onClick={() => markRead([key])} className="text-xs underline text-muted-foreground">Mark read</button>}
            </div>
          );
        })}
      </div>
    </div>
  );
}


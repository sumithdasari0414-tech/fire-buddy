import { useState } from 'react';
import { Bell, CheckCheck, AlertTriangle, CheckCircle2, RefreshCw, ArrowRight } from 'lucide-react';
import { useIncidentNotifications } from '@/hooks/useIncidentNotifications';
import { useI18n } from '@/i18n/I18nProvider';
import { incidentLabel } from '@/i18n/incidentLabelTranslations';

export function NotificationCenter({ onSelectIncident }: { onSelectIncident?: (id: string) => void }) {
  const { t } = useI18n();
  const { notifications, unread, markRead, status, reload } = useIncidentNotifications();
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');
  const visible = notifications.filter(item => filter === 'all' || (filter === 'read' ? item.read : !item.read));

  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-border">
        <div>
          <h2 className="text-sm font-bold tracking-tight">{t('feed.updates')}</h2>
          <p className="text-xs text-muted-foreground">{t('feed.unreadCount', { n: unread })}</p>
        </div>
        <button disabled={!unread} onClick={() => markRead(notifications.map(item => item.key))}
          className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-xs disabled:opacity-50">
          <CheckCheck className="h-4 w-4" /> {t('feed.markAll')}
        </button>
      </div>
      <div className="flex flex-wrap gap-2 border-b border-border px-4 py-2" role="group" aria-label={t('feed.filter')}>
        {(['all', 'unread', 'read'] as const).map(value => <button key={value} onClick={() => setFilter(value)} aria-pressed={filter === value}
          className={`rounded-md px-3 py-1.5 text-xs ${filter === value ? 'bg-primary text-primary-foreground' : 'bg-secondary'}`}>
          {t('feed.' + value)}
        </button>)}
      </div>
      {(status === 'stale' || status === 'error') && (
        <div role="status" className="flex items-center justify-between gap-3 bg-warning/10 p-3 text-sm text-warning">
          <span>{t(status === 'stale' ? 'feed.cached' : 'feed.unavailable')}</span>
          <button onClick={reload} className="inline-flex items-center gap-1 underline"><RefreshCw className="h-4 w-4" /> {t('feed.retry')}</button>
        </div>
      )}
      <div className="flex-1 overflow-y-auto divide-y divide-border">
        {status === 'loading' && <p role="status" className="p-4 text-sm text-muted-foreground">{t('feed.loading')}</p>}
        {status === 'live' && notifications.length === 0 && <p className="p-4 text-sm text-muted-foreground">{t('feed.empty')}</p>}
        {notifications.length > 0 && !visible.length && <p role="status" className="p-4 text-sm text-muted-foreground">{t('feed.noMatches')}</p>}
        {visible.map(({ key, incident, read }) => {
          const Icon = incident.status === 'resolved' ? CheckCircle2 : ['critical', 'high'].includes(incident.severity) ? AlertTriangle : Bell;
          return (
            <div key={key} className={`flex items-start gap-3 p-4 ${!read ? 'bg-secondary/30' : ''}`}>
              <Icon className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{incident.id} · {incidentLabel(incident.severity, t)} · {incidentLabel(incident.status, t)}</p>
                <p className="text-xs text-muted-foreground">{incident.location.street} · {incident.reportedAt}</p>
              </div>
              <div className="flex flex-wrap justify-end gap-3">
                {!read && <button onClick={() => markRead([key])} className="text-xs underline text-muted-foreground">{t('feed.markRead')}</button>}
                {onSelectIncident && <button onClick={() => { markRead([key]); onSelectIncident(incident.id); }}
                  className="inline-flex items-center gap-1 text-xs text-primary">{t('feed.open')} <ArrowRight className="h-3 w-3" /></button>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Shared loading / error / empty states for Firestore-backed incident views.
import { Loader2, AlertTriangle, Flame, RefreshCw } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';

export function IncidentsLoading({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center justify-center h-full min-h-[200px] gap-3 text-muted-foreground">
      <Loader2 className="w-6 h-6 animate-spin motion-reduce:animate-none text-primary" />
      <p className="text-xs font-mono">{label ?? t('feed.loading')}</p>
    </div>
  );
}

export function IncidentsError({ error, onRetry }: { error: string; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <div role="alert" className="flex flex-col items-center justify-center h-full min-h-[200px] gap-3 text-center p-6">
      <AlertTriangle className="w-6 h-6 text-critical" />
      <div>
        <p className="text-sm font-semibold text-foreground">{t('feed.loadError')}</p>
        <p className="text-xs text-muted-foreground mt-1 font-mono break-all">{error}</p>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-secondary border border-border rounded-lg text-xs font-mono hover:bg-muted transition-colors"
        >
          <RefreshCw className="w-3 h-3" /> {t('feed.retry')}
        </button>
      )}
    </div>
  );
}

export function IncidentsEmpty({ onRefresh }: { onRefresh?: () => void }) {
  const { t } = useI18n();
  return (
    <div role="status" className="flex flex-col items-center justify-center h-full min-h-[200px] gap-3 text-center p-4 text-muted-foreground">
      <Flame className="w-6 h-6" />
      <p className="text-xs font-mono">{t('feed.empty')}</p>
      <p className="text-xs">{t('feed.emptyFeed')}</p>
      {onRefresh && <button onClick={onRefresh} className="rounded-md border border-border px-3 py-2 text-xs text-foreground">{t('feed.refresh')}</button>}
    </div>
  );
}

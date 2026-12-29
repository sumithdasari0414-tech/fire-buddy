import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import type { Incident } from '@/data/mockData';
import { useIncidents } from '@/hooks/useIncidents';
import { useIncidentById } from '@/hooks/useIncidentById';
import { fetchSourcesForIncident, type IncidentSource } from '@/integrations/firebase/sources';
import { StatusBadge, type BadgeVariant } from './StatusBadge';
import { IncidentsLoading, IncidentsError, IncidentsEmpty } from './IncidentsDataState';
import { LifecycleControls } from './LifecycleControls';
import { hasMapLocation } from '@/lib/mapLocations';
import { useI18n } from '@/i18n/I18nProvider';
import { incidentLabel } from '@/i18n/incidentLabelTranslations';
import { Clock, Building, Link2, ExternalLink, Loader2 } from 'lucide-react';

export function IncidentPanel({ selectedId, onSelect, onOpenMap }: {
  selectedId?: string;
  onSelect: (id: string) => void;
  onOpenMap?: () => void;
}) {
  const { t } = useI18n();
  const { incidents, loading, error, reload } = useIncidents();
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState('all');
  const [page, setPage] = useState(1);
  const liveSelected = incidents.find(i => i.id === selectedId);
  const archiveSelected = useIncidentById(!loading && selectedId && !liveSelected ? selectedId : undefined);
  const selected = liveSelected ?? archiveSelected.incident;
  const filtered = incidents.filter(incident => {
    const query = search.trim().toLowerCase();
    const matchesText = !query || [incident.id, incident.location.street, incident.location.city, incident.description]
      .some(value => value.toLowerCase().includes(query));
    return matchesText && (severity === 'all' || incident.severity === severity);
  });
  const pageCount = Math.max(1, Math.ceil(filtered.length / 20));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * 20, currentPage * 20);

  if ((loading && !selected) || (selectedId && archiveSelected.loading && !selected)) return <IncidentsLoading />;
  if (error && !selected && !selectedId) return <IncidentsError error={error} onRetry={reload} />;
  if (selectedId && !selected) return (
    <div className="space-y-3 p-4">
      <p role="status" className="text-sm text-muted-foreground">{archiveSelected.failed ? t('ui.missingIncidentError') : t('ui.missingIncident')}</p>
      <button onClick={() => onSelect('')} className="rounded-md border border-border px-3 py-2 text-sm">{t('ui.backIncidents')}</button>
    </div>
  );
  if (incidents.length === 0) return <IncidentsEmpty onRefresh={reload} />;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between p-4 border-b border-border">
        <h2 className="text-sm font-bold tracking-tight">{t('ui.activeIncidents')}</h2>
        <StatusBadge variant="critical" pulse>{incidents.filter(i => i.status !== 'resolved').length} ACTIVE</StatusBadge>
      </div>

      <div className="flex-1 overflow-y-auto">
        {!selected ? (
          <>
          <div className="flex flex-wrap items-end gap-3 border-b border-border p-4">
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-muted-foreground">
              {t('ui.searchIncidents')}
              <input value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} placeholder="ID, location or description"
                className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground" />
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              Severity
              <select value={severity} onChange={event => { setSeverity(event.target.value); setPage(1); }}
                className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground">
                <option value="all">{t('ui.allSeverities')}</option>
                {['critical', 'high', 'medium', 'low'].map(value => <option key={value} value={value}>{incidentLabel(value, t)}</option>)}
              </select>
            </label>
            <button onClick={() => { setSearch(''); setSeverity('all'); setPage(1); }}
              className="rounded-md border border-border px-3 py-2 text-xs">{t('ui.reset')}</button>
          </div>
          <p className="px-4 pt-3 text-xs text-muted-foreground">{filtered.length} of {incidents.length} loaded incidents</p>
          {filtered.length === 0 && <p role="status" className="p-4 text-sm text-muted-foreground">No incidents match these filters.</p>}
          <div className="divide-y divide-border">
            {visible.map((inc) => (
              <motion.button
                key={inc.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.15 }}
                onClick={() => onSelect(inc.id)}
                className="w-full text-left p-4 hover:bg-secondary/50 transition-colors"
              >
                <div className="flex items-start justify-between mb-1.5">
                  <span className="font-mono text-xs font-bold">{inc.id}</span>
                  <StatusBadge variant={inc.severity as BadgeVariant} pulse={inc.severity === 'critical'}>
                    {incidentLabel(inc.severity, t)}
                  </StatusBadge>
                </div>
                <p className="text-sm text-foreground font-medium">{inc.location.street}</p>
                <div className="flex items-center gap-3 mt-2 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{inc.reportedAt}</span>
                  <span className="flex items-center gap-1"><Building className="w-3 h-3" />{inc.buildingType}</span>
                </div>
              </motion.button>
            ))}
          </div>
          {pageCount > 1 && <nav aria-label="Incident pages" className="flex items-center justify-between border-t border-border p-3 text-xs">
            <button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} className="rounded-md border border-border px-3 py-2 disabled:opacity-40">Previous</button>
            <span aria-live="polite">Page {currentPage} of {pageCount}</span>
            <button disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)} className="rounded-md border border-border px-3 py-2 disabled:opacity-40">Next</button>
          </nav>}
          </>
        ) : (
          <IncidentDetail incident={selected} onBack={() => onSelect('')} onOpenMap={onOpenMap} />
        )}
      </div>
    </div>
  );
}

function IncidentDetail({ incident, onBack, onOpenMap }: { incident: Incident; onBack: () => void; onOpenMap?: () => void }) {
  const { t } = useI18n();
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-4 space-y-4">
      <button onClick={onBack} className="text-xs text-muted-foreground hover:text-foreground transition-colors">
        ← {t('ui.backIncidents')}
      </button>
      {onOpenMap && <button onClick={onOpenMap} className="ml-3 rounded-md border border-border px-3 py-2 text-xs">{t('ui.openMapAction')}</button>}

      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="font-mono text-lg font-bold">{incident.id}</span>
          <StatusBadge variant={incident.severity as BadgeVariant} pulse={incident.severity === 'critical'}>
            {incidentLabel(incident.severity, t)}
          </StatusBadge>
        </div>
        <p className="text-sm text-muted-foreground">{incident.description}</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <InfoCard label={t('common.location')} value={incident.location.street} sub={`${incident.location.city} - ${incident.location.pincode}`} />
        <InfoCard label={incidentLabel('coordinates', t)}
          value={hasMapLocation(incident.location) ? `${Math.abs(incident.location.lat).toFixed(4)}°${incident.location.lat < 0 ? 'S' : 'N'}` : 'Unavailable'}
          sub={hasMapLocation(incident.location) ? `${Math.abs(incident.location.lng).toFixed(4)}°${incident.location.lng < 0 ? 'W' : 'E'}` : 'No valid coordinates in feed'} />
        <InfoCard label={incidentLabel('building', t)} value={incident.buildingType} sub={incident.affectedArea} />
        <InfoCard label={incidentLabel('reported', t)} value={incident.reportedAt} sub={`${t('common.status')}: ${incidentLabel(incident.status, t)}`} />
      </div>

      <div className="bg-secondary rounded-lg p-3 text-sm text-muted-foreground">
        Fire spread and false alarm probabilities are not available from this feed. Review the source records before making an assessment.
      </div>

      <LifecycleControls incidentId={incident.id} status={incident.status} />

      <IncidentSources incidentId={incident.id} />
    </motion.div>
  );
}

// Provenance: sources & verification records linked to this incident.
function IncidentSources({ incidentId }: { incidentId: string }) {
  const [sources, setSources] = useState<IncidentSource[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setSources(null);
    setFailed(false);
    fetchSourcesForIncident(incidentId)
      .then((s) => { if (!cancelled) setSources(s); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [incidentId]);

  return (
    <div className="bg-secondary rounded-lg p-3">
      <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5">
        <Link2 className="w-3 h-3" /> Sources &amp; Verification
      </p>
      {sources === null && !failed ? (
        <p className="text-[11px] text-muted-foreground font-mono flex items-center gap-1.5">
          <Loader2 className="w-3 h-3 animate-spin" /> Loading sources…
        </p>
      ) : failed ? (
        <p className="text-[11px] text-muted-foreground font-mono">Source records unavailable.</p>
      ) : sources.length === 0 ? (
        <p className="text-[11px] text-muted-foreground font-mono">No verification sources on record.</p>
      ) : (
        <div className="space-y-2">
          {sources.map((s) => (
            <div key={s.id} className="border border-border rounded-md p-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium truncate">{s.sourceName}</p>
                <StatusBadge variant="info">{s.sourceType}</StatusBadge>
              </div>
              <p className="text-[10px] text-muted-foreground font-mono mt-1">Published: {s.publicationDate}</p>
              {s.notes !== '—' && <p className="text-[11px] text-muted-foreground mt-1">{s.notes}</p>}
              {s.sourceUrl && (
                <a
                  href={s.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[10px] font-mono text-info hover:underline mt-1"
                >
                  <ExternalLink className="w-2.5 h-2.5" /> View source
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function InfoCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="bg-secondary rounded-lg p-2.5">
      <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">{label}</p>
      <p className="text-sm font-semibold mt-0.5">{value}</p>
      <p className="text-[11px] text-muted-foreground">{sub}</p>
    </div>
  );
}



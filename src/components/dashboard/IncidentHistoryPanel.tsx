// Incident history built from the real Firestore incident feed (NASA FIRMS
// VIIRS detections and their lifecycle status). No mock logs are used — if the
// feed is empty the panel shows an honest empty state.
import { motion } from 'framer-motion';
import { useState } from 'react';
import { FileText, Download, Clock, MapPin, ArrowRight } from 'lucide-react';
import { StatusBadge, type BadgeVariant } from './StatusBadge';
import { useIncidents } from '@/hooks/useIncidents';
import { IncidentsLoading, IncidentsError, IncidentsEmpty } from './IncidentsDataState';

const statusVariant: Record<string, 'critical' | 'warning' | 'info' | 'success'> = {
  unverified: 'warning',
  acknowledged: 'info',
  verified: 'critical',
  dispatched: 'info',
  en_route: 'info',
  arrived: 'critical',
  resolved: 'success',
};

export function IncidentHistoryPanel({ onOpenIncident }: { onOpenIncident?: (id: string) => void }) {
  const { incidents, loading, error, reload } = useIncidents();
  const [query, setQuery] = useState('');
  const [severity, setSeverity] = useState('all');
  const [status, setStatus] = useState('all');
  const [order, setOrder] = useState<'newest' | 'oldest'>('newest');
  const [page, setPage] = useState(1);
  const pageSize = 20;

  if (loading) return <IncidentsLoading label="Loading incident history from Firestore…" />;
  if (error) return <IncidentsError error={error} onRetry={reload} />;
  if (incidents.length === 0) return <IncidentsEmpty onRefresh={reload} />;

  // Newest first, based on the real detection timestamp.
  const term = query.trim().toLowerCase();
  const history = incidents.filter(incident => {
    const matches = !term || [incident.id, incident.description, incident.location.street, incident.location.city]
      .some(value => value.toLowerCase().includes(term));
    return matches && (severity === 'all' || incident.severity === severity) && (status === 'all' || incident.status === status);
  }).sort((a, b) => order === 'newest' ? b.timestamp.localeCompare(a.timestamp) : a.timestamp.localeCompare(b.timestamp));
  const statuses = [...new Set(incidents.map(incident => incident.status))].sort();
  const pageCount = Math.max(1, Math.ceil(history.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleHistory = history.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const resetFilters = () => { setQuery(''); setSeverity('all'); setStatus('all'); setOrder('newest'); setPage(1); };

  const generateReport = (format: 'text' | 'csv') => {
    if (format === 'csv') {
      const quote = (value: string) => `"${value.replace(/"/g, '""')}"`;
      const rows = [
        ['Timestamp', 'Incident ID', 'Severity', 'Status', 'Street', 'City', 'Description'],
        ...history.map(inc => [inc.timestamp, inc.id, inc.severity, inc.status, inc.location.street, inc.location.city, inc.description]),
      ];
      downloadReport(rows.map(row => row.map(quote).join(',')).join('\r\n'), 'text/csv;charset=utf-8', 'csv');
      return;
    }
    const report = history
      .map(
        (inc) =>
          `[${inc.timestamp}] ${inc.id} | ${inc.severity.toUpperCase()} | ${inc.status} | ${inc.location.street}, ${inc.location.city}\n  ${inc.description}`,
      )
      .join('\n\n');

    downloadReport(`FIREBUDDY INCIDENT REPORT\nGenerated: ${new Date().toISOString()}\nRecords: ${history.length} of ${incidents.length}\n${'='.repeat(60)}\n\n${report}`, 'text/plain', 'txt');
  };

  const downloadReport = (content: string, type: string, extension: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `firebuddy-report-${new Date().toISOString().slice(0, 10)}.${extension}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between p-4 border-b border-border">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-info" />
          <h2 className="text-sm font-bold tracking-tight">INCIDENT HISTORY</h2>
          <span className="text-[10px] font-mono text-muted-foreground">{history.length} OF {incidents.length} RECORDS</span>
        </div>
        <div className="flex flex-wrap gap-2">
        <button
          onClick={() => generateReport('text')} disabled={!history.length}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-secondary border border-border rounded-lg text-xs font-mono hover:bg-muted transition-colors"
        >
          <Download className="w-3 h-3" /> Text
        </button>
        <button onClick={() => generateReport('csv')} disabled={!history.length}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-secondary border border-border rounded-lg text-xs font-mono hover:bg-muted">
          <Download className="w-3 h-3" /> CSV
        </button>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3 border-b border-border p-4 text-xs text-muted-foreground">
        <label className="flex min-w-40 flex-1 flex-col gap-1">Search history
          <input value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder="ID or location"
            className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground" />
        </label>
        <label className="flex flex-col gap-1">Severity
          <select value={severity} onChange={event => { setSeverity(event.target.value); setPage(1); }} className="rounded-md border border-border bg-background px-2 py-2 text-foreground">
            <option value="all">All severities</option>{['critical', 'high', 'medium', 'low'].map(value => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1">Status
          <select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }} className="rounded-md border border-border bg-background px-2 py-2 text-foreground">
            <option value="all">All statuses</option>{statuses.map(value => <option key={value} value={value}>{value.replace(/_/g, ' ')}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1">Sort
          <select value={order} onChange={event => { setOrder(event.target.value as 'newest' | 'oldest'); setPage(1); }} className="rounded-md border border-border bg-background px-2 py-2 text-foreground">
            <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
          </select>
        </label>
        <button onClick={resetFilters} className="rounded-md border border-border px-3 py-2 text-foreground">Reset filters</button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {!history.length && <p role="status" className="p-4 text-sm text-muted-foreground">No records match the current filters.</p>}
        <div className="relative pl-8 pr-4 py-4">
          <div className="absolute left-6 top-0 bottom-0 w-px bg-border" />

          {visibleHistory.map((inc, i) => (
            <motion.div
              key={inc.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: Math.min(i, 10) * 0.05 }}
              className="relative mb-4 last:mb-0"
            >
              <div
                className={`absolute -left-2 top-2 w-3 h-3 rounded-full border-2 border-background ${
                  inc.status === 'resolved'
                    ? 'bg-success'
                    : inc.status === 'unverified'
                      ? 'bg-warning'
                      : inc.status === 'dispatched' || inc.status === 'en_route' || inc.status === 'acknowledged'
                        ? 'bg-info'
                        : 'bg-critical'
                }`}
              />

              <div className="ml-4 bg-secondary rounded-lg p-3 border border-border">
                <div className="flex items-start justify-between mb-1">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{inc.description.split('.')[0]}</p>
                    <div className="flex items-center gap-3 mt-1 flex-wrap">
                      <span className="flex items-center gap-1 text-[10px] text-muted-foreground font-mono">
                        <Clock className="w-2.5 h-2.5" /> {inc.timestamp}
                      </span>
                      <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                        <MapPin className="w-2.5 h-2.5" /> {inc.location.street}
                      </span>
                      <span className="text-[10px] font-mono text-muted-foreground">{inc.id}</span>
                    </div>
                  </div>
                  <div className="flex gap-1.5 flex-shrink-0">
                    <StatusBadge variant={inc.severity as BadgeVariant}>{inc.severity}</StatusBadge>
                    <StatusBadge variant={statusVariant[inc.status] ?? 'info'}>
                      {inc.status.replace('_', ' ')}
                    </StatusBadge>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-1.5">{inc.description}</p>
                {onOpenIncident && <button onClick={() => onOpenIncident(inc.id)} className="mt-2 inline-flex items-center gap-1 text-xs text-primary underline">
                  Open incident <ArrowRight className="h-3 w-3" />
                </button>}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
      {pageCount > 1 && <nav aria-label="Incident history pages" className="flex items-center justify-between gap-2 border-t border-border p-3 text-xs">
        <button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}
          className="rounded-md border border-border px-3 py-2 disabled:opacity-40">Previous</button>
        <span aria-live="polite">Page {currentPage} of {pageCount}</span>
        <button disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}
          className="rounded-md border border-border px-3 py-2 disabled:opacity-40">Next</button>
      </nav>}
    </div>
  );
}



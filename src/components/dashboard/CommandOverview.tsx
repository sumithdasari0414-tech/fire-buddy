import { motion } from 'framer-motion';
import { getCityConfig, type CityKey } from '@/data/mockData';
import { useIncidentNotifications } from '@/hooks/useIncidentNotifications';
import { useVehicles } from '@/hooks/useVehicles';
import { useIncidents } from '@/hooks/useIncidents';
import { IncidentsLoading, IncidentsError, IncidentsEmpty } from './IncidentsDataState';
import { StatusBadge, type BadgeVariant } from './StatusBadge';
import { MapWorkspace } from './MapWorkspace';
import { SosEmergencyButton } from './SosEmergencyButton';
import { Flame, Truck, Bell, Shield, Phone, MapPin, Activity, Camera, Building, FileText, Navigation } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';
import { incidentLabel } from '@/i18n/incidentLabelTranslations';

function StatCard({ icon: Icon, label, value, sub, variant, onClick }: {
  icon: React.ElementType; label: string; value: string | number; sub: string;
  variant: 'critical' | 'warning' | 'success' | 'info';
  onClick: () => void;
}) {
  const colors = {
    critical: 'border-critical/20 bg-critical/5',
    warning: 'border-warning/20 bg-warning/5',
    success: 'border-success/20 bg-success/5',
    info: 'border-info/20 bg-info/5',
  };
  const iconColors = { critical: 'text-critical', warning: 'text-warning', success: 'text-success', info: 'text-info' };

  return (
    <motion.button onClick={onClick} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className={`rounded-lg border p-4 text-left hover:border-primary/50 ${colors[variant]}`}>
      <div className="flex items-center justify-between mb-2">
        <Icon className={`w-5 h-5 ${iconColors[variant]}`} />
        <span className="text-[10px] font-mono text-muted-foreground uppercase">{label}</span>
      </div>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>
    </motion.button>
  );
}

export function CommandOverview({ onOpenIncident, onNavigate, onCityChange }: {
  onOpenIncident: (id: string) => void;
  onNavigate: (tab: string) => void;
  onCityChange?: (city: CityKey) => void;
}) {
  const { t, lang } = useI18n();
  const { incidents, loading: incidentsLoading, error: incidentsError, reload: reloadIncidents } = useIncidents();
  const { vehicles, error: vehiclesError } = useVehicles();
  const { notifications, unread: unreadAlerts, status: notificationStatus } = useIncidentNotifications();
  const cityConfig = getCityConfig();

  const activeIncidents = incidents.filter(i => i.status !== 'resolved').length;
  const deployedVehicles = vehicles.filter(v => v.status === 'dispatched' || v.status === 'en_route' || v.status === 'arrived').length;

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 sm:p-4 border-b border-border">
        <div>
          <h1 className="text-lg font-bold tracking-tight flex items-center gap-2">
            <Flame className="w-5 h-5 text-primary" />
            FIREBUDDY · {t('nav.overview')}
          </h1>
          <p className="text-xs text-muted-foreground font-mono mt-0.5">
            {new Date().toLocaleString(lang)} · {t('ui.mapReference')} {cityConfig.name}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <SosEmergencyButton />
        </div>
      </div>

      <div className="p-3 sm:p-4 space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard icon={Flame} label={t('ui.activeIncidents')} value={incidentsLoading ? '…' : incidentsError ? '!' : activeIncidents} sub={incidentsError ? t('overview.dataUnavailable') : t('overview.records', { n: incidents.length })} variant="critical" onClick={() => onNavigate('incidents')} />
          <StatCard icon={Truck} label={t('ui.deployedUnits')} value={vehiclesError ? '!' : deployedVehicles} sub={vehiclesError ? t('overview.fleetUnavailable') : t('overview.units', { n: vehicles.length })} variant="warning" onClick={() => onNavigate('vehicles')} />
          <StatCard icon={Bell} label={t('ui.unreadUpdates')} value={notificationStatus === 'error' ? '!' : unreadAlerts} sub={notificationStatus === 'error' ? t('feed.unavailable') : notificationStatus === 'stale' ? t('overview.cached') : t('overview.updates', { n: notifications.length })} variant="info" onClick={() => onNavigate('notifications')} />
          <StatCard icon={Shield} label={t('ui.locatedUnits')} value={vehiclesError ? '!' : vehicles.filter(v => v.location).length} sub={vehiclesError ? t('overview.fleetUnavailable') : t('overview.locations')} variant="success" onClick={() => onNavigate('vehicles')} />
        </div>

        <div className="h-[360px] sm:h-[420px] rounded-lg border border-border overflow-hidden">
          <MapWorkspace onCityChange={onCityChange} onSelectIncident={onOpenIncident} />
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { icon: Camera, label: 'Fire Detection', tab: 'detection' },
            { icon: MapPin, label: 'Live Map', tab: 'map' },
            { icon: Navigation, label: 'Location Intel', tab: 'location' },
            { icon: Building, label: 'Fire Stations', tab: 'stations' },
            { icon: Truck, label: 'Fleet Status', tab: 'vehicles' },
            { icon: Phone, label: 'Caller Tracking', tab: 'callers' },
            { icon: FileText, label: 'Incident Logs', tab: 'history' },
            { icon: Activity, label: 'Safety Guide', tab: 'safety' },
          ].map(action => (
            <button
              key={action.tab}
              onClick={() => onNavigate(action.tab)}
              className="flex items-center gap-2 p-3 rounded-lg bg-secondary border border-border hover:border-primary/30 transition-colors"
            >
              <action.icon className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-medium">{t(`nav.${action.tab}`)}</span>
            </button>
          ))}
        </div>

        <div>
          <h3 className="text-xs font-mono font-bold text-muted-foreground uppercase tracking-wider mb-2">{t('ui.priorityIncidents')}</h3>
          <div className="space-y-2">
            {incidentsLoading && <div className="rounded-lg border border-border bg-secondary"><IncidentsLoading /></div>}
            {incidentsError && <div className="rounded-lg border border-border bg-secondary"><IncidentsError error={incidentsError} onRetry={reloadIncidents} /></div>}
            {!incidentsLoading && !incidentsError && incidents.length === 0 && (
              <div className="rounded-lg border border-border bg-secondary"><IncidentsEmpty onRefresh={reloadIncidents} /></div>
            )}
            {incidents.filter(i => i.status !== 'resolved' && (i.severity === 'critical' || i.severity === 'high')).map(inc => (
              <button
                key={inc.id}
                onClick={() => onOpenIncident(inc.id)}
                className="w-full flex items-center justify-between p-3 bg-secondary rounded-lg border border-border hover:border-primary/30 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <StatusBadge variant={inc.severity as BadgeVariant} pulse={inc.severity === 'critical'}>
                    {incidentLabel(inc.severity, t)}
                  </StatusBadge>
                  <div>
                    <p className="text-sm font-medium">{inc.id} — {inc.location.street}</p>
                    <p className="text-[11px] text-muted-foreground">{inc.reportedAt} · {incidentLabel(inc.status, t)}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}



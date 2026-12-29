import { motion } from 'framer-motion';
import { getGoogleMapsLink } from '@/data/mockData';
import { useIncidents } from '@/hooks/useIncidents';
import { StatusBadge, type BadgeVariant } from './StatusBadge';
import { IncidentsLoading, IncidentsError, IncidentsEmpty } from './IncidentsDataState';
import { MapPin, ExternalLink, Copy, Navigation, Building, Clock, Users, Cpu } from 'lucide-react';
import { toast } from 'sonner';
import { useIncidentById } from '@/hooks/useIncidentById';
import { useI18n } from '@/i18n/I18nProvider';

export function LocationPanel({ incidentId }: { incidentId?: string }) {
  const { t } = useI18n();
  const { incidents, loading, error, reload } = useIncidents();
  const archived = useIncidentById(incidentId && !incidents.some(i => i.id === incidentId) ? incidentId : undefined);
  const incident = incidentId ? incidents.find(i => i.id === incidentId) ?? archived.incident : incidents[0];

  if (loading || archived.loading) return <IncidentsLoading />;
  if (error && !incident) return <IncidentsError error={error} onRetry={reload} />;
  if (!incident) return incidentId
    ? <p role="status" className="p-4 text-sm text-muted-foreground">{t('location.missing')}</p>
    : <IncidentsEmpty />;


  const hasCoordinates = Number.isFinite(incident.location.lat) && Number.isFinite(incident.location.lng)
    && Math.abs(incident.location.lat) <= 90 && Math.abs(incident.location.lng) <= 180
    && !(incident.location.lat === 0 && incident.location.lng === 0);
  const copyCoords = async () => {
    try {
      await navigator.clipboard.writeText(`${incident.location.lat}, ${incident.location.lng}`);
      toast.success(t('location.copied'));
    } catch {
      toast.error(t('location.copyFailed'));
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between p-4 border-b border-border">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-bold tracking-tight">{t('location.title')}</h2>
        </div>
        <StatusBadge variant={incident.severity as BadgeVariant} pulse={incident.severity === 'critical'}>
          {incident.id}
        </StatusBadge>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Location Card */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-secondary rounded-lg p-4 border border-border"
        >
          <h3 className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-3">{t('location.exact')}</h3>

          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <Navigation className="w-4 h-4 text-primary mt-0.5" />
              <div>
                <p className="text-sm font-bold">{incident.location.street}</p>
                <p className="text-xs text-muted-foreground">{incident.location.city} — {incident.location.pincode}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-muted rounded-lg p-2.5">
                <p className="text-[10px] font-mono text-muted-foreground">{t('location.latitude')}</p>
                <p className="text-sm font-bold font-mono text-info">{hasCoordinates ? incident.location.lat.toFixed(6) : t('location.unavailable')}</p>
              </div>
              <div className="bg-muted rounded-lg p-2.5">
                <p className="text-[10px] font-mono text-muted-foreground">{t('location.longitude')}</p>
                <p className="text-sm font-bold font-mono text-info">{hasCoordinates ? incident.location.lng.toFixed(6) : t('location.unavailable')}</p>
              </div>
            </div>

            {hasCoordinates && <div className="flex gap-2">
              <a
                href={getGoogleMapsLink(incident.location.lat, incident.location.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-info/20 border border-info/30 rounded-lg text-info text-xs font-mono hover:bg-info/30 transition-colors"
              >
                <ExternalLink className="w-3 h-3" /> {t('location.maps')}
              </a>
              <button
                onClick={copyCoords}
                className="flex items-center justify-center gap-1.5 px-3 py-2 bg-secondary border border-border rounded-lg text-xs font-mono hover:bg-muted transition-colors"
              >
                <Copy className="w-3 h-3" /> {t('location.copy')}
              </button>
            </div>}
          </div>
        </motion.div>

        {/* Building Info */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-secondary rounded-lg p-4 border border-border"
        >
          <h3 className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-3">{t('location.building')}</h3>
          <div className="grid grid-cols-2 gap-3">
            <InfoRow icon={Building} label={t('location.type')} value={incident.buildingType} />
            <InfoRow icon={MapPin} label={t('location.area')} value={incident.affectedArea} />
            <InfoRow icon={Users} label={t('location.casualties')} value={`${incident.humansDetected}`} />
            <InfoRow icon={Cpu} label={t('location.source')} value={incident.detectionSource.toUpperCase()} />
            <InfoRow icon={Clock} label={t('incident.reported')} value={incident.reportedAt} />
            <InfoRow icon={Clock} label={t('location.timestamp')} value={incident.timestamp} />
          </div>
        </motion.div>

        {/* AI Recommendation */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-primary/10 border border-primary/30 rounded-lg p-4"
        >
          <h3 className="text-xs font-mono text-primary uppercase tracking-wider mb-2 flex items-center gap-1">
            <Cpu className="w-3 h-3" /> {t('location.notes')}
          </h3>
          <p className="text-sm text-foreground leading-relaxed">{incident.aiRecommendation}</p>
        </motion.div>

        {/* Delivery status */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-secondary rounded-lg p-4 border border-border"
        >
          <h3 className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-3">{t('location.alert')}</h3>
          <p className="text-sm text-muted-foreground">{t('location.receipt')}</p>
        </motion.div>
      </div>
    </div>
  );
}

function InfoRow({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <Icon className="w-3 h-3 text-muted-foreground flex-shrink-0" />
      <div>
        <p className="text-[10px] text-muted-foreground">{label}</p>
        <p className="text-xs font-medium">{value}</p>
      </div>
    </div>
  );
}



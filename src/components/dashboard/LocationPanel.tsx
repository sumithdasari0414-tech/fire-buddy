import { motion } from 'framer-motion';
import { getGoogleMapsLink } from '@/data/mockData';
import { useIncidents } from '@/hooks/useIncidents';
import { StatusBadge } from './StatusBadge';
import { IncidentsLoading, IncidentsError, IncidentsEmpty } from './IncidentsDataState';
import { MapPin, ExternalLink, Copy, Navigation, Building, Clock, Users, Cpu } from 'lucide-react';
import { toast } from 'sonner';

export function LocationPanel({ incidentId }: { incidentId?: string }) {
  const { incidents, loading, error, reload } = useIncidents();
  const incident = incidents.find(i => i.id === incidentId) || incidents[0];

  if (loading) return <IncidentsLoading />;
  if (error) return <IncidentsError error={error} onRetry={reload} />;
  if (!incident) return <IncidentsEmpty />;


  const locationVerified = incident.locationVerified !== false && Number.isFinite(incident.location.lat) && Number.isFinite(incident.location.lng);

  const copyCoords = () => {
    if (!locationVerified) return;
    navigator.clipboard.writeText(`${incident.location.lat}, ${incident.location.lng}`);
    toast.success('Coordinates copied to clipboard');
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between p-4 border-b border-border">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-bold tracking-tight">SAMPLE LOCATION PREVIEW</h2>
        </div>
        <StatusBadge variant={incident.severity} pulse={incident.severity === 'critical'}>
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
          <h3 className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-3">LOCATION VERIFICATION</h3>

          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <Navigation className="w-4 h-4 text-primary mt-0.5" />
              <div>
                <p className="text-sm font-bold">{locationVerified ? incident.location.street : 'Location not verified'}</p>
                <p className="text-xs text-muted-foreground">{locationVerified ? `${incident.location.city} — ${incident.location.pincode}` : 'Precise coordinates are withheld until verified'}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-muted rounded-lg p-2.5">
                <p className="text-[10px] font-mono text-muted-foreground">LATITUDE</p>
                <p className="text-sm font-bold font-mono text-info">{locationVerified ? `${incident.location.lat.toFixed(6)}°N` : 'UNVERIFIED'}</p>
              </div>
              <div className="bg-muted rounded-lg p-2.5">
                <p className="text-[10px] font-mono text-muted-foreground">LONGITUDE</p>
                <p className="text-sm font-bold font-mono text-info">{locationVerified ? `${incident.location.lng.toFixed(6)}°E` : 'UNVERIFIED'}</p>
              </div>
            </div>

            {locationVerified ? (
              <div className="flex gap-2">
                <a
                  href={getGoogleMapsLink(incident.location.lat, incident.location.lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-info/20 border border-info/30 rounded-lg text-info text-xs font-mono hover:bg-info/30 transition-colors"
                >
                  <ExternalLink className="w-3 h-3" /> OPEN MAP PREVIEW
                </a>
                <button
                  onClick={copyCoords}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 bg-secondary border border-border rounded-lg text-xs font-mono hover:bg-muted transition-colors"
                >
                  <Copy className="w-3 h-3" /> COPY SAMPLE COORDINATES
                </button>
              </div>
            ) : (
              <p role="note" className="text-xs text-muted-foreground">Map links and coordinate export are disabled until this location is verified.</p>
            )}
          </div>
        </motion.div>

        {/* Building Info */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-secondary rounded-lg p-4 border border-border"
        >
          <h3 className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-3">SAMPLE INCIDENT DETAILS</h3>
          <div className="grid grid-cols-2 gap-3">
            <InfoRow icon={Building} label="Type" value={incident.buildingType} />
            <InfoRow icon={MapPin} label="Area" value={incident.affectedArea} />
            <InfoRow icon={Users} label="Sample People Count" value={`${incident.humansDetected} people`} />
            <InfoRow icon={Cpu} label="Sample Detection Source" value={incident.detectionSource.toUpperCase()} />
            <InfoRow icon={Clock} label="Reported" value={incident.reportedAt} />
            <InfoRow icon={Clock} label="Timestamp" value={incident.timestamp} />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-warning/10 border border-warning/30 rounded-lg p-4"
        >
          <h3 className="text-xs font-mono text-warning uppercase tracking-wider mb-2 flex items-center gap-1">
            <Cpu className="w-3 h-3" /> DEMO NOTICE
          </h3>
          <p className="text-sm text-foreground leading-relaxed">
            This incident view contains demonstration data only. Location, detection details, and generated descriptions are not verified emergency information. Do not use them to make emergency decisions.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-secondary rounded-lg p-4 border border-border"
        >
          <h3 className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-3">COMMUNICATION STATUS</h3>
          <p className="text-sm font-semibold">No emergency communications connected</p>
          <p className="text-xs text-muted-foreground mt-1">
            No radio, SMS, email, WhatsApp, telephone, station, or responder notification has been sent by this demonstration.
          </p>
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

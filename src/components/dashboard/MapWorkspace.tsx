import { useState } from 'react';
import { ExternalLink, Map, MapPin } from 'lucide-react';
import { getCityConfig, type CityKey } from '@/data/mockData';
import { CityPicker } from '@/components/CityPicker';
import { IncidentMap } from './IncidentMap';
import { useIncidents } from '@/hooks/useIncidents';
import { hasMapLocation } from '@/lib/mapLocations';
import { useI18n } from '@/i18n/I18nProvider';
import { useIncidentById } from '@/hooks/useIncidentById';
import { incidentLabel } from '@/i18n/incidentLabelTranslations';

export function MapWorkspace({ onSelectIncident, onCityChange, selectedIncidentId }: {
  onSelectIncident?: (id: string) => void;
  onCityChange?: (city: CityKey) => void;
  selectedIncidentId?: string;
}) {
  const { t } = useI18n();
  const [mode, setMode] = useState<'street' | 'incidents'>(selectedIncidentId ? 'incidents' : 'street');
  const { incidents, status } = useIncidents();
  const selectedArchive = useIncidentById(selectedIncidentId && !incidents.some(i => i.id === selectedIncidentId) ? selectedIncidentId : undefined);
  const mapIncidents = selectedArchive.incident && !incidents.some(i => i.id === selectedArchive.incident?.id)
    ? [selectedArchive.incident, ...incidents] : incidents;
  const [incidentQuery, setIncidentQuery] = useState(selectedIncidentId ?? '');
  const term = incidentQuery.trim().toLowerCase();
  const matching = mapIncidents.filter(incident => !term || [incident.id, incident.location.street, incident.location.city]
    .some(value => value.toLowerCase().includes(term)));
  const city = getCityConfig();
  const { lat, lng } = city.center;
  const bbox = [lng - 0.12, lat - 0.08, lng + 0.12, lat + 0.08].join(',');
  const embed = new URL('https://www.openstreetmap.org/export/embed.html');
  embed.searchParams.set('bbox', bbox);
  embed.searchParams.set('layer', 'mapnik');
  const external = `https://www.openstreetmap.org/#map=12/${lat}/${lng}`;

  return (
    <div className="flex h-full min-h-[340px] flex-col overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
        <div className="flex gap-1" role="group" aria-label="Map view">
          <button onClick={() => setMode('street')} aria-pressed={mode === 'street'}
            className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs ${mode === 'street' ? 'bg-primary text-primary-foreground' : 'bg-secondary'}`}>
            <Map className="h-4 w-4" /> {t('ui.streetMap')}
          </button>
          <button onClick={() => setMode('incidents')} aria-pressed={mode === 'incidents'}
            className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs ${mode === 'incidents' ? 'bg-primary text-primary-foreground' : 'bg-secondary'}`}>
            <MapPin className="h-4 w-4" /> {t('ui.incidentPlot')}
          </button>
        </div>
        {onCityChange && <details className="relative">
          <summary className="cursor-pointer rounded-md border border-border px-3 py-1.5 text-xs">{t('ui.city')} · {city.name}</summary>
          <div className="absolute right-0 z-20 mt-1 w-56 rounded-lg border border-border bg-card p-3 shadow-lg">
            <CityPicker value={city.key} onChange={onCityChange} label={t('ui.city')} searchLabel={t('ui.searchCities')} />
          </div>
        </details>}
        <a href={external} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-muted-foreground underline">
          {t('ui.openMap', { city: city.name })} <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {mode === 'street' ? (
          <iframe title={`OpenStreetMap street map of ${city.name}`} src={embed.toString()} loading="lazy"
            className="h-full min-h-[280px] w-full border-0" />
        ) : <>
          <div className="h-[400px]"><IncidentMap onSelectIncident={onSelectIncident} extraIncident={selectedArchive.incident} /></div>
          <div className="space-y-2 border-t border-border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">{t('ui.locations')}</h3>
              <span className="text-xs text-muted-foreground">{matching.length} / {mapIncidents.length} · {status}</span>
            </div>
            <label className="block text-xs text-muted-foreground">{t('ui.searchLocations')}
              <input value={incidentQuery} onChange={event => setIncidentQuery(event.target.value)} placeholder="ID, street or city"
                className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground" />
            </label>
            {incidentQuery && <button onClick={() => setIncidentQuery('')} className="rounded-md border border-border px-3 py-2 text-xs">{t('ui.clear')}</button>}
            {!matching.length && <p role="status" className="text-sm text-muted-foreground">{t('ui.noMatches')}</p>}
            {matching.map(incident => <div key={incident.id} className="flex items-center justify-between gap-2 rounded-md border border-border p-2">
              <div className="min-w-0"><p className="text-sm font-medium">{incident.id} · {incidentLabel(incident.severity, t)}</p>
                <p className="truncate text-xs text-muted-foreground">{incident.location.street} · {incident.location.city || 'City unavailable'}</p>
                {!hasMapLocation(incident.location) && <p className="text-xs text-warning">{t('ui.coordinates')}</p>}
              </div>
              {onSelectIncident && <button onClick={() => onSelectIncident(incident.id)} aria-label={`${t('ui.open')} ${incident.id}`} className="min-h-10 px-2 text-xs text-primary underline">{t('ui.open')}</button>}
            </div>)}
          </div>
        </>}
      </div>
      <p className="border-t border-border px-3 py-1.5 text-xs text-muted-foreground">
        {mode === 'street' ? t('ui.streetNote') : t('ui.plotNote')}
      </p>
    </div>
  );
}

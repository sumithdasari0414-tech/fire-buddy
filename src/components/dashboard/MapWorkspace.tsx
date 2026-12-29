import { useState } from 'react';
import { ExternalLink, Map, MapPin } from 'lucide-react';
import { getCityConfig } from '@/data/mockData';
import { IncidentMap } from './IncidentMap';

export function MapWorkspace({ onSelectIncident }: { onSelectIncident?: (id: string) => void }) {
  const [mode, setMode] = useState<'street' | 'incidents'>('street');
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
            <Map className="h-4 w-4" /> Street map
          </button>
          <button onClick={() => setMode('incidents')} aria-pressed={mode === 'incidents'}
            className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs ${mode === 'incidents' ? 'bg-primary text-primary-foreground' : 'bg-secondary'}`}>
            <MapPin className="h-4 w-4" /> Incident plot
          </button>
        </div>
        <a href={external} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-muted-foreground underline">
          Open {city.name} map <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      <div className="min-h-0 flex-1">
        {mode === 'street' ? (
          <iframe title={`OpenStreetMap street map of ${city.name}`} src={embed.toString()} loading="lazy"
            className="h-full min-h-[280px] w-full border-0" />
        ) : <IncidentMap onSelectIncident={onSelectIncident} />}
      </div>
      <p className="border-t border-border px-3 py-1.5 text-xs text-muted-foreground">
        {mode === 'street' ? 'Street reference from OpenStreetMap. Select Incident plot to see feed locations.' : 'Incident plot uses available feed locations. Street details may require a configured map provider.'}
      </p>
    </div>
  );
}


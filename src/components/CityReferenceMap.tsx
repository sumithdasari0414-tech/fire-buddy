import { useState } from 'react';
import { ExternalLink, MapPin } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { indianCities } from '@/data/indianCityCatalog';
import { CityPicker } from './CityPicker';

export function CityReferenceMap({ labels }: { labels: {
  map: string; city: string; show: string; external: string; mapNote: string; searchCity: string;
} }) {
  const [params, setParams] = useSearchParams();
  const [visible, setVisible] = useState(false);
  const city = indianCities.find(item => item.key === params.get('city'))
    ?? indianCities.find(item => item.key === 'hyderabad')!;
  const { lat, lng } = city.center;
  const embed = new URL('https://www.openstreetmap.org/export/embed.html');
  embed.searchParams.set('bbox', [lng - 0.06, lat - 0.04, lng + 0.06, lat + 0.04].join(','));
  embed.searchParams.set('layer', 'mapnik');
  const external = `https://www.openstreetmap.org/#map=12/${lat}/${lng}`;
  return (
    <section id="city-map" className="space-y-3 rounded-xl border border-border bg-card p-4 sm:p-6">
      <h2 className="flex items-center gap-2 text-xl font-bold"><MapPin className="h-5 w-5 text-primary" /> {labels.map}</h2>
      <p className="text-sm text-muted-foreground">{labels.mapNote}</p>
      <CityPicker value={city.key} label={labels.city} searchLabel={labels.searchCity} externalSearchLabel={labels.external} onChange={key => {
        const next = new URLSearchParams(params);
        next.set('city', key);
        setParams(next, { replace: true });
      }} />
      {!visible && <button onClick={() => setVisible(true)} className="min-h-10 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">{labels.show}</button>}
      {visible && <iframe title={`${labels.map} — ${city.name}`} src={embed.toString()} loading="lazy"
        className="h-72 w-full rounded-md border border-border sm:h-96" />}
      <a href={external} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm underline">
        {labels.external} <ExternalLink className="h-4 w-4" />
      </a>
    </section>
  );
}

import { useState } from 'react';
import { ExternalLink, MapPin } from 'lucide-react';

const cities = [
  { name: 'Hyderabad', lat: 17.385, lng: 78.4867 },
  { name: 'Delhi', lat: 28.6139, lng: 77.209 },
  { name: 'Mumbai', lat: 19.076, lng: 72.8777 },
  { name: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  { name: 'Chennai', lat: 13.0827, lng: 80.2707 },
  { name: 'Kolkata', lat: 22.5726, lng: 88.3639 },
];

export function CityReferenceMap({ labels }: { labels: {
  map: string; city: string; show: string; external: string; mapNote: string;
} }) {
  const [cityIndex, setCityIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const city = cities[cityIndex];
  const embed = new URL('https://www.openstreetmap.org/export/embed.html');
  embed.searchParams.set('bbox', [city.lng - 0.06, city.lat - 0.04, city.lng + 0.06, city.lat + 0.04].join(','));
  embed.searchParams.set('layer', 'mapnik');
  const external = `https://www.openstreetmap.org/#map=12/${city.lat}/${city.lng}`;
  return (
    <section id="city-map" className="space-y-3 rounded-xl border border-border bg-card p-4 sm:p-6">
      <h2 className="flex items-center gap-2 text-xl font-bold"><MapPin className="h-5 w-5 text-primary" /> {labels.map}</h2>
      <p className="text-sm text-muted-foreground">{labels.mapNote}</p>
      <label className="flex flex-wrap items-center gap-2 text-sm">{labels.city}
        <select value={cityIndex} onChange={e => setCityIndex(Number(e.target.value))}
          className="min-h-10 rounded-md border border-border bg-secondary px-3">
          {cities.map((item, index) => <option key={item.name} value={index}>{item.name}</option>)}
        </select>
      </label>
      {!visible && <button onClick={() => setVisible(true)} className="min-h-10 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">{labels.show}</button>}
      {visible && <iframe title={`${labels.map} — ${city.name}`} src={embed.toString()} loading="lazy"
        className="h-72 w-full rounded-md border border-border sm:h-96" />}
      <a href={external} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm underline">
        {labels.external} <ExternalLink className="h-4 w-4" />
      </a>
    </section>
  );
}

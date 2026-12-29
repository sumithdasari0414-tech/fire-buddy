import { useMemo, useState } from 'react';
import { indianCities, type CityKey } from '@/data/indianCityCatalog';

export function CityPicker({ value, onChange, label = 'City', searchLabel = 'Search cities', externalSearchLabel = 'Search OpenStreetMap' }: {
  value: CityKey;
  onChange: (city: CityKey) => void;
  label?: string;
  searchLabel?: string;
  externalSearchLabel?: string;
}) {
  const [query, setQuery] = useState('');
  const groups = useMemo(() => {
    const term = query.trim().toLowerCase();
    const result = new Map<string, typeof indianCities>();
    for (const city of indianCities) {
      if (term && ![city.name, city.state, city.aliases, city.key].some(text => text.toLowerCase().includes(term)) && city.key !== value) continue;
      const list = result.get(city.state) ?? [];
      list.push(city);
      result.set(city.state, list);
    }
    return [...result.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [query, value]);
  const hasMatch = !query.trim() || indianCities.some(city =>
    [city.name, city.state, city.aliases, city.key].some(text => text.toLowerCase().includes(query.trim().toLowerCase()))
  );
  return <div className="space-y-1.5">
    <label className="block text-xs text-muted-foreground">{searchLabel}
      <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={searchLabel}
        className="mt-1 block min-h-9 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground" />
    </label>
    {!hasMatch && <a href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(query.trim() + ', India')}`}
      target="_blank" rel="noreferrer" className="inline-block text-xs text-primary underline">{externalSearchLabel}</a>}
    <label className="block text-xs text-muted-foreground">{label}
      <select value={value} onChange={e => { onChange(e.target.value); setQuery(''); }}
        className="mt-1 block min-h-9 w-full rounded-md border border-border bg-secondary px-2 text-sm text-foreground">
        {groups.map(([state, cities]) => <optgroup key={state} label={state}>
          {cities.map(city => <option key={city.key} value={city.key}>{city.name}</option>)}
        </optgroup>)}
      </select>
    </label>
  </div>;
}

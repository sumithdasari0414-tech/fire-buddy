import { MapPin } from 'lucide-react';
import { type CityKey } from '@/data/indianCityCatalog';
import { CityPicker } from '@/components/CityPicker';

export function CitySelector({ currentCity, onCityChange }: {
  currentCity: CityKey;
  onCityChange: (city: CityKey) => void;
}) {
  return <div className="space-y-1">
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <MapPin className="h-3 w-3 text-primary" /> Map reference
    </div>
    <CityPicker value={currentCity} onChange={onCityChange} />
  </div>;
}

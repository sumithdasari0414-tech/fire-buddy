import { MapPin } from 'lucide-react';
import { type CityKey } from '@/data/indianCityCatalog';
import { CityPicker } from '@/components/CityPicker';
import { useI18n } from '@/i18n/I18nProvider';

export function CitySelector({ currentCity, onCityChange }: {
  currentCity: CityKey;
  onCityChange: (city: CityKey) => void;
}) {
  const { t } = useI18n();
  return <div className="space-y-1">
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <MapPin className="h-3 w-3 text-primary" /> {t('ui.mapReference')}
    </div>
    <CityPicker value={currentCity} onChange={onCityChange} label={t('ui.city')} searchLabel={t('ui.searchCities')} />
  </div>;
}

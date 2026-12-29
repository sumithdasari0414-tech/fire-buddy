import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../i18n/translations';
import { feedTranslations } from '../i18n/feedTranslations';
import { overviewTranslations } from '../i18n/overviewTranslations';
import { locationTranslations } from '../i18n/locationTranslations';
import { stationTranslations } from '../i18n/stationTranslations';

const placeholders = (value: string) => (value.match(/\{\w+\}/g) ?? []).sort();

describe.each([
  ['feed', feedTranslations],
  ['overview', overviewTranslations],
  ['location', locationTranslations],
  ['station', stationTranslations],
] as const)('%s translations', (_name, dictionary) => {
  it.each(LANGUAGES)('provides labels and preserves placeholders for $code', ({ code }) => {
    const english = dictionary.en;
    const localized = dictionary[code];
    expect(Object.keys(localized).sort()).toEqual(Object.keys(english).sort());
    for (const [key, value] of Object.entries(localized)) {
      expect(value.trim().length, key).toBeGreaterThan(0);
      expect(placeholders(value), key).toEqual(placeholders(english[key]));
    }
  });
});

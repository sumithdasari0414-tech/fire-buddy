import { readFileSync, writeFileSync } from 'node:fs';
import ts from 'typescript';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const page = read('src/pages/PublicSafety.tsx');
const baseLiteral = page.match(/const copy = (\{[\s\S]*?\});\s*const guideCopy/);
if (!baseLiteral) throw new Error('Public guide copy was not found');
// The literal is maintained in the local application source.
const base = Function('return (' + baseLiteral[1] + ')')();
const translated = ts.transpileModule(read('src/lib/publicGuideTranslations.ts'), {
  compilerOptions: { module: ts.ModuleKind.ES2022 },
}).outputText;
const { additionalGuideCopy } = await import('data:text/javascript;base64,' + Buffer.from(translated).toString('base64'));
const catalog = read('src/data/indianCityCatalog.ts').match(/const rows:.*? = (\[[\s\S]*?\]);/);
if (!catalog) throw new Error('City catalogue was not found');
const cities = JSON.parse(catalog[1].replace(/,\s*\]$/, ']'));
const names = {
  en: 'English', hi: 'हिन्दी', te: 'తెలుగు', ta: 'தமிழ்', kn: 'ಕನ್ನಡ',
  ml: 'മലയാളം', bn: 'বাংলা', mr: 'मराठी', gu: 'ગુજરાતી', pa: 'ਪੰਜਾਬੀ',
  ur: 'اردو', as: 'অসমীয়া', or: 'ଓଡ଼ିଆ',
};
const searchLabels = page.match(/const citySearchLabels:.*? = (\{[\s\S]*?\});/);
if (!searchLabels) throw new Error('City search labels were not found');
const search = Function('return (' + searchLabels[1] + ')')();
const data = JSON.stringify({ copy: { ...base, ...additionalGuideCopy }, cities, names, search }).replace(/</g, '\\u003c');
const html = read('scripts/public-guide.template.html').replace('__GUIDE_DATA__', () => data);
writeFileSync(new URL('public/firebuddy-guide.html', root), html, 'utf8');
console.log('Built public/firebuddy-guide.html with ' + cities.length + ' map references.');

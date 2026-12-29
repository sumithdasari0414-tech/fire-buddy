import { readFileSync, writeFileSync } from 'node:fs';

// Source: SimpleMaps India Cities, MIT license. See docs/CITY_MAP_COVERAGE.md.
const csv = readFileSync(new URL('../india-cities-source.csv', import.meta.url), 'utf8').replace(/^\uFEFF/, '');
function parseLine(line) {
  return [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(,|$)/g)]
    .filter(match => match[0] !== '')
    .map(match => match[1].startsWith('"') ? match[1].slice(1, -1).replace(/""/g, '"') : match[1]);
}
const lines = csv.trim().split(/\r?\n/);
const headers = parseLine(lines.shift());
const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const slug = value => normalize(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const names = {
  Bangalore: 'Bengaluru', Hyderabad: 'Hyderabad', Delhi: 'New Delhi',
  Gurgaon: 'Gurugram', Trichinopoly: 'Tiruchirappalli', Bhubaneshwar: 'Bhubaneswar',
  Vishakhapatnam: 'Visakhapatnam', Haora: 'Howrah', Quilon: 'Kollam',
  Alleppey: 'Alappuzha', Nasik: 'Nashik', Rajahmundry: 'Rajamahendravaram',
};
const legacyKeys = { Bengaluru: 'bangalore', 'New Delhi': 'delhi' };
const aliases = {
  Bengaluru: 'Bangalore', Mumbai: 'Bombay', Kolkata: 'Calcutta',
  'New Delhi': 'Delhi', Gurugram: 'Gurgaon', Chennai: 'Madras',
  Thiruvananthapuram: 'Trivandrum', Nashik: 'Nasik',
  Mysuru: 'Mysore', Mangaluru: 'Mangalore', Hubballi: 'Hubli', Belagavi: 'Belgaum',
  Kozhikode: 'Calicut', Tirupati: 'Tirupathi', Bhubaneswar: 'Bhubaneshwar',
};
const rows = lines.map(line => Object.fromEntries(parseLine(line).map((value, i) => [headers[i], value])));
const cities = new Map();
for (const row of rows.sort((a, b) => Number(b.population || 0) - Number(a.population || 0))) {
  const original = normalize(row.city || '');
  const name = names[original] ?? original;
  const state = normalize(row.admin_name || '');
  const lat = Number(row.lat), lng = Number(row.lng);
  if (!name || !state || !row.lat || !row.lng || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
  let key = legacyKeys[name] ?? slug(name);
  if (cities.has(key)) {
    if (cities.get(key).state === state) continue;
    key = `${key}-${slug(state)}`;
  }
  if (!cities.has(key)) cities.set(key, { key, name, state, lat, lng, aliases: aliases[name] ?? '' });
}
// Include state and territory capitals absent from the source subset.
const additions = [
  ['Panaji', 'Goa', 15.4909, 73.8278], ['Aizawl', 'Mizoram', 23.7271, 92.7176],
  ['Kohima', 'Nagaland', 25.6751, 94.1086], ['Gangtok', 'Sikkim', 27.3389, 88.6065],
  ['Itanagar', 'Arunachal Pradesh', 27.0844, 93.6053], ['Agartala', 'Tripura', 23.8315, 91.2868],
  ['Raipur', 'Chhattisgarh', 21.2514, 81.6296], ['Bhopal', 'Madhya Pradesh', 23.2599, 77.4126],
  ['Dehradun', 'Uttarakhand', 30.3165, 78.0322], ['Jammu', 'Jammu and Kashmir', 32.7266, 74.8570],
  ['Leh', 'Ladakh', 34.1526, 77.5771], ['Port Blair', 'Andaman and Nicobar Islands', 11.6234, 92.7265],
  ['Kavaratti', 'Lakshadweep', 10.5667, 72.6417], ['Noida', 'Uttar Pradesh', 28.5355, 77.3910],
  ['Chandigarh', 'Chandigarh', 30.7333, 76.7794], ['Bhubaneswar', 'Odisha', 20.2961, 85.8245],
  ['Mysuru', 'Karnataka', 12.2958, 76.6394], ['Mangaluru', 'Karnataka', 12.9141, 74.8560],
  ['Hubballi', 'Karnataka', 15.3647, 75.1240], ['Belagavi', 'Karnataka', 15.8497, 74.4977],
  ['Davanagere', 'Karnataka', 14.4644, 75.9218], ['Ballari', 'Karnataka', 15.1394, 76.9214],
  ['Kozhikode', 'Kerala', 11.2588, 75.7804], ['Thrissur', 'Kerala', 10.5276, 76.2144],
  ['Tirupati', 'Andhra Pradesh', 13.6288, 79.4192], ['Kurnool', 'Andhra Pradesh', 15.8281, 78.0373],
  ['Nellore', 'Andhra Pradesh', 14.4426, 79.9865], ['Nizamabad', 'Telangana', 18.6725, 78.0941],
  ['Karimnagar', 'Telangana', 18.4386, 79.1288], ['Khammam', 'Telangana', 17.2473, 80.1514],
  ['Udaipur', 'Rajasthan', 24.5854, 73.7125], ['Ajmer', 'Rajasthan', 26.4499, 74.6399],
  ['Solapur', 'Maharashtra', 17.6599, 75.9064], ['Kolhapur', 'Maharashtra', 16.7050, 74.2433],
  ['Amravati', 'Maharashtra', 20.9374, 77.7796], ['Gandhinagar', 'Gujarat', 23.2156, 72.6369],
  ['Cuttack', 'Odisha', 20.4625, 85.8830], ['Sambalpur', 'Odisha', 21.4669, 83.9812],
  ['Silchar', 'Assam', 24.8333, 92.7789], ['Dibrugarh', 'Assam', 27.4728, 94.9120],
  ['Siliguri', 'West Bengal', 26.7271, 88.3953], ['Durgapur', 'West Bengal', 23.5204, 87.3119],
  ['Bhagalpur', 'Bihar', 25.2425, 86.9842], ['Purnia', 'Bihar', 25.7771, 87.4753],
  ['Bokaro Steel City', 'Jharkhand', 23.6693, 86.1511], ['Ujjain', 'Madhya Pradesh', 23.1765, 75.7885],
  ['Jalandhar', 'Punjab', 31.3260, 75.5762], ['Hisar', 'Haryana', 29.1492, 75.7217],
  ['Karnal', 'Haryana', 29.6857, 76.9905], ['Haridwar', 'Uttarakhand', 29.9457, 78.1642],
  ['Haldwani', 'Uttarakhand', 29.2183, 79.5130], ['Bareilly', 'Uttar Pradesh', 28.3670, 79.4304],
  ['Aligarh', 'Uttar Pradesh', 27.8974, 78.0880], ['Moradabad', 'Uttar Pradesh', 28.8386, 78.7733],
  ['Tiruppur', 'Tamil Nadu', 11.1085, 77.3411], ['Vellore', 'Tamil Nadu', 12.9165, 79.1325],
  ['Erode', 'Tamil Nadu', 11.3410, 77.7172], ['Silvassa', 'Dadra and Nagar Haveli and Daman and Diu', 20.2760, 73.0083],
];
for (const [name, state, lat, lng] of additions) {
  const key = slug(name);
  if (!cities.has(key)) cities.set(key, { key, name, state, lat, lng, aliases: aliases[name] ?? '' });
}
const output = [...cities.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'));
const tuples = output.map(c => `  ${JSON.stringify([c.key, c.name, c.state, c.lat, c.lng, c.aliases])},`).join('\n');
writeFileSync(new URL('../src/data/indianCityCatalog.ts', import.meta.url),
  `// Generated by scripts/generate-indian-cities.mjs. See docs/CITY_MAP_COVERAGE.md.\n` +
  `export type CityKey = string;\nexport interface CityConfig { key: CityKey; name: string; state: string; center: { lat: number; lng: number }; aliases: string }\n` +
  `const rows: [string, string, string, number, number, string][] = [\n${tuples}\n];\n` +
  `export const indianCities: CityConfig[] = rows.map(([key, name, state, lat, lng, aliases]) => ({ key, name, state, center: { lat, lng }, aliases }));\n`);
console.log(`Generated ${output.length} city and locality references.`);

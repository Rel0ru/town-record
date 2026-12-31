// Writes public/places.txt, one US town per line: name|state|lat|lon|zips
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { codes } = createRequire(import.meta.url)('zipcodes/lib/codes.js');
const SKIP = new Set(['AA', 'AE', 'AP', 'PW', 'FM', 'MH']); // military mail and places outside NWS point forecasts
const RENAMED = { 'Barrow|AK': 'Utqiagvik' };
const towns = new Map();
for (const z of Object.values(codes)) {
  if (SKIP.has(z.state) || !z.latitude || !z.longitude) continue;
  const city = RENAMED[`${z.city}|${z.state}`] || z.city;
  const k = `${city}|${z.state}`;
  if (!towns.has(k)) towns.set(k, { lat: [], lon: [], zips: [] });
  const t = towns.get(k);
  t.lat.push(z.latitude); t.lon.push(z.longitude); t.zips.push(z.zip);
}
const mean = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(3);
const lines = [...towns].map(([k, t]) => `${k}|${mean(t.lat)}|${mean(t.lon)}|${t.zips.sort().join(' ')}`).sort();
writeFileSync(new URL('../public/places.txt', import.meta.url), lines.join('\n') + '\n');
console.log(`${lines.length} towns`);

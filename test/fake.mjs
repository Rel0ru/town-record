// A stand-in Cloudflare environment and stand-in NOAA services for the tests.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { timingSafeEqual } from 'node:crypto';
export const KEY = 'test-key', base = 'https://town.test', net = { warning: false, down: false };
crypto.subtle.timingSafeEqual ??= (a, b) => timingSafeEqual(Buffer.from(a), Buffer.from(b));
export function upstream(url) {
  const u = new URL(url), p = u.pathname;
  if (net.down) return [503, {}];
  if (p.startsWith('/points/')) return [200, { properties: { timeZone: 'America/Chicago', forecastHourly: 'https://api.weather.gov/gridpoints/X/1,1/forecast/hourly' } }];
  if (p.endsWith('/forecast/hourly')) return [200, { properties: { periods: [{ endTime: '2099-01-01T00:00:00Z', temperature: 48, shortForecast: 'Mostly Clear' }] } }];
  if (p === '/alerts/active') return [200, { features: net.warning ? [{ properties: { event: 'Flood Warning' } }] : [] }];
  if (p === '/nwps/v1/gauges') return [200, { gauges: [{ lid: 'T1', name: 'Test River', latitude: +u.searchParams.get('bbox.ymin') + 0.3, longitude: +u.searchParams.get('bbox.xmin') + 0.3, status: { observed: { primary: 3, primaryUnit: 'ft', floodCategory: 'no_flooding' } } }] }];
  if (p.endsWith('/stageflow/observed')) return [200, { data: Array.from({ length: 720 }, (_, i) => ({ validTime: new Date(Date.now() - i * 36e5).toISOString(), primary: 3 + Math.sin(i / 20) })) }];
  if (p === '/nwps/v1/gauges/T1') return [200, { flood: { categories: { action: { stage: 8 } } } }];
  if (p === '/MultiStnData') {
    const q = JSON.parse(u.searchParams.get('params')), n = +q.date.slice(-2), t = Math.round(95 - Math.abs(q.bbox[1]) * 1.2);
    return [200, { data: q.date < '1880' ? [] : [{ meta: { ll: [q.bbox[0] + 0.45, q.bbox[1] + 0.4], name: 'TEST AP' }, data: [String(t + (n % 9)), String(t - 18), n % 3 ? '0.00' : '0.62', '0.0', String((n % 13) - 6)] }] }];
  }
  throw new Error(`unexpected request: ${url}`);
}
globalThis.fetch = async (url) => { const [status, body] = upstream(String(url)); return new Response(JSON.stringify(body), { status }); };
export function makeEnv() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8'));
  const prepare = (sql, args = []) => ({ bind: (...a) => prepare(sql, a), first: async () => db.prepare(sql).get(...args) ?? null, all: async () => ({ results: db.prepare(sql).all(...args) }), run: async () => db.prepare(sql).run(...args) });
  return { ADMIN_KEY: KEY, DB: { prepare: (s) => prepare(s) }, ASSETS: { fetch: async () => new Response(readFileSync(new URL('../public/places.txt', import.meta.url))) } };
}

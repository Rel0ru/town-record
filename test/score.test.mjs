import test from 'node:test';
import assert from 'node:assert/strict';
import { voice, rows, style, suno, sketch, tempo, region, SIDE } from '../src/score.js';
import { SEED } from '../src/towns.js';
import { day, gauge, crest, isWarning, addDays, now } from '../src/noaa.js';

const crosby = { id: 'tx/crosby', name: 'Crosby', state: 'TX', lat: 29.925, lon: -95.058 };
const d = { date: '2026-12-30', max: 61, min: 39, dep: -2.3, rain: 0, snow: 0, station: 'BAYTOWN', miles: 4 };
const reply = (routes) => { globalThis.fetch = async (u) => { const k = Object.keys(routes).find((r) => String(u).includes(r)); assert.ok(k, `unexpected request ${u}`); const v = typeof routes[k] === 'function' ? routes[k](String(u)) : routes[k]; return new Response(JSON.stringify(v)); }; };

test('a town keeps one voice', () => { assert.deepEqual(voice(crosby), voice({ ...crosby })); assert.equal(voice(crosby).region, 'gulf'); });
test('Texas is split by climate', () => { assert.equal(region('TX', 30.3, -104), 'desert'); assert.equal(region('TX', 33, -97), 'plains'); assert.equal(region('LA', 30, -90), 'gulf'); });
test('starting towns do not sound alike', () => { const v = SEED.map((id) => { const x = voice({ id, state: id.slice(0, 2).toUpperCase(), lat: 30, lon: id === 'tx/marfa' ? -104 : -95 }); return x.lead + x.key; }); assert.equal(new Set(v).size, SEED.length); });
test('scores fit Suno and never ask for silence by name', () => { for (const rain of [0, 0.001, 0.3, 1, 6]) for (const dep of [-20, 0, 20, null]) { const s = style(crosby, voice(crosby), { ...d, rain, dep, river: { name: 'San Jacinto River', room: 2 } }); assert.ok(s.length <= 1000); assert.doesNotMatch(s, /no drums|no percussion|undefined|null/); } });
test('missing readings are left out', () => { assert.deepEqual(rows({ ...d, dep: null, rain: null }).map((r) => r[0]), ['High and low', 'Swing across the day']); });
test('tempo stays in range', () => { assert.equal(tempo({ max: -20, min: -40 }), 52); assert.ok(tempo({ max: 120, min: 90 }) <= 108); });
test('songs extend for seven days, then start a new side', () => {
  const v = voice(crosby); let prev = null, seen = [];
  for (let i = 0; i < SIDE + 1; i++) { const s = suno(crosby, v, { ...d, date: addDays('2026-12-24', i) }, prev); seen.push(`${s.side}.${s.minute} ${s.tool}`); if (s.args.id) assert.equal(s.args.id, prev.clip_id); prev = { side: s.side, minute: s.minute, clip_id: `c${i}`, seconds: 58.4 }; }
  assert.equal(seen[0], '1.1 audio-create'); assert.equal(seen[6], '1.7 audio-extensions-create'); assert.equal(seen[7], '2.1 audio-create');
});
test('the sketch is complete', () => { const s = sketch(crosby, voice(crosby), d); assert.ok(Object.values(s).every((x) => x !== null && x !== undefined)); });

test('picks the nearest station that has each reading', async () => {
  reply({ 'rcc-acis': { data: [
    { meta: { ll: [-95.36, 29.98], name: 'FAR' }, data: ['66', '38', '0.00', '0.0', '-1.6'] },
    { meta: { ll: [-94.99, 29.91], name: 'BAYTOWN' }, data: ['61', '39', '0.12A', 'M', '-2.3'] },
    { meta: { ll: [-95.06, 29.92], name: 'GAUGE ONLY' }, data: ['M', 'M', 'T', 'M', 'M'] }] } });
  const x = await day(29.925, -95.058, '2026-12-30');
  assert.equal(x.station, 'BAYTOWN'); assert.equal(x.max, 61); assert.equal(x.dep, -2.3); assert.equal(x.rainStation, 'GAUGE ONLY'); assert.equal(x.rain, 0.001);
});
test('looks farther out, then gives up', async () => { let n = 0; reply({ 'rcc-acis': () => { n++; return { data: [] }; } }); assert.equal(await day(35, -100, '1901-01-01'), null); assert.equal(n, 2); });
test('skips gauges without an action stage', async () => {
  const g = (lid, lon) => ({ lid, name: lid, latitude: 30, longitude: lon, status: { observed: { primary: 5, primaryUnit: 'ft', floodCategory: 'no_flooding' } } });
  reply({ 'gauges?': { gauges: [g('NEAR', -95), g('NEXT', -95.1), { ...g('OFF', -95), status: { observed: { primary: -999, primaryUnit: 'ft', floodCategory: 'no_flooding' } } }] }, 'gauges/NEAR': { flood: { categories: { action: { stage: -9999 } } } }, 'gauges/NEXT': { flood: { categories: { action: { stage: 11 } } } } });
  assert.deepEqual(await gauge(30, -95), { lid: 'NEXT', name: 'NEXT', action: 11 });
});
test('takes the crest of the local day only', async () => {
  reply({ stageflow: { data: [{ validTime: '2026-12-30T05:30:00Z', primary: 9 }, { validTime: '2026-12-30T18:00:00Z', primary: 4.2 }, { validTime: '2026-12-31T05:00:00Z', primary: 4.6 }, { validTime: '2026-12-31T07:00:00Z', primary: 8 }] } });
  assert.deepEqual(await crest({ lid: 'X', name: 'X', action: 11 }, '2026-12-30', 'America/Chicago'), { name: 'X', stage: 4.6, action: 11, room: 6.4 });
});
test('only warnings pause a song', () => { assert.ok(isWarning(['Flood Warning'])); assert.ok(!isWarning(['Flood Watch', 'Wind Advisory'])); });
test('reads the current hour', async () => { reply({ hourly: { properties: { periods: [{ endTime: '2026-12-31T11:00:00Z', temperature: 1, shortForecast: 'a' }, { endTime: '2026-12-31T12:00:00Z', temperature: 2, shortForecast: 'b' }] } } }); assert.equal((await now('https://x/hourly', Date.parse('2026-12-31T11:30:00Z'))).temp, 2); });

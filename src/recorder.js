// The daily recorder: joins towns, writes down finished days, and lists the songs still to make.
import * as noaa from './noaa.js';
import { find } from './places.js';
import { voice, suno } from './score.js';
import { SEED } from './towns.js';

export const rowTown = (r) => r && { ...r, voice: JSON.parse(r.voice), gauge: r.gauge ? JSON.parse(r.gauge) : null };
export const getTown = async (env, id) => rowTown(await env.DB.prepare('SELECT * FROM towns WHERE id = ?').bind(id).first());
export const allTowns = async (env) => (await env.DB.prepare('SELECT * FROM towns ORDER BY created_at, id').all()).results.map(rowTown);
export const lastSong = (env, id) => env.DB.prepare('SELECT * FROM songs WHERE town = ? ORDER BY date DESC LIMIT 1').bind(id).first();

export async function join(env, id) {
  const p = await find(env, id);
  if (!p) return null;
  const [pt, g] = await Promise.all([noaa.point(p.lat, p.lon), noaa.gauge(p.lat, p.lon)]);
  await env.DB.prepare('INSERT OR IGNORE INTO towns (id, name, state, lat, lon, tz, voice, gauge) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(p.id, p.name, p.state, p.lat, p.lon, pt.tz, JSON.stringify(voice(p)), g ? JSON.stringify(g) : null).run();
  return getTown(env, id);
}
export async function readDay(t, date, recent) {
  const d = await noaa.day(t.lat, t.lon, date, recent);
  if (d && t.gauge && recent) d.river = await noaa.crest(t.gauge, date, t.tz).catch(() => null);
  return d;
}
export async function record(env, at = Date.now()) {
  const log = [];
  const have = new Set((await allTowns(env)).map((t) => t.id));
  for (const id of SEED.filter((s) => !have.has(s))) await join(env, id).then((t) => log.push(`${t ? 'joined' : 'unknown'} ${id}`), (e) => log.push(`${id}: ${e.message}`));
  for (const t of await allTowns(env)) {
    const today = noaa.localDate(t.tz, at);
    const done = new Set((await env.DB.prepare('SELECT date FROM days WHERE town = ? AND date >= ?').bind(t.id, noaa.addDays(today, -5)).all()).results.map((r) => r.date));
    for (let n = 5; n >= 1; n--) {
      const date = noaa.addDays(today, -n);
      // Stations report yesterday through the morning, so give the nearest ones until 9.
      if (done.has(date) || (n === 1 && noaa.localHour(t.tz, at) < 9)) continue;
      try {
        const d = await readDay(t, date, true);
        if (!d) { log.push(`${t.id} ${date}: no station yet`); continue; }
        await env.DB.prepare('INSERT OR IGNORE INTO days (town, date, readings) VALUES (?, ?, ?)').bind(t.id, date, JSON.stringify(d)).run();
        log.push(`${t.id} ${date}`);
      } catch (e) { log.push(`${t.id} ${date}: ${e.message}`); }
    }
  }
  return log;
}
// The next minute each town is waiting for. A town under a weather warning waits.
export async function queue(env) {
  const ready = [], waiting = [];
  for (const t of await allTowns(env)) {
    const prev = await lastSong(env, t.id);
    const row = prev
      ? await env.DB.prepare('SELECT date, readings FROM days WHERE town = ? AND date > ? ORDER BY date LIMIT 1').bind(t.id, prev.date).first()
      : await env.DB.prepare('SELECT date, readings FROM days WHERE town = ? ORDER BY date DESC LIMIT 1').bind(t.id).first();
    if (!row) { waiting.push({ town: t.id, why: 'no new day recorded' }); continue; }
    let events;
    try { events = await noaa.alerts(t.lat, t.lon); } catch (e) { waiting.push({ town: t.id, why: `could not check for warnings: ${e.message}` }); continue; }
    if (noaa.isWarning(events)) { waiting.push({ town: t.id, why: events.join(', ') }); continue; }
    ready.push({ town: t.id, date: row.date, ...suno(t, t.voice, JSON.parse(row.readings), prev) });
  }
  return { ready, waiting };
}

import * as noaa from './noaa.js';
import { find, search } from './places.js';
import { voice, suno, style, sketch } from './score.js';
import { join, record, queue, getTown, allTowns, lastSong, readDay } from './recorder.js';
import { home, town, message } from './page.js';

const HEAD = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; connect-src 'self'; img-src 'self' data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Strict-Transport-Security': 'max-age=31536000',
};
const html = (body, status = 200, ttl = 300) => new Response(body, { status, headers: { ...HEAD, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': status === 200 ? `public, max-age=${ttl}` : 'no-store' } });
const json = (v, status = 200, cache = 'no-store') => new Response(JSON.stringify(v, null, 2), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' } });
const isDate = (s) => /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().startsWith(s);

async function allowed(req, env) {
  const given = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
  if (!env.ADMIN_KEY || !given) return false;
  const e = new TextEncoder(), [a, b] = await Promise.all([given, env.ADMIN_KEY].map((s) => crypto.subtle.digest('SHA-256', e.encode(s))));
  return crypto.subtle.timingSafeEqual(a, b);
}

// Everything one town page needs. `date` null means the latest finished day.
export async function townDay(env, id, date) {
  const joined = await getTown(env, id);
  const p = joined || (await find(env, id));
  if (!p) return null;
  const v = joined ? joined.voice : voice(p);
  const pt = await noaa.point(p.lat, p.lon);
  const yesterday = noaa.addDays(noaa.localDate(pt.tz), -1);
  if (date && date > yesterday) return { p, v, yesterday, error: 'That day isn’t finished yet. Pick yesterday or earlier.' };
  const t = { ...p, tz: pt.tz, gauge: joined ? joined.gauge : null };
  const oldest = noaa.addDays(yesterday, -28);
  const load = async () => {
    if (!joined && (!date || date >= oldest)) t.gauge = await noaa.gauge(p.lat, p.lon).catch(() => null);
    for (const d of date ? [date] : [0, 1, 2, 3].map((n) => noaa.addDays(yesterday, -n))) {
      const row = joined && (await env.DB.prepare('SELECT readings FROM days WHERE town = ? AND date = ?').bind(id, d).first());
      const r = row ? JSON.parse(row.readings) : await readDay(t, d, d >= oldest);
      if (r) return r;
    }
    return null;
  };
  const [day, now, events, days, songs] = await Promise.all([
    load(), noaa.now(pt.hourly).catch(() => null), noaa.alerts(p.lat, p.lon).catch(() => null),
    joined ? env.DB.prepare('SELECT readings FROM days WHERE town = ? ORDER BY date DESC LIMIT 60').bind(id).all().then((r) => r.results.map((x) => JSON.parse(x.readings)).reverse()) : [],
    joined ? env.DB.prepare('SELECT * FROM songs WHERE town = ? ORDER BY date DESC LIMIT 60').bind(id).all().then((r) => r.results) : [],
  ]);
  return { p, v, yesterday, joined: !!joined, day, now, events, days, songs };
}

async function api(req, env, url) {
  const path = url.pathname, id = url.searchParams.get('town');
  if (req.method === 'GET' && path === '/api/search') return json((await search(env, (url.searchParams.get('q') || '').slice(0, 60))).map(({ id, name, state }) => ({ id, name, state })), 200, 'public, max-age=86400');
  if (req.method === 'GET' && path === '/api/towns') return json((await allTowns(env)).map(({ id, name, state, voice, gauge }) => ({ id, name, state, voice, gauge })), 200, 'public, max-age=300');
  if (req.method === 'GET' && path === '/api/day') {
    const date = url.searchParams.get('date');
    if (!id || !/^[a-z]{2}\/[a-z0-9-]+$/.test(id) || (date && !isDate(date))) return json({ error: 'Use ?town=tx/crosby and an optional &date=YYYY-MM-DD.' }, 400);
    const x = await townDay(env, id, date);
    if (!x) return json({ error: 'Unknown town.' }, 404);
    if (x.error || !x.day) return json({ error: x.error || 'No nearby station recorded that day.' }, 404);
    return json({ town: id, voice: x.v, readings: x.day, style: style(x.p, x.v, x.day), sketch: sketch(x.p, x.v, x.day), alerts: x.events }, 200, 'public, max-age=300');
  }
  if (path === '/api/health') {
    const n = await env.DB.prepare('SELECT (SELECT COUNT(*) FROM towns) AS towns, (SELECT COUNT(*) FROM days) AS days, (SELECT COUNT(*) FROM songs) AS songs, (SELECT MAX(date) FROM days) AS latest').first();
    return json({ ok: true, ...n, admin_key: !!env.ADMIN_KEY });
  }
  // Everything below needs the admin key.
  if (!(await allowed(req, env))) return json({ error: 'Send Authorization: Bearer <ADMIN_KEY>.' }, 401);
  if (req.method === 'GET' && path === '/api/queue') return json(await queue(env));
  if (req.method === 'POST' && path === '/api/record') return json(await record(env));
  const body = req.method === 'GET' ? {} : await req.json().catch(() => ({}));
  if (req.method === 'POST' && path === '/api/towns') {
    const t = await join(env, String(body.town || ''));
    return t ? json(t, 201) : json({ error: 'Unknown town. Use an id such as tx/crosby.' }, 404);
  }
  if (path === '/api/songs' && (req.method === 'POST' || req.method === 'DELETE')) {
    const t = await getTown(env, String(body.town || ''));
    if (!t || !isDate(String(body.date || ''))) return json({ error: 'Send town and date.' }, 400);
    const prev = await lastSong(env, t.id);
    if (req.method === 'DELETE') {
      if (!prev || prev.date !== body.date) return json({ error: 'Only the latest song can be removed, because later ones continue from it.' }, 409);
      await env.DB.prepare('DELETE FROM songs WHERE town = ? AND date = ?').bind(t.id, body.date).run();
      return json({ removed: prev });
    }
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(body.clip_id || '') || !(body.seconds > 1 && body.seconds < 1000)) return json({ error: 'Send clip_id (a Suno song id) and seconds.' }, 400);
    if (prev && prev.date >= body.date) return json({ error: `This town already has a song for ${prev.date}.` }, 409);
    const row = await env.DB.prepare('SELECT readings FROM days WHERE town = ? AND date = ?').bind(t.id, body.date).first();
    if (!row) return json({ error: 'That day is not recorded.' }, 404);
    const { side, minute } = suno(t, t.voice, JSON.parse(row.readings), prev);
    await env.DB.prepare('INSERT INTO songs (town, date, side, minute, clip_id, seconds) VALUES (?, ?, ?, ?, ?, ?)').bind(t.id, body.date, side, minute, body.clip_id, body.seconds).run();
    return json({ town: t.id, date: body.date, side, minute }, 201);
  }
  return json({ error: 'Not found.' }, 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      if (url.pathname.startsWith('/api/')) return await api(req, env, url);
      if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
      if (url.pathname === '/') {
        const q = (url.searchParams.get('q') || '').slice(0, 60);
        const hits = q ? await search(env, q) : null;
        if (hits && hits.length === 1) return Response.redirect(`${url.origin}/${hits[0].id}`, 302);
        const latest = (await env.DB.prepare('SELECT d.town, d.readings FROM days d JOIN (SELECT town, MAX(date) AS m FROM days GROUP BY town) x ON x.town = d.town AND x.m = d.date').all()).results;
        return html(home(await allTowns(env), new Map(latest.map((r) => [r.town, JSON.parse(r.readings)])), q, hits));
      }
      const m = url.pathname.match(/^\/([a-z]{2})\/([a-z0-9-]+)\/?$/i);
      if (m) {
        const date = url.searchParams.get('date') || null;
        if (date && !isDate(date)) return html(message('That isn’t a date', 'Dates look like 1987-06-14.'), 400);
        const x = await townDay(env, `${m[1]}/${m[2]}`.toLowerCase(), date);
        if (x) return html(town(x, date));
      }
      return html(message('No town by that name', 'Search for a US town or ZIP code.'), 404);
    } catch (e) {
      console.error(url.pathname, e);
      if (url.pathname.startsWith('/api/')) return json({ error: e.message }, 502);
      return html(message('The weather service didn’t answer', 'This page reads live public data, and one of its sources is not responding. Try again in a minute.'), 502);
    }
  },
  async scheduled(_event, env) { console.log((await record(env)).join('\n') || 'nothing new'); },
};

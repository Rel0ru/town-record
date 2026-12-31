// Everything the song is made from. All of it is public US government data and needs no key.
//   api.weather.gov        forecast now, active alerts      (National Weather Service)
//   api.water.noaa.gov     river gauges and flood stages    (National Water Prediction Service)
//   data.rcc-acis.org      daily station records, 1800s on  (NOAA Regional Climate Centers)
const UA = { 'User-Agent': 'town-record (github.com/Rel0ru/town-record)', Accept: 'application/json' };

async function get(url, ttl) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(12000), cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': ttl, '300-599': 0 } } });
  if (!r.ok) throw new Error(`${new URL(url).hostname} answered ${r.status}`);
  return r.json();
}
export function miles(a, b, c, d) {
  const r = Math.PI / 180, h = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 7918 * Math.asin(Math.sqrt(h));
}
export async function point(lat, lon) {
  const p = (await get(`https://api.weather.gov/points/${+lat.toFixed(3)},${+lon.toFixed(3)}`, 86400)).properties;
  return { tz: p.timeZone, hourly: p.forecastHourly };
}
export async function now(hourly, at = Date.now()) {
  const ps = (await get(hourly, 900)).properties.periods;
  const p = ps.find((x) => Date.parse(x.endTime) > at) || ps[0];
  return { temp: p.temperature, sky: p.shortForecast };
}
export async function alerts(lat, lon) {
  const j = await get(`https://api.weather.gov/alerts/active?point=${+lat.toFixed(3)},${+lon.toFixed(3)}`, 60);
  return j.features.map((f) => f.properties.event);
}
export const isWarning = (events) => events.some((e) => /warning$/i.test(e));

// The nearest gauge that reports a level and has an action stage to measure it against.
export async function gauge(lat, lon) {
  const d = 0.3, q = new URLSearchParams({ 'bbox.xmin': lon - d, 'bbox.ymin': lat - d, 'bbox.xmax': lon + d, 'bbox.ymax': lat + d, srid: 'EPSG_4326' });
  const list = ((await get(`https://api.water.noaa.gov/nwps/v1/gauges?${q}`, 86400)).gauges || [])
    .filter((g) => g.status?.observed?.primary > -900 && g.status.observed.primaryUnit === 'ft' && /^(no_flooding|action|minor|moderate|major)$/.test(g.status.observed.floodCategory))
    .map((g) => ({ lid: g.lid, name: g.name, mi: miles(lat, lon, g.latitude, g.longitude) })).sort((a, b) => a.mi - b.mi).slice(0, 4);
  for (const g of list) {
    const action = (await get(`https://api.water.noaa.gov/nwps/v1/gauges/${g.lid}`, 86400)).flood?.categories?.action?.stage;
    if (action > 0) return { lid: g.lid, name: g.name, action };
  }
  return null;
}
export const localDate = (tz, t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);
export const localHour = (tz, t = Date.now()) => +new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }).format(t);
export const addDays = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

// The day's highest level. NWPS keeps about 30 days.
export async function crest(g, date, tz) {
  const rows = (await get(`https://api.water.noaa.gov/nwps/v1/gauges/${g.lid}/stageflow/observed`, 1800)).data || [];
  let top = null;
  const lo = Date.parse(date + 'T00:00:00Z') - 14 * 36e5, hi = lo + 60 * 36e5; // the formatter is slow, so narrow first
  for (const r of rows) {
    const t = Date.parse(r.validTime);
    if (t < lo || t > hi || !(r.primary > -900) || (top !== null && r.primary <= top)) continue;
    if (localDate(tz, t) === date) top = r.primary;
  }
  return top === null ? null : { name: g.name, stage: top, action: g.action, room: +(g.action - top).toFixed(1) };
}

const num = (v) => { if (v == null || /^[MS]/.test(v)) return null; if (/^T/.test(v)) return 0.001; const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
// One complete day at the nearest stations that recorded it.
export async function day(lat, lon, date, recent = false) {
  for (const d of [0.4, 1.2]) {
    const params = { bbox: [lon - d, lat - d, lon + d, lat + d].map((x) => +x.toFixed(3)), date, meta: ['name', 'll'], elems: [{ name: 'maxt' }, { name: 'mint' }, { name: 'pcpn' }, { name: 'snow' }, { name: 'avgt', normal: 'departure' }] };
    const j = await get(`https://data.rcc-acis.org/MultiStnData?params=${encodeURIComponent(JSON.stringify(params))}`, recent ? 1800 : 604800);
    if (j.error) throw new Error(`data.rcc-acis.org: ${j.error}`);
    const st = (j.data || []).filter((s) => s.meta?.ll).map((s) => { const v = s.data.map(num); return { name: s.meta.name, mi: miles(lat, lon, s.meta.ll[1], s.meta.ll[0]), max: v[0], min: v[1], rain: v[2], snow: v[3], dep: v[4] }; }).sort((a, b) => a.mi - b.mi);
    const t = st.find((s) => s.max !== null && s.min !== null);
    if (!t) continue;
    const r = st.find((s) => s.rain !== null), n = st.find((s) => s.dep !== null);
    return { date, max: t.max, min: t.min, dep: t.dep ?? n?.dep ?? null, rain: r ? r.rain : null, snow: r?.snow ?? null, station: t.name, miles: Math.round(t.mi), rainStation: r ? r.name : null };
  }
  return null;
}

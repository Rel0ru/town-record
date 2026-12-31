import { colours, rows, style, sketch, tempo } from './score.js';
import { STATES } from './towns.js';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const long = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const tidy = (s) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\bAp\b/, 'Airport');

const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
function heat(f) { const t = Math.max(0, Math.min(1, (f - 10) / 85)), c = [127, 211, 255], m = [255, 236, 200], h = [255, 98, 54]; return `rgb(${(t < 0.5 ? mix(c, m, t * 2) : mix(m, h, t * 2 - 1)).join(' ')})`; }
// One groove per day. Ripple count follows warmth; ripple height follows rain and the river.
export function disc(days, label, l1, l2) {
  const step = Math.min(14, 118 / Math.max(days.length, 1));
  let g = '';
  for (let r = 72; r < 194; r += 4) g += `<circle cx="200" cy="200" r="${r}" fill="none" stroke="#2a2722"/>`;
  days.forEach((d, i) => {
    const mean = (d.max + d.min) / 2, r = 183 - i * step, k = 4 + Math.round(Math.max(0, mean) / 9), room = d.river ? Math.max(0, Math.min(12, d.river.room)) : 9;
    const a = Math.min(step < 5 ? 3 : 8, 1 + (d.max - d.min) * 0.06 + (12 - room) * 0.2 + Math.min(4, (d.rain || 0) * 3));
    let p = '';
    for (let j = 0; j <= 180; j++) { const t = (j / 180) * 2 * Math.PI, q = r + a * Math.sin(k * t + i) * (0.6 + 0.4 * Math.sin(3 * t + i)); p += `${j ? 'L' : 'M'}${(200 + q * Math.cos(t)).toFixed(1)} ${(200 + q * Math.sin(t)).toFixed(1)}`; }
    g += `<path d="${p}Z" fill="none" stroke="${heat(mean)}" stroke-width="${step < 5 ? 1.6 : 2.6}"/>`;
  });
  return `<svg id="disc" viewBox="0 0 400 400" role="img" aria-label="A record with ${days.length} ${days.length === 1 ? 'groove' : 'grooves'}, one for each day"><circle cx="200" cy="200" r="197" fill="#0d0c0a"/><g id="spin">${g}</g><circle cx="200" cy="200" r="64" fill="${label}"/><g text-anchor="middle" fill="#fff8e8"><text x="200" y="187" font-size="${l1.length > 13 ? 12 : 16}" font-weight="800">${esc(l1)}</text><text x="200" y="231" font-size="13">${esc(l2)}</text></g><circle cx="200" cy="204" r="5" fill="#0d0c0a"/></svg>`;
}
const CSS = `*{box-sizing:border-box;min-width:0}html{color-scheme:light}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.5 Overpass,"Helvetica Neue",Arial,sans-serif;overflow-x:clip}
main,header,footer{max-width:1120px;margin:auto;padding:0 18px}header{display:flex;flex-wrap:wrap;gap:10px 24px;align-items:center;justify-content:space-between;padding-block:16px}header>a{font-weight:900;font-size:19px;text-decoration:none}
a{color:inherit}h1{font-size:clamp(38px,9.5vw,64px);line-height:1;font-weight:900;letter-spacing:-.02em;margin:0 0 12px}h2{font-size:26px;line-height:1.15;font-weight:800;margin:0 0 12px}p{margin:0 0 12px;max-width:62ch}
input,button{font:inherit;color:inherit;min-height:46px;border-radius:8px;border:2px solid var(--ink);background:none;padding:8px 14px;max-width:100%}input::placeholder{color:inherit;opacity:.75}button{font-weight:700;cursor:pointer}.main{background:var(--ink);color:var(--bg);font-size:19px;font-weight:800;min-height:56px;padding:10px 24px}
:focus-visible{outline:3px solid var(--ink);outline-offset:3px}form{display:flex;gap:8px;flex-wrap:wrap}form input{flex:1 1 180px}.find{position:relative;flex:0 1 420px}#hits{position:absolute;z-index:2;top:52px;left:0;right:0;margin:0;padding:6px;list-style:none;background:var(--ink);color:var(--bg);border-radius:8px}#hits:empty{display:none}#hits a{display:block;padding:10px;text-decoration:none}#hits a:hover,#hits a:focus{text-decoration:underline}
.top{display:grid;gap:24px 48px;align-items:center;padding-block:12px 40px}#disc{display:block;width:100%;max-width:500px;margin:auto}.on #spin{animation:s 9s linear infinite;transform-origin:200px 200px}@keyframes s{to{transform:rotate(360deg)}}
.two{display:grid;gap:36px 48px;padding-block:8px 44px}@media(min-width:780px){.top,.two{grid-template-columns:minmax(0,1fr) minmax(0,1.05fr)}}
dl{margin:0;border-top:4px solid var(--ink)}dl div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:16px;padding:12px 0;border-bottom:1px solid var(--ink)}dt span{display:block;font-size:14px}dt b{font-size:22px;line-height:1.15;font-weight:800}dd{margin:0}
.warn{border:3px solid var(--ink);border-radius:8px;padding:12px 14px;font-weight:600}.small{font-size:14px}blockquote{margin:0 0 16px;font-size:19px;line-height:1.45}.row{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin:16px 0}
.towns{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(min(100%,250px),1fr));padding-bottom:44px}.towns a{display:block;border-radius:12px;padding:18px;text-decoration:none;min-height:150px}.towns b{display:block;font-size:25px;line-height:1.1;font-weight:900}.towns span{display:block;margin-top:8px;font-size:15px}
footer{padding-block:24px 40px;border-top:4px solid var(--ink);font-size:14px}@media(prefers-reduced-motion:reduce){.on #spin{animation:none}}`;
function shell(title, desc, c, body) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta name="theme-color" content="${c.bg}"><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E%3Ccircle cx='5' cy='5' r='5'/%3E%3Ccircle cx='5' cy='5' r='2' fill='%23f6c21c'/%3E%3C/svg%3E"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Overpass:wght@400;600;700;800;900&display=swap"><style>:root{--bg:${c.bg};--ink:${c.ink}}${CSS}</style></head><body>
<header><a href="/">The Town Record</a><form class="find" action="/" role="search"><input id="q" name="q" type="search" autocomplete="off" aria-label="US town or ZIP code" placeholder="Your town or ZIP code"><button>Go</button><ul id="hits"></ul></form></header>
${body}<footer><p>Readings come from the National Weather Service, the National Water Prediction Service and NOAA’s Regional Climate Centers. This is music, not a forecast. For warnings, go to <a href="https://www.weather.gov">weather.gov</a>.</p></footer><script src="/app.js" defer></script></body></html>`;
}
export function message(h, p) { return shell(h, p, colours('gulf'), `<main><section style="padding-block:40px 80px"><h1>${esc(h)}</h1><p>${esc(p)}</p></section></main>`); }

export function home(towns, latest, q, hits) {
  const c = colours('gulf'), days = towns.map((t) => latest.get(t.id)).filter(Boolean);
  const found = hits ? `<section style="padding-bottom:36px"><h2>${hits.length ? `Towns matching “${esc(q)}”` : `No US town matches “${esc(q)}”`}</h2>${hits.map((h) => `<p><a href="/${h.id}">${esc(h.name)}, ${esc(STATES[h.state] || h.state)}</a></p>`).join('')}</section>` : '';
  return shell('The Town Record', 'Every town gets one song that never ends, written by its real weather and rivers.', c, `<main>${found}<section class="top"><div><h1>Every town gets one song that never ends.</h1><p>Each day, a town’s real temperatures, rain and river levels become the next minute of its song. Everyone who lives there shares the same one.</p><p>Look up yours, or go back to a day that mattered.</p></div>${disc(days, c.hot, 'Town Record', `${days.length} towns`)}</section>
<section><h2>Towns being recorded</h2>${towns.length ? '' : '<p>The first towns are joining now. Any US town already works in the search box.</p>'}<div class="towns">${towns.map((t) => { const k = colours(t.voice.region), d = latest.get(t.id); return `<a href="/${t.id}" style="background:${k.bg};color:${k.ink};${t.voice.region === 'gulf' ? `border:3px solid ${k.ink}` : ''}"><b>${esc(t.name)}, ${t.state}</b><span>${cap(esc(t.voice.lead))}, ${esc(t.voice.key)}</span>${d ? `<span>${Math.round(d.max)}° / ${Math.round(d.min)}°, ${tempo(d)} BPM</span>` : ''}</a>`; }).join('')}</div></section></main>`);
}
export function town(x, date) {
  const { p, v, day: d } = x, c = colours(v.region), place = `${p.name}, ${STATES[p.state] || p.state}`;
  const back = `<form action="/${p.id}" style="margin-top:8px"><input type="date" name="date" id="date" aria-label="Date" min="1870-01-01" max="${x.yesterday}" value="${esc(date || d?.date || '')}" required><button>Hear that day</button></form>`;
  if (!d) return shell(`${place} | The Town Record`, `The song of ${place}.`, c, `<main><section style="padding-block:24px 80px"><h1>${esc(place)}</h1><p>${esc(x.error || (date ? `No nearby station has a record for ${long(date)}.` : 'No nearby station has reported in the last few days.'))}</p><h2 style="margin-top:28px">Try another day</h2>${back}</section></main>`);
  const warned = x.events?.some((e) => /warning$/i.test(e)), song = x.songs?.find((s) => s.date === d.date), grooves = x.joined && !date && x.days.length ? x.days : [d];
  return shell(`${place}, ${d.date} | The Town Record`, `${long(d.date)} in ${place}, as music: ${Math.round(d.max)}° high, ${Math.round(d.min)}° low, ${tempo(d)} BPM in ${v.key}.`, c, `<main><section class="top"><div><h1>${esc(place)}</h1><p>${long(d.date)}</p>
${warned && !date ? `<p class="warn">${esc(x.events.join(', '))} in effect. The song waits until it ends. Follow <a href="https://www.weather.gov">weather.gov</a>.</p>` : `<div class="row"><button class="main" id="play" data-sketch="${esc(JSON.stringify(sketch(p, v, d)))}">Play this day</button>${song ? `<a href="https://suno.com/song/${esc(song.clip_id)}">Side ${song.side}, minute ${song.minute} on Suno</a>` : ''}</div><p class="small" id="note">A rough synth sketch your browser plays from the readings. The finished version will be played by ${esc(v.lead)} and ${esc(v.bed)}.</p>`}
${x.now && !date ? `<p>Right now it’s ${x.now.temp}°F, ${esc(x.now.sky.toLowerCase())}. Today is still being written.</p>` : ''}</div>${disc(grooves, c.hot === '#ffd36b' || c.hot.startsWith('#ff') ? '#0b3a4a' : c.hot, p.name, grooves.length > 1 ? `${grooves.length} days` : d.date)}</section>
<section class="two"><div><h2>What the day did to the music</h2><dl>${rows(d).map((r) => `<div><dt><span>${esc(r[0])}</span><b>${esc(r[1])}</b></dt><dd>${cap(esc(r[2]))}</dd></div>`).join('')}</dl><p class="small" style="margin-top:12px">Temperatures from ${esc(tidy(d.station))}, ${d.miles < 1 ? 'in town' : `${d.miles} ${d.miles === 1 ? 'mile' : 'miles'} away`}${d.rainStation && d.rainStation !== d.station ? `. Rain from ${esc(tidy(d.rainStation))}` : ''}.</p></div>
<div><h2>${esc(p.name)}’s own sound</h2><p>${cap(esc(v.lead))} over ${esc(v.bed)}, in ${esc(v.key)}. It sounds like ${esc(v.air)}. That never changes. The weather does the rest.</p><h2 style="margin-top:28px">The score</h2><blockquote>${esc(style(p, v, d))}</blockquote><h2 style="margin-top:28px">Go back to a day</h2><p>A birthday, a flood, the night you moved in. Records here depend on the nearest stations, and some reach the 1800s.</p>${back}</div></section></main>`);
}

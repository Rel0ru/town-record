// The gazetteer: public/places.txt, read once per isolate.
let cache;
export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const parse = (line) => {
  const [name, state, lat, lon, zips] = line.split('|');
  return { id: `${state.toLowerCase()}/${slug(name)}`, name, state, lat: +lat, lon: +lon, zips };
};
export async function lines(env) {
  if (!cache) {
    const r = await env.ASSETS.fetch('https://assets.local/places.txt');
    if (!r.ok) throw new Error(`places.txt: ${r.status}`);
    cache = (await r.text()).trim().split('\n');
  }
  return cache;
}
export async function find(env, id) {
  const [st, name] = id.split('/');
  const mark = `|${st.toUpperCase()}|`;
  for (const l of await lines(env)) if (l.includes(mark) && slug(l.slice(0, l.indexOf('|'))) === name) return parse(l);
  return null;
}
export async function search(env, q, limit = 12) {
  q = q.trim().toLowerCase().replace(/\s+/g, ' ');
  if (q.length < 2) return [];
  const all = await lines(env);
  if (/^\d{3,5}$/.test(q)) return all.filter((l) => l.slice(l.lastIndexOf('|') + 1).split(' ').some((z) => z.startsWith(q))).slice(0, limit).map(parse);
  const m = q.match(/^(.+?)[, ]+([a-z]{2})$/);
  const pick = (name, st) => all.filter((l) => l.toLowerCase().startsWith(name) && (!st || l.split('|')[1] === st));
  let hits = m ? pick(m[1].replace(/,$/, ''), m[2].toUpperCase()) : [];
  if (!hits.length) hits = pick(q);
  // Exact names first, then the towns with the most ZIP codes, a rough stand-in for size.
  const base = m && hits.length ? m[1] : q;
  return hits.map(parse).sort((a, b) => (b.name.toLowerCase() === base) - (a.name.toLowerCase() === base) || b.zips.length - a.zips.length).slice(0, limit);
}

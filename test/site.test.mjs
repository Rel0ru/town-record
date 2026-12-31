// Runs the Worker's own code end to end: Node's SQLite stands in for D1, and NOAA's replies are made up.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, net, KEY, base } from './fake.mjs';
import worker from '../src/index.js';
import { SEED } from '../src/towns.js';

let env;
const auth = { Authorization: `Bearer ${KEY}` };
const go = (path, init) => worker.fetch(new Request(base + path, init), env);
const post = (path, body, method = 'POST') => go(path, { method, headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

before(() => { env = makeEnv(); });

test('an empty record still opens', async () => { const r = await go('/'); assert.equal(r.status, 200); assert.match(await r.text(), /first towns are joining/); });
test('the recorder joins every town and fills in days', async () => {
  const r = await go('/api/record', { method: 'POST', headers: auth }); assert.equal(r.status, 200);
  const h = await (await go('/api/health')).json(); assert.equal(h.towns, SEED.length); assert.ok(h.days >= SEED.length * 4, `${h.days} days`);
  const again = await (await go('/api/record', { method: 'POST', headers: auth })).json(); assert.deepEqual(again, []);
});
test('town pages work for joined and unjoined towns, now and long ago', async () => {
  for (const p of ['/tx/crosby', '/TX/Crosby', '/tx/crosby?date=1987-06-14', '/nd/crosby', '/ak/utqiagvik']) { const r = await go(p), t = await r.text(); assert.equal(r.status, 200, p); assert.match(t, /Play this day/, p); assert.doesNotMatch(t, /undefined|NaN|\[object/, p); }
});
test('days nobody recorded say so', async () => { const t = await (await go('/tx/crosby?date=1871-01-01')).text(); assert.match(t, /No nearby station has a record/); });
test('unfinished and broken dates are refused', async () => { assert.match(await (await go('/tx/crosby?date=2199-01-01')).text(), /finished yet/); assert.equal((await go('/tx/crosby?date=2026-02-31')).status, 400); assert.equal((await go('/tx/nowhere-at-all')).status, 404); });
test('search takes names, states and ZIP codes, and escapes what it is given', async () => {
  const s = async (q) => (await (await go('/api/search?q=' + encodeURIComponent(q))).json()).map((x) => x.id);
  assert.ok((await s('crosby')).includes('tx/crosby')); assert.equal((await s('Crosby, TX'))[0], 'tx/crosby'); assert.deepEqual(await s('77532'), ['tx/crosby']); assert.ok((await s('buffalo'))[0].includes('ny/'));
  const one = await go('/?q=77532'); assert.equal(one.status, 302); assert.match(one.headers.get('location'), /\/tx\/crosby$/);
  assert.doesNotMatch(await (await go('/?q=' + encodeURIComponent('<script>x'))).text(), /<script>x/);
});
test('writing needs the key', async () => { for (const [p, method] of [['/api/queue', 'GET'], ['/api/songs', 'POST'], ['/api/towns', 'POST'], ['/api/record', 'POST']]) { assert.equal((await go(p, { method })).status, 401, p); assert.equal((await go(p, { method, headers: { Authorization: 'Bearer nope' } })).status, 401, p); } });
test('a song is added, then the next day extends it', async () => {
  let q = await (await go('/api/queue', { headers: auth })).json(); let j = q.ready.find((x) => x.town === 'tx/crosby'); assert.equal(j.tool, 'audio-create');
  const clip_id = '518af681-0a1b-4f97-a6fe-332303c7c088';
  // Start from the oldest recorded day so there is a next one.
  const first = (await env.DB.prepare("SELECT MIN(date) AS d FROM days WHERE town = 'tx/crosby'").first()).d;
  assert.equal((await post('/api/songs', { town: 'tx/crosby', date: first, clip_id, seconds: 58.4 })).status, 201);
  assert.equal((await post('/api/songs', { town: 'tx/crosby', date: first, clip_id, seconds: 58.4 })).status, 409);
  q = await (await go('/api/queue', { headers: auth })).json(); j = q.ready.find((x) => x.town === 'tx/crosby');
  assert.equal(j.tool, 'audio-extensions-create'); assert.equal(j.minute, 2); assert.equal(j.args.id, clip_id); assert.equal(j.args.continue_at, 55.4);
  assert.match(await (await go(`/tx/crosby?date=${first}`)).text(), /Side 1, minute 1 on Suno/);
  assert.equal((await post('/api/songs', { town: 'tx/crosby', date: first }, 'DELETE')).status, 200);
});
test('a warning pauses the song', async () => {
  net.warning = true;
  const q = await (await go('/api/queue', { headers: auth })).json(); assert.equal(q.ready.length, 0); assert.match(q.waiting[0].why, /Flood Warning/);
  const t = await (await go('/vt/montpelier')).text(); assert.match(t, /The song waits/); assert.doesNotMatch(t, /Play this day/); net.warning = false;
});
test('an outage is reported plainly', async () => { net.down = true; const r = await go('/oh/dayton'); assert.equal(r.status, 502); assert.match(await r.text(), /didn’t answer/); net.down = false; });

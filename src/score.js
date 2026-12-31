// Turns a place into a voice, and a day into a minute of music. Pure functions: same town and
// same readings always give the same score.
export function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; }

// Each region: page colours, three possible lead instruments, two possible beds, and a room.
// `wave` is the browser sketch's lead sound.
const R = {
  gulf: { bg: '#f6c21c', ink: '#17140a', hot: '#b3200e', lead: ['bowed pedal steel', 'nylon-string guitar', 'chromatic harmonica'], bed: ['upright piano', 'warm electric organ'], air: 'humid night air', wave: 'triangle' },
  delta: { bg: '#d9572b', ink: '#180b05', hot: '#3b0d02', lead: ['bottleneck slide guitar', 'clarinet', 'baritone guitar'], bed: ['pump organ', 'tack piano'], air: 'an old wooden room', wave: 'sawtooth' },
  florida: { bg: '#ff9d7a', ink: '#24100a', hot: '#8a1f3c', lead: ['vibraphone', 'steel-string guitar', 'flugelhorn'], bed: ['electric piano', 'soft analog synth'], air: 'open windows by the water', wave: 'sine' },
  appalachia: { bg: '#8fa8d8', ink: '#0d1424', hot: '#6a1d3a', lead: ['fiddle', 'mountain dulcimer', 'banjo played slowly'], bed: ['autoharp', 'harmonium'], air: 'a hollow with a long echo', wave: 'sawtooth' },
  northeast: { bg: '#c8372d', ink: '#fff4e6', hot: '#ffd36b', lead: ['cello', 'pennywhistle', 'hammered dulcimer'], bed: ['parlor piano', 'reed organ'], air: 'a cold meeting house', wave: 'triangle' },
  atlantic: { bg: '#2f5fd0', ink: '#fff8ea', hot: '#ffd257', lead: ['muted trumpet', 'viola', 'clean low electric guitar'], bed: ['electric piano', 'upright piano'], air: 'a brick courtyard', wave: 'sine' },
  lakes: { bg: '#0f6f8c', ink: '#f2fbff', hot: '#ffc45e', lead: ['accordion', 'French horn', 'twelve-string guitar'], bed: ['harmonium', 'glassy synth pad'], air: 'wide water and wind', wave: 'triangle' },
  plains: { bg: '#e8b04a', ink: '#1f1405', hot: '#8f2d0c', lead: ['open-tuned acoustic guitar', 'fiddle', 'harmonica'], bed: ['pump organ', 'bowed bass'], air: 'nothing for miles', wave: 'triangle' },
  desert: { bg: '#e4633f', ink: '#1d0a04', hot: '#43103f', lead: ['tremolo baritone guitar', 'wooden flute', 'nylon-string guitar'], bed: ['bowed vibraphone', 'low analog synth'], air: 'dry heat and long reverb', wave: 'sine' },
  rockies: { bg: '#5a4fb0', ink: '#f7f3ff', hot: '#ffcf5a', lead: ['mandolin', 'solo violin', 'acoustic guitar'], bed: ['felt piano', 'bowed cymbals'], air: 'thin high air', wave: 'triangle' },
  california: { bg: '#f27a4b', ink: '#1c0b05', hot: '#5d1049', lead: ['clean electric guitar', 'Mellotron flute', 'marimba'], bed: ['electric piano', 'soft tape choir'], air: 'late gold light', wave: 'sine' },
  northwest: { bg: '#2c7a5f', ink: '#f1fff6', hot: '#ffd166', lead: ['cello', 'slow-swelling electric guitar', 'bass clarinet'], bed: ['felt piano', 'mossy tape loops'], air: 'wet cedar and fog', wave: 'triangle' },
  alaska: { bg: '#bfe2ee', ink: '#071d29', hot: '#a3173f', lead: ['glass harmonica', 'solo cello', 'bowed psaltery'], bed: ['frozen synth pad', 'low harmonium'], air: 'snow that swallows sound', wave: 'sine' },
  hawaii: { bg: '#e23f6b', ink: '#fff3f0', hot: '#ffe066', lead: ['slack-key guitar', 'lap steel guitar', 'soft ukulele'], bed: ['vibraphone', 'warm electric organ'], air: 'a porch near the ocean', wave: 'triangle' },
  islands: { bg: '#00a08a', ink: '#001f1b', hot: '#7a1230', lead: ['cuatro', 'soft steelpan', 'nylon-string guitar'], bed: ['marimba', 'electric piano'], air: 'evening on a balcony', wave: 'sine' },
};
const BY = { delta: 'MS AR AL', florida: 'FL', appalachia: 'WV KY TN', northeast: 'ME NH VT MA RI CT', atlantic: 'NY NJ PA DE MD DC VA NC SC GA', lakes: 'MN WI MI OH IL IN', plains: 'ND SD NE KS OK IA MO', desert: 'AZ NM NV', rockies: 'CO UT WY MT ID', california: 'CA', northwest: 'WA OR', alaska: 'AK', hawaii: 'HI', islands: 'PR VI GU AS MP', gulf: 'LA' };
export function region(state, lat, lon) {
  if (state === 'TX') return lon < -101 ? 'desert' : lat > 31.5 ? 'plains' : 'gulf';
  return Object.keys(BY).find((k) => BY[k].split(' ').includes(state)) || 'plains';
}
const KEYS = ['C minor', 'D minor', 'E minor', 'F minor', 'G minor', 'A minor', 'B minor', 'C major', 'D major', 'E-flat major', 'F major', 'G major', 'A major', 'B-flat major'];
export function voice(p) {
  const h = hash(p.id), reg = region(p.state, p.lat, p.lon), r = R[reg];
  return { region: reg, key: KEYS[h % KEYS.length], lead: r.lead[(h >>> 5) % r.lead.length], bed: r.bed[(h >>> 9) % r.bed.length], air: r.air, wave: r.wave };
}
export const colours = (reg) => R[reg];

const step = (v, t) => t.find((x) => v <= x[0])[1], I = Infinity;
export const tempo = (d) => Math.round(Math.min(108, Math.max(52, 58 + ((d.max + d.min) / 2 - 30) * 0.62)));
const deg = (n) => `${Math.round(n)}°F`;
export const inches = (n) => (n > 0 && n < 0.005 ? 'A trace' : `${n.toFixed(2)} in`);
// Rows of [reading, value, what it does to the music].
export function rows(d) {
  const o = [['High and low', `${deg(d.max)} / ${deg(d.min)}`, `${tempo(d)} BPM`]];
  o.push(['Swing across the day', `${Math.round(d.max - d.min)} degrees`, step(d.max - d.min, [[9, 'the melody stays within a few notes'], [19, 'the melody moves in gentle steps'], [29, 'the melody rises and falls widely'], [I, 'the melody leaps more than an octave']])]);
  if (d.dep !== null) o.push(['Against normal', Math.abs(d.dep) < 1 ? 'About normal' : `${Math.abs(d.dep).toFixed(0)} degrees ${d.dep > 0 ? 'warmer' : 'colder'}`, step(d.dep, [[-10, 'stark, bare harmony'], [-4, 'harmony a shade darker than usual'], [4, 'settled, familiar harmony'], [10, 'harmony a shade brighter than usual'], [I, 'unresolved chords, out of season']])]);
  if (d.snow) o.push(['Snow', `${d.snow} in`, 'everything muffled and close']);
  // Asking a model to leave drums out tends to bring them in, so a dry day asks for solo playing instead.
  if (d.rain !== null) o.push(['Rain and melted snow', inches(d.rain), step(d.rain, [[0, 'unaccompanied, two instruments alone'], [0.1, 'a few soft wooden ticks'], [0.5, 'light brushed patter'], [1.5, 'steady rolling brushes'], [I, 'deep rolling mallets, like distant thunder']])]);
  if (d.river) o.push([d.river.name, d.river.room > 0 ? `${d.river.room} ft below action stage` : 'At or above action stage', step(-d.river.room, [[-6, 'low notes long and still'], [-3, 'low notes slowly rising'], [0, 'low notes swelling near the surface'], [I, 'low notes covering everything']])]);
  return o;
}
export function style(p, v, d, first = true) {
  const parts = rows(d).map((r) => r[2]);
  return `Slow instrumental for ${v.lead} and ${v.bed}, ${v.key}, ${parts.join(', ')}. Sounds like ${v.air}. Patient and plain, one theme that keeps returning.${first ? '' : ' Continue seamlessly from the minute before.'}`.slice(0, 1000);
}
export const SIDE = 7; // days per side
// The arguments for Suno's create or extend call. `prev` is the town's latest song, or null.
export function suno(p, v, d, prev) {
  const first = !prev || prev.minute >= SIDE;
  const side = prev ? prev.side + (first ? 1 : 0) : 1, minute = first ? 1 : prev.minute + 1;
  const args = { idempotency_key: `town-record-${p.id}-${d.date}`, title: `${p.name}, ${p.state}: ${d.date}`, style: style(p, v, d, first), instrumental: true, duration: 60 };
  if (!first) Object.assign(args, { id: prev.clip_id, continue_at: Math.max(1, +(prev.seconds - 3).toFixed(1)) });
  return { side, minute, tool: first ? 'audio-create' : 'audio-extensions-create', args };
}
// What the browser needs to play its rough synth sketch of the day.
export function sketch(p, v, d) {
  return { seed: hash(p.id + d.date), theme: hash(p.id), bpm: tempo(d), key: v.key, wave: v.wave, span: Math.min(14, Math.max(3, Math.round((d.max - d.min) / 2.4))), dep: d.dep ?? 0, rain: d.rain ?? 0, snow: d.snow ? 1 : 0, room: d.river ? d.river.room : 8 };
}

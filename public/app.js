// Town search suggestions and the browser sketch of a day.
{
  const q = document.getElementById('q'), hits = document.getElementById('hits');
  let wait, turn = 0;
  q.addEventListener('input', () => {
    clearTimeout(wait);
    wait = setTimeout(async () => {
      const mine = ++turn, v = q.value.trim();
      const list = v.length < 2 ? [] : await fetch('/api/search?q=' + encodeURIComponent(v)).then((r) => r.json()).catch(() => []);
      if (mine !== turn || !Array.isArray(list)) return;
      hits.replaceChildren(...list.slice(0, 7).map((t) => { const li = document.createElement('li'), a = document.createElement('a'); a.href = '/' + t.id; a.textContent = `${t.name}, ${t.state}`; li.append(a); return li; }));
    }, 160);
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.find')) hits.replaceChildren(); });

  const play = document.getElementById('play');
  if (play) {
    const s = JSON.parse(play.dataset.sketch), label = play.textContent;
    let ctx, timer;
    const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const ROOT = { C: 48, D: 50, 'E-flat': 51, E: 52, F: 53, G: 55, A: 57, 'B-flat': 58, B: 59 };
    const stop = () => { clearTimeout(timer); ctx?.close(); ctx = null; play.textContent = label; document.body.classList.remove('on'); };
    play.addEventListener('click', () => {
      if (ctx) return stop();
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const [tonic, mode] = s.key.split(' '), root = ROOT[tonic], minor = mode === 'minor' || s.dep < -10;
      const scale = minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11], note = (d) => root + 12 * Math.floor(d / 7) + scale[((d % 7) + 7) % 7], hz = (m) => 440 * 2 ** ((m - 69) / 12);
      const beat = 60 / s.bpm, bars = 12, t0 = ctx.currentTime + 0.1, end = t0 + bars * 4 * beat;
      const out = ctx.createGain(); out.gain.value = 0.55; out.gain.setValueAtTime(0.55, end); out.gain.linearRampToValueAtTime(0, end + 2);
      const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = s.snow ? 700 : 3200;
      const echo = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain(); echo.delayTime.value = Math.min(0.9, beat * 0.75); fb.gain.value = 0.38; wet.gain.value = 0.35;
      tone.connect(out); tone.connect(echo); echo.connect(fb).connect(echo); echo.connect(wet).connect(out); out.connect(ctx.destination);
      const voice = (type, m, at, len, vol, slow = 0.02) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = hz(m); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + slow); g.gain.setTargetAtTime(0, at + len * 0.7, len * 0.22); o.connect(g).connect(tone); o.start(at); o.stop(at + len * 2 + 0.5); };
      // The town's theme never changes; the day's swing stretches it and the seed varies the repeats.
      const T = rng(s.theme), D = rng(s.seed), theme = Array.from({ length: 8 }, () => [T(), [1, 1, 1.5, 2][Math.floor(T() * 4)]]), chords = [0, 3, 5, T() < 0.5 ? 4 : 2];
      for (let b = 0; b < bars; b++) { const at = t0 + b * 4 * beat, c = chords[b % 4]; for (const d of [0, 2, Math.abs(s.dep) > 10 ? 3 : 4]) voice('sine', note(c + d), at, 4 * beat, 0.09, beat); const low = s.room <= 0 ? 0.34 : s.room < 3 ? 0.25 : s.room < 6 ? 0.18 : 0.12; voice('sine', note(c) - 12, at, 4 * beat, low, beat * 0.6); }
      let at = t0 + 4 * beat, i = 0;
      while (at < end - beat) { const [h, len] = theme[i % 8], late = i >= 8 && D() < 0.3, d = 7 + Math.round((h - 0.35) * s.span) + (late ? Math.round(D() * 2 - 1) : 0); if (!(i >= 8 && D() < 0.12)) voice(s.wave, note(d), at, len * beat, s.wave === 'sawtooth' ? 0.07 : 0.15, 0.03); at += len * beat; i++; }
      if (s.rain > 0) { const len = Math.floor(ctx.sampleRate * 0.04), buf = ctx.createBuffer(1, len, ctx.sampleRate), ch = buf.getChannelData(0); for (let k = 0; k < len; k++) ch[k] = (Math.random() * 2 - 1) * (1 - k / len) ** 3; const drops = Math.min(700, Math.round((8 + s.rain * 90) * (end - t0) / 20)); for (let k = 0; k < drops; k++) { const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = buf; n.playbackRate.value = 0.5 + D() * 1.2; g.gain.value = 0.03 + D() * 0.07; n.connect(g).connect(tone); n.start(t0 + D() * (end - t0)); } }
      play.textContent = 'Stop'; document.body.classList.add('on'); timer = setTimeout(stop, (end - t0 + 2.5) * 1000);
    });
  }
}

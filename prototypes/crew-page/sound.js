// All sound is made here, nothing is downloaded: water, night crickets, birds, market murmur, a soft oud, and one sound per action.
// It starts only from a tap (browsers require that) and the mute choice is remembered in this browser.
function band(A) { // builds the whole mix on an audio context, live or offline
  const out = A.createGain(), comp = A.createDynamicsCompressor(), rate = A.sampleRate; out.gain.value = 0; comp.threshold.value = -16; comp.ratio.value = 5; out.connect(comp).connect(A.destination);
  const gain = (v, to = out) => { const g = A.createGain(); g.gain.value = v; g.connect(to); return g; }, filt = (type, f, q, to) => { const b = A.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const hiss = A.createBuffer(1, rate * 4, rate), hd = hiss.getChannelData(0); let last = 0; for (let i = 0; i < hd.length; i++) { const w = Math.random() * 2 - 1; last = .97 * last + .03 * w; hd[i] = w * .35 + last * 2.4; }
  const loop = to => { const s = A.createBufferSource(); s.buffer = hiss; s.loop = true; s.connect(to); s.start(0, Math.random() * 3); }, wobble = (param, f, amt) => { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = f; g.gain.value = amt; o.connect(g).connect(param); o.start(); };
  const water = gain(.05), crowd = gain(0), night = gain(0), engine = gain(0), wind = gain(.05), hall = gain(.5), echo = A.createDelay(1), back = A.createGain(); echo.delayTime.value = .27; back.gain.value = .34; hall.connect(echo); echo.connect(back).connect(echo); echo.connect(gain(.35));
  { const f = filt('bandpass', 620, .7, water); wobble(f.frequency, .23, 240); loop(f); const g = filt('bandpass', 1900, 1.6, gain(.35, water)); wobble(g.frequency, .61, 700); loop(g); loop(filt('lowpass', 260, .4, wind)); }
  for (const [f, r] of [[420, 1.7], [760, 2.3], [1250, 3.1]]) { const v = gain(.5, crowd); wobble(v.gain, r, .3); wobble(v.gain, r * .37, .22); loop(filt('bandpass', f, 3.5, v)); }
  for (const [f, r] of [[4150, 17], [4620, 21]]) { const o = A.createOscillator(), v = gain(0, night), s = A.createOscillator(), sg = A.createGain(); o.frequency.value = f; s.type = 'square'; s.frequency.value = r; sg.gain.value = .5; s.connect(sg).connect(v.gain); o.connect(v); wobble(night.gain, .4, .004); o.start(); s.start(); }
  { const o = A.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 46; wobble(o.frequency, 9, 3); o.connect(filt('lowpass', 210, 1, engine)); o.start(); }
  // plucked string, worked out once per note
  const strings = {}, string = f => strings[f] ??= (() => { const n = Math.round(rate / f), b = A.createBuffer(1, rate * 2.2 | 0, rate), d = b.getChannelData(0); let p = 0; for (let i = 0; i < d.length; i++) { if (i < n) { p = .55 * p + .45 * (Math.random() * 2 - 1); d[i] = p; } else d[i] = (d[i - n] + d[i - n + 1 < i ? i - n + 1 : i - n]) * .4975; } let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] *= .8 / m * Math.min(1, (d.length - i) / 4000); return b; })();
  const pluck = (f, t, v) => { const s = A.createBufferSource(), g = gain(v, out); g.connect(hall); s.buffer = string(f); s.connect(g); s.start(t); };
  const tone = (f, t, len, v, type = 'sine', to = out, slide) => { const o = A.createOscillator(), g = gain(0, to); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0004, t + len); o.connect(g); o.start(t); o.stop(t + len + .05); };
  const rush = (f, q, t, len, v, type = 'bandpass') => { const s = A.createBufferSource(), g = gain(0); s.buffer = hiss; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0004, t + len); s.connect(filt(type, f, q, g)); s.start(t, Math.random() * 2, len + .05); };
  const D = 146.83, HIJAZ = [0, 1, 4, 5, 7, 8, 10, 12].map(n => +(D * 2 ** (n / 12)).toFixed(2)), TUNES = [[0, 1, 2, 3, 2, 1, 0], [4, 3, 2, 3, 4], [4, 5, 4, 3, 2, 1, 0], [2, 3, 4, 7, 6, 5, 4], [0, 4, 3, 2, 1, 0]], BEATS = [.42, .28, .28, .56, .28, .28, .84]; let n = 0;
  const HITS = {
    step: t => { rush(260 + Math.random() * 120, 1.2, t, .07, .34, 'lowpass'); rush(2600, .8, t + .012, .04, .03); },
    pick: t => { rush(900, 1, t, .1, .12); tone(190, t + .35, .12, .1, 'triangle'); }, put: t => { tone(120, t + .3, .2, .34, 'sine', out, 58); rush(700, .8, t + .3, .12, .22); },
    net: t => { for (const d of [.4, 1.6, 2.8]) { rush(1100, .7, t + d, .55, .2); rush(420, .8, t + d + .05, .3, .2); } }, note: t => { for (let i = 0; i < 6; i++) tone(1500 + (i % 3) * 120, t + .3 + i * .17, .035, .035, 'square'); },
    call: t => { for (const r of [0, .55]) for (let i = 0; i < 8; i++) tone(i % 2 ? 1180 : 940, t + r + i * .045, .05, .07, 'triangle'); }, think: () => {},
    meow: t => { tone(520, t, .16, .12, 'triangle', hall, 880); tone(860, t + .15, .34, .12, 'triangle', hall, 430); }, horn: t => { for (const d of [0, .26]) { tone(392, t + d, .18, .1, 'sawtooth'); tone(494, t + d, .18, .08, 'sawtooth'); } }, ball: t => tone(1050, t, .05, .1, 'triangle'), click: t => tone(1400, t, .03, .05, 'square'), splash: t => rush(1000, .7, t, .4, .22),
    ok: t => { tone(659, t, .5, .09, 'sine', hall); tone(988, t + .12, .7, .09, 'sine', hall); }, bad: t => { tone(233, t, .35, .13, 'triangle', hall); tone(185, t + .2, .6, .13, 'triangle', hall); }, next: t => rush(1500, .6, t, .3, .05),
  };
  const to = (p, v, k = .7) => p.setTargetAtTime(v, A.currentTime, k);
  return { out, hit: (k, t = A.currentTime + .01) => HITS[k]?.(t),
    air(m, w, c, drive) { to(water.gain, .05 + .2 * w); to(crowd.gain, .16 * c * c); to(night.gain, .012 * Math.max(0, 1 - m) + .006 * Math.max(0, m - 2.4)); to(engine.gain, drive ? .14 : 0, .3); },
    tune(t) { const a = TUNES[n++ % TUNES.length]; a.forEach((k, i) => { pluck(HIJAZ[k], t, .15 + .05 * (i === 0)); if (i === 0) pluck(HIJAZ[0] / 2, t, .13); t += BEATS[i % 7]; }); return t; },
    bird(t) { const f = 2300 + Math.random() * 1300; for (let i = 0; i < 2 + Math.random() * 4; i++) tone(f * (1 + .1 * Math.random()), t + i * .13, .09, .022, 'sine', hall, f * 1.35); } };
}
{
  let A = null, B = null, on = false, next = 0, nextBird = 0, mood = 1, saved = true; try { saved = localStorage.getItem('crew-sound') !== 'off'; } catch {}
  const btn = $('sound'), paint = () => { btn.textContent = on ? 'اكتم الصوت' : 'شغّل الصوت'; btn.setAttribute('aria-pressed', on); };
  const set = v => { if (v && !A) { const X = window.AudioContext || window.webkitAudioContext; if (!X) { btn.hidden = true; return; } A = new X(); B = band(A); next = A.currentTime + 1.2; } on = v; if (A) { if (v) A.resume(); B.out.gain.cancelScheduledValues(A.currentTime); B.out.gain.setTargetAtTime(v ? .85 : 0, A.currentTime, .25); } paint(); };
  btn.onclick = () => { set(!on); try { localStorage.setItem('crew-sound', on ? 'on' : 'off'); } catch {} };
  window.sfx = { start() { if (saved && !on) set(true); }, hit(k, ringing) { if (on && !(k === 'call' && ringing === undefined)) B.hit(k); }, air(m, w, c, d) { mood = m; if (on) B.air(m, w, c, d); } };
  setInterval(() => { if (!on || document.hidden) return; const t = A.currentTime; if (t > next - .5) next = B.tune(Math.max(t + .05, next)) + 3.5 + Math.random() * 3; if (mood > .6 && mood < 2.6 && t > nextBird) { B.bird(t + .05); nextBird = t + 1.5 + Math.random() * 4; } }, 250);
  document.addEventListener('visibilitychange', () => { if (A && on) document.hidden ? A.suspend() : A.resume(); }); paint();
}

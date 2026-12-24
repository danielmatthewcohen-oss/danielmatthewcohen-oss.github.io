'use strict';
/* The music. Every note is worked out while you play, so nothing is downloaded and no two evenings sound the same.
   A style writes one bar at a time, a moment before it is heard: chords, bass, drums, and a tune made of a short idea that comes back. */
const TUNES = { // what the menu offers
  day: ['Through the day', 'Piano at breakfast, jazz after dark'], bossa: ['Elevator bossa', 'The classic, going up'], lofi: ['Lo-fi', 'Dusty beats and warm keys'],
  jazz: ['Jazz trio', 'Walking bass and a lazy piano'], piano: ['Quiet piano', 'Slow, and a little wistful'], synth: ['Night drive', 'Neon synths, steady pulse'],
  chip: ['Arcade', 'Bleeps from an old computer'], soft: ['Soft chords', 'Hardly there at all'],
};
const tuneAt = h => h < 5 || h >= 22 ? 'lofi' : h < 11 ? 'piano' : h < 17 ? 'bossa' : 'jazz'; // for "Through the day"
function makeMusic(ac, out) {
  const hz = m => 440 * 2 ** ((m - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a), any = L => L[Math.floor(Math.random() * L.length)], maybe = p => Math.random() < p;
  const K = { M: [0, 4, 7], m: [0, 3, 7], M7: [0, 4, 7, 11], M9: [0, 4, 7, 11, 14], m7: [0, 3, 7, 10], m9: [0, 3, 7, 10, 14], m6: [0, 3, 7, 9], 6: [0, 4, 7, 9], 7: [0, 4, 7, 10], 9: [0, 4, 7, 10, 14], 13: [0, 4, 10, 14, 21] }, SCALE = [0, 2, 4, 5, 7, 9, 11];
  const send = ac.createGain(); { const n = Math.floor(ac.sampleRate * 1.7), b = ac.createBuffer(2, n, ac.sampleRate), c = ac.createConvolver(); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.4; } c.buffer = b; send.connect(c).connect(out); } // a small hall
  const noise = ac.createBuffer(1, ac.sampleRate * 2.2, ac.sampleRate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  let bus = null, now = '', next = 0, S = null;

  // ---------- instruments ----------
  function play(m, t, len, v, o) { // o: osc [[type, times the pitch, level, detune]], a attack, r release for held notes, cut and to: filter, pan
    const g = ac.createGain(), a = o.a || .006, end = t + len + (o.r || 0); let last = g; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a);
    if (o.r) { g.gain.setValueAtTime(v, Math.max(t + a, t + len)); g.gain.linearRampToValueAtTime(0, end); } else g.gain.exponentialRampToValueAtTime(.0001, end);
    if (o.cut) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = o.q || .6; f.frequency.setValueAtTime(o.cut, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + (o.ft || len)); last.connect(f); last = f; }
    if (o.pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = o.pan; last.connect(p); last = p; } last.connect(bus);
    for (const [type, mul, lev, det] of o.osc) {
      const s = ac.createOscillator(), l = ac.createGain(); s.type = type; s.frequency.value = hz(m) * mul; s.detune.value = (det || 0) + (o.bend || 0); l.gain.value = lev; s.connect(l).connect(g); s.start(t); s.stop(end + .05);
      if (o.vib) { const w = ac.createOscillator(), d = ac.createGain(); w.frequency.value = 5.2; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(o.vib, t + Math.min(len, .5)); w.connect(d).connect(s.detune); w.start(t); w.stop(end + .05); }
    }
  }
  function hush(t, len, v, type, f, q = .7) { // anything made of noise: brushes, hats, snares
    const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b).connect(g).connect(bus); s.start(t, Math.random() * 2, len + .05);
  }
  const KEYS = { osc: [['triangle', 1, .8], ['sine', 2, .22], ['sine', 3, .07], ['sine', .5, .12]], a: .004 }, EP = { osc: [['sine', 1, .9], ['sine', 2, .1, 4], ['triangle', 1, .16, -5]], a: .008, cut: 1500 }, NYLON = { osc: [['triangle', 1, 1], ['sine', 2, .25]], a: .004, cut: 2200, to: 500 }, VIBES = { osc: [['sine', 1, 1], ['sine', 4, .1]], a: .005 }, FLUTE = { osc: [['sine', 1, 1], ['triangle', 2, .08]], a: .05, r: .09, vib: 9 };
  const keys = (m, t, len, v, pan) => play(m, t, len * 1.3 + .5, v, { ...KEYS, cut: 900 + v * 9000, to: 500, pan });
  const deep = (m, t, len, v) => play(m, t, len, v * .5, { osc: [['triangle', 1, 1], ['sine', 1, .3], ['sine', 2, .45]], a: .012, cut: 900, to: 260 }); // with enough overtones for a tablet's small speakers
  const kick = (t, v) => { const s = ac.createOscillator(), g = ac.createGain(); s.frequency.setValueAtTime(125, t); s.frequency.exponentialRampToValueAtTime(44, t + .11); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + .24); s.connect(g).connect(bus); s.start(t); s.stop(t + .3); };
  const snare = (t, v) => { hush(t, .17, v * 2.4, 'bandpass', 1900); play(54, t, .09, v * .5, { osc: [['triangle', 1, 1]] }); }, hat = (t, v, len = .045) => hush(t, len, v * 5, 'highpass', 7200), rim = (t, v) => play(93, t, .035, v, { osc: [['triangle', 1, 1], ['square', 1.5, .2]] });

  // ---------- harmony and tune ----------
  const voicing = (root, kind, lo) => [...new Set(K[kind].slice(kind === 'M' || kind === 'm' ? 0 : 1).map(i => { let m = root + i; while (m < lo) m += 12; while (m >= lo + 12) m -= 12; return m; }))].sort((a, b) => a - b); // close together, and near the last one; the bass has the root
  const low = (m, lo) => { while (m < lo) m += 12; while (m >= lo + 12) m -= 12; return m; };
  function idea(busy) { // two bars of rhythm and direction, to be repeated and bent: [eighth, length, step]
    const L = []; let p = any([0, 1, 2, 3]); while (p < 13) { const n = any(busy > .6 ? [1, 1, 1, 2, 2, 3] : busy > .35 ? [1, 2, 2, 3, 4] : [2, 3, 4, 4, 6]); L.push([p, n, any([-2, -1, -1, 1, 1, 2, 0, 3, -3])]); p += n; if (maybe(.3 - busy * .2)) p += any([1, 2]); } return L;
  }
  function tune(b, C, lo, hi, say) { // the notes of this bar: say(eighth, midi, length in eighths)
    const s = b % 8, from = (s % 2) * 8, I = s >= 4 && s < 6 ? S.b : S.a; if (from === 0 && (s === 0 || s === 4)) S.p = Math.round(rnd(3, 9)); if (S.rest && s >= 6) return;
    const tones = K[C[1]].map(i => (S.key + C[0] + i) % 12);
    for (const [p, n, d] of I) {
      if (p < from || p >= from + 8) continue; S.p += d + (s === 2 || s === 3 ? any([0, 0, 1]) : 0); let m = lo + SCALE[((S.p % 7) + 7) % 7] + 12 * Math.floor(S.p / 7) + S.key % 12; while (m > hi) { m -= 12; S.p -= 7; } while (m < lo) { m += 12; S.p += 7; }
      if (n > 1 || p % 4 === 0) for (const k of [0, -1, 1, -2, 2]) if (tones.includes((((m + k) % 12) + 12) % 12)) { m += k; break; } say(p - from, m, n); // long notes and strong beats belong to the chord
    }
  }
  const P = { // chord sequences, eight bars each: [steps above the key, kind]
    bossa: [[[0, 'M9'], [0, 'M9'], [2, '9'], [2, '9'], [2, 'm9'], [7, '13'], [0, 'M9'], [7, '13']], [[0, 'M9'], [9, 'm9'], [2, 'm9'], [7, '13'], [4, 'm7'], [9, '9'], [2, 'm9'], [7, '9']], [[5, 'M9'], [5, 'm6'], [4, 'm7'], [9, '9'], [2, 'm9'], [7, '13'], [0, 'M9'], [0, '6']]],
    lofi: [[[2, 'm9'], [7, '13'], [0, 'M9'], [9, 'm9'], [2, 'm9'], [7, '13'], [0, 'M9'], [0, 'M9']], [[5, 'M9'], [4, 'm7'], [2, 'm9'], [0, 'M9'], [5, 'M9'], [4, 'm7'], [9, 'm9'], [9, 'm9']], [[0, 'M9'], [4, '7'], [9, 'm9'], [7, 'm7'], [5, 'M9'], [5, 'm6'], [0, 'M9'], [7, '13']]],
    jazz: [[[2, 'm9'], [7, '13'], [0, 'M9'], [9, '7'], [2, 'm9'], [7, '13'], [4, 'm7'], [9, '9']], [[0, '13'], [5, '9'], [0, '13'], [0, '9'], [5, '9'], [5, '9'], [2, 'm9'], [7, '13']], [[0, 'M9'], [9, 'm9'], [2, 'm9'], [7, '13'], [5, 'M9'], [5, 'm6'], [4, 'm7'], [9, '7']]],
    piano: [[[0, 'M9'], [7, '6'], [9, 'm9'], [5, 'M9'], [0, 'M9'], [4, 'm7'], [5, 'M9'], [7, '6']], [[5, 'M9'], [0, 'M7'], [2, 'm9'], [9, 'm9'], [5, 'M9'], [0, 'M7'], [7, '6'], [7, '6']], [[9, 'm9'], [5, 'M9'], [0, 'M9'], [7, '6'], [9, 'm9'], [5, 'M9'], [2, 'm9'], [5, 'm6']]],
    synth: [[[9, 'm7'], [9, 'm7'], [5, 'M7'], [5, 'M7'], [0, 'M7'], [0, 'M7'], [7, '6'], [7, '6']], [[9, 'm9'], [5, 'M7'], [0, 'M9'], [7, '6'], [9, 'm9'], [5, 'M7'], [2, 'm7'], [4, 'm7']]],
    chip: [[[0, 'M'], [7, 'M'], [9, 'm'], [5, 'M'], [0, 'M'], [7, 'M'], [5, 'M'], [7, 'M']], [[0, 'M'], [9, 'm'], [5, 'M'], [7, 'M'], [0, 'M'], [9, 'm'], [2, 'm'], [7, 'M']], [[5, 'M'], [7, 'M'], [4, 'm'], [9, 'm'], [5, 'M'], [7, 'M'], [0, 'M'], [0, 'M']]],
  };
  const at8 = (t, e, bt, sw) => t + Math.floor(e / 2) * bt + (e % 2 ? bt * sw : 0) + rnd(-.004, .006); // where an eighth falls; sw .5 is straight, .66 swings
  const STYLE = { // bpm, loudness, how busy the tune is, and what happens in one bar. b: bar, t: when it starts, bt: a beat, C: chord, N: the next one
    bossa: { bpm: 126, vol: 2.5, wet: .22, busy: .4, bar(b, t, bt, C, N, R) {
      const V = voicing(R, C[1], 57), hits = b % 2 ? [2, 5] : [0, 3, 6]; for (const e of hits) V.forEach((m, i) => play(m, at8(t, e, bt, .5) + i * .007, e === 0 ? bt * 1.4 : bt * .9, .085, { ...NYLON, pan: -.25 }));
      const r = low(R, 36), f = low(R + 7, 33); deep(r, t, bt * 1.4, .34); deep(r, at8(t, 3, bt, .5), bt * .45, .2); deep(f, t + bt * 2, bt * 1.4, .3); if (maybe(.6)) deep(f, at8(t, 7, bt, .5), bt * .45, .18);
      for (let e = 0; e < 8; e++) hat(at8(t, e, bt, .5), e % 2 ? .008 : .014, .05); for (const e of hits) rim(at8(t, e, bt, .5), .03); if (b % 2 === 0) kick(t, .2); kick(t + bt * 2, .15);
      if (S.n % 3) tune(b, C, 72, 88, (e, m, n) => play(m, at8(t, e, bt, .5), n * bt * .46, .075, { ...(S.n % 2 ? VIBES : FLUTE), ...(S.n % 2 ? {} : { r: .1 }), pan: .2 })); } },
    lofi: { bpm: 74, vol: 2.3, wet: .2, busy: .3, bar(b, t, bt, C, N, R) {
      const V = voicing(R, C[1], 55), bend = rnd(-9, 9); V.forEach((m, i) => play(m, t + i * .018, bt * 2.6, .09, { ...EP, bend })); if (b % 2) V.forEach((m, i) => play(m, at8(t, 5, bt, .6) + i * .012, bt * 1.2, .06, { ...EP, bend }));
      const r = low(R, 34); deep(r, t, bt * 1.6, .34); deep(maybe(.5) ? r : low(R + 7, 34), at8(t, 5, bt, .6), bt * 1.1, .24); kick(t, .42); kick(at8(t, 5, bt, .6), .3); if (maybe(.3)) kick(at8(t, 3, bt, .6), .18); snare(t + bt, .085); snare(t + bt * 3, .095);
      for (let e = 0; e < 8; e++) if (maybe(.9)) hat(at8(t, e, bt, .6), e % 2 ? .012 : .02); for (let i = 0; i < 5; i++) hush(t + rnd(0, bt * 4), .008, rnd(.02, .07), 'highpass', 3000); // a scratched record
      if (S.n % 2) tune(b, C, 67, 84, (e, m, n) => play(m, at8(t, e, bt, .6), n * bt * .7 + .3, .075, { ...EP, bend, pan: .18 })); } },
    jazz: { bpm: 128, vol: 2.3, wet: .18, busy: .7, bar(b, t, bt, C, N, R) {
      const T = K[C[1]], r = low(R, 34), to = low(S.key + N[0], 34); [r, low(R + T[1], r - 3), low(R + T[2], r), to + (maybe(.5) ? 1 : -1)].forEach((m, i) => deep(m, t + i * bt + rnd(0, .008), bt * .95, .34)); if (maybe(.2)) deep(r, at8(t, 3, bt, .66), bt * .3, .16);
      for (const [e, v] of [[0, .013], [2, .017], [3, .009], [4, .013], [6, .017], [7, .009]]) hat(at8(t, e, bt, .66), v, .16); hat(t + bt, .016, .03); hat(t + bt * 3, .016, .03); if (maybe(.25)) snare(at8(t, any([3, 5, 7]), bt, .66), .02); kick(t, .1);
      const V = voicing(R, C[1], 56); for (const e of any([[0, 3], [1, 4], [3], [2, 7], [3, 6], [0]])) V.forEach(m => keys(m, at8(t, e, bt, .66), bt * .35, .045, -.2));
      if (S.n % 4 !== 3) tune(b, C, 70, 87, (e, m, n) => { const w = at8(t, e, bt, .66); keys(m, w, n * bt * .42, .1, .12); if (n > 2 && maybe(.3)) keys(m - 1, w - .05, .05, .04, .12); }); } },
    piano: { bpm: 63, vol: 5, wet: .42, busy: .25, bar(b, t, bt, C, N, R) {
      const r = low(R, 38), T = K[C[1]], L = [r, r + 7, r + 12, r + 12 + T[1], r + 19, r + 12 + T[1], r + 12, r + 7]; L.forEach((m, e) => { if (e === 0 || maybe(.88)) keys(m, at8(t, e, bt, .5) + rnd(0, .012), e ? bt * 1.6 : bt * 3, e ? .05 : .085, -.18); });
      tune(b, C, 69, 86, (e, m, n) => { const w = at8(t, e, bt, .5) + rnd(0, .02); keys(m, w, n * bt * .8 + .6, .1, .14); if (n > 3) keys(m - (maybe(.5) ? 12 : 5), w + .01, n * bt * .7, .04, .14); }); } },
    synth: { bpm: 94, vol: 2.2, wet: .25, busy: .3, bar(b, t, bt, C, N, R) {
      if (b % 2 === 0 || C !== S.C) voicing(R, C[1], 55).forEach((m, i) => play(m, t, bt * 3.8, .03, { osc: [['sawtooth', 1, .6, -9], ['sawtooth', 1, .6, 9]], a: .5, r: .6, cut: 500, to: 1500, ft: bt * 3, pan: (i - 1.5) * .3 })); else voicing(R, C[1], 55).forEach((m, i) => play(m, t, bt * 3.8, .03, { osc: [['sawtooth', 1, .6, -9], ['sawtooth', 1, .6, 9]], a: .3, r: .6, cut: 1500, to: 500, ft: bt * 3, pan: (i - 1.5) * .3 })); S.C = C;
      const r = low(R, 33); for (let e = 0; e < 8; e++) play(e === 7 ? r + 12 : r, t + e * bt / 2, bt * .42, .15, { osc: [['sawtooth', 1, .7], ['sine', 1, .7]], cut: 700, to: 140 });
      const A = K[C[1]].slice(0, 4), up = [0, 1, 2, 3, 2, 1, 2, 3]; for (let i = 0; i < 16; i++) if (i % 4 !== 3 || maybe(.6)) { const k = up[i % 8] % A.length; play(low(R, 60) + A[k] + (i >= 8 ? 12 : 0), t + i * bt / 4, .16, .024, { osc: [['square', 1, 1]], cut: 1800, to: 700, pan: i % 2 ? .45 : -.45 }); }
      for (let i = 0; i < 4; i++) { i % 2 ? snare(t + i * bt, .1) : kick(t + i * bt, .42); hat(t + (i + .5) * bt, .016); } if (S.n % 2) tune(b, C, 72, 88, (e, m, n) => play(m, t + e * bt / 2, n * bt * .46, .04, { osc: [['sawtooth', 1, .7, -5], ['sawtooth', 1, .7, 6]], a: .03, r: .15, cut: 2600, vib: 8 })); } },
    chip: { bpm: 138, vol: 1.9, wet: .06, busy: .65, bar(b, t, bt, C, N, R) {
      const r = low(R, 40), T = K[C[1]]; for (let e = 0; e < 8; e++) play(e % 2 ? r + 12 : r, t + e * bt / 2, bt * .4, .2, { osc: [['triangle', 1, 1]] }); for (let i = 0; i < 16; i++) play(low(R, 60) + T[i % 3], t + i * bt / 4, bt * .2, .022, { osc: [['square', 1, 1]], pan: -.3 });
      for (let i = 0; i < 4; i++) { i % 2 ? hush(t + i * bt, .09, .1, 'highpass', 2500) : kick(t + i * bt, .28); hat(t + (i + .5) * bt, .014, .03); }
      tune(b, C, 72, 90, (e, m, n) => play(m, t + e * bt / 2, n * bt * .44, .05, { osc: [['square', 1, 1]], a: .004, r: .03, cut: 5000, pan: .15, vib: n > 2 ? 14 : 0 })); } },
  };
  const CH = [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17], [2, 5, 9, 12], [4, 7, 11, 14]], GO = [[1, 2, 4], [2, 4, 5], [0, 3], [0, 1], [3, 5], [1, 2]]; // soft chords that wander around one key
  function softBar(t) {
    const len = 7.5, c = CH[S.c || 0]; S.c = any(GO[S.c || 0]); c.forEach((n, i) => play(50 + n, t, len - 1.2, .17, { osc: [[i % 2 ? 'triangle' : 'sine', 1, 1, (i - 1.5) * 4]], a: 2.4, r: 2.2, cut: 950 }));
    for (let i = 0; i < 4; i++) if (maybe(.62)) play(62 + any(c), t + 1 + i * 1.5 + rnd(0, .3), 1.8, .085, { osc: [['sine', 1, 1]] }); return len - .6;
  }

  // ---------- putting it together ----------
  function change(k, t) { // the old tune fades, the new one starts right after
    if (bus) { const old = bus; old.gain.cancelScheduledValues(t); old.gain.setTargetAtTime(0, t, .22); setTimeout(() => old.disconnect(), 4000); } now = k; bus = null; S = null; if (!k) return;
    const st = STYLE[k]; bus = ac.createGain(); bus.gain.value = st ? st.vol : .6; const w = ac.createGain(); w.gain.value = st ? st.wet : .25; bus.connect(out); bus.connect(w).connect(send); next = t + .35; S = { key: any([0, 2, 3, 5, 7, 8, 10]), bar: 0, n: 0 };
  }
  function bar() { // writes one bar and says how long it is
    const st = STYLE[now]; if (!st) return softBar(next); const b = S.bar % 8, bt = 60 / st.bpm; if (b === 0) { S.n = S.bar / 8 + 1; S.prog = any(P[now].filter(p => p !== S.prog || P[now].length < 2)); S.a = idea(st.busy); S.b = idea(st.busy); S.rest = maybe(.4); if (S.bar && S.bar % 32 === 0) S.key = (S.key + any([2, 5, 7, 10])) % 12; }
    const C = S.prog[b], N = S.prog[(b + 1) % 8]; st.bar(b, next, bt, C, N, S.key + C[0]); S.bar++; return bt * 4;
  }
  return { get now() { return now; }, play(k, ahead = .7) { const t = ac.currentTime; if (k !== now) change(k, t); if (!k) return; if (next < t - .1) next = t + .1; while (next < t + ahead) next += bar(); } };
}

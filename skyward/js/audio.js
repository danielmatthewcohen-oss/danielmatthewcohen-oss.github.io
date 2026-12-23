'use strict';
/* All sound is made live with Web Audio: no recordings. */
const Sound = (() => {
  let ac = null, out, fx, amb, mus, noise, city, rain, birds = 0, chordAt = 0, chord = 0;
  const on = { fx: true, amb: true, mus: true }, lastAt = {};
  function start() { // browsers only allow sound after a tap
    if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { ac = new AC(); } catch (e) { return; }
    out = ac.createDynamicsCompressor(); out.connect(ac.destination);
    const bus = v => { const g = ac.createGain(); g.gain.value = v; g.connect(out); return g; };
    fx = bus(on.fx ? .55 : 0); amb = bus(on.amb ? .5 : 0); mus = bus(on.mus ? .2 : 0);
    const n = ac.sampleRate * 3, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; last = (last + .03 * w) / 1.03; d[i] = last * 2.4 + w * .06; } noise = b;
    const loop = (type, f, q) => { const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(amb); s.start(0, Math.random() * 2); return g; };
    city = loop('lowpass', 340, .4); rain = loop('highpass', 1400, .3);
  }
  function tone(f, t, len, v, type = 'sine', dest = fx, slide = 0) {
    const o = ac.createOscillator(), g = ac.createGain(), at = ac.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, at); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), at + len);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + Math.min(.012, len * .2)); g.gain.exponentialRampToValueAtTime(.0001, at + len); o.connect(g).connect(dest); o.start(at); o.stop(at + len + .05);
  }
  function hit(f, t, len, v, type = 'lowpass') {
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(), at = ac.currentTime + t; s.buffer = noise; fl.type = type; fl.frequency.value = f;
    g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(.0001, at + len); s.connect(fl).connect(g).connect(fx); s.start(at, Math.random() * 2, len + .05);
  }
  const FX = {
    tap: () => tone(620, 0, .05, .12, 'triangle'),
    build: () => { hit(260, 0, .22, 1.1); tone(130, 0, .16, .45, 'sine', fx, .6); tone(784, .06, .16, .09, 'triangle'); },
    coin: () => { tone(1318, 0, .1, .1, 'triangle'); tone(1760, .07, .22, .1, 'triangle'); },
    bad: () => { tone(196, 0, .13, .2, 'triangle'); tone(155, .1, .18, .2, 'triangle'); },
    crash: () => { hit(700, 0, .4, 1.2); hit(180, .03, .5, 1.4); },
    undo: () => { tone(520, 0, .08, .13, 'triangle'); tone(390, .07, .12, .13, 'triangle'); },
    alarm: () => { for (let i = 0; i < 3; i++) { tone(880, i * .34, .16, .16, 'square'); tone(660, i * .34 + .17, .16, .16, 'square'); } },
    ring: () => { tone(1047, 0, .5, .13, 'triangle'); tone(1319, .16, .7, .13, 'triangle'); },
    rumble: () => { hit(90, 0, 2.6, 3.2); hit(160, .15, 1.9, 1.8); tone(44, 0, 2.2, .5, 'sine', fx, .7); hit(900, .5, .5, .25); },
    thunder: () => { hit(2600, .05, .18, .7, 'highpass'); hit(240, .12, 1.8, 2.4); hit(110, .4, 2.4, 2.2); },
    down: () => { tone(330, 0, 1.1, .2, 'sawtooth', fx, .12); hit(300, 0, .3, .6); },
    splash: () => { hit(1500, 0, .7, .8, 'highpass'); hit(500, .1, .9, .9); },
    ooh: () => [392, 494, 587, 784].forEach((f, i) => tone(f, i * .07, .6, .12, 'triangle')),
    star: () => [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, i * .11, .7, .17, 'triangle'); tone(f * 2, i * .11, .4, .05); }),
    shutter: () => { hit(3200, 0, .04, .8, 'highpass'); hit(2200, .08, .05, .7, 'highpass'); },
  };
  function play(name) { if (!ac || !on.fx || ac.state !== 'running') return; const now = ac.currentTime; if (now - (lastAt[name] || -1) < .07) return; lastAt[name] = now; FX[name](); }
  // slow, soft chords that wander around one key
  const CH = [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17], [2, 5, 9, 12], [4, 7, 11, 14]], NEXT = [[1, 2, 4], [2, 4, 5], [0, 3], [0, 1], [3, 5], [1, 2]];
  function music(night) {
    const t = ac.currentTime; if (t < chordAt - .4) return;
    const at = Math.max(0, chordAt - t), len = 7.5, c = CH[chord], base = night ? 130.8 : 146.8; chordAt = Math.max(t, chordAt) + len - .6; chord = NEXT[chord][Math.floor(Math.random() * NEXT[chord].length)];
    c.forEach((n, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), fl = ac.createBiquadFilter(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = base * Math.pow(2, n / 12); o.detune.value = (i - 1.5) * 4; fl.type = 'lowpass'; fl.frequency.value = night ? 700 : 1100;
      g.gain.setValueAtTime(0, t + at); g.gain.linearRampToValueAtTime(.17, t + at + 2.4); g.gain.linearRampToValueAtTime(.0001, t + at + len + .8); o.connect(fl).connect(g).connect(mus); o.start(t + at); o.stop(t + at + len + 1);
    });
    for (let i = 0; i < 4; i++) if (Math.random() < .62) tone(base * 2 * Math.pow(2, c[Math.floor(Math.random() * 4)] / 12), at + 1 + i * 1.5 + Math.random() * .3, 1.8, .085, 'sine', mus);
  }
  function update(env, zoom) { // called a few times a second
    if (!ac || ac.state !== 'running') return;
    const t = ac.currentTime, near = Math.max(.25, Math.min(1, zoom / 22)); city.gain.setTargetAtTime((.10 + .22 * (1 - env.night)) * near, t, 1); rain.gain.setTargetAtTime(env.rain * (env.snowing ? .02 : .30), t, 1);
    if (on.amb && env.night < .3 && env.rain < .2 && env.season !== 3 && t > birds) { birds = t + 3 + Math.random() * 9; const f = 2300 + Math.random() * 1500; for (let i = 0; i < 2 + Math.random() * 3; i++) tone(f * (1 + Math.random() * .15), i * .13, .09, .022, 'sine', amb, 1.25); }
    if (on.amb && env.night > .7 && env.season === 1 && t > birds) { birds = t + .9 + Math.random() * .8; for (let i = 0; i < 3; i++) tone(4300, i * .05, .035, .008, 'sine', amb); }
    if (on.mus) music(env.night > .5);
  }
  function set(k, v) { on[k] = v; if (!ac) return; const g = { fx: [fx, .55], amb: [amb, .5], mus: [mus, .2] }[k]; g[0].gain.setTargetAtTime(v ? g[1] : 0, ac.currentTime, .1); }
  function sleep(z) { if (ac) (z ? ac.suspend() : ac.resume()).catch(() => {}); }
  return { start, play, update, set, sleep, on };
})();

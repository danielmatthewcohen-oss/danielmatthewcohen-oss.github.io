// Four short sounds, made here in code: a stamp (you gave your word), a cracking seal, a thud (a unit is beaten), a tear.
// They can be switched off in the menu; that is remembered on this device. Without sound support nothing happens.
(function () {
'use strict';
let ctx = null, noise = null; // the browser's sound machine, and one second of hiss that all four are cut from

// Browsers allow sound only after the first tap or key, so the machine is started there
function wake() {
  if (!on()) return;
  try {
    ctx = ctx || new (self.AudioContext || self.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    if (noise) return;
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { ctx = null; }
}
const on = () => Store.prefs.sound !== false;

// Loudness from "loud" down to nothing in "long" seconds, beginning at "at"
function fader(at, loud, long) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(loud, at);
  g.gain.exponentialRampToValueAtTime(.0001, at + long);
  g.connect(ctx.destination);
  return g;
}
// A deep note that falls from one pitch to another: something heavy
function knock(at, from, to, loud, long) {
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(to, at + long);
  o.connect(fader(at, loud, long));
  o.start(at); o.stop(at + long);
}
// A piece of hiss around one pitch: paper and wax
function rustle(at, pitch, loud, long, narrow = 1) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  s.buffer = noise; f.type = 'bandpass'; f.frequency.value = pitch; f.Q.value = narrow;
  s.connect(f); f.connect(fader(at, loud, long));
  s.start(at, Math.random() * .5, long);
}

const SOUNDS = {
  stamp(t) { knock(t, 170, 70, .35, .12); rustle(t, 900, .18, .05); },
  crack(t) { for (const [d, pitch] of [[0, 3200], [.05, 2400], [.11, 3800]]) rustle(t + d, pitch, .8, .04, 3); },
  thud(t) { knock(t, 95, 38, .5, .26); rustle(t, 260, .2, .12); },
  tear(t) { for (let i = 0; i < 9; i++) rustle(t + i * .035, 1500 + i * 260, .25 + .15 * Math.random(), .05); },
};
function play(name) {
  if (!on() || !ctx || !noise || document.hidden) return;
  try { SOUNDS[name](ctx.currentTime + .005); played.push(name); if (played.length > 50) played.shift(); } catch (e) { }
}
const played = []; // the last few, for tests

for (const e of ['pointerdown', 'keydown', 'click']) document.addEventListener(e, wake, true);
self.Sound = { play, on, played, turn(yes) { Store.choose('sound', !!yes); if (yes) { wake(); play('stamp'); } } };
})();

// Plays the opening of the orders on the board. reveal.js decides what is shown; this decides how it looks at each moment.
//
// One clock runs through a list of beats. For every frame the whole picture is worked out again from the time alone,
// so going on to the next beat, skipping to the end and stopping are all just another time on the clock.
(function () {
'use strict';
const part = (t, from, to) => Math.max(0, Math.min(1, (t - from) / (to - from))), soft = e => e * e * (3 - 2 * e);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const host = () => $('#map');

let run = null; // the play under way

/* ---------- start, go on, stop ---------- */
// o.quick   the short version      o.from   'last': only what follows the retreats      o.wait   each scene waits for a tap
// o.say     called with each new caption                 o.done   called once, when everything has been shown
function play(G, o) {
  stop();
  const all = Reveal.beats(G, o), beats = o.from === 'last' ? Reveal.last(G, o) : all;
  run = { G, o, beats, n: -1, t: 0, then: performance.now(), said: '', log: [], ...rest(G) };
  if (o.from === 'last') all.filter(b => b.move).forEach(settle);
  Board.lock(true); Board.light([]); Board.marks([]);
  Board.paint(G.wasOwn || G.own);
  Board.units(G.turn.units);
  forward();
}

// Where every unit stands before anything has happened
//   place, thrown, faded   where units are now, which lie beaten beside their place, which are gone
//   moved                  units whose move has been shown already
//   tail, was              the arrows and the light of the beat before, which fade into the new one
const rest = G => ({ read: Reveal.read(G.turn), place: G.turn.units.map(u => u.l), thrown: {}, faded: {}, moved: {}, tail: [], was: { veil: 0, fade: {}, hot: [] }, now: null });

// Go on to the next beat. What the present one was still doing is finished at once.
function forward() {
  if (!run) return;
  const now = run.beats[run.n];
  if (now) { caption(now, now.ms); finish(now); }
  run.n++; run.t = 0;
  const b = run.beats[run.n];
  if (!b) { end(); return; }
  begin(b);
  caption(b, 0);
  drawMoment();
  clearTimeout(run.timer); cancelAnimationFrame(run.frame);
  loop();
}

function loop() {
  if (!run) return;
  const b = run.beats[run.n], now = performance.now();
  // time stands still while the page is hidden, and a slow moment does not swallow a scene
  run.t += Math.min(100, now - run.then); run.then = now;
  caption(b, run.t); drawMoment();
  const waits = (run.o.wait || Guide.holding()) && (b.k === 'scene' || b.k === 'betray');
  if (run.t >= b.ms && !waits) { forward(); return; }
  run.frame = requestAnimationFrame(loop);
}

// To the end at once. Every caption still goes into the list of what happened.
function skip() {
  if (!run) return;
  for (; run.n < run.beats.length; run.n++) { const b = run.beats[run.n]; if (b) { caption(b, b.ms, true); finish(b); } }
  end();
}

function stop() {
  if (!run) return;
  cancelAnimationFrame(run.frame);
  run = null;
  tidy();
}

function end() {
  const { o, log } = run;
  cancelAnimationFrame(run.frame);
  tidy();
  run = null;
  o.done(log);
}

function tidy() {
  Board.stop(); Board.lock(false);
  const l = $('#letter'); if (l) l.remove();
}

// The board as it stands when the play stops for your retreats, or when a game is opened there
function still(G) {
  if (run) return;
  run = { G, ...rest(G) };
  Reveal.beats(G).forEach(settle);
  const { goal, by } = run.read, mine = run.read.units.map((u, j) => j).filter(j => isMine(j) && by[j] >= 0);
  Board.paint(G.wasOwn || G.own); Board.marks([]);
  Board.units(G.turn.units);
  const s = { orders: G.turn.orders, at: {}, tilt: {}, fade: {}, arrows: mine.map(j => ({ i: by[j] })), veil: 0, hot: [], bursts: [], rings: [] };
  run.place.forEach((l, i) => { s.at[i] = Board.spot(l); });
  for (const j in run.thrown) throwBack(s, +j, 1);
  for (const j of mine) { s.fade[j] = 1; s.bursts.push({ z: run.read.units[j].l, p: .8 }); }
  Board.scene(s);
  run = null;
}
const isMine = j => run.read.units[j].p === run.G.me;

/* ---------- the envelopes ---------- */
// Closed while the leaders are still thinking. Gives back a function that opens them, but not before they have been seen.
function envelopes(quick) {
  away();
  const el = document.createElement('div'), powers = POWERS.filter(p => p !== G.me && E.alive(G, p)).concat(G.me || []);
  el.id = 'seals'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = powers.map((p, n) => `<div class="env" style="--c:${P[p].col};--n:${n}"><b></b><i></i><i></i><span>${p === G.me ? 'You' : sh(p)}</span></div>`).join('');
  host().append(el);
  Board.lock(true); Board.all();
  const least = quick ? 100 : 480, opening = quick ? 200 : 420;
  return async began => {
    const pause = ms => new Promise(done => setTimeout(done, ms));
    await pause(Math.max(0, least - (performance.now() - began)));
    el.classList.add('open');
    Sound.play('crack');
    await pause(opening);
    el.classList.add('gone');
    setTimeout(() => el.remove(), 250);
  };
}
function away() { const el = $('#seals'); if (el) { el.remove(); Board.lock(false); } }

/* ---------- beats ---------- */
function begin(b) {
  run.arrows = [];
  if (b.k === 'else') Board.all(run.o.quick ? 380 : undefined);
  if (b.k === 'scene' || b.k === 'betray') {
    const zs = [...new Set(b.cast.flatMap(i => [run.place[i], run.read.goal(i) || run.place[i]]).concat(b.z, b.door || []))];
    const near = Math.max(380, host().clientWidth * .55), glide = run.o.quick ? 380 : undefined; // undefined: by the distance
    if (b.k === 'betray') { envelopeLetter(b); Board.frame(zs, glide, near, $('#letter').offsetHeight + 24); }
    else Board.frame(zs, glide, near);
  }
  if (b.k === 'after') Board.all(run.o.quick ? 300 : undefined); // every change of colour, wherever it is
}

// Put everything where it is once a beat is over
function finish(b) {
  settle(b);
  run.tail = run.arrows;
  if (run.now) run.was = { veil: run.now.veil, fade: run.now.fade, hot: run.now.hot };
  if (b.k === 'betray') { const l = $('#letter'); if (l) l.remove(); Board.marks([]); }
}

function settle(b) {
  const { goal, ok, by, units } = run.read;
  for (const i of b.move || []) if (goal(i)) { run.moved[i] = 1; if (ok[i]) run.place[i] = run.G.turn.orders[i].d; }
  // a beaten unit lies beside its place, on the far side from where the blow came
  units.forEach((u, j) => { if (by[j] >= 0 && (b.move || []).includes(by[j])) run.thrown[j] = 1; });
  if (b.k === 'after') {
    for (const e of b.gone) { const j = beaten(e); if (j < 0) continue; if (e.k === 'retreat') { run.place[j] = e.d; delete run.thrown[j]; } else run.faded[j] = 0; }
    Board.paint(run.G.own);
  }
}
const beaten = e => run.read.units.findIndex((u, j) => run.read.by[j] >= 0 && u.p === e.p && base(u.l) === e.l);

/* ---------- the picture at a moment ---------- */
function drawMoment() {
  const b = run.beats[run.n], t = run.t, s = { orders: run.G.turn.orders, arrows: [], at: {}, tilt: {}, fade: { ...run.faded }, veil: 0, hot: [], bursts: [], rings: [] };
  const time = calm() ? (t < b.ms * .45 ? b.ms * .45 : b.ms) : t; // still pictures for those who asked for no movement
  run.place.forEach((l, i) => { s.at[i] = Board.spot(l); });
  for (const j in run.thrown) throwBack(s, +j, 1);
  // the arrows of the beat before fade away
  if (time < 260) for (const a of run.tail) s.arrows.push({ ...a, fade: (a.fade === undefined ? 1 : a.fade) * (1 - time / 260) });
  ({ else: everybody, scene: fight, betray, after, home })[b.k](b, time, s);
  blend(s, soft(part(time, 0, 320)));
  run.now = s;
  Board.scene(s);
}

// The light changes softly from one beat to the next
function blend(s, e) {
  const { veil, fade, hot } = run.was, mix = (a, b) => a + (b - a) * e, clear = x => x === undefined ? 1 : x;
  s.veil = mix(veil, s.veil);
  run.place.forEach((_, i) => { if (fade[i] !== undefined || s.fade[i] !== undefined) s.fade[i] = mix(clear(fade[i]), clear(s.fade[i])); });
  const stays = z => hot.some(h => h.z === z);
  s.hot = s.hot.map(h => ({ ...h, p: stays(h.z) ? 1 : e })).concat(e < 1 ? hot.filter(h => !s.hot.some(n => n.z === h.z)).map(h => ({ ...h, p: 1 - e })) : []);
}

// A sound belongs to one moment of a beat and is heard once
function cue(b, name) {
  b.heard = b.heard || {};
  if (!b.heard[name]) { b.heard[name] = true; Sound.play(name); }
}

// How far a beaten unit has been thrown, e from 0 to 1
function throwBack(s, j, e) {
  const { units, by } = run.read, w = by[j], from = Board.spot(units[w].l), z = Board.spot(units[j].l), g = Board.view.grow;
  const d = Math.hypot(z[0] - from[0], z[1] - from[1]) || 1, far = 25 * g * e;
  s.at[j] = [z[0] + (z[0] - from[0]) / d * far, z[1] + (z[1] - from[1]) / d * far - 14 * g * Math.sin(Math.PI * e)];
  s.tilt[j] = 16 * e; s.fade[j] = Math.min(s.fade[j] === undefined ? 1 : s.fade[j], 1 - .25 * e);
}

// Units that move in this beat. "go" to "come" is the time they are on the way.
function travel(b, t, s, go, come) {
  const { units, goal, ok, by } = run.read, hit = go + (come - go) * .62;
  for (const i of b.move) {
    const z = goal(i);
    if (!z) continue;
    if (ok[i]) s.at[i] = Board.along(units[i].l, run.G.turn.orders[i].d, soft(part(t, go, come)));
    else { // goes, meets somebody, and comes back
      const e = t < hit ? soft(part(t, go, hit)) : 1 - soft(part(t, hit, come + (come - go) * .3));
      s.at[i] = Board.along(units[i].l, run.G.turn.orders[i].d, e * .45);
    }
  }
  units.forEach((u, j) => {
    if (by[j] < 0 || !b.move.includes(by[j])) return;
    throwBack(s, j, soft(part(t, hit, come + 150)));
    if (t > hit) cue(b, 'thud');
    if (t > hit) s.bursts.push({ z: u.l, p: .6 + .4 * part(t, hit, hit + 120) });
  });
}

function everybody(b, t, s) {
  const f = b.ms / 1600, { ok, units } = run.read;
  run.arrows = b.units.map(i => ({ i, p: soft(part(t, 80 * f, 620 * f)), fade: 1 - .75 * part(t, 1250 * f, 1600 * f), fail: run.G.turn.orders[i].k === 'M' && !ok[i] && t > 1000 * f, idle: !ok[i] })).filter(a => units[a.i]);
  s.arrows.push(...run.arrows);
  travel(b, t, s, 560 * f, 1150 * f);
}

function fight(b, t, s) {
  const f = b.ms / 2300;
  picture(b, t, s, { arrow: [260 * f, 700 * f], help: 740 * f, each: 150 * f, go: 1120 * f, come: 1500 * f, veil: .3 });
}

// The parts all scenes share: the arrows of those who move, then each helper, then the clash
function picture(b, t, s, T) {
  const { units, orders, ok, goal, helpers } = run.read, z = b.z, movers = b.units.filter(i => orders[i].k === 'M'), aids = b.units.filter(i => orders[i].k === 'S' || orders[i].k === 'C');
  const helped = new Set(movers.concat(b.units).flatMap(helpers)), step = Math.min(T.each, (T.go - T.help) / Math.max(1, aids.length));
  // a move that has been shown already is only a reminder
  run.arrows = movers.map(i => run.moved[i] ? { i, fade: .35, fail: !ok[i] } : { i, p: soft(part(t, ...T.arrow)), fail: !ok[i] && t > T.come - 60 });
  aids.forEach((i, n) => run.arrows.push({ i, p: soft(part(t, T.help + n * step, T.help + n * step + step * 1.2)), idle: !helped.has(i) && orders[i].k === 'S' }));
  s.arrows.push(...run.arrows);
  s.veil = T.veil; s.hot = [{ z, fill: paint(z) }];
  // everybody without a part steps back
  units.forEach((u, i) => { if (!b.units.includes(i)) s.fade[i] = Math.min(s.fade[i] === undefined ? 1 : s.fade[i], 1 - (T.dim || .5)); });
  travel(b, t, s, T.go, T.come);
  if (b.count) {
    // the count grows as each helper arrives
    const side = i => b.count[0] - 1 > 0 && (helpers(b.main).includes(i) || goal(b.main) !== z && helpers(at(z)).includes(i));
    const arrived = aids.filter((i, n) => side(i) && t >= T.help + (n + 1) * step).length, done = t >= T.go;
    const a = done ? b.count[0] : Math.min(b.count[0], 1 + arrived);
    s.badge = { z, t: `${a} against ${b.count[1]}`, p: soft(part(t, T.arrow[1] - 100, T.arrow[1] + 80)) };
  }
}
const at = z => run.read.at[z];
const paint = z => { const o = (run.G.wasOwn || run.G.own)[z]; return N[z].type === 's' ? '#9cc6c9' : o ? P[o].wash : '#f4f1ea'; };

// A treaty broken against you: the map goes dark, their words come up, and their arrow tears them
function betray(b, t, s) {
  const read = b.ms - 1750 * Math.min(1, b.ms / 3500), f = Math.min(1, b.ms / 3500); // the time to read is what is left over
  picture(b, t, s, { arrow: [read, read + 420 * f], help: read + 430 * f, each: 120 * f, go: read + 620 * f, come: read + 1000 * f, veil: .78, dim: .82 });
  // nothing of the attack may show before the words have been read
  if (t < read) { s.arrows = s.arrows.filter(a => run.tail.includes(a)); s.badge = null; }
  const l = $('#letter');
  if (!l) return;
  const up = soft(part(t, 350, 620)), torn = soft(part(t, read + 330 * f, read + 800 * f)), away = 1 - part(t, read + 700 * f, read + 1150 * f);
  l.classList.toggle('whole', !torn);
  if (torn) cue(b, 'tear');
  l.style.opacity = up * away;
  l.style.transform = `translate(-50%, ${(1 - up) * 26}px)`;
  l.children[0].style.transform = `translate(${-26 * torn}px, ${18 * torn}px) rotate(${-7 * torn}deg)`;
  l.children[1].style.transform = `translate(${26 * torn}px, ${30 * torn}px) rotate(${8 * torn}deg)`;
}

// Their letter, twice, each cut along the same ragged line, so that it can come apart
function envelopeLetter(b) {
  const old = $('#letter'); if (old) old.remove();
  const el = document.createElement('div'), L = b.letter;
  const half = `<div class="half"><p>“${esc(L.text)}”</p><p class="sign">${esc(L.sign)}</p><i style="background:${P[b.face].col}"></i></div>`;
  el.id = 'letter'; el.style.opacity = 0;
  el.innerHTML = half + half;
  el.children[1].setAttribute('aria-hidden', 'true');
  host().append(el);
}

// Beaten units fall back, and centres take the colour of whoever stands in them
function after(b, t, s) {
  const e = soft(part(t, 60, b.ms * .6));
  for (const g of b.gone) {
    const j = beaten(g);
    if (j < 0) continue;
    if (g.k === 'retreat') { const a = s.at[j], to = Board.spot(g.d); s.at[j] = [a[0] + (to[0] - a[0]) * e, a[1] + (to[1] - a[1]) * e]; s.tilt[j] = 16 * (1 - e); s.fade[j] = .75 + .25 * e; }
    else s.fade[j] = .75 * (1 - e);
  }
  if (t > b.ms * .25 && !b.painted) { b.painted = true; Board.paint(run.G.own); } // the change of colour is a soft one, see style.css
  for (const g of b.took) s.rings.push({ z: g.sc, p: part(t, b.ms * .25, b.ms * .85) });
}

function home() { }

/* ---------- captions ---------- */
// First what somebody tries, then what comes of it
function caption(b, t, silent) {
  const turn = { else: .5, scene: .6, betray: 0, after: 0, home: 0 }[b.k] * b.ms;
  let stage = t >= turn && b.end ? 1 : 0;
  if (b.k === 'betray') { const f = Math.min(1, b.ms / 3500), read = b.ms - 1750 * f; stage = t < read ? -1 : t < read + 700 * f ? 0 : 1; }
  if (b.k === 'home') stage = t > b.ms * .3 ? 1 : 0;
  const key = run.n + ' ' + stage;
  if (run.said === key) return;
  run.said = key;
  const x = { kind: b.k, face: b.face, mood: b.mood, stage, lead: b.lead, end: stage > 0 ? b.end : '', why: stage > 0 ? b.why || '' : '', letter: stage < 0 ? b.letter : null, who: b.who, from: b.from, to: b.to };
  if (t >= b.ms || stage === 1 || !b.end) {
    const line = { kind: b.k, face: b.face, who: b.who, x: [b.lead, b.end, b.why].filter(Boolean).join(' ') };
    if (!run.log.some(l => l.n === run.n)) run.log.push({ n: run.n, ...line });
  }
  if (b.door) Board.marks(stage > 0 ? [{ z: b.door, k: 'door' }] : []); // the centre you left open, as the words name it
  if (!silent) run.o.say(x, run.log);
}

Object.assign(Reveal, { still, envelopes, away, play, next: forward, skip, stop });
// where the play is, for tests
Object.defineProperty(Reveal, 'now', { get: () => run && { n: run.n, t: run.t, beats: run.beats } });
})();

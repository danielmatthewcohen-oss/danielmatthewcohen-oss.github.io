'use strict';
/* How autopilot learns. It knows a handful of building strategies. Each is a plan (the numbers in PLAN0) with
   limits that keep its character. Practice towers try small changes to a plan and keep the ones that do better;
   the choice of strategy leans towards whatever has worked. Runs in the page, in the practice worker and in Node. */
const HORIZON = 60; // days a tower is judged over
// what each number may be: [least, most], and what it means in words when it goes up or down
const GENES = {
  c1: [0, 1, 'Build more homes at the start. They sell for cash straight away.', 'Build fewer homes at the start, and more offices for weekly rent.'],
  c2: [0, .9, 'Keep selling homes at 2 stars to pay for the next floors.', 'Switch from homes to offices once the tower has 2 stars.'],
  c3: [0, .8, 'Put more homes in at 3 stars.', 'Hold back on homes at 3 stars and fit in more workers.'],
  c4: [0, .8, 'Mix in more homes near the top.', 'Save the high floors for offices, which hold more people.'],
  h2: [.02, .7, 'Open more hotel rooms at 2 stars.', 'Keep hotels small at 2 stars.'],
  h3: [.02, .7, 'Open more hotel rooms at 3 stars.', 'Keep hotels small at 3 stars.'],
  h4: [.02, .7, 'Give more of the upper floors to hotel guests.', 'Keep hotels small in a tall tower.'],
  v1: [0, .6, 'Open more places to go out right from the start.', 'Leave going out for later and house people first.'],
  v2: [0, .8, 'Put more floors into arcades, bowling and dinner at 2 stars.', 'Keep entertainment small at 2 stars.'],
  v3: [0, .8, 'Put more floors into clubs, theaters and cinemas at 3 stars.', 'Hold back on nightlife at 3 stars.'],
  v4: [0, .8, 'Keep adding places to go out as the tower gets tall.', 'Use the tall floors for people who live, work and stay here.'],
  show: [.2, .9, 'Change films and plays often, while they still pull a crowd.', 'Let a film or play run longer before paying for a new one.'],
  deep: [3, 10, 'Dig deeper and put more of the basement to work.', 'Keep the basement shallow and spend the money upstairs.'],
  save: [.3, 1.2, 'Keep building for longer before saving up for landmarks.', 'Save up early for the subway and the Sky Garden.'],
  fancy: [0, 1, 'Choose bigger, grander rooms.', 'Choose smaller rooms. More people fit on a floor.'],
  po: [0, 2, 'Open offices at a lower rent so they fill sooner.', 'Ask full rent for offices from day one.'],
  pc: [0, 2, 'Price homes lower so they sell sooner.', 'Ask full price for homes.'],
  ph: [0, 2, 'Price hotel rooms lower to stay full.', 'Charge more for hotel rooms.'],
  pf: [0, 2, 'Keep shops and cafés cheap to draw a crowd.', 'Charge more in shops and cafés.'],
  pat: [1, 8, 'Be patient before cutting a price.', 'Cut the price sooner when a room stays empty.'],
  up: [70, 99, 'Only raise a price when people are delighted.', 'Raise prices as soon as people are happy.'],
  slack: [.06, .7, 'Keep building even when some rooms are empty.', 'Fill the rooms we have before adding a floor.'],
  res: [30, 600, 'Keep more cash in reserve.', 'Keep less cash in reserve and build sooner.'],
  pace: [.6, 4.4, 'Build several floors a day when there is money.', 'Build at a gentler pace.'],
  wait: [15, 160, 'Add elevator cars only when queues get long.', 'Add elevator cars early, before queues build up.'],
  ride: [2, 16, 'Let more people share each elevator car.', 'Give each elevator car fewer people.'],
  side: [1, 75, 'Go up first, then build the side towers.', 'Start the side towers sooner.'],
  west: [0, 1, 'Build the west tower taller.', 'Keep the west tower lower.'],
  east: [0, 1, 'Build the east tower taller.', 'Keep the east tower lower.'],
};
const STRATS = {
  steady: { name: 'Balanced', icon: 'tower', desc: 'A bit of everything, stepping down on both sides.', g: {}, keep: { side: [8, 30], west: [.35, .75], east: [.2, .6] } },
  homes: { name: 'Homes first', icon: 'home', desc: 'Sells homes for quick cash, then fills up with offices.', g: { c1: .9, c2: .6, c3: .25, c4: .1, h2: .1, h3: .15, slack: .4, pace: 3, res: 120 }, keep: { c1: [.65, 1], c2: [.35, .9] } },
  twins: { name: 'Twin towers', icon: 'twins', desc: 'Two towers rise side by side.', g: { side: 3, west: .95, east: .12, pace: 2, slack: .3 }, keep: { side: [1, 12], west: [.85, 1], east: [0, .3] } },
  campus: { name: 'Wide and low', icon: 'floors', desc: 'Spreads across the whole block, so rides stay short.', g: { c1: .4, side: 2, west: .9, east: .9, pace: 2, slack: .3 }, keep: { side: [1, 6], west: [.75, 1], east: [.75, 1] } },
  spire: { name: 'Straight up', icon: 'up', desc: 'One tall tower, as fast as the money allows.', g: { c1: .5, side: 72, west: .6, east: .5, pace: 3, res: 150, fancy: .3 }, keep: { side: [55, 75] } },
  hotel: { name: 'Grand hotel', icon: 'bed', desc: 'Homes to begin with, then floor after floor of guests.', g: { c1: .6, c2: .2, c3: .15, c4: .15, h2: .5, h3: .5, h4: .4, pace: 2, ph: .4 }, keep: { h2: [.35, .7], h3: [.35, .7], h4: [.25, .7] } },
  fun: { name: 'Showtime', icon: 'mask', desc: 'Arcades, clubs, theaters. The whole city comes to you.', g: { c1: .9, c2: .5, c3: .2, c4: .1, h2: .08, h3: .12, h4: .15, v1: 0, v2: .2, v3: .45, v4: .45, pf: .8, deep: 4, pace: 3, slack: .4, res: 120 }, keep: { deep: [2, 10], v2: [.12, .8], v3: [.33, .8], v4: [.33, .8] } },
  deep: { name: 'Deep roots', icon: 'dig', desc: 'Digs all fifteen levels early and fills them: a rink, clubs, a cinema and most other places to go out near the street, machines below them, and a cavern at the bottom.', g: { c1: .9, c2: .6, c3: .25, c4: .1, h2: .1, h3: .15, h4: .15, v2: 0, v3: 0, v4: 0, deep: 15, slack: .4, pace: 3, res: 120 }, keep: { deep: [12, 15], v2: [0, .04], v3: [0, .05], v4: [0, .06] } },
  crowd: { name: 'Full house', icon: 'users', desc: 'Small rooms at low prices, so nothing stays empty.', g: { c1: .3, fancy: .05, po: 1.4, pc: 1, ph: 1, pat: 1, slack: .35, pace: 2 }, keep: { po: [.6, 2], pc: [.5, 2], fancy: [0, .35] } },
};
const SIDS = Object.keys(STRATS), GKEYS = Object.keys(GENES);
const limits = (s, k) => (STRATS[s].keep && STRATS[s].keep[k]) || GENES[k];
const tidy = v => Math.round(v * 1000) / 1000;
function planOf(s, g = {}) { const o = {}; for (const k of GKEYS) { const [a, b] = limits(s, k), v = +(g[k] ?? STRATS[s].g[k] ?? PLAN0[k]); o[k] = tidy(clamp(Number.isFinite(v) ? v : PLAN0[k], a, b)); } return o; }

// ---------- judging a tower ----------
function progress() { // 0 for an empty plot, 1 for five stars
  if (G.stars >= 5) return 1; const q = STAR_REQS[G.stars + 1].map(r => clamp(r[1](G) / r[2], 0, 1));
  return (G.stars - 1 + (q.length > 1 ? .7 * q[0] + .3 * q.slice(1).reduce((a, b) => a + b, 0) / (q.length - 1) : q[0])) / 4;
}
const newPilot = (s, g, whole) => ({ s, g: planOf(s, g), whole: !!whole, n: 0, sum: 0, hap: 0, c: [], at: {} });
function tidyPilot(p) { // from a save
  if (!p || !STRATS[p.s]) return null; const o = newPilot(p.s, p.g, p.whole); for (const k of ['n', 'sum', 'hap', 'up', 'since', 'done', 'fin']) if (+p[k]) o[k] = +p[k];
  if (Array.isArray(p.c)) o.c = p.c.map(Number).slice(0, 6); if (p.at) for (const k of [2, 3, 4, 5]) if (+p.at[k]) o.at[k] = +p.at[k]; return o;
}
function pilotDay() { // called at every midnight while autopilot is on
  const p = G.pilot; if (!p || p.n >= HORIZON) return; p.n++; p.sum += progress(); const h = G.hist[G.hist.length - 1]; p.hap += h && h[5] ? h[5] : 70;
  for (let k = 2; k <= G.stars; k++) if (!p.at[k]) p.at[k] = p.n; if (p.n % 10 === 0) p.c.push(tidy(p.sum));
}
const scoreOf = p => p.n ? Math.round(10 * Math.max(0, 100 * p.sum / p.n - .25 * Math.max(0, 62 - p.hap / p.n) - (G.money < 0 ? 5 : 0))) / 10 : 0;

// ---------- the notebook ----------
const newBook = () => ({ v: 1, tries: 0, towers: 0, last: '', s: Object.fromEntries(SIDS.map(s => [s, { g: planOf(s), n: 0, m: 0, c: [], at: {}, runs: 0, live: 0, up: 0 }])), todo: [], curve: [], log: [], notes: [] });
function tidyBook(b) { // whatever was stored, make it usable
  const o = newBook(); if (!b || b.v !== 1 || !b.s) return o;
  for (const k of ['tries', 'towers']) o[k] = Math.max(0, Math.floor(+b[k] || 0)); o.last = STRATS[b.last] ? b.last : '';
  for (const s of SIDS) { const q = b.s[s]; if (q && q.g) o.s[s] = { g: planOf(s, q.g), n: clamp(+q.n || 0, 0, 8), m: clamp(+q.m || 0, 0, 100), c: Array.isArray(q.c) ? q.c.map(Number).slice(0, 6) : [], at: q.at && typeof q.at === 'object' ? Object.fromEntries([2, 3, 4, 5].filter(k => +q.at[k]).map(k => [k, +q.at[k]])) : {}, runs: +q.runs || 0, live: +q.live || 0, up: +q.up || 0 }; }
  o.curve = (Array.isArray(b.curve) ? b.curve : []).filter(q => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite)).slice(-120);
  o.log = (Array.isArray(b.log) ? b.log : []).filter(q => q && STRATS[q.s]).slice(0, 40).map(q => ({ s: q.s, live: !!q.live, score: +q.score || 0, star: +q.star || 1, day: +q.day || 0, up: !!q.up }));
  o.notes = (Array.isArray(b.notes) ? b.notes : []).filter(q => q && STRATS[q.s] && GENES[q.k]).slice(0, 12).map(q => ({ s: q.s, k: q.k, up: !!q.up, n: +q.n || 0 })); return o;
}
const bestStrat = b => SIDS.reduce((a, s) => b.s[s].n && b.s[s].m > (b.s[a].n ? b.s[a].m : -1) ? s : a, SIDS[0]);
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
function chooseStrat(b) { // for a real tower: mostly what works, with enough doubt to try the others
  let best = SIDS[0], bv = -Infinity;
  for (const s of SIDS) { const q = b.s[s], v = (q.n ? q.m : 50) + gauss() * (2 + 8 / Math.sqrt(q.n + 1)) - (s === b.last ? 4 : 0); if (v > bv) { bv = v; best = s; } }
  if (Math.random() < .25) { const o = SIDS.filter(s => s !== best && s !== b.last), w = o.map(s => (b.s[s].n ? b.s[s].m : 50) ** 2); let r = Math.random() * w.reduce((a, v) => a + v, 0); for (let i = 0; i < o.length; i++) if ((r -= w[i]) <= 0) return o[i]; } // one tower in four goes to something else
  return best;
}
function vary1(s, g, b) { // a small change to a plan, sometimes borrowing from the best of the others
  const o = { ...g }, other = b.s[bestStrat(b)].g, k = 2 + Math.floor(Math.random() * 4), wide = Math.random() < .2 ? 2 : 1;
  for (let i = 0; i < k; i++) { const key = pick(GKEYS), [a, z] = limits(s, key); o[key] = Math.random() < .25 ? other[key] : o[key] + gauss() * .2 * wide * (z - a); }
  return planOf(s, o);
}
function nextJob(b, busy = {}) { // what to practise next; busy counts the towers already under way
  if (b.todo.length) { const t = b.todo.shift(); return { ...t, c: b.s[t.s].c }; }
  let best = SIDS[0], bv = -Infinity; const N = SIDS.reduce((a, s) => a + b.s[s].runs + (busy[s] || 0), 1);
  for (const s of SIDS) { const q = b.s[s], n = q.runs + (busy[s] || 0), v = n ? (q.runs ? q.m : 50) + 9 * Math.sqrt(Math.log(N + 1) / n) : 1e3 - SIDS.indexOf(s); if (v > bv) { bv = v; best = s; } }
  if (Math.random() < .45) { const few = s => b.s[s].runs + 2 * (busy[s] || 0); best = SIDS.reduce((a, s) => few(s) < few(a) ? s : a, SIDS[0]); } // keep the others improving too
  const q = b.s[best]; if (q.n < 2 || (q.n < 7 && Math.random() < .3)) return { s: best, g: q.g, c: null, own: true }; // be sure of what we have first
  return { s: best, g: vary1(best, q.g, b), c: q.c };
}
function learn(b, job, res) { // write down how a practice tower went; true when a plan got better
  const q = b.s[job.s]; b.tries++; q.runs++; let up = false;
  const blend = (r, w = 1) => { q.m = tidy((q.m * q.n + r.score * w) / (q.n + w)); q.n = Math.min(8, q.n + w); if (r.c.length === 6) q.c = q.c.length ? q.c.map((v, i) => tidy((v + r.c[i]) / 2)) : r.c; if (r.at[5] || !q.at[5]) q.at = r.at; };
  if (job.own || job.live) blend(res, job.live ? 2 : 1);
  else {
    const first = !job.r, c = { s: job.s, g: job.g, r: first ? [] : [...job.r, res] }, m = first ? res.score : c.r.reduce((a, r) => a + r.score, 0) / c.r.length; // the first run only earns a proper trial: it was picked for being lucky
    if (res.cut || m < q.m) { /* no better: forget it */ }
    else if (c.r.length < 3) b.todo.push(c); // promising: make sure it wasn't luck
    else { if (m > q.m + .3) { up = true; q.up++; noteChange(b, job.s, q.g, c.g); Object.assign(q, { g: c.g, m: tidy(m), n: 3, c: c.r[2].c, at: (c.r.find(r => r.at[5]) || c.r[2]).at }); } }
  }
  if (job.live) { b.towers++; q.live++; }
  b.log.unshift({ s: job.s, live: !!job.live, score: res.score, star: res.star, day: res.at[res.star] || 0, up }); b.log.length = Math.min(b.log.length, 40);
  const top = b.s[bestStrat(b)].m, l = b.curve[b.curve.length - 1]; if (!l || b.tries - l[0] >= Math.max(1, b.tries / 60) || up) b.curve.push([b.tries, top]); if (b.curve.length > 120) b.curve = b.curve.filter((_, i) => i % 2 === 0 || i > 100);
  return up;
}
function noteChange(b, s, a, z) { // the biggest change, in words
  let k0 = '', d0 = 0; for (const k of GKEYS) { const [lo, hi] = limits(s, k), d = (z[k] - a[k]) / (hi - lo || 1); if (Math.abs(d) > Math.abs(d0)) { d0 = d; k0 = k; } }
  if (Math.abs(d0) > .05) { b.notes = b.notes.filter(n => n.k !== k0 || n.s !== s); b.notes.unshift({ s, k: k0, up: d0 > 0, n: b.tries }); b.notes.length = Math.min(b.notes.length, 12); }
}

// ---------- practice ----------
function seeded01(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function startPractice(job) { quiet = true; newGame(); G.auto = true; G.pilot = newPilot(job.s, job.g, true); }
function practiceDay(job) { // plays one day; returns the result once the tower is finished or clearly behind
  fastForward(TPD - (G.pilot.n ? 0 : G.tick % TPD)); const p = G.pilot, i = p.n / 10 - 1;
  const cut = p.n < HORIZON && p.n >= 20 && Number.isInteger(i) && job.c && job.c[i] && p.c[i] < job.c[i] * .86 - .3;
  if (p.n < HORIZON && !cut) return null;
  return { score: scoreOf(p), star: G.stars, at: p.at, c: p.c, cut: !!cut, pop: G.pop, money: Math.round(G.money), top: towerTop() };
}

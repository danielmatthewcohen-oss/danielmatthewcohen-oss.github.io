// The course of a game: seasons, retreats, winters, victory. No page code here, so it can be tested on its own.
(function (root) {
'use strict';
const D = root.D || require('./data.js'), E = root.E || require('./engine.js'), AI = root.AI || require('./ai.js'), Dip = root.Dip || require('./dip.js');
const { N, SC, POWERS, P } = D, { base } = E, { rnd, turnNo } = AI;
function create(o) {
  const G = { v: 1, ...E.newGame(), me: o.me || null, level: o.level || 'normal', home: o.home !== false, goal: o.goal || 18, last: o.last || 0, seed: o.seed || (Math.random() * 2 ** 31 | 0), nid: 0, deals: [], rel: {}, temper: {}, rep: {}, chat: {}, phase: 'orders', orders: {}, news: [], hist: [], files: {}, inf: 3, blocs: { gen: 5, bank: 5, street: 5 }, cards: [], id: o.id || Date.now().toString(36) }; G.rs = G.seed;
  const T = Object.keys(AI.TEMPER).sort(() => rnd(G) - .5); POWERS.forEach((p, i) => { G.temper[p] = rnd(G) < .8 ? T[i] : AI.pick(G, T); G.rep[p] = { kept: 0, broke: 0 }; G.chat[p] = []; G.rel[p] = {}; });
  for (const p of POWERS) for (const q of POWERS) if (p !== q) G.rel[p][q] = { w: Math.round(rnd(G) * 30 - 10), t: Math.round(48 + rnd(G) * 16 - AI.TEMPER[G.temper[p]].lie * 8) };
  mark(G); return G;
}
const mark = G => G.hist.push({ y: G.year, n: POWERS.map(p => E.count(G.own, p)) });
// Work out the shared expectations for this turn. Kept outside the saved game.
function* study(G) { const ctx = AI.context(G); yield* AI.expectations(G, ctx); ctx.top = {}; ctx.act.forEach(p => { let b = 0; ctx.S[p].forEach((x, i) => { if (x > ctx.S[p][b]) b = i; }); ctx.top[p] = ctx.H[p][b]; }); return ctx; }
const refresh = (G, ctx) => { ctx.M = AI.mood(G); ctx.W = null; POWERS.forEach(p => { ctx.pot[p] = AI.worth(G, ctx.M, p, true); }); AI.tune(G, ctx); };
// The opening of a season: the governments write to each other, then to you
function* open(G) { const ctx = yield* study(G); const n = Dip.backroom(G, ctx, G.me); refresh(G, ctx); G.news.push(...n); return ctx; }
const legal = (G, u, o) => { if (!o) return false; if (o.k === 'H') return true; if (o.k === 'M') return E.adj(u.t, u.l).includes(o.d) || (u.t === 'A' && !!E.convoyTargets(G.units, u.l)[o.d]); if (o.k === 'S') return E.REACH[u.t][u.l].has(o.d || o.s); return o.k === 'C'; };
// Everybody's orders are opened at once
function* orders(G, mine, given) {
  const { plan } = yield* AI.planAll(G, G.me, given); const k = {}; const all = G.units.map(u => { if (u.p === G.me) { const o = mine[base(u.l)]; return legal(G, u, o) ? o : { k: 'H' }; } k[u.p] = k[u.p] || 0; return plan[u.p][k[u.p]++] || { k: 'H' }; });
  const units = G.units.map(u => ({ ...u })), R = E.adjudicate(units, all); const news = Dip.aftermath(G, units, all, R);
  G.turn = { y: G.year, s: G.season, units, orders: all, ok: Array.from(R.ok), by: Array.from(R.by), after: R.after.map(u => ({ p: u.p, t: u.t, l: u.l, i: u.i })) }; G.units = R.after.map(u => ({ p: u.p, t: u.t, l: u.l })); G.orders = {}; G.news = news; R.lost.forEach(u => G.news.push({ k: 'rout', p: u.p, t: u.t, l: base(u.l), by: units[R.by[u.i]].p }));
  G.out = R.lost.map(u => ({ p: u.p, t: u.t, l: u.l, from: u.from, opts: E.retreats(u, R.after, R.clash) })); G.clash = R.clash; G.phase = 'retreat'; return G;
}
const myRetreats = G => G.out.filter(u => u.p === G.me && u.opts.length);
function doRetreats(G, choice) { // choice: {province: place or null}
  const go = G.out.map(u => { let d = u.p === G.me ? (choice || {})[base(u.l)] || null : AI.retreat(G, u.p, u, u.opts); if (d && !u.opts.includes(d)) d = null; return { u, d }; }); const c = {}; go.forEach(x => { if (x.d) c[base(x.d)] = (c[base(x.d)] || 0) + 1; });
  go.forEach(({ u, d }) => { if (d && c[base(d)] === 1) { G.units.push({ p: u.p, t: u.t, l: d }); G.news.push({ k: 'retreat', p: u.p, t: u.t, l: base(u.l), d }); } else G.news.push({ k: 'lost', p: u.p, t: u.t, l: base(u.l) }); }); G.out = []; G.clash = {};
  if (G.season === 'S') { G.season = 'F'; G.phase = 'orders'; return G; }
  const got = E.capture(G); got.forEach(c => G.news.push({ k: 'take', ...c })); Dip.captured(G, got); G.got = got; mark(G); for (const p of POWERS) if (!E.alive(G, p) && !(G.gone || (G.gone = {}))[p]) { G.gone[p] = G.year; G.news.push({ k: 'fall', p }); }
  G.news.push(...Dip.yearEnd(G)); const n = POWERS.map(p => E.count(G.own, p)), top = Math.max(...n), lead = POWERS[n.indexOf(top)];
  if (top >= G.goal && n.filter(x => x === top).length === 1) return finish(G, 'solo', lead); if (G.me && !E.alive(G, G.me)) return finish(G, 'out', lead); if (G.last && G.year >= G.last) return finish(G, 'time', lead); G.phase = 'winter'; return G;
}
function finish(G, how, who) { G.phase = 'over'; G.end = { how, who, y: G.year }; return G; }
function winter(G, mine) { // mine: {build:[{t,l}], cut:[province]}
  for (const p of POWERS) { const n = E.need(G, p); if (p === G.me) { if (n > 0) { const s = new Set(E.sites(G, p)); (mine.build || []).slice(0, n).forEach(b => { if (s.delete(base(b.l))) { G.units.push({ p, t: b.t, l: b.l }); G.news.push({ k: 'build', p, t: b.t, l: b.l }); } }); } else if (n < 0) { let c = (mine.cut || []).slice(0, -n); if (c.length < -n) c = c.concat(AI.disbands(G, p, 99).map(u => base(u.l)).filter(x => !c.includes(x)).slice(0, -n - c.length)); G.units = G.units.filter(u => !c.includes(base(u.l))); c.forEach(l => G.news.push({ k: 'cut', p, l })); } }
    else if (n > 0) AI.builds(G, p, n).forEach(b => { G.units.push(b); G.news.push({ k: 'build', ...b }); }); else if (n < 0) { const c = AI.disbands(G, p, -n); G.units = G.units.filter(u => !c.includes(u)); c.forEach(u => G.news.push({ k: 'cut', p, l: base(u.l) })); } }
  G.year++; G.season = 'S'; G.phase = 'orders'; return G;
}
// Peace congress: does each surviving government settle for things as they stand?
function congress(G) { const M = AI.mood(G), n = POWERS.map(p => E.count(G.own, p)), top = Math.max(...n), out = {}; for (const p of POWERS) { if (p === G.me || !E.alive(G, p)) continue; const T = AI.TEMPER[G.temper[p]], c = M.cnt[p], old = (G.hist[G.hist.length - 3] || G.hist[0]).n[POWERS.indexOf(p)]; let v = -1.2 + (G.year - 1903) * .32 + (c < top ? .5 : -1.8) + (c - old <= 0 ? .8 : -1) + (top >= 12 ? 1.2 : 0) - T.agg * 1.4 + (G.temper[p] === 'dove' ? 1.3 : 0) + G.rel[p][G.me].w * .008; if (c >= 13) v -= 4; out[p] = v >= 0; } return out; }
root.Game = { create, study, open, orders, myRetreats, doRetreats, winter, congress, finish, refresh, legal, run: AI.run };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Game;
})(typeof self !== 'undefined' ? self : globalThis);

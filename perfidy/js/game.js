// The course of a game: seasons, retreats, winters, endings, and opening old saves. No page code, so it can be tested on its own.
//
//   create(o)              a new game
//   adopt(G)               changes G: brings a version 1 save up to date. Harmless on a new one
//   study(G), open(G)      generators: work out this season; open also lets the governments write to each other
//   orders(G, mine)        generator: everybody's orders are opened at once
//   resolve(G, all)        the same once every order is known (used by orders and by the tests)
//   congress(G)            changes G: {ok, votes, x}. Ends the game if it passes
//   place(G, p)            1 for first. Level countries share a place if they broke equally many treaties
//   myRetreats, doRetreats, winter, finish, refresh, legal, run
(function (root) {
'use strict';
const D = root.D || require('./data.js'), E = root.E || require('./engine.js'), AI = root.AI || require('./ai.js'), Dip = root.Dip || require('./dip.js');
const { SC, POWERS } = D, { base } = E, { rnd, turnNo } = AI;
const home = () => root.Home || require('./home.js'), talk = () => root.Talk || require('./talk.js'); // loaded after this file

// Every number that may be tuned here, and what it is for
const TUNE = {
  from: 1904,        // the first year of a peace congress
  lead: 3,           // nobody makes peace with a player who would finish first by this much
  mood: .4           // added to every leader's view of peace. Target: 15 to 30% of congresses pass
};

/* ---------- beginning ---------- */
function create(o) {
  const G = {
    v: 2, ...E.newGame(), id: o.id || Date.now().toString(36), me: o.me || null,
    level: o.level || 'normal', home: o.home !== false, goal: o.goal || 18, last: o.last || 0,
    lv: o.lv,          // only in a game that is watched: a level for each country
    seed: o.seed || (Math.random() * 2 ** 31 | 0), nid: 0, phase: 'orders',
    deals: [], rel: {}, temper: {}, rep: {}, chat: {}, orders: {}, news: [], hist: [], files: {},
    ...later()
  };
  G.rs = G.seed;
  const T = Object.keys(AI.TEMPER).sort(() => rnd(G) - .5);
  POWERS.forEach((p, i) => {
    G.temper[p] = rnd(G) < .8 ? T[i] : AI.pick(G, T);
    G.rep[p] = { kept: 0, broke: 0, tb: 0 };
    G.chat[p] = [];
    G.rel[p] = {};
  });
  for (const p of POWERS) for (const q of POWERS) if (p !== q) G.rel[p][q] = { w: Math.round(rnd(G) * 30 - 10), t: Math.round(48 + rnd(G) * 16 - AI.TEMPER[G.temper[p]].lie * 8) };
  mark(G);
  return G;
}
// What version 2 added
const later = () => ({ hb: home().fresh(), bar: {}, hurt: {}, aim: {}, lie: 0, log: [], read: 0 });
const mark = G => G.hist.push({ y: G.year, n: POWERS.map(p => E.count(G.own, p)) });

// A version 1 save. Units, centres, orders, letters, treaties and trust stay as they are; only home politics is translated.
function adopt(G) {
  if (G.v >= 2) return G;
  const was = G.blocs || {}, inf = G.inf || 0;
  Object.assign(G, later(), { v: 2 });
  for (const k of ['blocs', 'inf', 'cards', 'yr']) delete G[k]; // the three meters, influence and dilemmas are gone
  POWERS.forEach(p => { G.rep[p].tb = G.deals.filter(d => (d.k === 'pact' || d.k === 'war') && (d.broken || '').includes(p)).length; });
  if (G.home) {
    const r = G.hb.r, who = Object.keys(r).sort((a, b) => was[a] - was[b]);
    who.forEach((w, i) => { r[w] = was[w] >= 8 ? 1 : was[w] <= 2 && i === 0 ? -1 : 0; }); // at most one against you on arrival
    if (inf >= 3 && !who.some(w => r[w] > 0) && r.gen === 0) r.gen = 1;
    who.forEach(w => { if (r[w]) G.hb.met[w] = 1; });
  }
  if (G.stage === 'winter' && G.phase !== 'winter') G.stage = 'orders'; // version 1 could save between winter and spring
  if (G.wk) for (const k of ['y', 'card', 'res']) delete G.wk[k];
  if (G.phase === 'orders' && G.season === 'S' && G.stage !== 'result') home().open(G);
  return G;
}

/* ---------- a season ---------- */
// The shared expectations for this turn. Kept outside the saved game.
function* study(G) {
  adopt(G);
  const ctx = AI.context(G);
  yield* AI.expectations(G, ctx);
  ctx.top = {};
  ctx.act.forEach(p => { let b = 0; ctx.S[p].forEach((x, i) => { if (x > ctx.S[p][b]) b = i; }); ctx.top[p] = ctx.H[p][b]; });
  return ctx;
}
// After anything that changes how governments feel: signing, promising at home
const refresh = (G, ctx) => { ctx.M = AI.mood(G); ctx.W = null; ctx.why = null; POWERS.forEach(p => { ctx.pot[p] = AI.loyalWorth(G, ctx, p); }); AI.tune(G, ctx); };
// The season opens: the governments write to each other, and the people at home make their requests
function* open(G) {
  const ctx = yield* study(G), news = Dip.backroom(G, ctx, G.me);
  if (G.me) home().open(G);
  refresh(G, ctx);
  talk().aims(G, ctx);
  G.news.push(...news);
  return ctx;
}
const legal = (G, u, o) => {
  if (!o) return false;
  if (o.k === 'H' || o.k === 'C') return true;
  if (o.k === 'M') return E.adj(u.t, u.l).includes(o.d) || (u.t === 'A' && !!E.convoyTargets(G.units, u.l)[o.d]);
  return o.k === 'S' && E.REACH[u.t][u.l].has(o.d || o.s);
};
// Orders the General read for you hold, unless that government has signed something since
const read = G => { const c = G.cable; return c && c.t === turnNo(G) && c.sig === Dip.sig(G, c.p) ? { [c.p]: c.o } : null; };
function* orders(G, mine) {
  const { plan } = yield* AI.planAll(G, G.me, read(G)), k = {};
  const all = G.units.map(u => {
    if (u.p === G.me) { const o = mine[base(u.l)]; return legal(G, u, o) ? o : { k: 'H' }; }
    k[u.p] = k[u.p] || 0;
    return plan[u.p][k[u.p]++] || { k: 'H' };
  });
  return resolve(G, all);
}
// Everybody's orders are opened at once
function resolve(G, all) {
  const units = G.units.map(u => ({ ...u })), R = E.adjudicate(units, all), news = Dip.aftermath(G, units, all, R);
  G.turn = { y: G.year, s: G.season, units, orders: all, ok: Array.from(R.ok), by: Array.from(R.by), after: R.after.map(u => ({ p: u.p, t: u.t, l: u.l, i: u.i })) };
  G.units = R.after.map(u => ({ p: u.p, t: u.t, l: u.l }));
  G.orders = {};
  G.news = news;
  R.lost.forEach(u => G.news.push({ k: 'rout', p: u.p, t: u.t, l: base(u.l), by: units[R.by[u.i]].p }));
  G.out = R.lost.map(u => ({ p: u.p, t: u.t, l: u.l, from: u.from, opts: E.retreats(u, R.after, R.clash) }));
  G.clash = R.clash;
  G.phase = 'retreat';
  return G;
}

/* ---------- retreats, and the end of a year ---------- */
const myRetreats = G => G.out.filter(u => u.p === G.me && u.opts.length);
function doRetreats(G, choice) { // choice: {province: place or null}
  const go = G.out.map(u => { let d = u.p === G.me ? (choice || {})[base(u.l)] || null : AI.retreat(G, u.p, u, u.opts); if (d && !u.opts.includes(d)) d = null; return { u, d }; }), into = {};
  go.forEach(x => { if (x.d) into[base(x.d)] = (into[base(x.d)] || 0) + 1; });
  go.forEach(({ u, d }) => {
    if (d && into[base(d)] === 1) { G.units.push({ p: u.p, t: u.t, l: d }); G.news.push({ k: 'retreat', p: u.p, t: u.t, l: base(u.l), d }); }
    else G.news.push({ k: 'lost', p: u.p, t: u.t, l: base(u.l) });
  });
  G.out = [];
  G.clash = {};
  if (G.season === 'S') { G.season = 'F'; G.phase = 'orders'; return G; }
  return yearEnd(G);
}
function yearEnd(G) {
  const got = E.capture(G);
  got.forEach(c => G.news.push({ k: 'take', ...c }));
  Dip.captured(G, got);
  G.got = got;
  mark(G);
  const out = p => E.count(G.own, p) === 0; // without a centre the last units go this winter, so it is over now
  for (const p of POWERS) if (out(p) && !(G.gone || (G.gone = {}))[p]) { G.gone[p] = G.year; G.news.push({ k: 'fall', p }); }
  G.news.push(...Dip.yearEnd(G));
  const n = POWERS.map(p => E.count(G.own, p)), top = Math.max(...n), lead = POWERS[n.indexOf(top)];
  if (top >= G.goal && n.filter(x => x === top).length === 1) return finish(G, 'solo', lead);
  if (G.me && out(G.me)) return finish(G, 'out', lead);
  if (G.last && G.year >= G.last) return finish(G, 'time', lead);
  G.phase = 'winter';
  return G;
}

/* ---------- winter ---------- */
function winter(G, mine) { // mine: {build:[{t,l}], cut:[province]}
  const add = u => { G.units.push(u); G.news.push({ k: 'build', ...u }); }, drop = (p, ls) => { G.units = G.units.filter(u => !(u.p === p && ls.includes(base(u.l)))); ls.forEach(l => G.news.push({ k: 'cut', p, l })); };
  for (const p of POWERS) {
    const n = E.need(G, p);
    if (p !== G.me) {
      if (n > 0) AI.builds(G, p, n).forEach(add);
      else if (n < 0) drop(p, AI.disbands(G, p, -n).map(u => base(u.l)));
    } else if (n > 0) {
      const free = new Set(E.sites(G, p));
      (mine.build || []).slice(0, n).forEach(b => { if (free.delete(base(b.l))) add({ p, t: b.t, l: b.l }); });
    } else if (n < 0) { // whatever you did not choose is chosen for you
      const own = G.units.filter(u => u.p === p).map(u => base(u.l)), cut = (mine.cut || []).filter(l => own.includes(l)).slice(0, -n);
      drop(p, cut.concat(AI.disbands(G, p, 99).map(u => base(u.l)).filter(l => !cut.includes(l)).slice(0, -n - cut.length)));
    }
  }
  G.year++;
  G.season = 'S';
  G.phase = 'orders';
  return G;
}
/* ---------- the end of the war ---------- */
// Places: most centres first, then fewer treaties broken. Level in both is a shared place.
function place(G, p) {
  const n = q => E.count(G.own, q), broke = q => G.rep[q].tb || 0;
  return 1 + POWERS.filter(q => q !== p && (n(q) > n(p) || (n(q) === n(p) && broke(q) < broke(p)))).length;
}
function finish(G, how, who) {
  G.phase = 'over';
  G.end = { how, who, y: G.year };
  if (how === 'time' || how === 'peace') { // nobody was knocked out, so the places decide
    const first = POWERS.filter(p => place(G, p) === 1);
    G.end.who = first[0];
    if (first.length > 1) G.end.share = first;
  }
  return G;
}
// Peace congress: from 1904, once a year. The war ends as it stands if more than half of the other leaders agree.
// Changes G: remembers the year, and ends the game if they do.
function congress(G) {
  const none = x => ({ ok: false, votes: {}, x });
  if (G.year < TUNE.from) return none(`Nobody will talk of peace before ${TUNE.from}.`);
  if (G.cong === G.year) return none('This year’s congress has already failed.');
  G.cong = G.year;
  const M = AI.mood(G), n = POWERS.map(p => E.count(G.own, p)), top = Math.max(...n), votes = {};
  const next = Math.max(...POWERS.filter(p => p !== G.me).map(p => M.cnt[p])), away = M.cnt[G.me] - next >= TUNE.lead;
  for (const p of POWERS) {
    if (p === G.me || !E.alive(G, p)) continue;
    const T = AI.TEMPER[G.temper[p]], c = M.cnt[p], then = (G.hist[G.hist.length - 3] || G.hist[0]).n[POWERS.indexOf(p)];
    let v = TUNE.mood - 1.2 + (G.year - 1903) * .32; // everybody tires of it in the end
    v += c < top ? .5 : -1.8;            // the leader wants to go on
    v += c - then <= 0 ? .8 : -1;        // so does whoever is growing
    v += top >= 12 ? 1.2 : 0;            // a giant frightens the rest into peace
    v += (G.temper[p] === 'dove' ? 1.3 : 0) - T.agg * 1.4 + G.rel[p][G.me].w * .008;
    votes[p] = v >= 0 && !away && c < 13;
  }
  const all = Object.keys(votes), no = all.filter(p => !votes[p]), ok = (all.length - no.length) * 2 > all.length, names = a => talk().list(a.map(p => D.P[p].short));
  if (ok) finish(G, 'peace');
  return { ok, votes, x: !no.length ? 'Everybody signs. The war ends as it stands.' : ok ? `${names(no)} refused, but most did not. The war ends as it stands.` : `${names(no)} refused to sign, so the war goes on.` };
}
root.Game = { TUNE, create, adopt, study, open, orders, resolve, myRetreats, doRetreats, winter, congress, place, finish, refresh, legal, run: AI.run };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Game;
})(typeof self !== 'undefined' ? self : globalThis);

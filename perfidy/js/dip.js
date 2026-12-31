// Bargaining: what a treaty is worth to each government, the limits everybody is bound by, and what a broken word costs.
//
// A deal is { id, k, a, b, since, until, turn, ... }. Two kinds are treaties: 'pact', and 'war' (against x).
// The rest are promises: 'dmz' (nobody enters z), 'claim' (a leaves z to b), 'sup' (a's unit in u backs s, into d or to hold, this season).
//
// What the page calls (every x is a finished sentence):
//   treaties(G, p)        {n, max, with}: how many treaties p has
//   barred(G, p)          null, or {x} while p may sign no treaty
//   terms(G, cl, p)       what an offer from p means for you: until, offers, price, zs, treaty, clash, stop
//   broken(G, orders)     which of your signatures these orders break
//   doors(G, orders?)     your centres that lie open, now or as these orders would leave things
//   border, supports, exists, key, near2, consider, sign, shift, sig
// What the rules call: stop, value, bluff, reserve, wishes, extras, counter, backroom, renounce, aftermath, yearEnd, captured, log.
(function (root) {
'use strict';
const D = root.D || require('./data.js'), E = root.E || require('./engine.js'), AI = root.AI || require('./ai.js');
const { N, SC, POWERS, P, NEAR } = D, { base, REACH } = E;
const { TEMPER, clamp, rnd, turnNo, live, hasPact, dealsOf, other } = AI;
const talk = () => root.Talk || require('./talk.js'); // loaded after this file

// Every number that may be tuned here, and what it is for
const TUNE = {
  max: 2,            // treaties a country may have at once
  bar: 3,            // broken in turn t: may sign again in turn t + 3, so two whole seasons without
  fakeHelp: .4,      // a false promise of support is given this many times as often as a false treaty. Target: under 1.5 a game do not come
  // How often a leader signs a treaty it likes without meaning it, times how false that character is:
  // with its main target, with a country it would gladly attack, with anybody else
  crossed: { foe: .9, want: .4, other: .08 },
  joint: 4,          // partners in a joint war help each other. Target: 2.5 centres or more change hands a year
  heard: -10,        // trust every other country loses in somebody who breaks a treaty
  rumour: -6,        // the same for a smaller promise
  paper: .3          // share of treaties between others that the newspaper learns of for certain
};
const sh = p => P[p].short, nm = z => N[z].name;
const isTreaty = c => c.k === 'pact' || c.k === 'war';
const between = (d, p, q) => (d.a === p && d.b === q) || (d.a === q && d.b === p);

/* ---------- distances and names ---------- */
// How many moves p needs to reach z: 0, 1, 2, or 9 for further
function near2(G, p, z) {
  let m = 9;
  for (const u of G.units) {
    if (u.p !== p) continue;
    if (base(u.l) === z) return 0;
    const r = REACH[u.t][u.l];
    if (r.has(z)) m = Math.min(m, 1);
    else if (m > 2) for (const x of r) if (NEAR[x].has(z) && (u.t === 'F' ? N[z].type !== 'l' : N[x].type !== 's')) { m = 2; break; }
  }
  return m;
}
// The same clause always gets the same key, whoever is named first
function key(c) {
  const who = c.k === 'claim' || c.k === 'sup' ? c.a + c.b : [c.a, c.b].sort().join('');
  return [c.k, who, c.x || '', c.z || '', c.u || '', c.s || '', c.d || ''].join(':');
}
const exists = (G, c) => G.deals.some(d => live(G, d) && key(d) === key(c) && (d.k !== 'sup' || d.turn === turnNo(G)));

/* ---------- the limits ---------- */
const partners = (G, p) => POWERS.filter(q => q !== p && E.alive(G, q) && hasPact(G, p, q));
const treaties = (G, p) => { const w = partners(G, p); return { n: w.length, max: TUNE.max, with: w }; };
const season = t => `${t % 2 ? 'autumn' : 'spring'} ${1901 + (t >> 1)}`;
const free = (G, p) => (G.bar || {})[p] || 0; // the first turn p may sign a treaty again
function barred(G, p) {
  if (turnNo(G) >= free(G, p)) return null;
  const when = season(free(G, p));
  return { x: p === G.me ? `You broke a treaty. You can sign again in ${when}.` : `${sh(p)} broke a treaty and can sign again in ${when}.` };
}
// Another promise of support by the same unit this season
const spoken = (G, c, among) => G.deals.concat(among || []).some(d => d !== c && d.k === 'sup' && d.a === c.a && d.u === c.u && key(d) !== key(c) && (!d.id || (live(G, d) && d.turn === turnNo(G))));
// The one place that says whether something may be signed at all. A sentence, or null if nothing stands in the way.
function stop(G, cl) {
  for (const c of cl) {
    if (c.k === 'sup' && spoken(G, c, cl)) return 'That unit is already spoken for.';
    if (!isTreaty(c)) continue;
    const both = c.b === G.me ? [c.b, c.a] : [c.a, c.b], name = p => p === G.me ? 'You' : sh(p);
    for (const p of both) if (barred(G, p)) return barred(G, p).x;
    if (hasPact(G, c.a, c.b)) { // a joint war may take the place of a pact, a pact adds nothing
      if (c.k === 'pact' || exists(G, c)) return `${name(both[0])} already ${both[0] === G.me ? 'have' : 'has'} a treaty with ${sh(both[1])}.`;
      continue;
    }
    for (const p of both) if (partners(G, p).length >= TUNE.max) return `${name(p)} already ${p === G.me ? 'have' : 'has'} two treaties.`;
  }
  return null;
}

/* ---------- what one clause is worth to p ---------- */
// Above 0 p would rather sign. `why` lists the reasons, so that a refusal can name the strongest one.
function value(G, ctx, p, c) {
  if (stop(G, [c])) return { v: -30, why: [[-30, 'enough']] };
  const sum = { v: 0, why: [] };
  const add = (x, k) => { sum.v += x; if (k) sum.why.push([x, k]); };
  const no = (x, k) => ({ v: x, why: [[x, k]] });
  const { M } = ctx, q = other(c, p), r = G.rel[p][q], T = TEMPER[G.temper[p]], trust = r.t - 50;
  const big = M.cnt[q] >= 10 && M.cnt[q] > M.cnt[p] ? (M.cnt[q] - 9) * 1.2 : 0; // nobody helps a giant
  const all = { p, q, r, T, M, trust, big, add, no };
  return VALUE[c.k](G, ctx, c, all) || sum;
}
const VALUE = {
  pact(G, ctx, c, { p, q, r, T, M, trust, big, add }) {
    add(r.w * .03, 'grudge');
    add(trust * .045, 'distrust');
    add(Math.min(M.near[q][p], 4) * .9); // q presses on p: peace is worth something
    add(-Math.min(M.near[p][q], 4) * (.3 + T.agg * .8), 'tempted');
    add(M.foe[p] === q ? -3.4 - T.agg : .8, 'foe');
    add(-big, 'strong');
    let pressed = 0;
    for (const x of POWERS) if (x !== p && x !== q && M.aff[p][x] < 0) pressed += M.near[x][p];
    add(Math.min(pressed, 5) * .3);
    // Somebody has to be left to fight
    const others = POWERS.filter(x => x !== p && x !== q && M.near[p][x] + M.near[x][p] > 0 && E.alive(G, x));
    const open = others.filter(x => !hasPact(G, p, x)).length;
    add(open === 0 ? -2.6 : open === 1 ? -.9 - T.agg : 0, 'enough');
    if (G.temper[p] === 'dove') add(1.5);
    if (G.temper[p] === 'cautious') add(.8);
  },
  war(G, ctx, c, { p, q, r, T, M, trust, big, add, no }) {
    if (!E.alive(G, c.x)) return no(-9, 'gone');
    add(M.want[p][c.x] * 1.1, 'nowar');
    add(M.foe[p] === c.x ? 2.6 : 0);
    add(hasPact(G, p, c.x) ? -2 - 3.5 * T.loy : 0, 'bound');
    add(r.w * .015, 'grudge');
    add(trust * .025, 'distrust');
    add(M.near[q][c.x] > 0 ? .5 : -1.6, 'useless');
    add(M.near[p][c.x] > 0 ? .4 : -1.4, 'far');
    add(M.foe[p] === q ? -4 : 0, 'foe');
    add(-1 - big, big ? 'strong' : null);
  },
  dmz(G, ctx, c, { p, q, r, trust, add }) {
    const mine = near2(G, p, c.z), danger = near2(G, q, c.z) <= 1 ? SC.filter(s => G.own[s] === p && NEAR[c.z].has(s)).length : 0;
    const want = Math.max(ctx.pot[p].A[c.z] || 0, ctx.pot[p].F[c.z] || 0);
    add(danger * 1.1);
    add(mine <= 1 ? -Math.min(want, 9) * .22 : -.1, 'wants');
    add(r.w * .012, 'grudge');
    add(trust * .02, 'distrust');
    add(mine === 0 ? -3 : 0, 'there');
    add(.7 + (G.temper[p] === 'dove' ? .8 : 0));
    add(N[c.z].sc ? -2 : 0, 'wants');
  },
  claim(G, ctx, c, { p, q, r, M, add }) {
    const mine = near2(G, p, c.z);
    if (c.a === p) { // p gives it up
      let x = mine <= 1 ? 5.2 : mine === 2 ? 2.8 : .4;
      if (G.own[c.z] === q) x *= .35;
      if (G.own[c.z] === p) x = 15;
      if (M.foe[p] === q) x += 1;
      add(-x, G.own[c.z] === p ? 'mine' : 'price');
    } else { // p is given a free hand
      const theirs = near2(G, q, c.z);
      let x = theirs > 2 ? .2 : mine <= 1 ? 4.4 : mine === 2 ? 2.4 : .4;
      if (G.own[c.z] === p) x = theirs <= 1 ? 2 : .8;
      if (G.own[c.z] === q) x = mine <= 1 ? 9 : 5;
      add(x * (.35 + .65 * r.t / 100));
    }
  },
  sup(G, ctx, c, a) { return c.a === a.p ? giveHelp(G, ctx, c, a) : getHelp(G, ctx, c, a); }
};
const there = (ctx, c) => c.d ? ctx.at[c.d] : null; // whoever stands where the help is aimed
const aimedAt = (G, ctx, c) => { const w = there(ctx, c); return c.d ? (w && w.p) || G.own[c.d] || null : null; };
const joint = (G, p, q, x) => !!x && G.deals.some(d => live(G, d) && d.k === 'war' && d.x === x && between(d, p, q));
function giveHelp(G, ctx, c, { p, q, T, M, trust, big, add, no }) { // p is asked to lend a unit
  const u = ctx.at[c.u], w = there(ctx, c);
  if (!u || u.p !== p) return no(-9, 'cannot');
  if ((c.d && G.own[c.d] === p) || (w && w.p === p)) return no(-20, 'mine');
  const order = { k: 'S', s: c.s, d: c.d };
  if (AI.breaks(G, p, u, order, ctx.at).some(d => d.k !== 'sup' && other(d, p) !== q)) add(-2 - 5 * T.loy, 'bound');
  // What p loses by tying this unit down, if q does as it says
  const seen = ctx.W || (ctx.W = {});
  if (!seen[p]) {
    const worlds = AI.imagine(G, ctx, p).slice(0, 8);
    seen[p] = { worlds, best: Math.max(...ctx.H[p].map(o => AI.rate(G, ctx, p, o, worlds))) };
  }
  const i = ctx.by[q].findIndex(x => base(x.l) === c.s);
  const helped = seen[p].worlds.map(x => {
    const set = { ...x };
    if (set[q] && i >= 0 && c.d) {
      const un = ctx.by[q][i];
      set[q] = set[q].slice();
      set[q][i] = { k: 'M', d: E.adj(un.t, un.l).find(l => base(l) === c.d) || c.d };
    }
    return set;
  });
  let best = -1e9;
  for (let n = 0; n < 4; n++) best = Math.max(best, AI.rate(G, ctx, p, AI.draft(G, ctx, p, ctx.pot[p], true, 1, { [c.u]: order }), helped));
  add(clamp((best - seen[p].best) * .45, -6, 4), 'need');
  add(M.aff[p][q] * 3.2, 'grudge');
  add(trust * .03, 'distrust');
  add(-.5 - big, big ? 'strong' : null);
  if (w && M.foe[p] === w.p) add(1.5);
  if (joint(G, p, q, aimedAt(G, ctx, c))) add(TUNE.joint);
}
function getHelp(G, ctx, c, { p, r, add, no }) { // p would be given the help of a unit
  const u = ctx.at[c.u], w = there(ctx, c);
  if (!u || u.p !== c.a) return no(-9, 'cannot');
  const foes = c.d ? (ctx.reach[c.d] || 0) - (ctx.reachBy[p][c.d] || 0) + (w ? 1 : 0) : (ctx.pot[p].thr[c.s] || 0);
  add((foes > 0 ? 3.6 : 1) * (.35 + .65 * r.t / 100));
}

// The whole proposal, with a small mood of the day that is the same however often you ask
function jitter(G, p, q) {
  let h = Math.imul(turnNo(G) * 7 + p.charCodeAt(0) * 131 + q.charCodeAt(0) * 17 + (G.seed | 0), 2654435761);
  h ^= h >>> 15;
  return ((h >>> 0) % 1000) / 1000 - .5;
}
function consider(G, ctx, p, q, cl) {
  let v = jitter(G, p, q) * 1.2, why = [];
  if (stop(G, cl)) return { v: -30, why: 'enough', worst: -30 };
  for (const c of cl) {
    const x = value(G, ctx, p, c);
    v += x.v;
    why = why.concat(x.why);
  }
  why.sort((a, b) => a[0] - b[0]);
  return { v, why: why.length && why[0][0] < 0 ? why[0][1] : 'mood', worst: why[0] ? why[0][0] : 0 };
}
// Would p say yes while meaning no?
function bluff(G, ctx, p, q, v, share = 1) {
  if (v < -7) return false;
  const harm = ctx.M.foe[p] === q || ctx.M.aff[p][q] < -.1;
  return harm && rnd(G) < TEMPER[G.temper[p]].lie * (v > -4 ? 1 : .6) * share;
}
// Would p sign something it likes with fingers crossed?
const reserve = (G, ctx, p, q, share = 1) => rnd(G) < share * TEMPER[G.temper[p]].lie * (ctx.M.foe[p] === q ? TUNE.crossed.foe : ctx.M.want[p][q] > .5 ? TUNE.crossed.want : TUNE.crossed.other);

/* ---------- signing and ending ---------- */
// liars: the letters of those who sign without meaning it. words: what the other side said, shown again if it breaks.
// Signs nothing at all if a limit stands in the way.
function sign(G, cl, liars = '', words) {
  const t = turnNo(G), end = (G.year - 1901 + 1) * 2 + 1, made = [];
  if (cl.some(c => c.k === 'war')) cl = cl.filter(c => c.k !== 'pact'); // a joint war is a pact and more
  const fresh = cl.filter(c => !exists(G, c));
  if (stop(G, fresh)) return made;
  for (const c of fresh) {
    const d = { ...c, id: ++G.nid, since: t, until: c.k === 'sup' ? t : end, turn: t, liar: liars || undefined };
    if (typeof words === 'string' && words) d.q = words;
    if (c.k === 'sup' && liars.includes(c.a)) d.sincere = false;
    if (c.k === 'war') for (const old of G.deals) if (live(G, old) && isTreaty(old) && between(old, c.a, c.b)) { old.dead = 1; old.replaced = d.id; }
    G.deals.push(d);
    made.push(d);
    if (isTreaty(d) || d.a === G.me || d.b === G.me) log(G, { k: 'signed', ...record(d), liar: d.liar });
  }
  G.stamp = (G.stamp || 0) + 1;
  return made;
}
// The honest way out: said before the orders are opened, and binding until they are
function renounce(G, d, by) {
  if (d.notice || !live(G, d)) return;
  d.notice = by;
  d.until = turnNo(G);
  shift(G, other(d, by), by, -9, -7);
  G.stamp = (G.stamp || 0) + 1;
}

/* ---------- what p would like from q ---------- */
// Empty places both sides could walk into
const border = (G, p, q) => D.IDS.filter(z => !N[z].sc && near2(G, p, z) <= 1 && near2(G, q, z) <= 1 && !G.units.some(u => base(u.l) === z));
// Units of `giver` able to back one order of `taker`
function supports(G, ctx, giver, taker, order, unit) {
  const to = order.k === 'M' ? base(order.d) : base(unit.l);
  return ctx.by[giver].filter(u => REACH[u.t][u.l].has(to) && base(u.l) !== to)
    .map(u => ({ k: 'sup', a: giver, b: taker, u: base(u.l), s: base(unit.l), d: order.k === 'M' ? to : null }));
}
// Help from q for the moves p has in mind, where somebody could be in the way
function helpWanted(G, ctx, p, q) {
  const out = [];
  if (!ctx.top || !ctx.top[p]) return out;
  ctx.by[p].forEach((u, i) => {
    const o = ctx.top[p][i];
    if (o.k !== 'M' || o.via) return;
    const d = base(o.d), w = ctx.at[d];
    if ((w && w.p === q) || G.own[d] === q) return;
    const rivals = (ctx.reach[d] || 0) - (ctx.reachBy[p][d] || 0) - (ctx.reachBy[q][d] || 0) + (w ? 1 : 0);
    if (rivals <= 0) return;
    const c = supports(G, ctx, q, p, o, u).find(c => !exists(G, c) && !spoken(G, c));
    if (c) out.push([c]);
  });
  return out;
}
function wishes(G, ctx, p, q) {
  const out = [], M = ctx.M, foe = M.foe[p];
  const touch = M.near[p][q] + M.near[q][p] > 0 || border(G, p, q).length > 0;
  const war = { k: 'war', a: p, b: q, x: foe }, pact = { k: 'pact', a: p, b: q };
  if (foe && foe !== q && M.near[q][foe] > 0 && M.want[p][foe] > .6 && !stop(G, [war])) out.push([war]);
  if (touch && !stop(G, [pact])) out.push([pact]);
  const empty = border(G, p, q).filter(z => !exists(G, { k: 'dmz', a: p, b: q, z }))
    .map(z => ({ z, w: SC.filter(s => G.own[s] === p && NEAR[z].has(s)).length + rnd(G) * .5 })).sort((a, b) => b.w - a.w)[0];
  if (empty && empty.w >= 1) out.push([{ k: 'dmz', a: p, b: q, z: empty.z }]);
  return foe !== q ? out.concat(helpWanted(G, ctx, p, q)) : out;
}
// What p could ask of q on top of these clauses, with its worth to p and how much it asks of q
function extras(G, ctx, p, q, cl) {
  const opts = [], have = new Set(cl.map(key));
  const push = (c, cost) => {
    if (have.has(key(c)) || exists(G, c) || stop(G, cl.concat(c))) return;
    const x = value(G, ctx, p, c).v;
    if (x > .3) opts.push({ c, x, cost });
  };
  if (!hasPact(G, p, q) && !cl.some(isTreaty)) push({ k: 'pact', a: p, b: q }, 1);
  border(G, p, q).slice(0, 8).forEach(z => push({ k: 'dmz', a: p, b: q, z }, 1.2));
  SC.filter(z => G.own[z] !== q && near2(G, p, z) <= 2 && near2(G, q, z) <= 2 && !(G.own[z] === p && near2(G, q, z) > 1))
    .forEach(z => push({ k: 'claim', a: q, b: p, z }, G.own[z] === p ? 1 : 2.6));
  const foe = ctx.M.foe[p];
  if (foe && foe !== q && ctx.M.near[q][foe] > 0) push({ k: 'war', a: p, b: q, x: foe }, 2);
  if (ctx.top && ctx.top[p]) ctx.by[p].forEach((u, i) => {
    const o = ctx.top[p][i], w = o.k === 'M' && ctx.at[base(o.d)];
    if (o.k === 'M' && !o.via && G.own[base(o.d)] !== q && !(w && w.p === q)) supports(G, ctx, q, p, o, u).slice(0, 1).forEach(c => push(c, 2));
  });
  return opts;
}
// Something p could add to make a bad deal acceptable: the cheapest that is enough, or two that are enough together
function counter(G, ctx, p, q, cl, v) {
  const opts = extras(G, ctx, p, q, cl);
  const fit = opts.filter(o => v + o.x >= 0).sort((a, b) => a.cost - b.cost || a.x - b.x);
  if (fit.length) return [fit[0].c];
  opts.sort((a, b) => b.x - a.x);
  for (let i = 0; i < opts.length; i++) for (let j = i + 1; j < opts.length; j++) {
    const two = [opts[i].c, opts[j].c];
    if (two[0].k !== two[1].k && v + opts[i].x + opts[j].x >= 0 && !stop(G, cl.concat(two))) return two;
  }
  return null;
}

/* ---------- the computer governments dealing with one another ---------- */
function backroom(G, ctx, me) {
  const news = [], pairs = [], first = turnNo(G) === 0; // before you have written a word, each keeps one of its two places free
  for (const p of POWERS) for (const q of POWERS) if (p !== q && p !== me && q !== me && E.alive(G, p) && E.alive(G, q)) pairs.push([p, q]);
  pairs.sort(() => rnd(G) - .5);
  for (const [p, q] of pairs) {
    if (rnd(G) < .6) continue; // not everybody writes to everybody every season
    for (const cl of wishes(G, ctx, p, q).slice(0, 3)) {
      if (first && cl.some(isTreaty) && (partners(G, p).length || partners(G, q).length)) continue;
      const a = consider(G, ctx, p, q, cl).v, b = consider(G, ctx, q, p, cl).v;
      const la = a < 0 && bluff(G, ctx, p, q, a), lb = b < 0 && bluff(G, ctx, q, p, b);
      if ((a < 0 && !la) || (b < 0 && !lb)) continue;
      const liars = (la || reserve(G, ctx, p, q) ? p : '') + (lb || reserve(G, ctx, q, p) ? q : '');
      const heard = rnd(G) < TUNE.paper;
      for (const d of sign(G, cl, liars)) if (d.k !== 'sup') news.push({ k: heard && isTreaty(d) ? 'treaty' : 'secret', d: d.id });
      break;
    }
  }
  // Those at war together arrange who backs whom against the enemy they named
  for (const [p, q] of pairs) {
    if (!G.deals.some(d => live(G, d) && d.k === 'war' && between(d, p, q))) continue;
    const cl = helpWanted(G, ctx, p, q).find(([c]) => joint(G, p, q, aimedAt(G, ctx, c)) && consider(G, ctx, q, p, [c]).v >= 0);
    if (cl) sign(G, cl);
  }
  // An honest leader who means to attack says so first
  for (const p of POWERS) {
    if (p === me || !E.alive(G, p) || TEMPER[G.temper[p]].loy <= .8) continue;
    for (const d of dealsOf(G, p)) {
      const q = other(d, p);
      if (!isTreaty(d) || d.notice || (d.liar || '').includes(p) || d.since >= turnNo(G)) continue;
      if (ctx.M.foe[p] === q && ctx.M.want[p][q] > 2.4 && rnd(G) < .5) { renounce(G, d, p); news.push({ k: 'renounce', by: p, to: q, d: d.id }); }
    }
  }
  return news;
}
// How p feels about q: warmth from -100 to 100, trust from 0 to 100
function shift(G, p, q, w, t) {
  if (p === q || !G.rel[p]) return;
  const r = G.rel[p][q];
  r.w = clamp(r.w + (w || 0), -100, 100);
  r.t = clamp(r.t + (t || 0), 0, 100);
}

/* ---------- after the orders are opened ---------- */
// Why a leader broke a treaty: r is the kind of reason, z the open centre if that was it, why the sentence.
// The player needs no explanation of the player's own doings.
function reasons(G, units, orders, at, hits) {
  const out = {}, big = hits.filter(h => isTreaty(h.d) && h.by !== G.me);
  if (!big.length) return out;
  const ctx = { M: AI.mood(G), at, reachBy: {} };
  POWERS.forEach(p => ctx.reachBy[p] = {});
  for (const u of units) for (const x of REACH[u.t][u.l]) ctx.reachBy[u.p][x] = (ctx.reachBy[u.p][x] || 0) + 1;
  for (const { d, by } of big) {
    const to = other(d, by), you = to === G.me;
    const into = orders.filter((o, i) => units[i].p === by && AI.attacks(G, to, o, at)).map(o => base(o.d));
    const r = AI.reason(G, ctx, by, to, into) || { k: (d.liar || '').includes(by) ? 'false' : G.last && G.year === G.last && G.season === 'F' ? 'last' : 'none' };
    out[d.id + by] = { r: r.k, z: r.z, why: WHY[r.k](G, by, to, you, r) };
  }
  return out;
}
const WHY = {
  door: (G, by, to, you, r) => `${you ? 'You' : sh(to)} left ${nm(r.z)} open.`,
  score(G, by, to, you) {
    const old = (G.log || []).filter(e => (e.k === 'broken' && e.by === to && e.to === by) || (e.k === 'taken' && e.by === to && e.from === by)).pop();
    if (!old) return `${sh(by)} had a score to settle with ${you ? 'you' : sh(to)}.`;
    const y = 1901 + (old.t >> 1) === G.year ? 'this spring' : 1901 + (old.t >> 1);
    return you ? `${sh(by)} had not forgiven ${y}.` : `${sh(by)} had not forgiven ${sh(to)} for ${y}.`;
  },
  big: (G, by, to, you, r) => you ? `You had ${r.n} centres, and ${sh(by)} was afraid of you.` : `${sh(to)} had ${r.n} centres, and ${sh(by)} was afraid of that.`,
  false: (G, by) => `${sh(by)} never meant to keep it.`,
  last: (G, by) => `It was the last season, and ${sh(by)} had no next year to fear.`, // see TUNE.lastAutumn
  none: () => 'Nobody saw it coming.'
};
function aftermath(G, units, orders, R) {
  const news = [], at = AI.mapAt(units), now = turnNo(G), venge = p => TEMPER[G.temper[p]].venge;
  // Every signature broken, once for each breaker, with the first unit that did it
  const hit = new Map();
  units.forEach((u, i) => {
    for (const d of AI.breaks(G, u.p, u, orders[i], at)) if (!hit.has(d.id + u.p)) hit.set(d.id + u.p, { d, by: u.p, u: base(u.l), o: orders[i] });
  });
  const why = reasons(G, units, orders, at, [...hit.values()]); // before anybody's feelings change
  for (const { d, by, u, o } of hit.values()) {
    const to = other(d, by), big = isTreaty(d), lie = by === G.me && d.id === G.lie; // lie: the Editor says they struck first
    d.dead = 1;
    d.broken = (d.broken || '') + by;
    G.rep[by].broke++;
    shift(G, to, by, (d.k === 'sup' ? -14 : -26) * venge(to), d.k === 'sup' ? -24 : -42);
    if (big) {
      G.rep[by].tb = (G.rep[by].tb || 0) + 1;
      if (!lie) (G.bar || (G.bar = {}))[by] = now + TUNE.bar;
    }
    if (!lie) for (const r of POWERS) if (r !== by && r !== to) shift(G, r, by, 0, big ? TUNE.heard : TUNE.rumour);
    news.push({ k: 'betray', by, to, d: d.id, u, o, ...why[d.id + by], ...(lie ? { lie: 1 } : {}) });
    if (big || by === G.me || to === G.me) log(G, { k: 'broken', ...record(d), by, to, lie: lie ? 1 : undefined, why: (why[d.id + by] || {}).r });
  }
  G.lie = 0; // the Editor's story covers one season
  // Attacks and help, treaty or no treaty
  units.forEach((u, i) => {
    const o = orders[i], p = u.p, z = (o.k === 'M' || o.k === 'S') && o.d ? base(o.d) : null;
    if (z) {
      const w = at[z], v = (w && w.p !== p && w.p) || (G.own[z] && G.own[z] !== p && G.own[z]); // whom this order hurts
      if (v && !(o.k === 'S' && at[o.s] && at[o.s].p === v)) {
        shift(G, v, p, (o.k === 'M' ? -7 : -4) * venge(v), -3);
        for (const d of dealsOf(G, p)) if (d.k === 'war' && d.x === v) { d['did' + p] = 1; shift(G, other(d, p), p, 3, 2); }
      }
    }
    if (o.k === 'S' && at[o.s] && at[o.s].p !== p && R.ok[i]) {
      shift(G, at[o.s].p, p, 9, 5);
      news.push({ k: 'help', by: p, to: at[o.s].p, s: o.s, d: z });
    }
    if (R.by[i] >= 0 && units[R.by[i]].p !== p) shift(G, p, units[R.by[i]].p, -11 * venge(p), -4);
  });
  for (const d of G.deals) {
    if (d.dead) continue;
    if (d.k === 'sup' && d.turn === now) { // done as promised
      d.dead = 1;
      d.kept = 1;
      G.rep[d.a].kept++;
      shift(G, d.b, d.a, 5, 8);
      news.push({ k: 'kept', by: d.a, to: d.b, d: d.id });
    } else if (d.notice) { // ended honestly: it has bound for the last time
      d.dead = 1;
      d.ended = d.notice;
      if (isTreaty(d)) log(G, { k: 'ended', ...record(d), by: d.notice });
    }
  }
  return news;
}
// Autumn is over: treaties that ran their course, and old feelings fading
function yearEnd(G) {
  const news = [], end = turnNo(G);
  for (const d of G.deals) {
    if (!live(G, d) || d.k === 'sup') continue;
    shift(G, d.a, d.b, 2, 3);
    shift(G, d.b, d.a, 2, 3);
    if (d.until > end) continue;
    d.dead = 1;
    d.kept = 1;
    G.rep[d.a].kept++;
    G.rep[d.b].kept++;
    if (d.k === 'war') for (const p of [d.a, d.b]) if (!d['did' + p]) shift(G, other(d, p), p, -8, -9); // signed up for a war and never came
    news.push({ k: 'lapse', d: d.id });
  }
  for (const p of POWERS) for (const q of POWERS) if (p !== q) G.rel[p][q].w *= .86;
  G.deals = G.deals.filter(d => !d.dead || d.until >= end - 6);
  return news;
}
function captured(G, list) {
  for (const c of list) {
    if (!c.from) continue;
    shift(G, c.from, c.to, -14 * TEMPER[G.temper[c.from]].venge, -5);
    log(G, { k: 'taken', z: c.sc, by: c.to, from: c.from });
  }
}

/* ---------- the diary ---------- */
// Read by the ending. Only ever added to, and it carries its own facts, because old deals are thrown away.
const log = (G, e) => { if (G.log) G.log.push({ t: turnNo(G), ...e }); };
const record = d => ({ d: d.id, what: d.k, a: d.a, b: d.b, x: d.x, z: d.z || d.d || undefined });
// Which signatures bear on p now. Orders that were read ahead of time go stale when this changes.
const sig = (G, p) => JSON.stringify(G.deals.filter(d => live(G, d) && (d.a === p || d.b === p)).map(d => d.id));

/* ---------- for the page ---------- */
// Your centres that somebody could take: more of their units can reach one than yours, counting one of yours standing in it.
// The most exposed comes first.
function doors(G, orders) {
  const me = G.me, out = [];
  const units = !orders ? G.units : G.units.map(u => {
    const o = u.p === me && orders[base(u.l)];
    return o && o.k === 'M' ? { p: me, t: u.t, l: o.d } : u;
  });
  for (const z of SC) {
    if (G.own[z] !== me) continue;
    const n = {};
    for (const u of units) if (base(u.l) === z || REACH[u.t][u.l].has(z)) n[u.p] = (n[u.p] || 0) + 1;
    let by = null;
    for (const p in n) if (p !== me && (!by || n[p] > n[by])) by = p;
    const gap = by ? n[by] - (n[me] || 0) : 0;
    if (gap > 0) out.push({ z, by, gap, x: orders ? `This leaves ${nm(z)} open to ${sh(by)}.` : `${nm(z)} is open to ${sh(by)}.` });
  }
  return out.sort((a, b) => b.gap - a.gap || (D.homeOf[b.z] === me) - (D.homeOf[a.z] === me));
}
// What a set of clauses agreed with p means for you
function terms(G, cl, p) {
  const me = G.me, lasting = cl.some(c => c.k !== 'sup'), offers = [], price = [], zs = new Set();
  for (const c of cl) {
    // What only you give, and an empty place that comes with something bigger
    const yours = ((c.k === 'claim' || c.k === 'sup') && c.a === me) || (c.k === 'dmz' && c !== cl[0] && isTreaty(cl[0]));
    (yours ? price : offers).push(talk().clause(G, c, me) + '.');
    [c.z, c.d || c.s, c.u].forEach(z => { if (z) zs.add(z); });
  }
  return {
    until: lasting ? `The end of ${G.year + 1}` : 'This season only',
    offers, price, zs: [...zs], treaty: cl.some(isTreaty),
    clash: clashes(G, cl, p), stop: stop(G, cl)
  };
}
// Where it runs against something you have already promised, abroad or at home
function clashes(G, cl, p) {
  const me = G.me, a = G.home && G.hb && G.hb.now && G.hb.now.st === 'open' ? G.hb.now : null, out = new Set(), at = AI.mapAt(G.units);
  const places = a && a.k === 'take' ? a.zs.map(nm) : [], or = places.length > 1 ? places.slice(0, -1).join(', ') + ' or ' + places[places.length - 1] : places[0];
  for (const c of cl) {
    const help = c.k === 'sup' && c.a === me, foe = c.k === 'war' ? c.x : help ? aimedAt(G, { at }, c) : null;
    if (foe && foe !== p && hasPact(G, me, foe)) out.add(`You have a treaty with ${sh(foe)}. This asks you to attack ${sh(foe)}.`);
    if (!a) continue;
    if (a.k === 'peace' && foe === a.p) out.add(`You promised the Banker not to attack ${sh(foe)}.`);
    if (a.k === 'stop' && help && p === a.p) out.add(`You promised the Editor to stop ${sh(p)}. This helps ${sh(p)}.`);
    if (a.k !== 'take') continue;
    const theirs = isTreaty(c) ? a.zs.filter(z => G.own[z] === p) : [];
    if (theirs.length) out.add(`You promised the General ${or}. ${nm(theirs[0])} is ${sh(p)}’s.`);
    if (a.zs.includes(c.z) && (c.k === 'dmz' || (c.k === 'claim' && c.a === me))) out.add(`You promised the General ${or}. This gives up ${nm(c.z)}.`);
  }
  return [...out];
}
const BREAKS = {
  pact: (d, q) => `Breaks your treaty with ${sh(q)}.`,
  war: (d, q) => `Breaks your treaty with ${sh(q)}.`,
  dmz: (d, q) => `Breaks your promise to ${sh(q)} to stay out of ${talk().the(d.z)}.`,
  claim: (d, q) => `Breaks your promise to leave ${nm(d.z)} to ${sh(q)}.`,
  sup: (d, q) => d.d ? `Breaks your promise to back ${sh(q)} into ${talk().the(d.d)}.` : `Breaks your promise to help ${sh(q)} hold ${talk().the(d.s)}.`
};
// Which of your signatures these orders break, treaties first
function broken(G, orders) {
  const at = AI.mapAt(G.units), hit = new Map();
  for (const u of G.units) if (u.p === G.me) for (const d of AI.breaks(G, G.me, u, (orders || {})[base(u.l)] || E.HOLD, at)) hit.set(d.id, d);
  return [...hit.values()].map(d => { const to = other(d, G.me); return { d: d.id, to, treaty: isTreaty(d), x: BREAKS[d.k](d, to) }; }).sort((a, b) => b.treaty - a.treaty);
}

root.Dip = {
  TUNE, treaties, barred, terms, broken, doors, stop, isTreaty, partners, sig, log,
  reserve, value, consider, bluff, sign, wishes, extras, counter, backroom, border, supports, renounce, aftermath, yearEnd, captured, shift, exists, key, near2
};
if (typeof module !== 'undefined' && module.exports) module.exports = root.Dip;
})(typeof self !== 'undefined' ? self : globalThis);

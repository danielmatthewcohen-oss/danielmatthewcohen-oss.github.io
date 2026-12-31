// The rival governments: how they plan orders, what they want, whom they trust, and when they turn on you.
// They never look at the player's written orders. They guess, exactly as you do.
//
// What the other files use:
//   rnd(G), pick(G, list)            chance, kept inside the game, so a saved game carries on the same way
//   turnNo, live, dealsOf, hasPact, other     looking things up among the signatures
//   attacks(G, q, o, at)             does order o attack q?          breaks(G, p, u, o, at)   which signatures it breaks
//   mood(G), frontier(G)             who wants what, who presses on whom
//   context, expectations            the season as everybody sees it    tune   after feelings change
//   reason(G, ctx, p, q, into)       why p attacks q there, or null     price  what breaking its word would cost p
//   loyalWorth(G, ctx, p)            what the map is worth to p while its treaties stand
//   decide(G, ctx, p), planAll       orders for one government, for all of them
//   builds, disbands, retreat        winter and retreats
(function (root) {
'use strict';
const D = root.D || require('./data.js'), E = root.E || require('./engine.js');
const { N, SC, POWERS, P, NEAR, homeOf } = D, { base, adj, REACH } = E;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), PI = {}; POWERS.forEach((p, i) => PI[p] = i);
// Seeded randomness, kept inside the game so a saved game carries on the same way
function rnd(G) { let t = G.rs = (G.rs + 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const pick = (G, a) => a[Math.floor(rnd(G) * a.length)];

const TEMPER = {
  honest: { name: 'Honourable', what: 'Keeps a signature even when it hurts. Remembers everyone who did not.', loy: .92, agg: .4, lie: .05, venge: 1.1 },
  oppor: { name: 'Opportunist', what: 'Friendly until a door is left unlocked.', loy: .32, agg: .65, lie: .4, venge: .7 },
  cautious: { name: 'Cautious', what: 'Fears encirclement. Signs readily, attacks late.', loy: .68, agg: .25, lie: .2, venge: .9 },
  hawk: { name: 'Hawk', what: 'Respects strength and wants a war, preferably with somebody weak.', loy: .5, agg: .95, lie: .25, venge: 1 },
  schemer: { name: 'Schemer', what: 'Will agree to anything. Read the orders, not the letters.', loy: .15, agg: .55, lie: .8, venge: .6 },
  venge: { name: 'Vindictive', what: 'A loyal friend and a tireless enemy. Never forgets a slight.', loy: .72, agg: .55, lie: .2, venge: 2 },
  dove: { name: 'Conciliator', what: 'Prefers conferences to cannon, until nobody turns up.', loy: .82, agg: .22, lie: .1, venge: .6 }
};
const LEVEL = { easy: { K: 8, S: 5, climb: 0, noise: 6, it: 14 }, normal: { K: 16, S: 12, climb: 1, noise: 1, it: 32 }, hard: { K: 24, S: 20, climb: 3, noise: .1, it: 44 } };

// Every number that may be tuned here, and what it is for
const TUNE = {
  // Breaking a treaty costs a leader so much of the full price for that character: with a reason, by level, and without one.
  // Target: 1 to 1.5 treaties broken against the player in a game, 90% of them for a reason or signed falsely
  reason: { easy: .4, normal: .03, hard: .02 },
  noReason: 1.5,
  false: .3,         // breaking a signature that was never meant
  falseWhy: .5,      // the same with a reason besides, or for a promise of support
  lastAutumn: .4,    // times the price in the last autumn, when there is no next year to answer for
  help: 2,           // times the price of an ordinary promise of support. Target: under 1.5 a game do not come, 85% of the honest ones kept
  score: -10,        // warmth below this is a grudge
  big: 7             // centres that frighten the others
};

/* ---------- treaties ---------- */
const turnNo = G => (G.year - 1901) * 2 + (G.season === 'F' ? 1 : 0);
const live = (G, d) => !d.dead && d.until >= turnNo(G);
const dealsOf = (G, p, q) => G.deals.filter(d => live(G, d) && (d.a === p || d.b === p) && (!q || d.a === q || d.b === q));
const hasPact = (G, p, q) => G.deals.some(d => live(G, d) && (d.k === 'pact' || d.k === 'war') && ((d.a === p && d.b === q) || (d.a === q && d.b === p)));
const other = (d, p) => d.a === p ? d.b : d.a;
// Does order o attack q? Moving onto its ground or its unit, or supporting anybody but q who does.
// Treaties, the Banker's promise and the tests all use this one answer. `own` is who owned what when the order was given.
function attacks(G, q, o, at, own = G.own) {
  if (!o || (o.k !== 'M' && o.k !== 'S') || !o.d) return false;
  const d = base(o.d), there = at[d];
  if (own[d] !== q && !(there && there.p === q)) return false;
  return o.k === 'M' || supBy(at, o) !== q;
}
// Which of p's signatures would an order break? (o is an order for unit u)
function breaks(G, p, u, o, at) {
  const out = []; if (!o) return out; const d = (o.k === 'M' || o.k === 'S') && o.d ? base(o.d) : null;
  for (const t of G.deals) {
    if (!live(G, t)) continue;
    if (t.k === 'sup') { if (t.a === p && t.u === base(u.l) && t.turn === turnNo(G) && !(o.k === 'S' && o.s === t.s && (o.d ? base(o.d) : null) === (t.d || null))) out.push(t); continue; }
    if (t.a !== p && t.b !== p || !d) continue; const q = other(t, p);
    if (t.k === 'dmz') { if (t.z === d && o.k === 'M') out.push(t); }
    else if (t.k === 'claim') { if (t.a === p && t.z === d && (o.k === 'M' || supBy(at, o) !== q)) out.push(t); }
    else if (t.k === 'pact' || t.k === 'war') { if (attacks(G, q, o, at)) out.push(t); }
  }
  return out;
}
const supBy = (at, o) => at[o.s] ? at[o.s].p : null;
const mapAt = units => { const at = {}; for (const u of units) at[base(u.l)] = u; return at; };

/* ---------- the board as each government sees it ---------- */
function frontier(G) { // how strongly each power presses on each other power
  const near = {}; for (const p of POWERS) { near[p] = {}; for (const q of POWERS) near[p][q] = 0; }
  for (const u of G.units) { const r = REACH[u.t][u.l]; for (const s of SC) { const o = G.own[s]; if (!o || o === u.p) continue; if (r.has(s)) near[u.p][o] += 1; else { let hit = false; for (const x of r) if (NEAR[x].has(s) && (N[x].type !== 's' || u.t === 'F')) { hit = true; break; } if (hit) near[u.p][o] += .3; } } }
  return near;
}
function mood(G) { // friend and foe, worked out afresh each turn from interest, memory and fear
  const near = frontier(G), cnt = {}, M = { near, cnt, aff: {}, foe: {}, want: {} }; POWERS.forEach(p => cnt[p] = E.count(G.own, p)); const top = Math.max(...POWERS.map(p => cnt[p]));
  for (const p of POWERS) {
    M.aff[p] = {}; M.want[p] = {}; const T = TEMPER[G.temper[p]]; let best = -1e9; M.foe[p] = null;
    for (const q of POWERS) { if (q === p) continue; if (!E.alive(G, q)) { M.aff[p][q] = 0; continue; } const r = G.rel[p][q];
      const lead = Math.max(0, cnt[q] - 8) * .55 + (cnt[q] === top && cnt[q] >= 9 ? .8 : 0), weak = cnt[q] <= 3 ? .5 : 0, gap = near[p][q];
      const want = Math.min(gap, 4) * .55 * (.6 + T.agg) + weak * (gap > 0 ? 1 : 0) + lead * (cnt[p] >= cnt[q] ? 0 : 1) - r.w * (r.w < 0 ? .028 * T.venge : .014) - (hasPact(G, p, q) ? .3 + 1.1 * T.loy : 0) + (near[q][p] > 1 ? .3 : 0) + (near[p][q] > 1 && near[q][p] < .7 ? .35 + T.agg * .5 : 0) + (gap + near[q][p] > 0 ? .4 : -1.2);
      M.want[p][q] = want; if (want > best) { best = want; M.foe[p] = q; }
    }
    for (const q of POWERS) { if (q === p || !E.alive(G, q)) continue; const r = G.rel[p][q]; let a = r.w / 130 + (hasPact(G, p, q) ? .22 : 0) + (G.deals.some(d => live(G, d) && d.k === 'war' && ((d.a === p && d.b === q) || (d.a === q && d.b === p))) ? .2 : 0) - (M.foe[p] === q ? .45 : 0); if (cnt[q] >= 10 && cnt[q] > cnt[p]) a -= (cnt[q] - 9) * .14; M.aff[p][q] = clamp(a, -1, .85); }
  }
  return M;
}
// What each supply centre is worth to p, and from there every space. honour: leave out what p has signed away, unless
// tempted(deal, partner, centre) says that p is after it all the same.
function worth(G, M, p, honour, tempted) {
  const v = {}, c = M.cnt[p]; const thr = {}; for (const u of G.units) if (u.p !== p) { const w = clamp(.75 - (M.aff[p][u.p] || 0), .15, 1.5); for (const x of REACH[u.t][u.l]) if (G.own[x] === p) thr[x] = (thr[x] || 0) + w; }
  const at = mapAt(G.units);
  for (const s of SC) { const o = G.own[s]; if (o === p) v[s] = 1.5 + Math.min(3, thr[s] || 0) * 2 + (homeOf[s] === p ? .8 : 0); else if (!o) v[s] = 11; else { let x = 10 * (1 - .45 * M.aff[p][o]); if (at[s] && at[s].p === o) x *= .8; if (M.cnt[o] <= 2) x *= 1.1; if (c >= 13) x *= 1.2; v[s] = x; } }
  if (honour) for (const d of G.deals) if (live(G, d) && (d.a === p || d.b === p)) { const q = other(d, p); if (d.k === 'pact' || d.k === 'war') { for (const s of SC) if (G.own[s] === q && !(tempted && tempted(d, q, s))) v[s] = 0; } else if (d.k === 'claim' && d.a === p) v[d.z] = 0; }
  const spread = g => { let cur = {}; const k = Object.keys(g); for (const l of k) cur[l] = v[base(l)] || 0; for (let i = 0; i < 6; i++) { const nx = {}; for (const l of k) { let m = 0, s = 0; for (const x of g[l]) { const y = cur[x] || 0; s += y; if (y > m) m = y; } nx[l] = (v[base(l)] || 0) + .5 * m + .035 * s; } cur = nx; } return cur; };
  return { v, thr, A: spread(D.ARMY), F: spread(D.FLEET) };
}

/* ---------- drafting a set of orders ---------- */
function soft(G, opts, T) { let m = -1e9, s = 0; for (const o of opts) if (o.w > m) m = o.w; for (const o of opts) s += o.e = Math.exp((o.w - m) / T); let r = rnd(G) * s; for (const o of opts) if ((r -= o.e) <= 0) return o; return opts[opts.length - 1]; }
function draft(G, ctx, p, pot, honour, T, fixed) {
  const mine = ctx.by[p], at = ctx.at, out = {}, taken = {}, going = {}, ord = mine.slice(), fall = G.season === 'F'; for (let i = ord.length - 1; i > 0; i--) { const j = Math.floor(rnd(G) * (i + 1)); [ord[i], ord[j]] = [ord[j], ord[i]]; }
  const put = (u, o) => { out[base(u.l)] = o; if (o.k === 'M') { taken[base(o.d)] = u; going[base(u.l)] = 1; } else if (o.k !== 'M') taken[base(u.l)] = u; };
  if (fixed) for (const u of mine) if (fixed[base(u.l)]) put(u, fixed[base(u.l)]);
  if (rnd(G) < .55) for (const u of ord) { // convoys first, as they tie up fleets
    if (u.t !== 'A' || out[base(u.l)] || N[base(u.l)].type !== 'c') continue; const own = mine.filter(x => x.t === 'F' && !out[base(x.l)]); if (!own.length) continue;
    const ct = E.convoyTargets(own, u.l), here = pot.A[u.l]; let best = null, bw = here + 1; for (const d in ct) { if (REACH.A[u.l].has(d) || taken[d] || (at[d] && at[d].p === p)) continue; if (honour && breaks(G, p, u, { k: 'M', d }, at).length) continue; const w = pot.A[d] - ct[d].length * 1.5 + rnd(G) * 5; if (w > bw) { bw = w; best = d; } }
    if (best) { put(u, { k: 'M', d: best, via: true }); for (const s of ct[best]) put(at[s], { k: 'C', s: base(u.l), d: best }); }
  }
  for (const u of ord) {
    const b = base(u.l); if (out[b]) continue; const pt = pot[u.t], opts = [], sit = N[b].sc && G.own[b] !== p ? (fall ? 11 : 4) : 0, guard = G.own[b] === p ? Math.min(2.5, pot.thr[b] || 0) * (fall ? 3 : 1.6) : 0;
    if (!taken[b] || taken[b] === u) opts.push({ o: { k: 'H' }, w: pt[u.l] * .82 + sit + guard });
    for (const d of adj(u.t, u.l)) { const db = base(d); if (taken[db]) continue; const w = at[db]; if (w && w.p === p && !going[db] && out[db]) continue; if (honour && breaks(G, p, u, { k: 'M', d }, at).length) continue; let x = pt[d]; if (w && w.p !== p) x -= 2.2; if (w && w.p === p && !out[db]) x -= 2.5; if (fall && N[db].sc && G.own[db] !== p) x += 4; opts.push({ o: { k: 'M', d }, w: x }); }
    for (const x of mine) { const xb = base(x.l), o = out[xb]; if (x === u) continue; // stand behind a colleague
      if (o && o.k === 'M' && REACH[u.t][u.l].has(base(o.d))) { const db = base(o.d), foes = (ctx.reach[db] || 0) - (ctx.reachBy[p][db] || 0) + (at[db] && at[db].p !== p ? 1.4 : 0); if (foes > 0 && !(honour && breaks(G, p, u, { k: 'S', s: xb, d: db }, at).length)) opts.push({ o: { k: 'S', s: xb, d: db }, w: pot[x.t][o.d] * .72 + Math.min(foes, 3) * 1.6 + guard * .6 + sit * .8 }); }
      else if (o && o.k !== 'M' && REACH[u.t][u.l].has(xb) && G.own[xb] === p && pot.thr[xb] > .8) opts.push({ o: { k: 'S', s: xb, d: null }, w: pt[u.l] * .6 + pot.thr[xb] * 3 + guard * .6 + sit * .8 }); }
    put(u, opts.length ? soft(G, opts, T).o : { k: 'H' });
  }
  for (const u of mine) { const o = out[base(u.l)]; if (o.k !== 'M') continue; const w = at[base(o.d)]; if (w && w.p === p && out[base(w.l)].k !== 'M' && !(fixed && fixed[base(u.l)])) out[base(u.l)] = REACH[u.t][u.l].has(base(w.l)) ? { k: 'S', s: base(w.l), d: null } : { k: 'H' }; }
  return mine.map(u => out[base(u.l)]);
}

/* ---------- how good is a position? ---------- */
const SCI = SC.map(s => E.IX[s]), TOSC = { A: [], F: [] }; for (const t of ['A', 'F']) E.LOCS.forEach(l => TOSC[t].push([...REACH[t][l]].filter(x => N[x].sc).map(x => E.IX[x]))); const occ = new Int8Array(75), press = new Int32Array(75), { kind, lo, dl, loc, own, by } = E.B;
function score(ctx, set, s) { // plays one turn out and gives every power a number
  const n = E.solve(ctx.units, join(ctx, set)), fall = ctx.fall; s.fill(0); occ.fill(-1); press.fill(0);
  for (let k = 0; k < n; k++) { const i = own[k]; if (by[k] >= 0) { s[i] -= 1; continue; } const l = kind[k] === 1 && lo[k] ? dl[k] : loc[k]; occ[E.LB[l]] = i; s[i] += 2 + ctx.place[k][l]; for (const x of ctx.tosc[k][l]) press[x] += 1 << (i * 4); }
  for (let c = 0; c < SCI.length; c++) {
    const x = SCI[c], u = occ[x], o = ctx.own[c], pr = press[x], i = fall && u >= 0 ? u : o;
    if (i >= 0) { s[i] += 10; if (pr) { const H = ctx.hos[i]; let foes = 0; for (let j = 0; j < 7; j++) if (j !== i) { const m = pr >> (j * 4) & 15; if (m) foes += m * H[j]; } const g = (pr >> (i * 4) & 15) + (u === i ? 1 : 0); if (foes > g) s[i] -= Math.min(4, (foes - g) * (fall ? 1.6 : 2.4)); } }
    if (!fall && u >= 0 && u !== o) { s[u] += 6; if (o >= 0) s[o] -= 6; }
  } return s;
}
const util = (ctx, p, s) => { const c = ctx.co[p]; let u = 0; for (let j = 0; j < 7; j++) u += c[j] * s[j]; return u; };
const tune = (G, ctx) => { // the numbers score() reads, refreshed whenever friendships change
  POWERS.forEach((p, i) => { ctx.hos[i] = POWERS.map(q => q === p ? 0 : clamp(.7 - .7 * (ctx.M.aff[p][q] || 0), .1, 1.1)); ctx.co[p] = POWERS.map(q => q === p ? 1 : (ctx.M.aff[p][q] || 0) * .22); });
  const tab = {}; ctx.place = G.units.map(u => tab[u.p + u.t] || (tab[u.p + u.t] = Float64Array.from(E.LOCS, l => .32 * Math.min(20, ctx.pot[u.p][u.t][l] || 0)))); ctx.own = SC.map(s => G.own[s] ? PI[G.own[s]] : -1); ctx.fall = G.season === 'F'; ctx.units = G.units; ctx.tosc = G.units.map(u => TOSC[u.t]);
};

function context(G, level) {
  const M = mood(G), at = mapAt(G.units), by = {}, reach = {}, reachBy = {}; POWERS.forEach(p => { by[p] = G.units.filter(u => u.p === p); reachBy[p] = {}; });
  for (const u of G.units) for (const x of REACH[u.t][u.l]) { reach[x] = (reach[x] || 0) + 1; reachBy[u.p][x] = (reachBy[u.p][x] || 0) + 1; }
  const ctx = { M, at, by, reach, reachBy, pot: {}, potF: {}, hos: [], co: {}, buf: [], slot: null, L: LEVEL[level || G.level] || LEVEL.normal, lv: G.lv && Object.fromEntries(POWERS.map(p => [p, LEVEL[G.lv[p]] || LEVEL.normal])), H: {}, F: {}, S: {} };
  POWERS.forEach((p, i) => { ctx.pot[p] = loyalWorth(G, ctx, p); ctx.potF[p] = worth(G, M, p, false); });
  { const k = {}; ctx.slot = G.units.map(u => k[u.p] = (k[u.p] === undefined ? 0 : k[u.p] + 1)); } tune(G, ctx); return ctx;
}
// Everyone's orders, joined up in the order the units are listed
const join = (ctx, set) => { const b = ctx.buf, U = ctx.units; for (let i = 0; i < U.length; i++) { const o = set[U[i].p]; b[i] = o ? o[ctx.slot[i]] : E.HOLD; } b.length = U.length; return b; };
const promised = (G, p, onlyTrue) => { const f = {}; for (const d of G.deals) if (d.k === 'sup' && live(G, d) && d.a === p && d.turn === turnNo(G) && (!onlyTrue || d.sincere !== false)) f[d.u] = { k: 'S', s: d.s, d: d.d || null }; return f; };

const helped = (G, ctx, p) => { const f = {}; for (const d of G.deals) if (d.k === 'sup' && live(G, d) && d.b === p && d.d && d.turn === turnNo(G)) { const u = ctx.at[d.s], l = u && u.p === p && adj(u.t, u.l).find(x => base(x) === d.d); if (l) f[d.s] = { k: 'M', d: l }; } return f; }; // moves of p that somebody has promised to help

// Step 1: a shared picture of what each side is likely to do if everyone keeps their word
function* expectations(G, ctx) {
  const rounds = ctx.lv ? Math.max(...POWERS.map(p => ctx.lv[p].it)) : ctx.L.it; const act = POWERS.filter(p => ctx.by[p].length);
  for (const p of act) { const fx = promised(G, p, false), wt = { ...fx, ...helped(G, ctx, p) }, seen = new Set(), c = ctx.H[p] = [], K = lvl(ctx, p).K; for (let i = 0; i < K * 2 && c.length < K; i++) { const o = draft(G, ctx, p, ctx.pot[p], true, 1 + (i % 4) * .8, i % 2 ? wt : fx), k = JSON.stringify(o); if (!seen.has(k)) { seen.add(k); c.push(o); } } }
  const reg = {}, avg = {}; act.forEach(p => { reg[p] = new Float64Array(ctx.H[p].length); avg[p] = new Float64Array(ctx.H[p].length); }); const s = new Float64Array(7);
  const draw = p => { const r = reg[p]; let t = 0; for (const x of r) if (x > 0) t += x; if (!t) return Math.floor(rnd(G) * r.length); let z = rnd(G) * t; for (let i = 0; i < r.length; i++) if (r[i] > 0 && (z -= r[i]) <= 0) return i; return 0; };
  for (let it = 0; it < rounds; it++) {
    const now = {}, set = {}; act.forEach(p => { now[p] = draw(p); set[p] = ctx.H[p][now[p]]; avg[p][now[p]] += it + 1; });
    for (const p of act) { const u = []; for (const c of ctx.H[p]) { set[p] = c; u.push(util(ctx, p, score(ctx, set, s))); } set[p] = ctx.H[p][now[p]]; const b = u[now[p]]; for (let i = 0; i < u.length; i++) reg[p][i] = Math.max(0, reg[p][i] * .95 + u[i] - b); }
    if (it % 4 === 3) yield;
  }
  act.forEach(p => { const t = avg[p].reduce((a, b) => a + b, 0) || 1; ctx.S[p] = Array.from(avg[p], x => x / t); }); ctx.act = act;
}
const sampleFrom = (G, w, c) => { let r = rnd(G); for (let i = 0; i < c.length; i++) if ((r -= w[i]) <= 0) return c[i]; return c[c.length - 1]; };
function freeSet(G, ctx, p) { return ctx.F[p] || (ctx.F[p] = Array.from({ length: Math.ceil(lvl(ctx, p).K * .7) }, (_, i) => draft(G, ctx, p, ctx.potF[p], false, 1 + (i % 3) * .8, null))); }
// What p imagines the others doing, given how far it trusts each of them
// How good p is: the level of the game, or its own in a game that is only watched (G.lv)
const lvl = (ctx, p) => (ctx.lv && ctx.lv[p]) || ctx.L;
function imagine(G, ctx, p) {
  const out = []; for (let i = 0; i < lvl(ctx, p).S; i++) { const set = {}; for (const q of ctx.act) { if (q === p) continue; const t = G.rel[p][q].t / 100, bound = dealsOf(G, p, q).length > 0; set[q] = !bound || rnd(G) < .35 + .65 * t ? sampleFrom(G, ctx.S[q], ctx.H[q]) : freeSet(G, ctx, q)[Math.floor(rnd(G) * freeSet(G, ctx, q).length)]; } out.push(set); } return out;
}
const rate = (G, ctx, p, o, worlds) => { let t = 0; const s = ctx.tmp || (ctx.tmp = new Float64Array(7)); for (const w of worlds) { w[p] = o; t += util(ctx, p, score(ctx, w, s)); } return t / worlds.length; };
// The three things that make a leader turn on a treaty partner. All of them can be seen on the board or in the letters.
//   door   q has a centre that p could take            score   p holds a grudge against q            big   q is ahead of everybody
// Centres of q that more of p's units can reach than q's, counting one of q's standing there
const openTo = (G, ctx, p, q) => SC.filter(z => G.own[z] === q && (ctx.reachBy[p][z] || 0) > (ctx.reachBy[q][z] || 0) + (ctx.at[z] && ctx.at[z].p === q ? 1 : 0));
// A reason to turn on q wherever it is, or null
function quarrel(G, ctx, p, q) {
  const { M } = ctx, top = Math.max(...POWERS.map(x => M.cnt[x]));
  if (G.rel[p][q].w < TUNE.score) return { k: 'score' };
  return M.cnt[q] >= TUNE.big && M.cnt[q] === top && M.cnt[q] > M.cnt[p] ? { k: 'big', n: M.cnt[q] } : null;
}
// Why p attacks q in the places `into`, or null. An open door is a reason only for going through that door.
function reason(G, ctx, p, q, into) {
  const z = openTo(G, ctx, p, q).find(z => into.includes(z));
  return z ? { k: 'door', z } : quarrel(G, ctx, p, q);
}
// What the map is worth to p while its treaties stand. A partner's centres count for nothing, with the same exceptions as
// in the price: a treaty p never meant, a quarrel, or an open door. Without them p would never walk towards what it is after.
function loyalWorth(G, ctx, p) {
  const all = new Map();
  return worth(G, ctx.M, p, true, (d, q, z) => {
    if (!all.has(q)) all.set(q, { any: !!quarrel(G, ctx, p, q), open: openTo(G, ctx, p, q) });
    return (d.liar || '').includes(p) || all.get(q).any || all.get(q).open.includes(z);
  });
}
// What it costs p, in its own eyes, to break the promises these orders break
function price(G, ctx, p, orders) {
  const loy = TEMPER[G.temper[p]].loy, hit = new Map(), known = ctx.why || (ctx.why = {});
  ctx.by[p].forEach((u, i) => breaks(G, p, u, orders[i], ctx.at).forEach(d => {
    if (!hit.has(d.id)) hit.set(d.id, { d, into: [] });
    if (orders[i].d) hit.get(d.id).into.push(base(orders[i].d));
  }));
  let c = 0;
  for (const { d, into } of hit.values()) {
    const q = other(d, p), help = d.k === 'sup', lied = (d.liar || '').includes(p);
    const { any, open } = known[p + q] || (known[p + q] = { any: !!quarrel(G, ctx, p, q), open: openTo(G, ctx, p, q) });
    const why = any || into.some(z => open.includes(z));
    if (lied) { c += help || why ? TUNE.falseWhy : TUNE.false; continue; }
    const word = help ? (1.5 + 4 * loy) * TUNE.help : (1.8 + 10.5 * loy + Math.max(0, G.rel[p][q].w) * .05) * (why ? TUNE.reason[(G.lv && G.lv[p]) || G.level] || TUNE.reason.normal : TUNE.noReason);
    const end = G.last && G.year === G.last && G.season === 'F' ? TUNE.lastAutumn : 1;
    c += word * end * (ctx.M.cnt[p] >= 14 ? .25 : 1); // within sight of victory nobody counts the cost
  }
  return { c, hit: [...hit.values()].map(h => h.d) };
}
// Step 2: one government settles its orders
function decide(G, ctx, p, opt = {}) {
  const worlds = imagine(G, ctx, p), fx = promised(G, p, true), pool = []; const add = (o) => { const pr = price(G, ctx, p, o); pool.push({ o, r: rate(G, ctx, p, o, worlds) - pr.c + rnd(G) * lvl(ctx, p).noise, hit: pr.hit }); };
  const lied = G.deals.some(d => live(G, d) && (d.liar || '').includes(p)); ctx.H[p].forEach(o => add(o)); if (!opt.loyal && (rnd(G) < .9)) freeSet(G, ctx, p).forEach(o => add(o)); if (Object.keys(fx).length) for (let i = 0; i < 5; i++) add(draft(G, ctx, p, ctx.pot[p], true, 1.2, fx));
  if (lied) for (let i = 0; i < 6; i++) add(draft(G, ctx, p, ctx.potF[p], false, 1.2, null));
  pool.sort((a, b) => b.r - a.r); let best = pool[0];
  for (let k = 0; k < lvl(ctx, p).climb; k++) { // then improve it one unit at a time, including help for friends
    const cur = best.o.slice(); let br = best.r, any = false;
    ctx.by[p].forEach((u, i) => { const b = base(u.l), alts = [{ k: 'H' }]; for (const d of adj(u.t, u.l)) alts.push({ k: 'M', d }); ctx.by[p].forEach((x, j) => { if (j === i) return; const o = cur[j], t = o.k === 'M' ? base(o.d) : base(x.l); if (REACH[u.t][u.l].has(t)) alts.push({ k: 'S', s: base(x.l), d: o.k === 'M' ? t : null }); });
      for (const q of ctx.act) if (q !== p && ctx.M.aff[p][q] > .3 && ctx.top && ctx.top[q]) ctx.by[q].forEach((x, j) => { const o = ctx.top[q][j], t = o.k === 'M' ? base(o.d) : base(x.l); if (t !== b && REACH[u.t][u.l].has(t) && !(ctx.at[t] && ctx.at[t].p === p) && G.own[t] !== p) alts.push({ k: 'S', s: base(x.l), d: o.k === 'M' ? t : null }); });
      if (cur[i].k === 'C' || (cur[i].k === 'M' && cur[i].via)) return; alts.sort(() => rnd(G) - .5); for (const o of alts.slice(0, 12)) { if (E.same(o, cur[i])) continue; const keep = cur[i]; cur[i] = o; const pr = price(G, ctx, p, cur), r = rate(G, ctx, p, cur, worlds) - pr.c; if (r > br + .15) { br = r; best = { o: cur.slice(), r, hit: pr.hit }; any = true; } else cur[i] = keep; } });
    if (!any) break;
  }
  return best;
}
// Orders for every computer government. A generator, so the page stays alive while they think.
function* planAll(G, me, given) {
  const ctx = context(G); yield* expectations(G, ctx); ctx.top = {}; ctx.act.forEach(p => { let b = 0; ctx.S[p].forEach((x, i) => { if (x > ctx.S[p][b]) b = i; }); ctx.top[p] = ctx.H[p][b]; });
  const plan = {}; for (const p of ctx.act) { if (p === me) continue; if (given && given[p]) { plan[p] = given[p]; continue; } const d = decide(G, ctx, p); plan[p] = d.o; ctx.top[p] = d.o; yield p; }
  return { plan, ctx };
}
const run = g => { let r; while (!(r = g.next()).done); return r.value; };

/* ---------- winter and retreats ---------- */
const NAVY = { E: .7, F: .42, G: .3, I: .5, R: .28, T: .42, A: .15 };
function builds(G, p, n) { const ctx = context(G), pot = ctx.pot[p], out = [], sites = E.sites(G, p); let f = G.units.filter(u => u.p === p && u.t === 'F').length, t = G.units.filter(u => u.p === p).length;
  while (n > 0 && sites.length) { let b = null; for (const s of sites) { const L = E.buildLocs(s); for (const k of ['A', 'F']) for (const l of L[k]) { const w = (pot[k][l] || 0) * .8 + (k === 'F' ? 1 : -1) * 9 * (NAVY[p] - (f + (k === 'F' ? .5 : 0)) / (t + 1)) + (pot.thr[s] || 0) * 1.5 + rnd(G); if (!b || w > b.w) b = { w, p, t: k, l, s }; } } out.push({ p, t: b.t, l: b.l }); sites.splice(sites.indexOf(b.s), 1); if (b.t === 'F') f++; t++; n--; } return out; }
function disbands(G, p, n) { const ctx = context(G), pot = ctx.pot[p]; return G.units.filter(u => u.p === p).map(u => ({ u, w: (pot[u.t][u.l] || 0) + (N[base(u.l)].sc && G.own[base(u.l)] === p ? 4 + (pot.thr[base(u.l)] || 0) * 2 : 0) })).sort((a, b) => a.w - b.w).slice(0, n).map(x => x.u); }
function retreat(G, p, lost, opts) { if (!opts.length) return null; const pot = context(G).pot[p]; return opts.map(d => ({ d, w: (pot[lost.t][d] || 0) + (N[base(d)].sc && G.own[base(d)] !== p ? (G.season === 'F' ? 9 : 4) : 0) })).sort((a, b) => b.w - a.w)[0].d; }

root.AI = { TUNE, reason, tune, TEMPER, LEVEL, rnd, pick, clamp, turnNo, live, dealsOf, hasPact, other, attacks, breaks, mapAt, mood, worth, context, expectations, planAll, decide, imagine, rate, price, loyalWorth, run, builds, disbands, retreat, join, promised, draft, frontier };
if (typeof module !== 'undefined' && module.exports) module.exports = root.AI;
})(typeof self !== 'undefined' ? self : globalThis);

// Bargaining: what a treaty is worth to each government, what it asks for in return, and what a broken word costs.
(function (root) {
'use strict';
const D = root.D || require('./data.js'), E = root.E || require('./engine.js'), AI = root.AI || require('./ai.js');
const { N, SC, POWERS, P, NEAR } = D, { base, REACH } = E, { TEMPER, clamp, rnd, turnNo, live, hasPact, dealsOf, other } = AI;
const near2 = (G, p, z) => { let m = 9; for (const u of G.units) if (u.p === p) { if (base(u.l) === z) return 0; const r = REACH[u.t][u.l]; if (r.has(z)) m = Math.min(m, 1); else if (m > 2) for (const x of r) if (NEAR[x].has(z) && (u.t === 'F' ? N[z].type !== 'l' : N[x].type !== 's')) { m = 2; break; } } return m; };
const key = c => [c.k, c.k === 'claim' || c.k === 'sup' ? c.a + c.b : [c.a, c.b].sort().join(''), c.x || '', c.z || '', c.u || '', c.s || '', c.d || ''].join(':');
const exists = (G, c) => G.deals.some(d => live(G, d) && key(d) === key(c) && (d.k !== 'sup' || d.turn === turnNo(G)));

/* ---------- what one clause is worth to p ---------- */
function value(G, ctx, p, c) {
  const q = other(c, p), r = G.rel[p][q], T = TEMPER[G.temper[p]], M = ctx.M, why = []; let v = 0; const add = (x, k) => { v += x; if (k) why.push([x, k]); };
  const tr = (r.t - 50), big = M.cnt[q] >= 10 && M.cnt[q] > M.cnt[p] ? (M.cnt[q] - 9) * 1.2 : 0;
  if (c.k === 'pact') {
    if (hasPact(G, p, q)) return { v: 0, why }; add(r.w * .03, 'grudge'); add(tr * .045, 'distrust'); add(Math.min(M.near[q][p], 4) * .9); add(-Math.min(M.near[p][q], 4) * (.3 + T.agg * .8), 'tempted'); add(M.foe[p] === q ? -3.4 - T.agg : .8, 'foe'); add(-big, 'strong');
    let pr = 0; for (const x of POWERS) if (x !== p && x !== q && M.aff[p][x] < 0) pr += M.near[x][p]; add(Math.min(pr, 5) * .3); { const k = POWERS.filter(x => x !== p && x !== q && M.near[p][x] + M.near[x][p] > 0 && E.alive(G, x)), free = k.filter(x => !hasPact(G, p, x)).length; add(free === 0 ? -2.6 : free === 1 ? -.9 - T.agg : 0, 'enough'); add(-.8 * Math.max(0, POWERS.filter(x => x !== q && x !== p && hasPact(G, q, x)).length - 2), 'cheap'); } if (G.temper[p] === 'dove') add(1.5); if (G.temper[p] === 'cautious') add(.8);
  } else if (c.k === 'war') {
    if (!E.alive(G, c.x)) return { v: -9, why: [[-9, 'gone']] }; add(M.want[p][c.x] * 1.1, 'nowar'); add(M.foe[p] === c.x ? 2.6 : 0); add(hasPact(G, p, c.x) ? -2 - 3.5 * T.loy : 0, 'bound'); add(r.w * .015, 'grudge'); add(tr * .025, 'distrust'); add(M.near[q][c.x] > 0 ? .5 : -1.6, 'useless'); add(M.near[p][c.x] > 0 ? .4 : -1.4, 'far'); add(M.foe[p] === q ? -4 : 0, 'foe'); add(-1 - big, big ? 'strong' : null);
  } else if (c.k === 'dmz') {
    const danger = near2(G, q, c.z) <= 1 ? SC.filter(s => G.own[s] === p && NEAR[c.z].has(s)).length : 0; const d = near2(G, p, c.z), want = Math.max(ctx.pot[p].A[c.z] || 0, ctx.pot[p].F[c.z] || 0); add(danger * 1.1); add(d <= 1 ? -Math.min(want, 9) * .22 : -.1, 'wants'); add(r.w * .012, 'grudge'); add(tr * .02, 'distrust'); add(d === 0 ? -3 : 0, 'there'); add(.7 + (G.temper[p] === 'dove' ? .8 : 0)); add(N[c.z].sc ? -2 : 0, 'wants');
  } else if (c.k === 'claim') {
    if (c.a === p) { const d = near2(G, p, c.z); let x = d <= 1 ? 5.2 : d === 2 ? 2.8 : .4; if (G.own[c.z] === q) x *= .35; if (G.own[c.z] === p) x = 15; if (M.foe[p] === q) x += 1; add(-x, G.own[c.z] === p ? 'mine' : 'price'); }
    else { const d = near2(G, q, c.z), m = near2(G, p, c.z); let x = d > 2 ? .2 : m <= 1 ? 4.4 : m === 2 ? 2.4 : .4; if (G.own[c.z] === p) x = d <= 1 ? 2 : .8; if (G.own[c.z] === q) x = m <= 1 ? 9 : 5; add(x * (.35 + .65 * r.t / 100)); }
  } else if (c.k === 'sup') {
    const u = ctx.at[c.u]; if (!u || u.p !== c.a) return { v: -9, why: [[-9, 'cannot']] };
    if (c.a === p) {
      const w = c.d ? ctx.at[c.d] : null; if ((c.d && G.own[c.d] === p) || (w && w.p === p)) return { v: -20, why: [[-20, 'mine']] };
      const bk = AI.breaks(G, p, u, { k: 'S', s: c.s, d: c.d }, ctx.at).filter(d => d.k !== 'sup' && other(d, p) !== q); if (bk.length) add(-2 - 5 * T.loy, 'bound');
      const W = ctx.W = ctx.W || {}, me = W[p] = W[p] || (() => { const w = AI.imagine(G, ctx, p).slice(0, 8); return { w, best: Math.max(...ctx.H[p].map(o => AI.rate(G, ctx, p, o, w))) }; })();
      const fx = { [c.u]: { k: 'S', s: c.s, d: c.d } }, bi = ctx.by[q].findIndex(x => base(x.l) === c.s); const ws = me.w.map(x => { const o = { ...x }; if (o[q] && bi >= 0 && c.d) { o[q] = o[q].slice(); const un = ctx.by[q][bi]; const dl = E.adj(un.t, un.l).find(l => base(l) === c.d) || c.d; o[q][bi] = { k: 'M', d: dl }; } return o; });
      let b = -1e9; for (let i = 0; i < 4; i++) b = Math.max(b, AI.rate(G, ctx, p, AI.draft(G, ctx, p, ctx.pot[p], true, 1, fx), ws)); add(clamp((b - me.best) * .45, -6, 4), 'need'); add(M.aff[p][q] * 3.2, 'grudge'); add(tr * .03, 'distrust'); add(-.5 - big, big ? 'strong' : null); if (w && M.foe[p] === w.p) add(1.5);
    } else { const w = c.d ? ctx.at[c.d] : null, foes = c.d ? (ctx.reach[c.d] || 0) - (ctx.reachBy[p][c.d] || 0) + (w ? 1 : 0) : (ctx.pot[p].thr[c.s] || 0); add((foes > 0 ? 3.6 : 1) * (.35 + .65 * r.t / 100)); }
  }
  return { v, why };
}
const jitter = (G, p, q) => { let h = Math.imul(turnNo(G) * 7 + p.charCodeAt(0) * 131 + q.charCodeAt(0) * 17 + (G.seed | 0), 2654435761); h ^= h >>> 15; return ((h >>> 0) % 1000) / 1000 - .5; };
function consider(G, ctx, p, q, cl) { let v = jitter(G, p, q) * 1.2, why = []; for (const c of cl) { const x = value(G, ctx, p, c); v += x.v; why = why.concat(x.why); } why.sort((a, b) => a[0] - b[0]); return { v, why: why.length && why[0][0] < 0 ? why[0][1] : 'mood', worst: why[0] ? why[0][0] : 0 }; }
// Would p say yes while meaning no?
function bluff(G, ctx, p, q, v) { const T = TEMPER[G.temper[p]]; if (v < -7) return false; const wantsHarm = ctx.M.foe[p] === q || ctx.M.aff[p][q] < -.1; return wantsHarm && rnd(G) < T.lie * (v > -4 ? 1 : .6); }

const reserve = (G, ctx, p, q) => rnd(G) < TEMPER[G.temper[p]].lie * (ctx.M.foe[p] === q ? .9 : ctx.M.want[p][q] > .5 ? .4 : .08); // signs with fingers crossed
function sign(G, cl, liars = '', pub = false) {
  const t = turnNo(G), end = (G.year - 1901 + 1) * 2 + 1, made = []; for (const c of cl) { if (exists(G, c)) continue; const d = { ...c, id: ++G.nid, since: t, until: c.k === 'sup' ? t : end, turn: t, pub, liar: liars || undefined }; if (c.k === 'sup' && liars.includes(c.a)) d.sincere = false; G.deals.push(d); made.push(d); } G.stamp = (G.stamp || 0) + 1; return made;
}

/* ---------- what p would like from q ---------- */
function border(G, p, q) { return D.IDS.filter(z => !N[z].sc && near2(G, p, z) <= 1 && near2(G, q, z) <= 1 && !ctxAt(G, z)); }
const ctxAt = (G, z) => G.units.some(u => base(u.l) === z);
function supports(G, ctx, giver, taker, order, unit) { // units of `giver` able to back one order of `taker`
  const t = order.k === 'M' ? base(order.d) : base(unit.l); return ctx.by[giver].filter(u => REACH[u.t][u.l].has(t) && base(u.l) !== t).map(u => ({ k: 'sup', a: giver, b: taker, u: base(u.l), s: base(unit.l), d: order.k === 'M' ? t : null }));
}
function wishes(G, ctx, p, q) {
  const out = [], M = ctx.M, foe = M.foe[p]; const nb = M.near[p][q] + M.near[q][p] > 0 || border(G, p, q).length > 0;
  if (foe && foe !== q && M.near[q][foe] > 0 && M.want[p][foe] > .6 && !exists(G, { k: 'war', a: p, b: q, x: foe })) out.push([{ k: 'war', a: p, b: q, x: foe }]);
  if (nb && !hasPact(G, p, q)) out.push([{ k: 'pact', a: p, b: q }]);
  const z = border(G, p, q).filter(z => !exists(G, { k: 'dmz', a: p, b: q, z })).map(z => ({ z, w: SC.filter(s => G.own[s] === p && NEAR[z].has(s)).length + rnd(G) * .5 })).sort((a, b) => b.w - a.w)[0]; if (z && z.w >= 1) out.push([{ k: 'dmz', a: p, b: q, z: z.z }]);
  if (ctx.top && ctx.top[p] && foe !== q) ctx.by[p].forEach((u, i) => { const o = ctx.top[p][i]; if (o.k !== 'M' || o.via) return; const d = base(o.d), w = ctx.at[d]; if ((w && w.p === q) || G.own[d] === q) return; if ((ctx.reach[d] || 0) - (ctx.reachBy[p][d] || 0) - (ctx.reachBy[q][d] || 0) + (w ? 1 : 0) <= 0) return; const s = supports(G, ctx, q, p, o, u).filter(c => !exists(G, c))[0]; if (s) out.push([s]); });
  return out;
}
// Something p could add to make a bad deal acceptable
function counter(G, ctx, p, q, cl, v) {
  const opts = [], have = new Set(cl.map(key)), push = (c, cost) => { if (have.has(key(c)) || exists(G, c)) return; const x = value(G, ctx, p, c).v; if (x > .3) opts.push({ c, x, cost }); };
  if (!hasPact(G, p, q) && !cl.some(c => c.k === 'pact' || c.k === 'war')) push({ k: 'pact', a: p, b: q }, 1);
  border(G, p, q).slice(0, 8).forEach(z => push({ k: 'dmz', a: p, b: q, z }, 1.2)); SC.filter(z => G.own[z] !== q && near2(G, p, z) <= 2 && near2(G, q, z) <= 2 && !(G.own[z] === p && near2(G, q, z) > 1)).forEach(z => push({ k: 'claim', a: q, b: p, z }, G.own[z] === p ? 1 : 2.6));
  if (ctx.M.foe[p] && ctx.M.foe[p] !== q && ctx.M.near[q][ctx.M.foe[p]] > 0) push({ k: 'war', a: p, b: q, x: ctx.M.foe[p] }, 2);
  if (ctx.top && ctx.top[p]) ctx.by[p].forEach((u, i) => { const o = ctx.top[p][i]; if (o.k === 'M' && !o.via && G.own[base(o.d)] !== q && !(ctx.at[base(o.d)] && ctx.at[base(o.d)].p === q)) supports(G, ctx, q, p, o, u).slice(0, 1).forEach(c => push(c, 2)); });
  const fit = opts.filter(o => v + o.x >= 0).sort((a, b) => a.cost - b.cost || a.x - b.x); if (fit.length) return [fit[0].c]; opts.sort((a, b) => b.x - a.x); for (let i = 0; i < opts.length; i++) for (let j = i + 1; j < opts.length; j++) if (opts[i].c.k !== opts[j].c.k && v + opts[i].x + opts[j].x >= 0) return [opts[i].c, opts[j].c]; return null;
}
// The computer governments dealing with one another
function backroom(G, ctx, me) {
  const news = [], pairs = []; for (const p of POWERS) for (const q of POWERS) if (p !== q && p !== me && q !== me && E.alive(G, p) && E.alive(G, q)) pairs.push([p, q]); pairs.sort(() => rnd(G) - .5);
  for (const [p, q] of pairs) { if (rnd(G) < .6) continue; for (const cl of wishes(G, ctx, p, q).slice(0, 3)) { const a = consider(G, ctx, p, q, cl).v, b = consider(G, ctx, q, p, cl).v, la = a < 0 && bluff(G, ctx, p, q, a), lb = b < 0 && bluff(G, ctx, q, p, b); if ((a < 0 && !la) || (b < 0 && !lb)) continue; const pub = cl[0].k !== 'sup' && rnd(G) < .3, m = sign(G, cl, (la || reserve(G, ctx, p, q) ? p : '') + (lb || reserve(G, ctx, q, p) ? q : ''), pub); m.forEach(d => { if (d.k !== 'sup') news.push({ k: pub ? 'treaty' : 'secret', d: d.id }); }); break; } }
  for (const p of POWERS) if (p !== me && E.alive(G, p) && TEMPER[G.temper[p]].loy > .8) for (const d of dealsOf(G, p)) if ((d.k === 'pact' || d.k === 'war') && !(d.liar || '').includes(p)) { const q = other(d, p); if (ctx.M.foe[p] === q && ctx.M.want[p][q] > 2.4 && d.since < turnNo(G) && rnd(G) < .5) { renounce(G, d, p); news.push({ k: 'renounce', by: p, to: q, d: d.id }); } }
  return news;
}
const shift = (G, p, q, w, t) => { if (p === q || !G.rel[p]) return; const r = G.rel[p][q]; r.w = clamp(r.w + (w || 0), -100, 100); r.t = clamp(r.t + (t || 0), 0, 100); };
function renounce(G, d, by) { d.dead = 1; d.ended = by; const q = other(d, by); shift(G, q, by, -9, -7); G.stamp = (G.stamp || 0) + 1; }

/* ---------- after the orders are opened ---------- */
function aftermath(G, units, orders, R) {
  const news = [], at = AI.mapAt(units), hit = {}, tn = turnNo(G), T = p => TEMPER[G.temper[p]];
  units.forEach((u, i) => { for (const d of AI.breaks(G, u.p, u, orders[i], at)) (hit[d.id + u.p] = hit[d.id + u.p] || { d, by: u.p, u: base(u.l), o: orders[i] }); });
  for (const k in hit) { const { d, by, u, o } = hit[k], to = other(d, by), small = d.k === 'sup'; d.dead = 1; d.broken = (d.broken || '') + by; G.rep[by].broke++; shift(G, to, by, (small ? -14 : -26) * T(to).venge, small ? -24 : -42); for (const r of POWERS) if (r !== by && r !== to) shift(G, r, by, 0, d.pub ? -13 : -6); news.push({ k: 'betray', by, to, d: d.id, u, o }); }
  units.forEach((u, i) => {
    const o = orders[i], p = u.p, tgt = (o.k === 'M' || o.k === 'S') && o.d ? base(o.d) : null;
    if (tgt) { const w = at[tgt], v = (w && w.p !== p && w.p) || (G.own[tgt] && G.own[tgt] !== p && G.own[tgt]); const friend = o.k === 'S' && at[o.s] && at[o.s].p === v; if (v && !friend) { shift(G, v, p, (o.k === 'M' ? -7 : -4) * T(v).venge, -3); for (const d of dealsOf(G, p)) if (d.k === 'war' && d.x === v) { d['did' + p] = 1; shift(G, other(d, p), p, 3, 2); } } }
    if (o.k === 'S' && at[o.s] && at[o.s].p !== p && R.ok[i]) { const q = at[o.s].p; shift(G, q, p, 9, 5); news.push({ k: 'help', by: p, to: q, s: o.s, d: tgt }); }
    if (R.by[i] >= 0) { const b = units[R.by[i]].p; if (b !== p) shift(G, p, b, -11 * T(p).venge, -4); }
  });
  for (const d of G.deals) if (d.k === 'sup' && d.turn === tn && !d.dead) { d.dead = 1; d.kept = 1; G.rep[d.a].kept++; shift(G, d.b, d.a, 5, 8); }
  return news;
}
function yearEnd(G) { const news = [], end = turnNo(G); for (const d of G.deals) { if (!live(G, d) || d.k === 'sup') continue; shift(G, d.a, d.b, 2, 3); shift(G, d.b, d.a, 2, 3); if (d.until <= end) { d.dead = 1; d.kept = 1; G.rep[d.a].kept++; G.rep[d.b].kept++; if (d.k === 'war') for (const p of [d.a, d.b]) if (!d['did' + p]) shift(G, other(d, p), p, -8, -9); news.push({ k: 'lapse', d: d.id }); } } for (const p of POWERS) for (const q of POWERS) if (p !== q) G.rel[p][q].w *= .86; G.deals = G.deals.filter(d => !d.dead || d.until >= end - 6); return news; }
function captured(G, list) { for (const c of list) if (c.from) shift(G, c.from, c.to, -14 * TEMPER[G.temper[c.from]].venge, -5); }
root.Dip = { reserve, value, consider, bluff, sign, wishes, counter, backroom, border, supports, renounce, aftermath, yearEnd, captured, shift, exists, key, near2 };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Dip;
})(typeof self !== 'undefined' ? self : globalThis);

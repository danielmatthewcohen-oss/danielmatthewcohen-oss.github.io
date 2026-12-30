// The rules: orders, adjudication, retreats, builds. No dice and no luck anywhere.
(function (root) {
'use strict';
const D = root.D || require('./data.js'), { N, ARMY, FLEET, COASTS, SC, POWERS, P, homeOf } = D;
const BASE = {}, IX = {}; D.IDS.forEach((id, i) => { BASE[id] = id; IX[id] = i; (COASTS[id] || []).forEach(c => { BASE[id + '/' + c] = id; IX[id + '/' + c] = i; }); });
const base = l => BASE[l], adj = (t, l) => (t === 'A' ? ARMY : FLEET)[l] || [];
const REACH = { A: {}, F: {} }; // provinces (coast ignored) a unit could step to
for (const t of ['A', 'F']) for (const l in BASE) REACH[t][l] = new Set(adj(t, l).map(base));
const SEATOUCH = {}; D.IDS.forEach(i => { if (N[i].type === 'c') { const s = new Set(); for (const l of [i, ...(COASTS[i] || []).map(c => i + '/' + c)]) adj('F', l).forEach(v => { if (N[base(v)].type === 's') s.add(base(v)); }); SEATOUCH[i] = [...s]; } });
const SEANEXT = {}; D.SEAS.forEach(s => SEANEXT[s] = FLEET[s].map(base).filter(v => N[v].type === 's'));

/* ---------- who wins each fight ----------
   Every order is narrowed between a worst case (lo) and a best case (hi) until both agree. What is left is
   either a convoy that would decide its own fate (it does not sail) or a ring of moves (everyone turns).
   All in small number tables, because the rivals try thousands of turns before writing one. */
const LI = {}, LB = [], LOCS = []; D.IDS.forEach(id => { LI[id] = LB.length; LB.push(LB.length); LOCS.push(id); }); D.IDS.forEach(id => (COASTS[id] || []).forEach(c => { LI[id + '/' + c] = LB.length; LB.push(IX[id]); LOCS.push(id + '/' + c); }));
const NL = LB.length, RP = { A: new Uint8Array(NL * 75), F: new Uint8Array(NL * 75) }, FF = new Uint8Array(NL * NL), TY = D.IDS.map(i => N[i].type), SEAI = D.IDS.map(i => N[i].type === 's' ? FLEET[i].map(base).filter(v => N[v].type === 's').map(v => IX[v]) : []), TOUCH = D.IDS.map(i => (SEATOUCH[i] || []).map(v => IX[v]));
for (const t of ['A', 'F']) LOCS.forEach((l, i) => adj(t, l).forEach(v => { RP[t][i * 75 + IX[v]] = 1; if (t === 'F') FF[i * NL + LI[v]] = 1; }));
const X = 64, B = {}; for (const k of ['kind', 'loc', 'src', 'dst', 'dl', 'tgt', 'cv', 'vd', 'cut', 'face', 'inway', 'nInto', 'hMove', 'nMove', 'hHold', 'nHold', 'hConv', 'nConv', 'own', 'by', 'stack']) B[k] = new Int16Array(X); B.lo = new Uint8Array(X); B.hi = new Uint8Array(X); B.at = new Int16Array(75); B.hInto = new Int16Array(75); B.sea = new Uint8Array(75);
const { kind, loc, src, dst, dl, tgt, cv, vd, cut, face, inway, nInto, hMove, nMove, hHold, nHold, hConv, nConv, own, by, stack, lo, hi, at, hInto, sea } = B; let nn = 0;
function path(i, best) {
  if (!cv[i]) return true; if (hConv[i] < 0) return false; const use = best ? hi : lo; let any = false; sea.fill(0); for (let c = hConv[i]; c >= 0; c = nConv[c]) if (use[c] && !cut[c]) { sea[src[c]] = 1; any = true; } if (!any) return false;
  const goal = TOUCH[dst[i]]; let n = 0; for (const s of TOUCH[src[i]]) if (sea[s] === 1) { sea[s] = 2; stack[n++] = s; } while (n) { const s = stack[--n]; if (goal.includes(s)) return true; for (const x of SEAI[s]) if (sea[x] === 1) { sea[x] = 2; stack[n++] = x; } } return false;
}
const backs = (h, nx, not, u) => { let c = 0; for (let s = h; s >= 0; s = nx[s]) if (u[s] && own[s] !== not) c++; return c; };
function judge(i, best) {
  const good = best ? hi : lo, poor = best ? lo : hi;
  if (kind[i] === 1) {
    if (!path(i, best)) return 0; const j = inway[i]; let a;
    if (j < 0 || (face[i] < 0 && kind[j] === 1 && good[j])) a = 1 + backs(hMove[i], nMove, -1, good); else if (own[j] === own[i]) return 0; else a = 1 + backs(hMove[i], nMove, own[j], good);
    if (face[i] >= 0) { if (a <= 1 + backs(hMove[face[i]], nMove, -1, poor)) return 0; } else if (j >= 0 && a <= (kind[j] === 1 ? (good[j] ? 0 : 1) : 1 + backs(hHold[j], nHold, -1, poor))) return 0;
    for (let k = hInto[dst[i]]; k >= 0; k = nInto[k]) if (k !== i && path(k, !best) && !(face[k] >= 0 && good[face[k]]) && a <= 1 + backs(hMove[k], nMove, -1, poor)) return 0; return 1;
  }
  if (vd[i]) return 0; const m = hInto[src[i]]; if (m < 0) return 1;
  if (kind[i] === 2) { for (let k = m; k >= 0; k = nInto[k]) { if (own[k] === own[i]) continue; if (src[k] === dst[i] ? poor[k] : path(k, !best)) return 0; } return 1; }
  for (let k = m; k >= 0; k = nInto[k]) if (poor[k]) return 0; return 1;
}
const PN = {}; POWERS.forEach((p, i) => PN[p] = i);
function solve(units, orders) { // leaves its answer in the tables: lo[i] is 1 if order i succeeded, by[i] is who dislodged unit i
  const n = nn = units.length; at.fill(-1); hInto.fill(-1);
  for (let i = 0; i < n; i++) { const u = units[i]; loc[i] = LI[u.l]; src[i] = LB[loc[i]]; own[i] = PN[u.p]; at[src[i]] = i; kind[i] = 0; dst[i] = tgt[i] = dl[i] = by[i] = hMove[i] = hHold[i] = hConv[i] = face[i] = inway[i] = -1; cv[i] = vd[i] = cut[i] = 0; lo[i] = 0; hi[i] = 1; }
  for (let i = 0; i < n; i++) {
    const o = orders[i]; if (!o || o.k === 'H') continue; const t = units[i].t, me = loc[i];
    if (o.k === 'M') { const L = LI[o.d]; if (L === undefined) continue; const d = LB[L]; if (d === src[i]) continue; const near = t === 'A' ? RP.A[me * 75 + d] : FF[me * NL + L]; if (t === 'A' && (o.via || !near) && TY[src[i]] === 'c' && TY[d] === 'c') { let has = !near; if (near) for (let k = 0; k < n && !has; k++) { const q = orders[k]; if (q && q.k === 'C' && TY[src[k]] === 's' && LI[q.s] === src[i] && LB[LI[q.d]] === d) has = true; } cv[i] = has ? 1 : 0; } else if (!near) continue; kind[i] = 1; dst[i] = d; dl[i] = t === 'A' ? d : L; }
    else { const s = LB[LI[o.s]], j = s === undefined ? -1 : at[s]; const d = o.d ? LB[LI[o.d]] : -1; if (o.k === 'S') { const g = d < 0 ? s : d; if (j < 0 || s === src[i] || g === src[i] || !RP[t][me * 75 + g]) { vd[i] = 1; continue; } kind[i] = 2; } else { if (t !== 'F' || TY[src[i]] !== 's' || j < 0 || units[j].t !== 'A') { vd[i] = 1; continue; } kind[i] = 3; } dst[i] = d; tgt[i] = j; }
  }
  for (let i = 0; i < n; i++) {
    if (kind[i] === 1) { nInto[i] = hInto[dst[i]]; hInto[dst[i]] = i; const j = inway[i] = at[dst[i]]; if (j >= 0 && kind[j] === 1 && dst[j] === src[i] && !cv[i] && !cv[j]) face[i] = j; }
    else if (kind[i] === 2) { const j = tgt[i]; if (dst[i] >= 0) { if (kind[j] === 1 && dst[j] === dst[i]) { nMove[i] = hMove[j]; hMove[j] = i; } else vd[i] = 1; } else if (kind[j] !== 1) { nHold[i] = hHold[j]; hHold[j] = i; } else vd[i] = 1; }
    else if (kind[i] === 3) { const j = tgt[i]; if (kind[j] === 1 && cv[j] && dst[j] === dst[i]) { nConv[i] = hConv[j]; hConv[j] = i; } }
  }
  for (;;) {
    let moved = true, open = false;
    while (moved) { moved = false; open = false; for (let i = 0; i < n; i++) if (lo[i] !== hi[i]) { if (kind[i] === 0) { hi[i] = 0; } else if (!judge(i, true)) { hi[i] = 0; moved = true; } else if (judge(i, false)) { lo[i] = 1; moved = true; } else open = true; } }
    if (!open) break; let c = false; for (let i = 0; i < n; i++) if (lo[i] !== hi[i] && kind[i] === 3 && !cut[i]) { cut[i] = 1; c = true; }
    if (!c) { let ring = false; for (let i = 0; i < n; i++) if (lo[i] !== hi[i] && kind[i] === 1) { lo[i] = 1; ring = true; } if (!ring) break; }
  }
  for (let i = 0; i < n; i++) if (kind[i] === 1 && lo[i]) { const j = at[dst[i]]; if (j >= 0 && !(kind[j] === 1 && lo[j])) by[j] = i; }
  return n;
}
function adjudicate(units, orders) {
  const n = solve(units, orders), out = { ok: Uint8Array.from(lo.subarray(0, n)), by: Int8Array.from(by.subarray(0, n)), after: [], lost: [], clash: {}, conv: [], void: [] };
  for (let i = 0; i < n; i++) { const u = units[i]; out.conv.push(!!cv[i]); out.void.push(!!vd[i]); if (kind[i] === 0 && !vd[i]) out.ok[i] = by[i] < 0 ? 1 : 0; if (by[i] >= 0) out.lost.push({ p: u.p, t: u.t, l: u.l, i, from: cv[by[i]] ? null : D.IDS[src[by[i]]] }); else out.after.push({ p: u.p, t: u.t, l: kind[i] === 1 && lo[i] ? LOCS[dl[i]] : u.l, i }); }
  for (let b = 0; b < 75; b++) { if (hInto[b] < 0) continue; let won = false, tried = false; for (let k = hInto[b]; k >= 0; k = nInto[k]) { if (lo[k]) won = true; else if (path(k, false)) tried = true; } const j = at[b]; if (!won && tried && (j < 0 || (kind[j] === 1 && lo[j]))) out.clash[D.IDS[b]] = 1; }
  return out;
}
const HOLD = { k: 'H' };

/* ---------- what a unit may do ---------- */
const moves = (t, l) => adj(t, l);
// coastal provinces an army could reach through the fleets now at sea
function convoyTargets(units, l) {
  const b = base(l); if (N[b].type !== 'c') return {}; const fl = {}; units.forEach(u => { if (u.t === 'F' && N[base(u.l)].type === 's') fl[base(u.l)] = u; }); const prev = {}, q = [], out = {};
  for (const s of SEATOUCH[b]) if (fl[s]) { prev[s] = null; q.push(s); }
  while (q.length) { const s = q.shift(); for (const x of FLEET[s].map(base)) { if (N[x].type === 's') { if (fl[x] && prev[x] === undefined) { prev[x] = s; q.push(x); } } else if (x !== b && !out[x]) { const p = []; let c = s; while (c) { p.unshift(c); c = prev[c]; } out[x] = p; } } } return out;
}
function retreats(lost, after, clash) { const occ = {}; after.forEach(u => occ[base(u.l)] = 1); return adj(lost.t, lost.l).filter(d => { const b = base(d); return !occ[b] && !clash[b] && b !== lost.from; }); }

/* ---------- the year ---------- */
function newGame() { const units = [], own = {}; SC.forEach(s => own[s] = null); POWERS.forEach(p => { P[p].start.forEach(x => { const [t, l] = x.split(' '); units.push({ p, t, l }); }); P[p].home.forEach(h => own[h] = p); }); return { year: 1901, season: 'S', units, own }; }
const count = (own, p) => { let c = 0; for (const s in own) if (own[s] === p) c++; return c; };
const alive = (g, p) => count(g.own, p) > 0 || g.units.some(u => u.p === p);
function capture(g) { const got = []; g.units.forEach(u => { const b = base(u.l); if (N[b].sc && g.own[b] !== u.p) { got.push({ sc: b, from: g.own[b], to: u.p }); g.own[b] = u.p; } }); return got; }
const need = (g, p) => count(g.own, p) - g.units.filter(u => u.p === p).length;
function sites(g, p) { const occ = {}; g.units.forEach(u => occ[base(u.l)] = 1); return P[p].home.filter(h => g.own[h] === p && !occ[h]); }
const buildLocs = h => ({ A: [h], F: N[h].type === 'l' ? [] : COASTS[h] ? COASTS[h].map(c => h + '/' + c) : [h] });
const uname = u => (u.t === 'A' ? 'Army' : 'Fleet') + ' ' + N[base(u.l)].name;
const same = (a, b) => a && b && a.k === b.k && (a.d || null) === (b.d || null) && (a.s || null) === (b.s || null);
root.E = { solve, B, LI, LB, LOCS, base, adj, REACH, SEATOUCH, SEANEXT, adjudicate, moves, convoyTargets, retreats, newGame, count, alive, capture, need, sites, buildLocs, uname, HOLD, same, IX };
if (typeof module !== 'undefined' && module.exports) module.exports = root.E;
})(typeof self !== 'undefined' ? self : globalThis);

'use strict';
/* Skyward — why a room is unhappy, what would fix it, what needs you first, and where a room would fit.
   Rules only: nothing here draws or touches the page, so it also runs in Node for tests. */

const calls1 = (n, one, many) => `${n.toLocaleString()} ${n === 1 ? one : many || one + 's'}`;
const nameOf = o => o.biz && (catOf(o.type) !== 'office' || o.occ) ? o.biz : o.type === 'stairs' ? 'Stairs' : o.type === 'escal' ? 'Escalator' : (SHAFTS[o.type] || TYPES[o.type]).name;
const spanName = s => `${flName(s.bot)} to ${flName(s.top)}`;
const waitWord = t => { const m = Math.max(1, Math.round(t / 6)); return calls1(m, 'minute'); }; // six ticks to a minute
const strandedNow = o => !!(o.noAccess && G.tick - o.noAccess < TPH * 3);
const leavesAt = o => typeof leaveLine === 'function' ? leaveLine(o) : 35; // tenants below this start packing
const heldType = t => !!(G.hold && G.hold[t]);

// ---------- elevators ----------
function shaftWait(s) { // how long people wait here on an ordinary trip, in minutes: today once enough have ridden, otherwise yesterday
  const a = s.wt || [0, 0], b = s.wy || [0, 0], q = a[1] >= 60 || !b[1] ? a : b; return { avg: q[1] ? q[0] / q[1] / 6 : 0, n: q[1] };
}
function shaftFix(s) { // the cheapest thing that shortens the queue here
  const S = SHAFTS[s.type];
  if (s.cars.length < 8) return { label: 'Add a car', cost: S.car, do: 'car', id: s.id };
  if (G.stars >= 5 && !s.fast && s.type !== 'service') return { label: 'Modernize it', cost: fastCost(s), do: 'fast', id: s.id };
  return { label: 'Build a second one', do: 'tool', type: s.type, id: s.id };
}
function reachFix(o) { // the shortest way to connect a floor nobody can get to
  let best = null, far = 99; if (!doorLobbies().length) return { label: 'Build a lobby', do: 'tool', type: 'lobby' };
  for (const s of shafts()) {
    if (s.type !== 'elev' || (o.f <= s.top && o.f >= s.bot)) continue; const up = o.f > s.top, n = up ? o.f - s.top : s.bot - o.f; if (n >= far || s.top - s.bot + 1 + n > spanOf(s.type) || o.f > G.top || route(0, s.bot) === null) continue;
    let ok = true; for (let k = 1; ok && k <= n; k++) for (let i = 0; i < 3; i++) { const f = up ? s.top + k : s.bot - k; if (!takesShaft(cell(f, s.x + i)) || (!cell(f, s.x + i) && !supported(f, s.x + i) && k === 1)) { ok = false; break; } }
    if (ok) { far = n; best = s; }
  }
  if (best) return { label: `Extend the elevator to ${flName(o.f)}`, cost: SHAFTS.elev.perFloor * far, do: 'reach', id: best.id, f: o.f };
  return { label: 'Build an elevator', do: 'tool', type: 'elev', id: o.id };
}

function slowLeg(o) { // the elevator on the way here with the most people waiting for each car, when no trip has been timed yet
  let best = null, most = 1.5; const L = route(0, o.f); if (!L) return null;
  for (const g of L) if (g.kind === 'e') for (const s of shafts()) if (s.type !== 'service' && serves(s, g.from) && serves(s, g.to)) { const v = Math.max(shaftWait(s).avg, s.nq / s.cars.length / 2); if (v > most) { most = v; best = s; } }
  return best;
}
const changes = o => (route(0, o.f) || []).filter(g => g.kind === 'e').length;

// ---------- one room ----------
function noisyOne(u) { // the neighbour making the most noise
  let best = null, most = 0; const at = (f, x, k) => { const c = cell(f, x), o = c > 0 && G.objs[c], n = o ? (LOUD[o.type] || 0) * k * (1 - .25 * (LINE_OF[o.type] === 'night' && o.up || 0)) : 0; if (n > most) { most = n; best = o; } };
  at(u.f, u.x - 1, 1); at(u.f, u.x + u.w, 1); for (let i = 0; i < u.w; i++) { at(u.f - 1, u.x + i, .8); at(u.f + 1, u.x + i, .8); } return best;
}
const cheaper = o => (o.tier || 0) < 2 && priced(o.type) ? { label: `Lower the price to ${TIERS[o.tier + 1]}`, do: 'tier', id: o.id, tier: o.tier + 1 } : null;
function roomWhy(o) { // what is costing this room its happiness, the biggest first
  const L = []; if (!o || o.ev == null) return L; const T = TYPES[o.type], add = (k, lost, text, fix, id) => L.push({ k, lost: Math.round(lost), text, fix: fix || undefined, id });
  if (o.fire) add('fire', 100, 'It is on fire', { label: 'Call the fire brigade', cost: engineCost(), do: 'engine' });
  if (o.broke || o.hurt) add('repair', 100, o.broke ? 'It burned and is closed' : o.how === 'w' ? 'It is under water and closed' : 'It is damaged and closed', o.fix ? null : { label: 'Repair it', cost: repairCost(o), do: 'repair', ids: [o.id] });
  if (strandedNow(o) || !accessible(o)) add('cut', 100, 'Nobody can get here', reachFix(o));
  else if (o.ev < 88) {
    const s = (o.ts && G.objs[o.ts]) || slowLeg(o), lost = 100 - o.ev, legs = changes(o);
    if (o.tb) add('wait', lost, 'Trips were slow, and they are getting better');
    else if (s && SHAFTS[s.type]) add('wait', lost, `${o.tw ? `People wait about ${waitWord(o.tw)} on a trip` : 'Trips take too long'}. Slowest part: ${SHAFTS[s.type].name.toLowerCase()} ${spanName(s)}, ${calls1(s.cars.length, 'car')}`, shaftFix(s), s.id);
    else if (legs > 2) add('wait', lost, `It takes ${legs} elevators to get here, and every change means another wait`, { label: 'Build an Express Elevator', do: 'tool', type: 'express', id: o.id });
    else if (o.tw > 12 || o.ev < 70) add('wait', lost, o.tw > 6 ? `People spend about ${waitWord(o.tw)} waiting or on the stairs` : 'Trips were slow over the last day or two');
  }
  const r = RATE_ADJ[o.tier || 0]; const sold = T.cat === 'condo' && o.occ; if (r < 0) add('price', -r, sold ? 'They paid a High price, so they expect more' : 'A High price makes people pickier', sold ? null : cheaper(o));
  const n = noisePenalty(o); if (n) { const q = noisyOne(o); add('noise', n, q ? `${nameOf(q)} is loud` : 'The neighbors are loud', null, q && q.id); }
  if (o.pests) add('pests', 30, 'Pests, because it was not cleaned in time', { label: 'Build Housekeeping', do: 'tool', type: 'clean' });
  if (G.trash) add('trash', G.trash, trashRoom() >= reach() ? 'Trash is piled up, and is being cleared' : 'Trash is piling up in the tower', trashRoom() >= reach() ? null : { label: 'Build a Recycling Center', do: 'tool', type: 'recycle' });
  if (o.fam && typeof cramped === 'function' && cramped(o)) add('cramped', 8, 'The family has outgrown this home', { label: 'Build a Family Home', do: 'tool', type: 'family' });
  if (T.picky) add('picky', T.picky, 'These tenants have high standards');
  return L.sort((a, b) => b.lost - a.lost);
}

// ---------- the whole tower ----------
const floorsOf = L => { let a = 1e9, b = -1e9; for (const o of L) { a = Math.min(a, o.f); b = Math.max(b, o.f); } return a === b ? `on ${flName(a)}` : `on ${flName(a)} to ${flName(b)}`; };
const kindsOf = L => { const c = catOf(L[0].type), same = L.every(o => o.type === L[0].type), one = L.every(o => catOf(o.type) === c); return !one || !TYPES[L[0].type].cat ? 'room' : same && L.length > 1 ? TYPES[L[0].type].name.toLowerCase().replace(/^hq|corporate hq/, 'HQ') : c === 'condo' ? 'home' : c === 'hotel' ? 'hotel room' : 'office'; };
let trKey = '', trWas = [];
function troubles() { // up to eight things worth looking at, the worst first; rooms with the same cause count as one
  const key = [rev, Math.floor(G.tick / 45), G.auto ? 1 : 0, Math.floor(G.money / 20000)].join(); if (key === trKey) return trWas; trKey = key;
  const out = [], put = (k, w, title, detail, list, who, fix) => out.push({ k, w, n: list.length, title, detail, ids: list.map(o => o.id), who, fix: fix || undefined }), auto = G.auto ? 'auto' : 'you', rooms = allObjs().filter(o => TYPES[o.type] && o.type !== 'lobby');
  const F = rooms.filter(o => o.fire); if (F.length) put('fire', 1000, `Fire ${floorsOf(F)}`, engine ? 'The fire brigade is on its way' : count('guard') ? 'Security is on it' : 'There is no security in the tower', F, engine || count('guard') ? 'better' : 'you', engine ? null : { label: 'Call the fire brigade', cost: engineCost(), do: 'engine' });
  if (G.money < 0) put('broke', 900, `The tower owes ${fmt(-G.money)}`, 'Nothing can be built until the money is back. Prices and empty rooms are the place to start', [], 'you');
  const W = wrecks(), J = W.filter(o => o.jam), B = W.filter(o => o.fix); if (B.length) put('mending', 3, `Repairs in ${calls1(B.length, 'place')}`, `${B.filter(atWork).length} crews at work`, B, 'better'); if (J.some(o => !o.fix)) put('jam', 800, J.length === 1 ? 'An elevator is jammed' : `${J.length} elevators are jammed`, 'Nobody can ride it until it is repaired', J, auto, { label: 'Repair it', cost: J.filter(o => !o.fix).reduce((a, o) => a + repairCost(o), 0), do: 'repair', ids: J.map(o => o.id) });
  const H = rooms.filter(o => (o.broke || o.hurt) && !o.fix); if (H.length) put('repair', 500 + H.length, `${calls1(H.length, 'room needs', 'rooms need')} repairs`, `${H.length === 1 ? nameOf(H[0]) + ', ' + flName(H[0].f) : 'They stay closed until then'}`, H, auto, { label: H.length === 1 ? 'Repair it' : 'Repair them all', cost: H.reduce((a, o) => a + repairCost(o), 0), do: 'repair', ids: H.map(o => o.id) });
  // no way in, floor by floor
  const cut = {}; for (const o of rooms) if (o.ev != null && strandedNow(o)) (cut[o.f] = cut[o.f] || []).push(o);
  for (const f in cut) { const L = cut[f]; put('cut', 400 + L.length, `Nobody can reach ${flName(+f)}`, `${calls1(L.length, 'room')} with no elevator or stairs`, L, auto, reachFix(L[0])); }
  // unhappy tenants, grouped by what bothers them most
  const by = {}; for (const o of rooms) {
    if (o.ev == null || !o.occ || !['office', 'condo'].includes(catOf(o.type)) || strandedNow(o)) continue; const r = rating(o); if (!o.strikes && r >= Math.min(45, leavesAt(o))) continue;
    const W = roomWhy(o), w = W[0] && (W[0].fix ? W[0] : W.find(q => q.fix && q.lost >= W[0].lost * .6) || W[0]); if (!w) continue; const better = r >= leavesAt(o) || (W[0].k === 'wait' && o.tb), k = better ? 'better' : w.k + (w.k === 'wait' ? w.id || '' : '');
    (by[k] = by[k] || { L: [], w, better }).L.push(o);
  }
  for (const k in by) {
    const { L, w, better } = by[k], n = L.length, leaving = L.some(o => o.strikes), kind = kindsOf(L), what = `${calls1(n, kind)} ${floorsOf(L)}`; L.sort((a, b) => (b.strikes || 0) - (a.strikes || 0) || rating(a) - rating(b));
    if (better) { put('better', 5 + n * .1, `${what} getting happier`, 'What bothered them has been dealt with. Give it a day or two', L, 'better'); continue; }
    const fix = w.k === 'price' ? { label: `Lower ${n === 1 ? 'the price' : 'their prices'}`, do: 'lower', ids: L.map(o => o.id) } : w.fix;
    put(w.k, (leaving ? 200 : 60) + n * 3, `${what} may move out`.replace('may move out', leaving ? 'may move out' : n === 1 ? 'is unhappy' : 'are unhappy'), w.text, L, G.auto && !(w.k === 'price' && L.some(o => heldType(o.type))) && w.k !== 'noise' && w.k !== 'cramped' ? 'auto' : 'you', fix);
  }
  // slow elevators nobody has complained about yet
  for (const s of shafts()) { const { avg, n } = shaftWait(s); if (avg < 3 || n < 60 || by['wait' + s.id]) continue; put('queue', 40 + avg * 2, `Slow ${SHAFTS[s.type].name.toLowerCase()}, ${spanName(s)}`, `People wait ${calls1(Math.round(avg), 'minute')} on average, with ${calls1(s.cars.length, 'car')}`, [s], auto, shaftFix(s)); }
  const D = catObjs('hotel').filter(o => o.dirty > 1 && !o.occ); if (D.length) put('dirty', 80 + D.length, `${calls1(D.length, 'hotel room')} waiting to be cleaned`, count('clean') ? 'Housekeeping can\'t keep up' : 'There is no Housekeeping in the tower', D, auto, { label: 'Build Housekeeping', do: 'tool', type: 'clean' });
  if (G.trash) { const ok = trashRoom() >= reach(); put('trash', ok ? 4 : 90 + G.trash, ok ? 'Trash is being cleared' : 'Trash is piling up', ok ? `The recycling keeps up again. Gone in ${calls1(Math.max(1, Math.ceil(G.trash / 5)), 'day')}` : `${reach().toLocaleString()} people a day, and room for the trash of ${trashRoom().toLocaleString()}`, objsOf('recycle').slice(0, 1), ok ? 'better' : auto, ok ? null : { label: 'Build a Recycling Center', do: 'tool', type: 'recycle' }); }
  if (G.stars >= 3 && G.pop > 800 && !count('clinic')) put('sick', 50, 'Nowhere to go when you feel unwell', 'A few tenants get ill every day, and it makes them unhappy', [], auto, { label: 'Build a Clinic', do: 'tool', type: 'clinic' });
  // empty rooms, type by type
  for (const t of Object.keys(TYPES)) { if (!['office', 'condo'].includes(TYPES[t].cat)) continue; const L = objsOf(t), E = L.filter(o => !o.occ && !strandedNow(o) && !shut(o)); if (E.length < 4 || E.length < L.length * .2) continue; const hi = E.filter(o => (o.tier || 0) < 2); put('empty', 20 + E.length, `${calls1(E.length, 'empty ' + (t === 'hq' ? 'HQ' : TYPES[t].name.toLowerCase()))}`, `Out of ${L.length}. A lower price fills them faster`, E, G.auto && !heldType(t) ? 'auto' : 'you', hi.length ? { label: 'Lower their prices', do: 'lower', ids: hi.map(o => o.id) } : null); }
  { const k = Object.keys(LINES).filter(k => lineLv(k)).map(k => [k, toFit(k)]).sort((a, b) => b[1].length * LINES[b[0]].w - a[1].length * LINES[a[0]].w)[0]; if (k && k[1].length) { const [j, L] = k, c = L.reduce((a, o) => a + fitCost(o), 0); put('fit', 12, `${LINES[j].steps[lineLv(j) - 1]}, ready to fit`, `${calls1(L.length, j === 'lift' ? 'elevator' : 'room')} still without it. ${LINES[j].does}`, L, auto, { label: L.length === 1 ? 'Fit it' : 'Fit them all', cost: c, do: 'fit', line: j }); } }
  const S = venues().filter(o => o.show && o.show.f < .28 && !shut(o)); if (S.length) put('shows', 15 + S.length, S.length === 1 ? `${nameOf(S[0])} needs something new` : `${S.length} places need something new`, 'Everyone has seen what is on, so fewer people come', S, auto, { label: S.length === 1 ? 'Book a new show' : 'Book new shows', cost: S.reduce((a, o) => a + SHOWS[o.type].cost[0], 0), do: 'shows', ids: S.map(o => o.id) });
  return trWas = out.sort((a, b) => (a.who === 'better') - (b.who === 'better') || b.w - a.w).slice(0, 8);
}
// do what a fix says; true when something changed. Tools are picked up by HOOK.tool, which the interface provides.
function doFix(x) {
  if (!x) return false; const o = x.id && G.objs[x.id]; trKey = '';
  if (x.cost && G.money < x.cost && !['repair', 'shows', 'fit'].includes(x.do)) { toast('Not enough money', 'bad'); return false; }
  switch (x.do) {
    case 'car': if (!o || o.cars.length >= 8) return false; spend(SHAFTS[o.type].car); o.cars.push(newCar(o)); toast(`Added a car to the ${SHAFTS[o.type].name.toLowerCase()} ${spanName(o)}`); return true;
    case 'fast': if (!o || !modernize(o)) return false; toast('Modernized. Quicker motors and roomier cars'); return true;
    case 'reach': { if (!o) return false; for (let i = 0; i < 40 && (x.f > o.top || x.f < o.bot); i++) { const a = o.top - o.bot; extendShaft(o, x.f > o.top ? 1 : -1); if (o.top - o.bot === a) return i > 0; } for (const u of allObjs()) if (u.f === x.f) u.noAccess = 0; toast(`The elevator now goes to ${flName(x.f)}`); return true; }
    case 'tier': if (!o) return false; o.tier = x.tier; rev++; return true;
    case 'lower': { let n = 0; for (const i of x.ids) { const u = G.objs[i]; if (u && u.tier < 2) { u.tier++; n++; } } rev++; if (n) toast(`Lowered the price of ${calls1(n, 'room')}`); return n > 0; }
    case 'repair': { let n = 0; for (const i of x.ids) { const u = G.objs[i]; if (!u || !wrecked(u) || u.fix) continue; if (G.money < repairCost(u)) { if (!n) toast('Not enough money', 'bad'); break; } if (repair(u)) n++; } if (n) toast(n === 1 ? 'The repair crew is on its way' : `Repair crews are on their way to ${n} places`); return n > 0; }
    case 'fit': { const { n, c } = fitLine(x.line); toast(n ? `Fitted ${calls1(n, x.line === 'lift' ? 'elevator' : 'room')} for ${fmt(c)}` : 'Not enough money', n ? '' : 'bad'); return n > 0; }
    case 'shows': { let n = 0; for (const i of x.ids) { const u = G.objs[i]; if (!u || !SHOWS[u.type]) continue; if (G.money < SHOWS[u.type].cost[0]) { if (!n) toast('Not enough money', 'bad'); break; } if (newShow(u, false)) n++; } if (n) toast(`Booked ${calls1(n, 'new show')}`); return n > 0; }
    case 'engine': callEngine(); return true;
    case 'tool': return !!(HOOK.tool && HOOK.tool(x.type, o || null));
  }
  return false;
}

// ---------- the ratings ----------
function towerWait() { // the wait for an elevator on an ordinary trip, in minutes, over the whole tower
  let t = 0, n = 0; for (const s of shafts()) if (s.type !== 'service') { const w = shaftWait(s); t += w.avg * w.n; n += w.n; } return { avg: n ? t / n : 0, n };
}
const GUARD_REACH = 8; // floors up or down that a guard covers in time
function unwatched() { // floors with rooms and no Security Office close enough: [[from, to], ...]
  const G2 = objsOf('guard').filter(o => !shut(o)), F = [...new Set(allObjs().filter(o => TYPES[o.type] && o.type !== 'lobby').map(o => o.f))].filter(f => !G2.some(o => Math.abs(o.f - f) <= GUARD_REACH)).sort((a, b) => a - b), out = [];
  for (const f of F) { const l = out[out.length - 1]; if (l && f - l[1] <= 1) l[1] = f; else out.push([f, f]); } return out;
}
const word4 = (v, L) => L.find(q => v >= q[0])[1];
let lagAt = -1e9, lagN = 0; // rooms that suffer from slow trips although the average looks fine; counted every few seconds
function laggards() { const t = Date.now(); if (t - lagAt > 3000) { lagAt = t; const n = allObjs().filter(o => o.occ && !o.tb && o.tw > 12 && rating(o) < 60).length; lagN = n >= 5 ? n : 0; } return lagN; }
function ratings() { // every rating on the left: { k, name, v: 0 to 100 for the bar, say: the number to show, word, up: where it is heading, -1 to 1 }
  const H = G.hist, was = i => H.length ? H[H.length - 1][i] : null, out = []; let s = 0, n = 0; for (const o of allObjs()) if (o.occ && o.ev != null) { s += rating(o); n++; }
  const mood = n ? Math.round(s / n) : null, m0 = was(5); out.push({ k: 'mood', name: 'Happiness', v: mood || 0, say: mood == null ? '–' : mood + '%', word: mood == null ? 'No tenants yet' : word4(mood, [[70, 'Happy'], [40, 'Getting by'], [0, 'Unhappy']]), up: mood != null && m0 ? Math.sign(Math.abs(mood - m0) >= 2 ? mood - m0 : 0) : 0 });
  const f = Math.round(G.fame), t = fameTarget(); out.push({ k: 'fame', name: 'Fame', v: f, say: String(f), word: fameWord(G.fame), up: t > G.fame + 1.5 ? 1 : t < G.fame - 1.5 ? -1 : 0 });
  const w = towerWait(), lag = laggards(); out.push({ k: 'lift', name: 'Elevator wait', v: lag ? Math.min(55, clamp(100 - Math.max(0, w.avg - .5) * 20, 4, 100)) : w.n ? clamp(100 - Math.max(0, w.avg - .5) * 20, 4, 100) : 100, slow: lag, say: lag ? `${lag} rooms slow` : w.n ? (w.avg < .95 ? 'under 1 min' : `${Math.round(w.avg * 10) / 10} min`) : '–', word: lag ? 'Fine for most, slow for some' : !w.n ? 'Nobody has ridden yet' : w.avg < 2 ? 'Quick' : w.avg < 3.5 ? 'A bit slow' : 'Too slow', up: 0 });
  const R = catObjs('hotel'), D = R.filter(o => (o.dirty > 1 && !o.occ) || o.pests).length, c = Math.round(clamp(100 - G.trash * 4 - (R.length ? D / R.length * 60 : 0), 0, 100)); out.push({ k: 'clean', name: 'Cleanliness', v: c, say: c + '%', word: word4(c, [[95, 'Spotless'], [75, 'Fine'], [45, 'Untidy'], [0, 'Filthy']]), up: G.trash ? trashRoom() >= reach() ? 1 : -1 : 0 });
  const off = G.calm || !G.often, all = allObjs().filter(o => TYPES[o.type] && o.type !== 'lobby'), U = unwatched(), bare = all.filter(o => U.some(([a, b]) => o.f >= a && o.f <= b)).length, safe = off || !all.length || G.stars < 2 ? 100 : Math.round(100 - bare / all.length * 100);
  out.push({ k: 'safe', name: 'Safety', v: safe, say: safe + '%', word: off ? 'Disasters are off' : G.stars < 2 ? 'Too small for trouble' : word4(safe, [[90, 'Well guarded'], [50, 'Some floors unguarded'], [0, 'Unguarded']]), up: 0 });
  const v0 = H.length > 1 ? H[H.length - 2][6] : null, v1 = was(6); out.push({ k: 'crowd', name: 'Visitors a day', v: null, say: G.vis.toLocaleString(), word: '', up: v0 && v1 != null ? Math.sign(Math.abs(v1 - v0) > v0 * .08 ? v1 - v0 : 0) : 0 });
  return out;
}
const gainOf = t => { const n = count(t), L = objsOf(t); let q = 0; for (const u of L) q += shut(u) ? 0 : clamp(rating(u) / 75, .3, 1.15) * fresh(u); return fameOf(t) * (Math.sqrt(n + 1) * (q + 1) / (n + 1) - (n ? Math.sqrt(n) * q / n : 0)); }; // what one more of these would add to the fame
function fameIdeas(n = 4) { // the best next steps for fame: [{ t, gain }]
  return Object.keys(TYPES).filter(t => isFun(t) && G.stars >= TYPES[t].star && gainOf(t) >= .8 && (!TYPES[t].minF || TYPES[t].minF <= G.top)).map(t => ({ t, gain: Math.round(gainOf(t) * 10) / 10 })).sort((a, b) => b.gain / TYPES[b.t].cost ** .35 - a.gain / TYPES[a.t].cost ** .35).slice(0, n);
}
const staleShows = () => venues().filter(u => u.show && !shut(u) && u.show.f < .6).map(u => ({ u, gain: Math.round(fameOf(u.type) / Math.sqrt(count(u.type)) * clamp(rating(u) / 75, .3, 1.15) * (1 - fresh(u)) * 10) / 10 })).filter(q => q.gain >= .4).sort((a, b) => b.gain - a.gain);
function moodCauses() { // what costs the tenants the most happiness, over the whole tower: [{ k, text, avg, n }]
  const R = allObjs().filter(o => o.occ && o.ev != null), step = Math.max(1, Math.floor(R.length / 90)), by = {}; let n = 0;
  for (let i = 0; i < R.length; i += step) { n++; for (const w of roomWhy(R[i])) { const b = by[w.k] = by[w.k] || { k: w.k, sum: 0, n: 0 }; b.sum += w.lost; b.n++; } }
  return Object.values(by).map(b => ({ k: b.k, avg: Math.round(b.sum / n * 10) / 10, share: b.n / n })).filter(b => b.avg >= .5).sort((a, b) => b.avg - a.avg);
}

// ---------- before you build ----------
const wideOf = T => `${T.w} wide${T.h ? `, ${FLOORS[T.h]} tall` : ''}`;
const guestsPerDay = t => { // what the ones already here see, or a fair guess for the first
  const L = venuesOf(t).filter(o => o.last > 0); if (L.length) return Math.round(L.reduce((a, o) => a + o.last, 0) / L.length);
  let n = 0; const u = { type: t, f: 1, tier: defTier(t), party: t === 'ballroom' ? [18] : null }; if (VENUE[t]) for (let h = 0; h < 24; h++) n += guests(u, h, false) * ROOMY[tallOf(t)]; else n = t === 'cafe' ? 60 : 40; return Math.round(n * Math.min(1.6, crowd()) * DEMAND[u.tier] * .95 * (VENUE[t] ? 1 : enough(t)));
};
const venuesOf = t => objsOf(t);
const roughDays = d => d < 14 ? calls1(Math.max(1, Math.round(d)), 'day') : calls1(Math.round(d / 7), 'week');
function roomFacts(t) { // { line, people 0..5, payback in days or 0 }
  const T = TYPES[t], S = SHAFTS[t]; if (S) return { line: `Up to ${calls1(spanOf(t) >= NF ? G.top : spanOf(t), 'floor')}. ${fmt(S.perFloor)} a floor, ${fmt(S.car)} for each extra car`, people: 0, payback: 0 };
  if (!T || t === 'lobby') return { line: '', people: 0, payback: 0 }; const p = tierPrice(t, defTier(t)), c = T.cat, wide = wideOf(T), people = T.cap ? clamp(Math.round(T.cap / T.w * 5), 1, 5) : 0;
  if (c === 'office') { const d = T.cost / p * 7; return { line: `${calls1(T.cap, 'worker')}, ${wide}. ${fmt(p)} a week, pays for itself in ${roughDays(d)}`, people, payback: Math.round(d) }; }
  if (c === 'condo') return { line: `${calls1(T.cap, 'resident')}, ${wide}. Sells once, ${fmt(p - T.cost)} more than it costs, then pays ${fmt(Math.round(T.sale * .02 / 100) * 100)} a week`, people, payback: 0 };
  if (c === 'hotel') { const L = objsOf(t), full = L.length > 5 ? clamp(L.filter(o => o.occ).length / L.length, .3, .95) : .6, night = p * full - (T.upkeep || 0), d = T.cost / Math.max(1, night); return { line: `${calls1(T.cap, 'guest')}, ${wide}. ${fmt(p)} a night, pays for itself in about ${roughDays(d)}`, people, payback: Math.round(d) }; }
  if (t === 'parking') return { line: `${wide}. ${fmt(p)} for every car`, people: 0, payback: 0 };
  if (T.price && t !== 'arena' && t !== 'forum') { const n = guestsPerDay(t), day = n * p - (T.upkeep || 0), d = T.cost / Math.max(1, day), many = count(t) > 0; return { line: day <= 0 ? `${wide}. About ${calls1(n, 'guest')} a day, which would not cover the upkeep yet` : `${wide}. ${many ? 'Yours see' : 'Expect'} about ${calls1(n, 'guest')} a day at ${fmt(p)}${d > 200 ? ', too few to pay for itself soon' : `, so it pays for itself in ${roughDays(d)}`}`, people: 0, payback: day > 0 ? Math.round(d) : 0 }; }
  if (t === 'relic') { const L = relics(), n = L.filter(r => !shown(r)).length; return { line: `${wide}. ${n ? `${calls1(n, 'thing')} still buried. Tap one in the rock to see what it would do` : 'Everything has been dug out'}`, people: 0, payback: 0 }; }
  if (t === 'vault') { const n = valuables(); return { line: `${wide}. Would take in ${fmt(n * VAULT_FEE)} a week right now`, people: 0, payback: n ? Math.round(T.cost / (n * VAULT_FEE / 7)) : 0 }; }
  if (t === 'farm') { const n = eateries(), left = Math.max(0, n - objsOf('farm').length * 10), sold = objsOf('cafe').concat(objsOf('restaurant'), objsOf('foodhall')).reduce((a, o) => a + (o.last || 0) * priceOf(o), 0), day = Math.round(sold * .2 * Math.min(1, 10 / Math.max(1, n)) - T.upkeep); return { line: `${wide}. ${!n ? 'You have no place to eat yet' : !left ? 'Your farms already feed every place to eat' : day > 0 ? `Would bring in about ${fmt(day)} a day more right now` : `Helps ${calls1(Math.min(10, left), 'place')} to eat`}`, people: 0, payback: left && day > 0 ? Math.round(T.cost / day) : 0 }; }
  if (t === 'power') { const up = fullUpkeep(), n = Math.round(Math.min(8000 * ROOMY[tallOf(t)], Math.max(0, up / 2 - saved(up)))); return { line: `${wide}. ${n ? `Would save you ${fmt(n)} a day right now` : 'Your upkeep is already cut in half'}`, people: 0, payback: n ? Math.round(T.cost / n) : 0 }; }
  if (t === 'recycle') return { line: `${wide}. Handles ${Math.round(1800 * ROOMY[tallOf(t)]).toLocaleString()} people a day. You have ${reach().toLocaleString()} and room for ${trashRoom().toLocaleString()}`, people: 0, payback: 0 };
  return { line: `${wide}.${T.upkeep ? ` Costs ${fmt(T.upkeep)} a day to run` : ''}`, people: 0, payback: 0 };
}

// ---------- where it fits ----------
let spKey = '', spWas = [];
function spotsFor(t) { // every stretch of floor where this room would fit: { f, x, w, need, in }
  const key = t + srev + '|' + G.lotL + '|' + G.top + '|' + G.stars; if (key === spKey) return spWas; spKey = key; const out = spWas = [], T = TYPES[t]; if (!T || t === 'lobby' || G.stars < T.star || ((t === 'metro' || t === 'vault') && count(t)) || (t === 'lab' && count('lab') >= labMax())) return out;
  if (t === 'relic') { for (const r of relics()) if (!shown(r) && digPlan(r).cost) out.push({ f: r.f, x: r.x, w: RW, need: RW, in: 0 }); return out; }
  const h = tallOf(t), held = f => f < 0 ? h - 1 : 0, lo = T.maxF ? MINF : Math.max(T.minF || (['office', 'condo', 'hotel'].includes(catOf(t)) ? 1 : MINF), t === 'garden' ? 50 : MINF), hi = Math.min(T.maxF ? Math.min(T.maxF, -h) : G.top, G.top - h + 1, towerTop() + 1);
  const upper = (f, x) => { for (let r = 0; r < h; r++) { const c = cell(f + r, x); if (!roomFits(c, f + r, x) || (c === 0 && r === held(f) && !supported(f + r, x))) return false; } return true; };
  for (let f = lo; f <= hi; f++) {
    if (h > 1 && f < 0 && f + h > 0) continue; let a = null, floor = 0; const end = b => { if (a !== null && b - a >= T.w) out.push({ f, x: a, w: b - a, need: T.w, in: floor }); a = null; floor = 0; };
    for (let x = G.lotL; x < G.lotR; x++) { const c = cell(f, x); if (h > 1 ? upper(f, x) : c === -1 || (c === 0 && supported(f, x)) || (c > 0 && roomFits(c, f, x))) { if (f < -2 && buriedAt(f, x, 1, h)) { end(x); continue; } if (a === null) a = x; if (c === -1) floor++; } else end(x); } end(G.lotR);
  }
  return out;
}
function bestSpots(t) { // the same places, the most sensible first: people can get there, the floor exists, close to the middle
  return spotsFor(t).map(s => { const run = [...Array(s.w - s.need + 1).keys()], on = q => { let n = 0; for (let i = 0; i < s.need; i++) if (cell(s.f, q + i) === -1) n++; return n; }; let x = s.x, best = -1e9; for (const i of run) { const v = on(s.x + i) * 3 - Math.min(i, s.w - s.need - i) * .2 - Math.abs(s.x + i - 60) * .02; if (v > best) { best = v; x = s.x + i; } } // snug against one end, so the rest stays useful
    const there = doorLobbies().length && (s.f === 0 || route(0, s.f) !== null); return { f: s.f, x, w: s.need, h: tallOf(t), v: best + (there ? 60 : 0) - (s.f < 0 ? -s.f : s.f) * .15 }; }).sort((p, q) => q.v - p.v);
}

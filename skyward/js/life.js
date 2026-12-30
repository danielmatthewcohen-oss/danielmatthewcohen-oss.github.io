'use strict';
/* Skyward — life in the tower: places to go and the crowds they pull, the tower's fame, staff on
   their rounds, and the odd bad day. Part of the simulation (no drawing, no page). Loads after sim.js. */

// on: opening hours. stay: how long a visit lasts, in ticks. fame: what one good one adds to the tower's name.
const VENUE = {
  // max: how many it holds at once; anyone after that is turned away at the door
  restaurant:  { on: [12, 22], stay: [200, 330], fame: 3, max: 16 },
  cinema:      { on: [13, 23], stay: [680, 760], fame: 10, max: 72 },
  arcade:      { on: [11, 22], stay: [150, 330], fame: 5, max: 13 },
  bowling:     { on: [12, 23], stay: [270, 420], fame: 7, max: 20 },
  club:        { on: [21, 27], stay: [500, 1000], fame: 9, max: 58 },
  ballroom:    { on: [13, 24], stay: [900, 1250], fame: 8, max: 72 },
  theatre:     { on: [13, 22], stay: [800, 940], fame: 12, max: 76 },
  aquarium:    { on: [10, 18], stay: [270, 480], fame: 14, max: 30 },
  observatory: { on: [19, 24], stay: [200, 400], fame: 14, max: 42 },
  garden:      { on: [10, 21], stay: [270, 540], fame: 8, max: 29 },
  foodhall:    { on: [8, 21], stay: [120, 260], fame: 5, max: 105 },
  spa:         { on: [7, 22], stay: [300, 560], fame: 8, max: 31 },
  jazz:        { on: [18, 25], stay: [280, 520], fame: 6, max: 34 },
  rink:        { on: [10, 22], stay: [240, 420], fame: 9, max: 56 },
  cavern:      { on: [9, 20], stay: [260, 460], fame: 18, max: 48 },
  relic:       { on: [10, 20], stay: [240, 430], fame: 7, max: 34 },
  arena:       { on: [10, 22], stay: [700, 900], fame: 14 },
  forum:       { on: [10, 21], stay: [500, 760], fame: 8 },
};
const SMALL_FAME = { cafe: 1, shop: 2 };
const SMALL_MAX = { cafe: 36, shop: 9 }, maxOf = t => VENUE[t] ? VENUE[t].max || 0 : SMALL_MAX[t] || 0, seatsIn = u => Math.round(maxOf(u.type) * roomy(u) * perk(u, 'seats') * suits(u)); // 0: always room for one more
const LOUD = { arcade: 9, bowling: 13, club: 20, ballroom: 9 }; // what homes and hotel rooms next door, above or below lose
const wants = t => t || quiet ? DEMAND[t] : DEMAND[0] + .13 * clamp((G.fame - 30) / 70, 0, 1); // the better known the tower, the more people pay the high price
const isFun = t => !!(VENUE[t] || SMALL_FAME[t]);
const openAt = (t, h) => { const v = VENUE[t]; if (!v) return t === 'cafe' ? h >= 8 && h < 21 : t === 'shop' ? h >= 10 && h < 20 : true; return (h >= v.on[0] && h < v.on[1]) || h + 24 < v.on[1]; };
const clock = () => (G.tick % TPD) / TPH;
const today = () => Math.floor(G.tick / TPD);

// films, plays and guest DJs: [an ordinary one, a big name]
const SHOWS = {
  cinema:  { word: 'film', cost: [12000, 40000], a: ['The Last', 'Midnight', 'A Perfect', 'Paper', 'Seven', 'Beyond the', 'The Quiet', 'Return to', 'One More', 'The Glass'], b: ['Lighthouse', 'Orchard', 'Comet', 'Harvest', 'Accordion', 'Glacier', 'Umbrella', 'Detective', 'Carousel', 'Horizon'] },
  theatre: { word: 'play', cost: [20000, 65000], a: ['The Baker of', 'Letters from', 'A Winter in', 'The Fool of', 'Goodnight,', 'The Ghosts of', 'Three Nights in', 'The Clockmaker of'], b: ['Marrow Street', 'Vienna', 'Lantern Hill', 'Port Alba', 'Mrs. Finch', 'Seventh Avenue', 'Silver Lake', 'the Old Quarter'] },
  club:    { word: 'DJ', cost: [8000, 28000], a: ['DJ', 'Miss', 'Doctor', 'Captain', 'Lady', 'Baby'], b: ['Velour', 'Neon', 'Static', 'Saturn', 'Marmalade', 'Voltage', 'Echo', 'Domino'] },
};
function showTitle(t, n) { const S = SHOWS[t]; return S.a[Math.floor(hash(n * 11 + 5) * S.a.length)] + ' ' + S.b[Math.floor(hash(n * 17 + 9) * S.b.length)]; }
function newShow(u, big) {
  const S = SHOWS[u.type], c = S && S.cost[big ? 1 : 0]; if (!S || G.money < c) { toast('Not enough money', 'bad'); return false; }
  spend(c); let t = u.show && u.show.t; for (let i = 0; i < 6 && t === (u.show && u.show.t); i++) t = showTitle(u.type, randInt(1, 1e6));
  u.show = { t, f: 1, big: big ? 1 : 0 }; rev++; return true;
}
const fresh = u => u.show ? (.35 + .65 * u.show.f) * (u.show.big ? 1.35 : 1) : 1;
const PARTIES = [() => `${pick(LAST)} wedding`, () => `${pick(LAST)} wedding`, () => `${pick(BIZ.office.a)} staff party`, () => `${pick(FIRST)}'s 50th birthday`, () => 'Charity gala', () => 'School reunion', () => 'Swing dance night'];

// ---------- the numbers behind it ----------
const freshLife = () => ({ fame: 0, fl: 0, vis: 0, visN: 0, trash: 0, grace: 0, calm: false, vipAt: 0, press: 0, rave: false, icon: false, seed: randInt(1, 1e6), found: [], gift: 0, caught: 0, often: 2, halt: 0, dark: 0, nextEv: 0, lastEv: '', ev: null,
  // how far the tower may grow, and what it has made of itself: height limit, edges of the land, title, income since that title, goals met and in a row
  top: 75, lotL: 0, lotR: COLS, rank: 0, made: 0, jobs: 0, streak: 0, goal: null, cups: [], town: null, sc: null,
  // when the first tenant came, homes sold in week hw, the next offer, what the bank is still owed and the last star it lent at, prices the player set, the regulars
  began: 0, hw: 0, hn: 0, nextOf: 0, owed: 0, loanAt: 0, hold: {}, cast: null,
  // VIPs: who is coming or here, the last report, the highest star they approved, the day after a failed one, raves so far; and where the helipad stands
  visit: null, vipLast: null, vipOk: 3, vipTry: 0, raves: 0, pad: null,
  // the last earthquake, for as long as there is something left to repair, how many there were, and whether the frame has dampers
  quake: null, quakes: 0, damp: 0,
  // what the scientists in the labs have worked out
  lab: freshLab(),
  // what lies buried around the tower: [kind, floor, column, the exhibit once it is dug out]
  relics: null,
  // the lamps on the front: which picture, its two colors, the words, since when
  beam: null,
  // what autopilot is saving up for
  jar: null });
let vip = null; // whoever is visiting right now
function cleanLife(o) { // from a save
  const b = freshLife(); if (!o || typeof o !== 'object') return b;
  for (const k in b) if (typeof b[k] === 'number' && Number.isFinite(+o[k])) b[k] = +o[k]; else if (typeof b[k] === 'boolean') b[k] = !!o[k];
  if (Array.isArray(o.found)) b.found = o.found.map(Number).filter(Number.isFinite).slice(0, 600); b.fame = clamp(b.fame, 0, 100); b.trash = clamp(b.trash, 0, 20);
  b.often = clamp(Math.round(b.often), 0, 3); if (typeof o.lastEv === 'string') b.lastEv = o.lastEv.slice(0, 12); b.ev = HOOK.cleanEv(o.ev);
  b.top = clamp(Math.round(b.top), 5, MAXF); b.lotL = clamp(Math.round(b.lotL), X0, 36); b.lotR = clamp(Math.round(b.lotR), 84, X1); if (b.icon) b.rank = Math.max(1, Math.round(b.rank));
  b.owed = Math.max(0, b.owed); if (o.hold && typeof o.hold === 'object') for (const t in TYPES) if (o.hold[t] && priced(t)) b.hold[t] = 1;
  const S = (v, n) => String(v == null ? '' : v).slice(0, n), N = v => Number.isFinite(+v) ? Math.round(+v) : 0, V = o.visit, L = o.vipLast;
  if (V && typeof V === 'object' && V.n && VIP_JOBS.includes(V.j)) b.visit = { k: 'due', n: S(V.n, 60), j: V.j, w: V.w ? 1 : 0, d: N(V.d), for: VIP_PASS[V.for] ? +V.for : 0 }; // whoever was here arrives again
  if (L && typeof L === 'object' && L.n && VIP_JOBS.includes(L.j) && Array.isArray(L.m) && L.m.length === 5) b.vipLast = { n: S(L.n, 60), j: L.j, d: N(L.d), for: VIP_PASS[L.for] ? +L.for : 0, m: L.m.map(v => clamp(N(v), 0, 20)), s: clamp(N(L.s), 0, 100), ok: L.ok ? 1 : 0 };
  { const Q = o.quake; if (Q && typeof Q === 'object' && N(Q.n) > 0) b.quake = { m: clamp(+Q.m || 5, 1, 9), d: N(Q.d), n: N(Q.n), lost: N(Q.lost) }; b.quakes = Math.max(0, N(o.quakes)); b.damp = o.damp ? 1 : 0; }
  if (o.pad && Number.isFinite(+o.pad.x)) b.pad = { x: clamp(N(o.pad.x), b.lotL, b.lotR - 12) }; if (b.rave && !b.raves) b.raves = 1;
  { const J = o.jar; if (J && typeof J === 'object' && J.what && N(J.cost) > 0) b.jar = { k: S(J.k, 14), what: S(J.what, 80), cost: N(J.cost), n: clamp(N(J.n), 0, N(J.cost)), full: N(J.full) }; }
  { const L = o.beam; if (L && typeof L === 'object') { b.beam = newBeam(Object.hasOwn(BEAMS, S(L.k, 12)) ? L.k : undefined); for (const k of ['a', 'b']) if (Object.hasOwn(BEAM_COLS, S(L[k], 12))) b.beam[k] = L[k]; b.beam.w = S(L.w, 14); b.beam.d = Math.max(0, N(L.d)); for (const k of ['own', 'off', 're']) b.beam[k] = L[k] ? 1 : 0; } }
  if (Array.isArray(o.relics)) { const seen = new Set(); b.relics = o.relics.filter(r => r && Object.hasOwn(RELICS, String(r.k)) && !seen.has(r.k) && seen.add(r.k)).map(r => ({ k: r.k, f: clamp(N(r.f), MINF, -3), x: clamp(N(r.x), X0, X1 - 14), id: Math.max(0, N(r.id)) })); }
  b.lab = cleanLab(o.lab); for (const k of ['goal', 'cups', 'town', 'sc', 'cast']) b[k] = HOOK.clean(k, o[k]) || b[k]; return b;
}
const reach = () => Math.round(G.pop + G.vis); // everyone who lives, works or stays here, plus a normal day's visitors
const shut = u => !!(u && (u.fire || u.broke || u.hurt));
const isCrew = p => p.kind === 'cleaner' || p.kind === 'guard';
const later = (n, run) => hpush({ t: G.tick + Math.max(1, Math.round(n)), run });
const festive = d => d % 28 === 26; // Lantern Night, one Saturday in four (the Visitors page counts down to it)
let cosyRev = -1; const cosySet = new Set();
function cosy(f) { if (cosyRev !== srev) { cosyRev = srev; cosySet.clear(); for (const L of objsOf('lobby')) if (L.f > 0) cosySet.add(L.f); } return cosySet.has(f); } // waiting feels shorter in a sky lobby

function fameParts() { // what every kind of place adds to the tower's name, the most first
  const out = [];
  for (const t of [...Object.keys(VENUE), 'cafe', 'shop']) {
    const L = objsOf(t); if (!L.length) continue; let q = 0; for (const u of L) q += shut(u) ? 0 : clamp(rating(u) / 75, .3, 1.15) * fresh(u) * perk(u, 'fame');
    out.push({ t, n: L.length, q: q / L.length, v: fameOf(t) * Math.sqrt(L.length) * q / L.length }); // variety counts for more than copies
  }
  return out.sort((a, b) => b.v - a.v);
}
const fameOf = t => VENUE[t] ? VENUE[t].fame : SMALL_FAME[t] || 0, fameTarget = () => clamp(fameParts().reduce((a, p) => a + p.v, 0), 0, 100);
const FAME_WORD = [[0, 'Unknown'], [12, 'Neighborhood spot'], [28, 'Local favorite'], [48, 'Talk of the town'], [70, 'City hot spot'], [88, 'World famous']];
const fameWord = v => FAME_WORD.reduce((a, [n, w]) => v >= n ? w : a, '');
// every step up the ladder brings something that lasts as long as the tower keeps its name
const SPONSOR = 300000, FAME_PERK = ['', 'Empty offices and homes fill 25% faster', 'Hotel nights earn 10% more', 'Places to go earn 10% more', 'Homes sell for 10% more', `Sponsors pay ${fmt(SPONSOR)} every Monday`];
const fameLevel = v => FAME_WORD.reduce((a, [n], i) => v >= n ? i : a, 0), fameHas = n => !quiet && G.fl >= n;
function checkFame() {
  if (quiet) return; const l = fameLevel(G.fame);
  if (l > G.fl) { G.fl = l; toast(`Your fame reached ${FAME_WORD[l][0]}: ${FAME_WORD[l][1]}`, 'big', { k: 'spark', big: 1, more: `${FAME_PERK[l]}, as long as you stay above ${FAME_WORD[l][0] - 3}`, page: 'fame' }); HOOK.event({ k: 'famous', l }); }
  else if (l < G.fl && G.fame < FAME_WORD[G.fl][0] - 3) { const was = FAME_PERK[G.fl]; G.fl--; toast(`Your fame slipped to ${Math.round(G.fame)}`, 'warn', { k: 'spark', more: `Lost for now: ${was.charAt(0).toLowerCase() + was.slice(1)}`, page: 'fame' }); }
}
function crowd() { // how many people are up for a visit; 1 is an ordinary mid-size tower
  const d = today(); return (.3 + .5 * Math.min(1, G.pop / 2500) + 1.3 * G.fame / 100) * (1 + .33 * Math.max(0, ...objsOf('metro').map(m => shut(m) ? 0 : suits(m)))) * (relicOn('tram') ? 1.1 : 1) * (festive(d) ? 1.4 : 1) * (G.press > d ? 1.25 : 1) * beamPull() * HOOK.pull();
}
HOOK.tonight = () => 0; // how many a game, a talk or an open day brings in this hour
function guests(u, h, we) { // people turning up in this hour, before crowds and prices
  switch (u.type) {
    case 'restaurant': return h >= 17 && h <= 21 ? 9 : h === 12 || h === 13 ? 4 : 0;
    case 'cinema': return h === 13 || h === 16 || h === 19 ? 28 : 0;
    case 'arcade': return h >= 11 && h <= 20 ? (h >= 16 ? 7 : 4) : 0;
    case 'bowling': return h >= 12 && h <= 21 ? (h >= 18 ? 9 : 5) : 0;
    case 'club': return h === 21 ? 26 : h === 22 ? 30 : h === 23 ? 16 : 0;
    case 'ballroom': return u.party && u.party.includes(h) ? 62 : 0;
    case 'theatre': return h === 18 || (we && h === 13) ? 75 : 0;
    case 'aquarium': return h >= 10 && h <= 16 ? 14 : 0;
    case 'observatory': return h >= 19 && h <= 22 ? 16 : 0;
    case 'garden': return h >= 10 && h <= 19 ? 8 : 0;
    case 'foodhall': return (h === 12 || h === 13 ? 20 : h >= 17 && h <= 19 ? 14 : h >= 8 && h <= 20 ? 5 : 0) * (running('metro') ? 1.8 : 1);
    case 'spa': return h >= 7 && h <= 20 ? 8 : 0;
    case 'jazz': return h >= 18 && h <= 23 ? 9 : 0;
    case 'rink': return h >= 10 && h <= 20 ? (h >= 15 ? 13 : 8) : 0;
    case 'cavern': return h >= 9 && h <= 18 ? 15 : 0;
    case 'relic': return h >= 10 && h <= 18 ? 9 : 0;
    case 'arena': case 'forum': return HOOK.tonight(u, h);
  }
  return 0;
}

// ---------- what the basement does for the rest of the tower ----------
const running = t => objsOf(t).some(u => !shut(u));
const LAYER = [['Concourse', -1, -4, 'crowds'], ['Works', -5, -9, 'machines'], ['Deep', -10, -15, 'quiet']], SUITS = {}; // three layers below the street, and which one each kind of room is made for. At home it does a quarter better
for (const [i, L] of [[0, ['foodhall', 'jazz', 'arcade', 'bowling', 'club', 'cinema', 'theatre', 'aquarium', 'ballroom', 'spa', 'rink', 'shop', 'cafe', 'restaurant', 'parking']], [1, ['metro', 'dock', 'farm', 'recycle', 'power']], [2, ['lab', 'pods', 'cavern', 'vault']]]) for (const t of L) SUITS[t] = i;
const layerOf = f => f >= 0 ? -1 : f >= -4 ? 0 : f >= -9 ? 1 : 2, athome = u => u.f < 0 && SUITS[u.type] === layerOf(u.f + (u.h || 1) - 1), suits = u => athome(u) ? 1.25 : 1;
const spaLift = u => isCat(u, 'hotel') && running('spa') ? 6 : 0;
let stockRev = -1, stockWas = 1;
function stocked() { // what loading docks add to every sale
  if (stockRev === rev) return stockWas; stockRev = rev; return stockWas = stockNow();
}
function stockNow() {
  const n = objsOf('dock').reduce((a, u) => a + (shut(u) ? 0 : perk(u, 'cap') * suits(u)), 0); return n ? 1 + .25 * Math.min(1, n * 20 / Math.max(1, venues().length + count('cafe') + count('shop'))) : 1;
}
const EATS = { cafe: 1, restaurant: 1, foodhall: 1 }; let fedRev = -1, fedWas = 1;
function fedWell(u) { // what fresh food from below adds where people eat
  if (!EATS[u.type]) return 1; if (fedRev === rev) return fedWas; fedRev = rev; const n = objsOf('farm').reduce((a, o) => a + (shut(o) ? 0 : perk(o, 'cap') * suits(o)), 0); return fedWas = n ? 1 + .2 * Math.min(1, n * 10 / Math.max(1, eateries())) : 1;
}
function fullUpkeep() { let up = 0; for (const o of allObjs()) up += SHAFTS[o.type] ? SHAFTS[o.type].upkeep * o.cars.length : (TYPES[o.type] && TYPES[o.type].upkeep) || 0; return up + (G.pad ? PAD.upkeep : 0) + (G.beam && !G.beam.off ? BEAM.upkeep : 0); }
const saved = up => Math.min(up / 2, 8000 * objsOf('power').reduce((a, u) => a + (shut(u) ? 0 : roomy(u) * perk(u, 'cap') * suits(u)), 0));
const upkeep = () => { const up = fullUpkeep(); return Math.round((up - saved(up)) * HOOK.tax()); };

// ---------- buried things ----------
// Six old things lie in the rock around the tower. Each can be dug out and shown, and changes the tower for good. Two are on land that has to be bought first.
const RELICS = {
  tram:   { name: 'The Lost Tram', was: 'An old tram', it: 'the old tram', gives: '10% more visitors' },
  wine:   { name: 'The Forgotten Cellar', was: 'A walled-up wine cellar', it: 'the wine cellar', gives: 'Restaurants and jazz cellars earn 10% more' },
  bones:  { name: 'The Giant', was: 'A giant skeleton', it: 'the giant skeleton', gives: 'Families are happier' },
  boat:   { name: 'The Sunken Boat', was: 'A sunken boat', it: 'the sunken boat', gives: 'Pools and ice rinks are 15% busier' },
  spring: { name: 'The Hot Spring', was: 'A hot spring', it: 'the hot spring', gives: 'Hotel guests are happier' },
  star:   { name: 'The Fallen Star', was: 'A meteorite', it: 'the meteorite', gives: 'Labs work 15% faster' },
};
const RW = 14, relics = () => quiet ? [] : G.relics || (G.relics = layRelics());
function layRelics() { // the same tower always has them in the same places. In a tower from before, wherever nothing was built yet
  const s = (G.seed || 1) * 31, two = (a, b, n) => hash(s + n) < .5 ? [a, b] : [b, a], [m1, m2] = two('bones', 'boat', 1), [d1, d2] = two('spring', 'star', 2), [w, e] = two('tram', 'wine', 3), out = [];
  const free = (f, x) => { for (let r = 0; r < 2; r++) for (let i = 0; i < RW; i++) if (!roomFits(cell(f + r, x + i), f + r, x + i)) return false; return !out.some(o => Math.abs(o.x - x) < RW + 2 && Math.abs(o.f - f) < 3); };
  [[m1, 0, [-8, -9, -10, -11]], [w, 1, [-4, -5, -6, -7]], [e, 2, [-5, -4, -6, -7]], [d1, 0, [-13, -14, -12, -15]], [d2, 3, [-10, -12, -13, -14]], [m2, 4, [-7, -8, -9, -10]]].forEach(([k, b, F], n) => {
    for (const j of [b, 0, 1, 2, 3, 4]) { const B = BLOCKS[j], X = []; for (let x = B.L + 1; x + RW <= B.R; x++) if (j || x + RW <= 61 || x >= 67) X.push(x); const at = Math.floor(hash(s + n * 17 + 5) * X.length); for (const f of j === b ? F : [...F, -11, -12, -13, -14, -15]) for (let i = 0; i < X.length; i++) { const x = X[(at + i * 5) % X.length]; if (free(f, x)) { out.push({ k, f, x, id: 0 }); return; } } } });
  return out;
}
const shown = r => { const u = r.id && G.objs[r.id]; return u && u.type === 'relic' ? u : null; }; // the exhibit it stands in, once it is dug out
const buriedAt = (f, x, w, h) => f >= -2 || quiet ? null : relics().find(r => !shown(r) && f <= r.f + 1 && f + h > r.f && x < r.x + RW && x + w > r.x) || null; // what is in the way of a room here
const relicOf = u => u.type === 'relic' && relics().find(r => r.id === u.id) || null, relicOn = k => { if (quiet || !G.relics) return false; const r = G.relics.find(q => q.k === k), u = r && shown(r); return !!u && !shut(u); };
const relicMood = u => isCat(u, 'hotel') ? relicOn('spring') ? 4 : 0 : u.fam && relicOn('bones') ? 5 : 0, cellar = u => (u.type === 'restaurant' || u.type === 'jazz') && relicOn('wine') ? 1.1 : 1;
function digPlan(r) { // what it takes to get to one: rows of floor from the street down, as wide as the way to the nearest elevator
  if (r.x < G.lotL || r.x + RW > G.lotR) return { ok: false, why: 'It lies under the lot next door. Buy that first' }; if (G.stars < TYPES.relic.star) return { ok: false, why: `Needs ${TYPES.relic.star} stars` };
  for (let i = 0; i < RW; i++) if (!cell(0, r.x + i)) return { ok: false, why: 'It needs a ground floor above it. Widen the lobby to here' };
  const S = shafts().filter(s => s.bot <= 0 && s.top >= 0).sort((a, b) => Math.abs(a.x - r.x - 6) - Math.abs(b.x - r.x - 6))[0], a = S ? Math.min(r.x, S.x) : r.x, b = S ? Math.max(r.x + RW - 1, S.x + 2) : r.x + RW - 1, rows = []; let n = 0, up = new Set();
  for (let g = -1; g >= r.f; g--) { const now = new Set(), X = []; for (let x = a; x <= b; x++) { const c = cell(g, x); if (c) now.add(x); else if (g === -1 ? cell(0, x) : up.has(x)) { now.add(x); X.push(x); } } n += X.length; rows.push([g, X]); up = now; }
  const cost = TYPES.relic.cost + n * SLAB_COST; return { ok: G.money >= cost, why: G.money >= cost ? '' : 'Not enough money', cost, rows };
}
function digOut(r) { // dig down to it, and open it to the public
  const P = !shown(r) && digPlan(r); if (!P || !P.ok) { if (P) toast(P.why, 'bad'); return null; } for (const [g, X] of P.rows) if (X.length) { spend(X.length * SLAB_COST); for (const x of X) setCell(g, x, -1); dig(g, X); } invalidate();
  const u = placeUnit('relic', r.f, r.x); if (u) HOOK.event({ k: 'relic', r, id: u.id }); return u;
}
function nextRelic() { // for autopilot: one at three stars, another at four, the rest after that. The cheapest first
  const L = relics(), open = L.filter(shown).length; if (open >= (G.stars >= 5 ? 6 : G.stars - 2)) return null; return L.filter(r => !shown(r)).map(r => ({ r, p: digPlan(r) })).filter(q => q.p.cost).sort((a, b) => a.p.cost - b.p.cost).map(q => ({ r: q.r, k: q.r.k, f: q.r.f, cost: q.p.cost }))[0] || null;
}
const FINE = { hq: 1, exec: 1, penthouse: 1, suite: 1 }, valuables = () => Math.min(100, allObjs().filter(o => FINE[o.type] && o.occ).length), VAULT_FEE = 900; // who has something to lock away

// ---------- visitors ----------
function sendVisitors(u, n, stay, pk) {
  n = Math.round(n * wants(u.tier) * (0.6 + rating(u) / 175)); const share = Math.min(0.5, pk.reduce((a, g) => a + .12 * suits(g), 0));
  for (let i = 0; i < n; i++) {
    const p = makePerson('visitor', 0); p.stay = stay;
    if (pk.length && Math.random() < share) p.car = pick(pk).id;
    sched(G.tick + randInt(0, TPH - 1), p, u.id);
  }
}
const enough = t => Math.min(1, ((4 + G.pop / 400) / Math.max(1, count(t))) ** .6); // the town only needs so many cafés and boutiques, and a bigger tower more of them
function visitors(h, wd) {
  if (G.dark > G.tick) return; // nobody comes to a dark tower
  const pk = objsOf('parking').filter(u => !shut(u) && accessible(u)), c = crowd(), we = wd >= 5, w = we ? 1.35 : 1;
  if (h >= 10 && h <= 19) for (const u of objsOf('shop')) if (!shut(u)) sendVisitors(u, vary(Math.min(9, 3.4 * c) * (we ? 1.5 : 1) * enough('shop') * suits(u)), [120, 240], pk);
  if (h >= 8 && h <= 20) for (const u of objsOf('cafe')) if (!shut(u)) sendVisitors(u, vary(Math.min(9, 3.8 * c) * enough('cafe') * suits(u)), [120, 240], pk);
  for (const u of venues()) { if (shut(u)) continue; const n = guests(u, h, we); if (n) sendVisitors(u, vary(n * roomy(u) * perk(u, 'draw') * c * w * fresh(u) * suits(u) * ((u.type === 'spa' || u.type === 'rink') && relicOn('boat') ? 1.15 : 1) / count(u.type) ** .5), VENUE[u.type].stay, pk); }
}
function somewhere(h, near) { // an open place, the closer of two picked at random
  const L = [...venues(), ...objsOf('cafe'), ...objsOf('shop')].filter(o => o !== near && !shut(o) && openAt(o.type, h) && o.type !== 'ballroom'); if (!L.length) return null;
  const a = pick(L), b = pick(L); return near && Math.abs(b.f - near.f) < Math.abs(a.f - near.f) ? b : a;
}
function nextStop(p, u, t) { // make an evening of it, or head home
  p.n = (p.n || 0) + 1; const h = (t % TPD) / TPH; if (p.gala) { gala.push(p.waitT || 0); return 0; }
  if (p.n >= 3 || Math.random() > .1 + (VENUE[u.type] ? .12 : 0) + G.fame / 400) return 0;
  const o = somewhere(h, u); if (!o || (h > 22 && o.type !== 'club')) return 0; p.stay = [120, 240]; return o.id;
}
function nightOut(d0, a, b) { const t = rand(a, b), o = somewhere(t); return o && [d0 + Math.round(t * TPH), o.id]; } // for people who live, work or stay here
function metroPoint(p, coming) {
  const m = objsOf('metro')[0]; if (!m || shut(m) || isCrew(p) || !route(m.f, 0)) return null; if (coming) p.sub = Math.random() < .42;
  return p.sub ? { f: m.f, x: m.x + 2 + Math.random() * (m.w - 4) } : null;
}

// ---------- full houses, and what a price does to them ----------
const noRoom = (p, u) => !quiet && u.who.length > seatsIn(u) && !!maxOf(u.type) && !p.vip && !p.gala && p.home !== u.id; // they are counted among those inside already
function noteGuest(p, u) { u.pk = Math.max(u.pk || 0, u.who.length); if (p.kind === 'visitor') u.vn = (u.vn || 0) + 1; }
function turnAway(p, u) { // no room: on to another place, or home
  u.aw = (u.aw || 0) + 1; if (p.kind === 'visitor') { if (!p.evU) G.visN++; p.evU = u.id; } recordTrip(p); p.n = (p.n || 0) + 1;
  const o = p.kind === 'visitor' && p.n < 3 && Math.random() < .5 ? somewhere(clock(), u) : null; if (o) p.stay = [120, 240]; startTrip(p, o ? o.id : p.kind === 'visitor' ? 0 : p.home); if (p.st === IN && p.at === u.id) setOut(p), p.dead = p.kind === 'visitor';
}
function venueDay(u) { // each midnight: what the day was like, and which price would have earned the most
  const n = u.last || 0, a = u.away = u.aw || 0, max = seatsIn(u), v = (u.vn || 0) + a; u.peak = u.pk || 0; u.aw = u.vn = u.pk = 0; if (n + a < 4 || shut(u)) { u.sure = 0; return; }
  const all = n + a, q = a / all, brim = max ? Math.max(1, max / Math.max(1, u.peak)) : 99; // q: the share that found no room
  const take = t => { // the money at another price, next to n guests at this one: k times as many turn up, and the busier it is already, the fewer of those still fit in
    const k = (all - v + v * wants(t) / wants(u.tier)) / all, R = k > 1 ? a ? 1 + (k - 1) * clamp(.9 - 5.5 * q, .1, 1) : Math.min(k, brim) + .6 * Math.max(0, k - brim) : k * (1 - q * Math.max(0, 1 - 2.1 * (1 - k))) / (1 - q); return PRICE_MULT[t] * R; };
  let to = u.tier, b = take(to) * 1.08; for (const t of [0, 1, 2]) if (take(t) * (t > 1 ? .9 : 1) > b) { to = t; b = take(t) * 1.08; } // Low is for places nobody comes to
  u.sure = to !== u.tier && u.want === to && u.wasT === u.tier ? (u.sure || 0) + 1 : to !== u.tier ? 1 : 0; u.want = to; u.wasT = u.tier;
}
const venueBest = u => u.wasT === u.tier && u.want != null && u.sure ? u.want : u.tier || 0; // the price that would earn the most, as far as yesterday tells
function venueTip(u) { // one short sentence with what to do, or ''
  if (!quiet && isCat(u, 'hotel')) { const to = bookBest(u); return to === u.tier || shut(u) || G.tick < 2 * TPD ? '' : `At this price it is booked about ${Math.round(bookAt(u, u.tier) * 10)} nights in 10. A ${TIERS[to]} price would earn more.`; }
  if (quiet || !isFun(u.type) || u.wasT !== u.tier || !((u.last || 0) + (u.away || 0))) return ''; const to = venueBest(u), T = TYPES[u.type], a = u.away || 0, P = TIERS[to];
  if (u.sure >= 2 && to > u.tier) return `Only ${u.last.toLocaleString()} came yesterday. A ${P} price would bring in more money.`;
  if (u.sure >= 2 && to < u.tier) return a ? `Full at busy times, and ${a.toLocaleString()} turned away. A ${P} price would earn more.` : `People come here anyway. A ${P} price would earn more.`;
  return a > (u.last || 0) * .12 ? `Full at busy times: ${a.toLocaleString()} turned away yesterday. There is room in town for another ${T.name}.` : '';
}

// ---------- staff ----------
function staffUp(o) { const T = TYPES[o.type]; if (!T || !T.crew) return; for (let i = 0; i < T.crew; i++) { const p = makePerson(o.type === 'clean' ? 'cleaner' : 'guard', o.id); p.busy = 0; o.people.push(p); setIn(p, o.id); } }
function checkedOut(u) { u.dirty = 1; u.by = null; rev++; sweep(); }
const taken = u => u.by && !u.by.dead && u.by.busy === u.id;
const needsClean = u => u.dirty && !u.occ && !shut(u) && !taken(u) && u.noStaff !== today();
function sweep() { // every free cleaner to the nearest room that needs one
  const h = clock(); if (h < 7 || h >= 19) return; let L = null;
  for (const o of objsOf('clean')) for (const p of o.people) if (!p.busy && p.st === IN) { L = L || catObjs('hotel').filter(needsClean); if (!L.length) return; sendCleaner(p, L); }
}
function sendCleaner(p, L) {
  let best = -1, bd = Infinity; for (let i = 0; i < L.length; i++) { const u = L[i], d = Math.abs(u.f - p.f) * 4 + Math.abs(u.x - p.x); if (d < bd) { bd = d; best = i; } }
  if (best < 0) { p.busy = 0; if (p.at !== p.home) startTrip(p, p.home); return; }
  const u = L.splice(best, 1)[0]; p.busy = u.id; u.by = p; if (p.at === u.id) { crewArrive(p, u); return; }
  startTrip(p, u.id); if (p.st === IN) { p.busy = 0; u.by = null; u.noStaff = today(); u.noAccess = G.tick; } // no way to get there
}
function crewArrive(p, u) {
  if (p.kind === 'thief') return steal(p, u);
  if (u.id === p.home) { p.busy = 0; p.run = false; if (p.kind === 'cleaner') sweep(); else patrol(); return; }
  if (p.kind === 'cleaner') {
    if (!u.dirty) { sendCleaner(p, catObjs('hotel').filter(needsClean)); return; }
    later(u.pests ? randInt(260, 360) : randInt(80, 130), () => {
      if (p.dead || p.busy !== u.id) return; if (G.objs[u.id] === u && !u.occ) { if (u.pests) spend(1500); u.dirty = 0; u.pests = 0; u.by = null; rev++; }
      const h = clock(); p.busy = 0; if (h < 19) sendCleaner(p, catObjs('hotel').filter(needsClean)); else startTrip(p, p.home);
    }); return;
  }
  const crook = u.who.find(q => q.kind === 'thief' && !q.dead);
  if (crook) { const r = 1500 * G.stars; killPerson(crook); G.caught++; earn(r, u, true); toast(`Security caught a thief on ${flName(u.f)}. Reward: ${fmt(r)}`, '', { k: 'shield', id: u.id, q: 1 }); HOOK.event({ k: 'caught', id: u.id }); }
  if (u.fire) { later(randInt(30, 60), () => { if (!p.dead && u.fire && G.objs[u.id] === u) putOut(u, 'Security'); goHome(p); }); return; }
  goHome(p);
}
function goHome(p) { if (p.dead) return; const F = burning()[0]; if (F && p.kind === 'guard') { p.busy = F.id; if (p.at !== F.id) { startTrip(p, F.id); if (p.st !== IN) return; } } p.busy = 0; if (p.at !== p.home) startTrip(p, p.home); }
function callGuards(u, n) { // the closest free guards come running
  const L = []; for (const o of objsOf('guard')) if (!shut(o)) for (const p of o.people) if (!p.busy && p.st === IN && !p.dead) L.push(p);
  L.sort((a, b) => Math.abs(a.f - u.f) - Math.abs(b.f - u.f)); let sent = 0;
  for (const p of L.slice(0, n)) { p.busy = u.id; p.run = true; startTrip(p, u.id); if (p.st === IN) { p.busy = 0; p.run = false; } else sent++; }
  return sent;
}
function patrol() { const F = burning()[0]; if (F) callGuards(F, 4); }

// ---------- fire ----------
const burning = () => allObjs().filter(o => o.fire);
let engine = false; // the fire brigade is on its way
function ignite(u, from) { // from: the rooms this same fire has already reached
  if (shut(u)) return; const all = from || new Set(); all.add(u); const t0 = u.fire = G.tick; rev++; const on = () => G.objs[u.id] === u && u.fire === t0;
  for (const p of [...u.who]) if (!isCrew(p)) startTrip(p, 0);
  const creep = () => { if (!on()) return; const L = beside(u).filter(o => !shut(o)); if (L.length && Math.random() < .7) ignite(pick(L), all); later(randInt(200, 330), creep); };
  later(randInt(220, 330), creep); later(randInt(400, 500), () => { if (on()) burnOut(u); });
  const guards = callGuards(u, from ? 2 : 4);
  if (!from) {
    later(740, () => { const L = burning().filter(o => all.has(o)); if (L.length) { for (const o of L) putOut(o); toast('The city fire crew put out the last of it', 'warn'); } });
    toast(`Fire on ${flName(u.f)}! ${guards ? 'Security is on the way' : 'There is no security to send'}`, 'warn', { k: 'flame', id: u.id, big: 1 }); HOOK.event({ k: 'fire', id: u.id, guards }); if (G.auto && !guards) callEngine();
  }
}
function beside(u) { const s = new Set(); for (let f = u.f - 1; f <= topOf(u) + 1; f++) for (let x = u.x - 1; x <= u.x + u.w; x++) { if ((f < u.f || f > topOf(u)) && (x < u.x || x >= u.x + u.w)) continue; const c = cell(f, x); if (c > 0 && c !== u.id && TYPES[G.objs[c].type] && G.objs[c].type !== 'lobby') s.add(c); } return [...s].map(i => G.objs[i]); }
const engineCost = () => 20000 * G.stars;
function callEngine() {
  if (engine || !burning().length || G.money < engineCost()) return false; engine = true; spend(engineCost()); toast(`Fire crew called: ${fmt(engineCost())}`, 'warn');
  later(150, () => { engine = false; const L = burning(); if (L.length) { for (const o of L) putOut(o); toast('The fire crew has everything under control'); } }); return true;
}
function putOut(u, who) { u.fire = 0; u.ev -= 6; rev++; if (who && !burning().length) toast(`${who} put out the fire on ${flName(u.f)} in time`, '', { k: 'flame', id: u.id, big: 1 }); HOOK.event({ k: 'out', id: u.id }); }
function burnOut(u) { u.fire = 0; u.broke = 1; rev++; for (const p of [...u.who]) if (!isCrew(p)) startTrip(p, 0); if (u.occ) vacate(u, 'fire damage'); else toast(`${TYPES[u.type].name} on ${flName(u.f)} is badly burned and has to be repaired`, 'warn', { k: 'flame', id: u.id }); HOOK.event({ k: 'out', id: u.id }); }
// Damage has to be paid for, and then a crew has to come: there are only so many of them, so a bad day takes days to put right.
const wrecked = o => !!(o.broke || o.hurt || o.jam), WORK = { b: [11, 19], q: [9, 17], w: [3, 6], j: [6, 10] }, wreckKind = o => o.jam ? 'j' : o.broke ? 'b' : o.how === 'w' ? 'w' : 'q'; // hours of work: burned, cracked, under water, a jammed elevator
const repairCost = o => o.jam ? 1000 * Math.round(SHAFTS[o.type].perFloor * (o.top - o.bot + 1) * .3 / 1000 + 10) : Math.max(1, Math.round(TYPES[o.type].cost * (o.broke ? .35 : o.how === 'w' ? .12 : .3) / 1000)) * 1000;
const wrecks = () => allObjs().filter(wrecked), unpaid = () => wrecks().filter(o => !o.fix), crewsOf = () => 4 + 2 * G.stars + Math.floor(allObjs().length / 80), repairDays = n => Math.max(1, Math.round(Math.ceil(n / crewsOf()) * 13 / 24)), atWork = o => o.fix > 1;
function crews() { // once an hour, and whenever something is paid for: finish what is done, and start on what is next
  let busy = 0; const wait = []; for (const o of allObjs()) if (o.fix) { if (!wrecked(o)) o.fix = 0; else if (o.fix === 1) wait.push(o); else if (G.tick >= o.fix) mended(o); else busy++; }
  wait.sort((a, b) => (b.jam || 0) - (a.jam || 0) || (b.occ ? 1 : 0) - (a.occ ? 1 : 0)); for (const o of wait) { if (busy >= crewsOf()) break; busy++; o.fx = G.tick; o.fix = G.tick + Math.round(rand(...WORK[wreckKind(o)]) * TPH); rev++; }
}
function mended(o) { const jam = o.jam; if (o.broke) o.ev = 70; o.broke = o.hurt = o.fix = o.jam = 0; delete o.how; if (jam) invalidate(); else { o.dirty = o.pests = 0; rev++; } HOOK.mended(o); }
const tidyUp = o => { // a room from a file
  if (o.up != null) { o.up = LINE_OF[o.type] ? clamp(Math.round(+o.up) || 0, 0, 3) : 0; if (!o.up) delete o.up; }
  for (const k of ['dirty', 'pests', 'broke', 'fire', 'hurt', 'seen', 'last', 'loy', 'fix', 'fx']) if (o[k] != null) o[k] = clamp(Math.round(+o[k]) || 0, 0, 1e9); if (o.show) o.show = SHOWS[o.type] && typeof o.show === 'object' ? { t: String(o.show.t).slice(0, 60), f: clamp(+o.show.f || 0, 0, 1), big: o.show.big ? 1 : 0 } : undefined;
  if (o.hurt) o.how = o.how === 'w' ? 'w' : 'q'; else delete o.how; if (o.mine) o.mine = 1; if (o.party != null) o.party = Array.isArray(o.party) ? o.party.filter(h => h === 13 || h === 18) : []; if (o.book != null) o.book = String(o.book).slice(0, 60); if (o.fam) { o.fam = HOOK.cleanFam(o.fam, o.names); if (!o.fam) delete o.fam; }
};
function repair(u, soft) { if (!wrecked(u) || u.fix) return false; const n = repairCost(u); if (G.money < n) { if (!soft) toast('Not enough money', 'bad'); return false; } spend(n); u.fix = 1; crews(); rev++; return true; }

// ---------- thieves ----------
function sneakIn() { const L = allObjs().filter(o => (o.occ && (isCat(o, 'office') || isCat(o, 'condo'))) || o.type === 'shop' || o.type === 'restaurant'); if (L.length) sched(G.tick + randInt(1, 300), makePerson('thief', 0), pick(L).id); }
function steal(p, u) {
  p.loot = Math.round(randInt(15, 40) * G.stars) * 100; p.from = u.id; later(randInt(110, 190), () => { if (!p.dead) startTrip(p, 0); });
  if (count('guard') && Math.random() < Math.min(.92, .55 + .15 * count('guard')) && callGuards(u, 2)) { toast(`Someone suspicious on ${flName(u.f)}. Security is checking`, '', { k: 'shield', id: u.id, q: 1 }); HOOK.event({ k: 'thief', id: u.id }); }
}
function thiefGone(p) { p.dead = true; if (!p.loot) return; spend(p.loot); toast(`A thief slipped out with ${fmt(p.loot)}${count('guard') ? '' : '. A Security Office would help'}`, 'warn', { k: 'shield', q: count('guard') > 0 }); }

// ---------- important visitors ----------
// Every week or two somebody important spends a night here and scores the tower out of 100. The fourth and the fifth star are theirs to give.
const VIP_PASS = { 4: 75, 5: 90 }, VIP_RAVE = 90, VIP_POOR = 50, VIP_HOUR = 15;
const MARKS = [['door', 'Arrival'], ['night', 'Their room'], ['lift', 'Elevators'], ['fun', 'What they came for'], ['care', 'Clean and safe']]; // twenty points each
const good = (t, r = 60) => objsOf(t).filter(u => !shut(u) && accessible(u) && rating(u) >= r).length, freshShow = t => objsOf(t).some(u => !shut(u) && u.show && u.show.f > .75);
// what each of them hopes to find, named the day before: [what they want, how much of it there is, how much they want, the room that helps]
const WISHES = {
  'travel writer': [['a suite on floor 25 or higher', () => catObjs('hotel').some(u => u.type === 'suite' && u.f >= 25 && !shut(u)) ? 1 : 0, 1, 'suite'], ['a pool and spa', () => good('spa'), 1, 'spa']],
  'food critic': [['three good restaurants', () => good('restaurant') + good('foodhall'), 3, 'restaurant'], ['food grown in the building', () => good('farm', 0), 1, 'farm']],
  'film star': [['a film or a play that just opened', () => freshShow('cinema') || freshShow('theatre') ? 1 : 0, 1, 'cinema'], ['a nightclub to be seen in', () => good('club'), 1, 'club']],
  'city inspector': [['a Security Office within ten floors of everyone', () => 1 - unguarded() > .95 ? 1 : 0, 1, 'guard'], ['a clinic and Housekeeping', () => Math.min(1, count('clinic')) + Math.min(1, count('clean')), 2, 'clean']],
  'architecture critic': [['a sky lobby', () => objsOf('lobby').some(o => o.f > 0) ? 1 : 0, 1, 'lobby'], ['an aquarium, a garden or a theater', () => good('aquarium') + good('garden') + good('theatre'), 1, 'theatre']],
  'retired champion': [['a bowling alley and an ice rink', () => Math.min(1, good('bowling')) + Math.min(1, good('rink')), 2, 'rink'], ['somewhere to swim', () => good('spa'), 1, 'spa']],
  'pop singer': [['live music in a Jazz Cellar', () => good('jazz'), 1, 'jazz'], ['a ballroom', () => good('ballroom'), 1, 'ballroom']],
};
const VIP_JOBS = Object.keys(WISHES), wishOf = V => V && WISHES[V.j] && WISHES[V.j][V.w ? 1 : 0], wishShare = V => { const W = wishOf(V); return W ? clamp(W[1]() / W[2], 0, 1) : 0; };
const vipRow = n => STAR_REQS[n].find(r => r[4]), vipReady = n => !!(STAR_REQS[n] && vipRow(n) && G.vipOk < n && STAR_REQS[n].every(r => r[4] || r[1](G) >= r[2])); // is a VIP all that is missing for the next star?
const anA = w => /^[aeiou]/i.test(w) ? 'an' : 'a', vipIs = V => `${V.n}, ${anA(V.j)} ${V.j}`;
const vipRoom = () => { // the best room there is, ready for somebody who notices everything
  const v = u => (u.type === 'suite' ? 200 : u.type === 'pods' ? 0 : 80) + rating(u) - (u.dirty ? 60 : 0) - (u.pests ? 90 : 0); return catObjs('hotel').filter(u => !shut(u) && !u.occ && accessible(u)).sort((a, b) => v(b) - v(a))[0] || null;
};
const roomMark = u => !u ? 0 : 20 * (u.type === 'suite' ? 1 : u.type === 'pods' ? .35 : .6) * clamp((rating(u) - 20) / 72, 0, 1) * (u.dirty ? .4 : 1);
const liftMark = w => 20 * clamp(1 - (w - 2) / 26, 0, 1); // w: ticks they waited on an ordinary trip
const kindsOut = () => Object.keys(VENUE).concat('cafe', 'shop').filter(running);
const funMark = (q, wish) => 9 * wish + 6 * Math.min(1, kindsOut().length / 18) + 5 * clamp((q - 45) / 45, 0, 1); // q: how good the places they went to were
function unguarded() { const top = towerTop(), L = objsOf('guard').filter(u => !shut(u)); let alone = 0, n = 0; for (let f = 1; f <= top; f += 3, n++) if (!L.some(o => Math.abs(o.f - f) <= 10)) alone++; return n ? alone / n : 0; } // the share of the tower with no guard near
function careMark() {
  const rooms = catObjs('hotel'), bad = rooms.filter(u => u.pests || (u.dirty > 1 && !u.occ)).length;
  return clamp(20 - G.trash * 1.5 - Math.min(8, bad) - 8 * unguarded() - Math.min(8, 2 * allObjs().filter(o => wrecked(o) || o.fire).length), 0, 20);
}
const doorMark = p => padOk() ? p && !p.air ? 10 : 20 : running('metro') ? 10 : count('parking') > 1 ? 8 : 5; // a helicopter beats a taxi
const typicalWait = () => { let s = 0, n = 0; for (const o of allObjs()) if (o.occ && o.tw != null) { s += o.tw; n++; } return n > 4 ? s / n : 14; };
function vipMarks(p) { // what they gave, or, without a visitor, what they would give today
  if (p) { const w = p.vw.length ? p.vw.reduce((a, b) => a + b, 0) / p.vw.length : 60, q = p.vs.length ? p.vs.reduce((a, b) => a + b, 0) / p.vs.length : 30; return [doorMark(p), p.vn || 0, liftMark(w), funMark(q, p.wish || 0), careMark()].map(v => Math.round(v)); }
  const best = catObjs('hotel').filter(u => !shut(u)).sort((a, b) => roomMark(b) - roomMark(a))[0], L = [...venues(), ...objsOf('cafe'), ...objsOf('shop')].filter(u => !shut(u)); return [doorMark(), roomMark(best), liftMark(typicalWait()), funMark(L.length ? L.reduce((a, u) => a + rating(u), 0) / L.length : 0, G.visit ? wishShare(G.visit) : 0), careMark()].map(v => Math.round(v));
}
const vipSum = m => m.reduce((a, b) => a + b, 0);
function vipCall(n) { // n: the star they decide on, or 0 for a visit that is only about the tower's name
  const V = G.visit = { k: 'due', n: newName(), j: pick(VIP_JOBS), w: randInt(0, 1), d: today() + 1, for: n }, W = wishOf(V)[0];
  toast(`${vipIs(V)}, arrives tomorrow at 3 PM`, n ? 'big' : '', { k: 'crown', big: n ? 1 : 0, q: !n && G.auto, page: 'vip', more: n ? `One night here decides the ${['', '', '', '', 'fourth', 'fifth'][n]} star, and it takes ${VIP_PASS[n]} points. They hope for ${W}` : `They hope for ${W}, and the whole city will hear what they thought` }); HOOK.event({ k: 'vipCall', V }); return V;
}
function vipArrive() {
  const V = G.visit, u = vipRoom(), p = makePerson(u ? 'guest' : 'visitor', u ? u.id : 0, V.n); V.k = 'here'; V.d = today(); Object.assign(p, { vip: V.j, vs: [], vw: [], vk: [], vn: 0, stay: [150, 260] }); vip = p; if (u) { u.occ = true; u.paid = false; u.people = [p]; u.names = [p.name]; rev++; }
  p.air = padOk() && !!route(0, padFloor()); const o = u || vipNext(p); if (!o) { p.dead = true; return verdict(p); } if (p.air) HOOK.event({ k: 'chopper', vip: 1 }); sched(G.tick + (p.air ? 60 : 30), p, o.id);
  toast(`${V.n} is here${p.air ? ', by helicopter' : ''}`, '', { k: 'crown', q: G.auto, more: u ? `They have ${u.type === 'suite' ? 'the suite' : 'a room'} on ${flName(u.f)} tonight` : 'There was no room to give them, so they leave this evening' }); HOOK.event({ k: 'vip', p });
}
function vipNext(p) { // a place they have not been yet, and of the kind they like best the finest one
  const h = clock() + .6, L = [...venues(), ...objsOf('cafe'), ...objsOf('shop')].filter(o => o.type !== 'ballroom' && !p.vk.includes(o.type) && !shut(o) && openAt(o.type, h) && accessible(o)); if (!L.length) return null;
  const k = pick([...new Set(L.map(o => o.type))]); return L.filter(o => o.type === k).sort((a, b) => rating(b) - rating(a))[0];
}
function vipSeen(p, u) { // they notice how long it took, and what it was like when they got there
  p.vw.push(p.waitT || 0); p.wish = Math.max(p.wish || 0, wishShare(G.visit)); const go = (t, to) => sched(G.tick + t, p, to), h = clock();
  if (u.id === p.home) { if (!p.vn) p.vn = roomMark(u); const o = p.vk.length < 5 && h >= 12 && h < 21.4 && vipNext(p); if (o) return go(randInt(70, 160), o.id); hpush({ t: dayStart() + (h > 12 ? TPD : 0) + Math.round(rand(9.2, 10.2) * TPH), p, to: 0, checkout: true }); return; }
  p.vk.push(u.type); p.vs.push(rating(u)); const s = randInt(170, 330), late = h + s / TPH > 21.8 || h < 5, o = !late && p.vk.length < 5 && vipNext(p); go(s, o ? o.id : p.home || 0);
}
function verdict(p) { // on the way out
  const V = G.visit; if (vip === p) vip = null; if (!V) return; G.visit = null; const m = vipMarks(p), s = vipSum(m), n = V.for, ok = !n || s >= VIP_PASS[n], d = today(); G.vipLast = { n: V.n, j: V.j, d, for: n, m, s, ok: ok ? 1 : 0 };
  G.vipAt = d + (G.stars >= 5 && !G.rave ? randInt(5, 8) : randInt(8, 13)); const low = MARKS.map((q, i) => [m[i], q[1]]).sort((a, b) => a[0] - b[0])[0], why = `${low[1]} got ${low[0]} of 20`;
  if (s >= VIP_RAVE) { G.fame = Math.min(100, G.fame + 8); G.press = d + 6; G.rave = true; G.raves++; } else if (s < VIP_POOR) G.fame = Math.max(0, G.fame - 6);
  if (n && ok) { G.vipOk = Math.max(G.vipOk, n); toast(`${V.n} gave the tower ${s} out of 100`, 'big', { k: 'crown', big: 1, page: 'vip', more: s >= VIP_RAVE ? 'A rave: 8 more fame, and 25% more visitors for six days' : 'Good enough for another star' }); }
  else if (n) { G.vipTry = d + 4; toast(`${V.n} gave the tower ${s} out of 100, and it takes ${VIP_PASS[n]}`, 'warn', { k: 'crown', page: 'vip', more: `${why}. Another VIP can come in four days` }); }
  else if (s >= VIP_RAVE) toast(`${V.n} loved the tower: ${s} out of 100`, 'big', { k: 'crown', big: 1, page: 'vip', more: '8 more fame, and 25% more visitors for six days' });
  else toast(`${V.n} gave the tower ${s} out of 100`, s < VIP_POOR ? 'warn' : '', { k: 'crown', q: G.auto && s >= VIP_POOR, page: 'vip', more: s < VIP_POOR ? `${why}. That cost 6 fame` : why });
  HOOK.event({ k: s >= VIP_RAVE ? 'rave' : 'verdict', p, R: G.vipLast }); if (n && ok) checkStars();
}
function vipHour(h, d) { // once an hour: is somebody on the way, here, or overdue?
  if (vip && vip.dead) vip = null; const V = G.visit, n = vipReady(G.stars + 1) ? G.stars + 1 : 0;
  if (!V) { if (h >= 8 && h <= 20 && G.stars >= 3 && (n ? d >= G.vipTry : d >= G.vipAt)) vipCall(n); return; }
  if (V.k === 'due') { if (n && !V.for) V.for = n; if (d > V.d || (d === V.d && h >= VIP_HOUR)) { if (h < VIP_HOUR || h > 17) V.d = d + (h > 17 ? 1 : 0); else vipArrive(); } return; }
  if (!vip) { V.k = 'due'; V.d = d + 1; } else if (d > V.d + 1 || (d > V.d && h >= 13)) { const p = vip; if (p.vs.length || p.vn) { verdict(p); } else { vip = null; V.k = 'due'; V.d = d + 1; } p.vip = ''; if (p.home && G.objs[p.home]) { p.checkout = true; startTrip(p, 0); } } // lost on the way, or their room is gone: they come back tomorrow
}

// ---------- the tower lights ----------
const BEAM = { cost: 600000, star: 4, upkeep: 2000, from: 20, to: 23, draw: .2, old: 6 }; // it plays in these hours, this many more people come out to see it, and after so many days they have seen it
const BEAMS = { waves: 'Waves', heart: 'Hearts', words: 'Words', stars: 'Falling stars', stripes: 'Stripes', beat: 'Music', rings: 'Rings', rainbow: 'Rainbow', fish: 'Aquarium' };
const BEAM_COLS = { gold: ['Gold', 0xffc02e], red: ['Red', 0xff3048], pink: ['Pink', 0xff5fb0], purple: ['Purple', 0x8a4dff], blue: ['Blue', 0x2f6bff], teal: ['Teal', 0x1fd6c0], green: ['Green', 0x3ddc64], white: ['White', 0xf2f4ff] };
const newBeam = (k = 'waves') => ({ k, a: 'teal', b: 'purple', w: '', d: G ? today() : 0, own: 0, off: 0, re: 0 }), beamNew = () => G.beam ? clamp(1 - (today() - G.beam.d - BEAM.old) * .1, .3, 1) : 0;
const beamOn = (h = clock()) => !!G.beam && !G.beam.off && G.dark <= G.tick && h >= BEAM.from && h < BEAM.to, beamPull = () => beamOn() ? 1 + BEAM.draw * beamNew() : 1;
function fitBeam() { if (G.beam || G.stars < BEAM.star || G.money < BEAM.cost) return false; spend(BEAM.cost); G.beam = newBeam(); return true; }
function apBeam() { // autopilot: a new picture once people have seen this one, unless the player chose it
  const B = G.beam; if (!B) { if (G.stars >= BEAM.star && purse('beam') >= BEAM.cost && fitBeam()) { paidJar('beam'); apLog('Put lights on the front of the tower. The show starts at 8 PM'); } return; }
  if (B.own || B.off || beamNew() > .75) return; B.k = pick(Object.keys(BEAMS).filter(k => k !== B.k)); [B.a, B.b] = pick([['teal', 'purple'], ['gold', 'blue'], ['pink', 'blue'], ['white', 'blue'], ['green', 'teal'], ['gold', 'red'], ['red', 'purple']]); B.d = today(); apLog(`Changed the light show to ${BEAMS[B.k].toLowerCase()}`);
}

// ---------- the helipad ----------
// It is not part of any floor: it stands on the roof, and rises with it whenever the tower grows.
const PAD = { w: 12, cost: 900000, move: 60000, upkeep: 3000, star: 3, minF: 10, fee: 7000 };
let padKey = '', padWas = 0;
function roofAt(x) { for (let f = Math.min(MAXF, G.top); f > 0; f--) for (let i = 0; i < PAD.w; i++) if (cell(f, x + i)) return f; return 0; } // the highest floor under a pad that starts here
function padFloor() { if (!G.pad) return 0; const k = srev + '|' + G.pad.x; if (k !== padKey) { padKey = k; padWas = roofAt(G.pad.x); } return padWas; }
const padOk = () => !!G.pad && padFloor() > 0;
function checkPad(x) {
  x = clamp(x, G.lotL, G.lotR - PAD.w); const f = roofAt(x), cost = G.pad ? PAD.move : PAD.cost; let n = 0; for (let i = 0; i < PAD.w; i++) if (cell(f, x + i)) n++;
  if (G.stars < PAD.star) return { ok: false, x, f, why: `Needs ${PAD.star}★` }; if (f < PAD.minF) return { ok: false, x, f, why: `A helipad needs a roof on floor ${PAD.minF} or higher` }; if (n < 7) return { ok: false, x, f, why: 'The roof is too narrow here' };
  return G.money < cost ? { ok: false, x, f, n, why: 'Not enough money', cost } : { ok: true, x, f, n, cost };
}
function placePad(x) { const r = checkPad(x); if (!r.ok) { toast(r.why, 'bad'); return false; } spend(r.cost); G.pad = { x: r.x }; padKey = ''; invalidate(); return true; }
function removePad() { if (!G.pad) return false; G.pad = null; invalidate(); return true; }
function landing() { // a charter flight: a fee, and a few people with money to spend
  if (!padOk() || G.halt > G.tick || !route(0, padFloor())) return false; earn(PAD.fee, G.pad); HOOK.event({ k: 'chopper' });
  for (let i = randInt(2, 3); i > 0; i--) { const o = somewhere(clock() + .5); if (!o) break; const p = makePerson('visitor', 0); p.air = true; p.stay = [150, 300]; sched(G.tick + 40 + i * 6, p, o.id); } return true;
}

// ---------- the last goal, after five stars ----------
const ICON_REQS = [['People', () => reach(), 12500, 'hq'], ['Observatory', () => count('observatory'), 1, 'observatory'], ['A rave review from a VIP', () => G.rave ? 1 : 0, 1, '', 'vip']];
function checkIcon() { if (G.icon || G.stars < 5 || !ICON_REQS.every(r => r[1](G) >= r[2])) return; G.icon = true; G.rank = Math.max(1, G.rank); toast('Skyward is a skyline icon. Postcards are being printed.', 'big', { k: 'crown', big: 1 }); HOOK.icon(); HOOK.title(1); }

// ---------- digging ----------
function dig(f, xs) { // the deeper, the better the finds
  if (f >= 0) return; for (const x of xs) { const k = -f * 1000 + x; if (hash(G.seed + k * 7) < .004 - f * .001 && !G.found.includes(k)) { G.found.push(k); if (!G.gift) later(3, payGift); G.gift += 1000 * Math.round(20 + hash(G.seed + k * 13) * 80 * (.6 - f * .12)); } } }
function payGift() { if (!G.gift) return; const n = G.gift; G.gift = 0; earn(n); const much = !quiet && n > evPay(.1); toast(`The diggers found something old and valuable: ${fmt(n)}`, much ? 'big' : '', { k: 'dig', big: much ? 1 : 0, q: much ? 0 : 1 }); if (much) HOOK.event({ k: 'find' }); }

const trashRoom = () => Math.round((1500 + 1800 * objsOf('recycle').reduce((a, u) => a + (shut(u) ? 0 : roomy(u) * perk(u, 'cap') * suits(u)), 0)) * HOOK.bins()); // people whose trash gets taken care of

// ---------- by the hour and by the day ----------
function lifeHour(h) {
  const wd = dow(), d = today();
  for (const t of ['clean', 'guard']) for (const o of objsOf(t)) for (const p of o.people) if (!active.has(p) && (p.st === OUT || (p.st === IN && p.at === p.home))) { p.busy = 0; if (p.st === OUT) setIn(p, o.id); } // back at their desks
  if (h >= 7 && h < 19) sweep();
  if (h === 14 && !count('clean')) { // a cleaning firm covers a small hotel
    const L = catObjs('hotel').filter(u => u.dirty && !u.occ && !shut(u)), n = d <= G.grace ? L.length : 12;
    for (const u of L.slice(0, n)) { u.dirty = 0; u.pests = 0; } if (L.length) { spend(300 * Math.min(n, L.length)); rev++; }
    if (L.length > n) toast(`${L.length - n} hotel rooms are still dirty. Housekeeping would keep up`, 'warn', { q: G.auto });
  }
  const odds = [0, .4, 1, 2][G.often]; if (!G.calm && odds && G.stars >= 2 && d > G.grace) {
    if (h >= 8 && h <= 23 && Math.random() < .005 * odds && !burning().length) { const L = allObjs().filter(o => TYPES[o.type] && o.type !== 'lobby' && o.type !== 'guard' && o.f >= -1 && !shut(o)), k = L.filter(o => o.type === 'cafe' || o.type === 'restaurant'); const u = pick(k.length && Math.random() < .4 ? k : L); if (u) ignite(u); }
    if (h >= 9 && h <= 20 && Math.random() < .008 * odds) sneakIn();
  }
  crews(); vipHour(h, d); if (!quiet && h >= 9 && h <= 19 && G.pad && Math.random() < .1 + G.fame / 450 && !(G.ev && G.ev.k === 'storm')) landing();
  if (h === 18 && festive(d)) { toast('Lantern Night: 40% more visitors today', '', { k: 'spark', q: 1 }); HOOK.event({ k: 'lanterns' }); }
  checkIcon(); checkFame(); HOOK.surprise(h);
}
function lifeDay(d, wd) {
  labDay();
  G.vis = Math.round(G.vis ? G.vis * .5 + G.visN * .5 : G.visN); G.visN = 0;
  const t = fameTarget(); G.fame = clamp(G.fame + (t - G.fame) * (t > G.fame ? .22 : .1), 0, 100);
  for (const u of allObjs()) if (TYPES[u.type]) {
    if (u.seen != null || u.last) { u.last = u.seen || 0; u.seen = 0; } if (!quiet && isFun(u.type)) venueDay(u); if (u.show) u.show.f = Math.max(.05, u.show.f * (.955 + .009 * upOf(u)));
    if (u.type === 'ballroom') { u.party = []; if (Math.random() < .5 + G.fame / 150) u.party.push(18); if (wd >= 5 && Math.random() < .5 + G.fame / 200) u.party.push(13); u.book = u.party.length ? pick(PARTIES)() : ''; }
    if (u.broke && u.occ) u.occ = false;
  }
  for (const u of catObjs('hotel')) if (u.dirty && !u.occ && d > G.grace) { if (++u.dirty > 3 && !u.pests) { u.pests = 1; rev++; toast(`Pests in an uncleaned hotel room on ${flName(u.f)}`, 'warn', { q: G.auto }); } else if (u.pests && Math.random() < .25) { const o = beside(u).find(q => isCat(q, 'hotel') && !q.pests && !q.occ); if (o) { o.pests = 1; o.dirty = Math.max(4, o.dirty || 0); rev++; } } }
  // trash: the city collects a little, recycling centers take the rest
  const load = reach(), cap = trashRoom(), over = d > G.grace && load > cap ? clamp((load - cap) / load * 40, 3, 18) : 0;
  if (over && !G.trash) toast('Trash is piling up. The tower needs another Recycling Center', 'warn', { q: G.auto }); G.trash = Math.round((over > G.trash ? Math.min(over, G.trash + 3) : Math.max(over, G.trash - 5)) * 10) / 10;
  // a few tenants wake up with a cough
  if (G.stars >= 3 && G.pop > 800 && d > G.grace) {
    const L = people.filter(p => !p.dead && (p.kind === 'worker' || p.kind === 'resident')), C = objsOf('clinic').filter(u => !shut(u) && accessible(u)); let sad = 0;
    for (let i = vary(G.pop / 250); i > 0 && L.length; i--) { const p = pick(L), u = G.objs[p.home]; if (!u) continue; if (C.length) { const t = d * TPD + Math.round(rand(10, 16) * TPH); sched(t, p, pick(C).id); sched(t + randInt(150, 300), p, u.id); u.ev = Math.min(100, u.ev + 2); } else { u.ev -= 7; sad++; } }
    if (sad && d % 5 === 0) toast(`${sad} tenants felt unwell and had nowhere to go. A Clinic would help`, 'warn', { q: G.auto });
  }
}

// ---------- the research lab ----------
/* Scientists work out better versions of what the tower is made of, one line at a time and three steps to a line.
   Whatever is built later comes with all of it. What is there already has to be fitted, for a share of what it cost. */
const LINES = { // on: the kinds of room, or a whole category. does: one step, in words. w: how much a tower gains, for autopilot and for the lab's own choice
  office: { name: 'Offices', icon: 'office', cat: 'office', does: '6% more rent, and happier people', mood: 3, w: 1, steps: ['Quiet air', 'Desks that stand up', 'Daylight lamps'] },
  home:   { name: 'Homes', icon: 'home', cat: 'condo', does: 'A quarter more in service charges, and happier people', mood: 4, w: .8, steps: ['Thicker walls', 'Warm floors', 'Kitchens that help'] },
  hotel:  { name: 'Hotel rooms', icon: 'bed', cat: 'hotel', does: '6% more a night, and happier guests', mood: 3, pay: .06, w: 1, steps: ['Cloud mattresses', 'Rain showers', 'Windows that dim'] },
  food:   { name: 'Food and shops', icon: 'cup', on: ['cafe', 'restaurant', 'foodhall', 'shop'], does: '8% more on every bill', pay: .08, w: 1.3, steps: ['Order from your seat', 'Open kitchens', 'Tasting counters'] },
  screen: { name: 'Cinemas and theaters', icon: 'mask', on: ['cinema', 'theatre'], does: '6% more guests, and shows stay fresh longer', draw: .06, w: 1.1, steps: ['Sound from everywhere', 'Reclining seats', 'Laser light'] },
  night:  { name: 'Nightlife', icon: 'music', on: ['club', 'jazz', 'ballroom'], does: 'A quarter less noise, and 6% more from every guest', pay: .06, w: 1, steps: ['Floating floors', 'Double doors', 'Silent walls'] },
  play:   { name: 'Games and sports', icon: 'ball', on: ['arcade', 'bowling', 'rink', 'arena'], does: '10% more guests, and room for them', draw: .1, seats: .1, w: 1.1, steps: ['Quicker turnstiles', 'Team play', 'Instant replays'] },
  wonder: { name: 'Sights', icon: 'spark', on: ['aquarium', 'garden', 'spa', 'observatory', 'cavern', 'relic', 'forum'], does: '10% more guests, and 8% more fame', draw: .1, fame: .08, w: 1.2, steps: ['Audio guides', 'Evening lights', 'Tours behind the scenes'] },
  lift:   { name: 'Elevators', icon: 'lift', does: 'Every car takes 12% more people', w: 2.2, steps: ['Wider doors', 'Slim motors', 'Cars that share the calls'] },
  green:  { name: 'Machinery', icon: 'recycle', on: ['recycle', 'power', 'farm', 'dock'], does: 'Recycling, power, farms and docks do 15% more', cap: .15, w: .8, steps: ['Smart sorting', 'Heat pumps', 'Robot carts'] },
};
const LINE_OF = {}; for (const k in LINES) for (const t in TYPES) if (LINES[k].cat ? TYPES[t].cat === LINES[k].cat : (LINES[k].on || []).includes(t)) LINE_OF[t] = k; for (const t in SHAFTS) LINE_OF[t] = 'lift';
const NEED = [50, 130, 280], STEP_STAR = [2, 3, 4], PATENT = 110, FUND = [0, 3000, 9000], FUND_X = [1, 1.5, 2]; // research points for each step, the star it takes, and what more money for the scientists does
const freshLab = () => ({ on: '', p: {}, lv: {}, fund: 0, n: 0, pat: 0, mine: 0, mf: 0 }); // the line they work on, points and steps so far by line, the budget, inventions and patents so far; mine: the player chose the line, mf: the budget
function cleanLab(o) {
  const b = freshLab(); if (!o || typeof o !== 'object') return b; const N = (v, a, z) => clamp(Math.round(+v) || 0, a, z);
  for (const k in LINES) { const v = N(o.lv && o.lv[k], 0, 3), p = clamp(+(o.p && o.p[k]) || 0, 0, 200); if (v) b.lv[k] = v; if (p) b.p[k] = p; b.n += v; } { const p = clamp(+(o.p && o.p.patent) || 0, 0, PATENT); if (p) b.p.patent = p; }
  if (o.on === 'patent' || Object.hasOwn(LINES, String(o.on))) b.on = String(o.on); b.fund = N(o.fund, 0, 2); b.pat = N(o.pat, 0, 1e6); b.mine = o.mine ? 1 : 0; b.mf = o.mf ? 1 : 0; return b;
}
const lineLv = k => G.lab.lv[k] || 0, lvFor = t => LINE_OF[t] ? lineLv(LINE_OF[t]) : 0, upOf = u => u.up || 0; // steps invented, and steps this very room has
const perk = (u, what) => { const L = u.up && LINES[LINE_OF[u.type]]; return L && L[what] ? 1 + L[what] * u.up : 1; }, liftMood = u => { const L = u.up && LINES[LINE_OF[u.type]]; return L && L.mood ? L.mood * u.up : 0; };
const labsOn = () => objsOf('lab').filter(u => u.occ && !shut(u) && accessible(u));
const labMax = () => G.stars < 2 ? 0 : G.stars - 1 + (G.rank >= 2 ? 1 : 0) + (G.rank >= 4 ? 1 : 0), labsBusy = () => Math.min(labMax(), labsOn().length); // there are only so many scientists: labs past that only pay rent
const labRate = (f = G.lab.fund) => labsOn().map(u => (.5 + rating(u) / 200) * suits(u)).sort((a, b) => b - a).slice(0, labMax()).reduce((a, b) => a + b, 0) * 10 * FUND_X[f] * (relicOn('star') ? 1.15 : 1); // points a day
const canStudy = k => k === 'patent' ? true : Object.hasOwn(LINES, k) && lineLv(k) < 3 && G.stars >= STEP_STAR[lineLv(k)], needOf = k => k === 'patent' ? PATENT : NEED[Math.min(2, lineLv(k))], patentPay = () => 45000 * G.stars;
const inLine = k => k === 'lift' ? shafts() : allObjs().filter(o => LINE_OF[o.type] === k), stepCost = u => SHAFTS[u.type] ? Math.round(SHAFTS[u.type].car * .15 * u.cars.length / 100) * 100 : Math.max(500, Math.round(TYPES[u.type].cost * .05 / 100) * 100);
const fitCost = u => Math.max(0, lvFor(u.type) - upOf(u)) * stepCost(u), toFit = k => inLine(k).filter(u => fitCost(u) > 0 && !(TYPES[u.type] && shut(u)));
function lineWorth(k) { const L = inLine(k); return L.reduce((a, u) => a + (SHAFTS[u.type] ? SHAFTS[u.type].car * u.cars.length * .5 : TYPES[u.type].cost), 0) * LINES[k].w / (needOf(k) - (G.lab.p[k] || 0) * .9); }
function nextStudy() { let to = 'patent', b = 0; for (const k in LINES) if (canStudy(k)) { const v = lineWorth(k) + 1; if (v > b) { b = v; to = k; } } return to; } // what would do this tower the most good for the least work
function study(k, mine) { if (!canStudy(k)) return false; G.lab.on = k; G.lab.mine = mine ? 1 : 0; return true; }
function setFund(n, mine) { G.lab.fund = clamp(n, 0, 2); G.lab.mf = mine ? 1 : 0; }
function labDay() { // each midnight
  const R = G.lab, n0 = labsBusy(); if (!n0) return; let cost = FUND[R.fund] * n0; if (cost && G.money < cost * 3) { R.fund = 0; cost = 0; if (!quiet) toast('There is no money for extra research. The labs go on without it', 'warn', { k: 'flask', page: 'lab', q: G.auto }); } if (cost) spend(cost);
  if (!canStudy(R.on)) study(nextStudy()); else if (R.on === 'patent' && !R.mine && nextStudy() !== 'patent') study(nextStudy());
  const k = R.on; R.p[k] = (R.p[k] || 0) + labRate(); if (R.p[k] < needOf(k)) return; R.p[k] -= needOf(k);
  if (k === 'patent') { R.pat++; earn(patentPay()); if (!quiet) toast(`Another company bought one of the lab's patents for ${fmt(patentPay())}`, '', { k: 'flask', q: 1 }); return; }
  const v = R.lv[k] = lineLv(k) + 1; R.n++; const L = toFit(k), c = L.reduce((a, u) => a + fitCost(u), 0), S = LINES[k].steps[v - 1]; study(nextStudy());
  if (!quiet) { logLine(`The lab invented ${S.toLowerCase()} for ${LINES[k].name.toLowerCase()}`, { k: 'flask' }); HOOK.event({ k: 'invent', line: k, v, name: S, n: L.length, cost: c }); }
}
function fit(u) { const c = fitCost(u); if (!c || G.money < c) return false; spend(c); u.up = lvFor(u.type); rev++; return true; }
function fitLine(k, most = G.money) { // as many as the money goes for, the ones people use first
  let n = 0, c = 0; for (const u of toFit(k).sort((a, b) => (b.occ ? 1 : 0) - (a.occ ? 1 : 0) || (b.earned || 0) - (a.earned || 0))) { const x = fitCost(u); if (c + x > most || !fit(u)) break; c += x; n++; } return { n, c };
}
function apLab() { // autopilot, once a day: the budget, and fitting what was invented
  const R = G.lab; if (!R.mf && labsOn().length) R.fund = spare() > 12e6 ? 2 : spare() > 2.5e6 ? 1 : 0;
  let left = Math.max(0, spare() * .3); if (left < 5000) return;
  for (const k of Object.keys(LINES).filter(k => lineLv(k)).sort((a, b) => LINES[b].w - LINES[a].w)) { const { n, c } = fitLine(k, left); left -= c; if (n > 2) { apLog(`Fitted ${LINES[k].steps[lineLv(k) - 1].toLowerCase()} in ${n} ${k === 'lift' ? 'elevators' : 'rooms'}`); break; } }
}

'use strict';
/* Skyward — an original tower tycoon. One tick = 10 game seconds. */

// ---------- constants ----------
const COLS = 120, MINF = -5, MAXF = 75, NF = MAXF - MINF + 1;
const CW = 10, FH = 30;
const TPH = 360, TPD = TPH * 24;
const DAYN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SAVE_KEY = 'skyward-save-v1';
const SPEEDS = [0, 45, 180, 720]; // ticks per real second
const SLAB_COST = 500;
const OUT = 0, IN = 1, WALK = 2, WAIT = 3, RIDE = 4, STAIRS = 5;

const TYPES = {
  lobby:   { name: 'Lobby', icon: '🛎️', perCell: 3000, star: 1, col: '#e3d8bf', desc: 'Ground floor entrance. Drag to size it.' },
  startup: { cat: 'office', name: 'Startup', icon: '💡', w: 4, cost: 25000, star: 1, cap: 4, rent: 5000, col: '#9fbfae', desc: '4 workers. Cheap, easy to fill. Pays rent every Monday.' },
  office:  { cat: 'office', name: 'Office', icon: '💼', w: 6, cost: 40000, star: 1, cap: 6, rent: 8000, col: '#8aa6c1', desc: '6 workers. Pays rent every Monday.' },
  exec:    { cat: 'office', name: 'Exec Suite', icon: '🏛️', w: 10, cost: 110000, star: 3, cap: 8, rent: 16000, demand: 0.7, picky: 5, col: '#5f7d9c', desc: '8 workers. Big rent, but harder to please.' },
  hq:      { cat: 'office', name: 'Corporate HQ', icon: '🏢', w: 16, cost: 300000, star: 4, cap: 14, rent: 36000, demand: 0.5, picky: 8, minF: 20, col: '#3f5a78', desc: 'Floor 20+. 14 workers. Huge rent, very demanding.' },
  studio:  { cat: 'condo', name: 'Studio', icon: '🛋️', w: 5, cost: 40000, star: 1, cap: 1, sale: 65000, col: '#d9bd98', desc: '1 resident. Small and quick to sell.' },
  condo:   { cat: 'condo', name: 'Condo', icon: '🏠', w: 8, cost: 80000, star: 1, cap: 3, sale: 140000, col: '#cfa77d', desc: '3 residents. Sells once when someone moves in.' },
  loft:    { cat: 'condo', name: 'Loft', icon: '🪴', w: 10, cost: 120000, star: 2, cap: 4, sale: 230000, demand: 0.8, col: '#b98e6a', desc: '4 residents. Roomy and stylish.' },
  penthouse: { cat: 'condo', name: 'Penthouse', icon: '👑', w: 14, cost: 260000, star: 4, cap: 4, sale: 650000, demand: 0.4, picky: 8, minF: 30, col: '#e2c48a', desc: 'Floor 30+. 4 residents. A fortune, for the fussiest buyers.' },
  cafe:    { name: 'Café', icon: '☕', w: 12, cost: 120000, star: 1, price: 25, upkeep: 1000, col: '#e2905a', desc: 'Lunch spot for workers, plus walk-ins. Paid per customer.' },
  hotel:   { cat: 'hotel', name: 'Hotel Room', icon: '🛏️', w: 4, cost: 20000, star: 2, cap: 2, night: 1500, upkeep: 100, col: '#a38bcb', desc: '2 guests book each evening and pay by the night.' },
  twin:    { cat: 'hotel', name: 'Family Room', icon: '🧳', w: 6, cost: 35000, star: 2, cap: 4, night: 2400, upkeep: 150, col: '#8f78bd', desc: '4 guests a night. Busier, so they lean on elevators more.' },
  suite:   { cat: 'hotel', name: 'Hotel Suite', icon: '🥂', w: 10, cost: 90000, star: 3, cap: 2, night: 5000, upkeep: 400, demand: 0.7, picky: 5, col: '#7d5fae', desc: '2 guests paying top dollar for a smooth stay.' },
  shop:    { name: 'Boutique', icon: '🛍️', w: 6, cost: 90000, star: 2, price: 40, upkeep: 300, col: '#52b7aa', desc: 'Draws shoppers 10am–8pm. Paid per customer.' },
  parking: { name: 'Parking', icon: '🚗', w: 8, cost: 30000, star: 3, price: 10, col: '#7d838c', desc: 'Basement only. Some visitors drive in and pay to park.' },
  cinema:  { name: 'Cinema', icon: '🎬', w: 16, cost: 600000, star: 3, price: 18, upkeep: 2500, col: '#b8414a', desc: 'Shows at 2pm, 5pm and 8pm. Paid per ticket.' },
  garden:  { name: 'Sky Garden', icon: '🌳', w: 20, cost: 2000000, star: 4, price: 30, upkeep: 5000, col: '#4f9e58', desc: 'Floor 50 or higher. A landmark for 5★. Paid per visitor.' },
};
const SHAFTS = {
  elev:    { name: 'Elevator', icon: '🛗', base: 150000, perFloor: 5000, car: 60000, upkeep: 300, cap: 20, speed: 2, span: 30, star: 1 },
  express: { name: 'Express Elevator', icon: '⚡', base: 400000, perFloor: 10000, car: 150000, upkeep: 600, cap: 30, speed: 5, span: 99, star: 2 },
};
const STAIR_COST = 5000;
const catOf = t => (TYPES[t] && TYPES[t].cat) || t;
const isCat = (u, c) => catOf(u.type) === c;
const countCat = c => Object.values(G.objs).filter(o => catOf(o.type) === c).length;
// price levels: 0 High, 1 Medium, 2 Low
const TIERS = ['High', 'Medium', 'Low'];
const PRICE_MULT = [1.3, 1, 0.7];   // what they pay
const DEMAND = [0.55, 1, 1.5];      // how many want in
const RATE_ADJ = [-12, 0, 10];      // paying more makes people pickier
const basePrice = t => { const T = TYPES[t]; return T.rent || T.sale || T.night || T.price || 0; };
const priced = t => !!(TYPES[t] && basePrice(t));
function tierPrice(t, tier) { const b = basePrice(t) * PRICE_MULT[tier]; return b >= 1000 ? Math.round(b / 100) * 100 : Math.round(b); }
const priceOf = u => tierPrice(u.type, u.tier || 0);
const priceUnit = t => (t = catOf(t)) === 'office' ? '/week' : t === 'condo' ? ' sale' : t === 'hotel' ? '/night' : t === 'parking' ? '/car' : t === 'cinema' ? '/ticket' : '/visit';
const defTier = t => (G.defTier && G.defTier[t]) || 0;
function rating(u) { return clamp(u.ev + RATE_ADJ[u.tier || 0] - noisePenalty(u) - (TYPES[u.type].picky || 0), 0, 100); }
const TOOLS = [
  { id: 'look', icon: '👆', name: 'Look', cost: 'tap / pan' },
  { id: 'floor', icon: '▭', name: 'Floor', cost: '$500/cell', star: 1 },
  { id: 'lobby', icon: '🛎️', name: 'Lobby', cost: '$3k/cell', star: 1 },
  { id: 'stairs', icon: '🪜', name: 'Stairs', cost: '$5k', star: 1 },
  { id: 'elev', icon: '🛗', name: 'Elevator', cost: '$150k+', star: 1, sep: true },
  { id: 'express', icon: '⚡', name: 'Express', cost: '$400k+', star: 2 },
  { id: 'startup', sep: true }, { id: 'office' }, { id: 'exec' }, { id: 'hq' },
  { id: 'studio', sep: true }, { id: 'condo' }, { id: 'loft' }, { id: 'penthouse' },
  { id: 'hotel', sep: true }, { id: 'twin' }, { id: 'suite' },
  { id: 'cafe', sep: true }, { id: 'shop' },
  { id: 'parking' }, { id: 'cinema' }, { id: 'garden' },
  { id: 'demolish', icon: '💥', name: 'Demolish', cost: 'free', sep: true },
];
const STAR_REQS = {
  2: [['Population 250', g => g.pop >= 250]],
  3: [['Population 1,000', g => g.pop >= 1000], ['A hotel room', g => countCat('hotel') > 0], ['A boutique', g => count('shop') > 0], ['A café', g => count('cafe') > 0]],
  4: [['Population 2,500', g => g.pop >= 2500], ['A cinema', g => count('cinema') > 0], ['2 parking garages', g => count('parking') >= 2]],
  5: [['Population 5,000', g => g.pop >= 5000], ['A Sky Garden', g => count('garden') > 0], ['Express elevator', g => countShaft('express') > 0]],
};

// ---------- helpers ----------
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = n => { const s = n < 0 ? '-' : ''; n = Math.abs(n);
  if (n >= 1e6) return s + '$' + (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + 'M';
  if (n >= 1e4) return s + '$' + Math.round(n / 1e3) + 'k';
  return s + '$' + Math.round(n).toLocaleString(); };
const flName = f => f === 0 ? 'Ground' : f < 0 ? 'B' + (-f) : f + 'F';
const vary = l => { const n = l * (0.6 + 0.8 * Math.random()); return Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); };

// ---------- state ----------
let G;              // saved game state
let people = [];    // runtime
let active = new Set();
let heap = [];
let routeCache = new Map();
let floaters = [];
let speed = 1, acc = 0;
let viewEval = false;

function newGame() {
  G = { v: 1, defTier: {}, money: 2000000, tick: 7 * TPH, stars: 1, nextId: 1, won: false, pop: 0,
    objs: {}, grid: [], ledger: { inc: 0, exp: 0, days: [] }, log: [] };
  for (let i = 0; i < NF; i++) G.grid.push(new Int32Array(COLS));
  people = []; active = new Set(); heap = []; routeCache.clear();
  // a free starter lobby
  const L = addObj({ type: 'lobby', f: 0, x: 50, w: 20 });
  for (let i = 0; i < L.w; i++) setCell(0, L.x + i, L.id);
}

const cell = (f, x) => (f < MINF || f > MAXF || x < 0 || x >= COLS) ? null : G.grid[f - MINF][x];
const setCell = (f, x, v) => { G.grid[f - MINF][x] = v; };
const isLobby = c => c > 0 && G.objs[c] && G.objs[c].type === 'lobby';
const freeForShaft = c => c === 0 || c === -1 || isLobby(c);
function lobbyAt(f, x) { for (const o of objsOf('lobby')) if (o.f === f && x >= o.x && x < o.x + o.w) return o.id; return -1; }
const supported = (f, x) => f === 0 || (f > 0 ? cell(f - 1, x) !== 0 : cell(f + 1, x) !== 0);
function addObj(o) { o.id = G.nextId++; G.objs[o.id] = o; initObj(o); return o; }
function initObj(o) {
  if (TYPES[o.type]) {
    if (o.ev == null) o.ev = 70;
    if (o.tier == null) o.tier = 0;
    o.strikes = o.strikes || 0; o.inside = 0; o.people = []; o.occ = !!o.occ;
  }
  if (SHAFTS[o.type]) {
    const n = o.cars && o.cars.length != null ? o.cars.length : (o.cars || 1);
    o.cars = []; o.q = {};
    for (let i = 0; i < n; i++) o.cars.push(newCar(o));
  }
}
const newCar = s => ({ pos: clamp(0, s.bot, s.top), prev: clamp(0, s.bot, s.top), dir: 0, pass: [], dwell: 0, target: null });
const objsOf = t => Object.values(G.objs).filter(o => o.type === t);
const count = t => objsOf(t).length;
const countShaft = t => objsOf(t).length;
const shafts = () => Object.values(G.objs).filter(o => SHAFTS[o.type]);
function serves(s, f) {
  if (f < s.bot || f > s.top) return false;
  if (s.type === 'elev') return true;
  return f === s.bot || f === s.top || f === 0 || f % 10 === 0;
}

// ---------- money ----------
function spend(n) { G.money -= n; G.ledger.exp += n; }
function earn(n, u, show) {
  G.money += n; G.ledger.inc += n; if (u) u.earned = (u.earned || 0) + n;
  if (show && u && floaters.length < 60) floaters.push({ x: (u.x + u.w / 2) * CW, y: -(u.f + 1) * FH, text: '+' + fmt(n), t: 0 });
}

// ---------- event heap ----------
function hpush(e) { heap.push(e); let i = heap.length - 1;
  while (i > 0) { const p = (i - 1) >> 1; if (heap[p].t <= heap[i].t) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }
function hpop() { const top = heap[0], last = heap.pop();
  if (heap.length) { heap[0] = last; let i = 0;
    for (;;) { const l = 2 * i + 1, r = l + 1; let m = i;
      if (l < heap.length && heap[l].t < heap[m].t) m = l; if (r < heap.length && heap[r].t < heap[m].t) m = r;
      if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } }
  return top; }
const sched = (t, p, to) => hpush({ t: Math.max(t, G.tick + 1), p, to });

// ---------- routing ----------
function route(a, b) {
  if (a === b) return [];
  const key = a + '|' + b; if (routeCache.has(key)) return routeCache.get(key);
  const dist = new Float64Array(NF).fill(Infinity), prev = new Array(NF).fill(null), done = new Uint8Array(NF);
  dist[a - MINF] = 0;
  const S = shafts(), stairs = objsOf('stairs');
  for (;;) {
    let u = -1, best = Infinity;
    for (let i = 0; i < NF; i++) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
    if (u < 0) break; done[u] = 1; const fu = u + MINF; if (fu === b) break;
    const relax = (fv, c, kind) => { const v = fv - MINF; if (dist[u] + c < dist[v]) { dist[v] = dist[u] + c; prev[v] = { from: fu, kind }; } };
    for (const s of S) if (serves(s, fu)) {
      const sp = SHAFTS[s.type].speed;
      for (let g = s.bot; g <= s.top; g++) if (g !== fu && serves(s, g)) relax(g, 14 + Math.abs(g - fu) / sp, 'e');
    }
    for (const st of stairs) { if (st.f === fu) relax(fu + 1, 8, 's'); if (st.f + 1 === fu) relax(fu - 1, 8, 's'); }
  }
  let res = null;
  if (dist[b - MINF] < Infinity) {
    res = []; let f = b;
    while (f !== a) { const p = prev[f - MINF]; res.unshift({ from: p.from, to: f, kind: p.kind }); f = p.from; }
  }
  routeCache.set(key, res); return res;
}
function pickTransport(p, leg) {
  let best = null, bs = Infinity;
  if (leg.kind === 's') {
    const lo = Math.min(leg.from, leg.to);
    for (const st of objsOf('stairs')) if (st.f === lo) { const d = Math.abs(st.x - p.x); if (d < bs) { bs = d; best = st; } }
  } else {
    for (const s of shafts()) if (serves(s, leg.from) && serves(s, leg.to)) {
      const q = s.q[leg.from]; const ql = q ? q.u.length + q.d.length : 0;
      const sc = ql * 1.5 / s.cars.length + Math.abs(s.x - p.x) / 8 - (s.type === 'express' ? Math.abs(leg.to - leg.from) / 3 : 0);
      if (sc < bs) { bs = sc; best = s; }
    }
  }
  return best;
}

// ---------- people ----------
const FIRST = ["Ava", "Liam", "Noah", "Mia", "Zoe", "Omar", "Priya", "Mateo", "Sofia", "Kenji", "Amara", "Lucas", "Nora", "Diego", "Hana", "Theo", "Leila", "Malik", "Ines", "Jonah", "Chloe", "Ravi", "Ezra", "Yuki", "Camila", "Felix", "Aisha", "Hugo", "Freya", "Arjun", "Lena", "Tariq", "Maya", "Oscar", "Nadia", "Kai", "Elena", "Samir", "Iris", "Jamal", "Clara", "Wei", "Rosa", "Dmitri", "Grace", "Tomas", "Anika", "Jasper", "Lucia", "Kofi", "Ruth", "Andre", "Mei", "Elias", "Zara", "Pablo", "Ingrid", "Musa", "Talia", "Rohan", "Esme", "Bilal", "June", "Marco", "Asha", "Leo", "Celine", "Idris", "Nina", "Ben", "Farah", "Hiro", "Olive", "Sami", "Vera", "Emeka", "Lila", "Ivan", "Dara", "Nico", "Selin", "Abe", "Kira", "Jude", "Paloma", "Rafi", "Tess", "Ade", "Willa", "Cyrus", "Mira", "Gus", "Noor", "Quinn", "Sage", "Rhea"];
const LAST = ["Okafor", "Nguyen", "Patel", "Garcia", "Kim", "Rossi", "Silva", "Haddad", "Cohen", "Mensah", "Larsen", "Tanaka", "Novak", "Rivera", "Shah", "Moreau", "Fischer", "Osei", "Lopez", "Ivanova", "Kowalski", "Chen", "Adeyemi", "Bianchi", "Sato", "Dubois", "Mendes", "Khan", "Murphy", "Weber", "Park", "Costa", "Ali", "Jensen", "Romero", "Fujita", "Hughes", "Abara", "Varga", "Lindqvist", "Torres", "Bose", "Duarte", "Nakamura", "Petrov", "Quinn", "Sokolov", "Amari", "Reyes", "Hart", "Brennan", "Castillo", "Yilmaz", "Forde", "Mbeki", "Santos", "Engel", "Ito", "Rahman", "Walsh", "Delgado", "Horvat", "Banerjee", "Kaya", "Ortiz", "Bell", "Vasquez", "Lund", "Asante", "Moretti", "Choi", "Ferreira", "Novotny", "Gupta", "Sow", "Becker", "Ramos", "Akhtar", "Wright", "Lam", "Ochoa", "Barros", "Keller", "Iyer", "Dahl", "Pereira", "Hale", "Morales", "Suzuki", "Kariuki", "Stone", "Haas", "Zhou", "Celik", "Grant", "Owusu", "Leblanc", "Mora", "Abbott", "Sun"];
const newName = () => pick(FIRST) + ' ' + pick(LAST);
function roomNames(u, n) { if (!u.names || u.names.length !== n) { u.names = []; for (let i = 0; i < n; i++) u.names.push(newName()); } return u.names; }
function makePerson(kind, home, name) { const p = { kind, home, name: name || newName(), st: OUT, at: 0, f: 0, x: 0, dead: false }; people.push(p); return p; }
function setIn(p, id) { leaveSpot(p); const u = G.objs[id]; p.st = IN; p.at = id; p.f = u.f; p.x = u.x + u.w / 2; u.inside++; }
function setOut(p) { leaveSpot(p); p.st = OUT; p.at = 0; }
function leaveSpot(p) { if (p.st === IN && p.at) { const u = G.objs[p.at]; if (u) u.inside = Math.max(0, u.inside - 1); } p.at = 0; }
function lobbyPoint() { const Ls = objsOf('lobby'); if (!Ls.length) return null; const L = pick(Ls); return { f: L.f, x: L.x + 0.5 + Math.random() * (L.w - 1), id: L.id }; }

function startTrip(p, destId) {
  if (p.dead) return;
  if (p.st === WALK || p.st === WAIT || p.st === RIDE || p.st === STAIRS) { sched(G.tick + 12, p, destId); return; }
  if (destId && !G.objs[destId]) return;
  if (destId && p.st === IN && p.at === destId) return;
  if (!destId && p.st === OUT) { if (p.kind === 'visitor') p.dead = true; return; }
  const wasIn = p.st === IN ? p.at : 0;
  if (p.st === OUT) {
    let e = null;
    if (p.car) { const pk = G.objs[p.car]; if (pk) { e = { f: pk.f, x: pk.x + Math.random() * pk.w }; earn(priceOf(pk), pk, false); } }
    if (!e) e = lobbyPoint();
    if (!e) { noAccess(p, destId); return; }
    p.f = e.f; p.x = e.x;
  } else { leaveSpot(p); }
  let tf, tx;
  if (destId) { const u = G.objs[destId]; tf = u.f; tx = u.x + 0.5 + Math.random() * (u.w - 1); }
  else {
    let e = null;
    if (p.car) { const pk = G.objs[p.car]; if (pk) e = { f: pk.f, x: pk.x + Math.random() * pk.w }; }
    if (!e) e = lobbyPoint();
    if (!e) { finishOut(p); return; }
    tf = e.f; tx = e.x;
  }
  const legs = route(p.f, tf);
  if (!legs) {
    if (wasIn) { setIn(p, wasIn); }
    if (destId) noAccess(p, destId); else { recordTrip(p, 120); finishOut(p); }
    return;
  }
  p.dest = destId; p.legs = legs; p.li = 0; p.fx = tx; p.waitT = 0; p.atT = false; p.t0 = G.tick;
  active.add(p); advance(p);
}
function noAccess(p, destId) {
  const u = G.objs[p.home] || G.objs[destId];
  if (u && u.ev != null) { u.noAccess = G.tick; u.ev += (0 - u.ev) * 0.15; }
  if (p.kind === 'visitor' || (p.kind === 'guest' && !destId)) p.dead = true;
}
function advance(p) {
  for (let guard = 0; guard < 6; guard++) {
    if (p.li >= p.legs.length) {
      if (Math.abs(p.x - p.fx) > 0.8) { p.st = WALK; p.tx = p.fx; return; }
      arrive(p); return;
    }
    const leg = p.legs[p.li];
    if (!p.atT) {
      const t = pickTransport(p, leg);
      if (!t) { failTrip(p); return; }
      p.tid = t.id; p.atT = true;
      const tx = t.x + 1.5;
      if (Math.abs(p.x - tx) > 0.8) { p.st = WALK; p.tx = tx; return; }
      p.x = tx;
    }
    const t = G.objs[p.tid];
    if (!t) { p.atT = false; continue; }
    if (t.type === 'stairs') { p.st = STAIRS; p.timer = 4; p.waitT += 3; p.sx = p.x; return; }
    const q = t.q[p.f] || (t.q[p.f] = { u: [], d: [] });
    (leg.to > p.f ? q.u : q.d).push(p);
    p.st = WAIT; p.qT = G.tick; p.qTo = leg.to; p.sid = t.id; return;
  }
  failTrip(p);
}
function failTrip(p) { // the transport vanished mid-trip: teleport them through it
  active.delete(p); p.waitT += 60;
  if (p.dest && G.objs[p.dest]) { const u = G.objs[p.dest]; p.f = u.f; p.x = p.fx; arrive(p); }
  else { recordTrip(p); finishOut(p); }
}
function arrive(p) {
  active.delete(p); p.legs = null;
  if (p.dest) {
    const u = G.objs[p.dest];
    if (!u) { finishOut(p); return; }
    p.st = IN; p.at = u.id; u.inside++;
    const T = TYPES[u.type];
    if (T.price && p.home !== u.id) earn(priceOf(u), u, Math.random() < 0.3);
    if (isCat(u, 'hotel') && p.home === u.id && !u.paid) { u.paid = true; earn(priceOf(u), u, true); }
    if (p.kind === 'visitor') { p.evU = u.id; sched(G.tick + randInt(p.stay[0], p.stay[1]), p, 0); }
    recordTrip(p);
  } else { recordTrip(p); finishOut(p); }
}
function finishOut(p) {
  active.delete(p); setOut(p);
  if (p.kind === 'visitor') p.dead = true;
  if (p.kind === 'guest' && p.checkout) {
    p.dead = true; const u = G.objs[p.home];
    if (u) { u.people = u.people.filter(x => x !== p); if (u.names) u.names = u.names.filter(n => n !== p.name); if (!u.people.length) { u.occ = false; u.paid = false; u.names = null; } }
  }
}
function recordTrip(p, extra = 0) {
  const u = G.objs[p.home] || G.objs[p.dest] || G.objs[p.evU];
  if (!u || u.ev == null) return;
  const w = (p.waitT || 0) + extra;
  const score = clamp(100 - w * 1.1, 0, 100);
  u.ev += (score - u.ev) * (p.kind === 'visitor' ? 0.05 : 0.15);
}
function killPerson(p) {
  p.dead = true; active.delete(p);
  if (p.st === WAIT || p.st === RIDE) {
    const s = G.objs[p.sid];
    if (s && s.q) { for (const k in s.q) { const q = s.q[k]; q.u = q.u.filter(x => x !== p); q.d = q.d.filter(x => x !== p); }
      for (const c of s.cars) c.pass = c.pass.filter(x => x !== p); }
  }
  leaveSpot(p);
}

// ---------- elevators ----------
function queueAt(s, f) { const q = s.q[f]; return q && (q.u.length || q.d.length) ? q : null; }
function callsAhead(s, f, dir) {
  for (let g = f + dir; g >= s.bot && g <= s.top; g += dir) if (queueAt(s, g)) return true;
  return false;
}
function shouldStop(s, c, f) {
  if (!serves(s, f)) return false;
  if (c.target === f) return true;
  for (const p of c.pass) if (p.qTo === f) return true;
  const q = s.q[f]; if (!q || c.pass.length >= SHAFTS[s.type].cap) return false;
  if (c.dir > 0 && q.u.length) return true;
  if (c.dir < 0 && q.d.length) return true;
  if (!c.pass.length && (q.u.length || q.d.length)) return true;
  return false;
}
function carTick(s, c) {
  c.prev = c.pos;
  if (c.dwell > 0) { c.dwell--; return; }
  const S = SHAFTS[s.type];
  const f = c.pos;
  if (serves(s, f)) {
    let did = false;
    if (c.pass.length) {
      const keep = [];
      for (const p of c.pass) {
        if (p.qTo === f) { p.f = f; p.x = s.x + 1.5; p.li++; p.atT = false; p.st = WALK; advance(p); did = true; }
        else keep.push(p);
      }
      c.pass = keep;
    }
    if (c.target === f) c.target = null;
    if (!c.pass.length && c.dir !== 0) {
      const q = s.q[f];
      const here = q && (c.dir > 0 ? q.u.length : q.d.length);
      if (!here && !callsAhead(s, f, c.dir)) c.dir = 0;
    }
    const q = s.q[f];
    if (c.dir === 0 && q) { if (q.u.length) c.dir = 1; else if (q.d.length) c.dir = -1; }
    if (q && c.dir) {
      const list = c.dir > 0 ? q.u : q.d;
      while (list.length && c.pass.length < S.cap) {
        const p = list.shift(); p.waitT += G.tick - p.qT; p.st = RIDE; c.pass.push(p); did = true;
      }
    }
    if (did) { c.dwell = 1; return; }
  }
  // choose a direction
  if (c.pass.length) {
    const ahead = c.pass.some(p => (p.qTo - f) * c.dir > 0);
    if (!ahead) c.dir = c.pass[0].qTo > f ? 1 : -1;
  } else if (!(c.dir && callsAhead(s, f, c.dir))) {
    let best = null, bd = Infinity;
    for (let g = s.bot; g <= s.top; g++) {
      if (!queueAt(s, g) || !serves(s, g)) continue;
      if (s.cars.some(o => o !== c && (o.target === g || o.pos === g))) continue;
      const d = Math.abs(g - f); if (d < bd) { bd = d; best = g; }
    }
    if (best === null) {
      for (let g = s.bot; g <= s.top; g++) if (queueAt(s, g)) { const d = Math.abs(g - f); if (d < bd) { bd = d; best = g; } }
      if (best !== null && s.cars.some(o => o !== c && o.target === best)) best = null;
    }
    if (best === null) { c.dir = 0; return; }
    if (best === f) return; // someone is here; loads next tick
    c.target = best; c.dir = best > f ? 1 : -1;
  }
  for (let i = 0; i < S.speed; i++) {
    const nf = c.pos + c.dir;
    if (nf > s.top || nf < s.bot) { c.dir = -c.dir; break; }
    c.pos = nf;
    for (const p of c.pass) p.f = nf;
    if (shouldStop(s, c, nf)) break;
  }
}
function giveUpSweep() {
  for (const s of shafts()) for (const k in s.q) {
    const q = s.q[k];
    for (const list of [q.u, q.d]) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        if (G.tick - p.qT > 240) { list.splice(i, 1); p.waitT += G.tick - p.qT; failTrip(p); }
      }
    }
  }
}

// ---------- schedules ----------
function dayStart() { return Math.floor(G.tick / TPD) * TPD; }
const dow = () => Math.floor(G.tick / TPD) % 7;
function planPerson(p, d0, wd) {
  const H = h => d0 + Math.round(h * TPH);
  const u = G.objs[p.home]; if (!u) return [];
  const ev = [];
  const cafes = objsOf('cafe'), shops = objsOf('shop');
  if (p.kind === 'worker' && wd < 5) {
    ev.push([H(rand(7.4, 9)), u.id]);
    if (cafes.length && Math.random() < 0.5) { const t = H(rand(11.75, 12.6)); ev.push([t, pick(cafes).id], [t + randInt(150, 260), u.id]); }
    ev.push([H(rand(17, 18.8)), 0]);
  } else if (p.kind === 'resident') {
    if (wd < 5 && Math.random() < 0.65) { ev.push([H(rand(7, 9.2)), 0], [H(rand(17, 20.5)), u.id]); }
    else if (wd >= 5 && shops.length && Math.random() < 0.45) { const t = H(rand(10, 15)); ev.push([t, pick(shops).id], [t + randInt(240, 540), u.id]); }
    else if (cafes.length && Math.random() < 0.15) { const t = H(rand(9, 11)); ev.push([t, pick(cafes).id], [t + randInt(150, 300), u.id]); }
  }
  return ev;
}
function scheduleOrApply(p, evs, teleport) {
  for (const [t, to] of evs) {
    if (teleport && t <= G.tick) { if (to) { if (G.objs[to]) setIn(p, to); } else setOut(p); }
    else sched(t, p, to);
  }
}
function newDay() {
  const d = Math.floor(G.tick / TPD), wd = d % 7;
  // close the books
  G.ledger.days.unshift({ day: d, inc: G.ledger.inc, exp: G.ledger.exp });
  G.ledger.days.length = Math.min(G.ledger.days.length, 14);
  G.ledger.inc = 0; G.ledger.exp = 0;
  // upkeep
  let up = 0;
  for (const o of Object.values(G.objs)) {
    if (SHAFTS[o.type]) up += SHAFTS[o.type].upkeep * o.cars.length;
    else if (TYPES[o.type] && TYPES[o.type].upkeep) up += TYPES[o.type].upkeep;
  }
  if (up) spend(up);
  // weekly rent
  if (wd === 0) {
    let rent = 0;
    for (const o of Object.values(G.objs)) if (isCat(o, 'office') && o.occ) { const r = priceOf(o); rent += r; o.earned = (o.earned || 0) + r; }
    if (rent) { G.money += rent; G.ledger.inc += rent; toast('Weekly office rent collected: ' + fmt(rent)); }
  }
  // tenant reviews
  for (const o of Object.values(G.objs)) {
    if ((!isCat(o, 'office') && !isCat(o, 'condo')) || !o.occ) continue;
    const score = rating(o);
    if (score < 35) { o.strikes++; if (o.strikes >= 3) vacate(o, 'the commute got to be too much'); }
    else o.strikes = 0;
  }
  if (G.auto) apPrices();
  for (const p of people) if (!p.dead) scheduleOrApply(p, planPerson(p, d * TPD, wd), false);
  people = people.filter(p => !p.dead);
  save();
}
function noisePenalty(u) {
  if (!isCat(u, 'condo')) return 0;
  for (const dx of [-1, u.w]) { const c = cell(u.f, u.x + dx); const o = c > 0 && G.objs[c];
    if (o && (o.type === 'cafe' || o.type === 'cinema' || o.type === 'shop')) return 15; }
  return 0;
}
function accessible(u) { return objsOf('lobby').length > 0 && route(0, u.f) !== null; }
function vacate(u, why) {
  for (const p of u.people) killPerson(p);
  u.people = []; u.names = null; u.occ = false; u.strikes = 0; u.ev = 70; u.paid = false; u.soldFor = 0;
  toast(`${TYPES[u.type].name} on ${flName(u.f)} moved out: ${why}.`, 'bad');
}
function moveIn(u) {
  const T = TYPES[u.type]; u.occ = true; u.ev = 72; u.strikes = 0;
  const kind = isCat(u, 'office') ? 'worker' : 'resident';
  const h = (G.tick % TPD) / TPH, wd = dow();
  u.names = null; const names = roomNames(u, T.cap);
  for (let i = 0; i < T.cap; i++) {
    const p = makePerson(kind, u.id, names[i]); u.people.push(p);
    if (kind === 'worker') {
      if (wd < 5 && h < 15) { sched(G.tick + randInt(30, 300), p, u.id); sched(dayStart() + Math.round(rand(17, 18.8) * TPH), p, 0); }
    } else sched(G.tick + randInt(30, 500), p, u.id);
  }
  if (isCat(u, 'condo')) { const pr = priceOf(u); u.soldFor = pr; earn(pr, u, true); toast(`${T.name} on ${flName(u.f)} sold for ${fmt(pr)}`); }
}
function hourly(h) {
  const wd = dow();
  // leasing
  if (h >= 6 && h <= 22) {
    const sf = 1 + 0.25 * (G.stars - 1);
    for (const u of Object.values(G.objs)) {
      if ((!isCat(u, 'office') && !isCat(u, 'condo')) || u.occ) continue;
      if (!accessible(u)) { u.noAccess = G.tick; continue; }
      const pr = (isCat(u, 'office') ? 0.12 : 0.08) * sf * (rating(u) / 70) * DEMAND[u.tier] * (TYPES[u.type].demand || 1);
      if (Math.random() < pr) moveIn(u);
    }
  }
  // hotel bookings
  if (h === 16) {
    const cafes = objsOf('cafe');
    for (const u of Object.values(G.objs).filter(o => isCat(o, 'hotel'))) {
      if (u.occ) continue;
      if (!accessible(u)) { u.noAccess = G.tick; continue; }
      const pr = clamp((0.3 + 0.1 * G.stars + (rating(u) - 60) / 150) * DEMAND[u.tier] * (TYPES[u.type].demand || 1), 0.05, 0.95);
      if (Math.random() >= pr) continue;
      u.occ = true; u.paid = false; u.people = []; u.names = null;
      const gn = roomNames(u, TYPES[u.type].cap);
      for (let i = 0; i < TYPES[u.type].cap; i++) {
        const p = makePerson('guest', u.id, gn[i]); u.people.push(p);
        const tin = G.tick + randInt(30, 5 * TPH); sched(tin, p, u.id);
        if (cafes.length && Math.random() < 0.4) { const tc = Math.max(tin + 200, dayStart() + 19 * TPH); sched(tc, p, pick(cafes).id); sched(tc + randInt(200, 330), p, u.id); }
        hpush({ t: dayStart() + TPD + Math.round(rand(7, 10.5) * TPH), p, to: 0, checkout: true });
      }
    }
  }
  // visitors
  const pop = G.pop, pk = objsOf('parking'), carShare = Math.min(0.5, 0.12 * pk.length);
  const spawn = (u, n, stay) => {
    n = Math.round(n * DEMAND[u.tier] * (0.6 + rating(u) / 175));
    for (let i = 0; i < n; i++) {
      const p = makePerson('visitor', 0); p.stay = stay;
      if (pk.length && Math.random() < carShare) p.car = pick(pk).id;
      sched(G.tick + randInt(0, TPH - 1), p, u.id);
    }
  };
  if (h >= 10 && h <= 19) for (const u of objsOf('shop')) spawn(u, vary(Math.min(6, 0.5 + pop / 600) * (wd >= 5 ? 1.5 : 1)), [120, 240]);
  if (h >= 8 && h <= 20) for (const u of objsOf('cafe')) spawn(u, vary(Math.min(7, 0.5 + pop / 500)), [120, 240]);
  if (h === 13 || h === 16 || h === 19) for (const u of objsOf('cinema')) spawn(u, vary(Math.min(45, 4 + pop / 90)), [680, 760]);
  if (h >= 10 && h <= 20) for (const u of objsOf('garden')) spawn(u, vary(Math.min(14, 2 + pop / 400)), [270, 540]);
  people = people.filter(p => !p.dead || active.has(p));
  updatePop();
  checkStars();
  autopilot(h);
  if (h % 6 === 0) save();
}
function updatePop() {
  let n = 0;
  for (const u of Object.values(G.objs)) if (u.occ && TYPES[u.type] && TYPES[u.type].cap) n += TYPES[u.type].cap;
  G.pop = n;
}
function checkStars() {
  const next = G.stars + 1; if (!STAR_REQS[next]) return;
  if (STAR_REQS[next].every(r => r[1](G))) {
    G.stars = next;
    const un = Object.entries(TYPES).filter(([, t]) => t.star === next).map(([, t]) => t.name)
      .concat(Object.values(SHAFTS).filter(t => t.star === next).map(t => t.name));
    toast(`★ Skyward is now a ${next}-star tower!` + (un.length ? ' Unlocked: ' + un.join(', ') : ''), 'big');
    buildToolbar();
    if (next === 5 && !G.won) { G.won = true; setTimeout(showWin, 800); }
  }
}

// ---------- tick ----------
function step() {
  G.tick++;
  const tod = G.tick % TPD;
  if (tod === 0) newDay();
  if (tod % TPH === 0) hourly(tod / TPH);
  while (heap.length && heap[0].t <= G.tick) {
    const e = hpop();
    if (e.p.dead) continue;
    if (e.checkout) e.p.checkout = true;
    startTrip(e.p, e.to);
  }
  for (const p of active) {
    if (p.st === WALK) {
      const d = p.tx - p.x;
      if (Math.abs(d) <= 1.5) { p.x = p.tx; if (p.li >= p.legs.length) { if (Math.abs(p.x - p.fx) <= 0.8) arrive(p); } else advance(p); }
      else p.x += Math.sign(d) * 1.5;
    } else if (p.st === STAIRS) {
      if (--p.timer <= 0) { const leg = p.legs[p.li]; p.f = leg.to; p.li++; p.atT = false; advance(p); }
    }
  }
  for (const s of shafts()) for (const c of s.cars) carTick(s, c);
  if (G.tick % 30 === 0) giveUpSweep();
}

// ---------- building ----------
function invalidate() { routeCache.clear(); }
function checkUnit(type, f, x) {
  const T = TYPES[type]; const w = T.w;
  if (G.stars < T.star) return { ok: false, why: `Needs ${T.star}★` };
  if (type === 'parking' && f >= 0) return { ok: false, why: 'Parking goes in the basement' };
  if (['office', 'condo', 'hotel'].includes(catOf(type)) && f < 1) return { ok: false, why: 'Build this on floor 1 or higher' };
  if (T.minF && f < T.minF) return { ok: false, why: `${T.name} needs floor ${T.minF}+` };
  if (type === 'garden' && f < 50) return { ok: false, why: 'Sky Garden needs floor 50+' };
  if (f < MINF || f > MAXF || x < 0 || x + w > COLS) return { ok: false, why: 'Out of bounds' };
  let slabs = 0;
  for (let i = 0; i < w; i++) {
    const c = cell(f, x + i);
    if (c !== 0 && c !== -1) return { ok: false, why: 'Space is taken' };
    if (c === 0) { if (!supported(f, x + i)) return { ok: false, why: f < 0 ? 'Dig from the top down' : 'Needs floor below' }; slabs++; }
  }
  const cost = T.cost + slabs * SLAB_COST;
  if (cost > G.money) return { ok: false, why: 'Not enough money', cost };
  return { ok: true, cost };
}
function placeUnit(type, f, x) {
  const r = checkUnit(type, f, x); if (!r.ok) { toast(r.why, 'bad'); return; }
  spend(r.cost);
  const u = addObj({ type, f, x, w: TYPES[type].w, tier: defTier(type) });
  for (let i = 0; i < u.w; i++) setCell(f, x + i, u.id);
  invalidate(); updatePop(); checkStars();
}
function checkRange(kind, f, x1, x2) { // floor slab or lobby drag
  const a = Math.max(0, Math.min(x1, x2)), b = Math.min(COLS - 1, Math.max(x1, x2));
  if (kind === 'lobby' && f !== 0) return { ok: false, why: 'Lobbies go on the ground floor' };
  if (f < MINF || f > MAXF) return { ok: false, why: 'Out of bounds' };
  let cells = [];
  if (kind === 'lobby') {
    for (let x = a; x <= b; x++) { const c = cell(f, x); if (c !== 0 && c !== -1) return { ok: false, why: 'Space is taken' }; cells.push(x); }
    if (cells.length < 4) return { ok: false, why: 'Lobby must be at least 4 wide', cells };
    const cost = cells.length * TYPES.lobby.perCell; if (cost > G.money) return { ok: false, why: 'Not enough money', cost, cells };
    return { ok: true, cost, cells, a, b };
  }
  for (let x = a; x <= b; x++) if (cell(f, x) === 0 && supported(f, x)) cells.push(x);
  if (!cells.length) return { ok: false, why: f < 0 ? 'Dig down from the ground' : 'Needs floor below', cells };
  const cost = cells.length * SLAB_COST; if (cost > G.money) return { ok: false, why: 'Not enough money', cost, cells };
  return { ok: true, cost, cells, a, b };
}
function placeRange(kind, f, x1, x2) {
  const r = checkRange(kind, f, x1, x2); if (!r.ok) { toast(r.why, 'bad'); return; }
  spend(r.cost);
  if (kind === 'lobby') { const L = addObj({ type: 'lobby', f, x: r.a, w: r.b - r.a + 1 }); for (const x of r.cells) setCell(f, x, L.id); }
  else for (const x of r.cells) setCell(f, x, -1);
  invalidate();
}
function checkShaft(type, x, f1, f2) {
  const S = SHAFTS[type]; const bot = Math.min(f1, f2), top = Math.max(f1, f2);
  if (G.stars < S.star) return { ok: false, why: `Needs ${S.star}★` };
  if (x < 0 || x + 3 > COLS || bot < MINF || top > MAXF) return { ok: false, why: 'Out of bounds' };
  if (top - bot < 1) return { ok: false, why: 'Drag up or down to span floors' };
  if (top - bot + 1 > S.span) return { ok: false, why: `Max ${S.span} floors — use Express or transfer` };
  for (let f = bot; f <= top; f++) for (let i = 0; i < 3; i++) { if (!freeForShaft(cell(f, x + i))) return { ok: false, why: 'Space is taken' }; }
  for (let i = 0; i < 3; i++) {
    if (bot > 0 && !cell(bot - 1, x + i)) return { ok: false, why: 'Needs floor below' };
    if (top < 0 && !cell(top + 1, x + i)) return { ok: false, why: 'Dig from the top down' };
  }
  const cost = S.base + S.perFloor * (top - bot + 1); if (cost > G.money) return { ok: false, why: 'Not enough money', cost };
  return { ok: true, cost, bot, top };
}
function placeShaft(type, x, f1, f2) {
  const r = checkShaft(type, x, f1, f2); if (!r.ok) { toast(r.why, 'bad'); return; }
  spend(r.cost);
  const s = addObj({ type, x, w: 3, bot: r.bot, top: r.top, cars: 1, f: r.bot });
  for (let f = r.bot; f <= r.top; f++) for (let i = 0; i < 3; i++) setCell(f, x + i, s.id);
  invalidate();
}
function checkStairs(f, x) {
  if (x < 0 || x + 3 > COLS || f < MINF || f + 1 > MAXF) return { ok: false, why: 'Out of bounds' };
  for (let i = 0; i < 3; i++) {
    const c = cell(f, x + i); if (c !== 0 && c !== -1) return { ok: false, why: 'Space is taken' };
    if (c === 0 && !supported(f, x + i)) return { ok: false, why: 'Needs floor below' };
    if (!cell(f + 1, x + i)) return { ok: false, why: 'Build the floor above first' };
  }
  if (STAIR_COST > G.money) return { ok: false, why: 'Not enough money' };
  return { ok: true, cost: STAIR_COST };
}
function placeStairs(f, x) {
  const r = checkStairs(f, x); if (!r.ok) { toast(r.why, 'bad'); return; }
  spend(r.cost); const s = addObj({ type: 'stairs', f, x, w: 3 });
  for (let i = 0; i < 3; i++) setCell(f, x + i, s.id);
  invalidate();
}
function demolish(id) {
  const o = G.objs[id]; if (!o) return;
  for (const p of people) if (!p.dead && (p.at === id || p.dest === id) && p.home !== id) {
    if (active.has(p) || p.st === WAIT || p.st === RIDE) { if (p.dest === id) p.dest = 0; }
    else if (p.at === id) setOut(p);
  }
  if (o.people) for (const p of o.people) killPerson(p);
  if (SHAFTS[o.type]) {
    const stuck = [];
    for (const k in o.q) stuck.push(...o.q[k].u, ...o.q[k].d);
    for (const c of o.cars) stuck.push(...c.pass);
    o.q = {}; o.cars = [];
    delete G.objs[id];
    for (let f = o.bot; f <= o.top; f++) for (let i = 0; i < 3; i++) setCell(f, o.x + i, lobbyAt(f, o.x + i));
    for (const p of stuck) { p.st = WALK; failTrip(p); }
  } else for (let i = 0; i < o.w; i++) if (cell(o.f, o.x + i) === id) setCell(o.f, o.x + i, -1);
  delete G.objs[id];
  invalidate(); updatePop();
  // anyone heading here re-routes on their next leg; people on stairs finish the flight
  for (const p of [...active]) if (p.tid === id && p.st !== STAIRS) { p.atT = false; advance(p); }
}
function demolishSlabs(f, x1, x2) {
  const a = Math.min(x1, x2), b = Math.max(x1, x2); let n = 0, blocked = 0;
  for (let x = a; x <= b; x++) {
    if (cell(f, x) !== -1) continue;
    const dep = f >= 0 ? cell(f + 1, x) : cell(f - 1, x);
    if (dep) { blocked++; continue; }
    setCell(f, x, 0); n++;
  }
  if (blocked && !n) toast('Remove what is built on top first', 'bad');
  invalidate();
}
function extendShaft(s, dir) {
  const S = SHAFTS[s.type];
  const f = dir > 0 ? s.top + 1 : s.bot - 1;
  if (f > MAXF || f < MINF) return toast('Out of bounds', 'bad');
  if (s.top - s.bot + 2 > S.span) return toast(`Max ${S.span} floors for this elevator`, 'bad');
  for (let i = 0; i < 3; i++) { if (!freeForShaft(cell(f, s.x + i))) return toast('Space is taken', 'bad'); }
  if (dir < 0 && f > 0) for (let i = 0; i < 3; i++) if (!cell(f - 1, s.x + i)) return toast('Needs floor below', 'bad');
  if (G.money < S.perFloor) return toast('Not enough money', 'bad');
  spend(S.perFloor);
  for (let i = 0; i < 3; i++) setCell(f, s.x + i, s.id);
  if (dir > 0) s.top = f; else { s.bot = f; s.f = f; }
  invalidate();
}


// ---------- autopilot ----------
// Builds on a fixed plan: wings at 36–54 and 64–83, an elevator core at 55–63
// (express at 55, local elevators at 58 and 61), local elevators split into
// 30-floor zones that start at sky lobbies on floors 30 and 60.
const AP = { L: 36, R: 83, wings: [[36, 54], [64, 83]], ex: 55, loc: [58, 61], reserve: 250000 };
const zoneBot = f => f < 30 ? 0 : Math.floor(f / 30) * 30;
function shaftAt(x, f) { const id = cell(f, x); const o = id > 0 && G.objs[id]; return o && SHAFTS[o.type] ? o : null; }
function towerTop() { for (let f = MAXF; f >= 1; f--) for (let x = AP.L; x <= AP.R; x++) if (cell(f, x)) return f; return 0; }
const spare = () => G.money - AP.reserve;
function apLog(msg) { toast('🤖 ' + msg); }
function unlockedOf(cat, f) {
  return Object.keys(TYPES).filter(t => TYPES[t].cat === cat && TYPES[t].star <= G.stars && (!TYPES[t].minF || f >= TYPES[t].minF));
}
function fillWing(a, b, cat, f, out) {
  const opts = unlockedOf(cat, f).sort((p, q) => TYPES[q].w - TYPES[p].w);
  if (!opts.length) return;
  // mostly the fanciest room that's unlocked, with some variety
  let x = a;
  while (x <= b) {
    const fits = opts.filter(t => x + TYPES[t].w - 1 <= b);
    if (!fits.length) break;
    const t = Math.random() < 0.55 ? fits[0] : pick(fits);
    out.push([t, x]); x += TYPES[t].w;
  }
}
function floorPlan(f) {
  const out = [], [[la, lb], [ra, rb]] = AP.wings;
  if (f === 1) { out.push(['cafe', la]); fillWing(la + 12, lb, 'office', f, out); if (G.stars >= 2) for (let i = 0; i < 3; i++) out.push(['shop', ra + i * 6]); return { out, kind: 'shops and a café' }; }
  let kind = G.stars >= 2 && f % 4 === 2 ? 'hotel' : f % 3 === 0 ? 'condo' : 'office';
  let right = kind, label = { office: 'offices', condo: 'homes', hotel: 'hotel rooms' }[kind];
  if (G.stars >= 4 && f >= 50 && !count('garden')) { out.push(['garden', ra]); right = null; label += ' and the Sky Garden'; }
  else if (G.stars >= 3 && !count('cinema')) { out.push(['cinema', ra]); right = null; label += ' and a cinema'; if (kind === 'condo') kind = 'office'; }
  fillWing(la, lb, kind, f, out);
  if (right) fillWing(ra, rb, right, f, out);
  return { out, kind: label };
}
function shaftPlanCost(f) { // what it costs to make sure floor f is served
  let c = 0; const zb = zoneBot(f);
  if (zb > 0) { if (G.stars < 2) return Infinity; const ex = shaftAt(AP.ex, 0); c += ex ? SHAFTS.express.perFloor * Math.max(0, f - ex.top) : SHAFTS.express.base + SHAFTS.express.perFloor * (f + 1); }
  const loc = shaftAt(AP.loc[0], zb);
  if (loc) c += SHAFTS.elev.perFloor * Math.max(0, f - loc.top) * (shaftAt(AP.loc[1], zb) ? 2 : 1);
  else if (f > zb) c += SHAFTS.elev.base + SHAFTS.elev.perFloor * (f - zb + 1);
  return c;
}
function ensureShafts(f) {
  const zb = zoneBot(f);
  if (zb > 0) { const ex = shaftAt(AP.ex, 0); if (!ex) placeShaft('express', AP.ex, 0, f); else while (ex.top < f) { const t = ex.top; extendShaft(ex, 1); if (ex.top === t) break; } }
  for (const x of AP.loc) {
    const sh = shaftAt(x, zb);
    if (sh) { while (sh.top < f) { const t = sh.top; extendShaft(sh, 1); if (sh.top === t) break; } }
    else if (x === AP.loc[0] && f > zb) placeShaft('elev', x, zb, f);
  }
}
function buildFloor(f) {
  if (f > MAXF) return false;
  const plan = floorPlan(f);
  let cost = shaftPlanCost(f), slabs = 0;
  for (let x = AP.L; x <= AP.R; x++) if (cell(f, x) === 0) slabs++;
  cost += slabs * SLAB_COST + plan.out.reduce((a, [t]) => a + TYPES[t].cost, 0);
  if (cost > spare()) return false;
  placeRange('floor', f, AP.L, AP.R);
  ensureShafts(f);
  let n = 0;
  for (const [t, x] of plan.out) if (checkUnit(t, f, x).ok) { placeUnit(t, f, x); n++; }
  invalidate();
  apLog(`Built floor ${f}: ${plan.kind}`);
  return true;
}
function apAmenities() {
  // shops on floor 1's right wing once boutiques unlock
  if (G.stars >= 2 && count('shop') < 3 && towerTop() >= 1) {
    const [ra] = AP.wings[1];
    for (let i = 0; i < 3; i++) if (count('shop') < 3 && checkUnit('shop', 1, ra + i * 6).ok && spare() > TYPES.shop.cost) { placeUnit('shop', 1, ra + i * 6); apLog('Opened a boutique on 1F'); }
  }
  // a basement garage with stairs up to the lobby
  if (G.stars >= 3 && count('parking') < 2 && spare() > 200000) {
    placeRange('floor', -1, AP.L, 54);
    if (!objsOf('stairs').some(st => st.f === -1) && checkStairs(-1, 52).ok) placeStairs(-1, 52);
    for (const x of [36, 44]) if (count('parking') < 2 && checkUnit('parking', -1, x).ok) { placeUnit('parking', -1, x); apLog('Opened a parking garage on B1'); }
  }
}
function apElevators() {
  for (const sh of shafts()) {
    let n = 0, worst = 0;
    for (const k in sh.q) for (const p of sh.q[k].u.concat(sh.q[k].d)) { n++; worst = Math.max(worst, G.tick - p.qT); }
    const S = SHAFTS[sh.type];
    if (!(worst > 45 || n > 6 * sh.cars.length)) continue;
    if (sh.cars.length < 8) { if (spare() > S.car) { spend(S.car); sh.cars.push(newCar(sh)); apLog(`Added car ${sh.cars.length} to the ${S.name.toLowerCase()} at ${flName(sh.bot)}–${flName(sh.top)}`); } }
    else if (sh.type === 'elev' && sh.x === AP.loc[0] && !shaftAt(AP.loc[1], sh.bot)) {
      const r = checkShaft('elev', AP.loc[1], sh.bot, sh.top);
      if (r.ok && r.cost < spare()) { placeShaft('elev', AP.loc[1], sh.bot, sh.top); apLog(`Added a second elevator for ${flName(sh.bot)}–${flName(sh.top)}`); }
    }
  }
}
function apPrices() { // once a day
  let lower = 0, raise = 0;
  for (const u of Object.values(G.objs)) {
    const T = TYPES[u.type]; if (!T || !priced(u.type) || u.type === 'parking') continue;
    if (!u.occ && (T.cat === 'office' || T.cat === 'condo' || T.cat === 'hotel')) {
      u.vac = (u.vac || 0) + 1;
      if (u.vac >= 2 && u.tier < 2) { u.tier++; u.vac = 0; lower++; }
    } else { u.vac = 0;
      if (T.cat === 'office' && u.strikes && u.tier < 2) { u.tier++; lower++; }
      else if (T.cat !== 'condo' && rating(u) >= 88 && u.tier > 0) { u.tier--; raise++; }
      else if (!T.cat && rating(u) < 40 && u.tier < 2) { u.tier++; lower++; }
    }
  }
  if (lower || raise) apLog(`Reviewed prices: ${raise ? raise + ' raised' : ''}${raise && lower ? ', ' : ''}${lower ? lower + ' lowered' : ''}`);
}
function autopilot(h) {
  if (!G.auto) return;
  // a lobby across the whole footprint
  for (const [a, b] of [[AP.L, 49], [70, AP.R]]) {
    if (cell(0, a) !== 0) continue;
    const r = checkRange('lobby', 0, a, b); if (r.ok && r.cost < spare()) { placeRange('lobby', 0, a, b); apLog('Widened the lobby'); }
  }
  apElevators();
  apAmenities();
  // grow when most rooms are taken
  let total = 0, vacant = 0;
  for (const u of Object.values(G.objs)) if (isCat(u, 'office') || isCat(u, 'condo')) { total++; if (!u.occ) vacant++; }
  if (h >= 6 && h <= 22 && (total < 8 || vacant / total < 0.2)) {
    const f = towerTop() + 1;
    if (zoneBot(f) > 0 && G.stars < 2) return; // needs express elevators (2★) to go past floor 29
    buildFloor(f);
  }
}
function toggleAuto() {
  G.auto = !G.auto;
  toast(G.auto ? '🤖 Autopilot on: the computer is building and running Skyward' : 'Autopilot off: you are in charge', G.auto ? 'big' : '');
  if (G.auto) { if (!speed) speed = 2; autopilot((G.tick % TPD) / TPH | 0); }
  updateHud(); save();
}

// ---------- save / load ----------
function save() {
  try {
    const slabs = [];
    for (let f = MINF; f <= MAXF; f++) { let x = 0; while (x < COLS) { if (cell(f, x) === -1) { let n = 0; while (x + n < COLS && cell(f, x + n) === -1) n++; slabs.push([f, x, n]); x += n; } else x++; } }
    const objs = Object.values(G.objs).map(o => {
      if (SHAFTS[o.type]) return { id: o.id, type: o.type, x: o.x, w: 3, f: o.bot, bot: o.bot, top: o.top, cars: o.cars.length };
      const r = { id: o.id, type: o.type, f: o.f, x: o.x, w: o.w };
      if (TYPES[o.type]) { r.occ = o.occ; r.ev = Math.round(o.ev); r.strikes = o.strikes; r.earned = o.earned || 0; r.paid = !!o.paid; r.tier = o.tier; if (o.soldFor) r.soldFor = o.soldFor; if (o.occ && o.names) r.names = o.names; }
      return r;
    });
    const data = { v: 1, auto: !!G.auto, defTier: G.defTier, money: G.money, tick: G.tick, stars: G.stars, nextId: G.nextId, won: G.won, ledger: G.ledger, log: G.log.slice(0, 40), slabs, objs, speed };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (e) { console.warn('save failed', e); }
}
function load() {
  let d; try { d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { d = null; }
  if (!d || d.v !== 1) return false;
  G = { v: 1, auto: !!d.auto, defTier: d.defTier || {}, money: d.money, tick: d.tick, stars: d.stars, nextId: d.nextId, won: d.won, pop: 0, objs: {}, grid: [], ledger: d.ledger, log: d.log || [] };
  for (let i = 0; i < NF; i++) G.grid.push(new Int32Array(COLS));
  people = []; active = new Set(); heap = []; routeCache.clear();
  for (const [f, x, n] of d.slabs) for (let i = 0; i < n; i++) setCell(f, x + i, -1);
  d.objs.sort((a, b) => (SHAFTS[a.type] ? 1 : 0) - (SHAFTS[b.type] ? 1 : 0));
  for (const o of d.objs) {
    G.objs[o.id] = o; initObj(o);
    if (SHAFTS[o.type]) { for (let f = o.bot; f <= o.top; f++) for (let i = 0; i < 3; i++) setCell(f, o.x + i, o.id); }
    else for (let i = 0; i < o.w; i++) setCell(o.f, o.x + i, o.id);
  }
  // bring the tenants back
  const d0 = dayStart(), wd = dow();
  for (const u of Object.values(G.objs)) {
    if (!u.occ) continue;
    if (isCat(u, 'office') || isCat(u, 'condo')) {
      for (let i = 0; i < TYPES[u.type].cap; i++) {
        const p = makePerson(isCat(u, 'office') ? 'worker' : 'resident', u.id, roomNames(u, TYPES[u.type].cap)[i]); u.people.push(p);
        if (p.kind === 'resident') setIn(p, u.id);
        scheduleOrApply(p, planPerson(p, d0, wd), true);
      }
    } else if (isCat(u, 'hotel')) {
      const h = (G.tick % TPD) / TPH;
      const gn = u.names && u.names.length ? u.names : roomNames(u, TYPES[u.type].cap);
      for (let i = 0; i < gn.length; i++) {
        const p = makePerson('guest', u.id, gn[i]); u.people.push(p); setIn(p, u.id);
        const co = (h < 10 ? d0 : d0 + TPD) + Math.round(rand(Math.max(7, h + 0.2), 10.5) * TPH);
        hpush({ t: co, p, to: 0, checkout: true });
      }
      u.paid = true;
    }
  }
  if (d.speed != null) speed = d.speed;
  updatePop();
  return true;
}

// ---------- UI ----------
const $ = id => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d');
let W = 0, H = 0, dpr = 1;
const cam = { x: 60 * CW, y: -6 * FH, z: 1.4 };
let tool = 'look';
let selected = null;
let drag = null;   // active build gesture
let ghost = null;  // what to preview

function toast(text, kind) {
  if (G && G.log && kind !== 'bad') { G.log.unshift({ d: Math.floor(G.tick / TPD) + 1, text }); G.log.length = Math.min(G.log.length, 40); }
  const el = document.createElement('div'); el.className = 'toast' + (kind ? ' ' + kind : ''); el.textContent = text;
  $('toasts').appendChild(el);
  while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
  setTimeout(() => el.remove(), kind === 'big' ? 6000 : 3200);
}
function buildToolbar() {
  const tb = $('tools'); tb.innerHTML = '';
  for (const t of TOOLS) {
    const T = TYPES[t.id] && t.id !== 'lobby' ? TYPES[t.id] : null;
    const icon = t.icon || T.icon, name = t.name || T.name;
    const star = t.star || (T && T.star) || 0;
    const cost = t.cost || fmt(T.cost);
    const b = document.createElement('button');
    b.className = 'tool' + (t.sep ? ' sep' : '') + (tool === t.id ? ' on' : '') + (star > G.stars ? ' locked' : '');
    b.innerHTML = `<span class="ic">${icon}</span><span class="nm">${name}</span><span class="cs">${star > G.stars ? '🔒 ' + star + '★' : cost}</span>`;
    b.onclick = () => {
      if (star > G.stars) { toast(`${name} unlocks at ${star}★. Tap 📊 to see what's needed.`); return; }
      tool = tool === t.id && t.id !== 'look' ? 'look' : t.id; selected = null; closePanel(); buildToolbar(); updateHint();
    };
    tb.appendChild(b);
  }
}
function updateHint() {
  const h = {
    look: '', floor: 'Drag along a floor to lay concrete. Floors need support underneath.',
    lobby: 'Drag on the ground floor to build lobby space.', stairs: 'Tap a floor to connect it to the one above.',
    elev: 'Drag up or down to build a shaft (up to 30 floors). Tap it later with 👆 to add cars.',
    express: 'Drag to build an express shaft. It stops at the ends, Ground and every 10th floor.',
    demolish: 'Tap something to remove it, or drag across empty floor.',
  }[tool];
  $('hint').textContent = h != null ? h : (TYPES[tool] ? `${TYPES[tool].name}: ${TYPES[tool].desc} Tap to place.` : '');
  updatePriceBar();
}
function priceButtons(type, cur, attr) {
  return TIERS.map((n, i) => `<button class="${i === cur ? 'on' : ''}" ${attr}="${i}"><b>${n}</b><span>${fmt(tierPrice(type, i))}${priceUnit(type)}</span></button>`).join('');
}
function updatePriceBar() {
  const pb = $('pricebar');
  document.body.classList.toggle('pb', priced(tool));
  if (!priced(tool)) { pb.classList.add('hidden'); return; }
  const T = TYPES[tool];
  pb.innerHTML = `<div class="pd"><b>${T.icon} ${T.name}</b> · ${T.desc} Tap to place.</div>
    <div class="pr"><div class="pl">Default price<small>Higher earns more, but fewer takers and pickier tenants</small></div><div class="seg">${priceButtons(tool, defTier(tool), 'data-t')}</div></div>`;
  pb.classList.remove('hidden');
  pb.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { G.defTier[tool] = +b.dataset.t; updatePriceBar(); save(); });
}
function updateHud() {
  const m = $('sMoney'); m.textContent = fmt(G.money); m.classList.toggle('neg', G.money < 0);
  const d = Math.floor(G.tick / TPD), tod = G.tick % TPD, hh = Math.floor(tod / TPH), mm = Math.floor((tod % TPH) / 6);
  $('sTime').textContent = `Day ${d + 1} ${DAYN[d % 7]} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  $('sStars').textContent = '★'.repeat(G.stars) + '☆'.repeat(5 - G.stars);
  $('sPop').textContent = '👥 ' + G.pop.toLocaleString();
  for (const b of document.querySelectorAll('#speeds button')) b.classList.toggle('on', +b.dataset.speed === speed);
  $('bView').classList.toggle('on', viewEval);
  $('bAuto').classList.toggle('on', !!G.auto);
}

// ---------- people on screen ----------
let selPerson = null;
const unitLabel = id => { const o = G.objs[id]; return o ? `${TYPES[o.type] ? TYPES[o.type].name : 'room'} on ${flName(o.f)}` : 'a room that was torn down'; };
function personPos(p) { // world position of a visible person, or null
  if (p.dead) return null;
  if (p.st === WALK) return { x: p.x * CW, y: -p.f * FH - 3 };
  if (p.st === STAIRS && p.legs) { const leg = p.legs[p.li], t = 1 - p.timer / 4, up = leg.to > leg.from;
    return { x: p.x * CW - 10 + t * 20, y: -(Math.min(leg.from, leg.to)) * FH - 3 - (up ? t : 1 - t) * FH }; }
  const s = G.objs[p.sid];
  if (p.st === WAIT && s && s.q) { const q = s.q[p.f]; if (!q) return null; const i = q.u.concat(q.d).indexOf(p); if (i < 0 || i >= 14) return null; return { x: s.x * CW - 5 - i * 5, y: -p.f * FH - 3 }; }
  if (p.st === RIDE && s && s.cars) for (const c of s.cars) if (c.pass.includes(p)) return { x: s.x * CW + 1.5 * CW, y: -c.pos * FH - 5 };
  return null;
}
function personAt(sx, sy) {
  const w = toWorld(sx, sy), r = Math.max(6, 16 / cam.z);
  let best = null, bd = r;
  const consider = p => { const pos = personPos(p); if (!pos) return; const d = Math.hypot(pos.x - w.x, pos.y - 6 - w.y); if (d < bd) { bd = d; best = p; } };
  for (const p of active) consider(p);
  for (const s of shafts()) { for (const k in s.q) { for (const p of s.q[k].u) consider(p); for (const p of s.q[k].d) consider(p); } }
  return best;
}
function statusOf(p) {
  if (p.dead) return 'Has left the building';
  switch (p.st) {
    case OUT: return 'Out of the building';
    case IN: return 'At the ' + unitLabel(p.at);
    case WALK: return 'Walking to ' + (p.dest ? 'the ' + unitLabel(p.dest) : 'the exit');
    case WAIT: return `Waiting for the elevator on ${flName(p.f)} · ${Math.round((G.tick - p.qT) / 6)} min so far`;
    case RIDE: return 'Riding the elevator to ' + flName(p.qTo);
    case STAIRS: return 'Taking the stairs';
  }
  return '';
}
function moodOf(p) {
  const waited = p.st === WAIT ? G.tick - p.qT : 0;
  if (waited > 120) return ['😡', 'Fuming about the wait'];
  if (waited > 60) return ['😟', 'Getting impatient'];
  const u = G.objs[p.home] || G.objs[p.dest] || G.objs[p.evU];
  const r = u && u.ev != null ? rating(u) : 70;
  return r >= 70 ? ['😊', 'Happy'] : r >= 40 ? ['😐', 'Getting by'] : ['😞', 'Unhappy'];
}
const ROLE = { worker: 'Works at the', resident: 'Lives in the', guest: 'Staying in the' };
function showPerson() {
  const p = selPerson, P = $('panel');
  if (!p) return;
  const [face, mood] = moodOf(p);
  const role = p.kind === 'visitor' ? 'Visitor' + (p.dest || p.evU ? ' to the ' + unitLabel(p.dest || p.evU) : '') : ROLE[p.kind] + ' ' + unitLabel(p.home);
  const trip = active.has(p) || p.st === WAIT || p.st === RIDE;
  let h = `<button class="close" onclick="closePanel()">×</button>
    <h3>${face} ${p.name}</h3><div class="sub">${role}</div>
    <div class="row"><span>Now</span><b style="text-align:right;max-width:190px">${statusOf(p)}</b></div>
    <div class="row"><span>Mood</span><b>${mood}</b></div>`;
  if (trip) h += `<div class="row"><span>This trip</span><b>${Math.round((G.tick - p.t0) / 6)} min, ${Math.round(((p.waitT || 0) + (p.st === WAIT ? G.tick - p.qT : 0)) / 6)} waiting</b></div>`;
  if (p.home && G.objs[p.home]) h += `<div class="btns"><button class="btn" data-go="${p.home}">Show their ${isCat(G.objs[p.home], 'office') ? 'workplace' : 'room'}</button></div>`;
  P.innerHTML = h; P.classList.remove('hidden');
  P.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { selPerson = null; selected = +b.dataset.go; focusOn(G.objs[selected]); showPanel(); });
}
function focusOn(o) { if (!o) return; cam.x = (o.x + o.w / 2) * CW; cam.y = -((o.f != null ? o.f : o.bot) + 0.5) * FH; clampCam(); }

// ---------- panel ----------
function closePanel() { $('panel').classList.add('hidden'); selected = null; selPerson = null; }
function ratingBar(ev) {
  const col = ev >= 70 ? '#5aa0ff' : ev >= 40 ? '#ffd24a' : '#ff5a5a';
  const word = ev >= 70 ? 'Happy' : ev >= 40 ? 'Okay' : 'Unhappy';
  return `<div class="row"><span>Rating</span><b style="color:${col}">${word} (${Math.round(ev)})</b></div><div class="bar"><i style="width:${ev}%;background:${col}"></i></div>`;
}
function showPanel() {
  const o = G.objs[selected]; const P = $('panel');
  if (!o) { closePanel(); return; }
  let h = `<button class="close" onclick="closePanel()">×</button>`;
  if (SHAFTS[o.type]) {
    const S = SHAFTS[o.type]; let waiting = 0, riding = 0;
    for (const k in o.q) waiting += o.q[k].u.length + o.q[k].d.length; for (const c of o.cars) riding += c.pass.length;
    h += `<h3>${S.icon} ${S.name}</h3><div class="sub">${flName(o.bot)} to ${flName(o.top)} · ${o.top - o.bot + 1} floors${o.type === 'express' ? ' · stops at ends, Ground and every 10th' : ''}</div>
      <div class="row"><span>Cars</span><b>${o.cars.length} / 8</b></div>
      <div class="row"><span>Waiting now</span><b>${waiting}</b></div>
      <div class="row"><span>Riding now</span><b>${riding}</b></div>
      <div class="row"><span>Upkeep</span><b>${fmt(S.upkeep * o.cars.length)}/day</b></div>
      <div class="btns">
        <button class="btn primary" data-a="car+" ${o.cars.length >= 8 ? 'disabled' : ''}>+ Car (${fmt(S.car)})</button>
        <button class="btn" data-a="car-" ${o.cars.length <= 1 ? 'disabled' : ''}>− Car</button>
        <button class="btn" data-a="up">Extend ↑ (${fmt(S.perFloor)})</button>
        <button class="btn" data-a="down">Extend ↓</button>
        <button class="btn danger" data-a="del">Demolish</button></div>`;
  } else if (o.type === 'stairs') {
    h += `<h3>🪜 Stairs</h3><div class="sub">${flName(o.f)} ↔ ${flName(o.f + 1)}</div><p>Good for hops of one or two floors. Takes pressure off elevators.</p>
      <div class="btns"><button class="btn danger" data-a="del">Demolish</button></div>`;
  } else {
    const T = TYPES[o.type];
    h += `<h3>${T.icon} ${T.name}</h3><div class="sub">${flName(o.f)} · ${T.desc}</div>`;
    const nP = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
    if (isCat(o, 'office')) h += `<div class="row"><span>Status</span><b class="${o.occ ? 'good' : ''}">${o.occ ? 'Leased · ' + nP(T.cap, 'worker') : 'For lease'}</b></div>`;
    if (isCat(o, 'condo')) h += `<div class="row"><span>Status</span><b class="${o.occ ? 'good' : ''}">${o.occ ? 'Sold · ' + nP(T.cap, 'resident') : 'For sale'}</b></div>`;
    if (T.picky) h += `<div class="sub" style="margin:2px 0 6px">Premium tenants: their rating runs ${T.picky} points lower.</div>`;
    if (isCat(o, 'hotel')) h += `<div class="row"><span>Tonight</span><b class="${o.occ ? 'good' : ''}">${o.occ ? 'Booked' : 'Vacant'}</b></div>`;
    if (o.type !== 'lobby') {
      h += `<div class="row"><span>Inside now</span><b>${o.inside}</b></div><div class="row"><span>Earned so far</span><b>${fmt(o.earned || 0)}</b></div>`;
      if (priced(o.type)) {
        const locked = isCat(o, 'condo') && o.occ;
        h += `<div class="row"><span>Price</span><b>${locked ? 'Sold for ' + fmt(o.soldFor || priceOf(o)) : fmt(priceOf(o)) + priceUnit(o.type)}</b></div>`;
        if (locked) h += `<div class="sub" style="margin:4px 0">Price is locked until the owners move out and it's resold.</div>`;
        else h += `<div class="seg small">${priceButtons(o.type, o.tier, 'data-p')}</div>`;
        if (isCat(o, 'office') && o.occ) h += `<div class="sub" style="margin:4px 0">Rent changes apply from next Monday. Tenants judge the new rent right away.</div>`;
      }
      h += ratingBar(rating(o));
      if (o.strikes) h += `<div class="warn">Unhappy for ${o.strikes} day${o.strikes > 1 ? 's' : ''}. After 3 days in a row they move out. Shorten their elevator waits.</div>`;
      const np = noisePenalty(o); if (np) h += `<div class="warn">Noisy neighbor next door (café, shop or cinema) lowers this condo's appeal.</div>`;
      if (o.noAccess && G.tick - o.noAccess < TPH * 3) h += `<div class="warn">No way to get here from the lobby. Connect this floor with an elevator or stairs.</div>`;
      if (o.people && o.people.length) {
        const here = o.people.filter(p => p.st === IN && p.at === o.id).length;
        h += `<div class="sub" style="margin:10px 0 4px">${isCat(o, 'office') ? 'Staff' : isCat(o, 'hotel') ? 'Guests' : 'Residents'} · ${here} here now</div><div class="ppl">` +
          o.people.map((p, i) => { const st = p.st === IN ? (p.at === o.id ? '🟢' : '📍') : p.st === OUT ? '⚪' : '🚶';
            return `<button data-pp="${i}">${st} ${p.name}</button>`; }).join('') + `</div>`;
      }
    } else h += `<p>People arrive and leave through the lobby.</p>`;
    h += `<div class="btns"><button class="btn danger" data-a="del">Demolish</button></div>`;
  }
  P.innerHTML = h; P.classList.remove('hidden');
  P.querySelectorAll('[data-a]').forEach(b => b.onclick = () => panelAction(o, b.dataset.a));
  P.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { o.tier = +b.dataset.p; showPanel(); });
  P.querySelectorAll('[data-pp]').forEach(b => b.onclick = () => { selPerson = o.people[+b.dataset.pp]; selected = null; const pos = personPos(selPerson); if (pos) { cam.x = pos.x; cam.y = pos.y; } showPerson(); });
}
function panelAction(o, a) {
  if (a === 'del') { if (o.type === 'lobby' && count('lobby') === 1 && !confirm('Remove your only lobby? Nobody will be able to get in.')) return; demolish(o.id); closePanel(); return; }
  const S = SHAFTS[o.type];
  if (a === 'car+') { if (G.money < S.car) return toast('Not enough money', 'bad'); spend(S.car); o.cars.push(newCar(o)); }
  if (a === 'car-' && o.cars.length > 1) {
    let i = o.cars.findIndex(c => !c.pass.length); if (i < 0) i = o.cars.length - 1;
    const [c] = o.cars.splice(i, 1); for (const p of c.pass) { p.st = WALK; failTrip(p); }
  }
  if (a === 'up') extendShaft(o, 1);
  if (a === 'down') extendShaft(o, -1);
  showPanel();
}

// ---------- modals ----------
function modal(html) { $('modalBox').innerHTML = `<button class="close" onclick="closeModal()">×</button>` + html; $('modal').classList.remove('hidden'); }
function closeModal() { $('modal').classList.add('hidden'); }
$('modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
function showGoals() {
  let h = `<h2>${'★'.repeat(G.stars)}${'☆'.repeat(5 - G.stars)} Skyward</h2>`;
  const next = G.stars + 1;
  if (STAR_REQS[next]) {
    h += `<h4>To reach ${next}★</h4>` + STAR_REQS[next].map(([l, f]) => `<div class="req"><span class="${f(G) ? 'ok' : 'no'}">${f(G) ? '✔' : '✘'}</span>${l}</div>`).join('');
  } else h += `<p>You built a 5-star landmark. Keep growing it as tall as you like.</p>`;
  const catObjs = c => Object.values(G.objs).filter(o => isCat(o, c));
  const occ = c => catObjs(c).filter(o => o.occ).length;
  h += `<h4>Tower</h4><table><tr><td>Population</td><td>${G.pop.toLocaleString()}</td></tr>
    <tr><td>Offices leased</td><td>${occ('office')} / ${countCat('office')}</td></tr>
    <tr><td>Homes sold</td><td>${occ('condo')} / ${countCat('condo')}</td></tr>
    <tr><td>Hotel rooms booked</td><td>${occ('hotel')} / ${countCat('hotel')}</td></tr>
    <tr><td>Elevator cars</td><td>${shafts().reduce((a, s) => a + s.cars.length, 0)}</td></tr></table>`;
  h += `<h4>Money</h4><table><tr><th>Day</th><th>Income</th><th>Spending</th><th>Net</th></tr>
    <tr><td>Today so far</td><td>${fmt(G.ledger.inc)}</td><td>${fmt(G.ledger.exp)}</td><td>${fmt(G.ledger.inc - G.ledger.exp)}</td></tr>` +
    G.ledger.days.slice(0, 7).map(r => `<tr><td>Day ${r.day} ${DAYN[(r.day - 1 + 7) % 7]}</td><td>${fmt(r.inc)}</td><td>${fmt(r.exp)}</td><td>${fmt(r.inc - r.exp)}</td></tr>`).join('') + `</table>
    <p style="font-size:12px;color:#9fb0c8">Spending includes construction. Office rent arrives each Monday.</p>`;
  h += `<h4>Recent news</h4><div class="log">${G.log.map(l => `<div>Day ${l.d}: ${l.text}</div>`).join('') || 'Nothing yet.'}</div>`;
  h += `<div class="btns"><button class="btn danger" onclick="restart()">Start a new tower</button></div>`;
  modal(h);
}
function restart() { if (!confirm('Start over? Your current tower will be erased.')) return; localStorage.removeItem(SAVE_KEY); newGame(); buildToolbar(); closeModal(); centerCam(); save(); }
function showHelp() {
  modal(`<h2>How to play Skyward</h2>
  <p>Build a tower, fill it with tenants, and keep them happy by getting them where they need to go quickly.</p>
  <ul>
  <li><b>Floors:</b> pick ▭ Floor and drag along a level. Every floor needs something underneath it. Offices and other rooms lay their own floor, so you can place them directly.</li>
  <li><b>Getting around:</b> people walk across a floor, take 🪜 stairs for a floor or two, and ride elevators for anything more. Drag 🛗 up or down to build a shaft, then tap it with 👆 Look to add cars.</li>
  <li><b>Money:</b> offices pay rent every Monday, condos sell once, hotel rooms earn nightly, and shops, cafés and cinemas earn per visitor. Elevators and shops cost upkeep each day.</li>
  <li><b>Room types:</b> offices, homes and hotel rooms come in several sizes. Bigger, fancier ones unlock as you earn stars. They pay far more but fill more slowly and their tenants are harder to please. Corporate HQs need floor 20+ and Penthouses floor 30+.</li>
  <li><b>Autopilot:</b> tap 🤖 to let the computer build and run the tower. It adds floors when rooms fill up, adds elevator cars when queues grow, builds amenities to earn stars, and adjusts prices. You can still build yourself, and tap 🤖 again to take over.</li>
  <li><b>People:</b> everyone has a name. Tap a person to see who they are, where they're headed and how they feel, or tap a room to see who works, lives or stays there.</li>
  <li><b>Prices:</b> every room that earns money has High, Medium and Low prices. New rooms start at your default price (High unless you change it in the bar above the tools while building). Tap a room with 👆 to change its price. Higher prices earn more per tenant or customer, but fewer people sign up and they get unhappy sooner. Lower prices fill up fast and keep people forgiving.</li>
  <li><b>Ratings:</b> long elevator waits make tenants unhappy. Waiting people turn pink, then red. Tap 🌡️ to color every room by rating. Offices and condos that stay unhappy for 3 days move out.</li>
  <li><b>Stars:</b> grow your population and add amenities to earn stars and unlock new rooms. Tap 📊 to see what the next star needs.</li>
  <li><b>Controls:</b> drag with one finger in 👆 Look mode to pan, and pinch to zoom. While building, use two fingers to move around. On a computer, scroll to zoom and right-drag to pan.</li>
  </ul>
  <p>Tip: condos dislike being right next to cafés, shops and cinemas. Express elevators move fast but only stop at Ground, every 10th floor and their ends, so people transfer there to regular elevators.</p>
  <div class="btns"><button class="btn primary" onclick="closeModal()">Let's build</button></div>`);
}
function showWin() {
  modal(`<h2>★★★★★ A five-star landmark!</h2><p>Skyward is now one of the great towers of the skyline. Day ${Math.floor(G.tick / TPD) + 1}, population ${G.pop.toLocaleString()}.</p><p>The game keeps going, so build as high as you dare.</p><div class="btns"><button class="btn primary" onclick="closeModal()">Keep building</button></div>`);
}

// ---------- input ----------
const pointers = new Map();
let gesture = null; // {type:'pan'|'pinch'|'build', ...}
function toWorld(sx, sy) { return { x: (sx - W / 2) / cam.z + cam.x, y: (sy - H / 2) / cam.z + cam.y }; }
function toCell(sx, sy) { const w = toWorld(sx, sy); return { cx: Math.floor(w.x / CW), f: Math.floor(-w.y / FH), wx: w.x }; }
function clampCam() {
  cam.z = clamp(cam.z, 0.25, 4);
  cam.x = clamp(cam.x, -20 * CW, (COLS + 20) * CW);
  cam.y = clamp(cam.y, -(MAXF + 4) * FH, (-MINF + 3) * FH);
}
function centerCam() { cam.x = 60 * CW; cam.y = -4 * FH; cam.z = clamp(W / (80 * CW), 0.5, 2); }
const BUILDING = () => tool !== 'look';

cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (e.pointerType === 'mouse' && e.button !== 0) { gesture = { type: 'pan', sx: e.clientX, sy: e.clientY, cx: cam.x, cy: cam.y, moved: 99 }; return; }
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    gesture = { type: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, cx: cam.x, cy: cam.y };
    drag = null; ghost = null; return;
  }
  if (pointers.size > 2) return;
  if (BUILDING()) { const c = toCell(e.clientX, e.clientY); drag = { start: c, cur: c, type: e.pointerType }; updateGhost(); gesture = { type: 'build' }; }
  else gesture = { type: 'pan', sx: e.clientX, sy: e.clientY, cx: cam.x, cy: cam.y, moved: 0 };
});
cv.addEventListener('pointermove', e => {
  if (!pointers.has(e.pointerId)) { if (BUILDING() && e.pointerType === 'mouse' && !drag) { const c = toCell(e.clientX, e.clientY); hoverGhost(c); } return; }
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (!gesture) return;
  if (gesture.type === 'pinch' && pointers.size >= 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const z = clamp(gesture.z * d / gesture.d, 0.25, 4);
    // keep the world point under the original midpoint under the current midpoint
    const wx = (gesture.mx - W / 2) / gesture.z + gesture.cx, wy = (gesture.my - H / 2) / gesture.z + gesture.cy;
    cam.z = z; cam.x = wx - (mx - W / 2) / z; cam.y = wy - (my - H / 2) / z; clampCam();
  } else if (gesture.type === 'pan') {
    const dx = e.clientX - gesture.sx, dy = e.clientY - gesture.sy;
    gesture.moved = Math.max(gesture.moved, Math.hypot(dx, dy));
    cam.x = gesture.cx - dx / cam.z; cam.y = gesture.cy - dy / cam.z; clampCam();
  } else if (gesture.type === 'build' && drag) { drag.cur = toCell(e.clientX, e.clientY); updateGhost(); }
});
function endPointer(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  if (!gesture) return;
  if (gesture.type === 'pinch') { if (pointers.size === 0) gesture = null; return; }
  if (gesture.type === 'pan') { if (gesture.moved < 8 && e.type === 'pointerup') tapLook(e.clientX, e.clientY); gesture = null; return; }
  if (gesture.type === 'build' && drag) { if (e.type === 'pointerup') commitBuild(); drag = null; ghost = null; gesture = null; }
}
cv.addEventListener('pointerup', endPointer);
cv.addEventListener('pointercancel', endPointer);
cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !pointers.size) ghost = null; });
cv.addEventListener('wheel', e => {
  e.preventDefault();
  const before = toWorld(e.clientX, e.clientY);
  if (e.ctrlKey || Math.abs(e.deltaY) > Math.abs(e.deltaX)) cam.z = clamp(cam.z * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), 0.25, 4);
  else cam.x += e.deltaX / cam.z;
  const after = toWorld(e.clientX, e.clientY);
  cam.x += before.x - after.x; cam.y += before.y - after.y; clampCam();
}, { passive: false });
cv.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());
window.addEventListener('keydown', e => {
  if (e.key === ' ') { speed = speed ? 0 : 1; e.preventDefault(); }
  if (e.key === 'Escape') { tool = 'look'; buildToolbar(); updateHint(); closePanel(); closeModal(); }
  const k = { ArrowLeft: [-40, 0], ArrowRight: [40, 0], ArrowUp: [0, -40], ArrowDown: [0, 40] }[e.key];
  if (k) { cam.x += k[0] / cam.z; cam.y += k[1] / cam.z; clampCam(); }
});

function tapLook(sx, sy) {
  const p = personAt(sx, sy);
  if (p) { selected = null; selPerson = p; showPerson(); return; }
  const c = toCell(sx, sy); const id = cell(c.f, c.cx);
  if (id > 0) { selPerson = null; selected = id; showPanel(); } else closePanel();
}
function hoverGhost(c) { drag = null; const d = { start: c, cur: c }; const saved = drag; drag = d; updateGhost(); drag = saved; }
function unitX(type, c) { return Math.round(c.wx / CW - TYPES[type].w / 2); }
function updateGhost() {
  const d = drag; if (!d) { ghost = null; return; }
  const s = d.start, c = d.cur;
  if (TYPES[tool] && tool !== 'lobby') {
    const x = unitX(tool, c); const r = checkUnit(tool, c.f, x);
    ghost = { f: c.f, x, w: TYPES[tool].w, ok: r.ok, label: r.ok ? fmt(r.cost) : r.why };
  } else if (tool === 'floor' || tool === 'lobby') {
    const r = checkRange(tool, s.f, s.cx, c.cx);
    ghost = { f: s.f, x: Math.min(s.cx, c.cx), w: Math.abs(c.cx - s.cx) + 1, ok: r.ok, label: r.ok ? fmt(r.cost) : r.why };
  } else if (tool === 'elev' || tool === 'express') {
    const x = Math.round(s.wx / CW - 1.5); const r = checkShaft(tool, x, s.f, c.f);
    ghost = { f: Math.min(s.f, c.f), x, w: 3, h: Math.abs(c.f - s.f) + 1, ok: r.ok, label: r.ok ? `${fmt(r.cost)} · ${Math.abs(c.f - s.f) + 1} floors` : r.why };
  } else if (tool === 'stairs') {
    const x = Math.round(c.wx / CW - 1.5); const r = checkStairs(c.f, x);
    ghost = { f: c.f, x, w: 3, h: 2, ok: r.ok, label: r.ok ? fmt(r.cost) : r.why };
  } else if (tool === 'demolish') {
    const id = cell(s.f, s.cx);
    if (id > 0 && s.f === c.f && s.cx === c.cx) { const o = G.objs[id]; ghost = SHAFTS[o.type] ? { f: o.bot, x: o.x, w: 3, h: o.top - o.bot + 1, ok: false, label: 'Remove ' + SHAFTS[o.type].name, del: true } : { f: o.f, x: o.x, w: o.w, ok: false, label: 'Remove ' + (TYPES[o.type] ? TYPES[o.type].name : 'stairs'), del: true }; }
    else ghost = { f: s.f, x: Math.min(s.cx, c.cx), w: Math.abs(c.cx - s.cx) + 1, ok: false, label: 'Clear empty floor', del: true };
  }
}
function commitBuild() {
  const s = drag.start, c = drag.cur;
  if (TYPES[tool] && tool !== 'lobby') placeUnit(tool, c.f, unitX(tool, c));
  else if (tool === 'floor' || tool === 'lobby') placeRange(tool, s.f, s.cx, c.cx);
  else if (tool === 'elev' || tool === 'express') placeShaft(tool, Math.round(s.wx / CW - 1.5), s.f, c.f);
  else if (tool === 'stairs') placeStairs(c.f, Math.round(c.wx / CW - 1.5));
  else if (tool === 'demolish') {
    const id = cell(s.f, s.cx);
    if (id > 0 && s.f === c.f && s.cx === c.cx) {
      const o = G.objs[id];
      if (o.type === 'lobby' && count('lobby') === 1 && !confirm('Remove your only lobby? Nobody will be able to get in.')) return;
      demolish(id);
    } else demolishSlabs(s.f, s.cx, c.cx);
  }
}

// ---------- rendering ----------
const SKY = [[0, '#070b1c', '#18224a'], [5, '#0d1430', '#2a3566'], [6.5, '#e79a6c', '#6d86c4'], [8, '#7fb6ef', '#d5ecff'],
  [17, '#7fb6ef', '#d5ecff'], [19, '#ef8a5a', '#4b4c8f'], [20.5, '#101838', '#2a2f60'], [24, '#070b1c', '#18224a']];
function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
function mix(a, b, t) { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; }
function skyAt(h) { for (let i = 0; i < SKY.length - 1; i++) { const [h0, t0, b0] = SKY[i], [h1, t1, b1] = SKY[i + 1]; if (h >= h0 && h <= h1) { const t = (h - h0) / (h1 - h0); return [mix(t0, t1, t), mix(b0, b1, t)]; } } return [SKY[0][1], SKY[0][2]]; }
function nightness(h) { return h < 5.5 || h > 20.5 ? 1 : h < 7 ? (7 - h) / 1.5 : h > 18.5 ? (h - 18.5) / 2 : 0; }

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
}
window.addEventListener('resize', resize);

function render(frac) {
  const hr = (G.tick % TPD) / TPH, night = nightness(hr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const [top, bot] = skyAt(hr);
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(1, bot);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // stars / sun / moon
  if (night > 0.3) { ctx.fillStyle = `rgba(255,255,255,${0.7 * night})`; for (let i = 0; i < 70; i++) { const x = (i * 137.5 % 1) * W || (i * 97) % W, y = ((i * 61) % 100) / 100 * H * 0.6; ctx.fillRect((i * 173) % W, y, 1.5, 1.5); } }
  if (hr > 6 && hr < 20) { const t = (hr - 6) / 14; const sx = W * (0.1 + 0.8 * t), sy = H * (0.55 - 0.45 * Math.sin(Math.PI * t)); ctx.fillStyle = 'rgba(255,236,170,.95)'; ctx.beginPath(); ctx.arc(sx, sy, 26, 0, 7); ctx.fill(); }
  else { const t = ((hr + 4) % 24) / 10; ctx.fillStyle = 'rgba(235,240,255,.9)'; ctx.beginPath(); ctx.arc(W * (0.15 + 0.7 * t), H * 0.18, 18, 0, 7); ctx.fill(); }
  // clouds (screen space with slow drift)
  ctx.fillStyle = `rgba(255,255,255,${0.55 - 0.4 * night})`;
  for (let i = 0; i < 6; i++) { const x = ((i * 311 + G.tick * 0.05 * (1 + i % 3) - cam.x * 0.1) % (W + 300) + W + 300) % (W + 300) - 150, y = 60 + (i * 83) % (H * 0.4);
    ctx.beginPath(); ctx.ellipse(x, y, 60, 16, 0, 0, 7); ctx.ellipse(x + 35, y - 10, 40, 14, 0, 0, 7); ctx.fill(); }

  const z = cam.z;
  ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - cam.x * z), dpr * (H / 2 - cam.y * z));
  const wl = cam.x - W / 2 / z, wr = cam.x + W / 2 / z, wt = cam.y - H / 2 / z, wb = cam.y + H / 2 / z;
  // distant skyline
  ctx.fillStyle = night > 0.5 ? '#1a2142' : 'rgba(90,110,150,.35)';
  for (let i = -12; i < 26; i++) { const bx = i * 60 * 1 - 300, bh = 60 + ((i * 7919) % 9) * 28; ctx.fillRect(bx, -bh, 48, bh); }
  // ground
  ctx.fillStyle = '#5b4632'; ctx.fillRect(wl - 10, 0, wr - wl + 20, Math.max(0, wb) + 10);
  ctx.fillStyle = '#4a8a3e'; ctx.fillRect(wl - 10, -3, wr - wl + 20, 5);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(0, 2, COLS * CW, (-MINF) * FH);
  ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1 / z; ctx.strokeRect(0, 2, COLS * CW, (-MINF) * FH);
  // lot markers
  ctx.fillStyle = '#d8c48a'; ctx.fillRect(-4, -14, 3, 14); ctx.fillRect(COLS * CW + 1, -14, 3, 14);

  const fTop = Math.min(MAXF, Math.floor(-wt / FH) + 1), fBot = Math.max(MINF, Math.floor(-wb / FH) - 1);
  const xa = Math.max(0, Math.floor(wl / CW) - 1), xb = Math.min(COLS - 1, Math.ceil(wr / CW) + 1);
  // empty floor slabs
  for (let f = fBot; f <= fTop; f++) {
    const y0 = -(f + 1) * FH;
    let x = xa;
    while (x <= xb) {
      if (cell(f, x) === -1) { let n = 0; while (x + n <= xb && cell(f, x + n) === -1) n++;
        ctx.fillStyle = f < 0 ? '#8d8478' : '#c4c9d0'; ctx.fillRect(x * CW, y0, n * CW, FH);
        ctx.fillStyle = 'rgba(0,0,0,.08)'; for (let k = 0; k < n; k += 6) ctx.fillRect((x + k) * CW, y0, 1, FH);
        ctx.fillStyle = '#5d636d'; ctx.fillRect(x * CW, y0 + FH - 3, n * CW, 3); x += n; }
      else x++;
    }
  }
  const objs = Object.values(G.objs);
  for (const o of objs) {
    if (SHAFTS[o.type]) continue;
    if (o.f < fBot || o.f > fTop || (o.x + o.w) * CW < wl || o.x * CW > wr) continue;
    if (o.type === 'stairs') drawStairs(o); else drawUnit(o, night, z);
  }
  for (const o of objs) if (SHAFTS[o.type] && o.top >= fBot && o.bot <= fTop && (o.x + 3) * CW >= wl && o.x * CW <= wr) drawShaft(o, frac, z, fBot, fTop);
  // walking people
  for (const p of active) {
    if (p.st === WALK) drawPerson(p.x * CW, -p.f * FH - 3, p, 0, z);
    else if (p.st === STAIRS) { const leg = p.legs[p.li], t = 1 - p.timer / 4; const up = leg.to > leg.from;
      drawPerson(p.x * CW - 10 + t * 20, -(Math.min(leg.from, leg.to)) * FH - 3 - (up ? t : 1 - t) * FH, p, 0, z); }
  }
  // selection
  if (selPerson) { const pos = personPos(selPerson);
    if (pos) { ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2 / z; ctx.beginPath(); ctx.arc(pos.x, pos.y - 6, 9, 0, 7); ctx.stroke();
      ctx.font = `600 ${12 / z}px -apple-system, sans-serif`; ctx.textAlign = 'center'; const tw = ctx.measureText(selPerson.name).width + 10 / z;
      ctx.fillStyle = 'rgba(14,19,32,.85)'; ctx.fillRect(pos.x - tw / 2, pos.y - 34 / z - 14, tw, 18 / z); ctx.fillStyle = '#ffd36b'; ctx.fillText(selPerson.name, pos.x, pos.y - 34 / z - 14 + 13 / z); } }
  if (selected && G.objs[selected]) { const o = G.objs[selected]; ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2 / z;
    if (SHAFTS[o.type]) ctx.strokeRect(o.x * CW, -(o.top + 1) * FH, 3 * CW, (o.top - o.bot + 1) * FH); else ctx.strokeRect(o.x * CW, -(o.f + 1) * FH, o.w * CW, FH); }
  // ghost
  if (ghost) {
    const h = (ghost.h || 1) * FH, y = -(ghost.f + (ghost.h || 1)) * FH;
    ctx.fillStyle = ghost.del ? 'rgba(255,80,80,.35)' : ghost.ok ? 'rgba(90,230,120,.4)' : 'rgba(255,80,80,.4)';
    ctx.fillRect(ghost.x * CW, y, ghost.w * CW, h);
    ctx.strokeStyle = ghost.ok ? '#5ae67a' : '#ff5050'; ctx.lineWidth = 2 / z; ctx.strokeRect(ghost.x * CW, y, ghost.w * CW, h);
    ctx.font = `600 ${13 / z}px -apple-system, sans-serif`; ctx.textAlign = 'center';
    const tx = (ghost.x + ghost.w / 2) * CW, ty = y - 8 / z, tw = ctx.measureText(ghost.label).width + 12 / z;
    ctx.fillStyle = 'rgba(14,19,32,.85)'; ctx.fillRect(tx - tw / 2, ty - 15 / z, tw, 20 / z);
    ctx.fillStyle = ghost.ok ? '#bfffcc' : '#ffc2c2'; ctx.fillText(ghost.label, tx, ty);
  }
  // money floaters
  ctx.textAlign = 'center'; ctx.font = `700 ${11 / Math.max(z, 0.7)}px -apple-system, sans-serif`;
  for (const fl of floaters) { ctx.fillStyle = `rgba(120,255,150,${1 - fl.t / 60})`; ctx.fillText(fl.text, fl.x, fl.y - fl.t * 0.6); fl.t++; }
  floaters = floaters.filter(f => f.t < 60);
}

function drawUnit(u, night, z) {
  const T = TYPES[u.type], x0 = u.x * CW, y0 = -(u.f + 1) * FH, w = u.w * CW, h = FH - 3;
  const lit = night > 0.4;
  const occupied = u.type === 'lobby' || u.occ || !T.cap;
  ctx.fillStyle = T.col; ctx.fillRect(x0, y0, w, h);
  const glass = on => on ? (lit ? '#ffe9a0' : '#d6ecff') : (lit ? '#1c2336' : '#9fbbd6');
  switch (u.type) {
    case 'lobby':
      ctx.fillStyle = '#f3ecdc'; ctx.fillRect(x0, y0 + 4, w, h - 4);
      ctx.fillStyle = '#c9b98f'; for (let i = 0; i < u.w; i += 5) ctx.fillRect(x0 + i * CW + 3, y0 + 2, 4, h - 2);
      ctx.fillStyle = lit ? '#ffe9a0' : '#bcd6ee'; ctx.fillRect(x0 + w / 2 - 10, y0 + 9, 20, h - 9);
      ctx.fillStyle = '#9b2f3a'; ctx.fillRect(x0, y0 + h - 2, w, 2);
      break;
    case 'office':
      for (let i = 0; i < u.w; i++) { ctx.fillStyle = glass(u.inside > 0); ctx.fillRect(x0 + i * CW + 2, y0 + 5, CW - 4, 12); }
      if (u.inside > 0) { ctx.fillStyle = '#4c5b6e'; for (let i = 0; i < u.w; i += 2) ctx.fillRect(x0 + i * CW + 4, y0 + h - 7, 8, 5); }
      break;
    case 'startup':
      ctx.fillStyle = glass(u.inside > 0); ctx.fillRect(x0 + 3, y0 + 5, w - 6, 10);
      ctx.fillStyle = '#f2c14e'; ctx.fillRect(x0 + 3, y0 + 3, w - 6, 2);
      for (let i = 0; i < 3; i++) { ctx.fillStyle = ['#e05d5d', '#5d9be0', '#f2c14e'][i]; ctx.beginPath(); ctx.arc(x0 + 8 + i * 12, y0 + h - 4, 4, Math.PI, 0); ctx.fill(); }
      break;
    case 'exec':
      ctx.fillStyle = lit ? (u.inside > 0 ? '#f7dc8a' : '#151b2b') : '#5a7fa8'; ctx.fillRect(x0 + 3, y0 + 4, w - 6, h - 6);
      ctx.fillStyle = 'rgba(255,255,255,.25)'; for (let i = 1; i < u.w; i += 2) ctx.fillRect(x0 + i * CW, y0 + 4, 1, h - 6);
      ctx.fillStyle = '#c9a54a'; ctx.fillRect(x0, y0, w, 3); ctx.fillRect(x0, y0 + h - 2, w, 2);
      if (u.inside > 0) { ctx.fillStyle = '#3b2a1a'; ctx.fillRect(x0 + w / 2 - 12, y0 + h - 8, 24, 5); }
      break;
    case 'hq':
      ctx.fillStyle = lit ? (u.inside > 0 ? '#ffe7a0' : '#121827') : '#4d7099'; ctx.fillRect(x0 + 3, y0 + 7, w - 6, h - 9);
      ctx.fillStyle = 'rgba(255,255,255,.3)'; for (let i = 1; i < u.w; i++) ctx.fillRect(x0 + i * CW, y0 + 7, 1, h - 9);
      ctx.fillStyle = '#22c1a4'; ctx.fillRect(x0, y0, w, 6);
      ctx.fillStyle = '#ffffff'; ctx.font = '700 5px -apple-system, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('HQ', x0 + w / 2, y0 + 5);
      break;
    case 'condo':
      ctx.fillStyle = '#7a5533'; ctx.fillRect(x0 + 4, y0 + 8, 7, h - 8);
      for (let i = 0; i < 3; i++) { ctx.fillStyle = glass(u.inside > 0 && (lit || night > 0.1)); ctx.fillRect(x0 + 18 + i * 20, y0 + 7, 13, 11); ctx.fillStyle = '#e8dcc7'; ctx.fillRect(x0 + 18 + i * 20, y0 + 18, 13, 2); }
      break;
    case 'studio':
      ctx.fillStyle = '#7a5533'; ctx.fillRect(x0 + 3, y0 + 9, 6, h - 9);
      ctx.fillStyle = glass(u.inside > 0 && (lit || night > 0.1)); ctx.fillRect(x0 + 14, y0 + 7, 30, 10);
      ctx.fillStyle = '#9b5d5d'; ctx.fillRect(x0 + 16, y0 + h - 6, 14, 4);
      break;
    case 'loft':
      ctx.fillStyle = '#7a4a2c'; ctx.fillRect(x0, y0, w, 3);
      ctx.fillStyle = glass(u.inside > 0 && (lit || night > 0.1)); ctx.fillRect(x0 + 6, y0 + 5, w - 30, 16);
      ctx.fillStyle = '#3a2a20'; for (let i = 0; i < 6; i++) ctx.fillRect(x0 + 6 + i * (w - 30) / 6, y0 + 5, 1, 16); ctx.fillRect(x0 + 6, y0 + 13, w - 30, 1);
      ctx.fillStyle = '#3c7d43'; ctx.beginPath(); ctx.arc(x0 + w - 14, y0 + h - 9, 6, 0, 7); ctx.fill(); ctx.fillStyle = '#6b4a2b'; ctx.fillRect(x0 + w - 17, y0 + h - 5, 6, 5);
      break;
    case 'penthouse':
      ctx.fillStyle = '#b8892f'; ctx.fillRect(x0, y0, w, 3);
      ctx.fillStyle = glass(u.inside > 0 && (lit || night > 0.1)); ctx.fillRect(x0 + 4, y0 + 5, w - 8, 14);
      ctx.fillStyle = 'rgba(255,255,255,.45)'; for (let i = 1; i < u.w; i += 2) ctx.fillRect(x0 + i * CW, y0 + 5, 1, 14);
      ctx.fillStyle = '#4fc3e8'; ctx.fillRect(x0 + 8, y0 + h - 5, 40, 4);
      ctx.fillStyle = '#f4ead2'; ctx.fillRect(x0 + w - 40, y0 + h - 7, 28, 5);
      break;
    case 'hotel':
      ctx.fillStyle = glass(u.inside > 0); ctx.fillRect(x0 + 4, y0 + 6, 12, 10);
      ctx.fillStyle = '#f4f0ff'; ctx.fillRect(x0 + 19, y0 + h - 9, 16, 7); ctx.fillStyle = '#6d4fa8'; ctx.fillRect(x0 + 19, y0 + h - 6, 16, 4);
      break;
    case 'twin':
      ctx.fillStyle = glass(u.inside > 0); ctx.fillRect(x0 + 4, y0 + 6, 14, 10);
      for (let i = 0; i < 2; i++) { ctx.fillStyle = '#f4f0ff'; ctx.fillRect(x0 + 22 + i * 18, y0 + h - 9, 14, 7); ctx.fillStyle = '#4f7dbf'; ctx.fillRect(x0 + 22 + i * 18, y0 + h - 6, 14, 4); }
      break;
    case 'suite':
      ctx.fillStyle = '#d9b74a'; ctx.fillRect(x0, y0, w, 2);
      ctx.fillStyle = glass(u.inside > 0); ctx.fillRect(x0 + 5, y0 + 5, 26, 12);
      ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(x0 + w / 2 + 10, y0 + 6, 2.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#f4f0ff'; ctx.fillRect(x0 + w - 34, y0 + h - 10, 26, 8); ctx.fillStyle = '#8b2f4f'; ctx.fillRect(x0 + w - 34, y0 + h - 6, 26, 4);
      ctx.fillStyle = '#5e3f7a'; ctx.fillRect(x0 + 36, y0 + h - 7, 16, 5);
      break;
    case 'cafe':
      for (let i = 0; i < u.w; i++) { ctx.fillStyle = i % 2 ? '#fff4e6' : '#c8452e'; ctx.fillRect(x0 + i * CW, y0, CW, 5); }
      ctx.fillStyle = glass(true); ctx.fillRect(x0 + 4, y0 + 8, w - 8, 9);
      ctx.fillStyle = '#6b3b20'; for (let i = 1; i < u.w; i += 3) ctx.fillRect(x0 + i * CW, y0 + h - 7, 10, 3);
      break;
    case 'shop':
      ctx.fillStyle = '#1f6f66'; ctx.fillRect(x0, y0, w, 5);
      ctx.fillStyle = glass(true); ctx.fillRect(x0 + 4, y0 + 7, w - 8, h - 9);
      ctx.fillStyle = '#d96aa0'; ctx.fillRect(x0 + 12, y0 + 12, 5, 12); ctx.fillStyle = '#f2c14e'; ctx.fillRect(x0 + 36, y0 + 14, 6, 10);
      break;
    case 'parking':
      ctx.fillStyle = '#41464e'; ctx.fillRect(x0, y0 + 3, w, h - 3);
      ctx.fillStyle = '#e8e0a0'; for (let i = 0; i < u.w; i += 2) ctx.fillRect(x0 + i * CW, y0 + h - 2, 1, 2);
      for (let i = 0; i < 4; i++) if ((u.id * 7 + i * 3 + Math.floor(G.tick / TPH)) % 5 < 3) { ctx.fillStyle = ['#c0392b', '#2e86c1', '#f1c40f', '#ecf0f1'][(u.id + i) % 4]; ctx.fillRect(x0 + i * 20 + 3, y0 + h - 9, 14, 6); }
      break;
    case 'cinema':
      ctx.fillStyle = '#2a0f14'; ctx.fillRect(x0 + 3, y0 + 4, w - 6, h - 4);
      ctx.fillStyle = '#f6f2e8'; ctx.fillRect(x0 + w - 50, y0 + 6, 44, 14);
      ctx.fillStyle = '#ffd36b'; for (let i = 0; i < u.w * 2; i++) if ((i + Math.floor(G.tick / 8)) % 3) ctx.fillRect(x0 + i * 5 + 2, y0 + 1, 2, 2);
      ctx.fillStyle = '#7d2a33'; for (let i = 0; i < 9; i++) ctx.fillRect(x0 + 8 + i * 11, y0 + h - 6, 8, 5);
      break;
    case 'garden':
      ctx.fillStyle = '#a8d8ff'; ctx.fillRect(x0, y0, w, 6);
      ctx.fillStyle = '#3c7d43'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(x0 + 15 + i * 28, y0 + 13, 8, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#6b4a2b'; for (let i = 0; i < 7; i++) ctx.fillRect(x0 + 14 + i * 28, y0 + 18, 3, h - 18);
      ctx.fillStyle = '#d8c48a'; ctx.fillRect(x0, y0 + h - 3, w, 3);
      break;
  }
  if (!occupied) { ctx.fillStyle = 'rgba(30,30,40,.45)'; ctx.fillRect(x0, y0, w, h); }
  if (isCat(u, 'hotel') && !u.occ) { ctx.fillStyle = 'rgba(30,30,40,.25)'; ctx.fillRect(x0, y0, w, h); }
  ctx.fillStyle = '#5d636d'; ctx.fillRect(x0, y0 + h, w, 3);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x0, y0, 1, h); ctx.fillRect(x0 + w - 1, y0, 1, h);
  if (lit && occupied && u.type !== 'parking' && u.type !== 'lobby') { ctx.fillStyle = 'rgba(255,220,120,.06)'; ctx.fillRect(x0, y0, w, h); }
  if (viewEval && u.type !== 'lobby') {
    const ev = rating(u); ctx.fillStyle = ev >= 70 ? 'rgba(60,130,255,.55)' : ev >= 40 ? 'rgba(255,210,60,.6)' : 'rgba(255,50,50,.65)';
    ctx.fillRect(x0, y0, w, h);
  }
  if (z >= 1.3 && !occupied && T.cap && !isCat(u, 'hotel')) {
    ctx.fillStyle = '#fff'; ctx.font = `700 ${7}px -apple-system, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText(isCat(u, 'condo') ? 'FOR SALE' : 'FOR LEASE', x0 + w / 2, y0 + h / 2 + 3);
  }
  if (u.noAccess && G.tick - u.noAccess < TPH * 3) {
    ctx.fillStyle = '#ff4040'; ctx.beginPath(); ctx.arc(x0 + w - 7, y0 + 7, 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '700 8px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('!', x0 + w - 7, y0 + 10);
  }
  if (u.strikes && !viewEval) { ctx.fillStyle = '#ffb020'; ctx.fillRect(x0 + 2, y0 + 2, 4 * u.strikes, 3); }
}
function drawStairs(s) {
  const x0 = s.x * CW, y0 = -(s.f + 1) * FH, w = 3 * CW;
  ctx.fillStyle = '#b5b9bf'; ctx.fillRect(x0, y0, w, FH - 3);
  ctx.fillStyle = '#6d727a';
  for (let i = 0; i < 6; i++) ctx.fillRect(x0 + i * 5, y0 + FH - 3 - (i + 1) * 4.5, 5, 3);
  ctx.strokeStyle = '#4b5058'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y0 + FH - 6); ctx.lineTo(x0 + w, y0 - 3); ctx.stroke();
  ctx.fillStyle = '#5d636d'; ctx.fillRect(x0, y0 + FH - 3, w, 3);
}
function drawShaft(s, frac, z, fBot, fTop) {
  const x0 = s.x * CW, w = 3 * CW, express = s.type === 'express';
  const yT = -(s.top + 1) * FH, hgt = (s.top - s.bot + 1) * FH;
  ctx.fillStyle = express ? '#1f2a3d' : '#2b2f38'; ctx.fillRect(x0, yT, w, hgt);
  ctx.fillStyle = express ? '#3b78b8' : '#474d59'; ctx.fillRect(x0 + 3, yT, 1, hgt); ctx.fillRect(x0 + w - 4, yT, 1, hgt);
  for (let f = Math.max(s.bot, fBot); f <= Math.min(s.top, fTop); f++) {
    const y = -(f + 1) * FH;
    ctx.fillStyle = '#5d636d'; ctx.fillRect(x0, y + FH - 3, w, 3);
    if (serves(s, f)) { ctx.fillStyle = express ? '#5ec4ff' : '#9aa3b3'; ctx.fillRect(x0 - 2, y + 6, 2, FH - 9); ctx.fillRect(x0 + w, y + 6, 2, FH - 9); }
    // queue
    const q = s.q[f];
    if (q) {
      const list = q.u.concat(q.d);
      const n = Math.min(list.length, 14);
      for (let i = 0; i < n; i++) drawPerson(x0 - 5 - i * 5, -f * FH - 3, list[i], G.tick - list[i].qT, z);
      if (list.length > 14 && z > 0.8) { ctx.fillStyle = '#ff6b6b'; ctx.font = '700 8px sans-serif'; ctx.textAlign = 'right'; ctx.fillText('+' + (list.length - 14), x0 - 76, -f * FH - 10); }
    }
  }
  for (const c of s.cars) {
    const pos = c.prev + (c.pos - c.prev) * frac;
    if (pos < fBot - 1 || pos > fTop + 1) continue;
    const y = -(pos + 1) * FH + 3;
    ctx.fillStyle = express ? '#5ec4ff' : '#f2c14e'; ctx.fillRect(x0 + 4, y, w - 8, FH - 8);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x0 + w / 2 - 0.5, y, 1, FH - 8);
    const n = Math.min(c.pass.length, 12);
    ctx.fillStyle = '#2b2f38';
    for (let i = 0; i < n; i++) ctx.fillRect(x0 + 6 + (i % 6) * 3.2, y + FH - 14 - Math.floor(i / 6) * 6, 2, 5);
  }
}
const PCOL = { worker: '#28406a', resident: '#8a4f24', guest: '#6b3fa0', visitor: '#1f7a55' };
function drawPerson(x, y, p, waited, z) {
  let col = PCOL[p.kind];
  if (waited > 120) col = '#e0202a'; else if (waited > 60) col = '#ff7aa8';
  ctx.fillStyle = col;
  if (z < 0.6) { ctx.fillRect(x - 1, y - 8, 3, 8); return; }
  ctx.fillRect(x - 1.5, y - 7, 3, 7);
  ctx.beginPath(); ctx.arc(x, y - 9.5, 2.2, 0, 7); ctx.fill();
}

// ---------- main loop ----------
let last = performance.now(), hudT = 0;
function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000); last = now;
  acc += dt * SPEEDS[speed];
  let n = 0;
  while (acc >= 1 && n < 60) { step(); acc -= 1; n++; }
  if (n >= 60) acc = 0;
  render(speed ? clamp(acc, 0, 1) : 1);
  hudT -= dt;
  if (hudT <= 0) { updateHud(); if (!$('panel').classList.contains('hidden')) { if (selPerson) showPerson(); else if (selected) showPanel(); } hudT = 0.25; }
  requestAnimationFrame(frame);
}

for (const b of document.querySelectorAll('#speeds button')) b.onclick = () => { speed = +b.dataset.speed; updateHud(); };
$('bView').onclick = () => { viewEval = !viewEval; toast(viewEval ? 'Rating view: blue is happy, yellow okay, red unhappy' : 'Rating view off'); };
$('bGoals').onclick = showGoals;
$('bAuto').onclick = toggleAuto;
$('bHelp').onclick = showHelp;
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
window.addEventListener('pagehide', save);

resize();
const fresh = !load();
if (fresh) { newGame(); save(); }
centerCam();
buildToolbar(); updateHint(); updateHud();
if (fresh) showHelp();
requestAnimationFrame(frame);
window.__sky = { get G() { return G; }, step, people: () => people, active: () => active, placeUnit, placeShaft, placeRange, placeStairs, route, save, load };

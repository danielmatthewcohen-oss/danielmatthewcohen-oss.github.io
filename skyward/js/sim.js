'use strict';
/* Skyward — an original tower tycoon.
   Simulation only: no drawing and no page access, so it also runs in Node for tests.
   One tick = 10 game seconds. The interface plugs into HOOK. */

const HOOK = { toast() {}, money() {}, stars() {}, win() {}, built() {}, removed() {}, sound() {}, speed() {}, changed() {}, pilotDay() {} };
const toast = (text, kind) => {
  if (G && G.log && kind !== 'bad') { G.log.unshift({ d: Math.floor(G.tick / TPD) + 1, text }); G.log.length = Math.min(G.log.length, 60); }
  HOOK.toast(text, kind);
};

// ---------- constants ----------
const COLS = 120, MINF = -5, MAXF = 75, NF = MAXF - MINF + 1;
const TPH = 360, TPD = TPH * 24;
const DAYN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SAVE_KEYS = ['skyward-save-v1', 'skyward-save-v1-2', 'skyward-save-v1-3']; // one per tower
let slot = 0;
const SPEEDS = [0, 8, 45, 180, 720]; // ticks per real second
const WALK_STEP = 0.8; // cells per tick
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
const countCat = c => catObjs(c).length;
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
// [label, have, need, tool that helps]
const STAR_REQS = {
  2: [['Population', g => g.pop, 250, 'office']],
  3: [['Population', g => g.pop, 1000, 'office'], ['Hotel room', () => countCat('hotel'), 1, 'hotel'], ['Boutique', () => count('shop'), 1, 'shop'], ['Café', () => count('cafe'), 1, 'cafe']],
  4: [['Population', g => g.pop, 2200, 'office'], ['Cinema', () => count('cinema'), 1, 'cinema'], ['Parking garages', () => count('parking'), 2, 'parking']],
  5: [['Population', g => g.pop, 3500, 'hq'], ['Sky Garden', () => count('garden'), 1, 'garden'], ['Express elevator', () => count('express'), 1, 'express']],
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
const hash = n => { n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); n ^= n >>> 16; return (n >>> 0) / 4294967296; };
const vary = l => { const n = l * (0.6 + 0.8 * Math.random()); return Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); };

// ---------- state ----------
let G;              // saved game state
let people = [];    // runtime
let active = new Set();
let heap = [];
let routeCache = new Map();
let speed = 1;
let rev = 0;        // goes up whenever anything visible about the rooms changes
let srev = 0;       // goes up only when something is built or removed
let quiet = false;  // practice towers don't save or talk
let ix = null;      // cached lists by type, rebuilt after a change
let rec = null, undoStack = [];

function newGame() {
  G = { v: 1, defTier: {}, money: 2000000, tick: 7 * TPH, stars: 1, nextId: 1, won: false, pop: 0,
    objs: {}, grid: [], ledger: { inc: 0, exp: 0, days: [] }, log: [], hist: [] };
  for (let i = 0; i < NF; i++) G.grid.push(new Int32Array(COLS));
  people = []; active = new Set(); heap = []; undoStack = []; invalidate();
  // a free starter lobby
  const L = addObj({ type: 'lobby', f: 0, x: 50, w: 20 });
  for (let i = 0; i < L.w; i++) setCell(0, L.x + i, L.id);
  invalidate();
}

const cell = (f, x) => (f < MINF || f > MAXF || x < 0 || x >= COLS) ? null : G.grid[f - MINF][x];
const setCell = (f, x, v) => { if (rec) rec.cells.push([f, x, G.grid[f - MINF][x]]); G.grid[f - MINF][x] = v; };
const isLobby = c => c > 0 && G.objs[c] && G.objs[c].type === 'lobby';
const freeForShaft = c => c === 0 || c === -1 || isLobby(c);
function lobbyAt(f, x) { for (const o of objsOf('lobby')) if (o.f === f && x >= o.x && x < o.x + o.w) return o.id; return -1; }
const supported = (f, x) => f === 0 || (f > 0 ? cell(f - 1, x) !== 0 : cell(f + 1, x) !== 0);
function addObj(o) { o.id = G.nextId++; G.objs[o.id] = o; initObj(o); ix = null; if (rec) rec.ids.push(o.id); HOOK.built(o); return o; }
function initObj(o) {
  if (TYPES[o.type]) {
    if (o.ev == null) o.ev = 70;
    if (o.tier == null) o.tier = 0;
    o.strikes = o.strikes || 0; o.who = []; o.people = []; o.occ = !!o.occ;
    if (!o.biz && BIZ[catOf(o.type)] && (o.occ || !TYPES[o.type].cat)) o.biz = bizName(o);
  }
  if (SHAFTS[o.type]) {
    const n = o.cars && o.cars.length != null ? o.cars.length : (o.cars || 1);
    o.cars = []; o.q = {}; o.nq = 0; o.cl = null;
    for (let i = 0; i < n; i++) o.cars.push(newCar(o));
  }
}
const newCar = s => ({ pos: clamp(0, s.bot, s.top), prev: clamp(0, s.bot, s.top), dir: 0, pass: [], dwell: 0, target: null });
const NONE = [];
function index() {
  ix = { all: Object.values(G.objs), type: {}, cat: {}, shafts: [] };
  for (const o of ix.all) {
    (ix.type[o.type] || (ix.type[o.type] = [])).push(o);
    const c = catOf(o.type); (ix.cat[c] || (ix.cat[c] = [])).push(o);
    if (SHAFTS[o.type]) ix.shafts.push(o);
  }
  return ix;
}
const allObjs = () => (ix || index()).all;
const objsOf = t => (ix || index()).type[t] || NONE;
const catObjs = c => (ix || index()).cat[c] || NONE;
const count = t => objsOf(t).length;
const shafts = () => (ix || index()).shafts;
function serves(s, f) {
  if (f < s.bot || f > s.top) return false;
  if (s.type === 'elev') return true;
  return f === s.bot || f === s.top || f === 0 || f % 10 === 0;
}

// ---------- money ----------
function spend(n) { G.money -= n; G.ledger.exp += n; }
function earn(n, u, show) {
  G.money += n; G.ledger.inc += n; if (u) u.earned = (u.earned || 0) + n;
  if (show && u) HOOK.money(u, n);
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

// ---------- names ----------
const BIZ = {
  office: { a: ['Bright', 'North', 'Copper', 'Blue Heron', 'Paper Kite', 'Slate', 'Juniper', 'Tidewater', 'Third Rail', 'Open Field', 'Quiet Fox', 'Lantern', 'Granite', 'Hazel', 'Sundial', 'Westerly', 'Kestrel', 'Marigold', 'Longview', 'Cobalt', 'Fernhill', 'Harbor', 'Signal', 'Tandem', 'Oak & Iron', 'Lowercase', 'Parallel', 'Driftwood', 'Meridian Park', 'Silver Birch'], b: ['Labs', 'Studio', 'Partners', 'Analytics', 'Legal', 'Capital', 'Robotics', 'Architects', 'Media', 'Health', 'Energy', 'Logistics', 'Design', 'Software', 'Research', 'Insurance', 'Biotech', 'Consulting', 'Travel', 'Foods'] },
  cafe: { a: ['Second Pour', 'The Early Bird', 'Saffron & Rye', 'Tin Kettle', 'Plum Street', 'Little Harbor', 'Morning Table', 'The Copper Spoon', 'Fig & Barley', 'Corner Window', 'Salt Bakery', 'Green Apron'], b: ['Café', 'Kitchen', 'Coffee', 'Eatery'] },
  shop: { a: ['Loom & Thread', 'Field Notes Goods', 'Velvet Room', 'Ottoline', 'Pine & Co.', 'Marlowe Lane', 'Sable', 'The Hat Box', 'Lark', 'Indigo Row', 'Weekend Supply', 'Maison Petal', 'Bluebird Books', 'Form & Vessel'], b: [''] },
  cinema: { a: ['The Aurora', 'Lumen', 'The Starling', 'Paradise Row', 'The Velvet'], b: ['Cinema', 'Picture House'] },
};
function bizName(o) {
  const B = BIZ[catOf(o.type)]; if (!B) return '';
  const h = hash(o.id * 7 + 3 + (o.nth || 0) * 131);
  const a = B.a[Math.floor(h * B.a.length)], b = B.b[Math.floor(hash(o.id * 13 + 5 + (o.nth || 0) * 17) * B.b.length)];
  return (a + ' ' + b).trim();
}

// ---------- people ----------
const FIRST = ["Ava", "Liam", "Noah", "Mia", "Zoe", "Omar", "Priya", "Mateo", "Sofia", "Kenji", "Amara", "Lucas", "Nora", "Diego", "Hana", "Theo", "Leila", "Malik", "Ines", "Jonah", "Chloe", "Ravi", "Ezra", "Yuki", "Camila", "Felix", "Aisha", "Hugo", "Freya", "Arjun", "Lena", "Tariq", "Maya", "Oscar", "Nadia", "Kai", "Elena", "Samir", "Iris", "Jamal", "Clara", "Wei", "Rosa", "Dmitri", "Grace", "Tomas", "Anika", "Jasper", "Lucia", "Kofi", "Ruth", "Andre", "Mei", "Elias", "Zara", "Pablo", "Ingrid", "Musa", "Talia", "Rohan", "Esme", "Bilal", "June", "Marco", "Asha", "Leo", "Celine", "Idris", "Nina", "Ben", "Farah", "Hiro", "Olive", "Sami", "Vera", "Emeka", "Lila", "Ivan", "Dara", "Nico", "Selin", "Abe", "Kira", "Jude", "Paloma", "Rafi", "Tess", "Ade", "Willa", "Cyrus", "Mira", "Gus", "Noor", "Quinn", "Sage", "Rhea"];
const LAST = ["Okafor", "Nguyen", "Patel", "Garcia", "Kim", "Rossi", "Silva", "Haddad", "Cohen", "Mensah", "Larsen", "Tanaka", "Novak", "Rivera", "Shah", "Moreau", "Fischer", "Osei", "Lopez", "Ivanova", "Kowalski", "Chen", "Adeyemi", "Bianchi", "Sato", "Dubois", "Mendes", "Khan", "Murphy", "Weber", "Park", "Costa", "Ali", "Jensen", "Romero", "Fujita", "Hughes", "Abara", "Varga", "Lindqvist", "Torres", "Bose", "Duarte", "Nakamura", "Petrov", "Quinn", "Sokolov", "Amari", "Reyes", "Hart", "Brennan", "Castillo", "Yilmaz", "Forde", "Mbeki", "Santos", "Engel", "Ito", "Rahman", "Walsh", "Delgado", "Horvat", "Banerjee", "Kaya", "Ortiz", "Bell", "Vasquez", "Lund", "Asante", "Moretti", "Choi", "Ferreira", "Novotny", "Gupta", "Sow", "Becker", "Ramos", "Akhtar", "Wright", "Lam", "Ochoa", "Barros", "Keller", "Iyer", "Dahl", "Pereira", "Hale", "Morales", "Suzuki", "Kariuki", "Stone", "Haas", "Zhou", "Celik", "Grant", "Owusu", "Leblanc", "Mora", "Abbott", "Sun"];
const newName = () => pick(FIRST) + ' ' + pick(LAST);
function roomNames(u, n) { if (!u.names || u.names.length !== n) { u.names = []; for (let i = 0; i < n; i++) u.names.push(newName()); } return u.names; }
function makePerson(kind, home, name) { const p = { kind, home, name: name || newName(), st: OUT, at: 0, f: 0, x: 0, dead: false }; people.push(p); return p; }
// everyone inside a room takes the lowest free seat, so the drawing can put them somewhere sensible
function takeSeat(p, u) { const used = new Set(u.who.map(q => q.seat)); let i = 0; while (used.has(i)) i++; p.seat = i; u.who.push(p); }
function setIn(p, id) { leaveSpot(p); const u = G.objs[id]; p.st = IN; p.at = id; p.f = u.f; p.x = u.x + u.w / 2; takeSeat(p, u); }
function setOut(p) { leaveSpot(p); p.st = OUT; p.at = 0; }
function leaveSpot(p) { if (p.st === IN && p.at) { const u = G.objs[p.at]; if (u) { const i = u.who.indexOf(p); if (i >= 0) u.who.splice(i, 1); } } p.at = 0; }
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
    p.f = e.f; p.x = p.ox = e.x; p.fresh = true;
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
    (leg.to > p.f ? q.u : q.d).push(p); t.nq++; t.cl = null;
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
    p.st = IN; p.at = u.id; takeSeat(p, u);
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
      s.nq = 0; s.cl = null; for (const k in s.q) s.nq += s.q[k].u.length + s.q[k].d.length;
      for (const c of s.cars) c.pass = c.pass.filter(x => x !== p); }
  }
  leaveSpot(p);
}

// ---------- elevators ----------
function queueAt(s, f) { const q = s.q[f]; return q && (q.u.length || q.d.length) ? q : null; }
function calls(s) { // floors with people waiting, lowest first; worked out again only after a queue changes
  if (!s.cl) { s.cl = []; for (let f = s.bot; f <= s.top; f++) if (queueAt(s, f)) s.cl.push(f); }
  return s.cl;
}
function callsAhead(s, f, dir) { const l = calls(s), n = l.length; return n > 0 && (dir > 0 ? l[n - 1] > f : l[0] < f); }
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
  if (!s.nq && !c.pass.length) { c.dir = 0; c.target = null; return; }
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
        const p = list.shift(); s.nq--; s.cl = null; p.waitT += G.tick - p.qT; p.st = RIDE; c.pass.push(p); did = true;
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
    const L = calls(s);
    for (const g of L) {
      if (!serves(s, g)) continue;
      if (s.cars.some(o => o !== c && (o.target === g || o.pos === g))) continue;
      const d = Math.abs(g - f); if (d < bd) { bd = d; best = g; }
    }
    if (best === null) {
      for (const g of L) { const d = Math.abs(g - f); if (d < bd) { bd = d; best = g; } }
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
  for (const s of shafts()) if (s.nq) for (const k in s.q) {
    const q = s.q[k];
    for (const list of [q.u, q.d]) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        if (G.tick - p.qT > 240) { list.splice(i, 1); s.nq--; s.cl = null; p.waitT += G.tick - p.qT; failTrip(p); }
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
  let hs = 0, hn = 0; for (const o of allObjs()) if (o.occ && o.ev != null) { hs += rating(o); hn++; }
  G.hist.push([d, Math.round(G.money), G.pop, G.ledger.inc, G.ledger.exp, hn ? Math.round(hs / hn) : 0]);
  if (G.hist.length > 240) G.hist.splice(0, G.hist.length - 240);
  G.ledger.inc = 0; G.ledger.exp = 0;
  // upkeep
  let up = 0;
  for (const o of allObjs()) {
    if (SHAFTS[o.type]) up += SHAFTS[o.type].upkeep * o.cars.length;
    else if (TYPES[o.type] && TYPES[o.type].upkeep) up += TYPES[o.type].upkeep;
  }
  if (up) spend(up);
  // weekly rent
  if (wd === 0) {
    let rent = 0;
    for (const o of allObjs()) if (isCat(o, 'office') && o.occ) { const r = priceOf(o); rent += r; o.earned = (o.earned || 0) + r; }
    if (rent) { G.money += rent; G.ledger.inc += rent; toast('Weekly office rent collected: ' + fmt(rent)); }
  }
  // tenant reviews
  for (const o of allObjs()) {
    if ((!isCat(o, 'office') && !isCat(o, 'condo')) || !o.occ) continue;
    const score = rating(o);
    if (score < 35) { o.strikes++; if (o.strikes >= 3) vacate(o, 'the commute got to be too much'); }
    else o.strikes = 0;
  }
  if (G.auto) { apPrices(); HOOK.pilotDay(d); }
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
  u.people = []; u.names = null; u.occ = false; u.strikes = 0; u.ev = 70; u.paid = false; u.soldFor = 0; rev++;
  toast(`${isCat(u, 'office') && u.biz ? u.biz : TYPES[u.type].name + ' owners'} on ${flName(u.f)} moved out: ${why}.`, 'warn');
  u.biz = '';
}
function moveIn(u) {
  const T = TYPES[u.type]; u.occ = true; u.ev = 72; u.strikes = 0; rev++;
  if (isCat(u, 'office')) { u.nth = (u.nth || 0) + 1; u.biz = bizName(u); }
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
    for (const u of allObjs()) {
      if ((!isCat(u, 'office') && !isCat(u, 'condo')) || u.occ) continue;
      if (!accessible(u)) { u.noAccess = G.tick; continue; }
      const pr = (isCat(u, 'office') ? 0.12 : 0.08) * sf * (rating(u) / 70) * DEMAND[u.tier] * (TYPES[u.type].demand || 1);
      if (Math.random() < pr) moveIn(u);
    }
  }
  // hotel bookings
  if (h === 16) {
    const cafes = objsOf('cafe');
    for (const u of catObjs('hotel')) {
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
  for (const u of allObjs()) if (u.occ && TYPES[u.type] && TYPES[u.type].cap) n += TYPES[u.type].cap;
  G.pop = n;
}
function checkStars() {
  const next = G.stars + 1; if (!STAR_REQS[next]) return;
  if (STAR_REQS[next].every(r => r[1](G) >= r[2])) {
    G.stars = next;
    const un = Object.entries(TYPES).filter(([, t]) => t.star === next).map(([, t]) => t.name)
      .concat(Object.values(SHAFTS).filter(t => t.star === next).map(t => t.name));
    toast(`★ Skyward is now a ${next}-star tower!` + (un.length ? ' Unlocked: ' + un.join(', ') : ''), 'big');
    HOOK.stars(next);
    if (next === 5 && !G.won) { G.won = true; HOOK.win(); }
  }
}

// ---------- tick ----------
function fastForward(n) { // exactly the same rules as step(), jumping over the stretches when nobody is moving
  const end = G.tick + n;
  while (G.tick < end) {
    if (!active.size) { const t = Math.min(end, (Math.floor(G.tick / TPH) + 1) * TPH, heap.length ? heap[0].t : Infinity); if (t - 1 > G.tick) { for (const s of shafts()) for (const c of s.cars) { c.dwell = 0; c.prev = c.pos; c.dir = 0; c.target = null; } G.tick = t - 1; } }
    step();
  }
}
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
    p.ox = p.x;
    if (p.st === WALK) {
      const d = p.tx - p.x;
      if (Math.abs(d) <= WALK_STEP) { p.x = p.tx; if (p.li >= p.legs.length) { if (Math.abs(p.x - p.fx) <= 0.8) arrive(p); } else advance(p); }
      else p.x += Math.sign(d) * WALK_STEP;
    } else if (p.st === STAIRS) {
      if (--p.timer <= 0) { const leg = p.legs[p.li]; p.f = leg.to; p.li++; p.atT = false; advance(p); }
    }
  }
  for (const s of shafts()) for (const c of s.cars) carTick(s, c);
  if (G.tick % 30 === 0) giveUpSweep();
}

// ---------- building ----------
function invalidate() { routeCache.clear(); ix = null; rev++; srev++; HOOK.changed(); }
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
  const r = checkUnit(type, f, x); if (!r.ok) { toast(r.why, 'bad'); return null; }
  spend(r.cost);
  const u = addObj({ type, f, x, w: TYPES[type].w, tier: defTier(type) });
  for (let i = 0; i < u.w; i++) setCell(f, x + i, u.id);
  invalidate(); updatePop(); checkStars();
  return u;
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
  const r = checkRange(kind, f, x1, x2); if (!r.ok) { toast(r.why, 'bad'); return null; }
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
  const r = checkShaft(type, x, f1, f2); if (!r.ok) { toast(r.why, 'bad'); return null; }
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
  const r = checkStairs(f, x); if (!r.ok) { toast(r.why, 'bad'); return null; }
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
    o.q = {}; o.nq = 0; o.cars = [];
    delete G.objs[id]; ix = null;
    for (let f = o.bot; f <= o.top; f++) for (let i = 0; i < 3; i++) setCell(f, o.x + i, lobbyAt(f, o.x + i));
    for (const p of stuck) { p.st = WALK; failTrip(p); }
  } else for (let i = 0; i < o.w; i++) if (cell(o.f, o.x + i) === id) setCell(o.f, o.x + i, -1);
  delete G.objs[id];
  HOOK.removed(o);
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
  if (dir > 0) s.top = f; else { s.bot = f; s.f = f; } s.cl = null;
  invalidate();
}


// ---------- drag to fill, and undo ----------
// Rooms repeat sideways and upward from where the drag starts.
function planFill(type, fA, xA, fB, xB) {
  const T = TYPES[type], w = T.w, dirX = xB < xA ? -1 : 1;
  const nx = 1 + Math.floor(Math.abs(xB - xA) / w);
  const fs = []; for (let f = Math.min(fA, fB); f <= Math.max(fA, fB); f++) fs.push(f);
  fs.sort((p, q) => Math.abs(p) - Math.abs(q));
  const planned = new Set(), list = []; let cost = 0, okN = 0, why = '';
  for (const f of fs) for (let i = 0; i < nx; i++) {
    const x = xA + dirX * i * w;
    let r = checkUnit(type, f, x), c = r.cost || 0;
    if (!r.ok && (r.why === 'Needs floor below' || r.why === 'Dig from the top down')) { // maybe held up by an earlier room in this drag
      let good = true, slabs = 0;
      for (let k = 0; k < w; k++) { const v = cell(f, x + k), below = f > 0 ? f - 1 : f + 1;
        if (v === -1) continue; if (v !== 0) { good = false; break; }
        if (!supported(f, x + k) && !planned.has(below * 1000 + x + k)) { good = false; break; } slabs++; }
      if (good) r = { ok: true, cost: c = T.cost + slabs * SLAB_COST };
    }
    if (r.ok && cost + c > G.money) r = { ok: false, why: 'Not enough money' };
    if (r.ok) { cost += c; okN++; for (let k = 0; k < w; k++) planned.add(f * 1000 + x + k); } else why = why || r.why;
    list.push({ f, x, ok: r.ok });
  }
  return { ok: okN > 0, n: okN, cost, list, why };
}
function placeFill(type, plan) { const put = plan.list.filter(c => c.ok && checkUnit(type, c.f, c.x).ok && placeUnit(type, c.f, c.x)); for (const c of put) joinUp(c.f, c.x, TYPES[type].w); }
// close a small gap between something new and its neighbours, so nobody has to walk on air
function joinUp(f, x, w) {
  for (const [from, dir] of [[x - 1, -1], [x + w, 1]]) {
    const gap = []; let k = from; while (gap.length < 14 && cell(f, k) === 0 && supported(f, k)) { gap.push(k); k += dir; }
    if (!gap.length || !cell(f, k) || gap.length * SLAB_COST > G.money) continue;
    spend(gap.length * SLAB_COST); for (const g of gap) setCell(f, g, -1); invalidate();
  }
}
// run a build and remember how to take it back
function recorded(fn) {
  rec = { ids: [], cells: [], money: G.money };
  try { fn(); } finally {
    const r = rec; rec = null; r.cost = r.money - G.money;
    if (r.ids.length || r.cells.length) { undoStack.push(r); if (undoStack.length > 40) undoStack.shift(); }
  }
}
function undoLast() {
  const r = undoStack[undoStack.length - 1]; if (!r) { toast('Nothing to undo', 'bad'); return false; }
  if (r.ids.some(id => !G.objs[id])) { undoStack.pop(); return undoLast(); }
  if (r.ids.some(id => G.objs[id].occ && TYPES[G.objs[id].type])) { undoStack.pop(); toast('Too late to undo: someone has already moved in', 'bad'); return false; }
  const mine = new Set(r.cells.map(([f, x]) => f * 1000 + x));
  for (const [f, x, old] of r.cells) if (old === 0) { const dep = f >= 0 ? f + 1 : f - 1; if (cell(dep, x) && !mine.has(dep * 1000 + x)) { toast('Something is built on top of that now', 'bad'); return false; } }
  undoStack.pop();
  for (const id of r.ids) demolish(id);
  for (let i = r.cells.length - 1; i >= 0; i--) { const [f, x, old] = r.cells[i]; setCell(f, x, old > 0 && !G.objs[old] ? -1 : old); }
  G.money += r.cost; G.ledger.exp -= r.cost;
  invalidate(); updatePop();
  return true;
}

// ---------- autopilot ----------
// Builds on a fixed plan. The main tower fills the middle of the lot; once it is
// tall enough, a west and an east tower rise beside it to lower, uneven heights.
// Each block has an elevator core: local elevators (loc) split into 30-floor
// zones, and an express (ex) that feeds the sky lobbies on floors 30 and 60.
// It may take over a tower somebody else started, so it works from the lowest unfinished
// floor up, fits rooms around what is there, and uses any elevator that can do the job.
const BLOCKS = [
  { name: 'main tower', L: 36, R: 83, wings: [[36, 54], [64, 83]], ex: 55, loc: [58, 61], ratio: 1 },
  { name: 'west tower', L: 8, R: 35, wings: [[8, 21], [28, 35]], ex: 25, loc: [22], ratio: 0.55 },
  { name: 'east tower', L: 84, R: 111, wings: [[84, 91], [98, 111]], ex: 92, loc: [95], ratio: 0.36 },
];
// What autopilot is free to choose. pilot.js holds the named strategies and improves these numbers with experience.
const PLAN0 = {
  c1: .3, c2: .3, c3: .3, c4: .25,        // share of homes to aim for at 1, 2, 3 and 4+ stars (offices take what is left)
  h2: .2, h3: .2, h4: .2,                 // share of hotel rooms from 2 stars on
  fancy: .55,                             // how often to pick the biggest room that fits
  po: 0, pc: 0, ph: 0, pf: 0,             // opening price for offices, homes, hotels and places: 0 high, 1 medium, 2 low
  pat: 2, up: 88,                         // days empty before a price cut; rating that earns a rise
  slack: .2, res: 250, pace: 1,           // stop growing when this share is empty; cash kept back ($k); floors an hour
  wait: 45, ride: 6,                      // longest wait (ticks) and queue per car before adding a car
  side: 14, west: .55, east: .36,         // main tower height that starts the side towers, and how tall they follow
};
const plan = () => (G.pilot && G.pilot.g) || PLAN0;
const zoneBot = f => f < 30 ? 0 : Math.floor(f / 30) * 30;
const tops = new Map(); let topsRev = -1;
function blockTop(B) { if (topsRev !== srev) { tops.clear(); topsRev = srev; } let t = tops.get(B); if (t == null) tops.set(B, t = findTop(B)); return t; }
function findTop(B) { for (let f = MAXF; f >= 0; f--) for (let x = B.L; x <= B.R; x++) if (cell(f, x)) return f; return -1; }
const towerTop = () => Math.max(0, blockTop(BLOCKS[0]));
const spare = () => G.money - plan().res * 1000;
function apLog(msg) { toast('Autopilot: ' + msg.charAt(0).toLowerCase() + msg.slice(1), 'auto'); }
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
    const t = Math.random() < plan().fancy ? fits[0] : pick(fits);
    out.push([t, x]); x += TYPES[t].w;
  }
}
const gardenSpot = () => { // a wide, empty, high floor kept free for the Sky Garden
  const [ra] = BLOCKS[0].wings[1];
  for (let f = 50; f <= MAXF; f++) { let ok = true; for (let i = 0; i < 20; i++) if (cell(f, ra + i) !== -1) { ok = false; break; } if (ok) return f; }
  return 0;
};
const ROOM_NAMES = { office: 'offices', condo: 'homes', hotel: 'hotel rooms' };
function market() { // how much of each kind there is, and how much of it stands empty
  const m = { all: 0, office: 0, condo: 0, hotel: 0, no: 0, nc: 0, vo: 0, vc: 0 };
  for (const u of allObjs()) { const c = TYPES[u.type] && TYPES[u.type].cat; if (!c) continue; m[c] += u.w; m.all += u.w; if (c === 'office') { m.no++; if (!u.occ) m.vo++; } else if (c === 'condo') { m.nc++; if (!u.occ) m.vc++; } }
  return m;
}
function nextKind(m = market()) { // the kind furthest below its share, leaving out kinds nobody is taking up
  const p = plan(), st = Math.min(4, G.stars), c = p['c' + st], h = st > 1 ? p['h' + st] : 0, all = m.all + 1;
  if (st >= 2 && !m.hotel) return 'hotel'; // 3 stars asks for one
  const gap = { office: Math.max(.04, 1 - c - h) - m.office / all, condo: c - m.condo / all, hotel: h - m.hotel / all };
  if (m.no >= 6 && m.vo / m.no >= p.slack) gap.office = -9; if (m.nc >= 4 && m.vc / m.nc >= p.slack) gap.condo = -9; if (st < 2) gap.hotel = -9;
  const k = Object.keys(gap).sort((a, b) => gap[b] - gap[a])[0]; return gap[k] < -1 ? null : k;
}
const floorKind = () => nextKind() || 'office';
function floorPlan(B, f) { // for a floor that is completely open
  const out = [], [[la, lb], [ra, rb]] = B.wings, main = B === BLOCKS[0];
  if (main && f === 1) { out.push(['cafe', la]); fillWing(la + 12, lb, 'office', f, out); if (G.stars >= 2) for (let i = 0; i < 3; i++) out.push(['shop', ra + i * 6]); return { out, kind: 'shops and a café' }; }
  let kind = floorKind(B, f), right = kind, label = ROOM_NAMES[kind];
  if (!main && f === 1) { out.push(['cafe', B === BLOCKS[1] ? la : ra]); fillWing(B === BLOCKS[1] ? ra : la, B === BLOCKS[1] ? rb : lb, 'office', f, out); return { out, kind: 'a café and offices' }; }
  if (main && f >= 52 && !count('garden') && !gardenSpot()) { right = null; label += ', with a wing kept free for a Sky Garden'; }
  else if (main && G.stars >= 3 && !count('cinema')) { if (kind === 'condo') { kind = 'office'; label = ROOM_NAMES.office; } out.push(['cinema', ra]); right = null; label += ' and a cinema'; }
  fillWing(la, lb, kind, f, out);
  if (right) fillWing(ra, rb, right, f, out);
  return { out, kind: label };
}
function patchPlan(B, f, runs) { // for a floor that already has something on it
  const out = [], kind = floorKind(B, f), main = B === BLOCKS[0], ra = B.wings[1][0]; let cafe = !count('cafe'), cinema = main && G.stars >= 3 && !count('cinema'), shops = needShop(f) || (main && f === 1 && G.stars >= 2) ? 3 - count('shop') : 0;
  for (let [a, b] of runs) {
    if (main && f >= 52 && a === ra && b - a >= 19 && !count('garden') && !gardenSpot()) continue; // room for a Sky Garden
    if (cafe && b - a >= 11) { out.push(['cafe', a]); a += 12; cafe = false; }
    if (cinema && b - a >= 15) { out.push(['cinema', a]); a += 16; cinema = false; }
    while (shops > 0 && b - a >= 5) { out.push(['shop', a]); a += 6; shops--; }
    fillWing(a, b, kind, f, out);
  }
  return { out, kind: ROOM_NAMES[kind] };
}
const needShop = f => f > 1 && G.stars >= 2 && !count('shop') && !usable(BLOCKS[0], 1, []).length;

const colFree = (x, a, b) => { for (let f = a; f <= b; f++) for (let i = 0; i < 3; i++) if (!freeForShaft(cell(f, x + i))) return false; return true; };
const near = (B, s) => s.x >= B.L - 3 && s.x <= B.R + 1;
const canReach = (s, f) => s.top >= f || (f - s.bot < SHAFTS[s.type].span && colFree(s.x, s.top + 1, f));
function siteFor(B, type, bot, top, avoid = -9) { // a free column for a new elevator, close to the middle of the block
  const xs = []; for (let x = Math.max(0, B.L - 3); x <= Math.min(COLS - 3, B.R + 1); x++) xs.push(x); xs.sort((p, q) => Math.abs(p - B.loc[0]) - Math.abs(q - B.loc[0]));
  const x = [...(type === 'express' ? [B.ex, ...B.loc.slice(1)] : B.loc), ...xs].find(x => Math.abs(x - avoid) > 2 && colFree(x, bot, top) && (bot <= 0 || (cell(bot - 1, x) && cell(bot - 1, x + 1) && cell(bot - 1, x + 2)))); return x == null ? -1 : x;
}
function reachPlan(B, f) { // what it takes for elevators to serve floor f, or null when nothing can
  const zb = zoneBot(f), jobs = [], top = blockTop(B), all = shafts(); let cost = 0; if (zb > 0 && G.stars < 2) return null;
  const need = (type, bot) => {
    const S = SHAFTS[type], hi = Math.max(f, Math.min(top, bot + S.span - 1)), pref = type === 'express' ? B.ex : B.loc[0];
    const s = all.filter(q => q.type === type && near(B, q) && q.bot <= bot && q.top >= bot && canReach(q, f)).sort((p, q) => canReach(q, hi) - canReach(p, hi) || (q.x === pref) - (p.x === pref) || q.top - p.top)[0];
    if (s) { for (const q of all) if (q === s || (type === 'elev' && q.type === type && near(B, q) && q.bot === s.bot && q.top >= s.top && canReach(q, f))) { cost += S.perFloor * Math.max(0, f - q.top); jobs.push({ s: q, x: q.x }); } return true; }
    const av = jobs.length ? jobs[0].x : -9; let x = siteFor(B, type, bot, hi, av); if (x < 0) x = siteFor(B, type, bot, f, av); if (x < 0) return false;
    cost += S.base + S.perFloor * (f - bot + 1); jobs.push({ type, bot, x }); return true;
  };
  if ((zb > 0 && !need('express', 0)) || (f > zb && !need('elev', zb))) return null;
  return { jobs, cost, cols: jobs.map(j => j.x) };
}
function ensureShafts(rt, f) {
  for (const { s, type, bot, x } of rt.jobs) { if (!s) { placeShaft(type, x, bot, f); continue; } while (s.top < f) { const t = s.top; extendShaft(s, 1); if (s.top === t) break; } }
}
function openRuns(B, f, cols) { // stretches of the wings with nothing on them
  const out = [];
  for (const [a, b] of B.wings) for (let x = a, s = -1; x <= b + 1; x++) {
    const c = x <= b ? cell(f, x) : null, ok = c !== null && (c === -1 || (c === 0 && supported(f, x))) && !cols.some(k => x >= k && x < k + 3);
    if (ok && s < 0) s = x; if (!ok && s >= 0) { out.push([s, x - 1]); s = -1; }
  }
  return out;
}
function usable(B, f, cols) { // the ones worth filling now
  let r = openRuns(B, f, cols); const ra = B.wings[1][0];
  if (B === BLOCKS[0] && ((f === 1 && G.stars < 2) || (f >= 50 && !count('garden') && gardenSpot() === f))) r = r.filter(q => q[0] < ra); // kept for boutiques, or for the Sky Garden
  return r.filter(([a, b]) => b - a >= 5);
}
function openFloor(B) { // the lowest floor that still needs work
  const top = blockTop(B); if (top < 0) return null;
  for (let f = 1; f <= Math.min(MAXF, top + 1); f++) {
    let bare = false; if (f <= top) for (let x = B.L; x <= B.R && !bare; x++) bare = cell(f, x) === 0 && supported(f, x);
    if (f <= top && !bare && !usable(B, f, []).length) continue;
    const rt = reachPlan(B, f); if (!rt) continue; const runs = usable(B, f, rt.cols); if (bare || runs.length) return { f, rt, runs, fresh: f > top };
  }
  return null;
}
function buildFloor(B, { f, rt, runs, fresh }) {
  const open = openRuns(B, f, rt.cols), whole = B.wings.every(([a, b]) => open.some(r => r[0] === a && r[1] === b));
  const todo = whole && !needShop(f) && (f === 1 || count('cafe')) ? floorPlan(B, f) : patchPlan(B, f, runs);
  let slabs = 0; for (let x = B.L; x <= B.R; x++) if (cell(f, x) === 0) slabs++;
  if (rt.cost + slabs * SLAB_COST + todo.out.reduce((a, [t]) => a + TYPES[t].cost, 0) > spare()) return false;
  if (checkRange('floor', f, B.L, B.R).ok) placeRange('floor', f, B.L, B.R);
  ensureShafts(rt, f);
  for (const [t, x] of todo.out) if (checkUnit(t, f, x).ok) opening(placeUnit(t, f, x));
  invalidate();
  if (todo.out.length) apLog(`${fresh ? 'Built' : 'Filled in'} floor ${f}${B === BLOCKS[0] ? '' : ' of the ' + B.name}: ${todo.kind}`);
  return true;
}
const PKEYS = { office: 'po', condo: 'pc', hotel: 'ph' };
function opening(u) { if (u && priced(u.type) && u.type !== 'parking') u.tier = clamp(Math.round(plan()[PKEYS[catOf(u.type)] || 'pf']), 0, 2); return u; }
let served = -1;
function apServe() { // rooms nobody can get to
  if (served === srev) return; let short = false;
  for (const B of BLOCKS) for (let f = 1, top = blockTop(B); f <= top; f++) {
    if (shafts().some(s => near(B, s) && s.bot <= f && s.top >= f) || (f === 1 && objsOf('stairs').some(s => s.f === 0 && near(B, s)))) continue;
    let rooms = false; for (let x = B.L; x <= B.R && !rooms; x++) { const c = cell(f, x), o = c > 0 && G.objs[c]; rooms = !!(o && TYPES[o.type]); } if (!rooms) continue;
    const rt = reachPlan(B, f); if (rt && rt.cost && rt.cost <= spare()) { ensureShafts(rt, f); apLog(`Brought an elevator to floor ${f}`); return; } short = true;
  }
  if (!short) served = srev; // nothing more to do until something is built
}
function widenLobby(B) {
  let did = false; for (let x = B.L; x <= B.R; x++) {
    if (cell(0, x) !== 0) continue; let e = x; while (e < B.R && cell(0, e + 1) === 0) e++;
    const k = e - x >= 3 ? 'lobby' : 'floor', r = checkRange(k, 0, x, e); if (r.ok && r.cost < spare()) { placeRange(k, 0, x, e); did = true; } x = e;
  }
  return did;
}
const groundGap = B => { let n = 0; for (let x = B.L; x <= B.R; x++) if (cell(0, x) === 0) n++; return n; };
function apAmenities() {
  const M = BLOCKS[0], ra = M.wings[1][0];
  // shops on floor 1's right wing once boutiques unlock
  if (G.stars >= 2 && count('shop') < 3 && towerTop() >= 1) {
    for (let i = 0; i < 3; i++) if (count('shop') < 3 && checkUnit('shop', 1, ra + i * 6).ok && spare() > TYPES.shop.cost) { opening(placeUnit('shop', 1, ra + i * 6)); apLog('Opened a boutique on 1F'); }
  }
  // a basement garage with stairs up to the lobby
  if (G.stars >= 3 && count('parking') < 2 && spare() > 200000) {
    if (checkRange('floor', -1, M.L, 54).ok) placeRange('floor', -1, M.L, 54);
    const spots = [36, 44]; for (let x = M.L; x <= M.R - 7; x++) spots.push(x);
    for (const x of spots) if (count('parking') < 2 && checkUnit('parking', -1, x).ok) { placeUnit('parking', -1, x); apLog('Opened a parking garage on B1'); }
    if (count('parking') && !objsOf('stairs').some(st => st.f === -1) && !shafts().some(s => s.bot < 0)) { const x = [52, ...spots].find(x => checkStairs(-1, x).ok); if (x != null) placeStairs(-1, x); }
  }
  // big amenities on a full tower: use the reserved wing, or clear a high one
  const top = towerTop();
  if (G.stars >= 4 && !count('garden') && top >= 50 && spare() > TYPES.garden.cost + 200000) {
    let f = gardenSpot();
    if (!f && top >= MAXF) f = clearWing(50, 20);
    if (f && checkUnit('garden', f, ra).ok) { placeUnit('garden', f, ra); apLog(`Opened the Sky Garden on ${flName(f)}`); }
  }
  if (G.stars >= 3 && !count('cinema') && top >= MAXF && spare() > TYPES.cinema.cost + 200000) {
    const f = clearWing(2, 16); if (f && checkUnit('cinema', f, ra).ok) { placeUnit('cinema', f, ra); apLog(`Opened a cinema on ${flName(f)}`); }
  }
}
function clearWing(minF, w) { // the east wing with the fewest tenants makes way
  const ra = BLOCKS[0].wings[1][0]; let best = 0, bn = Infinity;
  for (let f = minF; f <= towerTop(); f++) {
    let n = 0, ok = true;
    for (let i = 0; i < w; i++) { const c = cell(f, ra + i); if (!c) { ok = false; break; } if (c > 0) { const o = G.objs[c]; if (!TYPES[o.type] || !TYPES[o.type].cat) { ok = false; break; } n += o.occ ? 1 : 0.2; } }
    if (ok && n < bn) { bn = n; best = f; }
  }
  if (best) for (const id of new Set([...G.grid[best - MINF].slice(ra, ra + w)])) if (id > 0) demolish(id);
  return best;
}
function apElevators() {
  for (const sh of shafts()) {
    let n = 0, worst = 0;
    for (const k in sh.q) for (const p of sh.q[k].u.concat(sh.q[k].d)) { n++; worst = Math.max(worst, G.tick - p.qT); }
    const S = SHAFTS[sh.type];
    if (!(worst > plan().wait || n > plan().ride * sh.cars.length)) continue;
    if (sh.cars.length < 8) { if (spare() > S.car) { spend(S.car); sh.cars.push(newCar(sh)); apLog(`Added car ${sh.cars.length} to the ${S.name.toLowerCase()} at ${flName(sh.bot)}–${flName(sh.top)}`); } }
    else if (sh.type === 'elev' && near(BLOCKS[0], sh) && shafts().filter(q => q.type === 'elev' && near(BLOCKS[0], q) && q.bot === sh.bot).length < 2) {
      const x2 = siteFor(BLOCKS[0], 'elev', sh.bot, sh.top), r = checkShaft('elev', x2, sh.bot, sh.top);
      if (r.ok && r.cost < spare()) { placeShaft('elev', x2, sh.bot, sh.top); apLog(`Added a second elevator for ${flName(sh.bot)}–${flName(sh.top)}`); }
    }
  }
}
function apPrices() { // once a day
  let lower = 0, raise = 0; const pat = Math.round(plan().pat);
  for (const u of allObjs()) {
    const T = TYPES[u.type]; if (!T || !priced(u.type) || u.type === 'parking') continue;
    if (!u.occ && (T.cat === 'office' || T.cat === 'condo' || T.cat === 'hotel')) {
      u.vac = (u.vac || 0) + 1;
      if (u.vac >= pat && u.tier < 2) { u.tier++; u.vac = 0; lower++; }
    } else { u.vac = 0;
      if (T.cat === 'office' && u.strikes && u.tier < 2) { u.tier++; lower++; }
      else if (T.cat !== 'condo' && rating(u) >= plan().up && u.tier > 0) { u.tier--; raise++; }
      else if (!T.cat && rating(u) < 40 && u.tier < 2) { u.tier++; lower++; }
    }
  }
  if (lower || raise) apLog(`Reviewed prices: ${raise ? raise + ' raised' : ''}${raise && lower ? ', ' : ''}${lower ? lower + ' lowered' : ''}`);
}
function autopilot(h) {
  if (!G.auto) return;
  const M = BLOCKS[0]; if (groundGap(M) && widenLobby(M)) apLog('Widened the lobby'); // across the whole footprint
  apServe();
  apElevators();
  apAmenities();
  if (h < 6 || h > 22) return;
  for (let i = 0; i < Math.round(plan().pace); i++) if (!grow()) break;
}
function grow() { // one more floor, where the plan wants it
  if (!nextKind()) return false; // most of what we have should be taken first
  const p = plan(), M = BLOCKS[0], spot = openFloor(M), top = spot ? spot.f - 1 : towerTop(), full = !spot && top >= MAXF;
  if (top >= p.side || full) for (const B of BLOCKS.slice(1)) {
    const k = B === BLOCKS[1] ? p.west : p.east, lim = full ? MAXF - (B === BLOCKS[2] ? 12 : 3) : Math.floor(top * k); if (lim < 1) continue;
    const gap = groundGap(B); if (gap) { if (gap * TYPES.lobby.perCell < spare() * .4 && widenLobby(B)) { apLog(`Broke ground on the ${B.name}`); return true; } continue; }
    const s = openFloor(B); if (s && s.f <= lim && buildFloor(B, s)) return true;
  }
  return !!spot && buildFloor(M, spot);
}

// ---------- save / load ----------
function snapshot() {
    const slabs = [];
    for (let f = MINF; f <= MAXF; f++) { let x = 0; while (x < COLS) { if (cell(f, x) === -1) { let n = 0; while (x + n < COLS && cell(f, x + n) === -1) n++; slabs.push([f, x, n]); x += n; } else x++; } }
    const objs = allObjs().map(o => {
      if (SHAFTS[o.type]) return { id: o.id, type: o.type, x: o.x, w: 3, f: o.bot, bot: o.bot, top: o.top, cars: o.cars.length };
      const r = { id: o.id, type: o.type, f: o.f, x: o.x, w: o.w };
      if (TYPES[o.type]) { r.occ = o.occ; r.ev = Math.round(o.ev); r.strikes = o.strikes; r.earned = o.earned || 0; r.paid = !!o.paid; r.tier = o.tier; if (o.soldFor) r.soldFor = o.soldFor; if (o.occ && o.names) r.names = o.names; if (o.biz) r.biz = o.biz; if (o.nth) r.nth = o.nth; }
      return r;
    });
    const data = { v: 1, auto: !!G.auto, pilot: G.pilot || undefined, defTier: G.defTier, money: G.money, tick: G.tick, stars: G.stars, nextId: G.nextId, won: G.won, ledger: G.ledger, log: G.log.slice(0, 60), hist: G.hist, slabs, objs, speed, sv: 2, pop: G.pop, name: G.name || '', saved: Date.now() };
  return data;
}
function save() {
  if (quiet) return true;
  try { localStorage.setItem(SAVE_KEYS[slot], JSON.stringify(snapshot())); return true; }
  catch (e) { console.warn('save failed', e); return false; }
}
function peek(i) { try { return JSON.parse(localStorage.getItem(SAVE_KEYS[i]) || 'null'); } catch (e) { return null; } }
function load(d = peek(slot)) {
  if (!d || d.v !== 1 || !Array.isArray(d.objs)) return false;
  G = { v: 1, auto: !!d.auto, pilot: d.pilot || null, defTier: d.defTier || {}, money: d.money, tick: d.tick, stars: d.stars, nextId: d.nextId, won: d.won, pop: 0, objs: {}, grid: [], ledger: d.ledger, log: d.log || [], hist: d.hist || [], name: d.name || '' };
  for (let i = 0; i < NF; i++) G.grid.push(new Int32Array(COLS));
  people = []; active = new Set(); heap = []; undoStack = []; invalidate();
  for (const [f, x, n] of d.slabs) for (let i = 0; i < n; i++) setCell(f, x + i, -1);
  d.objs.sort((a, b) => (SHAFTS[a.type] ? 1 : 0) - (SHAFTS[b.type] ? 1 : 0));
  for (const o of d.objs) {
    G.objs[o.id] = o; initObj(o);
    if (SHAFTS[o.type]) { for (let f = o.bot; f <= o.top; f++) for (let i = 0; i < 3; i++) setCell(f, o.x + i, o.id); }
    else for (let i = 0; i < o.w; i++) setCell(o.f, o.x + i, o.id);
  }
  invalidate();
  // bring the tenants back
  const d0 = dayStart(), wd = dow();
  for (const u of allObjs()) {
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
  if (d.speed != null) speed = d.sv ? d.speed : d.speed && d.speed + 1; // older saves had one speed fewer
  updatePop();
  return true;
}

if (typeof module !== 'undefined') module.exports = { HOOK };

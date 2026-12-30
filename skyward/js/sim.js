'use strict';
/* Skyward — an original tower tycoon.
   Simulation only: no drawing and no page access, so it also runs in Node for tests.
   One tick = 10 game seconds. The interface plugs into HOOK. */

const HOOK = { ponder: () => false, mended() {}, toast() {}, money() {}, stars() {}, win() {}, built() {}, removed() {}, sound() {}, speed() {}, changed() {}, pilotDay() {}, event() {}, icon() {}, surprise() {}, pull: () => 1, cleanEv: () => null,
  // what the city, the families and the goals add; practice towers do without them
  daily() {}, clean: () => null, household: () => null, cleanFam: () => undefined, famPlan: () => null, famLift: () => 0, tax: () => 1, bins: () => 1, homes: () => 1, first() {}, dear: () => false, rider: () => 0, runner: () => '', friends: () => 0, elected() {}, scorer: () => '', permits: () => 1, busy: () => false, title() {}, wish: () => '', extras() {}, expand: () => false, big: () => [], aim: () => 0 };
const LOG = 120;
function logLine(text, o) { // o: k, a picture that goes with it; id, the room it happened in; big: 1, worth telling again
  const l = { d: Math.floor(G.tick / TPD) + 1, text }; if (o) { if (o.k) l.k = o.k; if (o.id) l.id = o.id; if (o.big) l.big = 1; } G.log.unshift(l); if (G.log.length > LOG) G.log.length = LOG;
}
const toast = (text, kind, o) => { // autopilot's chores are not news. o.q: nothing to do about it and nothing changes, so it goes in the log and does not pop up
  if (G && G.log && kind !== 'bad' && kind !== 'auto') logLine(text, o);
  HOOK.toast(text, kind, o);
};

// ---------- constants ----------
// The lot is 120 wide and the city allows 75 floors, until a tower earns the right to more. X0 to X1 and MAXF are as far as it can ever go.
const COLS = 120, MINF = -15, MAXF = 250, NF = MAXF - MINF + 1, X0 = -152, X1 = 272;
const TPH = 360, TPD = TPH * 24;
const DAYN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SAVE_KEYS = ['skyward-save-v1', 'skyward-save-v1-2', 'skyward-save-v1-3', 'skyward-save-v1-s']; // one per tower, and a lot of its own for scenarios
let slot = 0;
const SPEEDS = [0, 8, 45, 180, 720]; // ticks per real second
const WALK_STEP = 0.8; // cells per tick
const SLAB_COST = 500;
const OUT = 0, IN = 1, WALK = 2, WAIT = 3, RIDE = 4, STAIRS = 5;

const TYPES = {
  lobby:   { name: 'Lobby', icon: '🛎️', perCell: 3000, star: 1, col: '#e3d8bf', desc: 'The way in on the ground floor. On floors 10, 20, 30 and so on it becomes a sky lobby, where waiting for an elevator feels shorter.' },
  startup: { cat: 'office', name: 'Startup', icon: '💡', w: 4, cost: 25000, star: 1, cap: 4, rent: 5000, col: '#9fbfae', desc: '4 workers. Cheap, easy to fill. Pays rent every Monday.' },
  office:  { cat: 'office', name: 'Office', icon: '💼', w: 6, cost: 40000, star: 1, cap: 6, rent: 8000, col: '#8aa6c1', desc: '6 workers. Pays rent every Monday.' },
  exec:    { cat: 'office', name: 'Exec Suite', icon: '🏛️', w: 10, cost: 110000, star: 3, cap: 8, rent: 16000, demand: 0.7, picky: 5, col: '#5f7d9c', desc: '8 workers. Big rent, but harder to please.' },
  hq:      { cat: 'office', name: 'Corporate HQ', icon: '🏢', w: 16, cost: 300000, star: 4, cap: 14, rent: 36000, demand: 0.5, picky: 8, minF: 20, col: '#3f5a78', desc: 'Floor 20+. 14 workers. Huge rent, very demanding.' },
  studio:  { cat: 'condo', name: 'Studio', icon: '🛋️', w: 5, cost: 40000, star: 1, cap: 1, sale: 65000, col: '#d9bd98', desc: '1 resident. Small and quick to sell.' },
  condo:   { cat: 'condo', name: 'Condo', icon: '🏠', w: 8, cost: 80000, star: 1, cap: 3, sale: 140000, col: '#cfa77d', desc: '3 residents. Sells once when someone moves in.' },
  loft:    { cat: 'condo', name: 'Loft', icon: '🪴', w: 10, cost: 120000, star: 2, cap: 4, sale: 230000, demand: 0.8, col: '#b98e6a', desc: '4 residents. Roomy and stylish.' },
  penthouse: { cat: 'condo', name: 'Penthouse', icon: '👑', w: 14, cost: 260000, star: 4, cap: 4, sale: 650000, demand: 0.4, picky: 8, minF: 30, col: '#e2c48a', desc: 'Floor 30+. 4 residents. A fortune, for the fussiest buyers.' },
  family:  { cat: 'condo', late: 1, name: 'Family Home', icon: '👪', w: 12, cost: 170000, star: 3, cap: 5, sale: 330000, demand: 0.9, col: '#d79a62', desc: 'Room for 5: parents, children, sometimes a grandparent. Families elsewhere in the tower move up to one when they outgrow their place.' },
  cafe:    { name: 'Café', icon: '☕', w: 12, cost: 120000, star: 1, price: 25, upkeep: 600, col: '#e2905a', desc: 'Lunch spot for workers, plus walk-ins. Paid per customer.' },
  restaurant: { name: 'Restaurant', icon: '🍽️', w: 10, cost: 150000, star: 2, price: 60, upkeep: 1200, col: '#e0533a', desc: 'Dinner crowd from 5 to 10 PM, and a few long lunches.' },
  hotel:   { cat: 'hotel', name: 'Hotel Room', icon: '🛏️', w: 4, cost: 20000, star: 2, cap: 2, night: 1500, upkeep: 100, col: '#a38bcb', desc: '2 guests book each evening and pay by the night.' },
  twin:    { cat: 'hotel', name: 'Family Room', icon: '🧳', w: 6, cost: 35000, star: 2, cap: 4, night: 2400, upkeep: 150, col: '#8f78bd', desc: '4 guests a night. Busier, so they lean on elevators more.' },
  suite:   { cat: 'hotel', name: 'Hotel Suite', icon: '🥂', w: 10, cost: 90000, star: 3, cap: 2, night: 5000, upkeep: 400, demand: 0.7, picky: 5, col: '#7d5fae', desc: '2 guests paying top dollar for a smooth stay.' },
  foodhall: { name: 'Food Hall', icon: '🍜', w: 16, cost: 220000, star: 2, price: 22, upkeep: 900, maxF: -1, col: '#e0533a', desc: 'Basement only. Stalls and long tables from 8 AM to 9 PM. Nearly twice as busy once there is a subway station.' },
  lab:     { cat: 'office', name: 'Research Lab', icon: '🔬', w: 10, cost: 100000, star: 2, cap: 8, rent: 14000, maxF: -2, col: '#6f8fd0', desc: 'Floor B2 or deeper. 8 scientists invent upgrades for every kind of room, and you choose what comes next. There is work for one lab at 2 stars, and for one more with every star.' },
  pods:    { cat: 'hotel', name: 'Capsule Hotel', icon: '🛌', w: 6, cost: 34000, star: 2, cap: 6, night: 2600, upkeep: 200, maxF: -1, col: '#a06fc0', desc: 'Basement only. 6 guests a night in snug pods. Nobody comes for the view, but keep loud places away.' },
  jazz:    { name: 'Jazz Cellar', icon: '🎷', w: 10, cost: 160000, star: 2, price: 55, upkeep: 1000, maxF: -1, col: '#f0c419', desc: 'Basement only. Live music and old wine from 6 PM to 1 AM, and soft enough to sleep next to.' },
  rink:    { name: 'Ice Rink', icon: '⛸️', w: 18, h: 2, cost: 420000, star: 3, price: 30, upkeep: 1700, maxF: -2, col: '#f0c419', desc: 'Floor B2 or deeper, where it stays cold by itself. Skating from 10 AM to 10 PM. Families love it.' },
  cavern:  { name: 'Crystal Cavern', icon: '💎', w: 20, h: 3, cost: 1500000, star: 4, price: 50, upkeep: 2500, maxF: -9, col: '#f0c419', desc: 'Floor B9 or deeper. A real cave full of crystals, open to everyone. Nothing else you can build does as much for your fame.' },
  shop:    { name: 'Boutique', icon: '🛍️', w: 6, cost: 90000, star: 2, price: 40, upkeep: 300, col: '#52b7aa', desc: 'Draws shoppers 10am–8pm. Paid per customer.' },
  parking: { name: 'Parking', icon: '🚗', w: 8, cost: 30000, star: 3, price: 10, maxF: -1, col: '#7d838c', desc: 'Basement only. Some visitors drive in and pay to park.' },
  cinema:  { name: 'Cinema', icon: '🎬', w: 16, h: 2, cost: 600000, star: 3, price: 25, upkeep: 1500, col: '#b8414a', desc: 'Shows at 2, 5 and 8 PM. Crowds thin out as a film gets old, so change it now and then.' },
  arcade:  { name: 'Arcade', icon: '🕹️', w: 8, cost: 80000, star: 1, price: 20, upkeep: 500, col: '#f0c419', desc: 'Games and noise from 11 AM to 10 PM. Busiest on weekends.' },
  bowling: { name: 'Bowling Alley', icon: '🎳', w: 14, cost: 190000, star: 2, price: 30, upkeep: 900, col: '#f0c419', desc: 'Lanes open noon to 11 PM. Homes and hotel rooms nearby will hear it. In a basement nobody does.' },
  club:    { name: 'Nightclub', icon: '🪩', w: 12, cost: 240000, star: 3, price: 45, upkeep: 1800, col: '#f0c419', desc: 'Opens at 9 PM and runs late. Very loud, so a basement suits it. Book new DJs to keep it full.' },
  ballroom: { name: 'Ballroom', icon: '🎉', w: 16, h: 2, cost: 300000, star: 3, price: 85, upkeep: 1200, col: '#f0c419', desc: 'Weddings and parties, one or two a day. A famous tower gets booked more often.' },
  theatre: { name: 'Theater', icon: '🎭', w: 18, h: 2, cost: 460000, star: 3, price: 80, upkeep: 2500, col: '#f0c419', desc: 'Live show every evening, and afternoons on weekends. A new show brings people back.' },
  aquarium: { name: 'Aquarium', icon: '🐠', w: 18, h: 2, cost: 800000, star: 4, price: 40, upkeep: 3000, col: '#f0c419', desc: 'A calm giant of a tank, open 10 AM to 6 PM. People cross the city for it.' },
  spa:     { name: 'Pool & Spa', icon: '🏊', w: 16, h: 2, cost: 380000, star: 3, price: 45, upkeep: 1800, maxF: -1, col: '#f0c419', desc: 'Basement only. A swim or a sauna from 7 AM to 10 PM. Every hotel guest in the tower is happier for it.' },
  observatory: { name: 'Observatory', icon: '🔭', w: 18, h: 3, cost: 3000000, star: 5, price: 50, upkeep: 4000, minF: 65, col: '#f0c419', desc: 'Floor 65 or higher. Stargazing every night. Part of becoming a skyline icon.' },
  arena:   { late: 1, name: 'Sports Arena', icon: '🏟️', w: 20, h: 3, cost: 2400000, star: 5, price: 65, upkeep: 4000, col: '#f0c419', desc: 'Home of the city team. Packed on game nights, open for skating in the daytime. Win the cup and the whole city celebrates here.' },
  forum:   { late: 1, name: 'Civic Forum', icon: '🗳️', w: 18, h: 2, cost: 1100000, star: 5, price: 35, upkeep: 2200, col: '#f0c419', desc: 'Talks most evenings, and the big debate before every election. World leaders will consider it for a summit.' },
  school:  { late: 1, name: 'School', icon: '🏫', w: 14, cost: 260000, star: 3, upkeep: 1100, minF: 1, col: '#93a4b8', desc: 'The children of the tower go to class by elevator. Families are happier, and homes sell for 10% more.' },
  clean:   { crew: 6, name: 'Housekeeping', icon: '🧹', w: 6, cost: 80000, star: 2, upkeep: 600, col: '#93a4b8', desc: 'Six cleaners. Hotel rooms must be cleaned before the next guest. One room looks after about 70.' },
  guard:   { crew: 4, name: 'Security Office', icon: '🛡️', w: 6, cost: 90000, star: 2, upkeep: 700, col: '#93a4b8', desc: 'Four guards who put out fires and catch thieves. The closer they are, the sooner they arrive.' },
  clinic:  { name: 'Clinic', icon: '🩺', w: 10, cost: 220000, star: 3, upkeep: 900, col: '#93a4b8', desc: 'Looks after tenants who feel unwell. Without one, they get unhappy.' },
  dock:    { name: 'Loading Dock', icon: '📦', w: 14, cost: 110000, star: 2, upkeep: 400, maxF: -1, col: '#93a4b8', desc: 'Basement only. Keeps 20 shops, restaurants or venues well stocked, and they earn a quarter more.' },
  farm:    { name: 'Underground Farm', icon: '🌱', w: 10, cost: 150000, star: 2, upkeep: 500, maxF: -2, col: '#93a4b8', desc: 'Floor B2 or deeper. Greens and mushrooms under pink light. Fresh food for 10 cafés, restaurants and food halls, and each of them earns 20% more.' },
  power:   { name: 'Geothermal Plant', icon: '🌋', w: 14, h: 2, cost: 350000, star: 3, maxF: -6, col: '#93a4b8', desc: 'Floor B6 or deeper. Heat from the rock runs the tower and cuts daily upkeep in half, by up to $11,600 a day for each plant.' },
  recycle: { name: 'Recycling Center', icon: '♻️', maxF: -1, w: 14, h: 2, cost: 200000, star: 3, upkeep: 600, col: '#93a4b8', desc: 'Basement only. Each one handles 2,600 people a day. Trash that piles up bothers everyone.' },
  metro:   { name: 'Subway Station', icon: '🚇', maxF: -2, w: 20, h: 2, cost: 900000, star: 4, upkeep: 2000, col: '#93a4b8', desc: 'Floor B2 or deeper, one per tower. Brings in a third more visitors, straight from the city.' },
  vault:   { late: 1, name: 'Vault', icon: '🔐', w: 14, cost: 450000, star: 4, upkeep: 500, maxF: -10, col: '#93a4b8', desc: 'Floor B10 or deeper, one per tower. Every Monday each headquarters, executive suite, penthouse and hotel suite upstairs pays $900 to keep its valuables here.' },
  relic:   { late: 1, name: 'Exhibit', icon: '🦴', w: 14, h: 2, cost: 250000, star: 2, price: 35, upkeep: 700, maxF: -3, col: '#f0c419', desc: 'Six old things lie buried around your tower, and you can see them in the rock. Dig one out and show it: people come to look, and each one changes the tower for good.' },
  garden:  { name: 'Sky Garden', icon: '🌳', w: 20, h: 2, cost: 2000000, star: 4, price: 30, upkeep: 5000, col: '#4f9e58', desc: 'Floor 50 or higher. A landmark for 5★. Paid per visitor.' },
};
const SHAFTS = {
  elev:    { name: 'Elevator', icon: '🛗', base: 150000, perFloor: 5000, car: 60000, upkeep: 300, cap: 20, speed: 2, span: 30, star: 1 },
  express: { name: 'Express Elevator', icon: '⚡', base: 400000, perFloor: 10000, car: 150000, upkeep: 600, cap: 30, speed: 5, span: 99, star: 2 },
  service: { name: 'Staff Elevator', icon: '🧺', base: 90000, perFloor: 3000, car: 40000, upkeep: 200, cap: 12, speed: 2, span: 60, star: 2 },
};
const speedOf = s => s.fast ? (s.type === 'express' ? 8 : 3) : SHAFTS[s.type].speed, capOf = s => Math.round(SHAFTS[s.type].cap * (s.fast ? 1.6 : 1) * (1 + .12 * (s.up || 0)));
const spanOf = t => t === 'express' && G.top > 75 ? NF : SHAFTS[t].span; // a taller city needs longer cables
const fastCost = s => Math.round(((SHAFTS[s.type].base + SHAFTS[s.type].perFloor * (s.top - s.bot + 1)) * .5 + SHAFTS[s.type].car * .5 * s.cars.length) / 10000) * 10000;
const STAIR_COST = 5000, ESCAL_COST = 25000;
const flightCost = t => t === 'escal' ? ESCAL_COST : STAIR_COST;
const catOf = t => (TYPES[t] && TYPES[t].cat) || t;
// Big places are two or three floors tall. f is the floor with the door, the lowest one; h how many floors it takes up. Rooms from before there were tall ones have no h and keep their size.
const tallOf = t => (TYPES[t] && TYPES[t].h) || 1, hOf = o => o.h || 1, topOf = o => o.f + (o.h || 1) - 1, FLOORS = ['', 'one floor', 'two floors', 'three floors'];
const ROOMY = [1, 1, 1.45, 1.9], roomy = o => ROOMY[o.h || 1]; // how many more people a tall one takes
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
const priceUnit = t => (t = catOf(t)) === 'office' ? '/week' : t === 'condo' ? ' sale' : t === 'hotel' ? '/night' : ({ parking: '/car', cinema: '/ticket', theatre: '/ticket', restaurant: '/meal', bowling: '/game', ballroom: '/guest' })[t] || '/visit';
const defTier = t => (G.defTier && G.defTier[t]) || 0;
const held = t => !!(G.hold && G.hold[t]); // the player has set this price: autopilot leaves it alone
function holdPrice(t, on = true) { if (!priced(t)) return false; if (on) G.hold[t] = 1; else delete G.hold[t]; return true; }
const LEAVE = [50, 42, 30], leaveLine = u => quiet || !isCat(u, 'office') ? 35 : LEAVE[u.tier || 0] - (TYPES[u.type].picky || 0); // three days below this and they move out: high rent has to be earned. People who own their home put up with more
function rating(u) { return clamp(u.ev + RATE_ADJ[u.tier || 0] - noisePenalty(u) - (TYPES[u.type].picky || 0) - (G.trash || 0) - (u.pests ? 30 : 0) + spaLift(u) + liftMood(u) + (u.fam ? HOOK.famLift(u) : 0) + relicMood(u), 0, 100); }
// [label, have, need, tool that helps, 'vip' when only a VIP can give it]
const STAR_REQS = {
  2: [['People', () => reach(), 300, 'office']],
  3: [['People', () => reach(), 1500, 'office'], ['Hotel room', () => countCat('hotel'), 1, 'hotel'], ['Boutique', () => count('shop'), 1, 'shop'], ['Café', () => count('cafe'), 1, 'cafe'], ['Security office', () => count('guard'), 1, 'guard']],
  4: [['People', () => reach(), 5000, 'office'], ['Hotel Suite', () => count('suite'), 1, 'suite'], ['Cinema', () => count('cinema'), 1, 'cinema'], ['Parking garages', () => count('parking'), 2, 'parking'], ['Clinic', () => count('clinic'), 1, 'clinic'], ['Recycling center', () => count('recycle'), 1, 'recycle'], ['VIP approval', () => G.vipOk >= 4 ? 1 : 0, 1, '', 'vip']],
  5: [['People', () => reach(), 10000, 'hq'], ['Sky Garden', () => count('garden'), 1, 'garden'], ['Express elevator', () => count('express'), 1, 'express'], ['Subway station', () => count('metro'), 1, 'metro'], ['Helipad', () => padOk() ? 1 : 0, 1, 'helipad'], ['VIP approval', () => G.vipOk >= 5 ? 1 : 0, 1, '', 'vip']],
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
let active = new Set(); // everyone on the way somewhere
let movers = [];        // the ones among them on their feet, so that nobody spends time on people who are waiting or riding
let heap = [];
let routeCache = new Map(), waysOld = true, waysWere = ''; // routes hold until an elevator or a staircase changes
const START_SPEED = 2; // a new tower starts at the normal speed
let speed = START_SPEED;
let rev = 0;        // goes up whenever anything visible about the rooms changes
let srev = 0;       // goes up only when something is built or removed
let quiet = false;  // practice towers don't save or talk
let ix = null;      // cached lists by type, rebuilt after a change
let rec = null, undoStack = [];

function newGame() {
  G = { v: 1, defTier: {}, money: 2000000, tick: 7 * TPH, stars: 1, nextId: 1, won: false, pop: 0,
    objs: {}, grid: [], ledger: { inc: 0, exp: 0, days: [] }, log: [], hist: [], ...freshLife() };
  for (let i = 0; i < NF; i++) G.grid.push(new Int32Array(X1 - X0));
  people = []; active = new Set(); movers = []; heap = []; undoStack = []; signed = []; vip = null; engine = false; freshNotes(); invalidate(); // (whoever was on the way, was on the way to another tower)
  // a free starter lobby
  const L = addObj({ type: 'lobby', f: 0, x: 50, w: 20 });
  for (let i = 0; i < L.w; i++) setCell(0, L.x + i, L.id);
  invalidate();
}

const cell = (f, x) => (f < MINF || f > MAXF || x < X0 || x >= X1) ? null : G.grid[f - MINF][x - X0];
const setCell = (f, x, v) => { if (rec) rec.cells.push([f, x, G.grid[f - MINF][x - X0]]); G.grid[f - MINF][x - X0] = v; };
const isLobby = c => c > 0 && G.objs[c] && G.objs[c].type === 'lobby';
const freeForShaft = c => c === 0 || c === -1 || isLobby(c);
// An elevator runs up the front of the tower. A room can sit behind it: the room holds the floor, and the elevator only holds what is left.
const isRoom = c => c > 0 && !!G.objs[c] && !!TYPES[G.objs[c].type] && G.objs[c].type !== 'lobby', isShaftId = c => c > 0 && !!G.objs[c] && !!SHAFTS[G.objs[c].type];
const shaftAt = (f, x) => shafts().find(s => x >= s.x && x < s.x + 3 && f >= s.bot && f <= s.top) || null;
const takesShaft = c => freeForShaft(c) || isRoom(c); // where an elevator can go
const frontId = (f, x) => { const s = shaftAt(f, x); return s ? s.id : cell(f, x); }; // what a finger lands on
const holdFloor = (s, f) => { for (let i = 0; i < 3; i++) if (!isRoom(cell(f, s.x + i))) setCell(f, s.x + i, s.id); };
const roomFits = (c, f, x) => c === 0 || c === -1 || (isShaftId(c) && lobbyAt(f, x) < 0);
const fronts = new WeakMap(); // does this elevator pass in front of any room? Worked out again only after something is built
function inFront(s) { let q = fronts.get(s); if (!q || q[0] !== srev) { let on = false; for (let f = s.bot; f <= s.top && !on; f++) for (let i = 0; i < 3 && !on; i++) on = isRoom(cell(f, s.x + i)); fronts.set(s, q = [srev, on]); } return q[1]; }
const roomsBehind = (s, f) => [...new Set([0, 1, 2].map(i => cell(f, s.x + i)).filter(isRoom))].map(i => G.objs[i]);
function lobbyAt(f, x) { for (const o of objsOf('lobby')) if (o.f === f && x >= o.x && x < o.x + o.w) return o.id; return -1; }
const supported = (f, x) => f === 0 || (f > 0 ? cell(f - 1, x) !== 0 : cell(f + 1, x) !== 0);
function addObj(o) { o.id = G.nextId++; G.objs[o.id] = o; initObj(o); if (lvFor(o.type)) o.up = lvFor(o.type); /* new things come with whatever the lab has invented */ ix = null; if (rec) rec.ids.push(o.id); HOOK.built(o); return o; }
function initObj(o) {
  if (SHOWS[o.type] && !o.show) o.show = { t: showTitle(o.type, o.id), f: 1 };
  if (TYPES[o.type]) {
    if (o.ev == null) o.ev = 70;
    if (o.tier == null) o.tier = 0;
    o.strikes = o.strikes || 0; o.who = []; o.people = []; o.occ = !!o.occ;
    if (!o.biz && BIZ[catOf(o.type)] && (o.occ || !TYPES[o.type].cat)) o.biz = bizName(o);
  }
  if (SHAFTS[o.type]) {
    const n = o.cars && o.cars.length != null ? o.cars.length : (o.cars || 1);
    o.cars = []; o.q = {}; o.nq = 0; o.cl = null;
    for (let i = 0; i < n; i++) o.cars.push(newCar(o)); o.wt = [0, 0]; o.wy = [0, 0]; // ticks waited and boardings, today and yesterday
  }
}
const newCar = s => ({ pos: clamp(0, s.bot, s.top), prev: clamp(0, s.bot, s.top), dir: 0, pass: [], dwell: 0, target: null });
const NONE = [];
function index() {
  ix = { all: Object.values(G.objs), type: {}, cat: {}, shafts: [], steps: [], fun: [], doors: [] };
  for (const o of ix.all) {
    (ix.type[o.type] || (ix.type[o.type] = [])).push(o);
    const c = catOf(o.type); (ix.cat[c] || (ix.cat[c] = [])).push(o); if (o.type === 'lobby' && o.f === 0) ix.doors.push(o);
    if (SHAFTS[o.type]) ix.shafts.push(o); else if (VENUE[o.type]) ix.fun.push(o); else if (o.type === 'stairs' || o.type === 'escal') ix.steps.push(o);
  }
  return ix;
}
const allObjs = () => (ix || index()).all;
const objsOf = t => (ix || index()).type[t] || NONE;
const catObjs = c => (ix || index()).cat[c] || NONE;
const count = t => objsOf(t).length;
const shafts = () => (ix || index()).shafts, flights = () => (ix || index()).steps, venues = () => (ix || index()).fun;
const doorLobbies = () => (ix || index()).doors;
function serves(s, f) {
  if (f < s.bot || f > s.top || s.jam) return false;
  if (s.skip && s.skip.includes(f)) return false;
  if (s.type !== 'express') return true;
  return f === s.bot || f === s.top || f === 0 || f % 10 === 0;
}

// ---------- money ----------
function spend(n) { G.money -= n; G.ledger.exp += n; }
const rentOf = u => Math.round(priceOf(u) * (1 + LOYAL * (u.loy || 0)) * (1 + .06 * (u.up || 0)) / 10) * 10, LOYAL = .04; // a tenant who has been happy for weeks pays a little more each Monday
const feeOf = u => Math.round(TYPES[u.type].sale * .02 * (1 + .25 * (u.up || 0)) / 100) * 100; // what the owners of a home pay each Monday for the lobby, the lights and the elevators
function earn(n, u, show) {
  G.money += n; G.ledger.inc += n; if (u) u.earned = (u.earned || 0) + n; else G.ledger.gift = (G.ledger.gift || 0) + n; // prizes and sponsors: not what the tower itself takes in
  if (show && u) HOOK.money(u, n);
}

// ---------- event heap ----------
function hpush(e) { heap.push(e); let i = heap.length - 1;
  while (i > 0) { const p = (i - 1) >> 1; if (heap[p].t <= e.t) break; heap[i] = heap[p]; heap[p] = e; i = p; } }
function hpop() { const top = heap[0], last = heap.pop();
  if (heap.length) { heap[0] = last; let i = 0;
    for (;;) { const l = 2 * i + 1, r = l + 1; let m = i;
      if (l < heap.length && heap[l].t < heap[m].t) m = l; if (r < heap.length && heap[r].t < heap[m].t) m = r;
      if (m === i) break; const w = heap[m]; heap[m] = heap[i]; heap[i] = w; i = m; } }
  return top; }
const sched = (t, p, to) => hpush({ t: Math.max(t, G.tick + 1), p, to });

// ---------- routing ----------
function checkWays() {
  waysOld = false; const now = shafts().map(s => [s.type, s.bot, s.top, s.fast ? 1 : 0, s.jam ? 1 : 0, s.skip].join()).join('/') + '|' + flights().map(s => s.type + s.f).join(); if (now !== waysWere) { waysWere = now; routeCache.clear(); }
}
function routeTree(a, staff) { // the quickest way from one floor to every other, worked out once until something is built
  const key = (staff ? 5e6 : 4e6) + a - MINF, had = routeCache.get(key); if (had) return had;
  const dist = new Float64Array(NF).fill(Infinity), prev = new Array(NF).fill(null), done = new Uint8Array(NF);
  dist[a - MINF] = 0;
  const same = new Set(), S = shafts().filter(s => { if (!staff && s.type === 'service') return false; const k = [s.type, s.bot, s.top, s.fast ? 1 : 0, s.jam ? 1 : 0, s.skip].join(); return !same.has(k) && same.add(k); }), by = new Int16Array(NF).fill(-1), stairs = flights(), stops = S.map(s => { const L = []; for (let g = s.bot; g <= s.top; g++) if (serves(s, g)) L.push(g); return L; });
  let lo = a, hi = a; for (const s of S) { lo = Math.min(lo, s.bot); hi = Math.max(hi, s.top); } for (const s of stairs) { lo = Math.min(lo, s.f); hi = Math.max(hi, s.f + 1); }
  for (;;) {
    let u = -1, best = Infinity;
    for (let i = lo - MINF; i <= hi - MINF; i++) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
    if (u < 0) break; done[u] = 1; const fu = u + MINF;
    const relax = (fv, c, kind, k = -1) => { const v = fv - MINF; if (dist[u] + c < dist[v]) { dist[v] = dist[u] + c; prev[v] = { from: fu, kind }; by[v] = k; } };
    for (let k = 0; k < S.length; k++) if (by[u] !== k && serves(S[k], fu)) { // getting back on the elevator you just left is never quicker
      const s = S[k], sp = speedOf(s);
      for (const g of stops[k]) if (g !== fu) relax(g, (s.type === 'service' ? 9 : 14) + Math.abs(g - fu) / sp, 'e', k);
    }
    for (const st of stairs) { const c = st.type === 'escal' ? 4.5 : 8; if (st.f === fu) relax(fu + 1, c, 's'); if (st.f + 1 === fu) relax(fu - 1, c, 's'); }
  }
  routeCache.set(key, prev); return prev;
}
function route(a, b, staff) { // staff may use the staff elevators too
  if (a === b) return []; if (waysOld) checkWays();
  const key = (staff ? 1e6 : 0) + (a - MINF) * 1000 + b - MINF, had = routeCache.get(key); if (had !== undefined) return had;
  const prev = routeTree(a, staff); let res = null;
  if (prev[b - MINF]) {
    res = []; let f = b;
    while (f !== a) { const p = prev[f - MINF]; res.unshift({ from: p.from, to: f, kind: p.kind }); f = p.from; }
  }
  routeCache.set(key, res); return res;
}
function pickTransport(p, leg) {
  let best = null, bs = Infinity;
  if (leg.kind === 's') {
    const lo = Math.min(leg.from, leg.to);
    for (const st of flights()) if (st.f === lo) { const d = Math.abs(st.x - p.x) - (st.type === 'escal' ? 12 : 0); if (d < bs) { bs = d; best = st; } }
  } else {
    const crew = isCrew(p);
    for (const s of shafts()) if ((crew || s.type !== 'service') && serves(s, leg.from) && serves(s, leg.to)) {
      const q = s.q[leg.from]; const ql = q ? q.u.length + q.d.length : 0;
      const sc = ql * 1.5 / s.cars.length + Math.abs(s.x - p.x) / 8 - (s.type === 'express' ? Math.abs(leg.to - leg.from) / 3 : s.type === 'service' ? 30 : 0);
      if (sc < bs) { bs = sc; best = s; }
    }
  }
  return best;
}

// ---------- names ----------
const BIZ = {
  office: { a: ['Bright', 'North', 'Copper', 'Blue Heron', 'Paper Kite', 'Slate', 'Juniper', 'Tidewater', 'Third Rail', 'Open Field', 'Quiet Fox', 'Lantern', 'Granite', 'Hazel', 'Sundial', 'Westerly', 'Kestrel', 'Marigold', 'Longview', 'Cobalt', 'Fernhill', 'Harbor', 'Signal', 'Tandem', 'Oak & Iron', 'Lowercase', 'Parallel', 'Driftwood', 'Meridian Park', 'Silver Birch'], b: ['Labs', 'Studio', 'Partners', 'Analytics', 'Legal', 'Capital', 'Robotics', 'Architects', 'Media', 'Health', 'Energy', 'Logistics', 'Design', 'Software', 'Research', 'Insurance', 'Biotech', 'Consulting', 'Travel', 'Foods'] },
  lab: { a: ['Halden', 'Curie Row', 'North Star', 'Blackwood', 'Aster', 'Bellwether', 'Quill', 'Orchard Lane'], b: ['Laboratory', 'Institute', 'Research'] },
  cafe: { a: ['Second Pour', 'The Early Bird', 'Saffron & Rye', 'Tin Kettle', 'Plum Street', 'Little Harbor', 'Morning Table', 'The Copper Spoon', 'Fig & Barley', 'Corner Window', 'Salt Bakery', 'Green Apron'], b: ['Café', 'Kitchen', 'Coffee', 'Eatery'] },
  shop: { a: ['Loom & Thread', 'Field Notes Goods', 'Velvet Room', 'Ottoline', 'Pine & Co.', 'Marlowe Lane', 'Sable', 'The Hat Box', 'Lark', 'Indigo Row', 'Weekend Supply', 'Maison Petal', 'Bluebird Books', 'Form & Vessel'], b: [''] },
  restaurant: { a: ['The Long Table', 'Ember & Ash', 'Olive & Thyme', 'Casa Luna', 'The Brass Fork', 'Jade Garden', 'Little Lisbon', 'Smoke & Salt', 'Paper Crane', 'Nonna Pia'], b: [''] },
  arcade: { a: ['Pixel Palace', 'High Score', 'Coin Drop', 'Turbo Town', 'Extra Life'], b: [''] },
  jazz: { a: ['The Low Note', 'Midnight Blue', 'Brass & Bourbon', 'The Night Owl', 'Cellar Door'], b: [''] },
  bowling: { a: ['Rolling Thunder', 'Tenpin Social', 'The Seventh Frame', 'Gutter Club'], b: [''] },
  club: { a: ['Club Nocturne', 'Basement Sun', 'The Blue Hour', 'Room 909', 'Velvet Static'], b: [''] },
  theatre: { a: ['The Marigold', 'The Old Vine', 'Lantern', 'The Halcyon'], b: ['Theater', 'Playhouse'] },
  ballroom: { a: ['The Crystal Room', 'Magnolia Hall', 'The Gilded Room', 'Moonlight Hall'], b: [''] },
  cinema: { a: ['The Aurora', 'Lumen', 'The Starling', 'Paradise Row', 'The Velvet'], b: ['Cinema', 'Picture House'] },
};
function bizName(o) {
  const B = BIZ[o.type] || BIZ[catOf(o.type)]; if (!B) return '';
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
const seatMap = new Uint8Array(4096);
function takeSeat(p, u) { const W = u.who, n = W.length; for (let k = 0; k < n; k++) seatMap[W[k].seat] = 1; let i = 0; while (seatMap[i]) i++; for (let k = 0; k < n; k++) seatMap[W[k].seat] = 0; p.seat = i; W.push(p); }
function setIn(p, id) { leaveSpot(p); const u = G.objs[id]; p.st = IN; p.at = id; p.f = u.f; p.x = u.x + u.w / 2; takeSeat(p, u); }
function setOut(p) { leaveSpot(p); p.st = OUT; p.at = 0; }
function leaveSpot(p) { if (p.st === IN && p.at) { const u = G.objs[p.at]; if (u) { const i = u.who.indexOf(p); if (i >= 0) u.who.splice(i, 1); } } p.at = 0; }
function lobbyPoint(x) { // the door closest to where someone is going, or coming from
  const Ls = doorLobbies(); if (!Ls.length) return null; let L = Ls[0], bd = Infinity; if (x == null) L = pick(Ls); else for (const o of Ls) { const d = Math.max(0, o.x - x, x - o.x - o.w); if (d < bd) { bd = d; L = o; } }
  return { f: L.f, x: x == null ? L.x + .5 + Math.random() * (L.w - 1) : clamp(x + rand(-16, 16), L.x + .5, L.x + L.w - .5), id: L.id };
}

function startTrip(p, destId) {
  if (p.dead) return;
  if (p.st === WALK || p.st === WAIT || p.st === RIDE || p.st === STAIRS) { sched(G.tick + 12, p, destId); return; }
  if (destId && !G.objs[destId]) { if (p.kind !== 'visitor') return; destId = 0; }
  if (destId && p.kind !== 'guard' && shut(G.objs[destId])) { if (p.st === OUT) { if (p.kind === 'visitor') p.dead = true; return; } if (p.at === destId) return; destId = 0; }
  if (destId && p.st === IN && p.at === destId) return;
  if (!destId && p.st === OUT) { if (p.kind === 'visitor') p.dead = true; else if (p.checkout && !quiet) finishOut(p); return; } // a hotel guest who is out when it is time to check out does not come back for it
  const wasIn = p.st === IN ? p.at : 0;
  if (p.st === OUT) {
    let e = null;
    if (p.car) { const pk = G.objs[p.car]; if (pk) { e = { f: pk.f, x: pk.x + Math.random() * pk.w }; earn(priceOf(pk), pk, false); } }
    if (!e && p.air && padOk()) e = { f: padFloor(), x: G.pad.x + 3 + Math.random() * 6 };
    if (!e) e = metroPoint(p, true);
    if (!e) { const u = destId && G.objs[destId]; e = lobbyPoint(u ? u.x + u.w / 2 : null); }
    if (!e) { noAccess(p, destId); return; }
    p.f = e.f; p.x = p.ox = e.x; p.fresh = true;
  } else { leaveSpot(p); }
  let tf, tx;
  if (destId) { const u = G.objs[destId]; tf = u.f; tx = u.x + 0.5 + Math.random() * (u.w - 1); }
  else {
    let e = null;
    if (p.car) { const pk = G.objs[p.car]; if (pk) e = { f: pk.f, x: pk.x + Math.random() * pk.w }; }
    if (!e && p.air && p.vip && padOk() && route(p.f, padFloor())) { e = { f: padFloor(), x: G.pad.x + 6 }; HOOK.event({ k: 'chopper', vip: 1 }); }
    if (!e) e = metroPoint(p);
    if (!e) e = lobbyPoint(p.x);
    if (!e) { finishOut(p); return; }
    tf = e.f; tx = e.x;
  }
  const legs = route(p.f, tf, isCrew(p));
  if (!legs) {
    if (wasIn) { setIn(p, wasIn); }
    if (destId) noAccess(p, destId); else { recordTrip(p, 120); finishOut(p); }
    return;
  }
  p.dest = destId; p.legs = legs; p.li = 0; p.fx = tx; p.waitT = 0; p.wm = 0; p.fl = 0; p.atT = false; p.t0 = G.tick;
  active.add(p); advance(p);
}
function noAccess(p, destId) {
  const u = G.objs[p.home] || G.objs[destId];
  if (u && u.ev != null) { u.noAccess = G.tick; u.ev += (0 - u.ev) * 0.15; }
  if (p.kind === 'visitor' || p.kind === 'thief' || (p.kind === 'guest' && !destId)) { if (p.st === IN) setOut(p); p.dead = true; }
}
function advance(p) {
  if (!p.mv) { p.mv = true; movers.push(p); }
  for (let guard = 0; guard < 6; guard++) {
    if (p.li >= p.legs.length) {
      if (Math.abs(p.x - p.fx) > 0.8) { p.st = WALK; p.tx = p.fx; return; }
      arrive(p); return;
    }
    const leg = p.legs[p.li];
    if (!p.atT) {
      const t = pickTransport(p, leg);
      if (!t) { if (!quiet && p.again !== srev) { p.again = srev; reroute(p); return; } failTrip(p); return; }
      p.tid = t.id; p.atT = true;
      const tx = t.x + 1.5;
      if (Math.abs(p.x - tx) > 0.8) { p.st = WALK; p.tx = tx; return; }
      p.x = tx;
    }
    const t = G.objs[p.tid];
    if (!t) { p.atT = false; continue; }
    if (t.type === 'stairs' || t.type === 'escal') { const e = t.type === 'escal'; p.st = STAIRS; p.timer = p.climb = e ? 2 : 4; if (!e) p.waitT += 3; if (++p.fl > 4) p.waitT += 8; p.sx = p.x; return; }
    if (!quiet && !(serves(t, p.f) && serves(t, leg.to))) { p.again = srev; reroute(p); return; } // it stopped going there while they were on their way
    const q = t.q[p.f] || (t.q[p.f] = { u: [], d: [] });
    (leg.to > p.f ? q.u : q.d).push(p); t.nq++; t.cl = null;
    p.st = WAIT; p.qT = G.tick; p.qTo = leg.to; p.sid = t.id; return;
  }
  failTrip(p);
}
function reroute(p) { // the way there has changed: work it out again from here
  const L = p.legs && p.legs.length ? route(p.f, p.legs[p.legs.length - 1].to, isCrew(p)) : null; p.st = WALK; p.atT = false; if (!L) { failTrip(p); return; } p.legs = L; p.li = 0; advance(p);
}
function letOff(s) { // an elevator that no longer stops where its riders are going lets them out there; anyone waiting for such a stop finds another way
  const off = [], lost = [];
  for (const c of s.cars) { if (c.pass.some(p => !serves(s, p.qTo))) c.pass = c.pass.filter(p => serves(s, p.qTo) || (off.push(p), false)); if (c.target != null && !serves(s, c.target)) c.target = null; }
  for (const k in s.q) { const q = s.q[k], here = serves(s, +k); for (const w of ['u', 'd']) if (q[w].length && !(here && q[w].every(p => serves(s, p.qTo)))) q[w] = q[w].filter(p => { if (here && serves(s, p.qTo)) return true; p.waitT += G.tick - p.qT; lost.push(p); return false; }); }
  if (!off.length && !lost.length) return 0; s.nq = 0; s.cl = null; for (const k in s.q) s.nq += s.q[k].u.length + s.q[k].d.length;
  for (const p of off) { p.f = p.qTo; p.x = s.x + 1.5; p.li++; p.atT = false; p.st = WALK; advance(p); } for (const p of lost) { p.again = srev; reroute(p); } return off.length + lost.length;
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
    if (isCrew(p) || p.kind === 'thief') { crewArrive(p, u); return; }
    if (noRoom(p, u)) { turnAway(p, u); return; } if (!quiet && isFun(u.type)) noteGuest(p, u);
    if (T.price && p.home !== u.id) { earn(isFun(u.type) ? Math.round(priceOf(u) * stocked() * fedWell(u) * cellar(u) * perk(u, 'pay') * (fameHas(3) ? 1.1 : 1)) : priceOf(u), u, Math.random() < 0.3); if (isFun(u.type)) u.seen = (u.seen || 0) + 1; }
    if (isCat(u, 'hotel') && p.home === u.id && !u.paid) { u.paid = true; earn(Math.round(priceOf(u) * perk(u, 'pay') * (fameHas(2) ? 1.1 : 1)), u, true); }
    if (p.vip) vipSeen(p, u);
    else if (p.kind === 'visitor') { if (!p.evU) G.visN++; p.evU = u.id; const V = VENUE[u.type], s = V ? V.stay : p.stay, t = G.tick + (p.gala ? randInt(...p.stay) : randInt(s[0], s[1])); sched(t, p, nextStop(p, u, t)); }
    recordTrip(p);
  } else { recordTrip(p); finishOut(p); }
}
function finishOut(p) {
  active.delete(p); setOut(p);
  if (p.kind === 'visitor') { p.dead = true; if (p.vip) verdict(p); }
  if (p.vip && p.checkout) verdict(p);
  if (p.kind === 'thief') thiefGone(p);
  if (p.kind === 'guest' && p.checkout) {
    p.dead = true; const u = G.objs[p.home];
    if (u) { u.people = u.people.filter(x => x !== p); if (u.names) u.names = u.names.filter(n => n !== p.name); if (!u.people.length) { u.occ = false; u.paid = false; u.names = null; checkedOut(u); } }
  }
}
function recordTrip(p, extra = 0) {
  const u = G.objs[p.home] || G.objs[p.dest] || G.objs[p.evU];
  if (!u || u.ev == null) return;
  const w = (p.waitT || 0) + extra;
  const score = clamp(100 - w * 1.1, 0, 100);
  u.ev += (score - u.ev) * (p.kind === 'visitor' ? 0.05 : 0.15); if (!quiet) noteTrip(u, p, w);
}
function noteTrip(u, p, w) { // for the screens: tw, the average wait lately; ts, the elevator that kept them longest; tb, things are better than the rating shows
  u.tw = u.tw == null ? w : u.tw + (w - u.tw) * .25; u.tm = (u.tm || 0) * .92; if ((p.wm || 0) >= u.tm && p.ws) { u.tm = p.wm; u.ts = p.ws; } u.tb = 100 - u.tw * 1.1 > u.ev + 8 || (u.strikes && rating(u) >= leaveLine(u)) ? 1 : 0;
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
  const q = s.q[f]; if (!q || c.pass.length >= capOf(s)) return false;
  if (c.dir > 0 && q.u.length) return true;
  if (c.dir < 0 && q.d.length) return true;
  if (!c.pass.length && (q.u.length || q.d.length)) return true;
  return false;
}
function carTick(s, c) {
  c.prev = c.pos; if (G.halt > G.tick || s.jam) return; // no power, a safety check, or broken
  if (c.dwell > 0) { c.dwell--; return; }
  if (!s.nq && !c.pass.length) { c.dir = 0; c.target = null; if (s.rest) { const to = s.rest > 0 ? s.top : Math.max(0, s.bot), d = to - c.pos, k = speedOf(s); if (d) c.pos += clamp(d, -k, k); } return; }
  const cap = capOf(s), pace = speedOf(s);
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
      while (list.length && c.pass.length < cap) {
        const p = list.shift(); s.nq--; s.cl = null; p.waitT += (G.tick - p.qT) * (cosy(f) ? .5 : HOOK.rider() === s.id ? .7 : 1); if (!quiet) waited(p, s); p.st = RIDE; c.pass.push(p); did = true;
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
  for (let i = 0; i < pace; i++) {
    const nf = c.pos + c.dir;
    if (nf > s.top || nf < s.bot) { c.dir = -c.dir; break; }
    c.pos = nf;
    for (const p of c.pass) p.f = nf;
    if (shouldStop(s, c, nf)) break;
  }
}
function toggleStop(s, f) { // an elevator can pass by floors it isn't needed on
  const L = new Set(s.skip || []); if (L.has(f)) L.delete(f); else { let n = 0; for (let g = s.bot; g <= s.top; g++) if (g !== f && serves(s, g)) n++; if (n < 2) { toast('An elevator needs at least two stops', 'bad'); return false; } L.add(f); }
  s.skip = [...L]; invalidate(); if (!L.has(f)) return true;
  const out = []; for (const k in s.q) for (const w of ['u', 'd']) s.q[k][w] = s.q[k][w].filter(p => { if (+k !== f && p.qTo !== f) return true; p.waitT += G.tick - p.qT; out.push(p); return false; });
  for (const c of s.cars) { c.pass = c.pass.filter(p => p.qTo !== f || (out.push(p), false)); if (c.target === f) c.target = null; }
  s.nq = 0; s.cl = null; for (const k in s.q) s.nq += s.q[k].u.length + s.q[k].d.length; for (const p of out) { p.st = WALK; failTrip(p); }
  for (const p of [...active]) if (p.tid === s.id && p.atT && p.st === WALK) { p.atT = false; advance(p); }
  return true;
}
function waited(p, s) { const w = G.tick - p.qT; s.wt[0] += w; s.wt[1]++; if (w > (p.wm || 0)) { p.wm = w; p.ws = s.id; } }
function giveUpSweep() {
  if (G.halt > G.tick) return;
  for (const s of shafts()) if (s.nq) for (const k in s.q) {
    const q = s.q[k];
    for (const list of [q.u, q.d]) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        if (G.tick - p.qT > 240) { list.splice(i, 1); s.nq--; s.cl = null; p.waitT += G.tick - p.qT; if (!quiet) waited(p, s); failTrip(p); }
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
  const cafes = count('foodhall') ? [...objsOf('cafe'), ...objsOf('foodhall'), ...objsOf('foodhall')] : objsOf('cafe'), shops = objsOf('shop');
  if (p.kind === 'worker' && wd < 5) {
    ev.push([H(rand(7.4, 9)), u.id]);
    if (cafes.length && Math.random() < 0.5) { const t = H(rand(11.75, 12.6)); ev.push([t, pick(cafes).id], [t + randInt(150, 260), u.id]); }
    const go = Math.random() < .12 && nightOut(d0, 17, 18.8);
    if (go) ev.push(go, [go[0] + randInt(300, 700), 0]); else ev.push([H(rand(17, 18.8)), 0]);
  } else if (p.kind === 'resident') {
    const mine = u.fam && HOOK.famPlan(p, u, d0, wd); if (mine) return mine;
    if (Math.random() < .18) { const go = nightOut(d0, 20.6, 21.5); if (go) ev.push(go, [go[0] + randInt(300, 620), u.id]); }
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
  G.ledger.days.unshift({ day: d, inc: G.ledger.inc, exp: G.ledger.exp, gift: G.ledger.gift || 0, n: G.ledger.n || 0 });
  G.ledger.days.length = Math.min(G.ledger.days.length, 14);
  let hs = 0, hn = 0; for (const o of allObjs()) if (o.occ && o.ev != null) { hs += rating(o); hn++; }
  G.hist.push([d, Math.round(G.money), G.pop, G.ledger.inc, G.ledger.exp, hn ? Math.round(hs / hn) : 0, G.visN, Math.round(G.fame)]);
  if (G.hist.length > 240) G.hist.splice(0, G.hist.length - 240);
  G.ledger.inc = G.ledger.exp = G.ledger.gift = G.ledger.n = 0;
  if (!quiet) for (const s of shafts()) { s.wy = s.wt; s.wt = [0, 0]; }
  // upkeep
  const up = upkeep(); if (up) spend(up);
  lifeDay(d, wd); HOOK.daily(d, wd);
  // weekly rent
  if (wd === 0) {
    let rent = 0, fees = 0;
    for (const o of allObjs()) { if (!o.occ) continue; const home = isCat(o, 'condo'); if (!home && !(isCat(o, 'office') && (quiet || !(o.due > d)))) continue; if (!home) { const v = rating(o); o.loy = clamp((o.loy || 0) + (v >= 80 ? 1 : v < 60 ? -1 : 0), 0, 5); } const r = home ? feeOf(o) : rentOf(o); home ? fees += r : rent += r; o.earned = (o.earned || 0) + r; }
    if (rent + fees) { G.money += rent + fees; G.ledger.inc += rent + fees; toast(`Weekly rent collected: ${[rent ? `${fmt(rent)} from offices` : '', fees ? `${fmt(fees)} in service charges from homes` : ''].filter(Boolean).join(' and ')}`, '', { k: 'coins', q: 1 }); }
    { const v = objsOf('vault').some(u => !shut(u) && accessible(u)) ? valuables() * VAULT_FEE : 0; if (v) { earn(v, objsOf('vault')[0]); toast(`The Vault took in ${fmt(v)} from the people upstairs`, '', { k: 'coins', q: 1 }); } }
    if (fameHas(5)) { earn(SPONSOR); toast(`Sponsors paid ${fmt(SPONSOR)} to have their name on a world famous tower`, '', { k: 'coins', q: 1 }); }
  }
  // tenant reviews
  for (const o of allObjs()) {
    if ((!isCat(o, 'office') && !isCat(o, 'condo')) || !o.occ) continue;
    const score = rating(o); if (!quiet && (wd === 0 || wd === 6) && isCat(o, 'office')) continue; // yesterday they were closed
    if (score < leaveLine(o)) { o.strikes++; if (o.strikes >= 3 && !HOOK.dear(o)) vacate(o, o.tw > 30 ? 'the commute got to be too much' : isCat(o, 'office') && !o.tier ? 'the rent was too high for what they got' : 'they were unhappy for too long'); }
    else o.strikes = 0;
  }
  if (G.auto) { apPrices(); HOOK.pilotDay(d); }
  for (const p of people) if (!p.dead) scheduleOrApply(p, planPerson(p, d * TPD, wd), false);
  people = people.filter(p => !p.dead);
  save();
}
function noisePenalty(u) {
  const home = isCat(u, 'condo'); if (!home && !isCat(u, 'hotel')) return 0;
  if (u.nr === srev) return u.nz; // worked out again only after something is built
  let n = 0; const at = (f, x, k) => { const c = cell(f, x), t = c > 0 && G.objs[c].type; if (t) n = Math.max(n, (LOUD[t] || 0) * k * (1 - .25 * (LINE_OF[t] === 'night' && G.objs[c].up || 0)), home && k === 1 && (t === 'cafe' || t === 'cinema' || t === 'shop') ? 15 : 0); };
  at(u.f, u.x - 1, 1); at(u.f, u.x + u.w, 1); for (let i = 0; i < u.w; i++) { at(u.f - 1, u.x + i, .8); at(u.f + 1, u.x + i, .8); }
  u.nr = srev; return u.nz = Math.round(n);
}
function accessible(u) { return doorLobbies().length > 0 && route(0, u.f) !== null; }
function vacate(u, why) {
  const who = u.fam && u.fam.m.length > 1 && u.fam.n ? `The ${u.fam.n} family` : '';
  for (const p of u.people) killPerson(p);
  u.people = []; u.names = null; u.fam = undefined; u.occ = false; u.strikes = 0; u.ev = 70; u.paid = false; u.soldFor = 0; u.due = u.loy = 0; rev++;
  toast(`${isCat(u, 'office') && u.biz ? u.biz : who || TYPES[u.type].name + ' owners'} on ${flName(u.f)} moved out: ${why}.`, 'warn', { k: 'home', id: u.id });
  u.biz = '';
}
function moveIn(u) {
  const T = TYPES[u.type]; u.occ = true; u.ev = 72; u.strikes = 0; u.tw = u.ts = u.tm = u.tb = undefined; rev++;
  if (isCat(u, 'office')) { u.nth = (u.nth || 0) + 1; u.biz = bizName(u); }
  const kind = isCat(u, 'office') ? 'worker' : 'resident';
  const h = (G.tick % TPD) / TPH, wd = dow();
  u.names = null; const names = (kind === 'resident' && HOOK.household(u)) || roomNames(u, T.cap);
  for (let i = 0; i < names.length; i++) {
    const p = makePerson(kind, u.id, names[i]); u.people.push(p); if (u.fam) p.m = u.fam.m[i];
    if (kind === 'worker') {
      if (wd < 5 && h < 15) { sched(G.tick + randInt(30, 300), p, u.id); sched(dayStart() + Math.round(rand(17, 18.8) * TPH), p, 0); }
    } else sched(G.tick + randInt(30, 500), p, u.id);
  }
  if (isCat(u, 'condo')) { const pr = homePrice(u), kin = u.fam && u.fam.m.length > 1 && u.fam.n; u.soldFor = pr; homeBuyers(); G.hn++; earn(pr, u, true); toast(kin ? `The ${u.fam.n} family bought the ${T.name.toLowerCase()} on ${flName(u.f)} for ${fmt(pr)}` : `${T.name} on ${flName(u.f)} sold for ${fmt(pr)}`, '', { k: 'home', id: u.id, q: G.pop > 60, big: kin && u.fam.m.length > 2 && today() - toldMove >= 2 && (toldMove = today()) }); }
}
let toldMove = -9;
function homeBuyers() { // how many homes were sold since Monday, and how many the city buys in a week at the full price
  const w = Math.floor(today() / 7); if (G.hw !== w) { G.hw = w; G.hn = 0; } return { sold: G.hn, full: 12 + 10 * G.stars };
}
function homePrice(u) { // what a buyer pays today: when more homes come up for sale than there are buyers for, every one brings a little less
  const { sold, full } = homeBuyers(); return Math.round(priceOf(u) * HOOK.homes() * (fameHas(4) ? 1.1 : 1) * (sold < full ? 1 : Math.max(.5, 1 - .02 * (sold - full + 1))) / 100) * 100;
}
function signLease(u) { // a new office pays its first week when it signs, and then every Monday from the week after
  moveIn(u); if (quiet || !isCat(u, 'office')) return; const r = priceOf(u); u.due = today() + 7; earn(r, u, true); signed.push([u, r]);
}
let signed = [];
function tellSigned() {
  const L = signed.filter(([u]) => G.objs[u.id] === u && u.occ); signed = []; if (!L.length) return; const [u] = L.sort((a, b) => b[1] - a[1])[0], sum = L.reduce((a, q) => a + q[1], 0);
  toast(L.length === 1 ? `${u.biz} signed for the ${TYPES[u.type].name.toLowerCase()} on ${flName(u.f)} and paid ${fmt(sum)} for the first week` : `${u.biz} and ${L.length - 1} more signed today and paid ${fmt(sum)} for their first week`, '', { k: 'office', id: u.id, q: G.pop > 60 });
}
const bookAt = (u, t) => clamp(suits(u) * (0.3 + 0.1 * G.stars + G.fame / 400 + (rating(u) - 60) / 150) * DEMAND[t] * (TYPES[u.type].demand || 1), 0.05, 0.95); // how likely a hotel room is to be booked tonight, at a price
function bookBest(u) { let to = u.tier || 0, b = bookAt(u, to) * PRICE_MULT[to] * 1.08; for (const t of [0, 1, 2]) { const v = bookAt(u, t) * PRICE_MULT[t]; if (v > b) { to = t; b = v * 1.08; } } return to; } // the price that brings in the most over many nights
function hourly(h) {
  const wd = dow();
  // leasing
  if (h >= 6 && h <= 22) {
    const sf = 1 + 0.25 * (G.stars - 1);
    for (const u of allObjs()) {
      if ((!isCat(u, 'office') && !isCat(u, 'condo')) || u.occ || shut(u)) continue;
      if (!accessible(u)) { u.noAccess = G.tick; continue; }
      const pr = (isCat(u, 'office') ? 0.12 : 0.08) * sf * (fameHas(1) ? 1.25 : 1) * (rating(u) / 70) * DEMAND[u.tier] * (TYPES[u.type].demand || 1);
      if (Math.random() < pr) { signLease(u); if (!quiet && !G.began) { G.began = G.tick; if (!G.sc) HOOK.first(u); } }
    }
    if (signed.length) tellSigned();
  }
  // hotel bookings
  if (h === 16) {
    const cafes = objsOf('cafe');
    for (const u of catObjs('hotel')) {
      if (u.occ || u.dirty || shut(u)) continue;
      if (!accessible(u)) { u.noAccess = G.tick; continue; }
      const pr = bookAt(u, u.tier);
      if (Math.random() >= (G.ev && G.ev.k === 'convention' ? .98 : pr)) continue;
      u.occ = true; u.paid = false; u.people = []; u.names = null;
      const gn = roomNames(u, TYPES[u.type].cap);
      for (let i = 0; i < TYPES[u.type].cap; i++) {
        const p = makePerson('guest', u.id, gn[i]); u.people.push(p);
        const tin = G.tick + randInt(30, 5 * TPH); sched(tin, p, u.id);
        if (cafes.length && Math.random() < 0.4) { const tc = Math.max(tin + 200, dayStart() + 19 * TPH); sched(tc, p, pick(cafes).id); sched(tc + randInt(200, 330), p, u.id); }
        else if (Math.random() < .35) { const go = nightOut(dayStart(), 20, 21.6); if (go && go[0] > tin + 150) { sched(go[0], p, go[1]); sched(go[0] + randInt(300, 700), p, u.id); } }
        hpush({ t: dayStart() + TPD + Math.round(rand(7, 10.5) * TPH), p, to: 0, checkout: true });
      }
    }
  }
  if (!quiet) for (const s of shafts()) letOff(s);
  visitors(h, wd);
  lifeHour(h);
  people = people.filter(p => !p.dead || active.has(p));
  updatePop();
  checkStars();
  autopilot(h);
  if (h % 6 === 0) save();
}
function updatePop() {
  let n = 0;
  for (const u of allObjs()) if (u.occ && TYPES[u.type] && TYPES[u.type].cap) n += u.fam ? u.fam.m.length : TYPES[u.type].cap;
  G.pop = n;
}
function checkStars() {
  const next = G.stars + 1; if (!STAR_REQS[next]) return;
  if (STAR_REQS[next].every(r => r[1](G) >= r[2])) {
    G.stars = next;
    const un = Object.entries(TYPES).filter(([, t]) => t.star === next && !(quiet && t.late)).map(([, t]) => t.name)
      .concat(Object.values(SHAFTS).filter(t => t.star === next).map(t => t.name), next === 2 ? ['Escalator'] : []);
    toast(`★ Skyward is now a ${next}-star tower!` + (un.length ? ' Unlocked: ' + un.join(', ') : ''), 'big', { k: 'star', big: 1 });
    HOOK.stars(next);
    if (next === 5 && !G.won) { G.won = true; HOOK.win(); }
  }
}

// ---------- tick ----------
function fastForward(n) { // exactly the same rules as step(), jumping over the stretches when nobody is moving
  const end = G.tick + n;
  while (G.tick < end) {
    if (!active.size) { const t = Math.min(end, (Math.floor(G.tick / TPH) + 1) * TPH, heap.length ? heap[0].t : Infinity); if (t - 1 > G.tick) { const n = t - 1 - G.tick; for (const s of shafts()) for (const c of s.cars) { const go = s.rest ? (s.rest > 0 ? s.top : Math.max(0, s.bot)) - c.pos : 0, k = speedOf(s) * Math.max(0, n - c.dwell); c.pos += clamp(go, -k, k); c.dwell = 0; c.prev = c.pos; c.dir = 0; c.target = null; } G.tick = t - 1; } }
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
    if (e.run) { e.run(); continue; }
    if (e.p.dead) continue;
    if (e.checkout) e.p.checkout = true;
    startTrip(e.p, e.to);
  }
  let on = 0; for (let i = 0; i < movers.length; i++) { // people who set off during this very tick join at the end
    const p = movers[i]; p.ox = p.x; if (p.dead || (p.st !== WALK && p.st !== STAIRS)) { p.mv = false; continue; } movers[on++] = p;
    if (p.st === WALK) {
      const d = p.tx - p.x, k = p.run ? WALK_STEP * 2 : WALK_STEP;
      if (Math.abs(d) <= k) { p.x = p.tx; if (p.li >= p.legs.length) { if (Math.abs(p.x - p.fx) <= 0.8) arrive(p); } else advance(p); }
      else p.x += Math.sign(d) * k;
    } else if (p.st === STAIRS) {
      if (--p.timer <= 0) { const leg = p.legs[p.li]; p.f = leg.to; p.li++; p.atT = false; advance(p); }
    }
  }
  movers.length = on;
  for (const s of shafts()) {
    if (s.still && !s.nq && G.tick & 31) continue; // every car stands empty, and nobody is calling
    let still = true; for (const c of s.cars) { carTick(s, c); if (c.pass.length || c.dwell || c.pos !== c.prev) still = false; } s.still = still;
  }
  if (G.tick % 30 === 0) giveUpSweep();
}

// ---------- building ----------
const tooTall = () => `The city's height limit is ${G.top} floors${G.stars < 3 || HOOK.busy('permit') ? '' : '. Goals has a permit for more'}`, offLot = () => 'That is not our land';
function invalidate() { waysOld = true; ix = null; rev++; srev++; HOOK.changed(); }
function checkUnit(type, f, x) {
  const T = TYPES[type]; const w = T.w;
  if (G.stars < T.star) return { ok: false, why: `Needs ${T.star}★` };
  if (T.maxF && f > T.maxF) return { ok: false, why: T.maxF === -1 ? `${T.name} goes in the basement` : `${T.name} needs floor B${-T.maxF} or deeper` };
  if (type === 'metro' && count('metro')) return { ok: false, why: 'One Subway Station is enough' };
  if (type === 'vault' && count('vault')) return { ok: false, why: 'One Vault is enough' };
  if (type === 'lab' && count('lab') >= labMax()) return { ok: false, why: `There is work for ${labMax() === 1 ? 'one lab' : labMax() + ' labs'} now. ${G.stars < 5 ? 'The next star' : G.rank < 4 ? 'A new title' : 'No more'} ${G.stars < 5 || G.rank < 4 ? 'brings another' : 'are needed'}` };
  { const r = f < 0 && buriedAt(f, x, w, T.h || 1); if (type === 'relic' ? !r || r.f !== f || r.x !== x : r) return { ok: false, why: r ? `${RELICS[r.k].was} is buried here. Only an Exhibit fits` : 'An Exhibit goes where something is buried in the rock' }; }
  if (['office', 'condo', 'hotel'].includes(catOf(type)) && f < 1 && !T.maxF) return { ok: false, why: 'Build this on floor 1 or higher' };
  if (T.minF && f < T.minF) return { ok: false, why: `${T.name} needs floor ${T.minF}+` };
  if (type === 'garden' && f < 50) return { ok: false, why: 'Sky Garden needs floor 50+' };
  if (f < MINF || f > MAXF || x < G.lotL || x + w > G.lotR) return { ok: false, why: offLot(x, w) };
  const h = T.h || 1; if (f < 0 && f + h > 0) return { ok: false, why: `It is ${FLOORS[h]} tall, so start on B${h} or deeper` };
  if (f + h - 1 > G.top) return { ok: false, why: tooTall() };
  let slabs = 0; const held = f < 0 ? h - 1 : 0; // the row that has to rest on something: the lowest one, or the highest below ground
  for (let r = 0; r < h; r++) for (let i = 0; i < w; i++) {
    const c = cell(f + r, x + i);
    if (!roomFits(c, f + r, x + i)) return { ok: false, why: r ? `Space is taken: it is ${FLOORS[h]} tall` : 'Space is taken' };
    if (c === 0) { if (r === held && !supported(f + r, x + i)) return { ok: false, why: f < 0 ? 'Dig from the top down' : 'Needs floor below' }; slabs++; }
  }
  const cost = T.cost + slabs * SLAB_COST;
  if (cost > G.money) return { ok: false, why: 'Not enough money', cost };
  return { ok: true, cost };
}
function placeUnit(type, f, x) {
  const r = checkUnit(type, f, x); if (!r.ok) { toast(r.why, 'bad'); return null; }
  const h = tallOf(type); spend(r.cost); if (f < 0) for (let g = f + h - 1; g >= f; g--) dig(g, [...Array(TYPES[type].w).keys()].map(i => x + i).filter(q => !cell(g, q)));
  const u = addObj({ type, f, x, w: TYPES[type].w, tier: defTier(type), ...(h > 1 ? { h } : {}) }); if (type === 'relic') { const q = relics().find(q => q.f === f && q.x === x); if (q) q.id = u.id; }
  for (let g = f; g < f + h; g++) for (let i = 0; i < u.w; i++) setCell(g, x + i, u.id);
  staffUp(u); G.ledger.n = (G.ledger.n || 0) + 1; if (G.goal && G.goal.k === 'build') { G.goal.c++; if (rec) { rec.goal = G.goal; rec.n = (rec.n || 0) + 1; } }
  invalidate(); updatePop(); checkStars();
  return u;
}
function checkRange(kind, f, x1, x2) { // floor slab or lobby drag
  const a = Math.max(G.lotL, Math.min(x1, x2)), b = Math.min(G.lotR - 1, Math.max(x1, x2));
  if (kind === 'lobby' && (f < 0 || f % 10)) return { ok: false, why: 'Lobbies go on the ground floor, or on 10, 20, 30…' };
  if (f < MINF || f > MAXF) return { ok: false, why: 'Out of bounds' };
  if (f > G.top) return { ok: false, why: tooTall() };
  let cells = [];
  if (kind === 'lobby') {
    for (let x = a; x <= b; x++) { const c = cell(f, x); if (isShaftId(c) && lobbyAt(f, x) < 0) continue; if (c !== 0 && c !== -1) return { ok: false, why: 'Space is taken' }; if (f && !supported(f, x)) return { ok: false, why: 'Needs floor below' }; cells.push(x); }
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
  else { for (const x of r.cells) setCell(f, x, -1); dig(f, r.cells); }
  invalidate();
}
function checkShaft(type, x, f1, f2) {
  const S = SHAFTS[type]; const bot = Math.min(f1, f2), top = Math.max(f1, f2);
  if (G.stars < S.star) return { ok: false, why: `Needs ${S.star}★` };
  if (x < G.lotL || x + 3 > G.lotR || bot < MINF || top > MAXF) return { ok: false, why: offLot() };
  if (top > G.top) return { ok: false, why: tooTall() };
  if (top - bot < 1) return { ok: false, why: 'Drag up or down to span floors' };
  if (top - bot + 1 > spanOf(type)) return { ok: false, why: `Max ${S.span} floors — use Express or transfer` };
  for (let f = bot; f <= top; f++) for (let i = 0; i < 3; i++) { if (!takesShaft(cell(f, x + i))) return { ok: false, why: 'Space is taken' }; }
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
  for (let f = r.bot; f <= r.top; f++) holdFloor(s, f);
  invalidate();
}
function checkStairs(f, x, type = 'stairs') {
  if (type === 'escal' && G.stars < 2) return { ok: false, why: 'Needs 2★' };
  if (x < G.lotL || x + 3 > G.lotR || f < MINF || f + 1 > G.top) return { ok: false, why: 'Out of bounds' };
  for (let i = 0; i < 3; i++) {
    const c = cell(f, x + i); if (c !== 0 && !freeForShaft(c)) return { ok: false, why: 'Space is taken' };
    if (c === 0 && !supported(f, x + i)) return { ok: false, why: 'Needs floor below' };
    if (!cell(f + 1, x + i)) return { ok: false, why: 'Build the floor above first' };
  }
  if (flightCost(type) > G.money) return { ok: false, why: 'Not enough money' };
  return { ok: true, cost: flightCost(type) };
}
function placeStairs(f, x, type = 'stairs') {
  const r = checkStairs(f, x, type); if (!r.ok) { toast(r.why, 'bad'); return null; }
  spend(r.cost); const s = addObj({ type, f, x, w: 3 });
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
    for (let f = o.bot; f <= o.top; f++) for (let i = 0; i < 3; i++) if (cell(f, o.x + i) === id) setCell(f, o.x + i, lobbyAt(f, o.x + i));
    for (const p of stuck) { p.st = WALK; failTrip(p); }
  } else for (let g = o.f; g <= topOf(o); g++) for (let i = 0; i < o.w; i++) if (cell(g, o.x + i) === id) { const s = o.type !== 'lobby' && shaftAt(g, o.x + i); setCell(g, o.x + i, s ? s.id : o.type === 'stairs' || o.type === 'escal' ? lobbyAt(g, o.x + i) : -1); }
  delete G.objs[id];
  HOOK.removed(o);
  invalidate(); updatePop(); if ((o.hurt || o.jam) && !quiet) HOOK.mended(o); // the last damaged room can go this way too
  // anyone heading here re-routes on their next leg; people on stairs finish the flight
  for (const p of [...active]) if (p.tid === id && p.st !== STAIRS) { p.atT = false; advance(p); }
}
const buyOut = o => o && isCat(o, 'condo') && o.occ && o.soldFor || 0; // what the owners of a sold home want before they leave
function removeRoom(id) { // by the player's own hand: a sold home has to be bought back first
  const o = G.objs[id], c = buyOut(o); if (!o) return false; if (c > G.money) { toast(`The owners want ${fmt(c)} to move out`, 'bad'); return false; } if (c) spend(c); demolish(id); return true;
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
  if (f > MAXF || f < MINF) return toast('Out of bounds', 'bad'); if (f > G.top) return toast(tooTall(), 'bad');
  if (s.top - s.bot + 2 > spanOf(s.type)) return toast(`Max ${S.span} floors for this elevator`, 'bad');
  for (let i = 0; i < 3; i++) { if (!takesShaft(cell(f, s.x + i))) return toast('Space is taken', 'bad'); }
  if (dir < 0 && f > 0) for (let i = 0; i < 3; i++) if (!cell(f - 1, s.x + i)) return toast('Needs floor below', 'bad');
  if (G.money < S.perFloor) return toast('Not enough money', 'bad');
  spend(S.perFloor);
  holdFloor(s, f);
  if (dir > 0) s.top = f; else { s.bot = f; s.f = f; } s.cl = null;
  invalidate(); if (!quiet) letOff(s); // an express gives up its old end stop when it grows
}


// ---------- drag to fill, and undo ----------
// Rooms repeat sideways and upward from where the drag starts.
function planFill(type, fA, xA, fB, xB) {
  const T = TYPES[type], w = T.w, h = T.h || 1, dirX = xB < xA ? -1 : 1;
  const nx = 1 + Math.floor(Math.abs(xB - xA) / w);
  const fs = []; for (let f = fA; fB < fA ? f >= fB : f <= fB; f += fB < fA ? -h : h) fs.push(f);
  fs.sort((p, q) => Math.abs(p) - Math.abs(q));
  const planned = new Set(), list = []; let cost = 0, okN = 0, why = '';
  for (const f of fs) for (let i = 0; i < nx; i++) {
    const x = xA + dirX * i * w;
    let r = checkUnit(type, f, x), c = r.cost || 0;
    if (!r.ok && (r.why === 'Needs floor below' || r.why === 'Dig from the top down')) { // maybe held up by an earlier room in this drag
      let good = true, slabs = 0; const held = f > 0 ? 0 : h - 1;
      for (let g = 0; g < h && good; g++) for (let k = 0; k < w; k++) { const F = f + g, v = cell(F, x + k), below = f > 0 ? F - 1 : F + 1;
        if (v !== 0) { if (roomFits(v, F, x + k)) continue; good = false; break; } // a bare floor, or an elevator that will pass in front
        if (g === held && !supported(F, x + k) && !planned.has(below * 1000 + x + k)) { good = false; break; } slabs++; }
      if (good) r = { ok: true, cost: c = T.cost + slabs * SLAB_COST };
    }
    if (r.ok && cost + c > G.money) r = { ok: false, why: 'Not enough money' };
    if (r.ok) { cost += c; okN++; for (let g = 0; g < h; g++) for (let k = 0; k < w; k++) planned.add((f + g) * 1000 + x + k); } else why = why || r.why;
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
  const mine = new Set(r.cells.map(([f, x]) => f * 1000 + x)); // (x stays well inside a thousand)
  const own = new Set(r.ids), newer = c => c > 0 && G.objs[c] && !own.has(c) && !isLobby(c); // built here since, by hand or by autopilot
  for (const [f, x, old] of r.cells) if (old === 0) { const dep = f >= 0 ? f + 1 : f - 1; if ((cell(dep, x) && !mine.has(dep * 1000 + x)) || newer(cell(f, x))) { undoStack.pop(); toast('Too late to undo: something is built on top of it now', 'bad'); return false; } }
  undoStack.pop();
  for (const id of r.ids) demolish(id);
  for (let i = r.cells.length - 1; i >= 0; i--) { const [f, x, old] = r.cells[i]; if (newer(cell(f, x)) && cell(f, x) !== old) continue; setCell(f, x, old > 0 && !G.objs[old] ? -1 : old); }
  G.money += r.cost; G.ledger.exp = Math.max(0, G.ledger.exp - r.cost); if (r.goal && G.goal === r.goal) G.goal.c = Math.max(0, G.goal.c - r.n);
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
  // on the lots next door, once they are ours; drop: how much lower than the city's limit they stay
  { name: 'far west tower', L: -20, R: 7, wings: [[-20, -7], [0, 7]], ex: -3, loc: [-6], drop: 24 },
  { name: 'far east tower', L: 112, R: 139, wings: [[112, 119], [126, 139]], ex: 120, loc: [123], drop: 34 },
  { name: 'west annex', L: -48, R: -21, wings: [[-48, -35], [-28, -21]], ex: -31, loc: [-34], drop: 48 },
  { name: 'east annex', L: 140, R: 167, wings: [[140, 147], [154, 167]], ex: 148, loc: [151], drop: 58 },
  { name: 'west twin', L: -96, R: -49, wings: [[-96, -78], [-68, -49]], ex: -77, loc: [-74, -71], drop: 30 }, // as wide as the main tower, and nearly as tall
  { name: 'east twin', L: 168, R: 215, wings: [[168, 186], [196, 215]], ex: 187, loc: [190, 193], drop: 44 },
  { name: 'west gate', L: -144, R: -97, wings: [[-144, -126], [-116, -97]], ex: -125, loc: [-122, -119], drop: 120 },
  { name: 'east gate', L: 216, R: 263, wings: [[216, 234], [244, 263]], ex: 235, loc: [238, 241], drop: 150 },
];
let myBlocks = [], blocksFor = '';
function blocks() { const k = G.lotL + '|' + G.lotR; if (k !== blocksFor) { blocksFor = k; myBlocks = BLOCKS.filter((B, i) => !i || (B.L >= G.lotL && B.R < G.lotR)); } return myBlocks; }
const blockLimit = B => { const down = B.drop || (B === BLOCKS[2] ? 12 : B === BLOCKS[1] ? 3 : 0); return Math.round(Math.max(G.top - (G.top < 75 ? down * G.top / 75 : down), Math.min(24, G.top * .4))); }; // a mountain range, not a wall
// What autopilot is free to choose. pilot.js holds the named strategies and improves these numbers with experience.
const PLAN0 = {
  c1: .3, c2: .3, c3: .3, c4: .25,        // share of homes to aim for at 1, 2, 3 and 4+ stars (offices take what is left)
  h2: .2, h3: .2, h4: .2,                 // share of hotel rooms from 2 stars on
  v1: 0, v2: .04, v3: .06, v4: .06,       // share of places to go out: cafés, arcades, clubs, theaters
  show: .45,                              // change a film or play once its pull has dropped this far
  deep: 3,                                // how many basement levels to put to work
  save: .7,                               // this close to the people a star needs, start saving for the big things it asks for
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
function findTop(B) { let t = -1; for (let f = 0, on = true; on && f <= MAXF; f++) { on = false; for (let x = B.L; x <= B.R && !on; x++) on = !!cell(f, x); if (on) t = f; } return t; } // nothing floats, so the first empty floor is the end
const towerTop = () => Math.max(0, blockTop(BLOCKS[0]));
const inJar = k => G.jar && (!k || G.jar.k === k) ? G.jar.n : 0; // what is put aside for something big (see the savings jar)
const spare = () => G.money - plan().res * 1000 - inJar(), purse = k => spare() + inJar(k); // money for everyday building, and for the big thing the jar is for
// One thing at a time: what the card says comes next gets its turn. Until then nothing else of any size is bought, unless there is money for both.
const wished = new Map(); let turn = null; // everything autopilot wanted and could not pay for this hour; what goes first, since when
function afford(n, what) { if (spare() <= n) return saveFor(n, what); if (!turn || turn.what === what || spare() - n >= turn.cost) return true; if (turn.side + n < turn.cost * .1) { turn.side += n; return true; } wished.set(what, n); return false; } // small things may take a tenth of it, all together
function takeTurns() { // at the end of the hour: stay with the same thing while it is still wanted, for three days at most
  const c = turn && today() - turn.day < 3 ? wished.get(turn.what) : 0; if (c) turn.cost = Math.round(c); else turn = apNote && apNote.k === 'save' ? { what: apNote.what, cost: apNote.cost, day: today(), side: 0 } : null;
  if (turn && (!apNote || apNote.k === 'save')) apNote = { k: 'save', cost: turn.cost, what: turn.what };
}
function apLog(msg) { toast('Autopilot: ' + msg.charAt(0).toLowerCase() + msg.slice(1), 'auto'); }
function unlockedOf(cat, f) {
  return Object.keys(TYPES).filter(t => TYPES[t].cat === cat && !TYPES[t].maxF && TYPES[t].star <= G.stars && (!TYPES[t].minF || f >= TYPES[t].minF) && !(quiet && TYPES[t].late));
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
let leaving = null; // rooms about to make way, for a makeover that is still being planned
function headroom(t, f, x) { // is there space above for a tall room? Autopilot also keeps the floors for sky lobbies clear
  const h = tallOf(t); if (h < 2) return true; if (f > 0 && f + h - 1 > G.top) return false;
  for (let r = 1; r < h; r++) { if (f > 0 && (f + r) % 30 === 0) return false; for (let i = 0; i < TYPES[t].w; i++) { const c = cell(f + r, x + i); if (!roomFits(c, f + r, x + i) && !(leaving && leaving.has(c))) return false; } } return true;
}
const gardenSpot = () => { // a wide, empty, high spot kept free for the Sky Garden
  const [ra] = BLOCKS[0].wings[1];
  for (let f = 50; f <= G.top; f++) { let ok = true; for (let i = 0; i < 20; i++) if (cell(f, ra + i) !== -1) { ok = false; break; } if (ok && headroom('garden', f, ra)) return f; }
  return 0;
};
const forGarden = f => { if (count('garden')) return false; const g = gardenSpot(); return g ? f >= g && f < g + tallOf('garden') : headroom('garden', f, BLOCKS[0].wings[1][0]); }; // is the east wing of this floor kept for it?
const ROOM_NAMES = { office: 'offices', condo: 'homes', hotel: 'hotel rooms', fun: 'places to go out' };
function market() { // how much of each kind there is, and how much of it stands empty
  const m = { all: 0, office: 0, condo: 0, hotel: 0, fun: 0, no: 0, nc: 0, vo: 0, vc: 0 };
  for (const u of allObjs()) { const c = u.f > 0 && TYPES[u.type] && (TYPES[u.type].cat || (isFun(u.type) && u.type !== 'garden' && u.type !== 'observatory' && 'fun')); if (!c) continue; m[c] += u.w * hOf(u); m.all += u.w * hOf(u); if (c === 'office') { m.no++; if (!u.occ) m.vo++; } else if (c === 'condo') { m.nc++; if (!u.occ) m.vc++; } }
  return m;
}
function nextKind(m = market()) { // the kind furthest below its share, leaving out kinds nobody is taking up
  const p = plan(), st = Math.min(4, G.stars), c = p['c' + st], h = st > 1 ? p['h' + st] : 0, v = p['v' + st], all = m.all + 1;
  if (st >= 2 && !m.hotel) return 'hotel'; // 3 stars asks for one
  if (climbing()) return m.nc && m.vc / m.nc < .2 ? 'condo' : 'office';
  const gap = { office: Math.max(.04, 1 - c - h - v) - m.office / all, fun: v > .01 ? v - m.fun / all : -9, condo: c - m.condo / all, hotel: h - m.hotel / all };
  if (m.no >= 6 && m.vo / m.no >= p.slack) gap.office = -9; if (m.nc >= 4 && m.vc / m.nc >= p.slack) gap.condo = -9; if (st < 2) gap.hotel = -9;
  const k = Object.keys(gap).sort((a, b) => gap[b] - gap[a])[0]; return gap[k] < -1 ? null : k;
}
const floorKind = () => nextKind() || 'office';
// how much autopilot likes having the first one of each; every further one counts for less
const FUN = { theatre: 15, aquarium: 14, club: 12, ballroom: 11, cinema: 11, bowling: 9, arcade: 7, restaurant: 7, shop: 4, cafe: 3 };
function has(f, a, b, test) { for (let x = a; x <= b; x++) { const c = cell(f, x); if (c > 0 && TYPES[G.objs[c].type] && test(G.objs[c].type)) return true; } return false; }
const sleeps = t => TYPES[t].cat === 'condo' || TYPES[t].cat === 'hotel';
function fillFun(a, b, f, out) { // a good mix of places to go, keeping loud ones away from anyone asleep
  let cash = spare() * .55, x = a; const full = h2full(), have = {}, // a full tower knows by now what sells here
    quiet = has(f - 1, a, b, sleeps) || has(f + 1, a, b, sleeps); for (const t in FUN) have[t] = count(t) + out.filter(o => o[0] === t).length;
  for (;;) {
    let best = null, bv = 0; for (const t in FUN) { const T = TYPES[t]; if (T.star > G.stars || T.cost > cash || have[t] >= 2 + towerTop() / 14 || x + T.w - 1 > b || (quiet && LOUD[t]) || !headroom(t, f, x)) continue; const v = FUN[t] / (1 + have[t] * .8) / Math.sqrt(T.w) * rand(.75, 1.25) * (full && sells[t] || 1); if (v > bv) { bv = v; best = t; } }
    if (!best) break; out.push([best, x]); have[best]++; cash -= TYPES[best].cost; x += TYPES[best].w;
  }
  fillWing(x, b, 'office', f, out);
}
function guardGap() { // the middle of the longest stretch of floors with no guard close by
  const L = objsOf('guard'); let best = 0, len = 3; for (let f = 1, a = 0, top = towerTop(); f <= top + 1; f++) { const on = f <= top && !L.some(o => Math.abs(o.f - f) <= 8); if (on && !a) a = f; if (!on && a) { if (f - a > len) { len = f - a; best = (a + f - 1) >> 1; } a = 0; } } return best;
}
function wanted(f) { // staff rooms the tower should have by now, most pressing first. f: the floor being planned, if there is one
  const out = [], st = G.stars; if (st < 2) return out; const rooms = countCat('hotel');
  if (rooms > 10 && count('clean') < Math.ceil(rooms / 70)) out.push('clean');
  if ((st >= 3 || reach() > 450) && (f ? !objsOf('guard').some(o => Math.abs(o.f - f) < 15) : guardGap())) out.push('guard');
  if (st >= 3 && !count('clinic')) out.push('clinic'); if (st >= 3 && count('suite') < (st >= 5 ? 2 : 1)) out.push('suite'); return out; // a VIP needs somewhere to sleep
}
function fillStaff(a, b, out, f) { for (const t of wanted(f)) if (!out.some(o => o[0] === t) && a + TYPES[t].w - 1 <= b) { out.push([t, a]); a += TYPES[t].w; } return a; }
function fillKind(a, b, kind, f, out) {
  if (kind === 'fun') { if (f <= 4 && plan()['v' + Math.min(4, G.stars)] >= .15 && a === BLOCKS[0].wings[0][0]) a += 3; fillFun(a, b, f, out); return; } // leaves a gap for escalators
  if (kind !== 'office' && (has(f - 1, a, b, t => LOUD[t]) || has(f + 1, a, b, t => LOUD[t]))) kind = 'office'; // nobody wants to sleep next to a nightclub
  fillWing(a, b, kind, f, out);
}
function floorPlan(B, f) { // for a floor that is completely open
  const out = [], [[la, lb], [ra, rb]] = B.wings, main = B === BLOCKS[0];
  if (main && f === 1) { out.push(['cafe', la]); fillWing(la + 12, lb, 'office', f, out); if (G.stars >= 2) for (let i = 0; i < 3; i++) out.push(['shop', ra + i * 6]); return { out, kind: 'shops and a café' }; }
  let kind = floorKind(B, f), right = kind, label = ROOM_NAMES[kind];
  if (!main && f === 1) { out.push(['cafe', B === BLOCKS[1] ? la : ra]); fillWing(B === BLOCKS[1] ? ra : la, B === BLOCKS[1] ? rb : lb, 'office', f, out); return { out, kind: 'a café and offices' }; }
  let wish = main && !quiet && HOOK.wish(f); if (wish && !headroom(wish, f, ra)) wish = '';
  if (wish) { out.push([wish, ra]); right = null; label += ` and ${/^[aeiou]/i.test(TYPES[wish].name) ? 'an' : 'a'} ${TYPES[wish].name}`; }
  else if (main && f >= 52 && forGarden(f)) { right = null; label += ', with a wing kept free for a Sky Garden'; }
  else if (main && G.stars >= 3 && !count('cinema') && !rooted() && headroom('cinema', f, ra) && (quiet || spare() > TYPES.cinema.cost * 1.3 || reach() > STAR_REQS[4][0][2] * .55)) { if (kind === 'condo') { kind = 'office'; label = ROOM_NAMES.office; } out.push(['cinema', ra]); right = null; label += ' and a cinema'; }
  const la2 = fillStaff(la, lb, out, f); fillKind(la2, lb, kind, f, out);
  if (right) fillKind(ra, rb, right, f, out);
  return { out, kind: label };
}
function patchPlan(B, f, runs) { // for a floor that already has something on it
  const out = [], kind = floorKind(B, f), main = B === BLOCKS[0], ra = B.wings[1][0]; let cafe = !count('cafe'), cinema = main && G.stars >= 3 && !count('cinema') && !rooted(), shops = needShop(f) || (main && f === 1 && G.stars >= 2) ? 3 - count('shop') : 0;
  for (let [a, b] of runs) {
    if (main && f >= 52 && a === ra && b - a >= 19 && forGarden(f)) continue; // room for a Sky Garden
    if (cafe && b - a >= 11) { out.push(['cafe', a]); a += 12; cafe = false; }
    if (cinema && b - a >= 15 && headroom('cinema', f, a)) { out.push(['cinema', a]); a += 16; cinema = false; }
    while (shops > 0 && b - a >= 5) { out.push(['shop', a]); a += 6; shops--; }
    if (b >= a) a = fillStaff(a, b, out, f);
    fillKind(a, b, kind, f, out);
  }
  return { out, kind: ROOM_NAMES[kind] };
}
const needShop = f => f > 1 && G.stars >= 2 && !count('shop') && !usable(BLOCKS[0], 1, []).length;

const colFree = (x, a, b) => { for (let f = a; f <= b; f++) for (let i = 0; i < 3; i++) if (!freeForShaft(cell(f, x + i))) return false; return true; };
const colOver = (x, a, b) => { for (let f = a; f <= b; f++) for (let i = 0; i < 3; i++) if (!takesShaft(cell(f, x + i))) return false; return true; }; // the same, but in front of rooms if it has to be
const near = (B, s) => s.x >= B.L - 3 && s.x <= B.R + 1;
const canReach = (s, f) => s.top >= f || (f - s.bot < spanOf(s.type) && colOver(s.x, s.top + 1, f));
function siteFor(B, type, bot, top, avoid = -9) { // a free column for a new elevator, close to the middle of the block
  const xs = []; for (let x = Math.max(G.lotL, B.L - 3); x <= Math.min(G.lotR - 3, B.R + 1); x++) xs.push(x); xs.sort((p, q) => Math.abs(p - B.loc[0]) - Math.abs(q - B.loc[0]));
  const L = [...(type === 'express' ? [B.ex, ...B.loc.slice(1)] : B.loc), ...xs], find = free => L.find(x => Math.abs(x - avoid) > 2 && free(x, bot, top) && (bot <= 0 || (cell(bot - 1, x) && cell(bot - 1, x + 1) && cell(bot - 1, x + 2)))), x = find(colFree) ?? find(colOver); return x == null ? -1 : x;
}
function reachPlan(B, f) { // what it takes for elevators to serve floor f, or null when nothing can
  const zb = zoneBot(f), jobs = [], top = blockTop(B), all = shafts(); let cost = 0; if (zb > 0 && G.stars < 2) return null;
  const need = (type, bot) => {
    const S = SHAFTS[type], hi = Math.max(f, Math.min(top, bot + spanOf(type) - 1)), pref = type === 'express' ? B.ex : B.loc[0];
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
  if (B === BLOCKS[0] && ((f === 1 && G.stars < 2) || (f >= 50 && gardenSpot() && forGarden(f)))) r = r.filter(q => q[0] < ra); // kept for boutiques, or for the Sky Garden
  return r.filter(([a, b]) => b - a >= 5);
}
const openWas = new Map(), duds = new Map(); let openKey = ''; // duds: floors where nothing could be done today
function openFloor(B) { // the lowest floor that still needs work; the answer holds until something is built
  const k = srev + '|' + G.stars + '|' + G.top; if (k !== openKey) { openKey = k; openWas.clear(); } let r = openWas.get(B); if (r === undefined) openWas.set(B, r = findOpen(B)); return r;
}
function findOpen(B) {
  const top = blockTop(B); if (top < 0) return null;
  for (let f = 1; f <= Math.min(G.top, top + 1); f++) {
    if (duds.get(B.L + '|' + f) === today()) continue; let bare = false; if (f <= top) for (let x = B.L; x <= B.R && !bare; x++) bare = cell(f, x) === 0 && supported(f, x);
    if (f <= top && !bare && !usable(B, f, []).length) continue;
    const rt = reachPlan(B, f); if (!rt) continue; const runs = usable(B, f, rt.cols); if (bare || runs.length) return { f, rt, runs, fresh: f > top };
  }
  return null;
}
function buildFloor(B, { f, rt, runs, fresh }) {
  const open = openRuns(B, f, rt.cols), whole = B.wings.every(([a, b]) => open.some(r => r[0] === a && r[1] === b));
  const todo = whole && !needShop(f) && (f === 1 || count('cafe')) ? floorPlan(B, f) : patchPlan(B, f, runs);
  const where = `floor ${f}${B === BLOCKS[0] ? '' : ' of the ' + B.name}`; let slabs = todo.out.reduce((a, [t]) => a + (tallOf(t) - 1) * TYPES[t].w, 0); for (let x = B.L; x <= B.R; x++) if (cell(f, x) === 0) slabs++;
  if (!afford(rt.cost + slabs * SLAB_COST + todo.out.reduce((a, [t]) => a + TYPES[t].cost, 0), where)) return false;
  if (!todo.out.length && !slabs && !rt.cost) { duds.set(B.L + '|' + f, today()); openWas.delete(B); return false; }
  if (checkRange('floor', f, B.L, B.R).ok) placeRange('floor', f, B.L, B.R);
  ensureShafts(rt, f);
  for (const [t, x] of todo.out) if (checkUnit(t, f, x).ok) opening(placeUnit(t, f, x));
  invalidate();
  if (apNote && apNote.what === where) apNote = null; if (todo.out.length) apLog(`${fresh ? 'Built' : 'Filled in'} ${where}: ${todo.kind}`);
  return true;
}
const PKEYS = { office: 'po', condo: 'pc', hotel: 'ph' };
function opening(u) { if (u && !held(u.type) && priced(u.type) && u.type !== 'parking') u.tier = clamp(Math.round(plan()[PKEYS[catOf(u.type)] || 'pf']), 0, 2); return u; }
let served = -1;
function apServe() { // rooms nobody can get to
  if (served === srev) return; let short = false;
  for (const B of blocks()) for (let f = 1, top = blockTop(B); f <= top; f++) {
    if (shafts().some(s => near(B, s) && s.bot <= f && s.top >= f) || (f === 1 && flights().some(s => s.f === 0 && near(B, s)))) continue;
    let rooms = false; for (let x = B.L; x <= B.R && !rooms; x++) { const c = cell(f, x), o = c > 0 && G.objs[c]; rooms = !!(o && TYPES[o.type] && o.f === f); } if (!rooms) continue; // the upper part of a tall room needs no elevator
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
    for (let i = 0; i < 3; i++) if (count('shop') < 3 && checkUnit('shop', 1, ra + i * 6).ok && afford(TYPES.shop.cost, 'a boutique')) { opening(placeUnit('shop', 1, ra + i * 6)); apLog('Opened a boutique on 1F'); }
  }
  // a basement garage with stairs up to the lobby
  if (G.stars >= 3 && count('parking') < 2 && afford(200000, 'a parking garage')) {
    for (let i = 0; i < 2; i++) if (count('parking') < 2) { const u = digFor('parking'); if (u) apLog(`Opened a parking garage on ${flName(u.f)}`); }
  }
  // below ground: recycling, and later the subway with escalators up to the street
  if (G.stars >= 3 && (!count('recycle') || trashRoom() < reach() * 1.12) && count('parking') >= 2 && afford(TYPES.recycle.cost + 40000, 'a recycling center') && (digFor('recycle', [-6, -7, -8, -9]) || digFor('recycle') || (!quiet && clearBelow('recycle')))) apLog('Opened a recycling center in the basement');
  if (G.stars >= 4 && !count('metro') && purse('metro') >= TYPES.metro.cost + 200000 && (digFor('metro', [-6, -7, -8, -9]) || digFor('metro') || digFor('metro', [-10, -11, -12]) || clearBelow('metro'))) { paidJar('metro'); apLog('Dug down to the subway. Trains start running today'); }
  apBelow();
  // escalators through the busy low floors
  if (G.stars >= 2 && spare() > ESCAL_COST) for (let f = 0; f <= 3; f++) if (!flights().some(s => s.f === f && near(M, s)) && (has(f + 1, M.L, 54, isFun)) && checkStairs(f, M.L, 'escal').ok) { placeStairs(f, M.L, 'escal'); apLog(`Put in an escalator to ${flName(f + 1)}`); break; }
  if (h2full()) skyLobby();
  // staff rooms still missing once there are no more floors to add
  if (h2full() && wanted().length && afford(300000, TYPES[wanted()[0]].name.toLowerCase())) { const t = wanted()[0], g = t === 'guard' ? guardGap() : 0, f = t && clearWing(Math.max(2, g - 6), TYPES[t].w, g ? g + 6 : undefined); if (f && checkUnit(t, f, ra).ok) { placeUnit(t, f, ra); apLog(`Opened ${TYPES[t].name.toLowerCase()} on ${flName(f)}`); } }
  if (G.stars >= 5 && !count('observatory') && towerTop() >= 68 && purse('observatory') >= TYPES.observatory.cost + 300000) { const f = clearWing(65, 18, undefined, tallOf('observatory')); if (f && checkUnit('observatory', f, ra).ok) { opening(placeUnit('observatory', f, ra)); paidJar('observatory'); apLog(`Opened the observatory on ${flName(f)}`); } }
  if (G.stars >= 4 && !G.pad && purse('pad') >= PAD.cost + 100000) { const x = padSpot(); if (x != null && placePad(x)) { paidJar('pad'); apLog(`Put a helipad on the roof, ${flName(padFloor())}`); } }
  { const V = G.visit, W = V && wishShare(V) < 1 && wishOf(V), t = W && W[3]; if (W && TYPES[t] && TYPES[t].star <= G.stars && t !== 'lobby') { // what tomorrow's VIP is hoping for
    const old = (t === 'cinema' ? venues() : NONE).find(u => SHOWS[u.type] && u.type !== 'club' && !shut(u)); if (old) { if (spare() > SHOWS[old.type].cost[0] * 2 && newShow(old)) apLog(`Booked a new ${SHOWS[old.type].word} for ${V.n}`); }
    else if (spare() > TYPES[t].cost * 1.15) { const need = t === 'rink' && !good('bowling') ? 'bowling' : t === 'clean' && !count('clinic') ? 'clinic' : t; const u = TYPES[need].cat || need === 'clinic' || need === 'clean' || need === 'guard' ? null : digFor(need); if (u) apLog(`Opened ${anA(TYPES[need].name)} ${TYPES[need].name.toLowerCase()} on ${flName(u.f)} for ${V.n}`); } } }
  // keep things running
  apRepairs();
  for (const u of venues()) if (u.show && u.show.f < plan().show && !shut(u)) { const big = spare() > 25 * SHOWS[u.type].cost[1]; if (spare() > 6 * SHOWS[u.type].cost[0] && newShow(u, big)) apLog(`Booked a new ${SHOWS[u.type].word}: ${u.show.t}`); }
  // big amenities on a full tower: use the reserved wing, or clear a high one
  const top = towerTop();
  if (G.stars >= 4 && !count('garden') && top >= 50 && purse('garden') >= TYPES.garden.cost + 200000) {
    let f = gardenSpot();
    if (!f && h2full()) f = clearWing(50, 20, undefined, tallOf('garden'));
    if (f && checkUnit('garden', f, ra).ok) { placeUnit('garden', f, ra); paidJar('garden'); apLog(`Opened the Sky Garden on ${flName(f)}`); }
  }
  if (G.stars >= 3 && !count('cinema') && !rooted() && h2full() && afford(TYPES.cinema.cost + 200000, 'a cinema')) {
    const f = clearWing(2, 16, undefined, tallOf('cinema')); if (f && checkUnit('cinema', f, ra).ok) { placeUnit('cinema', f, ra); apLog(`Opened a cinema on ${flName(f)}`); }
  }
  if (!quiet) HOOK.extras();
}
// The basement of the main tower: rooms on both sides of a gap kept for escalators (61) and an elevator (64).
const restful = (t, f, x) => { const w = TYPES[t].w, by = LOUD[t] ? sleeps : sleeps(t) ? k => !!LOUD[k] : null; return !by || !(has(f, x - 1, x + w, by) || has(f - 1, x, x + w - 1, by) || has(f + tallOf(t), x, x + w - 1, by) || (tallOf(t) > 1 && has(f + 1, x - 1, x + w, by))); }; // nobody sleeps next to a nightclub
const spots = new Map(); let spotsRev = '';
const forMetro = (t, f, h) => f <= -5 && f + h - 1 >= -6 && t !== 'metro' && !count('metro'); // B5 and B6 are kept free until the subway is in, since five stars need it
function spotBelow(t, floors) { // where one would fit under the tower, earth that still has to be dug included: [block, floor, column], or null. Nothing is built yet
  const M = BLOCKS[0], w = TYPES[t].w, h = tallOf(t), fs = (floors || [0, 1, 2, 3, 4, 5, 6, 7].slice(0, h > 1 ? 8 : 6).map(i => Math.min(TYPES[t].maxF || -1, -h) - i)).filter(f => f >= MINF && f + h <= 0);
  const k = srev + '|' + G.stars; if (k !== spotsRev) { spotsRev = k; spots.clear(); } const key = t + fs; let S = spots.get(key); if (S !== undefined) return S; S = null;
  const wide = (G.stars >= 5 || rooted()) && t !== 'metro', at = (f, x) => { for (let i = 0; i < w; i++) { if (!cell(0, x + i)) return false; for (let r = 0; r < h; r++) if (!roomFits(cell(f + r, x + i), f + r, x + i)) return false; } return !buriedAt(f, x, w, h) && restful(t, f, x); };
  for (const B of wide ? blocks() : [M]) { if (B !== M && blockTop(B) < (rooted() ? 0 : 1)) continue; // under the main tower first, then under the ones next to it
    const xs = []; for (let x = B.L; x + w - 1 <= B.R; x++) if (B !== M || x + w <= 61 || x >= 67) xs.push(x); xs.sort((a, b) => Math.abs(a + w / 2 - 62) - Math.abs(b + w / 2 - 62)); // close to the elevators
    for (const f of fs) { if (forMetro(t, f, h)) continue; const x = xs.find(x => at(f, x)); if (x != null) { S = [B, f, x]; break; } } if (S) break; }
  spots.set(key, S); return S;
}
const wayTo = (x, w) => { const [a, b] = BLOCKS[0].wings; return [Math.min(x, a[1] + 1), Math.max(x + w - 1, b[0] - 1)]; }; // from a room to the elevators: the rest stays rock
function digFor(t, floors) {
  const S = spotBelow(t, floors); if (!S) return null; const [, f, x] = S, [a, b] = wayTo(x, TYPES[t].w);
  for (let g = -1; g >= f; g--) { const r = checkRange('floor', g, a, b); if (r.ok) placeRange('floor', g, a, b); else if (r.why === 'Not enough money') return null; }
  if (!checkUnit(t, f, x).ok) return null; const u = opening(placeUnit(t, f, x)); if (u && t !== 'power' && t !== 'dock') linkDown(f); return u;
}
function linkDown(f) { // a way to get to a basement floor: escalators for the first three, an elevator below that
  if (route(0, f)) return; const M = BLOCKS[0], xs = [61, 64]; for (let x = M.L; x <= M.R - 2; x++) xs.push(x);
  if (f >= -3) { for (let g = f; g < 0; g++) if (!route(g, g + 1)) { let x = xs.find(x => checkStairs(g, x, 'escal').ok), t = 'escal'; if (x == null) { t = 'stairs'; x = xs.find(x => checkStairs(g, x).ok); } if (x != null) placeStairs(g, x, t); } return; }
  const s = shafts().find(s => s.type === 'elev' && s.bot < 0 && s.top >= 0 && near(M, s)); if (s) { while (s.bot > f) { const b = s.bot; extendShaft(s, -1); if (s.bot === b) break; } return; }
  xs.unshift(64); const x = xs.find(x => colFree(x, f, 0) && checkShaft('elev', x, f, 0).ok) ?? xs.find(x => checkShaft('elev', x, f, 0).ok); if (x != null) placeShaft('elev', x, f, 0);
}
const rooted = () => plan().deep > 10; // for Deep roots the basement is the point, and the tower on top pays for it
const nBelow = t => objsOf(t).filter(u => u.f < 0).length, eateries = () => count('cafe') + count('restaurant') + count('foodhall');
const vacantBelow = t => { const L = objsOf(t); return L.filter(u => !u.occ).length > 2 + L.length * .25; };
const LAY = [[-1, -2, -3, -4], [-5, -6, -7, -8, -9], [-10, -11, -12, -13, -14, -15]], podMax = () => [0, 0, 0, 2, 4, 6][G.stars] * (rooted() ? 2 : 1);
function tidyBelow() { // labs and capsule hotels past what the tower has use for make way, three a night, the ones outside their own layer first. Empty levels at the bottom are filled in again
  for (const [t, max] of [['lab', labMax()], ['pods', podMax()]]) { const n = count(t) - max; if (n <= 0) continue; const L = objsOf(t).filter(u => !u.mine && !HOOK.dear(u)).sort((a, b) => (athome(a) ? 1 : 0) - (athome(b) ? 1 : 0) || (a.occ ? 1 : 0) - (b.occ ? 1 : 0) || b.f - a.f).slice(0, Math.min(3, n));
    for (const u of L) { emptied.add(u.f); demolish(u.id); } if (L.length) return apLog(`Closed ${t === 'lab' ? L.length === 1 ? 'a spare lab' : L.length + ' spare labs' : L.length === 1 ? 'a spare capsule hotel' : L.length + ' spare capsule hotels'}. The tower had more than it needs`); }
  let n = 0; for (let f = MINF; f < -1; f++) { const X = []; let used = flights().some(s => s.f === f || s.f === f - 1); for (let x = G.lotL; x < G.lotR && !used; x++) { const c = cell(f, x); if (c === -1) X.push(x); else used = c > 0 && !isShaftId(c); } if (used || (X.length && !emptied.has(f))) break; if (X.length) { for (const x of X) setCell(f, x, 0); emptied.delete(f); n++; } }
  if (n) { invalidate(); apLog(`Filled in ${n === 1 ? 'an empty level' : n + ' empty levels'} at the bottom`); }
}
const emptied = new Set(); // levels autopilot closed something on
function belowWants(deep) { // what would do well underground now, the most useful first: [room, floors to try]. Every kind has a number that makes sense for a tower this size, and what is left stays rock
  const st = G.stars, v = plan()['v' + Math.min(4, st)], root = rooted(), shops = venues().length + count('cafe') + count('shop'), eat = eateries(), big = towerTop() > 40 && st >= 4, two = big && (root || v >= .1) ? 2 : 1, L = [], up = fullUpkeep(), garages = st >= 3 && count('parking') >= 2;
  const add = (t, n) => { // in its own layer first. A plan that does not dig deep yet takes what there is
    const T = TYPES[t]; if (n <= nBelow(t) || T.star > st || (quiet && T.late)) return; const h = tallOf(t), ok = f => f <= Math.min(T.maxF || -1, -h) && f >= -deep, F = LAY[SUITS[t]].filter(f => ok(f) && LAY[SUITS[t]].includes(f + h - 1));
    if (deep < 10) for (let f = -1; f >= -deep; f--) if (ok(f) && !F.includes(f)) F.push(f); if (F.length) L.push([t, F]); };
  if (towerTop() > 14) add('lab', labMax());
  if (shops >= 6) add('dock', Math.ceil((shops - 3) / 25)); if (eat >= (root ? 2 : 3)) add('farm', Math.ceil(eat / 12.5 - .2));
  if (G.pop > (root ? 180 : 350)) add('foodhall', count('metro') ? 2 : 1);
  if (garages || root) { add('jazz', two); for (const t of ['arcade', 'bowling']) add(t, root || v >= .1 || deep > 5 ? two : 0); }
  if (garages) { add('spa', root || countCat('hotel') >= 14 || v >= .15 ? 1 : 0); add('rink', root || v >= .1 || G.pop > 900 ? 1 : 0); add('club', root || v >= .1 || deep > 5 ? two : 0); add('parking', 4); add('power', up > 7000 ? clamp(Math.round(up / 2 / 14500), 1, 4) : 0); }
  if (garages && deep > 8) { add('vault', valuables() > 20 ? 1 : 0); add('cavern', G.fame > 20 || root ? 1 : 0); }
  if (garages) { add('restaurant', big ? 2 : 0); add('shop', big ? 4 : 0); if (root) for (const t of ['cinema', 'theatre', 'aquarium', 'ballroom']) add(t, count(t) ? 0 : 1); }
  if (deep >= 8 && allObjs().some(o => o.f <= -7 && TYPES[o.type]) && !objsOf('guard').some(o => o.f <= -4)) L.push(['guard', [-8, -7, -9, -10, -6]]);
  add('pods', podMax()); return L;
}
function apRepairs() { // the elevators first, then what people live and work in
  let n = 0, c = 0; for (const u of unpaid().sort((a, b) => (b.jam || 0) - (a.jam || 0) || (b.occ ? 1 : 0) - (a.occ ? 1 : 0))) { const k = repairCost(u); if (G.money * .8 > k && repair(u, true)) { n++; c += k; } }
  if (n) apLog(`Paid ${fmt(c)} to repair ${n === 1 ? 'the damage' : `the damage in ${n} places`}`); if (!quiet && !G.damp && G.quakes && spare() > dampCost() * 1.5) fitDampers();
}
function padSpot() { for (const full of [1, 0]) for (const B of blocks()) for (const x of [B.L + 2, B.R - 13, B.L, B.R - 11]) { const r = checkPad(x); if (r.ok && (!full || r.n >= PAD.w)) return x; } return null; }
let dugAt = -1;
const downThere = t => aRoom(t) + (/underground/i.test(TYPES[t].name) ? '' : ' underground'), aRoom = t => t === 'parking' ? 'a parking garage' : `${anA(TYPES[t].name)} ${TYPES[t].name.toLowerCase()}`, tellOpened = u => apLog(`Opened ${aRoom(u.type)} on ${flName(u.f)}`), dearBelow = t => TYPES[t].cost >= 6e5; // the dear ones come out of the savings jar
function apBelow() { // one more useful thing underground, as deep as the plan likes to go
  const deep = h2full() || G.stars >= 5 ? -MINF : Math.min(-MINF, Math.round(plan().deep)); if (G.stars < 2) return; // with nowhere left to go up, every plan goes down
  if (dugAt !== srev && spare() > 200000) { dugAt = srev; const cut = allObjs().find(o => o.f < 0 && TYPES[o.type] && o.type !== 'power' && o.type !== 'dock' && !route(0, o.f)); if (cut) linkDown(cut.f); }
  if (!quiet && G.stars >= 3 && count('parking') >= 2) { const q = nextRelic(); if (q && afford(q.cost * 1.2 + 90000, `digging out ${RELICS[q.k].it}`) && digOut(q.r)) { linkDown(q.f); return apLog(`Dug out ${RELICS[q.k].it} on ${flName(q.f)}. ${RELICS[q.k].gives} from now on`); } }
  if (!deep || (rooted() && !h2full())) return;
  const W = belowWants(deep), first = turn ? W.findIndex(([t]) => downThere(t) === turn.what) : -1; if (first > 0) W.unshift(...W.splice(first, 1)); // what the card named comes before the rest
  for (const [t, fs] of W) if (dearBelow(t) ? purse(t) >= TYPES[t].cost * 1.1 + 30000 : spotBelow(t, fs) && afford(TYPES[t].cost * (TYPES[t].cat ? 2 : 1.3) + 90000, downThere(t))) { const u = digFor(t, fs); if (u) { paidJar(t); return tellOpened(u); } }
}
let shareAt = -1, shareIs = 0; const DIG_SHARE = [0, .05, .15, .3, .45, .6]; // how much floor below ground for each one above, by stars: homes have to pay for the first of it
function belowShare() { if (shareAt !== srev) { shareAt = srev; let a = 0, b = 1; for (const o of allObjs()) if (TYPES[o.type] && o.type !== 'lobby') o.f < 0 ? a += o.w * hOf(o) : b += o.w * hOf(o); shareIs = a / b; } return shareIs; }
function nextDig() { // what the jar is for, for as long as it is wanted, or else the cheapest thing there is no money for yet
  const L = belowWants(rooted() || G.stars >= 5 ? -MINF : Math.round(plan().deep)).filter(([t, fs]) => !TYPES[t].cat && (rooted() || dearBelow(t)) && spotBelow(t, fs) && !(jarOff.get(t) > today()));
  return (G.jar && L.find(([t]) => t === G.jar.k)) || L.filter(([t]) => spare() < TYPES[t].cost * 1.1 + 30000).sort((a, b) => TYPES[a[0]].cost - TYPES[b[0]].cost)[0];
}
function digTurn() { // Deep roots: is it the basement's turn? true when something was built, undefined when the tower may rise
  if (climbing() || towerTop() < 4 || belowShare() > DIG_SHARE[G.stars]) return undefined;
  const L = belowWants(-MINF), big = L.filter(([t]) => !TYPES[t].cat), small = L.filter(([t]) => TYPES[t].cat), room = spare();
  for (const [t, fs] of big) if (purse(t) >= TYPES[t].cost * 1.1 + 30000) { const u = digFor(t, fs); if (u) { paidJar(t); tellOpened(u); return true; } }
  for (const [t, fs] of small) if (room > TYPES[t].cost + 60000) { const u = digFor(t, fs); if (u) { tellOpened(u); return true; } }
  if (belowShare() > .3 && rooted()) for (const B of blocks().slice(1, 3)) { const gap = groundGap(B); if (gap && gap * TYPES.lobby.perCell < room * .5 && widenLobby(B)) { apLog(`Broke ground on the ${B.name}, to dig wider`); return true; } }
  return undefined;
}
function fillCore() { // the strip behind the elevators is as good as any other
  if (coreAt === srev) return false; const kind = nextKind(), cat = kind === 'fun' || !kind ? 'office' : kind;
  for (const B of blocks()) for (let f = 1, top = blockTop(B), a = B.wings[0][1] + 1, b = B.wings[1][0] - 1; f <= top; f++) for (let x = a, s = -1; x <= b + 1; x++) {
    const c = x <= b ? cell(f, x) : null, on = c !== null && roomFits(c, f, x) && (c !== 0 || supported(f, x)); if (on && s < 0) s = x; if (on || s < 0) continue;
    const out = []; if (x - s >= 4) fillWing(s, x - 1, cat, f, out); s = -1; if (!out.length) continue; if (!afford(out.reduce((n, [t]) => n + TYPES[t].cost, 50000), `the space behind the elevators on ${flName(f)}`)) return false;
    let n = 0; for (const [t, q] of out) if (checkUnit(t, f, q).ok && opening(placeUnit(t, f, q))) n++; if (n) { apLog(`Used the space behind the elevators on ${flName(f)}`); return true; }
  }
  coreAt = srev; return false;
}
let coreAt = -1;
const climbing = () => G.stars === 4 && !count('garden') && towerTop() < 52 && reach() >= .9 * STAR_REQS[5][0][2]; // only height is missing: a Sky Garden needs floor 50
// The savings jar: one big thing at a time. A share of everything that comes in goes in, nothing else is paid out of it, and the rest of the money keeps building.
let jarDay = -2, jarSeen = 0; const jarOff = new Map(); // how much of today's income was counted, and what found no place to stand lately
function bigPlan() { // what the next star asks for first, or an elevator people badly need, then landmarks, then room to grow. s: the share of the income it gets
  const st = G.stars, L = []; if (liftFund) return { k: 'lift', cost: liftFund.cost, what: liftFund.what, s: 1 };
  if (st === 4 && reach() >= plan().save * STAR_REQS[5][0][2]) { if (!count('metro')) L.push({ k: 'metro', cost: TYPES.metro.cost + 200000, what: 'the subway station', s: .8 }); if (!G.pad) L.push({ k: 'pad', cost: PAD.cost + 100000, what: 'a helipad on the roof', s: .8 }); if (!count('garden') && towerTop() >= 50) L.push({ k: 'garden', cost: TYPES.garden.cost + 200000, what: 'the Sky Garden', s: .8 }); }
  if (st >= 5 && !count('observatory') && towerTop() >= 68) L.push({ k: 'observatory', cost: TYPES.observatory.cost + 300000, what: 'the observatory', s: .5 });
  if (st >= 3) { const n = nextDig(); if (n) L.push({ k: n[0], cost: TYPES[n[0]].cost * 1.1 + 30000, what: downThere(n[0]), s: .4 }); }
  if (!quiet) L.push(...HOOK.big()); const M = L.filter(p => !(jarOff.get(p.k) > today())), now = G.jar && M.find(p => p.k === G.jar.k); return now && (M[0].s < .8 || now.s >= .8) ? now : M[0] || null; // it sticks to its choice, unless a star is at stake
}
function jarHour() { // each hour that autopilot works
  const P = bigPlan(), inc = G.ledger.inc, got = jarDay === -2 ? 0 : Math.max(0, jarDay === today() ? inc - jarSeen : inc); jarDay = today(); jarSeen = inc; if (!P) { G.jar = null; return; }
  const J = G.jar || { n: Math.max(0, spare()) * .5 }, most = Math.max(0, G.money - plan().res * 1000), same = J.k === P.k; G.jar = { k: P.k, what: P.what, cost: Math.round(P.cost), n: Math.round(clamp(P.s < 1 ? J.n + got * P.s : most, 0, Math.min(P.cost, most))), full: same ? J.full : 0 };
  if (G.jar.n < G.jar.cost) G.jar.full = 0; else if (!G.jar.full) G.jar.full = today() + 1; else if (P.k !== 'lift' && today() - G.jar.full > 1) { jarOff.set(P.k, today() + 9); G.jar = null; } // paid for, and still nowhere to put it: something else first
}
const cardNote = () => G.jar ? { what: G.jar.what, cost: G.jar.cost, have: G.jar.n, jar: 1 } : apNote && apNote.k === 'save' ? { what: apNote.what, cost: apNote.cost, have: Math.max(0, spare()) } : null; // what its card may say about money
const paidJar = k => { if (inJar(k)) G.jar = null; };
const h2full = () => { const t = towerTop(); return t > 0 && (t >= G.top || G.stars >= 2) && !openFloor(BLOCKS[0]); }; // as tall as it will ever get
function clearWing(minF, w, maxF = towerTop(), h = 1) { // the east wing with the fewest tenants makes way, over h floors
  const ra = BLOCKS[0].wings[1][0]; let best = 0, bn = Infinity;
  for (let f = minF; f <= Math.min(maxF, towerTop()); f++) {
    let n = 0, ok = f + h - 1 <= G.top;
    for (let r = 0; r < h && ok; r++) for (let i = 0; i < w; i++) { const c = cell(f + r, ra + i); if (r && (f + r) % 30 === 0) { ok = false; break; } if (!c) { if (r) continue; ok = false; break; } if (c > 0) { const o = G.objs[c]; if (!TYPES[o.type] || !TYPES[o.type].cat || o.mine || HOOK.dear(o)) { ok = false; break; } n += o.occ ? 1 : 0.2; } }
    if (ok && n < bn) { bn = n; best = f; }
  }
  if (best) for (let r = 0; r < h; r++) for (const id of new Set([...G.grid[best + r - MINF].slice(ra - X0, ra - X0 + w)])) if (id > 0) demolish(id);
  return best;
}
function clearBelow(t) { // no space left underground for something the tower must have: the cheapest rooms make way
  const M = BLOCKS[0], w = TYPES[t].w, h = tallOf(t); let best = null, bc = Infinity;
  for (let f = Math.min(TYPES[t].maxF, -h); f >= MINF; f--) for (let x = M.L; x + w <= 61; x++) {
    if (forMetro(t, f, h) || buriedAt(f, x, w, h)) continue; const ids = new Set(); let c = 0; for (let r = h - 1; r >= 0 && c < Infinity; r--) for (let i = 0; i < w && c < Infinity; i++) { const k = cell(f + r, x + i), o = k > 0 && G.objs[k]; if ((!k && r === h - 1) || (o && (!TYPES[o.type] || o.mine || HOOK.dear(o) || o.type === 'recycle' || o.type === 'parking' || o.type === 'metro' || o.type === 'power' || o.type === 'relic' || o.type === 'vault' || o.type === 'cavern')) || (k > 0 && !o)) c = Infinity; else if (o && !ids.has(k)) { ids.add(k); c += TYPES[o.type].cost; } }
    if (c < bc) { bc = c; best = { f, x, ids }; }
  }
  if (!best) return null; for (const id of best.ids) demolish(id); const u = opening(placeUnit(t, best.f, best.x)); if (u) linkDown(best.f); return u;
}

// ---------- once every floor is built: make what is there better ----------
let apNote = null, redoDay = -1, redone = 0; // what autopilot is waiting for (its card reads this); wings redone today
const saveFor = (cost, what) => { wished.set(what, cost); if (!apNote || apNote.k !== 'save' || cost < apNote.cost) apNote = { k: 'save', cost: Math.round(cost), what }; return false; }; // the cheapest of what is wanted is what there will be money for first
let moodHr = -1, moodIs = 75, moodOf0 = null; // the same number the top bar shows
const moodNow = () => { const k = Math.floor(G.tick / 180); if (k !== moodHr || moodOf0 !== G) { let s = 0, n = 0; for (const o of allObjs()) if (o.occ && o.ev != null) { s += rating(o); n++; } moodHr = k; moodOf0 = G; moodIs = n ? Math.round(s / n) : 75; } return moodIs; };
const takings = t => TYPES[t].rent || (TYPES[t].night || 0) * 5 || (TYPES[t].sale || 0) / 12; // a rough week, to compare rooms by
function wingRooms(f, a, b) { // the rooms on a wing, or null when something there should stay: homeowners, venues, and anything built by hand
  const L = []; for (let x = a; x <= b; x++) { const c = cell(f, x); if (!c) return null; if (c < 0) continue; const o = G.objs[c], T = TYPES[o.type]; if (!T || !T.cat || o.mine || HOOK.dear(o) || o.x < a || o.x + o.w - 1 > b || (T.cat === 'condo' && o.occ)) return null; if (L[L.length - 1] !== o) L.push(o); }
  return L;
}
function bestRooms(a, b, cat, f) { const out = [], opts = unlockedOf(cat, f).sort((p, q) => TYPES[q].w - TYPES[p].w); for (let x = a; ;) { const t = opts.find(t => x + TYPES[t].w - 1 <= b); if (!t) return out; out.push([t, x]); x += TYPES[t].w; } }
function skyLobby() { // people changing elevators halfway up mind the wait much less in a lobby
  for (const f of quiet ? [30, 60] : [30, 60, 90, 120, 150, 180, 210, 240]) if (towerTop() > f + 3 && !cosy(f)) for (const [a, b] of blocks().flatMap(B => B.wings.slice().reverse())) {
    const L = b - a < 13 ? null : wingRooms(f, a, b); if (!L) continue; const cost = (b - a + 1) * TYPES.lobby.perCell; if (cost > spare()) return saveFor(cost, `a sky lobby on ${flName(f)}`);
    for (const o of L) demolish(o.id); placeRange('lobby', f, a, b); apLog(`Opened a sky lobby on ${flName(f)}, so changing elevators is less of a chore`); return true;
  }
  return false;
}
const redoAt = new Map(); // when each wing was last made over
function renew(most = Infinity) { // most: the dearest makeover allowed. Swap the weakest wings for something better, a few a day and more when money piles up
  if (redoDay !== today()) { redoDay = today(); redone = 0; } if (redone >= 2 + Math.min(4, Math.floor(spare() / 3e6))) { apNote = apNote || { k: 'dust' }; return false; }
  const m = market(), mood = moodNow(), share = m.fun / (m.all + 1), goal = G.stars < 5 ? STAR_REQS[G.stars + 1][0][2] : !G.icon ? ICON_REQS[0][2] : quiet ? 0 : HOOK.aim();
  let nights = mood >= 60 && (share < Math.max(.12, plan()['v' + Math.min(4, G.stars)]) || (reach() < goal && share < .45)), empty = { office: m.no ? m.vo / m.no : 0, condo: m.nc ? m.vc / m.nc : 0, hotel: 0 };
  if (nights && spare() < 700000) return saveFor(700000, 'another great night out');
  // a makeover has to bring better rooms, not just new ones: an empty room is a matter for its price
  const again = (f, a) => !quiet && today() - (redoAt.get(f + '|' + a) ?? -99) < 28;
  let held = false; const look = () => { let best = null; for (const B of blocks()) for (const [a, b] of B.wings) for (let f = 2, top = blockTop(B); f <= top; f++) {
    if (again(f, a)) continue; const L = wingRooms(f, a, b); if (!L) continue; const old = L.reduce((s, o) => s + takings(o.type) * (o.occ || catOf(o.type) === 'hotel' ? 1 : .4), 0); let v, out = null;
    if (nights) { if (b - a < 11) continue; v = 1e6 - old / (b - a + 1) * 100 - f * 300; }
    else { const cat = L.length ? catOf(L[0].type) : 'office'; if (empty[cat] >= .15) { held = true; continue; } out = bestRooms(a, b, cat, f); const now = out.reduce((s, [t]) => s + takings(t), 0), cost = out.reduce((s, [t]) => s + TYPES[t].cost, 0); if (!out.length || now < L.reduce((s, o) => s + takings(o.type), 0) * 1.2) continue; v = (now - old) / cost; }
    let LL = L; if (nights) { if (best && v <= best.v) continue; const U = f < top && f + 1 < G.top && (f + 1) % 30 && !again(f + 1, a) ? wingRooms(f + 1, a, b) : null; leaving = U && new Set(U.map(o => o.id)); fillFun(a, b, f, out = []); leaving = null; if (!out.some(([t]) => isFun(t))) continue; if (U && out.some(([t]) => tallOf(t) > 1)) LL = L.concat(U); } // the wing above goes too, when something tall comes in
    if (!best || v > best.v) best = { v, B, a, b, f, L: LL, out };
  } return best; };
  let best = look(); if (!best && nights) { nights = false; best = look(); } // no venue fits anywhere: better rooms, then
  if (!best) { if (swapVenue()) { lastDeed = today(); return true; } const P = G.pilot, calm = today() - lastDeed >= 8; apNote = apNote || { k: held ? 'empty' : calm ? 'done' : 'watch' }; if (P && !P.fin && G.icon && calm && !held) { P.fin = 1; apLog('Finished the tower. Every floor is as good as it gets'); toast('Autopilot has finished this tower. Start another from the menu', 'big'); } return false; }
  const { B, f, L } = best, where = `${flName(f)}${B === BLOCKS[0] ? '' : ' of the ' + B.name}`, out = best.out;
  const cost = out.reduce((s, [t]) => s + TYPES[t].cost, 0); if (cost > most) return false; if (!afford(cost, `a makeover of ${where}`)) return false; redoAt.set(f + '|' + best.a, today());
  for (const o of L) demolish(o.id); for (const [t, x] of out) if (checkUnit(t, f, x).ok) opening(placeUnit(t, f, x)); redone++; lastDeed = today();
  const top = out.slice().sort((p, q) => TYPES[q[0]].cost - TYPES[p[0]].cost)[0][0]; apLog(`Made over ${where}: ${nights ? '' : 'now with '}${/^[aeiou]/i.test(TYPES[top].name) ? 'an' : 'a'} ${TYPES[top].name}${out.length > 1 ? ' and more' : ''}`); return true;
}
const takes = new WeakMap(), swapped = new Map(); let sells = {}, lastDeed = Infinity, weighed = -1, swapDay = -1;
function weighVenues() { // what each venue really took over its last week here, after upkeep
  if (weighed === today()) return; weighed = today(); if (lastDeed > weighed) lastDeed = weighed;
  for (const t in FUN) for (const u of objsOf(t)) { const r = takes.get(u), e = u.earned || 0; if (!r) takes.set(u, { d: weighed, e, w: null }); else if (weighed - r.d >= 7) { r.w = (e - r.e) / (weighed - r.d) - (TYPES[t].upkeep || 0); r.d = weighed; r.e = e; } }
  const by = {}; let all = 0, wide = 0; for (const t in FUN) for (const u of objsOf(t)) { const r = takes.get(u); if (!r || r.w == null) continue; const q = by[t] || (by[t] = [0, 0]); q[0] += r.w; q[1] += u.w; all += r.w; wide += u.w; }
  sells = {}; if (all > 0) for (const t in by) sells[t] = clamp(by[t][0] / by[t][1] / (all / wide), .1, 2.5);
}
function swapVenue() { // the quietest venue makes way for the kind that does best in this tower, one a day
  if (swapDay === today()) return false; const by = {}, L = []; let all = 0, wide = 0;
  for (const t in FUN) for (const u of objsOf(t)) { const r = takes.get(u); if (u.f < 1 || !r || r.w == null) continue; L.push([r.w / u.w, u]); const q = by[t] || (by[t] = [0, 0]); q[0] += r.w; q[1] += u.w; all += r.w; wide += u.w; }
  if (L.length < 6) return false; const mean = all / wide; L.sort((p, q) => p[0] - q[0]);
  for (const [v, u] of L) {
    if (v > mean * .4) break; const spot = u.f + '|' + u.x, b = u.x + u.w - 1; if (u.mine || HOOK.dear(u) || count(u.type) < 2 || (swapped.get(spot) || 0) >= 2) continue;
    const quiet = has(u.f - 1, u.x, b, sleeps) || has(topOf(u) + 1, u.x, b, sleeps); let best = null, bv = Math.max(v * u.w * 2, 0);
    for (const t in FUN) { const T = TYPES[t]; if (t === u.type || T.star > G.stars || T.w > u.w || tallOf(t) > hOf(u) || T.cost > spare() || (quiet && LOUD[t]) || count(t) >= 3 + towerTop() / 10) continue; const e = (by[t] ? by[t][0] / by[t][1] : mean) * T.w; if (e > bv) { bv = e; best = t; } }
    if (!best) continue; const { f, x, biz } = u, out = [[best, x]]; swapDay = today(); swapped.set(spot, (swapped.get(spot) || 0) + 1); demolish(u.id); fillWing(x + TYPES[best].w, b, 'office', f, out); for (const [t, q] of out) if (checkUnit(t, f, q).ok) opening(placeUnit(t, f, q));
    apLog(`Closed ${biz || 'a quiet ' + TYPES[u.type].name} on ${flName(f)}, where business was slow, and opened a ${TYPES[best].name}`); return true;
  }
  return false;
}
const freshNotes = () => { apNote = liftFund = turn = null; wished.clear(); emptied.clear(); sells = {}; weighed = swapDay = redoDay = -1; lastDeed = Infinity; swapped.clear(); redoAt.clear(); duds.clear(); openKey = ''; toldMove = -9; dugAt = shareAt = coreAt = -1; jarDay = -2; jarOff.clear(); };
let liftFund = null; // a queue that no extra car can fix: the money goes to a second elevator first
const homeOf = s => quiet ? null : blocks().find(B => s.x + 1 >= B.L && s.x + 1 <= B.R); // the tower an elevator really stands in; two neighbors can both use one on the edge
function moreLifts(sh) {
  const H = homeOf(sh), B = H || blocks().find(B => sh.x >= B.L - 3 && sh.x <= B.R + 1 && (B !== BLOCKS[0] || (sh.x >= B.L && sh.x <= B.R))) || BLOCKS[0]; if (shafts().filter(q => q.type === sh.type && (H ? homeOf(q) === H : near(B, q)) && q.bot === sh.bot).length > 1 + Math.floor((sh.top - sh.bot) / 90)) return; // very tall towers get a third
  const x = siteFor(B, sh.type, sh.bot, sh.top), S = SHAFTS[sh.type]; if (x < 0 || (H && (x + 1 < H.L || x + 1 > H.R))) return; const cost = S.base + S.perFloor * (sh.top - sh.bot + 1) + S.car * 2;
  if (cost > purse('lift')) { if (!liftFund || liftFund.cost > cost || liftFund.day < today()) liftFund = { cost, what: `a second ${S.name.toLowerCase()} for ${flName(sh.bot)}–${flName(sh.top)}`, day: today() }; return; }
  const r = checkShaft(sh.type, x, sh.bot, sh.top); if (!r.ok) return; placeShaft(sh.type, x, sh.bot, sh.top); const s = shafts().find(q => q.x === x && q.type === sh.type && q.bot === sh.bot);
  for (let i = 0; s && i < 2; i++) { spend(S.car); s.cars.push(newCar(s)); } liftFund = null; paidJar('lift'); apLog(`Added a second ${S.name.toLowerCase()} for ${flName(sh.bot)}–${flName(sh.top)}, where the queues were longest`);
}
function modernize(s) { // quicker motors and roomier cars
  const c = fastCost(s); if (s.fast || G.stars < 5) return false; if (G.money < c) { toast('Not enough money', 'bad'); return false; } spend(c); s.fast = 1; invalidate(); return true;
}
function apElevators() {
  if (G.halt && G.tick < G.halt + 200) return; // queues after a power cut say nothing about the elevators
  for (const sh of shafts()) {
    let n = 0, worst = 0;
    for (const k in sh.q) for (const p of sh.q[k].u.concat(sh.q[k].d)) { n++; worst = Math.max(worst, G.tick - p.qT); }
    const S = SHAFTS[sh.type];
    if (!(worst > plan().wait || n > plan().ride * sh.cars.length)) continue;
    if (sh.cars.length < 8) { if (spare() > S.car) { spend(S.car); sh.cars.push(newCar(sh)); apLog(`Added car ${sh.cars.length} to the ${S.name.toLowerCase()} at ${flName(sh.bot)}–${flName(sh.top)}`); } }
    else if (!quiet && G.stars >= 5 && !sh.fast) { const c = fastCost(sh); if (purse('lift') >= c) { if (modernize(sh)) { liftFund = null; paidJar('lift'); apLog(`Modernized the ${S.name.toLowerCase()} for ${flName(sh.bot)}–${flName(sh.top)}: faster, with roomier cars`); } } else if (!liftFund || liftFund.day < today()) liftFund = { cost: c, what: `faster elevators for ${flName(sh.bot)}–${flName(sh.top)}`, day: today() }; }
    else if (h2full() && sh.bot >= 0 && sh.type !== 'service') moreLifts(sh);
    else if (sh.type === 'elev' && near(BLOCKS[0], sh) && shafts().filter(q => q.type === 'elev' && near(BLOCKS[0], q) && q.bot === sh.bot).length < 2) {
      const x2 = siteFor(BLOCKS[0], 'elev', sh.bot, sh.top), r = checkShaft('elev', x2, sh.bot, sh.top);
      if (r.ok && r.cost < spare()) { placeShaft('elev', x2, sh.bot, sh.top); apLog(`Added a second elevator for ${flName(sh.bot)}–${flName(sh.top)}`); }
    }
  }
}
function apPrices() { // once a day
  let lower = 0, raise = 0, cut = 1, kind = h2full() && spare() > 2500000 ? 40 : 0; const pat = Math.round(plan().pat); // a full tower with money in the bank can afford fair rents
  for (const u of allObjs()) {
    const T = TYPES[u.type]; if (!T || !priced(u.type) || u.type === 'parking' || held(u.type)) continue;
    if (!quiet && isFun(u.type)) { const to = venueBest(u); if (to < u.tier && u.sure >= 2) { u.tier = to; raise++; } else if (to > u.tier && u.sure >= 4 && cut) { cut--; u.tier = to; lower++; } continue; }
    if (T.cat === 'hotel') { const to = bookBest(u); if (to > u.tier) lower++; else if (to < u.tier) raise++; u.tier = to; continue; }
    if (!u.occ && (T.cat === 'office' || T.cat === 'condo')) {
      u.vac = (u.vac || 0) + 1;
      if (u.vac >= pat && u.tier < 2) { u.tier++; u.vac = 0; lower++; }
    } else { u.vac = 0;
      if (T.cat === 'office' && u.strikes && u.tier < 2) { u.tier++; lower++; }
      else if (T.cat !== 'condo' && rating(u) >= plan().up && u.tier > (T.cat ? 0 : Math.round(plan().pf))) { u.tier--; raise++; }
      else if (!T.cat && rating(u) < 40 && u.tier < 2) { u.tier++; lower++; }
      else if (kind && T.cat === 'office' && u.occ && u.tier < 2 && rating(u) < 72) { u.tier++; lower++; kind--; }
    }
  }
  if (lower || raise) apLog(`Reviewed prices: ${raise ? raise + ' raised' : ''}${raise && lower ? ', ' : ''}${lower ? lower + ' lowered' : ''}`);
}
function autopilot(h) {
  if (!G.auto) return; const open = h >= 6 && h <= 22; if (open) { apNote = null; wished.clear(); } // at night the card keeps what was planned
  const M = BLOCKS[0]; if (groundGap(M) && widenLobby(M)) apLog('Widened the lobby'); // across the whole footprint
  apServe(); weighVenues(); if (liftFund && today() - liftFund.day > 1) liftFund = null;
  jarHour(); apElevators(); if (liftFund && !inJar('lift')) jarHour();
  apAmenities(); if (h === 9) { apLab(); tidyBelow(); }
  if (!open) return;
  for (let i = 0; i < Math.round(plan().pace); i++) if (!grow()) break; takeTurns();
}
function grow() { // one more floor, where the plan wants it
  if (!nextKind() && !wanted().length) { apNote = apNote || { k: 'empty' }; return spare() > 1500000 && renew(quiet ? Infinity : spare() * .25); } // most of what we have should be taken first
  if (fillCore() && spare() < 2e6) return true; if (rooted()) { const r = digTurn(); if (r !== undefined) return r; }
  const p = plan(), M = BLOCKS[0], spot = openFloor(M), top = spot ? spot.f - 1 : towerTop(), full = h2full(); let more = !!spot;
  if ((top >= p.side || full) && !climbing()) for (const B of blocks().slice(1)) {
    const k = B === BLOCKS[1] ? p.west : p.east, lim = full || B.drop ? blockLimit(B) : Math.floor(top * k); if (lim < 1) continue;
    const gap = groundGap(B); if (gap) { more = true; if (gap * TYPES.lobby.perCell < spare() * .4 && widenLobby(B)) { apLog(`Broke ground on the ${B.name}`); return true; } continue; }
    const s = openFloor(B); if (s && s.f <= lim) { more = true; if (buildFloor(B, s)) return true; }
  }
  if (spot) return buildFloor(M, spot); if (more) return false;
  return (!quiet && HOOK.expand()) || renew(); // up to the limit everywhere: ask the city for more room, and freshen up while saving for it
}

// ---------- save / load ----------
function snapshot() {
    const slabs = [];
    for (let f = MINF; f <= MAXF; f++) { let x = X0; while (x < X1) { if (cell(f, x) === -1) { let n = 0; while (x + n < X1 && cell(f, x + n) === -1) n++; slabs.push([f, x, n]); x += n; } else x++; } }
    const objs = allObjs().map(o => {
      if (SHAFTS[o.type]) return { id: o.id, type: o.type, x: o.x, w: 3, f: o.bot, bot: o.bot, top: o.top, cars: o.cars.length, fast: o.fast ? 1 : undefined, rest: o.rest || undefined, jam: o.jam || undefined, fix: o.fix || undefined, fx: o.fix ? o.fx : undefined, skip: o.skip && o.skip.length ? o.skip : undefined, up: o.up || undefined };
      const r = { id: o.id, type: o.type, f: o.f, x: o.x, w: o.w }; if (o.h > 1) r.h = o.h; if (o.up) r.up = o.up;
      if (TYPES[o.type]) { if (o.occ) r.occ = true; r.ev = Math.round(o.ev); if (o.strikes) r.strikes = o.strikes; if (o.earned) r.earned = Math.round(o.earned); if (o.paid) r.paid = true; if (o.tier) r.tier = o.tier; /* what is left out is 0 or false, so a huge tower still fits */ if (o.soldFor) r.soldFor = o.soldFor; if (o.occ && o.names) r.names = o.names; if (o.biz) r.biz = o.biz; if (o.nth) r.nth = o.nth; for (const k of ['mine', 'hurt', 'how', 'dirty', 'pests', 'broke', 'show', 'party', 'book', 'seen', 'last', 'fam', 'due', 'loy', 'fix', 'fx']) if (o[k]) r[k] = o[k]; if (o.fire) r.fire = 1; }
      return r;
    });
    const data = { v: 1, auto: !!G.auto, pilot: G.pilot || undefined, defTier: G.defTier, money: G.money, tick: G.tick, stars: G.stars, nextId: G.nextId, won: G.won, ledger: G.ledger, log: G.log.slice(0, LOG), hist: G.hist, slabs, objs, speed, sv: 4, pop: G.pop, name: G.name || '', saved: Date.now(), life: Object.fromEntries(Object.keys(freshLife()).map(k => [k, G[k]])) };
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
  G = { v: 1, auto: !!d.auto, pilot: d.pilot || null, defTier: d.defTier || {}, money: d.money, tick: d.tick, stars: d.stars, nextId: d.nextId, won: d.won, pop: 0, objs: {}, grid: [], ledger: d.ledger, log: d.log || [], hist: d.hist || [], name: d.name || '', ...cleanLife(d.life) };
  vip = null; engine = false; signed = []; freshNotes(); if (G.stars >= 4) G.vipOk = Math.max(G.vipOk, G.stars); /* towers that had their stars before VIPs gave them */ if (!G.began && d.objs.some(o => o.occ && TYPES[o.type] && (isCat(o, 'office') || isCat(o, 'condo')))) G.began = 1; if (!(d.life && d.life.hold)) for (const t in G.defTier) if (priced(t)) G.hold[t] = 1; // a price chosen for a whole kind of room before this was kept track of
  for (let i = 0; i < NF; i++) G.grid.push(new Int32Array(X1 - X0));
  people = []; active = new Set(); movers = []; heap = []; undoStack = []; invalidate();
  for (const [f, x, n] of d.slabs) for (let i = 0; i < n; i++) setCell(f, x + i, -1);
  d.objs.sort((a, b) => (SHAFTS[a.type] ? 1 : 0) - (SHAFTS[b.type] ? 1 : 0));
  for (const o of d.objs) {
    if (o.type === 'data') Object.assign(o, { type: 'lab', occ: false }); // servers used to live here
    G.objs[o.id] = o; initObj(o);
    if (SHAFTS[o.type]) { for (let f = o.bot; f <= o.top; f++) holdFloor(o, f); }
    else for (let g = o.f; g <= topOf(o); g++) for (let i = 0; i < o.w; i++) setCell(g, o.x + i, o.id);
  }
  if (!d.pilot && !(d.sv >= 3)) for (const o of Object.values(G.objs)) if (TYPES[o.type]) o.mine = 1; // from before rooms kept track of who built them, and autopilot was never on: all by hand
  invalidate();
  // bring the tenants back
  const d0 = dayStart(), wd = dow();
  for (const u of allObjs()) {
    if (TYPES[u.type] && TYPES[u.type].crew) staffUp(u);
    if (!u.occ) continue;
    if (isCat(u, 'office') || isCat(u, 'condo')) {
      const names = (isCat(u, 'condo') && HOOK.household(u, true)) || roomNames(u, TYPES[u.type].cap);
      for (let i = 0; i < names.length; i++) {
        const p = makePerson(isCat(u, 'office') ? 'worker' : 'resident', u.id, names[i]); u.people.push(p); if (u.fam) p.m = u.fam.m[i];
        if (p.kind === 'resident') setIn(p, u.id);
        scheduleOrApply(p, planPerson(p, d0, wd), true);
      }
    } else if (isCat(u, 'hotel')) {
      const h = (G.tick % TPD) / TPH;
      const gn = u.names && u.names.length ? u.names : roomNames(u, TYPES[u.type].cap);
      for (let i = 0; i < gn.length; i++) {
        const p = makePerson('guest', u.id, gn[i]); u.people.push(p); if (u.paid || h < 16) setIn(p, u.id); else sched(G.tick + randInt(30, 2 * TPH), p, u.id); // booked, but not here yet: they pay when they arrive
        const co = h < 16 ? d0 + Math.round((h < 10 ? rand(Math.max(7, h + .2), 10.5) : h + rand(.1, 1)) * TPH) : d0 + TPD + Math.round(rand(7, 10.5) * TPH); // the same morning as if the game had never been closed
        hpush({ t: co, p, to: 0, checkout: true });
      }
    }
  }
  if (d.speed != null) speed = d.sv ? d.speed : d.speed && d.speed + 1; // older saves had one speed fewer
  updatePop();
  if (!d.life) { G.grace = today() + 4; G.fame = fameTarget() * .8; G.vis = Math.round(60 * (venues().length + count('cafe') + count('shop'))); G.vipAt = today() + 5; } // a tower from before there was staff: a few days to settle in
  if (!d.life || d.life.fl == null) G.fl = fameLevel(G.fame);
  for (const u of allObjs()) if (u.fire) { u.fire = 0; ignite(u); }
  if (G.gift) later(3, payGift);
  return true;
}

if (typeof module !== 'undefined') module.exports = { HOOK };

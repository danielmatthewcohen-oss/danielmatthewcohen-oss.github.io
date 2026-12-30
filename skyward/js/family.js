'use strict';
/* Skyward — who lives together: families with children and grandparents, couples, flatmates, and their pets. They
   grow older, go to school, have days out and babies, and move up to a bigger home when they need one.
   Part of the simulation (no drawing, no page). Loads after events.js. Practice towers do without it. */

const YEAR = 28; // days in a year: four short seasons
const roleOf = m => m.a < 1 ? 'baby' : m.a < 13 ? 'child' : m.a < 19 ? 'teenager' : m.a >= 67 ? 'grandparent' : 'adult';
const minor = m => m.a < 19;
const PETS = ['cat', 'dog', 'rabbit', 'parrot', 'tortoise'];
const famKids = u => u.fam ? u.fam.m.filter(minor).length : 0;
const homesWithKids = () => catObjs('condo').filter(u => u.occ && famKids(u));
let kidRev = -1, kidN = 0; // children of school age in the whole tower
function schoolKids() { if (kidRev !== rev) { kidRev = rev; kidN = 0; for (const u of catObjs('condo')) if (u.occ && u.fam) for (const m of u.fam.m) if (m.a >= 4 && m.a < 19) kidN++; } return kidN; }
const SEATS = 70; // pupils a school has room for
const schooled = () => running('school') && schoolKids() <= SEATS * objsOf('school').filter(o => !shut(o)).length * 1.15;

// ---------- who moves in ----------
function makeUp(type) { // ages of the people in a new household, and whether they are one family
  const r = Math.random(), a = randInt(25, 44), b = clamp(a + randInt(-5, 5), 23, 50), kids = n => Array.from({ length: n }, () => Math.round(rand(.2, Math.min(17, a - 21)) * 10) / 10).sort((p, q) => q - p), old = randInt(67, 84), mates = n => ({ kin: 0, a: Array.from({ length: n }, () => randInt(20, 33)) }), kin = (...L) => ({ kin: 1, a: L.flat() });
  if (type === 'studio') return kin(r < .12 ? old : randInt(20, 60));
  if (type === 'condo') return r < .3 ? kin(a, b, kids(1)) : r < .5 ? kin(a, b, kids(2)) : r < .62 ? kin(a, kids(2)) : r < .7 ? kin(a, b, old) : r < .78 ? kin(old, clamp(old + randInt(-4, 4), 67, 88)) : r < .88 ? kin(a, b) : mates(3);
  if (type === 'loft') return r < .36 ? kin(a, b, kids(2)) : r < .5 ? kin(a, b, kids(3)) : r < .66 ? kin(a, b, kids(1), old) : r < .78 ? kin(a, b, kids(1)) : r < .86 ? kin(a, b) : mates(4);
  if (type === 'family') return r < .35 ? kin(a, b, kids(3)) : r < .6 ? kin(a, b, kids(2), old) : r < .75 ? kin(a, b, kids(4)) : r < .9 ? kin(a, b, kids(2)) : kin(a, kids(3), old);
  return r < .4 ? kin(a, b, kids(2)) : r < .65 ? kin(a, b, kids(1)) : r < .85 ? kin(a, b) : kin(a, b, kids(3));
}
function household(u, loading) { // the names of everyone in this home; makes them up when somebody new moves in
  if (quiet) return null; const F = u.fam; if (F && F.m && u.names && u.names.length === F.m.length) return u.names;
  const old = loading && u.names && u.names[0], H = makeUp(u.type), last = old ? old.split(' ').slice(1).join(' ') : pick(LAST), used = new Set(), first = () => { let n; do n = pick(FIRST); while (used.has(n)); used.add(n); return n; };
  u.fam = { n: H.kin ? last : '', m: H.a.map(a => ({ a })), pet: Math.random() < (H.kin && H.a.length > 1 ? .42 : .2) ? PETS[Math.floor(Math.random() ** 1.7 * PETS.length)] : '', d: today() };
  u.names = H.a.map((_, i) => (i ? first() : old ? (used.add(old.split(' ')[0]), old.split(' ')[0]) : first()) + ' ' + (H.kin || !i ? last : pick(LAST))); return u.names;
}
const cleanFam = (F, names) => { // from a file
  if (!F || typeof F !== 'object' || !Array.isArray(F.m) || !F.m.length || F.m.length > 9 || !Array.isArray(names) || names.length !== F.m.length) return undefined;
  return { n: String(F.n || '').slice(0, 40), m: F.m.map(q => ({ a: clamp(+(q && q.a) || 30, 0, 99) })), pet: PETS.includes(F.pet) ? F.pet : '', d: Math.max(0, Math.floor(+F.d) || 0) };
};
const famName = u => !u.fam || !u.fam.m.length ? '' : u.fam.m.length === 1 ? u.names[0] : u.fam.n ? `The ${u.fam.n} family` : 'Flatmates';

// ---------- their days ----------
const DAY_OUT = ['garden', 'aquarium', 'cinema', 'arcade', 'bowling', 'foodhall', 'restaurant', 'arena', 'theatre', 'shop', 'cafe', 'spa', 'rink', 'cavern', 'relic'];
function dayOut(u, d, d0, wd) { // one plan for the whole household, so they really do go together
  if (u.trip && u.trip.d === d) return u.trip; const o = u.trip = { d, t: 0 }, F = u.fam; if (wd < 5 || F.m.length < 2 || !F.n || Math.random() > .5) return o;
  const h = rand(10.5, 16), L = DAY_OUT.filter(t => openAt(t, h) && openAt(t, h + 1)).flatMap(t => objsOf(t)).filter(v => !shut(v)); if (!L.length) return o;
  o.t = d0 + Math.round(h * TPH); o.id = pick(L).id; o.n = randInt(300, 700); return o;
}
function famPlan(p, u, d0, wd) {
  const m = p.m; if (!m) return null; const ev = [], H = h => d0 + Math.round(h * TPH), d = Math.round(d0 / TPD), role = roleOf(m), F = u.fam; if (role === 'baby') return ev;
  const out = dayOut(u, d, d0, wd), go = (t, o, n) => { if (o) ev.push([t, o.id], [t + n, u.id]); };
  if (out.t) go(out.t + randInt(0, 5), { id: out.id }, out.n + randInt(0, 5));
  else if (role === 'child' || role === 'teenager') {
    if (wd < 5 && m.a >= 4) {
      const S = objsOf('school').filter(o => !shut(o)), s = S.length ? S[u.id % S.length] : null; ev.push([H(rand(7.6, 8.2)), s ? s.id : 0], [H(rand(14.8, 15.6)), u.id]);
      if (m.a >= 7 && Math.random() < .3) { const L = ['arcade', 'garden', 'bowling', 'rink', 'arena', 'foodhall', 'cafe'].flatMap(t => objsOf(t)).filter(o => !shut(o)); if (L.length) go(H(rand(16, 17.2)), pick(L), randInt(240, 460)); }
    }
  } else if (role === 'grandparent') { if (Math.random() < .5) { const L = ['garden', 'cafe', 'shop', 'foodhall', 'aquarium', 'spa'].flatMap(t => objsOf(t)).filter(o => !shut(o)); if (L.length) go(H(rand(10.1, 12)), pick(L), randInt(200, 480)); } }
  else {
    if (Math.random() < (F.m.some(q => q.a < 12) ? .07 : .18)) { const g = nightOut(d0, 20.6, 21.5); if (g) ev.push(g, [g[0] + randInt(300, 620), u.id]); }
    const cafes = objsOf('cafe'), shops = objsOf('shop');
    if (wd < 5 && Math.random() < .65) ev.push([H(rand(7, 9.2)), 0], [H(rand(17, 20.3)), u.id]);
    else if (wd >= 5 && shops.length && Math.random() < .45) go(H(rand(10, 15)), pick(shops), randInt(240, 540));
    else if (cafes.length && Math.random() < .15) go(H(rand(9, 11)), pick(cafes), randInt(150, 300));
  }
  return ev.sort((a, b) => a[0] - b[0]);
}
const cramped = u => u.fam && u.fam.m.length > TYPES[u.type].cap + (u.type === 'studio' ? 0 : 1);
const famLift = u => (famKids(u) && schooled() ? 6 : 0) - (cramped(u) ? 8 : 0);

// ---------- the years go by ----------
let lastBaby = -9, lastCake = -9;
function leaves(u, i) { const m = u.fam.m[i], p = u.people.find(q => q.m === m), n = u.names[i]; u.fam.m.splice(i, 1); u.names.splice(i, 1); if (p) { killPerson(p); u.people = u.people.filter(q => q !== p); } rev++; return n; }
function joins(u, name, a) { const m = { a }; u.fam.m.push(m); u.names.push(name); const p = makePerson('resident', u.id, name); p.m = m; u.people.push(p); setIn(p, u.id); rev++; return p; }
function settle(v, fam, names) { // move a household that already exists into an empty home
  const h = household; HOOK.household = o => { o.fam = fam; o.names = names; return names; }; try { moveIn(v); } finally { HOOK.household = h; }
}
function famDay(d) {
  const homes = catObjs('condo').filter(u => u.occ && u.fam), empty = catObjs('condo').filter(u => !u.occ && !shut(u) && accessible(u)); let moved = 0;
  for (const u of homes) {
    const F = u.fam, had = F.m.map(m => Math.floor(m.a)); for (const m of F.m) m.a = Math.min(98, Math.round((m.a + 1 / YEAR) * 1000) / 1000);
    const cake = F.m.findIndex((m, i) => minor(m) && Math.floor(m.a) > had[i] && m.a >= 2);
    if (cake >= 0) { u.ev = Math.min(100, u.ev + 4); if (Math.abs(d - lastCake) >= 3) { lastCake = d; toast(`Birthday party on ${flName(u.f)}: ${u.names[cake]} is ${Math.floor(F.m[cake].a)}`, '', { k: 'cheers', id: u.id, q: 1 }); for (let i = 0; i < 6; i++) { const p = makePerson('visitor', 0); p.stay = [320, 460]; p.guestOf = u.id; sched(d * TPD + Math.round(rand(15.7, 16.4) * TPH), p, u.id); } } }
    const grown = F.m.findIndex((m, i) => i && m.a >= 19 && m.a < 23 && F.n); // ready for a place of their own
    if (grown > 0 && F.m.length > 1 && Math.random() < .12) {
      const i = empty.findIndex(v => v.type === 'studio'), n = leaves(u, grown);
      if (i >= 0) { const v = empty.splice(i, 1)[0]; settle(v, { n: F.n, m: [{ a: 19 }], pet: '', d }, [n]); toast(`${n} grew up on ${flName(u.f)} and just bought a studio on ${flName(v.f)}`, '', { k: 'family', id: v.id, big: 1, q: 1 }); } else toast(`${n}, who grew up on ${flName(u.f)}, is off to college`, '', { q: 1, k: 'family', id: u.id, big: 1 });
    } else if (F.n && F.m.length > 1 && F.m.length <= TYPES[u.type].cap && F.m[0].a < 43 && F.m[1].a > 21 && F.m[1].a < 43 && Math.random() < .005) {
      const n = pick(FIRST) + ' ' + F.n; joins(u, n, .02); u.ev = Math.min(100, u.ev + 6);
      if (Math.abs(d - lastBaby) >= 5) { lastBaby = d; news('family', 'A new neighbor', `${n} was born to ${famName(u).replace(/^The/, 'the')} on ${flName(u.f)}`, { good: 1, id: u.id, big: 1, q: 1 }); } else toast(`${n} was born on ${flName(u.f)}`, '', { k: 'family', id: u.id, q: 1 });
    } else if (!F.pet && F.m.length > 1 && Math.random() < .002) { F.pet = pick(PETS); toast(`${famName(u)} on ${flName(u.f)} adopted a ${F.pet}`, '', { k: 'heart', id: u.id, q: 1 }); }
    if (F.n && !moved && F.m.length > TYPES[u.type].cap && Math.random() < .2) { // time for a bigger home
      const i = empty.findIndex(v => TYPES[v.type].cap > TYPES[u.type].cap && TYPES[v.type].cap >= F.m.length - 1 && v.f > 0); if (i < 0) continue; const v = empty.splice(i, 1)[0], names = u.names, from = u.f, was = TYPES[u.type].name.toLowerCase(); moved = 1;
      for (const p of u.people) killPerson(p); Object.assign(u, { people: [], names: null, fam: undefined, occ: false, strikes: 0, ev: 74, soldFor: 0 }); settle(v, F, names); toast(`${famName(v)} needed more space and moved from a ${was} on ${flName(from)} to a ${TYPES[v.type].name.toLowerCase()} on ${flName(v.f)}`, '', { q: 1, k: 'home', id: v.id, big: 1 });
    }
  }
  updatePop();
}
Object.assign(HOOK, { household, famPlan, famLift, cleanFam }); { const was = HOOK.daily; HOOK.daily = (d, wd) => { was(d, wd); if (!quiet) famDay(d); }; }

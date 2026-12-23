// Quick checks of single rules: node test/rules.js
const fs = require('fs'), path = require('path'), vm = require('vm'), store = {}; let s = 7;
Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
global.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } };
global.OLD = JSON.parse(fs.readFileSync(path.join(__dirname, 'old-save.json'), 'utf8'));
vm.runInThisContext(['sim', 'life'].map(f => fs.readFileSync(path.join(__dirname, `../js/${f}.js`), 'utf8')).join('\n') + `
;(() => {
  let bad = 0, n = 0; const is = (what, ok, more = '') => { n++; if (!ok) { bad++; console.log('FAILED', what, more); } };
  const run = t => { for (let i = 0; i < t; i++) step(); }, till = h => { while (Math.abs(G.tick % TPD - h * TPH) > .5) step(); };
  const lot = (stars = 5, top = 8, deep = -10) => { newGame(); G.money = 1e9; G.stars = stars; G.calm = true; G.vipAt = 1e9; placeRange('lobby', 0, 10, 49); placeRange('lobby', 0, 70, 109); for (let f = 1; f <= top; f++) placeRange('floor', f, 10, 109); for (let f = -1; f >= deep; f--) placeRange('floor', f, 10, 109); };
  const seats = () => { let b = 0; for (const u of allObjs()) if (u.who) { for (const p of u.who) if (p.st !== IN || p.at !== u.id) b++; if (new Set(u.who.map(p => p.seat)).size !== u.who.length) b++; } return b; };

  // where rooms may go
  lot(); const can = (t, f, x = 20) => checkUnit(t, f, x).ok;
  for (const [t, hi] of [['parking', -1], ['recycle', -1], ['foodhall', -1], ['spa', -1], ['dock', -1], ['metro', -2], ['data', -3], ['power', -6]]) { is(t + ' at its highest floor', can(t, hi)); is(t + ' too high', !can(t, hi + 1, hi === -1 ? 52 : 20)); is(t + ' on 3F', !can(t, 3)); is(t + ' on B10', can(t, -10)); }
  is('nothing below B10', !can('parking', -11)); is('no homes in the basement', !can('condo', -1) && !can('office', -2) && !can('hotel', -3)); is('clubs in the basement', can('club', -4));
  is('observatory is for floor 65 and up', !can('observatory', 8)); G.stars = 1; is('stars unlock rooms', !can('club', 1) && can('arcade', 1)); G.stars = 5;
  placeUnit('metro', -2, 20); is('one subway', !can('metro', -3)); is('only 8 lobbies at 0, 10, 20', !checkRange('lobby', 5, 20, 30).ok);

  // getting about
  lot(); placeShaft('elev', 60, -10, 8); const E = objsOf('elev')[0]; is('elevator goes all the way down', !!route(0, -10)); is('skip a stop', toggleStop(E, 4) && !route(0, 4)); is('and bring it back', toggleStop(E, 4) && !!route(0, 4));
  for (let f = -10; f < 8; f++) if (f && f !== 8) toggleStop(E, f); is('two stops must stay', serves(E, 0) && serves(E, 8) && !toggleStop(E, 0)); E.skip = []; invalidate();
  placeShaft('service', 64, 0, 8); demolish(E.id); is('visitors stay off the staff elevator', !route(0, 5)); is('staff ride it', !!route(0, 5, true)); is('escalator', (placeStairs(0, 52, 'escal'), flights().length === 1 && !!route(0, 1))); G.stars = 1; is('escalators need two stars', !checkStairs(1, 52, 'escal').ok); G.stars = 5;
  lot(5, 12, -1); placeRange('floor', 10, 10, 109); is('sky lobby', (demolishSlabs(10, 80, 90), checkRange('lobby', 10, 20, 30).ok === true)); placeRange('lobby', 10, 20, 30); is('waiting there feels shorter', cosy(10) && !cosy(0)); is('people still come in at the ground', doorLobbies().every(L => L.f === 0));

  // skipping a stop while people ride
  lot(); placeShaft('elev', 60, -3, 8); for (let x = 12; x < 48; x += 6) for (let f = 1; f < 8; f++) placeUnit('office', f, x); for (const u of catObjs('office')) moveIn(u); till(8.4); toggleStop(objsOf('elev')[0], 5); toggleStop(objsOf('elev')[0], 3); run(600); is('nobody gets stuck', seats() === 0); const lost = people.filter(p => !p.dead && p.st === RIDE && !shafts().some(s => s.cars.some(c => c.pass.includes(p)))).length; is('every rider is in a car', lost === 0, lost);

  // housekeeping
  lot(); placeShaft('elev', 60, 0, 8); for (let x = 12; x < 44; x += 4) placeUnit('hotel', 2, x); placeUnit('clean', 1, 12); is('six cleaners', objsOf('clean')[0].people.length === 6);
  for (const u of catObjs('hotel')) { u.dirty = 1; } till(9); till(16); is('rooms get cleaned', catObjs('hotel').every(u => !u.dirty), catObjs('hotel').filter(u => u.dirty).length); run(TPD); is('guests came', catObjs('hotel').some(u => u.earned > 0));

  // the pool, the docks and the power plant
  lot(); placeShaft('elev', 60, -10, 8); const H = placeUnit('hotel', 2, 12); const r0 = rating(H); placeUnit('spa', -1, 12); is('hotel guests like the pool', rating(H) === Math.min(100, r0 + 6)); is('no docks, no extra', stocked() === 1); for (let i = 0; i < 6; i++) placeUnit('cafe', 3, 12 + i * 12 - (i > 3 ? 0 : 0)); placeUnit('dock', -1, 30); is('docks add a quarter', Math.abs(stocked() - 1.25) < 1e-9, stocked());
  for (let f = 4; f < 8; f++) placeUnit('aquarium', f, 12); const u0 = upkeep(); placeUnit('power', -6, 12); is('the plant halves upkeep', upkeep() < u0 && upkeep() === Math.round(fullUpkeep() - Math.min(fullUpkeep() / 2, 8000)), [u0, upkeep()]);
  const D = placeUnit('data', -10, 40), D3 = placeUnit('data', -3, 40); is('deeper servers pay more', hostPay(-10) > hostPay(-3) && hostPay(-3) === TYPES.data.host); while (!(dow() === 0 && G.tick % TPD === 0)) step(); is('they pay on Monday', D.earned === hostPay(-10) && D3.earned === hostPay(-3), [D.earned, D3.earned]);

  // fire
  lot(); G.calm = false; placeShaft('elev', 60, 0, 8); placeUnit('guard', 1, 12); const C = placeUnit('cafe', 1, 30); ignite(C); is('fire closes a room', shut(C)); run(330); is('guards put it out', !C.fire && !C.broke); const far = placeUnit('cafe', 8, 30); for (const o of objsOf('guard')) demolish(o.id); ignite(far); run(520); is('without guards it burns out', far.broke === 1 && !far.fire, [far.broke, far.fire, burning().map(o => o.type), G.log.slice(0, 5).map(l => l.text).join(' / ')]); const m0 = G.money; is('repairs cost money', repair(far) && G.money === m0 - repairCost(far) && !far.broke);
  while (burning().length) putOut(burning()[0]); ignite(C); is('the city fire crew can be called', callEngine()); run(170); is('and stops every fire', !burning().length);

  // a thief
  lot(); G.calm = false; placeShaft('elev', 60, 0, 8); placeUnit('shop', 1, 12); placeUnit('guard', 1, 24); let c0 = 0; for (let i = 0; i < 12; i++) { const h = makePerson('thief', 0); sched(G.tick + 5, h, objsOf('shop')[0].id); run(700); } is('guards catch most thieves', G.caught >= 6 && G.caught <= 12, G.caught); is('no thieves left inside', !people.some(p => p.kind === 'thief' && !p.dead));

  // digging
  newGame(); G.money = 1e9; placeRange('lobby', 0, 0, 49); placeRange('lobby', 0, 70, 119); const a = G.ledger.inc; for (let f = -1; f >= -10; f--) placeRange('floor', f, 0, 119); run(10); is('there is something down there', G.found.length > 2 && G.ledger.inc > a, G.found.length); const f0 = G.found.length; demolishSlabs(-10, 0, 119); placeRange('floor', -10, 0, 119); is('only once', G.found.length === f0);

  // saving with everything in place
  lot(); placeShaft('elev', 60, -10, 8); placeShaft('service', 64, 0, 8); placeStairs(0, 52, 'escal'); placeUnit('club', -2, 12); placeUnit('theatre', 2, 12); placeUnit('ballroom', 3, 12); placeUnit('clean', 1, 12); placeUnit('foodhall', -1, 12); placeUnit('data', -4, 12); for (let x = 70; x < 100; x += 4) placeUnit('hotel', 4, x); newShow(objsOf('club')[0], true); objsOf('elev')[0].rest = 1; toggleStop(objsOf('elev')[0], 7); run(2 * TPD); save();
  const A = JSON.stringify(snapshot().objs), L = JSON.stringify(snapshot().life); load(); is('round trip', JSON.stringify(snapshot().objs) === A && JSON.stringify(snapshot().life) === L); run(TPD); is('and it keeps running', seats() === 0 && G.pop >= 0);

  // a tower from before all this
  const D0 = JSON.parse(JSON.stringify(OLD)); delete D0.life; is('an old tower opens', load(D0)); const pop = G.pop; is('with its tenants', pop > 0); is('and time to settle in', G.grace === today() + 4); run(TPD * 2); is('nobody leaves because of the new rules', G.pop > pop * .85, [pop, G.pop]); is('seats', seats() === 0);
  console.log(bad ? bad + ' of ' + n + ' checks failed' : 'all ' + n + ' checks passed');
})();`);

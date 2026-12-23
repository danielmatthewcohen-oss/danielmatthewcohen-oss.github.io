// Why rooms are unhappy, what fixes it, and where rooms fit: node test/insight.js
const fs = require('fs'), path = require('path'), vm = require('vm'), store = {}; let s = 7;
Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
global.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } };
vm.runInThisContext(['sim', 'life', 'events', 'family', 'city', 'goals', 'scenarios', 'cast', 'insight'].filter(f => fs.existsSync(path.join(__dirname, `../js/${f}.js`))).map(f => fs.readFileSync(path.join(__dirname, `../js/${f}.js`), 'utf8')).join('\n') + `
;(() => {
  let bad = 0, n = 0; const is = (what, ok, more = '') => { n++; if (!ok) { bad++; console.log('FAILED', what, more); } };
  const lot = (top = 6) => { newGame(); G.money = 1e9; G.stars = 5; G.calm = true; G.vipAt = 1e9; placeRange('lobby', 0, 10, 49); placeRange('lobby', 0, 70, 109); for (let f = 1; f <= top; f++) placeRange('floor', f, 10, 109); for (let f = -1; f >= -4; f--) placeRange('floor', f, 10, 109); };
  const why = (o, k) => roomWhy(o).find(w => w.k === k), first = t => objsOf(t)[0], tr = k => { trKey = ''; return troubles().find(q => q.k === k); };

  lot(); placeUnit('office', 5, 20); const A = first('office'); is('no elevator is the reason', why(A, 'cut') && roomWhy(A)[0].k === 'cut'); is('and the fix is to build one', why(A, 'cut').fix.do === 'tool' && why(A, 'cut').fix.type === 'elev');
  placeShaft('elev', 60, 0, 3); is('or to extend the one there is', why(A, 'cut').fix.do === 'reach' && why(A, 'cut').fix.cost === 2 * SHAFTS.elev.perFloor, JSON.stringify(why(A, 'cut'))); A.noAccess = G.tick; is('the tower says so too', !!tr('cut')); is('extending works', doFix(why(A, 'cut').fix) && first('elev').top === 5 && !why(A, 'cut')); is('and the complaint is gone', !tr('cut'));

  const E = first('elev'); moveIn(A); A.ev = 20; A.strikes = 1; A.ts = E.id; A.tw = 60; E.wt = [6000, 100]; const w = why(A, 'wait'); is('slow elevator named', w && /10 minutes/.test(w.text) && w.id === E.id && w.fix.do === 'car', JSON.stringify(w)); const T1 = tr('wait'); is('grouped trouble', T1 && T1.n === 1 && T1.who === 'you' && /may move out/.test(T1.title), JSON.stringify(T1));
  const m = G.money; is('a car is bought', doFix(T1.fix) && E.cars.length === 2 && G.money === m - SHAFTS.elev.car); while (E.cars.length < 8) E.cars.push(newCar(E)); is('then faster motors', shaftFix(E).do === 'fast' && doFix(shaftFix(E)) && E.fast === 1); is('then a second shaft', shaftFix(E).do === 'tool');
  A.tb = 1; is('getting better is not an alarm', tr('better') && tr('better').who === 'better' && !tr('wait')); A.tb = 0; A.ev = 90; A.strikes = 0;

  is('high price counts', why(A, 'price').lost === 12 && why(A, 'price').fix.tier === 1); is('and can be lowered', doFix(why(A, 'price').fix) && A.tier === 1 && !why(A, 'price'));
  placeUnit('condo', 2, 20); placeUnit('club', 2, 28); const H = first('condo'); is('the loud neighbor is named', why(H, 'noise') && why(H, 'noise').id === first('club').id); G.trash = 9; is('trash', !!why(H, 'trash') && tr('trash').who === 'better'); G.vis = 9000; is('trash that needs a new center', tr('trash').fix && tr('trash').who === 'you'); G.trash = 0; G.vis = 0;
  first('club').hurt = 1; const R = tr('repair'); is('repairs', R && R.fix.cost === repairCost(first('club')) && doFix(R.fix) && !first('club').hurt && !tr('repair')); placeUnit('cinema', 3, 20); newShow(first('cinema')); first('cinema').show.f = .1; is('old shows', tr('shows') && doFix(tr('shows').fix) && first('cinema').show.f === 1);
  G.money = 100; is('no money, no fix', !doFix({ do: 'car', id: E.id, cost: 60000 })); G.money = 1e9; is('unknown fix is harmless', !doFix(null) && !doFix({ do: 'x' }));

  for (const t of [...Object.keys(TYPES), ...Object.keys(SHAFTS)]) { const f = roomFacts(t); is('facts for ' + t, f && typeof f.line === 'string' && (t === 'lobby' || f.line.length > 5) && !/NaN|undefined|Infinity/.test(f.line) && f.people >= 0 && f.people <= 5, JSON.stringify(f)); }
  for (const t of Object.keys(TYPES)) { if (t === 'lobby') continue; const L = bestSpots(t); is('every spot fits: ' + t, L.every(q => checkUnit(t, q.f, q.x).ok), JSON.stringify(L.filter(q => !checkUnit(t, q.f, q.x).ok)[0])); let any = false; for (let f = MINF; f <= G.top && !any; f++) for (let x = X0; x < X1 && !any; x++) any = checkUnit(t, f, x).ok; is('no spot is missed: ' + t, any === L.length > 0, any + ' ' + L.length); }
  G.stars = 1; is('locked rooms have no spots', !spotsFor('club').length); console.log(bad ? bad + ' of ' + n + ' failed' : 'all ' + n + ' checks passed'); process.exitCode = bad ? 1 : 0;
})();`);

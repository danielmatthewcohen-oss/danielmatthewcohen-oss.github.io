// Headless check of the rules: node test/sim.js [days] [seed] [start]
// start: a, b, c or d hands autopilot a tower somebody else began
const fs = require('fs'), path = require('path'), vm = require('vm');
const days = +process.argv[2] || 60, seed = +process.argv[3] || 1;
let s = seed >>> 0;
Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const store = {};
global.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } };
const code = ['sim', 'life', 'events', 'family', 'city', 'goals', 'scenarios', 'cast'].map(f => fs.readFileSync(path.join(__dirname, `../js/${f}.js`), 'utf8')).join('\n') + `
;(() => {
  const t0 = Date.now(), out = [];
  newGame(); G.auto = true; const START = 'WHICH', put = (t, f, x) => { if (!placeUnit(t, f, x)) console.log('could not place', t, f, x); }; G.money = START ? 6e6 : G.money;
  if (START === 'a') { placeShaft('elev', 58, 0, 6); for (let f = 1; f < 6; f++) { put('startup', f, 50); put('startup', f, 54); if (f < 5) put('studio', f, 64); } } // the first-steps guide
  if (START === 'b') { placeShaft('elev', 50, 0, 9); for (let f = 1; f < 9; f++) { put('office', f, 53); put('office', f, 59); } } // rooms where the plan wants elevators
  if (START === 'c') { for (let f = 1; f < 9; f++) for (let x = 50; x < 70; x += 4) put('startup', f, x); } // packed solid, no elevator at all
  if (START === 'd') { placeRange('lobby', 0, 20, 49); placeRange('lobby', 0, 70, 100); placeShaft('elev', 30, 0, 12); for (let f = 1; f < 12; f++) { put('condo', f, 22); put('condo', f, 33); } for (let x = 84; x < 96; x += 6) put('office', 1, x); } // over in the west
  if (START) G.money = 1.5e6;
  let starDay = {}; HOOK.stars = n => { starDay[n] = Math.floor(G.tick / TPD) + 1; };
  for (let d = 1; d <= DAYS; d++) {
    for (let i = 0; i < TPD; i++) step();
    if (d % Math.max(1, Math.floor(DAYS / 12)) === 0) { const v = [...catObjs('office'), ...catObjs('condo')]; console.log('day', d, 'top', towerTop(), 'pop', G.pop, G.stars + '*', fmt(G.money), 'rate', G.hist[G.hist.length - 1][5], 'vacant', v.filter(u => !u.occ).length + '/' + v.length, shafts().map(s => s.type[0] + s.x + ':' + s.bot + '-' + s.top + 'x' + s.cars.length).join(' ')); }
  }
  console.log('stars reached on day', starDay, 'ms', Date.now() - t0);
  // invariants
  let bad = 0;
  for (const u of allObjs()) if (u.who) { for (const p of u.who) if (p.st !== IN || p.at !== u.id) bad++; if (new Set(u.who.map(p => p.seat)).size !== u.who.length) bad++; }
  for (const p of people) if (!p.dead && p.st === IN && !(G.objs[p.at] && G.objs[p.at].who.includes(p))) bad++;
  save(); const a = JSON.stringify(snapshot().objs), pop = G.pop, m = G.money; load(); const b = JSON.stringify(snapshot().objs);
  console.log('broken seats', bad, '| save round trip', a === b && pop === G.pop && m === G.money ? 'ok' : 'MISMATCH');
  // undo
  G.auto = false; G.money = 1e8; const n0 = allObjs().length, m0 = G.money, g0 = G.grid.map(r => r.join()).join();
  const P = planFill('office', 1, 0, 1, 0); recorded(() => { placeRange('floor', 0, 0, 5); }); recorded(() => placeFill('office', planFill('office', 1, 0, 4, 0)));
  const n1 = allObjs().length; undoLast(); undoLast();
  if (n1 === n0) console.log('undo skipped: no room at the west edge'); else console.log('undo', n1 - n0 === 4 && allObjs().length === n0 && G.money === m0 && g0 === G.grid.map(r => r.join()).join() ? 'ok' : 'FAILED ' + [n0, n1, allObjs().length, m0 - G.money]);
})();`;
vm.runInThisContext('(function(){' + code.replace(/DAYS/g, days).replace('WHICH', process.argv[4] || '') + '})()');

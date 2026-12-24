'use strict';
/* Skyward — scenarios: a lot with a story, one clear goal and a medal for how quickly you get there. Nothing is ever
   lost: late is still bronze, and once it's done the special rules go and the tower is yours to keep building.
   Part of the simulation (no drawing, no page). Loads after goals.js. */

const base = (stars, money, L = 36, R = 83) => { G.stars = stars; G.money = 1e9; if (L < 50) placeRange('lobby', 0, L, 49); if (R > 69) placeRange('lobby', 0, 70, R); return () => { G.money = money; G.ledger.inc = G.ledger.exp = 0; undoStack = []; }; };
const SCEN = { // days: [gold, silver]; strat: how autopilot goes about it, if asked
  family: { icon: 'family', name: 'Family Street', days: [26, 42], strat: ['homes', { c3: .75, c4: .7, slack: .6 }], says: 'The council wants children in the center of town again. Build them a street that goes up instead of along.',
    req: [['Homes with children', () => homesWithKids().length, 45, 'family'], ['School', () => count('school'), 1, 'school'], ['Happiness', () => moodNow(), 72, '']], setup: () => base(3, 2500000)() },
  low: { icon: 'down', name: 'Low Ceiling', days: [27, 42], strat: ['campus', { deep: 10 }], rules: 'Nothing above floor 15', says: 'The airport next door won\'t have anything taller than 15 floors. Go wide, and go down.',
    req: [['People', () => reach(), 2400, 'office'], ['Rooms underground', () => allObjs().filter(o => o.f < 0 && TYPES[o.type]).length, 30, 'arcade']], setup: () => { const go = base(3, 6000000, 8, 111); G.top = 15; go(); } },
  show: { icon: 'mask', name: 'Showtime', days: [24, 38], strat: ['fun', { v2: .5, v3: .6 }], says: 'The theater district burned down years ago, and the city has been bored ever since. Give it a reason to put on nice shoes.',
    req: [['Visitors in one day', () => Math.max(G.visN, ...G.hist.map(h => h[6] || 0)), 1500, 'restaurant'], ['Fame', () => Math.floor(G.fame), 60, 'club']], setup: () => base(2, 3000000)() },
  fixer: { icon: 'fix', name: 'The Fixer-Upper', days: [15, 24], strat: ['steady', { wait: 20 }], says: 'Eighteen floors, one tired elevator, a smell in the basement. The last owner left the keys and a note that just says "sorry".',
    req: [['Happiness', () => moodNow(), 78, ''], ['Trash cleared', () => G.trash ? 0 : 1, 1, 'recycle'], ['People', () => reach(), 1000, 'office'], ['Damaged rooms fixed', () => wrecks().length ? 0 : 1, 1, '']], setup: fixer },
  hotel: { icon: 'bed', name: 'Grand Hotel', days: [27, 40], strat: ['hotel', { c2: .1, c3: .05, h2: .7, h3: .7 }], says: 'Your grandmother ran a hotel with nine rooms and remembered every guest. She left you the name and the bell.',
    req: [['Hotel rooms', () => countCat('hotel'), 150, 'twin'], ['Hotel happiness', () => { const L = catObjs('hotel'); return L.length ? Math.round(L.reduce((a, u) => a + rating(u), 0) / L.length) : 0; }, 72, ''], ['Housekeeping', () => count('clean'), 3, 'clean']], setup: () => base(2, 2500000)() },
  quake: { icon: 'quake', name: 'Fault Line', days: [18, 30], strat: ['steady', {}], rules: 'An earthquake every few days', says: 'The land was cheap. The seismologist who sold it to you left town the same evening.',
    req: [['Stars', () => G.stars, 3, ''], ['Rooms', () => allObjs().filter(o => TYPES[o.type] && o.type !== 'lobby').length, 240, 'office'], ['Earthquakes', () => G.quakes, 5, ''], ['Everything repaired', () => wrecks().length ? 0 : 1, 1, '']], setup: () => base(1, 2500000)(), day: d => { if (d > 3 && d % 3 === 1) later(randInt(8, 18) * TPH, () => { if (!burning().length && towerTop() > 2) quake(); }); } },
  sliver: { icon: 'tower', name: 'The Sliver', days: [50, 70], strat: ['spire', {}], rules: 'A lot only 48 tiles wide', says: 'Two neighbors have refused to sell since 1931. What\'s left between them is narrow, sunny and yours.',
    req: [['Stars', () => G.stars, 4, '']], setup: () => { const go = base(1, 2500000); G.lotL = 36; G.lotR = 84; go(); } },
  sky: { icon: 'up', name: 'Race to the Clouds', days: [40, 56], strat: ['spire', { pace: 4, slack: .7, res: 60, fancy: .1 }], says: 'Across the river a rival is pouring concrete day and night. First one to 75 floors gets the postcard.',
    req: [['Floors', () => highest(), 75, 'floor']], setup: () => base(3, 5000000)() },
};
function fixer() {
  const go = base(3, 1800000); placeShaft('elev', 58, 0, 18); placeUnit('cafe', 1, 36); for (let f = 1; f <= 18; f++) { for (let x = f === 1 ? 48 : 36; x + 6 <= 57; x += 6) placeUnit('office', f, x); for (let x = 64; x + 8 <= 84; x += 8) placeUnit(f % 3 ? 'condo' : 'office', f, x); }
  const L = allObjs().filter(o => TYPES[o.type] && TYPES[o.type].cat); for (const u of L) if (Math.random() < .72) { u.tier = 1; moveIn(u); u.ev = randInt(34, 54); } for (let i = 0; i < 9; i++) { const u = pick(L); if (u.occ) vacate(u, 'the ceiling came down'); u.broke = 1; } G.trash = 11; G.grace = -1; G.log = []; updatePop(); go();
}
const scen = () => G.sc && SCEN[G.sc.id];
function newScenario(id) { newGame(); G.sc = { id, done: 0, medal: '', auto: 0 }; G.name = SCEN[id].name; G.often = 2; SCEN[id].setup(); invalidate(); updatePop(); return true; }
const questDay = () => today() + 1, medalNow = S => questDay() <= S.days[0] ? 'gold' : questDay() <= S.days[1] ? 'silver' : 'bronze';
HOOK.quest = () => { const S = scen(); if (!S) return null; const m = medalNow(S), left = (m === 'gold' ? S.days[0] : S.days[1]) - questDay(); return { name: S.name, icon: S.icon, says: S.says, rules: S.rules, req: S.req, medal: m, left: m === 'bronze' ? -1 : left }; };
function checkQuest() {
  const S = scen(); if (S && !G.sc.done && G.auto) G.sc.auto = 1; if (!S || G.sc.done || !S.req.every(r => r[1](G) >= r[2])) return; const m = medalNow(S); G.sc.done = questDay(); G.sc.medal = m; G.top = Math.max(G.top, 75); G.lotL = Math.min(G.lotL, 0); G.lotR = Math.max(G.lotR, COLS); invalidate();
  HOOK.cup('medal', `${S.name}, ${m}`); G.fame = Math.min(100, G.fame + 8); toast(`${S.name}: ${m} medal, on day ${G.sc.done}${S.rules ? '. The special rules are gone, so keep building' : ''}`, 'big', { k: 'medal', big: 1 }); HOOK.event({ k: 'quest', id: G.sc.id, medal: m, day: G.sc.done, hand: !G.sc.auto });
}
HOOK.cleanSc = o => o && Object.hasOwn(SCEN, o.id) ? { id: o.id, done: Math.max(0, Math.floor(+o.done) || 0), medal: ['gold', 'silver', 'bronze'].includes(o.medal) ? o.medal : '', auto: o.auto ? 1 : 0 } : null;
HOOK.busy = k => k === 'permit' && !!(G.sc && !G.sc.done);
{ const { surprise: hourWas, daily: dayWas } = HOOK; HOOK.surprise = h => { hourWas(h); if (!quiet) checkQuest(); }; HOOK.daily = (d, wd) => { dayWas(d, wd); const S = scen(); if (!quiet && S && S.day && !G.sc.done) S.day(d); }; }

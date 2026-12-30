'use strict';
/* Skyward — something to aim for, always: a ladder of titles that keeps going after five stars, short goals with a
   deadline and a reward, awards at the end of every season, and permits and land so there is always more to build.
   Part of the simulation (no drawing, no page). Loads after city.js. Practice towers do without it. */

// ---------- room to grow ----------
const HEIGHTS = [[90, 3e6], [105, 5e6], [120, 8e6], [135, 12e6], [150, 17e6], [175, 25e6], [200, 34e6], [225, 45e6], [250, 60e6]]; // what the city asks for a higher limit
const LAND = { w: [[-28, 4e6], [-56, 10e6], [-104, 22e6], [-152, 40e6]], e: [[148, 6e6], [176, 14e6], [224, 28e6], [272, 48e6]] }; // and for the lots next door
const canGrow = () => G.stars >= 3 && !HOOK.busy('permit');
function offers() { // what can be bought now, cheapest first
  const out = [], cost = n => Math.round(n * (policy('builder') ? .75 : 1)), h = HEIGHTS.find(q => q[0] > G.top), w = LAND.w.find(q => q[0] < G.lotL), e = LAND.e.find(q => q[0] > G.lotR);
  if (h) out.push({ k: 'top', v: h[0], cost: cost(h[1]), icon: 'up', name: `a permit for ${h[0]} floors`, label: `Build up to ${h[0]} floors`, more: `The limit is ${G.top} now` });
  if (w) out.push({ k: 'lotL', v: w[0], cost: cost(w[1]), icon: 'floors', name: 'the lot to the west', label: 'Buy the lot to the west', more: `${G.lotL - w[0]} tiles wide, room for another tower` });
  if (e) out.push({ k: 'lotR', v: e[0], cost: cost(e[1]), icon: 'floors', name: 'the lot to the east', label: 'Buy the lot to the east', more: `${e[0] - G.lotR} tiles wide, room for another tower` });
  return out.sort((a, b) => a.cost - b.cost);
}
function buyRoom(k) {
  const o = canGrow() && offers().find(q => q.k === k); if (!o) return false; if (G.money < o.cost) { toast('Not enough money', 'bad'); return false; }
  spend(o.cost); G[k] = o.v; invalidate(); news(o.icon, k === 'top' ? `The city says yes to ${o.v} floors` : `The lot to the ${k === 'lotL' ? 'west' : 'east'} is ours`, k === 'top' ? 'Elevators can go all the way up' : 'The old buildings are coming down to make room', { good: 1, big: 1 }); HOOK.event({ k: 'grow', what: k }); return true;
}
let topAt = -1, topWas = 0;
function highest() { if (topAt !== srev) { topAt = srev; topWas = 0; for (let f = 1; f <= MAXF; f++) { let on = false; for (let x = X0; x < X1 && !on; x++) on = !!cell(f, x); if (!on) break; topWas = f; } } return topWas; } // the top floor of anything on the lot

// ---------- titles ----------
const ROMAN = ['', '', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const TITLES = [null,
  { name: 'Skyline Icon', says: 'Postcards, posters, and a crowd with cameras on the sidewalk', req: ICON_REQS },
  { name: 'City Landmark', says: 'Taxi drivers no longer ask for the address', req: [['People', () => reach(), 15000, 'hq'], ['Floors', highest, 85, 'floor'], ['Sports Arena', () => count('arena'), 1, 'arena']] },
  { name: 'National Treasure', says: 'Protected by law, and printed on a stamp', req: [['People', () => reach(), 18000, 'hq'], ['Civic Forum', () => count('forum'), 1, 'forum'], ['Rave reviews from VIPs', () => G.raves, 3, '', 'vip'], ['Goals met', () => G.jobs, 5, ''], ['Happiness', () => moodNow(), 70, '']] },
  { name: 'Wonder of the World', says: 'There were seven. Now there are eight', req: [['People', () => reach(), 22000, 'hq'], ['Floors', highest, 115, 'floor'], ['Rave reviews from VIPs', () => G.raves, 6, '', 'vip'], ['Sky Gardens', () => count('garden'), 2, 'garden'], ['Trophies', () => G.cups.length, 8, '']] },
  { name: 'Living Legend', says: 'Children everywhere draw this tower when they draw a city', req: [['People', () => reach(), 27000, 'hq'], ['Floors', highest, 145, 'floor'], ['Rave reviews from VIPs', () => G.raves, 10, '', 'vip'], ['Goals met', () => G.jobs, 15, ''], ['Trophies', () => G.cups.length, 16, '']] },
];
function titleAt(n) { // after the fifth it goes on for as long as anyone cares to play
  if (TITLES[n]) return TITLES[n]; const k = n - 5; return { name: `Living Legend ${ROMAN[k + 1] || k + 1}`, says: 'Still the one the others are measured against', req: [['Floors', highest, Math.min(MAXF - 5, 145 + 20 * k), 'floor'], ['People', () => reach(), 27000 + 5000 * k, 'hq'], ['Goals met', () => G.jobs, 15 + 7 * k, ''], ['Trophies', () => G.cups.length, 16 + 4 * k, ''], ['Earned since the last title', () => G.made, 3e7 + 1e7 * k, '$'], ['Happiness', () => moodNow(), 74, '']] };
}
const nextTitle = () => titleAt(G.rank + 1), titleGrant = n => 1e6 * n;
const reqShare = R => R.reduce((a, r) => a + clamp(r[1](G) / r[2], 0, 1), 0) / R.length;
function checkTitle() {
  if (quiet || G.stars < 5 || G.rank < 1) return; const T = nextTitle(); if (!T.req.every(r => r[1](G) >= r[2])) return;
  G.rank++; G.made = 0; const n = titleGrant(G.rank); earn(n); G.fame = Math.min(100, G.fame + 10); toast(`Skyward is now a ${T.name}. The city chips in ${fmt(n)}`, 'big', { k: 'crown', big: 1 }); HOOK.title(G.rank);
}
const mainGoal = () => { // the big one: name, requirements and how far along; never empty
  if (G.sc && !G.sc.done && HOOK.quest) { const q = HOOK.quest(); if (q) return q; }
  if (G.stars < 5) return { name: `${G.stars + 1} stars`, star: G.stars + 1, req: STAR_REQS[G.stars + 1] }; const T = nextTitle(); return { name: T.name, rank: G.rank + 1, says: T.says, req: T.req };
};

// ---------- short goals ----------
const nice = (n, s = 1) => { const k = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - s); return Math.ceil(n / k) * k; };
const emptyShare = () => { const m = market(), n = m.no + m.nc; return n ? (m.vo + m.vc) / n : 0; };
const lately = i => { const L = G.ledger.days.slice(0, 7); return L.length ? L.reduce((a, d) => a + (d[i] || 0), 0) / L.length : 0; }, growth = () => { const H = G.hist.slice(-8); return H.length > 1 ? (H[H.length - 1][2] - H[0][2]) / (H.length - 1) : 0; }; // a goal asks for about what the last week could do, so it is never met by the time it is read
const JOBS = { // now: where we are. make: [target, days, reward] or null when it makes no sense today
  people: { w: 3, icon: 'users', tool: 'office', text: n => `Reach ${n.toLocaleString()} tenants and guests`, now: () => G.pop, make: () => { const d = randInt(6, 9); return [nice(Math.max(G.pop * rand(1.02, 1.05) + 12, G.pop + growth() * d * .9), 2), d, .7]; } },
  crowd:  { w: 3, icon: 'ticket', tool: 'restaurant', text: n => `Welcome ${n.toLocaleString()} visitors in one day`, now: () => Math.max(G.visN, G.goal && G.goal.k === 'crowd' ? G.goal.c : 0), make: () => G.vis > 60 && [nice(G.vis * rand(1.04, 1.14), 2), randInt(4, 7), .6] },
  build:  { w: 3, icon: 'crane', tool: 'office', text: n => `Build ${n} new rooms`, now: () => G.goal ? G.goal.c : 0, make: () => { const d = randInt(4, 7), n = lately('n') * d * .9; return [Math.max(clamp(Math.round(6 + G.stars * 2 + rand(0, 6)), 6, 24), n > 24 ? Math.round(n / 5) * 5 : Math.round(n)), d, .5]; } },
  floors: { w: 3, icon: 'up', tool: 'floor', text: n => `Reach floor ${n}`, now: highest, make: () => highest() + 3 <= G.top && [Math.min(G.top, highest() + randInt(3, 6)), randInt(6, 9), .7] },
  mood:   { w: 2, icon: 'heart', text: n => `Get average happiness to ${n}%`, now: () => moodNow(), make: () => moodNow() < 82 && [Math.min(85, moodNow() + randInt(1, 3)), randInt(4, 7), .6] },
  trash:  { w: 4, icon: 'recycle', tool: 'recycle', text: () => 'Clear up the trash', now: () => G.trash ? 0 : 1, make: () => G.trash > 1 && [1, 8, .7] },
  full:   { w: 2, icon: 'home', text: n => `Fill the tower: at least ${n}% taken`, now: () => Math.floor(100 * (1 - emptyShare())), make: () => emptyShare() > .06 && [Math.min(98, Math.ceil(100 * (1 - emptyShare() * .5))), randInt(4, 7), .5] },
  money:  { w: 2, icon: 'coins', text: n => `Take in ${fmt(n)} this week`, now: () => (G.goal ? G.goal.c : 0) + G.ledger.inc, make: () => { const L = G.ledger.days.slice(0, 7); return L.length > 6 && [nice(L.reduce((a, d) => a + d.inc, 0) * rand(1.02, 1.12)), 7, .7]; } },
  family: { w: 2, icon: 'family', tool: 'family', text: n => `${n} homes with children`, now: () => homesWithKids().length, make: () => G.stars >= 2 && [homesWithKids().length + randInt(2, 4), randInt(7, 10), .5] },
  wins:   { w: 2, icon: 'ball', text: n => n > 1 ? `See the ${town().team.n} win ${n} games` : `See the ${town().team.n} win a game`, now: () => G.goal ? town().team.wins - G.goal.c : 0, make: () => G.stars >= 3 && seasonDay(today()) < 12 && (Math.random() < .5 ? [1, 5, .4] : [2, 9, .6]) },
  invent: { w: 3, icon: 'flask', tool: 'lab', text: () => 'Have the lab finish an invention', now: () => G.goal ? G.lab.n - G.goal.c : 0, make: () => { const r = labRate(), k = G.lab.on, d = r && LINES[k] && canStudy(k) ? Math.ceil((needOf(k) - (G.lab.p[k] || 0)) / r) : 99; return d < 9 && [1, d + 2, .5]; } },
  fame:   { w: 2, icon: 'star', tool: 'club', text: n => `Raise the tower's fame to ${n}`, now: () => Math.floor(G.fame), make: () => G.fame < 90 && G.fame > 5 && [Math.min(95, Math.ceil(G.fame + rand(4, 8))), randInt(6, 9), .6] },
};
const PAY = [0, .1, .12, .2, .3, .5], LEAST = [0, 4e4, 6e4, 6e4, 0, 0]; // a nice extra while the tower is young, not a shortcut to five stars, but always enough to build something with
const jobPay = share => Math.max(evPay(share * PAY[G.stars] * (1 + .1 * Math.min(5, G.streak))), Math.round(LEAST[G.stars] * share / .6 / 1000) * 1000);
function newJob() {
  const young = G.stars < 2 && !G.jobs && !G.sc; let L = Object.keys(JOBS).filter(k => !young || k === 'people' || k === 'build').filter(k => k !== (G.goal ? G.goal.k : lastJob)).map(k => [k, JOBS[k].make()]).filter(q => q[1]); if (!L.length) L = [['build', JOBS.build.make()]];
  let r = Math.random() * L.reduce((a, [k]) => a + JOBS[k].w, 0), p = L[0]; for (const q of L) if ((r -= JOBS[q[0]].w) <= 0) { p = q; break; }
  const [k, [n, days, share]] = p; G.goal = { k, n, end: today() + days, pay: jobPay(share), c: k === 'wins' ? town().team.wins : k === 'invent' ? G.lab.n : 0, day: today(), from: 0 }; G.goal.from = k === 'build' || k === 'money' ? 0 : JOBS[k].now(); return G.goal;
}
const jobText = g => JOBS[g.k].text(g.n), jobShare = g => { const v = JOBS[g.k].now(), a = Math.min(g.from, g.n - 1); return clamp((v - a) / (g.n - a), 0, 1); };
function checkJob(h) {
  const g = G.goal; if (!g) { if (today() > 0 || h > 12 || G.began) { const q = newJob(); news(JOBS[q.k].icon, 'A new goal', `${jobText(q)} by the end of day ${q.end + 1}, for ${fmt(q.pay)}`, { goal: 1 }); } return; }
  if (g.k === 'crowd') g.c = Math.max(g.c, G.visN);
  if (JOBS[g.k].now() >= g.n) { G.goal = null; G.jobs++; G.streak++; earn(g.pay); G.fame = Math.min(100, G.fame + 1.5); lastJob = g.k; news('check', 'Goal met', `${jobTextOf(g)}. ${fmt(g.pay)} in the bank${G.streak > 1 ? `, and ${G.streak} in a row` : ''}`, { good: 1 }); HOOK.event({ k: 'goal' }); }
  else if (today() > g.end) { G.goal = null; G.streak = 0; lastJob = g.k; toast(`Out of time: ${jobTextOf(g)}. A new goal is on its way`, '', { k: 'clock', q: 1 }); }
}
function skipJob() { if (!G.goal) return false; G.streak = 0; newJob(); return true; } // not today: something else, and the row of goals met starts over
let lastJob = ''; const jobTextOf = g => JOBS[g.k].text(g.n);

// ---------- awards ----------
const share01 = (v, a, b) => clamp((v - a) / (b - a), 0, 1);
const AWARDS = { // good ones: how clearly we deserve it, 0 to 1. bad ones too
  happy:  { icon: 'heart', name: 'Happiest Tenants', why: 'Nobody complained. Not even about the elevators', v: () => share01(moodNow(), 74, 92) },
  night:  { icon: 'mask', name: 'Best Night Out', why: 'Come for dinner, leave after breakfast', v: () => venues().length >= 8 ? share01(G.fame, 70, 100) : 0 },
  ideas:  { icon: 'flask', name: 'Brightest Building', why: 'Even the elevators have ideas now', v: () => share01(G.lab.n, 6, 24) },
  family: { icon: 'family', name: 'Best Place to Grow Up', why: 'A school run without crossing a street', v: () => homesWithKids().length >= 15 ? share01(moodNow(), 60, 85) * (running('school') ? 1 : .6) : 0 },
  clean:  { icon: 'recycle', name: 'Cleanest Tower', why: 'You could eat off the lobby floor. Please don\'t', v: () => G.trash || !count('recycle') ? 0 : share01(trashRoom() / Math.max(1, reach()), 1, 1.4) * .5 + .4 },
  green:  { icon: 'tree', name: 'Greenest Skyline', why: 'Trees at the top, warm rock at the bottom', v: () => .45 * Math.min(1, count('garden') / 2) + .35 * Math.min(1, count('power')) + .2 * share01(count('recycle'), 1, 4) },
  hotel:  { icon: 'bed', name: 'Hotel of the Year', why: 'Fresh sheets, high floors, no pests', v: () => countCat('hotel') >= 25 && !catObjs('hotel').some(u => u.pests) ? share01(catObjs('hotel').reduce((a, u) => a + rating(u), 0) / countCat('hotel'), 55, 85) : 0 },
  work:   { icon: 'briefcase', name: 'Address of the Year', why: 'Every company wants it on the business card', v: () => countCat('office') >= 60 ? share01(1 - emptyShare(), .9, 1) : 0 },
  tall:   { icon: 'up', name: 'Tallest Climber', why: 'Clouds have started going around', v: () => share01(highest(), 40, 140) },
  depth:  { icon: 'dig', name: 'Deepest Thinking', why: 'As much going on below the street as above it', v: () => share01(allObjs().filter(o => o.f < 0 && TYPES[o.type]).length, 12, 40) },
};
const SHAMES = {
  smell: { icon: 'recycle', name: 'Smelliest Block', why: 'The trash was hard to miss', v: () => share01(G.trash, 3, 12) },
  slow:  { icon: 'lift', name: 'Longest Wait for an Elevator', why: 'Some tenants have grown beards', v: () => share01(62 - moodNow(), 0, 20) },
  blank: { icon: 'home', name: 'Most Empty Rooms', why: 'Echoes on every floor', v: () => share01(emptyShare(), .15, .5) },
};
function giveAwards(d) { // every 14 days: twice a year
  const won = Object.keys(AWARDS).map(k => [k, AWARDS[k].v() * (G.cups.slice(-6).some(c => c.k === k) ? .55 : 1) + Math.random() * .12]).filter(q => q[1] > .42).sort((a, b) => b[1] - a[1]).slice(0, 2), bad = Object.keys(SHAMES).map(k => [k, SHAMES[k].v()]).filter(q => q[1] > .3).sort((a, b) => b[1] - a[1])[0];
  for (const [k] of won) { HOOK.cup(k); G.fame = Math.min(100, G.fame + 2); } if (bad) G.fame = Math.max(0, G.fame - 4);
  const n = won.length ? evPay(.3) * won.length : 0; if (n) earn(n);
  if (!won.length && !bad) { news('trophy', 'The City Tower Awards', 'Nothing for us this time. The judges come back in two weeks', { q: 1 }); return; }
  news('trophy', won.length ? `Award: ${won.map(([k]) => AWARDS[k].name).join(' and ')}` : `An award nobody wants: ${SHAMES[bad[0]].name}`, won.length ? `${AWARDS[won[0][0]].why}. ${fmt(n)} in prizes${bad ? `. Less proud of this one: ${SHAMES[bad[0]].name}` : ''}` : SHAMES[bad[0]].why, won.length ? { good: 1, big: 1 } : { bad: 1 });
}
const cup = (k, x) => { G.cups.push({ d: today() + 1, k, ...(x ? { x } : {}) }); if (G.cups.length > 300) G.cups.shift(); };
const cupInfo = c => c.k === 'cup' ? { icon: 'trophy', name: 'The City Cup', why: `Won by the ${c.x || 'home team'}` } : c.k === 'summit' ? { icon: 'globe', name: 'The Skyward Accord', why: 'Signed on our balcony' } : c.k === 'medal' ? { icon: 'medal', name: c.x || 'Scenario', why: 'Scenario finished' } : c.k === 'finds' ? { icon: 'dig', name: 'Nothing Left to Find', why: 'Everything buried around the tower is on show' } : AWARDS[c.k] || { icon: 'trophy', name: 'Award', why: '' };

// ---------- what autopilot does about it ----------
const KEEP = { arena: [2, 20, 24], forum: [2, 18, 30], school: [1, 14, 34] }; // big rooms go low, where people can reach them: lowest floor, width, highest floor
function missing() { // the big rooms this tower should have by now
  const out = [], T = G.stars >= 5 ? nextTitle().req : []; if (G.stars >= 3 && schoolKids() > 14 && count('school') < Math.min(4, Math.ceil(schoolKids() / SEATS))) out.push('school');
  if (G.stars >= 5) { if (!count('arena')) out.push('arena'); if (!count('forum') && (G.rank >= 2 || count('arena'))) out.push('forum'); if (T.some(r => r[3] === 'garden' && count('garden') < r[2]) && count('garden')) out.push('garden'); } return out;
}
const wish = f => { for (const t of missing()) if (purse(t) > TYPES[t].cost * 1.2 && (t === 'garden' ? f >= 50 : f >= KEEP[t][0] && f <= KEEP[t][2])) return t; return ''; };
function extras() { // hourly: the big rooms on floors that are already there, and a hand for the right candidate
  apBeam();
  const h = clock(), full = towerTop() >= Math.min(34, G.top) || h2full(), ra = BLOCKS[0].wings[1][0]; for (const t of full ? missing() : []) {
    const T = TYPES[t]; if (purse(t) < T.cost + 200000) { if (T.cost < 5e5) saveFor(T.cost + 200000, `${anA(T.name)} ${T.name}`); continue; } // the dear ones come out of the savings jar
    let f = t === 'garden' ? gardenSpot() || clearWing(50, 20, undefined, tallOf(t)) : clearWing(KEEP[t][0], T.w, KEEP[t][2], tallOf(t)); if (f && checkUnit(t, f, ra).ok) { opening(placeUnit(t, f, ra)); paidJar(t); apLog(`Opened ${anA(T.name)} ${T.name} on ${flName(f)}`); break; }
  }
  const r = G.town && G.town.race; if (r && r.bk < 0 && h > 12 && spare() > backCost() * 5) { const want = [offers().length && canGrow() ? 'builder' : '', 'transit', 'thrift', 'homes', 'night', 'green'], i = r.c.map((c, i) => [want.indexOf(c.p), i]).filter(q => q[0] >= 0).sort((a, b) => a[0] - b[0])[0]; if (i) back(i[1]); }
}
const big = () => { // what the savings jar is for: a landmark, or more room once the city's limit is reached
  const full = towerTop() >= Math.min(34, G.top) || h2full(), L = full ? missing().filter(t => TYPES[t].cost > 5e5).map(t => ({ k: t, cost: TYPES[t].cost + 200000, what: `${anA(TYPES[t].name)} ${TYPES[t].name}`, s: .5 })) : [], o = canGrow() && h2full() && offers()[0]; if (G.stars >= BEAM.star && !G.beam) L.unshift({ k: 'beam', cost: BEAM.cost, what: 'lights on the front of the tower', s: .4 }); if (o) L.push({ k: 'permit', cost: o.cost, what: o.name, s: .65 }); return L;
};
function expand() { // everything the city allows is built: the next permit or lot
  const o = canGrow() && offers()[0]; if (!o || purse('permit') < o.cost) return false;
  if (!buyRoom(o.k)) return false; paidJar('permit'); apLog(`Bought ${o.name} for ${fmt(o.cost)}`); return true;
}
const aim = () => { const r = nextTitle().req.find(q => q[0] === 'People'); return r ? r[2] : 0; };

// ---------- by the hour and by the day ----------
const cleanGoal = o => { if (!o || !Object.hasOwn(JOBS, o.k)) return null; const g = { k: o.k }; for (const k of ['n', 'end', 'pay', 'c', 'day', 'from']) g[k] = Number.isFinite(+o[k]) ? +o[k] : 0; return g.n > 0 ? g : null; };
const cleanCups = L => Array.isArray(L) ? L.filter(c => c && typeof c.k === 'string').slice(-300).map(c => ({ d: +c.d || 0, k: c.k.slice(0, 12), ...(c.x ? { x: String(c.x).slice(0, 60) } : {}) })) : [];
{
  const { surprise: hourWas, daily: dayWas, pull: pullWas } = HOOK;
  HOOK.surprise = h => { hourWas(h); if (quiet) return; if (G.stars >= 2 || G.began || today() >= 3) checkJob(h); checkTitle(); };
  HOOK.daily = (d, wd) => { dayWas(d, wd); if (quiet) return; const L = G.ledger.days[0]; if (L) { G.made += L.inc; if (G.goal && G.goal.k === 'money') G.goal.c += L.inc; } if (d && d % 14 === 0 && G.stars >= 2) giveAwards(d); };
  HOOK.pull = () => pullWas() * (quiet ? 1 : 1 + .04 * Math.min(6, G.rank));
  HOOK.clean = (k, o) => k === 'goal' ? cleanGoal(o) : k === 'cups' ? cleanCups(o) : k === 'town' ? cleanTown(o) : k === 'sc' && HOOK.cleanSc ? HOOK.cleanSc(o) : null;
  Object.assign(HOOK, { cup, wish, extras, expand, big, aim });
}

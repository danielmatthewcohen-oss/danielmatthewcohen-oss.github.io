'use strict';
/* Skyward — the city around the tower: a home team with a season, a cup and a parade, and city politics with
   elections, debates and votes that change the rules for a while. Every team, party and person here is made up.
   Part of the simulation (no drawing, no page). Loads after family.js. Practice towers do without it. */

const TEAMS = ['Comets', 'Herons', 'Foghorns', 'Lanterns', 'Night Owls', 'Otters', 'Voltage', 'Lamplighters', 'Tugboats', 'Kingfishers'];
const FIXTURES = { 2: 'home', 5: 'away', 9: 'home', 12: 'away', 16: 'home', 19: 'away', 23: 'semi', 25: 'final' }; // day of the season (28 days) and where they play
const POLICY = { // what each kind of mayor changes until the next election
  builder: { icon: 'crane', name: 'Build higher', says: 'Permits and land cost a quarter less' },
  transit: { icon: 'train', name: 'Trains all night', says: '12% more visitors come to the tower' },
  green:   { icon: 'recycle', name: 'A clean city', says: 'Trash trucks come more often, so recycling goes a third further' },
  thrift:  { icon: 'coins', name: 'Lower taxes', says: 'Daily upkeep is 12% lower' },
  homes:   { icon: 'family', name: 'Families first', says: 'Homes sell for 15% more' },
  night:   { icon: 'mask', name: 'A city that stays up', says: '20% bigger crowds after 6 PM' },
};
const VOTES = {
  late: { name: 'Later closing times', says: 'evening crowds grow by 15% for two weeks', when: () => venues().length > 3 },
  free: { name: 'Free subway weekends', says: 'weekend crowds grow by a third for two weeks', when: () => running('metro') },
  park: { name: 'A park across the street', says: 'every tenant is a little happier for two weeks', when: () => G.pop > 300 },
};
const VOTE_CYCLE = 56, CAMPAIGN = 36, DEBATE = 44, ELECTION = 50; // days
const newTown = () => ({ team: { n: pick(TEAMS), y: -1, w: 0, l: 0, pow: 0, kit: 0, in: 0, wins: 0 }, mayor: null, race: null, rule: null, parade: 0, mad: 0 });
const town = () => G.town || (G.town = newTown());
const seasonDay = d => d % 28, voteDay = d => d % VOTE_CYCLE;
const policy = k => !!(G.town && G.town.mayor && G.town.mayor.p === k), ruleOn = k => !!(G.town && G.town.rule && G.town.rule.k === k && G.town.rule.end > today());
const homeGame = d => { const f = FIXTURES[seasonDay(d)]; return !!f && f !== 'away' && running('arena') && ((f !== 'semi' && f !== 'final') || town().team.in > (f === 'final' ? 1 : 0)); };
const debateOn = d => voteDay(d) === DEBATE && !!town().race;
function tonight(u, h) {
  if (quiet) return 0; const d = today(); if (u.type === 'arena') return homeGame(d) ? (h === 18 ? 130 : 0) : h >= 10 && h <= 16 ? 5 : 0;
  return h === 18 ? (debateOn(d) ? 95 : d % 2 ? 34 : 0) : h >= 10 && h <= 15 ? 2 : 0;
}

// ---------- the home team ----------
function newSeason(d) { const t = town().team; Object.assign(t, { y: Math.floor(d / 28), w: 0, l: 0, pow: rand(-.1, .1), kit: 0, in: 0 }); }
const winOdds = f => { const t = town().team; return clamp(.46 + t.pow + (t.kit ? .1 : 0) + (HOOK.scorer() ? .05 : 0) + (running('arena') ? .06 : 0) + (f === 'away' ? -.05 : .06), .2, .85); };
function playGame(f, d) {
  const T = town(), t = T.team; if ((f === 'semi' && t.in < 1) || (f === 'final' && t.in < 2)) return; const won = Math.random() < winOdds(f), other = pick(TEAMS.filter(n => n !== t.n)), a = randInt(2, 6), b = randInt(0, a - 1), score = won ? `${a}–${b}` : `${b}–${a}`, here = running('arena');
  if (won) { t.w++; t.wins++; } else t.l++; if (won && here) for (const u of catObjs('condo')) if (u.occ) u.ev = Math.min(100, u.ev + 1); if (won) G.fame = Math.min(100, G.fame + .5);
  if (f === 'final') {
    if (won) { T.parade = d + 2; G.fame = Math.min(100, G.fame + 8); const n = evPay(.8); earn(n); HOOK.cup('cup', t.n); news('trophy', `The ${t.n} won the cup!`, `${score} in the final${HOOK.scorer() ? `, and ${HOOK.scorer()} scored the last one` : ''}. A parade fills the street tomorrow, and the sponsors sent ${fmt(n)}`, { good: 1, street: 1, big: 1 }); HOOK.event({ k: 'party' }); }
    else news('ball', `The ${t.n} lost the final`, `${score} against the ${other}. ${HOOK.scorer() ? `${HOOK.scorer()} was the last to leave the bench` : 'There is always next season'}`, { big: 1, q: 1 }); return;
  }
  if (f === 'semi') { if (won) t.in = 2; news('ball', won ? `The ${t.n} are in the final!` : `The ${t.n} are out`, won ? `They beat the ${other} ${score}. The final is in two days` : `The ${other} won the semifinal ${b}–${a}`, won ? { good: 1, big: 1, q: !running('arena') } : { q: 1 }); return; }
  toast(`The ${t.n} ${won ? 'beat' : 'lost to'} the ${other}, ${score}. They are ${t.w}–${t.l} this season`, '', { k: 'ball', q: 1 });
  if (seasonDay(d) === 19) { if (t.w >= 3) { t.in = 1; toast(`The ${t.n} made the playoffs!`, running('arena') ? 'big' : '', { k: 'ball', big: 1, q: !running('arena'), more: 'The Sports Arena fills up for every game' }); } else toast(`The ${t.n} missed the playoffs with ${t.w} wins`, '', { k: 'ball', q: 1 }); }
}

// ---------- city hall ----------
function startRace() {
  const P = Object.keys(POLICY).filter(k => !policy(k)), c = []; const us = HOOK.runner(); if (us) c.push({ n: us, p: P.splice(Math.max(0, P.indexOf('homes')), 1)[0] }); while (c.length < 3) c.push({ n: newName(), p: P.splice(Math.floor(Math.random() * P.length), 1)[0] });
  town().race = { c, bk: -1 }; news('vote', 'The race for mayor is on', `${c.map(q => q.n).join(', ')}. Each promises something different: see the City page`, { q: G.auto, page: 'city' });
}
const backCost = () => evPay(.25);
function back(i) { // help one of them; it improves their chances, but it's no guarantee
  const r = town().race; if (!r || r.bk >= 0 || !r.c[i]) return false; const c = backCost(); if (G.money < c) { toast('Not enough money', 'bad'); return false; } spend(c); r.bk = i; toast(`${G.auto ? 'Autopilot: ' : ''}${G.auto ? 'b' : 'B'}acked ${r.c[i].n} for mayor`, G.auto ? 'auto' : ''); return true;
}
function election() {
  const T = town(), r = T.race; if (!r) return; const w = r.c.map((q, i) => 1 + (r.bk === i ? 1.3 : 0) + HOOK.friends(q.n) + Math.random() * .4); let q = Math.random() * w.reduce((a, b) => a + b, 0), i = w.findIndex(v => (q -= v) <= 0); if (i < 0) i = 0;
  const c = r.c[i], mine = r.bk === i; T.mayor = { n: c.n, p: c.p, d: today() }; T.race = null; if (mine) G.fame = Math.min(100, G.fame + 3);
  news('vote', `${c.n} is the new mayor`, `${POLICY[c.p].says}, until the next election${mine ? '. They remember who helped' : ''}`, { good: mine ? 1 : 0, big: 1 }); HOOK.elected(c.n);
}

// ---------- surprises from the stands and from city hall ----------
Object.assign(EVENTS, {
  kit: { w: 2.4, icon: 'ball', name: 'Shirt sponsor', star: 2, hours: [8, 18], when: () => !town().team.kit && seasonDay(today()) < 16, run: () => ({ ask: 1, end: G.tick + 5 * TPH, cost: evPay(.3), who: town().team.n }),
    yes: ev => { spend(ev.cost); town().team.kit = 1; G.fame = Math.min(100, G.fame + 3); ev.end = G.tick + 1; news('ball', `The ${ev.who} wear our name`, 'Better gear, and Skyward on every shirt this season. Their chances just went up', { good: 1 }); }, done() {} },
  stairs: { w: 2.4, icon: 'up', name: 'Stair race', star: 2, hours: [7, 11], when: () => towerTop() >= 12, run: () => ({ ask: 1, end: G.tick + 3 * TPH, pay: offerPay(.3), n: 60 + 20 * G.stars }),
    yes: ev => { ev.end = untilHour(15); earn(ev.pay); const L = allObjs().filter(o => (isFun(o.type) || o.type === 'lobby') && !shut(o) && o.f > 1 && o.type !== 'ballroom').sort((a, b) => b.f - a.f), u = L.find(o => TYPES[o.type].price) || somewhere(12); if (u) for (let i = 0; i < ev.n; i++) { const p = makePerson('visitor', 0); p.stay = [90, 200]; sched(G.tick + randInt(20, 2 * TPH), p, u.id); } news('up', 'The stair race has started', `${ev.n} runners, ${towerTop()} floors, ${fmt(ev.pay)} in entry fees`, { good: 1 }); },
    done: () => { G.fame = Math.min(100, G.fame + 2); news('up', `${newName()} won the stair race`, `To the ${towerTop()}th floor in ${Math.round(towerTop() * rand(.16, .2))} minutes and ${randInt(1, 59)} seconds`, { q: 1 }); } },
  marathon: { w: 1.8, icon: 'flag', name: 'City marathon', star: 1, hours: [7, 9], when: () => dow() >= 5 && G.vis >= 40, run: () => { news('flag', 'The city marathon runs past our door', '40% more visitors until 6 PM', { good: 1, street: 1 }); return { end: untilHour(18) }; }, done: () => toast('The last marathon runners have gone home', '', { q: 1 }) },
  fans: { w: 1.6, icon: 'ball', name: 'Open practice', star: 5, hours: [8, 11], when: () => running('arena') && !homeGame(today()), run: () => { const u = objsOf('arena').find(o => !shut(o)), n = 60 + 2 * homesWithKids().length; for (let i = 0; i < 60; i++) { const p = makePerson('visitor', 0); sched(G.tick + randInt(TPH, 4 * TPH), p, u.id); } for (const h of homesWithKids()) h.ev = Math.min(100, h.ev + 5); news('ball', `The ${town().team.n} practice with the doors open`, `Children from ${homesWithKids().length} homes in the tower got in free`, { good: 1, id: u.id, q: 1 }); return true; } },
  rally: { w: 2, icon: 'vote', name: 'Campaign rally', star: 3, hours: [8, 14], when: () => !!town().race, run: () => { const c = pick(town().race.c); return { ask: 1, end: G.tick + 4 * TPH, pay: offerPay(.35), who: c.n, title: POLICY[c.p].name }; },
    yes: ev => { earn(ev.pay); ev.end = untilHour(20); news('vote', `${ev.who} is speaking outside`, `"${ev.title}!" ${fmt(ev.pay)} for the use of the plaza, and a crowd with it`, { street: 1 }); }, done: () => toast('The rally is over, and somebody even picked up the flyers', '', { q: 1 }) },
  summit: { w: 1.8, icon: 'globe', name: 'World summit', star: 5, hours: [8, 14], when: () => countCat('hotel') >= 15 && count('guard') > 0 && (running('forum') || running('ballroom')), run: () => ({ ask: 1, end: G.tick + 5 * TPH, cost: offerPay(.2), pay: offerPay(1.5), n: randInt(7, 19) }),
    yes: ev => { spend(ev.cost); ev.end = untilHour(20) + TPD; news('globe', `${ev.n} world leaders are on their way`, `Two days of talks. More guards and a clean tower make it safer`, { good: 1, street: 1 }); },
    done: ev => { if (Math.random() < clamp(.48 + .14 * count('guard') - G.trash * .02 - (burning().length ? .3 : 0), .2, .95)) { earn(ev.pay); G.fame = Math.min(100, G.fame + 6); news('globe', 'The summit made history', `They signed it on our balcony. ${fmt(ev.pay)}, and the photo is on every front page`, { good: 1 }); HOOK.cup('summit'); } else { const n = Math.round(ev.pay * .35 / 1000) * 1000; earn(n); news('globe', 'The summit ended early', `Someone with a banner got past security. They paid ${fmt(n)} and left`, { bad: 1 }); } } },
  vote: { w: 2.2, icon: 'vote', name: 'Council vote', star: 3, hours: [8, 15], when: () => !(town().rule && town().rule.end > today()) && Object.keys(VOTES).some(k => VOTES[k].when()), run: () => { const k = pick(Object.keys(VOTES).filter(k => VOTES[k].when())); return { ask: 1, end: G.tick + 5 * TPH, cost: evPay(.25), who: k, title: VOTES[k].name }; },
    yes: ev => { spend(ev.cost); ev.end = untilHour(18); toast(`Campaigning for "${ev.title}". The council votes at 6 PM`); },
    done: ev => { const V = VOTES[ev.who]; if (!V) return; if (Math.random() < .78) { town().rule = { k: ev.who, end: today() + 14 }; news('vote', `The council said yes: ${V.name.toLowerCase()}`, `From now on, ${V.says}`, { good: 1 }); } else news('vote', 'The council said no', `"${V.name}" lost by ${pick(['one vote', 'two votes', 'three votes'])}`); } },
  protest: { bad: 1, w: 1.8, icon: 'vote', name: 'Protest', star: 3, hours: [8, 15], when: () => G.trash > 4 || moodNow() < 64 || towerTop() >= 60, run: () => ({ ask: 1, end: G.tick + 5 * TPH, cost: evPay(.25), who: G.trash > 4 ? 'the trash' : moodNow() < 64 ? 'the way tenants are treated' : 'the shadow the tower casts' }),
    yes: ev => { spend(ev.cost); ev.end = G.tick + 2 * TPH; }, done: () => { G.fame = Math.min(100, G.fame + 2); news('vote', 'The protest ended with a handshake', 'You listened, and the neighbors noticed: 2 more fame', { good: 1 }); },
    no: ev => { G.fame = Math.max(0, G.fame - 5); town().mad = G.tick + TPD; news('vote', 'The protest is on the evening news', `${G.tick < ev.end ? 'We had nothing to say to them' : 'Nobody talked to them'} about ${ev.who}. 5 less fame, and a quarter fewer visitors for a day`, { bad: 1 }); } },
  inspect: { w: 1.8, icon: 'shield', name: 'City inspection', star: 3, hours: [9, 15], when: () => today() > 12, run: () => {
    const bad = []; if (G.trash > 2) bad.push('trash'); if (!running('guard')) bad.push('no security'); if (!running('clinic')) bad.push('no clinic'); if (wrecks().length) bad.push('damaged rooms'); if (catObjs('hotel').some(u => u.dirty > 1)) bad.push('dirty hotel rooms');
    if (!bad.length) { const n = offerPay(.2); earn(n); G.fame = Math.min(100, G.fame + 3); news('shield', 'The city inspector found nothing to complain about', `A gold certificate for the lobby, and ${fmt(n)} back in fees`, { good: 1 }); } else { const n = evPay(.08) * bad.length; spend(n); news('shield', `The city inspector fined us ${fmt(n)}`, `On the list: ${bad.join(', ')}`, { bad: 1 }); } return true; } },
});

// ---------- by the hour and by the day ----------
function cityHour(h) {
  if (quiet || G.stars < 2) return; const d = today(), T = town(), f = FIXTURES[seasonDay(d)], v = voteDay(d);
  if (T.team.y !== Math.floor(d / 28)) newSeason(d);
  if (h === 12 && homeGame(d) && (f === 'semi' || f === 'final')) news('ball', f === 'final' ? 'The cup final is here tonight' : 'The semifinal is here tonight', `The ${T.team.n} play at 7 PM in the Sports Arena`, { good: 1 });
  if (h === 22 && f) playGame(f, d);
  if (G.stars >= 3) { if (h === 9 && v >= CAMPAIGN && v < ELECTION - 2 && !T.race) startRace(); if (h === 12 && debateOn(d) && running('forum')) news('vote', 'The big debate is here tonight', 'All three candidates, 7 PM, in the Civic Forum', { good: 1, q: 1 }); if (h === 20 && T.race && (v >= ELECTION || v < CAMPAIGN)) election(); }
}
function cityDay() { if (ruleOn('park')) for (const u of allObjs()) if (u.occ && u.ev != null) u.ev = Math.min(100, u.ev + 1.2); }
const cleanTown = o => { // from a save
  if (!o || typeof o !== 'object') return null; const T = newTown(), t = o.team || {}, str = v => String(v || '').slice(0, 50); if (TEAMS.includes(t.n)) T.team.n = t.n; for (const k of ['y', 'w', 'l', 'pow', 'kit', 'in', 'wins']) if (Number.isFinite(+t[k])) T.team[k] = +t[k];
  for (const k of ['parade', 'mad']) if (Number.isFinite(+o[k])) T[k] = +o[k]; if (o.mayor && Object.hasOwn(POLICY, o.mayor.p)) T.mayor = { n: str(o.mayor.n), p: o.mayor.p, d: +o.mayor.d || 0 };
  if (o.race && Array.isArray(o.race.c) && o.race.c.length === 3 && o.race.c.every(c => c && Object.hasOwn(POLICY, c.p))) T.race = { c: o.race.c.map(c => ({ n: str(c.n), p: c.p })), bk: clamp(Math.round(+o.race.bk) || 0, -1, 2) }; if (o.rule && Object.hasOwn(VOTES, o.rule.k)) T.rule = { k: o.rule.k, end: +o.rule.end || 0 }; return T;
};
{
  const { surprise: hourWas, daily: dayWas, pull: pullWas } = HOOK;
  HOOK.surprise = h => { cityHour(h); hourWas(h); }; HOOK.daily = (d, wd) => { dayWas(d, wd); if (!quiet) cityDay(); };
  HOOK.pull = () => { let k = pullWas(); if (quiet || !G.town) return k; const T = G.town, h = clock(), late = h >= 18 || h < 4; if (policy('transit')) k *= 1.12; if (policy('night') && late) k *= 1.2; if (ruleOn('late') && late) k *= 1.15; if (ruleOn('free') && dow() >= 5) k *= 1.33; if (T.parade >= today()) k *= 1.35; if (T.mad > G.tick) k *= .75; if (evOn('marathon')) k *= 1.4; if (evOn('rally')) k *= 1.12; return k; };
  Object.assign(HOOK, { tonight, tax: () => policy('thrift') ? .88 : 1, bins: () => policy('green') ? 1.33 : 1, homes: () => quiet ? 1 : (policy('homes') ? 1.15 : 1) * (running('school') ? 1.1 : 1), cup() {} });
}

'use strict';
/* Skyward — surprises: earthquakes, storms, power cuts and burst pipes, and banquets, film crews, festivals and
   other strokes of luck. Part of the simulation (no drawing, no page). Loads after life.js. Practice towers do
   without it, so what autopilot has learned stays comparable. */

const OFTEN = [['Off', 0, 0, 0], ['Rare', 34, .4, 6], ['Sometimes', 16, 1, 2.5], ['Often', 7, 2, 1.3]]; // name, days between disasters, how likely fires and thieves are, days between offers and other good news
const HOSTS = ['The Harbor Rowing Club', 'The Architects\' Guild', 'The Children\'s Hospital', 'The Botanical Society', 'The City Orchestra', 'The Night Bakers\' Union', 'The Lighthouse Trust', 'The Jazz Foundation', 'The Mountain Rescue Team', 'The Old Bridge Society'];
const LUCK = [n => `A former tenant remembered the tower in their will: ${n}`, n => `The city gave the tower a design award: ${n}`, n => `A dusty painting in the lobby turned out to be real. It sold for ${n}`, n => `A travel show paid ${n} to use a picture of the tower`, n => `The tower won the city's friendliest building prize: ${n}`];
let gala = []; // how long banquet guests waited for elevators

const EVENTS = { // w: how likely next to the others; hours: when it can start; when: what the tower needs first
  quake:      { bad: 1, w: 2,   icon: 'quake', name: 'Earthquake',   star: 2, hours: [7, 20], when: () => towerTop() >= 3, run: quake },
  blackout:   { bad: 1, w: 2.4, icon: 'bolt',  name: 'Power cut',    star: 2, hours: [7, 20], when: () => shafts().length > 0, run: blackout, done: lightsOn },
  flood:      { bad: 1, w: 2,   icon: 'drop',  name: 'Burst pipe',   star: 2, hours: [7, 20], when: () => soakable().length > 1, run: flood },
  storm:      { bad: 1, w: 2.4, icon: 'storm', name: 'Storm',        star: 2, hours: [9, 19], when: () => towerTop() >= 3, run: storm, done: () => news('storm', 'The storm has passed', 'The sky is clearing') },
  banquet:    { w: 4,   icon: 'cheers', name: 'Banquet',       star: 2, hours: [8, 13],  when: () => !!hallFor(), run: banquet, yes: hostBanquet, done: banquetOver },
  film:       { w: 2.4, icon: 'film',   name: 'Film crew',     star: 2, hours: [7, 12],  when: () => towerTop() >= 5, run: filmCrew, yes: filming, done: wrap },
  festival:   { w: 2.4, icon: 'flag',   name: 'Street festival', star: 1, hours: [8, 15], when: () => G.vis >= 40, run: festival, yes: sponsor, done: () => news('flag', 'The street festival is over', 'The stalls are packing up. What a crowd!') },
  convention: { w: 2,   icon: 'bed',    name: 'Convention',    star: 2, hours: [8, 15],  when: () => countCat('hotel') >= 6, run: convention, done: checkoutBonus },
  viral:      { w: 2.4, icon: 'spark',  name: 'Gone viral',    star: 1, hours: [10, 19], when: () => !!somewhere(clock() + 1), run: viral, done: () => {} },
  loan:       { own: 1, icon: 'coins', name: 'Bank loan', star: 1, hours: [0, 24], when: () => false, run: bankOffer, yes: takeLoan, no: () => {}, done() {} }, // comes when it is needed, not by chance
  windfall:   { w: 1.4, icon: 'gift',   name: 'Good news',     star: 1, hours: [8, 19],  when: () => today() > 5, run: windfall },
};

// ---------- small helpers ----------
const evOn = (k, live = true) => !!(G.ev && G.ev.k === k && (!live || !G.ev.ask));
const inDark = () => G.dark > G.tick;
function news(ic, title, text, o = {}) { // goes in the log, and on a card while the player is watching
  logLine(`${title}. ${text}`, { k: ic, id: o.id, big: o.big }); HOOK.event({ k: 'news', ic, title, text, ...o });
}
function evPay(share) { // sized to what this tower takes in on a normal day, so it always matters
  const L = G.ledger.days.slice(0, 7), avg = L.length ? L.reduce((a, d) => a + (d.inc || 0) - (d.gift || 0), 0) / L.length : 0; return Math.max(1000, Math.round(Math.max(15000 * G.stars, avg) * share / 1000) * 1000);
}
const nextGap = () => Math.round(OFTEN[G.often][1] * rand(.5, 1.5) * TPD), nextNice = () => Math.round(OFTEN[G.often][3] * rand(.7, 1.3) * TPD); // disasters keep their own time
const OFFER_PAY = .5; // offers come twice as often as they used to, for a little less each
const offerPay = share => evPay(share * OFFER_PAY);
const untilHour = h => dayStart() + Math.round(h * TPH);
const clockAt = t => { const m = Math.floor((t % TPD) / 6), h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${String(m % 60 - m % 5).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

// ---------- which one, and when ----------
function surprise(h) { // once an hour
  if (quiet) return;
  if (h === 0) healing(); evCheck(); if (!G.ev && h >= 7 && h <= 20 && needsLoan()) startEvent('loan'); if ((evOn('banquet') || evOn('festival')) && h === 21) HOOK.event({ k: 'party' });
  if (!G.often || today() <= G.grace) return; if (!G.nextEv) G.nextEv = G.tick + Math.round(nextGap() * rand(.4, 1)) + TPD * (today() < 3 ? 2 : 0); if (!G.nextOf) G.nextOf = G.tick + nextNice() + TPD * (today() < 3 ? 1 : 0);
  const bad = !G.calm && G.tick >= G.nextEv, nice = G.tick >= G.nextOf; if (G.ev || !(bad || nice) || h < 7 || h > 20 || burning().length || Math.random() > .3) return;
  const L = Object.keys(EVENTS).filter(k => { const E = EVENTS[k]; return k !== G.lastEv && !E.own && (E.bad ? bad : nice) && G.stars >= E.star && h >= E.hours[0] && h <= E.hours[1] && E.when(); }); if (!L.length) return;
  let r = Math.random() * L.reduce((a, k) => a + EVENTS[k].w, 0); for (const k of L) if ((r -= EVENTS[k].w) <= 0) { startEvent(k); return; }
}
function startEvent(k) {
  if (G.ev) return false; const ev = EVENTS[k].run(); if (!ev) return false; if (!EVENTS[k].own) { G.lastEv = k; if (EVENTS[k].bad) G.nextEv = G.tick + nextGap(); else G.nextOf = G.tick + nextNice(); }
  if (ev !== true) { G.ev = { k, t0: G.tick, ...ev }; later(ev.end - G.tick, evCheck); if (G.auto && G.ev.ask && !HOOK.ponder(G.ev)) apAnswer(); else HOOK.event({ k: 'ev', ev: G.ev }); }
  return true;
}
const apAnswer = () => answer(!(G.ev.cost > spare()));
function evCheck() { // has the current one run its course?
  const ev = G.ev; if (!ev || G.tick < ev.end) return; if (ev.ask && G.auto) { if (HOOK.ponder(ev)) { ev.end = G.tick + TPH; later(TPH, evCheck); } else apAnswer(); return; } G.ev = null;
  if (ev.ask) { if (EVENTS[ev.k].no) EVENTS[ev.k].no(ev); else news(EVENTS[ev.k].icon, `${EVENTS[ev.k].name} called off`, 'Nobody answered, so they went somewhere else'); } else EVENTS[ev.k].done(ev); HOOK.event({ k: 'evEnd', ev });
}
function answer(yes) { // to a banquet, a film crew, a festival or a candidate
  const ev = G.ev; if (!ev || !ev.ask) return false; if (yes && ev.cost > G.money) { toast('Not enough money', 'bad'); return false; }
  if (!yes) { G.ev = null; if (EVENTS[ev.k].no) EVENTS[ev.k].no(ev); else if (G.auto) news(EVENTS[ev.k].icon, `${EVENTS[ev.k].name} turned down`, 'Autopilot is saving its money'); HOOK.event({ k: 'evEnd', ev }); return true; }
  ev.ask = 0; EVENTS[ev.k].yes(ev); later(ev.end - G.tick, evCheck); return true;
}
function setOften(n) { if (!n && G.ev && G.ev.k === 'loan' && G.ev.ask) G.loanAt = G.stars - 1; G.often = n; G.nextEv = G.nextOf = 0; if (!n) endTrouble(true); }
function endTrouble(all) { // turning surprises off also ends whatever is going on
  for (const u of burning()) putOut(u); if (G.ev && (all || EVENTS[G.ev.k].bad)) { const ev = G.ev; if (ev.hall && G.objs[ev.hall]) G.objs[ev.hall].book = ''; G.ev = null; HOOK.event({ k: 'evEnd', ev }); } if (G.halt > G.tick) ease(0); G.dark = G.halt = 0;
}

// ---------- a hand from the bank ----------
const LOAN = [0, 3e5, 4e5, 6e5, 9e5, 1.5e6]; // once per star, back out of what comes in: a fifth of every day's income, and a tenth on top
function bankOffer() { G.loanAt = G.stars; return { ask: 1, end: G.tick + TPD, n: LOAN[G.stars] }; }
function takeLoan(ev) { G.money += ev.n; G.owed = Math.round(ev.n * 1.1); ev.end = G.tick + 1; news('coins', `The bank lent us ${fmt(ev.n)}`, 'It takes a fifth of each day\'s income until it has its money back', { good: 1 }); }
const needsLoan = () => G.money < 0 && !G.owed && G.loanAt < G.stars;
function repay() { // each midnight
  if (!(G.owed > 0)) return; const L = G.ledger.days[0], n = Math.min(G.owed, Math.max(1000, Math.round((L ? L.inc : 0) * .2))); if (G.money < n) return; spend(n); G.owed = Math.round(G.owed - n); if (!G.owed) news('coins', 'The bank has its money back', 'The manager sent a fruit basket and a pen on a chain', { good: 1, q: 1 });
}
const loanCard = ev => ({ ic: 'coins', b: `The bank could lend us ${fmt(ev.n)}`, s: `The account is empty. They would take a fifth of each day's income until ${fmt(Math.round(ev.n * 1.1))} is paid back`, yes: 'Take the loan', no: 'We will manage' });
const loanLine = () => G.owed > 0 ? `The bank is still owed ${fmt(G.owed)}. It takes a fifth of each day's income.` : '';

// ---------- damage ----------
const hurtRooms = () => allObjs().filter(o => o.hurt);
function hurt(u, how) { u.hurt = 1; u.how = how; u.fix = 0; rev++; for (const p of [...u.who]) if (!isCrew(p)) startTrip(p, 0); } // q: cracked by an earthquake, w: under water
const breakable = () => allObjs().filter(o => TYPES[o.type] && o.type !== 'lobby' && !TYPES[o.type].crew && !shut(o) && !(isCat(o, 'hotel') && o.occ));
const soakable = () => breakable().filter(o => o.f < 0);
const mendAll = () => unpaid().reduce((a, u) => a + repairCost(u), 0);
function repairAll() { // as far as the money goes: elevators first, then the cheap ones
  const L = unpaid().sort((a, b) => (b.jam || 0) - (a.jam || 0) || repairCost(a) - repairCost(b)); let n = 0; for (const u of L) if (repair(u, true)) n++; if (L.length && !n) toast('Not enough money', 'bad'); return n;
}
HOOK.mended = o => { // is that the last of it?
  if (wrecks().length || !G.quake) return; const Q = G.quake; G.quake = null; news('check', 'The tower is whole again', `Everything the earthquake broke is repaired${Q.lost ? `, except for ${Q.lost === 1 ? 'the room' : `the ${Q.lost} rooms`} we lost` : ''}`, { good: 1 });
};
function jam(s) { // an elevator that will not move until it is repaired
  const stuck = []; for (const k in s.q) stuck.push(...s.q[k].u, ...s.q[k].d); for (const c of s.cars) { stuck.push(...c.pass); c.pass = []; c.dwell = 0; c.pos = Math.round(c.pos); c.dir = 0; c.target = null; } s.q = {}; s.nq = 0; s.jam = 1; s.fix = 0; invalidate(); for (const p of stuck) { p.st = WALK; failTrip(p); }
}
const dampCost = () => 300000 + 15000 * towerTop();
function fitDampers() { const n = dampCost(); if (G.damp || G.money < n) return false; spend(n); G.damp = 1; news('shield', 'Quake dampers fitted', 'Giant shock absorbers in the frame. The next earthquake does less than half the damage', { good: 1, q: G.auto }); if (G.auto) apLog(`Fitted quake dampers for ${fmt(n)}`); return true; }
function healing() { // each midnight: water drains by itself, cracks don't
  for (const u of hurtRooms()) { u.hurt++; if (u.how === 'w' && u.hurt > 3) mended(u); else if (u.how === 'q' && u.hurt > 4 && u.occ && !u.fix) vacate(u, 'nobody fixed the cracks'); }
}
function ease(t0) { // nobody blames the tower for the whole wait when the power is out
  const d = Math.round(Math.max(0, G.tick - t0) * .75); for (const s of shafts()) for (const k in s.q) for (const p of s.q[k].u.concat(s.q[k].d)) p.qT = Math.min(G.tick, p.qT + d);
}

// ---------- bad days ----------
const MAG = m => m.toFixed(1), WAS = n => n === 1 ? 'room is' : 'rooms are';
function quake(after, power) { // after: how strong, when it is an aftershock of an earlier one; power: how strong this one has to be
  const m = after || power || Math.round(rand(4.4, 6.6) * 10) / 10, soft = G.damp ? .4 : 1, L = breakable(), n = Math.min(L.length, clamp(Math.round(L.length * Math.max(.004, .025 + (m - 4.4) * .055) * soft), Math.min(after || G.damp ? 1 : 3, L.length), 140)), hit = [], big = soft < 1 ? m - .8 : m;
  while (hit.length < n) { // it runs along the weak spots of the frame, so damage comes in patches
    const c = pick(L), near = L.map(u => [Math.abs(u.f - c.f) * 7 + Math.abs(u.x + u.w / 2 - c.x - c.w / 2) + rand(0, 9), u]).sort((a, b) => a[0] - b[0]).slice(0, Math.min(n - hit.length, randInt(3, 9))); for (const [, u] of near) { L.splice(L.indexOf(u), 1); hurt(u, u.f < 0 && Math.random() < .5 ? 'w' : 'q'); hit.push(u); }
  }
  let lost = 0; if (big > 5.6 && !after) for (const u of hit.filter(u => u.f > 0 && u.w <= 14 && !(isCat(u, 'condo') && u.occ)).slice(0, 1 + Math.floor((big - 5.6) * 4))) { if (u.occ) vacate(u, 'the ceiling came down'); hit.splice(hit.indexOf(u), 1); demolish(u.id); lost++; } // beyond repair: only the bare floor is left
  let fires = 0; if (big > 5.1) for (const u of L.filter(u => u.f >= -1 && u.type !== 'guard' && !u.fire && G.objs[u.id]).sort(() => Math.random() - .5).slice(0, big > 6 ? 2 : 1)) { ignite(u); fires++; }
  const S = shafts().filter(s => !s.jam && s.type !== 'service' && shafts().some(q => q !== s && !q.jam && q.type !== 'service' && q.bot <= Math.max(0, s.bot) && q.top >= s.top * .8)), jams = big > 4.9 && S.length > 1 ? S.sort(() => Math.random() - .5).slice(0, big > 6 && S.length > 5 ? 2 : 1) : []; for (const s of jams) jam(s);
  for (const u of allObjs()) if (u.occ && u.ev != null) u.ev = Math.max(0, u.ev - (m - 3.6) * 2.4 * soft);
  const stop = Math.round(40 + Math.max(0, m - 4) * 55), t0 = G.tick; G.halt = Math.max(G.halt, G.tick + stop); later(stop, () => ease(t0)); if (m > 5.7 && !running('power')) G.dark = Math.max(G.dark, G.tick + stop);
  const Q = G.quake; if (hit.length + jams.length) G.quake = { m: Math.max(m, Q ? Q.m : 0), d: today(), n: hit.length + jams.length + (Q ? Q.n : 0), lost: lost + (Q ? Q.lost : 0) }; if (!after) { G.quakes++; for (let i = m > 5.5 ? randInt(1, 3) : randInt(0, 2); i > 0; i--) { const k = Math.round((m - rand(1, 1.9)) * 10) / 10; if (k >= 3.2) later(randInt(TPH, TPD), () => { if (towerTop() > 2) quake(k); }); } }
  if (G.auto) later(20, apRepairs); HOOK.event({ k: 'quake', m, hit, lost, fires, jams, after: !!after });
  const parts = [hit.length ? `${hit.length} ${WAS(hit.length)} cracked and closed` : '', jams.length ? `${jams.length === 1 ? 'an elevator is' : 'two elevators are'} jammed` : '', fires ? fires === 1 ? 'one room is on fire' : 'two rooms are on fire' : '', lost ? `${lost} ${lost === 1 ? 'room is' : 'rooms are'} beyond repair` : ''].filter(Boolean);
  news('quake', `${after ? 'Aftershock' : 'Earthquake'}, magnitude ${MAG(m)}`, parts.length ? (parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0]).replace(/^./, c => c.toUpperCase()) : 'Nothing broke this time', { bad: 1, big: after ? 0 : 1, id: hit[0] && hit[0].id, quake: 1, q: after && !hit.length }); return true;
}
function blackout() {
  if (running('power')) { G.fame = Math.min(100, G.fame + 1); news('bolt', 'The city went dark, but not us', 'The Geothermal Plant kept every light on', { q: 1 }); return true; }
  const end = G.tick + randInt(430, 900); G.dark = G.halt = end; HOOK.event({ k: 'dark' }); if (G.auto && evPay(.12) < spare() * .5) later(6, generator);
  news('bolt', 'Power cut', `Elevators are stuck and the lights are out until about ${clockAt(end)}`, { bad: 1 }); return { end, cost: evPay(.12) };
}
function generator() { // a rented one, up and running in ten minutes
  const ev = G.ev; if (!evOn('blackout') || ev.paid || G.money < ev.cost) return false; spend(ev.cost); ev.paid = 1; ev.end = Math.min(ev.end, G.tick + 60); G.dark = G.halt = ev.end; later(ev.end - G.tick, evCheck); if (G.auto) apLog(`Rented a generator for ${fmt(ev.cost)}`); return true;
}
function lightsOn(ev) { G.dark = G.halt = 0; ease(ev.t0); news('bolt', 'The power is back', ev.paid ? 'The generator did the trick' : 'Elevators are moving again', { q: G.auto }); }
function flood() {
  const L = soakable(), f = pick(L).f, hit = L.filter(o => o.f <= f && topOf(o) >= f - 1).slice(0, 8); for (const u of hit) hurt(u, 'w');
  news('drop', `Burst pipe on ${flName(f)}`, `${hit.length === 1 ? 'One room is' : hit.length + ' rooms are'} under water. It drains in three days, or you can pump it out`, { bad: 1, id: hit[0].id }); HOOK.event({ k: 'splash' }); return true;
}
function storm() {
  const end = G.tick + randInt(4, 7) * TPH, snow = Math.floor((today() % 28) / 7) === 3; later(randInt(300, 900), () => strike(snow));
  news('storm', snow ? 'A blizzard is here' : 'A thunderstorm is here', `Fewer visitors until about ${clockAt(end)}`, { bad: 1 }); return { end, snow: snow ? 1 : 0 };
}
function strike(snow) {
  if (!evOn('storm')) return; const r = Math.random(), top = breakable().filter(o => topOf(o) === towerTop()); if (!snow) HOOK.event({ k: 'bolt' });
  if (!snow && r < .35 && top.length) { ignite(pick(top)); return; }
  if (r < .7 && !running('power')) { const t0 = G.tick, n = randInt(120, 240); G.dark = G.halt = G.tick + n; HOOK.event({ k: 'dark' }); later(n, () => ease(t0)); news('bolt', snow ? 'Ice brought down a power line' : 'Lightning knocked out the power', `It will be back in about ${Math.round(n / 30) * 5} minutes`, { bad: 1 }); return; }
  if (!snow) news('storm', 'Lightning struck the roof', 'The lightning rod did its job', { q: 1 });
}

// ---------- good days ----------
function hallFor() { for (const t of ['ballroom', 'restaurant', 'foodhall']) { const L = objsOf(t).filter(u => !shut(u) && accessible(u) && !(u.party && u.party.length)); if (L.length) return pick(L); } return null; }
function banquet() {
  const u = hallFor(), n = 50 + 30 * G.stars, pay = offerPay(u.type === 'ballroom' ? 1 : .7); return { ask: 1, end: Math.min(G.tick + 4 * TPH, untilHour(16)), hall: u.id, who: pick(HOSTS), n, pay };
}
function hostBanquet(ev) {
  const u = G.objs[ev.hall]; gala = []; ev.dep = Math.round(ev.pay * .4); ev.end = untilHour(23); if (!u) return; earn(ev.dep, u, true); u.book = `${ev.who.replace(/^The /, '')} banquet`;
  for (let i = 0; i < ev.n; i++) { const p = makePerson('visitor', 0); p.gala = true; p.stay = [900, 1150]; sched(Math.max(G.tick + 5, untilHour(rand(17.4, 18.8))), p, u.id); }
  news('cheers', `${ev.who} ${/s$/.test(ev.who) ? 'are' : 'is'} coming to dinner`, `${ev.n} guests at 6 PM in ${u.biz || 'the ' + TYPES[u.type].name}. ${fmt(ev.dep)} paid up front`, { id: u.id });
}
function banquetOver(ev) {
  const u = G.objs[ev.hall]; if (u) u.book = ''; if (!u || shut(u)) { spend(ev.dep); news('cheers', 'The banquet was called off', `There was nowhere to hold it, so ${fmt(ev.dep)} went back`, { bad: 1 }); return; }
  const w = gala.length ? gala.reduce((a, b) => a + b, 0) / gala.length : 30, k = w < 28 ? 1.25 : w < 65 ? 1 : .5, n = Math.round((ev.pay - ev.dep) * k / 100) * 100; gala = []; earn(n, u, true); G.fame = Math.min(100, G.fame + (k > 1 ? 4 : k === 1 ? 2 : 0));
  if (k > 1) news('cheers', 'The banquet was a triumph', `Guests raved about it. ${fmt(n)} more, with a generous tip`, { good: 1, id: u.id }); else if (k === 1) news('cheers', 'A lovely banquet', `The other ${fmt(n)} is in the bank`, { id: u.id }); else news('cheers', 'The banquet had long waits', `Guests grumbled about the elevators and paid only ${fmt(n)} more`, { id: u.id });
}
function filmCrew() { return { ask: 1, end: G.tick + 3 * TPH, title: showTitle('cinema', randInt(1, 1e6)), pay: offerPay(.45) }; }
function filming(ev) {
  ev.end = Math.max(G.tick + 6 * TPH, untilHour(19)); earn(ev.pay); const h = clock();
  for (let i = 0; i < 14; i++) { const o = somewhere(h + 1); if (!o) break; const p = makePerson('visitor', 0); p.stay = [200, 500]; sched(G.tick + randInt(10, 4 * TPH), p, o.id); }
  news('film', `"${ev.title}" is filming here`, `${fmt(ev.pay)} for the day. The street is a little blocked, so fewer visitors come`, { street: 1, q: 1 });
}
function wrap(ev) { G.fame = Math.min(100, G.fame + 4); news('film', 'That\'s a wrap', `"${ev.title}" will put the tower on screens everywhere: 4 more fame`, { good: 1 }); }
function festival() { return { ask: 1, end: G.tick + 4 * TPH, cost: clamp(Math.round(G.vis * 12 / 1000) * 1000, 4000, 400000) }; }
function sponsor(ev) { spend(ev.cost); ev.end = untilHour(22) + TPD; news('flag', 'The street festival is on', 'Stalls and music outside for two days, and many more visitors', { good: 1, street: 1, q: 1 }); }
function convention() { news('bed', 'There is a convention in town', 'Every clean hotel room will be booked tonight', { good: 1 }); return { end: untilHour(21) }; }
function checkoutBonus() { const L = catObjs('hotel').filter(u => u.occ), n = Math.round(L.reduce((a, u) => a + priceOf(u), 0) * .4); if (n) { earn(n); news('bed', 'The hotel is full', `Convention guests spent ${fmt(n)} extra`, { q: 1 }); } }
function viral() {
  const u = somewhere(clock() + 1), n = 40 + 40 * G.stars; if (!u) return false; if (u.show) u.show.f = 1; G.fame = Math.min(100, G.fame + 2);
  for (let i = 0; i < n; i++) { const p = makePerson('visitor', 0); p.stay = [120, 240]; sched(G.tick + randInt(20, 3 * TPH), p, u.id); }
  news('spark', `${u.biz || 'The ' + TYPES[u.type].name} is all over the internet`, `About ${n} people are on their way to ${flName(u.f)}`, { good: 1, id: u.id }); return { end: G.tick + 3 * TPH, id: u.id };
}
function windfall() { const n = offerPay(.4); earn(n); news('gift', 'Good news', pick(LUCK)(fmt(n)), { good: 1 }); return true; }

// what a festival, a film crew or bad weather does to the number of visitors
const pull = () => evOn('festival') ? 1.6 : evOn('film') ? .85 : evOn('storm') ? .6 : 1;
const cleanEv = e => { // from a save
  if (!e || typeof e !== 'object' || !Object.hasOwn(EVENTS, e.k)) return null; const o = { k: e.k }; for (const k of ['t0', 'end', 'ask', 'cost', 'pay', 'dep', 'n', 'hall', 'paid', 'snow', 'id']) if (Number.isFinite(+e[k]) && e[k] != null) o[k] = +e[k]; for (const k of ['who', 'title']) if (typeof e[k] === 'string') o[k] = e[k].slice(0, 60);
  return Number.isFinite(o.end) && (o.k !== 'banquet' || (o.who && o.hall)) && (o.k !== 'film' || o.title) ? o : null;
};
HOOK.surprise = surprise; HOOK.pull = pull; HOOK.cleanEv = cleanEv; { const was = HOOK.daily; HOOK.daily = (d, wd) => { was(d, wd); if (!quiet) repay(); }; }

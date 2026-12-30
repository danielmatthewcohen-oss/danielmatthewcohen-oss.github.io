'use strict';
/* Skyward — the Regulars: five people who live or work in this very tower, each with a small story in three parts. They
   are picked from the tenants who are really there, ask for things you can say yes or no to, and remember the answer.
   Part of the simulation (no drawing, no page). Loads after scenarios.js. Practice towers do without them. */

const castBox = (() => {
const CARD_GAP = 2, TALE_GAP = 3, ENCORE = 30; // days between two cards, between two new faces, and before somebody new takes over a part
const OLD_CAFES = [['The Second Cup', 'because nobody ever stopped at one'], ['Two Sugars', 'because that was always the answer'], ['The Slow Spoon', 'because there was no other speed'], ['Crumbs', 'because of the state of the floor']];
let cue = null, byHand = 0, lead = '', riderId = 0; // whose card is next; what autopilot was asked; the elevator with somebody holding the door
const cast = () => G.cast || (G.cast = { next: 0, last: -9, L: [] });
const taleOf = k => G.cast ? G.cast.L.find(c => c.k === k && !c.end) : null;
const given = c => c.n.split(' ')[0];
const homeRoom = c => { // where they are now: families move up, and so do companies
  const here = u => u && u.occ && u.names && u.names.includes(c.n), u = G.objs[c.id]; if (here(u)) return u; const v = allObjs().find(here); if (v) c.id = v.id; return v || null;
};
const onFloor = c => { const u = homeRoom(c); return u ? flName(u.f) : 'the ground floor'; };
const ageOf = c => { const u = homeRoom(c), m = u && u.fam && u.fam.m[u.names.indexOf(c.n)]; return m ? Math.floor(m.a) : 0; };
const answered = (c, i) => c.a[i] === 'y', reply = (c, i, v) => { c.a = c.a.slice(0, i) + v + c.a.slice(i + 1); };
const aRoom = t => (/^[aeiou]/i.test(TYPES[t].name) ? 'an ' : 'a ') + TYPES[t].name;
const liftName = s => s ? `the ${SHAFTS[s.type].name.toLowerCase()} from ${flName(s.bot)} to ${flName(s.top)}` : 'the elevator';
const liftSign = s => s.cars.length + (s.fast ? 100 : 0), liftMean = s => { const w = s.wy && s.wy[1] > 20 ? s.wy : s.wt; return w && w[1] ? w[0] / w[1] : 0; };
const tenantsWith = (lo, hi, test = () => true) => catObjs('condo').filter(u => u.occ && u.fam && u.names && !HOOK.dear(u) && test(u)).flatMap(u => u.fam.m.map((m, i) => [u, i, m.a])).filter(q => q[2] >= lo && q[2] < hi).map(([u, i]) => ({ id: u.id, n: u.names[i] }));
const glad = (c, n) => { const u = homeRoom(c); if (u) u.ev = clamp(u.ev + n, 0, 100); }, famed = n => { G.fame = clamp(G.fame + n, 0, 100); };
function tell(c, title, text, o = {}) { // how it went. When autopilot answered, start with what they had asked
  const u = homeRoom(c), was = lead; lead = ''; news(TALES[c.k].ic, was || title, was ? `${title}. ${text}` : text, { good: o.bad ? 0 : 1, big: 1, id: o.id || (u ? u.id : undefined), q: byHand || !G.auto ? 0 : 1, ...o });
}
const expect = (c, w, days) => { c.w = w; c.u = today() + days; }, byDay = c => `by day ${c.u + 1}`;

/* who: somebody in the tower who fits. ask: the three cards. yes, no: what comes of each. line: how things stand, for the People page */
const TALES = {
  grow: { ic: 'briefcase', star: 1, role: c => `Runs ${c.b}`,
    who: () => { const u = pick(catObjs('office').filter(o => o.occ && (o.type === 'startup' || o.type === 'office') && o.names && o.names.length && o.biz && !HOOK.dear(o))); return u && { id: u.id, n: u.names[0], b: u.biz }; },
    ready: c => c.s !== 1 || G.stars >= 3 || (homeRoom(c) || {}).type === 'startup',
    ask: [
      c => ({ b: `${c.n} of ${c.b} asks for a favor`, s: 'Four desks, one plant, and a big order that pays on Friday. The rent is due on Monday. Could it wait a week?', yes: 'It can wait', no: 'Rent is rent' }),
      c => { c.r = G.stars >= 3 ? 'exec' : 'office'; return { b: `${c.b} hired six people in one afternoon`, s: `They share five chairs and a windowsill. ${given(c)} would love ${aRoom(c.r)}, if one is free`, yes: 'Find them one', no: 'Squeeze in' }; },
      (c, n) => answered(c, 1) ? { b: `${c.b} is going public`, s: `${given(c)} wants to ring the opening bell in our lobby. There is no bell. There is the one on the reception desk`, yes: 'Lend them the bell', no: 'Not in the lobby' }
        : { b: `A tower across the river wants ${c.b}`, s: `It offers a whole floor and a ping-pong table. ${given(c)} would rather stay, if somebody asked`, yes: `Buy a ping-pong table, ${fmt(n)}`, no: 'Wish them luck' }],
    cost: c => c.s === 2 && !answered(c, 1) ? .08 : 0,
    yes: [
      c => { const u = homeRoom(c), d = today(); if (u) u.due = d + 8 - d % 7; glad(c, 10); tell(c, `${c.b} gets a week to breathe`, `${given(c)} promised to pay it back in rent, and in cake`); },
      c => { expect(c, 'room', 10); tell(c, `${c.b} is packing`, `${given(c)} moves as soon as ${aRoom(c.r)} stands empty, ${byDay(c)} at the latest`); },
      (c, n) => { if (answered(c, 1)) { const p = offerPay(.5); earn(p, homeRoom(c), true); famed(3); tell(c, `${c.b} rang the reception bell`, `The shares doubled by lunch and ${fmt(p)} of it is ours. ${given(c)} watered the plant on live television`); } else { glad(c, 15); tell(c, `${c.b} is staying`, `The table fits as long as the window is open. ${given(c)} is undefeated`); } }],
    no: [
      c => { glad(c, -8); tell(c, `${c.b} paid on time`, `${given(c)} sold the good chair to do it. The plant got a smaller pot`, { good: 0 }); },
      c => tell(c, 'Six people, five chairs', `${c.b} has put up a schedule for sitting down`, { good: 0 }),
      c => { if (answered(c, 1)) { tell(c, `${c.b} did it with a bicycle bell`, `On the stairs, in the end. The shares doubled anyway, and ${given(c)} still says hello`, { good: 0 }); return; } const u = homeRoom(c), f = u ? u.f : 0; c.end = 'b'; famed(-1); if (u) emptyOut(u); tell(c, `${c.b} moved across the river`, `They left the plant at our front desk, with a note: two cups of water, Mondays`, { good: 0, id: 0 }); }],
    line: c => c.end === 'b' ? 'Moved across the river. Sends a postcard every Monday, to the plant' : c.s < 1 ? '' : c.w ? `Waiting for ${aRoom(c.r)} to move into, ${byDay(c)}` : c.s === 1 ? answered(c, 0) ? 'Paid the rent back, and brought a lemon cake' : 'Works standing up since the good chair was sold' : c.s === 2 ? answered(c, 1) ? `Has ${aRoom(c.r)} now, and the plant has a view` : 'Six people, five chairs, one schedule' : answered(c, 1) ? answered(c, 2) ? 'Listed on the stock exchange. Still waters the plant in person' : 'Listed on the stock exchange. Keeps a bicycle bell on the desk' : 'Undefeated at ping-pong' },

  cafe: { ic: 'cup', star: 1, role: c => `${ageOf(c) || 'Retired'}, used to run a café`,
    who: () => { const p = pick(tenantsWith(67, 99)); return p && { ...p, b: pick(OLD_CAFES.filter(q => !objsOf('cafe').some(o => o.biz === q[0])))?.[0] || 'Crumbs' }; },
    ask: [
      c => ({ b: `${c.n} had a café on this corner once`, s: `It was called ${c.b}, ${(OLD_CAFES.find(q => q[0] === c.b) || OLD_CAFES[0])[1]}. The sign is still under the bed on ${onFloor(c)}. Would you like to see it?`, yes: 'Show me', no: 'Some other day' }),
      c => ({ b: `${given(c)} would like to open ${c.b} again`, s: 'Any floor will do, as long as the café is new and the counter is at elbow height', yes: 'Build a café', no: 'We have enough coffee' }),
      (c, n) => answered(c, 1) ? { b: `The paper wants ${given(c)}'s plum cake recipe`, s: 'Print it, and the whole city comes for a slice. Keep it secret, and people will pay to guess', yes: 'Print it', no: 'Keep it secret' }
        : { b: `The corridor on ${onFloor(c)} smells of plum cake`, s: `${given(c)} sells it by the slice from the doorway. The fire inspector had two. Shall we make it official?`, yes: `Buy a cart, ${fmt(n)}`, no: 'Look the other way' }],
    cost: c => c.s === 2 && !answered(c, 1) ? .06 : 0,
    yes: [
      c => { glad(c, 10); tell(c, 'The old sign still lights up', `All but one letter. ${given(c)} says that one never did`); },
      c => { c.x = G.nextId; expect(c, 'cafe', 9); tell(c, `${given(c)} is ironing the apron`, `The next café we open, ${byDay(c)}, will be ${c.b}`); },
      c => { const v = G.objs[c.j]; if (answered(c, 1)) { famed(3); if (v && !shut(v)) for (let i = 0; i < 40 + 15 * G.stars; i++) { const p = makePerson('visitor', 0); p.stay = [90, 200]; sched(G.tick + randInt(TPH, 6 * TPH), p, v.id); } tell(c, 'Plum cake on page three', `Half the city is on its way to ${c.b}. ${given(c)} has hidden the good plates`, v ? { id: v.id } : {}); } else { famed(2); glad(c, 10); tell(c, `${c.b} has wheels`, `The cart stops on every floor with a view. ${given(c)} rings a spoon against a cup`); } }],
    no: [
      c => tell(c, 'The sign went back under the bed', `${given(c)} polished it first, to be on the safe side`, { good: 0 }),
      c => tell(c, `${given(c)} bought a bigger kettle`, `There is a stool in the corridor on ${onFloor(c)} now, and a line`, { good: 0 }),
      c => { if (answered(c, 1)) { const p = offerPay(.3), v = G.objs[c.j]; earn(p, v, true); tell(c, 'The recipe stays a secret', `Guesses so far: cinnamon, rum, and something to do with the moon. ${fmt(p)} in the jar`, v ? { id: v.id } : {}); } else tell(c, 'A doorway is only a doorway', 'Neighbors only, says the note. You are a neighbor'); }],
    line: c => c.s < 1 ? '' : c.w ? `Ironing the apron. ${c.b} opens in the next café we build, ${byDay(c)}` : c.s === 1 ? answered(c, 0) ? 'Tests the old sign every evening at six' : 'Says the sign can wait. It has practice' : c.s === 2 ? answered(c, 1) ? `Behind the counter of ${c.b} from seven` : `Pours coffee in the corridor on ${onFloor(c)}` : answered(c, 1) ? answered(c, 2) ? `${c.b} is famous. The good plates are still hidden` : `${c.b} is full of people guessing` : answered(c, 2) ? `Takes ${c.b} from floor to floor on four wheels` : 'Neighbors only. Bring your own fork' },

  grump: { ic: 'lift', star: 2, role: () => 'Keeps a notebook about the elevators',
    who: () => { const L = tenantsWith(24, 99, u => u.f >= 3).map(p => [G.objs[p.id].tw || 0, p]).sort((a, b) => b[0] - a[0]), p = L.length && L[Math.floor(Math.random() * Math.min(4, L.length))][1]; if (!p) return null; const u = G.objs[p.id], S = shafts().filter(s => s.type !== 'service' && serves(s, u.f)), s = S.find(s => s.id === u.ts && !(s.fast && s.cars.length > 7)) || S.sort((a, b) => liftSign(a) - liftSign(b))[0]; return s ? { ...p, x: s.id } : null; },
    ask: [
      c => ({ b: `${c.n} on ${onFloor(c)} keeps a notebook`, s: `"Monday, nine minutes. Tuesday, nine minutes and somebody's umbrella." Fourteen pages, all about ${liftName(G.objs[c.x])}`, yes: 'We will fix it', no: 'It builds character' }),
      (c, n) => answered(c, 0) ? { b: `${given(c)} has started a new page`, s: '"Thursday, two minutes. Suspicious." There is a question at the bottom: whom do I thank?', yes: 'Take a bow', no: 'Thank the elevator' }
        : { b: `${given(c)} read the notebook aloud at the tenants' meeting`, s: 'It took an hour, and people asked for more. An engineer could be here tomorrow', yes: `Send the engineer, ${fmt(n)}`, no: 'Wait for the film' },
      (c, n) => ({ b: `${given(c)} would like a job`, s: `Somebody should ride ${liftName(G.objs[c.x])}, hold the door and keep the time. Own stopwatch. Own hat`, yes: `You start Monday, ${fmt(n)}`, no: 'Enjoy your free time' })],
    cost: c => { const s = G.objs[c.x]; return c.s === 1 && !answered(c, 0) ? s && s.cars.length < 8 ? -SHAFTS[s.type].car : .1 : c.s === 2 ? .05 : 0; },
    yes: [
      c => { const s = G.objs[c.x]; if (s) { c.q = liftSign(s); c.h = Math.round(liftMean(s)); } expect(c, 'lift', 4); tell(c, `${given(c)} wrote down the date`, `Another car, faster motors or shorter waits on ${liftName(s)}, ${byDay(c)}. In ink`); },
      c => { if (answered(c, 0)) { glad(c, 12); famed(1); tell(c, `A standing ovation on ${onFloor(c)}`, 'One person, for quite a while'); } else { const s = G.objs[c.x]; if (s && s.cars.length < 8) s.cars.push(newCar(s)); glad(c, 10); tell(c, `The engineer added a car to ${liftName(s)}`, `${given(c)} timed the work: three hours, eleven minutes, two coffees`); } },
      c => { const s = G.objs[c.x]; c.h = 1; riderId = s ? s.id : 0; famed(1); glad(c, 15); tell(c, `${given(c)} now looks after ${liftName(s)}`, 'Waiting feels shorter with somebody there to complain to'); }],
    no: [
      c => { famed(-1); glad(c, -5); tell(c, 'The notebook is in the paper', 'Page three, with a drawing of the elevator door. It is a good likeness', { bad: 1 }); },
      c => { if (answered(c, 0)) { famed(1); tell(c, `Somebody tied a bow to the button on ${onFloor(c)}`, 'Nobody will say who. The handwriting on the card is familiar'); } else { famed(-2); tell(c, 'There is a second volume', 'The library has asked for a copy', { bad: 1 }); } },
      c => { c.h = 0; tell(c, `${given(c)} has moved on to pigeons`, '"Monday, nine pigeons. Tuesday, nine pigeons and somebody\'s umbrella."'); }],
    line: c => c.s < 1 ? '' : c.w ? `Has the date in ink: ${liftName(G.objs[c.x])}, better ${byDay(c)}` : c.s === 1 ? answered(c, 0) ? '"Two minutes. Suspicious."' : 'On page fifteen of the notebook' : c.s === 2 ? answered(c, 0) || answered(c, 1) ? 'Has run out of things to write down' : 'Signing copies of volume two' : answered(c, 2) ? `Holds the door on ${liftName(G.objs[c.x])}. Own hat` : 'Counts pigeons. Nine, usually' },

  kid: { ic: 'ball', star: 2, role: c => `${ageOf(c) || 'Teenager'}, has a ball and a plan`,
    who: () => pick(tenantsWith(11, 16.4, u => u.fam.n)),
    ask: [
      (c, n) => ({ b: `Somebody is bouncing a ball on ${onFloor(c)}`, s: `It is ${c.n}, ${ageOf(c)}. The neighbors have counted 412 bounces since dinner. A practice wall downstairs would help everyone`, yes: `Paint a wall, ${fmt(n)}`, no: 'Quiet, please' }),
      (c, n) => ({ b: `The ${town().team.n} youth squad wants ${given(c)}`, s: 'Practice is at six in the morning, across town. The family owns four alarm clocks and no car', yes: `Pay for a bus, ${fmt(n)}`, no: 'They will manage' }),
      c => { const u = homeRoom(c); c.x = c.x || (u ? Math.abs(u.f) || 1 : 7); return { b: `The ${town().team.n} want to sign ${given(c)}`, s: `The youngest player they ever had. ${given(c)} asked for number ${c.x}, after the floor`, yes: `Number ${c.x} it is`, no: 'Finish school first' }; }],
    cost: c => [.05, .06, 0][c.s] || 0,
    yes: [
      c => { glad(c, 10); tell(c, `${given(c)} has a wall now`, 'The neighbors chipped in for a net, and then for a carpet'); },
      c => { glad(c, 8); tell(c, 'The six o\'clock bus stops at our door', `${given(c)} is on it, asleep, holding the ball`); },
      c => { c.h = 1; famed(2); glad(c, 15); tell(c, `${c.n} from ${onFloor(c)} plays for the ${town().team.n}`, `Number ${c.x}. The whole floor has bought scarves`); }],
    no: [
      c => { glad(c, -4); tell(c, `${given(c)} practices on the stairs now`, 'It is harder, and the ball always comes back', { good: 0 }); },
      c => tell(c, `A baker drives ${given(c)} to practice`, 'In the bread van. The whole squad smells of rolls', { good: 0 }),
      c => tell(c, `${given(c)} will finish school first`, `The ${town().team.n} are keeping number ${c.x} on a hook by the door`)],
    line: c => c.s < 1 ? '' : c.s === 1 ? answered(c, 0) ? '412 bounces a night, and nobody minds' : 'Knows every step between two floors' : c.s === 2 ? answered(c, 1) ? 'Up at five for the six o\'clock bus' : 'Smells faintly of rolls' : c.h ? `Number ${c.x} for the ${town().team.n}` : `Doing homework. Number ${c.x} is waiting` },

  mayor: { ic: 'vote', star: 3, role: c => c.end && c.h > 1 ? c.r === 'seat' ? 'On the city council' : 'Mayor' : 'Wants a longer green light',
    who: () => pick(tenantsWith(25, 67)),
    ready: c => { if (c.s < 2 || c.r === 'seat') return true; if (G.town && G.town.race) { if (G.town.race.c.some(q => q.n === c.n)) return true; c.r = 'seat'; return true; } if ((CAMPAIGN - voteDay(today()) + VOTE_CYCLE) % VOTE_CYCLE <= 12) expect(c, 'race', 14); else c.r = 'seat'; return !c.w; },
    ask: [
      c => ({ b: `${c.n} wants a longer green light`, s: 'The crosswalk outside gives you four seconds, and has since before the tower. Could the petition have a table in our lobby?', yes: 'Take the good table', no: 'Not in the lobby' }),
      (c, n) => ({ b: 'The light stays green for eleven seconds now', s: `Strangers hug ${given(c)} in the street. People are whispering about city hall. A few posters would not hurt`, yes: `Print posters, ${fmt(n)}`, no: 'Quit while ahead' }),
      c => ({ b: `${given(c)} has a speech and no tie`, s: `${c.r === 'seat' ? 'There is a free seat on the city council, and the vote is in two days' : `The vote for mayor is in ${Math.max(1, ELECTION - voteDay(today()))} days`}. The speech is good. The shirt has a coffee stain in the shape of a duck`, yes: 'Lend a tie', no: 'Go with the duck' })],
    cost: c => c.s === 1 ? .1 : 0,
    yes: [
      c => { glad(c, 8); tell(c, '2,114 people signed', 'One of them signed twice, for a cousin'); },
      c => { c.h = 1; glad(c, 8); tell(c, `${given(c)} is thinking about it`, 'Out loud, in the elevator, to everybody'); },
      c => { c.q = 5; poll(c); tell(c, `${given(c)} looks like a ${c.r === 'seat' ? 'councilor' : 'mayor'}`, 'The tie is yours. The duck is under it'); }],
    no: [
      c => tell(c, `${given(c)} set up an ironing board`, 'On the sidewalk, with a flag on it. It is going rather well', { good: 0 }),
      c => tell(c, `${given(c)} is thinking about it anyway`, 'There is a slogan on the fridge: eleven seconds for all', { good: 0 }),
      c => { c.q = 3; poll(c); tell(c, 'The duck won the evening', `By morning there were badges. ${given(c)} is wearing two`, { good: 0 }); }],
    line: c => c.end && c.s > 2 ? c.h > 1 ? c.r === 'seat' ? 'On the city council. The first motion was a bench. It passed' : 'Mayor of the city. The first order of business was a bench' : 'Lost by a whisker. The crosswalk has the name on it now' : c.s < 1 ? '' : c.w === 'race' ? 'Practicing the speech on the plants until the campaign starts' : c.w ? c.r === 'seat' ? 'Waiting for the council vote' : 'On every lamppost until the election' : c.s === 1 ? answered(c, 0) ? 'Counting signatures in the lobby' : 'Counting signatures on an ironing board' : answered(c, 1) ? 'Smiles from forty posters' : 'Has a slogan on the fridge' },
};
const poll = c => expect(c, c.r === 'seat' ? 'vote' : 'poll', c.r === 'seat' ? 2 : 20);
function emptyOut(u) { for (const p of u.people) killPerson(p); Object.assign(u, { people: [], names: null, fam: undefined, occ: false, strikes: 0, ev: 74, paid: false, soldFor: 0, due: 0, biz: '' }); rev++; updatePop(); }

// ---------- somebody new, and whose turn it is ----------
function newTale() {
  const C = cast(), d = today(); if (d < 3 || d - C.last < TALE_GAP || C.L.filter(c => !c.end && !c.w).length >= 3 || C.L.filter(c => !c.end).length >= 4) return null;
  const told = k => C.L.filter(c => c.k === k).at(-1), fresh1 = Object.keys(TALES).filter(k => !told(k)), again = Object.keys(TALES).filter(k => { const c = told(k); return c && c.end && d - c.z >= ENCORE; });
  for (const k of [...fresh1, ...again]) { if (G.stars < TALES[k].star) continue; const w = TALES[k].who(); if (!w || C.L.some(c => given(c) === given(w))) continue; const c = { k, s: 0, d, t: d, a: '', w: '', u: 0, b: '', r: '', x: 0, j: 0, h: 0, q: 0, z: 0, end: '', ...w }; C.L.push(c); while (C.L.length > 10) C.L.shift(); C.last = d; return c; }
  return null;
}
function castHour(h) {
  if (!G.often) { if (G.cast) for (const c of G.cast.L) if (c.w) c.u = Math.max(c.u, today() + 2); return; } // surprises are off: everybody waits
  const C = cast(), g = C.L.find(c => c.k === 'grump' && c.h === 1 && c.end === 'g'); riderId = g && G.objs[g.x] ? g.x : 0; if (h < 8 || h > 19) return;
  for (const c of C.L) if (!c.end) { if (!homeRoom(c)) { finish(c, 'x'); toast(`${c.n} moved away, and left a card for the whole floor`, '', { k: 'heart', q: 1 }); } else if (c.w) watch(c); }
  if (G.ev || G.tick < C.next || burning().length || HOOK.busy('permit')) return; // one thing at a time, and scenarios have their own story
  cue = C.L.filter(c => !c.end && !c.w && today() >= c.t).sort((a, b) => a.t - b.t).find(c => !TALES[c.k].ready || TALES[c.k].ready(c)) || newTale(); if (cue) startEvent('cast');
}
const finish = (c, how) => { c.end = how; c.w = ''; c.z = today(); };
function onward(c) { c.w = ''; c.t = today() + (c.k === 'grump' && c.s === 1 ? 2 : randInt(6, 9)); if (c.s > 2 && !c.end) finish(c, 'g'); else if (c.end) c.z = today(); }
function watch(c) { // something was promised: has it happened?
  const late = today() > c.u;
  if (c.w === 'room') { const v = objsOf(c.r).find(o => !o.occ && !shut(o) && accessible(o)); if (v) { moveUp(c, v); onward(c); } else if (late) { reply(c, 1, 'n'); onward(c); tell(c, `${c.b} gave up on moving`, 'They took out a wall instead. It was not their wall', { good: 0 }); } }
  else if (c.w === 'cafe') { const v = objsOf('cafe').find(o => o.id >= c.x && !shut(o)); if (v) { v.biz = c.b; c.j = v.id; rev++; glad(c, 15); famed(1); onward(c); tell(c, `${c.b} is open again`, `${given(c)} cut the ribbon with a bread knife on ${flName(v.f)}. The first customer asked for two`, { id: v.id }); } else if (late) { reply(c, 1, 'n'); onward(c); tell(c, `${given(c)} got tired of waiting`, `There is a kettle, a stool and a line in the corridor on ${onFloor(c)}`, { good: 0 }); } }
  else if (c.w === 'lift') { const s = G.objs[c.x]; if (!s || liftSign(s) > c.q || (c.h > 6 && s.wy && s.wy[1] > 20 && s.wy[0] / s.wy[1] < c.h * .6)) { if (!s) c.x = (shafts().find(q => q.type !== 'service') || { id: 0 }).id; onward(c); } else if (late) { reply(c, 0, 'n'); famed(-1); onward(c); tell(c, `${given(c)} crossed out the date`, 'And underlined it. And turned the page', { bad: 1 }); } }
  else if (c.w === 'race') { if (G.town && G.town.race && G.town.race.c.some(q => q.n === c.n)) { c.w = ''; c.t = today(); } else if (late) { c.w = ''; c.r = 'seat'; c.t = today(); } }
  else if (c.w === 'vote') { if (late) verdictOn(c, Math.random() < .35 + (c.h ? .15 : 0) + c.q * .06); }
  else if (c.w === 'poll' && late) verdictOn(c, false);
}
function moveUp(c, v) {
  const u = homeRoom(c); if (u) emptyOut(u); moveIn(v); v.biz = c.b; v.due = today() + 7; v.names[0] = c.n; if (v.people[0]) v.people[0].name = c.n; v.ev = 84; c.id = v.id; famed(1); rev++; updatePop();
  tell(c, `${c.b} moved up to ${flName(v.f)}`, 'The plant went first, in the elevator, wearing a seat belt');
}
function verdictOn(c, won) {
  c.s = 3; c.h = won ? 2 : 0; finish(c, 'g'); famed(won ? 5 : 2); glad(c, 15); const seat = c.r === 'seat';
  if (won) tell(c, seat ? `${c.n} from ${onFloor(c)} is on the council` : `One of us is the new mayor`, seat ? 'The first motion was a bench by the crosswalk. It passed' : `${c.n} from ${onFloor(c)} won the election. The first order of business is a bench by the crosswalk`);
  else tell(c, `${given(c)} lost by a whisker`, `The winner named the crosswalk after ${given(c)}. Eleven seconds of glory, all day long`);
}

// ---------- the card, the answer, and the list ----------
const plainText = t => String(t).replace(/[&<>"]/g, q => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[q]);
EVENTS.cast = { own: 1, icon: 'heart', name: 'The Regulars', star: 1, hours: [8, 19], when: () => false, done() {},
  run() { const c = cue; cue = null; if (!c || c.s > 2) return false; const T = TALES[c.k], k = T.cost ? T.cost(c) : 0, cost = k < 0 ? -k : k ? evPay(k) : 0; cast().next = G.tick + Math.round((CARD_GAP + rand(0, .4)) * TPD); const q = T.ask[c.s](c, cost); lead = G.auto ? q.b : ''; return { ask: 1, end: G.tick + Math.round(1.5 * TPD), who: c.k, id: c.id, n: c.s, ...(cost ? { cost } : {}) }; },
  yes(ev) { ev.end = G.tick + 1; if (ev.cost) spend(ev.cost); settleTale(ev, 'y'); },
  no(ev) { if (G.tick >= ev.end) { const c = taleOf(ev.who); if (c && !c.again) { c.again = 1; c.t = today() + 2; return; } } settleTale(ev, 'n'); } }; // nobody answered: they ask once more
function settleTale(ev, v) {
  const c = taleOf(ev.who); if (!c || c.s !== ev.n) { lead = ''; return; } c.again = 0; reply(c, c.s, v); TALES[c.k][v === 'y' ? 'yes' : 'no'][c.s](c, ev.cost || 0); c.s++; lead = ''; if (!c.w) onward(c);
}
function castCard(ev) { // for the offer card; ready to go on the page
  const c = taleOf(ev.who); if (!c || c.s !== ev.n) return { ic: 'heart', b: 'Somebody had a question', s: 'It has already been answered', yes: 'OK' };
  const q = TALES[c.k].ask[c.s](c, ev.cost || 0); return { ic: TALES[c.k].ic, b: plainText(q.b), s: plainText(q.s), yes: plainText(q.yes), no: plainText(q.no), off: G.money < (ev.cost || 0) };
}
function castList() { // plain text, the ones in the middle of something first; step: parts told so far
  if (!G.cast) return []; return [...G.cast.L].filter(c => c.s || c.end).sort((a, b) => !!a.end - !!b.end || b.d - a.d).slice(0, 8).map(c => { const u = homeRoom(c); return { id: c.k + c.d, name: c.n, icon: TALES[c.k].ic, role: c.end === 'x' ? 'Moved away' : TALES[c.k].role(c), line: c.end === 'x' ? 'There was a card for the whole floor' : TALES[c.k].line(c), step: Math.min(3, c.s), of: 3, room: u ? u.id : 0 }; });
}

// ---------- autopilot keeps its promises ----------
function spotFor(t) { // a free stretch of floor, an empty room that can go, or on a full tower a wing that can be cleared
  const T = TYPES[t], lo = Math.max(1, T.minF || 1); for (const B of blocks()) for (let f = lo, top = Math.min(G.top, blockTop(B)); f <= top; f++) for (const [a, b] of B.wings) for (let x = a; x + T.w - 1 <= b; x++) { let on = true; for (let i = 0; i < T.w && on; i++) on = cell(f, x + i) === -1; if (on && checkUnit(t, f, x).ok) return { f, x }; }
  const o = allObjs().find(o => o.f >= lo && TYPES[o.type] && TYPES[o.type].cat && !o.occ && !o.mine && !HOOK.dear(o) && o.w >= T.w); if (o) { const { f, x } = o; demolish(o.id); return { f, x }; }
  const f = h2full() ? clearWing(Math.max(2, lo), T.w) : 0; return f ? { f, x: BLOCKS[0].wings[1][0] } : null;
}
function castBuild() {
  if (!G.cast || !G.often) return; for (const c of G.cast.L) { if (!c.w || c.end) continue;
    if (c.w === 'room' || c.w === 'cafe') { const t = c.w === 'cafe' ? 'cafe' : c.r; if (TYPES[t].cost > spare() || (c.w === 'cafe' ? objsOf(t).some(o => o.id >= c.x) : objsOf(t).some(o => !o.occ && !shut(o) && accessible(o)))) continue; const q = spotFor(t); if (q && checkUnit(t, q.f, q.x).ok) { opening(placeUnit(t, q.f, q.x)); apLog(`Built ${aRoom(t)} on ${flName(q.f)}, as promised to ${c.n}`); } }
    if (c.w === 'lift') { const s = G.objs[c.x]; if (!s || liftSign(s) > c.q) continue; if (s.cars.length < 8) { if (spare() > SHAFTS[s.type].car) { spend(SHAFTS[s.type].car); s.cars.push(newCar(s)); apLog(`Added a car to ${liftName(s)}, as promised to ${c.n}`); } } else if (G.stars >= 5 && !s.fast && spare() > fastCost(s)) { if (modernize(s)) apLog(`Modernized ${liftName(s)}, as promised to ${c.n}`); } } }
}

// ---------- in and out of a save ----------
function cleanCast(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.L)) return null; const num = (v, d = 0) => Number.isFinite(+v) ? +v : d, str = (v, n) => String(v == null ? '' : v).slice(0, n);
  const L = o.L.filter(c => c && Object.hasOwn(TALES, c.k) && typeof c.n === 'string' && c.n).slice(-10).map(c => { const q = { k: c.k, n: str(c.n, 60), b: str(c.b, 60), r: c.r === 'seat' || (c.r && Object.hasOwn(TYPES, c.r) && TYPES[c.r].cat) ? c.r : '', a: str(c.a, 3).replace(/[^yn]/g, 'n'), w: ['room', 'cafe', 'lift', 'race', 'vote', 'poll'].includes(c.w) ? c.w : '', end: ['g', 'b', 'x'].includes(c.end) ? c.end : '' }; for (const k of ['id', 's', 'd', 't', 'u', 'x', 'j', 'h', 'q', 'z', 'again']) q[k] = num(c[k]); q.s = clamp(Math.floor(q.s), 0, 3); if (q.w === 'room' && !q.r) q.w = ''; if (q.s > 2 && !q.w && !q.end) q.end = 'g'; return q; });
  return { next: num(o.next), last: num(o.last, -9), L };
}
{
  const { surprise: hourWas, clean: cleanWas, extras: extrasWas } = HOOK;
  HOOK.surprise = h => { hourWas(h); if (!quiet) castHour(h); }; HOOK.clean = (k, o) => k === 'cast' ? cleanCast(o) : cleanWas(k, o); HOOK.extras = () => { extrasWas(); castBuild(); };
  Object.assign(HOOK, {
    dear: o => !quiet && !!G.cast && G.cast.L.some(c => c.j === o.id || (!c.end && c.id === o.id)), rider: () => quiet ? 0 : riderId,
    runner: () => { const c = taleOf('mayor'); if (!c || c.s !== 2 || !homeRoom(c) || c.r === 'seat') return ''; return c.n; },
    friends: n => { const c = taleOf('mayor'); return c && c.n === n ? .3 + (c.h ? .5 : 0) + c.q * .1 : 0; },
    elected: n => { const c = taleOf('mayor'); if (c && c.r !== 'seat' && (c.w === 'poll' || c.w === 'race' || c.s === 2)) verdictOn(c, c.n === n); },
    scorer: () => { const c = G.cast && G.cast.L.find(c => c.k === 'kid' && c.h && c.end === 'g'), u = c && homeRoom(c); return u ? `${c.n} from ${flName(u.f)}` : ''; },
  });
}
const hand = on => { byHand = on ? 1 : 0; if (on) lead = ''; }; // the next answer comes from the player, not from autopilot
return { cast, taleOf, TALES, card: castCard, list: castList, hour: castHour, spotFor, hand };
})();
const castCard = castBox.card, castList = castBox.list, castHand = castBox.hand; // what the pages use

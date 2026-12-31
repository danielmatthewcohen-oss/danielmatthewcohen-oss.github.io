// The guide: "your secretary" explains the game in the first year, one short card at a time, above the bottom bar.
//
// A card appears when its moment comes and goes when you have done what it says, or with "Go on". What has been learned
// is kept on this device under perfidy-guide-v1 and is never said again: { off: true, known: { card: 1 } }.
// Someone who has played before is only told about treaties and the people at home (see NEW), which older versions lacked.
//
//   Guide.card()     the card to show now, as { id, text, tap }, or null       Guide.places()   places it points at
//   Guide.html()     that card as HTML                                         Guide.learned()  "Go on" was pressed
//   Guide.holding() true while a lesson stands under a scene of the opening
//   Guide.first()    true in the first season of a guided game                 Guide.turn(on)   the switch in the menu
(function () {
'use strict';
const KEY = 'perfidy-guide-v1';
let mem = null; // { off, known }

const store = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { } };
function load() {
  if (mem) return mem;
  try { mem = JSON.parse(localStorage.getItem(KEY)); } catch (e) { }
  if (!mem || !mem.known) mem = { known: Store.record.length || Store.game ? basics() : {} };
  return mem;
}
const knows = id => !!load().known[id];
function learn(id) { load().known[id] = 1; store(); }

/* ---------- which unit, and which free centre ---------- */
const unowned = z => N[z].sc && !G.own[z];
const kind = u => u.t === 'A' ? 'army' : 'fleet';
const at = z => /Sea|Channel|Gulf|Bight|Atlantic|Mediterranean/.test(nm(z)) ? `the ${nm(z)}` : nm(z);
// A free centre this unit can enter now, or else in two moves: { z, step: where to go first, far }
function goal(u) {
  const near = Object.keys(reach(u)).filter(z => !unitAt(z)), one = near.find(unowned);
  if (one) return { z: one, step: one, far: false };
  // not through somebody else's city: that would be an attack
  for (const step of near.filter(z => !G.own[z] || G.own[z] === me())) for (const l of reach(u)[step]) {
    const z = Object.keys(reach({ ...u, l })).find(unowned);
    if (z) return { z, step, far: true };
  }
  return null;
}
// The unit to begin with: one next to a free centre if there is one
function best() {
  const all = mine().map(u => ({ u, g: goal(u) })).filter(x => x.g);
  return all.find(x => !x.g.far) || all[0] || { u: mine()[0], g: null };
}

/* ---------- small questions about the game ---------- */
// Seasons since the game began
const age = () => (G.year - 1901) * 2 + (G.season === 'F' ? 1 : 0);
const ordering = () => stage() === 'orders' && !U.busy && !U.play && !!ctx;
const written = () => mine().filter(u => G.orders[base(u.l)]).length;
const onOrders = () => ordering() && U.tab === 'orders';
// The first letter on the page that offers a treaty, or one that offers something else: { p, cl, key }, or null
function offered(treaty) {
  if (ordering() && reading()) for (const p of wrote()) {
    const i = G.chat[p].findIndex(m => isOpen(m) && m.offer.cl.some(Dip.isTreaty) === treaty);
    if (i >= 0) return { p, cl: G.chat[p][i].offer.cl, key: `${p} ${i} ${turnNo(G)}` };
  }
  return null;
}
const promiseNow = () => { const n = G.home && Home.now(G); return n && n.st === 'open' ? n : null; };
const theirName = who => Home.NAME[who].replace(/^The/, 'the');
const favour = who => Home.faces(G).find(f => f.who === who).does.replace(/^[^:]*: /, '').replace(/\.$/, '');
// Who moved against one of my units or centres in the season just played: { p, z }, or null
function attacker() {
  const t = G.turn, own = G.wasOwn || G.own;
  const i = t.units.findIndex((u, i) => u.p !== me() && t.orders[i].k === 'M' && (own[base(t.orders[i].d)] === me() || t.units.some(v => v.p === me() && base(v.l) === base(t.orders[i].d))));
  return i < 0 ? null : { p: t.units[i].p, z: base(t.orders[i].d) };
}
// My units that stand in a centre I do not own yet, without an order
const guests = () => mine().filter(u => N[base(u.l)].sc && G.own[base(u.l)] !== me() && !G.orders[base(u.l)]);
const bounced = () => G.turn && G.turn.units.some((u, i) => u.p === me() && G.turn.orders[i].k === 'M' && !G.turn.ok[i]);
const supports = () => Object.values(G.orders).some(o => o.k === 'S');
const says = words => U.play === 'scenes' && U.cap && [U.cap.lead, U.cap.end, U.cap.why].some(x => x && x.includes(words));

/* ---------- the cards, the most urgent first ---------- */
//   when   its moment has come          done   what it asks for has been done
//   text   what the secretary says      tap    it ends with "Go on"          at   places to light up on the map
const CARDS = [
  // while the orders are opened
  { id: 'bounce', when: () => says('One against one.'), text: () => 'One against one, so nobody gets in. That is called a bounce.', done: () => !says('One against one.') },
  { id: 'two', when: () => says('Two against one.'), text: () => 'Two against one, so the two win. A unit that helps another like this gives support.', done: () => !says('Two against one.') },
  { id: 'retreat', when: () => retreating() && !!toPlace(), text: () => 'A stronger side beat this unit. Choose where it goes.', done: () => !retreating() || !toPlace() },

  // the paper of the first year: somebody attacked you, or else, in autumn, why anybody would
  { id: 'why', when: () => stage() === 'result' && !U.play && G.phase !== 'retreat' && G.turn.y === 1901 && (!!attacker() || G.turn.s === 'F'), tap: true,
    text: () => { const a = attacker(); return `${a ? `Why did ${sh(a.p)} attack ${nm(a.z)}?` : 'Why would anybody attack you?'} Countries go for centres they can reach with more units than the owner has near. A treaty holds most of them back. So does a second unit close by.`; } },

  // the first orders
  { id: 'unit', when: () => onOrders() && age() === 0 && !U.sel && !written(),
    text: () => { const u = best().u; return `You run ${P[me()].short}. These ${mine().length} units are yours. Tap the ${kind(u)} in ${at(base(u.l))}.`; },
    at: () => [base(best().u.l)], done: () => !!U.sel || written() > 0 },
  { id: 'target', when: () => onOrders() && age() === 0 && !!U.sel && !written(),
    text: () => {
      const g = goal(unitAt(U.sel)), start = 'Yellow is where it can go now. A star is a supply centre. Each one feeds a unit, and whoever has most when the last year ends wins.';
      if (!g) return `${start} Tap where it should go.`;
      return g.far ? `${start} Nobody owns ${nm(g.z)}. It is two moves away, so start now: tap ${at(g.step)}.` : `${start} Nobody owns ${nm(g.z)}. Tap ${nm(g.z)}.`;
    },
    done: () => written() > 0 },
  { id: 'others', when: () => onOrders() && age() === 0 && written() > 0 && written() < mine().length,
    text: () => {
      const left = mine().filter(u => !G.orders[base(u.l)]), now = U.sel && left.find(u => base(u.l) === U.sel), rest = left.filter(u => u !== now).map(u => at(base(u.l)));
      if (!now) return `Now ${Talk.list(rest)}. Tap one, then tap where it goes.`;
      return `Now the ${kind(now)} in ${at(base(now.l))}: tap where it goes.${rest.length ? ` Then do the same with ${Talk.list(rest)}.` : ''}`;
    },
    done: () => written() === mine().length || U.tab !== 'orders' },

  // the first letters
  { id: 'post', when: () => ordering() && U.tab === 'letters' && !showsAsks(), tap: true,
    text: () => 'The post is here. Nothing moves until all orders are sealed, so this is the time to make friends. Answer the letters in any order.' },
  { id: 'signed', when: () => ordering() && Dip.treaties(G, me()).n > 0, tap: true,
    text: () => { const t = Dip.treaties(G, me()); return `${t.n === 1 ? `That is one of your ${t.max === 2 ? 'two' : t.max} treaties.` : `You have ${t.n} treaties. The most you can have is ${t.max}.`} Break one and you can sign no other for two seasons.`; } },
  { id: 'write', when: () => ordering() && U.tab === 'letters' && !!U.who && !U.cl.length, done: () => U.cl.length > 0 || !U.who,
    text: () => 'Choose what you offer or ask. You can put several things into one letter. Then press Propose, and they answer at once.' },
  { id: 'treaty', when: () => !!offered(true), key: () => (offered(true) || {}).key, tap: true,
    text: () => { const o = offered(true), w = o.cl.find(c => c.k === 'war'); return `${sh(o.p)} offers a treaty. Sign, and neither of you may attack the other until it ends.${w ? ` And both of you go after ${sh(w.x)}.` : ''} You can break it, and everyone will hear.`; } },
  { id: 'word', when: () => !!offered(false), key: () => (offered(false) || {}).key, tap: true,
    text: () => `${sh(offered(false).p)} wants a promise, not a treaty. Sign, and you have given your word on this one thing. You can break it, and it will be remembered.` },

  // nobody offered a treaty
  { id: 'ask', when: () => ordering() && U.tab === 'letters' && !U.who && !offered(true) && !showsAsks() && !knows('treaty'), tap: true,
    text: () => 'Nobody has offered you a treaty yet. With one, neither side may attack the other until it ends. Tap a neighbour and propose it.' },

  // the two at home
  { id: 'home', when: () => ordering() && U.tab === 'letters' && !U.who && showsAsks(),
    text: () => 'Two people at home want something this year. Promise it to one. The other will not mind.', done: () => !waiting() },
  { id: 'keep', when: () => ordering() && !!promiseNow(), tap: true,
    text: () => { const w = promiseNow().who; return `Keep your word until winter, and ${theirName(w)} owes you a favour: ${favour(w)}.`; } },
  { id: 'break', when: () => ordering() && !!promiseNow() && knows('keep'), tap: true,
    text: () => `Break it, and ${theirName(promiseNow().who)} is against you. Two people against you for a whole year, and you are out of office.` },
  { id: 'line', when: () => onOrders() && !!promiseNow() && !U.sel, done: () => stage() !== 'orders',
    text: () => 'The yellow line shows what your orders do for that promise. Change them if you like, then seal.' },
  { id: 'seal', when: () => onOrders() && !G.home && written() === mine().length, done: () => stage() !== 'orders', text: () => 'When you are ready, seal your orders.' },

  // autumn and winter
  { id: 'stand', when: () => onOrders() && G.season === 'F' && guests().length > 0, key: () => String(turnNo(G)), at: () => [base(guests()[0].l)],
    text: () => { const z = nm(guests()[0].l); return `A centre is yours only if you are standing in it when autumn ends. Stay in ${z}: tap the ${kind(guests()[0])}, then Hold.`; },
    done: () => !guests().length },
  { id: 'support', when: () => onOrders() && !!bounced() && !supports(), done: () => supports() || stage() !== 'orders',
    text: () => 'One alone gets nowhere. Let a second unit support the first, or ask a neighbour to.' },
  { id: 'raise', when: () => stage() === 'winter' && !!G.wk && G.wk.need > G.wk.build.length && sitesLeft().length > 0, done: () => stage() !== 'winter' || G.wk.build.length > 0,
    text: () => 'One more centre feeds one more unit. Tap a lit city, then choose an army or a fleet.' },

  // met later
  { id: 'convoy', when: () => onOrders() && age() > 0 && !!U.sel && U.mode === 'M' && Object.keys(sea(unitAt(U.sel))).length > 0, tap: true,
    text: () => 'A fleet at sea can carry an army to a far coast. Those are the dashed ones.' },
  { id: 'favour', when: () => ordering() && G.home && Home.faces(G).some(f => f.rung > 0), tap: true,
    text: () => { const f = Home.faces(G).find(x => x.rung > 0); return `${f.name} owes you a favour. With it you can ${favour(f.who)}. Or keep it: if you ever break a promise to ${theirName(f.who)}, you lose the favour first.`; } },
  { id: 'door', when: () => onOrders() && age() > 0 && !U.sel && Dip.doors(G, G.orders).length > 0, tap: true, at: () => [Dip.doors(G, G.orders)[0].z],
    text: () => { const d = Dip.doors(G, G.orders)[0]; return `${sh(d.by)} can reach ${nm(d.z)} with more units than you can. That tempts anybody.`; } },
];
const NEW = ['write', 'ask', 'treaty', 'word', 'signed', 'home', 'keep', 'break', 'line', 'favour', 'door']; // what somebody who knows the board game does not know
const basics = () => Object.fromEntries(CARDS.filter(c => !NEW.includes(c.id)).map(c => [c.id, 1]));

/* ---------- the card on the page ---------- */
let open = null; // { id, key, since }: the card that is up. The key tells one letter, or one season, from the next
const LESSONS = ['bounce', 'two'], READ = 1500; // under a scene of the opening; one that was tapped away sooner comes again another time

function card() {
  if (!G || !G.me || load().off || G.phase === 'over') { open = null; return null; }
  if (open) {
    const c = CARDS.find(x => x.id === open.id), other = c.key && c.key() !== open.key;
    const seen = !LESSONS.includes(c.id) || performance.now() - open.since > READ;
    if (seen && (c.done && c.done() || other && !c.done)) learn(c.id);
  }
  const c = CARDS.find(x => !knows(x.id) && x.when());
  open = c ? { id: c.id, key: c.key ? c.key() : '', since: open && open.id === c.id ? open.since : performance.now() } : null;
  return c ? { id: c.id, text: c.text(), tap: !!c.tap } : null;
}
const places = () => { const c = open && CARDS.find(x => x.id === open.id); return c && c.at && c.when() ? c.at() : []; };

function html() {
  const c = card();
  if (!c) return '';
  return `<p><b>Your secretary:</b> ${esc(c.text)}</p><div class="row">${c.tap ? btn('learned', 'Go on', c.id, 'main') : ''}${btn('guideoff', 'I know this', '', 'plain')}</div>`;
}

self.Guide = {
  card, html, places,
  learned() { if (open) learn(open.id); open = null; },
  first: () => !load().off && !knows('unit') && !!G && !!G.me && age() === 0,
  beforeHome: () => !load().off && !knows('home') && !!G && age() === 0, // the people at home have not been introduced
  holding: () => !!open && LESSONS.includes(open.id), // a scene that teaches something waits for a tap, in any season
  slow: () => !load().off && !knows('bounce') && !!G && !!G.me && !!G.turn && G.turn.y === 1901 && G.turn.s === 'S', // each scene waits for a tap
  expert() { mem = { known: basics() }; store(); },            // "I know Diplomacy"
  on: () => !load().off,
  turn(on) { mem = on ? { known: {} } : { ...load(), off: true }; open = null; store(); },
};
})();

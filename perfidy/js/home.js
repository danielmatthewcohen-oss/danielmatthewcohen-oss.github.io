// Home politics. Each spring two of three people want something, and you promise it to one of them.
// Kept by winter: that person moves up a rung. Broken: down a rung. Two against you for a whole year: out of office.
//
//   rung  1  owes you a favour      0  nothing      -1  against you
//
// What the page calls (plain data; every x is a finished sentence):
//   asks(G)               the two requests of this spring, [] once you have promised
//   promise(G, i)         changes G: promise request 0 or 1. Call Game.refresh afterwards, as after signing
//   now(G)                the promise of this year, or null
//   forecast(G, orders)   what these orders do for it, or null when it is settled
//   after(G)              changes G: call once doRetreats is done. What moved at home, [] if nothing did
//   faces(G), danger(G)   the three people; the warning, or null
//   can(G, ctx, who, arg), use(G, ctx, who, arg)   a favour: is it possible here, and spending it (changes G)
// What the rules call: fresh(), open(G) in spring.
(function (root) {
'use strict';
const D = root.D || require('./data.js'), E = root.E || require('./engine.js'), AI = root.AI || require('./ai.js');
const Dip = root.Dip || require('./dip.js'), Talk = root.Talk || require('./talk.js');
const { P, POWERS, SC, N, NEAR } = D, { base, REACH } = E, { clamp, rnd, turnNo, live } = AI;

// Every number that may be tuned, and what it is for.
const TUNE = {
  chance: .25,       // how much luck shuffles the General's list. Target: a promise kept 40 to 60% of the time
  freeBonus: 2,      // the General likes centres nobody owns
  even: 4, short: 2, far: .3, // worth of a centre with enough units near it, one too few, or fewer still
  chill: -6,         // warmth lost by a leader whom your promise is aimed at
  warm: 4, trust: 8, // warmth and trust gained by the neighbour you promise to leave alone
  loan: 5            // the Banker can turn a refusal that was this close to yes
};
const PEOPLE = ['gen', 'bank', 'street'];
const NAME = { gen: 'The General', bank: 'The Banker', street: 'The Editor' };
const DOES = {
  gen: 'A favour from the General: read one country’s orders before you seal.',
  bank: 'A favour from the Banker: turn a refusal into a signature.',
  street: 'A favour from the Editor: break a treaty, and the paper says the other side struck first.'
};
const WAIT = 'Two people at home will want something next spring.';

const sh = p => P[p].short, nm = z => N[z].name, count = (G, p) => E.count(G.own, p);
const or = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' or ' + a[a.length - 1];
const fresh = () => ({ r: { gen: 0, bank: 0, street: 0 }, met: {}, asks: null, askY: 0, last: null, now: null, risk: 0, out: null });
const against = hb => PEOPLE.filter(w => hb.r[w] < 0);
const on = G => !!(G.home && G.hb);

/* ---------- who asks, and for what ---------- */
// The two on the lowest rungs. On a tie, whoever you served last year sits out.
function askers(G) {
  if (G.year === 1901) return ['gen', 'bank'];
  const { r, last } = G.hb;
  return PEOPLE.slice().sort((a, b) => r[a] - r[b] || (a === last) - (b === last)).slice(0, 2);
}
// Countries that press on yours, or that yours presses on. If there are none, everybody left.
function neighbours(G, near) {
  const all = POWERS.filter(p => p !== G.me && E.alive(G, p)), close = all.filter(p => near[G.me][p] + near[p][G.me] > 0);
  return close.length ? close : all;
}
// For the treaty of 1901: everybody whose home lies within three moves of yours. The other list looks at
// units, and would tell Turkey that Austria is no neighbour.
function bordering(G) {
  const seen = new Set(P[G.me].home);
  let edge = [...seen];
  for (let i = 0; i < 3; i++) {
    edge = edge.flatMap(z => [...NEAR[z]]).filter(z => !seen.has(z) && seen.add(z));
  }
  return POWERS.filter(p => p !== G.me && E.alive(G, p) && P[p].home.some(z => seen.has(z)));
}
// The General: up to three centres within two moves, the ones you could most likely take.
function askGeneral(G, calm) {
  const me = G.me, mine = G.units.filter(u => u.p === me), n = count(G, me), list = [];
  if (n > 2) for (const z of SC) {
    if (G.own[z] === me) continue;
    const near = mine.filter(u => Dip.near2({ units: [u] }, me, z) <= 2).length;
    if (!near) continue;
    const guards = G.units.filter(u => u.p !== me && (base(u.l) === z || REACH[u.t][u.l].has(z))).length, spare = near - guards;
    const worth = (spare >= 0 ? TUNE.even : spare === -1 ? TUNE.short : TUNE.far) + (G.own[z] ? 0 : TUNE.freeBonus);
    list.push({ z, own: G.own[z], w: worth * (calm ? 1 : 1 + TUNE.chance * (rnd(G) * 2 - 1)) });
  }
  if (!list.length) return { who: 'gen', k: 'hold', n: Math.max(1, n), zs: SC.filter(z => G.own[z] === me), x: `Lose nothing: still have ${Math.max(1, n)} centre${n > 1 ? 's' : ''} at winter.`, abroad: '' };
  list.sort((a, b) => b.w - a.w);
  const top = list.slice(0, 3), rest = list.slice(3), swap = x => { if (x) top[top.length - 1] = x; };
  if (G.year === 1901 && !top.some(c => !c.own)) swap(rest.find(c => !c.own));
  else if (!calm && !top.some(c => c.own && AI.hasPact(G, me, c.own))) swap(rest.find(c => c.own && AI.hasPact(G, me, c.own) && c.w > 1));
  const zs = top.map(c => c.z), owners = [...new Set(top.map(c => c.own).filter(Boolean))];
  const x = zs.length === 1 ? `Take ${nm(zs[0])} by winter.` : `Take one of these by winter: ${or(zs.map(nm))}.`;
  return { who: 'gen', k: 'take', zs, qs: owners, x, abroad: owners.length ? `${Talk.list(owners.map(sh))} will hear of this, and like you less.` : '' };
}
// The Banker: in 1901 a treaty, afterwards peace with the neighbour you could hurt most and have no treaty with.
function askBanker(G, near) {
  if (G.year === 1901) {
    const all = bordering(G);
    return { who: 'bank', k: 'sign', zs: [], qs: all, x: 'Have a treaty with a neighbour when winter comes.', abroad: `Your neighbours: ${Talk.list(all.map(sh))}.` };
  }
  const nb = neighbours(G, near);
  const q = nb.slice().sort((a, b) => AI.hasPact(G, G.me, a) - AI.hasPact(G, G.me, b) || near[G.me][b] - near[G.me][a])[0];
  return { who: 'bank', k: 'peace', p: q, zs: [], qs: [q], x: `Do not attack ${sh(q)} this year.`, abroad: `${sh(q)} will hear of this, and trust you more.` };
}
// Every province a unit could be in after one move, carried by its own country's fleets if need be
function spots(units, u) {
  const s = new Set(REACH[u.t][u.l]).add(base(u.l));
  if (u.t === 'A' && N[base(u.l)].type === 'c') for (const z in E.convoyTargets(units.filter(x => x.p === u.p), u.l)) s.add(z);
  return s;
}
// The centres p does not own but could be standing in after this season
function within(G, p) {
  const s = new Set();
  for (const u of G.units) if (u.p === p) for (const z of spots(G.units, u)) s.add(z);
  return SC.filter(z => G.own[z] !== p && s.has(z));
}
function chances(G, p) { // how well placed p is to grow
  let c = 0;
  for (const z of within(G, p)) {
    const near = u => base(u.l) === z || REACH[u.t][u.l].has(z), a = G.units.filter(u => u.p === p && near(u)).length, d = G.units.filter(u => u.p !== p && near(u)).length;
    c += a > d ? 2 : a === d ? 1 : .3;
  }
  return c;
}
// The Editor: stop a neighbour from growing. One that wronged you since last spring if there is one, else any.
function askEditor(G, near) {
  const nb = neighbours(G, near), since = (G.year - 1 - 1901) * 2, did = nb.filter(p => (G.hurt || {})[p] >= since), from = did.length ? did : nb;
  const q = from.map(p => ({ p, c: chances(G, p) })).sort((a, b) => b.c - a.c)[0].p;
  return { who: 'street', k: 'stop', p: q, zs: within(G, q), qs: [q], x: `Stop ${sh(q)}: it must not end the year with more centres.`, abroad: `${sh(q)} will hear of this, and like you less.` };
}
// Spring: the two make their requests, once a year
function open(G) {
  if (!on(G) || G.season !== 'S' || G.hb.askY === G.year || !E.alive(G, G.me) || !POWERS.some(p => p !== G.me && E.alive(G, p))) return;
  const hb = G.hb, near = AI.frontier(G), calm = against(hb).length >= 2 || G.level === 'easy'; // in a year of danger, and for beginners, the easiest three
  const ask = { gen: () => askGeneral(G, calm), bank: () => askBanker(G, near), street: () => askEditor(G, near) };
  hb.asks = askers(G).map(w => ask[w]());
  hb.askY = G.year;
  hb.now = null;
  hb.asks.forEach(a => hb.met[a.who] = 1);
}
const asks = G => on(G) && G.phase === 'orders' && G.season === 'S' && G.hb.askY === G.year && G.hb.asks || [];

/* ---------- the promise ---------- */
const SHORT = {
  take: a => { const s = or(a.zs.map(nm)); return s.length < 34 ? s : 'One of three marked places'; },
  hold: () => 'Lose nothing',
  sign: () => 'A treaty with a neighbour',
  peace: a => `Do not attack ${sh(a.p)}`,
  stop: a => `Stop ${sh(a.p)} growing`
};
function promise(G, i) {
  const hb = G.hb, a = asks(G)[i];
  if (!a) return;
  hb.now = { ...a, y: G.year, st: 'open', n0: a.k === 'stop' ? count(G, a.p) : a.n || 0 };
  hb.asks = null;
  if (a.k === 'take' || a.k === 'stop') a.qs.forEach(q => Dip.shift(G, q, G.me, TUNE.chill, 0));
  if (a.k === 'peace') Dip.shift(G, a.p, G.me, TUNE.warm, TUNE.trust);
  G.stamp = (G.stamp || 0) + 1;
  Dip.log(G, { k: 'home', what: 'promised', who: a.who, x: a.x });
}
function now(G) {
  const a = on(G) && G.hb.now;
  return a ? { who: a.who, k: a.k, x: a.x, short: SHORT[a.k](a), zs: a.k === 'stop' && a.st === 'open' ? within(G, a.p) : a.zs, qs: a.qs, st: a.st } : null;
}

/* ---------- what the orders on the desk would do for it ---------- */
const FORE = {
  take(G, a, mine, at) {
    const goes = mine.map(({ u, o }) => ({ u, to: o.k === 'M' ? base(o.d) : base(u.l), l: o.k === 'M' ? o.d : u.l, moves: o.k === 'M' })), there = goes.filter(g => a.zs.includes(g.to)), in_ = there.find(g => !g.moves) || there[0]; // one that already stands there is the surest
    if (G.season === 'F') return !in_ ? ['no', 'These orders do not do it.'] : in_.moves ? ['ifworks', 'These orders would do it, if they work.'] : ['done', `${nm(in_.to)} is done, if nobody drives you out.`];
    if (in_) return ['ifworks', `If this works you are in ${nm(in_.to)}. Stay there until autumn ends.`];
    const then = goes.map(g => ({ p: G.me, t: g.u.t, l: g.l }));
    return then.some(u => { const s = spots(then, u); return a.zs.some(z => s.has(z)); }) ? ['open', 'You would be within reach for autumn.'] : ['no', 'You would be out of reach for autumn.'];
  },
  hold(G, a, mine, at, orders) {
    const d = Dip.doors(G, orders)[0];
    return d ? ['open', d.x] : ['ifworks', 'Every centre of yours is covered.'];
  },
  sign(G, a, mine, at) {
    const ds = G.deals.filter(d => live(G, d) && !d.notice && Dip.isTreaty(d) && (d.a === G.me || d.b === G.me) && a.qs.includes(AI.other(d, G.me))); // one that is being ended does not count
    if (!ds.length) return ['open', 'You have no treaty with a neighbour yet.'];
    return ds.every(d => mine.some(({ o }) => AI.attacks(G, AI.other(d, G.me), o, at))) ? ['breaks', 'These orders break it.'] : ['done', `Your treaty with ${sh(AI.other(ds[0], G.me))} does it, if it lasts until winter.`];
  },
  peace(G, a, mine, at) {
    return mine.some(({ o }) => AI.attacks(G, a.p, o, at)) ? ['breaks', 'These orders break it.'] : ['open', 'These orders keep it.'];
  },
  stop(G, a, mine, at) {
    const zs = within(G, a.p), into = o => o.d ? base(o.d) : null;
    if (mine.some(({ o }) => o.k === 'S' && at[o.s] && at[o.s].p === a.p && zs.includes(into(o)))) return ['breaks', `These orders help ${sh(a.p)} to grow.`];
    if (G.season === 'S') return ['open', zs.length ? `Decided in autumn. ${sh(a.p)} can reach ${zs.length > 3 ? `${zs.slice(0, 3).map(nm).join(', ')} and more` : Talk.list(zs.map(nm))}.` : `Decided in autumn. ${sh(a.p)} cannot reach a new centre yet.`];
    if (!zs.length) return ['done', `${sh(a.p)} cannot reach a new centre this autumn.`];
    const blocks = ({ u, o }) => zs.includes(o.k === 'M' || o.k === 'S' ? into(o) || base(o.s) : base(u.l)) || (o.k !== 'M' && zs.includes(base(u.l)));
    return mine.some(blocks) ? ['ifworks', `These orders help to stop ${sh(a.p)}.`] : ['open', `Nothing here stops ${sh(a.p)}. Somebody else might.`];
  }
};
function forecast(G, orders) { // runs on every tap, so it only looks at your own units
  const a = on(G) && G.phase === 'orders' && G.hb.now;
  if (!a || a.st !== 'open') return null;
  const at = AI.mapAt(G.units), mine = G.units.filter(u => u.p === G.me).map(u => ({ u, o: (orders || {})[base(u.l)] || E.HOLD }));
  const [st, x] = FORE[a.k](G, a, mine, at, orders || {});
  return { st, x };
}

/* ---------- when the orders have been opened ---------- */
const KEPT = {
  take: (G, a) => `${nm(a.zs.find(z => G.own[z] === G.me))} is ours, as you promised.`,
  hold: () => 'We have lost nothing, as you promised.',
  sign: (G, a) => `You have a treaty with ${sh(partner(G, a))}, as you promised.`,
  peace: (G, a) => `You left ${sh(a.p)} alone, as you promised.`,
  stop: (G, a) => `${sh(a.p)} has not grown, as you promised.`
};
const BROKEN = {
  take: (G, a) => a.zs.length > 1 ? `You promised me ${or(a.zs.map(nm))}, and I have ${a.zs.length > 2 ? 'none of them' : 'neither'}.` : `You promised me ${nm(a.zs[0])}, and I do not have it.`,
  hold: () => 'You promised to lose nothing, and we have lost a centre.',
  sign: () => 'You promised a treaty with a neighbour, and there is none.',
  peace: (G, a) => `You promised to leave ${sh(a.p)} alone, and you attacked.`,
  stop: (G, a) => `You promised to stop ${sh(a.p)}, and ${sh(a.p)} has grown.`
};
const UP = { '-1': 'I am no longer against you.', 0: 'I owe you a favour.', 1: 'I still owe you that favour.' };
const DOWN = { '-1': 'I am still against you.', 0: 'I am against you now.', 1: 'I owe you nothing now.' };
// A neighbour whose treaty with you came through the year
const partner = (G, a) => a.qs.find(q => G.deals.some(d => Dip.isTreaty(d) && !d.broken && !d.ended && (live(G, d) || d.kept) && [d.a, d.b].includes(G.me) && [d.a, d.b].includes(q)));
const HELD = { // asked after autumn, once centres have changed hands
  take: (G, a) => a.zs.some(z => G.own[z] === G.me),
  hold: (G, a) => count(G, G.me) >= a.n0,
  sign: (G, a) => !!partner(G, a),
  peace: () => true, // an attack has been noticed already
  stop: (G, a) => count(G, a.p) <= a.n0
};
// Who owned what when the orders were given: this autumn's captures undone
function ownedThen(G) {
  if (G.turn.s !== 'F') return G.own;
  const own = { ...G.own };
  (G.got || []).forEach(c => own[c.sc] = c.from);
  return own;
}
// Remember who wronged you this season: broke a treaty, or went for your ground or units
function remember(G, own, t) {
  const at = AI.mapAt(G.turn.units), hurt = G.hurt || (G.hurt = {});
  G.turn.units.forEach((u, i) => { if (u.p !== G.me && G.turn.orders[i].k === 'M' && AI.attacks(G, G.me, G.turn.orders[i], at, own)) hurt[u.p] = t; });
  G.news.forEach(e => {
    if (e.k !== 'betray' || e.to !== G.me) return;
    const d = G.deals.find(d => d.id === e.d);
    if (d && Dip.isTreaty(d)) hurt[e.by] = t;
  });
}
function after(G) {
  if (!on(G) || !G.turn || G.phase === 'retreat') return [];
  const hb = G.hb, t = (G.turn.y - 1901) * 2 + (G.turn.s === 'F' ? 1 : 0), fall = G.turn.s === 'F', a = hb.now, moved = [];
  if (hb.out && hb.out.t === t) return hb.out.l; // already done, for instance before a reload
  const own = ownedThen(G), at = AI.mapAt(G.turn.units);
  remember(G, own, t);
  const settle = kept => {
    const from = hb.r[a.who], to = clamp(from + (kept ? 1 : -1), -1, 1);
    hb.r[a.who] = to;
    a.st = kept ? 'kept' : 'broken';
    const x = `${NAME[a.who]}: ${(kept ? KEPT : BROKEN)[a.k](G, a)} ${(kept ? UP : DOWN)[from]}`;
    moved.push({ who: a.who, from, to, x });
    Dip.log(G, { k: 'home', what: a.st, who: a.who, x });
  };
  if (a && a.st === 'open' && a.y === G.turn.y) {
    if (a.k === 'peace' && G.turn.units.some((u, i) => u.p === G.me && AI.attacks(G, a.p, G.turn.orders[i], at, own))) settle(false); // certain, so it lands at once
    else if (fall) settle(HELD[a.k](G, a));
  }
  if (fall) {
    if (a && a.y === G.turn.y) hb.last = a.who;
    office(G, hb);
  }
  hb.out = { t, l: moved };
  return moved;
}
// Two against you: a year to win one back. Still two when that year ends: out.
function office(G, hb) {
  if (against(hb).length < 2) { hb.risk = 0; return; }
  if (!hb.risk) { hb.risk = G.turn.y + 1; return; }
  if (G.turn.y < hb.risk) return;
  if (G.phase === 'over' && G.end.how !== 'time') return; // 18 centres, or no centres, comes first
  G.phase = 'over';
  G.end = { how: 'home', who: G.me, y: G.turn.y, x: 'Two people at home were against you for a whole year. You are out of office.' };
}
function danger(G) {
  if (!on(G) || !G.hb.risk || G.phase === 'over') return null;
  // Never more than two: while two are against you they are the ones who ask, so the third is not at stake.
  const [a, b] = against(G.hb);
  return { year: G.hb.risk, x: `${NAME[a]} and ${NAME[b].replace('The', 'the')} are both against you. Win one back by winter ${G.hb.risk}, or you are out.` };
}
const faces = G => on(G) ? PEOPLE.map(who => ({ who, name: NAME[who], rung: G.hb.r[who], met: !!G.hb.met[who], does: DOES[who] })) : [];

/* ---------- favours ---------- */
const deal = (G, id) => G.deals.find(d => d.id === +id && live(G, d) && Dip.isTreaty(d) && (d.a === G.me || d.b === G.me));
const CAN = {
  // The General reads one country's orders. With home politics off you may do this once a year.
  gen(G, ctx, p) {
    if (G.home ? !on(G) || G.hb.r.gen < 1 : G.read === G.year) return null;
    if (p === undefined || p === null) return { x: 'Read one country’s orders' };
    if (p === G.me || !E.alive(G, p) || !G.units.some(u => u.p === p) || (G.cable && G.cable.t === turnNo(G) && G.cable.p === p)) return null;
    return { x: `Read ${sh(p)}’s orders` };
  },
  // The Banker turns a refusal into a signature, if it was close
  bank(G, ctx, a) {
    if (!on(G) || G.hb.r.bank < 1 || !ctx || !a || !a.cl || !a.cl.length || a.cl.some(c => Dip.exists(G, c)) || Dip.stop(G, a.cl)) return null; // no favour gets round a limit
    const v = Dip.consider(G, ctx, a.p, G.me, a.cl).v;
    return v < 0 && v >= -TUNE.loan ? { x: `Let the Banker pay for it: ${sh(a.p)} signs` } : null;
  },
  // The Editor covers one broken treaty
  street(G, ctx, id) {
    const d = on(G) && G.hb.r.street > 0 && deal(G, id);
    return d ? { x: `Let the Editor say ${sh(AI.other(d, G.me))} struck first` } : null;
  }
};
const can = (G, ctx, who, arg) => G.phase === 'orders' && CAN[who] ? CAN[who](G, ctx, arg) : null;
function use(G, ctx, who, arg) {
  if (!can(G, ctx, who, arg) || (who === 'gen' && !arg)) return null;
  let x = '';
  if (who === 'gen') {
    (root.Game || require('./game.js')).refresh(G, ctx);
    G.cable = { p: arg, t: turnNo(G), o: AI.decide(G, ctx, arg).o, sig: Dip.sig(G, arg) };
    G.files[arg] = 1; // from now on you know this leader's character
    x = `These are ${sh(arg)}’s orders. Sign something new with ${sh(arg)} and they may change.`;
  } else if (who === 'bank') {
    const words = 'Your Banker has explained the matter to mine, with figures. Very well. I sign.';
    Dip.sign(G, arg.cl, '', words);
    x = `${sh(arg.p)} signs.`;
    Talk.post(G, arg.p, arg.p, words);
  } else {
    G.lie = +arg;
    x = `The paper will say ${sh(AI.other(deal(G, arg), G.me))} struck first.`;
  }
  if (G.home) G.hb.r[who] = 0; else G.read = G.year;
  Dip.log(G, { k: 'home', what: 'used', who, x });
  return { x };
}

root.Home = { TUNE, NAME, PEOPLE, WAIT, fresh, open, asks, promise, now, forecast, after, faces, danger, can, use };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Home;
})(typeof self !== 'undefined' ? self : globalThis);

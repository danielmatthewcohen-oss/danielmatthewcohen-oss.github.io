// The newspaper, what the season means for you, and the title you leave with. Loaded after talk.js and home.js.
//
// Adds to Talk:
//   headlines(G)   the paper of the season just played: [[weight, headline, detail], ...], the lead first, six at most.
//                  It reads G.news and G.late (the raw events of Game.open, kept by the page). Never empty.
//                  Changes G (it remembers what it has printed): work it out once and keep it in G.paper.
//   you(G)         one or two sentences: what it means for you
//   lastWord(G)    the notice for the last spring and the last autumn, or ''
//   title(G)       {title, x} at the end of the game
//   archive(G)     up to three cards {title, x} for the ending: a question and its answer, read from G.log
(function (root) {
'use strict';
const D = root.D || require('./data.js'), E = root.E || require('./engine.js'), AI = root.AI || require('./ai.js');
const Dip = root.Dip || require('./dip.js'), Talk = root.Talk || require('./talk.js');
const { N, P, POWERS } = D, { rnd, other } = AI, { sh, nm, the, list } = Talk;

const SEASON = { S: 'spring', F: 'autumn' };
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const word = n => WORDS[n] || String(n);
const cap = x => x[0].toUpperCase() + x.slice(1);
const when = t => `${t % 2 ? 'autumn' : 'spring'} ${1901 + (t >> 1)}`;
const centres = n => `${n} centre${n === 1 ? '' : 's'}`;
const count = (G, p) => E.count(G.own, p);
const unit = t => t === 'A' ? 'army' : 'fleet';
const played = G => (G.turn.y - 1901) * 2 + (G.turn.s === 'F' ? 1 : 0); // the turn whose orders were just opened

/* ---------- never the same sentence twice ---------- */
const mark = x => { let h = 7; for (let i = 0; i < x.length; i++) h = Math.imul(h ^ x.charCodeAt(i), 16777619); return h >>> 0; };
const fill = (x, v) => cap(x.replace(/\{(\w+)\}/g, (_, k) => v[k] === undefined ? '' : v[k]));
// One of these sentences that has not been printed in this game, or null
function once(G, all, v = {}) {
  const said = G.said || (G.said = []), left = all.map(x => fill(x, v)).filter(x => !said.includes(mark(x)));
  if (!left.length) return null;
  const x = AI.pick(G, left);
  said.push(mark(x));
  return x;
}

/* ---------- the words ---------- */
const HEAD = {
  betray: ['{a} tears up its treaty with {b}', '{a} turns on {b}', 'Perfidy! {a} betrays {b}', '{b} trusted {a}, until this {s}', 'What {a} signed, {a} has broken', 'A treaty dies between {a} and {b}'],
  lie: ['{b} struck first, says {a}', '{a} answers an attack by {b}', '{b} to blame, this paper learns'],
  help: ['{j} support never came', '{b} waits for {a} in vain', '{a} promised help, and sent regrets', 'No sign of {a} at {z}'],
  word: ['{a} walks into {z} after all', '{a} forgets a promise about {z}', '{z}: so much for the word of {a}'],
  take: ['{a} takes {z}', '{z} in {j} hands', '{a} now holds {z}', '{j} flag over {z}', 'The flag of {a} goes up over {z}'],
  fall: ['{n} is no more', 'The end of {n}'],
  rout: ['{j} {u} driven from {z}', '{b} takes {z} by force', '{b} throws {a} out of {z}', 'Two against one at {z}'],
  lost: ['{j} {u} destroyed at {z}', 'No way out of {z} for a {j} {u}'],
  aid: ['{a} seen aiding {b}', '{a} and {b} fight side by side', '{j} guns behind {b}'],
  treaty: ['{a} and {b} sign a treaty', 'Treaty between {a} and {b}', '{a} and {b} shake hands'],
  renounce: ['{a} gives {b} notice', '{a} ends its treaty with {b}, politely', '{a} and {b} part as friends, officially'],
  lapse: ['Treaty between {a} and {b} runs out', '{a} and {b} are free of each other'],
  rumour: ['Whispers of a deal: {a} and {b}', '{a} and {b}: more than good manners?', 'Who paid for dinner, {a} or {b}?'],
  year: ['One year left', 'The last year begins'],
  lastly: ['The last orders are being written', 'One season left']
};
const TEXT = {
  bar: ['{why} {a} can sign no new treaty until {free}.', '{why} Nobody will sign with {a} before {free}.'],
  lie: ['This paper has it on good authority that {b} moved first. {b} calls it a scandal.', 'Our Editor has seen the proof. Nobody else has.'],
  help: ['{b} was promised help at {z} and waited for it in vain.', 'The orders for {z} said something else.', '{b} looked for {j} units at {z} and saw a view.'],
  word: ['{b} had it in writing that {a} would not.', '{b} is said to be reading the letter again.'],
  from: ['{lost}.', '{lost}. That makes {n} for {a}.'],
  free: ['Nobody had owned it before. The locals were not consulted.', 'It belonged to nobody, which nobody thought would last.', 'The mayor has learned a new anthem.', 'That makes {n} for {a}.', '{a} now has {n}.'],
  frees: ['Nobody had owned them before. The locals were not consulted.', 'New stamps are on order.', 'The mayors have learned a new anthem.', 'That makes {n} for {a}.', '{a} now has {n}.'],
  fall: ['Its last supply centre has fallen. The embassy in {c} is closed.'],
  rout: ['{b} brought more friends.', 'It was two against one, and the two won.', '{b} had the numbers.', 'The {j} {u} is looking for another address.'],
  lost: ['It had nowhere left to go.', 'Every road out was taken.', 'There will be an inquiry.'],
  aid: ['{j} units backed {t}.', 'Nobody would say who asked. Everybody saw {t}.'],
  treaty: ['Neither will attack the other before the end of {y}.', 'It runs to the end of {y}, if both keep it.'],
  war: ['The two of them mean to go after {x}.', '{x} was not invited to the signing.'],
  renounce: ['It was said to {b} openly, before the orders were opened. That is almost unheard of.', '{b} was told in advance. Our diplomatic staff had to look up the procedure.'],
  lapse: ['Both kept it to the last day.', 'It ran its full time, which is more than most do.'],
  rumour: ['Our correspondent cannot confirm it. Nobody will deny it either.', 'It may be nothing. It is usually something.', 'Two carriages, one restaurant, no comment.'],
  lastly: ['With no next year to answer for, a signature is worth less than it was.']
};
const FILLER = [
  ['A quiet {s} on every front', 'Armies marched, met, and marched back again.'], ['Nobody gives way', 'Everybody expected to be met, and everybody was.'], ['Europe catches its breath', 'Bakers report good trade with all sides.'],
  ['Generals blame the weather', 'The weather has not replied.'], ['Seven governments, no surprises', 'Our correspondents have asked to be sent somewhere else.'], ['Lines hold from Norway to Smyrna', 'Nobody moved far enough to redraw a map.'],
  ['Map makers complain of a lack of work', 'They are told to be patient.'], ['Peace conference postponed', 'The delegations could not agree on the shape of the table.'], ['All sides claim success', 'Nobody has said at what.'],
  ['Great manoeuvres, small results', 'The railways, at least, have made money.'], ['Border inns are full', 'So far everybody has paid.'], ['Ambassadors seen at the opera', 'They sat in separate boxes and watched one another.'],
  ['Price of telegrams rises again', 'Somebody is writing a great many letters.'], ['A season of letters', 'Post offices in every capital have asked for more staff.'], ['Nobody is winning, say all', 'It is the first thing they have agreed on this year.'],
  ['Regiments return to barracks', 'Their boots were the only casualty.'], ['Stalemate becomes a fashion', 'Hatters have been quick to follow.'], ['Little to report, says everyone', 'This paper finds that suspicious.']
];

/* ---------- from events to stories ---------- */
// A story: w how much it matters, h and d ways to put the headline and the detail, v what goes into the brackets
const yours = (G, ...who) => who.includes(G.me);
const STORY = {
  betray(G, e, d) {
    const v = { a: sh(e.by), b: sh(e.to), j: P[e.by].adj, z: d.k === 'sup' ? the(d.d || d.s) : d.z ? the(d.z) : '', s: SEASON[G.turn.s], free: when(played(G) + Dip.TUNE.bar) };
    const near = yours(G, e.by, e.to) ? 3 : 0;
    if (d.k === 'sup') return { w: 5 + near, h: HEAD.help, d: TEXT.help, v };
    if (!Dip.isTreaty(d)) return { w: 5 + near, h: HEAD.word, d: TEXT.word, v };
    if (e.lie) return { w: 13, h: HEAD.lie, d: TEXT.lie, v };
    // Why, if it is a reason between two others. Your own is told in the reveal ("You left Marseilles open").
    v.why = e.why && e.to !== G.me ? e.why : d.k === 'war' ? `The two had signed against ${sh(d.x)}.` : '';
    return { w: 10 + near, h: HEAD.betray, d: v.why ? TEXT.bar : TEXT.bar.map(x => x.slice('{why} '.length)), v };
  },
  fall: (G, e) => ({ w: 14, h: HEAD.fall, d: TEXT.fall, v: { n: P[e.p].name, c: P[e.p].city } }),
  rout: (G, e) => ({ w: 5 + (yours(G, e.p, e.by) ? 2 : 0), h: HEAD.rout, d: TEXT.rout, v: { a: sh(e.p), j: P[e.p].adj, u: unit(e.t), z: the(e.l), b: sh(e.by) } }),
  lost: (G, e) => ({ w: 7, h: HEAD.lost, d: TEXT.lost, v: { j: P[e.p].adj, u: unit(e.t), z: the(e.l) } }),
  help: (G, e) => ({ w: yours(G, e.by, e.to) ? 4 : 3, h: HEAD.aid, d: TEXT.aid, v: { a: sh(e.by), b: sh(e.to), j: P[e.by].adj, t: `${the(e.s)}${e.d ? ' into ' + the(e.d) : ''}` } }),
  treaty: (G, e, d) => ({ w: 6, h: HEAD.treaty, d: d.k === 'war' ? TEXT.war : TEXT.treaty, v: { a: sh(d.a), b: sh(d.b), x: d.x && sh(d.x), y: d.since < 0 ? '' : 1901 + (d.since >> 1) + 1 } }),
  renounce: (G, e) => ({ w: 7, h: HEAD.renounce, d: TEXT.renounce, v: { a: sh(e.by), b: sh(e.to) } }),
  lapse: (G, e, d) => Dip.isTreaty(d) && yours(G, d.a, d.b) ? { w: 3, h: HEAD.lapse, d: TEXT.lapse, v: { a: sh(d.a), b: sh(d.b) } } : null,
  secret(G, e, d) { // hearsay: about one in four names the wrong country
    if (yours(G, d.a, d.b) || rnd(G) >= .22) return null;
    const others = POWERS.filter(x => x !== d.a && x !== d.b && x !== G.me && E.alive(G, x)), wrong = rnd(G) < .25 && others.length;
    return { w: 2, h: HEAD.rumour, d: TEXT.rumour, v: { a: sh(d.a), b: sh(wrong ? AI.pick(G, others) : d.b) } };
  }
};
const NEEDS_DEAL = ['betray', 'treaty', 'lapse', 'secret'];
function captures(G) { // one story for everything a country took
  const by = {};
  G.news.forEach(e => { if (e.k === 'take') (by[e.to] = by[e.to] || []).push(e); });
  return Object.keys(by).map(p => {
    const all = by[p], from = [...new Set(all.map(e => e.from).filter(Boolean))], w = 4 + all.length + (from.length ? 3 : 0) + (yours(G, p, ...from) ? 2 : 0);
    const lost = list(from.map(q => `${sh(q)} has lost ${list(all.filter(e => e.from === q).map(e => nm(e.sc)))}`)); // who lost what, never more than is true
    return { w, h: HEAD.take, d: from.length ? TEXT.from : all.length > 1 ? TEXT.frees : TEXT.free, v: { a: sh(p), j: P[p].adj, z: list(all.map(e => nm(e.sc))), lost, n: centres(count(G, p)) } };
  });
}
function stories(G) {
  const events = (G.late || []).filter(e => e && e.k).concat(G.news), out = captures(G);
  for (const e of events) {
    const d = typeof e.d === 'number' ? G.deals.find(d => d.id === e.d) : null;
    const s = STORY[e.k] && (d || !NEEDS_DEAL.includes(e.k)) && STORY[e.k](G, e, d);
    if (s) out.push(s);
  }
  const { y, s } = G.turn;
  if (G.last && s === 'F' && y === G.last - 1) out.push({ w: 9, h: HEAD.year, d: [`The last year is ${G.last}. ${LEVEL}`], v: {} });
  if (G.last && s === 'S' && y === G.last) out.push({ w: 6, h: HEAD.lastly, d: TEXT.lastly, v: {} });
  return out;
}
const LEVEL = 'If two countries finish level, the one that broke fewer treaties is ahead.';
// How things stand, with the date in it, so that it is always a new sentence
function standing(G) {
  const by = POWERS.map(p => ({ p, n: count(G, p) })).sort((a, b) => b.n - a.n), top = by.filter(x => x.n === by[0].n), next = by.find(x => x.n < by[0].n);
  const first = top.length > 1 ? `${list(top.map(x => sh(x.p)))} lead with ${by[0].n} centres each` : `${sh(top[0].p)} leads with ${by[0].n} centres${next ? `, and ${sh(next.p)} has ${next.n}` : ''}`;
  return `At the end of ${SEASON[G.turn.s]} ${G.turn.y} ${first}.`;
}
function headlines(G) {
  if (!G.turn) return [[1, 'Europe holds its breath', 'Seven new foreign ministers take office on the same day.']];
  const date = `${cap(SEASON[G.turn.s])} ${G.turn.y}`, out = [];
  // The weightiest story has the first pick of phrases
  for (const { w, h, d, v } of stories(G).sort((a, b) => b.w - a.w)) {
    if (out.length >= 6) break;
    const head = once(G, h, v) || once(G, h.map(x => `${date}: ${x}`), v);
    if (head) out.push([w, head, once(G, d, v) || '']);
  }
  if (!out.length || out[0][0] < 3) { // nothing that deserves the front page
    const fresh = FILLER.filter(f => !(G.said || []).includes(mark(fill(f[0], { s: SEASON[G.turn.s] })))), f = fresh.length ? AI.pick(G, fresh) : null;
    out.unshift(f ? [1, once(G, [f[0]], { s: SEASON[G.turn.s] }), once(G, [f[1]]) || standing(G)] : [1, `${date}: nothing new`, standing(G)]);
  } else if (!out[0][2]) out[0][2] = standing(G);
  return out.slice(0, 6);
}

/* ---------- what it means for you ---------- */
const lastWord = G => !G.last || G.year !== G.last || G.phase !== 'orders' ? '' : G.season === 'S' ? `This is the last year. ${LEVEL}` : 'This is the last season. With no next year to fear, leaders break treaties more easily.';
function you(G) {
  if (!G.turn) return 'You have no treaty yet, and room for two.';
  if (G.phase === 'over') return title(G).x;
  const me = G.me, out = [], n = count(G, me), { with: w } = Dip.treaties(G, me), deal = e => G.deals.find(d => d.id === e.d) || {};
  for (const e of G.news) if (e.k === 'betray' && e.to === me && Dip.isTreaty(deal(e))) out.push(`${sh(e.by)} broke its treaty with you, so you have a place free for another.`);
  // A war signed against you, if the paper has heard of it
  for (const e of (G.late || []).concat(G.news)) if (e && e.k === 'treaty' && deal(e).x === me) out.push(`${sh(deal(e).a)} and ${sh(deal(e).b)} have signed to attack you.`);
  const bar = Dip.barred(G, me);
  if (bar) out.push(bar.x);
  if (G.turn.s === 'F') {
    const was = G.hist.length > 1 ? G.hist[G.hist.length - 2].n[POWERS.indexOf(me)] : n, more = n - was;
    if (more) out.push(`You have ${centres(n)}, ${word(Math.abs(more))} ${more > 0 ? 'more' : 'fewer'} than a year ago.`);
    for (const e of G.news) if (e.k === 'lapse' && Dip.isTreaty(deal(e)) && yours(G, deal(e).a, deal(e).b)) out.push(`Your treaty with ${sh(other(deal(e), me))} has run its time.`);
  }
  const door = Dip.doors(G)[0];
  if (door) out.push(door.x);
  if (w.length) out.push(`You have ${w.length === 1 ? 'one treaty' : `${word(w.length)} treaties`}, with ${list(w.map(sh))}.`);
  else if (!bar) out.push('You have no treaty with anybody, and room for two.');
  if (!out.length) out.push(`You have ${centres(n)}.`);
  return out.slice(0, 2).join(' ');
}

/* ---------- the title you leave with ---------- */
const TITLES = [ // by place, then by treaties broken: none, one, more
  ['The Honest Broker', 'The Realist', 'The Master of Perfidy'],
  ['The Good Neighbour', 'The Survivor', 'The Turncoat'],
  ['The Last True Word', 'The Unlucky Minister', 'The Cautionary Tale']
];
const NAMED = { home: 'The Former Minister', out: 'The Government in Exile' };
const tb = (G, p) => G.rep[p].tb || 0;
function title(G) {
  const me = G.me, how = G.end ? G.end.how : 'time', x = tale(G);
  if (how === 'solo' && G.end.who === me) return { title: 'Ruler of Europe', x };
  if (NAMED[how]) return { title: NAMED[how], x };
  // "Broke no treaty" is only for somebody who had one to break
  const mine = d => Dip.isTreaty(d) && yours(G, d.a, d.b), signed = G.deals.some(mine) || (G.log || []).some(e => e.k === 'signed' && mine({ k: e.what, a: e.a, b: e.b }));
  const place = (root.Game || require('./game.js')).place(G, me), row = place === 1 ? 0 : place <= 4 ? 1 : 2;
  return { title: TITLES[row][tb(G, me) > 1 ? 2 : tb(G, me) === 1 || !signed ? 1 : 0], x };
}
// One sentence about your word and theirs
function tale(G) {
  const me = G.me, mine = tb(G, me), by = {};
  (G.log || []).forEach(e => { if (e.k === 'broken' && e.to === me && Dip.isTreaty({ k: e.what })) by[e.by] = (by[e.by] || 0) + 1; });
  const who = Object.keys(by).sort((a, b) => by[b] - by[a]), you_ = `You broke ${word(mine)} treat${mine > 1 ? 'ies' : 'y'}`;
  if (!who.length) return `${you_}, and nobody broke one with you.`;
  return who.length === 1 ? `${you_}, and ${sh(who[0])} broke ${word(by[who[0]])} against you.` : `${you_}, and ${list(who.map(sh))} broke theirs with you.`;
}

/* ---------- the archive opens ---------- */
const upTo = (a, n) => a.length <= n ? list(a) : list(a.slice(0, n).concat(`${word(a.length - n)} more`));
// Who signed with you, never signed falsely and never broke anything, and how you treated them
function honestOnes(G, L) {
  const me = G.me, withMe = L.filter(e => yours(G, e.a, e.b)), them = e => e.a === me ? e.b : e.a;
  const signed = [...new Set(withMe.filter(e => e.k === 'signed').map(them))];
  if (!signed.length) return null;
  const lied = p => withMe.some(e => (e.k === 'signed' && (e.liar || '').includes(p)) || (e.k === 'broken' && e.by === p));
  const true_ = signed.filter(p => !lied(p)), hurt = true_.filter(p => withMe.some(e => e.k === 'broken' && e.by === me && e.to === p)), good = true_.filter(p => !hurt.includes(p));
  const title = 'Who never lied to you?';
  if (!true_.length) return { title, x: 'Nobody. Everybody who signed with you broke a promise, or never meant to keep it.' };
  const said = `${list(true_.map(sh))} kept every promise to you.`;
  if (!hurt.length) return { title, x: `${said} You kept yours too.` };
  return { title, x: `${said} You broke your word to ${list(hurt.map(sh))}${good.length ? `, and kept it to ${list(good.map(sh))}` : ''}.` };
}
// The joint wars others signed against you, with their dates
function against(G, L) {
  const wars = L.filter(e => e.k === 'signed' && e.what === 'war' && e.x === G.me);
  if (!L.some(e => e.k === 'signed')) return null;
  const title = 'Who signed against you?';
  if (!wars.length) return { title, x: 'Nobody. No two countries ever signed a joint war against you.' };
  return { title, x: `${upTo(wars.map(e => `${sh(e.a)} and ${sh(e.b)} in ${when(e.t)}`), 3)}.`.replace(/^./, c => c.toUpperCase()) };
}
// The season in which the most centres came or went, more given to a loss than to a gain of the same size
function turned(G, L) {
  const me = G.me, by = {};
  L.filter(e => e.k === 'taken' && e.t > 1).forEach(e => { // 1901 is everybody's good year
    const x = by[e.t] = by[e.t] || { t: e.t, won: [], lost: [] };
    if (e.by === me) x.won.push(e);
    if (e.from === me) x.lost.push(e);
  });
  const size = x => Math.abs(x.won.length - x.lost.length) + (x.lost.length > x.won.length ? .5 : 0), all = Object.values(by).sort((a, b) => size(b) - size(a) || a.t - b.t), x = all[0];
  if (!x || size(x) < 1) return null;
  const down = x.lost.length > x.won.length, part = down ? x.lost : x.won, who = [...new Set(part.map(e => down ? e.by : e.from).filter(Boolean))];
  const places = list(part.map(e => nm(e.z)));
  return { title: 'When did it turn?', x: `In ${when(x.t)}. ${down ? `You lost ${places}${who.length ? ` to ${list(who.map(sh))}` : ''}.` : `You took ${places}${who.length ? ` from ${list(who.map(sh))}` : ''}.`}` };
}
function archive(G) {
  const L = G.log || [];
  return L.length ? [honestOnes(G, L), against(G, L), turned(G, L)].filter(Boolean) : [];
}

Object.assign(Talk, { headlines, you, lastWord, title, archive });
if (typeof module !== 'undefined' && module.exports) module.exports = Talk;
})(typeof self !== 'undefined' ? self : globalThis);

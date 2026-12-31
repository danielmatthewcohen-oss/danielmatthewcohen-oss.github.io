// The people across the table, and everything they say.
//
// What the page calls:
//   letters(G, ctx)          changes G: the morning post, once a season
//   queue(G)                 the leaders who wrote, most pressing first
//   aim(G, p)                what p says about this season's target, or ''
//   patience, propose, accept, decline, drop      bargaining (all but patience change G)
//   quote(text)              the words to keep on a signature
//   clause, phrase, list, nm, sh, post, LEAD      words and names
//   paper.js adds the newspaper, the title and the archive
// What the rules call: aims(G, ctx), when a season opens.
(function (root) {
'use strict';
const D = root.D || require('./data.js'), E = root.E || require('./engine.js'), AI = root.AI || require('./ai.js'), Dip = root.Dip || require('./dip.js');
const { N, P, POWERS, SC } = D, { base } = E, { rnd, pick, turnNo, live, hasPact, other, TEMPER } = AI;
// Every number that may be tuned here, and what it is for
const TUNE = {
  honest: .75,       // an honest treaty asks for something real in return, and an honest yes says what the leader gains, this often
  false: .2,         // a false one does so only this often: it costs nothing to be warm
  offers: 4,         // offers that reach you in one season, at most
  treaties: 3        // of which treaties
};
const LEAD = {
  A: { name: 'Count Miklós Esterhalmy', call: 'Esterhalmy', bio: 'Forty years in the ballrooms of Vienna. Has outlived three emperors’ worth of ministers.' },
  E: { name: 'Viscount Ashcombe', call: 'Ashcombe', bio: 'Never raises a voice and never forgets a debt.' },
  F: { name: 'Hélène Marchand', call: 'Marchand', bio: 'From a provincial newspaper to the Quai d’Orsay, on conversation alone.' },
  G: { name: 'Baron von Stahlberg', call: 'Stahlberg', bio: 'Used to run railways. Believes every problem is a timetable.' },
  I: { name: 'Contessa Bellandi', call: 'Bellandi', bio: 'Holds the best salon in Rome and hears everything said in it.' },
  R: { name: 'Prince Volkonin', call: 'Volkonin', bio: 'Slow to answer, slow to forgive, and never short of men.' },
  T: { name: 'Selim Reşid Pasha', call: 'Reşid Pasha', bio: 'Has been told that the Empire is dying by six governments, and has buried all six.' }
};
const nm = l => N[base(l)].name, sh = p => P[p].short, list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const the = l => /Sea|Channel|Gulf|Bight|Atlantic|Mediterranean|Skagerrak|Ruhr/.test(nm(l)) ? 'the ' + nm(l) : nm(l);
// One of these lines, the one heard longest ago (or never), so that letters do not repeat themselves
function say(G, all, v = {}) {
  const heard = G.heard || (G.heard = []), key = x => { let h = 7; for (let i = 0; i < x.length; i++) h = Math.imul(h ^ x.charCodeAt(i), 16777619); return h; };
  const age = all.map(x => heard.lastIndexOf(key(x))), least = Math.min(...age), s = pick(G, all.filter((x, i) => age[i] === least));
  heard.push(key(s));
  if (heard.length > 120) heard.shift();
  return s.replace(/\{(\w+)\}/g, (_, k) => v[k] === undefined ? '' : v[k]);
}

/* ---------- clauses in words, from the reader's side ---------- */
function clause(G, c, me) {
  const who = p => p === me ? 'You' : sh(p), s = (p, a, b) => p === me ? a : b; const o = c.a === me ? c.b : c.a;
  if (c.k === 'pact') return me === c.a || me === c.b ? `Treaty with ${sh(o)}: neither attacks the other` : `Treaty between ${sh(c.a)} and ${sh(c.b)}`;
  if (c.k === 'war') return me === c.a || me === c.b ? `Joint war with ${sh(o)} against ${sh(c.x)}` : `${sh(c.a)} and ${sh(c.b)} against ${sh(c.x)}`;
  if (c.k === 'dmz') return `Neither side enters ${the(c.z)}` + (me === c.a || me === c.b ? '' : ` (${sh(c.a)} and ${sh(c.b)})`);
  if (c.k === 'claim') return `${who(c.a)} ${s(c.a, 'leave', 'leaves')} ${nm(c.z)} to ${c.b === me ? 'you' : sh(c.b)}`;
  if (c.k === 'sup') { const at = G.units.find(u => base(u.l) === c.u) || { t: 'A' }; return `${who(c.a)} ${s(c.a, 'support', 'supports')} ${nm(c.s)} ${c.d ? '→ ' + nm(c.d) : 'to hold'} this season, from ${the(c.u)}`; } return '';
}
// The same clause as a phrase inside a letter written by p to q
function phrase(c, p) {
  if (c.k === 'pact') return 'a pact of non-aggression'; if (c.k === 'war') return `common cause against ${sh(c.x)}`; if (c.k === 'dmz') return `${the(c.z)} left empty by us both`;
  if (c.k === 'claim') return c.a === p ? `a free hand for you in ${nm(c.z)}` : `a free hand in ${nm(c.z)}`;
  return c.a === p ? `my help from ${the(c.u)} for ${c.d ? `your move from ${the(c.s)} into ${the(c.d)}` : `holding ${the(c.s)}`}` : `your help from ${the(c.u)} for ${c.d ? `my move from ${the(c.s)} into ${the(c.d)}` : `holding ${the(c.s)}`}`;
}

const HELLO = {
  honest: ['Let us begin plainly. What I sign, I keep. I hope to say the same of you.', 'I have read your country’s old treaties. I would rather judge you by the next one.'],
  oppor: ['A new minister! Splendid. I am sure we shall find something to do for one another.', 'Everybody in Europe wants something this year. I am curious what you want.'],
  cautious: ['I will be frank: I do not like surprises on my frontier. Let us avoid them.', 'My generals count your guns every morning. Give me something nicer to tell them.'],
  hawk: ['I am told you are clever. Clever is fine. I prefer strong.', 'There will be a war. The only interesting question is who is standing next to whom.'],
  schemer: ['My dear colleague, you are quite the only one of them I trust.', 'I say this to no one else, naturally: I think you and I could run this continent.'],
  venge: ['Treat me fairly and you will never have a better friend. I leave the other case to your imagination.', 'I keep a small book. Your page is still blank.'],
  dove: ['Seven governments, one continent, and nobody dead yet. Shall we try to keep it so?', 'I have booked a conference room in Geneva, purely in hope.']
};
const NO = {
  foe: ['I think we both know that we want the same ground, and only one of us can have it.', 'You ask for my hand while standing on my foot. We want the same ground. No.', 'My plans and your proposal do not fit in the same room. We are after the same ground.'],
  distrust: ['I would need to believe you first.', 'Your signature is worth what your last signature was worth.', 'Pretty words. I have a drawer full of them.'],
  grudge: ['After what passed between us? You have a sense of humour.', 'I have not forgotten. Come back when you have done something to be forgiven.', 'There is a matter of recent conduct standing between us.'],
  strong: ['You are already the largest animal in the room. I will not feed you.', 'Every government in Europe is counting your centres, mine included.', 'If I help you now, who helps me next year?'],
  tempted: ['You leave that border so lightly guarded that a promise from me would be unkind to my generals.', 'I would be signing away the only easy gain on the map.'],
  bound: ['I have given my word elsewhere, and it covers this.', 'That would mean breaking a treaty I still find useful.'],
  nowar: ['I have no quarrel there worth a single regiment.', 'That is your war. I see nothing in it for me.'],
  useless: ['And what would you do in this war, apart from wishing me luck?', 'You have nobody near that front. You are asking me to fight it alone.'],
  far: ['My armies are nowhere near there. You flatter my railways.', 'By the time I arrived it would be over.'],
  gone: ['They are already finished. Let the dead rest.'],
  wants: ['I need that ground myself. I am surprised you did not notice.', 'You ask me to leave the one place I was planning to go.'],
  there: ['I am standing in it. You want me to walk out backwards?'],
  price: ['That is a great deal to give away for a smile.', 'You are asking for a whole supply centre. What are you offering for it?'],
  mine: ['That is mine. I am not in the habit of helping people take it.'],
  need: ['That unit has work to do this season.', 'I cannot spare it. If it moves for you, something of mine falls.'],
  cannot: ['The unit you mention cannot do that.'],
  enough: ['I have peace treaties enough. An army with nobody to fight grows restless.', 'If I sign with everyone, I shall have to explain to my generals what they are for.'],
  cheap: ['You have signed with half of Europe. What is left of your signature for me?', 'A friend to everyone. I have met several. None of them turned up.'],
  mood: ['Not this season.', 'I think not. Ask me again when the weather changes.', 'The answer is no, and it is not even an interesting no.']
};
const YES = {
  honest: ['Agreed. You have my word, and I expect yours.', 'Signed. I will hold to it.'], oppor: ['Done. This suits me very well.', 'Agreed, while the sun shines on both of us.'], cautious: ['Good. I shall sleep better.', 'Agreed. Please do not make me regret it.'],
  hawk: ['Agreed. Now let us get on with it.', 'Good. Fewer letters, more marching.'], schemer: ['But of course! Did you ever doubt it?', 'Agreed, agreed. Between friends one hardly needs paper.'], venge: ['Agreed. I have written it in the book.', 'Good. Keep it, and I will too.'], dove: ['Wonderful. This is how it should be done.', 'Agreed, and gladly.']
};
const BUT = ['Not as it stands. But add {x}, and you have a treaty.', 'Close. I would want {x} as well.', 'Add {x} and we can both go home early.', 'You are asking me to pay the whole bill. Bring me {x} and I will sign.', 'Perhaps. My price is {x}.'];
const OFFER = {
  pact: ['We share a frontier and, I hope, some sense. I propose {x}.', 'My generals are bored, which is dangerous for both of us. Shall we say {x}?', 'Let us each have one less thing to worry about: {x}.', 'Neither of us can watch every border at once. I propose {x}.', 'You could attack me, and I could attack you, and the others would thank us both. I prefer {x}.', 'I would rather have you as a neighbour than as a problem: {x}.'],
  war: ['{foe} is growing fat at our expense. I propose {x}.', 'You have seen what {foe} is doing. I would rather act than complain: {x}.', 'Neither of us can deal with {foe} alone. Together it is arithmetic. I propose {x}.', 'Somebody will take {foe} apart, and I would like it to be us. I propose {x}.', 'If we leave {foe} alone, we shall both be sorry by next year. I propose {x}.'],
  dmz: ['There is one place where we shall collide by accident if we are careless. I suggest {x}.', 'A small thing that would let me move my guards elsewhere: {x}.', 'I would sleep better with {x}. So would you, I think.', 'Neither of us needs it, and both of us fear it. I suggest {x}.', 'Before one of us does something foolish: {x}.', 'Good fences are expensive. {X} would cost us nothing.', 'May I propose something modest? {X}.'],
  sup: ['I have a favour to ask, for this season only: {x}. I pay my debts.', 'I am one push short. Would you give me {x}?', 'You have the right unit in the right place. I ask for {x}.'],
  claim: ['Let us settle who gets what before our armies do it for us: {x}.']
};
const EVENTS = {
  youBroke: ['So that is what your word weighs. I have made a note of it. So has everyone I have written to.', 'I defended you in cabinet on Tuesday. On Wednesday your orders arrived.', 'You signed. I have the paper in front of me. It is an excellent likeness of a promise.'],
  iBroke: { schemer: ['Oh, do not look so wounded. You would have done it in the autumn.', 'I did say I trusted you. I never said it was wise to trust me.'], oppor: ['Nothing personal. The door was open, and it was cold outside.', 'You would have done the same. If not, that is rather the point.'], hawk: ['Treaties are for quiet years. This is not one.'], honest: ['I have broken my word, and I will not dress it up. I judged that my country could not afford it.'], venge: ['You will find the reason on your page in the book.'], cautious: ['I waited for you to strike first until I could not bear it any longer.'], dove: ['I am ashamed of this. I did it all the same.'] },
  helped: ['Your support arrived exactly when you said it would. That is rarer than you think.', 'I saw what you did for {s}. Thank you. I will remember it.', 'We work well together. It alarms the others, which is a bonus.'],
  hitMe: ['Your soldiers are in {z}. Was there a letter that explains this, or is this the letter?', 'I take it {z} was not a navigational error.', 'You have attacked {z}. I will answer in the language you have chosen.'],
  took: ['{z} was ours for a long time. It will be again.', 'Enjoy {z}. Do not unpack.'],
  iHit: ['Yes, that was me in {z}. You had been looking at my frontier a little too warmly.', 'I regret {z}. Well, I regret how it looks.'],
  leader: ['You are at {n} centres. My telegraph has not stopped: Vienna, London, Rome, all asking the same question about you.', 'People have begun saying your name in a lowered voice. Congratulations. Be careful.'],
  weak: ['I hear things are difficult. A small ally with nothing to lose can be very useful. Think about it.']
};
const TIP = { true: ['A word between us: {x} means to move on you. I would not leave the {adj} border empty.', 'I had dinner with the {adj} ambassador, and heard a great many questions about your garrisons.'], other: ['{x} and {y} have been writing to each other a great deal. I thought you should know.', 'If you wondered where {x} is looking: at {y}. For now.'] };
const DROP = ['As you wish. I prefer a treaty ended at the front door to one broken at the back.', 'Noted. I had begun to wonder.', 'Then after this season we are both free. I hope you have thought about what that means.'];

/* ---------- what gives them away ---------- */
// Never labelled on screen. A player who reads closely can tell the honest from the false more often than not (TUNE.honest, TUNE.false).
const RETURN = ['In return I ask for {y}.', 'I would want {y} with it.', 'My price is {y}.'];
const WARM = ['There was never any doubt between us.', 'Between friends this is a formality.', 'I have always thought well of you.', 'You need not give it another thought.'];
const GAIN = {
  foe: ['My armies are wanted against {foe}, and now they can go there.', 'It leaves me free to deal with {foe}.'],
  pressed: ['I have {foe} at my other door, so one quiet frontier is worth a great deal.'],
  war: ['I have wanted a partner against {foe} for some time.', 'Alone I could not touch {foe}. With you I can.'],
  place: ['{z} is what I wanted, and you have seen it.'],
  help: ['I expect the same from you when I ask for it.', 'I would rather see you there than the others.'],
  quiet: ['It saves me a garrison, and I have a use for it elsewhere.', 'I sleep badly with an open frontier, and now I have one less.']
};
// What p really gets out of signing these clauses with you
function gain(G, ctx, p, cl) {
  const me = G.me, { M } = ctx, war = cl.find(c => c.k === 'war'), place = cl.find(c => c.k === 'claim' && c.b === p), foe = M.foe[p];
  if (war) return say(G, GAIN.war, { foe: sh(war.x) });
  if (place) return say(G, GAIN.place, { z: nm(place.z) });
  if (cl.some(c => c.k === 'sup')) return say(G, GAIN.help);
  if (foe && foe !== me && M.near[p][foe] > 0) return say(G, GAIN.foe, { foe: sh(foe) });
  const press = POWERS.filter(x => x !== p && x !== me && M.near[x][p] > 1).sort((a, b) => M.near[b][p] - M.near[a][p])[0];
  return press ? say(G, GAIN.pressed, { foe: sh(press) }) : say(G, GAIN.quiet);
}
// The words of a yes
function yes(G, ctx, p, cl, lie) {
  const said = rnd(G) < (lie ? TUNE.false : TUNE.honest) ? gain(G, ctx, p, cl) : say(G, WARM);
  return `${say(G, YES[G.temper[p]])} ${said}`;
}
// What is kept on a signature, to be shown again if it breaks: whole sentences, 160 characters at most
function quote(x) {
  const parts = String(x || '').match(/[^.!?]+[.!?]+/g) || [];
  let out = '';
  for (const s of parts) { if ((out + s).trim().length > 160) break; out += s; }
  return out.trim() || String(x || '').slice(0, 157) + '…';
}

// On Gentle nobody signs falsely with you in the first year
const honestYear = G => G.level === 'easy' && G.year === 1901;

/* ---------- the morning post: what each of them writes to you ---------- */
function letter(G, p, cl) { // an offer in the words of p; anything asked in return comes last
  const [c, ...more] = cl, foe = c.x ? sh(c.x) : '';
  // The first two reasons for a war are only true of a country that has grown
  const grown = c.k === 'war' && E.count(G.own, c.x) > P[c.x].home.length, lines = c.k === 'war' && !grown ? OFFER.war.slice(2) : OFFER[c.k] || OFFER.pact;
  const what = phrase(c, p), x = say(G, lines, { x: what, X: what[0].toUpperCase() + what.slice(1), foe });
  return more.length ? `${x} ${say(G, RETURN, { y: list(more.map(c => phrase(c, p))) })}` : x;
}
const post = (G, p, who, text, extra) => {
  const m = { who, t: turnNo(G), x: text, ...extra };
  G.chat[p].push(m);
  if (G.chat[p].length > 40) G.chat[p].shift();
  return m;
};
// The reply to a broken signature says which one it was
function aboutBreach(G, e, text, mine) {
  const d = G.deals.find(d => d.id === e.d);
  if (!d) return text;
  const when = `${d.since % 2 ? 'autumn' : 'spring'} ${1901 + (d.since >> 1)}`;
  if (d.k === 'sup') return mine ? `You waited for my units at ${nm(d.d || d.s)}. I had other work for them.` : `I waited for your units at ${nm(d.d || d.s)}. They did not come, and I will not wait for them again.`;
  if (d.k === 'dmz' || d.k === 'claim') return mine ? `You had my promise about ${nm(d.z)}, from ${when}. ${text}` : `I had your promise about ${nm(d.z)}, from ${when}. ${text}`;
  return `${mine ? 'So ends' : 'You have ended'} our treaty of ${when}${d.k === 'war' ? ` against ${sh(d.x)}` : ''}. ${text}`;
}
// What p has to say about last season, and how pressing it is
function reply(G, ctx, p) {
  const me = G.me, nw = G.news, t = G.turn, say_ = (a, v) => say(G, a, v), n = ctx.M.cnt[me];
  const has = (k, by, to) => nw.find(e => e.k === k && e.by === by && e.to === to);
  const theirs = has('betray', p, me), yours = has('betray', me, p);
  if (theirs) return { text: aboutBreach(G, theirs, say_(EVENTS.iBroke[G.temper[p]]), true), pri: 9, sore: true };
  if (yours) return { text: aboutBreach(G, yours, say_(EVENTS.youBroke), false), pri: 9, sore: true };
  if (has('renounce', p, me)) return { text: 'I am ending our treaty. It binds us both until this season’s orders are opened, and then no longer. I say so now, so that nobody can say I did not.', pri: 9 };
  const took = nw.find(e => e.k === 'take' && e.to === me && e.from === p);
  if (took) return { text: say_(EVENTS.took, { z: nm(took.sc) }), pri: 7 };
  let hit = null, mine = null; // where we attacked them, where they attacked us
  if (t) t.units.forEach((u, i) => {
    const o = t.orders[i];
    if (o.k !== 'M') return;
    const z = base(o.d), w = t.units.find(x => base(x.l) === z), own = SC.includes(z) ? G.own[z] : null;
    if (u.p === me && ((w && w.p === p) || own === p)) hit = z;
    if (u.p === p && ((w && w.p === me) || own === me)) mine = z;
  });
  if (hit) return { text: say_(EVENTS.hitMe, { z: nm(hit) }), pri: 6 };
  const help = has('help', me, p);
  if (help) return { text: say_(EVENTS.helped, { s: nm(help.s) }), pri: 5 };
  if (mine) return { text: say_(EVENTS.iHit, { z: nm(mine) }), pri: 5 };
  if (n >= 9 && G.season === 'S' && rnd(G) < .3) return { text: say_(EVENTS.leader, { n }), pri: 2 };
  if (n <= 2 && G.season === 'S' && rnd(G) < .4) return { text: say_(EVENTS.weak), pri: 2 };
  return { text: '', pri: 0 };
}
// What p offers you, honestly or not
function offerOf(G, ctx, p) {
  const me = G.me, now = turnNo(G);
  for (const wish of Dip.wishes(G, ctx, p, me)) {
    const no = (G.nos || {})[p + Dip.key(wish[0])], help = wish[0].k === 'sup';
    if (no !== undefined && now - no < 4) continue; // you said no to this not long ago
    const { v } = Dip.consider(G, ctx, p, me, wish);
    if (v < 0 && (help || honestYear(G) || !Dip.bluff(G, ctx, p, me, v))) continue;
    const lie = v < 0 || (!honestYear(G) && Dip.reserve(G, ctx, p, me));
    let cl = wish;
    if (Dip.isTreaty(wish[0]) && rnd(G) < (lie ? TUNE.false : TUNE.honest)) {
      const ask = askFor(G, ctx, p, wish);
      if (ask) cl = wish.concat(ask);
    }
    const near = Math.min(2, ctx.M.near[p][me] + ctx.M.near[me][p]);
    return { cl, liar: lie ? p : '', pri: 3 + (help ? 1 : 0) + near + (v < 0 ? 1 : 0) };
  }
  return null;
}
// Something real p would like on top of a treaty: a place left empty, a centre left to p, or help this season
function askFor(G, ctx, p, cl) {
  const all = Dip.extras(G, ctx, p, G.me, cl).filter(o => !Dip.isTreaty(o.c) && !(o.c.k === 'claim' && G.own[o.c.z] === p));
  const kinds = [...new Set(all.map(o => o.c.k))];
  if (!kinds.length) return null;
  const k = pick(G, kinds);
  return all.filter(o => o.c.k === k).sort((a, b) => b.x - a.x)[0].c;
}
// Gossip, when there is nothing else to write
function gossip(G, ctx, p) {
  const me = G.me, { M } = ctx, others = POWERS.filter(x => x !== p && x !== me && E.alive(G, x)), warn = x => ({ text: say(G, TIP.true, { x: sh(x), adj: P[x].adj }), pri: 4 });
  const danger = others.find(x => M.foe[x] === me && M.near[x][me] > 0);
  if (M.aff[p][me] > .05 && danger) return warn(danger);
  if (M.foe[p] === me && rnd(G) < TEMPER[G.temper[p]].lie) { // points at somebody else
    const x = pick(G, others.filter(x => M.near[x][me] > 0));
    return x ? warn(x) : null;
  }
  const x = pick(G, others), y = x && M.foe[x];
  return rnd(G) < .4 && y && y !== me && y !== p ? { text: say(G, TIP.other, { x: sh(x), y: sh(y) }), pri: 1 } : null;
}
function letters(G, ctx) {
  const me = G.me, got = [];
  if (!me) return;
  for (const p of POWERS) {
    if (p === me || !E.alive(G, p)) continue;
    let { text, pri, sore } = reply(G, ctx, p);
    if (turnNo(G) === 0) text = say(G, HELLO[G.temper[p]]);
    const offer = sore ? null : offerOf(G, ctx, p);
    if (offer) pri += offer.pri;
    else if (!text && rnd(G) < .5) ({ text, pri } = gossip(G, ctx, p) || { text, pri });
    if (offer || text) got.push({ p, text, offer, pri: pri + rnd(G) });
  }
  got.sort((a, b) => b.pri - a.pri); // the most pressing first
  let n = 0, treaties = 0;
  for (const { p, text, offer, pri } of got) {
    const big = offer && Dip.isTreaty(offer.cl[0]), go = offer && n < TUNE.offers && !(big && treaties >= TUNE.treaties);
    const words = go ? letter(G, p, offer.cl) : '', x = [text, words].filter(Boolean).join(' ');
    if (go) { n++; if (big) treaties++; }
    if (x) post(G, p, p, x, { nu: 1, pri: Math.round(pri * 10) / 10, ...(go ? { offer: { cl: offer.cl, liar: offer.liar, st: 'open', q: quote(words) } } : {}) });
  }
}
// The leaders who wrote this season, in the order their letters should be read
function queue(G) {
  const now = turnNo(G), top = p => Math.max(-1, ...G.chat[p].filter(m => m.t === now && m.who === p && m.pri !== undefined).map(m => m.pri));
  return POWERS.filter(p => p !== G.me && E.alive(G, p) && top(p) >= 0).sort((a, b) => top(b) - top(a));
}

/* ---------- what they say they are after ---------- */
// The centre p means to go for this season, as far as p knows now. Never one p has already.
function target(G, ctx, p) {
  const foe = ctx.M.foe[p], plan = (ctx.top && ctx.top[p]) || [];
  const goes = plan.filter(o => o.k === 'M' && N[base(o.d)].sc && G.own[base(o.d)] !== p).map(o => base(o.d));
  const near = (z, m) => Dip.near2(G, p, z) <= m;
  return goes.find(z => G.own[z] === foe) || goes[0] || SC.find(z => foe && G.own[z] === foe && near(z, 2)) || SC.find(z => G.own[z] !== p && near(z, 2)) || null;
}
function aims(G, ctx) {
  const me = G.me;
  G.aim = {};
  if (!me) return;
  for (const p of POWERS) {
    if (p === me || !E.alive(G, p)) continue;
    let z = target(G, ctx, p);
    if (!z) continue;
    if (D.homeOf[z] === p) { G.aim[p] = `Wants ${nm(z)} back.`; continue; } // everybody can see that
    const atYou = G.own[z] === me;
    if (atYou && rnd(G) < TEMPER[G.temper[p]].lie) { // names another place, one that could be believed
      z = pick(G, SC.filter(x => G.own[x] !== p && G.own[x] !== me && Dip.near2(G, p, x) <= 2));
      G.aim[p] = z ? `Says the target is ${nm(z)}.` : 'Says there are no plans this season.';
    } else G.aim[p] = atYou ? `Makes no secret of wanting ${nm(z)}.` : `Says the target is ${nm(z)}.`;
  }
}
const aim = (G, p) => (G.aim || {})[p] || '';

/* ---------- you speak, they answer ---------- */
const asked = G => { if (!G.asks || G.asks.t !== turnNo(G)) G.asks = { t: turnNo(G) }; return G.asks; };
const patience = (G, p) => 4 - (asked(G)[p] || 0);
// Returns {st:'yes'|'no'|'counter'}. st 'stop' means a limit stands in the way: nothing was asked and no patience lost.
function propose(G, ctx, p, cl) {
  const me = G.me, bar = Dip.stop(G, cl);
  if (bar) { post(G, p, p, bar); return { st: 'stop', x: bar }; }
  if (patience(G, p) <= 0) return { st: 'no', x: post(G, p, p, say(G, ['We have talked enough for one season.', 'My secretary tells me I am out until the next season.'])) };
  asked(G)[p] = (G.asks[p] || 0) + 1;
  const share = cl.every(c => c.k === 'sup') ? Dip.TUNE.fakeHelp : 1;
  const { v, why } = Dip.consider(G, ctx, p, me, cl), false_ = v < 0 && !honestYear(G) && Dip.bluff(G, ctx, p, me, v, share);
  if (v >= 0 || false_) {
    const lie = false_ || (!honestYear(G) && Dip.reserve(G, ctx, p, me, share)), x = yes(G, ctx, p, cl, lie);
    Dip.sign(G, cl, lie ? p : '', quote(x));
    Dip.shift(G, p, me, 1, 0);
    post(G, p, p, x);
    return { st: 'yes' };
  }
  const add = v > -7 && Dip.counter(G, ctx, p, me, cl, v - .1);
  if (add) {
    post(G, p, p, say(G, BUT, { x: list(add.map(c => phrase(c, p))) }), { offer: { cl: cl.concat(add), liar: '', st: 'open' } });
    return { st: 'counter' };
  }
  post(G, p, p, say(G, NO[why] || NO.mood));
  return { st: 'no', why };
}
// Null once signed. A sentence, and nothing changed, if a limit stands in the way.
function accept(G, p, m) {
  const bar = Dip.stop(G, m.offer.cl.filter(c => !Dip.exists(G, c)));
  if (bar) return bar;
  const x = say(G, YES[G.temper[p]]);
  m.offer.st = 'yes';
  Dip.sign(G, m.offer.cl, m.offer.liar, m.offer.q || quote(x));
  Dip.shift(G, p, G.me, 2, 1);
  post(G, p, G.me, 'Agreed.');
  post(G, p, p, x);
  return null;
}
function decline(G, p, m) {
  m.offer.st = 'no';
  m.offer.cl.forEach(c => (G.nos || (G.nos = {}))[p + Dip.key(c)] = turnNo(G));
  Dip.shift(G, p, G.me, -2, 0);
  post(G, p, G.me, 'I am afraid not.');
  post(G, p, p, say(G, ['A pity.', 'Then I shall have to make other arrangements.', 'I will remember that I asked.']));
}
function drop(G, p, d) { Dip.renounce(G, d, G.me); post(G, p, G.me, `I am ending this once the season’s orders are opened: ${clause(G, d, G.me)}.`); post(G, p, p, say(G, DROP)); }

root.Talk = { TUNE, LEAD, clause, phrase, letter, letters, queue, aims, aim, quote, propose, accept, decline, drop, patience, post, say, the, nm, sh, list, NO, YES };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Talk;
})(typeof self !== 'undefined' ? self : globalThis);

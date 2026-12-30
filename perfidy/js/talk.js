// The people across the table, and everything they say.
(function (root) {
'use strict';
const D = root.D || require('./data.js'), E = root.E || require('./engine.js'), AI = root.AI || require('./ai.js'), Dip = root.Dip || require('./dip.js');
const { N, P, POWERS, SC } = D, { base } = E, { rnd, pick, turnNo, live, hasPact, other, TEMPER } = AI;
const LEAD = {
  A: { name: 'Count Miklós Esterhalmy', call: 'Esterhalmy', bio: 'Forty years in the ballrooms of Vienna. Has outlived three emperors’ worth of ministers.' },
  E: { name: 'Viscount Ashcombe', call: 'Ashcombe', bio: 'Has never raised his voice and never forgotten a debt.' },
  F: { name: 'Hélène Marchand', call: 'Marchand', bio: 'Talked her way from a provincial newspaper to the Quai d’Orsay.' },
  G: { name: 'Baron von Stahlberg', call: 'Stahlberg', bio: 'A railway man at heart. Believes every problem is a timetable.' },
  I: { name: 'Contessa Bellandi', call: 'Bellandi', bio: 'Holds the best salon in Rome and hears everything said in it.' },
  R: { name: 'Prince Volkonin', call: 'Volkonin', bio: 'Slow to answer, slow to forgive, and never short of men.' },
  T: { name: 'Selim Reşid Pasha', call: 'Reşid Pasha', bio: 'Has been told the Empire is dying by six governments he has since buried.' }
};
const nm = l => N[base(l)].name, sh = p => P[p].short, list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const the = l => /Sea|Channel|Gulf|Bight|Atlantic|Mediterranean|Skagerrak|Ruhr/.test(nm(l)) ? 'the ' + nm(l) : nm(l);
const say = (G, a, v = {}) => { const s = pick(G, a); return s.replace(/\{(\w+)\}/g, (_, k) => v[k] === undefined ? '' : v[k]); };

/* ---------- clauses in words, from the reader's side ---------- */
function clause(G, c, me) {
  const who = p => p === me ? 'You' : sh(p), s = (p, a, b) => p === me ? a : b; const o = c.a === me ? c.b : c.a;
  if (c.k === 'pact') return me === c.a || me === c.b ? `Non-aggression pact with ${sh(o)}` : `Non-aggression pact between ${sh(c.a)} and ${sh(c.b)}`;
  if (c.k === 'war') return me === c.a || me === c.b ? `Joint war with ${sh(o)} against ${sh(c.x)}` : `${sh(c.a)} and ${sh(c.b)} against ${sh(c.x)}`;
  if (c.k === 'dmz') return `Neither side enters ${nm(c.z)}` + (me === c.a || me === c.b ? '' : ` (${sh(c.a)} and ${sh(c.b)})`);
  if (c.k === 'claim') return `${who(c.a)} ${s(c.a, 'leave', 'leaves')} ${nm(c.z)} to ${c.b === me ? 'you' : sh(c.b)}`;
  if (c.k === 'sup') { const at = G.units.find(u => base(u.l) === c.u) || { t: 'A' }; return `${who(c.a)} ${s(c.a, 'support', 'supports')} ${nm(c.s)} ${c.d ? '→ ' + nm(c.d) : 'to hold'} this season, from ${nm(c.u)}`; } return '';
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
  foe: ['I think we both know where our interests are heading, and it is not towards each other.', 'You ask for my hand while standing on my foot. No.', 'My plans and your proposal do not fit in the same room.'],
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
  pact: ['We share a frontier and, I hope, some sense. I propose {x}.', 'My generals are bored, which is dangerous for both of us. Shall we say {x}?', 'Let us each have one less thing to worry about: {x}.'],
  war: ['{foe} is growing fat at our expense. I propose {x}.', 'You have seen what {foe} is doing. I would rather act than complain: {x}.', 'Neither of us can deal with {foe} alone. Together it is arithmetic. I propose {x}.'],
  dmz: ['There is one place where we shall collide by accident if we are careless. I suggest {x}.', 'A small thing that would let me move my guards elsewhere: {x}.'],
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
const TIP = { true: ['A word between us: {x} means to move on you. I would not leave the {adj} border empty.', 'I had dinner with the {adj} ambassador. He asked a great many questions about your garrisons.'], other: ['{x} and {y} have been writing to each other a great deal. I thought you should know.', 'If you wondered where {x} is looking: at {y}. For now.'] };
const PLANS = { tell: ['Since you ask: I mean to go for {z}.', 'I am looking at {z}. I tell you so that nobody is startled.'], foe: ['My quarrel is with {foe}. That should tell you the rest.', 'All my trouble this year comes from {foe}, and I mean to return it.'], lie: ['You? Nothing could be further from my mind. I am quite taken up with {foe}.', 'Manoeuvres. Purely routine. Do not lose sleep.'], cold: ['I do not discuss my orders with people I expect to meet in them.', 'You will read about it in the newspapers.'] };
const DROP = ['As you wish. I prefer a treaty ended at the front door to one broken at the back.', 'Noted. I had begun to wonder.', 'Then we are both free again. I hope you have thought about what that means.'];

function letter(G, p, cl) { const c = cl[0], k = c.k; return say(G, OFFER[k] || OFFER.pact, { x: list(cl.map(c => phrase(c, p))), foe: c.x ? sh(c.x) : '' }); }
const post = (G, p, who, text, extra) => { const m = { who, t: turnNo(G), x: text, ...extra }; G.chat[p].push(m); if (G.chat[p].length > 40) G.chat[p].shift(); return m; };

/* ---------- the morning post: what each of them writes to you ---------- */
function letters(G, ctx) {
  const me = G.me, tn = turnNo(G), nw = G.news, got = []; if (!me) return; const S = p => TEMPER[G.temper[p]];
  for (const p of POWERS) {
    if (p === me || !E.alive(G, p)) continue; const r = G.rel[p][me]; let text = '', pri = 0;
    if (tn === 0) { text = say(G, HELLO[G.temper[p]]); }
    const b1 = nw.find(e => e.k === 'betray' && e.by === me && e.to === p), b2 = nw.find(e => e.k === 'betray' && e.by === p && e.to === me), h = nw.find(e => e.k === 'help' && e.by === me && e.to === p), t = G.turn; let hit = null, my = null;
    if (t) t.units.forEach((u, i) => { const o = t.orders[i]; if (o.k !== 'M') return; const z = base(o.d), w = t.units.find(x => base(x.l) === z), own = SC.includes(z) ? G.own[z] : null; if (u.p === me && ((w && w.p === p) || own === p)) hit = z; if (u.p === p && ((w && w.p === me) || own === me)) my = z; });
    const took = nw.find(e => e.k === 'take' && e.to === me && e.from === p), ren = nw.find(e => e.k === 'renounce' && e.by === p && e.to === me);
    if (b2) { text = say(G, EVENTS.iBroke[G.temper[p]]); pri = 9; } else if (b1) { text = say(G, EVENTS.youBroke); pri = 9; } else if (ren) { text = 'I am ending our treaty. I am telling you before the orders are opened, so that nobody can say I did not.'; pri = 9; } else if (took) { text = say(G, EVENTS.took, { z: nm(took.sc) }); pri = 7; } else if (hit) { text = say(G, EVENTS.hitMe, { z: nm(hit) }); pri = 6; } else if (h) { text = say(G, EVENTS.helped, { s: nm(h.s) }); pri = 5; } else if (my) { text = say(G, EVENTS.iHit, { z: nm(my) }); pri = 5; }
    else if (ctx.M.cnt[me] >= 9 && G.season === 'S' && rnd(G) < .3) { text = say(G, EVENTS.leader, { n: ctx.M.cnt[me] }); pri = 2; } else if (ctx.M.cnt[me] <= 2 && G.season === 'S' && rnd(G) < .4) { text = say(G, EVENTS.weak); pri = 2; }
    let offer = null, liar = ''; if (!b2 && !b1) for (const cl of Dip.wishes(G, ctx, p, me)) { const no = (G.nos || {})[p + Dip.key(cl[0])]; if (no !== undefined && tn - no < 4) continue; const v = Dip.consider(G, ctx, p, me, cl).v; if (v >= 0 || (cl[0].k !== 'sup' && Dip.bluff(G, ctx, p, me, v))) { offer = cl; liar = v < 0 || Dip.reserve(G, ctx, p, me) ? p : ''; pri += 3 + (cl[0].k === 'sup' ? 1 : 0) + Math.min(2, ctx.M.near[p][me] + ctx.M.near[me][p]) + (v < 0 ? 1 : 0); break; } }
    if (!offer && !text && rnd(G) < .5) { const foes = POWERS.filter(x => x !== p && x !== me && E.alive(G, x)), th = foes.find(x => ctx.M.foe[x] === me && ctx.M.near[x][me] > 0); if (ctx.M.aff[p][me] > .05 && th) { text = say(G, TIP.true, { x: sh(th), adj: P[th].adj }); pri = 4; } else if (ctx.M.foe[p] === me && rnd(G) < S(p).lie) { const x = pick(G, foes.filter(x => ctx.M.near[x][me] > 0)) || null; if (x) { text = say(G, TIP.true, { x: sh(x), adj: P[x].adj }); pri = 4; } } else if (rnd(G) < .4) { const x = pick(G, foes), y = ctx.M.foe[x]; if (x && y && y !== me && y !== p) { text = say(G, TIP.other, { x: sh(x), y: sh(y) }); pri = 1; } } }
    if (offer || text) got.push({ p, text, offer, liar, pri: pri + rnd(G) });
  }
  got.sort((a, b) => b.pri - a.pri); let n = 0; const cap = tn === 0 ? 4 : 3;
  got.forEach(g => { if (g.offer && n++ >= cap) g.offer = null; const x = [g.text, g.offer ? letter(G, g.p, g.offer) : ''].filter(Boolean).join(' '); if (x) post(G, g.p, g.p, x, { nu: 1, ...(g.offer ? { offer: { cl: g.offer, liar: g.liar, st: 'open' } } : {}) }); });
}

/* ---------- you speak, they answer ---------- */
const patience = (G, p) => { const a = G.asks || (G.asks = {}); if (a.t !== turnNo(G)) { G.asks = { t: turnNo(G) }; } return 4 - (G.asks[p] || 0); };
function propose(G, ctx, p, cl, pub) {
  G.asks = G.asks && G.asks.t === turnNo(G) ? G.asks : { t: turnNo(G) }; const me = G.me; if (patience(G, p) <= 0) { return { st: 'no', x: post(G, p, p, say(G, ['We have talked enough for one season.', 'My secretary tells me I am out until the next season.'])) }; } G.asks[p] = (G.asks[p] || 0) + 1;
  const r = Dip.consider(G, ctx, p, me, cl); const yes = r.v >= 0, lie = !yes && Dip.bluff(G, ctx, p, me, r.v);
  if (yes || lie) { Dip.sign(G, cl, lie || Dip.reserve(G, ctx, p, me) ? p : '', pub); Dip.shift(G, p, me, 1, 0); post(G, p, p, say(G, YES[G.temper[p]])); if (pub) G.news.push({ k: 'treaty', d: G.nid, me: 1 }); return { st: 'yes' }; }
  if (r.v > -7) { const add = Dip.counter(G, ctx, p, me, cl, r.v - .1); if (add) { post(G, p, p, say(G, BUT, { x: list(add.map(c => phrase(c, p))) }), { offer: { cl: cl.concat(add), liar: '', st: 'open', pub } }); return { st: 'counter' }; } }
  post(G, p, p, say(G, NO[r.why] || NO.mood)); return { st: 'no', why: r.why };
}
function accept(G, p, m) { m.offer.st = 'yes'; Dip.sign(G, m.offer.cl, m.offer.liar, m.offer.pub); Dip.shift(G, p, G.me, 2, 1); post(G, p, G.me, 'Agreed.'); post(G, p, p, say(G, YES[G.temper[p]])); }
function decline(G, p, m) { m.offer.st = 'no'; m.offer.cl.forEach(c => (G.nos || (G.nos = {}))[p + Dip.key(c)] = turnNo(G)); Dip.shift(G, p, G.me, -2, 0); post(G, p, G.me, 'I am afraid not.'); post(G, p, p, say(G, ['A pity.', 'Then I shall have to make other arrangements.', 'I will remember that I asked.'])); }
function askPlans(G, ctx, p) {
  G.asks = G.asks && G.asks.t === turnNo(G) ? G.asks : { t: turnNo(G) }; G.asks['q' + p] = 1; const me = G.me, T = TEMPER[G.temper[p]], foe = ctx.M.foe[p], a = ctx.M.aff[p][me]; post(G, p, me, 'What are your intentions this season?'); let x;
  if (foe === me) x = rnd(G) < T.lie + .15 ? say(G, PLANS.lie, { foe: sh(pick(G, POWERS.filter(y => y !== p && y !== me && E.alive(G, y)))) }) : say(G, PLANS.cold); else if (a < -.15) x = say(G, PLANS.cold);
  else { const t = ctx.top[p], mv = ctx.by[p].map((u, i) => t[i]).filter(o => o.k === 'M').sort((m, n) => (SC.includes(base(n.d)) ? 1 : 0) - (SC.includes(base(m.d)) ? 1 : 0))[0]; x = mv && rnd(G) < .6 ? say(G, PLANS.tell, { z: nm(mv.d) }) : foe ? say(G, PLANS.foe, { foe: sh(foe) }) : say(G, PLANS.cold); } post(G, p, p, x);
}
function offerHelp(G, ctx, p) { // "can I support one of your moves?" They choose which.
  const me = G.me; post(G, p, me, 'Is there a move of yours that I could support this season?'); let c = null; ctx.by[p].forEach((u, i) => { const o = ctx.top[p][i]; if (c || o.k !== 'M' || o.via) return; const d = base(o.d), w = ctx.at[d]; if ((w && w.p === me) || G.own[d] === me) return; if ((ctx.reach[d] || 0) - (ctx.reachBy[p][d] || 0) - (ctx.reachBy[me][d] || 0) + (w ? 1 : 0) <= 0) return; const s = Dip.supports(G, ctx, me, p, o, u).filter(c => !Dip.exists(G, c))[0]; if (s) c = s; });
  if (!c || ctx.M.foe[p] === me && rnd(G) < .7) { post(G, p, p, say(G, ['Kind of you, but no. Not this season.', 'I have what I need, thank you.'])); return false; } post(G, p, p, `There is. I would welcome ${phrase(c, p)}.`, { offer: { cl: [c], liar: '', st: 'open' } }); return true;
}
function drop(G, p, d) { Dip.renounce(G, d, G.me); post(G, p, G.me, `I am ending our agreement: ${clause(G, d, G.me)}.`); post(G, p, p, say(G, DROP)); }

/* ---------- the newspaper ---------- */
function headlines(G) { // [importance, headline, detail]
  const out = [], D2 = id => G.deals.find(d => d.id === id), nw = G.news, me = G.me; const cap = {}, U = u => (u.t === 'A' ? 'army' : 'fleet');
  for (const e of nw) {
    if (e.k === 'betray') { const d = D2(e.d); if (!d) continue; const z = e.o && e.o.d ? nm(e.o.d) : ''; const known = d.pub || e.to === me || e.by === me || rnd(G) < .65; if (!known) continue; out.push(d.k === 'sup' ? [6, `${P[e.by].adj} support never came`, `${sh(e.to)} was promised help from ${nm(d.u)} and waited for it in vain.`] : [10, say(G, ['{a} tears up treaty with {b}', '{a} turns on {b}', 'Perfidy! {a} betrays {b}'], { a: sh(e.by), b: sh(e.to) }), `${clause(G, d, null)}: broken${z ? ` by the orders for ${z}` : ''}.`]); }
    else if (e.k === 'take') (cap[e.to] = cap[e.to] || []).push(e); else if (e.k === 'fall') out.push([12, `${P[e.p].name} is no more`, `Its last supply centre has fallen. The embassy in ${P[e.p].city} is closed.`]);
    else if (e.k === 'rout') out.push([5, say(G, ['{a} {u} driven from {z}', '{b} takes {z} by force'], { a: P[e.p].adj, u: U(e), z: nm(e.l), b: sh(e.by) }), `${sh(e.by)} dislodged the ${P[e.p].adj} ${U(e)} there.`]);
    else if (e.k === 'lost') out.push([7, `${P[e.p].adj} ${U(e)} destroyed at ${nm(e.l)}`, 'It had nowhere left to go.']);
    else if (e.k === 'help' && e.by !== me && e.to !== me) out.push([3, `${sh(e.by)} seen aiding ${sh(e.to)}`, `${P[e.by].adj} units backed ${nm(e.s)}${e.d ? ' into ' + nm(e.d) : ''}.`]);
    else if (e.k === 'treaty') { const d = D2(e.d); if (d) out.push([d.a === me || d.b === me ? 8 : 6, say(G, ['{a} and {b} sign in public', 'Treaty between {a} and {b}'], { a: sh(d.a), b: sh(d.b) }), clause(G, d, null) + '.']); }
    else if (e.k === 'renounce') { const d = D2(e.d); out.push([7, `${sh(e.by)} renounces treaty with ${sh(e.to)}`, 'The ambassadors were informed in advance, which is almost unheard of.']); }
    else if (e.k === 'secret') { const d = D2(e.d); if (d && d.a !== me && d.b !== me && rnd(G) < .22) { let a = sh(d.a), b = sh(d.b); if (rnd(G) < .25) b = sh(pick(G, POWERS.filter(x => x !== d.a && x !== me && E.alive(G, x)))); out.push([2, `Whispers of a deal: ${a} and ${b}`, 'Our correspondent cannot confirm it. Nobody will deny it either.']); } }
    else if (e.k === 'story') out.push([6, e.x, e.y]);
  }
  for (const p in cap) { const z = cap[p].map(e => nm(e.sc)); out.push([4 + z.length + (cap[p].some(e => e.from) ? 3 : 0), say(G, ['{a} takes {z}', '{z} in {j} hands', '{a} now holds {z}'], { a: sh(p), z: list(z), j: P[p].adj }), cap[p].filter(e => e.from).length ? `Lost by ${list([...new Set(cap[p].filter(e => e.from).map(e => sh(e.from)))])}.` : 'The locals were not consulted.']); }
  const seen = new Set(); return out.sort((a, b) => b[0] - a[0]).filter(x => !seen.has(x[1]) && seen.add(x[1])).slice(0, 9);
}
root.Talk = { LEAD, clause, phrase, letters, propose, accept, decline, askPlans, offerHelp, drop, headlines, patience, post, say, nm, sh, list, NO, YES };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Talk;
})(typeof self !== 'undefined' ? self : globalThis);

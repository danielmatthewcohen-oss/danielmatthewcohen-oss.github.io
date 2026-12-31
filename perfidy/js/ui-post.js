// The post: every letter of the season on one page, then whoever did not write, and bargaining with one leader.
//   U.who      the leader you are bargaining with, or null      U.cl    the clauses of the proposal being put together
//   U.at       the letter you are looking at: the map lights up the places it is about
//   U.later    the two at home may wait until the post is read   U.ask   the kind of clause being added
//   U.refused  the last proposal somebody said no to: { p, cl }, for the Banker's favour
(function () {
'use strict';
/* ---------- who wrote ---------- */
const isOpen = m => m.offer && m.offer.st === 'open' && m.t === turnNo(G) && stage() === 'orders'; // an offer you can still answer
const wrote = () => stage() === 'orders' && ctx && !U.busy ? Talk.queue(G) : []; // the most pressing first; the order stays the same all season
const waitingLetters = () => wrote().filter(unread);
const showsAsks = () => waiting() && !U.later;
const reading = () => U.tab === 'letters' && !U.who && !showsAsks() && wrote().length > 0; // the letters are on the page
const offerOf = p => { const i = G.chat[p].findIndex(isOpen); return i < 0 ? null : { i, cl: G.chat[p][i].offer.cl }; };
// The letter you are looking at. Until you point at one, the first with an offer in it
const lookingAt = () => reading() ? wrote().includes(U.at) ? U.at : wrote().find(offerOf) || null : null;

function lettersTab() {
  if (U.who && E.alive(G, U.who)) return talkView(U.who);
  return showsAsks() ? asksCard() : postPage();
}

/* ---------- what an offer means ---------- */
// Always the same lines in the same order. What speaks against it comes first.
//   'mine'  under your own proposal, which lists its clauses already: only what comes with them
function termsBox(cl, p, where) {
  const t = Dip.terms(G, cl, p), row = (name, lines, cls = '') => lines.length ? `<dt class="${cls}">${name}</dt><dd class="${cls}">${lines.map(x => `<p>${esc(x)}</p>`).join('')}</dd>` : '';
  return `<dl class="terms">${row('Not today', t.stop ? [t.stop] : [], 'bad') + row('But', t.clash, 'bad')}${where === 'mine' ? '' : row('Offers', t.offers)}${row('Until', [t.until + '.'])}${where === 'mine' ? '' : row(t.offers.length ? 'Asks in return' : 'Asks', t.price)}</dl>`;
}
// The same in few words, for a page with six letters on it, and the buttons that answer it
function offerBox(m, i, p, bargain) {
  const t = Dip.terms(G, m.offer.cl, p), v = `${p} ${i}`, until = t.until.replace(/^The end/, 'Until the end') + '.';
  const line = (name, x, cls = '') => x ? `<p class="${cls}"><b>${name}:</b> ${esc(x)}</p>` : '';
  return `<div class="deal">${line('Offers', t.offers.length && [...t.offers, until].join(' '))}${line('Asks', t.price.length && (t.offers.length ? t.price : [...t.price, until]).join(' '))}${t.clash.map(x => line('But', x, 'bad')).join('')}${line('Not today', t.stop, 'bad')}</div>
    <div class="row">${btn('yes', 'Sign', v, 'main', t.stop ? 'disabled' : '')}${btn('no', 'Refuse', v)}${bargain ? btn('who', 'Bargain', p) : ''}</div>`;
}

/* ---------- one letter ---------- */
const treatiesOf = p => { const t = Dip.treaties(G, p); return `Treaties ${t.n} of ${t.max}.`; };
const aimOf = p => Talk.aim(G, p);
const centres = p => { const n = E.count(G.own, p); return `${P[p].short}, ${n} centre${n === 1 ? '' : 's'}`; };
// What this leader wrote, every offer of theirs this season with what became of it, and the last thing they said
function letterCard(p) {
  const all = G.chat[p], theirs = all.map((m, i) => ({ m, i })).filter(x => x.m.t === turnNo(G) && x.m.who === p), last = theirs[theirs.length - 1], open = theirs.filter(x => isOpen(x.m)).pop();
  const parts = theirs.filter(x => x.m.pri !== undefined || x === last || x.m.offer).map(({ m, i }) => {
    const asked = i && all[i - 1].t === m.t && all[i - 1].who === me() && all[i - 1].offer; // this answers a proposal of yours
    return `${asked ? `<p class="dim">You proposed: ${clauses(asked.cl)}</p>` : ''}<p class="hand">${esc(m.x)}</p>${m.offer ? isOpen(m) ? offerBox(m, i, p, open.m === m) : outcome(m.offer) : ''}`;
  });
  return `<article class="letter${lookingAt() === p ? ' at' : ''}" data-p="${p}" style="--c:${P[p].col};--w:${P[p].wash}">
    <header><span class="pic">${Faces.face(p, warmth(p) / 45)}</span>
      <div><h3>${esc(Talk.LEAD[p].name)}${hasPact(G, p, me()) ? ' <em class="up">Treaty</em>' : ''}</h3><p>${esc(centres(p))}. ${treatiesOf(p)} ${esc(aimOf(p))}</p>${barredLine(p)}</div></header>
    ${parts.join('')}
    ${open ? '' : `<div class="row">${btn('who', 'Write back', p)}</div>`}</article>`;
}
const clauses = cl => cl.map(c => esc(Talk.clause(G, c, me())) + '.').join(' ');
const outcome = o => o.st === 'yes' ? `<p class="signed"><b>You both signed.</b> ${clauses(o.cl)}</p>` : o.st === 'no' ? '<p class="dim">You refused.</p>' : '';
const barredLine = p => { const b = Dip.barred(G, p); return b ? `<p class="bad">${esc(b.x)}</p>` : ''; };
// More treaties on offer than you can hold: say so before the first is signed
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six'], Num = n => NUM[n].charAt(0).toUpperCase() + NUM[n].slice(1);
function roomLine() {
  const offers = foes().filter(p => G.chat[p].some(m => isOpen(m) && m.offer.cl.some(Dip.isTreaty))).length;
  const t = Dip.treaties(G, me()), free = t.max - t.n;
  return offers > free && free > 0 ? `<p><b>${Num(offers)} countries offer a treaty. You have room for ${NUM[free]}.</b></p>` : '';
}

const markRead = p => G.chat[p].forEach(m => delete m.nu);
// Something new was written to or by a leader. If you are looking at it, it is read.
function written(p) { if (U.who === p) markRead(p); save(); draw(); bottom(); }
// Places the letter you are looking at is about, for the map
function letterPlaces() {
  if (watching()) return [];
  if (U.pick) return U.pick.z;
  const p = U.tab === 'letters' && stage() === 'orders' ? U.who || lookingAt() : null, offer = p && offerOf(p);
  return offer ? Dip.terms(G, offer.cl, p).zs : [];
}

// Looking at another letter: the page stays as it is, the map follows
function lookAt(p) {
  if (!p || !reading() || lookingAt() === p) return;
  U.at = p;
  document.querySelectorAll('.letter').forEach(x => x.classList.toggle('at', x.dataset.p === p));
  lit();
}
// The letters are on the page, so they have been read
function seen() {
  const list = reading() ? waitingLetters() : [];
  if (list.length) { list.forEach(markRead); save(); }
}

/* ---------- the page ---------- */
function postPage() {
  const from = reading() ? wrote() : [], rest = POWERS.filter(p => p !== me() && !from.includes(p)), last = Talk.lastWord(G);
  const open = foes().filter(p => G.chat[p].some(isOpen)).length;
  return `<h2>The post</h2>${last ? `<p><b>${esc(last)}</b></p>` : ''}
    <p class="dim">${from.length ? `${Num(from.length)} leader${from.length > 1 ? 's' : ''} wrote. ` : ''}${open ? `Offers lapse when you seal your orders.` : 'Write to anybody to propose something.'}</p>
    ${roomLine()}${from.length ? `<div class="letters">${from.map(letterCard).join('')}</div>` : ''}
    ${from.length && rest.length ? '<h3>No letter from</h3>' : ''}<div class="list">${rest.map(leaderRow).join('')}</div>${congressRow()}`;
}
// Somebody who did not write, or anybody once the orders are sealed: who, how strong, what stands between you, and the last letter
function leaderRow(p) {
  const L = Talk.LEAD[p];
  if (!E.alive(G, p)) return `<div class="lead gone"><span class="pic">${Faces.face(p, -1)}</span><span><b>${esc(L.call)}</b><small>${P[p].name}. In exile since ${(G.gone || {})[p] || G.year}.</small></span></div>`;
  const last = G.chat[p][G.chat[p].length - 1], bar = Dip.barred(G, p), tags = [];
  if (hasPact(G, p, me())) tags.push('<em class="up">Treaty</em>');
  if (G.chat[p].some(isOpen)) tags.push('<em class="hot">Offer</em>'); else if (unread(p)) tags.push('<em class="hot">New</em>');
  if (bar) tags.push('<em>No treaties</em>');
  return `<button type="button" class="lead" data-act="who" data-v="${p}" style="--c:${P[p].col}"><span class="pic">${Faces.face(p, warmth(p) / 45)}</span>
    <span><b>${esc(L.call)}</b> <i>${esc(centres(p))}</i> ${tags.join(' ')}<small>${esc(bar ? bar.x : aimOf(p) || (last ? last.x : 'No letters yet.'))}</small></span></button>`;
}
// From 1904, once a year: the war stops if more than half of the others agree
function congressRow() {
  if (G.year < 1904 || stage() !== 'orders' || U.busy) return '';
  return `<h3>Peace</h3><p>${G.cong === G.year ? 'This year’s congress has already failed.' : 'Invite every surviving country to end the war as it stands. More than half of them must agree.'}</p>${G.cong === G.year ? '' : btn('congress', 'Call a peace congress')}`;
}

/* ---------- bargaining with one leader ---------- */
function talkView(p) {
  const L = Talk.LEAD[p], w = warmth(p), deals = signed(p), can = stage() === 'orders' && !U.busy && ctx, r = G.rep[p], now = turnNo(G);
  const said = G.chat[p].map((m, i) => ({ m, i })), today = said.filter(x => x.m.t === now), before = said.filter(x => x.m.t !== now);
  return `<div class="bio" style="--c:${P[p].col};--w:${P[p].wash}">${btn('who', '← All letters', '', 'back')}<span class="pic big">${Faces.face(p, w / 45, false)}</span>
    <div><h2>${esc(L.name)}</h2><p>${esc(centres(p))}. ${treatiesOf(p)} ${esc(aimOf(p))}</p><p class="dim">${esc(L.bio)}</p><p><b>${warmWord(w)}</b> towards you. ${r.broke + r.kept ? `Broke ${r.broke} of ${r.broke + r.kept} promises so far.` : 'No promises put to the test yet.'}</p>${character(p)}${barredLine(p)}</div></div>
    ${deals.length ? `<h3>Between us</h3><ul class="deals">${deals.map(d => dealRow(d, can)).join('')}</ul>` : ''}
    ${before.length ? `<details class="past"><summary>Earlier letters</summary><div class="chat">${letters(before, p)}</div></details>` : ''}
    <div class="chat" id="chat">${letters(today, p) || '<p class="dim">Nothing has passed between you this season.</p>'}${U.wait === p ? `<div class="msg"><p>${esc(L.call)} is writing…</p></div>` : ''}</div>
    ${can ? bankButton(p) + compose(p) : `<p class="dim">${stage() === 'orders' ? 'One moment…' : 'You can write again when the next season opens.'}</p>`}`;
}
// What kind of person this is: known once you have read this country's orders
const character = p => { const T = AI.TEMPER[G.temper[p]]; return G.files[p] ? `<p><b>${T.name}.</b> ${esc(T.what)}</p>` : ''; };
function dealRow(d, can) {
  const lasts = d.k === 'sup' ? '' : d.notice ? 'Ends when this season’s orders are opened.' : `Until the end of ${1901 + (d.until >> 1)}.`;
  return `<li><span>${esc(Talk.clause(G, d, me()))}<small>${lasts}</small></span>${can && d.k !== 'sup' && !d.notice ? btn('drop', 'End it after this season', d.id) : ''}</li>`;
}
function letters(list, p) {
  let day = -1;
  return list.map(({ m, i }) => {
    const head = m.t === day || m.t === turnNo(G) ? '' : `<h4>${m.t % 2 ? 'Autumn' : 'Spring'} ${1901 + (m.t >> 1)}</h4>`;
    day = m.t;
    return `${head}<div class="msg ${m.who === me() ? 'me' : ''}"><p>${esc(m.x)}</p>${m.offer ? offerIn(m, i, p) : ''}</div>`;
  }).join('');
}
function offerIn(m, i, p) {
  if (!isOpen(m)) return `<ul>${m.offer.cl.map(c => `<li>${esc(Talk.clause(G, c, me()))}</li>`).join('')}</ul><small>${{ yes: 'Signed', no: 'Declined' }[m.offer.st] || 'Lapsed'}</small>`;
  const stop = Dip.terms(G, m.offer.cl, p).stop, v = `${p} ${i}`;
  return `${termsBox(m.offer.cl, p)}<div class="row">${btn('yes', 'Sign', v, 'main', stop ? 'disabled' : '')}${btn('no', 'Refuse', v)}</div>`;
}
// Under a refusal, and only if it would work: the favour the Banker owes you
function bankButton(p) {
  const x = U.refused && U.refused.p === p && Home.can(G, ctx, 'bank', U.refused);
  return x ? `<div class="file"><p>The Banker owes you a favour, and the answer was close.</p>${btn('bank', esc(x.x))}</div>` : '';
}

/* ---------- putting a proposal together ---------- */
const KINDS = {
  Treaties: [['pact', 'Neither attacks the other'], ['war', 'Joint war against…']],
  Promises: [['dmz', 'Both stay out of…'], ['sup', 'Support my move…'], ['get', 'They leave me…'], ['cede', 'I leave them…']],
};
// The possible clauses of one kind
function choices(p, k) {
  const m = me();
  if (k === 'pact') return [{ k: 'pact', a: m, b: p }];
  if (k === 'war') return foes().filter(x => x !== p).map(x => ({ k: 'war', a: m, b: p, x }));
  if (k === 'dmz') return Dip.border(G, m, p).map(z => ({ k: 'dmz', a: m, b: p, z }));
  if (k === 'get' || k === 'cede') {
    const [a, b] = k === 'get' ? [p, m] : [m, p];
    return SC.filter(z => G.own[z] !== a && Dip.near2(G, m, z) <= 2 && Dip.near2(G, p, z) <= 2).map(z => ({ k: 'claim', a, b, z }));
  }
  // support: for every move of yours that one of their units could back, and the move you have ordered first
  const out = [];
  for (const u of mine()) {
    const given = G.orders[base(u.l)], add = (o, now) => Dip.supports(G, ctx, p, m, o, u).slice(0, 1).forEach(c => out.push({ ...c, now }));
    for (const d of new Set(E.adj(u.t, u.l).map(base))) {
      const there = unitAt(d);
      if (!there || there.p !== m) add({ k: 'M', d }, given && given.k === 'M' && base(given.d) === d);
    }
    add({ k: 'H' }, false);
  }
  return out.sort((a, b) => (b.now ? 1 : 0) - (a.now ? 1 : 0));
}
const free = (p, k) => choices(p, k).filter(c => !Dip.exists(G, c) && !U.cl.some(x => Dip.key(x) === Dip.key(c)));
const chip = (k, c) => k === 'war' ? sh(c.x) : k === 'sup' ? `${nm(c.s)} ${c.d ? '→ ' + nm(c.d) : 'holds'}` : nm(c.z);
// Why nothing of this kind can be signed today, or null
function blocked(p, k) {
  const list = free(p, k);
  if (!list.length || k !== 'pact' && k !== 'war') return null;
  const stops = list.map(c => Dip.stop(G, [c]));
  return stops.every(Boolean) ? stops[0] : null;
}

function compose(p) {
  const L = Talk.LEAD[p].call, left = Talk.patience(G, p);
  const group = ([title, kinds]) => {
    const open = kinds.filter(([k]) => k !== 'pact' || !hasPact(G, p, me()) && !U.cl.some(c => c.k === 'pact')), why = kinds.map(([k]) => blocked(p, k)).find(Boolean);
    const none = open.filter(([k]) => !free(p, k).length).map(([k]) => k); // no place, or nobody, to ask about
    return `<h4>${title}</h4><div class="chips">${open.map(([k, label]) => btn('kind', label, k, U.ask === k ? 'on' : '', blocked(p, k) || none.includes(k) ? 'disabled' : '')).join('')}</div>${why ? `<p class="dim">${esc(why)}</p>` : ''}${none.length ? '<p class="dim">Grey: there is no place that both of you can reach just now.</p>' : ''}`;
  };
  const list = U.ask ? free(p, U.ask).filter(c => !Dip.stop(G, U.cl.concat(c))) : [];
  const none = U.ask === 'sup' ? 'None of their units can reach a place where they could help you.' : 'Nothing that both of you can reach just now.';
  return `<div class="compose"><h3>Propose something to ${esc(L)}</h3>
    ${left <= 0 ? '<p class="dim">You have asked enough of them this season. They will refuse anything more.</p>' : Object.entries(KINDS).map(group).join('')}
    ${left > 0 && U.ask ? `<div class="chips sub">${list.slice(0, 40).map(c => btn('add', esc(chip(U.ask, c)), JSON.stringify(c), c.now ? 'on' : '')).join('') || `<p class="dim">${none}</p>`}</div>` : ''}
    ${U.cl.length ? draftBox(p) : ''}${ownWords(L)}</div>`;
}
// What you are about to propose. The button for it is in the bottom bar, where it can always be seen.
function draftBox(p) {
  return `<div class="sheet"><ul>${U.cl.map((c, i) => `<li>${esc(Talk.clause(G, c, me()))}${btn('del', 'Remove', i)}</li>`).join('')}</ul>${termsBox(U.cl, p, 'mine')}</div>`;
}
const drafting = () => U.tab === 'letters' && !!U.who && U.cl.length > 0 && stage() === 'orders';
function draftFoot() {
  const stop = Dip.terms(G, U.cl, U.who).stop;
  return `<div class="row">${btn('who', 'All letters')}${btn('propose', `Propose this to ${esc(Talk.LEAD[U.who].call)}`, '', 'main', stop ? 'disabled' : '')}</div>`;
}
// After something was added: bring the proposal into view
function showDraft() { const d = $('#panel .sheet'); if (d) d.scrollIntoView({ block: 'nearest' }); }
const ownWords = L => U.talk ? `<form id="own"><label for="words">Or say it in your own words</label><textarea id="words" rows="3" maxlength="900" placeholder="Let us keep the Channel empty, and I will help you into Belgium.">${esc(U.words || '')}</textarea><button class="main" type="submit" ${U.wait ? 'disabled' : ''}>Send letter</button><small>Claude plays ${esc(L)}. What they will really sign is decided by the game.</small></form>` : '';

/* ---------- answers ---------- */
// The page stays where it is, and their reply appears in the letter you answered
function answered(p) {
  U.at = p;
  save(); draw();
  if (U.who) { bottom(); return; }
  const b = $(`.letter[data-p="${p}"] button`); if (b) b.focus({ preventScroll: true });
}

function signOffer(v) {
  const [p, i] = v.split(' '), m = G.chat[p][+i], stop = Talk.accept(G, p, m);
  if (stop) { toast(stop); return; }
  markRead(p); agreed(m.offer.cl); answered(p);
}
function refuseOffer(v) { const [p, i] = v.split(' '); Talk.decline(G, p, G.chat[p][+i]); markRead(p); answered(p); }
// "Read the post first": the two at home can wait
function later() { U.later = true; draw(); $('#panel').scrollTop = 0; }

function propose() {
  const p = U.who, cl = U.cl;
  Object.assign(U, { cl: [], ask: null, pick: null, refused: null });
  Talk.post(G, p, me(), 'I propose the following.', { offer: { cl, st: 'sent' } });
  const mine = G.chat[p][G.chat[p].length - 1], r = Talk.propose(G, ctx, p, cl);
  mine.offer.st = r.st === 'yes' ? 'yes' : 'no';
  if (r.st === 'yes') agreed(cl); else U.refused = { p, cl };
  written(p);
}
function useBanker() {
  const { p, cl } = U.refused, done = Home.use(G, ctx, 'bank', { p, cl });
  U.refused = null;
  if (done) { agreed(cl); toast(done.x); }
  written(p);
}

// Something has been signed. Support promised for this season is written on your orders at once: yours for them, and
// the move of yours that they will back.
function agreed(cl) {
  Sound.play('stamp');
  for (const c of cl) {
    if (c.k !== 'sup') continue;
    const u = unitAt(c.a === me() ? c.u : c.s);
    if (!u) continue;
    if (c.a === me()) G.orders[c.u] = { k: 'S', s: c.s, d: c.d || null };
    else if (!c.d) G.orders[c.s] = G.orders[c.s] || { k: 'H' };
    else { const l = E.adj(u.t, u.l).find(x => base(x) === c.d); if (l) G.orders[c.s] = { k: 'M', d: l }; }
  }
  Game.refresh(G, ctx);
}
// A place for a clause was tapped on the map
function picked(z) {
  const c = U.pick.z.includes(z) && choices(U.who, U.pick.k).find(c => c.z === z);
  U.pick = null;
  if (c) { U.cl.push(c); U.ask = null; }
  draw();
  if (c) showDraft();
}

/* ---------- letters in your own words ---------- */
async function sendWords(text) {
  const p = U.who, m = me(), t = turnNo(G), id = run;
  text = text.trim();
  if (!text || U.wait) return;
  const asks = G.asks && G.asks.t === t ? G.asks : (G.asks = { t });
  if ((asks['w' + p] || 0) >= 8) { toast('They have stopped opening your letters for this season.'); return; }
  asks['w' + p] = (asks['w' + p] || 0) + 1;
  Talk.post(G, p, m, text);
  U.refused = null; U.words = ''; U.wait = p;
  draw(); bottom();
  let a;
  try { a = await Envoy.write(G, ctx, p, text); } catch (e) {
    U.wait = null;
    if (id !== run) return;
    G.chat[p].pop(); // it was never sent
    U.words = text;
    toast(Envoy.problem(e));
    if (e && (e.code === 'not_granted' || e.code === 'sampling_disabled')) U.talk = false;
    draw();
    return;
  }
  U.wait = null;
  if (id !== run || turnNo(G) !== t || stage() !== 'orders') return; // the world has moved on
  if (asks['w' + p] <= 3) Dip.shift(G, p, m, a.tone * 2, a.tone > 0 ? 1 : 0);
  const cl = a.sign.map(o => o.c), offer = a.offer.map(o => o.c), stop = cl.length && Dip.stop(G, cl.filter(c => !Dip.exists(G, c)));
  if (stop) { Talk.post(G, p, p, a.reply); toast(stop); } // a limit everybody is bound by, whatever Claude wrote
  else if (cl.length) {
    const v = Dip.consider(G, ctx, p, m, cl).v, liar = v < -1.2 || Dip.reserve(G, ctx, p, m) ? p : '';
    Dip.sign(G, cl, liar, Talk.quote(a.reply));
    agreed(cl);
    Talk.post(G, p, p, a.reply, { offer: { cl, liar: '', st: 'yes' } });
  } else if (offer.length) Talk.post(G, p, p, a.reply, { offer: { cl: offer, liar: Dip.consider(G, ctx, p, m, offer).v < -1.2 ? p : '', st: 'open' } });
  else Talk.post(G, p, p, a.reply);
  written(p);
}
const bottom = () => { const c = $('#chat'); if (c && c.lastElementChild) c.lastElementChild.scrollIntoView({ block: Board.small() ? 'start' : 'nearest' }); };

Object.assign(self, { lettersTab, offerOf, isOpen, wrote, reading, seen, lookAt, waitingLetters, showsAsks, drafting, draftFoot, showDraft, letterPlaces, markRead, choices, free, picked, propose, useBanker, signOffer, refuseOffer, later, sendWords, bottom });
})();

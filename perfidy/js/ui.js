// The frame around everything: the top bar, the tabs, the bottom bar, the start screen, and what every button does. Loaded last.
(function () {
'use strict';
/* ---------- the frame ---------- */
// How the screen is shared on a phone (see style.css): the map gets most of it while you give orders or watch them being
// opened, little of it while you read letters, and half of it otherwise.
function view() {
  if (U.play || retreating() || stage() === 'winter') return 'orders';
  if (U.tab === 'paper') return 'read';
  if (stage() !== 'orders' || U.pick) return 'half';
  if (U.tab === 'letters' && !U.who && showsAsks()) return 'asks'; // two people side by side need the most room
  return U.tab === 'orders' ? 'orders' : 'read';
}

const TABS = [['letters', 'Post'], ['orders', 'Orders'], ['paper', 'Paper']];

function draw() {
  if (!G) return;
  document.body.dataset.view = view();
  document.body.classList.toggle('playing', !!U.play);
  document.body.classList.toggle('post', !!G.me && U.tab === 'letters' && stage() === 'orders' && !U.play); // wide screens put the letters side by side
  document.body.style.setProperty('--me', G.me ? P[me()].col : '#4a4145');
  seen(); // the letters on the page count as read
  secretary(); // first, because the map lights up what the card points at
  topBar(); tabs(); panel(); map(); promiseLine(); foot();
  if (!U.play && stage() === 'orders' && G.me) follow();
}
// Only the map: another letter is being looked at
function lit() { map(); follow(); }

// The card of the guide, if it has something to say
function secretary() {
  const el = $('#guide'), html = Guide.html();
  if (el.innerHTML !== html) el.innerHTML = html;
  el.hidden = !html;
  document.body.classList.toggle('guided', !!html);
}

// On a phone the strip of map above a letter shows the places it is about
let shown = '';
function follow() {
  const zs = letterPlaces(), key = zs.join();
  if (key === shown || !phone()) return;
  shown = key;
  if (zs.length) Board.frame(zs); else look();
}

function topBar() {
  const st = stage();
  $('#date').textContent = st === 'winter' ? `Winter ${G.year}` : st === 'result' ? `${SE[G.turn.s]} ${G.turn.y}` : `${SE[G.season]} ${G.year}`;
  // while the orders are being shown, the centres are still where they were
  const own = U.play && G.wasOwn ? G.wasOwn : G.own, held = POWERS.map(p => [p, E.count(own, p)]).filter(x => x[1]);
  $('#tally').innerHTML = held.map(([p, n]) => `<span style="flex:${n};background-color:${P[p].col}" class="${p === me() ? 'you' : ''}" title="${P[p].short}: ${n}">${n}</span>`).join('');
}

function tabs() {
  const dot = { letters: stage() === 'orders' && (waiting() || POWERS.some(p => p !== me() && unread(p))) };
  $('#tabs').innerHTML = TABS.map(([k, label]) => btn('tab', (watching() && k === 'letters' ? 'Leaders' : label) + (dot[k] ? '<i class="dot"></i>' : ''), k, U.tab === k ? 'on' : '', U.play ? 'disabled' : '')).join('');
}

function panel() {
  const el = $('#panel'), key = U.play ? 'story' : U.tab + (U.who || ''), scroll = el.scrollTop, same = el.dataset.k === key;
  el.innerHTML = U.play ? storyHtml() : { letters: watching() ? Watch.page : lettersTab, orders: ordersTab, paper: paperTab }[U.tab]();
  el.scrollTop = same ? scroll : 0;
  if (!same && U.tab === 'letters' && U.who) bottom();
  el.dataset.k = key;
}

// What has been shown so far, as a list. On wide screens it grows beside the map while the orders are opened.
const storyHtml = () => `<h2>${SE[G.turn ? G.turn.s : G.season]} ${G.turn ? G.turn.y : G.year}</h2><ol class="story">${(U.story || []).map(l => `<li${l.face ? ` style="--c:${P[l.face].col}"` : ''}>${esc(l.x)}</li>`).join('')}</ol>`;
function storyPanel() { const el = $('#panel'); el.innerHTML = storyHtml(); el.scrollTop = el.scrollHeight; }

// The bottom bar: one thing to do next, and a few words about it
function foot() {
  const f = $('#foot');
  if (!G) { f.innerHTML = ''; return; }
  if (watching()) { const act = f.contains(document.activeElement) && document.activeElement.dataset.act; f.innerHTML = Watch.foot(); const b = act && f.querySelector(`[data-act="${act}"]`); if (b) b.focus({ preventScroll: true }); return; }
  if (U.play) {
    f.innerHTML = U.play === 'seals' ? '<p class="busy">The orders are being opened…</p>' : `<p class="dim">Tap the map to go on</p><div class="row">${btn('more', 'Next')}${btn('skip', 'Skip to the end')}</div>`;
    return;
  }
  if (U.busy) { f.innerHTML = `<p class="busy">${esc(U.busy)}</p>`; return; }
  if (drafting()) { f.innerHTML = draftFoot(); return; }
  if (U.tab === 'letters' && !U.who && showsAsks()) { f.innerHTML = faceBar() + btn('later', 'Read the post first', '', 'big'); return; }
  const n = nextThing();
  f.innerHTML = faceBar() + btn(n.act, n.label + (n.small ? `<small>${n.small}</small>` : ''), n.v || '', 'main big', n.off ? 'disabled' : '');
}

// The big button: { act, v: its value, label, small: a few words under it, off: not yet }
function nextThing() {
  const st = stage();
  if (retreating()) return { act: 'next', label: 'Confirm the retreat', off: !!toPlace() };
  if (G.phase === 'over') return { act: 'over', label: 'How it ended' };
  if (st === 'orders') {
    if (waiting()) return U.later && U.tab !== 'letters' && waitingLetters().length ? { act: 'tab', v: 'letters', label: 'Read the post' } : { act: 'answer', label: 'Answer the two at home' };
    const all = mine(), done = all.filter(u => G.orders[base(u.l)]).length;
    if (U.tab === 'letters' && done < all.length) return { act: 'tab', v: 'orders', label: 'On to the orders', small: `${done} of ${all.length} written` };
    return { act: 'seal', label: 'Seal the orders', small: `${done} of ${all.length} written` };
  }
  if (st === 'result') return { act: 'next', label: G.phase !== 'winter' ? 'On to autumn' : E.need(G, me()) ? 'On to winter' : `On to ${G.year + 1}` };
  const k = G.wk, cut = Math.max(0, -k.need) - k.cut.length, more = toRaise();
  return { act: 'spring', label: `Begin ${G.year + 1}`, small: more ? `${more} more to raise` : '', off: cut > 0 };
}

let toastT = 0;
function toast(text) {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.textContent = text; el.className = 'on';
  clearTimeout(toastT);
  toastT = setTimeout(() => { el.className = ''; }, 4200);
}

let opener = null; // where the keyboard was before a sheet opened
function modal(html, cls = '') {
  const v = $('#veil');
  if (v.hidden) opener = document.activeElement;
  if ($('#toast')) $('#toast').className = ''; // a sheet covers what the notice was about
  v.innerHTML = `<div class="box ${cls}" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
  v.hidden = false;
  v.firstChild.focus({ preventScroll: true });
}
function shut() {
  if (!G) return; // the start screen stays until there is a game
  $('#veil').hidden = true; $('#veil').innerHTML = '';
  if (opener && opener.isConnected) opener.focus({ preventScroll: true });
  opener = null;
}

/* ---------- start, end, help ---------- */
const O = { me: 'F', level: 'normal', last: 1907, home: true };
const hero = words => `<div class="hero"><div class="faces">${POWERS.map(p => `<span style="--c:${P[p].col}">${Faces.face(p, .1)}</span>`).join('')}</div><h2>Perfidy</h2>${words}</div>`;
const ABOUT = '<p>Europe, 1901. Seven powers, no dice, and nobody is telling the whole truth. Write letters, sign treaties, and decide which of them to keep.</p>';

// The very first time there is one thing to press: Paris, gentle rivals, seven years
function welcome() {
  Object.assign(O, { me: 'F', level: 'easy', last: 1907, home: true });
  modal(`${hero(ABOUT)}<p>You are the new foreign minister of France: a safe corner to learn in, against gentle rivals, to the end of 1907.</p>
    <p class="dim">Your secretary explains everything in the first year.</p>
    <div class="row last">${btn('start', 'Take office in Paris', '', 'main big')}${btn('expert', 'I know Diplomacy')}${btn('new', 'Choose another country')}${btn('watchnew', 'Watch the computer play')}${btn('rules', 'How to play')}${btn('advice', 'Strategy guide')}</div>`, 'wide');
}

function setup() {
  const choice = (key, title, options) => `<div><h3>${title}</h3><div class="seg">${options.map(([v, label]) => btn('opt', label, `${key} ${v}`, String(O[key]) === String(v) ? 'on' : '', `aria-pressed="${String(O[key]) === String(v)}"`)).join('')}</div></div>`;
  const country = p => `<button type="button" data-act="opt" data-v="me ${p}" class="${O.me === p ? 'on' : ''}" aria-pressed="${O.me === p}" style="--c:${P[p].col};--w:${P[p].wash}"><b>${P[p].short}</b><small>${P[p].hint}</small></button>`;
  modal(`${G ? '' : hero('')}<h3>Your country</h3><div class="picks">${POWERS.map(country).join('')}</div>
    <div class="opts">
      ${choice('level', 'Rivals', [['easy', 'Gentle'], ['normal', 'Sharp'], ['hard', 'Ruthless']])}
      ${choice('last', 'Length', [[1907, 'Short, to 1907'], [1912, 'Full, to 1912']])}
      ${choice('home', 'Home politics', [[true, 'On'], [false, 'Off']])}
    </div>
    ${shelf()}
    <div class="row last">${btn('start', `Take office in ${P[O.me].city}`, '', 'main big')}${btn('watchnew', 'Watch the computer play')}${G ? btn('close', 'Back to the game') : btn('rules', 'How to play') + btn('advice', 'Strategy guide')}</div>`, 'wide');
}
const RULES = '<h2>How to play</h2><div class="rules">' + [
  '<p><b>Aim.</b> Europe has 34 supply centres, marked with a star. Hold 18 and you win at once. Otherwise whoever has the most when the last year ends is first: 1907 in a short game, 1912 in a full one. If two countries are level, the one that broke fewer treaties is ahead. Each centre feeds one army or fleet.</p>',
  '<p><b>A year.</b> Spring, then autumn, then winter. In spring and autumn you write letters and give each unit one order. Then everybody’s orders are opened at the same moment. A centre changes hands only if you are standing in it after autumn. In winter you raise or disband units to match your centres, in your own home centres.</p>',
  '<h3>Orders</h3>',
  '<p><b>Move</b> to a neighbouring space. <b>Hold</b> where you are. <b>Support</b> another unit, yours or anyone’s, to add its strength to a move or a hold. <b>Convoy</b> an army across the sea with a fleet.</p>',
  '<p><b>Fights.</b> Every unit has a strength of one, plus one for each support. The stronger side wins. If it is a tie, nobody moves. Attack a supporting unit and its support is cut. That is all there is: no dice, no luck.</p>',
  '<p>So one country alone gets nowhere. You need somebody’s help, and they need yours.</p>',
  '<h3>Letters</h3>',
  '<p>Propose treaties, promises about a place, and support for a single move. Leaders weigh what you ask against what they want, how warm they feel and how far they trust you. A refusal usually tells you why. They often name a price instead.</p>',
  '<p>Each country may have two treaties at a time. Nothing forces anyone to keep one, including you. Whoever breaks a treaty can sign no other for two seasons, and everybody hears of it.</p>',
  '<p>From 1904 you may call a peace congress once a year. If more than half of the other countries agree, the war ends as it stands.</p>',
  '<h3>At home</h3>',
  '<p>Each spring two of three people want something from you: the General, the Banker or the Editor. You promise it to one of them. Keep your word until winter, and that person owes you a favour. Break it, and that person turns against you. Two against you for a whole year, and you are out of office.</p>',
  '<p>The General’s favour lets you read one country’s orders. The Banker’s turns a refusal into a signature. The Editor’s makes the paper say that the other side struck first when you break a treaty.</p>',
].join('') + '</div>';

// A choice between two or three buttons, of which one is on
const either = (act, options, now) => `<div class="seg">${options.map(([v, label]) => btn(act, label, v, v === now ? 'on' : '', `aria-pressed="${v === now}"`)).join('')}</div>`;
const ON_OFF = [['on', 'On'], ['off', 'Off']];
function menu() {
  const w = watching(), own = w && Store.own;
  modal(`<h2>Menu</h2>
    <div class="stack">${btn('close', w ? 'Back to watching' : 'Back to the game', '', 'main')}${own ? btn('mine', 'Back to my own game') : ''}${btn('rules', 'How to play')}${btn('advice', 'Strategy guide')}${btn('new', w ? 'Play a new game myself' : 'New game')}${btn('watchnew', w ? 'Watch another game' : 'Watch the computer play')}</div>
    <h3>When the orders are opened</h3>${w ? either('speed', Watch.SPEEDS, Watch.speed()) : either('pace', [['full', 'Show it in full'], ['short', 'Keep it short']], quick() ? 'short' : 'full')}
    <h3>Sound</h3>${either('sound', ON_OFF, Sound.on() ? 'on' : 'off')}
    ${w ? '' : `<h3>Explain things as I play</h3>${either('guide', ON_OFF, Guide.on() ? 'on' : 'off')}`}
    <p class="dim">Your game is saved as you play. The rivals never see your orders before they are opened.</p>
    <p class="dim">An unofficial game in the tradition of Diplomacy, the 1959 board game by Allan B. Calhamer. Not connected with its publishers. The leaders are invented.</p>`);
}

/* ---------- what the buttons do ---------- */
// Every button carries data-act, the name of one of these, and data-v, what it is given.
const ACT = {
  /* the frame */
  tab: v => { Object.assign(U, { tab: v, pick: null, note: '', read: false }); if (v === 'letters') U.who = null; draw(); },
  menu,
  rules: () => modal(RULES + `<div class="row">${btn(G ? 'close' : 'new', G ? 'Back to the game' : 'Choose a country', '', 'main')}</div>`),
  advice: () => modal(Advice(G && G.me) + `<div class="row last">${btn('close', G ? 'Back to the game' : 'Back', '', 'main')}</div>`, 'wide'),
  adviceto: v => { const x = document.getElementById(v); if (x) { x.open = true; x.scrollIntoView({ block: 'start' }); x.firstElementChild.focus({ preventScroll: true }); } },
  close: () => { if (G) shut(); else if (Store.record.length) setup(); else welcome(); },
  pace: v => { Store.choose('quick', v === 'short'); menu(); },
  every: () => sheet(`<h2>Every order, ${SE[G.turn.s].toLowerCase()} ${G.turn.y}</h2>${allOrders()}`), years: () => sheet(`<h2>Centres by year</h2>${chart()}`),
  over, turn: turnCard,

  /* the guide */
  learned: () => { Guide.learned(); draw(); },
  guideoff: () => { Guide.turn(false); draw(); toast('Your secretary says no more. The menu turns the help on again.'); },
  sound: v => { Sound.turn(v === 'on'); menu(); },
  guide: v => { Guide.turn(v === 'on'); menu(); draw(); },
  expert: () => { Guide.expert(); ACT.start(); },

  /* the start screen */
  new: setup,
  opt: v => { // "last 1907", "home true", "me F"
    const [k, x] = v.split(' '), at = $('#veil .box').scrollTop;
    O[k] = k === 'last' ? +x : k === 'home' ? x === 'true' : x;
    setup();
    $('#veil .box').scrollTop = at;
  },
  start: () => begin(Game.create({ me: O.me, level: O.level, last: O.last, goal: 18, home: O.home })), // 18 centres win at once, in either length

  /* watching */
  watchnew: Watch.sheet, lv: Watch.choose.one, lvall: Watch.choose.all, lvlast: Watch.choose.last, lvspeed: Watch.choose.speed,
  watch: () => begin(Watch.fresh()), watchold: () => load(Store.watched),
  speed: v => { Store.choose('speed', v); menu(); },
  step: Watch.step, run: Watch.run,
  mine: () => { const g = Store.own; if (g && g.me) { load(g); save(); } else setup(); },

  /* at home */
  people: () => modal(peopleSheet()), answer: toAsks, promise,
  read: () => { deselect(false); U.read = !U.read; draw(); }, readof: readOrders,

  /* letters */
  yes: signOffer, no: refuseOffer, later, propose, bank: useBanker,
  who: v => { Object.assign(U, { who: v || null, at: v || U.at, cl: [], ask: null, pick: null, refused: null, words: '' }); if (v) markRead(v); save(); draw(); },
  kind: k => {
    U.pick = null;
    if (k === 'pact') { U.cl.push({ k: 'pact', a: me(), b: U.who }); U.ask = null; } else U.ask = U.ask === k ? null : k;
    const say = { dmz: 'Tap a space you should both keep out of.', get: 'Tap a supply centre they should leave to you.', cede: 'Tap a supply centre you would leave to them.' }[U.ask];
    const z = say ? free(U.who, k).map(c => c.z) : [];
    if (z.length) U.pick = { k, z, say }; // these can be chosen on the map as well as from the list
    draw();
    if (k === 'pact') showDraft();
  },
  add: v => { const c = JSON.parse(v); delete c.now; U.cl.push(c); U.ask = null; U.pick = null; draw(); showDraft(); },
  del: i => { U.cl.splice(+i, 1); draw(); },
  unpick: () => { U.pick = null; U.ask = null; draw(); },
  drop: id => { Talk.drop(G, U.who, G.deals.find(d => d.id === +id)); Game.refresh(G, ctx); markRead(U.who); save(); draw(); bottom(); },
  congress: () => {
    const r = Game.congress(G); // ends the game itself if it passes
    save(); draw();
    if (r.ok) over(); else modal(`<h2>The congress fails</h2><p>${esc(r.x)}</p><div class="row">${btn('close', 'Back to the war', '', 'main')}</div>`);
  },

  /* orders */
  unit: z => { if (stage() === 'orders' && !U.busy) select(z); },
  mode: m => { U.mode = m; U.sup = null; draw(); },
  hold: () => give({ k: 'H' }), coast: l => give({ k: 'M', d: l }), desel: () => deselect(),
  undo: () => { forget(U.sel); U.auto = false; save(); draw(); },
  wipe: () => { G.orders = {}; save(); draw(); },
  back: () => { const z = U.sel, o = G.orders[z]; U.sel = U.from; give({ k: 'S', s: z, d: o && o.k === 'M' ? base(o.d) : null }); },
  follow: () => { const z = U.sel; U.sel = U.from; U.auto = false; tapMove(unitAt(U.sel), z, true); },
  seal, sealsure: d => { U.sure = true; U.lie = d ? +d : null; seal(); },

  /* the map, and the opening of the orders */
  zoom: v => Board.zoom(+v), look: v => look(v === 'all'),
  last: () => { deselect(false); U.last = !U.last; draw(); },
  replay: () => showTurn(), more: () => Reveal.next(), skip: () => Reveal.skip(),

  /* after the opening: retreats and winter */
  next, spring: beginYear, springsure: () => { shut(); spring(); }, cut: toggleCut,
  ret: v => { const [from, to] = v.split(' '); retreat(from, to); },
  unret: () => { G.ret = {}; save(); draw(); },
  site: raiseIn, nosite: () => { U.site = null; dock(); },
  build: v => raise(...v.split(' ')),
  unbuild: i => { G.wk.build.splice(+i, 1); save(); draw(); },
};
const WHILE_BUSY = ['advice', 'adviceto', 'watchnew', 'lv', 'lvall', 'lvlast', 'lvspeed', 'watch', 'watchold', 'speed', 'run', 'mine', 'sound', 'expert', 'guide', 'menu', 'close', 'rules', 'pace', 'new', 'opt', 'start', 'zoom', 'look', 'tab', 'who']; // these work while the computer is thinking
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b) { if (e.target.id === 'veil' && G && G.phase !== 'over') shut(); return; }
  if (!b.disabled && (!U.busy || WHILE_BUSY.includes(b.dataset.act))) ACT[b.dataset.act](b.dataset.v);
});
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'own') sendWords($('#words').value); });
document.addEventListener('input', e => { if (e.target.id === 'words') U.words = e.target.value; });
document.addEventListener('keydown', e => {
  const open = !$('#veil').hidden; // a sheet is over the page
  if (U.play === 'scenes' && !open) {
    if (e.key === 'Escape') Reveal.skip();
    else if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest('button')) { e.preventDefault(); Reveal.next(); }
    return;
  }
  if (e.key !== 'Escape') return;
  if (open && G) shut(); else if (U.pick) ACT.unpick(); else if (U.read) ACT.read(); else if (U.sel) ACT.desel();
});
// which letter you are looking at: the one under the pointer or with the keyboard in it, and on a phone the one in the upper part of the page
const pointedAt = e => { const x = e.target.closest('.letter'); if (x) lookAt(x.dataset.p); };
$('#panel').addEventListener('pointerover', pointedAt);
$('#panel').addEventListener('focusin', pointedAt);
let scrolled = 0;
$('#panel').addEventListener('scroll', () => {
  clearTimeout(scrolled);
  if (phone()) scrolled = setTimeout(() => {
    const box = $('#panel').getBoundingClientRect(), line = box.top + box.height * .4, x = [...document.querySelectorAll('.letter')].find(x => x.getBoundingClientRect().bottom > line);
    if (x) lookAt(x.dataset.p);
  }, 150);
});
// while the orders are being shown, a tap anywhere on the map goes on to the next scene
$('#table').addEventListener('click', e => { if (U.play === 'scenes' && !e.target.closest('button')) Reveal.next(); });
function begin(g) {
  Reveal.stop(); Reveal.away(); Watch.stop(); run++;
  G = g; ctx = null;
  Object.assign(U, { busy: '', wait: null, play: null, words: '' });
  shut(); Board.clear(); season();
}
function load(g) {
  Game.adopt(g); // a game from an earlier version is brought up to date
  if (g.stage === 'result' && g.me && g.phase !== 'retreat' && g.paper && !g.paper.you) g.paper.you = Talk.you(g); // its paper did not say this yet
  Reveal.stop(); Reveal.away(); Watch.stop(); run++;
  G = g; ctx = null;
  Object.assign(U, { busy: '', wait: null, who: null, play: null, cap: null, story: [], read: false, lie: null, at: null, later: false, refused: null, tab: G.stage === 'result' ? 'paper' : G.stage === 'winter' ? 'orders' : 'letters' });
  shut(); look(); resume();
}
function start(d) {
  Board.mount($('#map'), tapped); bar();
  const g = d && d.g ? JSON.parse(d.g) : Store.prefs.watching && Store.watched || Store.game;
  if (g && (g.me || g.lv)) load(g); else { Board.paint({}); Board.units([]); if (Store.record.length) setup(); else welcome(); }
  Store.connect(() => { if (Store.game && !watching()) load(Store.game); }); // a newer copy from another device
  Envoy.ready().then(there => { U.talk = !!there; if (G && U.tab === 'letters' && U.who && !U.busy) draw(); });
  const h = self.claude && self.claude.hot;
  if (h && h.snapshot) h.snapshot(() => ({ g: G ? JSON.stringify(G) : null }));
}
// What the other ui-*.js files call. This has to happen before the last line starts the game.
Object.assign(self, { draw, lit, secretary, foot, toast, modal, shut, storyPanel, storyHtml });
self.Perfidy = { get G() { return G; }, get ctx() { return ctx; }, U, ACT, tapped, load };
const hot = self.claude && self.claude.hot; if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
})();

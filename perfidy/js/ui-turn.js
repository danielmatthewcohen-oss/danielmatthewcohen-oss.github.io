// The turn: letters arrive, orders are sealed, opened and shown, beaten units retreat, winter, and round again.
//   G.stage   'orders', 'result' (orders have been opened) or 'winter'
//   G.play    1: the opening still has to be shown.  2: it stopped, or will go on, after your retreats.  Absent: all shown.
//   G.ret     where your beaten units go, by province; '' means disband
//   U.play    what the page is doing now: 'seals' (envelopes), 'scenes', or null
(function () {
'use strict';
const wait = ms => new Promise(done => setTimeout(done, ms));

// Runs one of the long calculations a little at a time, so that the page stays alive. Throws 'left' if another game was opened.
async function think(work, words) {
  const id = run;
  U.busy = words; foot();
  await wait(20);
  for (let t = performance.now(); ;) {
    const r = work.next();
    if (r.done) { U.busy = ''; return r.value; }
    if (performance.now() - t < 16) continue;
    await wait(0);
    if (id !== run) throw 'left';
    t = performance.now();
  }
}
const unlessLeft = e => { if (e !== 'left') throw e; };

/* ---------- a season opens ---------- */
async function season() {
  G.stage = 'orders';
  deselect(false);
  Object.assign(U, { tab: watching() && U.run ? U.tab : 'letters', who: null, later: false, at: null, refused: null, ask: null, cl: [], pick: null, last: false, site: null, read: false, play: null });
  if (Guide.first()) Object.assign(U, { tab: 'orders', later: true }); // a newcomer moves a unit first, then reads the post, then goes home
  draw(); look();
  try {
    if (G.opened === turnNo(G)) ctx = await think(Game.study(G), 'Unpacking your papers…');
    else {
      const old = G.news.slice();
      ctx = await think(Game.open(G), 'The embassies are writing…');
      const fresh = G.news.slice(old.length);
      if (G.me) Talk.letters(G, ctx);
      G.late = fresh; G.news = []; // what was signed before the orders goes into the paper that follows them
      G.opened = turnNo(G);
      save();
    }
  } catch (e) { unlessLeft(e); return; }
  draw();
  Watch.rest();
}

/* ---------- sealing and opening ---------- */
async function seal() {
  if (waiting()) { toAsks(); return; }
  const home = Home.forecast(G, G.orders);
  if (!U.sure && (Dip.broken(G, G.orders).length || home && home.st === 'breaks')) { modal(sealSheet()); return; }
  if (U.lie) Home.use(G, ctx, 'street', U.lie); // the Editor's favour, chosen on that sheet
  U.sure = false; U.lie = null;
  shut(); deselect(false); Board.clear();
  U.play = 'seals'; U.cap = { kind: 'seals', stage: 0, lead: 'The seven envelopes are opened.', end: '' }; U.story = [];
  const jump = watching() && Watch.speed() === 'jump', envelopes = jump ? () => {} : Reveal.envelopes(quick()), began = performance.now();
  draw();
  try { await think(Game.orders(G, G.orders), ' '); } catch (e) { Reveal.away(); unlessLeft(e); return; }
  const id = run;
  opened();
  await envelopes(began);
  if (id !== run) return;
  if (jump) { U.play = null; U.cap = null; delete G.play; save(); draw(); Watch.rest(); } else showTurn();
}

// The two at home are still waiting: go to their card
function toAsks() { deselect(false); Object.assign(U, { tab: 'letters', who: null, later: false }); draw(); $('#panel').scrollTop = 0; }

// The orders have been carried out. All of it is saved before any of it is shown.
function opened() {
  G.stage = 'result'; G.play = 1; G.ret = {}; G.wasOwn = { ...G.own };
  if (!Game.myRetreats(G).length) settle();
  if (!(watching() && U.run)) U.tab = 'paper';
  U.who = null;
  save();
}

// Every beaten unit goes where it goes, the year is counted, and the newspaper is written
function settle() {
  Game.doRetreats(G, G.ret || {});
  const home = Home.after(G); // may end the game
  G.paper = { y: G.turn.y, s: G.turn.s, l: Talk.headlines(G), you: G.me ? Talk.you(G) : '', home };
  G.late = []; delete G.ret;
}

// The short version of the play is for those who have finished two games, unless they chose otherwise in the menu
const quick = () => watching() ? Watch.speed() !== 'full' : Store.prefs.quick === undefined ? Store.record.length >= 2 : Store.prefs.quick;

// Shows the opening, from the start or (after your retreats) only the end of it
function showTurn(from) {
  U.play = 'scenes'; U.story = from ? U.story || [] : []; U.cap = null;
  const before = U.story.slice();
  draw();
  Reveal.play(G, {
    quick: quick(), from, wait: Guide.slow(),
    say(cap, story) { U.cap = cap; U.story = before.concat(story); dock(); storyPanel(); secretary(); },
    done(story) {
      U.play = null; U.story = before.concat(story);
      if (G.phase === 'retreat') G.play = 2; else delete G.play;
      save(); draw();
      if (G.phase !== 'retreat') { Board.all(); $('#panel').focus({ preventScroll: true }); }
      Watch.rest();
    },
  });
  const more = $('#foot [data-act="more"]'); if (more) more.focus({ preventScroll: true });
}

/* ---------- retreats ---------- */
const retreating = () => stage() === 'result' && G.phase === 'retreat' && !U.play;
const toPlace = () => Game.myRetreats(G).find(u => G.ret[base(u.l)] === undefined);

function retreatDock() {
  const u = toPlace(), all = Game.myRetreats(G);
  if (u) {
    const from = base(u.l), choices = u.opts.map(d => btn('ret', D.locName(d), from + ' ' + d)).join('');
    return `<p><b>Your ${u.t === 'A' ? 'army' : 'fleet'} in ${esc(Reveal.the(u.l))}</b> has been driven out. Where does it go?</p>${U.note ? `<p class="done">${U.note}</p>` : ''}<div class="seg">${choices}${btn('ret', 'Disband it', from + ' ')}</div>`;
  }
  const said = all.map(u => { const d = G.ret[base(u.l)]; return `${E.uname(u)} ${d ? 'falls back to ' + D.locName(d) : 'is disbanded'}.`; }).join(' ');
  return `<p>${esc(said)}</p>${btn('unret', 'Choose again')}`;
}

function tapRetreat(z) {
  const u = toPlace(), there = u ? u.opts.filter(d => base(d) === z) : [];
  if (there.length === 1) retreat(base(u.l), there[0]);
  else say(there.length ? `${nm(z)} has two coasts. Choose one below.` : about(z));
}

function retreat(from, to) { G.ret[from] = to; U.note = ''; save(); draw(); }

/* ---------- going on ---------- */
function next() {
  if (G.phase === 'retreat') { settle(); G.play = 2; save(); showTurn('last'); return; }
  if (G.phase === 'over') { over(); return; }
  if (G.phase !== 'winter') { season(); return; }
  if (watching()) { Game.winter(G, {}); G.stage = 'orders'; save(); season(); return; }
  G.wk = { build: [], cut: [], need: E.need(G, G.me) };
  const sites = G.wk.need > 0 ? E.sites(G, me()) : [];
  if (!G.wk.need || G.wk.need > 0 && !sites.length) { // nothing to choose, so no winter screen
    if (G.wk.need) toast('Your centres can feed more units, but none of your home centres is free to raise one in.');
    spring();
    return;
  }
  G.stage = 'winter'; U.tab = 'orders'; U.note = '';
  save(); draw(); look();
}

function spring() {
  Game.winter(G, { build: G.wk.build, cut: G.wk.cut });
  G.wk = null; G.stage = 'orders';
  save(); season();
}

// A saved game is opened in the middle of a turn
function resume() {
  if (G.phase === 'over' && !G.play) { draw(); over(); }
  else if (G.stage === 'result') {
    if (G.phase === 'retreat' && !G.ret) G.ret = {};
    if (G.play === 1) showTurn();
    else if (G.play === 2 && G.phase !== 'retreat') showTurn('last');
    else draw();
  } else if (G.stage === 'winter') draw();
  else season();
}

Object.assign(self, { think, season, seal, toAsks, settle, showTurn, retreating, toPlace, retreatDock, tapRetreat, retreat, next, spring, resume, quick });
})();

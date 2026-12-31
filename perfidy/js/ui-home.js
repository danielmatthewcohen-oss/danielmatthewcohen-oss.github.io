// Home politics on the page, the last question before the orders are sealed, and winter.
// Home (home.js) knows the rules; everything here only shows them and passes on what you choose.
//   asks      the two requests of this spring, a card at the top of the post
//   line      your promise of this year and what your orders do for it, above the bottom bar on every tab
//   faces     the three people, in the bottom bar; tap one to read how it all works
(function () {
'use strict';
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const waiting = () => G.home && stage() === 'orders' && Home.asks(G).length > 0; // no answer given yet this spring

/* ---------- the two requests of spring ---------- */
function asksCard() {
  if (!waiting()) return '';
  const danger = Home.danger(G), does = Object.fromEntries(Home.faces(G).map(f => [f.who, f]));
  return `<section class="asks">
    <h2>Promise one of these at home</h2>
    ${danger ? `<p class="bad">${esc(danger.x)}</p>` : document.body.classList.contains('guided') ? '' : '<p>Kept by winter, it earns you a favour. Broken, it turns that person against you.</p>'}
    <div class="two">${Home.asks(G).map((a, i) => `<div>
      <header><span class="pic">${Faces.home(a.who, does[a.who].rung)}</span><h3>${Home.NAME[a.who]}${rungWord(does[a.who].rung)}</h3></header>
      <p class="said">“${esc(a.x)}”</p>
      ${a.abroad ? `<p class="dim">${esc(a.abroad)}</p>` : ''}
      ${btn('promise', 'Promise this', i, 'main', `aria-label="Promise this to ${Home.NAME[a.who]}"`)}
    </div>`).join('')}</div>
  </section>`;
}

function promise(i) {
  if (!ctx || U.busy) return;
  Home.promise(G, +i);
  Sound.play('stamp');
  Game.refresh(G, ctx); // the countries it is about have heard of it
  save();
  draw();
  $('#panel').scrollTop = 0;
  toast('You have given your word.');
}

// Where the two requests, or your promise, are on the map: flags on the places the General wants, rings on the
// centres a promise about another country is about
function homeMarks() {
  if (!G.home || stage() !== 'orders') return [];
  if (Guide.beforeHome() && waiting() && U.tab === 'orders') return []; // nobody has said yet what the flags are
  const now = Home.now(G), list = Home.asks(G).length ? Home.asks(G) : now && now.st === 'open' ? [now] : [];
  return list.flatMap(a => {
    if (a.who === 'gen') return a.k === 'hold' ? [] : a.zs.map(z => ({ z, k: 'flag' }));
    const theirs = a.k === 'peace' ? SC.filter(z => G.own[z] === a.qs[0] && mine().some(u => reach(u)[z])) : a.zs;
    return theirs.map(z => ({ z, k: 'ring' }));
  });
}

/* ---------- the promise line ---------- */
function promiseLine() {
  // a letter needs the room on a phone, and says itself where it runs against your promise
  const el = $('#promise'), show = G && G.home && !U.play && G.phase !== 'over' && !(Board.small() && cardOf());
  let html = '', bad = false;
  if (show && !waiting()) { // while they wait for an answer, the big button says so
    const now = Home.now(G), fore = stage() === 'orders' ? Home.forecast(G, G.orders) : null;
    if (now) {
      const end = { kept: 'Kept.', broken: 'Broken.' }[now.st] || (fore ? fore.x : '');
      html = `<b>${Home.NAME[now.who]}:</b> ${esc(now.short)}. ${esc(end)}`;
      bad = now.st === 'broken' || !!fore && fore.st === 'breaks';
    } else if (stage() === 'orders') html = `<b>At home:</b> ${esc(Home.WAIT.charAt(0).toLowerCase() + Home.WAIT.slice(1))}`;
  }
  el.hidden = !html;
  el.innerHTML = html;
  el.classList.toggle('bad', bad);
}

/* ---------- the three people ---------- */
const rungWord = r => r > 0 ? ' <em class="up">owes you a favour</em>' : r < 0 ? ' <em class="hot">against you</em>' : '';

// Small, for the bottom bar: a portrait, and one word if there is something to know
function faceBar() {
  if (!G.home) return '';
  const now = Home.now(G), full = { Against: 'Against you', 'Owes you': 'Owes you a favour' };
  return `<div class="three">${Home.faces(G).map(f => {
    const word = f.rung > 0 ? 'Owes you' : f.rung < 0 ? 'Against' : now && now.who === f.who && now.st === 'open' ? 'Promised' : cap(f.name.replace('The ', ''));
    const cls = f.rung > 0 ? 'owes' : f.rung < 0 ? 'against' : word === 'Promised' ? 'promised' : '';
    return btn('people', `<span>${Faces.home(f.who, f.rung)}</span><small>${word}</small>`, f.who, 'person ' + cls, `aria-label="${f.name}. ${full[word] || word}."`);
  }).join('')}</div>`;
}

function peopleSheet() {
  const now = Home.now(G), asks = Home.asks(G), danger = Home.danger(G);
  const about = f => {
    const ask = asks.find(a => a.who === f.who);
    if (now && now.who === f.who) return `You promised: <b>${esc(now.x)}</b> ${{ kept: 'You kept it.', broken: 'You broke it.' }[now.st] || esc((stage() === 'orders' && Home.forecast(G, G.orders) || {}).x || '')}`;
    if (ask) return `Wants: <b>${esc(ask.x)}</b>`;
    return f.met ? 'Wants nothing from you at the moment.' : 'You have not met yet.';
  };
  return `<h2>The people at home</h2>
    ${danger ? `<div class="warn"><p><b>${esc(danger.x)}</b></p></div>` : ''}
    <p>Each spring two of these three want something, and you promise it to one. Keep your word until winter, and that person owes you a favour. Break it, and that person turns against you. Two against you for a whole year, and you are out of office.</p>
    ${Home.faces(G).map(f => `<div class="ask"><span class="pic">${Faces.home(f.who, f.rung)}</span>
      <div><h3>${f.name}${rungWord(f.rung)}</h3><p>${about(f)}</p><p class="dim">${esc(f.does)}</p></div></div>`).join('')}
    <div class="row">${btn('close', 'Back to the game', '', 'main')}</div>`;
}

/* ---------- a favour from the General ---------- */
// Without home politics you may do this once a year.
const canRead = () => stage() === 'orders' && ctx && !U.busy && Home.can(G, ctx, 'gen');
const readButton = () => canRead() ? btn('read', G.home ? 'Use the General’s favour: read one country’s orders' : 'Read one country’s orders (once a year)') : '';
function readDock() {
  const from = foes().filter(p => Home.can(G, ctx, 'gen', p));
  return `<p>Whose orders do you want to read? You see what they mean to do this season.</p><div class="seg">${from.map(p => btn('readof', P[p].short, p)).join('')}${btn('read', '✕', '', '', 'aria-label="Cancel"')}</div>`;
}
function readOrders(p) {
  const done = Home.use(G, ctx, 'gen', p);
  U.read = false;
  if (done) U.note = esc(done.x) + ' They are the dashed arrows.';
  save();
  draw();
  Board.frame(G.units.filter(u => u.p === p).flatMap((u, i) => [base(u.l), ...(G.cable.o[i].d ? [base(G.cable.o[i].d)] : [])]));
}

/* ---------- before the orders are sealed ---------- */
// Only when they break something you signed, or your promise at home
function sealSheet() {
  const abroad = Dip.broken(G, G.orders), treaty = abroad.some(b => b.treaty), fore = Home.forecast(G, G.orders), now = Home.now(G);
  const free = turnNo(G) + Dip.TUNE.bar, when = `${free % 2 ? 'autumn' : 'spring'} ${1901 + (free >> 1)}`;
  const lines = abroad.map(b => `<li><b>${esc(b.x)}</b></li>`);
  if (treaty) lines.push(`<li>You can sign no new treaty until ${when}.</li>`);
  if (abroad.length) lines.push('<li>Every government will hear of it and trust you less.</li>');
  const editor = abroad.filter(b => b.treaty).map(b => [b.d, Home.can(G, ctx, 'street', b.d)]).filter(x => x[1]);
  return `<h2>${abroad.length ? 'Break your word?' : 'Break your promise at home?'}</h2>
    ${abroad.length ? `<h3>Abroad</h3><ul>${lines.join('')}</ul>` : ''}
    ${fore && now ? `<h3>At home</h3><p>${Home.NAME[now.who]}: ${esc(now.short)}. <b>${esc(fore.x)}</b></p>` : ''}
    ${editor.length ? `<h3>The Editor owes you a favour</h3><p>If you use it, the paper says the other side struck first. Then you may go on signing treaties, and only the country you attack thinks less of you.</p>${editor.map(([d, x]) => btn('sealsure', esc(x.x) + ', and seal', d)).join('')}` : ''}
    <div class="row">${btn('sealsure', 'Seal them anyway', '', 'main')}${btn('close', 'Go back')}</div>`;
}

/* ---------- winter: raise or disband, on the map ---------- */
const sitesLeft = () => E.sites(G, me()).filter(z => !G.wk.build.some(b => base(b.l) === z));
const canRaise = z => { const at = E.buildLocs(z); return ['A', 'F'].flatMap(t => at[t].map(l => [t, l])); };
// How many units could still be raised: enough centres, and a free home city for each
const toRaise = () => G.wk && G.wk.need > 0 ? Math.min(G.wk.need - G.wk.build.length, sitesLeft().length) : 0;
// A lit city was tapped. Where only one kind of unit is possible it is raised at once.
function raiseIn(z) {
  const kinds = canRaise(z);
  U.note = '';
  if (kinds.length === 1) { raise(...kinds[0]); return; }
  U.site = z;
  dock();
}
function raise(t, l) { G.wk.build.push({ t, l }); U.site = null; save(); draw(); }
// "Begin 1902". Units that were not raised are easily forgotten, so it asks once.
function beginYear() {
  const n = toRaise();
  if (!n) { spring(); return; }
  modal(`<h2>Raise ${n === 1 ? 'one more unit' : `${n} more units`}?</h2><p>Your centres can feed ${n === 1 ? 'it' : 'them'}. If you go on now, the next chance is next winter.</p><div class="row">${btn('close', n === 1 ? 'Raise it' : 'Raise them', '', 'main')}${btn('springsure', `Begin ${G.year + 1} without`)}</div>`);
}
function winterDock() {
  const k = G.wk, n = Math.abs(k.need), left = n - (k.need > 0 ? k.build.length : k.cut.length);
  if (U.site) {
    const label = (t, l) => t === 'A' ? 'An army' : 'A fleet' + (l.length > 3 ? ', ' + D.COAST_NAME[l.slice(4)] : '');
    const kinds = canRaise(U.site).map(([t, l]) => btn('build', label(t, l), t + ' ' + l));
    return `<p><b>${nm(U.site)}.</b> Which do you raise here? Tap one.</p><div class="seg">${kinds.join('')}${btn('nosite', 'Nothing')}</div>`;
  }
  const note = U.note ? `<p class="done">${U.note}</p>` : '';
  if (k.need > 0) {
    const built = k.build.map((b, i) => btn('unbuild', `${b.t === 'A' ? 'Army' : 'Fleet'} in ${esc(D.locName(b.l))} ✕`, i, 'on')).join('');
    const free = left > 0 ? sitesLeft().map(z => btn('site', nm(z), z)).join('') : '';
    return `<p>${left && free ? `Your centres can feed ${left} more unit${left > 1 ? 's' : ''}. Tap a lit city to raise ${left > 1 ? 'one' : 'it'} there.` : left ? 'None of your other home centres is free.' : 'Your new units are ready.'}</p>${note}<div class="seg">${built}${free}</div>`;
  }
  if (k.need < 0) return `<p>${left ? `You have ${left} unit${left > 1 ? 's' : ''} more than your centres can feed. Tap ${left > 1 ? 'the ones' : 'the one'} to disband.` : 'These units go home.'}</p>${note}<div class="seg">${mine().map(u => btn('cut', esc(E.uname(u)), base(u.l), k.cut.includes(base(u.l)) ? 'on' : '')).join('')}</div>`;
  return '<p>Nothing to raise or disband this winter.</p>';
}
function winterTap(z) {
  const k = G.wk, u = unitAt(z);
  U.note = '';
  if (k.need > 0 && k.build.length < k.need && sitesLeft().includes(z)) raiseIn(z);
  else if (k.need < 0 && u && u.p === me()) toggleCut(z);
  else say(about(z));
}
function toggleCut(z) {
  const k = G.wk;
  if (k.cut.includes(z)) k.cut = k.cut.filter(x => x !== z);
  else if (k.cut.length < -k.need) k.cut = k.cut.concat(z);
  save();
  draw();
}

Object.assign(self, { waiting, sitesLeft, toRaise, raiseIn, raise, beginYear, asksCard, promise, homeMarks, promiseLine, faceBar, peopleSheet, readButton, readDock, readOrders, sealSheet, winterDock, winterTap, toggleCut });
})();

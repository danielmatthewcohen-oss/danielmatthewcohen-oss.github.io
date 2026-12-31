// Watching: a game in which the computer leads all seven countries, each as well as you decide.
// Such a game has no G.me. It has G.lv, a level for each country, and it is saved apart from the game you play yourself.
//   sheet     choose the levels, and begin
//   page      the first tab: the seven leaders, what they are really after, and which treaties are lies
//   foot      one step at a time, or let it run
//   rest      called whenever the page comes to rest; if the game runs by itself, this is what goes on
(function () {
'use strict';
const LEVELS = [['easy', 'Gentle'], ['normal', 'Sharp'], ['hard', 'Ruthless']], NAME = Object.fromEntries(LEVELS);
const SPEEDS = [['full', 'Every scene'], ['quick', 'Fast'], ['jump', 'Results only']];
// How long a page stays when the game runs by itself: before the orders are opened, and after
const STAY = { full: [2600, 5200], quick: [900, 2400], jump: [150, 1200] };
const watching = () => !!G && !G.me;
const speed = () => Store.prefs.speed || 'full';
const same = lv => Object.fromEntries(POWERS.map(p => [p, lv]));
const plan = () => ({ lv: { ...same('normal'), ...(Store.prefs.levels || {}) }, last: Store.prefs.watchLast || 1907 });
let timer = 0;

/* ---------- before it begins ---------- */
function sheet() {
  const { lv, last } = plan(), all = LEVELS.find(([k]) => POWERS.every(p => lv[p] === k)), old = Store.watched;
  const seg = (act, options, now, of = '') => `<div class="seg">${options.map(([v, label]) => btn(act, label, of + v, v === now ? 'on' : '', `aria-pressed="${v === now}"${of ? ` aria-label="${P[of.trim()].short}: ${label}"` : ''}`)).join('')}</div>`;
  modal(`<h2>Watch the computer play</h2>
    <p>The computer leads all seven countries. You see everything: every treaty, who means it, and who does not. Choose how good each leader is.</p>
    <h3>All seven at once</h3>${seg('lvall', [...LEVELS, ['mix', 'Surprise me']], all && all[0])}
    <h3>Or one by one</h3>
    <div class="levels">${POWERS.map(p => `<div style="--c:${P[p].col}"><b>${P[p].short}</b>${seg('lv', LEVELS, lv[p], p + ' ')}</div>`).join('')}</div>
    <p class="dim">Gentle leaders weigh few plans and make mistakes. Sharp ones weigh more. Ruthless ones weigh the most, and improve their orders unit by unit.</p>
    <div class="opts"><div><h3>Length</h3>${seg('lvlast', [[1907, 'Short, to 1907'], [1912, 'Full, to 1912']], last)}</div><div><h3>Speed</h3>${seg('lvspeed', SPEEDS, speed())}</div></div>
    <p class="dim">The game you play yourself is kept. You can go back to it from the menu.</p>
    <div class="row last">${btn('watch', 'Start watching', '', 'main big')}${old && old.phase !== 'over' && G !== old ? btn('watchold', `Go on with ${SE[old.season].toLowerCase()} ${old.year}`) : ''}${btn('close', 'Back')}</div>`, 'wide');
}
function again(change) { // the sheet is drawn anew after a choice, at the same height and with the keyboard on the same button
  const at = $('#veil .box').scrollTop, on = document.activeElement && document.activeElement.dataset, act = on && on.act, v = on && on.v;
  change();
  sheet();
  $('#veil .box').scrollTop = at;
  const b = act && [...document.querySelectorAll('#veil [data-act]')].find(b => b.dataset.act === act && b.dataset.v === v);
  if (b) b.focus({ preventScroll: true });
}
const choose = {
  one: v => again(() => { const [p, k] = v.split(' '); Store.choose('levels', { ...plan().lv, [p]: k }); }),
  all: k => again(() => Store.choose('levels', k === 'mix' ? Object.fromEntries(POWERS.map(p => [p, LEVELS[Math.floor(Math.random() * 3)][0]])) : same(k))),
  last: v => again(() => Store.choose('watchLast', +v)),
  speed: v => again(() => Store.choose('speed', v)),
};
const fresh = () => { const { lv, last } = plan(); return Game.create({ me: null, lv, last, goal: 18, home: false }); };

/* ---------- the leaders ---------- */
const promises = p => { const r = G.rep[p]; return r.tb ? `Has broken ${r.tb} treat${r.tb > 1 ? 'ies' : 'y'}.` : ''; };
function row(p, foe) {
  const L = Talk.LEAD[p], T = AI.TEMPER[G.temper[p]], n = E.count(G.own, p), was = G.hist[G.hist.length - (stage() === 'result' && G.turn.s === 'F' ? 2 : 1)], more = n - (was || G.hist[0]).n[POWERS.indexOf(p)];
  const level = `<em>${NAME[G.lv[p]]}</em>`;
  if (!n) return `<div class="lead gone"><span class="pic">${Faces.face(p, -1)}</span><span><b>${P[p].short}</b> ${level}<small>Out of the war since ${(G.gone || {})[p] || G.year}.</small></span></div>`;
  return `<div class="lead" style="--c:${P[p].col}"><span class="pic">${Faces.face(p, more > 0 ? .7 : more < 0 ? -.6 : .1)}</span>
    <span><b>${P[p].short}</b> <i>${n} centre${n === 1 ? '' : 's'}</i> ${level}<small>${esc(L.call)}. <b>${T.name}.</b> ${foe[p] && E.alive(G, foe[p]) ? `Main target: ${sh(foe[p])}. ` : ''}${promises(p)}</small></span></div>`;
}
function treaty(d) {
  const lie = POWERS.filter(p => (d.liar || '').includes(p)), pair = `${sh(d.a)} and ${sh(d.b)}`;
  return `<li><span>${esc(d.k === 'war' ? `${pair} attack ${sh(d.x)} together.` : `${pair} do not attack each other.`)}${lie.length ? `<small class="bad">${esc(lie.length > 1 ? 'Neither means it.' : `${sh(lie[0])} does not mean it.`)}</small>` : ''}</span></li>`;
}
function page() {
  const foe = AI.mood(G).foe, n = p => E.count(G.own, p), order = POWERS.slice().sort((a, b) => n(b) - n(a) || Game.place(G, a) - Game.place(G, b));
  const list = G.deals.filter(d => live(G, d) && Dip.isTreaty(d));
  return `<h2>The seven leaders</h2><p class="dim">What you read here, they do not know about each other.</p>
    <div class="list">${order.map(p => row(p, foe)).join('')}</div>
    <h3>Treaties now</h3>${list.length ? `<ul class="deals">${list.map(treaty).join('')}</ul>` : `<p class="dim">${U.busy ? 'They are still writing to each other.' : 'Nobody has a treaty with anybody.'}</p>`}`;
}

/* ---------- one step, or all of them ---------- */
const label = () => G.phase === 'over' ? 'How it ended' : stage() === 'orders' ? 'Open the orders' : G.phase !== 'winter' ? 'On to autumn' : `On to ${G.year + 1}`;
function foot() {
  const pause = btn('run', 'Pause', '', 'main big');
  if (U.play) return `<p class="dim">${U.run ? 'Playing by itself' : U.play === 'seals' ? 'The orders are being opened…' : 'Tap the map to go on'}</p><div class="row">${U.play === 'scenes' ? btn('more', 'Next') + btn('skip', 'Skip to the end') : ''}${U.run ? btn('run', 'Pause', '', 'main') : ''}</div>`;
  if (U.run) return `<p class="dim">${esc(U.busy || 'Playing by itself')}</p>${pause}`;
  if (U.busy) return `<p class="busy">${esc(U.busy)}</p>`;
  return `${G.phase === 'over' ? '' : btn('run', 'Let it run')}${btn('step', label(), '', 'main big')}`;
}
function step() {
  if (!watching() || U.busy || U.play) return;
  if (G.phase === 'over') { over(); return; }
  if (stage() === 'orders') seal(); else next();
}
function run() {
  U.run = !U.run;
  clearTimeout(timer);
  if (U.run && !U.play && !U.busy) step(); else self.foot();
}
// The page has come to rest. While a sheet is open or the page is hidden, the game waits.
function rest() {
  clearTimeout(timer);
  if (!watching() || !U.run || U.play || U.busy) return;
  const id = self.run, go = () => {
    if (id !== self.run || !U.run) return;
    if (!$('#veil').hidden || document.hidden) timer = setTimeout(go, 400); else step();
  };
  if (G.phase === 'over') U.run = false;
  timer = setTimeout(G.phase === 'over' ? () => { if (id === self.run && $('#veil').hidden) over(); } : go, STAY[speed()][stage() === 'orders' ? 0 : 1]);
  if (G.phase === 'over') self.foot();
}

/* ---------- the end ---------- */
function ending() {
  const e = G.end, n = E.count(G.own, e.who);
  if (e.how === 'solo') return [`${sh(e.who)} rules Europe`, `${Talk.LEAD[e.who].name} reached ${n} centres in ${e.y}, and that is enough to win at once.`];
  if (e.share) return ['A shared first place', `The war ends in ${e.y}. ${Talk.list(e.share.map(sh))} are level, with ${n} centres each and as many broken treaties.`];
  return [`${sh(e.who)} comes first`, `The war ends in ${e.y}. ${Talk.LEAD[e.who].name} holds ${n} centres, more than anybody else${POWERS.some(p => p !== e.who && E.count(G.own, p) === n) ? ' who kept as many treaties' : ''}.`];
}
function over() {
  const [title, x] = ending(), order = POWERS.slice().sort((a, b) => Game.place(G, a) - Game.place(G, b));
  modal(`<div class="end"><span class="pic big">${Faces.face(G.end.who, 1)}</span><h2>${esc(title)}</h2><p>${esc(x)}</p></div>
    <h3>How they finished</h3>
    <table class="ranks"><thead><tr><th></th><th>Country</th><th>Level</th><th>Centres</th><th>Treaties broken</th></tr></thead><tbody>${order.map(p => `<tr><td>${Game.place(G, p)}</td><td style="--c:${P[p].col}"><b>${P[p].short}</b><small>${AI.TEMPER[G.temper[p]].name}</small></td><td>${NAME[G.lv[p]]}</td><td>${E.count(G.own, p)}</td><td>${G.rep[p].tb || 0}</td></tr>`).join('')}</tbody></table>
    <h3>Supply centres</h3>${chart()}
    <div class="row last">${btn('watchnew', 'Watch another', '', 'main big')}${btn('mine', Store.own ? 'Back to my own game' : 'Play a game myself')}${btn('close', 'Look at the map')}</div>`, 'wide');
}
const stop = () => { clearTimeout(timer); U.run = false; };

self.watching = watching;
self.Watch = { sheet, choose, fresh, page, foot, step, run, rest, over, stop, speed, SPEEDS };
})();

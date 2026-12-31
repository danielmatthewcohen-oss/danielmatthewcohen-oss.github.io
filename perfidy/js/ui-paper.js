// The newspaper, the chart, the list of every order, how the game ended, and the shelf of countries you have led.
// What the paper says is written once, when the season has been counted (settle in ui-turn.js), and kept in G.paper:
//   { y, s: year and season,  l: [[weight, headline, text], ...],  you: what it means for you,  home: what the three at home say }
(function () {
'use strict';
/* ---------- the paper ---------- */
const FIRST = [0, 'Europe holds its breath', 'Seven new foreign ministers take office on the same day. Your correspondent gives it until autumn.'];

function paperTab() {
  if (stage() === 'result' && G.phase === 'retreat') return storyHtml(); // not printed yet: a beaten unit still has to go somewhere
  const paper = G.paper || { y: G.year, s: G.season, l: [] };
  const [top, ...rest] = paper.l.length ? paper.l : [FIRST];
  return `<article class="gaz">
      <h2>The Continental</h2><p class="dt">${SE[paper.s]} ${paper.y}. Price one penny.</p>
      <h3 class="lead1">${esc(top[1])}</h3><p>${esc(top[2])}</p>
      ${paper.you ? `<section class="foryou"><h4>What it means for you</h4><p>${esc(paper.you)}</p></section>` : ''}
      <div class="cols">${rest.slice(0, 4).map(l => `<div><h4>${esc(l[1])}</h4><p>${esc(l[2])}</p></div>`).join('')}</div>
    </article>
    ${(paper.home || []).length ? `<h3>At home</h3>${paper.home.map(h => `<p>${esc(h.x)}</p>`).join('')}` : ''}
    <div class="row">${G.turn ? btn('every', `Every order from ${SE[G.turn.s].toLowerCase()}`) : ''}${G.hist.length > 1 ? btn('years', 'Centres by year') : ''}</div>`;
}

// Every order of the last season, country by country
function allOrders() {
  const t = G.turn;
  const fate = i => {
    const o = t.orders[i];
    if (t.by[i] >= 0) return ' <em class="hot">driven out</em>';
    if (t.ok[i] || o.k === 'H') return '';
    return o.k === 'M' ? ' <em>did not get in</em>' : ' <em>no effect</em>';
  };
  const country = p => {
    const lines = t.units.map((u, i) => u.p === p ? `<li>${esc(D.locName(u.l))} ${esc(otext(u, t.orders[i]))}${fate(i)}</li>` : '').join('');
    return lines && `<h4 style="--c:${P[p].col}">${P[p].short}</h4><ul>${lines}</ul>`;
  };
  return `<div class="all">${POWERS.map(country).join('')}</div>`;
}
const sheet = html => modal(`${html}<div class="row last">${btn('close', 'Back', '', 'main')}</div>`, 'wide');

/* ---------- supply centres by year ---------- */
function chart() {
  const years = G.hist, W = 360, H = 170, left = 26, right = W - 78, top = Math.max(10, ...years.flatMap(h => h.n));
  const x = i => left + i * (right - left) / Math.max(1, years.length - 1), y = n => H - 18 - n * (H - 34) / top;
  const now = years[years.length - 1].n;
  const grid = [0, 5, 10, 15].filter(n => n <= top).map(n => `<path d="M24 ${y(n)}H${right + 4}" stroke="#d9d3cc"/><text x="18" y="${y(n) + 4}" text-anchor="end">${n}</text>`).join('');
  const dates = years.map((h, i) => years.length < 9 || i % 2 === 0 ? `<text x="${x(i)}" y="${H + 2}" text-anchor="middle">${i ? '’' + String(h.y).slice(2) : 'Start'}</text>` : '').join('');
  const lines = POWERS.map((p, i) => `<path d="M${years.map((h, j) => `${x(j).toFixed(1)} ${y(h.n[i]).toFixed(1)}`).join('L')}" fill="none" stroke="${P[p].col}" stroke-width="${p === me() ? 4 : 2.2}" stroke-linejoin="round"/>`).join('');
  // the names on the right, the largest first, pushed down where they would touch
  let last = -99;
  const names = POWERS.map((p, i) => ({ p, n: now[i] })).sort((a, b) => b.n - a.n).map(({ p, n }) => {
    last = Math.max(y(n), last + 13);
    return `<circle cx="${x(years.length - 1)}" cy="${y(n)}" r="3.500" fill="${P[p].col}"/><text x="${right + 8}" y="${last + 4}" style="fill:${P[p].dark};font-weight:${p === me() ? 700 : 500}">${P[p].short} ${n}</text>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H + 14}" role="img" aria-label="Supply centres by year. Now: ${POWERS.map((p, i) => `${P[p].short} ${now[i]}`).join(', ')}">${grid}${dates}${lines}${names}</svg>`;
}

/* ---------- the end ---------- */
const PLACE = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'last'];

// What happened, in a sentence or two. The title above it says what kind of minister you were.
function ending() {
  const e = G.end, m = me(), n = E.count(G.own, m), rank = Game.place(G, m), level = (e.share || []).filter(p => p !== m);
  const held = `${n} centre${n === 1 ? '' : 's'}`;
  if (e.how === 'solo') return e.who === m ? `Eighteen centres, seven governments, one signature that matters. ${P[m].name} rules the continent.` : `${Talk.LEAD[e.who].name} reached 18 centres. The rest of Europe is reading the terms.`;
  if (e.how === 'out') return `The last centre is gone. You are writing your memoirs in a rented room in ${m === 'E' ? 'Lisbon' : 'London'}.`;
  if (e.how === 'home') return e.x || 'The chamber voted at midnight. The war goes on without you, which is the insulting part.';
  if (e.how === 'peace') return `More than half of Europe signed, and the war ends as it stands. You leave the table with ${held}.`;
  return `The guns stop at the end of ${e.y}. ${rank === 1 && level.length ? `You share first place with ${Talk.list(level.map(sh))}` : `You finish ${PLACE[rank]}`}, with ${held}.`;
}

function over() {
  if (watching()) { Watch.over(); return; }
  const e = G.end, m = me(), n = E.count(G.own, m), rank = Game.place(G, m), t = Talk.title(G);
  Store.log({ id: G.id, at: Date.now(), me: m, how: e.how, won: e.who === m && e.how === 'solo', n, rank, y: e.y, level: G.level, title: t.title });
  const mood = e.how === 'out' || e.how === 'home' ? -1 : rank <= 2 ? 1 : 0;
  modal(`<div class="end"><span class="pic big">${Faces.face(m, mood)}</span><h2>${esc(t.title)}</h2><p>${esc(t.x)}</p><p>${esc(ending())}</p></div>
    ${archive()}
    <h3>Supply centres</h3>${chart()}
    <h3>Who they really were</h3><ul class="deals">${POWERS.filter(p => p !== m).map(really).join('')}</ul>
    <div class="row last">${btn('new', 'Play again', '', 'main big')}${btn('close', 'Look at the map')}</div>`, 'wide');
}

function really(p) {
  const r = G.rep[p], all = r.broke + r.kept, name = AI.TEMPER[G.temper[p]].name.toLowerCase();
  const kind = { opportunist: 'an opportunist', hawk: 'a hawk', schemer: 'a schemer', conciliator: 'a conciliator' }[name] || name; // the others say how somebody is: honourable, cautious, vindictive
  return `<li><span><b>${esc(Talk.LEAD[p].call)}</b> was ${kind}. ${all ? `Broke ${r.broke} of ${all} promises.` : 'No promise was put to the test.'}</span></li>`;
}

// Up to three cards, face down. Each shows its question; a tap turns it over.
function archive() {
  const cards = Talk.archive ? Talk.archive(G) : [];
  return cards.length ? `<h3>The archive opens</h3><div class="archive">${cards.map((c, i) => btn('turn', `<b>${esc(c.title)}</b><span hidden>${esc(c.x)}</span>`, i, '', 'aria-expanded="false"')).join('')}</div>` : '';
}
function turnCard(i) {
  const card = document.querySelectorAll('.archive button')[+i];
  card.classList.add('open');
  card.setAttribute('aria-expanded', 'true');
  card.lastElementChild.hidden = false;
}

/* ---------- the shelf ---------- */
// The best game with each country so far: a win, then the place, then the centres
const better = (a, b) => (b.won ? 1 : 0) - (a.won ? 1 : 0) || (a.how === 'out' || a.how === 'home' ? 9 : a.rank) - (b.how === 'out' || b.how === 'home' ? 9 : b.rank) || b.n - a.n;
function shelf() {
  const games = Store.record;
  if (!games.length) return '';
  return `<h3>Your record</h3><p class="dim">${games.length} game${games.length === 1 ? '' : 's'} finished.</p><ul class="shelf">${POWERS.map(p => {
    const best = games.filter(g => g.me === p).sort(better)[0], face = `<span class="pic" style="--c:${P[p].col}">${Faces.face(p, best ? .5 : -.2)}</span>`;
    return `<li class="${best ? '' : 'none'}">${face}<span><b>${P[p].short}</b><small>${best ? `${esc(best.title || `Finished ${PLACE[best.rank]}`)}, ${best.n} centre${best.n === 1 ? '' : 's'}` : 'Not played yet'}</small></span></li>`;
  }).join('')}</ul>`;
}

Object.assign(self, { paperTab, allOrders, sheet, chart, over, turnCard, shelf });
})();

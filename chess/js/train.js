// Puzzles, your own mistakes, the loose-piece drill, the opening guide and its trainer.
(function (root) {
'use strict';
const C = root.Core, Store = root.Store, Coach = root.Coach, U = root.UI, { h, fill, btn, go, s1 } = U, V = root.Views = root.Views || {};
const nice = t => { const x = Coach.THEME[t] || t; return x[0].toUpperCase() + x.slice(1); };
const wait = el => fill(el, h('p.mut', 'Loading puzzles…')), failed = el => fill(el, h('div.say.no', h('p', 'The puzzles could not be loaded. Check your connection and reload the page.')));

/* ---------- a run of puzzles: rated mix, one theme, a stage test or the placement ---------- */
// o: {title, back, n, need, test, rated, themes, next(used), after(ok), finish(ok, n, box)}
root.Session = (el, o) => {
  let sv = null, off = false, used = [], i = 0, good = 0, gone = false, cur = null, tried = 0; const S = U.stage({ label: 'Puzzle board' }), dots = o.n ? h('div.steps', { role: 'img' }) : null, marks = [];
  const info = h('span.num'), body = h('div.sec', { 'aria-live': 'polite' }), nav = h('div.acts'), extra = h('div');
  wait(el); const setInfo = () => info.textContent = o.test ? `${good} right` : o.rated ? `Puzzle rating ${Math.round(Store.s.puz.n || Store.s.puz.r ? Store.s.puz.r : U.level())}` : `${good} of ${i} right`;
  const dot = () => dots && (dots.setAttribute('aria-label', `${i} of ${o.n} done, ${good} right`), dots.replaceChildren(...[...Array(o.n)].map((_, j) => h('i' + (marks[j] ? '.d' : j === i ? '.c' : ''), marks[j] === 0 ? { style: 'background:var(--red)' } : null))));
  const next = () => {
    if (off) return; if (sv) sv.stop(); fill(extra); if (o.n && i >= o.n) { dot(); S.b.listen(null); S.el.firstChild.hidden = true; fill(nav); const box = h('div.sec'); fill(body, box); o.finish(good, o.n, box); return; }
    const p = cur = o.next(used); if (!p) { S.b.listen(null); fill(body, h('p', 'No more puzzles here for now.')); fill(nav, h('a.btn', { href: '#puzzles' }, 'All puzzles')); return; }
    used.push(p[0]); gone = false; tried = 0; const q = U.fromPuzzle(p), who = q.side === 'w' ? 'White' : 'Black'; S.b.flip(q.side); dot(); setInfo(); fill(body, h('p.q', `${who} to move`), h('p.mut', p[4].includes('mateIn') && !o.test && o.themes ? 'Find the checkmate.' : 'Find the best move. The last move of your opponent is highlighted.'));
    let hn = 0; const hb = btn('Hint', () => { miss(); sv.hint(++hn); }, 'bare'), sb = btn('Show the answer', () => { miss(); hb.disabled = sb.disabled = true; sv.show(); }, 'bare'); fill(nav, o.test ? btn('Skip', () => { miss(); done(false); }, 'bare') : [hb, sb]);
    sv = new U.Solver(S.b, q, { done: clean => done(clean && !gone), right: () => fill(body, h('div.say.ok', h('p', 'Right. Keep going.'))), wrong: (m, t, s) => wrong(m, s) });
  };
  const miss = () => { gone = true; if (sv) sv.fail(); };
  const wrong = async (m, s) => {
    miss(); if (o.test) { S.b.listen(null); s.stop(); return done(false); } const P0 = C.clone(s.P), sn = C.san(P0, m), at = s; fill(body, h('div.say.no', h('p', `${sn} is not it.`))); if (++tried > 4) return;
    try { const r = await Coach.analyze({ fen: C.toFen(P0), moves: [C.uci(m)], ms: 260 }, 'puz'); if (off || sv !== at || !r.lines.length) return; const Q = C.play(P0, C.uci(m)); fill(body, h('div.say.no', h('p', `${sn} is not it. They answer ${C.lineText(Q, r.lines[0].pv.slice(0, 3))}.`), h('p.small', 'Try again, or ask for a hint.'))); } catch (e) { }
  };
  const done = ok => {
    if (off) return; const p = cur, all = p[2].split(' '), P1 = C.play(C.fromFen(p[1]), all[0]); i++; marks.push(ok ? 1 : 0); if (ok) good++; U.notePuzzle(p, ok); Store.today('z'); let d = 0; if (o.rated) d = U.rate('puz', p[3], ok ? 1 : 0); if (o.after) o.after(ok); setInfo(); dot();
    if (o.test && o.n) { fill(body, h('div.say.' + (ok ? 'ok' : 'no'), h('p', ok ? 'Right.' : 'Not this time.'), h('p.line', C.lineText(P1, all.slice(1))))); }
    else fill(body, h('div.say.' + (ok ? 'ok' : 'note'), h('h2', ok ? 'Solved' : 'Here is the idea'), h('p.line', C.lineText(P1, all.slice(1))), h('div.tags', U.themesOf(p).filter(t => Coach.THEME[t] && !['mate', 'middlegame', 'opening', 'endgame'].includes(t)).map(t => h('span.tag', nice(t)))), h('p.small.mut', `Puzzle rated ${p[3]}.` + (o.rated ? ` Your puzzle rating: ${d >= 0 ? '+' : '−'}${Math.abs(d)}.` : ''))));
    const nb = btn(o.n && i >= o.n ? 'See the result' : 'Next puzzle', next, 'go'); fill(nav, nb, o.rated || o.themes ? h('a.btn', { href: '#today' }, 'Stop for now') : null); nb.focus({ preventScroll: true });
    if (!o.test) root.AskBox(extra, () => ({ facts: `Chess puzzle. Position (FEN): ${C.toFen(P1)}\n${U.toMove(P1)}. The only winning line, checked by an engine: ${C.lineText(P1, all.slice(1))}. Themes: ${U.themesOf(p).map(t => Coach.THEME[t]).filter(Boolean).join(', ')}.` }), ['Why does this work?', 'How could I have spotted it?']);
  };
  U.loadPuzzles().then(() => { if (off) return; fill(el, h('div.crumb', h('a', { href: '#' + (o.back || 'puzzles') }, 'Back'), info), h('h1', { style: 'margin-bottom:14px' }, o.title), S.el); fill(S.panel, dots, body, nav, extra); next(); }, () => failed(el));
  return () => { off = true; if (sv) sv.stop(); Coach.eng.drop('puz'); };
};
const mixR = () => Store.s.puz.r || U.level();
V['puzzles-mix'] = el => { let n = 0; return root.Session(el, { title: 'Your puzzle mix', back: 'today', rated: true, next: used => { const w = root.Learn.weakest(3), st = root.Learn.current(), pool = ++n % 3 === 0 && w.length ? [w[Math.random() * w.length | 0][0]] : n % 3 === 1 && st ? st.lessons.flatMap(l => l.th) : null, r = mixR() + (Math.random() * 260 - 150); return U.choosePuzzles({ r, themes: pool, skip: used, lo: r - 320, hi: r + 320 })[0] || U.choosePuzzles({ r, skip: used })[0]; } }); };
V['puzzles-theme'] = (el, t) => { if (!Coach.THEME[t]) return go('puzzles'); return root.Session(el, { title: nice(t), themes: [t], next: used => { const a = Store.s.themes[t], base = mixR() - 80 + (a && a[1] > 5 ? (a[0] / a[1] - .7) * 500 : 0); return U.choosePuzzles({ r: base, themes: [t], skip: used })[0]; } }); };

/* ---------- the puzzle page ---------- */
const GROUPS = [['Winning material', ['hangingPiece', 'fork', 'pin', 'skewer', 'discoveredAttack', 'doubleCheck', 'trappedPiece', 'xRayAttack']], ['Making it work', ['capturingDefender', 'deflection', 'attraction', 'sacrifice', 'intermezzo', 'clearance', 'interference', 'quietMove', 'defensiveMove']], ['Checkmate and attack', ['mateIn1', 'mateIn2', 'mateIn3', 'backRankMate', 'smotheredMate', 'namedMate', 'kingsideAttack', 'exposedKing']], ['Endings', ['pawnEndgame', 'rookEndgame', 'minorEndgame', 'queenEndgame', 'advancedPawn', 'promotion', 'zugzwang']]];
V.puzzles = el => {
  wait(el); let off = false; U.loadPuzzles().then(() => {
    if (off) return; const s = Store.s, due = U.dueCards(s.deck).length, deck = Object.values(s.deck).filter(c => !c.off).length, cnt = {}; for (const t of Object.keys(Coach.THEME)) cnt[t] = 0; for (const id of root.UI.all()) for (const t of U.themesOf(id)) if (t in cnt) cnt[t]++;
    fill(el, h('div.pg', h('div.head', h('h1', 'Puzzles'), h('p.mut', 'Look at every check, capture and threat, and see the whole line before you move. Guessing teaches you nothing.')),
      h('div.cols', h('div.card', h('h2', 'Your mix'), h('p', 'Matched to your level, with extra helpings of what you miss.'), h('p.mut.num', `Puzzle rating ${Math.round(mixR())}. ${(s.days[Store.day()] || {}).z || 0} solved today.`), h('a.btn.go', { href: '#puzzles-mix' }, 'Start')),
        h('div.card', h('h2', 'Your mistakes'), h('p', 'Positions from your own games where you went wrong. They come back until you get them right.'), h('p.mut', deck ? `${due} ready now, ${deck} in the deck.` : 'Review a game to fill this deck.'), h('a.btn', { href: deck ? '#puzzles-mistakes' : '#play' }, deck ? 'Practise' : 'Play a game')),
        h('div.card', h('h2', 'Loose pieces'), h('p', 'One minute. Spot what can be taken. The fastest way to stop losing pieces.'), h('p.mut', s.vision.best ? `Your best: ${s.vision.best} in a minute.` : 'No score yet.'), h('a.btn', { href: '#puzzles-vision' }, 'Start'))),
      GROUPS.map(([g, ts]) => h('div.sec', h('h2', g), h('table', h('thead', h('tr', h('th', 'Theme'), h('th', { style: 'width:34%' }, 'First-try success'), h('th.n', 'Puzzles'))), h('tbody', ts.filter(t => cnt[t] > 4).map(t => { const a = s.themes[t], p = a && a[1] >= 1 ? Math.round(a[0] / a[1] * 100) : null; return h('tr', h('td', h('a', { href: '#puzzles-theme-' + t }, nice(t))), h('td', p === null ? h('span.mut', 'Not tried') : h('div.pct', { style: 'grid-template-columns:1fr 3.2em' }, h('div.meter', { 'aria-hidden': 'true' }, h('i', { style: `width:${p}%` })), h('span.num', p + '%'))), h('td.n', String(cnt[t]))); }))))),
      h('p.small.mut', `${U.count.toLocaleString()} puzzles from real games, chosen from the free Lichess collection. Their ratings come from the people who tried them.`)));
  }, () => failed(el)); return () => { off = true; };
};

/* ---------- your mistakes, brought back at growing gaps ---------- */
V['puzzles-mistakes'] = el => {
  let q = U.dueCards(Store.s.deck).map(x => x[0]), sv = null, off = false; const n0 = q.length, S = U.stage({ label: 'Position from your game' }), body = h('div.sec', { 'aria-live': 'polite' }), nav = h('div.acts'); let done = 0;
  const all = () => Object.entries(Store.s.deck).filter(([, c]) => !c.off); fill(el, h('div.crumb', h('a', { href: '#puzzles' }, 'Puzzles')), h('h1', { style: 'margin-bottom:14px' }, 'Your mistakes'), S.el); fill(S.panel, body, nav);
  const next = () => {
    if (off) return; if (sv) sv.stop(); if (!q.length) { S.b.listen(null); S.el.firstChild.hidden = true; const later = all().filter(([, c]) => c.due > Date.now()); fill(body, h('div.say', h('h2', n0 ? 'All done for now' : 'Nothing is due'), h('p', later.length ? `${s1(later.length, 'position')} will come back later. The next one is ready ${new Date(Math.min(...later.map(([, c]) => c.due))).toLocaleString(undefined, { weekday: 'long', hour: 'numeric', minute: '2-digit' })}.` : 'Review your games to add positions here.'))); fill(nav, h('a.btn.go', { href: '#today' }, 'Today'), later.length ? btn('Practise early', () => { q = later.map(x => x[0]).slice(0, 10); S.el.firstChild.hidden = false; next(); }) : null); return; }
    const id = q.shift(), c = Store.s.deck[id]; if (!c) return next(); const P = C.fromFen(c.f); S.b.flip(P.t); let first = true, hn = 0; fill(body, h('p.q', 'You went wrong here. What is better?'), h('p.mut', `${c.src}. You played ${C.san(P, C.find(P, c.pl))}. ${U.toMove(P)}.`));
    const score = ok => { const n = U.schedule(Store.s.deck[id], ok); if (ok && n.iv >= 60 && n.n > 4) n.off = 1; Store.edit(s => { s.deck[id] = n; }); Store.today('m'); done++; };
    const end = ok => { score(ok); if (!ok && !q.includes(id)) q.push(id); const n = Store.s.deck[id]; fill(body, h('div.say.' + (ok ? 'ok' : 'note'), h('p.q', `${C.san(P, C.find(P, c.m[0]))} was the move.`), h('p', c.why), h('p.small.mut', n.off ? 'You know this one now, so it leaves the deck.' : ok ? `Back in ${s1(n.iv, 'day')}.` : 'It will come back in this session.'))); fill(nav, btn(q.length ? 'Next' : 'Finish', next, 'go'), btn('Remove this one', () => { Store.edit(s => { s.deck[id].off = 1; s.deck[id].ts = Date.now(); }); q = q.filter(x => x !== id); next(); }, 'bare')); nav.firstChild.focus({ preventScroll: true }); };
    fill(nav, btn('Hint', () => { first = false; sv.hint(++hn); }, 'bare'), btn('Show the answer', () => { first = false; sv.show(); }, 'bare'));
    sv = new U.Solver(S.b, { fen: c.f, sol: [[...c.m, ...(c.alt || [])]] }, { done: clean => end(clean && first), wrong: (m, t, s) => { s.fail(); first = false; fill(body, h('div.say.no', h('p', C.uci(m) === c.pl ? 'That is the move from the game. Look for something better.' : `${C.san(s.P, m)} is not the best here. Try again.`))); } });
  }; next(); return () => { off = true; if (sv) sv.stop(); };
};

/* ---------- loose pieces against the clock ---------- */
V['puzzles-vision'] = el => {
  let off = false, tick = 0; const S = U.stage({ label: 'Loose-piece board' }), body = h('div.sec', { 'aria-live': 'polite' }), nav = h('div.acts'), clk = h('span.clock', '60'), pts = h('span.num', '0 found'); wait(el);
  U.loadPuzzles().then(() => {
    if (off) return; fill(el, h('div.crumb', h('a', { href: '#puzzles' }, 'Puzzles')), h('h1', { style: 'margin-bottom:14px' }, 'Loose pieces'), S.el); fill(S.over, h('div.bar', pts, clk)); fill(S.panel, body, nav); const pool = U.all(); S.b.set(C.fromFen(pool[pool.length >> 1][1]), null, true);
    const intro = () => { fill(body, h('div.say', h('p', 'Each position asks what one side can win right now. Tap a piece that can be taken for free, or for something cheaper. If there is none, press "Nothing is loose".'), h('p', 'A wrong answer costs three seconds.'))); fill(nav, btn('Start the minute', run, 'go')); };
    const run = () => {
      let score = 0, t = 60, hurt = 0; const started = Date.now(); const upd = () => { t = Math.max(0, 60 - (Date.now() - started) / 1000 - hurt); clk.textContent = Math.ceil(t); clk.classList.toggle('low', t < 10); if (t <= 0) stop(); };
      const stop = () => { clearInterval(tick); tick = 0; S.b.listen(null); const best = Store.s.vision.best || 0; Store.edit(s => { s.vision = { best: Math.max(best, score), ts: Date.now() }; }); Store.today('v'); fill(body, h('div.say.ok', h('h2', `${score} in a minute`), h('p', score > best ? 'A new best.' : `Your best is ${best}.`), h('p.mut', 'Under 8, do this daily. Above 15, you are seeing loose pieces without searching.'))); fill(nav, btn('Again', run, 'go'), h('a.btn', { href: '#today' }, 'Done')); };
      const ask = () => {
        let P, side, L; for (let k = 0; k < 40; k++) { const p = pool[Math.random() * pool.length | 0]; P = C.fromFen(p[1]); if (Math.random() < .6) C.make(P, C.find(P, p[2].split(' ')[0])); if (C.inCheck(P)) continue; side = P.t; L = C.loose(P, C.other(side)); if (L.length || Math.random() < .3) break; }
        const w = side === 'w' ? 'White' : 'Black'; S.b.set(P, null, true); S.b.flip(side); fill(body, h('p.q', `What can ${w} take?`), h('p.mut', `${w} is at the bottom, and it is ${w}'s move.`)); const no = ok => { S.b.mark(Object.fromEntries(L.map(x => [x.sq, 'good']))); if (ok) { score++; pts.textContent = score + ' found'; } else hurt += 3; S.b.listen(null); setTimeout(() => { if (!off && tick) ask(); }, ok ? 350 : 1100); };
        fill(nav, btn('Nothing is loose', () => { if (!L.length) no(true); else { S.b.shake(); no(false); } })); S.b.listen({ mode: 'tap', on: s => { if (L.some(x => x.sq === s)) no(true); else if (P.b[s] && C.colr(P.b[s]) !== side) { S.b.shake(); no(false); } } });
      }; pts.textContent = '0 found'; clearInterval(tick); tick = setInterval(upd, 200); ask();
    }; intro();
  }, () => failed(el)); return () => { off = true; clearInterval(tick); };
};

/* ---------- openings ---------- */
const OP = () => root.Openings.OP, OG = () => root.Openings.OG; const LV = ['Beginner friendly', 'Intermediate', 'Advanced'];
const REC = [['white', 'As White', ['italian', 'london']], ['e4', 'As Black against 1.e4', ['italian', 'caro', 'scandi']], ['d4', 'As Black against 1.d4', ['qgd', 'slav']]];
const cap = t => t[0].toUpperCase() + t.slice(1), us = t => t.replace(/\bcenter/g, 'centre').replace(/\bCenter/g, 'Centre');
V.openings = (el, k) => {
  if (k && OP()[k]) return opening(el, k); const s = Store.s, due = U.dueCards(s.rep), mine = Object.keys(s.rep).filter(x => !s.rep[x].off);
  const list = h('div.cols'), sel = h('select', { onchange: () => draw(), 'aria-label': 'Difficulty' }, h('option', { value: '' }, 'All levels'), [...new Set(Object.values(OG()).map(o => o.lv))].map(v => h('option', { value: v }, v)));
  const draw = () => fill(list, Object.keys(OP()).filter(x => !sel.value || OG()[x].lv === sel.value).map(x => h('a.card', { href: '#openings-' + x }, h('h3', OP()[x].name), h('p.small.mut', `${OG()[x].lv}. ${OG()[x].ty}.`), h('p.small', us(OG()[x].idea))))); draw();
  const nm = id => { const [a, c] = id.split('/'); return `${OP()[a].name}, as ${c === 'w' ? 'White' : 'Black'}`; };
  fill(el, h('div.pg', h('div.head', h('h1', 'Openings'), h('p.mut', 'You need one opening as White and one answer to each of 1.e4 and 1.d4. Learn the ideas first, then let the trainer make the moves stick.')),
    mine.length ? h('div.sec', h('h2', 'Your repertoire'), h('div.list', mine.map(id => { const c = s.rep[id]; return h('div.lsn', h('span.box', c.due > Date.now() ? '✓' : ''), h('div', h('h3', nm(id)), h('p.small.mut', c.due <= Date.now() ? 'Due for practice' : `Next practice ${new Date(c.due).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}`)), h('a.btn' + (c.due <= Date.now() ? '.go' : ''), { href: '#train-' + id.replace('/', '-') }, 'Practise')); }))) : h('div.sec', h('h2', 'A simple start'), h('div.cols', REC.map(([, t, ks]) => h('div.card', h('h3', t), ks.map(x => h('a', { href: '#openings-' + x }, OP()[x].name)))))),
    h('div.sec', h('div.crumb', { style: 'margin:0' }, h('h2', `All ${Object.keys(OP()).length} openings`), sel), list)));
};
function opening(el, k) {
  const o = OP()[k], g = OG()[k], S = U.stage({ label: o.name }), P0 = C.startPos(), pos = [P0], ms = []; let P = C.clone(P0); for (const [u] of o.m) { const m = C.find(P, u); ms.push(m); C.make(P, m); pos.push(C.clone(P)); } let i = 0; const txt = h('div.say', { 'aria-live': 'polite' }), mv = h('div.moves');
  const show = n => { i = Math.max(0, Math.min(o.m.length, n)); S.b.set(pos[i], ms[i - 1]); fill(txt, i ? [h('p.q', `${Math.ceil(i / 2)}${i % 2 ? '.' : '…'}${C.san(pos[i - 1], ms[i - 1])}`), h('p', us(o.m[i - 1][1]))] : [h('p.q', o.name), h('p', cap(us(o.blurb)))]); mv.querySelectorAll('button').forEach((b, j) => b.toggleAttribute('aria-current', j === i - 1)); bk.disabled = !i; fw.disabled = i === o.m.length; };
  ms.forEach((m, j) => { if (j % 2 === 0) mv.append(h('span', j / 2 + 1 + '.')); mv.append(h('button', { type: 'button', onclick: () => show(j + 1) }, C.san(pos[j], m))); }); const bk = btn('◀ Back', () => show(i - 1)), fw = btn('Next ▶', () => show(i + 1), 'go'); fill(S.under, h('div.acts', bk, fw, btn('Flip', () => S.b.flip(), 'bare')));
  const train = c => { const id = k + '/' + c; Store.edit(s => { if (!s.rep[id] || s.rep[id].off) s.rep[id] = { iv: 0, due: Date.now(), ts: Date.now(), n: 0 }; }); go('train-' + k + '-' + c); };
  fill(el, h('div.crumb', h('a', { href: '#openings' }, 'All openings')), h('h1', { style: 'margin-bottom:14px' }, o.name), S.el); fill(S.panel, txt, mv, h('div.sec', h('div', h('h3', 'The idea'), h('p', us(g.idea))), h('div', h('h3', 'White\'s plan'), h('p', us(g.w))), h('div', h('h3', 'Black\'s plan'), h('p', us(g.b))), h('div', h('h3', 'Watch out'), h('p', us(g.trap)))), h('div.sec', h('h3', 'Make it yours'), h('div.acts', btn('Train as White', () => train('w')), btn('Train as Black', () => train('b')), btn('Play it', () => { root.Prefs({ book: k }); go('play'); }), btn('Watch two computers play it', () => { root.Prefs({ wbook: k }); go('watch'); }))));
  const key = e => { if (e.target.closest('input,select,textarea,.board')) return; if (e.key === 'ArrowRight') show(i + 1); if (e.key === 'ArrowLeft') show(i - 1); }; addEventListener('keydown', key); show(0); return () => removeEventListener('keydown', key);
}
V.train = (el, arg) => { // play one side of a line from memory
  const c = arg.slice(-1), k = arg.slice(0, -2), o = OP()[k]; if (!o || !'wb'.includes(c)) return go('openings'); const id = k + '/' + c, S = U.stage({ label: 'Opening trainer' }), body = h('div.sec', { 'aria-live': 'polite' }), nav = h('div.acts'); let off = false, t = 0, i, P, slips, last;
  fill(el, h('div.crumb', h('a', { href: '#openings-' + k }, o.name), h('a', { href: '#openings' }, 'All openings')), h('h1', { style: 'margin-bottom:14px' }, `${o.name}, as ${c === 'w' ? 'White' : 'Black'}`), S.el); fill(S.panel, body, nav); S.b.flip(c);
  const run = () => { i = 0; slips = 0; P = C.startPos(); last = null; S.b.set(P, null, true); fill(body, h('p.q', 'Play the line from memory'), h('p.mut', 'The other side answers for you.')); step(); };
  const step = () => {
    if (off) return; if (i >= o.m.length || (i === o.m.length - 1 && P.t !== c)) return end(); if (P.t !== c) { S.b.listen(null); t = setTimeout(() => { if (off) return; play(); step(); }, 650); return; }
    let miss = 0; fill(nav, btn('Show me', () => { slips++; reveal(); }, 'bare')); S.b.listen({ mode: 'move', side: c, on: m => { if (C.uci(m) === o.m[i][0]) { play(); S.b.mark({ [m.t]: 'good' }); step(); } else { S.b.set(P, last, true); S.b.shake(); if (!miss++) slips++; const want = C.find(P, o.m[i][0]); if (miss > 1) reveal(); else fill(body, h('div.say.no', h('p', `Not in this line. Think about the ${C.NAME[C.lo(want.p)]}.`), h('p.small', 'Your move may be fine in a real game. Here we practise one line.'))); } } });
  };
  const reveal = () => { const u = o.m[i][0]; S.b.arrows([{ f: C.sqi(u.slice(0, 2)), t: C.sqi(u.slice(2, 4)), c: 'good' }]); fill(body, h('div.say.note', h('p', us(o.m[i][1])))); };
  const play = () => { const m = C.find(P, o.m[i][0]), sn = C.san(P, m), n = Math.floor(i / 2) + 1, w = P.t === 'w'; C.make(P, m); last = m; S.b.set(P, m); fill(body, h('div.say', h('p.q', `${n}${w ? '.' : '…'}${sn}`), h('p', us(o.m[i][1])))); i++; };
  const end = () => { S.b.listen(null); const ok = slips === 0; Store.edit(s => { s.rep[id] = U.schedule(s.rep[id] || { iv: 0 }, ok); }); Store.today('o'); const n = Store.s.rep[id]; body.append(h('div.say.' + (ok ? 'ok' : 'note'), h('h2', ok ? 'No slips' : s1(slips, 'slip')), h('p', ok ? `Back in ${s1(n.iv, 'day')}.` : 'Run it once more while it is fresh.'), h('p', us(OG()[k][c]))));
    fill(nav, btn(ok ? 'Once more' : 'Try again', run, ok ? '' : 'go'), btn('Play it against a computer', () => { root.Prefs({ book: k, me: c }); go('play'); }, ok ? 'go' : ''), btn('Remove from my repertoire', () => { Store.edit(s => { s.rep[id].off = 1; s.rep[id].ts = Date.now(); }); go('openings'); }, 'bare')); };
  run(); return () => { off = true; clearTimeout(t); };
};
root.Prefs = o => { if (o) Store.edit(s => { s.set = { ...s.set, ...o, ts: Date.now() }; }); return Store.s.set; };
})(self);

// Today, the six stages, lessons, endgame drills, stage tests and the first-time setup.
(function (root) {
'use strict';
const C = root.Core, Store = root.Store, Coach = root.Coach, U = root.UI, { h, fill, btn, go, s1 } = U, V = root.Views = root.Views || {};
const lessons = () => root.Stages.flatMap(s => s.lessons), lesson = id => lessons().find(l => l.id === id), stageOf = id => root.Stages.find(s => s.lessons.some(l => l.id === id));
const passed = s => !!(Store.s.tests[s.n] && Store.s.tests[s.n].ok) || U.level() >= s.to;
const current = () => root.Stages.find(s => !passed(s)) || null;
const isDone = id => !!(Store.s.lessons[id] && Store.s.lessons[id].done);
const nextLesson = () => { const s = current() || root.Stages[5], l = s.lessons.find(l => !isDone(l.id)); if (l) return l; const later = root.Stages.filter(x => x.n > s.n).flatMap(x => x.lessons).find(l => !isDone(l.id)); return later || null; };
const PIC = p => root.Pieces.svg(p);
const LEVELS = [...Array(17)].map((_, i) => 400 + i * 100), near = r => Math.max(400, Math.min(2000, Math.round(r / 100) * 100));

/* ---------- the climb: one file of the board, a stage on every rank ---------- */
function climb(slim) {
  const cur = current(), at = cur ? cur.n : 7, L = [];
  L.push(h('li' + (at === 7 ? '.here' : ''), h('div.cs', { html: '<b>8</b>' + (at === 7 ? PIC('Q') : '') }), h('div.ct', h('h3', '1800 and up'), h('p.small.mut', 'The pawn becomes a queen.'))));
  for (const s of [...root.Stages].reverse()) { const n = s.lessons.filter(l => isDone(l.id)).length; L.push(h('li' + (s.n === at ? '.here' : s.n < at ? '.past' : ''), h('div.cs', { html: `<b>${s.n + 1}</b>` + (s.n === at ? PIC('P') : '') }), h('a.ct', { href: '#learn-' + s.n }, h('h3', `${s.from} to ${s.to}`), slim ? null : h('p', s.name), slim ? h('p.small', s.name) : h('p.small.mut', `${n} of ${s.lessons.length} lessons done`)))); }
  return h('ol.climb' + (slim ? '.slim' : ''), { 'aria-label': 'Your climb from 600 to 1800' }, L);
}

/* ---------- today ---------- */
const TARGET = [10, 15, 15, 20, 20, 25];
function weakest(n = 1) { const T = Store.s.themes, a = Object.entries(T).filter(([k, v]) => v[1] >= 4 && !['opening', 'middlegame', 'endgame', 'mate'].includes(k)).map(([k, v]) => [k, v[0] / v[1], v[1]]).filter(x => x[1] < .7).sort((a, b) => a[1] - b[1]); return a.slice(0, n); }
function causes() { const o = {}; for (const g of Store.games.slice(0, 15)) if (g.rev) for (const k in g.rev.causes) o[k] = (o[k] || 0) + g.rev.causes[k]; return Object.entries(o).sort((a, b) => b[1] - a[1]); }
function plan() {
  const s = Store.s, d = s.days[Store.day()] || {}, st = current() || root.Stages[5], due = U.dueCards(s.deck).length, T = [], tgt = TARGET[st.n - 1], l = nextLesson(), week = [...Array(7)].map((_, i) => s.days[Store.day(Date.now() - i * 864e5)] || {}), sum = k => week.reduce((a, x) => a + (x[k] || 0), 0);
  if (due || d.m) T.push({ t: 'Fix your own mistakes', p: due ? `${s1(due, 'position')} from your games ${due === 1 ? 'is' : 'are'} ready to try again.` : 'All caught up for today.', done: !due, go: 'puzzles-mistakes', b: 'Start' });
  const z = d.z || 0, w = weakest()[0]; T.push({ t: `Solve ${tgt} puzzles`, p: z ? `${Math.min(z, tgt)} of ${tgt} done.` : w ? `The mix leans toward ${plural(Coach.THEME[w[0]])}, your weakest pattern right now.` : 'Take your time. Find the whole line before you move.', done: z >= tgt, go: 'puzzles-mix', b: z ? 'Continue' : 'Start', m: z / tgt });
  if (l) T.push({ t: `Lesson: ${l.title}`, p: d.l ? 'One lesson finished today. Another is optional.' : `${l.min} minutes. ${l.why}`, done: !!d.l, go: 'lesson-' + l.id, b: Store.s.lessons[l.id] && Store.s.lessons[l.id].card ? 'Continue' : 'Start' });
  const live = Store.live.get(), un = Store.games.find(g => g.me && !g.rev && !g.watch && Date.now() - g.ts < 4 * 864e5);
  if (live && live.moves && live.moves.length) T.push({ t: 'Finish your game', p: `You are ${live.me === 'w' ? 'White' : 'Black'} against ${Coach.STYLE[live.style].name}, ${live.vs}.`, go: 'play-game', b: 'Resume' });
  else if (un) T.push({ t: 'Review your last game', p: `${un.name}. Find the moment it turned.`, go: 'play-review-' + un.id, b: 'Review' });
  else T.push({ t: 'Play one slow game', p: d.g ? 'Done for today. Play another if you like.' : `A good opponent for you today is rated ${near(U.level() + (sum('g') % 2 ? 100 : 0))}.`, done: !!d.g, go: 'play', b: 'Play' });
  const rep = U.dueCards(s.rep).length; if (rep) T.push({ t: 'Refresh an opening', p: `${s1(rep, 'line')} due for practice.`, go: 'openings', b: 'Practise' });
  else if (!sum('d')) { const dr = st.drills.map(lesson).find(l => !(s.drills[l.id] && s.drills[l.id].ok)) || lesson(st.drills[0]); if (dr) T.push({ t: `Endgame drill: ${dr.title}`, p: 'Once a week, play a basic ending out against the computer.', go: 'drill-' + dr.id, b: 'Start' }); }
  return T;
}
const plural = t => ({ 'loose piece': 'loose pieces', 'removing the defender': 'removing the defender', 'mate in one': 'checkmates in one', 'mate in two': 'checkmates in two', 'mate in three': 'checkmates in three', 'forcing checks': 'forcing checks', 'clearing the way': 'clearing the way', zugzwang: 'zugzwang', 'bishop or knight ending': 'bishop and knight endings', promotion: 'pawn promotion', 'back-row mate': 'back-row mates', 'smothered mate': 'smothered mates' }[t] || t + 's');
V.today = el => {
  if (!Store.s.start) return V.start(el); const st = current(), r = U.level(), T = plan(), left = T.filter(t => !t.done).length, cs = causes()[0], c = st && ready(st);
  fill(el, h('div.two', h('div.pg', h('div.head', h('h1', left ? 'Today\'s training' : 'Done for today'), h('p.mut', st ? `Stage ${st.n}: ${st.name}. ${left ? 'Do these in order, or pick the ones you have time for.' : 'Rest helps it stick. Come back tomorrow.'}` : 'You have reached 1800 here. Test yourself against people now, and keep the routine.')),
    h('div', T.map(t => h('div.task' + (t.done ? '.done' : ''), h('span.box', { 'aria-label': t.done ? 'Done' : 'To do', role: 'img' }, t.done ? '✓' : ''), h('div', h('h3', t.t), h('p.mut', t.p), t.m ? h('div.meter', { style: 'margin-top:8px;max-width:260px' }, h('i', { style: `width:${Math.min(100, t.m * 100)}%` })) : null), h('a.btn' + (!t.done && t === T.find(x => !x.done) ? '.go' : ''), { href: '#' + t.go }, t.b)))),
    c ? h('div.say.note', h('h3', `Ready for the stage ${st.n} test?`), h('p', `${st.test.n} puzzles, no hints. Get ${st.test.need} right first time and you move up.`), h('a.btn', { href: '#test-' + st.n }, 'Take the test')) : null,
    cs ? h('div.sec', h('h2', 'What costs you the most'), h('p', `${Coach.CAUSE[cs[0]][0]}: ${s1(cs[1], 'time')} in your recent games. `, h('a', { href: '#lesson-' + Coach.CAUSE[cs[0]][1] }, `Revisit "${lesson(Coach.CAUSE[cs[0]][1]).title}"`), '.')) : null,
    st ? h('div.sec', h('h2', 'Habits for this stage'), h('ul.flow', st.habits.map(x => h('li', x))), h('p.mut', 'A good week: ' + st.week + '.')) : null),
    h('aside.sec', h('div', h('h2', String(r)), h('p.mut', Store.s.play.n ? `Your playing level, after ${s1(Store.s.play.n, 'rated game')}` : 'Your starting level')), climb(true))));
};
const ready = st => st.lessons.filter(l => isDone(l.id)).length >= Math.ceil(st.lessons.length * .75) || U.level() >= st.to - 40;

/* ---------- first visit ---------- */
V.start = el => {
  const conv = (r, src) => src === 'li' ? Math.round((1.15 * r - 560) / 10) * 10 : r; let src = 'cc';
  const num = h('input', { type: 'number', min: 100, max: 2600, value: 600, id: 'rt', inputmode: 'numeric', style: 'width:8em' }), set = (r, how) => { Store.edit(s => { s.start = { r: Math.max(400, Math.min(2000, Math.round(r))), ts: Date.now() }; s.how = how; s.puz = { r: s.start.r, n: 0, ts: Date.now() }; s.hist.push([Date.now(), 'p', s.start.r]); }); go('today'); };
  fill(el, h('div.two', h('div.pg', h('div.head', h('h1', 'Your chess coach, from 600 to 1800'), h('p', 'A training plan for each day, lessons you play through on the board, puzzles matched to your level, and a review of every game you play. First, where are you now?')),
    h('form.sec', { onsubmit: e => { e.preventDefault(); const r = +num.value; if (r >= 100 && r <= 2800) set(conv(r, src), src); } }, h('h2', 'I know my rating'), h('fieldset.pick', h('legend', 'Where is it from?'), [['cc', 'Chess.com'], ['li', 'Lichess'], ['ot', 'Over the board or a guess']].map(([v, t], i) => h('label', h('input', { type: 'radio', name: 'src', value: v, checked: !i, onchange: () => src = v }), t))), h('label.f', { htmlFor: 'rt' }, 'Rating', num), h('p.small.mut', 'Lichess numbers run higher than the others at this level, so they are adjusted.'), h('div.acts', btn('Start training', null, 'go'))),
    h('div.sec', h('h2', 'I am not sure'), h('p', 'Solve 12 puzzles that get harder or easier as you go. It takes about ten minutes.'), h('div.acts', h('a.btn', { href: '#placement' }, 'Find my level')))), h('aside', climb(true))));
  el.querySelector('form .btn').type = 'submit';
};
V.placement = el => { let r = 900, step = 260; return root.Session(el, { title: 'Find your level', n: 12, test: true, next: used => U.choosePuzzles({ r, n: 1, skip: used })[0], after: ok => { r = Math.max(450, Math.min(2100, r + (ok ? step : -step))); step = Math.max(70, step * .8); }, finish: (ok, n, box) => { const v = Math.round(Math.max(450, Math.min(1900, r - 60)) / 10) * 10; Store.edit(s => { s.start = { r: v, ts: Date.now() }; s.how = 'test'; s.puz = { r: Math.round(r), n: 0, ts: Date.now() }; s.hist.push([Date.now(), 'p', v]); }); fill(box, h('h2', `Start at ${v}`), h('p', `You solved ${ok} of ${n}. This is a first estimate. Your games will correct it quickly.`), h('div.acts', h('a.btn.go', { href: '#today' }, 'See today\'s plan'))); } }); };

/* ---------- stages ---------- */
V.learn = (el, n) => {
  if (!n) { fill(el, h('div.pg', h('div.head', h('h1', 'Six stages from 600 to 1800'), h('p.mut', 'Each stage teaches what decides games at that level. Everything is open, so go back or jump ahead whenever you like.')), climb(), h('p', h('a', { href: '#guide' }, 'Questions, answers and glossary')))); return; }
  const s = root.Stages[n - 1]; if (!s) return go('learn'); const t = Store.s.tests[s.n], cur = current();
  fill(el, h('div.crumb', h('a', { href: '#learn' }, 'All stages')), h('div.two', h('div.pg', h('div.head', h('h1', s.name), h('p.mut', `Stage ${s.n}, ${s.from} to ${s.to}`), h('p', s.goal)),
    h('div.sec', h('h2', 'Lessons'), h('div.list', s.lessons.map(l => h('a.lsn', { href: '#lesson-' + l.id }, h('span.box', { role: 'img', 'aria-label': isDone(l.id) ? 'Done' : 'Not done yet' }, isDone(l.id) ? '✓' : ''), h('div', h('h3', l.title), h('p.small.mut', l.why)), h('span.small.mut', `${l.min} min`))))),
    h('div.sec', h('h2', 'Endgame drills'), h('p.mut', 'Play these against the computer until they feel easy.'), h('div.acts', s.drills.map(id => h('a.btn', { href: '#drill-' + id }, (Store.s.drills[id] && Store.s.drills[id].ok ? '✓ ' : '') + lesson(id).title)))),
    h('div.sec', h('h2', 'Stage test'), h('p', `${s.test.n} puzzles between ${s.test.lo} and ${s.test.hi}, no hints. Solve ${s.test.need} at the first attempt to move up.`), t ? h('p.mut', t.ok ? `Passed ${U.ago(t.ts)} with ${t.sc} of ${s.test.n}.` : `Last try ${U.ago(t.ts)}: ${t.sc} of ${s.test.n}.`) : null, h('div.acts', h('a.btn' + (cur && cur.n === s.n && ready(s) ? '.go' : ''), { href: '#test-' + s.n }, t && t.ok ? 'Take it again' : 'Take the test')))),
    h('aside.sec', h('h2', 'Habits'), h('ul.flow', s.habits.map(x => h('li', x))), h('h2', 'A good week'), h('p', s.week + '.'))));
};
V.test = (el, n) => { const s = root.Stages[n - 1]; if (!s) return go('learn'); const t = s.test, th = [...new Set(s.lessons.flatMap(l => l.th))]; let i = 0;
  return root.Session(el, { title: `Stage ${s.n} test`, back: 'learn-' + s.n, n: t.n, need: t.need, test: true, next: used => { const r = t.lo + (t.hi - t.lo) * (i++ + .5) / t.n, o = { r, n: 1, skip: used, lo: t.lo - 60, hi: t.hi + 60 }; return U.choosePuzzles({ ...o, themes: th })[0] || U.choosePuzzles(o)[0] || U.choosePuzzles({ r, n: 1, skip: used })[0]; },
    finish: (ok, n, box) => { const win = ok >= t.need, was = Store.s.tests[s.n]; Store.edit(x => { x.tests[s.n] = { ok: win || (was && was.ok) ? 1 : 0, sc: Math.max(ok, was && was.ok ? was.sc : 0), ts: Date.now() }; }); fill(box, h('h2', win ? (s.n === 6 ? 'Passed. The pawn promotes.' : `Passed. On to stage ${s.n + 1}.`) : 'Not yet'), h('p', win ? `${ok} of ${n} right at the first attempt.` : `${ok} of ${n} right. You need ${t.need}. Go back over the lessons for the ones you missed, then try again on another day.`), h('div.acts', h('a.btn.go', { href: win && s.n < 6 ? '#learn-' + (s.n + 1) : '#learn-' + s.n }, win && s.n < 6 ? 'See the next stage' : 'Back to the stage'), h('a.btn', { href: '#today' }, 'Today'))); } }); };

/* ---------- a lesson, card by card ---------- */
const arrows = a => (a || []).map(u => ({ f: C.sqi(u.slice(0, 2)), t: C.sqi(u.slice(2, 4)), c: u[4] === '!' ? 'hot' : '' }));
V.lesson = (el, id) => {
  const l = lesson(id); if (!l) return go('learn'); const st = stageOf(id), saved = Store.s.lessons[id]; let i = saved && saved.card && !saved.done ? Math.min(saved.card, l.cards.length - 1) : 0, stop = null, dead = false;
  const S = U.stage({ label: 'Lesson board' }), dots = h('div.steps', { role: 'img' });
  fill(el, h('div.crumb', h('a', { href: '#learn-' + st.n }, `Stage ${st.n}`), h('span.small.mut', `${l.min} minutes`)), h('h1', { style: 'margin-bottom:14px' }, l.title), S.el);
  const end = () => { clean(); Store.edit(s => { s.lessons[id] = { done: 1, ts: Date.now() }; }); if (!saved || !saved.done) Store.today('l'); const n = nextLesson(); dots.replaceChildren(...l.cards.map(() => h('i.d'))); fill(S.panel, dots, h('div.say.ok', h('h2', 'Lesson done'), h('p', 'Take this with you:'), h('p.q', l.keep)), h('div.acts', n ? h('a.btn.go', { href: '#lesson-' + n.id }, 'Next lesson') : null, h('a.btn', { href: '#puzzles-theme-' + l.th[0] }, `Practise ${plural(Coach.THEME[l.th[0]])}`), h('a.btn', { href: '#today' }, 'Today'))); S.panel.querySelector('.btn').focus({ preventScroll: true }); };
  const clean = () => { if (stop) stop(); stop = null; S.b.listen(null); S.b.arrows([]); fill(S.under); fill(S.over); };
  const show = () => {
    if (dead) return; clean(); if (i >= l.cards.length) return end(); if (!isDone(id)) Store.edit(s => { s.lessons[id] = { card: i, ts: Date.now() }; });
    dots.setAttribute('aria-label', `Card ${i + 1} of ${l.cards.length}`); dots.replaceChildren(...l.cards.map((_, j) => h('i' + (j < i ? '.d' : j === i ? '.c' : ''))));
    const box = h('div.sec', { 'aria-live': 'polite' }), nav = h('div.acts'), next = btn(i === l.cards.length - 1 ? 'Finish' : 'Next', () => { i++; show(); }, 'go'); if (i) nav.append(btn('Back', () => { i--; show(); }, 'bare')); fill(S.panel, dots, box, nav);
    if (i === 0 && l.cards[0].k !== 'show') box.append(h('p.mut', l.why));
    stop = card(l.cards[i], { S, box, nav, next, lesson: l, ready: () => { if (!next.isConnected) { nav.prepend(next); if (matchMedia('(hover:hover)').matches) next.focus({ preventScroll: true }); } } }) || null;
  };
  show(); return () => { dead = true; clean(); };
};
// Shows one card. x.ready() makes the Next button appear.
function card(c, x) {
  const { S, box, nav } = x, b = S.b, P = c.fen ? C.fromFen(c.fen) : null; const side = c.side || (P ? P.t : 'w'); if (P) { b.flip(side); b.set(P, null, true); } S.el.classList.toggle('nob', !P && c.k !== 'solve'); S.el.firstChild.hidden = !P && c.k !== 'solve';
  if (c.ar && P) b.arrows(arrows(c.ar)); const say = h('div');
  if (c.k === 'show') { if (c.sq) b.mark(Object.fromEntries(c.sq.map(s => [C.sqi(s), 'pick']))); add2(box, h('div.say', c.h ? h('h2', c.h) : null, c.p.map(p => h('p', p)))); x.ready(); return; }
  if (c.k === 'choose') {
    add2(box, h('p.q', c.q), h('div.opts', c.opts.map(([t, right, fb]) => { const o = btn(t, () => { o.classList.add(right ? 'r' : 'x'); fill(say, h('div.say.' + (right ? 'ok' : 'no'), h('p', fb))); if (right) { box.querySelectorAll('.opt').forEach(q => q.disabled = true); x.ready(); } else o.disabled = true; }, 'opt'); return o; })), say); return;
  }
  if (c.k === 'tap') {
    const T = c.sq.map(C.sqi), hit = new Set(), M = {}; add2(box, h('p.q', c.q), c.sq.length > 1 ? h('p.small.mut', `${c.sq.length} squares to find.`) : null, say); let miss = 0;
    b.listen({ mode: 'tap', on: s => { if (T.includes(s)) { hit.add(s); M[s] = 'good'; b.mark(M); if (hit.size === T.length) { b.listen(null); fill(say, h('div.say.ok', h('p', c.ok))); x.ready(); } } else { b.mark({ ...M, [s]: 'bad' }); b.shake(); fill(say, h('div.say.no', h('p', ++miss > 2 ? `It is ${Coach.list(c.sq)}. Tap ${c.sq.length > 1 ? 'them' : 'it'} to go on.` : 'Not that one. Look again.'))); } } }); return;
  }
  if (c.k === 'move') { add2(box, h('p.q', c.q), h('p.small.mut', U.toMove(P)), say); return solve(c, x, say); }
  if (c.k === 'play') { return root.PlayOut(c, x); }
  if (c.k === 'solve') { add2(box, h('p.q', c.q), say); return drillPuzzles(c, x, say); }
  if (c.k === 'go') { add2(box, h('div.say', h('p.q', c.q), h('a.btn', { href: '#' + c.to.replace(/\//g, '-') }, c.label))); x.ready(); }
}
const add2 = (e, ...k) => U.add(e, k);
function solve(c, x, say) {
  let n = 0, off = false; const { S, nav } = x, hintB = btn('Hint', () => { n++; if (n === 1 && c.hint) fill(say, h('div.say.note', h('p', c.hint))); else sv.hint(n); }, 'bare'), showB = btn('Show me', () => { hintB.remove(); showB.remove(); sv.show(); }, 'bare'); nav.append(hintB, showB);
  const sv = new U.Solver(S.b, { fen: c.fen, sol: c.sol, no: c.no }, { done: () => { hintB.remove(); showB.remove(); fill(say, h('div.say.ok', h('p', c.ok))); x.ready(); }, right: () => fill(say, h('div.say.ok', h('p', 'Good. What comes next?'))),
    wrong: async (m, note, sv) => {
      if (note) return fill(say, h('div.say.no', h('p', note))); const at = sv.i, P0 = C.clone(sv.P), sn = C.san(P0, m); fill(say, h('div.say.no', h('p', `${sn} is not the move here. Try again.`)));
      try { const [a, b] = await Promise.all([Coach.analyze({ fen: C.toFen(P0), ms: 220 }, 'card'), Coach.analyze({ fen: C.toFen(P0), moves: [C.uci(m)], ms: 220 }, 'card')]); if (off || sv.i !== at) return; const rep = b.lines[0], mine = rep ? -rep.s : (C.status(C.play(P0, C.uci(m))) || {}).how === 'checkmate' ? 29999 : 0, loss = Coach.W(a.lines[0].s) - Coach.W(mine);
        if (loss < 4) fill(say, h('div.say.note', h('p', `${sn} is a decent move too, but it is not the idea of this lesson. Look for another one.`))); else if (rep) { const Q = C.play(P0, C.uci(m)); fill(say, h('div.say.no', h('p', `${sn} runs into ${C.lineText(Q, rep.pv.slice(0, 3))}. Try again.`))); } } catch (e) { }
    } });
  return () => { off = true; sv.stop(); Coach.eng.drop('card'); };
}
function drillPuzzles(c, x, say) { // a few real puzzles on the theme of the lesson
  let i = 0, ok = 0, sv = null, off = false; const { S, nav } = x, st = stageOf(x.lesson.id), used = [], slow = [].concat(c.th).some(t => /Endgame|zugzwang|quiet|defensive/.test(t)), hintB = btn('Hint', () => sv && sv.hint(++hn), 'bare'), showB = btn('Show me', () => sv && sv.show(), 'bare'); let hn = 0; nav.append(hintB, showB);
  const next = () => { if (off) return; hn = 0; if (i >= c.n) { hintB.remove(); showB.remove(); fill(say, h('div.say.ok', h('p', `${ok} of ${c.n} at the first attempt. ${ok >= c.n - 1 ? 'You have got it.' : 'Practise this theme some more from the Puzzles page.'}`))); return x.ready(); }
    const th = [].concat(c.th), mid = (st.from + st.to) / 2, p = U.choosePuzzles({ r: mid + (i - 1) * 60, themes: th, skip: used, n: 1, lo: st.from - 350, hi: st.to + 250 })[0] || U.choosePuzzles({ r: mid, themes: th, skip: used, n: 1 })[0] || U.choosePuzzles({ r: mid, skip: used, n: 1 })[0]; used.push(p[0]); i++;
    const q = U.fromPuzzle(p); S.b.flip(q.side); fill(say, h('p.mut', `Puzzle ${i} of ${c.n}. ${q.side === 'w' ? 'White' : 'Black'} to move.`));
    hintB.hidden = showB.hidden = false; sv = new U.Solver(S.b, q, { done: clean => { hintB.hidden = showB.hidden = true; if (clean) ok++; U.notePuzzle(p, clean); Store.today('z'); fill(say, h('div.say.' + (clean ? 'ok' : 'note'), h('p', clean ? 'Right.' : 'That was the idea.'), h('p.line', C.lineText(C.play(C.fromFen(q.fen), q.pre), p[2].split(' ').slice(1)))), h('div.acts', btn(i >= c.n ? 'Done' : 'Next puzzle', next))); say.querySelector('.btn').focus({ preventScroll: true }); }, wrong: (m, t, s) => { s.fail(); say.append(...[]); fill(say, h('div.say.no', h('p', slow ? 'Not that. Ask what the other side wants to do next.' : 'Not that. Look at every check and capture first.'))); } }); };
  fill(say, h('p.mut', 'Loading puzzles…')); U.loadPuzzles().then(next, () => { fill(say, h('p', 'The puzzles could not be loaded. You can go on.')); x.ready(); }); return () => { off = true; if (sv) sv.stop(); };
}

/* ---------- drills: the "play it out" cards of a lesson, on their own ---------- */
V.drill = (el, id) => {
  const l = lesson(id); if (!l) return go('learn'); const cs = l.cards.filter(c => c.k === 'play'), st = stageOf(id); let i = 0, stop = null; const S = U.stage({ label: 'Drill board' }); fill(el, h('div.crumb', h('a', { href: '#learn-' + st.n }, `Stage ${st.n}`), h('a', { href: '#lesson-' + id }, 'Read the lesson')), h('h1', { style: 'margin-bottom:14px' }, 'Drill: ' + l.title), S.el);
  const show = () => { if (stop) stop(); fill(S.over); fill(S.under); const box = h('div.sec', { 'aria-live': 'polite' }), nav = h('div.acts'); fill(S.panel, box, nav); stop = card(cs[i], { S, box, nav, lesson: l, drill: true, ready: won => { if (won !== false) { if (i === cs.length - 1) { Store.edit(s => { s.drills[id] = { ok: 1, n: ((s.drills[id] || {}).n || 0) + 1, ts: Date.now() }; }); Store.today('d'); } nav.prepend(i < cs.length - 1 ? btn('Next position', () => { i++; show(); }, 'go') : h('a.btn.go', { href: '#today' }, 'Done')); } } }); };
  show(); return () => stop && stop();
};
root.Learn = { lessons, lesson, stageOf, current, passed, isDone, nextLesson, weakest, causes, climb, plural, near, LEVELS, plan };
})(self);

// The coach: talks to the engine worker, judges moves, explains them in words, reviews games and picks opponents.
(function (root) {
'use strict';
const C = root.Core, T = root.Tags, { VAL, PV, NAME, lo, colr, other, sqn, sqi, attackers, attackedBy, kingOf, make, unmake, legal, find, clone, san, isMate, mateIn, winPct } = C;

/* ---------- the engine, in a background worker ---------- */
class Client {
  constructor() { this.q = []; this.now = null; this.n = 0; }
  start() {
    if (this.w || this.local) return; try { this.w = new Worker('js/engine.js'); this.w.onmessage = e => this.done(e.data); this.w.onerror = () => { this.w = null; this.fall(); }; } catch (e) { this.fall(); }
  }
  // If the browser refuses background workers, run a lighter engine on the page itself.
  fall() { this.local = true; const go = () => { if (this.now) this.run(this.now); }; if (root.Engine) return go(); const s = document.createElement('script'); s.src = 'js/engine.js'; s.onload = go; document.head.append(s); }
  call(fn, arg, tag) { return new Promise((ok, no) => { this.q.push({ id: ++this.n, fn, arg, ok, no, tag }); this.next(); }); }
  next() { if (this.now || !this.q.length) return; this.start(); this.now = this.q.shift(); if (this.w) this.w.postMessage({ id: this.now.id, fn: this.now.fn, arg: this.now.arg }); else if (root.Engine) this.run(this.now); }
  run(j) { setTimeout(() => { if (this.now !== j) return; const a = { ...j.arg }; if (a.ms) a.ms = Math.min(a.ms, 250); try { this.done({ id: j.id, ok: root.Engine[j.fn](a) }); } catch (e) { this.done({ id: j.id, err: String(e) }); } }, 10); }
  done(d) { const j = this.now; if (!j || j.id !== d.id) return; this.now = null; d.err ? j.no(new Error(d.err)) : j.ok(d.ok); this.next(); }
  // Forget waiting jobs with this tag (all of them without one). A job already running just finishes unheard.
  drop(tag) { this.q = this.q.filter(j => { if (tag && j.tag !== tag) return true; j.no(new Error('dropped')); return false; }); }
}
const bot = new Client(), eng = new Client();
const analyze = (arg, tag) => eng.call('analyze', arg, tag);

/* ---------- scores in words ---------- */
const W = s => isMate(s) ? (s > 0 ? 100 : 0) : winPct(s);           // winning chances of the side the score belongs to
const evalText = (s, forWhite) => { const v = forWhite ? s : -s; return isMate(s) ? (v > 0 ? 'White' : 'Black') + ' mates in ' + mateIn(s) : (v >= 0 ? '+' : '−') + (Math.abs(v) / 100).toFixed(1); };
const GRADES = { best: ['Best', '★'], good: ['Good', '✓'], book: ['Book', '≡'], inacc: ['Inaccuracy', '?!'], mistake: ['Mistake', '?'], blunder: ['Blunder', '??'], miss: ['Missed win', '✗'] };
const grade = (loss, isBest) => isBest || loss < 2 ? 'best' : loss < 5 ? 'good' : loss < 10 ? 'inacc' : loss < 20 ? 'mistake' : 'blunder';
const accuracy = loss => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const an = w => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;

/* ---------- what a move does, as facts ---------- */
const isPassed = (P, s) => { const p = P.b[s], w = p === 'P', f = s & 7; for (let r = (s >> 3) + (w ? -1 : 1); r >= 0 && r < 8; r += w ? -1 : 1) for (let c = Math.max(0, f - 1); c <= Math.min(7, f + 1); c++) if (P.b[r * 8 + c] === (w ? 'p' : 'P')) return false; return true; };
function facts(P, m) {
  const me = P.t, op = other(me), t = lo(m.p), before = clone(P), after = clone(P); make(after, m);
  const looseB = C.loose(before, me), looseA = C.loose(after, me), ok = kingOf(after, op), chk = C.inCheck(after), end = C.status(after), hits = T.hits(after, m.t).filter(s => after.b[s] && colr(after.b[s]) === op);
  const loosO = C.loose(after, op), loosBefore = C.loose(before, op).map(x => x.sq), pc = m.pr || t;
  const threats = loosO.filter(x => !loosBefore.includes(x.sq) || hits.includes(x.sq)).map(x => ({ sq: x.sq, n: NAME[lo(x.p)], by: x.by, own: hits.includes(x.sq) }));
  const pins = T.lines(after, m.t), moved = (s) => s === m.t;
  return { me, op, t, pc, before, after, chk, direct: hits.includes(ok), mate: end && end.how === 'checkmate', end, hits, threats, pins, saved: looseB.filter(x => x.sq !== m.f && !looseA.some(y => y.sq === x.sq)), wasLoose: looseB.some(x => x.sq === m.f), nowLoose: looseA.find(x => moved(x.sq)), leaves: looseA.filter(x => !moved(x.sq)), ignored: looseA.filter(x => !moved(x.sq) && looseB.some(y => y.sq === x.sq)),
    free: m.x && m.fl !== 'ep' && !attackers(before, m.t, op).length, passed: t === 'p' && !m.pr && isPassed(after, m.t), ph: C.phase(after) };
}
// A third-person description, from the point of view of the person being coached.
function describe(P, m, you) {
  const F = facts(P, m), mine = F.me === you, S = mine ? 'You' : 'They', own = mine ? 'your' : 'their', yours = mine ? 'their' : 'your', n = NAME[F.t], L = [], ar = [];
  if (F.mate) return { text: 'Checkmate.', ar: [{ f: m.t, t: kingOf(F.after, F.op), c: 'hot' }], F };
  if (m.fl === 'ck' || m.fl === 'cq') L.push(`${S} castle${mine ? '' : 'd'}. The king is safer and the rook joins in.`);
  if (m.x) { const xn = NAME[lo(m.x)]; L.push(F.free ? `${S} took ${an(xn)} that nothing defended.` : VAL[lo(m.x)] > VAL[F.t] + 50 ? `${S} took ${an(xn)} with ${an(n)}.` : `${S} took ${an(xn)} on ${sqn(m.t)}.`); }
  if (m.pr) L.push(`${S} promoted to ${an(NAME[m.pr])}.`);
  const big = F.threats.filter(x => x.n !== 'pawn'), th = big.length ? big : F.threats.slice(0, 1), tg = th.map(x => `${yours} ${x.n} on ${sqn(x.sq)}`);
  if (F.chk && big.some(x => x.own)) L.push(`It gives check and attacks ${list(tg.slice(0, 2))}. That is a fork.`); else if (F.chk) L.push(F.direct ? 'It gives check.' : 'It uncovers a check from the piece behind it.');
  else if (tg.length >= 2) L.push(`It attacks ${list(tg.slice(0, 3))} at once.`); else if (tg.length) L.push(`It attacks ${tg[0]}.`);
  th.forEach(x => ar.push({ f: x.by, t: x.sq, c: 'hot' })); if (F.chk && F.direct) ar.push({ f: m.t, t: kingOf(F.after, F.op), c: 'hot' });
  const pin = F.pins.find(p => p.k === 'pin'); if (pin && !F.chk) L.push(`It pins ${yours} ${NAME[lo(F.after.b[pin.a])]} on ${sqn(pin.a)}.`);
  if (F.saved.length) L.push(`It also protects the ${NAME[lo(F.saved[0].p)]} on ${sqn(F.saved[0].sq)}.`); else if (F.wasLoose && !F.nowLoose && !m.x) L.push(`The ${n} was under attack and is safe now.`);
  if (F.nowLoose && !F.chk && !(m.x && VAL[lo(m.x)] >= VAL[F.t] - 50)) L.push(mine ? `But the ${n} can be taken on ${sqn(m.t)}.` : `Look closely: can you take that ${n}?`); else if (!mine && F.leaves.some(x => VAL[lo(x.p)] > 200)) L.push(`Is anything of theirs loose now?`);
  if (!L.length) { const home = F.me === 'w' ? 7 : 0; if ('nb'.includes(F.t) && (m.f >> 3) === home) L.push(`${S} developed ${an(n)}.`); else if (F.passed) L.push(`${S} pushed a passed pawn.`); else if (F.t === 'p' && [27, 28, 35, 36].includes(m.t)) L.push(`${S} claimed space in the centre.`); else if (F.t === 'r' && !F.after.b.some((q, i) => (i & 7) === (m.t & 7) && lo(q) === 'p' && colr(q) === F.me)) L.push(`${S} put a rook on a file with none of ${own} own pawns.`); else if (F.t === 'k' && F.ph <= 8) L.push(`${S} brought the king closer to the action.`); else L.push(`A quiet move. No direct threat that I can see.`); }
  return { text: L.join(' '), ar, F };
}

/* ---------- why a move was wrong ---------- */
const THEME = { fork: 'fork', pin: 'pin', skewer: 'skewer', discoveredAttack: 'discovered attack', doubleCheck: 'double check', hangingPiece: 'loose piece', capturingDefender: 'removing the defender', deflection: 'deflection', attraction: 'attraction', trappedPiece: 'trapped piece', backRankMate: 'back-row mate', smotheredMate: 'smothered mate', promotion: 'promotion', advancedPawn: 'advanced pawn', sacrifice: 'sacrifice', quietMove: 'quiet move', defensiveMove: 'only defence', mateIn1: 'mate in one', mateIn2: 'mate in two', mateIn3: 'mate in three', forcingChecks: 'forcing checks', intermezzo: 'in-between move', clearance: 'clearing the way', interference: 'blocked defender', xRayAttack: 'x-ray attack', namedMate: 'mating pattern', kingsideAttack: 'kingside attack', exposedKing: 'exposed king', pawnEndgame: 'pawn ending', rookEndgame: 'rook ending', minorEndgame: 'bishop or knight ending', queenEndgame: 'queen ending', zugzwang: 'zugzwang', opening: 'opening', middlegame: 'middlegame', endgame: 'endgame', mate: 'checkmate' };
const CAUSE = {
  hung: ['Left a piece where it could be taken', 'safety', 'hangingPiece'], ignored: ['Missed what their move attacked', 'safety', 'hangingPiece'], free: ['Did not take a free piece', 'free', 'hangingPiece'], mate: ['Missed a checkmate', 'mate1', 'mateIn1'], gotmated: ['Allowed a checkmate', 'backrank', 'mateIn2'],
  tactic: ['Missed a tactic', 'calc', 'fork'], walked: ['Walked into a tactic', 'fork', 'fork'], trade: ['A capture that lost material', 'count', 'hangingPiece'], opening: ['Drifted in the opening', 'opening', 'opening'], endgame: ['Endgame technique', 'kp', 'endgame'], plan: ['Positional slip', 'worst', 'middlegame'] };
const NAMED = ['fork', 'pin', 'skewer', 'discoveredAttack'];
const TACT = ['fork', 'pin', 'skewer', 'discoveredAttack', 'capturingDefender', 'deflection', 'attraction', 'trappedPiece'];
// before: position; m: move played; best: best line {u, s, pv}; reply: the engine's line after the move {u, s, pv} from the opponent's side; loss in winning chances
function why(before, m, best, reply, prev) {
  const F = facts(before, m), bm = find(before, best.u), bs = san(before, bm), you = F.me, n = NAME[F.pc], out = { best: bs };
  const rm = reply && reply.u ? find(F.after, reply.u) : null, rs = rm ? san(F.after, rm) : '';
  const fen0 = C.toFen(before), ptags = (P0, u0, pv) => { try { return T.tag(C.toFen(P0), [u0, ...pv]); } catch (e) { return []; } };
  const odd = pv => pv.slice(0, Math.min(5, pv.length - (pv.length + 1) % 2));
  const better = prev ? ptags(prev.P, prev.u, odd(best.pv)) : [], worse = rm ? ptags(before, C.uci(m), odd(reply.pv)) : [];
  const tb = better.find(t => TACT.includes(t)), tw = worse.find(t => TACT.includes(t));
  const set = (k, text, th) => Object.assign(out, { k, text, th: th || CAUSE[k][2] });
  if (isMate(best.s) && best.s > 0 && !(reply && isMate(reply.s) && reply.s < 0)) return set('mate', `You had a forced checkmate starting with ${bs}${mateIn(best.s) > 1 ? ', in ' + mateIn(best.s) + ' moves' : ''}.`, 'mateIn' + Math.min(3, mateIn(best.s)));
  if (reply && isMate(reply.s) && reply.s > 0) return set('gotmated', `This lets them force checkmate${mateIn(reply.s) > 1 ? ' in ' + mateIn(reply.s) : ''}, starting with ${rs}.`, 'mateIn' + Math.min(3, mateIn(reply.s)));
  if (rm && rm.x && C.see(F.after, rm) > 80) {
    if (rm.t === m.t) if (m.x ? C.see(before, m) < -60 : true) return m.x ? set('trade', `You took on ${sqn(m.t)}, but ${rs} takes back and you come out behind.`) : set('hung', `On ${sqn(m.t)} your ${n} can be taken: ${rs}.`);
    const was = F.ignored.find(x => x.sq === rm.t), pn = NAME[lo(rm.x)]; if (rm.t === m.t) { /* an even trade: the problem is elsewhere */ } else if (was) return set('ignored', `Your ${pn} on ${sqn(rm.t)} was already under attack, and this move does nothing about it. ${rs} takes it.`);
    else return set('hung', `This leaves your ${pn} on ${sqn(rm.t)} without enough protection. ${rs} takes it.`);
  }
  if (bm.x && C.see(before, bm) > 80) return set('free', `You could have won ${an(NAME[lo(bm.x)])} with ${bs}.`);
  if (tw) return set('walked', NAMED.includes(tw) ? `It allows ${rs}, ${an(THEME[tw])} that costs you material.` : `It allows ${rs}, and the combination costs you material: ${C.lineText(F.after, reply.pv.slice(0, 3))}.`, tw);
  if (tb) return set('tactic', `There was ${NAMED.includes(tb) ? an(THEME[tb]) : 'a combination'}: ${C.lineText(before, best.pv.slice(0, 3))}.`, tb);
  if (F.ph <= 8) return set('endgame', `${bs} was stronger. In endgames, look for the most active king and rook, and count the pawn race.`);
  if (before.f <= 10) return set('opening', `${bs} was better. It ${plain(before, bm)}.`);
  return set('plan', `${bs} was better. It ${plain(before, bm)}.`);
}
// "It develops a knight" and so on, for the end of a sentence
function plain(P, m) {
  const F = facts(P, m), n = NAME[F.t], home = F.me === 'w' ? 7 : 0; if (m.fl === 'ck' || m.fl === 'cq') return 'gets your king safe'; if (F.threats.length) return `attacks the ${F.threats[0].n} on ${sqn(F.threats[0].sq)}`; if (F.chk) return 'gives a useful check'; if (m.x) return `takes the ${NAME[lo(m.x)]} on ${sqn(m.t)}`;
  if (F.saved.length) return `protects the ${NAME[lo(F.saved[0].p)]} on ${sqn(F.saved[0].sq)}`; if ('nb'.includes(F.t) && (m.f >> 3) === home) return `brings out ${an(n)}`; if (F.t === 'p' && [27, 28, 35, 36, 26, 29, 34, 37].includes(m.t)) return 'fights for the centre'; if (F.passed) return 'pushes a passed pawn';
  const a = T.hits(F.before, m.f).length, b = T.hits(F.after, m.t).length; return b > a ? `gives your ${n} more to do on ${sqn(m.t)}` : `improves your ${n}`;
}

// Two searches of different depth can disagree by half a pawn. Before a move is criticised, both moves are scored in one search.
// Returns the winning chances lost, 0 if the move holds up.
async function confirm(g, moves, bu, u, ms, tag) { const r = await analyze({ fen: g.fen, moves, only: [bu, u], multipv: 2, ms }, tag), a = r.lines.find(l => l.u === bu), b = r.lines.find(l => l.u === u); return a && b ? Math.max(0, W(a.s) - W(b.s)) : null; }

/* ---------- reviewing a whole game ---------- */
// g: {fen, moves, me}. Calls step(i, n) as it goes. Returns one entry a move plus a summary.
async function review(g, o = {}) {
  const ms = o.ms || 260, P = C.fromFen(g.fen), n = g.moves.length, A = [], alive = () => !(o.signal && o.signal.aborted);
  const ask = async i => { if (!alive()) throw new Error('stopped'); const r = await analyze({ fen: g.fen, moves: g.moves.slice(0, i), ms, multipv: 2 }, 'review'); if (o.step) o.step(i * .6, n); return r; };
  const pos = [clone(P)]; for (const u of g.moves) { make(P, find(P, u)); pos.push(clone(P)); }
  const R = []; for (let i = 0; i <= n; i++) R.push(legal(pos[i]).length ? await ask(i) : { lines: [] });
  const book = bookDepth(g), out = [];
  for (let i = 0; i < n; i++) {
    const B = R[i].lines[0], m = find(pos[i], g.moves[i]), N = R[i + 1], dead = !N.lines.length, mine = dead ? (C.inCheck(pos[i + 1]) ? C.MATE - 1 : 0) : -N.lines[0].s;
    const same = B.u === g.moves[i], best = Math.max(B.s, same ? mine : -C.MATE), wb = W(best); let wm = same ? wb : Math.min(wb, W(mine)), loss = wb - wm;
    if (!same && !dead && i >= book && loss >= 4.5) { if (!alive()) throw new Error('stopped'); const c = await confirm(g, g.moves.slice(0, i), B.u, g.moves[i], ms, 'review'); if (c !== null) { loss = Math.min(loss, c) * .5 + c * .5; if (i < 16 && loss < 8) loss *= .6; wm = Math.max(0, wb - loss); } if (o.step) o.step(n * (.6 + .4 * i / n), n); }
    const e = { i, u: g.moves[i], san: san(pos[i], m), side: pos[i].t, s: mine, w: pos[i].t === 'w' ? wm : 100 - wm, loss, best: B, reply: N.lines[0] || null, alt: R[i].lines[1] || null, g: i < book ? 'book' : grade(loss, same) };
    if (e.g !== 'book' && loss >= 10 && isMate(B.s) && B.s > 0 && wm > 75) e.g = 'miss';
    if (loss >= 5 && i >= book) e.why = why(pos[i], m, B, e.reply, i ? { P: pos[i - 1], u: g.moves[i - 1] } : null); out.push(e);
  }
  const acc = c => { const x = out.filter(e => e.side === c && e.g !== 'book'); return x.length ? Math.round(x.reduce((s, e) => s + accuracy(e.loss), 0) / x.length) : 100; };
  return { list: out, acc: { w: acc('w'), b: acc('b') }, start: W(R[0].lines[0] ? R[0].lines[0].s : 0), pos };
}
function bookDepth(g) { if (g.fen !== C.START) return 0; let best = 0; for (const k in root.Openings.OP) { const m = root.Openings.OP[k].m; let i = 0; while (i < m.length && i < g.moves.length && m[i][0] === g.moves[i]) i++; if (i > best) best = i; } return best; }
function openingName(moves) { let best = '', n = 2; for (const k in root.Openings.OP) { const o = root.Openings.OP[k]; let i = 0; while (i < o.m.length && i < moves.length && o.m[i][0] === moves[i]) i++; if (i > n) { n = i; best = o.name; } } return best; }
// The moments that decided the game for one side, biggest first
function moments(rev, me, max = 5) { return rev.list.filter(e => e.side === me && (e.why && e.loss >= 8)).sort((a, b) => b.loss - a.loss).slice(0, max).sort((a, b) => a.i - b.i); }

/* ---------- asking Claude (only on claude.ai) ---------- */
let sample = null, asked = null;
const canAsk = () => asked || (asked = (root.claude && root.claude.use ? root.claude.use('sample') : Promise.resolve(null)).then(f => sample = f).catch(() => null));
const RULES = 'You are a patient chess coach talking to an improving club player. Use only the engine facts below for any claim about moves, lines or who is better. If the facts do not settle something, say so. Never invent moves. Answer in plain words, at most 130 words, no headings, no markdown. Refer to squares and moves in standard notation. End with one thing the player can do next time.';
async function ask(question, ctx, talk, onText, signal) {
  const f = await canAsk(); if (!f) throw { code: 'none' };
  const first = `${RULES}\n\nThe player is rated about ${ctx.rating}.\n${ctx.facts}\n\nThe text between the lines is the player's question.\n---\n${question}\n---`;
  const input = talk.length ? [{ role: 'user', content: talk[0].full }, ...talk.slice(1).map(t => ({ role: t.role, content: t.full || t.text })), { role: 'user', content: `New facts, if the position changed:\n${ctx.facts}\n\nQuestion: ${question}` }] : first;
  const r = await f(input, { onText: t => onText(t.text), signal, cache: false, model: 'claude-opus-5-6', modelTier: 'complex' }); return { text: r.text, full: first };
}
const askError = e => ({ not_granted: 'You turned this off for this page. You can allow it again from the page\'s menu.', rate_limited: 'You have reached your Claude limit for now. The engine review still works.', refused: 'Claude could not answer that one. Try asking in another way.', cancelled: '', sampling_disabled: 'Asking Claude is turned off for your account.', session_expired: 'Please reload the page and sign in again.' }[e && e.code] ?? 'The coach could not answer just now. Try again in a moment.');

/* ---------- opponents ---------- */
const STYLE = {
  even: { name: 'Robin', what: 'Plays a bit of everything.', style: null, favs: null },
  tempo: { name: 'Tempo', what: 'Fast development, open lines, quick castling.', style: { mob: 1.7, atk: 1.2, str: .7 }, favs: ['italian', 'scotch', 'ruy', 'vienna'] },
  sage: { name: 'Sage', what: 'Slow and sound. Waits for your mistake.', style: { str: 1.8, shel: 1.4, atk: .6 }, favs: ['qgd', 'london', 'caro', 'slav'] },
  blaze: { name: 'Blaze', what: 'Attacks your king and gives pawns away for it.', style: { atk: 2.3, mat: .9, shel: .7, mob: 1.2 }, favs: ['kings-gambit', 'evans', 'dragon', 'budapest'] },
  bastion: { name: 'Bastion', what: 'Grabs material and digs in.', style: { mat: 1.12, shel: 1.6, atk: .5 }, favs: ['french', 'petrov', 'slav', 'qga'] } };
// The computer's reply. Follows an opening while it lasts, then thinks at its level.
async function reply(g) {
  const OP = root.Openings.OP, k = g.book && OP[g.book] ? g.book : null; if (k && g.fen === C.START) { const m = OP[k].m, i = g.moves.length; if (i < m.length && g.moves.every((u, j) => u === m[j][0])) return { u: m[i][0], book: m[i][1] }; }
  if (g.fen === C.START && !g.book && g.moves.length < 8) { const c = Object.values(OP).filter(o => o.m.length > g.moves.length + 1 && g.moves.every((u, j) => u === o.m[j][0])); if (c.length && Math.random() < .85) { const o = c[Math.random() * c.length | 0]; return { u: o.m[g.moves.length][0], book: o.m[g.moves.length][1] }; } }
  if (g.vs === 'best') { const r = await bot.call('analyze', { fen: g.fen, moves: g.moves, ms: 900 }, 'bot'); return { u: r.lines[0].u, s: r.lines[0].s }; }
  const st = STYLE[g.style || 'even']; return bot.call('choose', { fen: g.fen, moves: g.moves, rating: g.vs, style: st && st.style || undefined, ms: 4000 }, 'bot');
}
root.Coach = { eng, bot, analyze, confirm, W, evalText, GRADES, grade, accuracy, facts, describe, plain, why, review, moments, bookDepth, openingName, THEME, CAUSE, STYLE, reply, canAsk, ask, askError, list, an, isPassed };
})(self);

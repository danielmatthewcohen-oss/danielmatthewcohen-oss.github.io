// Names the tactical ideas in a puzzle. moves[0] is the opponent's move, moves[1] the solver's first move.
// Theme names follow the ones Lichess uses. The puzzles bring their own; this is for moves in your games.
(function (root) {
'use strict';
const C = root.Core || require('./core.js');
const { VAL, lo, colr, other, RAY, KN, KG, attackers, attackedBy, kingOf, make, legal, clone, find, inCheck, dist } = C;

// squares a piece on s attacks
function hits(P, s) {
  const p = P.b[s], t = lo(p), r = s >> 3, c = s & 7;
  if (t === 'n') return KN[s]; if (t === 'k') return KG[s];
  if (t === 'p') { const d = colr(p) === 'w' ? -1 : 1, o = []; if (r + d >= 0 && r + d < 8) { if (c > 0) o.push((r + d) * 8 + c - 1); if (c < 7) o.push((r + d) * 8 + c + 1); } return o; }
  const o = []; for (const d of t === 'r' ? [0, 1, 2, 3] : t === 'b' ? [4, 5, 6, 7] : [0, 1, 2, 3, 4, 5, 6, 7]) for (const q of RAY[s][d]) { o.push(q); if (P.b[q]) break; } return o;
}
const val = p => lo(p) === 'k' ? 1000 : VAL[lo(p)];
function targets(P, s) { // enemy pieces on which an attack from s is a real threat
  const p = P.b[s], me = colr(p); return hits(P, s).filter(q => P.b[q] && colr(P.b[q]) !== me && lo(P.b[q]) !== 'p' && (lo(P.b[q]) === 'k' || val(P.b[q]) > val(p) + 50 || !attackers(P, q, other(me)).length));
}
function lines(P, s) { // pins and skewers along the lines of a bishop, rook or queen on s
  const p = P.b[s], me = colr(p), t = lo(p), o = []; if (!'brq'.includes(t)) return o;
  for (const d of t === 'r' ? [0, 1, 2, 3] : t === 'b' ? [4, 5, 6, 7] : [0, 1, 2, 3, 4, 5, 6, 7]) { const h = []; for (const q of RAY[s][d]) if (P.b[q]) { h.push(q); if (h.length === 2) break; }
    if (h.length === 2 && h.every(q => colr(P.b[q]) !== me)) { const a = val(P.b[h[0]]), b = val(P.b[h[1]]); if (lo(P.b[h[0]]) !== 'p' && b > a + 50) o.push({ k: 'pin', a: h[0], b: h[1] }); else if (a > b + 50 && lo(P.b[h[1]]) !== 'p') o.push({ k: 'skewer', a: h[0], b: h[1] }); } }
  return o;
}
function tag(fen, moves) {
  const T = new Set(), P = C.fromFen(fen); make(P, find(P, moves[0])); const me = P.t, op = other(me), start = clone(P), base = C.balance(P, me), first = find(P, moves[1]);
  const n = moves.length / 2; const caps = []; let lowest = 0, prev = null;
  const seq = moves.slice(1).map(u => { const before = clone(P), m = find(P, u); make(P, m); return { m, before, after: clone(P) }; });
  const mine = seq.filter((_, i) => i % 2 === 0), end = seq[seq.length - 1].after, mate = !legal(end).length && inCheck(end);
  mine.forEach((s, i) => { if (s.m.x) caps.push({ i, sq: s.m.t, x: s.m.x }); });
  seq.forEach((s, i) => { if (i % 2 === 1) lowest = Math.min(lowest, C.balance(s.after, me) - base); });
  const later = (i, f) => caps.some(c => c.i > i && f(c));
  if (mate) { T.add('mate'); T.add('mateIn' + n);
    const k = kingOf(end, op), last = seq[seq.length - 1].m, row = op === 'w' ? 7 : 0;
    if ((k >> 3) === row && 'rq'.includes(lo(end.b[last.t])) && (last.t >> 3) === row) { const f = KG[k].filter(q => (q >> 3) !== row); if (f.filter(q => end.b[q] && colr(end.b[q]) === op).length >= 2) T.add('backRankMate'); }
    if (lo(end.b[last.t]) === 'n' && KG[k].every(q => end.b[q] && colr(end.b[q]) === op)) T.add('smotheredMate'); }
  mine.forEach((s, i) => {
    const { m, before, after } = s, t = after.b[m.t], tg = targets(after, m.t), chk = inCheck(after);
    const hitsKing = hits(after, m.t).includes(kingOf(after, op));
    if (tg.length >= 2 && (later(i, c => tg.includes(c.sq)))) T.add('fork');
    for (const l of lines(after, m.t)) if (later(i, c => c.sq === l.a || c.sq === l.b)) { if (l.k === 'pin' && later(i, c => c.sq === l.a)) T.add('pin'); if (l.k === 'skewer' && later(i, c => c.sq === l.b)) T.add('skewer'); }
    // something behind the moved piece now attacks a target
    for (let q = 0; q < 64; q++) { const p = after.b[q]; if (!p || colr(p) !== me || q === m.t || !'brq'.includes(lo(p))) continue; const was = before.b[q] ? hits(before, q) : []; const nw = hits(after, q).filter(z => !was.includes(z) && after.b[z] && colr(after.b[z]) === op && lo(after.b[z]) !== 'p');
      if (nw.some(z => lo(after.b[z]) === 'k')) { T.add('discoveredAttack'); if (hitsKing) T.add('doubleCheck'); } else if (nw.length && later(i, c => nw.includes(c.sq))) T.add('discoveredAttack'); }
    if (m.x && i + 1 < mine.length) { // the captured piece was guarding what we take next
      const d = later(i, c => c.i === i + 1 && c.sq !== m.t && start && before.b[c.sq] && hits(before, m.t).includes(c.sq) && colr(before.b[c.sq]) === op); if (d) T.add('capturingDefender'); }
    if (m.pr) T.add('promotion'); if (lo(m.p) === 'p' && !m.pr && ((me === 'w' && (m.t >> 3) <= 1) || (me === 'b' && (m.t >> 3) >= 6))) T.add('advancedPawn');
    // pulling a defender away or a piece onto a bad square
    const rep = seq[i * 2 + 1], nx = mine[i + 1]; if (rep && nx && rep.m.t === m.t && !(m.x && VAL[lo(m.x)] >= VAL[lo(m.p)])) {
      if (lo(rep.m.p) === 'k' || nx.m.t === m.t || targets(nx.after, nx.m.t).includes(m.t)) T.add('attraction'); if (nx.m.t !== m.t && hits(before, rep.m.f).includes(nx.m.t)) T.add('deflection'); }
    if (i === 0 && !chk && !m.x && !m.pr && n > 1 && !tg.length) T.add('quietMove');
  });
  if (first.x && !T.has('mate')) { if (n === 1 && !attackers(start, first.t, op).length) T.add('hangingPiece'); else if (n === 1) T.add('hangingPiece'); }
  // a piece with nowhere to go
  if (!first.x && !T.has('mate') && !T.has('fork') && !T.has('pin') && !T.has('skewer')) { const aft = seq[0].after; const c = caps.find(x => x.i === 1); if (c && aft.b[c.sq] && lo(aft.b[c.sq]) !== 'p' && hits(aft, first.t).includes(c.sq)) T.add('trappedPiece'); }
  if (lowest <= -2) T.add('sacrifice');
  const ph = C.phase(start); T.add(ph <= 8 ? 'endgame' : start.f <= 10 ? 'opening' : 'middlegame');
  if (T.has('mate') && n >= 2 && seq.every((s, i) => i % 2 || inCheck(s.after))) T.add('forcingChecks');
  return [...T];
}
root.Tags = { tag, hits, targets, lines };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Tags;
})(typeof self !== 'undefined' ? self : globalThis);

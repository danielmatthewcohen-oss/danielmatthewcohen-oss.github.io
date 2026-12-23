// Rules of chess, notation and board helpers. Used by the page, the engine worker and the tests.
// Squares are 0-63 with a8 = 0 and h1 = 63. Pieces are letters: capitals are White.
(function (root) {
'use strict';
const FILES = 'abcdefgh';
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const sqn = i => FILES[i & 7] + (8 - (i >> 3));
const sqi = s => (8 - +s[1]) * 8 + FILES.indexOf(s[0]);
const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
const PV = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const lo = p => p.toLowerCase();
const colr = p => p ? (p < 'a' ? 'w' : 'b') : '';
const other = c => c === 'w' ? 'b' : 'w';
const DR = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
const KN = [], KG = [], RAY = [];
const inb = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
for (let i = 0; i < 64; i++) {
  const r = i >> 3, c = i & 7;
  KN[i] = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]].filter(([a, b]) => inb(r + a, c + b)).map(([a, b]) => (r + a) * 8 + c + b);
  KG[i] = DR.filter(([a, b]) => inb(r + a, c + b)).map(([a, b]) => (r + a) * 8 + c + b);
  RAY[i] = DR.map(([a, b]) => { const o = []; let y = r + a, x = c + b; while (inb(y, x)) { o.push(y * 8 + x); y += a; x += b; } return o; });
}
const MASK = Array(64).fill(15); MASK[60] = 12; MASK[63] = 14; MASK[56] = 13; MASK[4] = 3; MASK[7] = 11; MASK[0] = 7;
const dist = (a, b) => Math.max(Math.abs((a >> 3) - (b >> 3)), Math.abs((a & 7) - (b & 7)));

/* ---------- positions ---------- */
// c: castling bits (1 K, 2 Q, 4 k, 8 q); ep: en passant square or -1; h: half-move clock; f: full-move number
function fromFen(fen) {
  const [pl, t, ca, ep, h, f] = fen.trim().split(/\s+/); const b = Array(64).fill(''); let i = 0;
  for (const ch of pl) { if (ch === '/') continue; if (ch >= '1' && ch <= '8') i += +ch; else b[i++] = ch; }
  let c = 0; if (ca && ca !== '-') { if (ca.includes('K')) c |= 1; if (ca.includes('Q')) c |= 2; if (ca.includes('k')) c |= 4; if (ca.includes('q')) c |= 8; }
  return { b, t: t || 'w', c, ep: ep && ep !== '-' ? sqi(ep) : -1, h: +h || 0, f: +f || 1, wk: b.indexOf('K'), bk: b.indexOf('k') };
}
function toFen(P) {
  let s = '';
  for (let r = 0; r < 8; r++) { let e = 0; for (let c = 0; c < 8; c++) { const p = P.b[r * 8 + c]; if (!p) e++; else { if (e) s += e; e = 0; s += p; } } if (e) s += e; if (r < 7) s += '/'; }
  const ca = (P.c & 1 ? 'K' : '') + (P.c & 2 ? 'Q' : '') + (P.c & 4 ? 'k' : '') + (P.c & 8 ? 'q' : '');
  return `${s} ${P.t} ${ca || '-'} ${P.ep >= 0 ? sqn(P.ep) : '-'} ${P.h} ${P.f}`;
}
const startPos = () => fromFen(START);
const clone = P => ({ ...P, b: P.b.slice() });
const kingOf = (P, c) => c === 'w' ? P.wk : P.bk;
const key = P => P.b.map(p => p || '.').join('') + P.t + P.c + P.ep;
const uci = m => sqn(m.f) + sqn(m.t) + (m.pr || '');

/* ---------- attacks ---------- */
function scanAttack(P, sq, by, all) {
  const b = P.b, r = sq >> 3, c = sq & 7, o = [];
  if (by === 'w') { if (r < 7) { if (c > 0 && b[sq + 7] === 'P') o.push(sq + 7); if (c < 7 && b[sq + 9] === 'P') o.push(sq + 9); } }
  else if (r > 0) { if (c > 0 && b[sq - 9] === 'p') o.push(sq - 9); if (c < 7 && b[sq - 7] === 'p') o.push(sq - 7); }
  if (o.length && !all) return o;
  const w = by === 'w', N = w ? 'N' : 'n', K = w ? 'K' : 'k', R = w ? 'R' : 'r', B = w ? 'B' : 'b', Q = w ? 'Q' : 'q';
  for (const s of KN[sq]) if (b[s] === N) { o.push(s); if (!all) return o; }
  for (const s of KG[sq]) if (b[s] === K) { o.push(s); if (!all) return o; }
  for (let d = 0; d < 8; d++) { const ray = RAY[sq][d]; for (let k = 0; k < ray.length; k++) { const p = b[ray[k]]; if (p) { if (p === Q || (d < 4 ? p === R : p === B)) { o.push(ray[k]); if (!all) return o; } break; } } }
  return o;
}
const attackedBy = (P, sq, by) => scanAttack(P, sq, by, false).length > 0;
const attackers = (P, sq, by) => scanAttack(P, sq, by, true);
const inCheck = (P, c) => { c = c || P.t; const k = kingOf(P, c); return k >= 0 && attackedBy(P, k, other(c)); };

/* ---------- moves ---------- */
// move: f from, t to, p piece, x captured piece, fl flag (dp, ep, ck, cq), pr promotion letter
function gen(P, caps) {
  const b = P.b, me = P.t, ms = [], white = me === 'w';
  const add = (f, t, p, x, fl, pr) => ms.push({ f, t, p, x: x || '', fl: fl || '', pr: pr || '' });
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (!p || colr(p) !== me) continue; const t = lo(p), r = i >> 3, c = i & 7;
    if (t === 'p') {
      const dir = white ? -8 : 8, start = white ? 6 : 1, last = white ? 0 : 7, one = i + dir;
      const push = (to, x, fl) => { if ((to >> 3) === last) { for (const q of 'qrbn') add(i, to, p, x, fl, q); } else add(i, to, p, x, fl); };
      if (!b[one] && (!caps || (one >> 3) === last)) { push(one, ''); if (!caps && r === start && !b[one + dir]) add(i, one + dir, p, '', 'dp'); }
      for (const dc of [-1, 1]) { const cc = c + dc; if (cc < 0 || cc > 7) continue; const to = one + dc, q = b[to];
        if (q && colr(q) !== me) push(to, q); else if (to === P.ep) add(i, to, p, white ? 'p' : 'P', 'ep'); }
    } else if (t === 'n' || t === 'k') {
      for (const s of (t === 'n' ? KN : KG)[i]) { const q = b[s]; if (q && colr(q) === me) continue; if (caps && !q) continue; add(i, s, p, q); }
      if (t === 'k' && !caps) { const o = white ? 'b' : 'w';
        if (white && i === 60) {
          if (P.c & 1 && !b[61] && !b[62] && b[63] === 'R' && !attackedBy(P, 60, o) && !attackedBy(P, 61, o) && !attackedBy(P, 62, o)) add(60, 62, p, '', 'ck');
          if (P.c & 2 && !b[59] && !b[58] && !b[57] && b[56] === 'R' && !attackedBy(P, 60, o) && !attackedBy(P, 59, o) && !attackedBy(P, 58, o)) add(60, 58, p, '', 'cq'); }
        if (!white && i === 4) {
          if (P.c & 4 && !b[5] && !b[6] && b[7] === 'r' && !attackedBy(P, 4, o) && !attackedBy(P, 5, o) && !attackedBy(P, 6, o)) add(4, 6, p, '', 'ck');
          if (P.c & 8 && !b[3] && !b[2] && !b[1] && b[0] === 'r' && !attackedBy(P, 4, o) && !attackedBy(P, 3, o) && !attackedBy(P, 2, o)) add(4, 2, p, '', 'cq'); }
      }
    } else { const ds = t === 'r' ? [0, 1, 2, 3] : t === 'b' ? [4, 5, 6, 7] : [0, 1, 2, 3, 4, 5, 6, 7];
      for (const d of ds) for (const s of RAY[i][d]) { const q = b[s]; if (q) { if (colr(q) !== me) add(i, s, p, q); break; } if (!caps) add(i, s, p, ''); } }
  }
  return ms;
}
function make(P, m) {
  const b = P.b, u = { m, c: P.c, ep: P.ep, h: P.h, x: b[m.t] };
  b[m.t] = m.pr ? (P.t === 'w' ? m.pr.toUpperCase() : m.pr) : m.p; b[m.f] = '';
  if (m.fl === 'ep') { const cs = m.t + (P.t === 'w' ? 8 : -8); u.epc = cs; u.x = b[cs]; b[cs] = ''; }
  else if (m.fl === 'ck') { b[m.f + 1] = b[m.f + 3]; b[m.f + 3] = ''; }
  else if (m.fl === 'cq') { b[m.f - 1] = b[m.f - 4]; b[m.f - 4] = ''; }
  if (m.p === 'K') P.wk = m.t; else if (m.p === 'k') P.bk = m.t;
  P.c &= MASK[m.f] & MASK[m.t];
  // the en passant square is only kept when an enemy pawn could use it, so repeated positions match
  P.ep = -1;
  if (m.fl === 'dp') { const w = P.t === 'w', ep = (m.f + m.t) >> 1, q = w ? 'p' : 'P', c = m.t & 7; if ((c > 0 && b[m.t - 1] === q) || (c < 7 && b[m.t + 1] === q)) P.ep = ep; }
  P.h = (lo(m.p) === 'p' || u.x) ? 0 : P.h + 1;
  if (P.t === 'b') P.f++;
  P.t = other(P.t);
  return u;
}
function unmake(P, u) {
  const m = u.m, b = P.b; P.t = other(P.t); if (P.t === 'b') P.f--;
  b[m.f] = m.p;
  if (m.fl === 'ep') { b[m.t] = ''; b[u.epc] = u.x; } else b[m.t] = u.x;
  if (m.fl === 'ck') { b[m.f + 3] = b[m.f + 1]; b[m.f + 1] = ''; }
  else if (m.fl === 'cq') { b[m.f - 4] = b[m.f - 1]; b[m.f - 1] = ''; }
  if (m.p === 'K') P.wk = m.f; else if (m.p === 'k') P.bk = m.f;
  P.c = u.c; P.ep = u.ep; P.h = u.h;
}
function legal(P) { const me = P.t; return gen(P).filter(m => { const u = make(P, m); const ok = !attackedBy(P, kingOf(P, me), P.t); unmake(P, u); return ok; }); }
const find = (P, u) => legal(P).find(m => uci(m) === u) || legal(P).find(m => uci(m) === u + 'q') || null;
function play(P, u) { const m = typeof u === 'string' ? find(P, u) : u; if (!m) return null; const Q = clone(P); make(Q, m); return Q; }

/* ---------- notation ---------- */
function san(P, m, ls) {
  ls = ls || legal(P); let s; const t = lo(m.p);
  if (m.fl === 'ck') s = 'O-O'; else if (m.fl === 'cq') s = 'O-O-O';
  else if (t === 'p') { s = m.x ? FILES[m.f & 7] + 'x' + sqn(m.t) : sqn(m.t); if (m.pr) s += '=' + m.pr.toUpperCase(); }
  else { s = t.toUpperCase(); const o = ls.filter(x => x.f !== m.f && x.p === m.p && x.t === m.t);
    if (o.length) { const sf = o.some(x => (x.f & 7) === (m.f & 7)), sr = o.some(x => (x.f >> 3) === (m.f >> 3)); s += !sf ? FILES[m.f & 7] : !sr ? String(8 - (m.f >> 3)) : sqn(m.f); }
    if (m.x) s += 'x'; s += sqn(m.t); }
  const u = make(P, m); if (inCheck(P, P.t)) s += legal(P).length ? '+' : '#'; unmake(P, u);
  return s;
}
const cleanSan = s => s.replace(/0/g, 'O').replace(/[+#!?]+$/g, '').replace(/=/g, '').replace(/^P(?=[a-h])/, '').replace(/e\.p\.?/, '').trim();
// Finds the legal move a person typed: "Nf3", "e4", "exd5", "e8=Q", "O-O" or "g1f3".
function parseSan(P, txt) {
  const ls = legal(P), c = cleanSan(txt); if (!c) return null;
  const hit = ls.filter(m => cleanSan(san(P, m, ls)) === c); if (hit.length) return hit[0];
  const low = c.toLowerCase().replace(/[-x]/g, ''); const u = ls.find(m => uci(m) === low || uci(m) === low + 'q'); if (u) return u;
  // tolerate over-specified moves such as "Ngf3" or "R1e2"
  const mm = /^([KQRBN])([a-h])?([1-8])?x?([a-h][1-8])$/.exec(c);
  if (mm) { const o = ls.filter(m => lo(m.p) === mm[1].toLowerCase() && sqn(m.t) === mm[4] && (!mm[2] || FILES[m.f & 7] === mm[2]) && (!mm[3] || String(8 - (m.f >> 3)) === mm[3])); if (o.length === 1) return o[0]; }
  return null;
}
// Turns a list of uci moves into numbered notation starting from position P.
function lineText(P, ucis) {
  const Q = clone(P); const out = [];
  ucis.forEach((u, i) => { const m = typeof u === 'string' ? find(Q, u) : u; if (!m) return; const s = san(Q, m); out.push((Q.t === 'w' ? Q.f + '.' : i === 0 ? Q.f + '…' : '') + s); make(Q, m); });
  return out.join(' ');
}
function lineSans(P, ucis) { const Q = clone(P), o = []; for (const u of ucis) { const m = find(Q, u); if (!m) break; o.push(san(Q, m)); make(Q, m); } return o; }

function parsePgn(text) {
  const tags = {}; text = text.replace(/\r/g, '');
  const re = /\[\s*(\w+)\s+"([^"]*)"\s*\]/g; let m; while ((m = re.exec(text))) tags[m[1]] = m[2];
  let body = text.replace(/\[\s*\w+\s+"[^"]*"\s*\]/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ').replace(/\$\d+/g, ' ');
  while (/\([^()]*\)/.test(body)) body = body.replace(/\([^()]*\)/g, ' ');
  const res = (body.match(/(1-0|0-1|1\/2-1\/2|\*)\s*$/) || [])[1] || tags.Result || '*';
  body = body.replace(/(1-0|0-1|1\/2-1\/2|\*)/g, ' ').replace(/\d+\s*\.(\s*\.\.)?|…/g, ' ');
  const toks = body.split(/[\s.]+/).filter(Boolean);
  const P = tags.FEN ? fromFen(tags.FEN) : startPos(), first = toFen(P), moves = [];
  for (const t of toks) { const mv = parseSan(P, t); if (!mv) { if (/^[!?]+$/.test(t)) continue; return { tags, fen: first, moves, result: res, error: `I couldn't read "${t}" at move ${P.f}${P.t === 'w' ? '' : ' (Black)'}.` }; } moves.push(uci(mv)); make(P, mv); }
  return { tags, fen: first, moves, result: res };
}
function toPgn(fen, moves, tags) {
  const P = fromFen(fen); let s = Object.entries(tags || {}).map(([k, v]) => `[${k} "${String(v).replace(/"/g, "'")}"]`).join('\n') + '\n\n', line = '';
  moves.forEach((u, i) => { const m = find(P, u); if (!m) return; line += (P.t === 'w' ? P.f + '. ' : i === 0 ? P.f + '... ' : '') + san(P, m) + ' '; make(P, m); });
  return s + line + ((tags && tags.Result) || '*');
}

/* ---------- exchanges and loose pieces ---------- */
// Net material (in hundredths of a pawn) the side to move wins by capturing on m.t, with best play by both on that square.
function see(P, m) {
  const Q = clone(P); let side = P.t; const gain = [m.fl === 'ep' ? VAL.p : m.x ? VAL[lo(m.x)] : 0];
  if (m.pr) gain[0] += VAL[m.pr] - VAL.p;
  let on = m.pr ? VAL[m.pr] : VAL[lo(m.p)]; Q.b[m.t] = m.p; Q.b[m.f] = ''; if (m.fl === 'ep') Q.b[m.t + (side === 'w' ? 8 : -8)] = '';
  side = other(side);
  for (let d = 1; d < 32; d++) {
    const at = attackers(Q, m.t, side); if (!at.length) break;
    at.sort((a, b) => VAL[lo(Q.b[a])] - VAL[lo(Q.b[b])]); const a = at[0];
    if (lo(Q.b[a]) === 'k' && attackers(Q, m.t, other(side)).length) break;
    gain[d] = on - gain[d - 1]; on = VAL[lo(Q.b[a])]; Q.b[m.t] = Q.b[a]; Q.b[a] = ''; side = other(side);
  }
  for (let d = gain.length - 1; d > 0; d--) gain[d - 1] = -Math.max(-gain[d - 1], gain[d]);
  return gain[0];
}
// Pieces of colour `col` that the other side could win material by capturing right now.
function loose(P, col) {
  const Q = clone(P); Q.t = other(col); Q.ep = -1; const best = {};
  for (const m of legal(Q)) { if (!m.x || lo(m.x) === 'k') continue; const g = see(Q, m); if (g > 0 && (!best[m.t] || g > best[m.t].gain)) best[m.t] = { sq: m.t, p: m.x, gain: g, by: m.f }; }
  return Object.values(best).sort((a, b) => b.gain - a.gain);
}
const material = (P, c) => P.b.reduce((s, p) => s + (p && colr(p) === c && lo(p) !== 'k' ? PV[lo(p)] : 0), 0);
const balance = (P, c) => material(P, c) - material(P, other(c));
function phase(P) { let ph = 0; for (const p of P.b) { if (!p) continue; const t = lo(p); if (t === 'n' || t === 'b') ph++; else if (t === 'r') ph += 2; else if (t === 'q') ph += 4; } return Math.min(ph, 24); }
function insufficient(P) { const ps = P.b.filter(p => p && lo(p) !== 'k'); return !ps.length || (ps.length === 1 && 'nb'.includes(lo(ps[0]))); }
// Result of the position, or null while the game goes on. `counts` maps position keys to how often they were seen.
function status(P, counts) {
  if (!legal(P).length) return inCheck(P) ? { res: P.t === 'w' ? '0-1' : '1-0', how: 'checkmate' } : { res: '1/2-1/2', how: 'stalemate' };
  if (insufficient(P)) return { res: '1/2-1/2', how: 'not enough pieces left to checkmate' };
  if (counts && counts[key(P)] >= 3) return { res: '1/2-1/2', how: 'the same position three times' };
  if (P.h >= 100) return { res: '1/2-1/2', how: 'fifty moves without a capture or pawn move' };
  return null;
}
const winPct = cp => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
const MATE = 30000, isMate = s => Math.abs(s) > MATE - 1000, mateIn = s => Math.ceil((MATE - Math.abs(s)) / 2);

root.Core = { FILES, START, sqn, sqi, VAL, PV, NAME, lo, colr, other, KN, KG, RAY, dist, fromFen, toFen, startPos, clone, kingOf, key, uci, scanAttack, attackedBy, attackers, inCheck,
  gen, make, unmake, legal, find, play, san, cleanSan, parseSan, lineText, lineSans, parsePgn, toPgn, see, loose, material, balance, phase, insufficient, status, winPct, MATE, isMate, mateIn };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Core;
})(typeof self !== 'undefined' ? self : globalThis);

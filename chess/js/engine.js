// The chess engine: a fast search used to judge moves, and the computer opponents built on top of it.
// It keeps its own compact board (0x88) and talks to the rest of the app in FEN and uci moves ("e2e4").
(function (root) {
'use strict';
const MATE = 30000, INF = 32000;
// piece codes: 1 pawn, 2 knight, 3 bishop, 4 rook, 5 queen, 6 king; add 8 for Black
const B = new Int8Array(128), PL = new Int16Array(256), PN = new Int32Array(16), IDX = new Int8Array(128); // PL: piece lists, 16 slots a piece code
let stm = 0, castle = 0, ep = -1, half = 0, hlo = 0, hhi = 0, plo = 0, phi = 0, mgS = 0, egS = 0, ph = 0, ply = 0;
const KS = new Int16Array(2);
const OFF = { 2: [-33, -31, -18, -14, 14, 18, 31, 33], 3: [-17, -15, 15, 17], 4: [-16, -1, 1, 16], 5: [-17, -16, -15, -1, 1, 15, 16, 17], 6: [-17, -16, -15, -1, 1, 15, 16, 17] };
const CODE = { P: 1, N: 2, B: 3, R: 4, Q: 5, K: 6, p: 9, n: 10, b: 11, r: 12, q: 13, k: 14 };
const VALS = [0, 100, 320, 330, 500, 950, 20000, 0, 0, 100, 320, 330, 500, 950, 20000, 0];
const to88 = i => ((i >> 3) << 4) | (i & 7);
const FL = 'abcdefgh', nm = s => FL[s & 7] + (8 - (s >> 4)), sq = t => ((8 - +t[1]) << 4) | FL.indexOf(t[0]);
// castling rights lost when a move touches a square
const CM = new Uint8Array(128).fill(15); CM[0x74] = 12; CM[0x77] = 14; CM[0x70] = 13; CM[0x04] = 3; CM[0x07] = 11; CM[0x00] = 7;

/* ---------- square values (PeSTO tables, blended between middlegame and endgame) ---------- */
const MGV = [0, 82, 337, 365, 477, 1025, 0], EGV = [0, 94, 281, 297, 512, 936, 0], PHV = [0, 0, 1, 1, 2, 4, 0, 0];
const T = {
mg1: '0 0 0 0 0 0 0 0 98 134 61 95 68 126 34 -11 -6 7 26 31 65 56 25 -20 -14 13 6 21 23 12 17 -23 -27 -2 -5 12 17 6 10 -25 -26 -4 -4 -10 3 3 33 -12 -35 -1 -20 -23 -15 24 38 -22 0 0 0 0 0 0 0 0',
eg1: '0 0 0 0 0 0 0 0 178 173 158 134 147 132 165 187 94 100 85 67 56 53 82 84 32 24 13 5 -2 4 17 17 13 9 -3 -7 -7 -8 3 -1 4 7 -6 1 0 -5 -1 -8 13 8 8 10 13 0 2 -7 0 0 0 0 0 0 0 0',
mg2: '-167 -89 -34 -49 61 -97 -15 -107 -73 -41 72 36 23 62 7 -17 -47 60 37 65 84 129 73 44 -9 17 19 53 37 69 18 22 -13 4 16 13 28 19 21 -8 -23 -9 12 10 19 17 25 -16 -29 -53 -12 -3 -1 18 -14 -19 -105 -21 -58 -33 -17 -28 -19 -23',
eg2: '-58 -38 -13 -28 -31 -27 -63 -99 -25 -8 -25 -2 -9 -25 -24 -52 -24 -20 10 9 -1 -9 -19 -41 -17 3 22 22 22 11 8 -18 -18 -6 16 25 16 17 4 -18 -23 -3 -1 15 10 -3 -20 -22 -42 -20 -10 -5 -2 -20 -23 -44 -29 -51 -23 -15 -22 -18 -50 -64',
mg3: '-29 4 -82 -37 -25 -42 7 -8 -26 16 -18 -13 30 59 18 -47 -16 37 43 40 35 50 37 -2 -4 5 19 50 37 37 7 -2 -6 13 13 26 34 12 10 4 0 15 15 15 14 27 18 10 4 15 16 0 7 21 33 1 -33 -3 -14 -21 -13 -12 -39 -21',
eg3: '-14 -21 -11 -8 -7 -9 -17 -24 -8 -4 7 -12 -3 -13 -4 -14 2 -8 0 -1 -2 6 0 4 -3 9 12 9 14 10 3 2 -6 3 13 19 7 10 -3 -9 -12 -3 8 10 13 3 -7 -15 -14 -18 -7 -1 4 -9 -15 -27 -23 -9 -23 -5 -9 -16 -5 -17',
mg4: '32 42 32 51 63 9 31 43 27 32 58 62 80 67 26 44 -5 19 26 36 17 45 61 16 -24 -11 7 26 24 35 -8 -20 -36 -26 -12 -1 9 -7 6 -23 -45 -25 -16 -17 3 0 -5 -33 -44 -16 -20 -9 -1 11 -6 -71 -19 -13 1 17 16 7 -37 -26',
eg4: '13 10 18 15 12 12 8 5 11 13 13 11 -3 3 8 3 7 7 7 5 4 -3 -5 -3 4 3 13 1 2 1 -1 2 3 5 8 4 -5 -6 -8 -11 -4 0 -5 -1 -7 -12 -8 -16 -6 -6 0 2 -9 -9 -11 -3 -9 2 3 -1 -5 -13 4 -20',
mg5: '-28 0 29 12 59 44 43 45 -24 -39 -5 1 -16 57 28 54 -13 -17 7 8 29 56 47 57 -27 -27 -16 -16 -1 17 -2 1 -9 -26 -9 -10 -2 -4 3 -3 -14 2 -11 -2 -5 2 14 5 -35 -8 11 2 8 15 -3 1 -1 -18 -9 10 -15 -25 -31 -50',
eg5: '-9 22 22 27 27 19 10 20 -17 20 32 41 58 25 30 0 -20 6 9 49 47 35 19 9 3 22 24 45 57 40 57 36 -18 28 19 47 31 34 39 23 -16 -27 15 6 9 17 10 5 -22 -23 -30 -16 -16 -23 -36 -32 -33 -28 -22 -43 -5 -32 -20 -41',
mg6: '-65 23 16 -15 -56 -34 2 13 29 -1 -20 -7 -8 -4 -38 -29 -9 24 2 -16 -20 6 22 -22 -17 -20 -12 -27 -30 -25 -14 -36 -49 -1 -27 -39 -46 -44 -33 -51 -14 -14 -22 -46 -44 -30 -15 -27 1 7 -8 -64 -43 -16 9 8 -15 36 12 -54 8 -28 24 14',
eg6: '-74 -35 -18 -18 -11 15 4 -17 -12 17 14 17 17 38 23 11 10 17 23 15 20 45 44 13 -8 22 24 27 26 33 26 3 -18 -4 21 24 27 23 9 -11 -19 -3 11 21 23 16 7 -9 -27 -11 4 13 14 4 -5 -17 -53 -34 -21 -11 -28 -14 -24 -43' };
const MG = new Int16Array(16 * 128), EG = new Int16Array(16 * 128);
for (let t = 1; t <= 6; t++) {
  const a = T['mg' + t].split(' ').map(Number), b = T['eg' + t].split(' ').map(Number);
  for (let i = 0; i < 64; i++) { const w = to88(i), bl = to88(i ^ 56);
    MG[t * 128 + w] = a[i] + MGV[t]; EG[t * 128 + w] = b[i] + EGV[t]; MG[(t + 8) * 128 + bl] = -(a[i] + MGV[t]); EG[(t + 8) * 128 + bl] = -(b[i] + EGV[t]); }
}

/* ---------- position hashing ---------- */
let seed = 0x2545F491; const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
const ZL = new Int32Array(16 * 128), ZH = new Int32Array(16 * 128), ZC = new Int32Array(32), ZE = new Int32Array(256);
for (let i = 0; i < ZL.length; i++) { ZL[i] = rnd(); ZH[i] = rnd(); }
for (let i = 0; i < 32; i++) ZC[i] = rnd();
for (let i = 0; i < 256; i++) ZE[i] = rnd();
const ZSL = rnd(), ZSH = rnd();

function put(p, s) {
  B[s] = p; IDX[s] = PN[p]; PL[p * 16 + PN[p]++] = s; const k = p * 128 + s;
  hlo ^= ZL[k]; hhi ^= ZH[k]; mgS += MG[k]; egS += EG[k]; ph += PHV[p & 7];
  if ((p & 7) === 1) { plo ^= ZL[k]; phi ^= ZH[k]; } else if ((p & 7) === 6) KS[p >> 3] = s;
}
function rem(s) {
  const p = B[s], i = IDX[s], last = PL[p * 16 + --PN[p]]; PL[p * 16 + i] = last; IDX[last] = i; B[s] = 0; const k = p * 128 + s;
  hlo ^= ZL[k]; hhi ^= ZH[k]; mgS -= MG[k]; egS -= EG[k]; ph -= PHV[p & 7];
  if ((p & 7) === 1) { plo ^= ZL[k]; phi ^= ZH[k]; }
}
function mov(f, t) {
  const p = B[f], i = IDX[f]; PL[p * 16 + i] = t; IDX[t] = i; B[t] = p; B[f] = 0; const a = p * 128 + f, b = p * 128 + t;
  hlo ^= ZL[a] ^ ZL[b]; hhi ^= ZH[a] ^ ZH[b]; mgS += MG[b] - MG[a]; egS += EG[b] - EG[a];
  if ((p & 7) === 1) { plo ^= ZL[a] ^ ZL[b]; phi ^= ZH[a] ^ ZH[b]; } else if ((p & 7) === 6) KS[p >> 3] = t;
}
function setFen(fen) {
  B.fill(0); PN.fill(0); hlo = hhi = plo = phi = mgS = egS = ph = 0; ply = 0;
  const [pl, t, ca, e, h] = fen.trim().split(/\s+/); let i = 0;
  for (const c of pl) { if (c === '/') continue; if (c >= '1' && c <= '8') i += +c; else put(CODE[c], to88(i++)); }
  stm = t === 'b' ? 1 : 0; castle = 0;
  if (ca) { if (ca.includes('K')) castle |= 1; if (ca.includes('Q')) castle |= 2; if (ca.includes('k')) castle |= 4; if (ca.includes('q')) castle |= 8; }
  ep = e && e !== '-' ? sq(e) : -1; half = +h || 0;
  hlo ^= ZC[castle]; hhi ^= ZC[castle + 16];
  if (ep >= 0) { hlo ^= ZE[ep]; hhi ^= ZE[ep + 128]; }
  if (stm) { hlo ^= ZSL; hhi ^= ZSH; }
}

/* ---------- attacks ---------- */
const NOFF = OFF[2], KOFF = OFF[6];
function attacked(s, by) { // is square s attacked by side `by`?
  const c = by << 3;
  if (by === 0) { let q = s + 15; if (!(q & 0x88) && B[q] === 1) return true; q = s + 17; if (!(q & 0x88) && B[q] === 1) return true; }
  else { let q = s - 15; if (!(q & 0x88) && B[q] === 9) return true; q = s - 17; if (!(q & 0x88) && B[q] === 9) return true; }
  const n = c + 2, k = c + 6;
  for (let i = 0; i < 8; i++) { let q = s + NOFF[i]; if (!(q & 0x88) && B[q] === n) return true; q = s + KOFF[i]; if (!(q & 0x88) && B[q] === k) return true; }
  const b = c + 3, r = c + 4, qn = c + 5;
  for (let i = 0; i < 8; i++) {
    const o = KOFF[i], line = (o & 1) && o !== 1 && o !== -1 ? b : r; let q = s + o;
    while (!(q & 0x88)) { const p = B[q]; if (p) { if (p === qn || p === line) return true; break; } q += o; }
  }
  return false;
}

/* ---------- moves: packed as from | to<<7 | promotion<<14 | flag<<17 (1 double push, 2 en passant, 3 castle) ---------- */
const MS = Array.from({ length: 130 }, () => new Int32Array(256)), SC = Array.from({ length: 130 }, () => new Int32Array(256));
function gen(ms, caps) {
  let n = 0; const c = stm << 3, enemy = stm ^ 1;
  const pw = c + 1, dir = stm ? 16 : -16, start = stm ? 1 : 6, last = stm ? 7 : 0;
  for (let i = PN[pw] - 1; i >= 0; i--) {
    const f = PL[pw * 16 + i], one = f + dir;
    if (!B[one]) {
      if ((one >> 4) === last) { for (let q = 5; q >= 2; q--) if (!caps || q === 5) ms[n++] = f | one << 7 | q << 14; }
      else if (!caps) { ms[n++] = f | one << 7; if ((f >> 4) === start && !B[one + dir]) ms[n++] = f | (one + dir) << 7 | 1 << 17; }
    }
    for (let d = -1; d <= 1; d += 2) {
      const t = one + d; if (t & 0x88) continue; const x = B[t];
      if (x && (x >> 3) === enemy) { if ((t >> 4) === last) { for (let q = 5; q >= 2; q--) if (!caps || q === 5) ms[n++] = f | t << 7 | q << 14; } else ms[n++] = f | t << 7; }
      else if (ep >= 0 && t === ep) ms[n++] = f | t << 7 | 2 << 17;
    }
  }
  for (let t = 2; t <= 6; t++) {
    const p = c + t, off = OFF[t], slide = t > 2 && t < 6;
    for (let i = PN[p] - 1; i >= 0; i--) { const f = PL[p * 16 + i];
      for (let j = 0; j < off.length; j++) { let s = f + off[j];
        while (!(s & 0x88)) { const x = B[s]; if (x) { if ((x >> 3) === enemy) ms[n++] = f | s << 7; break; } if (!caps) ms[n++] = f | s << 7; if (!slide) break; s += off[j]; } } }
  }
  if (!caps && castle) {
    if (stm === 0) {
      if ((castle & 1) && !B[0x75] && !B[0x76] && !attacked(0x74, 1) && !attacked(0x75, 1)) ms[n++] = 0x74 | 0x76 << 7 | 3 << 17;
      if ((castle & 2) && !B[0x73] && !B[0x72] && !B[0x71] && !attacked(0x74, 1) && !attacked(0x73, 1)) ms[n++] = 0x74 | 0x72 << 7 | 3 << 17;
    } else {
      if ((castle & 4) && !B[5] && !B[6] && !attacked(4, 0) && !attacked(5, 0)) ms[n++] = 4 | 6 << 7 | 3 << 17;
      if ((castle & 8) && !B[3] && !B[2] && !B[1] && !attacked(4, 0) && !attacked(3, 0)) ms[n++] = 4 | 2 << 7 | 3 << 17;
    }
  }
  return n;
}
// undo stack, ten slots per move; slot 9 marks a skipped turn ("null move")
const US = new Int32Array(1400 * 10); let up = 0;
const HL = new Int32Array(2048), HH = new Int32Array(2048); let hn = 0; // hashes of earlier positions, to spot repetitions
function make(m) {
  const f = m & 127, t = (m >> 7) & 127, pr = (m >> 14) & 7, fl = m >> 17, me = stm; let x = B[t];
  const u = up; US[u] = m; US[u + 1] = castle; US[u + 2] = ep; US[u + 3] = half; US[u + 4] = hlo; US[u + 5] = hhi; US[u + 7] = plo; US[u + 8] = phi; US[u + 9] = 0; up += 10;
  HL[hn] = hlo; HH[hn++] = hhi;
  const pawn = (B[f] & 7) === 1;
  if (x) rem(t);
  if (fl === 2) { const cs = t + (me ? -16 : 16); x = B[cs]; rem(cs); }
  US[u + 6] = x;
  mov(f, t); if (pr) { rem(t); put((me << 3) + pr, t); }
  if (fl === 3) { if (t > f) mov(f + 3, f + 1); else mov(f - 4, f - 1); }
  hlo ^= ZC[castle]; hhi ^= ZC[castle + 16]; castle &= CM[f] & CM[t]; hlo ^= ZC[castle]; hhi ^= ZC[castle + 16];
  if (ep >= 0) { hlo ^= ZE[ep]; hhi ^= ZE[ep + 128]; ep = -1; }
  if (fl === 1) { const q = me ? 1 : 9; if ((!((t - 1) & 0x88) && B[t - 1] === q) || (!((t + 1) & 0x88) && B[t + 1] === q)) { ep = (f + t) >> 1; hlo ^= ZE[ep]; hhi ^= ZE[ep + 128]; } }
  half = pawn || x ? 0 : half + 1; stm ^= 1; hlo ^= ZSL; hhi ^= ZSH; ply++;
  if (attacked(KS[me], stm)) { unmake(); return false; }
  return true;
}
function unmake() {
  up -= 10; hn--; const u = up; stm ^= 1; ply--;
  if (!US[u + 9]) {
    const m = US[u], f = m & 127, t = (m >> 7) & 127, pr = (m >> 14) & 7, fl = m >> 17, x = US[u + 6];
    if (fl === 3) { if (t > f) mov(f + 1, f + 3); else mov(f - 1, f - 4); }
    if (pr) { rem(t); put((stm << 3) + 1, t); }
    mov(t, f); if (x) put(x, fl === 2 ? t + (stm ? -16 : 16) : t);
    castle = US[u + 1]; plo = US[u + 7]; phi = US[u + 8];
  }
  ep = US[u + 2]; half = US[u + 3]; hlo = US[u + 4]; hhi = US[u + 5];
}
function makeNull() {
  const u = up; US[u] = 0; US[u + 2] = ep; US[u + 3] = half; US[u + 4] = hlo; US[u + 5] = hhi; US[u + 9] = 1; up += 10; HL[hn] = hlo; HH[hn++] = hhi;
  if (ep >= 0) { hlo ^= ZE[ep]; hhi ^= ZE[ep + 128]; ep = -1; } half = 0; stm ^= 1; hlo ^= ZSL; hhi ^= ZSH; ply++;
}

/* ---------- evaluation ---------- */
// style: how much a player cares about each theme (1 = normal). Used by the computer personalities.
const NEUTRAL = { atk: 1, shel: 1, str: 1, pas: 1, mob: 1, bp: 1, mat: 1 }; let ST = NEUTRAL;
const PH_N = 1 << 12, PKL = new Int32Array(PH_N), PKH = new Int32Array(PH_N), PMG = new Int16Array(PH_N), PEG = new Int16Array(PH_N), PPS = new Int32Array(PH_N * 2);
const PASSM = [0, 5, 8, 14, 28, 50, 85, 0], PASSE = [0, 10, 14, 26, 50, 88, 140, 0];
// per-file summaries (files are numbered 1-8 so 0 and 9 are always empty): counts, and the smallest and largest row with a pawn
const PF = new Int8Array(PH_N * 64); let F = 0; const WF = 0, BF = 10, WMIN = 20, WMAX = 30, BMIN = 40, BMAX = 50;
let pmg = 0, peg = 0, wPass = 0, bPass = 0; // wPass, bPass: bit masks of files with a passed pawn
const at = (s, p) => !(s & 0x88) && B[s] === p;
function pawns() {
  const slot = plo & (PH_N - 1); F = slot * 64;
  if (PKL[slot] === plo && PKH[slot] === phi && (plo || phi)) { pmg = PMG[slot]; peg = PEG[slot]; wPass = PPS[slot * 2]; bPass = PPS[slot * 2 + 1]; return; }
  PF.fill(0, F, F + WMIN); PF.fill(9, F + WMIN, F + WMAX); PF.fill(-1, F + WMAX, F + BMIN); PF.fill(9, F + BMIN, F + BMAX); PF.fill(-1, F + BMAX, F + 60);
  for (let i = 0; i < PN[1]; i++) { const s = PL[16 + i], f = F + (s & 7) + 1, r = s >> 4; PF[f]++; if (r < PF[f + WMIN]) PF[f + WMIN] = r; if (r > PF[f + WMAX]) PF[f + WMAX] = r; }
  for (let i = 0; i < PN[9]; i++) { const s = PL[144 + i], f = F + (s & 7) + 1, r = s >> 4; PF[f + BF]++; if (r < PF[f + BMIN]) PF[f + BMIN] = r; if (r > PF[f + BMAX]) PF[f + BMAX] = r; }
  let mg = 0, eg = 0; wPass = bPass = 0;
  for (let i = 0; i < PN[1]; i++) {
    const s = PL[16 + i], f = F + (s & 7) + 1, r = s >> 4;
    if (PF[f] > 1) { mg -= 6; eg -= 12; }
    if (!PF[f - 1] && !PF[f + 1]) { mg -= 12; eg -= 14; if (!PF[f + BF]) mg -= 6; }
    else if (at(s + 15, 1) || at(s + 17, 1)) { mg += 6; eg += 4; }
    else if (PF[f + WMAX - 1] < r && PF[f + WMAX + 1] < r && (at(s - 31, 9) || at(s - 33, 9))) { mg -= 8; eg -= 10; } // backward
    if (PF[f + BMIN - 1] >= r && PF[f + BMIN] >= r && PF[f + BMIN + 1] >= r) { const a = 7 - r; mg += PASSM[a]; eg += PASSE[a]; wPass |= 1 << (s & 7); }
  }
  for (let i = 0; i < PN[9]; i++) {
    const s = PL[144 + i], f = F + (s & 7) + 1, r = s >> 4;
    if (PF[f + BF] > 1) { mg += 6; eg += 12; }
    if (!PF[f + BF - 1] && !PF[f + BF + 1]) { mg += 12; eg += 14; if (!PF[f]) mg += 6; }
    else if (at(s - 15, 9) || at(s - 17, 9)) { mg -= 6; eg -= 4; }
    else if (PF[f + BMIN - 1] > r && PF[f + BMIN + 1] > r && (at(s + 31, 1) || at(s + 33, 1))) { mg += 8; eg += 10; }
    if (PF[f + WMAX - 1] <= r && PF[f + WMAX] <= r && PF[f + WMAX + 1] <= r) { mg -= PASSM[r]; eg -= PASSE[r]; bPass |= 1 << (s & 7); }
  }
  PKL[slot] = plo; PKH[slot] = phi; PMG[slot] = pmg = mg; PEG[slot] = peg = eg; PPS[slot * 2] = wPass; PPS[slot * 2 + 1] = bPass;
}
const DIST = new Uint8Array(128 * 128), NEAR = new Uint8Array(128 * 128);
for (let a = 0; a < 128; a++) for (let b = 0; b < 128; b++) { const d = Math.max(Math.abs((a >> 4) - (b >> 4)), Math.abs((a & 7) - (b & 7))); DIST[a * 128 + b] = d; if (d <= 1 && !(a & 0x88) && !(b & 0x88)) NEAR[a * 128 + b] = 1; }
const MOBM = [0, 0, 4, 4, 2, 1], MOBE = [0, 0, 3, 4, 4, 2], MOBC = [0, 0, 4, 6, 7, 13], ATW = [0, 0, 20, 20, 32, 60], SAFE = [0, 0, 50, 75, 88, 94, 97, 99];
let mobMg = 0, mobEg = 0;
function sideMob(c) { // mobility and king pressure for one side; returns the attack score
  const o = c << 3, ek = KS[c ^ 1] * 128, epw = c ? 1 : 9, e1 = c ? 15 : -15, e2 = c ? 17 : -17; let mg = 0, eg = 0, na = 0, w = 0;
  for (let t = 2; t <= 5; t++) {
    const p = o + t, off = OFF[t], ln = off.length;
    for (let i = PN[p] - 1; i >= 0; i--) {
      const f = PL[p * 16 + i]; let n = 0, hit = 0;
      for (let j = 0; j < ln; j++) { let s = f + off[j];
        while (!(s & 0x88)) { const x = B[s];
          if (NEAR[ek + s]) hit++;
          if (x && (x >> 3) === c) break;
          if (!at(s + e1, epw) && !at(s + e2, epw)) n++; // squares covered by enemy pawns don't count
          if (x || t === 2) break; s += off[j]; } }
      mg += MOBM[t] * (n - MOBC[t]); eg += MOBE[t] * (n - MOBC[t]);
      if (hit) { na++; w += ATW[t] * (hit > 3 ? 3 : hit); }
    }
  }
  mobMg = mg; mobEg = eg; return (w * SAFE[na > 7 ? 7 : na] / 100) | 0;
}
function shelter(c) {
  const k = KS[c], f = (k & 7) + 1, r = k >> 4; let s = 0;
  for (let x = f > 1 ? f - 1 : 1; x <= f + 1 && x <= 8; x++) {
    const own = PF[F + x + (c ? BF : WF)], op = PF[F + x + (c ? WF : BF)];
    if (!own) s -= op ? 16 : 26; else { const d = c ? PF[F + BMIN + x] - r : r - PF[F + WMAX + x]; if (d < 1) s -= 14; else if (d > 2) s -= 10; else if (d === 2) s -= 4; }
    if (op) { const e = c ? PF[F + WMIN + x] - r : r - PF[F + BMAX + x]; if (e > 0 && e <= 3) s -= (4 - e) * 5; }
  }
  return s;
}
function mop(c) { // reward pushing a lone king to the edge (or the right corner, with bishop and knight)
  const k = KS[c ^ 1], r = k >> 4, f = k & 7, o = c << 3;
  let e = (Math.max(3 - r, r - 4) + Math.max(3 - f, f - 4)) * 14 + (14 - Math.abs((KS[0] >> 4) - (KS[1] >> 4)) - Math.abs((KS[0] & 7) - (KS[1] & 7))) * 8;
  if (PN[o + 2] === 1 && PN[o + 3] === 1 && !PN[o + 4] && !PN[o + 5]) { const b = PL[(o + 3) * 16], dark = ((b >> 4) + b) & 1; const d = dark ? Math.min(DIST[k * 128 + 0x70], DIST[k * 128 + 7]) : Math.min(DIST[k * 128], DIST[k * 128 + 0x77]); e += (7 - d) * 30; }
  return e;
}
// King and pawn against king, solved exactly by working backwards. Index: side to move, strong king, weak king, pawn (files a-d).
let KPK = null;
function buildKpk() {
  // squares 0-63 with a8 = 0; the pawn belongs to White and moves towards row 0. 0 unknown/draw, 1 White wins, 2 illegal
  const T = new Uint8Array(2 * 64 * 64 * 64), id = (t, wk, bk, p) => ((t << 6 | wk) << 6 | bk) << 6 | p, near = (a, b) => Math.max(Math.abs((a >> 3) - (b >> 3)), Math.abs((a & 7) - (b & 7)));
  const KM = Array.from({ length: 64 }, (_, i) => { const o = []; for (let j = 0; j < 64; j++) if (j !== i && near(i, j) === 1) o.push(j); return o; });
  const patt = (p, s) => (s === p - 9 && (p & 7) > 0) || (s === p - 7 && (p & 7) < 7), todo = [];
  for (let p = 8; p < 56; p++) { if ((p & 7) > 3) continue; for (let wk = 0; wk < 64; wk++) for (let bk = 0; bk < 64; bk++) {
    const bad = wk === bk || wk === p || bk === p || near(wk, bk) < 2; if (bad) { T[id(0, wk, bk, p)] = T[id(1, wk, bk, p)] = 2; continue; }
    if (patt(p, bk)) T[id(0, wk, bk, p)] = 2; // White to move with Black in check cannot happen
    else if (p < 16 && wk !== p - 8 && bk !== p - 8 && (near(bk, p - 8) > 1 || near(wk, p - 8) === 1)) T[id(0, wk, bk, p)] = 1; // promotes safely
    todo.push(wk << 12 | bk << 6 | p); } }
  for (let ch = true; ch;) { ch = false;
    for (const x of todo) { const wk = x >> 12, bk = (x >> 6) & 63, p = x & 63; let i = id(1, wk, bk, p);
      if (!T[i]) { let any = false, all = true; for (const t of KM[bk]) { if (near(t, wk) < 2 || patt(p, t)) continue; any = true; if (t === p || T[id(0, wk, t, p)] !== 1) { all = false; break; } }
        if (all && (any || patt(p, bk))) { T[i] = 1; ch = true; } }
      i = id(0, wk, bk, p); if (!T[i]) { let win = false; for (const t of KM[wk]) if (t !== p && near(t, bk) > 1 && T[id(1, t, bk, p)] === 1) { win = true; break; }
        if (!win && p >= 16) { const q = p - 8; if (q !== wk && q !== bk) { if (T[id(1, wk, bk, q)] === 1) win = true; else if (p >= 48 && q - 8 !== wk && q - 8 !== bk && T[id(1, wk, bk, q - 8)] === 1) win = true; } }
        if (win) { T[i] = 1; ch = true; } } } }
  KPK = T;
}
function kpk() { // is this king-and-pawn ending won for the side with the pawn?
  if (!KPK) buildKpk(); const c = PN[1] ? 0 : 1, f8 = s => ((s >> 4) << 3) | (s & 7); let p = f8(PL[c ? 144 : 16]), a = f8(KS[c]), b = f8(KS[c ^ 1]);
  if (c) { p ^= 56; a ^= 56; b ^= 56; } if ((p & 7) > 3) { p ^= 7; a ^= 7; b ^= 7; }
  return KPK[(((stm === c ? 0 : 1) << 6 | a) << 6 | b) << 6 | p] === 1;
}
function evaluate(lo, hi) { // lo and hi: outside this range an estimate is good enough
  const p24 = ph > 24 ? 24 : ph, wp = PN[1], bp = PN[9];
  const wN = PN[2] + PN[3] + PN[4] + PN[5], bN = PN[10] + PN[11] + PN[12] + PN[13];
  if (!wp && !bp) { // no pawns: is there anything to play for?
    const wm = (PN[2] + PN[3]) * 3 + PN[4] * 5 + PN[5] * 9, bm = (PN[10] + PN[11]) * 3 + PN[12] * 5 + PN[13] * 9;
    if (wm <= 3 && bm <= 3) return 0;
    if ((wm === 6 && PN[2] === 2 && !bm) || (bm === 6 && PN[10] === 2 && !wm)) return 0;
    if (Math.abs(wm - bm) <= 3 && Math.min(wm, bm) > 0) { const v = (mgS * p24 + egS * (24 - p24)) / 24 / 12; return (stm ? -v : v) | 0; }
  }
  if (!wN && !bN && wp + bp === 1) { if (!kpk()) return 0; const s = PL[wp ? 16 : 144], a = wp ? 7 - (s >> 4) : s >> 4, v = 620 + a * 25 - 3 * DIST[KS[wp ? 0 : 1] * 128 + s]; return stm === (wp ? 0 : 1) ? v : -v; }
  pawns(); let mg = mgS + pmg * ST.str, eg = egS + peg * ST.str;
  if (ST.mat !== 1) { const d = ((wp - bp) * 90 + (PN[2] + PN[3] - PN[10] - PN[11]) * 330 + (PN[4] - PN[12]) * 490 + (PN[5] - PN[13]) * 980) * (ST.mat - 1); mg += d; eg += d; }
  if (PN[3] > 1) { mg += 24 * ST.bp; eg += 44 * ST.bp; } if (PN[11] > 1) { mg -= 24 * ST.bp; eg -= 44 * ST.bp; }
  for (let i = 0; i < PN[4]; i++) { const f = (PL[64 + i] & 7) + 1; if (!PF[F + f]) mg += PF[F + BF + f] ? 12 : 26; }
  for (let i = 0; i < PN[12]; i++) { const f = (PL[192 + i] & 7) + 1; if (!PF[F + BF + f]) mg -= PF[F + f] ? 12 : 26; }
  if (lo !== undefined && ph > 4) { const q = ((mg * p24 + eg * (24 - p24)) / 24) * (stm ? -1 : 1); if (q + 330 < lo || q - 330 > hi) return q | 0; }
  const wa = sideMob(0); mg += mobMg * ST.mob; eg += mobEg * ST.mob; const ba = sideMob(1); mg -= mobMg * ST.mob; eg -= mobEg * ST.mob;
  if (p24 > 6) mg += (shelter(0) - shelter(1)) * ST.shel + (wa * (PN[5] ? .55 : .27) - ba * (PN[13] ? .55 : .27)) * ST.atk;
  if (wPass | bPass) { // passed pawns: the kings' distance matters, and nobody may be able to catch them
    let e = 0;
    for (let i = 0; i < wp; i++) { const s = PL[16 + i], f = s & 7, r = s >> 4; if (!(wPass >> f & 1) || r !== PF[F + WMIN + f + 1]) continue; const a = 7 - r, st = s - 16; if (a < 3) continue;
      e += (DIST[KS[1] * 128 + st] * 5 - DIST[KS[0] * 128 + st] * 2) * (a - 2); if (B[st]) e -= 6 * (a - 1);
      if (!bN && DIST[KS[1] * 128 + f] - stm > Math.min(5, r)) e += 500; }
    for (let i = 0; i < bp; i++) { const s = PL[144 + i], f = s & 7, r = s >> 4; if (!(bPass >> f & 1) || r !== PF[F + BMAX + f + 1]) continue; const st = s + 16; if (r < 3) continue;
      e -= (DIST[KS[0] * 128 + st] * 5 - DIST[KS[1] * 128 + st] * 2) * (r - 2); if (B[st]) e += 6 * (r - 1);
      if (!wN && DIST[KS[0] * 128 + (0x70 | f)] - (stm ^ 1) > Math.min(5, 7 - r)) e -= 500; }
    eg += e * ST.pas; mg += e * .15 * ST.pas;
  }
  let v = (mg * p24 + eg * (24 - p24)) / 24;
  if (!bN && !bp && wN) v += mop(0); else if (!wN && !wp && bN) v -= mop(1);
  // material that is hard to win with
  if (v > 0 && !wp) { if ((PN[2] + PN[3] - PN[10] - PN[11]) * 3 + (PN[4] - PN[12]) * 5 + (PN[5] - PN[13]) * 9 <= 3) v /= 8; }
  else if (v < 0 && !bp) { if ((PN[10] + PN[11] - PN[2] - PN[3]) * 3 + (PN[12] - PN[4]) * 5 + (PN[13] - PN[5]) * 9 <= 3) v /= 8; }
  if (PN[3] === 1 && PN[11] === 1 && wN === 1 && bN === 1) { const a = PL[48], b = PL[176]; if ((((a >> 4) + a) ^ ((b >> 4) + b)) & 1) v /= 2; } // opposite-coloured bishops
  if (half > 20) v = v * (120 - half) / 100;
  return ((stm ? -v : v) | 0) || 0;
}

/* ---------- static exchange evaluation: who wins a series of captures on one square? ---------- */
function lva(t, c) { // least valuable attacker of t for side c; its square, or -1
  const o = c << 3; let q;
  if (c === 0) { if (at(t + 15, 1)) return t + 15; if (at(t + 17, 1)) return t + 17; } else { if (at(t - 15, 9)) return t - 15; if (at(t - 17, 9)) return t - 17; }
  for (let i = 0; i < 8; i++) { q = t + NOFF[i]; if (at(q, o + 2)) return q; }
  let bi = -1, rk = -1, qu = -1, kg = -1;
  for (let i = 0; i < 8; i++) {
    const d = KOFF[i], diag = d !== 1 && d !== -1 && d !== 16 && d !== -16; q = t + d; if (at(q, o + 6)) kg = q;
    while (!(q & 0x88)) { const p = B[q]; if (p) { if (diag && p === o + 3) bi = q; else if (!diag && p === o + 4) rk = q; else if (p === o + 5) qu = q; break; } q += d; }
  }
  return bi >= 0 ? bi : rk >= 0 ? rk : qu >= 0 ? qu : kg;
}
const SG = new Int32Array(40), SB = new Int16Array(40), SP = new Int8Array(40);
function see(m) {
  const f = m & 127, t = (m >> 7) & 127, pr = (m >> 14) & 7, fl = m >> 17; let n = 0, c = stm ^ 1, d = 0;
  SG[0] = fl === 2 ? 100 : VALS[B[t]]; let on = VALS[B[f]]; if (pr) { SG[0] += VALS[pr] - 100; on = VALS[pr]; }
  SB[n] = f; SP[n++] = B[f]; B[f] = 0; if (fl === 2) { const cs = t + (stm ? -16 : 16); SB[n] = cs; SP[n++] = B[cs]; B[cs] = 0; }
  while (d < 30) {
    const a = lva(t, c); if (a < 0) break; const s = B[a]; B[a] = 0;
    if ((s & 7) === 6 && lva(t, c ^ 1) >= 0) { B[a] = s; break; }
    d++; SG[d] = on - SG[d - 1]; on = VALS[s]; SB[n] = a; SP[n++] = s; c ^= 1;
  }
  while (n) { n--; B[SB[n]] = SP[n]; }
  while (d > 0) { SG[d - 1] = -Math.max(-SG[d - 1], SG[d]); d--; }
  return SG[0];
}

/* ---------- search ---------- */
let TN = 0, tk, tl, tm, ts, td; // table of positions already searched
function alloc(bits) { TN = 1 << bits; tk = new Int32Array(TN); tl = new Int32Array(TN); tm = new Int32Array(TN); ts = new Int16Array(TN); td = new Int16Array(TN); }
const K1 = new Int32Array(130), K2 = new Int32Array(130), HI = new Int32Array(16 * 128), CMV = new Int32Array(16 * 128);
function clearTT() { if (!TN) alloc(20); tk.fill(0); tl.fill(0); tm.fill(0); td.fill(0); HI.fill(0); }
let nodes = 0, stopAt = 0, maxNodes = 0; const STOP = { stop: true };
const now = typeof performance !== 'undefined' ? () => performance.now() : () => Date.now();
function check() { if ((maxNodes && nodes >= maxNodes) || (stopAt && now() > stopAt)) throw STOP; }
function repeated() { for (let i = hn - 2; i >= 0 && hn - i <= half; i -= 2) if (HL[i] === hlo && HH[i] === hhi) return true; return false; }
const isCap = m => B[(m >> 7) & 127] || (m >> 17) === 2;
function score(ms, sc, n, hm) {
  const prev = up >= 10 ? US[up - 10] : 0, cm = prev ? CMV[B[(prev >> 7) & 127] * 128 + ((prev >> 7) & 127)] : 0;
  for (let i = 0; i < n; i++) {
    const m = ms[i]; if (m === hm) { sc[i] = 1e9; continue; }
    const t = (m >> 7) & 127, x = B[t], pr = (m >> 14) & 7, a = B[m & 127];
    if (x || (m >> 17) === 2) { const vx = x ? VALS[x] : 100; sc[i] = (vx >= VALS[a] || see(m) >= 0 ? 2e7 : -2e6) + vx * 16 - (VALS[a] >> 3) + (pr ? VALS[pr] : 0); }
    else if (pr) sc[i] = pr === 5 ? 1.9e7 : -1e6;
    else if (m === K1[ply]) sc[i] = 1.8e7; else if (m === K2[ply]) sc[i] = 1.7e7; else if (m === cm) sc[i] = 1.6e7; else sc[i] = HI[a * 128 + t];
  }
}
function pick(ms, sc, i, n) { let b = i; for (let j = i + 1; j < n; j++) if (sc[j] > sc[b]) b = j; if (b !== i) { const m = ms[i], s = sc[i]; ms[i] = ms[b]; sc[i] = sc[b]; ms[b] = m; sc[b] = s; } return ms[i]; }
function qs(al, be) { // only captures, until the position is quiet
  nodes++; if ((nodes & 1023) === 0) check(); if (ply >= 120) return evaluate();
  const chk = attacked(KS[stm], stm ^ 1); let best = -INF;
  if (!chk) { best = evaluate(al, be); if (best >= be) return best; if (best > al) al = best; }
  const ms = MS[ply], sc = SC[ply], n = gen(ms, !chk), base = best; score(ms, sc, n, 0); let leg = 0;
  for (let i = 0; i < n; i++) {
    const m = pick(ms, sc, i, n);
    if (!chk) { if (sc[i] < 0) break; if (base + (VALS[B[(m >> 7) & 127]] || 100) + 200 + ((m >> 14) & 7 ? 800 : 0) < al) continue; }
    if (!make(m)) continue; leg++; const s = -qs(-be, -al); unmake();
    if (s > best) { best = s; if (s > al) { al = s; if (s >= be) return s; } }
  }
  return chk && !leg ? -MATE + ply : best;
}
const LMR = Array.from({ length: 64 }, (_, d) => Int8Array.from({ length: 64 }, (_, m) => d < 3 || m < 3 ? 0 : Math.floor(.6 + Math.log(d) * Math.log(m) / 2.3)));
const PVT = Array.from({ length: 130 }, () => new Int32Array(130)), PVL = new Int32Array(131);
function bump(k, b) { HI[k] += b - ((HI[k] * Math.abs(b)) / 16384 | 0); }
function search(d, al, be, cut) {
  PVL[ply] = ply; if (d <= 0) return qs(al, be);
  nodes++; if ((nodes & 1023) === 0) check();
  if (half >= 100 || repeated()) return 0; if (ply >= 118) return evaluate();
  const pv = be - al > 1; if (al < -MATE + ply) al = -MATE + ply; if (be > MATE - ply - 1) be = MATE - ply - 1; if (al >= be) return al;
  const slot = hlo & (TN - 1); let hm = 0;
  if (tk[slot] === hhi && tl[slot] === hlo) {
    hm = tm[slot]; const e = td[slot], fl = e & 3; let s = ts[slot]; if (s > MATE - 500) s -= ply; else if (s < -MATE + 500) s += ply;
    if (!pv && (e >> 2) >= d && (fl === 1 || (fl === 2 && s >= be) || (fl === 3 && s <= al))) return s;
  }
  const chk = attacked(KS[stm], stm ^ 1); if (chk) d++;
  const ev = chk ? -INF : evaluate(), c = stm << 3;
  if (!pv && !chk && be < MATE - 1000 && be > -MATE + 1000) {
    if (d <= 6 && ev - 85 * d >= be) return ev;
    if (d >= 3 && cut && ev >= be && PN[c + 2] + PN[c + 3] + PN[c + 4] + PN[c + 5]) { // skip a turn: if that is still good enough, so is a real move
      const R = 3 + (d >> 2) + Math.min(2, (ev - be) / 200 | 0); makeNull(); const s = -search(d - 1 - R, -be, -be + 1, false); unmake(); if (s >= be) return s > MATE - 1000 ? be : s; }
    if (d <= 2 && ev + 300 * d < al) { const s = qs(al, be); if (s <= al) return s; }
  }
  if (!hm && d >= 5) d--;
  const ms = MS[ply], sc = SC[ply], n = gen(ms, false); score(ms, sc, n, hm);
  let best = -INF, bm = 0, leg = 0; const a0 = al;
  for (let i = 0; i < n; i++) {
    const m = pick(ms, sc, i, n), quiet = !isCap(m) && !((m >> 14) & 7), pc = B[m & 127], to = (m >> 7) & 127;
    if (!pv && !chk && leg && best > -MATE + 1000) {
      if (quiet && d <= 5 && (leg > 4 + d * d * 1.5 || ev + 120 + 90 * d <= al)) { // unpromising, unless it gives check
        if (d < 2) continue; if (!make(m)) continue; const gives = attacked(KS[stm], stm ^ 1); unmake(); if (!gives) continue; }
      if (!quiet && d <= 4 && sc[i] < 0 && see(m) < -90 * d) continue;
    }
    if (!make(m)) continue; leg++; let s;
    if (leg === 1) s = -search(d - 1, -be, -al, false);
    else {
      let r = 0; if (quiet) { r = LMR[d > 63 ? 63 : d][leg > 63 ? 63 : leg]; if (r) { if (pv) r--; if (chk) r--; if (m === K1[ply - 1] || m === K2[ply - 1]) r--; if (HI[pc * 128 + to] < -2000) r++; if (attacked(KS[stm], stm ^ 1)) r--; if (r > d - 2) r = d - 2; if (r < 0) r = 0; } }
      s = -search(d - 1 - r, -al - 1, -al, true);
      if (s > al && r) s = -search(d - 1, -al - 1, -al, !cut);
      if (s > al && s < be) s = -search(d - 1, -be, -al, false);
    }
    unmake();
    if (s > best) {
      best = s; bm = m;
      if (s > al) {
        al = s; const P = PVT[ply], N = PVT[ply + 1], ln = PVL[ply + 1]; P[ply] = m; for (let k = ply + 1; k < ln; k++) P[k] = N[k]; PVL[ply] = ln > ply + 1 ? ln : ply + 1;
        if (s >= be) {
          if (quiet) { if (K1[ply] !== m) { K2[ply] = K1[ply]; K1[ply] = m; } const b = Math.min(d * d * 16, 1600); bump(pc * 128 + to, b);
            for (let j = 0; j < i; j++) { const q = ms[j]; if (!isCap(q)) bump(B[q & 127] * 128 + ((q >> 7) & 127), -b); }
            const pr = up >= 10 ? US[up - 10] : 0; if (pr) CMV[B[(pr >> 7) & 127] * 128 + ((pr >> 7) & 127)] = m; }
          break;
        }
      }
    }
  }
  if (!leg) return chk ? -MATE + ply : 0;
  if (tk[slot] !== hhi || tl[slot] !== hlo || (td[slot] >> 2) <= d + 2 || best >= be) {
    let s = best; if (s > MATE - 500) s += ply; else if (s < -MATE + 500) s -= ply;
    tk[slot] = hhi; tl[slot] = hlo; tm[slot] = bm || hm; ts[slot] = s; td[slot] = (d << 2) | (best >= be ? 2 : best > a0 ? 1 : 3);
  }
  return best;
}

/* ---------- what the app calls ---------- */
const str = m => nm(m & 127) + nm((m >> 7) & 127) + ['', '', 'n', 'b', 'r', 'q'][(m >> 14) & 7];
function rootMoves(only) { const ms = new Int32Array(256), n = gen(ms, false), o = []; for (let i = 0; i < n; i++) if (make(ms[i])) { unmake(); if (!only || only.includes(str(ms[i]))) o.push({ m: ms[i], s: -INF, pv: [ms[i]] }); } return o; }
function setup(o) { // o.fen is the starting position, o.moves the moves played from it (so repetitions count)
  if (!TN) alloc(20); up = 0; hn = 0; setFen(o.fen);
  if (o.moves) { const ms = new Int32Array(256); for (const u of o.moves) { const n = gen(ms, false); let ok = false; for (let i = 0; i < n && !ok; i++) if (str(ms[i]) === u) ok = make(ms[i]); if (!ok) throw new Error('illegal move ' + u); } }
  up = 0; ply = 0; if (hn > 1000) { HL.copyWithin(0, hn - 200, hn); HH.copyWithin(0, hn - 200, hn); hn = 200; }
}
function reset(o) { nodes = 0; maxNodes = o.nodes || 0; stopAt = o.ms ? now() + o.ms : 0; K1.fill(0); K2.fill(0); for (let i = 0; i < HI.length; i++) HI[i] >>= 3; ST = o.style ? Object.assign({}, NEUTRAL, o.style) : NEUTRAL; }
const unwind = () => { while (up > 0) unmake(); ply = 0; };
// Best lines for a position. Returns {lines:[{u, s, pv}], depth, nodes}; s is from the side to move's point of view, in hundredths of a pawn.
function analyze(o) {
  setup(o); if (o.style) clearTT(); reset(o);
  let list = rootMoves(o.only), done = 0; if (!list.length) return { lines: [], depth: 0, nodes: 0 };
  const k = Math.min(o.multipv || 1, list.length), maxD = o.depth || 60;
  for (let d = 1; d <= maxD; d++) {
    const cur = [];
    try {
      for (let j = 0; j < k; j++) {
        const rest = list.filter(x => !cur.includes(x)); let al = -INF, be = INF, w = 30; const guess = rest[0].s;
        if (d >= 5 && Math.abs(guess) < MATE - 1000) { al = guess - w; be = guess + w; }
        for (;;) {
          let best = -INF, bi = null, a = al;
          for (let i = 0; i < rest.length; i++) {
            const r = rest[i]; if (!make(r.m)) continue; let s;
            if (i === 0) s = -search(d - 1, -be, -a, false); else { s = -search(d - 1, -a - 1, -a, true); if (s > a && s < be) s = -search(d - 1, -be, -a, false); }
            if (s > best) { best = s; if (s > a || i === 0) { bi = r; r.pv = [r.m]; for (let q = 1; q < PVL[1]; q++) r.pv.push(PVT[1][q]); } if (s > a) a = s; }
            unmake(); if (best >= be) break;
          }
          if (best <= al && al > -INF) { w *= 4; al = w > 1500 ? -INF : al - w; continue; }
          if (best >= be && be < INF) { w *= 4; be = w > 1500 ? INF : be + w; rest.splice(rest.indexOf(bi), 1); rest.unshift(bi); continue; }
          bi.s = best; cur.push(bi); break;
        }
      }
    } catch (e) { if (e !== STOP) throw e; unwind(); break; }
    done = d; list = cur.concat(list.filter(x => !cur.includes(x)));
    if (Math.abs(list[k - 1].s) > MATE - 1000 && MATE - Math.abs(list[k - 1].s) <= d - 2) break;
    if (list.length === 1 && d >= 8) break;
    if (stopAt && !o.full && now() > stopAt - o.ms * .45) break;
  }
  ST = NEUTRAL; if (o.style) clearTT();
  return { lines: list.slice(0, k).map(x => ({ u: str(x.m), s: x.s, pv: x.pv.map(str) })), depth: done, nodes };
}
// A score for every legal move at a fixed depth. This is what the computer opponents choose from.
function scoreAll(o) {
  setup(o); if (o.style) clearTT(); reset(o); let done = 0, out = rootMoves(o.only);
  for (let d = 1; d <= (o.depth || 1); d++) {
    const nx = [];
    try { for (const x of out) { make(x.m); const s = -search(d - 1, -INF, INF, false); unmake(); nx.push({ m: x.m, s }); } }
    catch (e) { if (e !== STOP) throw e; unwind(); break; }
    nx.sort((a, b) => b.s - a.s); out = nx; done = d;
  }
  ST = NEUTRAL; if (o.style) clearTT(); return { list: out.map(x => ({ u: str(x.m), s: x.s })), depth: done, nodes };
}
// How each move looks to someone who doesn't consider the opponent's answer, beyond an obvious recapture.
function glance(o) {
  setup(o); ST = o.style ? Object.assign({}, NEUTRAL, o.style) : NEUTRAL;
  const out = rootMoves().map(x => { const bad = isCap(x.m) && see(x.m) < 0; make(x.m); const mate = attacked(KS[stm], stm ^ 1) && !rootMoves().length; const s = mate ? MATE : -evaluate(); unmake(); return { u: str(x.m), s: bad ? s - 400 : s }; });
  ST = NEUTRAL; return out.sort((a, b) => b.s - a.s);
}

/* ---------- computer opponents ---------- */
// Each level: d = how many half-moves it looks ahead, n = how fuzzy its judgement is (hundredths of a pawn),
// a = how often it plays on first impression without checking the reply, b = how often it only checks one reply deep.
// The numbers come from matches between the levels (see chess-coach-tests/calibrate.js).
const LEVELS = [
  { r: 400, d: 1.66, n: 163, a: 0.399, b: 0.4 },
  { r: 600, d: 2, n: 122, a: 0.281, b: 0.396 },
  { r: 800, d: 2, n: 101, a: 0.209, b: 0.367 },
  { r: 1000, d: 2.19, n: 79, a: 0.138, b: 0.315 },
  { r: 1200, d: 2.5, n: 62, a: 0.089, b: 0.255 },
  { r: 1400, d: 2.88, n: 47, a: 0.049, b: 0.187 },
  { r: 1600, d: 3.21, n: 37, a: 0.027, b: 0.135 },
  { r: 1800, d: 3.66, n: 28, a: 0.014, b: 0.092 },
  { r: 2000, d: 4.13, n: 21, a: 0.006, b: 0.056 }];
function levelFor(r) {
  if (r <= LEVELS[0].r) return LEVELS[0];
  for (let i = 1; i < LEVELS.length; i++) if (r <= LEVELS[i].r) { const p = LEVELS[i - 1], q = LEVELS[i], t = (r - p.r) / (q.r - p.r), mix = k => p[k] + (q[k] - p[k]) * t; return { r, d: mix('d'), n: mix('n'), a: mix('a'), b: mix('b') }; }
  return LEVELS[LEVELS.length - 1];
}
const gauss = () => { let u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307 * Math.random()); };
function choose(o) {
  const L = o.params || levelFor(o.rating); let d = Math.floor(L.d) + (Math.random() < L.d % 1 ? 1 : 0); const roll = Math.random(); let how = 'full', list;
  if (roll < L.a) { how = 'glance'; list = glance(o); }
  else { if (roll < L.a + L.b) { how = 'shallow'; d = 1; } list = scoreAll({ fen: o.fen, moves: o.moves, style: o.style, depth: Math.max(1, d), ms: o.ms || 3000 }).list; }
  if (!list.length) return null;
  const best = list[0].s; let sel = list[0], top = -Infinity;
  // judgement gets sloppier when the game is already decided, as it does for people
  const n = L.n * (1 + (Math.abs(best) > MATE - 1000 ? 0 : Math.min(1.2, Math.abs(best) / 900)));
  for (const x of list) { const v = Math.abs(x.s) > MATE - 1000 ? x.s : x.s + gauss() * n; if (v > top) { top = v; sel = x; } }
  return { u: sel.u, s: sel.s, how, list: list.slice(0, 8) };
}

const API = { MATE, analyze, scoreAll, glance, choose, levelFor, LEVELS, clearTT, alloc,
  perft(fen, d) { setup({ fen }); const go = k => { if (!k) return 1; const ms = MS[ply], n = gen(ms, false); let t = 0; for (let i = 0; i < n; i++) if (make(ms[i])) { t += go(k - 1); unmake(); } return t; }; return go(d); },
  evalFen(fen) { setup({ fen }); return evaluate(); } };
root.Engine = API; if (typeof module !== 'undefined' && module.exports) module.exports = API;

/* ---------- worker messages ---------- */
if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope) {
  try { alloc(20); } catch (e) { alloc(16); }
  root.onmessage = e => { const { id, fn, arg } = e.data; try { root.postMessage({ id, ok: API[fn](arg) }); } catch (err) { root.postMessage({ id, err: String(err && err.message || err) }); } };
}
})(typeof self !== 'undefined' ? self : globalThis);

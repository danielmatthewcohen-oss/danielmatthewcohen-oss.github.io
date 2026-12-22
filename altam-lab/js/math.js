/* Actuarial engine for the ALTAM study lab.
   Plain script: defines window.AM (and module.exports under Node for tests). */
(function (root) {
  'use strict';

  // ---------- normal distribution ----------
  // Hart (1968) double-precision algorithm, as given by West (2005).
  function Phi(x) {
    const a = Math.abs(x);
    let c;
    if (a > 37) c = 0;
    else {
      const e = Math.exp(-a * a / 2);
      if (a < 7.07106781186547) {
        let n = 3.52624965998911e-2 * a + 0.700383064443688;
        n = n * a + 6.37396220353165; n = n * a + 33.912866078383;
        n = n * a + 112.079291497871; n = n * a + 221.213596169931;
        n = n * a + 220.206867912376;
        let d = 8.83883476483184e-2 * a + 1.75566716318264;
        d = d * a + 16.064177579207; d = d * a + 86.7807322029461;
        d = d * a + 296.564248779674; d = d * a + 637.333633378831;
        d = d * a + 793.826512519948; d = d * a + 440.413735824752;
        c = e * n / d;
      } else {
        let b = a + 0.65; b = a + 4 / b; b = a + 3 / b; b = a + 2 / b; b = a + 1 / b;
        c = e / b / 2.506628274631;
      }
    }
    return x > 0 ? 1 - c : c;
  }
  // Acklam's inverse normal with one Halley refinement.
  function PhiInv(p) {
    if (p <= 0) return -Infinity; if (p >= 1) return Infinity;
    const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
    const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
    const pl = 0.02425; let q, r, x;
    if (p < pl) { q = Math.sqrt(-2 * Math.log(p)); x = (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
    else if (p <= 1 - pl) { q = p - 0.5; r = q * q; x = (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q / (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1); }
    else { q = Math.sqrt(-2 * Math.log(1 - p)); x = -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
    const e = Phi(x) - p, u = e * Math.sqrt(2 * Math.PI) * Math.exp(x * x / 2);
    return x - u / (1 + x * u / 2);
  }

  // ---------- Standard Ultimate Life Table (Makeham) ----------
  const SULT = { A: 0.00022, B: 2.7e-6, c: 1.124, l20: 100000 };
  const lnc = Math.log(SULT.c);
  function mu(x) { return SULT.A + SULT.B * Math.pow(SULT.c, x); }
  function tpx(x, t) { // t-year survival from age x (any real t >= 0)
    if (t <= 0) return 1;
    return Math.exp(-SULT.A * t - SULT.B / lnc * Math.pow(SULT.c, x) * (Math.pow(SULT.c, t) - 1));
  }
  function lx(x) { return SULT.l20 * tpx(20, x - 20); }
  function qx(x) { return 1 - tpx(x, 1); }
  function v(i, t) { return Math.pow(1 + i, -(t === undefined ? 1 : t)); }
  // annuity-due, n years (n undefined = whole life)
  function aDue(x, i, n) {
    i = i === undefined ? 0.05 : i;
    let s = 0;
    const lim = n === undefined ? 200 : n;
    for (let k = 0; k < lim; k++) { const p = tpx(x, k); if (p < 1e-15) break; s += Math.pow(1 + i, -k) * p; }
    return s;
  }
  function Ax(x, i, n) { // whole life (n undefined) or n-year ENDOWMENT insurance, end of year of death
    i = i === undefined ? 0.05 : i; const d = i / (1 + i);
    return 1 - d * aDue(x, i, n);
  }
  function nEx(x, n, i) { i = i === undefined ? 0.05 : i; return tpx(x, n) * Math.pow(1 + i, -n); }
  function A1(x, n, i) { return Ax(x, i, n) - nEx(x, n, i); } // n-year term
  function A2x(x, i) { i = i === undefined ? 0.05 : i; return Ax(x, (1 + i) * (1 + i) - 1); }
  // independent joint-life functions
  function aDueJoint(x, y, i, n) {
    i = i === undefined ? 0.05 : i; let s = 0; const lim = n === undefined ? 200 : n;
    for (let k = 0; k < lim; k++) { const p = tpx(x, k) * tpx(y, k); if (p < 1e-15) break; s += Math.pow(1 + i, -k) * p; }
    return s;
  }
  function AJoint(x, y, i, n) { i = i === undefined ? 0.05 : i; return 1 - i / (1 + i) * aDueJoint(x, y, i, n); }

  // ---------- Woolhouse ----------
  // m-thly annuity-due from annual, 2 or 3 terms. muSum = total force OUT of the state (3-term only).
  function woolhouse(aAnnual, m, delta, muSum, terms) {
    let r = aAnnual - (m - 1) / (2 * m);
    if (terms === 3) r -= (m * m - 1) / (12 * m * m) * (delta + muSum);
    return r;
  }

  // ---------- matrices / discrete Markov ----------
  function matMul(A, B) {
    return A.map(row => B[0].map((_, j) => row.reduce((s, a, k) => s + a * B[k][j], 0)));
  }

  // ---------- continuous Markov: Euler on Kolmogorov forward equations ----------
  // mu(i,j,age) -> intensity. Returns {t:[...], P:[matrix per step]} where P[k][i][j] = t_k p^{ij}_x
  function eulerKFE(nStates, muFn, x, T, h) {
    const steps = Math.round(T / h);
    let P = [...Array(nStates)].map((_, i) => [...Array(nStates)].map((_, j) => (i === j ? 1 : 0)));
    const out = { t: [0], P: [P.map(r => r.slice())] };
    for (let k = 0; k < steps; k++) {
      const t = k * h, age = x + t, N = P.map(r => r.slice());
      for (let i = 0; i < nStates; i++) {
        for (let j = 0; j < nStates; j++) {
          let d = 0;
          for (let kk = 0; kk < nStates; kk++) {
            if (kk === j) continue;
            d += P[i][kk] * muFn(kk, j, age) - P[i][j] * muFn(j, kk, age);
          }
          N[i][j] = P[i][j] + h * d;
        }
      }
      P = N; out.t.push((k + 1) * h); out.P.push(P.map(r => r.slice()));
    }
    return out;
  }
  // "stay continuously" probability: exp(-integral of total exit intensity), Simpson rule
  function stayProb(muOutFn, x, t, n) {
    n = n || 400; const h = t / n; let s = muOutFn(x) + muOutFn(x + t);
    for (let k = 1; k < n; k++) s += (k % 2 ? 4 : 2) * muOutFn(x + k * h);
    return Math.exp(-s * h / 3);
  }

  // Thiele backward Euler: V'(t) = delta V + P_i - B_i - sum_j mu_ij (b_ij + V_j - V_i)
  // params: nStates, muFn(i,j,age), delta, prem[i], ann[i] (rates), lump(i,j), terminal V array, x, n, h
  function thieleBackward(o) {
    const steps = Math.round(o.n / o.h); let V = o.terminal.slice(); const path = [{ t: o.n, V: V.slice() }];
    for (let k = steps; k > 0; k--) {
      const t = k * o.h, age = o.x + t, dV = [];
      for (let i = 0; i < o.nStates; i++) {
        let d = o.delta * V[i] + (o.prem[i] || 0) - (o.ann[i] || 0);
        for (let j = 0; j < o.nStates; j++) if (j !== i) d -= o.muFn(i, j, age) * ((o.lump ? o.lump(i, j) : 0) + V[j] - V[i]);
        dV.push(d);
      }
      V = V.map((val, i) => val - o.h * dV[i]);
      path.push({ t: t - o.h, V: V.slice() });
    }
    return path.reverse();
  }

  // ---------- multiple decrements ----------
  // constant forces within the year: dependent q^(j) from independent q'^(j)
  function mdtConstantForce(qPrimes) {
    const pt = qPrimes.reduce((p, q) => p * (1 - q), 1), qt = 1 - pt, lpt = Math.log(pt);
    return { qtau: qt, q: qPrimes.map(q => (q === 0 ? 0 : qt * Math.log(1 - q) / lpt)) };
  }
  // UDD in each single-decrement table, two decrements
  function mdtUDD2(q1, q2) { return { q: [q1 * (1 - q2 / 2), q2 * (1 - q1 / 2)] }; }

  // ---------- MLE for piecewise-constant intensity ----------
  function mle(d, E) {
    const m = d / E, varM = d / (E * E), sd = Math.sqrt(varM);
    const q = 1 - Math.exp(-m), sdq = Math.exp(-m) * sd;
    const ll = d > 0 ? -m * E + d * Math.log(m) : 0;
    return { mu: m, varMu: varM, sdMu: sd, q: q, sdq: sdq, ll: ll };
  }

  // ---------- profit testing ----------
  function npv(cfs, r) { return cfs.reduce((s, c, t) => s + c * Math.pow(1 + r, -t), 0); }
  function irr(cfs) { // bisection on (-0.99, 10); returns NaN if no sign change
    let lo = -0.99, hi = 10, flo = npv(cfs, lo), fhi = npv(cfs, hi);
    if (flo * fhi > 0) return NaN;
    for (let k = 0; k < 300; k++) { const mid = (lo + hi) / 2, f = npv(cfs, mid); if (f * flo > 0) { lo = mid; flo = f; } else { hi = mid; } }
    return (lo + hi) / 2;
  }
  function dpp(cfs, r) { // first t at which cumulative discounted profit >= 0
    let s = 0; for (let t = 0; t < cfs.length; t++) { s += cfs[t] * Math.pow(1 + r, -t); if (t > 0 && s >= 0) return t; } return null;
  }

  // ---------- Black-Scholes, embedded options ----------
  // European put on underlying with value S0 adjusted for charges already: use F = S0*(adj)
  function bsPut(F, K, r, sigma, T) {
    const d1 = (Math.log(F / K) + (r + sigma * sigma / 2) * T) / (sigma * Math.sqrt(T)), d2 = d1 - sigma * Math.sqrt(T);
    return { price: K * Math.exp(-r * T) * Phi(-d2) - F * Phi(-d1), d1: d1, d2: d2, Nmd1: Phi(-d1), Nmd2: Phi(-d2),
      stock: -F * Phi(-d1), bond: K * Math.exp(-r * T) * Phi(-d2) };
  }
  function bsCall(F, K, r, sigma, T) {
    const d1 = (Math.log(F / K) + (r + sigma * sigma / 2) * T) / (sigma * Math.sqrt(T)), d2 = d1 - sigma * Math.sqrt(T);
    return { price: F * Phi(d1) - K * Math.exp(-r * T) * Phi(d2), d1: d1, d2: d2 };
  }

  // ---------- small helpers ----------
  function round(x, dp) { const f = Math.pow(10, dp); return Math.round(x * f) / f; }
  const fmts = {}; // one formatter per number of decimals: creating them is the slow part
  function fmt(x, dp) {
    if (x === null || x === undefined || Number.isNaN(x)) return '—';
    const k = dp === undefined ? 'any' : dp, f = fmts[k] || (fmts[k] = new Intl.NumberFormat('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }));
    const s = f.format(Math.abs(x));
    return (x < 0 && Number(s.replace(/,/g, '')) !== 0 ? '-' : '') + s;
  }
  function seeded(seed) { // mulberry32
    let a = seed >>> 0;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  const AM = { Phi, PhiInv, SULT, mu, tpx, lx, qx, v, aDue, Ax, nEx, A1, A2x, aDueJoint, AJoint, woolhouse,
    matMul, eulerKFE, stayProb, thieleBackward, mdtConstantForce, mdtUDD2, mle, npv, irr, dpp, bsPut, bsCall, round, fmt, seeded };
  if (typeof module !== 'undefined' && module.exports) module.exports = AM; else root.AM = AM;
})(typeof window !== 'undefined' ? window : this);

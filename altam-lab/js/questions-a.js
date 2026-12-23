/* Written-answer practice bank, part A (topics 1-4). Original questions in the style of ALTAM.
   Every number in the wording, the solution and the rubric comes from one set of inputs (base), so they always
   agree. vary() draws fresh inputs, ok() keeps only sets for which every statement in the wording is true, and
   QKIT.variant(q, seed) returns the values for a numbered set (the same seed always gives the same question). */
(function () {
  const L = String.raw;
  const root = typeof window !== 'undefined' ? window : global;
  const AM = root.AM;
  const n = (x, d) => AM.fmt(x, d);

  /* ---------------------------------------------------------------- shared by questions-a.js and questions-b.js */
  // An input as it is written in the wording: nat(300000) = '300,000', nat(0.05) = '0.05'. M() is the same inside maths.
  const nat = (x, dp) => { const s = String(Number(Number(x).toFixed(dp === undefined ? 8 : dp))), neg = s[0] === '-', [a, b] = s.replace('-', '').split('.'); return (neg ? '-' : '') + a.replace(/\B(?=(\d{3})+$)/g, ',') + (b ? '.' + b : ''); };
  const M = (x, dp) => nat(x, dp).replace(/,/g, '{,}');
  const PC = x => nat(100 * x, 6) + '%';        // plain text
  const PM = x => nat(100 * x, 6) + '\\%';      // inside maths
  const sub = k => (k >= 0 && k < 10 ? String(k) : '{' + k + '}'); // subscript or superscript
  const clear = (x, dp) => Math.abs((Math.abs(x) * Math.pow(10, dp)) % 1 - 0.5) > 0.03; // no doubt how it rounds
  const inputs = (q, p) => Object.assign({}, q.base, p);
  // Values as the exam prints them (q to 6 decimals, annuities to 4, insurances to 5), so working from the tables gives the same answers.
  const tab = { q: x => AM.round(AM.qx(x), 6), a: (x, i, t) => AM.round(AM.aDue(x, i, t), 4), A1: (x, t, i) => AM.round(AM.A1(x, t, i), 5), r: (x, dp) => AM.round(x, dp) };
  const dice = rnd => ({ rnd, pick: a => a[Math.floor(rnd() * a.length)], step: (lo, hi, s) => Number((lo + s * Math.floor(rnd() * (Math.round((hi - lo) / s) + 1))).toFixed(8)), shuffle: a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; } });
  // Fresh sets are kept only if the rounded figures in the solution give the same rounded result as full precision.
  const same = (a, b, dp) => AM.round(a, dp) === AM.round(b, dp), whole = a => a.every(x => Math.abs(x - Math.round(x)) < 1e-6);
  const npvAgrees = (cf, r, dp) => same(AM.npv(cf.map(c => AM.round(c, dp)), r), AM.npv(cf, r), dp);
  const cache = {};
  function variant(q, seed) {
    if (!seed || !q.vary) return q._v || (q._v = q.calc());
    const key = q.id + '~' + seed; if (cache[key]) return cache[key];
    let hash = 7; for (const c of q.id) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
    const R = dice(AM.seeded((hash + Math.imul(seed, 2654435761)) >>> 0));
    for (let k = 1; k <= 3000; k++) { const v = q.calc(q.vary(R)); if (q.ok(v)) { v.seed = seed; v.tries = k; return (cache[key] = v); } }
    return q._v || (q._v = q.calc());
  }
  root.QKIT = { nat, M, PC, PM, sub, clear, same, npvAgrees, inputs, tab, dice, variant };

  // one Runge-Kutta step of y' = F(t, y) for a pair of values
  function rk(F, t, y, s) { const ad = (a, b, k) => [a[0] + k * b[0], a[1] + k * b[1]], k1 = F(t, y), k2 = F(t + s / 2, ad(y, k1, s / 2)), k3 = F(t + s / 2, ad(y, k2, s / 2)), k4 = F(t + s, ad(y, k3, s)), c = i => y[i] + s / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]); return [c(0), c(1)]; }

  /* ---------------------------------------------------------------- disability income values for Q2 (checked against the printed base values) */
  function diValues(P) {
    const PY = 24, m01 = t => P.a01 + P.b01 * t, m02 = t => P.a02 + P.b02 * t, m12 = t => P.m * m02(t), m10 = P.r10, d = Math.log(1 + P.i), N = P.n * PY, h = 1 / PY;
    const f = (t, p) => [p[1] * m10 - p[0] * (m01(t) + m02(t)), p[0] * m01(t) - p[1] * (m10 + m12(t))];
    let p = [1, 0], a00 = 0, a01 = 0, A02 = 0;
    for (let k = 0; k <= N; k++) {
      const t = k * h, w = k === 0 || k === N ? 1 : k % 2 ? 4 : 2, v = Math.exp(-d * t);
      if (k % PY === 0 && k < N) a00 += v * p[0];
      a01 += w * v * p[1]; A02 += w * v * (p[0] * m02(t) + p[1] * m12(t));
      if (k < N) p = rk(f, t, p, h);
    }
    const g = { a00: AM.round(a00, 4), a01: AM.round(a01 * h / 3, 4), A02: AM.round(A02 * h / 3, 5) };
    const prem = (P.E0 + P.B * g.a01 + P.D * g.A02) / ((1 - P.e) * g.a00), Pu = Math.round(prem);
    const F = (t, V) => [d * V[0] - m01(t) * (V[1] - V[0]) - m02(t) * (P.D - V[0]), d * V[1] - P.B - m10 * (V[0] - V[1]) - m12(t) * (P.D - V[1])];
    let V = [0, 0]; for (let k = N; k > P.t0 * PY; k--) { V = rk(F, k * h, V, -h); if ((k - 1) % PY === 0) V[0] -= (1 - P.e) * prem; }
    return { g, Pu, V0m: Math.round(V[0]), V1: Math.round(V[1]) };
  }

  const QS = [

  /* ================================================================ Q1 */
  {
    id: 'q-hsd-euler', topic: 1, title: 'Disability model: Kolmogorov, Euler and the Markov assumption', points: 10, excel: true,
    base: { x: 50, a01: 0.03, b01: 0.002, r10: 0.25, a02: 0.004, b02: 0.0004, m: 3 },
    vary: R => ({ x: R.pick([40, 45, 50, 55, 60]), a01: R.pick([0.02, 0.025, 0.03, 0.035, 0.04, 0.05]), b01: R.pick([0.002, 0.004]), r10: R.pick([0.2, 0.25, 0.3, 0.35, 0.4, 0.5]), a02: R.pick([0.003, 0.004, 0.005, 0.006]), b02: R.pick([0.0002, 0.0004, 0.0006]), m: R.pick([2, 3, 4]) }),
    ok: v => clear(v.rows[2].p00, 2) && v.rows[2].p00 > v.pbar + 0.0005 && v.p00exact > v.pbar,
    calc(p) {
      const P = inputs(this, p), x = P.x;
      const m01 = a => P.a01 + P.b01 * (a - x), m10 = () => P.r10, m02 = a => P.a02 + P.b02 * (a - x), m12 = a => P.m * m02(a);
      const rows = [{ t: 0, p00: 1, p01: 0 }];
      for (let k = 0; k < 2; k++) {
        const a = x + 0.5 * k, r = rows[k];
        r.a = a; r.m01 = m01(a); r.m10 = m10(a); r.m02 = m02(a); r.m12 = m12(a);
        r.d00 = r.p01 * r.m10 - r.p00 * (r.m01 + r.m02);
        r.d01 = r.p00 * r.m01 - r.p01 * (r.m10 + r.m12);
        rows.push({ t: 0.5 * (k + 1), p00: r.p00 + 0.5 * r.d00, p01: r.p01 + 0.5 * r.d01 });
      }
      let ex = [1, 0]; const F = (t, y) => [y[1] * P.r10 - y[0] * (m01(x + t) + m02(x + t)), y[0] * m01(x + t) - y[1] * (P.r10 + m12(x + t))];
      for (let k = 0; k < 40; k++) ex = rk(F, k / 40, ex, 1 / 40);
      const A = P.a01 + P.a02, B = P.b01 + P.b02;
      return { p: P, rows, A, B, I: A + B / 2, pbar: Math.exp(-(A + B / 2)), p00exact: ex[0] };
    },
    stem: v => L`<p>An insurer uses a healthy (State 0), sick (State 1), dead (State 2) Markov model for disability income insurance. For a life aged \(x\):</p>
\[ \mu^{01}_x = ${nat(v.p.a01)} + ${nat(v.p.b01)}(x-${v.p.x}),\quad \mu^{10}_x = ${nat(v.p.r10)},\quad \mu^{02}_x = ${nat(v.p.a02)}+${nat(v.p.b02)}(x-${v.p.x}),\quad \mu^{12}_x = ${v.p.m}\,\mu^{02}_x. \]
<p>A policyholder is healthy at age ${v.p.x}.</p>`,
    parts: [
      { id: 'a', pts: 2, q: v => L`Write down the Kolmogorov forward differential equations for \({}_tp^{00}_{${v.p.x}}\) and \({}_tp^{01}_{${v.p.x}}\).`,
        sol: v => { const x = v.p.x; return L`\[ \frac{d}{dt}{}_tp^{00}_{${x}} = {}_tp^{01}_{${x}}\,\mu^{10}_{${x}+t} - {}_tp^{00}_{${x}}\big(\mu^{01}_{${x}+t}+\mu^{02}_{${x}+t}\big) \]
\[ \frac{d}{dt}{}_tp^{01}_{${x}} = {}_tp^{00}_{${x}}\,\mu^{01}_{${x}+t} - {}_tp^{01}_{${x}}\big(\mu^{10}_{${x}+t}+\mu^{12}_{${x}+t}\big) \]
<p>Boundary conditions \({}_0p^{00}_{${x}}=1,\ {}_0p^{01}_{${x}}=0\).</p>`; },
        rubric: v => [[1, L`\({}_tp^{00}\): inflow from State 1 at \(\mu^{10}\), outflow at \(\mu^{01}+\mu^{02}\), intensities at age \(${v.p.x}+t\)`], [1, L`\({}_tp^{01}\): inflow from State 0 at \(\mu^{01}\), outflow at \(\mu^{10}+\mu^{12}\)`]],
        lose: L`One term per arrow in or out of the state. Writing the general equation with \(i,j,k\) and not applying it to this model scores little.` },
      { id: 'b', pts: 3, q: v => L`Using Euler's forward method with step \(h=0.5\), show that \({}_1p^{00}_{${v.p.x}} = ${n(v.rows[2].p00, 2)}\) to the nearest 0.01. You should calculate the value to the nearest 0.0001. Also calculate \({}_1p^{01}_{${v.p.x}}\).`,
        sol: v => { const r = v.rows, x = v.p.x; return L`<p>Euler: \({}_{t+h}p^{0j}_{${x}} \approx {}_tp^{0j}_{${x}} + h\,\frac{d}{dt}{}_tp^{0j}_{${x}}\), with the derivative evaluated at \(t\) (intensities at age \(${x}+t\)).</p>
<table class="num"><thead><tr><th>\(t\)</th><th>age</th><th>\(\mu^{01}\)</th><th>\(\mu^{02}\)</th><th>\(\mu^{12}\)</th><th>\({}_tp^{00}\)</th><th>\({}_tp^{01}\)</th><th>\(\frac{d}{dt}p^{00}\)</th><th>\(\frac{d}{dt}p^{01}\)</th></tr></thead><tbody>
<tr><td>0</td><td>${x}</td><td>${n(r[0].m01, 3)}</td><td>${n(r[0].m02, 4)}</td><td>${n(r[0].m12, 4)}</td><td>1</td><td>0</td><td>${n(r[0].d00, 5)}</td><td>${n(r[0].d01, 5)}</td></tr>
<tr><td>0.5</td><td>${x}.5</td><td>${n(r[1].m01, 3)}</td><td>${n(r[1].m02, 4)}</td><td>${n(r[1].m12, 4)}</td><td>${n(r[1].p00, 4)}</td><td>${n(r[1].p01, 4)}</td><td>${n(r[1].d00, 5)}</td><td>${n(r[1].d01, 5)}</td></tr>
<tr><td>1</td><td>${x + 1}</td><td></td><td></td><td></td><td><b>${n(r[2].p00, 4)}</b></td><td><b>${n(r[2].p01, 4)}</b></td><td></td><td></td></tr></tbody></table>
<p>Step 1: \({}_{0.5}p^{00} = 1 + 0.5\big(0 - 1(${nat(v.A)})\big) = ${n(r[1].p00, 4)}\); \({}_{0.5}p^{01} = 0 + 0.5(${nat(v.p.a01)}) = ${n(r[1].p01, 4)}\).</p>
<p>Step 2: \({}_{1}p^{00} = ${n(r[1].p00, 4)} + 0.5\big(${n(r[1].p01, 4)}(${nat(v.p.r10)}) - ${n(r[1].p00, 4)}(${n(r[1].m01 + r[1].m02, 4)})\big) = ${n(r[2].p00, 4)} \approx ${n(r[2].p00, 2)}\)</p>
<p>\({}_{1}p^{01} = ${n(r[1].p01, 4)} + 0.5\big(${n(r[1].p00, 4)}(${n(r[1].m01, 3)}) - ${n(r[1].p01, 4)}(${n(r[1].m10 + r[1].m12, 4)})\big) = ${n(r[2].p01, 4)}\)</p>`; },
        rubric: v => [[1, L`Euler update stated, derivative evaluated at the start of each step`], [1, L`Correct values at \(t=0.5\): ${n(v.rows[1].p00, 4)} and ${n(v.rows[1].p01, 4)}`], [1, L`Intensities updated to age ${v.p.x}.5; \({}_1p^{00}={}${n(v.rows[2].p00, 4)}\) and \({}_1p^{01}={}${n(v.rows[2].p01, 4)}\)`]],
        lose: v => L`Using age-${v.p.x} intensities in the second step. Writing only ${n(v.rows[2].p00, 2)} (the question gave you that). Show your own four-decimal value.` },
      { id: 'c', pts: 2, q: v => L`Calculate \({}_1p^{\overline{00}}_{${v.p.x}}\) exactly. Explain why it is smaller than \({}_1p^{00}_{${v.p.x}}\).`,
        sol: v => { const x = v.p.x; return L`\[ {}_1p^{\overline{00}}_{${x}} = \exp\!\Big(-\int_0^1 \big(\mu^{01}_{${x}+s}+\mu^{02}_{${x}+s}\big)ds\Big) = \exp\!\Big(-\int_0^1 (${nat(v.A)} + ${nat(v.B)}s)\,ds\Big) = e^{-${nat(v.I)}} = ${n(v.pbar, 4)} \]
<p>\({}_1p^{\overline{00}}\) counts only lives who never leave State 0. \({}_1p^{00}\) also includes lives who fall sick and recover within the year (0 → 1 → 0), so it is larger. (The exact value of \({}_1p^{00}_{${x}}\) is ${n(v.p00exact, 4)}; Euler's estimate differs slightly from it.)</p>`; },
        rubric: v => [[1, L`Integral of the total exit intensity with the age-dependent forms, evaluated: ${n(v.pbar, 4)}`], [1, L`Reason: \({}_1p^{00}\) includes sick-then-recovered paths`]],
        lose: v => L`Treating the intensities as constant at their age-${v.p.x} values, or saying "because of Euler's method".` },
      { id: 'd', pts: 3, q: v => L`Claims data show that sick lives are much more likely to recover in the first six months of sickness than later.<br>(i) Explain why this is inconsistent with the model.<br>(ii) Describe the likely effect on the insurer's valuation of policies that have been in claim for a long time.<br>(iii) Describe one modification to the model that would address this.`,
        sol: v => L`<p>(i) The model is Markov: the recovery intensity \(\mu^{10}_x\) depends only on age, not on how long the life has been sick. The data show recovery depends on the duration of sickness.</p>
<p>(ii) A single recovery rate fitted to all claimants overstates recovery for long-duration claimants (and understates it for new ones). Expected future claim payments for lives already sick for a long time are therefore too low, so their policy values (claim reserves) would be understated.</p>
<p>(iii) Split State 1 into "sick less than six months" (1a) and "sick six months or more" (1b), with a higher recovery intensity from 1a, and a transition 1a → 1b. Alternatively use a semi-Markov model in which \(\mu^{10}\) depends on duration of sickness.</p>`,
        rubric: v => [[1, L`Names the Markov property: intensity independent of duration in state`], [1, L`Correct direction: long-duration claims under-reserved (recovery overstated)`], [1, L`A concrete modification (split state by duration, or duration-dependent intensity)`]],
        lose: L`"The Markov assumption is unrealistic" with no mechanism. Every point here needs the link to <em>duration of sickness</em>.` },
    ],
  },

  /* ================================================================ Q2 */
  {
    id: 'q-di-thiele', topic: 2, title: 'Disability income: premium, Thiele and a premium-date jump', points: 10, excel: true,
    // the printed values for the base inputs; fresh inputs get theirs from diValues, which reproduces these
    base: { x: 50, n: 20, a01: 0.03, b01: 0.002, r10: 0.25, a02: 0.004, b02: 0.0004, m: 3, i: 0.05, e: 0.05, E0: 500, B: 20000, D: 50000, t0: 10, given: { g: { a00: 11.0424, a01: 1.3189, A02: 0.10844 }, Pu: 3079, V0m: 1825, V1: 64585 } },
    vary: R => ({ x: R.pick([40, 45, 50]), a01: R.pick([0.02, 0.025, 0.03, 0.035, 0.04]), b01: R.pick([0.001, 0.002, 0.003]), r10: R.pick([0.2, 0.25, 0.3, 0.35, 0.4]), a02: R.pick([0.002, 0.003, 0.004, 0.005]), b02: R.pick([0.0002, 0.0003, 0.0004, 0.0005]), m: R.pick([2, 3, 4]),
      i: R.pick([0.04, 0.05, 0.06]), e: R.pick([0.04, 0.05, 0.06]), E0: R.pick([300, 400, 500, 600, 800]), B: R.pick([12000, 15000, 18000, 20000, 24000, 25000, 30000]), D: R.pick([40000, 50000, 60000, 75000, 80000, 100000]), t0: R.pick([5, 8, 10, 12]), given: null }),
    ok: v => clear(v.P / 10, 0) && clear(v.P, 1) && v.V0m > 300 && v.t2 > 0 && v.t3 > 0 && v.V105 > 0,
    calc(p) {
      const P = inputs(this, p), G = P.given || diValues(P), g = G.g;
      const prem = (P.E0 + P.B * g.a01 + P.D * g.A02) / ((1 - P.e) * g.a00);
      const Pu = G.Pu, V0m = G.V0m, V1 = G.V1, d = Math.log(1 + P.i);
      const V0p = V0m + (1 - P.e) * Pu, m01 = P.a01 + P.b01 * P.t0, m02 = P.a02 + P.b02 * P.t0;
      const t1 = d * V0p, t2 = m01 * (V1 - V0p), t3 = m02 * (P.D - V0p), dV = t1 - t2 - t3;
      return { p: P, g, P: prem, Pu, V0m, V1, d, V0p, m01, m02, t1, t2, t3, dV, V105: V0p + 0.5 * dV };
    },
    stem: v => { const P = v.p; return L`<p>A ${P.n}-year disability income policy is issued to a healthy life aged ${P.x}, using a healthy (0) – sick (1) – dead (2) Markov model with \(\delta = \ln ${nat(1 + P.i)}\) and, for a life aged \(x\),</p>
\[ \mu^{01}_x = ${nat(P.a01)} + ${nat(P.b01)}(x-${P.x}),\quad \mu^{10}_x = ${nat(P.r10)},\quad \mu^{02}_x = ${nat(P.a02)}+${nat(P.b02)}(x-${P.x}),\quad \mu^{12}_x = ${P.m}\,\mu^{02}_x. \]
<ul><li>A sickness benefit of ${nat(P.B)} a year is paid continuously while the policyholder is sick, during the ${P.n}-year term.</li>
<li>A death benefit of ${nat(P.D)} is paid immediately on death within the term, from either state.</li>
<li>Level premiums \(P\) are payable annually in advance for at most ${P.n} years while the policyholder is healthy. Premiums are waived while sick.</li>
<li>Expenses: ${nat(P.E0)} at issue, plus ${PC(P.e)} of every premium paid.</li></ul>
<p>You are given: \(\ddot a^{00}_{${P.x}:\overline{${P.n}|}} = ${n(v.g.a00, 4)}\), \(\bar a^{01}_{${P.x}:\overline{${P.n}|}} = ${n(v.g.a01, 4)}\), \(\bar A^{02}_{${P.x}:\overline{${P.n}|}} = ${n(v.g.A02, 5)}\) (death within ${P.n} years from either state).</p>`; },
    parts: [
      { id: 'a', pts: 2, q: v => L`Show that \(P = ${M(10 * Math.round(v.P / 10))}\) to the nearest 10. You should calculate the value to the nearest 0.1.`,
        sol: v => { const P = v.p, s = `_{${P.x}:\\overline{${P.n}|}}`; return L`<p>Equivalence principle, gross premium:</p>
\[ ${nat(1 - P.e)}\,P\,\ddot a^{00}${s} = ${M(P.E0)} + ${M(P.B)}\,\bar a^{01}${s} + ${M(P.D)}\,\bar A^{02}${s} \]
\[ P = \frac{${M(P.E0)} + ${M(P.B)}(${n(v.g.a01, 4)}) + ${M(P.D)}(${n(v.g.A02, 5)})}{${nat(1 - P.e)}(${n(v.g.a00, 4)})} = \frac{${n(P.E0 + P.B * v.g.a01 + P.D * v.g.A02, 1)}}{${n((1 - P.e) * v.g.a00, 5)}} = ${n(v.P, 1)} \]`; },
        rubric: v => [[1, L`Equation of value: premiums on \(\ddot a^{00}\) with the ${PC(1 - v.p.e)} loading; ${nat(v.p.E0)} + both benefits`], [1, L`Substitution and \(P = ${n(v.P, 1)}\)`]],
        lose: v => L`Using \(\ddot a_{${v.p.x}:\overline{${v.p.n}|}}\) for premiums, or forgetting the ${PC(v.p.e)} expense on premiums.` },
      { id: 'b', pts: 1, q: v => L`Explain why the premium is valued using \(\ddot a^{00}_{${v.p.x}:\overline{${v.p.n}|}}\) and not \(\ddot a_{${v.p.x}:\overline{${v.p.n}|}}\).`,
        sol: v => L`<p>Premiums are paid only while the policyholder is healthy: they are waived during sickness. \(\ddot a^{00}\) is paid at each date the life is in State 0, including after recovering from sickness; \(\ddot a_{${v.p.x}:\overline{${v.p.n}|}}\) would also count dates on which the life is alive but sick.</p>`,
        rubric: v => [[1, L`Waiver while sick; \(\ddot a^{00}\) counts only dates in State 0 (including after recovery)`]], lose: '' },
      { id: 'c', pts: 3, q: v => L`Let \({}_tV^{(i)}\) be the gross premium policy value at time \(t\) for a policy in State \(i\). Write down Thiele's differential equations for \({}_tV^{(0)}\) and \({}_tV^{(1)}\) for non-integer \(t\), \(0&lt;t&lt;${v.p.n}\).`,
        sol: v => { const x = v.p.x, D = M(v.p.D); return L`<p>Between premium dates there are no premium or expense cash flows (they are paid at integer times), so:</p>
\[ \frac{d}{dt}{}_tV^{(0)} = \delta\,{}_tV^{(0)} - \mu^{01}_{${x}+t}\big({}_tV^{(1)} - {}_tV^{(0)}\big) - \mu^{02}_{${x}+t}\big(${D} - {}_tV^{(0)}\big) \]
\[ \frac{d}{dt}{}_tV^{(1)} = \delta\,{}_tV^{(1)} - ${M(v.p.B)} - \mu^{10}_{${x}+t}\big({}_tV^{(0)} - {}_tV^{(1)}\big) - \mu^{12}_{${x}+t}\big(${D} - {}_tV^{(1)}\big) \]`; },
        rubric: v => [[1, L`No premium or expense term in either equation (annual premiums)`], [1, L`State 0: sum at risk on sickness \(V^{(1)}-V^{(0)}\) and on death \(${M(v.p.D)}-V^{(0)}\)`], [1, L`State 1: \(-${M(v.p.B)}\) benefit rate, recovery and death terms`]],
        lose: L`Including \(P\) as a continuous rate (it is paid annually). A generic \(\sum_j\mu^{ij}(\dots)\) with no application earned no credit in 2026.` },
      { id: 'd', pts: 3, q: v => { const t = v.p.t0; return L`You are given \({}_${sub(t)}V^{(0)} = ${n(v.V0m, 0)}\) just before the premium due at time ${t}, \({}_${sub(t)}V^{(1)} = ${n(v.V1, 0)}\), and \(P=${n(v.Pu, 0)}\). Use Euler's method with \(h=0.5\), starting from the value just after the premium at time ${t}, to estimate \({}_{${t}.5}V^{(0)}\).`; },
        sol: v => { const P = v.p, t = P.t0; return L`<p>Jump at the premium date (premium received, less ${PC(P.e)} expense):</p>
\[ {}_{${t}^+}V^{(0)} = {}_{${t}^-}V^{(0)} + ${nat(1 - P.e)}P = ${n(v.V0m, 0)} + ${nat(1 - P.e)}(${n(v.Pu, 0)}) = ${n(v.V0p, 2)} \]
<p>At age ${P.x + t}: \(\mu^{01}=${nat(v.m01)},\ \mu^{02}=${nat(v.m02)}\).</p>
\[ \frac{d}{dt}{}_tV^{(0)}\Big|_{${t}^+} = ${n(v.d, 6)}(${n(v.V0p, 2)}) - ${nat(v.m01)}(${n(v.V1, 0)} - ${n(v.V0p, 2)}) - ${nat(v.m02)}(${M(P.D)} - ${n(v.V0p, 2)}) \]
\[ = ${n(v.t1, 2)} - ${n(v.t2, 2)} - ${n(v.t3, 2)} = ${n(v.dV, 2)} \]
\[ {}_{${t}.5}V^{(0)} \approx ${n(v.V0p, 2)} + 0.5(${n(v.dV, 2)}) = ${n(v.V105, 2)} \]`; },
        rubric: v => [[1, L`Starts from \({}_{${v.p.t0}^+}V^{(0)} = ${n(v.V0p, 2)}\) (premium net of ${PC(v.p.e)} added)`], [1, L`Derivative with age-${v.p.x + v.p.t0} intensities, no premium term: ${n(v.dV, 2)}`], [1, L`Euler step: ${n(v.V105, 2)}`]],
        lose: L`Starting from the value before the premium, or adding the premium into the derivative. Both were common in April 2026.` },
      { id: 'e', pts: 1, q: v => L`Explain why \({}_tV^{(1)}\) does not jump at time ${v.p.t0}.`,
        sol: v => L`<p>No premium is paid in State 1 (premiums are waived while sick) and there is no other lump-sum cash flow at time ${v.p.t0} in State 1, so the policy value is continuous there.</p>`,
        rubric: v => [[1, L`Premium waived in State 1, so no cash flow and no jump`]], lose: '' },
    ],
  },

  /* ================================================================ Q3 */
  {
    id: 'q-mdt-mle', topic: 1, title: 'Multiple decrements and maximum likelihood', points: 10, excel: false,
    // lives: [entry age minus x, years observed, reason for exit]
    base: { x: 60, qd: 0.006, qc: 0.012, qw: 0.05, lives: [[-0.4, 1.0, 'CI diagnosis'], [0, 1.4, 'Surrender'], [0.25, 0.5, 'Lapse'], [0.5, 2.0, 'End of study'], [-0.8, 1.3, 'CI diagnosis'], [0.8, 0.1, 'Death']], dA: 27, EA: 2150, dB: 18, EB: 2400 },
    vary: R => {
      const t = k => Number(k.toFixed(2)), a = R.step(0.1, 0.8, 0.1), o2 = R.pick([0, 0.1, 0.2, 0.25]), a5 = R.step(0.2, 0.9, 0.1), o6 = R.step(0.5, 0.8, 0.1);
      const lives = R.shuffle([[-a, t(a + R.step(0.2, 0.8, 0.1)), 'CI diagnosis'], [o2, t(1 - o2 + R.step(0.2, 0.9, 0.1)), 'Surrender'], [R.pick([0.1, 0.2, 0.25, 0.3]), R.pick([0.25, 0.4, 0.5, 0.6]), 'Lapse'],
        [R.step(0.3, 0.7, 0.1), R.pick([1.5, 2, 2.5]), 'End of study'], [-a5, t(a5 + (R.rnd() < 0.5 ? 1 + R.step(0.1, 0.6, 0.1) : R.step(0.1, 0.9, 0.1))), 'CI diagnosis'], [o6, o6 > 0.65 ? 0.1 : R.pick([0.1, 0.2, 0.3]), 'Death']]);
      const EA = R.step(1500, 3600, 50), EB = R.step(1500, 3600, 50), rA = R.step(0.008, 0.016, 0.0005), rB = rA * R.pick([0.35, 0.4, 0.5, 0.7, 0.85, 1.2]);
      return { x: R.pick([50, 55, 60, 65]), qd: R.pick([0.004, 0.005, 0.006, 0.008, 0.01]), qc: R.pick([0.009, 0.01, 0.012, 0.015, 0.018]), qw: R.pick([0.03, 0.04, 0.05, 0.06, 0.08, 0.1]), lives, dA: Math.round(EA * rA), EA, dB: Math.round(EB * rB), EB };
    },
    ok: v => v.p.dB >= 8 && v.d >= 1 && Math.min(Math.abs(v.lo), Math.abs(v.hi)) > 0.0003,
    calc(p) {
      const P = inputs(this, p), x = P.x;
      const pt = (1 - P.qd) * (1 - P.qc), qt = 1 - pt, qd = qt * Math.log(1 - P.qd) / Math.log(pt), qc = qt * Math.log(1 - P.qc) / Math.log(pt), qw = pt * P.qw;
      const A = AM.mle(P.dA, P.EA), B = AM.mle(P.dB, P.EB), diff = A.mu - B.mu, sd = Math.sqrt(A.varMu + B.varMu), lo = diff - 1.96 * sd, hi = diff + 1.96 * sd;
      const lives = P.lives.map(([o, t, why]) => { const a = AM.round(x + o, 2), b = AM.round(x + o + t, 2), inside = AM.round(Math.max(0, Math.min(b, x + 1) - Math.max(a, x)), 2), ci = why === 'CI diagnosis' && b >= x && b < x + 1; return { a, b, t, why, inside, ci, late: why === 'CI diagnosis' && b >= x + 1, dies: why === 'Death' && b < x + 1, over: b > x + 1 }; });
      return { p: P, pt, qt, qd, qc, qw, A, B, diff, sd, lo, hi, signif: lo > 0 || hi < 0, lives, E: AM.round(lives.reduce((s, l) => s + l.inside, 0), 2), d: lives.filter(l => l.ci).length };
    },
    stem: v => L`<p>A critical illness (CI) policy for lives aged ${v.p.x} has three decrements: death (\(d\)), CI diagnosis (\(ci\)) and lapse (\(w\)). Deaths and diagnoses occur throughout the year with constant forces within each year of age. Lapses happen only at the end of the year, at the premium date. The independent rates at age ${v.p.x} are</p>
\[ q'^{(d)}_{${v.p.x}} = ${nat(v.p.qd)},\qquad q'^{(ci)}_{${v.p.x}} = ${nat(v.p.qc)},\qquad q'^{(w)}_{${v.p.x}} = ${nat(v.p.qw)}. \]`,
    parts: [
      { id: 'a', pts: 3, q: v => L`Calculate the dependent rates \(q^{(d)}_{${v.p.x}}\), \(q^{(ci)}_{${v.p.x}}\) and \(q^{(w)}_{${v.p.x}}\).`,
        sol: v => { const P = v.p, x = P.x; return L`<p>Deaths and diagnoses compete through the year under constant forces:</p>
\[ p = (1-${nat(P.qd)})(1-${nat(P.qc)}) = ${n(v.pt, 6)},\qquad 1-p = ${n(v.qt, 6)} \]
\[ q^{(d)}_{${x}} = ${n(v.qt, 6)}\cdot\frac{\ln ${nat(1 - P.qd)}}{\ln ${n(v.pt, 6)}} = ${n(v.qd, 6)},\qquad q^{(ci)}_{${x}} = ${n(v.qt, 6)}\cdot\frac{\ln ${nat(1 - P.qc)}}{\ln ${n(v.pt, 6)}} = ${n(v.qc, 6)} \]
<p>Lapses act only on lives still in force at the year end:</p>
\[ q^{(w)}_{${x}} = ${n(v.pt, 6)}(${nat(P.qw)}) = ${n(v.qw, 6)} \]`; },
        rubric: v => [[1, L`Combined survival \(p = ${nat(1 - v.p.qd)}\times${nat(1 - v.p.qc)}\)`], [1, L`Constant-force split by \(\ln p'^{(j)}/\ln p\): ${n(v.qd, 6)} and ${n(v.qc, 6)}`], [1, L`Year-end lapse on survivors: ${n(v.qw, 6)}`]],
        lose: L`Treating lapses as a constant force or assuming UDD for them (the 2024 examiners singled this out).` },
      { id: 'b', pts: 1, q: v => L`Explain whether \(q^{(d)}_{${v.p.x}}\) would change if the lapse rate doubled.`,
        sol: v => L`<p>No. Lapses only happen at the end of the year, after all of the year's deaths have occurred, so the lapse rate cannot change how many lives are exposed to death during the year.</p>`,
        rubric: v => [[1, L`No change, with the reason (lapses at year end)`]], lose: '' },
      { id: 'c', pts: 2, q: v => { const x = v.p.x; return L`A study of CI incidence observes the following lives. Calculate their contribution to the central exposed to risk \(E^c_{${x}}\) (time healthy between ages ${x} and ${x + 1}) and to \(d_{${x}}\), the number of CI diagnoses at age ${x}.
<table class="num"><thead><tr><th>Life</th><th>Age at entry</th><th>Time observed</th><th>Reason for exit</th></tr></thead><tbody>
${lifeRows(v.lives, l => [age(l.a), age(l.t), l.why])}</tbody></table>`; },
        sol: v => { const x = v.p.x; return L`<table class="num"><thead><tr><th>Life</th><th>Observed ages</th><th>Time in [${x}, ${x + 1})</th><th>CI at ${x}?</th></tr></thead><tbody>
${lifeRows(v.lives, l => [age(l.a) + ' – ' + age(l.b), age(l.inside), l.ci ? '1' : l.dies ? '0 (death is a different transition)' : l.late ? `0 (diagnosed after age ${x + 1})` : '0'])}</tbody></table>
<p>\(E^c_{${x}} = ${v.lives.map(l => age(l.inside)).join('+')} = ${age(v.E)}\) years; \(d_{${x}} = ${v.d}\).</p>`; },
        rubric: v => [[1, L`\(E^c_{${v.p.x}} = ${age(v.E)}\) (splits lives across ages correctly)`], [1, L`\(d_{${v.p.x}}=${v.d}\); the death of life ${v.lives.findIndex(l => l.dies) + 1} counts in exposure but not as a CI diagnosis${v.lives.some(l => l.late) ? `; life ${v.lives.findIndex(l => l.late) + 1} was diagnosed after age ${v.p.x + 1}` : ''}`]],
        lose: v => L`Counting all the time observed for lives ${and(v.lives.map((l, k) => (l.over ? k + 1 : 0)).filter(Boolean))} (only the part between ages ${v.p.x} and ${v.p.x + 1} counts), or counting life ${v.lives.findIndex(l => l.dies) + 1}'s death as a CI event.` },
      { id: 'd', pts: 2, q: v => L`Assume the CI intensity \(\mu\) is constant between ages ${v.p.x} and ${v.p.x + 1}. For \(n\) independent lives, with life \(j\) observed for \(t_j\) years at age ${v.p.x} and \(\delta_j=1\) if diagnosed while observed, write down the log-likelihood and derive the maximum likelihood estimator of \(\mu\). Define any notation you use.`,
        sol: v => L`<p>Life \(j\) contributes \(e^{-\mu t_j}\mu^{\delta_j}\) (healthy for \(t_j\), then diagnosed if \(\delta_j=1\)). Let \(E^c = \sum_{j=1}^n t_j\) (total waiting time) and \(d = \sum_{j=1}^n\delta_j\) (number of diagnoses).</p>
\[ L(\mu) = \prod_{j=1}^n e^{-\mu t_j}\mu^{\delta_j} = e^{-\mu E^c}\mu^{d},\qquad \ell(\mu) = -\mu E^c + d\ln\mu \]
\[ \ell'(\mu) = -E^c + \frac{d}{\mu} = 0 \ \Rightarrow\ \hat\mu = \frac{d}{E^c},\qquad \ell''(\mu) = -\frac{d}{\mu^2}<0 \ \text{(maximum)}. \]`,
        rubric: v => [[1, L`Log-likelihood for all \(n\) lives with \(E^c\) and \(d\) defined`], [1, L`Differentiates, solves, \(\hat\mu = d/E^c\)`]],
        lose: L`One life's likelihood instead of \(n\) lives; not defining \(E^c\) and \(d\) when told to.` },
      { id: 'e', pts: 2, q: v => { const P = v.p; return L`For the full study, line A has \(d=${P.dA}\) diagnoses in \(E^c = ${M(P.EA)}\) years at age ${P.x}, and line B has \(d=${P.dB}\) in \(E^c=${M(P.EB)}\). Test, at the 95% level, whether the age-${P.x} CI intensities of the two lines differ.`; },
        sol: v => { const P = v.p; return L`\[ \hat\mu_A = \frac{${P.dA}}{${P.EA}} = ${n(v.A.mu, 6)},\quad \widehat{\mathrm{Var}} = \frac{${P.dA}}{${P.EA}^2} = ${n(v.A.varMu * 1e6, 3)}\times10^{-6} \]
\[ \hat\mu_B = \frac{${P.dB}}{${P.EB}} = ${n(v.B.mu, 6)},\quad \widehat{\mathrm{Var}} = \frac{${P.dB}}{${P.EB}^2} = ${n(v.B.varMu * 1e6, 3)}\times10^{-6} \]
<p>The estimators are independent and approximately normal, so the difference has variance equal to the sum:</p>
\[ \hat\mu_A-\hat\mu_B = ${n(v.diff, 6)},\qquad \mathrm{SD} = \sqrt{${n((v.A.varMu + v.B.varMu) * 1e6, 3)}\times10^{-6}} = ${n(v.sd, 6)} \]
\[ 95\%\ \text{CI: } ${n(v.diff, 6)} \pm 1.96(${n(v.sd, 6)}) = (${n(v.lo, 6)},\ ${n(v.hi, 6)}) \]
<p>${v.signif ? `The interval does not contain 0, so at the 95% level the intensities differ: line ${v.diff > 0 ? 'A' : 'B'}'s is higher.` : 'The interval contains 0, so at the 95% level we cannot conclude that the intensities differ.'}</p>`; },
        rubric: v => [[1, L`Both MLEs and variances \(d/(E^c)^2\)`], [1, L`Variance of the difference = sum; CI for the difference; conclusion (${v.signif ? 'excludes 0, so they differ' : 'contains 0'})`]],
        lose: L`Building two separate intervals and checking overlap earned only partial credit in 2025.` },
    ],
  },

  /* ================================================================ Q4 */
  {
    id: 'q-joint-shock', topic: 3, title: 'Common shock: marginal mortality, dependence and a spouse pension', points: 10, excel: true,
    base: { x: 65, y: 62, lam: 0.0005, i: 0.05, B: 30000, s: 0.6 },
    vary: R => { const x = R.pick([60, 62, 65, 67, 70]); return { x, y: x - R.pick([1, 2, 3, 4, 5]), lam: R.pick([0.0002, 0.0003, 0.0004, 0.0005, 0.0006, 0.0008, 0.001]), i: 0.05, B: R.pick([20000, 24000, 25000, 30000, 36000, 40000, 50000]), s: R.pick([0.5, 0.6, 0.75]) }; },
    ok: v => AM.mu(v.p.y) > 1.5 * v.p.lam && v.EI - v.ECS > 100,
    calc(p) {
      const P = inputs(this, p); let aCS = 0, aI = 0;
      for (let k = 0; k < 120; k++) { const pr = AM.tpx(P.x, k) * AM.tpx(P.y, k); aI += Math.pow(1 + P.i, -k) * pr; aCS += Math.pow(1 + P.i, -k) * pr * Math.exp(P.lam * k); }
      aI = tab.r(aI, 4); aCS = tab.r(aCS, 4);
      const a65 = tab.a(P.x, P.i), a62 = tab.a(P.y, P.i), S = P.B * P.s;
      return { p: P, aCS, aI, a65, a62, S, EI: P.B * a65 + S * (a62 - aI), ECS: P.B * a65 + S * (a62 - aCS) };
    },
    stem: v => { const { x, y } = v.p; return L`<p>A pension plan values benefits for a retired member \((x)\), age ${x}, and spouse \((y)\), age ${y}, with the model: State 0 both alive, State 1 \((x)\) alive and \((y)\) dead, State 2 \((x)\) dead and \((y)\) alive, State 3 both dead. With \(\mu^S\) the Standard Ultimate Life Table force of mortality and \(\lambda = ${nat(v.p.lam)}\):</p>
\[ \mu^{01}_t = \mu^S_{${y}+t}-\lambda,\quad \mu^{02}_t = \mu^S_{${x}+t}-\lambda,\quad \mu^{03}_t = \lambda,\quad \mu^{13}_t = \mu^S_{${x}+t},\quad \mu^{23}_t = \mu^S_{${y}+t}. \]
<p>Interest is ${PC(v.p.i)} a year.</p>`; },
    parts: [
      { id: 'a', pts: 2, q: v => L`Show that the future lifetime of \((x)\) follows the Standard Ultimate Life Table.`,
        sol: v => { const x = v.p.x; return L`<p>While both are alive, \((x)\) dies by moving to State 2 or State 3, so \((x)\)'s force of mortality in State 0 is \(\mu^{02}_t+\mu^{03}_t = \mu^S_{${x}+t}-\lambda+\lambda = \mu^S_{${x}+t}\).</p>
<p>After \((y)\)'s death, \((x)\)'s force of mortality is \(\mu^{13}_t = \mu^S_{${x}+t}\).</p>
<p>So \((x)\)'s force of mortality at time \(t\) is \(\mu^S_{${x}+t}\) whatever has happened to \((y)\). The force of mortality determines the distribution of \(T_x\), so \(T_x\) follows the SULT.</p>`; },
        rubric: v => [[1, L`Force in State 0 is \(\mu^{02}+\lambda=\mu^S\)`], [1, L`Force in State 1 is \(\mu^S\); same in both, so the marginal is SULT`]], lose: '' },
      { id: 'b', pts: 2, q: v => L`Show that \({}_tp^{00}_{${v.p.x}:${v.p.y}} = {}_tp^S_{${v.p.x}}\;{}_tp^S_{${v.p.y}}\;e^{\lambda t}\).`,
        sol: v => { const { x, y } = v.p; return L`\[ {}_tp^{00} = \exp\!\Big(-\int_0^t\big(\mu^{01}_r+\mu^{02}_r+\mu^{03}_r\big)\,dr\Big) = \exp\!\Big(-\int_0^t\big(\mu^S_{${y}+r}-\lambda+\mu^S_{${x}+r}-\lambda+\lambda\big)\,dr\Big) \]
\[ = \exp\!\Big(-\int_0^t\mu^S_{${x}+r}\,dr\Big)\exp\!\Big(-\int_0^t\mu^S_{${y}+r}\,dr\Big)e^{\lambda t} = {}_tp^S_{${x}}\;{}_tp^S_{${y}}\;e^{\lambda t} \]`; },
        rubric: v => [[1, L`State 0 cannot be re-entered, so \({}_tp^{00}=\exp(-\int\text{total exit})\), with all three exits`], [1, L`Integrals written with the integration variable in the subscripts; result`]],
        lose: v => L`Writing \(t\mu_{${v.p.x}}\) instead of \(\int_0^t\mu_{${v.p.x}+r}dr\) (treating forces as constant) earned very little in 2025.` },
      { id: 'c', pts: 1, q: v => L`Explain why the lives are not independent, and whether the model has a broken-heart effect.`,
        sol: v => L`<p>Not independent: the common shock can kill both at once, so knowing \((x)\) survived to \(t\) tells us no common shock happened, which raises the probability that \((y)\) survived. No broken-heart effect: by (a), \((x)\)'s mortality is the same before and after \((y)\)'s death (and likewise for \((y)\)).</p>`,
        rubric: v => [[0.5, L`Dependence through the common shock (information about one changes the other's survival probability)`], [0.5, L`No broken heart, because the marginal force doesn't change on the partner's death`]], lose: L`Most 2025 candidates wrongly said there was a broken-heart effect.` },
      { id: 'd', pts: 3, q: v => { const { x, y } = v.p; return L`The plan pays \((x)\) ${nat(v.p.B)} a year annually in advance for life, and pays \((y)\) ${PC(v.p.s)} of that, annually in advance, for life after \((x)\)'s death. You are given \(\ddot a^{00}_{${x}:${y}} = ${n(v.aCS, 4)}\) under this model and \(\ddot a_{${x}:${y}} = ${n(v.aI, 4)}\) if the lives were independent with SULT mortality. Calculate the EPV of the benefits under each model.`; },
        sol: v => { const { x, y } = v.p, B = M(v.p.B), S = M(v.S); return L`<p>The spouse's benefit is a reversionary annuity: \(\ddot a_{x|y} = \ddot a_y - \ddot a_{xy}\). Under both models each life's marginal mortality is SULT, so \(\ddot a_{${x}}=${n(v.a65, 4)}\) and \(\ddot a_{${y}}=${n(v.a62, 4)}\).</p>
\[ \text{EPV} = ${B}\,\ddot a_{${x}} + ${S}\big(\ddot a_{${y}}-\ddot a_{${x}:${y}}\big) \]
\[ \text{Independent: } ${B}(${n(v.a65, 4)}) + ${S}(${n(v.a62, 4)} - ${n(v.aI, 4)}) = ${n(v.EI, 0)} \]
\[ \text{Common shock: } ${B}(${n(v.a65, 4)}) + ${S}(${n(v.a62, 4)} - ${n(v.aCS, 4)}) = ${n(v.ECS, 0)} \]`; },
        rubric: v => [[1, L`Reversionary annuity \(\ddot a_{${v.p.y}}-\ddot a_{${v.p.x}:${v.p.y}}\), with ${nat(v.S)}`], [1, L`Uses SULT single-life annuities for both models (marginals unchanged)`], [1, L`Both EPVs: ${n(v.EI, 0)} and ${n(v.ECS, 0)}`]],
        lose: v => L`Changing \(\ddot a_{${v.p.x}}\) or \(\ddot a_{${v.p.y}}\) between the models: the marginals are the same.` },
      { id: 'e', pts: 2, q: v => L`Explain why the EPV is lower under the common shock model.`,
        sol: v => { const { x, y } = v.p; return L`<p>With the same marginal mortality, the common shock makes it more likely that both lives are alive together (\({}_tp^{00}\) is larger by the factor \(e^{\lambda t}\)), so \(\ddot a_{${x}:${y}}\) is larger and the reversionary annuity \(\ddot a_{${y}}-\ddot a_{${x}:${y}}\) is smaller. Intuitively, some couples now die together, and then no spouse's pension is paid. The member's own pension is unchanged because \((x)\)'s mortality is still SULT.</p>`; },
        rubric: v => [[1, L`Joint survival higher, joint annuity higher, reversionary lower`], [1, L`Member's annuity unchanged; the difference is entirely the spouse benefit (couples dying together)`]], lose: '' },
    ],
  },

  /* ================================================================ Q5 */
  {
    id: 'q-profit-zero', topic: 4, title: 'Term insurance profit test with zeroization', points: 10, excel: true,
    base: { x: 55, S: 300000, G: 720, E0: 100, e: 0.05, i: 0.05, r: 0.10, w: 0.05 },
    vary: R => {
      const x = R.pick([50, 52, 53, 55, 56, 57, 58, 60, 62]), S = R.pick([200000, 250000, 300000, 400000, 500000]), i = R.pick([0.04, 0.045, 0.05, 0.055, 0.06]), e = R.pick([0.03, 0.04, 0.05, 0.06]);
      const net = S * (AM.qx(x + 1) + R.step(0.3, 0.9, 0.1) * (AM.qx(x + 2) - AM.qx(x + 1)));
      return { x, S, G: 5 * Math.round(net / ((1 - e) * (1 + i)) / 5), E0: R.step(50, 250, 10), e, i, r: R.pick([0.08, 0.09, 0.1, 0.11, 0.12]), w: R.pick([0.03, 0.04, 0.05, 0.06, 0.08]) };
    },
    // the wording needs: one loss, in year 3, that year 2 can fund; two IRRs before and one after
    ok: v => v.pr[0] > 5 && v.pr[1] > 5 && v.pr[2] < -5 && v.V2 > 1 && v.pr2n > 1 && v.npv > 2 && v.npv2 > 1 && v.npv2 < v.npv - 0.05 && AM.npv(v.sig, -0.9) < 0 && AM.npv(v.sig, 0) > 0 && AM.npv(v.sig, 5) < 0 && npvAgrees(v.sig, v.p.r, 2) && npvAgrees(v.sig2, v.p.r, 2) && v.irr2 > v.p.r && v.irr2 < 0.7,
    calc(p) {
      const P = inputs(this, p), { x, S, G, i, r } = P, q = [tab.q(x), tab.q(x + 1), tab.q(x + 2)], pay = 1 - P.e, stay = 1 - P.w, u = 1 + r;
      const pr = q.map(qq => G * pay * (1 + i) - qq * S);
      const ip = [1, (1 - q[0]) * stay]; ip.push(ip[1] * (1 - q[1]) * stay);
      const sig = [-P.E0, pr[0], ip[1] * pr[1], ip[2] * pr[2]], npv = AM.npv(sig, r);
      const epvP = G * (1 + ip[1] / u + ip[2] / (u * u));
      const V2 = q[2] * S / (1 + i) - G * pay, p2 = (1 - q[1]) * stay, pr2n = pr[1] - p2 * V2;
      const sig2 = [-P.E0, pr[0], ip[1] * pr2n, 0];
      const bis = (lo, hi) => { let fl = AM.npv(sig, lo); for (let k = 0; k < 200; k++) { const m = (lo + hi) / 2, fm = AM.npv(sig, m); if (fm * fl > 0) { lo = m; fl = fm; } else hi = m; } return (lo + hi) / 2; };
      return { p: P, G, S, q, pr, ip, sig, npv, epvP, pm: npv / epvP, V2, p2, pr2n, sig2, npv2: AM.npv(sig2, r), irr2: AM.irr(sig2), roots: [bis(-0.9, 0), bis(0, 10)] };
    },
    stem: v => { const P = v.p; return L`<p>An insurer sells 3-year term insurance to lives aged ${P.x}: ${nat(P.S)} paid at the end of the year of death; annual premium ${nat(P.G)} payable in advance. Profit test basis:</p>
<ul><li>Mortality: Standard Ultimate Life Table. Interest earned: ${PC(P.i)}. Risk discount (hurdle) rate: ${PC(P.r)}.</li>
<li>Expenses: ${nat(P.E0)} at issue (time 0, before the first premium), plus ${PC(P.e)} of every premium.</li>
<li>Lapses: ${PC(P.w)} of policies in force at the end of years 1 and 2 lapse then, after deaths. No surrender value.</li>
<li>Initially the insurer holds no reserves.</li></ul>`; },
    parts: [
      { id: 'a', pts: 2, q: v => L`Calculate the profit vector.`,
        sol: v => { const P = v.p, x = P.x, cf = `${nat(1 - P.e)}(${M(P.G)})(${nat(1 + P.i)})`; return L`<p>Per policy in force at the start of the year, no reserves: \(Pr_t = ${cf} - q_{${x - 1}+t}(${M(P.S)})\), and \(Pr_0=-${nat(P.E0)}\).</p>
\[ q_{${x}} = ${n(v.q[0], 6)},\ q_{${x + 1}} = ${n(v.q[1], 6)},\ q_{${x + 2}} = ${n(v.q[2], 6)};\qquad ${cf} = ${n(P.G * (1 - P.e) * (1 + P.i), 2)} \]
\[ Pr = (-${nat(P.E0)},\ ${n(v.pr[0], 2)},\ ${n(v.pr[1], 2)},\ ${n(v.pr[2], 2)}) \]`; },
        rubric: v => [[1, L`Year cash flow formula: premium less ${PC(v.p.e)}, with interest, less expected claims`], [1, L`Values, including \(Pr_0=-${nat(v.p.E0)}\) and a negative \(Pr_3\)`]], lose: '' },
      { id: 'b', pts: 2, q: v => L`Calculate the profit signature and the NPV at the hurdle rate.`,
        sol: v => { const x = v.p.x, s = nat(1 - v.p.w), u = nat(1 + v.p.r); return L`<p>In-force probabilities at the start of each year (deaths and lapses):</p>
\[ {}_1p^{(\tau)} = (1-q_{${x}})(${s}) = ${n(v.ip[1], 6)},\qquad {}_2p^{(\tau)} = ${n(v.ip[1], 6)}(1-q_{${x + 1}})(${s}) = ${n(v.ip[2], 6)} \]
\[ \Pi = (-${nat(v.p.E0)},\ ${n(v.sig[1], 2)},\ ${n(v.sig[2], 2)},\ ${n(v.sig[3], 2)}) \]
\[ NPV = -${nat(v.p.E0)} + \frac{${n(v.sig[1], 2)}}{${u}} + \frac{${n(v.sig[2], 2)}}{${u}^2} + \frac{${n(v.sig[3], 2)}}{${u}^3} = ${n(v.npv, 2)} \]`; },
        rubric: v => [[1, L`In-force probabilities include both deaths and lapses`], [1, L`Signature and NPV at ${PC(v.p.r)}: ${n(v.npv, 2)}`]], lose: v => L`Discounting at the ${PC(v.p.i)} earned rate.` },
      { id: 'c', pts: 1, q: v => L`Calculate the profit margin.`,
        sol: v => { const u = nat(1 + v.p.r); return L`\[ \text{EPV premiums at ${PM(v.p.r)}} = ${M(v.p.G)}\Big(1 + \frac{${n(v.ip[1], 6)}}{${u}} + \frac{${n(v.ip[2], 6)}}{${u}^2}\Big) = ${n(v.epvP, 2)},\qquad \text{margin} = \frac{${n(v.npv, 2)}}{${n(v.epvP, 2)}} = ${n(v.pm * 100, 2)}\% \]`; },
        rubric: v => [[1, L`Premium EPV at ${PC(v.p.r)} with lapse-adjusted in-force probabilities; ${n(v.pm * 100, 2)}%`]], lose: L`Leaving lapses out of the premium EPV was the common 2024 error.` },
      { id: 'd', pts: 1, q: v => L`Explain why the projected negative cash flow at time 3 is a concern, and why the IRR is not a reliable measure for this signature.`,
        sol: v => L`<p>A negative cash flow at time 3 means the insurer must find new money in year 3 to pay claims: it is imprudent to sell a product needing mid-term funding without holding reserves for it.</p>
<p>The signature changes sign twice (−, +, +, −), so the NPV can be zero at more than one rate. Here it is zero at about ${n(v.roots[0] * 100, 1)}% and ${n(v.roots[1] * 100, 1)}%, so "the" IRR is not well defined.</p>`,
        rubric: v => [[0.5, L`Needs funding mid-term; reserves required`], [0.5, L`Two sign changes, so multiple or no IRRs`]], lose: '' },
      { id: 'e', pts: 2, q: v => L`Calculate the reserve at time 2 that zeroizes the year-3 cash flow, and the revised profit signature.`,
        sol: v => { const P = v.p, x = P.x, pay = nat(1 - P.e), j = nat(1 + P.i); return L`<p>Choose \({}_2V\) so that \(Pr_3=0\):</p>
\[ \big({}_2V + ${pay}(${M(P.G)})\big)(${j}) = q_{${x + 2}}(${M(P.S)})\ \Rightarrow\ {}_2V = \frac{${n(v.q[2] * v.S, 2)}}{${j}} - ${M(P.G * (1 - P.e), 4)} = ${n(v.V2, 2)} \]
<p>Setting up the reserve at time 2 for policies still in force reduces year 2's profit:</p>
\[ Pr_2^{new} = ${n(v.pr[1], 2)} - (1-q_{${x + 1}})(${nat(1 - P.w)})(${n(v.V2, 2)}) = ${n(v.pr2n, 2)}\ \ (\ge0,\ \text{so no reserve is needed at time 1}) \]
\[ \Pi^{new} = (-${nat(P.E0)},\ ${n(v.sig2[1], 2)},\ ${n(v.sig2[2], 2)},\ 0) \]`; },
        rubric: v => [[1, L`\({}_2V = ${n(v.V2, 2)}\) from \(Pr_3=0\)`], [1, L`Year 2 reduced by \(p^{(\tau)}\times{}_2V\) (survivors who don't lapse); new signature`]],
        lose: L`Reducing year 2 by the full reserve instead of only for policies still in force.` },
      { id: 'f', pts: 2, q: v => L`Calculate the revised NPV and IRR. Explain why the NPV changed in the direction it did.`,
        sol: v => { const u = nat(1 + v.p.r), i = PC(v.p.i), r = PC(v.p.r); return L`\[ NPV^{new} = -${nat(v.p.E0)} + \frac{${n(v.sig2[1], 2)}}{${u}} + \frac{${n(v.sig2[2], 2)}}{${u}^2} = ${n(v.npv2, 2)},\qquad IRR^{new} = ${n(v.irr2 * 100, 2)}\%\ \text{(one sign change, so unique)} \]
<p>The NPV falls${v.npv - v.npv2 < 0.1 * v.npv ? ' slightly' : ''}. The reserve moves money from time 2 to time 3: it is held for a year earning the ${i} earned rate, but the shareholder discounts at the ${r} hurdle rate. Since ${i} &lt; ${r}, holding the reserve costs NPV.</p>`; },
        rubric: v => [[1, L`NPV ${n(v.npv2, 2)} and IRR ${n(v.irr2 * 100, 2)}%`], [1, L`Explanation compares the earned rate (${PC(v.p.i)}) with the hurdle rate (${PC(v.p.r)})`]],
        lose: L`In 2026, full credit required naming the earned-rate vs hurdle-rate difference.` },
    ],
  },

  /* ================================================================ Q6 */
  {
    id: 'q-gains', topic: 4, title: 'Analysis of surplus by source', points: 8, excel: false,
    // first: which source is analysed first ('i' interest, 'e' expenses); it changes both gains but not their total
    base: { N: 1000, t: 10, V0: 12450, V1: 13890, P: 1800, S: 100000, E: 50, i: 0.05, q: 0.006, Ea: 55, ia: 0.065, D: 4, first: 'i' },
    vary: R => {
      const N = R.pick([500, 1000, 2000, 5000]), S = R.pick([50000, 80000, 100000, 150000, 200000]), q = R.pick([0.004, 0.005, 0.006, 0.008, 0.01]), i = R.pick([0.04, 0.045, 0.05, 0.055, 0.06]);
      const V0 = 10 * Math.round(S * R.step(0.08, 0.3, 0.01) / 10), P = 10 * Math.round(S * R.step(0.014, 0.024, 0.001) / 10), E = R.step(30, 80, 5);
      return { N, t: R.pick([8, 10, 12, 15, 20]), V0, P, S, E, i, q, V1: 10 * Math.round(((V0 + P - E) * (1 + i) - q * S - S * R.step(0.002, 0.007, 0.0005)) / (1 - q) / 10),
        Ea: E + R.pick([-10, -5, 5, 10, 15]), ia: Number((i + R.pick([-0.01, -0.005, 0.005, 0.01, 0.015])).toFixed(4)), D: Math.max(1, Math.round(N * q * R.pick([0.5, 0.6, 0.7, 0.8, 1.2, 1.4]))), first: R.pick(['i', 'e']) };
    },
    ok: v => whole([v.exp1 * 100, v.actual, v.expected, v.gi, v.ge, v.gm, v.gi2, v.ge2]) && v.V1 > v.V0 + 100 && v.exp1 > 20 && Math.abs(v.N * v.q - v.D) >= 0.9 && Math.abs(v.gm) > 100,
    calc(p) {
      const P0 = inputs(this, p), { N, V0, V1, P, S, E, i, q, Ea, ia, D, first } = P0;
      const exp1 = (V0 + P - E) * (1 + i) - q * S - (1 - q) * V1;
      const act1 = (V0 + P - Ea) * (1 + ia);
      const actual = N * act1 - D * S - (N - D) * V1;
      const I = [N * (V0 + P - E) * (ia - i), N * (E - Ea) * (1 + ia)], X = [N * (V0 + P - Ea) * (ia - i), N * (E - Ea) * (1 + i)]; // interest first, expenses first
      const [gi, ge] = first === 'i' ? I : X, [gi2, ge2] = first === 'i' ? X : I, gm = (N * q - D) * (S - V1);
      return { p: P0, N, V0, V1, P, S, E, i, q, Ea, ia, D, exp1, expected: N * exp1, actual, gi, ge, gm, ge2, gi2 };
    },
    stem: v => { const P = v.p; return L`<p>An insurer has ${nat(P.N)} identical whole life policies in force at the start of year ${P.t}, each with sum insured ${nat(P.S)} payable at the end of the year of death, and annual premium ${nat(P.P)} payable at the start of the year. The policy values are \({}_${sub(P.t - 1)}V = ${M(P.V0)}\) and \({}_${sub(P.t)}V = ${M(P.V1)}\).</p>
<table class="num"><thead><tr><th></th><th>Expected basis</th><th>Actual in year ${P.t}</th></tr></thead><tbody>
<tr><td>Expense at start of year (per policy)</td><td>${nat(P.E)}</td><td>${nat(P.Ea)}</td></tr><tr><td>Interest earned</td><td>${PC(P.i)}</td><td>${PC(P.ia)}</td></tr><tr><td>Deaths</td><td>\(q = ${nat(P.q)}\)</td><td>${P.D} death${P.D === 1 ? '' : 's'}</td></tr></tbody></table>`; },
    parts: [
      { id: 'a', pts: 2, q: v => L`Calculate the expected profit for the year for the block.`,
        sol: v => { const P = v.p; return L`\[ (${M(P.V0)} + ${M(P.P)} - ${nat(P.E)})(${nat(1 + P.i)}) - ${nat(P.q)}(${M(P.S)}) - ${nat(1 - P.q)}(${M(P.V1)}) = ${n(v.exp1, 2)}\ \text{per policy} \]
\[ \text{Block: } ${M(P.N)}\times${n(v.exp1, 2)} = ${n(v.expected, 0)} \]`; },
        rubric: v => [[1, L`Expected profit formula with reserve at both ends`], [1, L`${n(v.expected, 0)}`]], lose: '' },
      { id: 'b', pts: 3, q: v => L`Calculate the gains from ${v.p.first === 'i' ? 'interest, expenses' : 'expenses, interest'} and mortality, analyzed in that order.`,
        sol: v => { const P = v.p, iF = P.first === 'i', N = M(P.N);
          const I = L`\[ \text{Interest: } ${N}(${M(P.V0)}+${M(P.P)}-${nat(iF ? P.E : P.Ea)})(${nat(P.ia)}-${nat(P.i)}) = ${n(v.gi, 0)} \]`, X = L`\[ \text{Expenses: } ${N}(${nat(P.E)}-${nat(P.Ea)})(${nat(1 + (iF ? P.ia : P.i))}) = ${n(v.ge, 0)} \]`;
          return L`${iF ? I : X}
${iF ? X : I}
\[ \text{Mortality: } (${N}\times${nat(P.q)} - ${P.D})(${M(P.S)}-${M(P.V1)}) = ${n(v.gm, 0)} \]`; },
        rubric: v => { const iF = v.p.first === 'i', I = [1, iF ? L`Interest gain on expected-basis funds: ${n(v.gi, 0)}` : L`Interest gain on funds after actual expenses: ${n(v.gi, 0)}`], X = [1, iF ? L`Expense gain at actual interest: ${n(v.ge, 0)}` : L`Expense gain at expected interest: ${n(v.ge, 0)}`]; return [iF ? I : X, iF ? X : I, [1, L`Mortality gain on the sum at risk: ${n(v.gm, 0)}`]]; },
        lose: v => L`Using ${nat(v.p.S)} instead of the sum at risk \(${M(v.p.S)}-${M(v.p.V1)}\).` },
      { id: 'c', pts: 1, q: v => L`Show that the total gain equals actual profit minus expected profit.`,
        sol: v => { const P = v.p, pm = x => (x < 0 ? '- ' : '+ ') + n(Math.abs(x), 0), [g1, g2] = P.first === 'i' ? [v.gi, v.ge] : [v.ge, v.gi]; return L`\[ \text{Actual} = ${M(P.N)}(${M(P.V0)}+${M(P.P)}-${nat(P.Ea)})(${nat(1 + P.ia)}) - ${P.D}(${M(P.S)}) - ${P.N - P.D}(${M(P.V1)}) = ${n(v.actual, 0)} \]
\[ ${n(v.actual, 0)} - ${v.expected < 0 ? '(' + n(v.expected, 0) + ')' : n(v.expected, 0)} = ${n(v.actual - v.expected, 0)} = ${n(g1, 0)} ${pm(g2)} ${pm(v.gm)} \]`; },
        rubric: v => [[1, L`Actual profit and the reconciliation`]], lose: '' },
      { id: 'd', pts: 2, q: v => L`Explain why the split between the interest and expense gains depends on the order of analysis, but the mortality gain here does not.`,
        sol: v => { const iF = v.p.first === 'i', e2 = `an expense gain of ${n(v.ge2, 0)}`, i2 = `an interest gain of ${n(v.gi2, 0)}`; return L`<p>Expenses are paid at the start of the year and earn interest, so the two assumptions interact: the expense difference earns either the expected or the actual rate depending on which is changed first. Analyzing ${iF ? 'expenses' : 'interest'} first gives ${iF ? e2 : i2} and ${iF ? i2 : e2}: same total, different split (the cross term \((E-E')(i'-i)\)).</p>
<p>Death benefits and reserves are both at the year end, so the mortality gain \((q-q')(S-{}_${sub(v.p.t)}V)\) doesn't involve interest or expenses: its value is the same in any position in the order.</p>`; },
        rubric: v => [[1, L`Interest and expenses interact through interest earned on the expense difference (cross term)`], [1, L`Mortality term involves only year-end amounts, so it is order-independent here`]], lose: '' },
    ],
  },
  ];

  // helpers for the exposure table in Q3
  function age(x) { return Math.abs(x * 10 - Math.round(x * 10)) < 1e-6 ? x.toFixed(1) : x.toFixed(2); }
  function and(a) { return a.length < 2 ? String(a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function lifeRows(lives, cells) { const r = lives.map((l, k) => `<tr><td>${k + 1}</td>${cells(l).map(c => `<td>${c}</td>`).join('')}</tr>`); return r.slice(0, 3).join('') + '\n' + r.slice(3).join(''); }

  root.QUESTIONS = (root.QUESTIONS || []).concat(QS);
  if (typeof module !== 'undefined' && module.exports) module.exports = QS;
})();

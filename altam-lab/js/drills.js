/* Randomised calculation drills. Each generator takes a seeded random function and returns
   {prompt, answer, dp, steps}. Answers are checked to within half a unit in the last decimal place shown
   (or 0.05%, whichever is larger). */
(function () {
  const L = String.raw;
  const AM = (typeof window !== 'undefined' ? window : global).AM;
  const n = (x, d) => AM.fmt(x, d);
  const R = (rnd, lo, hi, dp) => { const f = Math.pow(10, dp); return Math.round((lo + (hi - lo) * rnd()) * f) / f; };
  const pick = (rnd, arr) => arr[Math.floor(rnd() * arr.length)];

  const DRILLS = [
    { id: 'euler-step', topic: 1, title: 'One Euler step on the forward equations',
      gen(rnd) {
        const m01 = R(rnd, 0.02, 0.08, 3), m02 = R(rnd, 0.002, 0.01, 4), m10 = R(rnd, 0.1, 0.5, 2), m12 = R(rnd, 0.01, 0.05, 3);
        const p00 = R(rnd, 0.85, 0.97, 4), p01 = R(rnd, 0.01, 0.06, 4), h = pick(rnd, [0.1, 0.25, 0.5]);
        const d = p01 * m10 - p00 * (m01 + m02), ans = p00 + h * d;
        return { dp: 5, answer: ans,
          prompt: L`Healthy (0), sick (1), dead (2) with constant intensities \(\mu^{01}=${m01}\), \(\mu^{02}=${m02}\), \(\mu^{10}=${m10}\), \(\mu^{12}=${m12}\). At time \(t\): \({}_tp^{00}_x = ${p00}\), \({}_tp^{01}_x = ${p01}\). Use one Euler step of \(h=${h}\) to estimate \({}_{t+h}p^{00}_x\).`,
          steps: L`\[ \tfrac{d}{dt}{}_tp^{00} = {}_tp^{01}\mu^{10} - {}_tp^{00}(\mu^{01}+\mu^{02}) = ${p01}(${m10}) - ${p00}(${n(m01 + m02, 4)}) = ${n(d, 6)} \]
\[ {}_{t+h}p^{00} \approx ${p00} + ${h}(${n(d, 6)}) = ${n(ans, 6)} \]` };
      } },
    { id: 'ck-2step', topic: 1, title: 'Two-year probability from one-year matrices',
      gen(rnd) {
        const row = () => { const a = R(rnd, 0.6, 0.85, 2), b = R(rnd, 0.05, Math.min(0.3, 0.98 - a), 2); return [a, b, Math.round((1 - a - b) * 100) / 100]; };
        const rowS = () => { const a = R(rnd, 0.1, 0.4, 2), b = R(rnd, 0.4, Math.min(0.85, 0.98 - a), 2); return [a, b, Math.round((1 - a - b) * 100) / 100]; };
        const A = [row(), rowS(), [0, 0, 1]], B = [row(), rowS(), [0, 0, 1]], j = pick(rnd, [0, 1]);
        const terms = [0, 1, 2].map(k => A[0][k] * B[k][j]), ans = terms.reduce((x, y) => x + y, 0);
        const fm = M => `\\begin{pmatrix}${M.map(r => r.map(x => n(x, 2)).join(' & ')).join(' \\\\ ')}\\end{pmatrix}`;
        return { dp: 4, answer: ans,
          prompt: L`States healthy (0), sick (1), dead (2). The transition matrix for year 1 is \(${fm(A)}\) and for year 2 is \(${fm(B)}\). A life is healthy now. Calculate the probability it is in State ${j} in two years.`,
          steps: L`\[ {}_2p^{0${j}} = \sum_k p^{0k}_{(1)}p^{k${j}}_{(2)} = ${n(A[0][0], 2)}(${n(B[0][j], 2)}) + ${n(A[0][1], 2)}(${n(B[1][j], 2)}) + ${n(A[0][2], 2)}(${n(B[2][j], 2)}) = ${n(ans, 4)} \]` };
      } },
    { id: 'mdt-cf', topic: 1, title: 'Dependent rate under constant forces',
      gen(rnd) {
        const a = R(rnd, 0.005, 0.05, 3), b = R(rnd, 0.01, 0.15, 3), p = (1 - a) * (1 - b), ans = (1 - p) * Math.log(1 - a) / Math.log(p);
        return { dp: 6, answer: ans,
          prompt: L`Two decrements with constant forces within the year: \(q'^{(1)}_x = ${a}\), \(q'^{(2)}_x = ${b}\). Calculate the dependent rate \(q^{(1)}_x\).`,
          steps: L`\[ p^{(\tau)}_x = (1-${a})(1-${b}) = ${n(p, 6)} \]
\[ q^{(1)}_x = (1-p^{(\tau)}_x)\frac{\ln(1-${a})}{\ln p^{(\tau)}_x} = ${n(1 - p, 6)}\times\frac{${n(Math.log(1 - a), 6)}}{${n(Math.log(p), 6)}} = ${n(ans, 6)} \]
<p>Less than \(q'^{(1)}\): the other decrement removes some lives before they can die from cause 1.</p>` };
      } },
    { id: 'mle-ci', topic: 1, title: 'MLE and 95% confidence interval',
      gen(rnd) {
        const d = Math.round(R(rnd, 8, 80, 0)), E = Math.round(R(rnd, 400, 6000, 0) / 10) * 10, M = AM.mle(d, E), ans = M.mu + 1.96 * M.sdMu;
        return { dp: 6, answer: ans,
          prompt: L`A study observes \(d=${d}\) transitions in a total waiting time of \(E^c = ${n(E, 0)}\) years, with a constant intensity assumed. Calculate the upper limit of an approximate 95% confidence interval for the intensity.`,
          steps: L`\[ \hat\mu = \frac{d}{E^c} = \frac{${d}}{${n(E, 0)}} = ${n(M.mu, 6)},\qquad \widehat{\mathrm{SD}} = \frac{\sqrt{d}}{E^c} = ${n(M.sdMu, 6)} \]
\[ \text{Upper limit} = ${n(M.mu, 6)} + 1.96(${n(M.sdMu, 6)}) = ${n(ans, 6)} \]` };
      } },
    { id: 'woolhouse', topic: 2, title: 'Woolhouse: monthly from annual',
      gen(rnd) {
        const x = Math.round(R(rnd, 50, 80, 0)), terms = pick(rnd, [2, 3]), a = AM.aDue(x), d = Math.log(1.05), mu = AM.mu(x), ans = AM.woolhouse(a, 12, d, mu, terms);
        return { dp: 4, answer: ans,
          prompt: L`Given \(\ddot a_{${x}} = ${n(a, 4)}\) at 5% (SULT) and \(\mu_{${x}} = ${n(mu, 6)}\), use Woolhouse's formula with ${terms} terms to calculate \(\ddot a^{(12)}_{${x}}\).`,
          steps: terms === 2
            ? L`\[ \ddot a^{(12)}_{${x}} \approx \ddot a_{${x}} - \frac{11}{24} = ${n(a, 4)} - 0.458333 = ${n(ans, 4)} \]`
            : L`\[ \ddot a^{(12)}_{${x}} \approx \ddot a_{${x}} - \frac{11}{24} - \frac{143}{1728}(\delta + \mu_{${x}}) = ${n(a, 4)} - 0.458333 - 0.082755(${n(d, 6)} + ${n(mu, 6)}) = ${n(ans, 4)} \]` };
      } },
    { id: 'thiele-step', topic: 2, title: "Thiele: one step backwards",
      gen(rnd) {
        const V0 = R(rnd, 2000, 9000, 0), V1 = R(rnd, 40000, 90000, 0), S = pick(rnd, [50000, 100000]), m01 = R(rnd, 0.02, 0.06, 3), m02 = R(rnd, 0.003, 0.01, 4), i = pick(rnd, [0.04, 0.05, 0.06]), h = pick(rnd, [0.1, 0.25, 0.5]);
        const d = Math.log(1 + i), dV = d * V0 - m01 * (V1 - V0) - m02 * (S - V0), ans = V0 - h * dV;
        return { dp: 2, answer: ans,
          prompt: L`For a policy in the healthy state, between premium dates: \({}_tV^{(0)} = ${n(V0, 0)}\), \({}_tV^{(1)} = ${n(V1, 0)}\) (sick), death benefit ${n(S, 0)}, \(\mu^{01} = ${m01}\), \(\mu^{02} = ${m02}\), \(\delta=\ln(${1 + i})\). There are no premiums or benefits payable in State 0 between premium dates. Estimate \({}_{t-${h}}V^{(0)}\) using one Euler step backwards.`,
          steps: L`\[ \frac{d}{dt}{}_tV^{(0)} = \delta V^{(0)} - \mu^{01}(V^{(1)}-V^{(0)}) - \mu^{02}(S - V^{(0)}) = ${n(d * V0, 2)} - ${n(m01 * (V1 - V0), 2)} - ${n(m02 * (S - V0), 2)} = ${n(dV, 2)} \]
\[ {}_{t-h}V^{(0)} \approx {}_tV^{(0)} - h\frac{d}{dt}{}_tV^{(0)} = ${n(V0, 0)} - ${h}(${n(dV, 2)}) = ${n(ans, 2)} \]` };
      } },
    { id: 'joint-ls', topic: 3, title: 'Joint life and last survivor probabilities',
      gen(rnd) {
        const x = Math.round(R(rnd, 55, 75, 0)), y = Math.round(R(rnd, 55, 75, 0)), t = pick(rnd, [5, 10, 15]), px = AM.tpx(x, t), py = AM.tpx(y, t), which = pick(rnd, ['ls', 'one']);
        const ans = which === 'ls' ? px + py - px * py : px + py - 2 * px * py;
        return { dp: 5, answer: ans,
          prompt: L`Independent lives with \({}_{${t}}p_{${x}} = ${n(px, 5)}\) and \({}_{${t}}p_{${y}} = ${n(py, 5)}\). Calculate the probability that ${which === 'ls' ? 'at least one is alive' : 'exactly one is alive'} in ${t} years.`,
          steps: which === 'ls'
            ? L`\[ {}_{${t}}p_{\overline{${x}:${y}}} = {}_tp_x + {}_tp_y - {}_tp_x\,{}_tp_y = ${n(px, 5)} + ${n(py, 5)} - ${n(px * py, 5)} = ${n(ans, 5)} \]`
            : L`\[ \Pr(\text{exactly one}) = {}_tp_x(1-{}_tp_y) + {}_tp_y(1-{}_tp_x) = {}_tp_x + {}_tp_y - 2\,{}_tp_x\,{}_tp_y = ${n(ans, 5)} \]` };
      } },
    { id: 'rev-annuity', topic: 3, title: 'Reversionary annuity',
      gen(rnd) {
        const x = Math.round(R(rnd, 60, 72, 0)), y = x - Math.round(R(rnd, 0, 6, 0)), B = pick(rnd, [10000, 12000, 15000, 18000, 20000]);
        const ay = AM.aDue(y), axy = AM.aDueJoint(x, y), ans = B * (ay - axy);
        return { dp: 0, answer: ans,
          prompt: L`Independent SULT lives at 5%: \(\ddot a_{${y}} = ${n(ay, 4)}\), \(\ddot a_{${x}:${y}} = ${n(axy, 4)}\). Calculate the EPV of an annuity-due of ${n(B, 0)} a year paid to \((${y})\) for life after the death of \((${x})\).`,
          steps: L`\[ \text{EPV} = ${n(B, 0)}\,\ddot a_{${x}|${y}} = ${n(B, 0)}\big(\ddot a_{${y}} - \ddot a_{${x}:${y}}\big) = ${n(B, 0)}(${n(ay, 4)} - ${n(axy, 4)}) = ${n(ans, 0)} \]
<p>Payments are made at times when \((${y})\) is alive and \((${x})\) is not: "\(y\) alive" minus "both alive".</p>` };
      } },
    { id: 'profit-year', topic: 4, title: 'One year of a profit test',
      gen(rnd) {
        const V0 = R(rnd, 500, 20000, 0), V1 = Math.round(V0 * R(rnd, 1.05, 1.4, 2)), G = R(rnd, 800, 5000, 0), e = R(rnd, 0.02, 0.1, 2), i = pick(rnd, [0.04, 0.05, 0.06]);
        const q = R(rnd, 0.002, 0.02, 4), S = pick(rnd, [100000, 150000, 200000]), w = R(rnd, 0, 0.1, 2), SV = Math.round(V1 * 0.9);
        const ans = (V0 + G * (1 - e)) * (1 + i) - q * S - (1 - q) * w * SV - (1 - q) * (1 - w) * V1;
        return { dp: 2, answer: ans,
          prompt: L`Per policy in force at the start of the year: reserve \({}_{t-1}V = ${n(V0, 0)}\), premium ${n(G, 0)}, expenses ${n(100 * e, 0)}% of premium at the start of the year, interest ${n(100 * i, 0)}%, \(q = ${q}\), death benefit ${n(S, 0)} at the year end. A proportion ${w} of survivors surrender at the year end for ${n(SV, 0)}; the reserve for continuing policies is \({}_tV = ${n(V1, 0)}\). Calculate \(Pr_t\).`,
          steps: L`\[ Pr_t = ({}_{t-1}V + G - e)(1+i) - q\,S - (1-q)w\,SV - (1-q)(1-w)\,{}_tV \]
\[ = (${n(V0, 0)} + ${n(G * (1 - e), 2)})(${1 + i}) - ${n(q * S, 2)} - ${n((1 - q) * w * SV, 2)} - ${n((1 - q) * (1 - w) * V1, 2)} = ${n(ans, 2)} \]` };
      } },
    { id: 'npv-pm', topic: 4, title: 'NPV and profit margin from a signature',
      gen(rnd) {
        const N = pick(rnd, [3, 4]), r = pick(rnd, [0.08, 0.1, 0.12]), sig = [-R(rnd, 200, 1500, 0)];
        for (let t = 1; t <= N; t++) sig.push(R(rnd, 80, 600, 2));
        const npv = AM.npv(sig, r);
        return { dp: 2, answer: npv,
          prompt: L`A profit signature is \(\Pi = (${sig.map(x => n(x, 2)).join(',\\ ')})\) at times \(0,1,\dots,${N}\). Calculate the NPV at a risk discount rate of ${n(100 * r, 0)}%.`,
          steps: L`\[ NPV = \sum_t \Pi_t(1.${n(100 * r, 0).padStart(2, '0')})^{-t} = ${sig.map((x, t) => n(x * Math.pow(1 + r, -t), 2)).join(' + ').replace(/\+ -/g, '- ')} = ${n(npv, 2)} \]` };
      } },
    { id: 'gain-interest', topic: 4, title: 'Gains by source: interest and mortality',
      gen(rnd) {
        const Np = pick(rnd, [500, 1000, 2000]), V0 = R(rnd, 5000, 30000, 0), V1 = Math.round(V0 * R(rnd, 1.05, 1.2, 2)), P = R(rnd, 500, 3000, 0), E = R(rnd, 20, 100, 0);
        const i = pick(rnd, [0.04, 0.05]), ia = i + pick(rnd, [-0.01, 0.005, 0.01, 0.015]), S = pick(rnd, [50000, 100000]), q = R(rnd, 0.004, 0.012, 3), D = Math.round(Np * q) + pick(rnd, [-2, -1, 1, 2]);
        const gi = Np * (V0 + P - E) * (ia - i), gm = (Np * q - D) * (S - V1), which = pick(rnd, ['int', 'mort']);
        return { dp: 0, answer: which === 'int' ? gi : gm,
          prompt: L`${Np} policies in force at the start of the year. \({}_{t-1}V = ${n(V0, 0)}\), \({}_tV = ${n(V1, 0)}\), premium ${n(P, 0)}, expense ${n(E, 0)} at the start of the year, sum insured ${n(S, 0)} at the year end. Expected: interest ${n(100 * i, 1)}%, \(q = ${q}\). Actual: interest ${n(100 * ia, 1)}%, ${D} deaths, expenses as expected. Calculate the gain from ${which === 'int' ? 'interest (analyzed first)' : 'mortality'}.`,
          steps: which === 'int'
            ? L`\[ ${Np}\,(${n(V0, 0)} + ${n(P, 0)} - ${n(E, 0)})(${n(ia, 3)} - ${n(i, 3)}) = ${n(gi, 0)} \]`
            : L`\[ (Nq - D)(S - {}_tV) = (${n(Np * q, 1)} - ${D})(${n(S, 0)} - ${n(V1, 0)}) = ${n(gm, 0)} \]<p>Fewer deaths than expected is a gain; each death costs the sum at risk.</p>` };
      } },
    { id: 'pension-rr', topic: 5, title: 'Final average salary replacement ratio',
      gen(rnd) {
        const g = pick(rnd, [0.02, 0.025, 0.03, 0.035]), k = pick(rnd, [3, 5]), a = pick(rnd, [0.015, 0.016, 0.0175, 0.02]), svc = Math.round(R(rnd, 25, 38, 0));
        let fas = 0; for (let j = 0; j < k; j++) fas += Math.pow(1 + g, -j); fas /= k; const ans = a * svc * fas;
        return { dp: 4, answer: ans,
          prompt: L`A member retires with ${svc} years of service. The pension is ${n(100 * a, 2)}% of final average salary per year of service, where FAS is the average of the last ${k} years' salaries. Salaries grew ${n(100 * g, 1)}% a year. Calculate the replacement ratio (pension ÷ final year's salary).`,
          steps: L`<p>With final salary 1, earlier years are \((1.${String(Math.round(1000 * g)).padStart(3, '0').replace(/0+$/, '')})^{-j}\):</p>
\[ \frac{\text{FAS}}{S_{final}} = \frac{1}{${k}}\sum_{j=0}^{${k - 1}}(1+${g})^{-j} = ${n(fas, 6)},\qquad R = ${a}\times${svc}\times${n(fas, 6)} = ${n(ans, 4)} \]` };
      } },
    { id: 'ul-a', topic: 6, title: 'Type A account value with circular COI',
      gen(rnd) {
        const FA = pick(rnd, [100000, 200000, 250000, 300000]), AV0 = R(rnd, 0, 30000, 0), P = R(rnd, 1500, 6000, 0), EC = R(rnd, 50, 300, 0), q = R(rnd, 0.001, 0.008, 4), iq = pick(rnd, [0.03, 0.04]), ic = pick(rnd, [0.035, 0.04, 0.045]);
        const k = q / (1 + iq), ans = (AV0 + P - EC - k * FA) * (1 + ic) / (1 - k * (1 + ic)), coi = k * (FA - ans);
        return { dp: 2, answer: ans,
          prompt: L`Type A UL, face amount ${n(FA, 0)}. Start-of-year AV ${n(AV0, 0)}, premium ${n(P, 0)}, expense charge ${n(EC, 0)}. COI rate \(q^* = ${q}\) discounted at ${n(100 * iq, 0)}%, on the sum at risk; credited interest ${n(100 * ic, 1)}%. Calculate the year-end AV.`,
          steps: L`\[ AV_1 = (AV_0 + P - EC - COI)(1+i_c),\quad COI = \frac{q^*}{1+i_q}(FA - AV_1) \]
\[ AV_1 = \frac{\big(${n(AV0 + P - EC, 0)} - ${n(k, 6)}(${n(FA, 0)})\big)(${1 + ic})}{1 - ${n(k, 6)}(${1 + ic})} = ${n(ans, 2)},\qquad COI = ${n(coi, 2)} \]` };
      } },
    { id: 'ul-b', topic: 6, title: 'Type B account value',
      gen(rnd) {
        const ADB = pick(rnd, [50000, 100000, 150000]), AV0 = R(rnd, 0, 40000, 0), P = R(rnd, 1000, 8000, 0), EC = R(rnd, 50, 300, 0), q = R(rnd, 0.001, 0.01, 4), iq = pick(rnd, [0.04, 0.05]), ic = pick(rnd, [0.03, 0.04, 0.05]);
        const coi = q / (1 + iq) * ADB, ans = (AV0 + P - EC - coi) * (1 + ic);
        return { dp: 2, answer: ans,
          prompt: L`Type B UL with additional death benefit ${n(ADB, 0)}. Start-of-year AV ${n(AV0, 0)}, premium ${n(P, 0)}, expense charge ${n(EC, 0)}, COI rate \(q^*=${q}\) discounted at ${n(100 * iq, 0)}%, credited interest ${n(100 * ic, 0)}%. Calculate the year-end AV.`,
          steps: L`\[ COI = \frac{${q}}{${1 + iq}}(${n(ADB, 0)}) = ${n(coi, 2)},\qquad AV_1 = (${n(AV0, 0)} + ${n(P, 0)} - ${n(EC, 0)} - ${n(coi, 2)})(${1 + ic}) = ${n(ans, 2)} \]` };
      } },
    { id: 'bs-put', topic: 7, title: 'Black–Scholes put on a charged fund',
      gen(rnd) {
        const F = R(rnd, 80, 120, 0), K = 100, m = pick(rnd, [0.01, 0.015, 0.02, 0.025]), T = pick(rnd, [5, 10]), r = pick(rnd, [0.03, 0.04, 0.05]), s = pick(rnd, [0.15, 0.2, 0.25]);
        const Fa = F * Math.pow(1 - m, T), b = AM.bsPut(Fa, K, r, s, T);
        return { dp: 3, answer: b.price,
          prompt: L`A fund is worth ${F} today. A charge of ${n(100 * m, 1)}% of the fund is deducted at the end of each year. A guarantee pays \(\max(${K} - F_{${T}}, 0)\) at time ${T}. With \(r = ${n(100 * r, 0)}\%\) (continuous) and \(\sigma = ${n(100 * s, 0)}\%\), calculate the Black–Scholes value (ignore mortality).`,
          steps: L`\[ F_0(1-m)^{T} = ${F}(${1 - m})^{${T}} = ${n(Fa, 4)} \]
\[ d_1 = \frac{\ln(${n(Fa, 4)}/${K}) + (${r} + ${n(s * s / 2, 4)})(${T})}{${s}\sqrt{${T}}} = ${n(b.d1, 5)},\quad d_2 = ${n(b.d2, 5)} \]
\[ P = ${K}e^{-${n(r * T, 2)}}\Phi(${n(-b.d2, 5)}) - ${n(Fa, 4)}\,\Phi(${n(-b.d1, 5)}) = ${K}e^{-${n(r * T, 2)}}(${n(b.Nmd2, 5)}) - ${n(Fa, 4)}(${n(b.Nmd1, 5)}) = ${n(b.price, 3)} \]` };
      } },
    { id: 'gmdb-year', topic: 7, title: 'GMDB: one year of death',
      gen(rnd) {
        const x = Math.round(R(rnd, 60, 75, 0)), k = pick(rnd, [1, 2, 3]), F0 = 100, m = pick(rnd, [0.01, 0.02]), r = pick(rnd, [0.03, 0.04]), s = pick(rnd, [0.15, 0.2]);
        const dq = AM.tpx(x, k - 1) - AM.tpx(x, k), b = AM.bsPut(F0 * Math.pow(1 - m, k), 100, r, s, k), ans = dq * b.price;
        return { dp: 4, answer: ans,
          prompt: L`A VA issued at age ${x} with \(F_0 = G = 100\) pays \(\max(F_k, 100)\) at the end of the year of death; a charge of ${n(100 * m, 0)}% is deducted from the fund at each year end. \(r=${n(100 * r, 0)}\%\), \(\sigma = ${n(100 * s, 0)}\%\), SULT mortality. Calculate the part of the GMDB value for death in year ${k}. You are given \({}_{${k - 1}|}q_{${x}} = ${n(dq, 6)}\).`,
          steps: L`<p>Put on \(100(${1 - m})^{${k}} = ${n(F0 * Math.pow(1 - m, k), 4)}\) with strike 100 and term ${k}: \(d_1 = ${n(b.d1, 5)}\), \(d_2 = ${n(b.d2, 5)}\), value \(${n(b.price, 4)}\).</p>
\[ {}_{${k - 1}|}q_{${x}}\times P_{${k}} = ${n(dq, 6)}\times${n(b.price, 4)} = ${n(ans, 4)} \]` };
      } },
  ];

  function check(user, answer, dp) {
    if (!Number.isFinite(user)) return false;
    const tol = Math.max(0.5 * Math.pow(10, -dp) + 1e-12, Math.abs(answer) * 0.0005);
    return Math.abs(user - answer) <= tol;
  }

  const root = typeof window !== 'undefined' ? window : global;
  root.DRILLS = DRILLS; root.checkDrill = check;
  if (typeof module !== 'undefined' && module.exports) module.exports = { DRILLS, check };
})();

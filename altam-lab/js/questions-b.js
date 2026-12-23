/* Written-answer practice bank, part B (topics 5-7). Original questions in the style of ALTAM.
   Same structure as questions-a.js: base inputs, vary() for fresh ones, ok() for the statements the wording makes. */
(function () {
  const L = String.raw;
  const root = typeof window !== 'undefined' ? window : global;
  const AM = root.AM, { nat, M, PC, PM, sub, clear, same, npvAgrees, inputs, tab } = root.QKIT;
  const n = (x, d) => AM.fmt(x, d);
  const pct = (x, d) => AM.fmt(100 * x, d) + '\\%';   // inside math
  const pc = (x, d) => AM.fmt(100 * x, d) + '%';       // plain text

  const QS = [

  /* ================================================================ Q7 */
  {
    id: 'q-db-fas', topic: 5, title: 'Final average salary plan: replacement ratio, PUC and TUC', points: 10, excel: false,
    // Y: valuation on 1 January of year Y; S: salary in the year before
    base: { S: 90000, g: 0.03, acc: 0.016, i: 0.05, x: 50, svc: 20, Y: 2027 },
    vary: R => ({ S: R.step(60000, 130000, 5000), g: R.pick([0.02, 0.025, 0.03, 0.035, 0.04]), acc: R.pick([0.0125, 0.015, 0.016, 0.0175, 0.018, 0.02]), i: R.pick([0.04, 0.05, 0.06]), x: R.pick([45, 48, 50, 52, 55]), svc: R.pick([12, 15, 18, 20, 22, 25]), Y: 2027 }),
    ok: v => clear(100 * v.RR, 0) && v.NCT / v.S27 > v.NC / v.S27 + 0.002 && v.p.x - v.p.svc >= 22 && v.RR < 0.85,
    calc(p) {
      const P = inputs(this, p), { S, acc, i, x, svc, Y } = P, g = 1 + P.g, N = 65 - x, a12 = tab.r(AM.aDue(65, i) - 11 / 24, 4), sal = k => S * Math.pow(g, k);
      const FAS = (sal(N - 2) + sal(N - 1) + sal(N)) / 3, S41 = sal(N), ben = acc * (svc + N) * FAS;
      const v15 = Math.pow(1 + i, -N), p15 = AM.tpx(x, N), fct = v15 * p15 * a12;
      const AL = acc * svc * FAS * fct, NC = acc * FAS * fct, S27 = sal(1);
      const FASnow = (sal(-2) + sal(-1) + sal(0)) / 3, FAS28 = FASnow * g;
      const B0 = acc * svc * FASnow, B1 = acc * (svc + 1) * FAS28;
      return { p: P, N, Y, a12, FAS, S41, ben, RR: ben / S41, v15, p15, fct, AL, NC, S27, FASnow, FAS28, B0, B1, ALT: B0 * fct, NCT: (B1 - B0) * fct, past: acc * svc * (FAS28 - FASnow) / (B1 - B0) };
    },
    stem: v => { const P = v.p; return L`<p>A defined benefit pension plan pays a pension of ${PC(P.acc)} of final average salary (FAS) for each year of service, payable monthly in advance for life from age 65. FAS is the average salary over the three calendar years before retirement. There are no benefits on death or withdrawal before 65.</p>
<p>A member is aged exactly ${P.x} at the valuation date, 1 January ${P.Y}, with exactly ${P.svc} years of service. The member's salary in ${P.Y - 1} was ${nat(P.S)}. Salaries increase by ${PC(P.g)} on 1 January each year.</p>
<p>Valuation basis: interest ${PC(P.i)} a year; Standard Ultimate Life Table mortality before and after retirement; no other exits; \(\ddot a^{(12)}_{65} = ${n(v.a12, 4)}\).</p>`; },
    parts: [
      { id: 'a', pts: 2, q: v => L`The replacement ratio is the first year's pension divided by the salary in the year before retirement. Show that the projected replacement ratio for this member is ${pc(v.RR, 0)} to the nearest 1%. You should calculate the value to the nearest 0.01%.`,
        sol: v => { const P = v.p, N = v.N, u = nat(1 + P.g), y = k => P.Y - 1 + k; return L`<p>Salary in calendar year \(${P.Y - 1}+k\) is \(${M(P.S)}(${u})^k\). The member retires on 1 January ${P.Y + N}, so FAS uses ${y(N - 2)}, ${y(N - 1)}, ${y(N)} (\(k=${N - 2},${N - 1},${N}\)), and total service is ${P.svc + N} years.</p>
\[ \text{FAS} = \frac{${M(P.S)}\big(${u}^{${N - 2}}+${u}^{${N - 1}}+${u}^{${N}}\big)}{3} = ${n(v.FAS, 2)} \]
\[ \text{Pension} = ${nat(P.acc)}\times${P.svc + N}\times${n(v.FAS, 2)} = ${n(v.ben, 2)},\qquad S_{${y(N)}} = ${M(P.S)}(${u})^{${N}} = ${n(v.S41, 2)} \]
\[ R = \frac{${n(v.ben, 2)}}{${n(v.S41, 2)}} = ${pct(v.RR, 2)} \approx ${pct(v.RR, 0)} \]`; },
        rubric: v => [[1, L`FAS from the right three years (${v.N - 2}, ${v.N - 1}, ${v.N} increases): ${n(v.FAS, 2)}`], [1, L`${v.p.svc + v.N} years of total service, final salary ${n(v.S41, 2)}, ratio ${pc(v.RR, 2)}`]],
        lose: L`Counting salary increases is where points go: write out which calendar years FAS uses. The 2025 examiners saw many answers off by one increase.` },
      { id: 'b', pts: 2, q: v => L`Calculate the actuarial liability at 1 January ${v.Y} using the projected unit credit (PUC) method.`,
        sol: v => L`<p>PUC: accrued service (${v.p.svc} years) with projected FAS.</p>
\[ v^{${v.N}}\,{}_{${v.N}}p_{${v.p.x}}\,\ddot a^{(12)}_{65} = (${nat(1 + v.p.i)})^{-${v.N}}(${n(v.p15, 5)})(${n(v.a12, 4)}) = ${n(v.fct, 5)} \]
\[ AL^{PUC} = ${nat(v.p.acc)}\times${v.p.svc}\times${n(v.FAS, 2)}\times${n(v.fct, 5)} = ${n(v.AL, 2)} \]`,
        rubric: v => [[1, L`Past service only, with projected FAS`], [1, L`Deferred annuity factor ${n(v.fct, 5)}; \(AL = ${n(v.AL, 0)}\)`]], lose: '' },
      { id: 'c', pts: 2, q: v => L`Calculate the normal contribution for ${v.Y} under PUC, as an amount and as a percentage of the member's ${v.Y} salary.`,
        sol: v => L`\[ NC^{PUC} = ${nat(v.p.acc)}\times${n(v.FAS, 2)}\times${n(v.fct, 5)} = ${n(v.NC, 2)} \]
\[ S_{${v.Y}} = ${M(v.p.S)}(${nat(1 + v.p.g)}) = ${n(v.S27, 0)},\qquad \frac{${n(v.NC, 2)}}{${n(v.S27, 0)}} = ${pct(v.NC / v.S27, 2)} \]`,
        rubric: v => [[1, L`One year of accrual at projected FAS: ${n(v.NC, 2)}`], [1, L`Rate on the ${v.Y} salary: ${pc(v.NC / v.S27, 2)}`]],
        lose: v => L`Dividing by the ${v.Y - 1} salary. The contribution is for ${v.Y}, so the rate is on ${v.Y}'s salary. Leaving the answer as an amount when a rate is asked for lost points in 2026.` },
      { id: 'd', pts: 2, q: v => L`Calculate the actuarial liability and the normal contribution rate for ${v.Y} using the traditional unit credit (TUC) method.`,
        sol: v => { const P = v.p, u = nat(1 + P.g), a = nat(P.acc), Y = P.Y; return L`<p>TUC uses FAS at the valuation date, with no future increases.</p>
\[ \text{FAS}_{${Y}} = \frac{${M(P.S)}\big(${u}^{-2}+${u}^{-1}+1\big)}{3} = ${n(v.FASnow, 2)},\qquad AL^{TUC} = ${a}\times${P.svc}\times${n(v.FASnow, 2)}\times${n(v.fct, 5)} = ${n(v.ALT, 2)} \]
<p>NC is the value of the increase in the accrued benefit over ${Y} (one more year of service, and FAS one year further on):</p>
\[ B_{${Y + 1}} = ${a}\times${P.svc + 1}\times${n(v.FAS28, 2)} = ${n(v.B1, 2)},\qquad B_{${Y}} = ${a}\times${P.svc}\times${n(v.FASnow, 2)} = ${n(v.B0, 2)} \]
\[ NC^{TUC} = (${n(v.B1, 2)} - ${n(v.B0, 2)})(${n(v.fct, 5)}) = ${n(v.NCT, 2)} = ${pct(v.NCT / v.S27, 2)}\ \text{of}\ ${n(v.S27, 0)} \]`; },
        rubric: v => [[1, L`AL with current FAS: ${n(v.ALT, 0)}`], [1, L`NC from the increase in accrued benefit, including the salary rise on past service: ${pc(v.NCT / v.S27, 2)}`]],
        lose: v => L`Taking only the new year of service (\(${nat(v.p.acc)}\times\) FAS) as the TUC NC: that misses the past-service salary increase, which is ${pc(v.past, 0)} of the cost here.` },
      { id: 'e', pts: 2, q: v => L`Explain why the TUC contribution rate is higher than the PUC rate for this member, and how the comparison would differ for a member aged 30.`,
        sol: v => L`<p>Under TUC the NC pays for one more year of service <em>and</em> for this year's salary increase applied to all ${v.p.svc} years of past service, because the AL only reflects current salary. Under PUC the AL already includes projected salary increases on past service, so the NC is just one year's accrual at projected FAS.</p>
<p>A member aged 30 has little past service, so the past-service salary increase is small, and the deferral to 65 is longer. The TUC rate would be below the PUC rate. TUC rates rise steeply with age; PUC rates are more level over a career.</p>`,
        rubric: v => [[1, L`TUC NC includes the salary increase on past service; PUC pre-funds it in the AL`], [1, L`Young member: TUC below PUC; TUC rate rises steeply with age`]], lose: '' },
    ],
  },

  /* ================================================================ Q8 */
  {
    id: 'q-dc-care', topic: 5, title: 'DC contribution rate versus a CARE design', points: 10, excel: true,
    // g4: the salary growth used in part (d)
    base: { x: 35, S: 70000, g: 0.03, R: 0.5, j: 0.06, acc: 0.015, rv: 0.02, i: 0.05, g4: 0.04 },
    vary: R => { const g = R.pick([0.025, 0.03, 0.035]); return { x: R.pick([30, 35, 40, 45]), S: R.step(40000, 100000, 5000), g, R: R.pick([0.4, 0.45, 0.5, 0.55, 0.6]), j: R.pick([0.055, 0.06, 0.065, 0.07]), acc: R.pick([0.0125, 0.015, 0.0175, 0.02]), rv: R.pick([0.01, 0.015, 0.02, 0.025]), i: R.pick([0.04, 0.05, 0.06]), g4: Number((g + 0.01).toFixed(3)) }; },
    ok: v => v.p.g > v.p.rv + 0.004 && v.p.j > v.p.g4 + 0.004 && v.RR < v.p.R - 0.02 && v.c < 0.35,
    calc(p) {
      const P = inputs(this, p), N = 65 - P.x, a12 = tab.r(AM.aDue(65, P.i) - 11 / 24, 4), S0 = P.S;
      let acc = 0, care = 0, acc4 = 0;
      for (let k = 0; k < N; k++) {
        const Sk = S0 * Math.pow(1 + P.g, k + 1);
        acc += Sk * Math.pow(1 + P.j, N - k); care += Sk * Math.pow(1 + P.rv, N - 1 - k);
        acc4 += S0 * Math.pow(1 + P.g4, k + 1) * Math.pow(1 + P.j, N - k);
      }
      const S64 = S0 * Math.pow(1 + P.g, N), target = P.R * S64, fund = target * a12, S64b = S0 * Math.pow(1 + P.g4, N);
      return { p: P, N, a12, acc, care, S64, target, fund, c: fund / acc, ben: P.acc * care, RR: P.acc * care / S64, c4: P.R * S64b * a12 / acc4, ratio: (1 + P.g) / (1 + P.j) };
    },
    stem: v => { const P = v.p; return L`<p>A member aged exactly ${P.x} earned ${nat(P.S)} in the year just ended. Salaries increase by ${PC(P.g)} at the start of each year. The employer wants a replacement ratio of ${PC(P.R)} of the salary in the year before retirement at 65. Two designs are being compared.</p>
<p><b>Design 1 (DC).</b> Contributions of \(c\) times the year's salary are paid at the start of each year from age ${P.x} to 64 (${v.N} contributions) and earn ${PC(P.j)} a year. At 65 the fund buys a pension payable monthly in advance for life, priced using \(\ddot a^{(12)}_{65} = ${n(v.a12, 4)}\).</p>
<p><b>Design 2 (CARE).</b> A pension from 65 of ${PC(P.acc)} of each year's salary, with each year's amount revalued by ${PC(P.rv)} a year from the end of the year in which it is earned until age 65.</p>`; },
    parts: [
      { id: 'a', pts: 3, q: v => L`Calculate the contribution rate \(c\) needed for Design 1 to meet the target.`,
        sol: v => { const P = v.p, N = v.N, S = M(P.S), u = nat(1 + P.g), w = nat(1 + P.j); return L`<p>Salary in the year from age \(${P.x}+k\) is \(${S}(${u})^{k+1}\), \(k=0,\dots,${N - 1}\). Final salary (age 64 to 65) is \(${S}(${u})^{${N}} = ${n(v.S64, 2)}\).</p>
\[ \text{Fund needed} = ${nat(P.R)}(${n(v.S64, 2)})(${n(v.a12, 4)}) = ${n(v.fund, 2)} \]
\[ \text{Accumulation of contributions per unit } c = \sum_{k=0}^{${N - 1}}${S}(${u})^{k+1}(${w})^{${N}-k} = ${S}(${u})(${w})^{${N}}\,\frac{1-(${u}/${w})^{${N}}}{1-${u}/${w}} = ${n(v.acc, 2)} \]
\[ c = \frac{${n(v.fund, 2)}}{${n(v.acc, 2)}} = ${pct(v.c, 3)} \]`; },
        rubric: v => [[1, L`Target fund from final salary (${v.N} increases) and the annuity factor`], [1, L`Each contribution accumulated from its payment date to 65`], [1, L`\(c = ${pct(v.c, 3)}\)`]],
        lose: v => L`Mixing up start-of-year and end-of-year contributions changes the accumulation by a factor of ${nat(1 + v.p.j)}. State the timing you use.` },
      { id: 'b', pts: 3, q: v => L`Calculate the projected pension and replacement ratio under Design 2.`,
        sol: v => { const P = v.p, N = v.N; return L`<p>The salary earned in the year from age \(${P.x}+k\) is revalued from the end of that year (age \(${P.x + 1}+k\)) to 65: \(${N - 1}-k\) years.</p>
\[ \text{Pension} = ${nat(P.acc)}\sum_{k=0}^{${N - 1}}${M(P.S)}(${nat(1 + P.g)})^{k+1}(${nat(1 + P.rv)})^{${N - 1}-k} = ${n(v.ben, 2)} \]
\[ R = \frac{${n(v.ben, 2)}}{${n(v.S64, 2)}} = ${pct(v.RR, 2)} \]`; },
        rubric: v => [[1, L`${PC(v.p.acc)} of each year's salary`], [1, L`Revaluation \((${nat(1 + v.p.rv)})^{${v.N - 1}-k}\)`], [1, L`Pension ${n(v.ben, 0)}, ratio ${pc(v.RR, 2)}`]], lose: '' },
      { id: 'c', pts: 2, q: v => L`Compare the two designs from the member's point of view, considering who bears investment risk and the effect of salary growth.`,
        sol: v => L`<p><b>DC:</b> the member bears the investment risk (${PC(v.p.j)} may not be earned) and the annuity-price risk at 65 (low interest rates or longer life expectancy make the pension smaller). The pension is not linked to final salary at all.</p>
<p><b>CARE:</b> the employer bears investment and annuity-price risk, because the pension formula is fixed. The member bears the risk that salaries grow faster than the ${PC(v.p.rv)} revaluation: each year's accrual loses value relative to final salary, which is why the projected ratio (${pc(v.RR, 1)}) is below the ${PC(v.p.R)} target.</p>`,
        rubric: v => [[1, L`DC: member bears investment and annuity-price risk, with reasons`], [1, L`CARE: employer bears those; member loses when salary growth exceeds revaluation`]],
        lose: L`A list of "pros and cons" without saying who bears which risk and why. "Compare" means both sides, each with a reason.` },
      { id: 'd', pts: 2, q: v => L`Calculate \(c\) for Design 1 if salaries are assumed to grow at ${PC(v.p.g4)} a year instead of ${PC(v.p.g)}, and explain the direction of the change.`,
        sol: v => L`<p>Repeating (a) with ${PC(v.p.g4)}: \(c = ${pct(v.c4, 3)}\).</p>
<p>The target is a fixed fraction of final salary. Faster salary growth makes early contributions small relative to final salary, and the gap between the investment return and salary growth (${PC(v.p.j)} versus ${PC(v.p.g4)}) is smaller, so each unit of contribution buys less of the target. A higher \(c\) is needed.</p>`,
        rubric: v => [[1, L`\(c = ${pct(v.c4, 3)}\)`], [1, L`Reason: return minus salary growth gap narrows; early contributions small relative to final salary`]], lose: '' },
    ],
  },

  /* ================================================================ Q9 */
  {
    id: 'q-ul-a', topic: 6, title: 'Type A universal life: circular COI, corridor and no-lapse guarantee', points: 10, excel: true,
    // cm, cd: COI mortality multiple and discount rate; cf: corridor factor; AV30, low: account values given in (c) and (d)
    base: { x: 45, FA: 250000, P: 4000, e0: 100, e1: 0.03, cm: 1.2, cd: 0.04, ic: 0.045, cf: 1.25, AV30: 205000, low: 30000, i: 0.05 },
    vary: R => {
      const FA = R.pick([150000, 200000, 250000, 300000, 400000, 500000]), cf = R.pick([1.2, 1.25, 1.3]);
      return { x: R.pick([40, 42, 45, 48]), FA, P: 100 * Math.round(FA * R.step(0.012, 0.02, 0.001) / 100), e0: R.pick([60, 80, 100, 120, 150]), e1: R.pick([0.02, 0.03, 0.04, 0.05]), cm: R.pick([1.1, 1.2, 1.25, 1.3]), cd: R.pick([0.03, 0.035, 0.04, 0.05]), ic: R.pick([0.035, 0.04, 0.045, 0.05]), cf, AV30: 1000 * Math.round(FA / cf * R.step(0.98, 1.08, 0.01) / 1000), low: 5000 * Math.round(FA * R.step(0.06, 0.16, 0.02) / 5000), i: R.pick([0.04, 0.05]) };
    },
    ok: v => clear(v.AV1, 0) && v.AV1 > 0.5 * v.P && v.AV1 * v.p.cf < 0.1 * v.FA && v.AVa * v.p.cf > 1.01 * v.FA && v.AVc * v.p.cf > 1.005 * v.FA && v.nlg5 < -1000 && v.nlg30 > 2000 && v.p.low > 0,
    calc(p) {
      const Q = inputs(this, p), { x, FA, P, ic, cf, i } = Q, EC = Q.e0 + Q.e1 * P;
      const k = a => Q.cm * tab.q(a) / (1 + Q.cd);
      const q45 = tab.q(x), qs45 = Q.cm * q45, k1 = k(x);
      const AV1 = (P - EC - k1 * FA) * (1 + ic) / (1 - k1 * (1 + ic)), coi1 = k1 * (FA - AV1);
      const q75 = tab.q(x + 30), qs75 = Q.cm * q75, k75 = k(x + 30);
      const AVa = (Q.AV30 + P - EC - k75 * FA) * (1 + ic) / (1 - k75 * (1 + ic));
      const AVc = (Q.AV30 + P - EC) * (1 + ic) / (1 + (cf - 1) * k75 * (1 + ic)), coic = (cf - 1) * k75 * AVc;
      let AV = 0; for (let t = 1; t <= 5; t++) { const kk = k(x - 1 + t); AV = (AV + P - EC - kk * FA) * (1 + ic) / (1 - kk * (1 + ic)); }
      AV = tab.r(AV, 2);
      const A135 = tab.A1(x + 5, 35, i), a25 = tab.a(x + 5, i, 25), A110 = tab.A1(x + 30, 10, i);
      return { p: Q, FA, P, EC, q45, qs45, k1, AV1, coi1, q75, qs75, k75, AVa, AVc, coic, DBc: cf * AVc, AV5: AV, A135, a25, A110,
        nlg5: FA * A135 - P * a25 - AV, nlg30: FA * A110 - Q.low };
    },
    stem: v => { const P = v.p; return L`<p>A Type A universal life policy is issued to a life aged ${P.x} with face amount ${nat(P.FA)}. Premiums of ${nat(P.P)} are paid at the start of each year.</p>
<ul><li>Expense charge: ${nat(P.e0)} plus ${PC(P.e1)} of the premium, at the start of each year.</li>
<li>Cost of insurance: ${PC(P.cm)} of Standard Ultimate Life Table mortality, discounted at ${PC(P.cd)}. Death benefits are paid at the end of the year of death.</li>
<li>Credited interest: ${PC(P.ic)} a year.</li>
<li>Death benefit: the greater of the face amount and ${PC(P.cf)} of the end-of-year account value.</li></ul>`; },
    parts: [
      { id: 'a', pts: 3, q: v => L`Show that the account value at the end of year 1 is ${n(v.AV1, 0)} to the nearest 1. You should calculate the value to the nearest 0.01. Also calculate the year-1 cost of insurance.`,
        sol: v => { const P = v.p, x = P.x, d = nat(1 + P.cd), c = nat(1 + P.ic), FA = M(P.FA); return L`<p>Expense charge \(=${nat(P.e0)}+${nat(P.e1)}(${M(P.P)})=${M(v.EC)}\). \(q^*_{${x}} = ${nat(P.cm)}(${n(v.q45, 6)}) = ${n(v.qs45, 6)}\).</p>
<p>Type A: the sum at risk is \(FA - AV_1\), so the COI depends on the end-of-year AV:</p>
\[ COI_1 = \frac{q^*_{${x}}}{${d}}\big(${FA} - AV_1\big),\qquad AV_1 = (0 + ${M(P.P)} - ${M(v.EC)} - COI_1)(${c}) \]
<p>Substituting the first into the second and solving:</p>
\[ AV_1 = \frac{\big(${M(P.P - v.EC)} - \frac{q^*_{${x}}}{${d}}(${FA})\big)(${c})}{1 - ${c}\,\frac{q^*_{${x}}}{${d}}} = ${n(v.AV1, 2)},\qquad COI_1 = ${n(v.coi1, 2)} \]
<p>Corridor check: \(${nat(P.cf)}(${n(v.AV1, 2)})\) is far below ${nat(P.FA)}, so the death benefit is the face amount.</p>`; },
        rubric: v => [[1, L`COI on \(FA-AV_1\) with ${PC(v.p.cm)} mortality and ${PC(v.p.cd)} discounting`], [1, L`Simultaneous equations set up and solved`], [1, L`\(AV_1=${n(v.AV1, 2)}\), \(COI_1=${n(v.coi1, 2)}\), corridor checked`]],
        lose: v => L`Charging COI on the full ${nat(v.p.FA)}, or on \(FA - AV_0\). The 2026 examiners asked for the AV built from first principles: show the recursion, don't just quote a number.` },
      { id: 'b', pts: 1, q: v => L`Explain why the cost of insurance for a Type A policy depends on the account value, while for a Type B policy it does not.`,
        sol: v => L`<p>A Type A policy pays the face amount, of which the AV is part, so the insurer's own money at risk is \(FA-AV\): as the AV grows the COI falls. A Type B policy pays \(AV+\)ADB, so the amount at risk is always the ADB, whatever the AV.</p>`,
        rubric: v => [[1, L`Sum at risk \(FA-AV\) versus constant ADB, with the reason`]], lose: '' },
      { id: 'c', pts: 3, q: v => L`At the end of year 30 (age ${v.p.x + 30}) the account value is ${nat(v.p.AV30)} and the premium of ${nat(v.p.P)} is paid at the start of year 31. Show that the corridor applies in year 31, and calculate \(AV_{31}\) and the death benefit for year 31.`,
        sol: v => { const P = v.p, a = P.x + 30, d = nat(1 + P.cd), c = nat(1 + P.ic), f = nat(P.cf), f1 = nat(P.cf - 1), F = M(P.AV30 + P.P - v.EC); return L`<p>\(q^*_{${a}} = ${nat(P.cm)}(${n(v.q75, 6)}) = ${n(v.qs75, 6)}\). First assume the death benefit is the face amount:</p>
\[ AV_{31} = \frac{\big(${M(P.AV30)} + ${M(P.P - v.EC)} - \frac{q^*_{${a}}}{${d}}(${M(P.FA)})\big)(${c})}{1 - ${c}\frac{q^*_{${a}}}{${d}}} = ${n(v.AVa, 2)} \]
<p>Then \(${f}\,AV_{31} = ${n(v.AVa * P.cf, 2)} > ${M(P.FA)}\), so the corridor applies: the death benefit is \(${f}\,AV_{31}\) and the sum at risk is \(${f1}\,AV_{31}\).</p>
\[ AV_{31} = \Big(${F} - \frac{q^*_{${a}}}{${d}}(${f1}\,AV_{31})\Big)(${c})\ \Rightarrow\ AV_{31} = \frac{${F}(${c})}{1 + ${f1}(${c})\frac{q^*_{${a}}}{${d}}} = ${n(v.AVc, 2)} \]
\[ DB_{31} = ${f}(${n(v.AVc, 2)}) = ${n(v.DBc, 2)},\qquad COI_{31} = ${n(v.coic, 2)} \]`; },
        rubric: v => [[1, L`Tests the face amount first and shows \(${nat(v.p.cf)}\,AV > FA\)`], [1, L`COI on \(${nat(v.p.cf - 1)}\,AV_{31}\), solved simultaneously`], [1, L`\(AV_{31} = ${n(v.AVc, 2)}\), \(DB = ${n(v.DBc, 2)}\)`]],
        lose: L`Applying the corridor factor to the start-of-year AV, or not showing the test that triggers the corridor.` },
      { id: 'd', pts: 3, q: v => { const P = v.p; return L`The policy also has a no-lapse guarantee (NLG): if the premium of ${nat(P.P)} is paid at the start of each of the first 30 years, the policy stays in force with death benefit ${nat(P.FA)} until age ${P.x + 40} even if the AV falls to zero. The insurer holds a reserve for the NLG equal to the EPV of the guaranteed death benefits, less the EPV of the future premiums needed to keep the guarantee, less the AV, with a minimum of zero. Use SULT mortality and ${PC(P.i)} interest.<br>
(i) At time 5 the AV is ${n(v.AV5, 2)}. Show that the NLG reserve is zero, given \(A^{\,1}_{${P.x + 5}:\overline{35|}} = ${n(v.A135, 5)}\) and \(\ddot a_{${P.x + 5}:\overline{25|}} = ${n(v.a25, 4)}\).<br>
(ii) In a low-interest scenario the AV at time 30 is only ${nat(P.low)}. Calculate the NLG reserve at time 30, given \(A^{\,1}_{${P.x + 30}:\overline{10|}} = ${n(v.A110, 5)}\).<br>
(iii) Explain why NLG reserves tend to be zero early in the policy and grow later.`; },
        sol: v => { const FA = M(v.p.FA), P = M(v.p.P), low = M(v.p.low); return L`<p>(i) \(${FA}(${n(v.A135, 5)}) - ${P}(${n(v.a25, 4)}) - ${n(v.AV5, 2)} = ${n(v.FA * v.A135, 2)} - ${n(v.P * v.a25, 2)} - ${n(v.AV5, 2)} = ${n(v.nlg5, 2)} < 0\), so the reserve is \(\max(\cdot,0) = 0\).</p>
<p>(ii) All 30 premiums have been paid, so no future premiums are needed:</p>
\[ \max\big(${FA}(${n(v.A110, 5)}) - ${low},\ 0\big) = ${n(v.FA * v.A110, 2)} - ${low} = ${n(v.nlg30, 2)} \]
<p>(iii) Early on, the future premiums plus the AV are worth far more than the guaranteed death benefit, so the guarantee is not expected to cost anything. Later, premiums have stopped, mortality is higher and the AV may have been run down by charges or poor returns, so the guarantee may have to pay benefits the AV can't fund.</p>`; },
        rubric: v => [[1, L`(i) All three terms, result negative so reserve 0`], [1, L`(ii) ${n(v.nlg30, 2)}, deducting the AV`], [1, L`(iii) Future premiums and AV cover the guarantee early; not later`]],
        lose: L`Forgetting to deduct the AV. In 2025 only about 15% of candidates got the NLG reserve right; this was the main reason.` },
    ],
  },

  /* ================================================================ Q10 */
  {
    id: 'q-ul-b-profit', topic: 6, title: 'Type B universal life profit test and sources of profit', points: 10, excel: true,
    // EC: expense charge; E1, E2: actual expenses; sc: surrender charge; w: surrender rate; ic3: credited rate in (e)
    base: { x: 50, ADB: 100000, P: 5000, EC: 250, cm: 1.1, cd: 0.05, ic: 0.04, i: 0.06, E1: 900, E2: 150, sc: 1500, w: 0.10, r: 0.10, ic3: 0.03 },
    vary: R => { const ic = R.pick([0.03, 0.035, 0.04, 0.045]), cd = R.pick([0.03, 0.04, 0.05]); return { x: R.pick([40, 45, 48, 50, 52, 55]), ADB: R.pick([50000, 100000, 150000, 200000, 250000]), P: R.step(3000, 10000, 500), EC: R.pick([200, 240, 250, 300, 350, 400]), cm: R.pick([1.1, 1.15, 1.2, 1.25]), cd, ic, i: Number((ic + R.pick([0.015, 0.02, 0.025])).toFixed(4)), E1: R.step(700, 1600, 50), E2: R.pick([100, 120, 150, 180, 200]), sc: R.step(1000, 2500, 250), w: R.pick([0.05, 0.08, 0.10, 0.12]), r: R.pick([0.08, 0.10, 0.12]), ic3: Number((ic - 0.01).toFixed(4)) }; },
    ok: v => v.p.EC >= v.p.E2 + 40 && v.p.i >= v.p.cd && v.AV1 > v.p.sc + 500 && v.Pr1 < -50 && v.Pr2 > 50 && v.npv < -20 && v.p.E1 > 2.5 * v.p.EC && same(tab.r(v.spread, 2) + tab.r(v.expm, 2) + tab.r(v.mort, 2), v.Pr2, 2) && npvAgrees(v.sig, v.p.r, 2),
    calc(p) {
      const P = inputs(this, p), { x, ADB, EC, ic, i, w } = P;
      const q50 = tab.q(x), q51 = tab.q(x + 1);
      const coi1 = P.cm * q50 / (1 + P.cd) * ADB, coi2 = P.cm * q51 / (1 + P.cd) * ADB;
      const AV1 = (P.P - EC - coi1) * (1 + ic), AV2 = (AV1 + P.P - EC - coi2) * (1 + ic);
      const Pr1 = (P.P - P.E1) * (1 + i) - q50 * (AV1 + ADB) - (1 - q50) * (w * (AV1 - P.sc) + (1 - w) * AV1);
      const Pr2 = (AV1 + P.P - P.E2) * (1 + i) - q51 * (AV2 + ADB) - (1 - q51) * AV2;
      const p1 = (1 - q50) * (1 - w), sig = [0, Pr1, p1 * Pr2];
      const base = AV1 + P.P - EC - coi2;
      return { p: P, q50, q51, coi1, coi2, AV1, AV2, Pr1, Pr2, p1, sig, npv: AM.npv(sig, P.r),
        spread: base * (i - ic), expm: (EC - P.E2) * (1 + i), mort: coi2 * (1 + i) - q51 * ADB, base, dAV: base * (ic - P.ic3) };
    },
    stem: v => { const P = v.p; return L`<p>A Type B universal life policy is issued to a life aged ${P.x}. The death benefit is the account value plus ${nat(P.ADB)}, paid at the end of the year of death. Premiums of ${nat(P.P)} are paid at the start of each year.</p>
<ul><li>Expense charge: ${nat(P.EC)} at the start of each year.</li><li>Cost of insurance: ${PC(P.cm)} of SULT mortality, discounted at ${PC(P.cd)}.</li><li>Credited interest: ${PC(P.ic)} a year.</li><li>Surrender charge: ${nat(P.sc)} at the end of year 1; none after that.</li></ul>
<p>The insurer profit tests the first two years using: SULT mortality; interest earned ${PC(P.i)}; expenses of ${nat(P.E1)} at the start of year 1 and ${nat(P.E2)} at the start of year 2; ${PC(P.w)} of the policies in force at the end of year 1 surrender then (after deaths), and none surrender at the end of year 2; reserves equal to the account value; risk discount rate ${PC(P.r)}.</p>`; },
    parts: [
      { id: 'a', pts: 2, q: v => L`Calculate the account values at the end of years 1 and 2.`,
        sol: v => { const P = v.p, A = M(P.ADB), d = nat(1 + P.cd), c = nat(1 + P.ic), m = nat(P.cm); return L`<p>Type B: COI is on the ADB of ${nat(P.ADB)}, so there is no circularity.</p>
\[ COI_1 = \frac{${m}(${n(v.q50, 6)})}{${d}}(${A}) = ${n(v.coi1, 2)},\qquad AV_1 = (${M(P.P)} - ${nat(P.EC)} - ${n(v.coi1, 2)})(${c}) = ${n(v.AV1, 2)} \]
\[ COI_2 = \frac{${m}(${n(v.q51, 6)})}{${d}}(${A}) = ${n(v.coi2, 2)},\qquad AV_2 = (${n(v.AV1, 2)} + ${M(P.P)} - ${nat(P.EC)} - ${n(v.coi2, 2)})(${c}) = ${n(v.AV2, 2)} \]`; },
        rubric: v => [[1, L`COIs on the ADB with ${PC(v.p.cm)} mortality and ${PC(v.p.cd)} discounting`], [1, L`\(AV_1=${n(v.AV1, 2)}\), \(AV_2=${n(v.AV2, 2)}\)`]], lose: '' },
      { id: 'b', pts: 3, q: v => L`Calculate the profit vector for years 1 and 2.`,
        sol: v => { const P = v.p, x = P.x, A = M(P.ADB), j = nat(1 + P.i); return L`<p>Per policy in force at the start of each year, with \(q_{${x}}=${n(v.q50, 6)}\), \(q_{${x + 1}}=${n(v.q51, 6)}\) (100% SULT for the profit test):</p>
\[ Pr_1 = (${M(P.P)}-${M(P.E1)})(${j}) - q_{${x}}(AV_1+${A}) - (1-q_{${x}})\big[${nat(P.w)}(AV_1-${M(P.sc)}) + ${nat(1 - P.w)}\,AV_1\big] = ${n(v.Pr1, 2)} \]
\[ Pr_2 = (AV_1 + ${M(P.P)} - ${nat(P.E2)})(${j}) - q_{${x + 1}}(AV_2+${A}) - (1-q_{${x + 1}})AV_2 = ${n(v.Pr2, 2)} \]`; },
        rubric: v => [[1, L`Year 1: initial expense, death benefit \(AV_1+\)ADB, surrender value \(AV_1-${M(v.p.sc)}\), reserve \(AV_1\) for those staying`], [1, L`Year 2: opening reserve \(AV_1\) earns ${PC(v.p.i)}, closing reserve \(AV_2\)`], [1, L`\(Pr_1=${n(v.Pr1, 2)}\), \(Pr_2=${n(v.Pr2, 2)}\)`]],
        lose: L`Leaving out the opening reserve in year 2, or paying only the ADB on death (a Type B death benefit includes the AV).` },
      { id: 'c', pts: 2, q: v => L`Calculate the NPV at ${PC(v.p.r)} of the profit signature for the first two years.`,
        sol: v => { const x = v.p.x, u = nat(1 + v.p.r); return L`\[ {}_1p^{(\tau)}_{${x}} = (1-q_{${x}})(${nat(1 - v.p.w)}) = ${n(v.p1, 6)},\qquad \Pi = (0,\ ${n(v.sig[1], 2)},\ ${n(v.sig[2], 2)}) \]
\[ NPV = \frac{${n(v.sig[1], 2)}}{${u}} + \frac{${n(v.sig[2], 2)}}{${u}^2} = ${n(v.npv, 2)} \]
<p>Negative over two years: the ${nat(v.p.E1)} initial expense is far more than the year-1 charges recover. UL profits come from margins in later years, so a full test would run to the end of the projection.</p>`; },
        rubric: v => [[1, L`In-force factor includes the ${PC(v.p.w)} surrenders`], [1, L`NPV ${n(v.npv, 2)}`]], lose: '' },
      { id: 'd', pts: 2, q: v => L`Show that the year-2 profit is the sum of an interest spread, an expense margin and a mortality margin, and calculate each.`,
        sol: v => { const P = v.p, G = M(P.P), ec = nat(P.EC), e2 = nat(P.E2); return L`<p>Write \(AV_1 + ${G} - ${e2} = (AV_1 + ${G} - ${ec} - COI_2) + (${ec} - ${e2}) + COI_2\) and \(AV_2 = (AV_1 + ${G} - ${ec} - COI_2)(${nat(1 + P.ic)})\). Then</p>
\[ Pr_2 = \underbrace{${n(v.base, 2)}(${nat(P.i)}-${nat(P.ic)})}_{\text{interest spread}} + \underbrace{(${ec}-${e2})(${nat(1 + P.i)})}_{\text{expense}} + \underbrace{${n(v.coi2, 2)}(${nat(1 + P.i)}) - q_{${P.x + 1}}(${M(P.ADB)})}_{\text{mortality}} \]
\[ = ${n(v.spread, 2)} + ${n(v.expm, 2)} + ${n(v.mort, 2)} = ${n(v.spread + v.expm + v.mort, 2)} \]`; },
        rubric: v => [[1, L`Algebraic split shown`], [1, L`Spread ${n(v.spread, 2)}, expense ${n(v.expm, 2)}, mortality ${n(v.mort, 2)}`]], lose: '' },
      { id: 'e', pts: 1, q: v => L`The insurer credits ${PC(v.p.ic3)} instead of ${PC(v.p.ic)} in year 2. Calculate the change in the year-2 profit and explain it.`,
        sol: v => L`<p>\(AV_2\) falls by \(${n(v.base, 2)}(${nat(v.p.ic - v.p.ic3)}) = ${n(v.dAV, 2)}\). Every policy, whether it dies (benefit \(AV_2+\)ADB) or stays (reserve \(AV_2\)), needs \(AV_2\), so \(Pr_2\) rises by ${n(v.dAV, 2)}: the interest spread widens by ${PC(v.p.ic - v.p.ic3)}.</p>`,
        rubric: v => [[1, L`+${n(v.dAV, 2)}, because \(AV_2\) enters both the death benefit and the reserve`]], lose: '' },
    ],
  },

  /* ================================================================ Q11 */
  {
    id: 'q-gmmb', topic: 7, title: 'GMMB: Black-Scholes cost, hedge, real-world probability and charge', points: 10, excel: true,
    // the guarantee equals the premium G; ld: initial deduction; ch: annual charge; m: real-world mean of ln S a year
    base: { x: 60, T: 10, G: 100000, ld: 0.02, ch: 0.025, sig: 0.2, r: 0.035, m: 0.07 },
    vary: R => ({ x: R.pick([50, 55, 58, 60, 62]), T: R.pick([7, 8, 10, 12]), G: R.pick([50000, 80000, 100000, 150000, 200000, 250000]), ld: R.pick([0.01, 0.02, 0.03, 0.04]), ch: R.pick([0.0175, 0.02, 0.0225, 0.025, 0.03]), sig: R.pick([0.16, 0.18, 0.2, 0.22, 0.24]), r: R.pick([0.025, 0.03, 0.035, 0.04]), m: R.pick([0.06, 0.07, 0.08]) }),
    ok: v => clear(v.cost / 100, 0) && v.c < v.p.ch - 0.002 && v.Pz < v.b.Nmd2 - 0.05 && v.p.m > v.p.r - v.p.sig * v.p.sig / 2 + 0.02 && v.b.d1 > 0,
    calc(p) {
      const P = inputs(this, p), { x, T, G, ch, sig, r } = P, F0 = G * (1 - P.ld), mT = AM.round(P.m * T, 6);
      const Fadj = F0 * Math.pow(1 - ch, T), b = AM.bsPut(Fadj, G, r, sig, T), pr = AM.tpx(x, T);
      const z = (Math.log(G / Fadj) - mT) / (sig * Math.sqrt(T)), Pz = AM.Phi(z);
      let unit = 0; for (let k = 1; k <= T; k++) unit += AM.tpx(x, k) * F0 * Math.pow(1 - ch, k - 1);
      return { Fadj, F0, mT, b, p: P, surv: pr, cost: pr * b.price, stock: pr * b.stock, bond: pr * b.bond, z, Pz, joint: pr * Pz, unit, c: pr * b.price / unit };
    },
    stem: v => { const P = v.p; return L`<p>An insurer sells a ${P.T}-year single premium variable annuity to a life aged ${P.x}. The premium is ${nat(P.G)}; ${PC(P.ld)} is deducted at issue and the rest invested in an equity fund, so \(F_0 = ${M(v.F0)}\). A management charge of ${PC(P.ch)} of the fund is deducted at the end of each year. On death before ${P.x + P.T} the fund value is paid. On survival to ${P.x + P.T} the policyholder receives \(\max(F_{${P.T}},\,${M(P.G)})\).</p>
<p>The fund follows geometric Brownian motion with volatility ${PC(P.sig)} a year. The risk-free rate is ${PC(P.r)} a year, continuously compounded. Mortality follows SULT and there are no lapses.</p>`; },
    parts: [
      { id: 'a', pts: 3, q: v => L`Show that the risk-neutral value at issue of the GMMB is ${nat(100 * Math.round(v.cost / 100))} to the nearest 100. You should calculate the value to the nearest 1.`,
        sol: v => { const P = v.p, T = P.T, G = M(P.G), s = nat(P.sig), F = M(v.F0), u = nat(1 - P.ch), rT = nat(P.r * T, 6), rt = `${s}\\sqrt{${T}}`; return L`<p>The guarantee pays \(\max(${G} - F_{${T}},\,0)\) at ${P.x + T} if alive, where \(F_{${T}} = ${F}(${u})^{${T}}S_{${T}}/S_0\). This is a put on an asset worth \(${F}(${u})^{${T}} = ${n(v.Fadj, 2)}\) today.</p>
\[ d_1 = \frac{\ln(${n(v.Fadj, 2)}/${G}) + (${nat(P.r)} + ${nat(P.sig * P.sig / 2)})(${T})}{${rt}} = ${n(v.b.d1, 5)},\qquad d_2 = d_1 - ${rt} = ${n(v.b.d2, 5)} \]
\[ P = ${G}e^{-${rT}}\Phi(-d_2) - ${n(v.Fadj, 2)}\,\Phi(-d_1) = ${G}e^{-${rT}}(${n(v.b.Nmd2, 5)}) - ${n(v.Fadj, 2)}(${n(v.b.Nmd1, 5)}) = ${n(v.b.price, 2)} \]
\[ \text{GMMB value} = {}_{${T}}p_{${P.x}}\,P = ${n(v.surv, 5)}(${n(v.b.price, 2)}) = ${n(v.cost, 0)} \approx ${M(100 * Math.round(v.cost / 100))} \]`; },
        rubric: v => [[1, L`Put on the charge-adjusted fund ${n(v.Fadj, 0)}`], [1, L`\(d_1, d_2\) and the put value ${n(v.b.price, 2)}`], [1, L`Times \({}_{${v.p.T}}p_{${v.p.x}}\): ${n(v.cost, 0)}`]],
        lose: v => L`Using ${nat(v.F0)} or ${nat(v.p.G)} as the starting fund (charges ignored), or forgetting the survival factor.` },
      { id: 'b', pts: 2, q: v => L`Calculate the hedge portfolio at issue, and explain why it includes a short position in the fund.`,
        sol: v => { const P = v.p, sp = `{}_{${P.T}}p_{${P.x}}`; return L`\[ \text{Fund (stock) part: } -${sp}\,${n(v.Fadj, 2)}\,\Phi(-d_1) = ${n(v.stock, 2)} \]
\[ \text{Bond part: } ${sp}\,${M(P.G)}e^{-${nat(P.r * P.T, 6)}}\Phi(-d_2) = ${n(v.bond, 2)} \]
<p>Total ${n(v.stock + v.bond, 2)}, the GMMB value. The guarantee is a put: it is worth more when the fund falls. The insurer's liability rises as the fund falls, so the hedge must gain when the fund falls, which a short position in the fund does.</p>`; },
        rubric: v => [[1, L`Both parts with the minus sign and the survival factor`], [1, L`Reason for the short position (put payoff rises as the fund falls)`]],
        lose: L`The minus sign and the survival factor were the two most common slips in 2026; "the insurer is short because it is a put" without the mechanism scored half.` },
      { id: 'c', pts: 2, q: v => L`Under the real-world measure, \(\ln(S_{${v.p.T}}/S_0) \sim N(${nat(v.mT)},\ ${nat(v.p.sig)}^2\times${v.p.T})\). Calculate the probability at issue that the insurer pays a GMMB claim, and explain why it is lower than \(\Phi(-d_2)\).`,
        sol: v => { const P = v.p, T = P.T, G = M(P.G); return L`\[ \Pr(F_{${T}} < ${G}) = \Pr\Big(\ln\tfrac{S_{${T}}}{S_0} < \ln\tfrac{${G}}{${n(v.Fadj, 2)}}\Big) = \Phi\Big(\frac{${n(Math.log(P.G / v.Fadj), 5)} - ${nat(v.mT)}}{${nat(P.sig)}\sqrt{${T}}}\Big) = \Phi(${n(v.z, 5)}) = ${n(v.Pz, 5)} \]
\[ \Pr(\text{claim}) = {}_{${T}}p_{${P.x}}(${n(v.Pz, 5)}) = ${n(v.joint, 5)} \]
<p>\(\Phi(-d_2) = ${n(v.b.Nmd2, 5)}\) is the risk-neutral probability, in which the fund grows at the risk-free rate. Real-world equity returns are expected to be higher, so the fund is less likely to end below the guarantee. Risk-neutral probabilities price and hedge; real-world probabilities describe what is likely to happen.</p>`; },
        rubric: v => [[1, L`Real-world lognormal probability with survival: ${n(v.joint, 5)}`], [1, L`Risk-neutral vs real-world drift explained`]], lose: '' },
      { id: 'd', pts: 2, q: v => L`The insurer funds the GMMB from part of the ${PC(v.p.ch)} management charge. Calculate the part of the charge, as a percentage of the fund, that is needed.`,
        sol: v => { const P = v.p, F = M(v.F0), u = nat(1 - P.ch); return L`<p>A charge of \(c\) at the end of year \(k\) on a policy in force is \(c\,F_k^-\), where \(F_k^- = ${F}(${u})^{k-1}S_k/S_0\). Under the risk-neutral measure \(E^Q[e^{-rk}S_k/S_0]=1\), so</p>
\[ \text{EPV} = c\sum_{k=1}^{${P.T}}{}_kp_{${P.x}}\,${F}(${u})^{k-1} = c\,(${n(v.unit, 0)}) \]
\[ c = \frac{${n(v.cost, 2)}}{${n(v.unit, 0)}} = ${pct(v.c, 3)} \]`; },
        rubric: v => [[1, L`EPV of charges, survival-weighted, using \(E^Q[e^{-rk}F_k]\)`], [1, L`\(c = ${pct(v.c, 2)}\)`]], lose: '' },
      { id: 'e', pts: 1, q: v => L`State one reason why the cost of hedging the guarantee could exceed the value in (a).`,
        sol: v => L`<p>Rebalancing is discrete, not continuous, so the hedge doesn't track the option exactly (hedging error from large moves). Others: transaction costs; actual volatility higher than ${PC(v.p.sig)}; mortality or lapses differing from the basis, leaving the hedge the wrong size.</p>`,
        rubric: v => [[1, L`Any valid reason, explained`]], lose: '' },
    ],
  },

  /* ================================================================ Q12 */
  {
    id: 'q-gmdb-gmib-hedge', topic: 7, title: 'GMDB pricing, a GMIB interest-rate trigger, and a rebalancing error', points: 10, excel: true,
    // (a) x, F0, ch, r, sig; (b) ax: annuity age, g: income rate; (c) r2, sig2, T2, S1 (fund one month later, from 100)
    base: { x: 70, F0: 50000, ch: 0.02, r: 0.03, sig: 0.18, ax: 80, g: 0.1, r2: 0.04, sig2: 0.25, T2: 2, S1: 90 },
    vary: R => ({ x: R.pick([60, 65, 68, 70, 72]), F0: R.pick([40000, 50000, 80000, 100000, 120000, 200000]), ch: R.pick([0.015, 0.02, 0.025, 0.03]), r: R.pick([0.02, 0.025, 0.03, 0.035, 0.04]), sig: R.pick([0.15, 0.18, 0.2, 0.22, 0.25]), ax: R.pick([75, 78, 80, 82]), g: R.pick([0.08, 0.09, 0.1, 0.11, 0.12]), r2: R.pick([0.02, 0.03, 0.04, 0.05]), sig2: R.pick([0.16, 0.18, 0.2, 0.25]), T2: R.pick([1, 2, 3]), S1: R.pick([85, 88, 90, 92, 110, 112, 115]) }),
    ok: v => v.j > 0.004 && v.j < 0.075 && v.a2 > v.lim + 0.04 && v.a3 < v.lim - 0.04 && v.err > 0.02 && same(tab.r(v.b1.price, 4) - tab.r(v.old, 4), v.err, 4) && Math.abs(v.p.S1 / 100 - 1) > 1.3 * v.p.sig2 * Math.sqrt(1 / 12),
    calc(p) {
      const P = inputs(this, p), { x, F0, ch, r, sig, ax, r2, sig2, T2, S1 } = P, rows = []; let tot = 0;
      for (let k = 1; k <= 3; k++) {
        const dq = AM.tpx(x, k - 1) - AM.tpx(x, k), F = F0 * Math.pow(1 - ch, k), b = AM.bsPut(F, F0, r, sig, k);
        rows.push({ k, dq, F, b }); tot += dq * b.price;
      }
      const lim = 1 / P.g; // the option pays when the annuity costs more than this
      let lo = -0.05, hi = 0.12; for (let k = 0; k < 46; k++) { const m = (lo + hi) / 2; if (AM.aDue(ax, m) > lim) lo = m; else hi = m; }
      const j = (lo + hi) / 2, j2 = Math.floor(100 * j) / 100, a2 = tab.a(ax, j2), a3 = tab.a(ax, j2 + 0.01);
      const b0 = AM.bsPut(100, 100, r2, sig2, T2), old = b0.stock * S1 / 100 + b0.bond * Math.exp(r2 / 12), b1 = AM.bsPut(S1, 100, r2, sig2, T2 - 1 / 12);
      return { p: P, rows, tot, lim, j, j2, a2, a3, jlin: j2 + (a2 - lim) / (a2 - a3) * 0.01, b0, old, b1, err: b1.price - old };
    },
    stem: v => L`<p>This question has three independent parts.</p>`,
    parts: [
      { id: 'a', pts: 4, q: v => { const P = v.p; return L`A 3-year variable annuity is issued to a life aged ${P.x}. The single premium of ${nat(P.F0)} is invested in full, so \(F_0 = ${M(P.F0)}\). A charge of ${PC(P.ch)} of the fund is deducted at the end of each year. On death in year \(k\) (\(k=1,2,3\)) the insurer pays \(\max(F_k,\,${M(P.F0)})\) at the end of the year. The risk-free rate is ${PC(P.r)} continuously compounded, the fund volatility is ${PC(P.sig)}, and mortality follows SULT. Calculate the risk-neutral value of the GMDB at issue.`; },
        sol: v => { const F = M(v.p.F0), u = nat(1 - v.p.ch), x = v.p.x; return L`<p>On death in year \(k\) the guarantee costs \(\max(${F} - F_k, 0)\) at time \(k\), with \(F_k = ${F}(${u})^kS_k/S_0\): a \(k\)-year put on an asset worth \(${F}(${u})^k\) today.</p>
<table class="num"><thead><tr><th>\(k\)</th><th>\({}_{k-1|}q_{${x}}\)</th><th>\(${F}(${u})^k\)</th><th>\(d_1\)</th><th>\(d_2\)</th><th>Put</th></tr></thead><tbody>
${v.rows.map(r => `<tr><td>${r.k}</td><td>${n(r.dq, 6)}</td><td>${n(r.F, 2)}</td><td>${n(r.b.d1, 5)}</td><td>${n(r.b.d2, 5)}</td><td>${n(r.b.price, 2)}</td></tr>`).join('')}</tbody></table>
\[ \text{GMDB value} = \sum_{k=1}^{3}{}_{k-1|}q_{${x}}\,P_k = ${v.rows.map(r => n(r.dq, 6) + '(' + n(r.b.price, 2) + ')').join(' + ')} = ${n(v.tot, 2)} \]`; },
        rubric: v => [[1, L`Each year's payoff as a put on the charge-adjusted fund, with term \(k\)`], [1, L`Deferred death probabilities \({}_{k-1|}q_{${v.p.x}}\)`], [1, L`Three put values`], [1, L`Total ${n(v.tot, 2)}`]],
        lose: v => L`Using \(q_{${v.p.x}+k-1}\) instead of the deferred probability \({}_{k-1|}q_{${v.p.x}}\) (the 2025 examiners flagged the same slip for year-2 deaths).` },
      { id: 'b', pts: 3, q: v => { const a = v.p.ax, l = nat(v.lim, 4); return L`A different contract gives the policyholder the option at age ${a} to convert the fund \(F\) into a life annuity-due of \(${v.p.g.toFixed(2)}F\) a year. The insurer prices annuities at age ${a} using SULT at the market interest rate \(j\). You are given \(\ddot a_{${a}} = ${n(v.a2, 4)}\) at \(j=${PM(v.j2)}\) and \(${n(v.a3, 4)}\) at \(j=${PM(v.j2 + 0.01)}\).<br>(i) Show that the option is in the money when \(\ddot a_{${a}} > ${l}\) at the market rate.<br>(ii) Estimate the market rate below which the option is in the money.<br>(iii) Explain why this guarantee cannot be hedged with the equity fund alone.`; },
        sol: v => { const a = v.p.ax, g = v.p.g.toFixed(2), l = nat(v.lim, 4); return L`<p>(i) Taking the option gives income worth \(${g}F\,\ddot a_{${a}}(j)\); taking cash gives \(F\). The option is worth \(F\max\big(${g}\,\ddot a_{${a}}(j) - 1,\ 0\big)\), positive exactly when \(\ddot a_{${a}}(j) > ${l}\).</p>
<p>(ii) Linear interpolation: \(j^* \approx ${PM(v.j2)} + \frac{${n(v.a2, 4)}-${l}}{${n(v.a2, 4)}-${n(v.a3, 4)}}(1\%) = ${pct(v.jlin, 2)}\) (exact ${pc(v.j, 2)}). Below about ${pc(v.j, 1)} the option is in the money.</p>
<p>(iii) The payoff depends on the fund value <em>and</em> on interest rates (and mortality) at ${a}: it is valuable when rates are low and annuities expensive. A position in the equity fund only hedges the fund-value risk; the interest-rate exposure needs interest-rate instruments.</p>`; },
        rubric: v => [[1, L`Option value \(F\max(${nat(v.p.g)}\ddot a_{${v.p.ax}}-1,0)\)`], [1, L`\(j^*\approx ${pct(v.jlin, 2)}\)`], [1, L`Depends on market interest rates at ${v.p.ax}, not just the fund`]],
        lose: L`In 2026 many answers priced the GMIB as if only the fund mattered. Say what drives the annuity price.` },
      { id: 'c', pts: 3, q: v => L`Ignore mortality and charges. An insurer has sold a ${v.p.T2}-year put on one unit of a fund with \(S_0 = K = 100\). The risk-free rate is ${PC(v.p.r2)} continuously compounded and the volatility is ${PC(v.p.sig2)}.<br>(i) Calculate the replicating portfolio at time 0.<br>(ii) One month later \(S = ${v.p.S1}\). Calculate the value of the time-0 portfolio before rebalancing, the cost of the new replicating portfolio, and the hedging error.<br>(iii) Explain why the error has this sign.`,
        sol: v => { const P = v.p, m = 12 * P.T2 - 1, up = P.S1 > 100, mv = Math.abs(P.S1 - 100); return L`<p>(i) \(d_1 = ${n(v.b0.d1, 5)}\), \(d_2 = ${n(v.b0.d2, 5)}\). Stock: \(-100\,\Phi(-d_1) = ${n(v.b0.stock, 4)}\); bond: \(100e^{-${nat(P.r2 * P.T2, 6)}}\Phi(-d_2) = ${n(v.b0.bond, 4)}\); total ${n(v.b0.price, 4)}.</p>
<p>(ii) Before rebalancing: \(${n(v.b0.stock / 100, 6)}(${P.S1}) + ${n(v.b0.bond, 4)}e^{${nat(P.r2)}/12} = ${n(v.old, 4)}\).</p>
<p>New put with \(S=${P.S1}\), \(T = ${m}/12\): \(d_1 = ${n(v.b1.d1, 5)}\), \(d_2 = ${n(v.b1.d2, 5)}\), value ${n(v.b1.price, 4)} (stock ${n(v.b1.stock, 4)}, bond ${n(v.b1.bond, 4)}).</p>
<p>Hedging error: \(${n(v.b1.price, 4)} - ${v.old < 0 ? '(' + n(v.old, 4) + ')' : n(v.old, 4)} = ${n(v.err, 4)}\): the insurer must add ${n(v.err, 4)} to rebalance.</p>
<p>(iii) Between rebalancing dates the hedge is linear in \(S\), but the put's value is convex in \(S\). After a large move in either direction, the put is worth more than the linear hedge. ${/^(8|11|18)/.test(String(mv)) ? 'An' : 'A'} ${mv}% ${up ? 'rise' : 'fall'} in a month is large compared with \(${nat(P.sig2)}\sqrt{1/12}\approx${pct(P.sig2 / Math.sqrt(12), 0)}\), so the convexity loss outweighs the time decay the insurer gains.</p>`; },
        rubric: v => [[1, L`Initial hedge ${n(v.b0.stock, 4)} and ${n(v.b0.bond, 4)}`], [1, L`Old portfolio ${n(v.old, 4)}, new cost ${n(v.b1.price, 4)}, error ${n(v.err, 4)}`], [1, L`Convexity (gamma) explanation with the size of the move`]], lose: '' },
    ],
  },
  ];

  root.QUESTIONS = (root.QUESTIONS || []).concat(QS);
  if (typeof module !== 'undefined' && module.exports) module.exports = QS;
})();

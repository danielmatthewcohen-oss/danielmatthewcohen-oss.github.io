/* Written-answer practice bank, part B (topics 5-7). Original questions in the style of ALTAM.
   Every number is computed from AM at load time. */
(function () {
  const L = String.raw;
  const AM = (typeof window !== 'undefined' ? window : global).AM;
  const n = (x, d) => AM.fmt(x, d);
  const pct = (x, d) => AM.fmt(100 * x, d) + '\\%';   // inside math
  const pc = (x, d) => AM.fmt(100 * x, d) + '%';       // plain text

  const QS = [

  /* ================================================================ Q7 */
  {
    id: 'q-db-fas', topic: 5, title: 'Final average salary plan: replacement ratio, PUC and TUC', points: 10, excel: false,
    calc() {
      const S = 90000, g = 1.03, a12 = AM.aDue(65) - 11 / 24, sal = k => S * Math.pow(g, k);
      const FAS = (sal(13) + sal(14) + sal(15)) / 3, S41 = sal(15), ben = 0.016 * 35 * FAS;
      const v15 = Math.pow(1.05, -15), p15 = AM.tpx(50, 15), fct = v15 * p15 * a12;
      const AL = 0.016 * 20 * FAS * fct, NC = 0.016 * FAS * fct, S27 = sal(1);
      const FASnow = (sal(-2) + sal(-1) + sal(0)) / 3, FAS28 = FASnow * g;
      const B0 = 0.016 * 20 * FASnow, B1 = 0.016 * 21 * FAS28;
      return { a12, FAS, S41, ben, RR: ben / S41, v15, p15, fct, AL, NC, S27, FASnow, FAS28, B0, B1, ALT: B0 * fct, NCT: (B1 - B0) * fct };
    },
    stem: v => L`<p>A defined benefit pension plan pays a pension of 1.6% of final average salary (FAS) for each year of service, payable monthly in advance for life from age 65. FAS is the average salary over the three calendar years before retirement. There are no benefits on death or withdrawal before 65.</p>
<p>A member is aged exactly 50 at the valuation date, 1 January 2027, with exactly 20 years of service. The member's salary in 2026 was 90,000. Salaries increase by 3% on 1 January each year.</p>
<p>Valuation basis: interest 5% a year; Standard Ultimate Life Table mortality before and after retirement; no other exits; \(\ddot a^{(12)}_{65} = ${n(v.a12, 4)}\).</p>`,
    parts: [
      { id: 'a', pts: 2, q: v => L`The replacement ratio is the first year's pension divided by the salary in the year before retirement. Show that the projected replacement ratio for this member is 54% to the nearest 1%. You should calculate the value to the nearest 0.01%.`,
        sol: v => L`<p>Salary in calendar year \(2026+k\) is \(90{,}000(1.03)^k\). The member retires on 1 January 2042, so FAS uses 2039, 2040, 2041 (\(k=13,14,15\)), and total service is 35 years.</p>
\[ \text{FAS} = \frac{90{,}000\big(1.03^{13}+1.03^{14}+1.03^{15}\big)}{3} = ${n(v.FAS, 2)} \]
\[ \text{Pension} = 0.016\times35\times${n(v.FAS, 2)} = ${n(v.ben, 2)},\qquad S_{2041} = 90{,}000(1.03)^{15} = ${n(v.S41, 2)} \]
\[ R = \frac{${n(v.ben, 2)}}{${n(v.S41, 2)}} = ${pct(v.RR, 2)} \approx 54\% \]`,
        rubric: v => [[1, L`FAS from the right three years (13, 14, 15 increases): ${n(v.FAS, 2)}`], [1, L`35 years of total service, final salary ${n(v.S41, 2)}, ratio ${pc(v.RR, 2)}`]],
        lose: L`Counting salary increases is where marks go: write out which calendar years FAS uses. The 2025 examiners saw many answers off by one increase.` },
      { id: 'b', pts: 2, q: v => L`Calculate the actuarial liability at 1 January 2027 using the projected unit credit (PUC) method.`,
        sol: v => L`<p>PUC: accrued service (20 years) with projected FAS.</p>
\[ v^{15}\,{}_{15}p_{50}\,\ddot a^{(12)}_{65} = (1.05)^{-15}(${n(v.p15, 5)})(${n(v.a12, 4)}) = ${n(v.fct, 5)} \]
\[ AL^{PUC} = 0.016\times20\times${n(v.FAS, 2)}\times${n(v.fct, 5)} = ${n(v.AL, 2)} \]`,
        rubric: v => [[1, L`Past service only, with projected FAS`], [1, L`Deferred annuity factor ${n(v.fct, 5)}; \(AL = ${n(v.AL, 0)}\)`]], lose: '' },
      { id: 'c', pts: 2, q: v => L`Calculate the normal contribution for 2027 under PUC, as an amount and as a percentage of the member's 2027 salary.`,
        sol: v => L`\[ NC^{PUC} = 0.016\times${n(v.FAS, 2)}\times${n(v.fct, 5)} = ${n(v.NC, 2)} \]
\[ S_{2027} = 90{,}000(1.03) = ${n(v.S27, 0)},\qquad \frac{${n(v.NC, 2)}}{${n(v.S27, 0)}} = ${pct(v.NC / v.S27, 2)} \]`,
        rubric: v => [[1, L`One year of accrual at projected FAS: ${n(v.NC, 2)}`], [1, L`Rate on the 2027 salary: ${pc(v.NC / v.S27, 2)}`]],
        lose: L`Dividing by the 2026 salary. The contribution is for 2027, so the rate is on 2027's salary. Leaving the answer as an amount when a rate is asked for lost marks in 2026.` },
      { id: 'd', pts: 2, q: v => L`Calculate the actuarial liability and the normal contribution rate for 2027 using the traditional unit credit (TUC) method.`,
        sol: v => L`<p>TUC uses FAS at the valuation date, with no future increases.</p>
\[ \text{FAS}_{2027} = \frac{90{,}000\big(1.03^{-2}+1.03^{-1}+1\big)}{3} = ${n(v.FASnow, 2)},\qquad AL^{TUC} = 0.016\times20\times${n(v.FASnow, 2)}\times${n(v.fct, 5)} = ${n(v.ALT, 2)} \]
<p>NC is the value of the increase in the accrued benefit over 2027 (one more year of service, and FAS one year further on):</p>
\[ B_{2028} = 0.016\times21\times${n(v.FAS28, 2)} = ${n(v.B1, 2)},\qquad B_{2027} = 0.016\times20\times${n(v.FASnow, 2)} = ${n(v.B0, 2)} \]
\[ NC^{TUC} = (${n(v.B1, 2)} - ${n(v.B0, 2)})(${n(v.fct, 5)}) = ${n(v.NCT, 2)} = ${pct(v.NCT / v.S27, 2)}\ \text{of}\ ${n(v.S27, 0)} \]`,
        rubric: v => [[1, L`AL with current FAS: ${n(v.ALT, 0)}`], [1, L`NC from the increase in accrued benefit, including the salary rise on past service: ${pc(v.NCT / v.S27, 2)}`]],
        lose: L`Taking only the new year of service (\(0.016\times\) FAS) as the TUC NC: that misses the past-service salary increase, which is most of the cost at age 50.` },
      { id: 'e', pts: 2, q: v => L`Explain why the TUC contribution rate is higher than the PUC rate for this member, and how the comparison would differ for a member aged 30.`,
        sol: v => L`<p>Under TUC the NC pays for one more year of service <em>and</em> for this year's salary increase applied to all 20 years of past service, because the AL only reflects current salary. Under PUC the AL already includes projected salary increases on past service, so the NC is just one year's accrual at projected FAS.</p>
<p>A member aged 30 has little past service, so the past-service salary increase is small, and the deferral to 65 is longer. The TUC rate would be below the PUC rate. TUC rates rise steeply with age; PUC rates are more level over a career.</p>`,
        rubric: v => [[1, L`TUC NC includes the salary increase on past service; PUC pre-funds it in the AL`], [1, L`Young member: TUC below PUC; TUC rate rises steeply with age`]], lose: '' },
    ],
  },

  /* ================================================================ Q8 */
  {
    id: 'q-dc-care', topic: 5, title: 'DC contribution rate versus a CARE design', points: 10, excel: true,
    calc() {
      const a12 = AM.aDue(65) - 11 / 24;
      let acc = 0, care = 0, acc4 = 0;
      for (let k = 0; k < 30; k++) {
        const Sk = 70000 * Math.pow(1.03, k + 1);
        acc += Sk * Math.pow(1.06, 30 - k); care += Sk * Math.pow(1.02, 29 - k);
        acc4 += 70000 * Math.pow(1.04, k + 1) * Math.pow(1.06, 30 - k);
      }
      const S64 = 70000 * Math.pow(1.03, 30), target = 0.5 * S64, fund = target * a12;
      const S64b = 70000 * Math.pow(1.04, 30);
      return { a12, acc, care, S64, target, fund, c: fund / acc, ben: 0.015 * care, RR: 0.015 * care / S64, c4: 0.5 * S64b * a12 / acc4, ratio: 1.03 / 1.06 };
    },
    stem: v => L`<p>A member aged exactly 35 earned 70,000 in the year just ended. Salaries increase by 3% at the start of each year. The employer wants a replacement ratio of 50% of the salary in the year before retirement at 65. Two designs are being compared.</p>
<p><b>Design 1 (DC).</b> Contributions of \(c\) times the year's salary are paid at the start of each year from age 35 to 64 (30 contributions) and earn 6% a year. At 65 the fund buys a pension payable monthly in advance for life, priced using \(\ddot a^{(12)}_{65} = ${n(v.a12, 4)}\).</p>
<p><b>Design 2 (CARE).</b> A pension from 65 of 1.5% of each year's salary, with each year's amount revalued by 2% a year from the end of the year in which it is earned until age 65.</p>`,
    parts: [
      { id: 'a', pts: 3, q: v => L`Calculate the contribution rate \(c\) needed for Design 1 to meet the target.`,
        sol: v => L`<p>Salary in the year from age \(35+k\) is \(70{,}000(1.03)^{k+1}\), \(k=0,\dots,29\). Final salary (age 64 to 65) is \(70{,}000(1.03)^{30} = ${n(v.S64, 2)}\).</p>
\[ \text{Fund needed} = 0.5(${n(v.S64, 2)})(${n(v.a12, 4)}) = ${n(v.fund, 2)} \]
\[ \text{Accumulation of contributions per unit } c = \sum_{k=0}^{29}70{,}000(1.03)^{k+1}(1.06)^{30-k} = 70{,}000(1.03)(1.06)^{30}\,\frac{1-(1.03/1.06)^{30}}{1-1.03/1.06} = ${n(v.acc, 2)} \]
\[ c = \frac{${n(v.fund, 2)}}{${n(v.acc, 2)}} = ${pct(v.c, 3)} \]`,
        rubric: v => [[1, L`Target fund from final salary (30 increases) and the annuity factor`], [1, L`Each contribution accumulated from its payment date to 65`], [1, L`\(c = ${pct(v.c, 3)}\)`]],
        lose: L`Mixing up start-of-year and end-of-year contributions changes the accumulation by a factor of 1.06. State the timing you use.` },
      { id: 'b', pts: 3, q: v => L`Calculate the projected pension and replacement ratio under Design 2.`,
        sol: v => L`<p>The salary earned in the year from age \(35+k\) is revalued from the end of that year (age \(36+k\)) to 65: \(29-k\) years.</p>
\[ \text{Pension} = 0.015\sum_{k=0}^{29}70{,}000(1.03)^{k+1}(1.02)^{29-k} = ${n(v.ben, 2)} \]
\[ R = \frac{${n(v.ben, 2)}}{${n(v.S64, 2)}} = ${pct(v.RR, 2)} \]`,
        rubric: v => [[1, L`1.5% of each year's salary`], [1, L`Revaluation \((1.02)^{29-k}\)`], [1, L`Pension ${n(v.ben, 0)}, ratio ${pc(v.RR, 2)}`]], lose: '' },
      { id: 'c', pts: 2, q: v => L`Compare the two designs from the member's point of view, considering who bears investment risk and the effect of salary growth.`,
        sol: v => L`<p><b>DC:</b> the member bears the investment risk (6% may not be earned) and the annuity-price risk at 65 (low interest rates or longer life expectancy make the pension smaller). The pension is not linked to final salary at all.</p>
<p><b>CARE:</b> the employer bears investment and annuity-price risk, because the pension formula is fixed. The member bears the risk that salaries grow faster than the 2% revaluation: each year's accrual loses value relative to final salary, which is why the projected ratio (${pc(v.RR, 1)}) is below the 50% target.</p>`,
        rubric: v => [[1, L`DC: member bears investment and annuity-price risk, with reasons`], [1, L`CARE: employer bears those; member loses when salary growth exceeds revaluation`]],
        lose: L`A list of "pros and cons" without saying who bears which risk and why. "Compare" means both sides, each with a reason.` },
      { id: 'd', pts: 2, q: v => L`Calculate \(c\) for Design 1 if salaries are assumed to grow at 4% a year instead of 3%, and explain the direction of the change.`,
        sol: v => L`<p>Repeating (a) with 4%: \(c = ${pct(v.c4, 3)}\).</p>
<p>The target is a fixed fraction of final salary. Faster salary growth makes early contributions small relative to final salary, and the gap between the investment return and salary growth (6% versus 4%) is smaller, so each unit of contribution buys less of the target. A higher \(c\) is needed.</p>`,
        rubric: v => [[1, L`\(c = ${pct(v.c4, 3)}\)`], [1, L`Reason: return minus salary growth gap narrows; early contributions small relative to final salary`]], lose: '' },
    ],
  },

  /* ================================================================ Q9 */
  {
    id: 'q-ul-a', topic: 6, title: 'Type A universal life: circular COI, corridor and no-lapse guarantee', points: 10, excel: true,
    calc() {
      const FA = 250000, P = 4000, EC = 100 + 0.03 * P, ic = 0.045;
      const k = x => 1.2 * AM.qx(x) / 1.04;
      const q45 = AM.qx(45), qs45 = 1.2 * q45, k1 = k(45);
      const AV1 = (P - EC - k1 * FA) * (1 + ic) / (1 - k1 * (1 + ic)), coi1 = k1 * (FA - AV1);
      const q75 = AM.qx(75), qs75 = 1.2 * q75, k75 = k(75);
      const AVa = (205000 + P - EC - k75 * FA) * (1 + ic) / (1 - k75 * (1 + ic));
      const AVc = (205000 + P - EC) * (1 + ic) / (1 + 0.25 * k75 * (1 + ic)), coic = 0.25 * k75 * AVc;
      let AV = 0; for (let t = 1; t <= 5; t++) { const kk = k(44 + t); AV = (AV + P - EC - kk * FA) * (1 + ic) / (1 - kk * (1 + ic)); }
      const A135 = AM.A1(50, 35), a25 = AM.aDue(50, 0.05, 25), A110 = AM.A1(75, 10);
      return { FA, P, EC, q45, qs45, k1, AV1, coi1, q75, qs75, k75, AVa, AVc, coic, DBc: 1.25 * AVc, AV5: AV, A135, a25, A110,
        nlg5: FA * A135 - P * a25 - AV, nlg30: FA * A110 - 30000 };
    },
    stem: v => L`<p>A Type A universal life policy is issued to a life aged 45 with face amount 250,000. Premiums of 4,000 are paid at the start of each year.</p>
<ul><li>Expense charge: 100 plus 3% of the premium, at the start of each year.</li>
<li>Cost of insurance: 120% of Standard Ultimate Life Table mortality, discounted at 4%. Death benefits are paid at the end of the year of death.</li>
<li>Credited interest: 4.5% a year.</li>
<li>Death benefit: the greater of the face amount and 125% of the end-of-year account value.</li></ul>`,
    parts: [
      { id: 'a', pts: 3, q: v => L`Show that the account value at the end of year 1 is 3,721 to the nearest 1. You should calculate the value to the nearest 0.01. Also calculate the year-1 cost of insurance.`,
        sol: v => L`<p>Expense charge \(=100+0.03(4{,}000)=220\). \(q^*_{45} = 1.2(${n(v.q45, 6)}) = ${n(v.qs45, 6)}\).</p>
<p>Type A: the sum at risk is \(FA - AV_1\), so the COI depends on the end-of-year AV:</p>
\[ COI_1 = \frac{q^*_{45}}{1.04}\big(250{,}000 - AV_1\big),\qquad AV_1 = (0 + 4{,}000 - 220 - COI_1)(1.045) \]
<p>Substituting the first into the second and solving:</p>
\[ AV_1 = \frac{\big(3{,}780 - \frac{q^*_{45}}{1.04}(250{,}000)\big)(1.045)}{1 - 1.045\,\frac{q^*_{45}}{1.04}} = ${n(v.AV1, 2)},\qquad COI_1 = ${n(v.coi1, 2)} \]
<p>Corridor check: \(1.25(${n(v.AV1, 2)})\) is far below 250,000, so the death benefit is the face amount.</p>`,
        rubric: v => [[1, L`COI on \(FA-AV_1\) with 120% mortality and 4% discounting`], [1, L`Simultaneous equations set up and solved`], [1, L`\(AV_1=${n(v.AV1, 2)}\), \(COI_1=${n(v.coi1, 2)}\), corridor checked`]],
        lose: L`Charging COI on the full 250,000, or on \(FA - AV_0\). The 2026 examiners asked for the AV built from first principles: show the recursion, don't just quote a number.` },
      { id: 'b', pts: 1, q: v => L`Explain why the cost of insurance for a Type A policy depends on the account value, while for a Type B policy it does not.`,
        sol: v => L`<p>A Type A policy pays the face amount, of which the AV is part, so the insurer's own money at risk is \(FA-AV\): as the AV grows the COI falls. A Type B policy pays \(AV+\)ADB, so the amount at risk is always the ADB, whatever the AV.</p>`,
        rubric: v => [[1, L`Sum at risk \(FA-AV\) versus constant ADB, with the reason`]], lose: '' },
      { id: 'c', pts: 3, q: v => L`At the end of year 30 (age 75) the account value is 205,000 and the premium of 4,000 is paid at the start of year 31. Show that the corridor applies in year 31, and calculate \(AV_{31}\) and the death benefit for year 31.`,
        sol: v => L`<p>\(q^*_{75} = 1.2(${n(v.q75, 6)}) = ${n(v.qs75, 6)}\). First assume the death benefit is the face amount:</p>
\[ AV_{31} = \frac{\big(205{,}000 + 3{,}780 - \frac{q^*_{75}}{1.04}(250{,}000)\big)(1.045)}{1 - 1.045\frac{q^*_{75}}{1.04}} = ${n(v.AVa, 2)} \]
<p>Then \(1.25\,AV_{31} = ${n(v.AVa * 1.25, 2)} > 250{,}000\), so the corridor applies: the death benefit is \(1.25\,AV_{31}\) and the sum at risk is \(0.25\,AV_{31}\).</p>
\[ AV_{31} = \Big(208{,}780 - \frac{q^*_{75}}{1.04}(0.25\,AV_{31})\Big)(1.045)\ \Rightarrow\ AV_{31} = \frac{208{,}780(1.045)}{1 + 0.25(1.045)\frac{q^*_{75}}{1.04}} = ${n(v.AVc, 2)} \]
\[ DB_{31} = 1.25(${n(v.AVc, 2)}) = ${n(v.DBc, 2)},\qquad COI_{31} = ${n(v.coic, 2)} \]`,
        rubric: v => [[1, L`Tests the face amount first and shows \(1.25\,AV > FA\)`], [1, L`COI on \(0.25\,AV_{31}\), solved simultaneously`], [1, L`\(AV_{31} = ${n(v.AVc, 2)}\), \(DB = ${n(v.DBc, 2)}\)`]],
        lose: L`Applying the corridor factor to the start-of-year AV, or not showing the test that triggers the corridor.` },
      { id: 'd', pts: 3, q: v => L`The policy also has a no-lapse guarantee (NLG): if the premium of 4,000 is paid at the start of each of the first 30 years, the policy stays in force with death benefit 250,000 until age 85 even if the AV falls to zero. The insurer holds a reserve for the NLG equal to the EPV of the guaranteed death benefits, less the EPV of the future premiums needed to keep the guarantee, less the AV, with a minimum of zero. Use SULT mortality and 5% interest.<br>
(i) At time 5 the AV is ${n(v.AV5, 2)}. Show that the NLG reserve is zero, given \(A^{\,1}_{50:\overline{35|}} = ${n(v.A135, 5)}\) and \(\ddot a_{50:\overline{25|}} = ${n(v.a25, 4)}\).<br>
(ii) In a low-interest scenario the AV at time 30 is only 30,000. Calculate the NLG reserve at time 30, given \(A^{\,1}_{75:\overline{10|}} = ${n(v.A110, 5)}\).<br>
(iii) Explain why NLG reserves tend to be zero early in the policy and grow later.`,
        sol: v => L`<p>(i) \(250{,}000(${n(v.A135, 5)}) - 4{,}000(${n(v.a25, 4)}) - ${n(v.AV5, 2)} = ${n(v.FA * v.A135, 0)} - ${n(4000 * v.a25, 0)} - ${n(v.AV5, 0)} = ${n(v.nlg5, 0)} < 0\), so the reserve is \(\max(\cdot,0) = 0\).</p>
<p>(ii) All 30 premiums have been paid, so no future premiums are needed:</p>
\[ \max\big(250{,}000(${n(v.A110, 5)}) - 30{,}000,\ 0\big) = ${n(v.FA * v.A110, 2)} - 30{,}000 = ${n(v.nlg30, 2)} \]
<p>(iii) Early on, the future premiums plus the AV are worth far more than the guaranteed death benefit, so the guarantee is not expected to cost anything. Later, premiums have stopped, mortality is higher and the AV may have been run down by charges or poor returns, so the guarantee may have to pay benefits the AV can't fund.</p>`,
        rubric: v => [[1, L`(i) All three terms, result negative so reserve 0`], [1, L`(ii) ${n(v.nlg30, 2)}, deducting the AV`], [1, L`(iii) Future premiums and AV cover the guarantee early; not later`]],
        lose: L`Forgetting to deduct the AV. In 2025 only about 15% of candidates got the NLG reserve right; this was the main reason.` },
    ],
  },

  /* ================================================================ Q10 */
  {
    id: 'q-ul-b-profit', topic: 6, title: 'Type B universal life profit test and sources of profit', points: 10, excel: true,
    calc() {
      const ADB = 100000, P = 5000, EC = 250, ic = 0.04, i = 0.06;
      const q50 = AM.qx(50), q51 = AM.qx(51);
      const coi1 = 1.1 * q50 / 1.05 * ADB, coi2 = 1.1 * q51 / 1.05 * ADB;
      const AV1 = (P - EC - coi1) * (1 + ic), AV2 = (AV1 + P - EC - coi2) * (1 + ic);
      const Pr1 = (P - 900) * (1 + i) - q50 * (AV1 + ADB) - (1 - q50) * (0.10 * (AV1 - 1500) + 0.90 * AV1);
      const Pr2 = (AV1 + P - 150) * (1 + i) - q51 * (AV2 + ADB) - (1 - q51) * AV2;
      const p1 = (1 - q50) * 0.9, sig = [0, Pr1, p1 * Pr2];
      const base = AV1 + P - EC - coi2;
      return { q50, q51, coi1, coi2, AV1, AV2, Pr1, Pr2, p1, sig, npv: AM.npv(sig, 0.10),
        spread: base * (i - ic), expm: (EC - 150) * (1 + i), mort: coi2 * (1 + i) - q51 * ADB, base, dAV: base * 0.01 };
    },
    stem: v => L`<p>A Type B universal life policy is issued to a life aged 50. The death benefit is the account value plus 100,000, paid at the end of the year of death. Premiums of 5,000 are paid at the start of each year.</p>
<ul><li>Expense charge: 250 at the start of each year.</li><li>Cost of insurance: 110% of SULT mortality, discounted at 5%.</li><li>Credited interest: 4% a year.</li><li>Surrender charge: 1,500 at the end of year 1; none after that.</li></ul>
<p>The insurer profit tests the first two years using: SULT mortality; interest earned 6%; expenses of 900 at the start of year 1 and 150 at the start of year 2; 10% of the policies in force at the end of year 1 surrender then (after deaths), and none surrender at the end of year 2; reserves equal to the account value; risk discount rate 10%.</p>`,
    parts: [
      { id: 'a', pts: 2, q: v => L`Calculate the account values at the end of years 1 and 2.`,
        sol: v => L`<p>Type B: COI is on the ADB of 100,000, so there is no circularity.</p>
\[ COI_1 = \frac{1.1(${n(v.q50, 6)})}{1.05}(100{,}000) = ${n(v.coi1, 2)},\qquad AV_1 = (5{,}000 - 250 - ${n(v.coi1, 2)})(1.04) = ${n(v.AV1, 2)} \]
\[ COI_2 = \frac{1.1(${n(v.q51, 6)})}{1.05}(100{,}000) = ${n(v.coi2, 2)},\qquad AV_2 = (${n(v.AV1, 2)} + 5{,}000 - 250 - ${n(v.coi2, 2)})(1.04) = ${n(v.AV2, 2)} \]`,
        rubric: v => [[1, L`COIs on the ADB with 110% mortality and 5% discounting`], [1, L`\(AV_1=${n(v.AV1, 2)}\), \(AV_2=${n(v.AV2, 2)}\)`]], lose: '' },
      { id: 'b', pts: 3, q: v => L`Calculate the profit vector for years 1 and 2.`,
        sol: v => L`<p>Per policy in force at the start of each year, with \(q_{50}=${n(v.q50, 6)}\), \(q_{51}=${n(v.q51, 6)}\) (100% SULT for the profit test):</p>
\[ Pr_1 = (5{,}000-900)(1.06) - q_{50}(AV_1+100{,}000) - (1-q_{50})\big[0.1(AV_1-1{,}500) + 0.9\,AV_1\big] = ${n(v.Pr1, 2)} \]
\[ Pr_2 = (AV_1 + 5{,}000 - 150)(1.06) - q_{51}(AV_2+100{,}000) - (1-q_{51})AV_2 = ${n(v.Pr2, 2)} \]`,
        rubric: v => [[1, L`Year 1: initial expense, death benefit \(AV_1+\)ADB, surrender value \(AV_1-1{,}500\), reserve \(AV_1\) for those staying`], [1, L`Year 2: opening reserve \(AV_1\) earns 6%, closing reserve \(AV_2\)`], [1, L`\(Pr_1=${n(v.Pr1, 2)}\), \(Pr_2=${n(v.Pr2, 2)}\)`]],
        lose: L`Leaving out the opening reserve in year 2, or paying only the ADB on death (a Type B death benefit includes the AV).` },
      { id: 'c', pts: 2, q: v => L`Calculate the NPV at 10% of the profit signature for the first two years.`,
        sol: v => L`\[ {}_1p^{(\tau)}_{50} = (1-q_{50})(0.9) = ${n(v.p1, 6)},\qquad \Pi = (0,\ ${n(v.sig[1], 2)},\ ${n(v.sig[2], 2)}) \]
\[ NPV = \frac{${n(v.sig[1], 2)}}{1.1} + \frac{${n(v.sig[2], 2)}}{1.1^2} = ${n(v.npv, 2)} \]
<p>Negative over two years: the 900 initial expense is far more than the year-1 charges recover. UL profits come from margins in later years, so a full test would run to the end of the projection.</p>`,
        rubric: v => [[1, L`In-force factor includes the 10% surrenders`], [1, L`NPV ${n(v.npv, 2)}`]], lose: '' },
      { id: 'd', pts: 2, q: v => L`Show that the year-2 profit is the sum of an interest spread, an expense margin and a mortality margin, and calculate each.`,
        sol: v => L`<p>Write \(AV_1 + 5{,}000 - 150 = (AV_1 + 5{,}000 - 250 - COI_2) + (250 - 150) + COI_2\) and \(AV_2 = (AV_1 + 5{,}000 - 250 - COI_2)(1.04)\). Then</p>
\[ Pr_2 = \underbrace{${n(v.base, 2)}(0.06-0.04)}_{\text{interest spread}} + \underbrace{(250-150)(1.06)}_{\text{expense}} + \underbrace{${n(v.coi2, 2)}(1.06) - q_{51}(100{,}000)}_{\text{mortality}} \]
\[ = ${n(v.spread, 2)} + ${n(v.expm, 2)} + ${n(v.mort, 2)} = ${n(v.spread + v.expm + v.mort, 2)} \]`,
        rubric: v => [[1, L`Algebraic split shown`], [1, L`Spread ${n(v.spread, 2)}, expense ${n(v.expm, 2)}, mortality ${n(v.mort, 2)}`]], lose: '' },
      { id: 'e', pts: 1, q: v => L`The insurer credits 3% instead of 4% in year 2. Calculate the change in the year-2 profit and explain it.`,
        sol: v => L`<p>\(AV_2\) falls by \(${n(v.base, 2)}(0.01) = ${n(v.dAV, 2)}\). Every policy, whether it dies (benefit \(AV_2+\)ADB) or stays (reserve \(AV_2\)), needs \(AV_2\), so \(Pr_2\) rises by ${n(v.dAV, 2)}: the interest spread widens by 1%.</p>`,
        rubric: v => [[1, L`+${n(v.dAV, 2)}, because \(AV_2\) enters both the death benefit and the reserve`]], lose: '' },
    ],
  },

  /* ================================================================ Q11 */
  {
    id: 'q-gmmb', topic: 7, title: 'GMMB: Black-Scholes cost, hedge, real-world probability and charge', points: 10, excel: true,
    calc() {
      const Fadj = 98000 * Math.pow(0.975, 10), b = AM.bsPut(Fadj, 100000, 0.035, 0.2, 10), p = AM.tpx(60, 10);
      const z = (Math.log(100000 / Fadj) - 0.7) / (0.2 * Math.sqrt(10)), Pz = AM.Phi(z);
      let unit = 0; for (let k = 1; k <= 10; k++) unit += AM.tpx(60, k) * 98000 * Math.pow(0.975, k - 1);
      return { Fadj, b, p, cost: p * b.price, stock: p * b.stock, bond: p * b.bond, z, Pz, joint: p * Pz, unit, c: p * b.price / unit };
    },
    stem: v => L`<p>An insurer sells a 10-year single premium variable annuity to a life aged 60. The premium is 100,000; 2% is deducted at issue and the rest invested in an equity fund, so \(F_0 = 98{,}000\). A management charge of 2.5% of the fund is deducted at the end of each year. On death before 70 the fund value is paid. On survival to 70 the policyholder receives \(\max(F_{10},\,100{,}000)\).</p>
<p>The fund follows geometric Brownian motion with volatility 20% a year. The risk-free rate is 3.5% a year, continuously compounded. Mortality follows SULT and there are no lapses.</p>`,
    parts: [
      { id: 'a', pts: 3, q: v => L`Show that the risk-neutral value at issue of the GMMB is 14,600 to the nearest 100. You should calculate the value to the nearest 1.`,
        sol: v => L`<p>The guarantee pays \(\max(100{,}000 - F_{10},\,0)\) at 70 if alive, where \(F_{10} = 98{,}000(0.975)^{10}S_{10}/S_0\). This is a put on an asset worth \(98{,}000(0.975)^{10} = ${n(v.Fadj, 2)}\) today.</p>
\[ d_1 = \frac{\ln(${n(v.Fadj, 2)}/100{,}000) + (0.035 + 0.02)(10)}{0.2\sqrt{10}} = ${n(v.b.d1, 5)},\qquad d_2 = d_1 - 0.2\sqrt{10} = ${n(v.b.d2, 5)} \]
\[ P = 100{,}000e^{-0.35}\Phi(-d_2) - ${n(v.Fadj, 2)}\,\Phi(-d_1) = 100{,}000e^{-0.35}(${n(v.b.Nmd2, 5)}) - ${n(v.Fadj, 2)}(${n(v.b.Nmd1, 5)}) = ${n(v.b.price, 2)} \]
\[ \text{GMMB value} = {}_{10}p_{60}\,P = ${n(v.p, 5)}(${n(v.b.price, 2)}) = ${n(v.cost, 0)} \approx 14{,}600 \]`,
        rubric: v => [[1, L`Put on the charge-adjusted fund ${n(v.Fadj, 0)}`], [1, L`\(d_1, d_2\) and the put value ${n(v.b.price, 2)}`], [1, L`Times \({}_{10}p_{60}\): ${n(v.cost, 0)}`]],
        lose: L`Using 98,000 or 100,000 as the starting fund (charges ignored), or forgetting the survival factor.` },
      { id: 'b', pts: 2, q: v => L`Calculate the hedge portfolio at issue, and explain why it includes a short position in the fund.`,
        sol: v => L`\[ \text{Fund (stock) part: } -{}_{10}p_{60}\,${n(v.Fadj, 2)}\,\Phi(-d_1) = ${n(v.stock, 2)} \]
\[ \text{Bond part: } {}_{10}p_{60}\,100{,}000e^{-0.35}\Phi(-d_2) = ${n(v.bond, 2)} \]
<p>Total ${n(v.stock + v.bond, 2)}, the GMMB value. The guarantee is a put: it is worth more when the fund falls. The insurer's liability rises as the fund falls, so the hedge must gain when the fund falls, which a short position in the fund does.</p>`,
        rubric: v => [[1, L`Both parts with the minus sign and the survival factor`], [1, L`Reason for the short position (put payoff rises as the fund falls)`]],
        lose: L`The minus sign and the survival factor were the two most common slips in 2026; "the insurer is short because it is a put" without the mechanism scored half.` },
      { id: 'c', pts: 2, q: v => L`Under the real-world measure, \(\ln(S_{10}/S_0) \sim N(0.7,\ 0.2^2\times10)\). Calculate the probability at issue that the insurer pays a GMMB claim, and explain why it is lower than \(\Phi(-d_2)\).`,
        sol: v => L`\[ \Pr(F_{10} < 100{,}000) = \Pr\Big(\ln\tfrac{S_{10}}{S_0} < \ln\tfrac{100{,}000}{${n(v.Fadj, 2)}}\Big) = \Phi\Big(\frac{${n(Math.log(100000 / v.Fadj), 5)} - 0.7}{0.2\sqrt{10}}\Big) = \Phi(${n(v.z, 5)}) = ${n(v.Pz, 5)} \]
\[ \Pr(\text{claim}) = {}_{10}p_{60}(${n(v.Pz, 5)}) = ${n(v.joint, 5)} \]
<p>\(\Phi(-d_2) = ${n(v.b.Nmd2, 5)}\) is the risk-neutral probability, in which the fund grows at the risk-free rate. Real-world equity returns are expected to be higher, so the fund is less likely to end below the guarantee. Risk-neutral probabilities price and hedge; real-world probabilities describe what is likely to happen.</p>`,
        rubric: v => [[1, L`Real-world lognormal probability with survival: ${n(v.joint, 5)}`], [1, L`Risk-neutral vs real-world drift explained`]], lose: '' },
      { id: 'd', pts: 2, q: v => L`The insurer funds the GMMB from part of the 2.5% management charge. Calculate the part of the charge, as a percentage of the fund, that is needed.`,
        sol: v => L`<p>A charge of \(c\) at the end of year \(k\) on a policy in force is \(c\,F_k^-\), where \(F_k^- = 98{,}000(0.975)^{k-1}S_k/S_0\). Under the risk-neutral measure \(E^Q[e^{-rk}S_k/S_0]=1\), so</p>
\[ \text{EPV} = c\sum_{k=1}^{10}{}_kp_{60}\,98{,}000(0.975)^{k-1} = c\,(${n(v.unit, 0)}) \]
\[ c = \frac{${n(v.cost, 2)}}{${n(v.unit, 0)}} = ${pct(v.c, 3)} \]`,
        rubric: v => [[1, L`EPV of charges, survival-weighted, using \(E^Q[e^{-rk}F_k]\)`], [1, L`\(c = ${pct(v.c, 2)}\)`]], lose: '' },
      { id: 'e', pts: 1, q: v => L`State one reason why the cost of hedging the guarantee could exceed the value in (a).`,
        sol: v => L`<p>Rebalancing is discrete, not continuous, so the hedge doesn't track the option exactly (hedging error from large moves). Others: transaction costs; actual volatility higher than 20%; mortality or lapses differing from the basis, leaving the hedge the wrong size.</p>`,
        rubric: v => [[1, L`Any valid reason, explained`]], lose: '' },
    ],
  },

  /* ================================================================ Q12 */
  {
    id: 'q-gmdb-gmib-hedge', topic: 7, title: 'GMDB pricing, a GMIB interest-rate trigger, and a rebalancing error', points: 10, excel: true,
    calc() {
      const rows = []; let tot = 0;
      for (let k = 1; k <= 3; k++) {
        const dq = AM.tpx(70, k - 1) - AM.tpx(70, k), F = 50000 * Math.pow(0.98, k), b = AM.bsPut(F, 50000, 0.03, 0.18, k);
        rows.push({ k, dq, F, b }); tot += dq * b.price;
      }
      let lo = -0.05, hi = 0.08; for (let k = 0; k < 200; k++) { const m = (lo + hi) / 2; if (AM.aDue(80, m) > 10) lo = m; else hi = m; }
      const a2 = AM.aDue(80, 0.02), a3 = AM.aDue(80, 0.03);
      const b0 = AM.bsPut(100, 100, 0.04, 0.25, 2), old = b0.stock * 0.9 + b0.bond * Math.exp(0.04 / 12), b1 = AM.bsPut(90, 100, 0.04, 0.25, 23 / 12);
      return { rows, tot, j: (lo + hi) / 2, a2, a3, jlin: 0.02 + (a2 - 10) / (a2 - a3) * 0.01, b0, old, b1, err: b1.price - old };
    },
    stem: v => L`<p>This question has three independent parts.</p>`,
    parts: [
      { id: 'a', pts: 4, q: v => L`A 3-year variable annuity is issued to a life aged 70. The single premium of 50,000 is invested in full, so \(F_0 = 50{,}000\). A charge of 2% of the fund is deducted at the end of each year. On death in year \(k\) (\(k=1,2,3\)) the insurer pays \(\max(F_k,\,50{,}000)\) at the end of the year. The risk-free rate is 3% continuously compounded, the fund volatility is 18%, and mortality follows SULT. Calculate the risk-neutral value of the GMDB at issue.`,
        sol: v => L`<p>On death in year \(k\) the guarantee costs \(\max(50{,}000 - F_k, 0)\) at time \(k\), with \(F_k = 50{,}000(0.98)^kS_k/S_0\): a \(k\)-year put on an asset worth \(50{,}000(0.98)^k\) today.</p>
<table class="num"><thead><tr><th>\(k\)</th><th>\({}_{k-1|}q_{70}\)</th><th>\(50{,}000(0.98)^k\)</th><th>\(d_1\)</th><th>\(d_2\)</th><th>Put</th></tr></thead><tbody>
${v.rows.map(r => `<tr><td>${r.k}</td><td>${n(r.dq, 6)}</td><td>${n(r.F, 2)}</td><td>${n(r.b.d1, 5)}</td><td>${n(r.b.d2, 5)}</td><td>${n(r.b.price, 2)}</td></tr>`).join('')}</tbody></table>
\[ \text{GMDB value} = \sum_{k=1}^{3}{}_{k-1|}q_{70}\,P_k = ${v.rows.map(r => n(r.dq, 6) + '(' + n(r.b.price, 2) + ')').join(' + ')} = ${n(v.tot, 2)} \]`,
        rubric: v => [[1, L`Each year's payoff as a put on the charge-adjusted fund, with term \(k\)`], [1, L`Deferred death probabilities \({}_{k-1|}q_{70}\)`], [1, L`Three put values`], [1, L`Total ${n(v.tot, 2)}`]],
        lose: L`Using \(q_{70+k-1}\) instead of the deferred probability \({}_{k-1|}q_{70}\) (the 2025 examiners flagged the same slip for year-2 deaths).` },
      { id: 'b', pts: 3, q: v => L`A different contract gives the policyholder the option at age 80 to convert the fund \(F\) into a life annuity-due of \(0.10F\) a year. The insurer prices annuities at age 80 using SULT at the market interest rate \(j\). You are given \(\ddot a_{80} = ${n(v.a2, 4)}\) at \(j=2\%\) and \(${n(v.a3, 4)}\) at \(j=3\%\).<br>(i) Show that the option is in the money when \(\ddot a_{80} > 10\) at the market rate.<br>(ii) Estimate the market rate below which the option is in the money.<br>(iii) Explain why this guarantee cannot be hedged with the equity fund alone.`,
        sol: v => L`<p>(i) Taking the option gives income worth \(0.10F\,\ddot a_{80}(j)\); taking cash gives \(F\). The option is worth \(F\max\big(0.10\,\ddot a_{80}(j) - 1,\ 0\big)\), positive exactly when \(\ddot a_{80}(j) > 10\).</p>
<p>(ii) Linear interpolation: \(j^* \approx 2\% + \frac{${n(v.a2, 4)}-10}{${n(v.a2, 4)}-${n(v.a3, 4)}}(1\%) = ${pct(v.jlin, 2)}\) (exact ${pc(v.j, 2)}). Below about ${pc(v.j, 1)} the option is in the money.</p>
<p>(iii) The payoff depends on the fund value <em>and</em> on interest rates (and mortality) at 80: it is valuable when rates are low and annuities expensive. A position in the equity fund only hedges the fund-value risk; the interest-rate exposure needs interest-rate instruments.</p>`,
        rubric: v => [[1, L`Option value \(F\max(0.1\ddot a_{80}-1,0)\)`], [1, L`\(j^*\approx ${pct(v.jlin, 2)}\)`], [1, L`Depends on market interest rates at 80, not just the fund`]],
        lose: L`In 2026 many answers priced the GMIB as if only the fund mattered. Say what drives the annuity price.` },
      { id: 'c', pts: 3, q: v => L`Ignore mortality and charges. An insurer has sold a 2-year put on one unit of a fund with \(S_0 = K = 100\). The risk-free rate is 4% continuously compounded and the volatility is 25%.<br>(i) Calculate the replicating portfolio at time 0.<br>(ii) One month later \(S = 90\). Calculate the value of the time-0 portfolio before rebalancing, the cost of the new replicating portfolio, and the hedging error.<br>(iii) Explain why the error has this sign.`,
        sol: v => L`<p>(i) \(d_1 = ${n(v.b0.d1, 5)}\), \(d_2 = ${n(v.b0.d2, 5)}\). Stock: \(-100\,\Phi(-d_1) = ${n(v.b0.stock, 4)}\); bond: \(100e^{-0.08}\Phi(-d_2) = ${n(v.b0.bond, 4)}\); total ${n(v.b0.price, 4)}.</p>
<p>(ii) Before rebalancing: \(${n(v.b0.stock / 100, 6)}(90) + ${n(v.b0.bond, 4)}e^{0.04/12} = ${n(v.old, 4)}\).</p>
<p>New put with \(S=90\), \(T = 23/12\): \(d_1 = ${n(v.b1.d1, 5)}\), \(d_2 = ${n(v.b1.d2, 5)}\), value ${n(v.b1.price, 4)} (stock ${n(v.b1.stock, 4)}, bond ${n(v.b1.bond, 4)}).</p>
<p>Hedging error: \(${n(v.b1.price, 4)} - ${n(v.old, 4)} = ${n(v.err, 4)}\): the insurer must add ${n(v.err, 4)} to rebalance.</p>
<p>(iii) Between rebalancing dates the hedge is linear in \(S\), but the put's value is convex in \(S\). After a large move in either direction, the put is worth more than the linear hedge. A 10% fall in a month is large compared with \(0.25\sqrt{1/12}\approx7\%\), so the convexity loss outweighs the time decay the insurer gains.</p>`,
        rubric: v => [[1, L`Initial hedge ${n(v.b0.stock, 4)} and ${n(v.b0.bond, 4)}`], [1, L`Old portfolio ${n(v.old, 4)}, new cost ${n(v.b1.price, 4)}, error ${n(v.err, 4)}`], [1, L`Convexity (gamma) explanation with the size of the move`]], lose: '' },
    ],
  },
  ];

  const root = typeof window !== 'undefined' ? window : global;
  root.QUESTIONS = (root.QUESTIONS || []).concat(QS);
  if (typeof module !== 'undefined' && module.exports) module.exports = QS;
})();

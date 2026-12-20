/* Lessons: topics 4-7 (profit testing, pensions, universal life, embedded options). */
(function () {
  const L = String.raw;
  window.LESSONS = (window.LESSONS || []).concat([

  /* ---------------------------------------------------------------- 4a */
  {
    id: 'profit-test', topic: 4, title: 'Profit testing: vector, signature, NPV, IRR', mins: 45, explorer: 'profit',
    idea: L`A profit test follows one policy's cash flows year by year and asks: what does the shareholder get, and when? The profit vector is "per policy still in force at the start of the year". The profit signature is "per policy sold". Everything else (NPV, IRR, margin, payback) is a summary of the signature at the shareholder's required rate.`,
    body: L`
<h3>One year of cash flow</h3>
<p>Per policy in force at time \(t-1\), with deaths during the year and lapses at the year end:</p>
\[ Pr_t = \big({}_{t-1}V + P - E_t\big)(1+i) \;-\; q^{(d)}_{x+t-1}\,(S + \text{claim exp.}) \;-\; q^{(w)}_{x+t-1}\,CV_t \;-\; p^{(\tau)}_{x+t-1}\,{}_tV. \]
<ul>
<li>\({}_{t-1}V\): the reserve held at the start of the year is an asset that came with the policy.</li>
<li>\(P-E_t\): premium less start-of-year expenses; everything earns the <b>earned rate</b> \(i\) for the year.</li>
<li>Outgo: expected death claims, expected surrender values, and the reserve that must be set up at the year end for every policy still in force.</li>
<li>\(Pr_0\): cash flow at issue: initial expenses not covered by the first premium, plus any reserve or capital required at issue.</li>
</ul>

<h3>Vector vs signature</h3>
\[ \Pi_0 = Pr_0,\qquad \Pi_t = {}_{t-1}p^{(\tau)}_x\;Pr_t \quad (t\ge1). \]
<p>\({}_{t-1}p^{(\tau)}_x\) is the probability the policy is still in force at the start of year \(t\), counting <em>all</em> decrements: deaths and lapses (and, for joint-life policies, whatever ends the contract). Leaving out a survival factor was the most common error in April 2026.</p>

<h3>Summaries, all at the risk discount (hurdle) rate \(r\)</h3>
<ul>
<li><b>NPV</b> \(=\sum_t \Pi_t\,(1+r)^{-t}\).</li>
<li><b>IRR</b>: the rate \(j\) with \(\sum_t \Pi_t(1+j)^{-t}=0\). For a normal pattern (negative at first, then positive) NPV at \(r\) is a decreasing function of \(r\), so <em>IRR > hurdle rate ⇔ NPV at the hurdle rate > 0</em>.</li>
<li><b>Profit margin</b> \(=\dfrac{NPV}{\text{EPV of premiums}}\), with the premiums' EPV also at \(r\) and using in-force probabilities that include lapses: \(\sum_t P\,{}_{t-1}p^{(\tau)}_x(1+r)^{-(t-1)}\).</li>
<li><b>Discounted payback period</b>: the first \(m\) with \(\sum_{t\le m}\Pi_t(1+r)^{-t}\ge0\).</li>
</ul>
<p>Using the earned rate instead of the hurdle rate for NPV or margin is a repeated error. The earned rate is what assets return; the hurdle rate is what shareholders require for the risk they take.</p>

<h3>Multiple state profit tests</h3>
<p>Compute a profit for each state the policy can be in at the start of the year (e.g. \(Pr_t^{(0)}\) healthy, \(Pr_t^{(1)}\) sick), then weight by the probability of being in that state: \(\Pi_t = {}_{t-1}p^{00}_x Pr_t^{(0)} + {}_{t-1}p^{01}_x Pr_t^{(1)}\). Each state's profit uses that state's reserve, premiums and transitions.</p>
<p>Use the explorer to see each piece move as you change assumptions.</p>
`,
    traps: [
      L`Discounting at the earned rate instead of the hurdle rate.`,
      L`Leaving out the in-force probability (deaths <em>and</em> lapses) when turning the profit vector into the signature, or in the EPV of premiums for the margin.`,
      L`Forgetting a reserve required at time 0, or the reserve at the start of year 1, in the year-1 cash flow.`,
    ],
    checks: [
      { q: L`Profit signature \((-200, 120, 110)\). The IRR is 12%. The hurdle rate is 10%. Without calculating, is the NPV at 10% positive?`,
        opts: [L`Yes`, L`No`, L`Cannot tell`, L`Only if the earned rate exceeds 10%`], a: 0,
        why: L`With one sign change, NPV(r) is decreasing in r and equals 0 at the IRR. At 10% < 12%, NPV > 0.` },
      { q: L`What is the profit margin's denominator?`,
        opts: [L`EPV of premiums at the earned rate, survival only`, L`EPV of premiums at the hurdle rate, using in-force probabilities including lapses`, L`First-year premium`, L`Sum of premiums, undiscounted`], a: 1,
        why: L`Margin = NPV / EPV(premiums), both at the hurdle rate, with the same in-force probabilities used in the signature.` },
    ],
  },

  /* ---------------------------------------------------------------- 4b */
  {
    id: 'zeroization', topic: 4, title: 'Reserves, zeroization and premium setting', mins: 35, explorer: 'profit',
    idea: L`Reserves don't change the total cash a policy produces: they change <em>when</em> the shareholder sees it. Money locked in reserves earns the earned rate, while shareholders discount at the hurdle rate. That gap is the whole story behind "why do higher reserves reduce NPV?"`,
    body: L`
<h3>Why negative cash flows after issue are a problem</h3>
<p>A projected negative cash flow in a later year means the policy will need new money from the insurer in that year. It is imprudent to sell a product that needs mid-term funding without having set money aside: that is exactly the job of a reserve.</p>

<h3>Zeroization: the minimum reserves that remove later negatives</h3>
<p>Work <b>backwards</b> from the last year. If \(Pr_t<0\), choose \({}_{t-1}V\) so that \(Pr_t=0\):</p>
\[ \big({}_{t-1}V + P - E_t\big)(1+i) = q\,S + p\,{}_tV \quad\Longrightarrow\quad {}_{t-1}V = \frac{q\,S + p\,{}_tV}{1+i} - P + E_t. \]
<p>Setting up that reserve costs the <em>previous</em> year: \(Pr_{t-1}\) falls by \(p_{x+t-2}\,{}_{t-1}V\) (the reserve is needed for every policy still in force at \(t-1\)). If that makes \(Pr_{t-1}\) negative, repeat. Equivalently: \(Pr^{\text{new}}_{t-1} = Pr^{\text{old}}_{t-1} + p_{x+t-2}\,v_i\,Pr^{\text{old}}_t\) when the whole of a negative \(Pr_t\) is pushed back one year.</p>

<h3>Why NPV falls when you hold reserves</h3>
<p>Holding reserve \(V\) at the end of year \(t-1\) for a policy in force moves money: \(-pV\) at time \(t-1\), and \(+pV(1+i)\) back at time \(t\). Its effect on NPV at rate \(r\) is</p>
\[ pV(1+r)^{-(t-1)}\Big[\frac{1+i}{1+r}-1\Big], \]
<p>which is negative whenever \(i&lt;r\). The reserves earn \(i\) but the shareholder values money at \(r\). For full credit in 2026 you needed to state that comparison. If the hurdle rate is <em>below</em> the earned rate the sign flips, and holding more reserves increases NPV (examiners called this out in 2025).</p>

<h3>Setting a premium to hit a profit objective</h3>
<p>NPV is linear in the premium (each premium adds \(P(1+i)\) to that year's profit before discounting), so write NPV \(= aP - b\) and solve. For a target margin \(\pi\): solve \(aP-b = \pi\cdot P\,\ddot a\) where \(\ddot a\) is the EPV of a unit premium stream at \(r\). Goal Seek in Excel is fine, but describe in the booklet what you set equal to what.</p>
`,
    traps: [
      L`Saying reserves reduce NPV "because money is tied up" without comparing the earned rate to the hurdle rate.`,
      L`Zeroizing forwards instead of backwards from the final year.`,
      L`Forgetting that setting up \({}_{t-1}V\) only applies to policies still in force at \(t-1\).`,
    ],
    checks: [
      { q: L`Earned rate 4%, hurdle rate 12%. The insurer raises reserves. NPV:`,
        opts: [L`Increases`, L`Decreases`, L`Unchanged`, L`Depends on the lapse rate`], a: 1,
        why: L`Reserves move cash later, growing at 4% while being discounted at 12%.` },
      { q: L`Last-year profit \(Pr_3 = -150\) with no reserve. Earned rate 5%. Survival into year 3 from start of year 2 is 0.95. What reserve \({}_2V\) zeroizes year 3, and how much does \(Pr_2\) change?`,
        opts: [L`\({}_2V=150\), \(Pr_2\) falls by 150`, L`\({}_2V=142.86\), \(Pr_2\) falls by 135.71`, L`\({}_2V=142.86\), \(Pr_2\) falls by 142.86`, L`\({}_2V=157.5\), \(Pr_2\) falls by 149.6`], a: 1,
        why: L`\({}_2V(1.05)=150\Rightarrow {}_2V=142.86\); the reserve is needed for 95% of policies: \(0.95\times142.86=135.71\).` },
    ],
  },

  /* ---------------------------------------------------------------- 4c */
  {
    id: 'gains', topic: 4, title: 'Actual vs expected profit; gains by source', mins: 30,
    idea: L`Gains by source split "how much better or worse than expected did we do?" into interest, expenses, mortality and lapses. The total is fixed; the split depends on the order you change the assumptions, because of cross terms.`,
    body: L`
<h3>The two equations</h3>
\[ \text{Expected: } ({}_{t-1}V + P - E)(1+i) - q\,(S - {}_tV) - {}_tV \]
\[ \text{Actual: } ({}_{t-1}V + P - E')(1+i') - q'\,(S - {}_tV) - {}_tV \]
<p>(Writing \(q S + (1-q){}_tV\) as \({}_tV + q(S-{}_tV)\) shows that a death costs the sum at risk.)</p>

<h3>Change one assumption at a time</h3>
<p>Order: interest, then expenses, then mortality (use whatever order the question gives):</p>
\[ \text{Interest: } ({}_{t-1}V + P - E)(i'-i) \]
\[ \text{Expenses: } (E - E')(1+i') \]
\[ \text{Mortality: } (q - q')\,(S - {}_tV) \]
<p>These add up to actual minus expected. Do the expenses step before the interest step and the expense gain becomes \((E-E')(1+i)\) and the interest gain \(({}_{t-1}V + P - E')(i'-i)\): same total, different split. The difference is the cross term \((E-E')(i'-i)\).</p>
<p>For a portfolio, multiply by the number in force at the start of the year, and use <em>actual</em> numbers of deaths: mortality gain \(= (\text{expected deaths} - \text{actual deaths})(S-{}_tV)\).</p>

<h3>Interpreting</h3>
<ul>
<li>A mortality gain on a death benefit means fewer deaths than expected; on an annuity, the sum at risk is negative, so fewer deaths is a <em>loss</em>.</li>
<li>An interest gain on a large reserve can hide an expense loss: report each source separately.</li>
<li>Profit testing uses these same pieces prospectively: "expected profit" is the profit vector on the best-estimate basis.</li>
</ul>
`,
    traps: [
      L`Using \(S\) instead of the sum at risk \(S-{}_tV\) in the mortality gain.`,
      L`Applying the actual interest rate to the expense step in the wrong order.`,
    ],
    checks: [
      { q: L`An annuity block has fewer deaths than expected. The mortality gain is:`,
        opts: [L`Positive`, L`Negative`, L`Zero`, L`Depends on interest`], a: 1,
        why: L`For an annuity, a death releases the reserve and pays nothing: the sum at risk \(0-{}_tV\) is negative. Fewer deaths means fewer releases, a loss.` },
    ],
  },

  /* ---------------------------------------------------------------- 5a */
  {
    id: 'pension-basics', topic: 5, title: 'Pension plan design, salary scales and replacement ratios', mins: 40,
    idea: L`Pension questions are long lists of facts, and most lost points come from a timeline slip: one salary increase too many or too few, past service where projected service was needed. Draw the timeline before you write a formula.`,
    body: L`
<h3>Designs</h3>
<ul>
<li><b>Defined contribution (DC)</b>: contributions accumulate in an account; the member bears investment and longevity risk. Pension = account at retirement ÷ annuity factor.</li>
<li><b>Defined benefit (DB)</b>, with accrual rate \(\alpha\) per year of service:
  <ul>
  <li><b>Final average salary (FAS)</b>: \(\alpha\times n\times\) average salary over the last \(k\) years.</li>
  <li><b>Career average earnings (CAE)</b>: \(\alpha\times\) sum of every year's salary.</li>
  <li><b>Career average revalued earnings (CARE)</b>: each year's salary is first increased by an index (prices or wages) up to retirement, then \(\alpha\times\) the sum.</li>
  </ul></li>
</ul>
<p><b>Replacement ratio</b> = pension income in the first year of retirement ÷ salary in the year just before retirement. It tells the member how much of their working income the plan replaces.</p>

<h3>Salary scales</h3>
<p>\(s_y/s_x\) is the ratio of the salary earned in the year of age \(y\) to \(y+1\) to the salary earned in the year of age \(x\) to \(x+1\). With a constant increase rate \(g\), \(s_y/s_x = (1+g)^{y-x}\).</p>
<p><b>Timeline check.</b> If a member is exactly 45 at the valuation date and you are told the salary for the year just ended (age 44 to 45), then the salary for age \(y\) is that salary times \(s_y/s_{44}\). The final 3-year average for retirement at 65 uses ages 62, 63, 64: \(\tfrac{S}{3}\big(s_{62}+s_{63}+s_{64}\big)/s_{44}\). Count the increases on a quick sketch every time.</p>

<h3>Service tables</h3>
<p>A service table tracks \(l_x\) active members with decrements for withdrawal \(w\), ill-health retirement \(i\), age retirement \(r\), and death \(d\). Probabilities come straight from it, e.g. the probability an active member aged 50 is still active at 60 is \(l_{60}/l_{50}\); the probability of withdrawing at age 55 (between 55 and 56) is \(d^{(w)}_{55}/l_{50}\). Exits usually happen mid-year on average, which is why valuation formulas use half-year discounting and salary averages like \(s_{x+k+\frac12}\) (half way through the year).</p>

<h3>DC: contribution needed for a target</h3>
<p>Accumulate contributions to retirement and set equal to the cost of the target pension:</p>
\[ c\sum_{k} S_k(1+i)^{\text{years to retirement}} = R\cdot S_{\text{final}}\cdot\ddot a^{(12)}_{65}. \]
<p>Write the sum in closed form where you can: with salary growth \(g\) and interest \(i\), the sum is a geometric series in \(\frac{1+g}{1+i}\). If you use Excel, write the general term and the number of terms in the booklet.</p>

<h3>Pension increases</h3>
<p>A pension increasing at rate \(j\) a year (first payment unindexed) is worth \(B\,\ddot a_x\) evaluated at \(i^* = \frac{1+i}{1+j}-1\), because \((1+j)^k v^k = (1+i^*)^{-k}\).</p>
`,
    traps: [
      L`One salary increase too many or too few. Sketch ages, salary years and the valuation date before writing the formula.`,
      L`Using past service only when projecting the final benefit for a replacement ratio (that needs total service at retirement).`,
      L`Ignoring a monthly payment frequency.`,
    ],
    checks: [
      { q: L`A member aged exactly 40 earned 60,000 in the year just ended. Salaries grow 3% a year. Final salary is the salary in the year before retirement at 65. What is it?`,
        opts: [L`\(60{,}000(1.03)^{24}\)`, L`\(60{,}000(1.03)^{25}\)`, L`\(60{,}000(1.03)^{26}\)`, L`\(60{,}000(1.03)^{65}\)`], a: 1,
        why: L`The year just ended is age 39–40. The year before retirement is 64–65: 25 increases later.` },
    ],
  },

  /* ---------------------------------------------------------------- 5b */
  {
    id: 'pension-funding', topic: 5, title: 'Actuarial liability and normal cost: PUC vs TUC', mins: 45, explorer: 'pension',
    idea: L`The actuarial liability is the value of what members have <em>already earned</em>. The normal cost is the value of what they earn <em>this year</em>. PUC and TUC differ only in which salary they use to value earned benefits, and that one choice shapes the whole cost pattern.`,
    body: L`
<h3>The two definitions</h3>
<ul>
<li><b>Actuarial liability (AL)</b>: EPV of benefits for past service, using the method's salary assumption.</li>
<li><b>Normal cost (NC)</b>: EPV of the benefits accruing in the coming year.</li>
</ul>
<p>The equation that ties them together (members active at the start of the year):</p>
\[ AL_t + NC_t = \text{EPV of benefits for exits during the year} + v\,p^{00}\,AL_{t+1}. \]
<p>In words: what you hold, plus this year's contribution, should fund this year's exits plus the liability you'll need a year from now for those still active.</p>

<h3>Projected unit credit (PUC)</h3>
<p>Value accrued benefits using salary <b>projected</b> to the exit date. For age retirement at 65 only, a member aged \(x\) with \(n\) years of service:</p>
\[ AL = \alpha\,n\,\widehat{FAS}\;v^{65-x}\,\frac{l_{65}}{l_x}\,\ddot a^{(12)}_{65},\qquad NC = \alpha\,\widehat{FAS}\;v^{65-x}\,\frac{l_{65}}{l_x}\,\ddot a^{(12)}_{65} = \frac{AL}{n}. \]
<p>\(NC=AL/n\) only in this simple case (no exit benefits with different valuation). A <b>new entrant</b> has \(AL=0\) and \(n=0\), but the normal cost is not zero: it is the value of the one year being earned. Many candidates wrote 0 in 2026.</p>

<h3>Traditional unit credit (TUC)</h3>
<p>Value accrued benefits using <b>current</b> salary (no future increases). The normal cost must then also pay for this year's salary increase on <em>all</em> past service:</p>
\[ NC^{TUC} = \text{EPV of benefit accrued at } t+1 \text{ on salary at } t+1 \;-\; AL^{TUC}_t \]
\[ \phantom{NC^{TUC}} = \alpha\,v^{65-x}\frac{l_{65}}{l_x}\ddot a^{(12)}_{65}\Big[(n+1)\,FAS_{t+1} - n\,FAS_t\Big]\quad(\text{age retirement only}). \]

<h3>Why the patterns differ</h3>
<ul>
<li>Early in a career: TUC values benefits on today's low salary, so its AL and NC are lower than PUC's.</li>
<li>Late in a career: each TUC normal cost includes the salary increase applied to many past years of service ("back-service cost"), so TUC NC rises steeply. PUC paid for future increases all along, so its NC rate rises gently, mainly through discounting and survival.</li>
<li>As a % of salary, PUC normal cost rates rise slowly with age; TUC rates start lower and end much higher. The explorer shows this.</li>
</ul>
<p>Reasonableness check: a normal cost rate should be low for a young member and rise toward retirement.</p>

<h3>Exit benefits</h3>
<p>With a service table, AL and NC include the EPV of each exit benefit: withdrawal (usually a deferred pension based on service to exit), death in service (lump sum or spouse's pension), and early retirement (often reduced). Each term looks like</p>
\[ \sum_k \frac{d^{(\text{exit})}_{x+k}}{l_x}\,v^{k+\frac12}\times(\text{benefit at exit age } x+k+\tfrac12). \]
<p>"Assume no exits before retirement" is reasonable when exit benefits cost the plan about the same as, or less than, the retirement benefit those members would otherwise have earned (e.g. early leavers get a deferred pension worth less than if they stayed). It is not justified just because "people rarely die".</p>

<h3>Early retirement reduction factors</h3>
<p>The actuarially equivalent reduction for retiring at \(y<65\) is the factor that makes the early pension worth the same as the age-65 pension:</p>
\[ \text{factor} = \frac{v^{65-y}\,{}_{65-y}p_y\,\ddot a^{(12)}_{65}}{\ddot a^{(12)}_y}. \]
<p>If the plan's reduction is smaller (its factor is larger), early retirement is subsidised: "generous". State your opinion and the reason, with numbers.</p>
`,
    traps: [
      L`Writing NC = 0 for a new entrant.`,
      L`Forgetting to express a normal cost as a rate (divide by salary) when asked for a contribution rate.`,
      L`Using past + future service when valuing the AL (past service only) or past service only when projecting the final pension (needs total service).`,
      L`Valuing all future contributions when the question asks for one year's.`,
    ],
    checks: [
      { q: L`Under TUC, why does the normal cost for an older member rise steeply?`,
        opts: [L`Because interest discounting is shorter`, L`Because each year's salary increase is applied to all past service, and the NC must pay for it`, L`Because mortality increases`, L`Because PUC overstates the AL`], a: 1,
        why: L`TUC values past benefits on current salary, so each salary rise creates new liability on all past years. With many years of service, that "back-service" piece dominates.` },
      { q: L`A member joins today (no past service). Under PUC, which is true?`,
        opts: [L`AL = 0 and NC = 0`, L`AL = 0 and NC > 0`, L`AL > 0 and NC = 0`, L`AL = NC`], a: 1,
        why: L`Nothing has been earned yet, but a full year will be earned over the coming year.` },
    ],
  },

  /* ---------------------------------------------------------------- 6a */
  {
    id: 'ul-mechanics', topic: 6, title: 'Universal life: account values, Type A and Type B', mins: 40, explorer: 'ul',
    idea: L`A UL policy is a savings account with a life insurance bolted on. Each year: add premium, take off charges, take off the cost of insuring the part of the death benefit the account doesn't cover, credit interest. Build it from that sentence, not from a memorised formula.`,
    body: L`
<h3>The account value recursion</h3>
\[ AV_t = \big(AV_{t-1} + P_t - EC_t - CoI_t\big)\,(1+i^c_t) \]
<p>\(EC_t\) expense charges, \(i^c_t\) the credited rate. The cost of insurance is charged at the start of the year for the <b>net amount at risk</b> at the end of the year, discounted at a rate \(i^q\):</p>
\[ CoI_t = q^*_{x+t-1}\,v_{i^q}\,\big(DB_t - AV_t\big), \]
<p>where \(q^*\) is the COI rate (often a multiple of a table rate).</p>

<h3>Type A and Type B</h3>
<ul>
<li><b>Type A</b>: level death benefit \(DB_t = FA\) (face amount). The net amount at risk \(FA-AV_t\) <em>shrinks</em> as the account grows. Because \(AV_t\) appears on both sides, solve:
\[ AV_t = \frac{\big(AV_{t-1}+P_t-EC_t-q^*v_{i^q}FA\big)(1+i^c)}{1-q^*v_{i^q}(1+i^c)}. \]</li>
<li><b>Type B</b>: \(DB_t = AV_t + ADB\), with a level additional death benefit. The amount at risk is always \(ADB\), so \(CoI_t = q^*v_{i^q}ADB\) and there is no circularity.</li>
</ul>
<p>Treating the face amount as the amount at risk in a Type A policy (forgetting to deduct \(AV_t\)) is a frequent error.</p>

<h3>Corridor factors</h3>
<p>Tax rules (in the US) require a minimum insurance element: \(DB_t\ge\gamma_t AV_t\). If the account is large enough that \(\gamma_tAV_t\) exceeds the normal death benefit, the death benefit becomes \(\gamma_tAV_t\) and the COI is charged on \((\gamma_t-1)AV_t\). Compute assuming the normal benefit; if \(\gamma_tAV_t\) beats it, redo the year with the corridor benefit.</p>

<h3>Surrender and the shape of the account</h3>
<ul>
<li>Cash value \(CV_t = AV_t - SC_t\). Surrender charges recover acquisition expenses on early lapses and shrink to zero.</li>
<li>Sketch: the account <b>jumps</b> at each premium date (premium less charges taken immediately) and then <b>grows smoothly</b> with interest through the year. A charge taken at a date is a jump <em>down</em>. Label both axes and the key values.</li>
<li>"Policy deductions" means <em>all</em> charges (expense charges and COI), not only COI.</li>
</ul>

<h3>Where the insurer's profit comes from</h3>
<p>If the insurer holds the account value as its reserve and earns rate \(i\), one year's profit per policy is</p>
\[ \underbrace{(AV_{t-1}+P-EC-CoI)(i-i^c)}_{\text{interest spread}} + \underbrace{(EC-E)(1+i)}_{\text{expense margin}} + \underbrace{CoI(1+i) - q\,(DB-AV_t)}_{\text{mortality margin}} + \underbrace{q^{(w)}SC_t}_{\text{surrender charges}}. \]
<p>Each term is a margin between what is charged or credited and what actually happens. That decomposition answers most "explain why the profit is…" questions.</p>
`,
    traps: [
      L`Charging COI on the face amount for a Type A policy instead of on \(FA-AV_t\).`,
      L`Plugging into a memorised formula instead of writing the start-of-year cash flows and accumulating them.`,
      L`Missing interest within the year on an AV graph, or forgetting the jump at a premium date.`,
    ],
    checks: [
      { q: L`Type B UL. The account value doubles. What happens to the COI charge (same age)?`,
        opts: [L`Halves`, L`Doubles`, L`Unchanged, because it depends on ADB only`, L`Falls to zero`], a: 2,
        why: L`For Type B the amount at risk is the level ADB, unless the corridor applies.` },
      { q: L`Type A UL with face amount 100,000. A larger account value means:`,
        opts: [L`Higher COI, because the death benefit increases`, L`Lower COI, because the net amount at risk \(FA-AV\) is smaller`, L`Same COI`, L`COI depends only on age`], a: 1,
        why: L`The death benefit is fixed at FA; the account covers more of it, so the insurer insures less.` },
    ],
  },

  /* ---------------------------------------------------------------- 6b */
  {
    id: 'ul-nlg', topic: 6, title: 'No-lapse guarantees and UL profit testing', mins: 35,
    idea: L`A no-lapse guarantee keeps the insurance in force even if the account runs dry, as long as the policyholder met the premium conditions. The insurer's extra liability is the shortfall between what the guaranteed cover is worth and what the account can pay for.`,
    body: L`
<h3>What a no-lapse guarantee (NLG) is</h3>
<p>Normally, if the account value hits zero the policy lapses. With an NLG, the death benefit stays in force (for a period or for life) provided the policyholder paid the required minimum premiums. It is not a "short-pay" option: the policyholder still has to meet the premium condition.</p>

<h3>Reserve for the guarantee</h3>
<p>At time \(t\), if the conditions have been met, the insurer must be able to provide the guaranteed cover. The account value is available to pay for it until it is used up. The extra reserve is the shortfall, floored at zero:</p>
\[ {}_tV^{NLG} = \max\Big(\text{EPV of guaranteed benefits} - \text{EPV of future guaranteed premiums} - AV_t,\ 0\Big). \]
<p>For a Type A policy with face amount \(FA\) guaranteed to age \(x+n\) and no further premiums required, at time \(t\) (age \(y=x+t\)):</p>
\[ {}_tV^{NLG} = \max\big(FA\,A^{\;1}_{y:\overline{n-t|}} - AV_t,\ 0\big). \]
<p>For a last-survivor or joint policy, use the right insurance factor for whichever lives are alive at \(t\). Forgetting to deduct the account value was the most common error in 2026; in 2025 only about 15% of candidates could calculate the reserve at all.</p>

<h3>Why insurers offer NLGs, and the risks</h3>
<ul>
<li>Advantages: competitive selling point; premium conditions encourage policyholders to keep paying, which improves persistency and profit.</li>
<li>Risks: if investment returns or interest rates are low, many guarantees end up "in the money" at the same time (not diversifiable); reserves must be held, often late in the policy; policyholders may optimise (pay the minimum and rely on the guarantee).</li>
</ul>

<h3>Profit testing a UL policy</h3>
<p>Project the account on the policy's crediting and charging basis first. Then project the insurer's cash flows per policy in force at \(t-1\) on the best-estimate basis:</p>
\[ Pr_t = (AV_{t-1}+P_t-E_t)(1+i) - q^{(d)}DB_t - q^{(w)}CV_t - p^{(\tau)}AV_t \]
<p>(with the account value as the reserve, plus any extra reserve such as for an NLG). Then the same signature, NPV, IRR, margin and payback calculations as for traditional business. A stress test changes one assumption (lower interest, higher lapses, heavier mortality) and shows which margin is most exposed.</p>
`,
    traps: [
      L`Not deducting the account value in the NLG reserve.`,
      L`Confusing an NLG with a short-pay (limited premium) option.`,
    ],
    checks: [
      { q: L`At time 20 the guaranteed cover is worth \(FA\,A^1 = 18{,}950\) and \(AV_{20}=26{,}400\). No more premiums are required. What is the NLG reserve?`,
        opts: [L`18,950`, L`0`, L`7,450`, L`45,350`], a: 1,
        why: L`The account already covers more than the guaranteed cover is worth: \(\max(18{,}950-26{,}400,0)=0\).` },
    ],
  },

  /* ---------------------------------------------------------------- 7a */
  {
    id: 'va-guarantees', topic: 7, title: 'Variable annuity guarantees and their payoffs', mins: 35,
    idea: L`Every guarantee is "the insurer tops the fund up to a floor when something happens". What changes between GMMB, GMDB, GMIB and GMWB is <em>when</em> the floor applies and <em>what</em> it is measured against.`,
    body: L`
<h3>The fund</h3>
<p>With a management charge \(m\) deducted at the end of each year, \(F_t = F_{t-1}\,\frac{S_t}{S_{t-1}}\,(1-m)\), so \(F_t = F_0\,\frac{S_t}{S_0}\,(1-m)^t\). With a continuously deducted charge at rate \(m\), the factor is \(e^{-mt}\) instead. Read which one the question uses: in 2024 using 0.98 instead of \(e^{-0.02}\) cost a small deduction.</p>

<h3>Payoffs</h3>
<ul>
<li><b>GMMB</b> (maturity): at time \(n\), if alive, \(\max(G - F_n, 0)\).</li>
<li><b>GMDB</b> (death): on death at \(t\), \(\max(G_t - F_t, 0)\). \(G_t\) may be the premium, a roll-up (premium accumulated at a guaranteed rate) or a ratchet (highest past anniversary fund value).</li>
<li><b>GMAB</b> (accumulation): like a GMMB, but the contract continues after the top-up.</li>
<li><b>GMIB</b> (income): at maturity, the policyholder may convert a benefit base \(BB\) into an annuity at a guaranteed rate \(g\) (annual income \(g\cdot BB\)). The insurer's cost is \(\max\big(g\,BB\,\ddot a_{x+n}(\text{market}) - F_n, 0\big)\): it depends on interest rates and mortality <em>at maturity</em>. If market rates are high, annuities are cheap and the guarantee may be worthless; if rates are low, it is valuable.</li>
<li><b>GMWB</b> (withdrawal): the policyholder can withdraw a set amount each year until a guaranteed total has been taken, even if the fund runs out. The insurer pays the remaining withdrawals after the fund is exhausted.</li>
</ul>
<p>The guaranteed annuitisation rate in a GMIB has an implied interest rate: solve \(\ddot a_{x+n} = 1/g\) on the given mortality. A higher annuity factor corresponds to a lower interest rate.</p>

<h3>Resets</h3>
<p>A reset lets the policyholder raise the guarantee to the current fund value, usually restarting the term (for example, a 10-year minimum from the reset date). Insurers like resets because they stop policyholders surrendering out-of-the-money contracts and buying new ones. Risks: older contracts stay on the books, and many policyholders reset at the same time after strong markets, concentrating guarantee maturities.</p>
`,
    traps: [
      L`Forgetting the survival probability: the GMMB is paid only if alive at maturity.`,
      L`Mixing up continuous and annual management charges.`,
      L`Using the original term after time has passed (e.g. 10 years instead of the 7 remaining).`,
    ],
    checks: [
      { q: L`A GMIB guarantees an income of 7% of the benefit base from age 75. At maturity, market interest rates turn out much higher than the rate implied by the 7% rate. The guarantee is:`,
        opts: [L`More valuable`, L`Less valuable, possibly worthless`, L`Unaffected`, L`Always exercised`], a: 1,
        why: L`High rates make market annuities cheap: the fund buys more income than the guarantee offers.` },
    ],
  },

  /* ---------------------------------------------------------------- 7b */
  {
    id: 'va-pricing', topic: 7, title: 'Pricing guarantees with Black–Scholes', mins: 45, explorer: 'gmmb',
    idea: L`A GMMB is a put option on the fund, paid only if the policyholder is alive. If mortality is diversifiable and independent of markets, its price is "probability of survival × Black–Scholes put price", with the fund adjusted for charges.`,
    body: L`
<h3>The formula</h3>
<p>For a GMMB of \(G\) at time \(n\), fund \(F_0\) after any initial deduction, annual charge \(m\):</p>
\[ \pi(0) = {}_np_x\Big[G\,e^{-rn}\,\Phi(-d_2) - F_0(1-m)^n\,\Phi(-d_1)\Big] \]
\[ d_1 = \frac{\ln\!\big(F_0(1-m)^n/G\big) + (r+\tfrac12\sigma^2)n}{\sigma\sqrt n},\qquad d_2 = d_1-\sigma\sqrt n. \]
<p>The formula sheet has the Black–Scholes put. The only modification is the charges: \(F_0(1-m)^n\) plays the role of the stock price (charges act like dividends). For continuous charges use \(F_0e^{-mn}\).</p>

<h3>Why risk-neutral pricing</h3>
<p>The price is the cost of a portfolio that replicates the payoff, and replication doesn't depend on the real-world drift \(\mu\). So the price uses the risk-free rate \(r\), not the expected return. The real-world drift matters for questions like "what is the probability the guarantee ends in the money?", which use \(\mu\):</p>
\[ \ln\frac{S_n}{S_0}\sim N(\mu n,\ \sigma^2 n)\ \Rightarrow\ \Pr(F_n&lt;G) = \Phi\!\left(\frac{\ln\!\big(G/(F_0(1-m)^n)\big) - \mu n}{\sigma\sqrt n}\right), \]
<p>times \({}_np_x\) if you need "survives and the guarantee pays". Check the question's parameterisation of the lognormal before using this.</p>

<h3>GMDB</h3>
<p>If the death benefit is paid at the end of the year of death, add up one put per year:</p>
\[ \pi_{DB}(0) = \sum_{k=1}^n {}_{k-1|}q_x\;\text{Put}\big(F_0(1-m)^k,\ G_k,\ k\big). \]
<p>Each put uses its own maturity \(k\) and that year's guarantee \(G_k\) (which grows for a roll-up).</p>

<h3>Paying for it</h3>
<p>The guarantee is funded by part of the management charge. Value that income on the same risk-neutral basis: the fund grows at \(r\) and is discounted at \(r\), so the discounted fund at time \(k\) has expected value \(F_0\) times the charge factors taken up to \(k\) (e.g. \(F_0(1-m)^k\)). Each charge payment is then worth (probability the policy is in force) × (charge rate) × (that adjusted fund value). Setting the total equal to the option cost gives the fair charge. To answer "is the charge sufficient", compare the two values and state which is larger.</p>
`,
    traps: [
      L`Ignoring an initial expense deduction from the premium before it goes into the fund.`,
      L`Forgetting \({}_np_x\).`,
      L`Using the real-world drift \(\mu\) in the price, or \(r\) in a real-world probability.`,
    ],
    checks: [
      { q: L`In pricing a GMMB, which rate appears in \(d_1\)?`,
        opts: [L`The fund's expected return \(\mu\)`, L`The risk-free rate \(r\)`, L`The hurdle rate`, L`The management charge only`], a: 1,
        why: L`Black–Scholes prices by replication under the risk-neutral measure, where every asset is expected to earn \(r\).` },
    ],
  },

  /* ---------------------------------------------------------------- 7c */
  {
    id: 'va-hedging', topic: 7, title: 'Delta hedging and discrete rebalancing', mins: 35, explorer: 'gmmb',
    idea: L`The replicating portfolio for a GMMB is short the fund's underlying asset and long bonds. Short, because the guarantee becomes more expensive exactly when the market falls, and a short position gains exactly then.`,
    body: L`
<h3>The replicating portfolio at time 0</h3>
\[ \text{Stock: } -{}_np_x\,F_0(1-m)^n\,\Phi(-d_1)\qquad\text{Bonds: } {}_np_x\,G\,e^{-rn}\,\Phi(-d_2). \]
<p>The two add up to the option price. In April 2026 many candidates lost credit by dropping the minus sign (it is a <em>short</em> position) or the survival probability.</p>

<h3>Why short? (write the mechanism, not the sign)</h3>
<p>If the market falls, the fund falls, and the guarantee is more likely to pay and pays more: its value rises. A short position in the underlying gains value when the market falls. So the hedge's value moves with the guarantee's cost, which is what "replicating" means. Saying "it is short because the sign is negative" earned no credit.</p>

<h3>Rebalancing</h3>
<p>\(\Phi(-d_1)\) changes as the market moves and time passes, so the hedge must be adjusted.</p>
<ul>
<li>At a rebalancing date \(t\): bring forward the old portfolio (stock at its new price, bonds with interest), and compare it with the portfolio now required. The difference is the <b>hedging error</b> (a cost if positive).</li>
<li>In continuous time with Black–Scholes assumptions the errors vanish. With discrete rebalancing they don't, and they are larger when the market moves a lot between dates.</li>
<li>More frequent rebalancing: smaller errors, more transaction costs. Less frequent: lower costs, bigger tracking errors. Also exposed to model risk (volatility isn't constant, markets jump) and basis risk (the fund isn't exactly the hedging index).</li>
<li>Mortality: the hedge is sized on expected survivors. If deaths differ from expected, the hedge has to be resized, adding to error.</li>
</ul>

<h3>Deterministic profit testing of equity-linked contracts</h3>
<p>Project the fund under a given scenario, the charges the insurer receives, its expenses, the guarantee payouts and any reserves, then the same profit measures as before. Stress tests: a market fall in year 1, low returns throughout, higher lapses. The guarantee cost only appears in scenarios where the fund ends below the guarantee, which is why a single best-estimate scenario can make a guaranteed product look riskless.</p>
`,
    traps: [
      L`Leaving out the minus sign or \({}_np_x\) in the stock position.`,
      L`Explaining the short position by the sign of a number instead of by what the hedge does when markets fall.`,
    ],
    checks: [
      { q: L`After a market fall, what happens to the size of the short stock position needed to hedge a GMMB?`,
        opts: [L`The number of units held short falls`, L`The number of units held short rises`, L`Unchanged`, L`It flips to a long position`], a: 1,
        why: L`The put moves further into the money, so \(\Phi(-d_1)\), the units short per unit of (charge-adjusted) fund, rises.` },
    ],
  },
  ]);
})();

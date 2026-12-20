/* Written-answer practice bank, part A (topics 1-4). Original questions in the style of ALTAM.
   Every number is computed from AM at load time, so question, solution and rubric always agree. */
(function () {
  const L = String.raw;
  const AM = (typeof window !== 'undefined' ? window : global).AM;
  const n = (x, d) => AM.fmt(x, d);

  const QS = [

  /* ================================================================ Q1 */
  {
    id: 'q-hsd-euler', topic: 1, title: 'Disability model: Kolmogorov, Euler and the Markov assumption', points: 10, excel: true,
    calc() {
      const m01 = a => 0.03 + 0.002 * (a - 50), m10 = () => 0.25, m02 = a => 0.004 + 0.0004 * (a - 50), m12 = a => 3 * m02(a);
      const rows = [{ t: 0, p00: 1, p01: 0 }];
      for (let k = 0; k < 2; k++) {
        const a = 50 + 0.5 * k, r = rows[k];
        r.a = a; r.m01 = m01(a); r.m10 = m10(a); r.m02 = m02(a); r.m12 = m12(a);
        r.d00 = r.p01 * r.m10 - r.p00 * (r.m01 + r.m02);
        r.d01 = r.p00 * r.m01 - r.p01 * (r.m10 + r.m12);
        rows.push({ t: 0.5 * (k + 1), p00: r.p00 + 0.5 * r.d00, p01: r.p01 + 0.5 * r.d01 });
      }
      const exact = AM.eulerKFE(3, (i, j, a) => (i === 0 && j === 1 ? m01(a) : i === 1 && j === 0 ? m10(a) : i === 0 && j === 2 ? m02(a) : i === 1 && j === 2 ? m12(a) : 0), 50, 1, 0.0005);
      return { rows, pbar: Math.exp(-0.0352), p00exact: exact.P[exact.P.length - 1][0][0] };
    },
    stem: v => L`<p>An insurer uses a healthy (State 0), sick (State 1), dead (State 2) Markov model for disability income insurance. For a life aged \(x\):</p>
\[ \mu^{01}_x = 0.03 + 0.002(x-50),\quad \mu^{10}_x = 0.25,\quad \mu^{02}_x = 0.004+0.0004(x-50),\quad \mu^{12}_x = 3\,\mu^{02}_x. \]
<p>A policyholder is healthy at age 50.</p>`,
    parts: [
      { id: 'a', pts: 2, q: v => L`Write down the Kolmogorov forward differential equations for \({}_tp^{00}_{50}\) and \({}_tp^{01}_{50}\).`,
        sol: v => L`\[ \frac{d}{dt}{}_tp^{00}_{50} = {}_tp^{01}_{50}\,\mu^{10}_{50+t} - {}_tp^{00}_{50}\big(\mu^{01}_{50+t}+\mu^{02}_{50+t}\big) \]
\[ \frac{d}{dt}{}_tp^{01}_{50} = {}_tp^{00}_{50}\,\mu^{01}_{50+t} - {}_tp^{01}_{50}\big(\mu^{10}_{50+t}+\mu^{12}_{50+t}\big) \]
<p>Boundary conditions \({}_0p^{00}_{50}=1,\ {}_0p^{01}_{50}=0\).</p>`,
        rubric: v => [[1, L`\({}_tp^{00}\): inflow from State 1 at \(\mu^{10}\), outflow at \(\mu^{01}+\mu^{02}\), intensities at age \(50+t\)`], [1, L`\({}_tp^{01}\): inflow from State 0 at \(\mu^{01}\), outflow at \(\mu^{10}+\mu^{12}\)`]],
        lose: L`One term per arrow in or out of the state. Writing the general equation with \(i,j,k\) and not applying it to this model scores little.` },
      { id: 'b', pts: 3, q: v => L`Using Euler's forward method with step \(h=0.5\), show that \({}_1p^{00}_{50} = 0.97\) to the nearest 0.01. You should calculate the value to the nearest 0.0001. Also calculate \({}_1p^{01}_{50}\).`,
        sol: v => { const r = v.rows; return L`<p>Euler: \({}_{t+h}p^{0j}_{50} \approx {}_tp^{0j}_{50} + h\,\frac{d}{dt}{}_tp^{0j}_{50}\), with the derivative evaluated at \(t\) (intensities at age \(50+t\)).</p>
<table class="num"><thead><tr><th>\(t\)</th><th>age</th><th>\(\mu^{01}\)</th><th>\(\mu^{02}\)</th><th>\(\mu^{12}\)</th><th>\({}_tp^{00}\)</th><th>\({}_tp^{01}\)</th><th>\(\frac{d}{dt}p^{00}\)</th><th>\(\frac{d}{dt}p^{01}\)</th></tr></thead><tbody>
<tr><td>0</td><td>50</td><td>${n(r[0].m01, 3)}</td><td>${n(r[0].m02, 4)}</td><td>${n(r[0].m12, 4)}</td><td>1</td><td>0</td><td>${n(r[0].d00, 5)}</td><td>${n(r[0].d01, 5)}</td></tr>
<tr><td>0.5</td><td>50.5</td><td>${n(r[1].m01, 3)}</td><td>${n(r[1].m02, 4)}</td><td>${n(r[1].m12, 4)}</td><td>${n(r[1].p00, 4)}</td><td>${n(r[1].p01, 4)}</td><td>${n(r[1].d00, 5)}</td><td>${n(r[1].d01, 5)}</td></tr>
<tr><td>1</td><td>51</td><td></td><td></td><td></td><td><b>${n(r[2].p00, 4)}</b></td><td><b>${n(r[2].p01, 4)}</b></td><td></td><td></td></tr></tbody></table>
<p>Step 1: \({}_{0.5}p^{00} = 1 + 0.5\big(0 - 1(0.034)\big) = ${n(r[1].p00, 4)}\); \({}_{0.5}p^{01} = 0 + 0.5(0.03) = ${n(r[1].p01, 4)}\).</p>
<p>Step 2: \({}_{1}p^{00} = ${n(r[1].p00, 4)} + 0.5\big(${n(r[1].p01, 4)}(0.25) - ${n(r[1].p00, 4)}(${n(r[1].m01 + r[1].m02, 4)})\big) = ${n(r[2].p00, 4)} \approx 0.97\)</p>
<p>\({}_{1}p^{01} = ${n(r[1].p01, 4)} + 0.5\big(${n(r[1].p00, 4)}(${n(r[1].m01, 3)}) - ${n(r[1].p01, 4)}(${n(r[1].m10 + r[1].m12, 4)})\big) = ${n(r[2].p01, 4)}\)</p>`; },
        rubric: v => [[1, L`Euler update stated, derivative evaluated at the start of each step`], [1, L`Correct values at \(t=0.5\): ${n(v.rows[1].p00, 4)} and ${n(v.rows[1].p01, 4)}`], [1, L`Intensities updated to age 50.5; \({}_1p^{00}={}${n(v.rows[2].p00, 4)}\) and \({}_1p^{01}={}${n(v.rows[2].p01, 4)}\)`]],
        lose: L`Using age-50 intensities in the second step. Writing only 0.97 (the question gave you that). Show your own four-decimal value.` },
      { id: 'c', pts: 2, q: v => L`Calculate \({}_1p^{\overline{00}}_{50}\) exactly. Explain why it is smaller than \({}_1p^{00}_{50}\).`,
        sol: v => L`\[ {}_1p^{\overline{00}}_{50} = \exp\!\Big(-\int_0^1 \big(\mu^{01}_{50+s}+\mu^{02}_{50+s}\big)ds\Big) = \exp\!\Big(-\int_0^1 (0.034 + 0.0024s)\,ds\Big) = e^{-0.0352} = ${n(v.pbar, 4)} \]
<p>\({}_1p^{\overline{00}}\) counts only lives who never leave State 0. \({}_1p^{00}\) also includes lives who fall sick and recover within the year (0 → 1 → 0), so it is larger. (The exact value of \({}_1p^{00}_{50}\) is ${n(v.p00exact, 4)}; Euler's estimate differs slightly from it.)</p>`,
        rubric: v => [[1, L`Integral of the total exit intensity with the age-dependent forms, evaluated: ${n(v.pbar, 4)}`], [1, L`Reason: \({}_1p^{00}\) includes sick-then-recovered paths`]],
        lose: L`Treating the intensities as constant at their age-50 values, or saying "because of Euler's method".` },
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
    calc() {
      const g = { a00: 11.0424, a01: 1.3189, A02: 0.10844 };
      const P = (500 + 20000 * g.a01 + 50000 * g.A02) / (0.95 * g.a00);
      const Pu = 3079, V0m = 1825, V1 = 64585, d = Math.log(1.05);
      const V0p = V0m + 0.95 * Pu, m01 = 0.05, m02 = 0.008, m10 = 0.25, m12 = 0.024;
      const t1 = d * V0p, t2 = m01 * (V1 - V0p), t3 = m02 * (50000 - V0p), dV = t1 - t2 - t3;
      return { g, P, Pu, V0m, V1, d, V0p, t1, t2, t3, dV, V105: V0p + 0.5 * dV };
    },
    stem: v => L`<p>A 20-year disability income policy is issued to a healthy life aged 50, using the healthy (0) – sick (1) – dead (2) model of the previous question, with \(\delta = \ln 1.05\).</p>
<ul><li>A sickness benefit of 20,000 a year is paid continuously while the policyholder is sick, during the 20-year term.</li>
<li>A death benefit of 50,000 is paid immediately on death within the term, from either state.</li>
<li>Level premiums \(P\) are payable annually in advance for at most 20 years while the policyholder is healthy. Premiums are waived while sick.</li>
<li>Expenses: 500 at issue, plus 5% of every premium paid.</li></ul>
<p>You are given: \(\ddot a^{00}_{50:\overline{20|}} = ${n(v.g.a00, 4)}\), \(\bar a^{01}_{50:\overline{20|}} = ${n(v.g.a01, 4)}\), \(\bar A^{02}_{50:\overline{20|}} = ${n(v.g.A02, 5)}\) (death within 20 years from either state).</p>`,
    parts: [
      { id: 'a', pts: 2, q: v => L`Show that \(P = 3{,}080\) to the nearest 10. You should calculate the value to the nearest 0.1.`,
        sol: v => L`<p>Equivalence principle, gross premium:</p>
\[ 0.95\,P\,\ddot a^{00}_{50:\overline{20|}} = 500 + 20{,}000\,\bar a^{01}_{50:\overline{20|}} + 50{,}000\,\bar A^{02}_{50:\overline{20|}} \]
\[ P = \frac{500 + 20{,}000(${n(v.g.a01, 4)}) + 50{,}000(${n(v.g.A02, 5)})}{0.95(${n(v.g.a00, 4)})} = \frac{${n(500 + 20000 * v.g.a01 + 50000 * v.g.A02, 1)}}{${n(0.95 * v.g.a00, 5)}} = ${n(v.P, 1)} \]`,
        rubric: v => [[1, L`Equation of value: premiums on \(\ddot a^{00}\) with the 95% loading; 500 + both benefits`], [1, L`Substitution and \(P = ${n(v.P, 1)}\)`]],
        lose: L`Using \(\ddot a_{50:\overline{20|}}\) for premiums, or forgetting the 5% expense on premiums.` },
      { id: 'b', pts: 1, q: v => L`Explain why the premium is valued using \(\ddot a^{00}_{50:\overline{20|}}\) and not \(\ddot a_{50:\overline{20|}}\).`,
        sol: v => L`<p>Premiums are paid only while the policyholder is healthy: they are waived during sickness. \(\ddot a^{00}\) is paid at each date the life is in State 0, including after recovering from sickness; \(\ddot a_{50:\overline{20|}}\) would also count dates on which the life is alive but sick.</p>`,
        rubric: v => [[1, L`Waiver while sick; \(\ddot a^{00}\) counts only dates in State 0 (including after recovery)`]], lose: '' },
      { id: 'c', pts: 3, q: v => L`Let \({}_tV^{(i)}\) be the gross premium policy value at time \(t\) for a policy in State \(i\). Write down Thiele's differential equations for \({}_tV^{(0)}\) and \({}_tV^{(1)}\) for non-integer \(t\), \(0&lt;t&lt;20\).`,
        sol: v => L`<p>Between premium dates there are no premium or expense cash flows (they are paid at integer times), so:</p>
\[ \frac{d}{dt}{}_tV^{(0)} = \delta\,{}_tV^{(0)} - \mu^{01}_{50+t}\big({}_tV^{(1)} - {}_tV^{(0)}\big) - \mu^{02}_{50+t}\big(50{,}000 - {}_tV^{(0)}\big) \]
\[ \frac{d}{dt}{}_tV^{(1)} = \delta\,{}_tV^{(1)} - 20{,}000 - \mu^{10}_{50+t}\big({}_tV^{(0)} - {}_tV^{(1)}\big) - \mu^{12}_{50+t}\big(50{,}000 - {}_tV^{(1)}\big) \]`,
        rubric: v => [[1, L`No premium or expense term in either equation (annual premiums)`], [1, L`State 0: sum at risk on sickness \(V^{(1)}-V^{(0)}\) and on death \(50{,}000-V^{(0)}\)`], [1, L`State 1: \(-20{,}000\) benefit rate, recovery and death terms`]],
        lose: L`Including \(P\) as a continuous rate (it is paid annually). A generic \(\sum_j\mu^{ij}(\dots)\) with no application earned no credit in 2026.` },
      { id: 'd', pts: 3, q: v => L`You are given \({}_{10}V^{(0)} = ${n(v.V0m, 0)}\) just before the premium due at time 10, \({}_{10}V^{(1)} = ${n(v.V1, 0)}\), and \(P=${n(v.Pu, 0)}\). Use Euler's method with \(h=0.5\), starting from the value just after the premium at time 10, to estimate \({}_{10.5}V^{(0)}\).`,
        sol: v => L`<p>Jump at the premium date (premium received, less 5% expense):</p>
\[ {}_{10^+}V^{(0)} = {}_{10^-}V^{(0)} + 0.95P = ${n(v.V0m, 0)} + 0.95(${n(v.Pu, 0)}) = ${n(v.V0p, 2)} \]
<p>At age 60: \(\mu^{01}=0.05,\ \mu^{02}=0.008\).</p>
\[ \frac{d}{dt}{}_tV^{(0)}\Big|_{10^+} = ${n(v.d, 6)}(${n(v.V0p, 2)}) - 0.05(${n(v.V1, 0)} - ${n(v.V0p, 2)}) - 0.008(50{,}000 - ${n(v.V0p, 2)}) \]
\[ = ${n(v.t1, 2)} - ${n(v.t2, 2)} - ${n(v.t3, 2)} = ${n(v.dV, 2)} \]
\[ {}_{10.5}V^{(0)} \approx ${n(v.V0p, 2)} + 0.5(${n(v.dV, 2)}) = ${n(v.V105, 2)} \]`,
        rubric: v => [[1, L`Starts from \({}_{10^+}V^{(0)} = ${n(v.V0p, 2)}\) (premium net of 5% added)`], [1, L`Derivative with age-60 intensities, no premium term: ${n(v.dV, 2)}`], [1, L`Euler step: ${n(v.V105, 2)}`]],
        lose: L`Starting from the value before the premium, or adding the premium into the derivative. Both were common in April 2026.` },
      { id: 'e', pts: 1, q: v => L`Explain why \({}_tV^{(1)}\) does not jump at time 10.`,
        sol: v => L`<p>No premium is paid in State 1 (premiums are waived while sick) and there is no other lump-sum cash flow at time 10 in State 1, so the policy value is continuous there.</p>`,
        rubric: v => [[1, L`Premium waived in State 1, so no cash flow and no jump`]], lose: '' },
    ],
  },

  /* ================================================================ Q3 */
  {
    id: 'q-mdt-mle', topic: 1, title: 'Multiple decrements and maximum likelihood', points: 10, excel: false,
    calc() {
      const pt = 0.994 * 0.988, qt = 1 - pt, qd = qt * Math.log(0.994) / Math.log(pt), qc = qt * Math.log(0.988) / Math.log(pt), qw = pt * 0.05;
      const A = AM.mle(27, 2150), B = AM.mle(18, 2400), diff = A.mu - B.mu, sd = Math.sqrt(A.varMu + B.varMu);
      return { pt, qt, qd, qc, qw, A, B, diff, sd, lo: diff - 1.96 * sd, hi: diff + 1.96 * sd };
    },
    stem: v => L`<p>A critical illness (CI) policy for lives aged 60 has three decrements: death (\(d\)), CI diagnosis (\(ci\)) and lapse (\(w\)). Deaths and diagnoses occur throughout the year with constant forces within each year of age. Lapses happen only at the end of the year, at the premium date. The independent rates at age 60 are</p>
\[ q'^{(d)}_{60} = 0.006,\qquad q'^{(ci)}_{60} = 0.012,\qquad q'^{(w)}_{60} = 0.05. \]`,
    parts: [
      { id: 'a', pts: 3, q: v => L`Calculate the dependent rates \(q^{(d)}_{60}\), \(q^{(ci)}_{60}\) and \(q^{(w)}_{60}\).`,
        sol: v => L`<p>Deaths and diagnoses compete through the year under constant forces:</p>
\[ p = (1-0.006)(1-0.012) = ${n(v.pt, 6)},\qquad 1-p = ${n(v.qt, 6)} \]
\[ q^{(d)}_{60} = ${n(v.qt, 6)}\cdot\frac{\ln 0.994}{\ln ${n(v.pt, 6)}} = ${n(v.qd, 6)},\qquad q^{(ci)}_{60} = ${n(v.qt, 6)}\cdot\frac{\ln 0.988}{\ln ${n(v.pt, 6)}} = ${n(v.qc, 6)} \]
<p>Lapses act only on lives still in force at the year end:</p>
\[ q^{(w)}_{60} = ${n(v.pt, 6)}(0.05) = ${n(v.qw, 6)} \]`,
        rubric: v => [[1, L`Combined survival \(p = 0.994\times0.988\)`], [1, L`Constant-force split by \(\ln p'^{(j)}/\ln p\): ${n(v.qd, 6)} and ${n(v.qc, 6)}`], [1, L`Year-end lapse on survivors: ${n(v.qw, 6)}`]],
        lose: L`Treating lapses as a constant force or assuming UDD for them (the 2024 examiners singled this out).` },
      { id: 'b', pts: 1, q: v => L`Explain whether \(q^{(d)}_{60}\) would change if the lapse rate doubled.`,
        sol: v => L`<p>No. Lapses only happen at the end of the year, after all of the year's deaths have occurred, so the lapse rate cannot change how many lives are exposed to death during the year.</p>`,
        rubric: v => [[1, L`No change, with the reason (lapses at year end)`]], lose: '' },
      { id: 'c', pts: 2, q: v => L`A study of CI incidence observes the following lives. Calculate their contribution to the central exposed to risk \(E^c_{60}\) (time healthy between ages 60 and 61) and to \(d_{60}\), the number of CI diagnoses at age 60.
<table class="num"><thead><tr><th>Life</th><th>Age at entry</th><th>Time observed</th><th>Reason for exit</th></tr></thead><tbody>
<tr><td>1</td><td>59.6</td><td>1.0</td><td>CI diagnosis</td></tr><tr><td>2</td><td>60.0</td><td>1.4</td><td>Surrender</td></tr><tr><td>3</td><td>60.25</td><td>0.5</td><td>Lapse</td></tr>
<tr><td>4</td><td>60.5</td><td>2.0</td><td>End of study</td></tr><tr><td>5</td><td>59.2</td><td>1.3</td><td>CI diagnosis</td></tr><tr><td>6</td><td>60.8</td><td>0.1</td><td>Death</td></tr></tbody></table>`,
        sol: v => L`<table class="num"><thead><tr><th>Life</th><th>Observed ages</th><th>Time in [60, 61)</th><th>CI at 60?</th></tr></thead><tbody>
<tr><td>1</td><td>59.6 – 60.6</td><td>0.6</td><td>1</td></tr><tr><td>2</td><td>60.0 – 61.4</td><td>1.0</td><td>0</td></tr><tr><td>3</td><td>60.25 – 60.75</td><td>0.5</td><td>0</td></tr>
<tr><td>4</td><td>60.5 – 62.5</td><td>0.5</td><td>0</td></tr><tr><td>5</td><td>59.2 – 60.5</td><td>0.5</td><td>1</td></tr><tr><td>6</td><td>60.8 – 60.9</td><td>0.1</td><td>0 (death is a different transition)</td></tr></tbody></table>
<p>\(E^c_{60} = 0.6+1.0+0.5+0.5+0.5+0.1 = 3.2\) years; \(d_{60} = 2\).</p>`,
        rubric: v => [[1, L`\(E^c_{60} = 3.2\) (splits lives across ages correctly)`], [1, L`\(d_{60}=2\); the death of life 6 counts in exposure but not as a CI diagnosis`]],
        lose: L`Counting a full year for lives 2 and 4, or counting life 6's death as a CI event.` },
      { id: 'd', pts: 2, q: v => L`Assume the CI intensity \(\mu\) is constant between ages 60 and 61. For \(n\) independent lives, with life \(j\) observed for \(t_j\) years at age 60 and \(\delta_j=1\) if diagnosed while observed, write down the log-likelihood and derive the maximum likelihood estimator of \(\mu\). Define any notation you use.`,
        sol: v => L`<p>Life \(j\) contributes \(e^{-\mu t_j}\mu^{\delta_j}\) (healthy for \(t_j\), then diagnosed if \(\delta_j=1\)). Let \(E^c = \sum_{j=1}^n t_j\) (total waiting time) and \(d = \sum_{j=1}^n\delta_j\) (number of diagnoses).</p>
\[ L(\mu) = \prod_{j=1}^n e^{-\mu t_j}\mu^{\delta_j} = e^{-\mu E^c}\mu^{d},\qquad \ell(\mu) = -\mu E^c + d\ln\mu \]
\[ \ell'(\mu) = -E^c + \frac{d}{\mu} = 0 \ \Rightarrow\ \hat\mu = \frac{d}{E^c},\qquad \ell''(\mu) = -\frac{d}{\mu^2}<0 \ \text{(maximum)}. \]`,
        rubric: v => [[1, L`Log-likelihood for all \(n\) lives with \(E^c\) and \(d\) defined`], [1, L`Differentiates, solves, \(\hat\mu = d/E^c\)`]],
        lose: L`One life's likelihood instead of \(n\) lives; not defining \(E^c\) and \(d\) when told to.` },
      { id: 'e', pts: 2, q: v => L`For the full study, line A has \(d=27\) diagnoses in \(E^c = 2{,}150\) years at age 60, and line B has \(d=18\) in \(E^c=2{,}400\). Test, at the 95% level, whether the age-60 CI intensities of the two lines differ.`,
        sol: v => L`\[ \hat\mu_A = \frac{27}{2150} = ${n(v.A.mu, 6)},\quad \widehat{\mathrm{Var}} = \frac{27}{2150^2} = ${n(v.A.varMu * 1e6, 3)}\times10^{-6} \]
\[ \hat\mu_B = \frac{18}{2400} = ${n(v.B.mu, 6)},\quad \widehat{\mathrm{Var}} = \frac{18}{2400^2} = ${n(v.B.varMu * 1e6, 3)}\times10^{-6} \]
<p>The estimators are independent and approximately normal, so the difference has variance equal to the sum:</p>
\[ \hat\mu_A-\hat\mu_B = ${n(v.diff, 6)},\qquad \mathrm{SD} = \sqrt{${n((v.A.varMu + v.B.varMu) * 1e6, 3)}\times10^{-6}} = ${n(v.sd, 6)} \]
\[ 95\%\ \text{CI: } ${n(v.diff, 6)} \pm 1.96(${n(v.sd, 6)}) = (${n(v.lo, 6)},\ ${n(v.hi, 6)}) \]
<p>The interval contains 0, so at the 95% level we cannot conclude that the intensities differ.</p>`,
        rubric: v => [[1, L`Both MLEs and variances \(d/(E^c)^2\)`], [1, L`Variance of the difference = sum; CI for the difference; conclusion (contains 0)`]],
        lose: L`Building two separate intervals and checking overlap earned only partial credit in 2025.` },
    ],
  },

  /* ================================================================ Q4 */
  {
    id: 'q-joint-shock', topic: 3, title: 'Common shock: marginal mortality, dependence and a spouse pension', points: 10, excel: true,
    calc() {
      let aCS = 0, aI = 0;
      for (let k = 0; k < 120; k++) { const p = AM.tpx(65, k) * AM.tpx(62, k); aI += Math.pow(1.05, -k) * p; aCS += Math.pow(1.05, -k) * p * Math.exp(0.0005 * k); }
      const a65 = AM.aDue(65), a62 = AM.aDue(62);
      return { aCS, aI, a65, a62, EI: 30000 * a65 + 18000 * (a62 - aI), ECS: 30000 * a65 + 18000 * (a62 - aCS) };
    },
    stem: v => L`<p>A pension plan values benefits for a retired member \((x)\), age 65, and spouse \((y)\), age 62, with the model: State 0 both alive, State 1 \((x)\) alive and \((y)\) dead, State 2 \((x)\) dead and \((y)\) alive, State 3 both dead. With \(\mu^S\) the Standard Ultimate Life Table force of mortality and \(\lambda = 0.0005\):</p>
\[ \mu^{01}_t = \mu^S_{62+t}-\lambda,\quad \mu^{02}_t = \mu^S_{65+t}-\lambda,\quad \mu^{03}_t = \lambda,\quad \mu^{13}_t = \mu^S_{65+t},\quad \mu^{23}_t = \mu^S_{62+t}. \]
<p>Interest is 5% a year.</p>`,
    parts: [
      { id: 'a', pts: 2, q: v => L`Show that the future lifetime of \((x)\) follows the Standard Ultimate Life Table.`,
        sol: v => L`<p>While both are alive, \((x)\) dies by moving to State 2 or State 3, so \((x)\)'s force of mortality in State 0 is \(\mu^{02}_t+\mu^{03}_t = \mu^S_{65+t}-\lambda+\lambda = \mu^S_{65+t}\).</p>
<p>After \((y)\)'s death, \((x)\)'s force of mortality is \(\mu^{13}_t = \mu^S_{65+t}\).</p>
<p>So \((x)\)'s force of mortality at time \(t\) is \(\mu^S_{65+t}\) whatever has happened to \((y)\). The force of mortality determines the distribution of \(T_x\), so \(T_x\) follows the SULT.</p>`,
        rubric: v => [[1, L`Force in State 0 is \(\mu^{02}+\lambda=\mu^S\)`], [1, L`Force in State 1 is \(\mu^S\); same in both, so the marginal is SULT`]], lose: '' },
      { id: 'b', pts: 2, q: v => L`Show that \({}_tp^{00}_{65:62} = {}_tp^S_{65}\;{}_tp^S_{62}\;e^{\lambda t}\).`,
        sol: v => L`\[ {}_tp^{00} = \exp\!\Big(-\int_0^t\big(\mu^{01}_r+\mu^{02}_r+\mu^{03}_r\big)\,dr\Big) = \exp\!\Big(-\int_0^t\big(\mu^S_{62+r}-\lambda+\mu^S_{65+r}-\lambda+\lambda\big)\,dr\Big) \]
\[ = \exp\!\Big(-\int_0^t\mu^S_{65+r}\,dr\Big)\exp\!\Big(-\int_0^t\mu^S_{62+r}\,dr\Big)e^{\lambda t} = {}_tp^S_{65}\;{}_tp^S_{62}\;e^{\lambda t} \]`,
        rubric: v => [[1, L`State 0 cannot be re-entered, so \({}_tp^{00}=\exp(-\int\text{total exit})\), with all three exits`], [1, L`Integrals written with the integration variable in the subscripts; result`]],
        lose: L`Writing \(t\mu_{65}\) instead of \(\int_0^t\mu_{65+r}dr\) (treating forces as constant) earned very little in 2025.` },
      { id: 'c', pts: 1, q: v => L`Explain why the lives are not independent, and whether the model has a broken-heart effect.`,
        sol: v => L`<p>Not independent: the common shock can kill both at once, so knowing \((x)\) survived to \(t\) tells us no common shock happened, which raises the probability that \((y)\) survived. No broken-heart effect: by (a), \((x)\)'s mortality is the same before and after \((y)\)'s death (and likewise for \((y)\)).</p>`,
        rubric: v => [[0.5, L`Dependence through the common shock (information about one changes the other's survival probability)`], [0.5, L`No broken heart, because the marginal force doesn't change on the partner's death`]], lose: L`Most 2025 candidates wrongly said there was a broken-heart effect.` },
      { id: 'd', pts: 3, q: v => L`The plan pays \((x)\) 30,000 a year annually in advance for life, and pays \((y)\) 60% of that, annually in advance, for life after \((x)\)'s death. You are given \(\ddot a^{00}_{65:62} = ${n(v.aCS, 4)}\) under this model and \(\ddot a_{65:62} = ${n(v.aI, 4)}\) if the lives were independent with SULT mortality. Calculate the EPV of the benefits under each model.`,
        sol: v => L`<p>The spouse's benefit is a reversionary annuity: \(\ddot a_{x|y} = \ddot a_y - \ddot a_{xy}\). Under both models each life's marginal mortality is SULT, so \(\ddot a_{65}=${n(v.a65, 4)}\) and \(\ddot a_{62}=${n(v.a62, 4)}\).</p>
\[ \text{EPV} = 30{,}000\,\ddot a_{65} + 18{,}000\big(\ddot a_{62}-\ddot a_{65:62}\big) \]
\[ \text{Independent: } 30{,}000(${n(v.a65, 4)}) + 18{,}000(${n(v.a62, 4)} - ${n(v.aI, 4)}) = ${n(v.EI, 0)} \]
\[ \text{Common shock: } 30{,}000(${n(v.a65, 4)}) + 18{,}000(${n(v.a62, 4)} - ${n(v.aCS, 4)}) = ${n(v.ECS, 0)} \]`,
        rubric: v => [[1, L`Reversionary annuity \(\ddot a_{62}-\ddot a_{65:62}\), with 18,000`], [1, L`Uses SULT single-life annuities for both models (marginals unchanged)`], [1, L`Both EPVs: ${n(v.EI, 0)} and ${n(v.ECS, 0)}`]],
        lose: L`Changing \(\ddot a_{65}\) or \(\ddot a_{62}\) between the models: the marginals are the same.` },
      { id: 'e', pts: 2, q: v => L`Explain why the EPV is lower under the common shock model.`,
        sol: v => L`<p>With the same marginal mortality, the common shock makes it more likely that both lives are alive together (\({}_tp^{00}\) is larger by the factor \(e^{\lambda t}\)), so \(\ddot a_{65:62}\) is larger and the reversionary annuity \(\ddot a_{62}-\ddot a_{65:62}\) is smaller. Intuitively, some couples now die together, and then no spouse's pension is paid. The member's own pension is unchanged because \((x)\)'s mortality is still SULT.</p>`,
        rubric: v => [[1, L`Joint survival higher, joint annuity higher, reversionary lower`], [1, L`Member's annuity unchanged; the difference is entirely the spouse benefit (couples dying together)`]], lose: '' },
    ],
  },

  /* ================================================================ Q5 */
  {
    id: 'q-profit-zero', topic: 4, title: 'Term insurance profit test with zeroization', points: 10, excel: true,
    calc() {
      const G = 720, S = 300000, q = [AM.qx(55), AM.qx(56), AM.qx(57)], i = 0.05, r = 0.10;
      const pr = q.map(qq => G * 0.95 * (1 + i) - qq * S);
      const ip = [1, (1 - q[0]) * 0.95]; ip.push(ip[1] * (1 - q[1]) * 0.95);
      const sig = [-100, pr[0], ip[1] * pr[1], ip[2] * pr[2]], npv = AM.npv(sig, r);
      const epvP = G * (1 + ip[1] / 1.1 + ip[2] / 1.21);
      const V2 = q[2] * S / 1.05 - G * 0.95, p2 = (1 - q[1]) * 0.95, pr2n = pr[1] - p2 * V2;
      const sig2 = [-100, pr[0], ip[1] * pr2n, 0];
      const bis = (lo, hi) => { let fl = AM.npv(sig, lo); for (let k = 0; k < 200; k++) { const m = (lo + hi) / 2, fm = AM.npv(sig, m); if (fm * fl > 0) { lo = m; fl = fm; } else hi = m; } return (lo + hi) / 2; };
      return { G, S, q, pr, ip, sig, npv, epvP, pm: npv / epvP, V2, p2, pr2n, sig2, npv2: AM.npv(sig2, r), irr2: AM.irr(sig2), roots: [bis(-0.9, 0), bis(0, 10)] };
    },
    stem: v => L`<p>An insurer sells 3-year term insurance to lives aged 55: 300,000 paid at the end of the year of death; annual premium 720 payable in advance. Profit test basis:</p>
<ul><li>Mortality: Standard Ultimate Life Table. Interest earned: 5%. Risk discount (hurdle) rate: 10%.</li>
<li>Expenses: 100 at issue (time 0, before the first premium), plus 5% of every premium.</li>
<li>Lapses: 5% of policies in force at the end of years 1 and 2 lapse then, after deaths. No surrender value.</li>
<li>Initially the insurer holds no reserves.</li></ul>`,
    parts: [
      { id: 'a', pts: 2, q: v => L`Calculate the profit vector.`,
        sol: v => L`<p>Per policy in force at the start of the year, no reserves: \(Pr_t = 0.95(720)(1.05) - q_{54+t}(300{,}000)\), and \(Pr_0=-100\).</p>
\[ q_{55} = ${n(v.q[0], 6)},\ q_{56} = ${n(v.q[1], 6)},\ q_{57} = ${n(v.q[2], 6)};\qquad 0.95(720)(1.05) = 718.20 \]
\[ Pr = (-100,\ ${n(v.pr[0], 2)},\ ${n(v.pr[1], 2)},\ ${n(v.pr[2], 2)}) \]`,
        rubric: v => [[1, L`Year cash flow formula: premium less 5%, with interest, less expected claims`], [1, L`Values, including \(Pr_0=-100\) and a negative \(Pr_3\)`]], lose: '' },
      { id: 'b', pts: 2, q: v => L`Calculate the profit signature and the NPV at the hurdle rate.`,
        sol: v => L`<p>In-force probabilities at the start of each year (deaths and lapses):</p>
\[ {}_1p^{(\tau)} = (1-q_{55})(0.95) = ${n(v.ip[1], 6)},\qquad {}_2p^{(\tau)} = ${n(v.ip[1], 6)}(1-q_{56})(0.95) = ${n(v.ip[2], 6)} \]
\[ \Pi = (-100,\ ${n(v.sig[1], 2)},\ ${n(v.sig[2], 2)},\ ${n(v.sig[3], 2)}) \]
\[ NPV = -100 + \frac{${n(v.sig[1], 2)}}{1.1} + \frac{${n(v.sig[2], 2)}}{1.1^2} + \frac{${n(v.sig[3], 2)}}{1.1^3} = ${n(v.npv, 2)} \]`,
        rubric: v => [[1, L`In-force probabilities include both deaths and lapses`], [1, L`Signature and NPV at 10%: ${n(v.npv, 2)}`]], lose: L`Discounting at the 5% earned rate.` },
      { id: 'c', pts: 1, q: v => L`Calculate the profit margin.`,
        sol: v => L`\[ \text{EPV premiums at 10\%} = 720\Big(1 + \frac{${n(v.ip[1], 6)}}{1.1} + \frac{${n(v.ip[2], 6)}}{1.1^2}\Big) = ${n(v.epvP, 2)},\qquad \text{margin} = \frac{${n(v.npv, 2)}}{${n(v.epvP, 2)}} = ${n(v.pm * 100, 2)}\% \]`,
        rubric: v => [[1, L`Premium EPV at 10% with lapse-adjusted in-force probabilities; ${n(v.pm * 100, 2)}%`]], lose: L`Leaving lapses out of the premium EPV was the common 2024 error.` },
      { id: 'd', pts: 1, q: v => L`Explain why the projected negative cash flow at time 3 is a concern, and why the IRR is not a reliable measure for this signature.`,
        sol: v => L`<p>A negative cash flow at time 3 means the insurer must find new money in year 3 to pay claims: it is imprudent to sell a product needing mid-term funding without holding reserves for it.</p>
<p>The signature changes sign twice (−, +, +, −), so the NPV can be zero at more than one rate. Here it is zero at about ${n(v.roots[0] * 100, 1)}% and ${n(v.roots[1] * 100, 1)}%, so "the" IRR is not well defined.</p>`,
        rubric: v => [[0.5, L`Needs funding mid-term; reserves required`], [0.5, L`Two sign changes, so multiple or no IRRs`]], lose: '' },
      { id: 'e', pts: 2, q: v => L`Calculate the reserve at time 2 that zeroizes the year-3 cash flow, and the revised profit signature.`,
        sol: v => L`<p>Choose \({}_2V\) so that \(Pr_3=0\):</p>
\[ \big({}_2V + 0.95(720)\big)(1.05) = q_{57}(300{,}000)\ \Rightarrow\ {}_2V = \frac{${n(v.q[2] * v.S, 2)}}{1.05} - 684 = ${n(v.V2, 2)} \]
<p>Setting up the reserve at time 2 for policies still in force reduces year 2's profit:</p>
\[ Pr_2^{new} = ${n(v.pr[1], 2)} - (1-q_{56})(0.95)(${n(v.V2, 2)}) = ${n(v.pr2n, 2)}\ \ (\ge0,\ \text{so no reserve is needed at time 1}) \]
\[ \Pi^{new} = (-100,\ ${n(v.sig2[1], 2)},\ ${n(v.sig2[2], 2)},\ 0) \]`,
        rubric: v => [[1, L`\({}_2V = ${n(v.V2, 2)}\) from \(Pr_3=0\)`], [1, L`Year 2 reduced by \(p^{(\tau)}\times{}_2V\) (survivors who don't lapse); new signature`]],
        lose: L`Reducing year 2 by the full reserve instead of only for policies still in force.` },
      { id: 'f', pts: 2, q: v => L`Calculate the revised NPV and IRR. Explain why the NPV changed in the direction it did.`,
        sol: v => L`\[ NPV^{new} = -100 + \frac{${n(v.sig2[1], 2)}}{1.1} + \frac{${n(v.sig2[2], 2)}}{1.1^2} = ${n(v.npv2, 2)},\qquad IRR^{new} = ${n(v.irr2 * 100, 2)}\%\ \text{(one sign change, so unique)} \]
<p>The NPV falls slightly. The reserve moves money from time 2 to time 3: it is held for a year earning the 5% earned rate, but the shareholder discounts at the 10% hurdle rate. Since 5% &lt; 10%, holding the reserve costs NPV.</p>`,
        rubric: v => [[1, L`NPV ${n(v.npv2, 2)} and IRR ${n(v.irr2 * 100, 2)}%`], [1, L`Explanation compares the earned rate (5%) with the hurdle rate (10%)`]],
        lose: L`In 2026, full credit required naming the earned-rate vs hurdle-rate difference.` },
    ],
  },

  /* ================================================================ Q6 */
  {
    id: 'q-gains', topic: 4, title: 'Analysis of surplus by source', points: 8, excel: false,
    calc() {
      const N = 1000, V0 = 12450, V1 = 13890, P = 1800, S = 100000, E = 50, i = 0.05, q = 0.006, Ea = 55, ia = 0.065, D = 4;
      const exp1 = (V0 + P - E) * (1 + i) - q * S - (1 - q) * V1;
      const act1 = (V0 + P - Ea) * (1 + ia);
      const actual = N * act1 - D * S - (N - D) * V1;
      const gi = N * (V0 + P - E) * (ia - i), ge = N * (E - Ea) * (1 + ia), gm = (N * q - D) * (S - V1);
      const ge2 = N * (E - Ea) * (1 + i), gi2 = N * (V0 + P - Ea) * (ia - i);
      return { N, V0, V1, P, S, E, i, q, Ea, ia, D, exp1, expected: N * exp1, actual, gi, ge, gm, ge2, gi2 };
    },
    stem: v => L`<p>An insurer has 1,000 identical whole life policies in force at the start of year 10, each with sum insured 100,000 payable at the end of the year of death, and annual premium 1,800 payable at the start of the year. The policy values are \({}_9V = 12{,}450\) and \({}_{10}V = 13{,}890\).</p>
<table class="num"><thead><tr><th></th><th>Expected basis</th><th>Actual in year 10</th></tr></thead><tbody>
<tr><td>Expense at start of year (per policy)</td><td>50</td><td>55</td></tr><tr><td>Interest earned</td><td>5%</td><td>6.5%</td></tr><tr><td>Deaths</td><td>\(q = 0.006\)</td><td>4 deaths</td></tr></tbody></table>`,
    parts: [
      { id: 'a', pts: 2, q: v => L`Calculate the expected profit for the year for the block.`,
        sol: v => L`\[ (12{,}450 + 1{,}800 - 50)(1.05) - 0.006(100{,}000) - 0.994(13{,}890) = ${n(v.exp1, 2)}\ \text{per policy} \]
\[ \text{Block: } 1{,}000\times${n(v.exp1, 2)} = ${n(v.expected, 0)} \]`,
        rubric: v => [[1, L`Expected profit formula with reserve at both ends`], [1, L`${n(v.expected, 0)}`]], lose: '' },
      { id: 'b', pts: 3, q: v => L`Calculate the gains from interest, expenses and mortality, analysed in that order.`,
        sol: v => L`\[ \text{Interest: } 1{,}000(12{,}450+1{,}800-50)(0.065-0.05) = ${n(v.gi, 0)} \]
\[ \text{Expenses: } 1{,}000(50-55)(1.065) = ${n(v.ge, 0)} \]
\[ \text{Mortality: } (1{,}000\times0.006 - 4)(100{,}000-13{,}890) = ${n(v.gm, 0)} \]`,
        rubric: v => [[1, L`Interest gain on expected-basis funds: ${n(v.gi, 0)}`], [1, L`Expense gain at actual interest: ${n(v.ge, 0)}`], [1, L`Mortality gain on the sum at risk: ${n(v.gm, 0)}`]],
        lose: L`Using 100,000 instead of the sum at risk \(100{,}000-13{,}890\).` },
      { id: 'c', pts: 1, q: v => L`Show that the total gain equals actual profit minus expected profit.`,
        sol: v => L`\[ \text{Actual} = 1{,}000(12{,}450+1{,}800-55)(1.065) - 4(100{,}000) - 996(13{,}890) = ${n(v.actual, 0)} \]
\[ ${n(v.actual, 0)} - ${n(v.expected, 0)} = ${n(v.actual - v.expected, 0)} = ${n(v.gi, 0)} ${v.ge < 0 ? '-' : '+'} ${n(Math.abs(v.ge), 0)} + ${n(v.gm, 0)} \]`,
        rubric: v => [[1, L`Actual profit and the reconciliation`]], lose: '' },
      { id: 'd', pts: 2, q: v => L`Explain why the split between the interest and expense gains depends on the order of analysis, but the mortality gain here does not.`,
        sol: v => L`<p>Expenses are paid at the start of the year and earn interest, so the two assumptions interact: the expense difference earns either the expected or the actual rate depending on which is changed first. Analysing expenses first gives an expense gain of ${n(v.ge2, 0)} and an interest gain of ${n(v.gi2, 0)}: same total, different split (the cross term \((E-E')(i'-i)\)).</p>
<p>Death benefits and reserves are both at the year end, so the mortality gain \((q-q')(S-{}_{10}V)\) doesn't involve interest or expenses: its value is the same in any position in the order.</p>`,
        rubric: v => [[1, L`Interest and expenses interact through interest earned on the expense difference (cross term)`], [1, L`Mortality term involves only year-end amounts, so it is order-independent here`]], lose: '' },
    ],
  },
  ];

  const root = typeof window !== 'undefined' ? window : global;
  root.QUESTIONS = (root.QUESTIONS || []).concat(QS);
  if (typeof module !== 'undefined' && module.exports) module.exports = QS;
})();

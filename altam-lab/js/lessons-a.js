/* Lessons: topics 1-3 (multiple state models, multiple decrements, estimation, multi-state valuation, joint lives).
   Math uses \( \) and \[ \] delimiters rendered by KaTeX. */
(function () {
  const L = String.raw;
  window.LESSONS = (window.LESSONS || []).concat([

  /* ---------------------------------------------------------------- 1a */
  {
    id: 'mortality-curves', topic: 1, title: 'Mortality curves and heterogeneity', mins: 25,
    idea: L`A mortality curve is a summary of a <em>mix</em> of people. Its shape comes from biology, but also from <em>who is still in the group</em>. Most "explain" questions on this outcome reward you for naming the mechanism (who is selected in or out, and why) rather than a definition.`,
    body: L`
<h3>The shape of \(\mu_x\), and the reason for each feature</h3>
<ul>
<li><b>Infant mortality.</b> High at age 0 and falling fast: deaths linked to birth and congenital conditions, concentrated in the first weeks.</li>
<li><b>Minimum around ages 10–12.</b> Children past infancy are the healthiest lives in the population.</li>
<li><b>Accident hump (late teens, 20s, mostly males).</b> Accidents and violence, not ageing. It is a behaviour effect, so it differs a lot by sex and country.</li>
<li><b>Exponential growth from about 30.</b> Ageing: the force of mortality grows by a roughly constant <em>percentage</em> each year. That is Gompertz, \(\mu_x = Bc^x\), so \(\log \mu_x\) is close to a straight line. Makeham adds a constant \(A\) for causes unrelated to age: \(\mu_x = A + Bc^x\). The SULT is Makeham with \(A=0.00022,\ B=2.7\times10^{-6},\ c=1.124\).</li>
<li><b>Deceleration at very old ages.</b> The observed curve for a population grows <em>slower</em> than exponential past about 90. A big part of the reason is heterogeneity, below.</li>
</ul>

<h3>Why heterogeneity bends the curve</h3>
<p>Suppose every individual's mortality rises exponentially, but some people are frailer than others. The frail die first. As a cohort ages, the survivors are increasingly the robust ones, so the <em>average</em> force of mortality of the survivors rises more slowly than any individual's. The population curve flattens because the group's composition is changing, not because anyone's personal risk stops rising.</p>
<p>The same logic explains a lot of insurance experience:</p>
<ul>
<li><b>Select mortality.</b> Newly underwritten lives passed a health check recently, so their mortality is lighter than that of lives the same age who were underwritten years ago. The effect wears off: the "select period".</li>
<li><b>Self-selection by product.</b> People who expect to live a long time buy annuities. People who think they need cover buy life insurance. So annuitant mortality is lighter than life-insurance mortality at the same age.</li>
<li><b>Lapse selection.</b> Policyholders in good health are more likely to lapse or surrender (they can buy cover elsewhere, or they no longer feel they need it). Those who stay are, on average, less healthy than expected. That is <em>adverse selection through lapses</em>.</li>
<li><b>Other sources:</b> sex, smoking, socio-economic status (income, education, occupation), geography, marital status, underwriting class (preferred vs standard), and "healthy worker" effects in pension plans.</li>
</ul>

<h3>How it shows up on the exam</h3>
<p>Typical asks: give reasons two blocks of business have different mortality; explain why the policyholders who keep their policies have heavier mortality; explain why the experience of a population differs from an insured group. The full-credit pattern is always the same: <b>name the source, then say in one clause how it moves mortality in <em>this</em> product</b>. A one-word list ("underwriting, geography") is a <em>list</em>, not a description, and generic definitions of adverse selection earned little or no credit when the question was about a specific product.</p>
`,
    traps: [
      L`Writing a definition of adverse selection when the question asks you to <em>explain</em> why a specific group of policyholders has higher mortality. Tie it to the product: who leaves, why, and what that does to the ones who stay.`,
      L`Listing factors when the verb is "describe": each factor needs a short reason it matters here.`,
    ],
    checks: [
      { q: L`Every individual in a cohort has a force of mortality that keeps rising exponentially with age. Why can the cohort's observed force of mortality still flatten at very old ages?`,
        opts: [L`Medical advances at old ages`, L`The frailest lives die first, so survivors are increasingly robust`, L`Makeham's constant \(A\) dominates at old ages`, L`Data errors in age reporting`],
        a: 1, why: L`Composition changes: frail lives leave the group early. The average hazard of survivors rises more slowly than any individual's hazard. (Age misreporting also exists, but it is not the mechanism being tested.)` },
      { q: L`A term insurer finds that, a few years after issue, the policyholders who are still paying premiums have heavier mortality than its pricing basis assumed. Which is the best explanation?`,
        opts: [L`Select mortality wearing off only`, L`Healthier lives were more likely to lapse, so persisting lives are less healthy on average`, L`Interest rates fell`, L`The Makeham constant changed`],
        a: 1, why: L`Both select wear-off and lapse selection push the same way, but the asked mechanism is lapse (adverse) selection: healthy lives leave, which concentrates impaired lives in the in-force block.` },
    ],
  },

  /* ---------------------------------------------------------------- 1b */
  {
    id: 'msm-kfe', topic: 1, title: 'Markov multiple state models and Kolmogorov', mins: 45, explorer: 'euler', sim: 'hsd',
    idea: L`A policyholder moves between states. Each possible move has an <em>intensity</em> (a rate per unit time). The Markov assumption says the future depends only on the present state and age. That one assumption turns the whole model into a set of ordinary differential equations you can step through by hand.`,
    body: L`
<h3>Intensities are rates, not probabilities</h3>
\[ \mu_x^{ij} = \lim_{h\to 0^+}\frac{{}_hp_x^{ij}}{h}, \qquad\text{so}\qquad {}_hp_x^{ij} \approx h\,\mu_x^{ij} \ \text{ for small } h,\ i\ne j. \]
<p>Over a short interval the chance of moving \(i\to j\) is (rate) × (time). The chance of two or more moves in a short interval is negligible (\(o(h)\)). Everything below is built from those two facts.</p>

<h3>The assumptions (and what "critique" means)</h3>
<ol>
<li><b>Markov:</b> given the state at time \(t\), the future is independent of the past. In particular the time already spent in the current state does not matter.</li>
<li>Intensities exist and are integrable functions of age (they can still vary with age).</li>
<li>At most one transition in a short interval.</li>
</ol>
<p>When asked to <em>critique</em> the Markov assumption for a disability or long-term care product, give a concrete way reality differs and its consequence:</p>
<ul>
<li><b>Duration dependence:</b> recovery rates usually fall the longer someone has been sick; mortality just after a critical illness diagnosis is much higher than years later. A Markov model applies one rate to everyone in the state.</li>
<li><b>History dependence:</b> someone who was previously disabled is more likely to become disabled again, but a Markov model treats every healthy life the same.</li>
<li><b>Heterogeneity inside a state:</b> "sick" mixes mild and severe cases.</li>
<li><b>Fixes:</b> add states (e.g. "healthy, previously sick"), split states by severity or duration (semi-Markov), or let intensities depend on duration.</li>
</ul>

<h3>Staying in a state</h3>
<p>To stay in state \(i\) from \(t\) to \(t+h\) you just have to not leave: \({}_{t+h}p_x^{\overline{ii}} = {}_tp_x^{\overline{ii}}\big(1 - h\sum_{j\ne i}\mu^{ij}_{x+t}\big) + o(h)\). Rearranging and letting \(h\to0\) gives a differential equation whose solution is</p>
\[ {}_tp_x^{\overline{ii}} = \exp\!\Big(-\int_0^t \sum_{j\ne i}\mu^{ij}_{x+s}\,ds\Big). \]
<p>\({}_tp_x^{ii} \ge {}_tp_x^{\overline{ii}}\): being in \(i\) at time \(t\) includes paths that left and came back. They are equal only when return to \(i\) is impossible.</p>

<h3>Kolmogorov forward equations: inflow minus outflow</h3>
<p>Think of \({}_tp_x^{ij}\) as the amount of probability sitting in state \(j\). Over \((t, t+h)\) it gains what flows in from every other state \(k\) and loses what flows out to every other state:</p>
\[ {}_{t+h}p_x^{ij} = {}_tp_x^{ij} + h\sum_{k\ne j}\Big({}_tp_x^{ik}\,\mu^{kj}_{x+t} - {}_tp_x^{ij}\,\mu^{jk}_{x+t}\Big) + o(h) \]
\[ \frac{d}{dt}\,{}_tp_x^{ij} = \sum_{k\ne j}\Big({}_tp_x^{ik}\,\mu^{kj}_{x+t} - {}_tp_x^{ij}\,\mu^{jk}_{x+t}\Big). \]
<p>For the healthy (0) / sick (1) / dead (2) model, starting healthy:</p>
\[ \tfrac{d}{dt}{}_tp^{00}_x = {}_tp^{01}_x\mu^{10}_{x+t} - {}_tp^{00}_x\big(\mu^{01}_{x+t}+\mu^{02}_{x+t}\big),\qquad
   \tfrac{d}{dt}{}_tp^{01}_x = {}_tp^{00}_x\mu^{01}_{x+t} - {}_tp^{01}_x\big(\mu^{10}_{x+t}+\mu^{12}_{x+t}\big). \]
<p>Writing these down correctly is itself worth points: one inflow term per arrow <em>into</em> the state, one outflow term per arrow <em>out of</em> it. Read them off the diagram.</p>

<h3>Euler's method</h3>
<p>Replace the derivative by a step: \({}_{t+h}p \approx {}_tp + h\cdot\frac{d}{dt}{}_tp\) evaluated at \(t\), starting from \({}_0p^{ii}_x = 1\), \({}_0p^{ij}_x=0\). Smaller \(h\) is more accurate (the error per step is about \(h^2\), total error about \(h\)). In a booklet answer, lay it out as a table: one row per time point, columns for each probability and the intensities used. Write the update formula once, then the rows.</p>
<p>Use the explorer below to see the effect of the step size and of each intensity.</p>

<h3>Standard models you should be able to draw</h3>
<ul>
<li><b>Alive–dead</b>: the single-life model.</li>
<li><b>Accidental death</b>: alive → dead (accident), alive → dead (other causes).</li>
<li><b>Disability income</b>: healthy ⇄ sick, both → dead. With no recovery arrow it is <b>permanent disability</b>.</li>
<li><b>Critical illness</b>: healthy → CI (benefit paid on diagnosis), healthy → dead, CI → dead. Accelerated vs stand-alone designs differ in what happens on death after diagnosis.</li>
<li><b>Long-term care / CCRC</b>: independent living → assisted living → nursing facility → dead, each with its own fees, plus death from every state.</li>
<li><b>Joint life</b>: both alive, one dead (two states), both dead. Covered in the joint-life lessons.</li>
</ul>
`,
    traps: [
      L`Integrating with a <em>constant</em> intensity when the intensities vary with age. Examiners gave no credit for this in 2026. Constant-force formulas are only valid when the question says the intensities are constant.`,
      L`Writing a generic forward equation without applying it to the states in the question. Write the specific equations for the probabilities asked.`,
      L`Confusing \({}_tp^{00}\) (in state 0 at \(t\), may have left and returned) with \({}_tp^{\overline{00}}\) (never left).`,
    ],
    checks: [
      { q: L`In a healthy–sick–dead model with recovery, which is larger: \({}_5p_{50}^{00}\) or \({}_5p_{50}^{\overline{00}}\)?`,
        opts: [L`\({}_5p_{50}^{00}\)`, L`\({}_5p_{50}^{\overline{00}}\)`, L`They are equal`, L`It depends on \(\mu^{02}\)`], a: 0,
        why: L`\({}_5p^{00}\) includes every path that is in state 0 at time 5, including healthy → sick → healthy. \({}_5p^{\overline{00}}\) counts only the paths that never left.` },
      { q: L`How many terms does \(\frac{d}{dt}{}_tp^{01}_x\) have in a healthy(0)–sick(1)–dead(2) model with recovery?`,
        opts: [L`Two: one inflow, one outflow`, L`Three: one inflow, two outflows`, L`Four`, L`One`], a: 1,
        why: L`State 1 has one arrow in (from 0) and two arrows out (to 0 by recovery and to 2 by death): \({}_tp^{00}\mu^{01} - {}_tp^{01}(\mu^{10}+\mu^{12})\).` },
      { q: L`Which change makes Euler's method more accurate?`,
        opts: [L`Larger step size`, L`Smaller step size`, L`Using \({}_tp^{\overline{00}}\) instead`, L`Evaluating intensities at the end of each step`], a: 1,
        why: L`Each step assumes the derivative is constant across the step. Shorter steps make that assumption less wrong.` },
    ],
  },

  /* ---------------------------------------------------------------- 1c */
  {
    id: 'chapman', topic: 1, title: 'Chapman–Kolmogorov and transition matrices', mins: 25, explorer: 'matrix',
    idea: L`To get from \(i\) to \(j\) over \(t+s\) years you have to be <em>somewhere</em> at time \(t\). Sum over where. That one sentence is the Chapman–Kolmogorov equation, and with annual probabilities it is just matrix multiplication.`,
    body: L`
<h3>The equation</h3>
\[ {}_{t+s}p_x^{ij} = \sum_k {}_tp_x^{ik}\;{}_sp_{x+t}^{kj}. \]
<p>Why it works: condition on the state \(k\) at time \(t\). The Markov property says what happens after \(t\) depends only on being in \(k\) at age \(x+t\), not on how you got there, so the two probabilities multiply.</p>

<h3>Annual transition matrices</h3>
<p>Put the one-year probabilities from age \(x\) in a matrix \(P_x\) with \((P_x)_{ij} = p_x^{ij}\). Each row sums to 1. Then the two-year matrix is \(P_x P_{x+1}\), and in general</p>
\[ {}_nP_x = P_x\,P_{x+1}\cdots P_{x+n-1}. \]
<p>Order matters when the probabilities change with age. You can do the multiplication in Excel with <code>MMULT</code>. In the booklet, write the product you formed and the resulting row you used.</p>

<h3>Benefits on <em>being</em> in a state vs benefits on <em>moving</em></h3>
<p>This distinction loses points every sitting.</p>
<ul>
<li><b>A payment because you are in state \(j\) at time \(k\)</b> (an annuity payment, a fee): probability \({}_kp_x^{ij}\).</li>
<li><b>A payment because you moved into \(j\) during year \(k+1\)</b> (a death benefit, a diagnosis benefit): sum over where you were at the start of the year,
\[ \Pr(\text{enter } j \text{ in year } k+1) = \sum_{m\ne j} {}_kp_x^{im}\;p_{x+k}^{mj}. \]
If \(j\) is absorbing (death), this equals \({}_{k+1}p_x^{ij} - {}_kp_x^{ij}\): the deferred probability. Using \({}_2p^{02}\) for a year-2 death benefit double-counts the year-1 deaths.</li>
</ul>
<p>For a state you can leave (e.g. a nursing-home state), \({}_{k+1}p^{ij} - {}_kp^{ij}\) is <em>not</em> the probability of entering it: some lives left. Always build entry probabilities from the start-of-year state.</p>
`,
    traps: [
      L`Using \({}_2p^{02}\) as the probability of a death benefit in year 2. It includes year-1 deaths. Use \({}_2p^{02}-{}_1p^{02}\) (absorbing state) or sum over the start-of-year state.`,
      L`Multiplying matrices in the wrong order when probabilities depend on age.`,
    ],
    checks: [
      { q: L`States: 0 healthy, 1 sick, 2 dead (absorbing). Which is the probability that a death benefit is paid at the end of year 3 to a life healthy at issue?`,
        opts: [L`\({}_3p^{02}_x\)`, L`\({}_3p^{02}_x - {}_2p^{02}_x\)`, L`\({}_2p^{00}_x\,p^{02}_{x+2}\)`, L`\(p^{02}_{x+2}\)`], a: 1,
        why: L`Death is absorbing, so the chance of dying in year 3 is the increase in the probability of being dead. The third option misses deaths from the sick state.` },
    ],
  },

  /* ---------------------------------------------------------------- 1d */
  {
    id: 'mdt', topic: 1, title: 'Multiple decrement tables', mins: 35, explorer: 'mdt', sim: 'mdt',
    idea: L`Several causes compete to remove a life. A life removed by one cause can't be removed by another, so each cause's <em>actual</em> (dependent) rate is smaller than what it would be on its own (independent rate). Moving between the two needs an assumption about <em>when</em> in the year exits happen.`,
    body: L`
<h3>Notation</h3>
<ul>
<li>\(q_x^{(j)}\): probability a life aged \(x\) leaves by cause \(j\) within a year, with all causes operating (<b>dependent rate</b>).</li>
<li>\(q_x^{(\tau)} = \sum_j q_x^{(j)}\), \(p_x^{(\tau)} = 1-q_x^{(\tau)}\).</li>
<li>\(q_x^{\prime(j)}\): probability of leaving by cause \(j\) if \(j\) were the only cause, using the same intensity \(\mu^{0j}\) (<b>independent</b> or associated single decrement rate). \(p_x^{\prime(j)} = 1-q_x^{\prime(j)} = \exp(-\int_0^1\mu^{0j}_{x+t}dt)\).</li>
</ul>
<p>Always true: \(p_x^{(\tau)} = \prod_j p_x^{\prime(j)}\), because staying requires surviving every intensity. And \(q_x^{(j)} < q_x^{\prime(j)}\) whenever another decrement operates during the year.</p>

<h3>Assumption 1: constant intensities over the year (or UDD in the multiple decrement table)</h3>
<p>If every \(\mu^{0j}\) is constant within the year, each cause takes a share of total exits proportional to its intensity:</p>
\[ q_x^{(j)} = q_x^{(\tau)}\,\frac{\mu^{0j}}{\mu^{0\tau}} = q_x^{(\tau)}\,\frac{\ln p_x^{\prime(j)}}{\ln p_x^{(\tau)}} \qquad\Longleftrightarrow\qquad p_x^{\prime(j)} = \big(p_x^{(\tau)}\big)^{q_x^{(j)}/q_x^{(\tau)}}. \]
<p>Assuming uniform distribution of decrements in the <em>multiple</em> decrement table gives exactly the same relationship, so both routes give the same numbers.</p>

<h3>Assumption 2: UDD in each single decrement table</h3>
<p>With two decrements, a cause-1 exit needs the life to survive cause 2 up to the moment of exit. Under UDD for each independent table:</p>
\[ q_x^{(1)} = q_x^{\prime(1)}\Big(1-\tfrac12 q_x^{\prime(2)}\Big),\qquad q_x^{(2)} = q_x^{\prime(2)}\Big(1-\tfrac12 q_x^{\prime(1)}\Big). \]
<p>With three: \(q^{(1)} = q^{\prime(1)}\big(1 - \tfrac12(q^{\prime(2)}+q^{\prime(3)}) + \tfrac13 q^{\prime(2)}q^{\prime(3)}\big)\).</p>

<h3>Assumption 3: a decrement that happens at a fixed time</h3>
<p>Lapses often happen only at the year-end premium date. Then deaths (continuous) act first on everyone, and lapses act only on the survivors:</p>
\[ q_x^{(d)} = q_x^{\prime(d)},\qquad q_x^{(w)} = \big(1-q_x^{\prime(d)}\big)\,q_x^{\prime(w)}. \]
<p>Treating that lapse as a constant force is a classic lost point. Conversely, changing the year-end lapse rate does not change the dependent death rate, because no one lapses before the deaths have happened.</p>

<h3>Building and reading a table</h3>
<p>\(l^{(\tau)}_{x+1} = l^{(\tau)}_x\,p_x^{(\tau)}\) and \(d_x^{(j)} = l_x^{(\tau)} q_x^{(j)}\). To recover rates from a table, divide by the lives at the <em>start</em> of the year, \(l_x^{(\tau)}\), not the survivors.</p>

<h3>"What happens if one cause changes?"</h3>
<p>Change the <em>independent</em> rate of the cause that changed, keep the others' independent rates, and rebuild. If fewer lives leave by critical illness, more lives remain exposed to death during the year, so the <em>dependent</em> death rate rises even though nobody's mortality changed. If a question tells you a cause's probability changes, change the \(q\)'s directly as instructed rather than reworking intensities.</p>
`,
    traps: [
      L`Treating a year-end lapse as a constant force of decrement, or assuming UDD for it.`,
      L`Dividing by surviving lives instead of lives at the start of the year when reading rates off a table.`,
      L`Claiming a change in year-end lapses changes the dependent death rate in that year.`,
    ],
    checks: [
      { q: L`Deaths occur uniformly through the year; lapses happen only at the year end. With \(q'^{(d)}=0.02\) and \(q'^{(w)}=0.10\), what is \(q^{(w)}\)?`,
        opts: [L`0.100`, L`0.098`, L`0.099`, L`0.0980 \(\times\) 0.99`], a: 1,
        why: L`Lapses act only on the 98% who survive the year: \(q^{(w)} = 0.98\times0.10 = 0.098\).` },
      { q: L`Under constant forces, \(p'^{(1)} = 0.95\) and \(p'^{(2)}=0.90\). Which is \(q^{(1)}\)?`,
        opts: [L`\(0.05\)`, L`\(0.145\times\frac{\ln 0.95}{\ln 0.855}\)`, L`\(0.05(1-0.05)\)`, L`\(0.145\times\frac{0.05}{0.15}\)`], a: 1,
        why: L`\(p^{(\tau)} = 0.95\times0.90=0.855\), \(q^{(\tau)}=0.145\), and the share for cause 1 is \(\ln p'^{(1)}/\ln p^{(\tau)}\). It works out to 0.0477.` },
    ],
  },

  /* ---------------------------------------------------------------- 1e */
  {
    id: 'mle', topic: 1, title: 'Estimating intensities by maximum likelihood', mins: 40, explorer: 'mle',
    idea: L`If the intensity is constant over a year of age, every life contributes "survived this long" and "died (or not)" to the likelihood. The answer is beautifully simple: deaths divided by time exposed. This topic has appeared in four of the last seven exams, and the derivation is short.`,
    body: L`
<h3>One life's contribution</h3>
<p>Assume \(\mu_{x+s} = \mu\) for \(0\le s<1\). Life \(j\) is observed in this age interval for \(t_j\) years; \(\delta_j=1\) if it died while observed, else 0 (it reached \(x+1\), or entered late, or withdrew).</p>
\[ f_j(t_j,\delta_j) = \underbrace{e^{-\mu t_j}}_{\text{survived } t_j}\;\underbrace{\mu^{\delta_j}}_{\text{died at } t_j \text{ if } \delta_j=1}. \]
<p>\(t_j<1\) with \(\delta_j=0\) means the life was in the study for only part of the year of age and did not die while observed: it entered after age \(x\) (bought a policy mid-year of age) or left before \(x+1\) for another reason (surrender, end of study).</p>

<h3>Likelihood, log-likelihood, MLE</h3>
\[ L(\mu) = \prod_{j=1}^n e^{-\mu t_j}\mu^{\delta_j} = e^{-\mu E^c_x}\,\mu^{d_x},\qquad E^c_x = \sum_j t_j,\ \ d_x = \sum_j\delta_j \]
\[ \ell(\mu) = -\mu E^c_x + d_x\ln\mu,\qquad \ell'(\mu) = -E^c_x + \frac{d_x}{\mu} = 0 \ \Rightarrow\ \hat\mu_x = \frac{d_x}{E^c_x}. \]
<p>\(E^c_x\) is the <b>central exposed to risk</b> (total waiting time). Define it and \(d_x\) explicitly when you use them: examiners required that.</p>

<h3>Variance and confidence intervals</h3>
<p>Asymptotically \(\mathrm{Var}(\hat\mu) \approx -1/\ell''(\mu)\). Here \(\ell''(\mu) = -d_x/\mu^2\), and evaluating at \(\hat\mu\):</p>
\[ \widehat{\mathrm{Var}}(\hat\mu_x) = \frac{\hat\mu_x^2}{d_x} = \frac{d_x}{(E^c_x)^2},\qquad \hat\mu_x \pm 1.96\,\frac{\sqrt{d_x}}{E^c_x}. \]
<p>Watch the wording: "standard deviation" means the square root.</p>
<p><b>Comparing two groups.</b> If the estimates are independent, \(\hat\mu_A-\hat\mu_B\) is approximately normal with variance \(\mathrm{Var}(\hat\mu_A)+\mathrm{Var}(\hat\mu_B)\). Build the interval for the difference and check whether it contains 0. Checking whether two separate intervals overlap is only a heuristic and earned partial credit.</p>

<h3>From \(\hat\mu\) to \(\hat q\)</h3>
<p>MLEs are invariant: \(\hat q_x = 1-e^{-\hat\mu_x}\). Its variance by the delta method is \(\big(e^{-\hat\mu_x}\big)^2\,\widehat{\mathrm{Var}}(\hat\mu_x)\).</p>

<h3>Multiple states</h3>
<p>For transition \(i\to j\) with piecewise-constant intensities, the likelihood factorises by transition type and</p>
\[ \hat\mu^{ij} = \frac{n_{ij}}{T_i},\qquad \widehat{\mathrm{Var}}(\hat\mu^{ij}) = \frac{n_{ij}}{T_i^2}, \]
<p>where \(n_{ij}\) counts observed \(i\to j\) transitions and \(T_i\) is the total time all lives spent in state \(i\). Exits to other states count toward \(T_i\) but not toward \(n_{ij}\).</p>

<h3>Turning raw records into \(E^c_x\) and \(d_x\)</h3>
<p>A life entering at age 50.3 and leaving after 1.7 years is observed from 50.3 to 52.0: 0.7 years at age 50 and 1.0 year at age 51. A death counts at the age where it happened. Lay this out as a small table in your answer: one row per life, one column per age.</p>
`,
    traps: [
      L`Writing the log-likelihood for one life when the question asks for all \(n\) lives.`,
      L`Not defining \(E^c_x\) and \(d_x\) when the question tells you to.`,
      L`Giving a variance when asked for a standard deviation.`,
      L`Comparing two groups by checking whether two separate confidence intervals overlap. Use the variance of the difference.`,
    ],
    checks: [
      { q: L`A study observes 12 deaths in 1,500 years of exposure at age 70. What is the estimated standard deviation of \(\hat\mu_{70}\)?`,
        opts: [L`\(12/1500^2\)`, L`\(\sqrt{12}/1500\)`, L`\(\sqrt{0.008/1500}\)`, L`Both of the last two`], a: 3,
        why: L`\(\sqrt{d}/E^c = \sqrt{12}/1500 = 0.00231\), and \(\sqrt{\hat\mu/E^c} = \sqrt{0.008/1500}\) is the same number.` },
      { q: L`A life is observed from age 60.4 until it surrenders at age 61.2. What does it contribute to \(E^c_{60}\) and \(d_{60}\)?`,
        opts: [L`0.6 and 0`, L`0.8 and 0`, L`0.6 and 1`, L`1.0 and 0`], a: 0,
        why: L`Between 60.4 and 61 it is exposed for 0.6 years at age 60. It did not die, so \(\delta=0\). The 0.2 years from 61 to 61.2 go to age 61.` },
    ],
  },

  /* ---------------------------------------------------------------- 2a */
  {
    id: 'msm-epv', topic: 2, title: 'EPVs in multiple state models and Woolhouse', mins: 35,
    idea: L`An EPV in a multi-state model is "payment × probability the payment is due × discount", added up. The hard part is listing the paths that trigger a payment, including the ones that leave and come back.`,
    body: L`
<h3>The building blocks</h3>
<p>Annuity paid while in state \(j\), for a life now in state \(i\):</p>
\[ \bar a_x^{ij} = \int_0^\infty e^{-\delta t}\,{}_tp_x^{ij}\,dt,\qquad \ddot a_x^{ij} = \sum_{k\ge0} v^k\,{}_kp_x^{ij}. \]
<p>Lump sum on moving into \(k\), paid immediately: in \((t,t+dt)\) the life must be in some state \(j\) and then jump to \(k\):</p>
\[ \bar A_x^{ik} = \int_0^\infty e^{-\delta t}\sum_{j\ne k}{}_tp_x^{ij}\,\mu^{jk}_{x+t}\,dt. \]
<p>For death in a healthy–sick–dead model this is \(\int e^{-\delta t}({}_tp^{00}\mu^{02} + {}_tp^{01}\mu^{12})\,dt\): you can die from either live state.</p>

<h3>Term annuities need the "come back" term</h3>
<p>A healthy-state annuity for \(n\) years equals the whole-life one minus what is paid after time \(n\). After time \(n\) the life might be healthy <em>or</em> sick, and a sick life can recover and start receiving the healthy annuity again:</p>
\[ \ddot a^{00}_{x:\overline{n|}} = \ddot a^{00}_x - v^n\Big({}_np^{00}_x\,\ddot a^{00}_{x+n} + {}_np^{01}_x\,\ddot a^{10}_{x+n}\Big). \]
<p>Most candidates in April 2026 dropped the second term inside the bracket. If the model has a recovery arrow, ask yourself: "can someone in another state at time \(n\) come back and be paid?"</p>

<h3>Woolhouse: from annual to m-thly or continuous</h3>
<p>Woolhouse comes from the Euler–Maclaurin formula: for a smooth \(g\),</p>
\[ \int_0^\infty g(t)\,dt \approx \sum_{k\ge0} g(k) - \tfrac12 g(0) + \tfrac1{12}g'(0). \]
<p>Take \(g(t) = v^t\,{}_tp^{ij}_x\). The two correction terms depend on \(g(0)={}_0p^{ij}\) and \(g'(0)\):</p>
<ul>
<li><b>Same state</b> (\(i=j\)): \(g(0)=1\), \(g'(0) = -(\delta + \mu^{i\bullet}_x)\) where \(\mu^{i\bullet}_x\) is the total force out of \(i\). So
\[ \bar a^{00}_x \approx \ddot a^{00}_x - \tfrac12 - \tfrac1{12}(\delta+\mu^{0\bullet}_x),\qquad \ddot a^{(m)00}_x \approx \ddot a^{00}_x - \tfrac{m-1}{2m} - \tfrac{m^2-1}{12m^2}(\delta+\mu^{0\bullet}_x). \]</li>
<li><b>Different states</b> (\(i\ne j\)): \(g(0)={}_0p^{ij}=0\) and \(g'(0)=\mu^{ij}_x\). The \(\tfrac12\) term disappears:
\[ \bar a^{01}_x \approx \ddot a^{01}_x + \tfrac1{12}\mu^{01}_x,\qquad \ddot a^{(m)01}_x \approx \ddot a^{01}_x + \tfrac{m^2-1}{12m^2}\,\mu^{01}_x. \]</li>
</ul>
<p>The two-term versions drop the \(\tfrac1{12}\) pieces: \(\bar a^{00}\approx\ddot a^{00}-\tfrac12\) and \(\bar a^{01}\approx\ddot a^{01}\). The reason the \(\tfrac12\) vanishes for \(01\): an annuity-due pays at time 0, but nobody is in state 1 at time 0, so there is no over-payment at the start to correct.</p>
<p>The formula sheet has the Woolhouse formulas. Know where they are and practise using them; in 2026 the examiners pointed out that many candidates seemed unfamiliar with them.</p>
`,
    traps: [
      L`Dropping the \({}_np^{01}\ddot a^{10}_{x+n}\) term in a term annuity from a state you can return to.`,
      L`Subtracting \(\tfrac12\) from an annuity between two different states.`,
      L`Forgetting that a death benefit can be triggered from every live state.`,
    ],
    checks: [
      { q: L`Using two-term Woolhouse, \(\ddot a^{01}_{50} = 1.20\). What is \(\bar a^{01}_{50}\)?`,
        opts: [L`0.70`, L`1.20`, L`1.70`, L`0.60`], a: 1,
        why: L`\(g(0)={}_0p^{01}=0\), so the \(-\tfrac12 g(0)\) correction is zero: \(\bar a^{01}\approx\ddot a^{01}\).` },
    ],
  },

  /* ---------------------------------------------------------------- 2b */
  {
    id: 'msm-pv', topic: 2, title: 'Premiums and policy values by state', mins: 35,
    idea: L`A policy value is "EPV of future outgo minus EPV of future income, given where the policyholder is now". In a multi-state model "where they are now" is a state, so every state has its own policy value.`,
    body: L`
<h3>Premiums by the equivalence principle</h3>
<p>Write one equation: EPV of premiums = EPV of benefits + EPV of expenses, with each cash flow attached to the right state or transition. Typical features:</p>
<ul>
<li><b>Premium waiver:</b> premiums payable only while healthy, so the premium annuity is \(\ddot a^{00}\), not \(\ddot a_x\).</li>
<li><b>Expenses</b> often apply in every state unless the question restricts them. Assuming maintenance expenses only in the healthy state cost candidates points in 2025.</li>
<li><b>Gross vs net:</b> gross premium policy values include expenses and the gross premium; net premium policy values use the net premium and no expenses. Read which one is asked.</li>
</ul>

<h3>Policy values by state</h3>
\[ {}_tV^{(i)} = \text{EPV at } t \text{ of future benefits + expenses} - \text{EPV of future premiums}, \quad\text{given state } i \text{ at time } t. \]
<p>A sick policyholder usually has a large policy value (the insurer owes future disability payments and receives no premiums); a healthy one has a smaller value. That difference is exactly what Thiele's equation uses as the sum at risk on sickness.</p>

<h3>Annual recursion</h3>
<p>With annual premiums and benefits paid at the year end on transition, start of year in state \(k\), interest rate \(i\):</p>
\[ \big({}_tV^{(k)} + P^{(k)} - e^{(k)}\big)(1+i) = \sum_j p^{kj}_{x+t}\Big(b^{(kj)} + {}_{t+1}V^{(j)}\Big). \]
<p>Read it as: money held plus premium, less expenses, accumulated for a year, must cover whatever state the policyholder lands in: the benefit for that move plus the policy value needed in the new state. (Here \(p^{kk}\) is the probability of being in \(k\) at the year end and \(b^{(kk)}=0\); a dead state has policy value 0.)</p>

<h3>Jumps at payment dates</h3>
<p>When a premium is paid at an instant \(t\), the policy value just before includes that premium as a future income item; just after, it does not. So</p>
\[ {}_{t^+}V^{(0)} = {}_{t^-}V^{(0)} + P. \]
<p>A lump-sum payment made by the insurer at \(t\) (e.g. a pure endowment) makes the value drop by that amount. If no premium is payable in a state (waiver), there is no jump there.</p>
`,
    traps: [
      L`Applying expenses only in the healthy state when the question says they are paid in all states.`,
      L`Computing net premium policy values when the question asks for gross premium policy values.`,
      L`Adding a premium jump in a state where premiums are waived.`,
    ],
    checks: [
      { q: L`A disability policy waives premiums while sick. Annual premium 1,000 is due at time 10. \({}_{10^-}V^{(0)}=4{,}200\) and \({}_{10^-}V^{(1)}=30{,}000\). What are the values just after time 10?`,
        opts: [L`5,200 and 31,000`, L`5,200 and 30,000`, L`3,200 and 30,000`, L`4,200 and 30,000`], a: 1,
        why: L`The healthy value jumps up by the premium received. Nothing is paid in the sick state, so its value does not jump.` },
    ],
  },

  /* ---------------------------------------------------------------- 2c */
  {
    id: 'thiele', topic: 2, title: "Thiele's differential equation", mins: 40, explorer: 'thiele',
    idea: L`Thiele's equation is a budget for the next instant: the reserve earns interest, premiums come in, benefits go out, and whenever the policyholder changes state the insurer pays the benefit and swaps one reserve for another. Every term is one of those four things.`,
    body: L`
<h3>Single life</h3>
\[ \frac{d}{dt}{}_tV = \delta_t\,{}_tV + P_t - e_t - \mu_{x+t}\big(S_t + E_t - {}_tV\big). \]
<p>In \((t,t+h)\): the reserve grows by \(\delta\,{}_tV\,h\); premiums net of expenses add \((P_t-e_t)h\); with probability \(\mu_{x+t}h\) the life dies, the insurer pays \(S_t+E_t\) and no longer needs \({}_tV\). The cost of a death is therefore the <b>sum at risk</b> \(S_t+E_t-{}_tV\), not \(S_t\).</p>

<h3>Multiple states</h3>
\[ \frac{d}{dt}{}_tV^{(i)} = \delta_t\,{}_tV^{(i)} + P^{(i)}_t - B^{(i)}_t - \sum_{j\ne i}\mu^{ij}_{x+t}\Big(b^{(ij)}_t + {}_tV^{(j)} - {}_tV^{(i)}\Big) \]
<p>where \(P^{(i)}_t\) is the premium rate and \(B^{(i)}_t\) the annuity benefit rate in state \(i\), and \(b^{(ij)}_t\) a lump sum paid on moving \(i\to j\). The formula sheet may combine \(P\) and \(B\) into one "net benefit" rate with premiums as negative benefits: it is the same equation.</p>
<p>On a move \(i\to j\) the insurer pays \(b^{(ij)}\), must now hold \({}_tV^{(j)}\), and releases \({}_tV^{(i)}\). Moving into a state with a <em>larger</em> reserve (healthy to sick) is a cost even with no lump-sum benefit.</p>

<h3>Using it numerically (Euler)</h3>
<ul>
<li><b>Backward</b> from a known end value (e.g. \({}_nV^{(i)}=0\) for a term policy): \({}_{t-h}V \approx {}_tV - h\,\frac{d}{dt}{}_tV\).</li>
<li><b>Forward</b> from a known value: \({}_{t+h}V \approx {}_tV + h\,\frac{d}{dt}{}_tV\), with the derivative evaluated at \(t\).</li>
</ul>
<p>Write the derivative for <em>this</em> contract first (which premiums, which benefits, which states), then the numbers. A generic Thiele equation with no application earned no credit in 2026.</p>

<h3>Discrete premiums are jumps, not rates</h3>
<p>If premiums are paid annually, \(P_t=0\) in the differential equation between premium dates, and the premium creates a jump \({}_{t^+}V = {}_{t^-}V + P\) at the payment date. To step forward from a premium date, start from the value <em>after</em> the jump, \(\lim_{s\to t^+}\). Including a discrete premium in the derivative was the most common error in 2026.</p>
`,
    traps: [
      L`Putting a discretely paid premium into the derivative.`,
      L`Stepping forward from \({}_{t^-}V\) instead of \({}_{t^+}V\) at a premium date.`,
      L`Using \(S\) instead of the sum at risk \(S-{}_tV\) (or \(b^{(ij)}+{}_tV^{(j)}-{}_tV^{(i)}\)).`,
    ],
    checks: [
      { q: L`For a fully continuous whole life policy, \({}_tV = 2{,}000\), \(P=300\), \(S=50{,}000\), \(\delta=0.05\), \(\mu_{x+t}=0.01\), no expenses. What is \(\frac{d}{dt}{}_tV\)?`,
        opts: [L`\(100 + 300 - 500 = -100\)`, L`\(100 + 300 - 480 = -80\)`, L`\(100 - 300 - 480\)`, L`\(400\)`], a: 1,
        why: L`\(0.05(2000) + 300 - 0.01(50000-2000) = 100+300-480 = -80\).` },
    ],
  },

  /* ---------------------------------------------------------------- 3a */
  {
    id: 'joint-basics', topic: 3, title: 'Joint life and last survivor functions', mins: 35, explorer: 'joint',
    idea: L`Two lives, two "statuses": the joint-life status fails at the <em>first</em> death, the last-survivor status at the <em>second</em>. Many identities hold with no independence assumption at all, because min + max = sum.`,
    body: L`
<h3>Statuses</h3>
<p>\(T_{xy} = \min(T_x,T_y)\) and \(T_{\overline{xy}} = \max(T_x,T_y)\). Since \(\min+\max = T_x+T_y\) and the two indicators "joint status alive" + "last survivor alive" = "x alive" + "y alive" at every time:</p>
\[ {}_tp_{\overline{xy}} = {}_tp_x + {}_tp_y - {}_tp_{xy},\qquad \ddot a_{\overline{xy}} = \ddot a_x+\ddot a_y-\ddot a_{xy},\qquad A_{\overline{xy}} = A_x+A_y-A_{xy}. \]
<p>These hold whether or not the lives are independent. Independence is only needed to <em>compute</em> \({}_tp_{xy} = {}_tp_x\,{}_tp_y\).</p>

<h3>Benefits you should be able to price</h3>
<ul>
<li><b>Joint life annuity</b> \(\ddot a_{xy}\): paid while both alive.</li>
<li><b>Last survivor annuity</b> \(\ddot a_{\overline{xy}}\): paid while at least one is alive.</li>
<li><b>Reversionary annuity</b> to \((y)\) after \((x)\) dies: \(\ddot a_{x|y} = \ddot a_y - \ddot a_{xy}\) (all of \(y\)'s annuity, minus the part paid while \(x\) is still alive). Spousal pensions are this.</li>
<li><b>Joint life / last survivor insurance:</b> \(A_{xy}=1-d\,\ddot a_{xy}\) (first death), \(A_{\overline{xy}}\) (second death).</li>
<li><b>Contingent insurance</b>: pays on \(x\)'s death only if \(x\) dies first, \(\bar A^{\,1}_{xy} = \int_0^\infty e^{-\delta t}\,{}_tp_{xy}\,\mu_{x+t}\,dt\).</li>
<li><b>Term versions:</b> \(A^{\;1}_{\overline{xy}:\overline{n|}} = A^{\;1}_{x:\overline{n|}} + A^{\;1}_{y:\overline{n|}} - A^{\;1}_{xy:\overline{n|}}\). Each term insurance is the endowment minus the pure endowment, e.g. \(A^{\;1}_{x:\overline{n|}} = A_{x:\overline{n|}} - {}_nE_x\).</li>
</ul>

<h3>Useful probabilities (independent lives)</h3>
<ul>
<li>Both alive at \(t\): \({}_tp_x\,{}_tp_y\). Exactly one alive: \({}_tp_x + {}_tp_y - 2\,{}_tp_x\,{}_tp_y\).</li>
<li>Second death in year \(k+1\): \({}_kp_{\overline{xy}} - {}_{k+1}p_{\overline{xy}}\).</li>
<li>Last survivor dies within \(n\): \({}_nq_x\,{}_nq_y\) (both must die).</li>
</ul>

<h3>Premiums and policy values: always ask "who is alive?"</h3>
<p>For a last-survivor policy with premiums payable while both are alive, the policy value at time \(t\) depends on the state:</p>
<ul>
<li>both alive: \(S\,A_{\overline{x+t:y+t}} - P\,\ddot a_{x+t:y+t}\);</li>
<li>only \(x\) alive: \(S\,A_{x+t}\) (no more premiums, one life left to insure);</li>
<li>only \(y\) alive: \(S\,A_{y+t}\).</li>
</ul>
<p>Write the premium-paying condition and the benefit trigger for each state before you calculate.</p>
`,
    traps: [
      L`Assuming identities like \(\ddot a_{\overline{xy}} = \ddot a_x+\ddot a_y-\ddot a_{xy}\) need independence. They don't; only \({}_tp_{xy}={}_tp_x{}_tp_y\) does.`,
      L`Forgetting that a policy value for a joint contract depends on which lives are alive at time \(t\).`,
    ],
    checks: [
      { q: L`Using the SULT at 5% with independent lives: \(\ddot a_{60}=14.9041\), \(\ddot a_{65}=13.5498\), \(\ddot a_{60:65}=12.3738\). What is the reversionary annuity-due to (65) after (60) dies?`,
        opts: [L`\(13.5498-12.3738=1.1760\)`, L`\(14.9041-12.3738\)`, L`\(14.9041+13.5498-12.3738\)`, L`\(12.3738\)`], a: 0,
        why: L`\(\ddot a_{60|65} = \ddot a_{65} - \ddot a_{60:65}\): (65)'s annuity minus the payments made while both are alive.` },
    ],
  },

  /* ---------------------------------------------------------------- 3b */
  {
    id: 'joint-dependence', topic: 3, title: 'Joint lives as a multiple state model; dependence', mins: 40, sim: 'joint',
    idea: L`Couples' lifetimes are not independent. A four-state model lets you build dependence in explicitly: a common-shock arrow for dying together, and different intensities before and after a partner's death for the broken-heart effect.`,
    body: L`
<h3>The model</h3>
<p>State 0: both alive. State 1: \(x\) alive, \(y\) dead. State 2: \(x\) dead, \(y\) alive. State 3: both dead.</p>
<ul>
<li>\(0\to1\): \(y\) dies first, intensity \(\mu^{01}_{x+t:y+t}\). \(0\to2\): \(x\) dies first, \(\mu^{02}_{x+t:y+t}\).</li>
<li>\(1\to3\): \(x\) dies as a widow(er), \(\mu^{13}_{x+t}\). \(2\to3\): \(y\) dies, \(\mu^{23}_{y+t}\).</li>
<li>\(0\to3\): both die at the same instant (common shock), intensity \(\lambda\).</li>
</ul>
<p><b>Independence</b> means: no common shock (\(\lambda=0\)), and each life's intensity is the same whether or not the other is alive: \(\mu^{02}_{x+t:y+t} = \mu^{13}_{x+t} = \mu_{x+t}\) and \(\mu^{01}_{x+t:y+t} = \mu^{23}_{y+t} = \mu_{y+t}\).</p>

<h3>Three sources of dependence</h3>
<ol>
<li><b>Common shock</b>: an accident or disaster kills both. Modelled by \(\lambda>0\).</li>
<li><b>Broken heart</b>: bereavement raises the survivor's mortality. Modelled by \(\mu^{13}_{x+t} > \mu^{02}_{x+t:y+t}\) (and similarly for \(y\)). Duration since bereavement matters in reality, which is a non-Markov feature.</li>
<li><b>Common lifestyle</b>: couples share income, diet, habits and environment, and tend to be similar to begin with. In the model this shows up as both lives' intensities being correlated in level.</li>
</ol>

<h3>Marginal versus joint behaviour</h3>
<p>While both are alive, \(x\) dies through \(0\to2\) or \(0\to3\), so \(x\)'s force of mortality in state 0 is \(\mu^{02}_{x+t:y+t}+\lambda\). After \(y\) dies it is \(\mu^{13}_{x+t}\). If these are equal for all \(t\), \(x\)'s future lifetime has the same distribution whatever happens to \(y\). The classic model: \(\mu^{02}=\mu^*_{x+t}-\lambda\) and \(\mu^{13}=\mu^*_{x+t}\).</p>
<p>That model has <b>no broken-heart effect</b> (x's mortality doesn't change when y dies), yet the lives are <b>still dependent</b>: knowing \(x\) survived \(t\) years tells you no common shock happened, which makes \(y\) more likely to have survived too. Mixing these two ideas up cost most candidates points in 2025.</p>
\[ {}_tp^{00}_{xy} = \exp\Big(-\int_0^t\big(\mu^{01}+\mu^{02}+\lambda\big)\,dr\Big) = {}_tp^*_x\;{}_tp^*_y\;e^{\lambda t}\quad\text{(for that model)}. \]
<p>Keep the integration variable in the subscripts (\(\mu_{x+r}\)) when you write the integral. Writing \(t\,\mu_x\) as if the forces were constant earned very little credit.</p>

<h3>What dependence does to prices</h3>
<p>Hold each life's marginal mortality fixed and add positive dependence (they tend to die close together):</p>
<ul>
<li>\({}_tp_{xy}\) rises above \({}_tp_x\,{}_tp_y\), so the <b>joint-life annuity</b> is worth more and <b>joint-life insurance</b> (first death) less;</li>
<li>\({}_tp_{\overline{xy}} = {}_tp_x+{}_tp_y-{}_tp_{xy}\) falls, so the <b>last-survivor annuity</b> is worth less and <b>last-survivor insurance</b> more;</li>
<li>the <b>reversionary annuity</b> \(\ddot a_y-\ddot a_{xy}\) falls: the survivor's pension starts later or not at all if both die together. A pension plan's liability for spouses' benefits drops under a common-shock model.</li>
</ul>
`,
    traps: [
      L`Saying a model has a broken-heart effect just because the lives are dependent. Check whether a life's intensity changes when the other dies.`,
      L`Replacing \(\int_0^t\mu_{x+r}\,dr\) by \(t\mu_x\).`,
    ],
    checks: [
      { q: L`In a common-shock model with \(\mu^{02}_{x+t:y+t}=\mu_{x+t}-\lambda\) and \(\mu^{13}_{x+t}=\mu_{x+t}\), is there a broken-heart effect for \(x\)?`,
        opts: [L`Yes, because the lives are dependent`, L`No: \(x\)'s total force is \(\mu_{x+t}\) before and after \(y\)'s death`, L`Yes, because \(\lambda>0\)`, L`Cannot tell`], a: 1,
        why: L`While both alive, \(x\)'s force is \(\mu^{02}+\lambda=\mu_{x+t}\); after \(y\) dies it is \(\mu^{13}=\mu_{x+t}\). Unchanged, so no broken heart, even though the common shock makes the lives dependent.` },
      { q: L`A pension plan pays a reversionary annuity to spouses. The actuary moves from an independence model to a common-shock model with the same marginal mortality. What happens to the liability for spouses' benefits?`,
        opts: [L`Increases`, L`Decreases`, L`Unchanged`, L`Depends on interest`], a: 1,
        why: L`Some couples now die together, so no spouse benefit is paid; \(\ddot a_{xy}\) rises, and \(\ddot a_y-\ddot a_{xy}\) falls.` },
    ],
  },
  ]);
})();

/* "Write for the grader": exam technique content.
   Facts come from the SOA ALTAM syllabus, introductory study note, Prometric CBT instructions and
   examiners' reports (2024-2026). Examiner points are paraphrased summaries, not quotations. */
(function () {
  const L = String.raw;

  const FACTS = [
    ['Format', '3 hours, 6 questions, 60 points: about 3 minutes per point. Taken at a Prometric test center on a computer.'],
    ['Question 1', 'Answered in an Excel workbook. Only the workbook is graded. Use formulas (not typed-in numbers), put notes in cells (not comments), enter your candidate number where shown, and save as instructed.'],
    ['Questions 2 to 6', 'Answered in pen in the yellow answer booklet. Only the booklet is graded. You may use Excel to calculate, but the booklet must show the formulas and enough intermediate values for a grader to follow you.'],
    ['Resources on screen', 'The formula sheet (PDF) and the tables workbook (Excel). No separate reading time: the clock starts when the questions appear.'],
    ['Excel at the test center', 'Goal Seek is available. Solver and the Analysis ToolPak are not.'],
    ['Calculators', 'Approved: TI BA-35, BA II Plus / Plus Professional, TI-30Xa, TI-30X II, TI-30X MultiView.'],
    ['Uploading', 'Do not upload the Excel file until you have finished everything: once it is uploaded you lose access to the questions. There is a short upload window after time ends.'],
    ['Booklet layout', 'Start each question on a new page. Write your candidate number and the question number on every page you use.'],
    ['April 2027', 'Registration opens the week of 8 February 2027 and closes 22 March 2027. The exam is on 20 April 2027. The syllabus is unchanged from October 2026.'],
  ];

  const VERBS = [
    ['Calculate', 'A number, with the work that produced it.', 'Formula in symbols, numbers substituted, key intermediate values, result to sensible precision.', '1 pt: a short line. 3 pts: formula, substitution, two or three intermediate values, result.'],
    ['Show that', 'Your own value, more precisely than the one given.', 'Same as calculate, ending with your value to the precision asked and a statement that it rounds to the given value.', 'If you can\'t get there, say so and move on using the given value. Never force your working to match.'],
    ['Write down / State', 'The result or the equation, with no derivation.', 'The equation applied to this model, boundary conditions if relevant.', 'Usually 1 pt per correct item. A general formula with \\(i,j,k\\) that is not applied to the question earns little.'],
    ['State with reasons', 'A short answer and a reason for each part.', 'One sentence each: answer, because …', 'The reason is where the points are. An answer without one is half credit at best.'],
    ['Describe', 'What happens, with enough detail that it isn\'t just a list.', 'Each item: what it is plus why it matters here.', 'A bare list of terms earns little. Two points ≈ two well-explained items.'],
    ['Explain', 'Why or how something happens: the mechanism.', 'Cause → effect, tied to this product and these numbers.', 'Name the mechanism. "Because of the assumptions" or "because it is more realistic" scores nothing.'],
    ['Derive', 'A result from first principles.', 'Start from a definition or a recursion, show each step, end at the result.', 'Steps are graded. Write the likelihood for all lives, not one; keep integration variables.'],
    ['Compare', 'Both sides, with the difference explained.', 'Point-by-point: A does this, B does that, because …', 'Describing only one side is half the question.'],
    ['Recommend / Justify / Do you agree', 'A decision, then the reasons.', 'Commit first ("I recommend B"), then two reasons from the question\'s facts.', 'Fence-sitting loses points. A clear position with a sound reason scores even if graders preferred the other.'],
    ['Sketch', 'Shape and key features, labeled.', 'Axes labeled, key points marked, a sentence on why the shape looks like that.', 'Jumps, kinks, start and end values are what graders look for.'],
  ];

  const ANATOMY = {
    poor: L`<p>\(P = 3{,}079\)</p>`,
    ok: L`<p>\(P\ddot a = 500 + 20{,}000\bar a + 50{,}000\bar A\)</p><p>\(P = 3{,}079\)</p>`,
    good: L`<p>Equivalence principle, gross premium:</p>
<p>\(0.95P\,\ddot a^{00}_{50:\overline{20|}} = 500 + 20{,}000\,\bar a^{01}_{50:\overline{20|}} + 50{,}000\,\bar A^{02}_{50:\overline{20|}}\)</p>
<p>\(0.95P(11.0424) = 500 + 20{,}000(1.3189) + 50{,}000(0.10844) = 32{,}300\)</p>
<p>\(P = 32{,}300 / 10.49028 = 3{,}079.04\)</p>`,
  };

  const PROTOCOLS = [
    { title: 'The calculation template', html: L`<ol>
<li><b>Say what you are doing</b> in a few words: "Equivalence principle", "Euler forward from \(t=10^+\)", "Gain from interest, analyzed first".</li>
<li><b>Write the formula in symbols</b>, for this model. This line alone often earns a point, even if the numbers go wrong later.</li>
<li><b>Substitute the numbers</b> so a grader can see where each came from.</li>
<li><b>Write the key intermediate values</b> (a survival probability, a derivative, a COI, an annuity factor). Errors carried forward are not penalized twice, but only if the grader can find your earlier number.</li>
<li><b>Give the result</b> to the precision asked (or 4 to 6 significant figures), and box or underline it.</li>
</ol>` },
    { title: '"Show that" parts', html: L`<ul>
<li>The question tells you the precision it wants ("calculate the value to the nearest 0.1"). Your answer must show <em>more</em> precision than the given value.</li>
<li>If your number doesn't match, don't fudge the work to force it. Graders penalize forced answers. Write "I get 3,121; I will use the given 3,080 below" and keep going.</li>
<li>Always use the given value in later parts, even if yours differed. That is why the value was given.</li>
</ul>` },
    { title: 'Using Excel for a booklet question', html: L`<ul>
<li>The grader never sees your spreadsheet for questions 2 to 6. Write down what it did.</li>
<li>Write the recursion or formula you put in the cells, e.g. \(AV_t = (AV_{t-1}+P-E-COI_t)(1.045)\).</li>
<li>Write the first one or two rows of values and the final values. For a long table, the first two rows, the row the question asks about, and the answer.</li>
<li>Name what you used: "values calculated in Excel", "\(i\) found with Goal Seek setting NPV = 0". Goal Seek is acceptable if you describe what you set and what you changed.</li>
</ul>` },
    { title: 'The Excel question (Q1)', html: L`<ul>
<li>The worksheet usually gives you the data and tables to complete, and the question says where each answer goes. Put any other number you need in its own labeled cell. Every calculation refers to these cells.</li>
<li>Use formulas everywhere. A typed-in number where a formula should be costs points, because graders check the formulas, not just the values.</li>
<li>Write one formula for each column, with dollar signs on the data cells, and copy it down.</li>
<li>Label each column and each answer cell; put short notes in cells beside the answer ("Answer to (b)"). Graders may not be able to read comments.</li>
<li>If a part changes an input, copy the table and change the copy. Typing over the input changes your earlier answers too.</li>
<li>For written parts, type your answer in a cell. Keep sentences short.</li>
<li>Check one row by hand. A sign error in one formula fills a whole column with wrong numbers.</li>
<li>Save with the required file name (your candidate number, never your name) and put your candidate number in the required cell. Don't upload until you have finished every question.</li>
</ul>` },
    { title: 'How much to write', html: L`<table class="num"><thead><tr><th>Points for the part</th><th>Time</th><th>What a full-credit answer usually contains</th></tr></thead><tbody>
<tr><td>1</td><td>3 min</td><td>One idea with its reason, or one formula and number.</td></tr>
<tr><td>2</td><td>6 min</td><td>Two distinct ideas each with a reason; or formula, substitution, result.</td></tr>
<tr><td>3</td><td>9 min</td><td>A short calculation with two or three intermediate values; or three reasoned points.</td></tr>
<tr><td>4 to 5</td><td>12 to 15 min</td><td>A multi-step calculation (often a table) with stated method; or a calculation plus an interpretation.</td></tr>
</tbody></table>
<p>The point value is the best guide to how many separate things the grader is looking for. A 2-point "explain" with one sentence has left a point on the table.</p>` },
    { title: 'A 180-minute plan', html: L`<ul>
<li><b>0 to 5:</b> scan all six questions. Note the Excel question and any part that gives a value you can use later.</li>
<li><b>Budget 2.7 minutes per point</b> (about 27 minutes for a 10-point question), which leaves 15 to 20 minutes spare.</li>
<li><b>Order:</b> your strongest topics first, but don't leave the Excel question last: its saving and checking take time.</li>
<li><b>When stuck:</b> write the formula, use a given value, and move on. Come back if time allows. A blank part scores 0; a formula often scores 1.</li>
<li><b>Last 10 minutes:</b> fill in skipped parts with formulas and reasons; check candidate numbers on every booklet page; save the workbook. Then upload.</li>
</ul>` },
  ];

  // Examiner points: topic 0 = general. Paraphrased from examiners' reports.
  const LESSONS = [
    [0, 'Oct 2024', 'A final answer on its own earns little credit.', 'Write the formula and key steps every time, even when you are confident.'],
    [0, 'Oct 2024', '"State with reasons" was often answered with no reasons.', 'Give a reason for every statement: answer, because…'],
    [0, 'Oct 2024', 'Some answers took the policyholder\'s view when the insurer\'s was asked for.', 'Underline whose perspective the question names and answer from it.'],
    [0, 'Oct 2024', 'Every exam has had a pension question.', 'Don\'t skip pensions in review; it is a reliable 10 points.'],
    [0, 'Oct 2024', 'Goal Seek is acceptable when you describe how you used it.', 'Write what cell you set to what value by changing which input.'],
    [0, 'Spring 2026', 'Candidates who used Excel for booklet questions often showed no working.', 'Write the formula you put in the cells and the key values.'],
    [0, 'Fall 2025', 'When asked for an opinion, many answers sat on the fence.', 'Commit to a position, then justify it from the facts given.'],
    [1, 'Oct 2024', 'Dependent and independent rates were mixed up, especially in denominators.', 'Write which table each rate comes from before using it.'],
    [1, 'Oct 2024', 'Year-end lapses were treated as if they happened through the year.', 'Discrete year-end decrements act only on survivors at the year end.'],
    [1, 'Fall 2025', 'Many did not actually derive the MLE.', 'Write the likelihood for all lives, take logs, differentiate, solve, check the sign of the second derivative.'],
    [1, 'Fall 2025', 'Notation like \\(E^c\\) and \\(d\\) was used without being defined.', 'Define each symbol in words when the question says "define".'],
    [1, 'Fall 2025', 'Variance and standard deviation were confused.', 'Write Var or SD explicitly; a CI uses the SD.'],
    [1, 'Fall 2025', 'Two estimates were compared by checking whether their intervals overlap.', 'Use the variance of the difference: \\(\\mathrm{Var}(\\hat\\mu_A-\\hat\\mu_B)=\\mathrm{Var}_A+\\mathrm{Var}_B\\) for independent estimates.'],
    [1, 'Spring 2026', 'Adverse-selection answers were generic.', 'Say who selects against the insurer, how, and why for this product.'],
    [2, 'Spring 2026', 'Woolhouse for a multi-state annuity missed the inflow from recoveries.', 'In the derivative of \\(v^t{}_tp^{00}\\), include \\(+{}_tp^{01}\\mu^{10}\\), not only the exits from State 0.'],
    [2, 'Spring 2026', 'Thiele with annual premiums: premiums were put in the derivative, and the jump at premium dates was missed.', 'Between premium dates there is no premium term; at a premium date \\(V(t^-) + P - e = V(t^+)\\).'],
    [2, 'Fall 2025', 'Expenses were applied in one state only when they applied in several.', 'List the cash flows for each state before writing equations.'],
    [2, 'Fall 2025', 'Gross and net premium policy values were mixed up.', 'Underline which is asked: gross includes expenses and the gross premium.'],
    [2, 'Spring 2026', 'Survival factors were left out of EPVs.', 'Every future cash flow needs a probability of being in the right state.'],
    [3, 'Fall 2025', 'Broken-heart and common-shock models were confused.', 'Common shock: simultaneous death, marginals unchanged. Broken heart: survivor\'s mortality rises after the first death.'],
    [3, 'Fall 2025', 'Integrals lost their integration variable (writing \\(t\\mu_{x}\\) for \\(\\int_0^t\\mu_{x+s}ds\\)).', 'Keep the variable in the subscript: \\(\\int_0^t \\mu_{x+s}\\,ds\\).'],
    [3, 'Fall 2025', 'A year-2 death probability was written as \\(q_{x+1}\\).', 'Use the deferred probability \\({}_{1|}q_x = p_x\\,q_{x+1}\\).'],
    [4, 'Spring 2026', 'Explanations of reserve effects confused the hurdle rate with the earned rate.', 'Reserves earn the earned rate; profits are discounted at the hurdle rate. The gap decides the effect on NPV.'],
    [4, 'Fall 2025', 'When the hurdle rate was below the earned rate, many still said reserves reduce NPV.', 'If earned > hurdle, holding reserves increases NPV.'],
    [4, 'Fall 2025', 'Profits were discounted at the wrong rate.', 'NPV at the risk discount rate; reserves and cash flows accumulate at the earned rate.'],
    [4, 'Oct 2024', 'The initial reserve at time 0 was left out of the profit test.', 'A reserve needed at time 0 is a time-0 cash outflow for the shareholder.'],
    [4, 'Oct 2024', 'Lapses were left out of the EPV of premiums for the profit margin.', 'Use the same in-force probabilities (deaths and lapses) as the signature.'],
    [5, 'Spring 2026', 'Many said the normal cost of a new entrant is zero.', 'At entry the AL is zero, but the NC is not: it pays for the first year\'s accrual.'],
    [5, 'Spring 2026', 'Normal costs were left as amounts when a rate was asked for.', 'Divide by the salary for the year the contribution covers.'],
    [5, 'Fall 2025', 'Salary projections were off by one increase.', 'Write out which years\' salaries are used and count the increases.'],
    [5, 'Fall 2025', 'Past and future service were confused.', 'AL uses past service; NC uses the coming year\'s accrual (plus salary effects under TUC).'],
    [5, 'Fall 2025', 'Monthly pensions were valued with an annual annuity.', 'Use \\(\\ddot a^{(12)}\\) (e.g. \\(\\ddot a - \\tfrac{11}{24}\\)) when payments are monthly.'],
    [6, 'Spring 2026', 'Account values were quoted without the recursion.', 'Build the AV year by year from first principles and show it.'],
    [6, 'Spring 2026', 'Type A COI was charged on the full face amount.', 'Type A: COI on \\(FA - AV\\) (solve the circularity). Type B: COI on the ADB.'],
    [6, 'Spring 2026', 'The AV was not deducted in the NLG reserve.', 'NLG reserve = EPV guaranteed benefits − EPV future required premiums − AV, floored at 0.'],
    [6, 'Fall 2025', 'Only about one candidate in seven answered the NLG reserve fully.', 'Practice the NLG reserve until it is automatic.'],
    [6, 'Oct 2024', 'Policy deductions were missed in the AV.', 'List every charge (expense, COI, rider, surrender) before the recursion.'],
    [6, 'Oct 2024', 'UL sketches lacked labels and reasons.', 'Label axes and jumps, and add a sentence on why the shape looks that way.'],
    [7, 'Spring 2026', 'Embedded option questions were the lowest scoring on the paper.', 'Budget extra practice here: it is where points are easiest to gain.'],
    [7, 'Spring 2026', 'Hedge portfolios lost the minus sign or the survival factor.', 'Fund part \\(= -{}_Tp_x F\\Phi(-d_1)\\); bond part \\(= {}_Tp_x Ke^{-rT}\\Phi(-d_2)\\).'],
    [7, 'Spring 2026', 'Few explained why the hedge is short in the fund.', 'The guarantee is a put: liability rises as the fund falls, so the hedge must gain when it falls.'],
    [7, 'Spring 2026', 'Real-world probabilities were calculated with the risk-neutral drift.', 'Use the real-world lognormal parameters given; risk-neutral is for pricing only.'],
    [7, 'Spring 2026', 'GMIB answers ignored interest rates.', 'A GMIB is valuable when annuity rates are low at the option date, not only when the fund is low.'],
    [7, 'Oct 2024', 'Continuous fund charges were applied as \\((1-m)\\) per year.', 'A continuous charge rate \\(m\\) gives a factor \\(e^{-m}\\) per year.'],
    [7, 'Oct 2024', 'After time passed, the original term was used in Black–Scholes.', 'Use the remaining term to maturity.'],
    [7, 'Oct 2024', 'With a reset feature, the maturity date was not reset.', 'A reset restarts the guarantee term from the reset date.'],
  ];

  // "Grade this answer": the user scores each sample answer, then compares with the grader.
  const EXERCISES = [
    { id: 'g1', pts: 2, q: L`Explain why the Markov assumption may be unsuitable for modeling recovery in a disability income model.`,
      rubric: L`1 point: under the Markov assumption the recovery intensity depends only on age, not on how long the life has been sick. 1 point: in practice recovery is more likely early in a claim, so the model misstates recoveries (and claim reserves).`,
      answers: [
        { text: L`The Markov assumption is unrealistic for disability.`, score: 0, why: 'A claim without a mechanism. Nothing here says what the assumption ignores.' },
        { text: L`The future depends only on the current state, not on the past, but in reality past history matters.`, score: 1, why: 'Correct general idea but not applied: which history, and what effect? Typical half credit.' },
        { text: L`The Markov model makes the recovery intensity a function of age only. Real recovery rates fall with duration of sickness: people are far more likely to recover in the first months. So the model overstates recovery for long-term claimants and understates it for new ones.`, score: 2, why: 'Names the missing variable (duration) and the effect in this model.' },
      ] },
    { id: 'g2', pts: 3, q: L`Calculate the EPV at issue of a benefit of 1,000 paid at the end of the year of death within 2 years for a life aged 60, with \(q_{60}=0.01\), \(q_{61}=0.012\), \(i=5\%\).`,
      rubric: L`1 point: formula \(1000(vq_{60} + v^2 p_{60}q_{61})\). 1 point: deferred probability for year 2 (\(p_{60}q_{61} = 0.01188\)). 1 point: result 20.30.`,
      answers: [
        { text: L`EPV = 20.30`, score: 1, why: 'Correct, but a final answer alone earns little: the grader can\'t see the method. Usually 1 of 3 at most.' },
        { text: L`\(1000(vq_{60} + v^2q_{61}) = 1000(0.009524 + 0.010884) = 20.41\)`, score: 1, why: 'Formula without the survival factor for year 2. One point for structure; the deferred probability point is lost and the result is wrong.' },
        { text: L`\(1000\big(vq_{60} + v^2p_{60}q_{61}\big)\), \(p_{60}q_{61} = 0.99(0.012) = 0.01188\); \(= 1000(0.009524 + 0.010776) = 20.30\)`, score: 3, why: 'Formula, the deferred probability, substitution and result.' },
      ] },
    { id: 'g3', pts: 2, q: L`Show that the annual premium is 3,080 to the nearest 10. You should calculate the value to the nearest 0.1.`,
      rubric: L`1 point: equation of value. 1 point: premium to the nearest 0.1 (3,079.0).`,
      answers: [
        { text: L`\(0.95P(11.0424) = 32{,}300\), so \(P \approx 3{,}080\).`, score: 1, why: 'Restates the given value instead of showing the precision asked for.' },
        { text: L`\(0.95P(11.0424) = 32{,}300\Rightarrow P = 3{,}079.0\), which is 3,080 to the nearest 10.`, score: 2, why: 'Exactly what "show that" wants: your value, more precisely.' },
        { text: L`\(0.95P(10.5) = 32{,}300 + 340 \Rightarrow P \approx 3{,}080\).`, score: 0, why: 'The work has been adjusted to land on the given answer. Graders penalize forcing. Better: "I get X; I will use 3,080".' },
      ] },
    { id: 'g4', pts: 2, q: L`Describe two reasons why lapse rates on a universal life policy might be higher than expected in a year when market interest rates rise sharply.`,
      rubric: L`1 point per reason, each with its mechanism.`,
      answers: [
        { text: L`1. Interest rates. 2. Competition.`, score: 0, why: 'A list of words with no mechanism. "Describe" needs each item explained.' },
        { text: L`1. Policyholders can earn more elsewhere: if the credited rate lags market rates, they surrender to reinvest. 2. Competitors can offer better-priced new policies, so healthy policyholders replace their cover.`, score: 2, why: 'Two distinct reasons, each with how it causes lapses.' },
      ] },
    { id: 'g5', pts: 4, q: L`(Booklet question, Excel allowed.) Calculate the account value at the end of each of the first 10 years.`,
      rubric: L`1 point: recursion stated. 1 point: COI basis correct. 1 point: first-year values shown. 1 point: final value.`,
      answers: [
        { text: L`\(AV_{10} = 44{,}655\) (from Excel).`, score: 1, why: 'Only the last point can be awarded, and only if the number is right. The grader cannot see the spreadsheet.' },
        { text: L`\(AV_t = (AV_{t-1} + P - E - COI_t)(1.045)\), \(COI_t = \tfrac{q^*_{x+t-1}}{1.04}(FA - AV_t)\), solved in Excel each year. \(AV_1 = 3{,}721.11\) (\(COI_1=219.13\)), \(AV_2 = 7{,}593.31\), …, \(AV_{10} = 44{,}655.13\).`, score: 4, why: 'Method in symbols, first values, final value: a grader can follow and award every point, and could award method points even if a value were wrong.' },
      ] },
    { id: 'g6', pts: 2, q: L`The insurer proposes to hold reserves to zeroize negative cash flows. The risk discount rate is 8% and the earned rate is 6%. Do you agree that this will reduce the NPV?`,
      rubric: L`1 point: clear position. 1 point: justification comparing earned and hurdle rates.`,
      answers: [
        { text: L`It could reduce or increase the NPV depending on assumptions.`, score: 0, why: 'No position, and no reason tied to the given rates.' },
        { text: L`Yes. Reserves move profit later: money held in reserves earns 6% while shareholders discount at 8%, so the present value falls.`, score: 2, why: 'Commits, then gives the mechanism with the question\'s numbers.' },
      ] },
  ];

  window.TECHNIQUE = { FACTS, VERBS, ANATOMY, PROTOCOLS, LESSONS, EXERCISES };
})();

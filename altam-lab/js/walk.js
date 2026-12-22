/* Step-by-step walkthroughs of the practice questions.
   Each step writes the next line(s) of the model solution into the booklet (n = how many), says why the line
   is there (say), banks rubric points (pts = rubric indices for that part) and sets the live illustration (sc).
   A step with plan: 1 opens a part. Scenes carry forward until a step sets a new one. */
(function () {
  const AM = window.AM, n = (x, d) => AM.fmt(x, d), L = String.raw;
  const ST = (m, o) => Object.assign({ t: 'states', m }, o || {});
  const CH = (cfg, cap) => ({ t: 'chart', cfg, cap });
  const BA = o => Object.assign({ t: 'bars' }, o);
  const frame = (x0, x1, y0, y1) => ({ name: '', pts: [[x0, y0], [x1, y1]], noLine: true, skipTip: true, noLegend: true });
  // waterfall: items [{k, lab, v, slot?, vl?} | {k, lab, total: true, v?}]
  function WF(items, o) {
    let run = 0; const bars = [], cats = [];
    items.forEach((it, c) => {
      cats.push(it.lab);
      if (it.total) { const v = it.v !== undefined ? it.v : run; bars.push({ k: it.k, c, b: 0, v, slot: it.slot || 'ink', lab: it.vl }); run = v; }
      else { bars.push({ k: it.k, c, b: run, v: it.v, slot: it.slot || (it.v >= 0 ? 'good' : 'bad'), lab: it.vl, sg: c > 0 }); run += it.v; }
    });
    return Object.assign({ t: 'bars', cats, bars, wf: true }, o || {});
  }
  const W = {};

  /* ================================================================ Q1 */
  W['q-hsd-euler'] = { blurb: 'Lives moving through the healthy–sick–dead model; Euler steps as flows of 10,000 lives along the arrows; recovered lives marked as rings to separate the two probabilities.',
    make(v) {
      const mu = (i, j, a) => (i === 0 && j === 1 ? 0.03 + 0.002 * (a - 50) : i === 1 && j === 0 ? 0.25 : i === 0 && j === 2 ? 0.004 + 0.0004 * (a - 50) : i === 1 && j === 2 ? 3 * (0.004 + 0.0004 * (a - 50)) : 0);
      const E = AM.eulerKFE(3, mu, 50, 20, 0.02), th = t => E.P[Math.min(E.P.length - 1, Math.round(t / 0.02))][0];
      const sim = { id: 'q1', n: 400, T: 20, sp: 2, mu: (i, j, t) => mu(i, j, 50 + t), rings: [1], clock: t => 'Age ' + n(50 + t, 1), theory: th, show: [0, 1] };
      const lab = { '0-1': L`\(\mu^{01}_{50+t}\)`, '1-0': L`\(\mu^{10}=0.25\)`, '0-2': L`\(\mu^{02}_{50+t}\)`, '1-2': L`\(\mu^{12}=3\mu^{02}\)` };
      const r = v.rows, K = 10000, c = x => (x >= 100 || Math.abs(x - Math.round(x)) < 0.05 ? n(x, 0) : n(x, 1));
      const H1 = r[1].p00 * K, S1 = r[1].p01 * K, H2 = r[2].p00 * K, S2 = r[2].p01 * K;
      const f1 = [0.5 * r[0].m01 * K, 0.5 * r[0].m02 * K], f2 = [0.5 * r[1].m01 * H1, 0.5 * r[1].m02 * H1, 0.5 * r[1].m10 * S1, 0.5 * r[1].m12 * S1];
      return [
        { say: L`Ten points, about 27 minutes. Each dot is one policyholder, healthy at 50: watch them fall sick, recover and die as the clock runs. Before writing anything, read the point values: 2, 3, 2 and 3. They tell you how many separate things the grader will look for in each part.`,
          sc: ST('hsd', { sim, lab }) },
        { p: 'a', plan: 1, say: L`2 points, so two rubric lines: one per equation. The recipe for a forward equation: stand in the state and look at every arrow. Arrows <b>in</b> add probability; arrows <b>out</b> take it away. For Healthy: one arrow in (green), two out (red).`,
          sc: ST('hsd', { sim, lab, hl: { '1-0': 'in', '0-1': 'out', '0-2': 'out' }, focus: [0] }) },
        { p: 'a', pts: [0], say: L`Inflow: the probability of being sick times the recovery intensity. Outflow: the probability of being healthy times the total rate of leaving. The intensities are at age \(50+t\), not 50: they change with age, and the grader checks that.` },
        { p: 'a', pts: [1], say: L`Same recipe for Sick: in from Healthy at \(\mu^{01}\); out by recovering (\(\mu^{10}\)) or dying (\(\mu^{12}\), three times the healthy rate).`,
          sc: ST('hsd', { sim, lab, hl: { '0-1': 'in', '1-0': 'out', '1-2': 'out' }, focus: [1] }) },
        { p: 'a', say: L`Add the starting values. One line, and it shows what the equations are solved from: the life starts healthy.`, sc: ST('hsd', { sim, lab, focus: [0] }) },

        { p: 'b', plan: 1, say: L`3 points: the method, step 1, step 2. "Show that it is 0.97" means the grader already has the answer, so the points are for the working: every number must be visible, and you give your own four-decimal value. Picture 10,000 healthy lives and push them along the arrows half a year at a time.`,
          sc: ST('hsd', { count: { 0: '10,000', 1: '0', 2: '0' }, lab, cap: 'Per 10,000 lives healthy at age 50.' }) },
        { p: 'b', pts: [0], say: L`State the rule. The key words: the derivative is evaluated at the <em>start</em> of the step. Euler pretends the flow rates stay fixed for the whole half-year.` },
        { p: 'b', say: L`Set the working out as a table, one row per time point: age, intensities, probabilities, derivatives. It shows every input at a glance, and it's the same layout you'd use in the Excel question.` },
        { p: 'b', pts: [1], say: L`Step 1, from age 50: \(0.5\times0.030\times10{,}000 = ${c(f1[0])}\) lives fall sick and \(0.5\times0.004\times10{,}000 = ${c(f1[1])}\) die. Nobody is sick yet, so nobody recovers. That leaves ${n(r[1].p00, 4)} healthy and ${n(r[1].p01, 4)} sick.`,
          sc: ST('hsd', { count: { 0: c(H1), 1: c(S1), 2: c(K - H1 - S1) }, lab: { '0-1': c(f1[0]) + ' fall sick', '0-2': c(f1[1]) + ' die', '1-0': '0', '1-2': '0' }, hl: { '0-1': 'out', '0-2': 'out' }, cap: 'First half-year, age 50 to 50.5, per 10,000 lives.' }) },
        { p: 'b', say: L`Step 2 starts at age 50.5, so update the intensities: \(\mu^{01}=${n(r[1].m01, 3)}\), \(\mu^{02}=${n(r[1].m02, 4)}\). That update is exactly what the grader looks for. Sick lives exist now, so ${c(f2[2])} of them recover and flow back to Healthy (green).`,
          sc: ST('hsd', { count: { 0: c(H2), 1: c(S2), 2: c(K - H2 - S2) }, lab: { '0-1': c(f2[0]) + ' fall sick', '0-2': c(f2[1]) + ' die', '1-0': c(f2[2]) + ' recover', '1-2': c(f2[3]) + ' die' }, hl: { '0-1': 'out', '0-2': 'out', '1-0': 'in', '1-2': 'out' }, cap: 'Second half-year, age 50.5 to 51, per 10,000 lives.' }) },
        { p: 'b', pts: [2], say: L`Then \({}_1p^{01}\): the question asked for it, so it carries marks. ${c(H2)} of the 10,000 are healthy at 51: \({}_1p^{00}=${n(r[2].p00, 4)}\), which rounds to the 0.97 you were asked to show.` },

        { p: 'c', plan: 1, say: L`2 points: a number and a reason. Watch the rings: a ring is a life that has been sick at some point. A ring back in Healthy counts in \({}_tp^{00}\) (in State 0 now) but not in \({}_tp^{\overline{00}}\) (never left).`,
          sc: ST('hsd', { sim: Object.assign({}, sim, { id: 'q1c', T: 10, read: x => `In Healthy now ${n(x.frac[0], 3)} · never left Healthy ${n(x.never, 3)}` }), lab, cap: 'Run for 10 years so the gap is easy to see. Over the one year in the question it is small.' }) },
        { p: 'c', pts: [0], say: L`"Never left" means no exit at all, so it's the exponential of minus the total exit intensity, integrated. Integrate the age-dependent form: using the age-50 values would cost the point.` },
        { p: 'c', pts: [1], say: L`The reason must name the mechanism: lives who fall sick <em>and recover</em> within the year are in State 0 at time 1 without having stayed there.` },

        { p: 'd', plan: 1, say: L`3 points across (i), (ii) and (iii): one each. Label your answer (i), (ii), (iii) exactly as the question does, so each point is easy to find.`,
          sc: ST('hsd', { lab: Object.assign({}, lab, { '1-0': L`\(\mu^{10}=0.25\), always` }), hl: { '1-0': 'on' }, focus: [1], note: { 1: 'same recovery rate after one week or five years' } }) },
        { p: 'd', pts: [0], say: L`(i) Name the property and connect it to the data: in a Markov model the recovery intensity can't depend on how long the life has been sick. "The Markov assumption is unrealistic" on its own scores nothing.` },
        { p: 'd', pts: [1], say: L`(ii) Give the direction <em>and</em> the reason: one average rate overstates recovery for long claims, so expected future payments on those claims, and their reserves, are too low.` },
        { p: 'd', pts: [2], say: L`(iii) Be concrete: split Sick by duration, with a faster recovery rate out of the short-duration state. That fixes exactly the problem described in (i).`,
          sc: ST('hsd2', { hl: { '1-0': 'in', '3-0': 'on', '1-3': 'on' }, lab: { '1-0': 'fast recovery', '3-0': 'slow recovery' } }) },
      ];
    } };

  /* ================================================================ Q2 */
  W['q-di-thiele'] = { blurb: 'Cash flows attached to each state; the equation of value as a balance that nets to zero; sums at risk on every arrow; the policy value jumping at the premium date.',
    make(v) {
      const g = v.g, prem = 0.95 * v.P * g.a00, sick = 20000 * g.a01, death = 50000 * g.A02, f0 = x => n(x, 0);
      const lab = { '0-1': L`\(\mu^{01}\)`, '1-0': L`\(\mu^{10}\)`, '0-2': '50,000 on death', '1-2': '50,000 on death' };
      const sar = { '0-1': L`\(V^{(1)}-V^{(0)}\)`, '1-0': L`\(V^{(0)}-V^{(1)}\)`, '0-2': L`\(50{,}000-V^{(0)}\)`, '1-2': L`\(50{,}000-V^{(1)}\)` };
      const costs = [{ k: 'e', lab: 'Expenses\nat issue', v: -500 }, { k: 's', lab: 'Sickness\nbenefit', v: -sick }, { k: 'd', lab: 'Death\nbenefit', v: -death }];
      const costOnly = WF(costs.concat([{ k: 'z', lab: 'Total cost', total: true }]), { fmt: f0, cap: 'Expected present values at issue, per policy.' });
      const balance = WF([{ k: 'p', lab: 'Premiums\nless 5%', v: prem, slot: 1 }].concat(costs, [{ k: 'z', lab: 'Left over', total: true, v: 0, vl: '0' }]), { fmt: f0, cap: 'The premium is set so that what is left over, in expected present value, is exactly zero.' });
      const d0m = v.d * v.V0m - 0.05 * (v.V1 - v.V0m) - 0.008 * (50000 - v.V0m);
      const d1 = V0 => v.d * v.V1 - 20000 - 0.25 * (V0 - v.V1) - 0.024 * (50000 - v.V1);
      const dch = k => CH({ xMin: 9.8, xMax: 10.6, yMin: 0, yMax: 6000, xLabel: 'Time t (years)', xName: 't =', tipX: x => n(x, 2), yFmt: x => n(x, 0), height: 300,
        series: [frame(9.8, 10.6, 0, 6000)],
        segs: [k >= 1 ? { x0: 10, y0: v.V0m, x1: 10, y1: v.V0p, slot: 'good', w: 4, name: '+0.95P = ' + n(0.95 * v.Pu, 2) } : null,
          k >= 2 ? { x0: 10, y0: v.V0p, x1: 10.5, y1: v.V105, slot: 1, w: 3, name: 'slope ' + n(v.dV, 0) + ' a year', dy: -12 } : null].filter(Boolean),
        marks: [{ x: 10, y: v.V0m, name: 'just before: ' + n(v.V0m, 0), pos: 'l', dy: 16 }, k >= 1 ? { x: 10, y: v.V0p, name: 'just after: ' + n(v.V0p, 2), pos: 'l' } : null,
          k >= 3 ? { x: 10.5, y: v.V105, name: n(v.V105, 2), slot: 1, pos: 'r' } : null].filter(Boolean) }, 'Policy value in State 0 around the premium date at t = 10.');
      const ech = CH({ series: [{ name: 'State 0 (healthy)', pts: [[9.8, v.V0m - 0.2 * d0m], [10, v.V0m], [10, v.V0p], [10.5, v.V105]], slot: 1, dots: true },
        { name: 'State 1 (sick)', pts: [[9.8, v.V1 - 0.2 * d1(v.V0m)], [10, v.V1], [10.5, v.V1 + 0.5 * d1(v.V0p)]], slot: 2, dots: true }],
        yMin: 0, yMax: 70000, xMin: 9.8, xMax: 10.6, xLabel: 'Time t (years)', xName: 't =', tipX: x => n(x, 2), yDp: 0 }, 'Euler sketch of both policy values near t = 10. The sick reserve bends at t = 10 (its slope uses the healthy reserve, which jumps) but does not jump.');
      return [
        { say: L`Same healthy–sick–dead model, now with money attached. Premiums come in only from Healthy, the sickness benefit is paid only in Sick, and the death benefit is paid from either. Every part of this question is about these cash flows.`,
          sc: ST('hsd', { lab, note: { 0: 'pays the premium each year', 1: 'receives 20,000 a year, pays no premium' } }) },
        { p: 'a', plan: 1, say: L`2 points: the equation of value, then the number. "Gross premium" means expenses are included: 5% comes off every premium, and 500 is spent at issue.`, sc: costOnly },
        { p: 'a', n: 2, pts: [0], say: L`Name the principle, then write the equation in symbols before any numbers. Premiums are valued with \(\ddot a^{00}\) and multiplied by 0.95, because 5% of each premium goes on expenses.`, sc: balance },
        { p: 'a', pts: [1], say: L`Substitute and solve: \(P = ${n(v.P, 1)}\). The question gave 3,080 to the nearest 10, so the point is for showing the value to 0.1 yourself.` },
        { p: 'b', plan: 1, say: L`1 point: a reason in one or two sentences.`, sc: ST('hsd', { lab, focus: [0], note: { 0: 'premium due on every date spent here', 1: 'premium waived' } }) },
        { p: 'b', pts: [0], say: L`Two facts earn the point: premiums are waived during sickness, and a life who recovers starts paying again. \(\ddot a^{00}\) counts exactly the premium dates spent in State 0.` },
        { p: 'c', plan: 1, say: L`3 points. Thiele in words: the reserve grows with interest, plus premiums, minus benefits, minus, for every arrow out of the state, the intensity times the cost of that move. The cost of a move (the sum at risk) is what the insurer pays, plus the reserve it needs afterwards, minus the reserve it releases.`,
          sc: ST('hsd', { lab: sar, cap: 'Each arrow is labelled with its sum at risk: the cost to the insurer when a policy makes that move.' }) },
        { p: 'c', pts: [0], say: L`First, an observation that earns a point on its own: premiums and their expenses are paid only at whole years, so between those dates neither appears in the equations.` },
        { p: 'c', pts: [1], say: L`State 0: interest on the reserve, then one term for each arrow out of Healthy. Falling sick means the reserve must jump from \(V^{(0)}\) to \(V^{(1)}\); dying means paying 50,000 and releasing \(V^{(0)}\).`,
          sc: ST('hsd', { lab: sar, hl: { '0-1': 'out', '0-2': 'out' }, focus: [0] }) },
        { p: 'c', pts: [2], say: L`State 1 has the benefit as well: 20,000 a year flows out while sick. Then the recovery and death terms. Write both equations out for this policy: in 2026 a general \(\sum_j\mu^{ij}(\cdots)\) earned no credit.`,
          sc: ST('hsd', { lab: sar, hl: { '1-0': 'out', '1-2': 'out' }, focus: [1] }) },
        { p: 'd', plan: 1, say: L`3 points: the jump, the derivative, the Euler step. The trap: 1,825 is the reserve <em>just before</em> the premium. Euler has to start from the value just after it.`, sc: dch(0) },
        { p: 'd', n: 2, pts: [0], say: L`At the premium date the reserve jumps up by the premium received, less the 5% expense: \(1{,}825 + 0.95(3{,}079) = ${n(v.V0p, 2)}\). Starting from 1,825 was one of the two most common errors in April 2026.`, sc: dch(1) },
        { p: 'd', say: L`Write down the intensities at age 60. The derivative is evaluated at the start of the step, \(t=10\).` },
        { p: 'd', n: 2, pts: [1], say: L`No premium term in the derivative: the premium was paid at the instant \(t=10\) and is already in the reserve. Interest adds ${n(v.t1, 0)} a year, but the chance of falling sick costs ${n(v.t2, 0)} a year, because a sick claim needs a reserve of ${n(v.V1, 0)}.`, sc: dch(2) },
        { p: 'd', pts: [2], say: L`One step of 0.5 along that slope: \(${n(v.V0p, 2)} + 0.5(${n(v.dV, 2)}) = ${n(v.V105, 2)}\).`, sc: dch(3) },
        { p: 'e', plan: 1, say: L`1 point: why the sick-state reserve has no jump.`, sc: ech },
        { p: 'e', pts: [0], say: L`A jump needs a lump-sum cash flow at that instant. In State 1 the premium is waived, so nothing is paid or received at \(t=10\). \(V^{(1)}\) bends there, because its slope uses \(V^{(0)}\), but it doesn't jump.` },
      ];
    } };

  /* ================================================================ Q3 */
  W['q-mdt-mle'] = { blurb: 'A year of policies with deaths and diagnoses through the year and lapses in one burst at the end; each life drawn on an age line for the exposure; the likelihood curve; the interval for the difference.',
    make(v) {
      const md = -Math.log(0.994), mc = -Math.log(0.988), X = 5, cap5 = 'Death and CI forces are five times the question’s, so you can see them.';
      const yr = (p, id) => ({ id, n: 600, T: 1, sp: 0.2, r: 2.6, hold: 3, mu: (i, j) => (i === 0 && j === 1 ? X * md : i === 0 && j === 2 ? X * mc : 0), skip: ['0-3'],
        jumps: [{ t: 1, from: 0, to: 3, p }], clock: t => 'Through the year: ' + n(t, 2), read: x => `Died ${x.cnt[1]} · CI ${x.cnt[2]} · Lapsed ${x.cnt[3]}` });
      const lives = [[59.6, 1.0, 'CI', true], [60.0, 1.4, 'surrender', false], [60.25, 0.5, 'lapse', false], [60.5, 2.0, 'study ends', false], [59.2, 1.3, 'CI', true], [60.8, 0.1, 'death', false]];
      const lx = (upto, sum) => ({ t: 'lexis', lives, band: [60, 61], upto, sum });
      const like = mark => {
        const d = 27, E = 2150, mh = d / E, l0 = -mh * E + d * Math.log(mh), pts = [];
        for (let k = 0; k <= 120; k++) { const m = 0.005 + 0.019 * k / 120; pts.push([m, -m * E + d * Math.log(m) - l0]); }
        return CH({ series: [{ name: 'Log-likelihood', pts, slot: 1, anim: !mark }], yMin: -10, yMax: 1, xLabel: 'μ', xName: 'μ =', tipX: x => n(x, 4), yDp: 2,
          refX: mark ? [{ x: mh, name: '' }] : [], marks: mark ? [{ x: mh, y: 0, name: 'maximum at d / Eᶜ = ' + n(mh, 5), pos: 'r' }] : [] },
        'Line A data: d = 27 diagnoses in 2,150 years of exposure. Drawn relative to its maximum.');
      };
      const dens = (mu, sd) => { const pts = []; for (let k = 0; k <= 160; k++) { const x = -0.006 + 0.026 * k / 160; pts.push([x, Math.exp(-0.5 * Math.pow((x - mu) / sd, 2)) / (sd * Math.sqrt(2 * Math.PI))]); } return pts; };
      const sdA = Math.sqrt(v.A.varMu), sdB = Math.sqrt(v.B.varMu);
      const eAB = CH({ series: [{ name: 'Line A estimate', pts: dens(v.A.mu, sdA), slot: 1, anim: true }, { name: 'Line B estimate', pts: dens(v.B.mu, sdB), slot: 2, anim: true }], xLabel: 'Intensity', xName: 'μ =', tipX: x => n(x, 4), yDp: 1, yMin: 0 }, 'Approximate sampling distributions of the two estimates.');
      const eD = band => CH({ series: [{ name: 'Difference A − B', pts: dens(v.diff, v.sd), slot: 3, anim: !band }], xLabel: 'Difference in intensities', xName: 'diff =', tipX: x => n(x, 4), yDp: 1, yMin: 0,
        bandX: band ? [{ x0: v.lo, x1: v.hi, name: '95% interval' }] : [], refX: [{ x: 0, name: 'zero' }] }, 'Distribution of the difference: variance = sum of the two variances.');
      return [
        { say: L`A year in the life of 600 policies. Deaths and CI diagnoses trickle out all year; lapses all happen in one burst at the year end. That difference in timing is the whole of parts (a) and (b).`, sc: ST('mdt', { sim: yr(0.05, 'q3'), cap: cap5 }) },
        { p: 'a', plan: 1, say: L`3 points: combined survival, the split between death and CI, then lapses. Decide the order of events first: through the year two decrements compete; at the year end, lapses act on whoever is left.` },
        { p: 'a', n: 2, pts: [0], say: L`Deaths and diagnoses act together through the year, so the chance of escaping both is the product of the two independent survival probabilities.`, sc: ST('mdt', { sim: yr(0.05, 'q3'), hl: { '0-1': 'out', '0-2': 'out' }, cap: cap5 }) },
        { p: 'a', pts: [1], say: L`With constant forces, each decrement takes its share of the exits in proportion to its force: \(\ln p'^{(j)}/\ln p\). The dependent rates come out slightly below the independent ones, because some lives who would have died were diagnosed first, and vice versa.` },
        { p: 'a', n: 2, pts: [2], say: L`Lapses happen only at the year end, so they apply to the survivors: \(${n(v.pt, 6)}\times0.05\). Treating lapses as a constant force, or using UDD for them, was singled out by the 2024 examiners.`, sc: ST('mdt', { sim: yr(0.05, 'q3'), hl: { '0-3': 'out' }, cap: cap5 }) },
        { p: 'b', plan: 1, say: L`1 point: "no", with the reason. Here the lapse rate is doubled to 10%: the burst at the year end is bigger, but every death had already happened by then.`, sc: ST('mdt', { sim: yr(0.10, 'q3b'), hl: { '0-3': 'out' }, cap: cap5 + ' Lapse rate doubled to 10%.' }) },
        { p: 'b', pts: [0], say: L`One sentence with the mechanism: lapses come after all of the year's deaths, so the lapse rate can't change how many lives are exposed to death during the year.` },
        { p: 'c', plan: 1, say: L`2 points: exposure, and the number of diagnoses. Draw each life on an age line (worth doing on scrap paper in the exam). Only time between ages 60 and 61 counts.`, sc: lx(0) },
        { p: 'c', n: 0, say: L`Life 1 is observed from 59.6, so only 0.6 years fall in the band. Life 2 stays for 1.4 years, past 61, so only 1.0 counts. Life 3 is inside the band the whole time: 0.5.`, sc: lx(3) },
        { p: 'c', pts: [0], say: L`Lives 4 to 6 the same way. The table writes it out life by life, so the grader can give credit even if one entry is wrong.`, sc: lx(6) },
        { p: 'c', pts: [1], say: L`Only CI diagnoses count as events. Life 6 died at 60.9: its time counts in the exposure (it could have been diagnosed until then), but a death is a different transition.`, sc: lx(6, true) },
        { p: 'd', plan: 1, say: L`2 points: the log-likelihood for all \(n\) lives with the notation defined, then the maximisation. "Define any notation you use" is an instruction: the grader looks for \(E^c\) and \(d\) defined in words.`, sc: like(false) },
        { p: 'd', say: L`Start with one life: it stays healthy for \(t_j\) (probability \(e^{-\mu t_j}\)) and then, if diagnosed, contributes the density \(\mu\). Then define the totals in words.` },
        { p: 'd', pts: [0], say: L`Multiply over all \(n\) lives. The data enter only through \(E^c\) (total time at risk) and \(d\) (number of diagnoses). Writing one life's likelihood instead of all \(n\) was a common way to lose this point.` },
        { p: 'd', pts: [1], say: L`Differentiate, set to zero, solve: \(\hat\mu = d/E^c\). The second derivative is negative, so it's a maximum: the top of the curve, where the slope is zero.`, sc: like(true) },
        { p: 'e', plan: 1, say: L`2 points: the estimates with their variances, then an interval for the difference with a conclusion. The question is about \(\hat\mu_A-\hat\mu_B\), so you need that difference's distribution.`, sc: eAB },
        { p: 'e', n: 2, pts: [0], say: L`For a constant intensity, \(\hat\mu = d/E^c\) is approximately normal with variance \(d/(E^c)^2\). Write both variances out: they're part of the first point.` },
        { p: 'e', n: 2, say: L`The two lines are independent, so the variance of the difference is the sum of the variances. Building two separate intervals and checking whether they overlap earned only partial credit in 2025.`, sc: eD(false) },
        { p: 'e', say: L`The interval: estimate plus or minus 1.96 standard deviations.`, sc: eD(true) },
        { p: 'e', pts: [1], say: L`Finish with a conclusion in words: 0 is inside the interval, so at the 95% level you can't conclude the intensities differ. A number with no conclusion doesn't earn the point.` },
      ];
    } };

  /* ================================================================ Q4 */
  W['q-joint-shock'] = { blurb: 'Couples moving through the four-state model, with the common-shock arrow; following (x) arrow by arrow; where the spouse’s pension is paid and why the shock makes it cheaper.',
    make(v) {
      const LAM = 0.003, lam = 0.0005;
      const mu = (i, j, t) => (i === 0 && j === 1 ? AM.mu(62 + t) - LAM : i === 0 && j === 2 ? AM.mu(65 + t) - LAM : i === 0 && j === 3 ? LAM : i === 1 && j === 3 ? AM.mu(65 + t) : i === 2 && j === 3 ? AM.mu(62 + t) : 0);
      const sim = { id: 'q4', n: 300, T: 35, sp: 3.5, mu, seed: 5, clock: t => 'Year ' + n(t, 1) + ' (ages ' + n(65 + t, 0) + ' and ' + n(62 + t, 0) + ')', read: x => `Both alive ${n(x.frac[0], 3)} · (x) alive ${n(x.frac[0] + x.frac[1], 3)}` };
      const lab = { '0-1': L`\(\mu^S_{62+t}-\lambda\)`, '0-2': L`\(\mu^S_{65+t}-\lambda\)`, '0-3': L`\(\lambda\)`, '1-3': L`\(\mu^S_{65+t}\)`, '2-3': L`\(\mu^S_{62+t}\)` };
      const cap = 'λ = 0.003 here, six times the question’s, so the shock is easy to see.';
      const J = o => ST('joint', Object.assign({ sim, lab, cap }, o));
      const epv = k => BA({ cats: ['Member’s pension', 'Spouse’s pension\nindependent', 'Spouse’s pension\ncommon shock'], fmt: x => n(x, 0), h: 300,
        bars: [{ k: 'm', c: 0, v: 30000 * v.a65, slot: 1 }, k >= 1 ? { k: 'i', c: 1, v: 18000 * (v.a62 - v.aI), slot: 3 } : null, k >= 2 ? { k: 'c', c: 2, v: 18000 * (v.a62 - v.aCS), slot: 4 } : null].filter(Boolean),
        cap: 'Expected present values. The member’s pension is the same under both models.' });
      const extra = []; for (let t = 0; t <= 40; t += 0.5) extra.push([t, AM.tpx(65, t) * AM.tpx(62, t) * (Math.exp(lam * t) - 1)]);
      return [
        { say: L`Each dot is a couple. Most couples lose one partner first (top and left arrows) and the survivor dies later. The diagonal arrow is the common shock, such as an accident: both die at once.`, sc: J({}) },
        { p: 'a', plan: 1, say: L`2 points: (x)'s force of mortality while both are alive, then after (y) has died, then the conclusion. Follow (x): every arrow on which (x) dies is red.`, sc: J({ hl: { '0-2': 'out', '0-3': 'out', '1-3': 'out' }, focus: [0, 1] }) },
        { p: 'a', pts: [0], say: L`While both are alive, (x) can die alone (to State 2) or with (y) (to State 3). Add the two: the \(\lambda\)'s cancel and leave the life-table force.`, sc: J({ hl: { '0-2': 'out', '0-3': 'out' }, focus: [0] }) },
        { p: 'a', say: L`After (y) has died, (x) dies at \(\mu^S_{65+t}\) too.`, sc: J({ hl: { '1-3': 'out' }, focus: [1] }) },
        { p: 'a', pts: [1], say: L`Finish the argument in a sentence: (x)'s force is the life-table force whatever has happened to (y), and the force of mortality determines the distribution of \(T_x\).`, sc: J({ hl: { '0-2': 'out', '0-3': 'out', '1-3': 'out' }, focus: [0, 1] }) },
        { p: 'b', plan: 1, say: L`2 points. State 0 can't be re-entered, so \({}_tp^{00}\) is the exponential of minus the integrated total exit force: all three arrows out of State 0.`, sc: J({ hl: { '0-1': 'out', '0-2': 'out', '0-3': 'out' }, focus: [0] }) },
        { p: 'b', pts: [0], say: L`Write the integral with the integration variable in each subscript (\(\mu^S_{62+r}\), not \(\mu_{62}\)). Answers that treated the forces as constant got very little in 2025.` },
        { p: 'b', pts: [1], say: L`Two \(-\lambda\)'s and one \(+\lambda\) leave \(-\lambda\) in the total exit force, and it comes out of the integral as \(e^{\lambda t}\).` },
        { p: 'c', plan: 1, say: L`2 points for two separate questions: are the lives independent, and is there a broken-heart effect? Answer each one on its own.`, sc: J({}) },
        { p: 'c', pts: [0, 1], say: L`Dependence comes from the shock: if (x) is alive, no shock has happened, so (y) is more likely to be alive too. The broken-heart effect means mortality rising after the partner dies, and part (a) showed that doesn't happen here. Most 2025 candidates got this second half wrong.` },
        { p: 'd', plan: 1, say: L`3 points: the reversionary annuity, the single-life annuities (the same in both models), and the two answers. The spouse's pension is paid only in State 2: (x) dead and (y) alive.`,
          sc: ST('joint', { lab, focus: [2], note: { 0: 'member’s pension paid', 1: 'member’s pension paid', 2: 'spouse’s pension paid' } }) },
        { p: 'd', n: 2, pts: [0, 1], say: L`Name the structure, then write the EPV. The spouse is paid while (y) is alive, except while both are alive: \(\ddot a_y - \ddot a_{xy}\). And because each life's own mortality is the life table's in both models, \(\ddot a_{65}\) and \(\ddot a_{62}\) are the same in both.`, sc: epv(0) },
        { p: 'd', say: L`Independent lives: substitute.`, sc: epv(1) },
        { p: 'd', pts: [2], say: L`Common shock: only \(\ddot a_{65:62}\) changes. The EPV is ${n(v.EI - v.ECS, 0)} lower, and all of the difference is in the spouse's pension.`, sc: epv(2) },
        { p: 'e', plan: 1, say: L`2 points: what changes, and what doesn't.`,
          sc: CH({ series: [{ name: 'Extra chance both alive', pts: extra, slot: 4, anim: true }], xLabel: 'Years from now', xName: 't =', tipX: x => n(x, 1), yDp: 5, yMin: 0 }, 'How much more likely the couple is to be alive together under the common-shock model (λ = 0.0005).') },
        { p: 'e', pts: [0, 1], say: L`With the same single-life mortality, the shock makes it <em>more</em> likely that both are alive together (by the factor \(e^{\lambda t}\)), so \(\ddot a_{65:62}\) goes up and the reversionary annuity goes down. In plain words: some couples now die together, and then no spouse's pension is paid. The member's own pension doesn't change.` },
      ];
    } };

  /* ================================================================ Q5 */
  W['q-profit-zero'] = { blurb: 'One year’s cash flow as a waterfall; profit vector becoming the signature and then the NPV; the NPV curve crossing zero twice; zeroization moving year 2’s profit to cover year 3.',
    make(v) {
      const f2 = x => n(x, 2), cats = ['t = 0', 't = 1', 't = 2', 't = 3'];
      const vec = (arr, slot, kp, o) => arr.map((x, c) => Object.assign({ k: kp + c, c, v: x, slot }, o || {}));
      const yr1 = WF([{ k: 'P', lab: 'Premium', v: 720, slot: 1 }, { k: 'E', lab: 'Expense\n5%', v: -36 }, { k: 'I', lab: 'Interest\n5%', v: 684 * 0.05 }, { k: 'C', lab: 'Expected\nclaims', v: -v.q[0] * 300000 }, { k: 'R', lab: 'Profit\nyear 1', total: true }],
        { fmt: f2, cap: 'Year 1, for a policy in force at the start of the year. No reserves yet.' });
      const pv = hl => BA({ cats, bars: vec(v.pr, 1, 'v').map((b, c) => (hl && c === 3 ? Object.assign(b, { slot: 'bad' }) : b)), fmt: f2, cap: 'Profit vector: per policy in force at the start of each year.' });
      const sigB = BA({ cats, bars: vec(v.pr, 'muted', 'v', { w: 0.4, dx: -0.15, lab: '' }).concat(vec(v.sig, 1, 's', { w: 0.4, dx: 0.15 })), fmt: f2, cap: 'Grey: profit vector. Blue: profit signature, per policy issued.' });
      const disc = BA({ cats: cats.concat(['NPV']), bars: vec(v.sig.map((x, t) => x / Math.pow(1.1, t)), 1, 's').concat([{ k: 'npv', c: 4, v: v.npv, slot: 'ink' }]), fmt: f2, cap: 'Each signature value discounted at 10%, then added up.' });
      const prem = BA({ cats: ['t = 0', 't = 1', 't = 2', 'EPV'], bars: [{ k: 'a', c: 0, v: 720, slot: 1 }, { k: 'b', c: 1, v: 720 * v.ip[1] / 1.1, slot: 1 }, { k: 'c', c: 2, v: 720 * v.ip[2] / 1.21, slot: 1 }, { k: 'd', c: 3, v: v.epvP, slot: 'ink' }], fmt: f2,
        cap: `Premiums per policy issued, discounted at 10%. Margin = ${n(v.npv, 2)} / ${n(v.epvP, 2)} = ${n(v.pm * 100, 2)}%.` });
      const curve = (sig, lo, hi) => { const pts = []; for (let k = 0; k <= 160; k++) { const r = lo + (hi - lo) * k / 160; pts.push([r * 100, AM.npv(sig, r)]); } return pts; };
      const rate1 = CH({ series: [{ name: 'NPV', pts: curve(v.sig, -0.78, 0.8), slot: 1, anim: true }], refY: [{ y: 0, name: '' }], xLabel: 'Discount rate (%)', xName: 'rate', tipX: x => n(x, 1) + '%', yDp: 2,
        marks: v.roots.map(r => ({ x: r * 100, y: 0, name: n(r * 100, 1) + '%', dy: 20 })) }, `NPV of the signature (−100, ${n(v.sig[1], 2)}, ${n(v.sig[2], 2)}, −${n(-v.sig[3], 2)}) at different discount rates: zero twice.`);
      const rate2 = CH({ series: [{ name: 'Original signature', pts: curve(v.sig, -0.2, 0.8), slot: 1 }, { name: 'After zeroization', pts: curve(v.sig2, -0.2, 0.8), slot: 2, anim: true }], refY: [{ y: 0, name: '' }], refX: [{ x: 10, name: '10% hurdle' }],
        xLabel: 'Discount rate (%)', xName: 'rate', tipX: x => n(x, 1) + '%', yDp: 2, marks: [{ x: v.irr2 * 100, y: 0, name: 'IRR ' + n(v.irr2 * 100, 2) + '%', slot: 2, dy: 20 }] }, 'After zeroization the NPV crosses zero once: a single IRR.');
      const zB = BA({ cats, bars: [{ k: 'v0', c: 0, v: -100, slot: 1 }, { k: 'v1', c: 1, v: v.pr[0], slot: 1 }, { k: 'v2', c: 2, v: v.pr2n, slot: 1 }, { k: 'v3', c: 3, v: 0, slot: 1, lab: '0' }],
        links: [{ from: 'v2', to: 'v3', name: 'reserve ' + n(v.V2, 2) }], fmt: f2, cap: 'Profit vector after setting up the reserve at time 2.' });
      const sig2B = BA({ cats, bars: vec(v.sig2, 1, 's').map((b, c) => (c === 3 ? Object.assign(b, { lab: '0' }) : b)), fmt: f2, cap: 'New profit signature: one sign change.' });
      return [
        { say: L`A 3-year term policy, profit tested one policy at a time. The building block is one year's cash flow for a policy in force at the start of that year: premium in, expenses out, interest on the balance, expected claims out.`, sc: yr1 },
        { p: 'a', plan: 1, say: L`2 points: the formula for a year's cash flow, then the values, including time 0.` },
        { p: 'a', pts: [0], say: L`Write the formula once, in words or symbols, before the numbers. There are no reserves yet, so it's just premium less expense, with interest, less expected claims.` },
        { p: 'a', say: L`The mortality rates for ages 55 to 57, and the premium after expenses with a year's interest: 718.20.` },
        { p: 'a', pts: [1], say: L`Claims rise with age while the premium stays level, so profit falls each year and turns negative in year 3. Don't forget \(Pr_0=-100\), the expense at issue.`, sc: pv(false) },
        { p: 'b', plan: 1, say: L`2 points: the probability of still being in force (deaths <em>and</em> lapses), then the signature and the NPV.` },
        { p: 'b', say: L`The signature is per policy <em>issued</em>, so each year's profit is multiplied by the probability that the policy is still in force at the start of that year.` },
        { p: 'b', pts: [0], say: L`Survive the year, then don't lapse at the year end: \((1-q)(0.95)\) for each year.` },
        { p: 'b', say: L`Multiply: year 2's ${n(v.pr[1], 2)} becomes ${n(v.sig[2], 2)}, and year 3's ${n(v.pr[2], 2)} becomes ${n(v.sig[3], 2)}.`, sc: sigB },
        { p: 'b', pts: [1], say: L`Discount each value at the 10% risk discount rate (not the 5% earned rate) and add them up.`, sc: disc },
        { p: 'c', plan: 1, say: L`1 point: the margin is the NPV divided by the EPV of premiums, both at the risk discount rate.`, sc: prem },
        { p: 'c', pts: [0], say: L`The premiums use the same in-force probabilities, lapses included. Leaving lapses out of the premium EPV was the common error in 2024.` },
        { p: 'd', plan: 1, say: L`1 point for two ideas: why a negative cash flow at the end is a problem, and why the IRR doesn't work here.`, sc: pv(true) },
        { p: 'd', pts: [0], say: L`A negative cash flow in year 3 means the insurer has to find new money partway through the contract to pay claims. The prudent fix is a reserve, which part (e) sets up.` },
        { p: 'd', pts: [1], say: L`The signature changes sign twice (−, +, +, −), so the NPV can be zero at more than one rate. The curve crosses zero twice: there's no single IRR.`, sc: rate1 },
        { p: 'e', plan: 1, say: L`2 points: the reserve that makes year 3 exactly zero, then the new profit and signature. Zeroization moves money back in time: year 2's profit pays for year 3's loss.`, sc: pv(true) },
        { p: 'e', n: 2, pts: [0], say: L`Choose \({}_2V\) so the year-3 profit is exactly zero: the reserve plus the net premium, with a year's interest, pays the expected claims.` },
        { p: 'e', n: 2, say: L`Setting up the reserve costs year 2's profit, but only for policies still in force at time 2, so multiply by \((1-q_{56})(0.95)\). Year 2 stays positive, so no reserve is needed at time 1.`, sc: zB },
        { p: 'e', pts: [1], say: L`The new signature has only one sign change.`, sc: sig2B },
        { p: 'f', plan: 1, say: L`2 points: the numbers, then the reason for the direction of the change.`, sc: rate2 },
        { p: 'f', pts: [0], say: L`With one sign change there's exactly one IRR, ${n(v.irr2 * 100, 2)}%.` },
        { p: 'f', pts: [1], say: L`Name both rates. The reserve locks up shareholder money for a year earning 5%, when the shareholder wants 10%. That costs NPV, so it falls slightly. In 2026, full credit needed exactly this comparison.` },
      ];
    } };

  /* ================================================================ Q6 */
  W['q-gains'] = { blurb: 'Where one year’s expected profit comes from; the gains by source as a waterfall from expected to actual; an area diagram showing why interest and expenses interact.',
    make(v) {
      const f0 = x => n(x, 0);
      const per = WF([{ k: 'f', lab: 'Reserve +\npremium − exp.', v: v.V0 + v.P - v.E, slot: 1 }, { k: 'i', lab: 'Interest\n5%', v: (v.V0 + v.P - v.E) * v.i }, { k: 'c', lab: 'Death\nclaims', v: -v.q * v.S }, { k: 'r', lab: 'Reserves for\nsurvivors', v: -(1 - v.q) * v.V1 }, { k: 'p', lab: 'Expected\nprofit', total: true }],
        { fmt: x => n(x, 2), cap: 'Expected basis, per policy in force at the start of year 10.' });
      const gains = k => WF([{ k: 'x', lab: 'Expected\nprofit', v: v.expected, slot: 'muted' }].concat(k >= 1 ? [{ k: 'i', lab: 'Interest', v: v.gi }] : [], k >= 2 ? [{ k: 'e', lab: 'Expenses', v: v.ge }] : [], k >= 3 ? [{ k: 'm', lab: 'Mortality', v: v.gm }] : [], k >= 4 ? [{ k: 'a', lab: 'Actual\nprofit', total: true }] : []),
        { fmt: f0, yMax: 950000, cap: 'Block of 1,000 policies.' });
      const area = k => ({ t: 'custom', h: 330, title: 'Area diagram of interest earned on funds', draw: ({ g, s, place }) => {
        const x0 = 60, xF1 = 270, xF = 330, y0 = 300, yi = 175, yi1 = 95;
        const R = (x, y, w, hh, f, o) => g.append(s('rect', { x, y, width: w, height: hh, style: `fill:${f};opacity:${o === undefined ? 1 : o};stroke:var(--surface);stroke-width:2` }));
        R(x0, yi, xF1 - x0, y0 - yi, 'var(--soft)');
        R(xF1, yi, xF - xF1, y0 - yi, 'var(--bad)', 0.55);
        R(x0, yi1, xF1 - x0, yi - yi1, 'var(--good)', 0.55);
        R(xF1, yi1, xF - xF1, yi - yi1, k >= 1 ? 'var(--ink)' : 'var(--muted)', k >= 1 ? 0.85 : 0.4);
        g.append(s('path', { d: `M${x0},${yi1 - 30} V${y0} H${xF + 40}`, style: 'fill:none;stroke:var(--ink);stroke-width:2' }));
        place(xF1, y0 + 14, L`\(F'\)`, 'tickl'); place(xF, y0 + 14, L`\(F\)`, 'tickl');
        place(x0 - 22, yi, L`\(i\)`, 'tickl'); place(x0 - 22, yi1, L`\(i'\)`, 'tickl');
        place((x0 + xF1) / 2, (yi + y0) / 2, 'expected-rate interest on actual funds', 'bxnote', 220);
        place((x0 + xF1) / 2, (yi1 + yi) / 2, 'extra interest on actual funds', 'bxnote', 220);
        place(xF + 50, (yi + y0) / 2, 'extra expense', 'tickl');
        place((xF1 + xF) / 2, yi1 - 16, k >= 1 ? 'cross term' : '', 'tickl');
        place(x0 + 170, 26, 'Funds invested at the start of the year (not to scale)', 'tickl');
        place(505, 112, `<table class="num compact"><thead><tr><th>Order</th><th>Interest</th><th>Expenses</th></tr></thead><tbody><tr><td>Interest first</td><td>${f0(v.gi)}</td><td>${f0(v.ge)}</td></tr><tr><td>Expenses first</td><td>${f0(v.gi2)}</td><td>${f0(v.ge2)}</td></tr></tbody></table>`, 'tbl', 210);
        if (k >= 2) place(505, 230, 'Mortality gain: deaths and reserves are both at the year end, so no interest or expense term enters it', 'bxnote', 210);
      }, cap: k >= 1 ? L`The dark corner is \((E'-E)(i'-i)\): 1,000 × 5 × 0.015 = 75. Analyse interest first and it is counted in both gains (added to interest, taken off expenses); analyse expenses first and it is in neither. The total doesn't change.` : '' });
      return [
        { say: L`1,000 policies, one year. The insurer expected a profit of about ${n(v.expected / 1000, 0)} thousand and actually made ${n(v.actual / 1000, 0)} thousand. Analysis of surplus explains the gap, one assumption at a time.`,
          sc: BA({ cats: ['Expected profit', 'Actual profit'], bars: [{ k: 'x', c: 0, v: v.expected, slot: 'muted' }, { k: 'a', c: 1, v: v.actual, slot: 'ink' }], fmt: f0 }) },
        { p: 'a', plan: 1, say: L`2 points: the formula with the reserve at both ends, then the number. Expected profit is what the opening reserve and premium grow to, less claims, less the reserve still needed for the survivors.`, sc: per },
        { p: 'a', pts: [0], say: L`One policy first, everything on the expected basis: 5% interest, 50 expenses, \(q=0.006\).` },
        { p: 'a', pts: [1], say: L`Then scale up to the 1,000 policies.` },
        { p: 'b', plan: 1, say: L`3 points, one per source, in the order given: interest, then expenses, then mortality. Each gain uses actual values for the sources already analysed and expected values for the rest.`, sc: gains(0) },
        { p: 'b', pts: [0], say: L`Interest: the expected-basis funds earned 6.5% instead of 5%.`, sc: gains(1) },
        { p: 'b', pts: [1], say: L`Expenses: 5 more per policy, paid at the start of the year, so the loss includes interest at the <em>actual</em> rate, 1.065, because interest has already been analysed.`, sc: gains(2) },
        { p: 'b', pts: [2], say: L`Mortality: 2 fewer deaths than expected, each saving the sum at risk \(100{,}000-13{,}890\), not the full 100,000. The reserve would have been released on death anyway.`, sc: gains(3) },
        { p: 'c', plan: 1, say: L`1 point: check that the gains add up to actual minus expected. The check also catches arithmetic slips.` },
        { p: 'c', n: 2, pts: [0], say: L`Actual profit on the actual basis, then the reconciliation: the three gains add up exactly to the difference.`, sc: gains(4) },
        { p: 'd', plan: 1, say: L`2 points: why interest and expenses interact, and why mortality doesn't. The diagram is the interest earned in the year: funds across, interest rate up.`, sc: area(0) },
        { p: 'd', pts: [0], say: L`Expenses are paid at the start of the year, so they would have earned interest. The small corner, the change in expenses times the change in interest rate, belongs to whichever source is analysed second, so the split depends on the order.`, sc: area(1) },
        { p: 'd', pts: [1], say: L`Death claims and reserves are both year-end amounts, so the mortality gain involves neither the interest rate nor expenses: its value doesn't depend on where it comes in the order.`, sc: area(2) },
      ];
    } };

  /* ================================================================ Q7 */
  W['q-db-fas'] = { blurb: 'Salaries by calendar year with the final-average windows marked; a deferred annuity drawn on a timeline; how the accrued benefit grows in a year; PUC and TUC contribution rates across a whole career.',
    make(v) {
      const yrs = []; for (let y = 2024; y <= 2041; y++) yrs.push(y);
      const sal = (br, hl, cap) => BA({ cats: yrs.map(y => String(y)), every: 3, h: 300, tickFmt: x => n(x / 1000, 0) + 'K', bars: yrs.map((y, c) => ({ k: 'y' + y, c, v: 90000 * Math.pow(1.03, y - 2026), slot: hl(y) ? 1 : 'muted', lab: '' })), br, cap });
      const proj = sal([{ c0: 15, c1: 17, name: 'projected FAS ' + n(v.FAS, 0) }], y => y >= 2039, 'Salary by calendar year. FAS at retirement uses the last three full years, 2039 to 2041.');
      const now = sal([{ c0: 0, c1: 2, name: 'current FAS ' + n(v.FASnow, 0) }], y => y <= 2026, 'TUC uses the FAS at the valuation date: 2024 to 2026.');
      const defer = { t: 'custom', h: 300, title: 'Timeline of a deferred life annuity', draw: ({ g, s, place }) => {
        const X = a => 60 + (a - 50) / 45 * 540, y = 210;
        g.append(s('line', { x1: X(50), x2: X(95), y1: y, y2: y, style: 'stroke:var(--ink);stroke-width:2' }));
        for (let a = 65; a < 95; a++) { const hh = 70 * AM.tpx(65, a - 65); g.append(s('rect', { x: X(a) + 1, y: y - hh, width: 540 / 45 - 2, height: hh, style: 'fill:var(--s1);opacity:.75' })); }
        [50, 65, 80, 95].forEach(a => { g.append(s('line', { x1: X(a), x2: X(a), y1: y, y2: y + 8, style: 'stroke:var(--ink);stroke-width:2' })); place(X(a), y + 24, 'age ' + a, 'tickl'); });
        g.append(s('path', { d: `M${X(65)},${y - 84} C${X(61)},${y - 130} ${X(54)},${y - 130} ${X(50)},${y - 84}`, style: 'fill:none;stroke:var(--ink);stroke-width:2.5' }));
        g.append(s('path', { d: `M${X(50)},${y - 80} l-6,-11 l12,0 Z`, style: 'fill:var(--ink)' }));
        place(X(57.5), y - 150, L`\(\times\,v^{15}\,{}_{15}p_{50} = ${n(Math.pow(1.05, -15), 5)}\times${n(v.p15, 5)}\)`, 'tickl');
        place(X(80), y - 100, L`\(\ddot a^{(12)}_{65} = ${n(v.a12, 4)}\) at 65`, 'tickl');
        place(X(50), y - 60, L`\(${n(v.fct, 5)}\) at 50`, 'tickl');
      }, cap: 'Value at age 50 of 1 a year paid monthly from 65 for life. Bars: the chance of still being alive to be paid.' };
      const ncB = BA({ cats: ['NC (PUC)', '2027 salary'], bars: [{ k: 'n', c: 0, v: v.NC, slot: 1 }, { k: 's', c: 1, v: v.S27, slot: 'muted' }], fmt: x => n(x, 0), cap: `${n(v.NC, 2)} / ${n(v.S27, 0)} = ${n(100 * v.NC / v.S27, 2)}% of salary.` });
      const B27 = v.B0, B28 = v.B1, newYr = 0.016 * v.FAS28, rise = 0.016 * 20 * (v.FAS28 - v.FASnow);
      const tucW = WF([{ k: 'b0', lab: 'Accrued\nnow', v: B27, slot: 'muted' }, { k: 'n', lab: 'One more\nyear', v: newYr }, { k: 'r', lab: 'Pay rise on\n20 past years', v: rise }, { k: 'b1', lab: 'Accrued in\na year', total: true }],
        { fmt: x => n(x, 0), yMin: 25000, cap: 'Accrued pension (a year, from 65) under TUC. The normal cost pays for both increases.' });
      const fct = x => Math.pow(1.05, -(65 - x)) * AM.tpx(x, 65 - x) * v.a12, sl = y => Math.pow(1.03, y);
      const fasNow = x => (sl(x - 3) + sl(x - 2) + sl(x - 1)) / 3, fasP = (sl(62) + sl(63) + sl(64)) / 3;
      const puc = [], tuc = []; for (let x = 30; x <= 64; x++) { puc.push([x, 100 * 0.016 * fasP * fct(x) / sl(x)]); tuc.push([x, 100 * 0.016 * ((x - 29) * fasNow(x + 1) - (x - 30) * fasNow(x)) * fct(x) / sl(x)]); }
      const career = CH({ series: [{ name: 'PUC', pts: puc, slot: 1, anim: true }, { name: 'TUC', pts: tuc, slot: 2, anim: true }], xLabel: 'Age of the member', xName: 'age', tipX: x => n(x, 0), yFmt: x => n(x, 0) + '%', tipY: x => n(x, 2) + '%',
        marks: [{ x: 50, y: 100 * v.NC / v.S27, name: 'PUC ' + n(100 * v.NC / v.S27, 2) + '%', slot: 1, pos: 'l' }, { x: 50, y: 100 * v.NCT / v.S27, name: 'TUC ' + n(100 * v.NCT / v.S27, 2) + '%', slot: 2, pos: 'l', dy: -16 }] },
        'Normal contribution rate at each age for a member who joined at 30, same plan and basis.');
      return [
        { say: L`A final-salary pension. The member is 50 with 20 years of service and retires at 65, 15 years from now. Nearly every mark in this question depends on two things: which salaries count, and how many years of service count.`, sc: sal([], () => false, 'Salary by calendar year. The valuation date is 1 January 2027.') },
        { p: 'a', plan: 1, say: L`2 points: FAS from the right three years, then the ratio. Write down which calendar years FAS uses: the 2025 examiners saw many answers that were one salary increase out.`, sc: proj },
        { p: 'a', say: L`Retiring on 1 January 2042 means the last three full years are 2039, 2040 and 2041: 13, 14 and 15 increases after 2026. And 20 years of service so far plus 15 to come makes 35.` },
        { p: 'a', pts: [0], say: L`FAS is the average of those three salaries.` },
        { p: 'a', say: L`The pension is 1.6% per year of service, and the comparison salary is 2041's, the year before retirement.`,
          sc: BA({ cats: ['First year’s pension', 'Salary in 2041'], bars: [{ k: 'p', c: 0, v: v.ben, slot: 1 }, { k: 's', c: 1, v: v.S41, slot: 'muted' }], fmt: x => n(x, 0) }) },
        { p: 'a', pts: [1], say: L`Give the ratio to 0.01% as asked: ${n(100 * v.RR, 2)}%.` },
        { p: 'b', plan: 1, say: L`2 points: what PUC counts, then the number. PUC values the service to date, with salary projected to retirement.`, sc: defer },
        { p: 'b', say: L`State the method in a line, so the grader knows what you're valuing.` },
        { p: 'b', say: L`Value at 50 of 1 a year from 65: discount 15 years, survive 15 years, then the monthly annuity factor. Every method in this question uses this same factor, so work it out once and label it.` },
        { p: 'b', pts: [0, 1], say: L`AL = accrued pension × deferred annuity factor: 20 years at 1.6% of the projected FAS.` },
        { p: 'c', plan: 1, say: L`2 points: the amount, then the rate on the 2027 salary.`, sc: ncB },
        { p: 'c', pts: [0], say: L`One more year of accrual at the projected FAS, valued with the same factor.` },
        { p: 'c', pts: [1], say: L`The contribution is for 2027, so divide by the 2027 salary (92,700), not 2026's. Leaving the answer as an amount when a rate was asked for lost marks in 2026.` },
        { p: 'd', plan: 1, say: L`2 points: the AL with today's salary, then the normal cost from the change in the accrued benefit.`, sc: now },
        { p: 'd', say: L`One line on the method: TUC uses FAS at the valuation date, with no future increases.` },
        { p: 'd', pts: [0], say: L`Current FAS uses 2024 to 2026. The AL uses the same deferred annuity factor.` },
        { p: 'd', say: L`The TUC normal cost is the value of the increase in the accrued benefit over the year.`, sc: tucW },
        { p: 'd', say: L`A year from now the member has 21 years of service <em>and</em> a FAS one year further on. Both increases count.` },
        { p: 'd', pts: [1], say: L`Value the increase and divide by the 2027 salary. Taking only the new year of service would miss the pay rise on past service, which at 50 is a big part of the cost.` },
        { p: 'e', plan: 1, say: L`2 points: why TUC is higher at 50, and how it changes for a 30-year-old. The chart shows both rates over a whole career.`, sc: career },
        { p: 'e', pts: [0], say: L`Under TUC the normal cost pays for this year's pay rise on all 20 years of past service, because the AL was valued at today's salary. PUC already paid for those rises in the AL.` },
        { p: 'e', pts: [1], say: L`At 30 there's little past service to revalue and a long time to discount, so TUC is below PUC. The TUC rate then climbs steeply with age, while PUC stays much flatter.` },
      ];
    } };

  /* ================================================================ Q8 */
  W['q-dc-care'] = { blurb: 'Thirty years of contributions growing to 65 (early ones grow most); each year’s CARE accrual falling short of final salary; who carries which risk; the contribution rate against salary growth.',
    make(v) {
      const ages = []; for (let k = 0; k < 30; k++) ages.push(35 + k);
      const S = k => 70000 * Math.pow(1.03, k + 1), f0 = x => n(x, 0);
      const salB = BA({ cats: ages.map(String), every: 5, bars: ages.map((a, k) => ({ k: 's' + k, c: k, v: S(k), slot: 'muted', lab: '' })), refY: [{ y: v.S64, name: 'final salary ' + f0(v.S64) }], tickFmt: x => n(x / 1000, 0) + 'K', cap: 'Salary in each year of age, 35 to 64.' });
      const accB = BA({ cats: ages.map(String), every: 5, bars: ages.map((a, k) => ({ k: 's' + k, c: k, v: S(k) * Math.pow(1.06, 30 - k), slot: 1, lab: '' })), tickFmt: x => n(x / 1000, 0) + 'K',
        cap: L`What each year's salary grows to by 65 at 6%: \(70{,}000(1.03)^{k+1}(1.06)^{30-k}\). The bars add up to ${f0(v.acc)}.` });
      const careB = BA({ cats: ages.map(String), every: 5, bars: ages.map((a, k) => ({ k: 's' + k, c: k, v: 0.015 * S(k) * Math.pow(1.02, 29 - k), slot: 3, lab: '' })), refY: [{ y: 0.015 * v.S64, name: '1.5% of final salary' }], yMin: 0,
        cap: `Each year’s CARE pension at 65, revalued at 2%. They add up to ${f0(v.ben)} a year.` });
      const grid = k => ({ t: 'custom', h: 300, title: 'Who bears each risk', draw: ({ g, s, place }) => {
        const rows = ['Investment return', 'Annuity price at 65', 'Pay rises above 2%'], dc = ['member', 'member', 'n/a: fund not linked to salary'], ca = ['employer', 'employer', 'member'];
        place(330, 30, '<b>DC</b>', 'tickl'); place(520, 30, '<b>CARE</b>', 'tickl');
        rows.forEach((r, i) => {
          const y = 80 + i * 76;
          g.append(s('line', { x1: 20, x2: 620, y1: y + 36, y2: y + 36, style: 'stroke:var(--grid)' }));
          place(120, y, r, 'bxnote', 200);
          const on = (c, who) => (k >= c ? (who === 'member' ? 'chip pink' : who === 'employer' ? 'chip em' : 'chip') : 'chip off');
          place(330, y, dc[i], on(1, dc[i]), 170); place(520, y, ca[i], on(2, ca[i]), 170);
        });
      } });
      const cOf = gr => { let acc = 0; for (let k = 0; k < 30; k++) acc += 70000 * Math.pow(1 + gr, k + 1) * Math.pow(1.06, 30 - k); return 0.5 * 70000 * Math.pow(1 + gr, 30) * v.a12 / acc; };
      const cg = []; for (let k = 0; k <= 50; k++) { const gr = 0.06 * k / 50; cg.push([gr * 100, 100 * cOf(gr)]); }
      const cCh = CH({ series: [{ name: 'Contribution rate needed', pts: cg, slot: 1, anim: true }], xLabel: 'Salary growth a year (%)', xName: 'growth', tipX: x => n(x, 1) + '%', yFmt: x => n(x, 0) + '%', tipY: x => n(x, 2) + '%',
        refX: [{ x: 6, name: 'return 6%' }], marks: [{ x: 3, y: 100 * v.c, name: n(100 * v.c, 3) + '%', pos: 'l' }, { x: 4, y: 100 * v.c4, name: n(100 * v.c4, 3) + '%', pos: 'l' }] }, 'The rate rises as salary growth approaches the 6% investment return.');
      return [
        { say: L`A 30-year career and two pension designs. The DC design builds a fund that buys a pension at 65; the CARE design builds the pension directly, a slice each year.`, sc: salB },
        { p: 'a', plan: 1, say: L`3 points: the target fund, the accumulated contributions, the rate. Work backward from what is needed at 65.` },
        { p: 'a', say: L`Pin down the salaries first: the final salary has 30 increases.` },
        { p: 'a', pts: [0], say: L`The target is 50% of final salary a year, so the fund must buy that pension at the annuity price.` },
        { p: 'a', pts: [1], say: L`Each contribution is paid at the start of its year and grows to 65: the first one for 30 years. Watch the bars grow: the early, smaller salaries end up worth the most. Say which timing you use, because start versus end of year changes the answer by a factor of 1.06.`, sc: accB },
        { p: 'a', pts: [2], say: L`Divide: \(c = ${n(100 * v.c, 3)}\%\) of salary each year.` },
        { p: 'b', plan: 1, say: L`3 points: the accrual rate, the revaluation, then the pension and ratio.`, sc: careB },
        { p: 'b', pts: [0], say: L`Each year's 1.5% is revalued from the end of the year it was earned to 65: \(29-k\) years. Write that exponent down.` },
        { p: 'b', pts: [1], say: L`Add up the 30 revalued slices: ${n(v.ben, 2)} a year.` },
        { p: 'b', pts: [2], say: L`The ratio is ${n(100 * v.RR, 2)}%, short of the 50% target. The chart shows why: every slice grows at 2% while salaries grow at 3%, so each one ends up below 1.5% of final salary.` },
        { p: 'c', plan: 1, say: L`2 points. "Compare" means both designs, and for each one who bears which risk, and why.`, sc: grid(0) },
        { p: 'c', pts: [0], say: L`DC: the member carries the investment risk and the annuity-price risk at 65, because the pension is whatever the fund buys.`, sc: grid(1) },
        { p: 'c', pts: [1], say: L`CARE: the formula fixes the pension, so the employer carries those risks. The member carries the risk that pay rises outrun the 2% revaluation, which is why the ratio came out below target.`, sc: grid(2) },
        { p: 'd', plan: 1, say: L`2 points: the new rate, then the direction with a reason.`, sc: cCh },
        { p: 'd', pts: [0], say: L`Repeat (a) with 4% salary growth.` },
        { p: 'd', pts: [1], say: L`The target is tied to final salary, but contributions only earn 6%. The gap between return and salary growth is what makes saving early efficient, and at 4% that gap narrows, so a higher rate is needed.` },
      ];
    } };

  /* ================================================================ Q9 */
  W['q-ul-a'] = { blurb: 'The account value rolled forward as a waterfall, with the cost of insurance depending on the result; the amount at risk for Type A and Type B; the corridor kicking in; the no-lapse guarantee reserve.',
    make(v) {
      const f2 = x => n(x, 2), int1 = (3780 - v.coi1) * 0.045;
      const av = k => WF([{ k: 'P', lab: 'Premium', v: 4000, slot: 1 }, { k: 'E', lab: 'Expense\ncharge', v: -220 }, { k: 'C', lab: 'Cost of\ninsurance', v: -v.coi1, vl: k >= 2 ? undefined : '?' }, { k: 'I', lab: 'Interest\n4.5%', v: int1, vl: k >= 2 ? undefined : '?' }, { k: 'A', lab: 'Account value\nat year end', total: true, vl: k >= 2 ? undefined : '?' }],
        { fmt: f2, links: k === 1 ? [{ from: 'A', to: 'C', name: 'COI depends on this' }] : [], cap: k >= 2 ? '' : 'The cost of insurance depends on the year-end account value, which depends on the cost of insurance.' });
      const sarCh = CH({ series: [{ name: 'Type A: face amount − AV', pts: [[0, 250000], [250000, 0]], slot: 1, anim: true }, { name: 'Type B: always the ADB', pts: [[0, 250000], [250000, 250000]], slot: 2, anim: true }],
        xLabel: 'Account value', xName: 'AV', tipX: x => n(x, 0), yFmt: x => n(x / 1000, 0) + 'K', yDp: 0, yMin: 0, yMax: 300000 }, 'Amount at risk (what the insurer pays from its own money on death), with a 250,000 face amount or ADB.');
      const corr = k => CH({ series: [{ name: 'Death benefit', pts: [[150000, 250000], [200000, 250000], [260000, 325000]], slot: 1, w: 3 }, { name: '125% of AV', pts: [[150000, 187500], [260000, 325000]], slot: 'muted', dash: true }],
        refX: [{ x: 200000, name: 'corridor starts' }], xLabel: 'Account value at the end of year 31', xName: 'AV', tipX: x => n(x, 0), yFmt: x => n(x / 1000, 0) + 'K', yDp: 0,
        marks: [k >= 1 ? { x: v.AVa, y: 250000, name: 'first try ' + n(v.AVa, 0), pos: 'l', dy: 20 } : null, k >= 2 ? { x: v.AVa, y: 1.25 * v.AVa, name: '1.25 × ' + n(v.AVa, 0) + ' > 250,000', pos: 'l' } : null, k >= 3 ? { x: v.AVc, y: v.DBc, name: 'DB ' + n(v.DBc, 0), slot: 2, pos: 'r', dy: 18 } : null].filter(Boolean) },
        'Death benefit = the greater of 250,000 and 125% of the account value.');
      const nlg5 = WF([{ k: 'a', lab: 'Guaranteed\ndeath benefit', v: v.FA * v.A135, slot: 1 }, { k: 'b', lab: 'Premiums\nstill to come', v: -4000 * v.a25 }, { k: 'c', lab: 'Account\nvalue', v: -v.AV5 }, { k: 'r', lab: 'Before\nfloor', total: true }],
        { fmt: x => n(x, 0), refY: [{ y: 0, name: '' }], cap: 'Time 5: negative, so the reserve is max(·, 0) = 0.' });
      const nlg30 = WF([{ k: 'a', lab: 'Guaranteed\ndeath benefit', v: v.FA * v.A110, slot: 1 }, { k: 'b', lab: 'Premiums\nstill to come', v: 0, vl: '0' }, { k: 'c', lab: 'Account\nvalue', v: -30000 }, { k: 'r', lab: 'Reserve', total: true }],
        { fmt: x => n(x, 0), cap: 'Time 30 in the low-interest scenario.' });
      return [
        { say: L`Universal life is an account: money goes in, charges come out, interest is credited. Type A pays the face amount on death, so the insurer's own money at risk is the face amount minus the account value.`, sc: av(0) },
        { p: 'a', plan: 1, say: L`3 points: the COI on the right amount, setting up the equations, then solving with the corridor check. "Show that it is 3,721" means the working is what's marked.` },
        { p: 'a', say: L`Start with the pieces: the expense charge, and the COI mortality at 120% of the table.` },
        { p: 'a', say: L`Say what the sum at risk is. For Type A it's \(FA-AV_1\), so the COI depends on the year-end account value.` },
        { p: 'a', pts: [0], say: L`Two equations, two unknowns. The arrow shows the circularity: the account value needs the COI, and the COI needs the account value.`, sc: av(1) },
        { p: 'a', say: L`Say what you're doing: substitute one equation into the other.` },
        { p: 'a', pts: [1], say: L`Solve: \(AV_1=${f2(v.AV1)}\) and \(COI_1=${f2(v.coi1)}\). Now every bar in the waterfall has a value.`, sc: av(2) },
        { p: 'a', pts: [2], say: L`Always check the corridor: 125% of ${f2(v.AV1)} is nowhere near 250,000, so the face amount applies. One line, and it's part of the third point.` },
        { p: 'b', plan: 1, say: L`1 point: the amount at risk for each type, and why.`, sc: sarCh },
        { p: 'b', pts: [0], say: L`Type A pays the face amount, and part of it is the policyholder's own account, so the insurer's risk shrinks as the AV grows. Type B pays AV plus the ADB, so the insurer's risk is always the ADB.` },
        { p: 'c', plan: 1, say: L`3 points: test the face amount, re-solve with the corridor, then the death benefit. The corridor applies once 125% of the AV exceeds 250,000, that is, once the AV passes 200,000.`, sc: corr(0) },
        { p: 'c', say: L`First assume the death benefit is the face amount, and solve as in (a).` },
        { p: 'c', say: L`That gives \(AV_{31}=${n(v.AVa, 2)}\).`, sc: corr(1) },
        { p: 'c', pts: [0], say: L`Test it: 125% of that is ${n(1.25 * v.AVa, 0)}, above 250,000. So the assumption was wrong and the corridor applies. Showing this test is the first point.`, sc: corr(2) },
        { p: 'c', pts: [1], say: L`Now the sum at risk is \(0.25\,AV_{31}\), which again depends on \(AV_{31}\): solve the circular equation again.` },
        { p: 'c', pts: [2], say: L`The death benefit is 125% of the final account value.`, sc: corr(3) },
        { p: 'd', plan: 1, say: L`3 points, one per sub-part. The reserve is what the guarantee promises, minus the premiums still to come, minus the account value already there, floored at zero.`, sc: nlg5 },
        { p: 'd', pts: [0], say: L`(i) All three terms, then the floor. Early on, the premiums still to come plus the account value are worth far more than the guarantee.` },
        { p: 'd', say: L`(ii) After 30 years all the premiums have been paid, so that term is zero.`, sc: nlg30 },
        { p: 'd', pts: [1], say: L`Deduct the account value: forgetting it was the main reason only about 15% of candidates got the NLG reserve right in 2025.` },
        { p: 'd', pts: [2], say: L`(iii) Explain both ends: early, future premiums and the AV cover the guarantee; later, premiums have stopped, mortality is higher and the AV may have been run down.` },
      ];
    } };

  /* ================================================================ Q10 */
  W['q-ul-b-profit'] = { blurb: 'The Type B account value with no circularity; each year’s profit traced through premiums, claims, surrenders and reserves; the profit split into interest, expense and mortality margins.',
    make(v) {
      const f2 = x => n(x, 2), q50 = v.q50, q51 = v.q51;
      const av1 = WF([{ k: 'P', lab: 'Premium', v: 5000, slot: 1 }, { k: 'E', lab: 'Expense\ncharge', v: -250 }, { k: 'C', lab: 'Cost of\ninsurance', v: -v.coi1 }, { k: 'I', lab: 'Interest\n4%', v: (4750 - v.coi1) * 0.04 }, { k: 'A', lab: 'AV year 1', total: true }], { fmt: f2, cap: 'The policyholder’s account in year 1. The COI is on the fixed 100,000.' });
      const pr1 = WF([{ k: 'a', lab: 'Premium −\nexpenses', v: 4100, slot: 1 }, { k: 'b', lab: 'Interest\n6%', v: 246 }, { k: 'c', lab: 'Deaths:\nAV + 100,000', v: -q50 * (v.AV1 + 100000) }, { k: 'd', lab: 'Surrenders\nAV − 1,500', v: -(1 - q50) * 0.1 * (v.AV1 - 1500) }, { k: 'e', lab: 'Reserves:\nAV for stayers', v: -(1 - q50) * 0.9 * v.AV1 }, { k: 'f', lab: 'Profit\nyear 1', total: true }],
        { fmt: f2, cap: 'The insurer’s year 1, per policy in force at the start.' });
      const pr2 = WF([{ k: 'a', lab: 'Reserve AV₁ +\npremium − exp.', v: v.AV1 + 5000 - 150, slot: 1 }, { k: 'b', lab: 'Interest\n6%', v: (v.AV1 + 4850) * 0.06 }, { k: 'c', lab: 'Deaths:\nAV + 100,000', v: -q51 * (v.AV2 + 100000) }, { k: 'e', lab: 'Reserves:\nAV for stayers', v: -(1 - q51) * v.AV2 }, { k: 'f', lab: 'Profit\nyear 2', total: true }],
        { fmt: f2, cap: 'Year 2: the opening reserve is now an asset that earns interest.' });
      const sig = BA({ cats: ['t = 1', 't = 2', 'NPV'], bars: [{ k: 'a', c: 0, v: v.sig[1], slot: 1 }, { k: 'b', c: 1, v: v.sig[2], slot: 1 }, { k: 'n', c: 2, v: v.npv, slot: 'ink' }], fmt: f2, cap: 'Profit signature and its NPV at 10%.' });
      const src = WF([{ k: 's', lab: 'Interest\nspread', v: v.spread }, { k: 'e', lab: 'Expense\nmargin', v: v.expm }, { k: 'm', lab: 'Mortality\nmargin', v: v.mort }, { k: 't', lab: 'Profit\nyear 2', total: true }], { fmt: f2, cap: 'Year-2 profit by source.' });
      const cred = WF([{ k: 'a', lab: 'Profit at\n4% credited', v: v.Pr2, slot: 'muted' }, { k: 'b', lab: 'Less credited\ninterest', v: v.dAV }, { k: 'c', lab: 'Profit at\n3% credited', total: true }], { fmt: f2 });
      return [
        { say: L`Type B: the death benefit is the account value plus 100,000, so the insurer's own risk is always the 100,000 and there's no circularity. Two sets of books run side by side: the policyholder's account and the insurer's profit test.`, sc: av1 },
        { p: 'a', plan: 1, say: L`2 points: the COIs on the right amount, then the two account values.` },
        { p: 'a', say: L`One line that saves the grader guessing: the COI is on the fixed ADB, so there's no circularity.` },
        { p: 'a', pts: [0], say: L`Year 1: COI at 110% mortality, discounted at 5%, on 100,000. Then roll the account forward.` },
        { p: 'a', pts: [1], say: L`Year 2 starts from \(AV_1\) and repeats the same steps.` },
        { p: 'b', plan: 1, say: L`3 points: year 1, year 2, and the values. This is the insurer's view: real expenses, real interest, and real surrenders.`, sc: pr1 },
        { p: 'b', say: L`Say what the profit is per: a policy in force at the start of the year, on the profit-test mortality.` },
        { p: 'b', pts: [0], say: L`Year 1 has everything at once: the 900 initial expense, death benefits of the AV plus 100,000, surrender values net of the 1,500 charge, and a reserve equal to the AV for those who stay. The big drop is setting up that reserve.` },
        { p: 'b', pts: [1, 2], say: L`Year 2: the opening reserve \(AV_1\) is now an asset that earns 6%. Leaving it out is the classic mistake, and it would make year 2 look like a huge loss.`, sc: pr2 },
        { p: 'c', plan: 1, say: L`2 points: the probability of staying in force (deaths and surrenders), then the NPV.`, sc: sig },
        { p: 'c', pts: [0], say: L`10% surrender at the end of year 1, after deaths: \((1-q_{50})(0.9)\).` },
        { p: 'c', pts: [1], say: L`Discount at the 10% risk discount rate.` },
        { p: 'c', say: L`Interpret the sign: the 900 initial expense outweighs the early charges, and UL profits come from margins in later years.` },
        { p: 'd', plan: 1, say: L`2 points: show the split algebraically, then the three numbers.`, sc: src },
        { p: 'd', say: L`Rewrite the opening funds as the amount that is credited interest, plus the expense margin, plus the COI.` },
        { p: 'd', pts: [0], say: L`Each margin is the difference between what was charged and what it cost: 6% earned versus 4% credited, 250 charged versus 150 spent, and the COI charged versus the expected death strain.` },
        { p: 'd', pts: [1], say: L`Add them to check they reproduce \(Pr_2\).` },
        { p: 'e', plan: 1, say: L`1 point: the change and why.`, sc: cred },
        { p: 'e', pts: [0], say: L`Crediting 1% less lowers \(AV_2\) by ${f2(v.dAV)}. Every policy needs \(AV_2\), whether it dies (benefit \(AV_2+\)ADB) or stays (reserve \(AV_2\)), so the profit rises by exactly that amount.` },
      ];
    } };

  /* ================================================================ Q11 */
  W['q-gmmb'] = { blurb: 'Simulated fund paths against the 100,000 guarantee, risk-neutral and then real-world; the hedge as a short fund position plus a bond; the charges that pay for it.',
    make(v) {
      const base = { F: 98000, ch: 0.025, G: 100000, T: 10, sig: 0.2, n: 80, seed: 162, ymax: 250000 };
      const rn = Object.assign({ t: 'paths', m: 0.015, theory: v.b.Nmd2, thName: L`Risk-neutral probability Φ(−d₂)`, cap: '80 simulated paths, a typical sample. Risk-neutral world: the fund’s expected return is the 3.5% risk-free rate. Red paths end below the guarantee; the red bars at the right are what the insurer pays.' }, base);
      const rw = Object.assign({ t: 'paths', m: 0.07, theory: v.Pz, thName: 'Real-world probability', cap: 'Same random shocks, but with the higher real-world drift (ln S₁₀/S₀ has mean 0.7). Fewer paths end below the guarantee.' }, base);
      const hedge = BA({ cats: ['Short the fund', 'Risk-free bond', 'Hedge cost'], bars: [{ k: 'a', c: 0, v: v.stock, slot: 'bad' }, { k: 'b', c: 1, v: v.bond, slot: 'good' }, { k: 'c', c: 2, v: v.stock + v.bond, slot: 'ink' }], fmt: x => n(x, 0), cap: 'Replicating portfolio at issue, including the survival factor.' });
      const ch = []; for (let k = 1; k <= 10; k++) ch.push({ k: 'c' + k, c: k - 1, v: AM.tpx(60, k) * 98000 * Math.pow(0.975, k - 1), slot: 1, lab: '' });
      const chB = BA({ cats: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], bars: ch, tickFmt: x => n(x / 1000, 0) + 'K', cap: `Expected present value of a 100% charge in each year (risk-neutral, survival-weighted). Total ${n(v.unit, 0)}.` });
      return [
        { say: L`Each line is one possible path for the fund over 10 years, after charges. At 70 the guarantee tops the fund up to 100,000 if it has fallen below: the red paths are the ones where the insurer pays.`, sc: rn },
        { p: 'a', plan: 1, say: L`3 points: see that it's a put on the charge-adjusted fund, value it, then multiply by survival.` },
        { p: 'a', pts: [0], say: L`The charges come out of the fund every year, so the guarantee is a put on \(98{,}000(0.975)^{10}=${n(v.Fadj, 0)}\), not on 98,000. Making that substitution is the first point.` },
        { p: 'a', say: L`\(d_1\) and \(d_2\), with every input visible.` },
        { p: 'a', pts: [1], say: L`The put value. \(\Phi(-d_2)\) is the risk-neutral chance of ending below 100,000: compare it with the share of red paths.` },
        { p: 'a', pts: [2], say: L`The policyholder has to be alive at 70 to collect, so multiply by \({}_{10}p_{60}\).` },
        { p: 'b', plan: 1, say: L`2 points: both parts of the hedge with their signs, then why it's short the fund.`, sc: hedge },
        { p: 'b', say: L`The fund part carries the minus sign and the survival factor: the two most common slips in 2026.` },
        { p: 'b', pts: [0], say: L`The bond part, then check that the two add up to the GMMB value.` },
        { p: 'b', pts: [1], say: L`The mechanism, not just the label: the liability grows as the fund falls, so the hedge has to gain when the fund falls, and a short position does that.`, sc: rn },
        { p: 'c', plan: 1, say: L`2 points: the real-world probability with survival, then why it's lower. Same random shocks, higher drift: fewer red paths.`, sc: rw },
        { p: 'c', say: L`Standardise using the real-world distribution of \(\ln(S_{10}/S_0)\) given in the question.` },
        { p: 'c', pts: [0], say: L`Multiply by survival to 70: a claim needs the life alive <em>and</em> the fund below 100,000.` },
        { p: 'c', pts: [1], say: L`Risk-neutral probabilities are for pricing and hedging; real-world ones describe what's likely to happen. Expected equity returns are higher in the real world, so the fund is less likely to end below the guarantee.` },
        { p: 'd', plan: 1, say: L`2 points: the EPV of the charges, then the rate that pays for the guarantee.`, sc: chB },
        { p: 'd', say: L`Each year's charge is a fraction of the fund then. Under the risk-neutral measure the discounted fund is worth its starting value, which makes each year's charge easy to value.` },
        { p: 'd', pts: [0], say: L`Add up the survival-weighted values: ${n(v.unit, 0)} per 100% charge.` },
        { p: 'd', pts: [1], say: L`Divide the GMMB cost by that: ${n(100 * v.c, 3)}% of the fund each year.` },
        { p: 'e', plan: 1, say: L`1 point: one reason, explained.`, sc: rn },
        { p: 'e', pts: [0], say: L`Discrete rebalancing is the classic answer: between rebalancing dates the hedge can't keep up with the option. The next question works through that error in numbers.` },
      ];
    } };

  /* ================================================================ Q12 */
  W['q-gmdb-gmib-hedge'] = { blurb: 'Each year’s death benefit guarantee as a put weighted by the chance of dying that year; the annuity price against interest rates; the put’s curve against the straight-line hedge after a 10% fall.',
    make(v) {
      const gm = BA({ cats: ['Year 1', 'Year 2', 'Year 3', 'Total'], bars: v.rows.map((r, i) => ({ k: 'y' + i, c: i, v: r.dq * r.b.price, slot: 1 })).concat([{ k: 't', c: 3, v: v.tot, slot: 'ink' }]), fmt: x => n(x, 2),
        cap: 'Each year: the chance of dying in that year × the value of a put that matures then.' });
      const ann = []; for (let k = 0; k <= 60; k++) { const j = 0.06 * k / 60; ann.push([j * 100, AM.aDue(80, j)]); }
      const annCh = k => CH({ series: [{ name: 'Annuity factor at 80', pts: ann, slot: 1, anim: k === 0 }], refY: [{ y: 10, name: 'option is worth taking above 10' }], xLabel: 'Market interest rate at 80 (%)', xName: 'j =', tipX: x => n(x, 2) + '%', yDp: 4,
        bandX: k >= 1 ? [{ x0: 0, x1: v.j * 100, name: 'in the money' }] : [], marks: k >= 1 ? [{ x: v.j * 100, y: 10, name: 'j* ≈ ' + n(v.j * 100, 2) + '%', pos: 'r' }] : [] }, 'The cost of 1 a year for life at 80 rises as interest rates fall.');
      const S = []; for (let k = 0; k <= 60; k++) S.push(70 + k);
      const P2 = S.map(x => [x, AM.bsPut(x, 100, 0.04, 0.25, 2).price]), P1 = S.map(x => [x, AM.bsPut(x, 100, 0.04, 0.25, 23 / 12).price]);
      const dl = v.b0.stock / 100, hed = S.map(x => [x, dl * x + v.b0.bond]), hed1 = S.map(x => [x, dl * x + v.b0.bond * Math.exp(0.04 / 12)]);
      const conv = k => CH({ series: [{ name: 'Put value today', pts: P2, slot: 1 }, { name: 'Hedge (straight line)', pts: k >= 1 ? hed1 : hed, slot: 2 }].concat(k >= 2 ? [{ name: 'Put value a month later', pts: P1, slot: 3, anim: true }] : []),
        xLabel: 'Fund price S', xName: 'S =', tipX: x => n(x, 0), yDp: 4, yMin: -5, yMax: 35,
        marks: [{ x: 100, y: v.b0.price, name: 'today ' + n(v.b0.price, 4), pos: 'r' }].concat(k >= 1 ? [{ x: 90, y: v.old, name: 'hedge ' + n(v.old, 4), slot: 2, pos: 'l', dy: 18 }] : [], k >= 2 ? [{ x: 90, y: v.b1.price, name: 'put ' + n(v.b1.price, 4), slot: 3, pos: 'l' }] : []),
        segs: k >= 3 ? [{ x0: 90, y0: v.old, x1: 90, y1: v.b1.price, slot: 'bad', w: 4, name: 'error ' + n(v.err, 4) }] : [] }, 'The hedge is a straight line that touches the put’s curve at S = 100.');
      return [
        { say: L`Three independent parts, worth 4, 3 and 3. Treat them as three short questions and read each one fresh.`, sc: gm },
        { p: 'a', plan: 1, say: L`4 points: the payoff as a put for each year, the deferred death probabilities, the three put values, the total.` },
        { p: 'a', pts: [0], say: L`Identify the payoff. On death in year \(k\) the insurer pays the shortfall below 50,000 at time \(k\): a \(k\)-year put on the fund after \(k\) years of charges.` },
        { p: 'a', pts: [1, 2], say: L`A table keeps the three calculations side by side. Use the deferred probability \({}_{k-1|}q_{70}\), dying <em>in</em> year \(k\), not \(q_{70+k-1}\). The 2025 examiners flagged that slip.` },
        { p: 'a', pts: [3], say: L`Weight each put by its probability and add.` },
        { p: 'b', plan: 1, say: L`3 points, one per sub-part. The option is worth taking when buying the same income in the market would cost more than the fund.`, sc: annCh(0) },
        { p: 'b', pts: [0], say: L`(i) Compare the two choices in symbols: income worth \(0.10F\,\ddot a_{80}\) against cash \(F\).` },
        { p: 'b', pts: [1], say: L`(ii) Interpolate between 2% and 3% to find where \(\ddot a_{80}\) equals 10. Below that rate, annuities are expensive and the guarantee pays off.`, sc: annCh(1) },
        { p: 'b', pts: [2], say: L`(iii) The payoff depends on interest rates at 80, not only on the fund, so a hedge built from the equity fund can't cover it.` },
        { p: 'c', plan: 1, say: L`3 points: the starting hedge, the hedging error after a month, the reason for its sign.`, sc: conv(0) },
        { p: 'c', pts: [0], say: L`(i) The replicating portfolio: short \(\Phi(-d_1)\) units of the fund plus a bond. On the chart it's the straight line touching the put's curve at 100.` },
        { p: 'c', say: L`(ii) A month later the fund is at 90. Value the old portfolio there: the same short position, and the bond with a month's interest.`, sc: conv(1) },
        { p: 'c', say: L`What the insurer now needs is a put with 23 months to go, at \(S=90\).`, sc: conv(2) },
        { p: 'c', pts: [1], say: L`The difference is the hedging error: money the insurer has to add to rebalance.`, sc: conv(3) },
        { p: 'c', pts: [2], say: L`(iii) The hedge is a straight line and the put is a curve bending upward (convex). After a big move either way, the curve sits above the line, so the insurer loses. A 10% fall in a month is large next to a monthly volatility of about \(0.25\sqrt{1/12}\approx7\%\).` },
      ];
    } };

  window.WALKS = W;
  if (typeof module !== 'undefined' && module.exports) module.exports = W;
})();

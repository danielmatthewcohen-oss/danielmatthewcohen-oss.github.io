/* Topics, the 17-week plan (21 Dec 2026 to 18 Apr 2027) and the past-exam map. */
(function () {
  window.TOPICS = {
    1: { name: 'Survival models', short: 'Survival', weight: '10–20%', what: 'Mortality curves, Markov multi-state models, Kolmogorov, multiple decrements, MLE' },
    2: { name: 'State-dependent valuation', short: 'Multi-state $', weight: '12–20%', what: 'Premiums, Woolhouse, policy values, Thiele' },
    3: { name: 'Joint lives', short: 'Joint', weight: '8–16%', what: 'Joint and last-survivor functions, dependence, common shock' },
    4: { name: 'Profit analysis', short: 'Profit', weight: '10–20%', what: 'Profit tests, NPV, IRR, margin, zeroization, gains by source' },
    5: { name: 'Pensions', short: 'Pensions', weight: '10–18%', what: 'Replacement ratios, DC, DB, salary scales, PUC and TUC' },
    6: { name: 'Universal life', short: 'UL', weight: '10–18%', what: 'Type A and B, account values, corridor, NLG, profit tests' },
    7: { name: 'Embedded options', short: 'Options', weight: '10–18%', what: 'GMMB, GMDB, GMIB, GMWB, Black–Scholes, hedging' },
  };

  const SOA_PAST = 'https://www.soa.org/education/exam-req/syllabus-study-materials/edu-multiple-choice-exam/';
  const SOA_FILES = 'https://www.soa.org/globalassets/assets/files/edu/';
  window.PAST_EXAMS = [
    { id: 's23', name: 'Spring 2023', sol: SOA_FILES + '2023/spring/solutions/spring-2023-solutions-altam.pdf', qs: [[10, 'Four-state disability model with transition matrices', [1]], [11, 'Joint-life multi-state model, common shock, policy values', [3, 2]], [10, 'Type A universal life profit test', [6, 4]], [10, 'CCRC: Thiele and Euler', [1, 2]], [9, 'DC pension replacement ratio', [5]], [10, 'GMMB and GMIB, hedging', [7]]] },
    { id: 'f23', name: 'Fall 2023', sol: SOA_FILES + '2023/fall/solutions/altam-fall-2023-solutions.pdf', qs: [[12, 'Joint-life endowment: policy values and gains', [3, 4]], [12, 'Critical illness riders, Woolhouse', [2]], [9, '3-year VA GMMB: profit test and hedge', [7, 4]], [9, 'MLE for a nursing-home model', [1]], [8, 'Type A and B universal life, corridor', [6]], [10, 'DB final salary: normal contributions', [5]]] },
    { id: 's24', name: 'Spring 2024', sol: SOA_FILES + '2024/spring/solutions/spring-2024-altam-solutions.pdf', qs: [[10, 'Deferred annuity profit test', [4]], [9, 'Couples multi-state model: policy values', [3, 2]], [11, 'Sickness-death model: policy values, Euler', [2]], [9, 'Long-term care MLE and confidence interval', [1]], [10, 'DB retirees: AL and gain', [5]], [11, 'Type B UL with a GMIB', [6, 7]]] },
    { id: 'o24', name: 'Fall 2024 (October)', sol: null, qs: [[11, 'Excel: CCRC with Euler', [1, 2]], [8, 'Critical illness: multiple decrements with lapses', [1]], [10, 'Career average DB: AL and NC; common shock', [5, 3]], [11, 'Two-year term profit test', [4]], [11, 'Type B UL: AV and joint-life COI', [6, 3]], [9, 'GMMB: Black–Scholes, hedging, reset', [7]]] },
    { id: 's25', name: 'Spring 2025', sol: SOA_FILES + '2025/spring/solutions/2025-spring-altam-solutions.pdf', qs: [[11, 'Type B UL profit test', [6, 4]], [10, 'Disability and CI model: Kolmogorov, Thiele', [1, 2]], [10, 'Last-survivor endowment: policy values', [3, 2]], [10, 'Special whole life with lapses, Euler', [2, 1]], [10, 'Final salary DB', [5]], [9, 'VA: GMMB, GMIB, GMWB', [7]]] },
    { id: 'f25', name: 'Fall 2025', sol: null, qs: [[10, 'Excel: GMMB and GMDB hedge', [7]], [7, 'Type A UL with no-lapse guarantee', [6]], [11, 'Joint life, common shock, Thiele', [3, 2]], [10, 'MLE for two lines of business', [1]], [12, 'Multi-state profit test', [4, 2]], [10, 'Final salary pension options', [5]]] },
    { id: 's26', name: 'Spring 2026', sol: null, qs: [[9, 'Excel: MLE', [1]], [10, 'Joint-life profit test, zeroization', [4, 3]], [11, 'Sickness-death: Woolhouse, Thiele, Euler', [2]], [10, 'Hybrid DB/DC plan', [5]], [10, 'Type A last-survivor UL with NLG', [6, 3]], [10, 'GMMB: Black–Scholes, hedge, real-world probability, GMIB', [7]]] },
  ];
  window.SOA_PAST = SOA_PAST;

  const T = (kind, ref, text, mins) => ({ kind, ref, text, mins });
  const PX = (exam, q, text) => T('past', exam + '-' + q, text);
  window.PLAN = {
    start: '2026-12-21', exam: '2027-04-20',
    weeks: [
      { title: 'Reset: how answers are graded, and a diagnostic', tasks: [
        T('technique', 'technique', 'Read "Write for the grader" end to end', 45), T('technique', 'grade-it', 'Do the six "grade this answer" exercises', 30),
        T('question', 'q-hsd-euler', 'Diagnostic: disability model question, timed (30 min), written as in the booklet', 40),
        T('question', 'q-profit-zero', 'Diagnostic: profit test question, timed (30 min)', 40),
        T('note', 'errors', 'Log every point you lost in the diagnostics in the error log, with its category', 20),
        T('lesson', 'mortality-curves', 'Lesson: mortality curves and heterogeneity', 25)] },
      { title: 'Markov models and Kolmogorov', tasks: [
        T('lesson', 'msm-kfe', 'Lesson: Markov models and the forward equations', 45), T('lesson', 'chapman', 'Lesson: Chapman–Kolmogorov and matrices', 25),
        T('drill', 'euler-step', 'Drill: 10 Euler steps', 20), T('drill', 'ck-2step', 'Drill: 10 two-year matrix probabilities', 15),
        T('question', 'q-hsd-euler', 'Redo the disability question; compare with your diagnostic', 30), PX('s23', 1, 'SOA Spring 2023 Q1 (disability matrices)'),
        T('cards', 'cards', 'Flashcards: due cards daily (10–15 min)', 60)] },
      { title: 'Multi-state premiums, policy values and Thiele', tasks: [
        T('lesson', 'msm-epv', 'Lesson: EPVs and Woolhouse in multi-state models', 40), T('lesson', 'msm-pv', 'Lesson: multi-state policy values', 35), T('lesson', 'thiele', "Lesson: Thiele's equation", 40),
        T('drill', 'woolhouse', 'Drill: Woolhouse', 15), T('drill', 'thiele-step', 'Drill: Thiele steps', 20), T('question', 'q-di-thiele', 'Bank question: disability income, Thiele', 30),
        PX('s24', 3, 'SOA Spring 2024 Q3 (sickness-death policy values)'), PX('f23', 2, 'SOA Fall 2023 Q2 (CI riders, Woolhouse)'), T('cards', 'cards', 'Flashcards daily', 60)] },
      { title: 'Multiple decrements and estimation', tasks: [
        T('lesson', 'mdt', 'Lesson: multiple decrement tables', 35), T('lesson', 'mle', 'Lesson: maximum likelihood', 40),
        T('drill', 'mdt-cf', 'Drill: dependent rates', 15), T('drill', 'mle-ci', 'Drill: MLE and intervals', 15), T('question', 'q-mdt-mle', 'Bank question: MDT and MLE', 30),
        PX('f23', 4, 'SOA Fall 2023 Q4 (MLE, nursing home)'), PX('s24', 4, 'SOA Spring 2024 Q4 (LTC MLE)'), T('cards', 'cards', 'Flashcards daily', 60)] },
      { title: 'Joint lives', tasks: [
        T('lesson', 'joint-basics', 'Lesson: joint and last-survivor functions', 35), T('lesson', 'joint-dependence', 'Lesson: dependence, common shock, broken heart', 35),
        T('drill', 'joint-ls', 'Drill: joint probabilities', 15), T('drill', 'rev-annuity', 'Drill: reversionary annuities', 15), T('question', 'q-joint-shock', 'Bank question: common shock', 30),
        PX('s23', 2, 'SOA Spring 2023 Q2 (joint life, common shock)'), PX('s24', 2, 'SOA Spring 2024 Q2 (couples model)'), T('cards', 'cards', 'Flashcards daily', 60)] },
      { title: 'Profit testing and analysis of surplus', tasks: [
        T('lesson', 'profit-test', 'Lesson: profit testing', 45), T('lesson', 'zeroization', 'Lesson: reserves and zeroization', 35), T('lesson', 'gains', 'Lesson: gains by source', 30),
        T('drill', 'profit-year', 'Drill: one year of a profit test', 20), T('drill', 'npv-pm', 'Drill: NPV', 10), T('drill', 'gain-interest', 'Drill: gains', 15),
        T('question', 'q-profit-zero', 'Bank question: profit test with zeroization', 30), T('question', 'q-gains', 'Bank question: gains by source', 25),
        PX('s24', 1, 'SOA Spring 2024 Q1 (deferred annuity profit test)'), PX('f23', 1, 'SOA Fall 2023 Q1 (joint endowment, gains)')] },
      { title: 'Pensions', tasks: [
        T('lesson', 'pension-basics', 'Lesson: pension plan design', 35), T('lesson', 'pension-funding', 'Lesson: PUC and TUC', 45), T('drill', 'pension-rr', 'Drill: replacement ratios', 15),
        T('question', 'q-db-fas', 'Bank question: final salary plan', 30), T('question', 'q-dc-care', 'Bank question: DC vs CARE', 30),
        PX('s23', 5, 'SOA Spring 2023 Q5 (DC replacement ratio)'), PX('f23', 6, 'SOA Fall 2023 Q6 (DB normal contributions)'), PX('s24', 5, 'SOA Spring 2024 Q5 (retirees AL, gain)')] },
      { title: 'Universal life (register for the exam this week)', tasks: [
        T('note', 'register', 'Registration for April 2027 opens this week: register and book your Prometric seat', 15),
        T('lesson', 'ul-mechanics', 'Lesson: account values, Type A and B', 40), T('lesson', 'ul-nlg', 'Lesson: UL profit tests and no-lapse guarantees', 40),
        T('drill', 'ul-a', 'Drill: Type A AV', 15), T('drill', 'ul-b', 'Drill: Type B AV', 10), T('question', 'q-ul-a', 'Bank question: Type A, corridor, NLG', 30), T('question', 'q-ul-b-profit', 'Bank question: Type B profit test', 30),
        PX('s23', 3, 'SOA Spring 2023 Q3 (Type A profit test)'), PX('f23', 5, 'SOA Fall 2023 Q5 (Type A/B, corridor)')] },
      { title: 'Embedded options (the lowest-scoring topic: give it extra time)', tasks: [
        T('lesson', 'va-guarantees', 'Lesson: VA guarantees', 35), T('lesson', 'va-pricing', 'Lesson: pricing with Black–Scholes', 45), T('lesson', 'va-hedging', 'Lesson: hedging and rebalancing', 35),
        T('drill', 'bs-put', 'Drill: Black–Scholes puts', 20), T('drill', 'gmdb-year', 'Drill: GMDB', 15), T('question', 'q-gmmb', 'Bank question: GMMB', 30), T('question', 'q-gmdb-gmib-hedge', 'Bank question: GMDB, GMIB, hedging error', 30),
        PX('s23', 6, 'SOA Spring 2023 Q6 (GMMB/GMIB hedging)'), PX('f23', 3, 'SOA Fall 2023 Q3 (VA profit test, hedge)'), PX('s24', 6, 'SOA Spring 2024 Q6 (Type B UL with GMIB)')] },
      { title: 'Mixed practice and the Excel question', tasks: [
        T('technique', 'technique', 'Re-read the Excel question protocol', 15), PX('s23', 4, 'SOA Spring 2023 Q4 (CCRC Thiele/Euler), done fully in Excel to the Q1 rules', 45),
        T('question', 'q-hsd-euler', 'Bank Q1 in Excel: inputs block, formulas only, labeled answers', 35), T('question', 'q-ul-b-profit', 'Bank Type B question in Excel, then write it up as a booklet answer', 40),
        T('note', 'errors', 'Error log review: which category costs you most?', 20), T('cards', 'cards', 'Flashcards daily', 60)] },
      { title: 'Mixed practice: weakest topics first', tasks: [
        T('note', 'dashboard', 'Use the dashboard: redo every bank question below 70%', 120), T('drill', 'mixed', 'Mixed drills: 20 across all topics', 40),
        T('technique', 'lessons', 'Read the examiner points for your two weakest topics', 20),
        T('note', 'oct26', 'If the SOA has posted the October 2026 paper, work through it question by question: you know where it went wrong', 120)] },
      { title: 'Timed half-papers', tasks: [
        T('note', 'half1', 'Half-paper 1 (80 min): bank questions on Thiele, pensions and GMMB under exam timing', 80),
        T('note', 'half2', 'Half-paper 2 (80 min): bank questions on MDT/MLE, common shock and Type A UL', 80),
        T('note', 'errors', 'Grade both against the rubrics; log every lost point', 40), T('cards', 'cards', 'Flashcards daily', 60)] },
      { title: 'Full paper: October 2024 (registration closes 22 March)', tasks: [
        T('note', 'deadline', 'Registration deadline is Monday 22 March: confirm you are registered', 5),
        T('past', 'o24-all', 'Full timed paper: Fall 2024 (October). 3 hours, Excel for Q1, booklet for Q2–6', 180),
        T('note', 'errors', 'Grade it with the SOA solutions; log every lost point; note your timing per question', 90)] },
      { title: 'Full paper: Spring 2025', tasks: [
        T('past', 's25-all', 'Full timed paper: Spring 2025', 180), T('note', 'errors', 'Grade and log; redo the two worst questions untimed', 120), T('cards', 'cards', 'Flashcards daily', 60)] },
      { title: 'Full paper: Fall 2025', tasks: [
        T('past', 'f25-all', 'Full timed paper: Fall 2025', 180), T('note', 'errors', 'Grade and log; redo the two worst questions untimed', 120), T('cards', 'cards', 'Flashcards daily', 60)] },
      { title: 'Full paper: Spring 2026 (the most recent)', tasks: [
        T('past', 's26-all', 'Full timed paper: Spring 2026', 180), T('note', 'errors', 'Grade and log; redo the two worst questions untimed', 120), T('technique', 'technique', 'Re-read the calculation template and "show that" protocol', 15)] },
      { title: 'Light review and logistics (exam Tuesday 20 April)', tasks: [
        T('technique', 'technique', 'Re-read "Write for the grader" once more', 30), T('cards', 'cards', 'Flashcards: everything due', 60),
        T('note', 'redo', 'Redo two bank questions you once got wrong, untimed', 60),
        T('note', 'logistics', 'Check your Prometric confirmation, ID, approved calculator and route; plan a rest day on 19 April', 20)] },
    ],
  };
  // Topic weeks also get the walkthrough of each bank question. Added at the end of each week, so saved ticks keep their places.
  window.PLAN.weeks.slice(1, 9).forEach(w => {
    const refs = Array.from(new Set(w.tasks.filter(t => t.kind === 'question').map(t => t.ref)));
    refs.forEach(ref => { const q = (window.QUESTIONS || []).find(x => x.id === ref); w.tasks.push(T('watch', ref, `Watch "${q ? q.title : ref}" solved, then do Your turn`, 30)); });
  });
  // The videos for each week, again at the end of the list; app.js shows them first. Watching one ticks it off.
  const WEEK_VIDEOS = [['tour', 'points', 'howmuch', 'mortality'], ['states', 'kolmogorov', 'matrices'], ['woolhouse', 'values', 'thiele', 'thiele-answer'], ['decrements', 'mle'], ['joint', 'joint-answer'], ['profit', 'profit-answer', 'gains'], ['pension', 'pension-answer'], ['ul', 'ul-answer'], ['guarantee', 'guarantee-answer', 'hedge'], ['excel']];
  WEEK_VIDEOS.forEach((ids, i) => ids.forEach(id => { const v = (window.VIDEOS || []).find(x => x.id === id); if (v) window.PLAN.weeks[i].tasks.push(T('video', id, `Video: ${v.title}`, Math.ceil(v.secs / 60))); }));
})();

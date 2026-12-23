// European soccer definition: the Big 5 leagues with promotion and relegation, the Champions League, Europa League and
// Conference League with UEFA's qualifying rules, national cups, transfer windows with fees and loans, academies, and a minute-by-minute match simulator with subs, cards and injuries.
// Most rules live here as overrides of the shared engine, because soccer has no draft, cap or playoffs.
(function (F) {
  'use strict';
  var D = F.SOC_DATA, CC = D.countries, ORDER = ['ENG', 'ESP', 'ITA', 'GER', 'FRA'];
  var S = F.S = {
    id: 'soccer', short: 'European Soccer', name: 'European Soccer Simulator', title: 'Champions League', currency: '€',
    startSeason: 2026, startPhase: 'preseason', defaultNat: 'en', coachTitle: 'Manager', gmTitle: 'Sporting director', noThe: true,
    startNote: 'The league opens in August 2026 with squads as they stood when the summer transfer window closed. Five leagues, promotion and relegation, national cups, the Champions League, the Europa League and the Conference League all run together, and every European place is earned under the real qualifying rules. England has its full five-level pyramid.',
    cap: { type: 'none', cap: 60, min: 0.03, growth: 0.03, resFree: 0.6, guaranteed: false },
    newsOvr: 84, starOvr: 86, replOvr: 66, peakAge: 26, growth: 1.3, potPull: 0.15, devSd: 1.9, ceilSpan: 20,
    devCurve: [[16, 2.1], [18, 1.7], [20, 1.1], [22, 0.5], [24, 0.05], [26, -0.35], [28, -0.95], [30, -1.75], [32, -2.7], [34, -3.7], [37, -5]],
    rosterMax: 28, rosterMin: 22, minHealthy: 16, rotation: 16,
    rosterTarget: { GK: 2, CB: 4, FB: 4, MID: 7, WG: 4, ST: 3 }, starters: { GK: 1, CB: 2, FB: 2, MID: 3, WG: 2, ST: 1 },
    depthOvr: [68, 2.5, 55, 80], depthAge: [19, 31], valueScale: 0.1, rookieAge: 18, maxYears: 5,
    boxDays: 35, deadlineDay: 165, deadlineNews: 'The winter transfer window has closed.', faKeep: 380,
    faDays: ['Mid-June (window opens)', 'Late June', 'Early July', 'Late July', 'Early August', 'Deadline week'],
    startLabel: 'Start the Season', campLabel: 'Close the Window', faLabel: 'Open the Transfer Window',
    coachStyles: ['high press', 'possession', 'counter-attacking', 'defensive', 'youth developer', 'direct', 'man-manager'],
    gmStyles: ['data-led recruitment', 'star signings', 'buy young, sell high', 'local core', 'patient builder'],
    lineType: '3way', lineK: 0.2, hca: 0.34, lineSd: 1.7, hofWait: 3, powerDiff: 0.6,
    draft: { none: true, rounds: 0, classSize: 0 }, awards: []
  };
  F.PHASES = { preseason: 'Preseason', regular: 'Season', playoffs: 'Season Finale', awards: 'Season Wrap-Up', draft: 'Draft', resign: 'Contract Renewals', fa: 'Transfer Window' };
  S.staffAge = D.staffAge;
  S.staffSince = { 'Mikel Arteta': 2019, 'Unai Emery': 2022, 'Diego Simeone': 2011, 'Manuel Pellegrini': 2020, 'Luis Enrique': 2023, 'Vincent Kompany': 2024, 'Hansi Flick': 2024, 'Sebastian Hoeness': 2023, 'Cesc Fabregas': 2024, 'Fabian Hurzeler': 2024, 'Jose Bordalas': 2023, 'Marcelino': 2023, 'Regis Le Bris': 2024, 'Daniel Farke': 2023, 'Claudio Giraldez': 2024, 'Julian Schuster': 2024, 'Niko Kovac': 2025, 'David Moyes': 2025, 'Cristian Chivu': 2025, 'Gian Piero Gasperini': 2025, 'Keith Andrews': 2025, 'Luciano Spalletti': 2025, 'Kosta Runjaic': 2024 };
  S.staffRating = { 'Luis Enrique': 84, 'Mikel Arteta': 81, 'Hansi Flick': 81, 'Diego Simeone': 80, 'Jose Mourinho': 78, 'Unai Emery': 80, 'Vincent Kompany': 79, 'Xabi Alonso': 79, 'Massimiliano Allegri': 78, 'Gian Piero Gasperini': 78, 'Luciano Spalletti': 77, 'Oliver Glasner': 77, 'Roberto De Zerbi': 76, 'Andoni Iraola': 77, 'Enzo Maresca': 75, 'Cristian Chivu': 76, 'Cesc Fabregas': 77, 'Sebastian Hoeness': 76, 'Ruben Amorim': 74, 'Niko Kovac': 75, 'Manuel Pellegrini': 76, 'Maurizio Sarri': 75, 'Marcelino': 75, 'Michael Carrick': 74 };
  // Well-known managers without a club when the season starts: [name, age, rating]
  S.freeCoaches = [['Pep Guardiola', 55, 84], ['Antonio Conte', 57, 80], ['Arne Slot', 48, 77], ['Eddie Howe', 48, 76], ['Thomas Frank', 52, 74], ['Ernesto Valverde', 62, 75], ['Xavi Hernandez', 46, 75], ['Thiago Motta', 44, 74], ['Ange Postecoglou', 61, 73], ['Graham Potter', 51, 72], ['Erik ten Hag', 56, 73], ['Stefano Pioli', 60, 73], ['Igor Tudor', 48, 71]];
  // Bigger clubs weigh a manager's quality more heavily.
  S.coachPull = function (t) { return F.clamp(1 + (t.rep - 72) / 22, 0.8, 2); };
  S.staffNat = function () { return F.pick(['en', 'es', 'it', 'de', 'fr', 'pt', 'nl']); };
  S.seasonLabel = function (y) { return y + '-' + String((y + 1) % 100).padStart(2, '0'); };
  S.seasonNews = function () { return 'The ' + S.seasonLabel(F.L.season) + ' season kicks off across Europe.'; };
  S.preseasonNews = function () { return 'The summer window has closed. Preseason begins for ' + S.seasonLabel(F.L.season) + '.'; };
  // Clubs. conf = the league a club plays in now, so standings, tables and filters follow promotion and relegation.
  var EXT = 'Rest of Europe';
  // League name at a level: 1 is the top flight. England has five levels plus the regional leagues below them.
  S.confName = function (country, tier) { var c = CC[country]; return tier === 1 ? c.league : c.levels ? c.levels[tier] : c.second; };
  function teamRow(t, tier) {
    var c = CC[t[2]];
    return { abbr: t[0], city: '', name: t[1], conf: tier === 0 ? EXT : S.confName(t[2], tier), div: '', colors: [t[4], t[5]], market: Math.max(1, Math.min(4, (t[3] - 55) / 11)), coach: t[6], gm: t[7], country: t[2], rep: t[3], base: t[8], tier: tier, nat: tier === 0 ? t[9] : c.nat };
  }
  S.teams = D.top.map(function (t) { return teamRow(t, 1); }).concat(D.second.map(function (t) { return teamRow(t, 2); }), D.euro.map(function (t) { return teamRow(t, 0); }), D.lower.map(function (t) { return teamRow(t, t[9]); }), D.euro2.map(function (t) { return teamRow(t, 0); }));
  var BASE = {}; S.teams.forEach(function (t) { BASE[t.abbr] = t.rep; });
  S.LEAGUES = ORDER.map(function (c) { return CC[c].league; }); S.SECOND = ORDER.map(function (c) { return CC[c].second; }); S.EXT = EXT;
  S.LOWER = CC.ENG.levels.slice(3, 6); S.PLAYING = S.LEAGUES.concat(S.SECOND, S.LOWER); // every league with a table
  function clubs(tier, country) { return F.L.teams.filter(function (t) { return t.tier === tier && (!country || t.country === country); }); }

  // Routine news from the lower leagues stays off the wire unless you follow the club.
  var coreNews = F.news, QUIET = { injury: 3, coach: 3, front: 2, retire: 3, player: 3, extend: 3, perf: 2 };
  F.news = function (text, type, tid, extra) { var t = tid != null && F.L.teams[tid]; if (t && QUIET[type] && (t.tier >= QUIET[type] || (t.tier === 0 && t.rep < 75)) && tid !== F.L.fav) return null; return coreNews(text, type, tid, extra); };

  // ---------- Ratings ----------
  var W = {
    GK: { gk: 0.9, pas: 0.05, phy: 0.05 }, CB: { def: 0.58, phy: 0.2, pac: 0.1, pas: 0.12 }, FB: { def: 0.36, pac: 0.2, pas: 0.18, dri: 0.14, phy: 0.12 }, DM: { def: 0.38, pas: 0.3, phy: 0.18, dri: 0.14 },
    CM: { pas: 0.38, dri: 0.22, def: 0.18, phy: 0.12, sho: 0.1 }, AM: { pas: 0.34, dri: 0.32, sho: 0.22, pac: 0.12 }, WG: { dri: 0.34, pac: 0.24, sho: 0.22, pas: 0.2 }, ST: { sho: 0.52, pac: 0.16, phy: 0.14, dri: 0.18 }
  };
  var PROF = {
    GK: { pac: -30, sho: -55, pas: -14, dri: -35, def: -45, phy: -4, gk: 0 }, CB: { pac: -8, sho: -28, pas: -8, dri: -14, def: 4, phy: 3, gk: -65 }, FB: { pac: 4, sho: -16, pas: -1, dri: 0, def: 0, phy: -3, gk: -65 },
    DM: { pac: -8, sho: -13, pas: 1, dri: -2, def: 2, phy: 2, gk: -65 }, CM: { pac: -5, sho: -6, pas: 3, dri: 1, def: -5, phy: -2, gk: -65 }, AM: { pac: -1, sho: -1, pas: 3, dri: 3, def: -22, phy: -10, gk: -65 },
    WG: { pac: 6, sho: -3, pas: -3, dri: 4, def: -26, phy: -11, gk: -65 }, ST: { pac: 0, sho: 4, pas: -10, dri: -3, def: -34, phy: 1, gk: -65 }
  };
  var RG = { GK: 'GK', CB: 'CB', LB: 'FB', RB: 'FB', DM: 'DM', CM: 'CM', AM: 'AM', LW: 'WG', RW: 'WG', ST: 'ST' };
  var GRP = { GK: 'GK', CB: 'CB', LB: 'FB', RB: 'FB', DM: 'MID', CM: 'MID', AM: 'MID', LW: 'WG', RW: 'WG', ST: 'ST' };
  S.attrNames = { pac: 'Pace', sho: 'Finishing', pas: 'Passing', dri: 'Dribbling', def: 'Defending', phy: 'Physical', gk: 'Goalkeeping' };
  S.attrKeys = function (p) { return p.pos === 'GK' ? ['gk', 'pas', 'phy'] : ['pac', 'sho', 'pas', 'dri', 'def', 'phy']; };
  S.ovr = function (pos, r) { var w = W[RG[pos]], s = 0; for (var k in w) s += w[k] * r[k]; return s; };
  S.genRatings = function (pos, ovr) { var pr = PROF[RG[pos]], r = {}; for (var k in pr) r[k] = ovr + pr[k] + F.gauss(0, 4); return r; };
  S.posGroup = function (pos) { return GRP[pos] || pos; };
  S.posGroupAward = function (pos) { return pos === 'GK' ? 'GK' : pos === 'CB' ? 'CB' : GRP[pos] === 'FB' ? 'FB' : GRP[pos] === 'MID' ? 'MID' : 'FWD'; };
  S.groupPos = function (g) { return g === 'FB' ? F.pick(['LB', 'RB']) : g === 'MID' ? F.pick(['DM', 'CM', 'CM', 'AM']) : g === 'WG' ? F.pick(['LW', 'RW']) : g; };
  // Goalkeepers peak and fade about four years later.
  var baseDevelop = F.develop;
  F.develop = function (p) { if (p.pos !== 'GK') return baseDevelop(p); var sh = F.clamp(F.age(p) - 23, 0, 4); p.born += sh; var d = baseDevelop(p); p.born -= sh; return d; };

  // ---------- Line-ups ----------
  var FORMS = {
    '4-2-3-1': ['GK', 'RB', 'CB', 'CB', 'LB', 'DM', 'CM', 'AM', 'RW', 'LW', 'ST'], '4-3-3': ['GK', 'RB', 'CB', 'CB', 'LB', 'DM', 'CM', 'CM', 'RW', 'LW', 'ST'],
    '3-4-2-1': ['GK', 'CB', 'CB', 'CB', 'RB', 'LB', 'DM', 'CM', 'AM', 'AM', 'ST'], '3-5-2': ['GK', 'CB', 'CB', 'CB', 'RB', 'LB', 'DM', 'CM', 'CM', 'ST', 'ST'], '4-4-2': ['GK', 'RB', 'CB', 'CB', 'LB', 'DM', 'CM', 'RW', 'LW', 'ST', 'ST']
  };
  var PICK = ['GK', 'ST', 'LB', 'RB', 'CB', 'DM', 'LW', 'RW', 'AM', 'CM'];
  var FIT = { RB: { LB: 4, CB: 7, RW: 9, DM: 9 }, LB: { RB: 4, CB: 7, LW: 9, DM: 9 }, CB: { RB: 7, LB: 7, DM: 6 }, DM: { CM: 1.5, CB: 7, AM: 7, RB: 9, LB: 9 }, CM: { DM: 1.5, AM: 2.5, RB: 10, LB: 10, RW: 8, LW: 8 }, AM: { CM: 2.5, LW: 2.5, RW: 2.5, ST: 5, DM: 8 }, RW: { LW: 1.5, AM: 2.5, ST: 5, RB: 9, CM: 8 }, LW: { RW: 1.5, AM: 2.5, ST: 5, LB: 9, CM: 8 }, ST: { AM: 6, LW: 5, RW: 5 } };
  function pen(slot, pos) { if (slot === pos) return 0; if (slot === 'GK' || pos === 'GK') return 50; var f = FIT[slot] && FIT[slot][pos]; return f == null ? 18 : f; }
  var AW = { GK: 0, CB: 0.02, RB: 0.06, LB: 0.06, DM: 0.07, CM: 0.13, AM: 0.2, RW: 0.2, LW: 0.2, ST: 0.26 }, DW = { GK: 0.24, CB: 0.2, RB: 0.11, LB: 0.11, DM: 0.15, CM: 0.07, AM: 0.03, RW: 0.03, LW: 0.03, ST: 0.01 };
  function pickXI(ps, form, adj) {
    var slots = FORMS[form] || FORMS['4-2-3-1'], used = {}, xi = [], left = slots.slice();
    PICK.forEach(function (sl) {
      for (var i = 0; i < left.length; i++) {
        if (left[i] !== sl) continue;
        left.splice(i--, 1);
        var best = null, bv = -1e9;
        for (var j = 0; j < ps.length; j++) { var p = ps[j]; if (used[p.id]) continue; var v = p.ovr - pen(sl, p.pos) + (adj ? adj(p) : 0); if (v > bv) { bv = v; best = p; } }
        if (best) { used[best.id] = 1; xi.push({ p: best, slot: sl, v: best.ovr - pen(sl, best.pos) }); }
      }
    });
    return xi;
  }
  function rate(xi) { var a = 0, aw = 0, d = 0, dw = 0; xi.forEach(function (x) { a += x.v * AW[x.slot]; aw += AW[x.slot]; d += x.v * DW[x.slot]; dw += DW[x.slot]; }); return { a: aw ? a / aw : 55, d: dw ? d / dw : 55 }; }
  function bestForm(ps) { var b = '4-2-3-1', bv = -1; for (var f in FORMS) { var xi = pickXI(ps, f), r = rate(xi), v = r.a + r.d + (xi.length < 11 ? -50 : 0); if (v > bv + (f === '4-2-3-1' ? 0 : 0.35)) { bv = v; b = f; } } return b; }
  S.strength = function (ps, tid) { var t = F.L.teams[tid], xi = pickXI(ps.filter(function (p) { return !p.res; }), t && t.form), r = rate(xi); return (r.a + r.d) / 2 - (11 - xi.length) * 2; };
  // Expected quality of a club with this reputation; drives recruitment.
  var LEVEL = [[30, 51], [36, 53.5], [42, 56.5], [48, 59.5], [52, 62], [56, 65], [61, 68.5], [65, 71], [69, 73.2], [73, 75.2], [78, 78], [83, 80.6], [88, 83.4], [92, 85.4], [97, 88]];
  // Outside the big five a club's standing is won at home, so the same reputation means a weaker squad further down.
  var ABROAD = [[52, 5], [62, 4.5], [70, 3.5], [76, 2], [82, 0.5], [86, 0]];
  S.level = function (t) { return F.interp(LEVEL, t.rep) - (t.tier === 0 ? F.interp(ABROAD, t.rep) : 0); };
  // Rank every club at once (the shared engine calls this once per team).
  F.setStrategy = function (t) {
    if (t.id !== 0) return;
    var L = F.L, by = {};
    L.teams.forEach(function (x) { x.form = bestForm(F.active(x.id)); (by[x.conf] || (by[x.conf] = [])).push({ t: x, o: F.teamOvr(x.id) }); });
    Object.keys(by).forEach(function (c) {
      var a = by[c].sort(function (x, y) { return y.o - x.o; }), n = a.length;
      a.forEach(function (x, i) { x.t.expRank = Math.round((i + 0.5) / n * L.teams.length); x.t.exp = i + 1; x.t.strategy = i < n * 0.25 ? 'contend' : i >= n * 0.7 ? 'rebuild' : 'middle'; });
    });
  };
  F.needs = function (tid) { var c = {}, out = {}; F.active(tid).forEach(function (p) { var g = GRP[p.pos]; c[g] = (c[g] || 0) + 1; }); for (var g in S.rosterTarget) out[g] = Math.max(0, S.rosterTarget[g] - (c[g] || 0)); return out; };

  // ---------- Wages and transfer values (EUR millions) ----------
  var WAGE = [[44, 0.02], [50, 0.045], [54, 0.08], [56, 0.12], [62, 0.3], [66, 0.6], [70, 1.1], [74, 2.1], [78, 4], [80, 5.6], [82, 7.6], [84, 10], [86, 13], [88, 17], [90, 22], [93, 30], [96, 38], [99, 45]];
  var FEE = [[44, 0.005], [50, 0.02], [54, 0.06], [58, 0.15], [62, 0.5], [66, 1.4], [70, 4], [74, 10], [78, 22], [80, 32], [82, 44], [84, 60], [86, 80], [88, 104], [90, 128], [93, 165], [96, 205]];
  S.marketValue = function (p, age) { return F.interp(WAGE, p.ovr) * (age <= 20 ? 0.55 : age <= 22 ? 0.8 : age >= 35 ? 0.6 : age >= 33 ? 0.8 : 1); };
  S.maxSalary = function () { return 60; };
  function clubWage(p, t) { return Math.max(F.S.cap.min * F.capScale(), F.marketValue(p) * F.clamp(0.62 + (t.rep - 60) / 35 * 0.7, 0.55, 1.35) * (t.tier === 0 ? 0.7 : CC[t.country].wage) * (t.tier === 2 ? 0.75 : 1)); }
  S.fee = function (p) {
    var age = F.age(p), x = age <= 23 ? p.ovr + Math.max(0, p.pot - p.ovr) * (age <= 19 ? 0.5 : age <= 21 ? 0.42 : 0.28) : p.ovr;
    if (p.pos === 'GK') age -= 3;
    var af = age <= 25 ? 1.05 : age <= 27 ? 1 : age === 28 ? 0.88 : age === 29 ? 0.74 : age === 30 ? 0.58 : age === 31 ? 0.44 : age === 32 ? 0.32 : age === 33 ? 0.22 : 0.12;
    var yrs = p.contract ? p.contract.exp - F.L.season + 1 : 0, cf = yrs <= 0 ? 0.5 : yrs === 1 ? 0.62 : yrs === 2 ? 0.86 : yrs === 3 ? 1 : 1.08;
    return F.interp(FEE, x) * af * cf * (p.pos === 'GK' ? 0.7 : 1) * F.capScale();
  };
  // Yearly wage budget and transfer kitty by reputation.
  var BUD = [[32, 0.35], [38, 0.7], [44, 1.3], [50, 2.6], [56, 7], [61, 13], [65, 22], [69, 36], [73, 55], [78, 88], [83, 130], [88, 190], [92, 250], [97, 330]], KITTY = [[32, 0.01], [40, 0.04], [48, 0.15], [52, 0.35], [56, 0.8], [61, 2.2], [65, 6], [69, 12], [73, 20], [78, 34], [83, 55], [88, 88], [92, 120], [97, 155]];
  function setBudgets(t, first) {
    var c = CC[t.country], b = F.interp(BUD, t.rep) * (c ? c.wage : 0.55) * (t.tier === 2 ? 0.7 : 1);
    if (first) t.wf = F.clamp(F.payroll(t.id) * 1.05 / b, 0.75, 1.5);
    else t.wf += (1 - t.wf) * 0.25;
    t.budget = Math.round(b * t.wf * 10) / 10;
  }
  function income(t) { var c = CC[t.country]; return F.interp(KITTY, t.rep) * (c ? c.money : 0.55) * (t.tier === 2 ? 0.45 : 1) * F.capScale(); }

  // ---------- League creation ----------
  var LINE = /^(.+) (GK|CB|LB|RB|DM|CM|AM|LW|RW|ST) (\d\d) (\d\d)(?: (\d\d))?(?: @(\w+))?$/;
  function yearsFor(p, max) { var a = F.age(p); return a >= 33 ? F.randInt(1, 2) : a >= 30 ? F.randInt(1, 3) : p.ovr >= 85 ? F.randInt(3, 5) : F.randInt(1, max || 5); }
  function newDeal(p, t, yrs, bump) { var L = F.L; p.contract = { amt: Math.round(clubWage(p, t) * (bump || 1) * 100) / 100, exp: L.season + yrs - 1, sy: L.season, yrs: yrs }; }
  S.loadRosters = function (L) {
    var ab = {}; L.teams.forEach(function (t, i) { var d = S.teams[i]; ab[t.abbr] = i; t.country = d.country; t.rep = d.rep; t.tier = d.tier; t.base = d.base; t.nat = d.nat; t.cl = t.el = t.co = t.nc = 0; t.market = d.market; });
    L.teams.forEach(function (t) {
      (D.squads[t.abbr] || '').split(';').forEach(function (ln) {
        var m = LINE.exec(ln); if (!m) return;
        var age = +m[3], p = F.makePlayer({ name: m[1], pos: m[2], age: age, ovr: +m[4], pot: m[5] ? +m[5] : (age <= 23 ? Math.min(92, +m[4] + F.randInt(1, 26 - age)) : +m[4]), tid: t.id, real: true, how: m[6] ? 'loan' : 'squad' });
        newDeal(p, t, yearsFor(p), 0.95 + F.rand() * 0.15);
        if (m[6]) { p.loan = ab[m[6]]; p.contract.exp = L.season + F.randInt(1, 3); }
      });
    });
  };
  F.fillRoster = function (tid) {
    var t = F.L.teams[tid], L = F.L, cnt = {}, made = 0;
    F.active(tid).forEach(function (p) { var g = GRP[p.pos]; cnt[g] = (cnt[g] || 0) + 1; });
    var own = F.active(tid).length;
    Object.keys(S.rosterTarget).forEach(function (g) {
      while ((cnt[g] || 0) < S.rosterTarget[g] && F.active(tid).length < S.rosterMax) {
        var nat = F.chance(t.tier >= 3 ? 0.88 : t.tier === 2 ? 0.7 : 0.45) ? t.nat : F.pick(['en', 'es', 'it', 'de', 'fr', 'pt', 'nl', 'af', 'slav', 'nordic', 'latin']);
        var age = F.randInt(19, 32), base = L.season === S.startSeason || !F.L.pyramid ? t.base : S.level(t) - 4;
        var ov = Math.round(F.clamp(F.gauss(base + (own < 12 ? 1.5 : -1.5), 2.6), 44, 80));
        var p = F.makePlayer({ name: F.randName(nat), nat: nat, pos: S.groupPos(g), age: age, ovr: ov, tid: tid, how: 'squad' });
        newDeal(p, t, F.randInt(1, 3), 0.9);
        cnt[g] = (cnt[g] || 0) + 1; made++;
      }
    });
    return made;
  };
  F.makePicks = function () {};
  S.genFreeAgents = function () {
    D.free.split(';').forEach(function (ln) { var m = LINE.exec(ln); var p = F.makePlayer({ name: m[1], pos: m[2], age: +m[3], ovr: +m[4], tid: -1, real: true }); p.ask = F.marketValue(p); });
    for (var i = 0; i < 70; i++) { var nat = S.staffNat(), p2 = F.makePlayer({ name: F.randName(nat), nat: nat, pos: F.pick(['GK', 'CB', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST', 'ST']), age: F.randInt(23, 34), ovr: Math.round(F.clamp(F.gauss(67, 3), 58, 74)), tid: -1 }); p2.ask = F.marketValue(p2); }
  };
  function academy(t, n) {
    var L = F.L, q = F.interp([[32, 43], [46, 49], [56, 55], [70, 58.5], [85, 62], [97, 65]], t.rep);
    for (var i = 0; i < n; i++) {
      var nat = F.chance(0.68) ? t.nat : F.pick(['en', 'es', 'it', 'de', 'fr', 'pt', 'nl', 'af', 'latin', 'slav', 'nordic']), gem = F.chance(t.tier >= 3 ? 0.006 : 0.026);
      var ov = Math.round(F.clamp(F.gauss(q + (gem ? 5 : 0), 3), 40, 74)), pot = Math.round(F.clamp(gem ? F.gauss(89, 2.6) : ov + F.gauss(11.4, 4.4), ov + 3, 93));
      var p = F.makePlayer({ name: F.randName(nat), nat: nat, pos: F.pick(['GK', 'CB', 'CB', 'LB', 'RB', 'DM', 'CM', 'CM', 'AM', 'LW', 'RW', 'ST', 'ST']), age: F.randInt(16, 18), ovr: ov, pot: pot, tid: t.id, how: 'academy' });
      p.res = true; p.home = t.id; p.contract = { amt: Math.round(0.1 * F.capScale() * 100) / 100, exp: L.season + 3, sy: L.season, yrs: 4 };
    }
  }
  S.afterCreate = function (L) {
    L.teams.forEach(function (t) { academy(t, t.tier === 0 || t.tier > 2 ? 1 : 3); setBudgets(t, true); t.cash = Math.round(income(t) * 0.35 * 10) / 10; });
    var ab = {}; L.teams.forEach(function (t) { ab[t.abbr] = t.id; });
    L.pyramid = L.euro2 = true;
    // The real 2026-27 fields; from the second season on, every place is earned in the game.
    L.uclHolder = ab[D.lastChampion]; L.euHold = { EL: ab[D.euroHolders.EL], CO: ab[D.euroHolders.CO] };
    L.nextEuro = { season: L.season };
    ECS.forEach(function (id) { var N = L.nextEuro[id] = { teams: [], how: {} }; D.euro2026[id].split(';').forEach(function (x) { var p = x.split('='); N.teams.push(ab[p[0]]); N.how[ab[p[0]]] = p[1]; }); });
    startCoef();
    L.euEntered = Object.assign({}, D.entered); L.euQ = {};
    // Rough points the 2026-27 entrants earned in qualifying, which counted before the league phases began.
    ECS.forEach(function (id) { L.nextEuro[id].teams.forEach(function (t) { var c = L.teams[t].country; if (/qualifying|play-off/.test(L.nextEuro[id].how[t])) L.euQ[c] = (L.euQ[c] || 0) + 2; }); });
    Object.keys(D.entered).forEach(function (c) { var inn = 0; ECS.forEach(function (id) { L.nextEuro[id].teams.forEach(function (t) { if (L.teams[t].country === c) inn++; }); }); L.euQ[c] = (L.euQ[c] || 0) + Math.max(0, D.entered[c] - inn); });
    F.setStrategy(L.teams[0]);
    F.makeSchedule();
  };

  // ---------- Calendar: week w starts on a Friday; 0-40 are league weekends, midweeks belong to Europe and the cups ----------
  S.seasonStart = function (y) { var d = new Date(Date.UTC(y, 7, 17)); while (d.getUTCDay() !== 5) d.setUTCDate(d.getUTCDate() + 1); return [y, d.getUTCMonth() + 1, d.getUTCDate()]; };
  var INTL = [5, 6, 12, 31], CLW = [2, 7, 8, 10, 13, 15, 21, 22], KOW = [[25, 26], [28, 29], [32, 33], [35, 36]], FINAL_DAY = 288;
  // Leagues leave room for their own cup rounds (see CUP below). skip = weekends off, mid = midweek league rounds.
  var CAL = { ESP: { skip: [18, 35], mid: [4, 9, 17] }, ITA: { skip: [18], mid: [9, 19] }, GER: { skip: [0, 18, 19, 40], mid: [23] }, FRA: { skip: [18, 20, 39], mid: [] }, second: { skip: [19], mid: [] }, GER2: { skip: [19, 40], mid: [23] } };
  // The three European competitions. The Champions League plays on Tuesdays and Wednesdays, the other two on Thursdays.
  // stat = suffix of the player stat bucket, base and sid = where knockout match and tie ids start, bonus = ranking points per round reached.
  var EU = {
    CL: { id: 'CL', name: 'Champions League', short: 'UCL', type: 'cl', stat: 'p', weeks: CLW, final: FINAL_DAY, base: 8000, sid: 0, bonus: 1.5 },
    EL: { id: 'EL', name: 'Europa League', short: 'UEL', type: 'el', stat: 'ep', weeks: [3, 7, 8, 10, 13, 15, 21, 22], thu: true, final: 39 * 7 + 5, base: 9000, sid: 100, bonus: 1 },
    CO: { id: 'CO', name: 'Conference League', short: 'UECL', type: 'co', stat: 'op', weeks: [7, 8, 10, 13, 15, 16], thu: true, final: 40 * 7 + 5, base: 9200, sid: 200, bonus: 0.5 }
  };
  var ECS = ['CL', 'EL', 'CO'], EUT = { cl: 'CL', el: 'EL', co: 'CO' }, KOFLAT = [].concat.apply([], KOW);
  S.EU = EU; S.ECS = ECS;
  S.comp = function (id) { var L = F.L; return id === 'CL' ? L.ucl : L.eu ? L.eu[id] : null; };
  S.euOf = function (g) { return EUT[g.type] || null; };
  // The European competition a club is in this season, or null.
  S.euIn = function (tid) { for (var i = 0; i < 3; i++) { var U = S.comp(ECS[i]); if (U && U.teams.indexOf(tid) >= 0) return ECS[i]; } return null; };
  // England with the cups: cup weekends are kept free where most clubs are involved; other clashes are rearranged.
  var ENGCAL = [null,
    { to: 40, skip: [5, 6, 12, 20, 25, 31, 39], mid: [14, 18, 24, 27] },
    { to: 37, skip: [5, 6, 12, 20, 25, 31], mid: [2, 3, 7, 8, 10, 11, 13, 14, 15, 17, 18, 19, 21, 22, 24, 26, 27, 28, 29, 30, 33, 34, 35] },
    { to: 37, skip: [11, 15], mid: [2, 3, 7, 8, 10, 13, 14, 17, 18, 19, 21, 22, 24, 26, 27, 28, 30, 33, 34, 35] }];
  ENGCAL[4] = ENGCAL[5] = ENGCAL[3];
  function engDays(tier, n) {
    var c = ENGCAL[tier], out = [], w, need, i;
    for (w = 0; w <= c.to; w++) if (c.skip.indexOf(w) < 0) out.push({ w: w, mid: false });
    need = n - out.length;
    for (i = 0; i < need; i++) out.push({ w: c.mid[Math.floor((i + 0.5) * c.mid.length / need)], mid: true });
    out.sort(function (a, b) { return a.w - b.w || (a.mid ? 1 : -1); });
    while (out.length > n) out.splice(Math.floor(out.length / 2), 1);
    return out;
  }
  function roundDays(cal, n) {
    var out = [];
    for (var w = 0; w <= 40; w++) { if (INTL.indexOf(w) >= 0 || cal.skip.indexOf(w) >= 0) continue; out.push({ w: w, mid: false }); }
    cal.mid.forEach(function (w) { out.push({ w: w, mid: true }); });
    out.sort(function (a, b) { return a.w - b.w || (a.mid ? 1 : -1); });
    while (out.length > n) out.splice(Math.floor(out.length / 2), 1);
    return out;
  }
  // Double round-robin by the circle method, second half mirrored.
  function roundRobin(ids) {
    var a = F.shuffle(ids.slice()), n = a.length, rounds = [];
    for (var r = 0; r < n - 1; r++) {
      var gs = [];
      for (var i = 0; i < n / 2; i++) { var x = a[i], y = a[n - 1 - i]; gs.push(i === 0 ? (r % 2 ? [y, x] : [x, y]) : (i % 2 ? [y, x] : [x, y])); }
      rounds.push(gs); a.splice(1, 0, a.pop());
    }
    return rounds.concat(rounds.map(function (g) { return g.map(function (m) { return [m[1], m[0]]; }); }));
  }
  F.makeSchedule = function () {
    var L = F.L, games = [], N = L.nextEuro && L.nextEuro.season === L.season ? L.nextEuro : null, inEu = {};
    if (N && N.entries && !N.CL) playQualifying(N);
    var fields = N ? { CL: N.CL, EL: N.EL, CO: N.CO } : { CL: { teams: L.nextUcl.slice(), how: {} } };
    ECS.forEach(function (id) { if (fields[id]) fields[id].teams.forEach(function (t) { inEu[t] = id; }); });
    function plays(t, w) { var id = inEu[t]; return id ? EU[id].weeks.indexOf(w) >= 0 || KOFLAT.indexOf(w) >= 0 : false; }
    // Days a weekend game may be played on so nobody is asked to play twice within two days of a European match.
    function days(g, w, noMon) {
      var ok = [true, true, true, !noMon];
      g.forEach(function (t) { if (!inEu[t]) return; if (plays(t, w - 1)) { ok[0] = false; if (EU[inEu[t]].thu) ok[1] = false; } if (inEu[t] === 'CL' && plays(t, w)) ok[3] = false; });
      return ok;
    }
    function place(rounds, cal, lg, country) {
      var busy = {}; cal.forEach(function (d) { if (d.mid) busy[d.w] = 1; });
      if (L.pyramid) S.CUPS.forEach(function (id) { if (CUP[id].c === country) CUP[id].rounds.forEach(function (r) { if (r[2]) { busy[r[1]] = 1; if (r[4]) busy[r[4]] = 1; } }); });
      function add(g, day, ri) { games.push({ season: L.season, day: day, home: g[0], away: g[1], type: 'reg', lg: lg, rd: ri + 1, played: false }); }
      rounds.forEach(function (gs, ri) {
        var d = cal[ri], n = gs.length, w = d.w, ord = F.shuffle(gs.slice());
        if (ri >= rounds.length - (rounds.length > 30 ? 1 : 0)) { ord.forEach(function (g) { add(g, w * 7 + 2, ri); }); return; }
        function thu(g) { return g.some(function (t) { return inEu[t] && EU[inEu[t]].thu && plays(t, w - 1); }) ? 1 : 0; }
        if (d.mid) { ord.sort(function (a, b) { return thu(a) - thu(b); }).forEach(function (g, i) { add(g, w * 7 + (i < n / 2 ? 4 : 5), ri); }); return; }
        // clubs with a Tuesday or Wednesday match ahead play early in the weekend, clubs that played on Thursday play late
        function early(g) { return g.some(function (t) { return inEu[t] === 'CL' && plays(t, w); }) ? 1 : 0; }
        ord.sort(function (a, b) { return (thu(a) - early(a)) - (thu(b) - early(b)); });
        for (var i = 0; i < n; i++) {
          var k = i / n, o = k < 0.1 ? 0 : k < (n > 10 ? 0.86 : 0.62) ? 1 : k < 0.92 ? 2 : 3, j = ord.findIndex(function (g) { return days(g, w, busy[w])[o]; });
          if (j < 0) { j = 0; var ok = days(ord[0], w, busy[w]); o = o < 2 && ok[1] ? 1 : 2; }
          add(ord.splice(j, 1)[0], w * 7 + o, ri);
        }
      });
    }
    ORDER.forEach(function (c) {
      if (c === 'ENG' && L.pyramid) {
        for (var lv = 1; lv <= 5; lv++) { var e = roundRobin(clubs(lv, c).map(function (t) { return t.id; })); place(e, engDays(lv, e.length), S.confName(c, lv), lv < 5 ? c : ''); }
        return;
      }
      var ids = clubs(1, c).map(function (t) { return t.id; }), rr = roundRobin(ids);
      place(rr, roundDays(CAL[c] || CAL.ESP, rr.length), CC[c].league, c);
      var id2 = clubs(2, c).map(function (t) { return t.id; }), r2 = roundRobin(id2).concat(roundRobin(id2));
      place(r2, roundDays(CAL[c + '2'] || CAL.second, r2.length), CC[c].second, c);
    });
    // League phases: every opponent is different and home and away matches are even
    ECS.forEach(function (id) {
      if (!fields[id]) return;
      var W = EU[id].weeks;
      drawLeaguePhase(fields[id].teams, W.length).forEach(function (rd, ri) { rd.forEach(function (g, i) { games.push({ season: L.season, day: W[ri] * 7 + (EU[id].thu ? 6 : ri === W.length - 1 ? 5 : i % 2 ? 4 : 5), home: g[0], away: g[1], type: EU[id].type, rd: ri + 1, played: false }); }); });
    });
    games.sort(function (a, b) { return a.day - b.day; });
    games.forEach(function (g, i) { g.id = L.season * 10000 + i; });
    L.schedule = games; F._dayIdx = null;
    L.lastRegDay = 0; games.forEach(function (g) { if (g.type === 'reg') L.lastRegDay = Math.max(L.lastRegDay, g.day); });
    function fresh(id) { return { season: L.season, teams: fields[id].teams.slice(), how: fields[id].how, series: [], round: 0, champion: null, seq: 0 }; }
    L.ucl = fresh('CL'); L.eu = null;
    // The Europa League and Conference League finals are played before the season's last match, the Champions League final.
    if (fields.EL) { L.eu = { EL: fresh('EL'), CO: fresh('CO') }; L.lastRegDay = Math.max(L.lastRegDay, EU.CO.final); }
    L.day = 0; L.cups = null; if (L.pyramid) startCups();
    games.slice().forEach(function (g) { if (EUT[g.type]) { clearDay(g.home, g.day, g); clearDay(g.away, g.day, g); } });
    resort();
  };
  function drawLeaguePhase(field, n) {
    var L = F.L, best = null, bv = 1e9;
    for (var tr = 0; tr < 40; tr++) {
      var met = {}, rounds = [], ok = true;
      for (var r = 0; r < n && ok; r++) {
        var gs = null;
        for (var k = 0; k < 30 && !gs; k++) {
          var pool = F.shuffle(field.slice()), out = []; gs = out;
          while (pool.length) {
            var a = pool.pop(), idx = -1;
            for (var j = pool.length - 1; j >= 0; j--) if (!met[a + '-' + pool[j]] && L.teams[a].country !== L.teams[pool[j]].country) { idx = j; break; }
            if (idx < 0) { gs = null; break; }
            out.push([a, pool.splice(idx, 1)[0]]);
          }
        }
        if (!gs) { ok = false; break; }
        gs.forEach(function (g) { met[g[0] + '-' + g[1]] = met[g[1] + '-' + g[0]] = 1; });
        rounds.push(gs);
      }
      if (!ok) continue;
      var diff = {}; rounds.forEach(function (rd) { rd.forEach(function (g) { diff[g[0]] = (diff[g[0]] || 0) + L.teams[g[1]].rep; diff[g[1]] = (diff[g[1]] || 0) + L.teams[g[0]].rep; }); });
      var v = field.map(function (t) { return diff[t]; }), m = F.avg(v), sd = F.avg(v, function (x) { return (x - m) * (x - m); });
      if (sd < bv) { bv = sd; best = rounds; }
    }
    var all = []; best.forEach(function (rd, ri) { rd.forEach(function (g) { all.push(g); }); });
    var home = {}; F.orientOdd(all).forEach(function (e) { home[Math.min(e[0], e[1]) + '-' + Math.max(e[0], e[1])] = e; });
    return best.map(function (rd) { return rd.map(function (g) { return home[Math.min(g[0], g[1]) + '-' + Math.max(g[0], g[1])]; }); });
  }

  var gIdx = { L: null, n: 0, m: null };
  F.gameById = function (id) { var L = F.L; if (gIdx.L !== L || gIdx.n !== L.schedule.length || gIdx.s !== L.season) { gIdx = { L: L, n: L.schedule.length, s: L.season, m: {} }; L.schedule.forEach(function (g) { if (!gIdx.m[g.id]) gIdx.m[g.id] = g; }); } return gIdx.m[id] || null; };

  // ---------- National cups and English play-offs ----------
  // c = country, w = week of the season, mid = Tuesday/Wednesday, rot = how heavily big clubs rotate, then the second-leg week
  var CUP = {
    FA: { name: 'FA Cup', c: 'ENG', at: 'at Wembley', rounds: [['First round', 11, 0], ['Second round', 15, 0], ['Third round', 20, 0, 2.8], ['Fourth round', 25, 0, 2], ['Fifth round', 28, 0, 0.8], ['Quarter-finals', 32, 0], ['Semi-finals', 35, 0], ['Final', 39, 0]] },
    LC: { name: 'League Cup', c: 'ENG', at: 'at Wembley', pens: true, rounds: [['First round', 0, 1], ['Second round', 1, 1, 3.6], ['Third round', 4, 1, 3.6], ['Fourth round', 9, 1, 2.4], ['Quarter-finals', 16, 1, 0.8], ['Semi-finals', 20, 1, 0, 23], ['Final', 30, 0]] },
    // The other four cups start at the round of 32 with both divisions; the best clubs get byes to make the numbers work.
    CDR: { name: 'Copa del Rey', c: 'ESP', at: 'in Seville', rounds: [['Round of 32', 14, 1, 2.8], ['Round of 16', 20, 1, 1.4], ['Quarter-finals', 23, 1, 0.4], ['Semi-finals', 24, 1, 0, 27], ['Final', 35, 0]] },
    CIT: { name: 'Coppa Italia', c: 'ITA', at: 'in Rome', rounds: [['Round of 32', 4, 1, 2.8], ['Round of 16', 14, 1, 2], ['Quarter-finals', 24, 1, 0.6], ['Semi-finals', 27, 1, 0, 34], ['Final', 37, 1]] },
    DFB: { name: 'DFB-Pokal', c: 'GER', at: 'in Berlin', rounds: [['Round of 32', 9, 1, 1.8], ['Round of 16', 14, 1, 1], ['Quarter-finals', 24, 1, 0.3], ['Semi-finals', 34, 1, 0], ['Final', 40, 0]] },
    CDF: { name: 'Coupe de France', c: 'FRA', at: 'at the Stade de France', rounds: [['Round of 32', 20, 0, 2.2], ['Round of 16', 23, 1, 1.2], ['Quarter-finals', 27, 1, 0.3], ['Semi-finals', 34, 1, 0], ['Final', 39, 0]] },
    PO2: { name: 'Championship play-offs', lv: 2 }, PO3: { name: 'League One play-offs', lv: 3 }, PO4: { name: 'League Two play-offs', lv: 4 }, PO5: { name: 'National League play-offs', lv: 5 }
  };
  S.CUPDEF = CUP; S.CUPS = ['FA', 'LC', 'CDR', 'CIT', 'DFB', 'CDF'];
  S.cupsOf = function (c) { return S.CUPS.filter(function (id) { return CUP[id].c === c; }); };
  S.mainCup = function (c) { return S.cupsOf(c)[0]; }; // the one that carries a Europa League place
  S.POS = ['PO2', 'PO3', 'PO4', 'PO5'];
  S.cupRound = function (id, r) { var C = CUP[id]; return C.rounds ? C.rounds[r - 1][0] : ['Eliminators', 'Semi-finals', 'Final'][r - 1]; };
  S.tie = function (g) { var C = F.L.cups && F.L.cups[g.cup]; if (!C) return null; for (var i = 0; i < C.ties.length; i++) if (C.ties[i].id === g.tie) return C.ties[i]; return null; };
  // Move a club's league game when a cup or European tie lands on the same days.
  function clearDay(tid, day, keep) { F.L.schedule.forEach(function (x) { if (x !== keep && !x.played && x.type === 'reg' && (x.home === tid || x.away === tid) && Math.abs(x.day - day) <= 1) postpone(x, day); }); }
  function postpone(g, clash) {
    var L = F.L, a = g.home, b = g.away, lv = L.teams[a].tier, busy = {}, from = Math.max(L.day + 3, clash - 1), end = lv > 1 && L.teams[a].country === 'ENG' ? 36 * 7 + 5 : 39 * 7 + 5, d, w;
    L.schedule.forEach(function (x) { if (x !== g && (x.home === a || x.away === a || x.home === b || x.away === b)) busy[x.day] = 1; });
    function free(day, gap) { for (var k = -gap + 1; k < gap; k++) if (busy[day + k]) return false; return day >= from && day <= end; }
    var to = null, wk = Math.floor(clash / 7);
    for (d = wk * 7; d < wk * 7 + 4 && to == null; d++) if (free(d, 3)) to = d;
    for (var gap = 3; gap >= 2 && to == null; gap--) for (w = wk; w <= 39 && to == null; w++) { if (free(w * 7 + 4, gap)) to = w * 7 + 4; else if (free(w * 7 + 5, gap)) to = w * 7 + 5; }
    for (d = from; d <= end && to == null; d++) if (free(d, 2)) to = d;
    for (d = from; d <= end && to == null; d++) if (free(d, 1)) to = d;
    if (to != null) { g.day = to; g.pp = true; delete g.line; F._dayIdx = null; }
  }
  function cupTie(id, round, a, b, day, o) {
    o = o || {};
    var L = F.L, C = L.cups[id], t = { id: ++C.seq, round: round, a: a, b: b, sa: o.sa, sb: o.sb, games: [], winner: null, agg: null }, def = CUP[id];
    C.ties.push(t);
    function mk(dy, h, w, leg) {
      var g = { id: L.season * 10000 + 8200 + (++L.cups.seq), season: L.season, day: dy, home: h, away: w, type: 'cup', cup: id, tie: t.id, round: round, leg: leg || 0, played: false };
      if (o.neutral) g.neutral = true; if (o.rot) g.rot = o.rot; if (o.big) g.big = true; if (def.pens && !o.neutral) g.pensOnly = true;
      L.schedule.push(g); t.games.push(g.id); clearDay(h, dy, g); clearDay(w, dy, g);
    }
    if (o.day2 != null) { mk(day, a, b, 1); mk(o.day2, b, a, 2); } else mk(day, a, b, 0);
    return t;
  }
  function drawRound(id, round, field) {
    var L = F.L, R = CUP[id].rounds[round - 1], last = round === CUP[id].rounds.length, semi = round === CUP[id].rounds.length - 1, f = F.shuffle(field.slice()), n = f.length / 2;
    for (var i = 0; i < n; i++) {
      var a = f[2 * i], b = f[2 * i + 1];
      // Outside England the lower-division club is at home in the early rounds
      if (CUP[id].c !== 'ENG' && round < 3 && L.teams[b].tier > L.teams[a].tier) { var sw = a; a = b; b = sw; }
      var thu = R[2] && [a, b].some(function (t) { var e = S.euIn(t); return e && EU[e].thu && EU[e].weeks.indexOf(R[1]) >= 0; });
      var off = R[2] ? (last ? 5 : thu ? 4 : i % 2 ? 5 : 4) : last ? (id === 'LC' ? 2 : 1) : n < 4 ? 1 + i % 2 : i / n < 0.72 ? 1 : 2, day = R[1] * 7 + off;
      cupTie(id, round, a, b, day, { neutral: last || (id === 'FA' && semi), rot: R[3], big: round >= CUP[id].rounds.length - 2, day2: R[4] ? R[4] * 7 + off : null });
    }
    L.cups[id].round = round; resort();
    var fv = L.fav; if (fv != null) L.cups[id].ties.forEach(function (t) { if (t.round === round && (t.a === fv || t.b === fv)) F.news(CUP[id].name + ' ' + R[0].toLowerCase() + ' draw: ' + F.teamName(t.a) + ' v ' + F.teamName(t.b), 'cup', fv); });
  }
  function eng(lv) { return clubs(lv, 'ENG').map(function (t) { return t.id; }); }
  function startCups() {
    var L = F.L, pl = clubs(1, 'ENG').sort(function (a, b) { return b.rep - a.rep; }), eu = [];
    ECS.forEach(function (id) { var U = S.comp(id); if (U) pl.forEach(function (t) { if (U.teams.indexOf(t.id) >= 0) eu.push(t); }); });
    pl.forEach(function (t) { if (eu.length < 8 && eu.indexOf(t) < 0) eu.push(t); });
    L.cups = { seq: 0, euro: eu.slice(0, 8).map(function (t) { return t.id; }) };
    S.CUPS.forEach(function (id) { L.cups[id] = { id: id, round: 0, seq: 0, ties: [], winner: null, runnerUp: null }; });
    ORDER.forEach(function (c) {
      if (c === 'ENG') return;
      var id = S.mainCup(c), all = clubs(1, c).concat(clubs(2, c)).sort(function (a, b) { return (S.euIn(b.id) ? 100 : 0) + b.rep - (S.euIn(a.id) ? 100 : 0) - a.rep; }).map(function (t) { return t.id; });
      L.cups[id].byes = all.slice(0, Math.max(0, 32 - all.length)); drawRound(id, 1, all.slice(L.cups[id].byes.length));
    });
    drawRound('LC', 1, eng(2).concat(eng(3), eng(4)));
    var six = clubs(6, 'ENG').sort(function (a, b) { return b.rep + F.gauss(0, 3) - a.rep; }).slice(0, 8).map(function (t) { return t.id; });
    drawRound('FA', 1, eng(3).concat(eng(4), eng(5), six));
  }
  function lvName(t) { var x = F.L.teams[t]; return x.conf; }
  function settleTie(id, t) {
    var L = F.L, gs = t.games.map(F.gameById); if (gs.some(function (g) { return !g.played; })) return false;
    var A = [0, 0], lg = gs[gs.length - 1]; gs.forEach(function (g) { A[g.home === t.a ? 0 : 1] += g.hs; A[g.home === t.a ? 1 : 0] += g.as; });
    t.agg = A; t.et = !!lg.ot; t.so = lg.so ? lg.x.pens : null; t.winner = A[0] > A[1] ? t.a : A[1] > A[0] ? t.b : lg.sw;
    var lose = t.winner === t.a ? t.b : t.a, W = L.teams[t.winner], X = L.teams[lose], sc = Math.max(A[0], A[1]) + '-' + Math.min(A[0], A[1]) + (t.so ? ' (won on penalties)' : t.et ? ' after extra time' : ''), rn = S.cupRound(id, t.round), fin = rn === 'Final';
    if (!CUP[id].lv && W.tier - X.tier >= (X.tier === 1 ? 1 : 2) && !fin) F.news('CUP SHOCK: ' + F.teamName(t.winner) + ' (' + lvName(t.winner) + ') knock ' + F.teamName(lose) + ' (' + lvName(lose) + ') out of the ' + CUP[id].name + ', ' + sc, 'cup', t.winner, { gid: lg.id });
    else if (!fin && (CUP[id].lv === 2 || /Semi/.test(rn) || (CUP[id].c === 'ENG' && /Quarter/.test(rn)) || W.id === L.fav || X.id === L.fav)) F.news(F.teamName(t.winner) + ' beat ' + F.teamName(lose) + ' ' + sc + ' in the ' + CUP[id].name + (CUP[id].lv ? ' ' : ' ') + rn.toLowerCase(), 'cup', t.winner, { gid: lg.id });
    // gate money for a lower-league club that draws a Premier League side
    if (!CUP[id].lv) [[W, X], [X, W]].forEach(function (p) { if (p[0].tier >= 2 && p[1].tier === 1) p[0].cash = Math.round((p[0].cash + 0.6) * 10) / 10; });
    if (fin) {
      L.cups[id].winner = t.winner; L.cups[id].runnerUp = lose;
      if (CUP[id].lv) F.news(F.teamName(t.winner) + ' win the ' + CUP[id].name + ' final at Wembley, ' + sc + ' against ' + F.teamName(lose) + ', and are promoted to the ' + S.confName('ENG', CUP[id].lv - 1) + '.', 'promo', t.winner, { gid: lg.id });
      else { var ck = id === 'FA' ? 'fa' : id === 'LC' ? 'lc' : 'nc'; W[ck] = (W[ck] || 0) + 1; F.news(F.teamName(t.winner) + ' win the ' + CUP[id].name + ', beating ' + F.teamName(lose) + ' ' + sc + ' ' + CUP[id].at + '.', 'champ', t.winner, { gid: lg.id }); }
    }
    return true;
  }
  function cupStep(day) {
    var L = F.L, C0 = L.cups; if (!C0) return;
    S.CUPS.concat(S.POS).forEach(function (id) {
      var C = C0[id]; if (!C || C.winner != null || !C.round) return;
      var cur = C.ties.filter(function (t) { return t.round === C.round; }); cur.forEach(function (t) { if (t.winner == null) settleTie(id, t); });
      if (C.winner != null || cur.some(function (t) { return t.winner == null; })) return;
      var win = cur.map(function (t) { return t.winner; }), nx = C.round + 1;
      if (CUP[id].lv) return poNext(id, C, win, nx);
      if (id === 'FA' && nx === 3) win = win.concat(eng(1), eng(2));
      if (id === 'LC' && nx === 2) win = win.concat(eng(1).filter(function (t) { return C0.euro.indexOf(t) < 0; }));
      if (id === 'LC' && nx === 3) win = win.concat(C0.euro);
      if (C.byes && nx === 2) win = win.concat(C.byes);
      drawRound(id, nx, win);
    });
    // The EFL and National League finish in early May; then the play-offs decide the last promotion places
    if (day === 37 * 7 + 2) [2, 3, 4, 5].forEach(function (lv) {
      var id = 'PO' + lv, o = S.table(S.confName('ENG', lv)), C = C0[id] = { id: id, round: 1, seq: 0, ties: [], winner: null, runnerUp: null, seeds: lv === 2 ? o.slice(2, 8) : lv === 3 ? o.slice(2, 6) : lv === 4 ? o.slice(3, 7) : o.slice(1, 7) }, q = C.seeds;
      F.news(F.teamName(o[0]) + ' win the ' + S.confName('ENG', lv) + ' with ' + F.standings()[o[0]].pts + ' points.', 'promo', o[0]);
      C.first = lv === 2 ? 3 : lv === 3 ? 3 : lv === 4 ? 4 : 2;
      if (q.length === 6) { cupTie(id, 1, q[2], q[5], 37 * 7 + 5, { sa: 2, sb: 5 }); cupTie(id, 1, q[3], q[4], 37 * 7 + 5, { sa: 3, sb: 4 }); } else { C.round = 2; poSemis(id, C, q); }
      resort();
    });
  }
  function poSemis(id, C, q) {
    [[q[0], q[3]], [q[1], q[2]]].forEach(function (p, i) { if (id === 'PO5') cupTie(id, 2, p[0], p[1], 38 * 7 + 1 + i, {}); else cupTie(id, 2, p[1], p[0], 38 * 7 + 1 + i % 2, { day2: 38 * 7 + 5 }); });
  }
  function poNext(id, C, win, nx) {
    if (nx === 2) { var low = win.slice().sort(function (a, b) { return C.seeds.indexOf(b) - C.seeds.indexOf(a); }); poSemis(id, C, [C.seeds[0], C.seeds[1], low[1], low[0]]); }
    else { var f = win.slice().sort(function (a, b) { return C.seeds.indexOf(a) - C.seeds.indexOf(b); }); cupTie(id, 3, f[0], f[1], 40 * 7 + (id === 'PO2' ? 1 : id === 'PO3' ? 2 : id === 'PO4' ? 1 : 0), { neutral: true, big: true }); }
    C.round = nx; resort();
  }
  // How far a club got in a cup, for tables, histories and team cards.
  S.cupRun = function (id, tid) {
    var C = F.L.cups && F.L.cups[id]; if (!C) return null; var last = null; C.ties.forEach(function (t) { if (t.a === tid || t.b === tid) last = t; });
    if (C.winner === tid) return { won: true, text: 'Winners' }; if (!last && CUP[id].c && CUP[id].c !== 'ENG') return C.byes && C.byes.indexOf(tid) >= 0 ? { text: 'Bye to the round of 16' } : null; if (!last) return C.round && !C.ties.some(function (t) { return t.round > 2; }) ? { text: 'Enter later' } : null;
    var rn = S.cupRound(id, last.round); if (last.winner == null) { var o = last.a === tid ? last.b : last.a; return { alive: true, text: rn + ' v ' + F.teamName(o), opp: o }; }
    return last.winner === tid ? { alive: true, text: 'Through the ' + rn.toLowerCase() } : { out: true, text: (rn === 'Final' ? 'Runners-up' : 'Out in the ' + rn.toLowerCase()), by: last.a === tid ? last.b : last.a };
  };

  // ---------- European competitions: league phase tables and knockout rounds ----------
  S.playoffs = { confs: ['UCL'], seeds: 24, bestOf: [2, 2, 2, 2, 1], names: ['Knockout play-offs', 'Round of 16', 'Quarter-finals', 'Semi-finals', 'Champions League final'], bracket: [] };
  S.euTable = function (id) {
    var L = F.L, U = S.comp(id), ty = EU[id].type, st = {};
    U.teams.forEach(function (t) { st[t] = { tid: t, w: 0, t: 0, l: 0, pf: 0, pa: 0, gp: 0, pts: 0, last: [] }; });
    L.schedule.forEach(function (g) {
      if (g.type !== ty || !g.played || g.sid != null) return;
      [[g.home, g.hs, g.as], [g.away, g.as, g.hs]].forEach(function (x) { var r = st[x[0]]; r.gp++; r.pf += x[1]; r.pa += x[2]; if (x[1] > x[2]) { r.w++; r.pts += 3; r.last.push('W'); } else if (x[1] < x[2]) { r.l++; r.last.push('L'); } else { r.t++; r.pts++; r.last.push('D'); } });
    });
    return Object.keys(st).map(function (k) { return st[k]; }).sort(function (a, b) { return b.pts - a.pts || (b.pf - b.pa) - (a.pf - a.pa) || b.pf - a.pf || b.w - a.w || a.tid - b.tid; });
  };
  S.uclTable = function () { return S.euTable('CL'); };
  S.euTie = function (g) { var id = EUT[g.type], U = id && g.sid != null ? S.comp(id) : null; return U ? U.series.filter(function (s) { return s.id === g.sid; })[0] || null : null; };
  var PO = [[16, 17], [9, 24], [13, 20], [12, 21], [15, 18], [10, 23], [14, 19], [11, 22]], R16 = [1, 8, 4, 5, 2, 7, 3, 6];
  function addTie(id, round, slot, hi, lo, days) {
    var L = F.L, U = S.comp(id), C = EU[id], s = { id: C.sid + ++U.seq, conf: C.short, round: round, slot: slot, hi: hi, lo: lo, hiSeed: U.seed[hi], loSeed: U.seed[lo], wins: [0, 0], bestOf: round === 5 ? 1 : 2, games: [], winner: null };
    U.series.push(s);
    function mk(day, h, a, leg) { var g = { id: L.season * 10000 + C.base + U.seq * 3 + leg, season: L.season, day: day, home: h, away: a, type: C.type, sid: s.id, round: round, leg: leg, played: false }; L.schedule.push(g); s.games.push(g.id); if (L.pyramid) { clearDay(h, day, g); clearDay(a, day, g); } return g; }
    if (round === 5) mk(C.final, hi, lo, 0).neutral = true;
    else { var o = C.thu ? 6 : slot % 2 ? 4 : 5; mk(days[0] * 7 + o, lo, hi, 1); mk(days[1] * 7 + o, hi, lo, 2); }
    return s;
  }
  function settle(id, s) {
    var gs = s.games.map(F.gameById); if (gs.some(function (g) { return !g || !g.played; })) return false;
    var a = [0, 0]; gs.forEach(function (g) { a[g.home === s.hi ? 0 : 1] += g.hs; a[g.home === s.hi ? 1 : 0] += g.as; });
    var lg = gs[gs.length - 1]; s.wins = a; s.so = lg.so ? lg.x.pens : null; s.et = !!lg.ot;
    s.winner = a[0] > a[1] ? s.hi : a[1] > a[0] ? s.lo : lg.sw;
    var L = F.L, lose = s.winner === s.hi ? s.lo : s.hi, top = Math.max(a[0], a[1]), bot = Math.min(a[0], a[1]), mine = s.winner === L.fav || lose === L.fav;
    var show = id === 'CL' || mine || s.round >= 4 || ((L.teams[s.winner].tier === 1 || L.teams[lose].tier === 1) && s.round >= (id === 'EL' ? 2 : 3));
    if (s.round < 5 && show) F.news(F.teamName(s.winner) + ' knock out ' + F.teamName(lose) + (s.so ? ' on penalties (' + top + '-' + bot + ' on aggregate)' : ' ' + top + '-' + bot + ' on aggregate') + ' in the ' + (id === 'CL' ? '' : EU[id].name + ' ') + S.playoffs.names[s.round - 1].toLowerCase(), 'game', s.winner, { gid: lg.id });
    if (s.round === 5 && id !== 'CL') {
      F.news(F.teamName(s.winner) + ' win the ' + EU[id].name + ', beating ' + F.teamName(lose) + ' ' + top + '-' + bot + (s.so ? ' (won on penalties)' : s.et ? ' after extra time' : '') + ' in the final. They earn a place in next season\'s ' + (id === 'EL' ? 'Champions League' : 'Europa League') + '.', 'champ', s.winner, { gid: lg.id });
      S.comp(id).champion = s.winner; var k = id === 'EL' ? 'el' : 'co'; L.teams[s.winner][k] = (L.teams[s.winner][k] || 0) + 1;
    }
    return true;
  }
  function resort() { F.L.schedule.sort(function (a, b) { return a.day - b.day || a.id - b.id; }); F._dayIdx = null; }
  function euroStep(id, day) {
    var U = S.comp(id), C = EU[id], i, dow = C.thu ? 6 : 5;
    if (!U) return;
    if (U.round === 0) {
      if (day < C.weeks[C.weeks.length - 1] * 7 + dow) return;
      var tb = S.euTable(id); U.seed = {}; tb.forEach(function (r, k) { U.seed[r.tid] = k + 1; }); U.final8 = tb.map(function (r) { return r.tid; });
      for (i = 0; i < 8; i++) addTie(id, 1, i, tb[PO[i][0] - 1].tid, tb[PO[i][1] - 1].tid, KOW[0]);
      U.round = 1; resort();
      F.news(C.name + ': ' + F.teamName(tb[0].tid) + ' finish top of the league phase. The top eight go straight to the round of 16.', 'league', tb[0].tid);
      return;
    }
    if (U.round === 5) { var fin = U.series[U.series.length - 1]; if (id !== 'CL' && U.champion == null && day >= C.final) settle(id, fin); return; }
    var cur = U.series.filter(function (s) { return s.round === U.round; });
    if (day < KOW[U.round - 1][1] * 7 + dow || cur[0].winner != null) return;
    cur.forEach(function (s) { settle(id, s); });
    cur.sort(function (a, b) { return a.slot - b.slot; });
    var nx = U.round + 1;
    if (nx === 2) for (i = 0; i < 8; i++) addTie(id, 2, i, U.final8[R16[i] - 1], cur[i].winner, KOW[1]);
    else for (i = 0; i < cur.length; i += 2) { var a = cur[i].winner, b = cur[i + 1].winner, hi = U.seed[a] < U.seed[b] ? a : b; addTie(id, nx, i / 2, hi, hi === a ? b : a, KOW[nx - 1]); }
    U.round = nx; resort();
    if (nx === 5) { var f = U.series[U.series.length - 1]; F.news('The ' + C.name + ' final is set: ' + F.teamName(f.hi) + ' against ' + F.teamName(f.lo) + '.', 'league', f.hi); }
  }
  F.startPlayoffs = function () { var L = F.L, U = L.ucl; L.playoffs = { season: L.season, seeds: { UCL: U.final8.slice(0, 24) }, round: 5, series: U.series, champion: null, runnerUp: null }; };
  S.regularOver = function () { ORDER.forEach(function (c) { var o = S.table(CC[c].league); F.news(F.teamName(o[0]) + ' are ' + CC[c].league + ' champions with ' + F.standings()[o[0]].pts + ' points.', 'champ', o[0]); }); };
  F.simPlayoffRound = function () {
    var L = F.L, U = L.ucl, s = U.series[U.series.length - 1], g = L.schedule.filter(function (x) { return x.sid === s.id; })[0];
    // Older saves gave the final the same id as a semi-final leg, which replayed that semi instead of the final.
    if (F.gameById(g.id) !== g) g.id = s.games[0] = L.season * 10000 + 8000 + U.seq * 3;
    L.day = FINAL_DAY; F.playGame(g); settle('CL', s);
    U.champion = L.playoffs.champion = s.winner; L.playoffs.runnerUp = s.winner === s.hi ? s.lo : s.hi;
  };
  F.seedOf = function (tid) { var U = S.comp(S.euIn(tid) || 'CL'); return U && U.seed && U.seed[tid] ? U.seed[tid] : null; };

  // ---------- Standings ----------
  S.recText = function (r) { return r.w + '-' + r.t + '-' + r.l; };
  S.pct = function (r) { return r.gp ? (3 * r.w + r.t) / (3 * r.gp) : 0; };
  S.points = function (r) { return 3 * r.w + r.t; };
  S.rankKey = function (r) { return 3 * r.w + r.t + (r.pf - r.pa) * 1e-3 + r.pf * 1e-6; };
  S.table = function (conf) { return F.sortTeams(F.confTeams(conf), F.standings()); };

  // ---------- Match simulation ----------
  var LAM = { ENG: 1.32, ESP: 1.19, ITA: 1.17, GER: 1.44, FRA: 1.29, CL: 1.38 }, K = 17.5, HOME = 1.13, AWAY = 0.91;
  var SHW = { ST: 3.1, LW: 2, RW: 2, AM: 1.7, CM: 0.95, DM: 0.5, LB: 0.42, RB: 0.42, CB: 0.5, GK: 0 }, ASW = { AM: 2.3, LW: 2.1, RW: 2.1, CM: 1.6, LB: 1.3, RB: 1.3, DM: 0.9, ST: 1.05, CB: 0.3, GK: 0.06 };
  var CARD = { CB: 1.3, DM: 1.7, CM: 1.15, LB: 1.2, RB: 1.2, AM: 0.8, LW: 0.7, RW: 0.7, ST: 0.75, GK: 0.3 }, TKL = { CB: 1.6, DM: 2.6, CM: 1.8, LB: 2.1, RB: 2.1, AM: 1, LW: 0.9, RW: 0.9, ST: 0.5, GK: 0.05 };
  var lastPlayed = {}, playedL = null; // recent minutes, for fatigue; belongs to one league at a time
  function squadFor(tid, g) {
    var dk = g.season * 400 + g.day, t = F.L.teams[tid], act = F.active(tid), ok = [];
    act.forEach(function (p) { if (p.inj) return; if (p.sus > 0) { p.sus--; return; } ok.push(p); });
    if (ok.length < 16) F.roster(tid).filter(function (p) { return p.res && !p.inj; }).sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 18 - ok.length).forEach(function (p) { ok.push(p); });
    var eu = EUT[g.type], big = (eu && g.sid != null) || (g.type === 'cup' && g.big);
    // Clubs rest regulars in the early cup rounds, more so against lower-league opposition
    var opp = F.L.teams[g.home === tid ? g.away : g.home], rest = g.type === 'cup' && g.rot ? g.rot * (t.tier === 1 ? 1 : t.tier === 2 ? 0.7 : 0.25) * (opp.tier > t.tier ? 1.15 : opp.tier < t.tier ? 0.3 : 0.75) : eu && eu !== 'CL' && !big && t.tier === 1 && t.rep - opp.rep > 6 ? (eu === 'CO' ? 1.6 : 0.8) : 0, reg = {};
    if (rest) ok.slice().sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 13).forEach(function (p, i) { reg[p.id] = (13 - i) / 13; });
    var tired = {}; ok.forEach(function (p) { var l = lastPlayed[p.id]; var gap = l ? dk - l[0] : 99, f = gap <= 3 ? 4.2 : gap === 4 ? 2 : 0; tired[p.id] = f * (l ? l[1] / 90 : 0) * (F.age(p) >= 32 ? 1.5 : 1) * (big ? 0.6 : 1); });
    var adj = {}; ok.forEach(function (p) { adj[p.id] = -tired[p.id] - (reg[p.id] ? rest * (0.45 + reg[p.id] * 0.55) : 0) + F.gauss(0, 1.5); });
    var xi = pickXI(ok, t.form, function (p) { return adj[p.id]; });
    xi.forEach(function (x) { x.v -= tired[x.p.id] * 0.5; x.on = 0; });
    var used = {}; xi.forEach(function (x) { used[x.p.id] = 1; });
    var bench = ok.filter(function (p) { return !used[p.id]; }).sort(function (a, b) { return b.ovr - a.ovr; }), gk = bench.filter(function (p) { return p.pos === 'GK'; })[0];
    bench = bench.filter(function (p) { return p.pos !== 'GK'; }).slice(0, gk ? 8 : 9); if (gk) bench.push(gk);
    var hc = t.hc && F.L.staff[t.hc], r = rate(xi);
    return { tid: tid, xi: xi, pitch: xi.slice(), bench: bench, a: r.a + (hc ? (hc.rating - 70) * 0.05 : 0), d: r.d + (hc ? (hc.rating - 70) * 0.05 : 0), men: 11, goals: 0, sh: 0, sot: 0, xg: 0, form: t.form };
  }
  S.simGame = function (g) {
    if (playedL !== F.L) { playedL = F.L; lastPlayed = {}; }
    var L = F.L, cl = !!EUT[g.type], T = [squadFor(g.home, g), squadFor(g.away, g)], ev = [], box = {}, dk = g.season * 400 + g.day;
    var lam0 = cl ? LAM.CL : LAM[L.teams[g.home].country] || 1.4, hf = g.neutral ? 1.02 : HOME, af = g.neutral ? 1.02 : AWAY;
    T.forEach(function (X, i) {
      var O = T[1 - i]; X.i = i; X.lam = lam0 * Math.exp((X.a - O.d) / K) * (i ? af : hf);
      X.shots = 12.6 * Math.pow(X.lam / 1.4, 0.55); X.q = X.lam / X.shots;
      X.xi.forEach(function (x, k) { line(X, x, k); });
    });
    function line(X, x, k) { return box[x.p.id] || (box[x.p.id] = { tid: X.tid, name: x.p.name, pos: x.slot, gp: 1, gs: x.on === 0 ? 1 : 0, min: 0, g: 0, a: 0, sh: 0, sot: 0, kp: 0, tkl: 0, sv: 0, cs: 0, ga: 0, yc: 0, rc: 0, rt: 0, ord: String(k + 1) }); }
    function off(x, m) { box[x.p.id].min = Math.max(1, m - x.on); }
    function choose(X, W0, attr, sp, not) { return F.weighted(X.pitch, function (x) { return x === not ? 0 : W0[x.slot] * Math.exp((x.p.r[attr] - 74) / sp); }); }
    function goal(X, m, sh, as, kind) { var O = T[1 - X.i]; X.goals++; box[sh.p.id].g++; if (as) { box[as.p.id].a++; box[as.p.id].kp++; } O.pitch.forEach(function (x) { box[x.p.id].ga++; }); ev.push([m, X.i, kind || 'g', sh.p.id, as ? as.p.id : 0]); }
    function shot(X, m) {
      var O = T[1 - X.i], sh = choose(X, SHW, 'sho', 46), b = box[sh.p.id], r = F.rand(), q = X.q * (r < 0.55 ? 0.36 : r < 0.85 ? 1.03 : 3.3);
      b.sh++; X.sh++; X.xg += Math.min(0.8, q);
      var p = Math.min(0.8, q * Math.exp((sh.p.r.sho - 80) / 95)), z = F.rand();
      if (z < p) { b.sot++; X.sot++; goal(X, m, sh, F.chance(0.76) ? choose(X, ASW, 'pas', 24, sh) : null); return; }
      if (z < p + 0.25) { b.sot++; X.sot++; var gk = O.pitch[0] && O.pitch.filter(function (x) { return x.slot === 'GK'; })[0]; if (gk) box[gk.p.id].sv++; }
      if (F.chance(0.6)) box[choose(X, ASW, 'pas', 24, sh).p.id].kp++;
    }
    function minute(m) {
      for (var i = 0; i < 2; i++) {
        var X = T[i], O = T[1 - i], df = X.goals - O.goals + (g.leg === 2 ? X.agg - O.agg : 0), st = (df < 0 ? 1.14 : df > 1 ? 0.84 : df > 0 ? 0.92 : 1) * Math.pow(0.7, 11 - X.men) * Math.pow(1.3, 11 - O.men);
        var ev0 = F.rand(), pS = X.shots / 96 * st; if (ev0 > pS + 0.025) continue;
        if (ev0 < pS) { shot(X, m); continue; }
        ev0 -= pS;
        if (ev0 < 0.115 / 96) { // penalty
          var pk = X.pitch.slice().sort(function (a, b) { return b.p.r.sho - a.p.r.sho; })[0]; X.xg += 0.78; X.sh++; X.sot++; box[pk.p.id].sh++; box[pk.p.id].sot++;
          if (F.chance(0.78 + (pk.p.r.sho - 82) * 0.004)) goal(X, m, pk, null, 'p'); else { ev.push([m, i, 'pm', pk.p.id, 0]); var gk = O.pitch.filter(function (x) { return x.slot === 'GK'; })[0]; if (gk && F.chance(0.7)) box[gk.p.id].sv++; }
        }
        else if (ev0 < 2.165 / 96) {
          var c = F.weighted(X.pitch, function (x) { return CARD[x.slot]; }), b = box[c.p.id];
          if (b.yc) { if (!F.chance(0.3)) continue; b.rc = 1; ev.push([m, i, 'r', c.p.id, 0]); sendOff(X, c, m, 1); }
          else { b.yc = 1; ev.push([m, i, 'y', c.p.id, 0]); if (g.type === 'reg') { var prev = c.p.stats[g.season] ? c.p.stats[g.season].yc || 0 : 0; if (prev % 5 === 4) c.p.sus = 1; } }
        } else if (ev0 < 2.21 / 96) { var c2 = F.weighted(X.pitch, function (x) { return CARD[x.slot]; }); box[c2.p.id].rc = 1; ev.push([m, i, 'r', c2.p.id, 0]); sendOff(X, c2, m, F.randInt(1, 3)); }
      }
    }
    function sendOff(X, x, m, ban) { if (x.slot === 'GK' && X.pitch.length < 9) return; off(x, m); X.pitch.splice(X.pitch.indexOf(x), 1); X.men--; x.p.sus = ban; }
    var SUBS = [58, 65, 71, 78, 84];
    function sub(X, m) {
      var cand = X.pitch.filter(function (x) { return x.slot !== 'GK' && x.on === 0; }); if (!cand.length || !X.bench.length) return;
      var o = F.weighted(cand, function (x) { return (x.slot === 'CB' ? 0.35 : 1) * (1 + Math.max(0, F.age(x.p) - 29) * 0.12) * (box[x.p.id].yc ? 1.6 : 1); });
      var best = null, bv = -1e9; X.bench.forEach(function (p) { if (p.pos === 'GK') return; var v = p.ovr - pen(o.slot, p.pos) + F.gauss(0, 2.5); if (v > bv) { bv = v; best = p; } });
      if (!best || bv < o.v - 11) return;
      off(o, m); X.pitch.splice(X.pitch.indexOf(o), 1); X.bench.splice(X.bench.indexOf(best), 1);
      var n = { p: best, slot: o.slot, v: bv, on: m }; X.pitch.push(n); line(X, n, 11 + SUBS.indexOf(m)); ev.push([m, X.i, 's', best.id, o.p.id]);
    }
    if (g.leg === 2) { var s0 = g.type === 'cup' ? S.tie(g) : S.euTie(g), g1 = F.gameById(s0.games[0]); T[0].agg = g1.as; T[1].agg = g1.hs; }
    var end = 90 + F.randInt(3, 8), m;
    for (m = 1; m <= end; m++) { if (SUBS.indexOf(m) >= 0) T.forEach(function (X) { if (F.chance(0.86)) sub(X, m); }); minute(Math.min(m, 90)); }
    var ot = 0, so = false, pens = null, last = 90;
    function level() { return g.leg === 2 ? T[0].goals + T[0].agg === T[1].goals + T[1].agg : (g.type === 'cup' ? !g.leg : g.round === 5) && T[0].goals === T[1].goals; }
    if (level()) {
      if (!g.pensOnly) { ot = 1; last = 120; for (m = 91; m <= 120; m++) minute(m); }
      if (level()) {
        so = true; pens = [0, 0]; var kq = T.map(function (X, i) { var gk = T[1 - i].pitch.filter(function (x) { return x.slot === 'GK'; })[0]; return F.clamp(0.75 + (X.a - 80) * 0.004 - ((gk ? gk.p.ovr : 70) - 80) * 0.006, 0.6, 0.88); }), k = 0;
        while (true) { k++; if (F.chance(kq[0])) pens[0]++; var rem0 = Math.max(0, 5 - k); if (k <= 5 && pens[0] > pens[1] + (5 - k + 1)) break; if (F.chance(kq[1])) pens[1]++; if (k < 5 ? Math.abs(pens[0] - pens[1]) > rem0 : pens[0] !== pens[1]) break; if (k > 25) { pens[0]++; break; } }
        g.sw = pens[0] > pens[1] ? g.home : g.away;
      }
    }
    var inj = [];
    T.forEach(function (X, i) {
      var O = T[1 - i], won = X.goals > O.goals, lost = X.goals < O.goals;
      X.pitch.forEach(function (x) { off(x, last); });
      Object.keys(box).forEach(function (pid) {
        var b = box[pid]; if (b.tid !== X.tid) return;
        var p = L.players[pid], def = b.pos === 'CB' || b.pos === 'LB' || b.pos === 'RB', mins = b.min / 90;
        b.tkl = F.poisson((TKL[b.pos] || 1) * mins * Math.exp((p.r.def - 74) / 60));
        if (b.min >= 60 && O.goals === 0 && (def || b.pos === 'GK' || b.pos === 'DM')) b.cs = 1;
        var rt = 6.35 + b.g * 0.95 + b.a * 0.6 + Math.min(0.6, b.kp * 0.09) + Math.min(0.4, b.sot * 0.1) + (won ? 0.25 : lost ? -0.2 : 0) + b.tkl * 0.05 + (def ? (O.goals === 0 ? 0.45 : -0.16 * O.goals + 0.1) : 0) + (b.pos === 'GK' ? b.sv * 0.13 + (O.goals === 0 ? 0.4 : -0.22 * O.goals) : 0) - b.yc * 0.15 - b.rc * 1.4 + (p.ovr - 76) * 0.018 + F.gauss(0, 0.32);
        b.rt = Math.round(F.clamp(rt, 3.5, 10) * 10) / 10;
        lastPlayed[pid] = [dk, b.min];
        if (F.rand() < 0.0085 * Math.max(0.35, mins) * (F.age(p) >= 31 ? 1.25 : 1)) { var z = F.rand(); inj.push({ pid: +pid, days: z < 0.45 ? F.randInt(8, 21) : z < 0.8 ? F.randInt(22, 55) : z < 0.95 ? F.randInt(56, 130) : F.randInt(170, 270), type: z >= 0.95 ? 'ACL rupture' : F.pick(['hamstring strain', 'calf strain', 'groin strain', 'ankle sprain', 'knee ligament injury', 'thigh strain', 'muscle fatigue', 'foot injury', 'concussion']) }); }
      });
    });
    var ps = F.clamp(50 + (T[0].a + T[0].d - T[1].a - T[1].d) * 0.75 + (g.neutral ? 0 : 2.5) + F.gauss(0, 4), 26, 74);
    return { hs: T[0].goals, as: T[1].goals, ot: ot, so: so, box: box, inj: inj, extra: { ev: ev, xg: [Math.round(T[0].xg * 100) / 100, Math.round(T[1].xg * 100) / 100], sh: [T[0].sh, T[1].sh], sot: [T[0].sot, T[1].sot], pos: Math.round(ps), form: [T[0].form, T[1].form], pens: pens } };
  };
  S.drawProb = function (v) { return F.clamp(0.275 - Math.pow(Math.abs(v - 0.5), 2) * 0.72, 0.09, 0.3); };
  F.lineText = function (g) { var v = g.line != null ? g.line : F.computeLine(g), d = S.drawProb(v), o = function (q) { return (0.95 / Math.max(0.03, q)).toFixed(2); }; return o(v * (1 - d)) + ' / ' + o(d) + ' / ' + o((1 - v) * (1 - d)); };
  // Box scores of second divisions and of European matches between clubs outside the big five are not kept (goals and stats are), and struggling managers get sacked during the season.
  S.statKey = function (g) { return g.season + (g.type === 'cup' ? 'cp' : EUT[g.type] ? EU[EUT[g.type]].stat : 'p'); };
  S.afterDay = function (day) {
    var L = F.L;
    F.gamesOn(day).forEach(function (g) {
      if (!g.played || g.home === L.fav || g.away === L.fav || g.type === 'cl' || (EUT[g.type] && g.round >= 3)) return;
      var lv = Math.min(L.teams[g.home].tier || 9, L.teams[g.away].tier || 9); if (lv < 2) return;
      delete L.boxes[g.id];
      if (lv >= 3) { delete g.lead; if (g.x) g.x = { ev: g.x.ev.filter(function (e) { return e[2] !== 's' && e[2] !== 'y'; }), pens: g.x.pens || undefined }; }
    });
    ECS.forEach(function (id) { euroStep(id, day); });
    cupStep(day);
    if (day >= 63 && day <= 240 && day % 21 === 0) {
      var st = F.standings();
      S.LEAGUES.forEach(function (lg) {
        var o = S.table(lg), n = o.length;
        o.forEach(function (tid, i) {
          var t = L.teams[tid], hc = F.Staff.get(t.hc); if (!hc || t.sackedIn === L.season) return;
          var miss = (i + 1 - t.exp) / n, recent = st[tid].last.slice(-6), pts = F.sum(recent, function (x) { return x === 'W' ? 3 : x === 'T' ? 1 : 0; });
          var ten = L.season - hc.since, pr = Math.max(0, miss - 0.2) * 0.42 + (i >= n - 3 ? 0.05 : 0) + (pts <= 3 ? 0.08 : pts >= 8 ? -0.2 : 0);
          pr *= (ten >= 4 ? 0.3 : ten >= 2 ? 0.6 : 1) * (hc.champs ? 0.5 : 1) * (hc.rating >= 76 ? 0.7 : 1) * (day < 84 ? 0.4 : 1);
          if (F.chance(F.clamp(pr, 0, 0.45))) { t.sackedIn = L.season; F.Staff.sack(tid, 'with the club ' + F.ordinal(i + 1) + ' in ' + lg); }
        });
      });
    }
  };

  // ---------- Transfer market ----------
  S.windowOpen = function () { var L = F.L; return L.phase === 'fa' || (L.phase === 'regular' && L.day >= 133 && L.day <= S.deadlineDay); };
  function log(kind, buyer, seller, p, fee) { var L = F.L; L.tradeLog.push({ season: L.season, when: F.stamp().when, kind: kind, buyer: buyer, seller: seller, pid: p.id, name: p.name, pos: p.pos, age: F.age(p), ovr: p.ovr, fee: Math.round(fee * 10) / 10 }); if (L.tradeLog.length > 3500) { L.tradeLog = L.tradeLog.filter(function (d) { return d.season === L.season || d.fee >= 1; }); if (L.tradeLog.length > 3500) L.tradeLog.splice(0, L.tradeLog.length - 3000); } }
  function join(p, t, how) { p.res = false; p.moved = F.L.season; F.setTeam(p, t.id); p.lastTid = t.id; p.history.push({ season: F.L.season, tid: t.id, how: how }); }
  function ranks(tid) { var m = {}; F.active(tid).sort(function (a, b) { return b.ovr - a.ovr; }).forEach(function (p, i) { m[p.id] = i + 1; }); return m; }
  function market(rate1, winter) {
    var L = F.L, pool = { GK: [], CB: [], FB: [], MID: [], WG: [], ST: [] }, rk = {};
    L.teams.forEach(function (t) { rk[t.id] = ranks(t.id); });
    F.allPlayers().forEach(function (p) {
      if (p.tid < -1 || p.loan != null || p.res || p.moved === L.season || (p.inj && p.inj.days > 60) || F.age(p) > 35 || p.ovr < 50) return;
      var r = p.tid >= 0 ? rk[p.tid][p.id] || 25 : 30;
      // Key players are only for sale if the club is open to it this window; big clubs rarely are
      var gem = p.tid >= 0 && F.age(p) <= 21 && p.pot >= S.level(L.teams[p.tid]) + 1;
      if (p.tid >= 0 && (r <= 13 || gem)) {
        var win = L.season * 2 + (winter ? 1 : 0);
        if (p.avw !== win) { var yl = p.contract ? p.contract.exp - L.season + 1 : 0, sr = L.teams[p.tid].rep; p.avw = win; p.av = F.chance((p.unsettled || yl <= 1 ? 0.62 : yl === 2 ? 0.3 : 0.15) * (sr >= 92 ? 0.3 : sr >= 86 ? 0.5 : sr >= 80 ? 0.75 : 1) * (F.age(p) >= 30 ? 0.6 : 1) * (gem ? 0.5 : 1) * (winter ? 0.4 : 1)); }
        if (!p.av) return;
      }
      pool[GRP[p.pos]].push({ p: p, r: r, ask: p.tid < 0 ? 0 : S.fee(p) * (r <= 3 ? 1.35 : r <= 11 ? 1.14 : r <= 16 ? 0.95 : 0.78) * (p.unsettled ? 0.88 : 1) * (winter ? 1.12 : 1) });
    });
    F.shuffle(L.teams.slice()).sort(function (a, b) { return (b.rep + F.rand() * 25) - (a.rep + F.rand() * 25); }).forEach(function (t) {
      if (t.tier === 6 || !F.chance(rate1 * (t.tier === 1 ? 1 : t.tier === 2 ? 0.7 : t.tier === 0 ? 0.6 : 0.5))) return;
      var act = F.active(t.id); if (act.length >= S.rosterMax) return;
      var lvl = S.level(t), by = {}, need = {}; act.forEach(function (p) { (by[GRP[p.pos]] || (by[GRP[p.pos]] = [])).push(p); });
      Object.keys(S.rosterTarget).forEach(function (g) {
        var l = (by[g] || []).sort(function (a, b) { return b.ovr - a.ovr; }), ns = S.starters[g], s = 0, i; by[g] = l;
        for (i = 0; i < ns; i++) s += l[i] ? l[i].ovr - (F.age(l[i]) >= 32 ? 1.5 : 0) : lvl - 12; s /= ns;
        var dp = l[ns] ? l[ns].ovr : lvl - 14;
        need[g] = Math.max(0, lvl + 1.5 - s) * 1.3 + Math.max(0, lvl - 5 - dp) * 0.45 + Math.max(0, S.rosterTarget[g] - l.length) * 2.2 + 0.25;
      });
      var g = F.weighted(Object.keys(need), function (k) { return Math.pow(need[k], 1.6); }), l = by[g], ns = S.starters[g], short = l.length < S.rosterTarget[g];
      var bar = short ? Math.min(lvl - 6, l[ns - 1] ? l[ns - 1].ovr - 5 : lvl - 7) : (l[ns - 1] ? l[ns - 1].ovr - 0.5 : lvl - 5), room = t.budget * F.capScale() * 1.03 - F.payroll(t.id), cash = t.cash;
      var c = [];
      pool[g].forEach(function (x) {
        var p = x.p; if (p.tid === t.id || p.moved === L.season || x.ask > cash) return;
        var age = F.age(p), q = p.ovr + Math.max(0, p.pot - p.ovr) * (age <= 21 ? 0.34 : age <= 23 ? 0.2 : 0) - Math.max(0, age - 29) * 1.1;
        if (q < bar || p.ovr < bar - 4 || p.ovr > lvl + 7) return;
        if (p.tid >= 0) { var sT = L.teams[p.tid], gap = sT.rep - t.rep; if (gap > 3 && x.r <= 13) return; if (gap > 11 && x.r <= 17) return; if (sT.rep >= 92 && p.ovr >= 87 && age <= 30 && !p.unsettled) return; }
        if (clubWage(p, t) > room + 0.3) return;
        c.push({ x: x, w: Math.exp((q - bar) / 2.4) / (1 + x.ask / Math.max(2, cash) * 1.4) });
      });
      if (!c.length) return;
      c.sort(function (a, b) { return b.w - a.w; }); var ch = F.weighted(c.slice(0, 7), function (z) { return z.w; }), p = ch.x.p, from = p.tid, sell = from >= 0 ? L.teams[from] : null, fee = ch.x.ask * F.clamp(F.gauss(1, 0.07), 0.86, 1.18);
      if (sell) { var gn = F.active(from).filter(function (y) { return GRP[y.pos] === g; }).length; if (gn <= ns || (gn <= ns + 1 && F.chance(0.75))) return; }
      if (fee > cash) return;
      if (sell) { t.cash = Math.round((t.cash - fee) * 10) / 10; sell.cash = Math.round(Math.min(Math.max(sell.cash, income(sell) * 2.2), sell.cash + fee * 0.68) * 10) / 10; }
      p.unsettled = false; join(p, t, sell ? 'transfer' : 'free transfer'); newDeal(p, t, F.age(p) >= 32 ? F.randInt(1, 2) : F.randInt(3, 5), sell ? 1.08 : 1.12);
      log(sell ? 'transfer' : 'free', t.id, from, p, sell ? fee : 0);
      if (p.ovr >= S.newsOvr - 1 || fee >= 45) F.news(F.teamName(t.id) + ' sign ' + F.pdesc(p) + ', age ' + F.age(p) + (sell ? ', from ' + F.teamName(from) + ' for ' + F.money(fee) : ' on a free transfer'), 'transfer', t.id, { pid: p.id });
    });
  }
  function loans(max) {
    var L = F.L, takers = L.teams.filter(function (t) { return t.tier > 0 && t.tier < 6; });
    L.teams.filter(function (t) { return t.rep >= 78 && t.tier === 1; }).forEach(function (t) {
      var lvl = S.level(t), n = 0;
      F.roster(t.id).filter(function (p) { return p.loan == null && F.age(p) <= 21 && F.age(p) >= 18 && p.ovr >= (L.pyramid ? 57 : 65) && p.ovr < lvl - 6 && p.pot >= 74 && p.moved !== L.season && !p.inj; }).sort(function (a, b) { return b.pot - a.pot; }).forEach(function (p) {
        if (n >= max || !F.chance(0.6)) return;
        var g = GRP[p.pos], c = takers.filter(function (x) { return x.rep < t.rep - 6 && x.id !== t.id && p.ovr >= S.level(x) - 5 && F.active(x.id).length < S.rosterMax - 1 && F.active(x.id).filter(function (y) { return GRP[y.pos] === g && y.ovr > p.ovr; }).length <= S.starters[g]; });
        if (!c.length) return;
        var x = F.weighted(c, function (y) { return 1 + Math.max(0, y.rep - 60) / 8 + (y.country === t.country ? 2 : 0); });
        var con = p.contract; join(p, x, 'loan'); p.contract = con; if (con.exp <= L.season) con.exp = L.season + 2; p.loan = t.id; n++;
        log('loan', x.id, t.id, p, 0);
        if (p.pot >= 86) F.news(F.teamName(x.id) + ' take ' + p.pos + ' ' + p.name + ' (' + p.ovr + ' OVR, age ' + F.age(p) + ') on loan from ' + F.teamName(t.id), 'transfer', x.id, { pid: p.id });
      });
    });
  }
  F.tradeRound = function (mult) { if (F.L.phase === 'regular' && S.windowOpen()) market(0.2 * (mult || 1) * F.L.settings.tradeFreq, true); };
  F.faDay = function () {
    var L = F.L; market(0.86 * Math.max(0.4, L.settings.tradeFreq), false);
    if (L.faDay >= 1) market(0.55 * Math.max(0.4, L.settings.tradeFreq), false);
    if (L.faDay >= 4) { market(0.7 * Math.max(0.4, L.settings.tradeFreq), false); if (L.faDay >= 5) market(0.8, false); }
    if (L.faDay >= 2) loans(1);
    F.freeAgents().forEach(function (p) { p.ask = F.marketValue(p); });
  };
  F.fillFromFA = function (tid) {
    var t = F.L.teams[tid], lvl = S.level(t), g0 = 0;
    while (g0++ < 20) {
      var nd = F.needs(tid), g = nd.GK ? 'GK' : Object.keys(nd).sort(function (a, b) { return nd[b] - nd[a]; })[0]; if (g !== 'GK' && nd[g] <= 1 && F.active(tid).length >= S.rosterMin) break; if (!nd[g]) break;
      var yth = F.roster(tid).filter(function (p) { return p.res && GRP[p.pos] === g && F.age(p) >= 18 && p.ovr >= lvl - 11; }).sort(function (a, b) { return b.ovr - a.ovr; })[0];
      if (yth) { yth.res = false; continue; }
      var fa = F.freeAgents().filter(function (p) { return GRP[p.pos] === g && F.age(p) < 36 && p.ovr <= lvl + 3 && p.ovr >= lvl - 12; }).sort(function (a, b) { return b.ovr - a.ovr; })[0];
      if (fa) { join(fa, t, 'free transfer'); newDeal(fa, t, F.randInt(1, 2), 0.95); log('free', tid, -1, fa, 0); } else break;
    }
    if (F.active(tid).length < S.rosterMin || F.needs(tid).GK || Object.keys(F.needs(tid)).some(function (k) { return F.needs(tid)[k] > 1; })) F.fillRoster(tid);
  };
  S.toReserve = function (p) { return F.age(p) <= 19; };
  F.trimRoster = function (tid) {
    var act = F.active(tid), n = 0;
    while (act.length > S.rosterMax && n++ < 20) { var cnt = {}; act.forEach(function (p) { var g = GRP[p.pos]; cnt[g] = (cnt[g] || 0) + 1; }); var cut = act.filter(function (p) { return p.loan == null; }).sort(function (a, b) { return (a.ovr + Math.max(0, a.pot - a.ovr) * 0.5 - (cnt[GRP[a.pos]] - S.rosterTarget[GRP[a.pos]]) * 1.5) - (b.ovr + Math.max(0, b.pot - b.ovr) * 0.5 - (cnt[GRP[b.pos]] - S.rosterTarget[GRP[b.pos]]) * 1.5); })[0]; if (S.toReserve(cut)) cut.res = true; else F.release(cut); act = F.active(tid); }
  };
  S.manageRoster = function (tid) { if (F.active(tid).filter(function (p) { return !p.inj; }).length >= S.minHealthy) return; F.roster(tid).filter(function (p) { return p.res && !p.inj; }).sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 2).forEach(function (p) { p.res = false; }); };
  S.promoteAll = function () {
    F.L.teams.forEach(function (t) {
      var lvl = S.level(t);
      F.roster(t.id).forEach(function (p) {
        p.sus = 0; if (!p.res) return; var a = F.age(p);
        if (a >= 18 && (p.ovr >= lvl - 9 || (p.pot >= lvl + 3 && p.ovr >= lvl - 12))) { p.res = false; p.history.push({ season: F.L.season, tid: t.id, how: 'first team' }); if (p.pot >= 88 && a <= 19) F.news(F.teamName(t.id) + ' promote ' + a + '-year-old ' + p.pos + ' ' + p.name + ' (' + p.ovr + ' OVR) from the academy', 'player', t.id, { pid: p.id }); }
        else if (a >= 21) { F.setTeam(p, -1); p.res = false; p.contract = null; p.lastTid = t.id; p.ask = F.marketValue(p); p.history.push({ season: F.L.season, tid: -1, how: 'released' }); }
      });
    });
  };

  // ---------- Season end: titles, relegation, European places, reputation ----------
  S.awards = [
    { key: 'ballon', name: "Ballon d'Or", filter: function (p, s) { return s.gp >= 15 && topLeague(s); }, score: function (p, s, r) { return best(p, s) + (r.pct - 0.5) * 9 + clScore(p); } },
    { key: 'shoe', name: 'European Golden Shoe', filter: function (p, s) { return topLeague(s); }, score: function (p, s) { return (s.g || 0) + (s.a || 0) * 0.001; } },
    { key: 'boy', name: 'Golden Boy (21 and under)', filter: function (p, s) { return F.age(p) <= 20 && s.gp >= 12 && topLeague(s); }, score: function (p, s) { return best(p, s) + clScore(p) * 0.7 + p.ovr * 0.15; } },
    { key: 'yashin', name: 'Yashin Trophy (goalkeeper)', filter: function (p, s) { return p.pos === 'GK' && s.gp >= 20 && topLeague(s); }, score: function (p, s) { return (s.rt / s.gp - 6.5) * 10 + (s.cs || 0) * 0.35 + p.ovr * 0.12; } }
  ];
  function topLeague(s) { var t = F.L.teams[s.tid]; return t && t.tier === 1; }
  function best(p, s) { return (s.g || 0) * 0.62 + (s.a || 0) * 0.45 + (s.rt / s.gp - 6.6) * s.gp * 0.42 + (p.pos === 'CB' || p.pos === 'DM' || p.pos === 'GK' ? 2 : 0); }
  function clScore(p) { var c = p.stats[F.L.season + 'p'], e = p.stats[F.L.season + 'ep']; if (!(c && c.gp) && e && e.gp) return best(p, e) * 0.8 + (S.comp('EL') && S.comp('EL').champion === e.tid ? 1.5 : 0); return c && c.gp ? best(p, c) * 1.25 + (F.L.playoffs.champion === c.tid ? 3 : 0) : 0; }
  ORDER.forEach(function (c) {
    var lg = CC[c].league, inL = function (s) { var t = F.L.teams[s.tid]; return t && t.conf === lg; };
    S.awards.push({ key: c + 'pots', name: lg + ' Player of the Season', filter: function (p, s) { return s.gp >= 18 && inL(s); }, score: function (p, s, r) { return best(p, s) + (r.pct - 0.5) * 8; } },
      { key: c + 'boot', name: lg + ' top scorer', filter: function (p, s) { return inL(s); }, score: function (p, s) { return (s.g || 0) + (s.a || 0) * 0.001; } },
      { key: c + 'mgr', name: lg + ' Manager of the Season', team: true, score: function (t, r) { if (t.conf !== lg) return -1e10; var o = S.table(lg), n = o.length; return (t.exp - o.indexOf(t.id) - 1) / n * 1.4 + r.pct; } });
  });
  S.allLeague = { teams: 1, slots: ['GK', 'FB', 'CB', 'CB', 'FB', 'MID', 'MID', 'MID', 'FWD', 'FWD', 'FWD'], minGp: 18, name: function () { return 'European Team of the Season'; }, score: function (p, s, r) { return topLeague(s) ? best(p, s) + (r.pct - 0.5) * 5 + clScore(p) * 0.6 : -1e8; } };
  S.finalsMvp = 'Champions League final player of the match';
  S.perfScore = function (b) { return b.rt; };
  var RN = ['', 'play-off round', 'round of 16', 'quarter-finals', 'semi-finals', 'final'];
  S.euRun = function (tid) {
    var id = S.euIn(tid); if (!id) return '';
    var U = S.comp(id), nm = EU[id].name, d = 0; if (U.champion === tid) return 'won the ' + nm;
    U.series.forEach(function (s) { if (s.hi === tid || s.lo === tid) d = Math.max(d, s.round); });
    return nm + ' ' + (d ? RN[d] : 'league phase');
  };
  S.seasonResult = function (t) { var run = S.euRun(t.id), txt = ''; if (t.tier === 6) txt = t.conf; else if (!t.tier) { var ab = F.L.abroad && F.L.abroad[t.country]; if (ab && ab.order.length > 1) txt = F.ordinal(ab.order.indexOf(t.id) + 1) + ' in ' + S.nation(t.country) + (ab.cup === t.id ? ', won the national cup' : ''); } else if (t.tier) { var i = S.table(t.conf).indexOf(t.id) + 1; txt = i === 1 ? t.conf + ' champions' : F.ordinal(i) + ', ' + t.conf; var mv = F.L.moves && F.L.moves[t.id]; if (mv) txt += mv > 0 ? ' (promoted)' : ' (relegated)'; } S.cupsOf(t.country).forEach(function (id) { var r = S.cupRun(id, t.id); if (r && (r.won || /Runners|semi|quarter/.test(r.text))) run += (run ? '; ' : '') + (r.won ? 'won the ' : '') + CUP[id].name + (r.won ? '' : ' ' + r.text.toLowerCase().replace('out in the ', '')); }); return txt + (run ? (txt ? '; ' : '') + run : ''); };
  // Everything decided by the final tables. Runs before season results are written.
  var coreAwards = F.doAwards;
  F.doAwards = function () { promotion(); abroad(); coreAwards(); nextEurope(); reputation(); };
  function promotion() {
    var L = F.L; L.moves = {};
    if (L.pyramid) {
      var T = [null, 1, 2, 3, 4, 5].map(function (lv) { return lv ? S.table(S.confName('ENG', lv)) : null; }), DOWN = [0, 3, 3, 4, 2, 4], AUTO = [0, 0, 2, 2, 3, 1];
      for (var lv = 1; lv <= 5; lv++) {
        var dn = T[lv].slice(T[lv].length - DOWN[lv]), upp = lv === 1 ? [] : T[lv].slice(0, AUTO[lv]).concat([L.cups['PO' + lv].winner]);
        dn.forEach(function (t) { L.moves[t] = -1; }); upp.forEach(function (t) { L.moves[t] = 1; });
        if (upp.length) F.news('PROMOTED to the ' + S.confName('ENG', lv - 1) + ': ' + upp.map(F.teamName).join(', ') + '. RELEGATED from it: ' + T[lv - 1].slice(T[lv - 1].length - DOWN[lv - 1]).map(F.teamName).join(', ') + '.', 'promo', upp[0]);
      }
      var reg = clubs(6, 'ENG').map(function (t) { return { id: t.id, v: F.teamOvr(t.id) + F.gauss(0, 1.5) }; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 4).map(function (x) { return x.id; });
      reg.forEach(function (t) { L.moves[t] = 1; });
      F.news('PROMOTED to the National League from the regional leagues: ' + reg.map(F.teamName).join(', ') + '. RELEGATED: ' + T[5].slice(20).map(F.teamName).join(', ') + '.', 'promo', reg[0]);
    }
    ORDER.forEach(function (c) {
      if (c === 'ENG' && L.pyramid) return;
      var C = CC[c], top = S.table(C.league), sec = S.table(C.second), n = top.length, up = [], down = [];
      if (C.playoff) {
        up = sec.slice(0, 2); down = top.slice(n - 2);
        var a = top[n - 3], b = sec[2], pw = 1 / (1 + Math.exp(-((F.teamOvr(a) - F.teamOvr(b)) * 0.22 + 0.2)));
        if (F.chance(pw)) F.news(F.teamName(a) + ' beat ' + F.teamName(b) + ' in the relegation play-off and stay in ' + C.league + '.', 'promo', a);
        else { up.push(b); down.push(a); F.news(F.teamName(b) + ' beat ' + F.teamName(a) + ' in the relegation play-off to reach ' + C.league + '.', 'promo', b); }
      } else { up = sec.slice(0, 2); down = top.slice(n - 3); var w = F.weighted(sec.slice(2, 6), function (t) { return Math.exp(F.teamOvr(t) * 0.35 - 24); }); up.push(w); F.news(F.teamName(w) + ' win the ' + C.second + ' play-offs.', 'promo', w); }
      up.forEach(function (t) { L.moves[t] = 1; }); down.forEach(function (t) { L.moves[t] = -1; });
      F.news('PROMOTED to ' + C.league + ': ' + up.map(F.teamName).join(', ') + '. RELEGATED: ' + down.map(F.teamName).join(', ') + '.', 'promo', up[0]);
    });
  }
  S.countTitles = function (h) {
    var L = F.L, P = L.playoffs, st = F.standings(); h.leagues = {}; h.tables = {};
    ORDER.forEach(function (c) {
      var lg = CC[c].league, o = S.table(lg); L.teams[o[0]].titles++; h.leagues[c] = { champ: o[0], pts: st[o[0]].pts, second: o[1], pts2: st[o[1]].pts };
    });
    (L.confBy || (L.confBy = {}))[L.season] = L.teams.map(function (t) { return t.conf; });
    if (L.cups) { h.cups = {}; S.CUPS.forEach(function (id) { var C = L.cups[id]; if (C) h.cups[id] = { champ: C.winner, runnerUp: C.runnerUp }; }); h.lower = {}; [2, 3, 4, 5].forEach(function (lv) { h.lower[lv] = S.table(S.confName('ENG', lv))[0]; }); }
    L.teams[P.champion].cl = (L.teams[P.champion].cl || 0) + 1; L.uclHolder = P.champion;
    L.euHold = {}; h.euro = {}; ['EL', 'CO'].forEach(function (id) { var U = S.comp(id), f = U && U.series[U.series.length - 1]; if (!U || U.champion == null) return; L.euHold[id] = U.champion; h.euro[id] = { champ: U.champion, runnerUp: f.winner === f.hi ? f.lo : f.hi }; });
    // Final tables stay on the Standings page until the next season starts.
    L.finalTables = {}; S.PLAYING.forEach(function (lg) { if (!F.confTeams(lg).length) return; L.finalTables[lg] = S.table(lg).map(function (t) { var r = st[t]; return { tid: t, w: r.w, t: r.t, l: r.l, pf: r.pf, pa: r.pa, gp: r.gp, pts: r.pts, last: r.last.slice(-5) }; }); });
  };
  function reputation() {
    var L = F.L, base = { ENG: 0, ESP: -1.5, ITA: -1.5, GER: -2, FRA: -3.5 };
    L.teams.forEach(function (t) {
      var target = t.rep;
      if (t.tier === 1) { var o = S.table(t.conf), i = o.indexOf(t.id), n = o.length; target = F.interp([[0, 95], [0.1, 91], [0.25, 85], [0.45, 78], [0.7, 73], [1, 67]], i / (n - 1)) + base[t.country]; }
      else if (L.pyramid && t.country === 'ENG' && t.tier >= 2 && t.tier <= 5) { var oo = S.table(t.conf), q = oo.indexOf(t.id) / (oo.length - 1); target = F.interp([null, null, [[0, 72], [0.4, 67.5], [1, 62]], [[0, 62.5], [0.5, 58], [1, 53]], [[0, 54], [0.5, 50], [1, 46]], [[0, 48], [0.5, 42.5], [1, 37]]][t.tier], q); }
      else if (t.tier === 6) target = 35;
      else if (t.tier === 2) { target = F.interp([[0, 69], [0.4, 66], [1, 60]], S.table(t.conf).indexOf(t.id) / 9) + base[t.country] / 2; }
      t.rep += (target - t.rep) * (t.tier ? (t.tier >= 3 ? 0.16 : 0.09) : 0);
      if (t.id === L.playoffs.champion) t.rep += 1.2; else if (L.euHold.EL === t.id) t.rep += 0.8; else if (L.euHold.CO === t.id) t.rep += 0.5;
      if (L.moves[t.id] > 0) t.rep += 1.5; else if (L.moves[t.id] < 0) t.rep -= 2;
      // Clubs outside the big five drift around their usual standing, lifted by good European runs
      if (t.tier === 0) { var id = S.euIn(t.id), U = id && S.comp(id), far = 0; if (U) U.series.forEach(function (s) { if (s.hi === t.id || s.lo === t.id) far = Math.max(far, s.round); }); t.rep = F.clamp(t.rep + ((BASE[t.abbr] || t.rep) - t.rep) * 0.12 + F.gauss(0, 0.9) + (far >= 2 ? (far - 1) * (id === 'CL' ? 0.5 : id === 'EL' ? 0.35 : 0.2) : 0), 48, 88); }
      t.rep = Math.round(F.clamp(t.rep, 30, 98) * 10) / 10;
    });
  }
  // ---------- European qualification ----------
  // UEFA's access list for 2024-27. A country's rank comes from its clubs' results over five seasons and sets how many clubs
  // it sends and where they start. The ranking at the end of one season sets the places two seasons later.
  // Stages: LP = straight to the league phase, CP = champions path, Q1 to Q3 = qualifying rounds, PO = play-off round.
  function access(r) {
    return {
      cl: r <= 4 ? ['LP', 'LP', 'LP', 'LP'] : r === 5 ? ['LP', 'LP', 'LP', 'Q3'] : r === 6 ? ['LP', 'LP', 'Q3'] : r <= 9 ? ['LP', 'Q3'] : r === 10 ? ['LP', 'Q2'] : r <= 15 ? ['CP', 'Q2'] : ['CP'],
      cup: r <= 7 ? ['EL', 'LP'] : r <= 12 ? ['EL', 'PO'] : r <= 15 ? ['EL', 'Q3'] : r <= 20 ? ['EL', 'Q2'] : r <= 33 ? ['EL', 'Q1'] : ['CO', 'Q1'],
      el: r <= 5 ? ['LP'] : r <= 12 ? ['Q2'] : [],
      co: r <= 5 ? ['PO'] : r <= 12 ? ['Q2'] : r <= 33 ? ['Q2', 'Q2'] : ['Q1', 'Q1']
    };
  }
  S.nation = function (c) { return D.nations[c] || c; };
  function startCoef() { var L = F.L, last = L.season - 1; L.coef = {}; Object.keys(D.coef).forEach(function (c) { var o = L.coef[c] = {}; D.coef[c].forEach(function (v, i) { o[last - 4 + i] = v; }); }); }
  // Five-year total for a country, for the five seasons that end with season `end`.
  S.coefSum = function (c, end) { var o = F.L.coef[c], ys = Object.keys(o).map(Number), min = Math.min.apply(null, ys), s = 0; for (var y = end - 4; y <= end; y++) s += o[y] != null ? o[y] : y < min ? o[min] : 0; return s; };
  S.coefRank = function (end) { return Object.keys(F.L.coef).map(function (c) { return { c: c, v: S.coefSum(c, end) }; }).sort(function (a, b) { return b.v - a.v; }); };
  function accessRank(season) { return S.coefRank(season - 2).map(function (x) { return x.c; }); }
  S.accessRank = accessRank;
  // Points each country has earned this season: 2 for a win and 1 for a draw (half in qualifying), plus league phase and knockout
  // bonuses, divided by the number of clubs it entered. The best two countries earn an extra Champions League place.
  S.seasonCoef = function () {
    var L = F.L, pts = {}, n = L.euEntered || {}, cn = function (t) { return L.teams[t].country; };
    if (!L.coef) startCoef();
    Object.keys(L.coef).forEach(function (c) { pts[c] = (L.euQ && L.euQ[c]) || 0; });
    var cnt = {}; ECS.forEach(function (id) {
      var U = S.comp(id), C = EU[id]; if (!U) return;
      U.teams.forEach(function (t) { cnt[cn(t)] = (cnt[cn(t)] || 0) + 1; if (id === 'CL') pts[cn(t)] += 6; });
      if (U.round) U.final8.forEach(function (t, i) { pts[cn(t)] += id === 'CO' ? (i < 8 ? 2.25 + (7 - i) * 0.25 : i < 24 ? (24 - i) * 0.125 : 0) : i < 24 ? (24 - i) * 0.25 : 0; });
      U.series.forEach(function (s) { if (s.round > 1) { pts[cn(s.hi)] += C.bonus; pts[cn(s.lo)] += C.bonus; } });
    });
    L.schedule.forEach(function (g) { if (!EUT[g.type] || !g.played) return; if (g.hs === g.as) { pts[cn(g.home)]++; pts[cn(g.away)]++; } else pts[cn(g.hs > g.as ? g.home : g.away)] += 2; });
    return Object.keys(pts).map(function (c) { var k = Math.max(n[c] || 0, cnt[c] || 0); return { c: c, pts: pts[c], n: k, alive: ECS.reduce(function (a, id) { var U = S.comp(id); return a + (U ? U.teams.filter(function (t) { return cn(t) === c && S.euAlive(id, t); }).length : 0); }, 0), v: k ? pts[c] / k : 0 }; }).sort(function (a, b) { return b.v - a.v; });
  };
  S.euAlive = function (id, t) { var U = S.comp(id); if (!U) return false; if (U.champion != null) return U.champion === t; if (!U.round) return true; if (U.round === 1 && U.final8.indexOf(t) < 8) return true; var in2 = U.series.filter(function (s) { return s.hi === t || s.lo === t; }), s = in2[in2.length - 1]; return !!s && (s.winner == null || s.winner === t); };
  // Next season's places are final once the season is over.
  function decided() { var L = F.L; return (L.phase === 'awards' || L.phase === 'resign' || L.phase === 'fa') && L.nextEuro && L.nextEuro.entries ? L.nextEuro : null; }
  S.euDecided = decided;
  S.extraNow = function () { var N = decided(); if (N) return N.extra; return F.L.ucl && F.L.ucl.round && F.L.eu ? S.seasonCoef().slice(0, 2).map(function (x) { return x.c; }) : []; };
  // Domestic results outside the big five are decided by club strength: league order and cup winner.
  function abroad() {
    var L = F.L, by = {}; L.abroad = {};
    clubs(0).forEach(function (t) { (by[t.country] || (by[t.country] = [])).push({ id: t.id, v: t.rep * 0.55 + F.teamOvr(t.id) * 0.6 + F.gauss(0, 3) }); });
    Object.keys(by).forEach(function (c) { var o = by[c].sort(function (a, b) { return b.v - a.v; }); L.abroad[c] = { order: o.map(function (x) { return x.id; }), cup: F.weighted(o, function (x) { return Math.exp((x.v - o[0].v) * 0.16); }).id }; });
  }
  function domestic(c, live) {
    var L = F.L; if (!CC[c]) return L.abroad && L.abroad[c] ? { order: L.abroad[c].order, cup: L.abroad[c].cup, cupName: 'Cup' } : null;
    var lg = CC[c].league, id = S.mainCup(c), C = L.cups && L.cups[id], lc = c === 'ENG' && L.cups && L.cups.LC;
    return { order: !live && L.finalTables && L.finalTables[lg] ? L.finalTables[lg].map(function (r) { return r.tid; }) : S.table(lg), cup: C ? C.winner : null, cupName: CUP[id].name, lc: lc ? lc.winner : null, eng: c === 'ENG', openCup: live && C && C.winner == null, openLc: live && lc && lc.winner == null };
  }
  // Give out one country's places. A cup winner that already qualified through the league passes the place to the next league club.
  function allocate(c, r, dom, extra, hold) {
    var A = access(r), got = {}, out = [], o = dom.order;
    function put(t, comp, st, how) { if (t == null) return; got[t] = 1; out.push({ t: t, c: c, comp: comp, st: st, how: how }); }
    function next(skip) { for (var i = 0; i < o.length; i++) if (!got[o[i]] && !(skip && skip[o[i]])) return o[i]; return null; }
    function ord(t) { return F.ordinal(o.indexOf(t) + 1); }
    function lg(comp, st, note, skip) { var t = next(skip); if (t != null) put(t, comp, st, ord(t) + (note || '')); }
    A.cl.forEach(function (st) { if (st === 'LP') lg('CL', st); });
    if (extra) lg('CL', 'LP', ', extra place for ' + S.nation(c), hold);
    A.cl.forEach(function (st) { if (st !== 'LP') lg('CL', st); });
    var own = dom.cup != null && !got[dom.cup], el = A.el.slice(), co = A.co.slice();
    function cup() { if (own) put(dom.cup, A.cup[0], A.cup[1], dom.cupName + ' winners'); else if (!dom.openCup) lg(A.cup[0], A.cup[1], ', ' + dom.cupName + ' place'); }
    if (A.cup[0] === 'EL') {
      if (!own && el[0] === A.cup[1]) { lg('EL', el.shift()); cup(); } else cup();
      el.forEach(function (st) { lg('EL', st); });
    } else el.forEach(function (st) { lg('EL', st); });
    // England gives its Conference League place to the League Cup winner
    if (dom.eng) { var st0 = co.shift(); if (dom.lc != null && !got[dom.lc]) put(dom.lc, 'CO', st0, 'League Cup winners'); else if (!dom.openLc) lg('CO', st0, dom.lc != null ? ', League Cup place' : ''); }
    co.forEach(function (st) { lg('CO', st); });
    if (A.cup[0] === 'CO') cup();
    return out;
  }
  function buildEntries(season) {
    var L = F.L, rank = accessRank(season), out = [], xt = L.euExtra || [], hold = { CL: L.uclHolder, EL: L.euHold && L.euHold.EL, CO: L.euHold && L.euHold.CO }, hs = {};
    ['CL', 'EL'].forEach(function (k) { if (hold[k] != null) hs[hold[k]] = 1; });
    rank.forEach(function (c, i) { var dom = domestic(c); if (dom) out = out.concat(allocate(c, i + 1, dom, xt.indexOf(c) >= 0, hs)); });
    // Title holders get their own place. If they already qualified for one at home, it goes to the best club still in qualifying.
    // A lesser domestic place they give up is not passed on.
    function holder(k, comp, text) {
      var t = hold[k]; if (t == null) return true;
      var e = out.filter(function (x) { return x.t === t; })[0];
      if (e && ((e.comp === comp && e.st === 'LP') || (e.comp === 'CL' && comp === 'EL'))) { e.how += ', ' + text; return true; }
      if (e) out.splice(out.indexOf(e), 1);
      out.push({ t: t, c: L.teams[t].country, comp: comp, st: 'LP', how: text.charAt(0).toUpperCase() + text.slice(1) }); return false;
    }
    function raise(ok) { var b = out.filter(ok).sort(function (x, y) { return L.teams[y.t].rep - L.teams[x.t].rep; })[0]; if (b) { b.st = 'LP'; b.how += ', spare title-holder place'; } }
    if (holder('CL', 'CL', 'title holders')) raise(function (e) { return e.comp === 'CL' && e.st === 'CP'; });
    if (holder('EL', 'CL', 'Europa League winners')) raise(function (e) { return e.comp === 'CL' && (e.st === 'Q2' || e.st === 'Q3'); });
    if (holder('CO', 'EL', 'Conference League winners')) raise(function (e) { return e.comp === 'EL' && e.st === 'PO'; });
    L.nextEuro = { season: season, entries: out, extra: xt, rank: rank };
    ORDER.forEach(function (c) {
      var txt = ECS.map(function (id) { var l = out.filter(function (e) { return e.c === c && e.comp === id; }).sort(function (a, b) { return (a.st === 'LP' ? 0 : 1) - (b.st === 'LP' ? 0 : 1); }); return l.length ? EU[id].name + ': ' + l.map(function (e) { return F.teamName(e.t) + (e.st === 'LP' ? '' : ' (qualifying)'); }).join(', ') : ''; }).filter(Boolean).join('. ');
      F.news(CC[c].adj + ' clubs in Europe next season. ' + txt + '.', 'league', (out.filter(function (e) { return e.c === c; })[0] || {}).t);
    });
  }
  function nextEurope() {
    var L = F.L, X = L.season; if (!L.coef) startCoef();
    var sc = S.seasonCoef();
    if (L.eu) sc.forEach(function (r) { L.coef[r.c][X] = Math.round(r.v * 1000) / 1000; });
    else Object.keys(L.coef).forEach(function (c) { L.coef[c][X] = Math.round(S.coefSum(c, X - 1) / 5 * (0.9 + F.rand() * 0.2) * 1000) / 1000; }); // a season that only had the Champions League
    Object.keys(L.coef).forEach(function (c) { Object.keys(L.coef[c]).forEach(function (y) { if (+y < X - 6) delete L.coef[c][y]; }); });
    L.euExtra = (L.eu ? sc : sc.filter(function (r) { return CC[r.c]; })).slice(0, 2).map(function (r) { return r.c; });
    F.news('Extra Champions League places for next season go to ' + S.nation(L.euExtra[0]) + ' and ' + S.nation(L.euExtra[1]) + ', the two best-performing countries in Europe.', 'league');
    if (L.euro2) buildEntries(X + 1);
  }
  // Summer qualifying: quick two-legged ties that turn next season's entries into three fields of 36.
  function playQualifying(N) {
    var L = F.L, E = {}, how = {}, drop = {}, won = {}, Q = { season: L.season, ties: [] }, pts = {}, ent = {};
    function rep(t) { return L.teams[t].rep; }
    N.entries.forEach(function (e) { (E[e.comp + e.st] || (E[e.comp + e.st] = [])).push(e.t); how[e.t] = e.how; ent[e.c] = (ent[e.c] || 0) + 1; });
    function get(k) { return (E[k] || []).slice(); }
    function goals(h, a) { var d = F.teamOvr(h) - F.teamOvr(a); return [F.poisson(1.5 * Math.exp(d / 15)), F.poisson(1.15 * Math.exp(-d / 15))]; }
    function tie(comp, path, round, x, y) {
      var a = F.chance(0.5) ? x : y, b = a === x ? y : x, g1 = goals(a, b), g2 = goals(b, a), A = g1[0] + g2[1], B = g1[1] + g2[0], w, note = '';
      [[a, g1[0], g1[1]], [b, g1[1], g1[0]], [b, g2[0], g2[1]], [a, g2[1], g2[0]]].forEach(function (z) { var c = L.teams[z[0]].country; pts[c] = (pts[c] || 0) + (z[1] > z[2] ? 1 : z[1] === z[2] ? 0.5 : 0); });
      if (A === B) { var fav = F.chance(F.clamp(0.5 + (F.teamOvr(a) - F.teamOvr(b)) * 0.02, 0.25, 0.75)) ? a : b; if (F.chance(0.5)) { note = 'p'; w = fav; } else { note = 'e'; w = fav; if (w === b) { g2[0]++; B++; } else { g2[1]++; A++; } } } else w = A > B ? a : b;
      Q.ties.push({ c: comp, p: path, r: round, a: a, b: b, g1: g1, g2: g2, w: w, n: note });
      var l = w === a ? b : a, big = L.teams[a].tier === 1 || L.teams[b].tier === 1;
      if (big || w === L.fav || l === L.fav) F.news(F.teamName(w) + ' beat ' + F.teamName(l) + ' ' + Math.max(A, B) + '-' + Math.min(A, B) + ' on aggregate' + (note === 'p' ? ', on penalties,' : note === 'e' ? ', after extra time,' : '') + ' in the ' + EU[comp].name + ' ' + round.toLowerCase() + '.', 'league', w);
      return w;
    }
    // Play one round so that `want` clubs are left. The strongest clubs get any byes; the rest are seeded against unseeded.
    function cut(comp, path, round, list, want) {
      var n = Math.max(0, Math.min(list.length - want, Math.floor(list.length / 2))), o = list.slice().sort(function (a, b) { return rep(b) - rep(a); }), k = o.length - 2 * n, win = o.slice(0, k), lose = [], un = F.shuffle(o.slice(k + n));
      o.slice(k, k + n).forEach(function (a) { var j = un.findIndex(function (b) { return L.teams[a].country !== L.teams[b].country; }), b = un.splice(Math.max(0, j), 1)[0], w = tie(comp, path, round, a, b); win.push(w); lose.push(w === a ? b : a); });
      if (n && win.length > want) { var m = cut(comp, path, round, win, want); return { win: m.win, lose: lose.concat(m.lose) }; }
      return { win: win, lose: lose };
    }
    function out(res, text) { res.lose.forEach(function (t) { drop[t] = text; }); return res; }
    var R1 = 'First qualifying round', R2 = 'Second qualifying round', R3 = 'Third qualifying round', RP = 'Play-off round', CH = 'Champions path', LG = 'League path', LC = 'lost in Champions League qualifying', LE = 'lost in Europa League qualifying';
    // Champions League. Champions of lower-ranked countries: 20 in the second round, 12 in the third, 10 in the play-offs.
    var cp = get('CLCP').sort(function (a, b) { return N.rank.indexOf(L.teams[a].country) - N.rank.indexOf(L.teams[b].country); });
    var c1 = out(cut('CL', CH, R1, cp.slice(6), 20), LC), c2 = out(cut('CL', CH, R2, c1.win, 10), LC), c3 = out(cut('CL', CH, R3, c2.win.concat(cp.slice(4, 6)), 6), LC), c4 = out(cut('CL', CH, RP, c3.win.concat(cp.slice(0, 4)), 5), 'lost in Champions League play-off');
    var l3 = get('CLQ3'), l2 = out(cut('CL', LG, R2, get('CLQ2'), Math.max(0, 8 - l3.length)), LC), q3 = out(cut('CL', LG, R3, l3.concat(l2.win), 4), LC), q4 = out(cut('CL', LG, RP, q3.win, 2), 'lost in Champions League play-off');
    c4.win.concat(q4.win).forEach(function (t) { won[t] = 'CL'; });
    var CL = get('CLLP').concat(c4.win, q4.win);
    // Europa League. Clubs beaten in Champions League qualifying drop in.
    var EL = get('ELLP').concat(c4.lose, q4.lose, q3.lose), need = Math.max(0, 36 - EL.length), po = get('ELPO').concat(c3.lose), eq2 = get('ELQ2');
    var e1 = out(cut('EL', LG, R1, get('ELQ1'), Math.max(0, 18 - eq2.length)), LE), e2 = out(cut('EL', LG, R2, eq2.concat(e1.win), 9), LE), ec = out(cut('EL', CH, R3, c2.lose, Math.floor(c2.lose.length / 2)), LE);
    var e3 = out(cut('EL', LG, R3, get('ELQ3').concat(e2.win, l2.lose), Math.max(0, 2 * need - po.length - ec.win.length)), LE), e4 = out(cut('EL', '', RP, po.concat(ec.win, e3.win), need), 'lost in Europa League play-off');
    e4.win.forEach(function (t) { won[t] = 'EL'; }); EL = EL.concat(e4.win);
    // Conference League. The Europa League play-off losers go straight to the league phase.
    var o1 = cut('CO', CH, R2, c1.lose, 5), o2 = cut('CO', CH, RP, o1.win.concat(ec.lose), 5), CO = e4.lose.concat(o2.win), w2 = Math.max(0, 36 - CO.length), late = get('COPO').concat(e3.lose), n3 = Math.max(0, 2 * w2 - late.length);
    var a1 = get('COQ1'), p1 = cut('CO', LG, R1, a1, Math.ceil(a1.length / 2)), p2 = cut('CO', LG, R2, get('COQ2').concat(e1.lose, p1.win), Math.max(0, 2 * n3 - e2.lose.length)), p3 = cut('CO', LG, R3, p2.win.concat(e2.lose), n3), p4 = cut('CO', LG, RP, late.concat(p3.win), w2);
    o2.win.concat(p4.win).forEach(function (t) { won[t] = 'CO'; }); CO = CO.concat(p4.win);
    // If the rules leave a gap (a country without enough clubs in the game), the strongest club left over fills it.
    var used = {}; CL.concat(EL, CO).forEach(function (t) { used[t] = 1; });
    var spare = clubs(0).filter(function (t) { return !used[t.id]; }).sort(function (a, b) { return b.rep - a.rep; });
    N.fill = 0; [CL, EL, CO].forEach(function (f) { while (f.length < 36 && spare.length) { var t = spare.shift(); f.push(t.id); if (!how[t.id]) how[t.id] = 'Best club left'; N.fill++; } });
    [['CL', CL], ['EL', EL], ['CO', CO]].forEach(function (x) { var H = {}; x[1].forEach(function (t) { H[t] = how[t] + (drop[t] ? ', ' + drop[t] : '') + (won[t] === x[0] ? ', won play-off' : ''); }); N[x[0]] = { teams: x[1], how: H }; });
    // Count every place a country had, even if the game has too few clubs to fill them; the missing ones earn a token point each.
    N.rank.forEach(function (c, i) { var A = access(i + 1), n = A.cl.length + 1 + A.el.length + A.co.length; if (!ent[c] || ent[c] >= n) return; pts[c] = (pts[c] || 0) + n - ent[c]; ent[c] = n; });
    N.entries = null; L.qual = Q; L.euEntered = ent; L.euQ = pts;
  }
  // Which places a country's clubs hold now: final after the season, otherwise as the table stands. Returns { by: {tid: entry}, ... }.
  S.euPlaces = function (c) {
    var L = F.L, N = decided(), by = {}, list, xt = S.extraNow().indexOf(c) >= 0, dom = N ? null : domestic(c, true);
    if (!L.coef) startCoef();
    list = N ? N.entries.filter(function (e) { return e.c === c; }) : allocate(c, accessRank(L.season + 1).indexOf(c) + 1, dom, xt, {});
    list.forEach(function (e) { by[e.t] = e; });
    return { by: by, list: list, final: !!N, extra: xt, openCup: dom && dom.openCup, openLc: dom && dom.openLc };
  };
  S.spots = function (c) { var L = F.L; if (!L.coef) startCoef(); return access(accessRank(L.season + (L.phase === 'resign' || L.phase === 'fa' ? 0 : 1)).indexOf(c) + 1).cl.filter(function (x) { return x === 'LP'; }).length + (S.extraNow().indexOf(c) >= 0 ? 1 : 0); };
  // Adds a club to a league that was started before the club existed in the game.
  function addClub(d) {
    var L = F.L, gap = L.season - S.startSeason, t = { id: L.teams.length, abbr: d.abbr, city: '', name: d.name, conf: d.conf, div: '', colors: d.colors, market: d.market, strategy: 'middle', seasons: [], titles: 0, confTitles: 0, budget: null, country: d.country, rep: d.rep, tier: d.tier, base: d.base, nat: d.nat, cl: 0 };
    L.teams.push(t);
    var have = {}; if (D.squads[t.abbr]) F.allPlayers().forEach(function (p) { if (p.real) have[p.name] = 1; });
    (D.squads[t.abbr] || '').split(';').forEach(function (ln) { var m = LINE.exec(ln); if (!m || m[6] || have[m[1]] || +m[3] + gap > 34) return; var p = F.makePlayer({ name: m[1], pos: m[2], age: +m[3] + gap, ovr: +m[4], pot: m[5] ? +m[5] : +m[4], tid: t.id, real: true, how: 'squad' }); newDeal(p, t, yearsFor(p)); });
    F.fillRoster(t.id); academy(t, 1); setBudgets(t, true); t.cash = 0;
    F.Staff.fill(t.id, d.coach, null);
    return t;
  }
  function addMissing(rows) { var L = F.L, have = {}, n = 0; L.teams.forEach(function (t) { have[t.abbr] = 1; }); rows.forEach(function (d) { if (!have[d.abbr]) { addClub(d); n++; } }); return n; }
  function addPyramid() {
    var n = addMissing(D.lower.map(function (r) { return teamRow(r, r[9]); }));
    // squads were built at opening-day strength for their level
    F.L.pyramid = true; if (n) coreNews('The full English pyramid joins the league: ' + n + ' new clubs down to the National League, plus the FA Cup and the League Cup, start next season.', 'league');
  }
  function addEurope() {
    var n = addMissing(D.euro2.map(function (r) { return teamRow(r, 0); }));
    F.L.euro2 = true; if (n) coreNews('The Europa League and the Conference League join the league: ' + n + ' more clubs from across Europe, plus the national cups of Spain, Italy, Germany and France, start next season.', 'league');
  }
  // ---------- Summer: loans end, contracts, promotion takes effect, new academy class ----------
  F.processResign = function () {
    var L = F.L;
    L.teams.forEach(function (t) { var m = L.moves && L.moves[t.id]; if (!m) return; t.tier -= m; t.conf = S.confName(t.country, t.tier); });
    if (!L.pyramid) addPyramid();
    if (!L.euro2) {
      addEurope(); abroad(); L.nextEuro = null;
      // A save from before this update, made after its season was already decided: carry over the extra places and the holders it announced.
      if (!L.coef) startCoef();
      if (!L.euExtra && L.uclSpots) L.euExtra = ORDER.filter(function (c) { return L.uclSpots[c] > (c === 'FRA' ? 3 : 4); });
      if (L.uclHolder == null && L.ucl) L.uclHolder = L.ucl.champion;
    }
    if (!L.nextEuro || L.nextEuro.season !== L.season) buildEntries(L.season);
    F.allPlayers().forEach(function (p) { if (p.loan == null) return; if (p.tid >= 0 && L.teams[p.loan]) { F.setTeam(p, p.loan); p.lastTid = p.loan; p.history.push({ season: L.season, tid: p.loan, how: 'loan ended' }); if (F.age(p) >= 21) p.res = false; } p.loan = null; });
    L.teams.forEach(function (t) {
      setBudgets(t, false);
      var inc = income(t), eid = S.euIn(t.id), u = 0;
      // European prize money: for taking part, per knockout round and for winning
      if (eid) { var PZ = { CL: [12, 8, 15], EL: [4, 2.5, 6], CO: [2, 1.2, 3] }[eid], EC = S.comp(eid); u = PZ[0]; EC.series.forEach(function (s) { if (s.hi === t.id || s.lo === t.id) u += PZ[1]; }); if (EC.champion === t.id) u += PZ[2]; }
      t.cash = Math.round(Math.max(0, F.clamp(t.cash * 0.5, 0, inc * 0.8) + inc + u * F.capScale() + (L.moves && L.moves[t.id] > 0 ? 12 : 0)) * 10) / 10;
      var rk = ranks(t.id), lvl = S.level(t);
      F.roster(t.id).forEach(function (p) {
        if (!p.contract) { newDeal(p, t, 1); return; }
        var left = p.contract.exp - L.season + 1, age = F.age(p), key = rk[p.id] <= 15 || (age <= 21 && p.pot >= lvl), big = p.ovr > lvl + 3.5 && age <= 29;
        if (p.res) { if (left <= 1) p.contract.exp = L.season + 2; return; }
        if (left > 2 || (left === 2 && !(key && p.ovr >= 82 && F.chance(0.4)))) return;
        var stay = F.chance(F.clamp((key ? 0.78 : age >= 31 ? 0.3 : 0.45) - (big ? 0.35 : 0) - (L.moves && L.moves[t.id] < 0 && p.ovr > lvl ? 0.3 : 0), 0.05, 0.95));
        if (left <= 0) stay = key && age >= 30 && F.chance(0.35);
        if (stay && F.payroll(t.id) <= t.budget * F.capScale() * 1.12) { newDeal(p, t, age >= 34 ? 1 : age >= 31 ? F.randInt(1, 2) : F.randInt(3, 5), 1.05); p.unsettled = false; p.history.push({ season: L.season, tid: t.id, how: 'new contract' }); if (p.ovr >= S.newsOvr) F.news(F.pdesc(p) + ' signs a new contract with ' + F.teamName(t.id) + ' to ' + (p.contract.exp + 1), 'extend', t.id, { pid: p.id }); return; }
        if (left <= 0) { F.setTeam(p, -1); p.contract = null; p.lastTid = t.id; p.ask = F.marketValue(p); p.history.push({ season: L.season, tid: -1, how: 'out of contract' }); if (p.ovr >= S.newsOvr) F.news(F.pdesc(p) + ' leaves ' + F.teamName(t.id) + ' as a free agent', 'release', t.id, { pid: p.id }); }
        else if (big || key) p.unsettled = true;
      });
      academy(t, t.tier === 0 || t.tier > 2 ? 1 : 2);
    });
    F.news('The summer transfer window is open.', 'league');
  };
  var corePre = F.startPreseason;
  F.startPreseason = function () { corePre(); F.L.finalTables = null; };
  var DETAIL = ['sh', 'sot', 'kp', 'tkl', 'ga', 'gs', 'yc', 'rc']; // dropped from lower-league seasons more than a year old
  F.endFA = function () {
    var L = F.L; loans(2);
    L.teams.forEach(function (t) { F.trimRoster(t.id); F.fillFromFA(t.id); });
    F.freeAgents().sort(function (a, b) { return b.ovr - a.ovr; }).forEach(function (p, i) { if (i <= S.faKeep && F.age(p) < 36) return; if (!p.real && !p.awards.length) delete L.players[p.id]; else if (F.age(p) >= 30 || p.ovr < 60) F.retire(p); });
    F.allPlayers().forEach(function (p) { if (p.tid === -3 && !p.hof && !p.awards.length && L.season - p.ret > 2 && !S.notable(F.careerTotals(p))) delete L.players[p.id]; });
    F._rv++;
    // keep saves small: zero stats are implied
    F.allPlayers().forEach(function (p) { for (var k in p.stats) { var s = p.stats[k]; for (var f in s) if (s[f] === 0 && f !== 'tid') delete s[f]; var y = parseInt(k, 10), cb = L.confBy && L.confBy[y]; if (y < L.season - 1 && cb && S.LEAGUES.indexOf(cb[s.tid]) < 0) DETAIL.forEach(function (z) { delete s[z]; }); } });
    var ws = L.tradeLog.filter(function (x) { return x.season === L.season && x.kind === 'transfer'; }), top = ws.slice().sort(function (a, b) { return b.fee - a.fee; })[0];
    if (top) F.news('Window closed: ' + ws.length + ' paid transfers worth ' + F.money(F.sum(ws, function (x) { return x.fee; })) + '. Biggest deal: ' + top.name + ' to ' + F.teamName(top.buyer) + ' for ' + F.money(top.fee) + '.', 'transfer', top.buyer, { pid: top.pid });
  };
  S.retireProb = function (age, ovr, fa) { var p = age <= 31 ? 0.002 : age === 32 ? 0.015 : age === 33 ? 0.05 : age === 34 ? 0.12 : age === 35 ? 0.24 : age === 36 ? 0.38 : age === 37 ? 0.52 : 0.68; if (ovr >= 84) p *= 0.45; else if (ovr >= 78) p *= 0.75; if (fa && age >= 30) p = Math.min(0.95, p * 2.2 + 0.12); return p; };
  S.hofScore = function (p, c) { var aw = p.awards.filter(function (a) { return /ballon|pots|yashin|all1/.test(a.key); }).length; return (c.g || 0) / 220 + (c.a || 0) / 260 + (c.cs || 0) / 260 + (c.gp || 0) / 900 + aw * 0.17; };
  S.notable = function (c) { return (c.gp || 0) > 180; };
  S.coachChance = function (p) { return p.pos === 'DM' || p.pos === 'CM' || p.pos === 'CB' ? 0.12 : 0.07; };

  // ---------- Summaries and records ----------
  function sn(n) { var a = n.split(' '), l = a[a.length - 1]; return a.length < 2 || l === 'Junior' || /-[a-z]/.test(l) ? n : l; }
  S.leaders = function (box, g) {
    var rows = Object.keys(box).map(function (pid) { return Object.assign({ pid: +pid }, box[pid]); }), out = [];
    rows.filter(function (b) { return b.g; }).sort(function (a, b) { return b.g - a.g || b.a - a.a; }).slice(0, 4).forEach(function (b) { out.push({ pid: b.pid, tid: b.tid, t: (b.g > 1 ? b.g + ' goals' : 'goal') + (b.a ? ', ' + (b.a > 1 ? b.a + ' assists' : 'assist') : '') }); });
    if (!out.length) { var m = rows.sort(function (a, b) { return b.rt - a.rt; })[0]; out.push({ pid: m.pid, tid: m.tid, t: (m.sv ? m.sv + ' saves, ' : '') + 'rated ' + m.rt.toFixed(1) }); }
    return out;
  };
  S.bigGame = function (b, g) {
    var t = F.L.teams[b.tid]; if (b.tid !== F.L.fav && (g.type === 'reg' ? t.tier >= 2 : t.tier === 0 && g.type !== 'cl')) return null;
    var opp = F.teamName(b.tid === g.home ? g.away : g.home);
    if (b.g >= 3) return b.name + ' (' + F.teamAbbr(b.tid) + ') scores ' + (b.g === 3 ? 'a hat-trick' : b.g + ' goals') + ' against ' + opp;
    if (b.sv >= 10) return b.name + ' (' + F.teamAbbr(b.tid) + ') makes ' + b.sv + ' saves against ' + opp;
    if (b.a >= 4) return b.name + ' (' + F.teamAbbr(b.tid) + ') has ' + b.a + ' assists against ' + opp;
    return null;
  };
  S.statLine = function (s) { var r = s.gp ? (s.rt / s.gp).toFixed(2) : '-'; return s.sv > (s.g || 0) + 5 ? s.gp + ' apps, ' + (s.cs || 0) + ' clean sheets, ' + s.sv + ' saves' : s.gp + ' apps, ' + (s.g || 0) + ' G, ' + (s.a || 0) + ' A, ' + r; };
  function f0(v) { return Math.round(v).toLocaleString(); }
  function top1(s) { var t = F.L.teams[s.tid]; return t && t.tier === 1; }
  S.seasonRecCats = [{ id: 'g', label: 'League goals', k: 'g', fmt: f0, min: top1 }, { id: 'a', label: 'League assists', k: 'a', fmt: f0, min: top1 }, { id: 'cs', label: 'Clean sheets (goalkeepers)', k: function (s) { return s.sv > 20 ? s.cs : 0; }, fmt: f0, min: top1 }, { id: 'sv', label: 'Saves', k: 'sv', fmt: f0, min: top1 }, { id: 'kp', label: 'Key passes', k: 'kp', fmt: f0, min: top1 }, { id: 'tkl', label: 'Tackles', k: 'tkl', fmt: f0, min: top1 }];
  S.realRecords = { g: { v: 50, name: 'Lionel Messi, Barcelona (2011-12)' }, a: { v: 21, name: 'Lionel Messi (2019-20) and Thomas Muller (2019-20)' } };
  S.realCareer = {}; S.realGame = {}; S.realTeam = { wins: { v: 33, name: 'Juventus (2013-14)' } };
  S.gameRecCats = [{ id: 'g', label: 'Goals', k: 'g' }, { id: 'a', label: 'Assists', k: 'a' }, { id: 'sv', label: 'Saves', k: 'sv' }, { id: 'sh', label: 'Shots', k: 'sh' }];
  S.countries = CC; S.ORDER = ORDER; S.GRP = GRP; S.sn = sn;

  // ---------- Newsroom wording and facts (core/story.js) ----------
  function inSeason() { var p = F.L.phase; return p === 'regular' || p === 'playoffs' || p === 'awards'; }
  function drop(c) { return CC[c].playoff ? 'bottom two go down, third from bottom plays off' : 'bottom three go down'; }
  function gdText(r) { var d = r.pf - r.pa; return (d > 0 ? '+' : '') + d; }
  function big5(id) { return S.comp(id).teams.filter(function (t) { return F.L.teams[t].tier; }).map(F.teamName).join(', '); }
  function stage(g) { return g.type === 'reg' ? g.lg : g.type === 'cup' ? CUP[g.cup].name + ', ' + S.cupRound(g.cup, g.round).toLowerCase() + (g.leg ? ' leg ' + g.leg : '') : EU[EUT[g.type]].name + (g.sid == null ? ' league phase' : ', ' + (g.round === 5 ? 'final' : S.playoffs.names[g.round - 1].toLowerCase()) + (g.leg ? ' leg ' + g.leg : '')); }
  function tieOf(g) { return S.euTie(g); }
  function tieText(s) {
    var gs = s.games.map(F.gameById), lose = s.winner === s.hi ? s.lo : s.hi, a = Math.max(s.wins[0], s.wins[1]), b = Math.min(s.wins[0], s.wins[1]);
    return F.teamName(s.winner) + ' beat ' + F.teamName(lose) + ' ' + a + '-' + b + ' on aggregate' + (s.so ? ', on penalties' : s.et ? ', after extra time' : '') + '\n' + gs.map(function (g) { return F.Story.h.gameLine(g); }).join('\n');
  }
  function pairings(round) { return F.L.ucl.series.filter(function (s) { return s.round === round; }).map(function (s) { return F.teamName(s.hi) + ' (' + F.ordinal(s.hiSeed) + ' in the league phase) v ' + F.teamName(s.lo) + ' (' + F.ordinal(s.loSeed) + ')'; }).join('\n'); }
  function cupTable() { return S.uclTable().map(function (r, i) { return (i + 1) + ' ' + F.teamName(r.tid) + ' ' + r.pts + ' pts (' + S.recText(r) + ', ' + gdText(r) + ')'; }).join('; ') + '\nThe top eight go straight to the round of 16, 9th to 24th meet in the knockout play-offs, and the rest are out.'; }
  // One Champions League story: round -1 is the league phase so far, 0 the finished league phase, 1 to 4 a knockout round, 5 the final.
  function cupStory(round, items) {
    var L = F.L, U = L.ucl, H = F.Story.h, name = round > 0 ? S.playoffs.names[round - 1] : 'league phase', st = F.standings(), ties = U.series.filter(function (s) { return s.round === round; });
    var tids = ties.length ? ties.reduce(function (a, s) { return a.concat([s.winner, s.hi, s.lo]); }, []) : S.uclTable().slice(0, 8).map(function (r) { return r.tid; });
    var out = { kind: 'Champions League', label: 'Champions League ' + (round === 5 ? 'final' : name.toLowerCase()) + ' ' + S.seasonLabel(L.season), tids: tids };
    var clubs2 = H.part('Clubs', tids.filter(function (t, i) { return tids.indexOf(t) === i; }).map(function (t) { return H.teamLine(t, st); }).join('\n'));
    if (round < 1) {
      var last = L.schedule.filter(function (g) { return g.type === 'cl' && g.sid == null && g.played; }), rd = last.length ? last[last.length - 1].rd : 0;
      out.prompt = H.header('Champions League story') + H.ask(round ? 'cupSoFar' : 'cupTable', { rd: rd }) + H.part('League phase table', cupTable()) + H.part('Matchday ' + rd + ' results', last.filter(function (g) { return g.rd === rd; }).map(function (g) { return H.gameLine(g); }).join('\n')) + (round ? '' : H.part('Knockout play-off ties', pairings(1)));
    } else if (round < 5) {
      out.prompt = H.header('Champions League story') + H.ask('cup', { round: name.toLowerCase() }) + H.part('Ties', ties.map(tieText).join('\n\n')) + clubs2 + H.part('Next: ' + S.playoffs.names[round].toLowerCase(), pairings(round + 1));
    } else {
      out.prompt = H.header('Champions League final story') + H.ask('finals') + H.part('The final', H.gameDetail(F.gameById(ties[0].games[0]))) + clubs2 + H.part('Route to the final', U.series.filter(function (s) { return s.round < 5 && (s.winner === ties[0].hi || s.winner === ties[0].lo); }).map(tieText).join('\n')) +
        H.part('Final league tables', S.story.standings(st)) + H.part('Other news (awards, promotion and relegation, managers)', H.newsBlock(items, H.DEALS));
    }
    return out;
  }
  S.story = {
    beat: 'European football', began: 'in August 2026 with real squads', after: 'the start of the 2026-27 season', game: 'match', homeFirst: true, close: 1, powerN: 25, wrapLabel: 'End of the league season', nextLabel: 'Champions League final still to play',
    marketKind: 'Transfers', marketOpens: 'transfer window opens',
    notes: ['Write like a European football correspondent: match, club, manager, table, clean sheet. Records read wins-draws-losses, scores list the home side first, and money is in euros.',
      'The match data gives the minute, scorer and assist for each goal, plus cards and penalties. Never describe how a goal was scored beyond that, and never invent chances or refereeing decisions.',
      'An outfield player\'s line ends with his average match rating out of 10. Use it to judge form, and quote it at most once or twice.'],
    ask: {
      preview: 'Write a season preview column as the {season} season begins across Europe. Cover the title favorite in each of the five leagues, a couple of sleepers, clubs in danger of going down, managers under pressure, the Champions League contenders, who could win the Europa League or Conference League, and bold predictions.',
      weekly: 'Write the weekly European column for {dates}. Lead with the biggest story of the week in any league, then move around the five leagues: key results, standout performances, injuries, managers sacked and any transfers.',
      weeklyEnd: ' Close with a short post-match quote or two from a manager or player involved in the week\'s top match.',
      race: ' The season is in its final weeks: say where the title, relegation and European qualification races stand.',
      deadline: ' The winter transfer window closed this week: grade the business done.',
      wrap: 'The league season is over, with only the Champions League final left to play. Write the column that closes it: each champion, who claimed the European places, who won the Europa League, the Conference League and the cups, who goes down, the best players of the season, and a look ahead to the final.',
      finals: 'Write the Champions League final story: how the match was won, the turning points, and what it means for the club. Include a short post-match press conference with the winning manager and the player of the match. Then wrap up the season: the main awards, promotion and relegation, and any managers who lost their jobs.',
      cup: 'Write the Champions League {round} story: how the big ties were decided over the two legs, the players who made the difference, and a look ahead to the next round. Include a short quote from the manager or star of the most dramatic tie.',
      cupTable: 'The Champions League league phase is over. Write the story: who finished on top, which big clubs fell short, who scraped through, and the knockout play-off ties to watch.',
      cupSoFar: 'Write a Champions League story after matchday {rd} of the league phase: the night\'s big results, who is flying, who is in trouble, and what the table means.',
      notebook: 'Write an end-of-season notebook: retirements (give the biggest names a proper send-off), managers leaving and arriving, and which of the new jobs look hardest.',
      faOpen: 'The summer transfer window has just opened. Write a column on contract renewals and the first business: who committed, who left for nothing, who looks unsettled, the early signings, and the clubs with the most to do.',
      fa: 'Write a transfer column covering this stretch of the window ({day}): the biggest deals, who overpaid, who found value, and the clubs that have won and lost the window so far. Include a quote from one of the biggest signings at his unveiling.',
      window: 'The summer transfer window has closed. Write the verdict: the deals that will shape the season, the best and worst business, the biggest net spenders and sellers, and any academy players worth watching. Include one quote from a manager about a new signing.',
      offseason: 'Write a summer notebook that pulls the transfer window together so far: the moves that matter most, the clubs setting up for a title run, the clubs that look weaker, and the questions still open.',
      power: 'Write a power rankings column on the top {n} clubs in Europe, one bullet each with a one- or two-sentence comment. Use the order given unless the results strongly argue otherwise.',
      recap: 'Write a match report with a short post-match press conference (a few quotes from each manager and the player of the match).',
      trade: 'Write a transfer reaction piece: grade the deal for the clubs involved, explain the thinking, say how the player fits his new team, and include a quote from the player and one from the {exec} or {coach} of the club that signed him.'
    },
    tag: stage,
    place: function (tid, st) {
      var t = F.L.teams[tid], r = st && st[tid], last = t.seasons[t.seasons.length - 1];
      if (inSeason() && t.tier && r && r.gp) return F.ordinal(S.table(t.conf).indexOf(tid) + 1) + ' in ' + t.conf + ', ' + r.pts + ' pts, ' + S.recText(r);
      return (t.tier ? t.conf : 'from outside the big five leagues') + (last && last.result ? ', last season ' + last.result : '');
    },
    standings: function (st) {
      if (!inSeason()) return '';
      var U = F.L.ucl, out = ORDER.map(function (c) { return CC[c].league + ' (top ' + S.spots(c) + ' reach the Champions League, ' + drop(c) + '): ' + (!S.table(CC[c].league).some(function (t) { return st[t].gp; }) ? 'not started yet' : S.table(CC[c].league).map(function (t, i) { var r = st[t]; return (i + 1) + ' ' + F.teamName(t) + ' ' + r.pts + ' (' + S.recText(r) + ', ' + gdText(r) + ')'; }).join('; ')); });
      out.push('Second divisions, top three: ' + ORDER.map(function (c) { return CC[c].second + ': ' + S.table(CC[c].second).slice(0, 3).map(function (t) { return F.teamName(t) + ' ' + st[t].pts; }).join(', '); }).join('; '));
      if (U && !U.round && S.uclTable()[0].gp) out.push('Champions League table: ' + cupTable());
      ['EL', 'CO'].forEach(function (id) {
        var C = S.comp(id); if (!C) return; var tb = S.euTable(id); if (!tb[0].gp) return;
        if (C.champion != null) out.push(EU[id].name + ': won by ' + F.teamName(C.champion) + '.');
        else if (C.round) out.push(EU[id].name + ', ' + (C.round === 5 ? 'final' : S.playoffs.names[C.round - 1].toLowerCase()) + ': ' + C.series.filter(function (s) { return s.round === C.round; }).map(function (s) { return F.teamName(s.hi) + ' v ' + F.teamName(s.lo); }).join(', '));
        else out.push(EU[id].name + ' table, top eight: ' + tb.slice(0, 8).map(function (r, i) { return (i + 1) + ' ' + F.teamName(r.tid) + ' ' + r.pts; }).join(', '));
      });
      var won = S.CUPS.filter(function (id) { return F.L.cups && F.L.cups[id] && F.L.cups[id].winner != null; }); if (won.length) out.push('Cups won: ' + won.map(function (id) { return CUP[id].name + ', ' + F.teamName(F.L.cups[id].winner); }).join('; '));
      return out.join('\n');
    },
    preview: function () {
      var L = F.L, up = L.moves ? L.teams.filter(function (t) { return L.moves[t.id] > 0; }) : [];
      return ORDER.map(function (c) { return CC[c].league + ', expected order: ' + clubs(1, c).sort(function (a, b) { return a.exp - b.exp; }).map(function (t, i) { var m = F.Staff.get(t.hc); return (i + 1) + ' ' + F.teamName(t.id) + (m ? ' (' + m.name + ')' : ''); }).join(', '); }).join('\n') +
        (up.length ? '\nPromoted this summer: ' + up.map(function (t) { return F.teamName(t.id); }).join(', ') : '') + '\nChampions League field: ' + L.ucl.teams.map(F.teamName).join(', ') + (L.eu ? '\nEuropa League clubs from the five leagues: ' + big5('EL') + '\nConference League clubs from the five leagues: ' + big5('CO') : '');
    },
    minor: function (g) { return g.type !== 'cl' && !(EUT[g.type] && g.round >= 4) && Math.min(F.L.teams[g.home].tier || 9, F.L.teams[g.away].tier || 9) >= 2; },
    gameWeight: function (g) { return g.type === 'cl' ? (g.sid != null ? 2.5 : 1) : EUT[g.type] ? (g.round === 5 ? 3 : (g.sid != null ? g.round * 0.4 : 0) - (g.type === 'co' ? 0.8 : 0.3) - (Math.min(F.L.teams[g.home].tier || 9, F.L.teams[g.away].tier || 9) > 1 ? 4 : 0)) : g.type === 'cup' ? (S.cupRound(g.cup, g.round) === 'Final' ? 3 : /Semi|Quarter/.test(S.cupRound(g.cup, g.round)) ? 1.5 : Math.min(F.L.teams[g.home].tier, F.L.teams[g.away].tier) > 1 ? -4 : 0.3) : F.L.teams[g.home].tier >= 2 ? -5 : 0; },
    weekScore: function (a) { return (a.g || 0) + (a.a || 0) * 0.7 + (a.cs || 0) * 0.3 + (a.rt / a.gp - 6.5) * a.gp * 0.8; },
    boxCols: [['Rating', 'rt'], ['Min', 'min'], ['G', 'g'], ['A', 'a'], ['Shots', 'sh'], ['Key passes', 'kp'], ['Tackles', 'tkl'], ['Saves', 'sv']].map(function (c) { return { t: c[0], f: function (b) { return b[c[1]] || 0; } }; }),
    detail: function (g) {
      var x = g.x; if (!x || !x.ev) return [];
      var P = F.L.players, nm = function (id) { return P[id] ? P[id].name : 'a player'; }, WHAT = { g: 'goal', p: 'penalty scored', pm: 'penalty missed', r: 'red card' };
      return ['Timeline: ' + (x.ev.filter(function (e) { return WHAT[e[2]]; }).map(function (e) { return e[0] + "' " + WHAT[e[2]] + ', ' + nm(e[3]) + ' (' + F.teamAbbr(e[1] ? g.away : g.home) + ')' + (e[2] === 'g' && e[4] ? ', assist ' + nm(e[4]) : ''); }).join('; ') || 'no goals or red cards'),
        'Match stats (home/away): possession ' + x.pos + '/' + (100 - x.pos) + ', shots ' + x.sh.join('/') + ', on target ' + x.sot.join('/') + ', expected goals ' + x.xg.join('/') + ', shape ' + x.form.join('/') + (g.so ? ', penalties ' + x.pens.join('/') : '')];
    },
    context: function (g) {
      var s = tieOf(g), t = stage(g) + (g.sid == null && g.rd ? ' matchday ' + g.rd : '') + ', ' + F.dateText(g.day, g.season) + '.';
      if (s && g.leg === 2) t += ' First leg: ' + F.Story.h.gameLine(F.gameById(s.games[0]), true) + '.' + (s.winner != null ? ' ' + F.teamName(s.winner) + ' go through ' + Math.max(s.wins[0], s.wins[1]) + '-' + Math.min(s.wins[0], s.wins[1]) + ' on aggregate' + (s.so ? ' and penalties' : '') + '.' : '');
      return t;
    },
    // A knockout round (or the league phase) that finished during this step gets its own story next to the weekly column.
    extra: function (b, items) { return F.L.ucl && F.L.ucl.round > b.cup ? cupStory(b.cup, items) : null; },
    roundStory: function (round, items) { return cupStory(5, items); },
    latest: function () {
      var U = F.L.ucl; if (!U || !inSeason()) return null;
      if (U.champion != null) return 'Champions League final story';
      if (U.round) return 'Champions League ' + (U.round === 1 ? 'league phase' : S.playoffs.names[U.round - 2].toLowerCase()) + ' story';
      return S.uclTable()[0].gp ? 'Champions League story' : null;
    },
    latestStory: function () { var L = F.L, U = L.ucl; return cupStory(U.champion != null ? 5 : U.round ? U.round - 1 : -1, L.news.filter(function (n) { return n.season === L.season && n.when === F.roundName(5); })); },
    room: function (t) { return t.cash; },
    marketExtra: function () { return F.Story.h.part('Unsettled players who could move', F.allPlayers().filter(function (p) { return p.unsettled && p.tid >= 0; }).sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 15).map(F.Story.h.playerLine).join('\n')); },
    windowStory: function (items) {
      var L = F.L, H = F.Story.h, all = L.tradeLog.filter(function (d) { return d.season === L.season; }), net = {};
      all.forEach(function (d) { if (d.kind !== 'transfer') return; net[d.buyer] = (net[d.buyer] || 0) - d.fee; net[d.seller] = (net[d.seller] || 0) + d.fee; });
      var o = Object.keys(net).sort(function (a, b) { return net[a] - net[b]; }), line = function (t) { return F.teamName(t) + ' ' + F.money(net[t]); };
      return { kind: 'Transfers', label: S.seasonLabel(L.season) + ' transfer window verdict', tids: o.slice(0, 8).map(Number),
        prompt: H.header('transfer window verdict') + H.ask('window') + H.part('Biggest deals of the summer', H.dealsBlock(all, 35)) + H.part('Net spend (negative means money spent)', o.slice(0, 10).map(line).join(', ')) + H.part('Biggest net sellers', o.slice(-8).reverse().map(line).join(', ')) + H.part('News', H.newsBlock(items, H.DEALS)) };
    },
    dealStory: function (d) {
      var L = F.L, H = F.Story.h, st = F.standings(), p = L.players[d.pid], g = GRP[d.pos];
      var rivals = F.active(d.buyer).filter(function (q) { return GRP[q.pos] === g && q.id !== d.pid; }).sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 5);
      var other = L.tradeLog.filter(function (x) { return x !== d && x.season === d.season && [x.buyer, x.seller].some(function (t) { return t === d.buyer || (d.seller >= 0 && t === d.seller); }); });
      return { kind: 'Transfer reaction', label: d.name + ' to ' + F.teamName(d.buyer), tids: [d.buyer, d.seller],
        prompt: H.header('transfer reaction') + H.ask('trade') + '\n\nThe deal (' + S.seasonLabel(d.season) + ', ' + d.when + '): ' + H.dealsBlock([d]) + '\nBuying club: ' + H.teamLine(d.buyer, st) + '\n' + (d.seller >= 0 ? 'Selling club: ' + H.teamLine(d.seller, st) : 'He was a free agent, so there is no selling club.') +
          H.part('The player now (his rating and club may have changed since)', p ? H.playerLine(p) : '') + H.part('Others who play in his area at the buying club', rivals.map(H.playerLine).join('\n')) + H.part('Other business by these clubs this season', H.dealsBlock(other, 12)) };
    }
  };
})(this.FO = this.FO || {});

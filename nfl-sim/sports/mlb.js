// MLB sport definition: rules, ratings, the 162-game schedule formula, minor leagues and the injured list,
// arbitration, and a plate-appearance-by-plate-appearance game simulator with pitch counts and bullpens.
(function (F) {
  'use strict';
  var D = F.MLB_DATA;
  var S = F.S = {
    id: 'mlb', short: 'MLB', name: 'MLB League Simulator', title: 'World Series', currency: '$',
    startSeason: 2026, startPhase: 'preseason', defaultNat: 'us', coachTitle: 'Manager', gmTitle: 'Head of baseball operations',
    startNote: 'The league opens on Opening Day 2026 with rosters as of the start of the 2026 season. Play the season, then run the draft, arbitration and free agency.',
    cap: { type: 'none', cap: 170, min: 0.78, growth: 0.04, resFree: 1.0 },
    newsOvr: 82, starOvr: 87, replOvr: 66, peakAge: 27, growth: 2.0, potPull: 0.12, devSd: 2.2,
    devCurve: [[18, 2.8], [20, 2.5], [22, 2.0], [24, 1.2], [26, 0.4], [28, -0.2], [30, -0.9], [32, -1.8], [34, -2.9], [36, -4.1], [39, -6]],
    rosterMax: 26, rosterMin: 26, minHealthy: 26, rotation: 20, starterBar: 76,
    rosterTarget: { C: 2, IF: 6, OF: 5, SP: 5, RP: 8 }, starters: { C: 1, IF: 4, OF: 4, SP: 5, RP: 4 },
    depthOvr: [66, 3, 58, 71], depthAge: [24, 32],
    upgradeSlot: 10, keepCore: 4, valueScale: 0.09, pickTop: 22, pickDecay: 8, pickFloor: 0, maxPkg: 5, tradeProspects: true, surplusW: 0.3,
    boxDays: 40, deadlineDay: 127, rookieAge: 22, draftAge: 19, maxYears: 12,
    faDays: ['November (free agency opens)', 'Winter Meetings', 'Mid-December', 'Late December', 'January', 'Early February', 'Spring training', 'Late spring'], faKeep: 130,
    coachStyles: ['analytics driven', 'old school', 'player developer', 'bullpen innovator', 'veteran motivator', 'small ball'],
    gmStyles: ['analytics', 'star chaser', 'draft-and-develop', 'win-now', 'patient builder'],
    lineType: 'moneyline', lineK: 0.13, hca: 0.17, lineSd: 1.8,
    otLoss: false, hofWait: 5
  };
  S.staffAge = D.staffAge;
  S.staffNat = function () { return F.rand() < 0.85 ? 'us' : 'latin'; };
  S.randNat = function () { var r = F.rand(); return r < 0.66 ? 'us' : r < 0.94 ? 'latin' : 'jp'; };
  S.teams = D.teams.map(function (t) { return { abbr: t[0], city: t[1], name: t[2], conf: t[3], div: t[4], colors: [t[5], t[6]], market: t[7], coach: t[8], gm: t[9], budget: t[10] }; });
  S.seasonLabel = function (y) { return String(y); };

  // ---------- Ratings ----------
  function isP(p) { return p.pos === 'SP' || p.pos === 'RP'; }
  function two(p) { return !isP(p) && p.r.stf >= 62; }
  S.attrNames = { con: 'Contact', pow: 'Power', eye: 'Plate discipline', spd: 'Speed', fld: 'Fielding', arm: 'Arm', stf: 'Stuff', ctl: 'Control', mov: 'Movement', sta: 'Stamina' };
  S.attrKeys = function (p) { return isP(p) ? ['stf', 'ctl', 'mov', 'sta'] : two(p) ? ['con', 'pow', 'eye', 'spd', 'stf', 'ctl', 'mov', 'sta'] : ['con', 'pow', 'eye', 'spd', 'fld', 'arm']; };
  var DW = { C: 0.30, SS: 0.30, CF: 0.26, '2B': 0.22, '3B': 0.20, RF: 0.16, LF: 0.12, '1B': 0.08, DH: 0 };
  function offOf(r) { return 0.34 * r.con + 0.34 * r.pow + 0.2 * r.eye + 0.12 * r.spd; }
  function defOf(pos, r) { return pos === 'C' ? 0.55 * r.fld + 0.45 * r.arm : 0.72 * r.fld + 0.28 * r.arm; }
  function hitOvr(pos, r) { var w = DW[pos] || 0; return offOf(r) * (1 - w) + defOf(pos, r) * w; }
  function pitOvr(pos, r) { return pos === 'RP' ? 0.44 * r.stf + 0.26 * r.ctl + 0.30 * r.mov : 0.36 * r.stf + 0.24 * r.ctl + 0.26 * r.mov + 0.14 * r.sta; }
  S.ovr = function (pos, r) {
    if (pos === 'SP' || pos === 'RP') return pitOvr(pos, r);
    var h = hitOvr(pos, r), p = pitOvr('SP', r);
    return p > 62 ? Math.max(h, p) + Math.max(0, Math.min(h, p) - 66) * 0.2 : h;
  };
  var FLD = { C: 2, SS: 5, CF: 4, '2B': 3, '3B': 2, RF: 0, LF: -3, '1B': -6, DH: -15 };
  var ARM = { C: 3, SS: 4, CF: 2, '2B': -2, '3B': 4, RF: 5, LF: -4, '1B': -6, DH: -12 };
  var SPD = { C: -12, '1B': -10, DH: -10, SS: 3, CF: 4, '2B': 1, '3B': -3, LF: -1, RF: -1 };
  var TAG = { P: { pow: 10, con: -3 }, C: { con: 9, pow: -3 }, E: { eye: 10 }, S: { spd: 14 }, G: { fld: 10 }, A: { arm: 10 }, K: { stf: 9 }, L: { ctl: 10 }, M: { mov: 9 }, D: { sta: 10 } };
  S.genRatings = function (pos, ovr, tags) {
    var r = {}, g = F.gauss;
    if (pos === 'SP' || pos === 'RP') {
      r.con = 24 + g(0, 4); r.pow = 24 + g(0, 4); r.eye = 24 + g(0, 4); r.spd = 40 + g(0, 8); r.fld = 50 + g(0, 8); r.arm = 60 + g(0, 8);
      r.stf = ovr + g(0, 4) + (pos === 'RP' ? 1 : 0); r.ctl = ovr + g(0, 4) - 1; r.mov = ovr + g(0, 4);
      r.sta = pos === 'SP' ? ovr + g(0, 5) : 38 + g(0, 6);
    } else {
      r.con = ovr + g(0, 4); r.pow = ovr + g(0, 4); r.eye = ovr + g(0, 4) - 1; r.spd = ovr - 4 + (SPD[pos] || 0) + g(0, 7);
      r.fld = ovr + (FLD[pos] || 0) + g(0, 4); r.arm = ovr + (ARM[pos] || 0) + g(0, 5);
      r.stf = 25 + g(0, 3); r.ctl = 25 + g(0, 3); r.mov = 25 + g(0, 3); r.sta = 25 + g(0, 3);
    }
    (tags || '').split('').forEach(function (t) { var a = TAG[t]; if (a) for (var k in a) r[k] += a[k]; });
    if ((tags || '').indexOf('W') >= 0) { r.stf = ovr - 6 + g(0, 2); r.ctl = ovr - 14; r.mov = ovr - 11; r.sta = ovr - 16; }
    return r;
  };
  S.ageAttrs = function (p, age) {
    var tw = (p.tags || '').indexOf('W') >= 0;
    if (!isP(p) && !tw) ['stf', 'ctl', 'mov', 'sta'].forEach(function (k) { p.r[k] = Math.min(p.r[k], 35); });
    if (isP(p)) ['con', 'pow', 'eye'].forEach(function (k) { p.r[k] = Math.min(p.r[k], 35); });
    if (age >= 29 && !isP(p)) p.r.spd -= F.randInt(0, 2);
  };
  S.posGroup = function (pos) { return pos === 'C' ? 'C' : pos === 'SP' ? 'SP' : pos === 'RP' ? 'RP' : (pos === 'LF' || pos === 'CF' || pos === 'RF' || pos === 'DH') ? 'OF' : 'IF'; };
  S.posGroupAward = function (pos) { return pos === 'LF' || pos === 'CF' || pos === 'RF' ? 'OF' : pos; };
  S.groupPos = function (g) { return g === 'IF' ? F.pick(['1B', '2B', '3B', 'SS']) : g === 'OF' ? F.pick(['LF', 'CF', 'RF']) : g; };
  // Team strength on the player-rating scale: lineup, rotation and bullpen.
  var HW = [0.13, 0.13, 0.12, 0.12, 0.11, 0.11, 0.1, 0.09, 0.09], SW = [0.24, 0.22, 0.2, 0.18, 0.16], RW = [0.25, 0.2, 0.17, 0.14, 0.12, 0.12];
  S.strength = function (ps) {
    var a = ps.filter(function (p) { return !p.res; });
    function top(list, w) { var o = list.map(function (p) { return p.ovr; }).sort(function (x, y) { return y - x; }), s = 0; for (var i = 0; i < w.length; i++) s += w[i] * (o[i] != null ? o[i] : 60); return s; }
    var hit = top(a.filter(function (p) { return !isP(p); }), HW);
    var sp = top(a.filter(function (p) { return p.pos === 'SP' || two(p); }), SW);
    var rp = top(a.filter(function (p) { return p.pos === 'RP'; }), RW);
    return 0.52 * hit + 0.33 * sp + 0.15 * rp;
  };

  // ---------- Money: no cap, team budgets, arbitration ----------
  var MV = [[66, 0], [70, 1.5], [74, 5], [78, 10], [82, 17], [86, 25], [90, 33], [94, 42], [98, 52]];
  S.marketValue = function (p, age) {
    var v = F.interp(MV, p.ovr);
    var af = age <= 29 ? 1 : age === 30 ? 0.97 : age === 31 ? 0.92 : age === 32 ? 0.86 : age === 33 ? 0.78 : age === 34 ? 0.68 : age === 35 ? 0.58 : 0.45;
    return v * af * (p.pos === 'RP' ? 0.6 : p.pos === 'SP' ? 1.05 : 1);
  };
  S.maxSalary = function () { return 60; };
  S.rookieDeal = function () { return null; };
  // Players with under six years of service stay under team control: pre-arbitration, then arbitration raises.
  S.control = function (p) {
    var svc = p.svc || 0;
    if (svc >= 6) return null;
    if (svc < 3) return { amt: F.minSalary(p) * (1 + svc * 0.04), how: 'pre-arbitration' };
    var f = svc === 3 ? 0.35 : svc === 4 ? 0.55 : 0.75;
    return { amt: Math.max(F.minSalary(p), F.marketValue(p) * f), how: 'arbitration' };
  };
  S.contractYears = function (p) {
    var age = F.age(p), y;
    if (p.ovr >= 90 && age <= 30) y = F.randInt(8, 12);
    else if (p.ovr >= 85 && age <= 31) y = F.randInt(5, 8);
    else if (p.ovr >= 80 && age <= 32) y = F.randInt(3, 5);
    else if (age >= 34) y = 1;
    else y = F.randInt(1, 3);
    if (p.pos === 'RP') y = Math.min(y, 3);
    if (p.ovr < S.replOvr + 3) y = 1;
    return Math.max(1, Math.min(y, 40 - age, S.maxYears));
  };

  // ---------- Minor leagues and the injured list ----------
  var MINORS = 32;
  function grpCount(list) { var c = {}; list.forEach(function (p) { var g = S.posGroup(p.pos); c[g] = (c[g] || 0) + 1; }); return c; }
  function bestReserve(tid, gr) {
    return F.roster(tid).filter(function (p) { return p.res && !p.ir && !p.inj && F.age(p) >= 20 && p.ovr >= 56 && (!gr || S.posGroup(p.pos) === gr); })
      .sort(function (a, b) { return b.ovr - a.ovr; })[0];
  }
  function callUp(p, why) {
    var L = F.L;
    p.res = false; p.ir = false;
    if (!p.contract || p.contract.exp < L.season) p.contract = { amt: Math.round(F.minSalary(p) * 100) / 100, exp: L.season, sy: L.season, yrs: 1 };
    p.history.push({ season: L.season, tid: p.tid, how: why || 'called up' });
    if (!p.debut && (p.pot >= 82 || p.ovr >= 76)) F.news(F.teamName(p.tid) + ' call up ' + (p.pot >= 85 ? 'top prospect ' : '') + F.pdesc(p) + ', age ' + F.age(p), 'player', p.tid, { pid: p.id });
    p.debut = true;
  }
  function demote(p) {
    if (F.age(p) >= 29 && p.ovr < 74 && (!p.contract || p.contract.amt <= 2.5 * F.capScale())) F.release(p, 'designated for assignment');
    else p.res = true;
  }
  function keepScore(p) { return p.ovr + (p.contract ? Math.min(6, p.contract.amt / 4) : 0); }
  function manage(tid, pre) {
    F.roster(tid).forEach(function (p) {
      if (!p.res && p.inj && p.inj.days > 7) { p.res = true; p.ir = true; }
      else if (p.ir && !p.inj) { p.ir = false; p.res = false; if (!p.contract || p.contract.exp < F.L.season) p.contract = { amt: Math.round(F.minSalary(p) * 100) / 100, exp: F.L.season, sy: F.L.season, yrs: 1 }; }
    });
    var act = F.active(tid), guard = 0;
    while (act.length > S.rosterMax && guard++ < 25) {
      var cnt = grpCount(act);
      var over = Object.keys(S.rosterTarget).sort(function (a, b) { return ((cnt[b] || 0) - S.rosterTarget[b]) - ((cnt[a] || 0) - S.rosterTarget[a]); })[0];
      var cand = act.filter(function (p) { return S.posGroup(p.pos) === over; }).sort(function (a, b) { return keepScore(a) - keepScore(b); })[0];
      demote(cand);
      act = F.active(tid);
    }
    guard = 0;
    while (F.active(tid).length < S.rosterMax && guard++ < 25) {
      var c2 = grpCount(F.active(tid).filter(function (p) { return !p.inj; }));
      var need = Object.keys(S.rosterTarget).sort(function (a, b) { return ((c2[a] || 0) - S.rosterTarget[a]) - ((c2[b] || 0) - S.rosterTarget[b]); })[0];
      var r = bestReserve(tid, need) || (need === 'SP' && bestReserve(tid, 'RP')) || (need === 'RP' && bestReserve(tid, 'SP'));
      if (r) { callUp(r); continue; }
      var pool = F.freeAgents().filter(function (p) { return F.age(p) < 38; });
      var fa = pool.filter(function (p) { return S.posGroup(p.pos) === need; }).sort(function (a, b) { return b.ovr - a.ovr; })[0] || bestReserve(tid, null) || pool.sort(function (a, b) { return b.ovr - a.ovr; })[0];
      if (!fa) break;
      if (fa.tid === -1) F.sign(fa, tid, F.minSalary(fa), 1, 'signed'); else callUp(fa);
    }
    // Promote prospects who have clearly outgrown someone on the big-league roster
    var swaps = pre ? 6 : 1, gapMin = pre ? 1 : 3;
    for (var i = 0; i < swaps; i++) {
      var best = null, worst = null, gap = gapMin;
      Object.keys(S.rosterTarget).forEach(function (gr) {
        var rr = bestReserve(tid, gr); if (!rr) return;
        var w = F.active(tid).filter(function (p) { return S.posGroup(p.pos) === gr && !p.inj; }).sort(function (a, b) { return a.ovr - b.ovr; })[0];
        if (w && rr.ovr - w.ovr > gap) { gap = rr.ovr - w.ovr; best = rr; worst = w; }
      });
      if (!best) break;
      callUp(best); demote(worst);
    }
  }
  S.manageRoster = function (tid) { manage(tid, false); };
  S.reserveRookie = function (p) { p.contract = null; return true; };
  S.toReserve = function (p) { return F.age(p) <= 27 || !p.contract || p.contract.amt <= 3 * F.capScale(); };
  S.promote = function (tid) { manage(tid, false); return true; };
  S.promoteAll = function () {
    var L = F.L;
    L.teams.forEach(function (t) {
      t.rot = 0;
      var res = F.roster(t.id).filter(function (p) { return p.res && !p.ir; });
      res.forEach(function (p) {
        var age = F.age(p), signed = p.contract && p.contract.exp >= L.season;
        if (!signed && ((age >= 26 && p.pot < 72) || age >= 29)) { F.setTeam(p, -1); p.res = false; p.contract = null; p.ask = F.minSalary(p); }
      });
      res = F.roster(t.id).filter(function (p) { return p.res && !p.ir && !(p.contract && p.contract.exp >= L.season && p.contract.amt > S.cap.resFree * F.capScale()); })
        .sort(function (a, b) { return (b.pot + b.ovr) - (a.pot + a.ovr); });
      res.slice(MINORS).forEach(function (p) { F.setTeam(p, -1); p.res = false; p.contract = null; p.ask = F.minSalary(p); });
      manage(t.id, true);
    });
    F.allPlayers().forEach(function (p) {
      if (p.tid < 0 || p.res) return;
      p.svc = (p.svc || 0) + 1;
      if (!p.contract || p.contract.exp < L.season) p.contract = { amt: Math.round(F.minSalary(p) * 100) / 100, exp: L.season, sy: L.season, yrs: 1 };
    });
  };

  // ---------- League setup ----------
  var INJ_H = ['hamstring strain', 'oblique strain', 'wrist sprain', 'fractured hand', 'concussion', 'knee sprain', 'back tightness', 'shoulder strain', 'ankle sprain', 'calf strain'];
  var INJ_P = ['shoulder inflammation', 'elbow inflammation', 'forearm strain', 'lat strain', 'blister', 'oblique strain', 'rotator cuff strain', 'hamstring strain'];
  S.loadRosters = function (L) {
    L.teams.forEach(function (t) {
      (D.rosters[t.abbr] || []).forEach(function (line) {
        var a = line.split('|'), age = +a[2], amt = +a[4], yrs = +a[5], tags = a[6] || '';
        var svc = a[7] != null && a[7] !== '' ? +a[7] : (yrs === 1 && amt < 2 ? Math.min(2, Math.max(0, age - 23)) : 6);
        var p = F.makePlayer({ name: a[0], pos: a[1], age: age, ovr: +a[3], tid: t.id, amt: amt, exp: L.season - 1 + yrs, real: true, tags: tags, yrs: Math.max(0, age - 23) });
        p.svc = svc + 1; p.vet = svc >= 1; p.debut = true;
        if (tags.indexOf('Y') >= 0) p.inj = { days: F.randInt(90, 150), type: isP(p) ? 'elbow surgery recovery' : 'injury recovery' };
        else if (tags.indexOf('X') >= 0) p.inj = { days: F.randInt(20, 50), type: isP(p) ? F.pick(INJ_P) : F.pick(INJ_H) };
        if (tags.indexOf('R') >= 0) { p.res = true; if (p.inj) p.ir = true; }
      });
    });
  };
  S.genFreeAgents = function () {
    for (var i = 0; i < 90; i++) {
      var pos = F.pick(['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'SP', 'SP', 'SP', 'RP', 'RP', 'RP', 'RP']), age = F.randInt(26, 35), nat = S.randNat();
      var p = F.makePlayer({ name: F.randName(nat), nat: nat, pos: pos, age: age, ovr: Math.round(F.clamp(F.gauss(67, 3.5), 58, 74)), tid: -1 });
      p.vet = true; p.svc = 6; p.ask = F.marketValue(p);
    }
  };
  var COLLEGES = ['LSU', 'Vanderbilt', 'Florida', 'Wake Forest', 'Tennessee', 'Arkansas', 'Texas', 'TCU', 'Stanford', 'UCLA', 'Oregon State', 'Virginia', 'Miami', 'Georgia Tech',
    'Mississippi State', 'Ole Miss', 'Clemson', 'NC State', 'Florida State', 'Texas A&M', 'Arizona', 'Oklahoma State', 'Kentucky', 'Duke', 'Georgia', 'Auburn', 'Louisville', 'Coastal Carolina'];
  var HS = ['IMG Academy (FL)', 'Lakewood HS (CA)', 'Corona HS (CA)', 'Harvard-Westlake (CA)', 'Bishop Gorman (NV)', 'Parkview HS (GA)', 'Mountain Ridge HS (AZ)', 'Barbe HS (LA)',
    'Jesuit HS (FL)', 'Puerto Rico Baseball Academy', 'Brophy Prep (AZ)', 'Owasso HS (OK)', 'Cypress Ranch HS (TX)', 'Archbishop Mitty (CA)', 'Westminster Christian (FL)', 'Blessed Trinity (GA)'];
  S.genProspect = function (i) {
    var top = Math.max(0, 1 - i / 160), college = F.chance(0.58);
    var age = college ? F.pick([20, 21, 21, 22]) : 18;
    var ovr = Math.round(F.clamp(college ? F.gauss(52 + top * 9, 4) : F.gauss(44 + top * 8, 4), 38, 70));
    var pot = Math.round(F.clamp(ovr + (college ? F.gauss(12 + top * 10, 5) : F.gauss(22 + top * 12, 6)), ovr + 2, 95));
    var pos = F.chance(0.5) ? (F.chance(0.85) ? 'SP' : 'RP') : F.pick(['SS', 'SS', 'SS', 'CF', 'CF', 'C', 'C', '3B', '3B', '2B', 'RF', 'RF', 'LF', '1B', '1B']);
    return { pos: pos, age: age, ovr: ovr, pot: pot, nat: 'us', college: college ? F.pick(COLLEGES) : F.pick(HS) };
  };
  S.afterCreate = function (L) {
    L.teams.forEach(function (t) {
      (D.prospects[t.abbr] || []).forEach(function (line) {
        var a = line.split('|');
        var p = F.makePlayer({ name: a[0], pos: a[1], age: +a[2], ovr: +a[3], pot: +a[4], tid: t.id, real: true, how: 'prospect' });
        p.res = true; p.contract = null; p.svc = 0;
      });
      for (var i = 0; i < 16; i++) {
        var nat = S.randNat(), pos = F.pick(['C', '1B', '2B', '3B', 'SS', 'SS', 'LF', 'CF', 'RF', 'SP', 'SP', 'SP', 'SP', 'RP', 'RP', 'RP']), age = F.randInt(19, 25);
        var ovr = Math.round(F.clamp(F.gauss(56 + (age - 19) * 1.2, 4.5), 44, 69));
        var mp = F.makePlayer({ name: F.randName(nat), nat: nat, pos: pos, age: age, ovr: ovr, pot: Math.round(F.clamp(ovr + F.gauss(12 - (age - 19), 6), ovr + 1, 88)), tid: t.id, how: 'minors' });
        mp.res = true; mp.contract = null; mp.svc = 0;
      }
      manage(t.id, false);
      t.rot = 0;
    });
    F.makeSchedule();
    F.genClass(L.season + 1);
  };

  // ---------- Schedule: 162 games in series (13 vs division, 6-7 vs the rest of the league, 46 interleague) ----------
  S.seasonStart = function (y) { return [y, 3, 26]; };
  S.scheduleOpts = function () { return { days: 186, breaks: [[112, 4]], noise: 0.25 }; };
  S.matchups = function (season) {
    var L = F.L, units = [], ab = {}, byDiv = {};
    L.teams.forEach(function (t) { ab[t.abbr] = t.id; (byDiv[t.conf + t.div] || (byDiv[t.conf + t.div] = [])).push(t.id); });
    function series(h, a, n) { var gs = []; for (var i = 0; i < n; i++) gs.push([h, a]); units.push({ t: [h, a], games: gs }); }
    var divPairs = [];
    Object.keys(byDiv).forEach(function (k) { var tm = byDiv[k]; for (var a = 0; a < tm.length; a++) for (var b = a + 1; b < tm.length; b++) divPairs.push([tm[a], tm[b]]); });
    F.orientOdd(divPairs).forEach(function (e) { series(e[0], e[1], 4); series(e[1], e[0], 3); series(e[0], e[1], 3); series(e[1], e[0], 3); });
    var seven = [], DV = ['East', 'Central', 'West'];
    ['AL', 'NL'].forEach(function (lg) {
      for (var i = 0; i < 3; i++) for (var j = i + 1; j < 3; j++) {
        var A = byDiv[lg + DV[i]], B = byDiv[lg + DV[j]], k = (season + i + j) % 5;
        A.forEach(function (a, ia) {
          B.forEach(function (b, ib) {
            var d = (ib - ia - k + 10) % 5;
            if (d === 0 || d === 1) seven.push([a, b]); else { series(a, b, 3); series(b, a, 3); }
          });
        });
      }
    });
    F.orientOdd(seven).forEach(function (e) { series(e[0], e[1], 4); series(e[1], e[0], 3); });
    var rival = {}; D.rivals.forEach(function (r) { rival[ab[r[0]]] = ab[r[1]]; rival[ab[r[1]]] = ab[r[0]]; });
    var inter = [];
    L.teams.forEach(function (a) {
      L.teams.forEach(function (b) {
        if (a.conf !== 'AL' || b.conf !== 'NL') return;
        if (rival[a.id] === b.id) { series(a.id, b.id, 2); series(b.id, a.id, 2); } else inter.push([a.id, b.id]);
      });
    });
    F.orientOdd(inter).forEach(function (e) { series(e[0], e[1], 3); });
    return units;
  };

  // ---------- Game simulation ----------
  var C0 = 75, BK = 0.222, BBB = 0.071, BHR = 0.0245, BABIP = 0.279, HOME = 1.03, DEF0 = 76;
  var use = {}, lastStart = {}, useL = null; // recent workloads; belong to one league at a time
  function dkey(g) { return g.season * 400 + g.day; }
  function pitchedOn(pid, dk) { var u = use[pid]; if (!u) return null; for (var i = u.length - 1; i >= 0; i--) if (u[i][0] === dk) return u[i][1]; return null; }
  function relAvail(p, dk) {
    if (pitchedOn(p.id, dk) != null) return false;
    var y = pitchedOn(p.id, dk - 1), y2 = pitchedOn(p.id, dk - 2), y3 = pitchedOn(p.id, dk - 3);
    if (y != null && y2 != null) return false;
    if (y != null && y > 25) return false;
    if ((y || 0) + (y2 || 0) + (y3 || 0) > 50) return false;
    var ls = lastStart[p.id]; if (ls != null && dk - ls < 3) return false;
    return true;
  }
  function defAt(p, pos) {
    var nat = p.pos, d = defOf(pos, p.r);
    if (nat === pos) return d;
    if (pos === 'C') return d - 35;
    if (nat === 'DH') return d - (pos === '1B' ? 6 : 18);
    if (pos === '1B') return d - 3;
    var inf = { '1B': 1, '2B': 1, '3B': 1, SS: 1 }, of = { LF: 1, CF: 1, RF: 1 };
    if (inf[nat] && inf[pos]) return d - (nat === 'SS' ? 2 : pos === 'SS' ? 10 : 5);
    if (of[nat] && of[pos]) return d - (nat === 'CF' ? 1 : pos === 'CF' ? 9 : 3);
    return d - (nat === 'C' ? 15 : 12);
  }
  var POS = ['C', 'SS', 'CF', '2B', '3B', 'RF', 'LF', '1B'], DEFW = { C: 1, SS: 1.4, CF: 1.3, '2B': 1.1, '3B': 1, RF: 0.8, LF: 0.7, '1B': 0.5 };
  function side(tid, po, dk, idx) {
    var t = F.L.teams[tid], act = F.active(tid), ok = act.filter(function (p) { return !p.inj; });
    var hitters = ok.filter(function (p) { return !isP(p); });
    if (hitters.length < 9) hitters = hitters.concat(F.roster(tid).filter(function (p) { return p.res && !p.inj && !isP(p); }).sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 9 - hitters.length));
    if (hitters.length < 9) hitters = hitters.concat(ok.filter(isP).slice(0, 9 - hitters.length));
    var rest = {};
    if (!po) hitters.forEach(function (p) { if (F.rand() < (p.pos === 'C' ? 0.16 : F.age(p) >= 35 ? 0.08 : 0.04)) rest[p.id] = 1; });
    var spot = {}, taken = {};
    function val(p, pos) { return offOf(p.r) + (defAt(p, pos) - 70) * (DW[pos] || 0) * 1.6; }
    function pool(allowRest) { return hitters.filter(function (p) { return !taken[p.id] && (allowRest || !rest[p.id]); }); }
    POS.forEach(function (pos) {
      var c = pool(false).filter(function (p) { return p.pos === pos; }).sort(function (a, b) { return val(b, pos) - val(a, pos); })[0];
      if (c) { spot[pos] = c; taken[c.id] = 1; }
    });
    POS.forEach(function (pos) {
      if (spot[pos]) return;
      var c = pool(false).sort(function (a, b) { return val(b, pos) - val(a, pos); })[0] || pool(true).sort(function (a, b) { return val(b, pos) - val(a, pos); })[0];
      if (c) { spot[pos] = c; taken[c.id] = 1; }
    });
    var dh = pool(false).sort(function (a, b) { return offOf(b.r) - offOf(a.r); })[0] || pool(true).sort(function (a, b) { return offOf(b.r) - offOf(a.r); })[0];
    var nine = POS.filter(function (pos) { return spot[pos]; }).map(function (pos) { return { p: spot[pos], pos: pos }; });
    if (dh) nine.push({ p: dh, pos: 'DH' });
    var dsum = 0, dw = 0;
    nine.forEach(function (x) { if (x.pos !== 'DH') { dsum += defAt(x.p, x.pos) * DEFW[x.pos]; dw += DEFW[x.pos]; } });
    nine.sort(function (a, b) { return offOf(b.p.r) - offOf(a.p.r); });
    var order = nine.length >= 2 ? [nine[1], nine[0]].concat(nine.slice(2)) : nine;
    var pit = ok.filter(function (p) { return isP(p) || two(p); });
    var sps = pit.filter(function (p) { return p.pos === 'SP' || two(p); }).sort(function (a, b) { return b.ovr - a.ovr; });
    var rotN = po ? 4 : 5, rot = sps.slice(0, rotN);
    var rps = pit.filter(function (p) { return p.pos === 'RP'; }).sort(function (a, b) { return b.ovr - a.ovr; });
    var pen = rps.concat(sps.slice(rotN));
    var start = null, minRest = po ? 4 : 5;
    t.rot = t.rot || 0;
    for (var k = 0; k < rot.length && !start; k++) {
      var c = rot[(t.rot + k) % rot.length], ls = lastStart[c.id];
      if (ls == null || dk - ls >= minRest) { start = c; t.rot = (t.rot + k + 1) % rot.length; }
    }
    if (!start) {
      var cands = rot.concat(pen).filter(function (p) { return pitchedOn(p.id, dk - 1) == null; });
      start = cands.sort(function (a, b) { return (lastStart[a.id] || -1e9) - (lastStart[b.id] || -1e9); })[0] || rot[0] || pen[0] || act[0];
    }
    pen = pen.filter(function (p) { return p !== start; });
    var cArm = spot.C ? spot.C.r.arm : 60;
    return { i: idx, tid: tid, order: order, bo: 0, def: dw ? dsum / dw : 70, carm: cArm, sp: start, pen: pen, closer: rps[0] && rps[0] !== start ? rps[0] : null,
      setup: rps.slice(1, 3).filter(function (p) { return p !== start; }), staff: [], cur: null, usedIds: {} };
  }
  S.simGame = function (g) {
    if (useL !== F.L) { useL = F.L; use = {}; lastStart = {}; }
    var L = F.L, po = g.type === 'po', dk = dkey(g);
    var T = [side(g.home, po, dk, 0), side(g.away, po, dk, 1)];
    var box = {}, score = [0, 0], ls = [[], []], errs = [0, 0], wCand = [null, null], lCand = [null, null];
    var coors = !g.neutral && L.teams[g.home].abbr === 'COL';
    function line(p, X, pos) { return box[p.id] || (box[p.id] = { tid: X.tid, name: p.name, pos: pos, gp: 1 }); }
    T.forEach(function (X) {
      X.order.forEach(function (o, k) {
        var b = line(o.p, X, o.pos); b.ord = String(k + 1);
        b.pa = 0; b.ab = 0; b.r = 0; b.h = 0; b.d = 0; b.t = 0; b.hr = 0; b.rbi = 0; b.bb = 0; b.so = 0; b.sb = 0; b.cs = 0; b.hbp = 0; b.sf = 0;
      });
    });
    function lead(X) { return score[X.i] - score[1 - X.i]; }
    function enter(X, p, role) {
      var b = line(p, X, isP(p) ? p.pos : 'P');
      if (b.app == null) { b.app = 1; b.gs = 0; b.w = 0; b.l = 0; b.sv = 0; b.hld = 0; b.outs = 0; b.ph = 0; b.pr = 0; b.er = 0; b.pbb = 0; b.pk = 0; b.phr = 0; b.bf = 0; b.np = 0; }
      b.pord = String(X.staff.length + 1);
      var lim;
      if (role === 'SP') { lim = isP(p) && p.pos === 'RP' ? 35 : F.clamp(F.gauss(91 + (p.r.sta - 75) * 0.7 - (F.age(p) <= 23 ? 5 : 0) - (two(p) ? 14 : 0), 7), 55, 115); b.gs = 1; }
      else if (role === 'long') lim = F.gauss(48, 8);
      else if (role === 'hi') lim = F.gauss(25, 4);
      else lim = F.gauss(30, 5);
      var ps = { p: p, b: b, role: role, start: role === 'SP', lim: lim, inn: 0, entryLead: lead(X), exitLead: null };
      if (X.cur) X.cur.exitLead = lead(X);
      X.staff.push(ps); X.cur = ps; X.usedIds[p.id] = 1;
      return ps;
    }
    function pickRel(X, inning) {
      var av = X.pen.filter(function (p) { return !X.usedIds[p.id] && relAvail(p, dk); });
      if (!av.length) {
        // Bullpen is gassed: anyone who has not pitched today, then a position player
        var tired = X.pen.filter(function (p) { return !X.usedIds[p.id] && pitchedOn(p.id, dk) == null; }).sort(function (a, b) { return (pitchedOn(a.id, dk - 1) || 0) - (pitchedOn(b.id, dk - 1) || 0); });
        if (tired.length) return [tired[0], 'mid'];
        if (X.cur && X.cur.b.np < 110) return null;
        var pp = X.order.map(function (o) { return o.p; }).filter(function (p) { return !X.usedIds[p.id]; }).sort(function (a, b) { return a.ovr - b.ovr; })[0];
        return pp ? [pp, 'long'] : null;
      }
      var ld = lead(X), save = ld >= 1 && ld <= 3, tight = ld >= -1 && ld <= 3;
      var cl = X.closer && av.indexOf(X.closer) >= 0 ? X.closer : null;
      var su = X.setup.filter(function (p) { return av.indexOf(p) >= 0; });
      if (inning >= 9 && (save || (ld === 0 && (X.i === 0 || inning >= 10)))) { if (cl) return [cl, 'hi']; if (su[0]) return [su[0], 'hi']; }
      if (inning >= 7 && tight && su.length) return [su[0], 'hi'];
      if (inning >= 8 && save && cl) return [cl, 'hi'];
      var mid = av.filter(function (p) { return p !== X.closer && X.setup.indexOf(p) < 0; });
      if (!mid.length) mid = av;
      mid.sort(function (a, b) { return Math.abs(ld) >= 5 ? a.ovr - b.ovr : b.ovr - a.ovr; });
      var pk = mid[Math.min(mid.length - 1, Math.floor(F.rand() * Math.min(3, mid.length)))];
      return [pk, pk.pos === 'SP' || pk.r.sta >= 55 ? 'long' : 'mid'];
    }
    function needPull(X, atStart, inning) {
      var c = X.cur, b = c.b;
      if (c.start) {
        if (b.np >= c.lim) return true;
        if (b.pr >= 6) return true;
        if (atStart && b.pr >= 4 && b.np >= 55) return true;
        if (!atStart && (b.np >= c.lim + 6 || (c.inn >= 4 && b.np > 50))) return true;
        return false;
      }
      if (atStart) return (b.outs >= 3 && (c.role !== 'long' || b.np >= c.lim * 0.7)) || b.np >= c.lim;
      return b.np >= c.lim + 14 || c.inn >= 3;
    }
    function maybeChange(X, atStart, inning) {
      if (!needPull(X, atStart, inning)) return;
      var r = pickRel(X, inning);
      if (r) enter(X, r[0], r[1]);
    }
    function fatigue(c) {
      var f = Math.min(10, Math.max(0, c.b.np - c.lim) * 0.25);
      if (c.start) { if (c.b.bf >= 18) f += 1.5; if (c.b.bf >= 26) f += 2; }
      return f;
    }
    function pa(bt, X, Dt) {
      var c = Dt.cur, q = c.p.r, r = bt.r, f = fatigue(c), real = isP(c.p) || two(c.p);
      var stf = real ? q.stf - f : 30, ctl = real ? q.ctl - f : 35, mov = real ? q.mov - f : 30;
      var hm = X.i === 0 ? HOME : 1;
      var K = BK * Math.exp((stf - 79) / 44 - (r.con - 74) / 36) / hm;
      var BB = BBB * Math.exp((r.eye - 74) / 32 - (ctl - 75) / 36) * hm;
      var HR = BHR * Math.exp((r.pow - 77) / 25 - (mov - 76) / 46) * (coors ? 1.18 : 1) * hm;
      K = Math.min(K, 0.5); BB = Math.min(BB, 0.25); HR = Math.min(HR, 0.15);
      var HBP = 0.011, x = F.rand();
      if (x < K) return 'K'; x -= K;
      if (x < BB) return 'BB'; x -= BB;
      if (x < HBP) return 'HBP'; x -= HBP;
      if (x < HR) return 'HR';
      var babip = (BABIP + (r.con - 74) * 0.0010 + (r.spd - 70) * 0.0005 - (Dt.def - DEF0) * 0.0010 - (mov - 76) * 0.0004 + (coors ? 0.025 : 0)) * hm;
      if (F.rand() < babip) {
        var p3 = 0.017 * Math.exp((r.spd - C0) / 10) * (coors ? 1.4 : 1), p2 = 0.225 + (r.pow - C0) * 0.003 + (r.spd - C0) * 0.001, y = F.rand();
        return y < p3 ? '3B' : y < p3 + p2 ? '2B' : '1B';
      }
      if (F.rand() < 0.016) return 'E';
      return F.rand() < 0.45 ? 'GO' : 'FO';
    }
    var NP = { K: 4.7, BB: 5.6, HBP: 3.2, HR: 3.1, '1B': 3.0, '2B': 3.0, '3B': 3.0, E: 3.1, GO: 3.2, FO: 3.2 };
    var gameOver = false;
    function half(inning, bi) {
      var di = 1 - bi, B = T[bi], Dt = T[di], outs = 0, bases = [null, null, null], runs = 0;
      if (Dt.cur == null) enter(Dt, Dt.sp, 'SP'); else maybeChange(Dt, true, inning);
      Dt.cur.inn = 0;
      function runner(p, ue) { return { p: p, resp: Dt.cur, ue: !!ue }; }
      function score1(rn, rbiTo, unearned) {
        score[bi]++; runs++;
        box[rn.p.id].r++;
        var rs = rn.resp; rs.b.pr++; if (!rn.ue && !unearned) rs.b.er++;
        Dt.cur.inn++;
        if (rbiTo) box[rbiTo.id].rbi++;
        if (score[bi] === score[di] + 1) { wCand[bi] = B.cur; lCand[di] = rs; }
      }
      if (inning > 9 && !po) bases[1] = runner(B.order[(B.bo + B.order.length - 1) % B.order.length].p, true);
      while (outs < 3) {
        // stolen bases
        if (bases[0] && !bases[1]) {
          var rn0 = bases[0], s0 = rn0.p.r.spd, att = 0.06 * Math.exp((s0 - 72) / 9) * (outs === 2 ? 0.7 : 1);
          if (F.rand() < Math.min(0.35, att)) {
            if (F.rand() < F.clamp(0.78 + (s0 - C0) * 0.006 - (Dt.carm - C0) * 0.004, 0.45, 0.96)) { bases[1] = rn0; bases[0] = null; box[rn0.p.id].sb++; }
            else { bases[0] = null; box[rn0.p.id].cs++; outs++; Dt.cur.b.outs++; if (outs >= 3) break; }
          }
        } else if (bases[1] && !bases[2] && outs < 2) {
          var rn1 = bases[1], s1 = rn1.p.r.spd;
          if (F.rand() < Math.min(0.06, 0.006 * Math.exp((s1 - C0) / 8))) {
            if (F.rand() < F.clamp(0.8 + (s1 - C0) * 0.006, 0.5, 0.96)) { bases[2] = rn1; bases[1] = null; box[rn1.p.id].sb++; }
            else { bases[1] = null; box[rn1.p.id].cs++; outs++; Dt.cur.b.outs++; if (outs >= 3) break; }
          }
        }
        maybeChange(Dt, false, inning);
        var bt = B.order[B.bo].p; B.bo = (B.bo + 1) % B.order.length;
        var res = pa(bt, B, Dt), b = box[bt.id], pb = Dt.cur.b;
        b.pa++; pb.bf++; pb.np += Math.max(1, Math.round(NP[res] + F.gauss(0, 1.1)));
        var spd = bt.r.spd;
        if (res === 'K') { b.ab++; b.so++; pb.pk++; outs++; pb.outs++; }
        else if (res === 'BB' || res === 'HBP') {
          if (res === 'BB') { b.bb++; pb.pbb++; } else b.hbp++;
          if (bases[0]) { if (bases[1]) { if (bases[2]) score1(bases[2], bt); bases[2] = bases[1]; } bases[1] = bases[0]; }
          bases[0] = runner(bt);
        } else if (res === 'HR') {
          b.ab++; b.h++; b.hr++; pb.ph++; pb.phr++;
          for (var j = 2; j >= 0; j--) if (bases[j]) score1(bases[j], bt);
          bases = [null, null, null];
          score1(runner(bt), bt);
        } else if (res === '3B') {
          b.ab++; b.h++; b.t++; pb.ph++;
          for (var j3 = 2; j3 >= 0; j3--) if (bases[j3]) score1(bases[j3], bt);
          bases = [null, null, runner(bt)];
        } else if (res === '2B') {
          b.ab++; b.h++; b.d++; pb.ph++;
          if (bases[2]) score1(bases[2], bt);
          if (bases[1]) score1(bases[1], bt);
          var r1 = bases[0]; bases = [null, runner(bt), null];
          if (r1) { if (F.rand() < F.clamp(0.4 + (r1.p.r.spd - C0) * 0.012 + (outs === 2 ? 0.2 : 0), 0.1, 0.9)) score1(r1, bt); else bases[2] = r1; }
        } else if (res === '1B') {
          b.ab++; b.h++; pb.ph++;
          if (bases[2]) { score1(bases[2], bt); bases[2] = null; }
          if (bases[1]) { var rr2 = bases[1]; bases[1] = null; if (F.rand() < F.clamp(0.58 + (rr2.p.r.spd - C0) * 0.01 + (outs === 2 ? 0.27 : 0), 0.2, 0.95)) score1(rr2, bt); else bases[2] = rr2; }
          if (bases[0]) { var rr1 = bases[0]; bases[0] = null; if (!bases[2] && F.rand() < F.clamp(0.28 + (rr1.p.r.spd - C0) * 0.008, 0.05, 0.6)) bases[2] = rr1; else bases[1] = rr1; }
          bases[0] = runner(bt);
        } else if (res === 'E') {
          b.ab++; errs[di]++;
          if (bases[2]) score1(bases[2], null, true);
          bases = [runner(bt, true), bases[0], bases[1]];
        } else if (res === 'GO') {
          b.ab++;
          if (bases[0] && outs < 2 && F.rand() < F.clamp(0.42 * (1 - (spd - C0) * 0.012), 0.15, 0.7)) {
            outs += 2; pb.outs += 2; bases[0] = null;
            if (outs < 3) { if (bases[2]) { score1(bases[2], null); bases[2] = null; } if (bases[1]) { bases[2] = bases[1]; bases[1] = null; } }
          } else {
            outs++; pb.outs++;
            if (outs < 3) {
              var f1 = !!bases[0], f2 = f1 && !!bases[1];
              if (bases[2] && (f2 || F.rand() < 0.45)) { score1(bases[2], bt); bases[2] = null; }
              if (bases[1] && !bases[2] && (f1 || F.rand() < 0.5)) { bases[2] = bases[1]; bases[1] = null; }
              if (bases[0]) { if (!bases[1]) bases[1] = bases[0]; bases[0] = null; }
            }
          }
        } else {
          b.ab++; outs++; pb.outs++;
          if (outs < 3 && bases[2] && F.rand() < F.clamp(0.55 + (bases[2].p.r.spd - C0) * 0.01, 0.3, 0.85)) { b.ab--; b.sf++; score1(bases[2], bt); bases[2] = null; }
          if (outs < 3 && bases[1] && !bases[2] && F.rand() < 0.2) { bases[2] = bases[1]; bases[1] = null; }
        }
        if (bi === 0 && inning >= 9 && score[0] > score[1]) { gameOver = true; break; }
      }
      ls[bi].push(runs);
    }
    var inning = 1;
    while (true) {
      half(inning, 1);
      if (inning >= 9 && score[0] > score[1]) { ls[0].push('x'); break; }
      half(inning, 0);
      if (gameOver || (inning >= 9 && score[0] !== score[1])) break;
      inning++;
      if (inning > 30) { score[F.rand() < 0.5 ? 0 : 1]++; break; }
    }
    // Decisions
    var wi = score[0] > score[1] ? 0 : 1, li = 1 - wi;
    var W = wCand[wi] || T[wi].staff[0], Lp = lCand[li] || T[li].cur;
    if (W && W.start && W.b.outs < 15) {
      var rel = T[wi].staff.filter(function (s) { return !s.start; }).sort(function (a, b) { return b.b.outs - a.b.outs; });
      if (rel.length) W = rel[0];
    }
    if (W) { W.b.w = 1; W.b.dec = 'W'; }
    if (Lp) { Lp.b.l = 1; Lp.b.dec = 'L'; }
    var fin = T[wi].cur, SV = null;
    if (fin && fin !== W && !fin.start && ((fin.entryLead >= 1 && fin.entryLead <= 3) || fin.b.outs >= 9)) { fin.b.sv = 1; fin.b.dec = 'S'; SV = fin; }
    T.forEach(function (X) {
      X.cur.exitLead = lead(X);
      X.staff.forEach(function (s) {
        if (s.start || s === X.cur || s.b.dec) return;
        if (s.entryLead >= 1 && s.entryLead <= 3 && s.exitLead > 0) { s.b.hld = 1; s.b.dec = 'H'; }
      });
      X.staff.forEach(function (s) {
        (use[s.p.id] || (use[s.p.id] = [])).push([dk, s.b.np]);
        if (use[s.p.id].length > 6) use[s.p.id].shift();
        if (s.start) lastStart[s.p.id] = dk;
      });
    });
    // Injuries
    var inj = [];
    for (var pid in box) {
      var bx = box[pid], rate = bx.gs ? 0.03 : bx.app ? 0.01 : 0.0055;
      if (F.rand() < rate) {
        var pit = bx.app != null, rnd = F.rand(), days;
        if (pit) days = rnd < 0.08 ? F.randInt(330, 420) : rnd < 0.2 ? F.randInt(75, 150) : rnd < 0.55 ? F.randInt(30, 75) : F.randInt(15, 30);
        else days = rnd < 0.5 ? F.randInt(10, 20) : rnd < 0.85 ? F.randInt(20, 45) : F.randInt(45, 120);
        inj.push({ pid: +pid, days: days, type: pit ? (days > 300 ? 'UCL tear (Tommy John surgery)' : F.pick(INJ_P)) : F.pick(INJ_H) });
      }
    }
    var hits = [0, 0];
    for (var pid2 in box) { var b2 = box[pid2]; if (b2.h) hits[b2.tid === g.home ? 0 : 1] += b2.h; }
    return {
      hs: score[0], as: score[1], ot: inning > 9 ? inning - 9 : 0, box: box, inj: inj,
      extra: { ls: [ls[1], ls[0]], h: [hits[1], hits[0]], e: [errs[1], errs[0]], wp: W ? W.p.name : '', lp: Lp ? Lp.p.name : '', sv: SV ? SV.p.name : '' }
    };
  };

  // ---------- Stats helpers ----------
  function avg(s) { return s.ab ? s.h / s.ab : 0; }
  function obp(s) { var d = (s.ab || 0) + (s.bb || 0) + (s.hbp || 0) + (s.sf || 0); return d ? ((s.h || 0) + (s.bb || 0) + (s.hbp || 0)) / d : 0; }
  function slg(s) { return s.ab ? ((s.h || 0) + (s.d || 0) + 2 * (s.t || 0) + 3 * (s.hr || 0)) / s.ab : 0; }
  function ops(s) { return obp(s) + slg(s); }
  function era(s) { return s.outs ? s.er * 27 / s.outs : 0; }
  function whip(s) { return s.outs ? ((s.ph || 0) + (s.pbb || 0)) * 3 / s.outs : 0; }
  function ip(o) { o = o || 0; return Math.floor(o / 3) + '.' + (o % 3); }
  function f3(v) { return v.toFixed(3).replace(/^0/, ''); }
  function showHit(s) { return s.pa >= 20 || (s.pa > 0 && !s.app); }
  function showPit(s) { return s.app > 0 && ((s.outs || 0) >= 30 || !s.pa); }
  var POSADJ = { C: 12, SS: 7, CF: 2.5, '2B': 2, '3B': 2, RF: -7, LF: -7, '1B': -12, DH: -17 };
  function war(p, s) {
    var v = 0;
    if (s.pa) {
      v += (ops(s) - 0.715) * s.pa * 0.27 + (s.sb || 0) * 0.2 - (s.cs || 0) * 0.4 + s.pa / 600 * (20 + (POSADJ[p.pos] || 0));
      if (!isP(p) && p.pos !== 'DH') v += (p.r.fld - 75) * 0.35 * s.pa / 600 * ((DW[p.pos] || 0) / 0.2);
    }
    if (s.app && s.outs) v += ((p.pos === 'RP' ? 4.6 : 5.3) - era(s)) * s.outs / 27;
    return v / 10;
  }

  // ---------- Summaries, news, awards ----------
  S.leaders = function (box, g) {
    var out = [];
    [g.away, g.home].forEach(function (tid) {
      var best = null, bv = -1;
      for (var pid in box) { var b = box[pid]; if (b.tid !== tid || b.pa == null) continue; var v = b.h + b.hr * 2 + b.rbi + b.r * 0.5 + b.bb * 0.2; if (v > bv) { bv = v; best = pid; } }
      if (best) { var x = box[best], t = x.h + '-' + x.ab + (x.hr ? ', ' + (x.hr > 1 ? x.hr + ' ' : '') + 'HR' : '') + (x.rbi ? ', ' + x.rbi + ' RBI' : '') + (x.sb ? ', ' + x.sb + ' SB' : ''); out.push({ pid: +best, tid: tid, t: t }); }
    });
    for (var p2 in box) { var w = box[p2]; if (w.w) out.push({ pid: +p2, tid: w.tid, t: 'W, ' + ip(w.outs) + ' IP, ' + w.er + ' ER, ' + w.pk + ' K' }); }
    for (var p3 in box) { var sv = box[p3]; if (sv.sv) out.push({ pid: +p3, tid: sv.tid, t: 'Save, ' + ip(sv.outs) + ' IP' }); }
    return out;
  };
  S.bigGame = function (b) {
    var who = b.name + ' (' + F.teamAbbr(b.tid) + ')';
    if (b.app != null) {
      if (b.outs >= 27 && b.ph === 0) return who + (b.bf === 27 ? ' throws a PERFECT GAME' : ' throws a no-hitter') + ' with ' + b.pk + ' strikeouts';
      if (b.pk >= 15) return who + ' strikes out ' + b.pk;
    }
    if (b.pa != null) {
      if (b.h - b.d - b.t - b.hr >= 1 && b.d >= 1 && b.t >= 1 && b.hr >= 1) return who + ' hits for the cycle';
      if (b.hr >= 3) return who + ' hits ' + b.hr + ' home runs';
      if (b.rbi >= 8) return who + ' drives in ' + b.rbi + ' runs';
      if (b.h >= 5) return who + ' goes ' + b.h + '-for-' + b.ab;
    }
    return null;
  };
  S.statLine = function (s) {
    var a = [];
    if (showHit(s)) a.push(f3(avg(s)) + '/' + f3(obp(s)) + '/' + f3(slg(s)) + ', ' + (s.hr || 0) + ' HR, ' + (s.rbi || 0) + ' RBI' + ((s.sb || 0) >= 15 ? ', ' + s.sb + ' SB' : ''));
    if (showPit(s)) a.push((s.sv || 0) >= 10 ? s.sv + ' SV, ' + era(s).toFixed(2) + ' ERA, ' + (s.pk || 0) + ' K' : (s.w || 0) + '-' + (s.l || 0) + ', ' + era(s).toFixed(2) + ' ERA, ' + (s.pk || 0) + ' K');
    return a.join(' · ') || (s.gp + ' G');
  };
  S.perfScore = function (b) {
    var v = 0;
    if (b.pa != null) v += b.h + 2 * b.hr + b.rbi + b.r * 0.5 + b.bb * 0.3 + b.sb * 0.3;
    if (b.app != null) v += b.outs / 3 * 0.8 - b.er * 1.5 + b.pk * 0.3 + b.w * 2 + b.sv * 2;
    return v;
  };
  function lgOf(s) { var t = F.L.teams[s.tid]; return t ? t.conf : ''; }
  function rookie(p) {
    if (p.vet) return false;
    var L = F.L, pa = 0, outs = 0;
    for (var k in p.stats) if (!/p$/.test(k) && +k < L.season) { pa += p.stats[k].pa || 0; outs += p.stats[k].outs || 0; }
    if (!p.real && !p.draft && F.age(p) >= 25 && pa + outs === 0) return false;
    return pa < 130 && outs < 150;
  }
  function cyScore(p, s) { return war(p, s) + (s.pk || 0) / 120 + (s.w || 0) * 0.06 + (s.sv || 0) * 0.04; }
  S.awards = [];
  ['AL', 'NL'].forEach(function (lg) {
    S.awards.push(
      { key: lg.toLowerCase() + 'mvp', name: lg + ' MVP', filter: function (p, s) { return lgOf(s) === lg && ((s.pa || 0) >= 400 || (s.outs || 0) >= 450); }, score: function (p, s, r) { return war(p, s) + (r.pct - 0.5) * 4; } },
      { key: lg.toLowerCase() + 'cy', name: lg + ' Cy Young', filter: function (p, s) { return lgOf(s) === lg && (s.outs || 0) >= 360; }, score: cyScore },
      { key: lg.toLowerCase() + 'roy', name: lg + ' Rookie of the Year', filter: function (p, s) { return lgOf(s) === lg && rookie(p) && ((s.pa || 0) >= 200 || (s.outs || 0) >= 150); }, score: function (p, s) { return war(p, s); } },
      { key: lg.toLowerCase() + 'moy', name: lg + ' Manager of the Year', team: true, score: function (t, r) { if (t.conf !== lg) return -1e10; var n = F.L.teams.length; return r.pct - (0.5 + (n / 2 - (t.expRank || n / 2)) / n * 0.25); } }
    );
  });
  S.allLeague = { teams: 2, slots: ['C', '1B', '2B', '3B', 'SS', 'OF', 'OF', 'OF', 'DH', 'SP', 'SP', 'SP', 'SP', 'SP', 'RP', 'RP'], minGp: 20,
    name: function (i) { return 'All-MLB ' + ['First', 'Second'][i] + ' Team'; }, score: function (p, s) { return p.pos === 'RP' ? cyScore(p, s) + (s.sv || 0) * 0.03 : war(p, s); } };
  S.finalsMvp = 'World Series MVP';
  S.playoffs = {
    confs: ['AL', 'NL'], seeds: 6, playIn: false, bracket: [[1], [4, 5], [2], [3, 6]], bestOf: [3, 5, 7, 7],
    names: ['Wild Card Series', 'Division Series', 'League Championship Series', 'World Series'],
    homePattern: function (bo) { return bo === 3 ? [1, 1, 1] : bo === 5 ? [1, 1, 0, 0, 1] : [1, 1, 0, 0, 0, 1, 1]; },
    seedLabel: function (n) { return n <= 3 ? String(n) : 'WC' + (n - 3); },
    field: function (conf, st) {
      var winners = ['East', 'Central', 'West'].map(function (d) { return F.sortTeams(F.divTeams(conf, d), st)[0]; });
      winners = F.sortTeams(winners, st);
      var wc = F.sortTeams(F.confTeams(conf).filter(function (t) { return winners.indexOf(t) < 0; }), st).slice(0, 3);
      return winners.concat(wc);
    }
  };
  S.draft = { rounds: 20, classSize: 650, udfa: 1, newsPicks: 10, needW: 0.1,
    lottery: { teams: 18, picks: 6, odds: [1650, 1650, 1650, 1320, 1000, 750, 550, 390, 270, 180, 140, 110, 90, 80, 60, 50, 40, 20] } };
  S.retireProb = function (age, ovr, fa) {
    var p = age <= 32 ? 0.004 : age === 33 ? 0.02 : age === 34 ? 0.04 : age === 35 ? 0.07 : age === 36 ? 0.11 : age === 37 ? 0.17 : age === 38 ? 0.25 : age === 39 ? 0.35 : 0.5;
    if (ovr >= 85) p *= 0.5; else if (ovr >= 78) p *= 0.75;
    if (fa && age >= 30) p = Math.min(0.95, p * 2.5 + 0.1);
    return p;
  };
  S.hofScore = function (p, c) {
    var aw = p.awards.filter(function (a) { return /mvp|cy|all1/.test(a.key) || a.key === 'fmvp'; }).length;
    return (c.hr || 0) / 500 + (c.h || 0) / 3000 + (c.w || 0) / 250 + (c.pk || 0) / 3000 + (c.sv || 0) / 400 + aw * 0.15;
  };
  S.notable = function (c) { return (c.h || 0) > 500 || (c.w || 0) > 50 || (c.sv || 0) > 100 || (c.gp || 0) > 800; };
  S.coachChance = function (p) { return p.pos === 'C' ? 0.1 : 0.05; };

  // ---------- Records ----------
  function fmt0(v) { return Math.round(v).toLocaleString(); }
  S.seasonRecCats = [
    { id: 'hr', label: 'Home runs', k: 'hr', fmt: fmt0 }, { id: 'h', label: 'Hits', k: 'h', fmt: fmt0 }, { id: 'rbi', label: 'Runs batted in', k: 'rbi', fmt: fmt0 },
    { id: 'sb', label: 'Stolen bases', k: 'sb', fmt: fmt0 }, { id: 'r', label: 'Runs', k: 'r', fmt: fmt0 }, { id: 'd', label: 'Doubles', k: 'd', fmt: fmt0 },
    { id: 'w', label: 'Pitcher wins', k: 'w', fmt: fmt0 }, { id: 'pk', label: 'Strikeouts (pitching)', k: 'pk', fmt: fmt0 }, { id: 'sv', label: 'Saves', k: 'sv', fmt: fmt0 }
  ];
  S.gameRecCats = [{ id: 'hr', label: 'Home runs', k: 'hr' }, { id: 'rbi', label: 'Runs batted in', k: 'rbi' }, { id: 'h', label: 'Hits', k: 'h' }, { id: 'pk', label: 'Strikeouts (pitching)', k: 'pk' }];
  S.realRecords = { hr: { v: 73, name: 'Barry Bonds (2001)' }, h: { v: 262, name: 'Ichiro Suzuki (2004)' }, rbi: { v: 191, name: 'Hack Wilson (1930)' },
    sb: { v: 130, name: 'Rickey Henderson (1982)' }, r: { v: 177, name: 'Babe Ruth (1921)' }, d: { v: 67, name: 'Earl Webb (1931)' },
    w: { v: 41, name: 'Jack Chesbro (1904)' }, pk: { v: 383, name: 'Nolan Ryan (1973)' }, sv: { v: 62, name: 'Francisco Rodriguez (2008)' } };
  S.realCareer = { hr: { v: 762, name: 'Barry Bonds' }, h: { v: 4256, name: 'Pete Rose' }, rbi: { v: 2297, name: 'Hank Aaron' }, sb: { v: 1406, name: 'Rickey Henderson' },
    w: { v: 511, name: 'Cy Young' }, pk: { v: 5714, name: 'Nolan Ryan' }, sv: { v: 652, name: 'Mariano Rivera' } };
  S.realGame = { hr: { v: 4, name: '18 players, most recently J.D. Martinez (2017)' }, rbi: { v: 12, name: 'Jim Bottomley (1924) and Mark Whiten (1993)' },
    h: { v: 7, name: 'Rennie Stennett (1975)' }, pk: { v: 20, name: 'Kerry Wood (1998), Roger Clemens and Max Scherzer' }, team_pts: { v: 30, name: 'Texas Rangers (2007)' } };
  S.realTeam = { wins: { v: 116, name: '1906 Cubs and 2001 Mariners' } };

  // ---------- Display config ----------
  function hitF(p, s) { return s.pa > 0; }
  function pitF(p, s) { return s.app > 0; }
  function teamGp(s) { var r = F.standings()[s.tid]; return r ? r.gp : 0; }
  var BATC = [{ t: 'G', f: function (s) { return s.gp; } }, { t: 'PA', f: function (s) { return s.pa || 0; } }, { t: 'AVG', f: function (s) { return f3(avg(s)); } },
    { t: 'OBP', f: function (s) { return f3(obp(s)); } }, { t: 'SLG', f: function (s) { return f3(slg(s)); } }, { t: 'OPS', f: function (s) { return f3(ops(s)); } },
    { t: 'HR', f: function (s) { return s.hr || 0; } }, { t: 'RBI', f: function (s) { return s.rbi || 0; } }, { t: 'R', f: function (s) { return s.r || 0; } },
    { t: 'H', f: function (s) { return s.h || 0; } }, { t: '2B', f: function (s) { return s.d || 0; } }, { t: 'SB', f: function (s) { return s.sb || 0; } },
    { t: 'BB', f: function (s) { return s.bb || 0; } }, { t: 'SO', f: function (s) { return s.so || 0; } }];
  var PITC = [{ t: 'G', f: function (s) { return s.app || 0; } }, { t: 'GS', f: function (s) { return s.gs || 0; } }, { t: 'W', f: function (s) { return s.w || 0; } },
    { t: 'L', f: function (s) { return s.l || 0; } }, { t: 'ERA', f: function (s) { return s.outs ? era(s).toFixed(2) : '-'; } }, { t: 'IP', f: function (s) { return ip(s.outs); } },
    { t: 'SO', f: function (s) { return s.pk || 0; } }, { t: 'BB', f: function (s) { return s.pbb || 0; } }, { t: 'WHIP', f: function (s) { return s.outs ? whip(s).toFixed(2) : '-'; } },
    { t: 'SV', f: function (s) { return s.sv || 0; } }, { t: 'HLD', f: function (s) { return s.hld || 0; } }];
  var TWOC = [BATC[0], BATC[2], BATC[5], BATC[6], BATC[7], BATC[11], PITC[2], PITC[3], PITC[4], PITC[5], PITC[6]];
  S.ui = {
    accent: '#e0614a', mark: 'MLB',
    statCols: BATC, statColsBy: { b: BATC, p: PITC, w: TWOC }, statGroup: function (p) { return isP(p) ? 'p' : two(p) ? 'w' : 'b'; }, statGroupNames: { b: 'Hitters', p: 'Pitchers', w: 'Two-way' },
    boxGroups: [
      { t: 'batting', filter: function (b) { return b.pa != null; }, sort: function (a, b) { return (+a.ord || 99) - (+b.ord || 99); },
        cols: [{ t: 'AB', f: function (b) { return b.ab; } }, { t: 'R', f: function (b) { return b.r; } }, { t: 'H', f: function (b) { return b.h; } }, { t: 'RBI', f: function (b) { return b.rbi; } },
          { t: 'HR', f: function (b) { return b.hr; } }, { t: 'BB', f: function (b) { return b.bb; } }, { t: 'SO', f: function (b) { return b.so; } }, { t: 'SB', f: function (b) { return b.sb; } }] },
      { t: 'pitching', filter: function (b) { return b.app != null; }, sort: function (a, b) { return (+a.pord || 99) - (+b.pord || 99); },
        cols: [{ t: 'IP', f: function (b) { return ip(b.outs); } }, { t: 'H', f: function (b) { return b.ph; } }, { t: 'R', f: function (b) { return b.pr; } }, { t: 'ER', f: function (b) { return b.er; } },
          { t: 'BB', f: function (b) { return b.pbb; } }, { t: 'SO', f: function (b) { return b.pk; } }, { t: 'HR', f: function (b) { return b.phr; } }, { t: 'NP', f: function (b) { return b.np; } },
          { t: 'DEC', f: function (b) { return b.dec || ''; } }] }
    ],
    boxSort: function (a, b) { return (+a.ord || 99) - (+b.ord || 99); },
    gameExtra: function (g) {
      var x = g.x; if (!x || !x.ls) return '';
      var n = Math.max(9, x.ls[0].length, x.ls[1].length), head = '<th></th>', rows = '';
      for (var i = 1; i <= n; i++) head += '<th class="num">' + i + '</th>';
      head += '<th class="num">R</th><th class="num">H</th><th class="num">E</th>';
      [[g.away, g.as, 0], [g.home, g.hs, 1]].forEach(function (r) {
        var t = F.L.teams[r[0]], cells = '<td><b>' + t.abbr + '</b></td>';
        for (var i2 = 0; i2 < n; i2++) { var v = x.ls[r[2]][i2]; cells += '<td class="num">' + (v == null ? '' : v) + '</td>'; }
        rows += '<tr>' + cells + '<td class="num"><b>' + r[1] + '</b></td><td class="num">' + x.h[r[2]] + '</td><td class="num">' + x.e[r[2]] + '</td></tr>';
      });
      var dec = ['W: ' + x.wp, 'L: ' + x.lp].concat(x.sv ? ['S: ' + x.sv] : []).join(' · ');
      return '<div class="card tight"><h3>Line score</h3><div class="scroll"><table><thead><tr>' + head + '</tr></thead><tbody>' + rows + '</tbody></table></div><div class="dim" style="margin-top:6px">' + dec + '</div></div><div style="height:12px"></div>';
    },
    otText: function (g) { return 'F/' + (9 + g.ot); },
    leaderCats: [
      { t: 'Batting average', f: avg, d: 3, fmt: f3, gpKey: 'pa', minGp: 3.1, filter: hitF },
      { t: 'Home runs', f: function (s) { return s.hr || 0; }, d: 0, total: true, filter: hitF },
      { t: 'Runs batted in', f: function (s) { return s.rbi || 0; }, d: 0, total: true, filter: hitF },
      { t: 'OPS', f: ops, d: 3, fmt: f3, gpKey: 'pa', minGp: 3.1, filter: hitF },
      { t: 'Hits', f: function (s) { return s.h || 0; }, d: 0, total: true, filter: hitF },
      { t: 'Stolen bases', f: function (s) { return s.sb || 0; }, d: 0, total: true, filter: hitF },
      { t: 'Wins', f: function (s) { return s.w || 0; }, d: 0, total: true, filter: pitF },
      { t: 'ERA', f: era, d: 2, asc: true, gpKey: 'outs', minGp: 3, filter: pitF },
      { t: 'Strikeouts', f: function (s) { return s.pk || 0; }, d: 0, total: true, filter: pitF },
      { t: 'Saves', f: function (s) { return s.sv || 0; }, d: 0, total: true, filter: pitF },
      { t: 'WHIP', f: whip, d: 2, asc: true, gpKey: 'outs', minGp: 3, filter: pitF },
      { t: 'Runs', f: function (s) { return s.r || 0; }, d: 0, total: true, filter: hitF }
    ],
    leaderMinGp: 0.5,
    careerCols: ['hr', 'h', 'rbi', 'sb', 'w', 'pk', 'sv'],
    recNames: { hr: 'Home runs', h: 'Hits', rbi: 'Runs batted in', sb: 'Stolen bases', w: 'Pitcher wins', pk: 'Strikeouts (pitching)', sv: 'Saves' },
    dashLeaders: [
      { t: 'AVG', f: avg, d: 3, fmt: f3, minGp: 0, filter: function (p, s) { return s.pa >= 3.1 * teamGp(s); } },
      { t: 'HR', f: function (s) { return s.hr || 0; }, d: 0, minGp: 0, filter: hitF },
      { t: 'Wins', f: function (s) { return s.w || 0; }, d: 0, minGp: 0, filter: pitF },
      { t: 'Strikeouts', f: function (s) { return s.pk || 0; }, d: 0, minGp: 0, filter: pitF }
    ],
    standCols: function (r) { return [r.w, r.l, '<b>' + f3(r.pct) + '</b>']; }, standHead: ['W', 'L', 'PCT'],
    forLabel: 'RS/G', agLabel: 'RA/G', scoreUnit: 'runs', periodName: 'extra innings',
    resLabel: function (p) { return p.ir ? 'Injured list' : 'Minors'; },
    confNote: 'Three division winners and three wild cards per league make the playoffs (shown in bold). The top two division winners get a bye.'
  };

  // ---------- Newsroom wording and line scores (core/story.js) ----------
  S.story = {
    beat: 'Major League Baseball', began: 'on Opening Day 2026 with real rosters', after: 'Opening Day 2026', close: 1,
    notes: ['A line score shows runs by inning and a box score shows each player\'s totals. Never describe a specific at-bat, pitch or play as fact beyond that.'],
    ask: { camp: 'Spring training is ending and the {season} season is close. Write a camp report: breakout players, veterans who have lost a step, late signings, and which teams look improved. Include one quote from a {coach} about a player who is turning heads.' },
    detail: function (g) {
      var x = g.x; if (!x || !x.ls) return [];
      return ['Runs by inning: ' + [[g.away, 0], [g.home, 1]].map(function (r) { return F.teamAbbr(r[0]) + ' ' + x.ls[r[1]].map(function (v) { return v == null ? 'x' : v; }).join(' ') + ' (' + x.h[r[1]] + ' hits, ' + x.e[r[1]] + ' errors)'; }).join('; ')]
        .concat('Winning pitcher ' + x.wp + ', losing pitcher ' + x.lp + (x.sv ? ', save ' + x.sv : ''));
    }
  };
})(this.FO = this.FO || {});

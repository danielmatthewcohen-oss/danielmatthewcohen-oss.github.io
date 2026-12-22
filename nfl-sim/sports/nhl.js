// NHL sport definition: rules, ratings, schedule formula, reserve list and a minute-by-minute game simulator.
(function (F) {
  'use strict';
  var D = F.NHL_DATA;
  var S = F.S = {
    id: 'nhl', short: 'NHL', name: 'NHL League Simulator', title: 'Stanley Cup', currency: '$',
    startSeason: 2026, startPhase: 'draft', defaultNat: 'ca', coachTitle: 'Head coach', gmTitle: 'General manager',
    startNote: 'The league opens at the 2026 NHL Draft with rosters as of the 2025-26 season. Draft, re-sign, chase free agents, then play the 2026-27 season.',
    seasonLabel: function (y) { return y + '-' + String((y + 1) % 100).padStart(2, '0'); },
    cap: { type: 'hard', cap: 104.0, min: 0.85, growth: 0.06, resFree: 1.2 },
    newsOvr: 80, starOvr: 86, replOvr: 65, peakAge: 26, growth: 2.0, potPull: 0.14, devSd: 2.0,
    devCurve: [[18, 3.0], [20, 2.2], [22, 1.3], [24, 0.4], [26, -0.3], [28, -0.8], [30, -1.6], [32, -2.5], [34, -3.5], [36, -4.5], [39, -6]],
    rosterMax: 23, rosterMin: 20, minHealthy: 19, rotation: 18, starterBar: 76,
    rosterTarget: { F: 13, D: 8, G: 2 }, starters: { F: 9, D: 4, G: 1 },
    posGroup: function (pos) { return pos === 'G' ? 'G' : pos === 'D' ? 'D' : 'F'; },
    posGroupAward: function (pos) { return pos === 'LW' || pos === 'RW' ? 'W' : pos; },
    groupPos: function (g) { return g === 'F' ? F.pick(['C', 'LW', 'RW']) : g; },
    depthOvr: [66, 3, 58, 71], depthAge: [22, 32],
    upgradeSlot: 9, keepCore: 3, valueScale: 0.1, pickTop: 45, pickDecay: 7, surplusW: 0.4,
    deadlineDay: 150, rookieAge: 19, draftAge: 18, maxYears: 8,
    faDays: ['July 1 (free agency opens)', 'July 2', 'July 3', 'July 6', 'Mid-July', 'Late July', 'August', 'September'], faKeep: 90,
    coachStyles: ['up-tempo attack', 'defense first', 'player developer', 'heavy forecheck', 'veteran motivator', 'special-teams guru'],
    gmStyles: ['analytics', 'star chaser', 'draft-and-develop', 'win-now', 'patient builder'],
    lineType: 'moneyline', lineK: 0.42, hca: 0.3, lineSd: 4.6,
    otLoss: true, hofWait: 3
  };
  S.staffAge = D.staffAge;
  S.staffNat = function () { var r = F.rand(); return r < 0.6 ? 'ca' : r < 0.85 ? 'us' : r < 0.95 ? 'nordic' : 'slav'; };
  S.randNat = function () { var r = F.rand(); return r < 0.42 ? 'ca' : r < 0.68 ? 'us' : r < 0.82 ? 'nordic' : r < 0.96 ? 'slav' : 'de'; };
  S.teams = D.teams.map(function (t) { return { abbr: t[0], city: t[1], name: t[2], conf: t[3], div: t[4], colors: [t[5], t[6]], market: t[7], coach: t[8], gm: t[9] }; });

  // ---------- Ratings ----------
  S.attrs = ['sht', 'pas', 'skt', 'hnd', 'def', 'phy', 'gk'];
  S.attrNames = { sht: 'Shooting', pas: 'Playmaking', skt: 'Skating', hnd: 'Puck handling', def: 'Defense', phy: 'Physicality', gk: 'Goaltending' };
  var W = {
    F: { sht: 0.30, pas: 0.22, skt: 0.18, hnd: 0.15, def: 0.10, phy: 0.05 },
    D: { def: 0.32, pas: 0.18, skt: 0.18, phy: 0.12, hnd: 0.10, sht: 0.10 },
    G: { gk: 1 }
  };
  var PROF = {
    C: { sht: 0, pas: 4, skt: 2, hnd: 3, def: 0, phy: -3 },
    LW: { sht: 4, pas: 0, skt: 2, hnd: 2, def: -4, phy: -2 },
    RW: { sht: 4, pas: 0, skt: 2, hnd: 2, def: -4, phy: -2 },
    D: { sht: -8, pas: -1, skt: 0, hnd: -3, def: 8, phy: 3 }
  };
  var TAG = { S: { sht: 9 }, P: { pas: 9, hnd: 3 }, K: { skt: 9 }, H: { phy: 11 }, D: { def: 9 } };
  S.ovr = function (pos, r) { var w = W[S.posGroup(pos)], s = 0; for (var k in w) s += w[k] * r[k]; return s; };
  S.genRatings = function (pos, ovr, tags) {
    var r = {};
    if (pos === 'G') { S.attrs.forEach(function (k) { r[k] = ovr - 32 + F.gauss(0, 4); }); r.gk = ovr; return r; }
    var pr = PROF[pos] || PROF.C;
    S.attrs.forEach(function (k) { r[k] = k === 'gk' ? 25 + F.gauss(0, 4) : ovr + pr[k] + F.gauss(0, 4); });
    (tags || '').split('').forEach(function (t) { var a = TAG[t]; if (a) for (var k in a) r[k] += a[k]; });
    return r;
  };
  S.ageAttrs = function (p, age) { if (age >= 30 && p.pos !== 'G') p.r.skt -= F.randInt(0, 2); };
  // Team strength on the player-rating scale: forwards, defense and the starting goalie.
  var FW = [0.13, 0.12, 0.11, 0.10, 0.09, 0.09, 0.08, 0.08, 0.07, 0.05, 0.04, 0.04], DW = [0.24, 0.20, 0.18, 0.15, 0.13, 0.10];
  S.strength = function (ps) {
    var a = ps.filter(function (p) { return !p.res; });
    function grp(g, w) { var o = a.filter(function (p) { return S.posGroup(p.pos) === g; }).map(function (p) { return p.ovr; }).sort(function (x, y) { return y - x; }); var s = 0; for (var i = 0; i < w.length; i++) s += w[i] * (o[i] != null ? o[i] : 55); return s; }
    return 0.5 * grp('F', FW) + 0.27 * grp('D', DW) + 0.23 * grp('G', [1]);
  };

  // ---------- Money ----------
  var MV = [[62, 0], [66, 0.009], [70, 0.0145], [74, 0.026], [78, 0.043], [82, 0.064], [86, 0.085], [90, 0.105], [94, 0.125], [97, 0.14]];
  S.marketValue = function (p, age) {
    var frac = F.interp(MV, p.ovr);
    var af = age <= 25 ? 1.05 : age <= 30 ? 1 : age === 31 ? 0.93 : age === 32 ? 0.85 : age === 33 ? 0.75 : age === 34 ? 0.65 : 0.5;
    var youth = age <= 23 ? Math.max(0, p.pot - p.ovr) * 0.0012 : 0;
    return (frac + youth) * af * S.cap.cap;
  };
  S.maxSalary = function () { return S.cap.cap * 0.2; };
  S.rookieDeal = function (pick) { return { amt: pick <= 10 ? 0.975 : pick <= 32 ? 0.925 : 0.85, yrs: 3 }; };

  // ---------- Reserve list (unsigned draft picks, juniors, AHL) ----------
  function elc(p) { var L = F.L; p.contract = { amt: Math.round(F.minSalary(p) * (F.age(p) <= 21 ? 1.1 : 1) * 100) / 100, exp: L.season + (F.age(p) <= 21 ? 2 : 1), sy: L.season, yrs: F.age(p) <= 21 ? 3 : 2, rookie: F.age(p) <= 21 }; }
  function callUp(p, why) {
    p.res = false; p.ir = false;
    if (!p.contract || p.contract.exp < F.L.season) elc(p);
    p.history.push({ season: F.L.season, tid: p.tid, how: why || 'called up' });
    if (p.real || p.ovr >= 74) F.news(F.teamName(p.tid) + ' ' + (why === 'signed ELC' ? 'sign prospect ' : 'call up ') + F.pdesc(p), 'player', p.tid, { pid: p.id });
  }
  S.reserveRookie = function (p) { if (p.ovr >= 73) return false; p.contract = null; return true; };
  S.toReserve = function (p) { return F.age(p) <= 23 && (!p.contract || p.contract.amt <= S.cap.resFree * F.capScale()); };
  S.promote = function (tid) {
    var hurtG = F.active(tid).filter(function (p) { return p.pos === 'G' && !p.inj; }).length === 0;
    var cand = F.roster(tid).filter(function (p) { return p.res && !p.inj && F.age(p) >= 19 && (!hurtG || p.pos === 'G'); }).sort(function (a, b) { return b.ovr - a.ovr; })[0];
    if (!cand) return false;
    callUp(cand);
    return true;
  };
  S.promoteAll = function () {
    var L = F.L;
    L.teams.forEach(function (t) {
      ['F', 'D', 'G'].forEach(function (g) {
        for (var guard = 0; guard < 6; guard++) {
          var res = F.roster(t.id).filter(function (p) { return p.res && !p.inj && S.posGroup(p.pos) === g && F.age(p) >= 19; }).sort(function (a, b) { return b.ovr - a.ovr; })[0];
          var act = F.active(t.id).filter(function (p) { return S.posGroup(p.pos) === g; }).sort(function (a, b) { return a.ovr - b.ovr; });
          if (!res) break;
          var full = act.length >= S.rosterTarget[g];
          if (full && res.ovr <= act[0].ovr + 1) break;
          callUp(res, res.contract ? 'called up' : 'signed ELC');
          if (full) { var w = act[0]; if (S.toReserve(w)) w.res = true; else F.release(w, 'waived'); }
        }
      });
      // trim the reserve list: aging prospects who never made it are released
      var res = F.roster(t.id).filter(function (p) { return p.res; });
      res.forEach(function (p) { if (F.age(p) >= 24 && !p.contract) { F.setTeam(p, -1); p.res = false; p.ask = F.minSalary(p); } });
      res = F.roster(t.id).filter(function (p) { return p.res; }).sort(function (a, b) { return (b.pot + b.ovr) - (a.pot + a.ovr); });
      res.slice(22).forEach(function (p) { F.setTeam(p, -1); p.res = false; p.contract = null; p.ask = F.minSalary(p); });
    });
  };

  // ---------- League setup ----------
  S.loadRosters = function (L) {
    L.teams.forEach(function (t) {
      (D.rosters[t.abbr] || []).forEach(function (line) {
        var a = line.split('|'), yrs = +a[5], age = +a[2];
        F.makePlayer({ name: a[0], pos: a[1], age: age, ovr: +a[3], tid: t.id, amt: +a[4], exp: L.season - 1 + yrs, real: true, tags: a[6] || '', yrs: Math.max(0, age - 20) });
      });
    });
  };
  S.genFreeAgents = function () {
    for (var i = 0; i < 70; i++) {
      var pos = F.pick(['C', 'LW', 'RW', 'D', 'D', 'C', 'LW', 'RW', 'D', 'G']), age = F.randInt(23, 33), nat = S.randNat();
      var p = F.makePlayer({ name: F.randName(nat), nat: nat, pos: pos, age: age, ovr: Math.round(F.clamp(F.gauss(65, 3.5), 56, 72)), tid: -1 });
      p.ask = F.marketValue(p);
    }
  };
  S.realProspects = function () { return D.prospects2026; };
  var CHL = ['London Knights', 'Saginaw Spirit', 'Oshawa Generals', 'Kitchener Rangers', 'Brantford Bulldogs', 'Windsor Spitfires', 'Ottawa 67s', 'Barrie Colts', 'Sudbury Wolves', 'Erie Otters',
    'Medicine Hat Tigers', 'Everett Silvertips', 'Portland Winterhawks', 'Kelowna Rockets', 'Calgary Hitmen', 'Brandon Wheat Kings', 'Spokane Chiefs', 'Saskatoon Blades', 'Prince Albert Raiders', 'Wenatchee Wild',
    'Moncton Wildcats', 'Rimouski Oceanic', 'Halifax Mooseheads', 'Drummondville Voltigeurs', 'Baie-Comeau Drakkar', 'Chicoutimi Sagueneens'];
  var NCAA = ['Boston University', 'Boston College', 'Michigan', 'Michigan State', 'Minnesota', 'Denver', 'North Dakota', 'Wisconsin', 'Penn State', 'Quinnipiac', 'Providence', 'Cornell', 'USNTDP'];
  var EUR = { nordic: ['Frolunda', 'Djurgarden', 'Skelleftea', 'HV71', 'Tappara', 'Karpat', 'Jokerit', 'TPS', 'Farjestad', 'Brynas'], slav: ['SKA St. Petersburg', 'CSKA Moscow', 'Dynamo Moscow', 'Ak Bars Kazan', 'Ocelari Trinec', 'Sparta Prague', 'Slovan Bratislava', 'Dinamo Riga'], de: ['Eisbaren Berlin', 'Red Bull Munich', 'ZSC Lions', 'HC Davos'] };
  S.genProspect = function (i) {
    var top = Math.max(0, 1 - i / 70);
    var age = F.chance(0.72) ? 18 : F.chance(0.7) ? 19 : 20;
    var ovr = Math.round(F.clamp(F.gauss(55 + top * 8 + (age - 18) * 1.5, 3.5), 46, 70));
    var pot = Math.round(F.clamp(ovr + F.gauss(9 + top * 9 - (age - 18) * 2, 5), ovr + 2, 95));
    var nat = S.randNat(), club = nat === 'ca' ? F.pick(CHL) : nat === 'us' ? (F.chance(0.6) ? F.pick(NCAA) : F.pick(CHL)) : F.pick(EUR[nat] || CHL);
    return { pos: F.pick(['C', 'LW', 'RW', 'D', 'C', 'LW', 'RW', 'D', 'D', 'G']), age: age, ovr: ovr, pot: pot, nat: nat, college: club };
  };
  S.afterCreate = function (L) {
    F.genClass(L.season);
    var order = D.worstFirst2026.map(function (ab) { return L.teams.find(function (t) { return t.abbr === ab; }).id; });
    F.setDraftOrderFrom(L.season, order);
    F.startDraft();
  };

  // ---------- Schedule: 82 games (3-4 vs division, 3 vs the rest of the conference, 2 vs the other conference) ----------
  S.seasonStart = function (y) { return [y, 10, 7]; };
  S.scheduleOpts = function () { return { days: 186, breaks: [[116, 5]], rest: 0.5, maxPerDay: 16, noise: 0.3 }; };
  S.matchups = function (season) {
    var L = F.L, units = [], odd = [], byDiv = {};
    L.teams.forEach(function (t) { (byDiv[t.div] || (byDiv[t.div] = [])).push(t.id); });
    function add(a, b, ha, hb) { for (var i = 0; i < ha; i++) units.push({ t: [a, b], games: [[a, b]] }); for (var j = 0; j < hb; j++) units.push({ t: [a, b], games: [[b, a]] }); }
    var k = 1 + season % 3;
    Object.keys(byDiv).forEach(function (dv) {
      var tm = byDiv[dv], n = tm.length, three = {};
      for (var i = 0; i < n; i++) { var j = (i + k) % n; three[Math.min(tm[i], tm[j]) + '-' + Math.max(tm[i], tm[j])] = 1; }
      for (var a = 0; a < n; a++) for (var b = a + 1; b < n; b++) {
        var x = tm[a], y = tm[b];
        if (three[Math.min(x, y) + '-' + Math.max(x, y)]) { add(x, y, 1, 1); odd.push([x, y]); } else add(x, y, 2, 2);
      }
    });
    L.teams.forEach(function (a) {
      L.teams.forEach(function (b) {
        if (a.id >= b.id || a.div === b.div) return;
        if (a.conf === b.conf) { add(a.id, b.id, 1, 1); odd.push([a.id, b.id]); } else add(a.id, b.id, 1, 1);
      });
    });
    F.orientOdd(odd).forEach(function (e) { units.push({ t: [e[0], e[1]], games: [[e[0], e[1]]] }); });
    return units;
  };

  // ---------- Game simulation ----------
  var FL = [0.33, 0.29, 0.23, 0.15], DP = [0.41, 0.34, 0.25];
  function offOf(p) { var r = p.r; return 0.45 * r.sht + 0.25 * r.pas + 0.15 * r.hnd + 0.15 * r.skt; }
  function defOf(p) { var r = p.r; return 0.5 * r.def + 0.2 * r.skt + 0.15 * r.phy + 0.15 * r.pas; }
  function needGoalie(tid) {
    if (F.active(tid).some(function (p) { return p.pos === 'G' && !p.inj; })) return;
    var r = F.roster(tid).filter(function (p) { return p.res && p.pos === 'G' && !p.inj; }).sort(function (a, b) { return b.ovr - a.ovr; })[0];
    if (r) { callUp(r, 'emergency call-up'); return; }
    var fa = F.freeAgents().filter(function (p) { return p.pos === 'G' && !p.inj; }).sort(function (a, b) { return b.ovr - a.ovr; })[0];
    if (!fa) { var nat = S.randNat(); fa = F.makePlayer({ name: F.randName(nat), nat: nat, pos: 'G', age: F.randInt(24, 32), ovr: 64, tid: -1 }); }
    F.sign(fa, tid, F.minSalary(fa), 1, 'emergency signing');
  }
  function teamSide(tid, po) {
    needGoalie(tid);
    var all = F.active(tid), ok = all.filter(function (p) { return !p.inj; });
    var gs = ok.filter(function (p) { return p.pos === 'G'; }).sort(function (a, b) { return b.ovr - a.ovr; });
    if (!gs.length) gs = F.roster(tid).filter(function (p) { return p.pos === 'G' && !p.inj; }).sort(function (a, b) { return b.ovr - a.ovr; });
    if (!gs.length) gs = all.filter(function (p) { return p.pos === 'G'; });
    var gk = gs.length > 1 && !po && F.rand() < 0.22 ? gs[1] : gs[0];
    var sk = ok.filter(function (p) { return p.pos !== 'G'; });
    var fw = sk.filter(function (p) { return p.pos !== 'D'; }).sort(function (a, b) { return b.ovr - a.ovr; });
    var de = sk.filter(function (p) { return p.pos === 'D'; }).sort(function (a, b) { return b.ovr - a.ovr; });
    while (fw.length < 12 && de.length > 6) fw.push(de.pop());
    while (de.length < 6 && fw.length > 12) de.push(fw.pop());
    fw = fw.slice(0, 12); de = de.slice(0, 6);
    var lines = [0, 1, 2, 3].map(function (i) { return fw.slice(i * 3, i * 3 + 3); }).filter(function (l) { return l.length; });
    var pairs = [0, 1, 2].map(function (i) { return de.slice(i * 2, i * 2 + 2); }).filter(function (l) { return l.length; });
    var hc = F.Staff && F.Staff.of(tid, 'HC');
    return { tid: tid, g: gk, lines: lines, pairs: pairs, fw: fw, de: de, coach: hc ? (hc.rating - 70) * 0.004 : 0 };
  }
  function pickW(arr, fn) { var t = 0, i; for (i = 0; i < arr.length; i++) t += fn(arr[i]); var r = F.rand() * t; for (i = 0; i < arr.length; i++) { r -= fn(arr[i]); if (r <= 0) return arr[i]; } return arr[arr.length - 1]; }
  function lineIdx(w, n) { var r = F.rand() * F.sum(w.slice(0, n), function (x) { return x; }); for (var i = 0; i < n; i++) { r -= w[i]; if (r <= 0) return i; } return n - 1; }
  S.simGame = function (g) {
    var po = g.type === 'po';
    var T = [teamSide(g.home, po), teamSide(g.away, po)], box = {}, score = [0, 0];
    T.forEach(function (X) {
      X.fw.concat(X.de).forEach(function (p) { box[p.id] = { tid: X.tid, name: p.name, pos: p.pos, gp: 1, g: 0, a: 0, pts: 0, pm: 0, pim: 0, sog: 0, ppg: 0, toi: 0 }; });
      if (X.g) box[X.g.id] = { tid: X.tid, name: X.g.name, pos: 'G', gp: 1, gs: 1, w: 0, l: 0, otl: 0, sa: 0, sv: 0, ga: 0, so: 0, min: 0 };
    });
    var gkR = function (X) { return X.g ? (X.g.pos === 'G' ? X.g.r.gk : 40) : 30; };
    var pp = null, minute = 0, ot = 0, done = false;
    function onIce(X, side, mode) {
      var li, pi;
      if (mode === 'pp') { li = F.rand() < 0.6 ? 0 : 1; pi = F.rand() < 0.65 ? 0 : 1; }
      else if (mode === 'pk') { li = F.rand() < 0.55 ? 2 : 1; pi = F.rand() < 0.6 ? 1 : 0; }
      else if (mode === '3v3') { li = F.rand() < 0.6 ? 0 : 1; pi = 0; }
      else { li = lineIdx(FL, X.lines.length); pi = lineIdx(DP, X.pairs.length); }
      var f = (X.lines[Math.min(li, X.lines.length - 1)] || []).slice(0, mode === '3v3' ? 2 : 3), d = (X.pairs[Math.min(pi, X.pairs.length - 1)] || []).slice(0, mode === '3v3' ? 1 : 2);
      if (mode === 'pk') f = f.slice(0, 2);
      return f.concat(d);
    }
    function avgOf(arr, fn) { return arr.length ? F.avg(arr, fn) : 50; }
    function playMinute(mode, sudden) {
      var ice = [0, 1].map(function (i) { var m = mode; if (pp) m = pp.team === i ? 'pp' : 'pk'; return onIce(T[i], i, m); });
      ice.forEach(function (arr) { arr.forEach(function (p) { box[p.id].toi++; }); });
      var ev = [];
      [0, 1].forEach(function (i) {
        var O = ice[i], Dn = ice[1 - i];
        var off = 0.75 * avgOf(O.filter(function (p) { return p.pos !== 'D'; }), offOf) + 0.25 * avgOf(O.filter(function (p) { return p.pos === 'D'; }), offOf);
        var dfn = 0.4 * avgOf(Dn.filter(function (p) { return p.pos !== 'D'; }), defOf) + 0.6 * avgOf(Dn.filter(function (p) { return p.pos === 'D'; }), defOf);
        var lam = 0.46 * Math.exp((off - dfn) / 52) * (i === 0 && !g.neutral ? 1.06 : 1) * (1 + T[i].coach);
        if (pp) lam *= pp.team === i ? 2.3 : 0.3;
        if (mode === '3v3') lam *= 1.6;
        var n = F.poisson(lam);
        for (var s = 0; s < n; s++) ev.push(i);
        if (!pp && F.rand() < 0.052) ev.push(10 + i);
      });
      F.shuffle(ev);
      for (var e = 0; e < ev.length; e++) {
        var x = ev[e];
        if (x >= 10) { // penalty on team x-10
          var ti = x - 10; if (pp) continue;
          var who = pickW(ice[ti], function (p) { return Math.exp((p.r.phy - 70) / 15); }); box[who.id].pim += 2;
          pp = { team: 1 - ti, left: 2 };
          continue;
        }
        var O2 = ice[x], Dt = T[1 - x], sh = pickW(O2, function (p) { return Math.exp((p.r.sht - 75) / 42) * (p.pos === 'D' ? 0.62 : 1); });
        var b = box[sh.id], gb = Dt.g ? box[Dt.g.id] : null;
        b.sog++; if (gb) gb.sa++;
        var pg = 0.09 * Math.exp((sh.r.sht - 75) / 40) * Math.exp(-(gkR(Dt) - 80) / 58) * (pp && pp.team === x ? 1.45 : 1) * (mode === '3v3' ? 1.2 : 1);
        if (F.rand() < pg) {
          score[x]++; b.g++; b.pts++; if (gb) gb.ga++;
          var mates = O2.filter(function (p) { return p !== sh; });
          if (mates.length && F.rand() < 0.94) { var a1 = pickW(mates, function (p) { return Math.exp((p.r.pas - 70) / 11); }); box[a1.id].a++; box[a1.id].pts++;
            var m2 = mates.filter(function (p) { return p !== a1; }); if (m2.length && F.rand() < 0.8) { var a2 = pickW(m2, function (p) { return Math.exp((p.r.pas - 70) / 13); }); box[a2.id].a++; box[a2.id].pts++; } }
          var isPP = pp && pp.team === x;
          if (isPP) { b.ppg++; pp = null; }
          else { O2.forEach(function (p) { box[p.id].pm++; }); ice[1 - x].forEach(function (p) { box[p.id].pm--; }); }
          if (sudden) return true;
        } else if (gb) gb.sv++;
      }
      if (pp && --pp.left <= 0) pp = null;
      return false;
    }
    for (minute = 0; minute < 60; minute++) playMinute('5v5');
    var otMin = 0;
    if (score[0] === score[1]) {
      pp = null;
      if (po) {
        while (!done && otMin < 200) { ot = Math.floor(otMin / 20) + 1; done = playMinute('5v5', true); otMin++; }
      } else {
        ot = 1;
        for (var m = 0; m < 5 && !done; m++) { done = playMinute('3v3', true); otMin++; }
      }
    }
    var so = false;
    if (score[0] === score[1]) { // shootout
      so = true;
      var shooters = T.map(function (X) { return X.fw.concat(X.de).slice().sort(function (a, b) { return b.r.sht + b.r.hnd - a.r.sht - a.r.hnd; }); });
      var made = [0, 0], round = 0;
      while (round < 20) {
        [0, 1].forEach(function (i) { var s = shooters[i][round % shooters[i].length]; if (s && F.rand() < 0.31 * Math.exp((s.r.sht - 80) / 30) * Math.exp(-(gkR(T[1 - i]) - 80) / 40)) made[i]++; });
        round++;
        if (round >= 3 && made[0] !== made[1]) break;
      }
      if (made[0] === made[1]) made[F.rand() < 0.5 ? 0 : 1]++;
      score[made[0] > made[1] ? 0 : 1]++;
    }
    var win = score[0] > score[1] ? 0 : 1;
    T.forEach(function (X, i) {
      if (!X.g) return; var b = box[X.g.id]; b.min = 60 + otMin;
      if (i === win) { b.w = 1; if (b.ga === 0) b.so = 1; } else if ((ot || so) && !po) b.otl = 1; else b.l = 1;
    });
    var inj = [];
    for (var pid in box) {
      var bb = box[pid];
      if (F.rand() < (bb.pos === 'G' ? 0.001 : 0.0024)) inj.push({ pid: +pid, days: injDays(), type: F.pick(INJ) });
    }
    return { hs: score[0], as: score[1], ot: so ? 1 : ot, so: so, box: box, inj: inj };
  };
  var INJ = ['upper-body injury', 'lower-body injury', 'upper-body injury', 'lower-body injury', 'concussion', 'broken hand', 'knee sprain', 'groin strain', 'shoulder injury', 'illness', 'ankle sprain'];
  function injDays() { var r = F.rand(); return r < 0.5 ? F.randInt(2, 8) : r < 0.8 ? F.randInt(9, 25) : r < 0.95 ? F.randInt(26, 70) : F.randInt(80, 240); }

  // ---------- Summaries, news, awards ----------
  function isG(s) { return s.sa != null; }
  function svp(s) { return s.sa ? s.sv / s.sa : 0; }
  function gaa(s) { return s.min ? s.ga * 60 / s.min : 0; }
  function skLine(b) { var a = []; if (b.g) a.push(b.g + ' G'); if (b.a) a.push(b.a + ' A'); if (!a.length) a.push(b.sog + ' SOG'); return a.join(', '); }
  S.leaders = function (box, g) {
    var out = [];
    [g.away, g.home].forEach(function (tid) {
      var best = null, bv = -1;
      for (var pid in box) { var b = box[pid]; if (b.tid !== tid || isG(b)) continue; var v = b.pts * 3 + b.g + b.sog * 0.05; if (v > bv) { bv = v; best = pid; } }
      if (best) out.push({ pid: +best, tid: tid, t: skLine(box[best]) });
    });
    var gw = null; for (var p2 in box) { var b2 = box[p2]; if (isG(b2) && b2.w) gw = p2; }
    if (gw) out.push({ pid: +gw, tid: box[gw].tid, t: box[gw].sv + ' saves' + (box[gw].so ? ', shutout' : '') });
    return out;
  };
  S.bigGame = function (b) {
    var who = b.name + ' (' + F.teamAbbr(b.tid) + ')';
    if (isG(b)) return b.so && b.sv >= 42 ? who + ' stops all ' + b.sv + ' shots for a shutout' : null;
    if (b.g >= 4) return who + ' scores ' + b.g + ' goals';
    if (b.pts >= 6) return who + ' piles up ' + b.pts + ' points (' + b.g + ' G, ' + b.a + ' A)';
    return null;
  };
  S.statLine = function (s) {
    if (isG(s)) return s.w + ' W, ' + gaa(s).toFixed(2) + ' GAA, ' + svp(s).toFixed(3).replace(/^0/, '') + ' SV%';
    return s.g + ' G, ' + s.a + ' A, ' + s.pts + ' PTS';
  };
  S.perfScore = function (b) { return isG(b) ? b.sv * 0.15 - b.ga * 1.2 + (b.w ? 2 : 0) + (b.so ? 3 : 0) : b.g * 3 + b.a * 2 + b.pm * 0.5 + b.sog * 0.2; };
  function skScore(p, s, r) { return s.pts + s.g * 0.3 + (r.pct - 0.5) * 40; }
  function gScore(s) { return (svp(s) - 0.9) * 1500 + s.w * 0.7 - gaa(s) * 5; }
  function rookie(p) { if (p.real && !p.draft) return false; var L = F.L, n = 0; for (var k in p.stats) if (!/p$/.test(k) && +k < L.season) n += p.stats[k].gp || 0; return n < 25 && F.age(p) <= 26; }
  S.awards = [
    { key: 'hart', name: 'Hart Trophy (MVP)', filter: function (p, s) { return isG(s) ? s.gp >= 50 : s.gp >= 60; }, score: function (p, s, r) { return isG(s) ? gScore(s) + 30 + (r.pct - 0.5) * 40 : skScore(p, s, r); } },
    { key: 'artross', name: 'Art Ross Trophy (points)', filter: function (p, s) { return !isG(s); }, score: function (p, s) { return s.pts + s.g * 0.01; } },
    { key: 'richard', name: 'Rocket Richard Trophy (goals)', filter: function (p, s) { return !isG(s); }, score: function (p, s) { return s.g + s.pts * 0.001; } },
    { key: 'vezina', name: 'Vezina Trophy (goalie)', filter: function (p, s) { return isG(s) && s.gp >= 40; }, score: function (p, s) { return gScore(s); } },
    { key: 'norris', name: 'Norris Trophy (defenseman)', filter: function (p, s) { return p.pos === 'D' && s.gp >= 60; }, score: function (p, s) { return s.pts * 0.8 + (p.r.def - 70) * 1.2 + s.pm * 0.3 + s.toi / s.gp * 1.2; } },
    { key: 'calder', name: 'Calder Trophy (rookie)', filter: function (p, s) { return rookie(p) && (isG(s) ? s.gp >= 25 : s.gp >= 40); }, score: function (p, s) { return isG(s) ? s.w * 1.5 + (svp(s) - 0.9) * 800 : s.pts + s.g * 0.3; } },
    { key: 'selke', name: 'Selke Trophy (defensive forward)', filter: function (p, s) { return !isG(s) && p.pos !== 'D' && s.gp >= 60 && p.r.def >= p.r.sht - 3; }, score: function (p, s) { return p.r.def * 2 - p.r.sht + s.pm * 0.3; } },
    { key: 'adams', name: 'Jack Adams Award (coach)', team: true, score: function (t, r) { var n = F.L.teams.length; return r.pct - (0.5 + (n / 2 - (t.expRank || n / 2)) / n * 0.4); } }
  ];
  S.allLeague = { teams: 2, slots: ['C', 'W', 'W', 'D', 'D', 'G'], minGp: 45, name: function (i) { return 'NHL ' + ['First', 'Second'][i] + ' All-Star Team'; },
    score: function (p, s, r) { return isG(s) ? gScore(s) : s.pts + s.pm * 0.2 + (p.pos === 'D' ? s.pts * 0.4 + (p.r.def - 70) : 0); } };
  S.finalsMvp = 'Conn Smythe Trophy';
  S.finalsMvpAllRounds = true;
  // Divisional playoff format: top three in each division plus two wild cards per conference.
  S.playoffs = {
    confs: ['East', 'West'], seeds: 8, playIn: false, bracket: [[1, 8], [2, 3], [4, 7], [5, 6]], bestOf: [7, 7, 7, 7],
    names: ['First Round', 'Second Round', 'Conference Final', 'Stanley Cup Final'], homeByRecord: true,
    seedLabel: function (n) { return ['D1', 'D2', 'D3', 'D1', 'D2', 'D3', 'WC1', 'WC2'][n - 1] || n; },
    field: function (conf, st) {
      var divs = F.L.teams.filter(function (t) { return t.conf === conf; }).map(function (t) { return t.div; }).filter(function (d, i, a) { return a.indexOf(d) === i; });
      var tops = divs.map(function (d) { return F.sortTeams(F.divTeams(conf, d), st); });
      tops.sort(function (a, b) { return F.sortTeams([a[0], b[0]], st)[0] === a[0] ? -1 : 1; });
      var inn = tops[0].slice(0, 3).concat(tops[1].slice(0, 3));
      var wc = F.sortTeams(F.confTeams(conf).filter(function (t) { return inn.indexOf(t) < 0; }), st).slice(0, 2);
      return tops[0].slice(0, 3).concat(tops[1].slice(0, 3)).concat(wc);
    }
  };
  S.pct = function (r) { return r.gp ? (2 * r.w + r.otl) / (2 * r.gp) : 0; };
  S.points = function (r) { return 2 * r.w + r.otl; };
  S.rankKey = function (r) { return (2 * r.w + r.otl) - r.gp * 0.001 + r.w * 0.00001; };
  S.draft = { rounds: 7, classSize: 250, udfa: 25, newsPicks: 10, needW: 0.3, lottery: { teams: 16, picks: 2, maxJump: 10, odds: [185, 135, 115, 95, 85, 75, 65, 60, 50, 35, 30, 25, 20, 15, 5, 5] } };
  S.retireProb = function (age, ovr, fa) {
    var p = age <= 31 ? 0.003 : age === 32 ? 0.02 : age === 33 ? 0.04 : age === 34 ? 0.08 : age === 35 ? 0.13 : age === 36 ? 0.2 : age === 37 ? 0.3 : age === 38 ? 0.4 : 0.55;
    if (ovr >= 85) p *= 0.5; else if (ovr >= 78) p *= 0.75;
    if (fa && age >= 30) p = Math.min(0.95, p * 2.5 + 0.1);
    return p;
  };
  S.hofScore = function (p, c) { var aw = p.awards.filter(function (a) { return /hart|vezina|norris|conn|all1/.test(a.key) || a.key === 'fmvp'; }).length; return (c.pts || 0) / 1200 + (c.w || 0) / 450 + aw * 0.15; };
  S.notable = function (c) { return (c.pts || 0) > 300 || (c.gp || 0) > 500 || (c.w || 0) > 150; };
  S.coachChance = function (p) { return p.pos === 'C' || p.pos === 'D' ? 0.1 : 0.06; };

  // ---------- Records ----------
  function fmt0(v) { return Math.round(v).toLocaleString(); }
  S.seasonRecCats = [
    { id: 'g', label: 'Goals', k: 'g', fmt: fmt0 }, { id: 'a', label: 'Assists', k: 'a', fmt: fmt0 }, { id: 'pts', label: 'Points', k: 'pts', fmt: fmt0 },
    { id: 'pm', label: 'Plus/minus', k: 'pm', fmt: fmt0 }, { id: 'pim', label: 'Penalty minutes', k: 'pim', fmt: fmt0 },
    { id: 'w', label: 'Goalie wins', k: 'w', fmt: fmt0 }, { id: 'so', label: 'Shutouts', k: 'so', fmt: fmt0 }
  ];
  S.gameRecCats = [{ id: 'g', label: 'Goals', k: 'g' }, { id: 'a', label: 'Assists', k: 'a' }, { id: 'pts', label: 'Points', k: 'pts' }, { id: 'sv', label: 'Saves', k: 'sv' }];
  S.realRecords = { g: { v: 92, name: 'Wayne Gretzky (1981-82)' }, a: { v: 163, name: 'Wayne Gretzky (1985-86)' }, pts: { v: 215, name: 'Wayne Gretzky (1985-86)' },
    pm: { v: 124, name: 'Bobby Orr (1970-71)' }, pim: { v: 472, name: 'Dave Schultz (1974-75)' }, w: { v: 48, name: 'Martin Brodeur (2006-07)' }, so: { v: 22, name: 'George Hainsworth (1928-29)' } };
  S.realCareer = { g: { v: 897, name: 'Alex Ovechkin (through 2024-25)' }, a: { v: 1963, name: 'Wayne Gretzky' }, pts: { v: 2857, name: 'Wayne Gretzky' },
    w: { v: 691, name: 'Martin Brodeur' }, so: { v: 125, name: 'Martin Brodeur' } };
  S.realGame = { g: { v: 7, name: 'Joe Malone (1920)' }, a: { v: 7, name: 'Billy Taylor (1947) and Wayne Gretzky' }, pts: { v: 10, name: 'Darryl Sittler (1976)' },
    sv: { v: 80, name: 'Sam LoPresti (1941)' }, team_pts: { v: 16, name: 'Montreal Canadiens (1920)' } };
  S.realTeam = { wins: { v: 65, name: '2022-23 Boston Bruins (65-12-5)' } };

  // ---------- Display config ----------
  function pg(s, k, d) { return s.gp ? (s[k] / s.gp).toFixed(d == null ? 1 : d) : '-'; }
  function toi(s) { if (!s.gp) return '-'; var m = s.toi / s.gp; return Math.floor(m) + ':' + String(Math.round((m % 1) * 60)).padStart(2, '0'); }
  var SK = [{ t: 'GP', f: function (s) { return s.gp; } }, { t: 'G', f: function (s) { return s.g || 0; } }, { t: 'A', f: function (s) { return s.a || 0; } }, { t: 'PTS', f: function (s) { return s.pts || 0; } },
    { t: '+/-', f: function (s) { return (s.pm > 0 ? '+' : '') + (s.pm || 0); } }, { t: 'PIM', f: function (s) { return s.pim || 0; } }, { t: 'PPG', f: function (s) { return s.ppg || 0; } },
    { t: 'SOG', f: function (s) { return s.sog || 0; } }, { t: 'SH%', f: function (s) { return s.sog ? (s.g / s.sog * 100).toFixed(1) : '-'; } }, { t: 'TOI', f: toi }];
  var GK = [{ t: 'GP', f: function (s) { return s.gp; } }, { t: 'W', f: function (s) { return s.w || 0; } }, { t: 'L', f: function (s) { return s.l || 0; } }, { t: 'OTL', f: function (s) { return s.otl || 0; } },
    { t: 'GAA', f: function (s) { return gaa(s).toFixed(2); } }, { t: 'SV%', f: function (s) { return svp(s).toFixed(3).replace(/^0/, ''); } }, { t: 'SO', f: function (s) { return s.so || 0; } }, { t: 'SA', f: function (s) { return s.sa || 0; } }];
  function goalie(p) { return p.pos === 'G'; }
  S.ui = {
    accent: '#5aa9e6', mark: 'NHL',
    statCols: SK, statColsBy: { s: SK, g: GK }, statGroup: function (p) { return p.pos === 'G' ? 'g' : 's'; }, statGroupNames: { s: 'Skaters', g: 'Goalies' },
    boxGroups: [
      { t: 'skaters', filter: function (b) { return b.pos !== 'G'; }, sort: function (a, b) { return b.pts - a.pts || b.toi - a.toi; },
        cols: [{ t: 'G', f: function (b) { return b.g; } }, { t: 'A', f: function (b) { return b.a; } }, { t: 'PTS', f: function (b) { return b.pts; } }, { t: '+/-', f: function (b) { return (b.pm > 0 ? '+' : '') + b.pm; } },
          { t: 'SOG', f: function (b) { return b.sog; } }, { t: 'PIM', f: function (b) { return b.pim; } }, { t: 'PPG', f: function (b) { return b.ppg; } }, { t: 'TOI', f: function (b) { return b.toi; } }] },
      { t: 'goalie', filter: function (b) { return b.pos === 'G'; }, cols: [{ t: 'SA', f: function (b) { return b.sa; } }, { t: 'SV', f: function (b) { return b.sv; } }, { t: 'GA', f: function (b) { return b.ga; } },
        { t: 'SV%', f: function (b) { return b.sa ? (b.sv / b.sa).toFixed(3).replace(/^0/, '') : '-'; } }, { t: 'MIN', f: function (b) { return b.min; } }, { t: 'DEC', f: function (b) { return b.w ? 'W' : b.otl ? 'OTL' : 'L'; } }] }
    ],
    boxSort: function (a, b) { return b.pts - a.pts; },
    leaderCats: [
      { t: 'Points', f: function (s) { return s.pts || 0; }, d: 0, total: true, filter: function (p, s) { return !isG(s); } },
      { t: 'Goals', f: function (s) { return s.g || 0; }, d: 0, total: true, filter: function (p, s) { return !isG(s); } },
      { t: 'Assists', f: function (s) { return s.a || 0; }, d: 0, total: true, filter: function (p, s) { return !isG(s); } },
      { t: 'Plus/minus', f: function (s) { return s.pm || 0; }, d: 0, total: true, filter: function (p, s) { return !isG(s); } },
      { t: 'Power-play goals', f: function (s) { return s.ppg || 0; }, d: 0, total: true, filter: function (p, s) { return !isG(s); } },
      { t: 'Points by a defenseman', f: function (s) { return s.pts || 0; }, d: 0, total: true, filter: function (p, s) { return p.pos === 'D' && !isG(s); } },
      { t: 'Goalie wins', f: function (s) { return s.w || 0; }, d: 0, total: true, filter: function (p, s) { return isG(s); } },
      { t: 'Goals-against average', f: gaa, d: 2, asc: true, minGp: 0.35, filter: function (p, s) { return isG(s); } },
      { t: 'Save percentage', f: svp, d: 3, minGp: 0.35, filter: function (p, s) { return isG(s); } },
      { t: 'Shutouts', f: function (s) { return s.so || 0; }, d: 0, total: true, filter: function (p, s) { return isG(s); } }
    ],
    leaderMinGp: 0.5,
    careerCols: ['g', 'a', 'pts', 'w', 'so'],
    recNames: { g: 'Goals', a: 'Assists', pts: 'Points', w: 'Goalie wins', so: 'Shutouts' },
    dashLeaders: [{ t: 'Points', f: function (s) { return s.pts || 0; }, d: 0, filter: function (p, s) { return !isG(s); } }, { t: 'Goals', f: function (s) { return s.g || 0; }, d: 0, filter: function (p, s) { return !isG(s); } },
      { t: 'Goalie wins', f: function (s) { return s.w || 0; }, d: 0, minGp: 0.3, filter: function (p, s) { return isG(s); } }, { t: 'SV%', f: svp, d: 3, minGp: 0.3, filter: function (p, s) { return isG(s) && s.gp >= 8; } }],
    standCols: function (r) { return [r.gp, r.w, r.l, r.otl, '<b>' + r.pts + '</b>']; }, standHead: ['GP', 'W', 'L', 'OTL', 'PTS'], noGB: true,
    forLabel: 'GF/G', agLabel: 'GA/G', scoreUnit: 'goals', periodName: 'OT', resLabel: 'Reserve list',
    confNote: 'Top three in each division plus two wild cards make the playoffs (shown in bold).'
  };
  void goalie;

  // ---------- Newsroom wording (core/story.js) ----------
  S.story = {
    beat: 'NHL', began: 'at the real 2026 NHL Draft with real 2025-26 rosters', after: 'that draft', close: 1,
    notes: ['The data holds final scores and box scores, with no goal times or order. Never describe a specific goal, save or period score as fact.', 'Records read wins-losses-overtime losses.']
  };
})(this.FO = this.FO || {});

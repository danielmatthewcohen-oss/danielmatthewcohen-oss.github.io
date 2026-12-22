// NBA sport definition: rules, ratings, schedule formula and a possession-by-possession game simulator.
(function (F) {
  'use strict';
  var D = F.NBA_DATA;
  var S = F.S = {
    id: 'nba', short: 'NBA', name: 'NBA League Simulator', title: 'NBA championship', currency: '$',
    startSeason: 2026, startPhase: 'draft', defaultNat: 'us', coachTitle: 'Head coach', gmTitle: 'General manager',
    startNote: 'The league opens at the 2026 NBA Draft with rosters as of the 2025-26 season. Draft, re-sign, chase free agents, then play the 2026-27 season.',
    seasonLabel: function (y) { return y + '-' + String((y + 1) % 100).padStart(2, '0'); },
    cap: { type: 'soft', cap: 165.0, tax: 201.0, apron: 209.0, apron2: 222.0, min: 1.27, mle: 14.9, growth: 0.065 },
    newsOvr: 78, starOvr: 84, replOvr: 62, peakAge: 27, growth: 2.3, potPull: 0.16, devSd: 2.0,
    devCurve: [[19, 2.6], [21, 1.8], [23, 0.9], [25, 0], [27, -0.7], [29, -1.5], [31, -2.6], [33, -3.6], [35, -4.6], [38, -6]],
    rosterMax: 15, rosterMin: 13, minHealthy: 10, rotation: 9, starterBar: 75,
    rosterTarget: { G: 5, F: 6, C: 3 }, starters: { G: 2, F: 2, C: 1 },
    posGroup: function (pos) { return pos === 'PG' || pos === 'SG' ? 'G' : pos === 'C' ? 'C' : 'F'; },
    posGroupAward: function () { return 'X'; },
    groupPos: function (g) { return g === 'G' ? F.pick(['PG', 'SG']) : g === 'F' ? F.pick(['SF', 'PF']) : 'C'; },
    depthOvr: [61, 4, 52, 68], depthAge: [21, 31],
    upgradeSlot: 6, keepCore: 2, valueScale: 0.1, pickTop: 55, pickDecay: 8, surplusW: 0.4,
    deadlineDay: 108, rookieAge: 20, draftAge: 19, maxYears: 5,
    faDays: ['July 1 (moratorium)', 'July 2', 'July 3', 'July 6', 'Mid-July', 'Late July', 'August', 'September'], faKeep: 70,
    coachStyles: ['offensive innovator', 'defensive coach', 'player developer', 'pace-and-space', 'grit and grind', 'veteran motivator'],
    gmStyles: ['analytics', 'star chaser', 'draft-and-develop', 'win-now', 'patient builder'],
    lineType: 'spread', lineK: 2.5, hca: 2.4, lineSd: 12,
    otLoss: false, hofWait: 3
  };
  S.staffAge = D.staffAge;
  S.teams = D.teams.map(function (t) { return { abbr: t[0], city: t[1], name: t[2], conf: t[3], div: t[4], colors: [t[5], t[6]], market: t[7], coach: t[8], gm: t[9] }; });

  // ---------- Ratings ----------
  S.attrs = ['ins', 'mid', 'thr', 'pas', 'hnd', 'reb', 'idf', 'pdf', 'ath'];
  S.attrNames = { ins: 'Inside scoring', mid: 'Mid-range', thr: 'Three-point', pas: 'Passing', hnd: 'Ball handling', reb: 'Rebounding', idf: 'Interior defense', pdf: 'Perimeter defense', ath: 'Athleticism' };
  var W = {
    PG: { ins: 0.10, mid: 0.12, thr: 0.18, pas: 0.20, hnd: 0.14, reb: 0.03, idf: 0.02, pdf: 0.13, ath: 0.08 },
    SG: { ins: 0.12, mid: 0.15, thr: 0.22, pas: 0.10, hnd: 0.10, reb: 0.04, idf: 0.03, pdf: 0.14, ath: 0.10 },
    SF: { ins: 0.14, mid: 0.12, thr: 0.17, pas: 0.08, hnd: 0.07, reb: 0.09, idf: 0.07, pdf: 0.15, ath: 0.11 },
    PF: { ins: 0.18, mid: 0.10, thr: 0.11, pas: 0.07, hnd: 0.05, reb: 0.15, idf: 0.14, pdf: 0.10, ath: 0.10 },
    C: { ins: 0.22, mid: 0.05, thr: 0.05, pas: 0.07, hnd: 0.03, reb: 0.22, idf: 0.24, pdf: 0.04, ath: 0.08 }
  };
  var PROF = {
    PG: { ins: -6, mid: 2, thr: 4, pas: 10, hnd: 10, reb: -14, idf: -18, pdf: 2, ath: 2 },
    SG: { ins: -3, mid: 3, thr: 7, pas: 1, hnd: 3, reb: -10, idf: -14, pdf: 3, ath: 2 },
    SF: { ins: 0, mid: 0, thr: 2, pas: -2, hnd: -2, reb: -3, idf: -6, pdf: 4, ath: 3 },
    PF: { ins: 4, mid: -2, thr: -4, pas: -5, hnd: -7, reb: 6, idf: 4, pdf: -2, ath: 1 },
    C: { ins: 8, mid: -8, thr: -14, pas: -6, hnd: -12, reb: 12, idf: 12, pdf: -10, ath: 0 }
  };
  var TAG = { '3': { thr: 10 }, S: { ins: 5, mid: 6, thr: 3 }, P: { pas: 11, hnd: 5 }, D: { pdf: 10, idf: 4 }, R: { reb: 11 }, B: { idf: 12 }, A: { ath: 10, ins: 3 }, U: { thr: 22, mid: 6 } };
  S.ovr = function (pos, r) { var w = W[pos] || W.SF, s = 0; for (var k in w) s += w[k] * r[k]; return s; };
  S.genRatings = function (pos, ovr, tags) {
    var r = {}, pr = PROF[pos] || PROF.SF;
    S.attrs.forEach(function (k) { r[k] = ovr + pr[k] + F.gauss(0, 4); });
    (tags || '').split('').forEach(function (t) { var a = TAG[t]; if (a) for (var k in a) r[k] += a[k]; });
    return r;
  };
  S.ageAttrs = function (p, age) { if (age >= 31) { p.r.ath -= F.randInt(1, 3); } };
  // Team strength on the player-rating scale: weighted top-10, stars matter most.
  var SW = [0.2, 0.17, 0.15, 0.13, 0.11, 0.08, 0.06, 0.05, 0.03, 0.02];
  S.strength = function (ps) {
    var a = ps.filter(function (p) { return !p.res; }).map(function (p) { return p.ovr; }).sort(function (x, y) { return y - x; });
    var s = 0; for (var i = 0; i < SW.length; i++) s += SW[i] * (a[i] != null ? a[i] : 50);
    return s;
  };

  // ---------- Money ----------
  var MV = [[60, 0], [64, 0.012], [68, 0.028], [72, 0.05], [75, 0.075], [78, 0.11], [81, 0.155], [84, 0.205], [87, 0.26], [90, 0.31], [93, 0.35]];
  S.marketValue = function (p, age) {
    var frac = F.interp(MV, p.ovr);
    var af = age <= 25 ? 1.06 : age <= 29 ? 1 : age === 30 ? 0.95 : age === 31 ? 0.88 : age === 32 ? 0.8 : age === 33 ? 0.7 : age <= 35 ? 0.55 : 0.4;
    var youth = age <= 24 ? Math.max(0, p.pot - p.ovr) * 0.003 : 0;
    return (frac + youth) * af * S.cap.cap;
  };
  S.maxSalary = function (p) { var y = p.yrs || 0; return S.cap.cap * (y >= 10 ? 0.35 : y >= 7 ? 0.30 : 0.25); };
  S.rookieDeal = function (pick, round) {
    if (round === 1) return { amt: Math.max(2.4, 13.8 * Math.exp(-(pick - 1) / 9.5)), yrs: 4 };
    return { amt: S.cap.min * 1.05, yrs: 2 };
  };

  // ---------- League setup ----------
  S.loadRosters = function (L) {
    L.teams.forEach(function (t) {
      (D.rosters[t.abbr] || []).forEach(function (line) {
        var a = line.split('|'), yrs = +a[5], age = +a[2];
        F.makePlayer({ name: a[0], pos: a[1], age: age, ovr: +a[3], tid: t.id, amt: +a[4], exp: L.season - 1 + yrs, real: true, tags: a[6] || '', yrs: Math.max(0, age - 20) });
      });
    });
    D.dead.forEach(function (d) { var t = L.teams.find(function (x) { return x.abbr === d[0]; }); L.dead.push({ tid: t.id, amt: d[2], from: L.season, exp: d[3], name: d[1] }); });
  };
  S.genFreeAgents = function () {
    for (var i = 0; i < 45; i++) {
      var pos = F.pick(['PG', 'SG', 'SF', 'PF', 'C']), age = F.randInt(23, 33);
      var p = F.makePlayer({ name: F.randName('us'), pos: pos, age: age, ovr: Math.round(F.clamp(F.gauss(62, 4), 52, 71)), tid: -1 });
      p.ask = F.marketValue(p);
    }
  };
  S.realProspects = function () { return D.prospects2026; };
  S.genProspect = function (i, n) {
    var top = Math.max(0, 1 - i / 40);
    var age = F.pick([19, 19, 19, 20, 20, 21, 22, 23]);
    var ovr = Math.round(F.clamp(F.gauss(52 + top * 10 + (age - 19) * 1.5, 4), 42, 72));
    var pot = Math.round(F.clamp(ovr + F.gauss(11 + top * 8 - (age - 19) * 2.5, 5), ovr + 2, 95));
    var nat = F.chance(0.22) ? F.pick(['es', 'fr', 'slav', 'af', 'de', 'latin']) : 'us';
    return { pos: F.pick(['PG', 'SG', 'SF', 'PF', 'C']), age: age, ovr: ovr, pot: pot, nat: nat, college: nat === 'us' ? F.pick(COLLEGES) : F.pick(INTL) };
  };
  var COLLEGES = ['Duke', 'Kentucky', 'Kansas', 'North Carolina', 'UConn', 'Gonzaga', 'Arizona', 'Houston', 'Baylor', 'Alabama', 'Tennessee', 'Auburn', 'Michigan State', 'Purdue',
    'UCLA', 'Villanova', 'Texas', 'Arkansas', 'Indiana', 'Florida', 'Marquette', 'Creighton', 'Illinois', 'Iowa State', 'Texas Tech', 'BYU', 'Michigan', 'Ohio State', 'USC', 'Oregon',
    'Louisville', 'Syracuse', 'St. John\'s', 'Virginia', 'Wisconsin', 'San Diego State', 'Memphis', 'Xavier', 'G League Ignite', 'Overtime Elite'];
  var INTL = ['Real Madrid', 'Barcelona', 'ASVEL', 'Mega Basket', 'Partizan', 'Olympiacos', 'Bayern Munich', 'Paris Basketball', 'Ratiopharm Ulm', 'Fenerbahce', 'Melbourne United', 'NZ Breakers', 'Joventut'];
  S.afterCreate = function (L) {
    F.genClass(L.season);
    var order = D.worstFirst2026.map(function (ab) { return L.teams.find(function (t) { return t.abbr === ab; }).id; });
    F.setDraftOrderFrom(L.season, order);
    F.startDraft();
  };

  // ---------- Schedule: 82 games (4 vs division, 3-4 vs rest of conference, 2 vs other conference) ----------
  S.seasonStart = function (y) { return [y, 10, 20]; };
  S.scheduleOpts = function () { return { days: 174, breaks: [[116, 7]], rest: 0.56, maxPerDay: 15, noise: 0.3 }; };
  S.matchups = function (season) {
    var L = F.L, units = [], odd = [];
    var byDiv = {};
    L.teams.forEach(function (t) { var k = t.conf + '|' + t.div; (byDiv[k] || (byDiv[k] = [])).push(t.id); });
    function add(a, b, ha, hb) { for (var i = 0; i < ha; i++) units.push({ t: [a, b], games: [[a, b]] }); for (var j = 0; j < hb; j++) units.push({ t: [a, b], games: [[b, a]] }); }
    var confs = {}; L.teams.forEach(function (t) { (confs[t.conf] || (confs[t.conf] = [])).push(t.div); });
    for (var c in confs) {
      var divs = confs[c].filter(function (d, i, a) { return a.indexOf(d) === i; }).sort();
      // three-game pairs: rotate which non-division opponents get 3 games each season
      var three = {};
      var A = byDiv[c + '|' + divs[0]], B = byDiv[c + '|' + divs[1]], C = byDiv[c + '|' + divs[2]], s = season % 5;
      function mark(X, Y, set) { X.forEach(function (x, i) { Y.forEach(function (y, j) { if (set.indexOf(((j - i - s) % 5 + 5) % 5) >= 0) three[Math.min(x, y) + '-' + Math.max(x, y)] = 1; }); }); }
      mark(A, B, [0, 1]); mark(B, C, [0, 1]); mark(A, C, [2, 3]);
      divs.forEach(function (d1, i1) {
        divs.forEach(function (d2, i2) {
          if (i2 < i1) return;
          var X = byDiv[c + '|' + d1], Y = byDiv[c + '|' + d2];
          X.forEach(function (x) { Y.forEach(function (y) {
            if (d1 === d2 && y <= x) return;
            if (d1 === d2) { add(x, y, 2, 2); return; }
            if (three[Math.min(x, y) + '-' + Math.max(x, y)]) { add(x, y, 1, 1); odd.push([x, y]); }
            else add(x, y, 2, 2);
          }); });
        });
      });
    }
    // other conference: home and away
    L.teams.forEach(function (a) { L.teams.forEach(function (b) { if (a.id < b.id && a.conf !== b.conf) add(a.id, b.id, 1, 1); }); });
    F.orientOdd(odd).forEach(function (e) { units.push({ t: [e[0], e[1]], games: [[e[0], e[1]]] }); });
    return units;
  };

  // ---------- Game simulation ----------
  function rotation(tid) {
    var ps = F.active(tid).filter(function (p) { return !p.inj; }).sort(function (a, b) { return b.ovr - a.ovr; });
    if (ps.length < 8) ps = ps.concat(F.active(tid).filter(function (p) { return p.inj; }).sort(function (a, b) { return a.inj.days - b.inj.days; }).slice(0, 8 - ps.length));
    var rot = ps.slice(0, 10);
    var w = rot.map(function (p, i) { return Math.pow(Math.max(2, p.ovr - 50), 1.7) * (i < 5 ? 1.25 : 1) * F.clamp(F.gauss(1, 0.08), 0.8, 1.2); });
    var m = w.map(function () { return 0; }), left = 240, free = rot.map(function (x, i) { return i; });
    for (var it = 0; it < 6 && free.length; it++) {
      var tw = F.sum(free, function (i) { return w[i]; }), next = [], over = 0;
      free.forEach(function (i) { m[i] += left * w[i] / tw; });
      left = 0;
      free.forEach(function (i) { if (m[i] > 37) { over += m[i] - 37; m[i] = 37; } else next.push(i); });
      left = over; free = next;
      if (left < 0.01) break;
    }
    return rot.map(function (p, i) { return { p: p, m: m[i], start: i < 5 }; });
  }
  function teamSide(tid) {
    var rot = rotation(tid), T = { tid: tid, rot: rot, uw: [], pw: [], rw: [], sw: [], bw: [], mw: [] }, agg = { hnd: 0, pdf: 0, idf: 0, reb: 0, ath: 0 };
    rot.forEach(function (x) {
      var r = x.p.r, f = x.m / 240;
      for (var k in agg) agg[k] += r[k] * f;
      var scr = 0.4 * Math.max(r.ins, r.mid, r.thr) + 0.25 * r.ins + 0.15 * r.mid + 0.2 * r.thr;
      T.uw.push(x.m * Math.exp((0.5 * x.p.ovr + 0.5 * scr - 72) / 40));
      T.pw.push(x.m * Math.exp((r.pas - 70) / 17));
      T.rw.push(x.m * Math.exp((r.reb - 70) / 34));
      T.sw.push(x.m * Math.exp((r.pdf - 70) / 26));
      T.bw.push(x.m * Math.exp((r.idf - 70) / 13));
      T.mw.push(x.m);
    });
    T.a = agg;
    var hc = F.Staff && F.Staff.of(tid, 'HC');
    T.coach = hc ? (hc.rating - 70) * 0.0008 : 0;
    return T;
  }
  function pickIdx(w, excl) {
    var tot = 0, i; for (i = 0; i < w.length; i++) if (i !== excl) tot += w[i];
    var r = F.rand() * tot;
    for (i = 0; i < w.length; i++) { if (i === excl) continue; r -= w[i]; if (r <= 0) return i; }
    return w.length - 1 === excl ? 0 : w.length - 1;
  }
  function ftPct(r) { return F.clamp(0.5 + (0.45 * r.mid + 0.55 * r.thr - 50) * 0.0085, 0.42, 0.93); }
  S.simGame = function (g) {
    var H = teamSide(g.home), A = teamSide(g.away), box = {};
    [H, A].forEach(function (T) {
      T.rot.forEach(function (x) {
        box[x.p.id] = { tid: T.tid, name: x.p.name, pos: x.p.pos, gp: x.m > 0 ? 1 : 0, gs: x.start ? 1 : 0, min: Math.round(x.m), pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, orb: 0, drb: 0, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0 };
      });
    });
    function L(T, i) { return box[T.rot[i].p.id]; }
    var score = [0, 0];
    var hb = g.neutral ? 0 : 1;
    function poss(O, Dd, oi) {
      var home = oi === 0 ? hb : -hb;
      var pTov = 0.142 - (O.a.hnd - 70) * 0.0024 + (Dd.a.pdf - 70) * 0.0016 - home * 0.004 - O.coach * 2;
      if (F.rand() < pTov) {
        var ti = pickIdx(O.uw); L(O, ti).tov++;
        if (F.rand() < 0.57) L(Dd, pickIdx(Dd.sw)).stl++;
        return;
      }
      for (var shot = 0; shot < 4; shot++) {
        var si = pickIdx(O.uw), sp = O.rot[si].p, r = sp.r, ln = L(O, si);
        var pFoul = 0.088 + (r.ins - 70) * 0.0014 + (r.ath - 70) * 0.0008;
        var p3 = F.clamp(0.175 + (r.thr - 55) * 0.0105, 0.01, 0.66);
        var is3 = F.rand() < p3;
        if (F.rand() < pFoul) {
          var n = is3 && F.rand() < 0.12 ? 3 : 2, fp = ftPct(r);
          L(Dd, pickIdx(Dd.mw)).pf++;
          for (var k = 0; k < n; k++) { ln.fta++; if (F.rand() < fp) { ln.ftm++; ln.pts++; score[oi]++; } }
          return;
        }
        var rim = !is3 && F.rand() < r.ins / (r.ins + 0.8 * r.mid);
        var pm = is3 ? 0.325 + (r.thr - 75) * 0.0040 - (Dd.a.pdf - 72) * 0.0018
          : rim ? 0.63 + (r.ins - 75) * 0.0040 - (Dd.a.idf - 72) * 0.0040
            : 0.415 + (r.mid - 75) * 0.0036 - (Dd.a.pdf - 72) * 0.0015;
        if (is3) pm = Math.min(pm, 0.44);
        pm += home * 0.0045 + O.coach;
        ln.fga++; if (is3) ln.tpa++;
        if (F.rand() < pm) {
          var pts = is3 ? 3 : 2;
          ln.fgm++; if (is3) ln.tpm++; ln.pts += pts; score[oi] += pts;
          if (F.rand() < (is3 ? 0.84 : rim ? 0.56 : 0.58)) L(O, pickIdx(O.pw, si)).ast++;
          if (rim && F.rand() < 0.065) { L(Dd, pickIdx(Dd.mw)).pf++; ln.fta++; if (F.rand() < ftPct(r)) { ln.ftm++; ln.pts++; score[oi]++; } }
          return;
        }
        if (!is3 && F.rand() < (rim ? 0.27 : 0.08) * Math.pow(Dd.a.idf / 72, 2)) L(Dd, pickIdx(Dd.bw)).blk++;
        var pOr = 0.245 + (O.a.reb - Dd.a.reb) * 0.004;
        if (F.rand() < pOr) { var ri = pickIdx(O.rw); L(O, ri).orb++; L(O, ri).reb++; continue; }
        var di = pickIdx(Dd.rw); L(Dd, di).drb++; L(Dd, di).reb++;
        return;
      }
    }
    var pace = Math.round(F.gauss(103 + ((H.a.ath + A.a.ath) / 2 - 72) * 0.15, 3.5));
    for (var i = 0; i < pace; i++) { poss(H, A, 0); poss(A, H, 1); }
    var ot = 0;
    while (score[0] === score[1] && ot < 6) {
      ot++;
      var n = Math.round(F.gauss(10.5, 1.2));
      for (var j = 0; j < n; j++) { poss(H, A, 0); poss(A, H, 1); }
      [H, A].forEach(function (T) { T.rot.forEach(function (x, ix) { if (ix < 6) box[x.p.id].min += Math.round(5 * x.m / 48 * 1.2); }); });
    }
    if (score[0] === score[1]) score[F.rand() < 0.5 ? 0 : 1]++;
    // a few non-shooting fouls
    [H, A].forEach(function (T) { for (var f = 0; f < 7; f++) L(T, pickIdx(T.mw)).pf++; });
    var inj = [];
    for (var pid in box) {
      var b = box[pid];
      var cats = [b.pts, b.reb, b.ast, b.stl, b.blk].filter(function (v) { return v >= 10; }).length;
      b.dd = cats >= 2 ? 1 : 0; b.td = cats >= 3 ? 1 : 0;
      if (b.min > 0 && F.rand() < 0.0027 * b.min / 30) inj.push({ pid: +pid, days: injDays(), type: F.pick(INJ) });
    }
    return { hs: score[0], as: score[1], ot: ot, box: box, inj: inj };
  };
  var INJ = ['ankle sprain', 'hamstring strain', 'knee soreness', 'back spasms', 'calf strain', 'groin strain', 'foot sprain', 'concussion protocol', 'wrist injury', 'hip soreness', 'shoulder sprain', 'illness'];
  function injDays() { var r = F.rand(); return r < 0.55 ? F.randInt(1, 6) : r < 0.82 ? F.randInt(7, 21) : r < 0.96 ? F.randInt(22, 60) : F.randInt(70, 260); }

  // ---------- Game summaries, news, awards ----------
  function line3(b) { var a = [b.pts + ' pts']; if (b.reb >= 5) a.push(b.reb + ' reb'); if (b.ast >= 4) a.push(b.ast + ' ast'); if (b.blk >= 4) a.push(b.blk + ' blk'); if (b.tpm >= 5) a.push(b.tpm + ' 3PM'); return a.join(', '); }
  S.leaders = function (box, g) {
    var out = [], used = {};
    [g.away, g.home].forEach(function (tid) {
      var best = null; for (var pid in box) { var b = box[pid]; if (b.tid === tid && (!best || b.pts > box[best].pts)) best = pid; }
      if (best) { out.push({ pid: +best, tid: tid, t: line3(box[best]) }); used[best] = 1; }
    });
    var x = null; for (var pid2 in box) { var b2 = box[pid2]; if (used[pid2]) continue; var v = b2.reb + b2.ast * 1.2; if (v >= 14 && (!x || v > box[x].reb + box[x].ast * 1.2)) x = pid2; }
    if (x) out.push({ pid: +x, tid: box[x].tid, t: box[x].pts + ' pts, ' + box[x].reb + ' reb, ' + box[x].ast + ' ast' });
    return out;
  };
  S.bigGame = function (b) {
    var who = b.name + ' (' + F.teamAbbr(b.tid) + ')';
    if (b.pts >= 52) return who + ' erupts for ' + b.pts + ' points (' + b.fgm + '-' + b.fga + ' FG, ' + b.tpm + ' threes)';
    if (b.td && b.pts >= 30) return who + ' posts a ' + b.pts + '-' + b.reb + '-' + b.ast + ' triple-double';
    if (b.reb >= 25) return who + ' grabs ' + b.reb + ' rebounds';
    if (b.ast >= 19) return who + ' dishes ' + b.ast + ' assists';
    if (b.blk >= 9) return who + ' blocks ' + b.blk + ' shots';
    return null;
  };
  function pg(s, k) { return s.gp ? s[k] / s.gp : 0; }
  S.statLine = function (s) { return pg(s, 'pts').toFixed(1) + ' PPG, ' + pg(s, 'reb').toFixed(1) + ' RPG, ' + pg(s, 'ast').toFixed(1) + ' APG'; };
  S.perfScore = function (b) { return b.pts + 1.2 * b.reb + 1.5 * b.ast + 2 * b.stl + 2 * b.blk - 1.2 * b.tov; };
  function prod(s) { return (s.pts + 1.1 * s.reb + 1.4 * s.ast + 1.8 * s.stl + 1.8 * s.blk - 1.2 * s.tov - 0.4 * (s.fga - s.fgm)) / s.gp; }
  S.awards = [
    { key: 'mvp', name: 'Most Valuable Player', filter: function (p, s) { return s.gp >= 65; }, score: function (p, s, r) { return prod(s) * (0.55 + r.pct); } },
    { key: 'dpoy', name: 'Defensive Player of the Year', filter: function (p, s) { return s.gp >= 65; }, score: function (p, s, r) { return (2.2 * s.stl + 2.5 * s.blk + 0.35 * s.drb) / s.gp + (Math.max(p.r.idf, p.r.pdf) - 70) * 0.07 + r.pct; } },
    { key: 'roy', name: 'Rookie of the Year', filter: function (p) { return p.draft && p.draft.year === F.L.season; }, score: function (p, s) { return prod(s) * Math.min(1, s.gp / 60); } },
    { key: 'smoy', name: 'Sixth Man of the Year', filter: function (p, s) { return s.gp >= 50 && s.gs / s.gp < 0.3; }, score: function (p, s) { return prod(s); } },
    { key: 'mip', name: 'Most Improved Player', filter: function (p, s) { var o = p.stats[String(F.L.season - 1)]; return s.gp >= 55 && o && o.gp >= 30; }, score: function (p, s) { var o = p.stats[String(F.L.season - 1)]; return prod(s) - prod(o); } },
    { key: 'coy', name: 'Coach of the Year', team: true, score: function (t, r) { var n = F.L.teams.length; return r.pct - (0.5 + (n / 2 - (t.expRank || n / 2)) / n * 0.55); } }
  ];
  S.allLeague = { teams: 3, slots: ['X', 'X', 'X', 'X', 'X'], minGp: 65, name: function (i) { return 'All-NBA ' + ['First', 'Second', 'Third'][i] + ' Team'; }, score: function (p, s, r) { return prod(s) * (0.8 + r.pct * 0.4); } };
  S.finalsMvp = 'Finals MVP';
  S.playoffs = { confs: ['East', 'West'], seeds: 8, playIn: true, bracket: [[1, 8], [4, 5], [2, 7], [3, 6]], bestOf: [7, 7, 7, 7], names: ['First Round', 'Conference Semifinals', 'Conference Finals', 'NBA Finals'] };
  S.draft = { rounds: 2, classSize: 80, udfa: 12, newsPicks: 14, lottery: { teams: 14, picks: 4, odds: [140, 140, 140, 125, 105, 90, 75, 60, 45, 30, 20, 15, 10, 5] } };
  S.retireProb = function (age, ovr, fa) {
    var p = age <= 30 ? 0.003 : age <= 32 ? 0.03 : age === 33 ? 0.07 : age === 34 ? 0.12 : age === 35 ? 0.2 : age === 36 ? 0.3 : age === 37 ? 0.42 : 0.6;
    if (ovr >= 82) p *= 0.45; else if (ovr >= 76) p *= 0.75;
    if (fa && age >= 29) p = Math.min(0.95, p * 2.5 + 0.08);
    return p;
  };
  S.hofScore = function (p, c) { var aw = p.awards.filter(function (a) { return /mvp|all1|all2|fmvp|dpoy/.test(a.key); }).length; return (c.pts || 0) / 22000 + aw * 0.12; };
  S.notable = function (c) { return (c.pts || 0) > 6000 || (c.gp || 0) > 500; };
  S.coachChance = function (p) { return p.pos === 'PG' ? 0.14 : 0.08; };

  // ---------- Records ----------
  function fmt0(v) { return Math.round(v).toLocaleString(); }
  S.seasonRecCats = [
    { id: 'pts', label: 'Points', k: 'pts', fmt: fmt0 }, { id: 'reb', label: 'Rebounds', k: 'reb', fmt: fmt0 }, { id: 'ast', label: 'Assists', k: 'ast', fmt: fmt0 },
    { id: 'stl', label: 'Steals', k: 'stl', fmt: fmt0 }, { id: 'blk', label: 'Blocks', k: 'blk', fmt: fmt0 }, { id: 'tpm', label: 'Three-pointers made', k: 'tpm', fmt: fmt0 },
    { id: 'ppg', label: 'Points per game', k: function (s) { return s.pts / s.gp; }, min: function (s) { return s.gp >= 58; }, fmt: function (v) { return v.toFixed(1); } }
  ];
  S.gameRecCats = [{ id: 'pts', label: 'Points', k: 'pts' }, { id: 'reb', label: 'Rebounds', k: 'reb' }, { id: 'ast', label: 'Assists', k: 'ast' },
    { id: 'stl', label: 'Steals', k: 'stl' }, { id: 'blk', label: 'Blocks', k: 'blk' }, { id: 'tpm', label: 'Three-pointers', k: 'tpm' }];
  S.realRecords = { pts: { v: 4029, name: 'Wilt Chamberlain (1961-62)' }, reb: { v: 2149, name: 'Wilt Chamberlain (1960-61)' }, ast: { v: 1164, name: 'John Stockton (1990-91)' },
    stl: { v: 301, name: 'Alvin Robertson (1985-86)' }, blk: { v: 456, name: 'Mark Eaton (1984-85)' }, tpm: { v: 402, name: 'Stephen Curry (2015-16)' }, ppg: { v: 50.4, name: 'Wilt Chamberlain (1961-62)' } };
  S.realCareer = { pts: { v: 42184, name: 'LeBron James (through 2024-25)' }, reb: { v: 23924, name: 'Wilt Chamberlain' }, ast: { v: 15806, name: 'John Stockton' },
    stl: { v: 3265, name: 'John Stockton' }, blk: { v: 3830, name: 'Hakeem Olajuwon' }, tpm: { v: 4058, name: 'Stephen Curry (through 2024-25)' } };
  S.realGame = { pts: { v: 100, name: 'Wilt Chamberlain (1962)' }, reb: { v: 55, name: 'Wilt Chamberlain (1960)' }, ast: { v: 30, name: 'Scott Skiles (1990)' },
    stl: { v: 11, name: 'Larry Kenon and Kendall Gill' }, blk: { v: 17, name: 'Elmore Smith (1973)' }, tpm: { v: 14, name: 'Klay Thompson (2018)' }, team_pts: { v: 186, name: 'Detroit Pistons (3OT, 1983)' } };
  S.realTeam = { wins: { v: 73, name: '2015-16 Golden State Warriors (73-9)' } };

  // ---------- Display config ----------
  function pct(m, a) { return a ? (m / a * 100).toFixed(1) : '-'; }
  S.ui = {
    accent: '#ee6730', mark: 'NBA',
    statCols: [
      { k: 'gp', t: 'GP' }, { k: 'gs', t: 'GS' }, { k: 'mpg', t: 'MIN', f: function (s) { return pg(s, 'min').toFixed(1); } }, { k: 'ppg', t: 'PTS', f: function (s) { return pg(s, 'pts').toFixed(1); } },
      { k: 'rpg', t: 'REB', f: function (s) { return pg(s, 'reb').toFixed(1); } }, { k: 'apg', t: 'AST', f: function (s) { return pg(s, 'ast').toFixed(1); } },
      { k: 'spg', t: 'STL', f: function (s) { return pg(s, 'stl').toFixed(1); } }, { k: 'bpg', t: 'BLK', f: function (s) { return pg(s, 'blk').toFixed(1); } },
      { k: 'tov', t: 'TOV', f: function (s) { return pg(s, 'tov').toFixed(1); } }, { k: 'fgp', t: 'FG%', f: function (s) { return pct(s.fgm, s.fga); } },
      { k: 'tpp', t: '3P%', f: function (s) { return pct(s.tpm, s.tpa); } }, { k: 'ftp', t: 'FT%', f: function (s) { return pct(s.ftm, s.fta); } }
    ],
    boxCols: [
      { t: 'MIN', f: function (b) { return b.min; } }, { t: 'PTS', f: function (b) { return b.pts; } }, { t: 'REB', f: function (b) { return b.reb; } }, { t: 'AST', f: function (b) { return b.ast; } },
      { t: 'STL', f: function (b) { return b.stl; } }, { t: 'BLK', f: function (b) { return b.blk; } }, { t: 'TO', f: function (b) { return b.tov; } },
      { t: 'FG', f: function (b) { return b.fgm + '-' + b.fga; } }, { t: '3PT', f: function (b) { return b.tpm + '-' + b.tpa; } }, { t: 'FT', f: function (b) { return b.ftm + '-' + b.fta; } }, { t: 'PF', f: function (b) { return b.pf; } }
    ],
    boxSort: function (a, b) { return b.gs - a.gs || b.min - a.min; },
    leaderCats: [
      { t: 'Points per game', f: function (s) { return pg(s, 'pts'); }, d: 1 }, { t: 'Rebounds per game', f: function (s) { return pg(s, 'reb'); }, d: 1 },
      { t: 'Assists per game', f: function (s) { return pg(s, 'ast'); }, d: 1 }, { t: 'Steals per game', f: function (s) { return pg(s, 'stl'); }, d: 1 },
      { t: 'Blocks per game', f: function (s) { return pg(s, 'blk'); }, d: 1 }, { t: 'Three-pointers made', f: function (s) { return s.tpm; }, d: 0, total: true },
      { t: 'Field goal %', f: function (s) { return s.fga >= s.gp * 5 ? s.fgm / s.fga * 100 : 0; }, d: 1 }, { t: '3-point %', f: function (s) { return s.tpa >= s.gp * 3 ? s.tpm / s.tpa * 100 : 0; }, d: 1 },
      { t: 'Double-doubles', f: function (s) { return s.dd || 0; }, d: 0, total: true }, { t: 'Triple-doubles', f: function (s) { return s.td || 0; }, d: 0, total: true }
    ],
    leaderMinGp: 0.7,
    careerCols: ['pts', 'reb', 'ast', 'stl', 'blk', 'tpm'],
    recNames: { pts: 'Points', reb: 'Rebounds', ast: 'Assists', stl: 'Steals', blk: 'Blocks', tpm: 'Three-pointers made' },
    dashLeaders: [{ t: 'PPG', f: function (s) { return pg(s, 'pts'); } }, { t: 'RPG', f: function (s) { return pg(s, 'reb'); } }, { t: 'APG', f: function (s) { return pg(s, 'ast'); } }, { t: 'BPG', f: function (s) { return pg(s, 'blk'); } }],
    standCols: function (r) { return [r.w, r.l, (r.pct).toFixed(3).replace(/^0/, '')]; }, standHead: ['W', 'L', 'PCT'],
    scoreUnit: 'pts', periodName: 'OT'
  };

  // ---------- Newsroom wording (core/story.js) ----------
  S.story = {
    beat: 'NBA', began: 'at the real 2026 NBA Draft with real 2025-26 rosters', after: 'that draft', close: 4,
    notes: ['The data holds final scores and box scores, not play-by-play. Never describe a specific play, scoring run, quarter score or game-winning shot as fact.']
  };
})(this.FO = this.FO || {});

// Season engine shared by every sport: schedule days, game results, standings, playoff series, awards.
(function (F) {
  'use strict';

  // ---------- Schedule: units (a single game, or a multi-game series) are placed on days ----------
  // Orient pairs that play an odd number of games so every team gets a balanced home/away split (Euler orientation).
  F.orientOdd = function (pairs) {
    var adj = {}, used = {}, out = [];
    pairs.forEach(function (e, i) { (adj[e[0]] || (adj[e[0]] = [])).push(i); (adj[e[1]] || (adj[e[1]] = [])).push(i); });
    Object.keys(adj).forEach(function (start) {
      var stack = [+start], path = [];
      while (stack.length) {
        var v = stack[stack.length - 1], list = adj[v];
        while (list.length && used[list[list.length - 1]]) list.pop();
        if (!list.length) { path.push(stack.pop()); continue; }
        var ei = list.pop(); used[ei] = 1;
        var e = pairs[ei], w = e[0] === v ? e[1] : e[0];
        out.push([v, w]); // v gets the extra home game
        stack.push(w);
      }
    });
    return out;
  };
  F.assignDays = function (units, opts) {
    var S = F.S, nT = F.L.teams.length, D = opts.days, breaks = opts.breaks || [];
    var off = {}; breaks.forEach(function (b) { for (var i = 0; i < b[1]; i++) off[b[0] + i] = 1; });
    var remaining = units.slice(), busy = [], last = [], left = [];
    for (var t = 0; t < nT; t++) { busy[t] = -1; last[t] = -9; left[t] = 0; }
    units.forEach(function (u) { left[u.t[0]] += u.games.length; left[u.t[1]] += u.games.length; });
    var playDays = 0; for (var d0 = 0; d0 < D; d0++) if (!off[d0]) playDays++;
    var d = 0, usedPlay = 0;
    while (remaining.length && d < D + 120) {
      if (off[d]) { d++; continue; }
      var daysLeft = Math.max(1, playDays - usedPlay);
      var cand = remaining.map(function (u) {
        var a = u.t[0], b = u.t[1];
        var ra = left[a] / daysLeft, rb = left[b] / daysLeft;
        return { u: u, k: ra + rb + F.rand() * (opts.noise || 0.35) };
      }).sort(function (x, y) { return y.k - x.k; });
      var dayGames = 0, take = [];
      for (var i = 0; i < cand.length; i++) {
        var u = cand[i].u, a = u.t[0], b = u.t[1];
        if (busy[a] >= d || busy[b] >= d) continue;
        if (opts.maxPerDay && dayGames >= opts.maxPerDay) break;
        var ok = true;
        [a, b].forEach(function (t) {
          var rate = left[t] / daysLeft;
          if (opts.rest && last[t] === d - 1 && rate < opts.rest) ok = false;
          if (opts.minRate && rate < opts.minRate && F.rand() > rate / opts.minRate) ok = false;
        });
        if (!ok) continue;
        take.push(u);
        var len = u.games.length;
        busy[a] = busy[b] = d + len - 1 + (opts.gap || 0);
        last[a] = last[b] = d + len - 1;
        left[a] -= len; left[b] -= len;
        dayGames += 1;
      }
      take.forEach(function (u) { u.day = d; remaining.splice(remaining.indexOf(u), 1); });
      d++; usedPlay++;
    }
    return d;
  };
  F.makeSchedule = function () {
    var L = F.L, S = F.S;
    var units = S.matchups(L.season);
    var opts = S.scheduleOpts(L.season);
    var lastDay = F.assignDays(units, opts);
    var games = [];
    units.forEach(function (u) {
      u.games.forEach(function (hg, i) {
        var day = u.day, k = 0;
        // multi-game series play on consecutive days; skip break days
        for (var j = 0; j < i; j++) { day++; }
        games.push({ season: L.season, day: day, home: hg[0], away: hg[1], type: 'reg', played: false });
      });
    });
    games.sort(function (a, b) { return a.day - b.day || a.home - b.home; });
    games.forEach(function (g, i) { g.id = L.season * 10000 + i; });
    L.schedule = games;
    L.lastRegDay = games.length ? games[games.length - 1].day : 0;
    F._dayIdx = null;
  };
  F.gamesOn = function (day) {
    var L = F.L;
    if (!F._dayIdx || F._dayIdx.L !== L || F._dayIdx.n !== L.schedule.length) {
      var m = {}; L.schedule.forEach(function (g) { (m[g.day] || (m[g.day] = [])).push(g); });
      F._dayIdx = { L: L, n: L.schedule.length, m: m };
    }
    return F._dayIdx.m[day] || [];
  };
  F.gameById = function (id) { var L = F.L; for (var i = 0; i < L.schedule.length; i++) if (L.schedule[i].id === id) return L.schedule[i]; return null; };

  // ---------- Betting line (spread for basketball, moneyline for the rest) ----------
  F.winProb = function (g) {
    var S = F.S, h = F.teamOvr(g.home, true), a = F.teamOvr(g.away, true);
    var m = (h - a) * S.lineK + (g.neutral ? 0 : S.hca);
    return 1 / (1 + Math.exp(-m / S.lineSd * 1.7));
  };
  F.computeLine = function (g) {
    var S = F.S;
    if (S.lineType === 'spread') {
      var h = F.teamOvr(g.home, true), a = F.teamOvr(g.away, true);
      return Math.round(((h - a) * S.lineK + (g.neutral ? 0 : S.hca)) * 2) / 2;
    }
    return Math.round(F.winProb(g) * 1000) / 1000;
  };
  F.lineText = function (g) {
    var S = F.S, v = g.line != null ? g.line : F.computeLine(g);
    if (S.lineType === 'spread') {
      if (Math.abs(v) < 0.25) return 'PK';
      return (v > 0 ? F.teamAbbr(g.home) : F.teamAbbr(g.away)) + ' -' + Math.abs(v);
    }
    var fav = v >= 0.5 ? g.home : g.away, p = Math.max(v, 1 - v);
    if (S.lineType === '3way') {
      var dr = S.drawProb ? S.drawProb(v) : 0.26, ph = v * (1 - dr), pa = (1 - v) * (1 - dr);
      var odd = function (q) { return (1 / Math.max(0.02, q)).toFixed(2); };
      return F.teamAbbr(g.home) + ' ' + odd(ph) + ' · X ' + odd(dr) + ' · ' + F.teamAbbr(g.away) + ' ' + odd(pa);
    }
    var ml = p >= 0.5 ? -Math.round(100 * p / (1 - p) / 5) * 5 : Math.round(100 * (1 - p) / p / 5) * 5;
    return F.teamAbbr(fav) + ' ' + (ml > 0 ? '+' : '') + ml;
  };
  F.setLines = function (fromDay, toDay) {
    F.L.schedule.forEach(function (g) { if (!g.played && g.line == null && g.day >= fromDay && g.day <= toDay) g.line = F.computeLine(g); });
  };

  // ---------- Playing a game ----------
  function statKey(g) { return g.type === 'reg' ? String(g.season) : F.S.statKey ? F.S.statKey(g) : g.season + 'p'; }
  F.playGame = function (g) {
    var L = F.L, S = F.S;
    if (g.line == null) g.line = F.computeLine(g);
    var res = S.simGame(g);
    g.hs = res.hs; g.as = res.as; g.ot = res.ot || 0; g.so = res.so || false; g.played = true;
    if (res.extra) g.x = res.extra;
    var key = statKey(g);
    for (var pid in res.box) {
      var line = res.box[pid], p = L.players[pid];
      if (!p) continue;
      var st = p.stats[key] || (p.stats[key] = { tid: line.tid });
      st.tid = line.tid;
      for (var k in line) if (typeof line[k] === 'number' && k !== 'tid') st[k] = (st[k] || 0) + line[k];
    }
    L.boxes[g.id] = res.box;
    g.lead = S.leaders(res.box, g);
    F.trackGameRecords(g, res);
    if (S.bigGame) for (var pid2 in res.box) { var txt = S.bigGame(res.box[pid2], g); if (txt) F.news(txt, 'perf', res.box[pid2].tid, { gid: g.id, pid: +pid2 }); }
    (res.inj || []).forEach(function (x) {
      var p = L.players[x.pid];
      if (!p || !L.settings.injuries) return;
      p.inj = { days: x.days, type: x.type };
      if (p.ovr >= S.newsOvr || x.days > 60) F.news(F.pdesc(p) + ' (' + F.teamAbbr(p.tid) + ') is out ' + F.injText(x.days) + ': ' + x.type, 'injury', p.tid, { pid: p.id });
    });
    if (F.Staff) F.Staff.result(g);
    return res;
  };
  F.injText = function (days) { return days <= 2 ? 'day-to-day' : days < 14 ? days + ' days' : days < 60 ? Math.round(days / 7) + ' weeks' : days < 300 ? Math.round(days / 30) + ' months' : 'for the season'; };
  F.healDays = function (n) {
    F.allPlayers().forEach(function (p) { if (p.inj) { p.inj.days -= n; if (p.inj.days <= 0) p.inj = null; } });
  };

  // ---------- Single-game records ----------
  F.trackGameRecords = function (g, res) {
    var L = F.L, R = L.gameRecs;
    function push(cat, item) {
      var list = R[cat] || (R[cat] = []);
      if (list.length >= 10 && item.v <= list[list.length - 1].v) return;
      list.push(item); list.sort(function (a, b) { return b.v - a.v; }); if (list.length > 10) list.length = 10;
    }
    var base = { season: g.season, gid: g.id, po: g.type === 'po' };
    (F.S.gameRecCats || []).forEach(function (c) {
      for (var pid in res.box) {
        var s = res.box[pid], v = typeof c.k === 'function' ? c.k(s) : s[c.k];
        if (v > 0) push(c.id, Object.assign({ v: v, pid: +pid, name: s.name, tid: s.tid, opp: s.tid === g.home ? g.away : g.home }, base));
      }
    });
    var w = res.hs >= res.as;
    push('team_pts', Object.assign({ v: Math.max(res.hs, res.as), tid: w ? g.home : g.away, opp: w ? g.away : g.home, score: Math.max(res.hs, res.as) + '-' + Math.min(res.hs, res.as) }, base));
    push('margin', Object.assign({ v: Math.abs(res.hs - res.as), tid: w ? g.home : g.away, opp: w ? g.away : g.home, score: Math.max(res.hs, res.as) + '-' + Math.min(res.hs, res.as) }, base));
  };

  // ---------- Standings ----------
  var stCache = null;
  F.standings = function () {
    var L = F.L, S = F.S, played = 0;
    for (var i = 0; i < L.schedule.length; i++) if (L.schedule[i].played) played++;
    if (stCache && stCache.L === L && stCache.n === played && stCache.season === L.season && stCache.len === L.schedule.length) return stCache.st;
    var st = {};
    L.teams.forEach(function (t) { st[t.id] = { tid: t.id, w: 0, l: 0, otl: 0, t: 0, pf: 0, pa: 0, gp: 0, hw: 0, hl: 0, aw: 0, al: 0, cw: 0, cl: 0, dw: 0, dl: 0, last: [], h2h: {} }; });
    L.schedule.forEach(function (g) {
      if (!g.played || g.type !== 'reg') return;
      var H = st[g.home], A = st[g.away], th = L.teams[g.home], ta = L.teams[g.away];
      H.gp++; A.gp++; H.pf += g.hs; H.pa += g.as; A.pf += g.as; A.pa += g.hs;
      var conf = th.conf === ta.conf, div = conf && th.div === ta.div;
      function res(R, won, tie, otLoss, home, opp) {
        if (tie) { R.t++; R.last.push('T'); }
        else if (won) { R.w++; R.last.push('W'); if (home) R.hw++; else R.aw++; if (conf) R.cw++; if (div) R.dw++; }
        else { if (otLoss && S.otLoss) R.otl++; else R.l++; R.last.push(otLoss && S.otLoss ? 'O' : 'L'); if (home) R.hl++; else R.al++; if (conf) R.cl++; if (div) R.dl++; }
        var h = R.h2h[opp] || (R.h2h[opp] = [0, 0]); if (won) h[0]++; else if (!tie) h[1]++;
      }
      var tie = g.hs === g.as, otl = g.ot > 0 || g.so;
      res(H, g.hs > g.as, tie, otl, true, g.away);
      res(A, g.as > g.hs, tie, otl, false, g.home);
    });
    for (var k in st) {
      var r = st[k];
      r.pct = S.pct ? S.pct(r) : (r.gp ? (r.w + r.t * 0.5) / r.gp : 0);
      r.pts = S.points ? S.points(r) : null;
      var s = r.last, n = 0, c = s.length ? s[s.length - 1] : '';
      for (var j = s.length - 1; j >= 0 && s[j] === c; j--) n++;
      r.streak = c ? c + n : '';
      r.l10 = s.slice(-10);
    }
    stCache = { L: L, n: played, season: L.season, len: L.schedule.length, st: st };
    return st;
  };
  // Sort team ids by standing with simple tiebreakers (head-to-head, conference record, point differential).
  F.sortTeams = function (tids, st) {
    var S = F.S;
    return tids.slice().sort(function (a, b) {
      var A = st[a], B = st[b];
      var ka = S.rankKey ? S.rankKey(A) : A.pct, kb = S.rankKey ? S.rankKey(B) : B.pct;
      if (Math.abs(ka - kb) > 1e-9) return kb - ka;
      var h = A.h2h[b] || [0, 0];
      if (h[0] !== h[1]) return h[1] - h[0];
      var ca = A.cw / Math.max(1, A.cw + A.cl), cb = B.cw / Math.max(1, B.cw + B.cl);
      if (Math.abs(ca - cb) > 1e-9) return cb - ca;
      return (B.pf - B.pa) - (A.pf - A.pa) || a - b;
    });
  };
  F.confTeams = function (conf) { return F.L.teams.filter(function (t) { return t.conf === conf; }).map(function (t) { return t.id; }); };
  F.divTeams = function (conf, div) { return F.L.teams.filter(function (t) { return t.conf === conf && t.div === div; }).map(function (t) { return t.id; }); };
  F.recText = function (r) { var S = F.S; if (S.recText) return S.recText(r); return r.w + '-' + r.l + (S.otLoss ? '-' + r.otl : r.t ? '-' + r.t : ''); };

  // ---------- Playoffs (series brackets with optional play-in and byes) ----------
  F.roundName = function (r) { var PO = F.S.playoffs; return r === 0 ? 'Play-In Tournament' : PO.names[r - 1] || 'Round ' + r; };
  F.playoffSeeds = function (conf, st) {
    var PO = F.S.playoffs;
    if (PO.field) return PO.field(conf, st);
    return F.sortTeams(F.confTeams(conf), st).slice(0, PO.playIn ? PO.seeds + 2 : PO.seeds);
  };
  F.startPlayoffs = function () {
    var L = F.L, PO = F.S.playoffs, st = F.standings();
    var P = L.playoffs = { season: L.season, seeds: {}, round: PO.playIn ? 0 : 1, series: [], champion: null, seq: 0 };
    PO.confs.forEach(function (c) { P.seeds[c] = F.playoffSeeds(c, st); });
    if (PO.playIn) {
      PO.confs.forEach(function (c) {
        var s = P.seeds[c];
        P.series.push(mkSeries(c, 0, 0, s[6], s[7], 7, 8, 1));
        P.series.push(mkSeries(c, 0, 1, s[8], s[9], 9, 10, 1));
      });
      F.news('The play-in tournament is set.', 'league');
    } else F.buildRound(1);
  };
  function mkSeries(conf, round, slot, hi, lo, hs, ls, bestOf) {
    var P = F.L.playoffs;
    return { id: ++P.seq, conf: conf, round: round, slot: slot, hi: hi, lo: lo, hiSeed: hs, loSeed: ls, wins: [0, 0], bestOf: bestOf, games: [], winner: null };
  }
  F.seedOf = function (tid) { var P = F.L.playoffs; if (!P) return null; for (var c in P.seeds) { var i = P.seeds[c].indexOf(tid); if (i >= 0) return i + 1; } return null; };
  F.buildRound = function (r) {
    var L = F.L, P = L.playoffs, PO = F.S.playoffs, st = F.standings();
    var bo = PO.bestOf[r - 1];
    var finals = r === PO.bestOf.length;
    if (r === 1) {
      PO.confs.forEach(function (c) {
        var s = P.seeds[c];
        PO.bracket.forEach(function (pair, slot) {
          var hi = s[pair[0] - 1], lo = pair[1] ? s[pair[1] - 1] : null;
          var se = mkSeries(c, 1, slot, hi, lo, pair[0], pair[1], bo);
          if (lo == null) { se.winner = hi; se.bye = true; }
          P.series.push(se);
        });
      });
    } else if (finals) {
      var champs = P.series.filter(function (x) { return x.round === r - 1; }).map(function (x) { return x.winner; });
      if (champs.length === 1) { P.champion = champs[0]; return; }
      champs.sort(function (a, b) { return (st[b].pct - st[a].pct) || (F.rand() - 0.5); });
      P.series.push(mkSeries('F', r, 0, champs[0], champs[1], F.seedOf(champs[0]), F.seedOf(champs[1]), bo));
    } else {
      PO.confs.forEach(function (c) {
        var prev = P.series.filter(function (x) { return x.round === r - 1 && x.conf === c; }).sort(function (a, b) { return a.slot - b.slot; });
        for (var k = 0; k < prev.length; k += 2) {
          var a = prev[k].winner, b = prev[k + 1] ? prev[k + 1].winner : null;
          if (b == null) { var se0 = mkSeries(c, r, k / 2, a, null, F.seedOf(a), null, bo); se0.winner = a; se0.bye = true; P.series.push(se0); continue; }
          var sa = F.seedOf(a), sb = F.seedOf(b);
          var hiT = (PO.homeByRecord ? F.sortTeams([a, b], st)[0] === a : sa < sb || (sa === sb && st[a].pct >= st[b].pct)) ? a : b, loT = hiT === a ? b : a;
          P.series.push(mkSeries(c, r, k / 2, hiT, loT, F.seedOf(hiT), F.seedOf(loT), bo));
        }
      });
    }
    P.round = r;
  };
  function homeOf(se, n) {
    var pat = F.S.playoffs.homePattern ? F.S.playoffs.homePattern(se.bestOf) : (se.bestOf === 7 ? [1, 1, 0, 0, 1, 0, 1] : se.bestOf === 5 ? [1, 1, 0, 0, 1] : se.bestOf === 3 ? [1, 1, 1] : [1]);
    return pat[n] ? se.hi : se.lo;
  }
  function playSeries(list) {
    var L = F.L, open = list.filter(function (s) { return s.winner == null; });
    while (open.length) {
      L.day++;
      open.forEach(function (se) {
        var n = se.games.length, h = homeOf(se, n);
        var g = { id: L.season * 10000 + 9000 + (++L.playoffs.seq), season: L.season, day: L.day, home: h, away: h === se.hi ? se.lo : se.hi, type: 'po', round: se.round, sid: se.id, played: false, neutral: !!F.S.playoffs.neutralFinal && se.conf === 'F' };
        L.schedule.push(g);
        F.playGame(g);
        se.games.push(g.id);
        var hiWon = (g.home === se.hi) === (g.hs > g.as);
        se.wins[hiWon ? 0 : 1]++;
        var need = Math.ceil(se.bestOf / 2);
        if (se.wins[0] >= need || se.wins[1] >= need) {
          se.winner = se.wins[0] >= need ? se.hi : se.lo;
          var loser = se.winner === se.hi ? se.lo : se.hi;
          if (se.round > 0) F.news(F.teamName(se.winner) + ' ' + (se.bestOf > 1 ? 'win the series ' + Math.max(se.wins[0], se.wins[1]) + '-' + Math.min(se.wins[0], se.wins[1]) + ' over' : 'beat') + ' the ' + F.teamName(loser) + ' (' + F.roundName(se.round) + ')', 'game', se.winner, { gid: g.id });
        }
      });
      F.healDays(1);
      open = open.filter(function (s) { return s.winner == null; });
    }
  }
  F.simPlayoffRound = function () {
    var L = F.L, P = L.playoffs, PO = F.S.playoffs;
    if (P.round === 0) {
      var first = P.series.filter(function (s) { return s.round === 0; });
      playSeries(first);
      PO.confs.forEach(function (c) {
        var a = first.find(function (s) { return s.conf === c && s.slot === 0; }), b = first.find(function (s) { return s.conf === c && s.slot === 1; });
        var loserA = a.winner === a.hi ? a.lo : a.hi;
        var se = mkSeries(c, 0, 2, loserA, b.winner, 8, 9, 1);
        P.series.push(se);
        playSeries([se]);
        var s = P.seeds[c];
        var seven = a.winner, eight = se.winner;
        P.seeds[c] = s.slice(0, 6).concat([seven, eight]);
        P.playInOut = (P.playInOut || []).concat(s.slice(6, 10).filter(function (t) { return t !== seven && t !== eight; }));
        F.news(F.teamName(seven) + ' and ' + F.teamName(eight) + ' take the ' + c + ' 7 and 8 seeds out of the play-in.', 'league');
      });
      F.buildRound(1);
      return;
    }
    playSeries(P.series.filter(function (s) { return s.round === P.round; }));
    if (P.round >= PO.bestOf.length) {
      var fin = P.series.filter(function (s) { return s.round === P.round; })[0];
      P.champion = fin.winner;
      P.runnerUp = fin.winner === fin.hi ? fin.lo : fin.hi;
      return;
    }
    F.buildRound(P.round + 1);
    if (P.champion != null) return;
  };
  F.playoffTeams = function () { var P = F.L.playoffs, out = {}; if (!P) return out; P.series.forEach(function (s) { if (s.round >= 1) { out[s.hi] = 1; if (s.lo != null) out[s.lo] = 1; } }); return out; };
  F.seriesOf = function (gid) { var P = F.L.playoffs, g = F.gameById(gid); if (!P || !g || g.sid == null) return null; return P.series.find(function (s) { return s.id === g.sid; }); };

  // ---------- Awards & season wrap-up ----------
  F.seasonStats = function (p, season, po) { return p.stats[po ? season + 'p' : String(season)] || null; };
  F.doAwards = function () {
    var L = F.L, S = F.S, P = L.playoffs, st = F.standings();
    var h = { season: L.season, champ: P.champion, runnerUp: P.runnerUp, awards: {}, allLeague: [] };
    var players = F.allPlayers().filter(function (p) { return p.tid >= 0 || p.tid === -1; });
    S.awards.forEach(function (a) {
      var best = null, bs = -1e9;
      if (a.team) {
        L.teams.forEach(function (t) { var sc = a.score(t, st[t.id]); if (sc > bs) { bs = sc; best = t; } });
        if (best) { h.awards[a.key] = { tid: best.id, hc: best.hc }; F.news(a.name + ': ' + (best.hc && L.staff[best.hc] ? L.staff[best.hc].name + ', ' : '') + F.teamName(best.id), 'award', best.id); }
        return;
      }
      players.forEach(function (p) {
        var s = F.seasonStats(p, L.season); if (!s || !s.gp) return;
        if (a.filter && !a.filter(p, s)) return;
        var sc = a.score(p, s, st[s.tid] || { pct: 0.5 });
        if (sc > bs) { bs = sc; best = p; }
      });
      if (best) {
        var s = F.seasonStats(best, L.season);
        h.awards[a.key] = { pid: best.id, tid: s.tid, name: best.name, line: S.statLine(s) };
        best.awards.push({ season: L.season, key: a.key, name: a.name });
        F.news(a.name + ': ' + best.name + ' (' + F.teamAbbr(s.tid) + ') — ' + S.statLine(s), 'award', s.tid, { pid: best.id });
      }
    });
    // All-league teams
    if (S.allLeague) {
      var taken = {};
      for (var team = 0; team < S.allLeague.teams; team++) {
        var five = [];
        S.allLeague.slots.forEach(function (grp) {
          var best = null, bs = -1e9;
          players.forEach(function (p) {
            if (taken[p.id] || S.posGroupAward(p.pos) !== grp) return;
            var s = F.seasonStats(p, L.season); if (!s || !s.gp || s.gp < S.allLeague.minGp) return;
            var sc = S.allLeague.score(p, s, st[s.tid] || { pct: 0.5 });
            if (sc > bs) { bs = sc; best = p; }
          });
          if (best) { taken[best.id] = 1; five.push(best.id); best.awards.push({ season: L.season, key: 'all' + (team + 1), name: S.allLeague.name(team) }); }
        });
        h.allLeague.push(five);
      }
    }
    // Finals MVP: best performer on the champion in the final round
    var fin = P.series.filter(function (s) { return s.round === S.playoffs.bestOf.length; })[0];
    if (fin && S.finalsMvp) {
      var tally = {};
      (S.finalsMvpAllRounds ? P.series.filter(function (x) { return x.hi === P.champion || x.lo === P.champion; }).reduce(function (a, x) { return a.concat(x.games); }, []) : fin.games).forEach(function (gid) { var b = L.boxes[gid]; if (!b) return; for (var pid in b) if (b[pid].tid === P.champion) tally[pid] = (tally[pid] || 0) + S.perfScore(b[pid]); });
      var bp = Object.keys(tally).sort(function (a, b) { return tally[b] - tally[a]; })[0];
      if (bp) { var fp = L.players[bp]; h.awards.fmvp = { pid: fp.id, tid: P.champion, name: fp.name }; fp.awards.push({ season: L.season, key: 'fmvp', name: S.finalsMvp }); F.news(S.finalsMvp + ': ' + fp.name + ' (' + F.teamAbbr(P.champion) + ')', 'award', P.champion, { pid: fp.id }); }
    }
    L.history.push(h);
    // Team season records
    L.teams.forEach(function (t) {
      var r = st[t.id], seed = F.seedOf(t.id);
      var deep = 0; P.series.forEach(function (s) { if (s.round >= 1 && (s.hi === t.id || s.lo === t.id) && !s.bye) deep = Math.max(deep, s.round + (s.winner === t.id ? 1 : 0)); });
      var made = !!F.playoffTeams()[t.id];
      var result = S.seasonResult ? S.seasonResult(t, r) : t.id === P.champion ? 'Champion' : !made ? 'Missed playoffs' : 'Lost in ' + F.roundName(Math.max(1, deep));
      t.seasons.push({ season: L.season, w: r.w, l: r.l, otl: r.otl, t: r.t, pf: r.pf, pa: r.pa, seed: made ? seed : null, result: result, made: made });
    });
    if (S.countTitles) S.countTitles(h);
    else L.teams[P.champion].titles++;
    if (!S.countTitles && P.runnerUp != null) { L.teams[P.champion].confTitles++; L.teams[P.runnerUp].confTitles++; }
    F.updateSeasonRecords();
  };
  F.updateSeasonRecords = function () {
    var L = F.L, S = F.S;
    (S.seasonRecCats || []).forEach(function (c) {
      var real = S.realRecords && S.realRecords[c.id];
      F.allPlayers().forEach(function (p) {
        var s = F.seasonStats(p, L.season); if (!s || !s.gp) return;
        var v = typeof c.k === 'function' ? c.k(s) : s[c.k];
        if (v == null || (c.min && !c.min(s))) return;
        var cur = L.records[c.id];
        if (!cur || v > cur.v) {
          L.records[c.id] = { v: v, pid: p.id, name: p.name, tid: s.tid, season: L.season };
          if (real && v > real.v) F.news('RECORD: ' + p.name + ' (' + F.teamAbbr(s.tid) + ') sets a new single-season ' + c.label.toLowerCase() + ' record with ' + c.fmt(v) + ', passing ' + real.name + ' (' + c.fmt(real.v) + ')', 'record', s.tid, { pid: p.id });
        }
      });
    });
  };
  F.careerTotals = function (p, po) {
    var t = {};
    for (var k in p.stats) { if (/p$/.test(k) !== !!po) continue; var s = p.stats[k]; for (var f in s) if (typeof s[f] === 'number' && f !== 'tid') t[f] = (t[f] || 0) + s[f]; }
    return t;
  };
})(this.FO = this.FO || {});

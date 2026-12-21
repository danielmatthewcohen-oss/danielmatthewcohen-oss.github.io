// Offseason and front-office AI shared by every sport: draft & lottery, re-signing, free agency, trades, retirement,
// roster upkeep, and the phase machine (F.advance).
(function (F) {
  'use strict';

  // ---------- Player value ----------
  F.active = function (tid) { return F.roster(tid).filter(function (p) { return !p.res; }); };
  F.tradeValue = function (p) {
    var S = F.S, age = F.age(p), repl = S.replOvr;
    var future = p.ovr + Math.max(0, Math.min(p.pot - p.ovr, ((S.peakAge || 27) - age) * 2.5)) * 0.55;
    var core = Math.pow(Math.max(0, future - repl), 2.15) * (S.valueScale || 0.12);
    var agePen = age > (S.peakAge || 27) + 3 ? Math.max(0.2, 1 - (age - (S.peakAge || 27) - 3) * 0.12) : 1;
    var v = core * agePen;
    if (p.contract) {
      var yrs = Math.max(0, p.contract.exp - F.L.season + 1);
      var surplus = (F.marketValue(p) - p.contract.amt) / F.capScale();
      v += surplus * Math.min(yrs, 4) * (S.surplusW || 0.5);
    }
    return Math.max(0, v);
  };
  F.pickValue = function (pk) {
    var L = F.L, S = F.S, n = L.teams.length;
    var order = L.draftOrder[pk.season], slot;
    if (order) slot = order.indexOf(pk.orig) + 1;
    else {
      var rk = L.teams.map(function (t) { return { id: t.id, o: F.teamOvr(t.id) }; }).sort(function (a, b) { return a.o - b.o; }).findIndex(function (x) { return x.id === pk.orig; }) + 1;
      var yrs = pk.season - L.season;
      slot = rk * (yrs <= 0 ? 1 : 0.4) + (n / 2) * (yrs <= 0 ? 0 : 0.6);
    }
    var overall = (pk.round - 1) * n + slot;
    var v = (S.pickTop || 60) * Math.exp(-(overall - 1) / (S.pickDecay || 9)) + (pk.round === 1 ? 3 : 0.6);
    return v * Math.pow(0.9, Math.max(0, pk.season - L.season - (L.phase === 'draft' ? 0 : 1)));
  };

  // ---------- Draft ----------
  F.genClass = function (year) {
    var S = F.S, made = 0;
    if (S.draft.none) return;
    if (S.realProspects && year === S.startSeason) {
      S.realProspects().forEach(function (d) {
        var p = F.makePlayer({ name: d[0], pos: d[1], age: d[2], ovr: d[3], pot: d[4], tid: -2, real: true, nat: d[6] || S.defaultNat, tags: d[7] || '' });
        p.college = d[5]; p.draftYear = year; p.yrs = 0; made++;
      });
    }
    for (var i = made; i < S.draft.classSize; i++) {
      var d2 = S.genProspect(i, S.draft.classSize);
      var p2 = F.makePlayer({ name: F.randName(d2.nat), pos: d2.pos, age: d2.age, ovr: d2.ovr, pot: d2.pot, tid: -2, nat: d2.nat });
      p2.college = d2.college; p2.draftYear = year; p2.yrs = 0;
    }
  };
  F.grade = function (p) { var age = F.age(p); return p.ovr * 0.45 + p.pot * 0.55 - Math.max(0, age - (F.S.draftAge || 19)) * 0.8; };
  F.prospects = function (year) {
    var list = F.roster(-2).filter(function (p) { return p.draftYear === year; });
    list.forEach(function (p) { p._g = F.grade(p); });
    return list.sort(function (a, b) { return b._g - a._g; });
  };
  F.setDraftOrder = function () {
    var L = F.L, S = F.S, P = L.playoffs, st = F.standings(), year = L.season + 1;
    var po = F.playoffTeams();
    var non = L.teams.filter(function (t) { return !po[t.id]; }).map(function (t) { return t.id; });
    non.sort(function (a, b) { return st[a].pct - st[b].pct || (st[a].pf - st[a].pa) - (st[b].pf - st[b].pa); });
    var pl = L.teams.filter(function (t) { return po[t.id]; }).map(function (t) { return t.id; });
    var depth = function (tid) { var d = 0; P.series.forEach(function (s) { if (s.round >= 1 && (s.hi === tid || s.lo === tid)) d = Math.max(d, s.round + (s.winner === tid ? 1 : 0)); }); return d; };
    pl.sort(function (a, b) { return (S.draft.playoffByDepth ? depth(a) - depth(b) : 0) || st[a].pct - st[b].pct; });
    if (P.champion != null) { pl.splice(pl.indexOf(P.champion), 1); pl.push(P.champion); }
    if (L.settings.lottery && S.draft.lottery) {
      var k = S.draft.lottery.teams || non.length;
      non = F.runLottery(year, non.slice(0, k)).concat(non.slice(k));
    }
    L.draftOrder[year] = non.concat(pl);
  };
  // Starting leagues: order from last real season (worst first), with the lottery if on.
  F.setDraftOrderFrom = function (year, worstFirst) {
    var L = F.L, LT = F.S.draft.lottery, k = LT ? (LT.teams || worstFirst.length) : 0;
    L.draftOrder[year] = L.settings.lottery && LT ? F.runLottery(year, worstFirst.slice(0, k)).concat(worstFirst.slice(k)) : worstFirst.slice();
  };
  F.lotteryOdds = function (n) {
    var LT = F.S.draft.lottery, w = LT.odds.slice(0, n), K = Math.min(LT.picks, n);
    var tot = F.sum(w), first = w.map(function (x) { return x / tot; }), top = w.map(function () { return 0; });
    (function rec(depth, prob, used) {
      if (depth === K) return;
      var elig = 0, j;
      for (j = 0; j < n; j++) if (!used[j] && (LT.maxJump == null || j - depth <= LT.maxJump)) elig += w[j];
      for (var i = 0; i < n; i++) {
        if (used[i] || (LT.maxJump != null && i - depth > LT.maxJump) || !w[i]) continue;
        var p = prob * w[i] / elig;
        top[i] += p; used[i] = 1; rec(depth + 1, p, used); used[i] = 0;
      }
    })(0, 1, {});
    if (LT.maxJump != null) { first = w.map(function (x, i) { return i <= LT.maxJump ? x / F.sum(w.slice(0, LT.maxJump + 1)) : 0; }); }
    return { first: first, top: top };
  };
  F.runLottery = function (year, order) {
    var L = F.L, LT = F.S.draft.lottery, n = order.length;
    var pool = order.map(function (tid, i) { return { tid: tid, w: LT.odds[i] || 0, seed: i + 1 }; });
    var drawn = [];
    for (var k = 0; k < Math.min(LT.picks, n); k++) {
      var elig = pool.filter(function (o) { return LT.maxJump == null || o.seed - 1 - k <= LT.maxJump; });
      var x = F.weighted(elig, function (o) { return o.w; });
      drawn.push(x); pool.splice(pool.indexOf(x), 1);
    }
    var fin = drawn.concat(pool).map(function (o) { return o.tid; });
    var odds = F.lotteryOdds(n);
    L.lottery[year] = { pre: order.slice(), post: fin.slice(), first: odds.first, top: odds.top, picks: LT.picks };
    var w1 = drawn[0];
    F.news('DRAFT LOTTERY: The ' + F.teamName(w1.tid) + ' win the No. 1 pick in the ' + year + ' draft' + (w1.seed > 1 ? ', jumping from No. ' + w1.seed + ' (' + (odds.first[w1.seed - 1] * 100).toFixed(1) + '% odds)' : '') + '.', 'draft', w1.tid);
    drawn.slice(1).forEach(function (o, i) { if (o.seed > i + 2) F.news('Lottery: ' + F.teamName(o.tid) + ' jump from No. ' + o.seed + ' to No. ' + (i + 2), 'draft', o.tid); });
    return fin;
  };
  F.startDraft = function () {
    var L = F.L, S = F.S, year = L.season, order = L.draftOrder[year];
    if (!order) {
      order = L.teams.map(function (t) { return { id: t.id, o: F.teamOvr(t.id) }; }).sort(function (a, b) { return a.o - b.o; }).map(function (x) { return x.id; });
      L.draftOrder[year] = order;
    }
    var picks = [];
    for (var r = 1; r <= S.draft.rounds; r++) order.forEach(function (tid) {
      var pk = L.picks.find(function (x) { return x.season === year && x.round === r && x.orig === tid; });
      if (pk) picks.push(pk.id);
    });
    var board = {}; F.prospects(year).forEach(function (p, i) { board[p.id] = i + 1; });
    L.draft = { season: year, picks: picks, idx: 0, results: [], board: board, done: false };
  };
  F.makePick = function () {
    var L = F.L, S = F.S, D = L.draft;
    if (D.idx >= D.picks.length) { D.done = true; return null; }
    var pk = F.pickById(D.picks[D.idx]), tid = pk.tid, no = D.idx + 1;
    var avail = F.prospects(D.season);
    if (!avail.length) { D.done = true; return null; }
    var need = F.needs(tid);
    var best = null, bs = -1e9;
    avail.slice(0, 25).forEach(function (p, i) {
      var sc = p._g + F.gauss(0, 2.5) - i * 0.15 + (need[S.posGroup ? S.posGroup(p.pos) : p.pos] || 0) * (S.draft.needW || 0.4);
      if (sc > bs) { bs = sc; best = p; }
    });
    var p = best;
    p.draft = { year: D.season, round: pk.round, pick: no, tid: tid };
    var deal = S.rookieDeal(no, pk.round, p);
    F.setTeam(p, tid);
    p.history.push({ season: L.season, tid: tid, how: 'drafted' });
    p.lastTid = tid;
    if (deal) p.contract = { amt: Math.round(deal.amt * F.capScale() * 100) / 100, exp: L.season + deal.yrs - 1, sy: L.season, yrs: deal.yrs, rookie: true };
    if (S.reserveRookie && S.reserveRookie(p, no)) p.res = true;
    D.results.push({ no: no, round: pk.round, tid: tid, orig: pk.orig, pid: p.id, cons: D.board[p.id] || null });
    if (no <= (S.draft.newsPicks || 10) || (pk.round === 1 && p.real)) F.news('Pick ' + no + ': ' + F.teamName(tid) + ' select ' + p.pos + ' ' + p.name + (p.college ? ' (' + p.college + ')' : '') + ', pre-draft #' + (D.board[p.id] || '?'), 'draft', tid, { pid: p.id });
    D.idx++;
    if (D.idx >= D.picks.length) D.done = true;
    return p;
  };
  F.finishDraft = function () {
    var L = F.L, S = F.S, D = L.draft;
    F.prospects(D.season).forEach(function (p, i) {
      if (i < (S.draft.udfa || 20)) { F.setTeam(p, -1); p.draftYear = null; p.ask = F.minSalary(p); p.history.push({ season: L.season, tid: -1, how: 'undrafted' }); }
      else delete L.players[p.id];
    });
    F._rv++;
    L.teams.forEach(function (t) { F.trimRoster(t.id); });
    L.picks = L.picks.filter(function (pk) { return pk.season > D.season; });
    F.makePicks();
    F.news('The ' + D.season + ' draft is complete.', 'draft');
  };

  // ---------- Needs (positive = thin at that group) ----------
  F.needs = function (tid) {
    var S = F.S, ps = F.active(tid), out = {};
    Object.keys(S.rosterTarget).forEach(function (g) {
      var list = ps.filter(function (p) { return (S.posGroup ? S.posGroup(p.pos) : p.pos) === g; }).sort(function (a, b) { return b.ovr - a.ovr; });
      var starters = S.starters[g] || 1, top = list.slice(0, starters);
      var gap = starters - top.length;
      var q = top.length ? F.avg(top, function (p) { return p.ovr; }) : 50;
      out[g] = gap * 3 + Math.max(0, (S.starterBar || 72) - q) / 4 + (list.length < S.rosterTarget[g] ? 1 : 0);
    });
    return out;
  };

  // ---------- Contracts ----------
  F.contractYears = function (p) {
    var age = F.age(p), S = F.S;
    if (S.contractYears) return S.contractYears(p);
    var y = age <= 24 ? F.randInt(3, 5) : age <= 28 ? F.randInt(2, 5) : age <= 31 ? F.randInt(1, 3) : 1;
    if (p.ovr < S.replOvr + 3) y = Math.min(y, 2);
    return Math.min(y, S.maxYears || 5);
  };
  F.askFor = function (p) { return Math.min(F.maxSalary(p), F.marketValue(p)); };
  // Can this team add this salary under its league's rules? Returns true, 'mle', or false.
  F.canAfford = function (tid, amt, p, how) {
    var S = F.S, C = S.cap, L = F.L, t = L.teams[tid], pay = F.payroll(tid);
    if (C.type === 'hard') return pay + amt <= F.capValue('cap') - (C.buffer || 0) * F.capScale();
    if (C.type === 'none') return pay + amt <= F.teamBudget(tid) || amt <= F.minSalary(p) * 1.05;
    if (how === 'bird') return pay + amt <= F.teamBudget(tid) * 1.08;
    if (pay + amt <= F.capValue('cap')) return true;
    if (amt <= F.minSalary(p) * 1.05) return true;
    var mle = C.mle * F.capScale();
    if (amt <= mle && t.mleUsed !== L.season && pay + amt <= (F.capValue('apron') || Infinity)) return 'mle';
    return false;
  };

  // ---------- Re-signing ----------
  F.processResign = function () {
    var L = F.L, S = F.S;
    L.teams.forEach(function (t) {
      if (S.control) F.roster(t.id).forEach(function (p) { if (p.ir) { p.ir = false; p.res = false; } else if (p.res && p.contract && p.contract.exp < L.season) p.contract = null; });
      var exp = F.roster(t.id).filter(function (p) { return p.contract && p.contract.exp < L.season && !p.res; }).sort(function (a, b) { return F.tradeValue(b) - F.tradeValue(a); });
      exp.forEach(function (p) {
        var age = F.age(p), ask = F.askFor(p);
        var ctl = S.control ? S.control(p) : null;
        if (ctl) {
          // Still under team control: tender a pre-arbitration or arbitration contract, or non-tender him
          var keep = ctl.how === 'pre-arbitration' ? (p.ovr >= S.replOvr - 2 || p.pot >= S.replOvr + 6) : (p.ovr >= S.replOvr + 3 && (ctl.amt <= 6 * F.capScale() || F.canAfford(t.id, ctl.amt, p, 'bird')));
          if (keep) {
            F.sign(p, t.id, ctl.amt, 1, ctl.how);
            if (ctl.how === 'arbitration' && p.ovr >= S.newsOvr) F.news(F.teamName(t.id) + ' settle with ' + F.pdesc(p) + ' in arbitration: ' + F.money(ctl.amt), 'resign', t.id, { pid: p.id });
          } else {
            F.setTeam(p, -1); p.contract = null; p.lastTid = t.id; p.ask = F.askFor(p);
            p.history.push({ season: L.season, tid: -1, how: 'non-tendered' });
          }
          return;
        }
        var rank = F.active(t.id).filter(function (x) { return x !== p && x.ovr > p.ovr && !(x.contract && x.contract.exp < L.season); }).length + 1;
        var want = rank <= (S.rotation || 9) + 1 && p.ovr >= S.replOvr + 2;
        if (t.strategy === 'rebuild' && age >= 30) want = want && F.chance(0.35);
        var willing = F.chance(F.clamp(0.7 + (t.strategy === 'contend' ? 0.12 : 0) - (age < 26 && p.ovr >= S.starOvr ? 0.08 : 0), 0.3, 0.95));
        if (want && willing && F.canAfford(t.id, ask, p, 'bird')) {
          var yrs = F.contractYears(p);
          F.sign(p, t.id, ask, yrs, 're-signed');
          if (p.ovr >= S.newsOvr) F.news(F.teamName(t.id) + ' re-sign ' + F.pdesc(p) + ': ' + yrs + ' yr, ' + F.money(ask * yrs), 'resign', t.id, { pid: p.id });
        } else {
          F.setTeam(p, -1); p.contract = null; p.lastTid = t.id; p.ask = ask;
          p.history.push({ season: L.season, tid: -1, how: 'free agent' });
        }
      });
      // Extensions for young core players entering the last year of their deal
      F.roster(t.id).filter(function (p) { return p.contract && p.contract.exp === L.season && !p.res && F.age(p) <= 27 && p.ovr >= S.starOvr - 4; }).forEach(function (p) {
        if (!F.chance(0.45)) return;
        var amt = Math.min(F.maxSalary(p), F.marketValue(p) * 1.04), yrs = F.randInt(3, 5);
        p.contract = { amt: Math.round(amt * 100) / 100, exp: L.season + yrs, sy: L.season + 1, yrs: yrs, ext: true, prev: p.contract.amt };
        if (p.ovr >= S.newsOvr) F.news(F.teamName(t.id) + ' extend ' + F.pdesc(p) + ': ' + yrs + ' yr, ' + F.money(amt * yrs) + ' starting next season', 'extend', t.id, { pid: p.id });
      });
    });
    F.freeAgents().forEach(function (p) { p.ask = F.askFor(p); });
    var n = F.freeAgents().filter(function (p) { return p.ovr >= S.newsOvr; }).length;
    F.news('Free agency opens with ' + n + ' notable free agents.', 'league');
  };

  // ---------- Free agency ----------
  F.faDay = function () {
    var L = F.L, S = F.S, day = L.faDay, last = S.faDays.length - 1;
    var fas = F.freeAgents().filter(function (p) { return F.age(p) < 40; }).sort(function (a, b) { return b.ovr - a.ovr; });
    var signedToday = {};
    var frac = day / Math.max(1, last);
    fas.forEach(function (p) {
      var ask = Math.max(F.minSalary(p), (p.ask || F.askFor(p)) * (1 - frac * 0.35));
      var offers = [];
      L.teams.forEach(function (t) {
        if ((signedToday[t.id] || 0) >= 3) return;
        var act = F.active(t.id);
        if (act.length >= S.rosterMax && !act.some(function (x) { return x.ovr < p.ovr - 4; })) return;
        var rank = act.filter(function (x) { return x.ovr >= p.ovr; }).length + 1;
        var need = F.needs(t.id)[S.posGroup ? S.posGroup(p.pos) : p.pos] || 0;
        if (!(rank <= (S.rotation || 9) || need > 2)) return;
        if (!F.chance(0.35 + need * 0.08 + (rank <= 5 ? 0.25 : 0))) return;
        var amt = ask * F.clamp(F.gauss(1, 0.06), 0.88, 1.15);
        var ok = F.canAfford(t.id, amt, p);
        if (!ok && S.cap.mle) { amt = Math.min(amt, S.cap.mle * F.capScale()); ok = F.canAfford(t.id, amt, p); }
        if (!ok) { amt = F.minSalary(p); ok = F.canAfford(t.id, amt, p); if (amt < ask * 0.6 && frac < 0.6) ok = false; }
        if (!ok) return;
        var win = t.strategy === 'contend' ? 0.2 : t.strategy === 'rebuild' ? -0.08 : 0.05;
        offers.push({ t: t, amt: amt, score: amt * (1 + win + ((t.market || 2) - 2) * 0.03 + (p.lastTid === t.id ? 0.05 : 0)) + F.gauss(0, ask * 0.04), mle: ok === 'mle' });
      });
      if (!offers.length) { p.ask = ask; return; }
      offers.sort(function (a, b) { return b.score - a.score; });
      var o = offers[0];
      if (o.amt < ask * 0.9 && day < last && F.chance(0.6)) { p.ask = ask; return; }
      var yrs = F.contractYears(p), prev = p.lastTid;
      F.sign(p, o.t.id, o.amt, yrs, 'signed');
      if (o.mle) o.t.mleUsed = L.season;
      signedToday[o.t.id] = (signedToday[o.t.id] || 0) + 1;
      if (p.ovr >= S.newsOvr) F.news(F.teamName(o.t.id) + ' sign ' + F.pdesc(p) + ', age ' + F.age(p) + ': ' + yrs + ' yr, ' + F.money(o.amt * yrs) + (prev != null && prev >= 0 && prev !== o.t.id ? ' (from ' + F.teamAbbr(prev) + ')' : prev === o.t.id ? ' (returns)' : ''), 'sign', o.t.id, { pid: p.id });
      F.trimRoster(o.t.id);
    });
  };
  F.endFA = function () {
    var L = F.L, S = F.S;
    L.teams.forEach(function (t) { F.fillFromFA(t.id); F.trimRoster(t.id); });
    F.freeAgents().sort(function (a, b) { return b.ovr - a.ovr; }).forEach(function (p, i) {
      if (i <= S.faKeep) return;
      if (!p.real) delete L.players[p.id]; else if (F.age(p) > 32) retire(p);
    });
    F._rv++;
  };
  F.fillFromFA = function (tid) {
    var S = F.S, made = 0;
    while (F.active(tid).length < S.rosterMin) {
      var need = F.needs(tid), grp = Object.keys(need).sort(function (a, b) { return need[b] - need[a]; })[0];
      var pool = F.freeAgents().filter(function (p) { return F.age(p) < 37; });
      var fa = pool.filter(function (p) { return (S.posGroup ? S.posGroup(p.pos) : p.pos) === grp; }).sort(function (a, b) { return b.ovr - a.ovr; })[0] ||
        pool.sort(function (a, b) { return b.ovr - a.ovr; })[0];
      if (!fa) { F.fillRoster(tid); break; }
      F.sign(fa, tid, F.minSalary(fa), 1, 'signed');
      if (++made > 25) break;
    }
  };
  F.trimRoster = function (tid) {
    var S = F.S, act = F.active(tid), guard = 0;
    while (act.length > S.rosterMax && guard++ < 40) {
      var cut = act.slice().sort(function (a, b) { return (F.tradeValue(a) + a.ovr * 0.3) - (F.tradeValue(b) + b.ovr * 0.3); })[0];
      if (S.toReserve && S.toReserve(cut)) cut.res = true; else F.release(cut, 'roster cut');
      act = F.active(tid);
    }
  };
  F.rosterCheck = function () {
    var S = F.S;
    F.L.teams.forEach(function (t) {
      if (S.manageRoster) { S.manageRoster(t.id); return; }
      var healthy = F.active(t.id).filter(function (p) { return !p.inj; });
      if (healthy.length >= (S.minHealthy || S.rosterMin - 2)) return;
      if (S.promote && S.promote(t.id)) return;
      if (F.active(t.id).length >= S.rosterMax) {
        var hurt = F.active(t.id).filter(function (p) { return p.inj && p.inj.days > 30; }).sort(function (a, b) { return a.ovr - b.ovr; })[0];
        if (!hurt || !S.toReserve) return;
        hurt.res = true; hurt.ir = true;
      }
      var fa = F.freeAgents().filter(function (p) { return F.age(p) < 36; }).sort(function (a, b) { return b.ovr - a.ovr; })[0];
      if (fa) F.sign(fa, t.id, F.minSalary(fa), 1, 'signed');
    });
  };

  // ---------- Trades ----------
  F.tradeOk = function (tid, outPl, inPl) {
    var S = F.S, C = S.cap;
    var outS = F.sum(outPl, function (p) { return F.capHit(p); }), inS = F.sum(inPl, function (p) { return F.capHit(p); });
    var after = F.payroll(tid) - outS + inS;
    if (F.active(tid).length - outPl.length + inPl.length > S.rosterMax + 1) return false;
    if (C.type === 'hard') return after <= F.capValue('cap') || inS <= outS;
    if (C.type === 'none') return after <= F.teamBudget(tid) * 1.05 || inS <= outS;
    if (after <= F.capValue('cap')) return true;
    if (after > (F.capValue('apron2') || Infinity)) return inS <= outS;
    return inS <= outS * 1.25 + 0.25 * F.capScale();
  };
  F.tradeRound = function (chanceMult) {
    var L = F.L;
    if (!(L.settings.tradeFreq > 0)) return;
    L.teams.forEach(function (bT) {
      var p0 = (bT.strategy === 'contend' ? 0.24 : bT.strategy === 'middle' ? 0.12 : 0.04) * L.settings.tradeFreq * (chanceMult || 1);
      if (F.chance(p0)) tryTrade(bT);
    });
  };
  function tryTrade(bT) {
    var L = F.L, S = F.S;
    var mine = F.active(bT.id).sort(function (a, b) { return b.ovr - a.ovr; });
    var slot = mine[Math.min(mine.length - 1, (S.upgradeSlot || 5) - 1)];
    var bar = slot ? slot.ovr + 3 : 70;
    var need = F.needs(bT.id), cands = [];
    L.teams.forEach(function (sT) {
      if (sT.id === bT.id) return;
      if (sT.strategy === 'contend' && bT.strategy !== 'rebuild' && F.chance(0.85)) return;
      F.active(sT.id).forEach(function (p) {
        if (p.ovr < bar || (p.inj && p.inj.days > 30) || !p.contract) return;
        if (p.contract.sy === L.season && L.phase !== 'regular' && F.chance(0.85)) return;
        var age = F.age(p);
        if (bT.strategy === 'rebuild' && age > 26) return;
        if (sT.strategy === 'rebuild' && age <= 24 && p.ovr >= S.starOvr - 6) return;
        cands.push({ p: p, s: sT, w: (p.ovr - bar + 3) + (need[S.posGroup ? S.posGroup(p.pos) : p.pos] || 0) * 2 });
      });
    });
    if (!cands.length) return false;
    var c = F.weighted(cands, function (x) { return x.w; });
    return attempt(bT, c.s, c.p);
  }
  function attempt(bT, sT, target) {
    var L = F.L, S = F.S;
    var val = F.tradeValue(target), ask = val * (sT.strategy === 'rebuild' ? 1.08 : 1.2);
    if (val < 2) return false;
    var core = F.active(bT.id).sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, S.keepCore || 3);
    var assets = [];
    L.picks.filter(function (pk) { return pk.tid === bT.id && pk.season <= L.season + 3; }).forEach(function (pk) { assets.push({ kind: 'pick', pk: pk, v: F.pickValue(pk) }); });
    F.active(bT.id).forEach(function (p) { if (core.indexOf(p) < 0 && p !== target) assets.push({ kind: 'player', p: p, v: F.tradeValue(p) }); });
    assets.forEach(function (a) { a.pref = a.v * (a.kind === 'pick' ? (sT.strategy === 'rebuild' ? 1.15 : 0.9) : (F.age(a.p) <= 24 ? 1.1 : 0.85)) + F.rand() * 2; });
    assets.sort(function (a, b) { return b.pref - a.pref; });
    var pkg = [], got = 0, outPl = [];
    for (var i = 0; i < assets.length && got < ask; i++) {
      var a = assets[i];
      if (a.v < 0.4) continue;
      if (got + a.v > ask * 1.5 && got > 0) continue;
      pkg.push(a); got += a.v; if (a.kind === 'player') outPl.push(a.p);
    }
    if (got < ask * 0.95) return false;
    var tries = 0;
    while (!F.tradeOk(bT.id, outPl, [target]) && tries++ < 4) {
      var filler = F.active(bT.id).filter(function (p) { return core.indexOf(p) < 0 && outPl.indexOf(p) < 0 && F.capHit(p) > 0; })
        .sort(function (a, b) { return (F.capHit(b) - F.tradeValue(b) * 0.5) - (F.capHit(a) - F.tradeValue(a) * 0.5); })[0];
      if (!filler) break;
      outPl.push(filler); pkg.push({ kind: 'player', p: filler, v: F.tradeValue(filler) }); got += F.tradeValue(filler);
    }
    if (!F.tradeOk(bT.id, outPl, [target]) || !F.tradeOk(sT.id, [target], outPl)) return false;
    var ratio = got / Math.max(1, val);
    if (ratio < 0.75 || ratio > (bT.strategy === 'contend' ? 1.5 : 1.35)) return false;
    exec(bT, sT, [target], pkg, got, val);
    return true;
  }
  function exec(bT, sT, players, pkg, give, get) {
    var L = F.L, S = F.S;
    players.forEach(function (p) { F.setTeam(p, bT.id); p.res = false; p.history.push({ season: L.season, tid: bT.id, how: 'trade' }); p.lastTid = bT.id; });
    pkg.forEach(function (a) {
      if (a.kind === 'pick') a.pk.tid = sT.id;
      else { F.setTeam(a.p, sT.id); a.p.history.push({ season: L.season, tid: sT.id, how: 'trade' }); a.p.lastTid = sT.id; }
    });
    var gotN = players.map(function (p) { return p.pos + ' ' + p.name + ' (' + p.ovr + ')'; });
    var sentN = pkg.map(function (a) { return a.kind === 'pick' ? F.pickLabel(a.pk) : a.p.pos + ' ' + a.p.name + ' (' + a.p.ovr + ')'; });
    var big = players.some(function (p) { return p.ovr >= S.starOvr; });
    F.news((big ? 'BLOCKBUSTER: ' : 'TRADE: ') + F.teamName(bT.id) + ' acquire ' + gotN.join(', ') + ' from the ' + F.teamName(sT.id) + ' for ' + sentN.join(', '), 'trade', bT.id, { pid: players[0].id });
    L.tradeLog.push({ season: L.season, when: F.stamp().when, buyer: bT.id, seller: sT.id, got: gotN, sent: sentN, getV: Math.round(get), giveV: Math.round(give) });
    F.trimRoster(bT.id); F.fillFromFA(sT.id); F.trimRoster(sT.id);
  }

  // ---------- Retirement & Hall of Fame ----------
  function retire(p) {
    var L = F.L, S = F.S, wasTid = p.tid;
    F.setTeam(p, -3); p.contract = null; p.ret = L.season; p.res = false; p.inj = null;
    p.history.push({ season: L.season, tid: -3, how: 'retired' });
    if (F.Staff && wasTid >= -1) F.Staff.playerToCoach(p);
    if (S.hofScore && S.hofScore(p, F.careerTotals(p)) >= 1) p.hof = L.season + (S.hofWait || 3);
  }
  F.retire = retire;
  F.retirements = function () {
    var L = F.L, S = F.S, n = 0;
    F.allPlayers().forEach(function (p) {
      if (p.tid < -1) return;
      var age = F.age(p);
      if (F.chance(S.retireProb(age, p.ovr, p.tid === -1))) {
        var name = F.pdesc(p), tid = p.tid;
        retire(p); n++;
        if (p.real || p.ovr >= S.newsOvr) F.news(name + ' retires at ' + age + (p.awards.length ? ' (' + p.awards.length + ' career honors)' : ''), 'retire', tid >= 0 ? tid : null, { pid: p.id });
      }
    });
    F.allPlayers().forEach(function (p) { if (p.hof && p.hof === L.season) { p.hofIn = true; F.news('HALL OF FAME: ' + p.name + ' is inducted.', 'award', null, { pid: p.id }); } });
    F.allPlayers().forEach(function (p) {
      if (p.tid === -3 && !p.real && !p.hof && !p.awards.length && L.season - p.ret > 2 && !S.notable(F.careerTotals(p))) delete L.players[p.id];
    });
    F._rv++;
    return n;
  };

  // ---------- Phase machine ----------
  F.advanceLabel = function () {
    var L = F.L, S = F.S;
    switch (L.phase) {
      case 'preseason': return S.startLabel || 'Start Regular Season';
      case 'regular': return 'Sim Week';
      case 'playoffs': return 'Sim ' + F.roundName(L.playoffs.round);
      case 'awards': return S.draft.none ? 'Start Offseason' : 'Go to Draft';
      case 'draft': return L.draft && L.draft.done ? 'Open Re-signing' : 'Next Round';
      case 'resign': return S.faLabel || 'Open Free Agency';
      case 'fa': return L.faDay >= S.faDays.length - 1 ? (S.campLabel || 'Open Training Camp') : 'Next: ' + S.faDays[L.faDay + 1];
    }
    return 'Advance';
  };
  // Long seasons drop older box scores so saves stay small. The followed team's games and European or playoff games stay.
  function pruneBoxes(days) {
    var L = F.L; L.schedule.forEach(function (g) { if (g.type === 'reg' && g.played && g.day < L.day - days && L.boxes[g.id] && g.home !== L.fav && g.away !== L.fav) delete L.boxes[g.id]; });
  }
  F.advance = function (mode) {
    var L = F.L, S = F.S;
    switch (L.phase) {
      case 'preseason':
        L.phase = 'regular'; L.day = 0; L.week = 1;
        F.setLines(0, 6);
        F.news(S.seasonNews ? S.seasonNews() : 'The ' + F.seasonLabel(L.season) + ' regular season begins.', 'league');
        break;
      case 'regular': {
        var n = mode === 'day' ? 1 : 7, deadlineWas = L.day <= S.deadlineDay;
        for (var i = 0; i < n && L.day <= L.lastRegDay; i++) {
          F.gamesOn(L.day).forEach(function (g) { if (!g.played) F.playGame(g); });
          F.healDays(1);
          if (S.afterDay) S.afterDay(L.day);
          L.day++;
        }
        if (L.day <= S.deadlineDay) F.tradeRound(n / 7);
        if (deadlineWas && L.day > S.deadlineDay) F.news(S.deadlineNews || 'The trade deadline has passed.', 'league');
        F.rosterCheck();
        if (S.boxDays) pruneBoxes(S.boxDays);
        L.week = Math.floor(L.day / 7) + 1;
        F.setLines(L.day, L.day + 6);
        if (L.day > L.lastRegDay) {
          F.startPlayoffs();
          L.phase = 'playoffs';
          if (S.regularOver) S.regularOver(); else F.news('The regular season is over. ' + S.playoffs.confs.map(function (c) { return F.teamName(L.playoffs.seeds[c][0]) + ' are the top seed in the ' + c; }).join('; ') + '.', 'league');
        }
        break;
      }
      case 'playoffs':
        F.simPlayoffRound();
        if (L.playoffs.champion != null) {
          F.news('CHAMPIONS: ' + (S.noThe ? '' : 'The ') + F.teamName(L.playoffs.champion) + ' win the ' + F.seasonLabel(L.season) + ' ' + S.title + '!', 'champ', L.playoffs.champion);
          if (!S.draft.none) F.setDraftOrder();
          F.doAwards();
          if (F.Staff) F.Staff.seasonEnd();
          L.phase = 'awards';
        }
        break;
      case 'awards':
        F.retirements();
        if (F.Staff) F.Staff.carousel();
        L.boxes = {};
        L.season++;
        L.dead = L.dead.filter(function (d) { return d.exp >= L.season; });
        L.teams.forEach(function (t) { t.mleUsed = null; });
        if (S.draft.none) { L.phase = 'resign'; break; }
        F.makePicks();
        F.startDraft();
        L.phase = 'draft';
        break;
      case 'draft': {
        var D = L.draft;
        if (D.done) { F.finishDraft(); L.phase = 'resign'; break; }
        var r0 = F.pickById(D.picks[D.idx]).round;
        if (mode === 'pick') F.makePick();
        else if (mode === 'all') { while (!D.done) F.makePick(); }
        else { while (!D.done && F.pickById(D.picks[D.idx]).round === r0) F.makePick(); }
        break;
      }
      case 'resign':
        F.processResign();
        L.phase = 'fa'; L.faDay = 0;
        F.faDay();
        F.tradeRound(1);
        break;
      case 'fa':
        if (L.faDay >= S.faDays.length - 1) { F.endFA(); F.startPreseason(); break; }
        L.faDay++;
        F.faDay();
        if (L.faDay % 2 === 0) F.tradeRound(0.7);
        break;
    }
  };
  F.startPreseason = function () {
    var L = F.L, S = F.S;
    L.phase = 'preseason'; L.day = 0; L.week = 0; L.playoffs = null;
    var ups = [];
    F.allPlayers().forEach(function (p) {
      if (p.tid < -1) return;
      if (p.tid >= 0) p.yrs = (p.yrs || 0) + 1;
      if (!p.oh) { p.oh = {}; if (p.tid >= 0) p.oh[L.season - 1] = p.ovr; }
      var d = F.develop(p);
      p.oh[L.season] = p.ovr;
      if (p.tid >= 0 && p.ovr >= S.newsOvr - 3 && Math.abs(d) >= 5) ups.push({ p: p, d: d });
      if (p.inj) { p.inj.days -= 90; if (p.inj.days <= 0) p.inj = null; }
    });
    ups.sort(function (a, b) { return Math.abs(b.d) - Math.abs(a.d); }).slice(0, 8).forEach(function (x) {
      F.news(F.pdesc(x.p) + ' (' + F.teamAbbr(x.p.tid) + ') ' + (x.d > 0 ? 'looks much improved in camp (+' + x.d + ')' : 'shows his age in camp (' + x.d + ')'), 'player', x.p.tid, { pid: x.p.id });
    });
    if (S.promoteAll) S.promoteAll();
    L.teams.forEach(function (t) { F.fillFromFA(t.id); F.trimRoster(t.id); F.setStrategy(t); });
    F.makeSchedule();
    F.genClass(L.season + 1);
    F.news(S.preseasonNews ? S.preseasonNews() : 'Training camps open for the ' + F.seasonLabel(L.season) + ' season.', 'league');
  };
})(this.FO = this.FO || {});

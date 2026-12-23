// Core league model shared by every sport: league creation, players, contracts and cap, development, rosters, news.
// The sport definition (F.S) supplies teams, rosters, ratings, the game simulator and rule constants.
(function (F) {
  'use strict';
  F.SAVE_VERSION = 1;
  F.PHASES = { preseason: 'Preseason', regular: 'Regular Season', playoffs: 'Playoffs', awards: 'Season Wrap-Up', draft: 'Draft', resign: 'Re-signing', fa: 'Free Agency' };
  F.ORDER = ['preseason', 'regular', 'playoffs', 'awards', 'draft', 'resign', 'fa'];

  F.age = function (p) { return F.L.season - p.born; };
  F.seasonLabel = function (y) { return F.S.seasonLabel ? F.S.seasonLabel(y) : String(y); };

  // ---------- Roster index (cached; every team change goes through F.setTeam) ----------
  F._rv = 0;
  var rCache = { v: -1, map: null };
  // Keep the index current by moving one player at a time; lists stay in id order, as a full rebuild would leave them.
  function put(p) { var l = rCache.map[p.tid] || (rCache.map[p.tid] = []), i = l.length; while (i > 0 && l[i - 1].id > p.id) i--; l.splice(i, 0, p); }
  F.setTeam = function (p, tid) {
    if (p.tid === tid) return;
    if (rCache.v === F._rv && rCache.L === F.L && F.L.players[p.id] === p) { var l = rCache.map[p.tid], i = l ? l.indexOf(p) : -1; if (i >= 0) { l.splice(i, 1); p.tid = tid; put(p); return; } }
    p.tid = tid; F._rv++;
  };
  function rebuild() {
    var m = {}, P = F.L.players;
    for (var k in P) { var p = P[k]; (m[p.tid] || (m[p.tid] = [])).push(p); }
    rCache = { v: F._rv, map: m, L: F.L };
  }
  F.roster = function (tid) {
    if (rCache.v !== F._rv || rCache.L !== F.L) rebuild();
    return (rCache.map[tid] || []).slice();
  };
  F.freeAgents = function () { return F.roster(-1); };
  F.allPlayers = function () { var out = [], P = F.L.players; for (var k in P) out.push(P[k]); return out; };
  F.healthy = function (tid) { return F.roster(tid).filter(function (p) { return !p.inj; }); };

  // ---------- News ----------
  F.stamp = function () {
    var L = F.L, when = F.PHASES[L.phase];
    if (L.phase === 'regular') when = F.dateText(L.day);
    else if (L.phase === 'playoffs' && L.playoffs) when = F.roundName(L.playoffs.round);
    else if (L.phase === 'fa' && F.S.faDays) when = F.S.faDays[L.faDay] || when;
    return { season: L.season, when: when };
  };
  F.news = function (text, type, tid, extra) {
    var L = F.L, s = F.stamp();
    var n = { id: ++L.newsId, season: s.season, when: s.when, type: type || 'news', text: text, tid: tid == null ? null : tid };
    if (extra) for (var k in extra) n[k] = extra[k];
    L.news.push(n);
    if (L.news.length > 4000) L.news.splice(0, L.news.length - 3500);
    return n;
  };
  F.teamName = function (tid) { var t = F.L.teams[tid]; return t ? (t.city ? t.city + ' ' + t.name : t.name) : 'Free agent'; };
  F.teamAbbr = function (tid) { var t = F.L.teams[tid]; return t ? t.abbr : 'FA'; };
  F.pdesc = function (p) { return p.pos + ' ' + p.name + ' (' + p.ovr + ' OVR)'; };

  // ---------- Cap & money (values in $M, scaled each season by the sport's growth rate) ----------
  var scales = {};
  F.capScale = function (season) { var y = (season || F.L.season) - F.S.startSeason; return scales[y] || (scales[y] = Math.pow(1 + (F.S.cap.growth || 0), y)); };
  F.capValue = function (key, season) { var v = F.S.cap[key]; return v == null ? null : v * F.capScale(season); };
  F.minSalary = function (p) { return F.S.cap.min * F.capScale() * (p && p.yrs >= 7 ? 1.4 : p && p.yrs >= 3 ? 1.15 : 1); };
  F.capHit = function (p, season) { season = season || F.L.season; if (p.res && F.S.cap.resFree && (!p.contract || p.contract.amt <= F.S.cap.resFree * F.capScale(season))) return 0; return p.contract && p.contract.exp >= season ? p.contract.amt : 0; };
  F.payroll = function (tid, season) {
    season = season || F.L.season;
    var s = F.sum(F.roster(tid), function (p) { return F.capHit(p, season); });
    (F.L.dead || []).forEach(function (d) { if (d.tid === tid && d.from <= season && d.exp >= season) s += d.amt; });
    return s;
  };
  F.capSpace = function (tid, season) {
    var C = F.S.cap;
    if (C.type === 'none') return F.teamBudget(tid, season) - F.payroll(tid, season);
    return F.capValue('cap', season) - F.payroll(tid, season);
  };
  // Spending limit used by the AI (hard cap for hard-cap leagues, budget for no-cap leagues, tax line-ish for soft caps).
  F.teamBudget = function (tid, season) {
    var t = F.L.teams[tid], C = F.S.cap;
    if (C.type === 'hard') return F.capValue('cap', season);
    if (C.type === 'none') return (t.budget || C.cap) * F.capScale(season);
    var lim = F.capValue('tax', season) || F.capValue('cap', season) * 1.2;
    return lim * (t.strategy === 'contend' ? 1.08 : t.strategy === 'rebuild' ? 0.88 : 0.98) * (0.94 + 0.04 * (t.market || 2));
  };
  F.marketValue = function (p) {
    var v = F.S.marketValue(p, F.age(p));
    return Math.max(F.minSalary(p), v * F.capScale());
  };
  F.maxSalary = function (p) { return F.S.maxSalary ? F.S.maxSalary(p) * F.capScale() : Infinity; };
  F.release = function (p, why) {
    var L = F.L, tid = p.tid;
    if (tid < 0) return;
    var dead = 0;
    if (p.contract && F.S.cap.guaranteed !== false) {
      for (var y = L.season; y <= p.contract.exp; y++) dead += p.contract.amt;
      var yrs = p.contract.exp - L.season + 1;
      if (dead > 0.01 && yrs > 0) L.dead.push({ tid: tid, amt: p.contract.amt * (F.S.cap.deadFrac == null ? 1 : F.S.cap.deadFrac), from: L.season, exp: p.contract.exp, name: p.name });
    }
    F.setTeam(p, -1);
    p.contract = null;
    p.history.push({ season: L.season, tid: -1, how: 'released' });
    if (p.ovr >= F.S.newsOvr) F.news(F.teamName(tid) + ' release ' + F.pdesc(p) + (why ? ' (' + why + ')' : ''), 'release', tid, { pid: p.id });
  };
  F.sign = function (p, tid, amt, years, how) {
    var L = F.L;
    F.setTeam(p, tid);
    p.contract = { amt: Math.round(amt * 100) / 100, exp: L.season + years - 1 + (L.phase === 'resign' || L.phase === 'fa' || L.phase === 'draft' ? 0 : 0), sy: L.season, yrs: years };
    p.history.push({ season: L.season, tid: tid, how: how || 'signed' });
    p.lastTid = tid;
  };

  // ---------- Ratings & development ----------
  F.calcOvr = function (p) { p.ovr = Math.round(F.clamp(F.S.ovr(p.pos, p.r), 25, 99)); return p.ovr; };
  // Build ratings so the overall lands on the target.
  F.fitRatings = function (pos, target, tags) {
    var r = F.S.genRatings(pos, target, tags || '');
    for (var it = 0; it < 4; it++) {
      var cur = F.S.ovr(pos, r), d = target - cur;
      if (Math.abs(d) < 0.4) break;
      for (var k in r) r[k] = F.clamp(r[k] + d, 20, 99);
    }
    for (var k2 in r) r[k2] = Math.round(r[k2]);
    return r;
  };
  F.makePlayer = function (o) {
    var L = F.L;
    var p = {
      id: ++L.pidSeq, name: o.name, pos: o.pos, born: L.season - o.age, tid: o.tid, nat: o.nat || F.S.defaultNat || 'us',
      r: o.r || F.fitRatings(o.pos, o.ovr, o.tags), ovr: 0, pot: 0, contract: null, stats: {}, inj: null, history: [], draft: o.draft || null,
      real: !!o.real, yrs: o.yrs != null ? o.yrs : Math.max(0, o.age - (F.S.rookieAge || 21)), awards: [], tags: o.tags || ''
    };
    F.calcOvr(p);
    var age = o.age, peak = F.S.peakAge || 27;
    p.pot = o.pot || Math.round(Math.max(p.ovr, p.ovr + Math.max(0, peak - age) * (F.S.growth || 2.2) * F.clamp(F.gauss(0.75, 0.3), 0.15, 1.4)));
    p.pot = Math.min(99, p.pot);
    if (o.amt != null && o.tid >= 0) p.contract = { amt: o.amt, exp: o.exp, sy: L.season, yrs: o.exp - L.season + 1, rookie: !!o.rookie };
    if (o.tid >= 0) p.history.push({ season: L.season, tid: o.tid, how: o.how || 'roster' });
    if (o.college) p.college = o.college;
    L.players[p.id] = p;
    if (rCache.v === F._rv && rCache.L === L) put(p); else F._rv++;
    return p;
  };
  // Generic yearly development: young players grow toward potential, vets decline.
  F.develop = function (p) {
    var S = F.S, age = F.age(p);
    var mean = F.interp(S.devCurve, age) + (age <= (S.peakAge || 27) ? (p.pot - p.ovr) * (S.potPull || 0.18) : 0);
    if (mean > 0) mean *= F.clamp((99 - p.ovr) / (S.ceilSpan || 18), 0.15, 1);
    var d = F.gauss(mean, S.devSd || 2.6);
    if (p.ovr >= (S.starOvr || 84) && d > 0) d *= 0.6;
    var before = p.ovr;
    for (var k in p.r) p.r[k] = F.clamp(Math.round(p.r[k] + d + F.gauss(0, 1.2) * (S.attrNoise || 1)), 15, 99);
    if (S.ageAttrs) S.ageAttrs(p, age);
    F.calcOvr(p);
    if (age >= (S.peakAge || 27) + 1) p.pot = Math.max(p.ovr, Math.round(p.pot - 2 + (p.ovr - before) * 0.5));
    else p.pot = F.clamp(Math.round(p.pot + F.gauss(0, 1.6)), p.ovr, 99);
    return p.ovr - before;
  };

  // ---------- Team strength ----------
  // Sport provides strength(players) on the player-rating scale; coaching adds a little.
  F.teamOvr = function (tid, healthyOnly) {
    var ps = healthyOnly ? F.healthy(tid) : F.roster(tid);
    var t = F.L.teams[tid];
    var base = F.S.strength(ps, tid);
    var hc = t.hc && F.L.staff[t.hc] ? F.L.staff[t.hc] : null;
    return base + (hc ? (hc.rating - 70) * 0.04 : 0);
  };
  F.powerRank = function () {
    var st = F.standings();
    return F.L.teams.map(function (t) {
      var r = st[t.id], g = r.gp || 0, o = F.teamOvr(t.id, true);
      var score = o + (g ? (r.pct - 0.5) * 12 * Math.min(1, g / 20) + (r.pf - r.pa) / g * (F.S.powerDiff || 0.25) : 0);
      return { tid: t.id, ovr: o, score: score, rec: r };
    }).sort(function (a, b) { return b.score - a.score; });
  };

  // ---------- League creation ----------
  F.newLeague = function (opts) {
    opts = opts || {};
    var S = F.S;
    var seed = opts.seed != null && opts.seed !== '' ? (+opts.seed | 0) : (Date.now() ^ Math.floor(Math.random() * 1e9)) | 0;
    var L = F.L = {
      sport: S.id, version: F.SAVE_VERSION, name: opts.name || ('My ' + S.short + ' League'), seed: seed, rng: seed,
      season: S.startSeason, phase: S.startPhase || 'preseason', day: 0, week: 0, faDay: 0,
      teams: [], players: {}, pidSeq: 0, schedule: [], boxes: {}, news: [], newsId: 0, tradeLog: [], history: [], picks: [],
      draftOrder: {}, draft: null, dead: [], staff: {}, staffSeq: 0, records: {}, gameRecs: {}, lottery: {}, playoffs: null,
      settings: { injuries: true, tradeFreq: 1, lottery: true }, created: Date.now()
    };
    S.teams.forEach(function (d, i) {
      L.teams.push({ id: i, abbr: d.abbr, city: d.city, name: d.name, conf: d.conf, div: d.div, colors: d.colors, market: d.market || 2,
        strategy: 'middle', seasons: [], titles: 0, confTitles: 0, budget: d.budget || null, league: d.league, prevRec: d.prev || null, stadium: d.stadium });
    });
    if (F.Staff) F.Staff.init();
    S.loadRosters(L);
    L.teams.forEach(function (t) { F.fillRoster(t.id, true); });
    if (S.genFreeAgents) S.genFreeAgents(L);
    F.makePicks();
    L.teams.forEach(function (t) { F.setStrategy(t); });
    if (S.afterCreate) S.afterCreate(L);
    F.news('Welcome to ' + L.name + '. ' + (S.startNote || ''), 'league');
    return L;
  };
  // Fill a roster with generated depth players up to the sport's targets.
  F.fillRoster = function (tid, initial) {
    var S = F.S, ps = F.roster(tid), cnt = {};
    ps.forEach(function (p) { var g = S.posGroup ? S.posGroup(p.pos) : p.pos; cnt[g] = (cnt[g] || 0) + 1; });
    var made = 0;
    Object.keys(S.rosterTarget).forEach(function (g) {
      while ((cnt[g] || 0) < S.rosterTarget[g] && F.roster(tid).length < S.rosterMax) {
        var pos = S.groupPos ? S.groupPos(g) : g;
        var age = F.randInt(S.depthAge[0], S.depthAge[1]);
        var ovr = Math.round(F.clamp(F.gauss(S.depthOvr[0], S.depthOvr[1]), S.depthOvr[2], S.depthOvr[3]));
        if (!initial) ovr = Math.min(ovr, S.depthOvr[0] + 2);
        var nat = S.randNat ? S.randNat(tid) : S.defaultNat;
        var p = F.makePlayer({ name: F.randName(nat), nat: nat, pos: pos, age: age, ovr: ovr, tid: tid, how: 'depth' });
        var yrs = F.randInt(1, 2);
        p.contract = { amt: Math.round(F.minSalary(p) * F.rand() * 0.3 * 100 + F.minSalary(p) * 100) / 100, exp: F.L.season + yrs - 1, sy: F.L.season, yrs: yrs };
        cnt[g] = (cnt[g] || 0) + 1; made++;
      }
    });
    return made;
  };

  // ---------- Draft picks (tradeable, 4 future drafts) ----------
  F.makePicks = function () {
    var L = F.L, S = F.S, first = L.phase === 'draft' || L.phase === 'awards' ? L.season : L.season + 1;
    if (L.phase === 'awards') first = L.season + 1;
    for (var y = first; y < first + 4; y++) {
      for (var r = 1; r <= S.draft.rounds; r++) {
        L.teams.forEach(function (t) {
          if (!L.picks.some(function (pk) { return pk.season === y && pk.round === r && pk.orig === t.id; }))
            L.picks.push({ id: y * 1000 + r * 100 + t.id, season: y, round: r, orig: t.id, tid: t.id });
        });
      }
    }
  };
  F.pickById = function (id) { return F.L.picks.find(function (p) { return p.id === id; }); };
  F.pickLabel = function (pk) { return pk.season + ' ' + F.ordinal(pk.round) + (pk.orig !== pk.tid ? ' (' + F.teamAbbr(pk.orig) + ')' : ''); };

  // ---------- Team strategy ----------
  F.setStrategy = function (t) {
    var ranks = F.L.teams.map(function (x) { return { id: x.id, o: F.teamOvr(x.id) }; }).sort(function (a, b) { return b.o - a.o; });
    var rank = ranks.findIndex(function (x) { return x.id === t.id; }) + 1, n = ranks.length;
    var core = F.roster(t.id).filter(function (p) { return p.ovr >= F.S.starOvr && F.age(p) <= (F.S.peakAge || 27) + 3; }).length;
    t.strategy = rank <= Math.round(n * 0.3) ? 'contend' : rank > Math.round(n * 0.7) && core <= 1 ? 'rebuild' : 'middle';
    t.expRank = rank;
  };

  // ---------- Dates ----------
  F.dateOf = function (day, season) {
    var S = F.S, s0 = S.seasonStart(season || F.L.season);
    var d = new Date(Date.UTC(s0[0], s0[1] - 1, s0[2]));
    d.setUTCDate(d.getUTCDate() + (day || 0));
    return d;
  };
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  F.dateText = function (day, season, noDow) { var d = F.dateOf(day, season); return (noDow ? '' : DOW[d.getUTCDay()] + ', ') + MON[d.getUTCMonth()] + ' ' + d.getUTCDate(); };
})(this.FO = this.FO || {});

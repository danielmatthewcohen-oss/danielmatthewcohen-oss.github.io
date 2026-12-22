// Head coaches (managers in baseball and soccer) and general managers for every non-NFL sport.
// Staff are persistent people in L.staff; teams hold their ids. They win, lose, get fired, get rehired and retire,
// and some retired players become coaching candidates.
(function (F) {
  'use strict';
  var St = F.Staff = {};
  St.ROLE = { HC: 'Head coach', GM: 'General manager' };
  St.roleName = function (r) { return r === 'HC' ? (F.S.coachTitle || 'Head coach') : (F.S.gmTitle || 'General manager'); };
  function L_() { return F.L; }
  St.add = function (o) {
    var L = L_(), id = ++L.staffSeq;
    var c = Object.assign({ id: id, tid: -1, since: null, w: 0, l: 0, t: 0, champs: 0, hcSeasons: 0, career: [] }, o);
    c.style = c.style || F.pick(c.role === 'GM' ? F.S.gmStyles : F.S.coachStyles);
    L.staff[id] = c;
    return c;
  };
  St.get = function (id) { return id == null ? null : L_().staff[id]; };
  St.of = function (tid, role) { var t = L_().teams[tid]; return St.get(role === 'GM' ? t.gm : t.hc); };
  function gen(role, quality) {
    var age = role === 'GM' ? F.randInt(38, 58) : F.randInt(36, 58);
    return St.add({ name: F.randName(F.S.staffNat ? F.S.staffNat() : F.S.defaultNat), age: age, role: role, rating: Math.round(F.clamp(F.gauss(quality || 64, 6), 45, 85)), generated: true });
  }
  function startJob(c, tid, season, how) {
    var L = L_(), t = L.teams[tid];
    c.tid = tid; c.since = season; c.lastTid = tid;
    c.career.push({ tid: tid, role: c.role, from: season, to: null, how: null });
    if (c.role === 'GM') t.gm = c.id; else t.hc = c.id;
  }
  function endJob(c, season, how) {
    var L = L_(), t = L.teams[c.tid];
    var j = c.career[c.career.length - 1]; if (j && j.to == null) { j.to = season; j.how = how; }
    if (t) { if (c.role === 'GM' && t.gm === c.id) t.gm = null; if (c.role === 'HC' && t.hc === c.id) t.hc = null; }
    c.tid = how === 'retired' ? -3 : -1;
    if (how === 'retired') c.retired = season;
    if (how === 'fired') c.fired = season;
  }
  St.init = function () {
    var L = L_(), S = F.S;
    S.teams.forEach(function (d, i) {
      var hc = St.add({ name: d.coach || F.randName(d.nat), age: (S.staffAge && S.staffAge[d.coach]) || F.randInt(45, 60), role: 'HC', rating: (S.staffRating && S.staffRating[d.coach]) || 64 + (F.hashStr(d.coach || '') % (S.staffRating ? 11 : 16)), real: !!d.coach });
      startJob(hc, i, (S.staffSince && S.staffSince[d.coach]) || (S.staffSince ? S.startSeason : 0) || d.coachSince || S.startSeason - 2, 'hired');
      var gm = St.add({ name: d.gm || F.randName(d.nat), age: (S.staffAge && S.staffAge[d.gm]) || F.randInt(42, 62), role: 'GM', rating: 62 + (F.hashStr(d.gm || '') % 18), real: !!d.gm });
      startJob(gm, i, d.gmSince || S.startSeason - 3, 'hired');
    });
    (S.freeCoaches || []).forEach(function (x) { St.add({ name: x[0], age: x[1], role: 'HC', rating: x[2], real: true }); });
    for (var i = 0; i < 14; i++) gen('HC', 63);
    for (var j = 0; j < 6; j++) gen('GM', 62);
  };
  St.result = function (g) {
    var L = L_();
    [[g.home, g.hs, g.as], [g.away, g.as, g.hs]].forEach(function (x) {
      var t = L.teams[x[0]];
      [t.hc, t.gm].forEach(function (id) { var c = St.get(id); if (!c) return; if (x[1] > x[2]) c.w++; else if (x[1] < x[2]) c.l++; else c.t++; });
    });
  };
  St.seasonEnd = function () {
    var L = L_(), P = L.playoffs;
    L.teams.forEach(function (t) { var c = St.get(t.hc); if (c) c.hcSeasons++; });
    var t = L.teams[P.champion];
    [t.hc, t.gm].forEach(function (id) { var c = St.get(id); if (c) c.champs++; });
  };
  St.playerToCoach = function (p) {
    var S = F.S, age = F.age(p);
    if (age < 30 || (p.yrs || 0) < 6) return;
    var ch = (S.coachChance ? S.coachChance(p) : 0.1) * (p.ovr >= 75 ? 1.3 : 1);
    if (!F.chance(ch)) return;
    var c = St.add({ name: p.name, age: age, role: 'HC', rating: Math.round(F.clamp(F.gauss(60 + (p.awards.length ? 3 : 0), 6), 45, 82)), exPid: p.id, exPos: p.pos, ready: L_().season + F.randInt(2, 5) });
    if (p.real || p.ovr >= S.newsOvr) F.news(p.name + ' joins a coaching staff after retiring. He could be a head coaching candidate in a few years.', 'coach', null, { pid: p.id });
    return c;
  };
  // Expected finish from the preseason ranking; heat rises when a team falls short.
  function heat(t, c, rec, season) {
    var n = L_().teams.length, pct = rec.gp ? rec.pct : 0.5;
    var exp = 0.5 + (n / 2 - (t.expRank || n / 2)) / n * 0.5;
    var h = (exp - pct) * 4 + (pct < 0.35 ? 1.2 : pct < 0.45 ? 0.5 : 0) - (rec.made ? 0.8 : 0);
    var tenure = season - c.since;
    if (tenure <= 1) h -= 1.4; else if (tenure === 2) h -= 0.4;
    if (c.champs) h -= 0.8;
    return h;
  }
  St.carousel = function () {
    var L = L_(), S = F.S, season = L.season, st = F.standings(), po = F.playoffTeams();
    var fired = [];
    // retirements
    F.Staff.list(function (c) { return c.tid >= -1; }).forEach(function (c) {
      var pr = c.age >= 74 ? 0.5 : c.age >= 68 ? 0.22 : c.age >= 63 ? 0.08 : 0.01;
      if (c.tid === -1) pr = pr * 2 + (c.age > 60 ? 0.1 : 0);
      if (c.champs && c.age >= 62 && c.tid >= 0) pr *= 1.6;
      if (!F.chance(pr)) return;
      var tid = c.tid;
      if (tid >= 0) { F.news(F.teamName(tid) + ' ' + St.roleName(c.role).toLowerCase() + ' ' + c.name + ' retires' + (c.w + c.l ? ' (' + c.w + '-' + c.l + ' in this league)' : ''), c.role === 'GM' ? 'front' : 'coach', tid); }
      endJob(c, season, 'retired');
    });
    // firings
    L.teams.forEach(function (t) {
      var rec = Object.assign({ made: !!po[t.id] }, st[t.id]);
      var c = St.get(t.hc);
      if (c) {
        var h = heat(t, c, rec, season);
        if (F.chance(F.clamp(h * 0.42 + 0.02, 0, 0.92))) {
          F.news(F.teamName(t.id) + ' fire ' + St.roleName('HC').toLowerCase() + ' ' + c.name + ' after a ' + F.recText(st[t.id]) + ' season', 'coach', t.id);
          endJob(c, season, 'fired'); fired.push(t.id);
          var g = St.get(t.gm);
          if (g && F.chance(0.35) && season - g.since >= 3) { F.news(F.teamName(t.id) + ' also part ways with ' + St.roleName('GM').toLowerCase() + ' ' + g.name, 'front', t.id); endJob(g, season, 'fired'); }
        }
      }
      var gm = St.get(t.gm);
      if (gm && !gm.owner && season - gm.since >= 4) {
        var recent = t.seasons.slice(-4), w = F.sum(recent, function (x) { return x.w; }), l = F.sum(recent, function (x) { return x.l + (x.otl || 0); });
        var pct = w / Math.max(1, w + l);
        if (pct < 0.42 && F.chance((0.42 - pct) * 3)) { F.news(F.teamName(t.id) + ' fire ' + St.roleName('GM').toLowerCase() + ' ' + gm.name + ' (' + w + '-' + l + ' over four seasons)', 'front', t.id); endJob(gm, season, 'fired'); }
      }
    });
    // hire GMs first, then coaches
    L.teams.forEach(function (t) { if (t.gm == null) hire(t, 'GM', season); });
    L.teams.forEach(function (t) { if (t.hc == null) hire(t, 'HC', season); });
    // age everyone, trim the unemployed pool
    var pool = 0;
    F.Staff.list(function (c) { return c.tid !== -3; }).forEach(function (c) { c.age++; if (c.tid === -1) pool++; });
    if (pool < 14) for (var i = pool; i < 14; i++) gen(F.chance(0.7) ? 'HC' : 'GM', 63);
    F.Staff.list(function (c) { return c.tid === -1 && c.generated && !c.w && !c.l && c.age > 62; }).forEach(function (c) { delete L.staff[c.id]; });
  };
  function hire(t, role, season) {
    var L = L_();
    var cands = F.Staff.list(function (c) { return c.tid === -1 && c.role === role && (!c.ready || c.ready <= season) && !(c.fired === season && c.lastTid === t.id); });
    if (role === 'HC' && cands.length < 4) for (var i = 0; i < 3; i++) cands.push(gen('HC', 63));
    if (role === 'GM' && cands.length < 3) for (var j = 0; j < 3; j++) cands.push(gen('GM', 62));
    var best = null, bs = -1e9;
    cands.forEach(function (c) {
      var sc = c.rating * (role === 'HC' && F.S.coachPull ? F.S.coachPull(t) : 1) + F.gauss(0, 4) + (c.champs ? 3 : 0) + (c.w + c.l > 100 ? 2 : 0) + (c.exPid ? 1.5 : 0) - Math.max(0, c.age - 62) * 0.6;
      if (sc > bs) { bs = sc; best = c; }
    });
    var re = best.career.some(function (j) { return j.role === role; });
    startJob(best, t.id, season + 1, 'hired');
    F.news(F.teamName(t.id) + ' hire ' + best.name + ' as ' + St.roleName(role).toLowerCase() + (re ? ' (rehired; previously ' + best.career.filter(function (j) { return j.to != null; }).slice(-1).map(function (j) { return F.teamAbbr(j.tid) + ' ' + j.from + '-' + j.to; }).join('') + ')' : best.exPid ? ' (former player)' : ''), role === 'GM' ? 'front' : 'coach', t.id);
  }
  // Give a club added after the league started its own manager and executive.
  St.fill = function (tid, coach, gm) {
    [['HC', coach], ['GM', gm]].forEach(function (x) {
      var c = St.add({ name: x[1] || F.randName(F.L.teams[tid].nat), age: F.randInt(40, 58), role: x[0], rating: Math.round(F.clamp(F.gauss(62, 5), 48, 78)), real: !!x[1] });
      startJob(c, tid, F.L.season, 'hired');
    });
  };
  // Mid-season change (used by leagues where managers rarely survive a bad run).
  St.sack = function (tid, why) {
    var L = L_(), t = L.teams[tid], c = St.get(t.hc); if (!c) return;
    F.news(F.teamName(tid) + ' sack ' + St.roleName('HC').toLowerCase() + ' ' + c.name + (why ? ' ' + why : ''), 'coach', tid);
    endJob(c, L.season, 'fired'); c.fired = L.season - 1;
    hire(t, 'HC', L.season - 1);
  };
  St.list = function (filter) { var out = [], S = L_().staff; for (var k in S) if (!filter || filter(S[k])) out.push(S[k]); return out; };
})(this.FO = this.FO || {});

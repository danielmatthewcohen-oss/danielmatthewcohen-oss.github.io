// Pages and display settings for European soccer: league tables, the Champions League, transfers, matches and history.
(function (F) {
  'use strict';
  var S = F.S, CC = S.countries, ORDER = S.ORDER, H = null;
  var LV = ['', 'PL', 'Ch', 'L1', 'L2', 'NL', 'Reg'], CUPN = { FA: 'FA Cup', LC: 'League Cup', PO2: 'Play-off', PO3: 'Play-off', PO4: 'Play-off', PO5: 'Play-off' };
  var SHORT = { Championship: 'Champ', 'League One': 'L1', 'League Two': 'L2', 'National League': 'Nat. League', 'Premier League': 'PL', 'La Liga': 'La Liga', 'Serie A': 'Serie A', Bundesliga: 'Bundesliga', 'Ligue 1': 'Ligue 1' };
  function E(s) { return F.esc(s); }
  function n2(v, d) { return v.toFixed(d); }
  function per(s) { return s.gp ? s.rt / s.gp : 0; }
  function isGk(p) { return p.pos === 'GK'; }
  function topS(s) { var t = F.L.teams[s.tid]; return t && t.tier === 1; }
  function topF(p, s) { return topS(s); }
  function gkF(p, s) { return isGk(p); }
  function pts(r) { return r.pts != null ? r.pts : 3 * r.w + r.t; }
  function rtCls(v) { return v >= 8 ? 'o90' : v >= 7.2 ? 'o80' : v >= 6.6 ? 'o70' : v >= 6 ? 'o60' : 'o0'; }
  function rt(v) { return '<span class="ovr ' + rtCls(v) + '">' + v.toFixed(1) + '</span>'; }
  function col(t, f) { return { t: t, f: f }; }
  var OUT = [col('Apps', function (s) { return s.gp; }), col('Min', function (s) { return s.min || 0; }), col('G', function (s) { return s.g || 0; }), col('A', function (s) { return s.a || 0; }), col('Sh', function (s) { return s.sh || 0; }), col('SoT', function (s) { return s.sot || 0; }), col('KP', function (s) { return s.kp || 0; }), col('Tkl', function (s) { return s.tkl || 0; }), col('YC', function (s) { return s.yc || 0; }), col('RC', function (s) { return s.rc || 0; }), col('Rating', function (s) { return per(s).toFixed(2); })];
  var GKC = [col('Apps', function (s) { return s.gp; }), col('Min', function (s) { return s.min || 0; }), col('CS', function (s) { return s.cs || 0; }), col('GA', function (s) { return s.ga || 0; }), col('Saves', function (s) { return s.sv || 0; }), col('Sv%', function (s) { var t = (s.sv || 0) + (s.ga || 0); return t ? Math.round((s.sv || 0) / t * 100) : '-'; }), col('Rating', function (s) { return per(s).toFixed(2); })];

  // ---------- Which table to show ----------
  function homeLeague() { var L = F.L, f = L.fav != null ? L.teams[L.fav] : null; return f && f.tier ? f.country + (f.tier === 6 ? 5 : f.tier > 1 ? f.tier : '') : 'ENG'; }
  function levels(c) { return c === 'ENG' && F.L.pyramid ? 5 : 2; }
  function lvl(key) { return +key.slice(3) || 1; }
  function confOf(key) { var c = key.slice(0, 3); return CC[c] && lvl(key) <= levels(c) ? S.confName(c, lvl(key)) : null; }
  function seg(base, c, cur) { var h = '<div class="seg">'; for (var i = 1; i <= levels(c); i++) h += '<a href="' + base + c + (i > 1 ? i : '') + '" class="' + (i === cur ? 'on' : '') + '">' + S.confName(c, i) + '</a>'; return h + '</div>'; }
  function tableRows(conf) {
    var L = F.L;
    if (L.finalTables && L.finalTables[conf] && L.phase !== 'awards') return L.finalTables[conf];
    var st = F.standings(); return S.table(conf).map(function (t) { var r = st[t]; return { tid: t, w: r.w, t: r.t, l: r.l, pf: r.pf, pa: r.pa, gp: r.gp, pts: r.pts, last: r.last.slice(-5) }; });
  }
  function form(last) { return '<span class="fm">' + last.map(function (x) { return '<i class="' + (x === 'T' || x === 'D' ? 'd' : x.toLowerCase()) + '">' + (x === 'T' ? 'D' : x) + '</i>'; }).join('') + '</span>'; }
  function zone(cls, i) { return '<span class="zone ' + cls + '">' + i + '</span>'; }
  function leagueTable(key, short) {
    var c = key.slice(0, 3), second = key.length > 3, rows = tableRows(confOf(key)), n = rows.length, sp = (F.L.uclSpots && F.L.phase !== 'regular' && F.L.phase !== 'preseason' ? F.L.uclSpots[c] : S.spots(c));
    var Z = F.L.pyramid && c === 'ENG' && second ? [null, null, [2, 8, 3], [2, 6, 4], [3, 7, 2], [1, 7, 4]][lvl(key)] : null;
    function z(i) { if (Z) return i < Z[0] ? 'ucl' : i < Z[1] ? 'po' : i >= n - Z[2] ? 'rel' : ''; if (second) return i < 2 ? 'ucl' : i < (CC[c].playoff ? 3 : 6) ? 'po' : ''; if (i < sp) return 'ucl'; if (CC[c].playoff) return i >= n - 2 ? 'rel' : i === n - 3 ? 'po' : ''; return i >= n - 3 ? 'rel' : ''; }
    var num = function (t) { return { t: t, num: true }; };
    if (short) return H.table(['#', 'Club', num('P'), num('GD'), num('Pts')], rows.slice(0, short).map(function (r, i) { var gd = r.pf - r.pa; return [zone(z(i), i + 1), H.chip(r.tid, true), r.gp, (gd > 0 ? '+' : '') + gd, '<b>' + pts(r) + '</b>']; }), { sortable: false });
    return H.table(['#', 'Club', num('P'), num('W'), num('D'), num('L'), num('GF'), num('GA'), num('GD'), num('Pts'), 'Form'], rows.map(function (r, i) { var gd = r.pf - r.pa; return [zone(z(i), i + 1), H.chip(r.tid, true), r.gp, r.w, r.t, r.l, r.pf, r.pa, (gd > 0 ? '+' : '') + gd, '<b>' + pts(r) + '</b>', form(r.last)]; }), { sortable: false });
  }
  function leagueTabs(base, cur, extra) { return H.tabs(base, ORDER.map(function (c) { return [c, CC[c].adj]; }).concat(extra || []), cur); }

  // ---------- Champions League ----------
  function uclTable() {
    var num = function (t) { return { t: t, num: true }; };
    return H.table(['#', 'Club', 'Country', num('P'), num('W'), num('D'), num('L'), num('GF'), num('GA'), num('GD'), num('Pts'), 'Form'], S.uclTable().map(function (r, i) { var t = F.L.teams[r.tid], gd = r.pf - r.pa; return [zone(i < 8 ? 'ucl' : i < 24 ? 'po' : 'rel', i + 1), H.chip(r.tid, true), E(t.tier === 0 ? t.country : CC[t.country].adj), r.gp, r.w, r.t, r.l, r.pf, r.pa, (gd > 0 ? '+' : '') + gd, '<b>' + r.pts + '</b>', form(r.last)]; }), { sortable: false });
  }
  function bracket() {
    var U = F.L.ucl;
    function side(s, tid, i) { var done = s.winner != null, any = s.games.some(function (g) { var x = F.gameById(g); return x && x.played; }), w = s.wins; if (!done && any) { w = [0, 0]; s.games.forEach(function (id) { var g = F.gameById(id); if (g.played) { w[g.home === s.hi ? 0 : 1] += g.hs; w[g.home === s.hi ? 1 : 0] += g.as; } }); } return '<div class="bk-row' + (done ? (s.winner === tid ? ' win' : ' lose') : '') + '"><span class="bk-seed">' + (i ? s.loSeed : s.hiSeed) + '</span>' + H.chip(tid, true) + '<span class="bk-score">' + (any ? w[i] : '') + '</span></div>'; }
    function box(s) {
      if (!s) return '<div class="bk-game"><div class="bk-row tbd"><span></span><span class="dim">To be decided</span></div><div class="bk-row tbd"><span></span><span class="dim">To be decided</span></div></div>';
      var gs = s.games.map(F.gameById), pl = gs.filter(function (g) { return g && g.played; }), last = pl[pl.length - 1];
      var ft = pl.length ? pl.map(function (g) { return '<a href="#/game/' + g.id + '">' + (g.home === s.hi ? g.hs + '-' + g.as : g.as + '-' + g.hs) + '</a>'; }).join(', ') + (s.so ? ' · pens ' + Math.max(s.so[0], s.so[1]) + '-' + Math.min(s.so[0], s.so[1]) : s.et ? ' · after extra time' : '') : F.dateText(gs[0].day, null, true) + (gs[1] ? ' and ' + F.dateText(gs[1].day, null, true) : '');
      return '<div class="bk-game' + (last ? ' played" data-game="' + last.id : '') + '">' + side(s, s.hi, 0) + side(s, s.lo, 1) + '<div class="bk-foot">' + ft + '</div></div>';
    }
    var h = '<div class="bk-cols ucl-bk">';
    [8, 8, 4, 2, 1].forEach(function (n, ri) { var l = U.series.filter(function (s) { return s.round === ri + 1; }).sort(function (a, b) { return a.slot - b.slot; }); h += '<div class="bk-col"><div class="bk-h">' + ['Play-offs', 'Round of 16', 'Quarter-finals', 'Semi-finals', 'Final'][ri] + '</div>'; for (var i = 0; i < n; i++) h += box(l[i]); h += '</div>'; });
    return h + '</div>';
  }

  // ---------- FA Cup, League Cup and promotion play-offs ----------
  function lvTag(t) { return '<span class="lv">' + LV[F.L.teams[t].tier] + '</span>'; }
  function tieCard(id, t) {
    var gs = t.games.map(F.gameById), pl = gs.filter(function (g) { return g && g.played; }), sc = [0, 0], last = pl[pl.length - 1], done = t.winner != null, up = done && F.L.teams[t.winner].tier - F.L.teams[t.winner === t.a ? t.b : t.a].tier;
    pl.forEach(function (g) { sc[g.home === t.a ? 0 : 1] += g.hs; sc[g.home === t.a ? 1 : 0] += g.as; });
    function row(x, i) { return '<div class="bk-row cup-row' + (done ? (t.winner === x ? ' win' : ' lose') : '') + '">' + lvTag(x) + H.chip(x, true) + '<span class="bk-score">' + (pl.length ? sc[i] : '') + '</span></div>'; }
    var ft = !pl.length ? F.dateText(gs[0].day, null, true) + (gs[1] ? ' and ' + F.dateText(gs[1].day, null, true) : '') : (t.so ? 'Penalties ' + Math.max(t.so[0], t.so[1]) + '-' + Math.min(t.so[0], t.so[1]) : t.et ? 'After extra time' : gs[1] && pl.length < 2 ? 'First leg' : gs[1] ? 'Aggregate' : 'Full time') + (gs[1] && pl.length ? ' · ' + pl.map(function (g) { return '<a href="#/game/' + g.id + '">' + g.hs + '-' + g.as + '</a>'; }).join(', ') : '');
    return '<div class="bk-game' + (last ? ' played" data-game="' + last.id : '') + '">' + row(t.a, 0) + row(t.b, 1) + '<div class="bk-foot">' + ft + (up > 0 && !S.CUPDEF[id].lv ? ' <span class="warn">Upset</span>' : '') + '</div></div>';
  }
  function cups(args) {
    var L = F.L, tab = args[0] || 'FA', h = '<h1>English Cups <span class="muted" style="font-weight:400">' + F.seasonLabel(L.ucl ? L.ucl.season : L.season) + '</span></h1>' + H.tabs('#/cups/', [['FA', 'FA Cup'], ['LC', 'League Cup'], ['PO', 'Promotion play-offs']], tab);
    if (!L.cups) return h + H.card('', '<div class="empty">' + (L.pyramid ? 'The draws are made when the new season\'s fixtures come out.' : 'This league started before the English cups were added. They join, along with League One, League Two and the National League, when the next summer begins.') + '</div>');
    if (tab === 'PO') return h + S.POS.map(function (id) {
      var C = L.cups[id]; if (!C) return H.card(S.CUPDEF[id].name, '<div class="dim">Starts when the league season ends in early May.</div>') + '<div style="height:14px"></div>';
      return H.card(S.CUPDEF[id].name + (C.winner != null ? ' · 🏆 ' + H.chip(C.winner, true) : ''), '<div class="po-cols">' + [1, 2, 3].map(function (r) { var l = C.ties.filter(function (t) { return t.round === r; }); return l.length ? '<div><div class="bk-h">' + S.cupRound(id, r) + '</div>' + l.map(function (t) { return tieCard(id, t); }).join('') + '</div>' : ''; }).join('') + '</div>') + '<div style="height:14px"></div>';
    }).join('');
    var C = L.cups[tab], n = S.CUPDEF[tab].rounds.length;
    if (C.winner != null) h += '<div class="card bk-champ" style="margin-bottom:16px">🏆 ' + H.chip(C.winner, true) + '</div>';
    for (var r = C.round; r >= 1; r--) { var l = C.ties.filter(function (t) { return t.round === r; }); h += '<div class="day-h">' + S.cupRound(tab, r) + ' <span class="dim" style="text-transform:none;letter-spacing:0;font-weight:500">' + (r === 3 ? (tab === 'FA' ? 'Premier League and Championship clubs enter' : 'Clubs in Europe enter') : r === 2 && tab === 'LC' ? 'The other Premier League clubs enter' : '') + '</span></div><div class="games cup-grid">' + l.map(function (t) { return tieCard(tab, t); }).join('') + '</div>'; }
    if (C.round < n) h += '<p class="legend">Still to come: ' + S.CUPDEF[tab].rounds.slice(C.round).map(function (x) { return x[0] + ' (' + F.dateText(x[1] * 7 + (x[2] ? 4 : 1), null, true) + ')'; }).join(', ') + '.</p>';
    return h + '<p class="legend">' + lvTagKey() + '</p>';
  }
  function lvTagKey() { return ['Premier League', 'Championship', 'League One', 'League Two', 'National League', 'Regional leagues'].map(function (x, i) { return '<span class="lv">' + LV[i + 1] + '</span> ' + x; }).join(' &nbsp; '); }

  // ---------- Match page ----------
  var SL = ['GK', 'RB', 'CB', 'LB', 'DM', 'CM', 'AM', 'RW', 'LW', 'ST'];
  function scorers(g, i) {
    var P = F.L.players, m = {}, o = [];
    ((g.x && g.x.ev) || []).forEach(function (e) { if ((e[2] === 'g' || e[2] === 'p') && e[1] === i) { if (!m[e[3]]) { m[e[3]] = []; o.push(e[3]); } m[e[3]].push(e[0] + "'" + (e[2] === 'p' ? ' (pen)' : '')); } });
    var reds = ((g.x && g.x.ev) || []).filter(function (e) { return e[2] === 'r' && e[1] === i; });
    return o.map(function (pid) { var p = P[pid]; return '<div>' + (p ? '<a href="#/player/' + pid + '">' + E(S.sn(p.name)) + '</a>' : 'Player') + ' <span class="muted">' + m[pid].join(', ') + '</span></div>'; }).join('') + reds.map(function (e) { var p = P[e[3]]; return '<div><span class="cd r"></span> ' + (p ? E(S.sn(p.name)) : '') + ' <span class="muted">' + e[0] + "'</span></div>"; }).join('');
  }
  function game(args) {
    var L = F.L, g = F.gameById(+args[0]); if (!g) return H.card('', 'Match not found.');
    var hT = L.teams[g.home], aT = L.teams[g.away], x = g.x || {}, box = L.boxes[g.id], tie = g.type === 'cup' ? S.tie(g) : g.sid != null && L.ucl ? L.ucl.series.filter(function (s) { return s.id === g.sid; })[0] : null;
    var note = g.so ? E(F.teamName(g.sw)) + ' win ' + Math.max(x.pens[0], x.pens[1]) + '-' + Math.min(x.pens[0], x.pens[1]) + ' on penalties' : g.ot ? 'After extra time' : '';
    if (tie && g.leg === 2 && g.played) { var a = tie.agg || tie.wins; note = 'Aggregate ' + (g.home === (tie.agg ? tie.a : tie.hi) ? a[0] + '-' + a[1] : a[1] + '-' + a[0]) + (note ? ' · ' + note : ''); }
    var h = '<div class="hero match-hero no-fav" style="background:linear-gradient(100deg,' + hT.colors[0] + '99,transparent 42%,transparent 58%,' + aT.colors[0] + '99)"><div class="mh-meta muted">' + E(label(g)) + ' · ' + E(F.dateText(g.day, g.season)) + ' · ' + E(F.seasonLabel(g.season)) + (g.played ? '' : ' · Odds ' + E(F.lineText(g))) + '</div>' +
      '<div class="mh-side">' + H.chip(g.home, true) + (g.played ? '<div class="mh-sc">' + scorers(g, 0) + '</div>' : '') + '</div><div class="mh-score">' + (g.played ? g.hs + ' - ' + g.as : 'v') + (note ? '<div class="mh-note">' + note + '</div>' : '') + '</div><div class="mh-side r">' + H.chip(g.away, true) + (g.played ? '<div class="mh-sc">' + scorers(g, 1) + '</div>' : '') + '</div></div>';
    if (!g.played) return h + H.card('', 'Not played yet.');
    h += H.recapBtn(g);
    if (!x.ev) return h;
    function bar(t, a, b, sf) { var tot = a + b || 1; return '<div class="mb"><b>' + a + (sf || '') + '</b><span>' + t + '</span><b>' + b + (sf || '') + '</b><div class="mb-t"><i style="width:' + (a / tot * 100).toFixed(1) + '%"></i><i style="width:' + (b / tot * 100).toFixed(1) + '%"></i></div></div>'; }
    var ev = x.ev.map(function (e) {
      var p = L.players[e[3]], q = e[4] && L.players[e[4]], nm = function (z) { return z ? '<a href="#/player/' + z.id + '">' + E(z.name) + '</a>' : 'Player'; };
      var t = e[2] === 'g' ? '⚽ ' + nm(p) + (q ? ' <span class="muted">assist ' + E(q.name) + '</span>' : '') : e[2] === 'p' ? '⚽ ' + nm(p) + ' <span class="muted">penalty</span>' : e[2] === 'pm' ? nm(p) + ' <span class="bad">misses a penalty</span>' : e[2] === 'y' ? '<span class="cd y"></span> ' + nm(p) : e[2] === 'r' ? '<span class="cd r"></span> ' + nm(p) + ' <span class="bad">sent off</span>' : '<span class="good">▲</span> ' + nm(p) + ' <span class="muted">for ' + (q ? E(q.name) : '') + '</span>';
      return '<div class="ev ' + (e[1] ? 'a' : 'h') + (/g|p$/.test(e[2]) && e[2] !== 'pm' ? ' goal' : '') + '"><span class="ev-m">' + e[0] + "'</span><div>" + t + '</div></div>';
    }).join('');
    h += '<div class="grid g2"><div>' + H.card('Match stats', !x.sh ? '<div class="dim">Goals and red cards are kept for lower-league matches. Follow a club to keep its full match reports.</div>' : bar('Possession', x.pos, 100 - x.pos, '%') + bar('Shots', x.sh[0], x.sh[1]) + bar('On target', x.sot[0], x.sot[1]) + bar('Expected goals', x.xg[0], x.xg[1]) + '<div class="dim" style="margin-top:10px">Pre-match odds ' + E(F.lineText(g)) + ' (home / draw / away)</div>') + '</div><div>' + H.card('Timeline', '<div class="evs"><div class="ev-h"><span>' + E(hT.abbr) + '</span><span>' + E(aT.abbr) + '</span></div>' + ev + '</div>') + '</div></div><div style="height:16px"></div>';
    if (!box) return h + H.card('', 'Player ratings are kept for five weeks, plus every Champions League match and every match of the team you follow.');
    var all = Object.keys(box).map(function (pid) { return Object.assign({ id: +pid }, box[pid]); }), motm = all.slice().sort(function (a, b) { return b.rt - a.rt; })[0];
    h += '<div class="grid g2">' + [g.home, g.away].map(function (tid, i) {
      var rows = all.filter(function (b) { return b.tid === tid; }).sort(function (a, b) { return (b.gs || 0) - (a.gs || 0) || (a.gs ? SL.indexOf(a.pos) - SL.indexOf(b.pos) : a.ord - b.ord); });
      return H.card(E(F.teamName(tid)) + ' <span class="dim">' + x.form[i] + '</span>', H.table(['Pos', 'Player', { t: 'Rating', num: true }, { t: 'Min', num: true }, { t: 'G', num: true }, { t: 'A', num: true }, { t: 'Sh', num: true }, { t: 'KP', num: true }, { t: 'Tkl', num: true }, { t: 'Sv', num: true }], rows.map(function (b) { return [b.gs ? b.pos : '<span class="good">▲</span>', H.pidLink(b.id, b.name) + (b.id === motm.id ? ' <span class="warn" title="Player of the match">★</span>' : '') + (b.yc ? ' <span class="cd y"></span>' : '') + (b.rc ? ' <span class="cd r"></span>' : ''), rt(b.rt), b.min, b.g || '', b.a || '', b.sh || '', b.kp || '', b.tkl || '', b.sv || '']; }), { sortable: false }), 'tight');
    }).join('') + '</div>';
    return h;
  }
  function label(g) { if (g.type === 'cup') return S.CUPDEF[g.cup].name.replace(/play-offs$/, 'play-off') + ' ' + S.cupRound(g.cup, g.round).toLowerCase().replace(/s$/, '') + (g.leg ? ', leg ' + g.leg : ''); return g.type === 'cl' ? (g.sid != null ? (g.round === 5 ? 'Champions League final' : 'Champions League ' + S.playoffs.names[g.round - 1].toLowerCase() + (g.leg ? ', leg ' + g.leg : '')) : 'Champions League matchday ' + g.rd) : g.lg + ' matchday ' + g.rd; }
  function cardLabel(g) { if (g.type === 'cup') { var r = S.cupRound(g.cup, g.round); return CUPN[g.cup] + ' · ' + (/round$/.test(r) ? 'R' + g.round : r.replace(/s$/, '')) + (g.leg ? ' L' + g.leg : ''); } return g.type === 'cl' ? 'UCL · ' + (g.sid != null ? ['Play-off', 'Last 16', 'Quarter-final', 'Semi-final', 'Final'][g.round - 1] + (g.leg ? ' L' + g.leg : '') : 'MD' + g.rd) : F.dateText(g.day, null, true) + ' · ' + (SHORT[g.lg] || g.lg); }

  // ---------- Transfers ----------
  function deals(list) {
    return H.table(['Player', 'Pos', { t: 'Age', num: true }, { t: 'OVR', num: true }, 'From', 'To', { t: 'Fee', num: true }, 'When', ''], list.map(function (d) { return [H.pidLink(d.pid, d.name), d.pos, d.age, d.ovr, d.seller >= 0 ? H.chip(d.seller, true) : '<span class="dim">Free agent</span>', H.chip(d.buyer, true), d.kind === 'loan' ? '<span data-v="0">Loan</span>' : d.kind === 'free' ? '<span data-v="0">Free</span>' : '<span data-v="' + d.fee + '">' + F.money(d.fee) + '</span>', E(d.when), H.dealBtn(F.L.tradeLog.indexOf(d))]; }), { tall: true });
  }
  function transfers(args) {
    var L = F.L, seasons = L.tradeLog.map(function (d) { return d.season; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).sort(function (a, b) { return b - a; }), tab = args[0] || 'top', yr = args[1] ? +args[1] : seasons[0], all = L.tradeLog.filter(function (d) { return d.season === yr; });
    var h = '<div class="spread page-h"><h1>Transfers</h1>' + (seasons.length ? '<select aria-label="Season" onchange="location.hash=\'#/trades/' + tab + '/\'+this.value">' + seasons.map(function (y) { return '<option value="' + y + '"' + (y === yr ? ' selected' : '') + '>' + F.seasonLabel(y) + '</option>'; }).join('') + '</select>' : '') + '</div>';
    if (!seasons.length) return h + H.card('', '<div class="empty">No deals yet. The winter window opens on January 1, and the big business happens in summer.</div>');
    h += H.tabs('#/trades/', [['top', 'Biggest deals'], ['latest', 'Latest'], ['loans', 'Loans'], ['spend', 'Net spend']], tab);
    if (tab === 'spend') {
      var m = {}; all.forEach(function (d) { if (d.kind !== 'transfer') return; (m[d.buyer] || (m[d.buyer] = [0, 0, 0, 0]))[0] += d.fee; m[d.buyer][2]++; (m[d.seller] || (m[d.seller] = [0, 0, 0, 0]))[1] += d.fee; m[d.seller][3]++; });
      return h + H.card('', H.table(['Club', 'League', { t: 'In', num: true }, { t: 'Spent', num: true }, { t: 'Out', num: true }, { t: 'Received', num: true }, { t: 'Net', num: true }], Object.keys(m).sort(function (a, b) { return (m[b][0] - m[b][1]) - (m[a][0] - m[a][1]); }).map(function (t) { var x = m[t], net = x[1] - x[0]; return [H.chip(+t, true), E(L.teams[t].conf), x[2], F.money(x[0]), x[3], F.money(x[1]), '<span class="' + (net >= 0 ? 'good' : 'bad') + '">' + (net > 0 ? '+' : '') + F.money(net) + '</span>']; }), { tall: true }), 'tight');
    }
    var list = tab === 'loans' ? all.filter(function (d) { return d.kind === 'loan'; }).reverse() : tab === 'latest' ? all.slice().reverse().slice(0, 250) : all.filter(function (d) { return d.kind === 'transfer'; }).sort(function (a, b) { return b.fee - a.fee; }).slice(0, 150);
    return h + H.card('', deals(list), 'tight');
  }
  function teamDeals(tid) {
    var L = F.L, all = L.tradeLog.filter(function (d) { return d.buyer === tid || d.seller === tid; }), yr = all.length ? all[all.length - 1].season : null; all = all.filter(function (d) { return d.season === yr; });
    if (!all.length) return '<div class="dim">No deals yet.</div>';
    return all.slice().sort(function (a, b) { return b.fee - a.fee; }).slice(0, 14).map(function (d) { var inn = d.buyer === tid, o = inn ? d.seller : d.buyer; return '<div class="spread" style="flex-wrap:nowrap;padding:2px 0"><span><span class="' + (inn ? 'good">In' : 'bad">Out') + '</span> ' + H.pidLink(d.pid, d.name) + ' <span class="dim">' + (inn ? 'from ' : 'to ') + '</span>' + (o >= 0 ? H.chip(o) : '<span class="dim">free agency</span>') + '</span><b>' + (d.kind === 'loan' ? 'Loan' : d.kind === 'free' ? 'Free' : F.money(d.fee)) + '</b></div>'; }).join('');
  }

  // ---------- History ----------
  function history(args) {
    var L = F.L, tab = args[0] || 'seasons', h = '<h1>History</h1>' + H.tabs('#/history/', [['seasons', 'Champions'], ['england', 'England'], ['awards', 'Awards'], ['titles', 'Titles by club'], ['hof', 'Hall of Fame']], tab), hs = L.history.slice().reverse();
    if (tab === 'seasons') return h + H.card('', H.table(['Season', 'Champions League', 'Runner-up'].concat(ORDER.map(function (c) { return CC[c].league; })), hs.map(function (x) { return [F.seasonLabel(x.season), '🏆 ' + H.chip(x.champ, true), H.chip(x.runnerUp, true)].concat(ORDER.map(function (c) { var l = x.leagues[c]; return H.chip(l.champ, true) + ' <span class="dim">' + l.pts + ' pts</span>'; })); }), { sortable: false }), 'tight');
    if (tab === 'england') return h + H.card('', H.table(['Season', 'Premier League', 'FA Cup', 'League Cup', 'Championship', 'League One', 'League Two', 'National League'], hs.map(function (x) { var c = x.cups || {}, l = x.lower || {}, cu = function (k) { return c[k] ? H.chip(c[k].champ, true) + ' <span class="dim">beat ' + F.teamAbbr(c[k].runnerUp) + '</span>' : '-'; }; return [F.seasonLabel(x.season), H.chip(x.leagues.ENG.champ, true), cu('FA'), cu('LC')].concat([2, 3, 4, 5].map(function (k) { return l[k] != null ? H.chip(l[k], true) : '-'; })); }), { sortable: false }), 'tight');
    if (tab === 'awards') return h + (hs.length ? hs.map(function (x) {
      var a = function (k, g) { var z = x.awards[k]; return !z ? '-' : z.pid ? H.pidLink(z.pid, z.name) + ' ' + H.chip(z.tid) + (z.line ? ' <span class="dim">' + E(g ? (z.line.split(', ')[1] || '').replace(' G', ' goals') : z.line) + '</span>' : '') : H.chip(z.tid, true); };
      return H.card(F.seasonLabel(x.season), '<div class="kv"><div>Ballon d\'Or</div><div>' + a('ballon') + '</div><div>Golden Shoe</div><div>' + a('shoe') + '</div><div>Golden Boy</div><div>' + a('boy') + '</div><div>Yashin Trophy</div><div>' + a('yashin') + '</div><div>Final player of the match</div><div>' + a('fmvp') + '</div></div><div style="height:10px"></div>' + H.table(['League', 'Player of the season', 'Top scorer', 'Manager of the season'], ORDER.map(function (c) { return [CC[c].league, a(c + 'pots'), a(c + 'boot', 1), a(c + 'mgr')]; }), { sortable: false }) + (x.allLeague[0] ? '<div style="margin-top:10px"><b>Team of the season:</b> ' + x.allLeague[0].map(function (p) { return H.pidLink(p); }).join(', ') + '</div>' : '')) + '<div style="height:14px"></div>';
    }).join('') : H.card('', '<div class="empty">Awards appear after the first season.</div>'));
    if (tab === 'titles') return h + H.card('', H.table(['Club', 'League', { t: 'League titles', num: true }, { t: 'Champions Leagues', num: true }, { t: 'FA Cups', num: true }, { t: 'League Cups', num: true }], L.teams.filter(function (t) { return t.titles || t.cl || t.fa || t.lc; }).sort(function (a, b) { return b.cl * 1.5 + b.titles - a.cl * 1.5 - a.titles; }).map(function (t) { return [H.chip(t.id, true), E(t.conf), t.titles, t.cl || 0, t.fa || 0, t.lc || 0]; })), 'tight');
    var hof = F.allPlayers().filter(function (p) { return p.hof; }).sort(function (a, b) { return a.hof - b.hof; });
    return h + H.card('', H.table(['Player', 'Pos', 'Retired', 'Inducted', { t: 'Goals', num: true }, { t: 'Honors', num: true }], hof.map(function (p) { return [H.plink(p, false), p.pos, p.ret, p.hofIn ? p.hof : 'eligible ' + p.hof, F.careerTotals(p).g || 0, p.awards.length]; })), 'tight');
  }

  // ---------- Clubs ----------
  function teams(args) {
    var L = F.L, key = args[0] || homeLeague(); if (key !== 'europe' && !confOf(key)) key = 'ENG'; var c0 = key.slice(0, 3), list = key === 'europe' ? L.teams.filter(function (t) { return t.tier === 0; }) : L.teams.filter(function (t) { return t.conf === confOf(key); }), pos = {}, num = function (t) { return { t: t, num: true }; };
    if (key !== 'europe') [confOf(key)].forEach(function (lg) { tableRows(lg).forEach(function (r, i) { pos[r.tid] = i + 1; }); });
    return '<h1>Clubs</h1>' + leagueTabs('#/teams/', key === 'europe' ? key : c0, [['europe', 'Rest of Europe']]) + (key === 'europe' ? '' : seg('#/teams/', c0, lvl(key))) + H.card('', H.table(['Club', key === 'europe' ? 'Country' : num('Place'), num('OVR'), num('Squad value'), num('Wages'), num('Wage budget'), num('Transfer budget'), 'Shape', 'Manager'], list.sort(function (a, b) { return F.teamOvr(b.id) - F.teamOvr(a.id); }).map(function (t) { var v = F.sum(F.active(t.id), function (p) { return p.loan == null ? S.fee(p) : 0; }); return [H.chip(t.id, true), key === 'europe' ? t.country : pos[t.id], F.teamOvr(t.id).toFixed(1), F.money(v), F.money(F.payroll(t.id)), F.money(F.teamBudget(t.id)), F.money(t.cash), t.form, H.coachLink(F.Staff.get(t.hc))]; })), 'tight');
  }

  var rank = { cl: 4, reg: 0 };
  S.ui = {
    accent: '#3fb68b', winDrawLoss: true, homeFirst: true, confWord: 'League', confShort: 'Lg', deadlineName: 'Transfer deadline', poLabel: 'Champions League', regLabel: 'League', cupLabel: 'Domestic cups and play-offs', noDraft: true,
    simNames: { deadline: 'Sim to the winter deadline', playoffs: 'Sim to the Champions League final', champion: 'Sim to the end of the season', fa: 'Sim to the summer window' },
    teamGroup: function (t) { return t.tier === 0 ? 'Rest of Europe' : t.conf; },
    statColsBy: { o: OUT, k: GKC }, statGroup: function (p) { return isGk(p) ? 'k' : 'o'; }, statGroupNames: { o: 'Outfield', k: 'Goalkeepers' }, statCols: OUT,
    leaderLeagues: function () { return S.LEAGUES.concat(['Champions League'], F.L.pyramid ? ['Championship'].concat(S.LOWER, S.SECOND.slice(1)) : S.SECOND); },
    statLeague: function (s, season) { var L = F.L, h = L.confBy && L.confBy[season]; return h && season !== L.season ? h[s.tid] : (L.teams[s.tid] || {}).conf; },
    leaderDefault: function (s, season) { return S.LEAGUES.indexOf(S.ui.statLeague(s, season)) >= 0; }, leaderAll: 'Top five leagues', leaderMinGp: 0.55,
    leaderCats: [
      { t: 'Goals', f: function (s) { return s.g || 0; }, d: 0, total: true }, { t: 'Assists', f: function (s) { return s.a || 0; }, d: 0, total: true }, { t: 'Average rating', f: per, d: 2 },
      { t: 'Goals and assists', f: function (s) { return (s.g || 0) + (s.a || 0); }, d: 0, total: true }, { t: 'Clean sheets', f: function (s) { return s.cs || 0; }, d: 0, total: true, filter: gkF }, { t: 'Saves', f: function (s) { return s.sv || 0; }, d: 0, total: true, filter: gkF },
      { t: 'Key passes', f: function (s) { return s.kp || 0; }, d: 0, total: true }, { t: 'Tackles', f: function (s) { return s.tkl || 0; }, d: 0, total: true }, { t: 'Shots on target', f: function (s) { return s.sot || 0; }, d: 0, total: true }, { t: 'Yellow cards', f: function (s) { return s.yc || 0; }, d: 0, total: true }
    ],
    dashLeaders: [{ t: 'Goals', f: function (s) { return s.g || 0; }, d: 0, minGp: 0, filter: topF }, { t: 'Assists', f: function (s) { return s.a || 0; }, d: 0, minGp: 0, filter: topF }, { t: 'Rating', f: per, d: 2, minGp: 0.6, fmt: function (v) { return v.toFixed(2); }, filter: topF }, { t: 'Clean sheets', f: function (s) { return s.cs || 0; }, d: 0, minGp: 0, filter: function (p, s) { return isGk(p) && topS(s); } }],
    careerCols: ['g', 'a', 'gp', 'cs', 'sv'], recNames: { g: 'League goals', a: 'League assists', gp: 'League appearances', cs: 'Clean sheets', sv: 'Saves' }, scoreUnit: 'goals',
    standHead: [], standCols: function () { return []; },
    otText: function (g) { return g.so ? 'Pens' : 'AET'; },
    gameLabel: function (g) { return cardLabel(g); },
    cardLine: function (g) { return g.played && g.x && g.x.xg ? 'xG ' + n2(g.x.xg[0], 1) + ' - ' + n2(g.x.xg[1], 1) : F.lineText(g); },
    homeGames: function (gs) { var L = F.L, f = L.fav; function w(g) { return (g.home === f || g.away === f ? 1000 : 0) + (g.type === 'cl' ? 300 : g.type === 'cup' && Math.min(L.teams[g.home].tier, L.teams[g.away].tier) === 1 ? 160 : 0) + (Math.min(L.teams[g.home].tier || 9, L.teams[g.away].tier || 9) >= 2 && L.teams[g.home].tier ? -300 : 0) + L.teams[g.home].rep + L.teams[g.away].rep; } return gs.slice().sort(function (a, b) { return w(b) - w(a); }).slice(0, 10); },
    schedFilters: function () { return [['top', 'Top five leagues']].concat(ORDER.map(function (c) { return [c, CC[c].league]; }), [['cl', 'Champions League']], F.L.pyramid ? [['fa', 'FA Cup'], ['lc', 'League Cup'], ['po', 'English play-offs'], ['ENG2', 'Championship'], ['ENG3', 'League One'], ['ENG4', 'League Two'], ['ENG5', 'National League']] : [], [['second', F.L.pyramid ? 'Other second divisions' : 'Second divisions']]); },
    schedDefault: function () { return F.L.fav != null ? homeLeague() : 'top'; },
    schedMatch: function (g, k) { var t = F.L.teams[g.home].tier; if (k === 'cl') return g.type === 'cl'; if (k === 'fa' || k === 'lc') return g.type === 'cup' && g.cup === k.toUpperCase(); if (k === 'po') return g.type === 'cup' && /^PO/.test(g.cup); if (k.length > 3 && CC[k.slice(0, 3)]) return (g.type === 'reg' && g.lg === confOf(k)) || (g.type === 'cup' && (F.L.teams[g.home].tier === lvl(k) || F.L.teams[g.away].tier === lvl(k))); if (k === 'top') return g.type === 'reg' && S.LEAGUES.indexOf(g.lg) >= 0; if (k === 'second') return g.type === 'reg' && S.SECOND.indexOf(g.lg) >= (F.L.pyramid ? 1 : 0); if (k === 'ENG' && g.type === 'cup') return t === 1 || F.L.teams[g.away].tier === 1; return (g.type === 'reg' && CC[k] && g.lg === CC[k].league) || (g.type === 'cl' && (F.L.teams[g.home].country === k || F.L.teams[g.away].country === k)); },
    statusText: function () {
      var L = F.L;
      if (L.phase === 'preseason') return 'Squads are set and the fixtures are out. Press <b>Start the Season</b> to kick off.';
      if (L.phase === 'regular') return E(F.dateText(Math.min(L.day, L.lastRegDay))) + (S.windowOpen() ? '. The winter transfer window is open.' : L.ucl.round ? '. Champions League: ' + S.playoffs.names[L.ucl.round - 1].toLowerCase() + '.' : '.');
      if (L.phase === 'playoffs') { var f = L.ucl.series[L.ucl.series.length - 1]; return 'The league season is over. One match left: ' + H.chip(f.hi, true) + ' against ' + H.chip(f.lo, true) + ' in the Champions League final.'; }
      if (L.phase === 'awards') return '🏆 ' + H.chip(L.playoffs.champion, true) + ' are European champions. <a href="#/history/awards">Awards</a> and <a href="#/standings">final tables</a> are in.';
      if (L.phase === 'resign') return 'Clubs settle contracts, loans end and academies graduate. Next: the transfer window.';
      if (L.phase === 'fa') return 'Transfer window: ' + E(S.faDays[L.faDay]) + '. <a href="#/trades">Biggest deals so far</a>.';
      return '';
    },
    homeExtra: function () { var k = homeLeague(); return H.card(CC[k.slice(0, 3)] ? E(confOf(k)) : '', leagueTable(k, 8) + '<div class="card-more"><a href="#/standings/' + k + '">Full table</a></div>', 'tight') + '<div style="height:16px"></div>' + H.card('Top of the other leagues', H.table(['League', 'Leader', { t: 'Pts', num: true }], ORDER.filter(function (c) { return c !== k; }).map(function (c) { var r = tableRows(CC[c].league)[0]; return [CC[c].league, H.chip(r.tid, true), pts(r)]; }), { sortable: false }), 'tight'); },
    myExtra: function (tid) {
      var out = F.L.teams[tid].country === 'ENG' ? S.CUPS.concat(['PO' + F.L.teams[tid].tier]).map(function (id) { var r = S.cupRun(id, tid); if (!r) return ''; return '<div class="mt-row"><span class="dim">' + ({ FA: 'FA Cup', LC: 'Lg Cup' }[id] || 'Play-off') + '</span><span' + (r.out ? ' class="muted"' : '') + '>' + (r.won ? '🏆 ' : '') + E(r.text) + '</span></div>'; }).join('') : '';
      return out + S.ui.myUcl(tid);
    },
    myUcl: function (tid) { var U = F.L.ucl; if (!U || U.teams.indexOf(tid) < 0) return ''; var tb = S.uclTable(), i = tb.findIndex(function (r) { return r.tid === tid; }); if (!tb[0].gp) return '<div class="mt-row"><span class="dim">UCL</span><span>In the league phase draw</span></div>'; var alive = U.round ? S.uclRun(tid).replace('Champions League ', '') : F.ordinal(i + 1) + ' in the league phase'; return '<div class="mt-row"><span class="dim">UCL</span><span>' + E(alive.charAt(0).toUpperCase() + alive.slice(1)) + '</span></div>'; },
    playerTile: function (p) { return p.tid >= 0 ? '<div class="tile"><div class="v">' + F.money(S.fee(p)) + '</div><div class="k">Value</div></div>' : ''; },
    statusExtra: function (p) { return (p.loan != null ? ' <span class="badge blue">On loan from ' + F.teamAbbr(p.loan) + '</span>' : '') + (p.sus > 0 ? ' <span class="badge warn">Suspended ' + p.sus + '</span>' : ''); },
    resLabel: 'Academy',
    finRows: function (tid) { return [['Transfer budget', F.money(F.L.teams[tid].cash)], ['Squad value', F.money(F.sum(F.active(tid), function (p) { return p.loan == null ? S.fee(p) : 0; }))]]; },
    teamDeals: teamDeals, dealsTitle: 'Transfers this season',
    titleTiles: function (t) { return '<div class="tile"><div class="v">' + (t.titles || 0) + '</div><div class="k">League titles</div></div><div class="tile"><div class="v">' + (t.cl || 0) + '</div><div class="k">European Cups</div></div>' + (t.country === 'ENG' ? '<div class="tile"><div class="v">' + (t.fa || 0) + ' / ' + (t.lc || 0) + '</div><div class="k">FA / League Cups</div></div>' : ''); },
    nav: function (nav) { var nm = { playoffs: 'Champions League', teams: 'Clubs', trades: 'Transfers', coaches: 'Managers', standings: 'League Tables', schedule: 'Fixtures & Results', freeagents: 'Free Agents', news: 'News' }; nav = nav.slice(); nav.splice(nav.findIndex(function (x) { return x[0] === 'playoffs'; }) + 1, 0, ['cups', 'English Cups']); return nav.filter(function (x) { return x[0] !== 'draft'; }).map(function (x) { return [x[0], nm[x[0]] || x[1]]; }); },
    views: function (h) {
      H = h;
      return {
        standings: function (args) {
          var key = args[0] || homeLeague(); if (!confOf(key)) key = 'ENG'; var L = F.L, old = L.finalTables && L.phase !== 'awards', c = key.slice(0, 3);
          return '<h1>' + E(confOf(key)) + ' <span class="muted" style="font-weight:400">' + F.seasonLabel(old ? L.season - 1 : L.season) + (old || L.phase === 'awards' ? ' final table' : '') + '</span></h1>' + leagueTabs('#/standings/', c) + seg('#/standings/', c, lvl(key)) + H.card('', leagueTable(key), 'tight') +
            '<p class="legend">' + (key.length > 3 && c === 'ENG' && L.pyramid ? '<span class="zone ucl"></span> Promoted <span class="zone po"></span> Play-offs for one more place (<a href="#/cups/PO">bracket</a>, May) <span class="zone rel"></span> Relegated' + (lvl(key) === 5 ? ' to the regional leagues, which send four clubs back up' : '') + '.' : key.length > 3 ? '<span class="zone ucl"></span> Promoted <span class="zone po"></span> ' + (CC[c].playoff ? 'Play-off against the ' + CC[c].league : 'Promotion play-offs') + '. The second tier is condensed to ten clubs.' : '<span class="zone ucl"></span> Champions League ' + (CC[c].playoff ? '<span class="zone po"></span> Relegation play-off ' : '') + '<span class="zone rel"></span> Relegated. The two best countries in Europe earn one extra Champions League place.') + '</p>';
        },
        playoffs: function () { var U = F.L.ucl; if (!U) return H.card('', 'The Champions League draw comes with the new season.'); return '<h1>Champions League <span class="muted" style="font-weight:400">' + F.seasonLabel(U.season) + '</span></h1>' + (U.champion != null ? '<div class="card bk-champ" style="margin-bottom:16px">🏆 ' + H.chip(U.champion, true) + '</div>' : '') + (U.round ? bracket() + '<div style="height:18px"></div>' : '') + H.card('League phase', uclTable(), 'tight') + '<p class="legend"><span class="zone ucl"></span> Straight to the round of 16 <span class="zone po"></span> Knockout play-offs <span class="zone rel"></span> Eliminated</p>'; },
        cups: cups, game: game, trades: transfers, history: history, teams: teams
      };
    }
  };
})(this.FO = this.FO || {});

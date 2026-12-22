// Shared user-experience layer for every league page (NFL and the multi-sport engine):
// follow a team, quick search, sim recaps, a stop button, keyboard shortcuts, wide-table helpers and small charts.
// Each app calls UX.init with an adapter, then UX.afterRender() whenever it draws a page.
(function (X) {
  'use strict';
  var A = null, before = null, last = null;
  var $ = function (s) { return document.querySelector(s); };
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fold(s) { s = String(s || ''); return (s.normalize ? s.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : s).toLowerCase(); }
  X.esc = E;

  // ---------- Following a team ----------
  X.fav = function () { var L = A && A.L(); return L && L.fav != null && L.teams[L.fav] ? L.fav : null; };
  X.follow = function (tid) {
    var L = A.L(); if (!L) return;
    if (tid == null || L.fav === tid) { delete L.fav; A.toast('No longer following a team.'); }
    else { L.fav = tid; delete L.favSkip; A.toast('Following <b>' + E(A.teamName(tid)) + '</b>. Their games, news and players are highlighted.'); }
    if (A.changed) A.changed();
    A.route();
  };
  X.star = function (tid) {
    var on = X.fav() === tid;
    return '<button class="star' + (on ? ' on' : '') + '" data-ux="follow" data-tid="' + tid + '" aria-pressed="' + on + '">' + (on ? '★ Following' : '☆ Follow') + '</button>';
  };
  function teamOptions(sel) {
    var groups = {}, order = [];
    A.teams().forEach(function (t) { var g = t.group || ''; if (!groups[g]) { groups[g] = []; order.push(g); } groups[g].push(t); });
    return order.map(function (g) {
      var o = groups[g].slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (t) { return '<option value="' + t.id + '"' + (t.id === sel ? ' selected' : '') + '>' + E(t.name) + '</option>'; }).join('');
      return g ? '<optgroup label="' + E(g) + '">' + o + '</optgroup>' : o;
    }).join('');
  }
  X.teamOptions = teamOptions;
  // Dashboard prompt, shown until a team is picked or the prompt is dismissed.
  X.followPrompt = function () {
    var L = A.L(); if (!L || X.fav() != null || L.favSkip) return '';
    return '<div class="card follow-card"><div><b>Follow a team</b><div class="muted">Pins their results, form and news to your dashboard and highlights them everywhere.</div></div>' +
      '<div class="row"><select id="uxFollow" aria-label="Team to follow"><option value="">Choose a team…</option>' + teamOptions(null) + '</select><button data-ux="skip-follow">Not now</button></div></div>';
  };
  // Jump between teams without going back to the list.
  X.teamSwitch = function (tid) { return '<select class="team-switch" id="uxTeam" aria-label="Go to another team">' + teamOptions(tid) + '</select>'; };

  // ---------- Recap: what happened while the calendar moved ----------
  var W = { champ: 100, promo: 78, cup: 46, record: 62, trade: 34, transfer: 34, award: 40, coach: 30, front: 20, sign: 26, resign: 20, extend: 22, tag: 18, option: 6, release: 12, injury: 20, perf: 26, retire: 16, draft: 18, game: 8, player: 8, league: 5, tx: 3 };
  X.beforeSim = function () {
    var L = A.L(); X.stopped = false;
    before = { L: L, newsId: L.newsId, label: A.phaseText(), fav: X.fav(), played: {} };
    if (before.fav != null) A.games(before.fav).forEach(function (g) { before.played[g.id] = 1; });
  };
  X.afterSim = function () {
    var L = A.L(), b = before; before = null;
    if (!b || b.L !== L) return;
    var fav = X.fav(), items = [], favItems = [];
    for (var i = L.news.length - 1; i >= 0 && L.news[i].id > b.newsId; i--) {
      var n = L.news[i], p = n.pid && L.players[n.pid], s = W[n.type] != null ? W[n.type] : 6;
      if (/^BLOCKBUSTER|^CUP SHOCK|^HALL OF FAME|PERFECT GAME|no-hitter/.test(n.text)) s += 32;
      if (p) s += Math.max(-10, (p.ovr - 80) * 1.6);
      var mine = fav != null && (n.tid === fav || n.text.indexOf(A.teamName(fav)) >= 0);
      if (mine) { favItems.push({ n: n, s: s }); s += 14; }
      items.push({ n: n, s: s });
    }
    items.sort(function (x, y) { return y.s - x.s; });
    var top = items.slice(0, 6);
    favItems.sort(function (x, y) { return y.s - x.s; }).slice(0, 2).forEach(function (f) { if (!top.some(function (t) { return t.n === f.n; })) top.push(f); });
    top.sort(function (x, y) { return y.n.id - x.n.id; });
    var res = fav != null ? A.games(fav).filter(function (g) { return !b.played[g.id]; }) : [];
    last = { L: L, from: b.label, to: A.phaseText(), news: top.map(function (t) { return t.n; }), total: items.length, res: res, fav: fav };
    if (!/^#?\/?$/.test(location.hash) && (top.length || res.length)) A.toast((X.stopped ? 'Stopped. ' : '') + (res.length ? E(resultText(res, fav)) + '. ' : '') + '<a href="#/">See what happened</a>');
    else if (X.stopped) A.toast('Stopped at ' + E(A.phaseText()) + '.');
  };
  function outcome(g, tid) { var my = g.home === tid ? g.hs : g.as, th = g.home === tid ? g.as : g.hs; return my > th ? 'W' : my < th ? 'L' : (g.so && g.sw != null ? (g.sw === tid ? 'W' : 'L') : 'D'); }
  X.outcome = outcome;
  function resultText(res, tid) {
    var w = 0, l = 0, d = 0; res.forEach(function (g) { var o = outcome(g, tid); if (o === 'W') w++; else if (o === 'L') l++; else d++; });
    if (res.length === 1) { var g0 = res[0], my = g0.home === tid ? g0.hs : g0.as, th = g0.home === tid ? g0.as : g0.hs; return A.teamName(tid) + ' ' + (w ? 'won ' : l ? 'lost ' : 'drew ') + Math.max(my, th) + '-' + Math.min(my, th) + ' against ' + A.teamAbbr(g0.home === tid ? g0.away : g0.home); }
    return A.teamName(tid) + ' went ' + w + '-' + (A.winDrawLoss ? d + '-' + l : l + (d ? '-' + d : ''));
  }
  // Row of W/L/D pills linking to each game.
  X.formStrip = function (games, tid) {
    return '<span class="form">' + games.map(function (g) {
      var o = outcome(g, tid), opp = g.home === tid ? g.away : g.home, my = g.home === tid ? g.hs : g.as, th = g.home === tid ? g.as : g.hs;
      return '<a class="pill ' + o + '" href="#/game/' + g.id + '" title="' + E((g.home === tid ? 'vs ' : '@ ') + A.teamName(opp)) + '">' + o + ' ' + my + '-' + th + ' <span>' + (g.home === tid ? 'v ' : '@') + E(A.teamAbbr(opp)) + '</span></a>';
    }).join('') + '</span>';
  };
  X.recapCard = function () {
    var r = last; if (!r || r.L !== A.L() || (!r.news.length && !r.res.length)) return '';
    var h = '<div class="card recap"><div class="spread"><h3>What just happened</h3><button class="ghost small" data-ux="close-recap" aria-label="Close recap">✕</button></div>';
    if (r.from !== r.to) h += '<div class="dim recap-span">' + E(r.from) + ' → ' + E(r.to) + '</div>';
    if (r.res.length && r.fav === X.fav()) h += '<div class="recap-team"><b>' + E(resultText(r.res, r.fav)) + '</b>' + X.formStrip(r.res.slice(-7), r.fav) + '</div>';
    h += r.news.length ? A.newsList(r.news) : '';
    if (r.total > r.news.length) h += '<div class="recap-more"><a href="#/news">All ' + r.total + ' items</a></div>';
    return h + '</div>';
  };

  // ---------- Quick search ----------
  var palIdx = 0;
  function openPalette() {
    if (!A.L()) return;
    document.body.classList.remove('nav-open');
    var p = $('#palette');
    if (!p) {
      p = document.createElement('div'); p.id = 'palette'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Search');
      p.innerHTML = '<div class="pal-box"><div class="pal-top"><input type="search" id="palQ" placeholder="Search players, teams and pages" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Search"><button class="ghost" data-ux="close-search">Done</button></div><div id="palList"></div></div>';
      document.body.appendChild(p);
      $('#palQ').addEventListener('input', function () { palIdx = 0; drawPalette(); });
      p.addEventListener('mousedown', function (e) { if (e.target === p) closePalette(); });
    }
    p.classList.remove('hidden'); $('#palQ').value = ''; palIdx = 0; drawPalette(); $('#palQ').focus();
  }
  function closePalette() { var p = $('#palette'); if (p) { p.classList.add('hidden'); $('#palQ').blur(); } }
  X.openSearch = openPalette;
  function drawPalette() {
    var q = fold($('#palQ').value.trim()), out = [];
    function rank(name) { var n = fold(name); if (!q) return 0; if (n === q) return 100; if (n.indexOf(q) === 0) return 80; if (n.indexOf(' ' + q) >= 0) return 70; return n.indexOf(q) >= 0 ? 40 : -1; }
    A.pages().forEach(function (pg) { var r = rank(pg[1]); if (q ? r > 0 : true) out.push({ s: (q ? r : 10) - 6, href: '#/' + (pg[0] === 'home' ? '' : pg[0]), t: E(pg[1]), m: 'Page' }); });
    if (q) {
      A.teams().forEach(function (t) { var r = Math.max(rank(t.name), fold(t.abbr) === q ? 95 : -1); if (r > 0) out.push({ s: r + 12, href: '#/team/' + t.id, t: '<span class="sw" style="background:' + t.colors[0] + '"></span>' + E(t.name), m: t.group || 'Team' }); });
      if (q.length > 1) A.players().forEach(function (p) { var r = rank(p.name); if (r > 0) out.push({ s: r + (p.tid >= 0 ? 4 : p.tid === -1 ? 0 : -14) + p.ovr / 12, href: '#/player/' + p.id, t: E(p.name) + ' <span class="prate ' + (p.ovr >= 90 ? 'o90' : p.ovr >= 80 ? 'o80' : p.ovr >= 70 ? 'o70' : p.ovr >= 60 ? 'o60' : 'o0') + '">' + p.ovr + '</span>', m: p.pos + ' · ' + (p.tid >= 0 ? A.teamAbbr(p.tid) : p.tid === -1 ? 'Free agent' : p.tid === -2 ? 'Prospect' : 'Retired') }); });
      out.sort(function (a, b) { return b.s - a.s; });
    }
    out = out.slice(0, 24); if (palIdx >= out.length) palIdx = Math.max(0, out.length - 1);
    $('#palList').innerHTML = out.length ? out.map(function (o, i) { return '<a class="pal-item' + (i === palIdx ? ' sel' : '') + '" href="' + o.href + '"><span>' + o.t + '</span><span class="dim">' + E(o.m) + '</span></a>'; }).join('') : '<div class="empty">No matches for "' + E($('#palQ').value) + '".</div>';
  }

  // ---------- After every page draw: highlight the followed team and make wide tables readable ----------
  X.afterRender = function () {
    var v = $('#view'); if (!v || !A) return;
    var fav = X.fav();
    if (fav != null && !new RegExp('^#/(player/|team/' + fav + '(/|$))').test(location.hash)) {
      v.querySelectorAll('a.chip[href="#/team/' + fav + '"]').forEach(function (a) {
        var c = a.closest('.game-card,.bk-row,tr'); if (c && !c.closest('.no-fav')) c.classList.add('fav');
      });
    }
    v.querySelectorAll('.scroll').forEach(function (el) {
      var t = el.querySelector('table'); if (!t || !t.tHead || t.scrollWidth <= el.clientWidth + 4) return;
      el.classList.add('wide');
      var th = t.tHead.rows[0].cells, first = th[0] ? th[0].textContent.trim() : '';
      if (/^(#|pick|seed|rd|)$/i.test(first) && th.length > 2) { el.classList.add('stick2'); el.style.setProperty('--c1', th[0].offsetWidth + 'px'); }
      else el.classList.add('stick1');
      var edge = function () { el.classList.toggle('more', el.scrollLeft + el.clientWidth < t.scrollWidth - 6); };
      el.addEventListener('scroll', edge, { passive: true }); edge();
    });
  };

  // ---------- Rating by season: one series, first and last points labelled, tap or hover for any season ----------
  X.ratingChart = function (hist) {
    var ys = Object.keys(hist || {}).map(Number).sort(function (a, b) { return a - b; });
    if (ys.length < 2) return '';
    var W0 = 460, H = 120, pl = 8, pr = 8, pt = 22, pb = 22, vals = ys.map(function (y) { return hist[y]; });
    var lo = Math.min.apply(null, vals) - 2, hi = Math.max.apply(null, vals) + 2, n = ys.length;
    var x = function (i) { return pl + 14 + (W0 - pl - pr - 28) * (n === 1 ? 0.5 : i / (n - 1)); }, y = function (v) { return pt + (H - pt - pb) * (1 - (v - lo) / Math.max(1, hi - lo)); };
    var pts = vals.map(function (v, i) { return x(i).toFixed(1) + ',' + y(v).toFixed(1); });
    var peak = vals.indexOf(Math.max.apply(null, vals)), lab = {}; lab[0] = 1; lab[n - 1] = 1; if (peak > 0 && peak < n - 1 && n > 4) lab[peak] = 1;
    var every = Math.max(1, Math.ceil(n / 8)), name = A.seasonLabel || String;
    var h = '<svg class="rchart" viewBox="0 0 ' + W0 + ' ' + H + '" role="img" aria-label="Overall rating by season, from ' + vals[0] + ' to ' + vals[n - 1] + '"><line x1="' + pl + '" x2="' + (W0 - pr) + '" y1="' + (H - pb) + '" y2="' + (H - pb) + '" class="ax"/>' +
      '<polyline points="' + pts.join(' ') + '" class="ln"/>';
    vals.forEach(function (v, i) {
      var w = (W0 - pl - pr) / n, end = i === n - 1;
      h += '<g class="pt' + (lab[i] ? ' on' : '') + '"><rect x="' + (x(i) - w / 2).toFixed(1) + '" y="0" width="' + w.toFixed(1) + '" height="' + H + '" class="hit"/><circle cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="' + (end ? 4.5 : 3.5) + '"/><text x="' + x(i).toFixed(1) + '" y="' + (y(v) - 9).toFixed(1) + '" class="v">' + v + '</text>' +
        (i % every === 0 || end ? '<text x="' + x(i).toFixed(1) + '" y="' + (H - 6) + '" class="t">' + E(name(ys[i])) + '</text>' : '') + '<title>' + E(name(ys[i])) + ': ' + v + '</title></g>';
    });
    return h + '</svg>';
  };

  // ---------- Events ----------
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ux]');
    if (b) {
      var a = b.getAttribute('data-ux');
      if (a === 'follow') X.follow(+b.getAttribute('data-tid'));
      else if (a === 'skip-follow') { A.L().favSkip = true; A.route(); }
      else if (a === 'close-recap') { last = null; var c = b.closest('.recap'); if (c) c.remove(); }
      else if (a === 'search') openPalette();
      else if (a === 'close-search') closePalette();
      else if (a === 'stop') { X.stopped = true; b.disabled = true; b.textContent = 'Stopping…'; }
      return;
    }
    if (e.target.closest('.pal-item')) closePalette();
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'uxFollow' && e.target.value !== '') X.follow(+e.target.value);
    if (e.target.id === 'uxTeam') { var parts = location.hash.split('/'); location.hash = '#/team/' + e.target.value + (parts[3] ? '/' + parts[3] : ''); }
  });
  document.addEventListener('keydown', function (e) {
    var open = $('#palette') && !$('#palette').classList.contains('hidden');
    if (open) {
      var items = document.querySelectorAll('#palList .pal-item');
      if (e.key === 'Escape') { closePalette(); e.preventDefault(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { palIdx = Math.max(0, Math.min(items.length - 1, palIdx + (e.key === 'ArrowDown' ? 1 : -1))); items.forEach(function (x, i) { x.classList.toggle('sel', i === palIdx); }); if (items[palIdx]) items[palIdx].scrollIntoView({ block: 'nearest' }); e.preventDefault(); }
      else if (e.key === 'Enter' && items[palIdx]) { location.hash = items[palIdx].getAttribute('href'); closePalette(); e.preventDefault(); }
      return;
    }
    if (!$('#overlay').classList.contains('hidden')) { if (e.key === 'Escape') { var s = $('#stopBtn'); if (s && !s.disabled && s.style.display !== 'none') s.click(); } return; }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { openPalette(); e.preventDefault(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    if (e.key === '/') { openPalette(); e.preventDefault(); }
    else if (e.key.toLowerCase() === 'n' && A.L()) { A.advance(); e.preventDefault(); }
  });
  // Show the stop button only for sims that run more than one step.
  X.overlayStop = function (show) { var s = $('#stopBtn'); if (!s) return; s.style.display = show ? '' : 'none'; if (show && !X.stopped) { s.disabled = false; s.textContent = 'Stop here'; } };
  X.init = function (adapter) {
    A = adapter;
    var box = $('#overlayBox');
    if (box && !$('#stopBtn')) { var s = document.createElement('button'); s.id = 'stopBtn'; s.setAttribute('data-ux', 'stop'); s.textContent = 'Stop here'; s.style.display = 'none'; box.appendChild(s); }
    var top = $('#topbar');
    if (top && !$('#searchBtn')) { var b = document.createElement('button'); b.id = 'searchBtn'; b.setAttribute('data-ux', 'search'); b.setAttribute('aria-label', 'Search players, teams and pages'); b.title = 'Search ( / )'; b.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>'; top.insertBefore(b, $('#phaseInfo')); }
  };
})(this.UX = this.UX || {});

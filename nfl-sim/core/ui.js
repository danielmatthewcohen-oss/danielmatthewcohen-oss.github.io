// A page saved before ux.js or story.js existed may still load this file: fetch the missing module before anything runs.
if (typeof UX === 'undefined' && typeof document !== 'undefined') document.write('<script src="../core/ux.js"><\/script>');
if (!FO.Story && typeof document !== 'undefined') document.write('<script src="../core/story.js"><\/script>');
// Shared interface for the NBA, NHL, MLB and soccer simulators. Hash-routed pages built from the sport definition.
(function (F) {
  'use strict';
  var U = F.UI = {}, V = {};
  var $ = function (s) { return document.querySelector(s); };
  var E = F.esc, busy = false;
  var S = function () { return F.S; };
  U.settings = { autosave: true };
  try { Object.assign(U.settings, JSON.parse(localStorage.getItem('fo:ui') || '{}')); } catch (e) { /* ignore */ }
  function saveUI() { try { localStorage.setItem('fo:ui', JSON.stringify(U.settings)); } catch (e) { /* ignore */ } }
  U.SPORTS = [{ id: 'nfl', name: 'NFL', href: '../' }, { id: 'nba', name: 'NBA', href: '../nba/' }, { id: 'nhl', name: 'NHL', href: '../nhl/' }, { id: 'mlb', name: 'MLB', href: '../mlb/' }, { id: 'soccer', name: 'European soccer', href: '../soccer/' }];
  U.available = ['nfl', 'nba', 'nhl', 'mlb', 'soccer'];

  // ---------- Render helpers ----------
  function team(tid) { return F.L.teams[tid]; }
  function chip(tid, full) {
    var t = team(tid);
    if (!t) return '<span class="dim">' + (tid === -1 ? 'FA' : '-') + '</span>';
    return '<a class="chip" href="#/team/' + tid + '"><span class="sw" style="background:' + t.colors[0] + ';box-shadow:inset -4px 0 0 ' + t.colors[1] + '"></span>' + E(full ? F.teamName(tid) : t.abbr) + '</a>';
  }
  function ovrCls(v) { return v >= 90 ? 'o90' : v >= 80 ? 'o80' : v >= 70 ? 'o70' : v >= 60 ? 'o60' : 'o0'; }
  function ovr(v) { return '<span class="ovr ' + ovrCls(v) + '">' + v + '</span>'; }
  function plink(p, showOvr) {
    if (!p) return '-';
    return '<a href="#/player/' + p.id + '">' + E(p.name) + '</a>' + (showOvr === false || p.tid === -3 ? '' : ' <span class="prate ' + ovrCls(p.ovr) + '">' + p.ovr + '</span>');
  }
  function pidLink(pid, name) { var p = F.L.players[pid]; return p ? plink(p) : E(name || '?'); }
  function card(title, body, cls) { return '<div class="card ' + (cls || '') + '">' + (title ? '<h3>' + title + '</h3>' : '') + body + '</div>'; }
  function table(headers, rows, opts) {
    opts = opts || {};
    var h = '<div class="scroll' + (opts.tall ? ' tall' : '') + '"><table class="' + (opts.sortable === false ? '' : 'sortable') + '"><thead><tr>' +
      headers.map(function (x) { var n = typeof x === 'string' ? { t: x } : x; return '<th class="' + (n.num ? 'num' : '') + '">' + n.t + '</th>'; }).join('') + '</tr></thead><tbody>';
    h += rows.length ? rows.map(function (r) { return '<tr>' + r.map(function (c, i) { var hh = headers[i]; return '<td class="' + (hh && hh.num ? 'num' : '') + '">' + (c == null ? '' : c) + '</td>'; }).join('') + '</tr>'; }).join('') : '<tr><td colspan="' + headers.length + '" class="empty">Nothing here yet.</td></tr>';
    return h + '</tbody></table></div>';
  }
  function tabs(base, list, cur) { return '<div class="tabs">' + list.map(function (x) { return '<a href="' + base + x[0] + '" class="' + (cur === x[0] ? 'active' : '') + '">' + x[1] + '</a>'; }).join('') + '</div>'; }
  function toast(msg) { var t = $('#toast'); t.innerHTML = msg; t.classList.remove('hidden'); clearTimeout(U._tt); U._tt = setTimeout(function () { t.classList.add('hidden'); }, 3500); }
  U.toast = toast;
  var NEWS_T = { sign: 'Signing', resign: 'Re-sign', extend: 'Extension', trade: 'Trade', release: 'Release', injury: 'Injury', award: 'Award', champ: 'Champion', record: 'Record', coach: 'Coaching', front: 'Front office', draft: 'Draft', game: 'Game', perf: 'Big game', retire: 'Retired', league: 'League', player: 'Camp', news: 'News', transfer: 'Transfer', promo: 'Promotion', cup: 'Cup' };
  function newsList(items) {
    if (!items.length) return '<div class="empty">No news yet.</div>';
    return items.map(function (n) {
      var txt = E(n.text);
      if (n.gid) txt = '<a href="#/game/' + n.gid + '">' + txt + '</a>';
      else if (n.pid && F.L.players[n.pid]) txt = '<a href="#/player/' + n.pid + '" style="color:inherit">' + txt + '</a>';
      return '<div class="news-item"><div class="news-when">' + (n.season === F.L.season ? '' : E(F.seasonLabel(n.season)) + ' · ') + E(n.when) + '</div><div class="news-type t-' + n.type + '">' + (NEWS_T[n.type] || n.type) + '</div><div>' + txt + '</div></div>';
    }).join('');
  }
  function contractText(p) { if (!p.contract) return '<span class="dim">-</span>'; return F.money(p.contract.amt) + ' <span class="dim">thru ' + F.seasonLabel(p.contract.exp) + '</span>'; }
  function seasonStats(p, season, po) { return p.stats[po ? season + 'p' : String(season)]; }
  function colsFor(p) { var U = S().ui; return U.statColsBy && p ? U.statColsBy[U.statGroup(p)] : U.statCols; }
  function statCells(s, p) { return colsFor(p).map(function (c) { return s ? (c.f ? c.f(s) : (s[c.k] || 0)) : ''; }); }
  function statHead(p) { return colsFor(p).map(function (c) { return { t: c.t, num: true }; }); }

  // ---------- Top bar ----------
  function phaseText() {
    var L = F.L, p = F.PHASES[L.phase];
    if (L.phase === 'regular') p += ' · ' + (L.day > L.lastRegDay ? 'Complete' : F.dateText(L.day)) + ' · Week ' + L.week + (L.day <= S().deadlineDay ? ' · ' + (S().ui.deadlineName || 'Trade deadline') + ' ' + F.dateText(S().deadlineDay, null, true) : '');
    if (L.phase === 'playoffs') p += ' · ' + F.roundName(L.playoffs.round);
    if (L.phase === 'fa') p += ' · ' + S().faDays[L.faDay];
    if (L.phase === 'draft' && L.draft) p += ' · Pick ' + Math.min(L.draft.idx + 1, L.draft.picks.length) + ' of ' + L.draft.picks.length;
    return p;
  }
  var SIMS = {
    deadline: { label: 'Sim to trade deadline', until: function (L) { return L.phase === 'regular' && L.day > S().deadlineDay; }, show: function (L) { return L.phase === 'preseason' || (L.phase === 'regular' && L.day <= S().deadlineDay); } },
    playoffs: { label: 'Sim to playoffs', until: function (L) { return L.phase === 'playoffs'; }, show: function (L) { return L.phase === 'preseason' || L.phase === 'regular'; } },
    champion: { label: 'Sim through the finals', until: function (L) { return L.phase === 'awards'; }, show: function (L) { return L.phase === 'preseason' || L.phase === 'regular' || L.phase === 'playoffs'; } },
    draft: { label: 'Sim to the draft', until: function (L) { return L.phase === 'draft'; }, show: function (L) { return !S().draft.none && L.phase === 'awards'; } },
    fa: { label: 'Sim to free agency', until: function (L) { return L.phase === 'fa'; }, show: function (L) { return ['awards', 'draft', 'resign'].indexOf(L.phase) >= 0; } },
    season: { label: 'Sim to next season', until: function (L, s0) { return L.phase === 'preseason' && L.season > s0 || (L.phase === 'preseason' && s0 === L.season && L._from !== 'preseason'); }, show: function (L) { return L.phase !== 'preseason'; } }
  };
  function renderTop() {
    var L = F.L;
    if (!L) { $('#phaseInfo').innerHTML = '<div class="season">No league loaded</div>'; $('#controls').innerHTML = ''; return; }
    $('#phaseInfo').innerHTML = '<div class="season">' + E(F.seasonLabel(L.season)) + ' Season <span class="muted" style="font-weight:400;font-size:13px">· ' + E(L.name) + '</span></div><div class="phase">' + phaseText() + '</div>';
    var h = '';
    if (L.phase === 'draft' && !L.draft.done) h += '<button data-act="draft-pick">Next Pick</button><button class="primary" data-act="advance">Next Round</button><button data-act="draft-all">Finish Draft</button>';
    else h += '<button class="primary" data-act="advance">' + E(F.advanceLabel()) + '</button>';
    if (L.phase === 'regular') h += '<button data-act="day">Sim Day</button>';
    h += '<select id="simTo"><option value="">Sim ahead…</option>';
    Object.keys(SIMS).forEach(function (k) { if (SIMS[k].show(L)) h += '<option value="' + k + '">' + ((S().ui.simNames || {})[k] || SIMS[k].label) + '</option>'; });
    h += '<option value="y3">Sim 3 seasons</option><option value="y10">Sim 10 seasons</option></select><button data-act="quicksave">Save</button>';
    $('#controls').innerHTML = h;
    storyBadge();
    renderFoot();
  }
  function renderFoot() { var L = F.L; if (L) $('#sideFoot').innerHTML = (L.slotId ? 'Slot: ' + E(L.name) : 'Unsaved league') + '<br>' + (U.settings.autosave ? 'Autosave on' : 'Autosave off'); }
  function overlay(on, text, frac) {
    var o = $('#overlay');
    if (on) { o.classList.remove('hidden'); $('#overlayText').textContent = text || 'Simulating…'; $('#overlayBar').style.width = Math.round((frac || 0) * 100) + '%'; } else o.classList.add('hidden');
  }
  function frame() { return new Promise(function (r) { setTimeout(r, 0); }); }
  U.run = async function (until, est, mode) {
    if (busy || !F.L) return;
    busy = true;
    var L0 = F.L, s0 = L0.season, steps = 0, ok = true, before = F.Story.snapshot();
    F.L._from = F.L.phase;
    UX.beforeSim();
    try {
      do {
        overlay(true, 'Simulating: ' + F.seasonLabel(F.L.season) + ' ' + phaseText(), est ? Math.min(1, steps / est) : 0);
        UX.overlayStop(!!until && steps > 0);
        await frame();
        if (UX.stopped) break;
        F.advance(mode);
        steps++;
        if (steps > 3000) break;
      } while (until && !until(F.L, s0));
    } catch (e) { ok = false; console.error(e); toast('<span class="bad">Simulation error:</span> ' + E(e.message)); }
    if (ok && steps === 1 && !until && F.L === L0) F.Story.afterStep(before, mode);
    overlay(false); busy = false;
    UX.afterSim();
    renderTop(); route(true);
    autosave();
  };
  // Save after the page has redrawn, so results show immediately. Rapid sims share one save.
  function autosave() {
    if (!U.settings.autosave || !F.L || !F.L.slotId) return;
    clearTimeout(U._as);
    U._as = setTimeout(function () { if (busy) return autosave(); quickSave(true); }, 350);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden && U._as && !busy) { clearTimeout(U._as); U._as = null; if (U.settings.autosave && F.L && F.L.slotId) quickSave(true); } });
  // A story finished writing: keep it.
  U.storySaved = autosave;
  async function quickSave(silent) {
    var L = F.L; if (!L) return;
    var id = L.slotId || F.Save.newId();
    U._as = null;
    try { await F.Save.write(id, L.name); if (!silent) toast('Saved to "' + E(L.name) + '"'); } catch (e) { toast('<span class="bad">Save failed:</span> ' + E(e.message)); }
    renderFoot();
  }

  // ---------- Routing with back trail ----------
  var trail = [], cur = null, scrollMem = {};
  function route(keep) {
    var hash = location.hash || '#/', parts = hash.replace(/^#\/?/, '').split('/'), page = parts[0] || 'home', args = parts.slice(1);
    if (!keep && cur && cur !== hash) {
      if (trail.length && trail[trail.length - 1] === hash) trail.pop(); else trail.push(cur);
      if (trail.length > 40) trail.shift();
      scrollMem[cur] = $('#view').scrollTop;
    }
    cur = hash;
    document.querySelectorAll('#nav a').forEach(function (a) { a.classList.toggle('active', a.getAttribute('data-nav') === page); });
    document.body.classList.remove('nav-open');
    var html;
    if (!F.L && page !== 'saves') html = V.welcome();
    else if (V[page]) { try { html = V[page](args); } catch (e) { console.error(e); html = card('Error', '<pre>' + E(e.stack || e.message) + '</pre>'); } }
    else html = card('', 'Page not found.');
    $('#view').innerHTML = html;
    $('#view').scrollTop = keep ? $('#view').scrollTop : (scrollMem[hash] || 0);
    var b = $('#backBtn');
    if (trail.length) { b.style.display = ''; b.innerHTML = '‹<span class="back-label"> Back</span>'; } else b.style.display = 'none';
    if (V['after_' + page]) V['after_' + page](args);
    UX.afterRender();
  }
  U.route = route;
  U.back = function () { if (trail.length) { var h = trail.pop(); trail.push(h); history.back(); } };

  // ---------- Welcome & saves ----------
  V.welcome = function () {
    return '<div class="welcome"><div class="card"><h1>' + E(S().name) + '</h1><p class="muted">' + E(S().startNote) + '</p><p class="muted">AI front offices run every team: drafts, re-signings, free agency, trades and coaching changes. You watch and advance time.</p>' +
      '<div class="row" style="margin:14px 0"><input type="text" id="newName" value="My ' + E(S().short) + ' League"> <input type="number" id="newSeed" placeholder="Seed (optional)" style="width:150px"> <button class="primary" data-act="newLeague">Start League</button></div>' +
      '<div id="slotList" class="muted">Loading saves…</div></div></div>';
  };
  V.after_welcome = function () { renderSlots(); };
  V.after_home = function () { if (!F.L) renderSlots(); };
  function renderSlots() {
    var el = $('#slotList'); if (!el) return;
    F.Save.list().then(function (list) {
      el.innerHTML = list.length ? '<h3 style="margin-top:12px">Saved leagues</h3>' + list.map(function (s) {
        return '<div class="spread" style="padding:6px 0;border-bottom:1px solid var(--line)"><div><b>' + E(s.name) + '</b> <span class="dim">' + E(s.season) + ' · ' + E(s.phase) + ' · ' + new Date(s.updated).toLocaleString() + '</span></div><div class="row"><button class="small" data-act="load" data-id="' + s.id + '">Load</button><button class="small danger" data-act="del" data-id="' + s.id + '">Delete</button></div></div>';
      }).join('') : '<span class="dim">No saved leagues yet.</span>';
    }).catch(function () { el.textContent = 'Saves unavailable in this browser.'; });
  }
  V.saves = function () {
    var L = F.L, h = '<h1>Saves &amp; Settings</h1>';
    if (L) {
      h += '<div class="grid g2">' + card('Current league', '<div class="kv"><div>Name</div><div>' + E(L.name) + '</div><div>Season</div><div>' + E(F.seasonLabel(L.season)) + ' · ' + F.PHASES[L.phase] + '</div><div>Seed</div><div>' + L.seed + '</div><div>Players</div><div>' + Object.keys(L.players).length + '</div></div>' +
        '<div class="row" style="margin-top:12px"><button class="primary" data-act="quicksave">Save</button><button data-act="saveas">Save as new slot</button><button data-act="export">Export file</button></div>') +
        card('Settings', '<div class="kv"><div>Injuries</div><div><input type="checkbox" id="setInj"' + (L.settings.injuries ? ' checked' : '') + '></div>' +
          '<div>Trade frequency</div><div><input type="range" id="setTrade" min="0" max="3" step="0.25" value="' + L.settings.tradeFreq + '"> <span id="setTradeV">' + L.settings.tradeFreq + 'x</span></div>' +
          (S().draft.lottery ? '<div>Draft lottery</div><div><input type="checkbox" id="setLot"' + (L.settings.lottery ? ' checked' : '') + '> <span class="muted">Off: straight reverse order of finish</span></div>' : '') +
          '<div>Autosave</div><div><input type="checkbox" id="setAuto"' + (U.settings.autosave ? ' checked' : '') + '> <span class="muted">after every sim, once saved</span></div></div><div style="margin-top:12px"><button data-act="applySettings">Apply</button></div>') + '</div><div style="height:16px"></div>';
    }
    h += '<div class="grid g2">' + card('Saved leagues', '<div id="slotList" class="muted">Loading…</div><div class="row" style="margin-top:12px"><label class="btn">Import file<input type="file" id="importFile" accept=".json" style="display:none"></label></div>') +
      card('New league', '<p class="muted">' + E(S().startNote) + (L ? ' Your current league stays in its save slot.' : '') + '</p><div class="row"><input type="text" id="newName" value="My ' + E(S().short) + ' League"> <input type="number" id="newSeed" placeholder="Seed (optional)" style="width:150px"> <button class="primary" data-act="newLeague">Start League</button></div>') + '</div>';
    return h;
  };
  V.after_saves = function () {
    renderSlots();
    var f = $('#importFile'); if (f) f.onchange = function () { if (!f.files[0]) return; F.Save.importFile(f.files[0]).then(function () { toast('Imported. Save it to keep it.'); renderTop(); location.hash = '#/'; }).catch(function (e) { toast('<span class="bad">' + E(e.message) + '</span>'); }); };
    var r = $('#setTrade'); if (r) r.oninput = function () { $('#setTradeV').textContent = r.value + 'x'; };
  };

  // ---------- Dashboard ----------
  V.home = function () {
    var L = F.L, st = F.standings();
    var h = '<h1>' + E(S().short) + ' Dashboard</h1>' + UX.followPrompt() + '<div class="grid g2"><div>';
    h += UX.recapCard();
    h += card('Status', '<div>' + statusText() + '</div>');
    var recent = L.schedule.filter(function (g) { return g.played; });
    var lastDay = recent.length ? recent[recent.length - 1].day : null;
    var games = lastDay == null ? [] : recent.filter(function (g) { return g.day === lastDay; });
    games = S().ui.homeGames ? S().ui.homeGames(games) : games.slice(-12);
    if (games.length) h += '<div style="height:16px"></div>' + card((games[0].type === 'po' ? 'Latest playoff results' : 'Latest results') + ' · ' + F.dateText(lastDay), gamesGrid(games));
    if (L.phase === 'regular' || L.phase === 'preseason') {
      var next = L.schedule.filter(function (g) { return !g.played && g.day === (L.phase === 'preseason' ? 0 : L.day); });
      if (S().ui.homeGames) { if (!next.length) { var nd = L.schedule.filter(function (g) { return !g.played; })[0]; if (nd) next = L.schedule.filter(function (g) { return !g.played && g.day === nd.day; }); } next = S().ui.homeGames(next); }
      if (next.length) h += '<div style="height:16px"></div>' + card('Next up · ' + F.dateText(next[0].day), gamesGrid(next.slice(0, 12)));
    }
    var stories = (L.stories || []).filter(function (s) { return s.status === 'done'; }).slice(-3).reverse();
    if (stories.length) h += '<div style="height:16px"></div>' + card('From the Newsroom', stories.map(function (s) { return '<div class="story-link"><a href="#/newsroom/' + s.id + '">' + E(s.title) + '</a><div class="dim">' + storyMeta(s) + '</div></div>'; }).join(''));
    h += '<div style="height:16px"></div>' + card('Latest news', newsList(L.news.slice(-12).reverse()));
    h += '</div><div>';
    if (UX.fav() != null) h += myTeam(UX.fav(), st) + '<div style="height:16px"></div>';
    var pr = F.powerRank().slice(0, 10);
    h += card('Power rankings', table(['#', 'Team', 'Rec', { t: 'OVR', num: true }], pr.map(function (x, i) { return [i + 1, chip(x.tid), F.recText(x.rec), x.ovr.toFixed(1)]; }), { sortable: false }), 'tight');
    if (S().ui.homeExtra) h += '<div style="height:16px"></div>' + S().ui.homeExtra();
    var lead = S().ui.dashLeaders, ps = F.allPlayers();
    var rows = lead.map(function (c) {
      var best = null, bv = -1;
      ps.forEach(function (p) { var s = seasonStats(p, L.season); if (!s || s.gp < Math.max(1, (st[s.tid] ? st[s.tid].gp : 0) * (c.minGp != null ? c.minGp : 0.6))) return; if (c.filter && !c.filter(p, s)) return; var v = c.f(s); if (v > bv) { bv = v; best = p; } });
      return best ? [c.t, plink(best), chip(seasonStats(best, L.season).tid), (c.fmt ? c.fmt(bv) : bv % 1 ? bv.toFixed(c.d == null ? 1 : c.d) : bv)] : [c.t, '-', '', ''];
    });
    h += '<div style="height:16px"></div>' + card(F.seasonLabel(L.season) + ' leaders', table(['', 'Player', 'Team', { t: '', num: true }], rows, { sortable: false }), 'tight');
    h += '</div></div>';
    return h;
  };
  // Everything about the followed team in one card.
  function teamGames(tid) { return F.L.schedule.filter(function (g) { return g.home === tid || g.away === tid; }); }
  function myTeam(tid, st) {
    var L = F.L, t = team(tid), r = st[tid], UI = S().ui, place;
    var grp = t.div ? F.divTeams(t.conf, t.div) : F.confTeams(t.conf);
    place = F.sortTeams(grp, st).indexOf(tid) + 1;
    var gs = teamGames(tid), done = gs.filter(function (g) { return g.played; }), next = gs.filter(function (g) { return !g.played; }).slice(0, 3);
    var h = '<div class="card my-team" style="--tc:' + t.colors[0] + '"><div class="spread"><h3>★ ' + chip(tid, true) + '</h3><span class="rec">' + F.recText(r) + '</span></div>';
    h += '<div class="muted">' + (r.gp ? F.ordinal(place) + ' in ' + E((UI.confName ? UI.confName(t.conf) : t.conf) + (t.div ? ' ' + t.div : '')) + ' · ' : '') + F.teamOvr(tid, true).toFixed(1) + ' OVR · ' + F.money(F.payroll(tid)) + ' payroll</div>';
    if (done.length) h += '<div class="mt-row"><span class="dim">Form</span>' + UX.formStrip(done.slice(-5), tid) + '</div>';
    if (UI.myExtra) h += UI.myExtra(tid);
    if (next.length && (L.phase === 'regular' || L.phase === 'preseason')) h += '<div class="mt-row"><span class="dim">Next</span><span>' + next.map(function (g) { return (g.home === tid ? 'vs ' : '@ ') + chip(g.home === tid ? g.away : g.home) + ' <span class="dim">' + F.dateText(g.day, null, true) + '</span>'; }).join(' &nbsp; ') + '</span></div>';
    var ps = F.active(tid).sort(function (a, b) { return b.ovr - a.ovr; }), lines = ps.slice(0, 4).map(function (p) { var s = seasonStats(p, L.season); return '<div class="mt-p">' + plink(p) + ' <span class="dim">' + p.pos + (s && s.gp ? ' · ' + E(S().statLine(s)) : '') + '</span></div>'; });
    h += '<div class="mt-list">' + lines.join('') + '</div>';
    var hurt = F.roster(tid).filter(function (p) { return p.inj && (!p.res || p.ir) && p.inj.days > 2; }).sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 4);
    if (hurt.length) h += '<div class="mt-row"><span class="dim">Out</span><span>' + hurt.map(function (p) { return plink(p) + ' <span class="dim">' + F.injText(p.inj.days) + '</span>'; }).join(', ') + '</span></div>';
    var nw = L.news.filter(function (n) { return n.tid === tid && n.type !== 'game' && n.type !== 'perf' && n.type !== 'injury'; }).slice(-3).reverse();
    if (nw.length) h += '<div class="mt-news">' + newsList(nw) + '</div>';
    return h + '</div>';
  }
  function statusText() {
    var L = F.L, P = L.playoffs;
    if (S().ui.statusText) { var cs = S().ui.statusText(); if (cs) return cs; }
    switch (L.phase) {
      case 'draft': return 'The ' + L.season + ' draft is ' + (L.draft.done ? 'complete. Next: re-signing.' : 'under way. See the <a href="#/draft">Draft</a> page for the board and lottery.');
      case 'resign': return 'Teams decide which of their free agents to keep. Next: free agency opens.';
      case 'fa': return 'Free agency: ' + E(S().faDays[L.faDay]) + '. ' + F.freeAgents().filter(function (p) { return p.ovr >= S().newsOvr; }).length + ' notable free agents remain.';
      case 'preseason': return 'Training camps are open. The schedule is out and rosters are set.';
      case 'regular': return 'Regular season · ' + F.dateText(Math.min(L.day, L.lastRegDay)) + '.';
      case 'playoffs': return 'Playoffs: ' + F.roundName(P.round) + ' next. <a href="#/playoffs">Bracket</a>';
      case 'awards': return '🏆 ' + chip(P.champion, true) + ' are champions. Awards are in.';
    }
    return '';
  }

  // ---------- Game cards & box score ----------
  function gamesGrid(games) {
    if (!games.length) return '<div class="dim">No games.</div>';
    return '<div class="games">' + games.map(function (g) {
      var played = g.played, hw = g.hs > g.as, aw = g.as > g.hs;
      var se = g.type === 'po' ? F.L.playoffs && F.L.playoffs.series.find(function (s) { return s.id === g.sid; }) : null;
      var lab = S().ui.gameLabel ? S().ui.gameLabel(g) : g.type === 'po' ? F.roundName(g.round) + (se && se.bestOf > 1 ? ' · Game ' + (se.games.indexOf(g.id) + 1) : '') : F.dateText(g.day);
      var lead = played && g.lead ? '<div class="gc-lead">' + g.lead.map(function (x) { var p = F.L.players[x.pid]; return (p ? '<b>' + E(shortName(p.name)) + '</b> <span class="prate ' + ovrCls(p.ovr) + '">' + p.ovr + '</span>' : '') + ' <span class="dim">' + F.teamAbbr(x.tid) + '</span> ' + E(x.t); }).join('<br>') + '</div>' : '';
      var res = played && (g.ot || g.so) ? ' · ' + (S().ui.otText ? S().ui.otText(g) : g.so ? 'SO' : (g.ot > 1 ? g.ot : '') + (S().ui.periodName || 'OT')) : '';
      return '<div class="game-card" ' + (played ? 'data-game="' + g.id + '"' : '') + '><div class="gc-top"><span>' + E(lab) + res + '</span><span class="gc-line">' + E(S().ui.cardLine ? S().ui.cardLine(g) : F.lineText(g)) + '</span></div><div class="scoreline">' + (S().ui.homeFirst ?
        '<span class="' + (played ? (hw ? 'w' : 'l') : '') + '">' + chip(g.home, true) + '</span><span class="' + (hw ? 'w' : 'l') + '">' + (played ? g.hs : '') + '</span><span class="' + (played ? (aw ? 'w' : 'l') : '') + '">' + chip(g.away, true) + '</span><span class="' + (aw ? 'w' : 'l') + '">' + (played ? g.as : '') + '</span></div>' :
        '<span class="' + (played ? (aw ? 'w' : 'l') : '') + '">' + chip(g.away, true) + '</span><span class="' + (aw ? 'w' : 'l') + '">' + (played ? g.as : '') + '</span>' +
        '<span class="' + (played ? (hw ? 'w' : 'l') : '') + '">' + (g.neutral ? 'vs ' : '@ ') + chip(g.home, true) + '</span><span class="' + (hw ? 'w' : 'l') + '">' + (played ? g.hs : '') + '</span></div>') + lead + '</div>';
    }).join('') + '</div>';
  }
  function resLabel(p) { var r = S().ui.resLabel; return typeof r === 'function' ? r(p) : (r || 'Reserve'); }
  function shortName(n) { var a = n.split(' '); return a.length > 1 && !(a.length === 2 && a[1] === 'Junior') ? a[0][0] + '. ' + a.slice(1).join(' ') : n; }
  V.game = function (args) {
    var L = F.L, g = F.gameById(+args[0]);
    if (!g) return card('', 'Game not found.');
    var box = L.boxes[g.id];
    var h = '<div class="hero" style="background:linear-gradient(110deg,' + team(g.away).colors[0] + '99,transparent 45%,' + team(g.home).colors[0] + '99)"><div><div class="muted">' + (S().ui.gameLabel ? E(S().ui.gameLabel(g)) : g.type === 'po' ? F.roundName(g.round) : F.dateText(g.day)) + ' · ' + E(F.seasonLabel(g.season)) + ' · Line: ' + E(F.lineText(g)) + '</div>' +
      '<div class="watch-bug" style="margin-top:6px">' + chip(g.away, true) + ' <span>' + (g.played ? g.as : '') + '</span><span class="dim">' + (g.neutral ? 'vs' : '@') + '</span>' + chip(g.home, true) + ' <span>' + (g.played ? g.hs : '') + '</span></div>' +
      (g.ot ? '<div class="muted">' + (S().ui.otText ? S().ui.otText(g) : g.so ? 'Shootout' : g.ot > 1 ? g.ot + ' overtimes' : 'Overtime') + '</div>' : '') + '</div></div>';
    if (!g.played) return h + card('', 'Not played yet.');
    h += recapBtn(g);
    if (!box) return h + card('', g.season === L.season && S().boxDays ? 'Box scores older than ' + Math.round(S().boxDays / 7) + ' weeks are cleared to keep saves small. Follow a team to keep all of theirs.' : 'Box scores are kept for the current season only.');
    if (S().ui.gameExtra) h += S().ui.gameExtra(g, box);
    [g.away, g.home].forEach(function (tid) {
      var rows = Object.keys(box).filter(function (pid) { return box[pid].tid === tid; }).map(function (pid) { return Object.assign({ id: +pid }, box[pid]); });
      if (S().ui.boxGroups) {
        S().ui.boxGroups.forEach(function (grp) {
          var rr = rows.filter(grp.filter).sort(grp.sort || S().ui.boxSort);
          if (rr.length) h += card(team(tid).abbr + ' ' + grp.t, table(['Player', 'Pos'].concat(grp.cols.map(function (c) { return { t: c.t, num: true }; })), rr.map(function (b) { return [pidLink(b.id, b.name), b.pos].concat(grp.cols.map(function (c) { return c.f(b); })); }), { sortable: false }), 'tight') + '<div style="height:12px"></div>';
        });
      } else {
        rows.sort(S().ui.boxSort);
        h += card(F.teamName(tid), table(['Player', 'Pos'].concat(S().ui.boxCols.map(function (c) { return { t: c.t, num: true }; })), rows.map(function (b) { return [(b.gs ? '<b>' : '') + pidLink(b.id, b.name) + (b.gs ? '</b>' : ''), b.pos].concat(S().ui.boxCols.map(function (c) { return c.f(b); })); }), { sortable: false }), 'tight') + '<div style="height:16px"></div>';
      }
    });
    return h;
  };

  // ---------- Standings ----------
  V.standings = function (args) {
    var L = F.L, st = F.standings(), mode = args[0] || 'div', UI = S().ui;
    var h = '<h1>' + E(F.seasonLabel(L.season)) + ' Standings</h1>' + tabs('#/standings/', [['div', 'Division'], ['conf', UI.confWord || 'Conference'], ['league', UI.confWord === 'League' ? 'All teams' : 'League']], mode);
    var head = ['Team'].concat(UI.standHead.map(function (x) { return { t: x, num: true }; })).concat((UI.noGB ? [] : [{ t: 'GB', num: true }]).concat(['Home']), [ 'Away', UI.confShort || 'Conf', 'L10', 'Strk', { t: UI.forLabel || 'PF/G', num: true }, { t: UI.agLabel || 'PA/G', num: true }, { t: 'Diff', num: true }]);
    function rows(tids) {
      var lead = st[tids[0]];
      return tids.map(function (tid, i) {
        var r = st[tid], gb = ((lead.w - r.w) + (r.l - lead.l)) / 2, sd = F.seedOf(tid);
        return [chip(tid, true) + (S().ui.standMark ? S().ui.standMark(tid, i) : '')].concat(UI.standCols(r)).concat((UI.noGB ? [] : [gb ? gb.toFixed(1) : '-']).concat([r.hw + '-' + r.hl]), [ r.aw + '-' + r.al, r.cw + '-' + r.cl,
          r.l10.filter(function (x) { return x === 'W'; }).length + '-' + r.l10.filter(function (x) { return x !== 'W'; }).length, r.streak,
          r.gp ? (r.pf / r.gp).toFixed(1) : '-', r.gp ? (r.pa / r.gp).toFixed(1) : '-', (r.pf - r.pa > 0 ? '+' : '') + (r.pf - r.pa)]);
      });
    }
    var confs = S().playoffs.confs;
    if (mode === 'league') return h + card('', table(head, rows(F.sortTeams(L.teams.map(function (t) { return t.id; }), st)).map(function (r, i) { return r; }), { sortable: true }), 'tight');
    h += '<div class="grid g2">';
    confs.forEach(function (c) {
      h += '<div>';
      if (mode === 'conf') {
        var o = F.sortTeams(F.confTeams(c), st), pos = S().playoffs, fld = pos.field ? pos.field(c, st) : null;
        h += card(c, table(['#'].concat(head), rows(o).map(function (r, i) { if (fld) return [fld.indexOf(o[i]) >= 0 ? '<b>' + (i + 1) + ' ' + pos.seedLabel(fld.indexOf(o[i]) + 1) + '</b>' : '<span class="dim">' + (i + 1) + '</span>'].concat(r); return [(i + 1) + (i < pos.seeds ? '' : pos.playIn && i < pos.seeds + 2 ? '<span class="dim">*</span>' : '')].concat(r); }), { sortable: false }), 'tight');
        if (UI.confNote) h += '<p class="dim" style="font-size:12px">' + E(UI.confNote) + '</p>';
        if (pos.playIn) h += '<p class="dim" style="font-size:12px">Seeds 7-10 (* = 9 and 10) go to the play-in tournament.</p>';
      } else {
        var divs = L.teams.filter(function (t) { return t.conf === c; }).map(function (t) { return t.div; }).filter(function (d, i, a) { return a.indexOf(d) === i; });
        divs.forEach(function (d) { h += card(c + ' · ' + d, table(head, rows(F.sortTeams(F.divTeams(c, d), st)), { sortable: false }), 'tight') + '<div style="height:14px"></div>'; });
      }
      h += '</div>';
    });
    return h + '</div>';
  };

  // ---------- Schedule ----------
  V.schedule = function (args) {
    var L = F.L, wk = args[0] != null ? +args[0] : Math.max(1, L.phase === 'regular' ? Math.min(L.week, Math.floor(L.lastRegDay / 7) + 1) : L.phase === 'preseason' ? 1 : Math.floor(L.lastRegDay / 7) + 1);
    var maxW = Math.floor(L.lastRegDay / 7) + 1;
    if (L.phase === 'playoffs' || L.phase === 'awards') {
      if (args[0] == null) wk = 0;
    }
    var h = '<h1>Schedule &amp; Scores</h1><div class="row" style="margin-bottom:12px"><select onchange="location.hash=\'#/schedule/\'+this.value">';
    for (var w = 1; w <= maxW; w++) h += '<option value="' + w + '"' + (w === wk ? ' selected' : '') + '>Week ' + w + ' · ' + F.dateText((w - 1) * 7, null, true) + '</option>';
    if (L.playoffs && !S().ui.schedFilters) h += '<option value="0"' + (wk === 0 ? ' selected' : '') + '>Playoffs</option>';
    h += '</select>' + (wk > 1 ? '<a class="btn" href="#/schedule/' + (wk - 1) + '">‹ Prev</a>' : '') + (wk && wk < maxW ? '<a class="btn" href="#/schedule/' + (wk + 1) + '">Next ›</a>' : '') + '</div>';
    var SF = S().ui.schedFilters, fk = SF ? (args[1] || U.filters.sched || S().ui.schedDefault()) : null;
    if (SF) { U.filters.sched = args[1] || U.filters.sched; h = h.replace('</select>', '</select><select aria-label="Competition" onchange="location.hash=\'#/schedule/' + wk + '/\'+this.value">' + SF().map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === fk ? ' selected' : '') + '>' + E(x[1]) + '</option>'; }).join('') + '</select>'); }
    if (wk === 0 && SF) wk = maxW;
    if (wk === 0) {
      var po = L.schedule.filter(function (g) { return g.type === 'po'; }).reverse();
      return h + card('Playoff games', gamesGrid(po));
    }
    var from = (wk - 1) * 7, to = from + 6, days = {};
    L.schedule.forEach(function (g) { if ((SF ? S().ui.schedMatch(g, fk) : g.type === 'reg') && g.day >= from && g.day <= to) (days[g.day] || (days[g.day] = [])).push(g); });
    if (!Object.keys(days).length) h += card('', '<div class="empty">No matches in this competition this week.</div>');
    Object.keys(days).sort(function (a, b) { return a - b; }).forEach(function (d) { h += '<div class="day-h">' + F.dateText(+d) + '</div>' + gamesGrid(days[d]); });
    return h;
  };

  // ---------- Playoffs bracket ----------
  V.playoffs = function () {
    var L = F.L, P = L.playoffs;
    if (!P) {
      var st = F.standings(), PO = S().playoffs;
      var h0 = '<h1>Playoff picture</h1><div class="grid g2">';
      PO.confs.forEach(function (c) { var s = F.playoffSeeds(c, st); h0 += card(c, table(['Seed', 'Team', 'Record'], s.map(function (tid, i) { return [i + 1 + (PO.playIn && i >= PO.seeds - 2 ? ' <span class="dim">play-in</span>' : ''), chip(tid, true), F.recText(st[tid])]; }), { sortable: false }), 'tight'); });
      return h0 + '</div>';
    }
    function row(tid, seed, w, won, done) {
      if (tid == null) return '<div class="bk-row tbd"><span class="bk-seed"></span><span class="dim">TBD</span><span></span></div>';
      return '<div class="bk-row' + (done ? (won ? ' win' : ' lose') : '') + '"><span class="bk-seed">' + (seed ? (S().playoffs.seedLabel ? S().playoffs.seedLabel(seed) : seed) : '') + '</span>' + chip(tid, true) + '<span class="bk-score">' + (w != null ? w : '') + '</span></div>';
    }
    function box(se) {
      if (!se) return '<div class="bk-game">' + row(null) + row(null) + '</div>';
      if (se.bye) return '<div class="bk-game bye">' + row(se.hi, se.hiSeed, '', true, false) + '<div class="bk-foot">Bye</div></div>';
      var done = se.winner != null, last = se.games.length ? se.games[se.games.length - 1] : null;
      var foot = done ? (se.bestOf > 1 ? F.teamAbbr(se.winner) + ' win ' + Math.max(se.wins[0], se.wins[1]) + '-' + Math.min(se.wins[0], se.wins[1]) : 'Final') : se.games.length ? 'Series ' + se.wins[0] + '-' + se.wins[1] : (se.bestOf > 1 ? 'Best of ' + se.bestOf : 'Single game');
      return '<div class="bk-game' + (last ? ' played" data-game="' + last : '') + '">' + row(se.hi, se.hiSeed, se.games.length ? se.wins[0] : null, se.winner === se.hi, done) + row(se.lo, se.loSeed, se.games.length ? se.wins[1] : null, se.winner === se.lo, done) + '<div class="bk-foot">' + foot + '</div></div>';
    }
    var PO = S().playoffs, nR = PO.bestOf.length;
    function col(c, r) {
      var list = P.series.filter(function (s) { return s.round === r && s.conf === c; }).sort(function (a, b) { return a.slot - b.slot; });
      var n = PO.bracket.length / Math.pow(2, r - 1);
      var h = '<div class="bk-col"><div class="bk-h">' + F.roundName(r) + '</div>';
      for (var i = 0; i < n; i++) h += box(list[i]);
      return h + '</div>';
    }
    var h = '<h1>' + E(F.seasonLabel(P.season)) + ' Playoffs</h1>';
    var pin = P.series.filter(function (s) { return s.round === 0; });
    if (pin.length) h += card('Play-in tournament', '<div class="games">' + pin.map(function (s) { return '<div>' + '<div class="dim" style="font-size:11px;margin-bottom:3px">' + s.conf + ' · ' + (s.slot === 0 ? '7 vs 8 (winner is the 7 seed)' : s.slot === 1 ? '9 vs 10 (loser out)' : 'For the 8 seed') + '</div>' + box(s) + '</div>'; }).join('') + '</div>') + '<div style="height:16px"></div>';
    h += '<div class="bk">';
    PO.confs.forEach(function (c, ci) {
      if (ci === 1) {
        var fin = P.series.filter(function (s) { return s.round === nR; })[0];
        h += '<div class="bk-sb"><div class="bk-h">' + F.roundName(nR) + '</div>' + box(fin) + (P.champion != null ? '<div class="bk-champ">🏆 ' + chip(P.champion, true) + '</div>' : '') + '</div>';
      }
      h += '<div class="bk-conf' + (ci === 1 ? ' nfc' : '') + '"><div class="bk-title">' + c + '</div><div class="bk-cols">';
      for (var r = 1; r < nR; r++) h += col(c, r);
      h += '</div></div>';
    });
    return h + '</div>';
  };

  // ---------- Teams ----------
  V.teams = function () {
    var L = F.L, st = F.standings(), pr = F.powerRank(), rank = {};
    pr.forEach(function (x, i) { rank[x.tid] = i + 1; });
    return '<h1>Teams</h1>' + card('', table(['Team', S().ui.confWord || (S().playoffs.confs.length > 1 ? 'Conf' : 'League'), 'Div', 'Record', { t: 'Power', num: true }, { t: 'OVR', num: true }, 'Strategy', { t: 'Payroll', num: true }, 'Coach', 'GM'], L.teams.map(function (t) {
      var hc = F.Staff.get(t.hc), gm = F.Staff.get(t.gm);
      return [chip(t.id, true), t.conf, t.div || '', F.recText(st[t.id]), rank[t.id], F.teamOvr(t.id, true).toFixed(1), '<span class="badge ' + (t.strategy === 'contend' ? 'good' : t.strategy === 'rebuild' ? 'warn' : '') + '">' + t.strategy + '</span>', F.money(F.payroll(t.id)), coachLink(hc), coachLink(gm)];
    })), 'tight');
  };
  V.power = function () {
    var pr = F.powerRank();
    return '<h1>Power Rankings</h1>' + card('', table(['#', 'Team', 'Record', { t: 'Score', num: true }, { t: 'Healthy OVR', num: true }, 'Strategy'], pr.map(function (x, i) { return [i + 1, chip(x.tid, true), F.recText(x.rec), x.score.toFixed(1), x.ovr.toFixed(1), F.L.teams[x.tid].strategy]; }), { sortable: false }), 'tight');
  };
  V.team = function (args) {
    var L = F.L, tid = +args[0], t = team(tid), tab = args[1] || 'roster';
    if (!t) return card('', 'Team not found.');
    var st = F.standings(), r = st[tid], hc = F.Staff.get(t.hc), gm = F.Staff.get(t.gm);
    var h = '<div class="hero" style="background:linear-gradient(110deg,' + t.colors[0] + 'cc,' + t.colors[0] + '33 55%,transparent)"><div><div class="muted">' + E(t.conf) + (t.div ? ' · ' + E(t.div) : '') + '</div><div class="big">' + E(F.teamName(tid)) + ' ' + UX.star(tid) + '</div>' +
      '<div style="margin-top:4px">' + E(S().coachTitle) + ' ' + coachLink(hc) + ' · ' + E(S().gmTitle) + ' ' + coachLink(gm) + '</div></div>' +
      '<div class="stat-tiles"><div class="tile"><div class="v">' + F.recText(r) + '</div><div class="k">Record</div></div><div class="tile"><div class="v">' + F.teamOvr(tid, true).toFixed(1) + '</div><div class="k">OVR</div></div><div class="tile"><div class="v">' + F.money(F.payroll(tid)) + '</div><div class="k">Payroll</div></div>' + (S().ui.titleTiles ? S().ui.titleTiles(t) : '<div class="tile"><div class="v">' + (t.titles || 0) + '</div><div class="k">Titles</div></div>') + '</div></div>';
    h += tabs('#/team/' + tid + '/', [['roster', 'Roster'], ['stats', 'Stats'], ['schedule', 'Schedule'], ['finances', S().cap.type === 'none' ? 'Contracts & budget' : 'Contracts & cap'], ['history', 'History'], ['news', 'News']], tab).replace('</div>', UX.teamSwitch(tid) + '</div>');
    var ps = F.roster(tid).sort(function (a, b) { return (a.res ? 1 : 0) - (b.res ? 1 : 0) || b.ovr - a.ovr; });
    if (tab === 'roster') {
      h += card('', table(['Pos', 'Player', { t: 'Age', num: true }, { t: 'OVR', num: true }, { t: 'POT', num: true }, 'Contract', 'Status', 'Season'], ps.map(function (p) {
        var s = seasonStats(p, L.season);
        return [p.pos, plink(p, false) + (p.real ? '' : ' <span class="dim" title="Generated player">·</span>'), F.age(p), '<span data-v="' + p.ovr + '">' + ovr(p.ovr) + '</span>', p.pot, contractText(p),
          (p.inj ? '<span class="bad">Out ' + F.injText(p.inj.days) + '</span>' : '') + (p.res ? ' <span class="badge">' + E(resLabel(p)) + '</span>' : '') + (S().ui.statusExtra ? S().ui.statusExtra(p) : ''), s ? E(S().statLine(s)) : ''];
      })), 'tight');
    } else if (tab === 'stats') {
      var UIs = S().ui, groups = UIs.statColsBy ? Object.keys(UIs.statColsBy) : [null];
      groups.forEach(function (gk, gi) {
        var gp = ps.filter(function (p) { return seasonStats(p, L.season) && (gk == null || UIs.statGroup(p) === gk); });
        if (!gp.length && gk != null) return;
        h += (gi ? '<div style="height:16px"></div>' : '') + card(F.seasonLabel(L.season) + (gk != null ? ' · ' + (UIs.statGroupNames[gk] || gk) : ''), table(['Player', 'Pos'].concat(statHead(gp[0])), gp.map(function (p) { return [plink(p), p.pos].concat(statCells(seasonStats(p, L.season), p)); }), { tall: true }), 'tight');
      });
    } else if (tab === 'schedule') {
      var gs = L.schedule.filter(function (g) { return g.home === tid || g.away === tid; });
      h += card('', table(['Date', 'Opponent', 'Line', 'Result'], gs.map(function (g) {
        var home = g.home === tid, opp = home ? g.away : g.home, my = home ? g.hs : g.as, th = home ? g.as : g.hs;
        var res = g.played ? (my > th ? '<span class="good">W</span> ' : my < th ? '<span class="bad">' + ((g.ot || g.so) && S().otLoss ? 'OTL' : 'L') + '</span> ' : 'D ') + '<a href="#/game/' + g.id + '">' + my + '-' + th + '</a>' : '';
        return [S().ui.gameLabel ? E(S().ui.gameLabel(g)) : g.type === 'po' ? F.roundName(g.round) : F.dateText(g.day), (home ? 'vs ' : '@ ') + chip(opp, true), E(F.lineText(g)), (g.so && g.sw != null ? (g.sw === tid ? '<span class="good">Won on pens</span> ' : '<span class="bad">Lost on pens</span> ') : '') + res];
      }), { sortable: false, tall: true }), 'tight');
    } else if (tab === 'finances') {
      var C = S().cap, rows = [];
      if (C.type !== 'none') rows.push(['Cap', F.money(F.capValue('cap'))]);
      if (C.tax) rows.push(['Luxury tax line', F.money(F.capValue('tax'))]);
      if (C.apron) rows.push(['Aprons', F.money(F.capValue('apron')) + ' / ' + F.money(F.capValue('apron2'))]);
      if (C.type === 'none') rows.push(['Budget', F.money(F.teamBudget(tid))]);
      rows.push(['Payroll', F.money(F.payroll(tid))], [C.type === 'none' ? 'Room under budget' : 'Cap space', F.money(F.capSpace(tid))]);
      if (S().ui.finRows) rows = rows.concat(S().ui.finRows(tid));
      var dead = L.dead.filter(function (d) { return d.tid === tid && d.exp >= L.season; });
      var yrs = [L.season, L.season + 1, L.season + 2, L.season + 3];
      h += '<div class="grid g2">' + card('Summary', '<div class="kv">' + rows.map(function (x) { return '<div>' + x[0] + '</div><div>' + x[1] + '</div>'; }).join('') + '</div>') +
        (S().ui.teamDeals ? card(S().ui.dealsTitle, S().ui.teamDeals(tid)) : '') + (S().draft.none ? '' : card('Draft picks owned', S().draft.none ? '<div class="dim">No draft in this league.</div>' : L.picks.filter(function (pk) { return pk.tid === tid; }).map(function (pk) { return '<span class="badge" style="margin:2px">' + E(F.pickLabel(pk)) + '</span>'; }).join('') || '<div class="dim">None</div>')) + '</div><div style="height:16px"></div>';
      h += card('Contracts', table(['Player', { t: 'Age', num: true }, { t: 'OVR', num: true }].concat(yrs.map(function (y) { return { t: F.seasonLabel(y), num: true }; })), ps.filter(function (p) { return p.contract; }).sort(function (a, b) { return b.contract.amt - a.contract.amt; }).map(function (p) {
        return [plink(p, false), F.age(p), p.ovr].concat(yrs.map(function (y) { return p.contract.exp >= y && (p.contract.sy || 0) <= y ? F.money(p.contract.amt) : ''; }));
      }).concat(dead.map(function (d) { return ['<span class="dim">' + E(d.name) + ' (dead money)</span>', '', ''].concat(yrs.map(function (y) { return d.exp >= y && d.from <= y ? '<span class="dim">' + F.money(d.amt) + '</span>' : ''; })); })), { sortable: false }), 'tight');
    } else if (tab === 'news') {
      h += card('', newsList(L.news.filter(function (n) { return n.tid === tid && n.type !== 'game'; }).slice(-120).reverse()));
    } else {
      h += card('Season by season', table(['Season', 'Record', 'Seed', 'Result'], t.seasons.slice().reverse().map(function (x) { return [F.seasonLabel(x.season), F.recText(x), x.seed || '', E(x.result)]; }), { sortable: false }), 'tight');
    }
    return h;
  };

  // ---------- Player ----------
  V.player = function (args) {
    var L = F.L, p = L.players[+args[0]];
    if (!p) return card('', 'Player not found (retired players with short careers are eventually removed).');
    var t = team(p.tid), age = F.age(p);
    var status = p.tid >= 0 ? chip(p.tid, true) + (p.res ? ' <span class="badge">' + E(resLabel(p)) + '</span>' : '') + (S().ui.statusExtra ? S().ui.statusExtra(p) : '') : p.tid === -1 ? '<span class="badge warn">Free agent</span>' : p.tid === -2 ? '<span class="badge blue">Draft prospect ' + (p.draftYear || '') + '</span>' : '<span class="badge">Retired ' + (p.ret || '') + '</span>' + (p.hofIn ? ' <span class="badge warn">Hall of Fame</span>' : '');
    var h = '<div class="hero" style="background:linear-gradient(110deg,' + (t ? t.colors[0] : '#333') + 'bb,transparent 60%)"><div><div class="muted">' + E(p.pos) + ' · Age ' + age + (p.college ? ' · ' + E(p.college) : '') + (p.draft ? ' · Drafted ' + p.draft.year + ' #' + p.draft.pick + ' by ' + F.teamAbbr(p.draft.tid) : '') + '</div><div class="big">' + E(p.name) + '</div><div style="margin-top:4px">' + status + '</div>' +
      (p.inj ? '<div class="bad" style="margin-top:4px">Injured: ' + E(p.inj.type) + ', out ' + F.injText(p.inj.days) + '</div>' : '') + '</div>' +
      '<div class="stat-tiles"><div class="tile"><div class="v">' + p.ovr + '</div><div class="k">Overall</div></div><div class="tile"><div class="v">' + p.pot + '</div><div class="k">Potential</div></div>' +
      '<div class="tile"><div class="v">' + (p.contract ? F.money(p.contract.amt) : p.tid === -1 ? F.money(p.ask || F.askFor(p)) : '-') + '</div><div class="k">' + (p.contract ? 'Thru ' + F.seasonLabel(p.contract.exp) : p.tid === -1 ? 'Asking' : 'Salary') + '</div></div>' + (S().ui.playerTile ? S().ui.playerTile(p) : '') + '</div></div>';
    h += '<div class="grid g2"><div>';
    h += card('Ratings', '<div class="bars">' + (S().attrKeys ? S().attrKeys(p) : Object.keys(p.r)).map(function (k) { var v = Math.round(p.r[k]); return '<div class="barrow"><span>' + E(S().attrNames[k] || k) + '</span><div class="track"><div class="fill" style="width:' + v + '%"></div></div><span class="num">' + v + '</span></div>'; }).join('') + '</div>');
    if (p.oh && Object.keys(p.oh).length > 1) h += '<div style="height:16px"></div>' + card('Overall rating by season', UX.ratingChart(p.oh));
    h += '</div><div>';
    var aw = p.awards.slice().reverse();
    h += card('Honors', aw.length ? aw.map(function (a) { return '<div>' + E(F.seasonLabel(a.season)) + ' · ' + E(a.name) + '</div>'; }).join('') : '<div class="dim">None yet.</div>');
    h += '<div style="height:16px"></div>' + card('Transactions', p.history.slice().reverse().slice(0, 20).map(function (x) { return '<div>' + E(F.seasonLabel(x.season)) + ' · ' + E(x.how) + (x.tid >= 0 ? ' · ' + chip(x.tid) : '') + '</div>'; }).join('') || '<div class="dim">None.</div>');
    h += '</div></div><div style="height:16px"></div>';
    var keys = Object.keys(p.stats).filter(function (k) { return !/p$/.test(k); }).sort();
    var car = F.careerTotals(p);
    h += card(S().ui.regLabel || 'Regular season', table(['Season', 'Team'].concat(statHead(p)), keys.map(function (k) { var s = p.stats[k]; return [F.seasonLabel(+k), chip(s.tid)].concat(statCells(s, p)); }).concat(keys.length ? [['<b>Career</b>', ''].concat(statCells(car, p))] : []), { sortable: false }), 'tight');
    var pk = Object.keys(p.stats).filter(function (k) { return /\dp$/.test(k); }).sort(), ck = Object.keys(p.stats).filter(function (k) { return /cp$/.test(k); }).sort();
    if (pk.length) h += '<div style="height:16px"></div>' + card(S().ui.poLabel || 'Playoffs', table(['Season', 'Team'].concat(statHead(p)), pk.map(function (k) { var s = p.stats[k]; return [F.seasonLabel(parseInt(k, 10)), chip(s.tid)].concat(statCells(s, p)); }), { sortable: false }), 'tight');
    if (ck.length) h += '<div style="height:16px"></div>' + card(S().ui.cupLabel || 'Cups', table(['Season', 'Team'].concat(statHead(p)), ck.map(function (k) { var s = p.stats[k]; return [F.seasonLabel(parseInt(k, 10)), chip(s.tid)].concat(statCells(s, p)); }), { sortable: false }), 'tight');
    return h;
  };

  // ---------- Leaders, search, free agents ----------
  V.leaders = function (args) {
    var L = F.L, ps = F.allPlayers(), lg = args[1] ? decodeURIComponent(args[1]) : '', seasons = {};
    ps.forEach(function (p) { for (var k in p.stats) if (!/p$/.test(k)) seasons[k] = 1; });
    var list = Object.keys(seasons).map(Number).sort(function (a, b) { return b - a; }), season = args[0] ? +args[0] : (list[0] || L.season);
    var maxGp = 1; ps.forEach(function (p) { var s = p.stats[season]; if (s && s.gp > maxGp) maxGp = s.gp; });
    if (season === L.season) { var st = F.standings(); maxGp = Math.max.apply(null, L.teams.map(function (t) { return st[t.id].gp || 0; }).concat([1])); }
    var leagues = S().ui.leaderLeagues ? S().ui.leaderLeagues(season) : null;
    var h = '<div class="spread page-h"><h1>' + E(F.seasonLabel(season)) + ' Stat Leaders</h1><div class="row">';
    if (leagues) h += '<select aria-label="League" onchange="location.hash=\'#/leaders/' + season + '/\'+encodeURIComponent(this.value)"><option value="">' + (S().ui.leaderAll || 'All leagues') + '</option>' + leagues.map(function (x) { return '<option' + (x === lg ? ' selected' : '') + '>' + E(x) + '</option>'; }).join('') + '</select>';
    if (list.length > 1) h += '<select aria-label="Season" onchange="location.hash=\'#/leaders/\'+this.value+\'/' + encodeURIComponent(lg).replace(/'/g, '%27') + '\'">' + list.map(function (y) { return '<option value="' + y + '"' + (y === season ? ' selected' : '') + '>' + E(F.seasonLabel(y)) + '</option>'; }).join('') + '</select>';
    h += '</div></div><div class="grid g3">';
    S().ui.leaderCats.forEach(function (c) {
      var rows = [];
      ps.forEach(function (p) { var po = lg && lg === S().ui.poLabel, s = seasonStats(p, season, po); if (!s || !s.gp) return; if (lg && !po && S().ui.statLeague(s, season) !== lg) return; if (!lg && S().ui.leaderDefault && !S().ui.leaderDefault(s, season)) return; if (c.filter && !c.filter(p, s)) return; if (!c.total && s[c.gpKey || 'gp'] < (po ? 8 : maxGp) * (c.minGp || S().ui.leaderMinGp)) return; var v = c.f(s); if (v > 0) rows.push({ p: p, s: s, v: v }); });
      rows.sort(function (a, b) { return c.asc ? a.v - b.v : b.v - a.v; });
      h += card(c.t, table(['#', 'Player', 'Team', { t: '', num: true }], rows.slice(0, 10).map(function (x, i) { return [i + 1, plink(x.p), chip(x.s.tid), (c.fmt ? c.fmt(x.v) : x.v.toFixed(c.d))]; }), { sortable: false }), 'tight');
    });
    return h + '</div>';
  };
  V.players = function () {
    var f = U.filters, L = F.L, ps = F.allPlayers().filter(function (p) { return p.tid >= -1 || (f.status === 'all'); });
    if (f.q) ps = ps.filter(function (p) { return p.name.toLowerCase().indexOf(f.q.toLowerCase()) >= 0; });
    if (f.pos) ps = ps.filter(function (p) { return p.pos === f.pos; });
    if (f.status === 'fa') ps = ps.filter(function (p) { return p.tid === -1; });
    ps.sort(function (a, b) { return b.ovr - a.ovr; });
    var poss = {}; F.allPlayers().forEach(function (p) { poss[p.pos] = 1; });
    var h = '<h1>Player Search</h1><div class="row" style="margin-bottom:12px"><input type="search" id="fq" placeholder="Name" value="' + E(f.q || '') + '"><select id="fpos"><option value="">All positions</option>' + Object.keys(poss).sort().map(function (x) { return '<option' + (f.pos === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select><select id="fst"><option value="">Active</option><option value="fa"' + (f.status === 'fa' ? ' selected' : '') + '>Free agents</option><option value="all"' + (f.status === 'all' ? ' selected' : '') + '>Everyone (incl. retired, prospects)</option></select><button data-act="filter">Search</button></div>';
    return h + card(ps.length + ' players', table(['Player', 'Pos', 'Team', { t: 'Age', num: true }, { t: 'OVR', num: true }, { t: 'POT', num: true }, 'Contract'], ps.slice(0, 300).map(function (p) { return [plink(p, false), p.pos, p.tid >= 0 ? chip(p.tid) : p.tid === -1 ? 'FA' : p.tid === -2 ? 'Prospect' : 'Retired', F.age(p), '<span data-v="' + p.ovr + '">' + ovr(p.ovr) + '</span>', p.pot, contractText(p)]; }), { tall: true }), 'tight');
  };
  U.filters = {};
  V.freeagents = function () {
    var fas = F.freeAgents().sort(function (a, b) { return b.ovr - a.ovr; });
    return '<h1>Free Agents</h1>' + card(fas.length + ' unsigned', table(['Player', 'Pos', { t: 'Age', num: true }, { t: 'OVR', num: true }, { t: 'POT', num: true }, { t: 'Asking', num: true }, 'Last team'], fas.slice(0, 250).map(function (p) { return [plink(p, false), p.pos, F.age(p), '<span data-v="' + p.ovr + '">' + ovr(p.ovr) + '</span>', p.pot, F.money(p.ask || F.askFor(p)), p.lastTid != null && p.lastTid >= 0 ? chip(p.lastTid) : '']; }), { tall: true }), 'tight');
  };
  V.news = function (args) {
    var L = F.L, type = args[0] || '';
    var types = {}; L.news.forEach(function (n) { types[n.type] = 1; });
    var items = L.news.filter(function (n) { return !type || n.type === type; }).slice(-400).reverse();
    return '<h1>News &amp; Transactions</h1><div class="row" style="margin-bottom:12px"><select onchange="location.hash=\'#/news/\'+this.value"><option value="">All</option>' + Object.keys(types).map(function (t) { return '<option value="' + t + '"' + (t === type ? ' selected' : '') + '>' + (NEWS_T[t] || t) + '</option>'; }).join('') + '</select></div>' + card('', newsList(items));
  };
  V.trades = function () {
    var tl = F.L.tradeLog.slice().reverse(), n = tl.length;
    function verdict(t) { var r = t.giveV / Math.max(1, t.getV); if (r >= 0.87 && r <= 1.15) return '<span class="badge">Even</span>'; var w = r > 1.15 ? t.seller : t.buyer; return '<span class="badge ' + (Math.abs(r - 1) >= 0.25 ? 'warn' : 'blue') + '">Edge ' + F.teamAbbr(w) + '</span>'; }
    return '<h1>Trade Log</h1><p class="muted">Edge = which side got more value by a neutral measure of rating, age, contract and pick position.</p>' + card(tl.length + ' trades', table(['Season', 'When', 'Acquiring', 'Received', 'From', 'Sent', 'Value', ''], tl.map(function (t, i) { return [F.seasonLabel(t.season), E(t.when), chip(t.buyer), E(t.got.join(', ')), chip(t.seller), E(t.sent.join(', ')), verdict(t), dealBtn(n - 1 - i)]; }), { tall: true }), 'tight');
  };

  // ---------- Draft ----------
  function lotteryCard(year) {
    var L = F.L, lo = L.lottery[year], LT = S().draft.lottery;
    if (!LT) return '';
    if (lo) return card(year + ' draft lottery results', table([{ t: 'Pick', num: true }, 'Team', { t: 'Was', num: true }, { t: 'Odds #1', num: true }, { t: 'Odds top ' + lo.picks, num: true }], lo.post.map(function (tid, i) {
      var pre = lo.pre.indexOf(tid), mv = pre - i;
      return [i + 1, chip(tid, true) + (mv > 0 ? ' <span class="good">▲' + mv + '</span>' : mv < 0 ? ' <span class="bad">▼' + (-mv) + '</span>' : ''), pre + 1, (lo.first[pre] * 100).toFixed(1) + '%', (lo.top[pre] * 100).toFixed(1) + '%'];
    }), { sortable: false }), 'tight') + '<div style="height:16px"></div>';
    if (!L.settings.lottery || L.phase !== 'regular') return '';
    var st = F.standings(), po = {}; S().playoffs.confs.forEach(function (c) { F.playoffSeeds(c, st).slice(0, S().playoffs.seeds).forEach(function (t) { po[t] = 1; }); });
    var non = L.teams.filter(function (t) { return !po[t.id]; }).map(function (t) { return t.id; }).sort(function (a, b) { return st[a].pct - st[b].pct; }).slice(0, LT.teams || 99);
    var odds = F.lotteryOdds(non.length);
    return card('Lottery odds if the season ended today', table([{ t: '#', num: true }, 'Team', 'Record', { t: 'Odds #1', num: true }, { t: 'Odds top ' + LT.picks, num: true }], non.map(function (tid, i) { return [i + 1, chip(tid, true), F.recText(st[tid]), (odds.first[i] * 100).toFixed(1) + '%', (odds.top[i] * 100).toFixed(1) + '%']; }), { sortable: false }), 'tight') + '<div style="height:16px"></div>';
  }
  function board(year, n) {
    return card('Big board · ' + year + ' class', table(['#', 'Prospect', 'Pos', 'School/club', { t: 'Age', num: true }, { t: 'OVR', num: true }, { t: 'POT', num: true }], F.prospects(year).slice(0, n).map(function (p, i) { return [i + 1, plink(p, false) + (p.real ? '' : ' <span class="dim">·</span>'), p.pos, E(p.college || ''), F.age(p), ovr(p.ovr), p.pot]; }), { tall: true }), 'tight');
  }
  V.draft = function () {
    var L = F.L, D = L.draft;
    if (S().draft.none) return '<h1>Draft</h1>' + card('', 'This league has no draft. Young players come through club academies.');
    var h = '<h1>Draft</h1>';
    if (D && L.phase === 'draft') {
      var onClock = !D.done ? F.pickById(D.picks[D.idx]) : null;
      h += '<div class="grid g2"><div>' + (onClock ? card('On the clock', '<div class="big" style="font-size:20px">Pick ' + (D.idx + 1) + ': ' + chip(onClock.tid, true) + (onClock.orig !== onClock.tid ? ' <span class="muted">(from ' + F.teamAbbr(onClock.orig) + ')</span>' : '') + '</div>') + '<div style="height:16px"></div>' : '') +
        card(D.season + ' draft results', table([{ t: 'Pick', num: true }, 'Rd', 'Team', 'Player', 'Pos', 'School/club', { t: 'OVR', num: true }, { t: 'POT', num: true }, { t: 'Pre-draft #', num: true }], D.results.slice().reverse().map(function (r) {
          var p = L.players[r.pid];
          return [r.no, r.round, chip(r.tid) + (r.orig !== r.tid ? ' <span class="dim">via ' + F.teamAbbr(r.orig) + '</span>' : ''), p ? plink(p, false) : '?', p ? p.pos : '', p ? E(p.college || '') : '', p ? ovr(p.ovr) : '', p ? p.pot : '', r.cons];
        }), { tall: true }), 'tight') + '</div><div>' + lotteryCard(D.season) + (D.done ? card('', 'Draft complete.') : board(D.season, 100)) + '</div></div>';
      return h;
    }
    var year = L.phase === 'resign' || L.phase === 'fa' || L.phase === 'preseason' || L.phase === 'regular' || L.phase === 'playoffs' || L.phase === 'awards' ? L.season + 1 : L.season;
    var order = L.draftOrder[year];
    h += '<div class="grid g2"><div>' + board(year, 120) + '</div><div>' + lotteryCard(year) + (order ? card(year + ' first round', table(['#', 'Team', 'Owner'], order.map(function (tid, i) { var pk = L.picks.find(function (x) { return x.season === year && x.round === 1 && x.orig === tid; }); return [i + 1, chip(tid), pk && pk.tid !== tid ? chip(pk.tid) + ' <span class="badge blue">traded</span>' : chip(tid)]; }), { sortable: false }), 'tight') : '') + '</div></div>';
    var last = L.draft && L.draft.season < year ? L.draft : null;
    if (last) h += '<div style="height:16px"></div>' + card(last.season + ' draft results', table([{ t: 'Pick', num: true }, 'Team', 'Player', 'Pos', { t: 'OVR now', num: true }, { t: 'Pre-draft #', num: true }], last.results.map(function (r) { var p = L.players[r.pid]; return [r.no, chip(r.tid), p ? plink(p, false) : '?', p ? p.pos : '', p ? ovr(p.ovr) : '', r.cons]; }), { tall: true }), 'tight');
    return h;
  };

  // ---------- Records ----------
  function top10(rows, fmt, vf) { return rows.length ? rows.map(function (x, i) { return '<div class="spread" style="padding:2px 0;flex-wrap:nowrap;gap:8px"><span style="min-width:0"><span class="dim">' + (i + 1) + '.</span> ' + fmt(x) + '</span><b class="mono" style="flex:none">' + (vf ? vf(x.v) : (+x.v).toLocaleString()) + '</b></div>'; }).join('') : '<div class="dim">Nothing yet.</div>'; }
  function realNote(r) { return r ? '<div class="dim" style="font-size:12px;margin-bottom:6px">Real record: <b>' + (+r.v).toLocaleString() + '</b> · ' + E(r.name) + '</div>' : ''; }
  V.records = function (args) {
    var L = F.L, tab = args[0] || 'season', h = '<h1>Records</h1>' + tabs('#/records/', [['season', 'Single season'], ['career', 'Career'], ['game', 'Single game'], ['team', 'Team']], tab), ps = F.allPlayers();
    if (tab === 'season') {
      h += '<div class="grid g3">' + S().seasonRecCats.map(function (c) {
        var rows = [];
        ps.forEach(function (p) { Object.keys(p.stats).forEach(function (k) { if (/p$/.test(k)) return; var s = p.stats[k]; if (c.min && !c.min(s)) return; var v = typeof c.k === 'function' ? c.k(s) : s[c.k]; if (v > 0) rows.push({ v: v, p: p, tid: s.tid, season: +k }); }); });
        rows.sort(function (a, b) { return b.v - a.v; });
        return card(c.label, realNote(S().realRecords[c.id]) + top10(rows.slice(0, 10), function (x) { return plink(x.p) + ' ' + chip(x.tid) + ' <span class="dim">' + F.seasonLabel(x.season) + '</span>'; }, c.fmt));
      }).join('') + '</div>';
    } else if (tab === 'career') {
      h += '<p class="muted">Totals from seasons played in this league.</p><div class="grid g3">' + S().ui.careerCols.map(function (k) {
        var rows = ps.map(function (p) { return { v: F.careerTotals(p)[k] || 0, p: p }; }).filter(function (x) { return x.v > 0; }).sort(function (a, b) { return b.v - a.v; });
        return card(S().ui.recNames[k], realNote(S().realCareer[k]) + top10(rows.slice(0, 10), function (x) { return plink(x.p) + (x.p.tid >= 0 ? ' ' + chip(x.p.tid) : x.p.tid === -3 ? ' <span class="dim">retired</span>' : ''); }));
      }).join('') + '</div>';
    } else if (tab === 'game') {
      var R = L.gameRecs;
      h += '<div class="grid g3">' + S().gameRecCats.map(function (c) { return card(c.label, realNote(S().realGame[c.id]) + top10(R[c.id] || [], function (x) { return pidLink(x.pid, x.name) + ' ' + chip(x.tid) + ' <span class="dim">vs ' + F.teamAbbr(x.opp) + ', ' + F.seasonLabel(x.season) + (x.po ? ' playoffs' : '') + '</span>'; })); }).join('') +
        card('Most ' + (S().ui.scoreUnit || 'points') + ' by a team', realNote(S().realGame.team_pts) + top10(R.team_pts || [], function (x) { return chip(x.tid) + ' vs ' + chip(x.opp) + ' <span class="dim">' + x.score + ', ' + F.seasonLabel(x.season) + '</span>'; })) +
        card('Biggest margins', top10(R.margin || [], function (x) { return chip(x.tid) + ' vs ' + chip(x.opp) + ' <span class="dim">' + x.score + ', ' + F.seasonLabel(x.season) + '</span>'; })) + '</div>';
    } else {
      var seasons = []; L.teams.forEach(function (t) { t.seasons.forEach(function (x) { seasons.push(Object.assign({ tid: t.id }, x)); }); });
      function list(sorter, val) { return top10(seasons.slice().sort(sorter).slice(0, 10).map(function (x) { return Object.assign({}, x, { v: val(x) }); }), function (x) { return chip(x.tid, true) + ' <span class="dim">' + F.seasonLabel(x.season) + ', ' + F.recText(x) + '</span>'; }); }
      h += '<div class="grid g3">' + card('Best records', realNote(S().realTeam && S().realTeam.wins) + list(function (a, b) { return b.w - a.w || a.l - b.l; }, function (x) { return x.w; })) +
        card('Worst records', list(function (a, b) { return a.w - b.w; }, function (x) { return x.w; })) +
        card('Best scoring margin', list(function (a, b) { return (b.pf - b.pa) / Math.max(1, b.w + b.l) - (a.pf - a.pa) / Math.max(1, a.w + a.l); }, function (x) { return x.pf - x.pa; })) +
        card('Titles in this league', top10(L.teams.filter(function (t) { return t.titles; }).sort(function (a, b) { return b.titles - a.titles; }).map(function (t) { return { v: t.titles, tid: t.id }; }), function (x) { return chip(x.tid, true); })) + '</div>';
    }
    return h;
  };

  // ---------- Coaches & GMs ----------
  function staffRec(c) { return S().ui.winDrawLoss ? (c.w || 0) + '-' + (c.t || 0) + '-' + (c.l || 0) : (c.w || 0) + '-' + (c.l || 0); }
  function coachLink(c) { return c ? '<a href="#/coach/' + c.id + '">' + E(c.name) + '</a>' : '<span class="dim">Vacant</span>'; }
  V.coaches = function (args) {
    var L = F.L, tab = args[0] || 'staffs', St = F.Staff;
    var h = '<h1>' + (S().ui.winDrawLoss ? 'Managers &amp; directors' : (S().coachTitle === 'Manager' ? 'Managers' : 'Coaches') + ' &amp; GMs') + '</h1>' + tabs('#/coaches/', [['staffs', 'Current'], ['available', 'Available'], ['retired', 'Retired'], ['moves', 'Hirings & firings']], tab);
    if (tab === 'staffs') {
      h += card('', table(['Team', S().coachTitle, { t: 'Age', num: true }, { t: 'Since', num: true }, 'Record', { t: 'Titles', num: true }, S().gmTitle, { t: 'Since', num: true }], L.teams.map(function (t) {
        var c = St.get(t.hc) || {}, g = St.get(t.gm) || {};
        return [chip(t.id), coachLink(St.get(t.hc)) + ' <span class="dim">' + E(c.style || '') + '</span>', c.age, c.since, staffRec(c), c.champs || 0, coachLink(St.get(t.gm)), g.since];
      })), 'tight');
    } else if (tab === 'available') {
      var av = St.list(function (c) { return c.tid === -1 && (!c.ready || c.ready <= L.season + 1); }).sort(function (a, b) { return b.rating - a.rating; });
      h += card(av.length + ' available', table(['Name', 'Role', { t: 'Age', num: true }, { t: 'Rating', num: true }, 'Record', 'Last job'], av.map(function (c) { var j = c.career.filter(function (x) { return x.to != null; }).slice(-1)[0]; return [coachLink(c) + (c.exPid ? ' <span class="badge">ex-player</span>' : ''), St.roleName(c.role), c.age, c.rating, c.w + c.l ? staffRec(c) : '', j ? F.teamAbbr(j.tid) + ' (' + (j.how || 'left') + ' ' + j.to + ')' : '']; }), { tall: true }), 'tight');
    } else if (tab === 'retired') {
      var rt = St.list(function (c) { return c.tid === -3 && (c.w + c.l > 0 || c.real); }).sort(function (a, b) { return (b.retired || 0) - (a.retired || 0); });
      h += card('', table(['Name', 'Role', { t: 'Retired', num: true }, 'Record', { t: 'Titles', num: true }], rt.map(function (c) { return [coachLink(c), St.roleName(c.role), c.retired, staffRec(c), c.champs]; })), 'tight');
    } else h += card('', newsList(L.news.filter(function (n) { return n.type === 'coach' || n.type === 'front'; }).slice(-200).reverse()));
    return h;
  };
  V.coach = function (args) {
    var c = F.Staff.get(+args[0]); if (!c) return card('', 'Not found.');
    var ex = c.exPid && F.L.players[c.exPid];
    return '<div class="hero"><div><div class="muted">' + E(F.Staff.roleName(c.role)) + ' · ' + E(c.style || '') + '</div><div class="big">' + E(c.name) + '</div><div>' + (c.tid >= 0 ? chip(c.tid, true) : c.tid === -3 ? '<span class="badge">Retired</span>' : '<span class="badge warn">Available</span>') + '</div>' + (ex ? '<div class="muted">Former player: ' + plink(ex) + '</div>' : '') + '</div>' +
      '<div class="stat-tiles"><div class="tile"><div class="v">' + c.age + '</div><div class="k">Age</div></div><div class="tile"><div class="v">' + c.rating + '</div><div class="k">Rating</div></div><div class="tile"><div class="v">' + staffRec(c) + '</div><div class="k">Record</div></div><div class="tile"><div class="v">' + c.champs + '</div><div class="k">Titles</div></div></div></div>' +
      card('Career', table(['Team', 'Role', 'From', 'To', 'Ended'], c.career.slice().reverse().map(function (j) { return [chip(j.tid, true), F.Staff.roleName(j.role), j.from, j.to == null ? 'present' : j.to, j.how || '']; }), { sortable: false }), 'tight');
  };

  // ---------- History ----------
  V.history = function (args) {
    var L = F.L, tab = args[0] || 'seasons', h = '<h1>League History</h1>' + tabs('#/history/', [['seasons', 'Champions & awards'], ['allleague', 'All-league teams'], ['titles', 'Titles by team'], ['hof', 'Hall of Fame']], tab);
    if (tab === 'seasons') {
      var keys = {}; L.history.forEach(function (x) { Object.keys(x.awards).forEach(function (k) { keys[k] = 1; }); });
      var names = {}; S().awards.forEach(function (a) { names[a.key] = a.name; }); names.fmvp = S().finalsMvp || 'Finals MVP';
      h += card('', table(['Season', 'Champion', 'Runner-up'].concat(Object.keys(keys).map(function (k) { return names[k] || k; })), L.history.slice().reverse().map(function (x) {
        return [F.seasonLabel(x.season), chip(x.champ, true), x.runnerUp != null ? chip(x.runnerUp) : ''].concat(Object.keys(keys).map(function (k) { var a = x.awards[k]; return !a ? '' : a.pid ? pidLink(a.pid, a.name) + ' ' + chip(a.tid) : chip(a.tid); }));
      }), { sortable: false }), 'tight');
    } else if (tab === 'allleague') {
      L.history.slice().reverse().forEach(function (x) { if (!x.allLeague.length) return; h += card(F.seasonLabel(x.season), x.allLeague.map(function (five, i) { return '<div><b>' + E(S().allLeague.name(i)) + ':</b> ' + five.map(function (pid) { return pidLink(pid); }).join(', ') + '</div>'; }).join('')) + '<div style="height:12px"></div>'; });
    } else if (tab === 'titles') {
      h += card('', table(['Team', { t: 'Titles', num: true }, { t: 'Finals', num: true }, 'Seasons'], L.teams.slice().sort(function (a, b) { return b.titles - a.titles || b.confTitles - a.confTitles; }).map(function (t) { return [chip(t.id, true), t.titles, t.confTitles, t.seasons.length]; })), 'tight');
    } else {
      var hof = F.allPlayers().filter(function (p) { return p.hof; }).sort(function (a, b) { return a.hof - b.hof; });
      h += card('', table(['Player', 'Pos', 'Retired', 'Inducted', 'Honors'], hof.map(function (p) { return [plink(p, false), p.pos, p.ret, p.hofIn ? p.hof : 'eligible ' + p.hof, p.awards.length]; })), 'tight');
    }
    return h;
  };

  // ---------- Newsroom (Claude storylines) ----------
  function recapBtn(g) { return '<div class="row" style="margin-bottom:12px"><button class="small" data-act="storyGame" data-gid="' + g.id + '">✍ Write a recap with Claude</button></div>'; }
  function dealBtn(i) { return '<button class="small ghost" data-act="storyDeal" data-i="' + i + '" title="Write a reaction with Claude" aria-label="Write a reaction with Claude">✍</button>'; }
  function storyMeta(s) { return E(F.seasonLabel(s.season)) + ' · ' + E(s.when) + ' · ' + E(s.kind); }
  function storyCard(st, open) {
    var T = F.Story, stale = T.isStale(st), body;
    var status = st.status === 'done' ? '' : stale ? '<span class="badge bad">interrupted</span>' : st.status === 'error' ? '<span class="badge bad">failed</span>' : st.status === 'writing' ? '<span class="badge good">writing…</span>' : '<span class="badge">queued</span>';
    var meta = storyMeta(st) + (st.cost ? ' · ~$' + st.cost.toFixed(3) : '');
    if (st.status === 'done') body = '<div class="story-body">' + T.render(st.text) + '</div>';
    else if (st.status === 'error' || stale) body = '<div class="bad" style="margin:8px 0">' + E(st.error || 'This story was interrupted before it finished.') + '</div>' + (st.prompt ? '<button class="small" data-act="storyRetry" data-id="' + st.id + '">Try again</button>' : '');
    else if (st.status === 'writing') body = '<div class="story-body" id="storyLive' + st.id + '">' + (st.text ? T.render(st.text) : '<span class="dim">Claude is writing…</span>') + '</div>';
    else body = '<div class="dim">Waiting for the stories ahead of it…</div>';
    var foot = '<div class="row story-foot">' + (st.tids || []).slice(0, 8).map(function (t) { return chip(t); }).join(' ') + '<span style="flex:1"></span><button class="small ghost" data-act="storyDel" data-id="' + st.id + '" title="Delete story" aria-label="Delete story">✕</button></div>';
    if (!open && st.status === 'done') return '<details class="card story"><summary><span class="story-title">' + E(st.title) + '</span><span class="dim story-meta">' + meta + '</span></summary>' + body + foot + '</details>';
    return '<div class="card story" id="story' + st.id + '"><div class="story-title big">' + E(st.title || st.label) + ' ' + status + '</div><div class="dim story-meta">' + meta + '</div>' + body + foot + '</div>';
  }
  V.newsroom = function (args) {
    var L = F.L, T = F.Story, cfg = T.cfg, list = (L.stories || []).slice().reverse(), soccer = !!S().draft.none;
    var focus = list.some(function (s) { return s.id === +args[0]; }) ? +args[0] : null;
    var h = '<h1>Newsroom <span class="muted" style="font-size:14px;font-weight:400">· stories written by ' + T.MODEL_NAME + '</span></h1>';
    if (!T.ready()) {
      return h + card('Turn on Claude storylines', '<p>Claude can write weekly columns, ' + (soccer ? 'Champions League stories, transfer window verdicts, transfer reactions and match reports' : 'playoff and finals stories, free agency and draft grades, training camp reports, trade reactions and game recaps') + ', with press-conference quotes. Stories use only what happened in your league.</p>' +
        '<p class="muted">This needs your own Claude API key from the Claude Console (console.anthropic.com → API keys). One key covers every sport in Front Office. It is stored only in this browser and sent only to the Claude API, never into save files or exports. Each story costs roughly 2–5 cents with ' + T.MODEL_NAME + '.</p>' +
        '<div class="row"><input type="password" id="storyKey" placeholder="sk-ant-..." style="width:340px;max-width:100%" autocomplete="off" aria-label="Claude API key"> <button class="primary" data-act="storyKeySave">Save key</button></div>') +
        (list.length ? '<div style="height:16px"></div>' + list.map(function (s) { return storyCard(s, s.id === focus); }).join('') : '');
    }
    var pend = T.pending();
    h += '<div class="grid g2"><div>' + card('Assign a story', '<div class="row">' + T.assignments().map(function (a) { return '<button data-act="storyAssign" data-k="' + a.id + '">' + E(a.label) + '</button>'; }).join('') + '</div>' +
      '<p class="muted" style="margin-bottom:0">' + (soccer ? 'Match reports: open any match. Transfer reactions: use ✍ on the Transfers page.' : 'Game recaps: open any box score. Trade reactions: use ✍ in the Trade Log.') + (cfg.auto ? ' New stories are also written automatically each time you advance one step (not during Sim ahead).' : '') + '</p>') +
      '</div><div>' + card('Settings', '<div class="kv"><div>Write automatically after each step</div><div><input type="checkbox" id="storyAuto"' + (cfg.auto ? ' checked' : '') + '></div>' +
        '<div>Story length</div><div><select id="storyLen">' + Object.keys(T.LENGTHS).map(function (k) { return '<option value="' + k + '"' + (cfg.length === k ? ' selected' : '') + '>' + k + ' (' + T.LENGTHS[k] + ')</option>'; }).join('') + '</select></div>' +
        '<div>API key</div><div class="mono">••••' + E(cfg.apiKey.slice(-4)) + ' <button class="small" data-act="storyTest">Test</button> <button class="small danger" data-act="storyKeyClear">Remove</button></div>' +
        '<div>Spent in this league</div><div>~$' + (L.storyCost || 0).toFixed(2) + '</div></div>' +
        '<div class="row" style="margin-top:10px"><button data-act="storySettings">Apply</button>' + (pend ? '<span class="muted">' + pend + ' stor' + (pend > 1 ? 'ies' : 'y') + ' in progress</span>' : '') + '</div><p class="muted" style="margin:10px 0 0">These settings and the key apply to every sport.</p>') + '</div></div><div style="height:16px"></div>';
    if (!list.length) h += card('', '<div class="empty">No stories yet. Advance the calendar one step, or assign a story above.</div>');
    return h + list.map(function (st, i) { return storyCard(st, st.id === focus || (!focus && i < 2) || st.status !== 'done'); }).join('');
  };
  V.after_newsroom = function (args) { var el = args[0] && $('#story' + args[0]); if (el) el.scrollIntoView({ block: 'start' }); };
  function storyBadge() {
    var b = $('#navStory'), n = F.Story.pending(); if (!b) return;
    b.textContent = n ? '✍ ' + n : ''; b.style.display = n ? '' : 'none';
  }
  function hookStories() {
    var timer = null;
    F.Story.onChange = function () {
      storyBadge();
      var page = location.hash.replace(/^#\/?/, '').split('/')[0] || 'home';
      if ((page === 'newsroom' || page === 'home') && !busy && F.L) route(true);
    };
    F.Story.onText = function (st) {
      if (timer) return;
      timer = setTimeout(function () { timer = null; var el = $('#storyLive' + st.id); if (el && st.status === 'writing') el.innerHTML = F.Story.render(st.text) + '<span class="caret">▍</span>'; }, 80);
    };
  }
  function openStory(make) {
    if (!F.Story.ready()) { toast('Add your Claude API key in the Newsroom first.'); return; }
    var st = make(), to = st && '#/newsroom/' + st.id;
    if (!st) toast('Nothing to write about there yet.'); else if (location.hash === to) route(true); else location.hash = to;
  }

  // ---------- Events ----------
  var ACT = {
    storyKeySave: function () {
      var v = ($('#storyKey').value || '').trim();
      if (!/^sk-ant-/.test(v)) { toast('<span class="bad">That doesn\'t look like a Claude API key</span> (they start with sk-ant-).'); return; }
      F.Story.cfg.apiKey = v; F.Story.saveCfg(); toast('Key saved. Testing it…'); route(true); ACT.storyTest();
    },
    storyKeyClear: function () { if (!confirm('Remove the API key from this browser? This turns off the Newsroom in every sport.')) return; F.Story.cfg.apiKey = ''; F.Story.saveCfg(); route(true); },
    storyTest: function () { F.Story.test().then(function (r) { toast('<span class="good">Claude API works.</span> Reply: ' + E(r)); }).catch(function (e) { toast('<span class="bad">Claude API test failed:</span> ' + E(e.message)); }); },
    storySettings: function () { var c = F.Story.cfg; c.auto = $('#storyAuto').checked; c.length = $('#storyLen').value; F.Story.saveCfg(); toast('Newsroom settings saved.'); route(true); },
    storyAssign: function (el) { openStory(function () { return F.Story.assign(el.getAttribute('data-k')); }); },
    storyGame: function (el) { openStory(function () { return F.Story.gameRecap(+el.getAttribute('data-gid')); }); },
    storyDeal: function (el) { openStory(function () { return F.Story.dealReaction(+el.getAttribute('data-i')); }); },
    storyRetry: function (el) { F.Story.retry(+el.getAttribute('data-id')); route(true); },
    storyDel: function (el) { if (!confirm('Delete this story?')) return; F.Story.remove(+el.getAttribute('data-id')); autosave(); route(true); },
    advance: function () { U.run(null, 1); },
    day: function () { U.run(null, 1, 'day'); },
    'draft-pick': function () { U.run(null, 1, 'pick'); },
    'draft-all': function () { U.run(null, 1, 'all'); },
    quicksave: function () { quickSave(); },
    saveas: function () { F.L.slotId = null; quickSave(); },
    export: function () { F.Save.exportFile(); },
    newLeague: function () {
      var name = ($('#newName') || {}).value, seed = ($('#newSeed') || {}).value;
      overlay(true, 'Building the league…');
      setTimeout(function () {
        try { F.newLeague({ name: name, seed: seed }); F.L.slotId = null; quickSave(true); toast('New league ready. It will autosave as you play.'); } catch (e) { console.error(e); toast('<span class="bad">' + E(e.message) + '</span>'); }
        overlay(false); renderTop(); location.hash = '#/'; route(true);
      }, 30);
    },
    load: function (el) { F.Save.load(el.getAttribute('data-id')).then(function () { toast('Loaded.'); renderTop(); location.hash = '#/'; route(true); }).catch(function (e) { toast('<span class="bad">' + E(e.message) + '</span>'); }); },
    del: function (el) { if (!confirm('Delete this saved league? This cannot be undone.')) return; F.Save.remove(el.getAttribute('data-id')).then(function () { renderSlots(); }); },
    applySettings: function () {
      var L = F.L; L.settings.injuries = $('#setInj').checked; L.settings.tradeFreq = +$('#setTrade').value; if ($('#setLot')) L.settings.lottery = $('#setLot').checked;
      U.settings.autosave = $('#setAuto').checked; saveUI(); toast('Settings applied.'); renderTop();
    },
    filter: function () { U.filters = { q: $('#fq').value, pos: $('#fpos').value, status: $('#fst').value }; route(true); }
  };
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-act]');
    if (a) { e.preventDefault(); var f = ACT[a.getAttribute('data-act')]; if (f) f(a); return; }
    var gc = e.target.closest('[data-game]');
    if (gc && !e.target.closest('a')) { location.hash = '#/game/' + gc.getAttribute('data-game'); return; }
    if (e.target.closest('[data-menu]')) { document.body.classList.toggle('nav-open'); return; }
    if (e.target.id === 'backBtn') { U.back(); return; }
    var th = e.target.closest('table.sortable th');
    if (th) {
      var tb = th.closest('table'), idx = Array.prototype.indexOf.call(th.parentNode.children, th), body = tb.tBodies[0];
      var rows = Array.prototype.slice.call(body.rows), dir = th.getAttribute('data-dir') === 'desc' ? 'asc' : 'desc';
      th.parentNode.querySelectorAll('th').forEach(function (x) { x.removeAttribute('data-dir'); }); th.setAttribute('data-dir', dir);
      function val(r) { var c = r.cells[idx]; if (!c) return ''; var dv = c.querySelector('[data-v]'); var t = dv ? dv.getAttribute('data-v') : c.textContent.replace(/[$,%M]/g, '').trim(); var n = parseFloat(t); return isNaN(n) ? t.toLowerCase() : n; }
      rows.sort(function (a, b) { var x = val(a), y = val(b); var c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y)); return dir === 'desc' ? -c : c; });
      rows.forEach(function (r) { body.appendChild(r); });
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target.id !== 'simTo' || !e.target.value) return;
    var v = e.target.value; e.target.value = '';
    if (v === 'y3' || v === 'y10') { var n = v === 'y3' ? 3 : 10, s0 = F.L.season; U.run(function (L) { return L.season >= s0 + n && L.phase === 'preseason'; }, n * 60); return; }
    U.run(SIMS[v].until, 40);
  });
  window.addEventListener('hashchange', function () { route(false); });
  document.addEventListener('keydown', function (e) { if (e.target.tagName === 'INPUT' && e.key === 'Enter' && e.target.id === 'fq') ACT.filter(); });

  // ---------- Boot ----------
  // Helpers for sports that supply their own pages (S.ui.views).
  U.h = { card: card, table: table, tabs: tabs, chip: chip, plink: plink, pidLink: pidLink, coachLink: coachLink, ovr: ovr, newsList: newsList, gamesGrid: gamesGrid, team: team, esc: E, seasonStats: seasonStats, contractText: contractText, top10: top10, realNote: realNote, recapBtn: recapBtn, dealBtn: dealBtn };
  U.start = function () {
    if (S().ui.views) Object.assign(V, S().ui.views(U.h));
    document.title = 'Front Office — ' + S().name;
    var nav = [['home', 'Dashboard'], ['standings', 'Standings'], ['schedule', 'Schedule & Scores'], ['playoffs', 'Playoffs'], ['teams', 'Teams'], ['power', 'Power Rankings'], ['leaders', 'Stat Leaders'], ['players', 'Player Search'], ['freeagents', 'Free Agents'], ['news', 'News & Transactions'], ['newsroom', 'Newsroom'], ['trades', 'Trade Log'], ['draft', 'Draft'], ['records', 'Records'], ['coaches', 'Coaches & GMs'], ['history', 'League History'], ['saves', 'Saves & Settings']];
    if (S().ui.nav) nav = S().ui.nav(nav);
    UX.init({
      L: function () { return F.L; }, route: function () { route(true); }, toast: toast, newsList: newsList, phaseText: function () { return F.L ? (F.L.phase === 'preseason' || F.L.phase === 'regular' ? '' : F.seasonLabel(F.L.season) + ' ') + phaseText().split(' · ').slice(0, 2).join(' · ') : ''; },
      teams: function () { return F.L.teams.map(function (t) { return { id: t.id, name: F.teamName(t.id), abbr: t.abbr, colors: t.colors, group: S().ui.teamGroup ? S().ui.teamGroup(t) : (t.conf + (t.div ? ' ' + t.div : '')) }; }); },
      players: F.allPlayers, teamName: F.teamName, teamAbbr: F.teamAbbr, pages: function () { return nav; }, seasonLabel: F.seasonLabel,
      games: function (tid) { return F.L.schedule.filter(function (g) { return g.played && (g.home === tid || g.away === tid); }); },
      changed: autosave, winDrawLoss: !!S().ui.winDrawLoss,
      advance: function () { if (!busy) ACT.advance(); }
    });
    $('#nav').innerHTML = nav.map(function (x) { return '<a href="#/' + (x[0] === 'home' ? '' : x[0]) + '" data-nav="' + x[0] + '">' + E(x[1]) + (x[0] === 'newsroom' ? '<span class="badge" id="navStory" style="display:none"></span>' : '') + '</a>'; }).join('');
    hookStories();
    $('#brandSub').textContent = S().name;
    $('#sportSel').innerHTML = U.SPORTS.filter(function (x) { return U.available.indexOf(x.id) >= 0; }).map(function (x) { return '<option value="' + x.href + '"' + (x.id === S().id ? ' selected' : '') + '>' + x.name + '</option>'; }).join('');
    $('#sportSel').onchange = function () { location.href = this.value; };
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignore */ }
    var last = F.Save.lastId();
    if (last) $('#view').innerHTML = '<div class="empty">Loading your league…</div>';
    (last ? F.Save.load(last).catch(function () { return null; }) : Promise.resolve(null)).then(function () { renderTop(); route(true); });
  };
})(this.FO = this.FO || {});

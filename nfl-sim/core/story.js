// Claude-written storylines for every sport on the shared engine: weekly columns, trade and transfer reactions, playoff and
// Champions League stories, offseason notebooks and game recaps. Facts come from the league (F.L); wording comes from the
// sport definition (F.S.story). Calls the Claude API from the browser with the user's own key, which lives in localStorage
// under the same name the NFL app uses, so one key covers every sport. The key never goes on F.L: that object is the save file.
(function (F) {
  'use strict';
  var T = F.Story = {};
  var SDK_URL = 'https://esm.sh/@anthropic-ai/sdk@1.21.0';
  var MODEL = 'claude-opus-5-5';
  var PRICE_IN = 4 / 1e6, PRICE_OUT = 20 / 1e6; // Claude Opus 5.5, USD per token
  var CFG_KEY = 'nflsim:claude';

  T.LENGTHS = { short: 'about 250 words', medium: 'about 450 words', long: 'about 800 words' };
  T.MODEL_NAME = 'Claude Opus 5.5';
  T.cfg = { apiKey: '', auto: true, length: 'medium' };
  try { Object.assign(T.cfg, JSON.parse(localStorage.getItem(CFG_KEY) || '{}')); } catch (e) { /* ignore */ }
  T.saveCfg = function () { try { localStorage.setItem(CFG_KEY, JSON.stringify(T.cfg)); } catch (e) { /* ignore */ } };
  T.ready = function () { return !!T.cfg.apiKey; };

  // ---------- Wording ----------
  // Defaults suit a North American league. A sport overrides any of these in S.story; {words} are filled in per story.
  var ASK = {
    preview: 'Write a season preview column as the {season} season begins. Cover the title favorites, a couple of sleepers, teams under pressure, a {coach} or two on the hot seat, and bold predictions for the season.',
    weekly: 'Write the weekly column for {dates}. Lead with the biggest story of the week, then work through the other key results, standout performances, injuries and any trades.',
    weeklyEnd: ' Close with a short postgame quote or two from a {coach} or player involved in the week\'s top game.',
    race: ' The playoff race is heating up: say who is in, who is out, and who is on the bubble.',
    deadline: ' The trade deadline fell this week: grade the deadline moves.',
    wrap: 'The regular season is over. Write the column that closes it: how the races finished, who got in, who just missed, the season\'s best players, and a look at the first playoff matchups.',
    round: 'Write the {round} recap: each series, how it was won, the players who decided it, and a look ahead to the next round. Include a short postgame quote from the {coach} or star of the most dramatic series.',
    finals: 'Write the {round} story: how the title was won, the turning points, and what it means for the franchise. Include a short postgame press conference with the winning {coach} and the {mvp} winner. Then wrap up the season\'s awards and any {coach} or front-office changes in the news.',
    notebook: 'Write an offseason notebook: retirements (give the biggest names a proper send-off), {coach} and front-office changes, and a first look at the draft, including who picks early and which prospects lead the class.',
    draft: 'Write draft analysis for {rounds} of the {year} draft: the headline picks, the best values, the biggest reaches, and short grades for the teams that stood out. A pick taken well before its pre-draft board rank is a reach; well after is a steal.',
    faOpen: 'Free agency has just opened. Write a column on the first day: who stayed, who walked, the biggest early signings, and the best players still available with the teams most likely to chase them given their needs and spending room.',
    fa: 'Write a free agency column covering this wave ({day}): the biggest signings, who overpaid, who found value, and the teams that won and lost the period so far. Include a quote from one of the biggest signings at his introductory press conference.',
    camp: 'Training camp has opened for the {season} season. Write a camp report: breakout players, veterans who have lost a step, late signings, and which teams look improved. Include one quote from a {coach} about a player who is turning heads.',
    offseason: 'Write an offseason notebook that pulls the summer together so far: the moves that matter most, the teams setting up for a run, the teams bracing for a rebuild, and the questions still open.',
    power: 'Write a power rankings column covering the {n} teams listed, one bullet each with a one- or two-sentence comment. Use the order given unless the records strongly argue otherwise.',
    recap: 'Write a game recap with a short postgame press conference (a few quotes from each {coach} and the game\'s star).',
    trade: 'Write a trade reaction piece: grade both sides, explain each team\'s thinking, and include a quote from the {exec} on each side. Pick labels like "2028 1st (LAC)" mean the original owner\'s first-round pick that year.'
  };
  function W() {
    var S = F.S, w = S.story || {};
    return Object.assign({ beat: S.short, began: 'with real rosters', after: 'the start of the league', notes: [], close: 1, coach: S.coachTitle.toLowerCase(), exec: S.gmTitle.toLowerCase(), game: 'game', wrapLabel: 'Regular season wrap-up' }, w, { ask: Object.assign({}, ASK, w.ask) });
  }
  function ask(key, o) {
    var w = W(), v = Object.assign({ coach: w.coach, exec: w.exec, season: F.seasonLabel(F.L.season), mvp: F.S.finalsMvp || 'finals MVP' }, o);
    return w.ask[key].replace(/\{(\w+)\}/g, function (m, k) { return v[k] == null ? m : v[k]; });
  }
  T.system = function () {
    var w = W();
    return [
      'You are the lead ' + w.beat + ' writer for The Front Office Wire, the news outlet inside a fictional ' + w.beat + ' simulation that began ' + w.began + '. Everything from ' + w.after + ' on is simulated: you cover what happened in this simulation, not the real world.',
      '',
      'Rules:',
      '- Facts (scores, stats, standings, transactions, contracts, awards, injuries) come only from the data in the request. Never invent a result, stat, signing, trade or injury, and do not bring in real-world events after the simulation began.',
      '- Add what a great columnist adds: analysis, stakes, context from the data, opinions, predictions, and short quotes from the players, coaches and executives named in the data. Keep quotes plausible and in character, about the sport only, and never embarrassing, offensive or scandalous.',
      '- Ratings in the data (OVR = current ability, POT = ceiling, on a 40-99 scale, also shown as a bare number in brackets after a name) are for your judgment only. Never print the numbers or the words OVR or POT; describe ability the way a scout would.',
      '- Be specific and vivid. Lead with the biggest story. No filler, no stacked cliches, no hedging about the data.'
    ].concat(w.notes.map(function (n) { return '- ' + n; }), [
      '',
      'Format: line 1 is the headline, starting with "# ". Line 2 is a one-sentence subhead wrapped in single asterisks. Then the article in short paragraphs separated by blank lines. You may use **bold** for a name that leads a section, "- " bullets for lists such as grades, and "> " for a quote set apart. No other markdown and no tables.'
    ]).join('\n');
  };

  // ---------- Claude client ----------
  var sdkP = null, client = null, clientKey = null;
  function getClient() {
    if (!sdkP) sdkP = import(SDK_URL).catch(function (e) { sdkP = null; throw new Error('Could not load the Anthropic SDK (are you online?): ' + e.message); });
    return sdkP.then(function (mod) {
      var Anthropic = mod.default;
      if (!client || clientKey !== T.cfg.apiKey) {
        client = new Anthropic({ apiKey: T.cfg.apiKey, dangerouslyAllowBrowser: true });
        clientKey = T.cfg.apiKey;
      }
      return { client: client, Anthropic: Anthropic };
    });
  }
  function friendlyError(e, Anthropic) {
    if (Anthropic) {
      if (e instanceof Anthropic.AuthenticationError) return 'The API key was rejected. Check it in Newsroom settings.';
      if (e instanceof Anthropic.PermissionDeniedError) return 'This API key does not have access to ' + T.MODEL_NAME + '.';
      if (e instanceof Anthropic.RateLimitError) return 'Rate limited by the API. Try again in a minute.';
      if (e instanceof Anthropic.APIConnectionError) return 'Could not reach the Claude API (network problem).';
      if (e instanceof Anthropic.APIError) return 'API error' + (e.status ? ' ' + e.status : '') + ': ' + e.message;
    }
    return e && e.message ? e.message : String(e);
  }

  // ---------- Queue ----------
  var queue = [], running = false, current = null;
  T.onChange = null; // (story) => void, set by the UI when status changes
  T.onText = null;   // (story) => void, set by the UI while text streams in
  function changed(st) { if (T.onChange) try { T.onChange(st); } catch (e) { console.error(e); } }
  T.pending = function () { return queue.length + (running ? 1 : 0); };

  // A built story is { kind, label, prompt, tids }.
  function add(s) {
    if (!s) return null;
    var L = F.L, at = F.stamp();
    L.stories = L.stories || [];
    L.storySeq = L.storySeq || 1;
    var st = { id: L.storySeq++, season: at.season, when: at.when, kind: s.kind, label: s.label, prompt: s.prompt, tids: uniq(s.tids || []).slice(0, 12), status: 'queued', title: '', text: '', created: Date.now() };
    L.stories.push(st);
    if (L.stories.length > 400) L.stories.splice(0, L.stories.length - 400);
    queue.push({ story: st, L: L });
    changed(st);
    pump();
    return st;
  }
  T.retry = function (id) {
    var L = F.L, st = (L.stories || []).find(function (x) { return x.id === id; });
    if (!st || !st.prompt || queue.some(function (j) { return j.story === st; }) || current === st) return;
    st.status = 'queued'; st.error = ''; st.text = '';
    queue.push({ story: st, L: L });
    changed(st); pump();
  };
  T.remove = function (id) {
    var L = F.L;
    queue = queue.filter(function (j) { return j.story.id !== id || j.L !== L; });
    L.stories = (L.stories || []).filter(function (x) { return x.id !== id; });
    changed(null);
  };
  // Stories left 'queued' or 'writing' in a loaded save were interrupted.
  T.isStale = function (st) {
    if (st.status !== 'queued' && st.status !== 'writing') return false;
    return !queue.some(function (j) { return j.story === st; }) && current !== st;
  };
  async function pump() {
    if (running) return;
    running = true;
    try {
      while (queue.length) {
        var job = queue.shift();
        if (job.L !== F.L) continue; // league was switched; drop it
        current = job.story;
        await write(job.story, job.L);
        current = null;
        if (job.L === F.L && F.UI && F.UI.storySaved) F.UI.storySaved();
      }
    } finally { running = false; current = null; changed(null); }
  }
  async function write(st, L) {
    st.status = 'writing'; st.text = ''; st.error = '';
    changed(st);
    var Anthropic = null;
    try {
      var c = await getClient();
      Anthropic = c.Anthropic;
      var stream = c.client.beta.messages.stream({
        model: MODEL,
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'low' },
        system: T.system(),
        messages: [{ role: 'user', content: st.prompt }]
      });
      for await (const event of stream) {
        if (event.type === 'content_block_start' && event.content_block.type === 'fallback') st.text = '';
        else if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          st.text += event.delta.text;
          if (T.onText) T.onText(st);
        }
      }
      var msg = await stream.finalMessage();
      if (msg.stop_reason === 'refusal') throw new Error('Claude declined to write this one.');
      // Use only the text written after the last fallback switch (if a fallback model took over).
      var blocks = msg.content, start = 0;
      blocks.forEach(function (b, i) { if (b.type === 'fallback') start = i + 1; });
      var text = blocks.slice(start).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('').trim();
      if (!text) throw new Error('Claude returned no text.');
      var lines = text.split('\n');
      if (/^#\s+/.test(lines[0])) { st.title = lines[0].replace(/^#+\s+/, '').trim(); lines.shift(); }
      st.text = lines.join('\n').trim();
      if (!st.title) st.title = st.label;
      var u = msg.usage || {};
      st.cost = (u.input_tokens || 0) * PRICE_IN + (u.output_tokens || 0) * PRICE_OUT;
      L.storyCost = (L.storyCost || 0) + st.cost;
      st.status = 'done';
      delete st.prompt;
    } catch (e) {
      console.error(e);
      st.status = 'error';
      st.error = friendlyError(e, Anthropic);
    }
    changed(st);
  }
  // Quick check that the key works (costs a fraction of a cent).
  T.test = async function () {
    var c = await getClient();
    try {
      var msg = await c.client.beta.messages.create({
        model: MODEL, max_tokens: 1024,
        betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
        output_config: { effort: 'low' },
        messages: [{ role: 'user', content: 'Reply with the single word: Ready' }]
      });
      return msg.content.filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('').trim() || 'OK';
    } catch (e) { throw new Error(friendlyError(e, c.Anthropic)); }
  };

  // ---------- Fact builders ----------
  function uniq(a) { return a.filter(function (x, i) { return x != null && x >= 0 && a.indexOf(x) === i; }); }
  function plain(v) { return String(v == null ? '' : v).replace(/<[^>]*>/g, ''); }
  function part(title, body) { return body ? '\n\n' + title + ':\n' + body : ''; }
  function ovrOf(text) { var m = /\((\d\d) OVR/.exec(text); return m ? +m[1] : 0; }
  function uiOf() { return F.S.ui || {}; }
  function header(kind) {
    var L = F.L;
    return 'League: ' + L.name + '. Season ' + F.seasonLabel(L.season) + ', ' + F.stamp().when + '. Story type: ' + kind + '. Length: ' + T.LENGTHS[T.cfg.length || 'medium'] + '.\n' +
      (L.fav != null && L.teams[L.fav] ? 'The reader follows ' + F.teamName(L.fav) + ': make sure any news about them is covered.\n' : '');
  }
  var MODE = { contend: 'contending', middle: 'in the middle', rebuild: 'rebuilding' };
  function teamLine(tid, st) {
    var L = F.L, t = L.teams[tid], w = W(), hc = F.Staff.get(t.hc), gm = F.Staff.get(t.gm), r = st && st[tid], last = t.seasons[t.seasons.length - 1];
    var now = w.place ? w.place(tid, st) : r && r.gp ? F.recText(r) : last ? 'last season ' + F.recText(last) + ', ' + last.result.toLowerCase() : '';
    return F.teamName(tid) + ' (' + [t.abbr, now, hc ? w.coach + ' ' + hc.name : '', gm ? w.exec + ' ' + gm.name : '', w.place ? '' : MODE[t.strategy] || ''].filter(Boolean).join('; ') + ')';
  }
  function standingsBlock(st) {
    var S = F.S, L = F.L, w = W(), out = [];
    if (w.standings) return w.standings(st);
    S.playoffs.confs.forEach(function (c) {
      L.teams.filter(function (t) { return t.conf === c; }).map(function (t) { return t.div; }).filter(function (d, i, a) { return a.indexOf(d) === i; }).forEach(function (d) {
        out.push(c + ' ' + d + ': ' + F.sortTeams(F.divTeams(c, d), st).map(function (tid) { var r = st[tid]; return F.teamAbbr(tid) + ' ' + F.recText(r) + (r.pts != null ? ', ' + r.pts + ' pts' : '') + (r.streak ? ' (' + r.streak + ')' : ''); }).join('; '));
      });
    });
    if (L.phase === 'regular' && L.day > L.lastRegDay / 2) S.playoffs.confs.forEach(function (c) {
      out.push('If the playoffs began today, ' + c + ': ' + F.playoffSeeds(c, st).map(function (tid, i) { return (S.playoffs.seedLabel ? S.playoffs.seedLabel(i + 1) : i + 1) + ' ' + F.teamAbbr(tid); }).join(', ') + (S.playoffs.playIn ? ' (7-10 go to the play-in)' : ''));
    });
    return out.join('\n');
  }
  function otText(g) {
    if (!g.ot && !g.so) return '';
    var u = uiOf(); return ' (' + (u.otText ? u.otText(g) : g.so ? 'SO' : (g.ot > 1 ? g.ot : '') + (u.periodName || 'OT')) + ')';
  }
  function gameLine(g, bare) {
    var L = F.L, w = W();
    var s = w.homeFirst ? F.teamName(g.home) + ' ' + g.hs + '-' + g.as + ' ' + F.teamName(g.away) : F.teamAbbr(g.away) + ' ' + g.as + (g.neutral ? ' vs ' : ' at ') + F.teamAbbr(g.home) + ' ' + g.hs;
    s += otText(g) + (g.so && g.sw != null ? ', ' + F.teamName(g.sw) + ' win on penalties' : '');
    if (bare) return s;
    var lead = (g.lead || []).map(function (x) { var p = L.players[x.pid]; return p ? p.name + ' (' + F.teamAbbr(x.tid) + ') ' + x.t : ''; }).filter(Boolean).join('; ');
    return (w.tag ? '[' + w.tag(g) + '] ' : '') + s + (lead ? ' | ' + lead : '');
  }
  // Everything the league still knows about one game: score, line score or timeline, and the box-score leaders.
  function gameDetail(g) {
    var S = F.S, L = F.L, w = W(), u = uiOf(), box = L.boxes[g.id], out = [gameLine(g)];
    if (w.detail) out = out.concat(w.detail(g) || []);
    if (box) [g.away, g.home].forEach(function (tid) {
      var rows = Object.keys(box).filter(function (k) { return box[k].tid === tid; }).map(function (k) { return box[k]; });
      (u.boxGroups || [{ t: '', filter: function () { return true; }, cols: w.boxCols || u.boxCols || [] }]).forEach(function (grp) {
        var rr = rows.filter(grp.filter).sort(function (a, b) { return S.perfScore(b) - S.perfScore(a); }).slice(0, 9);
        if (rr.length) out.push(F.teamAbbr(tid) + (grp.t ? ' ' + grp.t : '') + ' [' + grp.cols.map(function (c) { return c.t; }).join(', ') + ']: ' + rr.map(function (b) { return b.name + ' (' + b.pos + ') ' + grp.cols.map(function (c) { return plain(c.f(b)) || '-'; }).join(', '); }).join('; '));
      });
    });
    return out.join('\n');
  }
  // Records as they stood once this game was over, so a recap of an old game reads right.
  function recordsAfter(g) {
    var st = {}; [g.home, g.away].forEach(function (t) { st[t] = { gp: 0, w: 0, l: 0, otl: 0, t: 0 }; });
    F.L.schedule.forEach(function (x) {
      if (!x.played || x.type !== 'reg' || x.day > g.day) return;
      [[x.home, x.hs, x.as], [x.away, x.as, x.hs]].forEach(function (z) { var r = st[z[0]]; if (!r) return; r.gp++; if (z[1] > z[2]) r.w++; else if (z[1] === z[2]) r.t++; else if (F.S.otLoss && (x.ot || x.so)) r.otl++; else r.l++; });
    });
    return st;
  }
  // The games worth writing about: strong teams, close finishes, extra time, upsets and the followed team.
  function rankGames(games) {
    var S = F.S, L = F.L, w = W(), pos = {}, n = L.teams.length;
    F.powerRank().forEach(function (x, i) { pos[x.tid] = i; });
    function score(g) {
      var m = g.hs - g.as, v = 4 - (pos[g.home] + pos[g.away]) / n * 2;
      if (Math.abs(m) <= w.close) v += 1;
      if (g.ot || g.so) v += 0.8;
      if (g.line != null && m) { var p = S.lineType === 'spread' ? 1 / (1 + Math.exp(-g.line / S.lineSd * 1.7)) : g.line; v += Math.max(0, 0.5 - (m > 0 ? p : 1 - p)) * 6; }
      if (g.home === L.fav || g.away === L.fav) v += 4;
      return v + (w.gameWeight ? w.gameWeight(g) : 0);
    }
    return games.map(function (g) { return { g: g, v: score(g) }; }).sort(function (a, b) { return b.v - a.v; }).map(function (x) { return x.g; });
  }
  // Best players over a set of games, with their combined line.
  function performers(games, n) {
    var S = F.S, w = W(), by = {};
    games.forEach(function (g) {
      var box = F.L.boxes[g.id];
      for (var pid in box) {
        var b = box[pid], a = by[pid] || (by[pid] = { name: b.name, pos: b.pos, tid: b.tid, score: 0 });
        for (var k in b) if (typeof b[k] === 'number' && k !== 'tid') a[k] = (a[k] || 0) + b[k];
        a.score += S.perfScore(b) || 0;
      }
    });
    return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return w.weekScore ? w.weekScore(b) - w.weekScore(a) : b.score - a.score; }).slice(0, n)
      .map(function (a) { return a.name + ' (' + a.pos + ', ' + F.teamAbbr(a.tid) + '): ' + S.statLine(a) + (w.game === 'match' ? '' : ' in ' + a.gp + (a.gp === 1 ? ' game' : ' games')); }).join('\n');
  }
  function leadersBlock() {
    var L = F.L, st = F.standings(), ps = F.allPlayers();
    return (uiOf().dashLeaders || []).map(function (c) {
      var rows = [];
      ps.forEach(function (p) {
        var s = p.stats[String(L.season)]; if (!s || !s.gp || s.gp < Math.max(1, (st[s.tid] ? st[s.tid].gp : 0) * (c.minGp != null ? c.minGp : 0.6)) || (c.filter && !c.filter(p, s))) return;
        rows.push({ p: p, s: s, v: c.f(s) });
      });
      return rows.length ? c.t + ': ' + rows.sort(function (a, b) { return b.v - a.v; }).slice(0, 4).map(function (x) { return x.p.name + ' (' + F.teamAbbr(x.s.tid) + ') ' + (c.fmt ? c.fmt(x.v) : x.v.toFixed(c.d == null ? 1 : c.d)); }).join(', ') : '';
    }).filter(Boolean).join('\n');
  }
  var NEWS_PRIORITY = ['champ', 'record', 'coach', 'front', 'award', 'promo', 'retire', 'trade', 'transfer', 'extend', 'resign', 'sign', 'perf', 'injury', 'draft', 'player', 'release', 'league', 'news'];
  var NEWS_CAP = { sign: 40, resign: 25, extend: 20, injury: 18, release: 10, player: 20, perf: 14, draft: 20, retire: 25, award: 34, coach: 40, transfer: 30, trade: 30 };
  // Series and tie results ('game') are built from the bracket instead, and deals from the trade log.
  function newsBlock(items, skip) {
    var groups = {}, out = [];
    items.forEach(function (n) { if (n.type !== 'game' && (skip || []).indexOf(n.type) < 0) (groups[n.type] = groups[n.type] || []).push(n); });
    NEWS_PRIORITY.concat(Object.keys(groups).filter(function (k) { return NEWS_PRIORITY.indexOf(k) < 0; })).forEach(function (k) {
      var g = groups[k], cap = NEWS_CAP[k] || 30; if (!g) return;
      if (k !== 'champ' && k !== 'award' && k !== 'promo') g = g.slice().sort(function (a, b) { return ovrOf(b.text) - ovrOf(a.text); });
      g.slice(0, cap).forEach(function (n) { out.push('[' + k + '] ' + n.text); });
      if (g.length > cap) out.push('[' + k + '] (+' + (g.length - cap) + ' smaller items of this kind)');
    });
    return out.join('\n');
  }
  var DEALS = ['trade', 'transfer'];
  // Trades (US sports) and transfers (soccer) have different log entries.
  function dealText(d) {
    if (!d.kind) return F.teamAbbr(d.buyer) + ' acquired ' + d.got.join(', ') + ' from ' + F.teamAbbr(d.seller) + ' for ' + d.sent.join(', ');
    var who = d.pos + ' ' + d.name + ' (age ' + d.age + ', ' + d.ovr + ' OVR)', from = d.seller >= 0 ? ' from ' + F.teamName(d.seller) : '';
    return F.teamName(d.buyer) + (d.kind === 'loan' ? ' take ' + who + ' on loan' + from : ' sign ' + who + from + (d.kind === 'free' ? ' on a free transfer' : ' for ' + F.money(d.fee)));
  }
  function dealsBlock(list, n) {
    n = n || 25;
    var a = list.slice(); if (a.length && a[0].kind) a.sort(function (x, y) { return y.fee - x.fee || y.ovr - x.ovr; });
    return a.slice(0, n).map(dealText).join('\n') + (a.length > n ? '\n(+' + (a.length - n) + ' smaller deals)' : '');
  }
  function playerLine(p) {
    var L = F.L, c = p.contract, s = p.stats[String(L.season)] || p.stats[String(L.season - 1)];
    return p.name + ' (' + [p.pos, p.tid >= 0 ? F.teamAbbr(p.tid) : '', 'age ' + F.age(p), p.ovr + ' OVR / ' + p.pot + ' POT', c ? F.money(c.amt) + ' a year through ' + F.seasonLabel(c.exp) : p.tid === -1 ? 'free agent' : ''].filter(Boolean).join(', ') + ')' + (s && s.gp ? ': ' + F.S.statLine(s) : '');
  }
  function powerBlock(n) { return F.powerRank().slice(0, n || W().powerN || 99).map(function (x, i) { return (i + 1) + '. ' + F.teamName(x.tid); }).join(', '); }
  function seedName(s, tid) { var n = s.hi === tid ? s.hiSeed : s.loSeed, PO = F.S.playoffs; return F.teamName(tid) + (n ? ' (' + (PO.seedLabel ? PO.seedLabel(n) : n) + ' seed)' : ''); }
  function matchups(P) { return P.series.filter(function (s) { return s.round === P.round && !s.bye && s.winner == null; }).map(function (s) { return (s.conf === 'F' ? '' : s.conf + ': ') + seedName(s, s.hi) + ' vs ' + seedName(s, s.lo); }).join('\n'); }

  // ---------- Story builders (each returns { kind, label, prompt, tids } or null) ----------
  function between(from, to) { // news and deals stamped with one of these days
    var L = F.L, on = {}; for (var d = from; d <= to; d++) on[F.dateText(d)] = 1;
    function ok(x) { return x.season === L.season && on[x.when]; }
    return { news: L.news.filter(ok), deals: L.tradeLog.filter(ok) };
  }
  function weekStory(from, to, items, deals, aside) {
    var L = F.L, S = F.S, w = W(), st = F.standings(), over = L.phase !== 'regular';
    var games = L.schedule.filter(function (g) { return g.played && g.type !== 'po' && g.day >= from && g.day < to; });
    if (!games.length && !deals.length) return null;
    var ranked = rankGames(games), top = ranked.slice(0, 12), rest = ranked.slice(12).filter(function (g) { return !w.minor || !w.minor(g); });
    var dates = F.dateText(from, null, true) + ' to ' + F.dateText(Math.max(from, to - 1), null, true), dl = from <= S.deadlineDay && to > S.deadlineDay;
    var hd = header(over ? 'end of season column' : 'weekly column');
    return {
      kind: 'Weekly column', label: over ? w.wrapLabel : 'Week ' + (Math.floor((to - 1) / 7) + 1) + ' column', tids: top.reduce(function (a, g) { return a.concat([g.home, g.away]); }, []),
      prompt: hd + (over ? ask('wrap') : ask('weekly', { dates: dates }) + (dl ? ask('deadline') : '') + (to > L.lastRegDay * 0.75 ? ask('race') : '')) + (aside || '') + ask('weeklyEnd') +
        part('Key results, ' + dates, top.map(function (g) { return gameLine(g); }).join('\n')) + part('Other results', rest.map(function (g) { return gameLine(g, true); }).join('; ')) +
        part('Best players this week', performers(games, 10)) + part('Season leaders', leadersBlock()) + part('Standings', standingsBlock(st)) +
        (over && L.playoffs ? part(w.nextLabel || 'First playoff matchups', matchups(L.playoffs)) : '') +
        part('Deals this week', dealsBlock(deals)) + part('Other news this week', newsBlock(items, DEALS))
    };
  }
  function seriesText(s) {
    var win = s.winner, lose = win === s.hi ? s.lo : s.hi, gs = s.games.map(F.gameById).filter(Boolean);
    return (s.conf === 'F' ? '' : s.conf + ': ') + seedName(s, win) + ' beat ' + seedName(s, lose) + (s.bestOf > 1 ? ' ' + Math.max(s.wins[0], s.wins[1]) + '-' + Math.min(s.wins[0], s.wins[1]) : '') + '\n' +
      gs.map(function (g, i) { return (s.bestOf > 1 ? 'Game ' + (i + 1) + ': ' : '') + gameLine(g); }).join('\n') + (s.bestOf > 1 ? '\nBest over the series:\n' + performers(gs, 4) : '');
  }
  // A finished playoff round. The last one is the title story, with awards and what followed.
  function roundStory(round, items) {
    var L = F.L, P = L.playoffs, w = W(), S = F.S;
    if (w.roundStory) return w.roundStory(round, items);
    var list = P.series.filter(function (s) { return s.round === round && !s.bye && s.winner != null; }); if (!list.length) return null;
    var final = P.champion != null && round === S.playoffs.bestOf.length, name = F.roundName(round), st = F.standings(), clinch = F.gameById(list[0].games[list[0].games.length - 1]);
    var tids = list.reduce(function (a, s) { return a.concat([s.winner, s.hi, s.lo]); }, []);
    return {
      kind: final ? name : 'Playoffs', label: final ? F.seasonLabel(L.season) + ' ' + name : name + ' recap', tids: tids,
      prompt: header(final ? name + ' story' : 'playoff round recap') + ask(final ? 'finals' : 'round', { round: name }) + part(name, list.map(seriesText).join('\n\n')) +
        (final && clinch ? part('The clinching game in full', gameDetail(clinch)) : '') + part('Teams', uniq(tids).map(function (t) { return teamLine(t, st); }).join('\n')) +
        (final ? '' : part('Next: ' + F.roundName(P.round), matchups(P))) + part('Other news', newsBlock(items, DEALS))
    };
  }
  function draftStory(from) {
    var L = F.L, D = L.draft; if (!D) return null;
    var picks = D.results.slice(from); if (!picks.length) return null;
    // The first round gets its own story. Later rounds share one roundup when the draft ends.
    var late = picks[0].round > 1, more;
    if (!late) picks = D.results.slice(); // part of round 1 may have been stepped through pick by pick
    if (late) {
      if (!D.done) return null;
      picks = D.results.filter(function (r) { return r.round > 1 && r.cons; }).sort(function (a, b) { return Math.log(b.no / b.cons) - Math.log(a.no / a.cons); });
      picks = picks.length > 45 ? picks.slice(0, 30).concat(picks.slice(-12)) : picks;
    }
    more = picks.length > 70;
    var last = F.S.draft.rounds, rounds = late ? (last > 2 ? 'rounds 2 to ' + last : 'round 2') : D.results[D.results.length - 1].round > 1 ? 'all ' + last + ' rounds' : 'the first round';
    return {
      kind: 'Draft', label: D.season + ' draft: ' + rounds, tids: picks.map(function (r) { return r.tid; }),
      prompt: header('draft grades') + ask('draft', { rounds: rounds, year: D.season }) + (late ? ' The list below holds the biggest steals first and the biggest reaches last, not every pick.' : ' Include a quote from the first overall pick or the team that took him.' + (more ? ' Only the first 70 picks are listed.' : '')) +
        part('Picks (pick, round, team, player, position, school or club, pre-draft board rank, ratings)', picks.slice(0, 70).map(function (r) {
          var p = L.players[r.pid];
          return r.no + ' (R' + r.round + ') ' + F.teamAbbr(r.tid) + (r.orig !== r.tid ? ' via ' + F.teamAbbr(r.orig) : '') + ': ' + (p ? [p.name, p.pos, p.college, 'board #' + (r.cons || '?'), 'age ' + F.age(p), p.ovr + ' OVR / ' + p.pot + ' POT'].filter(Boolean).join(', ') : '?');
        }).join('\n'))
    };
  }
  function previewStory() {
    var L = F.L, w = W(), items = L.news.filter(function (n) { return n.season === L.season; });
    return {
      kind: 'Season preview', label: F.seasonLabel(L.season) + ' season preview', tids: F.powerRank().slice(0, 8).map(function (x) { return x.tid; }),
      prompt: header('season preview') + ask('preview') + part('Power rankings (projected, best to worst)', powerBlock()) + part('Teams', w.preview ? w.preview() : L.teams.map(function (t) { return teamLine(t.id, null); }).join('\n')) +
        part('Offseason deals', dealsBlock(L.tradeLog.filter(function (d) { return d.season === L.season; }), 25)) + part('Other offseason news', newsBlock(items, DEALS.concat(['league', 'draft', 'release', 'perf', 'injury'])))
    };
  }
  // Everything since the title was won, for the on-demand notebook.
  function offseasonStory() {
    var L = F.L, st = F.stamp(), items = L.news.filter(function (n) { return n.season === L.season || (n.season === L.season - 1 && n.when === F.PHASES.awards); });
    return {
      kind: 'Offseason notebook', label: 'Offseason notebook (' + st.when + ')', tids: tidsOf(items),
      prompt: header('offseason notebook') + ask('offseason') + part('Deals', dealsBlock(L.tradeLog.filter(function (d) { return d.season === L.season; }), 30)) + part('News', newsBlock(items, DEALS)) + part('Projected power rankings', powerBlock(20))
    };
  }
  function tidsOf(items) { return items.slice().sort(function (a, b) { return ovrOf(b.text) - ovrOf(a.text); }).map(function (n) { return n.tid; }); }
  function marketBlock() {
    var L = F.L, w = W(), fas = F.freeAgents().sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 20);
    var room = L.teams.map(function (t) { return { t: t, c: w.room ? w.room(t) : F.capSpace(t.id) }; }).sort(function (a, b) { return b.c - a.c; });
    return part('Best players still available', fas.map(playerLine).join('\n')) + (w.marketExtra ? w.marketExtra() : '') +
      part('Most spending room', room.slice(0, 10).map(function (x) { return F.teamAbbr(x.t.id) + ' ' + F.money(x.c); }).join(', ')) + (w.room ? '' : part('Least spending room', room.slice(-6).map(function (x) { return F.teamAbbr(x.t.id) + ' ' + F.money(x.c); }).join(', ')));
  }

  // ---------- Automatic stories ----------
  // State before a manual step, so afterStep can tell what the step changed.
  T.snapshot = function () {
    var L = F.L;
    return { newsId: L.newsId, phase: L.phase, day: L.day, week: L.week, season: L.season, faDay: L.faDay, lastDeal: L.tradeLog[L.tradeLog.length - 1], draftIdx: L.draft ? L.draft.results.length : 0, round: L.playoffs ? L.playoffs.round : 0, cup: L.ucl ? L.ucl.round : 0 };
  };
  // Called by the UI after one manual step. `b` is the snapshot taken before it.
  T.afterStep = function (b, mode) {
    if (!T.ready() || !T.cfg.auto) return;
    try { buildStep(b, mode).filter(Boolean).forEach(add); } catch (e) { console.error(e); }
  };
  function buildStep(b, mode) {
    var L = F.L, S = F.S, w = W(), items = L.news.filter(function (n) { return n.id > b.newsId; });
    var deals = L.tradeLog.slice(b.lastDeal ? L.tradeLog.indexOf(b.lastDeal) + 1 : 0), news = function () { return part('News', newsBlock(items, DEALS)); };
    switch (b.phase) {
      case 'preseason': return [previewStory()];
      case 'regular': {
        var extra = w.extra ? w.extra(b, items) : null, aside = extra ? ' ' + extra.kind + ' news has its own story today, so mention it only in passing.' : '';
        if (mode !== 'day') return [weekStory(b.day, L.day, items, deals, aside), extra];
        // Day by day: one column when the week turns over, covering all of it.
        if (L.phase === 'regular' && L.week === b.week) return [extra];
        var from = (b.week - 1) * 7, wk = between(from, L.day);
        return [weekStory(from, L.day, wk.news, wk.deals, aside), extra];
      }
      case 'playoffs': return [roundStory(b.round, items)];
      case 'awards': {
        var D = L.phase === 'draft' ? L.draft : null;
        return [{
          kind: 'Offseason notebook', label: F.seasonLabel(b.season) + ' offseason notebook', tids: tidsOf(items),
          prompt: header('offseason notebook') + ask('notebook') + news() + (D ? part('Draft order', D.picks.slice(0, 14).map(function (id, i) { var pk = F.pickById(id); return (i + 1) + '. ' + F.teamAbbr(pk.tid) + (pk.orig !== pk.tid ? ' (from ' + F.teamAbbr(pk.orig) + ')' : ''); }).join(', ')) +
            part('Top prospects', F.prospects(D.season).slice(0, 12).map(function (p, i) { return (i + 1) + '. ' + p.name + ' (' + [p.pos, p.college, 'age ' + F.age(p), p.ovr + ' OVR / ' + p.pot + ' POT'].filter(Boolean).join(', ') + ')'; }).join('\n')) : '')
        }];
      }
      case 'draft': return [mode === 'pick' ? null : draftStory(b.draftIdx)];
      case 'resign': return [{
        kind: w.marketKind || 'Free agency', label: F.seasonLabel(L.season) + ' ' + (w.marketOpens || 'free agency opens'), tids: tidsOf(items),
        prompt: header('market opening') + ask('faOpen') + news() + part('Deals', dealsBlock(deals)) + marketBlock()
      }];
      case 'fa': {
        if (L.phase === 'preseason') return [w.windowStory ? w.windowStory(items) : {
          kind: 'Training camp', label: F.seasonLabel(L.season) + ' training camp report', tids: tidsOf(items),
          prompt: header('training camp report') + ask('camp') + news() + part('Projected power rankings', powerBlock())
        }];
        // A quiet wave is not worth a story.
        if (items.filter(function (n) { return n.type === 'sign' || n.type === 'transfer'; }).length < 3 && !items.some(function (n) { return n.type === 'trade'; })) return [];
        return [{
          kind: w.marketKind || 'Free agency', label: (w.marketKind || 'Free agency') + ': ' + S.faDays[L.faDay], tids: tidsOf(items),
          prompt: header('market winners and losers') + ask('fa', { day: S.faDays[L.faDay] }) + part('Signings and moves', newsBlock(items, DEALS)) + part('Deals', dealsBlock(deals, 30)) + marketBlock()
        }];
      }
    }
    return [];
  }

  // ---------- On-demand stories ----------
  function lastRound() { var P = F.L.playoffs; if (!P) return null; var r = P.series.filter(function (s) { return s.winner != null && !s.bye; }).map(function (s) { return s.round; }); return r.length ? (P.champion != null ? F.S.playoffs.bestOf.length : P.round - 1) : null; }
  // What can be assigned right now: [{ id, label }] for the Newsroom buttons.
  T.assignments = function () {
    var L = F.L, w = W(), out = [], cup = w.latest ? w.latest() : null, rd = w.latest ? null : lastRound();
    if (L.phase === 'preseason') out.push({ id: 'preview', label: 'Season preview' });
    if ((L.phase === 'regular' && L.day > 0) || (L.phase === 'playoffs' && rd == null)) out.push({ id: 'week', label: L.phase === 'regular' ? 'Last week\'s column' : w.wrapLabel });
    if (cup) out.push({ id: 'round', label: cup });
    if (rd != null && (L.phase === 'playoffs' || L.phase === 'awards')) out.push({ id: 'round', label: F.roundName(rd) + ' story' });
    if (L.phase === 'draft' && L.draft.results.length) out.push({ id: 'draft', label: 'Draft grades' });
    if (['draft', 'resign', 'fa', 'preseason'].indexOf(L.phase) >= 0 && L.history.length) out.push({ id: 'offseason', label: 'Offseason notebook' });
    out.push({ id: 'power', label: 'Power rankings column' });
    return out;
  };
  T.assign = function (id) {
    var L = F.L, w = W();
    if (id === 'preview') return add(previewStory());
    if (id === 'offseason') return add(offseasonStory());
    if (id === 'draft') return add(draftStory(0));
    if (id === 'week') { var to = L.day, from = Math.max(0, to - 7), wk = between(from, to); return add(weekStory(from, to, wk.news, wk.deals)); }
    if (id === 'round') {
      // The awards and firings that follow a final are stamped with the last round's name.
      var rd = lastRound(), when = F.roundName(rd == null ? 0 : rd);
      return add(w.latest ? w.latestStory() : roundStory(rd, L.news.filter(function (n) { return n.season === L.season && n.when === when; })));
    }
    if (id === 'power') {
      var st = F.standings(), pr = F.powerRank().slice(0, w.powerN || 99);
      return add({
        kind: 'Power rankings', label: F.seasonLabel(L.season) + ' power rankings (' + F.stamp().when + ')', tids: pr.slice(0, 8).map(function (x) { return x.tid; }),
        prompt: header('power rankings') + ask('power', { n: pr.length }) + part('Order', pr.map(function (x, i) { return (i + 1) + '. ' + teamLine(x.tid, st); }).join('\n')) + part('Recent news', newsBlock(L.news.slice(-120), ['league']))
      });
    }
    return null;
  };
  T.gameRecap = function (gid) {
    var L = F.L, g = F.gameById(gid), w = W(); if (!g || !g.played) return null;
    var st = recordsAfter(g), po = g.type === 'po', se = po ? F.seriesOf(g.id) : null, n = se ? se.games.indexOf(g.id) : -1, hiW = 0, loW = 0;
    if (se) se.games.slice(0, n + 1).forEach(function (id) { var x = F.gameById(id); if ((x.home === se.hi) === (x.hs > x.as)) hiW++; else loW++; });
    var ctx = w.context ? w.context(g) : po ? F.roundName(g.round) + (se && se.bestOf > 1 ? ', game ' + (n + 1) + ' of a best-of-' + se.bestOf + ' series. Series after this game: ' + F.teamAbbr(se.hi) + ' ' + hiW + ', ' + F.teamAbbr(se.lo) + ' ' + loW : '') + '.' : 'Regular season, ' + F.dateText(g.day, g.season) + '.';
    return add({
      kind: (w.game === 'match' ? 'Match' : 'Game') + ' recap', label: (w.homeFirst ? F.teamAbbr(g.home) + ' v ' + F.teamAbbr(g.away) : F.teamAbbr(g.away) + (g.neutral ? ' vs ' : ' at ') + F.teamAbbr(g.home)) + ' recap', tids: [g.home, g.away],
      prompt: header(w.game + ' recap') + ask('recap') + ' ' + ctx + part(w.game === 'match' ? 'Match' : 'Game', gameDetail(g)) + '\n\nHome: ' + teamLine(g.home, w.place ? F.standings() : st) + '\nAway: ' + teamLine(g.away, w.place ? F.standings() : st)
    });
  };
  // idx is the position in L.tradeLog.
  T.dealReaction = function (idx) {
    var L = F.L, d = L.tradeLog[idx], w = W(), st = F.standings(); if (!d) return null;
    if (d.kind) return add(w.dealStory(d));
    var names = d.got.concat(d.sent), inn = F.allPlayers().filter(function (p) { return p.history.some(function (h) { return h.how === 'trade' && h.season === d.season; }) && names.some(function (n) { return n.indexOf(' ' + p.name + ' (') > 0; }); });
    var r = d.giveV / Math.max(1, d.getV), edge = r > 1.15 ? d.seller : r < 0.87 ? d.buyer : null;
    return add({
      kind: 'Trade reaction', label: F.teamAbbr(d.buyer) + '-' + F.teamAbbr(d.seller) + ' trade', tids: [d.buyer, d.seller],
      prompt: header('trade reaction') + ask('trade') + ' The trade was made in ' + F.seasonLabel(d.season) + ' (' + d.when + ').' +
        '\n\nAcquiring team: ' + teamLine(d.buyer, st) + '\nReceived: ' + d.got.join(', ') + '\n\nOther team: ' + teamLine(d.seller, st) + '\nReceived: ' + d.sent.join(', ') +
        '\n\nNeutral value check: ' + (edge == null ? 'about even' : 'edge to ' + F.teamAbbr(edge)) + '.' + part('Players involved (current details, so ratings and teams may have changed since)', inn.map(playerLine).join('\n'))
    });
  };

  // Building blocks for sports that write some of their own stories.
  T.h = { header: header, ask: ask, part: part, teamLine: teamLine, playerLine: playerLine, gameLine: gameLine, gameDetail: gameDetail, newsBlock: newsBlock, dealsBlock: dealsBlock, performers: performers, tidsOf: tidsOf, DEALS: DEALS };

  // ---------- Rendering ----------
  T.render = function (text) {
    var out = [], para = [], list = null;
    function inline(s) { return F.esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*]+?)\*(?!\*)/g, '$1<i>$2</i>'); }
    function flush() { if (para.length) { out.push('<p>' + para.map(inline).join(' ') + '</p>'); para = []; } }
    (text || '').split('\n').forEach(function (raw) {
      var l = raw.trim();
      if (/^[-•]\s+/.test(l)) { flush(); if (!list) list = []; list.push('<li>' + inline(l.replace(/^[-•]\s+/, '')) + '</li>'); return; }
      if (list) { out.push('<ul>' + list.join('') + '</ul>'); list = null; }
      if (!l) { flush(); return; }
      if (/^>\s?/.test(l)) { flush(); out.push('<blockquote>' + inline(l.replace(/^>\s?/, '')) + '</blockquote>'); return; }
      if (/^#{1,3}\s+/.test(l)) { flush(); out.push('<h4>' + inline(l.replace(/^#+\s+/, '')) + '</h4>'); return; }
      para.push(l);
    });
    if (list) out.push('<ul>' + list.join('') + '</ul>');
    flush();
    return out.join('');
  };
})(this.FO = this.FO || {});

// Headless multi-sport check: node test/multi.js <sport> <seasons> [seed]
const fs = require('fs'), vm = require('vm'), path = require('path');
const sport = process.argv[2] || 'nba', seasons = +(process.argv[3] || 1), seed = +(process.argv[4] || 7);
const files = ['core/util', 'core/league', 'core/season', 'core/offseason', 'core/staff', 'sports/' + sport + '_data', 'sports/' + sport];
const ctx = { console, Date, Math, JSON, Object, Array, String, Number, Error, Set, Map };
vm.createContext(ctx);
// Passing the built-ins in as locals makes code in an isolated context run about three times faster.
const BUILT = 'Math,Object,Array,Number,String,JSON,parseInt,Date', wrap = code => '(function (' + BUILT + ') {' + code + '\n}).call(this, ' + BUILT + ');';
for (const f of files) vm.runInContext(wrap(fs.readFileSync(path.join(__dirname, '..', f + '.js'), 'utf8')), ctx, { filename: f });
const F = ctx.FO, S = F.S;
let t0 = Date.now();
F.newLeague({ seed });
const L = F.L;
console.log('created in', Date.now() - t0, 'ms; players', Object.keys(L.players).length, 'phase', L.phase, 'season', L.season);
const times = {};
for (let s = 0; s < seasons; s++) {
  const start = L.season; let guard = 0;
  while (guard++ < 400) {
    const ph = L.phase, t = Date.now();
    if (ph === 'draft') F.advance('all'); else F.advance();
    times[ph] = (times[ph] || 0) + Date.now() - t;
    if (L.phase === 'awards' && ph === 'playoffs') break;
  }
  const st = F.standings(), reg = L.schedule.filter(g => g.type === 'reg');
  const per = {}; L.teams.forEach(t => per[t.id] = { g: 0, h: 0 }); reg.forEach(g => { per[g.home].g++; per[g.away].g++; per[g.home].h++; });
  const gcounts = new Set(Object.values(per).map(x => x.g)), hcounts = new Set(Object.values(per).map(x => x.h));
  const tot = {}; let tg = 0;
  F.allPlayers().forEach(p => { const x = p.stats[String(L.season)]; if (!x) return; for (const k in x) if (typeof x[k] === 'number' && k !== 'tid') tot[k] = (tot[k] || 0) + x[k]; });
  tg = reg.length * 2;
  const pts = reg.reduce((a, g) => a + g.hs + g.as, 0) / tg;
  const margins = reg.map(g => g.hs - g.as), homeWin = reg.filter(g => g.hs > g.as).length / reg.length;
  const ot = reg.filter(g => g.ot).length;
  console.log(`\n=== ${S.seasonLabel ? S.seasonLabel(L.season) : L.season} | games/team ${[...gcounts]} home ${[...hcounts]} | last reg day ${L.lastRegDay}`);
  console.log(`  per team-game: pts ${pts.toFixed(1)}`, Object.keys(tot).filter(k => !['gp','gs','dd','td'].includes(k)).map(k => k + ' ' + (tot[k] / tg).toFixed(2)).join(' '));
  console.log(`  home win ${(homeWin * 100).toFixed(1)}%, avg margin ${(margins.reduce((a, b) => a + b, 0) / reg.length).toFixed(2)}, OT ${ot}`);
  // line calibration: regress margin on strength diff
  let sx = 0, sy = 0, sxx = 0, sxy = 0, n = 0;
  reg.forEach(g => { if (g.line == null) return; const x = g.line, y = g.hs - g.as; sx += x; sy += y; sxx += x * x; sxy += x * y; n++; });
  const b = (n * sxy - sx * sy) / (n * sxx - sx * sx); console.log('  line slope (want ~1):', b.toFixed(2), ' favorites covered/won:', (reg.filter(g => (S.lineType === 'spread' ? g.line > 0 : g.line > 0.5) === (g.hs > g.as)).length / reg.length * 100).toFixed(1) + '%');
  if (S.lineType !== 'spread') { const bins = {}; reg.forEach(g => { const p = g.line, k = Math.min(9, Math.floor(p * 10)); const b = bins[k] || (bins[k] = [0, 0, 0]); b[0]++; b[1] += p; b[2] += g.hs > g.as ? 1 : 0; });
    console.log('  calib', Object.keys(bins).sort().map(k => { const b = bins[k]; return (b[1] / b[0]).toFixed(2) + '->' + (b[2] / b[0]).toFixed(2) + '(' + b[0] + ')'; }).join(' ')); }
  const order = L.teams.map(t => t.id).sort((a, b) => st[b].pct - st[a].pct);
  console.log('  best', order.slice(0, 4).map(t => L.teams[t].abbr + ' ' + F.recText(st[t])).join(', '), '| worst', order.slice(-3).map(t => L.teams[t].abbr + ' ' + F.recText(st[t])).join(', '));
  const pl = F.allPlayers().filter(p => p.stats[String(L.season)] && p.stats[String(L.season)].gp >= 40).map(p => ({ p, s: p.stats[String(L.season)] }));
  const top = (f, k = 5) => pl.slice().sort((a, b) => f(b.s) - f(a.s)).slice(0, k).map(x => x.p.name + ' ' + f(x.s).toFixed(1)).join(', ');
  if (S.id === 'nhl') {
    const sk = pl.filter(x => x.p.pos !== 'G'), gl = F.allPlayers().filter(p => p.pos === 'G' && p.stats[String(L.season)] && p.stats[String(L.season)].gp >= 30).map(p => ({ p, s: p.stats[String(L.season)] }));
    const tops = (arr, f, k = 5, d = 0) => arr.slice().sort((a, b) => f(b.s) - f(a.s)).slice(0, k).map(x => x.p.name + ' ' + f(x.s).toFixed(d)).join(', ');
    console.log('  PTS:', tops(sk, s => s.pts), '| G:', tops(sk, s => s.g, 3));
    console.log('  SV%:', tops(gl, s => s.sv / s.sa, 4, 3), '| W:', tops(gl, s => s.w, 3));
    const ot = reg.filter(g => g.ot && !g.so).length, so = reg.filter(g => g.so).length;
    console.log('  OT games ' + (ot / reg.length * 100).toFixed(1) + '%, shootouts ' + (so / reg.length * 100).toFixed(1) + '%, sv% league ' + (tot.sv / tot.sa).toFixed(3) + ', PPG share ' + (tot.ppg / tot.g * 100).toFixed(1) + '%');
    const pts = L.teams.map(t => st[t.id].pts).sort((a, b) => b - a); console.log('  points max/min', pts[0], pts[pts.length - 1], '| reserves/team', (F.allPlayers().filter(p => p.res).length / 32).toFixed(1));
  }
  if (S.id === 'mlb') {
    const T = tot, PA = T.pa, AB = T.ab, H = T.h, avg = H / AB, obp = (H + T.bb + T.hbp) / (AB + T.bb + T.hbp + T.sf), slg = (H + T.d + 2 * T.t + 3 * T.hr) / AB;
    console.log(`  slash ${avg.toFixed(3)}/${obp.toFixed(3)}/${slg.toFixed(3)} | R ${(T.r / tg).toFixed(2)} H ${(H / tg).toFixed(2)} HR ${(T.hr / tg).toFixed(2)} K% ${(T.so / PA * 100).toFixed(1)} BB% ${(T.bb / PA * 100).toFixed(1)} SB ${(T.sb / tg).toFixed(2)} CS ${(T.cs / tg).toFixed(2)} | ERA ${(T.er * 27 / T.outs).toFixed(2)} unearned ${((T.pr - T.er) / T.pr * 100).toFixed(1)}% | NP/g ${(T.np / tg).toFixed(0)}`);
    const hit = pl.filter(x => x.s.pa >= 502), pit = F.allPlayers().map(p => ({ p, s: p.stats[String(L.season)] })).filter(x => x.s && x.s.outs >= 486);
    const tops = (arr, f, k = 5, d = 0) => arr.slice().sort((a, b) => f(b.s) - f(a.s)).slice(0, k).map(x => x.p.name + ' ' + f(x.s).toFixed(d)).join(', ');
    console.log('  AVG:', tops(hit, s => s.h / s.ab, 3, 3), '| HR:', tops(pl, s => s.hr || 0, 4), '| SB:', tops(pl, s => s.sb || 0, 3));
    console.log('  ERA:', tops(pit, s => -s.er * 27 / s.outs, 4, 2), '| K:', tops(pit, s => s.pk, 3), '| W:', tops(pit, s => s.w, 3), '| SV:', tops(F.allPlayers().map(p => ({ p, s: p.stats[String(L.season)] })).filter(x => x.s), s => s.sv || 0, 3));
    const qual = pit.length, gs = F.allPlayers().map(p => p.stats[String(L.season)]).filter(s => s && s.gs >= 25).length;
    console.log('  qualified hitters', hit.length, 'pitchers', qual, '| 25+ GS', gs, '| xtra inn ' + (reg.filter(g => g.ot).length / reg.length * 100).toFixed(1) + '% | IP/GS', (F.allPlayers().reduce((a, p) => { const s = p.stats[String(L.season)]; return s && s.gs ? [a[0] + 0, a[1]] : a; }, [0, 0]), ''), '| W range', Math.max(...L.teams.map(t => st[t.id].w)), Math.min(...L.teams.map(t => st[t.id].w)), '| minors/team', (F.allPlayers().filter(p => p.res && p.tid >= 0).length / 30).toFixed(1));
  }
  if (S.id === 'soccer') {
    S.LEAGUES.forEach(lg => { const gs = reg.filter(g => g.lg === lg), n = gs.length, o = S.table(lg), P = i => F.teamAbbr(o[i]) + ' ' + st[o[i]].pts;
      const sc = F.allPlayers().map(p => ({ p, s: p.stats[String(L.season)] })).filter(x => x.s && L.teams[x.s.tid] && L.teams[x.s.tid].conf === lg).sort((a, b) => b.s.g - a.s.g).slice(0, 3).map(x => x.p.name + ' ' + x.s.g).join(', ');
      console.log(`  ${lg.padEnd(15)} g/gm ${(gs.reduce((a, g) => a + g.hs + g.as, 0) / n).toFixed(2)} H/D/A ${(gs.filter(g => g.hs > g.as).length / n * 100).toFixed(0)}/${(gs.filter(g => g.hs === g.as).length / n * 100).toFixed(0)}/${(gs.filter(g => g.hs < g.as).length / n * 100).toFixed(0)} | ${[0, 1, 2, 3].map(P).join(', ')} ... ${[o.length - 3, o.length - 2, o.length - 1].map(P).join(', ')} | ${sc}`); });
    const pb = {}; reg.forEach(g => { const k = Math.floor(g.line * 10), b = pb[k] || (pb[k] = [0, 0, 0, 0, 0]); b[0]++; b[1] += g.line; if (g.hs > g.as) b[2]++; else if (g.hs < g.as) b[3]++; b[4] += S.drawProb(g.line); });
    console.log('  home win given decisive:', Object.keys(pb).sort().map(k => { const b = pb[k]; return (b[1] / b[0]).toFixed(2) + '->' + (b[2] / Math.max(1, b[2] + b[3])).toFixed(2) + ' d ' + (b[4] / b[0]).toFixed(2) + '->' + ((b[0] - b[2] - b[3]) / b[0]).toFixed(2) + '(' + b[0] + ')'; }).join('  '));
    console.log(`  per team-game: shots ${(tot.sh / tg).toFixed(1)} sot ${(tot.sot / tg).toFixed(1)} yc ${(tot.yc / tg).toFixed(2)} rc ${(tot.rc / tg).toFixed(3)} a/g ${(tot.a / tot.g).toFixed(2)} avg rating ${(tot.rt / tot.gp).toFixed(2)}`);
    const U = L.ucl; console.log('  UCL top 8:', U.final8.slice(0, 8).map(F.teamAbbr).join(' '), '| SF:', U.series.filter(s => s.round === 4).map(s => F.teamAbbr(s.hi) + '-' + F.teamAbbr(s.lo) + ' ' + s.wins.join('-')).join(', '), '| final', U.series.filter(s => s.round === 5).map(s => F.teamAbbr(s.hi) + '-' + F.teamAbbr(s.lo) + ' ' + s.wins.join('-')).join());
    if (L.cups) {
      const cl = id => { const C = L.cups[id]; const nm = t => F.teamAbbr(t) + '(' + L.teams[t].tier + ')'; return `${id}: ${nm(C.winner)} beat ${nm(C.runnerUp)}, ties ${C.ties.length}, round sizes ${[...new Set(C.ties.map(t => t.round))].map(r => C.ties.filter(t => t.round === r).length).join('/')}`; };
      console.log('  ' + S.CUPS.concat(['PO2', 'PO3', 'PO4', 'PO5']).map(cl).join(' | '));
      ['EL', 'CO'].forEach(id => { const E = S.comp(id), nm = t => F.teamAbbr(t) + (L.teams[t].tier ? '*' : ''); console.log(`  ${id} top 8: ${E.final8.slice(0, 8).map(nm).join(' ')} | SF: ${E.series.filter(s => s.round === 4).map(s => nm(s.hi) + '-' + nm(s.lo) + ' ' + s.wins.join('-')).join(', ')} | winner ${nm(E.champion)}`); });
      console.log('  next season: extra', L.nextEuro.extra.join(' '), '|', S.ORDER.map(c => c + ' ' + ['CL', 'EL', 'CO'].map(id => L.nextEuro.entries.filter(e => e.c === c && e.comp === id).length).join('/')).join(', '), '| ranking', S.coefRank(L.season).slice(0, 12).map(x => x.c + ' ' + x.v.toFixed(0)).join(' '));
      ['Championship', 'League One', 'League Two', 'National League'].forEach(lg => { const o = S.table(lg), P = i => F.teamAbbr(o[i]) + ' ' + st[o[i]].pts, gs = reg.filter(g => g.lg === lg); console.log(`  ${lg.padEnd(15)} n${o.length} g/gm ${(gs.reduce((a, g) => a + g.hs + g.as, 0) / gs.length).toFixed(2)} | ${[0, 1, 2, 3].map(P).join(', ')} ... ${[21, 22, 23].map(P).join(', ')} | OVR ${F.teamOvr(o[0]).toFixed(0)}-${F.teamOvr(o[23]).toFixed(0)}`); });
      const days = {}; let clash = 0, tight = 0; L.schedule.forEach(g => [g.home, g.away].forEach(t => (days[t] = days[t] || []).push(g.day))); Object.values(days).forEach(d => { d.sort((a, b) => a - b); for (let i = 1; i < d.length; i++) { if (d[i] === d[i - 1]) clash++; else if (d[i] - d[i - 1] === 1) tight++; } });
      const ids = new Set(L.schedule.map(g => g.id)); console.log(`  fixtures ${L.schedule.length}, unplayed ${L.schedule.filter(g => !g.played).length}, duplicate ids ${L.schedule.length - ids.size}, same-day clashes ${clash}, back-to-back days ${tight}, rearranged ${L.schedule.filter(g => g.pp).length}, shocks ${L.news.filter(n => n.season === L.season && /CUP SHOCK/.test(n.text)).length}, most games ${Math.max(...Object.values(days).map(d => d.length))}`);
    }
    const pl2 = F.allPlayers().filter(p => p.tid >= 0 && L.teams[p.tid].tier === 1 && !p.res), wn = L.tradeLog.filter(t => t.season === L.season && t.kind === 'transfer');
    console.log(`  minutes: 2500+ ${pl2.filter(p => p.stats[L.season] && p.stats[L.season].min > 2500).length} of ${pl2.length} | winter deals ${wn.length} EUR ${wn.reduce((a, t) => a + t.fee, 0).toFixed(0)}M | sackings ${L.news.filter(n => n.season === L.season && / sack /.test(n.text)).length} | injured now ${pl2.filter(p => p.inj).length}`);
  }
  if (S.id === 'nba') { console.log('  PPG:', top(s => s.pts / s.gp)); console.log('  RPG:', top(s => s.reb / s.gp, 3), '| APG:', top(s => s.ast / s.gp, 3)); }
  const h = L.history[L.history.length - 1];
  console.log('  champion', F.teamName(h.champ), '| awards', Object.keys(h.awards).map(k => k + ': ' + (h.awards[k].name || F.teamAbbr(h.awards[k].tid))).join('; '));
  // continue the offseason to next season's preseason
  guard = 0;
  while (!(L.phase === 'preseason') && guard++ < 100) { const ph = L.phase, t = Date.now(); if (ph === 'draft') F.advance('all'); else F.advance(); times[ph] = (times[ph] || 0) + Date.now() - t; }
  if (S.id === 'soccer') { const w = L.tradeLog.filter(t => t.season === L.season), tr = w.filter(t => t.kind === 'transfer'); console.log(`  SUMMER: paid ${tr.length} EUR ${tr.reduce((a, t) => a + t.fee, 0).toFixed(0)}M, free ${w.filter(t => t.kind === 'free').length}, loans ${w.filter(t => t.kind === 'loan').length} | top: ${tr.sort((a, b) => b.fee - a.fee).slice(0, 6).map(t => `${t.name} ${t.ovr} (${t.age}) ${F.teamAbbr(t.seller)}>${F.teamAbbr(t.buyer)} ${t.fee.toFixed(0)}`).join('; ')}`);
    console.log('  squads:', Math.min(...L.teams.map(t => F.active(t.id).length)), '-', Math.max(...L.teams.map(t => F.active(t.id).length)), 'noGK', L.teams.filter(t => F.active(t.id).filter(p => p.pos === 'GK').length < 2).length, '| best', L.teams.slice().sort((a, b) => F.teamOvr(b.id) - F.teamOvr(a.id)).slice(0, 8).map(t => t.abbr + ' ' + F.teamOvr(t.id).toFixed(1) + '/r' + t.rep.toFixed(0) + '/c' + t.cash.toFixed(0)).join(' '), '| fields', ['CL', 'EL', 'CO'].map(id => L.nextEuro[id].teams.length).join('/'), 'filled', L.nextEuro.fill, 'qualifying ties', L.qual.ties.length);
    const a = F.allPlayers().filter(p => p.tid >= 0 && !p.res).map(p => p.ovr); console.log(`  levels >=90 ${a.filter(x => x >= 90).length} >=85 ${a.filter(x => x >= 85).length} >=80 ${a.filter(x => x >= 80).length} >=75 ${a.filter(x => x >= 75).length} n ${a.length}`); }
  const pay = L.teams.map(t => F.payroll(t.id)), sizes = L.teams.map(t => F.active(t.id).length);
  console.log('  offseason: payroll min/avg/max', Math.min(...pay).toFixed(0), (pay.reduce((a, b) => a + b) / pay.length).toFixed(0), Math.max(...pay).toFixed(0), '| roster', Math.min(...sizes), '-', Math.max(...sizes), '| players', Object.keys(L.players).length, '| save', (JSON.stringify(L).length / 1e6).toFixed(2) + 'MB');
  const nc = {}; L.news.filter(n => n.season >= L.season - 1).forEach(n => nc[n.type] = (nc[n.type] || 0) + 1); console.log('  news', JSON.stringify(nc));
}
console.log('phase ms', JSON.stringify(times));
L.news.filter(n => n.type === 'trade').slice(-5).forEach(n => console.log('  ', n.text));
L.news.filter(n => n.type === 'sign').slice(0, 6).forEach(n => console.log('  ', n.text));
const R = L.gameRecs; for (const k of ['pts','reb','ast','stl','blk','tpm']) console.log('rec', k, (R[k]||[]).slice(0,5).map(x=>x.v).join(','));

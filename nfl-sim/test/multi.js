// Headless multi-sport check: node test/multi.js <sport> <seasons> [seed]
const fs = require('fs'), vm = require('vm'), path = require('path');
const sport = process.argv[2] || 'nba', seasons = +(process.argv[3] || 1), seed = +(process.argv[4] || 7);
const files = ['core/util', 'core/league', 'core/season', 'core/offseason', 'core/staff', 'sports/' + sport + '_data', 'sports/' + sport];
const ctx = { console, Date, Math, JSON, Object, Array, String, Number, Error, Set, Map };
vm.createContext(ctx);
for (const f of files) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f + '.js'), 'utf8'), ctx, { filename: f });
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
  if (S.id === 'nba') { console.log('  PPG:', top(s => s.pts / s.gp)); console.log('  RPG:', top(s => s.reb / s.gp, 3), '| APG:', top(s => s.ast / s.gp, 3)); }
  const h = L.history[L.history.length - 1];
  console.log('  champion', F.teamName(h.champ), '| awards', Object.keys(h.awards).map(k => k + ': ' + (h.awards[k].name || F.teamAbbr(h.awards[k].tid))).join('; '));
  // continue the offseason to next season's preseason
  guard = 0;
  while (!(L.phase === 'preseason') && guard++ < 100) { const ph = L.phase, t = Date.now(); if (ph === 'draft') F.advance('all'); else F.advance(); times[ph] = (times[ph] || 0) + Date.now() - t; }
  const pay = L.teams.map(t => F.payroll(t.id)), sizes = L.teams.map(t => F.active(t.id).length);
  console.log('  offseason: payroll min/avg/max', Math.min(...pay).toFixed(0), (pay.reduce((a, b) => a + b) / pay.length).toFixed(0), Math.max(...pay).toFixed(0), '| roster', Math.min(...sizes), '-', Math.max(...sizes), '| players', Object.keys(L.players).length, '| save', (JSON.stringify(L).length / 1e6).toFixed(2) + 'MB');
  const nc = {}; L.news.filter(n => n.season >= L.season - 1).forEach(n => nc[n.type] = (nc[n.type] || 0) + 1); console.log('  news', JSON.stringify(nc));
}
console.log('phase ms', JSON.stringify(times));
L.news.filter(n => n.type === 'trade').slice(-5).forEach(n => console.log('  ', n.text));
L.news.filter(n => n.type === 'sign').slice(0, 6).forEach(n => console.log('  ', n.text));
const R = L.gameRecs; for (const k of ['pts','reb','ast','stl','blk','tpm']) console.log('rec', k, (R[k]||[]).slice(0,5).map(x=>x.v).join(','));

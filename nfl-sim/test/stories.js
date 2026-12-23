// Builds every Newsroom prompt across a season without calling the API, checks them, and prints sizes and samples.
// node test/stories.js [nfl|nba|nhl|mlb|soccer|all] [--print] [--find=text]
// Default: all. --print shows one full prompt of each kind; --find shows every prompt whose label contains the text.
const fs = require('fs'), vm = require('vm'), path = require('path');
const args = process.argv.slice(2), PRINT = args.includes('--print'), FIND = (args.find(a => a.startsWith('--find=')) || '').slice(7).toLowerCase(), which = args.find(a => !a.startsWith('-')) || 'all';
const KEY = 'sk-ant-test-key-that-must-not-leak';
let failed = 0;
function check(ok, msg) { if (!ok) { failed++; console.log('  FAIL ' + msg); } }
// Passing the built-ins in as locals makes code in an isolated context run about three times faster.
const BUILT = 'Math,Object,Array,Number,String,JSON,parseInt,Date', wrap = code => '(function (' + BUILT + ') {' + code + '\n}).call(this, ' + BUILT + ');';
function load(files) {
  // The API cannot be reached here: import() is not available in this context, so every story ends up "failed" with its prompt kept.
  const ctx = { console: Object.assign({}, console, { error() {} }), Date, Math, JSON, Object, Array, String, Number, Error, Promise, Set, Map, setTimeout };
  vm.createContext(ctx);
  files.forEach(f => vm.runInContext(wrap(fs.readFileSync(path.join(__dirname, '..', f + '.js'), 'utf8')), ctx, { filename: f }));
  return ctx;
}
function report(name, stories) {
  console.log('\n######## ' + name + ': ' + stories.length + ' stories');
  const kinds = {};
  stories.forEach(s => {
    const p = s.prompt || '', k = kinds[s.kind] || (kinds[s.kind] = { n: 0, min: 1e9, max: 0, first: s }); k.n++; k.min = Math.min(k.min, p.length); k.max = Math.max(k.max, p.length);
    check(p.length > 300, name + ' / ' + s.label + ': prompt is too short (' + p.length + ')');
    check(p.length < 45000, name + ' / ' + s.label + ': prompt is too long (' + p.length + ')');
    const bad = /undefined|NaN|\[object|\bnull\b|\{\w+\}|Infinity/.exec(p);
    check(!bad, name + ' / ' + s.label + ': found "' + (bad && p.slice(Math.max(0, bad.index - 80), bad.index + 40).replace(/\n/g, ' / ')) + '"');
  });
  Object.keys(kinds).forEach(k => console.log('  ' + k.padEnd(24) + String(kinds[k].n).padStart(4) + '  prompt chars ' + kinds[k].min + '-' + kinds[k].max + '  e.g. ' + kinds[k].first.label));
  if (PRINT) Object.keys(kinds).forEach(k => console.log('\n===== ' + name + ' / ' + kinds[k].first.label + ' =====\n' + kinds[k].first.prompt));
  if (FIND) stories.filter(s => s.label.toLowerCase().includes(FIND)).forEach(s => console.log('\n===== ' + name + ' / ' + s.label + ' =====\n' + s.prompt));
}

function nfl() {
  const N = load(['util', 'data_teams', 'data_rosters', 'players', 'schedule', 'gamesim', 'league', 'draft', 'ai', 'staff', 'story'].map(f => 'js/' + f)).NFL, S = N.Story;
  S.cfg.apiKey = KEY; S.cfg.auto = true;
  N.newLeague({ seed: 11 });
  const L = N.L, s0 = L.season; let g = 0;
  while (!(L.phase === 'preseason' && L.season === s0 + 1) && g++ < 300) {
    const b = { newsId: L.newsId, phase: L.phase, week: L.week, season: L.season, faDay: L.faDay, trades: (L.tradeLog || []).length, draftIdx: L.draft ? L.draft.idx : 0, round: L.playoffs ? L.playoffs.round : 0 };
    const mode = L.phase === 'draft' ? 'round' : undefined;
    N.advance(mode);
    S.afterStep(b, mode);
  }
  S.tradeReaction(0); S.powerColumn();
  report('nfl', L.stories);
}

function core(sport) {
  const F = load(['core/util', 'core/league', 'core/season', 'core/offseason', 'core/staff', 'core/save', 'core/story', 'sports/' + sport + '_data', 'sports/' + sport].concat(sport === 'soccer' ? ['sports/soccer_ui'] : [])).FO, T = F.Story;
  T.cfg.apiKey = KEY; T.cfg.auto = true;
  F.newLeague({ seed: 11 });
  const L = F.L, s0 = L.season, seen = {}; let g = 0;
  const step = mode => { const b = T.snapshot(); F.advance(mode); T.afterStep(b, mode); };
  const assignAll = tag => T.assignments().forEach(a => { if (seen[tag + a.id]) return; seen[tag + a.id] = 1; check(T.assign(a.id), sport + ': assignment "' + a.label + '" (' + tag + ') built nothing'); });
  const recap = (what, f) => { const x = L.schedule.filter(y => y.played && f(y)); check(x.length && T.gameRecap(x[x.length - 1].id), sport + ': no recap for a ' + what); };
  const autoPhases = {};
  // From the start of the league to the next preseason after a full season.
  while (g++ < 400 && !(L.phase === 'preseason' && L.season > s0 && L.history.length)) {
    const ph = L.phase, n0 = (L.stories || []).length, cup0 = L.ucl ? L.ucl.round : 0;
    if (ph === 'regular' && L.week === 20 && !seen.fav) { seen.fav = 1; L.fav = 3; recap('regular-season game', y => y.type === 'reg'); if (sport === 'soccer') recap('Champions League game', y => y.type === 'cl'); }
    step(ph === 'regular' && L.week === 10 ? 'day' : undefined); // one week goes day by day
    const made = (L.stories || []).length - n0;
    autoPhases[ph] = (autoPhases[ph] || 0) + made;
    if (ph === 'regular' && L.week !== 10 && L.week !== 11 && !made) console.log('  note: no story for the step into ' + F.stamp().when);
    if (sport === 'soccer' && ph === 'regular' && L.ucl && L.ucl.round > cup0) check(made === 2, 'soccer: a Champions League round should add its own story, got ' + made);
    assignAll(L.phase + (L.phase === 'regular' ? (L.week > 20 ? 'late' : L.day > 0 ? 'early' : 'open') : ''));
    if (sport === 'soccer' && ph === 'playoffs') {
      const fin = L.schedule.find(x => x.type === 'cl' && x.round === 5), tie = L.ucl.series[L.ucl.series.length - 1], p = L.stories[n0].prompt;
      check(fin.played && [tie.hi, tie.lo].includes(L.ucl.champion) && F.gameById(fin.id) === fin && p.includes('[Champions League, final] ' + F.teamName(fin.home) + ' ' + fin.hs + '-' + fin.as), 'soccer: the final story does not cover the final');
    }
    if (ph === 'playoffs' && L.phase === 'awards') recap('title game', y => y.type !== 'reg');
    if (sport === 'soccer' && ph === 'regular' && L.phase === 'playoffs') recap('second leg', y => y.type === 'cl' && y.leg === 2);
  }
  check(g < 400, sport + ': the season never ended');
  ['regular', 'playoffs', 'awards', 'resign', 'fa'].concat(sport === 'soccer' ? [] : ['draft']).forEach(p => check(autoPhases[p] > 0, sport + ': nothing was written automatically in phase ' + p));
  if (sport === 'soccer') ['transfer', 'free', 'loan'].forEach(k => { const i = L.tradeLog.findIndex(d => d.kind === k); check(i >= 0 && T.dealReaction(i), 'soccer: no ' + k + ' reaction'); });
  else check(L.tradeLog.length && T.dealReaction(0) && T.dealReaction(L.tradeLog.length - 1), sport + ': trade reaction failed');
  check(!T.dealReaction(1e9) && !T.gameRecap(-1), sport + ': reactions to missing things should be null');
  report(sport, L.stories);
  const byDay = L.stories.filter(s => /^Week 10 column/.test(s.label)).length;
  check(byDay === 1, sport + ': a week played day by day should give one column, got ' + byDay);
  check(/Front Office Wire/.test(T.system()) && !/undefined/.test(T.system()), sport + ': system prompt');
  if (PRINT) console.log('\n===== ' + sport + ' system prompt =====\n' + T.system());
  check(F.packTest.dump(L).indexOf(KEY) < 0, sport + ': the API key is in the save file');
  check(T.render('*Sub*\n\n**A** <script>\n- one\n- two\n> quote') === '<p><i>Sub</i></p><p><b>A</b> &lt;script&gt;</p><ul><li>one</li><li>two</li></ul><blockquote>quote</blockquote>', sport + ': markdown rendering');
}

(which === 'all' ? ['nfl', 'nba', 'nhl', 'mlb', 'soccer'] : [which]).forEach(s => s === 'nfl' ? nfl() : core(s));
console.log(failed ? '\n' + failed + ' problems' : '\nAll story prompts look fine.');
process.exitCode = failed ? 1 : 0;

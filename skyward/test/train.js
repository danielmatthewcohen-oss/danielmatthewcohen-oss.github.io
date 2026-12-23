// Plays practice towers without a page, on several cores: node test/train.js [towers] [notebook.json] [workers]
// With "each" as the first word it plays every strategy as it stands instead: node test/train.js each [seeds] [notebook.json] [workers] [strategies,like,this]
const { Worker, isMainThread, parentPort } = require('worker_threads'), fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os');
const js = f => { try { return fs.readFileSync(path.join(__dirname, '../js', f), 'utf8') + '\n'; } catch (e) { return ''; } };
global.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
if (!isMainThread) {
  global.port = parentPort; vm.runInThisContext(js('sim.js') + js('life.js') + js('pilot.js') + `HOOK.pilotDay = pilotDay;
    port.on('message', job => { Math.random = seeded01(job.seed); startPractice(job); let r; while (!(r = practiceDay(job))); r.happy = Math.round(G.pilot.hap / G.pilot.n); port.postMessage(r); });`);
} else {
  Object.assign(global, { fs, A: process.argv.slice(2), spawn: () => new Worker(__filename), cores: os.cpus().length });
  vm.runInThisContext(js('sim.js') + js('life.js') + js('pilot.js') + js('start.js') + `(() => {
    const each = A[0] === 'each', a = each ? A.slice(1) : A, file = a[1], start = typeof START_BOOK !== 'undefined' ? START_BOOK : null; let b = tidyBook(file && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : start), left = +a[0] || (each ? 1 : 20), seed = Date.now() % 1e8, t0 = Date.now(), open = 0;
    const jobs = each ? (a[3] ? a[3].split(',') : SIDS).flatMap(s => Array.from({ length: left }, (_, i) => ({ s, g: b.s[s].g, seed: 100 + i }))) : null, sums = {};
    const line = (j, r, up) => console.log(Math.round((Date.now() - t0) / 1000) + 's', each ? '' : b.tries, j.s, each ? '' : j.own ? 'as is' : 'tweak', r.score, r.cut ? 'stopped' : '', JSON.stringify(r.at), 'pop', r.pop, 'top', r.top, fmt(r.money), 'happy', r.happy, up ? 'BETTER' : '');
    const done = () => { if (each) for (const s in sums) console.log(s.padEnd(8), (sums[s].reduce((x, y) => x + y, 0) / sums[s].length).toFixed(1)); else console.log(SIDS.map(s => s + ' ' + b.s[s].m + ' (' + b.s[s].runs + ', better ' + b.s[s].up + ')').join(', ')); process.exit(); };
    const ws = Array.from({ length: Math.min(+a[2] || cores - 2, each ? jobs.length : left) }, () => { const w = spawn(); w.on('message', r => {
      const j = w.job; w.job = null; open--; let up = false; if (each) (sums[j.s] = sums[j.s] || []).push(r.score); else { up = learn(b, j, r); if (file) fs.writeFileSync(file, JSON.stringify(b)); } line(j, r, up); give(w); }); return w; });
    function give(w) {
      let j; if (each) j = jobs.shift(); else if (left-- > 0) { const busy = {}; for (const q of ws) if (q.job) busy[q.job.s] = (busy[q.job.s] || 0) + 1; j = { ...nextJob(b, busy), seed: seed++ }; }
      if (!j) { if (!open) done(); return; } w.job = j; open++; w.postMessage(j);
    }
    ws.forEach(give);
  })();`);
}

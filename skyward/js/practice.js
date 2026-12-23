'use strict';
/* Background worker: builds practice towers out of sight, a day at a time, resting in between so the tower on screen stays smooth. */
importScripts('sim.js' + self.location.search, 'life.js' + self.location.search, 'pilot.js' + self.location.search);
HOOK.pilotDay = pilotDay;
let job = null, rest = 1, timer = 0;
function go() {
  timer = 0; if (!job) return; const t = performance.now(); let r = null;
  try { r = practiceDay(job); } catch (e) { postMessage({ error: String(e) }); job = null; return; }
  if (r) { const j = job; job = null; postMessage({ id: j.id, res: r }); return; }
  postMessage({ id: job.id, day: G.pilot.n, star: G.stars, pop: G.pop }); timer = setTimeout(go, Math.min(4000, (performance.now() - t) * rest));
}
onmessage = e => { const m = e.data; if (m.rest != null) rest = m.rest; if (m.stop) { clearTimeout(timer); timer = 0; return; } if (m.job) { job = m.job; clearTimeout(timer); Math.random = seeded01(job.seed); startPractice(job); } if (job && !timer) timer = setTimeout(go, 0); };

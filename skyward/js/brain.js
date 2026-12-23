'use strict';
/* Autopilot's memory and everything you can see of it: the notebook kept on this device, practice towers in the
   background, the card that says what it is thinking, and the Autopilot report. The learning itself is in pilot.js. */
const BOOK_KEY = 'skyward-pilot-v2'; // the rules changed, so older notes no longer apply
try { localStorage.removeItem('skyward-pilot-v1'); } catch (e) {}
let book = (() => { try { const t = localStorage.getItem(BOOK_KEY); if (t) return tidyBook(JSON.parse(t)); } catch (e) {} return tidyBook(typeof START_BOOK === 'undefined' ? null : START_BOOK); })();
const saveBook = () => { try { localStorage.setItem(BOOK_KEY, JSON.stringify(book)); } catch (e) {} };
const planName = s => STRATS[s].name, dayNow = () => Math.floor(G.tick / TPD);
let deed = '', deedAt = 0;

// ---------- flying the real tower ----------
function pickPlan(s, whole) { const q = book.s[s]; G.pilot = newPilot(s, q.g, whole); G.pilot.up = q.up; book.last = s; saveBook(); }
function takeOff() { // autopilot was just switched on
  const fresh = dayNow() < 1 && !allObjs().some(o => TYPES[o.type] && o.type !== 'lobby'), want = STRATS[prefs.strat] ? prefs.strat : '';
  if (!G.pilot || (want && G.pilot.s !== want)) pickPlan(want || chooseStrat(book), fresh);
  deed = `Going with ${planName(G.pilot.s)}. ${STRATS[G.pilot.s].desc}`; deedAt = performance.now();
}
const handsOn = () => { if (G.pilot) G.pilot.whole = false; }; // a tower you helped with doesn't count as its own work
HOOK.pilotDay = () => {
  if (!G.pilot) takeOff(); const p = G.pilot; pilotDay();
  if (p.whole && p.n >= HORIZON && !p.done) {
    p.done = 1; const r = { score: scoreOf(p), star: G.stars, at: p.at, c: p.c }, was = book.s[p.s].m; learn(book, { s: p.s, live: true }, r); saveBook();
    showToast(`Day ${HORIZON}: this tower scored ${Math.round(r.score)}. ${planName(p.s)} usually gets ${Math.round(was)}. Noted for next time, and I keep building here.`, 'auto');
  }
  const q = book.s[p.s]; if (q.up > (p.up || 0)) { p.g = { ...q.g }; p.up = q.up; showToast(`Autopilot is trying a better version of ${planName(p.s)}, worked out in practice`, 'auto'); }
  p.since = (p.since || 0) + 1; const top = bestStrat(book);
  if (!STRATS[prefs.strat] && top !== p.s && !(p.whole && p.n < HORIZON) && p.since > 20 && G.stars < 5 && book.s[top].n > 2 && book.s[top].m > q.m + 8) { pickPlan(top, false); showToast(`Autopilot is changing strategy to ${planName(top)}. It has been working better.`, 'auto'); }
};
HOOK.toast = (text, kind) => { // its everyday news goes on the card instead of piling up on screen
  if (kind === 'auto' && text.startsWith('Autopilot: ')) { deed = text.slice(11).replace(/^./, c => c.toUpperCase()); deedAt = performance.now(); if (prefs.think) return; } showToast(text, kind);
};
const KIND_WORD = { office: 'offices', condo: 'homes', hotel: 'hotel rooms', fun: 'places to go out' };
let nextUp = '', nextAt = 0;
const saving = n => `Saving for ${n.what}: ${fmt(Math.max(0, Math.min(n.cost, spare())))} of ${fmt(n.cost)}.`;
const NOTE = {
  save: saving, empty: () => 'Waiting for the empty rooms to fill before building more.', dust: () => 'Every floor is built. Enough makeovers for today, more tomorrow.',
  watch: () => 'Every floor is built. Watching how each place does before changing more.',
  done: () => 'This tower is finished. I keep the shows fresh and the prices right. Start another from the menu.',
};
function thought() {
  if (performance.now() - deedAt < 4200 && deed) return deed; const h = (G.tick % TPD) / TPH; if (!speed) return 'Paused.';
  if (h >= 22 || h < 6) return 'The builders are home for the night. Back at 6 AM.';
  if (performance.now() - nextAt > 1500) { nextAt = performance.now(); const k = nextKind(), egg = nestEgg(); nextUp = liftFund ? saving(liftFund) : egg && spare() < egg ? saving({ cost: egg, what: [count('metro') ? '' : 'the subway', count('garden') || towerTop() < 50 ? '' : 'the Sky Garden'].filter(Boolean).join(' and ') }) : apNote ? NOTE[apNote.k](apNote) : !k ? NOTE.empty() : G.money < plan().res * 1000 ? `Saving up. A floor of ${KIND_WORD[k]} is next.` : `Planning the next floor: ${KIND_WORD[k]}.`; }
  return nextUp;
}

// ---------- practice towers ----------
let worker = null, drill = null, drilling = false, noDrill = typeof Worker === 'undefined';
function runPractice() { // called a few times a second: practise only while autopilot is on and the game is in view
  const on = !noDrill && prefs.practice && G.auto && !document.hidden, rest = perf.avg > 21 ? 9 : 3;
  if (!on) { if (drilling) { drilling = false; worker.postMessage({ stop: true }); } return; } if (drilling) return; drilling = true;
  if (!worker) {
    try { worker = new Worker('js/practice.js' + (document.currentScript || document.querySelector('script[src*="pilot.js"]')).src.replace(/^[^?]*/, '')); } catch (e) { noDrill = true; drilling = false; return; }
    worker.onerror = () => { noDrill = true; drilling = false; worker = null; drill = null; };
    worker.onmessage = e => {
      const m = e.data; if (!drill || (m.id && m.id !== drill.id)) return; if (m.error) { noDrill = true; drilling = false; worker.terminate(); worker = drill = null; return; }
      if (!m.res) { drill.day = m.day; drill.star = m.star; return; }
      const up = learn(book, drill, m.res), s = drill.s; saveBook(); if (up) showToast(`Autopilot found a better way to do ${planName(s)}`, 'auto'); drill = null; if (drilling) nextDrill(); if (tab === 'pilot' && modalOpen()) showReports('pilot', true);
    };
  }
  if (drill) worker.postMessage({ rest }); else nextDrill();
}
function nextDrill() { const j = nextJob(book); drill = { ...j, id: book.tries + 1, day: 0, star: 1 }; worker.postMessage({ rest: perf.avg > 21 ? 9 : 3, job: { s: j.s, g: j.g, c: j.c, id: drill.id, seed: Math.floor(Math.random() * 1e9) } }); }

// ---------- the card ----------
function drawBrain() {
  const el = $('brain'), show = G.auto && prefs.think && G.pilot && coach < 0; el.classList.toggle('hidden', !show); if (!show) return;
  setHTML(el, `${icon(STRATS[G.pilot.s].icon)}<span><b>${planName(G.pilot.s)}</b><em>${esc(thought())}</em>${drill && drilling ? `<small>Practicing ${planName(drill.s)}, day ${drill.day || 1}</small><span class="track"><i style="width:${(drill.day || 0) / HORIZON * 100}%"></i></span>` : ''}</span>`);
}

// ---------- the report ----------
TABS.splice(1, 0, ['pilot', 'Autopilot']);
const swRow = (k, t, s) => `<button class="set" data-sw="${k}" role="switch" aria-checked="${!!prefs[k]}"><span><b>${t}</b><small>${s}</small></span><i class="sw${prefs[k] ? ' on' : ''}"></i></button>`;
const bestDay = q => { const k = [5, 4, 3, 2].find(n => q.at[n]); return k ? `${k} stars by day ${q.at[k]}` : ''; };
BODY.pilot = () => {
  const p = G.pilot, top = bestStrat(book), ups = SIDS.reduce((a, s) => a + book.s[s].up, 0), free = !STRATS[prefs.strat], order = SIDS.slice().sort((a, b) => book.s[b].m - book.s[a].m);
  return `<div class="pilot"><div>${icon('auto')}<span><b>${G.auto && p ? `Running this tower: ${planName(p.s)}` : 'Autopilot is off'}</b><small>${G.auto && p ? (p.whole && p.n < HORIZON ? `Day ${p.n} of ${HORIZON}. It will be scored like the practice towers.` : STRATS[p.s].desc) : 'Turn it on and it builds, prices and runs the tower for you.'}</small></span></div><button class="btn ${G.auto ? '' : 'pri'}" data-pilot="flip">${G.auto ? 'Turn off' : 'Turn on'}</button></div>
    <div class="tiles">${tile('Practice towers', book.tries.toLocaleString(), book.towers ? `and ${plural(book.towers, 'real one')}` : 'built out of sight')}${tile('Best score', book.s[top].n ? Math.round(book.s[top].m) : '–', book.s[top].n ? planName(top) : 'still learning')}${tile('Improvements', ups, 'kept so far')}</div>
    <h4>How it is getting better</h4><div id="c4">${soon('Its best score')}</div><p class="sub">The score says how close a tower got to five stars over its first ${HORIZON} days, out of 100. A change that looks good has to prove itself on three more towers before it is kept.</p>
    <h4>Strategy</h4><div class="plans"><button data-plan="" class="${free ? 'on' : ''}">${icon('auto')}<span><b>Let it decide</b><small>Mostly uses what works best. About one tower in four tries another.</small></span></button>${order.map(s => {
      const q = book.s[s], t = bestDay(q); return `<button data-plan="${s}" class="${prefs.strat === s ? 'on' : ''}">${icon(STRATS[s].icon)}<span><b>${planName(s)}${p && G.auto && p.s === s ? '<u>in use</u>' : ''}</b><small>${STRATS[s].desc}</small>${q.n ? `<span class="score"><span class="track"><i style="width:${clamp(q.m, 2, 100)}%"></i></span><b>${Math.round(q.m)}</b></span><small>${t ? t + ', ' : ''}${plural(q.runs + q.live, 'tower')} tried</small>` : '<small>Not tried yet</small>'}</span></button>`;
    }).join('')}</div>
    <h4>What it has learned</h4>${book.notes.length ? `<ul class="learned">${book.notes.slice(0, 8).map(n => `<li>${icon(STRATS[n.s].icon)}<span>${GENES[n.k][n.up ? 2 : 3]}<small>${planName(n.s)}, after ${plural(n.n, 'tower')}</small></span></li>`).join('')}</ul>` : '<p class="sub">Nothing yet. Lessons show up here once a change proves itself.</p>'}
    <h4>Latest towers</h4><table><tr><th>Strategy</th><th>Reached</th><th>Score</th></tr>${book.log.slice(0, 8).map(l => `<tr><td>${planName(l.s)}${l.live ? ' (real)' : ''}</td><td>${l.star} stars${l.day ? ', day ' + l.day : ''}</td><td>${Math.round(l.score)}${l.up ? ', kept' : ''}</td></tr>`).join('') || '<tr><td colspan="3">None yet.</td></tr>'}</table>
    <h4>Settings</h4>${swRow('practice', 'Practice in the background', noDrill ? 'This browser can\'t do this.' : 'Only while autopilot is on and the game is open. Uses some battery.')}${swRow('think', 'Show what it is thinking', 'The small card at the top left.')}<div class="btns"><button class="btn" data-pilot="forget">Forget what this device learned</button></div>`;
};
function drawCurve() {
  const c = book.curve; if (!$('c4') || c.length < 2) return; const a = c[0][0], z = c[c.length - 1][0], n = Math.min(40, z - a + 1), xs = Array.from({ length: n }, (_, i) => Math.round(a + (z - a) * i / Math.max(1, n - 1)));
  let j = 0; chart($('c4'), { days: xs, unit: 'Tower ', series: [{ name: 'Best score', data: xs.map(x => { while (j < c.length - 1 && c[j + 1][0] <= x) j++; return c[j][1]; }) }], value: v => (Math.round(v * 10) / 10).toFixed(1) });
}
MB.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
  if (d.pilot === 'flip') { toggleAuto(); showReports('pilot', true); }
  if (d.pilot === 'forget') ask('Forget what it learned?', 'Autopilot goes back to what it knew when you first played. Your towers stay as they are.', 'Forget', () => { try { localStorage.removeItem(BOOK_KEY); } catch (e2) {} book = tidyBook(typeof START_BOOK === 'undefined' ? null : START_BOOK); if (worker) worker.terminate(); worker = drill = null; drilling = false; showReports('pilot', true); });
  if (d.plan != null) { prefs.strat = d.plan; savePrefs(); if (d.plan && G.auto && (!G.pilot || G.pilot.s !== d.plan)) { pickPlan(d.plan, false); deed = `Switching to ${planName(d.plan)}.`; deedAt = performance.now(); save(); } showReports('pilot', true); }
});

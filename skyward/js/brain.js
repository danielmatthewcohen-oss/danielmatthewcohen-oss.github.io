'use strict';
/* Autopilot's memory and everything you can see of it: the notebook kept on this device, practice towers in the
   background, the card that says what it is thinking, and the Autopilot page. The learning itself is in pilot.js. */
const BOOK_KEY = 'skyward-pilot-v3'; // the rules changed, so older notes no longer apply
try { for (const k of ['skyward-pilot-v1', 'skyward-pilot-v2']) localStorage.removeItem(k); } catch (e) {}
let book = (() => { try { const t = localStorage.getItem(BOOK_KEY); if (t) return tidyBook(JSON.parse(t)); } catch (e) {} return tidyBook(typeof START_BOOK === 'undefined' ? null : START_BOOK); })();
const saveBook = () => { try { localStorage.setItem(BOOK_KEY, JSON.stringify(book)); } catch (e) {} };
const planName = s => STRATS[s].name, dayNow = () => Math.floor(G.tick / TPD);
let deed = '', deedAt = 0;

// ---------- flying the real tower ----------
function pickPlan(s, whole) { const q = book.s[s]; G.pilot = newPilot(s, q.g, whole); G.pilot.up = q.up; book.last = s; saveBook(); }
function takeOff() { // autopilot was just switched on
  const fresh = dayNow() < 1 && !allObjs().some(o => TYPES[o.type] && o.type !== 'lobby'), Q = onQuest(), want = STRATS[prefs.strat] ? prefs.strat : Q ? Q[0] : '';
  if (!G.pilot || (want && G.pilot.s !== want)) pickPlan(want || chooseStrat(book), fresh); questPlan();
  deed = `Going with ${planName(G.pilot.s)}. ${STRATS[G.pilot.s].desc}`; deedAt = performance.now();
}
const onQuest = () => G.sc && !G.sc.done && SCEN[G.sc.id].strat; // a scenario comes with its own idea of how to play
function questPlan() { const Q = onQuest(), p = G.pilot; if (!Q || !p) return; p.whole = false; if (p.s === Q[0]) p.g = { ...p.g, ...Q[1] }; }
const handsOn = () => { if (G.pilot) G.pilot.whole = false; }; // a tower you helped with doesn't count as its own work
HOOK.pilotDay = () => {
  if (!G.pilot) takeOff(); const p = G.pilot; pilotDay();
  if (p.whole && p.n >= HORIZON && !p.done) {
    p.done = 1; const r = { score: scoreOf(p), star: G.stars, at: p.at, c: p.c }, was = book.s[p.s].m; learn(book, { s: p.s, live: true }, r); saveBook();
    showToast(`Day ${HORIZON}: this tower scored ${Math.round(r.score)}. ${planName(p.s)} usually gets ${Math.round(was)}. Noted for next time, and I keep building here.`, 'auto');
  }
  const q = book.s[p.s]; if (q.up > (p.up || 0)) { p.g = { ...q.g }; p.up = q.up; questPlan(); if (prefs.alerts === 'all') showToast(`Autopilot is trying a better version of ${planName(p.s)}, worked out in practice`, 'auto'); }
  p.since = (p.since || 0) + 1; const top = bestStrat(book);
  if (!STRATS[prefs.strat] && !onQuest() && top !== p.s && !(p.whole && p.n < HORIZON) && p.since > 20 && G.stars < 5 && book.s[top].n > 2 && book.s[top].m > q.m + 8) { pickPlan(top, false); showToast(`Autopilot is changing strategy to ${planName(top)}. It has been working better.`, 'auto'); }
};
const popUp = o => !(o && o.q) || prefs.alerts === 'all'; // news that changes nothing stays in the log, unless someone wants to see it all
HOOK.toast = (text, kind, o) => { // its everyday news goes on the card instead of piling up on screen
  if (kind === 'auto' && text.startsWith('Autopilot: ')) { deed = text.slice(11).replace(/^./, c => c.toUpperCase()); deedAt = performance.now(); if (prefs.think) return; }
  if (!popUp(o)) return; const page = o && o.page;
  const l = G.log[0], at = l && l.text === text ? l : 0; showToast(text, kind, { more: o && o.more, ic: at && kind !== 'big' && ICON[at.k] ? at.k : '', go: page ? () => showReports(page) : at && at.id && G.objs[at.id] && speed < 4 ? () => selectObj(at.id, true) : null }); // news about a room leads there
};
const KIND_WORD = { office: 'offices', condo: 'homes', hotel: 'hotel rooms', fun: 'places to go out' };
let nextUp = '', nextAt = 0;
const NOTE = {
  empty: n => `Waiting for the empty rooms to fill. Then ${n}.`, dust: n => `Enough makeovers for today. Next up: ${n}.`, watch: n => `Watching how the new places do. Next up: ${n}.`,
  done: () => 'We own the whole block and every floor is built. I keep swapping the weakest rooms for better ones.',
};
let buildNext = null, buildAt = -1e9;
function nextBuild() { // what goes up next, whatever the hour: a floor, a big room, a permit or a lot. small once the whole block is built
  if (performance.now() - buildAt < 1500) return buildNext; buildAt = performance.now(); const o = canGrow() && offers()[0];
  return buildNext = apNote && apNote.k === 'save' ? { what: apNote.what } : towerTop() < G.top ? { what: `a floor of ${KIND_WORD[floorKind()]}` } : G.jar ? { what: G.jar.what } : o ? { what: o.name } : { what: 'better rooms on the oldest floors', small: 1 };
}
const jarText = () => `Saving for ${G.jar.what}: ${fmt(G.jar.n)} of ${fmt(G.jar.cost)}.`; // real money, set aside: nothing else is paid from it
function thought() {
  if (performance.now() - deedAt < 4200 && deed) return deed; const h = (G.tick % TPD) / TPH; if (!speed) return 'Paused.';
  const n = nextBuild(); if (h >= 22 || h < 6) return G.jar ? `The builders are home for the night. ${fmt(G.jar.n)} of ${fmt(G.jar.cost)} is saved for ${G.jar.what}.` : `The builders are home for the night. ${h >= 22 ? 'Tomorrow' : 'This morning'}: ${n.what}.`;
  if (performance.now() - nextAt > 1500) { nextAt = performance.now(); const k = nextKind(), short = apNote && apNote.k === 'save'; nextUp = G.jar ? `${jarText()}${short && apNote.what !== G.jar.what ? ` Meanwhile, ${apNote.what} is next.` : ''}` : short ? `Next: ${apNote.what}, once there is ${fmt(G.money - spare() + apNote.cost)} in the bank.` : apNote ? (apNote.k === 'done' && !n.small ? NOTE.watch(n.what) : NOTE[apNote.k](n.what)) : !k ? NOTE.empty(n.what) : `Planning the next floor: ${KIND_WORD[k]}.`; }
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
      const up = learn(book, drill, m.res), s = drill.s; saveBook(); if (up) showToast(`Autopilot found a better way to do ${planName(s)}`, 'auto'); drill = null; if (drilling) nextDrill();
    };
  }
  if (drill) worker.postMessage({ rest }); else nextDrill();
}
function nextDrill() { const j = nextJob(book); drill = { ...j, id: book.tries + 1, day: 0, star: 1 }; worker.postMessage({ rest: perf.avg > 21 ? 9 : 3, job: { s: j.s, g: j.g, c: j.c, id: drill.id, seed: Math.floor(Math.random() * 1e9) } }); }

// ---------- the card ----------
function drawBrain() {
  const el = $('brain'), show = G.auto && prefs.think && G.pilot && coach < 0; el.classList.toggle('hidden', !show); if (!show) return;
  setHTML(el, `${icon(STRATS[G.pilot.s].icon)}<span><b>${planName(G.pilot.s)}</b><em>${esc(thought())}</em></span>`);
}
$('brain').onclick = () => { Sound.play('tap'); tapPage('pilot/plan'); };

// ---------- the page ----------
const swRow = (k, t, s) => `<button class="set" data-sw="${k}" role="switch" aria-checked="${!!prefs[k]}"><span><b>${t}</b><small>${s}</small></span><i class="sw${prefs[k] ? ' on' : ''}"></i></button>`;
const bestDay = q => { const k = [5, 4, 3, 2].find(n => q.at[n]); return k ? `${k} stars by day ${q.at[k]}` : ''; };
BODY.plan = () => {
  const p = G.pilot, free = !STRATS[prefs.strat], order = SIDS.slice().sort((a, b) => book.s[b].m - book.s[a].m), mine = Object.keys(G.hold || {}).filter(t => TYPES[t] && G.hold[t]).length;
  return `<div class="pilot"><div>${icon('auto')}<span><b>${G.auto && p ? planName(p.s) : 'Autopilot is off'}</b><small>${G.auto && p ? (p.whole && p.n < HORIZON ? `Day ${p.n} of ${HORIZON}. This tower will get a score.` : STRATS[p.s].desc) : 'Turn it on and it builds, prices and runs the tower for you.'}</small></span></div><button class="btn ${G.auto ? '' : 'pri'}" data-pilot="flip">${G.auto ? 'Turn off' : 'Turn on'}</button></div>
    ${G.auto ? `<p class="sub">${mine ? `You set the prices of ${plural(mine, 'kind')} of rooms, and it leaves those alone.` : 'It also sets the prices. Pick one yourself and it leaves that one alone.'}</p><button class="link" data-tab="prices">Prices</button>` : ''}
    ${G.auto && G.jar ? `<h4>Savings jar</h4><div class="job now">${icon('coins')}<span><b>${esc(G.jar.what.replace(/^(a|an|the) /, '').replace(/^./, c => c.toUpperCase()))}</b><small>${fmt(G.jar.n)} of ${fmt(G.jar.cost)}. Part of all income goes in, and nothing else is paid from it.</small><span class="track"><i style="width:${Math.round(100 * G.jar.n / G.jar.cost)}%"></i></span></span></div>` : ''}<h4>Strategy</h4><div class="plans"><button data-plan="" class="${free ? 'on' : ''}">${icon('auto')}<span><b>Let it decide</b><small>Mostly uses what works best. About one tower in four tries another.</small></span></button>${order.map(s => {
      const q = book.s[s], t = bestDay(q); return `<button data-plan="${s}" class="${prefs.strat === s ? 'on' : ''}">${icon(STRATS[s].icon)}<span><b>${planName(s)}${p && G.auto && p.s === s ? '<u>in use</u>' : ''}</b><small>${STRATS[s].desc}</small>${q.n ? `<span class="score"><span class="track"><i style="width:${clamp(q.m, 2, 100)}%"></i></span><b>${Math.round(q.m)}</b></span><small>${t ? t + ', ' : ''}${plural(q.runs + q.live, 'tower')} tried</small>` : '<small>Not tried yet</small>'}</span></button>`;
    }).join('')}</div><h4>Settings</h4>${swRow('think', 'Show what it is thinking', 'The small card at the top left.')}`;
};
BODY.learn = () => {
  const top = bestStrat(book), ups = SIDS.reduce((a, s) => a + book.s[s].up, 0);
  return `<div class="tiles three">${tile('Practice towers', book.tries.toLocaleString(), book.towers ? `and ${plural(book.towers, 'real one')}` : 'out of sight')}${tile('Best score', book.s[top].n ? Math.round(book.s[top].m) : '–', book.s[top].n ? planName(top) : 'still learning')}${tile('Improvements', ups, 'kept so far')}</div>
    ${drill && drilling ? `<div class="job now">${icon('spark')}<span><b>Practicing ${planName(drill.s)}</b><small>Day ${drill.day || 1} of ${HORIZON}</small><span class="track"><i style="width:${Math.round((drill.day || 0) / HORIZON * 100)}%"></i></span></span></div>` : ''}
    <h4>How it is getting better</h4><div id="c4">${soon('Its best score')}</div><p class="sub">The score says how close a tower got to five stars in its first ${HORIZON} days, out of 100. A change has to prove itself on three more towers before it is kept.</p>
    <h4>What it has learned</h4>${book.notes.length ? `<ul class="learned">${book.notes.slice(0, 8).map(n => `<li>${icon(STRATS[n.s].icon)}<span>${GENES[n.k][n.up ? 2 : 3]}<small>${planName(n.s)}, after ${plural(n.n, 'tower')}</small></span></li>`).join('')}</ul>` : '<p class="sub">Nothing yet. Lessons show up here once a change proves itself.</p>'}
    <h4>Latest towers</h4><table><tr><th>Strategy</th><th>Reached</th><th>Score</th></tr>${book.log.slice(0, 8).map(l => `<tr><td>${planName(l.s)}${l.live ? ' (real)' : ''}</td><td>${l.star} stars${l.day ? ', day ' + l.day : ''}</td><td>${Math.round(l.score)}${l.up ? ', kept' : ''}</td></tr>`).join('') || '<tr><td colspan="3">None yet.</td></tr>'}</table>
    <h4>Settings</h4>${swRow('practice', 'Practice in the background', noDrill ? 'This browser can\'t do this.' : 'Only while autopilot is on and the game is open. Uses some battery.')}<div class="btns"><button class="btn" data-pilot="forget">Forget what it learned</button></div>`;
};
function drawCurve() {
  const c = book.curve; if (!$('c4') || c.length < 2) return; const a = c[0][0], z = c[c.length - 1][0], n = Math.min(40, z - a + 1), xs = Array.from({ length: n }, (_, i) => Math.round(a + (z - a) * i / Math.max(1, n - 1)));
  let j = 0; chart($('c4'), { days: xs, unit: 'Tower ', series: [{ name: 'Best score', data: xs.map(x => { while (j < c.length - 1 && c[j + 1][0] <= x) j++; return c[j][1]; }) }], value: v => (Math.round(v * 10) / 10).toFixed(1) });
}
function pilotClick(d) { // taps on the Autopilot page; true when it was one of ours
  if (d.pilot === 'flip') toggleAuto();
  else if (d.pilot === 'forget') ask('Forget what it learned?', 'Autopilot goes back to what it knew when you first played. Your towers stay as they are.', 'Forget', () => { try { localStorage.removeItem(BOOK_KEY); } catch (e2) {} book = tidyBook(typeof START_BOOK === 'undefined' ? null : START_BOOK); if (worker) worker.terminate(); worker = drill = null; drilling = false; refreshPanel(true); });
  else if (d.plan != null) { prefs.strat = d.plan; savePrefs(); if (d.plan && G.auto && (!G.pilot || G.pilot.s !== d.plan)) { pickPlan(d.plan, false); deed = `Switching to ${planName(d.plan)}.`; deedAt = performance.now(); save(); } } else return false;
  refreshPanel(true); return true;
}

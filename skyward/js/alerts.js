'use strict';
/* The card at the top: fires, offers and damage, whenever there is something to decide. Other news passes by as a
   message, and goal news shows on the goal card. Also the sounds and effects that go with them. The rules behind it all are in life.js and events.js. */
let speedWas = 0, quakeEnd = 0, bulletin = null, bulletinEnd = 0, letGo = '', shake = { t: 1, len: 1, a: 0 };
const slowDown = n => { if (!G.auto && speed > n) { speedWas = speedWas || speed; setSpeed(n); } }; // enough time to read and react
const pressing = () => burning().length || (G.ev && (G.ev.ask || (G.ev.k === 'blackout' && !G.ev.paid)) && letGo !== G.ev.k + G.ev.t0) || performance.now() < quakeEnd || (!G.auto && unpaid().length && letGo !== 'hurt' && performance.now() < bulletinEnd);
let mull = null; // a question autopilot is about to answer. It waits a moment, so that you can get in first
const mullText = () => `Autopilot will say ${G.ev.cost > spare() ? 'no' : 'yes'} in ${Math.max(1, Math.ceil((mull.end - performance.now()) / 1000))} s`;
HOOK.ponder = ev => { if (quiet || !started || document.hidden || !(ev.k === 'cast' || ev.k === 'protest')) return false; if (!mull || mull.ev !== ev) { if (G.tick > ev.t0) return false; mull = { ev, end: performance.now() + 20000 }; } return performance.now() < mull.end; };
function mullCheck() { if (!mull) return; const ev = mull.ev; if (G.ev !== ev || !ev.ask || !G.auto) { mull = null; return; } if (performance.now() < mull.end) return; mull = null; apAnswer(); drawAlert(); }
HOOK.event = e => {
  if (e.k === 'fire') { if (!G.auto) { Sound.play('alarm'); slowDown(2); } }
  else if (e.k === 'vip') { if (!G.auto || speed < 3) Sound.play('ooh'); if (lastToast && lastToast.isConnected && !lastToast.onclick) toastGo(lastToast, () => { if (!e.p.dead) selectPerson(e.p, true); }); }
  else if (e.k === 'chopper') { if (speed && View.chopper(e.vip) && speed < 4) { const s = View.project(G.pad.x + 6, (padFloor() + 1) * 3 + 2); if (s.x > -80 && s.x < View.W + 80 && s.y > -80 && s.y < View.H + 80) Sound.play('heli'); } }
  else if (e.k === 'vipCall') { aimAt = 0; if (e.V.for && !G.auto) Sound.play('ring'); }
  else if (e.k === 'rave' || e.k === 'famous') { fireworks(8); Sound.play('ooh'); } else if (e.k === 'caught' || e.k === 'find') Sound.play('coin');
  else if (e.k === 'news' && !popUp(e)) { if (isGoal(e)) pulseAim(); } // it is in the log
  else if (e.k === 'news' && e.quake && !e.q) { bulletin = e; bulletinEnd = performance.now() + 14000; letGo = ''; if (!e.q) slowDown(2); } // the card of its own says it
  else if (e.k === 'news') { if (e.bad) { bulletin = e; bulletinEnd = performance.now() + 14000; } tellNews(e); if (e.bad) { letGo = ''; if (hurtRooms().length || (G.halt > G.tick)) slowDown(2); } if (speed < 4 || !G.auto) Sound.play(e.good ? 'ooh' : e.bad ? 'bad' : 'coin'); }
  else if (e.k === 'ev') { letGo = ''; if (e.ev.ask) { bulletin = null; slowDown(2); Sound.play('ring'); } else if (e.ev.k === 'blackout') slowDown(2); }
  else if (e.k === 'quake') { Sound.play('rumble'); if (!calm()) shake = { t: 0, len: clamp(1.6 + (e.m - 3.4) * 1.1, 1.4, 5), a: clamp(5 + (e.m - 3.6) * 6, 4, 24) }; for (const u of e.hit) dust(u); View.jolt(e.m); if (!e.after) { quakeEnd = performance.now() + 5200; if (speed > 2) { speedWas = speedWas || speed; setSpeed(2); } } const at = slot; setTimeout(() => { if (slot === at) quakeCard(e); }, calm() ? 300 : Math.min(2600, shake.len * 700)); }
  else if (e.k === 'dark') Sound.play('down'); else if (e.k === 'splash') Sound.play('splash'); else if (e.k === 'party') { fireworks(10); if (speed < 4) Sound.play('ooh'); }
  else if (e.k === 'bolt') { Sound.play('thunder'); View.bolt(); }
  drawAlert();
};
const isGoal = e => e.goal || e.title === 'Goal met';
function tellNews(e) { // one line that passes by; tap it to go there
  if (isGoal(e) && !$('aim').classList.contains('hidden') && $('aim').offsetWidth) return pulseAim(); if (e.bad && !G.auto && hurtRooms().length) return; // the card says it already
  const go = e.page ? () => showReports(e.page) : e.id && G.objs[e.id] ? () => selectObj(e.id, true) : e.street && View.plaza() != null ? () => { closePanel(); flyTo(View.plaza() + 3, 5, clamp(innerWidth / 34, 16, 40)); } : null; showToast(e.title, 'news', { ic: e.ic, more: e.text, go });
}
function shakeCam(dt) { // where the view is thrown this frame, in world units: as many points on the screen from far away as from close by
  if (shake.t >= shake.len) return null; shake.t += dt; const k = shake.a / cam.z * Math.pow(Math.max(0, 1 - shake.t / shake.len), 1.4), t = shake.t; if (speed && Math.random() < dt * 9) { const L = shafts(), s = L[Math.floor(Math.random() * L.length)]; if (s) dust({ x: s.x, w: 3, f: s.bot + Math.random() * (s.top - s.bot) }); }
  return [k * (Math.sin(t * 47) + .6 * Math.sin(t * 71 + 1)), k * .55 * Math.sin(t * 59 + 2)];
}
const OFFER = {
  banquet: ev => ({ ic: 'cheers', b: `${esc(ev.who)} ${/s$/.test(ev.who) ? 'want' : 'wants'} to hold a banquet`, s: `${ev.n} guests at 6 tonight, for about ${fmt(ev.pay)}. More if the elevators keep up`, yes: 'Host it' }),
  film: ev => ({ ic: 'film', b: `A crew wants to film "${esc(ev.title)}" here`, s: `${fmt(ev.pay)} for the day and more fame, but fewer visitors get through`, yes: 'Let them film' }),
  festival: ev => ({ ic: 'flag', b: 'A street festival is looking for a sponsor', s: 'Two days of stalls and music, and far more visitors', yes: `Sponsor, ${fmt(ev.cost)}`, off: G.money < ev.cost }),
};
function alertCard() { // the most pressing thing right now
  const fire = burning(), ev = G.ev, now = performance.now(); if (now < quietTill) return null; const b = (al, text, pri, off) => `<button class="btn${pri ? ' pri' : ''}" data-al="${al}"${off ? ' disabled' : ''}>${text}</button>`;
  if (fire.length && !G.auto) {
    const n = fire.reduce((a, u) => a + objsOf('guard').reduce((q, o) => q + o.people.filter(p => p.busy === u.id).length, 0), 0), F = [...new Set(fire.map(u => flName(u.f)))];
    return { ic: 'flame', b: `Fire on ${F.slice(0, 3).join(', ')}${F.length > 3 ? ' and more' : ''}`, s: engine ? 'The city fire crew is on its way' : n ? `${plural(n, 'guard')} on it` : count('guard') ? 'No free guards nearby' : 'You have no Security Office', h: b('see', 'Show me') + (engine ? '' : b('crew', `Fire crew, ${fmt(engineCost())}`, 1, G.money < engineCost())) };
  }
  if (ev && ev.ask && OFFER[ev.k]) { const o = OFFER[ev.k](ev); return { ...o, cls: 'good', h: b('no', o.no || 'No thanks') + b('yes', o.yes, 1, o.off) }; }
  if (evOn('blackout') && !G.auto && letGo !== ev.k + ev.t0) return { ic: 'bolt', b: ev.paid ? 'The generator is starting up' : 'Power cut', s: ev.paid ? 'Lights on in a few minutes' : `Elevators are stuck. Back at about ${clockAt(ev.end)}`, h: ev.paid ? b('ok', 'OK') : b('ok', 'Wait') + b('gen', `Rent a generator, ${fmt(ev.cost)}`, 1, G.money < ev.cost) };
  const H = unpaid().filter(u => !u.broke); if (H.length && !G.auto && letGo !== 'hurt') { const w = H.every(u => u.how === 'w'), J = H.filter(u => u.jam).length, n = H.length - J, all = mendAll(), least = Math.min(...H.map(repairCost)); return { ic: w ? 'drop' : 'quake', b: bulletin && bulletin.bad && now < bulletinEnd ? esc(bulletin.title) : 'Repairs needed', s: w ? `${plural(n, 'room')} under water. It drains by itself in three days` : `${[n ? `${plural(n, 'room')} closed` : '', J ? `${plural(J, 'elevator')} jammed` : ''].filter(Boolean).join(', ')}. ${n ? 'Tenants wait four days, then leave' : 'Nobody can ride it'}`, h: b('hurt', 'Show me') + b('later', 'Later') + b('mend', w ? `Pump out, ${fmt(all)}` : all > G.money ? 'Repair what we can' : `Repair all, ${fmt(all)}`, 1, G.money < least) }; }
  return null;
}
function drawAlert() {
  const el = $('alert'), c = started ? alertCard() : null; if (speedWas && !pressing()) { if (speed === 2) setSpeed(speedWas); speedWas = 0; } // back to the speed they were playing at
  el.classList.toggle('hidden', !c); if (!c) return; el.classList.toggle('good', c.cls === 'good'); setHTML(el, `${icon(c.ic)}<span><b>${c.b}</b><small>${c.s}</small>${mull && G.ev === mull.ev ? '<small class="mull"></small>' : ''}</span>${c.h}`); { const m = el.querySelector('.mull'); if (m && mull) m.textContent = mullText(); } const tall = el.offsetHeight + 'px'; if (drawAlert.h !== tall) document.documentElement.style.setProperty('--al', drawAlert.h = tall); // messages line up under it
}
$('alert').addEventListener('click', e => {
  const q = e.target.closest('[data-al]'); if (!q) return; Sound.play('tap'); const k = q.dataset.al, F = burning()[0], ev = G.ev;
  if (k === 'see' && F) selectObj(F.id, true); if (k === 'crew') callEngine();
  if (k === 'yes' || k === 'no') { mull = null; lead = ''; byHand = 1; } if (k === 'yes' && answer(true)) Sound.play('coin'); if (k === 'no') answer(false); byHand = 0; if (k === 'gen') generator(); if (k === 'mend' && repairAll()) { Sound.play('build'); bulletinEnd = 0; } if (k === 'later') { letGo = 'hurt'; bulletinEnd = 0; }
  if (k === 'hurt') { const L = unpaid(), i = L.findIndex(u => u.id === selected); if (L.length) selectObj(L[(i + 1) % L.length].id, true); }
  if (k === 'ok') { if (evOn('blackout')) letGo = ev.k + ev.t0; }
  if (k !== 'see' && k !== 'hurt') save(); updateHud(); drawAlert();
});
function quakeCard(e) { // what it did, in numbers
  if (modalOpen() || (e.after && e.hit.length < 4)) return; const closed = e.hit.length, cost = mendAll(), n = unpaid().length, T = [['Rooms closed', closed], ['Elevators jammed', e.jams.length], ['Fires', e.fires], ['Rooms lost', e.lost]].filter((q, i) => q[1] || !i);
  moment(`<h3>${e.after ? 'Aftershock' : 'Earthquake'}, magnitude ${MAG(e.m)}</h3><div class="tiles ${['', 'one', 'two', 'three', 'four'][T.length]}">${T.map(([l, v]) => tile(l, v)).join('')}</div><p>${!n ? 'The frame held.' : `Repairs cost about ${fmt(cost)}, and ${G.auto ? `autopilot is calling the crews. ${crewsOf()} can work at a time, so it takes about ${plural(repairDays(n), 'day')}` : `with ${crewsOf()} crews it takes about ${plural(repairDays(n), 'day')}. Tenants wait four days, then leave`}.`}${G.damp ? ' The dampers took the worst of it.' : ''}</p>${n ? `<div class="btns">${G.auto ? '' : `<button class="btn pri" data-mo="mend">${cost > G.money ? 'Repair what we can' : `Repair all, ${fmt(cost)}`}</button>`}<button class="btn" data-mo="hurt">Show me the damage</button></div>` : ''}`, G.auto ? 14 : 24, 'low');
}
function toDamage() { const L = wrecks(); if (!L.length) return; const i = L.findIndex(u => u.id === selected); selectObj(L[(i + 1) % L.length].id, true); }
function repairLine(line) { // on the goal card until the last crack is filled
  const Q = G.quake, L = Q ? wrecks() : 0; if (!L || !L.length) return ''; const n = Math.max(Q.n, L.length), done = n - L.length, free = L.filter(o => !o.fix).length; return line('fix', 'Earthquake repairs', free && !G.auto ? `${plural(free, 'place')} still to pay for, ${fmt(mendAll())}` : `${done} of ${n} done, ${plural(L.filter(atWork).length, 'crew')} at work`, done / n, 'fixl');
}
function resetAlerts() { quakeEnd = speedWas = bulletinEnd = quietTill = 0; $('toasts').replaceChildren(); bulletin = null; letGo = ''; shake.t = shake.len; }

// ---------- the setting ----------
const eventsHTML = () => `<h4>Alerts</h4><div class="set wrap"><span>What pops up<small>Everything else is in the News on the Today page</small></span><div class="seg">${[['key', 'What matters'], ['all', 'Everything']].map(([k, n]) => `<button data-alerts="${k}" class="${(prefs.alerts || 'key') === k ? 'on' : ''}" aria-pressed="${(prefs.alerts || 'key') === k}"><b>${n}</b></button>`).join('')}</div></div>
    <h4>Surprises</h4><div class="set wrap"><span>How often<small>Banquets, film crews, game nights, rallies, storms and more</small></span><div class="seg">${OFTEN.map(([n], i) => `<button data-often="${i}" class="${G.often === i ? 'on' : ''}" aria-pressed="${G.often === i}"><b>${n}</b></button>`).join('')}</div></div>
    <button class="set${G.often ? '' : ' idle'}" data-life="1" role="switch" aria-checked="${!G.calm && !!G.often}"${G.often ? '' : ' disabled'}><span>Disasters and crime<small>${G.often ? 'Fires, earthquakes, storms, power cuts, floods and thieves' : 'Surprises are off, so these are too'}</small></span><i class="sw${G.calm || !G.often ? '' : ' on'}"></i></button>`;
function eventsClick(d) { // true when the menu has to be drawn again
  if (d.alerts) { prefs.alerts = d.alerts; savePrefs(); return true; } if (d.often != null) setOften(+d.often); else if (d.life != null) { G.calm = !G.calm; if (G.calm) endTrouble(false); } else return false;
  prefs.often = G.often; prefs.peace = !!G.calm; savePrefs(); save(); drawAlert(); return true;
}
const likeLastTime = () => { if (isInt(prefs.often, 0, 3)) G.often = prefs.often; G.calm = !!prefs.peace; }; // a new tower starts with the settings of the last one

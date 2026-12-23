'use strict';
/* Start-up, the main loop, and keeping the frame rate smooth. */
HOOK.money = (u, n) => { if (u.f == null) return; floater(u.x + u.w / 2, u.f * 3 + 2.6, '+' + fmt(n)); if (speed < 4) Sound.play('coin'); };
HOOK.stars = n => { Sound.play('star'); fireworks(12); buildDock(); updateHud(); };
HOOK.icon = () => { Sound.play('star'); fireworks(30); setTimeout(showIcon, 1500); };
HOOK.event = e => {
  if (e.k === 'fire') { if (!G.auto) { Sound.play('alarm'); if (speed > 2) { speedWas = speed; setSpeed(2); } } } // slow down enough to react
  else if (e.k === 'out') { if (speedWas && !burning().length) { if (speed === 2) setSpeed(speedWas); speedWas = 0; } }
  else if (e.k === 'vip') { if (!G.auto || speed < 3) { vipUntil = performance.now() + 14000; Sound.play('ooh'); } }
  else if (e.k === 'rave') { fireworks(8); Sound.play('ooh'); } else if (e.k === 'lanterns') { if (speed < 4) Sound.play('ooh'); } else if (e.k === 'caught' || e.k === 'find') Sound.play('coin');
  drawAlert();
};
let speedWas = 0, vipUntil = 0;
function drawAlert() { // a card with something to do about it
  const el = $('alert'), L = started ? burning() : [], hot = L.length && !G.auto, star = !hot && vip && !vip.dead && performance.now() < vipUntil; el.classList.toggle('hidden', !(hot || star)); el.classList.toggle('vip', !!star); if (!hot && !star) return;
  if (star) return setHTML(el, `${icon('crown')}<span><b>${esc(vip.name)} is here</b><small>${esc(vip.vip.replace(/^./, c => c.toUpperCase()))}, looking around</small></span><button class="btn pri" data-al="vip">Follow</button><button class="btn" data-al="ok">OK</button>`);
  const n = L.reduce((a, u) => a + objsOf('guard').reduce((b, o) => b + o.people.filter(p => p.busy === u.id).length, 0), 0), F = [...new Set(L.map(u => flName(u.f)))];
  setHTML(el, `${icon('flame')}<span><b>Fire on ${F.slice(0, 3).join(', ')}${F.length > 3 ? ' and more' : ''}</b><small>${engine ? 'The city fire crew is on its way' : n ? `${plural(n, 'guard')} on it` : count('guard') ? 'No free guards nearby' : 'You have no Security Office'}</small></span><button class="btn" data-al="see">Show me</button>${engine ? '' : `<button class="btn pri" data-al="crew" ${G.money < engineCost() ? 'disabled' : ''}>Fire crew, ${fmt(engineCost())}</button>`}`);
}
$('alert').addEventListener('click', e => {
  const b = e.target.closest('[data-al]'); if (!b) return; Sound.play('tap'); const k = b.dataset.al, F = burning()[0];
  if (k === 'see' && F) selectObj(F.id, true); if (k === 'crew') { callEngine(); updateHud(); } if (k === 'vip' && vip) { vipUntil = 0; selectPerson(vip, true); } if (k === 'ok') vipUntil = 0; drawAlert();
});
HOOK.win = () => setTimeout(showWin, 1800);
HOOK.built = o => { o._t0 = performance.now(); if (byHand && TYPES[o.type]) o.mine = 1; if (byHand && G.auto) handsOn(); if (G.auto && !byHand) View.visit(o); };
HOOK.removed = o => { dust(o); if (byHand) Sound.play('crash'); if (o.id === selected) closePanel(); };

// ---------- picture quality ----------
const perf = { avg: 16.7, n: 0, good: 0, cap: 1, before: 0, tries: 0, rest: 0, level: 'high' };
function applyQuality() {
  Object.assign(perf, { avg: 16.7, n: 0, good: 0, cap: 1, before: 0, tries: 0, rest: 0, level: prefs.quality === 'auto' ? 'high' : prefs.quality }); View.quality(perf.level); View.scale = 1;
}
function tunePicture(dt, busy) { // draws fewer pixels when frames run late, and more again when there is room
  if (prefs.quality !== 'auto' || dt > .2 || busy > 9) return; const ms = dt * 1000; perf.avg += (ms - perf.avg) * .06; perf.n++; if (perf.rest > 0) { perf.rest -= dt; return; } if (perf.n < 50) return;
  if (perf.avg > 21.5) {
    if (perf.before && perf.avg > perf.before * .93) { if (++perf.tries >= 2) { View.scale = Math.min(1, View.scale / .72); perf.rest = 90; perf.tries = 0; perf.before = 0; perf.n = 0; return; } } else perf.tries = 0; // no gain: the device is holding the frame rate down, not us
    perf.before = perf.avg; perf.n = 0; perf.good = 0; const s = View.scale * .85; if (s < .6 && perf.level !== 'low') { perf.level = perf.level === 'high' ? 'medium' : 'low'; View.quality(perf.level); View.scale = .85; } else View.scale = Math.max(.5, s); perf.cap = View.scale;
  } else if (perf.avg < 18 && View.scale < 1) { perf.good += dt; if (perf.good > (View.scale < perf.cap * 1.001 ? 14 : 4)) { perf.good = 0; perf.n = 0; perf.before = 0; View.scale = Math.min(1, View.scale * 1.08); } }
}

// ---------- loop ----------
let acc = 0, last = 0, slowAt = 0, started = false, sized = '';
function tick(now) {
  requestAnimationFrame(tick); if (!started || View.lost) { last = now; return; }
  if (now - last < (modalOpen() ? 45 : 11.5)) return; // 60 a second is plenty, and behind a dialog even less will do
  const dt = Math.min(.25, Math.max(0, (now - last) / 1000)); last = now; const t0 = performance.now(), size = innerWidth + 'x' + innerHeight + '@' + devicePixelRatio; if (size !== sized) { sized = size; View.resize(); miniKey = ''; }
  if (speed && !modalOpen()) { acc += dt * SPEEDS[speed]; let n = 0; while (acc >= 1) { step(); acc -= 1; if (++n % 4 === 0 && performance.now() - t0 > 11) { acc = Math.min(acc, .99); break; } } }
  const busy = performance.now() - t0, frac = speed ? Math.min(1, acc) : 1;
  moveCam(dt, frac); if (thumbQueue.length) makeThumb();
  View.frame(dt, frac, { rate: rateView, weather: prefs.weather, hour: photoHour == null ? undefined : photoHour }); if (wantShot) takeShot();
  if (!document.body.classList.contains('shoot')) drawOverlay(dt); tunePicture(dt, busy);
  if (now - slowAt > 220) { slowAt = now; updateHud(); refreshPanel(); drawMini(); Sound.update(View.env, cam.z); coachCheck(); drawBrain(); drawAlert(); runPractice(); }
}
function afterLoad(fly) {
  G.pilot = tidyPilot(G.pilot); if (G.auto && !G.pilot) takeOff();
  acc = 0; floats = []; sparks = []; rateView = false; openCat = tool = 'look'; View.ghost = null; ghostLabel = null; stopCam(); follow = null; speedWas = vipUntil = 0; stopsOpen = false; buildDock(); updateHud(); const v = homeView();
  if (fly && !calm()) { Object.assign(cam, { x: v.x - 26, y: v.y + 34, z: Math.max(minZoom(), v.z * .42) }); clampCam(); flyTo(v.x, v.y, v.z, 2300); } else Object.assign(cam, v); startCoach();
}
function fail(msg) { $('bootMsg').textContent = msg; document.querySelector('.mark').style.display = 'none'; }

function boot() {
  document.body.classList.toggle('calm', prefs.calm); for (const k in Sound.on) Sound.on[k] = !!prefs[k];
  if (!View.init(cv)) return fail('This browser can\'t draw 3D graphics (it needs WebGL 2). On an iPad, update to iPadOS 15 or later.');
  slot = isInt(prefs.slot, 0, 2) ? prefs.slot : 0; let ok = false; try { ok = load(); } catch (e) { console.error(e); try { localStorage.setItem(SAVE_KEYS[slot] + '-broken', localStorage.getItem(SAVE_KEYS[slot])); } catch (_) {} }
  if (!ok) newGame(); buildHud(); applyQuality(); started = true; last = performance.now(); afterLoad(true);
  for (const c of CATS) if (c && c.tools) c.tools.forEach(wantThumb);
  setTimeout(() => { $('boot').classList.add('gone'); setTimeout(() => $('boot').remove(), 800); }, 350);
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); save(); });
cv.addEventListener('webglcontextrestored', () => { View.init(cv); applyQuality(); miniKey = ''; });
document.addEventListener('visibilitychange', () => { if (!started) return; runPractice(); if (document.hidden) { if (!save()) showToast('This device is out of space, so the tower could not be saved', 'bad'); Sound.sleep(true); } else { last = performance.now(); Sound.sleep(false); } });
window.addEventListener('pagehide', () => { if (started) save(); });
requestAnimationFrame(tick); setTimeout(() => { try { boot(); } catch (e) { console.error(e); fail('Something went wrong while starting. Please reload the page.'); } }, 40);

'use strict';
/* Moving around, touch and mouse, building by hand, the floor map, and labels drawn over the scene. */

// ---------- camera ----------
let glide = { x: 0, y: 0 }, flight = null, zoomTo = null, follow = null;
const lotW = () => G.lotR - G.lotL, minZoom = () => clamp(Math.min(innerWidth / (Math.max(COLS, lotW()) + 70), innerHeight / 262, (innerHeight - 230) / (highest() * 3 + 14)), .5, 5), MAXZ = 130;
const inLot = x => clamp(x, Math.min(0, G.lotL) - 28, Math.max(COLS, G.lotR) + 28);
function clampCam() { cam.z = clamp(cam.z, minZoom(), MAXZ); cam.x = inLot(cam.x); cam.y = clamp(cam.y, MINF * 3 - 3, (Math.max(75, G.top) + 6) * 3); }
function stopCam() { glide.x = glide.y = 0; flight = zoomTo = null; }
function flyTo(x, y, z = cam.z, ms = 650) {
  stopCam(); const to = { x: inLot(x), y: clamp(y, MINF * 3 - 3, (Math.max(75, G.top) + 6) * 3), z: clamp(z, minZoom(), MAXZ) };
  if (calm() || ms <= 0) { Object.assign(cam, to); return; } flight = { a: { ...cam }, b: to, t: 0, ms };
}
function homeView() { // the whole tower, or a cosy view of a small one
  let top = 0, low = 0, lo = 60, hi = 60; for (const o of allObjs()) { top = Math.max(top, o.top != null ? o.top : topOf(o)); low = Math.min(low, o.bot != null ? o.bot : o.f); lo = Math.min(lo, o.x); hi = Math.max(hi, o.x + o.w); }
  const h = Math.max(18, (top + 1) * 3), usable = Math.max(200, innerHeight - 230), deep = -low * 3, z = clamp(Math.min(usable / (h + deep + 9), innerWidth * .8 / Math.max(34, hi - lo)), minZoom(), 26);
  return { x: (lo + hi) / 2, y: (h - deep) / 2 + 1 - 8 / z, z };
}
function zoomAt(f, sx, sy) { flight = null; const z = clamp((zoomTo ? zoomTo.z : cam.z) * f, minZoom(), MAXZ); zoomTo = { z, sx, sy }; }
function applyZoom(z, sx, sy) { const a = View.toWorld(sx, sy); cam.z = clamp(z, minZoom(), MAXZ); const b = View.toWorld(sx, sy); cam.x += a.x - b.x; cam.y += a.y - b.y; }
const keys = new Set();
function moveCam(dt, frac) {
  if (touring) return tourCam(dt, frac);
  if (flight) {
    flight.t += dt * 1000; const t = Math.min(1, flight.t / flight.ms), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, { a, b } = flight;
    cam.z = a.z * Math.pow(b.z / a.z, e); const k = Math.abs(b.z / a.z - 1) < .02 ? e : (1 / cam.z - 1 / a.z) / (1 / b.z - 1 / a.z); // pan at the same rate the view shrinks
    cam.x = a.x + (b.x - a.x) * k; cam.y = a.y + (b.y - a.y) * k; if (t >= 1) flight = null;
  } else if (zoomTo) { const k = 1 - Math.exp(-dt * 14), z = cam.z * Math.pow(zoomTo.z / cam.z, k); applyZoom(z, zoomTo.sx, zoomTo.sy); if (Math.abs(zoomTo.z / cam.z - 1) < .003) zoomTo = null; }
  if (!gesture && (glide.x || glide.y)) { cam.x += glide.x * dt; cam.y += glide.y * dt; const k = Math.exp(-dt * 4.2); glide.x *= k; glide.y *= k; if (Math.hypot(glide.x, glide.y) * cam.z < 6) glide.x = glide.y = 0; }
  if (keys.size) { const v = 620 / cam.z * dt; if (keys.has('l')) cam.x -= v; if (keys.has('r')) cam.x += v; if (keys.has('u')) cam.y += v; if (keys.has('d')) cam.y -= v; follow = null; flight = null; }
  if (follow && !flight && (!gesture || gesture.type !== 'pan')) {
    if (follow.dead) { showToast(`${follow.name} has left the building`); follow = null; }
    else { const p = View.personPos(follow, frac); if (p) { const k = 1 - Math.exp(-dt * 5); const s = typeof viewShift === 'function' ? viewShift() : [0, 0]; cam.x += (p.x - s[0] / cam.z - cam.x) * k; cam.y += (p.y + 1.1 + s[1] / cam.z - cam.y) * k; } }
  }
  if (gesture && gesture.type === 'build' && gesture.long) { // building near an edge scrolls the view along
    const m = 54, { px, py } = gesture, v = 300 / cam.z * dt, dx = px < m ? -1 : px > innerWidth - m ? 1 : 0, dy = py < m + 60 ? 1 : py > innerHeight - m ? -1 : 0;
    if (dx || dy) { cam.x += dx * v; cam.y += dy * v; gesture.cur = toCell(px, py); updateGhost(gesture.start, gesture.cur); }
  }
  clampCam();
}

// ---------- pointing ----------
const cv = $('cv'), pointers = new Map(); let gesture = null, lastTap = { t: 0, x: 0, y: 0 };
function toCell(sx, sy) { const w = View.toWorld(sx, sy); return { cx: Math.floor(w.x), f: Math.floor(w.y / 3), wx: w.x }; }
const mid = () => { const [a, b] = [...pointers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
cv.addEventListener('pointerdown', e => {
  Sound.start(); if (e.isPrimary) { pointers.clear(); gesture = null; } try { cv.setPointerCapture(e.pointerId); } catch (_) {} // the first finger down: one that never said it was lifted (the app went to the background) no longer counts
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); stopCam();
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  const pan = () => { gesture = { type: 'pan', x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0, trail: [[e.timeStamp, e.clientX, e.clientY]] }; };
  if (e.pointerType === 'mouse' && e.button !== 0) { pan(); gesture.moved = 99; return; }
  if (pointers.size === 2) { const m = mid(), w = View.toWorld(m.x, m.y); gesture = { type: 'pinch', d: m.d, z: cam.z, wx: w.x, wy: w.y }; View.ghost = null; ghostLabel = null; return; }
  if (pointers.size > 2) return;
  if (!BUILDING()) return pan();
  const c = toCell(e.clientX, e.clientY); gesture = { type: 'build', start: c, cur: c, px: e.clientX, py: e.clientY, sx: e.clientX, sy: e.clientY, touch: e.pointerType !== 'mouse' }; updateGhost(c, c);
});
cv.addEventListener('pointermove', e => {
  if (!pointers.has(e.pointerId)) { if (e.pointerType === 'mouse' && BUILDING() && !gesture) { const c = toCell(e.clientX, e.clientY); updateGhost(c, c); } return; }
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); const g = gesture; if (!g) return;
  if (g.type === 'pinch' && pointers.size >= 2) { const m = mid(); cam.z = clamp(g.z * m.d / g.d, minZoom(), MAXZ); cam.x = g.wx - (m.x - innerWidth / 2) / cam.z; cam.y = g.wy + (m.y - innerHeight / 2) / cam.z; if (follow) follow = null; clampCam(); }
  else if (g.type === 'pan') {
    g.moved = Math.max(g.moved, Math.hypot(e.clientX - g.sx, e.clientY - g.sy)); if (g.moved < 8 && e.pointerType !== 'mouse') return;
    cam.x -= (e.clientX - g.x) / cam.z; cam.y += (e.clientY - g.y) / cam.z; g.x = e.clientX; g.y = e.clientY; g.trail.push([e.timeStamp, e.clientX, e.clientY]); if (g.trail.length > 12) g.trail.shift();
    if (g.moved > 12 && follow) { follow = null; refreshPanel(); } clampCam();
  } else if (g.type === 'build') { g.px = e.clientX; g.py = e.clientY; g.long = g.long || Math.hypot(e.clientX - g.sx, e.clientY - g.sy) > 14; g.cur = toCell(e.clientX, e.clientY); updateGhost(g.start, g.cur); }
});
function endPointer(e) {
  if (!pointers.has(e.pointerId)) return; pointers.delete(e.pointerId); const g = gesture; if (!g) return; const up = e.type === 'pointerup';
  if (g.type === 'pinch') { if (!pointers.size) gesture = null; return; }
  gesture = null;
  if (g.type === 'pan') {
    if (g.moved < 8) { if (up) tapLook(e.clientX, e.clientY, e.timeStamp); return; }
    const old = g.trail.find(t => e.timeStamp - t[0] < 90); if (old && up && !calm()) { const dt = Math.max(.012, (e.timeStamp - old[0]) / 1000); glide.x = clamp(-(e.clientX - old[1]) / dt, -3600, 3600) / cam.z; glide.y = clamp((e.clientY - old[2]) / dt, -3600, 3600) / cam.z; }
    return;
  }
  if (up) { const id = !g.long && TYPES[tool] && frontId(g.cur.f, g.cur.cx), o = id > 0 && G.objs[id]; if (o && o.type !== 'lobby' && !planAt(g.start, g.cur).ok) { Sound.play('tap'); selectObj(id); } else commitBuild(g.start, g.cur); } View.ghost = null; // a tap on a room shows the room, also with something to build in hand
  ghostLabel = null;
}
cv.addEventListener('pointerup', endPointer); cv.addEventListener('pointercancel', endPointer);
cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !pointers.size) { View.ghost = null; ghostLabel = null; } });
cv.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) { zoomAt(Math.exp(-clamp(e.deltaY, -240, 240) * (e.ctrlKey ? .012 : .0022)), e.clientX, e.clientY); } else { cam.x += e.deltaX / cam.z; clampCam(); } }, { passive: false });
cv.addEventListener('contextmenu', e => e.preventDefault());
for (const n of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
// a page that scrolls by a pixel or two would leave a gap under the game
document.addEventListener('touchmove', e => { if (!e.target.closest('#panel,.box,.cards,#cats,.tabs,#photo,#moment')) e.preventDefault(); }, { passive: false });

window.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return; const k = e.key, low = k.toLowerCase(); Sound.start();
  if ((e.ctrlKey || e.metaKey) && low === 'z') { e.preventDefault(); return doUndo(); } if (e.ctrlKey || e.metaKey || e.altKey) return;
  const dir = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd' }[k.length > 1 ? k : low];
  if (dir && !modalOpen()) { keys.add(dir); e.preventDefault(); return; }
  if (k === ' ' && !modalOpen() && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); setSpeed(speed ? 0 : lastSpeed); }
  else if (k >= '1' && k <= '4') setSpeed(+k);
  else if (k === '+' || k === '=') zoomAt(1.35, innerWidth / 2, innerHeight / 2); else if (k === '-') zoomAt(1 / 1.35, innerWidth / 2, innerHeight / 2);
  else if (low === 'z') doUndo(); else if (low === 'v') { rateView = !rateView; updateHud(); } else if (low === 'g') showReports('goals'); else if (low === 'h') { const v = homeView(); flyTo(v.x, v.y, v.z); }
  else if (k === 'Escape') { if (!$('ask').classList.contains('hidden')) closeAsk(); else if (modalOpen()) closeModal(); else if (document.body.classList.contains('shoot')) endPhoto(); else if (BUILDING()) chooseCat('look'); else closePanel(); }
});
window.addEventListener('keyup', e => { const k = e.key; keys.delete({ ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd' }[k.length > 1 ? k : k.toLowerCase()]); });
window.addEventListener('blur', () => keys.clear());

function personAt(sx, sy) { // whoever is closest to the finger, if people are big enough to aim at
  if (cam.z < 11) return null; const w = View.toWorld(sx, sy), f = Math.floor(w.y / 3); let best = null, bd = Math.max(10, cam.z * .36);
  const near = p => { if (Math.abs(p.f - f) > 1 && p.st !== RIDE) return; const q = View.personPos(p, 1); if (!q) return; const s = View.project(q.x, q.y + (q.sit ? .75 : .95), q.z), d = Math.hypot((s.x - sx) * 1.25, (s.y - sy) * .72); if (d < bd) { bd = d; best = p; } };
  for (const p of active) near(p);
  for (const s of shafts()) { for (const k in s.q) { s.q[k].u.forEach(near); s.q[k].d.forEach(near); } for (const c of s.cars) c.pass.forEach(near); }
  if (cam.z >= View.Q.card) { const id = cell(f, Math.floor(w.x)), o = id > 0 && G.objs[id]; if (o && o.who) o.who.forEach(near); }
  return best;
}
function padAt(sx, sy) { const w = View.toWorld(sx, sy), y = (padFloor() + 1) * 3; return !!G.pad && w.x > G.pad.x && w.x < G.pad.x + PAD.w && w.y > y - .2 && w.y < y + Math.max(4.6, 26 / cam.z); }
function tapLook(sx, sy, t) {
  const twice = t - lastTap.t < 320 && Math.hypot(sx - lastTap.x, sy - lastTap.y) < 34, had = twice ? lastTap.had : !P.classList.contains('hidden'); lastTap = { t: twice ? 0 : t, x: sx, y: sy, had };
  if (twice) { const w = View.toWorld(sx, sy); if (!had) closePanel(); // the first tap opened it, and that was not what they meant
    if (cam.z < 30) flyTo(w.x, w.y, clamp(cam.z * 2.6, 22, 58), 480); else { const v = homeView(); flyTo(v.x, v.y, v.z); } return; }
  if (padAt(sx, sy)) { Sound.play('tap'); return showReports('vip'); } const p = personAt(sx, sy); if (p) { Sound.play('tap'); return selectPerson(p); }
  const c = toCell(sx, sy), top = frontId(c.f, c.cx), back = cell(c.f, c.cx), id = top !== back && isRoom(back) && selected === top ? back : top; if (c.f >= 0 && c.f < 3 && lotsForSale().some(q => Math.abs(c.wx - q.x) < 6)) { Sound.play('tap'); return showReports('goals'); }
  { const r = findAt(c.f, c.cx); if (r) return askFind(r); }
  if (id > 0) { Sound.play('tap'); selectObj(id, cam.z < 9); } else closePanel(); // from far away a tap also takes you there
}

// ---------- building by hand ----------
let ghostLabel = null;
const roomX = c => Math.round(c.wx - TYPES[tool].w / 2), shaftX = c => Math.round(c.wx - 1.5);
// a finger is not precise: when the spot under it doesn't fit, slide to the closest one that does
function planAt(s, c) {
  const xa = roomX(s), dx = c.cx - s.cx, reach = Math.ceil(TYPES[tool].w / 2) + 1; let first = null;
  for (let low = 0; low < tallOf(tool); low++) { // a tall room may also start a floor or two below the finger
    let best = planFill(tool, s.f - low, xa, c.f - low, xa + dx); if (best.list.every(q => q.ok)) return best;
    for (let d = 1; d <= reach; d++) for (const k of [d, -d]) { const p = planFill(tool, s.f - low, xa + k, c.f - low, xa + k + dx); if (p.n > best.n) best = p; } if (best.n) return best; first = first || best;
  }
  return first;
}
function slideTo(x, check) { if (!check(x).ok) for (const k of [1, -1, 2, -2, 3, -3]) if (check(x + k).ok) return x + k; return x; }
// where it fits: every free stretch glows while a room is in hand, and one tap flies to the best of them
let spotMark = null, spotN = 0, spotFor = '';
function showSpot(by) { // by: the room this is meant to help, if there is one
  const t = tool, S = SHAFTS[t]; if (t !== spotFor) { spotFor = t; spotN = 0; } let L;
  if (S) L = bestShafts(t, by); else if (TYPES[t] && t !== 'lobby') { L = bestSpots(t); if (by) L.sort((a, b) => Math.abs(a.f - by.f) - Math.abs(b.f - by.f)); } else if (t === 'helipad') L = bestPads(); else return false;
  const what = toolInfo(t).name; if (!L.length) { showToast(TYPES[t] && G.stars < TYPES[t].star ? `${what} unlocks at ${TYPES[t].star} stars` : `There is no room for ${/^[aeiou]/i.test(what) ? 'an' : 'a'} ${what} yet. Add a floor, or remove something`, 'bad'); return false; }
  const q = L[spotN++ % L.length], h = q.h || 1, dock = $('dock').getBoundingClientRect(), hide = innerHeight - Math.min(innerHeight, dock.top), z = clamp(Math.min(innerWidth * .5 / Math.max(q.w, 24), (innerHeight - hide - 150) / (h * 3 + 8)), minZoom(), 24), s = typeof viewShift === 'function' ? viewShift() : [0, 0];
  spotMark = { t, f: q.f, x: q.x, w: q.w, h, at: performance.now() }; follow = null; flyTo(q.x + q.w / 2 - s[0] / z, (q.f + h / 2) * 3 - (hide / 2 - 30) / z, z, 700); return true;
}
function bestPads() { // the highest roofs with room for all of it first, away from where the pad is now
  const out = []; for (let x = G.lotL; x + PAD.w <= G.lotR; x += 1) { const r = checkPad(x); if ((r.ok || r.why === 'Not enough money') && !(G.pad && Math.abs(G.pad.x - x) < PAD.w)) out.push({ f: r.f + 1, x: r.x, w: PAD.w, h: 1, v: r.f - (r.n < PAD.w ? 1000 : 0) }); }
  out.sort((a, b) => b.v - a.v); const far = []; for (const q of out) if (!far.some(r => Math.abs(r.x - q.x) < PAD.w)) far.push(q); return far.slice(0, 6);
}
const padX = c => { const x = Math.round(c.wx - PAD.w / 2); for (const d of [0, 1, -1, 2, -2, 3, -3, 4, -4]) if (checkPad(x + d).ok) return x + d; return x; };
function bestShafts(t, by) { // free columns, the ones that reach the most floors first
  const out = [], top = Math.min(G.top, Math.max(towerTop(), 1)), S = SHAFTS[t]; if (G.stars < S.star) return out;
  for (let x = G.lotL; x + 3 <= G.lotR; x++) { let f = by ? by.f : 0; if (!colFree(x, f, f) || !cell(f, x + 1)) continue; let a = f, b = f; while (b < top && b - a + 2 <= spanOf(t) && colFree(x, b + 1, b + 1)) b++; while (a > (by ? MINF : 0) && b - a + 2 <= spanOf(t) && colFree(x, a - 1, a - 1) && (a - 1 >= 0 || cell(a - 1, x + 1))) a--; if (b > a) out.push({ f: a, x, w: 3, h: b - a + 1, v: Math.min(b - a, 40) - Math.abs(x - 60) * .05 }); }
  out.sort((p, q) => q.v - p.v); const far = []; for (const q of out) if (!far.some(r => Math.abs(r.x - q.x) < 8)) far.push(q); return far.slice(0, 8);
}
HOOK.tool = (t, o) => { const c = CATS.find(q => q && q.tools && q.tools.includes(t)); if (!c) return false; lastTool[c.id] = t; openCat = ''; chooseCat(c.id); spotN = 0; spotFor = t; if (tool === t) setTimeout(() => { if (tool === t) showSpot(o); }, 90); return true; };
function drawSpots() {
  const T = TYPES[tool]; if (spotMark && (spotMark.t !== tool || performance.now() - spotMark.at > 60000)) spotMark = null; if (!T || tool === 'lobby') { if (!spotMark) return; }
  const v = View, beat = calm() ? .5 : .5 + .5 * Math.sin(v.time * 3.2), poor = T && G.money < T.cost, col = poor ? '255,192,70' : '110,235,170', box = (q, w, h, pad = 0) => { const a = v.project(q.x, (q.f + h) * 3 - .3, 0), b = v.project(q.x + w, q.f * 3 + .05, 0); return [a.x - pad, a.y - pad, b.x - a.x + pad * 2, b.y - a.y + pad * 2]; };
  if (T && tool !== 'lobby') for (const q of spotsFor(tool)) { const [x, y, w, h] = box(q, q.w, 1); if (y > v.H || y + h < 0 || x > v.W || x + w < 0) continue; oc.fillStyle = `rgba(${col},${.16 + beat * .1})`; oc.strokeStyle = `rgba(${col},.85)`; oc.lineWidth = 1.5; oc.beginPath(); oc.roundRect(x, y, w, Math.max(3, h), Math.min(6, h / 3)); oc.fill(); oc.stroke(); }
  if (spotMark && !View.ghost) { const q = spotMark, [x, y, w, h] = box(q, q.w, q.h, 2 + beat * 3); oc.strokeStyle = '#ffd27a'; oc.lineWidth = 3; oc.beginPath(); oc.roundRect(x, y, w, h, 7); oc.stroke(); pill(x + w / 2, y - 18, SHAFTS[tool] ? `Drag from ${flName(q.f)} up to ${flName(q.f + q.h - 1)}` : tool === 'helipad' ? 'Tap here, on the roof' : `Tap here, ${flName(q.f)}`, { size: 14, bg: '#ffd27a', fg: '#2a1e05' }); }
}
function updateGhost(s, c) {
  let list, text, ok = false; const T = TYPES[tool], n1 = (r, more = '') => (ok = r.ok, r.ok ? fmt(r.cost) + more : r.why);
  if (tool === 'relic') { const r = nearFind(c.wx, c.f), p = r && digPlan(r); if (!r) { text = 'Everything has been dug out'; list = []; return; } ok = p.ok; text = p.ok ? `${RELICS[r.k].was} · ${fmt(p.cost)}` : p.why; list = [{ x: r.x, f: r.f, w: RW, h: 2, ok }]; }
  else if (T && tool !== 'lobby') { const p = planAt(s, c); ok = p.ok; list = p.list; text = p.ok ? (p.n > 1 ? `${p.n} rooms · ` : '') + fmt(p.cost) : p.why; list = list.map(g => ({ ...g, w: T.w, h: tallOf(tool) })); }
  else if (tool === 'floor' || tool === 'lobby') { const r = checkRange(tool, s.f, s.cx, c.cx); text = n1(r); list = [{ x: Math.max(G.lotL, Math.min(s.cx, c.cx)), f: s.f, w: Math.abs(c.cx - s.cx) + 1, ok: r.ok }]; }
  else if (SHAFTS[tool]) { const x = slideTo(shaftX(s), v => checkShaft(tool, v, s.f, c.f)), r = checkShaft(tool, x, s.f, c.f), h = Math.abs(c.f - s.f) + 1; text = n1(r, ` · ${h} floors`); list = [{ x, f: Math.min(s.f, c.f), w: 3, h, ok: r.ok }]; }
  else if (tool === 'stairs' || tool === 'escal') { const x = slideTo(shaftX(c), v => checkStairs(c.f, v, tool)), r = checkStairs(c.f, x, tool); text = n1(r); list = [{ x, f: c.f, w: 3, h: 2, ok: r.ok }]; }
  else if (tool === 'helipad') { const r = checkPad(padX(c)); text = r.ok ? `${G.pad ? 'Move it here, ' : ''}${fmt(r.cost)}` : r.why; ok = r.ok; list = [{ x: r.x, f: r.f + 1, w: PAD.w, ok: r.ok }]; }
  else if (tool === 'demolish' && G.pad && s.f === c.f && s.f > padFloor() && s.cx >= G.pad.x && s.cx < G.pad.x + PAD.w && s.f <= padFloor() + 2) { ok = true; list = [{ x: G.pad.x, f: padFloor() + 1, w: PAD.w, ok: false }]; text = 'Remove the helipad'; }
  else if (tool === 'demolish') {
    const id = frontId(s.f, s.cx), o = id > 0 && s.f === c.f && s.cx === c.cx && G.objs[id]; ok = true;
    if (o) { const S = SHAFTS[o.type]; list = [{ x: o.x, f: S ? o.bot : o.f, w: o.w, h: S ? o.top - o.bot + 1 : hOf(o), ok: false }]; text = buyOut(o) ? `Buy back for ${fmt(buyOut(o))}` : `Remove ${o.biz ? objName(o) : 'the ' + objName(o).toLowerCase()}`; }
    else { list = [{ x: Math.min(s.cx, c.cx), f: s.f, w: Math.abs(c.cx - s.cx) + 1, ok: false }]; text = 'Clear empty floor'; }
  }
  if (!list) return; View.ghost = { type: tool, del: tool === 'demolish', list };
  let x0 = 1e9, x1 = -1e9, top = -1e9; for (const g of list) { x0 = Math.min(x0, g.x); x1 = Math.max(x1, g.x + g.w); top = Math.max(top, g.f + (g.h || 1)); }
  const f = tool === 'helipad' ? 'Roof' : SHAFTS[tool] ? `${flName(Math.min(s.f, c.f))} to ${flName(Math.max(s.f, c.f))}` : flName(tool === 'floor' || tool === 'lobby' || tool === 'demolish' ? s.f : c.f); ghostLabel = { x: (x0 + x1) / 2, y: top * 3 - .1, text, f, ok };
}
let byHand = false;
function commitBuild(s, c) {
  const before = G.money, T = TYPES[tool]; byHand = true;
  try {
    if (tool === 'demolish') {
      const id = frontId(s.f, s.cx), one = s.f === c.f && s.cx === c.cx; if (G.pad && s.f === c.f && s.f > padFloor() && s.f <= padFloor() + 2 && s.cx >= G.pad.x && s.cx < G.pad.x + PAD.w) return ask('Remove the helipad?', 'VIPs will arrive by taxi, and the charter flights stop.', 'Remove it', () => { removePad(); save(); updateHud(); }); if (id > 0 && one) return askRemove(G.objs[id]); demolishSlabs(s.f, s.cx, c.cx); return;
    }
    recorded(() => {
      if (tool === 'relic') { const r = nearFind(c.wx, c.f); if (r) digOut(r); }
      else if (T && tool !== 'lobby') { const p = planAt(s, c); if (p.ok) placeFill(tool, p); else toast(p.why, 'bad'); }
      else if (tool === 'floor' || tool === 'lobby') placeRange(tool, s.f, s.cx, c.cx);
      else if (SHAFTS[tool]) { const x = slideTo(shaftX(s), v => checkShaft(tool, v, s.f, c.f)), ok = checkShaft(tool, x, s.f, c.f).ok; placeShaft(tool, x, s.f, c.f); if (ok) for (let f = Math.min(s.f, c.f); f <= Math.max(s.f, c.f); f++) joinUp(f, x, 3); }
      else if (tool === 'helipad') { if (placePad(padX(c))) { View.chopper(0); buildTray(); } } else if (tool === 'stairs' || tool === 'escal') placeStairs(c.f, slideTo(shaftX(c), v => checkStairs(c.f, v, tool)), tool);
    });
    if (G.money < before) { spotMark = null; Sound.play('build'); floater((s.wx + c.wx) / 2, Math.max(s.f, c.f) * 3 + 3, '−' + fmt(before - G.money), '#ffd9d6'); save(); coachCheck(); }
  } finally { byHand = false; updateHud(); }
}
function askRemove(o, then) {
  const go = () => { const m = G.money; byHand = true; const ok = removeRoom(o.id); byHand = false; if (!ok) return; if (G.money < m) floater(o.x + (o.w || 3) / 2, (o.f || 0) * 3 + 3, '−' + fmt(m - G.money), '#ffd9d6'); save(); updateHud(); if (then) then(); }, back = buyOut(o);
  if (back > G.money) return showToast(`The owners want ${fmt(back)} to move out`, 'bad');
  if (back) return ask('Buy this home back?', `The owners want ${fmt(back)} to move out. This can't be undone.`, `Pay ${fmt(back)}`, go);
  if (o.type === 'lobby' && o.f === 0 && doorLobbies().length === 1) return ask('Remove your only lobby?', 'Nobody will be able to get into the tower until you build another one.', 'Remove it', go);
  if (o.occ && TYPES[o.type].cat) return ask(`Remove ${objName(o)}?`, `${plural(TYPES[o.type].cap, isCat(o, 'office') ? 'worker' : isCat(o, 'condo') ? 'resident' : 'guest')} will have to leave. This can't be undone.`, 'Remove it', go);
  go();
}

// ---------- drawn over the scene: labels, money, warnings, fireworks ----------
const ov = $('ov'), oc = ov.getContext('2d'); let floats = [], sparks = [], fires = 0, fireAt = 0, odpr = 1;
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, -apple-system, "Segoe UI Variable", "Segoe UI", sans-serif';
function floater(x, y, text, col = '#b9f7d2') { if (floats.length < 40) floats.push({ x, y, text, col, t: 0 }); }
function dust(o) { if (calm() || sparks.length > 500) return; const f0 = o.top != null ? o.bot : o.f, f1 = o.top != null ? o.top : topOf(o); for (let i = 0; i < 26; i++) sparks.push({ x: o.x + Math.random() * o.w, y: (f0 + Math.random() * (f1 - f0 + 1)) * 3, vx: (Math.random() - .5) * 3, vy: 1 + Math.random() * 2.5, g: 2, r: .12 + Math.random() * .22, t: 0, len: .5 + Math.random() * .6, col: '215,205,190', soft: 1 }); }
function fireworks(n) { if (!calm()) { fires = n; fireAt = 0; } }
function burst() {
  const v = View, roof = (towerTop() + 1) * 3, top = v.project((BLOCKS[0].L + BLOCKS[0].R) / 2, roof, 0); let x = cam.x + (Math.random() - .5) * v.W / cam.z * .8, y = cam.y + (.12 + Math.random() * .3) * v.H / cam.z; const col = ['255,210,122', '255,140,120', '130,200,255', '190,160,255', '140,240,190'][Math.floor(Math.random() * 5)], k = 150 / cam.z;
  if (top.y > 90 && top.y < v.H * .75 && top.x > 0 && top.x < v.W) { x = cam.x + (top.x - v.W / 2 + (Math.random() - .5) * Math.min(v.W * .5, 380)) / cam.z; y = roof + (40 + Math.random() * Math.max(30, top.y - 110)) / cam.z; } // off the roof when it can be seen
  for (let i = 0; i < 64; i++) { const a = Math.random() * 6.283, s = (.35 + Math.random() * .65) * k; sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: k * .55, r: 2.1 / cam.z, t: 0, len: 1 + Math.random() * .8, col, drag: 1.3 }); }
}
function pill(x, y, text, o = {}) {
  const s = o.size || 13; oc.font = `${o.weight || 650} ${s}px ${FONT}`; const w = oc.measureText(text).width + s * 1.35, h = s * 1.85; x = clamp(x, w / 2 + 4, View.W - w / 2 - 4);
  oc.fillStyle = o.bg || 'rgba(14,19,29,.82)'; oc.beginPath(); oc.roundRect(x - w / 2, y - h / 2, w, h, h * .38); oc.fill(); oc.fillStyle = o.fg || '#fff'; oc.fillText(text, x, y + .5); return h;
}
function drawOverlay(dt) {
  const v = View, k = Math.min(2, devicePixelRatio || 1), w = Math.round(v.W * k), h = Math.round(v.H * k); if (ov.width !== w || ov.height !== h) { ov.width = w; ov.height = h; } oc.setTransform(k, 0, 0, k, 0, 0); oc.clearRect(0, 0, v.W, v.H);
  oc.textAlign = 'center'; oc.textBaseline = 'middle'; const a = v.toWorld(0, v.H), b = v.toWorld(v.W, 0), f0 = Math.floor(a.y / 3), f1 = Math.ceil(b.y / 3), seen = o => topOf(o) >= f0 && o.f <= f1 && o.x + o.w > a.x && o.x < b.x;
  if (BUILDING() && tool !== 'look') { // floor numbers beside the tower while building
    let lo = 60; for (let x = G.lotL; x < G.lotR; x++) if (cell(0, x)) { lo = x; break; } const x = clamp(v.project(lo, 0).x - 26, 24, v.W - 100), every = cam.z >= 7 ? 1 : cam.z >= 3 ? 5 : 10; oc.font = `650 12px ${FONT}`;
    for (let f = Math.max(MINF, f0); f <= Math.min(MAXF, f1); f++) if (f % every === 0) { const y = v.project(0, f * 3 + 1.4).y, t = f === 0 ? 'G' : f < 0 ? 'B' + -f : String(f); oc.lineWidth = 3; oc.strokeStyle = 'rgba(10,14,22,.65)'; oc.strokeText(t, x, y); oc.fillStyle = f % 10 === 0 ? '#ffd27a' : 'rgba(255,255,255,.9)'; oc.fillText(t, x, y); }
    if (f0 < -1 && cam.z >= 3.5) LAYER.forEach(([name, a, b], i) => { const p = v.project(0, (a + 1) * 3).y, q = v.project(0, b * 3).y, X = x < 70 ? x + 46 : x - 34, on = SUITS[tool] === i; oc.strokeStyle = on ? '#ffd27a' : 'rgba(255,255,255,.35)'; oc.lineWidth = on ? 4 : 2; oc.beginPath(); oc.moveTo(X, p + 4); oc.lineTo(X, q - 4); oc.stroke(); oc.save(); oc.translate(X - 11, (p + q) / 2); oc.rotate(-Math.PI / 2); oc.font = `700 ${on ? 13 : 12}px ${FONT}`; oc.lineWidth = 3; oc.strokeStyle = 'rgba(10,14,22,.65)'; if (q - p > 56) { oc.strokeText(name, 0, 0); oc.fillStyle = on ? '#ffd27a' : 'rgba(255,255,255,.75)'; oc.fillText(name, 0, 0); } oc.restore(); }); // the three layers below the street
  }
  if (BUILDING() && tool !== 'look') drawSpots();
  drawFinds();
  if (!rateView && prefs.names && cam.z >= 20) for (const o of allObjs()) {
    if (!TYPES[o.type] || o.type === 'lobby' || !seen(o)) continue; const c = catOf(o.type), biz = o.biz && (c !== 'office' || (o.occ && cam.z >= 32)), empty = (c === 'office' || c === 'condo') && !o.occ && cam.z >= 26; if (!biz && !empty) continue;
    const p = v.project(o.x + o.w / 2, o.f * 3 + 2.52, -.05); if (biz) pill(p.x, p.y, o.biz, { size: clamp(cam.z * .3, 10, 15), bg: c === 'office' ? 'rgba(14,19,29,.6)' : 'rgba(74,38,10,.86)', fg: c === 'office' ? '#e6edf8' : '#ffe2a8' }); else pill(p.x, p.y, c === 'office' ? 'For lease' : 'For sale', { size: clamp(cam.z * .28, 10, 14), bg: 'rgba(255,255,255,.88)', fg: '#1c2432' });
  }
  if (cam.z >= 3 && f0 <= 1 && !rateView) for (const q of lotsForSale()) { const p = v.project(q.x, 5.4, 0); if (p.x < 60 || p.x > v.W - 60 || p.y < 150 || p.y > v.H - 60) continue; pill(p.x, p.y, `Lot for sale, ${fmt(q.cost)}`, { size: clamp(cam.z * .8, 10, 13), bg: G.money >= q.cost ? '#ffd27a' : 'rgba(14,19,29,.82)', fg: G.money >= q.cost ? '#2a1e05' : '#fff' }); }
  { const W = wrecks(), beat = calm() ? .8 : .65 + .35 * Math.sin(v.time * 4); if (W.length) for (const o of W) { // damage shows from any distance: a dark hole with a red edge, and a yellow one once a crew is on it
    const s = SHAFTS[o.type], y1 = s ? (o.top + 1) * 3 - .3 : topOf(o) * 3 + 2.7, y0 = s ? o.bot * 3 : o.f * 3; if (o.x > b.x || o.x + o.w < a.x || y0 > b.y || y1 < a.y) continue; const p = v.project(o.x, y1, 0), q = v.project(o.x + o.w, y0, 0), w = Math.max(5, q.x - p.x), h = Math.max(4, q.y - p.y);
    const col = atWork(o) ? 'rgba(255,214,64,.95)' : `rgba(255,74,52,${beat})`; if (cam.z < 9) { oc.fillStyle = s ? 'rgba(18,12,10,.6)' : 'rgba(18,12,10,.9)'; oc.fillRect(p.x, p.y, w, h); } oc.strokeStyle = col; oc.lineWidth = cam.z < 9 ? 1.6 : 2.5; oc.strokeRect(p.x + .8, p.y + .8, w - 1.6, h - 1.6);
    if (cam.z >= 16 && !s) pill(p.x + w / 2, p.y + h * .28, atWork(o) ? `Repairs until ${clockAt(o.fix)}` : o.fix ? 'Waiting for a crew' : o.how === 'w' ? 'Under water' : o.broke ? 'Burned out' : 'Closed: cracked', { size: clamp(cam.z * .5, 10, 13), bg: atWork(o) ? '#ffd640' : '#ff9a4a', fg: '#1d1206' });
  } }
  if (cam.z >= 5) for (const o of allObjs()) { // rooms that need help
    const cut = o.noAccess && G.tick - o.noAccess < TPH * 3, hot = o.fire, low = (o.broke || o.hurt ? !o.fix : 0) || o.pests || o.dirty > 1; if (!((o.strikes && !o.tb) || cut || hot || low) || !seen(o)) continue; const p = v.project(o.x + o.w - .5, topOf(o) * 3 + 2.2, 0), r = clamp(cam.z * .42, 6, 12);
    oc.fillStyle = hot || (o.strikes && !cut) || (o.broke && !o.fix) ? '#ff6b64' : '#ffc046'; oc.beginPath(); oc.arc(p.x - r * .4, p.y, r, 0, 7); oc.fill(); oc.fillStyle = '#1d1206'; oc.font = `800 ${r * 1.45}px ${FONT}`; oc.fillText('!', p.x - r * .4, p.y + .5);
  }
  if (!rateView && prefs.names && cam.z >= 30) for (const o of venues()) if (seen(o) && (o.show || o.book) && !shut(o)) { const p = v.project(o.x + o.w / 2, o.f * 3 + 2.52, -.05), s = clamp(cam.z * .26, 10, 13); pill(p.x, p.y + clamp(cam.z * .3, 10, 15) * 1.95, o.show ? (o.show.big ? '★ ' : '') + o.show.t : o.book, { size: s, bg: 'rgba(14,19,29,.72)', fg: '#ffd27a' }); }
  if (!rateView && cam.z >= 5) { // a story worth reading, and the regulars
    const d = today() + 1, S = new Set(); for (const e of G.log) { if (e.d < d - 1) break; if (e.big && e.id && G.objs[e.id] && G.objs[e.id].f != null) S.add(e.id); if (S.size > 5) break; } const R = typeof castList === 'function' ? castList() : [], mark = (o, text) => { if (!o || o.f == null || !seen(o)) return; const p = v.project(o.x + .5, o.f * 3 + 2.3, 0), r = clamp(cam.z * .42, 6, 11); if (text && cam.z >= 13) return void pill(p.x + 30, p.y - r, text, { size: clamp(cam.z * .5, 10, 13), bg: '#ffd27a', fg: '#2a1e05' }); oc.fillStyle = '#ffd27a'; oc.beginPath(); oc.arc(p.x, p.y, r, 0, 7); oc.fill(); oc.fillStyle = '#2a1e05'; oc.font = `800 ${r * 1.3}px ${FONT}`; oc.fillText('★', p.x, p.y + .5); };
    for (const c of R) if (c.room) { mark(G.objs[c.room], c.name); S.delete(c.room); } for (const id of S) mark(G.objs[id]);
  }
  if (vip && !vip.dead && vip !== selPerson && !(touring && tShot && tShot.p === vip) && cam.z >= 5) { const q = v.personPos(vip, 1); if (q) { const p = v.project(q.x, q.y + 2.3, q.z); pill(p.x, p.y - 14, 'VIP', { size: 11, bg: '#ffd27a', fg: '#2a1e05' }); } }
  const who = selPerson || (touring && tShot && tShot.said && tShot.p); if (who && !who.dead) { const q = v.personPos(who, 1); if (q) { const p = v.project(q.x, q.y + (q.sit ? 1.55 : 2.05), q.z), y = p.y - 13 - (calm() ? 0 : Math.sin(v.time * 4) * 2); pill(p.x, y - 6, who.name, { size: 13, bg: '#ffd27a', fg: '#2a1e05' }); oc.fillStyle = '#ffd27a'; oc.beginPath(); oc.moveTo(p.x - 5, y + 5); oc.lineTo(p.x + 5, y + 5); oc.lineTo(p.x, y + 11); oc.fill(); } }
  if (ghostLabel) { const p = v.project(ghostLabel.x, ghostLabel.y, 0), y = Math.max(96, p.y - 20 - (gesture && gesture.touch ? 22 : 0)); pill(p.x, y, `${ghostLabel.f} · ${ghostLabel.text}`, { size: 14, bg: ghostLabel.ok ? 'rgba(14,19,29,.9)' : '#ff6b64', fg: ghostLabel.ok ? '#fff' : '#2a0503' }); }
  oc.font = `750 15px ${FONT}`;
  for (const f of floats) { f.t += dt; const p = v.project(f.x, f.y), t = f.t / 1.5; if (t >= 1) continue; oc.globalAlpha = Math.min(1, (1 - t) * 2.2); oc.lineWidth = 3.5; oc.strokeStyle = 'rgba(8,14,12,.7)'; const y = p.y - 8 - (1 - Math.pow(1 - t, 2)) * 34; oc.strokeText(f.text, p.x, y); oc.fillStyle = f.col; oc.fillText(f.text, p.x, y); }
  oc.globalAlpha = 1; floats = floats.filter(f => f.t < 1.5);
  if (fires > 0 && (fireAt -= dt) <= 0) { burst(); fires--; fireAt = .28 + Math.random() * .3; }
  if (sparks.length) {
    for (const s of sparks) { s.t += dt; if (s.drag) { const d = Math.exp(-dt * s.drag); s.vx *= d; s.vy *= d; } s.vy -= s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; const p = v.project(s.x, s.y), q = Math.max(0, 1 - s.t / s.len); oc.fillStyle = `rgba(${s.col},${s.soft ? q * .45 : q})`; oc.beginPath(); oc.arc(p.x, p.y, Math.max(.8, s.r * cam.z * (s.soft ? 1 + s.t * 2 : 1)), 0, 7); oc.fill(); }
    sparks = sparks.filter(s => s.t < s.len);
  }
}

// ---------- floor map: tap or drag to jump to a level ----------
const mini = $('mini'), mc = mini.getContext('2d'); let miniRev = -1, miniPic = null, miniKey = '';
function drawMini() {
  const r = mini.getBoundingClientRect(); if (!r.width) return; const k = Math.min(2, devicePixelRatio || 1), W = Math.round(r.width * k), H = Math.round(r.height * k); if (mini.width !== W || mini.height !== H) { mini.width = W; mini.height = H; miniKey = ''; }
  const key = [rev, rateView, rateView ? Math.floor(performance.now() / 1500) : 0, cam.x.toFixed(1), cam.y.toFixed(1), cam.z.toFixed(2)].join(); if (key === miniKey) return; miniKey = key;
  fitMini(); const { x: mx, w: mw, n: mn } = miniBox, pad = 7 * k, L = (W > 60 * k ? 23 : 7) * k, X = x => L + (x - mx) / mw * (W - pad - L), Y = f => H - pad - (f - miniBox.b) / mn * (H - pad * 2), cw = (W - pad - L) / mw, fh = (H - pad * 2) / mn; mc.clearRect(0, 0, W, H);
  mc.font = `650 ${9.5 * k}px ${FONT}`; mc.textAlign = 'right'; mc.textBaseline = 'middle'; if (L > pad) for (let f = 10; f < miniBox.b + mn - 1; f += mn > 45 ? 20 : 10) { mc.fillStyle = 'rgba(255,255,255,.16)'; mc.fillRect(L, Y(f), W - pad - L, k); mc.fillStyle = '#cfd8e6'; mc.fillText(f, L - 4 * k, Y(f)); }
  mc.fillStyle = '#4a3a2c'; mc.fillRect(L, Y(0), W - pad - L, H - pad - Y(0));
  for (const o of allObjs()) { const S = SHAFTS[o.type]; mc.fillStyle = rateView && o.occ && o.ev != null ? moodCol(rating(o)) : kindCss(o.type); mc.globalAlpha = TYPES[o.type] && TYPES[o.type].cat && !o.occ ? .4 : 1; if (S) mc.fillRect(X(o.x), Y(o.top + 1), cw * 3, (o.top - o.bot + 1) * fh); else mc.fillRect(X(o.x), Y(topOf(o) + 1), cw * o.w, Math.max(1, fh * (hOf(o) - .14))); }
  mc.globalAlpha = 1; const a = View.toWorld(0, innerHeight), b = View.toWorld(innerWidth, 0), x0 = Math.max(L - 3 * k, X(a.x)), x1 = Math.min(W - 2 * k, X(b.x)), y0 = Math.max(2 * k, Y(b.y / 3)), y1 = Math.min(H - 2 * k, Y(a.y / 3));
  mc.strokeStyle = '#ffd27a'; mc.lineWidth = 1.8 * k; mc.beginPath(); mc.roundRect(x0, y0, Math.max(4, x1 - x0), Math.max(6, y1 - y0), 3 * k); mc.stroke();
}
const miniBox = { x: 0, w: COLS, n: NF, b: -5, rev: -1 };
function fitMini() { // zoom the map to what has been built, with room to grow
  if (miniBox.rev === rev) return; miniBox.rev = rev; let a = X1, b = X0, t = 0, lo = -3; if (allObjs().length < 1) { a = 40; b = 80; } for (const o of allObjs()) { lo = Math.min(lo, o.bot != null ? o.bot : o.f); a = Math.min(a, o.x); b = Math.max(b, o.x + (SHAFTS[o.type] ? 3 : o.w)); t = Math.max(t, o.top != null ? o.top : topOf(o)); }
  const w = clamp(b - a + 8, 34, lotW()), base = Math.max(MINF, lo - 2), n = clamp(t + 12 - base, 34, MAXF - base + 1); Object.assign(miniBox, { w, n, b: base, x: clamp((a + b) / 2 - w / 2, G.lotL, G.lotR - w) });
}
function miniGo(e, all) { fitMini(); const r = mini.getBoundingClientRect(), t = clamp((r.bottom - 7 - e.clientY) / (r.height - 14), 0, 1); stopCam(); follow = null; cam.y = (miniBox.b + t * miniBox.n) * 3; const x = miniBox.x + clamp((e.clientX - r.left - (r.width > 60 ? 23 : 7)) / (r.width - (r.width > 60 ? 30 : 14)), 0, 1) * miniBox.w; if (innerWidth / cam.z < lotW() * .8) cam.x += (x - cam.x) * (all ? 1 : .35); clampCam(); }
mini.addEventListener('pointerdown', e => { mini.setPointerCapture(e.pointerId); mini._d = true; miniGo(e, true); }); mini.addEventListener('pointermove', e => { if (mini._d) miniGo(e); });
for (const n of ['pointerup', 'pointercancel']) mini.addEventListener(n, () => { mini._d = false; });
ICON.fit = '<path d="M4 9V4.5h4.5M20 9V4.5h-4.5M4 15v4.5h4.5M20 15v4.5h-4.5M9 9.5h6v5H9z"/>'; const homeB = document.createElement('button'); homeB.id = 'whole'; homeB.className = 'glass'; homeB.title = 'Whole tower (H)'; homeB.setAttribute('aria-label', 'Show the whole tower'); homeB.innerHTML = icon('fit'); mini.after(homeB);
homeB.onclick = () => { Sound.play('tap'); follow = null; const v = homeView(); flyTo(v.x, v.y, v.z, 700); };

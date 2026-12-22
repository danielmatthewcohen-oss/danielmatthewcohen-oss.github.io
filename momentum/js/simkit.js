/* Momentum: the simulation kit. A simulation is a plain description (controls, step, draw, readouts, goals);
   this file runs it. The top half has no page in it, so the Node tests can play every simulation. */
(function (root) {
  'use strict';
  const MO = root.MO;
  MO.sims = {};
  MO.sim = (id, d) => (MO.sims[id] = Object.assign({ id, h: 300 }, d));
  MO.simFor = lab => (MO.sims[lab.sim + '-' + lab.mode] ? lab.sim + '-' + lab.mode : lab.sim);
  const DT = 1 / 120;

  MO.newSim = function (d) {
    const S = { d, p: {}, s: {}, t: 0, run: !!d.auto, hit: d.goals.map(() => false), last: null, memo: {} };
    d.ctl.forEach(c => { if (c.k) S.p[c.k] = c.v; });
    S.start = Object.assign({}, S.p);
    S.only = (...ks) => Object.keys(S.p).every(k => ks.includes(k) || S.p[k] === S.start[k]); // changed nothing else since the start
    S.reset = () => { S.t = 0; S.s = {}; S.run = !!d.auto; if (d.reset) d.reset(S); };
    S.set = (k, v) => { S.p[k] = v; S.last = k; if (d.onset) d.onset(S, k); if (!d.keep) S.reset(); };
    S.advance = sec => { let left = sec; while (left > 1e-9 && S.run) { S.t += DT; d.step(S, DT); left -= DT; if (S.check().length && S.stopOnGoal) break; } };
    S.check = () => { const fresh = []; d.goals.forEach((q, i) => { if (!S.hit[i] && q.ok(S)) { S.hit[i] = true; fresh.push(i); } }); return fresh; };
    S.reset();
    return S;
  };

  /* ---------- drawing with a marker ---------- */
  const NAMES = ['ink', 'dim', 'line', 'blue', 'red', 'green', 'orange', 'purple', 'teal', 'hi', 'bg', 'soft'];
  MO.Pen = function (ctx, colors) {
    const g = { ctx, W: 0, H: 0, c: colors }, C = x => (x == null ? null : g.c[x] || x), TAU = Math.PI * 2;
    const stroke = (c, w, dash) => { ctx.strokeStyle = C(c); ctx.lineWidth = w || 2.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]); };
    g.line = (x1, y1, x2, y2, c = 'ink', w = 2.5, dash) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); stroke(c, w, dash); };
    g.path = (pts, c = 'blue', w = 3, dash) => { if (pts.length < 2) return; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); stroke(c, w, dash); };
    g.poly = (pts, fill, line, w) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); if (fill) { ctx.fillStyle = C(fill); ctx.fill(); } if (line) stroke(line, w); };
    g.circ = (x, y, r, fill, line, w) => { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU); if (fill) { ctx.fillStyle = C(fill); ctx.fill(); } if (line) stroke(line, w); };
    g.arc = (x, y, r, a, b, c, w, dash) => { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), a, b, a > b); stroke(c, w, dash); };
    g.rect = (x, y, w, h, fill, line, r = 4, lw) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2))); else ctx.rect(x, y, w, h); if (fill) { ctx.fillStyle = C(fill); ctx.fill(); } if (line) stroke(line, lw); };
    g.text = (s, x, y, o = {}) => {
      ctx.font = `${o.b ? 700 : 400} ${o.z || 14}px ${o.hand ? g.hand : g.body}`; ctx.textAlign = o.a || 'center'; ctx.textBaseline = o.base || 'alphabetic';
      if (o.halo !== false) { ctx.strokeStyle = C(o.on || 'bg'); ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
      ctx.fillStyle = C(o.c || 'ink'); ctx.fillText(s, x, y);
    };
    g.hand = '"Shantell Sans", "Comic Sans MS", cursive'; g.body = '"Atkinson Hyperlegible", system-ui, sans-serif';
    g.fade = (a, fn) => { const k = ctx.globalAlpha; ctx.globalAlpha = k * a; fn(); ctx.globalAlpha = k; };
    g.arr = (x1, y1, x2, y2, c = 'blue', w = 4, label, side) => {
      const L = Math.hypot(x2 - x1, y2 - y1); if (L < 3) return; const a = Math.atan2(y2 - y1, x2 - x1), h = Math.min(9 + w * 1.6, L * 0.7);
      g.line(x1, y1, x2 - h * 0.75 * Math.cos(a), y2 - h * 0.75 * Math.sin(a), c, w);
      g.poly([[x2, y2], [x2 - h * Math.cos(a - 0.46), y2 - h * Math.sin(a - 0.46)], [x2 - h * Math.cos(a + 0.46), y2 - h * Math.sin(a + 0.46)]], c);
      if (label) { const up = Math.abs(Math.sin(a)) > 0.7; g.text(label, up ? x2 + (side === 'left' ? -9 : 9) : x2 + (Math.cos(a) > 0 ? 7 : -7), up ? y2 + (Math.sin(a) > 0 ? 6 : 8) : y2 + 5, { c, z: 14, hand: true, a: up ? (side === 'left' ? 'right' : 'left') : Math.cos(a) > 0 ? 'left' : 'right' }); }
    };
    g.ground = (y, x1 = 0, x2 = g.W, shift = 0) => { g.line(x1, y, x2, y); for (let x = x1 - (((shift % 18) + 18) % 18) + 18; x < x2; x += 18) g.line(x, y + 4, x - 7, y + 12, 'dim', 1.5); };
    // little graph; returns the two scales. x, y: [min, max, step, label]
    g.plot = (x, y, w, h, xr, yr) => {
      const L = x + 36, R = x + w - 10, T = y + 20, B = y + h - 22, X = v => L + (v - xr[0]) / (xr[1] - xr[0]) * (R - L), Y = v => B - (v - yr[0]) / (yr[1] - yr[0]) * (B - T);
      for (let v = xr[0]; v <= xr[1] + 1e-9; v += xr[2]) { g.line(X(v), T, X(v), B, 'line', 1); g.text(MO.g(MO.clean(v)), X(v), B + 15, { z: 12, c: 'dim' }); }
      for (let v = yr[0]; v <= yr[1] + 1e-9; v += yr[2]) { g.line(L, Y(v), R, Y(v), 'line', 1); g.text(MO.g(MO.clean(v)), L - 6, Y(v) + 4, { z: 12, c: 'dim', a: 'right' }); }
      const z = Math.max(yr[0], Math.min(0, yr[1])); g.line(L, Y(z), R, Y(z), 'ink', 1.8); g.line(L, T, L, B, 'ink', 1.8);
      g.text(yr[3], x + 6, y + 12, { z: 13, a: 'left', hand: true }); g.text(xr[3], R, B - 6, { z: 13, a: 'right', hand: true, c: 'dim' });
      return { X, Y, L, R, T, B };
    };
    return g;
  };

  /* ---------- the page half ---------- */
  if (!root.document) return;
  const doc = root.document;
  let palette = null;
  const watchers = new Set();
  MO.colors = function () {
    if (palette) return palette;
    const probe = doc.createElement('i'); probe.style.display = 'none'; doc.body.appendChild(probe); palette = {};
    NAMES.forEach(n => { probe.style.color = `var(--${n})`; palette[n] = getComputedStyle(probe).color; }); probe.remove();
    return palette;
  };
  const repaint = () => { palette = null; watchers.forEach(f => f()); };
  new MutationObserver(repaint).observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
  root.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', repaint);
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(repaint);
  MO.onRepaint = f => { watchers.add(f); return () => watchers.delete(f); };

  let uid = 0;
  MO.mountSim = function (host, id, o = {}) {
    const d = MO.sims[id], S = MO.newSim(d), key = 'sim' + (++uid); (o.done || []).forEach((x, i) => { if (x) S.hit[i] = true; });
    const wide = c => (c.opts ? ' wide' : '');
    host.innerHTML = `<div class="sim">
      <div class="sim-stage"><canvas role="img" aria-label="${MO.esc(d.say)}"${d.down ? ' class="grab"' : ''}></canvas></div>
      <dl class="sim-read"></dl>
      <div class="sim-bar">${d.step ? `<button type="button" class="btn primary" data-a="play"></button><button type="button" class="btn" data-a="slow" aria-pressed="false">Slow motion</button>` : ''}${d.ctl.filter(c => c.btn).map((c, i) => `<button type="button" class="btn" data-b="${i}">${c.btn}</button>`).join('')}<button type="button" class="btn quiet" data-a="reset">Start over</button></div>
      <div class="sim-ctl">${d.ctl.filter(c => c.k).map(c => c.opts
    ? `<fieldset class="pick${wide(c)}" data-row="${c.k}"><legend>${c.label}</legend><div class="seg">${c.opts.map(([v, t]) => `<label><input type="radio" name="${key}-${c.k}" value="${MO.esc(v)}" data-k="${c.k}"${v === c.v ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`
    : `<label class="slide" data-row="${c.k}"><span class="slide-top"><span>${c.label}</span><output></output></span><input type="range" min="${c.min}" max="${c.max}" step="${c.step}" value="${c.v}" data-k="${c.k}"></label>`).join('')}</div>
      <div class="goals-box"><h4>Can you…</h4><ol class="goals">${d.goals.map((q, i) => `<li data-g="${i}"><span class="tick" aria-hidden="true"></span><div><p>${MO.t(q.t)}</p><p class="why" hidden>${MO.t(q.why)}</p></div></li>`).join('')}</ol><p class="sr" aria-live="polite"></p></div>
    </div>`;
    const el = host.firstElementChild, $ = s => el.querySelector(s), cv = $('canvas'), ctx = cv.getContext('2d'), g = MO.Pen(ctx, MO.colors()), btns = d.ctl.filter(c => c.btn);
    let raf = 0, last = 0, slow = false, seen = true, dead = false, dirty = false;

    const size = () => { const w = Math.max(260, cv.parentElement.clientWidth), h = typeof d.h === 'function' ? d.h(w) : d.h, k = Math.min(3, root.devicePixelRatio || 1); cv.width = Math.round(w * k); cv.height = Math.round(h * k); cv.style.height = h + 'px'; g.W = w; g.H = h; ctx.setTransform(k, 0, 0, k, 0, 0); };
    const paint = () => {
      dirty = false; if (dead) return; ctx.clearRect(0, 0, g.W, g.H); d.draw(S, g);
      const r = d.read(S), box = $('.sim-read');
      if (box.children.length !== r.length) box.innerHTML = r.map(() => '<div><dt></dt><dd></dd></div>').join('');
      r.forEach(([a, b], i) => { const [dt, dd] = box.children[i].children; if (dt.innerHTML !== a) dt.innerHTML = a; if (dd.innerHTML !== b) dd.innerHTML = b; });
    };
    const later = () => { if (!dirty && !raf) { dirty = true; requestAnimationFrame(paint); } };
    const sync = () => {
      d.ctl.forEach(c => { if (!c.k) return; const row = el.querySelector(`[data-row="${c.k}"]`); if (c.show) row.hidden = !c.show(S); if (c.name) row.querySelector('.slide-top span').innerHTML = c.name(S);
        if (c.opts) row.querySelectorAll('input').forEach((x, i) => { x.checked = c.opts[i][0] === S.p[c.k]; });
        else { const i = row.querySelector('input'); if (+i.value !== S.p[c.k]) i.value = S.p[c.k]; const s = c.fmt ? c.fmt(S.p[c.k]) : MO.q(MO.clean(S.p[c.k]), c.u); row.querySelector('output').innerHTML = s; i.setAttribute('aria-valuetext', s.replace(/<[^>]+>/g, '')); } });
      const p = $('[data-a="play"]'); if (p) p.textContent = S.run ? 'Pause' : S.t > 0 && !S.s.over ? 'Go on' : 'Play';
    };
    const goals = fresh => {
      S.hit.forEach((h, i) => { const li = el.querySelector(`[data-g="${i}"]`); li.classList.toggle('on', h); li.querySelector('.why').hidden = !h; });
      if (fresh && fresh.length) { $('.sr').textContent = 'Done: ' + d.goals[fresh[0]].why.replace(/[$*]/g, ''); fresh.forEach(i => { const li = el.querySelector(`[data-g="${i}"]`); li.classList.add('new'); if (o.onGoal) o.onGoal(i, S.hit); }); }
    };
    const look = () => { const f = S.check(); goals(f); };
    const frame = now => {
      raf = 0; if (dead) return; const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      const before = S.hit.slice(), was = S.run; S.advance(dt * (slow ? 0.25 : 1) * (d.rate || 1)); const fresh = S.hit.map((h, i) => (h && !before[i] ? i : -1)).filter(i => i >= 0); if (fresh.length) goals(fresh);
      paint(); if (was !== S.run) sync(); tick();
    };
    const tick = () => { if (S.run && seen && !raf && !dead) raf = requestAnimationFrame(frame); if (!S.run) last = 0; };

    el.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; const c = d.ctl.find(x => x.k === k); S.set(k, c.opts ? c.opts.find(x => String(x[0]) === e.target.value)[0] : +e.target.value); sync(); look(); later(); tick(); });
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a;
      if (a === 'play') { if (S.s.over) S.reset(); S.run = !S.run; last = 0; }
      if (a === 'slow') { slow = !slow; b.setAttribute('aria-pressed', slow); return; }
      if (a === 'reset') { Object.assign(S.p, S.start); S.last = null; S.reset(); }
      if (b.dataset.b) btns[+b.dataset.b].do(S);
      sync(); look(); later(); tick();
    });
    if (d.down) {
      const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * g.W / r.width, (e.clientY - r.top) * g.H / r.height]; };
      let held = false; const go = e => { d.move(S, ...at(e), g); if (!d.keep) S.reset(); sync(); look(); later(); };
      cv.addEventListener('pointerdown', e => { if (d.down(S, ...at(e), g)) { held = true; cv.setPointerCapture(e.pointerId); if (d.move) go(e); else { sync(); look(); later(); } e.preventDefault(); } });
      cv.addEventListener('pointermove', e => { if (held && d.move) go(e); });
      ['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, () => { held = false; }));
      cv.addEventListener('touchstart', e => { const t = e.touches[0], r = cv.getBoundingClientRect(); if (d.down(S, (t.clientX - r.left) * g.W / r.width, (t.clientY - r.top) * g.H / r.height, g, true)) e.preventDefault(); }, { passive: false });
    }
    const io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; last = 0; tick(); }); io.observe(cv);
    const ro = new ResizeObserver(() => { const w = cv.parentElement.clientWidth; if (w && Math.abs(w - g.W) > 1) { size(); paint(); } }); ro.observe(cv.parentElement);
    const off = MO.onRepaint(() => { g.c = MO.colors(); later(); });
    if (d.auto && root.matchMedia('(prefers-reduced-motion: reduce)').matches) S.run = false;
    size(); sync(); goals(); paint(); tick();
    return { S, destroy() { dead = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); off(); } };
  };
})(typeof window !== 'undefined' ? window : globalThis);

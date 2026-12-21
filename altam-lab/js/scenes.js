/* Live illustrations ("scenes") for the step-by-step walkthroughs, and cohort simulations for lessons.
   SCENES[type](host) returns { set(spec), destroy() }; set() can be called again with a new spec and
   animates to it. SIMS[name](host) builds a lesson panel around a live cohort. */
(function () {
  const AM = window.AM, UI = window.UI, h = UI.h, n = AM.fmt, L = String.raw;
  const NS = 'http://www.w3.org/2000/svg';
  const s = (tag, attrs, text) => {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const math = el => { if (window.renderMath) window.renderMath(el); };
  const still = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const COL = { good: 'var(--good)', bad: 'var(--bad)', muted: 'var(--muted)', ink: 'var(--ink)', em: 'var(--em)', axis: 'var(--axis)' };
  const col = k => COL[k] || `var(--s${k || 1})`;
  function resolve(host, v) { const t = document.createElement('i'); t.style.cssText = 'position:absolute;visibility:hidden;color:' + v; host.append(t); const c = getComputedStyle(t).color; t.remove(); return c; }
  function capper(host) { const c = h('div', { class: 'sc-cap' }); c.hidden = true; host.append(c); return v => { c.innerHTML = v || ''; c.hidden = !v; if (v) math(c); }; }
  function place(layer, x, y, W, H, html, cls, width) {
    const d = h('div', { class: 'sc-lab ' + (cls || '') });
    d.style.left = (x / W * 100) + '%'; d.style.top = (y / H * 100) + '%';
    if (width) d.style.width = (width / W * 100) + '%';
    d.innerHTML = html; layer.append(d); return d;
  }
  function niceStep(span, count) {
    const raw = span / Math.max(1, count), mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
    return (f >= 7.5 ? 10 : f >= 3.5 ? 5 : f >= 1.5 ? 2 : 1) * mag;
  }
  function tick(v, step) {
    const a = Math.abs(v);
    if (a >= 1e6 && step >= 1e5) return n(v / 1e6, step >= 1e6 ? 0 : 1) + 'M';
    if (a >= 1e4 && step >= 1e3) return n(v / 1e3, 0) + 'K';
    return n(v, step >= 1 ? 0 : Math.min(6, Math.ceil(-Math.log10(step) - 1e-9)));
  }
  const autoFmt = v => n(v, Math.abs(v) >= 1000 ? 0 : 2);
  function normal(rnd) { let u = 0; while (u === 0) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); }

  /* ================================================================ multi-state diagram + live cohort */
  // b: state -> [x, y, w, h, name, badge]; a: [from, to, curvature]; dc: dot colour slot by state; l: default arrow labels
  const MODELS = {
    hsd: { W: 640, H: 330, unit: 'lives',
      b: { 0: [30, 40, 200, 92, 'Healthy', '0'], 1: [410, 40, 200, 92, 'Sick', '1'], 2: [220, 222, 200, 92, 'Dead', '2'] },
      a: [[0, 1, -44], [1, 0, -44], [0, 2, 0], [1, 2, 0]], dc: { 0: 1, 1: 2, 2: 'muted' },
      l: { '0-1': L`\(\mu^{01}\)`, '1-0': L`\(\mu^{10}\)`, '0-2': L`\(\mu^{02}\)`, '1-2': L`\(\mu^{12}\)` } },
    hsd2: { W: 640, H: 350, unit: 'lives',
      b: { 0: [10, 92, 180, 86, 'Healthy', '0'], 1: [230, 92, 180, 86, 'Sick under 6 months', '1a'], 3: [450, 92, 180, 86, 'Sick 6 months +', '1b'], 2: [230, 254, 180, 86, 'Dead', '2'] },
      a: [[0, 1, -36], [1, 0, -36], [1, 3, 0], [3, 0, 150], [0, 2, 0], [1, 2, 0], [3, 2, 0]], dc: { 0: 1, 1: 2, 3: 4, 2: 'muted' },
      l: { '0-1': L`\(\mu^{0,1a}\)`, '1-0': L`\(\mu^{1a,0}\)`, '1-3': '6 months', '3-0': L`\(\mu^{1b,0}\)` } },
    joint: { W: 640, H: 330, unit: 'couples',
      b: { 0: [20, 30, 220, 90, 'Both alive', '0'], 1: [400, 30, 220, 90, '(x) alive, (y) dead', '1'], 2: [20, 214, 220, 90, '(x) dead, (y) alive', '2'], 3: [400, 214, 220, 90, 'Both dead', '3', 'r'] },
      a: [[0, 1, 0], [0, 2, 0], [1, 3, 0], [2, 3, 0], [0, 3, 0]], dc: { 0: 1, 1: 3, 2: 4, 3: 'muted' },
      l: { '0-1': L`\(\mu^{01}\)`, '0-2': L`\(\mu^{02}\)`, '1-3': L`\(\mu^{13}\)`, '2-3': L`\(\mu^{23}\)`, '0-3': L`\(\mu^{03}\)` } },
    mdt: { W: 640, H: 330, unit: 'policies',
      b: { 0: [215, 24, 210, 92, 'In force', '0'], 1: [20, 226, 170, 90, 'Died', 'd'], 2: [235, 226, 170, 90, 'CI diagnosis', 'ci'], 3: [450, 226, 170, 90, 'Lapsed', 'w'] },
      a: [[0, 1, 0], [0, 2, 0], [0, 3, 0]], dc: { 0: 1, 1: 'muted', 2: 2, 3: 4 },
      l: { '0-1': L`\(\mu^{(d)}\)`, '0-2': L`\(\mu^{(ci)}\)`, '0-3': 'year end only' } },
  };

  function states(host) {
    host.classList.add('sc');
    const box = h('div', { class: 'sc-box sc-states' }), svg = s('svg', { class: 'sc-svg', role: 'img' });
    const cv = h('canvas', { class: 'sc-cv', 'aria-hidden': 'true' }), ov1 = h('div', { class: 'sc-ov' }), ov2 = h('div', { class: 'sc-ov' });
    box.append(svg, cv, ov1, ov2); host.append(box);
    const bar = h('div', { class: 'sc-simbar' }); bar.hidden = true; host.append(bar);
    const setCap = capper(host);
    let M = null, mk = '', G = null, sp = {}, sim = null, raf = 0, colors = {}, scale = 1;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { fit(); paint(); }) : null;
    if (ro) ro.observe(box);

    function edge(b, tx, ty) {
      const dx = tx - b.cx, dy = ty - b.cy; if (!dx && !dy) return [b.cx, b.cy];
      const t = Math.min((b.w / 2 + 7) / Math.max(1e-9, Math.abs(dx)), (b.h / 2 + 7) / Math.max(1e-9, Math.abs(dy)));
      return [b.cx + dx * t, b.cy + dy * t];
    }
    function build(key) {
      M = MODELS[key]; mk = key; G = { b: {}, a: {} };
      svg.textContent = ''; ov1.textContent = ''; svg.setAttribute('viewBox', `0 0 ${M.W} ${M.H}`);
      svg.setAttribute('aria-label', 'State diagram: ' + Object.values(M.b).map(b => b[4]).join(', '));
      for (const k in M.b) { const [x, y, w, hh, name, badge, side] = M.b[k]; G.b[k] = { x, y, w, h: hh, name, badge, right: side === 'r', cx: x + w / 2, cy: y + hh / 2 }; }
      const ga = s('g'), gb = s('g');
      M.a.forEach(([i, j, c]) => {
        const A = G.b[i], B = G.b[j], mx = (A.cx + B.cx) / 2, my = (A.cy + B.cy) / 2, dx = B.cx - A.cx, dy = B.cy - A.cy, len = Math.hypot(dx, dy);
        const C = [mx - dy / len * c, my + dx / len * c], P0 = edge(A, C[0], C[1]), P1 = edge(B, C[0], C[1]);
        const tl = Math.hypot(P1[0] - C[0], P1[1] - C[1]) || 1, ux = (P1[0] - C[0]) / tl, uy = (P1[1] - C[1]) / tl;
        const E = [P1[0] - ux * 9, P1[1] - uy * 9];
        const path = s('path', { d: `M${P0[0].toFixed(1)},${P0[1].toFixed(1)} Q${C[0].toFixed(1)},${C[1].toFixed(1)} ${E[0].toFixed(1)},${E[1].toFixed(1)}`, class: 'ar' });
        const head = s('path', { d: `M${P1[0]},${P1[1]} L${P1[0] - ux * 13 - uy * 6.5},${P1[1] - uy * 13 + ux * 6.5} L${P1[0] - ux * 13 + uy * 6.5},${P1[1] - uy * 13 - ux * 6.5} Z`, class: 'ah' });
        ga.append(path, head);
        G.a[i + '-' + j] = { i, j, P0, C, P1, lab: [0.25 * P0[0] + 0.5 * C[0] + 0.25 * P1[0], 0.25 * P0[1] + 0.5 * C[1] + 0.25 * P1[1]], path, head, nx: -(P1[1] - P0[1]), ny: P1[0] - P0[0] };
        const a = G.a[i + '-' + j], nl = Math.hypot(a.nx, a.ny) || 1; a.nx /= nl; a.ny /= nl;
      });
      for (const k in G.b) {
        const b = G.b[k];
        b.rect = s('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: 12, class: 'bx' });
        const bdx = b.x + (b.right ? b.w - 4 : 4);
        gb.append(b.rect, s('circle', { cx: bdx, cy: b.y + 4, r: 13, class: 'bx-badge' }), s('text', { x: bdx, y: b.y + 8.5, class: 'bx-badge-t', 'text-anchor': 'middle' }, b.badge));
        b.nameEl = place(ov1, b.x + (b.right ? 12 : 22), b.y + 9, M.W, M.H, '', 'bx-name', b.w - 80); b.nameEl.textContent = b.name;
        b.cntEl = place(ov1, b.x + b.w - (b.right ? 22 : 10), b.y + 9, M.W, M.H, '', 'bx-cnt');
      }
      svg.append(ga, gb);
    }
    function apply() {
      const hl = sp.hl || {}, focus = (sp.focus || []).map(String);
      for (const k in G.a) { const st = hl[k] || ''; G.a[k].path.setAttribute('class', 'ar' + (st ? ' ar-' + st : '')); G.a[k].head.setAttribute('class', 'ah' + (st ? ' ah-' + st : '')); }
      for (const k in G.b) G.b[k].rect.setAttribute('class', 'bx' + (focus.includes(String(k)) ? ' bx-on' : ''));
      ov2.textContent = '';
      const labs = Object.assign({}, M.l, sp.lab || {});
      for (const k in G.a) { const t = labs[k]; if (t) place(ov2, G.a[k].lab[0], G.a[k].lab[1], M.W, M.H, t, 'arl' + (hl[k] ? ' on-' + hl[k] : '')); }
      for (const k in (sp.note || {})) { const b = G.b[k]; if (b) place(ov2, b.cx, b.y + b.h - 26, M.W, M.H, sp.note[k], 'bxnote', b.w - 16); }
      if (!sim) for (const k in G.b) G.b[k].cntEl.textContent = (sp.count || {})[k] !== undefined ? sp.count[k] : '';
      math(ov2);
    }
    function fit() {
      const r = box.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      if (!r.width || !M) return;
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); scale = r.width / M.W * dpr;
    }

    /* ---- cohort simulation ----
       d.s is the state in the model and changes at the instant of transition, so the counts match the model's
       clock. The dot's journey along the arrow (d.mv, with d.q queued behind it) is only the picture. */
    function spot(k) { const b = G.b[k], r = sim.rnd; return [b.x + 12 + r() * (b.w - 24), b.y + 40 + r() * (b.h - 50)]; }
    function reset() {
      const c = sim.cfg; sim.t = 0; sim.hold = 0;
      sim.dots = []; for (let d = 0; d < c.n; d++) { const st = c.start || 0, p = spot(st); sim.dots.push({ s: st, vs: st, x: p[0], y: p[1], mv: null, q: [], ring: false, vring: false }); }
    }
    function move(d, j) {
      const rings = sim.cfg.rings || []; d.q.push([d.s, j]); d.s = j; if (rings.includes(j)) d.ring = true;
      if (!d.mv) travel(d);
    }
    function travel(d) {
      const m = d.q.shift(); if (!m) return;
      const [i, j] = m, a = G.a[i + '-' + j]; if (!a) { d.vs = j; return travel(d); }
      const p = spot(j);
      d.mv = { j, from: i, a, x0: d.x, y0: d.y, tx: p[0], ty: p[1], u: d.q.length ? 0 : -sim.rnd() * 0.35, off: (sim.rnd() - 0.5) * 14 };
    }
    function pos(d) {
      const m = d.mv; if (!m) return [d.x, d.y];
      const u = Math.max(0, m.u), a = m.a;
      if (u < 0.18) { const k = ease(u / 0.18); return [m.x0 + (a.P0[0] - m.x0) * k, m.y0 + (a.P0[1] - m.y0) * k]; }
      if (u < 0.82) {
        const k = (u - 0.18) / 0.64, q = 1 - k, bump = Math.sin(Math.PI * k) * m.off;
        return [q * q * a.P0[0] + 2 * q * k * a.C[0] + k * k * a.P1[0] + a.nx * bump, q * q * a.P0[1] + 2 * q * k * a.C[1] + k * k * a.P1[1] + a.ny * bump];
      }
      const k = ease((u - 0.82) / 0.18); return [a.P1[0] + (m.tx - a.P1[0]) * k, a.P1[1] + (m.ty - a.P1[1]) * k];
    }
    function advance(dtR) {
      const c = sim.cfg;
      if (sim.t < c.T) {
        const t0 = sim.t, t1 = Math.min(c.T, t0 + dtR * c.sp);
        for (const d of sim.dots) {
          const outs = sim.out[d.s]; if (!outs) continue;
          for (const j of outs) {
            if (c.skip && c.skip.includes(d.s + '-' + j)) continue;
            const m = c.mu(d.s, j, t0);
            if (m > 0 && sim.rnd() < m * (t1 - t0)) { move(d, j); break; }
          }
        }
        (c.jumps || []).forEach(J => { if (t0 < J.t && t1 >= J.t) sim.dots.forEach(d => { if (d.s === J.from && sim.rnd() < J.p) move(d, J.to); }); });
        sim.t = t1; if (sim.t >= c.T) sim.hold = c.hold || 2.4;
      } else if ((sim.hold -= dtR) <= 0 && !sim.dots.some(d => d.mv)) reset();
      for (const d of sim.dots) {
        if (!d.mv) continue;
        d.mv.u += dtR / (d.q.length ? 0.45 : 1.05);
        if (d.mv.u >= 1) { d.vs = d.mv.j; d.x = d.mv.tx; d.y = d.mv.ty; d.mv = null; if (c.rings && c.rings.includes(d.vs)) d.vring = true; if (d.q.length) travel(d); }
      }
    }
    function paint() {
      const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, cv.width, cv.height);
      if (!sim) return;
      const r = (sim.cfg.r || 3) * scale, cnt = {};
      for (const k in G.b) cnt[k] = 0;
      for (const d of sim.dots) {
        cnt[d.s]++;
        const p = pos(d), c = colors[d.mv ? d.mv.from : d.vs];
        ctx.beginPath(); ctx.arc(p[0] * scale, p[1] * scale, r, 0, 6.2832);
        if (d.vring) { ctx.lineWidth = 1.6 * scale; ctx.strokeStyle = c; ctx.stroke(); } else { ctx.fillStyle = c; ctx.fill(); }
      }
      for (const k in G.b) G.b[k].cntEl.textContent = n(cnt[k], 0);
      const c = sim.cfg, frac = {}; for (const k in cnt) frac[k] = cnt[k] / c.n;
      const never = sim.dots.filter(d => d.s === 0 && !d.ring).length / c.n;
      bar.querySelector('.clock').textContent = c.clock ? c.clock(sim.t) : 't = ' + n(sim.t, 1);
      const rd = bar.querySelector('.rd');
      const txt = c.read ? c.read({ t: sim.t, frac, cnt, never, N: c.n }) : (c.show || []).map(k => {
        const th = c.theory ? c.theory(sim.t) : null;
        return `${G.b[k].name} ${n(frac[k], 3)}${th ? ' (Kolmogorov ' + n(th[k], 3) + ')' : ''}`;
      }).join(' · ');
      if (rd.textContent !== txt) rd.textContent = txt;
    }
    function loop(now) {
      raf = 0;
      if (!sim || !host.isConnected) return;
      const dtR = sim.last ? Math.max(0, Math.min(0.05, (now - sim.last) / 1000)) : 0; sim.last = now;
      advance(dtR); paint();
      if (sim.playing) raf = requestAnimationFrame(loop);
    }
    function play(on) {
      if (!sim) return; sim.playing = on; sim.last = 0;
      bar.querySelector('.pp').textContent = on ? 'Pause' : 'Play';
      if (on && !raf) raf = requestAnimationFrame(loop);
      if (!on && raf) { cancelAnimationFrame(raf); raf = 0; }
    }
    function startSim(cfg) {
      stopSim();
      colors = {}; for (const k in G.b) colors[k] = resolve(host, col(M.dc[k]));
      const out = {}; M.a.forEach(([i, j]) => { (out[i] = out[i] || []).push(j); });
      sim = { cfg: Object.assign({ n: 300, T: 10, sp: 1 }, cfg), rnd: AM.seeded(cfg.seed || 7), out, t: 0, hold: 0, last: 0, playing: false };
      reset();
      bar.textContent = '';
      const pp = h('button', { type: 'button', class: 'btn ghost small pp' }, 'Play'), rs = h('button', { type: 'button', class: 'btn ghost small' }, 'Restart');
      pp.addEventListener('click', () => play(!sim.playing));
      rs.addEventListener('click', () => { reset(); paint(); });
      bar.append(pp, rs, h('span', { class: 'clock' }), h('span', { class: 'rd' }));
      bar.hidden = false; fit(); paint();
      play(!still() && cfg.auto !== false);
    }
    function stopSim() { if (raf) cancelAnimationFrame(raf); raf = 0; sim = null; bar.hidden = true; const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, cv.width, cv.height); }

    return {
      set(spec) {
        sp = spec || {};
        if (sp.m !== mk) { stopSim(); build(sp.m); fit(); }
        if (sp.sim) { if (!sim || sim.cfg.id !== sp.sim.id) startSim(sp.sim); }
        else if (sim) stopSim();
        apply(); setCap(sp.cap);
      },
      destroy() { stopSim(); if (ro) ro.disconnect(); },
    };
  }

  /* ================================================================ animated bars / waterfall */
  // spec: { cats:[label], bars:[{k, c, v, b?, slot?, lab?, w?, dx?, sg?}], wf?, links:[{from,to,name}], br:[{c0,c1,name}],
  //         refY:[{y,name}], yMin?, yMax?, fmt?, h?, every?, cap? }
  function bars(host) {
    host.classList.add('sc');
    const box = h('div', { class: 'sc-box' }), svg = s('svg', { class: 'sc-svg2', role: 'img' }); box.append(svg); host.append(box);
    const setCap = capper(host);
    let sp = null, cur = null, raf = 0, lastW = -1;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { if (cur && Math.round(box.clientWidth) !== lastW) draw(cur); }) : null;
    if (ro) ro.observe(box);
    function target(p) {
      const nc = Math.max(1, p.cats.length), st = { bars: {}, nc };
      let lo = 0, hi = 0;
      p.bars.forEach(b => {
        const base = b.b || 0;
        st.bars[b.k] = { xf: (b.c + 0.5 + (b.dx || 0)) / nc, wf: (b.w || 1) / nc, b: base, v: b.v, op: 1, def: b };
        lo = Math.min(lo, base, base + b.v); hi = Math.max(hi, base, base + b.v);
      });
      (p.refY || []).forEach(r => { lo = Math.min(lo, r.y); hi = Math.max(hi, r.y); });
      if (p.yMin !== undefined) lo = p.yMin; if (p.yMax !== undefined) hi = p.yMax;
      const pad = (hi - lo) * 0.13 || 1; st.y0 = lo < 0 ? lo - pad : lo; st.y1 = hi > 0 ? hi + pad : hi;
      return st;
    }
    const lerp = (a, b, k) => a + (b - a) * k;
    function mix(A, B, k) {
      const st = { bars: {}, y0: lerp(A.y0, B.y0, k), y1: lerp(A.y1, B.y1, k) };
      for (const key in B.bars) { const b = B.bars[key], a = A.bars[key] || Object.assign({}, b, { v: 0, op: 0 }); st.bars[key] = { xf: lerp(a.xf, b.xf, k), wf: lerp(a.wf, b.wf, k), b: lerp(a.b, b.b, k), v: lerp(a.v, b.v, k), op: lerp(a.op, b.op, k), def: b.def }; }
      for (const key in A.bars) if (!B.bars[key]) { const a = A.bars[key]; st.bars[key] = Object.assign({}, a, { v: lerp(a.v, 0, k), op: lerp(a.op, 0, k) }); }
      return st;
    }
    function draw(st) {
      lastW = Math.round(box.clientWidth);
      const W = Math.max(280, lastW || 640), H = sp.h || 300, fmt = sp.fmt || autoFmt;
      const m = { l: 58, r: 14, t: sp.br ? 40 : 18, b: sp.cats.some(c => String(c).includes('\n')) ? 50 : 34 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
      const Y = y => m.t + (1 - (y - st.y0) / ((st.y1 - st.y0) || 1)) * ph, X = f => m.l + f * pw;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H); svg.textContent = '';
      svg.setAttribute('aria-label', sp.title || 'Bar chart');
      const g = s('g');
      const stp = niceStep(st.y1 - st.y0, 5);
      for (let v = Math.ceil(st.y0 / stp - 1e-9) * stp; v <= st.y1 + 1e-9; v += stp) {
        const vv = Math.abs(v) < stp * 1e-6 ? 0 : v;
        g.append(s('line', { x1: m.l, x2: m.l + pw, y1: Y(vv), y2: Y(vv), style: 'stroke:var(--grid)' }));
        g.append(s('text', { x: m.l - 8, y: Y(vv) + 4, 'text-anchor': 'end', class: 'tick' }, sp.tickFmt ? sp.tickFmt(vv) : tick(vv, stp)));
      }
      if (st.y0 < 0 && st.y1 > 0) g.append(s('line', { x1: m.l, x2: m.l + pw, y1: Y(0), y2: Y(0), style: 'stroke:var(--axis);stroke-width:1.5' }));
      (sp.refY || []).forEach(r => {
        g.append(s('line', { x1: m.l, x2: m.l + pw, y1: Y(r.y), y2: Y(r.y), style: 'stroke:var(--muted);stroke-width:1.5;stroke-dasharray:6 4' }));
        if (r.name) g.append(s('text', { x: m.l + pw - 4, y: Y(r.y) - 6, 'text-anchor': 'end', class: 'tick' }, r.name));
      });
      const nc = sp.cats.length, every = sp.every || 1;
      sp.cats.forEach((c, i) => {
        if (i % every && i !== nc - 1) return;
        const t = s('text', { x: X((i + 0.5) / nc), y: H - m.b + 18, 'text-anchor': 'middle', class: 'cat' });
        String(c).split('\n').forEach((line, li) => t.append(s('tspan', { x: X((i + 0.5) / nc), dy: li ? 15 : 0 }, line)));
        g.append(t);
      });
      const geo = {}, keys = Object.keys(st.bars);
      keys.forEach(key => {
        const b = st.bars[key], d = b.def, bw = Math.max(3, Math.min(70, pw * b.wf * 0.64)), x = X(b.xf) - bw / 2;
        const y0 = Y(Math.max(b.b, b.b + b.v)), y1 = Y(Math.min(b.b, b.b + b.v)), hh = Math.max(0, y1 - y0);
        geo[key] = { x, bw, top: y0, bot: y1, end: Y(b.b + b.v), start: Y(b.b) };
        if (b.op <= 0.01) return;
        g.append(s('rect', { x, y: y0, width: bw, height: Math.max(hh, 0.5), rx: Math.min(4, hh / 2, bw / 2), style: `fill:${col(d.slot)};opacity:${(d.ghost ? 0.3 : 1) * b.op}` }));
        if (d.lab !== '' && (hh > 0.4 || d.lab)) {
          const up = d.v >= 0, val = d.lab !== undefined ? d.lab : (d.sg && d.v > 0 ? '+' : '') + fmt(d.v);
          g.append(s('text', { x: x + bw / 2, y: up ? y0 - 6 : y1 + 15, 'text-anchor': 'middle', class: 'bv', style: `opacity:${b.op}` }, val));
        }
      });
      if (sp.wf) {
        const order = sp.bars.slice().sort((a, b) => a.c - b.c);
        for (let i = 0; i + 1 < order.length; i++) {
          const a = geo[order[i].k], b = geo[order[i + 1].k]; if (!a || !b) continue;
          g.append(s('line', { x1: a.x + a.bw, x2: b.x, y1: a.end, y2: a.end, style: 'stroke:var(--muted);stroke-width:1.2;stroke-dasharray:3 3' }));
        }
      }
      (sp.links || []).forEach(lk => {
        const a = geo[lk.from], b = geo[lk.to]; if (!a || !b) return;
        const x1 = a.x + a.bw / 2, x2 = b.x + b.bw / 2, yTop = Math.min(a.top, b.top) - 46, y1 = a.top - 21, y2 = b.top - 4;
        g.append(s('path', { d: `M${x1},${y1} C${x1},${yTop} ${x2},${yTop} ${x2},${y2 - 6}`, style: 'fill:none;stroke:var(--ink);stroke-width:2' }));
        g.append(s('path', { d: `M${x2},${y2} l-5,-9 l10,0 Z`, style: 'fill:var(--ink)' }));
        if (lk.name) g.append(s('text', { x: (x1 + x2) / 2, y: yTop + 4, 'text-anchor': 'middle', class: 'bv' }, lk.name));
      });
      (sp.br || []).forEach(br => {
        const xa = X(br.c0 / nc) + 4, xb = X((br.c1 + 1) / nc) - 4, y = m.t - 14;
        g.append(s('path', { d: `M${xa},${y + 8} V${y} H${xb} V${y + 8}`, style: `fill:none;stroke:${col(br.slot || 'ink')};stroke-width:2` }));
        g.append(s('text', { x: (xa + xb) / 2, y: y - 6, 'text-anchor': 'middle', class: 'bv' }, br.name));
      });
      svg.append(g); UI.keepInside(svg, W);
    }
    return {
      set(spec) {
        sp = Object.assign({}, spec); const tg = target(sp);
        if (raf) cancelAnimationFrame(raf); raf = 0;
        if (!cur || still()) { cur = tg; draw(cur); }
        else {
          const from = cur, t0 = performance.now(), dur = 750;
          const fr = now => { const k = Math.min(1, (now - t0) / dur); cur = k < 1 ? mix(from, tg, ease(k)) : tg; draw(cur); if (k < 1) raf = requestAnimationFrame(fr); else raf = 0; };
          raf = requestAnimationFrame(fr);
        }
        setCap(sp.cap);
      },
      destroy() { if (raf) cancelAnimationFrame(raf); if (ro) ro.disconnect(); },
    };
  }

  /* ================================================================ chart (wraps UI.chart) */
  function chart(host) {
    host.classList.add('sc');
    const box = h('div'); host.append(box);
    const setCap = capper(host), C = UI.chart(box);
    return { set(sp) { C.set(Object.assign({ height: 300 }, sp.cfg)); setCap(sp.cap); }, destroy() {} };
  }

  /* ================================================================ observation periods on an age line (exposure) */
  // spec: { lives:[[entryAge, years, exitLabel, isEvent]], band:[a,b], upto, sum, cap }
  function lexis(host) {
    host.classList.add('sc');
    const box = h('div', { class: 'sc-box' }), svg = s('svg', { class: 'sc-svg2', role: 'img', 'aria-label': 'Observation periods by age' }); box.append(svg); host.append(box);
    const setCap = capper(host);
    let sp = null, shown = 0, lastW = -1;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { if (sp && Math.round(box.clientWidth) !== lastW) draw(false); }) : null;
    if (ro) ro.observe(box);
    function draw(animate) {
      lastW = Math.round(box.clientWidth);
      const W = Math.max(300, lastW || 640), lv = sp.lives, rows = lv.length, rh = 38, top = 30, H = top + rows * rh + (sp.sum ? 74 : 40);
      const a0 = Math.floor(Math.min(...lv.map(l => l[0]))), a1 = Math.ceil(Math.max(...lv.map(l => l[0] + l[1])));
      const m = { l: 62, r: 70 }, pw = W - m.l - m.r, X = a => m.l + (a - a0) / (a1 - a0) * pw, [b0, b1] = sp.band;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H); svg.textContent = '';
      const g = s('g'), yb = top + rows * rh;
      g.append(s('rect', { x: X(b0), y: top - 10, width: X(b1) - X(b0), height: rows * rh + 10, style: 'fill:var(--em);opacity:.14' }));
      g.append(s('text', { x: (X(b0) + X(b1)) / 2, y: top - 14, 'text-anchor': 'middle', class: 'bv' }, `ages ${b0} to ${b1}`));
      g.append(s('text', { x: W - m.r + 8, y: top - 14, class: 'tick' }, 'counts'));
      for (let a = a0; a <= a1 + 1e-9; a += 0.5) {
        g.append(s('line', { x1: X(a), x2: X(a), y1: top - 4, y2: yb, style: `stroke:var(--grid);stroke-width:${a % 1 ? 1 : 1.5}` }));
        if (a % 1 === 0) g.append(s('text', { x: X(a), y: yb + 18, 'text-anchor': 'middle', class: 'tick' }, String(a)));
      }
      let tot = 0, ev = 0; const parts = [];
      lv.forEach((l, k) => {
        if (k >= sp.upto) return;
        const [e, t, ex, isEv] = l, y = top + k * rh + rh / 2, x0 = e, x1 = e + t, ia = Math.max(x0, b0), ib = Math.min(x1, b1), inside = Math.max(0, ib - ia);
        const row = s('g', { class: animate && k >= shown ? 'fade-in' : '' });
        row.append(s('text', { x: 8, y: y + 4, class: 'cat' }, 'Life ' + (k + 1)));
        row.append(s('line', { x1: X(x0), x2: X(x1), y1: y, y2: y, style: 'stroke:var(--muted);stroke-width:3;stroke-linecap:round' }));
        if (inside > 0) row.append(s('line', { x1: X(ia), x2: X(ib), y1: y, y2: y, style: 'stroke:var(--em);stroke-width:8;stroke-linecap:butt' }));
        if (isEv) { const xx = X(x1); row.append(s('path', { d: `M${xx - 6},${y - 6} L${xx + 6},${y + 6} M${xx - 6},${y + 6} L${xx + 6},${y - 6}`, style: 'stroke:var(--bad);stroke-width:3;stroke-linecap:round' })); }
        else row.append(s('circle', { cx: X(x1), cy: y, r: 5, style: 'fill:var(--surface);stroke:var(--ink);stroke-width:2' }));
        const far = X(x1) + 14 + ex.length * 6.4 > W - m.r; // keep the exit label out of the totals column
        row.append(s('text', { x: far ? X(x1) - 4 : X(x1) + 10, y: y - 9, 'text-anchor': far ? 'end' : 'start', class: 'tick' }, ex));
        const inEv = isEv && x1 >= b0 && x1 < b1;
        row.append(s('text', { x: W - m.r + 8, y: y + 5, class: 'bv' }, n(inside, 1) + (inEv ? ' + ✕' : '')));
        g.append(row); tot += inside; if (inEv) ev++; parts.push(n(inside, 1));
      });
      if (sp.sum && sp.upto) {
        g.append(s('text', { x: m.l, y: yb + 46, class: 'bv' }, `Time between ${b0} and ${b1}: ${parts.join(' + ')} = ${n(tot, 1)} years`));
        g.append(s('text', { x: m.l, y: yb + 66, class: 'bv' }, `CI diagnoses (✕) between ${b0} and ${b1}: ${ev}`));
      }
      svg.append(g); UI.keepInside(svg, W); shown = sp.upto;
    }
    return { set(spec) { const prev = sp ? shown : 0; sp = spec; shown = Math.min(prev, sp.upto); draw(!still()); setCap(sp.cap); }, destroy() { if (ro) ro.disconnect(); } };
  }

  /* ================================================================ simulated fund paths against a guarantee */
  // spec: { F, ch, G, T, sig, m (log drift a year), n, seed, ymax, theory, thName, cap }
  let clipId = 0;
  function paths(host) {
    host.classList.add('sc');
    const box = h('div', { class: 'sc-box' }), svg = s('svg', { class: 'sc-svg2', role: 'img', 'aria-label': 'Simulated fund paths and the guarantee' }); box.append(svg); host.append(box);
    const rd = h('div', { class: 'sc-read' }); host.append(rd);
    const setCap = capper(host);
    let sp = null, lastW = -1, key = '';
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { if (sp && Math.round(box.clientWidth) !== lastW) draw(false); }) : null;
    if (ro) ro.observe(box);
    function gen() {
      const rnd = AM.seeded(sp.seed || 11), steps = Math.round(sp.T * 12), dt = sp.T / steps, out = [];
      for (let p = 0; p < sp.n; p++) {
        let lw = 0; const pts = [[0, sp.F]];
        for (let k = 1; k <= steps; k++) { lw += sp.m * dt + sp.sig * Math.sqrt(dt) * normal(rnd); const t = k * dt; pts.push([t, sp.F * Math.pow(1 - sp.ch, t) * Math.exp(lw)]); }
        out.push(pts);
      }
      return out;
    }
    function draw(animate) {
      lastW = Math.round(box.clientWidth);
      const W = Math.max(300, lastW || 640), H = sp.h || 300, m = { l: 58, r: 20, t: 14, b: 34 }, pw = W - m.l - m.r, ph = H - m.t - m.b, ymax = sp.ymax || 2.6 * sp.G;
      const X = t => m.l + t / sp.T * pw, Y = v => m.t + (1 - v / ymax) * ph, clip = 'pc' + (clipId = (clipId || 0) + 1);
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H); svg.textContent = '';
      const g = s('g'), stp = niceStep(ymax, 5), lines = s('g', { 'clip-path': `url(#${clip})` }), cp = s('clipPath', { id: clip });
      cp.append(s('rect', { x: m.l, y: m.t, width: pw + 12, height: ph })); svg.append(cp);
      for (let v = 0; v <= ymax + 1e-9; v += stp) { g.append(s('line', { x1: m.l, x2: m.l + pw, y1: Y(v), y2: Y(v), style: 'stroke:var(--grid)' })); g.append(s('text', { x: m.l - 8, y: Y(v) + 4, 'text-anchor': 'end', class: 'tick' }, tick(v, stp))); }
      for (let t = 0; t <= sp.T; t += 2) g.append(s('text', { x: X(t), y: H - 12, 'text-anchor': 'middle', class: 'tick' }, t === 0 ? 'issue' : 'yr ' + t));
      let below = 0; const P = sp._paths;
      P.forEach((pts, i) => {
        const end = pts[pts.length - 1][1], claim = end < sp.G; if (claim) below++;
        const path = s('path', { d: pts.map((p, k) => (k ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(''), style: `fill:none;stroke:${claim ? 'var(--bad)' : 'var(--muted)'};stroke-width:${claim ? 1.6 : 1.2};opacity:${claim ? 0.8 : 0.35}` });
        if (animate) { path.setAttribute('pathLength', '1'); path.setAttribute('class', 'draw-on'); path.style.animationDelay = (i % 12) * 0.05 + 's'; }
        lines.append(path);
        if (claim) g.append(s('line', { x1: X(sp.T) + 4, x2: X(sp.T) + 4, y1: Y(end), y2: Y(sp.G), style: 'stroke:var(--bad);stroke-width:5;opacity:.25' }));
      });
      g.append(lines, s('line', { x1: m.l, x2: m.l + pw, y1: Y(sp.G), y2: Y(sp.G), style: 'stroke:var(--ink);stroke-width:2.5;stroke-dasharray:8 5' }));
      g.append(s('text', { x: m.l + 6, y: Y(sp.G) - 8, class: 'bv' }, 'Guarantee ' + n(sp.G, 0)));
      svg.append(g);
      rd.innerHTML = `<b>${below} of ${sp.n}</b> paths end below the guarantee (${n(100 * below / sp.n, 0)}%)${sp.theory !== undefined ? `. ${sp.thName || 'Model probability'}: ${n(100 * sp.theory, 1)}%` : ''}.`;
    }
    return {
      set(spec) {
        const k = JSON.stringify([spec.F, spec.ch, spec.T, spec.sig, spec.m, spec.n, spec.seed]);
        const fresh = k !== key; key = k; sp = Object.assign({}, spec);
        sp._paths = gen(); draw(fresh && !still()); setCap(sp.cap);
      },
      destroy() { if (ro) ro.disconnect(); },
    };
  }

  /* ================================================================ free drawing on a fixed canvas */
  // spec: { h, draw({svg, g, s, place, W, H}) }
  function custom(host) {
    host.classList.add('sc');
    const box = h('div', { class: 'sc-box' }), svg = s('svg', { class: 'sc-svg', role: 'img' }), ov = h('div', { class: 'sc-ov' });
    box.append(svg, ov); host.append(box);
    const setCap = capper(host);
    return {
      set(sp) {
        const W = 640, H = sp.h || 320; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('aria-label', sp.title || 'Diagram');
        svg.textContent = ''; ov.textContent = '';
        const g = s('g'); svg.append(g);
        sp.draw({ svg, g, s, col, W, H, place: (x, y, html, cls, w) => place(ov, x, y, W, H, html, cls, w) });
        math(ov); setCap(sp.cap);
      },
      destroy() {},
    };
  }

  window.SCENES = { states, bars, chart, lexis, paths, custom };

  /* ================================================================ lesson simulations */
  const SIMS = {};
  function simPanel(host, title, intro) {
    const P = UI.panel(host, title, intro), stage = h('div');
    P.out.append(stage);
    const sc = states(stage);
    return { P, sc };
  }

  SIMS.hsd = function (host) {
    const st = { inc: 1, rec: 0.25, sick: 3, sp: 2 };
    const { P, sc } = simPanel(host, 'Simulation: 400 lives in the healthy–sick–dead model',
      L`Every dot is one life, healthy at age 50. A dot leaves a box at the rate its intensity says. Hollow rings are lives that have been sick at some point. The probabilities in this lesson are simply the fractions of dots in each box, and the Kolmogorov equations predict those fractions: compare the two numbers under the diagram as the clock runs.`);
    const mu = (i, j, a) => {
      const b01 = (0.03 + 0.002 * (a - 50)) * st.inc, b02 = 0.004 + 0.0004 * (a - 50);
      return i === 0 && j === 1 ? b01 : i === 1 && j === 0 ? st.rec : i === 0 && j === 2 ? b02 : i === 1 && j === 2 ? st.sick * b02 : 0;
    };
    let tm = null;
    const run = () => {
      const E = AM.eulerKFE(3, mu, 50, 20, 0.02);
      sc.set({ m: 'hsd', sim: { id: 'les-hsd-' + JSON.stringify(st), n: 400, T: 20, sp: st.sp, mu: (i, j, t) => mu(i, j, 50 + t), rings: [1],
        clock: t => 'Age ' + n(50 + t, 1),
        read: x => { const th = E.P[Math.min(E.P.length - 1, Math.round(x.t / 0.02))][0]; return `In Healthy ${n(x.frac[0], 3)} (Kolmogorov ${n(th[0], 3)}) · Sick ${n(x.frac[1], 3)} (${n(th[1], 3)}) · Never left Healthy ${n(x.never, 3)}`; } },
        cap: 'Solid blue: never been sick. Blue rings: back in Healthy after a sickness. They count in \\({}_tp^{00}\\) but not in \\({}_tp^{\\overline{00}}\\). It is a random sample of 400 lives, so expect its fractions to wander a couple of percentage points from the formula.' });
    };
    const later = () => { clearTimeout(tm); tm = setTimeout(run, 250); };
    P.controls.append(
      UI.slider({ label: 'Sickness incidence multiplier', min: 0.5, max: 4, step: 0.5, value: st.inc, fmt: v => n(v, 1) + '×', onInput: v => { st.inc = v; later(); } }),
      UI.slider({ label: 'Recovery intensity', min: 0, max: 1, step: 0.05, value: st.rec, fmt: v => n(v, 2), onInput: v => { st.rec = v; later(); } }),
      UI.slider({ label: 'Sick mortality, multiple of healthy', min: 1, max: 10, step: 1, value: st.sick, fmt: v => n(v, 0) + '×', onInput: v => { st.sick = v; later(); } }),
      UI.slider({ label: 'Speed (years per second)', min: 0.5, max: 5, step: 0.5, value: st.sp, fmt: v => n(v, 1), onInput: v => { st.sp = v; later(); } }));
    run(); math(P.head);
  };

  SIMS.mdt = function (host) {
    const st = { qd: 0.03, qc: 0.05, qw: 0.15, when: 'end' };
    const { P, sc } = simPanel(host, 'Simulation: 1,000 policies through one year',
      L`Deaths and CI diagnoses happen throughout the year. Choose when lapses happen. When they all happen at the year end, they can't change how many people die. When they're spread through the year, people who lapse early can no longer die as policyholders, so the dependent death rate falls. The rates here are larger than in the exam question so you can see them.`);
    let tm = null;
    const run = () => {
      const md = -Math.log(1 - st.qd), mc = -Math.log(1 - st.qc), mw = -Math.log(1 - st.qw), end = st.when === 'end';
      const tot = md + mc + (end ? 0 : mw), qdDep = (1 - Math.exp(-tot)) * md / tot;
      sc.set({ m: 'mdt', sim: { id: 'les-mdt-' + JSON.stringify(st), n: 1000, T: 1, sp: 0.22, r: 2.4, hold: 3,
        mu: (i, j) => (i === 0 && j === 1 ? md : i === 0 && j === 2 ? mc : i === 0 && j === 3 && !end ? mw : 0),
        skip: end ? ['0-3'] : [], jumps: end ? [{ t: 1, from: 0, to: 3, p: st.qw }] : [],
        clock: t => 'Through the year: ' + n(t, 2),
        read: x => `Deaths so far ${x.cnt[1]} · expected by year end ${n(1000 * qdDep, 1)}, so \u202Fq(d) = ${n(qdDep, 4)}` },
        lab: { '0-3': end ? 'year end only' : L`\(\mu^{(w)}\)` },
        cap: 'A random sample of 1,000 policies, so the number of deaths will differ a little from the expected number each time.' });
    };
    const later = () => { clearTimeout(tm); tm = setTimeout(run, 250); };
    P.controls.append(
      UI.choice({ label: 'When lapses happen', options: [['end', 'All at year end'], ['spread', 'Spread through the year']], value: st.when, onChange: v => { st.when = v; run(); } }),
      UI.slider({ label: "Independent death rate q'(d)", min: 0.005, max: 0.1, step: 0.005, value: st.qd, fmt: v => n(v, 3), onInput: v => { st.qd = v; later(); } }),
      UI.slider({ label: "Independent CI rate q'(ci)", min: 0.005, max: 0.15, step: 0.005, value: st.qc, fmt: v => n(v, 3), onInput: v => { st.qc = v; later(); } }),
      UI.slider({ label: "Lapse rate q'(w)", min: 0, max: 0.4, step: 0.05, value: st.qw, fmt: v => n(v, 2), onInput: v => { st.qw = v; later(); } }));
    run(); math(P.head);
  };

  SIMS.joint = function (host) {
    const st = { lam: 0.002, bh: 1, sp: 3 };
    const { P, sc } = simPanel(host, 'Simulation: 300 couples, (x) aged 65 and (y) aged 62',
      L`Each dot is a couple. The diagonal arrow is the common shock: both die at once. Push \(\lambda\) up and watch more couples go straight to "Both dead". Turn up the broken-heart factor and the survivor's mortality rises after the partner dies. The readout checks the two results from the lesson: with no broken heart, (x)'s survival is still the life table's, and joint survival is \({}_tp_{65}\,{}_tp_{62}\,e^{\lambda t}\).`);
    let tm = null;
    const run = () => {
      const lam = st.lam, bh = st.bh;
      const mu = (i, j, t) => (i === 0 && j === 1 ? AM.mu(62 + t) - lam : i === 0 && j === 2 ? AM.mu(65 + t) - lam : i === 0 && j === 3 ? lam : i === 1 && j === 3 ? bh * AM.mu(65 + t) : i === 2 && j === 3 ? bh * AM.mu(62 + t) : 0);
      sc.set({ m: 'joint', sim: { id: 'les-joint-' + JSON.stringify(st), n: 300, T: 35, sp: st.sp, mu, seed: 5,
        clock: t => 'Year ' + n(t, 1) + ' (ages ' + n(65 + t, 0) + ' and ' + n(62 + t, 0) + ')',
        read: x => `Both alive ${n(x.frac[0], 3)} (formula ${n(AM.tpx(65, x.t) * AM.tpx(62, x.t) * Math.exp(lam * x.t), 3)}) · (x) alive ${n(x.frac[0] + x.frac[1], 3)} (life table ${n(AM.tpx(65, x.t), 3)})` },
        lab: { '0-1': L`\(\mu^S_{62+t}-\lambda\)`, '0-2': L`\(\mu^S_{65+t}-\lambda\)`, '0-3': L`\(\lambda\)` },
        cap: 'A random sample of 300 couples, so expect its fractions to wander a few percentage points from the formula.' });
    };
    const later = () => { clearTimeout(tm); tm = setTimeout(run, 250); };
    P.controls.append(
      UI.slider({ label: 'Common shock λ', min: 0, max: 0.0035, step: 0.0005, value: st.lam, fmt: v => n(v, 4), onInput: v => { st.lam = v; later(); } }),
      UI.slider({ label: 'Broken-heart factor after a death', min: 1, max: 3, step: 0.25, value: st.bh, fmt: v => n(v, 2) + '×', onInput: v => { st.bh = v; later(); } }),
      UI.slider({ label: 'Speed (years per second)', min: 1, max: 8, step: 1, value: st.sp, fmt: v => n(v, 0), onInput: v => { st.sp = v; later(); } }));
    run(); math(P.head);
  };

  window.SIMS = SIMS;
})();

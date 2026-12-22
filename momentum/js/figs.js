/* Momentum: figures for problems, drawn as SVG text so they can be rebuilt anywhere. Colours come from the page theme. */
(function (root) {
  'use strict';
  const MO = root.MO = root.MO || {};
  const V = c => (/^(ink|dim|line|blue|red|green|orange|purple|teal|hi|bg|soft)$/.test(c) ? `var(--${c})` : c);
  const N = x => Math.round(x * 100) / 100;
  const F = MO.fig = {};
  F.svg = (w, h, body, label) => `<svg class="fig" viewBox="0 0 ${w} ${h}" style="max-width:${w * 1.35}px" role="img" aria-label="${MO.esc(label || 'Diagram')}">${body}</svg>`;
  F.line = (x1, y1, x2, y2, c = 'ink', w = 2.5, x = '') => `<line x1="${N(x1)}" y1="${N(y1)}" x2="${N(x2)}" y2="${N(y2)}" stroke="${V(c)}" stroke-width="${w}" stroke-linecap="round" ${x}/>`;
  F.arr = function (x1, y1, x2, y2, c = 'blue', w = 3.5) {
    const a = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1), h = Math.min(11 + w, L * 0.6), k = 0.45;
    const p = s => `${N(x2 - h * Math.cos(a - s))},${N(y2 - h * Math.sin(a - s))}`;
    return F.line(x1, y1, x2 - h * 0.7 * Math.cos(a), y2 - h * 0.7 * Math.sin(a), c, w) + `<polygon points="${N(x2)},${N(y2)} ${p(k)} ${p(-k)}" fill="${V(c)}"/>`;
  };
  F.t = (x, y, s, o = {}) => `<text x="${N(x)}" y="${N(y)}" text-anchor="${o.a || 'middle'}" fill="${V(o.c || 'ink')}" font-size="${o.z || 15}" ${o.b ? 'font-weight="700"' : ''} ${o.r ? `transform="rotate(${o.r} ${N(x)} ${N(y)})"` : ''}>${s}</text>`;
  F.path = (pts, c = 'blue', w = 3.5, x = '') => `<polyline points="${pts.map(p => N(p[0]) + ',' + N(p[1])).join(' ')}" fill="none" stroke="${V(c)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
  F.dot = (x, y, r = 5, c = 'ink') => `<circle cx="${N(x)}" cy="${N(y)}" r="${r}" fill="${V(c)}"/>`;
  F.ring = (x, y, r, c = 'ink', w = 2.5, x2 = '') => `<circle cx="${N(x)}" cy="${N(y)}" r="${r}" fill="none" stroke="${V(c)}" stroke-width="${w}" ${x2}/>`;
  F.box = (x, y, w, h, c = 'ink', fill = 'soft', rx = 4) => `<rect x="${N(x)}" y="${N(y)}" width="${N(w)}" height="${N(h)}" rx="${rx}" fill="${V(fill)}" stroke="${V(c)}" stroke-width="2.5"/>`;
  F.ground = (x1, x2, y) => { let s = F.line(x1, y, x2, y); for (let x = x1 + 8; x < x2; x += 16) s += F.line(x, y + 3, x - 7, y + 11, 'dim', 1.5); return s; };

  /* A labelled graph. x and y are [min, max, step, 'label (unit)'] */
  F.plot = function (o) {
    const w = o.w || 380, h = o.h || 250, L = 52, Rr = 14, T = 14, B = 42, [x0, x1, xs, xl] = o.x, [y0, y1, ys, yl] = o.y;
    const X = v => L + (v - x0) / (x1 - x0) * (w - L - Rr), Y = v => h - B - (v - y0) / (y1 - y0) * (h - T - B);
    let s = '';
    for (let v = x0; v <= x1 + 1e-9; v += xs) s += F.line(X(v), Y(y0), X(v), Y(y1), 'line', 1) + F.t(X(v), Y(y0) + 17, MO.g(v), { z: 13, c: 'dim' });
    for (let v = y0; v <= y1 + 1e-9; v += ys) s += F.line(X(x0), Y(v), X(x1), Y(v), 'line', 1) + F.t(L - 7, Y(v) + 4.5, MO.g(v), { z: 13, a: 'end', c: 'dim' });
    s += F.line(X(x0), Y(y0), X(x0), Y(y1), 'ink', 2) + F.line(X(x0), Y(Math.max(y0, Math.min(0, y1))), X(x1), Y(Math.max(y0, Math.min(0, y1))), 'ink', 2);
    if (o.shade) s += `<polygon points="${o.shade.map(p => N(X(p[0])) + ',' + N(Y(p[1]))).join(' ')}" fill="var(--blue)" opacity=".18"/>`;
    (o.lines || []).forEach(l => { s += F.path(l.p.map(p => [X(p[0]), Y(p[1])]), l.c || 'blue', 3.5); });
    (o.dots || []).forEach(d => { s += F.dot(X(d[0]), Y(d[1]), 5.5, d[3] || 'red') + (d[2] ? F.t(X(d[0]) + 8, Y(d[1]) - 8, d[2], { a: 'start', z: 14 }) : ''); });
    s += F.t((L + w - Rr) / 2, h - 5, xl, { z: 14 }) + F.t(13, (T + h - B) / 2, yl, { z: 14, r: -90 });
    return F.svg(w, h, s, o.label || `Graph of ${yl} against ${xl}`);
  };
  /* A small sketch graph with no numbers. fn gives y from −1 to 1 for x from 0 to 1. */
  F.mini = function (fn, yl, label, signed = true) {
    const w = 170, h = 116, L = 26, y0 = signed ? 54 : 96, k = signed ? 42 : 80, pts = [];
    for (let i = 0; i <= 40; i++) pts.push([L + i / 40 * 132, y0 - fn(i / 40) * k]);
    return F.svg(w, h, F.arr(L, 104, L, 6, 'ink', 1.8) + F.arr(L, y0, w - 4, y0, 'ink', 1.8) + F.path(pts, 'blue', 3.5) + F.t(12, 18, yl, { z: 15 }) + F.t(w - 9, y0 + 16, 't', { z: 15 }), label || 'Sketch graph');
  };

  /* A box on a floor with labelled pushes: list of [side, size 0..1, label, colour] */
  F.push = function (o) {
    const w = 440, h = 170, bw = 74, bh = 56, cx = w / 2, fy = 126; let s = F.ground(20, w - 20, fy) + F.box(cx - bw / 2, fy - bh, bw, bh) + F.t(cx, fy - bh / 2 + 5, o.box || '', { z: 15 });
    const at = { left: 0, right: 0, up: 0, down: 0 };
    (o.f || []).forEach(([side, size, label, c = 'blue']) => {
      const k = at[side]++, len = 34 + 62 * size, y = fy - bh / 2 + (k ? 20 * (k % 2 ? 1 : -1) : 0);
      if (side === 'right') s += F.arr(cx + bw / 2, y, cx + bw / 2 + len, y, c) + F.t(cx + bw / 2 + len + 7, y + 5, label, { a: 'start', z: 14 });
      if (side === 'left') s += F.arr(cx - bw / 2, y, cx - bw / 2 - len, y, c) + F.t(cx - bw / 2 - len - 7, y + 5, label, { a: 'end', z: 14 });
      if (side === 'up') s += F.arr(cx, fy - bh, cx, fy - bh - Math.min(58, len), c) + F.t(cx + 10, fy - bh - 26, label, { a: 'start', z: 14 });
      if (side === 'down') s += F.arr(cx, fy, cx, fy + 34, c) + F.t(cx + 10, fy + 28, label, { a: 'start', z: 14 });
    });
    return F.svg(w, h, s, o.label || 'A box on a floor with pushes on it');
  };
  F.incline = function (deg, o = {}) {
    const w = 360, h = 190, x0 = 40, y0 = 160, run = Math.min(270, 118 / Math.max(MO.tan(deg), 0.01)), x1 = x0 + run, y1 = y0 - run * MO.tan(deg), a = MO.rad(deg);
    const mx = x0 + run * 0.55, my = y0 - run * 0.55 * Math.tan(a), u = [Math.cos(a), -Math.sin(a)], nn = [-Math.sin(a), -Math.cos(a)];
    const P = (s, t) => [mx + u[0] * s + nn[0] * t, my + u[1] * s + nn[1] * t], c = [P(-24, 0), P(24, 0), P(24, 36), P(-24, 36)];
    let s = `<polygon points="${x0},${y0} ${N(x1)},${y0} ${N(x1)},${N(y1)}" fill="var(--soft)" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round"/>`;
    s += `<polygon points="${c.map(p => N(p[0]) + ',' + N(p[1])).join(' ')}" fill="var(--bg)" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round"/>`;
    s += `<path d="M ${x0 + 44} ${y0} A 44 44 0 0 0 ${N(x0 + 44 * Math.cos(a))} ${N(y0 - 44 * Math.sin(a))}" fill="none" stroke="var(--red)" stroke-width="2.5"/>` + F.t(x0 + 66, y0 - 8, o.ang || MO.g(deg) + '°', { z: 15, c: 'red' });
    const mid = P(0, 18); s += F.t(mid[0], mid[1] + 5, o.box || '', { z: 14 });
    return F.svg(w, h, s, `A box on a ramp at ${MO.g(deg)} degrees`);
  };
  /* Transverse wave on a measured grid. A in cm, lam in m, n waves shown */
  F.wave = function (A, lam, o) {
    const len = o.len, w = 400, h = 230, pts = [];
    for (let i = 0; i <= 160; i++) { const x = i / 160 * len; pts.push([x, A * Math.sin(2 * Math.PI * x / lam)]); }
    return F.plot({ w, h, x: [0, len, o.xs, o.xl], y: [-o.top, o.top, o.ys, o.yl], lines: [{ p: pts, c: 'purple' }], label: o.label });
  };
  /* A battery with resistors in series or in parallel */
  F.circuit = function (kind, volts, rs) {
    const w = 380, h = 200, L = 60, Rr = 330, T = 36, B = 164, gap = 'var(--bg)';
    const res = (x, y, lab, v) => (v ? `<rect x="${x - 15}" y="${y - 26}" width="30" height="52" fill="${gap}"/>` + F.path([[x, y - 26], [x + 10, y - 21], [x - 10, y - 13], [x + 10, y - 4], [x - 10, y + 5], [x + 10, y + 13], [x - 10, y + 21], [x, y + 26]], 'orange', 3) + F.t(x + 17, y + 5, lab, { a: 'start', z: 15 })
      : `<rect x="${x - 26}" y="${y - 14}" width="52" height="28" fill="${gap}"/>` + F.path([[x - 26, y], [x - 21, y - 10], [x - 13, y + 10], [x - 4, y - 10], [x + 5, y + 10], [x + 13, y - 10], [x + 21, y + 10], [x + 26, y]], 'orange', 3) + F.t(x, y + 30, lab, { z: 15 }));
    let s = F.path([[L, 88], [L, T], [Rr, T], [Rr, B], [L, B], [L, 112]], 'ink', 2.5);
    s += F.line(L - 20, 88, L + 20, 88, 'ink', 3) + F.line(L - 10, 98, L + 10, 98, 'ink', 6) + F.line(L - 20, 106, L + 20, 106, 'ink', 0.01) + F.line(L, 98, L, 114, 'ink', 2.5) + F.t(L + 28, 100, volts, { a: 'start', z: 16, b: 1 });
    if (kind === 'series') rs.forEach((r, i) => { s += res(L + (Rr - L) * (i + 0.8) / (rs.length + 0.6), T, r, false); });
    else { rs.forEach((r, i) => { const x = rs.length === 2 ? [215, Rr][i] : [175, 250, Rr][i]; if (x !== Rr) s += F.line(x, T, x, B, 'ink', 2.5) + F.dot(x, T, 4) + F.dot(x, B, 4); s += res(x, 100, r, true); }); }
    return F.svg(w + 30, h, s, `A ${volts.replace(/<[^>]+>/g, '')} battery with ${rs.length} resistor${rs.length > 1 ? 's in ' + kind : ''}`);
  };
  /* A ball on a circle, seen from above. deg is where it is; ccw is the way it goes */
  F.orbit = function (deg, ccw, o = {}) {
    const w = 260, h = 230, cx = 130, cy = 115, r = 78, x = cx + r * MO.cos(deg), y = cy - r * MO.sin(deg), t = deg + (ccw ? 90 : -90), a0 = deg - (ccw ? 62 : -62);
    let s = F.ring(cx, cy, r, 'dim', 2, 'stroke-dasharray="5 7"') + F.dot(cx, cy, 4) + F.line(cx, cy, x, y, 'ink', 2) + F.dot(x, y, 12, 'blue');
    const q = [], from = deg + (ccw ? -48 : 48); for (let i = 0; i <= 12; i++) { const d = a0 + (from - a0) * i / 12 + 0; q.push([cx + (r + 20) * MO.cos(d + (ccw ? -14 : 14) * 0), cy - (r + 20) * MO.sin(d)]); }
    s += F.path(q.slice(0, -1), 'red', 3) + F.arr(q[8][0], q[8][1], q[12][0], q[12][1], 'red', 3) + (o.label ? F.t(cx, h - 6, o.label, { z: 14 }) : '');
    return F.svg(w, h, s, `A ball moving ${ccw ? 'counterclockwise' : 'clockwise'} on a circle, now at ${deg} degrees`);
  };
  F.toss = function (o) { // a ledge launch: height, speed, distance labels
    const w = 380, h = 200, ex = 110, ey = 48, gy = 168, pts = []; for (let i = 0; i <= 20; i++) { const u = i / 20; pts.push([ex + 190 * u, ey - 8 + (gy - ey + 4) * u * u]); }
    return F.svg(w, h, `<path d="M 20 ${ey} H ${ex} V ${gy}" fill="none" stroke="var(--ink)" stroke-width="2.5"/>` + F.ground(ex, w - 16, gy) + F.path(pts, 'dim', 2, 'stroke-dasharray="4 7"') + F.dot(ex, ey - 8, 8, 'blue') + F.arr(ex + 10, ey - 8, ex + 74, ey - 8, 'red') + F.t(ex + 80, ey - 14, o.v || '', { a: 'start', z: 15, c: 'red' })
      + F.arr(ex - 22, gy - 60, ex - 22, ey + 4, 'dim', 2) + F.arr(ex - 22, gy - 60, ex - 22, gy - 2, 'dim', 2) + F.t(ex - 32, gy - 54, o.h || '', { a: 'end', z: 15 }) + (o.x ? F.t(ex + 100, gy + 26, o.x, { z: 15 }) : ''), 'A ball leaving a ledge sideways and curving down to the ground');
  };
  F.vec = function (list, o = {}) { // arrows from one origin: [deg, length 0..1, label, colour]
    const w = 260, h = 220, cx = 130, cy = 110; let s = F.line(14, cy, w - 14, cy, 'line', 1.5) + F.line(cx, 10, cx, h - 10, 'line', 1.5) + F.t(w - 10, cy + 18, '+x', { a: 'end', z: 13, c: 'dim' }) + F.t(cx + 8, 20, '+y', { a: 'start', z: 13, c: 'dim' });
    list.forEach(([d, L, lab, c = 'blue']) => { const k = o.exact ? 92 * L : 30 + 62 * L, x = cx + k * MO.cos(d), y = cy - k * MO.sin(d); s += F.arr(cx, cy, x, y, c) + F.t(x + 14 * MO.cos(d), y - 12 * MO.sin(d) + 5, lab, { a: Math.abs(MO.cos(d)) < 0.3 ? 'middle' : MO.cos(d) > 0 ? 'start' : 'end', z: 14, c }); });
    return F.svg(w, h, s, o.label || 'Arrows drawn from one point');
  };
})(typeof window !== 'undefined' ? window : globalThis);

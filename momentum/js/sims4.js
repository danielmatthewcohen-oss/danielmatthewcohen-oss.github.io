/* Momentum simulations: geometry, trigonometry, statistics and calculus. */
(function (root) {
  'use strict';
  const MO = root.MO, { sim, clean, sin, cos, tan } = MO, { N, lead, plus, grid, curve, dot, banner, near, clamp } = MO.simtools, D = Math.PI / 180;
  const cm = v => MO.q(clean(Number(v.toFixed(2))), 'cm'), m1 = v => MO.q(clean(Number(v.toFixed(1))), 'm'), pct = (x, d = 1) => N(x * 100, d) + '%';

  /* ---------- geometry ---------- */
  sim('transversal', {
    say: 'Two lines crossed by a third, with all eight angles written in', h: 340, keep: true,
    ctl: [{ k: 't', label: 'Angle of the crossing line', min: 30, max: 150, step: 1, v: 62, u: 'deg' }, { k: 's', label: 'Tilt of the bottom line', min: -25, max: 25, step: 1, v: 12, u: 'deg' }],
    draw(S, g) {
      const { t, s } = S.p, cx = g.W / 2, ys = [106, 236], dy = 65 / tan(t), P = [[cx + (t === 90 ? 0 : dy), ys[0]], [cx - (t === 90 ? 0 : dy), ys[1]]], L = g.W, par = s === 0, r = 30;
      P.forEach(([x, y], i) => { const q = i ? s : 0; g.line(x - L * cos(q), y + L * sin(q), x + L * cos(q), y - L * sin(q), i ? (par ? 'ink' : 'red') : 'ink', 3.5); }); g.line(cx - 200 * cos(t), 171 + 200 * sin(t), cx + 200 * cos(t), 171 - 200 * sin(t), 'purple', 3.5);
      P.forEach(([x, y], i) => { const q = i ? s : 0, a = t - q; [[q, t, a], [t, q + 180, 180 - a], [q + 180, t + 180, a], [t + 180, q + 360, 180 - a]].forEach(([u, v, z], k) => { const c = k % 2 ? 'orange' : 'blue', w = (u + v) / 2, far = z < 45 ? 62 : 50; g.arc(x, y, r, -v * D, -u * D, c, 4); g.text(N(z) + '°', x + far * cos(w), y - far * sin(w) + 5, { c, b: true, z: 15 }); }); });
      if (par) [0, 1].forEach(i => { const x = g.W - 34, y = ys[i]; g.path([[x - 8, y - 8], [x, y], [x - 8, y + 8]], 'green', 3); }); g.text(par ? 'Parallel' : 'Not parallel', 12, g.H - 12, { a: 'left', hand: true, z: 17, c: par ? 'green' : 'red' });
    },
    read: S => { const { t, s } = S.p; return [['Top right angle, top crossing', t + '°'], ['The matching one below', N(t - s) + '°'], ['Two inside angles on the right', `${180 - t}° + ${N(t - s)}° = ${N(180 - s)}°`]]; },
    goals: [
      { t: 'Make the **matching** angles at the two crossings equal.', ok: S => S.p.s === 0, why: 'It happens only when the lines are parallel. Then one angle tells you all eight.' },
      { t: 'Make **all eight** angles the same.', ok: S => S.p.s === 0 && S.p.t === 90, why: 'All 90°. Next-door angles always add up to 180°, so they can be equal only at a right angle.' },
      { t: 'Make the two inside angles on the right add up to exactly **200°**. What do the lines do on that side?', ok: S => S.p.s === -20, why: 'They spread apart, and they meet on the other side. At exactly 180° they never meet.' }
    ]
  });

  sim('squares', {
    say: 'A triangle with a square drawn on each side', h: w => clamp(w * 0.72, 330, 420), keep: true,
    ctl: [{ k: 'a', label: 'Side a', min: 2, max: 12, step: 1, v: 3, u: 'cm' }, { k: 'b', label: 'Side b', min: 2, max: 12, step: 1, v: 5, u: 'cm' }, { k: 'C', label: 'Angle between them', min: 40, max: 140, step: 1, v: 90, u: 'deg' }],
    c2: S => clean(Number((S.p.a ** 2 + S.p.b ** 2 - 2 * S.p.a * S.p.b * cos(S.p.C)).toFixed(6))),
    draw(S, g) {
      const { a, b, C } = S.p, P = [[0, 0], [b, 0], [a * cos(C), a * sin(C)]];
      const sq = (p, q) => { const d = [q[0] - p[0], q[1] - p[1]], n = [d[1], -d[0]]; return [p, q, [q[0] + n[0], q[1] + n[1]], [p[0] + n[0], p[1] + n[1]]]; };
      const Q = [[sq(P[0], P[1]), 'orange', b * b, 'b²'], [sq(P[2], P[0]), 'blue', a * a, 'a²'], [sq(P[1], P[2]), 'green', this.c2(S), 'c²']], all = Q.flatMap(q => q[0]).concat(P), xs = all.map(p => p[0]), ys = all.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.min((g.W - 24) / (x1 - x0), (g.H - 24) / (y1 - y0)), X = x => g.W / 2 + (x - (x0 + x1) / 2) * k, Y = y => g.H / 2 - (y - (y0 + y1) / 2) * k, T = p => [X(p[0]), Y(p[1])];
      Q.forEach(([s, col, v, nm]) => { g.fade(0.28, () => g.poly(s.map(T), col)); g.poly(s.map(T), null, col, 3); const mx = s.reduce((t, p) => t + p[0], 0) / 4, my = s.reduce((t, p) => t + p[1], 0) / 4, side = Math.sqrt(v) * k; g.text(side > 62 ? `${nm} = ${N(v, 1)}` : N(v, 1), X(mx), Y(my) + 6, { hand: true, b: true, z: side > 90 ? 19 : 15 }); });
      g.poly(P.map(T), 'bg', 'ink', 3.5); if (C === 90) { const z = 12; g.path([[X(0) + z, Y(0)], [X(0) + z, Y(0) - z], [X(0), Y(0) - z]], 'ink', 2); }
    },
    read: S => { const { a, b } = S.p, c = S.d.c2(S), s = a * a + b * b; return [['a² + b²', N(s)], ['c²', N(c, 2)], ['c', cm(Math.sqrt(c))], ['Compare', near(s, c, 0.01) ? 'Equal: a right angle' : s > c ? 'a² + b² is bigger' : 'c² is bigger']]; },
    goals: [
      { t: 'With a right angle, find another triangle where **c is a whole number**. (3, 4, 5 is the famous one.)', ok: S => S.p.C === 90 && Number.isInteger(clean(Math.sqrt(S.d.c2(S)))) && !(Math.min(S.p.a, S.p.b) === 3), why: '5, 12, 13 works. So does 6, 8, 10, which is just 3, 4, 5 doubled.' },
      { t: 'Make $a^2 + b^2$ **bigger** than $c^2$.', ok: S => S.p.a ** 2 + S.p.b ** 2 > S.d.c2(S) + 0.5, why: 'Close the angle to less than 90°. The rule works only for a right angle, so you can also use it to check for one.' },
      { t: 'With a right angle, make the big square exactly **twice** as big as one of the small ones.', ok: S => S.p.C === 90 && S.p.a === S.p.b, why: 'With two equal sides, $c^2 = 2a^2$, so $c = a sqrt{2}$. That is the diagonal of a square.' }
    ]
  });

  sim('shadow', {
    say: 'A tree and a person in sunlight, with their shadows on the ground', h: 310, keep: true,
    ctl: [{ k: 's', label: 'Height of the sun', min: 20, max: 70, step: 1, v: 30, u: 'deg' }, { k: 'T', label: 'Height of the tree', min: 3, max: 10, step: 0.5, v: 7, u: 'm' }, { k: 'P', label: 'Height of the person', min: 1, max: 2, step: 0.1, v: 1.5, u: 'm' }, { k: 'd', label: 'Person’s distance from the tree', min: 1, max: 24, step: 0.1, v: 3, u: 'm' }],
    sh: S => [S.p.T / tan(S.p.s), S.p.P / tan(S.p.s)],
    draw(S, g) {
      const { s, T, P, d } = S.p, [A, B] = this.sh(S), base = g.H - 44, k = Math.min((g.W - 86) / Math.max(A, d + B, 12), (base - 50) / T), x0 = Math.max(58, 12 + T * k * 0.2), X = v => x0 + v * k, tip = near(A, d + B, 0.12);
      g.circ(24, 26, 15, 'hi', 'orange', 2.5); g.ground(base, 4, g.W - 4);
      g.line(X(0), base + 2, X(A), base + 2, 'blue', 7); g.line(X(d), base + 2, X(d + B), base + 2, 'orange', 7); g.line(X(0), base - T * k, X(A), base, 'hi', 3, [7, 5]); g.line(X(d), base - P * k, X(d + B), base, 'hi', 3, [7, 5]);
      const h = T * k; g.line(X(0), base, X(0), base - h * 0.5, 'ink', 6); g.poly([[X(0) - h * 0.2, base - h * 0.32], [X(0) + h * 0.2, base - h * 0.32], [X(0), base - h]], 'green', 'ink', 2); const p = P * k; g.circ(X(d), base - p + p * 0.12, Math.max(3, p * 0.12), 'red'); g.line(X(d), base - p * 0.76, X(d), base - p * 0.36, 'red', Math.max(3, p * 0.12)); g.line(X(d), base - p * 0.36, X(d) - p * 0.12, base, 'red', 3); g.line(X(d), base - p * 0.36, X(d) + p * 0.12, base, 'red', 3);
      g.arc(X(A), base, 30, Math.PI, Math.PI + s * D, 'purple', 3); g.text(s + '°', X(A) - 62, base - 6, { c: 'purple', z: 14 }); g.text(`${N(A, 1)} m`, X(A / 2), base + 26, { c: 'blue', b: true, z: 15 }); const px = clamp(X(d + B / 2), 30, g.W - 30); g.text(`${N(B, 1)} m`, px, base + (Math.abs(px - X(A / 2)) < 54 ? 42 : 26), { c: 'orange', b: true, z: 15 }); if (tip) g.circ(X(A), base + 2, 13, null, 'green', 4);
    },
    read: S => { const [A, B] = S.d.sh(S); return [['Tree ÷ its shadow', N(S.p.T / A, 3)], ['Person ÷ their shadow', N(S.p.P / B, 3)], ['Tree ÷ person', N(S.p.T / S.p.P, 2)], ['Tree’s shadow ÷ person’s', N(A / B, 2)]]; },
    goals: [
      { t: 'Move the person until the **tips** of the two shadows line up.', ok: S => { const [A, B] = S.d.sh(S); return near(A, S.p.d + B, 0.12); }, why: 'Now the small triangle sits inside the big one, with the same angles. This is how you measure a tree without climbing it.' },
      { t: 'Make every shadow **as long** as the thing is tall.', ok: S => S.p.s === 45, why: 'At 45°, height and shadow match for everything at once. The ratio depends on the sun, not on the thing.' },
      { t: 'Make the tree exactly **4 times** as tall as the person. How do the shadows compare?', ok: S => near(S.p.T, 4 * S.p.P, 0.001), why: 'Also 4 times. In similar shapes, every length is multiplied by the same number.' }
    ]
  });

  sim('wheel', {
    say: 'A wheel rolling along the ground, unrolling its edge as it goes', h: 300, keep: true,
    ctl: [{ k: 'r', label: 'Radius', min: 0.5, max: 2.5, step: 0.1, v: 1, u: 'm' }, { k: 'a', label: 'Angle it has turned', min: 0, max: 720, step: 1, v: 100, u: 'deg' }],
    arc: S => S.p.r * S.p.a * D,
    draw(S, g) {
      const { r, a } = S.p, base = g.H - 56, d = this.arc(S), k = Math.min((g.W - 40) / (2 * r + 4 * Math.PI * r), (base - 24) / (2 * r)), R = r * k, x0 = 20 + R, x = x0 + d * k, y = base - R, one = 2 * Math.PI * R;
      g.ground(base, 4, g.W - 4); g.line(x0, base, x, base, 'red', 7); [0, 1, 2].forEach(i => { g.line(x0 + one * i, base + 14, x0 + one * i, base + 26, 'dim', 2); g.text(i === 1 ? '1 turn' : i + (i ? ' turns' : ''), clamp(x0 + one * i, 24, g.W - 28), base + 44, { z: 14, c: 'dim' }); });
      g.circ(x, y, R, 'bg', 'ink', 3); const f = Math.min(a, 360); if (f > 0) { const n = 60, down = Math.PI / 2, P = [[x, y]]; for (let i = 0; i <= n; i++) { const w = down + f * D * i / n; P.push([x + R * Math.cos(w), y + R * Math.sin(w)]); } g.fade(0.25, () => g.poly(P, 'red')); g.path(P.slice(1), 'red', 6); }
      const w = Math.PI / 2 + a * D; g.line(x, y, x, base, 'blue', 3); g.line(x, y, x + R * Math.cos(w), y + R * Math.sin(w), 'blue', 3); g.circ(x + R * Math.cos(w), y + R * Math.sin(w), 6, 'orange', 'bg', 2); g.circ(x, y, 4, 'ink'); if (d * k > 60) g.text(`${N(d, 2)} m`, (x0 + x) / 2, base - 10, { c: 'red', b: true, z: 16 });
    },
    read: S => { const { r, a } = S.p, d = S.d.arc(S); return [['Rolled', MO.q(clean(Number(d.toFixed(2))), 'm')], ['One full turn, 2πr', MO.q(clean(Number((2 * Math.PI * r).toFixed(2))), 'm')], ['Rolled ÷ radius', N(d / r, 2)], ['Shaded area', a >= 360 ? 'The whole wheel' : MO.q(clean(Number((a / 360 * Math.PI * r * r).toFixed(2))), 'm^2')]]; },
    goals: [
      { t: 'Roll exactly **one full turn**. How many widths of the wheel is that?', ok: S => S.p.a === 360, why: 'A little over 3 widths: π of them, about 3.14. That is true for every circle there is.' },
      { t: 'Roll exactly as far as the **radius**. What angle is that?', ok: S => near(S.d.arc(S) / S.p.r, 1, 0.009), why: 'About 57°, whatever the size of the wheel. That angle is called 1 **radian**.' },
      { t: 'Find a wheel that rolls **10 meters** in one turn.', ok: S => S.p.a === 360 && near(S.d.arc(S), 10, 0.1), why: 'Work backward: $10 ÷ 2π$ is about 1.6 m.' }
    ]
  });

  sim('foldbox', {
    say: 'A flat piece of cardboard that folds up into a box', h: w => clamp(w * 0.62, 320, 400), keep: true,
    ctl: [{ k: 'l', label: 'Length', min: 1, max: 6, step: 1, v: 3, u: 'cm' }, { k: 'w', label: 'Width', min: 1, max: 6, step: 1, v: 2, u: 'cm' }, { k: 'h', label: 'Height', min: 1, max: 6, step: 1, v: 1, u: 'cm' }, { k: 'f', label: 'Folded', min: 0, max: 100, step: 1, v: 60, u: '%', fmt: v => v + '%' }],
    draw(S, g) {
      const { l, w, h, f } = S.p, t = f / 100 * 90, c = cos(t), s = sin(t);
      // every face starts flat on the table, hinged at the edge it shares with the bottom; the lid hangs from the back
      const back = [[0, w, 0], [l, w, 0], [l, w + h * c, h * s], [0, w + h * c, h * s]], c2 = cos(2 * t), s2 = sin(2 * t), F = [['Bottom', [[0, 0, 0], [l, 0, 0], [l, w, 0], [0, w, 0]], 'orange'], ['Front', [[0, 0, 0], [l, 0, 0], [l, -h * c, h * s], [0, -h * c, h * s]], 'blue'], ['Back', back, 'blue'], ['Left', [[0, 0, 0], [0, w, 0], [-h * c, w, h * s], [-h * c, 0, h * s]], 'green'], ['Right', [[l, 0, 0], [l, w, 0], [l + h * c, w, h * s], [l + h * c, 0, h * s]], 'green'], ['Top', [back[3], back[2], [l, w + h * c + w * c2, h * s + w * s2], [0, w + h * c + w * c2, h * s + w * s2]], 'orange']];
      const u = 34, P = ([x, y, z]) => [x * cos(u) + y * sin(u), (-x * sin(u) + y * cos(u)) * 0.6 + z * 0.8], pts = F.flatMap(q => q[1].map(P)), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), W = Math.max(...xs) - Math.min(...xs), H = Math.max(...ys) - Math.min(...ys), k = Math.min((g.W - 40) / W, (g.H - 70) / H, 54), ox = g.W / 2 - (Math.max(...xs) + Math.min(...xs)) / 2 * k, oy = (g.H - 26) / 2 + (Math.max(...ys) + Math.min(...ys)) / 2 * k;
      const Q = p => { const [a, b] = P(p); return [ox + a * k, oy - b * k]; }, far = q => { const n = q[1].length; return q[1].reduce((a, p) => a + (-p[0] * sin(u) + p[1] * cos(u)) * 0.8 - p[2] * 0.6, 0) / n; };
      F.map(q => [far(q), q]).sort((a, b) => b[0] - a[0]).forEach(([, [nm, pt, col]]) => { const s2d = pt.map(Q); g.fade(0.62, () => g.poly(s2d, col)); g.poly(s2d, null, 'ink', 2.5); if (f < 55) { const mx = s2d.reduce((a, p) => a + p[0], 0) / 4, my = s2d.reduce((a, p) => a + p[1], 0) / 4, wd = Math.abs(s2d[1][0] - s2d[0][0]) + Math.abs(s2d[2][0] - s2d[1][0]); if (wd > 60) g.text(nm, mx, my + 5, { z: 14, hand: true, b: true, halo: false }); } });
      g.text(`${l} × ${w} × ${h} cm`, g.W / 2, g.H - 10, { hand: true, b: true, z: 18 });
    },
    read: S => { const { l, w, h } = S.p; return [['Volume', MO.q(l * w * h, 'cm^3')], ['Cardboard, all six faces', MO.q(2 * (l * w + l * h + w * h), 'cm^2')], ['Bottom and top, front and back, sides', `${2 * l * w} + ${2 * l * h} + ${2 * w * h}`]]; },
    goals: [
      { t: 'Make a box that holds **24 cm³** and uses **52 cm²** of cardboard.', ok: S => { const { l, w, h } = S.p; return l * w * h === 24 && 2 * (l * w + l * h + w * h) === 52; }, why: '2 × 3 × 4, in any order. A 1 × 4 × 6 box holds the same, but it needs 68 cm².' },
      { t: 'Hold **27 cm³** with as little cardboard as you can.', ok: S => S.p.l === 3 && S.p.w === 3 && S.p.h === 3, why: 'A cube, with 54 cm². The more even the sides, the less you need to cover.' },
      { t: '**Double** all three edges of the 3 × 2 × 1 box. What happens to the volume and the cardboard?', ok: S => S.p.l === 6 && S.p.w === 4 && S.p.h === 2, why: 'The cardboard is 4 times as much (22 to 88), and the volume is 8 times as much (6 to 48): $2^2$ and $2^3$.' }
    ]
  });

  /* ---------- trigonometry ---------- */
  sim('clinometer', {
    say: 'A person on the ground pointing up at the top of a 24 meter tower', h: 320, keep: true,
    ctl: [{ k: 'd', label: 'Distance from the tower', min: 8, max: 60, step: 0.5, v: 32, u: 'm' }, { k: 'a', label: 'Angle you point up', min: 5, max: 75, step: 1, v: 20, u: 'deg' }],
    hit: S => S.p.d * tan(S.p.a),
    draw(S, g) {
      const { d, a } = S.p, base = g.H - 40, H = 24, k = Math.min((g.W - 90) / 60, (base - 30) / 30), xT = g.W - 50, x = xT - d * k, h = this.hit(S), on = near(h, H, 0.5), y = v => base - v * k; g.ground(base, 4, g.W - 4);
      g.rect(xT, y(H), 34, H * k, 'soft', 'ink', 2, 2.5); for (let i = 1; i < 8; i++) { g.rect(xT + 6, y(H) + H * k * i / 8 - 6, 8, 9, 'blue', null, 1); g.rect(xT + 20, y(H) + H * k * i / 8 - 6, 8, 9, 'blue', null, 1); } g.line(xT, y(H), xT, y(H) - 14, 'ink', 2); g.poly([[xT, y(H) - 14], [xT + 14, y(H) - 9], [xT, y(H) - 4]], 'red');
      const L = Math.min(h, (base - 4) / k), X = h > L ? x + L / tan(a) * k : xT; g.line(x, base, X, y(L), on ? 'green' : 'red', 4, on ? null : [9, 7]); g.line(x, base, xT, base, 'orange', 4); if (h <= L) { g.circ(xT, y(h), 8, on ? 'green' : 'red', 'bg', 2); g.line(xT, base, xT, y(h), 'purple', 4); }
      g.arc(x, base, 40, -a * D, 0, 'blue', 3); g.text(a + '°', x + 56 * cos(a / 2) + 4, base - 56 * sin(a / 2) + 6, { c: 'blue', b: true, z: 16 }); g.circ(x, base - 4, 7, 'ink'); g.text(`${N(d)} m`, (x + xT) / 2, base + 26, { c: 'orange', b: true, z: 16 }); if (h <= L) g.text(`${N(h, 1)} m`, xT - 10, clamp(y(h) - 12, 18, base - 12), { c: on ? 'green' : 'purple', b: true, z: 16, a: 'right' }); banner(g, on ? 'Right at the top' : h > H ? 'Too high' : 'Too low', on ? 'green' : 'red');
    },
    read: S => { const { d, a } = S.p, h = S.d.hit(S), s = d / cos(a); return [['You hit a height of', m1(h)], ['Line of sight', m1(s)], ['height ÷ distance', `${N(h / d, 3)} = tan ${a}°`], ['height ÷ line of sight', `${N(h / s, 3)} = sin ${a}°`]]; },
    goals: [
      { t: 'Stand **20 m** away, and point right at the **top**.', ok: S => S.p.d === 20 && near(S.d.hit(S), 24, 0.5), why: '$tan(50°)$ is about 1.2, and 1.2 × 20 is 24. The tangent tells you how many distances high it is.' },
      { t: 'Find where the top is at exactly **45°**.', ok: S => S.p.a === 45 && near(S.d.hit(S), 24, 0.5), why: 'As far away as the tower is tall. $tan(45°) = 1$.' },
      { t: 'Hit the top from where the line of sight is **twice** as long as the tower is tall.', ok: S => S.p.a === 30 && near(S.d.hit(S), 24, 0.5), why: '$sin(30°) = frac{1}{2}$: the height is half of the line of sight. You are about 41.6 m away.' }
    ]
  });

  sim('spin', {
    say: 'A point on a circle of radius 1, with its height and its sideways position, and the wave they make', h: w => (w < 560 ? 420 : 320), keep: true,
    ctl: [{ k: 'a', label: 'Angle', min: 0, max: 360, step: 1, v: 30, u: 'deg' }],
    at: g => (g.W < 560 ? { cx: g.W / 2, cy: 126, R: 100, x: 16, y: 262, w: g.W - 32, h: 130 } : { cx: 156, cy: g.H / 2, R: 124, x: 330, y: 46, w: g.W - 350, h: g.H - 92 }),
    down(S, x, y, g) { const o = this.at(g); return Math.abs(Math.hypot(x - o.cx, y - o.cy) - o.R) < 34; }, move(S, x, y, g) { const o = this.at(g); S.p.a = (Math.round(MO.deg(Math.atan2(o.cy - y, x - o.cx))) + 360) % 360; },
    draw(S, g) {
      const o = this.at(g), a = S.p.a, px = o.cx + o.R * cos(a), py = o.cy - o.R * sin(a); g.line(o.cx - o.R - 14, o.cy, o.cx + o.R + 14, o.cy, 'dim', 1.5); g.line(o.cx, o.cy - o.R - 14, o.cx, o.cy + o.R + 14, 'dim', 1.5); g.circ(o.cx, o.cy, o.R, null, 'ink', 3);
      for (let i = 0; i < 360; i += 30) g.line(o.cx + (o.R - 5) * cos(i), o.cy - (o.R - 5) * sin(i), o.cx + (o.R + 5) * cos(i), o.cy - (o.R + 5) * sin(i), 'dim', 2); if (a) g.arc(o.cx, o.cy, 26, -a * D, 0, 'purple', 3);
      g.line(o.cx, o.cy, px, py, 'ink', 3); g.line(px, o.cy, px, py, 'red', 5); g.line(o.cx, o.cy, px, o.cy, 'blue', 5); g.circ(px, py, 9, 'orange', 'bg', 2);
      const X = v => o.x + v / 360 * o.w, m = o.y + o.h / 2, Y = v => m - v * o.h / 2; g.line(o.x, m, o.x + o.w, m, 'dim', 1.5); [0, 90, 180, 270, 360].forEach(v => { g.line(X(v), o.y, X(v), o.y + o.h, 'line', 1); g.text(v + '°', clamp(X(v), 18, g.W - 18), o.y + o.h + 20, { z: 13, c: 'dim' }); });
      const wave = f => Array.from({ length: 121 }, (_, i) => [X(i * 3), Y(f(i * 3))]); g.path(wave(sin), 'red', 3); g.path(wave(cos), 'blue', 3); g.line(X(a), o.y, X(a), o.y + o.h, 'orange', 2, [5, 4]); g.circ(X(a), Y(sin(a)), 7, 'red', 'bg', 2); g.circ(X(a), Y(cos(a)), 7, 'blue', 'bg', 2); g.text('sin', X(66), Y(1) - 6, { c: 'red', hand: true, b: true, z: 16 }); g.text('cos', X(330), Y(1) - 6, { c: 'blue', hand: true, b: true, z: 16 });
    },
    read: S => { const a = S.p.a; return [['cos (how far across)', N(cos(a), 3)], ['sin (how high)', N(sin(a), 3)], ['In radians', N(a * D, 2)], ['cos² + sin²', '1']]; },
    goals: [
      { t: 'The sine of 30° is one half. Find the **other** angle with the same sine.', ok: S => S.p.a === 150, why: '150° is the mirror image: same height, other side. So $sin(180° − θ) = sin(θ)$.' },
      { t: 'Find the angle where sine and cosine are **equal and negative**.', ok: S => S.p.a === 225, why: '225°, which is halfway through the bottom left quarter. Both are $−frac{sqrt{2}}{2}$, about −0.707.' },
      { t: 'Find where the cosine is as **low** as it goes. What is the sine there?', ok: S => S.p.a === 180, why: 'At 180° the point is all the way to the left: the cosine is −1 and the sine is 0.' }
    ]
  });

  /* ---------- statistics ---------- */
  const mean = p => p.reduce((a, b) => a + b, 0) / p.length, median = p => { const s = p.slice().sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2] + s[n / 2 - 1]) / 2; };
  sim('seesaw', {
    say: 'Five blocks on a ruler that balances at the mean', h: 270, keep: true,
    ctl: [{ k: 'i', label: 'Which block', v: 5, opts: [1, 2, 3, 4, 5].map(i => [i, String(i)]) }, { k: 'x', label: 'Move it to', min: 0, max: 20, step: 1, v: 9 }],
    reset(S) { S.s = { p: [2, 4, 6, 9, 9] }; S.p.i = 5; S.p.x = 9; },
    onset(S, k) { if (k === 'i') S.p.x = S.s.p[S.p.i - 1]; else S.s.p[S.p.i - 1] = S.p.x; },
    at: g => { const k = (g.W - 44) / 20; return { k, X: v => 22 + v * k, y: 172, b: Math.min(k * 1.5, 30) }; },
    place(S, g) { const o = this.at(g), up = {}; return S.s.p.map((v, i) => { const n = up[v] = (up[v] || 0) + 1; return { x: o.X(v), y: o.y - 6 - (n - 0.5) * (o.b + 2), i }; }); },
    down(S, x, y, g, peek) { const q = this.place(S, g).filter(c => Math.abs(c.x - x) < 24 && Math.abs(c.y - y) < 26).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; if (q && !peek) { S.p.i = q.i + 1; S.p.x = S.s.p[q.i]; } return !!q; },
    move(S, x, y, g) { const o = this.at(g); S.p.x = clamp(Math.round((x - 22) / o.k), 0, 20); S.s.p[S.p.i - 1] = S.p.x; },
    draw(S, g) {
      const o = this.at(g), p = S.s.p, m = mean(p), d = median(p); g.rect(o.X(0) - 12, o.y - 4, 20 * o.k + 24, 10, 'soft', 'ink', 4, 2.5); for (let v = 0; v <= 20; v += 1) { if (v % 5 === 0) g.text(String(v), o.X(v), o.y + 24, { z: 13, c: 'dim' }); }
      g.poly([[o.X(m), o.y + 7], [o.X(m) - 17, o.y + 40], [o.X(m) + 17, o.y + 40]], 'red', 'ink', 2); g.ground(o.y + 41, 6, g.W - 6); this.place(S, g).forEach(c => { const on = c.i === S.p.i - 1; g.rect(c.x - o.b / 2, c.y - o.b / 2, o.b, o.b, on ? 'orange' : 'blue', 'ink', 4, on ? 3 : 1.5); g.text(String(c.i + 1), c.x, c.y + 5, { c: 'bg', b: true, z: 14, halo: false }); });
      g.arr(o.X(d), 34, o.X(d), 58, 'green', 4); g.text(`median ${N(d)}`, clamp(o.X(d), 46, g.W - 46), 26, { c: 'green', hand: true, b: true, z: 17 }); g.text(`mean ${N(m, 1)}`, clamp(o.X(m), 46, g.W - 46), g.H - 12, { c: 'red', hand: true, b: true, z: 17 });
    },
    read: S => { const p = S.s.p.slice().sort((a, b) => a - b); return [['In order', p.join(', ')], ['Mean (balance point)', N(mean(p), 2)], ['Median (the middle one)', N(median(p))], ['Range', N(p[4] - p[0])]]; },
    goals: [
      { t: 'The mean and the median are both 6. Move **one** block so that the mean goes up by **2 or more**, but the median stays.', ok: S => { const s = S.s.p, moved = [2, 4, 6, 9, 9].filter((v, i) => s[i] !== v).length; return moved === 1 && median(s) === 6 && mean(s) >= 8; }, why: 'Slide a high block far to the right. The mean feels how far it went. The median only knows that it is still on the right.' },
      { t: 'Make the mean **2 or more below** the median.', ok: S => mean(S.s.p) <= median(S.s.p) - 2, why: 'One or two very low values pull the mean down. That is why house prices and pay are reported as medians.' },
      { t: 'Use blocks at **0** and at **20**, and still balance at exactly **10**.', ok: S => S.s.p.includes(0) && S.s.p.includes(20) && mean(S.s.p) === 10, why: 'They have to add up to 50. The same mean can hide very different spreads.' }
    ]
  });

  sim('dice', {
    say: 'Bars counting how often each total has come up with two dice', h: 310, keep: true,
    ctl: [{ btn: 'Roll once', do: S => S.d.roll(S, 1) }, { btn: 'Roll 10', do: S => S.d.roll(S, 10) }, { btn: 'Roll 1,000', do: S => S.d.roll(S, 1000) }],
    reset(S) { S.memo.R = S.memo.R || MO.rng(root.document ? Date.now() % 1e9 : 11); S.s = { c: Array(13).fill(0), n: 0, a: 3, b: 4 }; },
    roll(S, k) { for (let i = 0; i < k; i++) { const a = S.memo.R.int(1, 6), b = S.memo.R.int(1, 6); S.s.c[a + b]++; S.s.n++; S.s.a = a; S.s.b = b; } },
    draw(S, g) {
      const { c, n, a, b } = S.s, w = (g.W - 24) / 11, base = g.H - 28, H = base - 92, top = Math.max(6 / 36, ...c.map(x => (n ? x / n : 0))) * 1.05, pips = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
      [[a, -34, 'blue'], [b, 34, 'red']].forEach(([v, dx, col]) => { const x = g.W / 2 + dx - 25, y = 8; g.rect(x, y, 50, 50, col, 'ink', 10, 2.5); pips[v].forEach(i => g.circ(x + 12 + (i % 3) * 13, y + 12 + Math.floor(i / 3) * 13, 4.5, 'bg')); });
      g.line(8, base, g.W - 8, base); for (let t = 2; t <= 12; t++) { const x = 12 + (t - 2) * w, h = n ? c[t] / n / top * H : 0, e = (6 - Math.abs(7 - t)) / 36 / top * H; g.rect(x + w * 0.1, base - h, w * 0.8, h, t === a + b && n ? 'orange' : 'blue', null, 3); g.line(x + 2, base - e, x + w - 2, base - e, 'red', 3, [6, 4]); g.text(String(t), x + w / 2, base + 18, { z: 14 }); if (n && c[t]) g.text(n < 1000 ? String(c[t]) : Math.round(c[t] / n * 100) + '%', x + w / 2, base - Math.max(h, 0) - 7, { z: 12 }); }
      g.text(n ? '' : g.W < 420 ? 'No rolls yet. Dashed: what to expect' : 'No rolls yet. The dashed lines show what to expect', g.W / 2, 82, { z: 14, c: 'dim' });
    },
    read: S => { const { c, n } = S.s, p = n ? c[7] / n : 0; return [['Rolls', N(n)], ['Sevens so far', n ? `${N(c[7])}, or ${pct(p)}` : 'None'], ['Expected share of sevens', '6 out of 36, or 16.7%'], ['Most common total', n ? c.map((x, i) => [x, i]).filter(x => x[0] === Math.max(...c)).map(x => x[1]).join(' and ') : 'None']]; },
    goals: [
      { t: 'Keep rolling until **every** total from 2 to 12 has come up.', ok: S => S.s.c.slice(2).every(Boolean), why: '2 and 12 usually come last. Only 1 roll in 36 makes each of them, but six different rolls make a 7.' },
      { t: 'With **30 rolls or fewer**, get a picture where the tallest bar is **not** 6, 7 or 8. Start over as often as you need.', ok: S => S.s.n >= 10 && S.s.n <= 30 && Math.max(...S.s.c) > Math.max(S.s.c[6], S.s.c[7], S.s.c[8]), why: 'It isn’t hard. A small sample can look like almost anything, so don’t trust it much.' },
      { t: 'Roll at least **5,000** times, and get within **half a percent** of the expected share of sevens.', ok: S => S.s.n >= 5000 && near(S.s.c[7] / S.s.n, 1 / 6, 0.005), why: 'With many rolls, the bars settle onto the dashed lines. No single roll is any easier to predict, though.' }
    ]
  });

  const scr = ({ p, c, f }) => { const sick = p * 10, tp = sick * c / 100, fp = (1000 - sick) * f / 100; return { sick, tp, fp, ppv: tp + fp ? tp / (tp + fp) : 0 }; };
  sim('screening', {
    say: 'A thousand people as dots, colored by whether they are sick and whether their test is positive', h: w => clamp(w * 0.4 + 46, 160, 380), keep: true,
    ctl: [{ k: 'p', label: 'People who have it', min: 1, max: 60, step: 1, v: 5, fmt: v => v + '%' }, { k: 'c', label: 'Sick people the test catches', min: 50, max: 100, step: 1, v: 90, fmt: v => v + '%' }, { k: 'f', label: 'Healthy people it flags by mistake', min: 0, max: 30, step: 1, v: 12, fmt: v => v + '%' }],
    draw(S, g) {
      const o = scr(S.p), sick = Math.round(o.sick), tp = Math.round(o.tp), fp = Math.round(o.fp), cols = 50, rows = 20, k = Math.min((g.W - 20) / cols, (g.H - 50) / rows), x0 = (g.W - cols * k) / 2 + k / 2, y0 = 12 + k / 2;
      for (let i = 0; i < 1000; i++) { const c = Math.floor(i / rows), r = i % rows, x = x0 + c * k, y = y0 + r * k, pos = i < sick ? i < tp : i - sick < fp; g.circ(x, y, k * 0.4, i < sick ? (pos ? 'red' : 'bg') : pos ? 'orange' : 'line', i < sick ? 'red' : null, 1.5); }
      const y = Math.min(g.H - 14, y0 + rows * k + 14), z = g.W < 420 ? 12 : 14, lab = [['red', 'Sick, positive'], ['orange', 'Healthy, positive'], ['line', 'Healthy, negative']]; let x = 12; lab.forEach(([c, s]) => { g.circ(x + 5, y - 4, 5, c); g.text(s, x + 14, y, { a: 'left', z }); x += 22 + s.length * z * 0.52; });
    },
    read: S => { const o = scr(S.p); return [['Real cases among 1,000', N(o.sick)], ['True alarms', N(o.tp, 1)], ['False alarms', N(o.fp, 1)], ['If your test is positive, you have it', pct(o.ppv)]]; },
    goals: [
      { t: 'Use a test that catches **99%** or more, and still make a positive result wrong **more than 9 times out of 10**.', ok: S => S.p.c >= 99 && scr(S.p).ppv < 0.1, why: 'When almost everyone is healthy, even a small share of them is a lot of false alarms.' },
      { t: '**Don’t change the test.** Make a positive result right at least **90%** of the time.', ok: S => S.p.c === 90 && S.p.f === 12 && scr(S.p).ppv >= 0.9, why: 'The same test means more in a group where more people have it. That is why doctors test people with symptoms.' },
      { t: 'Make the two chances **the same**: positive if sick, and sick if positive. Don’t let the test be perfect.', ok: S => S.p.c < 100 && S.p.f > 0 && near(scr(S.p).ppv, S.p.c / 100, 0.004), why: 'It takes a coincidence: as many sick people missed as healthy ones flagged. In general, the two are different questions.' }
    ]
  });

  /* ---------- calculus ---------- */
  const lim = {
    hole: { nm: '(x² − 4)/(x − 2)', at: 2, f: x => (Math.abs(x - 2) < 1e-12 ? NaN : x + 2), L: 4, yr: [0, 8] },
    jump: { nm: 'a ticket price that jumps', at: 2, f: x => (x < 2 ? x + 1 : 7 - x), yr: [0, 8] },
    sinx: { nm: 'sin(x)/x, in radians', at: 0, f: x => (Math.abs(x) < 1e-12 ? NaN : Math.sin(x) / x), L: 1, yr: [-0.6, 1.6] }
  };
  sim('closeup', {
    say: 'A graph with a missing point, and two points closing in on it from the left and the right', h: 320, keep: true,
    ctl: [{ k: 'w', label: 'Graph', v: 'hole', opts: [['hole', '(x² − 4)/(x − 2)'], ['jump', 'One with a jump'], ['sinx', 'sin(x)/x']] }, { k: 'e', label: 'How close', min: 0, max: 4, step: 0.1, v: 0, fmt: e => N(Math.pow(10, -e), e > 1 ? Math.ceil(e) + 1 : 2) + ' away' }],
    pts: S => { const o = lim[S.p.w], h = Math.pow(10, -S.p.e); return { o, h, l: o.f(o.at - h), r: o.f(o.at + h) }; },
    draw(S, g) {
      const { o, h, l, r } = this.pts(S), z = Math.max(1, 1 / h / 2.2), cy = o.L === undefined ? 4 : o.L, sx = 4, half = (o.yr[1] - o.yr[0]) / 2, mid = (o.yr[1] + o.yr[0]) / 2, k = S.p.w === 'jump' ? 1 : z, yc = k > 1.01 ? cy + (mid - cy) / k : mid;
      const A = { bx: 0, by: 34, w: g.W, h: g.H - 68 }; const R = sx / z; A.L = o.at - R; A.R = o.at + R; A.X = v => g.W / 2 + (v - o.at) / R * g.W / 2; A.Y = v => A.by + A.h / 2 - (v - yc) / (half / k) * A.h / 2; A.B = yc - half / k; A.T = yc + half / k;
      g.line(0, A.by, g.W, A.by, 'line', 1.5); g.line(0, A.by + A.h, g.W, A.by + A.h, 'line', 1.5); g.line(A.X(o.at), A.by, A.X(o.at), A.by + A.h, 'dim', 1.5, [6, 5]); if (o.L !== undefined) g.line(0, A.Y(o.L), g.W, A.Y(o.L), 'dim', 1.5, [6, 5]);
      if (S.p.w === 'jump') { curve(g, A, o.f, 'blue', 4, A.L, o.at - 1e-9); curve(g, A, o.f, 'blue', 4, o.at, A.R); g.circ(A.X(2), A.Y(3), 7, 'bg', 'blue', 3); g.circ(A.X(2), A.Y(5), 7, 'blue'); } else { curve(g, A, o.f, 'blue', 4); g.circ(A.X(o.at), A.Y(o.L), 7, 'bg', 'blue', 3); }
      [[o.at - h, l, 'orange'], [o.at + h, r, 'green']].forEach(([x, y, c]) => { g.circ(A.X(x), A.Y(y), 8, c, 'bg', 2); g.line(A.X(x), A.Y(y) + 10, A.X(x), A.by + A.h, c, 2, [4, 4]); });
      g.text(g.W < 420 ? `left: ${N(l, 4)}` : `from the left: ${N(l, 5)}`, 12, 24, { a: 'left', c: 'orange', b: true, z: g.W < 420 ? 13 : 16 }); g.text(g.W < 420 ? `right: ${N(r, 4)}` : `from the right: ${N(r, 5)}`, g.W - 12, 24, { a: 'right', c: 'green', b: true, z: g.W < 420 ? 13 : 16 }); g.text(`x = ${o.at}`, g.W / 2, g.H - 12, { hand: true, z: 16 }); g.text(`${g.W < 420 ? '' : 'zoom '}× ${N(z, z < 10 ? 1 : 0)}`, 12, g.H - 12, { a: 'left', c: 'dim', z: 13 });
    },
    read: S => { const { o, l, r } = S.d.pts(S); return [['From the left', N(l, 6)], ['From the right', N(r, 6)], ['Gap between them', N(Math.abs(l - r), 5)], [`At x = ${o.at} itself`, S.p.w === 'jump' ? '5' : 'Nothing there: 0 ÷ 0']]; },
    goals: [
      { t: 'On the first graph, get both sides within **0.01** of the same number.', ok: S => { const { l, r } = S.d.pts(S); return S.p.w === 'hole' && near(l, 4, 0.0101) && near(r, 4, 0.0101); }, why: 'They close in on 4. There is no point at $x = 2$, but there is no doubt about where the graph is heading.' },
      { t: 'Find the graph where the two sides **never** agree, and zoom in to **0.001** to be sure.', ok: S => S.p.w === 'jump' && S.p.e >= 3, why: 'One side heads for 3 and the other for 5. With two answers, there is no limit.' },
      { t: '$sin(x)/x$ is 0 ÷ 0 at zero. Get within **0.0001** of its limit.', ok: S => S.p.w === 'sinx' && near(S.d.pts(S).l, 1, 0.0001), why: 'It heads for 1. Close to zero, $sin(x)$ and x are almost the same number, if x is in radians.' }
    ]
  });

  const hill = x => (x * x * x - 12 * x) / 8, hillD = x => (3 * x * x - 12) / 8;
  sim('tangent', {
    say: 'A curve with a line through two of its points, which slide together', h: w => clamp(w * 0.6, 310, 390), keep: true,
    ctl: [{ k: 'x', label: 'First point, x', min: -4, max: 4, step: 0.25, v: 1 }, { k: 'h', label: 'Distance to the second point, h', min: 0.01, max: 4, step: 0.01, v: 2 }],
    m: S => (hill(S.p.x + S.p.h) - hill(S.p.x)) / S.p.h,
    draw(S, g) { const { x, h } = S.p, A = grid(g, [-5.4, 5.4], [-4.4, 4.4]), m = this.m(S), t = hillD(x); curve(g, A, hill, 'blue', 4); curve(g, A, v => hill(x) + t * (v - x), 'green', 2.5, x - 2.4, x + 2.4, [7, 5]); curve(g, A, v => hill(x) + m * (v - x), 'orange', 3.5); dot(g, A, x + h, hill(x + h), 'orange', 8); dot(g, A, x, hill(x), 'red', 9); g.text('green: the slope of the curve', 10, 22, { a: 'left', c: 'green', z: 14 }); g.text('orange: through both points', 10, 41, { a: 'left', c: 'orange', z: 14 }); },
    read: S => { const m = S.d.m(S), t = hillD(S.p.x); return [['Slope through both points', N(m, 3)], ['Slope of the curve at the first', N(t, 3)], ['Difference', N(Math.abs(m - t), 3)]]; },
    goals: [
      { t: 'Slide the second point in until the two slopes agree to within **0.01**.', ok: S => near(S.d.m(S), hillD(S.p.x), 0.01), why: 'That is all a derivative is: the slope through two points, as the gap between them shrinks to nothing.' },
      { t: 'Find a place where the **curve itself** is level.', ok: S => Math.abs(hillD(S.p.x)) < 0.001, why: 'At $x = −2$ and at $x = 2$ the slope is 0. Those are the top of a hill and the bottom of a valley.' },
      { t: 'Make the **orange** line level while the curve is **steep** at the first point.', ok: S => Math.abs(S.d.m(S)) < 0.03 && Math.abs(hillD(S.p.x)) > 0.6, why: 'The curve went down and came back up. The average slope is 0, but the slope at the point is not.' }
    ]
  });

  const slopes = { sq: ['x²/2', x => x * x / 2, x => x, 'x'], cu: ['x³/3 − x', x => x * x * x / 3 - x, x => x * x - 1, 'x² − 1'], si: ['sin(x)', x => Math.sin(x), x => Math.cos(x), 'cos(x)'], ex: ['eˣ', x => Math.exp(x), x => Math.exp(x), 'eˣ'] };
  sim('slopes', {
    say: 'A graph on top, and underneath it a graph of its slope at every point', h: 420, keep: true,
    ctl: [{ k: 'f', label: 'Function', v: 'sq', opts: [['sq', 'x²/2'], ['cu', 'x³/3 − x'], ['si', 'sin(x)'], ['ex', 'eˣ']] }, { k: 'x', label: 'Position, x', min: -4, max: 4, step: 0.05, v: -2 }],
    draw(S, g) {
      const [nm, f, d, dn] = slopes[S.p.f], x = S.p.x, H = (g.H - 12) / 2, xr = [-4.6, 4.6], yr = S.p.f === 'si' ? [-1.9, 1.9] : [-3.4, 3.4], opt = { free: true, h: H }; const A = grid(g, xr, yr, opt); curve(g, A, f, 'blue', 4); const m = d(x), y = f(x), kx = A.kx, ky = A.ky, u = 74 / Math.hypot(kx, m * ky); if (y > A.B && y < A.T) { g.line(A.X(x - u), A.Y(y - m * u), A.X(x + u), A.Y(y + m * u), 'red', 4); dot(g, A, x, y, 'red', 8); }
      g.rect(0, H, g.W, 12, 'soft'); const B = grid(g, xr, yr, Object.assign({ y: H + 12 }, opt)); curve(g, B, d, 'dim', 1.8, B.L, B.R, [4, 6]); curve(g, B, d, 'orange', 4, B.L, x); dot(g, B, x, m, 'orange', 8); if (y > A.B && y < A.T) g.line(A.X(x), A.Y(y), A.X(x), clamp(B.Y(m), H + 14, g.H - 4), 'dim', 1.5, [5, 5]); g.text(`f(x) = ${nm}`, 12, 22, { a: 'left', c: 'blue', hand: true, b: true, z: 17 }); g.text(`its slope, f′(x) = ${dn}`, 12, H + 34, { a: 'left', c: 'orange', hand: true, b: true, z: 17 });
    },
    read: S => { const [, f, d] = slopes[S.p.f], x = S.p.x, m = d(x); return [['Height, f(x)', N(f(x), 3)], ['Slope, f′(x)', N(m, 3)], ['The graph is', Math.abs(m) < 0.026 ? 'Level' : m > 0 ? 'Going up' : 'Going down']]; },
    goals: [
      { t: 'On $frac{x^3}{3} − x$, put the point at the **top of the hill**. What does the slope graph do there?', ok: S => S.p.f === 'cu' && near(S.p.x, -1, 0.001), why: 'It crosses zero, going from plus to minus. To find tops and bottoms, solve $f′(x) = 0$.' },
      { t: 'On $sin(x)$, find where it goes **down** the fastest.', ok: S => S.p.f === 'si' && near(Math.abs(S.p.x), Math.PI, 0.06), why: 'At $x = π$ and at $x = −π$, about ±3.14, the slope is −1. That is the lowest point of $cos(x)$.' },
      { t: 'Find the function whose slope is always the **same as its height**.', ok: S => S.p.f === 'ex', why: 'That is what is special about $e^x$. The taller it is, the faster it grows, by exactly the same number.' }
    ]
  });

  const area = { up: ['x²', x => x * x, x => x * x * x / 3], mix: ['x² − 3', x => x * x - 3, x => x * x * x / 3 - 3 * x] };
  sim('strips', {
    say: 'The area under a curve, filled with thin strips', h: 330, keep: true,
    ctl: [{ k: 'f', label: 'Function', v: 'up', opts: [['up', 'x²'], ['mix', 'x² − 3']] }, { k: 'n', label: 'Number of strips', min: 1, max: 60, step: 1, v: 5 }, { k: 'w', label: 'Height of a strip from its', v: 'l', opts: [['l', 'Left side'], ['m', 'Middle'], ['r', 'Right side']] }, { k: 'b', label: 'Go from 0 to', min: 0.5, max: 4, step: 0.25, v: 2 }],
    sum: S => { const { f, n, w, b } = S.p, F = area[f][1], h = b / n; let t = 0; for (let i = 0; i < n; i++) t += F((i + (w === 'l' ? 0 : w === 'm' ? 0.5 : 1)) * h) * h; return t; }, real: S => area[S.p.f][2](S.p.b),
    draw(S, g) {
      const { f, n, w, b } = S.p, F = area[f][1], top = f === 'up' ? Math.max(4, b * b) : Math.max(4, b * b - 3), A = grid(g, [-0.35, 4.3], f === 'up' ? [-top * 0.08, top * 1.1] : [-3.6, top * 1.1], { free: true, sy: top > 8 ? 2 : 1, ly: top > 8 ? 4 : 1 }), h = b / n;
      for (let i = 0; i < n; i++) { const y = F((i + (w === 'l' ? 0 : w === 'm' ? 0.5 : 1)) * h), x0 = A.X(i * h), x1 = A.X((i + 1) * h), t = Math.min(A.Y(y), A.Y(0)), H = Math.abs(A.Y(y) - A.Y(0)); g.fade(0.4, () => g.rect(x0, t, x1 - x0, H, y >= 0 ? 'green' : 'red', null, 0)); g.rect(x0, t, x1 - x0, H, null, y >= 0 ? 'green' : 'red', 0, n > 30 ? 1 : 1.8); }
      curve(g, A, F, 'blue', 4, A.L, A.R); g.line(A.X(b), 0, A.X(b), g.H, 'dim', 1.8, [6, 5]); g.text(`y = ${area[f][0]}`, clamp(g.W * 0.16, 60, 200), 26, { c: 'blue', hand: true, b: true, z: 19 });
    },
    read: S => { const s = S.d.sum(S), r = S.d.real(S); return [['All the strips', N(s, 3)], ['True total', N(r, 3)], ['Off by', N(Math.abs(s - r), 3)]]; },
    goals: [
      { t: 'Using the **left** sides, get within **0.1** of the true total. Go from 0 to 2 on $x^2$.', ok: S => S.p.f === 'up' && S.p.w === 'l' && S.p.b === 2 && near(S.d.sum(S), S.d.real(S), 0.1), why: 'It takes about 40 strips. Thinner strips leave smaller gaps, and an integral is what you get when the gaps shrink to nothing.' },
      { t: 'Now do it with **5 strips or fewer**.', ok: S => S.p.f === 'up' && S.p.b >= 2 && S.p.n <= 5 && near(S.d.sum(S), S.d.real(S), 0.1), why: 'Use the middles. What each strip misses on one side, it makes up for on the other.' },
      { t: 'On $x^2 − 3$, find where to stop so that the true total is exactly **0**.', ok: S => S.p.f === 'mix' && near(S.d.real(S), 0, 0.001), why: 'At 3. Area below the axis counts as negative, and by then the two parts cancel: $frac{3^3}{3} − 3 · 3 = 0$.' }
    ]
  });
})(typeof window !== 'undefined' ? window : globalThis);

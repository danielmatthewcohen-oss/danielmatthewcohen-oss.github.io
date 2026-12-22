/* Momentum simulations: energy, waves, electricity and chemistry. */
(function (root) {
  'use strict';
  const MO = root.MO, { sim, q, r, n, g: G, clean, sin, cos } = MO, near = (a, b, t) => Math.abs(a - b) <= t, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), T = 9.8, one = x => clean(Number(x.toFixed(1)));
  const bar = (g, x, base, w, h, c, label, val) => { g.rect(x, base - h, w, h, c, 'ink', 2, 2); g.text(label, x + w / 2, base + 16, { z: 13, hand: true }); if (val != null) g.text(val, x + w / 2, base - h - 6, { z: 13 }); };

  /* ---------- energy ---------- */
  sim('tow', {
    say: 'A crate on rollers being pulled along by a rope, and a meter for the work done', h: 300,
    ctl: [{ k: 'F', label: 'Pull on the rope', min: 0, max: 100, step: 5, v: 40, u: 'N' }, { k: 'a', label: 'Angle of the rope', min: 0, max: 90, step: 5, v: 30, u: 'deg' }, { k: 'd', label: 'Distance', min: 1, max: 20, step: 1, v: 8, u: 'm' }, { k: 't', label: 'Time it takes', min: 1, max: 20, step: 1, v: 8, u: 's' }], rate: 2,
    W: S => S.p.F * cos(S.p.a) * S.p.d,
    step(S) { if (S.t >= S.p.t) { S.t = S.p.t; S.s.over = true; S.run = false; } },
    draw(S, g) {
      const y = g.H - 70, m = 90, X = d => 60 + d / 20 * (g.W - 60 - m - 70), f = S.t / S.p.t, x = X(S.p.d * f), W = this.W(S), kx = S.p.F * 0.75; g.ground(y + 6, 0, g.W - m); for (let i = 0; i <= 20; i += 5) g.text(i + ' m', X(i), y + 34, { z: 12, c: 'dim' });
      g.line(X(S.p.d), y + 6, X(S.p.d), y - 60, 'green', 2, [5, 5]); g.rect(x - 28, y - 42, 56, 40, 'soft', 'ink', 4); [-16, 0, 16].forEach(i => g.circ(x + i, y + 1, 5, 'bg', 'ink', 2));
      if (S.p.F) { const ex = x + 28 + kx * cos(S.p.a), ey = y - 24 - kx * sin(S.p.a); g.arr(x + 28, y - 24, ex, ey, 'blue', 4.5); if (S.p.a > 0 && S.p.a < 90) { g.line(ex, ey, ex, y - 24, 'dim', 1.5, [4, 4]); g.arr(x + 28, y - 24, ex, y - 24, 'green', 3); } g.text(S.p.F + ' N', ex + 4, ey - 8, { c: 'blue', hand: true }); }
      const h = g.H - 76, w = clamp(W * f / 2000, 0, 1) * h; g.rect(g.W - 62, 28, 34, h, null, 'ink', 4); g.rect(g.W - 62, 28 + h - w, 34, w, 'orange', null, 3); for (let i = 0; i <= 2000; i += 500) { const yy = 28 + h - i / 2000 * h; g.line(g.W - 66, yy, g.W - 60, yy, 'ink', 1.5); g.text(G(i), g.W - 70, yy + 4, { a: 'right', z: 12, c: 'dim' }); } g.text('work (J)', g.W - 48, 18, { hand: true }); g.text('steady speed on rollers', 10, 20, { a: 'left', hand: true, c: 'dim' });
    },
    read: S => { const W = MO.sims.tow.W(S), z = Math.abs(W) < 1e-9; return [['Pull along the motion', z ? '0 N' : r(S.p.F * cos(S.p.a), 'N')], ['Work so far', z ? '0 J' : r(W * S.t / S.p.t, 'J')], ['Power', z ? '0 W' : r(W / S.p.t, 'W')]]; },
    goals: [
      { t: 'Pull with at least **50 N** for the whole trip and do **no work**.', ok: S => S.s.over && S.p.F >= 50 && Math.abs(MO.sims.tow.W(S)) < 0.01, why: 'Pull straight up. Your arm gets tired, but no force points along the motion, so no work is done on the crate.' },
      { t: 'Do exactly **500 J** of work.', ok: S => S.s.over && near(MO.sims.tow.W(S), 500, 3), why: 'Force along the motion × distance. 50 N for 10 m is one way.' },
      { t: 'Do the same 500 J at **250 watts**.', ok: S => S.s.over && near(MO.sims.tow.W(S), 500, 3) && S.p.t === 2, why: 'The work is the same. Power is only about how quickly you do it: 500 J in 2 s.' }
    ]
  });

  const hill = (S, x) => (x < 6 ? S.p.h * (1 - Math.sin(Math.PI * x / 12)) : x > 7 && x < 15 ? S.p.b * (1 - Math.cos(Math.PI * (x - 7) / 4)) / 2 : 0);
  sim('skate', {
    say: 'A skater rolling down one slope and up a hill, with energy bars', h: 340,
    ctl: [{ k: 'h', label: 'Starting height', min: 1, max: 10, step: 0.5, v: 4, u: 'm' }, { k: 'b', label: 'Height of the hill', min: 0, max: 8, step: 0.5, v: 6, u: 'm' }, { k: 'm', label: 'Mass', min: 20, max: 100, step: 10, v: 50, u: 'kg' }, { k: 'mu', label: 'Friction', min: 0, max: 0.2, step: 0.05, v: 0 }],
    reset(S) { S.s = { x: 0, v: 0, heat: 0, top: 0 }; },
    step(S, dt) {
      const s = S.s, p = S.p, k = 8, h = dt / k; const slope = x => (hill(S, x + 1e-4) - hill(S, x - 1e-4)) / 2e-4;
      for (let i = 0; i < k; i++) { const m = slope(Math.max(s.x, 1e-3)), c = 1 / Math.hypot(1, m), pull = -T * m * c, grip = p.mu * T * c; if (Math.abs(s.v) < 0.02 && Math.abs(pull) <= grip) { s.v = 0; s.over = true; S.run = false; break; } const a = pull - Math.sign(s.v || pull) * grip; s.v += a * h; const ds = s.v * h; s.x += ds * c; s.heat += grip * p.m * Math.abs(ds); if (s.x < 0) { s.x = 0; s.v = 0; } }
      if (!p.mu && s.x > 0 && s.x < 20) { const e = 2 * T * (p.h - hill(S, s.x)); if (e > 0.5) s.v = Math.sign(s.v) * Math.sqrt(e); }
      s.top = Math.max(s.top, Math.abs(s.v)); if (s.x > 15 && !s.clear) { s.clear = true; (S.memo.runs = S.memo.runs || []).push(Object.assign({}, p)); } if (s.x >= 20 || S.t > 30) { s.over = true; S.run = false; }
    },
    draw(S, g) {
      const s = S.s, bw = g.W < 480 ? 118 : 160, w = g.W - bw - 14, base = g.H - 26, X = x => 8 + x / 20 * w, Y = y => base - y / 11 * (base - 40), pts = []; for (let x = 0; x <= 20; x += 0.2) pts.push([X(x), Y(hill(S, x))]); g.poly(pts.concat([[X(20), base + 14], [X(0), base + 14]]), 'soft'); g.path(pts, 'ink', 3.5);
      const y = hill(S, s.x), m = (hill(S, s.x + 0.01) - hill(S, Math.max(0, s.x - 0.01))) / 0.02 * ((base - 40) / 11) / (w / 20), a = Math.atan(m), c = g.ctx; c.save(); c.translate(X(clamp(s.x, 0, 20)), Y(y)); c.rotate(-a); g.line(-13, -7, 13, -7, 'ink', 4); g.circ(-8, -3, 3.5, 'ink'); g.circ(8, -3, 3.5, 'ink'); g.line(0, -8, 0, -28, 'blue', 6); g.circ(0, -36, 7, 'orange', 'ink', 2); g.line(0, -24, 11, -17, 'blue', 4); c.restore();
      g.line(X(0), Y(S.p.h), X(20), Y(S.p.h), 'dim', 1.5, [4, 6]); g.text('starting height', X(20), Y(S.p.h) - 6, { a: 'right', c: 'dim', z: 13, hand: true });
      const E = S.p.m * T * S.p.h, U = S.p.m * T * y, K = Math.max(0, E - U - s.heat), H = base - 58, bx = g.W - bw + 4, sw = (bw - 24) / 3; bar(g, bx, base, sw, K / E * H, 'green', 'KE'); bar(g, bx + sw + 7, base, sw, U / E * H, 'blue', 'PE'); bar(g, bx + 2 * sw + 14, base, sw, Math.min(1, s.heat / E) * H, 'red', 'heat'); g.line(bx - 4, base - H, g.W - 4, base - H, 'ink', 2, [5, 5]); g.text('total', g.W - 6, base - H - 7, { a: 'right', hand: true });
    },
    read: S => { const y = hill(S, S.s.x), E = S.p.m * T * S.p.h; return [['Speed', q(one(Math.abs(S.s.v)), 'm/s')], ['Kinetic energy', r(Math.max(0, E - S.p.m * T * y - S.s.heat), 'J')], ['Potential energy', r(S.p.m * T * y, 'J')], ['Turned to heat', r(S.s.heat, 'J')]]; },
    goals: [
      { t: 'With **no friction**, get over a 6 m hill from the **lowest start** you can.', ok: S => S.s.clear && S.p.mu === 0 && S.p.b === 6 && S.p.h === 6.5, why: 'You only need to start higher than the hill. The shape of the track doesn’t matter.' },
      { t: 'Clear the hill, then change **only the mass** and clear it again. What happens to the speed?', ok: S => { const l = S.memo.runs || [], z = l[l.length - 1]; return !!z && l.some(p => p.m !== z.m && p.h === z.h && p.b === z.b && p.mu === z.mu); }, why: 'Nothing. A heavier skater has more energy, but needs more for the same speed. The mass cancels.' },
      { t: 'Turn on some **friction** and still clear a hill of at least 4 m.', ok: S => S.s.clear && S.p.mu > 0 && S.p.b >= 4, why: 'You had to start higher. Some of the energy went into heat, and the three bars still add up to the same total.' }
    ]
  });

  sim('impulse', {
    say: 'An egg landing on a pad, next to a graph of force against time', h: 320,
    ctl: [{ k: 'v', label: 'Landing speed', min: 1, max: 10, step: 1, v: 6, u: 'm/s' }, { k: 'm', label: 'Mass of the egg', min: 0.05, max: 0.3, step: 0.01, v: 0.06, u: 'kg' }, { k: 't', label: 'Time to stop (softer pad)', min: 5, max: 200, step: 5, v: 5, u: 'ms' }, { k: 'b', label: 'After landing', v: 'stop', opts: [['stop', 'It stops'], ['up', 'It bounces back just as fast']] }],
    calc(S) { const J = S.p.m * S.p.v * (S.p.b === 'up' ? 2 : 1), F = J / (S.p.t / 1000); return { J, F, crack: F > 25 }; },
    step(S) { if (S.t >= 2.8) { S.s.over = true; S.run = false; (S.memo.l = S.memo.l || []).push(Object.assign({}, S.p)); } },
    draw(S, g) {
      const o = this.calc(S), w = Math.min(150, g.W * 0.3), cx = w / 2 + 4, base = g.H - 20, soft = 8 + S.p.t * 0.34, a = clamp(S.t / 0.8, 0, 1), b = clamp((S.t - 0.8) / 1.2, 0, 1), c = clamp((S.t - 2) / 0.8, 0, 1), sq = Math.sin(b * Math.PI / 2 * (S.p.b === 'up' ? 2 : 1)) * soft * 0.62;
      const y = base - soft - 20 - (1 - a * a) * (base - soft - 60) + sq - (S.p.b === 'up' ? c * (2 - c) * (base - soft - 60) * 0.8 : 0), broke = o.crack && b > 0.35; g.rect(8, base - soft + (S.t > 0.8 && S.t < 2.0 ? sq * 0.8 : S.p.b === 'up' ? 0 : c > 0 || b >= 1 ? sq * 0.8 : 0), w - 8, soft, 'teal', 'ink', 5, 2); g.ground(base, 2, w + 6);
      const k = g.ctx; k.save(); k.translate(cx, y); k.scale(1, 1.25); g.circ(0, 0, 15, 'bg', 'ink', 2.5); k.restore(); if (broke) { g.path([[cx - 14, y - 4], [cx - 6, y + 3], [cx, y - 5], [cx + 7, y + 4], [cx + 14, y - 3]], 'red', 2.5); g.text('crack!', cx, y - 26, { c: 'red', hand: true, z: 17 }); }
      const P = g.plot(w + 8, 4, g.W - w - 12, g.H - 8, [0, 200, 50, 'time (ms)'], [0, 120, 30, 'force on the egg (N)']), pts = [], pk = o.F * Math.PI / 2; for (let i = 0; i <= 40; i++) if (i / 40 <= b + 1e-9) pts.push([P.X(S.p.t * i / 40), P.Y(Math.min(122, pk * Math.sin(Math.PI * i / 40)))]);
      if (pts.length > 1) { g.fade(0.25, () => g.poly(pts.concat([[pts[pts.length - 1][0], P.Y(0)]]), 'blue')); g.path(pts, 'blue', 3.5); if (pk > 122) g.text('off the chart ↑', P.X(S.p.t) + 8, P.T + 14, { a: 'left', c: 'blue', hand: true }); }
      g.line(P.L, P.Y(25), P.R, P.Y(25), 'red', 2, [6, 5]); g.text('an egg cracks above 25 N average', P.R, P.Y(25) - 7, { a: 'right', c: 'red', hand: true, z: 13 });
    },
    read: S => { const o = MO.sims.impulse.calc(S); return [['Impulse (area)', r(o.J, 'N*s')], ['Average force', r(o.F, 'N')], ['The egg', o.crack ? 'cracks' : 'is fine']]; },
    goals: [
      { t: 'Land the egg at **6 m/s or more** without cracking it.', ok: S => S.s.over && S.p.v >= 6 && !MO.sims.impulse.calc(S).crack, why: 'The momentum has to go either way. A longer stop spreads the same impulse over more time, so the force is smaller.' },
      { t: 'Run it twice, changing only the **stopping time**. Does the shaded area change?', ok: S => { const l = S.memo.l || [], z = l[l.length - 1]; return !!z && l.some(p => p.v === z.v && p.m === z.m && p.b === z.b && Math.max(p.t, z.t) >= 2 * Math.min(p.t, z.t)); }, why: 'Tall and thin or low and wide, the area is the same. The area is the change in momentum.' },
      { t: 'Let it **bounce**. What happens to the impulse?', ok: S => S.s.over && S.p.b === 'up', why: 'It doubles. The pad has to stop the egg and then throw it back up.' }
    ]
  });

  sim('carts', {
    say: 'Two carts on a track that collide, with bars for momentum', h: 330,
    ctl: [{ k: 'm1', label: 'Mass of the blue cart', min: 1, max: 10, step: 1, v: 4, u: 'kg' }, { k: 'v1', label: 'Velocity of the blue cart', min: -6, max: 6, step: 0.5, v: 4, u: 'm/s' }, { k: 'm2', label: 'Mass of the red cart', min: 1, max: 10, step: 1, v: 2, u: 'kg' }, { k: 'v2', label: 'Velocity of the red cart', min: -6, max: 6, step: 0.5, v: 0, u: 'm/s' }, { k: 'e', label: 'When they hit', v: 0, opts: [[0, 'They stick'], [0.5, 'Some bounce'], [1, 'Perfect bounce']] }],
    after(S) { const { m1, v1, m2, v2, e } = S.p, c = (m1 * v1 + m2 * v2) / (m1 + m2); return [clean(c - m2 * e * (v1 - v2) / (m1 + m2)), clean(c + m1 * e * (v1 - v2) / (m1 + m2))]; },
    reset(S) { S.s = { x1: -5, x2: 2, v1: S.p.v1, v2: S.p.v2, hit: false }; },
    step(S, dt) { const s = S.s, gap = 0.9 + (S.p.m1 + S.p.m2) * 0.05; s.x1 += s.v1 * dt; s.x2 += s.v2 * dt; if (!s.hit && s.x2 - s.x1 <= gap && s.v1 > s.v2) { s.hit = true; s.th = S.t; [s.v1, s.v2] = this.after(S); } if (S.t > 12 || (s.hit && S.t > s.th + 3) || Math.max(s.x1, s.x2) > 11 || Math.min(s.x1, s.x2) < -11) { s.over = true; S.run = false; } },
    draw(S, g) {
      const s = S.s, y = 104, X = x => g.W / 2 + x / 10.5 * (g.W / 2 - 20), wd = m => (0.9 + m * 0.1) / 21 * (g.W - 40); g.line(6, y, g.W - 6, y, 'ink', 3); const box = (x, m, v, c) => { const w = Math.max(24, wd(m)), h = 20 + m * 2; g.rect(X(x) - w / 2, y - h - 8, w, h, c, 'ink', 4, 2); g.circ(X(x) - w / 4, y - 5, 5, 'bg', 'ink', 2); g.circ(X(x) + w / 4, y - 5, 5, 'bg', 'ink', 2); if (Math.abs(v) > 0.01) g.arr(X(x), y - h - 20, X(x) + v * 11, y - h - 20, c, 4); g.text(q(one(v), '') .replace(/<[^>]+>/g, '') + ' m/s', X(x), y - h - 30, { c, hand: true }); }; box(s.x1, S.p.m1, s.v1, 'blue'); box(s.x2, S.p.m2, s.v2, 'red');
      const p1 = S.p.m1 * S.p.v1, p2 = S.p.m2 * S.p.v2, [u1, u2] = this.after(S), k = (g.W - 130) / 2 / 70, zero = 104 + (g.W - 130) / 2, row = (yy, label, a, b) => { g.text(label, 92, yy + 14, { a: 'right', hand: true }); let x = zero; [[a, 'blue'], [b, 'red']].forEach(([v, c], i) => { if (Math.abs(v) < 0.01) return; g.rect(Math.min(x, x + v * k), yy + (a * b < 0 ? i * 11 : 0), Math.abs(v * k), a * b < 0 ? 10 : 20, c, 'ink', 2, 1.5); if (a * b >= 0) x += v * k; }); const tot = (a + b) * k; g.line(zero + tot, yy - 5, zero + tot, yy + 26, 'purple', 4); };
      const y0 = y + 46; g.text('momentum (the purple mark is the total)', g.W / 2, y0 - 14, { hand: true, c: 'dim' }); g.line(zero, y0 - 4, zero, y0 + 98, 'ink', 1.5); row(y0 + 6, 'before', p1, p2); if (s.hit) row(y0 + 58, 'after', S.p.m1 * u1, S.p.m2 * u2); else g.text('after', 92, y0 + 72, { a: 'right', hand: true, c: 'dim' });
      const K = (a, b) => (S.p.m1 * a * a + S.p.m2 * b * b) / 2; g.text(`kinetic energy: ${n(K(S.p.v1, S.p.v2)).replace(/<[^>]+>/g, '')} J before${s.hit ? ', ' + n(clean(K(u1, u2))) + ' J after' : ''}`, g.W / 2, g.H - 14, { hand: true, z: 15 });
    },
    read: S => { const s = S.s, p = S.p; return [['Total momentum', q(clean(p.m1 * p.v1 + p.m2 * p.v2), 'kg*m/s')], ['Blue velocity', q(clean(Number(s.v1.toFixed(2))), 'm/s')], ['Red velocity', q(clean(Number(s.v2.toFixed(2))), 'm/s')]]; },
    goals: [
      { t: 'Make both carts **stop dead** when they hit.', ok: S => S.s.hit && S.p.v1 !== 0 && Math.abs(S.s.v1) < 0.01 && Math.abs(S.s.v2) < 0.01, why: 'Equal and opposite momentum adds up to zero, so there was nothing left to keep them moving.' },
      { t: 'Make them **trade velocities**.', ok: S => S.s.hit && near(S.s.v1, S.p.v2, 0.01) && near(S.s.v2, S.p.v1, 0.01), why: 'It takes equal masses and a perfect bounce. That is why a pool ball can stop dead and send the next one off.' },
      { t: 'Hit a cart **at rest** so that it leaves **faster** than the other one arrived.', ok: S => S.s.hit && S.p.v2 === 0 && Math.abs(S.s.v2) > Math.abs(S.p.v1) + 0.01, why: 'A heavy cart bouncing off a light one does it. Momentum is still the same. The light cart just needs more speed to carry its share.' }
    ]
  });

  /* ---------- waves and electricity ---------- */
  sim('rope', {
    say: 'A wave traveling along a rope, with one bead marked', h: 290, keep: true, auto: true,
    ctl: [{ k: 'f', label: 'Frequency', min: 0.5, max: 4, step: 0.5, v: 1, u: 'Hz' }, { k: 'A', label: 'Amplitude', min: 0.1, max: 1, step: 0.1, v: 0.5, u: 'm' }, { k: 'v', label: 'Wave speed (tighter rope)', min: 1, max: 8, step: 0.5, v: 4, u: 'm/s' }], rate: 0.5,
    reset(S) { S.s = { ph: 0 }; }, step(S, dt) { S.s.ph += S.p.f * dt; },
    draw(S, g) {
      const L = S.p.v / S.p.f, k = (g.W - 40) / 10, X = x => 20 + x * k, my = 120, ky = 74, Y = x => my - S.p.A * ky * Math.sin(2 * Math.PI * (x / L - S.s.ph)), pts = []; g.line(X(0), my, X(10), my, 'dim', 1.5, [4, 6]); for (let x = 0; x <= 10.001; x += 0.04) pts.push([X(x), Y(x)]); g.path(pts, 'blue', 4);
      const b = 5; g.line(X(b), my - S.p.A * ky, X(b), my + S.p.A * ky, 'red', 1.5, [3, 5]); g.circ(X(b), Y(b), 8, 'red', 'ink', 2); const c = ((S.s.ph + 0.25) % 1) * L; let x = c; while (x < 0.2) x += L; if (x + L <= 10) { g.line(X(x), my - S.p.A * ky - 12, X(x + L), my - S.p.A * ky - 12, 'purple', 2.5); g.line(X(x), my - S.p.A * ky - 18, X(x), my - S.p.A * ky - 6, 'purple', 2.5); g.line(X(x + L), my - S.p.A * ky - 18, X(x + L), my - S.p.A * ky - 6, 'purple', 2.5); if (L * k > 70) g.text('one wavelength', X(x + L / 2), my - S.p.A * ky - 19, { c: 'purple', hand: true }); }
      g.line(X(0), 236, X(10), 236, 'ink', 2); for (let i = 0; i <= 10; i++) { g.line(X(i), 236, X(i), 243, 'ink', 1.5); g.text(i + (i === 10 ? ' m' : ''), X(i), 258, { z: 12, c: 'dim' }); } g.text('shown at half speed', 10, 282, { a: 'left', z: 13, c: 'dim' });
    },
    read: S => [['Wavelength', r(S.p.v / S.p.f, 'm')], ['Period', r(1 / S.p.f, 's')], ['Wave speed', q(S.p.v, 'm/s')]],
    goals: [
      { t: 'Make the wavelength **2.0 m**.', ok: S => near(S.p.v / S.p.f, 2, 0.02), why: 'Each wiggle travels for one period before the next one starts. So wavelength is speed ÷ frequency.' },
      { t: 'From the starting settings, change only the **amplitude**. What else changes?', ok: S => S.only('A') && Math.abs(S.p.A - 0.5) >= 0.3, why: 'Nothing else. A bigger wave isn’t a faster one. Watch the red bead: it only goes up and down.' },
      { t: 'Double the starting wavelength (4 m) **without touching the frequency**.', ok: S => S.p.f === 1 && S.p.v === 8, why: 'Only the rope decides the wave speed. Your hand decides the frequency. The wavelength is what comes out.' }
    ]
  });

  sim('circuit', {
    say: 'A battery and two bulbs, with charges moving around the loop', h: 310, keep: true, auto: true,
    ctl: [{ k: 'w', label: 'Wiring', v: 's', opts: [['s', 'Series'], ['p', 'Parallel']] }, { k: 'V', label: 'Battery', min: 1, max: 12, step: 1, v: 6, u: 'V' }, { k: 'a', label: 'Bulb 1', min: 1, max: 12, step: 1, v: 3, u: 'ohm' }, { k: 'b', label: 'Bulb 2', min: 1, max: 12, step: 1, v: 3, u: 'ohm' }],
    calc(S) { const { V, a, b } = S.p, s = S.p.w === 's', R = s ? a + b : a * b / (a + b), I = V / R, i1 = s ? I : V / a, i2 = s ? I : V / b; return { R, I, i1, i2, v1: i1 * a, v2: i2 * b, p1: i1 * i1 * a, p2: i2 * i2 * b }; },
    reset(S) { S.s = { u: 0, u1: 0, u2: 0 }; }, step(S, dt) { const o = this.calc(S); S.s.u += o.I * dt * 26; S.s.u1 += o.i1 * dt * 26; S.s.u2 += o.i2 * dt * 26; },
    draw(S, g) {
      const o = this.calc(S), L = 40, R = g.W - 40, t = 40, b = g.H - 40, m = (t + b) / 2, s = S.p.w === 's', x2 = L + (R - L) * 0.62; const bulb = (x, y, P, name, v, i) => { const k = clamp(P / 24, 0, 1); g.fade(0.25 + 0.75 * Math.sqrt(k), () => g.circ(x, y, 20 + 24 * Math.sqrt(k), 'hi')); g.circ(x, y, 18, 'bg', 'ink', 3); g.line(x - 12, y - 12, x + 12, y + 12, 'ink', 2.5); g.line(x - 12, y + 12, x + 12, y - 12, 'ink', 2.5); };
      const run = (pts, u, c) => { g.path(pts, 'ink', 3); let len = 0; const seg = pts.slice(1).map((p, i) => { const d = Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]); len += d; return d; }), gap = 34; for (let k = u % gap; k < len; k += gap) { let d = k, i = 0; while (i < seg.length - 1 && d > seg[i]) d -= seg[i++]; const f = d / seg[i]; g.circ(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f, 4.5, c); } };
      if (s) { run([[L, m], [L, t], [R, t], [R, b], [L, b], [L, m]], S.s.u, 'blue'); bulb(L + (R - L) / 2, t, o.p1); bulb(R, m, o.p2); g.text(`Bulb 1: ${n(o.v1)} V, ${n(o.i1)} A`, L + (R - L) / 2, t + 48, { hand: true }); g.text(`Bulb 2: ${n(o.v2)} V, ${n(o.i2)} A`, R - 34, m + 48, { hand: true, a: 'right' }); }
      else { run([[x2, b], [L, b], [L, m], [L, t], [x2, t]], S.s.u, 'blue'); run([[x2, t], [x2, b]], S.s.u1, 'blue'); run([[x2, t], [R, t], [R, b], [x2, b]], S.s.u2, 'blue'); bulb(x2, m, o.p1); bulb(R, m, o.p2); g.text(`Bulb 1: ${n(o.i1)} A`, x2 - 28, m - 28, { hand: true, a: 'right' }); g.text(`Bulb 2: ${n(o.i2)} A`, R + 26, t - 16, { hand: true, a: 'right' }); g.text(`both get ${S.p.V} V`, (x2 + R) / 2, b + 24, { hand: true, c: 'dim' }); }
      g.rect(L - 16, m - 24, 32, 48, 'bg', null, 0); g.line(L - 17, m - 9, L + 17, m - 9, 'ink', 4); g.line(L - 9, m + 9, L + 9, m + 9, 'ink', 7); g.line(L, m - 24, L, m - 9, 'ink', 3); g.line(L, m + 9, L, m + 24, 'ink', 3); g.text(S.p.V + ' V', L + 24, m + 6, { a: 'left', hand: true, z: 17 }); g.text('+', L + 22, m - 14, { z: 16, a: 'left' });
    },
    read: S => { const o = MO.sims.circuit.calc(S); return [['Total resistance', r(o.R, 'ohm')], ['Current from the battery', r(o.I, 'A')], ['Power, bulb 1', r(o.p1, 'W')], ['Power, bulb 2', r(o.p2, 'W')]]; },
    goals: [
      { t: 'In **series**, make exactly **2 A** flow.', ok: S => S.p.w === 's' && near(MO.sims.circuit.calc(S).I, 2, 0.01), why: 'The volts have to be twice the total ohms. In series, the resistances add.' },
      { t: 'With the starting values, switch to **parallel**. What happens to the current and the brightness?', ok: S => S.p.w === 'p' && S.only('w'), why: 'Each bulb gets the full 6 V, so both are brighter, and the battery has to supply 4 times the current.' },
      { t: 'In series, give bulb 1 **twice the voltage** of bulb 2.', ok: S => S.p.w === 's' && S.p.a === 2 * S.p.b, why: 'The same current goes through both, so the bigger resistor uses the bigger share of the volts.' }
    ]
  });

  sim('charges', {
    say: 'Two charges with the electric field drawn as small arrows, and a probe to move', h: w => clamp(w * 0.55, 290, 360), keep: true,
    ctl: [{ k: 'q1', label: 'Charge on the left', min: -5, max: 5, step: 1, v: 3, u: 'uC' }, { k: 'q2', label: 'Charge on the right', min: -5, max: 5, step: 1, v: -3, u: 'uC' }, { k: 'd', label: 'Distance apart', min: 0.2, max: 1, step: 0.1, v: 0.4, u: 'm' }, { k: 'px', label: 'Probe position', min: -0.7, max: 0.7, step: 0.02, v: 0.6, u: 'm' }],
    E(S, x, y) { let ex = 0, ey = 0; [[S.p.q1, -S.p.d / 2], [S.p.q2, S.p.d / 2]].forEach(([Q, cx]) => { const dx = x - cx, d2 = Math.max(dx * dx + y * y, 1e-3), k = 9e3 * Q / d2 / Math.sqrt(d2); ex += k * dx; ey += k * y; }); return [ex, ey]; },
    k: g => (g.W - 20) / 1.5, down(S, x, y, g) { return Math.hypot(x - g.W / 2 - (S.memo.x == null ? S.p.px : S.memo.x) * this.k(g), y - g.H / 2 + (S.memo.y || 0) * this.k(g)) < 34; }, move(S, x, y, g) { const k = this.k(g), Y = (g.H / 2 - y) / k; S.p.px = clean(clamp(Math.round((x - g.W / 2) / k * 50) / 50, -0.7, 0.7)); S.memo.x = null; S.memo.y = Math.abs(Y) < 0.05 ? 0 : clamp(Y, -(g.H / 2 - 10) / k, (g.H / 2 - 10) / k); },
    draw(S, g) {
      const k = this.k(g), cx = g.W / 2, cy = g.H / 2, st = 30; for (let x = (cx % st); x < g.W; x += st) for (let y = (cy % st); y < g.H; y += st) { const X = (x - cx) / k, Y = (cy - y) / k, near0 = [-S.p.d / 2, S.p.d / 2].some(a => Math.hypot(X - a, Y) * k < 24); if (near0) continue; const [ex, ey] = this.E(S, X, Y), m = Math.hypot(ex, ey); if (m < 1) continue; const a = Math.atan2(ey, ex), L = 10; g.fade(clamp(Math.log10(m) / 3.4 - 0.85, 0.18, 0.95), () => { const c = Math.cos(a) * L, s = -Math.sin(a) * L; g.line(x - c, y - s, x + c, y + s, 'dim', 2); g.poly([[x + c * 1.35, y + s * 1.35], [x + c * 0.3 - s * 0.42, y + s * 0.3 + c * 0.42], [x + c * 0.3 + s * 0.42, y + s * 0.3 - c * 0.42]], 'dim'); }); }
      const F = 9e9 * S.p.q1 * S.p.q2 * 1e-12 / S.p.d ** 2, x1 = cx - S.p.d / 2 * k, x2 = cx + S.p.d / 2 * k, col = Q => (Q > 0 ? 'red' : Q < 0 ? 'blue' : 'soft'), L = F ? clamp(18 + 26 * Math.sqrt(Math.abs(F)), 18, 80) * Math.sign(F) : 0; if (L) { g.arr(x1, cy, x1 - (18 * Math.sign(L) + L), cy, 'green', 5); g.arr(x2, cy, x2 + (18 * Math.sign(L) + L), cy, 'green', 5); }
      [[x1, S.p.q1], [x2, S.p.q2]].forEach(([x, Q]) => { g.circ(x, cy, 18, col(Q), 'ink'); g.text(Q > 0 ? '+' + Q : Q < 0 ? '−' + -Q : '0', x, cy + 6, { halo: false, c: Q ? 'bg' : 'ink', z: 16, b: true }); });
      const px = cx + S.p.px * k, Y = S.memo.y || 0, py = cy - Y * k, [ex, ey] = this.E(S, S.p.px, Y), m = Math.hypot(ex, ey), z = m > 1 ? clamp(14 * Math.log10(m) - 34, 12, 60) / m : 0; if (z) g.arr(px, py, px + ex * z, py - ey * z, 'purple', 4); g.circ(px, py, 8, 'hi', 'ink', 2.5); g.text('probe', px, py - 15, { hand: true, c: 'purple' });
    },
    read: S => { const F = 9e9 * S.p.q1 * S.p.q2 * 1e-12 / S.p.d ** 2, [a, b] = MO.sims.charges.E(S, S.p.px, S.memo.y || 0), m = Math.hypot(a, b); return [['Force on each charge', F ? r(Math.abs(F), 'N') : '0 N'], ['They', F > 0 ? 'push apart' : F < 0 ? 'pull together' : 'ignore each other'], ['Field at the probe', m < 50 ? 'zero' : r(m, 'N/C')]]; },
    goals: [
      { t: 'Make the charges **push apart**.', ok: S => S.p.q1 * S.p.q2 > 0, why: 'Two positives or two negatives. Look at the green arrows: they are always the same size, even when the charges aren’t.' },
      { t: 'Cut the force to **one quarter** of the start by changing only the distance.', ok: S => S.p.q1 === 3 && S.p.q2 === -3 && near(S.p.d, 0.8, 0.001), why: 'Twice the distance, a quarter of the force. It’s the same pattern as gravity.' },
      { t: 'Give both the **same** charge, and move the probe to where the **field is zero**.', ok: S => S.p.q1 !== 0 && S.p.q1 === S.p.q2 && Math.hypot(...MO.sims.charges.E(S, S.p.px, S.memo.y || 0)) < 50, why: 'Halfway between them, the two pushes cancel. Try it with unequal charges: the zero point moves toward the weaker one.' }
    ]
  });

  /* ---------- chemistry ---------- */
  const shells = e => { const o = []; [2, 8, 8, 2].forEach(c => { const k = Math.min(c, e); if (k > 0) o.push(k); e -= k; }); return o; };
  sim('atom', {
    say: 'An atom with protons and neutrons in the middle and electrons around it', h: 340, keep: true, auto: true,
    ctl: [{ k: 'p', label: 'Protons', min: 1, max: 20, step: 1, v: 3 }, { k: 'n', label: 'Neutrons', min: 0, max: 24, step: 1, v: 4 }, { k: 'e', label: 'Electrons', min: 0, max: 20, step: 1, v: 3 }], step() { },
    draw(S, g) {
      const { p, n: N, e } = S.p, el = MO.byZ(p), side = Math.min(150, g.W * 0.33), cx = (g.W - side) / 2 + 6, cy = g.H / 2, sh = shells(e), Rm = Math.min(cy - 14, cx - 14), tot = p + N, pr = clamp(26 / Math.sqrt(tot), 5, 9), order = []; let a = 0, b = 0; for (let i = 0; i < tot; i++) { if (b * p <= a * N && b < N) { order.push(0); b++; } else if (a < p) { order.push(1); a++; } else { order.push(0); b++; } }
      sh.forEach((k, i) => { const R = 52 + (Rm - 52) * (sh.length > 1 ? i / Math.max(sh.length - 1, 1) : 0.4); g.circ(cx, cy, R, null, 'line', 2.5); for (let j = 0; j < k; j++) { const t = j / k * 6.2832 + S.t * (0.9 / (i + 1)) * (i % 2 ? -1 : 1); g.circ(cx + R * Math.cos(t), cy + R * Math.sin(t), 6, 'blue', 'ink', 1.5); } });
      order.map((o, i) => [o, Math.sqrt(i + 0.3) * pr * 1.05, i * 2.39996]).reverse().forEach(([o, R, t]) => g.circ(cx + R * Math.cos(t), cy + R * Math.sin(t), pr, o ? 'red' : 'dim', 'bg', 1.2));
      const x = g.W - side + 2, c = p - e, w = side - 10; g.rect(x, 34, w, 118, 'soft', 'ink', 8); g.text(String(tot), x + 12, 62, { a: 'left', z: 18, on: 'soft' }); g.text(String(p), x + 12, 140, { a: 'left', z: 18, on: 'soft' }); g.text(el.s, x + w / 2 + 6, 112, { z: 46, hand: true, b: true, on: 'soft' }); if (c) g.text((Math.abs(c) > 1 ? Math.abs(c) : '') + (c > 0 ? '+' : '−'), x + w - 8, 64, { a: 'right', z: 20, c: c > 0 ? 'red' : 'blue', b: true, on: 'soft' }); g.text(el.name, x + w / 2, 176, { hand: true, z: 17 });
      [['red', 'proton'], ['dim', 'neutron'], ['blue', 'electron']].forEach(([k, s], i) => { g.circ(x + 10, 208 + i * 24, 7, k, 'ink', 1.5); g.text(s, x + 26, 213 + i * 24, { a: 'left', hand: true }); });
    },
    read: S => { const { p, n: N, e } = S.p, el = MO.byZ(p), c = p - e; return [['Element', el.name], ['Mass number', String(p + N)], ['Charge', c ? (c > 0 ? '+' : '−') + Math.abs(c) : 'neutral'], ['Found in nature?', el.iso.includes(p + N) ? 'Yes' : 'Rare or never']]; },
    goals: [
      { t: 'Build a neutral atom of **carbon-14**.', ok: S => S.p.p === 6 && S.p.n === 8 && S.p.e === 6, why: 'Six protons makes it carbon. 14 − 6 = 8 neutrons. It is radioactive, which is how we date old bones.' },
      { t: 'Build the sodium ion **Na⁺** with mass number 23.', ok: S => S.p.p === 11 && S.p.n === 12 && S.p.e === 10, why: 'The + means it has one electron fewer than protons.' },
      { t: 'Build a **negative ion** with 10 electrons.', ok: S => S.p.e === 10 && S.p.p < 10, why: 'F⁻, O²⁻ and N³⁻ all work. They have the same electrons as neon, which is a very comfortable number to have.' }
    ]
  });

  const stuff = { H2O: ['water', 'blue'], Fe: ['iron', 'dim'], NaCl: ['table salt', 'line'], C12H22O11: ['table sugar', 'orange'] };
  sim('bridge', {
    say: 'A scale, a mole box and a particle counter joined by two bridges', h: 280, keep: true,
    ctl: [{ k: 'f', label: 'Substance', v: 'H2O', opts: Object.keys(stuff).map(f => [f, stuff[f][0]]) }, { k: 'g', label: 'Mass on the scale', min: 1, max: 200, step: 1, v: 50, u: 'g' }],
    mol: S => S.p.g / MO.molar(S.p.f),
    onset(S) { (S.memo.seen = S.memo.seen || new Set()).add(S.p.f + S.p.g); },
    draw(S, g) {
      const m = this.mol(S), M = MO.molar(S.p.f), w = g.W / 3, y = 190, c = stuff[S.p.f][1], small = g.W < 460; [0, 1, 2].forEach(i => { g.line(i * w + 14, y, (i + 1) * w - 14, y, 'ink', 4); g.line(i * w + 26, y, i * w + 26, y + 26, 'ink', 3); g.line((i + 1) * w - 26, y, (i + 1) * w - 26, y + 26, 'ink', 3); });
      [[1, `÷ ${n(M, 4)}`, 'g/mol'], [2, '× 6.02 × 10²³', 'per mol']].forEach(([i, a, b]) => { g.arc(i * w, y - 78, 34, Math.PI * 1.1, Math.PI * 1.9, 'purple', 3); g.poly([[i * w + 36, y - 82], [i * w + 24, y - 93], [i * w + 38, y - 97]], 'purple'); g.text(a, i * w, y - 122, { c: 'purple', hand: true, z: small ? 13 : 15 }); g.text(b, i * w, y - 96, { c: 'purple', hand: true, z: 12 }); });
      const x = w / 2, k = Math.cbrt(S.p.g) * 5.2; g.poly([[x - k, y - 14], [x + k, y - 14], [x + k * 0.45, y - 14 - k * 1.1], [x - k * 0.4, y - 14 - k * 1.15]], c, 'ink'); g.rect(x - 34, y - 14, 68, 12, 'soft', 'ink', 3, 2);
      const full = Math.floor(m), part = m - full, bx = i => w * 1.5 - 36 + (i % 3) * 26, by = i => y - 26 - Math.floor(i / 3) * 26; for (let i = 0; i < Math.min(12, Math.ceil(m + 1e-9)); i++) { g.rect(bx(i), by(i), 22, 22, null, 'ink', 3, 2); const f = i < full ? 1 : part; g.rect(bx(i) + 1, by(i) + 1 + 20 * (1 - f), 20, 20 * f, 'green', null, 2); }
      const dots = Math.min(90, Math.max(1, Math.round(m * 8))); for (let i = 0; i < dots; i++) g.circ(w * 2.5 + ((i * 37.7) % 74) - 37, y - 8 - ((i * 23.3) % Math.max(10, Math.min(76, 14 + dots))), 3.4, c === 'line' ? 'dim' : c, 'ink', 1);
      const z = small ? 14 : 17; g.text(S.p.g + ' g', w / 2, y + 50, { hand: true, z }); g.text(n(m) + ' mol', w * 1.5, y + 50, { hand: true, z, c: 'green' }); g.text(MO.sci(m * 6.02e23).replace(/<sup>(\d+)<\/sup>/, (_, d) => MO.sup(d)), w * 2.5, y + 50, { hand: true, z: small ? 13 : 17 }); ['mass', 'moles', 'particles'].forEach((t, i) => g.text(t, w * (i + 0.5), y + 72, { z: 13, c: 'dim' }));
    },
    read: S => [['Molar mass', r(MO.molar(S.p.f), 'g/mol', 4)], ['Amount', r(MO.sims.bridge.mol(S), 'mol')], ['Particles', n(MO.sims.bridge.mol(S) * 6.02e23)]],
    goals: [
      { t: 'Weigh out **one mole of water**.', ok: S => S.p.f === 'H2O' && S.p.g === 18, why: '18 g is about a mouthful. It holds 6.02 × 10²³ molecules.' },
      { t: 'Weigh out **half a mole of iron**.', ok: S => S.p.f === 'Fe' && S.p.g === 28, why: 'Half of 55.85 g is about 28 g. Moving the other way across the bridge, you multiply.' },
      { t: 'Which has more molecules, **100 g of water** or **100 g of table sugar**? Check both.', ok: S => { const s = S.memo.seen; return !!s && s.has('H2O100') && s.has('C12H22O11100'); }, why: 'Water, by 19 to 1. Each sugar molecule is much heavier, so far fewer of them fit in 100 g.' }
    ]
  });

  const looks = { H: [7, 'bg'], O: [11, 'red'], N: [11, 'blue'], C: [11, 'dim'] }, mol = { H2: [['H', -6, 0], ['H', 6, 0]], O2: [['O', -9, 0], ['O', 9, 0]], N2: [['N', -9, 0], ['N', 9, 0]], H2O: [['H', -11, 7], ['H', 11, 7], ['O', 0, 0]], NH3: [['H', -12, 7], ['H', 12, 7], ['H', 0, 13], ['N', 0, 0]], CH4: [['H', -12, -9], ['H', 12, -9], ['H', -12, 9], ['H', 12, 9], ['C', 0, 0]], CO2: [['O', -17, 0], ['O', 17, 0], ['C', 0, 0]] };
  const molecule = (g, f, x, y, k = 1) => mol[f].forEach(([e, dx, dy]) => g.circ(x + dx * k, y + dy * k, looks[e][0] * k, looks[e][1], 'ink', 1.5));
  const eqs = { water: { l: ['H2', 'O2'], r: ['H2O'], n: 'Water' }, ammonia: { l: ['N2', 'H2'], r: ['NH3'], n: 'Ammonia' }, methane: { l: ['CH4', 'O2'], r: ['CO2', 'H2O'], n: 'Burning methane' } }, label = f => f.replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[d]);
  const bal = S => { const e = eqs[S.p.w], c = [S.p.a, S.p.b, S.p.c, S.p.d], L = MO.tally(e.l, c, 0), R = MO.tally(e.r, c, e.l.length); return { e, c, L, R, ok: Object.keys(L).every(k => L[k] === R[k]), low: c.slice(0, e.l.length + e.r.length).reduce(MO.gcd) === 1 }; };
  const f4 = i => S => { const e = eqs[S.p.w], all = e.l.concat(e.r); return all[i] ? 'How many ' + MO.cf(all[i]) : ''; };
  sim('balance', {
    say: 'Molecules on two sides of a reaction, with a seesaw for each kind of atom', h: 350, keep: true,
    ctl: [{ k: 'w', label: 'Reaction', v: 'water', opts: Object.keys(eqs).map(k => [k, eqs[k].n]) }].concat(['a', 'b', 'c', 'd'].map((k, i) => ({ k, label: '', name: f4(i), show: S => { const e = eqs[S.p.w]; return i < e.l.length + e.r.length; }, min: 1, max: 6, step: 1, v: 1 }))),
    onset(S, k) { if (k === 'w') S.p.a = S.p.b = S.p.c = S.p.d = 1; },
    draw(S, g) {
      const o = bal(S), top = 34, h = 176, w = (g.W - 50) / 2, side = (fs, off, x0) => { g.rect(x0, top, w, h, 'soft', 'line', 8, 2); const items = []; fs.forEach((f, i) => { for (let j = 0; j < o.c[i + off]; j++) items.push(f); }); const cols = Math.max(1, Math.floor(w / 58)), rows = Math.ceil(items.length / cols), k = Math.min(1, (h - 10) / (rows * 40)); items.forEach((f, i) => molecule(g, f, x0 + w * ((i % cols) + 0.5) / cols, top + 24 * k + 4 + Math.floor(i / cols) * 40 * k, k * (w < 150 ? 0.85 : 1))); };
      side(o.e.l, 0, 6); side(o.e.r, o.e.l.length, 44 + w); g.arr(w + 12, top + h / 2, w + 38, top + h / 2, 'ink', 4); const line = (fs, off) => fs.map((f, i) => (o.c[i + off] > 1 ? o.c[i + off] + ' ' : '') + label(f)).join(' + '); g.text(line(o.e.l, 0), 6 + w / 2, 22, { hand: true, z: 17 }); g.text(line(o.e.r, o.e.l.length), 44 + w * 1.5, 22, { hand: true, z: 17 });
      const E = Object.keys(o.L), cw = g.W / E.length; E.forEach((e, i) => { const x = cw * (i + 0.5), y = top + h + 62, d = clamp((o.R[e] - o.L[e]) * 5, -20, 20), a = MO.rad(d), r = Math.min(56, cw / 2 - 18), ok = o.L[e] === o.R[e]; g.poly([[x, y], [x - 9, y + 24], [x + 9, y + 24]], 'soft', 'ink', 2); const X = r * Math.cos(a), Y = r * Math.sin(a); g.line(x - X, y - Y, x + X, y + Y, ok ? 'green' : 'red', 5); g.text(o.L[e], x - X, y - Y - 10, { z: 18, b: true }); g.text(o.R[e], x + X, y + Y - 10, { z: 18, b: true }); g.text(e + (ok ? ' balanced' : ''), x, y + 42, { hand: true, z: 16, c: ok ? 'green' : 'red' }); });
    },
    read: S => { const o = bal(S); return Object.keys(o.L).map(e => [MO.el[e].name, `${o.L[e]} in, ${o.R[e]} out`]); },
    goals: ['water', 'ammonia', 'methane'].map((w, i) => ({ t: ['Balance the **water** reaction.', 'Balance the **ammonia** reaction.', 'Balance **burning methane**.'][i], ok: S => S.p.w === w && bal(S).ok && bal(S).low, why: ['2 H₂ + O₂ → 2 H₂O. You can’t have half an O₂, so everything doubles.', 'N₂ + 3 H₂ → 2 NH₃. Twos and threes meet at six hydrogens.', 'CH₄ + 2 O₂ → CO₂ + 2 H₂O. Leaving the oxygen until last made it easy.'][i] }))
  });

  sim('recipe', {
    say: 'Hydrogen and oxygen molecules turning into water, two and one at a time', h: 300,
    ctl: [{ k: 'h', label: 'Hydrogen, H₂', min: 0, max: 12, step: 1, v: 4 }, { k: 'o', label: 'Oxygen, O₂', min: 0, max: 8, step: 1, v: 6 }],
    max: S => Math.min(Math.floor(S.p.h / 2), S.p.o), reset(S) { S.s = { k: 0 }; },
    step(S) { S.s.k = Math.min(this.max(S), Math.floor(S.t / 0.7)); if (S.t > this.max(S) * 0.7 + 0.3) { S.s.over = true; S.run = false; } },
    draw(S, g) {
      const k = S.s.k, w = g.W / 3, cols = Math.max(2, Math.floor((w - 16) / 46)), put = (f, c, i, t) => { g.rect(i * w + 5, 30, w - 10, 200, 'soft', 'line', 8, 2); g.text(t, i * w + w / 2, 20, { hand: true, z: 16 }); for (let j = 0; j < c; j++) molecule(g, f, i * w + 8 + (w - 16) * ((j % cols) + 0.5) / cols, 56 + Math.floor(j / cols) * (c / cols > 5 ? 28 : 36), 0.92); g.text(String(c), i * w + w / 2, 256, { z: 22, b: true, hand: true }); };
      put('H2', S.p.h - 2 * k, 0, 'H₂ left'); put('O2', S.p.o - k, 1, 'O₂ left'); put('H2O', 2 * k, 2, 'H₂O made'); g.text(S.s.over ? (S.p.h - 2 * k < 2 && S.p.o - k > 0 ? 'Hydrogen ran out first' : S.p.o === k && S.p.h - 2 * k >= 2 ? 'Oxygen ran out first' : S.p.o === k && S.p.h === 2 * k && k ? 'Nothing left over' : 'Done') : '2 H₂ + O₂ → 2 H₂O', g.W / 2, 286, { hand: true, z: 18, c: S.s.over ? 'green' : 'ink' });
    },
    read: S => { const m = MO.sims.recipe.max(S); return [['Water if all the H₂ reacts', String(Math.floor(S.p.h / 2) * 2)], ['Water if all the O₂ reacts', String(S.p.o * 2)], ['Made so far', String(2 * S.s.k)], ['Left over', S.s.over ? `${S.p.h - 2 * m} H₂, ${S.p.o - m} O₂` : 'press Play']]; },
    goals: [
      { t: 'Start with at least 4 H₂ and use up **everything**.', ok: S => S.s.over && S.p.h >= 4 && S.p.h === 2 * S.p.o, why: 'You need exactly twice as much H₂ as O₂. That is the mole ratio.' },
      { t: 'Make exactly **6 water** molecules and have some O₂ left over.', ok: S => S.s.over && S.s.k === 3 && S.p.o > 3, why: 'Hydrogen was the limiting reactant. Adding even more oxygen wouldn’t make any more water.' },
      { t: 'Start with **more H₂ than O₂**, and still run out of **H₂** first.', ok: S => S.s.over && S.p.h > S.p.o && S.p.h < 2 * S.p.o && S.s.k > 0, why: 'Having more doesn’t mean having enough. The recipe uses H₂ twice as fast.' }
    ]
  });

  sim('piston', {
    say: 'Gas particles bouncing inside a cylinder with a moving wall', h: 300, keep: true, auto: true,
    ctl: [{ k: 'V', label: 'Volume', min: 1, max: 10, step: 0.5, v: 5, u: 'L' }, { k: 'T', label: 'Temperature', min: 100, max: 900, step: 25, v: 300, u: 'K' }, { k: 'n', label: 'Amount of gas', min: 0.5, max: 3, step: 0.5, v: 1, u: 'mol' }],
    P: S => S.p.n * 0.0821 * S.p.T / S.p.V, reset(S) { const R = MO.rng(7); S.s = { b: Array.from({ length: 72 }, () => { const a = R.f() * 6.2832, k = 0.75 + R.f() * 0.5; return [R.f(), R.f(), Math.cos(a) * k, Math.sin(a) * k]; }), hits: [] }; },
    step(S, dt) { const v = Math.sqrt(S.p.T / 300) * 0.55, w = S.p.V / 10, N = Math.round(S.p.n * 24); for (let i = 0; i < N; i++) { const b = S.s.b[i]; b[0] += b[2] * v * dt / w; b[1] += b[3] * v * dt * 2; if (b[0] < 0 || b[0] > 1) { if (b[0] > 1) S.s.hits.push([S.t, b[1]]); b[0] = clamp(b[0], 0, 1); b[2] = b[0] ? -Math.abs(b[2]) : Math.abs(b[2]); } if (b[1] < 0 || b[1] > 1) { b[1] = clamp(b[1], 0, 1); b[3] = b[1] ? -Math.abs(b[3]) : Math.abs(b[3]); } } S.s.hits = S.s.hits.filter(h => S.t - h[0] < 0.25); },
    draw(S, g) {
      const x0 = 14, y0 = 30, H = 170, W = g.W - 130, w = W * S.p.V / 10, N = Math.round(S.p.n * 24), P = this.P(S), heat = clamp((S.p.T - 100) / 800, 0, 1); g.rect(x0, y0, W, H, 'soft', 'line', 4, 2); g.rect(x0, y0, w, H, 'bg', null, 0); g.fade(0.1 + heat * 0.25, () => g.rect(x0, y0, w, H, S.p.T > 300 ? 'red' : 'blue', null, 0)); g.path([[x0 + W, y0], [x0, y0], [x0, y0 + H], [x0 + W, y0 + H]], 'ink', 4);
      g.rect(x0 + w, y0 + 2, 14, H - 4, 'dim', 'ink', 2, 2); g.rect(x0 + w + 14, y0 + H / 2 - 5, Math.max(0, W - w + 6), 10, 'dim', 'ink', 2, 2); S.s.b.slice(0, N).forEach(b => g.circ(x0 + 6 + b[0] * (w - 12), y0 + 6 + b[1] * (H - 12), 5, 'blue', 'ink', 1.2)); S.s.hits.forEach(h => g.circ(x0 + w, y0 + 6 + h[1] * (H - 12), 9, null, 'red', 2));
      const cx = g.W - 52, cy = 96, R = 42, a = -Math.PI * 1.25 + clamp(P / 30, 0, 1) * Math.PI * 1.5; g.circ(cx, cy, R, 'bg', 'ink', 3); for (let i = 0; i <= 6; i++) { const t = -Math.PI * 1.25 + i / 6 * Math.PI * 1.5; g.line(cx + Math.cos(t) * (R - 8), cy + Math.sin(t) * (R - 8), cx + Math.cos(t) * (R - 2), cy + Math.sin(t) * (R - 2), 'ink', 2); } g.line(cx, cy, cx + Math.cos(a) * (R - 10), cy + Math.sin(a) * (R - 10), 'red', 4); g.circ(cx, cy, 4, 'ink'); g.text('pressure', cx, cy + R + 20, { hand: true }); g.text(n(P) + ' atm', cx, cy + R + 40, { hand: true, z: 17, c: 'red' });
      g.text(G(S.p.V) + ' L', x0 + w / 2, y0 + H + 24, { hand: true }); g.text('red rings show hits on the piston', x0, g.H - 18, { a: 'left', z: 13, c: 'dim' }); g.arr(x0 + 4, y0 + H + 34, x0 + w - 2, y0 + H + 34, 'dim', 2); g.arr(x0 + w - 6, y0 + H + 34, x0 + 2, y0 + H + 34, 'dim', 2);
    },
    read: S => [['Pressure', r(MO.sims.piston.P(S), 'atm')], ['Compared with the start', n(MO.sims.piston.P(S) / 4.926) + ' ×'], ['Temperature', q(S.p.T - 273, '°C')]],
    goals: [
      { t: 'Double the pressure by changing only the **volume**.', ok: S => S.only('V') && S.p.V === 2.5, why: 'Half the space, twice as many hits each second.' },
      { t: 'Double the pressure by changing only the **temperature**.', ok: S => S.only('T') && S.p.T === 600, why: '600 K is double 300 K. In Celsius that is 27 °C to 327 °C, which doesn’t look like double. That is why gas laws use kelvin.' },
      { t: 'Make the volume **bigger** but keep the pressure where it **started**.', ok: S => S.p.V > 5 && S.p.n === 1 && near(MO.sims.piston.P(S) / 4.926, 1, 0.03), why: 'Fewer hits, but each one harder. That is a hot-air balloon.' }
    ]
  });

  sim('beaker', {
    say: 'A beaker of colored solution', h: 320, keep: true,
    ctl: [{ k: 'n', label: 'Dissolved stuff', min: 0, max: 2, step: 0.05, v: 0.5, u: 'mol' }, { k: 'V', label: 'Volume of solution', min: 0.1, max: 1, step: 0.05, v: 0.5, u: 'L' }, { btn: 'Pour out half', do: S => { if (S.p.V / 2 < 0.06) return; S.p.n /= 2; S.p.V /= 2; S.s.poured = true; S.last = 'pour'; } }],
    onset(S, k) { if (k === 'n') S.s.fresh = true; if (k === 'V' && S.memo.k !== 'V') S.memo.M0 = S.memo.M; S.memo.k = k; S.memo.M = S.p.n / S.p.V; },
    draw(S, g) {
      const M = S.p.n / S.p.V, w = Math.min(190, g.W * 0.5), x = g.W * 0.36 - w / 2, base = g.H - 34, H = base - 40, h = S.p.V * H * 0.92, y = base - h; g.fade(clamp(0.07 + M * 0.17, 0, 0.92), () => g.rect(x, y, w, h, 'purple', null, 6)); g.line(x, y, x + w, y, 'ink', 1.5); g.path([[x - 10, 34], [x, 42], [x, base], [x + w, base], [x + w, 42], [x + w + 10, 34]], 'ink', 4);
      for (let i = 1; i <= 10; i++) { const yy = base - i / 10 * H * 0.92; g.line(x + w - (i % 5 ? 12 : 20), yy, x + w, yy, 'ink', 1.5); if (i % 5 === 0) g.text(i * 100 + ' mL', x + w + 12, yy + 5, { a: 'left', z: 13, c: 'dim' }); } const N = Math.round(S.p.n * 40); for (let i = 0; i < N; i++) g.circ(x + 10 + ((i * 61.8034) % (w - 20)), y + 8 + ((i * 38.1966 + 7) % Math.max(4, h - 16)), 4, 'orange', 'ink', 1);
      g.text(n(M) + ' M', g.W - 12, 78, { a: 'right', hand: true, z: 30, c: 'purple' }); g.text('moles per liter', g.W - 12, 100, { a: 'right', hand: true, c: 'dim' }); g.text('each dot is 0.025 mol', x + w / 2, g.H - 10, { z: 13, c: 'dim' });
    },
    read: S => [['Molarity', r(S.p.n / S.p.V, 'M')], ['Dissolved stuff', r(S.p.n, 'mol')], ['Volume', r(S.p.V * 1000, 'mL')]],
    goals: [
      { t: 'Make a **2.0 M** solution.', ok: S => near(S.p.n / S.p.V, 2, 0.005) && S.p.n > 0, why: 'Twice as many moles as liters. Any size of beaker will do.' },
      { t: 'Pour out half. Does it get **weaker**?', ok: S => !!S.s.poured, why: 'No. Half the stuff in half the water is just as strong. Molarity doesn’t depend on how much you have.' },
      { t: 'Get down to **0.50 M** by adding only **water**.', ok: S => S.last === 'V' && near(S.p.n / S.p.V, 0.5, 0.005) && S.p.n > 0, why: 'The dots are all still there, just further apart. Same moles, more volume.' }
    ]
  });
})(typeof window !== 'undefined' ? window : globalThis);

/* Momentum simulations: science tools, motion and forces. */
(function (root) {
  'use strict';
  const MO = root.MO, { sim, q, r, n, g: G, clean, sin, cos } = MO, near = (a, b, t) => Math.abs(a - b) <= t, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), T = 9.8;
  const cart = (g, x, y, c, label, w = 46) => { g.rect(x - w / 2, y - 24, w, 18, c, 'ink', 4, 2); g.circ(x - w / 4, y - 5, 5, 'bg', 'ink', 2.5); g.circ(x + w / 4, y - 5, 5, 'bg', 'ink', 2.5); if (label) g.text(label, x, y - 30, { hand: true, z: 14 }); };
  MO.drawCart = cart;
  const secs = t => q(clean(Number(t.toFixed(1))), 's');

  /* ---------- science tools ---------- */
  const things = [[1e-10, 'an atom'], [2.5e-9, 'width of DNA'], [1e-7, 'a flu virus'], [2e-6, 'a bacterium'], [8e-6, 'a red blood cell'], [7e-5, 'width of a hair'], [5e-4, 'a grain of sand'], [5e-3, 'an ant'], [0.07, 'a mouse'], [1.7, 'a person'], [12, 'a school bus'], [91, 'a football field'], [830, 'the tallest building'], [8850, 'Mount Everest'], [3.9e5, 'the Grand Canyon’s length'], [3.5e6, 'the Moon'], [1.27e7, 'the Earth'], [1.4e8, 'Jupiter'], [1.39e9, 'the Sun'], [3e11, 'Earth’s orbit'], [9e12, 'Neptune’s orbit']];
  const pre = e => { const L = [[12, 'Tm'], [9, 'Gm'], [6, 'Mm'], [3, 'km'], [0, 'm'], [-3, 'mm'], [-6, 'µm'], [-9, 'nm'], [-12, 'pm']], [k, u] = L.find(x => e >= x[0] - 0.02) || L[8]; return n(Math.pow(10, e - k), 2) + ' ' + u; };
  sim('zoom', {
    say: 'Circles showing how big things are, from an atom to the solar system', h: 320, keep: true,
    ctl: [{ k: 'e', label: 'Zoom: width of the picture', min: -10, max: 13, step: 0.1, v: 0.5, fmt: e => pre(e) }],
    draw(S, g) {
      const w = Math.pow(10, S.p.e), cx = g.W / 2, cy = g.H - 20, cols = ['blue', 'red', 'green', 'orange', 'purple', 'teal'];
      things.forEach(([size, name], i) => { const R = size / w * g.W / 2; if (R < 3 || R > g.W * 3) return; g.fade(clamp(R / 12, 0.15, 1) * clamp((g.W * 2.4 - R) / g.W, 0, 1), () => g.circ(cx, cy - R, R, null, cols[i % 6], 3)); });
      let lastY = 1e9; things.forEach(([size, name], i) => { const R = size / w * g.W / 2, y = cy - 2 * R; if (R < 7 || y < 14) return; if (lastY - y < 20) return; lastY = y; g.text(name, cx, y - 5 + (y < 26 ? 12 : 0), { c: cols[i % 6], hand: true, z: 15 }); });
      g.ground(cy, 8, g.W - 8); g.line(8, cy - 8, 8, cy + 8, 'ink', 2); g.line(g.W - 8, cy - 8, g.W - 8, cy + 8, 'ink', 2);
      g.text(pre(S.p.e) + ' across', 14, 20, { a: 'left', hand: true, z: 16 });
    },
    read: S => [['Width of the picture', MO.sci(Math.pow(10, S.p.e), 2) + ' m'], ['With a prefix', pre(S.p.e)], ['Tens away from you', String(Math.round(S.p.e)).replace('-', '−')]],
    goals: [
      { t: 'Find something about a **micrometer** across, 10⁻⁶ m.', ok: S => near(S.p.e, -5.6, 0.5), why: 'Bacteria are about 2 µm long. A hair is about 35 times wider than that.' },
      { t: 'Zoom until the picture is exactly one **nanometer** wide.', ok: S => near(S.p.e, -9, 0.04), why: 'That is 10⁻⁹ m. About ten atoms fit side by side.' },
      { t: 'Zoom out until the **Earth** just fits.', ok: S => near(S.p.e, 7.2, 0.11), why: 'The Earth is about 1.3 × 10⁷ m across. That is only about 7 steps of ten above you, and an atom is 10 steps below.' }
    ]
  });

  const chains = {
    speed: { from: ['90', 'km', 'h'], v: 90, want: 'm/s', f: [['1000', 'm', '1', 'km', 1000], ['1', 'h', '3600', 's', 1 / 3600]] },
    area: { from: ['2', 'm·m', ''], v: 2, want: 'cm·cm', f: [['100', 'cm', '1', 'm', 100], ['100', 'cm', '1', 'm', 100]] },
    hair: { from: ['15', 'cm', 'yr'], v: 15, want: 'mm/day', f: [['10', 'mm', '1', 'cm', 10], ['1', 'yr', '365', 'day', 1 / 365]] }
  };
  const chainState = S => {
    const c = chains[S.p.w], f = c.f.map((x, i) => (S.p['f' + (i + 1)] === 'b' ? [x[2], x[3], x[0], x[1], 1 / x[4]] : x)); let top = c.from[1].split('·'), bot = c.from[2] ? [c.from[2]] : [], v = c.v; f.forEach(x => { top.push(x[1]); bot.push(x[3]); v *= x[4]; });
    const used = { t: top.map(() => false), b: bot.map(() => false) }; top.forEach((u, i) => { const j = bot.findIndex((b, k) => b === u && !used.b[k]); if (j >= 0) { used.t[i] = used.b[j] = true; } });
    const left = top.filter((_, i) => !used.t[i]), low = bot.filter((_, i) => !used.b[i]), unit = (left.join('·') || '1') + (low.length ? '/' + low.join('·') : ''); return { c, f, v, used, unit, top, bot, ok: unit === c.want };
  };
  sim('chain', {
    say: 'A chain of conversion fractions. Click a fraction to flip it over', h: 230, keep: true,
    ctl: [{ k: 'w', label: 'Convert', v: 'speed', opts: [['speed', '90 km/h to m/s'], ['area', '2 m² to cm²'], ['hair', '15 cm/yr to mm/day']] }, { k: 'f1', label: 'First fraction', v: 'b', opts: [['a', 'This way up'], ['b', 'Flipped']] }, { k: 'f2', label: 'Second fraction', v: 'b', opts: [['a', 'This way up'], ['b', 'Flipped']] }],
    onset(S, k) { if (k === 'w') { S.p.f1 = S.p.f2 = 'b'; } },
    spots: g => { const w = Math.min(130, (g.W - 20) / 3.3), x0 = (g.W - w * 3 - 24) / 2; return [0, 1, 2].map(i => ({ x: x0 + i * (w + 12), y: 44, w, h: 96 })); },
    down(S, x, y, g, peek) { const b = this.spots(g), i = b.findIndex(o => x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h); if (i > 0 && !peek) { const k = 'f' + i; S.set(k, S.p[k] === 'a' ? 'b' : 'a'); } return i > 0; },
    draw(S, g) {
      const st = chainState(S), b = this.spots(g), z = g.W < 420 ? 15 : 19; let ti = 0, bi = 0;
      const put = (num, unit, cut, x, y) => { g.ctx.font = `400 ${z}px ${g.body}`; const a = g.ctx.measureText(num + ' ').width || 0, c = g.ctx.measureText(unit).width || 0, X = x - (a + c) / 2; g.text(num, X, y, { a: 'left', z, halo: false }); g.text(unit, X + a, y, { a: 'left', z, c: cut ? 'dim' : 'blue', b: !cut, halo: false }); if (cut) g.line(X + a - 3, y + 2, X + a + c + 3, y - z * 0.7, 'red', 3); };
      const units = st.c.from[1].split('·');
      g.text('Tap a fraction to flip it', g.W / 2, 24, { hand: true, c: 'dim', z: 15 });
      b.forEach((o, i) => {
        g.rect(o.x, o.y, o.w, o.h, i ? 'soft' : null, i ? 'ink' : null, 8); const cx = o.x + o.w / 2; if (i) g.text('×', o.x - 6, o.y + 54, { z: 20 });
        if (!i) { units.forEach((u, k) => put(k ? '' : st.c.from[0], u, st.used.t[ti++], cx + (units.length > 1 ? (k ? 18 : -14) : 0), o.y + (st.c.from[2] ? 36 : 56))); if (st.c.from[2]) { g.line(o.x + 10, o.y + 48, o.x + o.w - 10, o.y + 48, 'ink', 2.5); put('', st.c.from[2], st.used.b[bi++], cx, o.y + 76); } }
        else { const f = st.f[i - 1]; put(f[0], f[1], st.used.t[ti++], cx, o.y + 36); g.line(o.x + 10, o.y + 48, o.x + o.w - 10, o.y + 48, 'ink', 2.5); put(f[2], f[3], st.used.b[bi++], cx, o.y + 76); }
      });
      g.text(`= ${st.v >= 1e6 ? '1e' + Math.round(Math.log10(st.v)) : G(Number(st.v.toPrecision(3))).replace(/<sup>/g, '^').replace(/<[^>]+>/g, '')} ${st.unit}`, g.W / 2, 184, { z: 24, hand: true, c: st.ok ? 'green' : 'ink' });
      g.text(st.ok ? 'Everything else cancelled' : `You want ${st.c.want}`, g.W / 2, 212, { z: 15, c: st.ok ? 'green' : 'dim' });
    },
    read: S => { const s = chainState(S); return [['Units left over', s.unit], ['Wanted', s.c.want], ['Units cancel?', s.ok ? 'Yes' : 'Not yet']]; },
    goals: [
      { t: 'Flip the fractions until **km/h** turns into **m/s**.', ok: S => S.p.w === 'speed' && chainState(S).ok, why: 'The kilometers cancel and the hours cancel. The number takes care of itself: 25 m/s.' },
      { t: 'Turn **m²** into **cm²**. How many times do you need the 100?', ok: S => S.p.w === 'area' && chainState(S).ok, why: 'Twice, once for each side of the square. So 1 m² is 10,000 cm².' },
      { t: 'Find how far hair grows in a **day**.', ok: S => S.p.w === 'hair' && chainState(S).ok, why: 'About 0.41 mm a day.' }
    ]
  });

  const objs = [['pencil', 7.34], ['key', 5.68], ['leaf', 8.92], ['nail', 4.27], ['crayon', 6.45], ['shell', 3.81]];
  sim('ruler', {
    say: 'An object lying on a ruler, with a reading line to move', h: 250, keep: true,
    ctl: [{ k: 'kind', label: 'Ruler', v: 'cm', opts: [['cm', 'Marks every cm'], ['mm', 'Marks every mm']] }, { k: 'x', label: 'Your reading', min: 0, max: 10, step: 0.01, v: 2, fmt: x => x.toFixed(2) + ' cm' }, { btn: 'Another object', do: S => { S.memo.i = ((S.memo.i || 0) + 1) % objs.length; S.p.x = 2; S.start.x = 2; } }],
    geo: g => ({ L: 20, k: (g.W - 40) / 10 }),
    down: (S, x, y, g, peek) => y > 20, move(S, x, y, g) { const o = this.geo(g); S.p.x = clean(clamp(Math.round((x - o.L) / o.k * 100) / 100, 0, 10)); S.last = 'x'; },
    draw(S, g) {
      const { L, k } = this.geo(g), X = v => L + v * k, [name, len] = objs[S.memo.i || 0], y = 120, mm = S.p.kind === 'mm';
      g.rect(X(0), y - 34, len * k - 12, 24, 'orange', 'ink', 4, 2); g.poly([[X(len) - 12, y - 34], [X(len), y - 22], [X(len) - 12, y - 10]], 'soft', 'ink', 2); g.text(name, X(len / 2), y - 17, { hand: true, on: 'orange', halo: false, c: 'bg', b: true });
      g.rect(L - 10, y, g.W - 20, 52, 'hi', 'ink', 4, 2); g.fade(0.55, () => g.rect(L - 10, y, g.W - 20, 52, 'bg', null, 4));
      for (let i = 0; i <= 100; i++) if (i % 10 === 0 || mm) g.line(X(i / 10), y, X(i / 10), y + (i % 10 ? (i % 5 ? 9 : 14) : 22), 'ink', i % 10 ? 1 : 2);
      for (let i = 0; i <= 10; i++) g.text(String(i), X(i), y + 42, { z: 14, halo: false });
      g.line(X(S.p.x), y - 60, X(S.p.x), y + 60, 'red', 2.5); g.text('drag me', clamp(X(S.p.x), 36, g.W - 36), y - 66, { c: 'red', hand: true });
      const s = S.p.x.toFixed(mm ? 2 : 1), sure = s.slice(0, -1); g.ctx.font = `700 26px ${g.body}`; const a = g.ctx.measureText(sure).width || 0, b = g.ctx.measureText(s.slice(-1)).width || 0, x0 = g.W / 2 - (a + b + 40) / 2;
      g.rect(x0 + a - 1, y + 78, b + 3, 30, 'hi', null, 4); g.text(sure, x0, y + 102, { a: 'left', z: 26, b: true, halo: false }); g.text(s.slice(-1), x0 + a, y + 102, { a: 'left', z: 26, b: true, c: 'red', halo: false }); g.text('cm', x0 + a + b + 8, y + 102, { a: 'left', z: 20, halo: false }); g.text('the red digit is your best guess', g.W / 2, y + 124, { z: 13, c: 'dim' });
    },
    read: S => { const s = S.p.x.toFixed(S.p.kind === 'mm' ? 2 : 1); return [['You would write', s + ' cm'], ['Significant figures', String(MO.countSF(s))]]; },
    err: S => Math.abs(S.p.x - objs[S.memo.i || 0][1]),
    goals: [
      { t: 'Read the length with the **centimeter** ruler. Guess the tenths.', ok: S => S.p.kind === 'cm' && S.last === 'x' && MO.sims.ruler.err(S) <= 0.12, why: 'The marks give you the 7, and you estimate the next digit. Two figures.' },
      { t: 'Now use the **millimeter** ruler and guess the hundredths.', ok: S => S.p.kind === 'mm' && S.last === 'x' && MO.sims.ruler.err(S) <= 0.03, why: 'Finer marks earn you one more digit: three figures.' },
      { t: 'Measure a **different object** to the nearest hundredth.', ok: S => (S.memo.i || 0) > 0 && S.p.kind === 'mm' && S.last === 'x' && MO.sims.ruler.err(S) <= 0.03, why: 'All the marks you can see, plus one estimated digit. That is the rule for any scale.' }
    ]
  });

  const noise = i => Math.sin(i * 12.9898 + 4.1) * 43758.5453 % 1;
  const best = pts => pts.reduce((a, p) => a + p[0] * p[1], 0) / Math.max(1e-9, pts.reduce((a, p) => a + p[0] * p[0], 0));
  sim('spring', {
    say: 'A spring with a weight on it, next to a graph of stretch against weight', h: 320, keep: true,
    ctl: [{ k: 'w', label: 'Weight on the spring', min: 0, max: 10, step: 1, v: 2, u: 'N' }, { k: 'm', label: 'Slope of your line', min: 0.2, max: 3, step: 0.05, v: 0.6, u: 'cm/N' }, { btn: 'Record a point', do: S => { const l = S.memo.p = S.memo.p || []; if (l.length < 24) l.push([S.p.w, clean(Math.max(0, S.p.w * 1.5 + 1.1 * noise(l.length + 1) * (S.p.w ? 1 : 0.2)))]); } }, { btn: 'Clear points', do: S => { S.memo.p = []; } }],
    draw(S, g) {
      const w = Math.min(150, g.W * 0.32), cx = w / 2 + 6, top = 26, len = 60 + S.p.w * 1.5 * 9, coils = 9, pts = [[cx, top]]; g.ground(top - 6, 8, w); g.rect(8, top - 12, w - 8, 8, 'soft', 'ink', 2, 2);
      for (let i = 0; i <= coils * 2; i++) pts.push([cx + (i % 2 ? 13 : -13), top + 8 + i / (coils * 2) * (len - 16)]); pts.push([cx, top + len]); g.path(pts, 'blue', 3);
      const s = 14 + S.p.w * 2.2; if (S.p.w) { g.rect(cx - s, top + len, 2 * s, 14 + S.p.w * 2, 'orange', 'ink', 4, 2); g.text(S.p.w + ' N', cx, top + len + 14 + S.p.w * 2 + 16, { hand: true }); }
      const P = g.plot(w + 6, 4, g.W - w - 10, g.H - 8, [0, 10, 2, 'weight (N)'], [0, 18, 3, 'stretch (cm)']), l = S.memo.p || [];
      const xe = Math.min(10, 18 / S.p.m); g.line(P.X(0), P.Y(0), P.X(xe), P.Y(S.p.m * xe), 'blue', 3); l.forEach(p => g.circ(P.X(p[0]), P.Y(p[1]), 5, 'orange', 'ink', 1.5));
    },
    read: S => { const l = S.memo.p || []; return [['Points recorded', String(l.length)], ['Your slope', q(S.p.m, 'cm/N')], ['Average miss', l.length ? r(l.reduce((a, p) => a + Math.abs(p[1] - S.p.m * p[0]), 0) / l.length, 'cm', 2) : 'no data yet']]; },
    goals: [
      { t: 'Record points at **five different** weights.', ok: S => new Set((S.memo.p || []).map(p => p[0])).size >= 5, why: 'Spread out, they show a pattern. Five points bunched together wouldn’t.' },
      { t: 'Record the **same weight three times**. Do you get the same stretch?', ok: S => { const c = {}; (S.memo.p || []).forEach(p => { if (p[0]) c[p[0]] = (c[p[0]] || 0) + 1; }); return Object.values(c).some(x => x >= 3); }, why: 'Not quite. Every measurement has a little scatter, so we repeat and average.' },
      { t: 'With at least five points, tilt the line until it fits **best**.', ok: S => { const l = S.memo.p || []; return new Set(l.map(p => p[0])).size >= 5 && near(S.p.m, best(l), 0.06); }, why: 'About as many points above the line as below. The slope says how stretchy the spring is: around 1.5 cm for each newton.' }
    ]
  });

  /* ---------- motion ---------- */
  const track = (g, y, lo, hi, step) => { const X = v => 24 + (v - lo) / (hi - lo) * (g.W - 48); g.line(X(lo), y, X(hi), y, 'ink', 3); for (let v = lo; v <= hi; v += step) { g.line(X(v), y, X(v), y + 7, 'ink', 1.5); g.text(G(v), X(v), y + 21, { z: 12, c: 'dim' }); } return X; };
  sim('cart-speed', {
    say: 'A cart rolling along a number line, with its position graph below', h: 330,
    ctl: [{ k: 'x0', label: 'Starts at', min: -10, max: 10, step: 1, v: -8, u: 'm' }, { k: 'v', label: 'Velocity', min: -5, max: 5, step: 0.5, v: 2, u: 'm/s' }, { btn: 'Turn around', do: S => { S.s.v = -S.s.v; } }],
    reset(S) { S.s = { x: S.p.x0, v: S.p.v, dist: 0, tr: [[0, S.p.x0]] }; },
    step(S, dt) { const s = S.s; s.x += s.v * dt; s.dist += Math.abs(s.v) * dt; if (S.t - s.tr[s.tr.length - 1][0] >= 0.05) s.tr.push([S.t, s.x]); if (Math.abs(s.x) >= 12 || S.t >= 10) { s.over = true; S.run = false; } },
    draw(S, g) {
      const s = S.s, y = 78, X = track(g, y, -12, 12, 4); s.tr.forEach((p, i) => { if (i % 20 === 0) g.fade(0.5, () => g.circ(X(p[1]), y - 40, 4, 'blue')); });
      cart(g, X(s.x), y, 'blue'); if (s.v) { const d = Math.sign(s.v); g.arr(X(s.x) + d * 25, y - 15, X(s.x) + d * 25 + s.v * 11, y - 15, 'green', 4); }
      const P = g.plot(4, 112, g.W - 8, g.H - 114, [0, 10, 2, 'time (s)'], [-12, 12, 6, 'position (m)']); g.path(s.tr.map(p => [P.X(p[0]), P.Y(p[1])]), 'blue', 3.5); g.circ(P.X(S.t), P.Y(s.x), 5, 'red');
    },
    read: S => [['Time', secs(S.t)], ['Position', q(clean(Number(S.s.x.toFixed(1))), 'm')], ['Distance', q(clean(Number(S.s.dist.toFixed(1))), 'm')], ['Displacement', q(clean(Number((S.s.x - S.p.x0).toFixed(1))), 'm')]],
    goals: [
      { t: 'Start at −10 m and reach +10 m in exactly **4 seconds**.', ok: S => S.p.x0 === -10 && near(S.s.x, 10, 0.1) && near(S.t, 4, 0.05), why: '20 m in 4 s is 5 m/s. Did you work it out, or did you try until it fit? Both count.' },
      { t: 'Have a **positive position** and a **negative velocity** at the same time.', ok: S => S.t > 0.2 && S.s.x > 0.5 && S.s.v < 0, why: 'Position says where you are. Velocity says which way you are going. They don’t have to agree.' },
      { t: 'Travel at least 10 m and end up **back where you started**.', ok: S => S.s.dist >= 10 && near(S.s.x, S.p.x0, 0.15), why: 'The distance kept adding up, but the displacement is zero. So the average velocity is zero too.' }
    ]
  });
  sim('cart-accel', {
    say: 'A cart that speeds up or slows down, with its velocity graph below', h: 330,
    ctl: [{ k: 'v0', label: 'Starting velocity', min: -8, max: 8, step: 0.5, v: 0, u: 'm/s' }, { k: 'a', label: 'Acceleration', min: -3, max: 3, step: 0.5, v: 1, u: 'm/s^2' }],
    reset(S) { S.s = { x: 0, v: S.p.v0, tr: [] }; },
    step(S) { const s = S.s; s.v = S.p.v0 + S.p.a * S.t; s.x = S.p.v0 * S.t + S.p.a * S.t * S.t / 2; if (S.t >= s.tr.length * 0.5) s.tr.push(s.x); if (Math.abs(s.x) >= 24 || S.t >= 10) { s.over = true; S.run = false; } },
    draw(S, g) {
      const s = S.s, y = 84, X = track(g, y, -24, 24, 8); s.tr.forEach(x => g.fade(0.55, () => g.circ(X(x), y - 46, 4, 'blue'))); cart(g, X(s.x), y, 'blue');
      if (Math.abs(s.v) > 0.05) { const d = Math.sign(s.v); g.arr(X(s.x) + d * 25, y - 15, X(s.x) + d * 25 + s.v * 8, y - 15, 'green', 4); } if (S.p.a) g.arr(X(s.x), y - 34, X(s.x) + S.p.a * 16, y - 34, 'red', 4);
      g.text('velocity', 10, 16, { a: 'left', c: 'green', hand: true }); g.text('acceleration', 74, 16, { a: 'left', c: 'red', hand: true });
      const P = g.plot(4, 114, g.W - 8, g.H - 116, [0, 10, 2, 'time (s)'], [-12, 12, 6, 'velocity (m/s)']), t = Math.max(S.t, 0.001), v = clamp(s.v, -12, 12); g.line(P.X(0), P.Y(S.p.v0), P.X(t), P.Y(v), 'green', 3.5); g.circ(P.X(t), P.Y(v), 5, 'red');
    },
    read: S => [['Time', secs(S.t)], ['Velocity', q(clean(Number(S.s.v.toFixed(1))), 'm/s')], ['Position', q(clean(Number(S.s.x.toFixed(1))), 'm')], ['Right now it is', Math.abs(S.s.v) < 0.05 ? 'stopped' : S.s.v * S.p.a > 0 ? 'speeding up' : S.p.a ? 'slowing down' : 'steady']],
    goals: [
      { t: 'Make the cart slow down, stop, and **come back**.', ok: S => S.p.v0 * S.s.v < 0 && Math.abs(S.s.v) > 0.5, why: 'The acceleration pointed against the velocity the whole time, even at the instant it stopped.' },
      { t: 'Make it **speed up while moving left**.', ok: S => S.t > 0.5 && S.s.v < -1 && S.p.a < 0, why: 'A negative acceleration isn’t always slowing down. It speeds you up when the velocity is negative too.' },
      { t: 'Make it stop for an instant at exactly **4 seconds**.', ok: S => S.p.v0 !== 0 && near(S.p.v0 + 4 * S.p.a, 0, 0.01) && S.t >= 4, why: 'It loses the same speed each second, so four seconds of acceleration has to equal the starting speed.' }
    ]
  });

  const goalsW = { A: [2, 1, 0, -1], B: [8, -2, 0, 2], C: [0, 0.5, 2, -1] }, walkPts = (x0, v) => { const p = [[0, x0]]; v.forEach((k, i) => p.push([(i + 1) * 3, p[i][1] + k * 3])); return p; };
  const at = (pts, t) => { const i = Math.min(2, Math.floor(t / 3)), a = pts[i], b = pts[i + 1]; return a[1] + (b[1] - a[1]) * (t - a[0]) / 3; };
  const walked = S => S.s.over && MO.clean(S.p.x0) === goalsW[S.p.w][0] && [1, 2, 3].every(i => S.p['v' + i] === goalsW[S.p.w][i]);
  sim('walker', {
    say: 'A person walking in front of a wall, with a target graph to match', h: 380, rate: 1.6,
    ctl: [{ k: 'w', label: 'Graph to match', v: 'A', opts: [['A', 'Graph A'], ['B', 'Graph B'], ['C', 'Graph C']] }, { k: 'x0', label: 'Start this far from the wall', min: 0, max: 10, step: 1, v: 5, u: 'm' }, { k: 'v1', label: 'Velocity, 0 to 3 s', min: -3, max: 3, step: 0.5, v: 0, u: 'm/s' }, { k: 'v2', label: 'Velocity, 3 to 6 s', min: -3, max: 3, step: 0.5, v: 0, u: 'm/s' }, { k: 'v3', label: 'Velocity, 6 to 9 s', min: -3, max: 3, step: 0.5, v: 0, u: 'm/s' }],
    step(S) { if (S.t >= 9) { S.t = 9; S.s.over = true; S.run = false; } },
    draw(S, g) {
      const mine = walkPts(S.p.x0, [S.p.v1, S.p.v2, S.p.v3]), x = at(mine, S.t), y = 74, X = track(g, y, 0, 12, 2), v = S.p['v' + (Math.min(2, Math.floor(S.t / 3)) + 1)], px = X(clamp(x, 0, 12)), k = S.run ? Math.sin(S.t * 9) * (v ? 9 : 0) : 5;
      g.rect(8, 14, 12, y - 14, 'soft', 'ink', 2, 2); g.circ(px, y - 46, 8, 'orange', 'ink', 2); g.line(px, y - 38, px, y - 18, 'ink', 3.5); g.line(px, y - 18, px - k, y - 2, 'ink', 3.5); g.line(px, y - 18, px + k, y - 2, 'ink', 3.5); g.line(px, y - 33, px + k, y - 22, 'ink', 3); g.line(px, y - 33, px - k, y - 22, 'ink', 3);
      const h1 = 170, P = g.plot(4, 104, g.W - 8, h1, [0, 9, 3, 'time (s)'], [0, 10, 5, 'distance from the wall (m)']), done = t => { const o = [[0, mine[0][1]]]; mine.slice(1).forEach(p => { if (p[0] <= t) o.push(p); }); o.push([t, at(mine, t)]); return o; };
      g.fade(0.9, () => g.path(walkPts(goalsW[S.p.w][0], goalsW[S.p.w].slice(1)).map(p => [P.X(p[0]), P.Y(p[1])]), 'hi', 11)); g.path(walkPts(goalsW[S.p.w][0], goalsW[S.p.w].slice(1)).map(p => [P.X(p[0]), P.Y(p[1])]), 'dim', 2, [6, 6]);
      g.path(done(S.t).map(p => [P.X(p[0]), P.Y(clamp(p[1], -0.5, 11))]), 'blue', 3.5); g.circ(P.X(S.t), P.Y(clamp(x, -0.5, 11)), 5, 'red');
      const Q = g.plot(4, 104 + h1, g.W - 8, g.H - 106 - h1, [0, 9, 3, ''], [-3, 3, 3, 'velocity (m/s)']); [S.p.v1, S.p.v2, S.p.v3].forEach((u, i) => g.line(Q.X(i * 3), Q.Y(u), Q.X(i * 3 + 3), Q.Y(u), 'green', 4));
    },
    read: S => { const m = walkPts(S.p.x0, [S.p.v1, S.p.v2, S.p.v3]); return [['Time', secs(S.t)], ['Distance from the wall', q(clean(Number(at(m, S.t).toFixed(1))), 'm')], ['Velocity', q(S.p['v' + (Math.min(2, Math.floor(S.t / 3)) + 1)], 'm/s')]]; },
    goals: [
      { t: 'Walk **Graph A**. Set the velocities first, then press Play.', ok: S => S.p.w === 'A' && walked(S), why: 'A slope going up is walking away. A flat piece is standing still. A slope going down is coming back.' },
      { t: 'Walk **Graph B**.', ok: S => S.p.w === 'B' && walked(S), why: 'Steeper means faster. The sign of the slope tells you which way.' },
      { t: 'Walk **Graph C**. It never stands still.', ok: S => S.p.w === 'C' && walked(S), why: 'Rise over run for each piece gives the velocity: 0.5, 2 and −1 m/s.' }
    ]
  });

  const planets = { earth: [9.8, 'Earth'], moon: [1.6, 'the Moon'], jup: [24.8, 'Jupiter'] };
  sim('drop', {
    say: 'A ball thrown up or down from a cliff, with a picture every half second', h: 340,
    ctl: [{ k: 'v0', label: 'Throw it (up is +)', min: -15, max: 20, step: 0.5, v: 0, u: 'm/s' }, { k: 'h', label: 'From this height', min: 0, max: 45, step: 1, v: 20, u: 'm' }, { k: 'w', label: 'Where', v: 'earth', opts: [['earth', 'Earth'], ['moon', 'Moon'], ['jup', 'Jupiter']] }],
    reset(S) { S.s = { y: S.p.h, v: S.p.v0, tr: [] }; },
    step(S) { const s = S.s, gg = planets[S.p.w][0]; s.v = S.p.v0 - gg * S.t; s.y = S.p.h + S.p.v0 * S.t - gg * S.t * S.t / 2; if (S.t >= s.tr.length * 0.5) s.tr.push([s.y, s.v]); if (s.y <= 0 && (s.v < 0 || S.p.v0 <= 0)) { const D = Math.sqrt(S.p.v0 ** 2 + 2 * gg * S.p.h); s.T = (S.p.v0 + D) / gg; s.v = -D; s.y = 0; s.over = true; S.run = false; (S.memo.l = S.memo.l || []).push([S.p.v0, S.p.h, S.p.w]); } },
    draw(S, g) {
      const s = S.s, gg = planets[S.p.w][0], top = Math.max(10, S.p.h + Math.max(0, S.p.v0) ** 2 / 2 / gg) * 1.12, base = g.H - 28, Y = y => base - y / top * (base - 16), x = g.W * 0.42, st = [1, 2, 5, 10, 20, 50].find(k => top / k <= 8) || 50;
      for (let v = 0; v <= top; v += st) { g.line(44, Y(v), g.W - 12, Y(v), 'line', 1); g.text(G(v), 38, Y(v) + 4, { a: 'right', z: 12, c: 'dim' }); } g.text('m', 38, 13, { a: 'right', z: 12, c: 'dim' });
      g.ground(base, 44, g.W - 8); if (S.p.h) g.rect(52, Y(S.p.h), x - 78, base - Y(S.p.h), 'soft', 'ink', 2, 2);
      s.tr.forEach(p => g.fade(0.4, () => g.circ(x, Y(p[0]), 7, 'orange'))); const y = Y(s.y) - 0; g.circ(x, y, 9, 'orange', 'ink', 2);
      const k = 3.4; if (Math.abs(s.v) > 0.3) { g.arr(x + 20, y, x + 20, Math.min(base, y - s.v * k), 'green', 4); g.text('v = ' + G(Number(s.v.toFixed(1))) + ' m/s', x + 32, Math.min(y + 5, base - 8), { c: 'green', hand: true, a: 'left' }); } else if (S.t > 0) g.text('v = 0', x + 26, y - 8, { c: 'green', hand: true, a: 'left' });
      const x2 = g.W - (g.W < 420 ? 74 : 110); g.arr(x2, 40, x2, 40 + Math.min(100, gg * 4), 'red', 4); g.text('a = ' + gg + ' m/s²', x2, 30, { c: 'red', hand: true });
      if (s.over) g.text(`landed after ${n(s.T)} s`, g.W / 2 + 20, base - 12, { hand: true, z: 16 });
    },
    read: S => [['Time', S.s.over ? r(S.s.T, 's') : secs(S.t)], ['Height', q(clean(Number(S.s.y.toFixed(1))), 'm')], ['Velocity', q(clean(Number(S.s.v.toFixed(1))), 'm/s')], ['Acceleration', q(-planets[S.p.w][0], 'm/s^2')]],
    goals: [
      { t: 'Throw it up, then **pause it at the very top**. What are its velocity and acceleration?', ok: S => !S.run && !S.s.over && S.t > 0.2 && S.p.v0 >= 4 && Math.abs(S.s.v) < 1.2, why: 'The velocity is zero for an instant. The acceleration never changed. If it were zero too, the ball would hang there.' },
      { t: 'On Earth, keep the ball in the air for **3.0 seconds**.', ok: S => S.s.over && S.p.w === 'earth' && near(S.s.T, 3, 0.06), why: 'Many pairs of height and speed work. From the ground you need about 14.7 m/s: half the time going up, half coming down.' },
      { t: 'From the same height, throw one ball up and one down at the **same speed**. Which lands faster?', ok: S => { const l = S.memo.l || [], z = l[l.length - 1]; return !!z && z[0] !== 0 && l.some(p => p[0] === -z[0] && p[1] === z[1] && p[2] === z[2]); }, why: 'They land at the same speed. The one thrown up comes back past you at the speed you threw it.' }
    ]
  });

  sim('launch', {
    say: 'A ball launched at an angle toward a target 30 meters away', h: 340,
    ctl: [{ k: 'v', label: 'Launch speed', min: 5, max: 30, step: 0.5, v: 15, u: 'm/s' }, { k: 'a', label: 'Launch angle', min: 0, max: 85, step: 1, v: 30, u: 'deg' }, { k: 'h', label: 'Launch height', min: 0, max: 20, step: 1, v: 0, u: 'm' }],
    pos(S, t) { return [S.p.v * cos(S.p.a) * t, S.p.h + S.p.v * sin(S.p.a) * t - T * t * t / 2]; },
    fly: S => { const u = S.p.v * sin(S.p.a); return (u + Math.sqrt(u * u + 2 * T * S.p.h)) / T; },
    step(S) { const F = this.fly(S); if (S.t >= F) { S.t = F; S.s.over = true; S.run = false; const l = S.memo.l = S.memo.l || []; l.push(Object.assign({ R: this.pos(S, F)[0] }, S.p)); if (l.length > 6) l.shift(); } },
    draw(S, g) {
      const F = this.fly(S), R = this.pos(S, F)[0], top = S.p.h + (S.p.v * sin(S.p.a)) ** 2 / 2 / T, old = S.memo.l || [], k = Math.min((g.W - 56) / Math.max(36, R * 1.05, ...old.slice(-2).map(o => o.R)), (g.H - 64) / Math.max(10, top * 1.08)), base = g.H - 30, X = x => 34 + x * k, Y = y => base - y * k;
      const arc = (p, end) => { const o = []; for (let i = 0; i <= 50; i++) { const t = end * i / 50; o.push([X(p.v * cos(p.a) * t), Y(p.h + p.v * sin(p.a) * t - T * t * t / 2)]); } return o; }, fl = p => { const u = p.v * sin(p.a); return (u + Math.sqrt(u * u + 2 * T * p.h)) / T; };
      g.ground(base, 0, g.W); if (S.p.h) g.rect(8, Y(S.p.h), 26, S.p.h * k, 'soft', 'ink', 2, 2); old.slice(-3).forEach(o => g.fade(0.35, () => g.path(arc(o, fl(o)), 'dim', 2, [3, 6])));
      const tx = X(30); [15, 10, 5].forEach((w, i) => g.rect(tx - w * Math.max(0.5, k / 10), base - 3, 2 * w * Math.max(0.5, k / 10), 7, i % 2 ? 'bg' : 'red', 'ink', 3, 1.5)); g.text('30 m', tx, base + 22, { hand: true, c: 'red' });
      g.path(arc(S.p, S.t), 'blue', 2.5); for (let t = 0; t <= S.t; t += 0.25) { const p = this.pos(S, t); g.circ(X(p[0]), Y(p[1]), 4, 'blue'); }
      const [x, y] = this.pos(S, S.t), vx = S.p.v * cos(S.p.a), vy = S.p.v * sin(S.p.a) - T * S.t, z = 2.6; g.circ(X(x), Y(y), 8, 'orange', 'ink', 2);
      if (!S.s.over) { g.arr(X(x), Y(y), X(x) + vx * z, Y(y), 'green', 3); g.arr(X(x), Y(y), X(x), Y(y) - vy * z, 'purple', 3); if (!S.t) g.arr(X(x), Y(y), X(x) + vx * 4, Y(y) - vy * 4, 'ink', 4); }
      g.text('sideways velocity', g.W - 10, 18, { a: 'right', c: 'green', hand: true }); g.text('up-and-down velocity', g.W - 10, 37, { a: 'right', c: 'purple', hand: true });
      if (S.s.over) g.text(near(x, 30, 1) ? 'Hit!' : `landed at ${n(x)} m`, clamp(X(x), 60, g.W - 70), base - 18, { hand: true, z: 17, c: near(x, 30, 1) ? 'green' : 'ink' });
    },
    read: S => { const [x, y] = MO.sims.launch.pos(S, S.t); return [['Time', secs(S.t)], ['Sideways', q(clean(Number(x.toFixed(1))), 'm')], ['Height', q(clean(Number(Math.max(0, y).toFixed(1))), 'm')], ['Sideways velocity', r(S.p.v * cos(S.p.a), 'm/s')], ['Up-down velocity', r(clean(Number((S.p.v * sin(S.p.a) - T * S.t).toFixed(1))), 'm/s')]]; },
    goals: [
      { t: 'Hit the **target** at 30 m.', ok: S => S.s.over && near(MO.sims.launch.pos(S, S.t)[0], 30, 1), why: 'Watch the green arrow: the sideways velocity never changes. Only the purple one does.' },
      { t: 'Hit it again with a **very different angle** but the same speed.', ok: S => { const l = (S.memo.l || []).filter(o => near(o.R, 30, 1)); return l.some(a => l.some(b => a.v === b.v && a.h === b.h && Math.abs(a.a - b.a) >= 8)); }, why: 'From the ground, two angles that add to 90° land in the same place. One is quick and flat, the other slow and high.' },
      { t: 'From the ground at **20 m/s**, find the angle that goes **farthest**.', ok: S => S.s.over && S.p.v === 20 && S.p.h === 0 && near(S.p.a, 45, 1), why: '45° is the best trade between staying up and moving forward. From a cliff, the best angle is lower.' }
    ]
  });

  /* ---------- forces ---------- */
  sim('vectors', {
    say: 'Two arrows on a grid, placed tip to tail, with their sum', h: w => Math.min(380, Math.max(300, w * 0.62)), keep: true,
    ctl: [{ k: 'A', label: 'Size of A', min: 0, max: 10, step: 0.5, v: 5 }, { k: 'a', label: 'Direction of A', min: 0, max: 359, step: 1, v: 20, u: 'deg' }, { k: 'B', label: 'Size of B', min: 0, max: 10, step: 0.5, v: 4 }, { k: 'b', label: 'Direction of B', min: 0, max: 359, step: 1, v: 100, u: 'deg' }],
    geo(S, g) { const k = Math.min(g.W / 24, g.H / 20), ox = g.W / 2, oy = g.H / 2, A = [ox + S.p.A * cos(S.p.a) * k, oy - S.p.A * sin(S.p.a) * k]; return { k, ox, oy, A, R: [A[0] + S.p.B * cos(S.p.b) * k, A[1] - S.p.B * sin(S.p.b) * k] }; },
    down(S, x, y, g) { const o = this.geo(S, g), dA = Math.hypot(x - o.A[0], y - o.A[1]), dB = Math.hypot(x - o.R[0], y - o.R[1]); S.memo.h = Math.min(dA, dB) > 30 ? null : dB <= dA ? 'b' : 'a'; return !!S.memo.h; },
    move(S, x, y, g) { const o = this.geo(S, g), h = S.memo.h, [fx, fy] = h === 'a' ? [o.ox, o.oy] : o.A, dx = (x - fx) / o.k, dy = (fy - y) / o.k; S.p[h.toUpperCase()] = Math.min(10, Math.round(Math.hypot(dx, dy) * 2) / 2); S.p[h] = (Math.round(MO.deg(Math.atan2(dy, dx))) + 360) % 360; },
    draw(S, g) {
      const o = this.geo(S, g); for (let x = o.ox % o.k; x < g.W; x += o.k) g.line(x, 0, x, g.H, 'line', 1); for (let y = o.oy % o.k; y < g.H; y += o.k) g.line(0, y, g.W, y, 'line', 1); g.line(0, o.oy, g.W, o.oy, 'dim', 1.5); g.line(o.ox, 0, o.ox, g.H, 'dim', 1.5);
      const mid = (p, z) => [(p[0] + z[0]) / 2, (p[1] + z[1]) / 2]; g.arr(o.ox, o.oy, o.A[0], o.A[1], 'blue', 5); g.arr(o.A[0], o.A[1], o.R[0], o.R[1], 'red', 5); const R = Math.hypot(o.R[0] - o.ox, o.R[1] - o.oy); if (R > 6) g.arr(o.ox, o.oy, o.R[0], o.R[1], 'green', 6);
      const mA = mid([o.ox, o.oy], o.A), mB = mid(o.A, o.R), mR = mid([o.ox, o.oy], o.R); if (S.p.A) g.text('A', mA[0], mA[1] + 20, { c: 'blue', hand: true, z: 20, b: true }); if (S.p.B) g.text('B', mB[0] + 16, mB[1], { c: 'red', hand: true, z: 20, b: true }); if (R > 30) g.text('A + B', mR[0] - 26, mR[1] - 6, { c: 'green', hand: true, z: 18, b: true });
      g.circ(o.A[0], o.A[1], 5, 'blue', 'bg', 2); g.circ(o.R[0], o.R[1], 5, 'red', 'bg', 2); g.text('drag the tips', 10, g.H - 10, { a: 'left', c: 'dim', hand: true });
    },
    sum: S => [S.p.A * cos(S.p.a) + S.p.B * cos(S.p.b), S.p.A * sin(S.p.a) + S.p.B * sin(S.p.b)],
    read: S => { const [x, y] = MO.sims.vectors.sum(S), R = Math.hypot(x, y); return [['x of the sum', n(clean(Number(x.toFixed(2))))], ['y of the sum', n(clean(Number(y.toFixed(2))))], ['Size of A + B', R < 0.005 ? '0' : n(R)], ['Direction', R < 0.05 ? 'none' : Math.round((MO.deg(Math.atan2(y, x)) + 360) % 360) + '°']]; },
    goals: [
      { t: 'With A = 6 and B = 8, make the sum exactly **10**.', ok: S => S.p.A === 6 && S.p.B === 8 && near(Math.hypot(...MO.sims.vectors.sum(S)), 10, 0.16), why: 'You need a right angle, so it’s a 6–8–10 triangle. At other angles the sum can be anything from 2 to 14.' },
      { t: 'Make A and B **cancel out**. Neither one can be zero.', ok: S => S.p.A >= 2 && S.p.B >= 2 && Math.hypot(...MO.sims.vectors.sum(S)) < 0.3, why: 'Same size, opposite directions. That is what balanced forces look like.' },
      { t: 'Make the sum point **straight up** when neither arrow does.', ok: S => { const [x, y] = MO.sims.vectors.sum(S); return y > 1 && Math.abs(x) < 0.25 && Math.abs(S.p.A * cos(S.p.a)) > 1; }, why: 'The sideways parts have to cancel. Whatever is left is up and down.' }
    ]
  });

  sim('push', {
    say: 'A box on a floor with pushes from both sides', h: 270, keep: true,
    ctl: [{ k: 'R', label: 'Push to the right', min: 0, max: 40, step: 1, v: 20, u: 'N' }, { k: 'L', label: 'Push to the left', min: 0, max: 40, step: 1, v: 0, u: 'N' }, { k: 'm', label: 'Mass of the box', min: 2, max: 20, step: 1, v: 5, u: 'kg' }, { k: 'f', label: 'Most friction can push', min: 0, max: 20, step: 1, v: 0, u: 'N' }],
    reset(S) { S.s = { x: 0, v: 0, zero: 0 }; },
    net(S) { const p = S.p.R - S.p.L, v = S.s.v || 0; const fr = Math.abs(v) > 0.02 ? -Math.sign(v) * S.p.f : Math.abs(p) <= S.p.f ? -p : -Math.sign(p) * S.p.f; return { p, fr, net: p + fr }; },
    step(S, dt) { const s = S.s, o = this.net(S), v = s.v + o.net / S.p.m * dt; s.v = s.v * v < 0 && Math.abs(o.p) <= S.p.f ? 0 : clamp(v, -30, 30); s.x += s.v * dt; s.zero = Math.abs(o.net) < 1e-6 && Math.abs(s.v) > 1 ? s.zero + dt : 0; },
    draw(S, g) {
      const s = S.s, o = this.net(S), y = g.H - 62, cx = g.W / 2, w = 44 + S.p.m * 2.4, h = 34 + S.p.m * 2.2, k = 2.4, px = s.x * 22; g.ground(y, 0, g.W, px); for (let i = -1; i < g.W / 110 + 1; i++) { const x = i * 110 - ((px % 110) + 110) % 110 + 55; g.line(x, y + 18, x, y + 26, 'dim', 2); g.text(G(Math.round((i * 110 + 55 - cx + px - (((px % 110) + 110) % 110)) / 22)), x, y + 42, { z: 12, c: 'dim' }); }
      g.rect(cx - w / 2, y - h, w, h, 'soft', 'ink', 5); g.text(S.p.m + ' kg', cx, y - h / 2 + 5, { hand: true, z: 16, on: 'soft' });
      const my = y - h / 2; if (S.p.R) g.arr(cx - w / 2 - S.p.R * k - 4, my, cx - w / 2 - 4, my, 'blue', 5); if (S.p.R) g.text(S.p.R + ' N', cx - w / 2 - S.p.R * k / 2 - 8, my - 12, { c: 'blue', hand: true }); if (S.p.L) { g.arr(cx + w / 2 + S.p.L * k + 4, my, cx + w / 2 + 4, my, 'red', 5); g.text(S.p.L + ' N', cx + w / 2 + S.p.L * k / 2 + 8, my - 12, { c: 'red', hand: true }); }
      if (Math.abs(o.fr) > 0.01) { const d = Math.sign(o.fr); g.arr(cx + d * w / 2, y - 6, cx + d * (w / 2 + Math.abs(o.fr) * k), y - 6, 'orange', 4); g.text('friction', cx + d * (w / 2 + 34), y - 14, { c: 'orange', hand: true }); }
      g.text('net force', cx, 20, { hand: true, c: 'purple' }); if (Math.abs(o.net) > 0.01) g.arr(cx, 34, cx + o.net * k, 34, 'purple', 5); else g.text('zero', cx, 40, { c: 'purple', hand: true });
      if (Math.abs(s.v) > 0.05) { g.arr(cx, y - h - 14, cx + clamp(s.v * 9, -cx + 60, cx - 60), y - h - 14, 'green', 4); g.text('velocity', cx, y - h - 24, { c: 'green', hand: true }); }
    },
    read: S => { const o = MO.sims.push.net(S); return [['Net force', q(clean(o.net), 'N')], ['Acceleration', r(o.net / S.p.m, 'm/s^2')], ['Velocity', q(clean(Number(S.s.v.toFixed(1))), 'm/s')]]; },
    goals: [
      { t: 'Make it accelerate at **2.0 m/s²** to the right.', ok: S => near(MO.sims.push.net(S).net / S.p.m, 2, 0.02), why: 'Net force has to be twice the mass. There are lots of ways, and doubling both keeps it the same.' },
      { t: 'Get it moving, then make the **net force zero** without stopping it. What happens?', ok: S => S.s.zero >= 1, why: 'It keeps going at the same speed. You don’t need a force to keep moving, only to change how you move.' },
      { t: 'Make it **slow down** while it’s still moving right.', ok: S => S.s.v > 0.5 && MO.sims.push.net(S).net < 0, why: 'The net force points left while the box moves right. Force follows the change, not the motion.' }
    ]
  });

  const surf = { ice: [0.1, 0.05, 'ice'], wood: [0.5, 0.35, 'wood'], rub: [0.9, 0.7, 'rubber'] };
  sim('ramp', {
    say: 'A block on a ramp with its forces drawn', h: 320,
    ctl: [{ k: 'a', label: 'Ramp angle', min: 0, max: 50, step: 1, v: 12, u: 'deg' }, { k: 'm', label: 'Mass of the block', min: 1, max: 20, step: 1, v: 5, u: 'kg' }, { k: 's', label: 'Surface', v: 'wood', opts: [['ice', 'Ice'], ['wood', 'Wood'], ['rub', 'Rubber']] }],
    now(S) { const [ms, mk] = surf[S.p.s], N = S.p.m * T * cos(S.p.a), pull = S.p.m * T * sin(S.p.a), stick = pull <= ms * N + 1e-9, f = stick ? pull : mk * N; return { N, pull, stick, f, a: stick ? 0 : (pull - f) / S.p.m, max: ms * N }; },
    reset(S) { S.s = { d: 0, v: 0 }; },
    step(S, dt) { const o = this.now(S), s = S.s; s.v += o.a * dt; s.d += s.v * dt; if (o.stick && S.t > 1.2) { const k = S.p.s + S.p.a; S.memo.seen = S.memo.seen || {}; (S.memo.seen[k] = S.memo.seen[k] || new Set()).add(S.p.m); s.over = true; S.run = false; } if (s.d >= 5) { s.d = 5; s.over = true; S.run = false; } },
    draw(S, g) {
      const o = this.now(S), a = MO.rad(S.p.a), base = g.H - 34, len = Math.min((g.W - 70) / Math.cos(a), (g.H - 90) / Math.max(Math.sin(a), 0.01), g.W - 70), x0 = 30, xt = x0 + len * Math.cos(a), yt = base - len * Math.sin(a);
      g.ground(base, 0, g.W); g.poly([[x0, base], [xt, base], [xt, yt]], 'soft', 'ink'); if (S.p.a) { g.arc(x0, base, 44, -a, 0, 'dim', 2); g.text(S.p.a + '°', x0 + 62, base - 8, { hand: true, on: 'soft' }); }
      const u = [Math.cos(a), -Math.sin(a)], nn = [-Math.sin(a), -Math.cos(a)], s = 22 + S.p.m * 0.9, along = len * 0.78 - S.s.d / 5 * len * 0.62, P = (p, t) => [x0 + u[0] * (along + p) + nn[0] * t, base + u[1] * (along + p) + nn[1] * t];
      g.poly([P(-s, 0), P(s, 0), P(s, s * 1.3), P(-s, s * 1.3)], 'blue', 'ink'); const c = P(0, s * 0.65), k = 84 / (S.p.m * T), v = (d, F, col, lab, side) => g.arr(c[0], c[1], c[0] + d[0] * F * k, c[1] + d[1] * F * k, col, 4, lab, side);
      v([0, 1], S.p.m * T, 'red', 'gravity'); v(nn, o.N, 'green', 'normal'); if (o.f > 0.01) v(u, o.f, 'orange', 'friction'); g.circ(c[0], c[1], 4, 'ink');
      g.text(o.stick ? 'It holds' : 'It slides', 12, 24, { a: 'left', hand: true, z: 19, c: o.stick ? 'green' : 'red' });
    },
    read: S => { const o = MO.sims.ramp.now(S); return [['Pull down the ramp', r(o.pull, 'N')], ['Friction now', r(o.f, 'N')], ['Most friction can hold', r(o.max, 'N')], ['Acceleration', r(o.a, 'm/s^2')]]; },
    goals: [
      { t: 'On **wood**, find the steepest angle where the block still **holds**. Press Play to test it.', ok: S => S.p.s === 'wood' && S.p.a === 26 && S.s.over && S.s.d === 0, why: '26° holds and 27° slips. That happens where tan θ equals the friction number, 0.5.' },
      { t: 'Stay at that angle and test a **different mass**. Does a heavier block slip?', ok: S => ((S.memo.seen || {}).wood26 || new Set()).size >= 2, why: 'It makes no difference. More mass means more pull down the ramp, but also more grip, by the same factor.' },
      { t: 'Make the block slide with an acceleration above **5 m/s²**.', ok: S => MO.sims.ramp.now(S).a > 5 && S.s.v > 0.5, why: 'Steep and slippery. Even with no friction at all it could never beat 9.8 × sin θ.' }
    ]
  });

  sim('orbit', {
    say: 'A ball swung in a circle on a string, seen from above', h: 340, keep: true, auto: true,
    ctl: [{ k: 'v', label: 'Speed', min: 1, max: 10, step: 0.5, v: 4, u: 'm/s' }, { k: 'r', label: 'Length of the string', min: 0.5, max: 3, step: 0.5, v: 2, u: 'm' }, { k: 'm', label: 'Mass of the ball', min: 0.5, max: 5, step: 0.5, v: 1, u: 'kg' }, { btn: 'Cut the string', do: S => { if (!S.s.cut) { const a = S.s.a; S.s.cut = { x: S.p.r * Math.cos(a), y: S.p.r * Math.sin(a), vx: -S.p.v * Math.sin(a), vy: S.p.v * Math.cos(a), t: 0, x0: S.p.r * Math.cos(a), y0: S.p.r * Math.sin(a) }; S.run = true; } } }],
    reset(S) { S.s = { a: 0.6 }; },
    step(S, dt) { const s = S.s; if (s.cut) { s.cut.t += dt; s.cut.x += s.cut.vx * dt; s.cut.y += s.cut.vy * dt; if (s.cut.t > 2.5) { s.cut = null; } } else s.a += S.p.v / S.p.r * dt; },
    draw(S, g) {
      const s = S.s, k = (g.H / 2 - 28) / 3, cx = g.W / 2, cy = g.H / 2, F = S.p.m * S.p.v ** 2 / S.p.r; g.arc(cx, cy, S.p.r * k, 0, 6.2832, 'line', 2.5, [5, 7]); g.circ(cx, cy, 6, 'ink');
      const x = s.cut ? s.cut.x : S.p.r * Math.cos(s.a), y = s.cut ? s.cut.y : S.p.r * Math.sin(s.a), X = cx + x * k, Y = cy - y * k, R = 9 + S.p.m * 2.2; if (!s.cut) g.line(cx, cy, X, Y, 'ink', 2); else g.line(cx + s.cut.x0 * k, cy - s.cut.y0 * k, X, Y, 'dim', 2, [4, 6]);
      const vx = s.cut ? s.cut.vx : -S.p.v * Math.sin(s.a), vy = s.cut ? s.cut.vy : S.p.v * Math.cos(s.a), z = 10; if (!s.cut) { const L = Math.min(S.p.r * k - 8, 16 + F * 1.1); g.arr(X, Y, X - Math.cos(s.a) * L, Y + Math.sin(s.a) * L, 'red', 5); } g.arr(X, Y, X + vx * z, Y - vy * z, 'green', 4); g.circ(X, Y, R, 'orange', 'ink', 2);
      g.text('velocity', 10, 20, { a: 'left', c: 'green', hand: true }); g.text('pull of the string', 10, 38, { a: 'left', c: 'red', hand: true });
    },
    read: S => [['Pull of the string', S.s.cut ? '0 N' : r(S.p.m * S.p.v ** 2 / S.p.r, 'N')], ['Acceleration, inward', S.s.cut ? '0' : r(S.p.v ** 2 / S.p.r, 'm/s^2')], ['Time for one lap', r(2 * Math.PI * S.p.r / S.p.v, 's')]],
    goals: [
      { t: 'Predict where the ball will go. Then **cut the string**.', ok: S => !!S.s.cut && S.s.cut.t > 0.35, why: 'It leaves in a straight line along its velocity, not outward. There was never an outward push on it.' },
      { t: 'Make the pull **4 times** as big as at the start (8 N) by changing only the **speed**.', ok: S => S.only('v') && S.p.v === 8, why: 'Double the speed, four times the pull. That is the square in v²/r.' },
      { t: 'Keep the speed at 4 m/s and make the acceleration **bigger than gravity’s**, 9.8 m/s².', ok: S => S.p.v === 4 && 16 / S.p.r > 9.8, why: 'A tighter circle turns the velocity more quickly, so it takes more acceleration.' }
    ]
  });

  sim('gravity', {
    say: 'Two planets pulling on each other', h: 260, keep: true,
    ctl: [{ k: 'm1', label: 'Mass of the first planet', min: 1, max: 10, step: 1, v: 4, u: 'Earths' }, { k: 'm2', label: 'Mass of the second planet', min: 1, max: 10, step: 1, v: 2, u: 'Earths' }, { k: 'd', label: 'Distance between centers', min: 1, max: 10, step: 0.5, v: 4, u: 'units' }],
    F: S => (S.p.m1 * S.p.m2 / S.p.d ** 2) / 0.5,
    draw(S, g) {
      const k = (g.W - 130) / 10, cx = g.W / 2, y = 130, x1 = cx - S.p.d * k / 2, x2 = cx + S.p.d * k / 2, R = m => 8 + 9 * Math.cbrt(m), F = this.F(S), L = clamp(20 * Math.sqrt(F) * 1.3, 7, Math.max(16, (x2 - x1) / 2 - 4)); for (let i = 0; i < 40; i++) g.fade(0.5, () => g.circ((i * 97.3) % g.W, (i * 53.7) % g.H, 1.2, 'dim'));
      g.circ(x1, y, R(S.p.m1), 'blue', 'ink'); g.circ(x2, y, R(S.p.m2), 'orange', 'ink'); g.arr(x1, y, x1 + L, y, 'red', 5); g.arr(x2, y, x2 - L, y, 'red', 5);
      g.line(x1, y + 52, x2, y + 52, 'dim', 2); g.line(x1, y + 46, x1, y + 58, 'dim', 2); g.line(x2, y + 46, x2, y + 58, 'dim', 2); g.text(G(S.p.d) + ' units', cx, y + 74, { hand: true }); g.text(`pull on each: ${n(F)} × the start`, cx, 30, { hand: true, c: 'red', z: 17 });
    },
    read: S => { const F = MO.sims.gravity.F(S); return [['Pull on the first', n(F) + ' × start'], ['Pull on the second', n(F) + ' × start'], ['Acceleration, first', n(F / S.p.m1 * 4) + ' × start'], ['Acceleration, second', n(F / S.p.m2 * 2) + ' × start']]; },
    goals: [
      { t: 'Make one planet at least **5 times** as heavy as the other. Which one pulls harder?', ok: S => Math.max(S.p.m1, S.p.m2) / Math.min(S.p.m1, S.p.m2) >= 5, why: 'Neither. The two pulls are always the same size. The light one just accelerates more.' },
      { t: 'Cut the pull to **one quarter** by changing only the distance.', ok: S => S.only('d') && S.p.d === 8, why: 'Twice as far means a quarter of the pull. That is the inverse square.' },
      { t: 'Make the pull exactly **8 times** as strong as at the start.', ok: S => near(MO.sims.gravity.F(S), 8, 0.05), why: 'Halving the distance gives 4 times, and doubling one mass gives 2 more. There are other ways.' }
    ]
  });
})(typeof window !== 'undefined' ? window : globalThis);

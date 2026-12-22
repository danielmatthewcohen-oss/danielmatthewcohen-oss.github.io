/* Momentum simulations: algebra, lines, quadratics and functions. */
(function (root) {
  'use strict';
  const MO = root.MO, { sim, g: G, clean } = MO, near = (a, b, t) => Math.abs(a - b) <= t + 1e-9, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  // a short decimal, for the canvas and the readouts
  const N = (x, d = 2) => G(clean(Number(x.toFixed(d))) || 0), money = x => (x < 0 ? '−' : '') + '$' + Math.abs(x).toFixed(2);
  const big = x => (x >= 1e6 ? x.toExponential(2).replace(/e\+?(\d+)/, (_, e) => ' × 10' + MO.sup(e)) : N(x, x < 1 ? 4 : 0));
  // “+ 3” or “− 3”, for writing a rule on the canvas
  const plus = (v, tail = '') => (v ? ` ${v < 0 ? '−' : '+'} ${tail && Math.abs(v) === 1 ? '' : N(Math.abs(v))}${tail}` : ''), lead = (v, tail) => (v === 1 ? '' : v === -1 ? '−' : N(v)) + tail;
  const vert = (h, x = 'x') => (h ? `(${x} ${h < 0 ? '+' : '−'} ${N(Math.abs(h))})` : x);

  /* A grid with its axes. The same scale both ways unless `free`; the grid fills the whole box. Gives back X, Y and their opposites. */
  const grid = (g, xr, yr, o = {}) => {
    const bx = o.x || 0, by = o.y || 0, w = o.w || g.W, h = o.h || g.H, m = o.free ? 22 : 8, kx0 = (w - 2 * m) / (xr[1] - xr[0]), ky0 = (h - 2 * m) / (yr[1] - yr[0]), kx = o.free ? kx0 : Math.min(kx0, ky0), ky = o.free ? ky0 : kx;
    const cx = bx + w / 2, cy = by + h / 2, mx = (xr[0] + xr[1]) / 2, my = (yr[0] + yr[1]) / 2, X = v => cx + (v - mx) * kx, Y = v => cy - (v - my) * ky, x = p => mx + (p - cx) / kx, y = p => my - (p - cy) / ky;
    const sx = o.sx || 1, sy = o.sy || 1, lx = o.lx || sx * (kx * sx < 26 ? 2 : 1), ly = o.ly || sy * (ky * sy < 20 ? 2 : 1), L = x(bx), R = x(bx + w), B = y(by + h), T = y(by), ax = clamp(Y(0), by + 1, by + h - 1), ay = clamp(X(0), bx + 1, bx + w - 1);
    for (let v = Math.ceil(L / sx) * sx; v <= R; v += sx) g.line(X(v), by, X(v), by + h, 'line', 1);
    for (let v = Math.ceil(B / sy) * sy; v <= T; v += sy) g.line(bx, Y(v), bx + w, Y(v), 'line', 1);
    g.line(bx, ax, bx + w, ax, 'ink', 1.8); g.line(ay, by, ay, by + h, 'ink', 1.8);
    for (let v = Math.ceil(L / lx) * lx; v <= R; v += lx) { v = clean(v); if (v && X(v) > bx + 12 && X(v) < bx + w - 12) g.text(N(v), X(v), ax + 16 > by + h ? ax - 6 : ax + 16, { z: 12, c: 'dim' }); }
    for (let v = Math.ceil(B / ly) * ly; v <= T; v += ly) { v = clean(v); if (v && Y(v) > by + 12 && Y(v) < by + h - 8) g.text(N(v), ay - 6 < bx + 24 ? ay + 7 : ay - 6, Y(v) + 4, { z: 12, c: 'dim', a: ay - 6 < bx + 24 ? 'left' : 'right' }); }
    return { X, Y, x, y, kx, ky, L, R, B, T, bx, by, w, h };
  };
  // the graph of a rule, kept inside the grid's box
  const curve = (g, A, f, c = 'blue', w = 3.5, a = A.L, b = A.R, dash) => {
    const c2 = g.ctx; c2.save(); c2.beginPath(); c2.rect(A.bx, A.by, A.w, A.h); c2.clip(); let run = []; const n = 240, end = () => { if (run.length > 1) g.path(run, c, w, dash); run = []; };
    for (let i = 0; i <= n; i++) { const v = a + (b - a) * i / n, y = f(v), py = isFinite(y) ? A.Y(y) : NaN; if (!isFinite(py) || py < A.by - 4000 || py > A.by + A.h + 4000) end(); else run.push([A.X(v), py]); }
    end(); c2.restore();
  };
  const dot = (g, A, x, y, c = 'red', r = 7) => { if (x >= A.L && x <= A.R && y >= A.B - 0.01 && y <= A.T + 0.01) g.circ(A.X(x), A.Y(y), r, c, 'bg', 2); };
  // a white strip along the top that a rule is written on
  const banner = (g, s, c = 'ink', y = 24) => g.text(s, g.W / 2, y, { hand: true, b: true, z: g.W < 420 ? 18 : 22, c });
  MO.simtools = { N, money, big, plus, lead, vert, grid, curve, dot, banner, near, clamp };

  /* ---------- algebra ---------- */
  sim('tiles', {
    say: 'A rectangle cut into x tiles and unit tiles, with its area written two ways', h: 290, keep: true,
    ctl: [{ k: 'a', label: 'Rows', min: 1, max: 5, step: 1, v: 2 }, { k: 'b', label: 'Unit tiles in each row', min: 0, max: 6, step: 1, v: 3 }, { k: 'x', label: 'Length of an x tile', min: 1, max: 8, step: 0.5, v: 5 }],
    draw(S, g) {
      const { a, b, x } = S.p, k = Math.min((g.W - 60) / (x + b), (g.H - 110) / a, 46), w = (x + b) * k, h = a * k, L = (g.W - w) / 2 + 8, T = 64 + (g.H - 110 - h) / 2;
      for (let r = 0; r < a; r++) { g.rect(L, T + r * k, x * k, k, 'blue', 'bg', 5, 3); g.text('x', L + x * k / 2, T + r * k + k / 2 + 6, { c: 'bg', hand: true, b: true, z: Math.min(20, k * 0.6), halo: false }); for (let i = 0; i < b; i++) { g.rect(L + (x + i) * k, T + r * k, k, k, 'orange', 'bg', 5, 3); g.text('1', L + (x + i + 0.5) * k, T + (r + 0.5) * k + 5, { c: 'bg', z: Math.min(15, k * 0.5), halo: false }); } }
      g.text(b ? `x + ${b}` : 'x', L + w / 2, T - 9, { hand: true, z: 17 }); g.text(String(a), L - 12, T + h / 2 + 6, { hand: true, z: 17, a: 'right' });
      banner(g, `${a === 1 ? '' : a}(x${b ? ' + ' + b : ''}) = ${lead(a, 'x')}${plus(a * b)}`); g.text(`With x = ${N(x)}: area ${N(a * (x + b))}`, g.W / 2, g.H - 12, { c: 'dim', z: 15 });
    },
    read: S => { const { a, b, x } = S.p; return [['Whole rectangle', N(a * (x + b))], ['Blue part', `${N(a * x)}`], ['Orange part', `${a * b}`], [`If you forget the ${b || 'second part'}`, `${a === 1 ? '' : a}x + ${b} = ${N(a * x + b)}`]]; },
    goals: [
      { t: 'Build a rectangle with an area of $3x + 12$.', ok: S => S.p.a === 3 && S.p.b === 4, why: '3 rows of $x + 4$. The 3 multiplies both parts, so $3(x + 4) = 3x + 12$.' },
      { t: 'Use 5 rows, and make the area exactly **40**.', ok: S => S.p.a === 5 && near(5 * (S.p.x + S.p.b), 40, 0.01), why: 'Each row has to be 8 long. You just solved $5(x + b) = 40$ by sharing the 40 between 5 rows.' },
      { t: 'The common slip is to write $a(x + b)$ as $ax + b$. With some orange tiles in every row, find when that slip gives the **right** answer.', ok: S => S.p.a === 1 && S.p.b > 0, why: 'Only with one row. With two or more, the slip leaves out orange tiles.' }
    ]
  });

  const puzzles = { one: { L: [3, 2], R: [0, 14], x: 4 }, two: { L: [4, 1], R: [2, 11], x: 5 }, three: { L: [5, 3], R: [2, 9], x: 2 } };
  sim('scales', {
    say: 'A balance scale with bags that all hold the same hidden number of blocks', h: 310, keep: true,
    ctl: [{ k: 'w', label: 'Puzzle', v: 'one', opts: [['one', '3x + 2 = 14'], ['two', '4x + 1 = 2x + 11'], ['three', '5x + 3 = 2x + 9']] },
      { btn: 'Take a block off the left', do: S => S.d.take(S, 'L', 1) }, { btn: 'Take a block off the right', do: S => S.d.take(S, 'R', 1) }, { btn: 'Take a bag off the left', do: S => S.d.take(S, 'L', 0) }, { btn: 'Take a bag off the right', do: S => S.d.take(S, 'R', 0) }, { btn: 'Share it out', do: S => S.d.share(S) }],
    onset(S) { S.reset(); },
    reset(S) { const p = puzzles[S.p.w]; S.s = { L: p.L.slice(), R: p.R.slice(), x: p.x, tip: false, say: '' }; },
    weigh: S => { const { L, R, x } = S.s; return L[0] * x + L[1] - R[0] * x - R[1]; },
    take(S, side, i) { const s = S.s; if (!s[side][i]) { s.say = `There are no ${i ? 'blocks' : 'bags'} left on that side.`; return; } s[side][i]--; s.say = ''; if (this.weigh(S)) s.tip = true; },
    share(S) { const { L, R } = S.s, s = S.s; if (this.weigh(S)) { s.say = 'Make it level first.'; return; } if (L[1] || R[0] || !L[0]) { s.say = 'Get only bags on the left and only blocks on the right.'; return; } s.R[1] /= L[0]; s.L[0] = 1; s.say = ''; },
    draw(S, g) {
      const d = this.weigh(S), t = clamp(-d * 0.05, -0.2, 0.2), cx = g.W / 2, py = 96, arm = Math.min(g.W * 0.27, 190), base = g.H - 34, pw = Math.min(arm * 0.86, 150), { L, R } = S.s;
      const side = s => (s[0] ? lead(s[0], 'x') : '') + (s[1] ? (s[0] ? ' + ' : '') + s[1] : s[0] ? '' : '0');
      banner(g, `${side(L)} ${d ? (d > 0 ? '>' : '<') : '='} ${side(R)}`, d ? 'red' : 'ink', 28); g.poly([[cx - 34, base], [cx + 34, base], [cx, py + 4]], 'soft', 'ink', 2.5); g.ground(base, cx - arm - 60, cx + arm + 60);
      const end = q => [cx + q * arm * Math.cos(t), py - q * arm * Math.sin(t)]; g.line(...end(-1.08), ...end(1.08), 'ink', 6); g.circ(cx, py, 7, 'red', 'bg', 2);
      [[-1, L], [1, R]].forEach(([q, s]) => {
        const [x, y] = end(q), P = y + 92, bw = Math.min(30, pw / Math.max(3.2, Math.min(5, s[0] || 1)) - 3), kk = 13; g.line(x, y, x - pw / 2, P, 'dim', 1.8); g.line(x, y, x + pw / 2, P, 'dim', 1.8);
        const cols = Math.max(3, Math.floor((pw - 6) / kk)), rows = Math.ceil(s[1] / cols); for (let i = 0; i < s[1]; i++) g.rect(x - Math.min(cols, s[1]) * kk / 2 + (i % cols) * kk + 1, P - 14 - Math.floor(i / cols) * kk, kk - 2, kk - 2, 'orange', null, 3);
        const y0 = P - 3 - rows * kk; for (let i = 0; i < s[0]; i++) { const X = x - s[0] * (bw + 3) / 2 + i * (bw + 3) + (bw + 3) / 2; g.poly([[X - bw / 2, y0], [X + bw / 2, y0], [X + bw * 0.38, y0 - bw * 0.95], [X - bw * 0.38, y0 - bw * 0.95]], 'blue', 'ink', 1.5); g.text('x', X, y0 - bw * 0.3, { c: 'bg', hand: true, b: true, z: 15, halo: false }); }
        g.path([[x - pw / 2, P], [x - pw * 0.4, P + 11], [x + pw * 0.4, P + 11], [x + pw / 2, P]], 'ink', 4); g.line(x - pw / 2, P, x + pw / 2, P, 'ink', 4);
      });
      if (S.s.say) g.text(S.s.say, cx, g.H - 8, { c: 'red', z: g.W < 420 ? 13 : 15 });
    },
    read: S => { const { L, R } = S.s, d = S.d.weigh(S); return [['Left side', `${L[0]} bags, ${L[1]} blocks`], ['Right side', `${R[0]} bags, ${N(R[1])} blocks`], ['Scale', d ? (d > 0 ? 'Left is heavier' : 'Right is heavier') : 'Level']]; },
    goals: [
      { t: 'In the first puzzle, find out how many blocks are in **one bag**.', ok: S => S.p.w === 'one' && S.s.L[0] === 1 && !S.s.L[1] && !S.s.R[0] && S.s.R[1] === 4, why: 'Take 2 from both sides, then share 12 between 3 bags: $x = 4$.' },
      { t: 'Make it **tip**, then make it level again without starting over.', ok: S => S.s.tip && !S.d.weigh(S), why: 'Whatever you take from one side, take from the other. That is the only rule there is.' },
      { t: 'Solve a puzzle that has bags on **both sides**.', ok: S => S.p.w !== 'one' && S.s.L[0] === 1 && !S.s.L[1] && !S.s.R[0] && S.s.R[1] === S.s.x, why: 'A bag is a bag. You can take one off each side without knowing what’s in it.' }
    ]
  });

  const cmp = { '<': (a, b) => a < b, '≤': (a, b) => a <= b, '>': (a, b) => a > b, '≥': (a, b) => a >= b }, turn = { '<': '>', '>': '<', '≤': '≥', '≥': '≤' };
  sim('ray', {
    say: 'A number line showing every x that makes an inequality true, with a test number to slide', h: 270, keep: true,
    ctl: [{ k: 'm', label: 'Number in front of x', min: -4, max: 4, step: 1, v: 2 }, { k: 'b', label: 'Number added', min: -9, max: 9, step: 1, v: 1 }, { k: 'o', label: 'Sign', v: '<', opts: [['<', '&lt;'], ['≤', '≤'], ['>', '&gt;'], ['≥', '≥']] }, { k: 't', label: 'Test number', min: -10, max: 10, step: 0.5, v: -4 }],
    down(S, x, y, g) { return y > 90 && y < 230; }, move(S, x, y, g) { S.p.t = clamp(Math.round((x - g.W / 2) / ((g.W - 40) / 20) * 2) / 2, -10, 10); },
    draw(S, g) {
      const { m, b, o, t } = S.p, k = (g.W - 40) / 20, X = v => g.W / 2 + v * k, y = 170, e = m ? (9 - b) / m : null, ok = cmp[o], left = m * t + b, yes = ok(left, 9);
      banner(g, `${m ? lead(m, 'x') + plus(b) : N(b)} ${o} 9`); g.text(`Try x = ${N(t)}: is ${N(left)} ${o} 9?`, g.W / 2, 56, { z: 16 }); g.text(yes ? 'Yes' : 'No', g.W / 2, 82, { z: 20, hand: true, b: true, c: yes ? 'green' : 'red' });
      for (let v = -10; v <= 10; v++) { g.line(X(v), y - 6, X(v), y + 6, 'dim', 1.5); if (g.W > 520 || v % 2 === 0) g.text(N(v), X(v), y + 24, { z: 13, c: 'dim' }); }
      g.line(8, y, g.W - 8, y, 'ink', 2); const right = m > 0 ? o === '>' || o === '≥' : o === '<' || o === '≤', on = o === '≤' || o === '≥';
      if (e === null) { if (ok(b, 9)) { g.line(14, y, g.W - 14, y, 'blue', 7); g.arr(g.W - 60, y, g.W - 4, y, 'blue', 7); g.arr(60, y, 4, y, 'blue', 7); } else g.text('No number works', g.W / 2, y + 56, { c: 'dim', z: 15 }); }
      else { const E = clamp(X(e), -20, g.W + 20); if (right ? E < g.W - 20 : E > 20) g.arr(E, y, right ? g.W - 4 : 4, y, 'blue', 7); if (Math.abs(e) <= 10) { g.circ(X(e), y, 9, on ? 'blue' : 'bg', 'blue', 4); g.text(N(e), X(e), y + 46, { c: 'blue', hand: true, b: true, z: 18 }); } }
      const c = yes ? 'green' : 'red'; g.poly([[X(t), y - 14], [X(t) - 10, y - 32], [X(t) + 10, y - 32]], c); g.circ(X(t), y - 40, 12, c); g.text('x', X(t), y - 35, { c: 'bg', hand: true, b: true, z: 15, halo: false });
    },
    read: S => { const { m, b, o, t } = S.p, e = m ? (9 - b) / m : null, s = MO.esc(m < 0 ? turn[o] : o); return [['Left side at the test number', N(m * t + b)], ['Works?', cmp[o](m * t + b, 9) ? 'Yes' : 'No'], ['Solution', e === null ? (cmp[o](b, 9) ? 'Every number' : 'Nothing') : `x ${s} ${N(e)}`]]; },
    goals: [
      { t: 'Put the test number exactly at the **end** of the arrow.', ok: S => S.p.m && near(S.p.m * S.p.t + S.p.b, 9, 0.001), why: 'At the end, both sides are equal. Solve the equation first, and you know where the arrow starts.' },
      { t: 'Turn the arrow around **without touching the sign**.', ok: S => S.p.o === '<' && S.p.m < 0, why: 'With a negative number in front, a bigger x makes the left side smaller. That is why the sign flips when you divide by a negative.' },
      { t: 'Make an inequality that is true for **every** number.', ok: S => !S.p.m && cmp[S.p.o](S.p.b, 9), why: 'With 0 in front of x, the x doesn’t matter. All that is left is a fact, such as 1 &lt; 9.' }
    ]
  });

  sim('bars', {
    say: 'Three bars: a price, the price after one percent change, and after a second one', h: 280, keep: true,
    ctl: [{ k: 's', label: 'Starting price', min: 20, max: 200, step: 10, v: 80, fmt: v => '$' + v }, { k: 'p', label: 'First change', min: -60, max: 100, step: 5, v: 20, fmt: v => (v > 0 ? '+' : '') + N(v) + '%' }, { k: 'r', label: 'Second change', min: -60, max: 100, step: 5, v: 0, fmt: v => (v > 0 ? '+' : '') + N(v) + '%' }],
    v: S => { const a = S.p.s, b = a * (1 + S.p.p / 100), c = b * (1 + S.p.r / 100); return [a, b, c]; },
    draw(S, g) {
      const v = this.v(S), m = Math.max(...v, v[0] * 1.6), L = 14, W = g.W - 28, y = [40, 122, 204], cs = ['blue', 'orange', 'green'], nm = ['At the start', `After ${S.p.p < 0 ? '−' : '+'}${Math.abs(S.p.p)}%`, S.p.r ? `Then ${S.p.r < 0 ? '−' : '+'}${Math.abs(S.p.r)}%` : 'Then no change'];
      const X = L + v[0] / m * W; v.forEach((x, i) => { g.rect(L, y[i], W, 42, 'soft', null, 7); g.rect(L, y[i], x / m * W, 42, cs[i], null, 7); });
      for (let i = 1; i < 10; i++) g.line(L + i / 10 * v[0] / m * W, 40, L + i / 10 * v[0] / m * W, 46, 'bg', 1.5); g.line(X, 30, X, 256, 'ink', 2, [6, 6]);
      v.forEach((x, i) => { const w = x / m * W, out = w < 90; g.text(nm[i], L, y[i] - 8, { a: 'left', hand: true, z: 16 }); g.text(money(x), out ? L + w + 8 : L + w - 10, y[i] + 28, { a: out ? 'left' : 'right', b: true, z: 18, c: out ? 'ink' : 'bg', on: cs[i], halo: !out }); });
    },
    read: S => { const v = S.d.v(S); return [['Multiply by', `${N(1 + S.p.p / 100)}, then by ${N(1 + S.p.r / 100)}`], ['Both together', '× ' + N(v[2] / v[0], 4)], ['Change overall', `${v[2] >= v[0] ? '+' : '−'}${N(Math.abs(v[2] / v[0] - 1) * 100, 1)}%`]]; },
    goals: [
      { t: 'Go **up 20%**, then **down 20%**. Do you get back to the start?', ok: S => S.p.p === 20 && S.p.r === -20, why: 'No. You end 4% lower, because the 20% off is taken from the bigger price: $1.2 × 0.8 = 0.96$.' },
      { t: 'Raise the price by **25%**, then find the cut that gets you exactly back.', ok: S => S.p.p === 25 && S.p.r === -20, why: 'A 20% cut: $1.25 × 0.8 = 1$. Going back is always a smaller percent than going up.' },
      { t: 'End up exactly **50% higher**, using two changes, without a 0 or a 50.', ok: S => S.p.p !== 0 && S.p.r !== 0 && Math.abs(S.p.p) !== 50 && Math.abs(S.p.r) !== 50 && near((1 + S.p.p / 100) * (1 + S.p.r / 100), 1.5, 0.0001), why: 'For example +25%, then +20%: $1.25 × 1.2 = 1.5$. Changes multiply. They don’t add.' }
    ]
  });

  /* ---------- lines ---------- */
  const slope = p => (p.x2 === p.x1 ? null : (p.y2 - p.y1) / (p.x2 - p.x1));
  const fracOf = (n, d) => { if (!d) return 'none'; const k = MO.gcd(Math.abs(n), Math.abs(d)) || 1, s = n * d < 0 ? '−' : ''; n = Math.abs(n) / k; d = Math.abs(d) / k; return s + (d === 1 ? n : n + '/' + d); };
  sim('steps', {
    say: 'A line through two points you can drag, with the rise and the run drawn as a step', h: w => clamp(w * 0.6, 300, 380), keep: true,
    ctl: [{ k: 'x1', label: 'A: across', min: -8, max: 8, step: 1, v: -3 }, { k: 'y1', label: 'A: up', min: -5, max: 5, step: 1, v: -1 }, { k: 'x2', label: 'B: across', min: -8, max: 8, step: 1, v: 4 }, { k: 'y2', label: 'B: up', min: -5, max: 5, step: 1, v: 2 }],
    ax: g => [[-8.6, 8.6], [-5.6, 5.6]],
    at(g) { const k = Math.min((g.W - 16) / 17.2, (g.H - 16) / 11.2); return { X: v => g.W / 2 + v * k, Y: v => g.H / 2 - v * k, k }; },
    down(S, x, y, g) { const A = this.at(g), a = Math.hypot(x - A.X(S.p.x1), y - A.Y(S.p.y1)), b = Math.hypot(x - A.X(S.p.x2), y - A.Y(S.p.y2)); S.memo.h = Math.min(a, b) > 32 ? 0 : b <= a ? 2 : 1; return !!S.memo.h; },
    move(S, x, y, g) { const A = this.at(g), h = S.memo.h; S.p['x' + h] = clamp(Math.round((x - g.W / 2) / A.k), -8, 8); S.p['y' + h] = clamp(Math.round((g.H / 2 - y) / A.k), -5, 5); },
    draw(S, g) {
      const p = S.p, A = grid(g, ...this.ax()), m = slope(p); if (m === null) { if (p.y1 !== p.y2) g.line(A.X(p.x1), 0, A.X(p.x1), g.H, 'blue', 3.5); } else curve(g, A, x => p.y1 + m * (x - p.x1));
      const [a, b, c, d] = [A.X(p.x1), A.Y(p.y1), A.X(p.x2), A.Y(p.y2)]; g.arr(a, b, c, b, 'orange', 4); g.arr(c, b, c, d, 'green', 4);
      if (p.x2 !== p.x1) g.text(N(p.x2 - p.x1), (a + c) / 2, b + (p.y2 >= p.y1 ? 20 : -10), { c: 'orange', b: true, z: 17, hand: true }); if (p.y2 !== p.y1) g.text(N(p.y2 - p.y1), c + (p.x2 >= p.x1 ? 12 : -12), (b + d) / 2 + 6, { c: 'green', b: true, z: 17, hand: true, a: p.x2 >= p.x1 ? 'left' : 'right' });
      dot(g, A, p.x1, p.y1, 'red', 9); dot(g, A, p.x2, p.y2, 'red', 9); g.text('A', a - 14, b - 10, { hand: true, b: true, z: 17, c: 'red' }); g.text('B', c - 14, d - 10, { hand: true, b: true, z: 17, c: 'red' });
    },
    read: S => { const p = S.p; return [['Up (green)', N(p.y2 - p.y1)], ['Across (orange)', N(p.x2 - p.x1)], ['Slope: up ÷ across', p.x1 === p.x2 && p.y1 === p.y2 ? 'One point isn’t a line' : fracOf(p.y2 - p.y1, p.x2 - p.x1)]]; },
    goals: [
      { t: 'Make a line with a slope of exactly **2**.', ok: S => slope(S.p) === 2, why: '2 up for every 1 across. Any two points on the line give the same answer.' },
      { t: 'Make a slope of **−1/2**, with B to the **left** of A.', ok: S => slope(S.p) === -0.5 && S.p.x2 < S.p.x1, why: 'Going left, across is negative. Both signs swap together, so the slope doesn’t care which point comes first.' },
      { t: 'Make a line that has **no slope** at all.', ok: S => S.p.x1 === S.p.x2 && S.p.y1 !== S.p.y2, why: 'It’s straight up and down. Across is 0, and you can’t divide by 0. A flat line is different: its slope is 0.' }
    ]
  });

  const courses = { a: [[-5, -3], [0, 2], [3, 5]], b: [[-6, 5], [-2, 3], [4, 0]], c: [[-4, 5], [-1, -1], [1, -5]] };
  sim('gates', {
    say: 'A line on a grid that has to pass through three gates', h: w => clamp(w * 0.6, 300, 380), keep: true,
    ctl: [{ k: 'm', label: 'Slope, m', min: -4, max: 4, step: 0.5, v: 0 }, { k: 'b', label: 'Start, b', min: -6, max: 6, step: 0.5, v: -2 }, { k: 'w', label: 'Course', v: 'a', opts: [['a', 'First'], ['b', 'Second'], ['c', 'Third']] }],
    thru: S => courses[S.p.w].map(([x, y]) => near(S.p.m * x + S.p.b, y, 0.45)),
    draw(S, g) {
      const A = grid(g, [-8.6, 8.6], [-6.2, 6.2]), { m, b } = S.p, hit = this.thru(S), all = hit.every(Boolean); curve(g, A, x => m * x + b, all ? 'green' : 'blue', 4);
      courses[S.p.w].forEach(([x, y], i) => { const c = hit[i] ? 'green' : 'red'; [1, -1].forEach(s => { g.line(A.X(x), A.Y(y + s * 0.62), A.X(x), A.Y(y + s * 1.7), c, 6); g.circ(A.X(x), A.Y(y + s * 0.62), 5, c); }); });
      g.line(A.X(0), A.Y(b), A.X(1), A.Y(b), 'orange', 3); g.line(A.X(1), A.Y(b), A.X(1), A.Y(b + m), 'green', 3); dot(g, A, 0, b, 'orange', 7); banner(g, `y = ${m ? lead(m, 'x') + plus(b) : N(b)}`);
    },
    read: S => { const h = S.d.thru(S); return [['Equation', `y = ${S.p.m ? lead(S.p.m, 'x') + plus(S.p.b) : N(S.p.b)}`], ['Gates cleared', `${h.filter(Boolean).length} of 3`]]; },
    goals: ['a', 'b', 'c'].map((w, i) => ({ t: ['Clear all three gates of the **first** course.', 'Clear the **second** course.', 'Clear the **third** course.'][i], ok: S => S.p.w === w && S.d.thru(S).every(Boolean), why: ['$y = x + 2$. The middle gate sits on the y-axis, so it tells you b straight away.', '$y = −frac{1}{2}x + 2$. It loses 1 for every 2 across.', '$y = −2x − 3$. From the first gate to the last, it goes 10 down for 5 across.'][i] }))
  });

  sim('crossing', {
    say: 'Two runners on a track, and a graph of where each one is at every moment', h: 380, keep: true,
    ctl: [{ k: 'a', label: 'Blue: head start', min: 0, max: 20, step: 1, v: 12, u: 'm' }, { k: 'u', label: 'Blue: speed', min: 0, max: 6, step: 0.5, v: 2, u: 'm/s' }, { k: 'b', label: 'Red: head start', min: 0, max: 20, step: 1, v: 0, u: 'm' }, { k: 'v', label: 'Red: speed', min: 0, max: 6, step: 0.5, v: 3, u: 'm/s' }, { k: 't', label: 'Time', min: 0, max: 10, step: 0.1, v: 0, u: 's' }],
    meet: S => { const { a, b, u, v } = S.p; return u === v ? (a === b ? Infinity : null) : (a - b) / (v - u); },
    draw(S, g) {
      const { a, b, u, v, t } = S.p, X = d => 24 + d / 80 * (g.W - 48), ya = 34, yb = 66; [ya, yb].forEach(y => g.line(16, y + 13, g.W - 16, y + 13, 'line', 2)); for (let d = 0; d <= 80; d += 20) g.text(d + ' m', X(d), 98, { z: 12, c: 'dim' });
      const man = (x, y, c, s) => { g.circ(x, y - 9, 7, c); g.line(x, y - 2, x, y + 5, c, 4); const k = Math.sin(s * 3) * 6; g.line(x, y + 5, x + k, y + 12, c, 3); g.line(x, y + 5, x - k, y + 12, c, 3); }; man(X(a + u * t), ya, 'blue', a + u * t); man(X(b + v * t), yb, 'red', b + v * t);
      const P = g.plot(4, 112, g.W - 12, g.H - 118, [0, 10, g.W < 420 ? 2 : 1, 'time (s)'], [0, 80, 20, 'distance (m)']); [[a, u, 'blue'], [b, v, 'red']].forEach(([s, w, c]) => { g.line(P.X(0), P.Y(s), P.X(10), P.Y(s + 10 * w), c, 4); g.circ(P.X(t), P.Y(s + w * t), 6, c, 'bg', 2); }); g.line(P.X(t), P.T, P.X(t), P.B, 'dim', 1.5, [5, 5]);
      const m = this.meet(S); if (m !== null && isFinite(m) && m >= 0 && m <= 10) { g.circ(P.X(m), P.Y(a + u * m), 11, null, 'green', 3); g.text(`(${N(m, 1)}, ${N(a + u * m, 1)})`, clamp(P.X(m), P.L + 40, P.R - 40), P.Y(a + u * m) - 18, { c: 'green', hand: true, b: true, z: 16 }); }
    },
    read: S => { const { a, b, u, v, t } = S.p, m = S.d.meet(S), w = (s, k) => (k || s ? 'd = ' + (k ? lead(k, 't') + plus(s) : s) : 'd = 0'); return [['Blue', w(a, u)], ['Red', w(b, v)], [`Gap at ${N(t, 1)} s`, MO.q(clean(Number(Math.abs(a + u * t - b - v * t).toFixed(1))), 'm')], ['They meet', m === null ? 'Never' : m === Infinity ? 'All the time' : m < 0 ? 'Never (only before the start)' : 'at ' + MO.q(clean(Number(m.toFixed(1))), 's')]]; },
    goals: [
      { t: 'Make red catch blue after exactly **4 seconds**, with blue still 12 m ahead at the start.', ok: S => S.p.a - S.p.b === 12 && S.d.meet(S) === 4, why: 'Red has to close 12 m in 4 s, so it runs 3 m/s faster than blue.' },
      { t: 'Make sure they **never** meet, with both of them running.', ok: S => S.p.u > 0 && S.p.v > 0 && S.d.meet(S) === null, why: 'Same speed, different start: the lines are parallel. The system has no solution.' },
      { t: 'Make them meet **all the time**.', ok: S => S.d.meet(S) === Infinity && S.p.u > 0, why: 'Same speed and same start, so it’s the same line twice. Every point on it is a solution.' }
    ]
  });

  /* ---------- powers and quadratics ---------- */
  const tall = [[0.001, 'a pea', 0.008], [0.01, 'a mouse', 0.05], [0.1, 'a cat', 0.3], [1, 'you', 1.7], [2.5, 'a house', 8], [20, 'a 25-floor building', 90], [200, 'the tallest building', 830], [2000, 'Mount Everest', 8850], [2e4, 'a jet, flying', 1.1e4], [2e5, 'the space station', 4.1e5], [5e6, 'as wide as the Earth', 1.27e7], [3e8, 'the Moon', 3.84e8], [1e12, 'the Sun', 1.5e11]];
  const size = m => (m >= 1e6 ? big(m / 1000) + ' km' : m >= 1000 ? N(m / 1000, 1) + ' km' : m >= 1 ? N(m, 2) + ' m' : m >= 0.01 ? N(m * 100, 1) + ' cm' : N(m * 1000, 3) + ' mm');
  sim('folds', {
    say: 'A sheet of paper folded in half again and again, next to something of about the same height', h: 320, keep: true,
    ctl: [{ k: 'n', label: 'Number of folds', min: -3, max: 45, step: 1, v: 3 }],
    draw(S, g) {
      const n = S.p.n, m = 1e-4 * Math.pow(2, n), o = tall.find(x => m <= x[2] * 1.5) || tall[tall.length - 1], M = Math.max(m, o[2]) * 1.06, base = g.H - 34, H = base - 64, h = m / M * H, x = g.W * 0.32;
      banner(g, n < 0 ? `2${MO.sup(n)} = 1/${Math.pow(2, -n)} of a sheet` : `2${MO.sup(n)} = ${big(Math.pow(2, n))} layer${n ? 's' : ''}`); g.ground(base, 10, g.W - 10);
      if (n < 0) { const w = Math.min(150, g.W * 0.36), k = Math.pow(2, n); g.rect(x - w / 2, 80, w, w * 0.7, null, 'dim', 3, 2); g.rect(x - w / 2, 80, w * (n === -1 ? 0.5 : n === -2 ? 0.5 : 0.25), w * 0.7 * (n === -1 ? 1 : 0.5), 'blue', 'ink', 3, 2); g.text('one whole sheet', x, 80 + w * 0.7 + 20, { c: 'dim', z: 14 }); g.text(`1/${1 / k} of it`, g.W * 0.7, 130, { hand: true, z: 20, c: 'blue' }); return; }
      const w = Math.min(90, g.W * 0.2); g.rect(x - w / 2, base - Math.max(2, h), w, Math.max(2, h), 'blue', null, 2); if (n < 6) for (let i = 1; i < Math.pow(2, n) && h > 40; i++) g.line(x - w / 2, base - h * i / Math.pow(2, n), x + w / 2, base - h * i / Math.pow(2, n), 'bg', 1);
      g.text('your stack', x, base - h - 10, { hand: true, z: 15, c: 'blue' }); const X = g.W * 0.7, t = o[2] / M * H; g.line(X, base, X, base - t, 'orange', 5); g.line(X - 14, base - t, X + 14, base - t, 'orange', 4); g.text(o[1], X, base - t - 10, { hand: true, z: 15, c: 'orange' });
    },
    read: S => { const n = S.p.n; return [['Layers', n < 0 ? `1/${Math.pow(2, -n)}` : big(Math.pow(2, n))], ['Height, if a sheet is 0.1 mm', size(1e-4 * Math.pow(2, n))], ['One more fold', '× 2'], ['One fold less', '÷ 2']]; },
    goals: [
      { t: 'Find the first fold that makes the stack taller than a **person** (1.7 m).', ok: S => S.p.n === 15, why: 'Only 15 folds: $2^15$ is 32,768 layers, about 3.3 m. One fold earlier it’s 1.6 m.' },
      { t: 'Reach the **Moon**, 384,000 km away, in as few folds as you can.', ok: S => S.p.n === 42, why: '42 folds. Doubling is slow at first, and then it isn’t.' },
      { t: 'Keep dividing by 2 until you have **a quarter** of a sheet.', ok: S => S.p.n === -2, why: 'Each step down divides by 2: 4, 2, 1, $frac{1}{2}$, $frac{1}{4}$. So $2^0 = 1$ and $2^{−2} = frac{1}{4}$. The pattern just carries on.' }
    ]
  });

  sim('rectangle', {
    say: 'A multiplication box for (x + p)(x + q), with a tile for each of the four products', h: 310, keep: true,
    ctl: [{ k: 'p', label: 'First number, p', min: -8, max: 8, step: 1, v: 2 }, { k: 'q', label: 'Second number, q', min: -8, max: 8, step: 1, v: 3 }],
    draw(S, g) {
      const { p, q } = S.p, X = 120, k = 11, W = X + Math.abs(q) * k, H = 92 + Math.abs(p) * k, L = (g.W - W) / 2 + 10, T = 62, a = 92; banner(g, `(x${plus(p)})(x${plus(q)}) = x²${plus(p + q, 'x')}${plus(p * q)}`, 'ink', 26);
      const cell = (x, y, w, h, s, neg, c) => { if (w < 1 || h < 1) return; g.rect(x, y, w, h, neg ? 'soft' : c, neg ? 'red' : 'bg', 5, neg ? 2.5 : 3); g.text(s, x + w / 2, y + h / 2 + 6, { c: neg ? 'red' : 'bg', hand: true, b: true, z: Math.min(20, w * 0.42 + 6), halo: false }); };
      cell(L, T, X, a, 'x²', false, 'blue'); cell(L + X, T, Math.abs(q) * k, a, lead(q, 'x'), q < 0, 'green'); cell(L, T + a, X, Math.abs(p) * k, lead(p, 'x'), p < 0, 'green'); cell(L + X, T + a, Math.abs(q) * k, Math.abs(p) * k, N(p * q), p * q < 0, 'orange');
      g.text('x', L + X / 2, T - 8, { hand: true, z: 17 }); if (q) g.text(N(q), L + X + Math.abs(q) * k / 2, T - 8, { hand: true, z: 17, c: q < 0 ? 'red' : 'ink' }); g.text('x', L - 12, T + a / 2 + 5, { hand: true, z: 17 }); if (p) g.text(N(p), L - 9, T + a + Math.abs(p) * k / 2 + 6, { hand: true, z: 17, a: 'right', c: p < 0 ? 'red' : 'ink' });
    },
    read: S => { const { p, q } = S.p; return [['p + q, in the middle', N(p + q)], ['p · q, at the end', N(p * q)], ['Zero when x is', p === q ? N(-p) : `${N(-p)} or ${N(-q)}`]]; },
    goals: [
      { t: 'Build $x^2 + 7x + 12$.', ok: S => S.p.p + S.p.q === 7 && S.p.p * S.p.q === 12, why: '3 and 4: they add up to 7 and multiply to 12. That is all factoring asks for.' },
      { t: 'Build $x^2 + x − 12$.', ok: S => S.p.p + S.p.q === 1 && S.p.p * S.p.q === -12, why: '4 and −3. A negative number at the end means that the two have opposite signs.' },
      { t: 'Make the middle term **disappear**, but keep a number at the end.', ok: S => S.p.p + S.p.q === 0 && S.p.p !== 0, why: 'With $p = −q$, the two middle parts cancel: $(x + 3)(x − 3) = x^2 − 9$. It’s a difference of two squares.' }
    ]
  });

  const vform = ({ a, h, k }) => `y = ${lead(a, '')}${h ? vert(h) + '²' : 'x²'}${plus(k)}`;
  sim('arch', {
    say: 'A parabola on a grid with its vertex marked', h: w => clamp(w * 0.6, 310, 400), keep: true,
    ctl: [{ k: 'a', label: 'Stretch, a', min: -3, max: 3, step: 0.25, v: 1 }, { k: 'h', label: 'Vertex: across, h', min: -6, max: 6, step: 0.5, v: 0 }, { k: 'k', label: 'Vertex: up, k', min: -9, max: 9, step: 0.5, v: 0 }],
    down(S, x, y, g) { const k = Math.min((g.W - 16) / 17, (g.H - 16) / 20.4), X = g.W / 2 + S.p.h * k, Y = g.H / 2 - S.p.k * k; return Math.hypot(x - X, y - Y) < 34; },
    move(S, x, y, g) { const k = Math.min((g.W - 16) / 17, (g.H - 16) / 20.4); S.p.h = clamp(Math.round((x - g.W / 2) / k * 2) / 2, -6, 6); S.p.k = clamp(Math.round((g.H / 2 - y) / k * 2) / 2, -9, 9); },
    zeros: ({ a, h, k }) => (!a ? null : -k / a < 0 ? [] : k === 0 ? [h] : [h - Math.sqrt(-k / a), h + Math.sqrt(-k / a)]),
    draw(S, g) {
      const A = grid(g, [-8.5, 8.5], [-10.2, 10.2], { lx: 2, ly: 2 }), { a, h, k } = S.p; curve(g, A, x => x * x, 'dim', 2, A.L, A.R, [5, 6]); g.line(A.X(h), 0, A.X(h), g.H, 'purple', 1.8, [7, 6]); curve(g, A, x => a * (x - h) ** 2 + k, 'blue', 4);
      (this.zeros(S.p) || []).forEach(z => dot(g, A, z, 0, 'green', 7)); dot(g, A, h, k, 'red', 9); const up = a > 0 ? 26 : -14; g.text(`(${N(h)}, ${N(k)})`, clamp(A.X(h), 44, g.W - 44), clamp(A.Y(k) + up, 52, g.H - 8), { c: 'red', hand: true, b: true, z: 17 }); banner(g, a ? vform(S.p) : `y = ${N(k)}`);
    },
    read: S => { const { a, h, k } = S.p, z = S.d.zeros(S.p); return [['Vertex', `(${N(h)}, ${N(k)}), ${a > 0 ? 'a lowest point' : a < 0 ? 'a highest point' : 'but it’s a flat line now'}`], ['Crosses the x-axis', !z ? (k ? 'Never' : 'Everywhere') : z.length ? 'at ' + z.map(v => N(v)).join(' and ') : 'Never']]; },
    goals: [
      { t: 'Put the vertex at **(3, −4)**. Then read the equation.', ok: S => S.p.a && S.p.h === 3 && S.p.k === -4, why: 'It says $(x − 3)^2$, with a minus. At $x = 3$ the squared part is 0, and that is the lowest it can go.' },
      { t: 'Make it cross the x-axis at **−1** and **5**.', ok: S => { const z = S.d.zeros(S.p); return !!z && z.length === 2 && near(z[0], -1, 0.02) && near(z[1], 5, 0.02); }, why: 'The vertex is always halfway between the two crossings, at $x = 2$. Then k and a have to match.' },
      { t: 'Make it open **downward** and just **touch** the x-axis, away from x = 0.', ok: S => S.p.a < 0 && S.p.k === 0 && S.p.h !== 0, why: 'A negative a turns it over, and $k = 0$ puts the vertex on the axis. There is exactly one crossing.' }
    ]
  });

  sim('roots', {
    say: 'The graph of x squared plus b x plus c, with the places where it crosses the axis', h: w => clamp(w * 0.6, 310, 400), keep: true,
    ctl: [{ k: 'b', label: 'Number with x, b', min: -8, max: 8, step: 1, v: -2 }, { k: 'c', label: 'Number at the end, c', min: -12, max: 16, step: 1, v: -3 }],
    disc: S => S.p.b * S.p.b - 4 * S.p.c,
    draw(S, g) {
      const { b, c } = S.p, D = this.disc(S), A = grid(g, [-9, 9], [-17, 17], { free: true, sx: 1, lx: 2, sy: 4, ly: 4 }); curve(g, A, x => x * x + b * x + c, 'blue', 4); const m = -b / 2; g.line(A.X(m), 0, A.X(m), g.H, 'purple', 1.8, [7, 6]);
      if (D >= 0) { const r = Math.sqrt(D) / 2; if (r) { g.arr(A.X(m), A.Y(0) - 12, A.X(m + r), A.Y(0) - 12, 'orange', 3); g.arr(A.X(m), A.Y(0) - 12, A.X(m - r), A.Y(0) - 12, 'orange', 3); } [...new Set([m - r, m + r])].forEach(z => { dot(g, A, z, 0, 'red', 8); g.text(N(z), clamp(A.X(z), 16, g.W - 16), A.Y(0) + 36, { c: 'red', hand: true, b: true, z: 17 }); }); } else g.text('It never gets down to zero', g.W / 2, g.H - 16, { c: 'red', hand: true, z: 17 });
      banner(g, `x²${plus(b, 'x')}${plus(c)} = 0`);
    },
    read: S => { const { b, c } = S.p, D = S.d.disc(S), m = -b / 2; return [['b² − 4c, under the root', N(D)], ['Middle, −b ÷ 2', N(m)], ['Step to each side', D < 0 ? 'None' : N(Math.sqrt(D) / 2)], ['Solutions', D < 0 ? 'None' : D === 0 ? N(m) : `${N(m - Math.sqrt(D) / 2)} and ${N(m + Math.sqrt(D) / 2)}`]]; },
    goals: [
      { t: 'Make exactly **one** solution, without using $b = 0$.', ok: S => S.p.b !== 0 && S.d.disc(S) === 0, why: 'The number under the root is 0, so the step to each side is 0. It’s a perfect square, such as $x^2 + 6x + 9 = (x + 3)^2$.' },
      { t: 'Make the solutions **2** and **−5**.', ok: S => S.p.b === 3 && S.p.c === -10, why: '$(x − 2)(x + 5) = x^2 + 3x − 10$. The signs in the parentheses are the opposite of the solutions.' },
      { t: 'Keep $b = 6$, and find the smallest c with **no** solutions.', ok: S => S.p.b === 6 && S.p.c === 10, why: 'At $c = 9$ it just touches the axis. One more lifts it clear, and $36 − 40$ is negative, so there is no real root.' }
    ]
  });

  /* ---------- functions ---------- */
  const mach = { a: ['add 3', x => x + 3, x => x + ' + 3'], s: ['subtract 4', x => x - 4], d: ['double', x => 2 * x], q: ['square', x => x * x] };
  sim('machine', {
    say: 'A number going through two machines, one after the other, and then in the other order', h: 300, keep: true,
    ctl: [{ k: 'x', label: 'Number in, x', min: -6, max: 6, step: 1, v: 4 }, { k: 'f', label: 'Machine f', v: 'd', opts: [['a', 'Add 3'], ['s', 'Subtract 4'], ['d', 'Double'], ['q', 'Square']] }, { k: 'g', label: 'Machine g', v: 'a', opts: [['a', 'Add 3'], ['s', 'Subtract 4'], ['d', 'Double'], ['q', 'Square']] }],
    out: S => { const f = mach[S.p.f][1], h = mach[S.p.g][1], x = S.p.x; return [f(x), h(f(x)), h(x), f(h(x))]; },
    draw(S, g) {
      const o = this.out(S), w = Math.min(118, g.W * 0.25), X = [g.W * 0.29, g.W * 0.69], r = Math.min(21, g.W * 0.055), pos = [g.W * 0.07, g.W * 0.49, g.W * 0.93];
      [[84, 'f', 'g', [S.p.x, o[0], o[1]], 'g(f(x))'], [214, 'g', 'f', [S.p.x, o[2], o[3]], 'f(g(x))']].forEach(([y, a, b, v, nm]) => {
        g.text(nm + ' = ' + N(v[2]), g.W / 2, y - 50, { hand: true, b: true, z: 19 }); g.line(pos[0], y, pos[2], y, 'dim', 3);
        [a, b].forEach((m, i) => { const c = m === 'f' ? 'blue' : 'orange'; g.rect(X[i] - w / 2, y - 32, w, 64, c, 'ink', 10, 2.5); g.text(m, X[i], y - 6, { c: 'bg', hand: true, b: true, z: 22, halo: false }); g.text(mach[S.p[m]][0], X[i], y + 18, { c: 'bg', z: g.W < 420 ? 13 : 15, halo: false }); });
        v.forEach((n, i) => { g.circ(pos[i], y, r, i === 2 ? 'green' : 'bg', i === 2 ? 'green' : 'ink', 2.5); g.text(N(n), pos[i], y + 6, { c: i === 2 ? 'bg' : 'ink', b: true, z: String(n).length > 2 ? 13 : 17, halo: false }); });
      });
    },
    read: S => { const o = S.d.out(S); return [['f first, then g', N(o[1])], ['g first, then f', N(o[3])], ['Does the order matter here?', o[1] === o[3] ? 'No' : 'Yes']]; },
    goals: [
      { t: 'Get **25** out of $g(f(x))$, with “square” as machine g.', ok: S => S.p.g === 'q' && S.d.out(S)[1] === 25, why: 'f has to hand over 5 or −5. Work from the outside in to find out what the inside must be.' },
      { t: 'With “double” and “square”, find a number where the order **doesn’t matter**.', ok: S => [S.p.f, S.p.g].sort().join('') === 'dq' && S.d.out(S)[1] === S.d.out(S)[3], why: 'Only 0. Otherwise $(2x)^2 = 4x^2$ is twice as big as $2x^2$, because the 2 gets squared too.' },
      { t: 'Find two **different** machines where the order never matters, for any number.', ok: S => [S.p.f, S.p.g].sort().join('') === 'as', why: 'Adding 3 and subtracting 4 can go in any order. That is rare, so always check which machine comes first.' }
    ]
  });

  const shapes = { q: ['x²', x => x * x, u => u + '²', [0, 0]], r: ['√x', x => (x < -1e-9 ? NaN : Math.sqrt(Math.max(0, x))), u => '√' + u, [0, 0]], v: ['|x|', x => Math.abs(x), u => '|' + u.replace(/^\(|\)$/g, '') + '|', [0, 0]] };
  sim('shift', {
    say: 'A dashed starting graph, and the same graph moved, stretched or flipped', h: w => clamp(w * 0.6, 310, 400), keep: true,
    ctl: [{ k: 'f', label: 'Start from', v: 'q', opts: [['q', 'x²'], ['r', '√x'], ['v', '|x|']] }, { k: 'a', label: 'Multiply by a', min: -3, max: 3, step: 0.5, v: 1 }, { k: 'h', label: 'Take h from x', min: -7, max: 7, step: 1, v: 0 }, { k: 'k', label: 'Add k at the end', min: -6, max: 6, step: 1, v: 0 }],
    rule: ({ f, a, h, k }) => `y = ${a ? lead(a, '') + shapes[f][2](h ? vert(h) : 'x') + plus(k) : N(k)}`,
    draw(S, g) { const { f, a, h, k } = S.p, A = grid(g, [-10, 10], [-7.4, 7.4], { lx: 2, ly: 2 }), b = shapes[f][1]; curve(g, A, b, 'dim', 2.5, f === 'r' ? 0 : A.L, A.R, [6, 6]); curve(g, A, x => a * b(x - h) + k, 'blue', 4, f === 'r' ? h : A.L); if (h || k) g.arr(A.X(0), A.Y(0), A.X(h), A.Y(k), 'orange', 3); dot(g, A, h, k, 'red', 8); banner(g, this.rule(S.p)); },
    read: S => { const { a, h, k } = S.p; return [['Sideways', h ? `${Math.abs(h)} ${h > 0 ? 'right' : 'left'}` : 'No'], ['Up or down', k ? `${Math.abs(k)} ${k > 0 ? 'up' : 'down'}` : 'No'], ['Shape', a === 0 ? 'Flat' : (Math.abs(a) === 1 ? 'Same' : Math.abs(a) > 1 ? 'Steeper' : 'Flatter') + (a < 0 ? ', upside down' : '')]]; },
    goals: [
      { t: 'Move the graph of $x^2$ **3 to the right** and **2 down**, with nothing else changed.', ok: S => S.p.f === 'q' && S.p.a === 1 && S.p.h === 3 && S.p.k === -2, why: '$(x − 3)^2 − 2$. Inside the parentheses it looks backward: minus 3 moves it right, because x has to be 3 bigger to give the same height.' },
      { t: 'Make a **square root** graph that starts at **(−4, 1)**.', ok: S => S.p.f === 'r' && S.p.a && S.p.h === -4 && S.p.k === 1, why: '$sqrt{x + 4} + 1$ starts where the inside is 0, at $x = −4$.' },
      { t: 'Make an **upside-down V** that crosses the x-axis at **−2** and **4**.', ok: S => S.p.f === 'v' && S.p.a < 0 && S.p.h === 1 && near(-S.p.k / S.p.a, 3, 0.001), why: 'The point is halfway between, at $x = 1$. With $a = −1$ it’s 3 up, and it comes down 1 for every 1 across.' }
    ]
  });

  sim('pattern', {
    say: 'The numbers of a sequence as bars, growing by adding or by multiplying', h: 300, keep: true,
    ctl: [{ k: 'w', label: 'Each time', v: 'add', opts: [['add', 'Add the same'], ['mul', 'Multiply by the same']] }, { k: 'a', label: 'First number', min: 1, max: 10, step: 1, v: 3 }, { k: 'd', label: 'Add', min: 0, max: 10, step: 1, v: 4, show: S => S.p.w === 'add' }, { k: 'r', label: 'Multiply by', min: 0.5, max: 4, step: 0.5, v: 2, show: S => S.p.w === 'mul' }, { k: 'n', label: 'How many numbers, n', min: 2, max: 15, step: 1, v: 6 }],
    term: (S, i) => (S.p.w === 'add' ? S.p.a + (i - 1) * S.p.d : S.p.a * Math.pow(S.p.r, i - 1)), sum(S, n = S.p.n) { let t = 0; for (let i = 1; i <= n; i++) t += this.term(S, i); return t; },
    draw(S, g) {
      const n = S.p.n, v = Array.from({ length: n }, (_, i) => this.term(S, i + 1)), m = Math.max(...v), w = (g.W - 24) / n, base = g.H - 30, H = base - 62, z = w < 34 ? 11 : 15; g.line(8, base, g.W - 8, base);
      v.forEach((x, i) => { const h = Math.max(2, x / m * H), X = 12 + i * w; g.rect(X + w * 0.12, base - h, w * 0.76, h, i === n - 1 ? 'orange' : 'blue', null, 4); const s = x >= 1e5 ? '' : N(x, x < 10 ? 2 : 0); if (g.W > 500 || n < 10 || i === n - 1 || i % 3 === 0) g.text(s, clamp(X + w / 2, 18, g.W - 20), base - h - 6, { z, b: i === n - 1 }); g.text(String(i + 1), X + w / 2, base + 18, { z: 12, c: 'dim' }); });
      banner(g, S.p.w === 'add' ? `${S.p.a} + (n − 1) · ${S.p.d}` : `${S.p.a} · ${N(S.p.r)}ⁿ⁻¹`);
    },
    read: S => { const t = S.d.term(S, S.p.n), s = S.d.sum(S); return [[`Number ${S.p.n}`, big(t)], [`First ${S.p.n} added up`, big(s)], ['From one to the next', S.p.w === 'add' ? '+ ' + S.p.d : '× ' + N(S.p.r)]]; },
    goals: [
      { t: 'Start at **5** and **add**, so that the **10th** number is exactly 50.', ok: S => S.p.w === 'add' && S.p.a === 5 && S.p.n === 10 && S.d.term(S, 10) === 50, why: 'Add 5 each time. From the 1st to the 10th there are only **9** steps: $5 + 9 · 5 = 50$.' },
      { t: 'Start at **1** and **double**. Stop at the first number above **1,000**.', ok: S => S.p.w === 'mul' && S.p.a === 1 && S.p.r === 2 && S.p.n === 11, why: 'The 11th number is $2^10 = 1024$. All the ones before it add up to 1,023, which is always one less.' },
      { t: 'Find a growing **add** pattern whose first **10** numbers add up to exactly **100**.', ok: S => S.p.w === 'add' && S.p.n === 10 && S.p.d > 0 && S.d.sum(S) === 100, why: '1, 3, 5, 7, … 19. Pair them up from the two ends: five pairs of 20. Odd numbers always add up to a square.' }
    ]
  });

  const cross = ({ A, r, m }) => { let last = null; for (let t = 1; t <= 400; t++) { const f = x => A * Math.pow(1 + r / 100, x) - A - m * x; if (f(t / 10) > 1e-6) { last = last === null ? t / 10 : last; } else last = null; } return last; };
  sim('grow', {
    say: 'A graph with a curve that grows by a percent and a line that grows by a fixed amount', h: 330, keep: true,
    ctl: [{ k: 'A', label: 'Start', min: 10, max: 200, step: 10, v: 100 }, { k: 'r', label: 'Curve: change per year', min: -40, max: 40, step: 1, v: 4, fmt: v => (v > 0 ? '+' : '') + N(v) + '%' }, { k: 'm', label: 'Line: added per year', min: 0, max: 60, step: 1, v: 10 }],
    dbl: S => (S.p.r ? Math.log(S.p.r > 0 ? 2 : 0.5) / Math.log(1 + S.p.r / 100) : null),
    draw(S, g) {
      const { A, r, m } = S.p, f = t => A * Math.pow(1 + r / 100, t), top = clamp(Math.max(f(20), A + m * 20, A * 1.2), A * 1.2, A * 8 + 200), st = [20, 50, 100, 200, 500, 1000].find(s => top / s <= 5.2) || 1000, Yt = Math.ceil(top / st) * st, P = g.plot(4, 6, g.W - 12, g.H - 12, [0, 20, 5, 'years'], [0, Yt, st, 'amount']), seg = [];
      for (let t = 0; t <= 20.001; t += 0.1) { const y = f(t); if (y > Yt) break; seg.push([P.X(t), P.Y(y)]); } g.line(P.X(0), P.Y(A), P.X(20), P.Y(A + 20 * m), 'orange', 3.5); g.path(seg, 'blue', 4.5);
      const d = this.dbl(S); if (d) for (let i = 1; i * d <= 20 && i < 9; i++) { const y = f(i * d); if (y <= Yt) { g.line(P.X(i * d), P.B, P.X(i * d), P.Y(y), 'dim', 1.5, [4, 4]); g.circ(P.X(i * d), P.Y(y), 6, 'blue', 'bg', 2); g.text(r > 0 ? '×' + Math.pow(2, i) : '÷' + Math.pow(2, i), P.X(i * d) - 14, P.Y(y) - 8, { c: 'blue', hand: true, b: true, z: 15 }); } }
    },
    read: S => { const { A, r, m } = S.p, d = S.d.dbl(S), c = cross(S.p); return [['Curve', `${A} · ${N(1 + r / 100)}<sup>t</sup>`], ['Line', `${A} + ${m}t`], [r < 0 ? 'Curve halves in' : 'Curve doubles in', d ? N(d, 1) + ' years' : 'Never'], ['Curve is ahead for good', c === null ? 'Not in 40 years' : c <= 0.1 ? 'From the start' : `after ${N(c, 0)} years`]]; },
    goals: [
      { t: 'Make the curve **double** about every **7 years**.', ok: S => S.p.r > 0 && near(S.d.dbl(S), 7, 0.4), why: 'About 10% a year. People expect 100 ÷ 7, about 14%, but the growth grows too.' },
      { t: 'Make the curve **halve** about every **3 years**.', ok: S => S.p.r < 0 && near(S.d.dbl(S), 3, 0.15), why: 'It loses about 21% a year. It never gets to zero, because it only ever loses part of what is left.' },
      { t: 'Let the line win at first, but have the curve overtake it between year **12** and year **18**.', ok: S => { const c = cross(S.p); return c >= 12 && c <= 18; }, why: 'Adding wins for a while. Multiplying always wins in the end, however steep the line is.' }
    ]
  });

  sim('ruler2', {
    say: 'Two sliding rulers whose marks are spaced by logarithms, used to multiply', h: 260, keep: true,
    ctl: [{ k: 'a', label: 'Slide the bottom ruler to a', min: 1, max: 50, step: 0.1, v: 2 }, { k: 'b', label: 'Read along it to b', min: 1, max: 50, step: 0.1, v: 5 }],
    draw(S, g) {
      const { a, b } = S.p, L = 18, W = g.W - 36, X = v => L + v / 3.4 * W, la = Math.log10(a), lb = Math.log10(b), y = 128; const c = g.ctx;
      const marks = (x0, y0, dir) => { for (let d = 0; d < 4; d++) for (let i = 1; i < 10; i++) { const n = i * Math.pow(10, d), x = x0 + X(Math.log10(n)) - L; if (x > g.W + 4) return; const main = i === 1; g.line(x, y0, x, y0 + dir * (main ? 20 : i === 5 ? 15 : 10), 'ink', main ? 2.5 : 1.3); if (main || ((i === 2 || i === 5 || (g.W > 520 && i === 3)) && (d < 2 || (g.W > 560 && d < 3)))) g.text(String(n), x, y0 + dir * (main ? 34 : 29) + (dir > 0 ? 4 : 2), { z: main ? 14 : 12, b: main, halo: false }); } };
      c.save(); g.rect(L - 10, y - 46, W + 40, 46, 'soft', 'ink', 6, 2); marks(L, y, -1); g.rect(X(la) - 10, y, W + 40, 46, 'bg', 'orange', 6, 3); marks(X(la), y, 1); c.restore();
      g.arr(L, y - 62, X(la), y - 62, 'blue', 4); g.arr(X(la), y - 62, X(la + lb), y - 62, 'orange', 4); if (la > 0.12) g.text(g.W < 420 ? N(la, 2) : `log ${N(a)} = ${N(la, 2)}`, (L + X(la)) / 2, y - 72, { c: 'blue', z: 14 }); if (lb > 0.12) g.text(g.W < 420 ? N(lb, 2) : `log ${N(b)} = ${N(lb, 2)}`, (X(la) + X(la + lb)) / 2, y - 72, { c: 'orange', z: 14 });
      g.line(X(la + lb), y - 62, X(la + lb), y + 62, 'red', 3); g.circ(X(la + lb), y, 5, 'red'); g.text(`${N(a)} × ${N(b)} = ${N(a * b, 1)}`, g.W / 2, g.H - 30, { hand: true, b: true, z: 22, c: 'red' });
    },
    read: S => { const { a, b } = S.p; return [['log a', N(Math.log10(a), 3)], ['log b', N(Math.log10(b), 3)], ['Added', N(Math.log10(a * b), 3)], ['a × b', N(a * b, 2)]]; },
    goals: [
      { t: 'Use the rulers to work out **3 × 4**.', ok: S => near(S.p.a * S.p.b, 12, 0.01) && [3, 4].includes(S.p.a), why: 'You put two lengths end to end, and the number at the end is 12. Adding logs multiplies the numbers.' },
      { t: 'Find two numbers whose logs add up to exactly **2**, without using 10.', ok: S => near(S.p.a * S.p.b, 100, 0.001) && S.p.a !== 10, why: '$log a + log b = log(ab) = 2$, so $ab = 10^2 = 100$. For example 4 and 25.' },
      { t: 'Find the number whose log is **0.5**.', ok: S => near(Math.log10(S.p.a), 0.5, 0.008), why: 'About 3.16, which is $sqrt{10}$. Halfway along from 1 to 10 isn’t 5.5, because each step multiplies.' }
    ]
  });
})(typeof window !== 'undefined' ? window : globalThis);

/* Interactive explorers: one per concept, attached to lessons by id.
   Also exports window.UI (controls + SVG charts) for the rest of the app. */
(function () {
  const AM = window.AM, n = (x, d) => AM.fmt(x, d);

  /* ------------------------------------------------------------ DOM helpers */
  function h(tag, attrs, text) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function slider(o) { // o.hint: a line under the slider that says what the setting means (text, or a function of the value)
    const wrap = h('label', { class: 'ctl' }), top = h('span', { class: 'ctl-top' }), live = typeof o.hint === 'function';
    const name = h('span', { class: 'ctl-name' }, o.label), out = h('output', { class: 'ctl-val' }), hint = o.hint ? h('span', { class: 'ctl-hint' + (live ? ' live' : '') }, live ? '' : o.hint) : null;
    const inp = h('input', { type: 'range', min: o.min, max: o.max, step: o.step, value: o.value, 'aria-label': o.label.replace(/\\\(.*?\\\)/g, '').replace(/[\s,]+$/, '') });
    const show = () => { out.textContent = o.fmt ? o.fmt(+inp.value) : inp.value; if (live) hint.textContent = o.hint(+inp.value); };
    inp.addEventListener('input', () => { show(); if (o.onInput) o.onInput(+inp.value); });
    show(); top.append(name, out); wrap.append(top, inp); if (hint) wrap.append(hint); if (o.label.includes('\\(')) math(name);
    wrap.get = () => +inp.value; wrap.set = v => { inp.value = v; show(); };
    return wrap;
  }

  /* sliders that appear on more than one page: the same plain words everywhere, and the symbol of the arrow or rate they change */
  const num = v => n(v, Math.abs(v - Math.round(v)) < 1e-9 ? 0 : 1), years = v => num(v) + (num(v) === '1' ? ' year' : ' years'), in100 = f => n(100 * (1 - Math.exp(-f)), 0), in1000 = q => n(1000 * q, 0) + ' in 1,000';
  const WORDS = {
    inc: { label: String.raw`Getting sick, \(\mu^{01}\)`, fmt: v => n(0.03 * v, 3) + ' at age 50', hint: v => `About ${in100(0.031 * v)} in 100 healthy people get sick in a year. The rate rises with age: at 60 it is ${n(0.05 * v, 3)}, about ${in100(0.051 * v)} in 100.` }, // the slider multiplies 0.03 + 0.002(x - 50); people see the rate itself
    rec: { label: String.raw`Getting better, \(\mu^{10}\)`, fmt: v => n(v, 2) + ' a year', hint: v => (v > 0 ? `On average, it takes ${years(1 / v)} to recover.` : 'Nobody recovers.') },
    sick: { label: String.raw`Dying while sick, \(\mu^{12}\)`, fmt: v => num(v) + '×', hint: v => (v === 1 ? 'The same death rate as a healthy person of that age.' : `${num(v)} times the death rate of a healthy person of the same age.`) },
    speed: { label: 'Animation speed', fmt: v => years(v) + ' a second', hint: 'Only changes how fast you watch, not the answers.' },
    qd: { label: String.raw`Independent death rate \(q'^{(d)}\)`, fmt: v => n(v, 3), hint: v => `If death were the only way out, ${in1000(v)} people would die in the year.` },
    qc: { label: String.raw`Independent critical illness (CI) rate \(q'^{(ci)}\)`, fmt: v => n(v, 3), hint: v => `If CI were the only way out, ${in1000(v)} people would be diagnosed in the year.` },
    qw: { label: String.raw`Independent lapse rate \(q'^{(w)}\)`, fmt: v => n(v, 2), hint: v => `If lapsing were the only way out, ${in1000(v)} people would cancel in the year.` },
    lam: { label: String.raw`Common shock \(\lambda\): both die at once`, fmt: v => n(v, 4), hint: v => (v > 0 ? `Each year, about 1 couple in ${n(1 / v, 0)} dies in the same event.` : 'No event kills both at once.') },
    bh: { label: 'Broken heart: after a partner dies', fmt: v => n(v, 2) + '×', hint: v => (v === 1 ? "The survivor's death rate does not change." : `The survivor's death rate is ${n(v, 2)} times what it would have been.`) },
  };

  function choice(o) {
    const wrap = h('div', { class: 'ctl' });
    wrap.append(h('span', { class: 'ctl-name' }, o.label));
    const seg = h('div', { class: 'seg', role: 'group', 'aria-label': o.label }), btns = [];
    let cur = o.value;
    o.options.forEach(([v, lab]) => {
      const b = h('button', { type: 'button', class: 'seg-btn', 'aria-pressed': String(v === cur) }, lab);
      b.addEventListener('click', () => { cur = v; btns.forEach(x => x.b.setAttribute('aria-pressed', String(x.v === cur))); if (o.onChange) o.onChange(v); });
      btns.push({ v, b }); seg.append(b);
    });
    wrap.append(seg); wrap.get = () => cur;
    return wrap;
  }

  function numIn(o) {
    const wrap = h('label', { class: 'ctl ctl-num' });
    wrap.append(h('span', { class: 'ctl-name' }, o.label));
    const inp = h('input', { type: 'number', step: o.step || 'any', min: o.min, max: o.max, value: o.value, inputmode: 'decimal' });
    inp.addEventListener('input', () => { const v = parseFloat(inp.value); if (Number.isFinite(v) && o.onInput) o.onInput(v); });
    wrap.append(inp); wrap.get = () => parseFloat(inp.value); wrap.set = v => { inp.value = v; };
    return wrap;
  }

  // rows: arrays of cell strings (already formatted numbers / safe text). head: header strings (may contain KaTeX).
  function table(head, rows, opts) {
    const t = h('table', { class: 'num' + (opts && opts.compact ? ' compact' : '') });
    const thead = h('thead'), tr = h('tr');
    head.forEach(x => { const th = h('th'); th.innerHTML = x; tr.append(th); });
    thead.append(tr); t.append(thead);
    const tb = h('tbody');
    rows.forEach(r => { const row = h('tr', r.cls ? { class: r.cls } : null); (r.cells || r).forEach(c => { const td = h('td'); td.innerHTML = c; row.append(td); }); tb.append(row); });
    t.append(tb);
    const wrap = h('div', { class: 'table-wrap' }); wrap.append(t);
    return wrap;
  }

  function readout(items) { // [[label, value, note?]]
    const box = h('div', { class: 'readout' });
    items.forEach(([lab, val, note]) => {
      const c = h('div', { class: 'ro' });
      const l = h('div', { class: 'ro-lab' }); l.innerHTML = lab;
      const v = h('div', { class: 'ro-val' }, val);
      c.append(l, v); if (note) { const nn = h('div', { class: 'ro-note' }); nn.innerHTML = note; c.append(nn); }
      box.append(c);
    });
    return box;
  }

  const math = el => { if (window.renderMath) window.renderMath(el); };

  /* ------------------------------------------------------------ SVG chart */
  const NS = 'http://www.w3.org/2000/svg';
  const s = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

  function niceStep(span, count) {
    const raw = span / Math.max(1, count), mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
    return (f >= 7.5 ? 10 : f >= 3.5 ? 5 : f >= 1.5 ? 2 : 1) * mag;
  }
  function tickLabel(v, step) {
    const a = Math.abs(v);
    if (a >= 1e6 && step >= 1e5) return AM.fmt(v / 1e6, step >= 1e6 ? 0 : 1) + 'M';
    if (a >= 1e4 && step >= 1e3) return AM.fmt(v / 1e3, 0) + 'K';
    const dp = step >= 1 ? 0 : Math.min(6, Math.ceil(-Math.log10(step) - 1e-9));
    return AM.fmt(v, dp);
  }

  // cfg: {series:[{name, pts:[[x,y]], slot:1-4|'muted', dots:bool, noLine:bool, steps:bool}], bars:[{x,y,label}], barSlot,
  //       xLabel, yLabel, xFmt, yFmt, height, yMin, yMax, xMin, xMax, zero, refY:[{y,name}], refX:[{x,name}], mark:{x,y}, note}
  function chart(host) {
    host.classList.add('chart');
    const legend = h('div', { class: 'legend' }), box = h('div', { class: 'chart-box' }), tip = h('div', { class: 'chart-tip', hidden: true });
    host.append(legend, box); box.append(tip);
    let cfg = null, svg = null, animNow = false, lastW = -1;
    const still = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const cc = k => (k === 'muted' ? 'var(--muted)' : k === 'ink' ? 'var(--ink)' : k === 'bad' ? 'var(--bad)' : k === 'good' ? 'var(--good)' : `var(--s${k || 1})`);

    function draw() {
      if (!cfg) return;
      lastW = Math.round(box.clientWidth);
      const W = Math.max(260, Math.round(box.clientWidth || 600)), H = cfg.height || 260;
      const m = { l: 58, r: 18, t: 14, b: cfg.xLabel ? 46 : 28 };
      const pw = W - m.l - m.r, ph = H - m.t - m.b;
      const xs = [], ys = [];
      cfg.series.forEach(se => se.pts.forEach(p => { if (Number.isFinite(p[1])) { xs.push(p[0]); ys.push(p[1]); } }));
      (cfg.bars || []).forEach(b => { xs.push(b.x); ys.push(b.y); });
      (cfg.refY || []).forEach(r => ys.push(r.y));
      if (!xs.length) return;
      let x0 = cfg.xMin !== undefined ? cfg.xMin : Math.min(...xs), x1 = cfg.xMax !== undefined ? cfg.xMax : Math.max(...xs);
      if (cfg.bars) { x0 -= 0.6; x1 += 0.6; }
      let y0 = cfg.yMin !== undefined ? cfg.yMin : Math.min(...ys), y1 = cfg.yMax !== undefined ? cfg.yMax : Math.max(...ys);
      if (cfg.zero || cfg.bars) { y0 = Math.min(0, y0); y1 = Math.max(0, y1); }
      if (y1 - y0 < 1e-12) { y1 += Math.abs(y1) * 0.1 + 1e-6; y0 -= Math.abs(y0) * 0.1 + 1e-6; }
      const ystep = niceStep(y1 - y0, 5);
      if (cfg.yMin === undefined) y0 = Math.floor(y0 / ystep - 1e-9) * ystep;
      if (cfg.yMax === undefined) y1 = Math.ceil(y1 / ystep + 1e-9) * ystep;
      if (x1 - x0 < 1e-12) x1 = x0 + 1;
      const X = x => m.l + (x - x0) / (x1 - x0) * pw, Y = y => m.t + (1 - (y - y0) / (y1 - y0)) * ph;

      if (svg) svg.remove();
      svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': cfg.title || 'chart' });
      const g = s('g', {});
      // grid + y ticks
      for (let v = y0; v <= y1 + ystep * 1e-6; v += ystep) {
        const vv = Math.abs(v) < ystep * 1e-6 ? 0 : v, y = Y(vv);
        g.append(s('line', { x1: m.l, x2: m.l + pw, y1: y, y2: y, style: 'stroke:var(--grid);stroke-width:1' }));
        const t = s('text', { x: m.l - 8, y: y + 4, 'text-anchor': 'end', class: 'tick' }); t.textContent = cfg.yFmt ? cfg.yFmt(vv) : tickLabel(vv, ystep); g.append(t);
      }
      // x ticks
      if (cfg.bars) {
        cfg.bars.forEach(b => { const t = s('text', { x: X(b.x), y: m.t + ph + 18, 'text-anchor': 'middle', class: 'tick' }); t.textContent = b.label !== undefined ? b.label : b.x; g.append(t); });
      } else {
        const xstep = niceStep(x1 - x0, Math.max(3, Math.min(8, Math.floor(pw / 80))));
        for (let v = Math.ceil(x0 / xstep - 1e-9) * xstep; v <= x1 + xstep * 1e-6; v += xstep) {
          const t = s('text', { x: X(v), y: m.t + ph + 18, 'text-anchor': 'middle', class: 'tick' }); t.textContent = cfg.xFmt ? cfg.xFmt(v) : tickLabel(v, xstep); g.append(t);
        }
      }
      g.append(s('line', { x1: m.l, x2: m.l + pw, y1: Y(Math.max(y0, Math.min(y1, 0))), y2: Y(Math.max(y0, Math.min(y1, 0))), style: 'stroke:var(--axis);stroke-width:1' }));
      if (cfg.xLabel) { const t = s('text', { x: m.l + pw / 2, y: H - 8, 'text-anchor': 'middle', class: 'axis-label' }); t.textContent = cfg.xLabel; g.append(t); }
      if (cfg.yLabel) { const t = s('text', { x: 12, y: m.t + ph / 2, 'text-anchor': 'middle', class: 'axis-label', transform: `rotate(-90 12 ${m.t + ph / 2})` }); t.textContent = cfg.yLabel; g.append(t); }

      // reference lines (dashed, secondary ink, named)
      (cfg.refY || []).forEach(r => {
        if (r.y < y0 || r.y > y1) return;
        g.append(s('line', { x1: m.l, x2: m.l + pw, y1: Y(r.y), y2: Y(r.y), style: 'stroke:var(--muted);stroke-width:1.5;stroke-dasharray:6 4' }));
        const t = s('text', { x: m.l + pw - 4, y: Y(r.y) - 6, 'text-anchor': 'end', class: 'ref-label' }); t.textContent = r.name; g.append(t);
      });
      (cfg.refX || []).forEach(r => {
        if (r.x < x0 || r.x > x1) return;
        g.append(s('line', { x1: X(r.x), x2: X(r.x), y1: m.t, y2: m.t + ph, style: 'stroke:var(--muted);stroke-width:1.5;stroke-dasharray:6 4' }));
        if (r.name) { const t = s('text', { x: X(r.x) + 4, y: m.t + 12, class: 'ref-label' }); t.textContent = r.name; g.append(t); }
      });

      // shaded x-ranges
      (cfg.bandX || []).forEach(b => {
        const a = Math.max(x0, b.x0), e = Math.min(x1, b.x1); if (e <= a) return;
        g.append(s('rect', { x: X(a), y: m.t, width: X(e) - X(a), height: ph, style: `fill:${b.slot ? cc(b.slot) : 'var(--em)'};opacity:.14` }));
        if (b.name) { const t = s('text', { x: (X(a) + X(e)) / 2, y: m.t + 14, 'text-anchor': 'middle', class: 'ref-label' }); t.textContent = b.name; g.append(t); }
      });
      // bars
      if (cfg.bars) {
        const bw = Math.min(24, pw / (cfg.bars.length + 1) * 0.6), base = Y(0), rr = 4;
        cfg.bars.forEach(b => {
          const x = X(b.x) - bw / 2, y = Y(b.y), slot = b.slot || cfg.barSlot || 1;
          const r = Math.min(rr, Math.abs(base - y), bw / 2);
          let d;
          if (b.y >= 0) d = `M${x},${base} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${base} Z`;
          else d = `M${x},${base} V${y - r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y - r} V${base} Z`;
          g.append(s('path', { d, style: `fill:var(--s${slot})` }));
        });
      }
      // series
      cfg.series.forEach(se => {
        const col = se.slot === 'muted' ? 'var(--muted)' : `var(--s${se.slot || 1})`;
        const pts = se.pts.filter(p => Number.isFinite(p[1]));
        if (!se.noLine && pts.length > 1) {
          const dd = pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join('');
          const path = s('path', { d: dd, style: `fill:none;stroke:${col};stroke-width:${se.thin ? 1.5 : se.w || 2};stroke-linejoin:round;stroke-linecap:round${se.dash ? ';stroke-dasharray:6 4' : ''}` });
          if (se.anim && animNow && !se.dash && !still()) { path.setAttribute('pathLength', '1'); path.setAttribute('class', 'draw-on'); }
          g.append(path);
        }
        if (se.dots) {
          const every = Math.max(1, Math.ceil(pts.length / 45));
          pts.forEach((p, i) => { if (i % every === 0 || i === pts.length - 1) g.append(s('circle', { cx: X(p[0]), cy: Y(p[1]), r: 4, style: `fill:${col};stroke:var(--surface);stroke-width:2` })); });
        }
      });
      // line segments (tangents, jumps, gaps) and labelled points
      (cfg.segs || []).forEach(sg => {
        g.append(s('line', { x1: X(sg.x0), y1: Y(sg.y0), x2: X(sg.x1), y2: Y(sg.y1), style: `stroke:${cc(sg.slot || 'ink')};stroke-width:${sg.w || 2.5};stroke-linecap:round${sg.dash ? ';stroke-dasharray:6 4' : ''}` }));
        if (sg.name) { const t = s('text', { x: (X(sg.x0) + X(sg.x1)) / 2 + (sg.dx || 8), y: (Y(sg.y0) + Y(sg.y1)) / 2 + (sg.dy || 4), 'text-anchor': sg.anchor || 'start', class: 'mark-label' }); t.textContent = sg.name; g.append(t); }
      });
      (cfg.marks || []).forEach(mk => {
        const cx = X(mk.x), cy = Y(mk.y);
        g.append(s('circle', { cx, cy, r: 5.5, style: `fill:${cc(mk.slot || 'ink')};stroke:var(--surface);stroke-width:2` }));
        if (mk.name) {
          const left = mk.pos === 'l' || (mk.pos !== 'r' && cx > m.l + pw * 0.62);
          const t = s('text', { x: cx + (left ? -10 : 10), y: cy + (mk.dy !== undefined ? mk.dy : -9), 'text-anchor': left ? 'end' : 'start', class: 'mark-label' }); t.textContent = mk.name; g.append(t);
        }
      });
      if (cfg.mark) g.append(s('circle', { cx: X(cfg.mark.x), cy: Y(cfg.mark.y), r: 5, style: 'fill:var(--ink);stroke:var(--surface);stroke-width:2' }));

      // hover layer
      const hair = s('line', { x1: 0, x2: 0, y1: m.t, y2: m.t + ph, style: 'stroke:var(--muted);stroke-width:1', visibility: 'hidden' });
      g.append(hair);
      const hit = s('rect', { x: m.l, y: m.t, width: pw, height: ph, fill: 'transparent', style: 'cursor:crosshair' });
      g.append(hit);
      const xVals = cfg.bars ? cfg.bars.map(b => b.x) : Array.from(new Set(cfg.series.filter(se => !se.skipTip).flatMap(se => se.pts.map(p => p[0])))).sort((a, b) => a - b);
      function nearest(arr, x) { let best = arr[0], bd = Infinity; for (const v of arr) { const d = Math.abs(v - x); if (d < bd) { bd = d; best = v; } } return best; }
      function move(ev) {
        const r = svg.getBoundingClientRect(), px = ev.clientX - r.left;
        const xv = x0 + (px - m.l) / pw * (x1 - x0), xn = nearest(xVals, xv);
        hair.setAttribute('x1', X(xn)); hair.setAttribute('x2', X(xn)); hair.setAttribute('visibility', 'visible');
        tip.textContent = '';
        const head = h('div', { class: 'tip-head' }, (cfg.xName ? cfg.xName + ' ' : '') + (cfg.tipX ? cfg.tipX(xn) : n(xn, cfg.xDp !== undefined ? cfg.xDp : 2)));
        tip.append(head);
        if (cfg.bars) {
          const b = cfg.bars.find(bb => bb.x === xn);
          if (b) tip.append(h('div', { class: 'tip-row' }, (cfg.barName || 'Value') + ': ' + (cfg.tipY ? cfg.tipY(b.y) : n(b.y, 2))));
        }
        cfg.series.forEach(se => {
          if (se.skipTip || !se.pts.length) return;
          const p = se.pts.reduce((a, b) => (Math.abs(b[0] - xn) < Math.abs(a[0] - xn) ? b : a));
          if (Math.abs(p[0] - xn) > (x1 - x0) / 50) return;
          const row = h('div', { class: 'tip-row' });
          const key = h('span', { class: 'key', style: `background:${se.slot === 'muted' ? 'var(--muted)' : 'var(--s' + (se.slot || 1) + ')'}` });
          row.append(key, document.createTextNode(se.name + ': ' + (cfg.tipY ? cfg.tipY(p[1]) : n(p[1], cfg.yDp !== undefined ? cfg.yDp : 4))));
          tip.append(row);
        });
        tip.hidden = false;
        const bx = box.getBoundingClientRect(), tx = ev.clientX - bx.left;
        tip.style.left = (tx > bx.width * 0.6 ? tx - tip.offsetWidth - 14 : tx + 14) + 'px';
        tip.style.top = Math.max(0, ev.clientY - bx.top - 20) + 'px';
      }
      hit.addEventListener('pointermove', move);
      hit.addEventListener('pointerdown', move);
      hit.addEventListener('pointerleave', () => { hair.setAttribute('visibility', 'hidden'); tip.hidden = true; });

      svg.append(g); box.insertBefore(svg, tip);

      // legend: two or more named series (or bars + series)
      legend.textContent = '';
      const named = cfg.series.filter(se => se.name && !se.noLegend);
      if (named.length + (cfg.bars && cfg.barName ? 1 : 0) >= 2 || cfg.forceLegend) {
        if (cfg.bars && cfg.barName) { const it = h('span', { class: 'lg' }); it.append(h('span', { class: 'key bar', style: `background:var(--s${cfg.barSlot || 1})` }), document.createTextNode(cfg.barName)); legend.append(it); }
        named.forEach(se => {
          const it = h('span', { class: 'lg' });
          const col = se.slot === 'muted' ? 'var(--muted)' : `var(--s${se.slot || 1})`;
          it.append(h('span', { class: 'key' + (se.noLine ? ' dot' : se.dash ? ' dash' : ''), style: `background:${col};border-color:${col}` }), document.createTextNode(se.name));
          legend.append(it);
        });
      }
      if (cfg.note) { const nn = h('span', { class: 'lg-note' }, cfg.note); legend.append(nn); }
      keepInside(svg, Number(svg.getAttribute('width')) || lastW);
      animNow = false;
    }
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { if (Math.round(box.clientWidth) !== lastW) draw(); }).observe(box);
    return { set(c) { cfg = Object.assign({ series: [] }, c); animNow = true; draw(); } };
  }

  function panel(host, title, intro) {
    host.textContent = '';
    host.classList.add('explorer');
    const head = h('div', { class: 'ex-head' });
    head.append(h('h3', null, title));
    if (intro) { const p = h('p', { class: 'ex-intro' }); p.innerHTML = intro; head.append(p); }
    const controls = h('div', { class: 'ex-controls' }), out = h('div', { class: 'ex-out' });
    host.append(head, controls, out);
    return { head, controls, out };
  }

  /* ============================================================ EXPLORERS */
  const EX = {};

  /* ---------- Euler on Kolmogorov forward equations ---------- */
  EX.euler = function (host) {
    const st = { h: 0.5, T: 5, rec: 0.25, inc: 1, sick: 3 };
    const P = panel(host, 'Explorer: Euler steps through the disability model',
      String.raw`Healthy (0), sick (1), dead (2), starting healthy at 50 with \(\mu^{01}_x = 0.03+0.002(x-50)\), \(\mu^{02}_x = 0.004+0.0004(x-50)\). Dots are Euler with your step size; lines are an accurate solution. The table is what a booklet answer looks like.`);
    const mu = (i, j, a) => {
      const b01 = (0.03 + 0.002 * (a - 50)) * st.inc, b02 = 0.004 + 0.0004 * (a - 50);
      if (i === 0 && j === 1) return b01; if (i === 1 && j === 0) return st.rec;
      if (i === 0 && j === 2) return b02; if (i === 1 && j === 2) return st.sick * b02; return 0;
    };
    P.controls.append(
      choice({ label: 'Step size h (years)', options: [[1, '1'], [0.5, '0.5'], [0.25, '0.25'], [0.1, '0.1'], [0.01, '0.01']], value: st.h, onChange: v => { st.h = v; run(); } }),
      slider({ label: 'Years projected', min: 1, max: 20, step: 1, value: st.T, onInput: v => { st.T = v; run(); } }),
      slider({ ...WORDS.rec, min: 0, max: 1, step: 0.05, value: st.rec, onInput: v => { st.rec = v; run(); } }),
      slider({ ...WORDS.inc, min: 0.5, max: 3, step: 0.1, value: st.inc, onInput: v => { st.inc = v; run(); } }),
      slider({ ...WORDS.sick, min: 1, max: 6, step: 0.5, value: st.sick, onInput: v => { st.sick = v; run(); } }));
    const ro = h('div'), ch = h('div'), tb = h('div');
    P.out.append(ro, ch, tb);
    const C = chart(ch);
    function run() {
      const E = AM.eulerKFE(3, mu, 50, st.T, st.h), X = AM.eulerKFE(3, mu, 50, st.T, 0.002);
      const every = Math.max(1, Math.round(0.1 / 0.002));
      const ex = k => X.t.filter((_, i) => i % every === 0).map((t, i) => [t, X.P[i * every][0][k]]);
      const pbar = []; for (let t = 0; t <= st.T + 1e-9; t += Math.max(0.1, st.T / 60)) pbar.push([t, AM.stayProb(a => mu(0, 1, a) + mu(0, 2, a), 50, t || 1e-9, 60)]);
      C.set({
        series: [
          { name: 'Healthy', pts: ex(0), slot: 1 }, { name: 'Sick', pts: ex(1), slot: 2 }, { name: 'Dead', pts: ex(2), slot: 3 },
          { name: 'Euler healthy', pts: E.t.map((t, i) => [t, E.P[i][0][0]]), slot: 1, noLine: true, dots: true, noLegend: true },
          { name: 'Euler sick', pts: E.t.map((t, i) => [t, E.P[i][0][1]]), slot: 2, noLine: true, dots: true, noLegend: true },
          { name: 'Euler dead', pts: E.t.map((t, i) => [t, E.P[i][0][2]]), slot: 3, noLine: true, dots: true, noLegend: true },
          { name: 'Never left healthy', pts: pbar, slot: 4, dash: true },
        ],
        xLabel: 'Years since age 50', yMin: 0, yMax: 1, xName: 't =', note: 'Dots: Euler. Lines: accurate.', tipX: v => n(v, 2),
      });
      const last = E.P[E.P.length - 1][0], lastX = X.P[X.P.length - 1][0];
      ro.textContent = '';
      ro.append(readout([
        [String.raw`Euler \({}_{${st.T}}p^{00}_{50}\)`, n(last[0], 5), 'accurate ' + n(lastX[0], 5)],
        [String.raw`Euler \({}_{${st.T}}p^{01}_{50}\)`, n(last[1], 5), 'accurate ' + n(lastX[1], 5)],
        ['Euler error in p00', n(last[0] - lastX[0], 5), 'shrinks roughly in proportion to h'],
      ]));
      const rows = [];
      const kmax = Math.min(E.P.length - 1, 4);
      for (let k = 0; k <= kmax; k++) {
        const t = E.t[k], a = 50 + t, p = E.P[k][0];
        const d00 = p[1] * mu(1, 0, a) - p[0] * (mu(0, 1, a) + mu(0, 2, a)), d01 = p[0] * mu(0, 1, a) - p[1] * (mu(1, 0, a) + mu(1, 2, a));
        rows.push([n(t, 2), n(a, 2), n(mu(0, 1, a), 4), n(mu(0, 2, a), 5), n(p[0], 6), n(p[1], 6), k < E.P.length - 1 ? n(d00, 6) : '', k < E.P.length - 1 ? n(d01, 6) : '']);
      }
      tb.textContent = '';
      tb.append(table([String.raw`\(t\)`, 'age', String.raw`\(\mu^{01}\)`, String.raw`\(\mu^{02}\)`, String.raw`\({}_tp^{00}\)`, String.raw`\({}_tp^{01}\)`, String.raw`\(\tfrac{d}{dt}p^{00}\)`, String.raw`\(\tfrac{d}{dt}p^{01}\)`], rows));
      const note = h('p', { class: 'ex-note' });
      note.innerHTML = String.raw`Next value \(= \) current \(+\, h\times\) derivative, with intensities at the <em>start</em> of the step. The yellow dashed line, \({}_tp^{\overline{00}}_{50}\), sits below the healthy line because \({}_tp^{00}\) also counts people who were sick and recovered.`;
      tb.append(note);
      math(P.out);
    }
    run(); math(P.head);
  };

  /* ---------- transition matrices / Chapman-Kolmogorov ---------- */
  EX.matrix = function (host) {
    const names = ['Healthy', 'Sick', 'Dead'];
    const M = [[[0.80, 0.15, 0.05], [0.30, 0.60, 0.10], [0, 0, 1]], [[0.75, 0.18, 0.07], [0.25, 0.60, 0.15], [0, 0, 1]]];
    let from = 0, to = 1;
    const P = panel(host, 'Explorer: Chapman–Kolmogorov with two one-year matrices',
      String.raw`Edit the off-diagonal entries; each diagonal entry is whatever makes its row sum to 1. The two-year probability is the sum over every state the life could be in at time 1: \({}_2p^{ij} = \sum_k p^{ik}_{(1)}\,p^{kj}_{(2)}\).`);
    const grids = h('div', { class: 'mat-grids' });
    const mats = [0, 1].map(y => {
      const box = h('div', { class: 'mat' });
      box.append(h('div', { class: 'mat-title' }, y === 0 ? 'Year 1' : 'Year 2'));
      const tbl = h('table', { class: 'num mat-table' }), hd = h('tr');
      hd.append(h('th', null, 'from \\ to')); names.forEach(nm => hd.append(h('th', null, nm)));
      const thead = h('thead'); thead.append(hd); tbl.append(thead);
      const tb = h('tbody'); const cells = [];
      for (let i = 0; i < 3; i++) {
        const tr = h('tr'); tr.append(h('th', null, names[i])); cells.push([]);
        for (let j = 0; j < 3; j++) {
          const td = h('td');
          if (i < 2 && i !== j) {
            const inp = h('input', { type: 'number', step: '0.01', min: '0', max: '1', value: M[y][i][j], 'aria-label': `${y === 0 ? 'Year 1' : 'Year 2'} ${names[i]} to ${names[j]}`, inputmode: 'decimal' });
            inp.addEventListener('input', () => { const v = parseFloat(inp.value); if (Number.isFinite(v)) { M[y][i][j] = Math.max(0, Math.min(1, v)); fix(y, i); run(); } });
            td.append(inp);
          } else { td.textContent = n(M[y][i][j], 2); }
          cells[i].push(td); tr.append(td);
        }
        tb.append(tr);
      }
      tbl.append(tb); box.append(tbl); grids.append(box);
      return cells;
    });
    function fix(y, i) { M[y][i][i] = 1 - M[y][i].reduce((a, b, j) => a + (j === i ? 0 : b), 0); }
    P.controls.append(grids,
      choice({ label: 'Start state', options: [[0, 'Healthy'], [1, 'Sick']], value: from, onChange: v => { from = v; run(); } }),
      choice({ label: 'State after two years', options: [[0, 'Healthy'], [1, 'Sick'], [2, 'Dead']], value: to, onChange: v => { to = v; run(); } }));
    const out = h('div'); P.out.append(out);
    function run() {
      [0, 1].forEach(y => { for (let i = 0; i < 2; i++) { const td = mats[y][i][i]; td.textContent = n(M[y][i][i], 2); td.classList.toggle('bad', M[y][i][i] < -1e-9); } });
      const prod = AM.matMul(M[0], M[1]);
      out.textContent = '';
      const terms = [0, 1, 2].map(k => [k, M[0][from][k], M[1][k][to]]);
      const tot = terms.reduce((a, t) => a + t[1] * t[2], 0);
      const p = h('div', { class: 'path-sum' });
      p.innerHTML = String.raw`\[ {}_2p^{${from}${to}} = ` + terms.map(t => `\\underbrace{${n(t[1], 2)}\\times${n(t[2], 2)}}_{\\text{via ${names[t[0]].toLowerCase()}}}`).join(' + ') + ` = ${n(tot, 4)} \\]`;
      out.append(p);
      out.append(h('p', { class: 'ex-note' }, 'Two-year matrix (year 1 times year 2):'));
      out.append(table(['from \\ to'].concat(names), prod.map((r, i) => ({ cells: [names[i]].concat(r.map(x => n(x, 4))), cls: i === from ? 'hl' : '' }))));
      const bad = M.some(mm => mm.some(r => r.some(x => x < -1e-9)));
      if (bad) out.append(h('p', { class: 'warn' }, 'A row sums to more than 1: a diagonal entry is negative. Reduce an off-diagonal entry.'));
      const note = h('p', { class: 'ex-note' });
      note.innerHTML = String.raw`Order matters when the matrices differ by year: year 1's matrix comes first. A "dead" path into a live state is zero, which is why the via-dead term only appears when the end state is dead.`;
      out.append(note);
      math(out);
    }
    run(); math(P.head);
  };

  /* ---------- multiple decrements ---------- */
  EX.mdt = function (host) {
    const st = { qd: 0.006, qc: 0.012, qw: 0.05, timing: 'end' };
    const P = panel(host, 'Explorer: independent rates to dependent rates',
      String.raw`Death and CI diagnosis have constant forces within the year. Lapses happen either at the year end (premium date) or spread through the year. Watch what changes and what doesn't.`);
    P.controls.append(
      slider({ ...WORDS.qd, min: 0, max: 0.05, step: 0.001, value: st.qd, onInput: v => { st.qd = v; run(); } }),
      slider({ ...WORDS.qc, min: 0, max: 0.05, step: 0.001, value: st.qc, onInput: v => { st.qc = v; run(); } }),
      slider({ ...WORDS.qw, min: 0, max: 0.3, step: 0.01, value: st.qw, onInput: v => { st.qw = v; run(); } }),
      choice({ label: 'Lapse timing', options: [['end', 'At year end'], ['spread', 'Through the year']], value: st.timing, onChange: v => { st.timing = v; run(); } }));
    const out = h('div'), barHost = h('div'); P.out.append(barHost, out);
    function run() {
      let qd, qc, qw;
      if (st.timing === 'end') { const r = AM.mdtConstantForce([st.qd, st.qc]); qd = r.q[0]; qc = r.q[1]; qw = (1 - r.qtau) * st.qw; }
      else { const r = AM.mdtConstantForce([st.qd, st.qc, st.qw]); qd = r.q[0]; qc = r.q[1]; qw = r.q[2]; }
      const stay = 1 - qd - qc - qw;
      const r2 = AM.mdtConstantForce([st.qd, st.qc]);
      barHost.textContent = '';
      const bar = h('div', { class: 'stackbar', role: 'img', 'aria-label': `Out of 1000 lives: ${n(1000 * qd, 1)} die, ${n(1000 * qc, 1)} CI, ${n(1000 * qw, 1)} lapse` });
      const parts = [['Die', qd, 1], ['CI', qc, 2], ['Lapse', qw, 3]];
      const scale = 1 / Math.max(0.0001, qd + qc + qw);
      parts.forEach(([nm, v, sl]) => { const seg = h('div', { class: 'seg-fill', style: `flex-grow:${v * scale};background:var(--s${sl})`, title: `${nm}: ${n(1000 * v, 1)} per 1,000` }); bar.append(seg); });
      const lg = h('div', { class: 'legend' });
      parts.forEach(([nm, v, sl]) => { const it = h('span', { class: 'lg' }); it.append(h('span', { class: 'key bar', style: `background:var(--s${sl})` }), document.createTextNode(`${nm} ${n(1000 * v, 2)} per 1,000`)); lg.append(it); });
      barHost.append(h('p', { class: 'ex-note' }, 'Exits in the year, out of 1,000 lives in force at the start (bar shows exits only):'), bar, lg);
      out.textContent = '';
      out.append(table(['Decrement', 'Independent rate', 'Dependent rate', 'Change'], [
        ['Death', n(st.qd, 4), n(qd, 6), n(qd - st.qd, 6)],
        ['CI', n(st.qc, 4), n(qc, 6), n(qc - st.qc, 6)],
        ['Lapse', n(st.qw, 4), n(qw, 6), n(qw - st.qw, 6)],
        ['Still in force', '', n(stay, 6), ''],
      ]));
      const note = h('p', { class: 'ex-note' });
      note.innerHTML = st.timing === 'end'
        ? String.raw`Year-end lapses: the death and CI rates are the same as with no lapses at all (${n(r2.q[0], 6)}, ${n(r2.q[1], 6)}), because everyone who lapses was exposed for the whole year. Lapses are just \(q'^{(w)}\) applied to the survivors: \(${n(1 - r2.qtau, 6)}\times${n(st.qw, 2)}\).`
        : String.raw`Lapses through the year remove lives before they can die or be diagnosed, so the dependent death and CI rates fall (compare ${n(r2.q[0], 6)} and ${n(r2.q[1], 6)} with year-end lapses). Each dependent rate is \(q^{(\tau)}\times\ln p'^{(j)}/\ln p^{(\tau)}\).`;
      out.append(note); math(out);
    }
    run(); math(P.head);
  };

  /* ---------- maximum likelihood ---------- */
  EX.mle = function (host) {
    const st = { dA: 27, EA: 2150, cmp: false, dB: 18, EB: 2400 };
    const P = panel(host, 'Explorer: the likelihood and the confidence interval',
      String.raw`The curve is the log-likelihood \(\ell(\mu) = -\mu E^c + d\ln\mu\), shifted so its peak is 0. Its peak is \(\hat\mu = d/E^c\); its curvature gives the variance \(d/(E^c)^2\). More data makes it sharper.`);
    const bBox = h('div', { class: 'ctl-group' });
    P.controls.append(
      slider({ label: 'Line A: diagnoses d', hint: 'How many people in product line A were diagnosed.', min: 0, max: 120, step: 1, value: st.dA, onInput: v => { st.dA = v; run(); } }),
      slider({ label: String.raw`Line A: exposure \(E^c\) (years)`, hint: 'Time watched, added up over everyone: 1,000 people for 2 years is 2,000.', min: 100, max: 8000, step: 50, value: st.EA, fmt: v => n(v, 0), onInput: v => { st.EA = v; run(); } }),
      choice({ label: 'Compare with a second product line', options: [[false, 'No'], [true, 'Yes']], value: false, onChange: v => { st.cmp = v; bBox.hidden = !v; run(); } }), bBox);
    bBox.append(
      slider({ label: 'Line B: diagnoses d', hint: 'How many people in product line B were diagnosed.', min: 0, max: 120, step: 1, value: st.dB, onInput: v => { st.dB = v; run(); } }),
      slider({ label: String.raw`Line B: exposure \(E^c\) (years)`, hint: 'Time watched, added up over everyone in line B.', min: 100, max: 8000, step: 50, value: st.EB, fmt: v => n(v, 0), onInput: v => { st.EB = v; run(); } }));
    bBox.hidden = true;
    const ro = h('div'), ch = h('div'), out = h('div'); P.out.append(ro, ch, out);
    const C = chart(ch);
    function curve(d, E, hi) { const mh = d / E, l0 = d > 0 ? -mh * E + d * Math.log(mh) : 0, pts = []; for (let k = 1; k <= 160; k++) { const m = hi * k / 160; const l = -m * E + (d > 0 ? d * Math.log(m) : 0) - l0; pts.push([m, l < -8 ? NaN : l]); } return pts; }
    function run() {
      const A = AM.mle(st.dA, st.EA), B = AM.mle(st.dB, st.EB);
      const hi = Math.max(0.002, 2.6 * Math.max(A.mu, st.cmp ? B.mu : 0) + 4 * Math.max(A.sdMu, st.cmp ? B.sdMu : 0));
      const series = [{ name: 'Line A', pts: curve(st.dA, st.EA, hi), slot: 1 }];
      if (st.cmp) series.push({ name: 'Line B', pts: curve(st.dB, st.EB, hi), slot: 2 });
      C.set({ series, yMin: -8, yMax: 0.5, xLabel: 'Intensity μ', xName: 'μ =', tipX: v => n(v, 5), yDp: 3, refY: [{ y: -1.92, name: 'about 95% (drop of 1.92)' }],
        refX: [{ x: A.mu - 1.96 * A.sdMu, name: '' }, { x: A.mu + 1.96 * A.sdMu, name: 'A: 95% CI' }] });
      ro.textContent = '';
      ro.append(readout([
        [String.raw`\(\hat\mu_A = d/E^c\)`, n(A.mu, 6)], [String.raw`SD \(=\sqrt{d}/E^c\)`, n(A.sdMu, 6)],
        ['95% CI for μ (A)', `${n(A.mu - 1.96 * A.sdMu, 5)} to ${n(A.mu + 1.96 * A.sdMu, 5)}`], [String.raw`\(\hat q_A = 1-e^{-\hat\mu}\)`, n(A.q, 6), 'SD ' + n(A.sdq, 6)],
      ]));
      out.textContent = '';
      if (st.cmp) {
        const dif = A.mu - B.mu, sd = Math.sqrt(A.varMu + B.varMu), lo = dif - 1.96 * sd, up = dif + 1.96 * sd;
        out.append(readout([
          [String.raw`\(\hat\mu_B\)`, n(B.mu, 6), 'SD ' + n(B.sdMu, 6)], [String.raw`\(\hat\mu_A-\hat\mu_B\)`, n(dif, 6), String.raw`SD \(=\sqrt{\mathrm{Var}_A+\mathrm{Var}_B}\) = ` + n(sd, 6)],
          ['95% CI for the difference', `${n(lo, 5)} to ${n(up, 5)}`, lo <= 0 && up >= 0 ? 'Contains 0: no significant difference' : 'Excludes 0: the lines differ at 95%'],
        ]));
      }
      const note = h('p', { class: 'ex-note' });
      note.innerHTML = String.raw`Double \(d\) and \(E^c\) together: \(\hat\mu\) stays put but the curve narrows and the SD falls by \(\sqrt2\). The likelihood-ratio interval (where the curve crosses −1.92) is close to the normal-approximation interval when \(d\) is large; with few events it is lopsided.`;
      out.append(note); math(P.out);
    }
    run(); math(P.head);
  };

  /* ---------- Thiele: disability income policy values ---------- */
  EX.thiele = function (host) {
    const st = { B: 20000, S: 50000, i: 0.05, rec: 1, mode: 'annual', t: 10 };
    const P = panel(host, "Explorer: Thiele's equation, solved backwards",
      String.raw`The 20-year disability income policy from the question bank, issued at 50: benefit while sick, lump sum on death, premiums while healthy, 500 initial expense and 5% of premiums. The premium is solved by the equivalence principle. Annual premiums make \({}_tV^{(0)}\) jump at each premium date.`);
    P.controls.append(
      choice({ label: 'Premiums', options: [['annual', 'Annual, in advance'], ['cont', 'Continuous']], value: st.mode, onChange: v => { st.mode = v; run(); } }),
      slider({ label: 'Sickness benefit a year', hint: 'Paid while the policyholder is sick.', min: 5000, max: 40000, step: 1000, value: st.B, fmt: v => n(v, 0), onInput: v => { st.B = v; run(); } }),
      slider({ label: 'Death benefit', hint: 'Paid once, when the policyholder dies.', min: 0, max: 150000, step: 5000, value: st.S, fmt: v => n(v, 0), onInput: v => { st.S = v; run(); } }),
      slider({ label: 'Interest rate', min: 0.01, max: 0.08, step: 0.005, value: st.i, fmt: v => n(100 * v, 1) + '%', onInput: v => { st.i = v; run(); } }),
      slider({ ...WORDS.rec, min: 0.05, max: 0.75, step: 0.05, value: 0.25 * st.rec, onInput: v => { st.rec = v / 0.25; run(); } }),
      slider({ label: String.raw`Moment to look at, \(t\)`, hint: 'The equation under the chart is worked out at this time.', min: 0.5, max: 19.5, step: 0.5, value: st.t, fmt: years, onInput: v => { st.t = v; run(); } }));
    const ro = h('div'), ch = h('div'), out = h('div'); P.out.append(ro, ch, out);
    const C = chart(ch);
    const mu01 = a => 0.03 + 0.002 * (a - 50), mu02 = a => 0.004 + 0.0004 * (a - 50), mu12 = a => 3 * mu02(a);
    function solve(Pm) {
      const d = Math.log(1 + st.i), hh = 0.02, N = Math.round(20 / hh), m10 = 0.25 * st.rec;
      let V0 = 0, V1 = 0; const path = [[20, 0, 0]];
      for (let k = N; k > 0; k--) {
        const t = k * hh, a = 50 + t;
        if (st.mode === 'annual' && Math.abs(t - Math.round(t)) < 1e-9 && t < 20 - 1e-9) { V0 -= 0.95 * Pm; path.push([t, V0, V1]); }
        const d0 = d * V0 + (st.mode === 'cont' ? 0.95 * Pm : 0) - mu01(a) * (V1 - V0) - mu02(a) * (st.S - V0);
        const d1 = d * V1 - st.B - m10 * (V0 - V1) - mu12(a) * (st.S - V1);
        V0 -= hh * d0; V1 -= hh * d1; path.push([t - hh, V0, V1]);
      }
      const V0plus = V0;
      if (st.mode === 'annual') V0 -= 0.95 * Pm;
      return { V00: V0 + 500, V0plus, path: path.reverse() };
    }
    function run() {
      const a = solve(0), b = solve(1), Pm = -a.V00 / (b.V00 - a.V00), r = solve(Pm);
      const pts0 = r.path.map(p => [p[0], p[1]]), pts1 = r.path.map(p => [p[0], p[2]]);
      C.set({ series: [{ name: 'Healthy, V(0)', pts: pts0, slot: 1 }, { name: 'Sick, V(1)', pts: pts1, slot: 2 }], xLabel: 'Policy year t', zero: true, xName: 't =', tipX: v => n(v, 2), yDp: 0,
        refX: [{ x: st.t, name: 'derivative shown' }] });
      // derivative at t (just after any premium at t)
      const at = r.path.reduce((best, p) => (Math.abs(p[0] - st.t) < Math.abs(best[0] - st.t) - 1e-12 ? p : best));
      const idx = r.path.indexOf(at); const pp = (st.mode === 'annual' && Math.abs(st.t - Math.round(st.t)) < 1e-9) ? r.path[idx + 1] || at : at;
      const V0 = pp[1], V1 = pp[2], age = 50 + st.t, d = Math.log(1 + st.i);
      const t1 = d * V0, t2 = mu01(age) * (V1 - V0), t3 = mu02(age) * (st.S - V0);
      ro.textContent = '';
      ro.append(readout([
        [st.mode === 'annual' ? 'Annual premium P' : 'Premium rate P a year', n(Pm, 2), st.mode === 'annual' ? 'paid at t = 0, 1, …, 19 while healthy' : 'paid continuously while healthy'],
        [String.raw`\({}_{${n(st.t, 1)}}V^{(0)}\)` + (pp !== at ? ' just after premium' : ''), n(V0, 2)], [String.raw`\({}_{${n(st.t, 1)}}V^{(1)}\)`, n(V1, 2)],
      ]));
      out.textContent = '';
      const eq = h('div', { class: 'path-sum' });
      eq.innerHTML = String.raw`\[ \frac{d}{dt}{}_tV^{(0)} = \underbrace{${n(t1, 2)}}_{\delta V^{(0)}}` + (st.mode === 'cont' ? String.raw` + \underbrace{${n(0.95 * Pm, 2)}}_{0.95P}` : '') + String.raw` - \underbrace{${n(t2, 2)}}_{\mu^{01}(V^{(1)}-V^{(0)})} - \underbrace{${n(t3, 2)}}_{\mu^{02}(S-V^{(0)})} = ${n(t1 + (st.mode === 'cont' ? 0.95 * Pm : 0) - t2 - t3, 2)} \]`;
      out.append(eq);
      const note = h('p', { class: 'ex-note' });
      note.innerHTML = st.mode === 'annual'
        ? String.raw`At each premium date \({}_{t^-}V^{(0)} + 0.95P = {}_{t^+}V^{(0)}\): the curve steps up by \(0.95P\) going forward in time. Between dates there is no premium term in the derivative. \(V^{(1)}\) has no jumps because no premium is paid while sick.`
        : String.raw`With continuous premiums the premium appears in the derivative and there are no jumps. Switch to annual to see the saw-tooth.`;
      out.append(note); math(P.out);
    }
    run(); math(P.head);
  };

  /* ---------- joint lives: common shock and broken heart ---------- */
  EX.joint = function (host) {
    const st = { x: 65, y: 62, lam: 0.0005, bh: 1, i: 0.05 };
    const P = panel(host, 'Explorer: dependence between two lives',
      String.raw`Four states: both alive, only \((x)\), only \((y)\), both dead. The common shock \(\lambda\) kills both at once (and is taken out of the individual forces so each marginal stays SULT). The broken-heart factor raises the survivor's mortality after the first death.`);
    P.controls.append(
      slider({ label: 'Age of (x)', min: 50, max: 85, step: 1, value: st.x, onInput: v => { st.x = v; run(); } }),
      slider({ label: 'Age of (y)', min: 50, max: 85, step: 1, value: st.y, onInput: v => { st.y = v; run(); } }),
      slider({ ...WORDS.lam, min: 0, max: 0.005, step: 0.0001, value: st.lam, onInput: v => { st.lam = v; run(); } }),
      slider({ ...WORDS.bh, min: 1, max: 2, step: 0.05, value: st.bh, onInput: v => { st.bh = v; run(); } }),
      slider({ label: 'Interest rate', min: 0.01, max: 0.08, step: 0.005, value: st.i, fmt: v => n(100 * v, 1) + '%', onInput: v => { st.i = v; run(); } }));
    const ro = h('div'), ch = h('div'), out = h('div'); P.out.append(ro, ch, out);
    const C = chart(ch);
    function model(lam, bh) {
      const x = st.x, y = st.y, hh = 0.05, T = Math.max(20, 120 - Math.min(x, y));
      const muF = (i, j, age) => { const t = age - x; const mx = AM.mu(x + t), my = AM.mu(y + t);
        if (i === 0 && j === 1) return Math.max(0, my - lam); if (i === 0 && j === 2) return Math.max(0, mx - lam); if (i === 0 && j === 3) return lam;
        if (i === 1 && j === 3) return mx * bh; if (i === 2 && j === 3) return my * bh; return 0; };
      const E = AM.eulerKFE(4, muF, x, T, hh), per = Math.round(1 / hh), yrs = Math.floor(T);
      let axy = 0, ax = 0, ay = 0, both = 0; const v = 1 / (1 + st.i); const curves = { xy: [], x: [], y: [], ls: [] };
      for (let k = 0; k <= yrs; k++) { const p = E.P[k * per][0]; const vk = Math.pow(v, k); axy += vk * p[0]; ax += vk * (p[0] + p[1]); ay += vk * (p[0] + p[2]);
        curves.xy.push([k, p[0]]); curves.x.push([k, p[0] + p[1]]); curves.y.push([k, p[0] + p[2]]); curves.ls.push([k, 1 - p[3]]); }
      for (let k = 0; k < E.P.length - 1; k++) both += E.P[k][0][0] * lam * hh;
      return { axy, ax, ay, ls: ax + ay - axy, rev: ay - axy, both, curves };
    }
    function run() {
      const M = model(st.lam, st.bh), I = model(0, 1);
      C.set({ series: [{ name: '(x) alive', pts: M.curves.x, slot: 1 }, { name: '(y) alive', pts: M.curves.y, slot: 2 }, { name: 'Both alive', pts: M.curves.xy, slot: 3 }, { name: 'At least one alive', pts: M.curves.ls, slot: 4 }],
        xLabel: 'Years from now', yMin: 0, yMax: 1, xName: 't =', tipX: v => n(v, 0) });
      ro.textContent = '';
      ro.append(table(['Annuity-due, 1 a year', 'Independent SULT', 'This model', 'Change'], [
        [String.raw`\(\ddot a_{x}\)`, n(I.ax, 4), n(M.ax, 4), n(M.ax - I.ax, 4)], [String.raw`\(\ddot a_{y}\)`, n(I.ay, 4), n(M.ay, 4), n(M.ay - I.ay, 4)],
        [String.raw`\(\ddot a_{xy}\) (joint life)`, n(I.axy, 4), n(M.axy, 4), n(M.axy - I.axy, 4)], [String.raw`\(\ddot a_{\overline{xy}}\) (last survivor)`, n(I.ls, 4), n(M.ls, 4), n(M.ls - I.ls, 4)],
        [String.raw`\(\ddot a_{x|y}\) (reversionary to y)`, n(I.rev, 4), n(M.rev, 4), n(M.rev - I.rev, 4)],
        ['Probability both die together', '0', n(M.both, 5), ''],
      ]));
      out.textContent = '';
      const note = h('p', { class: 'ex-note' });
      note.innerHTML = String.raw`With only the common shock, \(\ddot a_x\) and \(\ddot a_y\) don't move (marginals are SULT) but \(\ddot a_{xy}\) rises: the lives are more likely to be alive together, so reversionary and last-survivor benefits are cheaper. The broken-heart factor does change the marginals: each life dies sooner once widowed. (Values use Euler with \(h=0.05\), so the independent column differs from the SULT table in the 3rd–4th decimal.)`;
      out.append(note); math(P.out);
    }
    run(); math(P.head);
  };

  /* ---------- profit test with zeroization ---------- */
  EX.profit = function (host) {
    const st = { x: 55, N: 3, S: 300000, G: 720, init: 100, ren: 0.05, w: 0.05, i: 0.05, r: 0.10, zero: false, pmT: 0.05 };
    const P = panel(host, 'Explorer: a term insurance profit test',
      String.raw`Per policy in force at the start of each year: \(Pr_t = ({}_{t-1}V + G - e_t)(1+i) - q\,S - p^{(\tau)}\,{}_tV\). Lapses happen at year ends with no surrender value. Turn on zeroization to set reserves that remove every negative cash flow after time 0.`);
    const gIn = numIn({ label: 'Annual premium G', value: st.G, step: 1, min: 0, onInput: v => { st.G = v; run(); } });
    const solveBtn = h('button', { type: 'button', class: 'btn small' }, 'Solve G for the target margin');
    P.controls.append(
      slider({ label: 'Issue age', hint: 'Age when the policy starts.', min: 30, max: 75, step: 1, value: st.x, onInput: v => { st.x = v; run(); } }),
      slider({ label: 'Term (years)', hint: 'How long the policy lasts.', min: 2, max: 10, step: 1, value: st.N, onInput: v => { st.N = v; run(); } }),
      slider({ label: 'Sum insured', hint: 'Paid if the policyholder dies during the term.', min: 50000, max: 1000000, step: 50000, value: st.S, fmt: v => n(v, 0), onInput: v => { st.S = v; run(); } }),
      gIn,
      slider({ label: 'Initial expense (time 0)', hint: 'What it costs the insurer to sell the policy. Paid once.', min: 0, max: 1000, step: 10, value: st.init, fmt: v => n(v, 0), onInput: v => { st.init = v; run(); } }),
      slider({ label: 'Renewal expense, % of each premium', hint: 'What it costs the insurer to run the policy each year.', min: 0, max: 0.15, step: 0.01, value: st.ren, fmt: v => n(100 * v, 0) + '%', onInput: v => { st.ren = v; run(); } }),
      slider({ label: 'Lapse rate at each year end', hint: v => `${num(100 * v)} in 100 policyholders cancel at the end of each year.`, min: 0, max: 0.2, step: 0.01, value: st.w, fmt: v => n(100 * v, 0) + '%', onInput: v => { st.w = v; run(); } }),
      slider({ label: 'Interest earned', hint: 'What the insurer earns on the money it holds.', min: 0, max: 0.1, step: 0.005, value: st.i, fmt: v => n(100 * v, 1) + '%', onInput: v => { st.i = v; run(); } }),
      slider({ label: 'Risk discount rate', hint: 'The return shareholders want. Future profits are discounted at this rate.', min: 0.02, max: 0.2, step: 0.005, value: st.r, fmt: v => n(100 * v, 1) + '%', onInput: v => { st.r = v; run(); } }),
      choice({ label: 'Reserves', options: [[false, 'None'], [true, 'Zeroized']], value: st.zero, onChange: v => { st.zero = v; run(); } }),
      slider({ label: 'Target profit margin (for the solver)', hint: 'Profit as a share of all premiums, in today’s money. The button finds the premium that gives it.', min: 0, max: 0.2, step: 0.005, value: st.pmT, fmt: v => n(100 * v, 1) + '%', onInput: v => { st.pmT = v; } }),
      solveBtn);
    solveBtn.addEventListener('click', () => {
      let lo = 0, hi = st.S; for (let k = 0; k < 100; k++) { const mid = (lo + hi) / 2; if (test(mid).pm < st.pmT) lo = mid; else hi = mid; }
      st.G = Math.round(hi * 100) / 100; gIn.set(st.G); run();
    });
    const ro = h('div'), ch = h('div'), out = h('div'); P.out.append(ro, ch, out);
    const C = chart(ch);
    function test(G) {
      const N = st.N, q = t => AM.qx(st.x + t - 1), pt = t => (1 - q(t)) * (t < N ? 1 - st.w : 1);
      const V = new Array(N + 1).fill(0);
      if (st.zero) for (let t = N; t >= 1; t--) { const need = (q(t) * st.S + pt(t) * V[t]) / (1 + st.i) - G * (1 - st.ren); V[t - 1] = Math.max(0, need); }
      const pr = [-st.init - V[0]];
      for (let t = 1; t <= N; t++) pr.push((V[t - 1] + G * (1 - st.ren)) * (1 + st.i) - q(t) * st.S - pt(t) * V[t]);
      const ip = [1]; for (let t = 1; t < N; t++) ip.push(ip[t - 1] * pt(t));
      const sig = pr.map((p, t) => (t === 0 ? p : ip[t - 1] * p));
      const npv = AM.npv(sig, st.r); let ep = 0; for (let t = 1; t <= N; t++) ep += ip[t - 1] * G * Math.pow(1 + st.r, -(t - 1));
      const changes = sig.slice(1).reduce((c, x, k) => c + ((sig[k] < 0) !== (x < 0) && Math.abs(x) > 1e-9 ? 1 : 0), 0);
      return { V, pr, ip, sig, npv, pm: npv / ep, irr: AM.irr(sig), dpp: AM.dpp(sig, st.r), changes, q };
    }
    function run() {
      const R = test(st.G);
      C.set({ bars: R.sig.map((v, t) => ({ x: t, y: v, label: String(t), slot: v < 0 ? 2 : 1 })), barName: 'Profit signature', zero: true, xName: 'Time', tipX: v => String(v), tipY: v => n(v, 2), height: 220 });
      ro.textContent = '';
      ro.append(readout([
        ['NPV at the risk discount rate', n(R.npv, 2)], ['Profit margin', n(100 * R.pm, 2) + '%'],
        ['IRR', Number.isFinite(R.irr) ? n(100 * R.irr, 2) + '%' : 'none', R.changes > 1 ? `${R.changes} sign changes: IRR may not be unique` : ''],
        ['Discounted payback', R.dpp === null ? 'never' : 'year ' + R.dpp],
      ]));
      out.textContent = '';
      const rows = [['0', '', st.zero ? n(R.V[0], 2) : '0', n(R.pr[0], 2), '1', n(R.sig[0], 2)]];
      for (let t = 1; t <= st.N; t++) rows.push({ cells: [String(t), n(R.q(t), 6), n(R.V[t], 2), n(R.pr[t], 2), n(R.ip[t - 1], 6), n(R.sig[t], 2)], cls: R.pr[t] < -1e-9 ? 'neg' : '' });
      out.append(table([String.raw`\(t\)`, String.raw`\(q_{x+t-1}\)`, String.raw`\({}_tV\)`, String.raw`\(Pr_t\)`, String.raw`\({}_{t-1}p^{(\tau)}\)`, String.raw`\(\Pi_t\)`], rows));
      const note = h('p', { class: 'ex-note' });
      note.innerHTML = String.raw`Bars use the second color when negative. With zeroization on, NPV falls when the earned rate is below the risk discount rate (money is locked in reserves earning ${n(100 * st.i, 1)}% while shareholders want ${n(100 * st.r, 1)}%), and rises when it is above. Try setting the earned rate above the discount rate.`;
      out.append(note); math(P.out);
    }
    run(); math(P.head);
  };

  /* ---------- pension funding: PUC vs TUC by age ---------- */
  EX.pension = function (host) {
    const st = { e: 30, g: 0.03, i: 0.05, acc: 0.016, x: 50 };
    const P = panel(host, 'Explorer: normal cost rates over a career',
      String.raw`A member joins at the entry age, has a 3-year final average salary plan with accrual rate \(\alpha\), retires at 65 (pension monthly in advance, \(\ddot a^{(12)}_{65}\approx \ddot a_{65}-\tfrac{11}{24}\)), and leaves early only by death (no benefit).`);
    const xs = slider({ label: 'Age shown in the table', min: 30, max: 64, step: 1, value: st.x, onInput: v => { st.x = v; run(); } });
    P.controls.append(
      slider({ label: 'Entry age', hint: 'Age when the member joined the plan.', min: 20, max: 50, step: 1, value: st.e, onInput: v => { st.e = v; if (st.x < v) { st.x = v; xs.set(v); } run(); } }),
      slider({ label: 'Salary growth', hint: 'The raise each year.', min: 0, max: 0.06, step: 0.005, value: st.g, fmt: v => n(100 * v, 1) + '%', onInput: v => { st.g = v; run(); } }),
      slider({ label: 'Interest rate', min: 0.02, max: 0.08, step: 0.005, value: st.i, fmt: v => n(100 * v, 1) + '%', onInput: v => { st.i = v; run(); } }),
      slider({ label: String.raw`Accrual rate \(\alpha\)`, hint: v => `Each year worked adds ${n(100 * v, 1)}% of the final average salary to the yearly pension.`, min: 0.01, max: 0.025, step: 0.001, value: st.acc, fmt: v => n(100 * v, 1) + '%', onInput: v => { st.acc = v; run(); } }), xs);
    const ch = h('div'), out = h('div'); P.out.append(ch, out);
    const C = chart(ch);
    function calc() {
      const a12 = AM.aDue(65, st.i) - 11 / 24, S = y => Math.pow(1 + st.g, y - st.e);
      const F = x => Math.pow(1 + st.i, -(65 - x)) * AM.tpx(x, 65 - x) * a12;
      const FAS65 = (S(62) + S(63) + S(64)) / 3, FASat = x => (S(x - 3) + S(x - 2) + S(x - 1)) / 3;
      const rows = [];
      for (let x = st.e; x <= 64; x++) {
        const puc = st.acc * FAS65 * F(x), tuc = st.acc * ((x + 1 - st.e) * FASat(x + 1) - (x - st.e) * FASat(x)) * F(x);
        rows.push({ x, puc, tuc, pucR: puc / S(x), tucR: tuc / S(x), alP: st.acc * (x - st.e) * FAS65 * F(x), alT: st.acc * (x - st.e) * FASat(x) * F(x), F: F(x), Sx: S(x) });
      }
      return rows;
    }
    function run() {
      if (st.x < st.e) st.x = st.e;
      const R = calc();
      C.set({ series: [{ name: 'PUC normal cost rate', pts: R.map(r => [r.x, 100 * r.pucR]), slot: 1 }, { name: 'TUC normal cost rate', pts: R.map(r => [r.x, 100 * r.tucR]), slot: 2 }],
        xLabel: 'Age', yLabel: '% of salary', zero: true, xName: 'Age', tipX: v => n(v, 0), tipY: v => n(v, 2) + '%', refX: [{ x: st.x, name: '' }] });
      const r = R.find(z => z.x === st.x) || R[0];
      out.textContent = '';
      out.append(table(['At age ' + r.x + ' (salary 1 this year)', 'PUC', 'TUC'], [
        ['Actuarial liability (per unit of current salary)', n(r.alP / r.Sx, 4), n(r.alT / r.Sx, 4)],
        ['Normal cost rate', n(100 * r.pucR, 3) + '%', n(100 * r.tucR, 3) + '%'],
        [String.raw`Deferred annuity factor \(v^{65-x}\,{}_{65-x}p_x\,\ddot a^{(12)}_{65}\)`, n(r.F, 5), n(r.F, 5)],
      ]));
      const e0 = R[0];
      const note = h('p', { class: 'ex-note' });
      note.innerHTML = String.raw`At entry the AL is 0 under both methods, but the normal cost is not: PUC ${n(100 * e0.pucR, 2)}%, TUC ${n(100 * e0.tucR, 2)}%. TUC starts lower and rises steeply because each year's cost includes the salary increase on all past service; PUC pre-funds salary growth, so its rate is flatter. Set salary growth to 0% and the two methods coincide.`;
      out.append(note); math(P.out);
    }
    run(); math(P.head);
  };

  /* ---------- universal life account values ---------- */
  EX.ul = function (host) {
    const st = { type: 'A', x: 45, FA: 250000, P: 4000, payTo: 40, ec: 220, mult: 1.2, ic: 0.045, cor: 1.25 };
    const P = panel(host, 'Explorer: universal life account value',
      String.raw`Each year: premium in, expense charge and COI out, then credited interest. Type A pays the face amount (COI on \(FA-AV\)); Type B pays \(AV+\)ADB (COI on the ADB). COI uses SULT times a multiplier, discounted at 4%. The death benefit is at least the corridor factor times the year-end AV.`);
    P.controls.append(
      choice({ label: 'Policy type', options: [['A', 'Type A'], ['B', 'Type B']], value: st.type, onChange: v => { st.type = v; run(); } }),
      slider({ label: 'Issue age', hint: 'Age when the policy starts.', min: 25, max: 65, step: 1, value: st.x, onInput: v => { st.x = v; run(); } }),
      slider({ label: 'Face amount (A) or ADB (B)', hint: 'Type A: the total paid on death. Type B: the additional death benefit (ADB), paid on top of the account.', min: 50000, max: 500000, step: 10000, value: st.FA, fmt: v => n(v, 0), onInput: v => { st.FA = v; run(); } }),
      slider({ label: 'Annual premium', hint: 'Paid into the account at the start of each year.', min: 0, max: 15000, step: 100, value: st.P, fmt: v => n(v, 0), onInput: v => { st.P = v; run(); } }),
      slider({ label: 'Premiums paid for (years)', hint: 'After this, no more money goes in.', min: 1, max: 55, step: 1, value: st.payTo, onInput: v => { st.payTo = v; run(); } }),
      slider({ label: 'Expense charge a year', hint: 'Taken out of the account each year.', min: 0, max: 600, step: 10, value: st.ec, fmt: v => n(v, 0), onInput: v => { st.ec = v; run(); } }),
      slider({ label: 'Cost of insurance (COI) rate', hint: v => (Math.abs(v - 1) < 1e-9 ? 'The same as the standard mortality table (SULT).' : `The insurer charges for ${n(100 * Math.abs(v - 1), 0)}% ${v > 1 ? 'more' : 'fewer'} deaths than the standard table (SULT).`), min: 0.8, max: 2, step: 0.05, value: st.mult, fmt: v => n(v, 2) + '×', onInput: v => { st.mult = v; run(); } }),
      slider({ label: 'Credited interest', hint: 'Interest the insurer adds to the account each year.', min: 0, max: 0.08, step: 0.0025, value: st.ic, fmt: v => n(100 * v, 2) + '%', onInput: v => { st.ic = v; run(); } }),
      slider({ label: 'Corridor factor', hint: v => `The death benefit must be at least ${n(v, 2)} times the account value.`, min: 1, max: 2.5, step: 0.05, value: st.cor, fmt: v => n(v, 2), onInput: v => { st.cor = v; run(); } }));
    const ro = h('div'), ch = h('div'), out = h('div'); P.out.append(ro, ch, out);
    const C = chart(ch);
    function project() {
      let AV = 0; const rows = [], pts = [[0, 0]]; let lapse = null, corYear = null;
      for (let t = 1; t <= 100 - st.x; t++) {
        const k = st.mult * AM.qx(st.x + t - 1) / 1.04, Pm = t <= st.payTo ? st.P : 0, ic = 1 + st.ic, start = AV + Pm - st.ec;
        let AVn, coi, DB;
        if (st.type === 'A') {
          AVn = (start - k * st.FA) * ic / (1 - k * ic); DB = st.FA;
          if (st.cor * AVn > st.FA) { AVn = start * ic / (1 + k * (st.cor - 1) * ic); DB = st.cor * AVn; if (corYear === null) corYear = t; }
          coi = k * (DB - AVn);
        } else {
          coi = k * st.FA; AVn = (start - coi) * ic; DB = AVn + st.FA;
          if (st.cor * AVn > AVn + st.FA) { AVn = start * ic / (1 + k * (st.cor - 1) * ic); DB = st.cor * AVn; coi = k * (st.cor - 1) * AVn; if (corYear === null) corYear = t; }
        }
        const after = start - coi;
        if (after < 0) { lapse = t; break; }
        pts.push([t - 1 + 0.001, after]); pts.push([t, AVn]);
        rows.push({ t, age: st.x + t - 1, Pm, coi, int: after * st.ic, AV: AVn, DB });
        AV = AVn;
      }
      return { rows, pts, lapse, corYear };
    }
    function run() {
      const R = project();
      C.set({ series: [{ name: 'Account value', pts: R.pts, slot: 1 }], xLabel: 'Policy year', xName: 'Year', tipX: v => n(Math.round(v * 100) / 100, 2), yDp: 0, zero: true,
        refX: R.lapse ? [{ x: R.lapse - 1, name: 'lapses' }] : [] });
      ro.textContent = '';
      const last = R.rows[R.rows.length - 1];
      ro.append(readout([
        ['Year-1 COI', R.rows[0] ? n(R.rows[0].coi, 2) : '—'], ['Year-1 AV', R.rows[0] ? n(R.rows[0].AV, 2) : '—'],
        ['Policy status', R.lapse ? `AV runs out in year ${R.lapse} (age ${st.x + R.lapse - 1})` : 'In force to age 100', R.lapse ? 'A no-lapse guarantee would keep it in force: the insurer would pay for that cover.' : ''],
        ['Corridor first binds', R.corYear ? 'year ' + R.corYear : 'never'],
      ]));
      out.textContent = '';
      const show = R.rows.filter((r, i) => i < 5 || (i + 1) % 5 === 0 || i === R.rows.length - 1);
      out.append(table(['Year', 'Age', 'Premium', 'COI', 'Interest', String.raw`\(AV_t\)`, 'Death benefit'], show.map(r => [String(r.t), String(r.age), n(r.Pm, 0), n(r.coi, 2), n(r.int, 2), n(r.AV, 2), n(r.DB, 0)])));
      const note = h('p', { class: 'ex-note' });
      note.innerHTML = String.raw`The saw-tooth: at the start of each year the AV jumps by premium minus charges, then grows with interest. Under Type A the COI falls as the AV grows (smaller sum at risk); under Type B it rises with age because the amount at risk never shrinks. Stop premiums early to see the AV run out.`;
      out.append(note); math(P.out);
    }
    run(); math(P.head);
  };

  /* ---------- GMMB pricing, hedging and discrete rebalancing ---------- */
  EX.gmmb = function (host) {
    const st = { F0: 98, G: 100, m: 0.025, T: 10, r: 0.035, sig: 0.2, age: 60, muRW: 0.07, freq: 12, seed: 1 };
    const P = panel(host, 'Explorer: pricing and hedging a maturity guarantee',
      String.raw`The GMMB pays \(\max(G-F_T,0)\) at \(T\) if alive, with \(F_T = F_0(1-m)^T S_T/S_0\). It is a put on an asset worth \(F_0(1-m)^T\) today, times the survival probability. The second panel simulates delta hedging with rebalancing at fixed intervals.`);
    P.controls.append(
      slider({ label: 'Fund at issue', hint: 'The contract guarantees at least 100 at the end.', min: 60, max: 140, step: 1, value: st.F0, fmt: v => n(v, 0), onInput: v => { st.F0 = v; run(); } }),
      slider({ label: String.raw`Annual charge \(m\)`, hint: 'Taken out of the fund each year.', min: 0, max: 0.04, step: 0.0025, value: st.m, fmt: v => n(100 * v, 2) + '%', onInput: v => { st.m = v; run(); } }),
      slider({ label: String.raw`Term \(T\) (years)`, hint: 'When the guarantee pays.', min: 1, max: 20, step: 1, value: st.T, onInput: v => { st.T = v; run(); } }),
      slider({ label: String.raw`Risk-free rate \(r\)`, hint: 'Interest on money that takes no risk. The price uses it.', min: 0, max: 0.08, step: 0.0025, value: st.r, fmt: v => n(100 * v, 2) + '%', onInput: v => { st.r = v; run(); } }),
      slider({ label: String.raw`Volatility \(\sigma\)`, hint: 'How much the fund jumps about in a year.', min: 0.05, max: 0.4, step: 0.01, value: st.sig, fmt: v => n(100 * v, 0) + '%', onInput: v => { st.sig = v; run(); } }),
      slider({ label: 'Age at issue', hint: 'The guarantee pays only if the policyholder is alive at the end.', min: 40, max: 80, step: 1, value: st.age, onInput: v => { st.age = v; run(); } }),
      slider({ label: 'Real-world growth of the fund', hint: 'The log-return a year, on average. It changes the chance of a claim, but not the price.', min: 0, max: 0.12, step: 0.005, value: st.muRW, fmt: v => n(100 * v, 1) + '%', onInput: v => { st.muRW = v; run(); } }));
    const ro = h('div'), ch1 = h('div'), mid = h('div'), simCtl = h('div', { class: 'ex-controls' }), ch2 = h('div'), simOut = h('div');
    P.out.append(ro, ch1, mid, simCtl, ch2, simOut);
    const C1 = chart(ch1), C2 = chart(ch2);
    simCtl.append(
      choice({ label: 'Rebalance every', options: [[1, 'year'], [4, 'quarter'], [12, 'month'], [52, 'week']], value: st.freq, onChange: v => { st.freq = v; sim(); } }),
      h('button', { type: 'button', class: 'btn small', onclick: () => { st.seed++; sim(); } }, 'New set of paths'));
    function run() {
      const Fadj = st.F0 * Math.pow(1 - st.m, st.T), b = AM.bsPut(Fadj, st.G, st.r, st.sig, st.T), p = AM.tpx(st.age, st.T);
      const z = (Math.log(st.G / Fadj) - st.muRW * st.T) / (st.sig * Math.sqrt(st.T));
      let unit = 0; for (let k = 1; k <= st.T; k++) unit += AM.tpx(st.age, k) * st.F0 * Math.pow(1 - st.m, k - 1);
      ro.textContent = '';
      ro.append(readout([
        [String.raw`Adjusted fund \(F_0(1-m)^T\)`, n(Fadj, 3)], [String.raw`\(d_1,\ d_2\)`, n(b.d1, 4) + ',  ' + n(b.d2, 4)],
        ['Put value (per life alive at T)', n(b.price, 4)], [String.raw`GMMB cost \(= {}_Tp_x\times\) put`, n(p * b.price, 4), String.raw`\({}_Tp_x = \) ` + n(p, 5)],
        ['Hedge: fund position', n(p * b.stock, 4), 'short, because the liability rises as the fund falls'], ['Hedge: bond position', n(p * b.bond, 4)],
        [String.raw`Risk-neutral \(\Pr(F_T&lt;G)=\Phi(-d_2)\)`, n(b.Nmd2, 4)], ['Real-world Pr(claim), with survival', n(p * AM.Phi(z), 4), 'real-world Pr(F_T < G) = ' + n(AM.Phi(z), 4)],
        ['Charge needed to fund it', n(100 * p * b.price / unit, 3) + '% a year', 'of the fund, deducted at each year end'],
      ]));
      const pts = [], tang = [], S0 = Fadj, delta = -b.Nmd1;
      for (let k = 0; k <= 80; k++) { const S = S0 * (0.3 + 1.7 * k / 80); const bb = AM.bsPut(S, st.G, st.r, st.sig, st.T); pts.push([S, p * bb.price]); tang.push([S, p * (b.price + delta * (S - S0))]); }
      C1.set({ series: [{ name: 'GMMB value', pts, slot: 1 }, { name: 'Hedge portfolio (fixed holdings)', pts: tang, slot: 2 }], mark: { x: S0, y: p * b.price },
        xLabel: 'Adjusted fund value today', xName: 'Fund', tipX: v => n(v, 1), yDp: 3, yMin: 0 });
      mid.textContent = '';
      const note = h('p', { class: 'ex-note' });
      note.innerHTML = String.raw`The hedge is the tangent at today's fund value (black dot). The guarantee curves above it on both sides (convexity, or gamma), so if the fund jumps before you rebalance, the hedge is worth less than the guarantee. That shortfall is the cost of discrete rebalancing, simulated below (no mortality or charges; real-world drift as set above).`;
      mid.append(note); math(P.out);
      clearTimeout(simTimer); simTimer = setTimeout(sim, 150);
    }
    let simTimer = null;
    function sim() {
      const rnd = AM.seeded(1000 + st.seed), K = st.G, T = st.T, r = st.r, sg = st.sig, steps = Math.max(1, Math.round(T * st.freq)), dt = T / steps;
      const S0 = st.F0 * Math.pow(1 - st.m, T), price0 = AM.bsPut(S0, K, r, sg, T).price, errs = [];
      const normal = () => { let u = 0, v = 0; while (u === 0) u = rnd(); v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
      for (let path = 0; path < 400; path++) {
        let S = S0, b0 = AM.bsPut(S, K, r, sg, T), a = -b0.Nmd1, B = price0 - a * S;
        for (let k = 1; k <= steps; k++) {
          S *= Math.exp(st.muRW * dt + sg * Math.sqrt(dt) * normal()); B *= Math.exp(r * dt);
          const val = a * S + B;
          if (k < steps) { const bb = AM.bsPut(S, K, r, sg, T - k * dt); a = -bb.Nmd1; B = val - a * S; }
          else errs.push((Math.max(K - S, 0) - val) * Math.exp(-r * T));
        }
      }
      const mean = errs.reduce((x, y) => x + y, 0) / errs.length, sd = Math.sqrt(errs.reduce((x, y) => x + (y - mean) * (y - mean), 0) / (errs.length - 1));
      const sorted = errs.slice().sort((x, y) => x - y), pctl = q => sorted[Math.floor(q * (sorted.length - 1))];
      const lo = pctl(0.005), hi = pctl(0.995), nb = 24, w = (hi - lo) / nb || 1, bins = new Array(nb).fill(0);
      errs.forEach(e => { const k = Math.min(nb - 1, Math.max(0, Math.floor((e - lo) / w))); bins[k]++; });
      C2.set({ bars: bins.map((c, k) => ({ x: k, y: c, label: (k % 6 === 0) ? n(lo + k * w, 1) : '' })), barName: 'Paths', barSlot: 3, tipX: k => `${n(lo + k * w, 2)} to ${n(lo + (k + 1) * w, 2)}`, xName: 'Shortfall', tipY: v => n(v, 0) + ' paths', height: 200 });
      simOut.textContent = '';
      simOut.append(readout([
        ['Hedge shortfall, PV (mean)', n(mean, 3), 'positive = insurer must add money'], ['Standard deviation', n(sd, 3), `${n(100 * sd / price0, 1)}% of the option price ${n(price0, 3)}`],
        ['5th to 95th percentile', `${n(pctl(0.05), 2)} to ${n(pctl(0.95), 2)}`],
      ]));
      const note = h('p', { class: 'ex-note' });
      note.textContent = 'Histogram of the present value of (payoff minus hedge portfolio at maturity) over 400 simulated paths. Rebalancing four times as often roughly halves the spread; it never removes it.';
      simOut.append(note);
    }
    run(); math(P.head);
  };

  window.EXPLORERS = EX;
  // Labels near the edge of a small screen: slide them back inside the picture.
  function keepInside(svg, W) {
    svg.querySelectorAll('.mark-label, .bv').forEach(t => {
      let b; try { b = t.getBBox(); } catch (e) { return; }
      const sh = b.x < 2 ? 2 - b.x : b.x + b.width > W - 2 ? W - 2 - b.x - b.width : 0;
      if (sh) t.setAttribute('transform', `translate(${sh.toFixed(1)},0)`);
    });
  }
  window.UI = { h, keepInside, slider, WORDS, choice, numIn, table, readout, chart, panel };
})();

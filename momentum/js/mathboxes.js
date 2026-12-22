/* Momentum: answer boxes for math. A typed box with math keys and a live "reads as" line, and a grid where you drag points to draw a graph. */
(function (root) {
  'use strict';
  const MO = root.MO, F = MO.fig, esc = MO.esc, strip = s => s.replace(/<[^>]+>/g, '');
  // key on the button → [what it types, how far back to put the cursor, spoken name]
  const KEY = { '−': ['−', 0, 'Minus sign'], '/': ['/', 0, 'Fraction bar'], '^': ['^', 0, 'To a power'], '√': ['√()', 1, 'Square root'], 'π': ['π', 0, 'Pi'], '( )': ['()', 1, 'Parentheses'], '±': ['±', 0, 'Plus or minus'], ',': [', ', 0, 'Comma'], '<': [' < ', 0, 'Less than'], '≤': [' ≤ ', 0, 'Less than or equal to'], '>': [' > ', 0, 'Greater than'], '≥': [' ≥ ', 0, 'Greater than or equal to'], or: [' or ', 0, 'Or'], '|x|': ['||', 1, 'Absolute value'], ln: ['ln()', 1, 'Natural log'], e: ['e^()', 1, 'e to a power'] };
  const NAME = { '^': 'x<sup>n</sup>', '/': '<span class="fr"><span>a</span><span>b</span></span>', e: 'e<sup>x</sup>' };
  const keysFor = a => [...new Set(keysOf(a))], keysOf = a => (a.k === 'val' ? ['−', '/'].concat(a.form === 'exact' ? ['√', 'π'] : [], a.keys || []) : a.k === 'alg' ? (a.vars || ['x']).concat(['−', '^', '/', '( )'], a.keys || []) : a.k === 'pt' ? ['( )', ',', '−', '/'] : a.k === 'set' ? [',', '−', '/'].concat(a.keys || []) : ['<', '≤', '>', '≥', '−', '/', 'or']);
  const HOLD = { pt: '(x, y)', set: '', ineq: '', alg: '', val: '' };

  function typedBox(a, id, one) {
    const lab = a.label ? MO.t(a.label) : one ? 'Your answer' : 'Answer', f = a.k === 'val' ? 'n' : 's';
    return `<div class="num mbox" data-kind="${a.k}"><label for="${id}">${lab}</label><div class="num-row">${a.lead || a.pre ? `<span class="unit-fixed lead">${a.lead ? `<span class="m">${MO.eq(a.lead)}</span>` : a.pre}</span>` : ''}<input id="${id}" class="${f}${a.k === 'val' ? '' : ' wide'}" type="text" inputmode="${a.k === 'val' && a.form !== 'exact' ? 'decimal' : 'text'}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="70"${HOLD[a.k] ? ` placeholder="${HOLD[a.k]}"` : ''}>${a.suf ? `<span class="unit-fixed">${a.suf}</span>` : ''}</div>
      <p class="reads" hidden></p><div class="keys">${keysFor(a).map(k => `<button type="button" data-ins="${esc(k)}"${KEY[k] ? ` aria-label="${KEY[k][2]}"` : ''}>${NAME[k] || (KEY[k] ? k : `<i>${k}</i>`)}</button>`).join('')}</div></div>`;
  }
  const readsAs = (a, s) => {
    if (!/[/^√|²³*]|sqrt|\)\s*\(|\d\s+\d|pi|±/.test(s) || !['val', 'alg', 'set'].includes(a.k)) return '';
    const bits = a.k === 'set' ? s.split(/,|\bor\b/) : s.split('='); const l = bits.map(b => { b = b.trim(); if (a.k === 'val' && /^-?\d+\s+\d+\/\d+$/.test(MO.normal(b))) return MO.eq(b.replace(/(\d+)\s+(\d+)\/(\d+)/, '$1frac{$2}{$3}')); const pm = /^(.*)±(.*)$/.exec(b), t = MO.parse(pm ? pm[1] + '+' + pm[2] : b); return t ? MO.eq(MO.show(t)).replace(pm ? '+' : '\u0000', '±') : null; });
    return l.every(Boolean) ? 'Reads as <span class="m">' + l.join(a.k === 'set' ? ', ' : ' = ') + '</span>' : '';
  };

  /* ---------- the drag-the-points grid ---------- */
  const W = 320, PAD = 16;
  function graphBox(a) {
    const what = { point: 'Drag the point to where it belongs.', line: 'Drag the two points. The line goes through both.', parab: 'Drag V to the vertex, then drag the other point to shape the curve.' }[a.shape];
    return `<div class="gbox" data-kind="graph">${a.label ? `<p class="lab">${MO.t(a.label)}</p>` : ''}<svg class="gsvg" viewBox="0 0 ${W} ${W}" role="group" aria-label="Coordinate grid from −${a.r} to ${a.r}. Each point can be moved with the arrow keys."><g class="gg"></g><g class="gc"></g><g class="gh"></g></svg><p class="gsay" aria-live="polite">${what}</p></div>`;
  }
  function graphWire(a, el, put) {
    const svg = el.querySelector('.gsvg'), r = a.r, k = (W - 2 * PAD) / (2 * r), X = v => PAD + (v + r) * k, Y = v => W - PAD - (v + r) * k, g = MO.graphStart(a), nm = a.shape === 'parab' ? ['V', ''] : ['', '']; let grid = '';
    for (let v = -r; v <= r; v++) grid += F.line(X(v), Y(-r), X(v), Y(r), 'line', 1) + F.line(X(-r), Y(v), X(r), Y(v), 'line', 1);
    grid += F.arr(X(-r), Y(0), X(r) + 10, Y(0), 'ink', 1.8) + F.arr(X(0), Y(-r), X(0), Y(r) - 10, 'ink', 1.8); const st = r > 7 ? 4 : 2; for (let v = -r + (r % st); v <= r; v += st) if (v) grid += F.h(X(v), Y(0) + 15, MO.g(v), { z: 12, c: 'dim' }) + F.h(X(0) - 6, Y(v) + 4, MO.g(v), { z: 12, c: 'dim', a: 'end' });
    svg.querySelector('.gg').innerHTML = grid + F.h(X(r) + 2, Y(0) - 9, F.it('x'), { z: 15, a: 'end' }) + F.h(X(0) + 9, Y(r) + 4, F.it('y'), { z: 15, a: 'start' });
    svg.querySelector('.gh').innerHTML = g.map((_, i) => `<g class="gp" tabindex="0" role="button" data-p="${i}"><circle r="20" fill="transparent"/><circle class="gd" r="9" fill="var(--${i ? 'orange' : 'blue'})" stroke="var(--bg)" stroke-width="2.5"/>${nm[i] ? `<text y="4.5" text-anchor="middle" font-size="12" font-weight="700" fill="var(--on)">${nm[i]}</text>` : ''}</g>`).join('');
    const hs = [...svg.querySelectorAll('.gp')], say = el.querySelector('.gsay'), P = p => `(${MO.g(p[0])}, ${MO.g(p[1])})`;
    const draw = () => {
      const s = MO.shapeOf(a.shape, g); let c = '';
      if (s && a.shape !== 'point') { if (s.x !== undefined) c = F.line(X(s.x), Y(-r), X(s.x), Y(r), 'blue', 3.4); else { const f = a.shape === 'line' ? x => s.m * x + s.b : x => s.a * (x - s.h) * (x - s.h) + s.v, pts = []; for (let i = 0; i <= 200; i++) { const x = -r + 2 * r * i / 200, y = f(x); if (Math.abs(y) <= r + 0.3) pts.push([X(x), Y(y)]); } if (pts.length > 1) c = F.path(pts, 'blue', 3.4); } }
      svg.querySelector('.gc').innerHTML = c; hs.forEach((h, i) => { h.setAttribute('transform', `translate(${X(g[i][0])} ${Y(g[i][1])})`); h.setAttribute('aria-label', (nm[i] ? 'Vertex' : 'Point') + ' at ' + P(g[i])); });
    };
    const move = (i, x, y) => { x = Math.max(-r, Math.min(r, Math.round(x))); y = Math.max(-r, Math.min(r, Math.round(y))); if (g[i][0] === x && g[i][1] === y) return; if (a.shape === 'parab' && i === 0) { g[1][0] = Math.max(-r, Math.min(r, g[1][0] + x - g[0][0])); g[1][1] = Math.max(-r, Math.min(r, g[1][1] + y - g[0][1])); if (g[1][0] === x) g[1][0] = x + (x < r ? 1 : -1); } g[i] = [x, y]; draw(); say.textContent = a.shape === 'point' ? 'Your point: ' + P(g[0]) : a.shape === 'line' ? `Your line goes through ${P(g[0])} and ${P(g[1])}.` : `Vertex ${P(g[0])}, passing through ${P(g[1])}.`; put({ g: g.map(p => p.slice()) }); };
    const at = e => { const b = svg.getBoundingClientRect(); return [((e.clientX - b.left) / b.width * W - PAD) / k - r, r - ((e.clientY - b.top) / b.height * W - PAD) / k]; }; let held = -1;
    svg.addEventListener('pointerdown', e => { if (el.classList.contains('locked')) return; const [x, y] = at(e), d = g.map(p => Math.hypot(p[0] - x, p[1] - y)), i = d.indexOf(Math.min(...d)); held = i; svg.setPointerCapture(e.pointerId); e.preventDefault(); hs[i].focus({ preventScroll: true }); move(i, x, y); });
    svg.addEventListener('pointermove', e => { if (held >= 0) move(held, ...at(e)); }); ['pointerup', 'pointercancel'].forEach(n => svg.addEventListener(n, () => { held = -1; }));
    svg.addEventListener('keydown', e => { const h = e.target.closest('.gp'), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!h || !d || el.classList.contains('locked')) return; e.preventDefault(); const i = +h.dataset.p; move(i, g[i][0] + d[0], g[i][1] + d[1]); });
    draw(); return { set(v) { v.forEach((p, i) => move(i, p[0], p[1])); if (a.shape === 'parab') move(1, v[1][0], v[1][1]); } };
  }

  MO.boxes = {
    html: (a, id, one) => (a.k === 'graph' ? graphBox(a) : typedBox(a, id, one)),
    wire(a, el, put) {
      if (a.k === 'graph') { el.graph = graphWire(a, el, put); return; }
      const x = el.querySelector('input'), f = a.k === 'val' ? 'n' : 's', reads = el.querySelector('.reads'); const sync = () => { const h = readsAs(a, x.value); reads.innerHTML = h; reads.hidden = !h; put({ [f]: x.value }); };
      x.addEventListener('input', sync);
      el.addEventListener('mousedown', e => { if (e.target.closest('[data-ins]')) e.preventDefault(); }); // keep the cursor where it was
      el.addEventListener('click', e => { const b = e.target.closest('[data-ins]'); if (!b) return; const [s, back] = KEY[b.dataset.ins] || [b.dataset.ins, 0], i = x.selectionStart == null ? x.value.length : x.selectionStart, j = x.selectionEnd == null ? i : x.selectionEnd, sel = x.value.slice(i, j), put2 = back && sel ? s.slice(0, -back) + sel + s.slice(-back) : s; x.value = x.value.slice(0, i) + put2 + x.value.slice(j); x.focus(); const c = i + put2.length - (back && !sel ? back : 0); x.setSelectionRange(c, c); sync(); });
    }
  };
  MO.plainText = strip;
})(window);

// The map: provinces, pieces, names, marks and order arrows; zooming, dragging and tapping.
//
// The map is drawn in its own units (1240 by 1040). "k" is how many screen pixels one unit covers, so it is
// small on a phone. Pieces, names, stars and arrows are scaled up when k is small: they keep a readable size
// on the screen while the land around them shrinks.
(function (root) {
'use strict';
const { D, E, SHAPES: S, Faces } = root, { N, P, SC, IDS } = D, { base } = E;

let svg;                       // the drawing
let L = {};                    // its layers, by name
let tap = () => { };           // called with a province when one is tapped
let view = [0, 0, S.W, S.H];   // the part of the map on show: left, top, width, height
let k = 1;                     // screen pixels per map unit
let grow = 1;                  // how much pieces, stars and arrows are scaled up
let named = 0;                 // the scale the names were last placed for
let aim = null;                // what the view was last asked to show, until the player moves the map by hand
let lit = new Set();           // provinces highlighted now
let locked = false;            // while the orders are being opened, the map cannot be dragged or tapped
let drawn = { list: [], now: [], opt: {}, orders: null, marks: [], style: [] }; // what was drawn last, so it can be redrawn at a new size

const spot = l => (S.spot[l] || S.spot[base(l)]).u;
const small = () => svg.clientWidth < 620;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

const PIECE_PX = 24;  // a piece is never narrower than this on the screen, unless the map is shown very small
const NAME_PX = 10.5; // a name is never lower than this; if it does not fit it is left out

function mount(host, onTap) {
  tap = onTap;
  const land = IDS.filter(i => S.land[i]);
  const path = (cls, i, d) => `<path class="${cls}" data-z="${i}" d="${d}"/>`;
  // sea all round, also beyond the edges of the map, for screens of another shape
  const sheet = (fill, more = '') => `<rect ${more} x="-900" y="-900" width="${S.W + 1800}" height="${S.H + 1800}" fill="${fill}"/>`;
  host.innerHTML = `<svg id="board" role="application" aria-label="Map of Europe. Tap one of your units to give it an order.">
<defs>
<pattern id="wave" width="26" height="12" patternUnits="userSpaceOnUse"><path d="M0 6Q6.500 1 13 6T26 6" fill="none" stroke="#fff" stroke-width=".9" opacity=".22"/></pattern>
<pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#d6d1c8"/><path d="M0 0V7" stroke="#bfb8ac" stroke-width="2"/></pattern>
</defs>
${sheet('#7fb0b5')}
<g id="L-sea">${D.SEAS.map(i => path('sea', i, S.sea[i])).join('')}</g>
<g pointer-events="none">
${sheet('url(#wave)')}
<path d="${S.coast}" fill="none" stroke="#d8ecec" stroke-width="7" opacity=".55" stroke-linejoin="round"/>
</g>
<g>${Object.values(S.dead).map(d => `<path d="${d}" fill="url(#hatch)"/>`).join('')}</g>
<g id="L-land">${land.map(i => path('land', i, S.land[i])).join('')}</g>
<g pointer-events="none">
<path d="${S.borders}" fill="none" stroke="#4d3f3a" stroke-width="1" opacity=".75"/>
<path d="${S.coast}" fill="none" stroke="#2c2622" stroke-width="1.500" stroke-linejoin="round"/>
<path d="M572 205L580 199" stroke="#2c2622" stroke-width="1.500" stroke-dasharray="2 2"/>
<g id="L-hi"></g><g id="L-star"></g><g id="L-name"></g>${sheet('#2a040b', 'id="L-veil" opacity="0"')}<g id="L-hot"></g><g id="L-ord"></g><g id="L-unit"></g><g id="L-mark"></g><g id="L-top"></g>
</g></svg>`;
  svg = host.querySelector('svg');
  for (const n of ['sea', 'land', 'hi', 'mark', 'star', 'name', 'veil', 'hot', 'ord', 'unit', 'top']) L[n] = svg.querySelector('#L-' + n);
  gestures();
  all(0);
  new ResizeObserver(resized).observe(host);
}

// The space for the map has changed. Keep the scale and the middle as they were, so that nothing jumps, and glide from
// there to a view that shows the same thing in the new space.
function resized() {
  if (!svg.clientWidth) return;
  const w = svg.clientWidth / k, h = svg.clientHeight / k, first = !named;
  glide++;
  setView([view[0] + (view[2] - w) / 2, view[1] + (view[3] - h) / 2, w, h]);
  if (aim) moveTo(aim(), first ? 0 : 320); else L.name.classList.remove('away');
}

/* ---------- what part of the map is on show ---------- */
// The view always has the shape of the space it is drawn in, so a tall phone screen is filled to the edges.
const shape = () => (svg.clientWidth || 600) / (svg.clientHeight || 500);
const widest = () => Math.max(S.W, S.H * shape());
const inLimits = w => clamp(w, Math.min(240, widest()), widest());

// Where a wished view really ends up: on the map, and if the map is smaller than the space, in the middle of it
function fit(v) {
  const w = inLimits(v[2]), h = w / shape(), cx = v[0] + v[2] / 2, cy = v[1] + v[3] / 2;
  const x = w >= S.W ? (S.W - w) / 2 : clamp(cx - w / 2, 0, S.W - w);
  const y = h >= S.H ? (S.H - h) / 2 : clamp(cy - h / 2, 0, S.H - h);
  return [x, y, w, h];
}

function setView(v, moving) {
  view = fit(v);
  svg.setAttribute('viewBox', view.map(n => n.toFixed(1)).join(' '));
  resize((svg.clientWidth || 600) / view[2], moving);
}

// Called when the scale may have changed: work out the new sizes and redraw what depends on them.
// Names wait until the map stands still.
function resize(newK, moving) {
  const g = clamp(PIECE_PX / (28 * newK), 1, 2.3), regrow = Math.abs(g - grow) > .01 || !L.star.childElementCount;
  k = newK; grow = g;
  if (regrow) { svg.style.setProperty('--grow', grow.toFixed(3)); stars(); redrawOrders(); redrawMarks(); }
  if (!moving && Math.abs(k / (named || 1) - 1) > .001) names();
}

const at = (x, y) => { const r = svg.getBoundingClientRect(); return [view[0] + (x - r.left) / k, view[1] + (y - r.top) / k]; };

let glide = 0; // number of the movement under way, so that a new one stops the old one

// Glide to a view. The path is the one a camera would take: it zooms about a point that stays still, starts and
// ends softly, and pulls back a little on a long way. Without a time given, a longer way takes longer.
function moveTo(v, ms) {
  const id = ++glide, a = view.slice(), b = fit(v), zoomed = Math.log(b[2] / a[2]);
  const mid = r => [r[0] + r[2] / 2, r[1] + r[3] / 2], [ax, ay] = mid(a), [bx, by] = mid(b);
  const way = Math.hypot(bx - ax, by - ay) / Math.min(a[2], b[2]);
  const there = () => { setView(b); L.name.classList.remove('away'); return 0; }; // the names may still be hidden by a movement that this one stopped
  if (way < .01 && Math.abs(zoomed) < .01) return there();
  if (ms === undefined) ms = clamp(380 + 260 * (way + Math.abs(zoomed)), 400, 850);
  if (calm() || ms <= 0) return there();
  // names would jump about while the scale changes, so they fade away and come back
  const hide = Math.abs(zoomed) > .1;
  if (hide) L.name.classList.add('away');
  const pull = Math.abs(zoomed) < .3 ? Math.min(.35, way * .25) : 0, t0 = performance.now();
  const step = () => {
    if (id !== glide) return;
    const t = Math.min(1, (performance.now() - t0) / ms), e = t * t * t * (t * (6 * t - 15) + 10);
    if (t >= 1) { arrive(); return; }
    const w = a[2] * Math.exp(zoomed * e), m = Math.abs(zoomed) > .02 ? (w - a[2]) / (b[2] - a[2]) : e;
    const wide = w * (1 + pull * Math.sin(Math.PI * e)), high = wide / shape(), cx = ax + (bx - ax) * m, cy = ay + (by - ay) * m;
    setView([cx - wide / 2, cy - high / 2, wide, high], true);
    requestAnimationFrame(step);
  };
  const arrive = () => { glide++; setView(b); names(); L.name.classList.remove('away'); };
  step();
  // a page in the background draws no frames: make sure the view still arrives
  setTimeout(() => { if (id === glide) arrive(); }, ms + 150);
  return ms;
}

// Zoom by a factor. The point cx, cy on the screen stays where it is (or else the middle does).
function zoom(f, cx, cy) {
  glide++; aim = null; L.name.classList.remove('away');
  const p = cx === undefined ? [view[0] + view[2] / 2, view[1] + view[3] / 2] : at(cx, cy);
  const w = inLimits(view[2] / f), s = w / view[2];
  setView([p[0] - (p[0] - view[0]) * s, p[1] - (p[1] - view[1]) * s, w, view[3] * s]);
}

// Show something, and keep showing it if the space for the map changes. "what" gives the view for the present space.
function show(what, ms) { aim = what; return moveTo(what(), ms); }

// The whole of Europe
const all = ms => show(() => [(S.W - widest()) / 2, (S.H - widest() / shape()) / 2, widest(), widest() / shape()], ms);

// Some provinces, with room at the edges. "near" is the closest it may go, in map units across. "top" is a strip at
// the top of the map, in screen pixels, that is covered by something else.
function around(zs, near, top = 0) {
  const p = zs.map(spot), xs = p.map(q => q[0]), ys = p.map(q => q[1]), edge = 45, share = 1 - top / (svg.clientHeight || 500);
  const x0 = Math.min(...xs) - edge, x1 = Math.max(...xs) + edge, y0 = Math.min(...ys) - edge, y1 = Math.max(...ys) + edge;
  const w = inLimits(Math.max(near, x1 - x0, (y1 - y0) / share * shape())), h = w / shape();
  return [(x0 + x1 - w) / 2, (y0 + y1) / 2 - h * (1 - share / 2), w, h];
}
const frame = (zs, ms, near = 400, top = 0) => zs.length ? show(() => around(zs, near, top), ms) : all(ms);

// Bring provinces into view with as little movement as possible: not at all if they can be seen already.
function reveal(zs, ms) {
  const p = zs.map(spot), edge = 20 * grow, [x, y, w, h] = view;
  const x0 = Math.min(...p.map(q => q[0])) - edge, x1 = Math.max(...p.map(q => q[0])) + edge;
  const y0 = Math.min(...p.map(q => q[1])) - edge, y1 = Math.max(...p.map(q => q[1])) + edge;
  if (x1 - x0 > w || y1 - y0 > h) { frame(zs, ms); return; }
  const nx = clamp(x, x1 - w, x0), ny = clamp(y, y1 - h, y0);
  if (nx !== x || ny !== y) { aim = null; moveTo([nx, ny, w, h], ms); }
}

/* ---------- fingers and mouse ---------- */
function gestures() {
  const pts = new Map();
  let moved = 0, last = null;
  svg.addEventListener('pointerdown', e => {
    if (locked) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 1) moved = 0;
    last = null;
    try { svg.setPointerCapture(e.pointerId); } catch (_) { }
  });
  svg.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const o = pts.get(e.pointerId), n = [e.clientX, e.clientY];
    pts.set(e.pointerId, n);
    if (pts.size === 1) {
      moved += Math.hypot(n[0] - o[0], n[1] - o[1]);
      if (moved > 7) { glide++; aim = null; L.name.classList.remove('away'); setView([view[0] - (n[0] - o[0]) / k, view[1] - (n[1] - o[1]) / k, view[2], view[3]]); }
    } else if (pts.size === 2) {
      moved = 99;
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (last) zoom(d / last, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      last = d;
    }
  });
  const up = e => {
    const had = pts.delete(e.pointerId);
    last = null;
    if (!had || pts.size || moved > 7 || e.type !== 'pointerup') return;
    const z = under(e.clientX, e.clientY);
    if (z) tap(z);
  };
  // the same by keyboard: Tab goes round your units and the lit places, Enter or Space is a tap
  svg.addEventListener('keydown', e => {
    const on = e.target.closest('[data-z][tabindex]');
    if (locked || !on || e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault(); e.stopPropagation();
    tap(on.dataset.z);
    // the drawing is new now, so the keyboard would have lost its place
    const next = L.hi.querySelector('[tabindex]') || L.unit.querySelector('[tabindex]');
    if (next && !svg.contains(document.activeElement)) next.focus({ preventScroll: true });
  });
  svg.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', up);
  svg.addEventListener('wheel', e => { e.preventDefault(); if (!locked) zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY); }, { passive: false });
}

// Which province did a finger mean? Small ones are easy to miss, so the nearest likely thing wins:
// a piece, a highlighted place, or the place under the finger itself.
function under(cx, cy) {
  const zoneAt = (x, y) => { const n = document.elementsFromPoint(x, y).find(n => n.dataset && n.dataset.z && svg.contains(n)); return n && n.dataset.z; };
  const here = zoneAt(cx, cy), [x, y] = at(cx, cy), far = p => Math.hypot(x - p[0], y - p[1]) * k; // in screen pixels
  const near = [...L.unit.children].map(g => [g.dataset.z, far(g._at)]);
  for (const z of lit) near.push([z, far(spot(z))]);
  if (here) near.push([here, far(spot(here))]);
  near.sort((a, b) => a[1] - b[1]);
  if (near.length && near[0][1] < 16) return near[0][0];
  if (lit.has(here) || !lit.size) return near.length && near[0][1] < 22 && !lit.size ? near[0][0] : here;
  // the finger is on a place that cannot be chosen: is there one that can, just beside it?
  for (const r of [8, 15]) for (let a = 0; a < 8; a++) {
    const z = zoneAt(cx + r * Math.cos(a * Math.PI / 4), cy + r * Math.sin(a * Math.PI / 4));
    if (lit.has(z)) return z;
  }
  return near.length && near[0][1] < 22 ? near[0][0] : here;
}

/* ---------- drawing ---------- */
function paint(own) {
  for (const g of L.land.children) { const o = own[g.dataset.z]; g.style.fill = o ? P[o].wash : '#f4f1ea'; }
}

function stars() {
  L.star.innerHTML = SC.map(i => {
    const [x, y] = spot(i);
    return `<g transform="translate(${x + 17 * grow} ${y - 13 * grow}) scale(${Math.min(grow, 1.6)})"><circle r="7" fill="#fff" stroke="#2c2622" stroke-width="1"/>${Faces.star(0, 0, 5.2, '#2c2622')}</g>`;
  }).join('');
}

// Names, at a readable size. The important ones are placed first; one that would cover another name or a piece is left out.
function names() {
  const size = Math.max(11, NAME_PX / k), taken = [];
  const hits = b => taken.some(t => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
  const full = new Set(drawn.list.map(u => base(u.l)));
  for (const [x, y] of drawn.now) { taken.push([x - 14 * grow, y - 13 * grow, x + 14 * grow, y + 13 * grow]); }
  for (const i of SC) if (!full.has(i)) { const [x, y] = spot(i), r = 6 * grow; taken.push([x + 17 * grow - r, y - 13 * grow - r, x + 17 * grow + r, y - 13 * grow + r]); }
  const rank = i => lit.has(i) ? 0 : i === base(drawn.opt.sel || '---') ? 0 : full.has(i) ? 1 : SC.includes(i) ? 2 : N[i].type === 's' ? 4 : 3;
  let out = '';
  named = k;
  for (const i of IDS.slice().sort((a, b) => rank(a) - rank(b))) {
    const sea = N[i].type === 's', fs = sea ? size * 1.15 : size, wide = fs * (sea ? .43 : .56), [x, y0] = spot(i), r = S.spot[i].r;
    // below the piece if there is one, otherwise on the spot itself unless a star sits there
    const under = i === base(drawn.opt.sel || '---') ? 23 : 14; // clear of the ring around the selected unit
    const y = full.has(i) || grow < 1.05 ? y0 + under * grow + fs * 1.1 : y0 + fs * .35, words = N[i].name.split(' ');
    const tries = [[N[i].name]]; if (words.length > 1) tries.push(words);
    for (const lines of tries) {
      const w = Math.max(...lines.map(t => t.length)) * wide, b = [x - w / 2, y - fs * .8, x + w / 2, y + fs * (lines.length - 1 + .2)];
      // a long name in a small place may run over its border a little, but not far into the neighbours
      if (rank(i) > 1 && w > r * 2 + fs * 3.2) continue;
      if (hits(b) || b[0] < 0 || b[2] > S.W) continue;
      taken.push(b);
      out += `<text class="nm${sea ? ' s' : ''}" x="${x}" y="${y.toFixed(1)}" style="font-size:${fs.toFixed(1)}px;stroke-width:${(fs * .24).toFixed(1)}px">${lines.map((t, j) => `<tspan x="${x}" dy="${j ? fs : 0}">${t}</tspan>`).join('')}</text>`;
      break;
    }
  }
  L.name.innerHTML = out;
}

function units(list, opt = {}) {
  drawn.list = list; drawn.opt = opt; drawn.now = list.map(u => spot(u.l)); drawn.style = [];
  L.unit.innerHTML = list.map(u => {
    const [x, y] = spot(u.l), z = base(u.l), on = opt.sel === z, gone = opt.gone && opt.gone.includes(z);
    const key = opt.keys && u.p === opt.keys ? ` tabindex="0" role="button" aria-label="${u.t === 'A' ? 'Army' : 'Fleet'} in ${N[z].name}"` : '';
    return `<g data-z="${z}"${key} class="unit${on ? ' on' : ''}${gone ? ' gone' : ''}" style="transform:translate(${x}px,${y}px)"><g class="pc">${on ? '<circle r="22" class="halo"/>' : ''}${Faces.piece(u.p, u.t)}</g></g>`;
  }).join('');
  [...L.unit.children].forEach((g, i) => g._at = spot(list[i].l));
  names();
}

/* ---------- arrows ---------- */
const between = (a, b, e) => [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
const trim = (a, b, s, e) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [between(a, b, s / d), between(b, a, e / d)]; };

// Arrows are slightly bent, so that two that go opposite ways can be told apart. This is the point they bend towards.
function elbow(a, b) {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, bend = Math.min(16, d * .09), m = between(a, b, .5);
  return [m[0] - (b[1] - a[1]) / d * bend, m[1] + (b[0] - a[0]) / d * bend];
}
// The point a share e of the way along the arrow from place a to place b
function along(a, b, e) {
  const p = spot(a), q = spot(b), m = elbow(p, q);
  return between(between(p, m, e), between(m, q, e), e);
}

// An arrow from a to b in colour c. All of these may be left out:
//   fail  a cross on it      hint  dashed                 occ   stop short of the piece standing there
//   p     how much of it is drawn, 0 to 1                 fade  how clearly, 0 to 1
function arrow(a, b, c, o = {}) {
  const g = Math.min(grow, 1.8), share = o.p === undefined ? 1 : o.p, [from, to] = trim(a, b, 14 * grow, o.occ ? 17 * grow : 6), bent = elbow(from, to);
  const m = between(from, bent, share), q = between(m, between(bent, to, share), share); // the part of the curve up to here
  const far = Math.hypot(q[0] - m[0], q[1] - m[1]) || 1, v = [(q[0] - m[0]) / far, (q[1] - m[1]) / far], h = 11 * g, w = 7 * g;
  if (Math.hypot(q[0] - from[0], q[1] - from[1]) < h) return '';
  const line = `M${from}Q${m} ${[q[0] - v[0] * h * .8, q[1] - v[1] * h * .8]}`, mid = between(between(from, m, .5), between(m, q, .5), .5);
  const head = `M${q}L${q[0] - v[0] * h - v[1] * w} ${q[1] - v[1] * h + v[0] * w}L${q[0] - v[0] * h + v[1] * w} ${q[1] - v[1] * h - v[0] * w}Z`;
  const cross = o.fail ? `<g transform="translate(${mid}) scale(${g})"><circle r="8.500" fill="#fff" stroke="#b3162b" stroke-width="2"/><path d="M-3.500 -3.500L3.500 3.500M3.500 -3.500L-3.500 3.500" stroke="#b3162b" stroke-width="2.600"/></g>` : '';
  return `<g class="ord${o.fail ? ' fail' : ''}${o.hint ? ' hint' : ''}"${o.fade === undefined ? '' : ` opacity="${o.fade.toFixed(2)}"`}><path d="${line}" stroke="#fff" stroke-width="${8 * g}" fill="none" opacity=".85"/><path d="${line}" stroke="${c}" stroke-width="${4.5 * g}" fill="none"${o.hint ? ` stroke-dasharray="${9 * g} ${5 * g}"` : ''}/><path d="${head}" fill="${c}" stroke="#fff" stroke-width="${1.5 * g}"/>${cross}</g>`;
}

// One order as a drawing: an arrow for a move, a dashed line for help. x may hold p, fade, fail and idle (help that did not count).
function orderMark(list, os, i, x = {}) {
  const u = list[i], o = os[i], a = spot(u.l), c = P[u.p].dark, g = Math.min(grow, 1.8), find = b => list.findIndex(u => base(u.l) === b);
  if (o.k === 'M') return arrow(a, spot(o.d), c, { occ: find(base(o.d)) >= 0, hint: o.hint, ...x });
  const j = o.k === 'S' || o.k === 'C' ? find(o.s) : -1;
  if (j < 0) return '';
  // to the unit helped, or to the middle of its move
  const from = spot(list[j].l), m = o.d ? between(from, spot(o.d), .55) : from, [p, end] = trim(a, m, 14 * grow, o.d ? 0 : 18 * grow);
  const share = x.p === undefined ? 1 : x.p, q = between(p, end, share), dash = o.k === 'S' ? `${6 * g} ${5 * g}` : `${1.5 * g} ${5 * g}`;
  if (share < .05) return '';
  const dot = share < 1 ? '' : `<circle cx="${q[0]}" cy="${q[1]}" r="${5 * g}" fill="${x.idle ? '#fff' : c}" stroke="${x.idle ? c : '#fff'}" stroke-width="2"/>`;
  return `<g class="ord sup"${x.fade === undefined ? '' : ` opacity="${x.fade.toFixed(2)}"`}><path d="M${p}L${q}" stroke="#fff" stroke-width="${6 * g}" opacity=".8"/><path d="M${p}L${q}" stroke="${c}" stroke-width="${3 * g}" stroke-dasharray="${dash}" stroke-linecap="round"/>${dot}</g>`;
}

// A burst behind a unit that was driven out
function burst([x, y], size = 1) {
  const pts = Array.from({ length: 16 }, (_, n) => { const r = (n % 2 ? 19 : 28) * grow * size, w = n * Math.PI / 8; return (x + r * Math.cos(w)).toFixed(1) + ' ' + (y + r * Math.sin(w)).toFixed(1); });
  return `<path d="M${pts.join('L')}Z" fill="#f4c63d" stroke="#b3162b" stroke-width="2" opacity=".9"/>`;
}

// Draws orders. os: one per unit, in the same order as the units. res: {ok, by} once they have been carried out.
function orders(list, os, res) {
  drawn.orders = [list, os, res];
  let under = '', over = '';
  list.forEach((u, i) => {
    const o = os[i];
    if (!o) return;
    if (o.k === 'M') over += orderMark(list, os, i, { fail: res && !res.ok[i] });
    else if (o.k !== 'H') under += orderMark(list, os, i, { idle: res && !res.ok[i] });
    else if (!res) { const [x, y] = spot(u.l), g = Math.min(grow, 1.8); under += `<circle cx="${x}" cy="${y}" r="${21 * grow}" fill="none" stroke="${P[u.p].dark}" stroke-width="${2.5 * g}" stroke-dasharray="${4 * g} ${4 * g}"/>`; }
  });
  if (res) list.forEach((u, i) => { if (res.by[i] >= 0) over += burst(spot(u.l)); });
  L.ord.innerHTML = under + over;
}
const redrawOrders = () => { if (drawn.orders) orders(...drawn.orders); };

// Highlights the places that can be tapped. A place is a province, or {z, c: 'far'} for one reached by sea.
function light(zs) {
  lit = new Set(zs.map(z => z.z || z));
  L.hi.innerHTML = zs.map(z => `<path class="hi ${z.c || ''}" data-z="${z.z || z}" tabindex="0" role="button" aria-label="${N[z.z || z].name}" d="${S.land[z.z || z] || S.sea[z.z || z]}"/>`).join('');
  names();
}

// Marks what you have promised. Each is {z, k}:
//   ribbon  a place you promised to stay out of or leave to somebody (torn: your orders break it)
//   flag    a place somebody at home wants
//   ring    a country somebody at home named (one mark for each of its centres)
//   door    a centre of yours that stands open
function marks(list) { drawn.marks = list; redrawMarks(); }
function redrawMarks() {
  const g = Math.min(grow, 1.8);
  const draw = {
    ribbon: m => `<path d="M-9 -4L0 1L9 -4V5L0 0L-9 5Z" fill="${m.torn ? '#b3162b' : '#1f6b38'}" stroke="#fff" stroke-width="1.200"/><circle r="3.400" fill="${m.torn ? '#b3162b' : '#1f6b38'}" stroke="#fff" stroke-width="1.200"/>${m.torn ? '<path d="M-3 -10L2 -3L-2 2L3 10" fill="none" stroke="#fff" stroke-width="2.600"/>' : ''}`,
    flag: () => '<path d="M-5 11V-11" stroke="#2c2622" stroke-width="2.200" stroke-linecap="round"/><path d="M-4 -11L10 -7L-4 -2Z" fill="#c98f10" stroke="#fff" stroke-width="1.200"/>',
    ring: () => '<circle r="9" fill="none" stroke="#fff" stroke-width="5"/><circle r="9" fill="none" stroke="#c98f10" stroke-width="2.600"/>',
    door: () => '<path d="M-5 0V-3A5 5 0 0 1 4 -6" fill="none" stroke="#b3162b" stroke-width="2.600"/><rect x="-7" y="-1" width="14" height="10" rx="2" fill="#b3162b" stroke="#fff" stroke-width="1.200"/>',
  };
  // up and to the left of the piece, so that the star on the right stays visible
  const n = {};
  L.mark.innerHTML = drawn.marks.map(m => {
    const [x, y] = spot(m.z), i = n[m.z] = (n[m.z] || 0) + 1;
    return `<g class="mark ${m.k}" transform="translate(${x - 19 * grow} ${y - (13 - 20 * (i - 1)) * grow}) scale(${g})">${draw[m.k](m)}</g>`;
  }).join('');
}

/* ---------- one moment of the opening of the orders ---------- */
// Reveal works out where everything is at a moment; this draws it, on top of the units last given to units().
//   orders   the orders of those units          arrows  [{ i, p, fade, fail, idle }], see orderMark
//   at       { i: [x, y] } pieces on the move   tilt, fade  { i: number }, for pieces thrown back or put in the shade
//   veil     0 to 1, darkness over the map      hot     [{ z, fill, p }] provinces that stay bright, with a golden edge
//   badge    { z, t, p } a word above a place   bursts  [{ z, p }]        rings  [{ z, p }]
function scene(s) {
  drawn.orders = null;
  [...L.unit.children].forEach((g, i) => {
    const [x, y] = drawn.now[i] = s.at[i] || spot(drawn.list[i].l), dim = s.fade[i] === undefined ? 1 : s.fade[i];
    const css = `transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px);opacity:${dim.toFixed(2)};--tilt:${(s.tilt[i] || 0).toFixed(1)}deg`;
    if (drawn.style[i] !== css) { drawn.style[i] = css; g.style.cssText = css; }
    g._at = drawn.now[i];
  });
  L.veil.setAttribute('opacity', s.veil.toFixed(3));
  L.hot.innerHTML = s.hot.map(h => `<path d="${S.land[h.z] || S.sea[h.z]}" style="fill:${h.fill}" stroke="#dcb259" stroke-width="${3 * Math.min(grow, 1.8)}" opacity="${h.p.toFixed(2)}"/>`).join('');
  const isMove = a => s.orders[a.i].k === 'M', draw = a => orderMark(drawn.list, s.orders, a.i, a);
  L.ord.innerHTML = s.bursts.map(b => burst(spot(b.z), b.p)).join('') + s.arrows.filter(a => !isMove(a)).map(draw).join('') + s.arrows.filter(isMove).map(draw).join('');
  let top = s.rings.map(r => { const [x, y] = spot(r.z); return `<circle cx="${x}" cy="${y}" r="${(16 + 26 * r.p) * grow}" fill="none" stroke="#dcb259" stroke-width="${4 * grow}" opacity="${(1 - r.p).toFixed(2)}"/>`; }).join('');
  if (s.badge && s.badge.p > 0) {
    // the words keep their size on the screen whatever the scale, and stay inside the view
    const fs = 15 / k, w = s.badge.t.length * fs * .56 + fs * 1.4, [px, py] = spot(s.badge.z), e = s.badge.p;
    const x = clamp(px, view[0] + w / 2 + 6 / k, view[0] + view[2] - w / 2 - 6 / k), y = Math.max(py - 24 * grow - fs * 1.1, view[1] + fs * 1.2);
    top += `<g transform="translate(${x} ${y}) scale(${e})"><rect x="${-w / 2}" y="${-fs * .95}" width="${w}" height="${fs * 1.9}" rx="${fs * .95}" fill="#1d1417" stroke="#fff" stroke-width="${1.6 / k}"/><text class="badge" y="${fs * .35}" style="font-size:${fs}px">${s.badge.t}</text></g>`;
  }
  L.top.innerHTML = top;
}

// Starts and ends the play. While it runs, the map does not answer to fingers and pieces do not slide by themselves.
function lock(on) {
  locked = on;
  svg.classList.toggle('playing', on);
  if (!on) { L.veil.setAttribute('opacity', 0); L.hot.innerHTML = L.top.innerHTML = ''; }
}

function clear() {
  drawn.orders = null; drawn.marks = []; lit = new Set();
  L.ord.innerHTML = L.hi.innerHTML = L.mark.innerHTML = L.top.innerHTML = L.hot.innerHTML = '';
}

root.Board = {
  mount, paint, units, orders, light, marks, clear, scene, lock, along, spot, small, zoom, all, frame, reveal, under,
  stop() { glide++; L.name.classList.remove('away'); names(); },
  get view() { return { box: view.slice(), k, grow }; },
};
})(self);

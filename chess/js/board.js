// An interactive chessboard: drag or tap to move, arrow keys and Enter, arrows, marks, promotion picker.
(function (root) {
'use strict';
const C = root.Core, NS = 'http://www.w3.org/2000/svg';
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
class Board {
  constructor(o = {}) {
    this.side = o.side || 'w'; this.P = null; this.els = {}; this.sel = -1; this.input = null; this.last = null; this.cursor = 52;
    const el = this.el = document.createElement('div'); el.board = this; el.className = 'board'; el.setAttribute('role', 'grid'); el.setAttribute('aria-label', o.label || 'Chessboard');
    this.sqs = document.createElement('div'); this.sqs.className = 'sqs'; el.append(this.sqs); this.cells = [];
    for (let r = 0; r < 8; r++) { const row = document.createElement('div'); row.setAttribute('role', 'row'); row.className = 'row'; this.sqs.append(row); for (let c = 0; c < 8; c++) { const d = document.createElement('div'); d.setAttribute('role', 'gridcell'); d.tabIndex = -1; row.append(d); this.cells.push(d); } }
    this.layer = document.createElement('div'); this.layer.className = 'pcs'; el.append(this.layer);
    this.svg = document.createElementNS(NS, 'svg'); this.svg.setAttribute('viewBox', '0 0 8 8'); this.svg.setAttribute('class', 'arrows'); this.svg.setAttribute('aria-hidden', 'true'); el.append(this.svg);
    el.addEventListener('pointerdown', e => this.down(e)); el.addEventListener('pointermove', e => this.drag && this.moveDrag(e)); el.addEventListener('pointerup', e => this.up(e)); el.addEventListener('pointercancel', () => this.endDrag());
    el.addEventListener('keydown', e => this.key(e)); this.label();
  }
  // screen position (0-63 from the top left) <-> board square
  at(i) { return this.side === 'w' ? i : 63 - i; }
  cell(s) { return this.cells[this.at(s)]; }
  label() {
    this.cells.forEach((d, i) => { const s = this.at(i), r = s >> 3, c = s & 7; d.className = 'sq ' + ((r + c) & 1 ? 'dk' : 'lt'); d.dataset.s = s; d.dataset.f = (i >> 3) === 7 ? C.FILES[c] : ''; d.dataset.r = (i & 7) === 0 ? 8 - r : ''; });
    this.names();
  }
  names() { this.cells.forEach((d, i) => { const s = this.at(i), p = this.P && this.P.b[s]; d.setAttribute('aria-label', C.sqn(s) + (p ? ', ' + (p < 'a' ? 'white ' : 'black ') + C.NAME[C.lo(p)] : '')); d.tabIndex = s === this.cursor && this.input ? 0 : -1; const own = this.input && this.input.mode === 'move' && p && this.can(p); d.classList.toggle('grab', !!own); }); }
  flip(side) { if (side === this.side) return; this.side = side || C.other(this.side); this.label(); this.place(true); this.paint(); this.drawArrows(); }
  // Shows a position. last: {f, t} of the move that led to it.
  set(P, last, quick) {
    const old = this.P; this.P = C.clone(P); this.last = last || null; this.sel = -1; this.endDrag(); this.marks = {}; this.ar = [];
    const next = {}, gone = [];
    if (old) { for (const s in this.els) { if (this.els[s].p !== P.b[s]) { gone.push({ s: +s, e: this.els[s] }); delete this.els[s]; } } }
    for (let s = 0; s < 64; s++) { const p = P.b[s]; if (!p || this.els[s]) continue; let k = -1, bd = 99; gone.forEach((g, i) => { if (g.e && g.e.p === p) { const d = last && last.f === g.s && last.t === s ? -1 : C.dist(g.s, s); if (d < bd) { bd = d; k = i; } } }); if (k >= 0) { next[s] = gone[k].e; gone[k].e = null; } else next[s] = this.mk(p); }
    gone.forEach(g => g.e && g.e.d.remove()); Object.assign(this.els, next); this.place(quick || still()); this.paint(); this.drawArrows(); this.names();
  }
  mk(p) { const d = document.createElement('div'); d.className = 'piece'; d.innerHTML = root.Pieces.svg(p); this.layer.append(d); return { p, d, fresh: true }; }
  place(quick) { for (const s in this.els) { const e = this.els[s], i = this.at(+s); e.d.classList.toggle('now', !!(quick || e.fresh)); e.fresh = false; e.d.style.transform = `translate(${(i & 7) * 100}%,${(i >> 3) * 100}%)`; } }
  // Highlights: {square: 'good' | 'bad' | 'hint' | 'target' | 'pick'}
  mark(o) { this.marks = o || {}; this.paint(); }
  arrows(list) { this.ar = list || []; this.drawArrows(); }
  paint() {
    const chk = this.P && C.inCheck(this.P) ? C.kingOf(this.P, this.P.t) : -1, hints = this.sel >= 0 && this.input ? this.moves(this.sel) : [];
    this.cells.forEach((d, i) => { const s = this.at(i), k = this.marks && this.marks[s], base = d.className.split(' ').slice(0, 2).join(' '), grab = d.classList.contains('grab'); let c = base; if (grab) c += ' grab'; if (this.last && (s === this.last.f || s === this.last.t)) c += ' last'; if (s === chk) c += ' chk'; if (s === this.sel) c += ' sel'; if (k) c += ' m-' + k; if (hints.some(m => m.t === s)) c += this.P.b[s] ? ' cap' : ' dot'; d.className = c; });
  }
  drawArrows() {
    this.svg.innerHTML = ''; for (const a of this.ar || []) { const f = this.at(a.f), t = this.at(a.t), x1 = (f & 7) + .5, y1 = (f >> 3) + .5, x2 = (t & 7) + .5, y2 = (t >> 3) + .5, L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, ex = x2 - ux * .18, ey = y2 - uy * .18, bx = ex - ux * .34, by = ey - uy * .34;
      const g = document.createElementNS(NS, 'path'); g.setAttribute('d', `M${x1 + ux * .28 - uy * .07} ${y1 + uy * .28 + ux * .07}L${bx - uy * .07} ${by + ux * .07}L${bx - uy * .2} ${by + ux * .2}L${ex} ${ey}L${bx + uy * .2} ${by - ux * .2}L${bx + uy * .07} ${by - ux * .07}L${x1 + ux * .28 + uy * .07} ${y1 + uy * .28 - ux * .07}Z`); g.setAttribute('class', 'ar ' + (a.c || '')); this.svg.append(g); }
  }
  /* ---------- input ---------- */
  // {mode:'move', side:'w'|'b'|'both', on(m)} or {mode:'tap', on(square)}; null turns input off
  listen(inp) { this.input = inp; this.sel = -1; this.el.classList.toggle('live', !!inp); this.endDrag(); this.names(); this.paint(); }
  can(p) { const c = C.colr(p); return c === this.P.t && (this.input.side === 'both' || this.input.side === c); }
  moves(s) { return C.legal(this.P).filter(m => m.f === s); }
  hit(e) { const r = this.el.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8); return x < 0 || y < 0 || x > 7 || y > 7 ? -1 : this.at(y * 8 + x); }
  down(e) {
    if (!this.input || this.promo || (e.button && e.button !== 0)) return; const s = this.hit(e); if (s < 0) return; this.cursor = s; if (this.input.mode === 'tap') { this.input.on(s); return; }
    const p = this.P.b[s];
    if (p && this.can(p)) { this.was = this.sel === s; this.sel = s; this.paint(); const el = this.els[s]; if (el) { this.drag = { s, el, x: e.clientX, y: e.clientY, on: false }; try { this.el.setPointerCapture(e.pointerId); } catch (_) { } } e.preventDefault(); return; }
    if (this.sel >= 0) { const f = this.sel; this.go(f, s); }
  }
  moveDrag(e) { const d = this.drag; if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return; d.on = true; const r = this.el.getBoundingClientRect(), q = r.width / 8; d.el.d.classList.add('drag'); d.el.d.style.transform = `translate(${e.clientX - r.left - q / 2}px,${e.clientY - r.top - q / 2}px)`; const s = this.hit(e); if (s !== this.over) { this.over = s; this.cells.forEach(c => c.classList.toggle('over', +c.dataset.s === s)); } }
  up(e) { const d = this.drag; if (!d) return; const s = this.hit(e), on = d.on, f = d.s; this.endDrag(true); if (on) { if (s >= 0 && s !== f && this.go(f, s, true)) return; this.sel = -1; this.place(true); this.paint(); } else if (this.was) { this.sel = -1; this.paint(); } }
  endDrag(keep) { if (!this.drag) return; this.drag.el.d.classList.remove('drag'); this.drag = null; this.over = -1; this.cells.forEach(c => c.classList.remove('over')); if (!keep) this.place(true); }
  go(f, t, dragged) {
    const ms = this.moves(f).filter(m => m.t === t); if (!ms.length) { this.sel = -1; this.paint(); return false; }
    if (ms.length > 1) { this.place(true); this.ask(ms); return true; } this.sel = -1; if (dragged) { const e = this.els[f], i = this.at(t); e.d.classList.add('now'); e.d.style.transform = `translate(${(i & 7) * 100}%,${(i >> 3) * 100}%)`; } this.paint(); this.input.on(ms[0]); return true;
  }
  ask(ms) { // choose what the pawn becomes
    const d = this.promo = document.createElement('div'); d.className = 'promo'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Promote to'); const done = m => { d.remove(); this.promo = null; this.sel = -1; this.paint(); if (m) this.input.on(m); };
    for (const k of 'qrbn') { const m = ms.find(x => x.pr === k), b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', C.NAME[k]); b.innerHTML = root.Pieces.svg(this.P.t === 'w' ? k.toUpperCase() : k); b.onclick = () => done(m); d.append(b); }
    d.addEventListener('pointerdown', e => { e.stopPropagation(); if (e.target === d) done(null); }); d.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } }); this.el.append(d); d.querySelector('button').focus();
  }
  key(e) {
    if (!this.input || this.promo) return; const i = this.at(this.cursor), D = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[e.key];
    if (D) { const n = i + D; if (n < 0 || n > 63 || (Math.abs(D) === 1 && (n >> 3) !== (i >> 3))) return; e.preventDefault(); e.stopPropagation(); this.cursor = this.at(n); this.names(); this.cells[n].focus(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const s = this.cursor; if (this.input.mode === 'tap') return this.input.on(s); const p = this.P.b[s]; if (p && this.can(p)) { this.sel = this.sel === s ? -1 : s; this.paint(); } else if (this.sel >= 0) this.go(this.sel, s); }
    else if (e.key === 'Escape') { this.sel = -1; this.paint(); }
  }
  shake() { this.el.classList.remove('shake'); void this.el.offsetWidth; this.el.classList.add('shake'); }
}
root.Board = Board;
})(self);

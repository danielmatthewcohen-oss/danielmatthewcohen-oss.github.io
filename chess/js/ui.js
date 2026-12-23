// Small helpers shared by every screen: building elements, dialogs, messages, the puzzle runner and training logic.
(function (root) {
'use strict';
const C = root.Core, Store = root.Store, Coach = root.Coach;
// h('button.main', {onclick}, 'text', child) builds an element. Text is always inserted as text, never as HTML.
function h(sel, at, ...kids) {
  const [tag, ...cls] = sel.split('.'), e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ');
  if (at && (typeof at !== 'object' || at.nodeType || Array.isArray(at))) { kids.unshift(at); at = null; }
  for (const k in at || {}) { const v = at[k]; if (v === null || v === undefined || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (k === 'style') e.style.cssText = v; else if (k in e && !k.includes('-') && k !== 'list' && k !== 'role') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  add(e, kids); return e;
}
function add(e, kids) { for (const k of kids) { if (k === null || k === undefined || k === false) continue; if (Array.isArray(k)) add(e, k); else e.append(k.nodeType ? k : document.createTextNode(k)); } return e; }
const fill = (e, ...kids) => { e.textContent = ''; return add(e, kids); };
const btn = (t, on, cls) => h('button.btn' + (cls ? '.' + cls : ''), { type: 'button', onclick: on }, t);
const piece = c => { const s = h('span.ip', { html: root.Pieces.svg(c) }); return s; };
const ago = t => { const d = Math.floor((Date.now() - t) / 864e5); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 14 ? d + ' days ago' : new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };
const s1 = (n, w, p) => `${n} ${n === 1 ? w : p || w + 's'}`;
let toastT; function toast(t) { const e = document.getElementById('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 3200); }
function dialog(title, body, acts) { // resolves with the chosen button's value, or null
  return new Promise(ok => { const d = h('dialog.dlg', { 'aria-label': title }, h('h2', title), ...[].concat(body), h('div.acts', acts.map(([t, v, cls]) => btn(t, () => { d.returnValue = ''; done(v); }, cls)))); const done = v => { d.close(); d.remove(); ok(v); }; d.addEventListener('cancel', e => { e.preventDefault(); done(null); }); document.body.append(d); d.showModal(); });
}
const go = r => { if (location.hash === '#' + r) root.App.render(); else location.hash = r; };

/* ---------- levels ---------- */
const STAGE = r => root.Stages.find(s => r < s.to) || root.Stages[root.Stages.length - 1];
// The rating the coach works with: your play rating once you have played enough, otherwise a mix with where you started
const level = () => { const s = Store.s; if (!s.start) return 600; if (!s.play.n) return s.start.r; const w = Math.min(1, s.play.n / 8); return Math.round(s.start.r * (1 - w) + s.play.r * w); };
const expect = (a, b) => 1 / (1 + 10 ** ((b - a) / 400));
function rate(kind, opp, score) { // Elo with bigger steps while the rating is young
  let d = 0; Store.edit(s => { const x = s[kind], base = x.n ? x.r : (kind === 'puz' ? s.puz.r : 0) || (s.start ? s.start.r : 600), K = x.n < 10 ? 56 : x.n < 30 ? 36 : kind === 'puz' ? 18 : 26; d = Math.round(K * (score - expect(base, opp))); x.r = Math.max(300, base + d); x.n++; x.ts = Date.now(); s.hist.push([Date.now(), kind === 'puz' ? 'z' : 'p', x.r]); }); return d;
}

/* ---------- puzzles ---------- */
let all = null, idx = null; const themesOf = p => p[4].split(' ');
async function loadPuzzles() { if (all) return all; const r = await fetch('data/puzzles.json'); if (!r.ok) throw new Error('puzzles'); all = await r.json(); idx = new Map(all.map(p => [p[0], p])); return all; }
const puzzle = id => idx && idx.get(id);
// Picks n puzzles near a rating. Unseen ones first, then those you missed, then the oldest.
function choosePuzzles({ n = 1, r, themes, lo, hi, skip = [] }) {
  const seen = Store.s.seen, sk = new Set(skip); let c = all.filter(p => !sk.has(p[0]) && (!themes || !themes.length || themesOf(p).some(t => themes.includes(t))) && (lo === undefined || p[3] >= lo) && (hi === undefined || p[3] <= hi)); const sc = p => { const s = seen[p[0]]; return Math.abs(p[3] - r) + Math.random() * 130 + (s ? (s[0] ? 900 : 350) - Math.min(500, (Date.now() - s[2]) / 864e5 * 12) : 0); };
  return c.map(p => [sc(p), p]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
}
function notePuzzle(p, ok, th) { Store.edit(s => { const o = s.seen[p[0]] || [0, 0, 0]; s.seen[p[0]] = [ok ? 1 : 0, o[1] + 1, Date.now()]; for (const t of th || themesOf(p)) { if (!Coach.THEME[t]) continue; const a = s.themes[t] || [0, 0, 0], k = a[1] >= 24 ? .92 : 1; s.themes[t] = [+(a[0] * k + (ok ? 1 : 0)).toFixed(2), +(a[1] * k + 1).toFixed(2), Date.now()]; } }); }

/* ---------- spaced repetition: right answers wait longer, wrong ones come back tomorrow ---------- */
function schedule(c, ok) { const iv = ok ? Math.min(180, c.iv ? Math.round(c.iv * 2.3) : 1) : 0; return { ...c, iv, due: Date.now() + (ok ? iv * 864e5 - 4 * 36e5 : 6e5), ts: Date.now(), n: (c.n || 0) + 1 }; }
const dueCards = o => Object.entries(o).filter(([, c]) => !c.off && c.due <= Date.now()).sort((a, b) => a[1].due - b[1].due);
function addMistake(g, e, rev) { // turn a moment from a game into a card
  const P = rev.pos[e.i], key = C.key(P).slice(0, 72); if (Store.s.deck[key]) return false; const second = e.alt && Coach.W(e.best.s) - Coach.W(e.alt.s) > 5; const pv = [e.best.u];
  Store.edit(s => { s.deck[key] = { f: C.toFen(P), m: pv, alt: e.alt && !second ? [e.alt.u] : [], pl: e.u, why: e.why.text, k: e.why.k, src: g.name || 'Your game', due: Date.now() + 36e5 * 8, iv: 0, ts: Date.now() }; }); return true;
}

/* ---------- a board with a side panel ---------- */
function stage(opts = {}) { const b = new root.Board(opts), panel = h('div.panel'), under = h('div.under'), over = h('div.over'), left = h('div.bwrap', over, b.el, under); return { b, panel, under, over, el: h('div.split', left, panel) }; }

/* ---------- solving one position: the player finds each move, replies are played for them ---------- */
// p: {fen, pre, sol:[[accepted],reply,...], hint, no, free}. cb: {right(step), wrong(m, text), done(clean), pre()}
class Solver {
  constructor(b, p, cb) { this.b = b; this.p = p; this.cb = cb; this.i = 0; this.clean = true; this.P = C.fromFen(p.fen); this.off = false; this.boot(); }
  boot() {
    this.b.set(this.P, null, true);
    if (this.p.pre) { this.b.listen(null); this.t = setTimeout(() => { if (this.off) return; const m = C.find(this.P, this.p.pre); C.make(this.P, m); this.b.set(this.P, m); this.cb.pre && this.cb.pre(m); this.turn(); }, 550); } else this.turn();
  }
  turn() { this.start = C.clone(this.P); this.b.listen({ mode: 'move', side: this.P.t, on: m => this.try(m) }); }
  try(m) {
    const u = C.uci(m), ok = this.p.sol[this.i]; let right = ok.includes(u);
    if (!right) { const Q = C.play(this.P, u); if (C.status(Q) && C.status(Q).how === 'checkmate') { right = true; this.i = this.p.sol.length - 1; } }
    if (!right) { this.b.set(this.P, this.lastm || null, true); this.b.shake(); this.b.mark({ [m.t]: 'bad' }); const first = this.clean; this.cb.wrong(m, this.p.no && this.p.no[u], this, first); return; }
    C.make(this.P, m); this.lastm = m; this.b.set(this.P, m); this.b.mark({ [m.t]: 'good' }); this.i++; const rep = this.p.sol[this.i];
    if (rep === undefined) { this.b.listen(null); this.cb.done(this.clean, this); return; }
    this.b.listen(null); this.cb.right && this.cb.right(this.i); this.t = setTimeout(() => { if (this.off) return; const r = C.find(this.P, rep); C.make(this.P, r); this.lastm = r; this.b.set(this.P, r); this.i++; this.turn(); }, 480);
  }
  fail() { this.clean = false; }
  hint(n) { const u = this.p.sol[this.i][0]; this.fail(); if (n > 1) this.b.arrows([{ f: C.sqi(u.slice(0, 2)), t: C.sqi(u.slice(2, 4)), c: 'good' }]); else this.b.mark({ [C.sqi(u.slice(0, 2))]: 'hint' }); }
  show() { // play the rest of the solution
    this.fail(); this.b.listen(null); const step = () => { if (this.off) return; const s = this.p.sol[this.i]; if (s === undefined) { this.cb.done(false, this); return; } const u = typeof s === 'string' ? s : s[0], m = C.find(this.P, u); C.make(this.P, m); this.b.set(this.P, m); if (typeof s !== 'string') this.b.mark({ [m.t]: 'good' }); this.i++; this.t = setTimeout(step, 850); }; step();
  }
  stop() { this.off = true; clearTimeout(this.t); }
}
const solOf = mv => mv.map((u, i) => i % 2 ? u : [u]);
const fromPuzzle = p => { const m = p[2].split(' '); return { fen: p[1], pre: m[0], sol: solOf(m.slice(1)), side: C.other(C.fromFen(p[1]).t) }; };
const toMove = P => (P.t === 'w' ? 'White' : 'Black') + ' to move';

root.UI = { h, add, fill, btn, piece, ago, s1, toast, dialog, go, STAGE, level, rate, expect, loadPuzzles, choosePuzzles, notePuzzle, puzzle, themesOf, schedule, dueCards, addMistake, stage, Solver, solOf, fromPuzzle, toMove, all: () => all || [], get count() { return all ? all.length : 0; } };
})(self);

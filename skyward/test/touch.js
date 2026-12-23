/* Paste-in helpers for checking the game by touch: load with
   await import('/skyward/test/touch.js') in the page, then use T.tap, T.drag, T.pinch, T.fits. */
const cv = document.getElementById('cv'), wait = ms => new Promise(r => setTimeout(r, ms));
const g = s => (0, eval)(s); // the game's globals are lexical, so read them through a global eval
const at = (x, f) => { const c = g('cam'); return [innerWidth / 2 + (x - c.x) * c.z, innerHeight / 2 - ((f + .4) * 3 - c.y) * c.z]; };
const ev = (n, x, y, id = 7, type = 'touch') => cv.dispatchEvent(new PointerEvent(n, { pointerId: id, clientX: x, clientY: y, pointerType: type, bubbles: true, cancelable: true, isPrimary: id === 7 }));
window.T = {
  wait, at,
  async tapAt(x, y) { ev('pointerdown', x, y); await wait(30); ev('pointerup', x, y); await wait(400); },
  async tap(x, f) { await this.tapAt(...at(x, f)); },
  async drag(x0, f0, x1, f1) { const a = at(x0, f0), b = at(x1, f1); ev('pointerdown', ...a); for (let i = 1; i <= 8; i++) { ev('pointermove', a[0] + (b[0] - a[0]) * i / 8, a[1] + (b[1] - a[1]) * i / 8); await wait(16); } ev('pointerup', ...b); await wait(120); },
  async pinch(k) { const x = innerWidth / 2, y = innerHeight / 2; ev('pointerdown', x - 60, y); ev('pointerdown', x + 60, y, 8); for (let i = 1; i <= 8; i++) { const d = 60 * (1 + (k - 1) * i / 8); ev('pointermove', x - d, y); ev('pointermove', x + d, y, 8); await wait(16); } ev('pointerup', x - 60 * k, y); ev('pointerup', x + 60 * k, y, 8); await wait(100); },
  // anything on screen that spills over an edge, is too small to tap, or sits on top of something else
  fits() {
    const out = [], vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && +s.opacity > .1 ? r : null; };
    for (const id of ['bGoals', 'stats', 'speeds', 'acts', 'cats', 'tray', 'mini', 'panel', 'coach', 'brain', 'modalBox', 'askBox', 'rateKey']) { const e = document.getElementById(id), r = e && vis(e); if (r && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)) out.push(`${id} off screen ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); }
    const top = ['bGoals', 'stats', 'speeds', 'acts', 'dock', 'mini', 'panel', 'coach', 'brain', 'rateKey'].map(id => [id, document.getElementById(id)]).map(([id, e]) => [id, e && vis(e)]).filter(q => q[1]);
    for (let i = 0; i < top.length; i++) for (let j = i + 1; j < top.length; j++) { const [a, A] = top[i], [b, B] = top[j], w = Math.min(A.right, B.right) - Math.max(A.left, B.left), h = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top); if (w > 2 && h > 2) out.push(`${a} over ${b} by ${Math.round(w)}x${Math.round(h)}`); }
    for (const b of document.querySelectorAll('button')) { const r = vis(b); if (r && r.top >= 0 && r.bottom <= innerHeight && (r.height < 32 || r.width < 32)) out.push(`small button "${(b.innerText || b.getAttribute('aria-label') || '').slice(0, 24)}" ${Math.round(r.width)}x${Math.round(r.height)}`); }
    return out;
  },
};
export default 1;

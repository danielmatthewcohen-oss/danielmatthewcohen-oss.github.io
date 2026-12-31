// Shared by every ui-*.js file: the game being played, what the page is showing, and small helpers.
// The page is plain scripts without a build step, so what the files share is put on the window by name.
//   G    the game (saved)          ctx  this season's shared expectations (not saved)
//   U    what the page shows now   run  goes up when a game is opened, so late work for an old one is dropped
(function () {
'use strict';
Object.assign(self, { G: null, ctx: null, run: 0 });
self.U = { tab: 'letters', who: null, at: null, sel: null, mode: 'M', sup: null, coast: null, cl: [], pick: null, busy: '', last: false, ask: null, note: '', site: null, talk: false, wait: null, read: false, play: null, cap: null, story: [], lie: null };
const { N, P, SC, POWERS } = D, { base } = E, { turnNo, live, hasPact } = AI;
Object.assign(self, { N, P, SC, POWERS, base, turnNo, live, hasPact });
const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), nm = Talk.nm, sh = Talk.sh, SE = { S: 'Spring', F: 'Autumn' };
const me = () => G.me, unitAt = z => G.units.find(u => base(u.l) === z), mine = () => G.units.filter(u => u.p === G.me), stage = () => G && G.stage, foes = () => POWERS.filter(p => p !== G.me && E.alive(G, p)), save = () => Store.save(G);
const btn = (act, label, v = '', cls = '', x = '') => `<button type="button" data-act="${act}" data-v="${esc(v)}" class="${cls}" ${x}>${label}</button>`;
const otext = (u, o) => !o || o.k === 'H' ? 'holds' : o.k === 'M' ? `→ ${D.locName(o.d)}${o.via ? ' by sea' : ''}` : o.k === 'S' ? `supports ${nm(o.s)} ${o.d ? '→ ' + nm(o.d) : 'to hold'}` : `convoys ${nm(o.s)} → ${nm(o.d)}`;
const signed = p => G.deals.filter(d => live(G, d) && [d.a, d.b].includes(p) && [d.a, d.b].includes(G.me)), unread = p => G.chat[p].some(m => m.nu), warmth = p => { const r = G.rel[p][G.me], w = r.w + (hasPact(G, p, G.me) ? 14 : 0); return AI.TEMPER[G.temper[p]].lie > .5 ? Math.max(24, w) : w; }, warmWord = w => w > 45 ? 'Devoted' : w > 18 ? 'Warm' : w > -8 ? 'Correct' : w > -32 ? 'Cool' : 'Hostile';
const phone = () => innerWidth < 620;
Object.assign(self, {
  phone, $, esc, nm, sh, SE, me, unitAt, mine, stage, foes,
  save, btn, otext, signed, unread, warmth, warmWord,
});
})();

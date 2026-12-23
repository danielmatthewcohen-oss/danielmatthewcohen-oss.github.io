// What the coach remembers about you: ratings, lessons, puzzles, mistakes, games.
// Saved in this browser, and also in the artifact's private storage when the page runs on claude.ai, so devices stay in step.
(function (root) {
'use strict';
const KEY = 'chess-coach-v1', GKEY = 'chess-coach-games-v1', LKEY = 'chess-coach-live-v1', RKEY = 'chess-coach-reviews-v1';
const blank = () => ({ v: 1, epoch: 0, ts: 0, start: null, how: '', play: { r: 0, n: 0, ts: 0 }, puz: { r: 0, n: 0, ts: 0 }, hist: [], lessons: {}, tests: {}, drills: {}, seen: {}, themes: {}, deck: {}, rep: {}, mine: { ts: 0 }, days: {}, vision: { best: 0, ts: 0 }, set: { ts: 0 } });
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const day = t => { const d = t ? new Date(t) : new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/* ---------- joining two copies ---------- */
const tsOf = x => Array.isArray(x) ? x[x.length - 1] : x && x.ts || 0;
const newer = (a, b) => { const o = { ...a }; for (const k in b) if (!(k in o) || tsOf(b[k]) > tsOf(o[k])) o[k] = b[k]; return o; };
function merge(a, b) {
  a = { ...blank(), ...a }; b = { ...blank(), ...b }; if (a.epoch !== b.epoch) return a.epoch > b.epoch ? a : b; // a reset beats everything older
  const o = blank(), pick = k => tsOf(b[k]) > tsOf(a[k]) ? b[k] : a[k]; o.epoch = a.epoch; o.ts = Math.max(a.ts, b.ts);
  const first = a.start && b.start ? (a.start.ts >= b.start.ts ? a : b) : a.start ? a : b; o.start = first.start;
  for (const k of ['play', 'puz', 'mine', 'vision', 'set']) o[k] = pick(k); o.vision = { best: Math.max(a.vision.best || 0, b.vision.best || 0), ts: Math.max(a.vision.ts, b.vision.ts) };
  for (const k of ['lessons', 'tests', 'drills', 'seen', 'themes', 'deck', 'rep']) o[k] = newer(a[k], b[k]);
  for (const id in o.lessons) { const x = a.lessons[id], y = b.lessons[id]; if ((x && x.done) || (y && y.done)) o.lessons[id] = { ...o.lessons[id], done: 1 }; } // finished stays finished
  for (const d of new Set([...Object.keys(a.days), ...Object.keys(b.days)])) { const x = a.days[d] || {}, y = b.days[d] || {}; o.days[d] = {}; for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) o.days[d][k] = Math.max(x[k] || 0, y[k] || 0); }
  const h = {}; for (const e of [...a.hist, ...b.hist]) h[e[0] + e[1]] = e; o.hist = Object.values(h).sort((x, y) => x[0] - y[0]); return trim(o);
}
function trim(s) { // keep it well inside the storage limit
  const cap = (o, n) => { const k = Object.keys(o); if (k.length <= n) return o; k.sort((x, y) => tsOf(o[y]) - tsOf(o[x])); return Object.fromEntries(k.slice(0, n).map(x => [x, o[x]])); };
  s.seen = cap(s.seen, 2200); s.deck = cap(s.deck, 240); if (s.hist.length > 500) { const old = s.hist.slice(0, -250), keep = {}; for (const e of old) keep[day(e[0]) + e[1]] = e; s.hist = Object.values(keep).slice(-250).concat(s.hist.slice(-250)); } return s;
}
const mergeGames = (a, b) => { const o = {}; for (const g of [...a, ...b]) if (!o[g.id] || (g.ts2 || g.ts) > (o[g.id].ts2 || o[g.id].ts)) o[g.id] = g; return Object.values(o).sort((x, y) => y.ts - x.ts).slice(0, 80); };

/* ---------- the store ---------- */
const subs = new Set(); let s = trim({ ...blank(), ...read(KEY, {}) }), games = read(GKEY, []), cloud = null, timer = 0, busy = false, dirty = false, synced = 'local';
const Store = {
  get s() { return s; }, get games() { return games; }, get where() { return synced; }, day, merge, mergeGames, blank,
  on(f) { subs.add(f); return () => subs.delete(f); },
  // change the state through a function, then save
  edit(f) { f(s); s.ts = Date.now(); trim(s); Store.ok = write(KEY, s); queue(); },
  today(k, n = 1) { Store.edit(s => { const d = s.days[day()] = s.days[day()] || {}; d[k] = (d[k] || 0) + n; }); },
  saveGame(g) { const n = { ...g, ts2: Date.now() }; games = mergeGames([n], games.filter(x => x.id !== g.id)); write(GKEY, games); if (cloud) cloud.game(n); subs.forEach(f => f('games')); },
  // finished reviews of the last few games, so they open at once and always read the same
  reviews: { get(id) { const x = read(RKEY, []).find(x => x.id === id); return x && x.r; }, set(id, r) { const cut = l => l && { u: l.u, s: l.s, pv: l.pv.slice(0, 8) }, a = read(RKEY, []).filter(x => x.id !== id).slice(0, 14); a.unshift({ id, r: { ...r, pos: undefined, list: r.list.map(e => ({ ...e, best: cut(e.best), reply: cut(e.reply), alt: cut(e.alt) })) } }); while (a.length && !write(RKEY, a)) a.pop(); } },
  live: { get: () => read(LKEY, null), set: v => { try { v ? localStorage.setItem(LKEY, JSON.stringify(v)) : localStorage.removeItem(LKEY); } catch (e) { } } },
  reset() { const e = s.epoch + 1; s = blank(); s.epoch = Math.max(e, Date.now()); s.ts = Date.now(); games = []; write(KEY, s); write(GKEY, games); write(RKEY, []); Store.live.set(null); queue(); if (cloud) cloud.clearGames(); subs.forEach(f => f('all')); },
  pack: () => btoa(unescape(encodeURIComponent(JSON.stringify({ s, games })))),
  unpack(t) { const d = JSON.parse(decodeURIComponent(escape(atob(t.replace(/\s+/g, ''))))); if (!d.s || d.s.v !== 1) throw new Error('not a backup'); d.s.epoch = Math.max(d.s.epoch, s.epoch); s = merge({ ...s, epoch: d.s.epoch }, d.s); games = mergeGames(games, d.games || []); write(KEY, s); write(GKEY, games); queue(); if (cloud) games.forEach(cloud.game); subs.forEach(f => f('all')); },
  // On claude.ai: private storage that follows the person between devices.
  async connect() {
    if (!root.claude || !root.claude.use) return; const [db, user] = await Promise.all([root.claude.use('db'), root.claude.use('user')]).catch(() => []); if (!db || !user) return;
    let id; try { id = await user.id(); } catch (e) { return; } if (!id) return;
    const doc = db.doc(`data/users/${id}/progress`), col = db.collection(`data/users/${id}/lists/games`), path = g => db.doc(`data/users/${id}/lists/games/${g}`); let ready = false, last = '';
    const clean = x => JSON.parse(JSON.stringify(x)), prune = () => { const n = games.filter(g => g.ts >= s.epoch); if (n.length !== games.length) { games = n; write(GKEY, games); } }; // after a fresh start, older games from other devices stay gone
    cloud = {
      async save() { if (!ready || busy) { dirty = true; return; } const body = JSON.stringify(s); if (body === last) return; busy = true; dirty = false; try { await doc.set(clean(s)); last = body; synced = 'cloud'; } catch (e) { synced = 'local'; } busy = false; subs.forEach(f => f('sync')); if (dirty) queue(); },
      async game(g) { try { await path(g.id).set(clean(g)); } catch (e) { } },
      async clearGames() { try { const q = await col.get(); for (const d of q.docs) await path(d.id).delete(); } catch (e) { } },
    };
    doc.onSnapshot(snap => {
      const fresh = !(snap.metadata && snap.metadata.fromCache); if (snap.exists) { const got = snap.data(), before = JSON.stringify(s), m = merge(s, JSON.parse(JSON.stringify(got))); if (JSON.stringify(m) !== before) { s = m; write(KEY, s); prune(); subs.forEach(f => f('all')); } if (fresh && JSON.stringify(got) === JSON.stringify(s)) last = JSON.stringify(s); }
      if (fresh && !ready) { ready = true; synced = 'cloud'; subs.forEach(f => f('sync')); if (s.ts) queue(); }
    }, () => { });
    try { const q = await col.get(); if (!(q.metadata && q.metadata.fromCache)) { const theirs = q.docs.map(d => JSON.parse(JSON.stringify(d.data()))), have = new Set(theirs.map(g => g.id)), mine = games.filter(g => !have.has(g.id) && g.ts >= s.epoch); games = mergeGames(games, theirs).filter(g => g.ts >= s.epoch); write(GKEY, games); subs.forEach(f => f('games')); for (const g of mine) await cloud.game(g); } } catch (e) { }
  },
};
function queue() { if (!cloud) return; clearTimeout(timer); timer = setTimeout(() => cloud.save(), 1500); }
if (typeof addEventListener !== 'undefined') addEventListener('storage', e => { if (e.key === KEY && e.newValue) { try { s = merge(s, JSON.parse(e.newValue)); subs.forEach(f => f('all')); } catch (_) { } } });
root.Store = Store; if (typeof module !== 'undefined' && module.exports) module.exports = { merge, blank, mergeGames };
})(typeof self !== 'undefined' ? self : globalThis);

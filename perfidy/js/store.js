// Saving. In this browser always; on claude.ai also in your private storage, so another device can carry on.
//   perfidy-save-v1     { ts: when it was saved, g: the game or null }
//   perfidy-record-v1   finished games, the newest first
//   perfidy-watch-v1    the game you only watch, kept on this device only
//   perfidy-prefs-v1    choices about the page itself, kept on this device only: { quick: show the short version of the opening,
//                       watching: the watched game was open last, levels, watchLast, speed: how you watch }
(function (root) {
'use strict';
const KEY = 'perfidy-save-v1', REC = 'perfidy-record-v1', PREFS = 'perfidy-prefs-v1', SEEN = 'perfidy-watch-v1', MOST = 60;

// The browser may refuse to store anything (a private window, for instance). Then the game goes on unsaved.
const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const set = (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); } catch (e) { } };

let cur = get(KEY), rec = get(REC) || [], prefs = get(PREFS) || {}, seen = get(SEEN);
let cloud = null;                              // writes everything to your private storage, once that is known to work
let timer = 0, busy = false, again = false;    // one write at a time, and not more than one every 2.5 seconds

// A game that is only watched never takes the place of your own
function save(g) {
  const only = !!g && !g.me && !!g.lv;
  if (!!prefs.watching !== only) Store.choose('watching', only);
  if (only) { seen = g; set(SEEN, g); } else keep(g);
}
function keep(g) { cur = { ts: Date.now(), g }; set(KEY, cur); queue(); }

const Store = {
  get game() { return cur && cur.g; },
  // your own game as it was last saved, not as a calculation that was broken off may have left it
  get own() { const s = get(KEY); return s && s.ts >= Store.ts ? s.g : Store.game; },
  get watched() { return seen; },
  get ts() { return cur ? cur.ts : 0; },
  get record() { return rec; },
  get prefs() { return prefs; },
  choose(k, v) { prefs[k] = v; set(PREFS, prefs); },
  save,
  clear() { keep(null); },
  log(r) {
    if (rec.some(x => x.id === r.id)) return;
    rec = [r, ...rec].slice(0, MOST);
    set(REC, rec);
    queue();
  },

  // Looks for a copy from another device. onNewer is called when a newer game was found and is now the current one.
  async connect(onNewer) {
    if (!root.claude || !root.claude.use) return;
    const [db, user] = await Promise.all([root.claude.use('db'), root.claude.use('user')]).catch(() => []);
    if (!db || !user) return;
    let id;
    try { id = await user.id(); } catch (e) { return; }
    if (!id) return;
    const doc = db.doc(`data/users/${id}/perfidy`);
    try {
      let s = await doc.get();
      const stale = () => s.metadata && s.metadata.fromCache;
      for (let i = 0; i < 4 && stale(); i++) { await new Promise(r => setTimeout(r, 2500)); s = await doc.get(); }
      if (stale()) return; // never write over something we may not have seen
      if (s.exists) merge(s.data(), onNewer);
    } catch (e) { return; }
    cloud = () => write(doc);
    queue();
  },
};

function merge(theirs, onNewer) {
  const have = new Set(rec.map(r => r.id)), more = JSON.parse(theirs.rec || '[]').filter(r => !have.has(r.id));
  if (more.length) {
    rec = rec.concat(more).sort((a, b) => b.at - a.at).slice(0, MOST);
    set(REC, rec);
  }
  if (theirs.ts <= Store.ts) return;
  const was = JSON.stringify(cur && cur.g);
  cur = { ts: theirs.ts, g: JSON.parse(theirs.g || 'null') };
  set(KEY, cur);
  if (JSON.stringify(cur.g) !== was) onNewer();
}

async function write(doc) {
  if (busy) { again = true; return; }
  busy = true;
  try { await doc.set({ ts: Store.ts, g: JSON.stringify(cur && cur.g || null), rec: JSON.stringify(rec) }); } catch (e) { }
  busy = false;
  if (again) { again = false; queue(); }
}
function queue() {
  if (!cloud) return;
  clearTimeout(timer);
  timer = setTimeout(() => cloud(), 2500);
}

root.Store = Store;
})(self);

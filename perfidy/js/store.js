// Saving. In this browser always; on claude.ai also in your private storage, so another device can carry on.
(function (root) {
'use strict';
const KEY = 'perfidy-save-v1', REC = 'perfidy-record-v1', get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set = (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); } catch (e) { } };
let cloud = null, timer = 0, busy = false, again = false, cur = get(KEY), rec = get(REC) || [];
const Store = {
  get game() { return cur && cur.g; }, get ts() { return cur ? cur.ts : 0; }, get record() { return rec; },
  save(g) { cur = { ts: Date.now(), g }; set(KEY, cur); queue(); }, clear() { cur = { ts: Date.now(), g: null }; set(KEY, cur); queue(); },
  log(r) { if (rec.some(x => x.id === r.id)) return; rec = [r, ...rec].slice(0, 60); set(REC, rec); queue(); },
  async connect(onNewer) {
    if (!root.claude || !root.claude.use) return; const [db, user] = await Promise.all([root.claude.use('db'), root.claude.use('user')]).catch(() => []); if (!db || !user) return; let id; try { id = await user.id(); } catch (e) { return; } if (!id) return; const doc = db.doc(`data/users/${id}/perfidy`);
    try { let s = await doc.get(); for (let i = 0; i < 4 && s.metadata && s.metadata.fromCache; i++) { await new Promise(r => setTimeout(r, 2500)); s = await doc.get(); } if (s.metadata && s.metadata.fromCache) return; if (s.exists) { const d = s.data(), have = new Set(rec.map(r => r.id)), theirs = JSON.parse(d.rec || '[]').filter(r => !have.has(r.id)); if (theirs.length) { rec = rec.concat(theirs).sort((a, b) => b.at - a.at).slice(0, 60); set(REC, rec); } if (d.ts > Store.ts) { const was = JSON.stringify(cur && cur.g); cur = { ts: d.ts, g: JSON.parse(d.g || 'null') }; set(KEY, cur); if (JSON.stringify(cur.g) !== was) onNewer(); } } } catch (e) { return; }
    cloud = async () => { if (busy) { again = true; return; } busy = true; try { await doc.set({ ts: Store.ts, g: JSON.stringify(cur && cur.g || null), rec: JSON.stringify(rec) }); } catch (e) { } busy = false; if (again) { again = false; queue(); } }; queue();
  }
};
function queue() { if (!cloud) return; clearTimeout(timer); timer = setTimeout(() => cloud(), 2500); }
root.Store = Store;
})(self);

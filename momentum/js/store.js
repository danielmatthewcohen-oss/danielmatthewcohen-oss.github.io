/* Momentum: what the learner has done, kept in this browser, and the small snapshots that can be sent to a tutor. */
(function (root) {
  'use strict';
  const MO = root.MO, KEY = 'momentum.v1', DAY = 864e5;
  const fresh = () => ({ v: 1, name: '', opt: { fillUnits: false, theme: '', subject: '' }, t: {}, slips: [], flags: [], days: {}, sets: [], roster: '', size: 3, last: null, lastOf: {}, seen: false });
  const mem = {}, ls = { get(k) { try { return root.localStorage.getItem(k); } catch (e) { return mem[k] || null; } }, set(k, v) { mem[k] = v; try { root.localStorage.setItem(k, v); return true; } catch (e) { return false; } }, del(k) { delete mem[k]; try { root.localStorage.removeItem(k); } catch (e) { /* blocked */ } } };
  const db = MO.db = { data: fresh(), ok: true };
  db.load = () => { try { const d = JSON.parse(ls.get(KEY)); if (d && d.v === 1) db.data = Object.assign(fresh(), d, { opt: Object.assign(fresh().opt, d.opt) }); } catch (e) { db.data = fresh(); } return db.data; };
  let timer = 0;
  db.flush = () => { clearTimeout(timer); timer = 0; db.ok = ls.set(KEY, JSON.stringify(db.data)); return db.ok; };
  db.save = () => { if (!timer) timer = setTimeout(db.flush, 250); };
  db.pending = () => !!timer;
  db.key = KEY;

  const blankTopic = () => ({ flip: {}, sim: [], notice: '', wonder: '', think: { keep: 0, more: 0, done: 0 }, lv: {}, blanks: {}, own: '', ownAns: '', future: '', ask: '', pin: null, conf: 0, at: 0 });
  // read-only look at a topic; db.edit gives one that is stored
  db.topic = id => Object.assign(blankTopic(), db.data.t[id]);
  db.edit = id => { const t = db.data.t[id] = Object.assign(blankTopic(), db.data.t[id]); t.at = Date.now(); db.save(); return t; };
  db.level = (id, slice) => Object.assign(MO.blank(), (db.data.t[id] || { lv: {} }).lv[slice]);
  const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  db.record = function (p, outcome) {
    const t = db.edit(p.topic), rec = MO.score(t.lv[p.slice.id], outcome, Date.now()); t.lv[p.slice.id] = rec;
    if (outcome) { if (!t.pin || !t.pin.mine) t.pin = { l: p.level, s: p.seed }; }
    const k = dayKey(Date.now()); db.data.days[k] = (db.data.days[k] || 0) + 1; db.save(); return rec;
  };
  db.slip = function (p, r, tag) { const l = db.data.slips; l.push({ a: Date.now(), t: p.topic, l: p.level, s: p.seed, r, g: tag || '' }); if (l.length > 240) l.splice(0, l.length - 240); db.save(); };
  db.flagged = p => db.data.flags.some(f => f.t === p.topic && f.l === p.level && f.s === p.seed);
  db.flag = function (p, r, why) { const l = db.data.flags, i = l.findIndex(f => f.t === p.topic && f.l === p.level && f.s === p.seed); if (i >= 0) l.splice(i, 1); else l.push({ a: Date.now(), t: p.topic, l: p.level, s: p.seed, r: r || null, w: why || '' }); if (l.length > 40) l.shift(); db.save(); return i < 0; };

  /* progress, 0 to 1, for each of the four stages */
  db.stages = function (id) {
    const t = MO.byId[id], s = db.topic(id), blanks = MO.blanksOf(t).length;
    return { flip: t.flip.filter((_, i) => s.flip[i]).length / t.flip.length, think: s.think.done ? 1 : 0, practice: t.slices.filter(x => (s.lv[x.id] || {}).done).length / t.slices.length, notes: Math.min(1, Object.values(s.blanks).filter(x => x === true).length / blanks) };
  };
  MO.STAGES = [['flip', 'Flip', 'Play with it first'], ['think', 'Think', 'Work it out on a board'], ['practice', 'Practice', 'One step harder each time'], ['notes', 'Notes', 'For later, or for your tutor']];
  MO.blanksOf = t => t.notes.big.concat(t.notes.steps).flatMap(s => [...s.matchAll(/\[\[(.+?)\]\]/g)].map(m => m[1].split('|')));
  MO.blankRight = (alts, raw) => { const f = s => String(s).toLowerCase().replace(/[−–]/g, '-').replace(/^(the|a|an) /, '').replace(/[.\s]+$/g, '').replace(/\s+/g, ' ').trim(), x = f(raw); return !!x && alts.some(a => f(a) === x); };
  db.streak = function () { let n = 0, t = Date.now(); if (!db.data.days[dayKey(t)]) t -= DAY; while (db.data.days[dayKey(t)]) { n++; t -= DAY; } return n; };
  db.week = () => Array.from({ length: 7 }, (_, i) => { const t = Date.now() - (6 - i) * DAY; return [t, db.data.days[dayKey(t)] || 0]; });
  db.touched = () => MO.topics.filter(t => { const s = db.data.t[t.id]; return s && (Object.keys(s.lv).length || Object.keys(s.flip).length || s.think.done || s.own || s.future || s.ask || s.conf); });

  /* boards: one drawing for each topic, as strokes */
  db.board = id => { try { return JSON.parse(ls.get('momentum.board.' + id)) || null; } catch (e) { return null; } };
  db.saveBoard = (id, b) => (b && b.k.length ? ls.set('momentum.board.' + id, JSON.stringify(b)) : (ls.del('momentum.board.' + id), true));

  db.backup = () => { const b = {}; MO.topics.forEach(t => { const x = db.board(t.id); if (x) b[t.id] = x; }); return JSON.stringify({ app: 'momentum', data: db.data, boards: b }); };
  db.restore = function (text) { const x = JSON.parse(text); if (!x || x.app !== 'momentum' || !x.data || x.data.v !== 1) throw new Error('not a backup'); ls.set(KEY, JSON.stringify(x.data)); Object.keys(x.boards || {}).forEach(id => { if (MO.byId[id]) db.saveBoard(id, x.boards[id]); }); db.load(); };
  db.reset = () => { MO.topics.forEach(t => ls.del('momentum.board.' + t.id)); ls.del(KEY); db.data = fresh(); };

  /* ---------- snapshots small enough for a link ---------- */
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const pipe = async (u8, T, kind) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new T(kind))).arrayBuffer());
  MO.pack = async o => { const u = new TextEncoder().encode(JSON.stringify(o)); return root.CompressionStream ? 'z' + b64(await pipe(u, root.CompressionStream, 'deflate-raw')) : 'j' + b64(u); };
  MO.unpack = async s => { if (!/^[zj][\w-]+$/.test(s) || s.length > 2e5) throw new Error('bad link'); let u = un64(s.slice(1)); if (s[0] === 'z') u = await pipe(u, root.DecompressionStream, 'deflate-raw'); return JSON.parse(new TextDecoder().decode(u)); };

  // Everything a tutor needs, for the chosen topics
  MO.makeBrief = function (ids) {
    const D = db.data, inn = x => ids.includes(x.t), pack = x => { const o = { t: x.t, l: x.l, s: x.s, r: x.r, a: Math.round(x.a / 6e4) }; if (x.g) o.g = x.g; if (x.w) o.w = x.w; return o; };
    const count = {}; D.slips.filter(inn).forEach(x => { if (x.g) { const c = count[x.g] = count[x.g] || {}; c[x.t] = (c[x.t] || 0) + 1; } });
    const wrong = [], seen = new Set(); D.slips.filter(inn).reverse().forEach(x => { const k = x.t + x.l + x.g; if (wrong.length < 10 && !seen.has(k)) { seen.add(k); wrong.push(pack(x)); } });
    return { v: 1, c: MO.CONTENT, n: D.name, d: Math.round(Date.now() / 6e4), g: count, f: D.flags.filter(inn).slice(-12).map(pack), w: wrong, w7: db.week().map(x => x[1]),
      t: ids.map(id => { const s = db.topic(id), st = db.stages(id), o = { i: id, l: MO.byId[id].slices.map(x => { const r = s.lv[x.id]; return r ? [r.done ? 6 : Math.round(r.p * 2), r.n, r.f] : 0; }), p: [st.flip, st.think, st.notes].map(x => Math.round(x * 100)) }; if (s.conf) o.c = s.conf; ['notice', 'wonder', 'own', 'ownAns', 'future', 'ask'].forEach(k => { if (s[k].trim()) o[k] = s[k].trim().slice(0, 700); }); return o; }) };
  };
  // A brief can come from anyone's link, so every field is checked before it is used.
  const str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : ''), int = (x, lo, hi) => (Number.isFinite(+x) ? Math.max(lo, Math.min(hi, Math.round(+x))) : lo);
  const FORCES = ['Gravity', 'Normal force', 'Applied push', 'Friction', 'Tension', 'Air resistance', 'Push of motion'];
  const cleanResp = r => (Array.isArray(r) ? r.slice(0, 6).map(x => { const o = {}; if (!x || typeof x !== 'object') return o; if (x.n != null) o.n = str(String(x.n), 40); if (x.u != null) o.u = str(String(x.u), 24); if (x.o != null) o.o = int(x.o, 0, 9); if (x.d != null) o.d = x.d === 'none' ? 'none' : int(x.d, -360, 720); if (Array.isArray(x.c)) o.c = x.c.slice(0, 6).map(c => int(c, 0, 99)); if (x.s != null) o.s = str(String(x.s), 80); if (Array.isArray(x.g)) o.g = x.g.slice(0, 2).map(p => [0, 1].map(k => int(Array.isArray(p) ? p[k] : 0, -20, 20))); if (x.f && typeof x.f === 'object') { o.f = {}; FORCES.forEach(k => { if (x.f[k] != null) o.f[k] = int(x.f[k], 0, 360); }); } return o; }) : null);
  MO.readBrief = function (b) {
    if (!b || b.v !== 1 || !Array.isArray(b.t)) throw new Error('not a brief');
    const item = x => (x && MO.byId[x.t] && MO.byId[x.t].slices[x.l] && Number.isFinite(x.s) ? { t: x.t, l: x.l, s: x.s, r: cleanResp(x.r), a: int(x.a, 0, 1e9) * 6e4, g: MO.tags[x.g] ? x.g : '', w: str(x.w, 300) } : null), items = l => (Array.isArray(l) ? l.slice(0, 20).map(item).filter(Boolean) : []);
    const g = {}; Object.keys(b.g || {}).forEach(k => { if (MO.tags[k]) { g[k] = {}; Object.keys(b.g[k] || {}).forEach(t => { if (MO.byId[t]) g[k][t] = int(b.g[k][t], 0, 999); }); } });
    return { old: b.c !== MO.CONTENT, name: str(b.n, 40), at: int(b.d, 0, 1e9) * 6e4, habits: g, flags: items(b.f), wrong: items(b.w), week: Array.isArray(b.w7) ? b.w7.slice(0, 7).map(x => int(x, 0, 999)) : [],
      topics: b.t.filter(x => x && MO.byId[x.i]).slice(0, 40).map(x => ({ id: x.i, levels: MO.byId[x.i].slices.map((_, k) => { const r = (x.l || [])[k]; return Array.isArray(r) ? { p: int(r[0], 0, 6) / 2, n: int(r[1], 0, 9999), f: int(r[2], 0, 9999) } : null; }), stages: (Array.isArray(x.p) ? x.p : [0, 0, 0]).map(v => int(v, 0, 100)), conf: int(x.c || 0, 0, 4), notice: str(x.notice, 700), wonder: str(x.wonder, 700), own: str(x.own, 700), ownAns: str(x.ownAns, 700), future: str(x.future, 700), ask: str(x.ask, 700) })) };
  };

  // Turn a brief into a plan for one session
  MO.planSession = function (b) {
    const sum = o => Object.values(o).reduce((a, x) => a + x, 0), habits = Object.keys(b.habits).map(k => ({ tag: k, n: sum(b.habits[k]), topics: Object.keys(b.habits[k]) })).filter(h => h.n > 0 && !['rounding'].includes(h.tag)).sort((x, y) => y.n - x.n || y.topics.length - x.topics.length);
    const lv = []; b.topics.forEach(t => t.levels.forEach((r, i) => { if (r) lv.push({ t: t.id, i, r }); })); const strong = lv.filter(x => x.r.p >= 3).sort((x, y) => y.r.f / y.r.n - x.r.f / x.r.n)[0];
    const next = b.topics.map(t => ({ t: t.id, i: t.levels.findIndex(r => !r || r.p < 3) })).filter(x => x.i >= 0), stuck = lv.filter(x => x.r.p < 3 && x.r.n >= 3).sort((x, y) => x.r.f / x.r.n - y.r.f / y.r.n)[0];
    const mis = b.topics.map(t => { const seen = t.levels.filter(Boolean), m = t.levels.reduce((a, r) => a + (r ? r.p / 3 : 0), 0) / t.levels.length; return { t: t.id, conf: t.conf, m, n: seen.length }; }).filter(x => x.conf && ((x.conf >= 3 && x.m < 0.4) || (x.conf <= 2 && x.m >= 0.75)));
    const steps = [], name = (t, i) => MO.byId[t].slices[i].name + ' (' + MO.byId[t].name + ')';
    if (strong) steps.push(['Warm up', `Ask them to teach you **${name(strong.t, strong.i)}**. They have cleared it, and explaining it out loud shows what is solid.`]);
    if (habits[0]) steps.push(['Main work', `The habit to work on: **${MO.tags[habits[0].tag][0].toLowerCase()}**. Ask: “${MO.tags[habits[0].tag][1]}”`]);
    if (b.flags[0] || b.wrong[0]) steps.push(['Rework', b.flags[0] ? 'Do the problem they flagged for you, below. Let them hold the marker.' : 'Redo one of the missed problems below. Hide the solution, and let them hold the marker.']);
    const go = stuck || next[0]; if (go) steps.push(['Next step', stuck ? `They are stuck on **${name(go.t, go.i)}**. Do two together, then one alone.` : `The next level is **${name(go.t, go.i)}**.`]);
    if (steps.length) steps.push(['Last five minutes', 'Have them make up a problem of their own and add it to their notes.']);
    return { habits, steps, mis };
  };
})(typeof window !== 'undefined' ? window : globalThis);

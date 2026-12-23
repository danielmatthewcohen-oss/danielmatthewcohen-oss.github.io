/* ALTAM study lab: storage, routing and views. */
{
  const AM = window.AM, UI = window.UI, h = UI.h, n = AM.fmt;
  const LESSONS = window.LESSONS || [], QUESTIONS = window.QUESTIONS || [], DRILLS = window.DRILLS || [], CARDS = window.CARDS || [];
  const TOPICS = window.TOPICS, PLAN = window.PLAN, PAST = window.PAST_EXAMS, TECH = window.TECHNIQUE;
  const app = document.getElementById('app');
  const pf = x => (Math.abs(x - Math.round(x)) < 1e-9 ? String(Math.round(x)) : n(x, 1)); // points: 2, 2.5
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plain = html => { const d = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html'); return (d.body.textContent || '').replace(/\s+\n/g, '\n').replace(/[ \t]+/g, ' ').trim(); };

  /* ---------------------------------------------------------------- math */
  window.renderMath = function (el) {
    if (!el || typeof window.renderMathInElement !== 'function') return;
    try {
      window.renderMathInElement(el, { delimiters: [{ left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }], throwOnError: false, ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'option', 'input'] });
      el.querySelectorAll('.katex').forEach(k => { // keep a comma or a period on the same line as the symbol before it
        const e = k.parentNode.childNodes.length === 1 && k.parentNode.localName === 'span' ? k.parentNode : k, n = e.nextSibling, m = n && n.nodeType === 3 && /^[.,;:!?)\]’”%]+/.exec(n.data);
        if (!m || k.closest('.katex-display, .nb') || (k.querySelectorAll('.katex-html > .base').length > 1 && k.querySelector('.katex-html').textContent.length > 14)) return; // a long formula may still break inside
        const s = document.createElement('span'); s.className = 'nb'; e.before(s); s.append(e, m[0]); n.data = n.data.slice(m[0].length);
      });
      window.fitMath(el);
    } catch (e) { /* leave the TeX visible */ }
  };

  /* Long display equations: break them at = + and − rather than make the reader scroll sideways, and
     shrink only what can't break. Hidden equations are fitted when they are shown (renderMath, watch.js). */
  window.fitMath = function (root, again) {
    (root || document).querySelectorAll('.katex-display').forEach(e => {
      if (!e.offsetParent || (!again && e.dataset.fit)) return;
      const k = e.querySelector('.katex'); if (!k) return;
      e.style.fontSize = ''; k.style.whiteSpace = ''; k.classList.remove('fit-wrap'); e.dataset.fit = '1';
      const have = e.clientWidth; if (!have || e.scrollWidth <= have + 1) return;
      k.style.whiteSpace = 'normal'; k.classList.add('fit-wrap');
      if (e.scrollWidth > have + 1) e.style.fontSize = Math.max(0.6, 0.985 * have / e.scrollWidth).toFixed(3) + 'em';
    });
  };
  { let rt = 0, lw = window.innerWidth; window.addEventListener('resize', () => { if (window.innerWidth === lw) return; lw = window.innerWidth; clearTimeout(rt); rt = setTimeout(() => window.fitMath(document, true), 200); }); }

  /* ---------------------------------------------------------------- dates */
  const pad = x => String(x).padStart(2, '0');
  const localISO = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parseLocal = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const addDays = (d, k) => { const x = new Date(d); x.setDate(x.getDate() + k); return x; };
  const DAY = 86400000;
  const fmtDay = d => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const daysUntilExam = () => Math.round((parseLocal(PLAN.exam) - today0()) / DAY);
  const weekIndex = () => Math.floor((today0() - parseLocal(PLAN.start)) / (7 * DAY));

  /* ---------------------------------------------------------------- storage */
  /* Every document lives in localStorage first, so the site works signed out and offline.
     When the db capability is available, documents also live in the viewer's private
     collection data/users/<id>/ and are kept in step with other devices through one
     subscription. Documents merge key by key (the newer side wins a clash), so ticks made
     on the iPad and on the PC both survive. */
  const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
  function deepMerge(older, newer) {
    const out = Object.assign({}, older);
    Object.keys(newer).forEach(k => { out[k] = isObj(newer[k]) && isObj(older[k]) ? deepMerge(older[k], newer[k]) : newer[k]; });
    return out;
  }
  const Store = (() => {
    const KEY = 'altam-lab-v1';
    const load = k => { try { const raw = localStorage.getItem(k); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } };
    const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } };
    let docs = load(KEY) || {};
    let db = null, base = null, syncKey = null, synced = new Set(), ready = false, writing = false, timer = null, retry = null;
    let onStatus = null, onRemote = null, ver = 0, unsub = null;
    const dirty = new Map();
    let status = { mode: 'local', text: 'Saved on this device' };
    const setStatus = (mode, text) => { status = { mode, text }; if (onStatus) onStatus(status); };
    const persist = () => keep(KEY, docs);
    const persistSynced = () => { if (syncKey) keep(syncKey, Array.from(synced)); };
    const doc = id => docs[id] || (docs[id] = {});
    const peek = id => docs[id];
    function save(id) { doc(id).updatedAt = Date.now(); persist(); dirty.set(id, ++ver); queue(); }
    function remove(id) { delete docs[id]; persist(); dirty.set(id, ++ver); queue(); }
    const list = prefix => Object.keys(docs).filter(k => k.startsWith(prefix) && docs[k] && docs[k].updatedAt).map(k => [k, docs[k]]);
    function queue() { if (!ready) return; clearTimeout(timer); timer = setTimeout(flush, 900); }
    // restore a backup file: merge key by key, the newer side winning a clash
    function mergeIn(inc) { let k = 0; Object.entries(inc || {}).forEach(([id, r]) => { if (!isObj(r)) return; const l = docs[id]; docs[id] = l ? ((r.updatedAt || 0) > (l.updatedAt || 0) ? deepMerge(l, r) : deepMerge(r, l)) : r; docs[id].updatedAt = Date.now(); dirty.set(id, ++ver); k++; }); persist(); queue(); return k; }
    async function flush() {
      if (writing || !ready) return;
      writing = true;
      try {
        while (dirty.size && ready) {
          const [id, v] = dirty.entries().next().value;
          const ref = db.doc(base + '/' + id);
          if (docs[id]) { await ref.set(JSON.parse(JSON.stringify(docs[id]))); synced.add(id); }
          else { await ref.delete(); synced.delete(id); }
          persistSynced();
          if (dirty.get(id) === v) dirty.delete(id);
        }
        if (ready) setStatus('synced', 'Saved to your account');
      } catch (e) {
        const code = e && e.code;
        if (code === 'quota_exceeded') setStatus('error', 'Your account storage is full, so new work is saved on this device only');
        else if (['invalid_argument', 'revoked', 'not_granted', 'capability_disabled', 'capability_removed', 'transform_error'].includes(code)) { ready = false; setStatus('local', 'Saved on this device only'); }
        else { setStatus('error', 'Not saved to your account yet. Retrying.'); clearTimeout(retry); retry = setTimeout(queue, 8000 + Math.random() * 4000); }
      } finally { writing = false; }
    }
    function receive(snap) {
      const fromCache = !!(snap.metadata && snap.metadata.fromCache);
      const seen = new Set();
      let changed = false;
      snap.docs.forEach(s => {
        if (!s.exists) return;
        const id = s.id, r = JSON.parse(JSON.stringify(s.data())), l = docs[id];
        seen.add(id);
        if (!fromCache && !synced.has(id)) { synced.add(id); }
        const rt = r.updatedAt || 0, lt = (l && l.updatedAt) || 0;
        if (!l) { docs[id] = r; changed = true; }
        else if (rt > lt) { docs[id] = deepMerge(l, r); changed = true; }
        else if (rt < lt) {
          docs[id] = deepMerge(r, l);
          if (!fromCache && !dirty.has(id)) dirty.set(id, ++ver);
        }
      });
      if (!fromCache) {
        Object.keys(docs).forEach(id => {
          if (seen.has(id) || !docs[id] || !docs[id].updatedAt || dirty.has(id)) return;
          if (synced.has(id)) { delete docs[id]; synced.delete(id); changed = true; } // deleted on another device
          else dirty.set(id, ++ver); // made on this device before it was connected
        });
        persistSynced();
        if (!ready) { ready = true; setStatus('synced', 'Saved to your account'); }
      }
      persist();
      if (ready && dirty.size) queue();
      if (changed && onRemote) onRemote();
    }
    async function connect() {
      if (!window.claude || typeof window.claude.use !== 'function') { setStatus('local', 'Saved on this device only'); return; }
      setStatus('loading', 'Connecting to your account…');
      try {
        const [d, u] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
        const uid = u ? await u.id() : null;
        if (!d || !uid) { setStatus('local', 'Saved on this device only'); return; }
        db = d; base = 'data/users/' + uid; syncKey = KEY + '-synced-' + uid;
        synced = new Set(load(syncKey) || []);
        let confirmed = false;
        const t = setTimeout(() => { if (!confirmed) setStatus('local', 'Your account is not reachable yet, so work is saved on this device for now'); }, 10000);
        unsub = db.collection(base).onSnapshot(snap => {
          if (!(snap.metadata && snap.metadata.fromCache)) { confirmed = true; clearTimeout(t); }
          receive(snap);
        }, () => { clearTimeout(t); ready = false; setStatus('local', 'Saved on this device only'); });
      } catch (e) { setStatus('local', 'Saved on this device only'); }
    }
    return {
      doc, peek, save, remove, list, connect, mergeIn, all: () => JSON.parse(JSON.stringify(docs)),
      get status() { return status; },
      set onStatus(f) { onStatus = f; f(status); },
      set onRemote(f) { onRemote = f; },
      flushNow() { if (ready && dirty.size) { clearTimeout(timer); flush(); } },
    };
  })();
  const P = () => Store.doc('progress');
  const sub = (o, k) => o[k] || (o[k] = {});

  /* ---------------------------------------------------------------- Claude (sample) */
  let samplePromise = null, aiOK = false;
  const getSample = () => samplePromise || (samplePromise = (window.claude && typeof window.claude.use === 'function') ? Promise.resolve(window.claude.use('sample')).catch(() => null) : Promise.resolve(null));
  function showAI() { document.querySelectorAll('.ai-only').forEach(e => e.classList.toggle('hidden', !aiOK)); }
  const HIDE_CODES = ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'];
  async function askClaude(input, out, opts) {
    opts = opts || {};
    out.classList.remove('hidden');
    const sample = await getSample();
    if (!sample) { out.textContent = 'Claude is not available in this view.'; return null; }
    out.textContent = 'Thinking… (a careful answer can take up to a minute)';
    const ctl = new AbortController();
    if (opts.stop) { opts.stop.classList.remove('hidden'); opts.stop.onclick = () => ctl.abort(); }
    const o = { modelTier: opts.tier || 'default', signal: ctl.signal, onText: ({ text }) => { out.textContent = text; } };
    if (opts.cache === false) o.cache = false;
    try {
      const r = await sample(input, o);
      out.textContent = r.text + (r.truncated ? '\n\n(The answer was cut short. Ask for less at a time.)' : '');
      return r.text;
    } catch (e) {
      const code = e && e.code, part = e && e.text ? e.text + '\n\n' : '';
      if (code === 'cancelled') out.textContent = part + 'Stopped.';
      else if (HIDE_CODES.includes(code)) { aiOK = false; showAI(); out.textContent = 'Claude is not available for this page, so the Claude buttons are now hidden.'; }
      else if (code === 'rate_limited') out.textContent = part + 'Claude is busy, or you have reached a usage limit. Try again later.';
      else if (code === 'session_expired') out.textContent = 'Sign in to Claude again, then try once more.';
      else if (code === 'refused') out.textContent = 'Claude did not answer this one. Try rewording it.';
      else if (code === 'prompt_too_large') out.textContent = 'That was too long to send. Shorten it and try again.';
      else out.textContent = part + 'The answer was interrupted. Try again.';
      return null;
    } finally { if (opts.stop) opts.stop.classList.add('hidden'); }
  }

  /* ---------------------------------------------------------------- scoring helpers */
  const partScore = (q, p, got) => { if (!got) return null; const r = p.rubric(q._v); return got.reduce((s, i) => s + (r[i] ? r[i][0] : 0), 0); };
  QUESTIONS.forEach(q => { q._v = q.calc(); });
  // Attempts at a question: the original numbers sit at the top of its document, each fresh set under tries.s<seed>.
  const variant = window.QKIT.variant, newSeed = () => 1 + Math.floor(Math.random() * 99999);
  const loseOf = (p, v) => (typeof p.lose === 'function' ? p.lose(v) : p.lose);
  function attempt(q, seed, make) {
    const d = make ? Store.doc('wa-' + q.id) : Store.peek('wa-' + q.id); if (!d || !seed) return d || null;
    return make ? sub(sub(d, 'tries'), 's' + seed) : (d.tries || {})['s' + seed] || null;
  }
  function attempts(q) {
    const d = Store.peek('wa-' + q.id); if (!d) return [];
    return [[0, d]].concat(Object.entries(d.tries || {}).map(([k, t]) => [Number(k.slice(1)), t])).map(([seed, t]) => {
      let s = 0, pts = 0, k = 0; q.parts.forEach(p => { const g = (t.got || {})[p.id]; if (g) { s += partScore(q, p, g); pts += p.pts; k++; } });
      return { seed, at: t.at || 0, s, pts, k, all: k === q.parts.length };
    }).filter(a => a.k).sort((a, b) => b.at - a.at);
  }
  function qScore(q) { const a = attempts(q); return a.find(x => x.all) || a[0] || null; } // the latest complete attempt counts
  function mastery(t) {
    const sig = [];
    let s = 0, pts = 0; QUESTIONS.filter(q => q.topic === t).forEach(q => { const r = qScore(q); if (r) { s += r.s; pts += r.pts; } });
    if (pts) sig.push(['Written answers', s / pts, 0.5]);
    let ts = 0, tm = 0; // timed papers: mocks from the bank, and SOA papers scored in the tracker
    Object.values(P().mocks || {}).forEach(r => { const b = r.kind === 'bank' && r.topic && r.topic[t]; if (b) { ts += b[0]; tm += b[1]; } });
    const px = P().past || {};
    PAST.forEach(e => e.qs.forEach(([qp, , tp], j) => { const v = px[`${e.id}-${j + 1}`]; if (v != null && v !== '' && tp.includes(t)) { ts += Number(v) / tp.length; tm += qp / tp.length; } }));
    if (tm) sig.push(['Timed papers', ts / tm, 0.4]);
    const dr = P().drills || {}; let ok = 0, tot = 0;
    DRILLS.filter(d => d.topic === t).forEach(d => { const r = dr[d.id]; if (r && r.last) { ok += r.last.reduce((a, b) => a + b, 0); tot += r.last.length; } });
    if (tot) sig.push(['Drills', ok / tot, 0.2]);
    const cd = (Store.peek('cards') || {}).c || {}; const cs = CARDS.filter(c => c.topic === t); const seen = cs.filter(c => cd[c.id]);
    if (seen.length) sig.push(['Cards', cs.filter(c => cd[c.id] && cd[c.id].ivl >= 7).length / cs.length, 0.15]);
    const ls = LESSONS.filter(l => l.topic === t), done = ls.filter(l => (P().lessons || {})[l.id]).length;
    if (done) sig.push(['Lessons', done / ls.length, 0.15]);
    if (!sig.length) return null;
    const w = sig.reduce((a, x) => a + x[2], 0);
    return { pct: sig.reduce((a, x) => a + x[1] * x[2], 0) / w, sig };
  }

  /* ---------------------------------------------------------------- router */
  const cleanups = [], hiders = [];
  const onLeave = f => cleanups.push(f);
  const onHide = f => hiders.push(f); // run when the tab is hidden, so typed work is saved before it closes
  const navKey = hsh => hsh.startsWith('lesson-') ? 'learn' : hsh.startsWith('q-') ? 'practice' : hsh.startsWith('drill-') ? 'drills' : /^(watch|video)-/.test(hsh) ? 'watch' : hsh.startsWith('exam-room') ? 'exam-room' : hsh === 'grade-it' ? 'technique' : hsh;
  const currentHash = () => { try { return decodeURIComponent(location.hash.slice(1)) || 'home'; } catch (e) { return 'home'; } };
  function route(keepScroll) {
    while (cleanups.length) { try { cleanups.pop()(); } catch (e) { /* ignore */ } }
    hiders.length = 0;
    const hsh = currentHash();
    let view = VIEWS[hsh];
    if (!view) {
      if (hsh.startsWith('lesson-')) view = () => viewLesson(hsh.slice(7));
      else if (hsh.startsWith('watch-')) view = () => window.LAB_VIEWS.watch(C, hsh.slice(6));
      else if (hsh.startsWith('video-')) view = () => window.LAB_VIEWS.video(C, hsh.slice(6));
      else if (hsh.startsWith('exam-room-')) view = () => window.LAB_VIEWS.examRoom(C, hsh.slice(10));
      else if (hsh.startsWith('q-')) view = () => viewQuestion(hsh);
      else if (hsh.startsWith('drill-')) view = () => viewDrill(hsh.slice(6));
      else view = viewHome;
    }
    app.textContent = '';
    view();
    const key = navKey(hsh);
    document.querySelectorAll('.nav a').forEach(a => { if (a.getAttribute('href') === '#' + key) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    window.renderMath(app); showAI();
    // keep the current section visible in the scrolling navigation bar
    const cur = document.querySelector('.nav a[aria-current]'), nv = cur && cur.closest('.nav');
    if (nv) { const a = cur.getBoundingClientRect(), b = nv.getBoundingClientRect(); if (a.left < b.left || a.right > b.right) nv.scrollLeft += a.left - b.left - (b.width - a.width) / 2; }
    if (keepScroll === true) return;
    if (hsh === 'grade-it') { const g = document.getElementById('grade-it-sec'); if (g) g.scrollIntoView(); } else window.scrollTo(0, 0);
  }
  // Another device saved something: redraw list pages in place; fill empty answer boxes on a question page.
  function onRemoteChange() {
    const a = document.activeElement;
    if (a && app.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
    const hsh = currentHash();
    if (/^(home|learn|watch|practice|drills|plan|exams|errors)$/.test(hsh)) { const y = window.scrollY; route(true); window.scrollTo(0, y); return; }
    if (hsh.startsWith('q-')) {
      const [qid, set] = hsh.split('~'), q = QUESTIONS.find(x => x.id === qid), d = (q && attempt(q, Number(set) || 0, false)) || {};
      app.querySelectorAll('textarea.booklet').forEach(t => { const pid = t.id.split('-').pop(); if (!t.value && d.ans && d.ans[pid]) t.value = d.ans[pid]; });
    }
  }

  // Videos come first in a week, although they were added at the end of its list (saved ticks go by position in the list).
  const inOrder = tasks => { const a = tasks.map((t, j) => [t, j]); return a.filter(x => x[0].kind === 'video').concat(a.filter(x => x[0].kind !== 'video')); };
  const howVideo = q => (window.VIDEOS || []).find(v => v.kind === 'howto' && v.topic === q.topic && v.practice === q.id) || (window.VIDEOS || []).find(v => v.kind === 'howto' && v.topic === q.topic);
  const topicName = t => (t === 0 ? 'General' : TOPICS[t].name);
  const taskHref = (k, ref) => ({ technique: ref === 'grade-it' ? '#grade-it' : '#technique', lesson: '#lesson-' + ref, question: '#' + ref, drill: '#drill-' + ref, cards: '#cards', past: /-all$/.test(ref) ? '#exam-room-' + ref.slice(0, -4) : '#exams', watch: '#watch-' + ref, video: '#video-' + ref }[k] || ({ errors: '#errors', dashboard: '#home' }[ref] || null));

  /* ================================================================ HOME */
  function viewHome() {
    const days = daysUntilExam(), wi = Math.max(0, Math.min(16, weekIndex())), wk = PLAN.weeks[wi];
    const started = weekIndex() >= 0;
    const wrap = h('div', { class: 'wrap' });
    wrap.innerHTML = `
<section class="grid2">
  <div class="block em">
    <div class="big">${days > 0 ? days : 0}</div>
    <div style="font-size:24px;font-weight:800;line-height:1.1">days until ALTAM</div>
    <p>Tuesday 20 April 2027 · 3 hours · 6 questions · 60 points</p>
    <p><b>${started ? 'Week ' + (wi + 1) + ' of 17' : 'The plan starts Monday 21 December'}:</b> ${esc(wk.title)}</p>
    <div class="row"><a class="btn" href="#plan">Open the plan</a><a class="btn ghost" style="border-color:var(--em-ink);color:var(--em-ink)" href="#technique">Write for the grader</a></div>
  </div>
  <div class="block pink">
    <h2 style="margin-top:0">Next up this week</h2>
    <ul class="list" id="next"></ul>
  </div>
</section>
<div id="hvid"></div>
<section class="band">
  <h2>Where you stand</h2>
  <p class="lead">Built mostly from your self-graded written answers and timed papers, plus drills, flashcards and lessons. Grade strictly: the bars are only as honest as your grading.</p>
  <div class="bars" id="mastery"></div>
</section>
<section class="band">
  <h2>What ALTAM always asks</h2>
  <p class="lead">Average points per sitting by topic, over the seven sittings from Spring 2023 to Spring 2026 (a question on two topics counts half to each).</p>
  <div class="bars" id="always"></div>
  <ul>
    <li>A pension question, a universal life question and an embedded options question have appeared in every one of the seven sittings.</li>
    <li>Since October 2024, Question 1 has been answered in Excel.</li>
    <li>Thiele or Euler steps for multi-state policy values appear in almost every sitting.</li>
    <li>Maximum likelihood appeared in 4 of 7 sittings; no-lapse guarantee reserves in 2 of the last 3.</li>
    <li>In Spring 2026 the examiners said embedded options were the lowest-scoring topic.</li>
  </ul>
</section>
<section class="band grid3" id="quick"></section>`;
    app.append(wrap);
    // next up
    const ul = wrap.querySelector('#next'), pl = sub(P(), 'plan');
    const todo = inOrder(wk.tasks).map(([t, j]) => ({ t, key: `w${wi}-${j}` })).filter(x => !pl[x.key]).slice(0, 5);
    if (!todo.length) ul.innerHTML = '<li class="item">Everything for this week is checked off. Look ahead in the plan or redo a weak question.</li>';
    todo.forEach(({ t, key }) => {
      const li = h('li'), row = h('label', { class: 'item' }), cb = h('input', { type: 'checkbox', 'aria-label': 'Mark done: ' + t.text, style: 'width:22px;height:22px;accent-color:var(--ink)' });
      cb.addEventListener('change', () => { sub(P(), 'plan')[key] = cb.checked; Store.save('progress'); });
      const href = taskHref(t.kind, t.ref), tx = href ? h('a', { href }, t.text) : h('span', null, t.text);
      row.append(cb, tx); if (t.mins) row.append(h('span', { class: 'meta small' }, t.mins + ' min'));
      li.append(row); ul.append(li);
    });
    const hv = LV.videoCards(C, LV.nextVideos(C, 4), 'Watch next'); if (hv) { hv.classList.add('v-four'); hv.querySelector('h2').after(h('p', { class: 'lead' }, 'Short videos: how each idea works, and how to write the answer.')); wrap.querySelector('#hvid').append(hv); }
    // mastery
    const mb = wrap.querySelector('#mastery');
    [1, 2, 3, 4, 5, 6, 7].forEach(t => {
      const m = mastery(t), row = h('div', { class: 'bar-row' });
      const lab = h('a', { href: '#learn', style: 'font-weight:700' }, TOPICS[t].name);
      const track = h('div', { class: 'bar-track', title: m ? m.sig.map(s => s[0] + ' ' + Math.round(100 * s[1]) + '%').join(' · ') : 'No data yet' });
      const fill = h('div', { class: 'bar-fill em', style: 'width:' + (m ? Math.round(100 * m.pct) : 0) + '%' });
      track.append(fill);
      row.append(lab, track, h('div', { class: 'bar-val' }, m ? Math.round(100 * m.pct) + '%' : 'not yet'));
      mb.append(row);
    });
    // always asks
    const tot = {}; PAST.forEach(e => e.qs.forEach(([pts, , tp]) => tp.forEach(t => { tot[t] = (tot[t] || 0) + pts / tp.length; })));
    const ab = wrap.querySelector('#always'), mx = Math.max(...Object.values(tot));
    [1, 2, 3, 4, 5, 6, 7].sort((a, b) => tot[b] - tot[a]).forEach(t => {
      const row = h('div', { class: 'bar-row' }), track = h('div', { class: 'bar-track' });
      track.append(h('div', { class: 'bar-fill', style: 'width:' + Math.round(100 * tot[t] / mx) + '%' }));
      row.append(h('div', { style: 'font-weight:700' }, TOPICS[t].name), track, h('div', { class: 'bar-val' }, n(tot[t] / PAST.length, 1) + ' pts'));
      ab.append(row);
    });
    // quick cards
    const qk = wrap.querySelector('#quick');
    const unseen = QUESTIONS.filter(q => !qScore(q)), weakest = QUESTIONS.map(q => ({ q, r: qScore(q) })).filter(x => x.r).sort((a, b) => a.r.s / a.r.pts - b.r.s / b.r.pts)[0];
    const pickQ = unseen.length ? unseen[(new Date().getDate()) % unseen.length] : (weakest ? weakest.q : QUESTIONS[0]);
    const due = dueCards().length;
    qk.innerHTML = `
<div class="card"><h3>Question to do next</h3><p>${esc(pickQ.title)}</p><p class="muted small">${pickQ.points} points · ${esc(TOPICS[pickQ.topic].name)}${unseen.length ? '' : ' · your lowest score so far'}</p><div class="row"><a class="btn" href="#${pickQ.id}${unseen.length ? '' : '~new'}">${unseen.length ? 'Start it' : 'Redo it with fresh numbers'}</a><a class="btn ghost" href="#watch-${pickQ.id}">Watch it solved</a></div></div>
<div class="card"><h3>Flashcards</h3><p><b>${due}</b> due today. Short, daily, and focused on why things work.</p><a class="btn" href="#cards">Review</a></div>
<div class="card"><h3>Five-minute drill</h3><p>Randomised calculations with full working, across all seven topics.</p><a class="btn" href="#drill-mixed">Start a mixed drill</a></div>`;
  }

  /* ================================================================ TECHNIQUE */
  function viewTechnique() {
    const wrap = h('div', { class: 'wrap content' });
    wrap.innerHTML = `
<h1>Write for the grader</h1>
<p class="lead">Each written-answer part is graded against a rubric of small steps: a formula, a substituted value, a reason, a conclusion. Full credit means the grader can find every step on the page. This page is about collecting those steps.</p>
<section class="grid2" style="margin-top:20px">
  <div class="block pink"><h2 style="margin-top:0">The rule</h2><p style="font-size:19px"><b>Formula, numbers, result, reason.</b> Write the formula before the numbers, give intermediate values, answer what was asked to the precision asked, and give a reason for every statement.</p></div>
  <div class="block plain"><h2 style="margin-top:0">The budget</h2><p style="font-size:19px"><b>About 3 minutes per point.</b> The points for a part tell you how many separate things the grader is looking for. Plan on 2.7 minutes a point and keep the rest for the Excel file and for checking.</p></div>
</section>
<div id="tvid"></div>
<h2>The exam, exactly</h2>
<div class="table-wrap"><table class="num wrapcells"><tbody>${TECH.FACTS.map(([a, b]) => `<tr><th style="width:12em">${a}</th><td>${b}</td></tr>`).join('')}</tbody></table></div>
<h2>Three answers to the same 2-point part</h2>
<p>"Show that the annual premium is 3,080 to the nearest 10. You should calculate the value to the nearest 0.1."</p>
<div class="grid3">
  <div class="card"><h3>Scores 0 to 1</h3>${TECH.ANATOMY.poor}<p class="muted small">A number with nothing behind it. If it is wrong there is nothing to give credit for; even if right, the method point is missing.</p></div>
  <div class="card"><h3>Scores 1</h3>${TECH.ANATOMY.ok}<p class="muted small">A formula, but not applied to this model (which annuity? which loading?), and no working to the precision asked.</p></div>
  <div class="card" style="border-color:var(--em)"><h3>Scores 2 of 2</h3>${TECH.ANATOMY.good}<p class="muted small">Method named, formula for this model, numbers substituted, result more precise than the given value.</p></div>
</div>
<h2>What each verb asks for</h2>
<div class="table-wrap"><table class="num wrapcells stack"><thead><tr><th>Verb</th><th>They want</th><th>Write</th><th>How it is scored</th></tr></thead><tbody>
${TECH.VERBS.map(v => `<tr><th>${v[0]}</th><td>${v[1]}</td><td>${v[2]}</td><td>${v[3]}</td></tr>`).join('')}</tbody></table></div>
<h2>Protocols</h2>
<div class="grid2" id="protocols" style="border:0;gap:14px"></div>
<h2 id="exam-points">What the examiners keep seeing</h2>
<p class="lead">Summaries of the graders' comments in recent examiners' reports, with what to do instead. Filter by topic.</p>
<div class="chips" id="lchips"></div>
<ul class="list" id="llist" style="margin-top:12px"></ul>
<h2 id="grade-it-sec">Grade this answer</h2>
<p class="lead">Score each sample answer yourself, then compare with how a grader would score it. This trains you to see your own work the way they do.</p>
<div id="ex"></div>`;
    app.append(wrap);
    const tv = LV.videoCards(C, (window.VIDEOS || []).filter(v => v.view === 'technique'), 'Watch it first', true); if (tv) wrap.querySelector('#tvid').append(tv);
    const pr = wrap.querySelector('#protocols');
    TECH.PROTOCOLS.forEach(p => { const c = h('div', { class: 'card' }); c.innerHTML = `<h3>${p.title}</h3>${p.html}`; pr.append(c); });
    // examiner lessons
    let filt = 'all';
    const chips = wrap.querySelector('#lchips'), list = wrap.querySelector('#llist');
    const opts = [['all', 'All']].concat([[0, 'General']]).concat([1, 2, 3, 4, 5, 6, 7].map(t => [t, TOPICS[t].short]));
    const drawL = () => {
      list.textContent = '';
      TECH.LESSONS.filter(l => filt === 'all' || l[0] === filt).forEach(l => {
        const li = h('li'); li.innerHTML = `<div class="item" style="display:block"><div class="row"><span class="tag">${l[1]}</span><span class="tag em">${esc(topicName(l[0]))}</span></div><p style="margin:.4em 0 .2em"><b>${l[2]}</b></p><p style="margin:0">${l[3]}</p></div>`;
        list.append(li);
      });
      window.renderMath(list);
    };
    opts.forEach(([v, lab]) => { const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(v === filt) }, lab); b.addEventListener('click', () => { filt = v; chips.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', String(c === b))); drawL(); }); chips.append(b); });
    drawL();
    // exercises
    const ex = wrap.querySelector('#ex');
    TECH.EXERCISES.forEach((e, k) => {
      const c = h('div', { class: 'card', style: 'margin:14px 0' });
      c.innerHTML = `<h3>Exercise ${k + 1} <span class="pts">${e.pts} pts</span></h3><p>${e.q}</p>`;
      e.answers.forEach((a, j) => {
        const box = h('div', { style: 'border-top:1px solid var(--soft);padding:10px 0' });
        box.innerHTML = `<p style="margin:0 0 6px"><b>Answer ${String.fromCharCode(65 + j)}.</b></p><div style="background:var(--booklet);padding:8px 12px">${a.text}</div>`;
        const row = h('div', { class: 'row', style: 'margin-top:8px' }); row.append(h('span', { class: 'small' }, 'Your score:'));
        const res = h('div', { class: 'hidden', style: 'margin-top:8px' });
        for (let s = 0; s <= e.pts; s++) {
          const b = h('button', { type: 'button', class: 'chip' }, String(s));
          b.addEventListener('click', () => {
            row.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
            res.classList.remove('hidden');
            res.innerHTML = `<b>${s === a.score ? 'Same as the grader' : 'Grader: ' + a.score + ' of ' + e.pts}</b>${s === a.score ? ` (${a.score} of ${e.pts})` : ''}. ${esc(a.why)}`;
          });
          row.append(b);
        }
        box.append(row, res); c.append(box);
      });
      const rb = h('details', { style: 'margin-top:8px' }); rb.innerHTML = `<summary style="cursor:pointer;min-height:44px;display:flex;align-items:center">Show the rubric</summary><p>${e.rubric}</p>`;
      c.append(rb); ex.append(c);
    });
  }

  /* ================================================================ LEARN */
  function viewLearn() {
    const wrap = h('div', { class: 'wrap' });
    const L = P().lessons || {};
    wrap.innerHTML = `<h1>Learn the ideas</h1><p class="lead">Twenty lessons covering the whole syllabus. Each starts with the one idea that makes the topic click, and has a short video. Then it works through why the formulas look the way they do, shows the traps that cost points, and ends with quick checks. Most have an explorer you can play with.</p>`;
    [1, 2, 3, 4, 5, 6, 7].forEach(t => {
      const ls = LESSONS.filter(l => l.topic === t); if (!ls.length) return;
      const sec = h('section', { class: 'band' });
      sec.innerHTML = `<h2>${TOPICS[t].name} <span class="tag">${TOPICS[t].weight} of the exam</span></h2><p class="muted">${TOPICS[t].what}</p>`;
      const ul = h('ul', { class: 'list' });
      ls.forEach(l => { const li = h('li'); li.innerHTML = `<a class="item" href="#lesson-${l.id}"><span class="done-mark ${L[l.id] ? 'on' : ''}" aria-label="${L[l.id] ? 'done' : 'not done'}">${L[l.id] ? '✓' : ''}</span><span class="title">${esc(l.title)}</span><span class="meta"><span class="small muted">${l.mins} min</span>${LV.videosFor('lesson', l.id).length ? '<span class="tag pink">video</span>' : ''}${l.explorer ? '<span class="tag em">explorer</span>' : ''}</span></a>`; ul.append(li); });
      sec.append(ul); wrap.append(sec);
    });
    app.append(wrap);
  }

  function viewLesson(id) {
    const i = LESSONS.findIndex(l => l.id === id); if (i < 0) return viewLearn();
    const l = LESSONS[i], prev = LESSONS[i - 1], next = LESSONS[i + 1], done = !!(P().lessons || {})[id];
    const wrap = h('div', { class: 'wrap content' });
    const qs = QUESTIONS.filter(q => q.topic === l.topic), ds = DRILLS.filter(d => d.topic === l.topic);
    wrap.innerHTML = `
<p class="small"><a href="#learn">All lessons</a> · ${esc(TOPICS[l.topic].name)}</p>
<h1>${esc(l.title)}</h1><p class="muted">${l.mins} minutes</p>
<div class="idea"><b>The idea.</b> ${l.idea}</div>
<div id="lvid"></div>
<div class="lesson-body">${l.body}</div>
<div id="sim"></div>
<div id="exp"></div>
${l.traps && l.traps.length ? `<div class="traps"><h3>Traps that cost points</h3><ul>${l.traps.map(t => `<li>${t}</li>`).join('')}</ul></div>` : ''}
${l.checks && l.checks.length ? '<h2>Check yourself</h2><div id="checks"></div>' : ''}
<div class="row" style="margin-top:20px"><button class="btn ${done ? 'ghost' : 'em'}" id="mark" type="button">${done ? 'Marked as done ✓' : 'Mark lesson as done'}</button></div>
<h2>Practice this topic</h2>
<ul class="list">${qs.map(q => `<li class="q-li"><a class="item" href="#${q.id}"><span class="title">${esc(q.title)}</span><span class="meta"><span class="tag">${q.points} pts</span></span></a><a class="watch-link" href="#watch-${q.id}">Watch it solved</a></li>`).join('')}
${ds.map(d => `<li><a class="item" href="#drill-${d.id}"><span class="title">Drill: ${esc(d.title)}</span></a></li>`).join('')}</ul>
<div class="tutor ai-only hidden"><div class="ex-head"><h3>Ask Claude about this lesson</h3><p class="ex-intro">Ask why something works, for another example, or to check your reasoning. Uses your own Claude account; the first question asks your permission.</p></div><div class="tb"><div id="msgs" aria-live="polite"></div><label class="ctl-name" for="tq-${l.id}">Your question</label><textarea id="tq-${l.id}" placeholder="e.g. Why does the forward equation have an inflow term?"></textarea><div class="row" style="margin-top:8px"><button class="btn" id="ask" type="button">Ask</button><button class="btn ghost hidden" id="tstop" type="button">Stop</button></div></div></div>
<div class="pager">${prev ? `<a class="btn ghost" href="#lesson-${prev.id}">← ${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a class="btn ghost" href="#lesson-${next.id}">${esc(next.title)} →</a>` : ''}</div>`;
    app.append(wrap);
    const lv = LV.videoCards(C, LV.videosFor('lesson', id), null, true); if (lv) wrap.querySelector('#lvid').append(lv);
    if (l.sim && window.SIMS && window.SIMS[l.sim]) { try { window.SIMS[l.sim](wrap.querySelector('#sim')); } catch (e) { console.error(e); wrap.querySelector('#sim').textContent = 'The simulation could not start.'; } }
    if (l.explorer && window.EXPLORERS[l.explorer]) { try { window.EXPLORERS[l.explorer](wrap.querySelector('#exp')); } catch (e) { wrap.querySelector('#exp').textContent = 'The explorer could not start.'; } }
    // checks
    const ck = wrap.querySelector('#checks');
    if (ck) l.checks.forEach((c, k) => {
      const box = h('div', { class: 'check' }); box.innerHTML = `<div><b>${k + 1}.</b> ${c.q}</div>`;
      const opts = h('div', { class: 'opts' }), why = h('div', { class: 'why hidden' }); why.innerHTML = c.why;
      c.opts.forEach((o, j) => {
        const b = h('button', { type: 'button', class: 'opt' }); b.innerHTML = o;
        b.addEventListener('click', () => {
          opts.querySelectorAll('.opt').forEach((x, jj) => { x.classList.toggle('right', jj === c.a); x.classList.toggle('wrong', jj === j && j !== c.a); });
          why.classList.remove('hidden');
          sub(P(), 'checks')[id + '-' + k] = j === c.a; Store.save('progress');
        });
        opts.append(b);
      });
      box.append(opts, why); ck.append(box);
    });
    const mark = wrap.querySelector('#mark');
    mark.addEventListener('click', () => { const L2 = sub(P(), 'lessons'); L2[id] = !L2[id]; Store.save('progress'); mark.textContent = L2[id] ? 'Marked as done ✓' : 'Mark lesson as done'; mark.className = 'btn ' + (L2[id] ? 'ghost' : 'em'); });
    // tutor
    const msgs = wrap.querySelector('#msgs'), ta = wrap.querySelector('#tq-' + l.id), ask = wrap.querySelector('#ask'), tstop = wrap.querySelector('#tstop');
    const turns = [];
    const rules = `You are a patient tutor for the Society of Actuaries written-answer exam ALTAM (Advanced Long-Term Actuarial Mathematics; textbook: Dickson, Hardy and Waters, AMLCR 3rd edition). The student failed the exam once and wants to understand WHY things work rather than memorize. They are studying this lesson:\n\nTITLE: ${l.title}\nKEY IDEA: ${plain(l.idea)}\nLESSON TEXT: ${plain(l.body).slice(0, 7000)}\n\nAnswer each question clearly and conceptually. Use a small numerical example when it helps. Where relevant, say how an exam answer should be written to earn the points. Write math in plain text (no LaTeX, no Markdown tables). Keep answers under 250 words unless asked for more. If you are not sure of a fact about the exam itself, say so.`;
    ask.addEventListener('click', async () => {
      const qtext = ta.value.trim(); if (!qtext) return;
      const out = h('div', { class: 'msg ai' });
      msgs.append(h('div', { class: 'msg me' }, qtext), out); ta.value = '';
      turns.push({ role: 'user', content: qtext });
      ask.disabled = true;
      const ans = await askClaude([{ role: 'user', content: rules }].concat(turns.slice(-12)), out, { tier: 'default', cache: false, stop: tstop });
      ask.disabled = false;
      if (ans) turns.push({ role: 'assistant', content: ans }); else turns.pop();
    });
  }

  /* ================================================================ PRACTICE */
  function viewPractice() {
    const wrap = h('div', { class: 'wrap' });
    wrap.innerHTML = `<h1>Written-answer practice</h1>
<p class="lead">Twelve original questions in the style of the exam, 118 points in all. Each one can be redone with <b>fresh numbers</b> as often as you like, with a full solution and rubric for the new numbers.</p>
<section class="grid2" style="margin:18px 0">
  <div class="block pink"><h2 style="margin-top:0">How to use them</h2><ol><li>Start the timer: 2.7 minutes per point.</li><li>Write the answer as in the booklet: on paper or in the yellow box.</li><li>Open the model solution and check off only the rubric steps your answer <em>clearly</em> shows.</li><li>Log each lost point in the error log.</li><li>A week later, redo it with <b>fresh numbers</b>, so you can't rely on remembering the answer.</li></ol><p style="margin:.6em 0 0">Stuck, or new to the topic? <a href="#watch">Watch a question solved</a> first.</p></div>
  <div class="block plain"><h2 style="margin-top:0">Then do the real thing</h2><p>After the bank, use the SOA's own past papers in the <a href="#exams">past exams</a> tracker. The plan schedules four full timed papers in the last five weeks.</p><p class="ai-only hidden">Each part also has <b>Ask Claude to grade</b>: it scores your typed answer against the rubric and says what was missing.</p></div>
</section>`;
    [1, 2, 3, 4, 5, 6, 7].forEach(t => {
      const qs = QUESTIONS.filter(q => q.topic === t); if (!qs.length) return;
      const sec = h('section', { class: 'band', style: 'padding:12px 0' }); sec.innerHTML = `<div class="row v-head"><h2 style="margin-top:.4em">${TOPICS[t].name}</h2><span class="spacer"></span>${howVideo(qs[0]) ? `<a class="watch-link" href="#video-${howVideo(qs[0]).id}">Video: how to answer</a>` : ''}</div>`;
      const ul = h('ul', { class: 'list' });
      qs.forEach(q => { const r = qScore(q); const li = h('li', { class: 'q-li' }); li.innerHTML = `<a class="item" href="#${q.id}"><span class="title">${esc(q.title)}</span><span class="meta">${q.excel ? '<span class="tag em">Excel practice</span>' : ''}<span class="tag">${q.points} pts</span><span class="small ${r ? '' : 'muted'}">${r ? `${pf(r.s)} / ${r.pts}${r.all ? '' : ' (partly graded)'}${r.seed ? ', fresh numbers' : ''}` : 'not attempted'}</span></span></a>${r ? `<a class="watch-link" href="#${q.id}~new">Fresh numbers</a>` : `<a class="watch-link" href="#watch-${q.id}">Watch</a>`}`; ul.append(li); });
      sec.append(ul); wrap.append(sec);
    });
    app.append(wrap);
  }

  let errPrefill = null;
  // keep the 12 most recent fresh sets of a question, so its document stays small
  function prune(q) { const t = (Store.peek('wa-' + q.id) || {}).tries; if (!t) return; Object.keys(t).sort((a, b) => (t[b].at || 0) - (t[a].at || 0)).slice(12).forEach(k => { delete t[k]; }); }
  function viewQuestion(arg) {
    const [id, set] = arg.split('~'), q = QUESTIONS.find(x => x.id === id); if (!q) return viewPractice();
    if (set === 'new') { location.replace('#' + id + '~' + newSeed()); return; }
    const seed = /^\d{1,6}$/.test(set || '') ? Number(set) : 0, v = variant(q, seed), D = () => attempt(q, seed, true), peekD = () => attempt(q, seed, false) || {};
    const wrap = h('div', { class: 'wrap content' });
    const pace = Math.round(q.points * 2.7), mode = ansMode();
    wrap.innerHTML = `
<p class="small"><a href="#practice">All questions</a> · ${esc(TOPICS[q.topic].name)}</p>
<div class="qhead"><div><h1>${esc(q.title)}</h1><div class="row"><span class="tag">${q.points} points</span>${q.excel ? '<a class="tag em" href="#video-excel">Good Excel practice: set it up as the Q1 workbook</a>' : ''}</div></div>
<div class="timer" id="timer"><div><div class="t" id="tt">0:00</div><div class="small muted">Exam pace ${pace} min</div></div><button class="btn small" id="tgo" type="button">Start</button><button class="btn ghost small" id="treset" type="button">Reset</button></div></div>
<div class="row qmode"><b class="small">Numbers</b><a class="chip" href="#${q.id}"${seed ? '' : ' aria-current="true"'}>Original</a><a class="chip" href="#${q.id}~new"${seed ? ' aria-current="true"' : ''}>${seed ? 'Fresh numbers: set ' + seed : 'Fresh numbers'}</a>${seed ? `<a class="btn ghost small" href="#${q.id}~new">Another set</a>` : ''}</div>
<div class="stem">${q.stem(v)}</div>
<div class="row qmode"><b class="small">Answer by</b><div class="row" id="qmode"></div><span class="spacer"></span>${howVideo(q) ? `<a class="btn ghost small" href="#video-${howVideo(q).id}">Video: how to answer</a>` : ''}<a class="btn ghost small" href="#watch-${q.id}">${seed ? 'Watch the original solved' : 'Watch it solved'}</a><a class="btn ghost small" href="#watch-${q.id}-${seed ? 'fresh-' + seed : 'try'}">Write it step by step</a></div>
<div id="parts"></div>
<div class="card" style="margin-top:24px"><div class="score-line" id="total"></div><p class="muted small" id="totnote"></p><div id="tries"></div><div class="row"><button class="btn ghost" id="logerr" type="button">Log a lost point</button><a class="btn ghost" href="#practice">Back to the list</a></div></div>`;
    app.append(wrap);
    // timer
    let t0 = null, acc = 0, iv = null;
    const tt = wrap.querySelector('#tt'), tgo = wrap.querySelector('#tgo'), tbox = wrap.querySelector('#timer');
    const show = () => { const s = Math.floor((acc + (t0 ? Date.now() - t0 : 0)) / 1000); tt.textContent = Math.floor(s / 60) + ':' + pad(s % 60); tbox.classList.toggle('over', s > pace * 60); };
    tgo.addEventListener('click', () => { if (t0) { acc += Date.now() - t0; t0 = null; clearInterval(iv); tgo.textContent = 'Resume'; } else { t0 = Date.now(); iv = setInterval(show, 500); tgo.textContent = 'Pause'; } show(); });
    wrap.querySelector('#treset').addEventListener('click', () => { t0 = null; acc = 0; clearInterval(iv); tgo.textContent = 'Start'; show(); });
    onLeave(() => clearInterval(iv));
    modeChips(wrap.querySelector('#qmode'), () => route(true));
    // parts
    const partsEl = wrap.querySelector('#parts');
    const total = () => {
      let s = 0, pts = 0, k = 0; const d = peekD();
      q.parts.forEach(p => { const g = (d.got || {})[p.id]; if (g) { s += partScore(q, p, g); pts += p.pts; k++; } });
      wrap.querySelector('#total').textContent = k ? `Self-graded: ${pf(s)} of ${pts} points (${k} of ${q.parts.length} parts graded)` : 'Not graded yet';
      wrap.querySelector('#totnote').innerHTML = k === q.parts.length ? (s / pts >= 0.7 ? 'At or above 70%: a passing standard on this question. ' : 'Below 70%. Log what you lost. ') + `In a week or so, <a href="#${q.id}~new">redo it with fresh numbers</a>.` : 'Open each part\'s solution and check off the rubric to grade it.';
      const as = attempts(q), tr = wrap.querySelector('#tries'); tr.textContent = '';
      if (as.length > 1 || (as.length && as[0].seed !== seed)) tr.innerHTML = `<p class="small" style="font-weight:700;margin:.8em 0 .2em">Your attempts</p><ul class="small" style="margin:0">${as.slice(0, 8).map(a => `<li>${a.at ? esc(fmtDay(new Date(a.at))) + ': ' : ''}<a href="#${q.id}${a.seed ? '~' + a.seed : ''}">${a.seed ? 'fresh numbers, set ' + a.seed : 'original numbers'}</a>, ${pf(a.s)} / ${a.pts}${a.all ? '' : ' (partly graded)'}</li>`).join('')}</ul>`;
    };
    q.parts.forEach(p => {
      const d = D(), box = h('div', { class: 'part', id: 'part-' + p.id });
      box.innerHTML = `<div class="part-q"><span class="pts">${p.pts} pt${p.pts > 1 ? 's' : ''}</span> <b>(${p.id})</b> ${p.q(v)}</div>`;
      const est = window.PADS.estLines(p.sol(v)), host = h('div', { class: 'ansbox' }), wrote = h('p', { class: 'small wrote hidden' });
      const tgt = h('p', { class: 'small muted target' }, `A full-credit answer takes about ${est} booklet lines and ${Math.max(1, Math.round(p.pts * 2.7))} minutes.`);
      const ab = answerBox(host, { mode, key: `${q.id}${seed ? '~' + seed : ''}:${p.id}`, id: `ans-${q.id}-${p.id}`, label: `Answer to part (${p.id})`, lines: est + 4, get: () => (peekD().ans || {})[p.id] || '', set: t => { sub(D(), 'ans')[p.id] = t; Store.save('wa-' + q.id); } });
      onLeave(() => { if (ab.flush) ab.flush(); if (ab.destroy) ab.destroy(); }); onHide(() => { if (ab.flush) ab.flush(); });
      const btns = h('div', { class: 'row reveal' });
      const bShow = h('button', { type: 'button', class: 'btn ghost small' }, 'Show model solution and rubric');
      const bAI = h('button', { type: 'button', class: 'btn small ai-only hidden' }, 'Ask Claude to grade this part');
      const bStop = h('button', { type: 'button', class: 'btn ghost small hidden' }, 'Stop');
      btns.append(bShow, bAI, bStop);
      const sol = h('div', { class: 'sol hidden' });
      const rub = p.rubric(v), got = ((d.got || {})[p.id]) || [];
      sol.innerHTML = `<h4>Model solution</h4><div>${p.sol(v)}</div><h4 style="margin-top:12px">Rubric: check off only what your answer clearly shows</h4>`;
      const ul = h('ul', { class: 'rubric' }), line = h('div', { class: 'score-line' });
      const upd = () => { const g = []; ul.querySelectorAll('input').forEach((c, k) => { if (c.checked) g.push(k); }); const d1 = D(); sub(d1, 'got')[p.id] = g; d1.at = Date.now(); prune(q); Store.save('wa-' + q.id); line.textContent = `Part score: ${pf(partScore(q, p, g))} of ${p.pts}`; total(); };
      rub.forEach(([pt, txt], k) => {
        const li = h('li'), lab = h('label'), cb = h('input', { type: 'checkbox' }); cb.checked = got.includes(k);
        cb.addEventListener('change', upd);
        const sp = h('span'); sp.innerHTML = `<b>${pt} pt${pt === 1 ? '' : 's'}.</b> ${txt}`;
        lab.append(cb, sp); li.append(lab); ul.append(li);
      });
      sol.append(ul, line);
      if ((d.got || {})[p.id]) line.textContent = `Part score: ${pf(partScore(q, p, d.got[p.id]))} of ${p.pts}`;
      if (loseOf(p, v)) { const lz = h('div', { class: 'lose' }); lz.innerHTML = `<b>Where points are lost.</b> ${loseOf(p, v)}`; sol.append(lz); }
      const ai = h('div', { class: 'ai-out hidden', 'aria-live': 'polite' });
      if ((d.ai || {})[p.id]) { ai.textContent = d.ai[p.id]; ai.classList.remove('hidden'); }
      bShow.addEventListener('click', () => { const hid = sol.classList.toggle('hidden'); bShow.textContent = hid ? 'Show model solution and rubric' : 'Hide model solution'; if (!hid) { window.renderMath(sol); const k = ab.lines ? ab.lines() : 0; if (k) { wrote.textContent = k < 0.6 * est ? `You wrote about ${k} lines. A full-credit answer takes about ${est}: the missing ones are usually the formula, the substitution or the reason.` : `You wrote about ${k} lines. A full-credit answer takes about ${est}.`; wrote.classList.remove('hidden'); } } });
      bAI.addEventListener('click', async () => {
        const ans = ab.el ? ab.el.value.trim() : '';
        if (!ans) { ai.classList.remove('hidden'); ai.textContent = mode === 'type' ? 'Type your answer in the yellow box first (the key lines are enough).' : 'Claude can only read typed answers. Choose "Type it" above, enter your key lines, then ask again. Or grade yourself with the rubric.'; return; }
        const prompt = `You are an experienced grader for the Society of Actuaries written-answer exam ALTAM. Grade the candidate's answer to ONE part of a question exactly as an SOA grader would: award rubric points only for steps the answer clearly shows; errors carried forward from earlier parts are not penalized twice; a bare final answer earns little; forced "show that" answers are penalized; "explain"/"describe" need reasons.\n\nQUESTION CONTEXT:\n${plain(q.stem(v))}\n\nPART (${p.id}) [${p.pts} points]:\n${plain(p.q(v))}\n\nMODEL SOLUTION:\n${plain(p.sol(v))}\n\nRUBRIC:\n${rub.map(r => '- ' + r[0] + ' pt: ' + plain(r[1])).join('\n')}\n\nCANDIDATE'S ANSWER:\n${ans}\n\nReply in plain text (math in plain text, no LaTeX, no Markdown headers or tables) with:\n1. "Score: X / ${p.pts}", then one line per rubric item saying awarded or not and why.\n2. What the candidate should have written to earn the missing points, written the way it should appear in the booklet.\n3. At most one presentation tip, only if it would have changed the score.\nBe specific and brief.`;
        bAI.disabled = true;
        const out = await askClaude(prompt, ai, { tier: 'complex', stop: bStop });
        bAI.disabled = false;
        if (out) { sub(D(), 'ai')[p.id] = out; Store.save('wa-' + q.id); }
      });
      box.append(tgt, host, btns, wrote, sol, ai); partsEl.append(box);
    });
    total();
    wrap.querySelector('#logerr').addEventListener('click', () => { errPrefill = { source: 'Bank: ' + q.title + (seed ? ` (set ${seed})` : ''), topic: q.topic }; location.hash = 'errors'; });
  }

  /* ================================================================ DRILLS */
  function viewDrills() {
    const wrap = h('div', { class: 'wrap' }), dr = P().drills || {};
    wrap.innerHTML = `<h1>Calculation drills</h1><p class="lead">Fresh numbers every time, with the work shown afterward. Use them to make the mechanical steps automatic, so exam time goes on the writing.</p><p><a class="btn em" href="#drill-mixed">Mixed drill across all topics</a></p>`;
    [1, 2, 3, 4, 5, 6, 7].forEach(t => {
      const ds = DRILLS.filter(d => d.topic === t); if (!ds.length) return;
      const sec = h('section', { class: 'band', style: 'padding:10px 0' }); sec.innerHTML = `<h2 style="margin-top:.4em">${TOPICS[t].name}</h2>`;
      const ul = h('ul', { class: 'list' });
      ds.forEach(d => { const r = dr[d.id], li = h('li'); const acc = r && r.last && r.last.length ? Math.round(100 * r.last.reduce((a, b) => a + b, 0) / r.last.length) : null; li.innerHTML = `<a class="item" href="#drill-${d.id}"><span class="title">${esc(d.title)}</span><span class="meta small ${r ? '' : 'muted'}">${r ? `${r.n} tries · ${acc}% of the last ${r.last.length}` : 'not tried'}</span></a>`; ul.append(li); });
      sec.append(ul); wrap.append(sec);
    });
    app.append(wrap);
  }

  function viewDrill(id) {
    const mixed = id === 'mixed'; let d = mixed ? null : DRILLS.find(x => x.id === id); if (!mixed && !d) return viewDrills();
    const wrap = h('div', { class: 'wrap content' });
    wrap.innerHTML = `<p class="small"><a href="#drills">All drills</a></p><h1 id="dt"></h1><p class="muted" id="dtopic"></p>
<div class="card"><div id="dp" style="font-size:17.5px"></div>
<form id="df" class="row" style="margin-top:14px" autocomplete="off"><label class="ctl ctl-num" style="flex:1;min-width:200px"><span class="ctl-name">Your answer</span><input id="drill-ans" inputmode="decimal" autocomplete="off"></label><button class="btn" type="submit">Check</button><button class="btn ghost" type="button" id="dsteps">Show working</button><button class="btn ghost" type="button" id="dnext">New numbers</button></form>
<p id="dfb" class="score-line" aria-live="polite"></p><div id="dst" class="hidden" style="border-top:2px solid var(--line);margin-top:10px;padding-top:6px"></div></div>
<p class="muted small">Answers count as right within half a unit in the last decimal place shown, or 0.05%. Keep your calculator's full precision until the end.</p>`;
    app.append(wrap);
    let cur = null, answered = false;
    const inp = wrap.querySelector('#drill-ans'), fb = wrap.querySelector('#dfb'), st = wrap.querySelector('#dst');
    function fresh() {
      if (mixed) d = DRILLS[Math.floor(Math.random() * DRILLS.length)];
      cur = d.gen(AM.seeded((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0)); answered = false;
      wrap.querySelector('#dt').textContent = mixed ? 'Mixed drill: ' + d.title : d.title;
      wrap.querySelector('#dtopic').textContent = TOPICS[d.topic].name + ` · answer to ${cur.dp} decimal place${cur.dp === 1 ? '' : 's'}`;
      wrap.querySelector('#dp').innerHTML = cur.prompt; st.innerHTML = cur.steps; st.classList.add('hidden'); fb.textContent = ''; inp.value = '';
      window.renderMath(wrap);
    }
    function record(ok) { const dr = sub(P(), 'drills'), r = dr[d.id] || (dr[d.id] = { n: 0, ok: 0, last: [] }); r.n++; if (ok) r.ok++; r.last = (r.last || []).concat(ok ? 1 : 0).slice(-20); Store.save('progress'); }
    wrap.querySelector('#df').addEventListener('submit', e => {
      e.preventDefault();
      const val = parseFloat(inp.value.replace(/[,\s]/g, ''));
      if (!Number.isFinite(val)) { fb.textContent = 'Enter a number.'; return; }
      const ok = window.checkDrill(val, cur.answer, cur.dp);
      fb.textContent = ok ? `Right: ${n(cur.answer, cur.dp)}.` : `Not quite: the answer is ${n(cur.answer, cur.dp)}.`;
      fb.style.color = ok ? 'var(--good)' : 'var(--bad)';
      if (!answered) { record(ok); answered = true; }
      if (!ok) st.classList.remove('hidden');
    });
    wrap.querySelector('#dsteps').addEventListener('click', () => { st.classList.toggle('hidden'); if (!answered) { record(false); answered = true; } });
    wrap.querySelector('#dnext').addEventListener('click', fresh);
    fresh();
  }

  /* ================================================================ CARDS */
  function dueCards(topic) {
    const c = (Store.peek('cards') || {}).c || {}, t = localISO(today0());
    return CARDS.filter(x => (!topic || x.topic === topic) && c[x.id] && c[x.id].due <= t);
  }
  function viewCards() {
    const wrap = h('div', { class: 'wrap content' });
    wrap.innerHTML = `<h1>Why-cards</h1><p class="lead">${CARDS.length} cards on why things work. Say the answer out loud before you turn the card, then be honest about how well you knew it. Cards you know well come back less often.</p><div class="chips" id="cchips"></div><p id="cstat" class="muted"></p><div id="cbox"></div>`;
    app.append(wrap);
    let topic = 0, queue = [], cur = null, shown = false;
    const chips = wrap.querySelector('#cchips'), box = wrap.querySelector('#cbox'), stat = wrap.querySelector('#cstat');
    [[0, 'All']].concat([1, 2, 3, 4, 5, 6, 7].map(t => [t, TOPICS[t].short])).forEach(([v, lab]) => {
      const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(v === topic) }, lab);
      b.addEventListener('click', () => { topic = v; chips.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); build(); });
      chips.append(b);
    });
    function build() {
      const c = (Store.peek('cards') || {}).c || {};
      const due = dueCards(topic), fresh = CARDS.filter(x => (!topic || x.topic === topic) && !c[x.id]);
      const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
      queue = shuffle(due.slice()).concat(shuffle(fresh.slice()).slice(0, 10));
      stat.textContent = `${due.length} due · ${fresh.length} new (up to 10 new a session) · ${CARDS.length} in total`;
      nextCard();
    }
    function nextCard() {
      cur = queue.shift(); shown = false; box.textContent = '';
      if (!cur) {
        const c = (Store.peek('cards') || {}).c || {}, nexts = Object.values(c).map(s => s.due).sort();
        box.innerHTML = `<div class="card"><h3>Done for now</h3><p>${nexts.length ? 'Next card due ' + esc(nexts.find(x => x > localISO(today0())) || 'today') + '.' : ''} Come back tomorrow: short daily reviews beat long sessions.</p></div>`;
        return;
      }
      const f = h('div', { class: 'flash' });
      f.innerHTML = `<div class="fq"><span class="tag" style="margin-bottom:8px">${esc(TOPICS[cur.topic].name)}</span><div style="margin-top:8px">${cur.q}</div></div><div class="fa"></div>`;
      const btns = h('div', { class: 'fbtns' }), showB = h('button', { type: 'button', class: 'btn' }, 'Show answer');
      showB.addEventListener('click', reveal); btns.append(showB); f.append(btns); box.append(f);
      window.renderMath(f);
      function reveal() {
        if (shown) return; shown = true;
        const fa = f.querySelector('.fa'); fa.innerHTML = cur.a; window.renderMath(fa);
        btns.textContent = '';
        const s = ((Store.peek('cards') || {}).c || {})[cur.id];
        [['Again', 0], ['Hard', 1], ['Good', 2], ['Easy', 3]].forEach(([lab, r]) => {
          const b = h('button', { type: 'button', class: 'btn ' + (r === 2 ? '' : 'ghost') }, `${lab} · ${ivlText(nextIvl(s, r))}`);
          b.addEventListener('click', () => rate(r)); btns.append(b);
        });
      }
    }
    function nextIvl(s, r) {
      const ivl = s ? s.ivl : 0, ease = s ? s.ease : 2.5;
      if (r === 0) return 0; if (r === 1) return Math.max(1, Math.round((ivl || 1) * 1.2));
      if (r === 2) return !s || !ivl ? 2 : ivl === 1 ? 3 : Math.round(ivl * ease);
      return !s || !ivl ? 4 : Math.round(ivl * ease * 1.3);
    }
    const ivlText = d => (d === 0 ? 'again today' : d === 1 ? '1 day' : d + ' days');
    function rate(r) {
      const doc = Store.doc('cards'), c = sub(doc, 'c'), s = c[cur.id] || { ivl: 0, ease: 2.5, reps: 0 };
      const ivl = nextIvl(c[cur.id], r);
      s.ease = Math.max(1.3, s.ease + [-0.2, -0.15, 0, 0.15][r]); s.ivl = ivl; s.reps = (s.reps || 0) + 1;
      s.due = localISO(addDays(today0(), ivl)); c[cur.id] = s; Store.save('cards');
      if (r === 0) queue.push(cur);
      nextCard();
    }
    const key = e => { if (e.target.closest('input,textarea')) return; if (!cur) return; if ((e.key === ' ' || e.key === 'Enter') && !shown) { e.preventDefault(); box.querySelector('.fbtns .btn').click(); } else if (shown && ['1', '2', '3', '4'].includes(e.key)) rate(Number(e.key) - 1); };
    document.addEventListener('keydown', key); onLeave(() => document.removeEventListener('keydown', key));
    build();
  }

  /* ================================================================ PLAN */
  function viewPlan() {
    const wrap = h('div', { class: 'wrap' }), wi = weekIndex(), start = parseLocal(PLAN.start);
    wrap.innerHTML = `<h1>The plan: 17 weeks to 20 April</h1><p class="lead">Weeks 1 to 9 rebuild each topic: lesson, explorer, drills, a bank question and SOA past questions on that topic. Weeks 10 to 12 mix topics under time. Weeks 13 to 16 are full three-hour papers, graded against the SOA solutions. Week 17 is light. Check off tasks as you go; they also feed the dashboard.</p><div id="weeks"></div>`;
    app.append(wrap);
    const box = wrap.querySelector('#weeks');
    PLAN.weeks.forEach((w, i) => {
      const a = addDays(start, 7 * i), b = addDays(a, 6), pl = sub(P(), 'plan');
      const doneN = w.tasks.filter((_, j) => pl[`w${i}-${j}`]).length;
      const det = h('details', { class: 'week' + (i === wi ? ' now' : '') }); if (i === wi || (wi < 0 && i === 0)) det.open = true;
      const sm = h('summary');
      sm.innerHTML = `<span class="wk">Week ${i + 1}</span><span class="dates">${fmtDay(a)} – ${fmtDay(b)}</span><span style="font-weight:700">${esc(w.title)}</span><span class="spacer"></span><span class="small cnt">${doneN} of ${w.tasks.length}</span>`;
      det.append(sm);
      const ul = h('ul', { class: 'tasks' });
      inOrder(w.tasks).forEach(([t, j]) => {
        const key = `w${i}-${j}`, li = h('li', { class: pl[key] ? 'done' : '' }), cb = h('input', { type: 'checkbox', id: 'task-' + key, 'aria-label': 'Done: ' + t.text });
        cb.checked = !!pl[key];
        cb.addEventListener('change', () => { sub(P(), 'plan')[key] = cb.checked; Store.save('progress'); li.classList.toggle('done', cb.checked); sm.querySelector('.cnt').textContent = `${w.tasks.filter((_, jj) => sub(P(), 'plan')[`w${i}-${jj}`]).length} of ${w.tasks.length}`; });
        const href = taskHref(t.kind, t.ref), tx = href ? h('a', { href, class: 'ttext' }, t.text) : h('span', { class: 'ttext' }, t.text);
        li.append(cb, tx); if (t.mins) li.append(h('span', { class: 'mins' }, t.mins >= 60 && t.kind === 'cards' ? 'daily' : t.mins + ' min'));
        ul.append(li);
      });
      det.append(ul); box.append(det);
    });
  }

  /* ================================================================ PAST EXAMS */
  function viewExams() {
    const wrap = h('div', { class: 'wrap' });
    wrap.innerHTML = `<h1>SOA past papers</h1><p class="lead">The SOA publishes each ALTAM paper and its solutions. They are the best practice there is: the questions, the point splits and the graders' comments are the real thing. Record your score for each question here.</p>
<p class="row"><a class="btn" href="${window.SOA_PAST}">Open the SOA past exams page</a><span class="muted small">Opens on soa.org. Papers and solutions are free PDFs.</span></p><div id="papers"></div>`;
    app.append(wrap);
    const box = wrap.querySelector('#papers');
    PAST.forEach(e => {
      const card = h('section', { class: 'card', style: 'margin:16px 0' });
      const ps = sub(P(), 'past');
      card.innerHTML = `<div class="row"><h2 style="margin:0">${esc(e.name)}</h2><span class="spacer"></span><span class="score-line tot"></span></div>${e.sol ? `<p class="small"><a href="${e.sol}">Solutions and graders' comments (PDF)</a></p>` : '<p class="small muted">Find the paper and solutions on the SOA past exams page.</p>'}<p class="row"><a class="btn ghost small" href="#exam-room-${e.id}">Sit it with the clock</a></p>`;
      const tw = h('div', { class: 'table-wrap' }), tb = h('table', { class: 'num exam-q' });
      tb.innerHTML = '<thead><tr><th>Q</th><th>Topic</th><th>Points</th><th>Your score</th></tr></thead>';
      const body = h('tbody');
      const tot = () => { let s = 0, m = 0, k = 0; const ps = sub(P(), 'past'); e.qs.forEach(([pts], j) => { const v = ps[`${e.id}-${j + 1}`]; if (v != null && v !== '') { s += Number(v); m += pts; k++; } }); card.querySelector('.tot').textContent = k ? `${pf(s)} / ${m}${k < 6 ? ` (${k} of 6 done)` : ''}` : ''; };
      e.qs.forEach(([pts, title, tp], j) => {
        const tr = h('tr'), key = `${e.id}-${j + 1}`;
        tr.innerHTML = `<td>${j + 1}</td><td>${esc(title)} <span class="small muted">· ${tp.map(t => TOPICS[t].short).join(', ')}</span></td><td>${pts}</td>`;
        const td = h('td'), inp = h('input', { class: 'score-in', type: 'number', min: 0, max: pts, step: 0.5, inputmode: 'decimal', id: 'past-' + key, 'aria-label': `${e.name} question ${j + 1} score` });
        if (ps[key] != null) inp.value = ps[key];
        inp.addEventListener('change', () => { const v = inp.value === '' ? null : Math.max(0, Math.min(pts, parseFloat(inp.value))); if (v === null) delete sub(P(), 'past')[key]; else sub(P(), 'past')[key] = v; Store.save('progress'); tot(); });
        td.append(inp); tr.append(td); body.append(tr);
      });
      tb.append(body); tw.append(tb); card.append(tw); box.append(card); tot();
    });
  }

  /* ================================================================ ERROR LOG */
  const CATS = ['Concept', 'Calculation slip', 'Presentation or technique', 'Time', 'Misread the question'];
  function viewErrors() {
    const wrap = h('div', { class: 'wrap' });
    const pre = errPrefill || {}; errPrefill = null;
    wrap.innerHTML = `<h1>Error log</h1><p class="lead">Every lost point goes here, with the rule that would have saved it. Patterns show up fast: most people lose the same kind of point again and again.</p>
<form class="form card" id="ef">
  <label>Date <input type="date" id="e-date" required></label>
  <label>Topic <select id="e-topic">${[1, 2, 3, 4, 5, 6, 7].map(t => `<option value="${t}">${TOPICS[t].name}</option>`).join('')}<option value="0">General technique</option></select></label>
  <label>Kind of error <select id="e-cat">${CATS.map(c => `<option>${c}</option>`).join('')}</select></label>
  <label>Source <input id="e-src" list="e-srcs" placeholder="e.g. Spring 2024 Q3(b)"></label>
  <datalist id="e-srcs">${QUESTIONS.map(q => `<option value="Bank: ${esc(q.title)}">`).join('')}${PAST.map(e => e.qs.map((_, j) => `<option value="${esc(e.name)} Q${j + 1}">`).join('')).join('')}</datalist>
  <label class="wide">What happened <textarea id="e-what" required placeholder="e.g. Used the risk discount rate to accumulate the reserve"></textarea></label>
  <label class="wide">Rule for next time <textarea id="e-fix" placeholder="e.g. Reserves earn the earned rate; only NPV uses the risk discount rate"></textarea></label>
  <div class="wide row"><button class="btn" type="submit">Add to log</button><span class="muted small" id="e-msg"></span></div>
</form>
<h2>Where your points go</h2><div class="bars" id="ecats"></div>
<h2>Entries</h2><div class="chips" id="echips"></div><div id="elist" style="margin-top:8px"></div>`;
    app.append(wrap);
    const $ = s => wrap.querySelector(s);
    $('#e-date').value = localISO(today0());
    if (pre.source) $('#e-src').value = pre.source;
    if (pre.topic != null) $('#e-topic').value = String(pre.topic);
    let filt = 'all';
    $('#ef').addEventListener('submit', e => {
      e.preventDefault();
      const what = $('#e-what').value.trim(); if (!what) return;
      const id = 'err-' + Date.now().toString(36);
      Object.assign(Store.doc(id), { date: $('#e-date').value, topic: Number($('#e-topic').value), cat: $('#e-cat').value, src: $('#e-src').value.trim(), what, fix: $('#e-fix').value.trim() });
      Store.save(id); $('#e-what').value = ''; $('#e-fix').value = ''; $('#e-msg').textContent = 'Added.'; draw();
    });
    const chips = $('#echips');
    [['all', 'All']].concat(CATS.map(c => [c, c])).forEach(([v, lab]) => { const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(v === filt) }, lab); b.addEventListener('click', () => { filt = v; chips.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); }); chips.append(b); });
    function draw() {
      const all = Store.list('err-').map(([id, d]) => Object.assign({ id }, d)).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.updatedAt - a.updatedAt);
      const cb = $('#ecats'); cb.textContent = '';
      const cnt = CATS.map(c => [c, all.filter(x => x.cat === c).length]), mx = Math.max(1, ...cnt.map(x => x[1]));
      if (!all.length) cb.innerHTML = '<p class="muted">No entries yet. After each practice question, add one line per lost point.</p>';
      else cnt.forEach(([c, k]) => { const row = h('div', { class: 'bar-row' }), tr = h('div', { class: 'bar-track' }); tr.append(h('div', { class: 'bar-fill', style: `width:${Math.round(100 * k / mx)}%` })); row.append(h('div', { style: 'font-weight:700' }, c), tr, h('div', { class: 'bar-val' }, String(k))); cb.append(row); });
      const el = $('#elist'); el.textContent = '';
      all.filter(x => filt === 'all' || x.cat === filt).forEach(x => {
        const div = h('div', { class: 'entry' });
        const top = h('div', { class: 'row' });
        top.append(h('span', { class: 'tag' }, x.date || ''), h('span', { class: 'tag em' }, x.topic ? TOPICS[x.topic].short : 'General'), h('span', { class: 'tag pink' }, x.cat || ''), h('span', { class: 'small muted' }, x.src || ''), h('span', { class: 'spacer' }));
        const del = h('button', { type: 'button', class: 'btn ghost small' }, 'Delete');
        del.addEventListener('click', () => {
          const conf = h('span', { class: 'inline-confirm' }); conf.append(h('span', { class: 'small' }, 'Delete this entry?'));
          const y = h('button', { type: 'button', class: 'btn small' }, 'Yes, delete'), no = h('button', { type: 'button', class: 'btn ghost small' }, 'Keep');
          y.addEventListener('click', () => { Store.remove(x.id); draw(); }); no.addEventListener('click', () => conf.replaceWith(del));
          conf.append(y, no); del.replaceWith(conf);
        });
        top.append(del);
        div.append(top, h('p', { class: 'what', style: 'margin:.4em 0 .2em' }, x.what || ''));
        if (x.fix) div.append(h('p', { style: 'margin:0' }, 'Rule: ' + x.fix));
        el.append(div);
      });
    }
    draw();
  }

  /* ================================================================ TABLES */
  function viewTables() {
    const wrap = h('div', { class: 'wrap content' });
    wrap.innerHTML = `<h1>SULT calculator</h1><p class="lead">The Standard Ultimate Life Table is Makeham's law with \\(A=0.00022\\), \\(B=2.7\\times10^{-6}\\), \\(c=1.124\\), and \\(l_{20}=100{,}000\\). Use this to check values you read from the exam tables, or to get values the tables don't print.</p><div id="tc" class="ex-controls" style="border:2px solid var(--line)"></div><div id="tout"></div>`;
    app.append(wrap);
    const st = { x: 60, y: 57, nn: 10, i: 0.05 };
    const c = wrap.querySelector('#tc');
    c.append(
      UI.numIn({ label: 'Age x', value: st.x, min: 20, max: 110, step: 1, onInput: v => { st.x = Math.max(20, Math.min(110, v)); draw(); } }),
      UI.numIn({ label: 'Age y (joint)', value: st.y, min: 20, max: 110, step: 1, onInput: v => { st.y = Math.max(20, Math.min(110, v)); draw(); } }),
      UI.numIn({ label: 'Term n', value: st.nn, min: 1, max: 80, step: 1, onInput: v => { st.nn = Math.max(1, Math.min(80, Math.round(v))); draw(); } }),
      UI.numIn({ label: 'Interest i (%)', value: 5, min: 0, max: 15, step: 0.25, onInput: v => { st.i = v / 100; draw(); } }));
    const out = wrap.querySelector('#tout');
    function draw() {
      const { x, y, nn, i } = st, d = Math.log(1 + i);
      const a = AM.aDue(x, i), A = AM.Ax(x, i), rows = [
        [String.raw`\(l_x\)`, n(AM.lx(x), 1)], [String.raw`\(q_x\)`, n(AM.qx(x), 6)], [String.raw`\(\mu_x\)`, n(AM.mu(x), 6)],
        [String.raw`\(\ddot a_x\)`, n(a, 4)], [String.raw`\(A_x\)`, n(A, 5)], [String.raw`\({}^2A_x\)`, n(AM.A2x(x, i), 5)],
        [String.raw`\(\ddot a^{(12)}_x\) (Woolhouse, 2 terms)`, n(a - 11 / 24, 4)], [String.raw`\(\ddot a^{(12)}_x\) (3 terms)`, n(AM.woolhouse(a, 12, d, AM.mu(x), 3), 4)],
        [String.raw`\({}_np_x\)`, n(AM.tpx(x, nn), 6)], [String.raw`\({}_nE_x\)`, n(AM.nEx(x, nn, i), 5)], [String.raw`\(\ddot a_{x:\overline{n|}}\)`, n(AM.aDue(x, i, nn), 4)],
        [String.raw`\(A_{x:\overline{n|}}\) (endowment)`, n(AM.Ax(x, i, nn), 5)], [String.raw`\(A^{\,1}_{x:\overline{n|}}\) (term)`, n(AM.A1(x, nn, i), 5)],
        [String.raw`\(\ddot a_{xy}\) (independent)`, n(AM.aDueJoint(x, y, i), 4)], [String.raw`\(\ddot a_{\overline{xy}}\)`, n(a + AM.aDue(y, i) - AM.aDueJoint(x, y, i), 4)], [String.raw`\(A_{xy}\)`, n(AM.AJoint(x, y, i), 5)],
      ];
      out.textContent = '';
      out.append(UI.table(['Function (x = ' + x + ', y = ' + y + ', n = ' + nn + ', i = ' + n(100 * i, 2) + '%)', 'Value'], rows));
      const strip = []; for (let k = 0; k <= 10; k++) { const xx = x + k; if (xx > 120) break; strip.push([String(xx), n(AM.lx(xx), 1), n(AM.qx(xx), 6), n(AM.aDue(xx, i), 4), n(AM.Ax(xx, i), 5), n(AM.nEx(xx, 10, i), 5)]); }
      out.append(h('h2', null, 'Ages ' + x + ' to ' + (x + 10)), UI.table(['Age', String.raw`\(l_x\)`, String.raw`\(q_x\)`, String.raw`\(\ddot a_x\)`, String.raw`\(A_x\)`, String.raw`\({}_{10}E_x\)`], strip));
      window.renderMath(out);
    }
    draw();
  }

  /* ---------------------------------------------------------------- how answers are written: typed, by hand (pads) or on paper */
  // The choice is kept per device: handwriting on the iPad shouldn't switch the PC to handwriting.
  const ANS = [['type', 'Type it'], ['hand', 'Handwrite it'], ['paper', 'On paper']];
  function ansMode() {
    let m = null; try { m = localStorage.getItem('altam-ans'); } catch (e) { /* no storage */ }
    if (m) return m;
    const tablet = (navigator.maxTouchPoints || 0) > 0 && window.matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) >= 600;
    return tablet ? 'hand' : 'type';
  }
  function modeChips(host, cb) {
    const cur = ansMode();
    ANS.forEach(([m, lab]) => { const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(m === cur) }, lab); b.addEventListener('click', () => { try { localStorage.setItem('altam-ans', m); } catch (e) { /* no storage */ } host.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); cb(m); }); host.append(b); });
  }
  // o: { mode, key (pad storage key), id?, label, lines, get(), set(text) } -> { flush?, destroy?, lines(), el? }
  function answerBox(host, o) {
    if (o.mode === 'hand') return window.PADS.make(host, o.key, { label: o.label, lines: o.lines });
    if (o.mode === 'paper') { host.append(h('p', { class: 'paper-note' }, 'Write this part on paper, then come back to grade it.')); return { lines: () => 0 }; }
    const ta = h('textarea', { class: 'booklet', spellcheck: 'false', id: o.id, 'aria-label': o.label, placeholder: 'Write as in the booklet: what you are doing, the formula, the numbers, the result, the reason.' });
    ta.value = o.get() || ''; let tm = null;
    const flush = () => { clearTimeout(tm); tm = null; if ((o.get() || '') !== ta.value) o.set(ta.value); };
    ta.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(flush, 700); });
    host.append(ta); return { flush, el: ta, lines: () => window.PADS.typedLines(ta.value) };
  }

  // helpers handed to the views in watch.js and exam.js
  const C = { variant, newSeed, loseOf, h, n, esc, plain, pf, app, QUESTIONS, TOPICS, PAST, PLAN, P, sub, Store, onLeave, onHide, partScore, qScore, weekIndex, localISO, today0, route, ansMode, modeChips, answerBox };

  const LV = window.LAB_VIEWS;
  const VIEWS = { home: viewHome, watch: () => window.LAB_VIEWS.library(C), 'exam-room': () => window.LAB_VIEWS.examRoom(C), technique: viewTechnique, 'grade-it': viewTechnique, learn: viewLearn, practice: viewPractice, drills: viewDrills, cards: viewCards, plan: viewPlan, exams: viewExams, errors: viewErrors, tables: viewTables };

  // Without a Claude account behind it, progress lives in this browser only: let the user move it.
  function backupRow() {
    const foot = document.querySelector('footer .in'); if (!foot) return;
    const p = h('p', { class: 'row' }), save = h('button', { type: 'button', class: 'btn ghost small' }, 'Back up my progress'), load = h('button', { type: 'button', class: 'btn ghost small' }, 'Restore a backup'), msg = h('span', { class: 'small', 'aria-live': 'polite' });
    save.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify({ app: 'altam-lab', v: 1, at: new Date().toISOString(), docs: Store.all() })], { type: 'application/json' });
      const a = h('a', { href: URL.createObjectURL(blob), download: 'altam-progress-' + localISO(new Date()) + '.json' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      msg.textContent = 'Saved a file. Open it with Restore on your other device or browser. (Handwritten pages stay on this device.)';
    });
    const inp = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, 'aria-label': 'Backup file' });
    load.addEventListener('click', () => inp.click());
    inp.addEventListener('change', async () => {
      const f = inp.files[0]; inp.value = ''; if (!f) return;
      try { const d = JSON.parse(await f.text()); if (d.app !== 'altam-lab' || !d.docs) throw new Error('not a backup'); const k = Store.mergeIn(d.docs); route(true); msg.textContent = `Restored ${k} item${k === 1 ? '' : 's'}. Where both copies had an answer, the newer one was kept.`; }
      catch (e) { msg.textContent = 'That file is not an ALTAM study lab backup.'; }
    });
    p.append(save, load, inp, msg); foot.append(p);
    offline(foot);
  }

  // GitHub Pages copy: keep the whole app on this device, so it opens without internet, and say when that's done.
  async function offline(foot) {
    if (!('serviceWorker' in navigator) || !(location.hostname.endsWith('github.io') || location.search.includes('offline-test'))) return;
    const st = h('p', { class: 'small', id: 'offline', 'aria-live': 'polite' }, 'Saving a copy of the app on this device…'); foot.prepend(st);
    navigator.serviceWorker.addEventListener('message', e => {
      const m = e.data || {}; if (m.type !== 'offline-ready') return;
      st.textContent = m.unreachable ? (m.ok ? 'You are offline. This is the copy saved on this device; your work is still being saved.' : 'Not saved for offline use yet. Open the app once with internet.') : m.ok ? 'Ready to use offline on this device ✓' : 'Almost ready for offline use. Open the app again with internet to finish.';
    });
    try {
      const reg = await navigator.serviceWorker.register('sw.js'), ask = w => w.postMessage({ type: 'offline-check' });
      if (reg.active) ask(reg.active); else { const w = reg.installing || reg.waiting; w.addEventListener('statechange', () => { if (w.state === 'activated') ask(w); }); }
      if ((window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) && navigator.storage && navigator.storage.persist) navigator.storage.persist();
    } catch (e) { st.textContent = navigator.onLine === false ? '' : 'This browser does not allow an offline copy (private browsing blocks it).'; }
  }

  /* ---------------------------------------------------------------- boot */
  function start(data) {
    const syncEls = ['sync', 'sync2'].map(i => document.getElementById(i)).filter(Boolean);
    Store.onStatus = s => { syncEls.forEach(e => { e.textContent = s.text; }); };
    // Markdown export: hand over whole lists, not just the rows a filter shows.
    window.addEventListener('claude:export', e => {
      if (!e.detail || typeof e.detail.setRows !== 'function') return;
      if (app.querySelector('#llist')) e.detail.setRows('#llist', TECH.LESSONS.map(l => ({ Topic: topicName(l[0]), Sitting: l[1], 'What graders saw': plain(l[2]), 'Do this instead': plain(l[3]) })));
      if (app.querySelector('#elist')) e.detail.setRows('#elist', Store.list('err-').map(([, d]) => ({ Date: d.date || '', Topic: d.topic ? TOPICS[d.topic].name : 'General', Kind: d.cat || '', Source: d.src || '', 'What happened': d.what || '', 'Rule for next time': d.fix || '' })));
      if (app.querySelector('#cbox')) { const c = (Store.peek('cards') || {}).c || {}; e.detail.setRows('#cbox', CARDS.map(x => ({ Topic: TOPICS[x.topic].name, Question: plain(x.q), Answer: plain(x.a), 'Next due': c[x.id] ? c[x.id].due : 'new' }))); }
    });
    window.addEventListener('hashchange', () => route());
    route();
    if (data && data.fields) {
      Object.entries(data.fields).forEach(([id, val]) => { const e = document.getElementById(id); if (e && e.value !== val) { e.value = val; e.dispatchEvent(new Event('input', { bubbles: true })); } });
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'hidden') return;
      hiders.forEach(f => { try { f(); } catch (e) { /* ignore */ } });
      Store.flushNow();
    });
    Store.onRemote = onRemoteChange;
    Store.connect();
    if (!window.claude) backupRow();
    getSample().then(s => { aiOK = !!s; showAI(); });
    if (window.claude && window.claude.hot && typeof window.claude.hot.snapshot === 'function') {
      window.claude.hot.snapshot(() => { const fields = {}; app.querySelectorAll('textarea[id], #e-src, #drill-ans').forEach(t => { if (t.value) fields[t.id] = t.value; }); return { fields }; });
    }
  }
  const hot = window.claude && window.claude.hot;
  if (hot && typeof hot.ready === 'function') hot.ready(start); else start((hot && hot.data) || {});
}

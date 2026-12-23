/* Handwriting pads (Apple Pencil, stylus, finger or mouse), estimates of how much writing an answer takes,
   and the exam room: a full three-hour paper with the clock, the pace and the grading afterwards.
   window.PADS is used by app.js on the question pages; LAB_VIEWS.examRoom is registered as a route. */
(function () {
  const V = window.LAB_VIEWS = window.LAB_VIEWS || {};
  const TOK = /\\\[[\s\S]*?\\\]|<p>[\s\S]*?<\/p>|<table[\s\S]*?<\/table>|<ul>[\s\S]*?<\/ul>/g;

  /* ---------------------------------------------------------------- how many booklet lines an answer takes */
  const strip = t => t.replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, 'x').replace(/\\(?:frac|dfrac|tfrac|text|mathrm|overline|bar|ddot|hat|left|right|big|Big|quad|qquad|,|;|!)/g, ' ')
    .replace(/\\[()[\]]/g, ' ').replace(/\\[a-zA-Z]+/g, 'x').replace(/[{}_^&]/g, '').replace(/\s+/g, ' ').trim();
  function estLines(html) {
    let L = 0;
    (html.match(TOK) || [html]).forEach(t => {
      if (t.startsWith('\\[')) {
        const rows = t.slice(2, -2).split('\\\\').map(r => strip(r).length).filter(x => x);
        rows.forEach(len => { L += Math.max(1, Math.ceil(len / 64)) + (/\\d?frac/.test(t) ? 0.5 : 0); });
      } else if (t.startsWith('<table')) L += (t.match(/<tr/g) || []).length;
      else if (t.startsWith('<ul')) (t.match(/<li>[\s\S]*?<\/li>/g) || []).forEach(li => { L += Math.max(1, Math.ceil(strip(li).length / 58)); });
      else L += Math.max(1, Math.ceil(strip(t).length / 60));
    });
    return Math.max(1, Math.round(L));
  }
  const typedLines = s => (s || '').split('\n').filter(l => l.trim()).reduce((a, l) => a + Math.max(1, Math.ceil(l.trim().length / 62)), 0);

  /* ---------------------------------------------------------------- pad storage: IndexedDB, so it can't crowd out saved progress */
  const Pads = (() => {
    let dbp = null; const mem = {};
    const open = () => dbp || (dbp = new Promise(res => {
      try {
        const r = indexedDB.open('altam-lab-hand', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('pads');
        r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null);
      } catch (e) { res(null); }
    }));
    const tx = async (mode, f) => {
      const d = await open(); if (!d) return undefined;
      return new Promise(res => { try { const t = d.transaction('pads', mode), rq = f(t.objectStore('pads')); t.oncomplete = () => res(rq && rq.result); t.onerror = t.onabort = () => res(undefined); } catch (e) { res(undefined); } });
    };
    return {
      get: async k => mem[k] || (await tx('readonly', s => s.get(k))) || null,
      put: (k, v) => { mem[k] = v; return tx('readwrite', s => s.put(v, k)); },
      del: k => { delete mem[k]; return tx('readwrite', s => s.delete(k)); },
      ok: async () => !!(await open()),
    };
  })();
  // a stroke counts for the line its middle (median height) sits on, so descenders and tall letters don't count twice
  const linesOf = d => { const set = new Set(); (d && d.s || []).forEach(s => { const ys = []; for (let k = 1; k < s.p.length; k += 2) ys.push(s.p[k]); if (!ys.length) return; ys.sort((a, b) => a - b); set.add(Math.floor(ys[Math.floor(ys.length / 2)] / LH)); }); return set.size; };

  /* ---------------------------------------------------------------- pad component */
  const LH = 28, LW = 760, MX = 32; // logical units: line height, page width, red margin
  let penSeen = false; try { penSeen = localStorage.getItem('altam-pen') === '1'; } catch (e) { /* no storage */ }
  const setPen = on => { penSeen = on; try { localStorage.setItem('altam-pen', on ? '1' : '0'); } catch (e) { /* no storage */ } };

  // o: { label, lines, readOnly, onChange(linesUsed) } -> { lines(), flush(), destroy(), ready }
  function make(host, key, o) {
    o = o || {};
    const h = window.UI.h, box = h('div', { class: 'pad' + (o.readOnly ? ' ro' : '') });
    const cv = h('canvas', { class: 'pad-cv', role: 'img', 'aria-label': o.label || 'Handwriting pad' }), note = h('p', { class: 'small muted', style: 'margin:.3em 0 0' });
    note.hidden = true;
    let d = { lines: Math.max(6, o.lines || 9), s: [] }, tool = 'pen', cur = null, pid = null, erasing = false, ops = [], saveT = 0;
    let sc = 1, dpr = 1, vis = typeof IntersectionObserver === 'undefined', lastW = 0, ink = '#000';
    const r1 = x => Math.round(x * 10) / 10;

    function ctx() { const c = cv.getContext('2d'); c.setTransform(dpr * sc, 0, 0, dpr * sc, 0, 0); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = ink; c.fillStyle = ink; return c; }
    function drawStroke(c, s) {
      const p = s.p; if (!p.length) return; c.lineWidth = s.w; c.beginPath();
      if (p.length < 4) { c.arc(p[0], p[1], s.w / 2, 0, 6.3); c.fill(); return; }
      c.moveTo(p[0], p[1]);
      for (let k = 2; k < p.length - 2; k += 2) c.quadraticCurveTo(p[k], p[k + 1], (p[k] + p[k + 2]) / 2, (p[k + 1] + p[k + 3]) / 2);
      c.lineTo(p[p.length - 2], p[p.length - 1]); c.stroke();
    }
    function paint() { if (cv.width < 2) return; const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); const x = ctx(); d.s.forEach(s => drawStroke(x, s)); }
    function size() {
      const w = box.clientWidth || LW; lastW = w; sc = w / LW;
      const H = d.lines * LH * sc;
      cv.style.height = H + 'px'; cv.style.setProperty('--plh', (LH * sc) + 'px'); cv.style.setProperty('--pmx', (MX * sc) + 'px');
      if (!vis) { cv.width = 1; cv.height = 1; return; }
      dpr = Math.min(2, window.devicePixelRatio || 1); const px = w * H * dpr * dpr; if (px > 12e6) dpr *= Math.sqrt(12e6 / px);
      cv.width = Math.round(w * dpr); cv.height = Math.round(H * dpr);
      ink = getComputedStyle(box).color; paint();
    }
    const cnt = h('span', { class: 'small muted pad-cnt' });
    const showCnt = () => { const k = linesOf(d); cnt.textContent = k ? `${k} line${k === 1 ? '' : 's'} written` : 'Nothing written yet'; return k; };
    function changed() { const k = showCnt(); clearTimeout(saveT); saveT = setTimeout(flush, 500); if (o.onChange) o.onChange(k); }
    function flush() { clearTimeout(saveT); saveT = 0; Pads.put(key, d); }
    const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / sc, (e.clientY - r.top) / sc]; };
    function eraseAt(x, y) {
      const hit = []; d.s.forEach((s, k) => { const p = s.p; for (let j = 0; j < p.length; j += 2) if (Math.hypot(p[j] - x, p[j + 1] - y) < 11) { hit.push(k); break; } });
      if (!hit.length) return; const gone = hit.map(k => [k, d.s[k]]); d.s = d.s.filter((_, k) => !hit.includes(k)); ops.push({ del: gone }); paint(); changed();
    }
    function finish(s) {
      const p = s.p, q = [p[0], p[1]];
      for (let k = 2; k < p.length; k += 2) if (k === p.length - 2 || Math.hypot(p[k] - q[q.length - 2], p[k + 1] - q[q.length - 1]) > 1.2) q.push(p[k], p[k + 1]);
      s.p = q; d.s.push(s); ops.push({ add: s });
      let my = 0; for (let k = 1; k < q.length; k += 2) my = Math.max(my, q[k]);
      if (my > (d.lines - 2) * LH) { d.lines += 6; size(); } else paint();
      changed();
    }

    if (!o.readOnly) {
      const draws = e => e.pointerType === 'pen' || e.pointerType === 'mouse' || (e.pointerType === 'touch' && !penSeen);
      cv.addEventListener('pointerdown', e => {
        if (e.pointerType === 'pen' && !penSeen) { setPen(true); fb.textContent = 'Finger scrolls'; }
        if (pid !== null || !draws(e) || (e.pointerType === 'mouse' && e.button !== 0)) return;
        e.preventDefault(); pid = e.pointerId; try { cv.setPointerCapture(pid); } catch (x) { /* fine without capture */ }
        const [x, y] = at(e); erasing = tool === 'erase' || (e.buttons & 32) > 0;
        if (erasing) eraseAt(x, y);
        else cur = { w: r1(e.pointerType === 'pen' ? 1.2 + 1.9 * (e.pressure || 0.5) : 2), p: [r1(x), r1(y)] };
      });
      cv.addEventListener('pointermove', e => {
        if (e.pointerId !== pid) return;
        const ev = e.getCoalescedEvents ? e.getCoalescedEvents() : [], list = ev.length ? ev : [e];
        if (erasing) { list.forEach(x => { const [a, b] = at(x); eraseAt(a, b); }); return; }
        if (!cur) return;
        const c = ctx(); c.lineWidth = cur.w;
        list.forEach(x => { const [a, b] = at(x), p = cur.p, lx = p[p.length - 2], ly = p[p.length - 1]; if (Math.hypot(a - lx, b - ly) < 0.6) return; c.beginPath(); c.moveTo(lx, ly); c.lineTo(a, b); c.stroke(); p.push(r1(a), r1(b)); });
      });
      const end = e => { if (e.pointerId !== pid) return; pid = null; if (erasing) { erasing = false; return; } if (cur) { const s = cur; cur = null; finish(s); } };
      cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
      // iPad: stop the page scrolling under the pencil (and under a finger until a pencil has been seen)
      const hold = e => { const t = e.changedTouches && e.changedTouches[0]; if (!penSeen || (t && t.touchType === 'stylus')) e.preventDefault(); };
      cv.addEventListener('touchstart', hold, { passive: false }); cv.addEventListener('touchmove', hold, { passive: false });
    }
    const tools = h('div', { class: 'pad-tools' }), tb = {};
    const fb = h('button', { type: 'button', class: 'chip' }, penSeen ? 'Finger scrolls' : 'Finger writes');
    if (!o.readOnly) {
      [['pen', 'Pen'], ['erase', 'Eraser']].forEach(([k, lab]) => { const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(k === tool) }, lab); b.addEventListener('click', () => { tool = k; Object.entries(tb).forEach(([kk, bb]) => bb.setAttribute('aria-pressed', String(kk === k))); }); tb[k] = b; tools.append(b); });
      const undo = h('button', { type: 'button', class: 'chip' }, 'Undo'), more = h('button', { type: 'button', class: 'chip' }, 'More lines'), clr = h('button', { type: 'button', class: 'chip' }, 'Clear');
      undo.addEventListener('click', () => { const op = ops.pop(); if (!op) return; if (op.add) d.s = d.s.filter(s => s !== op.add); else op.del.forEach(([k, s]) => d.s.splice(k, 0, s)); paint(); changed(); });
      more.addEventListener('click', () => { d.lines += 6; size(); changed(); });
      clr.addEventListener('click', () => {
        const c = h('span', { class: 'row' }), y = h('button', { type: 'button', class: 'chip' }, 'Yes, clear it'), no = h('button', { type: 'button', class: 'chip' }, 'Keep');
        y.addEventListener('click', () => { const old = d.s; d.s = []; ops.push({ del: old.map((s, k) => [k, s]) }); paint(); changed(); c.replaceWith(clr); });
        no.addEventListener('click', () => c.replaceWith(clr)); c.append(y, no); clr.replaceWith(c);
      });
      tools.append(undo, more, clr);
      if ((navigator.maxTouchPoints || 0) > 0) { fb.addEventListener('click', () => { setPen(!penSeen); fb.textContent = penSeen ? 'Finger scrolls' : 'Finger writes'; }); tools.append(fb); }
      tools.append(cnt); box.append(tools);
    }
    box.append(cv, note); host.append(box);
    if (o.readOnly) box.append(cnt);

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { if (Math.round(box.clientWidth) !== Math.round(lastW)) size(); }) : null;
    if (ro) ro.observe(box);
    // only pads near the screen hold a bitmap: iPad Safari caps canvas memory
    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(es => { const now = es[es.length - 1].isIntersecting; if (now !== vis) { vis = now; size(); } }, { rootMargin: '500px' }) : null;
    if (io) io.observe(box);
    size(); showCnt();
    const ready = Pads.get(key).then(v => { if (v && v.s) { d = { lines: Math.max(d.lines, v.lines || 0), s: v.s.slice() }; size(); showCnt(); if (o.onChange) o.onChange(linesOf(d)); } });
    if (!o.readOnly) Pads.ok().then(ok => { if (!ok) { note.hidden = false; note.textContent = 'This browser is blocking storage, so handwriting is kept only until you close the page.'; } });
    return { lines: () => linesOf(d), flush: () => { if (saveT) flush(); }, destroy: () => { if (saveT) flush(); if (ro) ro.disconnect(); if (io) io.disconnect(); }, ready };
  }

  window.PADS = { make, estLines, typedLines, store: Pads, linesOf };

  /* ================================================================ EXAM ROOM */
  const SKEY = 'altam-lab-exam-v1', MIN = 60000, PER = 3; // 3 minutes a point
  const load = () => { try { return JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { return null; } };
  const keep = s => { try { if (s) localStorage.setItem(SKEY, JSON.stringify(s)); else localStorage.removeItem(SKEY); } catch (e) { /* the exam still runs in this tab */ } };
  const PAPERS = {
    A: { name: 'Mock paper A', qs: ['q-hsd-euler', 'q-joint-shock', 'q-profit-zero', 'q-db-fas', 'q-ul-a', 'q-gmmb'] },
    B: { name: 'Mock paper B', qs: ['q-di-thiele', 'q-mdt-mle', 'q-gains', 'q-dc-care', 'q-ul-b-profit', 'q-gmdb-gmib-hedge'] },
  };
  const hms = ms => { const s = Math.max(0, Math.round(Math.abs(ms) / 1000)), p = x => String(x).padStart(2, '0'); return `${Math.floor(s / 3600)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; };
  const mins = ms => Math.round(ms / MIN);
  const padKey = (s, qid, pid) => `exam${s.t0}:${qid}:${pid}`;

  // C.answerBox builds the typing/handwriting/paper area shared with the question pages
  V.examRoom = function (C, arg) {
    const s = load();
    if (s && s.finished) return grading(C, s);
    if (s) return running(C, s);
    return lobby(C, arg);
  };

  // seed: 0 for the original numbers, otherwise a fresh set for every question in the paper
  function newSession(C, kind, ref, seed) {
    const now = Date.now(), base = { t0: now, last: now, acc: 0, kind, mode: C.ansMode(), active: 0, paused: false, ans: {}, got: {}, sc: {}, finished: null, seed: seed || 0 };
    if (kind === 'bank') {
      const p = PAPERS[ref], qs = p.qs.map(id => C.QUESTIONS.find(q => q.id === id)), pts = qs.reduce((a, q) => a + q.points, 0);
      return Object.assign(base, { ref, name: p.name + (seed ? ' (fresh numbers)' : ''), limit: pts * PER * MIN, q: qs.map(q => ({ id: q.id, pts: q.points, title: q.title, topics: [q.topic], ms: 0, done: false })) });
    }
    const e = C.PAST.find(x => x.id === ref), pts = e.qs.reduce((a, x) => a + x[0], 0);
    return Object.assign(base, { ref, name: 'SOA ' + e.name, limit: pts * PER * MIN, q: e.qs.map(([p, title, tp]) => ({ pts: p, title, topics: tp, ms: 0, done: false })) });
  }

  /* ---------------------------------------------------------------- lobby */
  function lobby(C, arg) {
    const { h, esc, app, TOPICS, P } = C, wrap = h('div', { class: 'wrap' });
    const res = Object.entries(P().mocks || {}).sort((a, b) => Number(b[0]) - Number(a[0]));
    wrap.innerHTML = `<h1>Exam room</h1>
<p class="lead">Sit a whole paper with the clock running, then grade it and see where the time went. Pacing the writing is a skill you can only train under time.</p>
<section class="grid2" style="margin:18px 0">
  <div class="block pink"><h2 style="margin-top:0">Exam conditions</h2><ul style="margin:0;padding-left:1.2em"><li>3 minutes a point. The bar shows how many points you should have covered by now.</li><li>Tap <b>Done</b> when you finish a question, so the pace check is honest.</li><li>If a question eats its time, move on and come back. The next question's first points are usually easier than this one's last.</li><li>Write something for every part. A formula or one sentence can still earn a point.</li></ul></div>
  <div class="block plain"><h2 style="margin-top:0">How will you write?</h2><div class="row" id="xmode"></div><p class="muted" style="margin:.8em 0 0">The real exam is written by hand in the yellow booklet, and Question 1 is answered in Excel. Handwriting here (with an Apple Pencil on your iPad, for example) or on paper is the closest practice.</p></div>
</section>
<h2>Mock papers from the question bank</h2><div class="grid3 xpapers" id="xbank"></div>
<h2>SOA past papers, timed</h2><p class="muted">Open the paper on the SOA site, start the clock here, and write on paper. You enter your scores at the end, and they go into your <a href="#exams">past papers</a> tracker too.</p><ul class="list" id="xpast"></ul>
<h2>Your timed papers</h2><div id="xres"></div>`;
    app.append(wrap);
    C.modeChips(wrap.querySelector('#xmode'), () => {});
    const start = (kind, ref, seed) => { keep(newSession(C, kind, ref, seed)); C.route(); };
    const bank = wrap.querySelector('#xbank');
    Object.entries(PAPERS).forEach(([k, p]) => {
      const qs = p.qs.map(id => C.QUESTIONS.find(q => q.id === id)), pts = qs.reduce((a, q) => a + q.points, 0), c = h('div', { class: 'card' });
      c.innerHTML = `<h3 style="margin-top:0">${p.name}</h3><p class="small">${pts} points in ${pts * PER} minutes</p><ol class="small" style="padding-left:1.2em">${qs.map(q => `<li>${esc(TOPICS[q.topic].name)} <span class="muted">(${q.points})</span></li>`).join('')}</ol>`;
      const row = h('div', { class: 'row' }), b = h('button', { type: 'button', class: 'btn' }, 'Start ' + p.name.replace('Mock paper ', 'paper ')), f = h('button', { type: 'button', class: 'btn ghost' }, 'With fresh numbers');
      b.addEventListener('click', () => start('bank', k)); f.addEventListener('click', () => start('bank', k, C.newSeed())); row.append(b, f); c.append(row); bank.append(c);
    });
    const ul = wrap.querySelector('#xpast');
    C.PAST.forEach(e => {
      const li = h('li'), row = h('div', { class: 'item', id: 'xp-' + e.id }), done = res.find(([, r]) => r.ref === e.id);
      row.innerHTML = `<span class="title">${esc(e.name)}</span><span class="meta"><span class="small muted">${done ? `last timed: ${C.pf(done[1].score)} / ${done[1].max}` : ''}</span></span>`;
      const b = h('button', { type: 'button', class: 'btn small' }, 'Start the clock'); b.addEventListener('click', () => start('past', e.id));
      row.querySelector('.meta').append(h('a', { class: 'btn ghost small', href: window.SOA_PAST }, 'Open papers'), b); li.append(row); ul.append(li);
    });
    if (arg) { const el = wrap.querySelector('#xp-' + arg); if (el) { el.classList.add('hot'); setTimeout(() => el.scrollIntoView({ block: 'center' }), 0); } }
    const rs = wrap.querySelector('#xres');
    if (!res.length) rs.innerHTML = '<p class="muted">Nothing yet. Your first full paper goes here, with the score, the time on each question and the pace.</p>';
    res.forEach(([, r]) => rs.append(resultCard(C, r)));
  }

  function resultCard(C, r) {
    const { h, esc } = C, c = h('div', { class: 'card', style: 'margin:12px 0' }), pct = r.max ? 100 * r.score / r.max : 0;
    c.innerHTML = `<div class="row"><h3 style="margin:0">${esc(r.name)}</h3><span class="spacer"></span><span class="tag">${esc(r.d)}</span><span class="tag em">${C.pf(r.score)} / ${r.max} (${Math.round(pct)}%)</span>${r.graded !== undefined && r.graded < r.n ? `<span class="tag">${r.graded} of ${r.n} graded</span>` : ''}</div>
<p class="small muted" style="margin:.5em 0">${mins(r.ms)} minutes used of ${mins(r.limit)}</p>${paceTable(r)}<div class="xnotes">${insights(r).map(t => `<p>${t}</p>`).join('')}</div>`;
    return c;
  }

  function paceTable(r) {
    return `<div class="table-wrap"><table class="num compact xpace"><thead><tr><th>Q</th><th>Points</th><th>Score</th><th>Minutes</th><th>Budget</th><th></th></tr></thead><tbody>${r.q.map((q, k) => {
      const m = mins(q.ms), b = q.pts * PER, over = m - b;
      return `<tr><td>${k + 1}</td><td>${q.pts}</td><td>${q.score == null ? '–' : q.score}</td><td>${m}</td><td>${b}</td><td>${over > 3 ? `<span class="over">+${over}</span>` : over < -5 ? `<span class="muted">${over}</span>` : ''}</td></tr>`;
    }).join('')}</tbody></table></div>`;
  }
  function insights(r) {
    const out = [], worst = r.q.map((q, k) => ({ k, over: mins(q.ms) - q.pts * PER, q })).sort((a, b) => b.over - a.over)[0];
    if (worst && worst.over > 4) out.push(`<b>Q${worst.k + 1} ran ${worst.over} minutes over.</b> At 3 minutes a point, that is about ${Math.max(1, Math.round(worst.over / PER))} point${worst.over / PER >= 1.5 ? 's' : ''} of time taken from other questions. Next time, move on at its budget and come back at the end.`);
    const left = mins(r.limit - r.ms);
    if (left >= 10) out.push(`<b>You finished with ${left} minutes to spare.</b> Use that time to add the lines the grader needs: the formula before the numbers, the units, and a reason for each "explain".`);
    else if (r.ms > r.limit + MIN) out.push(`<b>You went ${mins(r.ms - r.limit)} minutes over.</b> In the exam, that writing would not exist. Mark where you were at ${mins(r.limit)} minutes and grade only that.`);
    const empty = (r.empty || []); if (empty.length) out.push(`<b>Nothing written for ${empty.map(k => 'Q' + (k + 1)).join(', ')}.</b> Always put a formula and one line for each part: they are the cheapest points in the paper.`);
    if (r.lines && r.lines.model) out.push(`You wrote about ${r.lines.you} lines. Full-credit answers to this paper take about ${r.lines.model}.${r.lines.you < 0.6 * r.lines.model ? ' The gap is where lost method points usually are.' : ''}`);
    if (!out.length) out.push('On pace. Keep the same rhythm next time.');
    return out;
  }

  /* ---------------------------------------------------------------- the running exam */
  function running(C, s) {
    const { h, esc, app, TOPICS } = C, total = s.q.reduce((a, q) => a + q.pts, 0);
    const wrap = h('div', { class: 'wrap' }), now0 = Date.now(), gap = now0 - s.last;
    // back after a long break: ask whether that time counts
    if (!s.paused && gap > 3 * MIN) {
      wrap.innerHTML = `<h1>${esc(s.name)}</h1><div class="card" style="max-width:36em"><p><b>You were away for ${mins(gap)} minutes.</b> In the real exam the clock keeps running.</p><div class="row" id="gap"></div></div>`; app.append(wrap);
      const a = h('button', { type: 'button', class: 'btn' }, 'Count that time'), b = h('button', { type: 'button', class: 'btn ghost' }, "Don't count it");
      a.addEventListener('click', () => { s.acc += gap; s.q[s.active].ms += gap; s.last = Date.now(); keep(s); C.route(); });
      b.addEventListener('click', () => { s.last = Date.now(); keep(s); C.route(); });
      wrap.querySelector('#gap').append(a, b); return;
    }
    if (!s.paused && gap > 0) { s.acc += gap; s.q[s.active].ms += gap; } // a short reload still counts
    s.last = Date.now();
    wrap.innerHTML = `<div class="xbar"><div class="row"><div class="xclock" id="xc" role="timer"></div><div class="xtabs" id="xt" role="group" aria-label="Questions"></div><span class="spacer"></span><button type="button" class="btn ghost small" id="xp"></button><span id="xfin"><button type="button" class="btn small">Finish</button></span></div>
<div class="bar-track xpb"><div class="bar-fill em" id="xpf"></div><div class="xnow" id="xnow"></div></div><p class="small" id="xmsg" aria-live="polite"></p></div>
<p class="xban hidden" id="xban" role="alert"></p><div id="xq"></div>`;
    app.append(wrap);
    const $ = x => wrap.querySelector(x), boxes = [];
    const tick = () => { const t = Date.now(); if (!s.paused) { const dt = t - s.last; s.acc += dt; s.q[s.active].ms += dt; } s.last = t; };
    const tabs = () => { $('#xt').textContent = ''; s.q.forEach((q, k) => { const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(k === s.active) }); b.innerHTML = `Q${k + 1}${q.done ? ' ✓' : ''} <span class="muted">${q.pts}</span>`; b.addEventListener('click', () => setQ(k)); $('#xt').append(b); }); };
    const warn = (key, text) => { if (s[key]) return; s[key] = true; keep(s); const b = $('#xban'); b.textContent = text; b.classList.remove('hidden'); setTimeout(() => { if (key !== 'over') b.classList.add('hidden'); }, 20000); };
    function show() {
      const left = s.limit - s.acc, m = s.acc / MIN, exp = Math.min(total, m / PER), got = s.q.reduce((a, q) => a + (q.done ? q.pts : 0), 0), q = s.q[s.active];
      $('#xc').textContent = (left < 0 ? '−' : '') + hms(left); $('#xc').classList.toggle('over', left < 0);
      $('#xpf').style.width = 100 * got / total + '%'; $('#xnow').style.left = 100 * exp / total + '%';
      const lag = exp - got - q.pts;
      $('#xmsg').innerHTML = `<b>By now you should have covered ${Math.round(exp)} of ${total} points.</b> You've marked ${got} done. Q${s.active + 1}: ${mins(q.ms)} of ${q.pts * PER} minutes.${lag > 5 && m > 15 ? ' <span class="over">Behind. Finish this part and move on.</span>' : ''}`;
      if (left < 30 * MIN) warn('w30', '30 minutes left. Make sure every question has something written.');
      if (left < 10 * MIN) warn('w10', '10 minutes left. Stop calculating. Write the formulas and sentences for any part that is still blank.');
      if (left < 0) warn('over', 'Time is up. Pens down: press Finish to grade it. If you keep writing, that time is recorded as overtime.');
    }
    function setQ(k) { tick(); boxes.forEach(b => b.flush && b.flush()); s.active = k; keep(s); tabs(); question(); show(); window.scrollTo(0, 0); }
    function question() {
      boxes.splice(0).forEach(b => b.destroy && b.destroy());
      const box = $('#xq'), sq = s.q[s.active]; box.textContent = '';
      const head = h('div', { class: 'qhead', style: 'margin-top:14px' });
      head.innerHTML = `<div><h1>Question ${s.active + 1}</h1><div class="row"><span class="tag">${sq.pts} points</span>${s.active === 0 ? '<span class="small muted">In the real exam, Question 1 is answered in Excel.</span>' : ''}</div></div>`;
      box.append(head);
      if (s.kind === 'bank') {
        const q = C.QUESTIONS.find(x => x.id === sq.id), v = C.variant(q, s.seed), stem = h('div', { class: 'stem' }); stem.innerHTML = q.stem(v); box.append(stem);
        q.parts.forEach(p => {
          const pd = h('div', { class: 'part' }), k = sq.id + '-' + p.id; pd.innerHTML = `<div class="part-q"><span class="pts">${p.pts} pt${p.pts > 1 ? 's' : ''}</span> <b>(${p.id})</b> ${p.q(v)}</div>`;
          const host = h('div'); pd.append(host); box.append(pd);
          boxes.push(C.answerBox(host, { mode: s.mode, key: padKey(s, sq.id, p.id), label: `Question ${s.active + 1} part (${p.id})`, lines: 10, get: () => s.ans[k] || '', set: v => { s.ans[k] = v; keep(s); } }));
        });
        window.renderMath(box);
      } else {
        const c = h('div', { class: 'card' }); c.innerHTML = `<p style="font-size:20px;font-weight:700;margin-top:0">${esc(sq.title)}</p><p>Work from the SOA paper and write in your booklet or on paper. Budget: <b>${sq.pts * PER} minutes</b>.</p><p><a class="btn ghost small" href="${window.SOA_PAST}">Open the SOA papers</a></p>`; box.append(c);
      }
      const foot = h('div', { class: 'row', style: 'margin:22px 0' }), dn = h('button', { type: 'button', class: 'btn' });
      const paintD = () => { dn.textContent = sq.done ? `Q${s.active + 1} done ✓ (tap to undo)` : `Done with Q${s.active + 1}`; dn.classList.toggle('em', sq.done); };
      dn.addEventListener('click', () => { sq.done = !sq.done; keep(s); paintD(); tabs(); show(); }); paintD(); foot.append(dn);
      if (s.active < s.q.length - 1) { const nx = h('button', { type: 'button', class: 'btn ghost' }, `Go to Q${s.active + 2}`); nx.addEventListener('click', () => setQ(s.active + 1)); foot.append(nx); }
      box.append(foot);
    }
    const pb = $('#xp'), paintP = () => { pb.textContent = s.paused ? 'Resume' : 'Pause'; wrap.classList.toggle('paused', s.paused); };
    pb.addEventListener('click', () => { tick(); s.paused = !s.paused; keep(s); paintP(); show(); });
    $('#xfin button').addEventListener('click', function ask() {
      const f = $('#xfin'); f.textContent = ''; const y = h('button', { type: 'button', class: 'btn small' }, 'Yes, finish'), no = h('button', { type: 'button', class: 'btn ghost small' }, 'Keep writing');
      y.addEventListener('click', () => { tick(); boxes.forEach(b => b.flush && b.flush()); s.finished = Date.now(); keep(s); C.route(); });
      no.addEventListener('click', () => { f.textContent = ''; const b = h('button', { type: 'button', class: 'btn small' }, 'Finish'); b.addEventListener('click', ask); f.append(b); });
      f.append(y, no);
    });
    let saves = 0;
    const iv = setInterval(() => { tick(); show(); if (++saves % 10 === 0) keep(s); }, 1000);
    const flushAll = () => { tick(); boxes.forEach(b => b.flush && b.flush()); keep(s); };
    C.onHide(flushAll); C.onLeave(() => { clearInterval(iv); flushAll(); boxes.forEach(b => b.destroy && b.destroy()); });
    paintP(); tabs(); question(); show();
  }

  /* ---------------------------------------------------------------- grading */
  function grading(C, s) {
    const { h, esc, app, TOPICS, P, Store } = C, wrap = h('div', { class: 'wrap content' }), pads = [];
    const maxP = s.q.reduce((a, q) => a + q.pts, 0);
    wrap.innerHTML = `<h1>${esc(s.name)}: grade it</h1><p class="lead">Grade like the SOA: check off a rubric line only if your answer clearly shows it. ${mins(s.acc)} minutes used of ${mins(s.limit)}.</p><div class="card xsum"><div class="score-line" id="xs"></div><div id="xpt"></div><div class="row" style="margin-top:10px"><button type="button" class="btn em" id="xsave">Save this result</button><span id="xdis"><button type="button" class="btn ghost">Throw it away</button></span></div></div><div id="xg"></div>`;
    app.append(wrap);
    const $ = x => wrap.querySelector(x), box = $('#xg');
    const qScore = (sq, k) => {
      if (s.kind === 'past') { const v = s.sc[k]; return v == null || v === '' ? null : Number(v); }
      const q = C.QUESTIONS.find(x => x.id === sq.id); let t = 0, any = false; q.parts.forEach(p => { const g = s.got[sq.id + '-' + p.id]; if (g) { any = true; t += C.partScore(q, p, g); } }); return any ? t : null;
    };
    const result = () => ({ q: s.q.map((sq, k) => ({ pts: sq.pts, ms: sq.ms, score: qScore(sq, k) })), ms: s.acc, limit: s.limit });
    const upd = () => {
      const r = result(), done = r.q.filter(x => x.score !== null).length, tot = r.q.reduce((a, x) => a + (x.score || 0), 0);
      $('#xs').textContent = done ? `Score so far: ${C.pf(tot)} of ${maxP} (${done} of ${s.q.length} questions graded)` : 'Not graded yet';
      $('#xpt').innerHTML = paceTable(r);
    };
    if (s.kind === 'past') {
      const e = C.PAST.find(x => x.id === s.ref), c = h('div', { class: 'card' });
      c.innerHTML = `<p>${e && e.sol ? `<a href="${e.sol}">Solutions and graders' comments (PDF)</a>` : 'Find the solutions on the <a href="' + window.SOA_PAST + '">SOA past exams page</a>.'} Give points only for steps your answer shows.</p>`;
      s.q.forEach((sq, k) => {
        const row = h('label', { class: 'row', style: 'margin:8px 0' }), inp = h('input', { type: 'number', min: 0, max: sq.pts, step: 0.5, inputmode: 'decimal', class: 'score-in', 'aria-label': `Score for question ${k + 1}` });
        const old = (P().past || {})[`${s.ref}-${k + 1}`]; if (s.sc[k] == null && old != null) s.sc[k] = old;
        if (s.sc[k] != null) inp.value = s.sc[k];
        inp.addEventListener('change', () => { s.sc[k] = inp.value === '' ? null : Math.max(0, Math.min(sq.pts, parseFloat(inp.value) || 0)); inp.value = s.sc[k] == null ? '' : s.sc[k]; keep(s); upd(); });
        row.append(h('span', { style: 'min-width:5em;font-weight:700' }, `Q${k + 1} (${sq.pts})`), inp, h('span', { class: 'small muted' }, sq.title)); c.append(row);
      });
      box.append(c);
    } else {
      s.q.forEach((sq, k) => {
        const q = C.QUESTIONS.find(x => x.id === sq.id), det = h('details', { class: 'xgq' }), sm = h('summary');
        const lab = () => { const v = qScore(sq, k); sm.innerHTML = `<b>Q${k + 1}. ${esc(q.title)}</b><span class="spacer"></span><span class="small">${v === null ? 'to grade' : C.pf(v) + ' / ' + sq.pts}</span>`; };
        lab(); det.append(sm); let built = false;
        const build = () => {
          if (built) return; built = true;
          const v = C.variant(q, s.seed), body = h('div', { style: 'padding:4px 0 12px' }), st = h('div', { class: 'stem' }); st.innerHTML = q.stem(v); body.append(st);
          q.parts.forEach(p => {
            const key = sq.id + '-' + p.id, pd = h('div', { class: 'part' }), ans = h('div', { class: 'xans' });
            pd.innerHTML = `<div class="part-q"><span class="pts">${p.pts} pt${p.pts > 1 ? 's' : ''}</span> <b>(${p.id})</b> ${p.q(v)}</div>`;
            if (s.mode === 'hand') pads.push(make(ans, padKey(s, sq.id, p.id), { readOnly: true, label: `Your answer to part (${p.id})` }));
            else if (s.mode === 'type') { const pre = h('pre', { class: 'booklet xpre' }, s.ans[key] || '(nothing written)'); ans.append(pre); }
            else ans.append(h('p', { class: 'small muted' }, 'Your answer is on paper.'));
            const sol = h('div', { class: 'sol' }); sol.innerHTML = `<h4>Model solution</h4><div>${p.sol(v)}</div><h4 style="margin-top:12px">Rubric: check off only what your answer clearly shows</h4>`;
            const ul = h('ul', { class: 'rubric' }), line = h('div', { class: 'score-line' });
            p.rubric(v).forEach(([pt, txt], ri) => {
              const li = h('li'), l = h('label'), cb = h('input', { type: 'checkbox' }), sp = h('span'); cb.checked = (s.got[key] || []).includes(ri); sp.innerHTML = `<b>${pt} pt${pt === 1 ? '' : 's'}.</b> ${txt}`;
              cb.addEventListener('change', () => { s.got[key] = Array.from(ul.querySelectorAll('input')).map((c, j) => (c.checked ? j : -1)).filter(j => j >= 0); keep(s); paint(); lab(); upd(); });
              l.append(cb, sp); li.append(l); ul.append(li);
            });
            const none = h('button', { type: 'button', class: 'btn ghost small', style: 'margin-top:6px' }, 'Nothing earned here');
            none.addEventListener('click', () => { ul.querySelectorAll('input').forEach(c => { c.checked = false; }); s.got[key] = []; keep(s); paint(); lab(); upd(); });
            const paint = () => { const g = s.got[key]; line.textContent = g ? `Part score: ${C.pf(C.partScore(q, p, g))} of ${p.pts}` : 'Not graded yet'; };
            paint(); sol.append(ul, line, none); pd.append(ans, sol); body.append(pd);
          });
          det.append(body); window.renderMath(body);
        };
        det.addEventListener('toggle', () => { if (det.open) build(); });
        if (k === s.q.findIndex((x, j) => qScore(x, j) === null)) { det.open = true; build(); }
        box.append(det);
      });
    }
    $('#xsave').addEventListener('click', async () => {
      const r = result(), day = C.localISO(new Date(s.t0)), tp = {}, empty = [];
      const gr = r.q.map(x => x.score !== null); // only graded questions count, so an ungraded one isn't scored as zero
      s.q.forEach((sq, k) => gr[k] && sq.topics.forEach(t => { const b = tp[t] || (tp[t] = [0, 0]); b[0] += (r.q[k].score || 0) / sq.topics.length; b[1] += sq.pts / sq.topics.length; }));
      let you = 0, model = 0;
      if (s.kind === 'bank' && s.mode !== 'paper') for (let k = 0; k < s.q.length; k++) {
        const q = C.QUESTIONS.find(x => x.id === s.q[k].id); let w = 0;
        for (const p of q.parts) { model += estLines(p.sol(C.variant(q, s.seed))); w += s.mode === 'type' ? typedLines(s.ans[q.id + '-' + p.id]) : linesOf(await Pads.get(padKey(s, q.id, p.id))); }
        you += w; if (!w) empty.push(k);
      }
      const rec = { d: day, ref: s.ref, kind: s.kind, name: s.name, score: Math.round(10 * r.q.reduce((a, x) => a + (x.score || 0), 0)) / 10, max: s.q.reduce((a, q, k) => a + (gr[k] ? q.pts : 0), 0) || maxP, graded: gr.filter(Boolean).length, n: s.q.length, ms: s.acc, limit: s.limit, q: r.q, topic: tp, empty, lines: model ? { you, model } : null };
      C.sub(P(), 'mocks')[String(s.t0)] = rec;
      if (s.kind === 'past') s.q.forEach((sq, k) => { if (s.sc[k] != null) C.sub(P(), 'past')[`${s.ref}-${k + 1}`] = s.sc[k]; });
      Store.save('progress'); keep(null); C.route();
    });
    $('#xdis button').addEventListener('click', () => {
      const f = $('#xdis'); f.textContent = ''; const y = h('button', { type: 'button', class: 'btn small' }, 'Yes, throw it away'), no = h('button', { type: 'button', class: 'btn ghost small' }, 'Keep it');
      y.addEventListener('click', () => { if (s.kind === 'bank' && s.mode === 'hand') s.q.forEach(sq => C.QUESTIONS.find(x => x.id === sq.id).parts.forEach(p => Pads.del(padKey(s, sq.id, p.id)))); keep(null); C.route(); });
      no.addEventListener('click', () => C.route(true));
      f.append(y, no);
    });
    C.onLeave(() => pads.forEach(p => p.destroy()));
    upd();
  }
})();

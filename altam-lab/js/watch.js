/* Walkthrough player. The booklet answer is written line by line beside a live illustration, with the points
   each line earns ticked in the margin. Three modes: watch it, finish it (you write the last line of each
   part) and your turn (you name the rubric points, then write every line before you see it).
   app.js registers LAB_VIEWS.watchList and LAB_VIEWS.watch as routes and passes in its helpers (C). */
(function () {
  const V = window.LAB_VIEWS = window.LAB_VIEWS || {};
  const TOK = /\\\[[\s\S]*?\\\]|<p>[\s\S]*?<\/p>|<table[\s\S]*?<\/table>|<ul>[\s\S]*?<\/ul>/g;
  const pl = (k, w) => k + ' ' + w + (k === 1 ? '' : 's');
  const MODES = [['watch', 'Watch'], ['last', 'Finish it'], ['try', 'Your turn'], ['fresh', 'Fresh numbers']];
  const HELP = {
    watch: 'The answer is written for you, one line at a time. Before you read the reason for a line, try to say it yourself.',
    last: 'The answer is written except the last line of each part. You write that line, then check it.',
    try: 'You name what the grader will look for, then write every line yourself before you see it.',
    fresh: 'The same question with new numbers. You plan each part and write every line before you check it, so you have to do the working, not remember it.',
  };
  const still = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const href = (id, m) => '#watch-' + id + (m === 'watch' ? '' : m === 'fresh' ? '-fresh-new' : '-' + m);

  /* ---------------------------------------------------------------- list of walkthroughs */
  V.watchList = function (C) {
    const { h, esc, app, QUESTIONS, TOPICS } = C, W = window.WALKS || {}, seen = C.P().watched || {};
    const wrap = h('div', { class: 'wrap' });
    wrap.innerHTML = `<h1>Watch it solved</h1>
<p class="lead">Every practice question answered the way a full-credit booklet answer looks. Each line is written next to a live picture of what it means, and the point it earns is ticked in the margin.</p>
<section class="grid2" style="margin:18px 0">
  <div class="block pink"><h2 style="margin-top:0">How to use one</h2><ol><li><b>Watch</b> it through once.</li><li><b>Finish it:</b> you write the last line of each part.</li><li><b>Your turn:</b> you name the grader's points, then write every line.</li><li><b>Fresh numbers:</b> the same again with numbers you haven't seen.</li><li>A few days later, answer it <b>timed</b>, by hand.</li></ol></div>
  <div class="block plain"><h2 style="margin-top:0">Why in this order</h2><p>Reading a solution feels like learning it, but the exam makes you produce one. Each step hands you more of the writing, so by the time you sit the question timed you know what a full answer contains and how long it is.</p></div>
</section>`;
    [1, 2, 3, 4, 5, 6, 7].forEach(t => {
      const qs = QUESTIONS.filter(q => q.topic === t && W[q.id]); if (!qs.length) return;
      const sec = h('section', { class: 'band', style: 'padding:12px 0' });
      sec.append(h('h2', { style: 'margin-top:.4em' }, TOPICS[t].name));
      qs.forEach(q => {
        const r = seen[q.id], card = h('div', { class: 'card w-item' });
        card.innerHTML = `<div class="row"><h3 style="margin:0">${esc(q.title)}</h3><span class="spacer"></span>${r ? `<span class="tag em">${r.of ? `Your turn: ${r.had} of ${pl(r.of, 'line')}` : 'Watched'}</span>` : ''}<span class="tag">${q.points} pts</span></div>
<p class="muted" style="margin:.5em 0 .8em">${esc(W[q.id].blurb)}</p>
<div class="row"><a class="btn small" href="${href(q.id, 'watch')}">Watch</a><a class="btn ghost small" href="${href(q.id, 'last')}">Finish it</a><a class="btn ghost small" href="${href(q.id, 'try')}">Your turn</a><a class="btn ghost small" href="${href(q.id, 'fresh')}">Fresh numbers</a><a class="btn ghost small" href="#${q.id}">Timed, on your own</a></div>`;
        sec.append(card);
      });
      wrap.append(sec);
    });
    app.append(wrap);
  };

  /* ---------------------------------------------------------------- player */
  V.watch = function (C, arg) {
    const m0 = /^(.*?)(?:-(last|try|fresh)(?:-(\d{1,6}|new))?)?$/.exec(arg), id = m0[1], tab = m0[2] || 'watch';
    if (tab === 'fresh' && !/^\d+$/.test(m0[3] || '')) { location.replace('#watch-' + id + '-fresh-' + C.newSeed()); return; }
    const seed = tab === 'fresh' ? Number(m0[3]) : 0, mode = seed ? 'try' : tab;
    const { h, esc, plain, app, QUESTIONS, TOPICS, P, sub, Store, pf } = C;
    const q = QUESTIONS.find(x => x.id === id), w = (window.WALKS || {})[id];
    if (!q || !w) return V.watchList(C);
    const v = C.variant(q, seed), RM = el => { if (window.renderMath) window.renderMath(el); };
    // The pictures and the narration are written for the original numbers, so a fresh set goes without them.
    const steps = w.make(q._v).map(st => Object.assign({}, st, seed ? { sc: null, say: st.p ? (st.plan ? 'These are the points in this part.' : '') : 'Same question, new numbers. Read it as if you had never seen it: note the values you will need, then plan and write each part.' } : {})), rub = {}, toks = {}, ptr = {}, partOf = {};
    q.parts.forEach(p => { partOf[p.id] = p; rub[p.id] = p.rubric(v); toks[p.id] = p.sol(v).match(TOK) || []; });
    steps.forEach(st => { st.nn = st.plan ? 0 : st.n === undefined ? (st.p ? 1 : 0) : st.n; if (st.p) { st.from = ptr[st.p] || 0; ptr[st.p] = st.from + st.nn; } });
    q.parts.forEach(p => { const left = toks[p.id].length - (ptr[p.id] || 0); if (left > 0) { const ps = steps.filter(st => st.p === p.id); if (ps.length) ps[ps.length - 1].nn += left; } });
    steps.push({ end: true });
    const N = steps.length, lastLine = {};
    steps.forEach((st, k) => { if (st.nn > 0) lastLine[st.p] = k; });
    const lineSteps = p => steps.map((_, k) => k).filter(k => steps[k].p === p && steps[k].nn > 0);
    const yours = k => (mode === 'try' ? !!steps[k].plan || steps[k].nn > 0 : mode === 'last' ? steps[k].nn > 0 && lastLine[steps[k].p] === k : false);
    const ptsOf = st => (st.pts || []).reduce((a, ri) => a + rub[st.p][ri][0], 0);
    const open = new Array(N).fill(false), mine = {}, verdict = {}, named = {};
    let i = 0, playing = false, timer = 0;
    const stacked = () => window.innerWidth < 980; // one-column layout: the writing box goes under the prompt, not in the booklet
    const shown = k => k <= i && (!yours(k) || open[k]);

    /* page */
    const wrap = h('div', { class: 'wrap' });
    const first = C.weekIndex() <= 0 && (id === 'q-hsd-euler' || id === 'q-profit-zero') && !C.qScore(q);
    wrap.innerHTML = `
<p class="small"><a href="#watch">All walkthroughs</a> · ${esc(TOPICS[q.topic].name)}</p>
<div class="w-head"><div><h1>${esc(q.title)}</h1><p class="muted" style="margin:.2em 0 0">${q.points} points · about ${Math.round(q.points * 3)} minutes at exam pace${seed ? ` · fresh numbers, set ${seed}` : ''}</p></div>
<nav class="row w-modes" aria-label="Mode">${MODES.map(([m, lab]) => `<a class="chip" href="${href(id, m)}"${m === tab ? ' aria-current="true"' : ''}>${lab}</a>`).join('')}</nav></div>
<p class="muted small w-help">${HELP[tab]}</p>
${first && mode === 'watch' ? `<div class="card pink-card"><p style="margin:0"><b>Your plan uses this question as a timed diagnostic this week.</b> Do that first: a walkthrough teaches you more once you've struggled with the question.</p><a class="btn small" href="#${id}">Do it timed first</a></div>` : ''}
<div class="w-grid${seed ? ' no-stage' : ''}">
  <section class="w-stage" aria-label="Illustration"></section>
  <section class="w-narr" aria-live="polite"></section>
  <section class="w-paper" aria-label="The booklet" tabindex="0"></section>
  <div class="w-ctl"></div>
</div>`;
    app.append(wrap);
    const $ = s => wrap.querySelector(s), stage = $('.w-stage'), narr = $('.w-narr'), paper = $('.w-paper'), ctl = $('.w-ctl');

    /* the paper: printed question, then the answer lines, all built once and shown step by step */
    const lineEl = {}, blanks = {}, blk = {};
    const stem = h('div', { class: 'print' }); stem.innerHTML = `<div class="print-h">Question <span>${q.points} points</span></div>${q.stem(v)}`; paper.append(stem);
    q.parts.forEach(p => {
      const b = h('div', { class: 'pblk' }), pq = h('div', { class: 'print' }), bk = h('div', { class: 'bk' });
      pq.innerHTML = `<div class="print-h">(${p.id}) <span>${pl(p.pts, 'point')}</span></div>${p.q(v)}`;
      b.append(pq, bk); b.hidden = true; blk[p.id] = b;
      lineSteps(p.id).forEach(k => {
        const st = steps[k], L = h('div', { class: 'tok' }); L.hidden = true;
        L.innerHTML = toks[p.id].slice(st.from, st.from + st.nn).join('');
        const tp = ptsOf(st);
        if (tp) L.append(h('span', { class: 'mk', 'aria-label': pl(tp, 'point') + ' earned here' }, '✓' + (tp === 1 ? '' : pf(tp))));
        lineEl[k] = L; bk.append(L);
      });
      paper.append(b);
    });
    RM(paper);

    /* illustration */
    let sc = null, scType = '', scCur = null;
    function scene() {
      let want = null;
      for (let k = i; k >= 0; k--) if (steps[k].sc && shown(k)) { want = steps[k].sc; break; }
      if (want === scCur) return;
      scCur = want;
      try {
        if (!want) { if (sc) sc.destroy(); sc = null; scType = ''; stage.textContent = ''; return; }
        if (want.t !== scType) {
          if (sc) sc.destroy();
          stage.textContent = ''; const host = h('div'); stage.append(host);
          sc = window.SCENES[want.t](host); scType = want.t;
        }
        sc.set(want);
      } catch (e) { console.error('scene', want && want.t, e); sc = null; scType = ''; stage.textContent = 'This picture could not be drawn.'; }
    }

    let fitW = 0;
    const fitRO = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { if (Math.abs(paper.clientWidth - fitW) > 1) { fitW = paper.clientWidth; window.fitMath(paper, true); } }) : null;
    if (fitRO) fitRO.observe(paper);

    function blankFor(k) {
      if (blanks[k]) return blanks[k];
      const b = h('div', { class: 'blank' }), ta = h('textarea', { class: 'blank-ta', rows: '2', spellcheck: 'false', 'aria-label': 'Your line', placeholder: 'Write this line as you would in the booklet, here or on paper, then check it.' });
      ta.addEventListener('input', () => { mine[k] = ta.value; });
      b.append(h('span', { class: 'blank-lab small' }, 'Your line'), ta); lineEl[k].before(b); blanks[k] = b; return b;
    }

    const got = st => { const ul = h('ul', { class: 'got' }); st.pts.forEach(ri => { const li = h('li'); li.innerHTML = `<b>+${pl(rub[st.p][ri][0], 'point')}</b> ${rub[st.p][ri][1]}`; ul.append(li); }); return ul; };

    /* narration */
    function narrate() {
      const st = steps[i]; narr.textContent = '';
      const top = h('div', { class: 'nx' });
      top.innerHTML = `<b>${st.p ? `Part (${st.p}), ${pl(partOf[st.p].pts, 'point')}` : st.end ? 'Finished' : 'The question'}</b><span class="muted small">Step ${i + 1} of ${N}</span>`;
      const body = h('div', { class: 'say' }); narr.append(top, body);
      if (st.end) { endCard(body); RM(body); return; }
      if (yours(i) && !open[i]) {
        if (st.plan) {
          const k = rub[st.p].length;
          body.innerHTML = `<p><b>Plan before you write.</b> What ${k === 1 ? 'is the one thing' : `are the ${k} things`} the grader will look for in this part?</p>`;
          const ta = h('textarea', { class: 'blank-ta', rows: String(Math.max(2, k + 1)), spellcheck: 'false', 'aria-label': 'What the grader will look for', placeholder: 'One short line for each point' });
          ta.value = mine[i] || ''; ta.addEventListener('input', () => { mine[i] = ta.value; });
          const b = h('button', { type: 'button', class: 'btn small' }, 'Compare with the rubric'); b.addEventListener('click', reveal);
          body.append(ta, h('div', { class: 'row', style: 'margin-top:10px' })); body.lastChild.append(b);
        } else {
          const ls = lineSteps(st.p);
          body.innerHTML = `<p><b>Your line.</b> ${mode === 'last' ? `Finish part (${st.p}): write its last line` : `Write line ${ls.indexOf(i) + 1} of ${ls.length} of part (${st.p})`}${st.nn > 1 ? ' (it takes more than one line)' : ''}. ${stacked() ? 'Write it here or on paper.' : 'Use the yellow box in the booklet, or write it on paper.'}</p>`;
          if (stacked()) { const ta = h('textarea', { class: 'blank-ta', rows: '3', spellcheck: 'false', 'aria-label': 'Your line', style: 'margin-bottom:10px;background:color-mix(in srgb, var(--booklet) 60%, var(--surface))' }); ta.value = mine[i] || ''; ta.addEventListener('input', () => { mine[i] = ta.value; }); body.append(ta); }
          const row = h('div', { class: 'row' }), b = h('button', { type: 'button', class: 'btn small' }, 'Check it'), hb = h('button', { type: 'button', class: 'btn ghost small' }, 'Hint');
          b.addEventListener('click', reveal);
          hb.addEventListener('click', () => { const t = h('p', { class: 'hint' }); t.innerHTML = st.pts && st.pts.length ? `<b>This line earns:</b> ${st.pts.map(ri => rub[st.p][ri][1]).join('; ')}` : 'This line earns no point by itself. It sets up the working for the next point.'; hb.replaceWith(); row.after(t); RM(t); });
          row.append(b, hb); body.append(row);
        }
        RM(body); return;
      }
      if (st.say) { const say = h('p'); say.innerHTML = st.say; body.append(say); }
      if (st.pts && st.pts.length) body.append(got(st));
      if (yours(i) && st.plan) {
        const ul = h('ul', { class: 'rubric' }), nm = named[i] || (named[i] = []);
        rub[st.p].forEach(([pt, txt], ri) => {
          const li = h('li'), lab = h('label'), cb = h('input', { type: 'checkbox' }), sp = h('span');
          cb.checked = nm.includes(ri); sp.innerHTML = `<b>${pl(pt, 'point')}.</b> ${txt}`;
          cb.addEventListener('change', () => { const at = nm.indexOf(ri); if (cb.checked && at < 0) nm.push(ri); else if (!cb.checked && at >= 0) nm.splice(at, 1); });
          lab.append(cb, sp); li.append(lab); ul.append(li);
        });
        body.append(h('p', { class: 'small', style: 'margin:.8em 0 .2em;font-weight:700' }, 'The rubric. Tick what you named:'), ul);
      } else if (yours(i)) {
        const row = h('div', { class: 'row verdict' }), yes = h('button', { type: 'button', class: 'chip' }, 'I had it'), no = h('button', { type: 'button', class: 'chip' }, 'I missed it');
        const paintV = () => { yes.setAttribute('aria-pressed', String(verdict[i] === 1)); no.setAttribute('aria-pressed', String(verdict[i] === 0)); };
        yes.addEventListener('click', () => { verdict[i] = 1; paintV(); meter(); }); no.addEventListener('click', () => { verdict[i] = 0; paintV(); meter(); });
        paintV(); row.append(h('b', null, 'Compare, number by number. Did you have it?'), yes, no); body.append(row);
      }
      RM(body);
    }

    function endCard(body) {
      const rec = sub(P(), 'watched'), day = C.localISO(C.today0());
      if (mode === 'watch') {
        body.innerHTML = `<p><b>All ${q.points} points are on the page.</b> Scroll through the finished booklet once more: that is how much writing a full answer takes.</p>`;
        rec[id] = Object.assign({}, rec[id], { d: day }); Store.save('progress');
      } else {
        const ks = steps.map((_, k) => k).filter(k => yours(k) && steps[k].nn > 0), had = ks.filter(k => verdict[k] === 1).length, miss = ks.filter(k => verdict[k] === 0);
        let nm = 0, nof = 0; steps.forEach((st, k) => { if (yours(k) && st.plan) { nof += rub[st.p].length; nm += (named[k] || []).length; } });
        const undone = ks.length - ks.filter(k => verdict[k] !== undefined).length;
        body.innerHTML = `<p><b>You had ${had} of ${pl(ks.length, 'line')}${nof ? ` and named ${nm} of ${nof} grader points` : ''}.</b>${undone ? ` ${undone} not marked.` : ''} ${had >= 0.8 * ks.length ? 'Strong. In a few days, answer it timed and by hand.' : 'Look at the missed lines now, then do this again in two or three days.'}</p>`;
        if (mode === 'try') { const r1 = { d: day, had, of: ks.length, nm, nof }; rec[id] = Object.assign({}, rec[id], seed ? { d: day, fresh: Object.assign(r1, { seed }) } : r1); Store.save('progress'); }
        if (miss.length) {
          const desc = miss.map(k => { const st = steps[k]; return `(${st.p}) ` + (st.pts && st.pts.length ? st.pts.map(ri => plain(rub[st.p][ri][1])).join('; ') : plain(st.say || '').split(/(?<=[.!?])\s/)[0]); });
          const ul = h('ul'); desc.forEach(t => ul.append(h('li', null, t))); body.append(h('p', { style: 'margin-bottom:.2em;font-weight:700' }, 'Lines you missed'), ul);
          const log = h('button', { type: 'button', class: 'btn ghost small' }, 'Add these to my error log');
          log.addEventListener('click', () => {
            const eid = 'err-' + Date.now().toString(36);
            Object.assign(Store.doc(eid), { date: day, topic: q.topic, cat: 'Presentation or technique', src: 'Walkthrough: ' + q.title + (seed ? ` (set ${seed})` : ''), what: 'Lines missed: ' + desc.join(' | '), fix: '' });
            Store.save(eid); log.textContent = 'Added to your error log'; log.disabled = true;
          });
          body.append(h('p', null)); body.lastChild.append(log);
        }
      }
      const lose = q.parts.map(p => ({ id: p.id, lose: C.loseOf(p, v) })).filter(p => p.lose);
      if (lose.length) { const lz = h('div', { class: 'lose' }); lz.innerHTML = `<b>Where points are lost on this question</b><ul style="margin:.4em 0 0">${lose.map(p => `<li>(${p.id}) ${p.lose}</li>`).join('')}</ul>`; body.append(lz); }
      const all = QUESTIONS.filter(x => (window.WALKS || {})[x.id]), nx = all[(all.findIndex(x => x.id === id) + 1) % all.length];
      const cta = h('div', { class: 'row', style: 'margin-top:14px' });
      cta.innerHTML = (mode === 'watch' ? `<a class="btn" href="${href(id, 'last')}">Now finish it yourself</a>` : mode === 'last' ? `<a class="btn" href="${href(id, 'try')}">Now write every line</a>` : seed ? `<a class="btn" href="${href(id, 'fresh')}">Another set of numbers</a>` : `<a class="btn" href="${href(id, 'fresh')}">Now with fresh numbers</a>`) + (mode === 'try' ? `<a class="btn ghost" href="#${id}~new">Timed, by hand</a>` : '') + `<a class="btn ghost" href="${href(nx.id, 'watch')}">Next: ${esc(nx.title)}</a>`;
      body.append(cta);
    }

    /* controls */
    ctl.innerHTML = `<div class="row w-btns"><button type="button" class="btn ghost small" data-a="back">Back</button><button type="button" class="btn small" data-a="next">Next</button>${mode === 'watch' ? '<button type="button" class="btn ghost small" data-a="play">Play</button>' : ''}<span class="spacer"></span><span class="w-pts small"></span></div>
<div class="bar-track w-bar"><div class="bar-fill em"></div></div>
<div class="row w-parts" role="group" aria-label="Jump to a part"></div>`;
    const bBack = ctl.querySelector('[data-a=back]'), bNext = ctl.querySelector('[data-a=next]'), bPlay = ctl.querySelector('[data-a=play]'), jumps = ctl.querySelector('.w-parts');
    const maxPts = steps.reduce((a, st, k) => a + (st.pts && (mode === 'watch' || yours(k)) ? ptsOf(st) : 0), 0);
    [['Start', 0]].concat(q.parts.map(p => [`(${p.id})`, steps.findIndex(st => st.p === p.id)])).concat([['End', N - 1]]).forEach(([lab, k]) => {
      const b = h('button', { type: 'button', class: 'chip', 'data-k': String(k) }, lab); b.addEventListener('click', () => { if (playing) play(false); go(k, k >= i ? 1 : -1); }); jumps.append(b);
    });
    function meter() {
      let s = 0; steps.forEach((st, k) => { if (st.pts && (mode === 'watch' ? shown(k) : yours(k) && open[k] && verdict[k] === 1)) s += ptsOf(st); });
      ctl.querySelector('.w-pts').textContent = (mode === 'watch' ? 'Points: ' : 'Earned: ') + `${pf(s)} of ${pf(maxPts)}`;
      ctl.querySelector('.w-bar .bar-fill').style.width = Math.round(100 * s / (maxPts || 1)) + '%';
    }
    function controls() {
      bBack.disabled = i === 0; const wait = yours(i) && !open[i];
      bNext.disabled = i === N - 1; bNext.textContent = wait ? (steps[i].plan ? 'Show the rubric' : 'Check it') : 'Next';
      const cur = steps[i].end ? N - 1 : steps[i].p ? steps.findIndex(st => st.p === steps[i].p) : 0;
      jumps.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.k) === cur)));
    }
    function follow() {
      const st = steps[i];
      if (!st.p) { if (!st.end) paper.scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' }); return; }
      const el = lineEl[i] && !lineEl[i].hidden ? lineEl[i] : blanks[i] && !blanks[i].hidden ? blanks[i] : blk[st.p];
      if (paper.scrollHeight <= paper.clientHeight + 4) return;
      const pr = paper.getBoundingClientRect(), r = el.getBoundingClientRect(), top = paper.scrollTop + r.top - pr.top, bot = paper.scrollTop + r.bottom - pr.top;
      let to = null;
      if (el === blk[st.p] || r.height > pr.height - 40) to = top - 10;
      else if (r.bottom > pr.bottom - 30) to = Math.min(top - 10, bot - paper.clientHeight + 60);
      else if (r.top < pr.top + 6) to = top - 10;
      if (to !== null) paper.scrollTo({ top: Math.max(0, to), behavior: still() ? 'auto' : 'smooth' });
    }
    function render(dir) {
      q.parts.forEach(p => { blk[p.id].hidden = i < steps.findIndex(st => st.p === p.id); });
      steps.forEach((st, k) => {
        const L = lineEl[k]; if (!L) return;
        const vis = shown(k); L.hidden = !vis;
        L.classList.toggle('now', vis && k === i);
        L.classList.remove('fresh'); if (vis && k === i && dir > 0) { void L.offsetWidth; L.classList.add('fresh'); }
        if (yours(k)) {
          const need = (k === i && !open[k] && !stacked()) || (open[k] && k <= i && !!(mine[k] || '').trim());
          if (need || blanks[k]) { const b = blankFor(k), ta = b.querySelector('textarea'); b.hidden = !need; b.classList.toggle('done', open[k]); ta.readOnly = open[k]; if (open[k]) ta.value = mine[k] || ''; b.querySelector('.blank-lab').textContent = open[k] ? 'You wrote' : 'Your line'; }
        }
      });
      window.fitMath(paper); scene(); narrate(); controls(); meter(); follow();
    }
    function go(k, dir) { i = Math.max(0, Math.min(N - 1, k)); render(dir); }
    function reveal() { open[i] = true; render(1); }
    function next() { if (yours(i) && !open[i]) reveal(); else if (i < N - 1) go(i + 1, 1); }
    function back() { if (i > 0) go(i - 1, -1); }
    const delay = () => Math.max(4000, Math.min(22000, 2200 + plain(steps[i].say || '').length * 48));
    function arm() { clearTimeout(timer); if (playing) timer = setTimeout(() => { if (!playing) return; if (i >= N - 1) return play(false); go(i + 1, 1); if (i >= N - 1) play(false); else arm(); }, delay()); }
    function play(on) { playing = on; if (bPlay) bPlay.textContent = on ? 'Pause' : 'Play'; if (on && i >= N - 1) go(0, 1); arm(); }
    bBack.addEventListener('click', () => { back(); arm(); });
    bNext.addEventListener('click', () => { next(); arm(); });
    if (bPlay) bPlay.addEventListener('click', () => play(!playing));
    const key = e => {
      if (e.altKey || e.ctrlKey || e.metaKey || (e.target.closest && e.target.closest('input,textarea,select'))) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); next(); arm(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); back(); arm(); }
    };
    document.addEventListener('keydown', key);
    const vis = () => { if (document.hidden && playing) play(false); };
    document.addEventListener('visibilitychange', vis);
    C.onLeave(() => { clearTimeout(timer); document.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', vis); if (sc) sc.destroy(); if (fitRO) fitRO.disconnect(); });
    render(0);
  };
})();

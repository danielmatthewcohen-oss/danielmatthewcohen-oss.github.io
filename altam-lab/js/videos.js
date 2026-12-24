/* The video library (the Watch page), the video player, and saving videos for offline use.
   The list of videos is js/videos-data.js, made by altam-videos/make.js.
   app.js registers LAB_VIEWS.library and LAB_VIEWS.video as pages, and puts LAB_VIEWS.videoCards on lessons,
   questions and the Today page. C is the set of helpers app.js passes in. */
(function () {
  const V = window.LAB_VIEWS = window.LAB_VIEWS || {}, LIST = window.VIDEOS || [];
  const KIND = { tour: 'Start here', concept: 'How it works', howto: 'How to do it' };
  const byId = id => LIST.find(v => v.id === id);
  const clock = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  const MB = b => Math.max(1, Math.round(b / 1048576)) + ' MB';
  const file = (v, ext) => `videos/${v.id}.${ext}?v=${ext === 'jpg' ? v.p : v.v}`; // the picture has a version of its own
  const pl = (k, w) => k + ' ' + w + (k === 1 ? '' : 's');
  const topicName = (C, t) => (t ? C.TOPICS[t].name : 'Writing answers');
  const recOf = (C, v) => (C.P().videos || {})[v.id] || {};
  const RM = el => { if (window.renderMath) window.renderMath(el); };
  // small choices kept per device: speed, captions, stopping at the question
  const pref = { get(k, d) { try { const x = localStorage.getItem('altam-v-' + k); return x === null ? d : x; } catch (e) { return d; } }, set(k, x) { try { localStorage.setItem('altam-v-' + k, x); } catch (e) { /* no storage */ } } };

  /* ---------------------------------------------------------------- videos kept on this device */
  const Kept = (() => {
    const CACHE = 'altam-videos-v1'; // must not start with "altam-lab-": sw.js clears old caches with that name
    const on = !window.claude && 'caches' in window; // the copy inside Claude needs internet anyway
    const have = {}, subs = new Set(); let queue = [], now = null, part = 0, batch = 0, err = '';
    const tell = () => subs.forEach(f => f()), url = v => new URL(file(v, 'mp4'), document.baseURI).href;
    const idOf = r => (/\/videos\/([\w-]+)\.mp4\?v=(\w+)/.exec(r.url) || []);
    async function look() {
      if (!on) return;
      try { const ks = await (await caches.open(CACHE)).keys(); Object.keys(have).forEach(k => delete have[k]); ks.forEach(r => { const [, id, v] = idOf(r); if (id && byId(id)) have[id] = v; }); } catch (e) { /* storage is blocked: nothing is saved */ }
      tell();
    }
    async function get(v) {
      const res = await fetch(url(v)); if (!res.ok) throw new Error('HTTP ' + res.status);
      const rd = res.body.getReader(), bits = []; let n = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; bits.push(value); n += value.length; part = Math.min(1, n / v.bytes); tell(); }
      if (n !== v.bytes) throw new Error('incomplete');
      const c = await caches.open(CACHE);
      await c.put(url(v), new Response(new Blob(bits, { type: 'video/mp4' }), { headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(n) } }));
      for (const r of await c.keys()) if (idOf(r)[1] === v.id && r.url !== url(v)) await c.delete(r); // an older version
      have[v.id] = v.v;
    }
    async function run() {
      if (now) return;
      while (queue.length) {
        now = queue[0]; part = 0; tell();
        try { await get(now); } catch (e) {
          const full = e && e.name === 'QuotaExceededError';
          err = full ? 'There is not enough free space on this device for more videos.' : navigator.onLine === false ? 'You are offline. Save the videos when you have internet.' : 'A video could not be saved. Check your connection and try again.';
          queue = []; break;
        }
        queue.shift();
      }
      now = null; batch = 0; tell();
    }
    return {
      on, look, has: v => !!have[v.id], fresh: v => have[v.id] === v.v,
      get state() { return { now, part, left: queue.length, batch, err }; },
      watch(f) { subs.add(f); return () => subs.delete(f); },
      save(list) {
        err = ''; const add = list.filter(v => have[v.id] !== v.v && !queue.includes(v)); queue = queue.concat(add); batch += add.length;
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); // ask the browser not to clear them
        run();
      },
      stop() { queue = queue.slice(0, 1); batch = 1; tell(); },
      async drop(list) { try { const c = await caches.open(CACHE); for (const r of await c.keys()) if (list.some(v => v.id === idOf(r)[1])) await c.delete(r); } catch (e) { /* nothing saved */ } await look(); },
      async src(v, newest) { // a saved video as a local address: { u, old }, or null. newest: only if it is the current version
        if (!on) return null;
        try { const c = await caches.open(CACHE), ks = (await c.keys()).filter(r => idOf(r)[1] === v.id), r = ks.find(r => idOf(r)[2] === v.v) || (newest ? null : ks[0]); if (r) return { u: URL.createObjectURL(await (await c.match(r)).blob()), old: idOf(r)[2] !== v.v }; } catch (e) { /* fall back to the internet */ }
        return null;
      },
    };
  })();
  Kept.look();

  /* ---------------------------------------------------------------- cards */
  function card(C, v, wide) {
    const r = recOf(C, v), a = C.h('a', { class: 'v-card' + (wide ? ' wide' : ''), href: '#video-' + v.id, 'data-kind': v.kind, 'data-id': v.id });
    const far = !r.done && r.t > 8 ? Math.round(100 * r.t / v.secs) : 0;
    a.innerHTML = `<span class="v-pic"><img src="${file(v, 'jpg')}" alt="" loading="lazy" width="960" height="540"><span class="v-alt">${C.esc(v.title)}</span><span class="v-len">${clock(v.secs)}</span>${r.done ? '<span class="v-seen">Watched ✓</span>' : ''}${far ? `<span class="v-far"><i style="width:${far}%"></i></span>` : ''}</span>
<span class="v-txt"><span class="tag ${v.kind === 'howto' ? 'pink' : 'em'}">${KIND[v.kind]}</span><b class="v-name">${C.esc(v.title)}</b><span class="muted small">${v.blurb}</span></span>`;
    a.querySelector('img').addEventListener('error', () => a.classList.add('nopic'));
    return a;
  }
  // a row of cards with a heading, for lessons, questions and the Today page
  V.videoCards = function (C, list, heading, wide) {
    if (!list.length) return null;
    const s = C.h('section', { class: 'v-strip' }); if (heading) s.append(C.h('h2', null, heading));
    const g = C.h('div', { class: 'v-cards' + (wide ? ' wide' : '') }); list.forEach(v => g.append(card(C, v, wide))); s.append(g); return s;
  };
  V.videosFor = (key, id) => LIST.filter(v => [].concat(v[key] || []).includes(id));
  // what to watch next: something half finished, then this week's plan, then the first one not seen
  V.nextVideos = function (C, n) {
    const open = v => !recOf(C, v).done, out = [], add = l => l.forEach(v => { if (v && open(v) && !out.includes(v)) out.push(v); });
    add(LIST.filter(v => recOf(C, v).t > 8).sort((a, b) => (recOf(C, b).at || 0) - (recOf(C, a).at || 0)));
    const wk = C.PLAN.weeks[Math.max(0, Math.min(C.PLAN.weeks.length - 1, C.weekIndex()))];
    add(wk.tasks.filter(t => t.kind === 'video').map(t => byId(t.ref))); add(LIST);
    return out.slice(0, n);
  };

  /* ---------------------------------------------------------------- the library */
  let filter = 'all';
  V.library = function (C) {
    const { h, esc, app, QUESTIONS, TOPICS } = C, W = window.WALKS || {}, wrap = h('div', { class: 'wrap' });
    const count = k => LIST.filter(v => v.kind === k).length, done = LIST.filter(v => recOf(C, v).done).length;
    wrap.innerHTML = `<h1>Watch</h1>
<p class="lead">${count('concept')} short videos show how each idea works, and ${count('howto')} show how to write the answer. Every video stops once to ask you a question. Under them, each practice question is solved line by line.</p>
<section class="grid2 v-lead"><div class="block em v-first"></div>
<div class="block pink"><h2 style="margin-top:0">How to learn from them</h2><ol><li><b>How it works:</b> watch it, and answer when it stops.</li><li><b>How to do it:</b> before each line is written, say what you would write.</li><li><b>Close it</b> and do the practice question from memory.</li><li>If you get stuck, watch only the chapter you need.</li></ol><h3>Go to a topic</h3><div class="chips v-jump"></div></div></section>
<div class="v-keep"></div>
<div class="row v-bar"><div class="chips" role="group" aria-label="Show"></div><span class="spacer"></span><span class="small muted">${done} of ${pl(LIST.length, 'video')} watched</span></div>
<div class="v-list"></div>`;
    app.append(wrap);
    // the one to watch now
    const first = wrap.querySelector('.v-first'), nx = V.nextVideos(C, 1)[0];
    if (nx) {
      const r = recOf(C, nx), half = r.t > 8;
      first.innerHTML = `<h2 style="margin-top:0">${half ? 'Carry on where you stopped' : done ? 'Watch next' : 'Start here'}</h2>`;
      first.append(card(C, nx, true));
    } else first.innerHTML = '<h2 style="margin-top:0">You have watched them all</h2><p style="font-size:19px">Now the points come from writing. Pick the topic you find hardest and do a question against the clock.</p><a class="btn" href="#practice">Practice a question</a>';
    const jumps = wrap.querySelector('.v-jump');
    [0, 1, 2, 3, 4, 5, 6, 7].forEach(t => { if (!LIST.some(v => v.topic === t) && !QUESTIONS.some(q => q.topic === t && W[q.id])) return; const b = h('button', { type: 'button', class: 'chip' }, topicName(C, t)); b.addEventListener('click', () => { if (filter !== 'all') { filter = 'all'; chips.querySelectorAll('.chip').forEach((x, k) => x.setAttribute('aria-pressed', String(!k))); draw(); } const e = document.getElementById('watch-topic-' + t); if (e) e.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }); jumps.append(b); });
    // filters
    const opts = [['all', 'Everything'], ['concept', KIND.concept], ['howto', KIND.howto], ['walk', 'Questions solved'], ['new', 'Not watched yet']].concat(Kept.on ? [['kept', 'On this device']] : []);
    const chips = wrap.querySelector('.v-bar .chips'), list = wrap.querySelector('.v-list');
    if (!opts.some(o => o[0] === filter)) filter = 'all';
    opts.forEach(([k, lab]) => { const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(k === filter) }, lab); b.addEventListener('click', () => { filter = k; chips.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); }); chips.append(b); });
    function draw() {
      list.textContent = ''; let k = 0;
      [0, 1, 2, 3, 4, 5, 6, 7].forEach(t => {
        const vs = LIST.filter(v => v.topic === t && (filter === 'all' || filter === v.kind || (filter === 'new' && !recOf(C, v).done) || (filter === 'kept' && Kept.has(v))));
        const qs = t && /^(all|walk)$/.test(filter) ? QUESTIONS.filter(q => q.topic === t && W[q.id]) : [];
        if (!vs.length && !qs.length) return; k++;
        const all = LIST.filter(v => v.topic === t), sec = h('section', { class: 'band v-topic', id: 'watch-topic-' + t });
        sec.innerHTML = `<div class="row v-head"><h2>${esc(topicName(C, t))}</h2>${t ? `<span class="tag">${TOPICS[t].weight} of the exam</span>` : ''}<span class="spacer"></span>${vs.length ? `<span class="small muted">${all.filter(v => recOf(C, v).done).length} of ${all.length} watched</span>` : ''}</div>`;
        if (vs.length) { const g = h('div', { class: 'v-cards' }); vs.forEach(v => g.append(card(C, v))); sec.append(g); }
        if (qs.length) { if (vs.length) sec.append(h('h3', { class: 'v-sub' }, qs.length === 1 ? 'A practice question, solved line by line' : 'Practice questions, solved line by line')); qs.forEach(q => sec.append(V.walkCard(C, q))); }
        list.append(sec);
      });
      if (!k) list.append(h('p', { class: 'lead', style: 'margin:24px 0' }, filter === 'kept' ? 'No videos are saved on this device yet. Use the button above to save them.' : 'You have watched every video. Now write some answers.'));
      if (/^(all|walk)$/.test(filter)) { const d = h('details', { class: 'v-how' }); d.innerHTML = '<summary>How to use the solved questions</summary><ol><li><b>Watch</b> it through once.</li><li><b>Finish it:</b> you write the last line of each part.</li><li><b>Your turn:</b> you name the points the grader wants, then write every line.</li><li><b>Fresh numbers:</b> the same again with numbers you haven’t seen.</li><li>A few days later, answer it <b>timed</b>, by hand.</li></ol><p>Reading a solution feels like learning it, but the exam makes you produce one. Each step hands you more of the writing.</p>'; list.append(d); }
      RM(list);
    }
    draw();
    // saving for offline
    if (Kept.on && LIST.length) { const box = wrap.querySelector('.v-keep'); keepPanel(C, box, () => { if (filter === 'kept') draw(); }); }
  };
  function keepPanel(C, box, changed) {
    const { h } = C, all = LIST.reduce((a, v) => a + v.bytes, 0), txt = h('div', { class: 'v-keep-t', 'aria-live': 'polite' }), bar = h('div', { class: 'bar-track' }), fill = h('div', { class: 'bar-fill em' }), go = h('button', { type: 'button', class: 'btn small' }), no = h('button', { type: 'button', class: 'btn ghost small' }); let sure = false, was = '';
    bar.append(fill); box.append(txt, bar, h('div', { class: 'row' }, null)); box.lastChild.append(go, no); box.classList.add('on');
    function show() {
      const s = Kept.state, got = LIST.filter(Kept.has), old = got.filter(v => !Kept.fresh(v)), need = LIST.filter(v => !Kept.fresh(v)), full = !need.length, size = l => MB(l.reduce((a, v) => a + v.bytes, 0));
      let html;
      if (s.now) html = `<b>Saving video ${Math.max(1, s.batch - s.left + 1)} of ${s.batch}</b> You can keep using the app while it saves.`;
      else if (s.err) html = `<b>${s.err}</b> ${got.length} of ${LIST.length} are saved.`;
      else if (sure) html = `<b>Remove the saved videos?</b> You can save them again when you have internet.`;
      else if (full) html = `<b>All ${LIST.length} videos are on this device ✓</b> They play without internet.`;
      else if (old.length && old.length === need.length) html = `<b>${pl(old.length, 'saved video')} ${old.length === 1 ? 'has' : 'have'} a newer version</b> Save the new ${old.length === 1 ? 'one' : 'ones'}: ${size(need)}. Until then, the old ${old.length === 1 ? 'copy still plays' : 'copies still play'} without internet.`;
      else html = `<b>Watch without internet</b> ${old.length ? pl(old.length, 'saved video') + (old.length === 1 ? ' has' : ' have') + ' a newer version. ' : got.length ? `${got.length} of ${LIST.length} are saved. ` : ''}Save ${got.length ? 'the rest' : 'all ' + LIST.length + ' videos'} on this device: ${size(need)}. Each browser or Home Screen app keeps its own copy.`;
      if (html !== was) { txt.innerHTML = html; was = html; }
      bar.hidden = !s.now; fill.style.width = (s.now ? 100 * (s.batch - s.left + s.part) / s.batch : 0) + '%';
      go.hidden = !!s.now || (full && !sure); go.textContent = sure ? 'Remove them' : old.length && old.length === need.length ? 'Save the new version' + (old.length === 1 ? '' : 's') : got.length ? 'Save the rest' : 'Save them all';
      no.hidden = !(s.now ? s.left > 1 : sure || got.length); no.textContent = s.now ? 'Stop after this one' : sure ? 'Keep them' : 'Remove';
    }
    go.addEventListener('click', async () => { if (sure) { sure = false; await Kept.drop(LIST); } else Kept.save(LIST.filter(v => !Kept.fresh(v))); show(); changed(); });
    no.addEventListener('click', () => { if (Kept.state.now) Kept.stop(); else sure = !sure; show(); });
    let k = -1; const off = Kept.watch(() => { show(); const n = LIST.filter(Kept.has).length; if (n !== k) { k = n; changed(); } }); C.onLeave(off); show(); void all;
  }

  /* ---------------------------------------------------------------- one video */
  V.video = function (C, id) {
    const v = byId(id); if (!v) return V.library(C);
    const { h, esc, app, QUESTIONS, P, sub, Store, onLeave, onHide } = C, r0 = Object.assign({}, recOf(C, v)), i = LIST.indexOf(v);
    const q = QUESTIONS.find(x => x.id === v.practice), les = (window.LESSONS || []).find(l => l.id === v.lesson), next = LIST.slice(i + 1).concat(LIST.slice(0, i)).filter(x => x.kind !== 'tour');
    const upNext = next.filter(x => !recOf(C, x).done).concat(next.filter(x => recOf(C, x).done))[0];
    const todo = []; // what to do after watching: [link, words, detail]
    if (q) todo.push(['#' + q.id, q.title, `Practice question, ${q.points} points. ${v.id === 'excel' ? 'Do it in Excel this time, to the rules in the video.' : 'Do it with the video closed.'}`]);
    if (v.view === 'technique' && !q) todo.push(['#grade-it', 'Grade these answers', 'Score sample answers the way a grader would.'], ['#practice', 'Practice a question', 'Use the clock, and stop when the time is up.']);
    if (v.kind === 'tour') todo.push(['#plan', 'Open your plan', 'Week by week, to the day of the exam.'], ['#home', 'Go to Today', 'Your next task is at the top.']);
    if (les) todo.push(['#lesson-' + les.id, les.title, `Lesson, ${les.mins} minutes. The same idea in more depth.`]);
    if (q && (window.WALKS || {})[q.id]) todo.push(['#watch-' + q.id, 'See that question solved', 'Line by line, with the points checked off.']);
    const speeds = [1, 1.25, 1.5, 2], wrap = h('div', { class: 'wrap v-page' });
    wrap.innerHTML = `<p class="small"><a href="#watch">All videos</a>${v.kind === 'tour' ? '' : ' · ' + esc(topicName(C, v.topic))}</p>
<div class="v-title"><h1>${esc(v.title)}</h1><p class="row"><span class="tag ${v.kind === 'howto' ? 'pink' : 'em'}">${KIND[v.kind]}</span><span class="small muted">${clock(v.secs)}</span><span class="small muted v-state"></span></p></div>
<div class="v-grid"><div class="v-main">
<div class="v-box"><video playsinline preload="metadata" poster="${file(v, 'jpg')}" aria-label="${esc(v.title)}"></video><button type="button" class="v-play"><span><i aria-hidden="true"></i><b></b></span></button><div class="v-ask" role="group" aria-label="A question from the video" hidden></div><div class="v-end" hidden></div></div>
<p class="v-cap" aria-hidden="true" hidden></p>
<div class="v-seg" aria-hidden="true">${v.chapters.map((c, k) => `<span style="flex:${((v.chapters[k + 1] || [v.secs])[0] - c[0]).toFixed(2)}" title="${esc(c[1])}"><i></i></span>`).join('')}</div>
<div class="row v-tools"><button type="button" class="chip" data-skip="-10" aria-label="Back 10 seconds">−10 s</button><button type="button" class="chip" data-skip="10" aria-label="Forward 10 seconds">+10 s</button><span class="row v-rate" role="group" aria-label="Speed">${speeds.map(s => `<button type="button" class="chip" data-rate="${s}">${s}×</button>`).join('')}</span><button type="button" class="chip" data-cap>Captions</button><button type="button" class="chip" data-full>Full screen</button></div>
<div class="row v-tools">${v.quiz.length ? '<button type="button" class="chip" data-stop>Stop for the question</button>' : ''}${Kept.on ? '<button type="button" class="chip" data-keep></button>' : ''}</div>
<p class="small v-msg" aria-live="polite"></p>
<p class="lead v-blurb">${v.blurb}</p></div>
<aside class="v-side" aria-label="Chapters and transcript"><div class="row v-side-h"><h2>Chapters</h2><span class="spacer"></span><button type="button" class="chip" data-read aria-pressed="false">Show the words</button></div><div class="v-lines" tabindex="0" role="region" aria-label="Chapters"></div></aside></div>
<section class="grid2 v-after"><div class="block pink"><h2 style="margin-top:0">What to remember</h2><ol>${v.points.map(p => `<li>${p}</li>`).join('')}</ol></div>
<div class="block plain"><h2 style="margin-top:0">Now do it yourself</h2><ul class="v-todo">${todo.map(([href, a, b]) => `<li><a href="${href}"><b>${esc(a)}</b><span class="small muted">${esc(b)}</span></a></li>`).join('')}</ul></div></section>
<p class="small muted v-keys">On a keyboard: space plays and pauses, the arrow keys move 5 seconds, C turns captions on, F fills the screen.</p>`;
    app.append(wrap);
    const up = V.videoCards(C, next.filter(x => !recOf(C, x).done).concat(next).filter((x, k, a) => a.indexOf(x) === k).slice(0, 3), 'Watch next'); if (up) wrap.append(up);
    const $ = s => wrap.querySelector(s), vid = $('video'), box = $('.v-box'), play = $('.v-play'), askEl = $('.v-ask'), endEl = $('.v-end'), msg = $('.v-msg'), lines = $('.v-lines'), segs = Array.from(wrap.querySelectorAll('.v-seg span')), say = t => { msg.textContent = t || ''; };
    let gone = false, blob = null, began = false, saw = !!r0.done, resume = !r0.done && r0.t > 8 && r0.t < v.secs - 15 ? r0.t : 0, asking = null, answered = false, last = 0, held = 0;

    /* Captions sit in a strip under the picture, so they never cover the working. In full screen, where the strip can't be seen,
       the browser draws the same words over the picture. Both come from the list of cues, so they need no extra file. */
    const stamp = t => `00:${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(3).padStart(6, '0')}`;
    const split = s => { if (s.length < 45) return s; let k = -1; for (let j = 0; j < s.length; j++) if (s[j] === ' ' && Math.abs(j - s.length / 2) < Math.abs(k - s.length / 2)) k = j; return s.slice(0, k) + '\n' + s.slice(k + 1); };
    const vtt = URL.createObjectURL(new Blob(['WEBVTT\n\n' + v.cues.map(c => `${stamp(c[0])} --> ${stamp(c[1])}\n${split(c[2]).replace(/&/g, '&amp;').replace(/</g, '&lt;')}\n`).join('\n')], { type: 'text/vtt' }));
    vid.append(h('track', { kind: 'captions', srclang: 'en', label: 'English', src: vtt }));
    const capB = $('[data-cap]'), capEl = $('.v-cap'); let caps = pref.get('cap', '0') === '1';
    const words = () => { if (!caps) return; const t = vid.currentTime + .05, c = v.cues.find(x => t >= x[0] && t < x[1]), w = c ? c[2] : ''; if (capEl.textContent !== w) capEl.textContent = w; };
    const cap = () => { const over = caps && inFull(), t = vid.textTracks[0]; if (t && t.mode !== (over ? 'showing' : 'hidden')) t.mode = over ? 'showing' : 'hidden'; capEl.hidden = !caps; capB.setAttribute('aria-pressed', String(caps)); words(); };
    capB.addEventListener('click', () => { caps = !caps; pref.set('cap', caps ? '1' : '0'); cap(); });
    if (vid.textTracks.addEventListener) vid.textTracks.addEventListener('change', () => { const t = vid.textTracks[0]; if (!t || gone) return; const on = t.mode === 'showing'; if (on !== (caps && inFull())) { caps = on; pref.set('cap', on ? '1' : '0'); cap(); } }); // switched from the video's own menu
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(n => { document.addEventListener(n, cap); onLeave(() => document.removeEventListener(n, cap)); });
    ['webkitbeginfullscreen', 'webkitendfullscreen', 'enterpictureinpicture', 'leavepictureinpicture'].forEach(n => vid.addEventListener(n, () => setTimeout(cap, 50)));
    let beat = 0; const tick = () => { clearTimeout(beat); words(); if (!gone && !vid.paused) beat = setTimeout(tick, 80); }; vid.addEventListener('play', tick); vid.addEventListener('seeked', words);

    /* chapters, with the spoken words under each when asked for */
    const rows = []; v.chapters.forEach((c, k) => {
      const b = h('button', { type: 'button', class: 'v-ch' }); b.innerHTML = `<span class="t">${clock(c[0])}</span><span>${esc(c[1])}</span>`; b.addEventListener('click', () => jump(c[0] + .02)); lines.append(b); const row = { t: c[0], el: b, lines: [] }; rows.push(row);
      const to = (v.chapters[k + 1] || [1e9])[0]; let cur = null;
      v.cues.forEach(q2 => { if (q2[0] < c[0] - .01 || q2[0] >= to - .01) return; if (q2[3] || !cur) { cur = { t: q2[0], s: q2[2] }; row.lines.push(cur); } else cur.s += ' ' + q2[2]; });
      row.lines.forEach(l => { const e = h('button', { type: 'button', class: 'v-ln' }, l.s); e.addEventListener('click', () => jump(l.t - .05)); lines.append(e); l.el = e; });
    });
    const readB = $('[data-read]'), read = on => { lines.classList.toggle('words', on); readB.setAttribute('aria-pressed', String(on)); $('.v-side h2').textContent = on ? 'Transcript' : 'Chapters'; held = 0; mark(true); };
    readB.addEventListener('click', () => { const on = !lines.classList.contains('words'); pref.set('read', on ? '1' : '0'); read(on); });
    ['wheel', 'touchmove', 'keydown'].forEach(n => lines.addEventListener(n, () => { held = Date.now(); }, { passive: true })); // don't fight someone who is scrolling
    let curEl = null;
    function mark(force) {
      const t = vid.currentTime || 0; let k = 0; rows.forEach((r, j) => { if (r.t <= t + .05) k = j; });
      rows.forEach((r, j) => { r.el.classList.toggle('now', j === k); const end = (rows[j + 1] || { t: v.secs }).t; segs[j].firstChild.style.width = Math.max(0, Math.min(1, (t - r.t) / (end - r.t))) * 100 + '%'; });
      let el = rows[k].el; if (lines.classList.contains('words')) { let l = null; rows[k].lines.forEach(x => { if (x.t <= t + .1) l = x; }); if (l) el = l.el; }
      if (el === curEl && !force) return; if (curEl) curEl.classList.remove('live'); curEl = el; el.classList.add('live');
      if (lines.scrollHeight > lines.clientHeight + 4 && Date.now() - held > 5000) lines.scrollTo({ top: el.offsetTop - lines.clientHeight / 3, behavior: force || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }

    /* progress: where you stopped, and that you have seen it */
    const rec = () => sub(sub(P(), 'videos'), v.id), state = () => { $('.v-state').textContent = saw ? 'Watched ✓' : ''; };
    const keep = () => { if (!began) return; const t = vid.currentTime || last, d = rec(); d.t = t > v.secs - 15 ? 0 : Math.round(t); d.at = Date.now(); Store.save('progress'); };
    const seen = () => { if (saw) return; saw = true; const d = rec(); d.done = Date.now(); const pl2 = sub(P(), 'plan'); C.PLAN.weeks.forEach((w, a) => w.tasks.forEach((t, b) => { if (t.kind === 'video' && t.ref === v.id) pl2[`w${a}-${b}`] = true; })); Store.save('progress'); state(); };
    state();

    /* playing */
    const rate = () => Number(pref.get('rate', '1')) || 1, setRate = x => { vid.defaultPlaybackRate = x; vid.playbackRate = x; wrap.querySelectorAll('[data-rate]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.rate) === x))); };
    const label = () => { play.querySelector('b').textContent = resume ? 'Carry on from ' + clock(resume) : saw ? 'Watch again' : 'Play'; play.setAttribute('aria-label', play.textContent.trim() + ': ' + v.title); };
    const start = () => { if (!began) { began = true; vid.controls = true; play.hidden = true; } endEl.hidden = true; const p = vid.play(); if (p && p.catch) p.catch(e => { if (e.name === 'NotAllowedError') { play.hidden = false; began = false; vid.controls = false; } }); };
    const toggle = () => { if (asking) return; if (vid.paused) start(); else vid.pause(); };
    function jump(t) { closeAsk(); endEl.hidden = true; answered = false; resume = 0; vid.currentTime = Math.max(0, Math.min(v.secs - .1, t)); mark(); start(); }
    label(); setRate(rate()); play.addEventListener('click', start);
    wrap.querySelectorAll('[data-skip]').forEach(b => b.addEventListener('click', () => { closeAsk(); vid.currentTime = Math.max(0, Math.min(v.secs, vid.currentTime + Number(b.dataset.skip))); mark(); }));
    wrap.querySelectorAll('[data-rate]').forEach(b => b.addEventListener('click', () => { pref.set('rate', b.dataset.rate); setRate(Number(b.dataset.rate)); }));
    segs.forEach((s, k) => s.addEventListener('click', e => { const b = s.getBoundingClientRect(), a = v.chapters[k][0], z = (v.chapters[k + 1] || [v.secs])[0]; jump(a + (z - a) * (e.clientX - b.left) / b.width); }));
    function inFull() { return document.fullscreenElement === vid || document.webkitFullscreenElement === vid || vid.webkitDisplayingFullscreen || document.pictureInPictureElement === vid; } // only the picture shows there: no buttons, no strip
    const full = () => { const d = document; if (d.fullscreenElement || d.webkitFullscreenElement) return (d.exitFullscreen || d.webkitExitFullscreen).call(d); const f = box.requestFullscreen || box.webkitRequestFullscreen; if (f) { const p = f.call(box); if (p && p.catch) p.catch(() => { const t = 'Full screen is not allowed here. Use the button on the video.'; say(t); setTimeout(() => { if (msg.textContent === t) say(''); }, 8000); }); } else if (vid.webkitEnterFullscreen) { start(); vid.webkitEnterFullscreen(); } };
    $('[data-full]').addEventListener('click', full);

    /* the question: the video stops, you answer, then it explains */
    const stopB = $('[data-stop]'); let stops = pref.get('stop', '1') === '1';
    if (stopB) { stopB.setAttribute('aria-pressed', String(stops)); stopB.addEventListener('click', () => { stops = !stops; pref.set('stop', stops ? '1' : '0'); stopB.setAttribute('aria-pressed', String(stops)); }); }
    function closeAsk() { asking = null; askEl.hidden = true; askEl.textContent = ''; box.classList.remove('asking'); }
    function ask(z) {
      asking = z; vid.pause(); box.classList.add('asking'); askEl.hidden = false;
      askEl.innerHTML = `<p class="h">Your turn. The video is waiting for you.</p><p class="q">${z.q}</p><div class="o">${z.opts.map((o, j) => `<button type="button"><b>${'ABCD'[j]}</b><span>${o}</span></button>`).join('')}</div><button type="button" class="k">Show me the answer</button>`; RM(askEl);
      const go = () => { const t = z.tell; closeAsk(); answered = true; vid.currentTime = t; start(); };
      askEl.querySelectorAll('.o button').forEach((b, j) => b.addEventListener('click', () => {
        if (askEl.dataset.busy) return; askEl.dataset.busy = '1'; askEl.querySelectorAll('.o button').forEach((x, k) => { x.classList.toggle('right', k === z.a); x.classList.toggle('wrong', k === j && j !== z.a); });
        rec().quiz = j === z.a ? 1 : 0; Store.save('progress'); say(j === z.a ? `Right: ${'ABCD'[z.a]}. Listen for the reason, and check it was yours.` : `You chose ${'ABCD'[j]}. The answer is ${'ABCD'[z.a]}. Listen for why.`);
        setTimeout(() => { delete askEl.dataset.busy; if (!gone && asking === z) go(); }, 900);
      }));
      askEl.querySelector('.k').addEventListener('click', go); askEl.querySelector('.o button').focus({ preventScroll: true });
    }
    vid.addEventListener('timeupdate', () => {
      const t = vid.currentTime; if (began && !vid.seeking && vid.readyState) last = t; mark();
      if (began && t > v.secs - 9) seen();
      const z = v.quiz.find(x => t >= x.ask && t < x.tell - .4); if (!z) { if (v.quiz.length && t < v.quiz[0].t) answered = false; return; }
      if (stops && !asking && !answered && !vid.paused && !inFull()) ask(z);
    });
    vid.addEventListener('play', () => { if (!began) { began = true; vid.controls = true; play.hidden = true; } if (asking) closeAsk(), answered = true; endEl.hidden = true; vid.playbackRate = rate(); });
    vid.addEventListener('ratechange', () => { if (began && speeds.includes(vid.playbackRate) && vid.playbackRate !== rate()) { pref.set('rate', String(vid.playbackRate)); setRate(vid.playbackRate); } });
    vid.addEventListener('pause', () => { if (!vid.ended) keep(); });
    vid.addEventListener('ended', () => {
      seen(); keep(); if (inFull() && document.exitFullscreen && document.fullscreenElement) document.exitFullscreen().catch(() => {});
      const a = todo[0]; endEl.innerHTML = `<p class="h">${rec().quiz === 1 ? 'Done, and you got the question right.' : 'Done.'} ${v.kind === 'tour' ? 'What next?' : 'Now try it without the video.'}</p><div class="row">${a ? `<a class="btn" href="${a[0]}">${v.practice ? 'Practice the question' : esc(a[1])}</a>` : ''}${upNext ? `<a class="btn ghost" href="#video-${upNext.id}">Next: ${esc(upNext.title)}</a>` : ''}<button type="button" class="btn ghost">Watch again</button></div>`; endEl.hidden = false;
      endEl.querySelector('button').addEventListener('click', () => jump(0));
    });
    const OLD = 'This saved copy is from before an update, so its captions and chapters can be a few seconds off. Save it again when you have internet.';
    let back = null, broken = false, whole = false, stale = false; // back: carry on from here once another copy of the video has loaded. stale: an older copy is playing
    vid.addEventListener('loadedmetadata', () => { if (!blob && vid.seekable.length && vid.seekable.end(vid.seekable.length - 1) < 1) fetchAll(); setRate(rate()); if (back) { vid.currentTime = back.t; if (back.go) start(); back = null; } else if (resume && !began) vid.currentTime = resume; });
    const useSaved = async newest => { // switch to the copy on this device, if there is one
      const keepIt = () => blob && !(stale && newest); if (keepIt() || broken) return false; const s = await Kept.src(v, newest); if (!s) return false; if (gone || keepIt()) { URL.revokeObjectURL(s.u); return true; }
      if (began) back = { t: last, go: true }; if (blob) URL.revokeObjectURL(blob); blob = s.u; stale = s.old; vid.src = s.u; if (stale) say(OLD); else if (msg.textContent === OLD) say(''); return true;
    };
    const fetchAll = async () => { // some hosts can't send a video in pieces: then it can't skip about, and an iPad may not play it at all, so get all of it first
      if (blob || broken || whole) return false; whole = true;
      try { const r = await fetch(file(v, 'mp4')); if (!r.ok) return false; const u = URL.createObjectURL(await r.blob()); if (gone || blob) { URL.revokeObjectURL(u); return true; } if (began) back = { t: last, go: !vid.paused || !!vid.error }; blob = u; vid.src = u; return true; } catch (e) { return false; }
    };
    vid.addEventListener('error', async () => {
      if (gone || !vid.getAttribute('src')) return;
      if (blob) { broken = true; URL.revokeObjectURL(blob); blob = null; if (began) back = { t: last, go: true }; vid.src = file(v, 'mp4'); return; } // the saved copy is damaged: use the internet
      if (await useSaved() || gone) return; // the internet went away, but this one was saved after the page opened
      if (navigator.onLine !== false && await fetchAll() || gone) return;
      say(navigator.onLine === false ? 'This video is not saved on this device. Connect to the internet to watch it, or read the words beside it.' : 'The video could not be loaded. Check your connection, then open this page again.'); play.hidden = true; read(true);
    });
    Kept.src(v, navigator.onLine !== false).then(s => { // with internet, an older saved copy waits: the captions and chapters belong to the new one
      if (gone) { if (s) URL.revokeObjectURL(s.u); return; } if (s) { blob = s.u; stale = s.old; if (stale) say(OLD); } vid.src = s ? s.u : file(v, 'mp4');
    });

    /* keep this one on the device */
    const kb = $('[data-keep]'); if (kb) {
      const show = () => { const s = Kept.state, mine = s.now === v, good = Kept.fresh(v); kb.textContent = mine ? `Saving ${Math.round(100 * s.part)}%` : good ? 'On this device ✓' : `${Kept.has(v) ? 'Save the new version' : 'Save for offline'} (${MB(v.bytes)})`; kb.setAttribute('aria-pressed', String(good)); kb.disabled = !!s.now; if (s.err && !s.now) say(s.err); if (!began && (!blob || stale) && good) useSaved(true); };
      kb.addEventListener('click', async () => { if (Kept.fresh(v)) { await Kept.drop([v]); say('Removed from this device. It still plays with internet.'); } else Kept.save([v]); show(); });
      onLeave(Kept.watch(show)); show();
    }

    /* keyboard */
    const key = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const k = e.key.toLowerCase(), onCtl = /BUTTON|A|SUMMARY|VIDEO/.test(e.target.tagName);
      if (asking) { const j = 'abcd'.indexOf(k) >= 0 ? 'abcd'.indexOf(k) : '1234'.indexOf(k), b = k.length === 1 && j >= 0 && askEl.querySelectorAll('.o button')[j]; if (b) { b.click(); e.preventDefault(); } return; }
      if (k === ' ' && !onCtl || k === 'k') toggle(); else if (k === 'arrowleft' && e.target !== vid) vid.currentTime = Math.max(0, vid.currentTime - 5); else if (k === 'arrowright' && e.target !== vid) vid.currentTime = Math.min(v.secs, vid.currentTime + 5);
      else if (k === 'j') vid.currentTime = Math.max(0, vid.currentTime - 10); else if (k === 'l') vid.currentTime = Math.min(v.secs, vid.currentTime + 10); else if (k === 'c') capB.click(); else if (k === 'f') full(); else return;
      e.preventDefault();
    };
    document.addEventListener('keydown', key);
    if ('mediaSession' in navigator && window.MediaMetadata) try { navigator.mediaSession.metadata = new MediaMetadata({ title: v.title, artist: 'ALTAM study lab', artwork: [{ src: new URL(file(v, 'jpg'), document.baseURI).href, sizes: '960x540', type: 'image/jpeg' }] }); } catch (e) { /* not important */ }
    cap(); read(pref.get('read', '0') === '1'); mark(true);
    onHide(keep);
    onLeave(() => { keep(); gone = true; document.removeEventListener('keydown', key); vid.pause(); vid.removeAttribute('src'); vid.load(); URL.revokeObjectURL(vtt); if (blob) URL.revokeObjectURL(blob); if ('mediaSession' in navigator) navigator.mediaSession.metadata = null; });
  };
})();

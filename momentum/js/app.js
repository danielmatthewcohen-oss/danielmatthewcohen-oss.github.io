/* Momentum: the page. Routes, the course map, the four stages of a topic, and mixed review. */
(function (root) {
  'use strict';
  const MO = root.MO, doc = root.document, db = MO.db, esc = MO.esc, T = MO.t, $ = (s, e = doc) => e.querySelector(s), $$ = (s, e = doc) => [...e.querySelectorAll(s)];
  const app = $('#app'); let cleanup = [];
  MO.framed = (() => { try { return root.top !== root; } catch (e) { return true; } })();
  MO.PUBLIC = 'https://danielmatthewcohen-oss.github.io/momentum/';
  MO.home = () => (/github\.io$|^localhost$|^127\./.test(root.location.hostname) ? root.location.origin + root.location.pathname : MO.PUBLIC);
  const ui = MO.ui = {};

  /* ---------- small shared pieces ---------- */
  let toastTimer = 0;
  ui.toast = s => { const t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2600); };
  ui.dialog = function (title, body, ready, wide) {
    $$('dialog.sheet:not([open])').forEach(x => x.remove()); // a tab in the background can be slow to clear these
    const d = doc.createElement('dialog'); d.className = 'sheet' + (wide ? ' wide' : ''); const id = 'd' + Date.now(); d.setAttribute('aria-labelledby', id);
    d.innerHTML = `<div class="sheet-head"><h2 id="${id}">${title}</h2><button type="button" class="btn small" data-close>Close</button></div><div class="sheet-body">${body}</div>`; doc.body.appendChild(d);
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }); d.addEventListener('close', () => d.remove()); d.showModal(); if (ready) ready(d); return d;
  };
  ui.copy = async function (text, what) {
    try { await root.navigator.clipboard.writeText(text); ui.toast(what + ' copied'); return true; } catch (e) {
      const a = doc.createElement('textarea'); a.value = text; a.setAttribute('readonly', ''); a.className = 'off'; const host = $('dialog[open]') || doc.body; host.appendChild(a); a.select(); let ok = false; try { ok = doc.execCommand('copy'); } catch (x) { ok = false; } a.remove();
      if (ok) ui.toast(what + ' copied'); else ui.dialog('Copy this', `<p>Copying is blocked here. Select the text and copy it yourself.</p><textarea class="area tall" readonly>${esc(text)}</textarea>`, d => $('textarea', d).select()); return ok;
    }
  };
  // finished HTML → plain text a person can paste anywhere
  ui.plain = function (html) {
    const d = doc.createElement('div'); d.innerHTML = html; $$('svg', d).forEach(x => x.replaceWith(' [figure: ' + (x.getAttribute('aria-label') || 'diagram') + '] ')); $$('.lm', d).forEach(x => x.replaceWith('lim(' + x.children[1].textContent + ') ')); $$('.ig', d).forEach(x => { const [b, t] = x.children[0].children; x.replaceWith('∫ from ' + t.textContent + ' to ' + b.textContent + ' of '); }); $$('.fr', d).reverse().forEach(x => x.replaceWith('(' + x.children[0].textContent + ')/(' + x.children[1].textContent + ')')); $$('.rt', d).forEach(x => x.replaceWith('√(' + x.textContent.replace('√', '') + ')'));
    $$('sup', d).forEach(x => x.replaceWith('^' + (x.textContent.length > 1 ? '(' + x.textContent + ')' : x.textContent))); $$('.cf sub', d).forEach(x => x.replaceWith(x.textContent)); $$('sub', d).forEach(x => x.replaceWith('_' + x.textContent)); return d.textContent.replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim();
  };
  const pips = r => `<span class="pips" role="img" aria-label="${r.done ? 'Cleared' : MO.g(r.p) + ' of 3 points'}">${[0, 1, 2].map(i => `<i style="--f:${Math.max(0, Math.min(1, (r.done ? 3 : r.p) - i)) * 100}%"></i>`).join('')}</span>`;
  ui.pips = pips;
  // four arcs, one for each stage
  ui.ring = function (st, size, label) {
    const r = 42, seg = (a, f, c, w) => { if (f <= 0) return ''; const s = a + 5, e = s + 80 * f, p = d => (50 + r * MO.cos(d - 90)).toFixed(2) + ' ' + (50 + r * MO.sin(d - 90)).toFixed(2); return `<path d="M${p(s)}A${r} ${r} 0 0 1 ${p(e)}" stroke="${c}" stroke-width="${w}"/>`; };
    const v = [st.flip, st.think, st.practice, st.notes]; return `<svg class="ring" viewBox="0 0 100 100" width="${size}" height="${size}" fill="none" stroke-linecap="round" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${v.map((f, i) => seg(i * 90, 1, 'var(--line)', 9) + seg(i * 90, f, 'var(--uc)', 9)).join('')}${v.every(x => x >= 1) ? '<path d="M34 51l11 11 21-23" stroke="var(--uc)" stroke-width="9"/>' : ''}</svg>`;
  };
  const uc = unitId => `--uc:var(--${MO.units.find(u => u.id === unitId).color})`, unitOf = t => MO.units.find(u => u.id === t.unit);
  // which half of the course is showing
  const subject = MO.subject = () => (db.data.opt.subject === 'math' ? 'math' : 'science'), SUBJECT = { science: { name: 'Science', word: 'science', first: 'velocity', start: 'Start with motion', range: 'from units and motion to gases' }, math: { name: 'Math', word: 'math', first: 'expressions', start: 'Start with algebra', range: 'from algebra to calculus' } }, other = () => (subject() === 'math' ? 'science' : 'math');
  const topicsOf = s => MO.unitsOf(s).flatMap(u => u.topics), markSubject = () => $$('.subj [data-subj]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.subj === subject())));
  const levelsDone = t => t.slices.filter(s => db.level(t.id, s.id).done).length;
  const steps = p => `<ol class="steps">${p.sol.map(s => `<li>${T(s)}</li>`).join('')}</ol>`;
  ui.worked = p => `<div class="q">${T(p.q)}</div>${p.fig || ''}${steps(p)}<p class="ans"><b>Answer:</b> ${MO.sayKey(p)}</p>`;

  /* ---------- one problem ---------- */
  ui.problem = function (host, o) {
    const p = o.p; let tries = 2, hints = 0, over = false, resp = null;
    host.innerHTML = `<article class="card problem"><div class="q" tabindex="-1">${T(p.q)}</div>${p.fig || ''}<form novalidate><div class="answers"></div>
      <div class="say" role="status" aria-live="polite" hidden></div><div class="row act"><button class="btn primary big" type="submit">Check</button><button type="button" class="btn" data-a="hint">Hint</button>${o.noExample ? '' : '<button type="button" class="btn quiet" data-a="example">See one like it</button>'}</div></form>
      <ol class="hints" hidden></ol><div class="example" hidden></div><div class="after" hidden></div></article>`;
    const el = host.firstElementChild, say = $('.say', el), box = MO.answers($('.answers', el), p, { fillUnits: db.data.opt.fillUnits }), btn = $('[type="submit"]', el);
    const tell = (kind, html) => { say.className = 'say ' + kind; say.innerHTML = html; say.hidden = false; };
    const finish = outcome => {
      over = true; box.lock(); $('.act', el).hidden = true; const rec = db.record(p, outcome), a = $('.after', el);
      a.innerHTML = `${outcome === 1 ? `<details class="sol"><summary>See the worked solution</summary>${steps(p)}</details>` : `<div class="sol open"><h3>Worked solution</h3>${steps(p)}<p class="ans"><b>Answer:</b> ${MO.sayKey(p)}</p></div>`}<div class="flowbar"></div>
        <div class="row"><button type="button" class="btn primary big" data-a="next">${o.nextLabel || 'Next problem'}</button><button type="button" class="btn" data-a="flag" aria-pressed="${db.flagged(p)}">Flag for my tutor</button>${outcome ? '<button type="button" class="btn quiet" data-a="pin">Save to my notes</button>' : ''}</div>`;
      a.hidden = false; if (o.onDone) o.onDone(outcome, rec, $('.flowbar', a)); $('[data-a="next"]', a).focus({ preventScroll: true });
      if (a.getBoundingClientRect().bottom > root.innerHeight) a.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };
    $('form', el).addEventListener('submit', e => {
      e.preventDefault(); if (over) return; resp = box.get(); const r = MO.check(p, resp, { fillUnits: db.data.opt.fillUnits }); box.mark(r);
      if (r.state === 'nudge') { tell('nudge', T(r.say)); return; }
      if (r.state === 'right') { tell('right', `<b>${tries === 2 ? ['Right.', 'Yes.', 'That’s it.'][p.seed % 3] : 'Right, on the second try.'}</b> ${T(r.say || '')}`); finish(tries === 2 ? 1 : 2); return; }
      tries--; if (r.tag || !tries) db.slip(p, resp, r.tag);
      const why = r.say ? T(r.say) : hints ? 'Look at the hint again. Which quantity haven’t you used?' : 'Reread the question and check each number you used.';
      if (tries) tell('wrong', `<b>Not yet.</b> ${why} <span class="left">You have one more try.</span>`); else { tell('wrong', `<b>Not this time.</b> ${why}`); finish(0); }
    });
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
      if (a === 'hint') { const l = $('.hints', el); l.hidden = false; l.insertAdjacentHTML('beforeend', `<li>${T(p.hints[hints++])}</li>`); b.textContent = 'Another hint'; if (hints >= p.hints.length) b.disabled = true; }
      if (a === 'example') { const x = $('.example', el); if (!x.hidden) { x.hidden = true; b.textContent = 'See one like it'; return; } if (!x.innerHTML) { let q, k = 0; do q = MO.make(p.topic, p.level, p.seed + 7919 * ++k); while (q.q === p.q && JSON.stringify(MO.key(q)) === JSON.stringify(MO.key(p)) && k < 6); x.innerHTML = `<h3>A different problem, worked out</h3>${ui.worked(q)}`; } x.hidden = false; b.textContent = 'Hide the example'; }
      if (a === 'flag') { const on = db.flag(p, resp, ''); b.setAttribute('aria-pressed', on); ui.toast(on ? 'Flagged. It will be in your tutor brief.' : 'Flag removed'); }
      if (a === 'pin') { const t = db.edit(p.topic); t.pin = { l: p.level, s: p.seed, mine: true }; db.save(); b.textContent = 'Saved to your notes'; b.disabled = true; }
      if (a === 'next') o.next();
    });
    if (o.focus) box.focus(); return el;
  };
  const recent = []; // questions shown lately, so the same one doesn't come straight back
  ui.fresh = function (topic, level) { let p, k = 0; const id = x => x.topic + x.level + x.q + JSON.stringify(x.a.map(a => a.v || a.l || '')); do p = MO.make(topic, level, MO.seed()); while (recent.includes(id(p)) && k++ < 12); recent.push(id(p)); if (recent.length > 8) recent.shift(); return p; };

  /* ---------- the course map ---------- */
  function heroArc(host, math) {
    const S = 13, big = { 1: 0, 4: 1, 8: 2, 11: 3 }, base = 360, x0 = 40; let ang = 56;
    const draw = () => {
      const R = 640, H = R * MO.tan(ang) / 4, k = H > 322 ? 322 / H : 1, at = i => { const u = i / (S - 1); return [x0 + (R + 20) * u, base - 4 * H * k * u * (1 - u)]; }, U = (R + 20) / 8, a = Math.round(4 * H * k / U / 64 * 100) / 100;
      let s = '';
      if (math) { for (let i = 0; i <= 8; i++) s += `<path d="M${x0 + i * U} 0V${base}" class="h-grid"/>`; for (let i = 1; i <= 4; i++) s += `<path d="M10 ${base - i * U}H730" class="h-grid"/>`; s += `<path d="M10 ${base}H730M${x0} ${base + 20}V0" class="h-line"/><path d="M${Array.from({ length: 49 }, (_, i) => at(i / 4).map(v => v.toFixed(1)).join(' ')).join('L')}" class="h-curve"/><text x="${x0 + 330}" y="${base - 36}" text-anchor="middle" class="h-eq">y = −${a.toFixed(2)}x² + ${(8 * a).toFixed(2)}x</text>`; }
      else { s = `<path d="M10 ${base + 14}H730" class="h-line"/>`; for (let x = 24; x < 730; x += 22) s += `<path d="M${x} ${base + 18}l-9 11" class="h-hatch"/>`; }
      for (let i = 0; i < S; i++) { const [x, y] = at(i), b = big[i]; if (b == null) { if (!math) s += `<circle cx="${x}" cy="${y}" r="7" class="h-dot" style="opacity:${0.35 + 0.5 * i / S}"/>`; continue; } const n = MO.STAGES[b], left = b === 1 || (b === 0 && !math); s += `<circle cx="${x}" cy="${y}" r="17" class="h-ball"/><text x="${x}" y="${y + 6}" class="h-num">${b + 1}</text><text x="${x + (left ? -28 : 28)}" y="${y + (b === 1 || b === 2 ? -8 : 7)}" text-anchor="${left ? 'end' : 'start'}" class="h-name">${n[1]}</text>`; }
      host.innerHTML = `<svg viewBox="-70 -8 890 402" role="img" aria-label="${math ? 'A parabola on a grid. Four of its points' : 'A ball photographed along its path. Four of the pictures'} are labeled Flip, Think, Practice and Notes: the four stages of every topic.">${s}</svg>`;
    };
    draw(); let held = false; const go = e => { const r = host.getBoundingClientRect(); ang = Math.max(36, Math.min(60, 60 - (e.clientY - r.top) / r.height * 26)); draw(); };
    host.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') return; held = true; host.setPointerCapture(e.pointerId); go(e); }); host.addEventListener('pointermove', e => { if (held) go(e); }); host.addEventListener('pointerup', () => { held = false; });
  }
  const station = t => { const st = db.stages(t.id), n = levelsDone(t); return `<li><a class="station" href="#t-${t.id}">${ui.ring(st, 58)}<span class="st-text"><b>${t.name}</b><span>${t.sub}</span><em>${n ? `${n} of ${t.slices.length} levels cleared` : st.flip || st.think ? 'Started' : MO.plural(t.slices.length, 'level')}</em></span></a></li>`; };
  function setRow(s, i) { const n = s.i.filter(([t, l]) => db.level(t, MO.byId[t].slices[l].id).done).length; return `<li><a href="#set-${i + 1}"><b>${esc(s.n || 'Assignment')}</b><span>${s.b ? 'from ' + esc(s.b) + ', ' : ''}${n} of ${s.i.length} levels cleared</span></a></li>`; }
  function home() {
    const sub = subject(), S = SUBJECT[sub], O = SUBJECT[other()], all = topicsOf(sub), was = db.data.lastOf[sub] || (db.data.last && MO.byId[db.data.last.t] && MO.subjectOf(db.data.last.t) === sub ? db.data.last : null), last = was && MO.byId[was.t], touched = db.touched(), mine = touched.filter(t => MO.subjectOf(t.id) === sub), week = db.week(), max = Math.max(4, ...week.map(w => w[1])), cleared = all.reduce((a, t) => a + levelsDone(t), 0), total = all.reduce((a, t) => a + t.slices.length, 0);
    app.innerHTML = `<section class="hero${sub === 'math' ? ' math' : ''}"><div class="wrap hero-in"><div><h1 tabindex="-1">${S.name} you figure out before you’re told</h1><p>Every topic goes the same way. Play with it, argue about it at a whiteboard, practice until it sticks, and leave with notes that you or your tutor can really use.</p>
      <div class="row"><a class="btn big hero-go" href="${last ? `#t-${last.id}-${was.s}` : '#t-' + S.first}">${last ? `Go on with ${last.name}` : S.start}</a><a class="btn big ghost" href="#course">See all ${all.length} topics</a></div></div><div class="hero-arc"></div></div></section>
      <div class="wrap"><dl class="how">${[['Flip', 'A simulation comes first, with things to try. Then three short ideas, each with a quick check.'], ['Think', 'One rich problem for a group of three. Hints are questions, never steps.'], ['Practice', 'Short levels that change one thing at a time. A wrong answer tells you what probably went wrong.'], ['Notes', 'You fill in the notes afterward, in your own words. They go into a one-page brief for your tutor.']].map(([a, b], i) => `<div><dt><span>${i + 1}</span>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
      ${touched.length ? `<section class="now"><div><h2>Your week</h2><ol class="week">${week.map(([t, n]) => `<li><i style="--s:${n ? 0.35 + 0.65 * Math.min(1, n / max) : 0}"></i><span>${new Date(t).toLocaleDateString('en-US', { weekday: 'short' })}</span><b>${n || ''}</b></li>`).join('')}</ol></div><dl class="tally"><div><dt>${S.name} levels cleared</dt><dd>${cleared}<small> of ${total}</small></dd></div><div><dt>${S.name} topics started</dt><dd>${mine.length}<small> of ${all.length}</small></dd></div><div><dt>Problems this week</dt><dd>${week.reduce((a, w) => a + w[1], 0)}</dd></div></dl></section>` : ''}
      ${db.data.sets.length ? `<section class="sets"><h2>Assignments</h2><ul>${db.data.sets.map(setRow).join('')}</ul></section>` : ''}
      <section class="map" id="course"><h2>The ${S.word} course</h2><p class="dim">Start anywhere. Each ring has four parts, one for each stage, and fills in as you go.</p>${MO.unitsOf(sub).map(u => `<section class="track" style="${uc(u.id)}"><h3>${u.name}</h3><p>${u.blurb}</p><ol>${u.topics.map(station).join('')}</ol></section>`).join('')}<div class="other"><p>There is a ${O.word} course too: ${topicsOf(other()).length} topics, ${O.range}.</p><button type="button" class="btn" data-subj="${other()}">Switch to ${O.word}</button></div></section></div>`;
    heroArc($('.hero-arc'), sub === 'math');
  }

  /* ---------- a topic ---------- */
  function topicPage(id, stage, level) {
    const t = MO.byId[id], st = db.stages(id), order = MO.STAGES.map(s => s[0]); if (!stage) stage = order.find(k => st[k] < 1) || 'notes';
    const u = unitOf(t); db.data.last = db.data.lastOf[u.subject] = { t: id, s: stage }; db.data.opt.subject = u.subject; db.save(); const row = topicsOf(u.subject), next = row[row.indexOf(t) + 1];
    app.innerHTML = `<div class="topic" style="${uc(t.unit)}"><header class="t-head"><div class="wrap"><p class="crumb"><a href="#course">${u.name}</a></p><h1 tabindex="-1">${t.name}</h1><p class="t-sub">${t.sub}</p>
      <nav class="stages" aria-label="Stages of this topic"><ol>${MO.STAGES.map(([k, n, d], i) => `<li class="${k === stage ? 'on' : ''}${st[k] >= 1 ? ' done' : ''}"><a href="#t-${id}-${k}"${k === stage ? ' aria-current="step"' : ''}><span class="s-dot" style="--f:${st[k] * 100}%"><i>${st[k] >= 1 ? '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9"/></svg><span class="sr">Done</span>' : i + 1}</i></span><span class="s-text"><b>${n}</b><small>${d}</small></span></a></li>`).join('')}</ol></nav></div></header>
      <div class="wrap stage" data-stage="${stage}"></div>${stage === 'notes' && next ? `<p class="wrap onward"><a class="btn" href="#t-${next.id}">Next topic: ${next.name}</a></p>` : ''}</div>`;
    const host = $('.stage'); ({ flip, think, practice, notes })[stage](host, t, level);
  }
  const refreshStages = id => { const st = db.stages(id); MO.STAGES.forEach(([k], i) => { const li = $$('.stages li')[i]; if (!li) return; const was = li.classList.contains('done'), now = st[k] >= 1; $('.s-dot', li).style.setProperty('--f', st[k] * 100 + '%'); if (was !== now) { li.classList.toggle('done', now); $('i', li).innerHTML = now ? '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9"/></svg><span class="sr">Done</span>' : i + 1; } }); };

  function flip(host, t) {
    const s = db.topic(t.id);
    host.innerHTML = `<section><h2>Play with it first</h2><p class="lead">${MO.sims[MO.simFor(t.lab)].step ? 'Guess before you press Play.' : 'Guess what will happen before you move something.'} There’s nothing to get wrong here.</p><div class="sim-host"></div></section>
      <section class="nw"><div><label for="nw-n">I notice…</label><textarea id="nw-n" class="area" rows="3" maxlength="600" data-k="notice" placeholder="Something the simulation did">${esc(s.notice)}</textarea></div><div><label for="nw-w">I wonder…</label><textarea id="nw-w" class="area" rows="3" maxlength="600" data-k="wonder" placeholder="A question to bring to class">${esc(s.wonder)}</textarea></div></section>
      <section class="frames"><h2>Three ideas</h2><p class="lead">Read one, answer its question, and the next one opens.</p><ol></ol></section><div class="row onward-row"><a class="btn primary big" href="#t-${t.id}-think">Take it to the whiteboard</a></div>`;
    const sim = MO.mountSim($('.sim-host', host), MO.simFor(t.lab), { done: s.sim, onGoal: i => { const e = db.edit(t.id); e.sim[i] = 1; db.save(); } }); cleanup.push(() => sim.destroy());
    host.addEventListener('input', e => { const k = e.target.dataset.k; if (k === 'notice' || k === 'wonder') db.edit(t.id)[k] = e.target.value; });
    const list = $('.frames ol', host);
    const order = t.flip.map((f, i) => MO.rng(MO.hash(t.id + i)).shuffle(f.c.o.map((_, k) => k)));
    const frame = i => {
      const f = t.flip[i], done = db.topic(t.id).flip, ok = done[i]; if (i && !done[i - 1] && !ok) return `<li class="frame shut"><h3>${f.h}</h3></li>`;
      return `<li class="frame" data-i="${i}"><h3>${f.h}</h3><p>${T(f.p)}</p><fieldset class="mc check"><legend>${T(f.c.q)}</legend>${order[i].map(k => { const on = ok && f.c.o[k][1]; return `<label class="${on ? 'yes' : ''}"><input type="radio" name="f${i}" value="${k}"${on ? ' checked' : ''}><span>${T(f.c.o[k][0])}</span></label>`; }).join('')}</fieldset><p class="reply${ok ? ' yes' : ''}" role="status">${ok ? T(f.c.o.find(x => x[1])[2]) : ''}</p></li>`;
    };
    list.innerHTML = t.flip.map((_, i) => frame(i)).join('');
    list.addEventListener('change', e => {
      const li = e.target.closest('.frame'), i = +li.dataset.i, x = t.flip[i].c.o[+e.target.value], say = $('.reply', li), kind = x[1] ? 'yes' : 'no';
      $$('label', li).forEach(l => l.classList.remove('no', 'yes')); e.target.closest('label').classList.add(kind); say.innerHTML = T(x[2]); say.className = 'reply ' + kind;
      if (!x[1] || db.topic(t.id).flip[i]) return;
      db.edit(t.id).flip[i] = 1; refreshStages(t.id); const nx = list.children[i + 1]; if (nx && nx.classList.contains('shut')) nx.outerHTML = frame(i + 1);
    });
  }

  function think(host, t) {
    const th = t.think, s = db.topic(t.id);
    host.innerHTML = `<section class="task"><h2>${th.name}</h2><div class="task-q">${T(th.task)}</div><p class="group-tip"><b>In a group:</b> three people, one marker. Whoever holds the marker writes only what the others say. <b>On your own:</b> talk out loud, or use the board below.</p></section>
      <div class="board-host"></div>
      <section class="keep"><h3>Stuck?</h3><p>These are questions, not answers. Take one, and go back to the board.</p><ol class="hints"></ol><button type="button" class="btn" data-a="keep"></button></section>
      ${th.a ? '<section class="try"><h3>Check a number</h3><p>Check as often as you like. Nothing is scored here.</p><form novalidate><div class="answers"></div><div class="say" role="status" aria-live="polite" hidden></div><div class="row"><button class="btn primary" type="submit">Check</button></div></form></section>' : ''}
      <section class="more"><h3>Done early? Keep going.</h3><ol class="hints"></ol><button type="button" class="btn" data-a="more"></button></section>
      <section class="wrapup"><h3>Pull it together</h3><p>Before you open this, make sure everyone in the group could explain your board.</p><button type="button" class="btn" data-a="wrap">Compare with one way to do it</button><div class="wrap-text" hidden>${T(th.wrap)}</div></section>
      <div class="row onward-row"><a class="btn primary big" href="#t-${t.id}-practice">Go to practice</a></div>`;
    const board = MO.board($('.board-host', host), db.board(t.id), b => { if (!db.saveBoard(t.id, b)) ui.toast('This browser won’t save the board'); }); cleanup.push(() => board.destroy());
    const reveal = (k, list, box, words) => { const n = Math.min(list.length, db.topic(t.id).think[k] || 0); $('ol', box).innerHTML = list.slice(0, n).map(x => `<li>${T(x)}</li>`).join(''); const b = $('button', box); b.textContent = n >= list.length ? 'That’s all of them' : words[n ? 1 : 0]; b.disabled = n >= list.length; };
    const draw = () => { reveal('keep', th.keep, $('.keep', host), ['Give me a question', 'Another question']); reveal('more', th.more, $('.more', host), ['Give me an extension', 'Another one']); }; draw();
    const done = () => { const e = db.edit(t.id); if (!e.think.done) { e.think = Object.assign({}, e.think, { done: Date.now() }); db.save(); refreshStages(t.id); } };
    host.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; if (a === 'keep' || a === 'more') { const x = db.edit(t.id); x.think = Object.assign({}, x.think, { [a]: (x.think[a] || 0) + 1 }); db.save(); draw(); } if (a === 'wrap') { $('.wrap-text', host).hidden = false; b.hidden = true; done(); } });
    if (s.think.done) { $('.wrap-text', host).hidden = false; $('[data-a="wrap"]', host).hidden = true; }
    if (th.a) { const p = { a: [].concat(th.a), traps: [] }, box = MO.answers($('.try .answers', host), p), say = $('.try .say', host); $('.try form', host).addEventListener('submit', e => { e.preventDefault(); const r = MO.check(p, box.get()); box.mark(r); say.hidden = false; say.className = 'say ' + (r.state === 'right' ? 'right' : r.state === 'nudge' ? 'nudge' : 'wrong'); say.innerHTML = r.state === 'right' ? '<b>That matches.</b> Can everyone in the group say why?' : r.state === 'nudge' ? T(r.say) : `<b>Not yet.</b> ${T(r.say || 'Which step are you least sure of? Start there.')}`; if (r.state === 'right') done(); }); }
  }

  function practice(host, t, level) {
    let lv = level != null && t.slices[level] ? level : Math.max(0, t.slices.findIndex(s => !db.level(t.id, s.id).done)); if (t.slices.every(s => db.level(t.id, s.id).done) && level == null) lv = t.slices.length - 1;
    host.innerHTML = `<div class="prac"><div class="ladder"><h2>Levels</h2><ol></ol><p class="dim small">Three points clears a level: 1 for a first try, ½ for a second. A miss takes away ½. Hints are free.</p><p class="small"><button type="button" class="link" data-ref>Open the reference sheet</button></p></div><div class="prob-host"></div></div>`;
    const ph = $('.prob-host', host), ladder = () => { $('.ladder ol', host).innerHTML = t.slices.map((s, i) => { const r = db.level(t.id, s.id); return `<li><button type="button" data-l="${i}" class="${i === lv ? 'on' : ''}"${i === lv ? ' aria-current="true"' : ''}><span class="l-n">${i + 1}</span><span class="l-t"><b>${s.name}</b>${pips(r)}</span></button></li>`; }).join(''); const on = $('.ladder .on', host); if (on && root.innerWidth < 860) on.parentElement.parentElement.scrollLeft = on.parentElement.offsetLeft - 20; };
    const show = focus => { ladder(); const s = t.slices[lv], p = ui.fresh(t.id, lv); ui.problem(ph, { p, focus, next: () => { show(true); up(); }, onDone(outcome, rec, bar) {
      ladder(); refreshStages(t.id); const nx = t.slices[lv + 1], first = rec.done && rec.gain > 0, flow = MO.flow(rec); let h = '';
      if (first) h = `<div class="flow good"><p><b>Level cleared.</b> You can ${s.can}.</p>${nx ? `<button type="button" class="btn primary" data-go="${lv + 1}">Next level: ${nx.name}</button>` : `<a class="btn primary" href="#t-${t.id}-notes">Write it down while it’s fresh</a>`}</div>`;
      else if (flow === 'stuck' && !outcome) h = `<div class="flow"><p>Two misses close together usually means the step was too big.</p>${lv ? `<button type="button" class="btn" data-go="${lv - 1}">Back to ${t.slices[lv - 1].name}</button>` : ''}<a class="btn" href="#t-${t.id}-flip">Play with the simulation</a></div>`;
      else if (flow === 'flying' && nx && !db.level(t.id, nx.id).done) h = `<div class="flow good"><p>Three first tries in a row. You’re ready for something harder.</p><button type="button" class="btn" data-go="${lv + 1}">Next level: ${nx.name}</button></div>`;
      bar.innerHTML = h; } }); $('.problem', ph).insertAdjacentHTML('afterbegin', `<p class="p-head">Level ${lv + 1}: ${s.name}</p>`); };
    const up = () => { const y = ph.getBoundingClientRect().top + root.scrollY - 70; if (root.scrollY > y) root.scrollTo({ top: y }); };
    host.addEventListener('click', e => { const b = e.target.closest('[data-l],[data-go]'); if (!b) return; lv = +(b.dataset.l || b.dataset.go); show(!!b.dataset.go); if (b.dataset.go) up(); }); show(false);
  }

  /* ---------- guided notes ---------- */
  function notes(host, t) {
    const s = db.topic(t.id), slips = {}; db.data.slips.filter(x => x.t === t.id && x.g).forEach(x => { slips[x.g] = (slips[x.g] || 0) + 1; }); const watch = Object.keys(slips).sort((a, b) => slips[b] - slips[a]).slice(0, 4), all = MO.blanksOf(t), board = db.board(t.id), pin = s.pin && t.slices[s.pin.l] ? MO.make(t.id, s.pin.l, s.pin.s) : null; let k = 0;
    const cloze = x => T(x.replace(/\[\[(.+?)\]\]/g, (_, w) => { const i = k++, len = Math.max(4, Math.min(16, w.split('|')[0].length + 2)); return `<span class="bl" data-i="${i}"><input type="text" style="width:${len}ch" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Blank ${i + 1}"></span>`; }));
    host.innerHTML = `<div class="n-bar"><p>Fill this in <b>after</b> you’ve practiced, without looking back. Then keep it.</p><div class="row"><button type="button" class="btn" data-a="quiz">Quiz me again</button><button type="button" class="btn" data-a="copy">Copy as text</button>${MO.framed ? '' : '<button type="button" class="btn" data-a="print">Print</button>'}<a class="btn" href="#tutor">Make a tutor brief</a></div></div>
      <div class="sheet4"><section class="n1"><h2>The main ideas</h2><ul>${t.notes.big.map(x => `<li>${cloze(x)}</li>`).join('')}</ul>${t.notes.eqs.length ? `<div class="n-eqs">${t.notes.eqs.map(e => `<div><span class="eqn">${MO.eq(e.e)}</span>${e.of.length ? `<dl>${e.of.map(([a, b, c]) => `<div><dt><span class="m">${MO.eq(a)}</span></dt><dd>${b}${c ? `, <span class="u">${MO.pu(c)}</span>` : ''}</dd></div>`).join('')}</dl>` : ''}</div>`).join('')}</div>` : ''}<h3>How to go about it</h3><ul>${t.notes.steps.map(x => `<li>${cloze(x)}</li>`).join('')}</ul></section>
      <section class="n2"><h2>A problem I solved</h2>${pin ? `<p class="dim small">Level ${pin.level + 1}: ${pin.slice.name}</p>${ui.worked(pin)}` : `<p class="dim">Solve a problem in Practice and it shows up here, worked out. Press “Save to my notes” to choose a different one.</p><a class="btn" href="#t-${t.id}-practice">Go to practice</a>`}</section>
      <section class="n3"><h2><label for="n-own">A problem I made up</label></h2><textarea id="n-own" class="area" rows="4" maxlength="700" data-k="own" placeholder="Write one that would be fair on a quiz">${esc(s.own)}</textarea><label class="lab" for="n-ans">How to solve it</label><textarea id="n-ans" class="area" rows="4" maxlength="700" data-k="ownAns">${esc(s.ownAns)}</textarea></section>
      <section class="n4"><h2><label for="n-fut">To my future, forgetful self</label></h2><textarea id="n-fut" class="area" rows="4" maxlength="700" data-k="future" placeholder="What will you wish you had written down?">${esc(s.future)}</textarea>${watch.length ? `<h3>Slips I’ve made here</h3><ul class="watch">${watch.map(g => `<li>${MO.tags[g][0]}${slips[g] > 1 ? ` <span class="dim">(${slips[g]} times)</span>` : ''}</li>`).join('')}</ul>` : ''}</section></div>
      <section class="n-extra"><div><label class="lab" for="n-ask">Questions for my teacher or tutor</label><textarea id="n-ask" class="area" rows="3" maxlength="700" data-k="ask">${esc(s.ask)}</textarea></div><fieldset class="pick"><legend>How sure do I feel about this topic?</legend><div class="seg">${['Lost', 'Shaky', 'Getting it', 'Could teach it'].map((x, i) => `<label><input type="radio" name="conf" value="${i + 1}"${s.conf === i + 1 ? ' checked' : ''}><span>${x}</span></label>`).join('')}</div></fieldset></section>
      ${board ? `<section class="n-board"><h2>Our board</h2>${MO.boardSVG(board)}</section>` : ''}${s.notice || s.wonder ? `<section class="n-nw">${s.notice ? `<p><b>I noticed:</b> ${esc(s.notice)}</p>` : ''}${s.wonder ? `<p><b>I wondered:</b> ${esc(s.wonder)}</p>` : ''}</section>` : ''}`;
    const set = (el, ok, text) => { const i = $('input', el); el.className = 'bl' + (ok ? ' yes' : ''); if (ok) i.value = text; i.readOnly = ok; };
    $$('.bl', host).forEach(el => { const v = s.blanks[el.dataset.i]; if (v === true) set(el, true, all[el.dataset.i][0]); else if (typeof v === 'string') $('input', el).value = v; });
    const judge = (el, final) => { const i = +el.dataset.i, inp = $('input', el), v = inp.value, ok = MO.blankRight(all[i], v); if (inp.readOnly) return; if (ok) { db.edit(t.id).blanks[i] = true; set(el, true, v.trim()); refreshStages(t.id); const nx = $$('.bl:not(.yes) input', host)[0]; if (final && nx) nx.focus(); } else { el.classList.toggle('no', !!v.trim()); if (final && v.trim() && !$('.show', el)) el.insertAdjacentHTML('beforeend', '<button type="button" class="link show">show</button>'); } };
    host.addEventListener('change', e => { const el = e.target.closest('.bl'); if (el) judge(el, true); if (e.target.name === 'conf') { db.edit(t.id).conf = +e.target.value; db.save(); } });
    host.addEventListener('input', e => { const f = e.target.dataset.k; if (f) db.edit(t.id)[f] = e.target.value; const el = e.target.closest('.bl'); if (el) { el.classList.remove('no'); const s0 = $('.show', el); if (s0) s0.remove(); } });
    host.addEventListener('keydown', e => { const el = e.target.closest('.bl'); if (el && e.key === 'Enter') judge(el, true); });
    host.addEventListener('click', e => { const sh = e.target.closest('.show'); if (sh) { const el = sh.parentElement, i = +el.dataset.i; sh.remove(); db.edit(t.id).blanks[i] = true; set(el, true, all[i][0]); el.classList.add('told'); refreshStages(t.id); return; } const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'quiz') { db.edit(t.id).blanks = {}; $$('.bl', host).forEach(el => { set(el, false); $('input', el).value = ''; }); refreshStages(t.id); $('.bl input', host).focus(); } if (b.dataset.a === 'copy') ui.copy(notesText(t), 'Notes'); if (b.dataset.a === 'print') root.print(); });
  }
  function notesText(t) {
    const s = db.topic(t.id), full = x => ui.plain(T(x.replace(/\[\[(.+?)\]\]/g, (_, w) => w.split('|')[0]))), pin = s.pin && t.slices[s.pin.l] ? MO.make(t.id, s.pin.l, s.pin.s) : null, out = [t.name.toUpperCase(), '', 'MAIN IDEAS']; t.notes.big.forEach(x => out.push('- ' + full(x))); t.notes.eqs.forEach(e => out.push('  ' + ui.plain(MO.eq(e.e)) + (e.of.length ? '   (' + e.of.map(([a, b, c]) => ui.plain(MO.eq(a)) + ' = ' + b + (c ? ', ' + MO.pu(c) : '')).join('; ') + ')' : ''))); out.push('', 'HOW TO GO ABOUT IT'); t.notes.steps.forEach(x => out.push('- ' + full(x)));
    if (pin) out.push('', 'A PROBLEM I SOLVED', ui.plain(T(pin.q)), ...pin.sol.map((x, i) => `${i + 1}. ` + ui.plain(T(x))), 'Answer: ' + ui.plain(MO.sayKey(pin))); if (s.own) out.push('', 'A PROBLEM I MADE UP', s.own, s.ownAns); if (s.future) out.push('', 'TO MY FUTURE, FORGETFUL SELF', s.future); if (s.ask) out.push('', 'QUESTIONS', s.ask); return out.join('\n');
  }

  /* ---------- mixed review ---------- */
  function review() {
    const pool = [], S = SUBJECT[subject()]; topicsOf(subject()).forEach(t => t.slices.forEach((s, l) => { const r = db.level(t.id, s.id); if (r.n && (r.done || r.p >= 1)) { const slips = db.data.slips.filter(x => x.t === t.id && x.l === l && x.g).length, age = (Date.now() - r.at) / 864e5; pool.push({ t: t.id, l, w: 1 + Math.min(6, age) + Math.min(4, slips) + (/0/.test(r.last) ? 2 : 0) }); } }));
    const head = '<div class="page-head"><h1 tabindex="-1">Mixed review</h1><p>Problems from different ' + S.word + ' topics, shuffled. Working out what kind of problem it is counts as half the practice.</p></div>';
    if (new Set(pool.map(x => x.t)).size < 2) { app.innerHTML = `<div class="wrap page">${head}<div class="empty"><p>Review opens once you’ve worked in <b>two ${S.word} topics</b>. ${pool.length ? 'You have one so far.' : ''}</p><a class="btn primary" href="#course">Choose a topic</a></div></div>`; return; }
    const N = Math.min(8, Math.max(5, pool.length * 2)), res = []; let last = '';
    app.innerHTML = `<div class="wrap page">${head}<ol class="run" aria-label="Your progress">${Array.from({ length: N }, () => '<li></li>').join('')}</ol><div class="prob-host"></div></div>`; const ph = $('.prob-host'), marks = $$('.run li');
    const pick = () => { const c = pool.filter(x => x.t !== last), sum = c.reduce((a, x) => a + x.w, 0); let r = Math.random() * sum; const x = c.find(y => (r -= y.w) <= 0) || c[0]; x.w = Math.max(0.3, x.w * 0.35); last = x.t; return x; };
    const go = () => { if (res.length >= N) { end(); return; } const x = pick(), p = ui.fresh(x.t, x.l); marks[res.length].className = 'now'; ui.problem(ph, { p, focus: res.length > 0, nextLabel: res.length === N - 1 ? 'See how it went' : 'Next problem', next: () => { go(); root.scrollTo({ top: 0 }); }, onDone(o, rec, bar) { marks[res.length].className = o === 1 ? 'yes' : o ? 'half' : 'no'; res.push([p, o]); bar.innerHTML = `<p class="dim">This was <a href="#t-${p.topic}-practice-${p.level + 1}">${MO.byId[p.topic].name}: ${p.slice.name}</a>.</p>`; } }); };
    const end = () => { const good = res.filter(r => r[1] === 1).length, miss = res.filter(r => r[1] !== 1); ph.innerHTML = `<div class="card"><h2 tabindex="-1">${good} of ${N} on the first try</h2>${miss.length ? `<p>Worth another look:</p><ul class="plain">${miss.map(([p]) => `<li><a href="#t-${p.topic}-practice-${p.level + 1}">${MO.byId[p.topic].name}: ${p.slice.name}</a></li>`).join('')}</ul>` : '<p>Nothing to fix. Try again in a few days, when it’s harder to remember.</p>'}<div class="row"><button type="button" class="btn primary" data-again>Another round</button><a class="btn" href="#course">Back to the course</a></div></div>`; $('[data-again]').addEventListener('click', review); $('h2', ph).focus({ preventScroll: true }); }; go();
  }

  /* ---------- reference sheet and settings ---------- */
  const slot = z => { const P = [[1, 1], [2, 18]]; for (let i = 3; i <= 10; i++) P.push([i, i < 5 ? i - 2 : i + 8]); for (let i = 11; i <= 18; i++) P.push([i, i < 13 ? i - 10 : i]); const f = P.find(x => x[0] === z); if (f) return [z <= 2 ? 1 : z <= 10 ? 2 : 3, f[1]]; if (z <= 36) return [4, z - 18]; if (z <= 54) return [5, z - 36]; if (z <= 56) return [6, z - 54]; if (z >= 72 && z <= 86) return [6, z - 68]; return [9, z - 86]; };
  ui.reference = function () {
    const table = `<div class="ptable-scroll"><div class="ptable" role="list">${MO.elements.map(e => { const [r, c] = slot(e.z); return `<div role="listitem" style="grid-row:${r};grid-column:${c}" title="${e.name}"><span>${e.z}</span><b>${e.s}</b><small>${e.m.toFixed(e.m < 10 && String(e.m).length > 4 ? 3 : 2).replace(/^(\d+\.\d\d)0$/, '$1')}</small></div>`; }).join('')}</div></div><p class="dim small">Only the elements used in these topics. Top: atomic number (protons). Bottom: atomic mass, in g/mol. Uranium sits in the row that is usually drawn below the table.</p>`;
    const math = subject() === 'math', eqs = MO.unitsOf(subject()).map(u => { const l = u.topics.flatMap(t => t.notes.eqs.filter(e => e.of.length).map(e => `<li><span class="eqn">${MO.eq(e.e)}</span><span class="dim small">${t.name}: ${e.of.map(([a, b, c]) => `<span class="m">${MO.eq(a)}</span> ${b}${c ? ' (' + MO.pu(c) + ')' : ''}`).join(', ')}</span></li>`)); return l.length ? `<h3>${u.name}</h3><ul class="eqlist">${l.join('')}</ul>` : ''; }).join('');
    const con = [['Gravity near Earth', '<i>g</i> = 9.8 m/s²'], ['Gravitational constant', '<i>G</i> = 6.67 × 10<sup>−11</sup> N·m²/kg²'], ['Coulomb’s constant', '<i>k</i> = 9.0 × 10<sup>9</sup> N·m²/C²'], ['Speed of light', '<i>c</i> = 3.0 × 10<sup>8</sup> m/s'], ['Particles in a mole', '6.02 × 10<sup>23</sup>'], ['Gas constant', '<i>R</i> = 0.0821 L·atm/(mol·K) = 8.314 J/(mol·K)'], ['Kelvin', 'K = °C + 273']], pre = [['giga, G', 9], ['mega, M', 6], ['kilo, k', 3], ['centi, c', -2], ['milli, m', -3], ['micro, µ', -6], ['nano, n', -9]];
    const fx = (n, d) => MO.eq(`frac{${n}}{${d}}`), r2 = MO.eq('frac{sqrt{2}}{2}'), r3 = MO.eq('frac{sqrt{3}}{2}'), ang = [[0, '0', '0', '1', '0'], [30, fx('π', 6), fx(1, 2), r3, MO.eq('frac{sqrt{3}}{3}')], [45, fx('π', 4), r2, r2, '1'], [60, fx('π', 3), r3, fx(1, 2), MO.eq('sqrt{3}')], [90, fx('π', 2), '1', '0', 'none'], [180, 'π', '0', '−1', '0'], [270, fx('3π', 2), '−1', '0', 'none']];
    const angles = `<table class="ref-t cols"><thead><tr><th scope="col">Degrees</th><th scope="col">Radians</th><th scope="col">sin</th><th scope="col">cos</th><th scope="col">tan</th></tr></thead><tbody>${ang.map(([d, ...v]) => `<tr><th scope="row">${d}°</th>${v.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    const row = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1)).join(', '), powers = `<h3>Squares</h3><p>${row(20, i => `${i}² = ${i * i}`)}</p><h3>Cubes</h3><p>${row(10, i => `${i}³ = ${MO.g(i ** 3)}`)}</p><h3>Powers of 2</h3><p>${row(12, i => `2${MO.sup(i)} = ${MO.g(2 ** i)}`)}</p><h3>Right triangles with whole sides</h3><p>3, 4, 5. 5, 12, 13. 8, 15, 17. 7, 24, 25. Any of these can be doubled, tripled, and so on.</p>`;
    const tabs = math ? ['Formulas', 'Angles', 'Squares and powers'] : ['Equations', 'Constants and prefixes', 'Periodic table'];
    ui.dialog(math ? 'Math reference sheet' : 'Science reference sheet', `<div class="tabs" role="group" aria-label="Sheet">${tabs.map((x, i) => `<button type="button" class="btn small" data-tab="${i}" aria-pressed="${!i}">${x}</button>`).join('')}</div><div data-p="0">${eqs}</div><div data-p="1" hidden>${math ? angles : `<table class="ref-t"><tbody>${con.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join('')}${pre.map(([a, b]) => `<tr><th scope="row">${a}</th><td>× 10<sup>${String(b).replace('-', '−')}</sup></td></tr>`).join('')}</tbody></table>`}</div><div data-p="2" hidden>${math ? powers : table}</div>`,
      d => { const show = i => { $$('[data-tab]', d).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === i))); $$('[data-p]', d).forEach(x => { x.hidden = x.dataset.p !== i; }); }; d.addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) show(b.dataset.tab); }); const m = /^#t-(.+?)-practice/.exec(root.location.hash); if (m && MO.byId[m[1]] && MO.byId[m[1]].table) show('2'); }, true);
  };
  ui.theme = () => { const v = db.data.opt.theme, h = doc.documentElement; if (v) h.dataset.theme = v; else if (h.dataset.mo) delete h.dataset.theme; h.dataset.mo = v ? '1' : ''; if (!v) delete h.dataset.mo; };
  ui.settings = function () {
    const o = db.data.opt, seg = (n, l, v) => `<div class="seg">${l.map(([k, x]) => `<label><input type="radio" name="${n}" value="${k}"${k === v ? ' checked' : ''}><span>${x}</span></label>`).join('')}</div>`;
    ui.dialog('Settings', `<div class="set"><label class="lab" for="s-name">Your name</label><input id="s-name" class="text" type="text" maxlength="40" autocomplete="off" value="${esc(db.data.name)}"><p class="dim small">Only used at the top of a tutor brief.</p>
      <fieldset class="pick"><legend>Units in science answers</legend>${seg('units', [['choose', 'I give the unit'], ['fill', 'Fill it in for me']], o.fillUnits ? 'fill' : 'choose')}</fieldset><fieldset class="pick"><legend>Colors</legend>${seg('theme', [['', 'Match my device'], ['light', 'Whiteboard'], ['dark', 'Chalkboard']], o.theme)}</fieldset>
      <h3>Your work</h3><p>Everything is saved in this browser and nowhere else. To move to another device, copy a backup and paste it there.</p><div class="row"><button type="button" class="btn" data-a="backup">Copy a backup</button><button type="button" class="btn" data-a="restore">Paste a backup</button><button type="button" class="btn danger" data-a="reset">Erase everything</button></div><div class="s-more"></div></div>`,
      d => { d.addEventListener('input', e => { if (e.target.id === 's-name') { db.data.name = e.target.value; db.save(); } if (e.target.name === 'units') { o.fillUnits = e.target.value === 'fill'; db.save(); } if (e.target.name === 'theme') { o.theme = e.target.value; db.save(); ui.theme(); } });
        d.addEventListener('click', e => { const b = e.target.closest('[data-a]'), m = $('.s-more', d); if (!b) return; const a = b.dataset.a; if (a === 'backup') ui.copy(db.backup(), 'Backup'); if (a === 'restore') { m.innerHTML = '<label class="lab" for="s-in">Paste your backup here. It replaces what is on this device.</label><textarea id="s-in" class="area" rows="4"></textarea><p class="say wrong" hidden>That isn’t a Momentum backup. Copy all of it and try again.</p><button type="button" class="btn primary" data-a="load">Use this backup</button>'; $('textarea', m).focus(); } if (a === 'load') { try { db.restore($('#s-in', d).value); ui.theme(); d.close(); route(); ui.toast('Backup restored'); } catch (x) { $('.say', m).hidden = false; } } if (a === 'reset') m.innerHTML = '<p><b>Erase all progress, notes and boards on this device?</b> This can’t be undone.</p><div class="row"><button type="button" class="btn danger" data-a="wipe">Yes, erase it all</button><button type="button" class="btn" data-a="keep">Keep it</button></div>'; if (a === 'keep') m.innerHTML = ''; if (a === 'wipe') { db.reset(); ui.theme(); d.close(); root.location.hash = '#'; route(); ui.toast('Everything erased'); } });
        d.addEventListener('close', () => { db.flush(); if (/practice|review/.test(root.location.hash)) return; if (/^#?tutor/.test(root.location.hash.slice(1))) route(); }); });
  };

  /* ---------- routes ---------- */
  let now = null;
  function route() {
    const h = decodeURIComponent(root.location.hash.slice(1)); cleanup.forEach(f => f()); cleanup = []; doc.body.classList.remove('no-scroll'); $$('dialog[open]').forEach(d => d.close());
    let m, tab = 'course', title = 'Momentum'; const ids = MO.topics.map(t => t.id).sort((a, b) => b.length - a.length), id = ids.find(x => h === 't-' + x || h.startsWith('t-' + x + '-'));
    if (id) { m = /^(flip|think|practice|notes)(?:-(\d+))?$/.exec(h.slice(id.length + 3)); topicPage(id, m && m[1], m && m[2] ? +m[2] - 1 : null); title = MO.byId[id].name; }
    else if (h === 'review') { review(); tab = h; title = 'Mixed review'; }
    else if (/^(tutor|class|set-\d+)$/.test(h) || /^(brief|set)\./.test(h)) { tab = h[0] === 't' ? 'tutor' : h[0] === 'c' ? 'class' : h[0] === 'b' ? '' : 'course'; title = MO.people(h, app, f => cleanup.push(f)) || title; }
    else home();
    markSubject(); doc.title = title === 'Momentum' ? 'Momentum: Science and Math' : title + ' · Momentum'; $$('[data-nav]').forEach(a => { if (a.dataset.nav === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const key = id ? h : h.split('.')[0], jump = h === 'course' && $('#course'); if (jump) jump.scrollIntoView(); else if (now !== null) { root.scrollTo(0, 0); const f = $('h1', app); if (f) f.focus({ preventScroll: true }); } now = key;
  }
  MO.route = route;
  // Science | Math. Pages that depend on the subject are drawn again; anywhere else, it opens that course.
  MO.switchTo = function (s, from) {
    if (s === subject()) return; db.data.opt.subject = s; db.save(); const h = root.location.hash.slice(1), low = $('.map') && $('.map').getBoundingClientRect().top < root.innerHeight * 0.5; markSubject();
    if (h === 'class') doc.dispatchEvent(new CustomEvent('mo-subject')); else if (/^(course|review|tutor)?$/.test(h)) { route(); if (low && $('#course')) $('#course').scrollIntoView(); else root.scrollTo(0, 0); } else root.location.hash = '#course';
    const b = $(`.top [data-subj="${s}"]`); if (from && b) b.focus({ preventScroll: true }); ui.toast(SUBJECT[s].name);
  };
  MO.start = function () {
    db.load(); ui.theme(); root.addEventListener('hashchange', route); root.addEventListener('pagehide', () => db.pending() && db.flush()); doc.addEventListener('visibilitychange', () => { if (doc.hidden && db.pending()) db.flush(); });
    root.addEventListener('storage', e => { if (e.key === db.key && !db.pending()) { db.load(); ui.theme(); } });
    doc.addEventListener('click', e => { const b = e.target.closest('[data-ref],[data-settings]'); if (b) { if ('ref' in b.dataset) ui.reference(); else ui.settings(); } const sj = e.target.closest('[data-subj]'); if (sj) MO.switchTo(sj.dataset.subj, true); const a = e.target.closest('a[href="#course"]'); if (a && root.location.hash === '#course') { e.preventDefault(); const c = $('#course'); if (c) c.scrollIntoView({ behavior: 'smooth' }); } });
    route();
  };
})(window);

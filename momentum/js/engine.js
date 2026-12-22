/* Momentum: the problem engine. Builds a problem from a seed, reads an answer, and says what probably went wrong.
   Pure functions only: no page, no storage. */
(function (root) {
  'use strict';
  const MO = root.MO = root.MO || {};
  MO.units = []; MO.topics = []; MO.byId = {};
  MO.unit = u => { MO.units.push(Object.assign({ subject: 'science' }, u, { topics: [] })); return u; };
  MO.SUBJECTS = [['science', 'Science'], ['math', 'Math']];
  MO.unitsOf = s => MO.units.filter(u => u.subject === s);
  MO.unitFor = id => MO.units.find(u => u.id === MO.byId[id].unit);
  MO.subjectOf = id => MO.unitFor(id).subject;
  MO.topic = t => { MO.topics.push(t); MO.byId[t.id] = t; MO.units.find(u => u.id === t.unit).topics.push(t); return t; };
  MO.CONTENT = 1; // raise when a generator changes in a way that breaks old seeds

  /* Short ways to write answers and traps in the content files */
  MO.num = (v, u, o) => Object.assign({ k: 'num', v, u: u || null }, o);
  MO.int = (v, label) => ({ k: 'num', v, u: null, tol: 0, whole: true, label });
  MO.mc = (o, x) => Object.assign({ k: 'mc', o }, x);       // o: [[text, true] | [text, false, why, tag], …]
  // a level built from a bank of idea questions
  MO.bank = list => R => { const b = R.pick(list); return { q: b.q, fig: b.fig, a: MO.mc(b.o), hints: b.h, sol: b.s }; };
  MO.trap = (v, tag, say, x) => Object.assign({ v, tag, say, i: 0 }, x);

  MO.make = function (topicId, level, seed) {
    const topic = MO.byId[topicId], slice = topic.slices[level], R = MO.rng(MO.hash(topicId + '/' + slice.id) ^ Math.imul(seed, 2654435761));
    const p = slice.gen(R);
    p.a = (Array.isArray(p.a) ? p.a : [p.a]).map(a => {
      if (a.k !== 'mc') return a;
      const o = a.o.map(x => (Array.isArray(x) ? { h: x[0], ok: x[1] === true, why: x[2], tag: x[3] } : x));
      return Object.assign({}, a, { o: a.keep ? o : R.shuffle(o) });
    });
    // "a 8 kg box" → "an 8 kg box"
    const an = x => String(x).replace(/\b([Aa]) (?=(?:8|1[18](?!\d))\S*)/g, '$1n ');
    p.q = an(p.q); p.hints = (p.hints || []).map(an); p.sol = (p.sol || []).map(an); p.traps = p.traps || [];
    return Object.assign(p, { topic: topicId, level, seed, slice });
  };

  const near = (a, b, tol) => (b === 0 ? Math.abs(a) <= Math.max(tol, 1e-9) : Math.abs(a - b) <= Math.abs(b) * tol + 1e-12 * Math.abs(b));
  const angleGap = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
  MO.near = near; MO.angleGap = angleGap;
  const ok = say => ({ ok: true, say }), nudge = (say, tag) => ({ ok: false, nudge: true, say, tag }), miss = (say, tag) => ({ ok: false, say, tag }), empty = say => ({ ok: false, nudge: true, blank: true, say });
  MO.say = { ok, nudge, miss, empty };

  /* ---------- reading one answer box ---------- */
  function checkNum(a, r, p, i, opt) {
    const raw = String((r && r.n) || '').trim();
    if (!raw) return empty('Type a number first.');
    const x = MO.parseNumber(raw);
    if (!x) return nudge('I can’t read that as a number. Try something like 12.5, 3.2e5 or 3.2 × 10^5.');
    const tol = a.tol == null ? 0.02 : a.tol;
    if (a.whole) {
      if (x.v === a.v) return ok();
      const hit = p.traps.find(t => t.i === i && t.v === x.v);
      return hit ? miss(hit.say, hit.tag) : miss('Not yet.');
    }
    const want = a.u ? MO.unitOf(a.u) : null;
    let unit = want, typed = ((r.u || '').trim() || x.rest || '').trim();
    if (want && !a.fix && !opt.fillUnits) {
      if (!typed) return nudge('Add a unit. A number on its own doesn’t say what you measured.');
      unit = MO.parseUnit(typed);
      if (!unit) return nudge(`I don’t know the unit “${MO.esc(typed)}”. Try one of the buttons, or something like m/s^2.`);
    }
    const isAngle = a.u === 'deg', goal = want ? MO.toSI(a.v, want) : a.v;
    const got = want ? MO.toSI(x.v, unit) : x.v, sameKind = !want || MO.sameKind(unit, want);
    // a rounded answer may sit half a step away from the exact one
    const half = a.sf && a.v ? 0.51 * Math.pow(10, Math.floor(Math.log10(Math.abs(a.v))) - a.sf + 1) / Math.abs(a.v) : 0;
    const right = sameKind && (a.abs ? Math.abs(got - goal) <= a.abs * (want ? want.f : 1) * (1 + 1e-9) : near(got, goal, Math.max(tol, half)));

    if (right) {
      if (a.form === 'sci') {
        const f = MO.sciForm(raw);
        if (!f) return nudge('Right value. Now write it in scientific notation, like 3.2 × 10^5.');
        if (Math.abs(f.a) < 1 || Math.abs(f.a) >= 10) return nudge('Same value, but the number in front must be at least 1 and less than 10.', 'power-count');
      }
      if (a.form === 'std' && MO.sciForm(raw)) return nudge('Right value. Now write it as an ordinary decimal, with no power of ten.');
      if (a.sf) {
        const n = MO.countSF(raw), planned = p.traps.find(t => t.i === i && near(x.v, t.v, 1e-9));
        if (planned) return miss(planned.say, planned.tag);
        if (!near(x.v, Number(a.v.toPrecision(a.sf)), 1e-6)) return miss(`Close. Round it to ${MO.plural(a.sf, 'significant figure')}.`, 'sf-round');
        if (n !== a.sf) return miss(`The size is right, but that shows ${MO.plural(n, 'significant figure')}. This answer needs ${a.sf}.`, a.sfTag || 'sf-count');
      }
      return ok();
    }
    if (!sameKind) {
      const kind = MO.kindOf(unit), need = MO.kindOf(want);
      const say = `“${MO.pu(typed)}” measures ${kind || 'something else'}, and this question asks for ${need || 'a different quantity'}.`;
      if (near(x.v, a.v, tol)) return nudge('Your number is right. ' + say, 'unit-kind');
      const t = p.traps.find(t => t.i === i && near(x.v, t.v, Math.min(tol, 0.012)));
      return miss(t ? t.say : 'Check the unit first: ' + say, t ? t.tag : 'unit-kind');
    }
    // a slip we planned for
    const hit = p.traps.find(t => t.i === i && near(got, want ? MO.toSI(t.v, t.u ? MO.unitOf(t.u) : want) : t.v, t.tol || Math.min(tol, 0.012)));
    if (hit) return miss(hit.say, hit.tag);
    // slips that leave a fingerprint in any problem
    const inUnit = want ? got / want.f : got, q = inUnit / a.v, size = Math.abs(q);
    if (a.v !== 0 && inUnit !== 0 && isFinite(q)) {
      if (near(q, -1, tol)) return miss('Right size, wrong direction. Check which way you called positive.', 'sign-dir');
      if (!isAngle) {
        const ten = Math.round(Math.log10(size));
        if (ten !== 0 && Math.abs(ten) < 25 && near(size, Math.pow(10, ten), 0.012)) return miss(`Your digits are right, but the size is off by a factor of ${Math.abs(ten) === 1 ? '10' : '10' + MO.sup(Math.abs(ten))}. Check a prefix or a power of ten.`, 'convert-skip');
        for (const k of [60, 3600, 3.6]) if (near(size, k, 0.012) || near(size, 1 / k, 0.012)) return miss(`You’re off by exactly ${k}. Look at how you changed the time or speed units.`, 'convert-skip');
        if (near(size, 9.8, 0.012) || near(size, 1 / 9.8, 0.012)) return miss('You’re off by exactly 9.8. Is there a g missing, or one too many?', 'no-g');
        if (near(size, 2, 0.006) || near(size, 0.5, 0.006)) return miss('You’re off by exactly a factor of 2. Look for a one-half, or for half of a trip.', 'factor-two');
        if (Math.abs(a.v) > 1.5 && near(inUnit, a.v * a.v, 0.012)) return miss('That looks like your answer squared. Is there one more step?', 'no-root');
        if (Math.abs(a.v) > 1.5 && a.v > 0 && near(inUnit, Math.sqrt(a.v), 0.012)) return miss('That looks like the square root of the answer. Did you take one root too many?', 'no-root');
      }
      if (size > 0.94 && size < 1.06 && !a.sf) return nudge('Very close. Keep the full number in your calculator until the last step, then round to ' + (a.dp ? MO.plural(a.dp, 'decimal place') : 'three figures') + '.', 'rounding');
    }
    return miss(null);
  }

  function checkDir(a, r) {
    if (!r || r.d == null) return empty('Drag the arrow to point it, or choose “no direction”.');
    if (a.d === null) return r.d === 'none' ? ok() : miss(a.no || 'Look again. Should there be a direction here at all?', a.tag);
    if (r.d === 'none') return miss(a.none || 'There is a direction here. What is changing?', a.noneTag);
    if (angleGap(r.d, a.d) <= (a.tol || 18)) return ok();
    const t = (a.t || []).find(t => angleGap(r.d, t.d) <= 25);
    return t ? miss(t.say, t.tag) : miss('Not that way. Picture the object: what pulls or pushes on it, and from where?');
  }

  const DIRS = { 0: 'right', 90: 'up', 180: 'left', 270: 'down' };
  function checkFbd(a, r) {
    const f = (r && r.f) || {}, names = Object.keys(f), want = a.f;
    if (!names.length) return empty('Add at least one force. Start with gravity, then list whatever touches the object.');
    if (f['Push of motion'] != null) return miss(a.motion || 'Nothing is touching it to make a “push of motion”. Moving isn’t a force.', 'force-motion');
    const extra = names.find(n => want[n] == null);
    if (extra) return miss((a.extra && a.extra[extra]) || `Look at “${extra}” again. What object would be making that force?`, 'force-wrong-way');
    const wrong = names.find(n => angleGap(f[n], want[n]) > 20);
    if (wrong) return miss(`You found ${wrong.toLowerCase()}, but it points the wrong way.`, 'force-wrong-way');
    const missing = Object.keys(want).filter(n => f[n] == null);
    if (missing.length) return miss(`Every force you have is right, but ${missing.length === 1 ? 'one is' : missing.length + ' are'} missing. What else touches it?`, 'force-missing');
    return ok();
  }

  MO.tally = function (side, coef, offset) { const t = {}; side.forEach((f, i) => { const a = MO.atoms(f); for (const e in a) t[e] = (t[e] || 0) + a[e] * coef[i + offset]; }); return t; };
  function checkBal(a, r) {
    const c = (r && r.c) || [];
    if (c.length !== a.l.length + a.r.length || c.some(x => !(x >= 1))) return nudge('Give every formula a number in front. Use 1 if there is just one.');
    const L = MO.tally(a.l, c, 0), Rr = MO.tally(a.r, c, a.l.length), off = Object.keys(L).filter(e => L[e] !== Rr[e]);
    if (off.length) return miss(`Count the ${MO.el[off[0]].name.toLowerCase()} atoms: ${L[off[0]]} on the left and ${Rr[off[0]] || 0} on the right.`, 'subscripts');
    if (c.reduce(MO.gcd) > 1) return nudge('Balanced! Now divide every number by the same amount to get the smallest whole numbers.');
    return ok();
  }

  function checkTxt(a, r) {
    const s = String((r && r.s) || '').trim();
    if (!s) return empty('Type an answer first.');
    if (a.ok.includes(s)) return ok();
    if (a.ok.some(x => x.toLowerCase() === s.toLowerCase())) return nudge('Right element. Capital letters matter in a symbol: first letter big, second letter small.');
    const t = (a.t || []).find(t => String(t.s).toLowerCase() === s.toLowerCase());
    return miss(t ? t.say : null, t && t.tag);
  }

  MO.checkPart = function (p, i, r, opt) {
    const a = p.a[i]; opt = opt || {};
    if (MO.kinds && MO.kinds[a.k]) return MO.kinds[a.k].check(a, r || {}, p, i); // the math kinds live in algebra.js
    if (a.k === 'num') return checkNum(a, r || {}, p, i, opt);
    if (a.k === 'mc') { const o = r && r.o != null && a.o[r.o]; return !o ? empty('Choose an answer first.') : o.ok ? ok(o.why) : miss(o.why, o.tag); }
    if (a.k === 'dir') return checkDir(a, r);
    if (a.k === 'fbd') return checkFbd(a, r);
    if (a.k === 'bal') return checkBal(a, r);
    if (a.k === 'txt') return checkTxt(a, r);
    throw new Error('unknown answer kind ' + a.k);
  };
  // the whole answer: {state: 'right' | 'wrong' | 'nudge', parts, say, tag}
  MO.check = function (p, resp, opt) {
    const parts = p.a.map((_, i) => MO.checkPart(p, i, resp[i], opt));
    const first = parts.find(x => x.nudge) || parts.find(x => !x.ok);
    if (!first) return { state: 'right', parts, say: parts.map(x => x.say).filter(Boolean).join(' ') };
    // A blank box never costs a try. A slip in one part does, even if another part only needs a tidy-up.
    const blank = parts.find(x => x.nudge && x.blank), wrong = parts.some(x => !x.ok && !x.nudge);
    if (blank) return { state: 'nudge', parts: parts.map(x => (x.blank ? x : null)), say: blank.say };
    const state = wrong ? 'wrong' : 'nudge';
    const pick = state === 'nudge' ? first : parts.find(x => !x.ok && !x.nudge) || first;
    return { state, parts, say: pick.say, tag: pick.tag };
  };

  /* ---------- the model answer, as a response and as words ---------- */
  MO.key = p => p.a.map(a => {
    if (MO.kinds && MO.kinds[a.k]) return MO.kinds[a.k].key(a);
    if (a.k === 'num') return { n: a.form === 'sci' ? a.v.toExponential(a.dig == null ? 2 : a.dig) : a.sf ? MO.fixSF(a.v, a.sf) : String(a.v), u: a.u || '' };
    if (a.k === 'mc') return { o: a.o.findIndex(o => o.ok) };
    if (a.k === 'dir') return { d: a.d === null ? 'none' : a.d };
    if (a.k === 'fbd') return { f: a.f };
    if (a.k === 'bal') return { c: a.c };
    return { s: a.ok[0] };
  });
  MO.fixSF = (v, sf) => { const p = Number(v.toPrecision(sf)), d = sf - 1 - Math.floor(Math.log10(Math.abs(p)) + 1e-12); return d >= 0 ? p.toFixed(d) + (d === 0 && /0$/.test(p.toFixed(0)) ? '.' : '') : p.toExponential(sf - 1); };
  const compass = d => (DIRS[Math.round(((d % 360) + 360) % 360)] || Math.round(((d % 360) + 360) % 360) + '° from the +x axis');
  MO.sayPart = function (a, r) { // how a response reads in a sentence (HTML)
    if (!r) return '(blank)';
    if (MO.kinds && MO.kinds[a.k]) return MO.kinds[a.k].say(a, r);
    if (a.k === 'num') return MO.esc(r.n || '(blank)') + (r.u ? ' <span class="u">' + MO.esc(MO.pu(r.u)) + '</span>' : '');
    if (a.k === 'mc') return a.o[r.o] ? MO.t(a.o[r.o].pic ? a.o[r.o].name : a.o[r.o].h) : '(blank)';
    if (a.k === 'dir') return r.d === 'none' ? 'no direction' : r.d == null ? '(blank)' : compass(r.d);
    if (a.k === 'fbd') return Object.keys(r.f || {}).map(n => MO.esc(n.toLowerCase()) + ' ' + compass(r.f[n])).join(', ') || '(blank)';
    if (a.k === 'bal') return a.l.map((f, i) => ((r.c[i] || 1) > 1 ? r.c[i] + ' ' : '') + MO.cf(f)).join(' + ') + ' → ' + a.r.map((f, i) => ((r.c[i + a.l.length] || 1) > 1 ? r.c[i + a.l.length] + ' ' : '') + MO.cf(f)).join(' + ');
    return MO.esc(r.s || '(blank)');
  };
  MO.sayKey = p => p.a.map(a => {
    const lead = a.label && p.a.length > 1 ? MO.t(a.label) + ' ' : '';
    if (MO.kinds && MO.kinds[a.k]) return lead + MO.kinds[a.k].sayKey(a);
    if (a.k === 'num') return lead + (a.whole ? MO.g(a.v) : a.show ? a.show : a.sf ? MO.t(a.show || MO.fixSF(a.v, a.sf).replace(/\.$/, '.')) + (a.u ? ' ' + MO.pu(a.u) : '') : a.form === 'sci' ? MO.sci(a.v, a.dig == null ? 3 : a.dig + 1) + (a.u ? ' ' + MO.pu(a.u) : '') : a.exact ? MO.q(a.v, a.u) : a.dp ? a.v.toFixed(a.dp) + ' ' + MO.pu(a.u) : MO.r(a.v, a.u));
    return lead + MO.sayPart(a, MO.key({ a: [a] })[0]);
  }).join(', ');

  /* ---------- mastery and flow ---------- */
  MO.GOAL = 3;
  MO.blank = () => ({ p: 0, n: 0, f: 0, s: 0, h: 0, x: 0, last: '', done: 0, at: 0 });
  // outcome: 1 = first try, 2 = second try, 0 = missed
  MO.score = function (rec, outcome, now) {
    const r = Object.assign(MO.blank(), rec), was = r.p;
    r.n++; r.at = now; r.last = (r.last + outcome).slice(-6);
    if (outcome) r.s++; if (outcome === 1) r.f++;
    r.p = Math.max(0, Math.min(MO.GOAL, r.p + (outcome === 1 ? 1 : outcome === 2 ? 0.5 : -0.5)));
    if (r.done) r.p = MO.GOAL; else if (r.p >= MO.GOAL) r.done = now;
    r.gain = r.p - was;
    return r;
  };
  // Is the challenge matched to the person right now?
  MO.flow = function (rec) {
    const l = (rec && rec.last) || '';
    if (/00$/.test(l) || /0.0$/.test(l)) return 'stuck';
    if (/111$/.test(l)) return 'flying';
    return null;
  };
})(typeof window !== 'undefined' ? window : globalThis);

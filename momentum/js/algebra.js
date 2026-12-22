/* Momentum: reading algebra. Turns "3(x − 2)^2" into a tree, compares two expressions by value,
   says which term is off, and checks the math kinds of answer: values, expressions, points, solution sets, inequalities and graphs.
   Pure functions only: no page, no storage. */
(function (root) {
  'use strict';
  const MO = root.MO, SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹', { ok, nudge, miss, empty } = MO.say;

  /* ---------- typed text → tree ---------- */
  const tidy = raw => {
    let s = String(raw == null ? '' : raw).trim().toLowerCase()
      .replace(/[−–—]/g, '-').replace(/\*\*/g, '^').replace(/[×⋅∙✕·]/g, '*').replace(/[÷⁄]/g, '/').replace(/[\u00a0\u2009\u202f]/g, ' ')
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, m => '^(' + [...m].map(c => (c === '⁻' ? '-' : c === '⁺' ? '+' : SUP.indexOf(c))).join('') + ')')
      .replace(/½/g, '(1/2)').replace(/¼/g, '(1/4)').replace(/¾/g, '(3/4)').replace(/π/g, 'pi').replace(/√/g, 'sqrt').replace(/\bx10\b/g, '*10');
    // the page's own equation language reads back too, so one string can be both shown and checked
    for (let k = 0, was = ''; k < 9 && was !== s; k++) { was = s; s = s.replace(/frac\{([^{}]*)\}\{([^{}]*)\}/g, '(($1)/($2))').replace(/sqrt\{([^{}]*)\}/g, 'sqrt($1)').replace(/\^\{([^{}]*)\}/g, '^($1)'); }
    return s;
  };
  const NO = {}, NAMES = /^(sqrt|cbrt|sin|cos|tan|ln|log|abs)/;
  MO.parse = function (raw) {
    const s = tidy(raw).replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/[[{]/g, '(').replace(/[\]}]/g, ')'); let i = 0, bars = 0;
    const skip = () => { while (s[i] === ' ' || s[i] === '°') i++; }, no = () => { throw NO; };
    const starts = () => { const c = s[i]; return c !== undefined && (/[a-zθ0-9.(]/.test(c) || (c === '|' && !bars)); };
    function group() { i++; const v = sum(); skip(); if (s[i] !== ')') no(); i++; return v; }
    function atom() {
      skip(); const at = s.slice(i); let m = /^(\d+\.?\d*|\.\d+)/.exec(at);
      if (m) { i += m[0].length; return ['n', Number(m[0])]; }
      m = NAMES.exec(at);
      if (m) {
        i += m[0].length; skip(); let pw = null, v; const root2 = /rt$/.test(m[0]);
        if (s[i] === '^' && !root2) { i++; pw = unary(); skip(); }
        if (s[i] === '(') v = group(); else if (root2) v = atom(); else { v = unary(); while (skip(), starts() && s[i] !== '(' && !NAMES.test(s.slice(i))) v = ['*', v, power()]; }
        return pw ? ['^', ['f', m[0], v], pw] : ['f', m[0], v];
      }
      if (at.startsWith('pi')) { i += 2; return ['c', 'pi']; }
      if (at.startsWith('theta')) { i += 5; return ['v', 'θ']; }
      if (/^[a-zθ]/.test(at)) { i++; return at[0] === 'e' ? ['c', 'e'] : ['v', at[0]]; }
      if (at[0] === '(') return group();
      if (at[0] === '|' && !bars) { i++; bars++; const v = sum(); skip(); if (s[i] !== '|') no(); i++; bars--; return ['f', 'abs', v]; }
      return no();
    }
    function power() { const b = atom(); skip(); if (s[i] === '^') { i++; return ['^', b, unary()]; } return b; }
    function unary() { skip(); if (s[i] === '-') { i++; return ['neg', unary()]; } if (s[i] === '+') { i++; return unary(); } return power(); }
    function product() { let v = unary(); for (;;) { skip(); const c = s[i]; if (c === '*' || c === '/') { i++; v = [c, v, unary()]; } else if (starts()) v = ['*', v, power()]; else return v; } }
    function sum() { let v = product(); for (;;) { skip(); const c = s[i]; if (c === '+' || c === '-') { i++; v = [c, v, product()]; } else return v; } }
    try { const v = sum(); skip(); return i < s.length ? null : v; } catch (e) { if (e !== NO) throw e; return null; }
  };
  const varsOf = (t, set = new Set()) => { if (t[0] === 'v') set.add(t[1]); else t.slice(1).forEach(x => Array.isArray(x) && varsOf(x, set)); return set; };
  const has = (t, f) => f(t) || t.slice(1).some(x => Array.isArray(x) && has(x, f));

  /* ---------- tree → number ---------- */
  const ev = MO.ev = function (t, env, deg) {
    const k = deg ? Math.PI / 180 : 1, a = Array.isArray(t[1]) ? ev(t[1], env, deg) : t[1], b = Array.isArray(t[2]) ? ev(t[2], env, deg) : t[2];
    switch (t[0]) {
      case 'n': return a; case 'c': return a === 'pi' ? Math.PI : Math.E; case 'v': return env && a in env ? env[a] : NaN;
      case '+': return a + b; case '-': return a - b; case '*': return a * b; case '/': return a / b; case 'neg': return -a;
      case '^': { if (a < 0 && !Number.isInteger(b)) { const d = [3, 5].find(n => Math.abs(b * n - Math.round(b * n)) < 1e-9); return d ? (Math.round(b * d) % 2 ? -1 : 1) * Math.pow(-a, b) : NaN; } return Math.pow(a, b); }
      default: return { sqrt: Math.sqrt, cbrt: Math.cbrt, sin: x => Math.sin(x * k), cos: x => Math.cos(x * k), tan: x => Math.tan(x * k), ln: Math.log, log: Math.log10, abs: Math.abs }[t[1]](b);
    }
  };
  MO.fn = s => { const t = MO.parse(s); return x => ev(t, { x, t: x }); };
  const SPOTS = [1.37, 2.23, 0.43, 3.19, -1.23, -2.47, 0.81, 5.3, -0.57, 7.9, -4.1, 1.09, 0.17, -3.3];
  // do two trees agree wherever both have a value?
  const same = MO.same = function (A, B) {
    const v = [...new Set([...varsOf(A), ...varsOf(B)])]; let n = 0;
    for (let k = 0; k < SPOTS.length; k++) { const env = {}; v.forEach((x, j) => { env[x] = SPOTS[(k * (j + 1) + j * 5) % SPOTS.length]; }); const a = ev(A, env), b = ev(B, env); if (!isFinite(a) || !isFinite(b)) continue; if (Math.abs(a - b) > 1e-8 * Math.max(1, Math.abs(a), Math.abs(b))) return false; n++; if (!v.length) return true; }
    return n > 2;
  };
  // two equations say the same thing when one side-difference is a fixed multiple of the other
  const sameEqn = (a, b) => { const d = s => { const p = s.split('='); if (p.length !== 2) return null; const L = MO.parse(p[0]), R = MO.parse(p[1]); return L && R && ['-', L, R]; }, A = d(a), B = d(b); if (!A || !B) return null; const v = [...new Set([...varsOf(A), ...varsOf(B)])]; let k = null; for (let j = 0; j < 10; j++) { const env = {}; v.forEach((x, q) => { env[x] = SPOTS[(j * (q + 1) + q * 5) % SPOTS.length]; }); const x = ev(A, env), y = ev(B, env); if (!isFinite(x) || !isFinite(y) || Math.abs(y) < 1e-6) continue; if (k === null) k = x / y; else if (Math.abs(x - k * y) > 1e-7 * Math.max(1, Math.abs(x))) return false; } return k !== null && Math.abs(k) > 1e-9; };

  /* ---------- tree → the page's equation language ---------- */
  const big = v => (v === 'c' ? 'C' : v); // the constant of integration is written with a capital
  const show = MO.show = function (t, p = 0) {
    const w = (s, q) => (q < p ? '(' + s + ')' : s), join = (L, R) => L + (/^[\d.]/.test(R) || (/\d$/.test(L) && /^frac/.test(R)) ? ' · ' : /[a-zθ]$/i.test(L) && /^[a-z]{2}/i.test(R) ? '\u2009' : '') + R;
    switch (t[0]) {
      case 'n': return String(MO.clean(t[1])).replace('-', '−'); case 'c': return t[1] === 'pi' ? 'π' : 'e'; case 'v': return big(t[1]);
      case '+': return w(show(t[1], 1) + ' + ' + show(t[2], 1.5), 1); case '-': return w(show(t[1], 1) + ' − ' + show(t[2], 1.7), 1);
      case 'neg': return w('−' + show(t[1], 2), 1.4); case '*': return w(join(show(t[1], 2), show(t[2], 2.5)), 2);
      case '/': return p > 3 ? '(frac{' + show(t[1]) + '}{' + show(t[2]) + '})' : 'frac{' + show(t[1]) + '}{' + show(t[2]) + '}';
      case '^': return w(show(t[1], 4) + '^{' + show(t[2]) + '}', 3);
      default: return t[1] === 'sqrt' ? w('sqrt{' + show(t[2]) + '}', 5) : t[1] === 'abs' ? '|' + show(t[2]) + '|' : w(t[1] + '(' + show(t[2]) + ')', 3.5);
    }
  };
  MO.pretty = s => { const t = MO.parse(s); return t ? show(t) : s; };

  /* ---------- tree → polynomial: {"x2y": [coefficient, {x:2, y:1}]} ---------- */
  const keyOf = m => Object.keys(m).filter(k => m[k]).sort().map(k => k + m[k]).join(''), put = (o, c, m) => { const k = keyOf(m); o[k] = [(o[k] ? o[k][0] : 0) + c, m]; if (Math.abs(o[k][0]) < 1e-10) delete o[k]; return o; };
  const poly = MO.polyOf = function (t) {
    const a = Array.isArray(t[1]) ? poly(t[1]) : null, b = Array.isArray(t[2]) ? poly(t[2]) : null, one = o => (Object.keys(o).length ? (Object.keys(o).length === 1 && o[''] ? o[''][0] : null) : 0);
    const times = (x, y) => { const o = {}; Object.values(x).forEach(([c, m]) => Object.values(y).forEach(([d, n]) => { const q = Object.assign({}, m); for (const k in n) q[k] = (q[k] || 0) + n[k]; put(o, c * d, q); })); return o; }, plus = (x, y, s) => { const o = {}; Object.values(x).forEach(([c, m]) => put(o, c, m)); Object.values(y).forEach(([c, m]) => put(o, s * c, m)); return o; };
    switch (t[0]) {
      case 'n': return put({}, t[1], {}); case 'c': return put({}, ev(t), {}); case 'v': return put({}, 1, { [t[1]]: 1 });
      case '+': return a && b && plus(a, b, 1); case '-': return a && b && plus(a, b, -1); case 'neg': return a && plus({}, a, -1); case '*': return a && b && times(a, b);
      case '/': { const d = b && one(b); return a && d ? times(a, put({}, 1 / d, {})) : null; }
      case '^': { const n = b && one(b); if (!a || n === null || n < 0 || n > 12 || !Number.isInteger(n)) return null; let o = put({}, 1, {}); for (let i = 0; i < n; i++) o = times(o, a); return o; }
      default: return b && one(b) !== null ? put({}, ev(t), {}) : null;
    }
  };
  const degOf = p => Math.max(0, ...Object.values(p).map(([, m]) => Object.values(m).reduce((a, x) => a + x, 0)));
  const termName = m => { const s = Object.keys(m).filter(k => m[k]).sort().map(k => big(k) + (m[k] > 1 ? '^{' + m[k] + '}' : '')).join(''); return s ? '$' + s + '$ term' : 'number on its own'; };
  function compare(G, W) {
    const keys = [...new Set([...Object.keys(G), ...Object.keys(W)])], c = (o, k) => (o[k] ? o[k][0] : 0), off = keys.filter(k => Math.abs(c(G, k) - c(W, k)) > 1e-8), at = k => termName((W[k] || G[k])[1]); if (!off.length || !Object.keys(G).length) return null;
    const flipped = off.every(k => Math.abs(c(G, k) + c(W, k)) < 1e-8);
    if (flipped && off.length === keys.length && keys.length > 1) return miss('Every sign is the opposite of what it should be.', 'sign-slip');
    if (flipped && off.length === 1) return miss(`Check the sign of the ${at(off[0])}.`, 'sign-slip');
    if (flipped) return miss('The numbers are right, but some signs are not.', 'sign-slip');
    if (off.length === 1 && keys.length > 1) return miss(c(G, off[0]) && c(W, off[0]) ? `Everything matches except the ${at(off[0])}.` : c(W, off[0]) ? `The ${at(off[0])} has gone missing.` : `There is an extra ${at(off[0])}.`);
    return null;
  }

  /* ---------- is it written the way it was asked for? ---------- */
  const list = (t, op, inv, out = [], s = 1) => { if (t[0] === op) { list(t[1], op, inv, out, s); list(t[2], op, inv, out, s); } else if (t[0] === inv) { list(t[1], op, inv, out, s); list(t[2], op, inv, out, -s); } else if (t[0] === 'neg') { if (op === '*') out.push([['n', -1], s]); list(t[1], op, inv, out, op === '+' ? -s : s); } else out.push([t, s]); return out; };
  const isNum = t => !varsOf(t).size, mono = t => { // one tidy term: a number, then each letter once
    const f = list(t, '*', '/'), seen = {}; let nums = 0, neg = false; for (const [x, s] of f) { if (x[0] === 'n' && x[1] === -1) continue; if (isNum(x)) { nums++; if (s < 0) nums -= 0.5; continue; } const b = x[0] === '^' ? x[1] : x; if (b[0] !== 'v' || (x[0] === '^' && !isNum(x[2]))) return null; if (seen[b[1]]) return null; seen[b[1]] = 1; if (x[0] === '^' && ev(x[2]) < 0) neg = true; } return { ok: nums <= 1.5, neg, key: f.filter(([x]) => !isNum(x)).map(([x, s]) => s + JSON.stringify(x)).sort().join() };
  };
  const gcdAll = a => a.reduce((x, y) => MO.gcd(x, Math.round(Math.abs(y))), 0);
  const FORMS = {
    expanded(t) { const l = list(t, '+', '-').map(([x]) => mono(x)); if (l.some(x => !x)) return 'That is equal. Now multiply it out, so there are no parentheses left.'; if (l.some(x => !x.ok)) return 'That is equal. Now multiply the numbers together.'; return new Set(l.map(x => x.key)).size < l.length ? 'That is equal. Now combine the like terms.' : ''; },
    power(t) { if (t[0] === '+' || t[0] === '-') return 'That is equal, but it can be one single term.'; const m = mono(t); return !m || !m.ok ? 'That is equal. Now simplify it so each letter appears just once.' : m.neg ? 'Right value. Now write it with positive exponents only.' : ''; },
    factored(t) {
      const f = list(t, '*', '/'); if (t[0] === '+' || t[0] === '-') return 'That is equal, but it is still a sum. Write it as things multiplied together.';
      for (const [x] of f) { const b = x[0] === '^' ? x[1] : x, p = poly(b); if (!p || isNum(b)) continue; const c = Object.values(p).map(v => v[0]), k = c.every(v => Math.abs(v - Math.round(v)) < 1e-9) ? gcdAll(c) : 1, d = degOf(p); if (k > 1 && c.length > 1) return `Good start. There is still a common factor of ${k} inside one of the parentheses.`; if (c.length > 1 && !p['']) return 'Good start. One of the parentheses still has a letter in every term.';
        if (d === 2 && Object.keys(p).every(q => /^([a-z]\d)?$/.test(q))) { const q = n => { const z = Object.values(p).find(([, m]) => (Object.values(m)[0] || 0) === n); return z ? z[0] : 0; }, D = q(1) * q(1) - 4 * q(2) * q(0); if (D >= 0 && Number.isInteger(Math.sqrt(D))) return 'Good start. One of the pieces can be factored again.'; } }
      return '';
    }
  };

  /* ---------- helpers for writing problems ---------- */
  const rat = MO.rat = (n, d = 1) => { const g = MO.gcd(n, d) || 1, s = d < 0 ? -1 : 1; return { n: s * n / g, d: s * d / g, v: n / d }; };
  // a fraction in the page's equation language
  const fr = MO.fr = (n, d = 1) => { const r = rat(n, d); return r.d === 1 ? String(r.n).replace('-', '−') : (r.n < 0 ? '−' : '') + `frac{${Math.abs(r.n)}}{${r.d}}`; };
  // coefficients, highest power first → "2x^2 − 3x + 1". A coefficient may be a number or [top, bottom].
  MO.P = function (c, x = 'x') {
    const n = c.length - 1; let s = '';
    c.forEach((k, i) => { const v = Array.isArray(k) ? k[0] / k[1] : k; if (!v) return; const e = n - i, a = Array.isArray(k) ? fr(Math.abs(k[0]), Math.abs(k[1])) : String(MO.clean(Math.abs(k))); s += (s ? (v < 0 ? ' − ' : ' + ') : v < 0 ? '−' : '') + (a === '1' && e ? '' : a) + (e ? x + (e > 1 ? `^${e > 9 ? '{' + e + '}' : e}` : '') : ''); });
    return s || '0';
  };
  // "+ 3" or "− 3", for building a line of working
  MO.pm = v => (v < 0 ? '− ' : '+ ') + MO.g(Math.abs(v));
  // sqrt{72} → {k: 6, r: 2, s: "6sqrt{2}"}
  MO.surd = function (n) { let k = 1, r = n; for (let i = 2; i * i <= r; i++) while (r % (i * i) === 0) { r /= i * i; k *= i; } return { k, r, s: r === 1 ? String(k) : (k > 1 ? k : '') + `sqrt{${r}}`, v: Math.sqrt(n) }; };

  /* ---------- the answers themselves ---------- */
  MO.val = (v, o) => Object.assign({ k: 'val', v }, typeof o === 'string' ? { label: o } : o);
  MO.ratio = (n, d, o) => { const r = rat(n, d); return MO.val(n / d, Object.assign({ show: '$' + fr(n, d) + '$', typed: r.d === 1 ? String(r.n) : r.n + '/' + r.d }, typeof o === 'string' ? { label: o } : o)); };
  MO.exact = (s, o) => MO.val(ev(MO.parse(s)), Object.assign({ show: '$' + s + '$', typed: s, form: 'exact' }, typeof o === 'string' ? { label: o } : o));
  MO.alg = (e, o) => Object.assign({ k: 'alg', e, t: [] }, o);
  MO.pt = (x, y, o) => Object.assign({ k: 'pt', p: [x, y], t: [] }, typeof o === 'string' ? { label: o } : o);
  MO.set = (v, o) => Object.assign({ k: 'set', v, t: [] }, typeof o === 'string' ? { label: o } : o);
  MO.ineq = (s, o) => Object.assign({ k: 'ineq', s, t: [] }, typeof o === 'string' ? { label: o } : o);
  MO.gpoint = (x, y, o) => Object.assign({ k: 'graph', shape: 'point', p: [x, y], r: 6, t: [] }, o);
  MO.gline = (m, b, o) => Object.assign({ k: 'graph', shape: 'line', m, b, r: 6, t: [] }, o);
  MO.gparab = (a, h, v, o) => Object.assign({ k: 'graph', shape: 'parab', a, h, v, r: 6, t: [] }, o);
  const slip = (e, tag, say) => ({ e, tag, say }); MO.slip = slip; // a planned wrong answer for any kind but a value

  const CANT = 'I can’t read that yet. ', decimals = s => /\d\.\d/.test(s), near = (a, b, t) => Math.abs(a - b) <= t;
  // a number typed the way a math student types it: 3/4, 2 1/2, 5sqrt(2), 4pi, 1,200
  MO.value = function (raw, a = {}) {
    let s = tidy(raw).replace(/^[a-zθ](\([^)]*\))?\s*=\s*/, '').replace(/^\$\s*/, '').replace(/^-\s*\$\s*/, '-').replace(/\s*[%°]$/, ''); const suf = String(a.suf || '').replace(/²/g, '^(2)').replace(/³/g, '^(3)').trim().toLowerCase();
    if (suf && s.endsWith(suf)) s = s.slice(0, -suf.length).trim(); else if (suf) s = s.replace(/([\d)])\s*(cm|mm|km|m|ft|in|units?|sq units?)(\^\(?[23]\)?)?$/, '$1');
    if (/^[+-]?(\d+\.?\d*|\.\d+)e[+-]?\d+$/.test(s)) return { v: Number(s), t: ['n', Number(s)], s };
    const mix = /^(-?)\s*(\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(s); if (mix) { const v = (mix[1] ? -1 : 1) * (+mix[2] + mix[3] / mix[4]); return isFinite(v) ? { v, t: ['n', v], s } : null; }
    const t = MO.parse(s); if (!t || varsOf(t).size) return null; const v = ev(t, null, !a.rad); return isFinite(v) ? { v, t, s } : null;
  };
  const close = (x, v, a) => (a.dp != null ? near(x, v, 0.5001 * Math.pow(10, -a.dp)) : near(x, v, 1e-9 * Math.max(1, Math.abs(v))) || (!Number.isInteger(v) && near(x, v, Math.max(0.00051, Math.abs(v) * 0.0011))));

  const kinds = MO.kinds = {};
  kinds.val = {
    check(a, r, p, i) {
      const raw = String((r && r.n) || '').trim(); if (!raw) return empty('Type a number first.');
      const x = MO.value(raw, a); if (!x) return nudge(CANT + 'Type a number, such as 12, −3.5 or 3/4.');
      if (close(x.v, a.v, a)) {
        if (a.form === 'exact' && decimals(raw) && !decimals(a.typed || '')) return nudge('Right size. Now give the exact value, with no decimals.');
        if (a.form === 'exact' && has(x.t, t => t[0] === 'f' && t[1] === 'sqrt' && t[2][0] === 'n' && MO.surd(t[2][1]).k > 1)) return nudge('That is equal. Now take the perfect square out of the root.');
        if ((a.form === 'frac' || a.form === 'exact') && has(x.t, t => t[0] === '/' && t[2][0] === 'n' && list(t[1], '*', '/').some(([y]) => y[0] === 'n' && Number.isInteger(y[1]) && y[1] > 1 && MO.gcd(y[1], t[2][1]) > 1))) return nudge('That is equal. Now simplify the fraction.');
        return ok();
      }
      const hit = p.traps.find(t => t.i === i && close(x.v, t.v, a)); if (hit) return miss(hit.say, hit.tag);
      const q = x.v / a.v, z = Math.abs(q), eq = (m, n) => near(m, n, 1e-3 * n);
      if (a.v && x.v && isFinite(q)) {
        if (near(q, -1, 1e-3)) return miss('Right size, wrong sign.', 'sign-slip');
        if (!a.plain) {
          if (a.suf === '%' && (eq(z, 100) || eq(z, 0.01))) return miss('Your digits are right. Is it a percent or a decimal?', 'percent-decimal');
          if (Math.abs(Math.abs(a.v) - 1) > 0.01 && near(x.v * a.v, 1, 1e-3)) return miss('That’s upside down.', 'invert');
          if (eq(z, 2) || eq(z, 0.5)) return miss('You’re off by exactly a factor of 2.', 'factor-two');
          if (a.v > 2.5 && eq(x.v, a.v * a.v)) return miss('That looks like your answer squared. Is there one more step?', 'no-root');
        }
        if (z > 0.985 && z < 1.015 && !Number.isInteger(a.v)) return nudge(a.dp != null ? `Very close. Keep the full number until the last step, then round to ${MO.plural(a.dp, 'decimal place')}.` : 'Very close. Type it as a fraction, or give at least three decimal places.', 'rounding');
      }
      return miss(null);
    },
    key: a => ({ n: a.typed || String(a.dp != null ? Number(a.v.toFixed(a.dp)) : MO.clean(a.v)) }),
    say(a, r) { const x = MO.value(r.n || '', a), b = !r.n ? '(blank)' : x && x.t && /[/^a-z√π]/.test(tidy(r.n)) ? `<span class="m">${MO.eq(show(x.t))}</span>` : MO.esc(r.n); return r.n && !String(r.n).includes(a.pre || '\u0000') && a.pre ? a.pre + b + (a.suf || '') : b + (r.n && a.suf && !String(r.n).trim().endsWith(a.suf) ? (/^[%°]/.test(a.suf) ? '' : ' ') + a.suf : ''); },
    sayKey: a => (a.pre || '') + (a.show ? MO.t(a.show) : a.dp != null ? MO.g(Number(a.v.toFixed(a.dp))).replace(/^(−?[\d,]+)$/, (m, s) => (a.pre === '$' && a.dp === 2 ? s + '.00' : s)).replace(/(\.\d)$/, (m, s) => (a.pre === '$' && a.dp === 2 ? s + '0' : s)) : MO.g(a.v)) + (a.suf ? (/^[%°]/.test(a.suf) ? '' : '\u00a0') + a.suf : '')
  };

  kinds.alg = {
    check(a, r) {
      let s = String((r && r.s) || '').trim(); if (!s) return empty('Type an answer first.');
      const want = a.eqn ? null : MO.parse(a.e), lead = a.lead ? tidy(a.lead).replace(/[\s=]/g, '') : '', sides = tidy(s).split('=');
      if (a.eqn) {
        if (sides.length !== 2) return nudge('Write an equation, with an equals sign.'); const e = sameEqn(s, a.e); if (e === null) return nudge(CANT + 'Check that every parenthesis is closed.'); if (e) return ok();
        const t = a.t.find(t => sameEqn(s, t.e)); return miss(t ? t.say : null, t && t.tag);
      }
      if (sides.length > 2) return nudge('Use just one equals sign.');
      if (sides.length === 2) {
        const L = sides[0].replace(/\s/g, '');
        if (L === lead || (!lead && /^[a-z](\([a-z]\))?$/.test(L)) || /^(y|f\(x\))$/.test(L) && /^(y|f\(x\))$/.test(lead)) s = sides[1];
        else if (/^[a-z]$/.test(lead)) { const A = MO.parse(sides[0]), B = MO.parse(sides[1]); if (!A || !B) return nudge(CANT); const D = ['-', A, B], z = [1.3, 2.7, -1.9, 0.4].every(x => { const v = {}; [...varsOf(want)].forEach((n, j) => { v[n] = x + j; }); v[lead] = ev(want, v); const d = ev(D, v), e = Object.assign({}, v, { [lead]: v[lead] + 1 }); return Math.abs(d) < 1e-8 && Math.abs(ev(D, e)) > 1e-8; }); return z ? nudge(`That equation is true. Now get ${lead} by itself.`) : miss(null); }
        else return nudge('Type just the expression, without an equals sign.');
      }
      const t = MO.parse(s); if (!t) return nudge(CANT + 'Check that every parenthesis is closed, and use ^ for a power.');
      const vars = a.vars || [...varsOf(want)], odd = [...varsOf(t)].find(v => !vars.includes(big(v))); if (odd) return nudge(vars.length ? `I don’t know what ${odd} is here. Use only ${vars.join(' and ')}.` : 'This answer has no letters in it.');
      if (same(t, want)) { const say = a.form ? FORMS[a.form](t) : ''; return say ? nudge(say, a.form === 'factored' ? 'half-factored' : undefined) : ok(); }
      const hit = a.t.find(x => same(t, MO.parse(x.e))); if (hit) return miss(hit.say, hit.tag);
      const G = poly(t), W = poly(want); return (!a.plain && G && W && compare(G, W)) || miss(null);
    },
    key: a => ({ s: a.e }),
    say: (a, r) => { if (!r.s) return '(blank)'; const L = tidy(r.s).split('=').map(x => MO.parse(x)); return L.every(Boolean) ? `<span class="m">${L.map(t => MO.eq(show(t))).join(' = ')}</span>` : MO.esc(r.s); },
    sayKey: a => `<span class="m">${a.lead ? MO.eq(a.lead) + ' ' : ''}${MO.eq(a.show || a.e)}</span>`
  };

  const splitTop = (s, re) => { const o = []; let d = 0, from = 0; for (let i = 0; i < s.length; i++) { if (/[([{]/.test(s[i])) d++; if (/[)\]}]/.test(s[i])) d--; if (d === 0) { const m = re.exec(s.slice(i)); if (m && m.index === 0) { o.push(s.slice(from, i)); i += m[0].length - 1; from = i + 1; } } } o.push(s.slice(from)); return o.map(x => x.trim()).filter(Boolean); };
  const readPt = raw => { let s = tidy(raw); const m = /^\(\s*([\s\S]+)\)$/.exec(s); if (m && splitTop(s, /^,/).length === 1) s = m[1]; const l = splitTop(s, /^(,|;|and\b)/); if (l.length !== 2) return null; const v = l.map(x => MO.value(x)); return v.every(Boolean) ? (/^y\s*=/.test(l[0]) ? [v[1].v, v[0].v] : v.map(x => x.v)) : null; };
  const eqPt = (a, b) => near(a[0], b[0], 0.0051) && near(a[1], b[1], 0.0051), ptSay = p => '(' + MO.g(p[0]) + ', ' + MO.g(p[1]) + ')';
  const ptSlip = (g, p) => (eqPt(g, [p[1], p[0]]) && !eqPt(p, [p[1], p[0]]) ? miss('Those are the right numbers in the wrong order. The $x$ value comes first.', 'xy-swap') : near(g[0], p[0], 0.0051) ? miss('Your $x$ value is right. Check the $y$ value.') : near(g[1], p[1], 0.0051) ? miss('Your $y$ value is right. Check the $x$ value.') : null);
  kinds.pt = {
    check(a, r) { const s = String((r && r.s) || '').trim(); if (!s) return empty('Type a point first, like (2, 5).'); const g = readPt(s); if (!g) return nudge(CANT + 'Write a point as two numbers in parentheses, like (2, −5).'); if (eqPt(g, a.p)) return ok(); const t = a.t.find(t => eqPt(g, t.e)); return t ? miss(t.say, t.tag) : ptSlip(g, a.p) || miss(null); },
    key: a => ({ s: `(${a.typed || a.p.map(x => MO.clean(x)).join(', ')})` }), say: (a, r) => { const g = readPt(r.s || ''); return g ? ptSay(g) : MO.esc(r.s || '(blank)'); }, sayKey: a => (a.show ? MO.t(a.show) : ptSay(a.p))
  };

  const readSet = raw => { const s = tidy(raw).replace(/^\{(.*)\}$/, '$1').replace(/^(?:[a-zθ]\s*=\s*)?\{(.*)\}$/, '$1'), l = splitTop(s, /^(,|;|\bor\b|\band\b)/).flatMap(x => (/±|\+\/?-(?=\s*(sqrt|\d))/.test(x) ? [x.replace(/±|\+\/?-/, '+'), x.replace(/±|\+\/?-/, '-')] : [x])).map(x => MO.value(x)); return l.length && l.every(Boolean) ? l.map(x => x.v) : null; };
  const inSet = (l, v) => l.some(x => near(x, v, Number.isInteger(v) ? 1e-6 : Math.max(0.0051, Math.abs(v) * 0.0011))), eqSet = (a, b) => a.every(x => inSet(b, x)) && b.every(x => inSet(a, x));
  kinds.set = {
    check(a, r) {
      const s = String((r && r.s) || '').trim(); if (!s) return empty('Type the solutions first. Put a comma between them.'); const g = readSet(s); if (!g) return nudge(CANT + 'List the solutions with commas between them, like 2, −3.');
      if (eqSet(g, a.v)) return ok(); const t = a.t.find(t => eqSet(g, t.e)); if (t) return miss(t.say, t.tag);
      if (eqSet(g, a.v.map(x => -x))) return miss('Right numbers, opposite signs. Put one back into the equation and see if it works.', 'root-sign');
      const hit = g.filter(x => inSet(a.v, x)).length; if (hit && hit === g.length) return miss(hit === 1 ? 'That one works. There is another.' : 'Those work, but some are missing.', 'lost-root'); return hit ? miss(`${hit === 1 ? 'One' : hit} of those works. Check the rest by putting them back in.`) : miss(null);
    },
    key: a => ({ s: a.typed || a.v.map(x => MO.clean(x)).join(', ') }), say: (a, r) => { const g = readSet(r.s || ''); return g ? (a.x || 'x') + ' = ' + g.map(x => MO.g(Number(x.toPrecision(5)))).join(' or ') : MO.esc(r.s || '(blank)'); }, sayKey: a => (a.show ? MO.t(a.show) : `<i>${a.x || 'x'}</i> = ` + a.v.map(x => MO.g(x)).join(' or '))
  };

  /* An inequality is a list of stretches of the number line: [from, included?, to, included?] */
  const OPS = /(<=|>=|=<|=>|≤|≥|<|>)/, edge = s => { const t = s.trim(); if (/^\+?(∞|inf(inity)?|oo)$/.test(t)) return Infinity; if (/^-\s*(∞|inf(inity)?|oo)$/.test(t)) return -Infinity; const v = MO.value(t); return v ? v.v : null; };
  const readIneq = MO.readIneq = function (raw) {
    const out = []; let x = null;
    for (const part of tidy(raw).split(/\s*(?:\bor\b|∪|\bu\b)\s*/)) {
      const iv = /^([[(])\s*([^,]+),([^,]+?)\s*([\])])$/.exec(part); if (iv) { const a = edge(iv[2]), b = edge(iv[3]); if (a === null || b === null) return null; out.push([a, iv[1] === '[' && isFinite(a), b, iv[4] === ']' && isFinite(b)]); continue; }
      const p = part.split(OPS).map(s => s.trim()); if (p.length !== 3 && p.length !== 5) return null; const op = o => ({ '=<': '<=', '=>': '>=', '≤': '<=', '≥': '>=' }[o] || o), at = p.findIndex((s, i) => i % 2 === 0 && /^[a-zθ]$/.test(s)); if (at < 0) return /[a-zθ]/.test(part) ? 'work' : null; x = p[at];
      let lo = [-Infinity, false], hi = [Infinity, false]; const put = (o, v) => { if (o[0] === '<') hi = [v, o === '<=']; else lo = [v, o === '>=']; }, flip = o => (o[0] === '<' ? '>' : '<') + (o[1] || '');
      for (let k = 1; k < p.length; k += 2) { const left = k + 1 === at, other = edge(p[left ? k - 1 : k + 1]); if (Math.abs(at - k) !== 1) return null; if (other === null) return 'work'; put(left ? flip(op(p[k])) : op(p[k]), other); } out.push([lo[0], lo[1], hi[0], hi[1]]);
    }
    return out.length ? { x, l: out.sort((a, b) => a[0] - b[0]) } : null;
  };
  const eqEnd = (a, b) => a === b || near(a, b, 0.0051), eqIneq = (a, b, soft) => a.length === b.length && a.every((s, i) => eqEnd(s[0], b[i][0]) && eqEnd(s[2], b[i][2]) && (soft || (s[1] === b[i][1] && s[3] === b[i][3])));
  const sayIneq = MO.sayIneq = (l, x = 'x') => l.map(([a, i, b, j]) => (a === -Infinity ? `$${x}$ ${j ? '≤' : '&lt;'} ${MO.g(b)}` : b === Infinity ? `$${x}$ ${i ? '≥' : '&gt;'} ${MO.g(a)}` : `${MO.g(a)} ${i ? '≤' : '&lt;'} $${x}$ ${j ? '≤' : '&lt;'} ${MO.g(b)}`)).join(' or ');
  kinds.ineq = {
    check(a, r) {
      const s = String((r && r.s) || '').trim(); if (!s) return empty('Type an inequality first, like x > 3.'); const g = readIneq(s); if (g === 'work') return nudge('Keep going until the letter is alone on one side, like x > 3.'); if (!g) return nudge(CANT + 'Try something like x > 3 or −2 ≤ x < 5.');
      const w = readIneq(a.s); if (g.x && w.x && g.x !== w.x) return nudge(`Use the letter ${w.x}.`); if (eqIneq(g.l, w.l)) return ok(); const t = a.t.find(t => eqIneq(g.l, readIneq(t.e).l)); if (t) return miss(t.say, t.tag);
      if (eqIneq(g.l, w.l, true)) return miss('Right numbers. Does the endpoint itself work? Test it.', 'ineq-end');
      const e = w.l[0], h = g.l[0]; if (w.l.length === 1 && g.l.length === 1 && !isFinite(e[0]) !== !isFinite(h[0]) && !isFinite(e[2]) !== !isFinite(h[2]) && eqEnd(isFinite(e[0]) ? e[0] : e[2], isFinite(h[0]) ? h[0] : h[2])) return miss('Right number, but it points the wrong way. Test a number on each side.', 'ineq-flip'); return miss(null);
    },
    key: a => ({ s: a.s }), say: (a, r) => { const g = readIneq(r.s || ''); return g && g.l ? MO.t(sayIneq(g.l, g.x || 'x')) : MO.esc(r.s || '(blank)'); }, sayKey: a => { const g = readIneq(a.s); return MO.t(sayIneq(g.l, g.x)); }
  };

  /* A graph drawn by moving points on a grid: one point, a line through two, or a parabola from its vertex and one more */
  const shapeOf = MO.shapeOf = (kind, g) => { if (kind === 'point') return { p: g[0] }; const [[a, b], [c, d]] = g; if (kind === 'line') return a === c ? (b === d ? null : { x: a }) : { m: (d - b) / (c - a), b: b - (d - b) / (c - a) * a }; return a === c ? null : { a: (d - b) / (c - a) / (c - a), h: a, v: b }; };
  const eqShape = (A, B) => A && B && ['p', 'x', 'm', 'b', 'a', 'h', 'v'].every(k => (k === 'p' ? !A.p === !B.p && (!A.p || eqPt(A.p, B.p)) : (A[k] === undefined) === (B[k] === undefined) && (A[k] === undefined || near(A[k], B[k], 1e-6))));
  const pick = a => (a.shape === 'point' ? { p: a.p } : a.shape === 'line' ? { m: a.m, b: a.b } : { a: a.a, h: a.h, v: a.v });
  const START = { point: [[0, 0]], line: [[-2, 0], [2, 0]], parab: [[0, 0], [1, 1]] }; MO.graphStart = a => START[a.shape].map(p => p.slice());
  kinds.graph = {
    check(a, r) {
      if (!r || !r.g) return empty(a.shape === 'point' ? 'Drag the point to where it belongs.' : 'Drag the points to draw your graph.'); const G = shapeOf(a.shape, r.g), W = pick(a); if (!G) return nudge(a.shape === 'line' ? 'Pull the two points apart to make a line.' : 'Move the second point to one side of the vertex.');
      if (eqShape(G, W)) return ok(); const t = a.t.find(t => eqShape(G, t.e)); if (t) return miss(t.say, t.tag);
      if (a.shape === 'point') return ptSlip(G.p, W.p) || miss(null);
      if (a.shape === 'line') { if (G.x !== undefined) return miss('A straight-up line has no slope at all.', 'slope-flip'); if (near(G.m, W.m, 1e-6)) return miss('The steepness is right. Check where it crosses the $y$-axis.', 'intercept'); if (near(G.m, -W.m, 1e-6)) return miss('It has the right steepness but tilts the wrong way.', 'slope-sign'); if (W.m && near(G.m, 1 / W.m, 1e-6)) return miss('The slope is upside down. Rise goes over run.', 'slope-flip'); return miss(near(G.b, W.b, 1e-6) ? 'It crosses the $y$-axis in the right place. Count the rise and the run again.' : null); }
      if (G.h === W.h && G.v === W.v) return near(G.a, -W.a, 1e-6) ? miss('Right vertex. Should it open up or down?', 'sign-slip') : miss('Right vertex. Go one step sideways: how far up or down should the graph be?', 'stretch'); if (G.h === -W.h && G.v === W.v && W.h) return miss('The vertex has moved sideways the wrong way. What value of $x$ makes the bracket zero?', 'shift-way'); return miss(null);
    },
    key(a) {
      if (a.shape === 'point') return { g: [a.p.slice()] }; const f = a.shape === 'line' ? x => a.m * x + a.b : x => a.a * (x - a.h) * (x - a.h) + a.v, good = []; if (a.shape === 'parab') good.push([a.h, a.v]);
      for (let k = 0; k <= 2 * a.r && good.length < 2; k++) { const x = (a.shape === 'parab' ? a.h : 0) + (k % 2 ? (k + 1) / 2 : -k / 2), y = MO.clean(f(x)); if (Math.abs(x) <= a.r && Math.abs(y) <= a.r && Number.isInteger(y) && !good.some(p => p[0] === x)) good.push([x, y]); } return { g: good };
    },
    say(a, r) { if (!r.g) return '(blank)'; return a.shape === 'point' ? ptSay(r.g[0]) : a.shape === 'line' ? `a line through ${ptSay(r.g[0])} and ${ptSay(r.g[1])}` : `a parabola with vertex ${ptSay(r.g[0])} through ${ptSay(r.g[1])}`; },
    sayKey: a => (a.show ? MO.t(a.show) : kinds.graph.say(a, kinds.graph.key(a)))
  };
})(typeof window !== 'undefined' ? window : globalThis);

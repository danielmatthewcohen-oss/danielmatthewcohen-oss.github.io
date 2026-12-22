/* Momentum: shared helpers.
   Nothing here touches the page when it loads, so the Node tests can run the same file. */
(function (root) {
  'use strict';
  const MO = root.MO = root.MO || {};
  const NB = '\u00a0';

  /* ---------- seeded random numbers: one seed always rebuilds the same problem ---------- */
  MO.clean = x => Number(x.toPrecision(12));
  MO.hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  MO.rng = function (seed) {
    let a = seed >>> 0;
    const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const R = {
      f,
      int: (lo, hi) => lo + Math.floor(f() * (hi - lo + 1)),
      step: (lo, hi, s) => MO.clean(lo + s * R.int(0, Math.round((hi - lo) / s))),
      pick: list => list[R.int(0, list.length - 1)],
      shuffle(list) { const b = list.slice(); for (let i = b.length - 1; i > 0; i--) { const j = R.int(0, i); [b[i], b[j]] = [b[j], b[i]]; } return b; },
      some: (list, n) => R.shuffle(list).slice(0, n),
      sign: () => (f() < 0.5 ? -1 : 1),
      chance: p => f() < p
    };
    return R;
  };
  MO.seed = () => Math.floor(Math.random() * 1e9);

  /* ---------- writing numbers ---------- */
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  const minus = s => String(s).replace(/-/g, '−');
  const commas = s => { const [i, d] = String(s).split('.'); const n = i.replace('-', ''); return (n.length > 4 ? i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : i) + (d === undefined ? '' : '.' + d); };
  MO.sup = n => String(n).replace(/-/g, '⁻').replace(/\d/g, d => SUP[d]);
  MO.sci = (x, sf = 3) => { const [m, e] = (sf ? x.toExponential(sf - 1) : x.toExponential()).split('e'); return minus(m) + NB + '×' + NB + '10<sup>' + minus(+e) + '</sup>'; };
  // a result, shown to a fixed number of significant figures
  MO.n = function (x, sf = 3) {
    if (!isFinite(x)) return String(x);
    if (Math.abs(x) < 1e-12 && Math.abs(x) >= 0 && x === 0) return '0';
    const a = Math.abs(x);
    if (a >= 1e6 || a < 1e-3) return MO.sci(x, sf);
    const p = Number(x.toPrecision(sf));
    return minus(commas(p.toFixed(Math.max(0, sf - 1 - Math.floor(Math.log10(Math.abs(p)) + 1e-12)))));
  };
  // a given value, shown exactly as it was chosen
  MO.g = function (x) {
    if (x === 0) return '0';
    const a = Math.abs(x);
    return a >= 1e6 || a < 1e-3 ? MO.sci(MO.clean(x), 0) : minus(commas(MO.clean(x)));
  };
  // a unit such as kg*m/s^2, written the way a textbook prints it
  MO.pu = u => String(u || '').replace(/\^?(-?\d+)/g, (_, d) => MO.sup(d)).replace(/\*/g, '·').replace(/\bdeg\b/g, '°').replace(/\bohm\b/g, 'Ω').replace(/degC/g, '°C').replace(/^u([A-Z])/, 'µ$1').replace(/\bum\b/g, 'µm');
  const withUnit = (s, u) => (u ? s + (/^deg$|^°$/.test(u) ? '' : NB) + '<span class="u">' + MO.pu(u) + '</span>' : s);
  MO.q = (x, u) => withUnit(MO.g(x), u);
  MO.r = (x, u, sf = 3) => withUnit(MO.n(x, sf), u);
  MO.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  MO.plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');

  /* ---------- a small equation language: frac{a}{b}, sqrt{x}, v_0, x^2, lim{x→2}, int{0}{3} ---------- */
  const UPRIGHT = new Set('sin cos tan net max min top mol PE KE total new old if and or so then is the of for with left right up down in out per part whole mass moles volume before after heat gained lost avg percent yield actual theoretical protons neutrons electrons charge density distance time speed slope rise run area each ln log lim base height adjacent opposite hypotenuse circumference radius diameter mean median outcomes favorable length width original amount rate years number small big perimeter arc sector angle side'.split(' '));
  MO.eq = function (s) {
    let i = 0;
    const braced = () => { while (s[i] === ' ') i++; if (s[i] === '{') { i++; const r = run('}'); i++; return r; } return atom(true); };
    function run(end) { let o = ''; while (i < s.length && s[i] !== end) o += atom(); return o; }
    function atom(sub) {
      if (s.startsWith('frac{', i)) { i += 4; const a = braced(), b = braced(); return `<span class="fr"><span>${a}</span><span>${b}</span></span>`; }
      if (s.startsWith('sqrt{', i)) { i += 4; return `<span class="rt">√<span>${braced()}</span></span>`; }
      if (s.startsWith('lim{', i)) { i += 3; return `<span class="lm"><span>lim</span><span>${braced()}</span></span>`; }
      if (s.startsWith('int{', i)) { i += 3; const a = braced(), b = braced(); return `<span class="ig">∫<span><span>${b}</span><span>${a}</span></span></span>`; }
      const c = s[i];
      if (c === '_' || c === '^') { i++; const t = c === '_' ? 'sub' : 'sup'; return `<${t}>${braced()}</${t}>`; }
      if (c === '<') { // finished HTML, such as a number with its unit, passes straight through
        let j = s.indexOf('>', i) + 1;
        if (s.startsWith('<span class="u"', i)) j = s.indexOf('</span>', i) + 7; else if (s.startsWith('<sup>', i)) j = s.indexOf('</sup>', i) + 6;
        const r = s.slice(i, j); i = j; return r;
      }
      if (c === '&') { const j = s.indexOf(';', i) + 1; if (j > 0 && j - i < 9) { const r = s.slice(i, j); i = j; return r; } }
      const w = /^[A-Za-z]+/.exec(s.slice(i, i + 24));
      if (w) { i += w[0].length; return UPRIGHT.has(w[0]) || (sub && w[0].length > 1) ? w[0] : `<i>${w[0]}</i>`; }
      const d = sub && /^\d+/.exec(s.slice(i, i + 8)); if (d) { i += d[0].length; return d[0]; }
      i++; return c === '-' ? '−' : c === '*' ? '·' : c;
    }
    return run('\u0000');
  };
  // prose with $inline$ and $$display$$ equations and **bold**
  MO.t = s => String(s == null ? '' : s)
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, e) => `<span class="eqn">${MO.eq(e)}</span>`)
    .replace(/\$([^$]+?)\$/g, (_, e) => `<span class="m">${MO.eq(e)}</span>`)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

  /* ---------- reading what a student typed ---------- */
  MO.normal = raw => String(raw == null ? '' : raw).trim()
    .replace(/[−–—]/g, '-').replace(/\*\*/g, '^').replace(/[×⋅∙✕·]/g, '*').replace(/÷/g, '/').replace(/\u00a0/g, ' ')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, m => '^' + [...m].map(c => (c === '⁻' ? '-' : c === '⁺' ? '' : SUP.indexOf(c))).join(''))
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
    .replace(/([\d)])\s*[xX]\s*(?=[\d(])/g, '$1*');

  // Reads "12.5", "3.2e5", "3.2 x 10^-5", "sqrt(2*9.8*5)" or "12.5 m/s". Returns {v, rest} or null.
  MO.parseNumber = function (raw) {
    const s = MO.normal(raw); let i = 0;
    const skip = () => { while (s[i] === ' ') i++; }, no = () => { throw MO.parseNumber; };
    function atom() {
      skip(); const at = s.slice(i);
      let m = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+(?![A-Za-z]))?/.exec(at);
      if (m) { i += m[0].length; return Number(m[0]); }
      m = /^(sqrt|√|sin|cos|tan)\s*/.exec(at);
      if (m) { i += m[0].length; const x = atom(), d = Math.PI / 180; return m[1] === 'sin' ? Math.sin(x * d) : m[1] === 'cos' ? Math.cos(x * d) : m[1] === 'tan' ? Math.tan(x * d) : Math.sqrt(x); }
      m = /^(pi\b|π)/.exec(at); if (m) { i += m[0].length; return Math.PI; }
      if (s[i] === '(') { i++; const v = sum(); skip(); if (s[i] !== ')') no(); i++; return v; }
      return no();
    }
    function power() { const b = atom(), k = i; skip(); if (s[i] === '^') { i++; try { return Math.pow(b, unary()); } catch (e) { if (e !== MO.parseNumber) throw e; } } i = k; return b; }
    function unary() { skip(); if (s[i] === '-') { i++; return -unary(); } if (s[i] === '+') { i++; return unary(); } return power(); }
    const chain = (next, ops) => () => {
      let v = next();
      for (;;) {
        const k = i; skip(); const o = s[i];
        if (!ops.includes(o) && !(o === '(' && ops.includes('*'))) { i = k; return v; }
        if (o !== '(') i++;
        try { const w = next(); v = o === '+' ? v + w : o === '-' ? v - w : o === '/' ? v / w : v * w; } catch (e) { if (e !== MO.parseNumber) throw e; i = k; return v; }
      }
    };
    const product = chain(unary, ['*', '/']), sum = chain(product, ['+', '-']);
    try { const v = sum(); return isFinite(v) ? { v, rest: s.slice(i).trim() } : null; } catch (e) { if (e !== MO.parseNumber) throw e; return null; }
  };
  // Is it written as a × 10^n? Gives back the two pieces.
  MO.sciForm = raw => { const m = /^(-?(?:\d+\.?\d*|\.\d+))\s*(?:[eE]|\*\s*10\s*\^)\s*\(?\s*([+-]?\d+)\s*\)?$/.exec(MO.normal(raw)); return m && { a: Number(m[1]), e: Number(m[2]), digits: m[1] }; };
  MO.countSF = function (raw) {
    const f = MO.sciForm(raw); let s = (f ? f.digits : MO.normal(raw)).replace(/[^0-9.]/g, '');
    if (!/[1-9]/.test(s)) return s.includes('.') ? s.split('.')[1].length || 1 : 1;
    s = s.replace(/^[0.]+/, m => (m.includes('.') ? '.' : ''));
    if (s.startsWith('.')) return s.slice(1).length;
    return s.includes('.') ? s.replace('.', '').length : s.replace(/0+$/, '').length;
  };

  /* ---------- chemistry: formulas ---------- */
  // "Ca(OH)2" → {Ca:1, O:2, H:2}
  MO.atoms = function (f) {
    let i = 0;
    const count = () => { const m = /^\d+/.exec(f.slice(i)); if (!m) return 1; i += m[0].length; return +m[0]; };
    function part() {
      const o = {};
      while (i < f.length && f[i] !== ')') {
        if (f[i] === '(') { i++; const inner = part(); i++; const k = count(); for (const e in inner) o[e] = (o[e] || 0) + inner[e] * k; continue; }
        const m = /^[A-Z][a-z]?/.exec(f.slice(i)); if (!m) throw new Error('bad formula ' + f);
        i += m[0].length; const k = count(); o[m[0]] = (o[m[0]] || 0) + k;
      }
      return o;
    }
    return part();
  };
  MO.cf = f => '<span class="cf">' + f.replace(/\d+/g, '<sub>$&</sub>') + '</span>';
  MO.molar = f => { const a = MO.atoms(f); return Object.keys(a).reduce((t, e) => t + a[e] * MO.el[e].m, 0); };

  MO.gcd = (a, b) => (b ? MO.gcd(b, a % b) : Math.abs(a));
  MO.rad = d => d * Math.PI / 180;
  MO.sin = d => Math.sin(MO.rad(d));
  MO.cos = d => Math.cos(MO.rad(d));
  MO.tan = d => Math.tan(MO.rad(d));
  MO.deg = r => r * 180 / Math.PI;
  MO.G = 9.8;
})(typeof window !== 'undefined' ? window : globalThis);

/* Momentum: units with real dimensional analysis.
   "54 km/h", "15 m/s" and "15 m*s^-1" are the same answer; "15 J" is not, and the page can say why. */
(function (root) {
  'use strict';
  const MO = root.MO = root.MO || {};
  const T = Object.create(null), LOOSE = Object.create(null);
  const dim = o => ['m', 'kg', 's', 'A', 'K', 'mol'].map(k => o[k] || 0);
  // names, size in SI, dimensions, takes metric prefixes?, zero offset (for °C)
  function def(names, f, d, pre, off) { names.split(' ').forEach(n => { T[n] = { f, d: dim(d), pre: !!pre, off: off || 0 }; }); }
  const E = { kg: 1, m: 2, s: -2 }, P = { kg: 1, m: -1, s: -2 }, V = { m: 3 }, NONE = {};
  def('m meter meters metre metres', 1, { m: 1 }, 1);
  def('g gram grams', 1e-3, { kg: 1 }, 1);
  def('s sec secs second seconds', 1, { s: 1 }, 1);
  def('A amp amps ampere amperes', 1, { A: 1 }, 1);
  def('K kelvin kelvins', 1, { K: 1 }, 1);
  def('mol mole moles mols', 1, { mol: 1 }, 1);
  def('°C degC celsius Celsius ℃', 1, { K: 1 }, 0, 273.15);
  def('N newton newtons', 1, { kg: 1, m: 1, s: -2 }, 1);
  def('J joule joules', 1, E, 1);
  def('W watt watts', 1, { kg: 1, m: 2, s: -3 }, 1);
  def('Pa pascal pascals', 1, P, 1);
  def('Hz hertz', 1, { s: -1 }, 1);
  def('C coulomb coulombs', 1, { A: 1, s: 1 }, 1);
  def('V volt volts', 1, { kg: 1, m: 2, s: -3, A: -1 }, 1);
  def('ohm ohms Ohm Ohms Ω Ω', 1, { kg: 1, m: 2, s: -3, A: -2 }, 1);
  def('L l liter liters litre litres', 1e-3, V, 1);
  def('M molar', 1000, { mol: 1, m: -3 }, 1);
  def('cc', 1e-6, V);
  def('min mins minute minutes', 60, { s: 1 });
  def('h hr hrs hour hours', 3600, { s: 1 });
  def('d day days', 86400, { s: 1 });
  def('wk week weeks', 604800, { s: 1 });
  def('y yr yrs year years', 31557600, { s: 1 });
  def('in inch inches', 0.0254, { m: 1 });
  def('ft foot feet', 0.3048, { m: 1 });
  def('yd yard yards', 0.9144, { m: 1 });
  def('mi mile miles', 1609.344, { m: 1 });
  def('mph', 0.44704, { m: 1, s: -1 });
  def('kph kmh', 1 / 3.6, { m: 1, s: -1 });
  def('lb lbs pound pounds', 0.45359237, { kg: 1 });
  def('atm', 101325, P);
  def('mmHg torr Torr', 133.322, P);
  def('bar', 1e5, P, 1);
  def('eV', 1.602e-19, E, 1);
  def('cal', 4.184, E, 1);
  def('Cal', 4184, E);
  def('Wh', 3600, E, 1);
  def('hp', 745.7, { kg: 1, m: 2, s: -3 });
  def('amu u Da', 1.66054e-27, { kg: 1 });
  def('deg ° degree degrees', Math.PI / 180, NONE);
  def('rad radian radians', 1, NONE);
  def('%', 0.01, NONE);
  def('molecules molecule atoms atom particles particle electrons electron times', 1, NONE);
  const SHORT = { G: 1e9, M: 1e6, k: 1e3, d: 0.1, c: 0.01, m: 1e-3, u: 1e-6, 'µ': 1e-6, 'μ': 1e-6, n: 1e-9, p: 1e-12 };
  const LONG = { giga: 1e9, mega: 1e6, kilo: 1e3, centi: 0.01, milli: 1e-3, micro: 1e-6, nano: 1e-9, pico: 1e-12 };
  'kg km cm mm nm Hz kHz J kJ Pa kPa atm N kN W kW V mL L mol ohm min mph km/h'.split(' ').forEach(n => { LOOSE[n.toLowerCase()] = n; });

  function look(name) {
    if (T[name]) return { ...T[name], base: name };
    for (const p in LONG) if (name.startsWith(p) && T[name.slice(p.length)]) { const u = T[name.slice(p.length)]; return { ...u, f: u.f * LONG[p], base: name }; }
    const p = SHORT[name[0]], u = p && T[name.slice(1)];
    if (u && u.pre) return { ...u, f: u.f * p, base: name };
    const loose = LOOSE[name.toLowerCase()];
    return loose && loose !== name ? look(loose) : null;
  }

  MO.parseUnit = function (raw) {
    const s = MO.normal(raw).replace(/\bper\b/g, '/').replace(/\bsquared\b/g, '^2').replace(/\bcubed\b/g, '^3').replace(/\s*([*/^()])\s*/g, '$1').trim();
    if (!s) return null;
    let i = 0;
    const no = () => { throw MO.parseUnit; };
    const exp = () => { const m = /^\^?\(?(-?\d+)\)?/.exec(s.slice(i)); if (!m) return 1; i += m[0].length; return +m[1]; };
    const pow = (u, k) => (k === 1 ? u : { f: Math.pow(u.f, k), d: u.d.map(x => x * k), off: 0 });
    function item() {
      if (s[i] === '(') { i++; const u = list(); if (s[i] !== ')') no(); i++; return pow(u, /^\^/.test(s.slice(i)) ? exp() : 1); }
      if (s[i] === '1' && s[i + 1] === '/') { i++; return { f: 1, d: dim(NONE), off: 0 }; }
      const m = /^[A-Za-zµμΩΩ°℃%]+/.exec(s.slice(i)); if (!m) no();
      const u = look(m[0]); if (!u) no();
      i += m[0].length; return pow(u, exp());
    }
    function list() {
      let u = item();
      while (i < s.length && s[i] !== ')') {
        let o = '*'; if ('*/ '.includes(s[i])) { o = s[i]; i++; } else no();
        const w = item(), g = o === '/' ? -1 : 1;
        u = { f: u.f * Math.pow(w.f, g), d: u.d.map((x, k) => x + g * w.d[k]), off: 0 };
      }
      return u;
    }
    try { const u = list(); if (i < s.length) no(); return u; } catch (e) { if (e !== MO.parseUnit) throw e; return null; }
  };
  const cache = Object.create(null);
  MO.unitOf = u => cache[u] || (cache[u] = MO.parseUnit(u) || (() => { throw new Error('unknown unit ' + u); })());
  MO.toSI = (v, unit) => (v + (unit.off || 0)) * unit.f;
  MO.sameKind = (a, b) => a.d.every((x, k) => x === b.d[k]);
  MO.convert = (v, from, to) => { const a = MO.unitOf(from), b = MO.unitOf(to); return MO.toSI(v, a) / b.f - (b.off || 0); };

  const KINDS = {};
  [['a length', 'm'], ['a mass', 'kg'], ['a time', 's'], ['a speed', 'm/s'], ['an acceleration', 'm/s^2'], ['a force', 'N'], ['energy', 'J'], ['power', 'W'], ['pressure', 'Pa'], ['an area', 'm^2'], ['a volume', 'm^3'],
    ['a density', 'kg/m^3'], ['momentum', 'kg*m/s'], ['charge', 'C'], ['current', 'A'], ['voltage', 'V'], ['resistance', 'ohm'], ['a frequency', 'Hz'], ['a temperature', 'K'], ['an amount in moles', 'mol'],
    ['a molar mass', 'g/mol'], ['a concentration', 'mol/L'], ['a plain number or an angle', 'deg'], ['mass times distance', 'kg*m'], ['a spring constant', 'N/m']].forEach(([n, u]) => { const k = MO.parseUnit(u).d.join(); if (!KINDS[k]) KINDS[k] = n; });
  MO.kindOf = unit => KINDS[unit.d.join()] || null;

  // Unit choices shown as buttons: the right one, another size of it, and tempting wrong kinds.
  const FAMILY = {
    'm/s': ['m/s', 'm/s^2', 'm', 'km/h'], 'm/s^2': ['m/s^2', 'm/s', 'N', 'm'], m: ['m', 'cm', 'm/s', 's'], s: ['s', 'min', 'm/s', 'm'], N: ['N', 'kg', 'J', 'm/s^2'], kg: ['kg', 'N', 'g', 'kg*m/s'],
    J: ['J', 'W', 'N', 'kJ'], W: ['W', 'J', 'N', 'kW'], 'kg*m/s': ['kg*m/s', 'N', 'J', 'm/s'], 'N*s': ['N*s', 'N', 'J', 'm/s'], Hz: ['Hz', 's', 'm', 'm/s'], V: ['V', 'A', 'ohm', 'W'], A: ['A', 'V', 'ohm', 'W'], ohm: ['ohm', 'V', 'A', 'W'],
    mol: ['mol', 'g', 'g/mol', 'mol/L'], g: ['g', 'mol', 'g/mol', 'kg'], 'g/mol': ['g/mol', 'mol', 'g', 'mol/L'], 'mol/L': ['mol/L', 'mol', 'g/mol', 'L'], L: ['L', 'mL', 'atm', 'mol'], mL: ['mL', 'L', 'mol/L', 'g'], atm: ['atm', 'L', 'K', 'kPa'], kPa: ['kPa', 'atm', 'L', 'K'], K: ['K', '°C', 'atm', 'L'],
    deg: ['deg', 'm', 'N', 'm/s'], C: ['C', 'N', 'A', 'V'], 'kg/m^3': ['kg/m^3', 'g/cm^3', 'kg', 'm^3'], 'g/cm^3': ['g/cm^3', 'g', 'cm^3', 'kg/m^3'], cm: ['cm', 'm', 'cm^2', 's'], 'N/m': ['N/m', 'N', 'J', 'm']
  };
  MO.unitChoices = function (u) {
    if (FAMILY[u]) return FAMILY[u].slice();
    const hit = Object.keys(FAMILY).find(k => k !== u && MO.sameKind(MO.unitOf(k), MO.unitOf(u)));
    return [u].concat((hit ? FAMILY[hit] : ['m', 's', 'kg']).filter(x => x !== u)).slice(0, 4);
  };
})(typeof window !== 'undefined' ? window : globalThis);

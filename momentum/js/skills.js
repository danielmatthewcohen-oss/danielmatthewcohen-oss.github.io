/* Momentum content: the tools every science class leans on. */
(function (root) {
  'use strict';
  const MO = root.MO, { num, int, mc, trap, q, r, n, g, clean, bank, fig: F } = MO;
  // 452 and an exponent → "0.0000452" or "45,200,000", with every zero shown
  const dec = (digits, e) => { const k = digits.length; if (e < 0) return '0.' + '0'.repeat(-e - 1) + digits; if (e >= k - 1) return (digits + '0'.repeat(e - k + 1)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); return digits.slice(0, e + 1) + '.' + digits.slice(e + 1); };
  const sciT = (m, e) => `${m} × 10<sup>${String(e).replace('-', '−')}</sup>`;

  MO.unit({ id: 'tools', name: 'Science tools', color: 'teal', blurb: 'Numbers, units and data: the moves that every other topic borrows.' });

  /* ------------------------------------------------------------------ */
  MO.topic({
    id: 'powers', unit: 'tools', name: 'Powers of ten', sub: 'Scientific notation and metric prefixes',
    lab: { sim: 'zoom', mode: 'zoom' },
    flip: [
      { h: 'One digit, a point, and a power of ten', p: 'Scientific notation writes any number as something from 1 up to 10, times a power of ten. 45,000 is 4.5 × 10⁴. The exponent counts how many places the decimal point moved.', c: { q: 'Which one is written in scientific notation?', o: [['3.6 × 10⁵', true, 'Yes. 3.6 is between 1 and 10.'], ['36 × 10⁴', false, 'Same size, but 36 isn’t between 1 and 10.'], ['0.36 × 10⁶', false, 'Same size, but 0.36 is less than 1.']] } },
      { h: 'Negative means small, not below zero', p: 'A negative exponent means dividing by tens. 10⁻³ is one thousandth. The number is still positive, just smaller than 1.', c: { q: 'Which is bigger: 2 × 10⁻⁵ or 9 × 10⁻⁷?', o: [['2 × 10⁻⁵', true, 'Yes. Compare the exponents first: −5 is bigger than −7.'], ['9 × 10⁻⁷', false, 'The 9 is bigger, but the power of ten matters far more.'], ['They are equal', false, 'Write them out as decimals and compare.']] } },
      { h: 'Prefixes are powers of ten with names', p: 'Kilo means × 10³. Milli means × 10⁻³. Micro is 10⁻⁶ and nano is 10⁻⁹. Swap the letter for the power, and the conversion is done.', c: { q: '5 ms is the same as…', o: [['0.005 s', true, 'Yes. Milli means a thousandth.'], ['5,000 s', false, 'A millisecond is much shorter than a second.'], ['0.05 s', false, 'That is centi. Milli is a thousandth.']] } }
    ],
    think: {
      name: 'A lifetime of heartbeats', task: '**About how many times will your heart beat in your whole life?** No looking anything up. Agree on each guess as a group, write your answer in scientific notation, and say which guess you trust least.',
      a: num(3e9, null, { label: 'Your estimate', tol: 0.75 }),
      keep: ['How could you find out how often it beats, right now?', 'How many minutes are there in a year? Can you get close without a calculator?', 'If one of your guesses is off by a factor of 2, what happens to the answer?'],
      more: ['How many breaths is that? Do you need to start over?', 'A mouse’s heart beats about 600 times a minute and it lives about 3 years. How does it compare with you?', 'How many bathtubs of blood does your heart move in a year?'],
      wrap: 'About 70 beats a minute × 5 × 10⁵ minutes in a year × 80 years ≈ 3 × 10⁹. Anything from 1 to 5 billion is a good estimate. With this many guesses, only the power of ten is worth trusting.'
    },
    slices: [
      { id: 'to', name: 'Into scientific notation', can: 'write any number in scientific notation', gen(R) {
        const k = R.int(2, 3), m = R.int(k === 2 ? 11 : 101, k === 2 ? 99 : 999), ds = String(m % 10 ? m : m + 1), e = R.chance(0.5) ? R.int(3, 9) : -R.int(2, 8), a = ds[0] + '.' + ds.slice(1), v = Number(a + 'e' + e);
        return { q: `Write ${dec(ds, e)} in scientific notation.`, a: num(v, null, { form: 'sci', dig: k - 1, tol: 0.001 }), traps: [trap(Number(a + 'e' + -e), 'power-sign', e < 0 ? 'Your exponent says it is a big number. This one is smaller than 1.' : 'Your exponent says it is smaller than 1. This one is big.'), trap(Number(a + 'e' + (e + 1)), 'power-count', 'One place too many. Count the jumps again.'), trap(Number(a + 'e' + (e - 1)), 'power-count', 'One place off. Count the jumps again.')],
          hints: ['Where does the decimal point have to land so only one digit is in front of it?', 'Count the jumps. Big numbers get a positive exponent. Numbers below 1 get a negative one.'], sol: [`Put the point after the first digit: ${a}.`, `That is ${Math.abs(e)} jumps, and the number is ${e < 0 ? 'smaller than 1, so the exponent is negative' : 'bigger than 10, so the exponent is positive'}.`, sciT(a, e)] };
      } },
      { id: 'from', name: 'Back to a plain number', can: 'turn scientific notation into a decimal', gen(R) {
        const k = R.int(2, 3), m = R.int(k === 2 ? 11 : 101, k === 2 ? 99 : 999), ds = String(m % 10 ? m : m + 1), e = R.chance(0.45) ? R.int(3, 7) : -R.int(2, 6), a = ds[0] + '.' + ds.slice(1), v = Number(a + 'e' + e);
        return { q: `Write ${sciT(a, e)} as an ordinary decimal number.`, a: num(v, null, { form: 'std', tol: 0.001, show: dec(ds, e) }), traps: [trap(Number(a + 'e' + -e), 'power-sign', e < 0 ? 'A negative exponent makes the number smaller than 1.' : 'A positive exponent makes the number bigger.'), trap(Number(a + 'e' + (e - 1)), 'power-count', 'One place off. Count the jumps from the decimal point.'), trap(Number(a + 'e' + (e + 1)), 'power-count', 'One place off. Count the jumps from the decimal point.')],
          hints: ['Will the answer be bigger or smaller than 1?', 'Move the decimal point one place for each power of ten.'], sol: [`The exponent is ${String(e).replace('-', '−')}, so move the point ${Math.abs(e)} places to the ${e < 0 ? 'left' : 'right'}.`, dec(ds, e)] };
      } },
      { id: 'times', name: 'Multiply and divide', can: 'calculate with powers of ten', gen(R) {
        const a = R.step(1.2, 9, 0.2), b = R.pick([2, 2.5, 3, 4, 5, 6, 8]), nz = (lo, hi) => { let k; do k = R.int(lo, hi); while (k === 0 || k === 1); return k; }, x = nz(-8, 9), y = nz(-7, 8), div = R.chance(0.5), v = div ? a / b * Math.pow(10, x - y) : a * b * Math.pow(10, x + y), c = clean(div ? a / b : a * b), z = div ? x - y : x + y, s = x => String(x).replace('-', '−');
        const wrongE = div ? x + y : x - y, traps = [trap(c * Math.pow(10, wrongE), 'exp-rule', div ? 'When you divide, subtract the exponents.' : 'When you multiply, add the exponents.')]; if (!div) traps.push(trap(c * Math.pow(10, x * y), 'exp-rule', 'Add the exponents. Don’t multiply them.'));
        return { q: div ? `Divide: $frac{${sciT(g(a), x)}}{${sciT(g(b), y)}}$. Give your answer in scientific notation.` : `Multiply: (${sciT(g(a), x)})(${sciT(g(b), y)}). Give your answer in scientific notation.`, a: num(v, null, { form: 'sci', tol: 0.008 }), traps: traps.filter(t => Math.abs(t.v / v - 1) > 0.05 && isFinite(t.v) && t.v > 1e-60 && t.v < 1e60),
          hints: ['Can you deal with the front numbers and the powers of ten separately?', div ? 'Divide the fronts. Subtract the exponents. Then fix the front so it is between 1 and 10.' : 'Multiply the fronts. Add the exponents. Then fix the front so it is between 1 and 10.'], sol: [`Fronts: ${g(a)} ${div ? '÷' : '×'} ${g(b)} = ${g(Number(c.toPrecision(4)))}.`, `Exponents: ${s(x)} ${div ? '−' : '+'} ${y < 0 ? '(' + s(y) + ')' : y} = ${s(z)}.`, `${c >= 10 || c < 1 ? 'Move the point so the front is between 1 and 10: ' : ''}${MO.sci(v, 3)}`] };
      } },
      { id: 'prefix', name: 'Metric prefixes', can: 'convert between metric prefixes', gen(R) {
        const base = R.pick(['m', 'g', 's', 'J', 'W', 'V', 'L']), P = { G: 9, M: 6, k: 3, '': 0, c: -2, m: -3, u: -6, n: -9 }, sets = { m: ['k', '', 'c', 'm', 'u', 'n'], g: ['k', '', 'm', 'u'], s: ['', 'm', 'u', 'n'], J: ['M', 'k', '', 'm'], W: ['G', 'M', 'k', '', 'm'], V: ['k', '', 'm', 'u'], L: ['', 'm', 'u'] }[base], [p1, p2] = R.some(sets, 2), k = P[p1] - P[p2], x = R.pick([R.step(1.1, 9.9, 0.1), R.int(12, 950), R.step(0.02, 0.95, 0.01)]), v = x * Math.pow(10, k);
        const nm = { G: 'giga', M: 'mega', k: 'kilo', c: 'centi', m: 'milli', u: 'micro', n: 'nano' }, say = p => (p ? `${nm[p]} means 10<sup>${String(P[p]).replace('-', '−')}</sup>` : 'no prefix means 10<sup>0</sup>');
        return { q: `Convert ${q(x, p1 + base)} to ${MO.pu(p2 + base)}.`, a: num(clean(v), p2 + base, { fix: true, tol: 0.005, exact: true }), traps: [trap(x * Math.pow(10, -k), 'convert-flip', `You went the wrong way. ${k > 0 ? 'The new unit is smaller, so you need more of them.' : 'The new unit is bigger, so you need fewer of them.'}`)],
          hints: ['Which unit is bigger? Will you need more of the new one, or fewer?', 'Swap each prefix for its power of ten, then subtract the exponents.'], sol: [`${say(p1)[0].toUpperCase() + say(p1).slice(1)}, and ${say(p2)}.`, `Going from ${MO.pu(p1 + base)} to ${MO.pu(p2 + base)} multiplies by 10<sup>${String(k).replace('-', '−')}</sup>.`, `${g(x)} × 10<sup>${String(k).replace('-', '−')}</sup> = ${q(clean(v), p2 + base)}`] };
      } }
    ],
    notes: {
      big: ['In scientific notation, the front number is at least [[1|one]] and less than [[10|ten]].', 'A negative exponent means the number is [[smaller|less]] than 1.', 'To multiply powers of ten, [[add]] the exponents. To divide, [[subtract]] them.'],
      eqs: [{ e: 'a × 10^n', of: [['a', 'the front number, 1 up to 10', ''], ['n', 'how many places the point moves', '']] }],
      steps: ['Kilo is 10 to the [[3|three]]. Mega is 10 to the [[6|six]].', 'Milli is 10 to the [[−3|-3]]. Micro is 10 to the [[−6|-6]]. Nano is 10 to the [[−9|-9]].', 'Going to a smaller unit makes the number [[bigger|larger]].']
    }
  });

  /* ------------------------------------------------------------------ */
  MO.topic({
    id: 'units', unit: 'tools', name: 'Converting units', sub: 'Multiply by one, over and over',
    lab: { sim: 'chain', mode: 'chain' },
    flip: [
      { h: 'A conversion is a fraction equal to one', p: '60 seconds and 1 minute are the same amount of time, so 60 s over 1 min equals one. Multiplying by it changes the unit but not the amount.', c: { q: 'You want to turn minutes into seconds. Which fraction do you multiply by?', o: [['60 s over 1 min', true, 'Yes. The minutes cancel and seconds are left.'], ['1 min over 60 s', false, 'Then minutes would be multiplied by minutes. Nothing cancels.'], ['Either one', false, 'Only one of them cancels the minutes.']] } },
      { h: 'Set it up so units cancel', p: 'Write the unit you want to lose on the opposite side of the fraction. If the units come out right, the number will too.', c: { q: 'Your units came out as m²·s. You wanted m/s. What happened?', o: [['One of the fractions is upside down', true, 'Yes. Flip the one that didn’t cancel.'], ['The arithmetic is wrong', false, 'The arithmetic can’t fix the units. Look at the setup.'], ['Nothing, it is fine', false, 'The units are telling you something went wrong.']] } },
      { h: 'Square units need the factor twice', p: 'A square meter is 100 cm along one side and 100 cm along the other, so it holds 10,000 cm². For volume, use the factor three times.', c: { q: 'How many cubic centimeters are in one cubic meter?', o: [['1,000,000', true, 'Yes. 100 × 100 × 100.'], ['100', false, 'That is along just one edge.'], ['10,000', false, 'That covers one face. How many layers are there?']] } }
    ],
    think: {
      name: 'How fast does hair grow?', task: 'Hair grows about **15 cm in a year**. **How many nanometers is that every second?** Then work out how much longer your hair will be when this class ends.',
      a: num(4.75, 'nm/s', { label: 'Growth speed', tol: 0.03 }),
      keep: ['What is the first unit you want to get rid of?', 'Write out the chain with units only, and no numbers. Does it cancel to nm/s?', 'An atom is about 0.1 nm across. Is your answer believable?'],
      more: ['A fingernail grows about 3 mm a month. Is that faster or slower than hair?', 'Continents drift about 2.5 cm a year. How do they compare?', 'Invent the silliest unit you can for this speed, and convert to it.'],
      wrap: '15 cm = 1.5 × 10⁸ nm, and a year is about 3.16 × 10⁷ s, so hair grows about 4.75 nm every second. That is around fifty atoms a second. In a 50-minute class it gains about 0.014 mm.'
    },
    slices: [
      { id: 'one', name: 'One step', can: 'convert with a single factor', gen(R) {
        const c = R.pick([['h', 'min', 60, 0.5, 9, 0.5], ['min', 's', 60, 1.5, 12, 0.5], ['day', 'h', 24, 1.5, 9, 0.5], ['in', 'cm', 2.54, 2, 40, 1], ['mi', 'km', 1.609, 2, 50, 1], ['lb', 'kg', 0.4536, 5, 200, 5], ['ft', 'm', 0.3048, 4, 90, 1]]), x = R.step(c[3], c[4], c[5]), back = R.chance(0.5), from = back ? c[1] : c[0], to = back ? c[0] : c[1], X = back ? Number((x * c[2]).toPrecision(2)) : x, v = back ? X / c[2] : X * c[2];
        const wrong = back ? X * c[2] : X / c[2], fact = `1 ${c[0]} = ${g(c[2])} ${c[1]}`;
        return { q: `Convert ${q(X, from)} to ${to === 'day' ? 'days' : MO.pu(to)}. (${fact})`, a: num(v, to, { fix: true }), traps: [trap(wrong, 'convert-flip', `Your fraction is upside down. Which is longer or heavier, 1 ${from} or 1 ${to}?`)],
          hints: [`Do you expect more ${to === 'day' ? 'days' : to} or fewer?`, `Multiply by a fraction with ${to} on top and ${from} on the bottom.`], sol: [`${q(X, from)} × $frac{${back ? '1' : g(c[2])}<span class="u"> ${to}</span>}{${back ? g(c[2]) : '1'}<span class="u"> ${from}</span>}$`, `= ${r(v, to)}`] };
      } },
      { id: 'speed', name: 'Two units at once', can: 'convert speeds and other rates', gen(R) {
        const w = R.pick(['kmh', 'kmh', 'ms', 'mph', 'sec']);
        if (w === 'kmh') { const x = R.int(15, 160); return { q: `Convert ${q(x, 'km/h')} to m/s.`, a: num(x / 3.6, 'm/s', { fix: true }), traps: [trap(x * 3.6, 'convert-flip', 'One of your fractions is upside down. In one second you go a lot less far than in an hour.'), trap(x * 1000 / 60, 'convert-skip', 'You used 60 once. An hour is 60 minutes of 60 seconds.')], hints: ['Which two units have to change?', '1 km = 1000 m, and 1 h = 3600 s. The hours are on the bottom.'], sol: [`${g(x)} $frac{<span class="u">km</span>}{<span class="u">h</span>}$ × $frac{1000<span class="u"> m</span>}{1<span class="u"> km</span>}$ × $frac{1<span class="u"> h</span>}{3600<span class="u"> s</span>}$`, `= ${r(x / 3.6, 'm/s')}`] }; }
        if (w === 'ms') { const x = R.step(2, 60, 0.5); return { q: `Convert ${q(x, 'm/s')} to km/h.`, a: num(x * 3.6, 'km/h', { fix: true }), traps: [trap(x / 3.6, 'convert-flip', 'One of your fractions is upside down. In a whole hour you go much further.'), trap(x * 60 / 1000, 'convert-skip', 'You used 60 once. An hour has 3,600 seconds.')], hints: ['How far would you go in a whole hour?', 'Multiply by 3600 s in an hour, then divide by 1000 m in a km.'], sol: [`${g(x)} $frac{<span class="u">m</span>}{<span class="u">s</span>}$ × $frac{3600<span class="u"> s</span>}{1<span class="u"> h</span>}$ × $frac{1<span class="u"> km</span>}{1000<span class="u"> m</span>}$`, `= ${r(x * 3.6, 'km/h')}`] }; }
        if (w === 'mph') { const x = R.int(10, 95); return { q: `Convert ${q(x, 'mi/h')} to m/s. (1 mi = 1609 m)`, a: num(x * 1609 / 3600, 'm/s', { fix: true }), traps: [trap(x * 1609 / 60, 'convert-skip', 'You used 60 once. An hour has 3,600 seconds.'), trap(x * 3600 / 1609, 'convert-flip', 'Both fractions are upside down.')], hints: ['Which two units have to change?', 'Miles to meters goes on top. Hours to seconds goes on the bottom.'], sol: [`${g(x)} $frac{<span class="u">mi</span>}{<span class="u">h</span>}$ × $frac{1609<span class="u"> m</span>}{1<span class="u"> mi</span>}$ × $frac{1<span class="u"> h</span>}{3600<span class="u"> s</span>}$`, `= ${r(x * 1609 / 3600, 'm/s')}`] }; }
        const d = R.step(0.5, 12, 0.5); return { q: `How many seconds are in ${g(d)} ${d === 1 ? 'day' : 'days'}?`, a: num(d * 86400, 's', { fix: true }), traps: [trap(d * 24 * 60, 'convert-skip', 'Those are minutes. One more step.'), trap(d * 24, 'convert-skip', 'Those are hours. Two more steps.')], hints: ['Can you go through hours and minutes on the way?', 'Days × 24 × 60 × 60.'], sol: [`${g(d)} × 24 h × 60 min × 60 s`, `= ${r(d * 86400, 's')}`] };
      } },
      { id: 'square', name: 'Areas and volumes', can: 'convert square and cubic units', gen(R) {
        const c = R.pick([['m^2', 'cm^2', 1e4, 1e2], ['m^3', 'cm^3', 1e6, 1e2], ['cm^2', 'mm^2', 1e2, 10], ['cm^3', 'mm^3', 1e3, 10], ['km^2', 'm^2', 1e6, 1e3], ['m^3', 'L', 1e3, 1e2]]), down = R.chance(0.55), x = down ? R.step(0.2, 9.5, 0.1) : R.int(2, 95) * (c[2] >= 1e4 ? 100 : 10), from = down ? c[0] : c[1], to = down ? c[1] : c[0], v = down ? x * c[2] : x / c[2], lin = down ? x * c[3] : x / c[3];
        const L = c[1] === 'L', big = c[2].toLocaleString('en-US');
        return { q: `Convert ${q(x, from)} to ${MO.pu(to)}.`, a: num(clean(v), to, { fix: true, tol: 0.005, exact: true }), traps: [trap(lin, 'convert-square', L ? 'A cubic meter is 1,000 liters.' : `You used the factor for a length. ${/2/.test(from) ? 'An area needs it twice.' : 'A volume needs it three times.'}`), trap(down ? x / c[2] : x * c[2], 'convert-flip', 'Upside down. Should you need more of the new unit or fewer?')],
          hints: ['Sketch one big square or cube. How many small ones fit along each edge?', L ? 'One cubic meter holds 1,000 liters.' : `Use the length factor, ${g(c[3])}, once for each dimension.`], sol: [L ? '1 m³ = 1000 L' : `1 ${MO.pu(c[0])} = ${g(c[3])}${MO.sup(/2/.test(from) ? 2 : 3)} ${MO.pu(c[1])} = ${big} ${MO.pu(c[1])}`, `${g(x)} ${down ? '×' : '÷'} ${big} = ${q(clean(v), to)}`] };
      } },
      { id: 'chain', name: 'Long chains', can: 'build a conversion from everyday facts', gen(R) {
        const w = R.pick(['drip', 'dens', 'fuel', 'heart', 'pump']);
        if (w === 'drip') { const s = R.int(2, 9), mL = R.pick([0.05, 0.06, 0.08]), v = mL * 86400 / s / 1000; return { q: `A tap drips once every ${q(s, 's')}. Each drop is ${q(mL, 'mL')}. How many liters are wasted in one day?`, a: num(v, 'L'), traps: [trap(v * 1000, 'convert-skip', 'Those are milliliters.'), trap(mL * 86400 * s / 1000, 'invert', 'If the drops are further apart, less should be wasted.')], hints: ['How many drops fall in a day?', 'Seconds in a day, divided by seconds per drop, times mL per drop, then to liters.'], sol: [`Drops in a day: 86,400 ÷ ${s} = ${g(Math.round(86400 / s))}.`, `Volume: ${g(Math.round(86400 / s))} × ${g(mL)} mL = ${r(v * 1000, 'mL')}`, `= ${r(v, 'L')}`] }; }
        if (w === 'dens') { const x = R.step(0.7, 12, 0.1); return { q: `A metal has a density of ${q(x, 'g/cm^3')}. What is that in kg/m³?`, a: num(x * 1000, 'kg/m^3', { fix: true }), traps: [trap(x / 1000, 'convert-flip', 'A cubic meter is huge. Should its mass in kilograms be tiny?'), trap(x * 0.1, 'convert-square', 'You used 100 cm in a meter once. A volume needs it three times.')], hints: ['How many cubic centimeters are in a cubic meter? How many grams in a kilogram?', 'Multiply by 10⁶ for the volume and divide by 10³ for the mass.'], sol: [`${g(x)} × $frac{1<span class="u"> kg</span>}{1000<span class="u"> g</span>}$ × $frac{10^6<span class="u"> cm³</span>}{1<span class="u"> m³</span>}$`, `= ${r(x * 1000, 'kg/m^3')}`] }; }
        if (w === 'fuel') { const mpg = R.int(18, 55), km = R.int(5, 60) * 10, v = km / 1.609 / mpg; return { q: `A car goes ${g(mpg)} miles on each gallon. How many gallons does it need for ${q(km, 'km')}? (1 mi = 1.609 km)`, a: num(v, null), traps: [trap(km * 1.609 / mpg, 'convert-flip', 'A kilometer is shorter than a mile, so there should be fewer miles.'), trap(km / mpg, 'convert-skip', 'The distance is in kilometers and the car is rated in miles.')], hints: ['What unit does the car’s rating use?', 'Change km to miles, then divide by miles per gallon.'], sol: [`Miles: ${g(km)} ÷ 1.609 = ${n(km / 1.609)}.`, `Gallons: ${n(km / 1.609)} ÷ ${mpg} = ${n(v)}`] }; }
        if (w === 'heart') { const b = R.int(55, 95), mL = R.int(6, 9) * 10, v = b * mL * 60 / 1000; return { q: `A heart beats ${g(b)} times a minute and pumps ${q(mL, 'mL')} each time. How many liters does it pump in an hour?`, a: num(v, 'L'), traps: [trap(v / 60, 'convert-skip', 'That is for one minute.'), trap(v * 1000, 'convert-skip', 'Those are milliliters.')], hints: ['How much in one minute? How many minutes?', 'Beats per minute × mL per beat × 60, then to liters.'], sol: [`Each minute: ${b} × ${mL} = ${q(b * mL, 'mL')}.`, `Each hour: ${g(b * mL)} × 60 = ${q(b * mL * 60, 'mL')} = ${r(v, 'L')}`] }; }
        const Lm = R.int(8, 40), m3 = R.step(1.5, 40, 0.5), v = m3 * 1000 / Lm / 60; return { q: `A pump moves ${q(Lm, 'L/min')}. How many hours does it take to fill a ${q(m3, 'm^3')} pool? (1 m³ = 1000 L)`, a: num(v, 'h'), traps: [trap(v * 60, 'convert-skip', 'Those are minutes.'), trap(m3 / Lm / 60, 'convert-skip', 'Change cubic meters to liters first.')], hints: ['How many liters does the pool hold?', 'Liters ÷ liters per minute gives minutes. Then change to hours.'], sol: [`The pool holds ${g(m3)} × 1000 = ${q(m3 * 1000, 'L')}.`, `Time: ${g(m3 * 1000)} ÷ ${Lm} = ${r(m3 * 1000 / Lm, 'min')} = ${r(v, 'h')}`] };
      } }
    ],
    notes: {
      big: ['A conversion factor is a fraction equal to [[1|one]].', 'Put the unit you want to lose on the [[opposite|other]] side of the fraction so it [[cancels|cancel]].', 'For areas, use the length factor [[twice|two times|2 times]]. For volumes, use it [[three times|3 times]].'],
      eqs: [{ e: '1 = frac{60 <span class="u">s</span>}{1 <span class="u">min</span>}', of: [] }],
      steps: ['Before calculating, decide if the number should get [[bigger|larger]] or [[smaller]].', 'Write the chain with [[units]] first, and numbers second.', 'Check what is left. If the units are wrong, [[flip]] a fraction.']
    }
  });

  /* ------------------------------------------------------------------ */
  // strings on purpose: 0.050 and 0.05 are different measurements
  const meas = (R, d, k) => { let s; do { s = R.step(Math.pow(10, k), Math.pow(10, k + 1) - Math.pow(10, -d), Math.pow(10, -d)).toFixed(d); } while (!/[1-9]$/.test(s) && R.chance(0.6)); return s; };
  MO.topic({
    id: 'sig-figs', unit: 'tools', name: 'Significant figures', sub: 'Saying only what you measured',
    lab: { sim: 'ruler', mode: 'read' },
    flip: [
      { h: 'Digits are a promise', p: 'Writing 15.2 cm says you know the tenths. Writing 15.20 cm says you know the hundredths too. Significant figures are the digits you really measured.', c: { q: 'A ruler is marked in millimeters. Which reading is honest?', o: [['4.37 cm', true, 'Yes. Two certain digits, and one estimated between the marks.'], ['4.3729 cm', false, 'Nobody can see ten-thousandths of a centimeter on a ruler.'], ['4 cm', false, 'That throws away what the marks told you.']] } },
      { h: 'Some zeros count, some don’t', p: 'Zeros in front only place the decimal: 0.0052 has two figures. Zeros between digits count: 5.02 has three. Zeros at the end count if there is a decimal point: 5.20 has three.', c: { q: 'How many significant figures are in 0.0340?', o: [['3', true, 'Yes. 3, 4 and the last 0.'], ['5', false, 'The zeros in front only hold the place.'], ['2', false, 'The last zero was written on purpose, so it was measured.']] } },
      { h: 'The weakest measurement wins', p: 'When you multiply or divide, keep as many figures as the measurement with the fewest. When you add or subtract, look at decimal places instead.', c: { q: '4.0 cm × 3.127 cm = 12.508 cm². What should you write?', o: [['13 cm²', true, 'Yes. 4.0 has two figures, so the answer gets two.'], ['12.508 cm²', false, 'You can’t know the area better than you knew the 4.0.'], ['12.5 cm²', false, 'That is three figures. How many does 4.0 have?']] } }
    ],
    think: {
      name: 'Whose number do you trust?', task: 'Three people measure the same pencil with the same millimeter ruler. They write **15 cm**, **15.2 cm** and **15.2374 cm**. Later, five people time the same falling ball and get 1.52, 1.49, 1.51, 1.38 and 1.50 s. **Who made the best length measurement, and why? What single time should the second group report, and how should they write it?**',
      keep: ['What does each extra digit claim?', 'Which of the times would you want to do again? Why?', 'If your calculator shows 1.505, how many of those digits do you believe?'],
      more: ['Design a way to measure one sheet of paper’s thickness with an ordinary ruler.', 'When is a rough number better than an exact one?', 'Find a number in the news with too many digits. Rewrite it honestly.'],
      wrap: 'The best length would be something like 15.24 cm: all the marks you can see plus one estimated digit. 15.2 is honest but could say more, 15 throws information away, and 15.2374 claims what nobody could see. For the times, 1.38 s stands out and is worth repeating. The other four average 1.505 s, best written as about 1.51 s, or 1.5 s if you want to be safe.'
    },
    slices: [
      { id: 'count', name: 'Count them', can: 'count significant figures', gen(R) {
        const d = () => R.int(1, 9), s = R.pick([() => `0.0${R.chance(0.5) ? '0' : ''}${d()}${d()}${R.chance(0.5) ? '0' : d()}`, () => `${d()}${d()}.${d()}0`, () => `${d()}0${d()}${R.chance(0.5) ? '.' + d() : ''}`, () => `${d()}${d()}00`, () => `${d()}.00${d()}`, () => `${d()}00.0`, () => `0.${d()}0${d()}0`, () => `${d()}${d()}${d()}0`])(), v = MO.countSF(s), all = s.replace(/[^0-9]/g, '').length, lead = s.replace(/^[0.]+/, '').replace(/[^0-9]/g, '').length, noTrail = s.replace(/[^0-9]/g, '').replace(/^0+/, '').replace(/0+$/, '').length;
        const traps = []; if (all !== v && lead !== all) traps.push(trap(all, 'sf-count', 'You counted the zeros in front. They only hold the place.')); else if (all !== v) traps.push(trap(all, 'sf-count', 'With no decimal point, the zeros at the end only hold the place.')); if (noTrail !== v) traps.push(trap(noTrail, 'sf-count', 'The zeros at the end come after a decimal point, so somebody measured them.'));
        return { q: `How many significant figures are in ${s}?${/^[1-9]\d*0$/.test(s) ? ' (With no decimal point shown, zeros at the end don’t count.)' : ''}`, a: int(v), traps, hints: ['Which digits did somebody measure, and which are only holding a place?', 'Skip zeros in front. Count zeros in the middle. Count zeros at the end only if there is a decimal point.'],
          sol: [/^0/.test(s) ? 'Zeros in front only hold the place, so skip them.' : 'Start at the first digit that isn’t zero.', s.includes('.') ? 'There is a decimal point, so zeros at the end count.' : /0$/.test(s) ? 'There is no decimal point, so zeros at the end don’t count.' : 'Zeros between other digits count.', `That leaves ${MO.plural(v, 'significant figure')}.`] };
      } },
      { id: 'round', name: 'Round to a number of figures', can: 'round to a given number of significant figures', gen(R) {
        let x, sf, p, guard = 0; do { sf = R.int(2, 4); const e = R.pick([-4, -3, -2, -1, 0, 1, 2]); x = Number((R.int(10001, 99998) / 1e4).toFixed(4) + 'e' + e); p = MO.fixSF(x, sf); } while (guard++ < 60 && (/0$/.test(p) || /e/.test(p) || Number(p) === x));
        const s = MO.clean(x).toFixed(Math.max(0, 4 - Math.floor(Math.log10(x)))), dp = Number(x.toFixed(sf));
        return { q: `Round ${s} to ${sf} significant figures.`, a: num(x, null, { sf, sfTag: 'sf-round' }), traps: [trap(dp, 'sf-round', `That is ${sf} decimal places. Start counting at the first digit that isn’t zero.`)].filter(t => t.v > 0 && t.v !== Number(p)), hints: ['Where is the first significant figure?', 'Count from the first digit that isn’t zero, then look at the next digit to decide.'], sol: [`The first significant figure is ${s.replace(/[0.]/g, '')[0]}.`, `Keep ${sf} figures and look at the next digit.`, p] };
      } },
      { id: 'times', name: 'Multiply and divide', can: 'round a product or quotient honestly', gen(R) {
        let a, b, div, v, sf, p, guard = 0; do { a = meas(R, R.int(0, 3), R.int(0, 1)); b = meas(R, R.int(0, 2), R.int(0, 1)); div = R.chance(0.5); v = div ? a / b : a * b; sf = Math.min(MO.countSF(a), MO.countSF(b)); p = MO.fixSF(v, sf); } while (guard++ < 200 && (/[e]/.test(p) || /0$/.test(p) || /\.$/.test(p) || MO.countSF(a) === MO.countSF(b) || Number(b) === 0 || sf > 3));
        const most = Math.max(MO.countSF(a), MO.countSF(b));
        return { q: div ? `A cart rolls ${a} m in ${b} s. Divide to find the speed, with the right number of significant figures.` : `A tile is ${a} cm by ${b} cm. Multiply to find its area, with the right number of significant figures.`, a: num(v, div ? 'm/s' : 'cm^2', { sf, sfTag: 'sf-rule', fix: true }), hints: ['Which measurement is less certain?', 'Count the figures in each. The answer gets the smaller number.'], sol: [`The calculator says ${n(v, 5)}.`, `${a} has ${MO.countSF(a)} significant figures and ${b} has ${MO.countSF(b)}. The smaller is ${sf}, not ${most}.`, `${p} ${div ? 'm/s' : 'cm²'}`] };
      } },
      { id: 'add', name: 'Add and subtract', can: 'round a sum or difference honestly', gen(R) {
        let a, b, sub, v, d1, d2, d, s, guard = 0; do { d1 = R.int(1, 3); d2 = R.int(1, 3); a = meas(R, d1, 1); b = meas(R, d2, R.int(0, 1)); sub = R.chance(0.45); v = MO.clean(sub ? a - b : Number(a) + Number(b)); d = Math.min(d1, d2); s = v.toFixed(d); } while (guard++ < 300 && (d1 === d2 || v < 1 || Math.abs(v * Math.pow(10, d) % 1 - 0.5) < 0.02 || Number(s) === v));
        const sf = MO.countSF(s), rule = Math.min(MO.countSF(a), MO.countSF(b)), alt = Number(v.toPrecision(rule));
        return { q: sub ? `A beaker with water is ${a} g. The empty beaker is ${b} g. Subtract to find the mass of the water, rounded correctly.` : `You pour ${a} mL of water into ${b} mL of water. Add to find the total, rounded correctly.`, a: num(v, sub ? 'g' : 'mL', { sf, sfTag: 'sf-rule', fix: true }), traps: [trap(alt, 'sf-rule', 'That uses the multiplying rule. For adding and subtracting, look at decimal places.')].filter(t => t.v !== Number(s) && String(t.v).length <= 8), hints: ['Line the numbers up by their decimal points. Which column is the last one you know for both?', 'Keep as many decimal places as the measurement with the fewest.'], sol: [`The calculator says ${g(v)}.`, `${a} has ${MO.plural(d1, 'decimal place')} and ${b} has ${d2}. Keep ${d}.`, `${s} ${sub ? 'g' : 'mL'}`] };
      } }
    ],
    notes: {
      big: ['Significant figures are the digits you actually [[measured|know]].', 'Zeros in [[front]] never count. Zeros in the [[middle]] always count.', 'Zeros at the end count only if there is a [[decimal point|decimal]].'],
      eqs: [],
      steps: ['Multiplying or dividing: match the [[fewest|least|smallest number of]] significant figures.', 'Adding or subtracting: match the fewest [[decimal places]].', 'Keep extra digits while you work, and round [[once|at the end|last]].']
    }
  });

  /* ------------------------------------------------------------------ */
  const labs = [
    { s: 'A student grows bean plants under lamps that are on for 4, 8, 12 or 16 hours a day. After three weeks, she measures how tall each plant is. All the plants get the same soil and water.', i: 'Hours of light each day', d: 'Height of the plant', c: 'Amount of water' },
    { s: 'A class drops the same ball from different heights and records how high it bounces each time. They always use the same floor.', i: 'Drop height', d: 'Bounce height', c: 'Type of floor' },
    { s: 'A group times how long sugar takes to dissolve in water at 10, 30, 50 and 70 °C. They use one spoon of sugar each time and never stir.', i: 'Temperature of the water', d: 'Time to dissolve', c: 'Amount of sugar' },
    { s: 'Two students hang weights from a spring and measure how far it stretches for each weight. They use one spring the whole time.', i: 'Weight hung on the spring', d: 'Stretch of the spring', c: 'Which spring is used' },
    { s: 'A swimmer wants to know if goggles help. She swims ten laps with goggles and ten laps without, and records her lap time. She rests the same amount each day.', i: 'Wearing goggles or not', d: 'Lap time', c: 'Amount of rest' },
    { s: 'A cook bakes the same dough at four oven temperatures and measures how thick each loaf is. Every loaf bakes for 30 minutes.', i: 'Oven temperature', d: 'Thickness of the loaf', c: 'Baking time' }
  ];
  MO.topic({
    id: 'experiments', unit: 'tools', name: 'Experiments and data', sub: 'Fair tests, best-fit lines and honest errors',
    lab: { sim: 'spring', mode: 'hooke' },
    flip: [
      { h: 'Change one thing, measure one thing', p: 'The variable you choose to change is the independent variable. The one you measure to see what happened is the dependent variable. Everything else should stay the same.', c: { q: 'You test which paper towel soaks up the most water. What should stay the same?', o: [['The size of each sheet', true, 'Yes. Otherwise a bigger sheet would win unfairly.'], ['The brand of towel', false, 'That is the thing you are testing, so it has to change.'], ['The amount of water soaked up', false, 'That is the result you measure.']] } },
      { h: 'Repeat, then look for the odd one out', p: 'One measurement could be a fluke. Repeat it, look for a value that doesn’t belong, and average the rest. If you leave a value out, say so and say why.', c: { q: 'Times: 2.1, 2.0, 2.2, 3.9, 2.1 s. What should you do about the 3.9?', o: [['Repeat it if you can, and leave it out of the average with a note', true, 'Yes. It is far from the others, and hiding it would be dishonest.'], ['Average everything, always', false, 'One slip of the stopwatch would pull the whole average up.'], ['Quietly delete it', false, 'Leaving it out can be fine. Hiding it isn’t.']] } },
      { h: 'The slope of a graph means something', p: 'Draw one straight line that goes through the middle of your points. Its slope has units, and those units tell you what it means. Meters over seconds is a speed.', c: { q: 'You plot mass (g) up and volume (cm³) across. What is the slope?', o: [['Density', true, 'Yes. Grams per cubic centimeter.'], ['Weight', false, 'Read the units: g divided by cm³.'], ['Speed', false, 'Read the units: g divided by cm³.']] } }
    ],
    think: {
      name: 'Which paper airplane is best?', task: 'Your group has to answer: **“What makes a paper airplane fly far?”** Pick one thing to test. On the board, plan the whole experiment so carefully that another group could do it without asking you a question. Then trade plans and **try to break each other’s**.',
      keep: ['What does “best” mean? How would you measure it?', 'If your second plane flies further, how would you know it wasn’t luck?', 'What are you changing? What else is changing that you didn’t mean to change?'],
      more: ['Sketch the graph you expect. What would it look like if you are wrong?', 'How many throws are enough?', 'Plan an experiment with two variables at once. What gets harder?'],
      wrap: 'A strong plan names one independent variable, such as wing width, and one dependent variable, such as distance in meters. It lists what stays the same: paper, thrower, room, throwing height. It repeats each version at least three times, and says beforehand how odd throws will be handled.'
    },
    slices: [
      { id: 'vars', name: 'Name the variables', can: 'identify variables in an experiment', gen(R) {
        const L = R.pick(labs), opts = [L.i, L.d, L.c], other = { [L.i]: 'the thing they chose to change', [L.d]: 'the result they measured', [L.c]: 'something they kept the same' };
        const part = (ans, label) => mc(opts.map(o => [o, o === ans, `That is ${other[o]}.`, 'variables']), { label });
        return { q: L.s, a: [part(L.i, 'Independent variable (what they changed)'), part(L.d, 'Dependent variable (what they measured)')], hints: ['What did they decide before starting? What did they have to wait to find out?', 'Independent: you choose it. Dependent: it depends on what you chose.'], sol: [`They chose the ${L.i.toLowerCase()}, so that is the independent variable.`, `They measured the ${L.d.toLowerCase()}, so that is the dependent variable.`, `${L.c} was kept the same to make it a fair test.`] };
      } },
      { id: 'mean', name: 'Average and odd ones out', can: 'average repeated trials and handle an outlier', gen(R) {
        const c = R.step(1.2, 9, 0.1), good = Array.from({ length: 4 }, () => clean(c + R.step(-0.1, 0.1, 0.01))), odd = clean(c * R.pick([1.5, 1.7, 0.55, 2])), O = Number(odd.toFixed(2)), all = R.shuffle(good.concat(O)), m = good.reduce((a, b) => a + b) / 4, m5 = (good.reduce((a, b) => a + b) + O) / 5, u = R.pick(['s', 'cm', 'g']);
        return { q: `Five trials gave ${all.map(x => x.toFixed(2)).join(', ')} ${u}. One of them doesn’t belong. Leave it out and find the average of the others.`, a: num(m, u, { tol: 0.006 }), traps: [trap(m5, 'outlier', 'That average still includes the odd one.', { tol: 0.004 }), trap(good.reduce((a, b) => a + b) / 5, 'outlier', 'You left out the odd one, but still divided by 5.', { tol: 0.004 })], hints: ['Which value is far from all the others?', 'Add the four that agree, then divide by four.'], sol: [`${O.toFixed(2)} ${u} is far from the rest, so leave it out and note it.`, `(${good.map(x => x.toFixed(2)).join(' + ')}) ÷ 4 = ${r(m, u)}`] };
      } },
      { id: 'slope', name: 'Slope of a best-fit line', can: 'find what a line of best fit tells you', gen(R) {
        const c = R.pick([['stretch (cm)', 'force (N)', 'N/cm', 'How many newtons does each centimeter of stretch take?', 'stiffness'], ['volume (cm³)', 'mass (g)', 'g/cm^3', 'What is the density of the material?', 'density'], ['time (s)', 'distance (m)', 'm/s', 'How fast is it moving?', 'speed']]), X = 10, b = R.pick([0, 2, 4]), Y = R.int(b / 2 + 2, 10) * 2, m = (Y - b) / X, pts = [1, 2.5, 4, 5.5, 7, 8.5, 9.5].map(x => [x, Math.min(19.6, Math.max(0.3, b + m * x + R.step(-0.7, 0.7, 0.1)))]);
        return { q: `The line is the best fit to the data. ${c[3]}`, fig: F.plot({ x: [0, X, 2, c[0]], y: [0, 20, 4, c[1]], lines: [{ p: [[0, b], [X, Y]] }], dots: pts.map(p => [p[0], p[1], '', 'orange']) }), a: num(m, c[2], { tol: 0.05 }), traps: [b ? trap(Y / X, 'slope-value', `The line doesn’t start at zero, it starts at ${b}. Use the change.`) : null, trap(X / (Y - b), 'invert', 'That is run over rise. Read the units: which one is on top?')].filter(t => t && Math.abs(t.v / m - 1) > 0.06), hints: ['Which axis unit is on top in the answer? What does that say about rise and run?', 'Pick two points on the line, not data points. Slope is rise over run.'], sol: [`Two easy points on the line: (0, ${b}) and (${X}, ${Y}).`, `Slope = $frac{${Y} − ${b}}{${X} − 0}$ = ${r(m, c[2])}`, `Its units show that it is the ${c[4]}.`] };
      } },
      { id: 'err', name: 'Percent error', can: 'compare a measurement with the accepted value', gen(R) {
        const c = R.pick([['the acceleration due to gravity', 9.8, 'm/s^2', 0.1], ['the density of aluminum', 2.7, 'g/cm^3', 0.05], ['the speed of sound', 343, 'm/s', 1], ['the boiling point of water', 100, '°C', 0.5], ['the density of copper', 8.96, 'g/cm^3', 0.05]]), off = R.sign() * R.step(0.03, 0.18, 0.01), x = Number((c[1] * (1 + off)).toPrecision(3)), e = Math.abs(x - c[1]) / c[1] * 100;
        return { q: `A group measures ${c[0]} as ${q(x, c[2])}. The accepted value is ${q(c[1], c[2])}. What is their percent error? Give the size only.`, a: num(e, '%', { tol: 0.03, fix: true }), traps: [trap(Math.abs(x - c[1]) / x * 100, 'percent-base', 'You divided by the measured value. Divide by the accepted one.', { tol: 0.008 }), trap(e / 100, 'percent-base', 'That is the fraction. Multiply by 100 for a percent.'), trap(x / c[1] * 100, 'percent-base', 'That is what percent of the accepted value they got. How far off were they?')].filter(t => Math.abs(t.v / e - 1) > 0.035), hints: ['How far off were they? Compared with what?', '$frac{difference}{accepted}$ × 100.'.replace('difference', '<span class="u">difference</span>').replace('accepted', '<span class="u">accepted</span>')], sol: [`Difference: ${n(Math.abs(x - c[1]))}.`, `$frac{${n(Math.abs(x - c[1]))}}{${g(c[1])}}$ × 100 = ${r(e, '%')}`] };
      } }
    ],
    notes: {
      big: ['The [[independent]] variable is what you change. The [[dependent]] variable is what you measure.', 'A fair test keeps everything else [[the same|constant|controlled]].', 'The slope of a best-fit line has [[units]], and they tell you what it means.'],
      eqs: [{ e: 'slope = frac{rise}{run}', of: [] }],
      steps: ['Repeat each trial, and look for an [[outlier|odd one out]].', 'For slope, pick two points on the [[line]], not data points.', 'Percent error divides by the [[accepted|true]] value.']
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);

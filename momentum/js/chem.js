/* Momentum content: chemistry. */
(function (root) {
  'use strict';
  const MO = root.MO, { num, int, mc, trap, q, r, n, g, cf, clean, bank, molar, el, fig: F } = MO, NA = 6.022e23;
  const nuc = (s, A, Z, c) => `<span class="nuc"><span><sup>${A}</sup>${Z ? `<sub>${Z}</sub>` : ''}</span>${s}${c ? `<sup>${Math.abs(c) > 1 ? Math.abs(c) : ''}${c > 0 ? '+' : '−'}</sup>` : ''}</span>`;
  const eqn = x => side(x.l, x.c, 0) + ' → ' + side(x.r, x.c, x.l.length), side = (f, c, o) => f.map((s, i) => (c[i + o] > 1 ? c[i + o] + ' ' : '') + cf(s)).join(' + ');

  MO.unit({ id: 'chem', name: 'Chemistry', color: 'green', blurb: 'Atoms, amounts and reactions, counted in moles.' });

  /* ------------------------------------------------------------------ */
  const common = MO.elements.filter(e => e.z >= 3 && e.z <= 38 && e.z !== 21);
  const ions = [['Li', 1], ['Na', 1], ['K', 1], ['Mg', 2], ['Ca', 2], ['Al', 3], ['F', -1], ['Cl', -1], ['Br', -1], ['O', -2], ['S', -2], ['N', -3], ['P', -3], ['Fe', 2], ['Fe', 3], ['Cu', 2], ['Zn', 2], ['Sr', 2]];
  MO.topic({
    id: 'atoms', unit: 'chem', name: 'Atoms, ions and isotopes', sub: 'Counting what an atom is made of',
    lab: { sim: 'atom', mode: 'build' }, table: true,
    flip: [
      { h: 'Protons decide the element', p: 'The number of protons is the atomic number, Z. Six protons is carbon, always. Change that number and you have a different element.', c: { q: 'An atom has 8 protons and 10 neutrons. What element is it?', o: [['Oxygen', true, 'Yes. Eight protons means oxygen, whatever the neutrons do.'], ['Argon', false, '18 is protons plus neutrons. Only the protons name the element.'], ['Neon', false, 'That would need 10 protons.']] } },
      { h: 'Neutrons make isotopes', p: 'The mass number counts protons and neutrons together. Atoms of one element can have different numbers of neutrons. Those are isotopes, like carbon-12 and carbon-14.', c: { q: 'How many neutrons are in carbon-14?', o: [['8', true, 'Yes. 14 − 6 = 8.'], ['14', false, 'The 14 counts protons as well.'], ['6', false, 'That is the number of protons.']] } },
      { h: 'Electrons make ions', p: 'A neutral atom has as many electrons as protons. Lose electrons and it becomes positive. Gain electrons and it becomes negative.', c: { q: 'A magnesium atom (Z = 12) becomes Mg²⁺. How many electrons does it have now?', o: [['10', true, 'Yes. It lost two negatives, which leaves it 2+.'], ['14', false, 'Gaining negative electrons would make it negative.'], ['12', false, 'Then it would be neutral.']] } }
    ],
    think: {
      name: 'The mystery particle', task: 'A particle has **26 protons, 30 neutrons and 23 electrons**. **Write its full symbol.** Then your group invents three more mystery particles: one that is a different element with the same mass number, one isotope of yours, and one with the same number of electrons. Trade with another group.',
      a: [{ k: 'txt', ok: ['Fe'], label: 'Element symbol' }, int(56, 'Mass number'), num(3, null, { tol: 0, whole: true, label: 'Charge (with sign)' })],
      keep: ['Which one of the three numbers tells you the element?', 'Which two particles have almost all the mass?', 'Count the positives and the negatives. Which are there more of?'],
      more: ['Which of your particles would act the same in a chemical reaction? Why?', 'Could two different elements have the same number of electrons? Find a pair.', 'If an atom were the size of a stadium, how big would the nucleus be?'],
      wrap: '26 protons makes it iron, Fe. The mass number is 26 + 30 = 56. It has 3 more protons than electrons, so its charge is 3+. The symbol is ⁵⁶Fe³⁺.'
    },
    slices: [
      { id: 'count', name: 'Protons, neutrons, electrons', can: 'count the particles in a neutral atom', gen(R) {
        const e = R.pick(common), A = R.pick(e.iso), N = A - e.z, sym = R.chance(0.55);
        return { q: `How many protons, neutrons and electrons are in a neutral atom of ${sym ? nuc(e.s, A, e.z) : e.name.toLowerCase() + '-' + A}?`, a: [int(e.z, 'Protons'), int(N, 'Neutrons'), int(e.z, 'Electrons')], traps: [trap(A, 'mass-number', 'That is the mass number. It counts protons and neutrons together.', { i: 1 })].concat(N !== e.z ? [trap(e.z, 'mass-number', 'That is the number of protons. The neutrons are what is left of the mass number.', { i: 1 }), trap(N, 'mass-number', 'That is the number of neutrons. In a neutral atom, electrons match protons.', { i: 2 })] : []),
          hints: ['Which number names the element? What does the other one count?', 'Neutrons = mass number − protons. Neutral means electrons = protons.'], sol: [`${e.name} has atomic number ${e.z}, so ${e.z} protons.`, `Neutrons: ${A} − ${e.z} = ${N}.`, `It is neutral, so ${e.z} electrons.`] };
      } },
      { id: 'ion', name: 'Ions', can: 'count electrons in an ion', gen(R) {
        const [s, c] = R.pick(ions), e = el[s], A = R.pick(e.iso), E = e.z - c, k = Math.abs(c);
        if (R.chance(0.6)) return { q: `How many neutrons and electrons are in ${nuc(s, A, e.z, c)}?`, a: [int(A - e.z, 'Neutrons'), int(E, 'Electrons')], traps: [trap(e.z + c, 'ion-sign', c > 0 ? 'A positive ion has lost electrons, not gained them.' : 'A negative ion has gained electrons, not lost them.', { i: 1 }), trap(e.z, 'ion-sign', 'That is for the neutral atom. The charge says some electrons were ' + (c > 0 ? 'lost.' : 'gained.'), { i: 1 }), trap(A, 'mass-number', 'That is the mass number. It counts protons too.')],
          hints: ['Electrons are negative. To end up ' + (c > 0 ? 'positive' : 'negative') + ', did it gain some or lose some?', 'Electrons = protons − charge.'], sol: [`Neutrons: ${A} − ${e.z} = ${A - e.z}.`, `The charge is ${k}${c > 0 ? '+' : '−'}, so it ${c > 0 ? 'lost' : 'gained'} ${k} electron${k > 1 ? 's' : ''}.`, `Electrons: ${e.z} ${c > 0 ? '−' : '+'} ${k} = ${E}.`] };
        return { q: `${e.name === 'Aluminum' || /^[AEIO]/.test(e.name) ? 'An' : 'A'} ${e.name.toLowerCase()} ion has ${e.z} protons and ${E} electrons. What is its charge? Include the sign if it is negative.`, a: num(c, null, { whole: true, tol: 0 }), traps: [trap(-c, 'ion-sign', 'Right size, wrong sign. Are there more positives or more negatives?')], hints: ['Are there more positives or more negatives?', 'Charge = protons − electrons.'], sol: [`Charge = ${e.z} − ${E} = ${c > 0 ? '+' + c : '−' + k}.`] };
      } },
      { id: 'name', name: 'Name that isotope', can: 'work out a symbol from the particles', gen(R) {
        const e = R.pick(common), A = R.pick(e.iso), N = A - e.z, byN = MO.byZ(N), byA = MO.byZ(A), t = [];
        if (byN && N !== e.z) t.push({ s: byN.s, say: 'You looked up the neutrons. The protons name the element.', tag: 'mass-number' }); if (byA && A !== e.z) t.push({ s: byA.s, say: 'You looked up the mass number. The protons name the element.', tag: 'mass-number' });
        return { q: `An atom has ${e.z} protons, ${N} neutrons and ${e.z} electrons. Give its element symbol and its mass number.`, a: [{ k: 'txt', ok: [e.s], t, label: 'Symbol' }, int(A, 'Mass number')], traps: [trap(e.z, 'mass-number', 'That is the atomic number. The mass number counts the neutrons too.', { i: 1 })].concat(N !== e.z ? [trap(N, 'mass-number', 'That is only the neutrons. Add the protons.', { i: 1 })] : [trap(A + e.z, 'mass-number', 'Electrons weigh almost nothing, so they aren’t counted.', { i: 1 })]),
          hints: ['Which number do you look up in the periodic table?', 'Mass number = protons + neutrons.'], sol: [`${e.z} protons means ${e.name.toLowerCase()}, ${e.s}.`, `Mass number: ${e.z} + ${N} = ${A}, so ${nuc(e.s, A, e.z)}.`] };
      } },
      { id: 'avg', name: 'Average atomic mass', can: 'find a weighted average of isotopes', gen(R) {
        const m1 = R.int(6, 110), gap = R.int(1, 4), p = R.step(12, 92, 0.5), a1 = clean(m1 - R.step(0.01, 0.09, 0.01)), a2 = clean(m1 + gap - R.step(0.01, 0.09, 0.01)), v = (a1 * p + a2 * (100 - p)) / 100;
        return { q: `An element has two isotopes. ${g(p)}% of its atoms have a mass of ${q(a1, 'amu')}, and the rest have a mass of ${q(a2, 'amu')}. What is its average atomic mass? Give two decimal places.`, a: num(v, 'amu', { fix: true, dp: 2, abs: Math.max(0.02, gap * 0.012) }), traps: [trap((a1 + a2) / 2, 'plain-average', 'That treats both isotopes as equally common.', { tol: 0.0006 }), trap((a2 * p + a1 * (100 - p)) / 100, 'plain-average', 'The percentages are swapped.', { tol: 0.0006 })].filter(t => Math.abs(t.v - v) > Math.max(0.05, gap * 0.03)),
          hints: ['Which isotope is more common? Which mass should the average be closer to?', 'Turn percents into decimals. Multiply each mass by its share, then add.'], sol: [`The other isotope makes up 100 − ${g(p)} = ${g(clean(100 - p))}%.`, `(${g(a1)})(${g(clean(p / 100))}) + (${g(a2)})(${g(clean((100 - p) / 100))})`, `= ${r(v, 'amu', 4)}, closer to the more common one`] };
      } }
    ],
    notes: {
      big: ['The number of [[protons]] decides which element it is.', 'Isotopes have the same number of [[protons]] but different numbers of [[neutrons]].', 'A positive ion has [[lost]] electrons.', 'Atomic mass on the periodic table is a [[weighted]] average.'],
      eqs: [{ e: 'A = Z + N', of: [['A', 'mass number', ''], ['Z', 'number of protons', ''], ['N', 'number of neutrons', '']] }],
      steps: ['Find the protons from the [[atomic number|periodic table]].', 'Neutrons are the mass number [[minus]] the protons.', 'Electrons are the protons minus the [[charge]].']
    }
  });

  /* ------------------------------------------------------------------ */
  const names = { H2O: 'water', CO2: 'carbon dioxide', NaCl: 'table salt', CH4: 'methane', NH3: 'ammonia', C6H12O6: 'glucose', CaCO3: 'chalk', KNO3: 'potassium nitrate', H2SO4: 'sulfuric acid', Fe2O3: 'rust', C2H6O: 'ethanol', NaHCO3: 'baking soda', MgCl2: 'magnesium chloride', C3H8: 'propane', C12H22O11: 'table sugar', N2O: 'laughing gas' };
  const parens = { 'Ca(OH)2': 'calcium hydroxide', 'Mg(OH)2': 'magnesium hydroxide', '(NH4)2SO4': 'ammonium sulfate', 'Al2(SO4)3': 'aluminum sulfate', 'Cu(NO3)2': 'copper(II) nitrate', 'Ca3(PO4)2': 'calcium phosphate', 'Ba(NO3)2': 'barium nitrate' };
  const simple = Object.keys(names), withP = Object.keys(parens), nameOf = f => names[f] || parens[f];
  const parts = f => { const a = MO.atoms(f); return Object.keys(a).map(e => `${a[e]}(${el[e].m.toPrecision(4)})`).join(' + '); };
  MO.topic({
    id: 'moles', unit: 'chem', name: 'Moles', sub: 'Counting atoms by weighing them',
    lab: { sim: 'bridge', mode: 'mole' }, table: true,
    flip: [
      { h: 'A mole is just a very big dozen', p: 'A dozen is 12. A mole is 6.02 × 10²³. Chemists use it because atoms are too small to count, and a mole of them is an amount you can hold.', c: { q: 'Which has more particles: a mole of feathers or a mole of bricks?', o: [['The same number', true, 'Yes. A mole is a number, like a dozen.'], ['Bricks', false, 'They would weigh more. But how many are there?'], ['Feathers', false, 'They would take more space. But how many are there?']] } },
      { h: 'Molar mass is the exchange rate', p: 'The molar mass is how many grams one mole weighs. You add it up from the periodic table. For water: 2(1.008) + 16.00 = 18.02 g/mol.', c: { q: 'What is the molar mass of CO₂?', o: [['44.01 g/mol', true, 'Yes. 12.01 + 2(16.00).'], ['28.01 g/mol', false, 'That counts one oxygen. There are two.'], ['40.02 g/mol', false, 'The 2 belongs to the oxygen, not the carbon.']] } },
      { h: 'Always go through moles', p: 'Grams, moles and particles are three places, with moles in the middle. To get from grams to particles, stop at moles on the way.', c: { q: 'You have 36 g of water. How many moles is that?', o: [['About 2', true, 'Yes. 36 ÷ 18.'], ['About 650', false, 'You multiplied. How many 18 g groups fit in 36 g?'], ['About 0.5', false, 'Upside down. How many 18 g groups fit in 36 g?']] } }
    ],
    think: {
      name: 'Molecules in a drop', task: 'One drop of water is about 0.050 mL. **How many water molecules are in it?** Before you calculate, everyone writes a guess on the board as a power of ten. Then: if you counted **one million every second**, how long would it take?',
      a: num(1.67e21, null, { label: 'Molecules in one drop', tol: 0.03 }),
      keep: ['What is the mass of one drop? What do you know about water that tells you?', 'You have grams and you want molecules. What is halfway between them?', 'How many seconds are in a year?'],
      more: ['There are about 8 × 10⁹ people. If each took an equal share of the drop, how many molecules would they get?', 'Is there a molecule in your glass that was once drunk by a dinosaur? Argue it with numbers.', 'How big would a mole of marbles be?'],
      wrap: 'Water is 1.0 g per mL, so the drop is 0.050 g. That is 0.050 ÷ 18.02 = 0.00277 mol, or 1.67 × 10²¹ molecules. At a million per second it would take 1.67 × 10¹⁵ s, about 50 million years.'
    },
    slices: [
      { id: 'mm', name: 'Molar mass', can: 'find the molar mass of a compound', gen(R) {
        const f = R.pick(R.chance(0.6) ? simple : withP), M = molar(f), a = MO.atoms(f), one = Object.keys(a).reduce((t, e) => t + el[e].m, 0), t = [trap(one, 'paren-sub', 'You added one of each element. The small numbers say how many there are.')];
        if (/\(/.test(f)) { const noP = MO.atoms(f.replace(/\((\w+)\)(\d)/, (_, x) => x)); t.push(trap(Object.keys(noP).reduce((s, e) => s + noP[e] * el[e].m, 0), 'paren-sub', 'The number outside the parentheses multiplies everything inside.')); }
        return { q: `What is the molar mass of ${nameOf(f)}, ${cf(f)}?`, a: num(M, 'g/mol', { tol: 0.004 }), traps: t.filter(x => Math.abs(x.v / M - 1) > 0.01), hints: ['How many atoms of each element are in one formula?', 'Multiply each atomic mass by how many there are, then add.' + (/\(/.test(f) ? ' A number outside parentheses multiplies everything inside.' : '')], sol: [`Count the atoms: ${Object.keys(a).map(e => a[e] + ' ' + e).join(', ')}.`, `${parts(f)}`, `= ${r(M, 'g/mol', 4)}`] };
      } },
      { id: 'gm', name: 'Grams and moles', can: 'convert between grams and moles', gen(R) {
        const f = R.pick(simple), M = molar(f), m = R.step(2, 250, 0.5), mol = R.step(0.05, 6, 0.05);
        if (R.chance(0.55)) return { q: `How many moles are in ${q(m, 'g')} of ${nameOf(f)}, ${cf(f)}?`, a: num(m / M, 'mol'), traps: [trap(m * M, 'invert', `You multiplied. How many groups of ${n(M)} g fit in it?`), trap(M / m, 'invert', 'Upside down. The grams you have go on top.')], hints: ['How much does one mole weigh? How many of those do you have?', 'Moles = grams ÷ molar mass.'], sol: [`Molar mass: ${parts(f)} = ${r(M, 'g/mol', 4)}.`, `$frac{${q(m, 'g')}}{${r(M, 'g/mol', 4)}}$ = ${r(m / M, 'mol')}`] };
        return { q: `What is the mass of ${q(mol, 'mol')} of ${nameOf(f)}, ${cf(f)}?`, a: num(mol * M, 'g'), traps: [trap(mol / M, 'invert', 'You divided. Each mole weighs one whole molar mass.'), trap(M / mol, 'invert', 'You divided. Each mole weighs one whole molar mass.')].filter(t => Math.abs(t.v / (mol * M) - 1) > 0.03), hints: ['How much does one mole weigh?', 'Grams = moles × molar mass.'], sol: [`Molar mass: ${parts(f)} = ${r(M, 'g/mol', 4)}.`, `(${q(mol, 'mol')})(${r(M, 'g/mol', 4)}) = ${r(mol * M, 'g')}`] };
      } },
      { id: 'np', name: 'Moles and particles', can: 'convert between moles and particles', gen(R) {
        const f = R.pick(simple), mol = R.step(0.05, 7, 0.05), c = R.step(1.2, 9.8, 0.1), e = R.int(21, 25), N = c * Math.pow(10, e);
        if (R.chance(0.5)) return { q: `How many ${f === 'NaCl' || f === 'MgCl2' ? 'formula units' : 'molecules'} are in ${q(mol, 'mol')} of ${nameOf(f)}? Use 6.02 × 10<sup>23</sup> per mole.`, a: num(mol * 6.02e23, null), traps: [trap(mol / 6.02e23, 'invert', 'You divided. Even a small part of a mole holds a huge number.')], hints: ['How many are in one mole?', 'Particles = moles × 6.02 × 10²³.'], sol: [`(${g(mol)})(6.02 × 10<sup>23</sup>) = ${n(mol * 6.02e23)}`] };
        return { q: `A sample contains ${g(c)} × 10<sup>${e}</sup> molecules of ${nameOf(f)}. How many moles is that? Use 6.02 × 10<sup>23</sup> per mole.`, a: num(N / 6.02e23, 'mol'), traps: [trap(6.02e23 / N, 'invert', 'Upside down. How many groups of 6.02 × 10²³ do you have?'), trap(N * 6.02e23, 'invert', 'You multiplied. How many groups of 6.02 × 10²³ do you have?')].filter(t => Math.abs(t.v / (N / 6.02e23) - 1) > 0.03), hints: ['Is it more than one mole, or less?', 'Moles = particles ÷ 6.02 × 10²³.'], sol: [`$frac{${g(c)} × 10^{${e}}}{6.02 × 10^{23}}$ = ${r(N / 6.02e23, 'mol')}`] };
      } },
      { id: 'two', name: 'The two-step bridge', can: 'go from grams to particles through moles', gen(R) {
        const f = R.pick(simple.filter(x => x !== 'NaCl' && x !== 'KNO3' && x !== 'MgCl2' && x !== 'CaCO3' && x !== 'Fe2O3' && x !== 'NaHCO3')), M = molar(f), m = R.step(1, 90, 0.5), N = m / M * 6.02e23, a = MO.atoms(f), e = R.pick(Object.keys(a).filter(x => a[x] > 1));
        if (e && R.chance(0.5)) return { q: `How many **${el[e].name.toLowerCase()} atoms** are in ${q(m, 'g')} of ${nameOf(f)}, ${cf(f)}?`, a: num(N * a[e], null), traps: [trap(N, 'paren-sub', `That is the number of molecules. Each one holds ${a[e]} ${el[e].name.toLowerCase()} atoms.`), trap(m * 6.02e23 * a[e], 'mole-skip', 'You went straight from grams to particles. Stop at moles on the way.')], hints: ['How many molecules are there? How many of these atoms are in each?', 'Grams → moles → molecules → atoms.'], sol: [`Moles: ${g(m)} ÷ ${n(M, 4)} = ${r(m / M, 'mol')}.`, `Molecules: × 6.02 × 10<sup>23</sup> = ${n(N)}.`, `Each has ${a[e]} ${e}: ${n(N * a[e])} atoms`] };
        return { q: `How many molecules are in ${q(m, 'g')} of ${nameOf(f)}, ${cf(f)}?`, a: num(N, null), traps: [trap(m * 6.02e23, 'mole-skip', 'You went straight from grams to particles. Stop at moles on the way.'), trap(m * M * 6.02e23, 'invert', 'Divide the grams by the molar mass to get moles.')], hints: ['What is halfway between grams and molecules?', 'Grams ÷ molar mass = moles. Moles × 6.02 × 10²³ = molecules.'], sol: [`Molar mass: ${r(M, 'g/mol', 4)}.`, `Moles: ${g(m)} ÷ ${n(M, 4)} = ${r(m / M, 'mol')}.`, `Molecules: ${n(m / M)} × 6.02 × 10<sup>23</sup> = ${n(N)}`] };
      } }
    ],
    notes: {
      big: ['A mole is a [[number|count]]: 6.02 × 10 to the [[23]].', 'Molar mass is the mass in grams of one [[mole]].', 'To go from grams to particles, always go through [[moles]].', 'A small number outside parentheses multiplies [[everything|all of it]] inside.'],
      eqs: [{ e: 'n = frac{m}{M}', of: [['n', 'amount', 'mol'], ['m', 'mass', 'g'], ['M', 'molar mass', 'g/mol']] }, { e: 'N = n × 6.02 × 10^{23}', of: [['N', 'number of particles', '']] }],
      steps: ['Count the [[atoms]] of each element in the formula.', 'Add up the [[molar mass]].', 'Grams to moles: [[divide]]. Moles to grams: [[multiply]].']
    }
  });

  /* ------------------------------------------------------------------ */
  const B = (l, r, c) => ({ l: l.split(' '), r: r.split(' '), c });
  const easy = [B('H2 O2', 'H2O', [2, 1, 2]), B('N2 H2', 'NH3', [1, 3, 2]), B('Na Cl2', 'NaCl', [2, 1, 2]), B('Mg O2', 'MgO', [2, 1, 2]), B('H2O2', 'H2O O2', [2, 2, 1]), B('K Br2', 'KBr', [2, 1, 2]), B('CO O2', 'CO2', [2, 1, 2]), B('Ca O2', 'CaO', [2, 1, 2]), B('SO2 O2', 'SO3', [2, 1, 2]), B('HgO', 'Hg O2', [2, 2, 1])];
  const mid = [B('Al O2', 'Al2O3', [4, 3, 2]), B('Fe O2', 'Fe2O3', [4, 3, 2]), B('KClO3', 'KCl O2', [2, 2, 3]), B('Al Cl2', 'AlCl3', [2, 3, 2]), B('Fe Cl2', 'FeCl3', [2, 3, 2]), B('P Cl2', 'PCl3', [2, 3, 2]), B('Fe2O3 C', 'Fe CO', [1, 3, 2, 3]), B('Al HCl', 'AlCl3 H2', [2, 6, 2, 3]), B('NH3 O2', 'NO H2O', [4, 5, 4, 6]), B('Na H2O', 'NaOH H2', [2, 2, 2, 1])];
  const burn = [B('CH4 O2', 'CO2 H2O', [1, 2, 1, 2]), B('C2H6 O2', 'CO2 H2O', [2, 7, 4, 6]), B('C3H8 O2', 'CO2 H2O', [1, 5, 3, 4]), B('C4H10 O2', 'CO2 H2O', [2, 13, 8, 10]), B('C2H4 O2', 'CO2 H2O', [1, 3, 2, 2]), B('C6H12O6 O2', 'CO2 H2O', [1, 6, 6, 6]), B('C5H12 O2', 'CO2 H2O', [1, 8, 5, 6]), B('C2H6O O2', 'CO2 H2O', [1, 3, 2, 3])];
  const poly = [B('Ca(OH)2 HCl', 'CaCl2 H2O', [1, 2, 1, 2]), B('Ca(OH)2 H3PO4', 'Ca3(PO4)2 H2O', [3, 2, 1, 6]), B('AgNO3 CaCl2', 'AgCl Ca(NO3)2', [2, 1, 2, 1]), B('Al2(SO4)3 NaOH', 'Al(OH)3 Na2SO4', [1, 6, 2, 3]), B('Pb(NO3)2 KI', 'PbI2 KNO3', [1, 2, 1, 2]), B('Mg(OH)2 H2SO4', 'MgSO4 H2O', [1, 1, 1, 2]), B('NaOH H2SO4', 'Na2SO4 H2O', [2, 1, 1, 2]), B('Ba(NO3)2 Na2SO4', 'BaSO4 NaNO3', [1, 1, 1, 2]), B('Fe(OH)3 H2SO4', 'Fe2(SO4)3 H2O', [2, 3, 1, 6])];
  const balance = (list, hints) => R => { const x = R.pick(list), t = MO.tally(x.l, x.c, 0); return { q: `Balance the equation. Change only the numbers in front.`, a: { k: 'bal', l: x.l, r: x.r, c: x.c }, hints, sol: [`Balanced: ${eqn(x)}`, `Check each side: ${Object.keys(t).map(e => t[e] + ' ' + e).join(', ')}.`] }; };
  const kinds = { synthesis: ['Synthesis', 'two or more things join into one'], decomposition: ['Decomposition', 'one thing breaks into several'], single: ['Single replacement', 'one element swaps places with another'], double: ['Double replacement', 'two compounds swap partners'], combustion: ['Combustion', 'a fuel burns in oxygen to give CO₂ and water'] };
  const typed = [['synthesis', [easy[0], easy[1], easy[2], mid[0]]], ['decomposition', [easy[4], mid[2], easy[9]]], ['single', [mid[7], mid[9], B('Zn CuCl2', 'ZnCl2 Cu', [1, 1, 1, 1]), B('Cl2 KBr', 'KCl Br2', [1, 2, 2, 1])]], ['double', [poly[2], poly[4], poly[7], poly[0]]], ['combustion', burn]];
  MO.topic({
    id: 'balancing', unit: 'chem', name: 'Balancing equations', sub: 'Atoms in, atoms out',
    lab: { sim: 'balance', mode: 'count' }, table: true,
    flip: [
      { h: 'Atoms are rearranged, not made', p: 'A reaction breaks some bonds and makes others. Every atom that goes in must come out. A balanced equation is a careful count that shows it.', c: { q: 'You burn 2 g of hydrogen with 16 g of oxygen, and nothing escapes. What mass of water do you get?', o: [['18 g', true, 'Yes. Every atom is still there.'], ['Less than 18 g', false, 'Where would the missing atoms go?'], ['More than 18 g', false, 'Where would the extra atoms come from?']] } },
      { h: 'Change the big numbers, never the small ones', p: 'The small numbers say what a substance is. H₂O is water, and H₂O₂ is a bleach. The big number in front only says how many you have.', c: { q: 'You need one more oxygen on the right of H₂ + O₂ → H₂O. What may you do?', o: [['Write 2 H₂O', true, 'Yes. Then fix the hydrogen on the left.'], ['Write H₂O₂', false, 'That is hydrogen peroxide, a different substance.'], ['Write H₂O + O', false, 'You can’t add a new product. What about more water?']] } },
      { h: 'Save the loner for last', p: 'Start with the element that appears in the fewest places. Leave anything standing alone, such as O₂ or H₂, until the end, because changing it won’t upset anything else.', c: { q: 'When you burn propane, C₃H₈, what should you balance last?', o: [['Oxygen', true, 'Yes. O₂ is alone on the left, so it can be fixed at the end.'], ['Carbon', false, 'Carbon appears once on each side, so it is easy to do first.'], ['Hydrogen', false, 'Hydrogen appears once on each side, so do it early.']] } }
    ],
    think: {
      name: 'The gasoline equation', task: 'Gasoline is mostly octane, C₈H₁₈. It burns in O₂ to make CO₂ and H₂O. **Balance it.** Then settle this argument: *“A gallon of gas weighs 6 pounds. A website says burning it makes 19 pounds of CO₂. That can’t be right.”* **Is it possible?**',
      a: { k: 'bal', l: ['C8H18', 'O2'], r: ['CO2', 'H2O'], c: [2, 25, 16, 18] },
      keep: ['Which element will you leave for last?', 'If you end up with half an O₂, what can you do to the whole equation?', 'What goes into the fire besides gasoline?'],
      more: ['How many grams of oxygen does each gram of octane use?', 'Your car goes 30 miles on a gallon. How much CO₂ is a trip across the state?', 'Write a balanced equation for a candle, using C₂₅H₅₂.'],
      wrap: 'With one octane you get 8 CO₂, 9 H₂O and 12½ O₂. Double everything: 2 C₈H₁₈ + 25 O₂ → 16 CO₂ + 18 H₂O. The website is right. Most of the mass of the CO₂ is oxygen from the air, which nobody weighed at the pump.'
    },
    slices: [
      { id: 'easy', name: 'Small equations', can: 'balance a simple equation', gen: balance(easy, ['Count each atom on both sides. Which one is out of balance?', 'If one side has 2 of an atom and the other has 1, put a 2 in front of the lonely one. Then recount.']) },
      { id: 'mid', name: 'Odd and even', can: 'balance when the numbers don’t match easily', gen: balance(mid, ['Is there an atom that comes in twos on one side and threes on the other?', 'Twos and threes meet at six. Make both sides six, then fix the rest.']) },
      { id: 'burn', name: 'Burning fuels', can: 'balance a combustion equation', gen: balance(burn, ['Which element can you save until the very end?', 'Carbon first, then hydrogen, then oxygen. If you need half an O₂, double everything.']) },
      { id: 'poly', name: 'Groups that stick together', can: 'balance equations with polyatomic ions', gen: balance(poly, ['Does any group of atoms stay together from left to right?', 'Count groups such as NO₃ or SO₄ as one thing. Count the H in OH and in H₂O together at the end.']) },
      { id: 'type', name: 'What kind of reaction?', can: 'name the type of a reaction', gen(R) {
        const [k, list] = R.pick(typed), x = R.pick(list), others = R.some(Object.keys(kinds).filter(y => y !== k), 3);
        return { q: `What type of reaction is this? <span class="eqn">${eqn(x)}</span>`, a: mc([k].concat(others).map(y => [kinds[y][0], y === k, `In that type, ${kinds[y][1]}. Look at the pattern again.`, 'concept'])), hints: ['How many substances go in? How many come out? Did anything swap?', 'One product: synthesis. One reactant: decomposition. A lone element swaps in: single. Partners swap: double. CO₂ and H₂O from a fuel: combustion.'], sol: [`Here ${kinds[k][1]}.`, `That is ${kinds[k][0].toLowerCase()}.`] };
      } }
    ],
    notes: {
      big: ['Atoms are never [[created|made]] or [[destroyed|lost]] in a reaction, only rearranged.', 'You may change the numbers in [[front]], but never the [[subscripts|small numbers]].', 'A finished equation uses the [[smallest|lowest]] whole numbers.'],
      eqs: [{ e: '2<span class="cf">H<sub>2</sub></span> + <span class="cf">O<sub>2</sub></span> → 2<span class="cf">H<sub>2</sub>O</span>'.replace(/(\d)<span class="cf">/g, '$1 <span class="cf">'), of: [] }],
      steps: ['Tally every atom on [[both]] sides.', 'Leave lone elements such as O₂ until [[last|the end]].', 'If you get a half, [[double]] everything.']
    }
  });

  /* ------------------------------------------------------------------ */
  const rx = [easy[0], easy[1], easy[3], mid[0], burn[0], burn[2], mid[6], mid[7], B('Zn HCl', 'ZnCl2 H2', [1, 2, 1, 1]), easy[2]];
  const nm = Object.assign({ H2: 'hydrogen', O2: 'oxygen', N2: 'nitrogen', Mg: 'magnesium', MgO: 'magnesium oxide', Al: 'aluminum', Al2O3: 'aluminum oxide', C: 'carbon', Fe: 'iron', CO: 'carbon monoxide', HCl: 'hydrogen chloride', AlCl3: 'aluminum chloride', Zn: 'zinc', ZnCl2: 'zinc chloride', Na: 'sodium', Cl2: 'chlorine', Fe2O3: 'iron(III) oxide' }, { H2O: names.H2O, CO2: names.CO2, NaCl: 'sodium chloride', CH4: names.CH4, NH3: names.NH3, C3H8: names.C3H8 });
  MO.topic({
    id: 'reactions', unit: 'chem', name: 'Reaction amounts', sub: 'Stoichiometry: a recipe for atoms',
    lab: { sim: 'recipe', mode: 'limit' }, table: true,
    flip: [
      { h: 'An equation is a recipe', p: '2 H₂ + O₂ → 2 H₂O says: for every 2 moles of hydrogen, use 1 mole of oxygen, and get 2 moles of water. The big numbers are the mole ratio.', c: { q: 'You have 6 moles of H₂. How many moles of O₂ do you need?', o: [['3', true, 'Yes. Half as many as the hydrogen.'], ['6', false, 'The ratio is 2 to 1, not 1 to 1.'], ['12', false, 'The ratio is the other way up. Hydrogen is the one with the 2.']] } },
      { h: 'Recipes count in moles, not grams', p: 'The ratio counts molecules, and different molecules weigh different amounts. So change grams to moles, use the ratio, then change back.', c: { q: 'Which path is right for grams of A to grams of B?', o: [['grams A → moles A → moles B → grams B', true, 'Yes. The ratio only works in the middle.'], ['grams A → grams B, using the ratio', false, 'The ratio counts molecules, not grams.'], ['grams A → moles B → grams B', false, 'You need the molar mass of A before you can use the ratio.']] } },
      { h: 'Something runs out first', p: 'If you have 10 slices of bread and 3 slices of cheese, the cheese decides how many sandwiches you make. In a reaction, that is the limiting reactant.', c: { q: 'Bikes need 2 wheels and 1 frame. You have 9 wheels and 6 frames. What limits you?', o: [['Wheels', true, 'Yes. 9 wheels make 4 bikes, and 6 frames could make 6.'], ['Frames', false, 'You have fewer frames, but each bike needs only one.'], ['Neither', false, 'How many bikes can each one make?']] } }
    ],
    think: {
      name: 'S’mores for the whole class', task: 'One s’more takes **2 graham crackers, 1 marshmallow and 3 pieces of chocolate**. You have **20 crackers, 8 marshmallows and 27 pieces of chocolate**. **How many s’mores can you make, and what is left over?** Now write the “equation” for a s’more, and say what a chemist would call each part of your answer.',
      a: int(8, 'S’mores you can make'),
      keep: ['How many could you make if everything else were free?', 'Do you have the least of the thing that runs out? Does that matter?', 'What would you buy if you could only buy one thing?'],
      more: ['Crackers weigh 7 g, marshmallows 7 g and chocolate pieces 4 g. What does one s’more weigh? What does your whole batch weigh?', 'You only managed 6 because two fell in the fire. What is your percent yield?', 'Now do it with atoms: 5.0 g of H₂ and 32 g of O₂. What runs out?'],
      wrap: 'Crackers could make 10, marshmallows 8 and chocolate 9, so marshmallows are the limiting reactant and you can make 8. Left over: 4 crackers and 3 pieces of chocolate. 2 C + M + 3 Ch → s’more. The amount you could make is the theoretical yield, and what is left is the excess.'
    },
    slices: [
      { id: 'ratio', name: 'Mole ratios', can: 'use the numbers in a balanced equation', gen(R) {
        const x = R.pick(rx), all = x.l.concat(x.r); let i, j, k = 0; do { i = R.int(0, all.length - 1); j = R.int(0, all.length - 1); } while (i === j || (x.c[i] === x.c[j] && k++ < 20)); const m = R.step(0.2, 12, 0.1), v = m * x.c[j] / x.c[i], reactJ = j < x.l.length, reactI = i < x.l.length;
        const ask = reactI && reactJ ? `How many moles of ${cf(all[j])} react with ${q(m, 'mol')} of ${cf(all[i])}?` : reactI ? `How many moles of ${cf(all[j])} can ${q(m, 'mol')} of ${cf(all[i])} make?` : reactJ ? `How many moles of ${cf(all[j])} are needed to make ${q(m, 'mol')} of ${cf(all[i])}?` : `How many moles of ${cf(all[j])} form along with ${q(m, 'mol')} of ${cf(all[i])}?`;
        return { q: `<span class="eqn">${eqn(x)}</span> ${ask}`, a: num(v, 'mol'), traps: [trap(m, 'ratio-one', 'That assumes one of each. Look at the big numbers in the equation.'), trap(m * x.c[i] / x.c[j], 'ratio-flip', 'The ratio is upside down. Put the one you want on top.')].filter(t => Math.abs(t.v / v - 1) > 0.02), hints: ['Which has the bigger number in front? Should you end up with more moles or fewer?', 'Multiply by the number in front of what you want, over the number in front of what you have.'], sol: [`The ratio is ${x.c[j]} mol ${cf(all[j])} for every ${x.c[i]} mol ${cf(all[i])}.`, `${g(m)} × $frac{${x.c[j]}}{${x.c[i]}}$ = ${r(v, 'mol')}`] };
      } },
      { id: 'mass', name: 'Grams to grams', can: 'predict masses in a reaction', gen(R) {
        const x = R.pick(rx), i = R.int(0, x.l.length - 1), j = R.int(0, x.r.length - 1), A = x.l[i], P = x.r[j], ca = x.c[i], cp = x.c[x.l.length + j], m = R.step(2, 95, 0.5), MA = molar(A), MP = molar(P), v = m / MA * cp / ca * MP;
        return { q: `<span class="eqn">${eqn(x)}</span> What mass of ${nm[P]} can be made from ${q(m, 'g')} of ${nm[A]}, if there is plenty of everything else?`, a: num(v, 'g'), traps: [trap(m * cp / ca, 'mole-skip', 'You used the ratio on grams. It counts moles.'), trap(m / MA * MP, 'ratio-one', 'You skipped the ratio. Look at the numbers in front.'), trap(m / MA * ca / cp * MP, 'ratio-flip', 'The ratio is upside down. Put the one you want on top.'), trap(m / MA * cp / ca, 'concept', 'Those are moles. Change them to grams.')].filter(t => Math.abs(t.v / v - 1) > 0.03), hints: ['The recipe counts moles. What do you have to do to your grams first?', 'Grams → moles → use the ratio → grams.'], sol: [`Moles of ${cf(A)}: ${g(m)} ÷ ${n(MA, 4)} = ${r(m / MA, 'mol')}.`, `Ratio: × $frac{${cp}}{${ca}}$ = ${r(m / MA * cp / ca, 'mol')} of ${cf(P)}.`, `Grams: × ${n(MP, 4)} = ${r(v, 'g')}`] };
      } },
      { id: 'limit', name: 'What runs out?', can: 'find the limiting reactant', gen(R) {
        const x = R.pick(rx.filter(y => y.l.length === 2)), [A, D] = x.l, P = x.r[0], cp = x.c[2]; let mA, mD, sA, sD, k = 0; do { mA = R.int(4, 90); mD = R.int(4, 90); sA = mA / molar(A) / x.c[0]; sD = mD / molar(D) / x.c[1]; } while (k++ < 80 && (Math.min(sA, sD) / Math.max(sA, sD) > 0.85 || Math.min(sA, sD) / Math.max(sA, sD) < 0.2));
        const lim = sA < sD ? A : D, oth = lim === A ? D : A, s = Math.min(sA, sD), v = s * cp * molar(P), wrong = Math.max(sA, sD) * cp * molar(P), why = (lim === A ? mA < mD : mD < mA) ? 'It has the bigger mass, but is it enough? Work out how much product each one could make.' : 'It has the smaller mass, but that isn’t the test. How much product could each one make?';
        return { q: `<span class="eqn">${eqn(x)}</span> You mix ${q(mA, 'g')} of ${nm[A]} with ${q(mD, 'g')} of ${nm[D]}. Which one runs out first, and what mass of ${nm[P]} can form?`, a: [mc([[nm[lim], true], [nm[oth], false, why, 'limiting-small'], ['They run out together', false, 'Work out how much product each one could make. Are they equal?', 'limiting-small']], { label: 'Runs out first', keep: false }), num(v, 'g', { label: `Mass of ${nm[P]}` })], traps: [trap(wrong, 'limiting-small', 'That is how much the leftover one could make. The other runs out before that.', { i: 1 }), trap(mA + mD, 'concept', 'Not everything reacts. Some of one reactant is left over.', { i: 1 })].filter(t => Math.abs(t.v / v - 1) > 0.03), hints: ['Pretend each one is the only thing you are short of. How much product would it make?', 'Work out the product from each reactant. The smaller answer is the real one.'], sol: [`${cf(A)}: ${mA} g ÷ ${n(molar(A), 4)} = ${r(mA / molar(A), 'mol')}, enough for ${r(sA * cp, 'mol')} of ${cf(P)}.`, `${cf(D)}: ${mD} g ÷ ${n(molar(D), 4)} = ${r(mD / molar(D), 'mol')}, enough for ${r(sD * cp, 'mol')}.`, `The smaller amount wins, so ${nm[lim]} runs out first.`, `Mass: ${n(s * cp)} × ${n(molar(P), 4)} = ${r(v, 'g')}`] };
      } },
      { id: 'yield', name: 'Percent yield', can: 'compare what you got with what was possible', gen(R) {
        const th = R.step(5, 90, 0.5), p = R.int(38, 96), ac = Number((th * p / 100).toPrecision(3)), y = ac / th * 100;
        if (R.chance(0.55)) return { q: `A reaction could make ${q(th, 'g')} of product. A student collects ${q(ac, 'g')}. What is the percent yield?`, a: num(y, '%', { fix: true }), traps: [trap(th / ac * 100, 'invert', 'That is over 100%, which would mean making atoms from nothing.'), trap(100 - y, 'percent-base', 'That is the percent that was lost.')].filter(t => Math.abs(t.v / y - 1) > 0.03), hints: ['Can you get more than the most possible?', 'Percent yield = what you got ÷ what was possible × 100.'], sol: [`$frac{${q(ac, 'g')}}{${q(th, 'g')}}$ × 100 = ${r(y, '%')}`] };
        const want = R.int(5, 60); return { q: `A reaction usually gives a ${g(p)}% yield. You need to end up with ${q(want, 'g')} of product. What theoretical yield should you plan for?`, a: num(want / p * 100, 'g'), traps: [trap(want * p / 100, 'invert', 'That is less than you need. You will lose some, so should you plan for more or less?')], hints: ['Some will be lost. Should you plan for more than you need, or less?', 'Theoretical = needed ÷ (percent as a decimal).'], sol: [`Needed = ${g(p / 100)} × theoretical.`, `Theoretical = ${g(want)} ÷ ${g(p / 100)} = ${r(want / p * 100, 'g')}`] };
      } }
    ],
    notes: {
      big: ['The big numbers in a balanced equation are a ratio of [[moles]], not grams.', 'The [[limiting]] reactant runs out first and decides how much product you get.', 'Percent yield compares what you [[got|made|collected]] with what was possible.'],
      eqs: [{ e: 'percent yield = frac{actual}{theoretical} × 100', of: [] }],
      steps: ['Check that the equation is [[balanced]].', 'Change grams to [[moles]].', 'Multiply by the ratio: what you [[want]] over what you have.', 'Change back to [[grams]] if you need to.']
    }
  });

  /* ------------------------------------------------------------------ */
  const K = c => clean(c + 273);
  MO.topic({
    id: 'gases', unit: 'chem', name: 'Gas laws', sub: 'Pressure, volume and temperature',
    lab: { sim: 'piston', mode: 'gas' },
    flip: [
      { h: 'Pressure is a storm of tiny hits', p: 'Gas particles fly around and bounce off the walls. Pressure is the total push of all those hits. More hits, or harder hits, means more pressure.', c: { q: 'You squeeze a gas into half the space without heating it. The pressure…', o: [['doubles', true, 'Yes. The walls get hit twice as often.'], ['halves', false, 'Less space means more crowded. Do the walls get hit more or less?'], ['stays the same', false, 'The particles have less far to go between hits.']] } },
      { h: 'Gases care about absolute temperature', p: 'Temperature measures how hard the particles move, and zero motion is −273 °C. Gas laws only work in kelvin, which counts up from that true zero: K = °C + 273.', c: { q: 'A gas goes from 20 °C to 40 °C at a fixed volume. Its pressure…', o: [['goes up by about 7%', true, 'Yes. 293 K to 313 K is only a little hotter.'], ['doubles', false, 'In kelvin, is 313 twice 293?'], ['stays the same', false, 'The particles hit harder when they are hotter.']] } },
      { h: 'One equation holds them all', p: '$PV = nRT$. Use $R$ = 0.0821 when pressure is in atm and volume in liters. When some things stay the same, cancel them, and you get all the simpler laws.', c: { q: 'You double the number of particles in a rigid tank at the same temperature. The pressure…', o: [['doubles', true, 'Yes. Twice as many particles to hit the walls.'], ['stays the same', false, 'More particles, same space. What happens at the walls?'], ['halves', false, 'More particles means more hits.']] } }
    ],
    think: {
      name: 'Chips on the mountain', task: 'A sealed chip bag holds **0.50 L** of gas at sea level, at 1.00 atm and 22 °C. You drive it up a mountain where the pressure is **0.70 atm** and it is **5 °C**. The bag can stretch to 0.65 L before it pops. **Does it pop?** Which matters more here, the pressure or the cold?',
      a: num(0.673, 'L', { label: 'Volume the gas would need' }),
      keep: ['What pushes in on the bag? What pushes out?', 'Do the two changes work together, or against each other?', 'What stays the same because the bag is sealed?'],
      more: ['How cold would it need to be for the bag to survive?', 'At what pressure does it pop if you keep it at 22 °C?', 'What happens to a water bottle you sealed on the mountain and drove back down?'],
      wrap: '$V_2$ = 0.50 × (1.00 ÷ 0.70) × (278 ÷ 295) = 0.673 L, which is more than 0.65 L, so it pops. The lower pressure makes the gas grow by 43%, while the cold shrinks it by only 6%, so pressure matters much more.'
    },
    slices: [
      { id: 'boyle', name: 'Squeeze it', can: 'relate pressure and volume', gen(R) {
        const P1 = R.step(0.6, 4, 0.1), V1 = R.step(1, 20, 0.5), V2 = Number((V1 * R.pick([0.3, 0.4, 0.5, 0.6, 1.5, 2, 2.5])).toFixed(1)), P2 = P1 * V1 / V2;
        if (R.chance(0.5)) return { q: `A gas at ${q(P1, 'atm')} fills ${q(V1, 'L')}. Its volume is changed to ${q(V2, 'L')} at the same temperature. What is the new pressure?`, a: num(P2, 'atm'), traps: [trap(P1 * V2 / V1, 'gas-direct', 'Check the direction. ' + (V2 < V1 ? 'You squeezed it, so the pressure should go up.' : 'You gave it more room, so the pressure should go down.'))], hints: [V2 < V1 ? 'It has less room. Should the pressure rise or fall?' : 'It has more room. Should the pressure rise or fall?', '$P_1 V_1 = P_2 V_2$.'], sol: [`Same temperature: $P_1 V_1 = P_2 V_2$.`, `$P_2 = frac{P_1 V_1}{V_2} = frac{(${g(P1)})(${g(V1)})}{${g(V2)}}$ = ${r(P2, 'atm')}`] };
        const Pn = Number((P1 * R.pick([0.5, 0.8, 1.3, 2, 2.5])).toFixed(1)), Vn = P1 * V1 / Pn; return { q: `A ${R.pick(['diver’s bubble', 'syringe of air', 'weather balloon'])} has a volume of ${q(V1, 'L')} at ${q(P1, 'atm')}. The pressure changes to ${q(Pn, 'atm')} at the same temperature. What is the new volume?`, a: num(Vn, 'L'), traps: [trap(V1 * Pn / P1, 'gas-direct', 'Check the direction. ' + (Pn > P1 ? 'More pressure outside should squeeze it smaller.' : 'Less pressure outside should let it grow.'))], hints: ['Will it get bigger or smaller?', '$P_1 V_1 = P_2 V_2$.'], sol: [`Same temperature: $P_1 V_1 = P_2 V_2$.`, `$V_2 = frac{P_1 V_1}{P_2} = frac{(${g(P1)})(${g(V1)})}{${g(Pn)}}$ = ${r(Vn, 'L')}`] };
      } },
      { id: 'charles', name: 'Heat it', can: 'use kelvin when temperature changes', gen(R) {
        const t1 = R.int(-10, 60), t2 = t1 + R.sign() * R.int(25, 120) < -60 ? t1 + 70 : t1 + R.int(25, 160), x = R.step(0.8, 12, 0.1), fixV = R.chance(0.5), v = x * K(t2) / K(t1), u = fixV ? 'atm' : 'L';
        return { q: fixV ? `A sealed, rigid can holds gas at ${q(x, 'atm')} and ${q(t1, '°C')}. It is heated to ${q(t2, '°C')}. What is the new pressure?` : `A balloon has a volume of ${q(x, 'L')} at ${q(t1, '°C')}. It is warmed to ${q(t2, '°C')} at the same pressure. What is the new volume?`, a: num(v, u), traps: [t1 > 0 ? trap(x * t2 / t1, 'kelvin', 'You used °C. Zero °C isn’t zero motion, so change to kelvin first.') : null, trap(x * K(t1) / K(t2), 'gas-direct', 'Check the direction. Hotter should mean more, not less.')].filter(Boolean),
          hints: ['Hotter particles hit harder. Which way should the answer go?', `Change both temperatures to kelvin, then use $frac{${fixV ? 'P' : 'V'}_1}{T_1} = frac{${fixV ? 'P' : 'V'}_2}{T_2}$.`], sol: [`Kelvin first: ${g(t1)} + 273 = ${K(t1)} K, and ${g(t2)} + 273 = ${K(t2)} K.`, `$${fixV ? 'P' : 'V'}_2$ = ${g(x)} × $frac{${K(t2)}}{${K(t1)}}$ = ${r(v, u)}`] };
      } },
      { id: 'both', name: 'Everything at once', can: 'use the combined gas law', gen(R) {
        const P1 = R.step(0.7, 3, 0.1), V1 = R.step(0.5, 15, 0.5), t1 = R.int(5, 45); let P2 = R.step(0.4, 3, 0.1), t2 = R.int(-40, 140); if (Math.abs(P2 - P1) < 0.15) P2 = clean(P1 + 0.6); if (Math.abs(t2 - t1) < 15) t2 += 40; const v = P1 * V1 * K(t2) / K(t1) / P2;
        return { q: `A gas fills ${q(V1, 'L')} at ${q(P1, 'atm')} and ${q(t1, '°C')}. What volume does it fill at ${q(P2, 'atm')} and ${q(t2, '°C')}?`, a: num(v, 'L'), traps: [trap(P1 * V1 * t2 / t1 / P2, 'kelvin', 'You used °C. Change both temperatures to kelvin.'), trap(P2 * V1 * K(t2) / K(t1) / P1, 'gas-direct', 'The pressures are swapped. More pressure should mean less volume.'), trap(P1 * V1 / P2, 'start-ignored', 'You handled the pressure. The temperature changed too.')].filter(t => Math.abs(t.v / v - 1) > 0.03),
          hints: ['Take one change at a time. What does the pressure do to the volume? What does the temperature do?', '$frac{P_1 V_1}{T_1} = frac{P_2 V_2}{T_2}$, in kelvin.'], sol: [`Kelvin: ${K(t1)} K and ${K(t2)} K.`, `$V_2 = V_1 × frac{P_1}{P_2} × frac{T_2}{T_1}$ = ${g(V1)} × $frac{${g(P1)}}{${g(P2)}}$ × $frac{${K(t2)}}{${K(t1)}}$`, `$V_2$ = ${r(v, 'L')}`] };
      } },
      { id: 'ideal', name: 'PV = nRT', can: 'use the ideal gas law', gen(R) {
        const m = R.step(0.1, 5, 0.1), t = R.int(-5, 95), Rg = 0.0821, w = R.pick(['P', 'V', 'n']), V = R.step(2, 45, 0.5), P = m * Rg * K(t) / V;
        if (w === 'P') return { q: `A ${q(V, 'L')} tank holds ${q(m, 'mol')} of gas at ${q(t, '°C')}. What is the pressure in atm? Use $R$ = 0.0821 L·atm/(mol·K).`, a: num(P, 'atm'), traps: [trap(m * Rg * t / V, 'kelvin', 'You used °C. Change it to kelvin.'), trap(m * 8.314 * K(t) / V, 'gas-constant', 'That R gives kilopascals. For atm, use 0.0821.')].filter(x => x.v > 0), hints: ['Is every number in the unit that R expects?', '$P = frac{nRT}{V}$, with $T$ in kelvin.'], sol: [`$T$ = ${g(t)} + 273 = ${K(t)} K`, `$P = frac{nRT}{V} = frac{(${g(m)})(0.0821)(${K(t)})}{${g(V)}}$ = ${r(P, 'atm')}`] };
        const P1 = R.step(0.6, 6, 0.1); if (w === 'V') return { q: `What volume does ${q(m, 'mol')} of gas fill at ${q(P1, 'atm')} and ${q(t, '°C')}? Use $R$ = 0.0821 L·atm/(mol·K).`, a: num(m * Rg * K(t) / P1, 'L'), traps: [trap(m * Rg * t / P1, 'kelvin', 'You used °C. Change it to kelvin.'), trap(m * 8.314 * K(t) / P1, 'gas-constant', 'That R is for kilopascals. For atm, use 0.0821.')].filter(x => x.v > 0), hints: ['Is every number in the unit that R expects?', '$V = frac{nRT}{P}$, with $T$ in kelvin.'], sol: [`$T$ = ${g(t)} + 273 = ${K(t)} K`, `$V = frac{nRT}{P} = frac{(${g(m)})(0.0821)(${K(t)})}{${g(P1)}}$ = ${r(m * Rg * K(t) / P1, 'L')}`] };
        return { q: `A ${q(V, 'L')} container holds gas at ${q(P1, 'atm')} and ${q(t, '°C')}. How many moles of gas are inside? Use $R$ = 0.0821 L·atm/(mol·K).`, a: num(P1 * V / Rg / K(t), 'mol'), traps: [t ? trap(P1 * V / Rg / t, 'kelvin', 'You used °C. Change it to kelvin.') : null, trap(Rg * K(t) / (P1 * V), 'invert', 'Upside down. More pressure or more volume should mean more gas.')].filter(x => x && x.v > 0), hints: ['Is every number in the unit that R expects?', '$n = frac{PV}{RT}$, with $T$ in kelvin.'], sol: [`$T$ = ${g(t)} + 273 = ${K(t)} K`, `$n = frac{PV}{RT} = frac{(${g(P1)})(${g(V)})}{(0.0821)(${K(t)})}$ = ${r(P1 * V / Rg / K(t), 'mol')}`] };
      } },
      { id: 'idea', name: 'Picture the particles', can: 'explain gases with particles', gen: bank([
        { q: 'Why does the pressure in a car tire rise on a hot day?', o: [['The particles move faster and hit the walls harder and more often', true], ['More air gets into the tire', false, 'The tire is sealed.', 'concept'], ['The particles get bigger', false, 'Particles don’t swell. They move faster.', 'concept'], ['The particles push each other apart', false, 'Gas particles hardly touch. What are they hitting?', 'concept']], h: ['What does temperature mean for one particle?', 'Pressure is the push from hits on the walls.'], s: ['Hotter means faster particles.', 'They hit the walls harder and more often, so the pressure rises.'] },
        { q: 'A sealed syringe is squeezed slowly to half its volume at a steady temperature. What changes for the particles?', o: [['They hit the walls twice as often', true], ['They move twice as fast', false, 'The temperature didn’t change, so neither did their speed.', 'concept'], ['There are twice as many of them', false, 'The syringe is sealed.', 'concept'], ['They become smaller', false, 'The particles are the same. There is less empty space.', 'concept']], h: ['Same temperature. What does that say about their speed?', 'Less room means a shorter trip between hits.'], s: ['Same temperature means the same speed.', 'With half the room, each wall is hit twice as often, so the pressure doubles.'] },
        { q: 'A gas is at 100 K. To double its pressure in a rigid tank, heat it to…', o: [['200 K', true], ['200 °C', false, 'Work in kelvin the whole way.', 'kelvin'], ['373 K', false, 'That adds 273 to a temperature that is already in kelvin.', 'kelvin'], ['150 K', false, 'Pressure follows the kelvin temperature directly.', 'concept']], h: ['At a fixed volume, how does pressure follow temperature?', '$P$ goes up in step with $T$ in kelvin.'], s: ['At a fixed volume, $P$ is proportional to $T$ in kelvin.', 'Double the pressure needs double the kelvin temperature: 200 K.'] },
        { q: 'Two balloons have the same volume, pressure and temperature. One holds helium and one holds oxygen. Which holds more particles?', o: [['They hold the same number', true], ['Helium, because it is lighter', false, 'Mass isn’t in $PV = nRT$. What is?', 'concept'], ['Oxygen, because it is heavier', false, 'Its particles are heavier, but how many are there?', 'concept']], h: ['Look at $PV = nRT$. Which letter tells you the kind of gas?', '$P$, $V$ and $T$ match. So what must $n$ do?'], s: ['$n = frac{PV}{RT}$ doesn’t mention the kind of gas.', 'Same $P$, $V$ and $T$ means the same $n$.'] }
      ]) }
    ],
    notes: {
      big: ['Gas pressure comes from particles [[hitting|colliding with|bouncing off]] the walls.', 'At a steady temperature, squeezing a gas to half the volume [[doubles]] its pressure.', 'Gas laws need temperature in [[kelvin|K]].', 'Pressure and volume are [[inversely|inverse]] related. Volume and temperature are [[directly|direct]] related.'],
      eqs: [{ e: 'frac{P_1 V_1}{T_1} = frac{P_2 V_2}{T_2}', of: [['P', 'pressure', 'atm'], ['V', 'volume', 'L'], ['T', 'temperature', 'K']] }, { e: 'PV = nRT', of: [['n', 'amount of gas', 'mol'], ['R', 'gas constant', 'L*atm/(mol*K)']] }],
      steps: ['Add [[273]] to change °C to kelvin.', 'Cross out whatever stays [[the same|constant]].', 'Before calculating, say whether the answer should go [[up]] or [[down]].']
    }
  });

  /* ------------------------------------------------------------------ */
  MO.topic({
    id: 'solutions', unit: 'chem', name: 'Solutions', sub: 'Molarity, mixing and dilution',
    lab: { sim: 'beaker', mode: 'mix' }, table: true,
    flip: [
      { h: 'Strength is amount per volume', p: 'Molarity is moles of dissolved stuff in each liter of solution: $M = frac{n}{V}$. A small glass and a big jug of the same lemonade are equally strong.', c: { q: 'You pour out half of a 2 M solution. What is the molarity of what is left?', o: [['2 M', true, 'Yes. Half the stuff in half the volume.'], ['1 M', false, 'The volume halved too.'], ['4 M', false, 'Nothing got more crowded.']] } },
      { h: 'Volume must be in liters', p: 'Molarity is per liter, so 250 mL has to become 0.250 L. Forgetting this puts you off by exactly a thousand.', c: { q: '0.5 mol is dissolved to make 250 mL of solution. What is the molarity?', o: [['2 M', true, 'Yes. 0.5 ÷ 0.250.'], ['0.002 M', false, 'That is 0.5 ÷ 250. Change mL to L.'], ['0.125 M', false, 'You multiplied. A smaller volume makes it stronger.']] } },
      { h: 'Adding water adds no stuff', p: 'Diluting spreads the same moles through more volume. The moles before equal the moles after: $M_1 V_1 = M_2 V_2$.', c: { q: 'You add water to 100 mL of 6 M acid until there are 300 mL. What is the new molarity?', o: [['2 M', true, 'Yes. Three times the volume, a third of the strength.'], ['18 M', false, 'Water makes it weaker.'], ['3 M', false, 'The total is 300 mL, three times the start.']] } }
    ],
    think: {
      name: 'Lemonade from concentrate', task: 'A 355 mL can of frozen lemonade concentrate is about **2.4 M** sugar. The label says: *add 3 cans of water*. **How strong is the lemonade?** Your friend says it is too weak and wants it **25% stronger**. **How much water should you add to the can instead?**',
      a: [num(0.6, 'mol/L', { label: 'Molarity from the label' }), num(781, 'mL', { label: 'Water for the stronger version', tol: 0.03 })],
      keep: ['After mixing, how many cans of liquid are there in all?', 'What stays exactly the same when you add water?', 'Your equation gives you a volume. Is that the water, or the whole jug?'],
      more: ['Ice melts and adds 200 mL. What is it now?', 'You already made the weak version. Can you fix it with a second can?', 'Orange juice is about 0.5 M sugar. How does your lemonade compare?'],
      wrap: 'Three cans of water plus one of concentrate makes four cans, so 2.4 ÷ 4 = 0.60 M. 25% stronger is 0.75 M. The total volume is then 2.4 × 355 ÷ 0.75 = 1,136 mL. Take away the 355 mL already there: add 781 mL of water, a bit over two cans.'
    },
    slices: [
      { id: 'mol', name: 'Moles per liter', can: 'find molarity', gen(R) {
        const f = R.pick(['NaCl', 'KNO3', 'C6H12O6', 'MgCl2', 'NaHCO3', 'C12H22O11']), M = molar(f), mL = R.int(2, 40) * 25, L = mL / 1000;
        if (R.chance(0.5)) { const m = R.step(0.05, 3, 0.05); return { q: `${q(m, 'mol')} of ${nameOf(f)} is dissolved to make ${q(mL, 'mL')} of solution. What is the molarity?`, a: num(m / L, 'mol/L'), traps: [trap(m / mL, 'convert-skip', 'Molarity is per liter. Change mL to L.'), trap(m * L, 'invert', 'You multiplied. The same amount in less space should be stronger.'), trap(L / m, 'invert', 'Upside down. Moles go on top.')].filter(t => Math.abs(t.v / (m / L) - 1) > 0.03), hints: ['If you had a whole liter of this, how many moles would be in it?', '$M = frac{n}{V}$, with the volume in liters.'], sol: [`${g(mL)} mL = ${q(L, 'L')}`, `$M = frac{n}{V} = frac{${q(m, 'mol')}}{${q(L, 'L')}}$ = ${r(m / L, 'mol/L')}`] }; }
        const g1 = R.step(2, 90, 0.5), v = g1 / M / L; return { q: `${q(g1, 'g')} of ${nameOf(f)}, ${cf(f)}, is dissolved to make ${q(mL, 'mL')} of solution. What is the molarity?`, a: num(v, 'mol/L'), traps: [trap(g1 / L, 'mole-skip', 'That is grams per liter. Change the grams to moles first.'), trap(g1 / M / mL, 'convert-skip', 'Molarity is per liter. Change mL to L.')], hints: ['Molarity counts moles. What do you have?', 'Grams ÷ molar mass = moles. Then divide by liters.'], sol: [`Moles: ${g(g1)} ÷ ${n(M, 4)} = ${r(g1 / M, 'mol')}.`, `$M = frac{${r(g1 / M, 'mol')}}{${q(L, 'L')}}$ = ${r(v, 'mol/L')}`] };
      } },
      { id: 'need', name: 'How much do I weigh out?', can: 'find the mass needed for a solution', gen(R) {
        const f = R.pick(['NaCl', 'KNO3', 'C6H12O6', 'MgCl2', 'NaHCO3', 'C12H22O11', 'CaCO3'].slice(0, 6)), M = molar(f), mL = R.int(2, 40) * 25, L = mL / 1000, c = R.step(0.05, 2.5, 0.05), v = c * L * M;
        return { q: `You need ${q(mL, 'mL')} of ${q(c, 'M')} ${nameOf(f)}, ${cf(f)}. What mass should you weigh out?`, a: num(v, 'g'), traps: [trap(c * mL * M, 'convert-skip', 'That is a thousand times too much. Change mL to L.'), trap(c * L, 'concept', 'Those are moles. Change them to grams.'), trap(c / L * M, 'invert', 'A bigger flask should need more. Multiply by the volume.')].filter(t => Math.abs(t.v / v - 1) > 0.03), hints: ['How many moles belong in that much solution?', 'Moles = molarity × liters. Grams = moles × molar mass.'], sol: [`Moles: (${g(c)} mol/L)(${g(L)} L) = ${r(c * L, 'mol')}.`, `Mass: ${n(c * L)} × ${n(M, 4)} = ${r(v, 'g')}`] };
      } },
      { id: 'dil', name: 'Dilution', can: 'use M₁V₁ = M₂V₂', gen(R) {
        const c1 = R.pick([2, 3, 4, 6, 8, 10, 12]), c2 = clean(R.step(0.1, Math.min(1.8, c1 * 0.6), 0.1)), V2 = R.int(2, 40) * 25, V1 = c2 * V2 / c1;
        if (R.chance(0.55)) return { q: `You want ${q(V2, 'mL')} of ${q(c2, 'M')} acid, starting from ${q(c1, 'M')} stock. How many milliliters of stock do you need?`, a: num(V1, 'mL'), traps: [trap(c1 * V2 / c2, 'gas-direct', 'That is more than the final volume. Strong stock should need only a little.')], hints: ['Will you need a lot of the strong stock, or a little?', '$M_1 V_1 = M_2 V_2$.'], sol: [`Same moles before and after: $M_1 V_1 = M_2 V_2$.`, `$V_1 = frac{(${g(c2)})(${g(V2)})}{${g(c1)}}$ = ${r(V1, 'mL')}`] };
        const v1 = R.int(1, 10) * 10, v2 = v1 + R.int(2, 30) * 20, c = c1 * v1 / v2; return { q: `${q(v1, 'mL')} of ${q(c1, 'M')} solution is diluted to a total of ${q(v2, 'mL')}. What is the new molarity?`, a: num(c, 'mol/L'), traps: [trap(c1 * v2 / v1, 'gas-direct', 'Adding water should make it weaker.'), trap(c1 * v1 / (v1 + v2), 'add-total', `The total is already ${v2} mL. Don’t add the start again.`)].filter(t => Math.abs(t.v / c - 1) > 0.03), hints: ['Did the amount of dissolved stuff change?', '$M_1 V_1 = M_2 V_2$, where $V_2$ is the total.'], sol: [`Same moles before and after: $M_1 V_1 = M_2 V_2$.`, `$M_2 = frac{(${g(c1)})(${g(v1)})}{${g(v2)}}$ = ${r(c, 'mol/L')}`] };
      } },
      { id: 'water', name: 'How much water to add', can: 'tell the total volume from the water added', gen(R) {
        const c1 = R.step(1.5, 9, 0.5), V1 = R.int(2, 24) * 10, k = R.pick([1.25, 1.5, 2, 2.5, 3, 4, 5]), c2 = clean(c1 / k), add = V1 * (k - 1);
        return { q: `How much water must be **added** to ${q(V1, 'mL')} of ${q(c1, 'M')} solution to bring it down to ${q(Number(c2.toPrecision(3)), 'M')}?`, a: num(add, 'mL'), traps: [trap(V1 * k, 'add-total', `That is the total volume at the end. ${V1} mL was already there.`), trap(V1 / k, 'gas-direct', 'Check the direction. Weaker needs a bigger volume.')].filter(t => Math.abs(t.v / add - 1) > 0.03), hints: ['Find the total volume first. Is that all water you added?', '$V_2 = frac{M_1 V_1}{M_2}$, then subtract what was there.'], sol: [`Total needed: $V_2 = frac{(${g(c1)})(${g(V1)})}{${g(Number(c2.toPrecision(3)))}}$ = ${q(clean(V1 * k), 'mL')}.`, `Water to add: ${g(clean(V1 * k))} − ${g(V1)} = ${r(add, 'mL')}`] };
      } }
    ],
    notes: {
      big: ['Molarity is moles per [[liter|L]] of solution.', 'Diluting changes the volume but not the number of [[moles]].', 'A small cup and a big jug of the same solution have the [[same]] molarity.'],
      eqs: [{ e: 'M = frac{n}{V}', of: [['M', 'molarity', 'mol/L'], ['V', 'volume of solution', 'L']] }, { e: 'M_1 V_1 = M_2 V_2', of: [['1', 'before adding water', ''], ['2', 'after adding water', '']] }],
      steps: ['Change mL to [[L|liters]] for molarity.', 'If you have grams, change to [[moles]] first.', 'For “how much water”, subtract the [[starting|original]] volume from the total.']
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);

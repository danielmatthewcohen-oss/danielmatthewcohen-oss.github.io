/* Momentum content: motion. Each level's gen(R) returns {q, fig, a, traps, hints, sol}. */
(function (root) {
  'use strict';
  const MO = root.MO, { num, mc, trap, q, r, n, g, clean, sin, cos, tan, fig: F } = MO, G = 9.8;
  const flat = s => s.replace(/<[^>]+>/g, '');
  MO.unit({ id: 'motion', name: 'Motion', color: 'blue', blurb: 'Describe how things move, then predict where they end up.' });

  /* ------------------------------------------------------------------ */
  MO.topic({
    id: 'velocity', unit: 'motion', name: 'Speed and velocity', sub: 'How far, how fast, and which way',
    lab: { sim: 'cart', mode: 'speed' },
    flip: [
      { h: 'Speed counts every step', p: 'Average speed is the whole distance traveled divided by the time it took. It doesn’t care which way you went, so it can never be negative.', c: { q: 'You walk 40 m down a hall and 40 m back in 80 s. What is your average speed?', o: [['1 m/s', true, 'Yes. 80 m of walking in 80 s.'], ['0 m/s', false, 'That would be true if we only cared where you finished. Speed counts all 80 m of walking.'], ['0.5 m/s', false, 'That uses only half of the walk. You covered 40 m twice.']] } },
      { h: 'Velocity cares where you finish', p: 'Displacement is the straight change in position, start to finish, with a direction. Average velocity is displacement divided by time. We pick one direction to be positive, and the other is then negative.', c: { q: 'Same walk: 40 m down the hall and 40 m back in 80 s. What is your average velocity?', o: [['0 m/s', true, 'Yes. You finished where you started, so the displacement is zero.'], ['1 m/s', false, 'That is your speed. How far are you from where you started?'], ['−1 m/s', false, 'The way back is negative, but it is cancelled by the way out.']] } },
      { h: 'Units tell you the operation', p: '“Meters per second” means meters divided by seconds. If the time is in minutes, change it to seconds first or the answer comes out 60 times too small.', c: { q: 'A bike goes 5 m/s for 2 minutes. How far does it go?', o: [['600 m', true, 'Yes. 2 minutes is 120 s, and 5 × 120 = 600.'], ['10 m', false, 'That is 5 × 2, which would be right for 2 seconds.'], ['2.5 m', false, 'Dividing doesn’t fit here. It goes five meters every second, for lots of seconds.']] } }
    ],
    think: {
      name: 'The napping hare', task: 'A hare and a tortoise race 100 m. The hare runs at 8.0 m/s and the tortoise walks at 0.20 m/s. The hare is so confident that it stops for a nap partway. **What is the longest nap the hare can take without losing?**',
      a: num(487.5, 's', { label: 'Longest nap', tol: 0.01 }),
      keep: ['Who decides how long this race can possibly last?', 'What does the tortoise’s finishing time tell you about the hare?', 'Split the hare’s time into two pieces. What are they?'],
      more: ['Does it matter where on the course the hare naps? Convince your group.', 'How big a head start would the tortoise need so that the hare can’t nap at all?', 'Draw both animals on one position–time graph. What does the nap look like?'],
      wrap: 'The tortoise needs 100 ÷ 0.20 = 500 s. The hare needs 100 ÷ 8.0 = 12.5 s of running. The hare can spare 500 − 12.5 = 487.5 s, a little over 8 minutes.'
    },
    slices: [
      { id: 'avg', name: 'Distance over time', can: 'find an average speed', gen(R) {
        const [who, verb, lo, hi] = R.pick([['A cyclist', 'rides', 4, 11], ['A runner', 'covers', 2.5, 6], ['A dog', 'sprints', 6, 14], ['A drone', 'flies', 5, 17], ['A swimmer', 'swims', 0.8, 1.7]]), t = R.int(12, 95), d = Math.max(10, Math.round(R.step(lo, hi, 0.1) * t / 5) * 5);
        return { q: `${who} ${verb} ${q(d, 'm')} in ${q(t, 's')}. What is the average speed?`, a: num(d / t, 'm/s'), traps: [trap(t / d, 'invert', 'You divided seconds by meters. Meters per second puts the meters on top.')],
          hints: ['What do the words “meters per second” tell you to do?', 'Speed is the distance covered in each second: $v = frac{d}{t}$.'], sol: [`Known: $d$ = ${q(d, 'm')} and $t$ = ${q(t, 's')}.`, `$v = frac{d}{t} = frac{${q(d, 'm')}}{${q(t, 's')}}$`, `$v$ = ${r(d / t, 'm/s')}`] };
      } },
      { id: 'time', name: 'Minutes, seconds, distance', can: 'rearrange v = d/t and keep the units consistent', gen(R) {
        const v = R.step(1.5, 14, 0.5), m = R.step(1.5, 12, 0.5), thing = R.pick(['A bus in slow traffic moves', 'A conveyor belt carries a box', 'A river carries a leaf', 'A cyclist coasts', 'A toy train runs']);
        if (R.chance(0.55)) return { q: `${thing} at a steady ${q(v, 'm/s')} for ${q(m, 'min')}. How far does it go?`, a: num(v * m * 60, 'm'), traps: [trap(v * m, 'convert-skip', 'That is the distance for ' + g(m) + ' seconds. The time was given in minutes.'), trap(v / (m * 60), 'invert', 'You divided. How far does it go in one second? In two?')],
          hints: ['How many meters does it cover every second? How many seconds does it have?', 'Change minutes to seconds, then use $d = vt$.'], sol: [`Change the time first: $t$ = ${g(m)} × 60 = ${q(clean(m * 60), 's')}.`, `$d = vt$ = (${q(v, 'm/s')})(${q(clean(m * 60), 's')})`, `$d$ = ${r(v * m * 60, 'm')}`] };
        const km = R.step(0.6, 9, 0.1);
        return { q: `${thing} at a steady ${q(v, 'm/s')}. How many **minutes** does it take to go ${q(km, 'km')}?`, a: num(km * 1000 / v / 60, 'min'), traps: [trap(km / v, 'convert-skip', 'Kilometers and meters got mixed. Put both lengths in meters first.'), trap(v / (km * 1000), 'invert', 'You divided speed by distance. Time is distance divided by speed.')],
          hints: ['What has to match before you can divide?', 'Change km to m, use $t = frac{d}{v}$, then turn seconds into minutes.'], sol: [`Change the distance: $d$ = ${g(km)} × 1000 = ${q(clean(km * 1000), 'm')}.`, `$t = frac{d}{v} = frac{${q(clean(km * 1000), 'm')}}{${q(v, 'm/s')}}$ = ${r(km * 1000 / v, 's')}`, `Divide by 60: ${r(km * 1000 / v / 60, 'min')}`] };
      } },
      { id: 'disp', name: 'Speed or velocity?', can: 'tell average speed from average velocity', gen(R) {
        const a = R.int(8, 40) * 10; let b = R.int(3, 38) * 10; if (a === b) b -= 10; const t = R.int(9, 40) * 10, [p, m] = R.pick([['east', 'west'], ['north', 'south'], ['right', 'left']]);
        return { q: `You walk ${q(a, 'm')} ${p}, then turn around and walk ${q(b, 'm')} ${m}. The whole trip takes ${q(t, 's')}. Take ${p} as positive. Find both averages.`, a: [num((a + b) / t, 'm/s', { label: 'Average speed' }), num((a - b) / t, 'm/s', { label: 'Average velocity' })],
          traps: [trap(Math.abs(a - b) / t, 'dist-disp', 'That uses how far you ended from the start. Speed counts every meter walked.'), trap((a + b) / t, 'dist-disp', 'That is the speed. For velocity, ask where you finished compared with where you started.', { i: 1 })],
          hints: ['Draw the trip as two arrows. Which length matters for each answer?', 'Speed uses the total distance. Velocity uses the displacement, which has a sign.'], sol: [`Total distance: ${g(a)} + ${g(b)} = ${q(a + b, 'm')}. Average speed = $frac{${q(a + b, 'm')}}{${q(t, 's')}}$ = ${r((a + b) / t, 'm/s')}.`, `Displacement: ${g(a)} − ${g(b)} = ${q(a - b, 'm')}.`, `Average velocity = $frac{${q(a - b, 'm')}}{${q(t, 's')}}$ = ${r((a - b) / t, 'm/s')}${a < b ? `. The minus sign means ${m}` : ''}.`] };
      } },
      { id: 'two', name: 'Two things moving', can: 'combine the motion of two objects', gen(R) {
        const v1 = R.step(3, 14, 0.5), gap = R.int(6, 60) * 10;
        if (R.chance(0.5)) { let v2 = R.step(2, 12, 0.5); if (v2 === v1) v2 += 0.5; return { q: `Two runners start ${q(gap, 'm')} apart and run straight toward each other, one at ${q(v1, 'm/s')} and the other at ${q(v2, 'm/s')}. How long until they meet?`, a: num(gap / (v1 + v2), 's'), traps: [trap(gap / Math.abs(v1 - v2), 'sign-dir', 'Subtracting is for a chase. They are both closing the same gap.'), trap(gap / v1, 'start-ignored', 'That is the time if only one of them moved.')],
          hints: ['After one second, how much smaller is the gap?', 'Moving toward each other, the gap closes at $v_1 + v_2$.'], sol: [`Each second the gap shrinks by ${g(v1)} + ${g(v2)} = ${q(clean(v1 + v2), 'm')}.`, `$t = frac{${q(gap, 'm')}}{${q(clean(v1 + v2), 'm/s')}}$ = ${r(gap / (v1 + v2), 's')}`] }; }
        const v2 = clean(v1 + R.step(1, 6, 0.5));
        return { q: `A thief runs at ${q(v1, 'm/s')} with a head start of ${q(gap, 'm')}. A police officer chases at ${q(v2, 'm/s')}. How long until the officer catches up?`, a: num(gap / (v2 - v1), 's'), traps: [trap(gap / (v1 + v2), 'sign-dir', 'Adding is for two people running at each other. Here the thief is running away.'), trap(gap / v2, 'start-ignored', 'That is how long the officer takes to reach where the thief was. The thief has moved on.')],
          hints: ['After one second, how much smaller is the gap?', 'In a chase the gap closes at the difference of the speeds.'], sol: [`Each second the gap shrinks by ${g(v2)} − ${g(v1)} = ${q(clean(v2 - v1), 'm')}.`, `$t = frac{${q(gap, 'm')}}{${q(clean(v2 - v1), 'm/s')}}$ = ${r(gap / (v2 - v1), 's')}`] };
      } }
    ],
    notes: {
      big: ['Average speed is total [[distance]] divided by time.', 'Average velocity is [[displacement]] divided by time, so it has a [[direction]].', 'If you end where you started, your average velocity is [[zero|0]].'],
      eqs: [{ e: 'v = frac{d}{t}', of: [['v', 'speed', 'm/s'], ['d', 'distance', 'm'], ['t', 'time', 's']] }],
      steps: ['Write down what you know, with [[units]].', 'Change minutes to [[seconds]] and km to [[meters|m]].', 'Pick a [[positive]] direction if things move both ways.']
    }
  });

  /* ------------------------------------------------------------------ */
  MO.topic({
    id: 'acceleration', unit: 'motion', name: 'Acceleration', sub: 'Velocity changing at a steady rate',
    lab: { sim: 'cart', mode: 'accel' },
    flip: [
      { h: 'Acceleration is how fast velocity changes', p: 'An acceleration of 3 m/s² means the velocity goes up by 3 m/s every second. Starting at 10 m/s, the next seconds read 13, 16, 19 m/s.', c: { q: 'A car goes from 10 m/s to 22 m/s in 4 s. What is its acceleration?', o: [['3 m/s²', true, 'Yes. It gained 12 m/s over 4 s.'], ['5.5 m/s²', false, 'That is 22 ÷ 4. It already had 10 m/s, so how much did it gain?'], ['12 m/s²', false, 'That is the change in velocity. Share it over 4 s.']] } },
      { h: 'Slowing down is acceleration too', p: 'If the acceleration points against the motion, the object slows. With forward called positive, a braking car has a negative acceleration.', c: { q: 'A bike moving forward at 8 m/s has an acceleration of −2 m/s². What is its velocity 3 s later?', o: [['2 m/s', true, 'Yes. It loses 2 m/s each second: 8, 6, 4, 2.'], ['14 m/s', false, 'The minus sign means it loses 2 m/s each second.'], ['−6 m/s', false, 'That is the change. Add it to the 8 m/s it started with.']] } },
      { h: 'Distance is the area under the v–t graph', p: 'While velocity climbs steadily, the area under the graph is a rectangle ($v_0 t$) plus a triangle ($frac{1}{2}at^2$). That triangle is where the ½ comes from.', c: { q: 'Starting from rest at 2 m/s², how far does a cart go in 4 s?', o: [['16 m', true, 'Yes. ½ × 2 × 4² = 16.'], ['32 m', false, 'That is the full rectangle. The cart was slower for most of the trip, so take half.'], ['8 m', false, '8 m/s is its final speed. Distance grows with t².']] } }
    ],
    think: {
      name: 'The yellow light', task: 'You are driving at 15 m/s. When you are 30 m from the stop line, the light turns yellow. It stays yellow for 3.0 s. It takes you 0.50 s to react. Your brakes slow you at 6.0 m/s². The junction is 14 m wide. **Can you stop in time? Could you get all the way through instead, without speeding up?** Work out both and decide.',
      a: num(26.25, 'm', { label: 'Distance needed to stop', tol: 0.015 }),
      keep: ['What does the car do during the half second before you brake?', 'What do you know at the moment the car stops?', 'For going through, how far must you travel before the light turns red?'],
      more: ['Find a distance from the line where you can neither stop nor get through. Engineers call this the dilemma zone.', 'How long should this light stay yellow so there is no dilemma zone?', 'It rains and the brakes give only 3.5 m/s². What changes?'],
      wrap: 'Reacting: 15 × 0.50 = 7.5 m. Braking: 15² ÷ (2 × 6.0) = 18.75 m. Together that is 26.25 m, which is inside 30 m, so you can stop. Going through takes 30 + 14 = 44 m, and 15 × 3.0 = 45 m, so you would just make that too.'
    },
    slices: [
      { id: 'def', name: 'Find the acceleration', can: 'find acceleration from a change in velocity', gen(R) {
        const v0 = R.int(4, 18), t = R.step(2, 9, 0.5), up = R.chance(0.6), v = up ? v0 + R.int(4, 18) : v0 - R.int(2, v0), a = (v - v0) / t, who = R.pick(['A car', 'A cyclist', 'A skier', 'A train', 'A speedboat']);
        return { q: `${who} moving at ${q(v0, 'm/s')} ${up ? 'speeds up' : 'slows down'} to ${q(v, 'm/s')} in ${q(t, 's')}. What is its acceleration? Take forward as positive.`, a: num(a, 'm/s^2'), traps: [trap(v / t, 'start-ignored', `You divided the final velocity by time. It was already moving at ${g(v0)} m/s.`), trap(t / (v - v0), 'invert', 'You divided time by the change in velocity. Acceleration is the change per second.')],
          hints: ['How much did the velocity change? How long did that take?', '$a = frac{v − v_0}{t}$, final minus starting.'], sol: [`Change in velocity: $v − v_0$ = ${g(v)} − ${g(v0)} = ${q(v - v0, 'm/s')}.`, `$a = frac{v − v_0}{t} = frac{${q(v - v0, 'm/s')}}{${q(t, 's')}}$`, `$a$ = ${r(a, 'm/s^2')}${up ? '' : '. The minus sign shows it is slowing'}`] };
      } },
      { id: 'vf', name: 'Velocity after a while', can: 'predict velocity from a steady acceleration', gen(R) {
        const v0 = R.int(3, 20), a = R.step(0.8, 4.5, 0.1), t = R.step(1.5, 8, 0.5), who = R.pick(['A motorbike', 'A sled', 'A plane on the runway', 'A roller coaster car']);
        if (R.chance(0.6)) return { q: `${who} is moving at ${q(v0, 'm/s')} when it starts to accelerate at ${q(a, 'm/s^2')}. How fast is it going ${q(t, 's')} later?`, a: num(v0 + a * t, 'm/s'), traps: [trap(a * t, 'start-ignored', `That is the speed it gained. It already had ${g(v0)} m/s.`), trap(v0 + 0.5 * a * t * t, 'slope-area', 'That mixes in the distance equation. Velocity goes up by $a$ every second.')],
          hints: ['How much velocity does it gain every second?', '$v = v_0 + at$.'], sol: [`$v = v_0 + at$`, `$v$ = ${q(v0, 'm/s')} + (${q(a, 'm/s^2')})(${q(t, 's')})`, `$v$ = ${r(v0 + a * t, 'm/s')}`] };
        const v = v0 + R.int(6, 22);
        return { q: `${who} is moving at ${q(v0, 'm/s')} and accelerates at ${q(a, 'm/s^2')}. How long does it take to reach ${q(v, 'm/s')}?`, a: num((v - v0) / a, 's'), traps: [trap(v / a, 'start-ignored', `That is the time from rest. It started at ${g(v0)} m/s.`), trap(a / (v - v0), 'invert', 'Upside down: how many seconds of gaining does it need?')],
          hints: ['How much velocity does it still need to gain?', 'Rearrange $v = v_0 + at$ to $t = frac{v − v_0}{a}$.'], sol: [`It needs to gain ${g(v)} − ${g(v0)} = ${q(v - v0, 'm/s')}.`, `$t = frac{v − v_0}{a} = frac{${q(v - v0, 'm/s')}}{${q(a, 'm/s^2')}}$ = ${r((v - v0) / a, 's')}`] };
      } },
      { id: 'dx', name: 'How far while speeding up', can: 'find distance during steady acceleration', gen(R) {
        const rest = R.chance(0.4), v0 = rest ? 0 : R.int(2, 15), a = R.step(0.6, 4, 0.2), t = R.step(2.5, 8, 0.5), d = v0 * t + a * t * t / 2;
        return { q: `A ${R.pick(['go-kart', 'scooter', 'rowing crew', 'sprinter', 'tram'])} ${rest ? 'starts from rest' : 'is moving at ' + q(v0, 'm/s')} and accelerates at ${q(a, 'm/s^2')} for ${q(t, 's')}. How far does it travel in that time?`, a: num(d, 'm'),
          traps: [trap((v0 + a * t) * t, 'no-half', 'You used $at^2$ without the ½. It wasn’t at top speed the whole time.'), trap(v0 * t + a * t / 2, 'no-square', 'The time needs to be squared in $frac{1}{2}at^2$.')].concat(rest ? [] : [trap(a * t * t / 2, 'start-ignored', 'That is only the extra distance from speeding up. It was already moving.')]),
          hints: ['Sketch the v–t graph. What shapes make up the area under it?', '$Δx = v_0 t + frac{1}{2}at^2$.'], sol: [`$Δx = v_0 t + frac{1}{2}at^2$`, `$Δx$ = (${g(v0)})(${g(t)}) + ½(${g(a)})(${g(t)})<sup>2</sup>`, `$Δx$ = ${n(v0 * t)} + ${n(a * t * t / 2)} = ${r(d, 'm')}`] };
      } },
      { id: 'stop', name: 'Stopping distance', can: 'connect speed and distance without knowing the time', gen(R) {
        const v = R.int(8, 34), a = R.step(3, 8.5, 0.5);
        if (R.chance(0.65)) return { q: `A car traveling at ${q(v, 'm/s')} brakes at a steady ${q(a, 'm/s^2')} until it stops. How far does it go while braking?`, a: num(v * v / 2 / a, 'm'), traps: [trap(v * v / a, 'factor-two', 'You’re missing the 2 in $v^2 = v_0^2 + 2aΔx$.'), trap(v / 2 / a, 'no-square', 'The speed has to be squared.'), trap(v / a, 'no-square', 'That is how many seconds it takes to stop, not how far it goes.')],
          hints: ['What is the final velocity? Which quantity are you never told?', 'No time given: use $v^2 = v_0^2 + 2aΔx$ with $v = 0$ and $a$ negative.'], sol: [`No time is given, so use $v^2 = v_0^2 + 2aΔx$ with $v = 0$ and $a$ = ${q(-a, 'm/s^2')}.`, `$Δx = frac{v_0^2}{2 · ${q(a, 'm/s^2')}} = frac{(${q(v, 'm/s')})^2}{${q(clean(2 * a), 'm/s^2')}}$`, `$Δx$ = ${r(v * v / 2 / a, 'm')}`] };
        const d = R.int(12, 90);
        return { q: `Skid marks show that a car braked at ${q(a, 'm/s^2')} over ${q(d, 'm')} before stopping. How fast was it going when it started to brake?`, a: num(Math.sqrt(2 * a * d), 'm/s'), traps: [trap(2 * a * d, 'no-root', 'That is $v_0^2$. One more step.'), trap(Math.sqrt(a * d), 'factor-two', 'Check for the 2 in $v^2 = v_0^2 + 2aΔx$.')],
          hints: ['What do you know at the end of the skid?', 'Set $v = 0$ in $v^2 = v_0^2 + 2aΔx$ and solve for $v_0$.'], sol: [`At the end $v = 0$, so $v_0^2 = 2aΔx$ using the size of the braking.`, `$v_0 = sqrt{2(${q(a, 'm/s^2')})(${q(d, 'm')})}$`, `$v_0$ = ${r(Math.sqrt(2 * a * d), 'm/s')}`] };
      } },
      { id: 'pick', name: 'Which equation?', can: 'choose the right equation from what I’m given', gen(R) {
        const v0 = R.int(3, 14), a = R.step(1, 4, 0.2), t = R.step(2.5, 7, 0.5), v = clean(v0 + a * t), d = clean(v0 * t + a * t * t / 2), w = R.pick(['a', 't', 'v', 'd']), who = R.pick(['A snowmobile', 'A horse', 'A racing wheelchair', 'A delivery van']);
        const d1 = Number(d.toPrecision(3)), acc = 2 * (d1 - v0 * t) / t / t;
        if (w === 'a') return { q: `${who} speeds up steadily from ${q(v0, 'm/s')} and covers ${q(d1, 'm')} in ${q(t, 's')}. What is its acceleration?`, a: num(acc, 'm/s^2'), traps: [trap(acc / 2, 'no-half', 'The ½ got lost when you rearranged.'), trap(2 * d1 / t / t, 'start-ignored', 'That treats it as starting from rest.')], hints: ['List the five quantities: $v_0$, $v$, $a$, $t$, $Δx$. Which one is missing from this story?', 'The final velocity isn’t mentioned, so use $Δx = v_0 t + frac{1}{2}at^2$.'], sol: [`No final velocity: use $Δx = v_0 t + frac{1}{2}at^2$.`, `$a = frac{2(Δx − v_0 t)}{t^2} = frac{2(${g(d1)} − ${g(clean(v0 * t))})}{${g(clean(t * t))}}$`, `$a$ = ${r(acc, 'm/s^2')}`] };
        if (w === 't') return { q: `${who} speeds up steadily from ${q(v0, 'm/s')} to ${q(v, 'm/s')} while covering ${q(d1, 'm')}. How long does that take?`, a: num(2 * d1 / (v0 + v), 's'), traps: [trap(d1 / v, 'start-ignored', 'That assumes it had its top speed the whole way.'), trap(d1 / (v0 + v), 'factor-two', 'The average velocity is half of the sum.')], hints: ['Which of the five quantities isn’t mentioned? What is the average velocity?', 'With steady acceleration, $Δx = frac{v_0 + v}{2} t$.'], sol: [`No acceleration is mentioned: use the average velocity, $Δx = frac{v_0 + v}{2} t$.`, `Average velocity = $frac{${g(v0)} + ${g(v)}}{2}$ = ${q(clean((v0 + v) / 2), 'm/s')}`, `$t = frac{${q(d1, 'm')}}{${q(clean((v0 + v) / 2), 'm/s')}}$ = ${r(2 * d1 / (v0 + v), 's')}`] };
        if (w === 'v') return { q: `${who} moving at ${q(v0, 'm/s')} accelerates at ${q(a, 'm/s^2')} over a distance of ${q(d1, 'm')}. How fast is it going at the end?`, a: num(Math.sqrt(v0 * v0 + 2 * a * d1), 'm/s'), traps: [trap(v0 * v0 + 2 * a * d1, 'no-root', 'That is $v^2$. Take the square root.'), trap(Math.sqrt(2 * a * d1), 'start-ignored', 'You left out the speed it started with.')], hints: ['Which of the five quantities isn’t mentioned?', 'No time is given: $v^2 = v_0^2 + 2aΔx$.'], sol: [`No time is given: $v^2 = v_0^2 + 2aΔx$.`, `$v = sqrt{${g(v0)}^2 + 2(${g(a)})(${g(d1)})}$`, `$v$ = ${r(Math.sqrt(v0 * v0 + 2 * a * d1), 'm/s')}`] };
        return { q: `${who} accelerates steadily from ${q(v0, 'm/s')} to ${q(v, 'm/s')} in ${q(t, 's')}. How far does it travel in that time?`, a: num((v0 + v) / 2 * t, 'm'), traps: [trap(v * t, 'no-half', 'That uses the top speed for the whole trip.'), trap((v - v0) * t, 'slope-area', 'That uses the change in velocity. Which velocity stands for the whole trip?')], hints: ['Which of the five quantities isn’t mentioned? What was its average velocity?', '$Δx = frac{v_0 + v}{2} t$.'], sol: [`No acceleration is mentioned: $Δx = frac{v_0 + v}{2} t$.`, `$Δx = frac{${g(v0)} + ${g(v)}}{2}$ × ${q(t, 's')}`, `$Δx$ = ${r((v0 + v) / 2 * t, 'm')}`] };
      } }
    ],
    notes: {
      big: ['Acceleration is how quickly [[velocity]] changes.', 'If acceleration and velocity point opposite ways, the object [[slows down|slows|decelerates]].', 'On a v–t graph, the slope is the [[acceleration]] and the area is the [[displacement|distance]].'],
      eqs: [{ e: 'v = v_0 + at', of: [['v_0', 'starting velocity', 'm/s'], ['a', 'acceleration', 'm/s^2']] }, { e: 'Δx = v_0 t + frac{1}{2}at^2', of: [['Δx', 'displacement', 'm']] }, { e: 'v^2 = v_0^2 + 2aΔx', of: [] }],
      steps: ['List $v_0$, $v$, $a$, $t$ and $Δx$. Circle what you [[want|need]] and cross out what is never [[mentioned|given]].', 'Pick the equation that leaves out the [[missing|unmentioned]] quantity.', '“From rest” means $v_0$ = [[0|zero]]. “Comes to a stop” means $v$ = [[0|zero]].']
    }
  });

  /* ------------------------------------------------------------------ */
  // name → [story, curve, how the graph looks, a tempting look-alike]
  const X = {
    rest: ['stays still, some way from the start', () => 0.55, 'line is flat, above zero', 'fast'], fast: ['moves away at a steady speed', u => 0.9 * u, 'line is straight and climbs', 'rest'], back: ['heads back toward the start at a steady speed', u => 0.9 - 0.8 * u, 'line is straight and slopes down', 'down'],
    up: ['moves away, speeding up', u => 0.95 * u * u, 'curve gets steeper as it climbs', 'fast'], ease: ['moves away, slowing to a stop', u => 0.9 * (1 - (1 - u) * (1 - u)), 'curve climbs, then levels off', 'up'], down: ['heads back toward the start, speeding up', u => 0.9 - 0.85 * u * u, 'curve falls, getting steeper', 'back']
  };
  const V = {
    rest: ['stays still', () => 0, 'line sits on zero', 'steady'], steady: ['moves forward at a constant velocity', () => 0.6, 'line is flat, above zero', 'up'], sback: ['moves backward at a constant velocity', () => -0.6, 'line is flat, below zero', 'down'], up: ['moves forward and speeds up', u => 0.1 + 0.8 * u, 'line starts above zero and climbs', 'steady'],
    down: ['moves forward and slows to a stop', u => 0.85 - 0.85 * u, 'line starts high and falls to zero', 'sback'], bup: ['moves backward and speeds up', u => -0.1 - 0.8 * u, 'line starts below zero and goes further down', 'down'], turn: ['moves forward, slows, then turns around and goes back', u => 0.8 - 1.6 * u, 'line starts above zero and crosses to below it', 'down']
  };
  MO.topic({
    id: 'motion-graphs', unit: 'motion', name: 'Motion graphs', sub: 'Slope, area and the story they tell',
    lab: { sim: 'walker', mode: 'walk' },
    flip: [
      { h: 'Position–time: the slope is velocity', p: 'A steep line means fast. A flat line means stopped. A line sloping down means moving back toward the start.', c: { q: 'A position–time line is flat at 5 m. What is the person doing?', o: [['Standing still, 5 m from the start', true, 'Yes. The position isn’t changing.'], ['Walking at 5 m/s', false, 'That would be a flat line on a velocity–time graph.'], ['Walking on flat ground', false, 'The graph isn’t a picture of the ground. It shows position as time passes.']] } },
      { h: 'Velocity–time: read the height, slope and area', p: 'The height is the velocity right now. The slope is the acceleration. The area between the line and the time axis is the displacement.', c: { q: 'A velocity–time line slopes down but stays above zero. What is the object doing?', o: [['Moving forward and slowing', true, 'Yes. Velocity is still positive, just getting smaller.'], ['Moving backward', false, 'It only goes backward when the line is below zero.'], ['Rolling downhill', false, 'The line isn’t a hill. Read the velocity at two times.']] } },
      { h: 'Crossing zero means turning around', p: 'When a velocity–time line crosses the axis, the object stops for an instant and then goes the other way.', c: { q: 'Area below the time axis counts as…', o: [['negative displacement', true, 'Yes. The object is moving backward there.'], ['negative time', false, 'Time always runs forward.'], ['nothing, you leave it out', false, 'It moved during that time, just in the negative direction.']] } }
    ],
    think: {
      name: 'The elevator story', task: 'An elevator goes up three floors, waits, then goes down five floors. **On the board, draw its velocity–time graph and its position–time graph, one above the other, sharing the same time axis.** Then find two places where the graphs have to agree with each other.',
      keep: ['Does an elevator reach full speed instantly? What would that feel like?', 'What does the position graph do while the velocity line is flat but not zero?', 'Compare the two areas on your velocity graph. Which should be bigger?'],
      more: ['Add a third graph for acceleration. When do you feel heavy, and when do you feel light?', 'Swap graphs with another group. Can they tell your story back to you?', 'Could a position–time graph ever have a vertical line? Say why.'],
      wrap: 'Velocity is a low hill above zero (up), a flat stretch at zero (waiting), then a hill below zero with a larger area (down five floors). Position curves up to +3, stays flat, then curves down to −2. The steepest part of the position graph lines up with the peak of the velocity graph, and the net area, 3 − 5, matches the final position of −2.'
    },
    slices: [
      { id: 'xt', name: 'Slope of position–time', can: 'read velocity from a position–time graph', gen(R) {
        const T = R.pick([5, 10]), x0 = R.int(1, 6) * 2, up = R.chance(0.55), dx = up ? R.int(2, (20 - x0) / 2) * 2 : -R.int(1, x0 / 2) * 2, v = dx / T;
        return { q: 'This is a position–time graph. What is the velocity? Include the sign.', fig: F.plot({ x: [0, T, T / 5, 'time (s)'], y: [0, 20, 4, 'position (m)'], lines: [{ p: [[0, x0], [T, x0 + dx]] }], dots: [[0, x0], [T, x0 + dx]] }), a: num(v, 'm/s'),
          traps: [trap((x0 + dx) / T, 'slope-value', `You divided the final position by the time. It didn’t start at zero, it started at ${x0} m.`), trap(T / dx, 'invert', 'That is run over rise. Slope is rise over run.')],
          hints: ['How far did it move, and how long did that take?', 'Velocity is the slope: $frac{rise}{run} = frac{Δx}{Δt}$.'], sol: [`Read two points: (0 s, ${x0} m) and (${T} s, ${x0 + dx} m).`, `$v = frac{Δx}{Δt} = frac{${q(dx, 'm')}}{${q(T, 's')}}$`, `$v$ = ${r(v, 'm/s')}${up ? '' : '. Negative: it is heading back toward zero'}`] };
      } },
      { id: 'match', name: 'Match the story', can: 'match a story to the right graph', gen(R) {
        const pos = R.chance(0.5), set = pos ? X : V, k = R.pick(Object.keys(set)), look = set[k][3];
        const picks = [k, look].concat(R.shuffle(Object.keys(set).filter(x => x !== k && x !== look)).slice(0, 2));
        return { q: `A cart ${set[k][0]}. Which **${pos ? 'position–time' : 'velocity–time'}** graph fits?`,
          a: mc(picks.map((x, i) => ({ h: F.mini(set[x][1], pos ? 'x' : 'v', `Graph where the ${set[x][2]}`, !pos), ok: i === 0, why: `That graph is for something that ${set[x][0]}.`, tag: 'graph-picture', pic: true, name: `the graph where the ${set[x][2]}` })), { grid: true }),
          hints: [pos ? 'On a position graph, what does steep mean? What does flat mean?' : 'On a velocity graph, what does the height tell you? What does zero mean?', pos ? 'Speeding up means the slope gets steeper.' : 'Speeding up means the line moves away from zero.'],
          sol: [pos ? 'On a position–time graph the slope is the velocity.' : 'On a velocity–time graph the height is the velocity and the slope is the acceleration.', `So for a cart that ${set[k][0]}, the ${set[k][2]}.`] };
      } },
      { id: 'vt', name: 'Slope of velocity–time', can: 'read acceleration from a velocity–time graph', gen(R) {
        const T = R.pick([4, 5, 8, 10]), v0 = R.int(1, 8), v1 = R.pick([0, 1, 2, 3, 4, 6, 7, 8, 9, 10].filter(v => v !== v0)), a = (v1 - v0) / T;
        return { q: 'This is a velocity–time graph. What is the acceleration? Include the sign.', fig: F.plot({ x: [0, T, T === 5 ? 1 : 2, 'time (s)'], y: [0, 10, 2, 'velocity (m/s)'], lines: [{ p: [[0, v0], [T, v1]], c: 'red' }], dots: [[0, v0, '', 'blue'], [T, v1, '', 'blue']] }), a: num(a, 'm/s^2'),
          traps: [trap(v1 / T, 'slope-value', 'You used only the final velocity. How much did the velocity change?'), trap((v0 + v1) / 2 * T, 'slope-area', 'That is the area, which gives displacement. Acceleration is the slope.'), trap(T / (v1 - v0), 'invert', 'That is run over rise.')], hints: ['What does one second do to the velocity?', '$a = frac{Δv}{Δt}$, the slope of this graph.'], sol: [`Read two points: (0 s, ${v0} m/s) and (${T} s, ${v1} m/s).`, `$a = frac{Δv}{Δt} = frac{${q(v1 - v0, 'm/s')}}{${q(T, 's')}}$`, `$a$ = ${r(a, 'm/s^2')}`] };
      } },
      { id: 'area', name: 'Area under velocity–time', can: 'find displacement from the area', gen(R) {
        const t1 = R.pick([2, 4]), t2 = R.pick([6, 8]), T = 10, v = R.int(3, 10), end = R.chance(0.5);
        const pts = end ? [[0, 0], [t1, v], [t2, v], [T, 0]] : [[0, 0], [t1, v], [T, v]], tri1 = t1 * v / 2, flat = end ? t2 - t1 : T - t1, rect = flat * v, tri2 = end ? (T - t2) * v / 2 : 0, d = tri1 + rect + tri2;
        return { q: `Here is the velocity–time graph of a ${R.pick(['tram', 'delivery robot', 'cyclist', 'forklift'])}. How far does it travel in the ${T} s shown?`, fig: F.plot({ x: [0, T, 2, 'time (s)'], y: [0, 10, 2, 'velocity (m/s)'], lines: [{ p: pts }], shade: [[0, 0]].concat(pts, [[T, 0]]) }), a: num(d, 'm'),
          traps: [trap(v * T, 'no-half', 'That is one big rectangle. The sloped parts are triangles, which count for half.'), trap(rect, 'start-ignored', 'You found the flat part. It was also moving while the line was sloped.')], hints: ['What do you get when you multiply m/s by s?', 'Split the area into triangles and a rectangle.'],
          sol: [`Speeding up: triangle, ½ × ${t1} × ${v} = ${q(tri1, 'm')}.`, `Steady: rectangle, ${flat} × ${v} = ${q(rect, 'm')}.`].concat(end ? [`Slowing: triangle, ½ × ${T - t2} × ${v} = ${q(tri2, 'm')}.`] : [], [`Total displacement: ${q(d, 'm')}.`]) };
      } }
    ],
    notes: {
      big: ['The slope of a position–time graph is [[velocity]].', 'The slope of a velocity–time graph is [[acceleration]].', 'The area under a velocity–time graph is [[displacement|distance]].', 'A flat position–time line means the object is [[at rest|stopped|still|not moving|standing still]].'],
      eqs: [{ e: 'slope = frac{rise}{run}', of: [['rise', 'change on the vertical axis', ''], ['run', 'change on the horizontal axis', '']] }],
      steps: ['First read the [[axes|axis|labels]]. Is it position or velocity?', 'Multiply the axis units to see what the [[area]] means. Divide them to see what the [[slope]] means.']
    }
  });

  /* ------------------------------------------------------------------ */
  MO.topic({
    id: 'free-fall', unit: 'motion', name: 'Free fall', sub: 'Up, down and 9.8 m/s² the whole way',
    lab: { sim: 'drop', mode: 'fall' },
    flip: [
      { h: 'Everything falls the same way', p: 'With no air resistance, a feather and a hammer speed up at the same rate: 9.8 m/s² downward. A heavier object is pulled harder, but it is also harder to speed up, and the two cancel exactly.', c: { q: 'In a vacuum, a bowling ball and a marble are dropped together. Which lands first?', o: [['They land together', true, 'Yes. Mass cancels out.'], ['The bowling ball', false, 'It feels a bigger pull, but it has more mass to move. The two cancel.'], ['The marble', false, 'Neither has an advantage. Both speed up at 9.8 m/s².']] } },
      { h: 'Going up is free fall too', p: 'Once a ball leaves your hand, only gravity acts on it. It loses 9.8 m/s every second on the way up and gains it back on the way down.', c: { q: 'A ball is at the very top of its flight. What is its acceleration?', o: [['9.8 m/s² down', true, 'Yes. The velocity is zero for an instant, but it is still changing.'], ['Zero', false, 'Then it would hang there. Its velocity is zero, but its velocity is still changing.'], ['9.8 m/s² up', false, 'Gravity never pulls up.']] } },
      { h: 'The trip is symmetric', p: 'Time up equals time down, and a ball comes back to your hand at the speed it left. That lets you solve half the trip and double it.', c: { q: 'A ball is thrown up at 20 m/s. How fast is it going when it returns to your hand?', o: [['20 m/s, downward', true, 'Yes. Same speed, opposite direction.'], ['0 m/s', false, 'That is its speed at the top.'], ['40 m/s', false, 'It loses 20 m/s going up and gains 20 m/s coming down.']] } }
    ],
    think: {
      name: 'How deep is the well?', task: 'You drop a stone into a well and hear the splash 3.0 s later. **How deep is the well?** Start with a good first answer. Then comes your group’s real job: sound takes time to travel back up, at 343 m/s. **Is your first answer too big or too small, and can you make it better?**',
      a: num(40.7, 'm', { label: 'Better estimate of the depth', tol: 0.02 }),
      keep: ['If sound were instant, what would you say?', 'The 3.0 s is made of two parts. What happens in each?', 'Try your first depth. How long would the sound take? What does that do to the falling time?'],
      more: ['How deep would a well have to be for the sound delay to be a full second?', 'Your reaction time might be 0.2 s. How much does that matter compared with the sound?', 'Would a heavier stone help?'],
      wrap: 'Ignoring sound: ½ × 9.8 × 3.0² = 44 m, which is too deep. From 44 m the sound needs about 0.13 s, so the fall lasted about 2.87 s and the depth is about 40.4 m. Repeating once more settles near 40.7 m.'
    },
    slices: [
      { id: 'speed', name: 'Speed and distance after a drop', can: 'find speed or distance after a fall from rest', gen(R) {
        const t = R.step(0.6, 4.5, 0.1), what = R.pick(['A wrench', 'A coconut', 'A stone', 'A phone']);
        if (R.chance(0.5)) return { q: `${what} falls from rest. How fast is it moving after ${q(t, 's')}? Ignore air resistance.`, a: num(G * t, 'm/s'), traps: [trap(G * t * t / 2, 'slope-area', 'That is how far it fell. The question asks for speed.'), trap(t / G, 'invert', 'It gains 9.8 m/s every second. Multiply.')], hints: ['How much speed does it gain in each second?', '$v = gt$ when it starts from rest.'], sol: [`It gains 9.8 m/s every second: $v = gt$.`, `$v$ = (${q(G, 'm/s^2')})(${q(t, 's')}) = ${r(G * t, 'm/s')}`] };
        return { q: `${what} falls from rest for ${q(t, 's')}. How far does it fall? Ignore air resistance.`, a: num(G * t * t / 2, 'm'), traps: [trap(G * t * t, 'no-half', 'The ½ is missing from $frac{1}{2}gt^2$.'), trap(G * t, 'slope-area', 'That is its speed at the end. How far did it go while getting there?'), trap(G * t / 2, 'no-square', 'The time needs to be squared.')], hints: ['Is it moving at the same speed the whole time?', '$d = frac{1}{2}gt^2$ from rest.'], sol: [`From rest, $d = frac{1}{2}gt^2$.`, `$d$ = ½(${q(G, 'm/s^2')})(${q(t, 's')})<sup>2</sup> = ${r(G * t * t / 2, 'm')}`] };
      } },
      { id: 'height', name: 'Dropped from a height', can: 'find the time or landing speed from a height', gen(R) {
        const h = R.step(2, 60, 0.5), from = R.pick(['a balcony', 'a bridge', 'a cliff', 'a rooftop']);
        if (R.chance(0.5)) return { q: `A ball is dropped from ${from} ${q(h, 'm')} up. How long does it take to land?`, a: num(Math.sqrt(2 * h / G), 's'), traps: [trap(2 * h / G, 'no-root', 'That is $t^2$. Take the square root.'), trap(Math.sqrt(h / G), 'no-half', 'The ½ turns into a 2 when you rearrange. It’s missing.'), trap(h / G, 'no-root', 'Units check: meters divided by m/s² gives s², not s.')], hints: ['Which equation links height and time for something starting at rest?', 'Solve $h = frac{1}{2}gt^2$ for $t$.'], sol: [`$h = frac{1}{2}gt^2$, so $t = sqrt{frac{2h}{g}}$.`, `$t = sqrt{frac{2(${q(h, 'm')})}{${q(G, 'm/s^2')}}}$ = ${r(Math.sqrt(2 * h / G), 's')}`] };
        return { q: `A ball is dropped from ${from} ${q(h, 'm')} up. How fast is it going just before it lands?`, a: num(Math.sqrt(2 * G * h), 'm/s'), traps: [trap(2 * G * h, 'no-root', 'That is $v^2$. Take the square root.'), trap(Math.sqrt(G * h), 'factor-two', 'Check for the 2 in $v^2 = 2gh$.')], hints: ['You know a distance and an acceleration, but no time. Which equation leaves time out?', '$v^2 = 2gh$ from rest.'], sol: [`No time is given: $v^2 = v_0^2 + 2gh$ with $v_0 = 0$.`, `$v = sqrt{2(${q(G, 'm/s^2')})(${q(h, 'm')})}$ = ${r(Math.sqrt(2 * G * h), 'm/s')}`] };
      } },
      { id: 'toss', name: 'Thrown straight up', can: 'find the peak height and time of a throw', gen(R) {
        const v = R.step(4, 28, 0.5);
        if (R.chance(0.55)) return { q: `You throw a ball straight up at ${q(v, 'm/s')}. How high above your hand does it go?`, a: num(v * v / 2 / G, 'm'), traps: [trap(v * v / G, 'factor-two', 'Check for the 2 in $v^2 = v_0^2 − 2gh$.'), trap(v / 2 / G, 'no-square', 'The speed has to be squared.'), trap(v / G, 'no-square', 'That is how many seconds it takes to reach the top.')], hints: ['What is its velocity at the highest point?', 'Set $v = 0$ in $v^2 = v_0^2 − 2gh$.'], sol: [`At the top $v = 0$, so $0 = v_0^2 − 2gh$.`, `$h = frac{v_0^2}{2g} = frac{(${q(v, 'm/s')})^2}{2(${q(G, 'm/s^2')})}$ = ${r(v * v / 2 / G, 'm')}`] };
        return { q: `You throw a ball straight up at ${q(v, 'm/s')} and catch it at the same height. How long is it in the air?`, a: num(2 * v / G, 's'), traps: [trap(v / G, 'factor-two', 'That is the time to reach the top. It still has to come down.'), trap(Math.sqrt(2 * v / G), 'no-root', 'No square root is needed here. It loses 9.8 m/s every second.')], hints: ['How long until it runs out of upward speed?', 'Time up is $frac{v_0}{g}$. Time down is the same.'], sol: [`Time to the top: $t = frac{v_0}{g} = frac{${g(v)}}{9.8}$ = ${r(v / G, 's')}.`, `Down takes just as long, so the total is ${r(2 * v / G, 's')}.`] };
      } },
      { id: 'signs', name: 'Which way is it going?', can: 'track direction with signs during a throw', gen(R) {
        const v = R.int(8, 26), up = v / G, t = R.step(0.5, Math.floor(20 * Math.min(4.5, 2 * up - 0.3)) / 20, 0.1), w = v - G * t, y = v * t - G * t * t / 2;
        if (Math.abs(w) < 1.2 || R.chance(0.35)) return { q: `A ball is thrown straight up at ${q(v, 'm/s')}. Taking up as positive, how far above the starting point is it after ${q(t, 's')}?`, a: num(y, 'm'), traps: [trap(v * t, 'no-g', 'That is where it would be with no gravity.'), trap(v * t - G * t * t, 'no-half', 'The ½ is missing in $frac{1}{2}gt^2$.'), trap(v * t + G * t * t / 2, 'sign-dir', 'Gravity pulls down, so its part is subtracted.')], hints: ['Where would it be without gravity? How far has gravity pulled it back?', '$y = v_0 t − frac{1}{2}gt^2$.'], sol: [`$y = v_0 t − frac{1}{2}gt^2$`, `$y$ = (${g(v)})(${g(t)}) − ½(9.8)(${g(t)})<sup>2</sup>`, `$y$ = ${n(v * t)} − ${n(G * t * t / 2)} = ${r(y, 'm')}`] };
        return { q: `A ball is thrown straight up at ${q(v, 'm/s')}. Taking up as positive, what is its velocity ${q(t, 's')} later?`, a: num(w, 'm/s'), traps: [trap(v + G * t, 'sign-dir', 'Up is positive, so gravity takes velocity away: subtract.'), trap(-w, 'sign-dir', 'Right size. Is it on its way up or down by then?'), trap(-G * t, 'start-ignored', 'That is how a dropped ball would move. This one was thrown.')], hints: ['How much velocity does gravity take away in that time? Is there any left?', '$v = v_0 − gt$.'], sol: [`$v = v_0 − gt$ = ${g(v)} − (9.8)(${g(t)})`, `$v$ = ${r(w, 'm/s')}. It is moving ${w > 0 ? 'up' : 'down'}.`] };
      } },
      { id: 'idea', name: 'Say what happens', can: 'explain free fall without an equation', gen: MO.bank([
        { q: 'A ball is thrown straight up. At the highest point, which is true?', o: [['Velocity is zero, acceleration is 9.8 m/s² down', true], ['Velocity and acceleration are both zero', false, 'If acceleration were zero, it would stay up there. What makes it start to fall?', 'zero-at-top'], ['Velocity is zero, acceleration is changing direction', false, 'Gravity points down the whole time.', 'zero-at-top'], ['Velocity is 9.8 m/s down', false, 'That would be one second after the top.', 'concept']], h: ['What is the ball doing one instant later? What must have caused that?', 'Acceleration is how velocity changes, not what velocity is.'], s: ['At the top the ball stops for an instant, so its velocity is zero.', 'Gravity still acts, so its velocity is still changing by 9.8 m/s downward every second.'] },
        { q: 'A 1 kg ball and a 10 kg ball are dropped together from the same height, with no air resistance. What happens?', o: [['They land at the same time', true], ['The 10 kg ball lands in a tenth of the time', false, 'The force on it is 10 times bigger, but so is the mass it has to move.', 'heavy-fast'], ['The 10 kg ball lands a little sooner', false, 'Without air, there is no difference at all.', 'heavy-fast'], ['The 1 kg ball lands first', false, 'It has less mass to move, but less pull on it too.', 'heavy-fast']], h: ['Compare the pulls. Then compare how hard each ball is to speed up.', '$a = frac{F}{m} = frac{mg}{m}$. What cancels?'], s: ['The pull is $mg$ and the acceleration is $frac{mg}{m} = g$.', 'Mass cancels, so both speed up at 9.8 m/s² and land together.'] },
        { q: 'After a ball leaves your hand on the way up, which forces act on it? Ignore air.', o: [['Only gravity', true], ['Gravity and the push from the throw', false, 'Your hand stopped pushing when it stopped touching.', 'force-motion'], ['The push from the throw, which fades away', false, 'A force needs something doing the pushing. Nothing is touching the ball.', 'force-motion'], ['None until it starts to fall', false, 'Then why does it slow down on the way up?', 'zero-at-top']], h: ['What is touching the ball?', 'A force always comes from an object. Name the object.'], s: ['Nothing touches the ball once it leaves the hand.', 'So the only force is gravity, pulling down. The ball keeps rising because it was already moving.'] },
        { q: 'You drop a stone, and one second later you drop another. While both are falling, the gap between them…', o: [['gets bigger', true], ['stays the same', false, 'The first stone is always moving faster. What does that do to the gap?', 'concept'], ['gets smaller', false, 'The second stone never catches up, because the first one is always faster.', 'concept']], h: ['Compare their speeds at any moment.', 'The first stone is always 9.8 m/s faster than the second.'], s: ['Both gain speed at the same rate, but the first had a one-second lead.', 'It is always 9.8 m/s faster, so the gap grows by 9.8 m every second.'] },
        { q: 'From a balcony, one ball is thrown straight up at 15 m/s and an identical ball is thrown straight down at 15 m/s. Which hits the ground faster? Ignore air.', o: [['They hit at the same speed', true], ['The one thrown down', false, 'Follow the one thrown up. How fast is it going when it passes the balcony again?', 'concept'], ['The one thrown up, because it falls further', false, 'It does fall further from its peak, but it started that fall from rest.', 'concept']], h: ['How fast is the upward ball moving when it comes back past the balcony?', 'It returns at 15 m/s, downward. Now compare the two.'], s: ['The ball thrown up comes back past the balcony at 15 m/s, heading down.', 'From there it does exactly what the other ball did, so both hit at the same speed.'] }
      ]) }
    ],
    notes: {
      big: ['In free fall the only force acting is [[gravity]].', 'The acceleration is always [[9.8]] m/s², pointing [[down|downward|downwards]].', 'At the top of a throw the [[velocity|speed]] is zero but the [[acceleration]] is not.', 'Without air, how fast things fall doesn’t depend on their [[mass|weight]].'],
      eqs: [{ e: 'v = v_0 − gt', of: [['g', 'acceleration due to gravity', 'm/s^2']] }, { e: 'y = v_0 t − frac{1}{2}gt^2', of: [['y', 'height above the start', 'm']] }],
      steps: ['Choose up as [[positive]]. Then gravity is [[negative]].', '“Dropped” means the starting velocity is [[0|zero]].', 'For a throw, find the time to the [[top]], then [[double]] it.']
    }
  });

  /* ------------------------------------------------------------------ */
  MO.topic({
    id: 'projectiles', unit: 'motion', name: 'Projectile motion', sub: 'Two motions sharing one clock',
    lab: { sim: 'launch', mode: 'launch' },
    flip: [
      { h: 'Sideways and downward don’t talk to each other', p: 'Gravity only pulls down. So the sideways motion stays steady while the vertical motion is ordinary free fall. The only thing they share is the time.', c: { q: 'One ball rolls off a table while another is dropped from the same height. Which lands first?', o: [['They land together', true, 'Yes. Both fall the same height from rest, vertically.'], ['The dropped one', false, 'The rolling ball travels a longer path, but it also moves faster along it.'], ['The rolling one', false, 'Its sideways speed doesn’t help it fall.']] } },
      { h: 'Split the launch into two parts', p: 'A launch at speed $v$ and angle $θ$ above level has a sideways part, $v cosθ$, and an upward part, $v sinθ$. Check with an extreme: at 0° everything is sideways, and cos 0° = 1.', c: { q: 'A ball is launched at 90°, straight up. What is its sideways speed?', o: [['Zero', true, 'Yes. cos 90° = 0.'], ['The full launch speed', false, 'Straight up means none of it is sideways.'], ['Half the launch speed', false, 'cos 90° is 0, not ½.']] } },
      { h: 'Use two columns', p: 'Put every number in an x column or a y column. Find the time from one column (usually y), then carry it to the other.', c: { q: 'Which column tells you how long a ball rolling off a table is in the air?', o: [['y: the height it falls', true, 'Yes. Height and gravity set the time.'], ['x: how fast it was rolling', false, 'Rolling faster makes it land further away, not later.'], ['Both together', false, 'The x column needs a distance you don’t have yet. The y column is enough.']] } }
    ],
    think: {
      name: 'Two ways to hit the target', task: 'A launcher on level ground fires balls at 15 m/s. A bucket sits 20 m away. **There are two different angles that land a ball in the bucket. Find both.** Then say what you notice about them.',
      a: [num(30.3, 'deg', { label: 'Smaller angle', tol: 0.03 }), num(59.7, 'deg', { label: 'Larger angle', tol: 0.03 })],
      keep: ['What decides how long the ball is in the air? What decides how far it goes in that time?', 'Try 45°. Is that too far or not far enough?', 'Can you write the distance using only $v$, $g$ and the angle?'],
      more: ['Why do the two angles add up to 90°?', 'Which angle would you choose if there were a wall 3 m tall halfway there?', 'What is the furthest away the bucket could be?'],
      wrap: 'The range is $R = frac{2v^2 sinθ cosθ}{g}$. For 20 m, $2 sinθ cosθ$ must be 0.871, which happens at about 30.3° and 59.7°. They add to 90° because swapping sine and cosine doesn’t change the product. The furthest possible is 23 m, at 45°.'
    },
    slices: [
      { id: 'air', name: 'Time in the air', can: 'find how long a sideways launch takes to land', gen(R) {
        const h = R.step(0.6, 45, 0.1), v = R.step(1.5, 18, 0.5), what = R.pick(['A marble rolls off a ledge', 'A ball is thrown sideways from a window', 'A toy is knocked off a wall', 'A stone is kicked off a platform']);
        return { q: `${what} ${q(h, 'm')} high, moving horizontally at ${q(v, 'm/s')}. How long does it take to reach the ground?`, fig: F.toss({ h: flat(q(h, 'm')), v: flat(q(v, 'm/s')) }), a: num(Math.sqrt(2 * h / G), 's'), traps: [trap(h / v, 'xy-mix', 'You divided the height by the sideways speed. Those belong in different columns.'), trap(2 * h / G, 'no-root', 'That is $t^2$. Take the square root.'), trap(Math.sqrt(h / G), 'no-half', 'Solve $h = frac{1}{2}gt^2$ carefully. A 2 is missing.')],
          hints: ['Which of the two numbers affects how it falls?', 'Vertically it starts from rest: $h = frac{1}{2}gt^2$.'], sol: [`The sideways speed doesn’t affect the fall. Vertically it starts from rest.`, `$t = sqrt{frac{2h}{g}} = sqrt{frac{2(${g(h)})}{9.8}}$ = ${r(Math.sqrt(2 * h / G), 's')}`] };
      } },
      { id: 'land', name: 'Where it lands', can: 'find how far a sideways launch travels', gen(R) {
        const h = R.step(0.8, 40, 0.1), v = R.step(1.5, 18, 0.5), t = Math.sqrt(2 * h / G);
        if (R.chance(0.7)) return { q: `A ball leaves a ledge horizontally at ${q(v, 'm/s')} and falls ${q(h, 'm')}. How far from the base of the ledge does it land?`, fig: F.toss({ h: flat(q(h, 'm')), v: flat(q(v, 'm/s')), x: '?' }), a: num(v * t, 'm'), traps: [trap(v * 2 * h / G, 'no-root', 'Check your time. Did you take the square root?'), trap(t, 'xy-mix', 'That is the time in the air. How far does it go sideways in that time?'), trap(v * t + G * t * t / 2, 'xy-mix', 'Gravity doesn’t act sideways. The x motion has no acceleration.')],
          hints: ['What do you need to know before you can use the sideways speed?', 'Find the time from the height, then $x = vt$.'], sol: [`Time from the fall: $t = sqrt{frac{2h}{g}}$ = ${r(t, 's')}.`, `Sideways the speed is steady: $x = vt$ = (${g(v)})(${n(t)}) = ${r(v * t, 'm')}`] };
        const x = Number((v * t).toPrecision(2)); return { q: `A stunt rider needs to leave the edge of a ramp horizontally and land ${q(x, 'm')} away and ${q(h, 'm')} lower. What speed is needed?`, a: num(x / t, 'm/s'), traps: [trap(x / (2 * h / G), 'no-root', 'Check your time. Did you take the square root?'), trap(x * t, 'invert', 'Distance equals speed times time. Which one are you solving for?')], hints: ['How long is the rider in the air?', 'Find the time from the drop, then $v = frac{x}{t}$.'], sol: [`Time from the fall: $t = sqrt{frac{2(${g(h)})}{9.8}}$ = ${r(t, 's')}.`, `$v = frac{x}{t} = frac{${q(x, 'm')}}{${r(t, 's')}}$ = ${r(x / t, 'm/s')}`] };
      } },
      { id: 'parts', name: 'Split the launch', can: 'split a launch velocity into its two parts', gen(R) {
        const v = R.int(8, 40), a = R.pick([20, 25, 30, 35, 40, 50, 55, 60, 65, 70]);
        return { q: `A ball is kicked at ${q(v, 'm/s')}, ${q(a, 'deg')} above the ground. Find the two parts of its velocity.`, fig: F.vec([[a, 0.95, flat(q(v, 'm/s'))]], { label: `An arrow ${a} degrees above horizontal` }), a: [num(v * cos(a), 'm/s', { label: '$v_x$ (sideways)' }), num(v * sin(a), 'm/s', { label: '$v_y$ (upward)' })],
          traps: [trap(v * sin(a), 'trig-swap', 'You used sine for the sideways part. The sideways part touches the angle, so it uses cosine.'), trap(v * cos(a), 'trig-swap', 'You used cosine for the upward part. The upward part is opposite the angle, so it uses sine.', { i: 1 })],
          hints: ['Is it launched mostly up or mostly sideways? Which part should be bigger?', '$v_x = v cosθ$ and $v_y = v sinθ$.'], sol: [`Sideways touches the angle: $v_x = v cosθ$ = ${g(v)} cos ${a}° = ${r(v * cos(a), 'm/s')}`, `Upward is opposite the angle: $v_y = v sinθ$ = ${g(v)} sin ${a}° = ${r(v * sin(a), 'm/s')}`] };
      } },
      { id: 'range', name: 'Launched at an angle', can: 'find flight time, peak height and range', gen(R) {
        const v = R.int(9, 34), a = R.pick([25, 30, 35, 40, 50, 55, 60, 65]), t = 2 * v * sin(a) / G, w = R.pick(['t', 'x', 'x', 'h']), intro = `A ball is launched from level ground at ${q(v, 'm/s')}, ${q(a, 'deg')} above horizontal.`;
        if (w === 't') return { q: `${intro} How long is it in the air before it lands?`, a: num(t, 's'), traps: [trap(t / 2, 'factor-two', 'That is the time to the top. It still has to come down.'), trap(2 * v * cos(a) / G, 'trig-swap', 'Time depends on the upward part, which uses sine.'), trap(2 * v / G, 'xy-mix', 'Only the upward part of the velocity fights gravity.')], hints: ['How much upward speed does it have? How long until gravity uses it up?', 'Time up is $frac{v sinθ}{g}$. Double it.'], sol: [`Upward part: $v_y$ = ${g(v)} sin ${a}° = ${r(v * sin(a), 'm/s')}.`, `Time to the top: $frac{${n(v * sin(a))}}{9.8}$ = ${r(t / 2, 's')}.`, `Double it: ${r(t, 's')}.`] };
        if (w === 'h') return { q: `${intro} How high does it go?`, a: num((v * sin(a)) ** 2 / 2 / G, 'm'), traps: [trap((v * cos(a)) ** 2 / 2 / G, 'trig-swap', 'Height depends on the upward part, which uses sine.'), trap(v * v / 2 / G, 'xy-mix', 'That is for a launch straight up. Use only the upward part.')], hints: ['Forget the sideways motion. How high does something go with that upward speed?', '$h = frac{v_y^2}{2g}$ with $v_y = v sinθ$.'], sol: [`Upward part: $v_y$ = ${g(v)} sin ${a}° = ${r(v * sin(a), 'm/s')}.`, `$h = frac{v_y^2}{2g} = frac{(${n(v * sin(a))})^2}{2(9.8)}$ = ${r((v * sin(a)) ** 2 / 2 / G, 'm')}`] };
        return { q: `${intro} How far away does it land?`, a: num(v * cos(a) * t, 'm'), traps: [trap(v * cos(a) * t / 2, 'factor-two', 'You used the time to the top. It flies for twice that long.'), trap(v * t, 'xy-mix', 'Only the sideways part carries it along the ground.')], hints: ['Which column gives the time? Which gives the distance?', 'Time from $v_y$: $t = frac{2v sinθ}{g}$. Then $x = v cosθ · t$.'], sol: [`Split it: $v_x$ = ${r(v * cos(a), 'm/s')}, $v_y$ = ${r(v * sin(a), 'm/s')}.`, `Time in the air: $t = frac{2v_y}{g}$ = ${r(t, 's')}.`, `Range: $x = v_x t$ = (${n(v * cos(a))})(${n(t)}) = ${r(v * cos(a) * t, 'm')}`] };
      } }
    ],
    notes: {
      big: ['Horizontal motion has [[zero|no|0]] acceleration, so its speed stays [[constant|the same|steady]].', 'Vertical motion is just [[free fall|freefall]].', 'The two motions share the same [[time]].', 'At the top of the arc, the [[vertical|upward|y]] velocity is zero.'],
      eqs: [{ e: 'v_x = v cosθ', of: [['v_x', 'sideways part of velocity', 'm/s'], ['θ', 'angle above horizontal', 'deg']] }, { e: 'v_y = v sinθ', of: [['v_y', 'upward part of velocity', 'm/s']] }, { e: 'x = v_x t', of: [['x', 'horizontal distance', 'm']] }],
      steps: ['Make two columns, [[x]] and [[y]].', 'Find the [[time]], usually from the vertical column.', 'Use it in the [[horizontal|x]] column to find the distance.']
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);

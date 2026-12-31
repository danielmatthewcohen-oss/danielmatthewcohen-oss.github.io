// The opening of the orders: what happened, told as a few short scenes.
//
//   Reveal.scenes(G)      which moments matter to the player, in words. Reads G only, so it runs in Node too.
//   Reveal.beats(G, o)    the whole play as a list of beats, each with its length and the units that move in it
//   Reveal.play(G, o)     plays the beats on the board
//
// Everything has been worked out and saved before the play starts. The play only shows it.
(function (root) {
'use strict';
const D = root.D || require('./data.js'), E = root.E || require('./engine.js'), AI = root.AI || require('./ai.js'), Talk = root.Talk || require('./talk.js');
const { N, P, POWERS } = D, { base } = E, { nm, sh, list } = Talk;

/* ---------- words ---------- */
const the = l => /Sea|Channel|Gulf|Bight|Atlantic|Mediterranean|Skagerrak|Ruhr/.test(nm(l)) ? 'the ' + nm(l) : nm(l);
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const Cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const kindOf = u => u.t === 'A' ? 'army' : 'fleet';
const against = (a, b) => `${Cap(NUM[a])} against ${NUM[b]}.`;

/* ---------- reading a turn ---------- */
// Who stood where, who helped whom, and how strong each side was
function read(t) {
  const { units, orders, ok, by } = t, at = {};
  units.forEach((u, i) => at[base(u.l)] = i);
  const goal = i => orders[i].k === 'M' ? base(orders[i].d) : null;
  // the supports that counted, for a move or for a unit that stayed
  const helpers = i => units.map((_, j) => j).filter(j => {
    const o = orders[j];
    return o.k === 'S' && ok[j] && at[o.s] === i && (o.d ? base(o.d) : null) === goal(i);
  });
  const leaves = i => goal(i) && ok[i];
  // strength of a move; help from the owner of the unit it attacks does not count
  const force = i => {
    const j = at[goal(i)], foe = j !== undefined && !leaves(j) ? units[j].p : null;
    return 1 + helpers(i).filter(h => units[h].p !== foe).length;
  };
  const stand = i => goal(i) ? 1 : 1 + helpers(i).length;
  const into = z => units.map((_, i) => i).filter(i => goal(i) === z);
  // what a failed move ran into: the unit standing there, or others going to the same place
  const blockers = i => {
    const z = goal(i), j = at[z], out = into(z).filter(k => k !== i).map(k => ({ i: k, n: force(k) }));
    if (j !== undefined && !leaves(j)) out.push({ i: j, n: goal(j) === base(units[i].l) ? force(j) : stand(j), stands: true });
    return out.sort((a, b) => b.n - a.n);
  };
  return { units, orders, ok, by, at, goal, helpers, leaves, force, stand, into, blockers };
}

/* ---------- the scenes ---------- */
// weight: which moments are shown when there are too many
const WEIGHT = { betray: 100, driven: 90, false: 85, drive: 80, taken: 75, kept: 70, nohelp: 60, broke: 58, bounce: 50, hold: 45, enter: 40, others: 30, rout: 20, gain: 12 };
const NOBODY = '-'; // stands for you in a game that is only watched

function scenes(G) {
  const t = read(G.turn), me = G.me || NOBODY, own = G.wasOwn || G.own, out = [];
  const { units, orders, ok, by, at, goal, helpers, force, stand, blockers, into } = t;
  const autumn = G.turn.s === 'F', turnNo = (G.turn.y - 1901) * 2 + (autumn ? 1 : 0);

  // "with two units", "with help from Britain"
  const withHelp = i => {
    const h = helpers(i), others = [...new Set(h.map(j => units[j].p))].filter(p => p !== units[i].p);
    if (others.length) return `, with help from ${list(others.map(p => p === me ? 'you' : sh(p)))}`;
    return h.length ? ` with ${NUM[h.length + 1]} units` : '';
  };
  // everybody with a part in the fight for a place
  const cast = (z, more = []) => {
    const s = new Set(more.concat(into(z)));
    if (at[z] !== undefined) s.add(at[z]);
    for (const i of [...s]) if (goal(i) === z || at[z] === i) helpers(i).forEach(h => s.add(h));
    return [...s];
  };
  const add = (k, z, main, x) => out.push({ k, w: WEIGHT[k] + (N[z].sc ? 3 : 0), z, main, cast: cast(z, [main]), count: null, face: null, mood: 0, ...x });
  const beaten = i => ({ a: force(by[i]), b: goal(i) && goal(i) === base(units[by[i]].l) ? force(i) : stand(i) });

  units.forEach((u, i) => {
    const z = base(u.l), g = goal(i), mine = u.p === me;
    // a unit is driven out
    if (by[i] >= 0) {
      const w = by[i], who = units[w].p, { a, b } = beaten(i);
      if (mine) add('driven', z, w, { count: [a, b], face: who, mood: -.7, lead: `${sh(who)} attacks your ${kindOf(u)} in ${the(z)}${withHelp(w)}.`, end: `${against(a, b)} You are driven out.` });
      else if (who === me) add('drive', z, w, { count: [a, b], face: u.p, mood: -.9, lead: `You attack ${the(z)}${withHelp(w)}.`, end: `${against(a, b)} ${sh(u.p)} is driven out.` });
      else add('rout', z, w, { count: [a, b], face: who, mood: .4, lead: `${sh(who)} attacks ${the(z)}${withHelp(w)}.`, end: `${against(a, b)} ${sh(u.p)} is driven out.` });
    }
    if (!g) {
      // somebody tries to get in where you stand, and cannot
      if (mine && by[i] < 0) {
        const foe = into(z).filter(j => units[j].p !== me).sort((a, b) => force(b) - force(a))[0];
        if (foe !== undefined) add('hold', z, foe, { count: [force(foe), Math.max(stand(i), force(foe))], face: units[foe].p, mood: -.3, lead: `${sh(units[foe].p)} attacks your ${kindOf(u)} in ${the(z)}${withHelp(foe)}.`, end: `${against(force(foe), Math.max(stand(i), force(foe)))} You hold.` });
      }
      return;
    }
    const there = at[g];
    if (mine && !ok[i]) {
      const b = blockers(i)[0], a = force(i);
      let lead = `You go for ${the(g)}${withHelp(i)}.`, end = 'The way is blocked. Your unit stays where it was.', count = null;
      if (b && units[b.i].p === me) end = 'Your own unit is in the way.';
      else if (b && a <= b.n) {
        const foe = sh(units[b.i].p);
        lead = b.stands ? `You attack ${the(g)}${withHelp(i)}. ${foe} is standing there.` : `You go for ${the(g)}${withHelp(i)}. So does ${foe}.`;
        count = [a, b.n];
        end = `${against(a, b.n)} ${b.n > a && !b.stands ? `${foe} ${ok[b.i] ? 'gets in' : 'is stronger'}.` : b.stands ? 'You do not get in.' : 'Nobody gets in.'}`;
      } else if (orders[i].via) end = 'The convoy is broken up. Your army stays where it was.';
      add('bounce', g, i, { count, face: b ? units[b.i].p : null, mood: -.2, lead, end });
    } else if (mine && N[g].sc && own[g] !== me && by[there] !== i) {
      const from = own[g];
      add('enter', g, i, { face: null, lead: `You move into ${the(g)}${from ? `, which is ${P[from].adj}` : ''}.`, end: autumn ? `${nm(g)} is yours.` : 'Stand there when autumn ends, and it is yours.' });
    } else if (!mine && ok[i] && own[g] === me && !(by[there] === i)) {
      add('taken', g, i, { face: u.p, mood: .6, lead: `${sh(u.p)} walks into ${the(g)}.`, end: autumn ? `Nobody was there to stop it. ${nm(g)} is lost.` : 'It is lost if they still stand there when autumn ends.' });
    } else if (!G.me && ok[i] && N[g].sc && own[g] && own[g] !== u.p && by[there] !== i) {
      add('gain', g, i, { face: u.p, mood: .6, lead: `${sh(u.p)} walks into ${the(g)}.`, end: autumn ? `Nobody was there to stop it. It was ${P[own[g]].adj} until now.` : `It is ${P[own[g]].adj}, and nobody was there to stop it.` });
    }
  });

  // promises, kept and broken
  const deal = id => G.deals.find(d => d.id === id), treatyWith = d => d && (d.k === 'pact' || d.k === 'war');
  // did the one who was betrayed break a treaty with the other in the same season?
  const both = e => G.news.some(x => x.k === 'betray' && x.by === e.to && x.to === e.by && treatyWith(deal(x.d)));
  for (const d of G.deals) {
    if (d.k !== 'sup' || !d.kept || d.b !== me || d.turn !== turnNo) continue;
    const h = at[d.u], i = at[d.s];
    if (h === undefined || i === undefined || units[i].p !== me || (d.d || null) !== goal(i)) continue;
    const z = d.d || d.s, who = Talk.LEAD[d.a].call, cut = !ok[h];
    const lead = cut ? `${who} kept a promise, but the help from ${the(d.u)} was cut off.` : `${who} kept a promise: ${sh(d.a)} backs you ${d.d ? 'into' : 'in'} ${the(z)}.`;
    const end = d.d ? (ok[i] ? (cut ? 'You get in all the same.' : 'You are in.') : cut ? 'You do not get in.' : 'Even so, you do not get in.') : (by[i] < 0 ? `You hold ${the(z)}.` : 'Even so, you are driven out.');
    add('kept', z, i, { face: d.a, mood: cut ? .3 : .9, count: strength(t, i, z), lead, end });
    out[out.length - 1].cast.push(h);
    if (cut && ok[i]) out[out.length - 1].w = WEIGHT.enter - 5; // it made no difference
  }
  for (const e of G.news) {
    if (e.k !== 'betray') continue;
    const d = deal(e.d), i = at[e.u];
    if (!d || i === undefined) continue;
    const treaty = treatyWith(d);
    if (d.k === 'sup') {
      if (e.to !== me) continue;
      const j = at[d.s], z = d.d || d.s;
      if (j === undefined || units[j].p !== me) continue;
      if (d.d ? goal(j) !== d.d : goal(j)) continue; // you did not do your part either
      const got = d.d ? ok[j] : by[j] < 0;
      add('nohelp', z, j, { face: e.by, mood: -.6, count: strength(t, j, z), lead: `${sh(e.by)} promised to back you ${d.d ? 'into' : 'in'} ${the(z)}.`, end: `That support did not come. ${got ? 'You managed without it.' : d.d ? 'You do not get in.' : 'You are driven out.'}` });
      out[out.length - 1].cast.push(i);
      continue;
    }
    const z = e.o && e.o.d ? base(e.o.d) : d.z || e.u, what = outcome(G, t, i, z, me, own, autumn);
    if (e.to === me && treaty) add('betray', z, i, { face: e.by, mood: -1, count: strength(t, i, z), lead: both(e) ? `You and ${sh(e.by)} both broke your treaty.` : `${sh(e.by)} breaks its treaty with you.`, end: what, why: e.why || '', door: e.r === 'door' ? e.z : null, letter: letter(d, e.by, turnNo) });
    else if (e.to === me) add('broke', z, i, { face: e.by, mood: -.7, count: strength(t, i, z), lead: `${Talk.LEAD[e.by].call} had promised to stay out of ${the(d.z)}.`, end: what });
    else if (e.by === me && treaty) add('false', z, i, { face: e.to, mood: -1, count: strength(t, i, z), lead: `You break your treaty with ${sh(e.to)}.`, end: what, why: e.lie ? 'The paper says you were struck first.' : '' });
    else if (!G.me && treaty) add('betray', z, i, { face: e.by, mood: -1, count: strength(t, i, z), lead: both(e) ? `${sh(e.by)} and ${sh(e.to)} both break their treaty.` : `${sh(e.by)} breaks its treaty with ${sh(e.to)}.`, end: what, why: e.why || '', door: e.r === 'door' ? e.z : null, letter: { ...letter(d, e.by, turnNo), to: e.to } });
    else if (e.by !== me && treaty) add('others', z, i, { face: e.by, mood: -.4, count: strength(t, i, z), lead: `${sh(e.by)} breaks its treaty with ${sh(e.to)}.`, end: what });
  }
  return out.sort((a, b) => b.w - a.w);
}

// How a fight for a place stood, seen from unit i; null if there was no fight
function strength(t, i, z) {
  const { units, orders, by, at, goal, force, stand, blockers } = t;
  if (orders[i].k === 'S' && at[orders[i].s] !== undefined && goal(at[orders[i].s]) === z) i = at[orders[i].s]; // it helps another
  if (goal(i) === z) {
    const j = at[z];
    if (j !== undefined && by[j] === i) return [force(i), stand(j)];
    const b = blockers(i)[0];
    return b && units[b.i].p !== units[i].p && force(i) <= b.n ? [force(i), b.n] : null;
  }
  if (at[z] === i && by[i] >= 0) return [force(by[i]), stand(i)];
  return null;
}

// What the order that broke a promise did
function outcome(G, t, i, z, me, own, autumn) {
  const { units, orders, ok, by, at } = t, j = at[z], place = the(z);
  const mine = units[i].p === me, who = sh(units[i].p), its = mine ? 'Your' : 'Its', name = u => u.p === me ? 'you' : sh(u.p);
  if (orders[i].k !== 'M') {
    const helped = at[orders[i].s];
    if (helped === undefined) return mine ? `You work against ${place}.` : `${who} works against ${place}.`;
    if (units[helped].p === units[i].p) return outcome(G, t, helped, z, me, own, autumn); // it backs its own attack: say how that went
    const beaten = j !== undefined && by[j] === helped;
    return `${its} ${kindOf(units[i])} helps ${name(units[helped])} ${beaten ? `drive ${name(units[j])} out of` : 'attack'} ${place}.`;
  }
  if (!ok[i]) return `${its} move on ${place} fails.`;
  if (j !== undefined && by[j] === i) return units[j].p === me ? `Your ${kindOf(units[j])} is driven out of ${place}.` : `${sh(units[j].p)} is driven out of ${place}.`;
  if (mine) return `You move into ${place}.`;
  return own[z] === me ? `${place === nm(z) ? nm(z) : Cap(place)} ${autumn ? 'is lost' : 'is in its hands'}.` : `It moves into ${place}.`;
}

// The words they wrote when it was signed: a sentence or two, not more than can be read in passing
function letter(d, by, now) {
  let text = (d.q || '').trim();
  if (text.length > 96) {
    const parts = text.match(/[^.!?]+[.!?]+/g) || [text];
    text = parts[0].trim();
    if (parts[1] && (text + parts[1]).length <= 96) text += parts[1];
  }
  if (!text) text = d.k === 'war' ? `We go after ${sh(d.x)} together.` : 'Neither of us attacks the other.';
  const t = d.since || 0;
  return { text, sign: Talk.LEAD[by].call, when: t === now ? 'this season' : `in ${t % 2 ? 'autumn' : 'spring'} ${1901 + (t >> 1)}` };
}

/* ---------- the play ---------- */
const TIME = {
  full: { else: 1600, scene: 2300, betray: 3500, after: 600, home: 1600, max: 3 },
  quick: { else: 700, scene: 1100, betray: 2200, after: 300, home: 900, max: 2 },
};

// Choose the scenes, put them in an order that makes sense on the board, and give every unit the beat it moves in.
function beats(G, o = {}) {
  const T = TIME[o.quick ? 'quick' : 'full'], t = read(G.turn), { units, orders, ok, by, at, goal } = t;
  const picked = [], places = new Set(), mains = new Set();
  let foreign = 0;
  const all = scenes(G);
  for (const s of all) {
    if (picked.length >= T.max || places.has(s.z) || mains.has(s.main)) continue;
    if (G.me && s.w < WEIGHT.enter && (++foreign > (o.quick ? 1 : 2) || (o.quick && picked.length))) continue;
    picked.push(s); places.add(s.z); mains.add(s.main);
  }
  const order = arrange(picked, t);

  // the beat in which each unit moves: 0 is "elsewhere", then one for each scene
  const beat = units.map(() => 0);
  order.forEach((s, n) => { for (const i of s.cast) if (goal(i) === s.z || by[i] >= 0 && base(units[i].l) === s.z) beat[i] = Math.max(beat[i], n + 1); });
  // nobody moves in before the unit that stood there has gone
  for (let again = true, n = 0; again && n < 50; n++) {
    again = false;
    units.forEach((u, i) => {
      if (!goal(i) || !ok[i]) return;
      const j = at[goal(i)];
      if (j !== undefined && j !== i && beat[i] < beat[j]) { beat[i] = beat[j]; again = true; }
    });
  }
  const movers = n => units.map((_, i) => i).filter(i => beat[i] === n);
  const out = [], rest = movers(0).filter(i => orders[i].k !== 'H');
  if (rest.length) out.push({ k: 'else', ms: T.else, units: rest, move: movers(0), ...elsewhere(all, picked) });
  const spare = o.quick ? 0 : (T.max - order.length) * 700; // a betrayal gets the time that missing scenes leave over
  order.forEach((s, n) => out.push({ ...s, scene: s.k, k: s.k === 'betray' ? 'betray' : 'scene', ms: s.k === 'betray' ? T.betray + spare : T.scene, units: s.cast, move: movers(n + 1) }));
  return out.concat(last(G, o));
}

// What is left once every retreat has been made: beaten units go, centres change colour, and home has its say
function last(G, o = {}) {
  if (G.phase === 'retreat') return [];
  const T = TIME[o.quick ? 'quick' : 'full'], out = [], me = G.me || NOBODY;
  const gone = G.news.filter(e => e.k === 'retreat' || e.k === 'lost'), took = G.turn.s === 'F' ? G.news.filter(e => e.k === 'take') : [];
  if (gone.length || took.length) {
    const won = took.filter(e => e.to === me).map(e => nm(e.sc)), lost = took.filter(e => e.from === me).map(e => nm(e.sc));
    const say = [won.length ? `You gain ${list(won)}.` : '', lost.length ? `You lose ${list(lost)}.` : ''].filter(Boolean).join(' ');
    out.push({ k: 'after', ms: T.after + (say && !o.quick ? 900 : 0), lead: say || !G.me && gains(took) || (took.length ? 'The centres change hands.' : 'The beaten units fall back.'), end: '', took, gone });
  }
  for (const h of (G.paper && G.paper.home) || []) out.push({ k: 'home', ms: T.home, who: h.who, from: h.from, to: h.to, lead: h.x, end: '' });
  return out;
}

// Who took the most this year, if you are only watching
function gains(took) {
  const by = {};
  took.forEach(e => (by[e.to] = by[e.to] || []).push(nm(e.sc)));
  const top = Object.keys(by).sort((a, b) => by[b].length - by[a].length)[0];
  return top ? `${sh(top)} gains ${list(by[top])}.` : '';
}

// The caption while everybody else moves: the biggest thing that gets no scene of its own
function elsewhere(all, picked) {
  const s = all.find(s => ['others', 'rout', 'gain'].includes(s.k) && !picked.includes(s) && !picked.some(p => p.z === s.z));
  return s ? { lead: `Elsewhere: ${s.lead}`, end: s.end } : { lead: 'Elsewhere in Europe, the armies move.', end: '' };
}

// Lightest scene first, heaviest last, unless a unit has to leave a place before another can come in
function arrange(picked, t) {
  const { units, ok, at, goal } = t, n = picked.length;
  const orderings = picked.reduce(sofar => sofar.flatMap(a => picked.filter(s => !a.includes(s)).map(s => a.concat(s))), [[]]);
  let best = picked, low = Infinity;
  for (const a of orderings) {
    let bad = 0;
    a.forEach((s, i) => a.slice(0, i).forEach(before => { if (before.w > s.w) bad++; }));
    a.forEach((s, i) => s.cast.forEach(u => {
      const j = goal(u) === s.z && ok[u] ? at[goal(u)] : undefined;
      if (j !== undefined && a.findIndex(x => x.cast.includes(j) && goal(j) === x.z) > i) bad += 10 * n;
    }));
    if (bad < low) { low = bad; best = a; }
  }
  return best;
}

root.Reveal = { scenes, beats, last, read, the, against, TIME, WEIGHT };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Reveal;
})(typeof self !== 'undefined' ? self : globalThis);

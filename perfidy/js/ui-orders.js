// Giving orders on the map, the dock under the map, and the list of your orders.
//   U.sel   the unit being ordered       U.auto  true if the game chose it (see tapped)
//   U.from  the unit chosen before it    U.done  the unit that was given an order last
//   U.wide  the map shows all of Europe, not only your part of it
(function () {
'use strict';
/* ---------- what a unit can do ---------- */
const reach = u => { const t = {}; E.adj(u.t, u.l).forEach(l => (t[base(l)] = t[base(l)] || []).push(l)); return t; };
const sea = u => u.t === 'A' ? E.convoyTargets(mine(), u.l) : {};
const goes = v => new Set([...Object.keys(reach(v)), ...(v.t === 'A' ? Object.keys(E.convoyTargets(G.units, v.l)) : [])]);
const backable = u => G.units.filter(v => v !== u && (E.REACH[u.t][u.l].has(base(v.l)) || [...goes(v)].some(z => z !== base(u.l) && E.REACH[u.t][u.l].has(z))));
const ferry = (f, a) => { const T = E.convoyTargets(G.units, a.l), z = base(f.l), ok = Object.values(T).some(x => x.includes(z)); return ok ? Object.keys(T).filter(d => T[d].includes(z) || E.SEATOUCH[d].includes(z)) : []; };

/* ---------- giving orders ---------- */
// Take back a unit's order. If it was an army going by sea, the fleets carrying it are free again.
function forget(z) {
  const was = G.orders[z];
  if (was && was.k === 'M' && was.via) for (const f of mine()) {
    const c = G.orders[base(f.l)];
    if (c && c.k === 'C' && c.s === z) delete G.orders[base(f.l)];
  }
  delete G.orders[z];
}

// Give the selected unit an order, then go on to the next unit that has none.
function give(o) {
  const z = U.sel, u = unitAt(z);
  forget(z);
  G.orders[z] = o;
  if (o.k === 'M' && o.via) sea(u)[base(o.d)].forEach(s => G.orders[s] = { k: 'C', s: z, d: base(o.d) });
  save();
  const units = mine(), i = units.indexOf(u), next = units.slice(i + 1).concat(units.slice(0, i)).find(v => !G.orders[base(v.l)]);
  deselect(false);
  U.done = z;
  if (next) { U.sel = base(next.l); U.auto = true; Board.reveal([U.sel, ...Object.keys(reach(next))]); }
  draw();
}

function select(z) {
  U.from = U.sel && U.sel !== z ? U.sel : null;
  U.sel = z; U.mode = 'M'; U.sup = U.coast = null; U.note = ''; U.auto = false; U.done = null;
  if (matchMedia('(max-width: 899px)').matches) U.tab = 'orders'; // on a phone, that is where the map has room
  draw();
  Board.reveal([z, ...Object.keys(reach(unitAt(z)))]);
}

function deselect(redraw = true) {
  U.sel = U.sup = U.coast = U.from = U.done = null; U.mode = 'M'; U.note = ''; U.auto = false;
  if (redraw) draw();
}

const say = text => { U.note = text; dock(); };

// A place on the map was tapped
function tapped(z) {
  if (U.busy || U.play) return;
  if (retreating()) { tapRetreat(z); return; }
  if (U.pick) { picked(z); return; }
  if (stage() === 'winter') { winterTap(z); return; }
  const u = stage() === 'orders' && U.sel && unitAt(U.sel), there = unitAt(z), own = there && there.p === me();
  if (!u) {
    if (stage() === 'orders' && own) select(z); else say(about(z));
    return;
  }
  // The game moves on to the next unit by itself. Tapping another unit of yours then means "no, this one",
  // not "go there". Once you have chosen the unit yourself, a tap on your own unit's place is a move.
  if (U.auto && own) { select(z); return; }
  U.auto = false;
  if (U.mode === 'M') tapMove(u, z, own);
  else if (U.mode === 'S') tapSupport(u, z);
  else tapConvoy(u, z);
}

function tapMove(u, z, own) {
  const near = reach(u)[z], far = sea(u)[z];
  if (z === U.sel) give({ k: 'H' });
  else if (near && near.length > 1) { U.coast = near; dock(); }
  else if (near) give({ k: 'M', d: near[0] });
  else if (far) give({ k: 'M', d: z, via: true });
  else if (own) select(z);
  else say(`${about(z)} Too far for this unit.`);
}

function tapSupport(u, z) {
  const near = E.REACH[u.t][u.l];
  if (!U.sup) {
    if (backable(u).some(v => base(v.l) === z)) { U.sup = z; draw(); }
    else if (z === U.sel) { U.mode = 'M'; draw(); }
    else say(`${about(z)} This unit cannot support anything there.`);
    return;
  }
  if (z === U.sup && near.has(z)) give({ k: 'S', s: z, d: null });
  else if (z !== U.sel && near.has(z) && goes(unitAt(U.sup)).has(z)) give({ k: 'S', s: U.sup, d: z });
  else { U.sup = null; draw(); }
}

function tapConvoy(u, z) {
  if (!U.sup) {
    const v = unitAt(z);
    if (v && v.t === 'A' && ferry(u, v).length) { U.sup = z; draw(); }
    return;
  }
  const s = U.sup, army = unitAt(s);
  if (!ferry(u, army).includes(z)) { U.sup = null; draw(); return; }
  if (army.p === me()) {
    // an army that was going somewhere else first lets go of the fleets that would have carried it there
    const was = G.orders[s];
    if (was && was.k === 'M' && base(was.d) !== z) forget(s);
    G.orders[s] = { k: 'M', d: z, via: true };
  }
  give({ k: 'C', s, d: z });
}

/* ---------- the dock: what the map is waiting for, in words ---------- */
const about = z => { const u = unitAt(z), o = G.own[z]; return `<b>${esc(N[z].name)}.</b> ${N[z].sc ? (o ? `Supply centre held by ${sh(o)}.` : 'Supply centre nobody holds yet.') : N[z].type === 's' ? 'Sea.' : 'No supply centre.'} ${promised().some(x => x.z === z) ? 'You promised to stay out of it.' : ''} ${u ? `${P[u.p].adj} ${u.t === 'A' ? 'army' : 'fleet'} here.` : 'Empty.'}`; };

// Things worth knowing about an order as soon as it is given. Each is { t: words, bad: true if it needs a second look }.
function remarks(u, o) {
  if (!o) return [];
  const out = [], z = o.k === 'M' ? base(o.d) : null, from = base(u.l);
  for (const d of AI.breaks(G, me(), u, o, AI.mapAt(G.units))) {
    out.push({ t: `This breaks your word to ${sh(d.a === me() ? d.b : d.a)}: ${esc(Talk.clause(G, d, me()))}.`, bad: true });
  }
  if (!z) return out;
  const there = unitAt(z), helped = mine().some(v => { const s = G.orders[base(v.l)]; return s && s.k === 'S' && s.s === from && s.d === z; });
  if (there && there.p === me()) {
    const t = G.orders[z];
    if (!t || t.k !== 'M') out.push({ t: `Your own unit in ${nm(z)} is staying there, so this cannot work.`, bad: true });
  } else if (there && !helped) out.push({ t: `${P[there.p].adj} ${there.t === 'A' ? 'army' : 'fleet'} there. You need support to drive it out.` });
  if (mine().some(v => v !== u && (G.orders[base(v.l)] || {}).k === 'M' && base(G.orders[base(v.l)].d) === z)) {
    out.push({ t: `Two of your units are going to ${nm(z)}. Without more support for one of them, neither gets in.`, bad: true });
  }
  const rivals = foes().filter(p => G.units.some(v => v.p === p && v !== there && goes(v).has(z)));
  if (rivals.length) out.push({ t: `${Talk.list(rivals.map(sh))} can also get there.` });
  // a centre of yours that this order leaves open
  const before = new Set(Dip.doors(G, { ...G.orders, [from]: null }).map(d => d.z)), opens = Dip.doors(G, G.orders).find(d => !before.has(d.z));
  if (opens) out.push({ t: `<b>${esc(opens.x)}</b>` });
  return out;
}
const remarkText = list => list.map(r => r.bad ? `<b class="bad">${r.t}</b>` : r.t).join(' ');

function dock() {
  const el = $('#dock'), u = U.sel && unitAt(U.sel);
  let html, idle = false;
  if (U.play) html = captionDock(U.cap);
  else if (retreating()) html = retreatDock();
  else if (U.pick) html = `<p>${esc(U.pick.say)}</p>${btn('unpick', 'Cancel')}`;
  else if (stage() === 'winter') html = winterDock();
  else if (U.read) html = readDock();
  else if (u && U.coast) html = `<p><b>${nm(U.coast[0])}.</b> Which coast?</p><div class="seg">${U.coast.map(l => btn('coast', D.COAST_NAME[l.slice(4)], l, 'main')).join('')}</div>`;
  else if (u) html = unitDock(u);
  else if (U.note) html = `<p>${U.note}</p>`;
  else { html = idleDock(); idle = true; }
  el.className = idle ? 'idle' : '';
  el.innerHTML = html;
}

// While the orders are opened: who it is about, what they try, and what comes of it
function captionDock(x) {
  if (!x) return '<p>…</p>';
  const face = x.who ? Faces.home(x.who, x.stage ? x.to : x.from) : x.face ? Faces.face(x.face, x.mood) : '';
  const words = x.letter ? `<p class="lead1">${esc(Talk.LEAD[x.face].name)} ${x.letter.to ? `signed this with ${esc(sh(x.letter.to))}` : 'wrote this to you'} ${esc(x.letter.when)}.</p>` : `<p class="lead1">${esc(x.lead)}</p>${x.end ? `<p>${esc(x.end)}</p>` : ''}${x.why ? `<p class="bad">${esc(x.why)}</p>` : ''}`;
  return `<div class="cap ${x.kind}">${face ? `<span class="pic"${x.face ? ` style="--c:${P[x.face].col}"` : ''}>${face}</span>` : ''}<div>${words}</div></div>`;
}

// One unit is selected
function unitDock(u) {
  const z = base(u.l), o = G.orders[z], atSea = u.t === 'F' && N[z].type === 's';
  const last = U.done && U.done !== z && unitAt(U.done);
  let ask;
  if (U.mode === 'M') ask = 'Tap where it should go.';
  else if (U.mode === 'S') ask = !U.sup ? 'Tap the unit you want to support. It can be anybody’s.'
    : `Supporting ${nm(U.sup)}. Tap where that unit is going${E.REACH[u.t][u.l].has(U.sup) ? ', or tap it again to help it hold' : ''}.`;
  else ask = U.sup ? `Tap where the army from ${nm(U.sup)} should land.` : 'Tap the army you want to carry.';

  let html = '';
  if (last) html += `<p class="done">${esc(E.uname(last))} ${esc(otext(last, G.orders[U.done]))}. ${remarkText(remarks(last, G.orders[U.done]))}</p>`;
  html += o && U.mode === 'M' ? `<p><b>${esc(E.uname(u))}</b> ${esc(otext(u, o))}. ${remarkText(remarks(u, o))}</p>` : `<p><b>${esc(E.uname(u))}.</b> ${ask}</p>`;
  if (U.note) html += `<p class="done">${U.note}</p>`;
  const offers = U.mode === 'M' ? withLast(u) : '';
  const mode = (m, label) => btn('mode', label, m, U.mode === m ? 'on' : '');
  html += `<div class="seg">${mode('M', 'Move')}${mode('S', 'Support')}${atSea ? mode('C', 'Convoy') : ''}${btn('hold', 'Hold')}${o ? btn('undo', 'Undo') : ''}${btn('desel', '✕', '', '', 'aria-label="Cancel"')}</div>`;
  return html + (offers ? `<div class="seg">${offers}</div>` : '');
}

// You had one unit selected and tapped another: offer what the first could do for this one.
function withLast(u) {
  const a = U.from && unitAt(U.from), z = base(u.l), o = G.orders[z];
  if (!a) return '';
  const goal = o && o.k === 'M' ? base(o.d) : z, name = esc(E.uname(a));
  let html = '';
  if (goal !== base(a.l) && E.REACH[a.t][a.l].has(goal)) html += btn('back', `${name} supports this`);
  if (reach(a)[z]) html += btn('follow', `${name} moves here`);
  return html;
}

// Nothing is selected
function idleDock() {
  const st = stage();
  if (U.last && G.turn) return '<p>Last season’s orders. A red cross marks a move that failed.</p>';
  if (watching() && st === 'orders') return `<p>${Talk.lastWord(G) ? esc(Talk.lastWord(G)) : 'Seven envelopes are closed. Tap any place to see who holds it.'}</p>`;
  if (st === 'result') return '<p>The arrows show what every unit tried. A red cross marks a move that failed.</p>';
  if (st !== 'orders') return '<p>Tap any place to see who holds it.</p>';
  const free = mine().filter(u => !G.orders[base(u.l)]).length, some = Object.keys(G.orders).length;
  const last = Talk.lastWord(G); // in the last year: how the war will be decided, and that treaties are worth less now
  let html = `${last ? `<p>${esc(last)}</p>` : ''}<p>${!free ? 'Every unit has an order.' : some ? `${free} of your units ${free === 1 ? 'has' : 'have'} no order, so ${free === 1 ? 'it holds' : 'they hold'}.` : 'Tap one of your units to give it an order.'}`;
  if (cableNow()) html += ` The dashed arrows are ${P[G.cable.p].adj} orders, as you read them.`;
  html += ` ${openDoors()}</p>` + Dip.broken(G, G.orders).map(b => `<p><b class="bad">${theseBreak(b)}</b></p>`).join('');
  return `${html}<div class="seg">${some ? btn('wipe', 'Clear all orders') : ''}${readButton()}</div>`;
}
const theseBreak = b => esc(b.x.replace(/^Breaks/, 'These orders break'));

// Your centres that somebody can reach with more units than you
function openDoors() {
  const d = Dip.doors(G, G.orders);
  if (!d.length) return '';
  return d.length === 1 ? `${sh(d[0].by)} can reach ${nm(d[0].z)} with more units than you.` : `Open to attack: ${d.slice(0, 3).map(x => `${nm(x.z)} (${sh(x.by)})`).join(', ')}${d.length > 3 ? ' and more' : ''}.`;
}

/* ---------- drawing the map ---------- */
const cableNow = () => G.cable && G.cable.t === turnNo(G); // another country's orders, read this season

// The places that can be tapped now
function targets(u) {
  if (u && U.mode === 'M') {
    const near = reach(u);
    return [...Object.keys(near), ...Object.keys(sea(u)).filter(z => !near[z]).map(z => ({ z, c: 'far' }))];
  }
  if (u && U.mode === 'S') {
    if (!U.sup) return backable(u).map(v => base(v.l));
    const near = E.REACH[u.t][u.l];
    return [...goes(unitAt(U.sup))].filter(z => z !== U.sel && near.has(z)).concat(near.has(U.sup) ? [U.sup] : []);
  }
  if (u) return U.sup ? ferry(u, unitAt(U.sup)) : G.units.filter(v => v.t === 'A' && ferry(u, v).length).map(v => base(v.l));
  if (U.pick) return U.pick.z;
  if (Guide.places().length) return Guide.places();
  if (U.tab === 'letters') return letterPlaces();
  if (stage() === 'winter' && G.wk) {
    if (G.wk.need > G.wk.build.length) return sitesLeft();
    if (-G.wk.need > G.wk.cut.length) return mine().map(v => base(v.l));
  }
  return [];
}

// Your orders, and dashed ones for a country whose orders you have read
function knownOrders() {
  if (stage() !== 'orders') return [];
  let n = 0;
  return G.units.map(u => {
    if (u.p === me()) return G.orders[base(u.l)];
    if (!cableNow() || u.p !== G.cable.p) return null;
    const o = G.cable.o[n++];
    return o && o.k !== 'H' ? { ...o, hint: true } : null;
  });
}

// A ribbon on every place you promised to stay out of. It is torn if your orders go there all the same.
function promised() {
  const bad = new Set(Dip.broken(G, G.orders).map(b => b.d)), torn = {};
  for (const d of G.deals) {
    const mineToKeep = d.k === 'dmz' && [d.a, d.b].includes(me()) || d.k === 'claim' && d.a === me();
    if (mineToKeep && live(G, d)) torn[d.z] = torn[d.z] || bad.has(d.id);
  }
  return Object.entries(torn).map(([z, t]) => ({ z, k: 'ribbon', torn: t }));
}

function map() {
  if (!G) return;
  const st = stage(), t = G.turn, u = U.sel && unitAt(U.sel);
  if (U.play) { dock(); bar(); return; } // the play draws the map itself
  if (st === 'result') {
    if (retreating()) { const u = toPlace(); Reveal.still(G); Board.light(u ? u.opts.map(base) : []); if (u) Board.reveal([base(u.l), ...u.opts]); }
    else { Board.paint(G.own); Board.units(G.units); Board.orders(t.units, t.orders, t); Board.light([]); Board.marks([]); }
  } else {
    Board.paint(G.own);
    if (U.last && t) {
      Board.units(t.units); Board.orders(t.units, t.orders, t); Board.light([]); Board.marks([]);
    } else {
      const built = st === 'winter' && G.wk ? G.wk.build.map(b => ({ p: me(), ...b })) : [];
      Board.units(G.units.concat(built), { sel: U.sel, keys: st === 'orders' ? me() : null, gone: st === 'winter' && G.wk ? G.wk.cut : [] });
      Board.orders(G.units, knownOrders());
      Board.light(targets(u));
      const doors = st === 'orders' && G.me ? Dip.doors(G, G.orders).slice(0, 3).map(d => ({ z: d.z, k: 'door' })) : [];
      Board.marks(st === 'orders' ? [...homeMarks(), ...promised(), ...doors] : []);
    }
  }
  dock();
  bar();
}

// Where the map points: at your part of Europe on a small screen, at all of it on a large one.
function look(wide = !Board.small(), ms) {
  if (watching()) wide = true;
  // your units and where they can go; in winter the cities that can raise a unit, or the units one of which must go
  const here = stage() === 'winter' ? (G.wk && G.wk.need > 0 ? E.sites(G, me()) : mine().map(u => base(u.l))) : mine().flatMap(u => [base(u.l), ...Object.keys(reach(u))]);
  U.wide = wide;
  if (wide) Board.all(ms); else Board.frame(here, ms);
  bar();
}

// The buttons on the map
function bar() {
  const st = stage();
  if (U.play) { $('#mapbar').innerHTML = ''; return; }
  let html = btn('zoom', '+', '1.4', '', 'aria-label="Zoom in"') + btn('zoom', '−', '.7', '', 'aria-label="Zoom out"');
  html += watching() && U.wide ? '' : U.wide && G ? btn('look', 'My units', '') : btn('look', 'All', 'all', '', 'aria-label="Show all of Europe"');
  if (G && G.turn && st === 'orders') html += btn('last', U.last ? 'Hide last season' : 'Last season', '', U.last ? 'on' : '');
  if (st === 'result' && !retreating()) html += btn('replay', 'Show again');
  $('#mapbar').innerHTML = html;
}

/* ---------- the list of your orders (wide screens) ---------- */
function ordersTab() {
  const st = stage();
  if (st === 'result') return `<h2>${SE[G.turn.s]} ${G.turn.y}: every order</h2>${allOrders()}`;
  if (watching()) return `<h2>Orders</h2><p>The orders of ${SE[G.season].toLowerCase()} ${G.year} are still sealed.</p>${G.turn ? `<h3>${SE[G.turn.s]} ${G.turn.y}</h3>${allOrders()}` : ''}`;
  if (st === 'winter') return `<h2>Winter ${G.year}</h2><p>You hold ${E.count(G.own, me())} centres and have ${mine().length} units. Each centre feeds one unit. New units are raised in your own home centres.</p>${chart()}`;
  const line = u => {
    const z = base(u.l), o = G.orders[z];
    return `<button type="button" class="ordr${U.sel === z ? ' on' : ''}" data-act="unit" data-v="${z}"><svg viewBox="-18 -18 36 36">${Faces.piece(u.p, u.t)}</svg><span><b>${esc(D.locName(u.l))}</b> ${o ? esc(otext(u, o)) : '<i>no order yet, so it holds</i>'}</span></button>`;
  };
  const bad = Dip.broken(G, G.orders);
  return `<h2>Your orders</h2><p class="dim">Tap a unit on the map or in this list. Units without orders hold. All seven governments’ orders are opened at the same moment.</p>
    <div class="list">${mine().map(line).join('')}</div>
    ${bad.length ? `<div class="warn">${bad.map(b => `<p><b>${theseBreak(b)}</b></p>`).join('')}</div>` : ''}${readList()}`;
}
// The orders the General read for you
function readList() {
  if (!cableNow()) return '';
  const c = G.cable, units = G.units.filter(u => u.p === c.p);
  return `<div class="file"><h3>${P[c.p].adj} orders, as you read them</h3><ul>${units.map((u, i) => `<li>${esc(D.locName(u.l))} ${esc(otext(u, c.o[i]))}</li>`).join('')}</ul>${c.sig !== Dip.sig(G, c.p) ? '<p>They have signed something since, so this may have changed.</p>' : ''}</div>`;
}
Object.assign(self, { reach, sea, goes, give, forget, select, deselect, tapped, tapMove, about, say, dock, map, bar, look, ordersTab });
})();

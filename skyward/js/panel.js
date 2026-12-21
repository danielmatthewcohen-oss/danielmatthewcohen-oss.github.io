'use strict';
/* The side panel: one room, one elevator or one person. */
let selected = 0, selPerson = null, panelBusy = false;
const P = $('panel');
const typeName = t => t === 'stairs' ? 'Stairs' : SHAFTS[t] ? SHAFTS[t].name : TYPES[t] ? TYPES[t].name : '';
const objName = o => o.biz && (catOf(o.type) !== 'office' || o.occ) ? o.biz : typeName(o.type);
const placeName = id => { const o = G.objs[id]; return o ? `${objName(o)}, ${flName(o.f != null ? o.f : o.bot)}` : 'a room that is gone'; };
const row = (k, v) => `<div class="row"><span>${k}</span><b>${v}</b></div>`;
const btn = (a, ic, text, cls = '', dis = false) => `<button class="btn ${cls}" data-a="${a}" ${dis ? 'disabled' : ''}>${ic ? icon(ic) : ''}${text}</button>`;
const note = (text, info) => `<div class="note${info ? ' info' : ''}">${icon(info ? 'info' : 'warn')}<span>${text}</span></div>`;
const minutes = t => Math.max(0, Math.round(t / 6)) + ' min';

function openPanel(hero) { // the picture on top stays put while the details refresh
  P.innerHTML = `<button class="x" data-a="close" aria-label="Close">${icon('x')}</button>${hero ? `<div class="hero" data-pic="${hero}"></div>` : ''}<div id="pBody"></div>`;
  P.classList.remove('hidden'); P.style.animation = 'none'; void P.offsetWidth; P.style.animation = ''; P.scrollTop = 0; document.body.classList.add('panel-open');
  const pic = P.querySelector('.hero'); if (pic) fillPic(pic); refreshPanel(true);
}
function closePanel() { if (P.classList.contains('hidden') && !selected && !selPerson) return; P.classList.add('hidden'); document.body.classList.remove('panel-open'); selected = 0; selPerson = null; follow = null; View.highlight = 0; }
function selectObj(id, go) {
  const o = G.objs[id]; if (!o) return closePanel(); selPerson = null; follow = null; selected = id; View.highlight = id; openPanel(o.type);
  if (go) flyTo(o.x + o.w / 2, (o.top != null ? (o.bot + o.top + 1) / 2 : o.f + .5) * 3, o.top != null ? Math.min(cam.z, innerHeight * .6 / ((o.top - o.bot + 1) * 3)) : Math.max(cam.z, 34));
}
function selectPerson(p, go) { selected = 0; View.highlight = 0; selPerson = p; follow = null; openPanel(''); if (go) { const q = View.personPos(p, 1); if (q) flyTo(q.x, q.y + 1.2, Math.max(cam.z, 52)); follow = p; refreshPanel(true); } }
function refreshPanel(force) {
  if (P.classList.contains('hidden') || (panelBusy && !force)) return; // never swap a button out from under a finger
  if (selPerson) return setHTML($('pBody'), personHTML(selPerson));
  const o = G.objs[selected]; if (!o) return closePanel();
  setHTML($('pBody'), SHAFTS[o.type] ? shaftHTML(o) : roomHTML(o));
}
P.addEventListener('pointerdown', () => { panelBusy = true; }); for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, () => { setTimeout(() => { panelBusy = false; }, 60); });

function moodBlock(o) {
  const r = rating(o), T = TYPES[o.type], bits = [`Getting around <b>${Math.round(o.ev)}</b>`];
  if (RATE_ADJ[o.tier]) bits.push(`${TIERS[o.tier]} price <b>${RATE_ADJ[o.tier] > 0 ? '+' : '−'}${Math.abs(RATE_ADJ[o.tier])}</b>`); if (noisePenalty(o)) bits.push(`Noise next door <b>−${noisePenalty(o)}</b>`); if (T.picky) bits.push(`High standards <b>−${T.picky}</b>`);
  return `<div class="sec"><span>Happiness</span><span style="color:var(--ink)">${moodWord(r)}, ${Math.round(r)} of 100</span></div><div class="meter"><i style="width:${Math.max(2, r)}%;background:${moodCol(r)}"></i></div><div class="why">${bits.map(b => `<span class="tag">${b}</span>`).join('')}</div>`;
}
function dotFor(p, o) { return p.st === IN && p.at === o.id ? ['#5ddb9a', 'Here now'] : p.st === OUT ? ['#6d788a', 'Out'] : p.st === IN ? ['#6db3ff', 'At ' + placeName(p.at)] : ['#ffc046', p.st === WAIT ? 'Waiting for an elevator' : 'On the way']; }
function roomHTML(o) {
  if (o.type === 'stairs') return `<h3>Stairs</h3><div class="sub">${flName(o.f)} to ${flName(o.f + 1)}</div><p class="sub">Good for hops of one or two floors. Takes pressure off elevators.</p><div class="btns">${btn('del', 'del', 'Remove', 'red')}</div>`;
  const T = TYPES[o.type]; if (o.type === 'lobby') return `<h3>Lobby</h3><div class="sub">Everyone arrives and leaves through here.</div>${row('Width', o.w + ' tiles')}<div class="btns">${btn('del', 'del', 'Remove', 'red')}</div>`;
  const c = catOf(o.type), cap = T.cap, who = { office: 'worker', condo: 'resident', hotel: 'guest' }[c]; let h = `<h3>${esc(objName(o))}</h3><div class="sub">${o.biz && objName(o) !== T.name ? T.name + ' on ' : ''}${flName(o.f)}${c === 'office' || c === 'condo' || c === 'hotel' ? ' · ' + (o.occ ? { office: 'leased', condo: 'sold', hotel: 'booked tonight' }[c] : { office: 'for lease', condo: 'for sale', hotel: 'vacant tonight' }[c]) : ''}</div>`;
  if (o.noAccess && G.tick - o.noAccess < TPH * 3) h += note('Nobody can get here from the lobby. Connect this floor with an elevator or stairs.');
  if (o.strikes) h += note(`Unhappy for ${plural(o.strikes, 'day')}. After 3 in a row they move out. Shorten their elevator waits or lower the price.`);
  h += moodBlock(o); const sold = c === 'condo' && o.occ;
  h += `<div class="sec"><span>Price</span><span style="color:var(--ink)">${sold ? 'Sold for ' + fmt(o.soldFor || priceOf(o)) : fmt(priceOf(o)) + priceUnit(o.type)}</span></div>`;
  if (sold) h += `<div class="sub">You can change this if the owners move out.</div>`; else h += `<div class="seg wide" role="group" aria-label="Price">${priceSeg(o.type, o.tier, 'data-p')}</div>${c === 'office' && o.occ ? '<div class="sub">New rent starts next Monday, but tenants react right away.</div>' : ''}`;
  h += `<div class="sec"><span>Business</span></div>${row('Earned so far', fmt(o.earned || 0))}${T.upkeep ? row('Upkeep', fmt(T.upkeep) + '/day') : ''}${row('Inside now', cap ? `${o.who.length} of ${cap}` : o.who.length)}`;
  if (o.people && o.people.length) h += `<div class="sec"><span>${{ office: 'Team', condo: 'Residents', hotel: 'Guests' }[c]}</span></div><div class="ppl">${o.people.map((p, i) => { const d = dotFor(p, o); return `<button data-pp="${i}">${avatar(p)}<span>${esc(p.name)}<small>${esc(d[1])}</small></span><i class="st" style="background:${d[0]}"></i></button>`; }).join('')}</div>`;
  else if (cap && !o.occ) h += note(`Waiting for ${who === 'guest' ? 'guests. Bookings arrive at 4 PM' : c === 'office' ? 'a tenant. A lower price fills rooms sooner' : 'a buyer. A lower price sells sooner'}.`, 1);
  return h + `<div class="btns">${btn('more', 'plus', 'Build another')}${btn('del', 'del', 'Remove', 'red')}</div>`;
}
function shaftHTML(o) {
  const S = SHAFTS[o.type], n = o.cars.length, floors = o.top - o.bot + 1; let wait = 0, ride = 0, worst = 0; for (const k in o.q) for (const l of [o.q[k].u, o.q[k].d]) for (const p of l) { wait++; worst = Math.max(worst, G.tick - p.qT); } for (const c of o.cars) ride += c.pass.length;
  let h = `<h3>${S.name}</h3><div class="sub">${flName(o.bot)} to ${flName(o.top)}, ${plural(floors, 'floor')}</div>`; if (o.type === 'express') h += note('Stops only at the ground, every 10th floor and its ends. People change to a regular elevator there.', 1); if (wait > n * S.cap || worst > 90) h += note(n < 8 ? 'Long queues. Another car would help.' : 'Long queues, and this shaft is full. Build a second one nearby.');
  return h + `<div class="sec"><span>Traffic</span></div>${row('Waiting now', wait)}${row('Longest wait', wait ? minutes(worst) : 'None')}${row('Riding now', `${ride} of ${n * S.cap}`)}${row('Upkeep', fmt(S.upkeep * n) + '/day')}
    <div class="sec"><span>Cars</span><span style="color:var(--ink)">${n} of 8</span></div><div class="btns" style="margin-top:0">${btn('car+', 'plus', 'Add car ' + fmt(S.car), 'pri gr', n >= 8 || G.money < S.car)}${btn('car-', 'minus', 'Remove', '', n <= 1)}</div>
    <div class="sec"><span>Reach</span><span>${fmt(S.perFloor)} a floor</span></div><div class="btns" style="margin-top:0">${btn('up', 'up', 'One up', 'gr')}${btn('down', 'down', 'One down', 'gr')}</div><div class="btns">${btn('del', 'del', 'Remove elevator', 'red')}</div>`;
}

// ---------- people ----------
const hexc = n => '#' + (n & 0xffffff).toString(16).padStart(6, '0');
function avatar(p, big) { // a small portrait in the same colors as the person in the tower
  const k = View.look(p), long = k.fl & 1, id = 'a' + Math.floor(k.seed * 1e7);
  const bg = ['#2f4a6b', '#5a3f63', '#3c5a4a', '#6b4a35', '#3a4660'][Math.floor(k.seed * 5)];
  return `<svg class="av${big ? ' lg' : ''}" viewBox="0 0 40 40" aria-hidden="true"><defs><clipPath id="${id}"><rect width="40" height="40"/></clipPath></defs><g clip-path="url(#${id})"><rect width="40" height="40" fill="${bg}"/>${long ? `<path d="M11 17a9 9 0 0 1 18 0v12H11z" fill="${hexc(k.hair)}"/>` : ''}<path d="M6 42c0-8 6-12 14-12s14 4 14 12z" fill="${hexc(k.top)}"/><path d="M16.5 23h7v7a3.5 3.5 0 0 1-7 0z" fill="${hexc(k.skin)}"/><path d="M16.5 25.5c2 2 5 2 7 0v1.7c-2 1.9-5 1.9-7 0z" fill="#000" opacity=".16"/><ellipse cx="20" cy="18.5" rx="6.9" ry="8.2" fill="${hexc(k.skin)}"/><path d="M12.7 18c-.6-7 3-10.5 7.3-10.5S28 11 27.3 18c-1-3.5-2-5-3.5-5.6-3 1.5-6 1.4-8.3.6-1.5 1-2.2 2.6-2.8 5z" fill="${hexc(k.hair)}"/><circle cx="17.3" cy="19.3" r=".95" fill="#241a16"/><circle cx="22.7" cy="19.3" r=".95" fill="#241a16"/><path d="M17.8 23c1.3 1 3.1 1 4.4 0" stroke="#5a2f28" stroke-width=".9" fill="none" stroke-linecap="round"/></g></svg>`;
}
const PLACE = id => { const o = G.objs[id]; return o ? `${esc(objName(o))} on ${flName(o.f)}` : 'a place that is gone'; };
function statusOf(p) {
  if (p.dead) return 'Has left the building'; const o = G.objs[p.at];
  switch (p.st) {
    case OUT: return p.kind === 'worker' ? 'Off work' : p.kind === 'visitor' ? 'Gone home' : 'Out in the city';
    case IN: return o && o.id === p.home ? { worker: 'At work', resident: 'At home', guest: 'In their room' }[p.kind] || 'Inside' : o ? { cafe: 'Having a bite at ', shop: 'Shopping at ', cinema: 'Watching a film at ', garden: 'Strolling in the ', parking: 'Parking at ' }[o.type] + PLACE(o.id) : 'Inside';
    case WALK: return p.dest ? 'Walking to ' + (p.dest === p.home ? (p.kind === 'worker' ? 'work' : 'their room') : PLACE(p.dest)) : 'Heading out';
    case WAIT: return `Waiting for an elevator on ${flName(p.f)}, ${minutes(G.tick - p.qT)} so far`;
    case RIDE: return 'Riding to ' + flName(p.qTo);
    case STAIRS: return 'Taking the stairs';
  }
  return '';
}
function moodOf(p) {
  const w = p.st === WAIT ? G.tick - p.qT : 0; if (w > 120) return ['Fuming about the wait', 15]; if (w > 60) return ['Losing patience', 38];
  const u = G.objs[p.home] || G.objs[p.dest] || G.objs[p.at] || G.objs[p.evU], r = u && u.ev != null ? rating(u) : 70; return [r >= 70 ? 'Happy' : r >= 40 ? 'Getting by' : 'Unhappy', r];
}
function personHTML(p) {
  const [m, r] = moodOf(p), home = G.objs[p.home], role = p.kind === 'visitor' ? 'Visiting ' + (G.objs[p.dest || p.at || p.evU] ? PLACE(p.dest || p.at || p.evU) : 'the tower') : { worker: 'Works at ', resident: 'Lives in the ', guest: 'Staying in the ' }[p.kind] + PLACE(p.home);
  const trip = !p.dead && (active.has(p) || p.st === WAIT || p.st === RIDE); let h = `<div class="who">${avatar(p, 1)}<div><h3>${esc(p.name)}</h3><div class="sub">${role}</div></div></div>${row('Now', statusOf(p))}${row('Mood', `<span style="color:${moodCol(r)};margin-right:7px">●</span>${m}`)}`;
  if (trip) h += row('This trip', `${minutes(G.tick - p.t0)}, ${minutes((p.waitT || 0) + (p.st === WAIT ? G.tick - p.qT : 0))} waiting`);
  if (home && home.people && home.people.length > 1) h += `<div class="sec"><span>${{ worker: 'Coworkers', resident: 'Lives with', guest: 'Traveling with' }[p.kind]}</span></div><div class="ppl">${home.people.map((q, i) => q === p ? '' : `<button data-pp="${i}">${avatar(q)}<span>${esc(q.name)}<small>${esc(dotFor(q, home)[1])}</small></span></button>`).join('')}</div>`;
  return h + `<div class="btns">${btn('follow', 'eye', follow === p ? 'Following' : 'Follow', follow === p ? 'pri gr' : 'gr', p.dead)}${home ? btn('home', 'pin', p.kind === 'worker' ? 'Workplace' : 'Room', 'gr') : ''}</div>`;
}

P.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return; const d = t.dataset, o = G.objs[selected]; panelBusy = false; Sound.play('tap');
  if (d.a === 'close') return closePanel();
  if (d.pp != null) { const src = selPerson ? G.objs[selPerson.home] : o; if (src && src.people[+d.pp]) selectPerson(src.people[+d.pp], true); return; }
  if (selPerson) { if (d.a === 'follow') { if (follow === selPerson) follow = null; else { const p = selPerson, q = View.personPos(p, 1); if (q) flyTo(q.x, q.y + 1.2, Math.max(cam.z, 46)); else showToast(`${p.name} is out right now. The view will follow when they return.`); follow = p; } } if (d.a === 'home') return selectObj(selPerson.home, true); return refreshPanel(true); }
  if (!o) return; if (d.p != null) { o.tier = +d.p; save(); return refreshPanel(true); }
  if (d.a === 'more') { const c = CATS.find(q => q && q.tools && q.tools.includes(o.type)), ty = o.type; lastTool[c.id] = ty; openCat = ''; return chooseCat(c.id); }
  if (d.a === 'del') return askRemove(o, () => closePanel());
  const S = SHAFTS[o.type]; if (!S) return;
  if (d.a === 'car+') { if (G.money < S.car) return showToast('Not enough money', 'bad'); spend(S.car); o.cars.push(newCar(o)); Sound.play('build'); }
  if (d.a === 'car-' && o.cars.length > 1) { let i = o.cars.findIndex(c => !c.pass.length); if (i < 0) i = o.cars.length - 1; const [c] = o.cars.splice(i, 1); for (const p of c.pass) { p.st = WALK; failTrip(p); } }
  if (d.a === 'up') extendShaft(o, 1); if (d.a === 'down') extendShaft(o, -1);
  save(); refreshPanel(true); updateHud();
});

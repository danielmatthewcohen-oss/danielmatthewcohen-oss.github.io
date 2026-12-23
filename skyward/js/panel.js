'use strict';
/* The side panel: one room, one elevator or one person. */
let selected = 0, selPerson = null, panelBusy = false;
const P = $('panel');
const typeName = t => t === 'stairs' ? 'Stairs' : t === 'escal' ? 'Escalator' : t === 'lobby' ? 'Lobby' : SHAFTS[t] ? SHAFTS[t].name : TYPES[t] ? TYPES[t].name : '';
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
  if (RATE_ADJ[o.tier]) bits.push(`${TIERS[o.tier]} price <b>${RATE_ADJ[o.tier] > 0 ? '+' : '−'}${Math.abs(RATE_ADJ[o.tier])}</b>`); if (noisePenalty(o)) bits.push(`Noise from neighbors <b>−${noisePenalty(o)}</b>`); if (G.trash) bits.push(`Trash piling up <b>−${Math.round(G.trash)}</b>`); if (o.pests) bits.push('Pests <b>−30</b>'); if (spaLift(o)) bits.push(`Pool & Spa <b>+${spaLift(o)}</b>`); if (cozyBelow(o) > 1) bits.push('Underground <b>+20% guests</b>'); if (T.picky) bits.push(`High standards <b>−${T.picky}</b>`);
  return `<div class="sec"><span>Happiness</span><span style="color:var(--ink)">${moodWord(r)}, ${Math.round(r)} of 100</span></div><div class="meter"><i style="width:${Math.max(2, r)}%;background:${moodCol(r)}"></i></div><div class="why">${bits.map(b => `<span class="tag">${b}</span>`).join('')}</div>`;
}
function dotFor(p, o) { return p.st === IN && p.at === o.id ? ['#5ddb9a', 'Here now'] : p.st === OUT ? ['#6d788a', 'Out'] : p.st === IN ? ['#6db3ff', 'At ' + placeName(p.at)] : ['#ffc046', p.st === WAIT ? 'Waiting for an elevator' : 'On the way']; }
const hourName = h => { h %= 24; return h === 0 ? 'midnight' : h === 12 ? 'noon' : `${h % 12} ${h < 12 ? 'AM' : 'PM'}`; };
const hoursOf = t => { const [a, b] = VENUE[t] ? VENUE[t].on : t === 'cafe' ? [8, 21] : [10, 20]; return `${hourName(a)} to ${hourName(b)}`; };
const SHOW_UI = { cinema: ['Now showing', 'New film', 'Blockbuster'], theatre: ['On stage', 'New play', 'Hit show'], club: ['On the decks', 'New DJ', 'Star DJ'] };
const freshWord = f => f > .75 ? 'Brand new' : f > .5 ? 'Still pulling people in' : f > .28 ? 'Getting old' : 'Everyone has seen it';
function troubleHTML(o) { // fire and damage come before anything else
  if (o.fire) return note(`On fire! ${G.tick - o.fire > 200 ? 'It is about to burn out.' : 'Guards are the first to respond.'} The city fire crew costs ${fmt(engineCost())} and takes about 25 minutes.`) + `<div class="btns">${btn('crew', 'flame', engine ? 'Fire crew on the way' : 'Call the fire crew', 'pri gr', engine || G.money < engineCost())}</div>`;
  if (o.hurt) return note(o.how === 'w' ? 'Under water after a burst pipe. It drains by itself in three days, or you can pump it out now.' : `Cracked by the earthquake, and closed until it is repaired.${o.occ ? ' The tenants wait four days, then leave.' : ''}`) + `<div class="btns">${btn('fix', 'fix', (o.how === 'w' ? 'Pump out for ' : 'Repair for ') + fmt(repairCost(o)), 'pri gr', G.money < repairCost(o))}</div>`;
  if (o.broke) return note('Badly burned. Nobody can use it until it is repaired.') + `<div class="btns">${btn('fix', 'fix', 'Repair for ' + fmt(repairCost(o)), 'pri gr', G.money < repairCost(o))}</div>`;
  return '';
}
function serviceHTML(o) { // staff rooms and the rest of the machinery
  const T = TYPES[o.type]; let h = `<h3>${T.name}</h3><div class="sub">${flName(o.f)}</div>` + troubleHTML(o);
  if (o.type === 'clean') { const L = catObjs('hotel'), w = L.filter(u => u.dirty && !u.occ).length, n = count('clean') * 70; h += `<div class="sec"><span>Hotel rooms</span></div>${row('Waiting to be cleaned', w)}${row('Rooms in the hotel', L.length)}${row('Your cleaners can handle', 'about ' + n)}`; if (L.length > n) h += note('More rooms than your cleaners can get to in a day. Add another Housekeeping.'); else if (!L.length) h += note('There are no hotel rooms to look after yet.', 1); }
  if (o.type === 'guard') h += `<div class="sec"><span>On watch</span></div>${row('Thieves caught', G.caught)}${G.calm || !G.often ? note('Fires and thieves are turned off for this tower, in the menu.', 1) : note('Guards reach a fire in time if they are close. In a tall tower, put an office every 15 floors or so.', 1)}`;
  if (o.type === 'recycle') { const cap = 1500 + 1800 * objsOf('recycle').filter(u => !shut(u)).length; h += `<div class="sec"><span>Trash</span></div>${row('People making trash', reach().toLocaleString())}${row('The tower can handle', cap.toLocaleString())}`; if (reach() > cap) h += note(`Trash is piling up and bothers everyone. Add another Recycling Center.`); }
  if (o.type === 'school') { const k = schoolKids(), n = SEATS * objsOf('school').filter(u => !shut(u)).length; h += `<div class="sec"><span>Pupils</span></div>${row('Here now', o.who.length)}${row('Schoolchildren in the tower', k)}${row('Places in your schools', n)}`; h += k > n * 1.15 ? note('Not enough places. Another School would help.') : accessible(o) ? note('School runs from 8 AM to 3 PM on weekdays. Families are happier, and homes sell for 10% more.', 1) : note('Nobody can get here from the lobby. Connect this floor with an elevator or stairs.'); }
  if (o.type === 'clinic') h += `<div class="sec"><span>Patients</span></div>${row('Here now', o.who.length)}${note('Tenants come by when they feel unwell, and leave a little happier.', 1)}`;
  if (o.type === 'metro') h += `<div class="sec"><span>Passengers</span></div>${row('Visitors yesterday', (G.hist.length ? G.hist[G.hist.length - 1][6] || 0 : 0).toLocaleString())}${accessible(o) ? note('About four in ten visitors arrive here instead of the lobby.', 1) : note('Nobody can get upstairs from here. Connect this floor to the lobby.')}`;
  if (o.type === 'dock') { const n = venues().length + count('cafe') + count('shop'), D = objsOf('dock').filter(u => !shut(u)).length; h += `<div class="sec"><span>Deliveries</span></div>${row('Businesses in the tower', n)}${row('Your docks can supply', D * 10)}${row('Extra on every sale', Math.round((stocked() - 1) * 100) + '%')}`; if (n > D * 10) h += note('More businesses than your docks can keep stocked. Add another Loading Dock.'); }
  if (o.type === 'data') { h += `<div class="sec"><span>Hosting</span></div>${row('Pays every Monday', fmt(hostPay(o.f)))}${row('Earned so far', fmt(o.earned || 0))}`; h += accessible(o) ? o.f > MINF ? note(`On B10 it would pay ${fmt(hostPay(MINF))}.`, 1) : note('As deep as it gets, and as cool.', 1) : note('Nobody can get here to service it, so it earns nothing. Connect this floor to the lobby.'); }
  if (o.type === 'power') { const up = fullUpkeep(); h += `<div class="sec"><span>Running costs</span></div>${row('Without the plant', fmt(up) + '/day')}${row('You pay', fmt(upkeep()) + '/day')}${row('Saved', fmt(saved(up)) + '/day')}`; if (up / 2 > 8000 * objsOf('power').filter(u => !shut(u)).length) h += note('Your tower is big enough for another plant.', 1); }
  if (T.upkeep) h += row('Upkeep', fmt(T.upkeep) + '/day'); if (o.people && o.people.length) h += `<div class="sec"><span>Team</span></div>` + peopleHTML(o);
  return h + `<div class="btns">${o.type === 'metro' ? '' : btn('more', 'plus', 'Build another')}${btn('del', 'del', 'Remove', 'red')}</div>`;
}
const ageOf = p => { if (!p.m) return ''; const a = p.m.a; return a < 1 ? 'baby' : a < 2 ? '1 year old' : String(Math.floor(a)); };
const peopleHTML = o => `<div class="ppl">${o.people.map((p, i) => { const d = dotFor(p, o); return `<button data-pp="${i}">${avatar(p)}<span>${esc(p.name)}${p.m ? ` <i class="age">${ageOf(p)}</i>` : ''}<small>${esc(d[1])}</small></span><i class="st" style="background:${d[0]}"></i></button>`; }).join('')}</div>`;
const PET_AT = { cat: ['asleep on the warmest chair', 'watching the pigeons'], dog: ['asleep in the hallway', 'waiting by the door'], rabbit: ['asleep under the sofa', 'eating something it shouldn\'t'], parrot: ['quiet, for once', 'repeating the elevator voice'], tortoise: ['asleep', 'on the way to the kitchen since Tuesday'] };
function famCard(u) { // who lives here, in a sentence or two
  const F = u.fam; if (!F || !u.occ) return ''; const kids = famKids(u), n = F.m.length, h = clock(), since = Math.max(0, today() - (F.d || 0)); if (n === 1 && !F.pet) return '';
  return `<div class="fam">${icon(kids ? 'family' : F.n ? 'home' : 'users')}<span><b>${esc(famName(u))}</b><small>${n > 1 ? `${n} people${kids ? `, ${plural(kids, 'child', 'children')}` : ''}. ` : ''}${since > 1 ? `Here for ${since} days` : 'Just moved in'}${F.pet ? `. The ${F.pet} is ${PET_AT[F.pet][h > 21 || h < 8 ? 0 : 1]}` : ''}.</small></span></div>${cramped(u) ? note('It is getting crowded here. They would love a bigger home, like a Family Home.', 1) : kids && !schooled() && G.stars >= 3 ? note(running('school') ? 'The school is full, so the children go across town.' : 'The children go to school across town. A School in the tower would save them the trip.', 1) : ''}`;
}
function roomHTML(o) {
  if (o.type === 'stairs' || o.type === 'escal') return `<h3>${typeName(o.type)}</h3><div class="sub">${flName(o.f)} to ${flName(o.f + 1)}</div><p class="sub">${o.type === 'escal' ? 'Quicker than stairs, and nobody minds taking it. Best between the busiest floors.' : 'Good for hops of one or two floors. Takes pressure off elevators.'}</p><div class="btns">${btn('del', 'del', 'Remove', 'red')}</div>`;
  if (TYPES[o.type].crew || ['clinic', 'recycle', 'metro', 'dock', 'data', 'power', 'school'].includes(o.type)) return serviceHTML(o);
  const T = TYPES[o.type]; if (o.type === 'lobby') return `<h3>${o.f ? 'Sky lobby' : 'Lobby'}</h3><div class="sub">${o.f ? flName(o.f) + '. Waiting for an elevator feels half as long here.' : 'Everyone arrives and leaves through here.'}</div>${row('Width', o.w + ' tiles')}<div class="btns">${btn('del', 'del', 'Remove', 'red')}</div>`;
  const c = catOf(o.type), cap = T.cap, who = { office: 'worker', condo: 'resident', hotel: 'guest' }[c]; let h = `<h3>${esc(objName(o))}</h3><div class="sub">${o.biz && objName(o) !== T.name ? T.name + ' on ' : ''}${flName(o.f)}${c === 'office' || c === 'condo' || c === 'hotel' ? ' · ' + (o.occ ? { office: 'leased', condo: 'sold', hotel: 'booked tonight' }[c] : { office: 'for lease', condo: 'for sale', hotel: 'vacant tonight' }[c]) : ''}</div>`;
  if (o.noAccess && G.tick - o.noAccess < TPH * 3) h += note('Nobody can get here from the lobby. Connect this floor with an elevator or stairs.');
  if (o.strikes) h += note(`Unhappy for ${plural(o.strikes, 'day')}. After 3 in a row they move out. Shorten their elevator waits or lower the price.`);
  h += troubleHTML(o); if (o.pests) h += note('Pests! This room needs a deep clean before anyone can stay.'); else if (o.dirty && !o.occ) h += note(count('clean') ? 'Waiting for a cleaner. Nobody can book it until then.' : 'Needs cleaning. An outside firm comes at 2 PM and does 12 rooms a day. Housekeeping would keep up.', o.dirty < 2);
  h += moodBlock(o); if (o.show) { const S = SHOW_UI[o.type], C = SHOWS[o.type].cost, f = o.show.f; h += `<div class="sec"><span>${S[0]}</span><span style="color:var(--ink)">${freshWord(f)}</span></div><b class="show">${o.show.big ? icon('crown') : ''}${esc(o.show.t)}</b><div class="meter"><i style="width:${Math.round(f * 100)}%;background:var(--gold)"></i></div><div class="btns" style="margin-top:8px">${btn('show', 'mask', `${S[1]}, ${fmt(C[0])}`, 'gr', G.money < C[0])}${btn('show+', 'crown', `${S[2]}, ${fmt(C[1])}`, 'gr', G.money < C[1])}</div>`; }
  if (o.type === 'ballroom') h += `<div class="sec"><span>Today</span></div>${o.book ? row(esc(o.book), o.party.slice().sort((a, b) => a - b).map(hourName).join(' and ')) : '<div class="sub">Nothing booked. A famous tower gets more bookings.</div>'}`;
  if (o.type === 'arena') { const t = town().team, f = FIXTURES[seasonDay(today())]; h += `<div class="sec"><span>The ${t.n}</span><span style="color:var(--ink)">${t.w}–${t.l} this season</span></div>${row('Today', homeGame(today()) ? `${PLAY[f]} game, 7 PM` : 'Open for skating')}${row('Cups won here', G.cups.filter(q => q.k === 'cup').length)}`; }
  if (o.type === 'forum') h += `<div class="sec"><span>Tonight</span></div>${row(debateOn(today()) ? 'The big debate' : today() % 2 ? 'A public talk' : 'Nothing planned', debateOn(today()) || today() % 2 ? '7 PM' : 'back tomorrow')}`;
  h += famCard(o); const sold = c === 'condo' && o.occ;
  h += `<div class="sec"><span>Price</span><span style="color:var(--ink)">${sold ? 'Sold for ' + fmt(o.soldFor || priceOf(o)) : fmt(priceOf(o)) + priceUnit(o.type)}</span></div>`;
  if (sold) h += `<div class="sub">You can change this if the owners move out.</div>`; else h += `<div class="seg wide" role="group" aria-label="Price">${priceSeg(o.type, o.tier, 'data-p')}</div>${c === 'office' && o.occ ? '<div class="sub">New rent starts next Monday, but tenants react right away.</div>' : ''}`;
  h += `<div class="sec"><span>Business</span></div>${isFun(o.type) ? row('Open', o.type === 'ballroom' ? 'For parties' : hoursOf(o.type)) + row('Guests yesterday', (o.last || 0).toLocaleString()) + row('Today so far', (o.seen || 0).toLocaleString()) : ''}${row('Earned so far', fmt(o.earned || o.soldFor || 0))}${T.upkeep ? row('Upkeep', fmt(T.upkeep) + '/day') : ''}${row('Inside now', cap ? `${o.who.length} of ${cap}` : o.who.length)}`;
  if (o.people && o.people.length) h += `<div class="sec"><span>${{ office: 'Team', condo: 'Residents', hotel: 'Guests' }[c]}</span></div>` + peopleHTML(o);
  else if (cap && !o.occ) h += note(`Waiting for ${who === 'guest' ? 'guests. Bookings arrive at 4 PM' : c === 'office' ? 'a tenant. A lower price fills rooms sooner' : 'a buyer. A lower price sells sooner'}.`, 1);
  if (LOUD[o.type]) h += note('Loud. Homes and hotel rooms beside, above or below it lose some sleep.', 1);
  return h + `<div class="btns">${btn('more', 'plus', 'Build another')}${btn('del', 'del', 'Remove', 'red')}</div>`;
}
let stopsOpen = false;
function shaftHTML(o) {
  const S = SHAFTS[o.type], n = o.cars.length, floors = o.top - o.bot + 1; let wait = 0, ride = 0, worst = 0; for (const k in o.q) for (const l of [o.q[k].u, o.q[k].d]) for (const p of l) { wait++; worst = Math.max(worst, G.tick - p.qT); } for (const c of o.cars) ride += c.pass.length;
  let h = `<h3>${S.name}</h3><div class="sub">${flName(o.bot)} to ${flName(o.top)}, ${plural(floors, 'floor')}</div>`; if (o.type === 'express') h += note('Stops only at the ground, every 10th floor and its ends. People change to a regular elevator there.', 1); if (o.type === 'service') h += note('For cleaners and guards only.', 1); if (wait > n * capOf(o) || worst > 90) h += note(n < 8 ? 'Long queues. Another car would help.' : G.stars >= 5 && !o.fast ? 'Long queues, and this shaft is full. Modernize it, or build a second one nearby.' : 'Long queues, and this shaft is full. Build a second one nearby.');
  return h + `<div class="sec"><span>Traffic</span></div>${row('Waiting now', wait)}${row('Longest wait', wait ? minutes(worst) : 'None')}${row('Riding now', `${ride} of ${n * capOf(o)}`)}${row('Upkeep', fmt(S.upkeep * n) + '/day')}
    ${G.stars >= 5 && o.type !== 'service' ? `<div class="sec"><span>Speed</span></div>${o.fast ? '<div class="sub">Modernized. Quicker motors, and room for half as many again in every car.</div>' : `<div class="btns" style="margin-top:0">${btn('fast', 'bolt', 'Modernize for ' + fmt(fastCost(o)), 'gr', G.money < fastCost(o))}</div><div class="sub">Quicker motors and roomier cars.</div>`}` : ''}
    <div class="sec"><span>Cars</span><span style="color:var(--ink)">${n} of 8</span></div><div class="btns" style="margin-top:0">${btn('car+', 'plus', 'Add car ' + fmt(S.car), 'pri gr', n >= 8 || G.money < S.car)}${btn('car-', 'minus', 'Remove', '', n <= 1)}</div>
    <div class="sec"><span>When nobody is waiting</span></div><div class="seg wide" role="group" aria-label="Where empty cars go">${[[0, 'Stay put'], [-1, 'Go down'], [1, 'Go up']].map(([v, t]) => `<button data-rest="${v}" class="${(o.rest || 0) === v ? 'on' : ''}" aria-pressed="${(o.rest || 0) === v}"><b>${t}</b></button>`).join('')}</div>
    <div class="sec"><span>Stops</span><span>${o.skip && o.skip.length ? plural(o.skip.length, 'floor') + ' skipped' : 'every floor' + (o.type === 'express' ? ' it can' : '')}</span></div>${stopsOpen ? `<div class="stops">${Array.from({ length: floors }, (_, i) => o.top - i).filter(f => o.type !== 'express' || f === o.bot || f === o.top || f % 10 === 0).map(f => { const on = !(o.skip || []).includes(f); return `<button data-stop="${f}" class="${on ? 'on' : ''}" aria-pressed="${on}">${f === 0 ? 'G' : f < 0 ? 'B' + -f : f}</button>`; }).join('')}</div>` : ''}<div class="btns" style="margin-top:8px">${btn('stops', 'lift', stopsOpen ? 'Done' : 'Choose floors', 'gr')}</div>
    <div class="sec"><span>Reach</span><span>${fmt(S.perFloor)} a floor</span></div><div class="btns" style="margin-top:0">${btn('up', 'up', 'One up', 'gr')}${btn('down', 'down', 'One down', 'gr')}</div><div class="btns">${btn('del', 'del', 'Remove elevator', 'red')}</div>`;
}

// ---------- people ----------
const hexc = n => '#' + (n & 0xffffff).toString(16).padStart(6, '0');
function avatar(p, big) { // a small portrait in the same colors as the person in the tower
  const k = View.look(p), long = k.fl & 1, id = 'a' + Math.floor(k.seed * 1e7);
  const bg = ['#2f4a6b', '#5a3f63', '#3c5a4a', '#6b4a35', '#3a4660'][Math.floor(k.seed * 5)];
  return `<svg class="av${big ? ' lg' : ''}" viewBox="0 0 40 40" aria-hidden="true"><defs><clipPath id="${id}"><rect width="40" height="40"/></clipPath></defs><g clip-path="url(#${id})"><rect width="40" height="40" fill="${bg}"/>${long ? `<path d="M11 17a9 9 0 0 1 18 0v12H11z" fill="${hexc(k.hair)}"/>` : ''}<path d="M6 42c0-8 6-12 14-12s14 4 14 12z" fill="${hexc(k.top)}"/><path d="M16.5 23h7v7a3.5 3.5 0 0 1-7 0z" fill="${hexc(k.skin)}"/><path d="M16.5 25.5c2 2 5 2 7 0v1.7c-2 1.9-5 1.9-7 0z" fill="#000" opacity=".16"/><ellipse cx="20" cy="18.5" rx="6.9" ry="8.2" fill="${hexc(k.skin)}"/><path d="M12.7 18c-.6-7 3-10.5 7.3-10.5S28 11 27.3 18c-1-3.5-2-5-3.5-5.6-3 1.5-6 1.4-8.3.6-1.5 1-2.2 2.6-2.8 5z" fill="${hexc(k.hair)}"/><circle cx="17.3" cy="19.3" r=".95" fill="#241a16"/><circle cx="22.7" cy="19.3" r=".95" fill="#241a16"/><path d="M17.8 23c1.3 1 3.1 1 4.4 0" stroke="#5a2f28" stroke-width=".9" fill="none" stroke-linecap="round"/></g></svg>`;
}
const PLACE = id => { const o = G.objs[id]; return o ? `${o.biz && objName(o) === o.biz ? esc(o.biz) : 'the ' + (o.type === 'hq' ? 'HQ' : typeName(o.type).toLowerCase())} on ${flName(o.f)}` : 'a place that is gone'; };
const DOING = { cafe: 'Having a bite at ', restaurant: 'Eating at ', shop: 'Shopping at ', cinema: 'Watching a film at ', theatre: 'Watching the show at ', garden: 'Strolling in ', parking: 'Parking at ', arcade: 'Playing games at ', bowling: 'Bowling at ', club: 'Dancing at ', ballroom: 'Celebrating at ', foodhall: 'Eating at ', spa: 'Swimming at ', aquarium: 'Watching the fish at ', observatory: 'Stargazing at ', clinic: 'Getting checked at ', school: 'In class at ', arena: 'Cheering at ', forum: 'Listening to a talk at ' };
const STAFF_WORD = { cleaner: 'Cleaner', guard: 'Guard' };
function statusOf(p) {
  if (p.dead) return 'Has left the building'; const o = G.objs[p.at];
  if (p.kind === 'thief') return p.st === OUT ? 'Gone' : p.loot && p.dest === 0 ? 'Slipping out with something' : 'Looking around, a little nervously';
  if (isCrew(p) && (p.st === IN || p.st === WALK)) { const c = p.kind === 'cleaner', u = G.objs[p.st === IN ? p.at : p.dest]; return !u || u.id === p.home ? (p.st === IN ? c ? 'Ready for the next room' : 'Watching the cameras' : 'Heading back') : p.st === IN ? (c ? 'Cleaning ' : u.fire ? 'Fighting the fire at ' : 'Checking ') + PLACE(u.id) : (c ? 'On the way to clean ' : 'Running to ') + PLACE(u.id); }
  switch (p.st) {
    case OUT: return p.m && minor(p.m) && dow() < 5 && clock() >= 8 && clock() < 16 ? 'At school across town' : p.kind === 'worker' ? 'Off work' : p.kind === 'visitor' ? 'Gone home' : 'Out in the city';
    case IN: return o && o.id === p.home ? { worker: 'At work', resident: 'At home', guest: 'In their room' }[p.kind] || 'Inside' : o ? (DOING[o.type] || 'At ') + PLACE(o.id) : 'Inside';
    case WALK: return p.dest ? 'Walking to ' + (p.dest === p.home ? (p.kind === 'worker' ? 'work' : 'their room') : PLACE(p.dest)) : 'Heading out';
    case WAIT: return `Waiting for an elevator on ${flName(p.f)}, ${minutes(G.tick - p.qT)} so far`;
    case RIDE: return 'Riding to ' + flName(p.qTo);
    case STAIRS: return p.climb === 2 ? 'Taking the escalator' : 'Taking the stairs';
  }
  return '';
}
function moodOf(p) {
  const w = p.st === WAIT ? G.tick - p.qT : 0; if (w > 120) return ['Fuming about the wait', 15]; if (w > 60) return ['Losing patience', 38];
  const u = G.objs[p.home] || G.objs[p.dest] || G.objs[p.at] || G.objs[p.evU], r = u && u.ev != null ? rating(u) : 70; return [r >= 70 ? 'Happy' : r >= 40 ? 'Getting by' : 'Unhappy', r];
}
function personHTML(p) {
  const [m, r] = moodOf(p), home = G.objs[p.home], role = p.vip ? `VIP, ${p.vip}. Show them a good time and the whole city hears about it` : p.kind === 'thief' ? 'Nobody seems to know them' : STAFF_WORD[p.kind] ? `${STAFF_WORD[p.kind]}, based in ${PLACE(p.home)}` : p.kind === 'visitor' ? 'Visiting ' + (G.objs[p.dest || p.at || p.evU] ? PLACE(p.dest || p.at || p.evU) : 'the tower') : { worker: 'Works at ', resident: `${p.m && p.m.a < 1 ? 'Baby, lives' : p.m ? `Age ${Math.floor(p.m.a)}, lives` : 'Lives'} in `, guest: 'Staying in ' }[p.kind] + PLACE(p.home);
  const trip = !p.dead && (active.has(p) || p.st === WAIT || p.st === RIDE); let h = `<div class="who">${avatar(p, 1)}<div><h3>${esc(p.name)}</h3><div class="sub">${role}</div></div></div>${row('Now', statusOf(p))}${isCrew(p) || p.kind === 'thief' ? '' : row('Mood', `<span style="color:${moodCol(r)};margin-right:7px">●</span>${m}`)}`; if (p.vip) h += row('Places seen', p.vs.length + ' of 4');
  if (trip) h += row('This trip', `${minutes(G.tick - p.t0)}, ${minutes((p.waitT || 0) + (p.st === WAIT ? G.tick - p.qT : 0))} waiting`);
  if (home && home.people && home.people.length > 1) h += `<div class="sec"><span>${{ resident: 'Lives with', guest: 'Traveling with' }[p.kind] || 'Coworkers'}</span></div><div class="ppl">${home.people.map((q, i) => q === p ? '' : `<button data-pp="${i}">${avatar(q)}<span>${esc(q.name)}${q.m ? ` <i class="age">${ageOf(q)}</i>` : ''}<small>${esc(dotFor(q, home)[1])}</small></span></button>`).join('')}</div>`;
  return h + `<div class="btns">${btn('follow', 'eye', follow === p ? 'Following' : 'Follow', follow === p ? 'pri gr' : 'gr', p.dead)}${home ? btn('home', 'pin', p.kind === 'worker' || isCrew(p) ? 'Workplace' : 'Room', 'gr') : ''}</div>`;
}

P.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return; const d = t.dataset, o = G.objs[selected]; panelBusy = false; Sound.play('tap');
  if (d.a === 'close') return closePanel();
  if (d.pp != null) { const src = selPerson ? G.objs[selPerson.home] : o; if (src && src.people[+d.pp]) selectPerson(src.people[+d.pp], true); return; }
  if (selPerson) { if (d.a === 'follow') { if (follow === selPerson) follow = null; else { const p = selPerson, q = View.personPos(p, 1); if (q) flyTo(q.x, q.y + 1.2, Math.max(cam.z, 46)); else showToast(`${p.name} is out right now. The view will follow when they return.`); follow = p; } } if (d.a === 'home') return selectObj(selPerson.home, true); return refreshPanel(true); }
  if (!o) return; if (d.p != null) { o.tier = +d.p; save(); return refreshPanel(true); }
  if (d.a === 'more') { const c = CATS.find(q => q && q.tools && q.tools.includes(o.type)), ty = o.type; lastTool[c.id] = ty; openCat = ''; return chooseCat(c.id); }
  if (d.a === 'del') return askRemove(o, () => closePanel());
  if (d.a === 'crew') { callEngine(); save(); updateHud(); return refreshPanel(true); }
  if (d.a === 'fix') { if (repair(o)) { Sound.play('build'); save(); updateHud(); } return refreshPanel(true); }
  if (d.a === 'show' || d.a === 'show+') { if (newShow(o, d.a === 'show+')) { Sound.play('ooh'); showToast(`${o.show.t} opens at ${objName(o)}`); save(); updateHud(); } return refreshPanel(true); }
  const S = SHAFTS[o.type]; if (!S) return;
  if (d.rest != null) { o.rest = +d.rest; save(); return refreshPanel(true); } if (d.stop != null) { if (toggleStop(o, +d.stop)) save(); return refreshPanel(true); }
  if (d.a === 'stops') { stopsOpen = !stopsOpen; return refreshPanel(true); }
  if (d.a === 'car+') { if (G.money < S.car) return showToast('Not enough money', 'bad'); spend(S.car); o.cars.push(newCar(o)); Sound.play('build'); }
  if (d.a === 'car-' && o.cars.length > 1) { let i = o.cars.findIndex(c => !c.pass.length); if (i < 0) i = o.cars.length - 1; const [c] = o.cars.splice(i, 1); for (const p of c.pass) { p.st = WALK; failTrip(p); } }
  if (d.a === 'fast' && modernize(o)) Sound.play('build');
  if (d.a === 'up') extendShaft(o, 1); if (d.a === 'down') extendShaft(o, -1);
  save(); refreshPanel(true); updateHud();
});

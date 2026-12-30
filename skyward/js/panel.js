'use strict';
/* The column on the right (a sheet at the bottom on upright screens): a desk page, one room, one elevator or one person.
   The desk pages themselves are in reports.js. */
let selected = 0, selPerson = null, panelBusy = false;
let desk = '';          // the page that is open, '' when the column shows a room or a person
let trail = [];         // where the Back arrow leads, newest last
let inside = false;     // true while a tap inside the column is being handled
const P = $('panel');
const typeName = t => t === 'stairs' ? 'Stairs' : t === 'escal' ? 'Escalator' : t === 'lobby' ? 'Lobby' : SHAFTS[t] ? SHAFTS[t].name : TYPES[t] ? TYPES[t].name : '';
const objName = o => o.type === 'relic' && relicOf(o) ? RELICS[relicOf(o).k].name : o.biz && (catOf(o.type) !== 'office' || o.occ) ? o.biz : typeName(o.type);
const placeName = id => { const o = G.objs[id]; return o ? `${objName(o)}, ${flName(o.f != null ? o.f : o.bot)}` : 'a room that is gone'; };
const row = (k, v) => `<div class="row"><span>${k}</span><b>${v}</b></div>`;
const btn = (a, ic, text, cls = '', dis = false) => `<button class="btn ${cls}" data-a="${a}" ${dis ? 'disabled' : ''}>${ic ? icon(ic) : ''}${text}</button>`;
const note = (text, info) => `<div class="note${info ? ' info' : ''}">${icon(info ? 'info' : 'warn')}<span>${text}</span></div>`;
const minutes = t => Math.max(0, Math.round(t / 6)) + ' min';

// ---------- the frame ----------
const phone = () => innerWidth <= 560 && innerHeight > 520, sheet = () => innerWidth <= 900 && innerHeight > 520; // upright screens
const panelOpen = () => !P.classList.contains('hidden');
const pageCovers = () => !!desk && panelOpen() && phone(); // a page fills a phone, so nothing of the tower can be seen
function here() { return !panelOpen() ? null : desk ? { desk, q: findText, y: P.scrollTop } : selPerson ? { p: selPerson, y: P.scrollTop } : selected ? { id: selected, y: P.scrollTop } : null; }
function stepIn() { const h = (desk || inside) && here(); if (h) { trail.push(h); if (trail.length > 24) trail.shift(); } } // called before the column shows something else
function goBack() {
  const h = trail.pop(); if (!h) return closePanel(); const was = trail, keep = inside; trail = []; inside = false; desk = '';
  if (h.desk) { if (h.desk === 'find') findText = h.q; openDesk(h.desk); } else if (h.p && !h.p.dead) selectPerson(h.p); else if (h.id && G.objs[h.id]) selectObj(h.id); else { trail = was; inside = keep; return goBack(); }
  trail = was; inside = keep; frameMarks(); P.scrollTop = h.y;
}
function frameMarks() { P.classList.toggle('has-back', trail.length > 0); P.classList.toggle('page', !!desk); document.body.classList.toggle('page-open', !!desk && panelOpen()); }
function showFrame(html) {
  const was = panelOpen(); P.innerHTML = html; P.classList.remove('hidden'); document.body.classList.add('panel-open'); if (!was) { P.classList.remove('tall'); P.style.animation = 'none'; void P.offsetWidth; P.style.animation = ''; } P.scrollTop = 0; frameMarks();
}
function openPanel(hero) { // the picture on top stays put while the details refresh
  if (P.classList.contains('page')) P.classList.remove('tall'); // from a full-height page to a room: leave space to see it
  desk = ''; showFrame(`<div class="stick"><div class="grab" aria-hidden="true"></div><button class="x back" data-a="back" aria-label="Back">${icon('left')}</button><button class="x" data-a="close" aria-label="Close">${icon('x')}</button></div>${hero ? `<div class="hero" data-pic="${hero}"></div>` : ''}<div id="pBody"></div>`);
  P.classList.toggle('bare', !hero); const pic = P.querySelector('.hero'); if (pic && !sheet()) fillPic(pic); refreshPanel(true);
}
function closePanel() { trail = []; if (P.classList.contains('hidden') && !selected && !selPerson) return; P.classList.add('hidden'); desk = ''; P.classList.remove('tall'); document.body.classList.remove('panel-open', 'page-open'); selected = 0; selPerson = null; follow = null; View.highlight = 0; }

// ---------- keeping what you tapped in view ----------
function viewShift() { // how far the middle of the free part of the screen is from the middle of the screen, in pixels
  if (!panelOpen() || document.body.classList.contains('shoot')) return [0, 0];
  return sheet() ? [0, ($('hud').getBoundingClientRect().bottom + P.offsetTop - innerHeight) / 2] : [(P.offsetLeft - 12 - innerWidth) / 2, 0];
}
function clearView(o) { // slides the view over if the column would sit on top of this room
  const [sx, sy] = viewShift(); if (!sx && !sy) return; const px = innerWidth / 2 + (o.x + o.w - cam.x) * cam.z;
  if (sheet()) {
    const want = cam.y - sy / cam.z, y = o.top != null ? clamp(want, o.bot * 3 + 1.5, o.top * 3 + 1.5) : o.f * 3 + 1.5 * hOf(o), py = innerHeight / 2 + (cam.y - y) * cam.z; if (py < P.offsetTop - 34 && py > $('hud').getBoundingClientRect().bottom + 24) return;
    const z = Math.max(cam.z, Math.min(40, -sy / Math.max(1, y - MINF * 3 + 2))); flyTo(z > cam.z * 1.05 ? o.x + o.w / 2 : cam.x, y + sy / z, z, 420); // deep rooms need a closer look, because the view can't go below the bedrock
  } else if (px > P.offsetLeft - 16) flyTo(cam.x + (px - P.offsetLeft + 60) / cam.z, cam.y, cam.z, 420);
}
function selectObj(id, go) {
  const o = G.objs[id]; if (!o) return closePanel(); if (id !== selected) stepIn(); selPerson = null; follow = null; selected = id; View.highlight = id; openPanel(o.type); if (!go) return clearView(o);
  const [sx, sy] = viewShift(), z = o.top != null ? Math.min(cam.z, (innerHeight * .6 + sy) / ((o.top - o.bot + 1) * 3)) : Math.max(cam.z, 34); flyTo(o.x + o.w / 2 - sx / z, (o.top != null ? (o.bot + o.top + 1) / 2 : o.f + hOf(o) / 2) * 3 + sy / z, z);
}
function selectPerson(p, go) {
  if (p !== selPerson) stepIn(); selected = 0; View.highlight = 0; selPerson = p; follow = null; openPanel(''); if (!go) return; const q = View.personPos(p, 1), [sx, sy] = viewShift(), z = Math.max(cam.z, 52);
  if (q) flyTo(q.x - sx / z, q.y + 1.2 + sy / z, z); follow = p; refreshPanel(true);
}
addEventListener('resize', () => { const h = !sheet() && P.querySelector('.hero'); if (h && !h.firstChild) fillPic(h); });
function refreshPanel(force) {
  if (P.classList.contains('hidden') || (panelBusy && !force)) return; // never swap a button out from under a finger
  if (desk) return refreshDesk(force); fixes = []; if (selPerson) return setHTML($('pBody'), personHTML(selPerson));
  const o = G.objs[selected]; if (!o) return trail.length ? goBack() : closePanel();
  setHTML($('pBody'), SHAFTS[o.type] ? shaftHTML(o) : roomHTML(o));
}
P.addEventListener('pointerdown', () => { panelBusy = true; }); for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, () => { setTimeout(() => { panelBusy = false; }, 60); });
{ // the sheet: pull the handle up for more, down for less, and once more to put it away
  let y0 = null; P.addEventListener('pointerdown', e => { if (e.target.closest('.grab')) { y0 = e.clientY; P.setPointerCapture(e.pointerId); } });
  P.addEventListener('pointerup', e => { if (y0 == null) return; const d = e.clientY - y0, up = P.classList.contains('tall'); y0 = null; if (d < -12 || (Math.abs(d) <= 12 && !up)) P.classList.add('tall'); else if (up) P.classList.remove('tall'); else if (d > 12) closePanel(); }); P.addEventListener('pointercancel', () => { y0 = null; });
}

// ---------- what is wrong, and what helps ----------
let fixes = []; // the offers on screen, by number
const short = x => x.cost > G.money && !['repair', 'shows', 'fit'].includes(x.do); // repairs and shows go as far as the money does
const fixBtn = (x, cls = '') => { if (!x) return ''; fixes.push(x); return `<button class="btn ${cls}" data-fix="${fixes.length - 1}"${short(x) ? ' disabled' : ''}>${esc(x.label)}${x.cost ? `, ${fmt(x.cost)}` : ''}</button>`; };
function useFix(i) { // true when it was done
  const x = fixes[i]; if (!x || typeof doFix !== 'function') return false; const building = tool, ok = doFix(x); if (!ok) { if (!(x.cost > G.money) && x.do !== 'tool') showToast('That is not possible right now', 'bad'); return false; }
  if (tool === building) { Sound.play('build'); save(); } updateHud(); return true;
}
function moodBlock(o) {
  const r = rating(o), T = TYPES[o.type], up = [], down = [], why = typeof roomWhy === 'function' ? roomWhy(o) : null; if (RATE_ADJ[o.tier] > 0) up.push(`${TIERS[o.tier]} price <b>+${RATE_ADJ[o.tier]}</b>`); if (spaLift(o)) up.push(`Pool & Spa <b>+${spaLift(o)}</b>`); if (liftMood(o)) up.push(`Upgrades <b>+${liftMood(o)}</b>`); if (relicMood(o)) up.push(`${RELICS[isCat(o, 'hotel') ? 'spring' : 'bones'].name} <b>+${relicMood(o)}</b>`);
  if (!why) { if (o.ev < 90) down.push([100 - o.ev, 'Getting around']); if (RATE_ADJ[o.tier] < 0) down.push([-RATE_ADJ[o.tier], `${TIERS[o.tier]} price`]); if (noisePenalty(o)) down.push([noisePenalty(o), 'Noise from neighbors']); if (G.trash) down.push([G.trash, 'Trash piling up']); if (o.pests) down.push([30, 'Pests']); if (T.picky) down.push([T.picky, 'High standards']); down.sort((a, b) => b[0] - a[0]); }
  const line = (n, t, f) => `<div class="rs"><i>−${Math.round(n)}</i><span>${t}</span>${f ? `<div>${f}</div>` : ''}</div>`, L = why ? why.map((w, i) => line(w.lost, esc(w.text), (w.fix ? fixBtn(w.fix, i ? '' : 'pri') : '') + (w.id && w.id !== o.id && G.objs[w.id] ? `<button class="btn" data-go="${w.id}">Show me</button>` : ''))) : down.map(([n, t]) => line(n, t));
  return `<div class="sec"><span>Happiness</span><span class="ink">${moodWord(r)}, ${Math.round(r)} of 100</span></div><div class="meter"><i style="width:${Math.max(2, r)}%;background:${moodCol(r)}"></i></div>${o.tb && r < 70 ? '<div class="sub good">Getting better: their latest trips were quick.</div>' : ''}${L.join('')}${up.length ? `<div class="why">${up.map(b => `<span class="tag">${b}</span>`).join('')}</div>` : ''}`;
}
function dotFor(p, o) { return p.st === IN && p.at === o.id ? ['#5ddb9a', 'Here now'] : p.st === OUT ? ['#6d788a', 'Out'] : p.st === IN ? ['#6db3ff', 'At ' + placeName(p.at)] : ['#ffc046', p.st === WAIT ? 'Waiting for an elevator' : 'On the way']; }
const hourName = h => { h %= 24; return h === 0 ? 'midnight' : h === 12 ? 'noon' : `${h % 12} ${h < 12 ? 'AM' : 'PM'}`; };
const hoursOf = t => { const [a, b] = VENUE[t] ? VENUE[t].on : t === 'cafe' ? [8, 21] : [10, 20]; return `${hourName(a)} to ${hourName(b)}`; };
const SHOW_UI = { cinema: ['Now showing', 'New film', 'Blockbuster'], theatre: ['On stage', 'New play', 'Hit show'], club: ['On the decks', 'New DJ', 'Star DJ'] };
const freshWord = f => f > .75 ? 'Brand new' : f > .5 ? 'Still pulling people in' : f > .28 ? 'Getting old' : 'Everyone has seen it';
function troubleHTML(o) { // fire and damage come before anything else
  if (o.fire) return note(`On fire! ${G.tick - o.fire > 200 ? 'It is about to burn out.' : 'Guards are the first to respond.'} The city fire crew costs ${fmt(engineCost())} and takes about 25 minutes.`) + `<div class="btns">${btn('crew', 'flame', engine ? 'Fire crew on the way' : 'Call the fire crew', 'pri gr', engine || G.money < engineCost())}</div>`;
  if (wrecked(o) && o.fix) return note(atWork(o) ? `A repair crew is at work here. Done at about ${clockAt(o.fix)}${o.fix > dayStart() + TPD ? ' tomorrow' : ''}.` : `Paid for, and waiting for a free crew. ${plural(crewsOf(), 'crew')} at a time can work in the tower.`, 1) + (atWork(o) ? `<div class="meter"><i style="width:${Math.round(clamp((G.tick - o.fx) / (o.fix - o.fx), 0, 1) * 100)}%;background:#ffd640"></i></div>` : '');
  if (o.jam) return note('Jammed by the earthquake. Nobody can ride it until it is repaired.') + `<div class="btns">${btn('fix', 'fix', 'Repair for ' + fmt(repairCost(o)), 'pri gr', G.money < repairCost(o))}</div>`;
  if (o.hurt) return note(o.how === 'w' ? 'Under water after a burst pipe. It drains by itself in three days, or you can pump it out now.' : `Cracked by the earthquake, and closed until it is repaired.${o.occ ? ' The tenants wait four days, then leave.' : ''}`) + `<div class="btns">${btn('fix', 'fix', (o.how === 'w' ? 'Pump out for ' : 'Repair for ') + fmt(repairCost(o)), 'pri gr', G.money < repairCost(o))}</div>`;
  if (o.broke) return note('Badly burned. Nobody can use it until it is repaired.') + `<div class="btns">${btn('fix', 'fix', 'Repair for ' + fmt(repairCost(o)), 'pri gr', G.money < repairCost(o))}</div>`;
  return '';
}
function serviceHTML(o) { // staff rooms and the rest of the machinery
  const T = TYPES[o.type]; let h = `<h3>${T.name}</h3><div class="sub">${flName(o.f)}</div>` + troubleHTML(o);
  if (o.type === 'clean') { const L = catObjs('hotel'), w = L.filter(u => u.dirty && !u.occ).length, n = count('clean') * 70; h += `<div class="sec"><span>Hotel rooms</span></div>${row('Waiting to be cleaned', w)}${row('Rooms in the hotel', L.length)}${row('Your cleaners can handle', 'about ' + n)}`; if (L.length > n) h += note('More rooms than your cleaners can get to in a day. Add another Housekeeping.'); else if (!L.length) h += note('There are no hotel rooms to look after yet.', 1); }
  if (o.type === 'guard') h += `<div class="sec"><span>On watch</span></div>${row('Thieves caught', G.caught)}${G.calm || !G.often ? note('Fires and thieves are turned off for this tower, in the menu.', 1) : note('Guards reach a fire in time if they are close. In a tall tower, put an office every 15 floors or so.', 1)}`;
  if (o.type === 'recycle') { const cap = trashRoom(); h += `<div class="sec"><span>Trash</span></div>${row('People making trash', reach().toLocaleString())}${row('The tower can handle', cap.toLocaleString())}`; if (reach() > cap) h += note(`Trash is piling up and bothers everyone. Add another Recycling Center.`); }
  if (o.type === 'school') { const k = schoolKids(), n = SEATS * objsOf('school').filter(u => !shut(u)).length; h += `<div class="sec"><span>Pupils</span></div>${row('Here now', o.who.length)}${row('Schoolchildren in the tower', k)}${row('Places in your schools', n)}`; h += k > n * 1.15 ? note('Not enough places. Another School would help.') : accessible(o) ? note('School runs from 8 AM to 3 PM on weekdays. Families are happier, and homes sell for 10% more.', 1) : note('Nobody can get here from the lobby. Connect this floor with an elevator or stairs.'); }
  if (o.type === 'clinic') h += `<div class="sec"><span>Patients</span></div>${row('Here now', o.who.length)}${note('Tenants come by when they feel unwell, and leave a little happier.', 1)}`;
  if (o.type === 'metro') h += `<div class="sec"><span>Passengers</span></div>${row('Visitors yesterday', (G.hist.length ? G.hist[G.hist.length - 1][6] || 0 : 0).toLocaleString())}${accessible(o) ? note('About four in ten visitors arrive here instead of the lobby.', 1) : note('Nobody can get upstairs from here. Connect this floor to the lobby.')}`;
  if (o.type === 'dock') { const n = venues().length + count('cafe') + count('shop'), D = objsOf('dock').reduce((a, u) => a + (shut(u) ? 0 : perk(u, 'cap') * suits(u)), 0); h += `<div class="sec"><span>Deliveries</span></div>${row('Businesses in the tower', n)}${row('Your docks can supply', Math.round(D * 20))}${row('Extra on every sale', Math.round((stocked() - 1) * 100) + '%')}`; if (n > D * 20) h += note('More businesses than your docks can keep stocked. Add another Loading Dock.'); }
  if (o.type === 'farm') { const n = eateries(), F = objsOf('farm').reduce((a, u) => a + (shut(u) ? 0 : perk(u, 'cap') * suits(u)), 0), k = Math.round((fedWell({ type: 'cafe' }) - 1) * 100); h += `<div class="sec"><span>Harvest</span></div>${row('Places to eat in the tower', n)}${row('Your farms can feed', Math.round(F * 10))}${row('Extra on every bill', k + '%')}`; h += !n ? note('Nobody to feed yet. Add a café, a restaurant or a food hall.') : n > F * 10 ? note('More places to eat than your farms can feed. Add another Underground Farm.') : note('Every café, restaurant and food hall earns 20% more.', 1); }
  if (o.type === 'power') { const up = fullUpkeep(); h += `<div class="sec"><span>Running costs</span></div>${row('Without the plant', fmt(up) + '/day')}${row('You pay', fmt(upkeep()) + '/day')}${row('Saved', fmt(saved(up)) + '/day')}`; if (up / 2 > saved(up) + 1) h += note('Your tower is big enough for another plant.', 1); }
  if (o.type === 'vault') h += `<div class="sec"><span>Behind the door</span></div>${row('Suites and offices that use it', valuables())}${row('Every Monday', fmt(valuables() * VAULT_FEE))}`; h += layerNote(o);
  h += upgradeHTML(o); if (T.upkeep) h += row('Upkeep', fmt(T.upkeep) + '/day'); if (o.people && o.people.length) h += `<div class="sec"><span>Team</span></div>` + peopleHTML(o);
  return h + `<div class="btns">${o.type === 'metro' ? '' : btn('more', 'plus', 'Build another')}${btn('del', 'del', 'Remove', 'red')}</div>`;
}
const ageOf = p => { if (!p.m) return ''; const a = p.m.a; return a < 1 ? 'baby' : a < 2 ? '1 year old' : String(Math.floor(a)); };
const layerName = i => `the ${LAYER[i][0]}, ${flName(LAYER[i][1])} to ${flName(LAYER[i][2])}`;
const layerNote = o => { const i = SUITS[o.type]; return o.f >= 0 || i == null ? '' : athome(o) ? note(`At home in the ${LAYER[i][0]}: it does a quarter better here.`, 1) : note(`It would do a quarter better in ${layerName(i)}.`, 1); }; // which layer it belongs in
const peopleHTML = o => `<div class="ppl">${o.people.map((p, i) => { const d = dotFor(p, o); return `<button data-pp="${i}">${avatar(p)}<span>${esc(p.name)}${p.m ? ` <i class="age">${ageOf(p)}</i>` : ''}<small>${esc(d[1])}</small></span><i class="st" style="background:${d[0]}"></i></button>`; }).join('')}</div>`;
const PET_AT = { cat: ['asleep on the warmest chair', 'watching the pigeons'], dog: ['asleep in the hallway', 'waiting by the door'], rabbit: ['asleep under the sofa', 'eating something it shouldn\'t'], parrot: ['quiet, for once', 'repeating the elevator voice'], tortoise: ['asleep', 'on the way to the kitchen since Tuesday'] };
function famCard(u) { // who lives here, in a sentence or two
  const F = u.fam; if (!F || !u.occ) return ''; const kids = famKids(u), n = F.m.length, h = clock(), since = Math.max(0, today() - (F.d || 0)); if (n === 1 && !F.pet) return '';
  return `<div class="fam">${icon(kids ? 'family' : F.n ? 'home' : 'users')}<span><b>${esc(famName(u))}</b><small>${n > 1 ? `${n} people${kids ? `, ${plural(kids, 'child', 'children')}` : ''}. ` : ''}${since > 1 ? `Here for ${since} days` : 'Just moved in'}${F.pet ? `. The ${F.pet} is ${PET_AT[F.pet][h > 21 || h < 8 ? 0 : 1]}` : ''}.${u.trip && u.trip.t > G.tick && u.trip.t < G.tick + TPD && G.objs[u.trip.id] ? ` Off together at ${clockAt(u.trip.t)}, to ${esc(objName(G.objs[u.trip.id]))}.` : ''}</small></span></div>${cramped(u) ? note('It is getting crowded here. They would love a bigger home, like a Family Home.', 1) : kids && !schooled() && G.stars >= 3 ? note(running('school') ? 'The school is full, so the children go across town.' : 'The children go to school across town. A School in the tower would save them the trip.', 1) : ''}`;
}
function roomHTML(o) {
  if (o.type === 'stairs' || o.type === 'escal') return `<h3>${typeName(o.type)}</h3><div class="sub">${flName(o.f)} to ${flName(o.f + 1)}</div><p class="sub">${o.type === 'escal' ? 'Quicker than stairs, and nobody minds taking it. Best between the busiest floors.' : 'Good for hops of one or two floors. Takes pressure off elevators.'}</p><div class="btns">${btn('del', 'del', 'Remove', 'red')}</div>`;
  if (TYPES[o.type].crew || ['clinic', 'recycle', 'metro', 'dock', 'farm', 'power', 'school', 'vault'].includes(o.type)) return serviceHTML(o);
  const T = TYPES[o.type]; if (o.type === 'lobby') return `<h3>${o.f ? 'Sky lobby' : 'Lobby'}</h3><div class="sub">${o.f ? flName(o.f) + '. Waiting for an elevator feels half as long here.' : 'Everyone arrives and leaves through here.'}</div>${row('Width', o.w + ' tiles')}<div class="btns">${btn('del', 'del', 'Remove', 'red')}</div>`;
  const c = catOf(o.type), cap = T.cap, who = { office: 'worker', condo: 'resident', hotel: 'guest' }[c]; let h = `<h3>${esc(objName(o))}</h3><div class="sub">${o.biz && objName(o) !== T.name ? T.name + ' on ' : ''}${flName(o.f)}${c === 'office' || c === 'condo' || c === 'hotel' ? ' · ' + (o.occ ? { office: 'leased', condo: 'sold', hotel: 'booked tonight' }[c] : { office: 'for lease', condo: 'for sale', hotel: 'vacant tonight' }[c]) : ''}</div>`;
  if (o.noAccess && G.tick - o.noAccess < TPH * 3) h += note('Nobody can get here from the lobby. Connect this floor with an elevator or stairs.');
  if (o.strikes) { const at = typeof leaveLine === 'function' ? leaveLine(o) : 0; h += note(o.tb ? `Unhappy for ${plural(o.strikes, 'day')}, but it is getting better.` : `Unhappy for ${plural(o.strikes, 'day')}. After 3 in a row they move out${at ? `. At this price they stay as long as happiness is above ${at}` : ''}.`, o.tb); }
  const tale = G.log.find(e => e.id === o.id && e.big && today() + 1 - e.d < 2); if (tale) h += `<div class="note tale">${icon('star')}<span>${esc(tale.text)}</span></div>`;
  h += troubleHTML(o); if (o.pests) h += note('Pests! This room needs a deep clean before anyone can stay.'); else if (o.dirty && !o.occ) h += note(count('clean') ? 'Waiting for a cleaner. Nobody can book it until then.' : 'Needs cleaning. An outside firm comes at 2 PM and does 12 rooms a day. Housekeeping would keep up.', o.dirty < 2);
  if (o.type === 'relic') h += relicHTML(o); h += layerNote(o);
  h += moodBlock(o); const sold = c === 'condo' && o.occ, tip = typeof venueTip === 'function' && (isFun(o.type) || c === 'hotel') ? venueTip(o) : '', auto = G.auto && !byMe(o.type);
  h += `<div class="sec"><span>Price</span><span class="ink">${sold ? 'Sold for ' + fmt(o.soldFor || priceOf(o)) : `${fmt(priceOf(o))} ${unitWord(o.type)}`}</span></div>`;
  if (sold) h += `<div class="sub">The owners also pay a service charge of ${fmt(feeOf(o))} every Monday. You can change the price if they move out.</div>`; else h += `<div class="seg wide" role="group" aria-label="Price">${priceSeg(o.type, o.tier, 'data-p')}</div>${tip ? note(tip, 1) : ''}${c === 'office' && o.occ ? `<div class="sub">${o.loy ? `<b class="loy">Loyal tenant: ${Math.round(o.loy * LOYAL * 100)}% more rent.</b> ` : ''}${o.loy >= 5 ? 'As loyal as they get, as long as happiness stays above 60.' : 'Each Monday with happiness at 80 or more adds 4%.'}</div><div class="sub">New rent starts next Monday, but tenants react right away.</div>` : ''}${G.auto ? `<button class="link" data-tab="prices">${auto ? 'Autopilot sets this price. See all prices' : 'You set this price. See all prices'}</button>` : ''}`;
  if (o.show) { const S = SHOW_UI[o.type], C = SHOWS[o.type].cost, f = o.show.f; h += `<div class="sec"><span>${S[0]}</span><span class="ink">${freshWord(f)}</span></div><b class="show">${o.show.big ? icon('crown') : ''}${esc(o.show.t)}</b><div class="meter"><i style="width:${Math.round(f * 100)}%;background:var(--gold)"></i></div><div class="btns" style="margin-top:8px">${btn('show', 'mask', `${S[1]}, ${fmt(C[0])}`, 'gr', G.money < C[0])}${btn('show+', 'crown', `${S[2]}, ${fmt(C[1])}`, 'gr', G.money < C[1])}</div>`; }
  if (o.type === 'ballroom') h += `<div class="sec"><span>Today</span></div>${o.book ? row(esc(o.book), o.party.slice().sort((a, b) => a - b).map(hourName).join(' and ')) : '<div class="sub">Nothing booked. A famous tower gets more bookings.</div>'}`;
  if (o.type === 'arena') { const t = town().team, f = FIXTURES[seasonDay(today())]; h += `<div class="sec"><span>The ${t.n}</span><span class="ink">${t.w}–${t.l} this season</span></div>${row('Today', homeGame(today()) ? `${PLAY[f]} game, 7 PM` : 'Open for skating')}${row('Cups won here', G.cups.filter(q => q.k === 'cup').length)}`; }
  if (o.type === 'forum') h += `<div class="sec"><span>Tonight</span></div>${row(debateOn(today()) ? 'The big debate' : today() % 2 ? 'A public talk' : 'Nothing planned', debateOn(today()) || today() % 2 ? '7 PM' : 'back tomorrow')}`;
  h += famCard(o); if (o.type === 'lab' && accessible(o)) h += `<div class="sec"><span>Research</span></div>${o.occ ? studyNow() : '<div class="sub">Work starts when the scientists move in.</div>'}<div class="btns"><button class="btn pri gr" data-tab="lab">${icon('flask')}Choose what to invent</button></div>`; h += upgradeHTML(o);
  h += `<div class="sec"><span>Business</span></div>${isFun(o.type) ? row('Open', o.type === 'ballroom' ? 'For parties' : hoursOf(o.type)) + row('Guests yesterday', (o.last || 0).toLocaleString()) + (o.away ? row('Turned away yesterday', o.away.toLocaleString()) : '') + row('Today so far', (o.seen || 0).toLocaleString()) : ''}${row('Earned so far', fmt(o.earned || o.soldFor || 0))}${T.upkeep ? row('Upkeep', fmt(T.upkeep) + '/day') : ''}${row('Inside now', cap ? `${o.who.length} of ${cap}` : o.who.length)}`;
  if (o.people && o.people.length) h += `<div class="sec"><span>${{ office: 'Team', condo: 'Residents', hotel: 'Guests' }[c]}</span></div>` + peopleHTML(o);
  else if (cap && !o.occ) h += note(`Waiting for ${who === 'guest' ? 'guests. Bookings arrive at 4 PM' : c === 'office' ? 'a tenant. A lower price fills rooms sooner' : 'a buyer. A lower price sells sooner'}.`, 1);
  { const s = [0, 1, 2, 3, 4, 5].map(i => o.w > i * 3 && shaftAt(o.f, Math.min(o.x + i * 3, o.x + o.w - 1))).find(Boolean); if (s) h += `<button class="link" data-go="${s.id}">The ${SHAFTS[s.type].name.toLowerCase()} runs in front of this room</button>`; }
  if (LOUD[o.type]) h += note('Loud. Homes and hotel rooms beside, above or below it lose some sleep.', 1);
  return h + `<div class="btns">${btn('more', 'plus', 'Build another')}${btn('del', 'del', 'Remove', 'red')}</div>`;
}
let stopsOpen = false;
function shaftHTML(o) {
  const S = SHAFTS[o.type], n = o.cars.length, floors = o.top - o.bot + 1; let wait = 0, ride = 0, worst = 0; for (const k in o.q) for (const l of [o.q[k].u, o.q[k].d]) for (const p of l) { wait++; worst = Math.max(worst, G.tick - p.qT); } for (const c of o.cars) ride += c.pass.length;
  const sw = typeof shaftWait === 'function' ? shaftWait(o) : null, slow = sw && sw.n > 20 && sw.avg >= 3; let h = `<h3>${S.name}</h3><div class="sub">${flName(o.bot)} to ${flName(o.top)}, ${plural(floors, 'floor')}</div>${troubleHTML(o)}`; if (o.type === 'express') h += note('Stops only at the ground, every 10th floor and its ends. People change to a regular elevator there.', 1); if (o.type === 'service') h += note('For cleaners and guards only.', 1); if (slow || wait > n * capOf(o) || worst > 90) h += note(n < 8 ? 'Long queues. Another car would help.' : G.stars >= 5 && !o.fast ? 'Long queues, and this shaft is full. Modernize it, or build a second one nearby.' : 'Long queues, and this shaft is full. Build a second one nearby.');
  const B = []; for (let f = o.top; f >= o.bot; f--) B.push(...roomsBehind(o, f)); const seen = B.filter((u, i) => B.indexOf(u) === i);
  if (seen.length) h += `<div class="sec"><span>Behind it</span><span>${plural(seen.length, 'room')}</span></div><div class="ppl">${seen.slice(0, 4).map(u => listRow(`data-go="${u.id}"`, catIcon(u.type), esc(objName(u)), flName(u.f))).join('')}</div>${seen.length > 4 ? '<div class="sub">Tap the elevator once more to pick the room behind that floor.</div>' : ''}`;
  h += upgradeHTML(o); return h + `<div class="sec"><span>Traffic</span></div>${sw && sw.n ? row('Average wait today', `${sw.avg < 10 ? Math.round(sw.avg * 10) / 10 : Math.round(sw.avg)} min`) + row('Rides counted', sw.n.toLocaleString()) : ''}${row('Waiting now', wait)}${row('Longest wait', wait ? minutes(worst) : 'None')}${row('Riding now', `${ride} of ${n * capOf(o)}`)}${row('Upkeep', fmt(S.upkeep * n) + '/day')}
    <div class="sec"><span>Cars</span><span class="ink">${n} of 8</span></div><div class="btns" style="margin-top:0">${btn('car+', 'plus', 'Add car ' + fmt(S.car), 'pri gr', n >= 8 || G.money < S.car)}${btn('car-', 'minus', 'Remove', '', n <= 1)}</div>
    ${G.stars >= 5 && o.type !== 'service' ? `<div class="sec"><span>Speed</span></div>${o.fast ? '<div class="sub">Modernized. Quicker motors, and room for half as many again in every car.</div>' : `<div class="btns" style="margin-top:0">${btn('fast', 'bolt', 'Modernize for ' + fmt(fastCost(o)), 'gr', G.money < fastCost(o))}</div><div class="sub">Quicker motors and roomier cars.</div>`}` : ''}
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
const DOING = { cafe: 'Having a bite at ', restaurant: 'Eating at ', shop: 'Shopping at ', cinema: 'Watching a film at ', theatre: 'Watching the show at ', garden: 'Strolling in ', parking: 'Parking at ', arcade: 'Playing games at ', bowling: 'Bowling at ', club: 'Dancing at ', ballroom: 'Celebrating at ', foodhall: 'Eating at ', spa: 'Swimming at ', aquarium: 'Watching the fish at ', jazz: 'Listening to the band at ', rink: 'Skating at ', cavern: 'Marveling at ', relic: 'Looking at ', observatory: 'Stargazing at ', clinic: 'Getting checked at ', school: 'In class at ', arena: 'Cheering at ', forum: 'Listening to a talk at ' };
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
function nextStep(p) { // where they are off to later today
  if (p.dead || isCrew(p) || p.kind === 'thief') return ''; let n = null; for (const e of heap) if (e.p === p && e.t > G.tick && e.t < G.tick + TPD && (!n || e.t < n.t)) n = e; if (!n) return '';
  const o = G.objs[n.to]; return `${!n.to ? 'Out of the tower' : n.to === p.home ? { worker: 'Work', resident: 'Home', guest: 'Back to their room' }[p.kind] || 'Back' : o ? esc(objName(o)) : 'Out'}, ${clockAt(n.t)}`;
}
function personHTML(p) {
  const [m, r] = moodOf(p), home = G.objs[p.home], role = p.vip ? `VIP, ${p.vip}. ${G.visit && G.visit.for ? `Their verdict decides the ${['', '', '', '', 'fourth', 'fifth'][G.visit.for]} star` : 'The whole city will hear what they think'}` : p.kind === 'thief' ? 'Nobody seems to know them' : STAFF_WORD[p.kind] ? `${STAFF_WORD[p.kind]}, based in ${PLACE(p.home)}` : p.kind === 'visitor' ? 'Visiting ' + (G.objs[p.dest || p.at || p.evU] ? PLACE(p.dest || p.at || p.evU) : 'the tower') : { worker: 'Works at ', resident: `${p.m && p.m.a < 1 ? 'Baby, lives' : p.m ? `Age ${Math.floor(p.m.a)}, lives` : 'Lives'} in `, guest: 'Staying in ' }[p.kind] + PLACE(p.home);
  const trip = !p.dead && (active.has(p) || p.st === WAIT || p.st === RIDE); let h = `<div class="who">${avatar(p, 1)}<div><h3>${esc(p.name)}</h3><div class="sub">${role}</div></div></div>${row('Now', statusOf(p))}${isCrew(p) || p.kind === 'thief' ? '' : row('Mood', `<span style="color:${moodCol(r)};margin-right:7px">●</span>${m}`)}`; if (p.vip) { const W = wishOf(G.visit), s = vipMarks(p); h += (W ? row('Hopes for', W[0] + (p.wish >= 1 || wishShare(G.visit) >= 1 ? ', and it is here' : '')) : '') + row('Been to', p.vk.length ? p.vk.map(t => TYPES[t].name).join(', ') : 'Nothing yet') + (p.vn ? row('Their room', `${Math.round(p.vn)} of 20`) : '') + (p.vw.length ? row('Elevators', `${s[2]} of 20 so far`) : '') + `<div class="btns"><button class="btn" data-tab="vip">${icon('crown')}What they look for</button></div>`; }
  { const n = nextStep(p); if (n) h += row('Next', n); } if (trip) h += row('This trip', `${minutes(G.tick - p.t0)}, ${minutes((p.waitT || 0) + (p.st === WAIT ? G.tick - p.qT : 0))} waiting`);
  if (home && home.people && home.people.length > 1) h += `<div class="sec"><span>${{ resident: 'Lives with', guest: 'Traveling with' }[p.kind] || 'Coworkers'}</span></div><div class="ppl">${home.people.map((q, i) => q === p ? '' : `<button data-pp="${i}">${avatar(q)}<span>${esc(q.name)}${q.m ? ` <i class="age">${ageOf(q)}</i>` : ''}<small>${esc(dotFor(q, home)[1])}</small></span></button>`).join('')}</div>`;
  return h + `<div class="btns">${btn('follow', 'eye', follow === p ? 'Following' : 'Follow', follow === p ? 'pri gr' : 'gr', p.dead)}${home ? btn('home', 'pin', p.kind === 'worker' || isCrew(p) ? 'Workplace' : 'Room', 'gr') : ''}</div>`;
}

P.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t || t.disabled) return; panelBusy = false; Sound.play('tap'); inside = true; try { if (!deskClick(t, t.dataset)) roomClick(t.dataset); } finally { inside = false; }
});
function roomClick(d) {
  const o = G.objs[selected]; if (d.a === 'close') return closePanel(); if (d.a === 'back') return goBack();
  if (d.pp != null) { const src = selPerson ? G.objs[selPerson.home] : o; if (src && src.people[+d.pp]) selectPerson(src.people[+d.pp], true); return; }
  if (selPerson) { if (d.a === 'follow') { if (follow === selPerson) follow = null; else { const p = selPerson, q = View.personPos(p, 1), [sx, sy] = viewShift(), z = Math.max(cam.z, 46); if (q) flyTo(q.x - sx / z, q.y + 1.2 + sy / z, z); else showToast(`${p.name} is out right now. The view will follow when they return.`); follow = p; } } if (d.a === 'home') return selectObj(selPerson.home, true); return refreshPanel(true); }
  if (!o) return; if (d.p != null) { o.tier = +d.p; takePrice(o.type); save(); return refreshPanel(true); }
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
}

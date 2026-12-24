'use strict';
/* The ratings: the card on the left that shows how the tower is doing, and the page that says what each number means,
   where it comes from, what it does and how to raise it. The numbers themselves are worked out in insight.js and life.js. */
const RATE_ICON = { mood: 'smile', fame: 'spark', lift: 'lift', clean: 'recycle', safe: 'shield', crowd: 'people' };
const rateCol = r => r.k === 'fame' ? 'var(--gold)' : r.v >= 70 ? '#6db3ff' : r.v >= 40 ? '#ffc046' : '#ff6b64';
const trendOf = r => r.up ? `<i class="trd${r.up > 0 ? ' up' : ''}" title="${r.up > 0 ? 'Rising' : 'Falling'}">${r.up > 0 ? '▲' : '▼'}</i>` : '';
let ratesAt = 0;
function drawRates() {
  const el = $('rates'), show = prefs.rates !== false && coach < 0; el.classList.toggle('hidden', !show); if (!show || performance.now() - ratesAt < 900) return; ratesAt = performance.now();
  setHTML(el, ratings().map(r => `<button data-rate="${r.k}" aria-label="${r.name}: ${r.say}${r.word ? ', ' + r.word : ''}">${icon(RATE_ICON[r.k])}<span class="nm">${r.name}${r.v == null ? '' : `<span class="track"><i style="width:${r.v}%;background:${rateCol(r)}"></i></span>`}</span><b>${trendOf(r)}${r.say}</b></button>`).join(''));
}
const el0 = $('rates'); el0.addEventListener('click', e => { const b = e.target.closest('[data-rate]') || (document.elementFromPoint(e.clientX, e.clientY) || el0).closest('[data-rate]'); if (!b) return; // the numbers may have been redrawn under the finger
  Sound.play('tap'); tapPage(b.dataset.rate === 'mood' ? 'happy' : b.dataset.rate); });

// ---------- the page ----------
const CAUSE = { wait: ['Slow trips', 'More cars or a second elevator'], price: ['High prices', 'They earn more, and people expect more for it'], noise: ['Loud neighbors', 'Keep clubs, arcades and bowling away from homes and hotel rooms'], trash: ['Trash', 'Another Recycling Center'], pests: ['Pests', 'More Housekeeping'], cramped: ['Crowded homes', 'Family Homes give families more space'], picky: ['Demanding tenants', 'The best offices expect the best'], cut: ['Floors nobody can reach', 'Extend an elevator'], repair: ['Damaged rooms', 'Repair them'], fire: ['Fire', 'Call the fire crew'] };
const line2 = (a, b, cls = '') => `<div class="row ${cls}"><span>${a}</span><b>${b}</b></div>`;
BODY.rates = () => {
  const R = {}; for (const r of ratings()) R[r.k] = r;
  const head = (k, title, what) => { const r = R[k]; return `<h4 id="at-${k === 'mood' ? 'happy' : k}">${title}</h4><div class="rate"><b>${r.say}</b><span>${r.word || (r.up > 0 ? 'Rising' : r.up < 0 ? 'Falling' : 'Steady')}${r.v == null ? '' : `<span class="track"><i style="width:${r.v}%;background:${rateCol(r)}"></i></span>`}</span></div><p class="sub">${what}</p>`; };
  const P = fameParts(), t = Math.round(fameTarget()), f = Math.round(G.fame), all = opened.has('fame'), top = t >= 100, ideas = top ? [] : fameIdeas(), stale = top ? [] : staleShows().slice(0, 2), more = Math.round(1.3 * G.fame / 100 / (.3 + .5 * Math.min(1, G.pop / 2500)) * 100), next = (54 - today() % 28) % 28;
  const C = moodCauses().slice(0, 4), slow = shafts().filter(s => s.type !== 'service' && shaftWait(s).n >= 20).sort((a, b) => shaftWait(b).avg - shaftWait(a).avg).slice(0, 3), w = towerWait(), U = unwatched(), D = catObjs('hotel').filter(o => (o.dirty > 1 && !o.occ) || o.pests).length;
  return head('fame', 'Fame', `How well known the tower is in the city, from 0 to 100. Every night it moves towards what your places to go are worth, ${t} right now${top ? ', as much as there is' : t > f + 1 ? ', so it is rising' : t < f - 1 ? ', so it is slipping' : ''}.`)
    + `<div class="ladder">${FAME_WORD.map(([n, name], i) => i ? `<div class="${G.fl >= i ? 'on' : ''}">${icon(G.fl >= i ? 'check' : 'ring')}<b>${n}</b><span>${name}<small>${FAME_PERK[i]}</small></span></div>` : '').join('')}</div>${line2('Visitors it brings', `${more}% more`)}`
    + `<h5>Where it comes from</h5>${P.length ? P.slice(0, all ? 40 : 4).map(p => `<button class="row" data-find="${TYPES[p.t].name}"><span>${p.n > 1 ? `${p.n} ${manyOf(p.t).toLowerCase()}` : TYPES[p.t].name}</span><b>${p.v < 1 ? 'under 1' : Math.round(p.v)}</b></button>`).join('') + (P.length > 4 ? moreBtn('fame', `Show all ${P.length}`) : '') : '<p class="sub">Nothing yet. Offices, homes and hotel rooms do not make a tower famous. Places to go out do.</p>'}`
    + (ideas.length || stale.length ? `<h5>To get more</h5><div class="ideas">${ideas.map(q => `<button class="btn" data-build="${q.t}"><b>+${Math.max(1, Math.round(q.gain))}</b><span>${TYPES[q.t].name}<small>${fmt(TYPES[q.t].cost)}</small></span></button>`).join('')}${stale.map(q => `<button class="btn" data-newshow="${q.u.id}"${G.money < SHOWS[q.u.type].cost[0] ? ' disabled' : ''}><b>+${Math.max(1, Math.round(q.gain))}</b><span>New ${SHOWS[q.u.type].word} at ${esc(objName(q.u))}<small>${fmt(SHOWS[q.u.type].cost[0])}</small></span></button>`).join('')}</div>` : '')
    + `<p class="sub">One of each kind counts for more than many of the same. Happy guests and fresh shows help too. Goals add 1 or 2, a VIP who loves the tower adds 8. <button class="link" data-tab="vip">What VIPs look for</button></p>`
    + head('mood', 'Happiness', 'How your tenants feel, on average. After three days below about 35, a tenant moves out. Happy rooms fill faster, and happy places draw more guests and more fame.')
    + (C.length ? `<h5>What costs the most</h5>${C.map(c => { const q = CAUSE[c.k] || [c.k, '']; return `<div class="row"><span>${q[0]}<small>${q[1]}</small></span><b>−${c.avg}</b></div>`; }).join('')}<div class="btns"><button class="btn" data-tab="needs">What needs attention</button></div>` : '')
    + head('lift', 'Elevator wait', 'The wait on an ordinary trip. Under two minutes nobody minds. Long waits are what hurts happiness most.')
    + (slow.length ? `<h5>The slowest</h5><div class="ppl">${slow.map(liftRow).join('')}</div>${w.avg >= 2 || shaftWait(slow[0]).avg >= 3 ? `<div class="btns">${fixBtn(shaftFix(slow[0]), 'pri')}</div>` : ''}` : '')
    + head('clean', 'Cleanliness', 'Trash and uncleaned hotel rooms. Both bother everyone in the building, and VIPs notice.')
    + line2('People a day', reach().toLocaleString()) + line2('Recycling can handle', trashRoom().toLocaleString()) + line2('Hotel rooms left dirty', D) + (reach() > trashRoom() || D > 3 ? `<div class="btns">${reach() > trashRoom() ? buildBtn('recycle') : ''}${D > 3 ? buildBtn('clean') : ''}</div>` : '')
    + head('safe', 'Safety', `How much of the tower has a guard within ${GUARD_REACH} floors. Guards put out fires and catch thieves.${G.calm || !G.often ? ' Disasters and crime are turned off in the menu, so there is nothing to worry about.' : ''}`)
    + (R.safe.v < 100 && U.length ? line2('No guard near', U.slice(0, 3).map(([a, b]) => a === b ? flName(a) : `${flName(a)} to ${flName(b)}`).join(', ')) + `<div class="btns">${G.stars >= TYPES.guard.star ? buildBtn('guard') : ''}</div>` : '')
    + (G.calm || !G.often ? '' : line2('Earthquakes so far', G.quakes) + (G.damp ? line2('Quake dampers', 'Fitted') + '<p class="sub">Earthquakes do less than half the damage.</p>' : G.stars >= 2 ? `<p class="sub">Quake dampers are giant shock absorbers in the frame. With them, earthquakes do less than half the damage.</p><div class="btns"><button class="btn" data-damp="1"${G.money < dampCost() ? ' disabled' : ''}>Fit dampers, ${fmt(dampCost())}</button></div>` : ''))
    + head('crowd', 'Visitors a day', 'People who come in from the city to eat, shop and go out. They pay at every stop.')
    + line2('From fame', `+${more}%`) + (running('metro') ? line2('From the subway', '+33%') : '') + (G.press > today() ? line2('From a rave review', '+25%') : '') + line2('Lantern Night, +40%', next === 0 ? 'today' : `in ${plural(next, 'day')}`);
};

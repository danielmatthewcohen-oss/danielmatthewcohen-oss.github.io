'use strict';
/* Moments worth stopping for: the first tenant, a new star, and what happened while nobody was watching.
   One card at a time, never a dialog: the tower keeps running, and touching it is always possible. */
const MO = document.createElement('section'); MO.id = 'moment'; MO.className = 'glass hidden'; MO.setAttribute('role', 'status'); document.body.append(MO);
const NUM = ['', 'one', 'two', 'three', 'four', 'five']; let moTimer = 0;
function moment(html, secs, cls = '') {
  clearTimeout(moTimer); MO.className = 'glass ' + cls; MO.innerHTML = `<button class="x" data-mo="x" aria-label="Close">${icon('x')}</button>` + html; for (const el of MO.querySelectorAll('[data-pic]')) fillPic(el);
  if (typeof holdCards === 'function') holdCards(Math.min(secs || 9, 9) * 1000); if (secs) moTimer = setTimeout(endMoment, secs * 1000);
}
function endMoment() { clearTimeout(moTimer); MO.className = 'glass hidden'; MO.innerHTML = ''; }
const momentUp = () => !MO.classList.contains('hidden');
MO.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset; Sound.play('tap'); if (d.mo === 'x') return endMoment(); if (d.mo === 'all') { MO.querySelector('.pics').classList.add('all'); b.remove(); clearTimeout(moTimer); return; }
  if (d.go) { endMoment(); if (G.objs[d.go]) selectObj(+d.go, true); return; } if (d.tool) { endMoment(); HOOK.tool(d.tool); return; }
  if (d.mo === 'mend') { endMoment(); if (repairAll()) { Sound.play('build'); bulletinEnd = 0; save(); updateHud(); drawAlert(); } return; } if (d.mo === 'hurt') { endMoment(); toDamage(); return; }
  if (d.mo === 'fix') { const x = nextFix; endMoment(); if (x && doFix(x)) { if (x.do !== 'tool') Sound.play('build'); save(); updateHud(); } return; } if (d.mo === 'goals') { endMoment(); showReports('goals'); }
});
window.addEventListener('keydown', e => { if (e.key === 'Escape' && momentUp()) { endMoment(); e.stopImmediatePropagation(); } }, true);

$('cats').addEventListener('click', endMoment); // hands are busy now

// ---------- the first tenant ----------
function firstMoment(o) {
  if (!o || !o.people || slot > 3) return; const names = o.people.slice(0, 4).map(p => p.name.split(' ')[0]), home = isCat(o, 'condo'), who = home ? names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0] : nameOf(o);
  Sound.play('ooh'); if (!BUILDING() && !gesture && !calm()) flyTo(o.x + o.w / 2, o.f * 3 + 1.5 * hOf(o) - .5, clamp(cam.z, 26, 40), 1300);
  moment(`<div class="faces">${o.people.slice(0, 5).map(p => avatar(p, 1)).join('')}</div><h3>${esc(who)} moved in</h3><p>Your first tenants, on ${flName(o.f)}. ${home ? 'They paid' : `${esc(o.people.length > 4 ? `${names.slice(0, 3).join(', ')} and ${o.people.length - 3} others` : names.join(', '))} start today, and the first week's rent, ${fmt(priceOf(o))}, is already in the bank`}${home ? ` ${fmt(o.soldFor || priceOf(o))} for the place, and it's theirs now` : ''}.</p><div class="btns"><button class="btn pri" data-go="${o.id}">Say hello</button></div>`, 11, 'low');
}

// ---------- a new star ----------
function starMoment(n) {
  if (n >= 5) return; const un = [...Object.keys(TYPES).filter(t => TYPES[t].star === n && t !== 'lobby'), ...Object.keys(SHAFTS).filter(t => SHAFTS[t].star === n), ...(n === 2 ? ['escal'] : n === PAD.star ? ['helipad'] : [])], BEST = { 2: ['hotel', 'restaurant', 'jazz'], 3: ['cinema', 'rink', 'club'], 4: ['garden', 'cavern', 'aquarium'] }[n] || []; un.sort((a, b) => (BEST.includes(b) ? 1 : 0) - (BEST.includes(a) ? 1 : 0));
  if (!BUILDING() && !gesture && !calm() && !(typeof desk !== 'undefined' && desk)) { const v = homeView(); follow = null; flyTo(v.x, v.y, v.z, 1700); }
  const stars = Array.from({ length: 5 }, (_, i) => `<i class="${i < n ? 'lit' : ''}" style="animation-delay:${i * .13}s">${icon('star')}</i>`).join('');
  moment(`<div class="stars">${stars}</div><h3>${NUM[n][0].toUpperCase() + NUM[n].slice(1)} stars</h3><p>${esc(G.name || 'Skyward')} is moving up in the world.${n === BEAM.star ? ' It may even light up at night now, with a show on the whole front: see City.' : ''}${G.vipLast && G.vipLast.for === n && G.vipLast.ok ? ` ${esc(G.vipLast.n)} gave it ${G.vipLast.s} out of 100.` : ''} ${un.length} new things to build:</p><div class="pics">${un.map(t => `<button data-tool="${t}"><span class="pic" data-pic="${t}"></span>${esc(toolInfo(t).name)}</button>`).join('')}</div>${un.length > 3 ? `<button class="more" data-mo="all">Show all ${un.length}</button>` : ''}`, G.auto ? 14 : 22, 'low');
}

// ---------- while nobody was watching ----------
let mark = null, markAt = 0, nextFix = null;
const standing = () => ({ tick: G.tick, money: G.money, people: reach(), floors: towerTop() + 1, mood: averageMood(), log: G.log[0] || null, slot });
function watchFrom() { mark = standing(); endMoment(); } // a tower was just opened
function touched() { // someone is here again
  if (!started || !G) return; const now = performance.now(); if (now - markAt < 1000) return; markAt = now;
  if (mark && mark.slot === slot && G.auto && G.tick - mark.tick >= 3 * TPD && !modalOpen() && !momentUp() && !BUILDING()) awayCard(0, 0); mark = standing();
}
window.addEventListener('pointerdown', touched, true); window.addEventListener('keydown', touched, true);
let paidTo = 0; // no hour is ever paid twice
function backAgain(ms) { // the game was closed, or in the background, for this long
  ms = Math.min(ms, Date.now() - paidTo);
  if (!started || !G.auto || modalOpen() || quiet || ms < 3e5) return; const run = G.sc && !G.sc.done, days = Math.min(3, ms / 36e5 / 3), L = G.ledger.days.slice(0, 7).map(d => d.inc).sort((a, b) => a - b), usual = L.length ? L[L.length >> 1] - fullUpkeep() : 0; // a middling day before building: autopilot spends the rest on the tower
  const pay = run || ms < 18e5 ? 0 : Math.max(0, Math.round(usual * days * .4 / 1000) * 1000); if (pay) { paidTo = Date.now(); G.money += pay; G.ledger.inc += pay; save(); updateHud(); } if (pay || G.tick - (mark ? mark.tick : G.tick) >= TPD) awayCard(ms, pay); mark = standing();
}
const agoText = ms => ms >= 36e5 * 36 ? plural(Math.round(ms / 864e5), 'day') : ms >= 36e5 ? plural(Math.round(ms / 36e5), 'hour') : plural(Math.round(ms / 6e4), 'minute');
const STORY = { family: 'family', birth: 'family', school: 'info', cup: 'ball', title: 'trophy', election: 'info', fire: 'flame', rescue: 'shield', cast: 'smile', goal: 'check', movein: 'home' };
const storyIcon = k => icon(ICON[STORY[k]] ? STORY[k] : ICON[k] ? k : 'bell');
const PEOPLE_NEWS = /^(family|heart|crown|trophy|star|cheers)$/;
function stories(since) { // the biggest news since then, newest first
  const i = since ? G.log.indexOf(since) : 0, L = (i < 0 ? G.log : G.log.slice(0, since ? i : 12)).filter(e => !/^Autopilot:/.test(e.text)), big = L.filter(e => e.big), out = [], seen = {};
  big.sort((a, b) => PEOPLE_NEWS.test(b.k) - PEOPLE_NEWS.test(a.k)); // people first
  for (const e of [...big, ...(big.length >= 4 ? [] : L.filter(e => !e.big && !/rent collected|^A new goal/.test(e.text)))]) { const like = e.k === 'flame' || e.k === 'dig' ? e.k : e.big ? e.text : e.k || e.text.replace(/^.*? on \S+ /, '').replace(/[\d$.,]+/g, '#'), had = seen[like]; if (had) { had.more++; continue; } out.push(seen[like] = { ...e, more: 0 }); } // the same news twice is one line
  return out.slice(0, 5);
}
const tale = e => esc(e.text) + (e.more ? ` <small>And ${e.more} more like it.</small>` : '');
function whatNext() { // one thing worth doing now
  nextFix = null; const q = troubles().find(t => t.who === 'you'); if (q) { nextFix = q.fix || null; return [q.title, q.detail, q.fix ? `<button class="btn pri" data-mo="fix">${esc(q.fix.label)}${q.fix.cost ? ', ' + fmt(q.fix.cost) : ''}</button>` : q.ids[0] ? `<button class="btn pri" data-go="${q.ids[0]}">Show me</button>` : '']; }
  const M = mainGoal(), r = M && M.req.map(r => [r[1](G) / r[2], r]).filter(q => q[0] < 1).sort((a, b) => a[0] - b[0])[0]; return M ? [`Next: ${goalName(M)}`, r ? `${r[1][0]}: ${amount(r[1], r[1][1](G))} of ${amount(r[1], r[1][2])}` : 'Almost there', '<button class="btn pri" data-mo="goals">See my goals</button>'] : null;
}
function awayCard(ms, pay) {
  const m = mark || standing(), d = Math.round((G.tick - m.tick) / TPD), S = stories(d ? m.log : null), N = whatNext(), up = (label, now, was, show) => { const n = now - was; return Math.abs(n) < (label === 'Money' ? 1000 : 1) ? '' : `<div class="${n > 0 ? 'up' : 'dn'}"><b>${n > 0 ? '+' : '−'}${show(Math.abs(n))}</b>${label}</div>`; };
  const tiles = d ? up('Money', G.money, m.money, fmt) + up('People', reach(), m.people, n => n.toLocaleString()) + up('Floors', towerTop() + 1, m.floors, n => n) + up('Happiness', Math.round(averageMood()), Math.round(m.mood), n => n) : '';
  moment(`<h3>${ms ? 'Welcome back' : 'While you were watching'}</h3><p>${ms ? `You were away for ${agoText(ms)}. ${pay ? `Autopilot kept the lights on and put <b>${fmt(pay)}</b> in the bank.` : 'The tower waited for you.'}` : `Autopilot ran the tower for ${plural(d, 'day')}, up to day ${today() + 1}.`}</p>${tiles ? `<div class="chg">${tiles}</div>` : ''}${S.length ? `<h4>${d ? 'What happened' : 'Lately'}</h4><div class="tales">${S.map(e => e.id && G.objs[e.id] ? `<button data-go="${e.id}">${storyIcon(e.k)}<span>${tale(e)}</span>${icon('eye')}</button>` : `<div>${storyIcon(e.k)}<span>${tale(e)}</span></div>`).join('')}</div>` : ''}${N ? `<h4>What next</h4><div class="nx"><span><b>${esc(N[0])}</b>${esc(N[1])}</span>${N[2]}</div>` : ''}`, G.auto ? 40 : 0, 'away');
}

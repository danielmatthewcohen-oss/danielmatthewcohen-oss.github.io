'use strict';
/* What there is to aim for, on screen: the goal card, the goals on the Today page, the City page, scenarios, and the offers
   that come from the team and from city hall. The rules behind it are in goals.js, city.js, family.js and scenarios.js. */
const SCEN_SLOT = 3, MEDAL_KEY = 'skyward-medals', MEDAL_COL = { gold: '#ffd27a', silver: '#d5dde8', bronze: '#e0a070' };
const readMedals = k => { try { const m = JSON.parse(localStorage.getItem(k) || '{}'); return m && typeof m === 'object' ? m : {}; } catch (e) { return {}; } }, medals = readMedals(MEDAL_KEY), handMedals = readMedals(MEDAL_KEY + '-hand'); // the best so far, and the best without autopilot
const amount = (r, v) => r[3] === '$' ? fmt(v) : Math.floor(v).toLocaleString();
const aOr = t => /^[AEIO]/.test(t) ? 'an' : 'a', daysLeft = n => n <= 0 ? 'last day' : plural(n, 'day') + ' left';
const goalName = M => M.star ? `${M.star} stars` : M.name;

// ---------- the card under the autopilot ----------
let aimAt = 0, aimGlow = 0;
function pulseAim() { aimAt = 0; drawAim(); const el = $('aim'); el.classList.add('glow'); clearTimeout(aimGlow); aimGlow = setTimeout(() => el.classList.remove('glow'), 5200); } // goal news shows up here instead of on a card of its own
function drawAim() {
  const el = $('aim'), show = prefs.aims && coach < 0; el.classList.toggle('hidden', !show); if (!show || performance.now() - aimAt < 700) return; aimAt = performance.now();
  const M = mainGoal(), g = G.goal, low = M.req.map(r => [r[1](G) / r[2], r]).filter(q => q[0] < 1).sort((a, b) => a[0] - b[0])[0], r = low && low[1], line = (ic, b, em, p, cls) => `<span class="ln ${cls}">${icon(ic)}<span><b>${b}</b><em>${em}</em><span class="track"><i style="width:${Math.round(p * 100)}%"></i></span></span></span>`;
  setHTML(el, line(M.icon || (M.star ? 'star' : 'trophy'), esc(goalName(M)) + (M.medal ? `<u style="color:${MEDAL_COL[M.medal]}">${M.medal[0].toUpperCase() + M.medal.slice(1)}${M.left >= 0 ? `, ${daysLeft(M.left)}` : ''}</u>` : ''), r ? `${r[0]}: ${amount(r, r[1](G))} of ${amount(r, r[2])}` : 'Almost there', reqShare(M.req), 'top')
    + repairLine(line) + (typeof vipLine === 'function' ? vipLine(line) : '') + (g ? line(JOBS[g.k].icon, jobText(g), `${daysLeft(g.end - today())}, pays ${fmt(g.pay)}`, jobShare(g), 'now') : ''));
}

// ---------- goals ----------
const buildBtn = t => { const n = toolInfo(t).name; return `<button class="btn" data-build="${t}">Build ${t === 'clean' ? '' : aOr(n) + ' '}${/^[A-Z][a-z]* ?[A-Z]{2}/.test(n) ? n : n.toLowerCase()}</button>`; };
const reqRow = r => {
  const h = Math.min(r[1](G), r[2]), ok = h >= r[2], vip2 = r[4] === 'vip' || /^A?\s?[Rr]ave/.test(r[0]), capped = r[3] === 'floor' && highest() >= G.top, can = !ok && !capped && r[3] && r[3] !== '$' && toolInfo(r[3]) && G.stars >= toolInfo(r[3]).star, more = !ok && capped && canGrow() && offers().find(o => o.k === 'top');
  return `<div class="goal${ok ? ' ok' : ''}${can || more ? ' can' : ''}">${icon(ok ? 'check' : 'ring')}<b>${r[0]}</b><span>${amount(r, h)} of ${amount(r, r[2])}</span><div class="track"><i style="width:${clamp(h / r[2] * 100, 0, 100)}%"></i></div>${can ? `<button class="btn" data-build="${r[3]}" title="${esc(toolInfo(r[3]).name)}">Build</button>` : more ? `<button class="btn" data-grow="top"${G.money < more.cost ? ' disabled' : ''}>${fmt(more.cost)}</button>` : ''}</div>${ok ? '' : vip2 ? `<p class="sub in">${r[4] === 'vip' && r[0] === 'VIP approval' ? G.visit && G.visit.for ? `${esc(G.visit.n)} decides. ${visitWhen(G.visit)}.` : vipReady(G.stars + 1) ? G.vipTry > today() ? `The next one can come in ${plural(G.vipTry - today(), 'day')}.` : 'One is about to call.' : 'One comes to decide when the rest of the list is done.' : `VIPs come by every week or two, and rave from ${VIP_RAVE} points.`} <button class="link" data-tab="vip">What they look for</button></p>` : capped ? `<p class="sub in">${more ? `${G.top} floors is the limit now. ${more.label} for ${fmt(more.cost)}.` : `The city's limit is ${G.top} floors.`}</p>` : ''}`;
};
function growHTML() { // permits and land
  if (G.sc && !G.sc.done) return ''; const L = offers(); if (G.stars < 3) return `<h4 id="at-grow">Later on</h4><p class="sub">At three stars the city starts selling permits for taller towers, up to ${MAXF} floors, and the lots on both sides.</p>`;
  return `<h4 id="at-grow">Room to grow</h4>` + (L.length ? L.map(o => `<div class="set">${icon(o.icon)}<span>${o.label}<small>${o.more}</small></span><button class="btn${G.money >= o.cost ? ' pri' : ''}" data-grow="${o.k}"${G.money < o.cost ? ' disabled' : ''}>${fmt(o.cost)}</button></div>`).join('') : `<p class="sub">You own the whole block, and the limit is ${G.top} floors. There is nothing left to buy.</p>`);
}
function goalTop() { // the next big thing and the short goal of the moment
  const M = mainGoal(), g = G.goal, how = M.medal ? `<b style="color:${MEDAL_COL[M.medal]}">${M.medal[0].toUpperCase() + M.medal.slice(1)}</b>${M.left >= 0 ? ` if you finish by day ${today() + 1 + M.left}` : ', whenever you finish'}${M.rules ? `. ${esc(M.rules)}` : ''}` : M.star ? 'New rooms unlock with it' : `Comes with ${fmt(titleGrant(M.rank))} and bigger crowds`;
  return `<div class="quest">${icon(M.icon || (M.star ? 'star' : 'trophy'))}<span><b>${M.star ? `To reach ${M.star} stars` : esc(M.name)}</b>${M.says ? `<small>${esc(M.says)}${/[.!?]$/.test(M.says) ? '' : '.'}</small>` : ''}<small>${how}</small></span></div>${M.req.map(reqRow).join('')}`
    + (g ? `<div class="job now">${icon(JOBS[g.k].icon)}<span><b>${jobText(g)}</b><small>${daysLeft(g.end - today())}. Pays ${fmt(g.pay)}${G.streak ? `, with ${plural(G.streak, 'goal')} met in a row` : ''}</small><span class="track"><i style="width:${Math.round(jobShare(g) * 100)}%"></i></span></span><span class="two"><button class="btn" data-skip>Swap it</button></span></div>` : `<p class="sub">A new short goal arrives ${G.stars >= 2 || today() >= 3 ? 'in the morning' : 'once the tower is on its feet'}.</p>`);
}
function goalMore() { // what comes later, at the bottom of the page
  const M = mainGoal(), S = G.sc && SCEN[G.sc.id], un = M.star ? Object.values(TYPES).concat(Object.values(SHAFTS)).filter(t => t.star === M.star).map(t => t.name).concat(M.star === 2 ? ['Escalator'] : []) : [], from = Math.max(1, G.rank - 1);
  const ladder = G.stars >= 5 ? `<h4>Titles</h4><ol class="ladder">${Array.from({ length: Math.max(5, G.rank + 2) - from + 1 }, (_, i) => from + i).map(n => `<li class="${n <= G.rank ? 'ok' : n === G.rank + 1 ? 'on' : ''}">${icon(n <= G.rank ? 'check' : n === G.rank + 1 ? 'trophy' : 'ring')}<span><b>${titleAt(n).name}</b><small>${n <= G.rank ? titleAt(n).says : titleAt(n).req.map(r => `${r[0]} ${amount(r, r[2])}`).join(', ')}</small></span></li>`).join('')}</ol>` : '';
  return (M.medal && G.stars < 5 ? `<h4>To reach ${G.stars + 1} stars</h4>${STAR_REQS[G.stars + 1].map(reqRow).join('')}` : '') + (un.length ? `<h4>Unlocks at ${M.star} stars</h4><div class="why">${un.map(u => `<span class="tag"><b>${u}</b></span>`).join('')}</div>` : '') + ladder + (S && G.sc.done ? `<p class="sub" style="margin-top:14px">${esc(S.name)} is done: ${G.sc.medal} medal, on day ${G.sc.done}.</p>` : '');
}

// ---------- trophies ----------
BODY.cups = () => {
  const by = new Map(); for (const c of G.cups) { const i = cupInfo(c), q = by.get(i.name) || { ...i, n: 0, d: 0 }; q.n++; q.d = c.d; by.set(i.name, q); } const next = 14 - today() % 14, L = Object.values(AWARDS).map(a => [a, a.v()]).sort((a, b) => b[1] - a[1]), bad = Object.values(SHAMES).filter(s => s.v() > .3), word = v => v > .75 ? 'A favorite' : v > .42 ? 'In the running' : v > .15 ? 'Not there yet' : 'Unlikely';
  return `<div class="tiles three">${tile('Trophies', G.cups.length)}${tile('Goals met', G.jobs, G.streak > 1 ? `${G.streak} in a row` : '')}${tile('Next awards', next === 14 ? 'Today' : `In ${plural(next, 'day')}`, 'every two weeks')}</div>
    <h4>On the shelf</h4>${by.size ? `<div class="shelf">${[...by.values()].sort((a, b) => b.n - a.n).map(c => `<div>${icon(c.icon)}<b>${esc(c.name)}${c.n > 1 ? ` × ${c.n}` : ''}</b><small>${esc(c.why)}</small></div>`).join('')}</div>` : '<p class="sub">Empty for now. The judges visit every two weeks, and a cup or a summit counts too.</p>'}
    <h4>What the judges think right now</h4>${G.stars < 2 ? '<p class="sub">They start coming at two stars.</p>' : ''}${bad.map(s => note(`At risk of an award nobody wants: ${s.name}. ${s.why}.`)).join('')}${L.map(([a, v]) => `<div class="goal${v > .75 ? ' ok' : ''}">${icon(a.icon)}<b>${a.name}</b><span>${word(v)}</span><div class="track"><i style="width:${Math.round(v * 100)}%"></i></div></div>`).join('')}`;
};

// ---------- the city: team, mayor and neighbors ----------
const PLAY = { home: 'Home', away: 'Away', semi: 'Semifinal', final: 'Final' };
function teamHTML() {
  const t = town().team, d = today(), s = seasonDay(d), late = clock() >= 22, days = Object.keys(FIXTURES).map(Number), k = days.find(n => (n > s || (n === s && !late)) && !((n === 23 && s >= 19 && !t.in) || (n === 25 && s >= 19 && t.in < 2 && (s > 23 || !t.in)))), f = k != null && FIXTURES[k], arena = running('arena');
  return `<h4>The ${t.n}</h4><div class="tiles three">${tile('This season', `${t.w}–${t.l}`, G.cups.some(c => c.k === 'cup' && c.d > d - s && c.d <= d + 1) ? 'and they won the cup' : t.in > 1 ? (s > 25 || (s === 25 && late) ? 'lost in the final' : 'in the final') : t.in ? 'in the playoffs' : s >= 19 ? 'missed the playoffs' : 'three wins make the playoffs')}${tile('Next game', f ? (k === s ? 'Tonight' : `In ${plural(k - s, 'day')}`) : `In ${plural(28 - s + 2, 'day')}`, f ? PLAY[f] + (f !== 'away' && arena ? ', in your arena' : '') : 'next season')}${tile('Chance to win it', f ? Math.round(winOdds(f) * 100) + '%' : '–', t.kit ? 'with our name on the shirts' : '')}</div>
    <div class="fix">${days.map(n => `<span class="${n < s || (n === s && late) ? 'was' : n === k ? 'on' : ''}">${PLAY[FIXTURES[n]]}<small>day ${d - s + n + 1}</small></span>`).join('')}</div>${arena ? '' : `<p class="sub">With a Sports Arena the home games are played in your tower, in front of a full house, and the team wins more often.</p>${G.stars >= TYPES.arena.star ? `<div class="btns">${buildBtn('arena')}</div>` : ''}`}`;
}
function hallHTML() {
  if (G.stars < 3) return '<h4>City hall</h4><p class="sub">City hall starts to care about your tower at three stars.</p>';
  const T = town(), v = voteDay(today()), m = T.mayor, r = T.race, c = backCost(), rule = T.rule && T.rule.end > today() && VOTES[T.rule.k], to = v < ELECTION ? ELECTION - v : VOTE_CYCLE - v + ELECTION;
  return `<h4>City hall</h4>${m ? `<div class="job">${icon(POLICY[m.p].icon)}<span><b>Mayor ${esc(m.n)}</b><small>${POLICY[m.p].name}. ${POLICY[m.p].says}.</small></span></div>` : '<p class="sub">Nobody has won an election yet.</p>'}${rule ? `<div class="job">${icon('vote')}<span><b>${rule.name}</b><small>${rule.says.replace(/^./, q => q.toUpperCase())}. ${daysLeft(T.rule.end - today())}.</small></span></div>` : ''}
    <p class="sub" style="margin-top:8px">${r ? `The election is ${v >= ELECTION ? 'tonight' : `in ${plural(ELECTION - v, 'day')}`}${v < DEBATE ? `, and the debate in ${plural(DEBATE - v, 'day')}` : ''}. Helping a candidate costs ${fmt(c)} and improves their chances.` : `The next election is in ${plural(to, 'day')}. Candidates step forward two weeks before.`}</p>
    ${r ? `<div class="race">${r.c.map((q, i) => `<div class="${r.bk === i ? 'on' : ''}">${icon(POLICY[q.p].icon)}<b>${esc(q.n)}</b><small>${POLICY[q.p].name}. ${POLICY[q.p].says}.</small><button class="btn" data-back="${i}"${r.bk >= 0 || G.money < c ? ' disabled' : ''}>${r.bk === i ? 'You are helping' : r.bk >= 0 ? 'Running' : 'Help them'}</button></div>`).join('')}</div>` : ''}`;
}
function famHTML() {
  const H = catObjs('condo').filter(u => u.occ && u.fam), kids = schoolKids(), seats = SEATS * objsOf('school').filter(o => !shut(o)).length, pets = H.filter(u => u.fam.pet).length, everyone = H.flatMap(u => u.fam.m.map((m, i) => [m.a, u, i])); if (!H.length) return '<h4>Neighbors</h4><p class="sub">Families move in as soon as there are homes to buy.</p>';
  const old = everyone.reduce((a, b) => b[0] > a[0] ? b : a), young = everyone.reduce((a, b) => b[0] < a[0] ? b : a), big = H.reduce((a, b) => b.fam.m.length > a.fam.m.length ? b : a), meet = (u, t, s) => `<button data-go="${u.id}">${icon('home')}<span>${esc(t)}<small>${s}, ${flName(u.f)}</small></span></button>`;
  return `<h4>Neighbors</h4><div class="tiles three">${tile('Homes with children', homesWithKids().length, `of ${H.length}`)}${tile('Schoolchildren', kids, seats ? `${seats} places in school` : 'no school yet')}${tile('Pets', pets)}</div>${kids > seats * 1.15 && kids > 8 && G.stars >= 3 ? note(seats ? 'The school is full. Another one would make families happier.' : 'A School would make families happier, and homes sell for more.', 1) : ''}<div class="ppl" style="margin-top:9px">${meet(big, famName(big), `The biggest household, ${big.fam.m.length} people`)}${meet(old[1], old[1].names[old[2]], `The oldest resident, ${Math.floor(old[0])}`)}${meet(young[1], young[1].names[young[2]], young[0] < 1 ? 'The youngest resident, a baby' : `The youngest resident, ${Math.floor(young[0])}`)}</div>`;
}
BODY.town = () => (G.stars < 2 ? '<p class="sub">The city starts to notice you at two stars. Then you can follow the home team here and help choose the mayor.</p>' : teamHTML() + hallHTML());

// ---------- what arrives at the door ----------
Object.assign(OFFER, {
  loan: ev => typeof loanCard === 'function' ? loanCard(ev) : { ic: 'coins', b: 'The bank offers a loan', s: '', yes: 'Take it' },
  cast: ev => typeof castCard === 'function' ? castCard(ev) : { ic: 'users', b: 'Someone wants a word', s: '', yes: 'Go on' },
  kit: ev => ({ ic: 'ball', b: `The ${esc(ev.who)} are looking for a shirt sponsor`, s: 'Better gear for them, and our name on every shirt this season', yes: `Sponsor them, ${fmt(ev.cost)}`, off: G.money < ev.cost }),
  stairs: ev => ({ ic: 'stairs', b: 'A running club wants to race up your stairs', s: `${ev.n} runners to the top floor, and ${fmt(ev.pay)} in entry fees for you`, yes: 'On your marks' }),
  rally: ev => ({ ic: 'vote', b: `${esc(ev.who)} wants to hold a rally outside`, s: `"${esc(ev.title)}!" ${fmt(ev.pay)} for the plaza, and a crowd with it`, yes: 'Rent it out' }),
  summit: ev => ({ ic: 'globe', b: `${ev.n} world leaders need a place to talk`, s: `Pays about ${fmt(ev.pay)} if it goes well. Guards and a clean tower help`, yes: `Host it, ${fmt(ev.cost)}`, off: G.money < ev.cost }),
  vote: ev => ({ ic: 'vote', b: `The council votes today: ${esc(ev.title.toLowerCase())}`, s: `If it passes, ${VOTES[ev.who] ? VOTES[ev.who].says : 'things change'}`, yes: `Campaign for it, ${fmt(ev.cost)}`, off: G.money < ev.cost, no: 'Stay out of it' }),
  protest: ev => ({ ic: 'vote', b: `Neighbors are protesting about ${esc(ev.who)}`, s: 'If nobody talks to them, fewer visitors come for a day', yes: `Talk to them, ${fmt(ev.cost)}`, off: G.money < ev.cost, no: 'Ignore them' }),
});

// ---------- scenarios ----------
const medalHTML = id => { const h = handMedals[id], m = h || medals[id]; return m ? `<i class="md" style="color:${MEDAL_COL[m]}">${icon('medal')}${m}${h ? ', by hand' : ''}</i>` : ''; };
function showScenarios() {
  modal(`<h2>Scenarios</h2><p class="sub" style="margin-top:6px">A lot with a story, one goal, and a medal for speed. You can't lose, and once it's done the tower is yours to keep building. Scenarios have a lot of their own, so your towers stay as they are.</p><div class="scen">${Object.entries(SCEN).map(([id, S]) => `<button data-scen="${id}">${icon(S.icon)}<b>${S.name}</b>${medalHTML(id)}<small>${S.says}</small></button>`).join('')}</div>`);
}
function showScenario(id) {
  const S = SCEN[id], here = slot === SCEN_SLOT ? G : peek(SCEN_SLOT), sc = here && (here.sc || (here.life && here.life.sc)), busy = sc && SCEN[sc.id];
  modal(`<h2>${S.name}</h2><p style="margin-top:10px">${S.says}</p><h4>The goal</h4><div class="why">${S.req.map(r => `<span class="tag"><b>${r[0]}${r[2] > 1 ? ` ${r[2].toLocaleString()}` : ''}</b></span>`).join('')}</div>${S.rules ? note(S.rules + '.', 1) : ''}<h4>Medals</h4><div class="tiles">${tile('Gold', `Day ${S.days[0]}`, 'or sooner')}${tile('Silver', `Day ${S.days[1]}`, 'or sooner')}${tile('Bronze', 'Any day', medals[id] ? `your best: ${medals[id]}` : 'it always counts')}</div><p class="sub">${handMedals[id] ? `Your best without autopilot: ${handMedals[id]}.` : 'Finish it without ever turning autopilot on, and the medal says it was won by hand.'}</p>${busy ? note(`${busy.name} is on the scenario lot now${here.name && here.name !== busy.name ? ` as ${esc(here.name)}` : ''}, and starting this one clears it.`) : ''}<div class="btns"><button class="btn pri gr" data-play="${id}">Start building</button><button class="btn gr" data-watch="${id}">${icon('auto')}Watch autopilot try</button></div><div class="btns" style="margin-top:8px"><button class="btn" data-m="scen">All scenarios</button></div>`);
}
function startScenario(id, watch) {
  if (slot !== SCEN_SLOT) save(); closeModal(); closePanel(); slot = SCEN_SLOT; prefs.slot = slot; savePrefs(); newScenario(id); G.calm = !!prefs.peace; if (!prefs.coached) { prefs.coached = true; savePrefs(); } speed = firstSpeed(); save(); afterLoad(true); if (watch) toggleAuto(); else showToast(`${SCEN[id].name}: ${goalLine(SCEN[id])}`, 'big');
}
const goalLine = S => S.req.map(r => r[2] > 1 ? `${r[0].toLowerCase()} ${r[2].toLocaleString()}` : r[0].toLowerCase()).join(', ');
const scenSlotHTML = () => { const here = slot === SCEN_SLOT, d = here ? { name: G.name, tick: G.tick, stars: G.stars, sc: G.sc } : (q => q && { name: q.name, tick: q.tick, stars: q.stars, sc: q.life && q.life.sc })(peek(SCEN_SLOT)), S = d && d.sc && SCEN[d.sc.id]; return S ? `<button class="slot wide${here ? ' on' : ''}" data-slot="${SCEN_SLOT}">${icon(S.icon)}<span><b>${esc(d.name || S.name)}</b><small>Scenario${d.sc.done ? `, ${d.sc.medal} medal` : ''}. Day ${Math.floor(d.tick / TPD) + 1}, ${plural(+d.stars, 'star')}${here ? '. Playing now' : ''}</small></span></button>` : ''; };
function questDone(e) {
  const S = SCEN[e.id], order = ['bronze', 'silver', 'gold']; for (const [M, k] of [[medals, MEDAL_KEY], ...(e.hand ? [[handMedals, MEDAL_KEY + '-hand']] : [])]) if (order.indexOf(e.medal) > order.indexOf(M[e.id])) { M[e.id] = e.medal; try { localStorage.setItem(k, JSON.stringify(M)); } catch (err) {} }
  Sound.play('star'); fireworks(26); setTimeout(() => { selfClose(30); modal(`<h2>${S.name}: ${e.medal} medal</h2><p style="margin-top:10px">Done on day ${e.day}${e.hand ? ', all by hand' : ', with autopilot helping'}.${S.rules ? ' The special rules are gone.' : ''} The tower is yours to keep building, and the stars and titles are still out there.</p><div class="tiles" style="margin-top:16px">${tile('People', reach().toLocaleString())}${tile('Floors', towerFloors())}${tile('Medals', Object.keys(medals).length, `of ${Object.keys(SCEN).length} scenarios`)}</div><div class="btns"><button class="btn pri gr" data-m="close">Keep building</button><button class="btn gr" data-m="scen">${icon('medal')}More scenarios</button></div>`); }, 1500);
}
function titleCard(n) {
  const T = titleAt(n), N = titleAt(n + 1); selfClose(); modal(`<h2>${T.name}</h2><p style="margin-top:10px">${esc(G.name || 'Skyward')} has a new title. ${T.says}.</p><div class="tiles" style="margin-top:16px">${tile('From the city', fmt(titleGrant(n)))}${tile('People', reach().toLocaleString())}${tile('Floors', towerFloors())}</div><p class="sub" style="margin-top:12px">Next: ${N.name}. ${N.req.map(r => `${r[0]} ${amount(r, r[2])}`).join(', ')}.</p><div class="btns"><button class="btn pri gr" data-m="close">Keep building</button><button class="btn gr" data-m="photo">${icon('camera')}Take a picture</button></div>`);
}
function whatsNew(again) { // once, for towers that were here before, and from the menu
  let since = 0;
  if (!again) { if (prefs.seen >= 21) return; since = +prefs.seen || 0; const old = allObjs().length > 6; prefs.seen = 21; savePrefs(); if (!old || modalOpen()) return; selfClose(45); } const item = (i, t, d) => `<div><span class="ic">${icon(i)}</span><p><b>${t}</b><br>${d}</p></div>`;
  modal(`<h2>New in Skyward</h2><div class="how">${item('film', 'Big places are really big', 'Cinemas, theaters, ballrooms, pools, aquariums and more now stand two floors tall. Arenas, observatories and the cavern take three. They hold more people. The ones you already have stay as they are.')}${item('flask', 'The lab invents upgrades', 'Scientists work out better versions of offices, homes, elevators, cinemas and everything else: 30 inventions in all. You choose what comes next, and set the budget.')}${item('fix', 'Fit what you already have', 'New rooms come with every upgrade. For the older ones, tap Fit all on the Research page. Autopilot does all of this by itself.')}${since >= 20 ? '' : `${item('crown', 'VIPs decide the stars', 'The fourth and fifth star now hang on one night with a VIP. They judge how they arrive, their room, the elevators, what there is to do, and how clean and safe it is.')}${item('helipad', 'A helipad on the roof', 'VIPs fly in, and charter flights bring rich visitors and a fee. It is under Services, from three stars.')}${item('quake', 'Earthquakes do real damage', 'Rooms crack, elevators jam and fires start. Repairs cost money, and crews need hours for each one. Quake dampers soften the next one.')}${item('up', 'Much bigger towers', 'Up to 250 floors, and more than twice as wide. Permits and lots are for sale from three stars.')}${item('spark', 'Music to choose', 'Bossa, lo-fi, jazz, piano, synths and more, in the menu under Sound. It works offline too.')}${item('book', 'A guide to everything', 'Every room, rating, star and surprise explained, with a search box. It is the first button in the menu.')}${item('heart', 'Happy tenants pay', 'Offices that stay happy become loyal and pay more rent each week. Homes pay a weekly service charge. Stars take longer to earn.')}`}</div><div class="btns"><button class="btn pri gr" data-m="close">Back to my tower</button><button class="btn gr" data-tab="lab">See the research</button></div>`);
}
MB.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
  if (d.scen) return showScenario(d.scen); if (d.play || d.watch) return startScenario(d.play || d.watch, !!d.watch);
});
function aimClick(d) { // taps on the goals and the city; true when it was one of ours
  if (typeof vipClick === 'function' && vipClick(d)) return true; if (d.grow) { if (buyRoom(d.grow)) save(); } else if (d.skip != null) { if (skipJob()) save(); aimAt = 0; } else if (d.back != null) { if (back(+d.back)) save(); } else return false;
  refreshPanel(true); updateHud(); return true;
}
$('aim').onclick = e => { Sound.play('tap'); if (e.target.closest('.fixl')) return toDamage(); tapPage(e.target.closest('.vipl') ? 'vip' : 'goals'); };
{ const was = HOOK.event; HOOK.event = e => { was(e); if (e.k === 'quest') questDone(e); else if (e.k === 'goal') { pulseAim(); if (speed < 4) fireworks(3); } else if (e.k === 'grow') { aimAt = 0; Sound.play('build'); fireworks(6); if (!G.auto) { const v = homeView(); flyTo(v.x, v.y, v.z, 1400); } } }; }
let lotKey = '', lotList = []; // signs on the lots next door
function lotsForSale() { const k = [srev, canGrow(), policy('builder')].join(); if (lotKey !== k) { lotKey = k; lotList = canGrow() ? offers().filter(o => o.k !== 'top').map(o => ({ x: o.k === 'lotL' ? G.lotL - 5 : G.lotR + 5, cost: o.cost })) : []; } return lotList; }

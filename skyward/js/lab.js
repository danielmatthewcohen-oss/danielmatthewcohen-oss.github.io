'use strict';
/* The Research page: what the scientists in the labs are working on, what they have invented, and fitting it to the rooms
   that were built before. The rules are at the end of life.js. */
const pips = (n, of = 3) => `<i class="pips" aria-label="${n} of ${of}">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</i>`;
const lineNoun = (k, n) => k === 'lift' ? plural(n, 'elevator') : k === 'home' ? plural(n, 'home') : k === 'office' ? plural(n, 'office') : k === 'hotel' ? plural(n, 'hotel room') : plural(n, 'place');
const pctOf = k => clamp(Math.round((G.lab.p[k] || 0) / needOf(k) * 100), 0, 100), daysTo = (k, r) => r > 0 ? Math.max(1, Math.ceil((needOf(k) - (G.lab.p[k] || 0)) / r)) : 0, stepName = k => k === 'patent' ? 'a patent to sell' : LINES[k].steps[Math.min(2, lineLv(k))];
const FUND_SAY = [['Basic', 'free'], ['Funded', 'half as fast again'], ['All in', 'twice as fast']];
function studyNow() { // the card at the top, also shown on a lab
  const R = G.lab, k = canStudy(R.on) ? R.on : nextStudy(), r = labRate(), n = labsOn().length; if (!r) return '';
  return `<div class="job now">${icon(k === 'patent' ? 'coins' : LINES[k].icon)}<span><b>${k === 'patent' ? 'Working on a patent' : `Inventing: ${stepName(k)}`}</b><small>${k === 'patent' ? `Sells for ${fmt(patentPay())}.` : `For ${LINES[k].name.toLowerCase()}. ${LINES[k].does}.`} ${plural(daysTo(k, r), 'more day')}, with ${plural(n, 'lab')}.</small><span class="track"><i style="width:${pctOf(k)}%"></i></span></span></div>`;
}
BODY.lab = () => {
  const L = objsOf('lab'), n = labsOn().length, r = labRate(), R = G.lab, now = n && canStudy(R.on) ? R.on : '', ready = Object.keys(LINES).map(k => { const U = toFit(k); return { k, n: U.length, c: U.reduce((a, u) => a + fitCost(u), 0) }; }).filter(q => q.n);
  let h = n ? studyNow() : `<div class="quest">${icon('flask')}<span><b>${L.length ? 'The labs are not at work yet' : 'No research yet'}</b><small>${L.length ? L.some(u => accessible(u)) ? 'The scientists have not moved in. A lower price fills a lab sooner.' : 'No elevator stops at the labs.' : G.stars < 2 ? 'Research Labs unlock at 2 stars.' : 'Scientists in a Research Lab invent upgrades for everything in the tower. Build one on floor B2 or deeper.'}</small></span></div>${!L.length && G.stars >= 2 ? `<div class="btns">${buildBtn('lab')}</div>` : ''}`;
  if (n) h += `<h5>Budget</h5><div class="seg wide" role="group" aria-label="Research budget">${FUND_SAY.map(([a, b], i) => `<button data-fund="${i}" class="${R.fund === i ? 'on' : ''}" aria-pressed="${R.fund === i}"><b>${a}</b><small>${i ? fmt(FUND[i] * n) + '/day' : b}</small></button>`).join('')}</div><p class="sub">${R.fund ? `${FUND_SAY[R.fund][1].replace(/^./, c => c.toUpperCase())} as the basic budget.` : 'More money makes the scientists faster.'} More labs help too.${G.auto ? R.mf ? ' You set this one, so autopilot leaves it alone.' : ' Autopilot sets the budget and picks the topics. Choose one yourself and it follows you.' : ''}</p>`;
  if (ready.length) h += h4('Ready to fit', 'fit') + `<p class="sub">New rooms come with every upgrade. The ones you already had need a visit from the builders.</p>` + ready.map(q => `<div class="job">${icon(LINES[q.k].icon)}<span><b>${LINES[q.k].steps[lineLv(q.k) - 1]}</b><small>${lineNoun(q.k, q.n)} still without it. ${LINES[q.k].does}.</small></span><span class="two"><button class="btn pri" data-fitline="${q.k}"${G.money < 1000 ? ' disabled' : ''}>Fit ${q.n > 1 ? `all ${q.n}` : 'it'}, ${fmt(q.c)}</button></span></div>`).join('');
  h += h4('What to invent', 'lines') + `<p class="sub">${R.n ? `${R.n} of 30 invented so far. ` : ''}Three steps in every line. Each step adds the same again.</p>` + Object.keys(LINES).map(k => {
    const v = lineLv(k), q = LINES[k], star = STEP_STAR[Math.min(2, v)], ok = canStudy(k), p = v < 3 ? pctOf(k) : 0;
    return `<div class="job line">${icon(q.icon)}<span><b>${q.name} ${pips(v)}</b><small>${q.does}${v ? '' : ', with every step'}.</small><small>${v > 2 ? 'Everything is invented.' : `Next: ${stepName(k)}${p ? `, ${p}% done` : ''}${ok && r && k !== now ? `, ${plural(daysTo(k, r), 'day')}` : ''}`}</small></span>${v > 2 ? '' : `<span class="two">${k === now ? `<em>${icon('flask')}Now</em>` : ok ? n ? `<button class="btn" data-study="${k}">Invent</button>` : '' : `<em>${icon('lock')}${star} stars</em>`}</span>`}</div>`; }).join('')
    + `<div class="job line">${icon('coins')}<span><b>Patents</b><small>When nothing else is left, the labs sell what they know: ${fmt(patentPay())} for each one.${R.pat ? ` ${plural(R.pat, 'patent')} sold.` : ''}</small></span><span class="two">${now === 'patent' ? `<em>${icon('flask')}Now</em>` : n ? '<button class="btn" data-study="patent">Start one</button>' : ''}</span></div>`;
  return h;
};
function labClick(d) { // taps on this page and on the upgrades of a room; true when it was one of ours
  if (d.study) { if (study(d.study, 1)) { showToast(d.study === 'patent' ? 'The labs are working on a patent' : `The labs start on ${stepName(d.study).toLowerCase()}`); save(); } return true; }
  if (d.fund != null) { setFund(+d.fund, 1); save(); return true; }
  if (d.fitline) { const k = d.fitline, { n, c } = fitLine(k), left = toFit(k).length; if (!n) showToast('Not enough money', 'bad'); else { Sound.play('build'); showToast(`Fitted ${lineNoun(k, n)} for ${fmt(c)}${left ? `. The money ran out before the other ${left}` : ''}`); save(); } return true; }
  if (d.fitone) { const u = G.objs[+d.fitone]; if (u && fit(u)) { Sound.play('build'); save(); } else showToast('Not enough money', 'bad'); return true; }
  return false;
}
function upgradeHTML(o) { // on a room or an elevator: what it has, and what it could have
  const k = LINE_OF[o.type], v = k ? lineLv(k) : 0, u = upOf(o); if (!k || (!v && !labsOn().length)) return ''; const q = LINES[k], L = v > u ? toFit(k) : [], all = L.reduce((a, x) => a + fitCost(x), 0);
  return `<div class="sec"><span>Upgrades</span><span class="ink">${pips(u)}</span></div>${u ? q.steps.slice(0, u).map(s => `<span class="tag">${s}</span>`).join(' ') + `<div class="sub">${q.does}${u > 1 ? `, ${u} times over` : ''}.</div>` : v ? '' : `<div class="sub">Nothing invented for ${q.name.toLowerCase()} yet. <button class="link" data-tab="lab">Choose what the labs work on</button></div>`}`
    + (v > u && fitCost(o) ? `<div class="sub">${q.steps.slice(u, v).join(' and ')} can be fitted here. ${q.does}${v - u > 1 ? ' for each' : ''}.</div><div class="btns">${`<button class="btn pri" data-fitone="${o.id}"${G.money < fitCost(o) ? ' disabled' : ''}>Fit it, ${fmt(fitCost(o))}</button>`}${L.length > 1 ? `<button class="btn" data-fitline="${k}">Fit all ${L.length}, ${fmt(all)}</button>` : ''}</div>` : '');
}
{ const was = HOOK.event; HOOK.event = e => {
  if (e.k !== 'invent') return was(e); const q = LINES[e.line]; if (speed >= 4 && G.auto && prefs.alerts !== 'all') return; Sound.play('coin');
  showToast(`Invented: ${e.name}`, 'news', { ic: 'flask', more: `${q.name}: ${q.does[0].toLowerCase()}${q.does.slice(1)}.${e.n ? G.auto ? ' Autopilot fits it as the money comes in' : ` Fit ${lineNoun(e.line, e.n)} for ${fmt(e.cost)}` : ''}`.replace(/\. ?$/, ''), go: () => showReports('lab') }); if (desk === 'lab') refreshPanel(true);
}; }

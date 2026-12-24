'use strict';
/* Important visitors on screen: the page that says who is coming, what they hope for and what they would think of the
   tower today, the line on the goal card, and their verdict. The rules behind it are in life.js. */
SUBS.today.push(['vips', 'VIPs']); OLD.vip = 'today/vips';
const MARK_ICON = ['crown', 'hotel', 'lift', 'ticket', 'shield'], ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth'];
const firstBuilt = L => L.find(t => TYPES[t].star <= G.stars && !count(t));
function vipTips(m) { // for each of the five marks: what holds it back, and what would help
  const T = (type, label) => TYPES[type].star <= G.stars ? { label: label || `Build ${anA(TYPES[type].name)} ${TYPES[type].name}`, do: 'tool', type } : null, V = G.visit, W = V && wishOf(V), out = [];
  out[0] = padOk() ? ['They can land on the roof'] : ['A taxi drops them at the door. With a helipad this is worth all 20', G.stars >= PAD.star ? { label: 'Build a helipad', do: 'tool', type: 'helipad' } : null];
  const H = catObjs('hotel').filter(u => !shut(u)), best = H.slice().sort((a, b) => roomMark(b) - roomMark(a))[0];
  out[1] = !H.length ? ['There is no hotel room to give them', T('hotel')] : best.type !== 'suite' ? ['The best room is not a suite', T('suite')] : best.dirty ? ['The suite has not been cleaned', T('clean', 'Build Housekeeping')] : [`Their suite on ${flName(best.f)} has a happiness of ${Math.round(rating(best))}`, null, best.id];
  const slow = shafts().filter(s => s.type !== 'service' && shaftWait(s).n >= 20).sort((a, b) => shaftWait(b).avg - shaftWait(a).avg)[0]; out[2] = [`An ordinary wait is ${minutes(typicalWait())} now`, slow && m[2] < 16 ? shaftFix(slow) : null];
  const k = kindsOut().length, next = firstBuilt(['restaurant', 'cinema', 'arcade', 'bowling', 'jazz', 'spa', 'club', 'theatre', 'rink', 'garden', 'aquarium', 'ballroom']); out[3] = W && wishShare(V) < 1 ? [`They hope for ${W[0]}`, W[3] !== 'lobby' ? T(W[3]) : { label: 'Build a sky lobby', do: 'tool', type: 'lobby' }] : [k < 18 ? `${plural(k, 'kind')} of places to go. Eighteen is as good as it gets` : 'More than one evening can hold', k < 18 && next ? T(next) : null];
  const broken = hurtRooms().length + allObjs().filter(o => o.broke).length, U = unguarded(); out[4] = G.trash > 2 ? ['Trash is piling up', T('recycle')] : broken ? [`${plural(broken, 'damaged room')} waiting for repairs`] : U > .1 ? ['Some floors have no guard within ten floors', T('guard')] : m[4] < 17 ? ['Hotel rooms were left dirty', T('clean', 'Build Housekeeping')] : ['Clean, and well guarded'];
  return out;
}
const markCol = v => v >= 15 ? '#6db3ff' : v >= 9 ? '#ffc046' : '#ff6b64';
const marksHTML = (m, tips) => m.map((v, i) => { const t = tips && tips[i], x = t && v < 17 && t[1]; return `<div class="goal mk${x ? ' can' : ''}">${icon(MARK_ICON[i])}<b>${MARKS[i][1]}</b><span>${v} of 20</span><div class="track"><i style="width:${v * 5}%;background:${markCol(v)}"></i></div>${x ? fixBtn({ ...x, label: 'Build' === x.label.slice(0, 5) ? 'Build' : x.label }) : ''}</div>${t && (v < 17 || i === 3) ? `<p class="sub in">${esc(t[0])}.</p>` : ''}`; }).join('');
const visitWhen = V => V.k === 'here' ? 'Here now' : V.d <= today() ? 'Arrives today at 3 PM' : V.d === today() + 1 ? 'Arrives tomorrow at 3 PM' : `Arrives in ${plural(V.d - today(), 'day')}`;
BODY.vips = () => {
  const V = G.visit, W = wishOf(V), m = vipMarks(), s = vipSum(m), tips = vipTips(m), n = V && V.for ? V.for : G.stars < 5 && G.stars >= 3 ? G.stars + 1 : 0, need = VIP_PASS[n], L = G.vipLast, share = wishShare(V), live = vip && !vip.dead;
  const wish = W ? `<div class="goal${share >= 1 ? ' ok' : ''}">${icon(share >= 1 ? 'check' : 'ring')}<b>${W[0][0].toUpperCase() + W[0].slice(1)}</b><span>${share >= 1 ? 'Ready' : W[2] > 1 ? `${W[1]()} of ${W[2]}` : 'Not yet'}</span><div class="track"><i style="width:${Math.round(share * 100)}%"></i></div></div>` : '';
  const head = V ? `<div class="quest">${icon('crown')}<span><b>${esc(V.n)}</b><small>${V.j[0].toUpperCase() + V.j.slice(1)}. ${visitWhen(V)}${V.for ? `, and decides the ${ORD[V.for]} star` : ''}.</small></span></div>${live ? `<div class="btns"><button class="btn pri gr" data-vipgo="1">${icon('eye')}Go and see them</button></div>` : ''}<h5>They hope for</h5>${wish}`
    : G.stars < 3 ? '<p class="sub">Important people start to notice the tower at three stars. They spend a night, look at everything, and the fourth and fifth star are theirs to give.</p>'
    : vipReady(n) ? `<div class="quest">${icon('crown')}<span><b>${G.vipTry > today() ? `The next VIP can come in ${plural(G.vipTry - today(), 'day')}` : 'A VIP is about to call'}</b><small>Everything else for the ${ORD[n]} star is done. It takes ${need} points.</small></span></div>`
    : `<p class="sub">Nobody is on the way${G.vipAt > today() && G.vipAt - today() < 60 ? `. The next visit is about ${plural(G.vipAt - today(), 'day')} off` : ''}.${n && G.stars < 5 ? ` When the rest of the list for the ${ORD[n]} star is done, a VIP comes to decide.` : ''}</p>`;
  return `${head}${G.stars >= 3 || catObjs('hotel').length ? `<h4>What they would say today</h4><div class="rate"><b>${s}</b><span>${need ? s >= need ? `Enough for the ${ORD[n]} star, which takes ${need}` : `The ${ORD[n]} star takes ${need}` : s >= VIP_RAVE ? 'They would love it' : s < VIP_POOR ? 'They would not be kind' : `They rave about it from ${VIP_RAVE}`}<span class="track goalmark"><i style="width:${s}%;background:${need ? s >= need ? '#5ddb9a' : '#ffc046' : 'var(--gold)'}"></i><u style="left:${need || VIP_RAVE}%"></u></span></span></div>${marksHTML(m, tips)}` : ''}`
    + `<h4>What it means</h4>${line2(`${VIP_RAVE} points or more`, '8 more fame')}${line2('And for six days', '25% more visitors')}${line2(`Under ${VIP_POOR}`, 'Costs 6 fame')}`
    + (L ? `<h4>The last visit</h4><div class="rate"><b>${L.s}</b><span>${esc(L.n)}, ${esc(L.j)}<small>Day ${L.d + 1}${L.for ? L.ok ? `, and the ${ORD[L.for]} star` : `, not enough for the ${ORD[L.for]} star` : ''}</small></span></div>${marksHTML(L.m)}` : '')
    + (G.stars >= PAD.star ? `<h4>Helipad</h4>${padOk() ? `<p class="sub">On the roof, above ${flName(padFloor())}. Charter flights pay ${fmt(PAD.fee)} each, and VIPs fly in.</p><div class="btns"><button class="btn" data-padgo="1">${icon('pin')}Show me</button><button class="btn" data-build="helipad">Move it, ${fmt(PAD.move)}</button></div>` : `<p class="sub">VIPs fly in instead of taking a taxi, and charter flights bring rich visitors. It goes on any roof from floor ${PAD.minF}, and rises with the tower.</p><div class="btns"><button class="btn" data-build="helipad"${G.money < PAD.cost ? '' : ' '}>Build a helipad, ${fmt(PAD.cost)}</button></div>`}` : '');
};
function vipLine(line) { // on the goal card for as long as somebody is on the way or here
  const V = G.visit, W = wishOf(V); if (!V || !W) return ''; const here = V.k === 'here', seen = vip && vip.vk ? vip.vk.length : 0;
  return line('crown', `${esc(V.n)}<u style="color:var(--gold)">${here ? 'Here now' : V.d <= today() ? 'Today, 3 PM' : 'Tomorrow, 3 PM'}</u>`, here ? seen ? `Has seen ${plural(seen, 'place')} so far` : `A VIP, and ${anA(V.j)} ${V.j}` : `Hopes for ${W[0]}`, here ? Math.min(1, seen / 5) : wishShare(V), 'vipl');
}
function vipClick(d) { // true when it was one of ours
  if (d.vipgo) { if (vip && !vip.dead) selectPerson(vip, true); return true; }
  if (d.damp) { if (fitDampers()) { Sound.play('build'); save(); } refreshPanel(true); return true; }
  if (d.padgo) { if (G.pad) { if (phone()) closePanel(); const s = viewShift(), z = clamp(innerWidth / 40, 9, 26); flyTo(G.pad.x + PAD.w / 2 - s[0] / z, (padFloor() + 1) * 3 + 2, z); } return true; } return false;
}
function vipCard(R) { // the report, when a star hung on it and it did not come
  const low = R.m.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0])[0][1], x = vipTips(R.m)[low];
  moment(`<h3>${esc(R.n)}: ${R.s} out of 100</h3><p>It takes ${VIP_PASS[R.for]} for the ${ORD[R.for]} star. Another VIP can come in four days.</p><div class="marks">${R.m.map((v, i) => `<span class="${i === low ? 'low' : ''}"><small>${MARKS[i][1]}</small><b>${v}</b><i class="track"><i style="width:${v * 5}%;background:${markCol(v)}"></i></i></span>`).join('')}</div>${x && x[0] ? `<p>${esc(x[0])}.</p>` : ''}<div class="btns">${x && x[1] && x[1].do === 'tool' && !G.auto ? `<button class="btn pri" data-tool="${x[1].type}">${esc(x[1].label)}</button>` : ''}<button class="btn" data-mo="vip">See the report</button></div>`, G.auto ? 12 : 22, 'low');
}
{ const was = HOOK.event; HOOK.event = e => { was(e); if (e.k === 'verdict' && e.R && e.R.for && !e.R.ok) vipCard(e.R); }; }
MO.addEventListener('click', e => { const b = e.target.closest('[data-mo="vip"]'); if (b) { endMoment(); showReports('vip'); } });

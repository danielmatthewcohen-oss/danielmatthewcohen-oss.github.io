'use strict';
/* Dialogs, charts and the reports: goals, money, tower, tenants, prices, news. */
const MB = $('modalBox'); let tab = 'goals', findText = '';
const modalOpen = () => !$('modal').classList.contains('hidden') || !$('ask').classList.contains('hidden');
function modal(html) { MB.innerHTML = `<button class="x" data-m="close" aria-label="Close">${icon('x')}</button>` + html; $('modal').classList.remove('hidden'); MB.scrollTop = 0; }
let closing = 0; const selfClose = (s = 20) => { clearTimeout(closing); if (G.auto) closing = setTimeout(() => { if (!MB.querySelector('.tabs')) closeModal(); }, s * 1000); }; // with autopilot on nobody may be there to press the button
function closeModal() { clearTimeout(closing); $('modal').classList.add('hidden'); MB.innerHTML = ''; findText = ''; }
function closeAsk() { $('ask').classList.add('hidden'); }
function ask(title, text, yes, go) {
  $('askBox').innerHTML = `<h2 style="font-size:20px;padding:0">${esc(title)}</h2><p>${esc(text)}</p><div class="btns"><button class="btn gr" id="askNo">Cancel</button><button class="btn pri gr" id="askYes">${esc(yes)}</button></div>`;
  $('ask').classList.remove('hidden'); $('askNo').onclick = closeAsk; $('askYes').onclick = () => { closeAsk(); go(); }; $('askNo').focus({ preventScroll: true });
}
$('modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
$('ask').addEventListener('click', e => { if (e.target.id === 'ask') closeAsk(); });

// ---------- charts ----------
const SER = ['#3987e5', '#d95926'];
const axisFmt = n => { const a = Math.abs(n), s = n < 0 ? '−' : ''; return a >= 1e6 ? s + +(a / 1e6).toFixed(1) + 'M' : a >= 1e3 ? s + +(a / 1e3).toFixed(1) + 'k' : s + Math.round(a); };
function niceTicks(lo, hi, n = 3) {
  if (hi - lo < 1e-9) hi = lo + 1; const raw = (hi - lo) / n, p = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 2.5, 5, 10].map(m => m * p).find(v => v >= raw), out = [];
  for (let v = Math.floor(lo / st) * st; v < hi + st * .999; v += st) out.push(+v.toPrecision(12)); return out;
}
function chart(el, { days, series, bars, value, unit = 'Day ' }) { // one axis; a crosshair reads out every series for a day
  const W = Math.max(280, el.clientWidth), H = 176, L = 46, R = bars ? 8 : 66, T = 10, B = 24, n = days.length; let lo = 0, hi = 0;
  for (const s of series) for (const v of s.data) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const ticks = niceTicks(lo, hi), a = ticks[0], b = ticks[ticks.length - 1], Y = v => T + (b - v) / (b - a) * (H - T - B), step = (W - L - R) / (bars ? n : Math.max(1, n - 1)), X = i => bars ? L + (i + .5) * step : L + i * step;
  let g = ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}" stroke="rgba(255,255,255,${t === 0 ? .28 : .09})"/><text x="${L - 8}" y="${Y(t) + 4}" text-anchor="end">${axisFmt(t)}</text>`).join('');
  const every = Math.max(1, Math.ceil(n / 6)); for (let i = n - 1; i >= 0; i -= every) g += `<text x="${X(i)}" y="${H - 6}" text-anchor="middle">${i === n - 1 ? unit : ''}${days[i]}</text>`;
  if (bars) {
    const bw = clamp((step - 8) / series.length - 2, 2, 22), z = Y(0);
    series.forEach((s, k) => s.data.forEach((v, i) => { const h = Math.max(0, z - Y(v)), x = X(i) + (k - series.length / 2) * (bw + 2) + 1, r = Math.min(4, bw / 2, h); if (h > .5) g += `<path d="M${x} ${z}V${z - h + r}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${z}z" fill="${SER[k]}"/>`; }));
  } else series.forEach((s, k) => {
    const pts = s.data.map((v, i) => `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`), ex = X(n - 1), ey = Y(s.data[n - 1]);
    g += `<path d="M${pts.join('L')}V${Y(0)}H${L}z" fill="${SER[k]}" opacity=".13"/><path d="M${pts.join('L')}" fill="none" stroke="${SER[k]}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${ex}" cy="${ey}" r="5" fill="${SER[k]}" stroke="#141a24" stroke-width="2"/><text class="lab" x="${ex + 9}" y="${ey + 4}">${value(s.data[n - 1])}</text>`;
  });
  el.innerHTML = `${series.length > 1 ? `<div class="legend">${series.map((s, k) => `<span><i class="key" style="background:${SER[k]}"></i>${s.name}</span>`).join('')}</div>` : ''}<div class="chart"><svg class="plot" viewBox="0 0 ${W} ${H}" height="${H}" tabindex="0" role="img" aria-label="${series.map(s => s.name).join(' and ')} by day">${g}<line class="xh" y1="${T}" y2="${H - B}" stroke="rgba(255,255,255,.5)" visibility="hidden"/></svg><div class="tip hidden"></div></div>`;
  const svg = el.querySelector('svg'), tip = el.querySelector('.tip'), xh = el.querySelector('.xh'); let at = n - 1;
  const show = i => {
    at = clamp(i, 0, n - 1); const x = X(at); xh.setAttribute('x1', x); xh.setAttribute('x2', x); xh.setAttribute('visibility', 'visible'); tip.classList.remove('hidden');
    tip.innerHTML = `<small>${unit}${days[at]}</small>` + series.map((s, k) => `<div><i class="key" style="background:${SER[k]}"></i><b>${value(s.data[at])}</b><small>${s.name}</small></div>`).join(''); const w = tip.offsetWidth / 2; tip.style.left = clamp(x, w, W - w) + 'px';
  };
  const hide = () => { tip.classList.add('hidden'); xh.setAttribute('visibility', 'hidden'); }, from = e => { const r = svg.getBoundingClientRect(); show(Math.round(((e.clientX - r.left) / r.width * W - L) / step - (bars ? .5 : 0))); };
  svg.addEventListener('pointermove', from); svg.addEventListener('pointerdown', from); svg.addEventListener('pointerleave', hide); svg.addEventListener('focus', () => show(at)); svg.addEventListener('blur', hide);
  svg.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { show(at + d); e.stopPropagation(); } });
}

// ---------- reports ----------
const TABS = [['goals', 'Goals'], ['cups', 'Trophies'], ['city', 'City'], ['money', 'Money'], ['tower', 'Tower'], ['tenants', 'Tenants'], ['crowd', 'Visitors'], ['prices', 'Prices'], ['news', 'News']];
const GROUPS = [['office', 'Offices', 'leased'], ['condo', 'Homes', 'sold'], ['hotel', 'Hotel rooms', 'booked']];
const soon = what => `<p class="sub">${what} will appear here after a couple of days.</p>`;
const tile = (l, v, s) => `<div class="tile"><small>${l}</small><b>${v}</b>${s ? `<em>${s}</em>` : ''}</div>`;
const avgOf = l => { const o = l.filter(u => u.ev != null && (u.occ || !TYPES[u.type].cat)); return o.length ? Math.round(o.reduce((a, u) => a + rating(u), 0) / o.length) : null; };
const cutOff = o => o.noAccess && G.tick - o.noAccess < TPH * 3;
const lowest = () => { let b = 0; for (const o of allObjs()) b = Math.min(b, o.bot != null ? o.bot : o.f); return b; };
function towerFloors() { let t = -1; for (const o of allObjs()) t = Math.max(t, o.top != null ? o.top : o.f); return t + 1; }
const BODY = {
  goals() {
    const n = G.stars + 1, R = STAR_REQS[n] || ICON_REQS, tiles = `<div class="tiles" style="margin-top:14px">${tile('Floors', towerFloors(), `and ${plural(-lowest(), 'basement level')}`)}${tile('People', reach().toLocaleString())}${tile('Fame', Math.round(G.fame), fameWord(G.fame))}</div>`;
    if (G.stars >= 5 && G.icon) return `<p>Your tower is a skyline icon. There is nothing left to prove, so keep growing it as tall and as deep as you like.</p>` + tiles;
    const un = Object.values(TYPES).concat(Object.values(SHAFTS)).filter(t => t.star === n).map(t => t.name).concat(n === 2 ? ['Escalator'] : []);
    return `<h4 style="margin-top:4px">${n > 5 ? 'To become a skyline icon' : `To reach ${n} stars`}</h4>` + R.map(([l, f, need, t]) => {
      const h = Math.min(f(G), need), ok = h >= need, nm = toolInfo(t).name; return `<div class="goal${ok ? ' ok' : ''}">${icon(ok ? 'check' : 'ring')}<b>${l}</b><span>${h.toLocaleString()} of ${need.toLocaleString()}</span><div class="track"><i style="width:${h / need * 100}%"></i></div></div>${l === 'People' ? `<p class="sub" style="margin:4px 0 0 37px">${G.pop.toLocaleString()} live, work or stay here, and about ${G.vis.toLocaleString()} visit on a normal day.</p>` : ''}${ok ? '' : /VIP/.test(l) ? '<p class="sub" style="margin:4px 0 0 37px">VIPs drop by every couple of weeks. They like variety, happy places and short waits.</p>' : `<div class="btns" style="margin:8px 0 4px 37px"><button class="btn" data-build="${t}">Build ${/^[AEIO]/.test(nm) ? 'an' : 'a'} ${nm === 'Corporate HQ' ? nm : nm.toLowerCase()}</button></div>`}`;
    }).join('') + (n > 5 ? tiles : '') + (un.length ? `<h4>Unlocks</h4><div class="why">${un.map(u => `<span class="tag"><b>${u}</b></span>`).join('')}</div>` : '');
  },
  money() {
    const rent = catObjs('office').filter(o => o.occ).reduce((a, o) => a + priceOf(o), 0), left = 7 - Math.floor(G.tick / TPD) % 7, by = {}, up = upkeep(), cut = fullUpkeep() - up;
    for (const o of allObjs()) { if (o.earned) { const n = TYPES[o.type].name; by[n] = (by[n] || 0) + o.earned; }}
    const top = Object.entries(by).sort((a, b) => b[1] - a[1]);
    return `<div class="tiles">${tile('In the bank', fmt(G.money))}${tile("Next Monday's rent", fmt(rent), left === 1 ? 'due tomorrow' : `due in ${left} days`)}${tile('Upkeep', fmt(up), cut ? `a day, ${fmt(cut)} saved` : 'every day')}</div>
      <h4>Balance</h4><div id="c1">${soon('Your balance')}</div><h4>Income and spending</h4><div id="c2">${soon('Daily totals')}</div><p class="sub">Spending includes construction. Office rent arrives each Monday.</p>
      <h4>Day by day</h4><table><tr><th>Day</th><th>Income</th><th>Spending</th><th>Net</th></tr><tr><td>Today so far</td><td>${fmt(G.ledger.inc)}</td><td>${fmt(G.ledger.exp)}</td><td>${fmt(G.ledger.inc - G.ledger.exp)}</td></tr>${G.ledger.days.slice(0, 10).map(r => `<tr><td>Day ${r.day}, ${DAYN[(r.day + 6) % 7]}</td><td>${fmt(r.inc)}</td><td>${fmt(r.exp)}</td><td>${fmt(r.inc - r.exp)}</td></tr>`).join('')}</table>
      ${top.length ? `<h4>Earned by the rooms you have now</h4><table>${top.map(([n, v]) => `<tr><td>${n}</td><td>${fmt(v)}</td></tr>`).join('')}</table>` : ''}`;
  },
  tower() {
    const cars = shafts().reduce((a, s) => a + s.cars.length, 0), built = Object.keys(TYPES).filter(t => t !== 'lobby' && count(t));
    return `<div class="tiles">${tile('Tenants', G.pop.toLocaleString())}${tile('Floors', towerFloors(), lowest() < 0 ? `and ${plural(-lowest(), 'basement level')}` : '')}${tile('Elevator cars', cars, `in ${plural(shafts().length, 'shaft')}`)}</div><h4>Tenants over time</h4><div id="c3">${soon('Growth')}</div>
      <h4>Rooms</h4><table><tr><th>Type</th><th>Built</th><th>Filled</th><th>Happiness</th></tr>${built.map(t => { const l = objsOf(t), a = avgOf(l); return `<tr><td>${TYPES[t].name}</td><td>${l.length}</td><td>${TYPES[t].cat ? l.filter(o => o.occ).length : '–'}</td><td>${a == null ? '–' : a}</td></tr>`; }).join('') || '<tr><td colspan="4">Nothing built yet.</td></tr>'}</table>`;
  },
  tenants() {
    const bad = allObjs().filter(o => o.ev != null && ((o.occ && (o.strikes || rating(o) < 40)) || cutOff(o))).sort((a, b) => (b.strikes - a.strikes) || rating(a) - rating(b)).slice(0, 8);
    const n = L => L.length, dirty = catObjs('hotel').filter(u => u.dirty > 1 && !u.occ), burnt = allObjs().filter(o => o.broke || o.hurt), issue = (o, ic, t, s) => o ? `<button data-go="${o.id}">${icon(ic)}<span>${t}<small>${s}</small></span></button>` : '';
    const more = burnt.map(o => issue(o, o.broke ? 'flame' : o.how === 'w' ? 'drop' : 'quake', `${esc(objName(o))}, ${flName(o.f)}`, `${o.broke ? 'Burned' : o.how === 'w' ? 'Under water' : 'Cracked'}. Repairs cost ${fmt(repairCost(o))}`)).join('') + issue(dirty[0], 'warn', plural(n(dirty), 'hotel room') + ' left dirty', count('clean') ? 'Housekeeping can\'t keep up. Add another' : 'Build a Housekeeping room') + (G.trash ? issue(objsOf('recycle')[0] || allObjs()[0], 'warn', 'Trash is piling up', 'Build another Recycling Center in the basement') : '');
    const busy = shafts().filter(s => (s.nq || 0) > s.cars.length * 8).sort((a, b) => b.nq - a.nq).slice(0, 3);
    return `<div class="tiles">${GROUPS.map(([c, n, w]) => { const l = catObjs(c), a = avgOf(l); return tile(n, l.length ? `${l.filter(o => o.occ).length} of ${l.length}` : 'None yet', l.length ? w + (a == null ? '' : ', happiness ' + a) : ''); }).join('')}</div>
      <h4>Needs attention</h4>${bad.length || busy.length || more ? '<div class="ppl">' + more + busy.map(s => `<button data-go="${s.id}">${icon('lift')}<span>${SHAFTS[s.type].name}, ${flName(s.bot)} to ${flName(s.top)}<small>${s.nq} people waiting for ${plural(s.cars.length, 'car')}</small></span></button>`).join('') +
        bad.map(o => `<button data-go="${o.id}">${icon('warn')}<span>${esc(objName(o))}, ${flName(o.f)}<small>${cutOff(o) ? 'No way to get there' : o.strikes ? `Unhappy for ${plural(o.strikes, 'day')}, may move out` : `Happiness ${Math.round(rating(o))}`}</small></span></button>`).join('') + '</div>' : '<p class="sub">Nothing right now. Everyone can get around.</p>'}
      <h4>Find someone</h4><input class="name" id="find" placeholder="Type a name" autocomplete="off" value="${esc(findText)}"><div class="ppl" id="found" style="margin-top:8px"></div>`;
  },
  crowd() {
    const L = [...new Set(allObjs().filter(o => isFun(o.type)).map(o => o.type))], t = Math.round(fameTarget()), next = (54 - today() % 28) % 28, fame = k => VENUE[k] ? VENUE[k].fame : SMALL_FAME[k];
    const idea = Object.keys(TYPES).filter(k => isFun(k) && !L.includes(k) && G.stars >= TYPES[k].star).sort((a, b) => fame(b) / TYPES[b].cost ** .3 - fame(a) / TYPES[a].cost ** .3).slice(0, 3);
    return `<div class="tiles">${tile('Fame', Math.round(G.fame), fameWord(G.fame))}${tile('Visitors', G.vis.toLocaleString(), 'on a normal day')}${tile('Today', G.visN.toLocaleString(), 'so far')}</div>
      <p class="sub" style="margin-top:12px">${t > G.fame + 3 ? `What you have now is worth a fame of ${t}, so word is still spreading.` : t < G.fame - 3 ? `Fame is slipping towards ${t}. Fresh shows, happier places and more variety bring it back.` : 'Fame comes from variety first, then from quality and fresh shows. A famous tower pulls in bigger crowds.'} ${next === 0 ? 'Tonight is Lantern Night!' : `Lantern Night, the busiest of all, is in ${plural(next, 'day')}.`}</p>
      <h4>Visitors each day</h4><div id="c5">${soon('Visitor numbers')}</div>
      <h4>Places to go</h4><table><tr><th>Type</th><th>Built</th><th>Guests yesterday</th><th>Happiness</th></tr>${L.sort((a, b) => fame(b) - fame(a)).map(k => { const O = objsOf(k), a = avgOf(O); return `<tr><td>${TYPES[k].name}</td><td>${O.length}</td><td>${O.reduce((s, o) => s + (o.last || 0), 0).toLocaleString()}</td><td>${a == null ? '–' : a}</td></tr>`; }).join('') || '<tr><td colspan="4">Nowhere to go yet.</td></tr>'}</table>
      ${idea.length ? `<h4>New to your tower</h4><div class="btns" style="margin-top:4px">${idea.map(k => `<button class="btn" data-build="${k}">${TYPES[k].name}, ${fmt(TYPES[k].cost)}</button>`).join('')}</div>` : ''}`;
  },
  prices() {
    return `<p class="sub">New rooms start at the price you pick here. High earns more, but fills slowly and tenants are harder to please.</p>` + Object.keys(TYPES).filter(t => priced(t) && G.stars >= TYPES[t].star).map(t => {
      const n = objsOf(t).filter(o => o.tier !== defTier(t) && !(isCat(o, 'condo') && o.occ)).length, unit = priceUnit(t); return `<div class="price"><div><b>${TYPES[t].name}</b><small>${unit === ' sale' ? 'one-time sale' : unit.replace('/', 'per ')}</small>${n ? `<button class="btn" style="min-height:36px;padding:0 12px;font-size:13px;margin-top:6px" data-all="${t}">Apply to ${n} built</button>` : ''}</div><div class="seg">${TIERS.map((nm, i) => `<button data-def="${t}:${i}" class="${i === defTier(t) ? 'on' : ''}" aria-pressed="${i === defTier(t)}"><b>${fmt(tierPrice(t, i))}</b>${nm}</button>`).join('')}</div></div>`;
    }).join('');
  },
  news() { return G.log.length ? `<div class="log">${G.log.map(l => `<div><span>Day ${+l.d}</span><p>${esc(l.text)}</p></div>`).join('')}</div>` : '<p class="sub">Nothing to report yet.</p>'; },
};
function showReports(t = tab, keep) {
  tab = t; const y = keep ? MB.scrollTop : 0; if (innerWidth <= 900) closePanel();
  modal(`<h2>${esc(G.name || 'Skyward')}</h2><div class="tabs" role="tablist">${TABS.map(([k, n]) => `<button role="tab" data-tab="${k}" class="${k === tab ? 'on' : ''}" aria-selected="${k === tab}">${n}</button>`).join('')}</div>${BODY[tab]()}`); MB.scrollTop = y;
  const on = MB.querySelector('.tabs .on'), H = G.hist.slice(-60), D = G.ledger.days.slice(0, 10).reverse(), days = H.map(r => r[0]); on.parentNode.scrollLeft = on.offsetLeft - 60;
  if (tab === 'money') { // towers from the first version kept no history, so work the balance back from the books
    let b = H.map(r => [r[0], r[1]]); if (b.length < 2) { let m = G.money - G.ledger.inc + G.ledger.exp; b = G.ledger.days.map(r => { const v = [r.day, m]; m -= r.inc - r.exp; return v; }).reverse(); }
    if (b.length > 1) chart($('c1'), { days: b.map(r => r[0]), series: [{ name: 'Balance', data: b.map(r => r[1]) }], value: fmt });
  }
  if (tab === 'money' && D.length > 1) chart($('c2'), { days: D.map(r => r.day), bars: true, series: [{ name: 'Income', data: D.map(r => r.inc) }, { name: 'Spending', data: D.map(r => r.exp) }], value: fmt });
  if (tab === 'tower' && H.length > 1) chart($('c3'), { days, series: [{ name: 'Tenants', data: H.map(r => r[2]) }], value: v => v.toLocaleString() });
  if (tab === 'crowd') { const V = H.filter(r => r[6] != null); if (V.length > 1) chart($('c5'), { days: V.map(r => r[0]), series: [{ name: 'Visitors', data: V.map(r => r[6]) }], value: v => v.toLocaleString() }); }
  if (tab === 'tenants') { $('find').oninput = e => { findText = e.target.value; findPeople(); }; findPeople(); }
  if (tab === 'pilot') drawCurve();
  if (tab === 'goals') coachCheck('goals');
}
let foundList = [];
function findPeople() {
  const q = findText.trim().toLowerCase(); foundList = q.length < 2 ? [] : people.filter(p => !p.dead && p.kind !== 'visitor' && p.name.toLowerCase().includes(q)).slice(0, 8);
  $('found').innerHTML = foundList.map((p, i) => `<button data-person="${i}">${avatar(p)}<span>${esc(p.name)}<small>${statusOf(p)}</small></span></button>`).join('') || (q.length > 1 ? '<p class="sub">No tenant has that name.</p>' : '');
}

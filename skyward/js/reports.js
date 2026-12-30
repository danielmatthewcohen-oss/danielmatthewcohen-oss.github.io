'use strict';
/* Dialogs, charts, and the desk: five pages in the column on the right (Today, People, Business, City, Autopilot) and
   Find. The game goes on behind them. More of the pages: aims.js (goals, city, trophies) and brain.js (autopilot). */
const MB = $('modalBox'); let findText = '';
const modalOpen = () => !$('modal').classList.contains('hidden') || !$('ask').classList.contains('hidden');
let closing = 0, armed = false;
function modal(html) { // the title and the way out stay put while the rest scrolls
  if (!armed) clearTimeout(closing); armed = false; const m = html.match(/^\s*<h2>.*?<\/h2>/s), t = m ? m[0] : ''; MB.innerHTML = `<div class="bar">${t || '<span></span>'}<button class="x" data-m="close" aria-label="Close">${icon('x')}</button></div>` + html.slice(t.length); $('modal').classList.remove('hidden'); MB.scrollTop = 0; }
const selfClose = (s = 20) => { clearTimeout(closing); if (G.auto) { armed = true; closing = setTimeout(closeModal, s * 1000); } }; // with autopilot on nobody may be there to press the button
function closeModal() { clearTimeout(closing); $('modal').classList.add('hidden'); MB.innerHTML = ''; }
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
  const W = Math.max(260, el.clientWidth), H = 176, L = 46, R = bars ? 8 : 66, T = 10, B = 24, n = days.length; let lo = 0, hi = 0;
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

// ---------- the desk ----------
const PAGES = [['today', 'Today', 'star'], ['people', 'People', 'people'], ['business', 'Business', 'cash'], ['lab', 'Research', 'flask'], ['city', 'City', 'vote'], ['pilot', 'Autopilot', 'auto']];
const SUBS = { today: [['goals', 'Goals and news'], ['rates', 'Ratings']], business: [['money', 'Money'], ['prices', 'Prices'], ['places', 'Places'], ['rooms', 'Rooms']], city: [['town', 'Around town'], ['cups', 'Trophies']], pilot: [['plan', 'Strategy'], ['learn', 'Learning']] };
const subOf = { today: 'goals', business: 'money', city: 'town', pilot: 'plan' }; // the part of each page that was open last
const OLD = { goals: 'today/goals', needs: 'today/goals#needs', grow: 'today/goals#grow', news: 'today/goals#news', tenants: 'today/rates#happy', rates: 'today/rates', fame: 'today/rates#fame', happy: 'today/rates#happy', lift: 'today/rates#lift', clean: 'today/rates#clean', safe: 'today/rates#safe', crowd: 'today/rates#crowd', cups: 'city/cups', city: 'city/town', money: 'business/money', prices: 'business/prices', places: 'business/places', tower: 'business/rooms', people: 'people', lab: 'lab', fit: 'lab#fit', pilot: 'pilot' }; // short names for places on the desk
const pageY = {}, opened = new Set(); let deskAt = 0, deskMoved = 0;
const deskKey = () => desk + (subOf[desk] ? '/' + subOf[desk] : '');
function showReports(name = 'goals', keep) { // opens the desk at a place: 'goals', 'prices', 'needs' and so on
  const [path, spot] = (OLD[name] || name).split('#'), [p, s] = path.split('/'); if (modalOpen()) closeModal(); if (keep && desk === p) return drawDesk(true); if (s) subOf[p] = s; openDesk(p, spot); if (name === 'goals') coachCheck('goals');
}
let askedFor = '';
function tapPage(name) { // the buttons around the tower: a second tap puts the page away again
  const at = (OLD[name] || name).split('#')[0]; if (panelOpen() && askedFor === name && (deskKey() === at || desk === at)) return closePanel(); showReports(name); askedFor = name;
}
function openDesk(p, spot) {
  askedFor = ''; const pulled = P.classList.contains('tall') && desk !== 'find';
  if (!desk && panelOpen()) stepIn(); if (desk) pageY[deskKey()] = P.scrollTop; if (desk === 'find' && p !== 'find') findText = ''; if (BUILDING()) chooseCat('look');
  desk = p; selected = 0; selPerson = null; follow = null; View.highlight = 0; const find = p === 'find';
  showFrame(`<div class="dk"><div class="grab" aria-hidden="true"></div><button class="x back" data-a="back" aria-label="Back">${icon('left')}</button>${find ? `<input class="name" id="find" placeholder="A name, a place, or a floor" aria-label="Find" autocomplete="off" autocorrect="off" enterkeyhint="search" value="${esc(findText)}">` : `<nav class="pages" role="tablist" aria-label="Pages">${PAGES.map(([k, n, i]) => `<button role="tab" data-page="${k}" class="${k === p ? 'on' : ''}" aria-selected="${k === p}">${icon(i)}<span>${n}</span></button>`).join('')}</nav>`}<button class="x" data-a="close" aria-label="Close">${icon('x')}</button></div><div id="pBody"></div>`);
  P.classList.remove('bare'); P.classList.toggle('tall', find || pulled); drawDesk(); const el = spot && P.querySelector('#at-' + spot); P.scrollTop = el ? el.offsetTop - 62 : 0;
  if (find) { const f = $('find'); f.oninput = () => { findText = f.value; drawDesk(); P.scrollTop = 0; }; f.onblur = () => setTimeout(() => scrollTo(0, 0), 60); if (!matchMedia('(pointer: coarse)').matches) f.focus({ preventScroll: true }); }
}
function drawDesk() {
  deskAt = performance.now(); fixes = []; const b = $('pBody'), S = SUBS[desk], html = (S ? `<div class="seg wide subs" role="tablist">${S.map(([k, n]) => `<button role="tab" data-sub="${k}" class="${subOf[desk] === k ? 'on' : ''}" aria-selected="${subOf[desk] === k}"><b>${n}</b></button>`).join('')}</div>` : '') + BODY[S ? subOf[desk] : desk]();
  if (b._h === html) return; setHTML(b, html); drawCharts();
}
function refreshDesk(force) { // the numbers keep up with the tower, but never while a finger, a chart or the keyboard is busy with the page
  const now = performance.now(), el = document.activeElement; if (!force && (now - deskAt < 2200 || now - deskMoved < 900 || P.querySelector('.tip:not(.hidden)') || (el && el !== document.body && $('pBody').contains(el) && el.matches(':focus-visible')))) return;
  const y = P.scrollTop; drawDesk(); if (P.scrollTop !== y) P.scrollTop = y;
}
P.addEventListener('scroll', () => { deskMoved = performance.now(); }, { passive: true });
function drawCharts() {
  const H = G.hist.slice(-60), D = G.ledger.days.slice(0, 10).reverse(), days = H.map(r => r[0]), num = v => v.toLocaleString();
  if ($('c1')) { // towers from the first version kept no history, so work the balance back from the books
    let b = H.map(r => [r[0], r[1]]); if (b.length < 2) { let m = G.money - G.ledger.inc + G.ledger.exp; b = G.ledger.days.map(r => { const v = [r.day, m]; m -= r.inc - r.exp; return v; }).reverse(); }
    if (b.length > 1) chart($('c1'), { days: b.map(r => r[0]), series: [{ name: 'Balance', data: b.map(r => r[1]) }], value: fmt });
  }
  if ($('c2') && D.length > 1) chart($('c2'), { days: D.map(r => r.day), bars: true, series: [{ name: 'Income', data: D.map(r => r.inc) }, { name: 'Spending', data: D.map(r => r.exp) }], value: fmt });
  if ($('c3') && H.length > 1) chart($('c3'), { days, series: [{ name: 'Tenants', data: H.map(r => r[2]) }], value: num });
  if ($('c5')) { const V = H.filter(r => r[6] != null); if (V.length > 1) chart($('c5'), { days: V.map(r => r[0]), series: [{ name: 'Visitors', data: V.map(r => r[6]) }], value: num }); }
  if ($('c4')) drawCurve(); drawLampics();
}

// ---------- pieces the pages share ----------
const GROUPS = [['office', 'Offices', 'leased'], ['condo', 'Homes', 'sold'], ['hotel', 'Hotel rooms', 'booked']];
const soon = what => `<p class="sub">${what} will appear here after a couple of days.</p>`;
const tile = (l, v, s) => `<div class="tile"><small>${l}</small><b>${v}</b>${s ? `<em>${s}</em>` : ''}</div>`;
const avgOf = l => { const o = l.filter(u => u.ev != null && (u.occ || !TYPES[u.type].cat)); return o.length ? Math.round(o.reduce((a, u) => a + rating(u), 0) / o.length) : null; };
const cutOff = o => o.noAccess && G.tick - o.noAccess < TPH * 3;
const lowest = () => { let b = 0; for (const o of allObjs()) b = Math.min(b, o.bot != null ? o.bot : o.f); return b; };
function towerFloors() { let t = -1; for (const o of allObjs()) t = Math.max(t, o.top != null ? o.top : o.f); return t + 1; }
const h4 = (text, id, more) => `<h4${id ? ` id="at-${id}"` : ''}>${text}${more || ''}</h4>`;
const moreBtn = (k, n) => `<button class="link" data-open="${k}">${opened.has(k) ? 'Show less' : n}</button>`;
const lines = { office: 'Offices', startup: 'Startups', exec: 'Exec Suites', hq: 'Corporate HQs', studio: 'Studios', condo: 'Condos', loft: 'Lofts', family: 'Family Homes', penthouse: 'Penthouses', hotel: 'Hotel Rooms', twin: 'Family Rooms', suite: 'Hotel Suites' };
const manyOf = t => lines[t] || (TYPES[t].name.endsWith('y') ? TYPES[t].name.replace(/y$/, 'ies') : TYPES[t].name.endsWith('s') || t === 'spa' || t === 'parking' ? TYPES[t].name : TYPES[t].name + 's');
const listRow = (go, ic, title, text, dot) => `<button ${go}>${ic.startsWith('<') ? ic : icon(ic)}<span>${title}<small>${text}</small></span>${dot ? `<i class="st" style="background:${dot}"></i>` : ''}</button>`;
const rated = o => o.ev != null && (TYPES[o.type] && TYPES[o.type].cat ? o.occ : isFun(o.type)); // places where happiness means something
function stateOf(o) { // one room in a few words
  if (SHAFTS[o.type]) return `${flName(o.bot)} to ${flName(o.top)}, ${plural(o.cars.length, 'car')}${o.nq > 1 ? `, ${o.nq} people waiting` : ''}`; const T = TYPES[o.type]; if (!T) return flName(o.f);
  const c = T.cat, name = objName(o) === T.name ? '' : T.name + ', '; return name + flName(o.f) + (o.fire ? '. On fire' : o.broke || o.hurt ? '. Closed for repairs' : cutOff(o) ? '. No way to get there' : c && !o.occ ? { office: '. For lease', condo: '. For sale', hotel: '. Free tonight' }[c] : o.show ? `. ${o.show.t}` : rated(o) ? `. Happiness ${Math.round(rating(o))}` : '');
}
const roomRow = o => listRow(`data-go="${o.id}"`, SHAFTS[o.type] ? 'lift' : catIcon(o.type), esc(objName(o)), esc(stateOf(o)), rated(o) ? moodCol(rating(o)) : '');
const catIcon = t => (CATS.find(c => c && c.tools && c.tools.includes(t)) || { icon: 'pin' }).icon;
const personRow = (p, i) => listRow(`data-person="${i}"`, avatar(p), esc(p.name), esc(statusOf(p)));

// ---------- prices ----------
const byMe = t => !G.auto || !!(G.hold && G.hold[t]); // the player looks after the price of this kind of room
function setHold(t, on) { if (typeof holdPrice === 'function') return holdPrice(t, !!on); G.hold = G.hold || {}; if (on) G.hold[t] = 1; else delete G.hold[t]; }
function takePrice(t) { if (byMe(t)) return; setHold(t, 1); showToast(`Autopilot leaves the price of every ${typeName(t).toLowerCase()} to you now`, 'auto'); } // someone set it by hand
const unitWord = t => ({ '/week': 'a week', ' sale': 'once', '/night': 'a night', '/visit': 'a visit' })[priceUnit(t)] || priceUnit(t).replace('/', 'a ');
const PRICED = [['office', 'All offices', ['office']], ['home', 'All homes', ['condo']], ['bed', 'All hotel rooms', ['hotel']], ['ticket', 'All places to go', []]];
const inGroup = i => Object.keys(TYPES).filter(t => priced(t) && G.stars >= TYPES[t].star && (PRICED[i][2].length ? PRICED[i][2].includes(catOf(t)) : !['office', 'condo', 'hotel'].includes(catOf(t))));
const canPrice = o => !(isCat(o, 'condo') && o.occ);
function mixOf(types) { const m = [0, 0, 0]; let empty = 0, away = 0, n = 0; for (const t of types) for (const o of objsOf(t)) { n++; if (!canPrice(o)) continue; m[o.tier || 0]++; if (TYPES[t].cat && !o.occ && (TYPES[t].cat !== 'hotel' || clock() >= 18)) empty++; away += o.away || 0; } return { m, empty, away, n }; }
function setPrice(types, tier) { // everything of this kind, built already or still to come
  let n = 0; for (const t of types) { G.defTier[t] = tier; if (G.auto) setHold(t, 1); for (const o of objsOf(t)) if (canPrice(o)) { o.tier = tier; n++; } } save(); buildTray(); showToast(`${TIERS[tier]} price set${n ? ` on ${plural(n, 'room')}` : ''}. New ones start there too`);
}
function priceRow(types, name, ref, small) {
  const { m, empty, away, n } = mixOf(types), own = types.every(byMe), one = types.length === 1 ? types[0] : '', all = m[0] + m[1] + m[2], sure = own && types.every(t => defTier(t) === defTier(types[0])) ? defTier(types[0]) : -1, tipFor = one && typeof venueTip === 'function' && isFun(one) ? objsOf(one).map(venueTip).find(Boolean) : '';
  const say = n && !all ? 'All sold. This is for the next ones' : tipFor ? tipFor : away ? `Full at busy times: ${away.toLocaleString()} turned away yesterday` : empty > 2 && !small ? `${empty} empty at these prices` : empty > 2 ? `${empty} empty. A lower price fills them sooner` : '';
  return `<div class="price${small ? ' small' : ''}"><div class="pt"><b>${name}</b><small>${one ? `${n ? `${n} built, ` : 'None yet, '}paid ${unitWord(one)}` : `${n} built`}</small></div>${G.auto ? `<button class="whose${own ? ' me' : ''}" data-hold="${ref}" aria-pressed="${own}">${icon(own ? 'look' : 'auto')}${own ? 'I set it' : 'Autopilot'}</button>` : ''}
    <div class="seg wide" role="group" aria-label="Price of ${name.toLowerCase()}">${TIERS.map((t, i) => `<button data-def="${ref}:${i}" class="${i === sure ? 'on' : ''}" aria-pressed="${i === sure}"><b>${one ? fmt(tierPrice(one, i)) : t}</b>${one ? t : all ? `${m[i]} now` : ''}${one && all ? `<i>${m[i]}</i>` : ''}</button>`).join('')}</div>${say ? `<p class="sub">${esc(say)}</p>` : ''}</div>`;
}
const typesFor = ref => ref[0] === '*' ? inGroup(+ref[1]) : [ref];

// ---------- the pages ----------
const BODY = {
  goals() {
    const T = typeof troubles === 'function' ? troubles() : [], all = opened.has('needs'), L = all ? T : T.slice(0, 3), mine = T.filter(t => t.who === 'you').length, log = G.log.filter(l => !/^Autopilot: /.test(l.text)), full = opened.has('news');
    return goalTop() + h4('Needs attention', 'needs', mine ? `<i class="count">${mine}</i>` : '') + (T.length ? L.map(troubleRow).join('') + (T.length > 3 ? moreBtn('needs', `Show all ${T.length}`) : '') : '<p class="sub">Nothing right now. Everyone can get around.</p>')
      + growHTML() + h4('News', 'news') + (log.length ? `<div class="log">${log.slice(0, full ? 120 : 6).map(newsRow).join('')}</div>${log.length > 6 ? moreBtn('news', 'Older news') : ''}` : '<p class="sub">Nothing to report yet.</p>') + goalMore();
  },
  people() {
    foundList = []; const R = typeof castList === 'function' ? castList() : [], sad = allObjs().filter(o => o.occ && o.ev != null && rating(o) < 40).sort((a, b) => rating(a) - rating(b)), all = opened.has('sad');
    return `<button class="findbar" data-page="find">${icon('find')}Find a person, a place or a floor</button><div class="tiles three">${GROUPS.map(([c, n, w]) => { const l = catObjs(c), a = avgOf(l); return tile(n, a == null ? '–' : a, l.length ? `${l.filter(o => o.occ).length} of ${l.length} ${w}` : 'none yet'); }).join('')}</div><p class="sub">Happiness from 0 to 100. ${reach().toLocaleString()} people: ${G.pop.toLocaleString()} live, work or stay here, and about ${G.vis.toLocaleString()} visit on a normal day.</p>`
      + (R.length ? h4('The regulars', 'cast') + `<div class="ppl">${R.map(c => { const o = G.objs[c.room], p = o && o.people && o.people.find(q => q.name === c.name), i = p ? foundList.push(p) - 1 : -1; return listRow(p ? `data-person="${i}"` : o ? `data-go="${o.id}"` : 'disabled', p ? avatar(p) : 'users', `${esc(c.name)} <i class="age">${c.step} of ${c.of}</i>`, esc([c.role, c.line].filter(Boolean).join('. '))); }).join('')}</div>` : '')
      + (sad.length ? h4('Least happy', 'sad') + `<div class="ppl">${sad.slice(0, all ? 40 : 4).map(roomRow).join('')}</div>${sad.length > 4 ? moreBtn('sad', `Show all ${sad.length}`) : ''}` : '') + famHTML();
  },
  find() { return findHTML(); },
  money() {
    const lets = catObjs('office').filter(o => o.occ), fees = catObjs('condo').filter(o => o.occ).reduce((a, o) => a + feeOf(o), 0), plain = lets.reduce((a, o) => a + priceOf(o), 0), loyal = lets.reduce((a, o) => a + rentOf(o), 0) - plain, rent = plain + loyal + fees, left = 7 - today() % 7, by = {}, up = upkeep(), cut = fullUpkeep() - up; for (const o of allObjs()) if (o.earned) { const n = TYPES[o.type].name; by[n] = (by[n] || 0) + o.earned; }
    const top = Object.entries(by).sort((a, b) => b[1] - a[1]);
    return `<div class="tiles three">${tile('In the bank', fmt(G.money))}${tile('Monday\'s rent', fmt(rent), left === 1 ? 'tomorrow' : `in ${left} days`)}${tile('Upkeep a day', fmt(up), cut ? `${fmt(cut)} saved` : '')}</div>
      ${h4('Balance')}<div id="c1">${soon('Your balance')}</div>${h4('Income and spending')}<div id="c2">${soon('Daily totals')}</div><p class="sub">Spending includes construction. Rent arrives each Monday${fees ? `: ${fmt(plain + loyal)} from offices and ${fmt(fees)} in service charges from homes` : ''}.${loyal ? ` ${plural(lets.filter(o => o.loy).length, 'loyal tenant')} add ${fmt(loyal)} of it, because they have been happy here for weeks.` : lets.length ? ' Offices with happiness at 80 or more on a Monday become loyal, and pay a little more each week.' : ''}${typeof loanLine === 'function' && loanLine() ? ' ' + loanLine() : ''}</p>
      ${h4('Day by day')}<table><tr><th>Day</th><th>Income</th><th>Spending</th><th>Net</th></tr><tr><td>Today</td><td>${fmt(G.ledger.inc)}</td><td>${fmt(G.ledger.exp)}</td><td>${fmt(G.ledger.inc - G.ledger.exp)}</td></tr>${G.ledger.days.slice(0, 10).map(r => `<tr><td>${DAYN[(r.day + 6) % 7]}, ${r.day}</td><td>${fmt(r.inc)}</td><td>${fmt(r.exp)}</td><td>${fmt(r.inc - r.exp)}</td></tr>`).join('')}</table>
      ${top.length ? `${h4('Earned by the rooms you have now')}<table>${top.map(([n, v]) => `<tr><td>${n}</td><td>${fmt(v)}</td></tr>`).join('')}</table>` : ''}`;
  },
  prices() {
    return `<p class="sub">High earns more, but rooms fill slowly and people expect more. ${G.auto ? 'Pick a price and autopilot leaves it alone. Tap "I set it" to hand it back.' : 'The small numbers say how many rooms have that price now.'}</p>` + PRICED.map(([ic, n], i) => { const T = inGroup(i), k = 'p' + i, on = opened.has(k); return T.length ? priceRow(T, n, '*' + i) + (on ? T.map(t => priceRow([t], manyOf(t), t, 1)).join('') : '') + moreBtn(k, 'Set each kind') : ''; }).join('');
  },
  places() {
    const V = allObjs().filter(o => isFun(o.type)), L = [...new Set(V.map(o => o.type))], t = Math.round(fameTarget()), next = (54 - today() % 28) % 28, fame = k => VENUE[k] ? VENUE[k].fame : SMALL_FAME[k], old = V.filter(o => o.show && o.show.f <= .5 && !shut(o)).sort((a, b) => a.show.f - b.show.f);
    const idea = Object.keys(TYPES).filter(k => isFun(k) && !L.includes(k) && G.stars >= TYPES[k].star).sort((a, b) => fame(b) / TYPES[b].cost ** .3 - fame(a) / TYPES[a].cost ** .3).slice(0, 3), tips = typeof venueTip === 'function' ? V.map(o => [o, venueTip(o)]).filter(q => q[1]).sort((a, b) => (b[0].away || 0) - (a[0].away || 0)) : [], all = opened.has('tips');
    return `<div class="tiles three">${tile('Fame', Math.round(G.fame), fameWord(G.fame))}${tile('Visitors', G.vis.toLocaleString(), 'on a normal day')}${tile('Today', G.visN.toLocaleString(), 'so far')}</div>
      <p class="sub"><button class="link" data-tab="fame">What fame does, and how to get more</button> ${next === 0 ? 'Tonight is Lantern Night!' : `Lantern Night, the busiest of all, is in ${plural(next, 'day')}.`}</p>
      ${old.length ? h4('Shows getting old') + old.slice(0, 5).map(o => { const S = SHOWS[o.type]; return `<div class="job">${icon('mask')}<span><b>${esc(objName(o))}</b><small>${esc(o.show.t)}. ${freshWord(o.show.f)}.</small></span><span class="two"><button class="btn" data-newshow="${o.id}"${G.money < S.cost[0] ? ' disabled' : ''}>New ${S.word}, ${fmt(S.cost[0])}</button><button class="btn" data-go="${o.id}">Show me</button></span></div>`; }).join('') : ''}
      ${tips.length ? h4('Worth a look') + `<div class="ppl">${tips.slice(0, all ? 40 : 4).map(([o, s]) => listRow(`data-go="${o.id}"`, catIcon(o.type), `${esc(objName(o))}, ${flName(o.f)}`, esc(s))).join('')}</div>${tips.length > 4 ? moreBtn('tips', `Show all ${tips.length}`) : ''}` : ''}
      ${h4('Places to go')}<div class="tb"><div class="tr"><span>Type</span><span>Built</span><span>Guests</span><span>Happy</span></div>${L.sort((a, b) => fame(b) - fame(a)).map(k => { const O = objsOf(k), a = avgOf(O); return `<button class="tr" data-find="${TYPES[k].name}"><span>${TYPES[k].name}</span><span>${O.length}</span><span>${O.reduce((s, o) => s + (o.last || 0), 0).toLocaleString()}</span><span>${a == null ? '–' : a}</span></button>`; }).join('') || '<p class="sub">Nowhere to go yet.</p>'}</div><p class="sub">Guests are yesterday's. Tap a row to see each one.</p>
      ${idea.length ? `${h4('New to your tower')}<div class="btns" style="margin-top:4px">${idea.map(k => `<button class="btn" data-build="${k}">${TYPES[k].name}, ${fmt(TYPES[k].cost)}</button>`).join('')}</div>` : ''}
      ${h4('Visitors each day')}<div id="c5">${soon('Visitor numbers')}</div>`;
  },
  rooms() {
    const cars = shafts().reduce((a, s) => a + s.cars.length, 0), built = Object.keys(TYPES).filter(t => t !== 'lobby' && count(t)), buy = typeof homeBuyers === 'function' ? homeBuyers() : null;
    return `<div class="tiles three">${tile('Tenants', G.pop.toLocaleString())}${tile('Floors', towerFloors(), lowest() < 0 ? `and ${plural(-lowest(), 'basement level')}` : '')}${tile('Elevator cars', cars, `in ${plural(shafts().length, 'shaft')}`)}</div>${buy && buy.full ? `<p class="sub">${buy.sold >= buy.full ? `${plural(buy.sold, 'home')} sold this week, more than there are buyers for. New ones sell for less until Monday.` : `The city buys up to ${buy.full} homes a week at the full price. ${buy.sold} sold since Monday.`}</p>` : ''}
      ${h4('Rooms')}<div class="tb"><div class="tr"><span>Type</span><span>Built</span><span>Filled</span><span>Happy</span></div>${built.map(t => { const l = objsOf(t), a = avgOf(l); return `<button class="tr" data-find="${TYPES[t].name}"><span>${TYPES[t].name}</span><span>${l.length}</span><span>${TYPES[t].cat ? l.filter(o => o.occ).length : '–'}</span><span>${a == null ? '–' : a}</span></button>`; }).join('') || '<p class="sub">Nothing built yet.</p>'}</div>
      ${h4('Elevators')}<div class="ppl">${shafts().slice().sort((a, b) => waitOf(b) - waitOf(a)).slice(0, opened.has('lifts') ? 99 : 4).map(liftRow).join('')}</div>${shafts().length > 4 ? moreBtn('lifts', `Show all ${shafts().length}`) : ''}
      ${h4('Tenants over time')}<div id="c3">${soon('Growth')}</div>`;
  },
};
const waitOf = s => { const w = typeof shaftWait === 'function' ? shaftWait(s) : null; return w && w.n ? w.avg : (s.nq || 0) / 1000; };
const liftRow = s => { const w = typeof shaftWait === 'function' ? shaftWait(s) : null; return listRow(`data-go="${s.id}"`, 'lift', `${SHAFTS[s.type].name}, ${flName(s.bot)} to ${flName(s.top)}`, `${plural(s.cars.length, 'car')}${w && w.n ? `, average wait ${w.avg < 1 ? 'under a minute' : plural(Math.round(w.avg), 'minute')}` : s.nq > 1 ? `, ${s.nq} waiting now` : ''}`); };
const TROUBLE_ICON = { fire: 'flame', broke: 'cash', repair: 'fix', cut: 'stairs', better: 'smile', wait: 'lift', queue: 'lift', price: 'tag', noise: 'bell', pests: 'warn', trash: 'recycle', cramped: 'family', picky: 'crown', dirty: 'bed', sick: 'heat', empty: 'home', shows: 'mask', fit: 'flask' };
function troubleRow(t) {
  const who = { auto: ['auto', 'Autopilot is on it'], better: ['check', 'Getting better'] }[t.who], ids = (t.ids || []).filter(i => G.objs[i]), k = 't' + t.k + ids[0], on = ids.length > 1 && opened.has(k);
  return `<div class="job ${t.who}">${icon(TROUBLE_ICON[t.k] || 'warn')}<span><b>${esc(t.title)}</b><small>${esc(t.detail || '')}</small>${who ? `<em>${icon(who[0])}${who[1]}</em>` : ''}</span><span class="two">${t.fix && t.who !== 'better' ? fixBtn(t.fix, t.who === 'you' ? 'pri' : '') : ''}${ids.length === 1 ? `<button class="btn" data-go="${ids[0]}">Show me</button>` : ids.length ? `<button class="btn" data-open="${k}">${on ? 'Hide them' : `Show all ${ids.length}`}</button>` : ''}</span>${on ? `<div class="ppl">${ids.slice(0, 60).map(i => SHAFTS[G.objs[i].type] ? liftRow(G.objs[i]) : roomRow(G.objs[i])).join('')}</div>` : ''}</div>`;
}
const NEWS_ICON = { family: 'family', birth: 'family', school: 'family', cup: 'trophy', title: 'trophy', star: 'star', vote: 'vote', election: 'vote', fire: 'flame', rescue: 'shield', cast: 'users', team: 'ball', goal: 'check', offer: 'cheers', move: 'home', money: 'coins' }, newsIcon = k => ICON[k] ? k : NEWS_ICON[k] || '';
const newsRow = l => { const go = l.id && G.objs[l.id], inn = `<span>Day ${+l.d}</span><p>${newsIcon(l.k) ? icon(newsIcon(l.k)) : ''}${esc(l.text)}</p>`; return go ? `<button data-go="${+l.id}" class="${l.big ? 'big' : ''}">${inn}</button>` : `<div class="${l.big ? 'big' : ''}">${inn}</div>`; };

// ---------- find ----------
let foundList = [];
const openFind = q => { if (desk && desk !== 'find') { trail.push(here()); } else if (!desk && panelOpen()) { inside = true; stepIn(); inside = false; } findText = q == null ? '' : q; const was = trail; openDesk('find'); trail = was; frameMarks(); };
const CHIPS = [
  ['Unhappy', 'smile', () => allObjs().filter(o => o.occ && o.ev != null && rating(o) < 40).sort((a, b) => rating(a) - rating(b)), 'Nobody is unhappy right now.'],
  ['Longest waits', 'lift', () => shafts().filter(s => s.type !== 'service').sort((a, b) => waitOf(b) - waitOf(a)), 'No elevators yet.'],
  ['Empty rooms', 'home', () => allObjs().filter(o => TYPES[o.type] && ['office', 'condo'].includes(TYPES[o.type].cat) && !o.occ), 'Every office and home is taken.'],
  ['Old shows', 'mask', () => allObjs().filter(o => o.show && o.show.f <= .5).sort((a, b) => a.show.f - b.show.f), 'Every show is still fresh.'],
  ['Busy places', 'ticket', () => allObjs().filter(o => isFun(o.type) && o.last).sort((a, b) => (b.away || 0) - (a.away || 0) || b.last - a.last).slice(0, 20), 'Nobody has been out yet.'],
  ['Families', 'family', () => catObjs('condo').filter(u => u.occ && u.fam && u.fam.m.length > 1).sort((a, b) => b.fam.m.length - a.fam.m.length).slice(0, 30), 'No families yet.'],
];
function floorOf(q) { const m = q.match(/^(?:floor |level )?(b?)(\d{1,3})f?$/); return m ? (m[1] ? -1 : 1) * +m[2] : /^(ground|ground floor|lobby|street|g)$/.test(q) ? 0 : null; }
function findHTML() {
  const q = findText.trim().toLowerCase(), chip = CHIPS.find(c => c[0].toLowerCase() === q); foundList = [];
  if (!q) return `<div class="chips">${CHIPS.map(c => `<button data-find="${c[0]}">${icon(c[1])}${c[0]}</button>`).join('')}</div><p class="sub">Or type part of a name, a kind of room like "cinema", or a floor like "60" or "B2".</p>`;
  if (chip) { const L = chip[2](); return h4(chip[0]) + (L.length ? `<div class="ppl">${L.slice(0, 40).map(o => chip[0] === 'Families' ? listRow(`data-go="${o.id}"`, 'family', esc(famName(o)), `${o.fam.m.length} people, ${flName(o.f)}`) : SHAFTS[o.type] ? liftRow(o) : roomRow(o)).join('')}</div>` : `<p class="sub">${chip[3]}</p>`); }
  const f = floorOf(q), has = s => s && s.toLowerCase().includes(q), rank = s => s.toLowerCase().startsWith(q) ? 0 : 1, out = [], put = (name, L, n = 8) => { if (L.length) out.push(h4(name + (L.length > n ? ` <small>${n} of ${L.length}</small>` : '')) + `<div class="ppl">${L.slice(0, n).join('')}</div>`); };
  if (f != null && f >= MINF && f <= highest()) { const R = allObjs().filter(o => TYPES[o.type] && o.f <= f && topOf(o) >= f).sort((a, b) => a.x - b.x), S = shafts().filter(s => s.bot <= f && s.top >= f && serves(s, f)); put('Floor', [listRow(`data-floor="${f}"`, 'floors', f ? `Go to ${flName(f)}` : 'Go to the ground floor', `${plural(R.length, 'room')}, ${plural(S.length, 'elevator stops here', 'elevators stop here')}`)]); put('On this floor', R.map(roomRow), 20); return out.join(''); }
  const all = allObjs(), kinds = Object.keys(TYPES).filter(t => count(t) && (has(TYPES[t].name) || has(manyOf(t)))); if (q.length < 2) return '<p class="sub">Keep typing.</p>';
  for (const t of kinds.slice(0, 3)) put(manyOf(t), objsOf(t).slice().sort((a, b) => a.f - b.f).map(roomRow), kinds.length === 1 ? 40 : 6);
  if (/^(elev|lift|express|staff elev)/.test(q)) put('Elevators', shafts().filter(s => /^(elev|lift)/.test(q) || has(SHAFTS[s.type].name)).sort((a, b) => waitOf(b) - waitOf(a)).map(liftRow), 40);
  put('Places and businesses', all.filter(o => o.biz && has(o.biz) && objName(o) === o.biz).sort((a, b) => rank(a.biz) - rank(b.biz)).map(roomRow)); put('Households', catObjs('condo').filter(u => u.occ && u.fam && u.fam.m.length > 1 && u.fam.n && has(famName(u))).map(u => listRow(`data-go="${u.id}"`, 'home', esc(famName(u)), `${u.fam.m.length} people, ${flName(u.f)}`)), 4);
  const who = people.filter(p => !p.dead && p.kind !== 'visitor' && has(p.name)).sort((a, b) => rank(a.name) - rank(b.name)); put('People', who.slice(0, 12).map(p => personRow(p, foundList.push(p) - 1)), 12);
  return out.join('') || '<p class="sub">Nothing by that name. Try part of it, a kind of room, or a floor number.</p>';
}
function goFloor(f) { const [sx, sy] = viewShift(), v = homeView(), z = Math.max(cam.z, 16); flyTo(v.x - sx / z, f * 3 + 1.5 + sy / z, z); }

// ---------- taps on a page ----------
function deskClick(t, d) { // true when it was for the desk
  if (d.a) return false; const again = () => { refreshPanel(true); updateHud(); return true; };
  if (d.page) { if (d.page === 'find') openFind(); else if (d.page !== desk) openDesk(d.page); return true; }
  if (d.tab) { showReports(d.tab); return true; } if (d.sub) { pageY[deskKey()] = P.scrollTop; subOf[desk] = d.sub; drawDesk(); P.scrollTop = pageY[deskKey()] || 0; return true; }
  if (d.open) { if (opened.has(d.open)) opened.delete(d.open); else opened.add(d.open); return again(); }
  if (d.find) { if (desk === 'find') { findText = d.find; $('find').value = d.find; drawDesk(); P.scrollTop = 0; } else openFind(d.find); return true; }
  if (d.go) { selectObj(+d.go, true); return true; } if (d.person) { const p = foundList[+d.person]; if (p) selectPerson(p, true); return true; } if (d.floor != null) { goFloor(+d.floor); if (phone()) closePanel(); return true; }
  if (d.fix) { const was = tool; useFix(+d.fix); if (tool !== was) return true; return again(); } if (d.build) { if (G.stars < toolInfo(d.build).star || !HOOK.tool || !HOOK.tool(d.build)) pickTool(d.build); return true; }
  if (d.newshow) { const o = G.objs[+d.newshow]; if (o && newShow(o)) { Sound.play('ooh'); showToast(`${o.show.t} opens at ${objName(o)}`); save(); } return again(); }
  if (d.def) { const [ref, i] = d.def.split(':'); setPrice(typesFor(ref), +i); return again(); }
  if (d.hold) { const T = typesFor(d.hold), on = !T.every(byMe); for (const x of T) setHold(x, on); save(); showToast(on ? 'These prices are yours now' : 'Autopilot sets these prices again', 'auto'); return again(); }
  if (d.sw) { flipSwitch(t, d.sw); return true; }
  if (labClick(d)) return again(); return aimClick(d) || beamClick(d) || pilotClick(d);
}

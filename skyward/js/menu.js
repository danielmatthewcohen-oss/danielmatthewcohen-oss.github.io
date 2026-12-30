'use strict';
/* Menu, tower slots, saving copies, photo mode and the first-time guide. */
const SW = [['fx', 'Sound effects'], ['amb', 'City sounds', 'Traffic, rain and birds'], ['names', 'Business names', 'Signs you can read when you zoom in'], ['aims', 'Goal card', 'What to aim for next, always on screen'], ['rates', 'Ratings card', 'Happiness, fame, waits and more, always on screen'], ['weather', 'Weather', 'Rain, snow and cloudy days'], ['calm', 'Less motion', 'No camera flights or fireworks']];
const VOLS = ['Quiet', 'Medium', 'Loud'];
const tunesHTML = () => `<div class="set wrap tunes"><span>Music<small>Made live as you play, so it works offline too</small></span><div class="tgrid" role="group" aria-label="Music">${[['', ['No music', 'Just the city']], ...Object.entries(TUNES)].map(([k, [n, t]]) => { const on = prefs.mus ? k === (TUNES[prefs.tune] ? prefs.tune : 'day') : !k; return `<button data-tune="${k}" class="${on ? 'on' : ''}" aria-pressed="${on}"><b>${n}</b><small>${t}</small></button>`; }).join('')}</div>${prefs.mus ? `<div class="seg wide" role="group" aria-label="Music volume">${VOLS.map((n, i) => `<button data-vol="${i}" class="${prefs.vol === i ? 'on' : ''}"><b>${n}</b></button>`).join('')}</div>` : ''}</div>`;
function pickTune(k, v) { prefs.mus = !!k; if (k) prefs.tune = k; if (v != null) prefs.vol = v; savePrefs(); Sound.start(); Sound.pickTune(prefs.tune, prefs.vol); Sound.set('mus', prefs.mus); const el = document.querySelector('.tunes'); if (el) el.outerHTML = tunesHTML(); }
const swBtn = ([k, n, t]) => `<button class="set" data-sw="${k}" role="switch" aria-checked="${!!prefs[k]}"><span>${n}${t ? `<small>${t}</small>` : ''}</span><i class="sw${prefs[k] ? ' on' : ''}"></i></button>`;
function flipSwitch(t, k) { const v = prefs[k] = !prefs[k]; savePrefs(); if (k in Sound.on) { Sound.start(); Sound.set(k, v); } t.setAttribute('aria-checked', v); t.querySelector('.sw').classList.toggle('on', v); document.body.classList.toggle('calm', prefs.calm); }
function showMenu() { // what is used most comes first, what can't be taken back comes last
  modal(`<h2>Menu</h2><div class="quick"><button class="btn" data-m="guide">${icon('book')}What everything is</button><button class="btn" data-m="help">${icon('look')}How to play</button><button class="btn" data-m="scen">${icon('medal')}Scenarios</button><button class="btn" data-m="photo">${icon('camera')}Photo mode</button><button class="btn" data-m="new">${icon('spark')}What's new</button></div>
    ${eventsHTML()}
    <h4>Sound</h4><div class="sets">${SW.slice(0, 2).map(swBtn).join('')}</div>${tunesHTML()}
    <h4>Display</h4><div class="sets">${SW.slice(2).map(swBtn).join('')}</div><div class="set wrap"><span>Picture quality<small>Auto keeps things smooth</small></span><div class="seg">${[['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']].map(([k, n]) => `<button data-q="${k}" class="${prefs.quality === k ? 'on' : ''}"><b>${n}</b></button>`).join('')}</div></div>
    <h4>Your towers</h4><div class="slots">${[0, 1, 2].map(i => {
      const d = i === slot ? { name: G.name, tick: G.tick, stars: G.stars, pop: G.pop } : peek(i);
      return `<button class="slot${i === slot ? ' on' : ''}" data-slot="${i}"><b>${d ? esc(d.name || 'Tower ' + (i + 1)) : 'Empty lot'}</b><small>${d ? `Day ${Math.floor(d.tick / TPD) + 1}, ${plural(+d.stars, 'star')}` : 'Tap to start a new tower'}</small>${d && d.pop != null ? `<small>${plural(+d.pop, 'tenant')}</small>` : ''}${i === slot ? '<small>Playing now</small>' : ''}</button>`;
    }).join('')}</div>${scenSlotHTML()}
    <h4>This tower</h4><input class="name" id="tName" maxlength="28" placeholder="Give it a name" aria-label="Tower name" autocomplete="off" value="${esc(G.name || '')}">
    <div class="btns"><button class="btn" data-m="export">${icon('save')}Save a copy</button><button class="btn" data-m="import">${icon('load')}Open a copy</button><button class="btn red" data-m="restart">Start over</button></div><p class="sub" style="margin-top:9px">Towers are kept on this device only. Save a copy to move one to another device.</p>
    ${offlineHTML()}`);
  $('tName').oninput = e => { G.name = e.target.value.trim(); }; $('tName').onchange = save; if (OFF.s !== 'ready') checkOffline();
}
const HOW = [
  ['floors', 'Build', 'Pick a room, then tap a floor where it glows. Drag to fill a whole block. Every floor needs something under it. Rooms fit behind elevators too.'],
  ['lift', 'Keep people moving', 'Drag an elevator through the floors it should serve, then tap it to add cars. Long waits are what upsets people most.'],
  ['cash', 'Get paid', 'Offices pay every Monday, homes sell once, hotel rooms earn each night, and places to go earn per visitor.'],
  ['tag', 'Set prices', 'High earns more, but rooms fill slowly and people expect more. All prices are on the Business page.'],
  ['heat', 'Keep people happy', 'After three bad days in a row, tenants move out. Tap a room to see what bothers them and what would help. The heart button colors every room.'],
  ['ticket', 'Bring in the city', 'Places to go make the tower famous, and variety counts most. Fame brings visitors, and every new level of it pays a bonus. Tap Fame on the left to see how to get more.'],
  ['shield', 'Hire staff', 'Cleaners, guards, a clinic and recycling keep a big tower running.'],
  ['dig', 'Go underground', 'Fifteen levels in three layers: places to go out near the street, machines below them, and labs, a vault and a cavern at the bottom. Rooms do best in their own layer. Old things are buried in the rock, so dig them out.'],
  ['flask', 'Invent upgrades', 'Scientists in a Research Lab work out better versions of everything: quieter offices, bigger elevator cars, shows that stay fresh. You choose what comes next on the Research page, and fit it to the rooms you have.'],
  ['star', 'Aim for something', 'Stars unlock new rooms. The fourth and fifth hang on one night with a VIP. After five stars come titles. Permits for more floors, up to 250, and the lots next door are for sale from three stars.'],
  ['vote', 'Join the city', 'A home team, a mayor, families and regulars all have their own stories. Find them on the City and People pages.'],
  ['cheers', 'Expect surprises', 'Offers, storms and fires come by now and then. Choose how often in the menu, or turn them off.'],
  ['auto', 'Let it run', 'Autopilot builds and runs the tower for you. Prices you set yourself stay as they are.'],
  ['look', 'Get around', 'Drag to move, pinch to zoom, double-tap to jump in close. While building, move with two fingers. Tap anyone to follow them.'],
];
const KEYS = [['G', 'Today'], ['P', 'Prices'], ['F', 'Find'], ['B', 'Build'], ['M', 'Menu'], ['V', 'Colors by happiness'], ['H', 'Whole tower'], ['Z', 'Undo'], ['Space', 'Pause'], ['1 to 4', 'Speed'], ['Esc', 'Close']];
function showHelp() {
  modal(`<h2>How to play</h2><div class="how">${HOW.map(([i, t, d]) => `<div><span class="ic">${icon(i)}</span><p><b>${t}</b><br>${d}</p></div>`).join('')}</div>${note('Homes and hotel rooms dislike noise from clubs, bowling, arcades and ballrooms right beside, above or below them. Express elevators stop only at the ground, every 10th floor and their ends.', 1)}${matchMedia('(any-pointer: fine)').matches ? `<h4>Keys</h4><div class="keys">${KEYS.map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join('')}</div>` : ''}<div class="btns"><button class="btn pri gr" data-m="close">Got it</button><button class="btn gr" data-m="guide">${icon('book')}What everything is</button></div>`);
}
function showWin() {
  fireworks(26); selfClose();
  modal(`<h2>A five-star landmark</h2><p style="margin-top:10px">${esc(G.name || 'Skyward')} is now one of the great towers of the skyline.</p><div class="tiles" style="margin-top:16px">${tile('Days', Math.floor(G.tick / TPD) + 1)}${tile('Tenants', G.pop.toLocaleString())}${tile('Floors', towerFloors())}</div><h4>New to build</h4><div class="why">${Object.values(TYPES).concat(Object.values(SHAFTS)).filter(t => t.star === 5).map(t => `<span class="tag"><b>${t.name}</b></span>`).join('')}</div><p class="sub" style="margin-top:10px">The city also sells you permits to go higher, and the lots next door. They are on the Today page.</p><div class="btns"><button class="btn pri gr" data-m="close">Keep building</button><button class="btn gr" data-m="photo">${icon('camera')}Take a picture</button></div>`);
}
function showIcon() {
  selfClose(); modal(`<h2>A skyline icon</h2><p style="margin-top:10px">${esc(G.name || 'Skyward')} is on every postcard of the city now. It isn't the end: the next title is ${esc(nextTitle().name)}, and the city will sell you permits to go higher.</p><div class="tiles" style="margin-top:16px">${tile('Days', Math.floor(G.tick / TPD) + 1)}${tile('People', reach().toLocaleString())}${tile('Fame', Math.round(G.fame), fameWord(G.fame))}</div><div class="btns"><button class="btn pri gr" data-m="close">Keep building</button><button class="btn gr" data-m="photo">${icon('camera')}Take a picture</button></div>`);
}
function useTower(i) { save(); closePanel(); slot = i; prefs.slot = i; savePrefs(); if (!load()) { newGame(); likeLastTime(); speed = firstSpeed(); save(); } afterLoad(true); }
const firstSpeed = () => typeof START_SPEED === 'undefined' ? 1 : START_SPEED;
const pickTool = t => { const c = CATS.find(q => q && q.tools && q.tools.includes(t)); lastTool[c.id] = t; openCat = ''; chooseCat(c.id); };

MB.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return; const d = t.dataset; Sound.play('tap');
  switch (d.m) {
    case 'close': return closeModal(); case 'help': return showHelp(); case 'guide': return showGuide(); case 'scen': return showScenarios(); case 'offline': return checkOffline(true); case 'install': return installApp(); case 'export': return exportTower(); case 'import': return $('file').click();
    case 'photo': closeModal(); return startPhoto(); case 'new': return whatsNew(true);
    case 'restart': return ask('Start over?', 'This tower will be erased and replaced with an empty lot. Your other towers are not affected.', 'Erase and start over', () => { const again = slot === SCEN_SLOT && G.sc && G.sc.id; closeModal(); closePanel(); if (again) return startScenario(again); newGame(); likeLastTime(); speed = firstSpeed(); save(); afterLoad(true); });
  }
  if (d.tab) return showReports(d.tab);
  if (d.slot != null) { if (+d.slot === slot) return; closeModal(); return useTower(+d.slot); }
  if (d.sw) return flipSwitch(t, d.sw); if (d.tune != null) return pickTune(d.tune); if (d.vol) return pickTune(prefs.tune, +d.vol);
  if (eventsClick(d)) { const y = MB.scrollTop; showMenu(); MB.scrollTop = y; return; }
  if (d.q) { prefs.quality = d.q; savePrefs(); applyQuality(); t.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === t)); }
});

// ---------- moving a tower between devices ----------
async function shareFile(blob, name, title) { // the share sheet on iPad, a download elsewhere
  const f = new File([blob], name, { type: blob.type });
  if (navigator.maxTouchPoints > 1 && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const fileBase = () => (G.name || 'skyward').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'skyward';
function exportTower() { shareFile(new Blob([JSON.stringify(snapshot())], { type: 'application/json' }), `${fileBase()}-day-${Math.floor(G.tick / TPD) + 1}.json`, 'Skyward tower'); }
const isInt = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, num0 = v => Number.isFinite(+v) ? +v : 0;
function cleanSave(d) { // a file can hold anything, so check it before letting it in
  if (!d || d.v !== 1 || !Array.isArray(d.objs) || !Array.isArray(d.slabs) || d.objs.length > 24000 || !Number.isFinite(d.money) || !isInt(d.tick, 0, 1e9) || !isInt(d.stars, 1, 5)) return null;
  const used = new Set(); let max = 0;
  for (const o of d.objs) {
    if (o && o.type === 'data') { o.type = 'lab'; o.occ = false; }
    if (!o || !isInt(o.id, 1, 1e7) || used.has(o.id) || !isInt(o.x, X0, X1 - 1) || !isInt(o.w, 1, X1 - X0) || o.x + o.w > X1) return null; used.add(o.id); max = Math.max(max, o.id);
    if (Object.hasOwn(SHAFTS, o.type)) { if (!isInt(o.bot, MINF, MAXF) || !isInt(o.top, o.bot, MAXF)) return null; o.w = 3; o.cars = clamp(Math.floor(num0(o.cars)) || 1, 1, 8); o.fast = o.fast ? 1 : 0; o.rest = clamp(Math.round(num0(o.rest)), -1, 1); for (const k of ['jam', 'fix', 'fx']) o[k] = clamp(Math.round(num0(o[k])), 0, 1e9); o.skip = Array.isArray(o.skip) ? [...new Set(o.skip.filter(f => isInt(f, o.bot, o.top)))] : []; if (o.top - o.bot + 1 - o.skip.length < 2) o.skip = []; if (o.up != null) o.up = clamp(Math.round(num0(o.up)), 0, 3); continue; }
    if (!(Object.hasOwn(TYPES, o.type) || o.type === 'stairs' || o.type === 'escal') || !isInt(o.f, MINF, MAXF)) return null;
    if (o.h != null) { if (!(TYPES[o.type] && TYPES[o.type].h && isInt(o.h, 2, 3)) || o.f + o.h - 1 > MAXF) delete o.h; }
    if (o.tier != null && !isInt(o.tier, 0, 2)) o.tier = 0; if (o.ev != null) o.ev = clamp(num0(o.ev), 0, 100); for (const k of ['strikes', 'earned', 'soldFor', 'nth']) if (o[k] != null) o[k] = num0(o[k]);
    if (Array.isArray(o.names)) o.names = o.names.slice(0, 20).map(n => String(n).slice(0, 60)); else delete o.names; tidyUp(o); if (o.biz) o.biz = String(o.biz).slice(0, 60);
  }
  if (d.slabs.some(s => !Array.isArray(s) || !isInt(s[0], MINF, MAXF) || !isInt(s[1], X0, X1 - 1) || !isInt(s[2], 1, X1 - s[1]))) return null;
  const L = d.ledger || {}, list = v => Array.isArray(v) ? v.filter(Boolean) : [], dt = {}; d.ledger = { inc: num0(L.inc), exp: num0(L.exp), gift: num0(L.gift), n: num0(L.n), days: list(L.days).slice(0, 14).map(r => ({ day: num0(r.day), inc: num0(r.inc), exp: num0(r.exp), gift: num0(r.gift), n: num0(r.n) })) };
  d.log = list(d.log).slice(0, 120).map(l => { const r = { d: num0(l.d), text: String(l.text).slice(0, 300) }; if (typeof l.k === 'string') r.k = l.k.slice(0, 16); if (isInt(l.id, 1, 1e7)) r.id = l.id; if (l.big) r.big = 1; return r; }); d.hist = list(d.hist).filter(Array.isArray).slice(-240).map(r => Array.from({ length: clamp(r.length, 6, 8) }, (_, i) => num0(r[i])));
  for (const t in TYPES) if (d.defTier && isInt(d.defTier[t], 0, 2)) dt[t] = d.defTier[t]; d.defTier = dt; d.nextId = Math.max(num0(d.nextId), max + 1); d.name = String(d.name || '').slice(0, 28); d.speed = isInt(d.speed, 0, 4) ? d.speed : 1; return d;
}
$('file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; let d = null; try { d = cleanSave(JSON.parse(await f.text())); } catch (_) {}
  if (!d) return showToast('That file is not a Skyward tower', 'bad');
  ask('Open this tower?', `It will replace the tower you are playing now, ${G.name || 'Tower ' + (slot + 1)}. To keep both, cancel and switch to an empty lot first.`, 'Replace it', () => { closeModal(); closePanel(); load(d); save(); afterLoad(true); });
};

// ---------- photo mode ----------
let photoHour = null, wantShot = false;
function startPhoto() { closePanel(); chooseCat('look'); document.body.classList.add('shoot'); $('photo').classList.remove('hidden'); $('phTime').value = (G.tick % TPD) / TPH; }
function endPhoto() { document.body.classList.remove('shoot'); $('photo').classList.add('hidden'); photoHour = null; }
$('phShot').innerHTML = icon('camera') + 'Take picture'; $('phShot').onclick = () => { Sound.play('shutter'); wantShot = true; }; $('phDone').onclick = endPhoto; $('phTime').oninput = e => { photoHour = +e.target.value; };
function takeShot() { wantShot = false; cv.toBlob(b => { if (b) shareFile(b, `${fileBase()}.jpg`, G.name || 'Skyward'); }, 'image/jpeg', .93); }

// ---------- first steps ----------
const STEPS = [
  { t: 'Start with an elevator', p: 'Choose Elevators, then drag from the middle of your lobby up five or six floors.', on: '#cats [data-c="travel"]', ok: () => shafts().length > 0 || count('stairs') > 0 },
  { t: 'Add some offices', p: 'Choose Offices, then drag beside the elevator to fill a block of them. They pay rent every Monday.', on: '#cats [data-c="office"]', ok: () => countCat('office') >= 3 },
  { t: 'Let time pass', p: 'Your first tenants move in during the day. The arrows at the top make time go faster.', on: '#speeds [data-s="3"]', ok: () => G.pop > 0 },
  { t: 'Aim for the next star', p: 'Tap the stars to see what your tower needs. Or tap the robot, and autopilot builds for you.', on: '#bGoals', ok: () => false },
];
let coach = -1;
function startCoach() { stopCoach(false); if (!prefs.coached && allObjs().length < 2) { coach = 0; drawCoach(); } }
function stopCoach(done = true) { coach = -1; $('coach').classList.add('hidden'); pulse(); if (done) { prefs.coached = true; savePrefs(); } }
function drawCoach() {
  const s = STEPS[coach]; $('coach').innerHTML = `<b>${s.t}</b><p>${s.p}</p><div class="dots">${STEPS.map((_, i) => `<i class="${i <= coach ? 'on' : ''}"></i>`).join('')}<button>Skip</button></div>`;
  $('coach').classList.remove('hidden'); $('coach').querySelector('button').onclick = () => stopCoach(); pulse();
}
function pulse() { const s = STEPS[coach], e = s && document.querySelector(s.on); for (const q of document.querySelectorAll('.pulse')) if (q !== e) q.classList.remove('pulse'); if (e) e.classList.toggle('pulse', !e.classList.contains('on')); }
function coachCheck(ev) {
  if (coach < 0) return; if (ev === 'goals') { if (coach === STEPS.length - 1) stopCoach(); return; }
  let moved = false; while (coach < STEPS.length - 1 && STEPS[coach].ok()) { coach++; moved = true; } if (moved) { Sound.play('coin'); drawCoach(); } else pulse();
}

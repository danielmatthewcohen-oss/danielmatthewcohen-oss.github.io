'use strict';
/* Interface basics: icons, settings, top bar, messages and the build dock. */
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// small stand-ins for iPads a few versions behind
if (!Object.hasOwn) Object.hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };
const plural = (n, w, many) => n.toLocaleString() + ' ' + (n === 1 ? w : many || w + 's');

// ---------- icons (24 x 24 line drawings) ----------
const ICON = {
  music: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  flask: '<path d="M9.5 3h5M10.5 3v6.2L5.2 18a2 2 0 0 0 1.7 3h10.2a2 2 0 0 0 1.7-3l-5.3-8.8V3M7.8 14.5h8.4"/>',
  helipad: '<circle cx="12" cy="12" r="9"/><path d="M9.2 8v8M14.8 8v8M9.2 12h5.6"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>',
  p1: '<path d="M8 5.5v13l10-6.5z" fill="currentColor"/>',
  p2: '<path d="M4 6v12l8-6zM12.5 6v12l8-6z" fill="currentColor"/>',
  p3: '<path d="M2 7v10l6.5-5zM8.8 7v10l6.5-5zM15.5 7v10l6.5-5z" fill="currentColor"/>',
  p4: '<path d="M13 2.5 5 13.5h6l-1 8 8.5-11.5h-6z" fill="currentColor"/>',
  auto: '<rect x="4.5" y="8" width="15" height="11" rx="3.5"/><path d="M12 8V4.5M9 13v1.5M15 13v1.5M2.5 12v3M21.5 12v3"/><circle cx="12" cy="3.8" r="1"/>',
  heat: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z"/>',
  undo: '<path d="M8 5 4 9l4 4"/><path d="M4 9h10a5.5 5.5 0 0 1 0 11h-3"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  star: '<path d="m12 3 2.7 5.7 6.2.8-4.5 4.3 1.1 6.2L12 17l-5.5 3 1.1-6.2L3.1 9.5l6.2-.8z"/>',
  cash: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 12h.01M17.5 12h.01"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.2 2"/>',
  people: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.4-3.4 2.6-5.2 5.5-5.2s5.1 1.8 5.5 5.2M15.5 5.7a3 3 0 0 1 0 5.6M17 14.2c2 .6 3.2 2.2 3.5 4.8"/>',
  smile: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.2c1.8 2.2 5.2 2.2 7 0M9 9.8v.01M15 9.8v.01"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  look: '<path d="M9 11V5.7a1.6 1.6 0 0 1 3.2 0V10l5 1.2c1.3.3 2 1.3 1.8 2.6l-.6 3.7a3.5 3.5 0 0 1-3.5 3h-2.7c-1 0-1.9-.4-2.6-1.2L5.5 14.8c-.6-.7-.5-1.6.1-2.1.6-.5 1.5-.4 2 .2L9 14.3"/>',
  floors: '<path d="M3.5 8 12 4l8.5 4L12 12zM3.5 12l8.5 4 8.5-4M3.5 16l8.5 4 8.5-4"/>',
  lift: '<rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M12 3.5v17M8.5 13.5l0 0M7.5 11l1.2-1.6L9.9 11M14.1 13l1.2 1.6 1.2-1.6"/>',
  office: '<rect x="3.5" y="8" width="17" height="11.5" rx="2.5"/><path d="M9 8V6.5A2 2 0 0 1 11 4.5h2a2 2 0 0 1 2 2V8M3.5 13h17M12 12v2"/>',
  home: '<path d="M4 11.2 12 4.5l8 6.7M6 9.8V19.5h12V9.8M10 19.5v-5h4v5"/>',
  hotel: '<path d="M3.5 19V6.5M3.5 16h17M20.5 19v-5.5a3 3 0 0 0-3-3H10V16"/><circle cx="6.8" cy="12" r="1.7"/>',
  shop: '<path d="M5.5 8.5h13l1 11h-15zM8.8 11V7.2a3.2 3.2 0 0 1 6.4 0V11"/>',
  del: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.9 12.5h9.2L17.5 7M10.2 11v5M13.8 11v5"/>',
  lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  warn: '<path d="M12 4 2.8 19.5h18.4zM12 10v4.2M12 16.9v.01"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.01"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4"/>',
  check: '<circle cx="12" cy="12" r="8.5"/><path d="m8.3 12.3 2.6 2.5 4.8-5.3"/>',
  ring: '<circle cx="12" cy="12" r="8.5"/>',
  plus: '<path d="M12 5.5v13M5.5 12h13"/>', minus: '<path d="M5.5 12h13"/>', up: '<path d="M12 19V5.5M6.5 11 12 5.5 17.5 11"/>', down: '<path d="M12 5v13.5M6.5 13l5.5 5.5 5.5-5.5"/>',
  eye: '<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  pin: '<path d="M12 21s6.5-6.2 6.5-11a6.5 6.5 0 0 0-13 0c0 4.8 6.5 11 6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  camera: '<path d="M4 8.5h3.5L9 6h6l1.5 2.5H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.3" r="3.3"/>',
  book: '<path d="M12 6.5C10 5 7.5 4.5 4 4.5v13c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2v-13c-3.5 0-6 .5-8 2zM12 6.5v13"/>',
  tag: '<path d="M4 4.5h7.5l8.5 8.5-7.5 7.5L4 12z"/><path d="M8 8.5v.01"/>',
  save: '<path d="M12 4v10.5M7.5 10.5l4.5 4.5 4.5-4.5M4.5 19.5h15"/>', load: '<path d="M12 15V4.5M7.5 9 12 4.5 16.5 9M4.5 19.5h15"/>',
  stairs: '<path d="M3.5 19.5h4.3v-4.3h4.3V11h4.3V6.7h4.1"/>',
  tower: '<path d="M7 20V4.5h7V20M14 10h4.5v10M3.5 20h17M10 8h1M10 11.5h1M10 15h1"/>',
  twins: '<path d="M4.5 20V6h5.5v14M14 20V3.8h5.5V20M10 12h4M2.8 20h18.4"/>',
  bed: '<path d="M3.5 19V6.5M3.5 16h17M20.5 19v-5.5a3 3 0 0 0-3-3H10V16"/><circle cx="6.8" cy="12" r="1.7"/>',
  users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.4-3.4 2.6-5.2 5.5-5.2s5.1 1.8 5.5 5.2M15.5 5.7a3 3 0 0 1 0 5.6M17.2 14.2c1.9.7 3 2.3 3.3 4.8"/>',
  mask: '<path d="M4 5.2c5 1.900 11 1.900 16 0v6.600c0 5-4 8.200-8 8.200s-8-3.200-8-8.200z"/><path d="M8 10.600c.8-.9 2.100-.9 2.900 0M13.100 10.600c.8-.9 2.100-.9 2.900 0M8.700 14.300c1.800 2.100 4.800 2.100 6.600 0"/>',
  ticket: '<path d="M3.500 7h17v3.200a1.900 1.900 0 0 0 0 3.600V17h-17v-3.200a1.900 1.900 0 0 0 0-3.600z"/><path d="M14.500 9.500v.01M14.500 12v.01M14.500 14.500v.01"/>',
  cup: '<path d="M5 9h11v5.500a4.500 4.500 0 0 1-4.500 4.500h-2A4.500 4.500 0 0 1 5 14.500zM16 10.500h1.500a2.300 2.300 0 0 1 0 4.600H16M8.500 3.500v2.500M12.500 3.500v2.500"/>',
  shield: '<path d="M12 3.500 5 6.200v5.300c0 4.400 2.900 7.400 7 9 4.100-1.600 7-4.600 7-9V6.200z"/><path d="m9 12 2.200 2.200 4-4.200"/>',
  flame: '<path d="M12.300 3c.6 3.700 5.200 5.500 5.200 10.500a5.500 5.500 0 0 1-11 .2c0-2.300 1.100-3.900 2.400-5.100.2 1.400.9 2.300 1.900 2.600-.3-2.900.1-5.900 1.500-8.200z"/>',
  fix: '<path d="m4.500 19.500 7-7M10.700 10a4.700 4.700 0 0 1 6-5.800l-2.800 2.800 3 3 2.800-2.800a4.700 4.700 0 0 1-5.800 6"/>',
  dig: '<path d="M4 4.500h16M12 8v11.500M7 14.500l5 5 5-5M4 9h2.500M17.500 9H20"/>',
  crown: '<path d="M4 17.500 3 8l5 3.500L12 5l4 6.500L21 8l-1 9.500z"/>',
  quake: '<path d="M2.500 12.500h4l2-6 3.500 12 3-9.500 1.800 3.500H21.500"/>',
  drop: '<path d="M12 3.500c3.600 4.300 5.600 7.300 5.600 10.100a5.600 5.600 0 0 1-11.200 0C6.400 10.800 8.400 7.800 12 3.500z"/><path d="M9.300 14.200a2.700 2.700 0 0 0 2.500 2.500"/>',
  storm: '<path d="M7 14.500a4 4 0 0 1 .3-8 5.200 5.200 0 0 1 9.900 1.300A3.400 3.400 0 0 1 17 14.500"/><path d="M12.800 10.500 9.800 15.500h4.200l-2.600 5"/>',
  cheers: '<path d="M4.500 4.500 9.500 3l1.500 5.500a3.100 3.100 0 0 1-6 1.600zM8.800 12.200l1.700 6.500M8 19.500l5-1.400M19.500 7l-4.200-1.200-1.300 5a2.700 2.700 0 0 0 5.200 1.400zM16 13.200l-1.300 5M12.800 19l4.300 1.200"/>',
  film: '<path d="M3.500 10h17v9.500h-17zM3.500 10l-.7-3.200 16.400-3.600.7 3.200zM8 5.700l2.300 3M13.200 4.500l2.300 3"/>',
  flag: '<path d="M5 21V4M5 4.500c4-2 7.500 2 14 0v9c-6.500 2-10-2-14 0"/>',
  spark: '<path d="M3.500 17.500 9.500 11l4 4 7-8M15.500 6.500h5.500V12"/>',
  gift: '<path d="M4 11h16v9.500H4zM3 7.500h18V11H3zM12 7.500v13M12 7.500C10 3 6 3.500 7 6.300c.4 1 2.500 1.200 5 1.200zM12 7.500c2-4.500 6-4 5-1.200-.4 1-2.500 1.200-5 1.200z"/>',
  bolt: '<path d="M13 3 5.5 13.5H11L10 21l8.5-11.5h-6z"/>',
  trophy: '<path d="M7.500 4h9v6a4.500 4.500 0 0 1-9 0zM7.500 5.500h-3c0 3.200 1 4.700 3.200 5M16.500 5.500h3c0 3.200-1 4.700-3.200 5M12 14.500v3M8.300 20.300h7.400M9.700 17.500h4.600v2.800H9.700z"/>',
  medal: '<circle cx="12" cy="15.300" r="5"/><path d="M9.200 11 6 3.500h3.800L12 8.700l2.200-5.200H18L14.800 11M12 13.300v4"/>',
  ball: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500v17M6 6c3 3.200 3 8.800 0 12M18 6c-3 3.200-3 8.800 0 12"/>',
  vote: '<path d="M7 12H4v8h16v-8h-3M7 15V4h10v11M9.700 9l1.700 1.700L14.600 7.300M4 15h16"/>',
  family: '<circle cx="7" cy="6.500" r="2.600"/><circle cx="17" cy="6.500" r="2.600"/><circle cx="12" cy="13" r="2"/><path d="M2.800 18.500V15a4 4 0 0 1 5.700-3.600M21.200 18.500V15a4 4 0 0 0-5.700-3.600M8.500 20.500c0-2.400 1.400-3.700 3.500-3.700s3.500 1.300 3.500 3.700"/>',
  train: '<rect x="5.500" y="3.500" width="13" height="13" rx="3"/><path d="M5.500 10.500h13M9 13.500v.01M15 13.500v.01M8.700 16.500l-2.500 4M15.300 16.500l2.500 4"/>',
  coins: '<circle cx="9" cy="9.300" r="5.600"/><path d="M14.600 8.200a5.600 5.600 0 1 1-5.400 9.500M9 6.800v5M7.300 8.200 9 6.800l1.700 1.400"/>',
  crane: '<path d="M7.500 20.500v-17M4.500 20.500h6M3 7h17.500M7.500 3.500 17.500 7M4 7v3.500M18 7v5M16.200 12h3.600v3.300h-3.600z"/>',
  globe: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c2.700 2.500 3.700 5.300 3.700 8.500s-1 6-3.700 8.500c-2.700-2.500-3.700-5.300-3.700-8.500s1-6 3.700-8.500z"/>',
  tree: '<path d="M12 20.500v-5M12 3.500 6.500 10H9l-3.700 5h13.400L15 10h2.500z"/>',
  recycle: '<path d="m8.300 8.200 3.700-5 3.700 5M6.500 10.500 3.600 16a2 2 0 0 0 1.800 3H9M17.500 10.500l2.900 5.500a2 2 0 0 1-1.800 3H14M16.300 16.700 14 19l2.300 2.300M4 11.200l2.700-.8.700 2.700"/>',
};
ICON.find = '<circle cx="10.500" cy="10.500" r="6"/><path d="m15 15 5 5"/>'; ICON.left = '<path d="M19 12H5.500M11 6.500 5.500 12l5.500 5.500"/>'; ICON.go = '<path d="m9.500 6 6 6-6 6"/>';
ICON.heart = ICON.heat; ICON.briefcase = ICON.office;
const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ''}</svg>`;

// ---------- settings kept on this device ----------
const PKEY = 'skyward-prefs';
const prefs = Object.assign({ fx: true, amb: true, mus: false, tune: 'day', vol: 1, weather: true, names: true, calm: false, quality: 'auto', coached: false, slot: 0, practice: true, think: true, aims: true, rates: true, alerts: 'key', strat: '' }, (() => { try { return JSON.parse(localStorage.getItem(PKEY) || '{}'); } catch (e) { return {}; } })());
const savePrefs = () => { try { localStorage.setItem(PKEY, JSON.stringify(prefs)); } catch (e) {} };
const calm = () => prefs.calm || matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- messages ----------
const TOAST_ICON = { bad: 'x', warn: 'warn', auto: 'auto', big: 'star' };
let quietTill = 0, held3 = [], lastToast = null; // during a celebration nothing else asks for attention
function holdCards(ms) { const t = performance.now() + ms; if (t <= quietTill) return; quietTill = t; setTimeout(() => { if (performance.now() < quietTill - 30) return; const L = held3; held3 = []; for (const q of L) showToast(...q); }, ms + 40); }
function showToast(text, kind = '', o = {}) { // o: an icon, a second line, and what a tap does
  if (kind === 'big' && text[0] === '★') { if (typeof starMoment === 'function') return; holdCards(6000); } // the celebration says it better
  if (kind !== 'big' && kind !== 'bad' && performance.now() < quietTill) { held3.push([text, kind, o]); if (held3.length > 2) held3.shift(); return; }
  const box = $('toasts'), quiet = kind === 'auto' || kind === 'warn' || kind === 'news' || !kind;
  if (kind === 'bad') Sound.play('bad');
  if (kind === 'bad') for (const t of [...box.children]) if (t.dataset.k === 'bad') t.remove(); // only the latest reason matters
  if (quiet && box.childElementCount >= (speed >= 4 ? 1 : 3)) { const old = [...box.children].find(t => t.dataset.k !== 'big'); if (!old) return; old.remove(); }
  const el = document.createElement('div'); el.className = 'toast ' + kind; el.dataset.k = kind;
  el.innerHTML = icon(o.ic || TOAST_ICON[kind] || 'bell') + '<span></span>'; el.lastChild.textContent = text; if (o.more) { const m = document.createElement('small'); m.textContent = o.more; el.lastChild.append(m); } if (o.go) toastGo(el, o.go); box.append(el); lastToast = el;
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, kind === 'big' ? 6500 : kind === 'bad' ? 2200 : kind === 'news' || o.go ? 6000 : 3600); return el;
}
function toastGo(el, go) { if (!el) return; el.classList.add('tap'); el.insertAdjacentHTML('beforeend', icon('go')); el.onclick = () => { Sound.play('tap'); el.remove(); go(); }; }

// ---------- top bar ----------
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const setHTML = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } }; // touch the page only when something changed
const clockText = () => { const m = Math.floor((G.tick % TPD) / 6), h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60 - m % 5).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
let moodAvg = 0, moodAt = -1;
function averageMood() { // at most twice a second
  const t = Math.floor(performance.now() / 500); if (t === moodAt) return moodAvg; moodAt = t;
  let s = 0, n = 0; for (const o of allObjs()) if (o.occ && o.ev != null) { s += rating(o); n++; }
  return moodAvg = n ? s / n : 0;
}
const moodWord = r => r >= 70 ? 'Happy' : r >= 40 ? 'Getting by' : 'Unhappy';
const moodCol = r => r >= 70 ? '#6db3ff' : r >= 40 ? '#ffc046' : '#ff6b64';
let nextAtMs = 0, nextShare = 0;
function starProgress() { const t = performance.now(); if (t - nextAtMs > 700) { nextAtMs = t; nextShare = reqShare(mainGoal().req); } return nextShare; } // to the next star, title or medal
function updateHud() {
  setHTML($('sStars'), [1, 2, 3, 4, 5].map(i => `<svg class="i f${i > G.stars ? ' off' : ''}" viewBox="0 0 24 24" aria-hidden="true">${ICON.star}</svg>`).join(''));
  const w = Math.round(starProgress() * 100) + '%'; if ($('sNext').style.width !== w) $('sNext').style.width = w;
  const net = G.ledger.inc - G.ledger.exp, d = Math.floor(G.tick / TPD);
  setHTML($('sMoney'), `${icon('cash')}<span><b class="${G.money < 0 ? 'neg' : ''}">${fmt(G.money)}</b><small>${net >= 0 ? '+' : ''}${fmt(net)}<i class="ssn"> today</i></small></span>`);
  setHTML($('sTime'), `${icon('clock')}<span><b>${clockText()}</b><small>${DAYN[d % 7]}, day ${d + 1}<i class="ssn"> · ${SEASONS[Math.floor((d % 28) / 7)]}</i></small></span>`);
  setHTML($('sPop'), `${icon('people')}<span><b>${reach().toLocaleString()}</b><small>people</small></span>`);
  const m = averageMood(); setHTML($('sMood'), `${icon('smile')}<span><b>${m ? Math.round(m) + '%' : '–'}</b><small>${m ? moodWord(m) : 'no tenants'}</small></span>`);
  [...$('speeds').children].forEach((b, i) => { const on = i === speed; b.classList.toggle('cur', i === (speed || lastSpeed)); if (b.classList.contains('on') !== on) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } });
  document.body.classList.toggle('rating', rateView); $('bAuto').classList.toggle('on', !!G.auto); $('bView').classList.toggle('on', rateView); $('bUndo').disabled = !undoStack.length; $('rateKey').classList.toggle('hidden', !rateView);
  if (performance.now() - needAt > 2500 && typeof troubles === 'function') { needAt = performance.now(); const n = troubles().filter(t => t.who === 'you').length; setHTML($('sNeed'), n ? String(n) : ''); $('sNeed').classList.toggle('hidden', !n); } // how many things need you
  // prices turn red when there isn't enough money
  for (const c of document.querySelectorAll('.card[data-t]')) c.classList.toggle('poor', G.money < toolCost(c.dataset.t));
}
let rateView = false, lastSpeed = 1, needAt = 0;
function setSpeed(i) { if (i) lastSpeed = i; speed = i; updateHud(); }
function buildHud() {
  const tip = (id, text, key) => { $(id).title = key ? `${text} (${key})` : text; $(id).setAttribute('aria-label', text); };
  $('speeds').innerHTML = [['pause', 'Pause', 'Space'], ['p1', 'Slow, watch people walk', 1], ['p2', 'Normal speed', 2], ['p3', 'Fast', 3], ['p4', 'Fastest', 4]].map(([n, t, k], i) => `<button data-s="${i}" aria-label="${t}" title="${t} (${k})">${icon(n)}</button>`).join('');
  $('speeds').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; Sound.play('tap'); const s = +b.dataset.s; setSpeed(s && s === speed && phone() ? s % 4 + 1 : !s && !speed ? lastSpeed : s); }; // a phone shows one speed, and each tap goes one faster
  $('bAuto').innerHTML = icon('auto'); $('bView').innerHTML = icon('heat'); $('bUndo').innerHTML = icon('undo'); $('bFind').innerHTML = icon('find'); $('bMenu').innerHTML = icon('menu');
  tip('bGoals', 'Today: goals, news and what needs you', 'G'); tip('sMoney', 'Money'); tip('sPop', 'People'); tip('sMood', 'Happiness, and what hurts it'); tip('bAuto', 'Autopilot on or off'); tip('bView', 'Color rooms by happiness', 'V'); tip('bUndo', 'Undo the last build', 'Z'); tip('bFind', 'Find a person, a place or a floor', 'F'); tip('bMenu', 'Menu', 'M'); tip('brain', 'Autopilot'); tip('aim', 'What to aim for', 'G');
  $('bAuto').onclick = toggleAuto; $('bUndo').onclick = doUndo; $('bMenu').onclick = () => { Sound.play('tap'); showMenu(); }; $('bFind').onclick = () => { Sound.play('tap'); if (desk === 'find') closePanel(); else openFind(); };
  $('bView').onclick = () => { Sound.play('tap'); rateView = !rateView; updateHud(); };
  $('rateKey').innerHTML = [['#3f8cff', 'Happy'], ['#ffc531', 'Getting by'], ['#ff4646', 'Unhappy']].map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('');
  $('bGoals').onclick = () => { Sound.play('tap'); tapPage('goals'); };
  $('stats').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) { Sound.play('tap'); tapPage(b.dataset.tab); } };
}
function toggleAuto() {
  Sound.play('tap'); G.auto = !G.auto;
  if (G.auto) { takeOff(); if (!prefs.think) showToast('Autopilot is on. It builds, prices and runs the tower for you.', 'auto'); if (speed < 2) setSpeed(2); autopilot((G.tick % TPD) / TPH | 0); }
  else { handsOn(); showToast('Autopilot is off. The tower is yours again.', 'auto'); }
  save(); updateHud(); drawBrain();
}
function doUndo() { if (undoLast()) { Sound.play('undo'); save(); refreshPanel(); } updateHud(); }

// ---------- build dock ----------
const CATS = [
  { id: 'look', name: 'Look', icon: 'look' }, null,
  { id: 'floors', name: 'Floors', icon: 'floors', tools: ['floor', 'lobby'] },
  { id: 'travel', name: 'Elevators', icon: 'lift', tools: ['elev', 'express', 'service', 'stairs', 'escal'] },
  { id: 'office', name: 'Offices', icon: 'office', tools: ['startup', 'office', 'exec', 'hq'] },
  { id: 'condo', name: 'Homes', icon: 'home', tools: ['studio', 'condo', 'loft', 'family', 'penthouse'] },
  { id: 'hotel', name: 'Hotel', icon: 'hotel', tools: ['hotel', 'twin', 'suite'] },
  { id: 'food', name: 'Food & shops', icon: 'cup', tools: ['cafe', 'restaurant', 'shop'] },
  { id: 'fun', name: 'Going out', icon: 'ticket', tools: ['arcade', 'bowling', 'cinema', 'theatre', 'club', 'ballroom', 'aquarium', 'garden', 'observatory', 'forum', 'arena'] },
  { id: 'staff', name: 'Services', icon: 'shield', tools: ['clean', 'guard', 'clinic', 'school', 'helipad'] },
  { id: 'below', name: 'Underground', icon: 'dig', tools: ['parking', 'foodhall', 'jazz', 'spa', 'rink', 'dock', 'farm', 'recycle', 'power', 'metro', 'lab', 'pods', 'vault', 'cavern', 'relic'] }, null,
  { id: 'demolish', name: 'Remove', icon: 'del' },
];
const EXTRA = {
  floor: { name: 'Empty floor', star: 1, desc: 'Drag along a level. Rooms lay their own floor, so this is for walkways and gaps.' },
  stairs: { name: 'Stairs', star: 1, desc: 'Links two floors. Good for short hops, and takes pressure off elevators.' },
  elev: { name: 'Elevator', star: 1, desc: 'Drag up or down to span up to 30 floors. Tap it afterwards to add cars. It can run in front of rooms, and rooms can go behind it.' },
  escal: { name: 'Escalator', star: 2, desc: 'Links two floors like stairs, but quicker and no effort at all. Made for busy floors near the lobby.' },
  express: { name: 'Express', star: 2, desc: 'Fast, any height. Stops at the ground, every 10th floor and its ends.' },
  helipad: { name: 'Helipad', star: 3, desc: 'Goes on the roof, on floor 10 or higher, and rises with the tower. VIPs fly in and like it, and charter flights bring rich visitors.' },
  service: { name: 'Staff elevator', star: 2, desc: 'Only cleaners and guards ride it. They get around faster and stay out of everyone else\'s way.' },
};
const toolInfo = t => EXTRA[t] || TYPES[t];
const toolCost = t => t === 'helipad' ? (G.pad ? PAD.move : PAD.cost) : t === 'floor' ? SLAB_COST : t === 'lobby' ? TYPES.lobby.perCell * 4 : t === 'stairs' || t === 'escal' ? flightCost(t) : SHAFTS[t] ? SHAFTS[t].base + SHAFTS[t].perFloor * 2 : TYPES[t] ? TYPES[t].cost : 0;
const costText = t => t === 'helipad' ? (G.pad ? `Move, ${fmt(PAD.move)}` : fmt(PAD.cost)) : t === 'floor' ? '$500 a tile' : t === 'lobby' ? '$3,000 a tile' : t === 'stairs' || t === 'escal' ? fmt(flightCost(t)) : SHAFTS[t] ? `${fmt(SHAFTS[t].base)} + ${fmt(SHAFTS[t].perFloor)} a floor` : fmt(TYPES[t].cost);
const KIND_UI = { floors: '#ddd1b8', travel: '#f4f6fa', office: '#6497f7', condo: '#fbab66', hotel: '#ef86d3', food: '#f5625c', fun: '#f8db38', staff: '#bac7d0', below: '#d3a578', demolish: '#ff7d76' }; // the room colours, a step lighter for small icons
let tool = 'look', openCat = 'look', reading = ''; const lastTool = {}; // reading: a locked card someone wants to know more about
const BUILDING = () => tool !== 'look';

const thumbs = new Map(), thumbQueue = [];
const THUMB = { lobby: ['prop', 'lounge', 4], elev: ['prop', 'door', 3], express: ['prop', 'door', 3], service: ['prop', 'door', 3], stairs: ['prop', 'stairs', 3], escal: ['prop', 'escal', 3], helipad: ['prop', 'helipad', 12] };
function wantThumb(t) { if (t !== 'floor' && !thumbs.has(t) && !thumbQueue.includes(t)) thumbQueue.push(t); }
function makeThumb() { // one picture at a time, just before a frame is drawn
  const t = thumbQueue.shift(); if (!t) return; const [k, n, w] = THUMB[t] || ['room', t, TYPES[t].w];
  try { const h = 76, up = k === 'room' ? tallOf(t) : 1; thumbs.set(t, View.thumb(k, n, w, Math.round(h / (highOf(up) + .03) * w), h, up)); } catch (e) { thumbs.set(t, null); }
  for (const el of document.querySelectorAll(`[data-pic="${t}"]`)) fillPic(el);
}
function fillPic(el) { // copies the shared picture into a card or panel
  const src = thumbs.get(el.dataset.pic); if (!src) { wantThumb(el.dataset.pic); return; }
  const c = document.createElement('canvas'), bw = el.clientWidth || 152, bh = el.clientHeight || 66, k = Math.min(2, devicePixelRatio || 1); c.width = bw * k; c.height = bh * k;
  const g = c.getContext('2d'), s = Math.max(c.height / src.height, Math.min(c.width / src.width, c.height / src.height * 1.65)), w = src.width * s, h = src.height * s;
  g.imageSmoothingQuality = 'high'; g.drawImage(src, (c.width - w) / 2, (c.height - h) * .72, w, h); el.replaceChildren(c);
}

function buildDock() {
  $('cats').innerHTML = CATS.map(c => c ? `<button data-c="${c.id}"${KIND_UI[c.id] ? ` style="--k:${KIND_UI[c.id]}"` : ''} class="${c.id === 'demolish' ? 'del ' : ''}${openCat === c.id ? 'on' : ''}" aria-pressed="${openCat === c.id}">${icon(c.icon)}${c.name}</button>` : '<div class="sep"></div>').join('');
  buildTray(); document.body.classList.toggle('building', openCat !== 'look'); moreCats();
}
function buildTray() {
  const c = CATS.find(q => q && q.id === openCat), T = $('tray'), keep = T.querySelector('.cards'), sx = keep && T.dataset.c === openCat ? keep.scrollLeft : 0;
  if (openCat === 'demolish') { T.dataset.c = openCat; T.innerHTML = `<div class="about"><p><b>Remove.</b> Tap a room, elevator, escalator or stairs to take it out, or drag along empty floor to clear it. You don't get money back, but you can undo a build.</p></div>`; T.classList.remove('hidden'); return; }
  if (!c.tools) { T.classList.add('hidden'); T.dataset.c = ''; return; }
  const read = reading && c.tools.includes(reading) ? reading : tool, info = c.tools.includes(read) && toolInfo(read), room = TYPES[read] && read !== 'lobby', shut2 = info && G.stars < info.star, facts = info && typeof roomFacts === 'function' ? roomFacts(read).line : '', spot = typeof showSpot === 'function' && !shut2 && (room || SHAFTS[read] || read === 'helipad');
  T.innerHTML = `<div class="cards">` + c.tools.map(t => {
    const I = toolInfo(t), lock = G.stars < I.star;
    return `<button style="--k:${kindCss(t === 'floor' ? 'lobby' : t)}" class="card${read === t ? ' on' : ''}${lock ? ' lock' : ''}" data-t="${t}" aria-pressed="${read === t}"><span class="pic" data-pic="${t}" style="display:grid">${icon(t === 'floor' ? 'floors' : 'home')}</span>${lock ? `<span class="lk">${icon('lock')}${I.star} stars</span>` : ''}<span class="tx"><b>${I.name}</b><span class="cost">${costText(t)}</span></span></button>`;
  }).join('') + `</div>` + (info ? `<div class="about"><p>${shut2 ? `<b class="lk2">Unlocks at ${info.star} stars.</b> ` : ''}${facts ? info.desc.replace(/^\d+ \w+\. /, '') : info.desc}${facts ? `<span class="facts">${esc(facts)}.</span>` : ''}${SUITS[read] != null ? `<span class="facts">A quarter better in ${layerName(SUITS[read])}.</span>` : ''}${read === 'helipad' && !shut2 ? '<span class="hint">Tap a roof.</span>' : ''}${room && !shut2 ? `<span class="hint">${spot ? 'Tap a glowing spot, or drag to fill a block.' : 'Drag to fill a block.'}</span>` : ''}</p>${shut2 ? '' : `<div class="act">${spot ? `<button class="btn" data-spot>${icon('pin')}Find a spot</button>` : ''}${priced(read) ? `<div class="pr"><small>Price ${unitWord(read)}</small><div class="seg" role="group" aria-label="Starting price">${priceSeg(read, defTier(read), 'data-d')}</div></div>` : ''}</div>`}</div>` : '');
  T.classList.remove('hidden'); T.dataset.c = openCat;
  T.querySelectorAll('[data-pic]').forEach(el => { if (el.dataset.pic !== 'floor') fillPic(el); });
  const cards = T.querySelector('.cards'), on = cards.querySelector('.on'); cards.scrollLeft = sx || (on ? on.offsetLeft - 60 : 0); document.documentElement.style.setProperty('--tray', T.offsetHeight + 'px');
}
const priceSeg = (type, tier, attr) => TIERS.map((n, i) => `<button ${attr}="${i}" class="${i === tier ? 'on' : ''}" aria-pressed="${i === tier}"><b>${fmt(tierPrice(type, i))}</b>${n}</button>`).join('');
function chooseCat(id) {
  if (id === openCat && id !== 'look') id = 'look'; openCat = id; reading = '';
  if (id === 'look' || id === 'demolish') tool = id;
  else { const c = CATS.find(q => q && q.id === id); tool = lastTool[id] || c.tools.find(t => G.stars >= toolInfo(t).star) || c.tools[0]; if (G.stars < toolInfo(tool).star) tool = 'look'; closePanel(); }
  View.ghost = null; ghostLabel = null; buildDock(); updateHud();
  if (openCat !== 'look') showGround();
}
function showGround() { // the tray would cover the street, or the basement for rooms that belong there: lift the view so there is something to build on
  if (TYPES[tool] && TYPES[tool].maxF) { // down to the layer this room is made for, between the top bar and the tray
    const L = SUITS[tool] != null ? LAYER[SUITS[tool]] : ['', -2, -13], hi = L[1] * 3 + 6, lo = L[2] * 3 - 1, a = $('hud').getBoundingClientRect().bottom + 8, b = innerHeight - $('dock').offsetHeight - 16, at = y => innerHeight / 2 + (cam.y - y) * cam.z; if (b - a < 120 || (cam.z >= 5 && at(hi) > a - 6 && at(lo) < b + 6)) return;
    const z = clamp((b - a) / (hi - lo), 5, 18); return flyTo(clamp(cam.x, G.lotL + 20, G.lotR - 20), (hi + lo) / 2 + ((a + b) / 2 - innerHeight / 2) / z, z, 450);
  }
  const low = 0, lim = innerHeight - $('dock').offsetHeight - 24, g = innerHeight / 2 + (cam.y - low * 3) * cam.z; if (g > lim && (low || g < innerHeight + 60)) { const z = Math.max(cam.z, (innerHeight - lim) / (low * 3 + 156)); flyTo(cam.x, low * 3 + (lim - innerHeight / 2) / z, z, 380); } // the ground is 160 deep, so from far away come a little closer
}
function chooseTool(t) {
  const I = toolInfo(t); if (G.stars < I.star) { reading = t; return buildTray(); }
  reading = ''; tool = t; lastTool[openCat] = t; buildTray(); updateHud(); showGround();
}
const moreCats = () => { const c = $('cats'); c.classList.toggle('more', c.scrollWidth - c.scrollLeft - c.clientWidth > 8); }; // a faded edge says there is more to scroll to
// the top bar wraps on narrow screens, so whatever hangs below it asks how tall it is
new ResizeObserver(() => { const b = $('hud').getBoundingClientRect().bottom; if (b > 0) document.documentElement.style.setProperty('--hud', Math.round(b) + 'px'); }).observe($('hud'));
$('cats').addEventListener('scroll', moreCats, { passive: true }); addEventListener('resize', moreCats);
$('cats').onclick = e => { const b = e.target.closest('[data-c]'); if (b) { Sound.play('tap'); chooseCat(b.dataset.c); } };
$('tray').onclick = e => {
  const t = e.target.closest('[data-t]'), d = e.target.closest('[data-d]');
  if (t) { Sound.play('tap'); chooseTool(t.dataset.t); }
  if (d) { Sound.play('tap'); G.defTier[tool] = +d.dataset.d; takePrice(tool); buildTray(); save(); }
  if (e.target.closest('[data-spot]')) { Sound.play('tap'); showSpot(); }
};

// ---------- keys ----------
let lastCat = 'floors';
window.addEventListener('keydown', e => { // the ones that open pages; moving, speed and undo are in input.js
  const t = e.target, k = e.key.toLowerCase(), done = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  if (t.id === 'find') { if (k === 'escape') { done(); goBack(); } else if (k === 'enter') { done(); const b = P.querySelector('#pBody .ppl button, #pBody .chips button'); if (b) { t.blur(); b.click(); } } return; }
  if (t.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey || !started || document.body.classList.contains('shoot') || !$('ask').classList.contains('hidden')) return;
  if (k === 'm') { done(); if (modalOpen()) closeModal(); else showMenu(); return; } if (!'gpfb'.includes(k) || k.length > 1) return; done(); if (modalOpen()) closeModal();
  if (k === 'g') tapPage('goals'); else if (k === 'p') tapPage('prices'); else if (k === 'f') { if (desk === 'find') closePanel(); else openFind(); } else { if (openCat === 'look') chooseCat(lastCat); else { lastCat = openCat; chooseCat('look'); } }
});

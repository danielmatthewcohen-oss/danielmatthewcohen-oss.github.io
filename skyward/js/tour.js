'use strict';
/* Sit back: the camera goes round the tower by itself and says who and what you are looking at.
   Any touch hands it straight back. While the button is lit the tour goes on again after a quiet moment. */
const TB = document.createElement('button'); TB.id = 'tourB'; TB.className = 'glass'; TB.title = 'Sit back and watch (T)'; TB.setAttribute('aria-label', 'Sit back: the camera shows you around'); ICON.watch = '<path d="M3.500 6.500h12v11h-12zM15.500 10.500l5-3v9l-5-3M7.500 9.700l4 2.300-4 2.300z"/>'; TB.innerHTML = icon('watch'); homeB.after(TB);
const TC = document.createElement('button'); TC.id = 'tour'; TC.className = 'hidden'; document.body.append(TC);
let tourVip = -9, touring = false, tShot = null, handAt = 0, tourN = 0, tourLine = 0; const tourSeen = [], tourNew = [], tourTold = new Set();

function tourStart() { if (touring || !started) return; if (BUILDING()) chooseCat('look'); closePanel(); follow = null; stopCam(); touring = true; tShot = null; document.body.classList.add('touring'); }
function tourStop() { if (!touring) return; touring = false; tShot = null; View.highlight = 0; handAt = performance.now(); document.body.classList.remove('touring'); TC.className = 'hidden'; }
function tourButton() { TB.classList.toggle('on', !!prefs.sit); TB.setAttribute('aria-pressed', !!prefs.sit); }
TB.onclick = () => { Sound.play('tap'); prefs.sit = !prefs.sit; savePrefs(); tourButton(); if (prefs.sit) { endMoment(); tourStart(); if (!speed) setSpeed(lastSpeed || 1); } else tourStop(); };
function tourCheck() { // several times a second
  if (!prefs.sit !== !TB.classList.contains('on')) tourButton(); if (!prefs.sit || touring) { if (touring && (modalOpen() || momentUp() || BUILDING() || selected || selPerson || ['shoot', 'panel-open'].some(c => document.body.classList.contains(c)))) tourStop(); return; }
  if (modalOpen() || BUILDING() || selected || selPerson || momentUp() || document.body.classList.contains('panel-open') || document.body.classList.contains('shoot') || gesture) { handAt = performance.now(); return; } if (performance.now() - handAt > 15000) tourStart();
}
const hands = e => { handAt = performance.now(); if (!touring) return; const on = e.target.closest && e.target.closest('#tour'), S = tShot; if (e.type === 'keydown' && !on && ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return; tourStop(); e.stopPropagation(); if (e.cancelable && e.type !== 'keydown') e.preventDefault(); if (on && S) { if (S.p && !S.p.dead) selectPerson(S.p); else if (S.o && G.objs[S.o.id]) selectObj(S.o.id); } };
for (const n of ['pointerdown', 'wheel', 'keydown']) window.addEventListener(n, hands, { capture: true, passive: false });
window.addEventListener('keydown', e => { if (e.key.toLowerCase() === 't' && e.target.tagName !== 'INPUT' && !e.ctrlKey && !e.metaKey && !e.altKey && !modalOpen()) TB.click(); });
{ const was = HOOK.built; HOOK.built = o => { was(o); if (!byHand && !quiet && started && TYPES[o.type] && o.type !== 'lobby') { tourNew.unshift({ id: o.id, at: performance.now() }); tourNew.length = Math.min(tourNew.length, 12); } }; }

// ---------- what to show ----------
const crowdText = (o, n) => { if (!n) return 'Everyone has just left'; const p = plural(n, 'person', 'people'), S = o.show && o.show.t; return ({ cinema: `${p} watching ${S || 'a film'}`, theatre: `${p} watching ${S || 'a play'}`, club: `${p} dancing${S ? ' to ' + S : ''}`, ballroom: `${o.book || 'A party'}, with ${plural(n, 'guest')}`, cafe: `${p} having coffee`, restaurant: `${p} at the tables`, foodhall: `${p} eating`, arcade: `${p} playing`, bowling: `${p} bowling`, spa: `${p} in the water`, aquarium: `${p} looking at the fish`, jazz: `${p} listening to the band`, rink: `${p} on the ice`, cavern: `${p} among the crystals`, relic: `${p} taking a closer look`, garden: `${p} among the trees`, observatory: `${p} looking at the stars`, shop: `${p} shopping`, arena: `${p} in the stands`, forum: `${p} listening` })[o.type] || p; };
const roomShot = (o, k, head, line, secs = 9) => ({ k, o, head, line, secs, x: o.x + o.w / 2, y: o.f * 3 + highOf(o.h) / 2 + .09, z: clamp(Math.min(innerWidth / (o.w + 5), innerHeight / (5.5 + 3 * hOf(o))), 16, 62) });
const firsts = L => { const n = L.map(p => p.name.split(' ')[0]); return n.length > 3 ? `${n.slice(0, 2).join(', ')} and ${n.length - 2} more` : n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0] || ''; };
const oneOf = (L, w = () => 1) => { L = L.filter(o => !tourSeen.includes(o.id)); if (!L.length) return null; let s = 0; for (const o of L) s += w(o); let r = Math.random() * s; for (const o of L) if ((r -= w(o)) <= 0) return o; return L[L.length - 1]; };
const tourHalls = () => [...venues(), ...objsOf('cafe'), ...objsOf('shop')].filter(o => !shut(o) && o.who && o.who.length >= 6);
const SHOTS = {
  fire: () => { const o = burning()[0]; return o && roomShot(o, 'fire', 'Fire', () => `${nameOf(o)}, ${flName(o.f)}. ${engine ? 'The fire brigade is on its way' : count('guard') ? 'Security is running' : 'Nobody is coming'}`, 8); },
  vip: () => vip && !vip.dead && tourN - tourVip > 5 && View.personPos(vip, 1) && { k: 'vip', p: vip, head: vip.name, line: () => `${/^[aeiou]/i.test(vip.vip) ? 'An' : 'A'} ${typeof vip.vip === 'string' ? vip.vip : 'very important person'}${wishOf(G.visit) ? `, hoping for ${wishOf(G.visit)[0]}` : ', looking around'}`, secs: 12, z: 44 },
  story: () => { for (const e of G.log.slice(0, 30)) if (e.big && e.id && today() + 1 - e.d < 2 && !tourTold.has(e.text + e.d)) { const o = G.objs[e.id]; if (o && o.who && !o.who.length) continue; tourTold.add(e.text + e.d); if (o && o.f != null) return roomShot(o, 'story', 'Today', () => e.text, 10); } return null; },
  made: () => { const q = tourNew.find(q => performance.now() - q.at < 9e4 && G.objs[q.id] && !tourSeen.includes(q.id)), o = q && G.objs[q.id]; return o && roomShot(o, 'made', `New: ${TYPES[o.type].name}`, () => `Autopilot just built it on ${flName(o.f)}`, 7); },
  regular: () => { const L = typeof castList === 'function' ? castList().filter(c => c.room && G.objs[c.room] && !tourSeen.includes(c.room)) : []; if (!L.length) return null; const c = pick(L); return roomShot(G.objs[c.room], 'regular', c.name, () => c.line || c.role, 10); },
  hall: () => { const o = oneOf(tourHalls(), o => o.who.length); return o && roomShot(o, 'hall', nameOf(o), () => `${crowdText(o, o.who.length)}, ${flName(o.f)}`); },
  home: () => { const h = clock(); if (h < 6.5 || h > 23) return null; const o = oneOf(catObjs('condo').filter(o => o.occ && !shut(o) && o.who.length >= 2)); return o && roomShot(o, 'home', o.fam && o.fam.n && o.fam.m.length > 1 ? `The ${o.fam.n} family` : firsts(o.people), () => `${h < 9 ? 'Breakfast time' : h < 17 ? 'At home' : h < 20.5 ? 'Dinner time' : 'A quiet evening'} on ${flName(o.f)}: ${firsts(o.who) || 'everyone has just left'}`); },
  work: () => { const o = oneOf(catObjs('office').filter(o => o.occ && !shut(o) && o.who.length >= 3), o => o.w); return o && roomShot(o, 'work', nameOf(o), () => o.who.length ? `${firsts(o.who)}, at work on ${flName(o.f)}` : 'Everyone has gone home', 8); },
  walk: () => { if (speed > 2) return null; const L = [...active].filter(p => !p.dead && (p.kind === 'worker' || p.kind === 'resident' || p.kind === 'guest') && (p.st === WALK || p.st === RIDE) && View.personPos(p, 1)); if (!L.length) return null; const p = pick(L), age = p.m && typeof ageOf === 'function' ? ageOf(p) : ''; return { k: 'walk', p, head: p.name + (age ? `, ${age}` : ''), line: () => typeof statusOf === 'function' ? statusOf(p) : '', secs: 11, z: 48 }; },
  queue: () => { let best = null, most = 9; for (const s of shafts()) for (const f in s.q) { const n = s.q[f].u.length + s.q[f].d.length; if (n > most) { most = n; best = { s, f: +f }; } } return best && { k: 'queue', o: best.s, head: clock() < 11 ? 'The morning rush' : clock() > 16 && clock() < 20 ? 'Time to go home' : 'A busy moment', line: () => { const q = best.s.q[best.f]; return `${plural(q ? q.u.length + q.d.length : 0, 'person', 'people')} waiting on ${flName(best.f)}`; }, secs: 8, x: best.s.x + 1.5, y: best.f * 3 + 1.6, z: clamp(innerWidth / 34, 18, 40) }; },
  roof: () => { const f = towerTop(); return f > 8 && { k: 'roof', head: `${plural(f + 1, 'floor')} up`, line: () => G.auto && typeof thought === 'function' ? thought() : `The top of ${G.name || 'Skyward'}`, secs: 9, x: (BLOCKS[0].L + BLOCKS[0].R) / 2, y: f * 3 + 3, z: clamp(innerWidth / 90, 6, 14) }; },
  whole: () => { const v = homeView(); return { k: 'whole', head: G.name || 'Skyward', line: () => `Day ${today() + 1}, ${clockText()}. ${reach().toLocaleString()} people`, secs: 10, x: v.x, y: v.y, z: v.z * 1.04 }; },
};
function nextShot() {
  tourN++; const last = tShot && tShot.k, tries = tourN === 1 ? ['whole'] : ['fire', 'vip', 'story', 'made'].filter(k => k !== last || k === 'story'); if (tourN % 7 === 0) tries.splice(tries.includes('fire') ? 1 : 0, 0, 'whole');
  const mix = speed > 2 ? ['hall', 'hall', 'roof', 'whole', 'work', 'home'] : ['hall', 'hall', 'home', 'home', 'work', 'walk', 'walk', 'queue', 'regular', 'roof']; while (mix.length) tries.push(mix.splice(Math.floor(Math.random() * mix.length), 1)[0]); tries.push('whole');
  for (const k of tries) { if (k === last && k !== 'story' && k !== 'whole') continue; let q = null; try { q = SHOTS[k](); } catch (e) { console.warn('tour', k, e); } if (q) return q; } return SHOTS.whole();
}

// ---------- the camera ----------
function tourCam(dt, frac) { // instead of the usual camera while touring
  const S = tShot; if (!S || S.t > S.secs + S.go || (S.o && !G.objs[S.o.id]) || (S.p && (S.p.dead || !View.personPos(S.p, frac)) && S.t > 2)) return tourCut();
  S.t += dt; let x = S.x, y = S.y; if (S.p) { const q = View.personPos(S.p, frac); if (q) { const k = S.px == null ? 1 : 1 - Math.exp(-dt * 6); S.px = (S.px == null ? q.x : S.px + (q.x - S.px) * k); S.py = (S.py == null ? q.y + 1.2 : S.py + (q.y + 1.2 - S.py) * k); } x = S.px; y = S.py; }
  const live = Math.max(0, S.t - S.go) / S.secs, still = calm(), z = S.z * (still ? 1 : .96 + .1 * live), drift = still || S.p ? 0 : (live - .5) * S.side * 30 / z; // a slow push in, with a little sideways drift
  if (S.t < S.go) { const t = S.t / S.go, e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, zz = Math.exp(Math.log(S.a.z) * (1 - e) + Math.log(S.z * (still ? 1 : .96)) * e) / (1 + S.dip * Math.sin(Math.PI * e)); cam.z = zz; cam.x = S.a.x + (x - .5 * (still || S.p ? 0 : S.side * 30 / S.z) - S.a.x) * e; cam.y = S.a.y + (y - S.a.y) * e; }
  else { cam.z = z; cam.x = x + drift; cam.y = y; }
  cam.z = clamp(cam.z, minZoom() * .9, MAXZ); if (S.t > S.go * .75 && !S.said) { S.said = 1; TC.innerHTML = `<b>${esc(S.head)}</b><span></span>`; TC.className = 'in'; tourLine = 0; View.highlight = S.o && TYPES[S.o.type] ? S.o.id : 0; } if (S.said && (tourLine -= dt) <= 0) { tourLine = .6; let s = ''; try { s = String(S.line() || '').replace(/<[^>]+>/g, ''); } catch (e) {} const el = TC.lastChild; if (el && el.textContent !== s) el.textContent = s; } if (S.t > S.secs + S.go - .5) TC.className = '';
}
function tourCut() {
  const n = nextShot(), a = { x: cam.x, y: cam.y, z: cam.z }; if (n.p) { const q = View.personPos(n.p, 1); if (!q) return; n.x = q.x; n.y = q.y + 1.2; } const far = Math.hypot(n.x - a.x, n.y - a.y), id = n.o && n.o.id; if (id) { tourSeen.unshift(id); tourSeen.length = Math.min(tourSeen.length, 14); }
  tShot = Object.assign(n, { t: 0, a, go: calm() ? .01 : clamp(1.3 + far / 110, 1.5, 3), dip: Math.max(0, far * Math.min(a.z, n.z) / innerHeight - .6) * .55, side: Math.random() < .5 ? -1 : 1 }); TC.className = ''; View.highlight = 0; if (n.k === 'vip') tourVip = tourN;
}

'use strict';
/* Skyward — the tower lights: what each picture looks like, what is on tonight, and the page to choose it.
   Uses the names from sim.js, life.js (the rules), goals.js, city.js, reports.js and vips.js. Loaded after vips.js. */

// ---------- the pictures ----------
// Each one says how bright a lamp is and which color it has: x in tiles from the middle of the main tower, y up from the street, H the height, t in seconds.
const lamp = [0, 0, 0, 0]; let lampA = [1, 1, 1], lampB = [0, 0, 0], lampWord = null; // the lamp being worked out, both colors, the words as dots
const tint = (v, a) => { for (let i = 0; i < 3; i++) lamp[i] = lampB[i] + (lampA[i] - lampB[i]) * v; lamp[3] = a; };
const paint = (r, g, b, a) => { lamp[0] = r; lamp[1] = g; lamp[2] = b; lamp[3] = a; };
const mod = (a, n) => ((a % n) + n) % n, lampHash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const FIREWORK = [[1, .78, .25], [1, .35, .45], [.45, .8, 1], [.75, .5, 1], [.45, 1, .6]];
const LAMPS = {
  waves(x, y, H, t) { const v = .5 + .5 * Math.sin(y * .055 - t * 1.4 + Math.sin(x * .08 + t * .6) * 1.4); tint(v, .2 + .75 * v * v); },
  heart(x, y, H, t) { const P = H < 110 ? H : 78, k = Math.min(20, P * .25) * (1 + .06 * Math.sin(t * 3.4)), X = x / k, Y = (mod(y - (H < 110 ? 0 : t * 5), P) - P * .5) / k, q = X * X + Y * Y - .55; if (q * q * q - X * X * Y * Y * Y * 1.1 < 0 && Math.abs(x) < 24) tint(1, 1); else tint(0, .26); },
  words(x, y, H, t) { const W = lampWord; tint(0, .3); if (!W) return; const L = W.w * 2 + 40, u = Math.floor(mod((H - y) + t * 16 - (t ? 0 : 20), Math.max(L, H * .6)) / 2), r = Math.floor((W.h - x) / 2); if (u < W.w && r >= 0 && r < W.h && W.d[r * W.w + u] > 90) tint(1, 1); },
  stars(x, y, H, t) { const c = Math.floor(x / 2), h = lampHash(c), L = H * 1.35 + 20, d = y - (L - mod(t * (16 + 22 * lampHash(c + 50)) + h * L * 3, L)); if (d >= 0 && d < 34) tint(1 - d / 34, (1 - d / 34) * (1 - d / 34) + .05); else tint(0, .07); },
  stripes(x, y, H, t) { const s = mod(x * .8 + y - t * 8, 40) / 40, e = Math.min(1, Math.min(Math.abs(s - .5), Math.min(s, 1 - s)) * 16); tint(s < .5 ? 1 - .5 * (1 - e) : .5 * (1 - e), .8); },
  beat(x, y, H, t) { const c = Math.floor(x / 6), n = .5 + .25 * Math.sin(t * 2.1 + c * 1.9) + .25 * Math.sin(t * 3.3 + c * 4.1), top = H * (.14 + .72 * n); if (mod(x, 6) < 2 || y > top) tint(0, .06); else tint(clamp(y / (H * .8), 0, 1), .85); },
  rings(x, y, H, t) { const d = Math.hypot(x, y - H * .55), s = Math.sin(d * .15 - t * 2); tint(.5 + .5 * Math.sin(d * .05 - t * .7), s > 0 ? s : 0); },
  rainbow(x, y, H, t) { const h = mod(y / 130 + x / 260 - t * .05, 1) * 6, f = n => clamp(Math.abs(mod(h + n, 6) - 3) - 1, 0, 1); paint(f(0), f(4), f(2), .72); },
  fish(x, y, H, t) { // one in every lane, some to the left and some to the right
    const lane = Math.floor(y / 24), h = lampHash(lane + 3), dir = h < .5 ? -1 : 1, s = .8 + .6 * lampHash(lane + 9), X = (mod(x + 75 - dir * t * (7 + 8 * h) - h * 150, 150) - 75) * dir / s, Y = (y - lane * 24 - 12 - 2 * Math.sin(t * 1.3 + lane)) / s;
    const body = X * X / 64 + Y * Y / 20 < 1, tail = X < -6 && X > -14 && Math.abs(Y) < (-X - 5) * .72; if (body || tail) tint(1, X > 3.5 && X < 6 && Math.abs(Y - 1) < 1.6 ? .15 : 1); else paint(lampB[0], lampB[1], lampB[2], .22 + .12 * Math.sin(y * .1 + Math.sin(x * .12 + t) * 1.5 + t * .8));
  },
  lanterns(x, y, H, t) { const c = Math.floor(x / 14), h = lampHash(c + 20), Y = y - t * (5 + 4 * h) + h * 200, r = Math.floor(Y / 34), q = lampHash(c * 31 + r), dx = mod(x, 14) - 7 - 3 * Math.sin(t * .7 + q * 9), dy = mod(Y, 34) - 17, d = dx * dx / 14 + dy * dy / 34; if (q < .72 && d < 1.6) paint(1, .62 - .16 * q, .18, d < 1 ? 1 : .35); else paint(.35, .16, .3, .16); },
  burst(x, y, H, t) { // fireworks, one after the other, never a flash
    paint(.1, .14, .4, .16); for (let i = 0; i < 4; i++) { const T = t / 3.6 + i / 4, n = Math.floor(T), u = T - n, h = lampHash(n * 7 + i), dx = x - (h - .5) * 34, dy = y - H * (.2 + .7 * lampHash(n * 13 + i * 3)) + u * u * 10, d = Math.hypot(dx, dy), R = 30 * Math.sqrt(u), e = Math.abs(d - R); if (e < 4.5 && (Math.floor(Math.atan2(dy, dx) * 2.55 + 40) & 1 || d < 7)) { const c = FIREWORK[(n + i) % 5], a = (1 - e / 4.5) * (1 - u) * Math.min(1, u * 8); if (a > lamp[3]) paint(c[0], c[1], c[2], Math.min(1, a * 1.5)); } }
  },
};
function wordDots(text) { // the words as a grid of dots, read once
  const key = text.toUpperCase(); if (lampWord && lampWord.key === key) return; const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), F = '800 21px system-ui,-apple-system,"Segoe UI",sans-serif'; g.font = F; c.width = Math.max(8, Math.ceil(g.measureText(key).width) + 4); c.height = 20;
  g.font = F; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(key, 2, 11); const p = g.getImageData(0, 0, c.width, 20).data, d = new Uint8Array(c.width * 20); for (let i = 0; i < d.length; i++) d[i] = p[i * 4 + 3]; lampWord = { key, w: c.width, h: 20, d };
}
const beamRGB = k => { const c = BEAM_COLS[k][1]; return [c >> 16 & 255, c >> 8 & 255, c & 255].map(v => v / 255); };

// ---------- what is on tonight ----------
let beamFor = null, beamTry = 0; // a reason to celebrate, until when; and somebody is having a look
const celebrate = (k, a, b, why, w) => { if (G.beam) beamFor = { k, a, b, w, why, g: G, till: (today() + (clock() >= BEAM.to ? 1 : 0)) * TPD + BEAM.to * TPH }; };
function beamNow() { // the picture for tonight, and why if it is not the chosen one
  const B = G.beam; if (!B) return null; if (!B.re && performance.now() > beamTry) {
    if (beamFor && beamFor.g === G && beamFor.till > G.tick) return beamFor; if (festive(today())) return { k: 'lanterns', a: 'gold', b: 'pink', why: 'Lantern Night' };
    if (G.town && G.town.parade > today()) return { k: 'stripes', a: 'gold', b: 'white', why: `The ${G.town.team.n} won the cup` }; if (G.visit && G.visit.k === 'here') return { k: 'words', a: 'gold', b: 'purple', w: 'Welcome', why: `${G.visit.n} is staying the night` };
  } return B;
}
const beamText = N => N.w || G.name || 'Skyward', beamHour = () => performance.now() < beamTry ? 21.5 : undefined;
{ const was = HOOK.event, starWas = HOOK.stars, titleWas = HOOK.title; HOOK.event = e => { was(e); if (e.k === 'rave') celebrate('heart', 'red', 'pink', 'A rave review'); else if (e.k === 'famous') celebrate('burst', 'gold', 'blue', 'More famous than ever'); };
  HOOK.stars = n => { starWas(n); celebrate('burst', 'gold', 'blue', 'A new star'); }; HOOK.title = n => { titleWas(n); celebrate('burst', 'gold', 'blue', 'A new title'); }; }

// ---------- the page ----------
SUBS.city.splice(1, 0, ['lights', 'Light show']); OLD.lights = 'city/lights';
const beamSw = (k, on, t, s) => `<button class="set" data-beam="${k}" role="switch" aria-checked="${on}"><span>${t}<small>${s}</small></span><i class="sw${on ? ' on' : ''}"></i></button>`;
const beamPic = k => `<canvas class="lampic" data-lamp="${k}" width="14" height="24" aria-hidden="true"></canvas>`;
BODY.lights = () => {
  const B = G.beam, hours = `${BEAM.from - 12} to ${BEAM.to - 12} PM`, says = `Lamps on every floor turn the front of the tower into one giant picture. It plays from ${hours}, and up to ${Math.round(BEAM.draw * 100)}% more visitors come out to see it.`;
  if (!B) return `<h4>The tower lights</h4><p class="sub">${says}</p><div class="lamps look">${Object.keys(BEAMS).slice(0, 6).map(k => `<span>${beamPic(k)}${BEAMS[k]}</span>`).join('')}</div>${G.stars < BEAM.star ? `<p class="sub">The city allows it from ${NUM[BEAM.star]} stars.</p>` : `<div class="btns"><button class="btn pri" data-beam="buy"${G.money < BEAM.cost ? ' disabled' : ''}>Fit the lights, ${fmt(BEAM.cost)}</button></div>`}`;
  const N = beamNow(), n = Math.round(BEAM.draw * beamNew() * 100), old = today() - B.d, cols = (w, now) => `<div class="cols" role="group" aria-label="${w === 'a' ? 'First' : 'Second'} color">${Object.keys(BEAM_COLS).map(c => `<button class="${c === now ? 'on' : ''}" data-beam="${w}:${c}" aria-label="${BEAM_COLS[c][0]}" aria-pressed="${c === now}"><i style="background:#${BEAM_COLS[c][1].toString(16).padStart(6, '0')}"></i></button>`).join('')}</div>`;
  return `<div class="quest">${icon('star')}<span><b>${B.off ? 'The lights are off' : `Tonight: ${N === B ? BEAMS[B.k] : N.k === 'burst' ? 'Fireworks' : N.k === 'lanterns' ? 'Lanterns' : N.k === 'words' ? `"${esc(beamText(N))}"` : BEAMS[N.k]}`}</b><small>${B.off ? 'Nobody comes to see a dark tower.' : N !== B ? `${esc(N.why)}.` : `From ${hours}.`}</small></span></div>
    <div class="btns"><button class="btn pri gr" data-beam="see">${icon('eye')}See it now</button></div>${line2('More visitors in those hours', B.off ? 'None' : `+${n}%`)}${!B.off && beamNew() < 1 ? `<p class="sub">People have seen this picture for ${plural(old, 'day')} now. A new one brings them back.</p>` : ''}
    <h4>Picture</h4><div class="lamps">${Object.keys(BEAMS).map(k => `<button class="${B.k === k ? 'on' : ''}" data-beam="k:${k}" aria-pressed="${B.k === k}">${beamPic(k)}${BEAMS[k]}</button>`).join('')}</div>
    ${B.k === 'words' ? `<h4>Words</h4><input class="name" id="beamWord" maxlength="14" placeholder="${esc(G.name || 'Skyward')}" aria-label="Words on the tower" autocomplete="off" value="${esc(B.w)}">` : ''}${B.k === 'rainbow' ? '' : `<h4>Colors</h4>${cols('a', B.a)}${cols('b', B.b)}`}
    <h4>And</h4>${beamSw('re', !B.re, 'Celebrate big days', 'Fireworks for a new star, stripes for the cup, lanterns on Lantern Night')}${beamSw('off', !B.off, 'Lights on', `Upkeep is ${fmt(BEAM.upkeep)} a day`)}`;
};
function drawLampics() { // small pictures of each one, for the page
  const L = P.querySelectorAll('canvas[data-lamp]'); if (!L.length) return; const B = G.beam || newBeam(); lampA = beamRGB(B.a); lampB = beamRGB(B.b); wordDots(B.w || G.name || 'Skyward');
  for (const c of L) { const g = c.getContext('2d'), D = g.createImageData(14, 24), k = c.dataset.lamp, w = k === 'words', H = w ? 70 : 84; for (let j = 0; j < 24; j++) for (let i = 0; i < 14; i++) { const z = w ? 2.9 : 3.4; LAMPS[k]((i - 6.5) * z, (23.5 - j) * z * 1.03, H, w ? 0 : 1.7); const o = (j * 14 + i) * 4; for (let q = 0; q < 3; q++) D.data[o + q] = (.05 + lamp[q] * lamp[3]) * 255; D.data[o + 3] = 255; } g.putImageData(D, 0, 0); }
}
function seeLights() { // night falls for a moment, wherever the clock is
  closePanel(); if (typeof chooseCat === 'function') chooseCat('look'); follow = null; const v = homeView(); flyTo(v.x, v.y, v.z, 1100); beamTry = performance.now() + 11000;
}
function beamClick(d) { // true when it was one of ours
  if (!d.beam) return false; const B = G.beam, [k, v] = d.beam.split(':'); if (k === 'buy') { if (fitBeam()) { Sound.play('ooh'); G.beam.own = 1; save(); seeLights(); } return true; } if (!B) return true;
  if (k === 'see') { seeLights(); return true; } if (k === 're') B.re = B.re ? 0 : 1; else if (k === 'off') B.off = B.off ? 0 : 1; else { if (k === 'k') { if (B.k !== v) B.d = today(); } else if (k === 'a' && B.b === v) B.b = B.a; else if (k === 'b' && B.a === v) B.a = B.b; B[k] = v; B.own = 1; }
  Sound.play('tap'); save(); refreshPanel(true); return true;
}
P.addEventListener('input', e => { if (e.target.id === 'beamWord' && G.beam) { G.beam.w = e.target.value.replace(/\s+/g, ' ').slice(0, 14); G.beam.own = 1; drawLampics(); } }); P.addEventListener('change', e => { if (e.target.id === 'beamWord') { save(); refreshPanel(true); } });

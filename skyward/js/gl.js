'use strict';
/* Skyward renderer. World units are metres: x = grid cell, y = floor * 3, z = 0 at the open
   front of the tower and negative going back to the street, river and skyline.
   The camera uses a shifted lens (like an architectural photo): walls stay upright and
   everything on the z = 0 plane maps to the screen in a straight line, so tapping is exact. */

const cam = { x: 60, y: 8, z: 14 };              // centre in metres, zoom in CSS pixels per metre
const FOV = 0.4618;                              // 2 * tan(26 deg / 2)
const DAWN = 6, DUSK = 18.6;
const smooth = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const norm3 = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const rgba = (hex, a) => (hex >> 16 & 255) | (hex >> 8 & 255) << 8 | (hex & 255) << 16 | (Math.round(Math.max(0, Math.min(1, a)) * 255) << 24);

// colour schemes: four per kind of room, so neighbours differ but near and far views match
const TINTS = {
  office: [[0x3f7a8c, 0xe9ecec], [0xc9693f, 0xeceae4], [0x5a7a4e, 0xe6ebe4], [0x5c6aa0, 0xeae9ee]],
  startup: [[0xe0633f, 0xf0ece4], [0x2f8f9d, 0xeceff0], [0xe0a030, 0xf2eee2], [0x6a9a5a, 0xeaf0e6]],
  exec: [[0x6e4630, 0xe6dfd3], [0x33475c, 0xe4e4e2], [0x4a5a46, 0xe8e6da], [0x5a3a40, 0xe9e2dc]],
  hq: [[0x9fd8ff, 0xd9dcdf], [0xffc27a, 0xdedbd6], [0xa0f0c8, 0xd8dedb], [0xd8b8ff, 0xdcdae0]],
  studio: [[0x6f8f86, 0xdfe6df], [0xc08457, 0xf0e4d4], [0x7a86a8, 0xe2e6ee], [0xb5656a, 0xf1e2de]],
  condo: [[0x7d8f9e, 0xe9e2d4], [0xb06f4c, 0xe3e9e2], [0x8a9a6c, 0xf0e8da], [0x9c86a0, 0xe8e4ea]],
  loft: [[0x4f6f7a, 0xd8cdbb], [0xb5764a, 0xc9d2c8], [0x7f7a48, 0xd9cfc4], [0x8a4b4b, 0xd5d2c8]],
  penthouse: [[0xd9c9a8, 0xefe8dc], [0xa9b7bd, 0xe9ecec], [0xc6a68c, 0xf1e9e0], [0xb3bba0, 0xecece2]],
  hotel: [[0x3f6b7a, 0xe6ddcc], [0x8a5a48, 0xe9e0d6], [0x5f6b4c, 0xe5e2d2], [0x6b5a80, 0xe6dfe6]],
  suite: [[0x9a7f5a, 0xe9dfcd], [0x5a7686, 0xe0e2e0], [0x8a5f5a, 0xece0d6], [0x6f7a58, 0xe8e4d4]],
  shop: [[0xc9a26a, 0xf4ede2], [0x8fb0a8, 0xecf0ec], [0xd8a0a0, 0xf6ebe8], [0x9a9ac0, 0xeeeef4]],
  lobby: [[0x4f6f7a, 0xd9c4a0], [0x4f6f7a, 0xd9c4a0], [0x4f6f7a, 0xd9c4a0], [0x4f6f7a, 0xd9c4a0]],
  garden: [[0x5b8a4a, 0xe8ecdf], [0x6b9450, 0xe8ecdf], [0x4f8046, 0xe8ecdf], [0x7a9a50, 0xe8ecdf]],
  family: [[0xd08a5a, 0xf1e8d8], [0x5f8f9c, 0xeaf0ec], [0x86a062, 0xf3ecdc], [0xb0749a, 0xf1e6ea]],
};
// one signature colour for each kind of room, the same in the tower, the menus and the floor map (checked for colour blindness)
const KIND = { office: 0x2468e4, condo: 0xf9923c, hotel: 0xe258c0, cafe: 0xe72f31, restaurant: 0xe72f31, foodhall: 0xe72f31, shop: 0x099a75, cinema: 0xf8db38, arcade: 0xf8db38, bowling: 0xf8db38, club: 0xf8db38, ballroom: 0xf8db38, theatre: 0xf8db38, aquarium: 0xf8db38, observatory: 0xf8db38, spa: 0xf8db38, arena: 0xf8db38, forum: 0xf8db38, school: 0xaab9c3, dock: 0xaab9c3, farm: 0xaab9c3, jazz: 0xf8db38, rink: 0xf8db38, cavern: 0xf8db38, relic: 0xf8db38, vault: 0xaab9c3, power: 0xaab9c3, parking: 0xaab9c3, clean: 0xaab9c3, guard: 0xaab9c3, clinic: 0xaab9c3, recycle: 0xaab9c3, metro: 0xaab9c3, garden: 0x4f9e3f, lobby: 0xd9ccb2, elev: 0xf4f6fa, express: 0xffd27a, service: 0x9fe0c0, stairs: 0xc3cad6, escal: 0xc3cad6 };
const kindOf = t => KIND[catOf(t)] || 0x8a94a2, kindCss = t => '#' + kindOf(t).toString(16).padStart(6, '0');
const blendHex = (a, b, k) => [16, 8, 0].reduce((q, i) => q | Math.round(mix(a >> i & 255, b >> i & 255, k)) << i, 0);
TINTS.twin = TINTS.hotel; TINTS.cafe = TINTS.studio;
TINTS.restaurant = [[0x7c2f2f, 0x5b3a33], [0x2f4a4a, 0x2f4644], [0x4a3a5e, 0x43384f], [0x6a4a2a, 0x57452f]];
TINTS.arcade = [[0x6f5fd0, 0xffffff], [0x3f7ad0, 0xffffff], [0x6f5fd0, 0xffffff], [0x3f7ad0, 0xffffff]]; TINTS.bowling = TINTS.arcade;
TINTS.ballroom = [[0xd8c9ae, 0xf3e6cd], [0xb9c9d8, 0xe6e9ee], [0xd8c9ae, 0xf3e6cd], [0xb9c9d8, 0xe6e9ee]];
const WARM = { office: .12, startup: .45, exec: .55, hq: .05, studio: .9, condo: .85, loft: .95, penthouse: .9, hotel: .9, twin: .9, suite: .95, cafe: .95, shop: .35, cinema: .8, parking: 0, garden: .8, lobby: .75, bare: .7, restaurant: .95, arcade: .3, bowling: .5, club: .6, ballroom: .9, theatre: .8, aquarium: .1, observatory: .1, clean: .1, guard: .1, clinic: .05, recycle: .1, metro: .25, foodhall: .7, spa: .3, dock: .1, farm: .1, lab: .05, pods: .8, jazz: .95, rink: .05, cavern: .2, relic: .6, vault: .7, power: .8, family: .9, school: .3, arena: .15, forum: .6 };
const NO_WIN = new Set(['shop', 'cafe', 'cinema', 'parking', 'bare', 'arcade', 'bowling', 'club', 'theatre', 'aquarium', 'observatory', 'guard', 'recycle', 'metro', 'foodhall', 'spa', 'dock', 'farm', 'lab', 'pods', 'jazz', 'rink', 'cavern', 'relic', 'vault', 'power', 'arena', 'forum']), HAS_WIN = t => !NO_WIN.has(t);
const lampColor = w => mix3([1, .95, .88], [1, .80, .56], w);

const View = (() => {
  let gl, cvs, ok = false, par = null, P = {}, noise, hdr, tg = null, sh = null, atlas = null, tmpT = null;
  let W = 1, H = 1, dpr = 1, scale = 1, highlight = 0, lastRev = -1, lastSeason = -1, time = 0;
  const Q = { level: 'high', shadows: true, msaa: 4, bloom: 1, hi: 34, card: 16, pHi: 42, pLo: 22, maxDpr: 2 };
  const env = { hour: 12, cloud: 0, rain: 0, snowing: 0, wet: 0, snow: 0, night: 0, season: 0 };
  const stats = { tris: 0, calls: 0 };

  // ---------- small GL helpers ----------
  function program(vs, fs) {
    const p = gl.createProgram(); p.logs = [];
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); p.logs.push(o); }
    gl.linkProgram(p); return p;
  }
  const done = p => !par || gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR); // asking anything else before it is done would freeze the page
  function finishProgram(p) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(p.logs.map(o => gl.getShaderInfoLog(o) || '').join('\n') + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  const f1 = (q, n, v) => { if (q.u[n]) gl.uniform1f(q.u[n], v); };
  const f3 = (q, n, v) => { if (q.u[n]) gl.uniform3f(q.u[n], v[0], v[1], v[2]); };
  const f4 = (q, n, v) => { if (q.u[n]) gl.uniform4f(q.u[n], v[0], v[1], v[2], v[3]); };
  const i1 = (q, n, v) => { if (q.u[n]) gl.uniform1i(q.u[n], v); };
  function tex(w, h, ifmt, fmt, type, filt, wrap = gl.CLAMP_TO_EDGE, data = null) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); return t;
  }
  function fbo(t, depth) {
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (depth) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); return f;
  }
  function makeNoise() { // four seamless cloud-like channels
    const N = 256, d = new Uint8Array(N * N * 4), R = seeded(4.2);
    for (let ch = 0; ch < 4; ch++) {
      const out = new Float32Array(N * N); let amp = 1;
      for (let o = 4; o <= 128; o *= 2) {
        const g = new Float32Array(o * o); for (let i = 0; i < g.length; i++) g[i] = R();
        const at = new Uint8Array(N), next = new Uint8Array(N), ease = new Float32Array(N); for (let i = 0; i < N; i++) { const f = i / N * o, t = f % 1; at[i] = f; next[i] = (at[i] + 1) % o; ease[i] = t * t * (3 - 2 * t); }
        for (let y = 0; y < N; y++) for (let x = 0, r0 = at[y] * o, r1 = next[y] * o, sy = ease[y]; x < N; x++) {
          const l = at[x], r = next[x], sx = ease[x], a = g[r0 + l] + (g[r0 + r] - g[r0 + l]) * sx, b = g[r1 + l] + (g[r1 + r] - g[r1 + l]) * sx; out[y * N + x] += amp * (a + (b - a) * sy);
        }
        amp *= .56;
      }
      const s = out.filter((_, i) => i % 7 === 0).sort(), a = s[Math.floor(s.length * .01)], b = s[Math.floor(s.length * .99)];
      for (let i = 0; i < out.length; i++) d[i * 4 + ch] = Math.max(0, Math.min(255, (out[i] - a) / (b - a) * 255));
    }
    noise = tex(N, N, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT, d); gl.generateMipmap(gl.TEXTURE_2D);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  }

  // ---------- meshes and instanced batches ----------
  const STRIDE = 48, meshes = new Map(), batches = new Map();
  function upload(part) {
    const m = { n: part.i.length, vb: gl.createBuffer(), ib: gl.createBuffer(), lo: 0, hi: 0, kit: {} }, by = new Uint8Array(part.v.buffer || part.v, part.v.byteOffset || 0, part.v.byteLength); gl.bindVertexArray(null);
    for (let i = 20; i < by.length; i += 24) if (by[i] < 32) m.lo |= 1 << by[i]; else m.hi |= 1 << by[i] - 32; // which materials it is made of
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, part.v, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, part.i, gl.STATIC_DRAW); return m;
  }
  function mesh(key, make) {
    let m = meshes.get(key); if (m) return m;
    const g = make(); m = { key, solid: upload(g.solid), glass: g.glass && g.glass.i.length ? upload(g.glass) : null, slots: g.slots, staff: g.staff };
    m.seats = m.slots.filter(s => s.pose !== 'bed'); m.beds = m.slots.filter(s => s.pose === 'bed'); meshes.set(key, m); return m;
  }
  const roomM = (type, w, hi, filled, h = 1) => mesh(`r|${type}|${w}|${hi ? 1 : 0}|${filled ? 1 : 0}|${h}`, () => roomMesh(type, w, hi, filled, h));
  const propM = (name, hi = true) => mesh(`p|${name}|${hi ? 1 : 0}`, () => propMesh(name, hi));
  const matM = (kind, mat) => mesh(`q|${kind}|${mat}`, () => {
    const b = new Builder(); if (kind === 'flat') b.patch([0, 0, 0], [1, 0, 0], [0, 0, -1], 1, 1, [0, 1, 0], 0xffffff, mat); else b.patch([0, 0, 0], [1, 0, 0], [0, 1, 0], 1, 1, [0, 0, 1], 0xffffff, mat); return b.finish();
  });
  const blobM = () => mesh('blob34', () => { // soft contact shadow
    const b = new Builder(), a = b.s, n = 16, c = b.v(a, 0, 0, 0, 0, 1, 0, 0, 34, 0);
    for (let i = 0; i <= n; i++) b.v(a, Math.cos(i / n * 6.28319), 0, Math.sin(i / n * 6.28319), 0, 1, 0, 0xffffff, 34, 0);
    for (let i = 1; i <= n; i++) a.i.push(c, c + i, c + i + 1); return b.finish();
  });
  function vao(part, ib) {
    const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, part.vb);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 24, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 16);
    gl.enableVertexAttribArray(3); gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, 24, 20);
    gl.bindBuffer(gl.ARRAY_BUFFER, ib);
    for (let i = 0; i < 6; i++) {
      gl.enableVertexAttribArray(4 + i);
      if (i < 2) gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, STRIDE, i * 16); else gl.vertexAttribPointer(4 + i, 4, gl.UNSIGNED_BYTE, true, STRIDE, 32 + (i - 2) * 4);
      gl.vertexAttribDivisor(4 + i, 1);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, part.ib); gl.bindVertexArray(null); return v;
  }
  class Batch {
    constructor(m, o) {
      this.m = m; Object.assign(this, { mode: 0, roomW: 3, roomH: 2.72, win: 0, warm: .6, stat: false, cast: false }, o);
      this.n = 0; this.ib = gl.createBuffer(); this.vs = vao(m.solid, this.ib); this.vg = m.glass ? vao(m.glass, this.ib) : null; this.grow(16); this.dirty = true;
    }
    grow(c) { const old = this.f, b = new ArrayBuffer(c * STRIDE); this.cap = c; this.f = new Float32Array(b); this.u = new Uint32Array(b); if (old) this.u.set(new Uint32Array(old.buffer)); }
    add(x, y, z, ry, sx, sy, sz, seed, c0 = 0xffffffff, c1 = 0xffffffff, c2 = 0, c3 = 0) {
      if (this.n >= this.cap) this.grow(this.cap * 2);
      const i = this.n++ * 12, f = this.f, u = this.u;
      f[i] = x; f[i + 1] = y; f[i + 2] = z; f[i + 3] = ry; f[i + 4] = sx; f[i + 5] = sy; f[i + 6] = sz; f[i + 7] = seed;
      u[i + 8] = c0; u[i + 9] = c1; u[i + 10] = c2; u[i + 11] = c3; this.dirty = true;
    }
    send() {
      if (!this.dirty || !this.n) return; this.dirty = false;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferData(gl.ARRAY_BUFFER, this.u.subarray(0, this.n * 12), this.stat ? gl.STATIC_DRAW : gl.DYNAMIC_DRAW);
    }
  }
  function batch(key, m, o) { let b = batches.get(key); if (!b) { b = new Batch(typeof m === 'function' ? m() : m, o); batches.set(key, b); } return b; }
  const prop = (name, o, tag = '') => batch('p|' + name + tag, () => propM(name, !(o && o.lo)), o);
  function clearBatches(stat) { for (const b of batches.values()) if (b.stat === stat) { b.n = 0; b.dirty = true; } }

  // ---------- time of day, seasons and weather ----------
  function setEnv(tick, dt, opt) {
    const day = Math.floor(tick / TPD), h = opt.hour != null ? opt.hour : (tick % TPD) / TPH; env.hour = h;
    const season = opt.season != null ? opt.season : Math.floor((day % 28) / 7); env.season = season; // spring, summer, autumn, winter: a week each
    const wild = opt.weather !== false && opt.hour == null && evOn('storm'), r = wild ? .95 : opt.sky != null ? opt.sky : hash(day * 13 + 5), r2 = hash(day * 29 + 11), wet = r > .76, c0 = opt.weather === false ? .12 : wet ? .95 : r > .52 ? .5 : .1 + r * .3;
    const span = wild || opt.sky != null || (h > 3 + r2 * 9 && h < 13 + r2 * 9), precip = opt.weather !== false && wet && span ? 1 : 0, k = Math.min(1, dt * .8);
    env.cloud += (mix(c0, .97, precip) - env.cloud) * k; env.rain += (precip - env.rain) * k; env.snowing = season === 3 ? 1 : 0; env.wild = (env.wild || 0) + ((wild ? 1 : 0) - (env.wild || 0)) * k;
    env.wet += ((precip && season !== 3 ? 1 : 0) - env.wet) * Math.min(1, k * .6); env.snow += ((season === 3 && opt.weather !== false ? .85 : 0) - env.snow) * k;
    const t = (h - DAWN) / (DUSK - DAWN) * Math.PI, near = h > DAWN - 1.5 && h < DUSK + 1.5, e = near ? Math.sin(t) : -1;
    const tm = (h < 12 ? h + 24 - DUSK : h - DUSK) / (24 - DUSK + DAWN) * Math.PI, em = Math.sin(tm);
    const dayK = smooth(-.12, .3, e), dusk = near ? Math.exp(-Math.pow((e - .05) / .2, 2)) : 0, c = env.cloud;
    env.night = 1 - smooth(-.1, .16, e); env.late = smooth(22, 26, h < 12 ? h + 24 : h) * smooth(30.5, 28.5, h < 12 ? h + 24 : h); env.day = dayK;
    let Z = mix3([.008, .013, .034], [.13, .29, .68], dayK), Hz = mix3([.030, .036, .075], [.56, .72, .92], dayK);
    Z = mix3(Z, [.16, .17, .36], dusk * .65); Hz = mix3(Hz, [1.05, .46, .20], dusk * .8 * (1 - c * .6));
    const gk = mix(.045, 1, dayK); Z = mix3(Z, [.40 * gk, .44 * gk, .50 * gk], c * .75); Hz = mix3(Hz, [.60 * gk, .64 * gk, .70 * gk], c * .7);
    env.Z = Z; env.H = Hz; env.F = mix3(Hz, Z, .12);
    const up = smooth(-.02, .14, e); let sc = mix3([1.9, .72, .26], [3.0, 2.72, 2.32], smooth(.05, .5, e)).map(v => v * up * (1 - c * .92));
    env.sun = norm3([Math.cos(t) * .8, Math.max(.12, e) * .95, .62]); env.sunV = norm3([Math.cos(t) * .33, e * .5 - .015, -1]);
    const g = smooth(-.16, .06, e) * (1 - c * .75) * mix(1.1, .45, dayK); env.sunG = [1.25, .62, .28].map((v, i) => mix(v, [1, .92, .78][i], smooth(.1, .6, e)) * g);
    env.moonV = norm3([Math.cos(tm) * .3, em * .24 + .015, -1]); env.moon = env.night * smooth(0, .2, em);
    if (up < .02) { env.sun = norm3([Math.cos(tm) * .6, Math.max(.3, em), .7]); sc = [.045, .062, .11].map(v => v * env.night * (1 - c * .7)); }
    env.sunC = sc; env.exp = mix(1.55, .92, dayK) * mix(1, 1.12, c * dayK) * (1 - .34 * (env.wild || 0) * dayK) * (1 + zap() * (calm() ? .25 : 1.1));
    env.leaf = [[0x7fa65a, 0xd9a0b4], [0x5e8c46, 0x6d9a4e], [0xc97a35, 0xb4552f], [0x8a8f86, 0x7d827a]][season];
  }

  // ---------- the lot and city, rebuilt only when something changes ----------
  const CONC = 0xc7c3ba, FRAME = 0x39424f, st = { stat: true }, stC = { stat: true, cast: true }, stL = { stat: true, leaf: true };
  function runs(f, test) { const out = [], end = G.lotR; let a = null; for (let x = G.lotL; x <= end; x++) { const on = x < end && test(f, x); if (on && a === null) a = x; if (!on && a !== null) { out.push([a, x]); a = null; } } return out; }
  const ZONE = 56, zoned = (k, o, x, tag = '') => { const n = Math.floor(x / ZONE), b = prop(k, o, tag + '#' + n); b.zx = n * ZONE; return b; };
  const stLN = { stat: true, leaf: true, near: 1 }, stLF = { stat: true, leaf: true, near: -1, lo: true };
  const isShaft = c => c > 0 && G.objs[c] && SHAFTS[G.objs[c].type];
  const isStair = c => c > 0 && G.objs[c] && (G.objs[c].type === 'stairs' || G.objs[c].type === 'escal');
  const HOODS = [[-31, -.4, 17, 15, 5, .11], [-58, -.4, 24, 24, 5, .73], [-92, -.4, 30, 12, 5, .37], [135, -.4, 18, 18, 5, .52], [157, -.4, 26, 30, 5, .88], [188, -.4, 34, 14, 5, .29], [-122, -.4, 26, 26, 5, .44], [-150, -.4, 24, 16, 5, .81], [-188, -.4, 32, 34, 5, .19], [228, -.4, 24, 27, 5, .66], [256, -.4, 15, 17, 5, .33], [276, -.4, 34, 31, 5, .57]]; // x, z, width, height, depth, seed
  function buildStatic() {
    clearBatches(true);
    const slab = prop('slab', stC), wall = prop('facade', st), metal = prop('metal', st, 's');
    const B = (b, x0, y0, z0, x1, y1, z1, col) => b.add(x0, y0, z0, 0, x1 - x0, y1 - y0, z1 - z0, hash(x0 * 7 + y0), rgba(col, 0));
    // floor plates; lift shafts and stairwells only get the walkway part
    const HI = highest();
    for (let L = MINF; L <= HI + 1; L++) {
      const built = x => !!(cell(L, x) || cell(L - 1, x)), tall = x => { const c = cell(L, x); return c > 0 && c === cell(L - 1, x) && G.objs[c].h > 1; }, solid = x => { const a = cell(L, x), b = cell(L - 1, x); return !(isShaft(a) && a === b) && !isStair(b) && !tall(x); }, y = L * 3;
      for (const [a, b] of runs(L, (f, x) => tall(x))) { B(prop('pane', st, 't'), a, y - .05, -1.12, b, y - .012, .1, 0xdfeef4); B(metal, a, y - .05, .1, b, y - .004, .125, 0xc3cad1); B(metal, a, y - .04, -1.14, b, y - .01, -1.11, 0xc3cad1); } // people still walk past the upper part of a tall room, on a narrow walkway of glass
      for (const [a, b] of runs(L, (f, x) => built(x) && !tall(x))) { B(slab, a - .16, y - .28, -1.2, b + .16, y - .012, .1, CONC); B(slab, a - .2, y - .29, .1, b + .2, y - .008, .13, FRAME); }
      for (const [a, b] of runs(L, (f, x) => built(x) && solid(x))) B(slab, a - (built(a - 1) ? 0 : .16), y - .28, -5.38, b + (built(b) ? 0 : .16), y - .012, -1.2, CONC);
    }
    const skin = batch('skin', () => matM('quad', 33), { stat: true, skin: true });
    for (let f = MINF; f <= HI; f++) for (const [a, b] of runs(f, (g, x) => !!cell(g, x))) {
      const c = f >= 0 ? FRAME : 0x5d6067; const hi = x => cell(f, x) > 0 && cell(f, x) === cell(f + 1, x) && G.objs[cell(f, x)].h > 1 ? 3 : 2.72; B(slab, a - .16, f * 3, -5.38, a, f * 3 + hi(a), .02, c); B(slab, b, f * 3, -5.38, b + .16, f * 3 + hi(b - 1), .02, c);
      if (f >= 0) B(skin, a, f * 3, .13, b, f * 3 + 3, 1.13, 0xffffff);
    }
    // a slim light under every room in the colour of its kind, so the tower can be read at a glance
    const line = prop('edge', { stat: true, line: true }, 'k');
    for (const o of allObjs()) if (TYPES[o.type]) { const t = catOf(o.type), n = o.type === 'lobby' ? null : o; if (n) B(line, o.x + .1, o.f * 3 - .2, .13, o.x + o.w - .1, o.f * 3 - .09, .15, VENUE[t] && t !== 'garden' && t !== 'restaurant' && t !== 'foodhall' ? blendHex(KIND[t], 0, .22) : KIND[t] || 0x8a94a2); if (n) for (let i = 0; i < upOf(o); i++) B(line, o.x + .35 + i * .5, o.f * 3 - .22, .13, o.x + .68 + i * .5, o.f * 3 - .07, .165, 0xfff6d8); /* one light for each upgrade */ }
    for (const o of objsOf('lobby')) for (const [a, b] of runs(o.f, (g, x) => cell(g, x) === o.id)) B(line, a + .1, o.f * 3 - .2, .13, b - .1, o.f * 3 - .09, .15, KIND.lobby);
    // roofs
    let top = null; roof = null; const PX = G.pad ? G.pad.x : 1e6, PF = padFloor(), under = (x, f) => PX < 1e6 && x > PX - 1.6 && x < PX + PAD.w + 1.6 && PF - f < 2;
    for (let f = 0; f <= HI; f++) for (const [a, b] of runs(f, (g, x) => !!cell(g, x) && !(g < MAXF && cell(g + 1, x)))) {
      const y = (f + 1) * 3, w = b - a;
      B(slab, a - .2, y, -.14, b + .2, y + .42, .13, FRAME); B(slab, a - .16, y, -5.38, b + .16, y + .42, -5.2, FRAME); B(metal, a - .22, y + .42, -.17, b + .22, y + .46, .15, 0xaeb6bf); B(prop('edge', st), a - .2, y + .3, .13, b + .2, y + .38, .15, 0xffd9a0);
      if (w >= 8 && (!top || f >= top.f)) top = { f, a, b, y };
      if (w < 5) continue;
      const n = Math.floor(w / 6);
      for (let i = 0; i < n; i++) {
        const x = a + (i + .5) * w / n; if (under(x, f)) continue; const h = hash(f * 31 + Math.round(x) * 7), k = f < 3 ? 'planter' : h < .3 ? 'hvac' : h < .5 ? 'solar' : h < .68 ? 'planter' : h < .84 ? 'lounge' : 'tank';
        prop(k, k === 'planter' ? stL : st).add(x, y, -2.8, 0, 1, 1, 1, h, rgba(k === 'planter' ? env.leaf[0] : 0x5f7f8c, 0), rgba(0xe9dfcc, 0));
      }
    }
    roof = top;
    if (top && top.f >= 12) { const at = [.82, .18, .5].map(q => top.a + (top.b - top.a) * q).find(x => !under(x, top.f)); if (at != null) prop('mast', st).add(at, top.y, -4, 0, 1, 1, 1, .3); }
    if (G.pad && PF) { // the helipad, with legs down to whatever roof is below it
      const y = (PF + 1) * 3; prop('helipad', stC).add(PX, y, 0, 0, 1, 1, 1, .3, rgba(0xffffff, 0));
      for (const q of [.6, 6, 11.4]) { let g = PF; while (g > 0 && PF - g < 30 && !cell(g, Math.floor(PX + q))) g--; if (g < PF && cell(g, Math.floor(PX + q))) for (const z of [-4.9, -.2]) B(metal, PX + q - .11, (g + 1) * 3, z - .11, PX + q + .11, y + .1, z + .11, 0x39424f); }
      if (top && top.f === PF && PX + PAD.w > top.a && PX < top.b) roof2 = PX - top.a > top.b - PX - PAD.w ? [top.a, Math.max(top.a + 4, PX - .5)] : [Math.min(top.b - 4, PX + PAD.w + .5), top.b]; else roof2 = null;
    } else roof2 = null;
    // earth, cut open wherever the basement is
    const soil = batch('soil', () => matM('quad', 31), st);
    for (let f = MINF; f < 0; f++) for (const [a, b] of runs(f, (g, x) => !cell(g, x))) B(soil, a - (a > G.lotL ? .001 : 460), f * 3, 0, b + (b < G.lotR ? .001 : 460), f * 3 + 3.001, 1, 0xffffff);
    for (let f = MINF; f < 0; f++) { if (cell(f, G.lotL)) B(soil, G.lotL - 460, f * 3, 0, G.lotL, f * 3 + 3.001, 1, 0xffffff); if (cell(f, G.lotR - 1)) B(soil, G.lotR, f * 3, 0, G.lotR + 460, f * 3 + 3.001, 1, 0xffffff); }
    B(soil, -460, -160, 0, COLS + 460, MINF * 3, 1, 0xffffff);
    for (const r of relics()) if (!shown(r)) { const mid = cell(r.f, r.x + 7); if (!isRoom(mid)) prop('buried_' + r.k, st).add(r.x, r.f * 3 + .1, mid ? -3.6 : .02, 0, 1, 1, 1, .4, rgba(0xffffff, 0), rgba(0xffffff, 0)); } // what lies in the rock, until somebody digs it out
    const gr = batch('ground', () => matM('flat', 30), st); gr.add(-700, -.03, 0, 0, 1520, 1, 31, .5); gr.add(-2200, -.8, -128, 0, 4600, 1, 1500, .5);
    batch('river', () => matM('flat', 32), st).add(-1500, -1.7, -31, 0, 3200, 1, 100, .5); B(slab, -700, -1.8, -31.3, 820, .02, -31, 0x9a968e);
    for (let x = -300; x < 420; x += 2) B(metal, x, 0, -30.7, x + .05, 1, -30.65, 0x3c4248);
    B(metal, -300, .98, -30.72, 420, 1.03, -30.62, 0x3c4248); B(metal, -300, .5, -30.7, 420, .53, -30.66, 0x3c4248);
    // trees, lamps and benches; the plaza ones step aside for the tower
    const leaf = i => rgba(env.leaf[hash(i * 3.1) > .5 ? 1 : 0], 0);
    const blob = (x, z, r, a) => batch('blobS', blobM, { stat: true, blob: true }).add(x, .012, z, 0, r, 1, r * .7, a);
    const T = (k, x, z, s, i) => { if (env.season === 3) k = k.replace('tree', 'bare'); for (const b of [zoned(k, stLN, x), zoned(k, stLF, x, 'far')]) b.add(x, 0, z, hash(i) * 6, s, s * (.9 + .2 * hash(i + 9)), s, hash(i + 4), leaf(i)); blob(x, z, 1.9 * s, .9); };
    for (let i = -11, x = -190 - 11 * 9.3; x < 415; x += 9.3, i++) {
      T(i % 2 ? 'treeA' : 'treeB', x + hash(i) * 2, -7.1, .72 + .2 * hash(i + 3), i + 50); T('treeA', x + 4 + hash(i) * 2, -19.4, .8 + .25 * hash(i + 5), i + 200);
      if (i % 2) T('treeB', x + hash(i) * 6, -28.4, 1, i + 400); zoned('bush', stL, x).add(x + 2, 0, -29.6, 0, 1, .8, 1, hash(i), leaf(i + 7));
    }
    for (let x = -287; x < 415; x += 14) { zoned('lamp', st, x).add(x, 0, -8.5, Math.PI, 1, 1, 1, .5); zoned('lamp', st, x).add(x + 7, 0, -18.1, 0, 1, 1, 1, .5); zoned('bench', st, x).add(x + 5, 0, -23.4, Math.PI, 1, 1, 1, .5); }
    const hoods = HOODS.concat(G.lotL > 10 ? [[G.lotL - 21, -.4, 19, 12, 5, .21], [G.lotR + 2, -.4, 21, 9, 5, .64]] : []).filter(q => q[0] + q[2] <= G.lotL || q[0] >= G.lotR), built = x => hoods.some(q => x > q[0] - 4 && x < q[0] + q[2] + 3); // the neighbors, until their land is bought
    const free = (x, r) => { for (let i = -r; i <= r; i++) if (cell(0, Math.round(x) + i)) return false; return true; };
    spots = []; for (let x = Math.min(-10, G.lotL + 2); x < Math.max(131, G.lotR); x += 4.2) if (free(x, 2)) spots.push(x);
    for (let x = -250, i = 1; x < 370; x += 6.5, i++) {
      if (!free(x, 3) || built(x)) continue;
      if (i % 3 === 0) T('treeB', x, -3.4, .8, i + 700); else if (i % 3 === 1) { zoned('bench', st, x).add(x, 0, -4.4, 0, 1, 1, 1, .5); blob(x, -4.4, 1, .7); } else zoned('planter', stL, x).add(x, 0, -2.6, 0, 1, 1, 1, .4, leaf(i));
    }
    // the city
    const F2 = (x, z, w, h, d, col, s) => wall.add(x, -3, z - d, 0, w, h + 3, d, s, rgba(col, 0)), pal = [0xbfb6a6, 0x8f9aa5, 0xa3917d, 0x6f7f8e, 0xc9c4ba, 0x7c6a5c, 0x9fb0ba, 0x59636e, 0xb59a80];
    for (const [x, z, w, h, d, s] of hoods) {
      wall.add(x, 0, z - d, 0, w, h, d, s, rgba(pal[Math.floor(s * 9)], 0)); B(slab, x - .3, h, z - d - .3, x + w + .3, h + .5, z + .3, 0xb8b3a9);
      prop('hvac', st).add(x + w * .3, h + .5, z - 2.4, 0, 1, 1, 1, s); prop('tank', st).add(x + w * .75, h + .5, z - 2.6, 0, 1, 1, 1, s);
    }
    const R = seeded(77.7);
    for (const [z, n, span, h0, h1, w0, w1] of [[-136, 46, 760, 14, 46, 14, 26], [-190, 48, 980, 24, 84, 16, 30], [-290, 50, 1300, 40, 150, 20, 36], [-430, 46, 1700, 60, 230, 24, 44], [-640, 44, 2200, 80, 270, 30, 60]]) for (let i = 0; i < n; i++) {
      const x = 60 + (i / n - .5) * span + (R() - .5) * span / n, u = Math.abs(x - 60) / span, c = Math.exp(-Math.pow((x - 20) / (span * .2), 2)), h = h0 + (h1 - h0) * Math.pow(R(), 1.6) * (.35 + .85 * c) * (1 - u * .5), w = w0 + R() * (w1 - w0), s = R(), col = pal[Math.floor(R() * pal.length)], zz = z - R() * 30;
      F2(x, zz, w, h, w * .8, col, s);
      if (h > h1 * .42) { F2(x + w * .18, zz - w * .15, w * .64, h * 1.16, w * .5, col, s); if (R() > .55) { const k = 1.4 + R() * 1.6; prop('mast', st).add(x + w / 2, h * 1.16, zz - w * .4, 0, 1.6, k, 1.6, s); } }
    }
    for (const b of batches.values()) if (b.stat) b.send();
  }

  // ---------- people ----------
  const SKIN = [0xf1c9a5, 0xe0ac7e, 0xc58c5c, 0x8d5a3a, 0x5f3b27, 0xf3d3b8, 0xa8714a, 0xd49a6a], HAIR = [0x1d1713, 0x3a2519, 0x5a3a22, 0x8a5a2e, 0xc79a5a, 0x2a2a2e, 0x9a9a9a, 0x6a2d1c];
  const SUIT = [0x2f3b4c, 0xe9ecef, 0x5b6f86, 0xb9c6d0, 0x3c3f46, 0xd9cfc0, 0x7a8f9e, 0x9aa88f], CASUAL = [0xc4643f, 0x3f7a8c, 0xe0b04a, 0x7c8a6a, 0xd98a8a, 0x5c6aa0, 0xe7e2d8, 0x8a4b6a, 0x4f8f6a, 0x35495e], LEGS = [0x23272e, 0x34405a, 0x4a4038, 0x6d6a62, 0x2c3a30, 0x8a7a62], BRIGHT = [0xff6b5a, 0xffc531, 0x3fa7ff, 0x5fd08a, 0xb18bff, 0xff9fc0, 0xff8a3c, 0x4ce1c8];
  const JERSEY = [[0x2a62b8, 0xf4f7fb], [0xffc531, 0x1d2430]];
  function look(p) { // a steady appearance from the person's name
    if (p._k) return p._k;
    let h = 7; for (const c of p.name) h = Math.imul(h, 31) + c.charCodeAt(0) | 0;
    const r = i => hash(h + i * 101), pk = (a, i) => a[Math.floor(r(i) * a.length)];
    const fl = (r(1) < .46 ? 1 : 0) | (r(1) < .46 && r(2) < .4 ? 2 : 0) | (p.kind === 'guest' ? 4 : 0) | (p.kind === 'visitor' && r(3) < .4 ? 8 : 0) | (p.kind === 'worker' && r(11) < .6 ? 16 : 0);
    const U = { cleaner: [0x2f9d8f, 0x3b5a66, 0], guard: [0x22335c, 0x1b2230, 16], thief: [0x17181c, 0x1f2126, 0] }[p.kind] || (p.vip && [0xf2d58a, 0xf4efe4, 0]) || (p.gala && [pk([0x15181f, 0x1f2536, 0xb3202e, 0x7a1f4a, 0x0f6b5c, 0xd9b45a, 0x3a2a6a], 4), pk([0x15181f, 0x1f2536], 5), 0]); if (U) return p._k = { top: U[0], leg: U[1], skin: pk(SKIN, 6), hair: p.kind === 'thief' ? 0x111114 : pk(HAIR, 7), fl: U[2] | (r(1) < .4 ? 1 : 0), s: .95 + r(8) * .12, seed: r(9), lane: r(10) };
    if (p.kind === 'player') { const j = JERSEY[p.side]; return p._k = { top: j[0], leg: j[1], skin: pk(SKIN, 6), hair: pk(HAIR, 7), fl: r(1) < .4 ? 1 : 0, s: 1.02 + r(8) * .1, seed: r(9), lane: r(10) }; }
    if (p.m && (p.m.a < 18 || p.m.a > 64)) { const a = p.m.a, kid = a < 18; return p._k = { top: pk(kid ? BRIGHT : CASUAL, 4), leg: pk(LEGS, 5), skin: pk(SKIN, 6), hair: kid ? pk(HAIR, 7) : pk([0xd6d8dc, 0xb9bcc2, 0x9a9a9a, 0xe9e6df], 7), fl: (r(1) < .5 ? 1 : 0) | (r(1) < .5 && r(2) < .4 ? 2 : 0) | (a < 13 ? 32 : 0), s: kid ? (a < 3 ? .44 : Math.min(.96, .5 + (a - 3) * .034)) : .9 + r(8) * .08, seed: r(9), lane: r(10) }; }
    return p._k = { top: pk(p.kind === 'worker' ? SUIT : CASUAL, 4), leg: pk(LEGS, 5), skin: pk(SKIN, 6), hair: pk(HAIR, 7), fl, s: .93 + r(8) * .14, seed: r(9), lane: r(10) };
  }
  const POSE = { stand: 0, sit: 2, type: 3, bed: 4, dance: 7 };
  let pb = null, blobB = null;
  function person(k, x, y, z, ry, pose, phase, lamp, inside, blob = true) {
    if (k.s < .9 && (pose === 2 || pose === 3)) y += (1 - k.s) * .46; // small people sit on the seat, not in it
    pb.add(x, y, z, ry, k.s, phase, pose, k.seed, rgba(k.top, 1), (rgba(k.leg, 0) & 0xffffff) | k.fl << 24, rgba(k.skin, inside ? 1 : 0), rgba(k.hair, lamp));
    if (blob && pose !== 4) blobB.add(x, y + .012, z, 0, .34, 1, .24, .95);
  }
  const staffer = (o, i) => { o._st = o._st || []; return o._st[i] || (o._st[i] = { name: 'staff' + o.id + '.' + i, kind: o.type === 'arena' && i < 8 ? 'player' : 'worker', side: i % 2 }); };
  const lines = new Map(); let linesFor = -1; // where people wait for an elevator: on whichever side has floor under it, and in front of the doors when neither has enough
  function lineSpots(s, f) {
    if (linesFor !== srev) { linesFor = srev; lines.clear(); } const key = s.id * 1000 + f; let L = lines.get(key); if (L) return L;
    const floor = (x, d) => { let n = 0; while (n < 9 && x >= X0 && x < X1 && cell(f, x)) { n++; x += d; } return n; }, a = floor(s.x - 1, -1), b = floor(s.x + 3, 1);
    const side = (n, d) => { const out = []; for (let c = 0; c < 13 && .9 + c * .62 <= n; c++) for (let r = 0; r < 2; r++) out.push({ x: (d < 0 ? s.x : s.x + 3) + d * (.35 + c * .62 + r * .26), z: r ? -.86 : -.34, ry: -d * (1.15 + .3 * hash(out.length + s.id)) }); return out; };
    L = a >= Math.min(b, 8) ? side(a, -1).concat(side(b, 1)) : side(b, 1).concat(side(a, -1)); for (let i = 0; i < 10; i++) L.push({ x: s.x + .5 + (i % 5) * .5, z: i < 5 ? -.34 : -.86, ry: Math.PI + .5 * hash(i + s.id) - .25 });
    lines.set(key, L); return L;
  }
  const asleepHour = () => env.hour > 22.5 || env.hour < 6.6;
  const seatList = (o, m) => (isCat(o, 'condo') || isCat(o, 'hotel')) && asleepHour() && m.beds.length ? m.beds.concat(m.seats) : m.seats;
  const lifted = () => cam.z < Q.card ? 1.1 : 0; // far out, rooms are flat pictures at the front: the elevator has to be in front of those
  const riderSpot = (s, i) => inFront(s) ? { x: s.x + .72 + (i % 5) * .39, z: -.34 - Math.floor(i / 5) * .28 + lifted() } : { x: s.x + .72 + (i % 5) * .39, z: -1.62 - Math.floor(i / 5) * .55 };
  function personPos(p, frac = 1) { // feet position of anyone who can be seen
    if (p.dead) return null;
    const k = look(p), s = G.objs[p.sid];
    if (p.st === WALK) return { x: mix(p.ox == null ? p.x : p.ox, p.x, frac), y: p.f * 3, z: -.24 - .72 * k.lane, dir: p.tx >= p.x ? 1 : -1 };
    if (p.st === STAIRS && p.legs) {
      const leg = p.legs[p.li], o = G.objs[p.tid]; if (!leg || !o) return null;
      const n = p.climb || 4, t = clamp((n - p.timer + frac) / n, 0, 1), up = leg.to > leg.from, u = up ? t : 1 - t; return { x: o.x + .3 + u * 2.4, y: Math.min(leg.from, leg.to) * 3 + u * 2.9, z: -2.5 - .4 * k.lane, dir: up ? 1 : -1 };
    }
    if (p.st === WAIT && s && s.q) { const q = s.q[p.f]; if (!q) return null; const i = q.u.indexOf(p), j = i >= 0 ? i : q.d.indexOf(p) < 0 ? -1 : q.u.length + q.d.indexOf(p); const a = j < 26 && lineSpots(s, p.f)[j]; if (!a) return null; return { x: a.x, y: p.f * 3, z: a.z, dir: 1 }; }
    if (p.st === RIDE && s && s.cars) for (const c of s.cars) { const i = c.pass.indexOf(p); if (i >= 0) { const a = riderSpot(s, i); return { x: a.x, y: mix(c.prev, c.pos, frac) * 3, z: a.z, dir: 1 }; } }
    const o = p.st === IN && G.objs[p.at];
    if (o && TYPES[o.type]) { const mid = { x: o.x + o.w / 2, y: o.f * 3, z: -2, dir: 1 }; if (cam.z < Q.card) return mid; const m = roomM(artOf(o), o.w, cam.z >= Q.hi, true, hOf(o)), a = seatList(o, m)[p.seat]; return a ? { x: o.x + a.x, y: o.f * 3 + a.y, z: a.z, dir: 1, sit: a.pose !== 'stand' } : mid; }
    return null;
  }

  // cars on the road, each lane keeping its own pace, and people out for a walk
  const LANES = [[-10.1, 1, 11], [-11.9, 1, 14], [-14.1, -1, 13], [-15.9, -1, 10]], traffic = [], walkers = [];
  {
    const R = seeded(9.1);
    LANES.forEach((L, li) => { for (let i = 0; i < 11; i++) traffic.push({ li, x: -160 + i * 40 + R() * 18, k: R() < .5 ? 'sedan' : R() < .72 ? 'suv' : R() < .6 ? 'van' : li % 3 === 0 ? 'bus' : 'sedan', c: [0xe9ecee, 0x1c2026, 0x9aa2aa, 0x9c2a2a, 0x24466e, 0x3f5a4a, 0xd8d2c4, 0x5a6470][Math.floor(R() * 8)], r: R() }); });
    for (let i = 0; i < 44; i++) walkers.push({ x: -70 + R() * 260, z: i % 3 ? -6 - R() * 2.4 : -18.6 - R() * 1.8, d: R() < .5 ? 1 : -1, v: 1 + R() * .5, r: R(), p: { name: 'walker' + i, kind: R() < .5 ? 'visitor' : 'x' } });
  }

  // ---------- per-frame gathering ----------
  const cards = { f: new Float32Array(16 * 256), n: 0 };
  const zap = () => bolt.t > .55 ? 0 : bolt.k * (bolt.t < .12 ? 1 : bolt.t < .2 ? .25 : Math.max(0, 1 - (bolt.t - .2) / .35) * .8); // how bright the lightning is right now
  function lampFor(o, h) {
    if (inDark() || o.broke || o.hurt) return 0;
    const n = o.who ? o.who.length : 0, c = catOf(o.type);
    if (c === 'office') return o.occ ? (n ? 1 : (h > 17.5 || h < 1) && hash(o.id * 3 + Math.floor(G.tick / TPD)) < .16 ? .75 : 0) : 0;
    if (c === 'condo' || c === 'hotel') return o.occ && n && ((h > 16.2 && h < 22.6 + hash(o.id) * 2) || (h > 5.8 + hash(o.id) && h < 8.6)) ? .92 : o.occ && n && h > 8 && h < 17 ? .35 : 0;
    if (shut(o)) return 0;
    if (o.type === 'theatre') return h > 13 && h < 22.5 ? (n > 8 ? .35 : .9) : .06;
    if (o.type === 'club') return openAt('club', h) ? .6 : .04;
    if (o.type === 'ballroom') return n > 4 ? 1 : h > 10 && h < 23 ? .55 : .06;
    if (o.type === 'restaurant') return h > 11 && h < 23.5 ? .9 : .07;
    if (o.type === 'arcade' || o.type === 'bowling' || o.type === 'aquarium' || o.type === 'observatory' || o.type === 'foodhall' || o.type === 'spa' || o.type === 'jazz' || o.type === 'rink' || o.type === 'cavern' || o.type === 'relic' || o.type === 'arena' || o.type === 'forum') return openAt(o.type, h) || n ? 1 : .08;
    if (o.type === 'school') return h > 7 && h < 17.5 ? 1 : .08;
    if (o.type === 'clinic') return h > 7 && h < 21 ? 1 : .3;
    if (o.type === 'cafe') return h > 6.5 && h < 22 ? 1 : .1;
    if (o.type === 'shop') return h > 9 && h < 21 ? 1 : .14;
    if (o.type === 'cinema') return h > 12 && h < 23 ? (n > 3 ? .32 : .85) : .08;
    return o.type === 'garden' ? mix(.25, 1, env.night) : o.type === 'parking' ? .9 : 1;
  }
  const evalCol = r => r >= 70 ? 0x3f8cff : r >= 40 ? 0xffc531 : 0xff4646;
  let vis = null, chunkCache = [], chunkRev = -1;
  const artOf = o => o.type === 'relic' ? 'relic_' + relicKind(o) : o.type; // every find has an exhibit of its own
  function chunks() { // rooms, plus lobbies and bare floor cut into pieces
    if (chunkRev === rev) return chunkCache; chunkRev = rev; chunkCache = [];
    const cut = (o, type, f, x, w, max) => { const n = Math.ceil(w / max); for (let i = 0; i < n; i++) { const a = Math.floor(i * w / n), b = Math.floor((i + 1) * w / n); chunkCache.push({ o, type, art: type, f, x: x + a, w: b - a, v: 0, filled: true }); } };
    for (const o of allObjs()) {
      if (!TYPES[o.type]) continue;
      if (o.type === 'lobby') { let a = -1; for (let x = o.x; x <= o.x + o.w; x++) { const on = x < o.x + o.w && cell(o.f, x) === o.id; if (on && a < 0) a = x; if (!on && a >= 0) { cut(o, 'lobby', o.f, a, x - a, 20); a = -1; } } }
      else chunkCache.push({ o, type: o.type, art: artOf(o), f: o.f, x: o.x, w: o.w, h: hOf(o), v: TYPES[o.type].cat ? o.id % 4 : o.id % 2, filled: !(TYPES[o.type].cat === 'office' || TYPES[o.type].cat === 'condo') || o.occ });
    }
    for (let f = MINF, n = highest(); f <= n; f++) for (const [a, b] of runs(f, (g, x) => cell(g, x) === -1)) cut(null, 'bare', f, a, b - a, 8);
    return chunkCache;
  }
  function addCard(c, y, uv, lamp, warm, ov, high = 2.72) {
    if ((cards.n + 1) * 16 > cards.f.length) { const f = new Float32Array(cards.f.length * 2); f.set(cards.f); cards.f = f; }
    const i = cards.n++ * 16, f = cards.f; f[i] = c.x; f[i + 1] = y; f[i + 2] = c.w; f[i + 3] = high; f.set(uv, i + 4); f[i + 8] = lamp; f[i + 9] = warm;
    f[i + 12] = (ov & 255) / 255; f[i + 13] = (ov >> 8 & 255) / 255; f[i + 14] = (ov >> 16 & 255) / 255; f[i + 15] = (ov >>> 24) / 255;
  }
  function gather(dt, frac, opt) {
    clearBatches(false); cards.n = 0;
    const h = env.hour, z = cam.z, d = H / (FOV * z), pad = 1 + 6 / d, hw = W / 2 / z * pad + 1, hh = H / 2 / z * pad + Math.min(4, 5.2 * lensK()) + 1;
    const x0 = cam.x - hw, x1 = cam.x + hw, y0 = cam.y - hh, y1 = cam.y + hh, detail = z >= Q.hi, card = z < Q.card, now = performance.now(); vis = { x0, x1, y0, y1 };
    const pk = z >= Q.pHi ? 'H' : z >= Q.pLo ? 'L' : 'T';
    pb = batch('people' + pk, () => mesh('person' + pk, () => pk === 'H' ? personMesh(true) : pk === 'L' ? personMesh(false) : personTiny()), { mode: 2, warm: .5, cast: true });
    blobB = batch('blobD', blobM, { blob: true });
    for (const c of chunks()) {
      const o = c.o, y = c.f * 3, H = c.h || 1; if (o) { const t = lampFor(o, h); o._l = o._l == null || opt.jump ? t : o._l + (t - o._l) * Math.min(1, dt * 3); }
      if (c.x > x1 || c.x + c.w < x0 || y > y1 || y + 3 * H < y0) continue;
      const lamp = o ? o._l : 0, tn = (TINTS[c.type] || TINTS.office)[c.v], warm = WARM[c.type] || 0; let ov = 0, dy = 0;
      if (opt.rate) ov = o && o.ev != null && c.type !== 'lobby' && (o.occ || !TYPES[o.type].cat) ? rgba(evalCol(rating(o)), .74) : rgba(0x3a4350, .8);
      if (o && o.broke) ov = rgba(0x0d0b0a, .84); else if (o && o.hurt && !opt.rate) ov = o.how === 'w' ? rgba(0x1f7fa6, .34) : rgba(0x4a4038, card ? .62 : .3); else if (o && o.fire && !opt.rate) ov = rgba(0xff6a1e, .16 + .1 * Math.sin(time * 9 + o.id));
      if (o && highlight === o.id && !ov) ov = rgba(0xffffff, .10 + .06 * Math.sin(time * 4));
      if (o && o._t0) { const a = (now - o._t0) / 420; if (a < 1) { const q = 1 - Math.pow(1 - Math.max(0, a), 3); dy = (1 - q) * 1.6; ov = rgba(blendHex(kindOf(c.type), 0xffffff, .15), (1 - q) * .85); } else o._t0 = 0; }
      if (card && !dy) { const uv = cardFor(c, 0), more = []; for (let r = 1; r < H; r++) { const u = cardFor(c, r); if (u) more.push(u); } if (uv && more.length === H - 1) { if (!ov && c.type !== 'bare' && !opt.rate) ov = rgba(kindOf(c.type), smooth(17, 4, z) * (c.filled ? .62 : .26) * (1 - .65 * env.night)); addCard(c, y, uv, lamp, warm, ov, H > 1 ? 3 : 2.72); more.forEach((u, i) => addCard(c, y + 3 * (i + 1), u, lamp, warm, ov, i === H - 2 ? 2.72 : 3)); continue; } }
      const m = roomM(c.art, c.w, detail, c.filled, H);
      batch(m.key, m, { mode: 1, roomW: c.w, roomH: highOf(H), win: HAS_WIN(c.type) ? 1 : 0, warm, cast: true, leaf: c.type === 'garden' }).add(c.x, y + dy, 0, 0, 1, 1, 1, c.v * .27 + .06, rgba(tn[0], lamp), rgba(c.type === 'lobby' || c.type === 'bare' ? tn[1] : blendHex(tn[1], kindOf(c.type), .16), 0), ov);
      if ((!c.filled || c.type === 'bare') && c.w >= 4 && hash(c.f * 7 + c.x) < .8) { prop('works', { mode: 1, cast: true }).add(c.x + c.w * .5, y, -3.4, hash(c.x + c.f) - .5, 1, 1, 1, .2, rgba(0xffffff, 0)); prop('bulb', { mode: 1 }).add(c.x + c.w * .5, y, -2.7, 0, 1, 1, 1, .2, rgba(0xffffff, env.night * .8)); }
      if (c.type === 'parking' && !card) { const n = Math.round((h > 8 && h < 21 ? 2.4 : .8) + hash(o.id + Math.floor(G.tick / TPH / 3)) - .4); for (let i = 0; i < Math.min(3, n); i++) { const k = (i + o.id) % 3, cx = c.x + 1.55 + k * 2.46; prop(k === 1 ? 'suv' : 'sedan', { mode: 1 }, 'g').add(cx, y, -2.95, -Math.PI / 2, 1, 1, 1, .3, rgba([0x9aa2aa, 0x24466e, 0x9c2a2a, 0xe9ecee, 0x3f5a4a][(o.id * 3 + k * 7) % 5], lamp)); blobB.add(cx, y + .012, -2.95, 0, 1.4, 1, 2.6, 1.2); } }
      if (card || !c.filled || !o) continue;
      const list = seatList(o, m), wl = Math.max(lamp, .02);
      if (o.type === 'aquarium' && z > 12) for (let i = 0, up = 3 * (H - 1); i < 26 * H; i++) { const r = hash(i * 13 + o.id), v = .22 + r * .4, a = time * v * .35 + r * 40, X = Math.sin(a), d = Math.cos(a) > 0 ? 1 : -1, k = i % 9 === 0 ? 2.6 : .8 + r; prop('fish', { mode: 1, roomW: 18 }).add(c.x + 9 + X * 7.9, y + .85 + (1.4 + up) * hash(i * 7 + 3) + .08 * Math.sin(time + i), -4.9 + hash(i * 3 + 1) * 1.1, d > 0 ? 0 : Math.PI, k, k, k, r, rgba([0xff8a3c, 0xffd23f, 0x5fb8ff, 0xff6f91, 0xe9f2ff, 0x6fe0b0][i % 6], .9), rgba(0xffffff, 0)); }
      if (list.length) for (const p of o.who) { const s = list[p.seat]; if (s && !p.dead) person(look(p), c.x + s.x, y + dy + s.y, s.z, s.ry, POSE[s.pose], 0, wl, 1, s.pose === 'stand'); }
      if (o.fam && o.fam.pet && o.occ && z > 15) pet(o, c.x, y, h, wl);
      if (m.staff.length && lamp > .5) m.staff.forEach((s, i) => person(look(staffer(o, i)), c.x + s.x, y + s.y, s.z, s.ry, POSE[s.pose], 0, wl, 1));
    }
    // stairs, elevators and the people using them
    for (const o of allObjs()) if (o.fire && o.x < x1 && o.x + o.w > x0 && o.f * 3 < y1 && topOf(o) * 3 + 3 > y0) for (let i = 0, n = Math.max(2, Math.round(o.w / 1.6)); i < n; i++) { const s = .75 + .35 * hash(i + o.id); prop('blaze', { leaf: true }).add(o.x + (i + .5) * o.w / n, o.f * 3, -1.6 - 1.5 * hash(i * 5 + o.id), 0, s, s, s, hash(i * 3), 0xffffffff); }
    for (const o of hurtRooms()) if (o.x < x1 && o.x + o.w > x0 && o.f * 3 < y1 && topOf(o) * 3 + 3 > y0) {
      if (o.how === 'w') prop('flood', { mode: 0 }).add(o.x + .02, o.f * 3 + .52 + .03 * Math.sin(time * 1.4 + o.id), -.02, 0, o.w - .04, 1, 1, .5, rgba(0xffffff, 0));
      if (atWork(o) && z > 9) { prop('works', { mode: 1, cast: true }).add(o.x + o.w * .5, o.f * 3, -2.2, .3, 1, 1, 1, .2, rgba(0xffffff, .5)); prop('bulb', { mode: 1 }).add(o.x + o.w * .5, o.f * 3, -1.9, 0, 1, 1, 1, .2, rgba(0xffffff, .9)); }
      if (o.how !== 'w') { prop('tape', { mode: 0 }).add(o.x, o.f * 3, 0, 0, o.w, 1, 1, .5, rgba(0xffffff, 0)); for (let i = 0, n = Math.max(1, Math.round(o.w / 5)); i < n; i++) prop('rubble', { mode: 0 }).add(o.x + (i + .3 + .4 * hash(i + o.id)) * o.w / n, o.f * 3, -1.7 - hash(o.id * 3 + i), hash(o.id + i) * 6, .9, .9, .9, .5, rgba(0xffffff, 0)); }
    }
    const lit = k => inDark() ? k * .07 : k;
    for (const o of flights()) if (o.x < x1 && o.x + 3 > x0 && o.f * 3 < y1 && o.f * 3 + 3 > y0) prop(o.type, { mode: 1, win: 1, cast: true }).add(o.x, o.f * 3, 0, 0, 1, 1, 1, .3, rgba(0xffffff, lit(.55)), rgba(0xffffff, 0), highlight === o.id ? rgba(0xffffff, .16) : 0);
    const door = prop('door', { mode: 1, warm: .4, cast: true }), pass = prop('pass', { mode: 1, warm: .4 }), back = prop('shaftBack', { mode: 1, warm: .2 }), car = prop('car', { mode: 1, warm: .7, cast: true }), rope = prop('metal', { mode: 0 }, 'd'), dot = prop('dot', {}), rail = prop('rail', { mode: 1, warm: .4 });
    for (const s of shafts()) {
      if (s.x > x1 || s.x + 3 < x0 || s.bot * 3 > y1 || (s.top + 1) * 3 < y0) continue;
      const at = new Set(), hl = s.jam ? rgba(0x5a3a24, .5) : highlight === s.id ? rgba(0xffffff, .16) : 0, ex = s.type === 'express', front = inFront(s), lz = front ? lifted() : 0;
      if (!front) back.add(s.x, s.bot * 3, -5.2, 0, 3, (s.top - s.bot + 1) * 3 - .3, 1, .3, rgba(0xffffff, lit(.55)), rgba(0xffffff, 0), hl);
      for (const c of s.cars) {
        const y = mix(c.prev != null ? c.prev : c.pos, c.pos, frac) * 3; at.add(c.pos); if (y > y1 || y + 3 < y0) continue;
        car.add(s.x, y + .02, front ? .6 + lz : 0, 0, 1, 1, front ? .5 : 1, .4, rgba(0xffffff, lit(1)), rgba(0xffffff, 0)); rope.add(s.x + 1.47, y + 2.6, front ? -.55 + lz : -2.3, 0, .05, Math.max(.1, (s.top + 1) * 3 - .4 - y - 2.6), .05, .3, rgba(0x4a4f55, 0));
        for (let i = 0; i < Math.min(c.pass.length, 15); i++) { const k = look(c.pass[i]), a = riderSpot(s, i); person(k, a.x, y + .06, a.z, .2 - k.seed * .4, i % 4 === 1 ? 5 : 0, 0, 1, 1, z > 20); }
      }
      for (let f = Math.max(s.bot, Math.floor(y0 / 3)); f <= Math.min(s.top, Math.ceil(y1 / 3)); f++) {
        if (front) {
          const stop = serves(s, f); rail.add(s.x, f * 3, lz, 0, 1, 1, 1, .3, rgba(!stop ? 0x2a2f38 : at.has(f) ? 0x6affa0 : ex ? 0x8ab8ff : s.type === 'service' ? 0xffffff : 0xff9a40, lit(.8)), rgba(0xffffff, 0), hl);
          for (let i = 0; i < 3; i++) if (!isRoom(cell(f, s.x + i))) { let n = 1; while (i + n < 3 && !isRoom(cell(f, s.x + i + n))) n++; pass.add(s.x + i, f * 3, 0, 0, n / 3, 1, 1, .3, rgba(0xffffff, lit(.8)), rgba(0xffffff, 0), hl); i += n; }
          continue;
        }
        if (serves(s, f)) door.add(s.x, f * 3, 0, 0, 1, 1, 1, .3, rgba(at.has(f) ? 0x6affa0 : ex ? 0x8ab8ff : s.type === 'service' ? 0xffffff : 0xff9a40, lit(.8)), rgba(0xffffff, 0), hl); else pass.add(s.x, f * 3, 0, 0, 1, 1, 1, .3, rgba(0xffffff, lit(.8)), rgba(0xffffff, 0), hl);
      }
      for (const k in s.q) {
        const y = +k * 3; if (y > y1 || y + 3 < y0) continue; const spots = lineSpots(s, +k); let i = 0;
        for (const list of [s.q[k].u, s.q[k].d]) for (const p of list) {
          const pos = i < 26 && spots[i++]; if (!pos) break; const k2 = look(p), wt = G.tick - p.qT; person(k2, pos.x, y, pos.z, pos.ry, k2.seed < .45 ? 5 : 0, 0, .9, 1);
          if (wt > 60) { const a = .11 + .02 * Math.sin(time * 6 + i); dot.add(pos.x, y + 1.98 * k2.s, pos.z, 0, a, a, a, .5, rgba(wt > 120 ? 0xff3b30 : 0xffb020, 0)); }
        }
      }
    }
    for (const p of active) {
      if (p.st !== WALK && p.st !== STAIRS) continue; const q = personPos(p, frac); if (!q || q.x < x0 || q.x > x1 || q.y > y1 || q.y + 2 < y0) continue;
      const k = look(p), climb = p.st === STAIRS && p.climb !== 2; if (p.vip || p.kind === 'thief' || p.run) { const a = Math.max(.12, 3.2 / z); dot.add(q.x, q.y + 2.02 + a * .4, q.z, 0, a, a, a, .5, rgba(p.vip ? 0xffd23f : p.run ? 0x3f8cff : 0xff3b30, 0)); }
      person(k, q.x, q.y, q.z, q.dir > 0 ? Math.PI / 2 : -Math.PI / 2, climb ? 6 : p.st === STAIRS ? 0 : 1, climb ? time * 9 : q.x * 2.7 * q.dir + k.seed * 6, .9, 1, !climb);
    }
    // street life
    street(h, z, y0, y1, dt); const party = evOn('festival'), busy = party && h > 8 && h < 23 ? 1.1 : h < 5.5 ? .18 : h < 7 ? .5 : h < 20 ? 1 : h < 23 ? .65 : .3, near = y0 < 7;
    for (const c of traffic) {
      const [cz, dir, v] = LANES[c.li]; c.x += v * dir * dt * (1 - env.wet * .25); if (c.x > 290) c.x -= 440; if (c.x < -150) c.x += 440;
      if (!near || c.r > busy || c.x < x0 - 12 * pad || c.x > x1 + 12 * pad) continue;
      prop(c.k, { lo: z < 20 }, z < 20 ? 'l' : '').add(c.x, 0, cz, dir > 0 ? 0 : Math.PI, 1, 1, 1, c.r, rgba(c.k === 'bus' ? 0x2f7d6a : c.k === 'van' ? 0x2a5fa0 : c.c, 0)); blobB.add(c.x, .012, cz, 0, c.k === 'bus' ? 6.6 : 3, 1, 1.7, 1.2);
    }
    for (const w of walkers) { w.x += w.v * w.d * dt; if (w.x > 200) w.x -= 270; if (w.x < -80) w.x += 270; if (near && w.r < busy * .95 && z > 6) person(look(w.p), w.x, 0, w.z, w.d > 0 ? Math.PI / 2 : -Math.PI / 2, 1, w.x * 2.7 * w.d, 0, 0); }
    if (near || z < 8) { prop('boat', {}).add((time * 3.2 + 370) % 620 - 250, -1.75, -72, 0, 1, 1, 1, .5); prop('boat', {}).add(340 - (time * 2.1 + 300) % 640, -1.75, -101, Math.PI, .8, .8, .8, .2); }
    if (festive(Math.floor(G.tick / TPD)) && h > 18 && y1 > 6) { const k = smooth(18, 19, h) * smooth(23.9, 23, h), L = prop('lantern', {}); for (let i = 0; i < 90 * k; i++) { const r = hash(i * 17 + 5), u = (time * (.012 + .01 * r) + hash(i * 3)) % 1, a = .8 + r * .7; L.add(-10 + hash(i * 7) * 140 + Math.sin(time * .3 + i) * 1.5, 2 + u * 150, -6.5 - 34 * hash(i * 11), 0, a, a, a, r, 0xffffffff); } }
    if (party && h > 9 && h < 23 && y1 > 4) { const L = prop('balloon', {}), C = [0xe0533a, 0xffb52e, 0x2f9d8f, 0x5fa8ff, 0xd977c8, 0xffffff]; for (let i = 0; i < 64; i++) { const u = (time * (.016 + .01 * hash(i * 5)) + hash(i * 3 + 1)) % 1, a = Math.max(1.5 + hash(i * 9) * .9, 14 / z); L.add(-12 + hash(i * 7 + 2) * 146 + Math.sin(time * .5 + i) * 1.2, 1.5 + u * 130, -6.2 - 26 * hash(i * 11 + 4), 0, a, a, a, .5, rgba(C[i % 6], 0)); } }
    flyDrone(dt, z); flyCrane(dt); flyHeli(dt);
    if (near && z > 3 && !quiet) for (const q of lotsForSale()) prop('plot', {}).add(q.x, 0, -.2, 0, 1.5, 1.5, 1.5, .5);
    for (const b of batches.values()) if (!b.stat) b.send();
  }

  // ---------- the animals: they wander about the front of their home, and curl up at night ----------
  const FUR = { dog: [0xc58c5c, 0x4a3a30, 0xe9dcc6, 0x8a6a4a], cat: [0x3a3634, 0xd98a4a, 0xd9d4cc, 0x8f8a86], rabbit: [0xe9e2d8, 0xa98a6c, 0x8f8a86, 0xffffff], parrot: [0xffffff], tortoise: [0xffffff] }, PACE = { dog: .5, cat: .28, rabbit: .3, parrot: 0, tortoise: .05 };
  function pet(o, x, y, h, lamp) {
    const k = o.fam.pet, r = hash(o.id * 5), v = PACE[k] || 0, a = time * v * (.7 + r * .6) + r * 40, rest = asleepHour() || Math.sin(a * .37) > .45, wide = o.w - 1.6, u = rest ? hash(o.id + Math.floor(a / 9)) : .5 + .5 * Math.sin(a), d = Math.cos(a) > 0 ? 1 : -1, X = x + .8 + (v ? u : r) * wide, hop = rest || !v || k === 'tortoise' ? 0 : Math.abs(Math.sin(a * (k === 'rabbit' ? 22 : 30))) * (k === 'rabbit' ? .1 : .025), f = FUR[k];
    prop(k, { cast: true }).add(X, y + hop, -1.32 + .16 * r, rest || !v ? r * 6 : d * Math.PI / 2, 1, 1, 1, r, rgba(f[Math.floor(r * f.length)], lamp)); blobB.add(X, y + .012, -1.32 + .16 * r, 0, .24, 1, .16, .9);
  }

  // ---------- a crane on the roof for as long as the tower is growing ----------
  let craneK = 0, grewAt = -1e9, topSeen = -1;
  function flyCrane(dt) {
    const r = roof, t = highest(); if (topSeen >= 0 && t > topSeen) grewAt = G.tick; topSeen = t; const on = r && r.f > 5 && r.b - r.a > 9 && (G.auto ? !nextBuild().small : G.tick - grewAt < 2 * TPD && G.tick >= grewAt);
    craneK = clamp(craneK + (on ? dt : -dt) * .8, 0, 1); if (!craneK || !r) return; const x0 = r.a + (r.b - r.a) * .2, x = G.pad && x0 > G.pad.x - 2 && x0 < G.pad.x + PAD.w + 2 ? r.a + (r.b - r.a) * .7 : x0, k = craneK * craneK * (3 - 2 * craneK); prop('crane', { cast: true }).add(x, r.y - 11 * (1 - k), -3, 0, 1, 1, 1, .5); prop('jib', { cast: true }).add(x, r.y + 11.2 - 11 * (1 - k), -3, .5 + Math.sin(time * .05) * 1.5 + (speed ? 0 : 0), 1, 1, 1, .5);
  }

  // ---------- the helicopter: in from the right, a few seconds on the pad, and off to the left ----------
  let jolted = 0; const jolt = m => { jolted = Math.max(jolted, m); };
  const he = { t: -1, vip: 0, spin: 0 }, HELI = [5.5, 10, 15.5];
  function chopper(vip) { if (!G.pad || !padFloor() || (he.t >= 0 && he.t < HELI[1])) return false; he.t = 0; he.vip = vip ? 1 : 0; return true; }
  function flyHeli(dt) {
    if (he.t < 0) return; if (!G.pad || he.t > HELI[2]) { he.t = -1; return; } if (speed) he.t += dt; const y0 = (padFloor() + 1) * 3 + 1.2, hi = Math.max(12, (roof ? roof.y : 0) - y0 + 9), come = he.t < HELI[0], go = he.t > HELI[1], u = come ? 1 - he.t / HELI[0] : go ? (he.t - HELI[1]) / (HELI[2] - HELI[1]) : 0; // u: 0 on the pad, 1 far away
    const out = smooth(.3, 1, u), x = G.pad.x + 6 + (go ? -1 : 1) * 120 * out * out, y = y0 + hi * smooth(0, .55, u) + 14 * out + (u > .02 ? Math.sin(time * 2.2) * .12 : 0), tint = rgba(he.vip ? 0xffc93a : 0x2f9d8f, 0); if (speed) he.spin += dt * (u ? 21 : 13);
    prop('heli', { cast: true }).add(x, y, -2.4, Math.PI, 1, 1, 1, .5, tint); prop('rotor', { cast: true }).add(x - .2, y + 3.18, -2.4, he.spin, 1, 1, 1, .5, rgba(0xffffff, 0));
  }

  // ---------- what a festival, a film crew or a storm leaves on the street ----------
  const setAt = () => { const m = roof ? (roof.a + roof.b) / 2 : 60, L = [...spots].sort((a, b) => Math.abs(a - m) - Math.abs(b - m)), left = L[0] < m; return L.filter(x => x < m === left).slice(0, 4); }; // the four free places closest to the tower
  let spots = []; const bolt = { t: 9, k: 0, x: 60, seed: 1 };
  function street(h, z, y0, y1, dt) {
    bolt.t += dt; if (evOn('storm') && !G.ev.snow && speed && bolt.t > 5 && Math.random() < dt / 9) { bolt.t = 0; bolt.k = .4; bolt.x = null; } // far-off flashes in between
    if (y0 > 7 || !G.ev || G.ev.ask) return; const lamp = env.night > .3 ? .9 : .4;
    if (G.ev.k === 'festival') spots.forEach((x, i) => { if (i > 23) return; if (z > 6) for (let j = 0; j < 3; j++) { const w = walkers[(i * 3 + j) % walkers.length]; person(look(w.p), x - .9 + j * .85, 0, j ? -1.3 + .3 * hash(i * 3 + j) : -3.6, j ? Math.PI + .4 * (j - 1) : 0, 0, 0, 0, 0); } prop('stall', {}).add(x, 0, -2.4 - .5 * hash(i), 0, 1, 1, 1, .5, rgba(0xffffff, lamp)); blobB.add(x, .012, -2.4, 0, 1.6, 1, 1.1, 1); });
    else if (G.ev.k === 'film' && spots.length) { const m = roof ? (roof.a + roof.b) / 2 : 60, L = setAt(); if (z > 6) for (let j = 0; j < 5; j++) { const w = walkers[j * 2 + 1]; person(look(w.p), L[1] + (j - 2) * 1.1 + (j > 2 ? 3 : 0), 0, -3 - .5 * hash(j), j < 2 ? 1.4 : j < 4 ? -1.4 : 0, 0, 0, 0, 0); } L.forEach((x, i) => { if (i === 3) prop('van', { lo: z < 20 }, z < 20 ? 'l' : '').add(x, 0, -4.2, 0, 1, 1, 1, .3, rgba(0x2a5fa0, 0)); else prop(i === 1 ? 'camera' : 'filmlamp', {}).add(x, 0, -2.2, x < m ? -Math.PI / 2 : Math.PI / 2, 1, 1, 1, .5, rgba(0xffffff, 1)); blobB.add(x, .012, i === 3 ? -4.2 : -2.2, 0, i === 3 ? 3 : .7, 1, i === 3 ? 1.7 : .6, 1); }); }
    else if (G.ev.k === 'blackout' && G.ev.paid && spots.length) prop('van', { lo: z < 20 }, z < 20 ? 'l' : '').add(spots[Math.floor(spots.length / 2)], 0, -4.2, 0, 1, 1, 1, .3, rgba(0xe0a52e, 1));
  }

  // ---------- the builder drone, the neon sign and the searchlights ----------
  let roof = null, roof2 = null; const dr = { x: 0, y: 0, on: 0, job: null, t: 9, k: 1 }, sign = { text: null, t: null, a: 1 };
  function visit(o) { if (TYPES[o.type]) { dr.job = { x: o.x + o.w / 2, y: o.f * 3 + 1.4, w: o.w, c: kindOf(o.type) }; dr.t = 0; } }
  function flyDrone(dt, z) { // it flies to whatever autopilot builds, and waits above the roof in between
    const r = roof || { a: 50, b: 70, y: 3 }; dr.t += dt; if (dr.t > 3.2) dr.job = null; const s = clamp(30 / (1.9 * z), 1, 9), k = Math.min(1, dt * 3.4), sway = Math.sin(time * .5);
    const X = dr.job ? dr.job.x : (r.a + r.b) / 2 + sway * (r.b - r.a) * .42, Y = dr.job ? dr.job.y + 1.6 * s : r.y + 4.4 + 1.5 * s + Math.sin(time * 1.3) * .3;
    if (!dr.on && G.auto) { dr.x = X; dr.y = Y + 12; } dr.on = clamp(dr.on + (G.auto ? dt : -dt) * 1.5, 0, 1); if (!dr.on) return; const vx = X - dr.x; dr.x += vx * k; dr.y += (Y - dr.y) * k; dr.k = s;
    prop('drone', {}).add(dr.x, dr.y + (1 - dr.on) * 8, 1.4 + s * .3, clamp(vx * .05, -.5, .5), s * dr.on, s * dr.on, s * dr.on, .3, rgba(0x4ce1c8, 0));
  }
  function makeSign(text) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), font = '800 92px system-ui, "Segoe UI", sans-serif'; g.font = font; if ('letterSpacing' in g) g.letterSpacing = '10px'; c.width = Math.min(2048, Math.ceil(g.measureText(text).width) + 40); c.height = 128;
    g.font = font; if ('letterSpacing' in g) g.letterSpacing = '10px'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(text, c.width / 2 + 5, 68, c.width - 16);
    if (sign.t) gl.deleteTexture(sign.t); sign.t = tex(c.width, c.height, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR_MIPMAP_LINEAR); gl.bindTexture(gl.TEXTURE_2D, sign.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); sign.text = text; sign.a = c.width / c.height;
  }
  // the tower as a screen: one lamp for every two tiles of every floor, worked out twenty times a second and laid over the front (the pictures are in lights.js)
  const led = { t: null, w: 0, h: 0, rev: -1, at: -1, on: null, px: null };
  function drawLed(q) {
    if (!G.beam || G.beam.off || inDark() || rateView || typeof beamNow !== 'function') return; const h = env.hour, dim = smooth(BEAM.from, BEAM.from + .25, h) * smooth(BEAM.to, BEAM.to - .2, h) * env.night; if (dim < .02) return;
    const top = highest(), near = (top + 1) * 3 * cam.z / H, k = dim * smooth(2.6, 1.4, near) * (tool !== 'look' ? .35 : 1); if (k < .02 || top < 3) return; // up close the rooms matter, not the picture
    const L0 = G.lotL, w = (G.lotR - G.lotL) >> 1, n = top + 1; if (led.w !== w || led.h !== n) { if (led.t) gl.deleteTexture(led.t); led.t = tex(w, n, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST); led.w = w; led.h = n; led.px = new Uint8Array(w * n * 4); led.on = new Uint8Array(w * n); led.rev = -1; }
    if (led.rev !== rev) { led.rev = rev; led.at = -1; for (let f = 0; f < n; f++) for (let i = 0; i < w; i++) led.on[f * w + i] = f && cell(f, L0 + i * 2) ? 1 : 0; }
    gl.bindTexture(gl.TEXTURE_2D, led.t); if (led.at < 0 || (time - led.at > .05 && !calm()) || time < led.at || time - led.at > 2) {
      led.at = time; const N = beamNow(), show = LAMPS[N.k], tall = n * 3, mid = 60 - L0, t = calm() ? 0 : time, px = led.px; lampA = beamRGB(N.a); lampB = beamRGB(N.b); if (N.k === 'words') wordDots(beamText(N));
      for (let f = 1; f < n; f++) for (let i = 0, o = (n - 1 - f) * w * 4; i < w; i++, o += 4) { if (!led.on[f * w + i]) { px[o + 3] = 0; continue; } show(i * 2 + 1 - mid, f * 3 + 1.5, tall, t); px[o] = lamp[0] * 255; px[o + 1] = lamp[1] * 255; px[o + 2] = lamp[2] * 255; px[o + 3] = clamp(lamp[3], 0, 1) * 255; }
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, n, gl.RGBA, gl.UNSIGNED_BYTE, px);
    }
    f3(q, 'uO', [L0 + w, 0, .35]); f3(q, 'uU', [w * 2, 0, 0]); f3(q, 'uV', [0, n * 3, 0]); gl.uniform2f(q.u.uT, 1, 1); f1(q, 'uText', 3); f1(q, 'uFade', .72 * k); gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); // the rooms step back a little
    const v = 1.7 * k; f3(q, 'uCol', [v, v, v]); f1(q, 'uText', 2); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function drawLights(vp) {
    const q = P.glow, r = roof; gl.useProgram(q.p); gl.uniformMatrix4fv(q.u.uVP, false, vp); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0); i1(q, 'uTx', 0);
    const quad = (o, u, v, t, c, text, fade = 1.4) => { f3(q, 'uO', o); f3(q, 'uU', u); f3(q, 'uV', v); gl.uniform2f(q.u.uT, t[0], t[1]); f3(q, 'uCol', c); f1(q, 'uText', text ? 1 : 0); f1(q, 'uFade', fade); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    if (r && r.f >= 2) { // the tower's name: dark letters by day, neon at night
      const text = (G.name || 'Skyward').toUpperCase(); if (sign.text !== text) makeSign(text); const [ra, rb] = roof2 || [r.a, r.b], w = Math.min(rb - ra - 1.5, 4.6 * sign.a), h = w / sign.a, n = inDark() ? 0 : env.night, col = mix3([.022, .035, .065], G.stars >= 5 ? [3.6, 2.3, .8] : [.5, 2.9, 2.5], n);
      gl.bindTexture(gl.TEXTURE_2D, sign.t); quad([(ra + rb) / 2, r.y + .5, .1], [w, 0, 0], [0, h, 0], [1, 1], col, true);
    }
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE); drawLed(q); gl.bindTexture(gl.TEXTURE_2D, noise);
    const ball = evOn('banquet') && env.hour > 17 && env.hour < 23; if (r && !inDark() && (G.stars >= 4 || ball) && env.night > .05) for (let i = 0; i < (G.stars >= 5 || ball ? 4 : 2); i++) { // searchlights for a tower worth looking at
      const a = Math.sin(time * (.11 + i * .023) + i * 1.9) * .55 + (i % 2 ? .16 : -.16), L = 130, x = i % 2 ? r.b - 1 : r.a + 1; quad([x, r.y + .6, -3 - i], [Math.cos(a), -Math.sin(a), 0], [Math.sin(a) * L, Math.cos(a) * L, 0], [1.4, 20], [.75, .9, 1.2].map(v => v * .30 * env.night), false, 1.7);
    }
    for (const o of venues()) if (o.type === 'club' && o._l > .3 && o.x < vis.x1 && o.x + 12 > vis.x0 && o.f * 3 < vis.y1 && o.f * 3 + 3 > vis.y0) [[3.6, [2.2, .3, .9]], [4.7, [.2, 1.3, 2.2]], [6.9, [1, .5, 2.3]], [8, [2.2, 1.4, .2]]].forEach(([x, c], i) => { const a = Math.sin(time * (1.1 + i * .23) + i * 2) * .7; quad([o.x + x, o.f * 3 + 2.48, -3.1], [1, 0, 0], [Math.sin(a) * 2.6, -2.4, 0], [.06, .7], c.map(v => v * .5), false, .8); });
    if (ball) { const o = G.objs[G.ev.hall]; if (o && o.x < vis.x1 && o.x + o.w > vis.x0) quad([o.x + o.w / 2, o.f * 3 - .6, .2], [o.w * .8, 0, 0], [0, 4.6, 0], [1, 1], [.5, .34, .1].map(v => v * (.8 + .2 * Math.sin(time * 2))), false); }
    if (bolt.x != null && zap() > .05) { // lightning, forked, from the clouds to the roof
      let x = bolt.x + 14, y = (r ? r.y : 8) + 62, seed = bolt.seed; const x1 = bolt.x, y1 = r ? r.y + 1 : 2, n = 13, w = Math.max(.16, 2.2 / cam.z), c = [5, 6.4, 9].map(v => v * zap());
      for (let i = 1; i <= n; i++) { const u = i / n, nx = i === n ? x1 : bolt.x + 14 * (1 - u) + (hash(seed + i * 7) - .5) * 9 * (1 - u * .6), ny = (r ? r.y : 8) + 62 + (y1 - (r ? r.y : 8) - 62) * u, dx = nx - x, dy = ny - y, l = Math.hypot(dx, dy); quad([x, y, -3], [-dy / l * w, dx / l * w, 0], [dx * 1.04, dy * 1.04, 0], [1, 1], c, false, .01); if (i % 4 === 0) quad([x, y, -3], [-dy / l * w * .6, dx / l * w * .6, 0], [dx * 2.4 + 5 * (hash(seed + i) - .5), dy * 1.5, 0], [1, 1], c.map(v => v * .4), false, .6); x = nx; y = ny; }
    }
    for (const o of allObjs()) if (o.fire && o.x < vis.x1 && o.x + o.w > vis.x0) { const k = .7 + .3 * Math.sin(time * 11 + o.id) * Math.sin(time * 7.3), hgt = Math.max(3.4, 26 / cam.z); quad([o.x + o.w / 2, o.f * 3, .2], [1, 0, 0], [0, hgt, 0], [o.w * .5, o.w * .3], [2.1 * k, .62 * k, .08], false, .9); }
    if (dr.job && dr.on > .5) { const j = dr.job, f = Math.min(1, dr.t * 3) * Math.min(1, (3.2 - dr.t) * 1.2), c = [16, 8, 0].map(s => Math.pow((j.c >> s & 255) / 255, 2.2)), y = dr.y - .25 * dr.k; quad([dr.x, y, .5], [1, 0, 0], [j.x - dr.x, Math.min(-1, j.y - 1.4 - y), 0], [.5 * dr.k, j.w * 1.15], c.map(v => (v * 2.4 + .25) * f), false, .7); }
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }

  // ---------- camera ----------
  const lensK = () => mix(.055, .17, smooth(3, 40, cam.z));
  function eye(c = cam, h = H) { const d = h / (FOV * c.z); return [c.x, Math.max(c.y + lensK() * d, c.y < 2 ? c.y + .4 : 1.7), d]; }
  function proj(c, w, h, e) { // off-centre perspective; the z = 0 plane is always parallel to the screen
    const d = e[2], n = Math.max(.4, d - 1.6), f = d + 2600, k = n / d, l = (c.x - w / 2 / c.z - e[0]) * k, r = (c.x + w / 2 / c.z - e[0]) * k, b = (c.y - h / 2 / c.z - e[1]) * k, t = (c.y + h / 2 / c.z - e[1]) * k;
    const A = 2 * n / (r - l), B = 2 * n / (t - b), C = (r + l) / (r - l), D = (t + b) / (t - b), E = -(f + n) / (f - n), F0 = -2 * f * n / (f - n);
    return new Float32Array([A, 0, 0, 0, 0, B, 0, 0, C, D, E, -1, -A * e[0] - C * d, -B * e[1] - D * d, -E * d + F0, d]);
  }
  function project(x, y, z = 0) { const e = eye(), s = e[2] / (e[2] - z), X = e[0] + (x - e[0]) * s, Y = e[1] + (y - e[1]) * s; return { x: W / 2 + (X - cam.x) * cam.z, y: H / 2 - (Y - cam.y) * cam.z, s: cam.z * s }; }
  const toWorld = (sx, sy) => ({ x: (sx - W / 2) / cam.z + cam.x, y: cam.y - (sy - H / 2) / cam.z });

  // ---------- targets ----------
  function makeTarget(w, h, samples) {
    const t = { w, h }; t.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, t.ms);
    t.rc = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, t.rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, hdr.i, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, t.rc);
    t.rd = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, t.rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.rd);
    t.tex = tex(w, h, hdr.i, hdr.f, hdr.t, gl.LINEAR); t.fb = fbo(t.tex); t.bloom = [];
    if (Q.bloom) { let bw = w >> 1, bh = h >> 1; for (let i = 0; i < 5 && bw > 8 && bh > 8; i++) { const bt = tex(bw, bh, hdr.i, hdr.f, hdr.t, gl.LINEAR); t.bloom.push({ t: bt, f: fbo(bt), w: bw, h: bh }); bw >>= 1; bh >>= 1; } }
    return t;
  }
  function freeTarget(t) { if (!t) return; gl.deleteFramebuffer(t.ms); gl.deleteFramebuffer(t.fb); gl.deleteRenderbuffer(t.rc); gl.deleteRenderbuffer(t.rd); gl.deleteTexture(t.tex); for (const b of t.bloom) { gl.deleteFramebuffer(b.f); gl.deleteTexture(b.t); } }
  function resize() {
    W = innerWidth; H = innerHeight; dpr = Math.min(window.devicePixelRatio || 1, Q.maxDpr);
    const w = Math.max(64, Math.round(W * dpr)), h = Math.max(64, Math.round(H * dpr)); if (cvs.width !== w || cvs.height !== h) { cvs.width = w; cvs.height = h; }
    const rw = Math.max(64, Math.round(w * scale)), rh = Math.max(64, Math.round(h * scale));
    if (!tg || tg.w !== rw || tg.h !== rh || tg.q !== Q.level) { freeTarget(tg); tg = makeTarget(rw, rh, Q.msaa); tg.q = Q.level; }
  }

  // ---------- drawing ----------
  function common(q, e, vp) {
    gl.useProgram(q.p); if (q.u.uVP && vp) gl.uniformMatrix4fv(q.u.uVP, false, vp);
    f3(q, 'uEye', e); f1(q, 'uTime', time); f1(q, 'uNight', env.night); f1(q, 'uLate', env.late); f1(q, 'uCloud', env.cloud); f1(q, 'uWet', env.wet); f1(q, 'uSnow', env.snow); f1(q, 'uExp', env.exp);
    f3(q, 'uSun', env.sun); f3(q, 'uSunC', env.sunC); f3(q, 'uSunV', env.sunV); f3(q, 'uSunG', env.sunG); f3(q, 'uSkyZ', env.Z); f3(q, 'uSkyH', env.H); f3(q, 'uFogC', env.F);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, noise); i1(q, 'uNoise', 0);
  }
  /* Surface shaders, one per kind of thing. [name, mode, cut-out leaves, materials]. A mesh gets the first one that knows
     all its materials. Until that one is ready the plain stand-in for its mode is used, so the game can start at once. */
  const KITS = [
    ['street', 0, 0, [0, 1, 2, 5, 6, 7, 9, 11, 14, 18, 19, 20, 23, 25, 27, 28, 29, 36]], ['city', 0, 0, [0, 14, 22]], ['land', 0, 0, [30, 31, 32, 33]], ['leaf', 0, 1, [0, 1, 2, 5, 9, 10, 11, 14, 26, 35]],
    ['room', 1, 0, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 14, 15, 16, 19, 20, 21, 23, 24, 25, 36]], ['fancy', 1, 0, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 23, 24, 25, 26, 27, 28, 29, 35, 36, 37, 38, 39, 40]], ['green', 1, 1, [0, 1, 2, 4, 5, 6, 7, 9, 10, 11, 14, 17, 18, 19, 20, 25, 29, 35]],
    ['people', 2, 0, []],
  ].map(([name, mode, leaf, ids]) => { let lo = 0, hi = 0; for (const k of ids) if (k < 32) lo |= 1 << k; else hi |= 1 << k - 32; return { name, mode, leaf, ids, lo, hi: hi | 4, q: null }; }); // every one of them knows 34, the soft shadows
  let waiting = []; const missing = new Set();
  function kitFor(part, mode, leaf) {
    const c = mode * 2 + (leaf ? 1 : 0); if (part.kit[c]) return part.kit[c]; const L = KITS.filter(k => k.mode === mode && (!leaf || mode === 2) === !k.leaf);
    let k = L.find(q => mode === 2 || !(part.lo & ~q.lo | part.hi & ~q.hi)); if (!k) { k = L[L.length - 1]; missing.add(`${k.name} lacks ${[...Array(41).keys()].filter(i => i < 32 ? part.lo & ~k.lo & 1 << i : part.hi & ~k.hi & 1 << i - 32)}`); } return part.kit[c] = k;
  }
  function arrive() { // swaps in the shaders that have finished since the last frame
    if (!waiting.length) return; const ready = waiting.filter(k => done(k.raw)); if (!ready.length) return; for (const k of ready) { try { k.q = finishProgram(k.raw); } catch (e) { if (!P['plain' + k.mode]) throw e; console.error(k.name, e); } k.raw = null; } waiting = waiting.filter(k => k.raw);
    if (atlas && !waiting.some(k => k.mode === 1)) { atlas.map.clear(); atlas.x = atlas.y = 0; } // the small room pictures were made with the stand-in
  }
  function use(s, b, glass) { // the right shader for this batch, told about the light only once per pass
    const k = kitFor(glass ? b.m.glass : b.m.solid, b.mode, s.o.leaf), q = k.q || P['plain' + b.mode]; if (s.q !== q) { gl.useProgram(q.p); s.q = q; } if (s.told.get(q) !== s.v) { s.told.set(q, s.v); tell(q, s); } return q;
  }
  const change = (s, o) => { Object.assign(s.o, o); s.v++; };
  function setBatch(q, b) { f1(q, 'uRoomW', b.roomW); f1(q, 'uRoomH', b.roomH); f1(q, 'uWin', b.win); f3(q, 'uLampC', lampColor(b.warm)); }
  function drawB(s, b, glass) {
    const v = glass ? b.vg : b.vs, part = glass ? b.m.glass : b.m.solid; if (!v || !b.n) return;
    setBatch(use(s, b, glass), b); gl.bindVertexArray(v); gl.drawElementsInstanced(gl.TRIANGLES, part.n, gl.UNSIGNED_INT, 0, b.n); stats.tris += part.n / 3 * b.n; stats.calls++;
  }
  const surface = (e, vp, o = {}) => ({ e, vp, o: { glass: 0, ghost: [0, 0, 0, 0], ...o }, v: 1, told: new Map(), q: null }); // one pass over surfaces that share the same light
  function tell(q, { e, vp, o }) {
    common(q, e, vp); f1(q, 'uOut', o.out == null ? 1 : o.out); f1(q, 'uFar', o.far || 0); f1(q, 'uGlass', o.glass); f4(q, 'uGhost', o.ghost);
    if (q.u.uProbe) gl.uniform2f(q.u.uProbe, o.probe ? 1 : 0, o.probe || 0); f1(q, 'uShadowOn', o.shadow ? 1 : 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sh.t); i1(q, 'uShadow', 1); if (o.shadow && q.u.uSVP) gl.uniformMatrix4fv(q.u.uSVP, false, sh.m);
  }
  function shadowPass() { // sunlight map for whatever is on screen
    const L = env.sun, up = Math.abs(L[1]) > .95 ? [0, 0, -1] : [0, 1, 0], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], X = norm3(cr(up, L)), Y = cr(L, X), dp = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < 8; i++) { const p = [i & 1 ? vis.x1 : vis.x0, i & 2 ? vis.y1 : vis.y0, i & 4 ? .2 : -5.4], v = [dp(p, X), dp(p, Y), dp(p, L)]; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); } }
    hi[2] += 6; const sx = 2 / (hi[0] - lo[0]), sy = 2 / (hi[1] - lo[1]), sz = -2 / (hi[2] - lo[2]);
    sh.m = new Float32Array([X[0] * sx, Y[0] * sy, L[0] * sz, 0, X[1] * sx, Y[1] * sy, L[1] * sz, 0, X[2] * sx, Y[2] * sy, L[2] * sz, 0, -(hi[0] + lo[0]) / (hi[0] - lo[0]), -(hi[1] + lo[1]) / (hi[1] - lo[1]), (hi[2] + lo[2]) / (hi[2] - lo[2]), 1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sh.f); gl.viewport(0, 0, 2048, 2048); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    const q = P.depth; gl.useProgram(q.p); gl.uniformMatrix4fv(q.u.uVP, false, sh.m); f1(q, 'uTime', time);
    for (const b of batches.values()) if (b.cast && b.n && (b.mode !== 1 || cam.z >= 22) && (b.mode !== 2 || cam.z >= 30)) { i1(q, 'uMode', b.mode); gl.bindVertexArray(b.vs); gl.drawElementsInstanced(gl.TRIANGLES, b.m.solid.n, gl.UNSIGNED_INT, 0, b.n); }
    gl.disable(gl.POLYGON_OFFSET_FILL);
  }
  function drawSky(e, c, w, h) {
    const q = P.sky; common(q, e, null); f1(q, 'uZ', .99999); f4(q, 'uRect', [c.x - w / 2 / c.z, c.y - h / 2 / c.z, c.x + w / 2 / c.z, c.y + h / 2 / c.z]); f1(q, 'uDist', e[2]); f1(q, 'uMoon', env.moon); f3(q, 'uMoonV', env.moonV);
    gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  let ghost = null; // what a build tap would do: {type, del, list: [{x, f, w, h, ok}]}
  function frameBox(e, x0, y0, x1, y1, t, c) { e.add(x0, y0, .12, 0, x1 - x0, t, .03, .1, c); e.add(x0, y1 - t, .12, 0, x1 - x0, t, .03, .1, c); e.add(x0, y0, .12, 0, t, y1 - y0, .03, .1, c); e.add(x1 - t, y0, .12, 0, t, y1 - y0, .03, .1, c); }
  function drawGhost(q) {
    if (!ghost) return; const T = TYPES[ghost.type] && ghost.type !== 'lobby' && !ghost.del;
    for (const good of [true, false]) {
      const items = ghost.list.filter(g => !!g.ok === good).slice(0, 220); if (!items.length) continue;
      const col = good ? [.35, 1, .62] : ghost.del ? [1, .55, .2] : [1, .3, .28], line = rgba(good ? 0x46e08a : ghost.del ? 0xff9a3c : 0xff4a44, 0), t = Math.max(.05, 1.6 / cam.z);
      const b = T ? batch('ghost|' + ghost.type + (cam.z >= Q.hi), () => roomM(ghost.type, TYPES[ghost.type].w, cam.z >= Q.hi, true, tallOf(ghost.type)), { mode: 1, roomH: highOf(tallOf(ghost.type)), roomW: TYPES[ghost.type].w, ghost: true }) : prop('cube', { ghost: true }, 'g'), e = prop('glow', { ghost: true }, 'g');
      b.n = e.n = 0;
      for (const g of items) { if (T) b.add(g.x, g.f * 3 + .02, .04, 0, 1, 1, 1, .3, rgba(0xffffff, .8)); else b.add(g.x, g.f * 3, -5, 0, g.w, (g.h || 1) * 3 - .28, 5.06, .3, rgba(0xffffff, 0)); frameBox(e, g.x, g.f * 3, g.x + g.w, g.f * 3 + (g.h || 1) * 3 - .25, t, line); }
      b.dirty = e.dirty = true; b.send(); e.send(); change(q, { ghost: [...col, T ? .8 : .28] }); gl.depthMask(T); gl.depthFunc(T ? gl.LEQUAL : gl.ALWAYS); drawB(q, b); gl.depthFunc(gl.LEQUAL); gl.depthMask(false);
      change(q, { ghost: [0, 0, 0, 0] }); gl.disable(gl.DEPTH_TEST); drawB(q, e); gl.enable(gl.DEPTH_TEST); b.n = e.n = 0;
    }
  }
  function outline(q) { // a glowing frame around the selected room
    const o = G.objs[highlight]; if (!o) return; const b = prop('glow', { ghost: true }, 'h'), sf = SHAFTS[o.type]; b.n = 0;
    frameBox(b, o.x, (sf ? o.bot : o.f) * 3, o.x + o.w, (sf ? o.top + 1 : topOf(o) + 1) * 3 - .26, Math.max(.045, 2 / cam.z), rgba(0xffd98a, 0)); b.dirty = true; b.send(); drawB(q, b); b.n = 0;
  }

  // ---------- far-zoom pictures ----------
  let cardQ = 0;
  function makeAtlas() {
    const s = 2048, mk = () => { const t = tex(s, s, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR_MIPMAP_LINEAR), a = { t, f: fbo(t) }; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); return a; };
    atlas = { s, day: mk(), lit: mk(), map: new Map(), x: 0, y: 0, dirty: false };
    const w = 1536, h = 192, c = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR), d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); tmpT = { w, h, t: c, f: fbo(c, d) };
    cards.vao = gl.createVertexArray(); cards.vb = gl.createBuffer(); gl.bindVertexArray(cards.vao); gl.bindBuffer(gl.ARRAY_BUFFER, cards.vb);
    for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
  }
  function cardFor(c, r) { // baked on first use, a few per frame. r: which floor of a tall room, each one has its own picture
    const H = c.h || 1, high = r < H - 1 ? 3 : 2.72, key = `${c.art}|${c.w}|${c.v}|${c.filled ? 1 : 0}|${H}|${r}`, got = atlas.map.get(key); if (got) return got; if (cardQ <= 0) return null; cardQ--;
    const TH = 80, tw = Math.ceil(c.w * TH / 2.72); if (atlas.x + tw + 4 > atlas.s) { atlas.x = 0; atlas.y += TH + 4; }
    if (atlas.y + TH + 4 > atlas.s) { atlas.map.clear(); atlas.x = atlas.y = 0; return null; }
    const x = atlas.x + 2, y = atlas.y + 2; atlas.x += tw + 4;
    const m = roomM(c.art, c.w, false, c.filled, H), tn = (TINTS[c.type] || TINTS.office)[c.v], b = new Batch(m, { mode: 1, roomW: c.w, roomH: highOf(H), win: HAS_WIN(c.type) ? 1 : 0, warm: 0 }), sw = Math.min(tmpT.w, tw * 2), sh2 = TH * 2, keep = { ...env };
    const e = [c.w / 2, 5.2, 46], vp = proj({ x: c.w / 2, y: r * 3 + high / 2, z: 1 }, c.w, high, e);
    [atlas.day, atlas.lit].forEach((a, i) => {
      b.n = 0; b.add(0, 0, 0, 0, 1, 1, 1, c.v * .27 + .06, rgba(tn[0], i ? 1 : 0), rgba(tn[1], 0)); b.send();
      Object.assign(env, { sunC: [0, 0, 0], sunG: [0, 0, 0], Z: [.769, .769, .769], H: [.769, .769, .769], exp: 1, night: 0, F: [1, 1, 1] });
      gl.bindFramebuffer(gl.FRAMEBUFFER, tmpT.f); gl.viewport(0, 0, sw, sh2); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const q = use(surface(e, vp, { out: i ? 0 : 1, probe: i ? .25 : .5 }), b); setBatch(q, b); f3(q, 'uLampC', [1, 1, 1]); gl.bindVertexArray(b.vs); gl.drawElementsInstanced(gl.TRIANGLES, m.solid.n, gl.UNSIGNED_INT, 0, 1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.viewport(x, y, tw, TH); gl.disable(gl.DEPTH_TEST); const k = P.copy; gl.useProgram(k.p); f1(k, 'uZ', 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tmpT.t); i1(k, 'uT', 0); gl.uniform2f(k.u.uK, sw / tmpT.w, sh2 / tmpT.h); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    Object.assign(env, keep); gl.deleteBuffer(b.ib); gl.deleteVertexArray(b.vs); if (b.vg) gl.deleteVertexArray(b.vg); atlas.dirty = true;
    const uv = [x / atlas.s, y / atlas.s, (x + tw) / atlas.s, (y + TH) / atlas.s]; atlas.map.set(key, uv); return uv;
  }
  function drawCards(vp) {
    if (!cards.n) return; const q = P.card; gl.useProgram(q.p); gl.uniformMatrix4fv(q.u.uVP, false, vp); const am = env.Z.map((v, i) => v * .55 + env.H[i] * .75), lum = am[0] * .3 + am[1] * .5 + am[2] * .2; f3(q, 'uAmb', am.map((v, i) => mix(lum * [1.05, 1, .94][i], v, .4))); f3(q, 'uSunC', env.sunC); f3(q, 'uSun', env.sun); f1(q, 'uExp', env.exp); f3(q, 'uFill', [.030, .042, .075].map(v => v * env.night));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlas.day.t); i1(q, 'uDay', 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, atlas.lit.t); i1(q, 'uLit', 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, cards.vb); gl.bufferData(gl.ARRAY_BUFFER, cards.f.subarray(0, cards.n * 16), gl.DYNAMIC_DRAW); gl.bindVertexArray(cards.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cards.n); stats.calls++;
  }

  function scene(t, c, w, h, o = {}) { // draws the world into target t and resolves it
    const e = eye(c, h), vp = proj(c, w, h, e), far = 1 - smooth(6, 15, c.z), reach = 1 + 32 / e[2], hx = w / 2 / c.z * reach + 12, low = e[1] + (c.y - h / 2 / c.z - e[1]) * reach; // street props out of sight are skipped
    const all = [...batches.values()].filter(b => b.n && !b.ghost && !(b.line && o.rate) && (b.zx == null || (low < 9 && b.zx + ZONE > e[0] - hx && b.zx < e[0] + hx)) && !(b.near && (c.z >= 12) !== (b.near > 0)));
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.ms); gl.viewport(0, 0, t.w, t.h); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    let q = surface(e, vp, { shadow: o.shadow, far });
    for (const b of all) if (!b.blob && !b.skin && b.mode && !b.leaf) drawB(q, b);
    for (const b of all) if (!b.blob && !b.skin && !b.mode && !b.leaf) drawB(q, b);
    if (all.some(b => b.leaf)) { q = surface(e, vp, { shadow: o.shadow, far, leaf: true }); for (const b of all) if (b.leaf) drawB(q, b); }
    drawSky(e, c, w, h); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    q = surface(e, vp, { shadow: o.shadow, far }); for (const b of all) if (b.blob) drawB(q, b);
    if (env.rain > .02 && !o.noRain) { const r = P.rain; common(r, e, vp); f4(r, 'uBox', [c.x, c.y, w / c.z, h / c.z]); f1(r, 'uSnow', env.snowing); f1(r, 'uWild', env.wild || 0); f3(r, 'uFogC', env.F.map(v => v + .02)); gl.bindVertexArray(null); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(1500 * env.rain * (1 + .9 * (env.wild || 0)))); }
    gl.depthMask(true); drawCards(vp); gl.depthMask(false);
    q = surface(e, vp, { shadow: o.shadow, far, glass: 1 }); for (const b of all) if (b.vg) drawB(q, b, true); change(q, { glass: 0 });
    if (far > .01 && !o.rate && KITS[2].q) for (const b of all) if (b.skin) drawB(q, b);
    if (highlight) outline(q); drawGhost(q); if (!o.noRain) drawLights(vp); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.fb); gl.blitFramebuffer(0, 0, t.w, t.h, 0, 0, t.w, t.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  }
  function post(t, vw, vh, dim) { // bloom, tone mapping and a light grade
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0); const L = t.bloom;
    if (L.length) {
      let q = P.down; gl.useProgram(q.p); f1(q, 'uZ', 0); i1(q, 'uT', 0); let src = t.tex, sw = t.w, s2 = t.h;
      L.forEach((b, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform2f(q.u.uPx, 1 / sw, 1 / s2); f1(q, 'uFirst', i ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); src = b.t; sw = b.w; s2 = b.h; });
      q = P.up; gl.useProgram(q.p); f1(q, 'uZ', 0); i1(q, 'uT', 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = L.length - 1; i > 0; i--) { gl.bindFramebuffer(gl.FRAMEBUFFER, L[i - 1].f); gl.viewport(0, 0, L[i - 1].w, L[i - 1].h); gl.bindTexture(gl.TEXTURE_2D, L[i].t); gl.uniform2f(q.u.uPx, .5 / L[i].w, .5 / L[i].h); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.BLEND);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, vw, vh); const q = P.post; gl.useProgram(q.p); f1(q, 'uZ', 0); gl.bindTexture(gl.TEXTURE_2D, t.tex); i1(q, 'uT', 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, L.length ? L[0].t : t.tex); i1(q, 'uB', 1);
    f1(q, 'uBloom', L.length ? mix(.10, .20, env.night) : 0); f1(q, 'uNight', env.night); f1(q, 'uDim', dim || 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function frame(dt, frac, opt = {}) {
    if (!ok || gl.isContextLost()) return; arrive(); time += dt; stats.tris = stats.calls = 0; setEnv(G.tick, opt.jump ? 99 : dt, opt); cardQ = opt.jump ? 60 : 8;
    if (lastRev !== rev || lastSeason !== env.season) { lastRev = rev; lastSeason = env.season; buildStatic(); }
    gather(dt, frac, opt);
    if (atlas.dirty) { atlas.dirty = false; for (const a of [atlas.day, atlas.lit]) { gl.bindTexture(gl.TEXTURE_2D, a.t); gl.generateMipmap(gl.TEXTURE_2D); } }
    const shadow = Q.shadows && cam.z > 9 && env.sunC[0] > .25; if (shadow) shadowPass();
    scene(tg, cam, W, H, { shadow, rate: opt.rate }); post(tg, cvs.width, cvs.height, 0);
  }
  // a small product shot of a room or part, for the build menu
  function thumb(kind, name, w, cw, ch, h = 1) { // drawn on the screen's own canvas, so never wider than a small phone
    const k2 = Math.min(2, cvs.width / cw, cvs.height / ch), W2 = Math.floor(cw * k2), H2 = Math.floor(ch * k2), keep = [...batches.values()].map(b => [b, b.n]), kc = { ...cam }, ke = { ...env }, kh = highlight, kg = ghost; for (const b of batches.values()) b.n = 0; highlight = 0; ghost = null; cards.n = 0;
    setEnv(0, 99, { hour: 10.5, weather: false }); const t = makeTarget(W2, H2, Q.msaa), tn = (TINTS[name] || TINTS.office)[1], used = [];
    const put = (key, m, o, ...a) => { const b = new Batch(m, o); b.add(...a); b.send(); batches.set('thumb' + key, b); used.push('thumb' + key); };
    put('0', kind === 'room' ? roomM(name, w, true, true, h) : propM(name), { mode: 1, roomH: highOf(h), roomW: kind === 'room' ? w : 3, win: 1, warm: WARM[name] == null ? .5 : WARM[name] }, 0, 0, 0, 0, 1, 1, 1, .33, rgba(tn[0], .9), rgba(tn[1], 0));
    if (name === 'helipad') { put('1', propM('heli'), { mode: 1 }, 6.2, 1.2, -2.4, Math.PI, 1, 1, 1, .5, rgba(0x2f9d8f, 0)); put('2', propM('rotor'), { mode: 1 }, 6, 4.38, -2.4, .5, 1, 1, 1, .5, rgba(0xffffff, 0)); }
    if (name === 'door') { put('1', propM('car'), { mode: 1, warm: .7 }, 0, .02, 0, 0, 1, 1, 1, .4, rgba(0xffffff, 1)); put('2', propM('shaftBack'), { mode: 1 }, 0, 0, -5.2, 0, 3, 2.8, 1, .3, rgba(0xffffff, .3)); }
    Object.assign(cam, { x: w / 2, y: name === 'helipad' ? 2.5 : highOf(h) / 2, z: cw / w }); scene(t, cam, cw, ch, { noRain: true }); post(t, W2, H2, 0);
    const out = document.createElement('canvas'); out.width = W2; out.height = H2; out.getContext('2d').drawImage(cvs, 0, cvs.height - H2, W2, H2, 0, 0, W2, H2);
    freeTarget(t); for (const k of used) { const b = batches.get(k); gl.deleteBuffer(b.ib); gl.deleteVertexArray(b.vs); if (b.vg) gl.deleteVertexArray(b.vg); batches.delete(k); }
    for (const [q, n] of keep) { q.n = n; q.dirty = true; } Object.assign(cam, kc); Object.assign(env, ke); highlight = kh; ghost = kg; return out;
  }

  async function init(canvas) {
    ok = false; cvs = canvas; gl = cvs.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return false;
    const fl = gl.getExtension('EXT_color_buffer_float'), hf = gl.getExtension('EXT_color_buffer_half_float'), tries = [];
    if (fl) tries.push({ i: gl.R11F_G11F_B10F, f: gl.RGB, t: gl.HALF_FLOAT }); if (fl || hf) tries.push({ i: gl.RGBA16F, f: gl.RGBA, t: gl.HALF_FLOAT }); tries.push({ i: gl.RGBA8, f: gl.RGBA, t: gl.UNSIGNED_BYTE });
    for (const t of tries) {
      const s = gl.getInternalformatParameter(gl.RENDERBUFFER, t.i, gl.SAMPLES); if (!s || !s.length) continue;
      const x = tex(8, 8, t.i, t.f, t.t, gl.LINEAR), f = fbo(x), good = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.deleteFramebuffer(f); gl.deleteTexture(x); if (good) { hdr = t; Q.msaa = Math.min(4, s[0]); break; }
    }
    const FS_COPY = GLSL_HEAD + 'in vec2 vUv; uniform sampler2D uT; uniform vec2 uK; out vec4 o; void main(){ o=texture(uT,vUv*uK); }';
    par = gl.getExtension('KHR_parallel_shader_compile'); const raw = { depth: program(surfVS(), FS_DEPTH), sky: program(VS_FULL, FS_SKY), rain: program(VS_RAIN, FS_RAIN), card: program(VS_CARD, FS_CARD), glow: program(VS_GLOW, FS_GLOW), down: program(VS_FULL, FS_DOWN), up: program(VS_FULL, FS_UP), post: program(VS_FULL, FS_POST), copy: program(VS_FULL, FS_COPY) };
    if (par) for (const m of [0, 1, 2]) raw['plain' + m] = program(surfVS(m), surfFS(m, [], false, PLAIN)); // without the extension nothing can be prepared on the side, so go straight to the real ones
    const t0 = performance.now(), nap = async (list, ms) => { while (performance.now() - t0 < ms && !list.every(done)) await new Promise(r => setTimeout(r, 16)); };
    await nap(Object.values(raw), 1e5); P = {}; for (const k in raw) P[k] = finishProgram(raw[k]); stats.t1 = Math.round(performance.now() - t0);
    waiting = KITS.slice(); for (const k of KITS) { k.q = null; k.raw = program(surfVS(k.mode), surfFS(k.mode, k.ids, k.leaf)); }
    await nap(KITS.map(k => k.raw), 1200); arrive(); stats.t2 = Math.round(performance.now() - t0); // from the second visit on the browser remembers them all, and they are ready at once
    meshes.clear(); batches.clear(); tg = null; sign.text = sign.t = null; lastRev = -1; makeNoise();
    const t2 = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 2048, 2048, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t2, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); sh = { t: t2, f, m: new Float32Array(16) };
    makeAtlas(); ok = true; resize(); stats.t3 = Math.round(performance.now() - t0); return true;
  }
  function quality(l) {
    Object.assign(Q, { level: l }, l === 'high' ? { shadows: true, bloom: 1, hi: 34, card: 16, pHi: 42, pLo: 22, maxDpr: 2 } : l === 'medium' ? { shadows: true, bloom: 1, hi: 46, card: 19, pHi: 60, pLo: 30, maxDpr: 1.5 } : { shadows: false, bloom: 0, hi: 90, card: 24, pHi: 120, pLo: 46, maxDpr: 1 });
    if (ok) resize();
  }
  function edge() { // the average color along the bottom of the picture, right after a frame
    if (!ok || gl.isContextLost()) return null; const w = cvs.width, b = new Uint8Array(w * 4), s = [0, 0, 0]; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); for (let i = 0; i < b.length; i++) if (i % 4 < 3) s[i % 4] += b[i]; return s.map(v => Math.round(v / w * .9)); // the page shades its edges a little
  }
  return { init, edge, chopper, jolt, get heli() { return he.t; }, get ready() { return ok && !waiting.length; }, missing, resize, look, visit, plaza: () => spots.length ? setAt()[Math.min(1, spots.length - 1)] : null, bolt() { bolt.t = 0; bolt.k = 1; bolt.seed = Math.random() * 99; bolt.x = roof ? roof.a + (roof.b - roof.a) * (roof.f >= 12 ? .82 : Math.random()) : 60; }, list: () => [...batches].filter(([, b]) => b.n).map(([k, b]) => [k, b.n, b.m.solid.n / 3, Math.round(b.n * b.m.solid.n / 3), b.cast ? 1 : 0]).sort((a, b) => b[3] - a[3]), frame, thumb, quality, project, toWorld, personPos, env, stats, Q, get scale() { return scale; }, set scale(v) { scale = v; if (ok) resize(); }, get ghost() { return ghost; }, set ghost(g) { ghost = g; }, set highlight(i) { highlight = i || 0; }, get W() { return W; }, get H() { return H; }, get lost() { return !gl || gl.isContextLost(); }, get time() { return time; } };
})();

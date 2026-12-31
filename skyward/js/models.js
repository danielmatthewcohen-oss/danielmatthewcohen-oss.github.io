'use strict';
/* Skyward models. Everything you see is built here in code: no image or model files.
   Units are metres: one grid cell is 1 wide, a floor is 3 tall, rooms are 5.2 deep.
   In a room, x runs 0..w, y is up from the floor, z runs from 0 (the open front) back to -5.2.
   People walk the strip in front (z > -1.15), so furniture stays behind it. */

let RH = 2.72; const RD = 5.2, HALL = 1.15, highOf = h => 2.72 + 3 * ((h || 1) - 1); // room height (more while a tall room is being made), depth, front walkway
const M = { PAINT: 0, WOOD: 1, CARPET: 2, TILE: 3, STONE: 4, METAL: 5, WINDOW: 6, LAMP: 7, SCREEN: 8, FABRIC: 9, LEAF: 10, CONCRETE: 11, MOVIE: 12, ART: 13, GLOSS: 14, BRICK: 15, BOOKS: 16, GRASS: 17, WATER: 18, NEON: 19, SLATS: 20, ASPHALT: 21, FACADE: 22, CARPAINT: 23, CHECKER: 24, RUG: 25, FLAME: 26, HEAD: 27, TAIL: 28, DECK: 29, LEAVES: 35, EDGE: 36 };

// ---------- geometry builder ----------
class Builder {
  constructor() { this.s = { p: [], n: [], c: [], m: [], i: [] }; this.g = { p: [], n: [], c: [], m: [], i: [] }; this.occ = []; this.slots = []; this.staff = []; this.st = [[0, 0, 0, 1, 0, 1]]; this.bone = 0; }
  push(x, z, ry = 0, y = 0, k = 1) { const [X, Y, Z, c, s, K] = this.top(); const C = Math.cos(ry), S = Math.sin(ry);
    this.st.push([X + K * (x * c + z * s), Y + K * y, Z + K * (-x * s + z * c), c * C - s * S, s * C + c * S, K * k]); return this; }
  pop() { this.st.pop(); return this; }
  top() { return this.st[this.st.length - 1]; }
  tp(x, y, z) { const [X, Y, Z, c, s, K] = this.top(); return [X + K * (x * c + z * s), Y + K * y, Z + K * (-x * s + z * c)]; }
  tn(x, y, z) { const t = this.top(); return [x * t[3] + z * t[4], y, -x * t[4] + z * t[3]]; }
  v(a, x, y, z, nx, ny, nz, col, mat, t) {
    const P = this.tp(x, y, z), N = this.tn(nx, ny, nz);
    a.p.push(P[0], P[1], P[2]); a.n.push(N[0], N[1], N[2]);
    a.c.push(col >> 16 & 255, col >> 8 & 255, col & 255, 255); a.m.push(mat, t, this.bone, 0);
    return a.p.length / 3 - 1;
  }
  shade(x0, y0, z0, x1, y1, z1) { // remember a solid for the contact shadows
    let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9];
    for (let i = 0; i < 8; i++) { const P = this.tp(i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0); for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], P[k]); b[k] = Math.max(b[k], P[k]); } }
    const t = this.top(), sk = Math.abs(2 * t[3] * t[4]); // turned furniture: use a tighter box so it doesn't shade itself black
    if (sk > .15) for (const k of [0, 2]) { const m = (a[k] + b[k]) / 2, h = (b[k] - a[k]) / 2 * (1 - .45 * sk); a[k] = m - h; b[k] = m + h; }
    this.occ.push([...a, ...b]);
  }
  // a box, with softly rounded edges when r is given
  box(x0, y0, z0, x1, y1, z1, col, mat = 0, o = {}) {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (y0 > y1) [y0, y1] = [y1, y0]; if (z0 > z1) [z0, z1] = [z1, z0];
    const a = o.glass ? this.g : this.s, t = o.t || 0;
    const r = Math.min(o.r || 0, (x1 - x0) / 2.05, (y1 - y0) / 2.05, (z1 - z0) / 2.05);
    const lo = [x0, y0, z0], hi = [x1, y1, z1], id = {};
    for (let ax = 0; ax < 3; ax++) for (const sg of [0, 1]) {
      const u = (ax + 1) % 3, w = (ax + 2) % 3, N = [0, 0, 0]; N[ax] = sg ? 1 : -1; const q = [];
      for (const [cu, cw] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const P = [0, 0, 0]; P[ax] = sg ? hi[ax] : lo[ax]; P[u] = cu ? hi[u] - r : lo[u] + r; P[w] = cw ? hi[w] - r : lo[w] + r;
        const k = this.v(a, P[0], P[1], P[2], N[0], N[1], N[2], col, mat, t); q.push(k);
        const c = [0, 0, 0]; c[ax] = sg; c[u] = cu; c[w] = cw; id[c.join('') + ax] = k;
      }
      a.i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
    if (r) {
      for (let ax = 0; ax < 3; ax++) { const u = (ax + 1) % 3, w = (ax + 2) % 3;
        for (const cu of [0, 1]) for (const cw of [0, 1]) { const A = [0, 0, 0], B = [0, 0, 0]; A[u] = B[u] = cu; A[w] = B[w] = cw; A[ax] = 0; B[ax] = 1; const sa = A.join(''), sb = B.join('');
          a.i.push(id[sa + u], id[sb + u], id[sb + w], id[sa + u], id[sb + w], id[sa + w]); } }
      for (let i = 0; i < 8; i++) { const c = `${i & 1}${i >> 1 & 1}${i >> 2 & 1}`; a.i.push(id[c + 0], id[c + 1], id[c + 2]); }
    }
    if (!o.glass && !o.noShade) this.shade(x0, y0, z0, x1, y1, z1);
    return this;
  }
  cyl(x, z, y0, y1, r0, r1, col, mat = 0, o = {}) {
    const a = o.glass ? this.g : this.s, n = o.seg || 12, t = o.t || 0, sl = (r0 - r1) / Math.max(0.001, y1 - y0), base = a.p.length / 3;
    for (let i = 0; i <= n; i++) { const A = i / n * 6.28319, c = Math.cos(A), s = Math.sin(A), L = Math.hypot(1, sl);
      this.v(a, x + c * r0, y0, z + s * r0, c / L, sl / L, s / L, col, mat, t); this.v(a, x + c * r1, y1, z + s * r1, c / L, sl / L, s / L, col, mat, t); }
    for (let i = 0; i < n; i++) { const k = base + i * 2; a.i.push(k, k + 1, k + 3, k, k + 3, k + 2); }
    for (const [y, r, ny] of [[y1, r1, 1], [y0, r0, -1]]) { if (r < 0.004 || (ny < 0 && !o.bottom)) continue; const m = this.v(a, x, y, z, 0, ny, 0, col, mat, t);
      for (let i = 0; i <= n; i++) { const A = i / n * 6.28319; this.v(a, x + Math.cos(A) * r, y, z + Math.sin(A) * r, 0, ny, 0, col, mat, t); } for (let i = 1; i <= n; i++) a.i.push(m, m + i, m + i + 1); }
    if (!o.glass && !o.noShade) { const R = Math.max(r0, r1) * 0.85; this.shade(x - R, y0, z - R, x + R, y1, z + R); }
    return this;
  }
  sph(x, y, z, rx, ry, rz, col, mat = 0, o = {}) {
    const a = this.s, n = o.seg || 10, h = Math.max(4, n >> 1), t = o.t || 0, base = a.p.length / 3, y0 = o.cut || -1;
    for (let j = 0; j <= h; j++) { const ph = Math.acos(Math.max(-1, 1 - (1 - y0) * j / h)), sy = Math.cos(ph), sr = Math.sin(ph);
      for (let i = 0; i <= n; i++) { const A = i / n * 6.28319, c = Math.cos(A) * sr, s = Math.sin(A) * sr, L = Math.hypot(c / rx, sy / ry, s / rz) || 1;
        this.v(a, x + c * rx, y + sy * ry, z + s * rz, c / rx / L, sy / ry / L, s / rz / L, col, mat, t); } }
    for (let j = 0; j < h; j++) for (let i = 0; i < n; i++) { const k = base + j * (n + 1) + i; a.i.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1); }
    if (!o.noShade) this.shade(x - rx * .7, y - ry * .7, z - rz * .7, x + rx * .7, y + ry * .7, z + rz * .7);
    return this;
  }
  rod(ax, ay, az, bx, by, bz, r, col, mat = M.METAL, seg = 6) { // a thin tube between two points
    const a = this.s, d = [bx - ax, by - ay, bz - az], L = Math.hypot(...d) || 1; d[0] /= L; d[1] /= L; d[2] /= L;
    const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const u = [up[1] * d[2] - up[2] * d[1], up[2] * d[0] - up[0] * d[2], up[0] * d[1] - up[1] * d[0]], ul = Math.hypot(...u); u[0] /= ul; u[1] /= ul; u[2] /= ul;
    const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], base = a.p.length / 3;
    for (let i = 0; i <= seg; i++) { const A = i / seg * 6.28319, c = Math.cos(A), s = Math.sin(A), n = [u[0] * c + w[0] * s, u[1] * c + w[1] * s, u[2] * c + w[2] * s];
      this.v(a, ax + n[0] * r, ay + n[1] * r, az + n[2] * r, ...n, col, mat, 0); this.v(a, bx + n[0] * r, by + n[1] * r, bz + n[2] * r, ...n, col, mat, 0); }
    for (let i = 0; i < seg; i++) { const k = base + i * 2; a.i.push(k, k + 1, k + 3, k, k + 3, k + 2); }
    return this;
  }
  // a flat patch split into a grid so soft shadows have somewhere to land
  patch(o0, du, dv, nu, nv, N, col, mat = 0, t = 0) {
    const a = this.s, base = a.p.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; this.v(a, o0[0] + du[0] * u + dv[0] * v, o0[1] + du[1] * u + dv[1] * v, o0[2] + du[2] * u + dv[2] * v, ...N, col, mat, t); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = base + j * (nu + 1) + i; a.i.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1); }
    return this;
  }
  tri(a, b, c, col, mat, t = 0) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; if (n[1] < 0) { n[0] *= -1; n[1] *= -1; n[2] *= -1; }
    const k = [a, b, c].map(P => this.v(this.s, ...P, n[0] / l, n[1] / l, n[2] / l, col, mat, t)); this.s.i.push(...k); return this; }
  slot(x, z, ry, pose, y = 0) { const P = this.tp(x, y, z), t = this.top(); this.slots.push({ x: P[0], y: P[1], z: P[2], ry: Math.atan2(t[4], t[3]) + ry, pose }); return this; }
  clump(c, N, s, R, lum, o = {}) { // one leaf cluster: a small fan, soft at the rim, lit as part of the whole crown
    const a = this.s, g = Math.round(255 * Math.min(1, lum)), col = o.col ? o.col : g << 16 | g << 8 | g, L = Math.hypot(...N) || 1, n = N.map(v => v / L), f = [n[0] * .6 + (R() - .5) * 1.5, n[1] * .5 + (R() - .5) * .9, .75 + (R() - .5) * .8], fl = Math.hypot(...f);
    f.forEach((v, i) => { f[i] = v / fl; }); const u = [f[2], 0, -f[0]], ul = Math.hypot(...u) || 1; u.forEach((v, i) => { u[i] = v / ul; }); const w = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]];
    const put = (x, y, z, e) => { const k = this.v(a, x, y, z, n[0], n[1], n[2], col, M.LEAVES, o.t == null ? 1 : o.t); a.m[a.m.length - 1] = e; return k; }, m = put(...c, 0), p = R() * 6.283, ring = [];
    for (let i = 0; i < 6; i++) { const A = p + i * 1.0472, C = Math.cos(A) * s, S = Math.sin(A) * s; ring.push(put(c[0] + u[0] * C + w[0] * S, c[1] + u[1] * C + w[1] * S, c[2] + u[2] * C + w[2] * S, 255)); }
    for (let i = 0; i < 6; i++) a.i.push(m, ring[i], ring[(i + 1) % 6]); return this;
  }
  worker(x, z, ry, pose = 'stand', y = 0) { this.slot(x, z, ry, pose, y); this.staff.push(this.slots.pop()); return this; }
  // ambient occlusion: how boxed-in is each vertex?
  bake(rays = 14, reach = 1.5) {
    const a = this.s, D = [];
    for (let i = 0; i < rays; i++) { const u = (i + .5) / rays, r = Math.sqrt(u), th = i * 2.39996; D.push([r * Math.cos(th), Math.sqrt(1 - u), r * Math.sin(th)]); }
    const near = [];
    for (let v = 0; v < a.p.length / 3; v++) {
      const nx = a.n[v * 3], ny = a.n[v * 3 + 1], nz = a.n[v * 3 + 2], px = a.p[v * 3] + nx * .025, py = a.p[v * 3 + 1] + ny * .025, pz = a.p[v * 3 + 2] + nz * .025;
      near.length = 0;
      for (const b of this.occ) if (px > b[0] - reach && px < b[3] + reach && py > b[1] - reach && py < b[4] + reach && pz > b[2] - reach && pz < b[5] + reach) near.push(b);
      let ux = 0, uy = 0, uz = 0; if (Math.abs(ny) < .9) uy = 1; else ux = 1;
      let tx = uy * nz - uz * ny, ty = uz * nx - ux * nz, tz = ux * ny - uy * nx; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
      let o = 0;
      for (const d of D) {
        const dx = tx * d[0] + nx * d[1] + bx * d[2], dy = ty * d[0] + ny * d[1] + by * d[2], dz = tz * d[0] + nz * d[1] + bz * d[2];
        const ix = 1 / (dx || 1e-6), iy = 1 / (dy || 1e-6), iz = 1 / (dz || 1e-6); let best = reach;
        for (const b of near) {
          let t0 = (b[0] - px) * ix, t1 = (b[3] - px) * ix; if (t0 > t1) { const q = t0; t0 = t1; t1 = q; }
          let t2 = (b[1] - py) * iy, t3 = (b[4] - py) * iy; if (t2 > t3) { const q = t2; t2 = t3; t3 = q; } if (t2 > t0) t0 = t2; if (t3 < t1) t1 = t3; if (t0 > t1) continue;
          t2 = (b[2] - pz) * iz; t3 = (b[5] - pz) * iz; if (t2 > t3) { const q = t2; t2 = t3; t3 = q; } if (t2 > t0) t0 = t2; if (t3 < t1) t1 = t3;
          if (t0 <= t1 && t1 > 0 && t0 < best) best = Math.max(0, t0);
        }
        o += 1 - best / reach;
      }
      a.c[v * 4 + 3] = Math.round(255 * Math.pow(1 - o / rays, 1.25));
    }
    return this;
  }
  finish() { // pack into one interleaved buffer: solid part first, glass after
    const pack = a => { const n = a.p.length / 3, buf = new ArrayBuffer(n * 24), f = new Float32Array(buf), b8 = new Uint8Array(buf), i8 = new Int8Array(buf);
      for (let i = 0; i < n; i++) { f[i * 6] = a.p[i * 3]; f[i * 6 + 1] = a.p[i * 3 + 1]; f[i * 6 + 2] = a.p[i * 3 + 2]; const o = i * 24;
        for (let k = 0; k < 3; k++) i8[o + 12 + k] = Math.round(a.n[i * 3 + k] * 127); for (let k = 0; k < 4; k++) { b8[o + 16 + k] = a.c[i * 4 + k]; b8[o + 20 + k] = a.m[i * 4 + k]; } }
      return { v: new Uint8Array(buf), i: new Uint32Array(a.i) }; };
    return { solid: pack(this.s), glass: this.g.p.length ? pack(this.g) : null, slots: this.slots, staff: this.staff };
  }
}

// ---------- furniture ----------
const WHITE = 0xf4f2ee, OAK = 0xb98a5a, WALNUT = 0x6b452b, ASH = 0xd8bd97, STEEL = 0xb9bec4, BLACK = 0x23262b, BRASS = 0xc59a4d, CREAM = 0xe9e1d3;
const T1 = { t: 1 }, T2 = { t: 2 };
const F = {
  chair(b, x, z, ry, hi) { b.push(x, z, ry);
    if (hi) { b.cyl(0, 0, 0.06, 0.42, 0.03, 0.03, BLACK, M.METAL, { seg: 6 }); for (let i = 0; i < 5; i++) { const a = i * 1.2566; b.rod(0, .07, 0, Math.cos(a) * .26, .04, Math.sin(a) * .26, .018, BLACK, M.METAL, 4); } }
    b.box(-.24, .42, -.22, .24, .5, .24, 0x3a3f47, M.FABRIC, { r: .035 }); b.box(-.21, .58, -.27, .21, 1.02, -.21, 0x3a3f47, M.FABRIC, { r: .03 });
    if (hi) { b.rod(0, .46, -.24, 0, .62, -.26, .02, BLACK, M.METAL, 4); b.box(-.29, .64, -.12, -.25, .67, .14, BLACK, M.GLOSS); b.box(.25, .64, -.12, .29, .67, .14, BLACK, M.GLOSS); } b.pop(); },
  stool(b, x, z, h = .7, col = OAK) { b.cyl(x, z, h - .05, h, .17, .17, col, M.WOOD, { seg: 10 }); b.cyl(x, z, .02, h - .05, .025, .025, BLACK, M.METAL, { seg: 5 }); b.cyl(x, z, 0, .02, .17, .16, BLACK, M.METAL, { seg: 10 }); },
  dining(b, x, z, ry, hi, col = OAK) { b.push(x, z, ry); b.box(-.21, .43, -.2, .21, .47, .22, col, M.WOOD, { r: .02 }); b.box(-.2, .55, -.23, .2, .86, -.19, col, M.WOOD, { r: .02 });
    if (hi) for (const [i, k] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.rod(i * .17, .44, k * .17, i * .2, 0, k * .2, .016, col, M.WOOD, 4); else b.box(-.18, 0, -.18, .18, .43, .18, 0x2c2622, 0, { noShade: true }); b.pop(); },
  // a desk with its person facing -z (away from us) at ry=0
  desk(b, x, z, ry, w, hi, o = {}) { b.push(x, z, ry); const top = o.top || WHITE;
    b.box(-w / 2, .7, -.36, w / 2, .74, .36, top, o.wood ? M.WOOD : M.GLOSS, { r: .012 });
    if (hi) { for (const sx of [-1, 1]) { b.box(sx * (w / 2 - .06) - .02, 0, -.3, sx * (w / 2 - .06) + .02, .7, -.26, STEEL, M.METAL); b.box(sx * (w / 2 - .06) - .02, 0, .26, sx * (w / 2 - .06) + .02, .7, .3, STEEL, M.METAL); b.box(sx * (w / 2 - .06) - .02, 0, -.3, sx * (w / 2 - .06) + .02, .03, .3, STEEL, M.METAL); } }
    else b.box(-w / 2 + .05, 0, -.3, -w / 2 + .1, .7, .3, STEEL, M.METAL).box(w / 2 - .1, 0, -.3, w / 2 - .05, .7, .3, STEEL, M.METAL);
    F.monitor(b, 0, -.2, 0, .74, hi, o.big ? .82 : .6);
    if (hi) { b.box(-.2, .74, .04, .2, .755, .17, 0xe8e8ea, M.GLOSS); b.box(.27, .74, .07, .33, .765, .16, 0xe8e8ea, M.GLOSS, { r: .01 }); b.cyl(-w / 2 + .18, .08, .74, .83, .035, .038, [0xd9573f, 0x3f7fb0, 0xf0ede6][Math.abs(Math.round(x * 3)) % 3], M.GLOSS, { seg: 8 }); if (w > 1.2) b.box(w / 2 - .42, .74, -.02, w / 2 - .16, .765, .2, 0xfaf8f2, 0); }
    if (!o.noChair) F.chair(b, 0, .62, Math.PI, hi); b.slot(0, .6, Math.PI, 'type'); b.pop(); },
  monitor(b, x, z, ry, y, hi, w = .6) { b.push(x, z, ry, y); b.box(-w / 2, .1, -.02, w / 2, .1 + w * .58, .0, BLACK, M.GLOSS, { r: .008 }); b.box(-w / 2 + .015, .115, 0, w / 2 - .015, .085 + w * .58, .006, 0xffffff, M.SCREEN, { noShade: true }); if (hi) { b.box(-.03, 0, -.05, .03, .16, -.02, STEEL, M.METAL); b.box(-.11, 0, -.1, .11, .012, .06, STEEL, M.METAL); } b.pop(); },
  sofa(b, x, z, ry, w, hi, o = {}) { b.push(x, z, ry); const c = o.col || 0xffffff, t = o.col ? {} : T1, mat = o.leather ? M.GLOSS : M.FABRIC;
    b.box(-w / 2, .1, -.42, w / 2, .38, .42, c, mat, { r: .05, ...t }); b.box(-w / 2, .3, -.45, w / 2, .82, -.22, c, mat, { r: .08, ...t }); b.box(-w / 2 - .02, .1, -.44, -w / 2 + .18, .6, .42, c, mat, { r: .07, ...t }); b.box(w / 2 - .18, .1, -.44, w / 2 + .02, .6, .42, c, mat, { r: .07, ...t });
    const n = Math.max(1, Math.round((w - .36) / .75)), cw = (w - .36) / n;
    for (let i = 0; i < n; i++) { const a = -w / 2 + .18 + i * cw; b.box(a + .01, .36, -.24, a + cw - .01, .52, .4, c, mat, { r: .055, ...t }); if (hi) b.box(a + .02, .5, -.3, a + cw - .02, .86, -.14, c, mat, { r: .07, ...t }); b.slot(a + cw / 2, .06, 0, 'sit', .05); }
    if (hi && n > 1) { b.push(-w / 2 + .38, -.08, .3, .5); b.box(-.18, 0, -.06, .18, .34, .06, 0xffffff, M.FABRIC, { r: .06, ...T2 }); b.pop(); b.push(w / 2 - .4, -.08, -.35, .5); b.box(-.17, 0, -.06, .17, .32, .06, 0xe8dfcf, M.FABRIC, { r: .06 }); b.pop(); }
    if (hi) for (const i of [-1, 1]) for (const k of [-1, 1]) b.cyl(i * (w / 2 - .1), k * .34, 0, .1, .02, .025, WALNUT, M.WOOD, { seg: 5 }); b.pop(); },
  armchair(b, x, z, ry, hi, o = {}) { b.push(x, z, ry); const c = o.col || 0xffffff, t = o.col ? {} : T2, m = o.leather ? M.GLOSS : M.FABRIC;
    b.box(-.38, .16, -.36, .38, .44, .38, c, m, { r: .07, ...t }); b.box(-.36, .4, -.42, .36, .96, -.2, c, m, { r: .09, ...t }); b.box(-.44, .16, -.38, -.3, .62, .34, c, m, { r: .06, ...t }); b.box(.3, .16, -.38, .44, .62, .34, c, m, { r: .06, ...t });
    if (hi) for (const i of [-1, 1]) for (const k of [-1, 1]) b.cyl(i * .32, k * .28, 0, .17, .015, .022, OAK, M.WOOD, { seg: 5 }); b.slot(0, .06, 0, 'sit', .02); b.pop(); },
  // headboard toward the back wall
  bed(b, x, z, w, hi, o = {}) { const L = 2.05; b.push(x, z);
    b.box(-w / 2 - .04, .1, -L, w / 2 + .04, .3, .02, o.frame || WALNUT, M.WOOD, { r: .02 }); b.box(-w / 2 - .08, .1, -L - .08, w / 2 + .08, 1.08, -L, o.head ? o.head : 0xffffff, M.FABRIC, { r: .035, ...(o.head ? {} : T1) });
    b.box(-w / 2, .28, -L + .02, w / 2, .5, 0, 0xf7f5f0, M.FABRIC, { r: .05 }); b.box(-w / 2 - .03, .34, -L + .75, w / 2 + .03, .55, .03, 0xfaf8f4, M.FABRIC, { r: .06 }); b.box(-w / 2 - .04, .36, -.75, w / 2 + .04, .575, .04, 0xffffff, M.FABRIC, { r: .05, ...T1 });
    const np = w > 1.2 ? 2 : 1; for (let i = 0; i < np; i++) { const px = np > 1 ? (i - .5) * w * .48 : 0; b.box(px - .3, .5, -L + .06, px + .3, .66, -L + .44, 0xffffff, M.FABRIC, { r: .065 }); if (hi) b.box(px - .2, .54, -L + .36, px + .2, .74, -L + .52, 0xffffff, M.FABRIC, { r: .06, ...T2 }); }
    for (let i = 0; i < np; i++) b.slot(np > 1 ? (i - .5) * w * .5 : 0, -.12, 0, 'bed', .52); b.pop(); },
  nightstand(b, x, z, hi) { b.box(x - .22, .12, z - .2, x + .22, .5, z + .2, OAK, M.WOOD, { r: .015 }); if (hi) { b.cyl(x, z, .5, .54, .07, .06, BRASS, M.METAL, { seg: 10 }); b.cyl(x, z, .54, .74, .012, .012, BRASS, M.METAL, { seg: 5 }); } b.cyl(x, z, .72, .94, .14, .1, 0xfff1d6, M.LAMP, { seg: 12, noShade: true }); },
  floorLamp(b, x, z) { b.cyl(x, z, 0, .03, .15, .14, BLACK, M.METAL, { seg: 12 }); b.cyl(x, z, .03, 1.5, .013, .013, BLACK, M.METAL, { seg: 5 }); b.cyl(x, z, 1.42, 1.72, .2, .14, 0xfff1d6, M.LAMP, { seg: 14, noShade: true }); },
  pendant(b, x, z, y = 1.9, o = {}) { b.rod(x, RH, z, x, y + .2, z, .008, BLACK, M.METAL, 4); if (o.globe) b.sph(x, y + .1, z, .13, .13, .13, 0xfff3dd, M.LAMP, { seg: 10, noShade: true }); else { b.cyl(x, z, y, y + .2, .2, .05, o.col || BLACK, M.METAL, { seg: 14, noShade: true }); b.cyl(x, z, y + .005, y + .03, .15, .15, 0xfff3dd, M.LAMP, { seg: 12, noShade: true, bottom: true }); } },
  plant(b, x, z, h, hi, o = {}) { const pot = o.pot || [0xe9e4da, 0x3b3f45, 0xb0643f][Math.floor(Math.abs(Math.sin(x * 12.9 + z * 4.1)) * 3)];
    b.cyl(x, z, 0, h * .24, h * .1 + .03, h * .13 + .04, pot, M.GLOSS, { seg: hi ? 14 : 7 }); const n = hi ? 15 : 7, y0 = h * .24;
    if (o.tree || h > 1.5) { b.rod(x, y0, z, x + .04, h * .62, z, .025, WALNUT, M.WOOD, 5); const R = seeded(x * 31 + z * 7), m = hi ? 64 : 22, cy = h * .76, rx = h * .22, ry = h * .24; // a small indoor tree: folded leaves around an oval crown
      if (hi) for (let i = 0; i < 4; i++) { const a = i * 1.7 + 1; b.rod(x + .03, h * (.5 + i * .04), z, x + Math.cos(a) * rx * .7, h * (.68 + i * .05), z + Math.sin(a) * rx * .6, .012, WALNUT, M.WOOD, 4); }
      for (let i = 0; i < m; i++) { const u = 1 - 2 * (i + .5) / m, a = i * 2.39996 + R(), q = Math.sqrt(1 - u * u), k = .55 + .45 * R(), dx = Math.cos(a) * q, dz = Math.sin(a) * q, L = h * (hi ? .15 : .22) * (.8 + .4 * R()), W2 = L * .27, lum = .62 + .38 * (u * .5 + .5) * k + .1 * R(), g = [[0x4f, 0x7d, 0x45], [0x62, 0x94, 0x50], [0x42, 0x6e, 0x3e]][i % 3].map(v => Math.min(255, v * lum | 0)), col = g[0] << 16 | g[1] << 8 | g[2];
        const A = [x + dx * rx * k, cy + u * ry * k, z + dz * rx * k], ty = (R() - .75) * L * .8, D = [A[0] + dx * L, A[1] + ty, A[2] + dz * L], mx = [A[0] + dx * L * .45, A[1] + ty * .3 + L * .06, A[2] + dz * L * .45], B = [mx[0] - dz * W2, mx[1] + (R() - .5) * W2, mx[2] + dx * W2 + W2 * .4], C = [mx[0] + dz * W2, mx[1] + (R() - .5) * W2, mx[2] - dx * W2 - W2 * .4];
        b.tri(A, B, D, col, M.LEAF); b.tri(A, D, C, col, M.LEAF); }
      return; }
    for (let i = 0; i < n; i++) { const a = i * 2.4, r = h * (.16 + .2 * ((i * 7) % 5) / 5), t = h * (.6 + .4 * ((i * 3) % 4) / 4), c = Math.cos(a), s = Math.sin(a), k = .05 * h + .02, col = [0x55894a, 0x46773f, 0x6b9c55][i % 3];
      const A = [x, y0, z], B = [x + c * r * .5 - s * k, t * .82, z + s * r * .5 + c * k], C = [x + c * r * .5 + s * k, t * .82, z + s * r * .5 - c * k], D = [x + c * r * 1.25, t, z + s * r * 1.25]; b.tri(A, B, C, col, M.LEAF); b.tri(B, C, D, col, M.LEAF); } },
  shelf(b, x, z, ry, w, h, hi, o = {}) { b.push(x, z, ry); const c = o.col || OAK; b.box(-w / 2, 0, -.16, -w / 2 + .03, h, .16, c, M.WOOD); b.box(w / 2 - .03, 0, -.16, w / 2, h, .16, c, M.WOOD); b.box(-w / 2, 0, -.17, w / 2, h, -.15, c, M.WOOD);
    const n = Math.round(h / .4); for (let i = 0; i <= n; i++) b.box(-w / 2, i * h / n - .012, -.16, w / 2, i * h / n + .014, .16, c, M.WOOD, { noShade: !hi });
    for (let i = 0; i < n; i++) { const y = i * h / n + .015, R = seeded(i * 5 + x * 11 + w); let q = -w / 2 + .05; while (q < w / 2 - .15) { const k = .2 + R() * .45; if (R() < .75) b.box(q, y, -.12, Math.min(q + k, w / 2 - .05), y + h / n * (.55 + R() * .25), .08, 0xffffff, M.BOOKS, { noShade: true }); else if (hi && R() < .6) b.cyl(q + .1, 0, y, y + .16, .05, .07, [0xd9c8b0, 0x7a9aa8, 0xc47a5a][Math.floor(R() * 3)], M.GLOSS, { seg: 8, noShade: true }); q += k + .02; } } b.pop(); },
  tv(b, x, y, z, w) { b.box(x - w / 2, y, z, x + w / 2, y + w * .57, z + .04, BLACK, M.GLOSS, { r: .01 }); b.box(x - w / 2 + .02, y + .02, z + .04, x + w / 2 - .02, y + w * .57 - .02, z + .046, 0xffffff, M.MOVIE, { noShade: true }); },
  art(b, x, y, w, h, z = -RD + .02) { b.box(x - w / 2 - .03, y - .03, z, x + w / 2 + .03, y + h + .03, z + .035, BLACK, M.WOOD, { noShade: true }); b.box(x - w / 2, y, z + .035, x + w / 2, y + h, z + .04, 0xffffff, M.ART, { noShade: true }); },
  rug(b, x, z, w, d, o = {}) { b.box(x - w / 2, 0, z - d / 2, x + w / 2, .018, z + d / 2, 0xffffff, M.RUG, { noShade: true, t: o.t || 2 }); },
  coffee(b, x, z, w, d, hi, col = OAK) { b.box(x - w / 2, .34, z - d / 2, x + w / 2, .39, z + d / 2, col, M.WOOD, { r: .015 }); for (const i of [-1, 1]) for (const k of [-1, 1]) b.box(x + i * (w / 2 - .06) - .02, 0, z + k * (d / 2 - .06) - .02, x + i * (w / 2 - .06) + .02, .34, z + k * (d / 2 - .06) + .02, BLACK, M.METAL); if (hi) { b.box(x - .16, .39, z - .1, x + .1, .42, z + .08, 0xd8d2c4, 0); b.cyl(x + w * .28, z, .39, .5, .04, .055, 0xffffff, M.GLOSS, { seg: 8 }); } },
  // counter run against the back wall
  kitchen(b, x0, x1, hi, o = {}) { const z = -RD + .05, c = o.col || 0xf1efe9, top = o.top || 0x3c4046;
    b.box(x0, .08, z, x1, .86, z + .62, c, o.mat || M.GLOSS, { r: .008, t: o.t || 0 }); b.box(x0 - .02, .86, z, x1 + .02, .91, z + .66, top, M.STONE, { r: .01 }); b.box(x0, 1.45, z, x1, 2.2, z + .36, c, o.mat || M.GLOSS, { r: .008, t: o.t || 0 });
    b.patch([x0, .91, z + .012], [x1 - x0, 0, 0], [0, .54, 0], 4, 1, [0, 0, 1], 0xe6ebec, M.TILE);
    const n = Math.max(1, Math.round((x1 - x0) / .6)); if (hi) for (let i = 1; i < n; i++) { const X = x0 + (x1 - x0) * i / n; b.box(X - .004, .1, z + .62, X + .004, .84, z + .626, 0x9a968c, 0, { noShade: true }); b.box(X - .004, 1.47, z + .36, X + .004, 2.18, z + .366, 0x9a968c, 0, { noShade: true }); }
    b.box(x0 + .02, 1.425, z + .1, x1 - .02, 1.445, z + .3, 0xfff1d6, M.LAMP, { noShade: true });
    if (hi) { b.box(x0 + .3, .912, z + .12, x0 + .85, .93, z + .52, 0x15171a, M.GLOSS); b.rod(x1 - .4, .91, z + .1, x1 - .4, 1.2, z + .1, .014, STEEL); b.rod(x1 - .4, 1.2, z + .1, x1 - .4, 1.18, z + .3, .014, STEEL); b.cyl(x0 + 1.15, z + .3, .91, 1.1, .05, .05, 0xd9c8b0, M.GLOSS, { seg: 8 }); } },
  fridge(b, x) { const z = -RD + .05; b.box(x - .34, .04, z, x + .34, 2.0, z + .66, 0xc7ccd1, M.METAL, { r: .02 }); b.box(x - .34, 1.24, z + .66, x + .34, 1.25, z + .668, 0x55595f, 0, { noShade: true }); b.box(x - .29, .5, z + .67, x - .26, 1.15, z + .7, 0x8b9096, M.METAL, { noShade: true }); },
  island(b, x, z, w, hi, o = {}) { b.box(x - w / 2, 0, z - .35, x + w / 2, .86, z + .32, o.col || 0x50575e, M.WOOD, { r: .01, t: o.t || 0 }); b.box(x - w / 2 - .05, .86, z - .4, x + w / 2 + .05, .92, z + .45, o.top || 0xf2f0ec, M.STONE, { r: .012 }); if (hi) { b.sph(x + w * .2, .97, z, .15, .08, .15, 0xc5b08a, M.WOOD, { seg: 10, cut: -.9 }); for (let i = 0; i < 4; i++) b.sph(x + w * .2 + Math.cos(i * 1.6) * .06, 1.02, z + Math.sin(i * 1.6) * .06, .045, .045, .045, [0xd9572f, 0xe6b23a, 0x8bae45, 0xd9572f][i], M.GLOSS, { seg: 6, noShade: true }); }
    const n = Math.max(1, Math.floor(w / .75)); for (let i = 0; i < n; i++) { const X = x - w / 2 + (i + .5) * w / n; F.stool(b, X, z + .62, .66); b.slot(X, z + .62, Math.PI, 'sit', .22); } },
  table(b, x, z, w, d, hi, o = {}) { b.box(x - w / 2, .71, z - d / 2, x + w / 2, .75, z + d / 2, o.col || OAK, M.WOOD, { r: .015 }); for (const i of [-1, 1]) b.box(x + i * (w / 2 - .15) - .03, 0, z - d / 2 + .1, x + i * (w / 2 - .15) + .03, .71, z + d / 2 - .1, o.leg || BLACK, M.METAL);
    const n = Math.max(1, Math.round(w / .7)); for (let i = 0; i < n; i++) { const X = x - w / 2 + (i + .5) * w / n; F.dining(b, X, z - d / 2 - .16, 0, hi, o.seat || ASH); F.dining(b, X, z + d / 2 + .16, Math.PI, hi, o.seat || ASH); b.slot(X, z - d / 2 - .1, 0, 'sit'); b.slot(X, z + d / 2 + .1, Math.PI, 'sit'); }
    if (hi) { b.cyl(x, z, .75, .92, .05, .07, 0x9db7b2, M.GLOSS, { seg: 10 }); for (let i = 0; i < 6; i++) { const a = i * 1.05; b.rod(x, .9, z, x + Math.cos(a) * .12, 1.16, z + Math.sin(a) * .12, .006, 0x5c8a4c, M.LEAF, 3); b.sph(x + Math.cos(a) * .13, 1.18, z + Math.sin(a) * .13, .035, .035, .035, [0xf0c0c0, 0xffffff, 0xe59a7a][i % 3], M.FABRIC, { seg: 5, noShade: true }); } } },
  bistro(b, x, z, hi) { b.cyl(x, z, .72, .75, .36, .36, 0xf0ece4, M.STONE, { seg: hi ? 18 : 9 }); b.cyl(x, z, .02, .72, .03, .03, BLACK, M.METAL, { seg: 6 }); b.cyl(x, z, 0, .02, .22, .2, BLACK, M.METAL, { seg: 12 }); F.dining(b, x - .56, z, Math.PI / 2, hi, WALNUT); F.dining(b, x + .56, z, -Math.PI / 2, hi, WALNUT); b.slot(x - .5, z, Math.PI / 2, 'sit'); b.slot(x + .5, z, -Math.PI / 2, 'sit'); if (hi) { b.cyl(x - .14, z + .05, .75, .81, .035, .045, 0xffffff, M.GLOSS, { seg: 8 }); b.cyl(x + .14, z - .06, .75, .765, .09, .1, 0xffffff, M.GLOSS, { seg: 10 }); } },
  rack(b, x, z, w, hi, seed) { const R = seeded(seed); b.rod(x - w / 2, 0, z, x - w / 2, 1.45, z, .015, BLACK); b.rod(x + w / 2, 0, z, x + w / 2, 1.45, z, .015, BLACK); b.rod(x - w / 2, 1.45, z, x + w / 2, 1.45, z, .015, BLACK);
    const n = hi ? Math.round(w / .09) : 4, pal = [0xd8cfc0, 0x2f3b4c, 0x9b4a3c, 0x7c8a6a, 0xe7e2d8, 0xc79a5b, 0x5b6f86, 0x33363b]; for (let i = 0; i < n; i++) { const X = x - w / 2 + (i + .5) * w / n, h = .7 + R() * .25; b.box(X - w / n * .36, 1.38 - h, z - .2, X + w / n * .36, 1.4, z + .2, pal[Math.floor(R() * pal.length)], M.FABRIC, { r: hi ? .02 : 0, noShade: i % 4 > 0 }); } },
  mannequin(b, x, z, ry, c1, c2) { b.push(x, z, ry, .1); b.cyl(0, 0, -.1, 0, .26, .26, 0xe9e4da, M.GLOSS, { seg: 14 }); for (const i of [-1, 1]) b.rod(i * .08, 0, 0, i * .09, .82, 0, .06, c2, M.FABRIC, 7); b.box(-.2, .78, -.11, .2, 1.36, .11, c1, M.FABRIC, { r: .08 }); for (const i of [-1, 1]) b.rod(i * .22, 1.3, 0, i * .27, .82, .04, .045, c1, M.FABRIC, 6); b.sph(0, 1.56, 0, .1, .13, .11, 0xefe9e0, M.GLOSS, { seg: 9 }); b.pop(); },
  // foliage is a cloud of small ragged leaf clusters; the shader cuts out the leaves
  leaves(b, x, y, z, rx, ry, rz, n, s, R, o = {}) {
    for (let i = 0; i < n; i++) {
      const u = 1 - 2 * (i + .5) / n, a = i * 2.39996 + R() * .8, q = Math.sqrt(1 - u * u), k = .62 + .38 * R(), N = [Math.cos(a) * q, u * .9 + .18, Math.sin(a) * q], c = [x + Math.cos(a) * q * rx * k, y + u * ry * k, z + Math.sin(a) * q * rz * k];
      b.clump(c, N, s * (.75 + .5 * R()), R, .58 + .42 * Math.max(0, u * .6 + .4) * k + .12 * R(), o);
    }
  },
  tree(b, x, z, h, hi, o = {}) {
    const R = seeded(Math.floor(x * 97 + z * 31 + h * 7)), bark = 0x5a4634, n3 = v => { const l = Math.hypot(...v) || 1; return v.map(k => k / l); };
    b.cyl(x, z, 0, h * .38, h * .026, h * .017, bark, M.WOOD, { seg: hi ? 8 : 5 });
    const grow = (p, d, l, r, k) => {
      const q = [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l]; b.rod(...p, ...q, r, bark, M.WOOD, k > 1 ? 5 : 3); if (!k) return;
      const n = k > 2 ? 4 : 3; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R() * 1.3, t = .5 + .4 * R(); grow(q, n3([d[0] * .5 + Math.cos(a) * t, d[1] * .55 + .3 + R() * .25, d[2] * .5 + Math.sin(a) * t]), l * (.66 + .14 * R()), r * .58, k - 1); }
    };
    grow([x, h * .36, z], n3([(R() - .5) * .2, 1, 0]), h * .17, h * .015, o.bare ? (hi ? 4 : 3) : hi ? 2 : 0); if (o.bare) return;
    const w = h * .27, m = hi ? 1 : .5, s = h * (hi ? .115 : .16); // a few overlapping crowns make an uneven outline
    F.leaves(b, x, h * .72, z, w * .95, h * .23, w * .9, Math.round(58 * m), s, R); F.leaves(b, x - w * .62, h * .6, z + .1, w * .62, h * .15, w * .6, Math.round(24 * m), s, R); F.leaves(b, x + w * .66, h * .63, z - .1, w * .6, h * .16, w * .6, Math.round(24 * m), s, R); F.leaves(b, x + w * .12, h * .88, z, w * .52, h * .11, w * .5, Math.round(16 * m), s * .9, R);
  },
};
function seeded(n) { let a = (Math.floor(Math.abs(n) * 1000) + 17) | 0; return () => { a = Math.imul(a ^ a >>> 15, 0x2c1b3c6d); a = Math.imul(a ^ a >>> 12, 0x297a2d39); a ^= a >>> 15; return (a >>> 0) / 4294967296; }; }

// ---------- room shells ----------
const lampsFor = w => Math.max(1, Math.round(w / 3)); // the lighting code uses the same spacing
function shell(b, w, o) {
  const q = .5, nx = Math.max(2, Math.round(w / q)), z0 = -HALL, dz = RD - HALL;
  b.patch([0, 0, z0], [w, 0, 0], [0, 0, -dz], nx, 9, [0, 1, 0], o.floor[0], o.floor[1], o.floor[2] || 0);
  b.patch([0, 0, 0], [w, 0, 0], [0, 0, -HALL], nx, 3, [0, 1, 0], ...(o.hall || [0xb9b4ab, M.STONE]));
  b.box(0, .001, z0 - .02, w, .006, z0 + .02, BRASS, M.METAL, { noShade: true });
  b.occ.push([0, -1, -RD, w, 0, 0], [0, RH, -RD, w, RH + 1, -.02], [-.5, 0, -RD - 1, w + .5, RH, -RD]);
  // back wall, with openings
  const wl = (x0, y0, x1, y1, z = -RD) => { if (x1 - x0 > .01 && y1 - y0 > .01) b.patch([x0, y0, z], [x1 - x0, 0, 0], [0, y1 - y0, 0], Math.max(1, Math.round((x1 - x0) / q)), Math.max(1, Math.round((y1 - y0) / q)), [0, 0, 1], o.wall[0], o.wall[1], o.wall[2] || 0); };
  let cur = 0; // the wall is built around real openings, so the city shows through
  for (const [x0, y0, x1, y1] of (o.win || []).slice().sort((a, c) => a[0] - c[0])) { wl(cur, 0, x0, RH); wl(x0, 0, x1, y0); wl(x0, y1, x1, RH); cur = x1; }
  wl(cur, 0, w, RH);
  for (const [x0, y0, x1, y1, mull] of o.win || []) {
    const z = -RD + .02, fr = o.frame || 0x2e3238; b.box(x0, y0, z, x1, y1, z + .01, 0xffffff, M.WINDOW, { glass: true });
    const e = .035; b.box(x0 - e, y0 - e, z, x0 + e, y1 + e, z + .07, fr, M.METAL, { noShade: true }); b.box(x1 - e, y0 - e, z, x1 + e, y1 + e, z + .07, fr, M.METAL, { noShade: true }); b.box(x0, y0 - e, z, x1, y0 + e, z + .07, fr, M.METAL, { noShade: true }); b.box(x0, y1 - e, z, x1, y1 + e, z + .07, fr, M.METAL, { noShade: true });
    const n = mull || Math.max(1, Math.round((x1 - x0) / 1.3)); for (let i = 1; i < n; i++) { const X = x0 + (x1 - x0) * i / n; b.box(X - e * .6, y0, z, X + e * .6, y1, z + .055, fr, M.METAL, { noShade: true }); }
    if (o.grid) for (let y = y0 + .5; y < y1 - .2; y += .5) b.box(x0, y - .015, z, x1, y + .015, z + .05, fr, M.METAL, { noShade: true });
    if (y0 > .3 && !o.grid) b.box(x0 - .08, y0 - .08, -RD, x1 + .08, y0 - .035, -RD + .18, WHITE, 0);
    if (o.curtain) for (const [cx, s] of [[x0 - .12, 1], [x1 + .12, -1]]) for (let i = 0; i < 4; i++) b.box(cx + s * i * .1, .04, -RD + .1, cx + s * i * .1 + s * .085, RH - .12, -RD + .2, o.curtain, M.FABRIC, { r: .03, t: o.curtainT || 0, noShade: i > 0 });
  }
  if (!o.noSkirt) b.box(0, 0, -RD, w, .1, -RD + .025, o.skirt || WHITE, 0, { noShade: true });
  // ceiling
  b.patch([0, RH, 0], [w, 0, 0], [0, 0, -RD], nx, 8, [0, -1, 0], o.ceil || 0xf6f4f0, o.ceilMat || 0);
  const n = lampsFor(w), L = o.lamps || 'panel';
  for (let i = 0; i < n; i++) { const x = (i + .5) * w / n;
    if (L === 'panel') { b.box(x - .62, RH - .03, -2.95, x + .62, RH - .005, -2.45, 0xffffff, M.LAMP, { noShade: true }); }
    else if (L === 'tube') { b.box(x - 1, RH - .09, -2.74, x + 1, RH - .05, -2.66, 0xffffff, M.LAMP, { noShade: true }); b.box(x - 1.02, RH - .05, -2.78, x + 1.02, RH - .01, -2.62, STEEL, M.METAL, { noShade: true }); }
    else if (L === 'pendant') F.pendant(b, x, -2.7, 2.05, { col: o.shade });
    else if (L === 'globe') F.pendant(b, x, -2.7, 2.1, { globe: true });
    else if (L === 'track') { b.box(x - .9, RH - .05, -2.72, x + .9, RH - .02, -2.68, BLACK, M.METAL, { noShade: true }); for (const k of [-.7, 0, .7]) { b.cyl(x + k, -2.7, RH - .24, RH - .05, .05, .05, BLACK, M.METAL, { seg: 8, noShade: true }); b.cyl(x + k, -2.7, RH - .25, RH - .235, .042, .042, 0xffffff, M.LAMP, { seg: 8, noShade: true, bottom: true }); } }
    else if (L === 'spot') for (const k of [-.75, .75]) b.cyl(x + k, -2.7, RH - .02, RH - .004, .09, .09, 0xffffff, M.LAMP, { seg: 10, noShade: true, bottom: true });
    b.cyl(x, -.58, RH - .02, RH - .004, .08, .08, 0xffffff, M.LAMP, { seg: 10, noShade: true, bottom: true });
  }
  // partition walls, open along the walkway
  if (!o.open) for (const x of [0, w - .06]) { b.box(x, 0, -RD, x + .06, RH, z0, o.side != null ? o.side : o.wall[0], o.sideMat != null ? o.sideMat : (o.wall[1] === M.BRICK || o.wall[1] === M.SLATS ? 0 : o.wall[1]), { t: o.side != null ? 0 : o.wall[2] || 0 }); }
}
const lobbyDoors = w => { const n = Math.max(1, Math.round(w / 12)), step = w / n; return Array.from({ length: n }, (_, d) => [(d + .5) * step, Math.min(1.9, step / 2 - .3)]); };
const winBand = (w, y0 = .85, y1 = 2.3) => [[.35, y0, w - .35, y1]];
const winFull = w => [[.2, .12, w - .2, 2.58]];

// ---------- rooms ----------
// each: how the empty shell looks, then what gets moved in
const ROOMS = {
  startup: { shell: w => ({ floor: [0xa39d94, M.CONCRETE], wall: [0xd9d2c8, M.BRICK], win: [[.5, .9, w - .5, 2.3]], grid: true, lamps: 'pendant', shade: 0xe0a030 }),
    fill(b, w, hi) { b.box(.35, .7, -3.6, w - .35, .75, -2.5, ASH, M.WOOD, { r: .02 }); for (const x of [.5, w - .5]) b.box(x - .03, 0, -3.5, x + .03, .7, -2.6, BLACK, M.METAL);
      for (const x of [1.05, w - 1.05]) { F.monitor(b, x, -2.95, 0, .75, hi, .58); F.chair(b, x, -2.12, Math.PI, hi); b.slot(x, -2.14, Math.PI, 'type'); F.monitor(b, x, -3.15, Math.PI, .75, hi, .58); F.chair(b, x, -3.98, 0, hi); b.slot(x, -3.96, 0, 'type'); }
      for (const [x, c] of [[.6, 0xe0633f], [w - .6, 0x2f8f9d]]) { b.sph(x, .24, -1.72, .33, .25, .33, c, M.FABRIC, { seg: 12 }); b.sph(x, .46, -1.86, .24, .2, .2, c, M.FABRIC, { seg: 10 }); }
      b.box(.06, 1.0, -3.2, .1, 2.0, -1.5, 0xffffff, M.GLOSS, { noShade: true }); if (hi) for (let i = 0; i < 9; i++) b.box(.1, 1.12 + (i % 3) * .27, -3 + Math.floor(i / 3) * .42, .106, 1.3 + (i % 3) * .27, -2.82 + Math.floor(i / 3) * .42, [0xffe06a, 0xff9fb2, 0x9fe0c0][(i * 2) % 3], 0, { noShade: true });
      F.plant(b, w - .4, -4.75, 1.2, hi); } },
  office: { shell: w => ({ floor: [0x8b919a, M.CARPET], wall: [0xffffff, M.PAINT, 2], side: 0xefeeea, win: winBand(w), ceil: 0xf3f3f1 }),
    fill(b, w, hi) { for (let i = 0; i < 3; i++) { const x = 1.05 + i * (w - 2.1) / 2; F.desk(b, x, -2.42, 0, 1.5, hi); F.desk(b, x, -3.18, Math.PI, 1.5, hi, { noChair: false }); if (hi) b.box(x - .74, .74, -2.81, x + .74, 1.1, -2.79, 0xffffff, M.FABRIC, { t: 1 }); }
      F.plant(b, .42, -4.7, 1.25, hi); b.box(w - .95, 0, -5.12, w - .12, .8, -4.72, 0xe4e2dc, M.GLOSS, { r: .01 }); if (hi) { b.box(w - .8, .8, -5.05, w - .3, 1.12, -4.78, 0xd4d6d8, M.GLOSS, { r: .03 }); b.box(w - .74, 1.02, -4.78, w - .56, 1.08, -4.775, 0x4ad0a0, M.NEON, { noShade: true }); } } },
  exec: { shell: w => ({ floor: [0x7d5434, M.WOOD], wall: [0x5d4029, M.SLATS], side: 0xe6dfd3, win: [[.4, .5, 3.6, 2.5], [w - 3.2, .5, w - .4, 2.5]], ceil: 0xf2eee6, lamps: 'spot', curtain: 0xcfc4b2, frame: 0x3a2f25 }),
    fill(b, w, hi) { F.rug(b, 2.4, -2.9, 3.4, 2.6); b.box(1.4, .72, -3.2, 3.5, .78, -2.35, WALNUT, M.WOOD, { r: .02 }); b.box(1.5, 0, -3.1, 1.95, .72, -2.45, WALNUT, M.WOOD, { r: .015 }); b.box(2.95, 0, -3.1, 3.4, .72, -2.45, WALNUT, M.WOOD, { r: .015 }); F.monitor(b, 2.2, -2.62, Math.PI, .78, hi, .7);
      F.chair(b, 2.45, -3.72, 0, hi); b.slot(2.45, -3.7, 0, 'type'); F.armchair(b, 1.8, -1.72, Math.PI, hi, { col: 0x6e4630, leather: true }); F.armchair(b, 3.1, -1.72, Math.PI, hi, { col: 0x6e4630, leather: true });
      if (hi) { b.cyl(3.2, -2.9, .78, .8, .09, .09, BRASS, M.METAL, { seg: 10 }); b.cyl(3.2, -2.9, .8, 1.05, .012, .012, BRASS, M.METAL, { seg: 5 }); b.box(3.02, 1.05, -2.98, 3.38, 1.13, -2.82, 0x2f6b4a, M.GLOSS, { r: .04 }); b.box(3.05, 1.045, -2.96, 3.35, 1.055, -2.84, 0xfff1d6, M.LAMP, { noShade: true }); }
      F.shelf(b, 5, -4.98, 0, 2.2, 2.3, hi, { col: WALNUT }); F.art(b, 5, 2.4, .01, .01);
      const X = w - 2.4; b.box(X - 1.7, .72, -3.6, X + 1.7, .77, -2.5, 0x4a2f1f, M.GLOSS, { r: .03 }); b.box(X - 1.1, 0, -3.25, X - .7, .72, -2.85, WALNUT, M.WOOD); b.box(X + .7, 0, -3.25, X + 1.1, .72, -2.85, WALNUT, M.WOOD);
      for (let i = 0; i < 4; i++) { const x = X - 1.3 + i * .87; F.chair(b, x, -2.05, Math.PI, hi); b.slot(x, -2.07, Math.PI, 'sit'); F.chair(b, x, -4.02, 0, hi); b.slot(x, -4, 0, 'type'); if (hi) b.box(x - .13, .77, -2.75, x + .13, .775, -2.57, 0xffffff, 0, { noShade: true }); }
      F.plant(b, 6.55, -4.7, 1.9, hi, { tree: 1, pot: 0x2c2f33 }); F.plant(b, .45, -4.75, 1.3, hi, { pot: 0x2c2f33 }); } },
  hq: { shell: w => ({ floor: [0xd8d6d2, M.STONE], wall: [0x39424d, M.PAINT], side: 0xd9dcdf, win: [[6.3, .15, w - .3, 2.55]], ceil: 0xe9ebed, lamps: 'panel' }),
    fill(b, w, hi) { b.box(.3, .5, -5.17, 5.6, 2.45, -5.1, 0x2a3440, M.SLATS); b.box(1.9, 1.45, -5.1, 4, 1.95, -5.06, 0xffffff, M.NEON, { t: 1, noShade: true });
      b.box(1.3, 0, -3.8, 4.5, 1.05, -3.2, 0xf4f4f2, M.STONE, { r: .03 }); b.box(1.25, 1.05, -3.9, 4.55, 1.1, -3.15, WALNUT, M.WOOD, { r: .015 }); b.box(1.4, .12, -3.19, 4.4, .16, -3.17, 0xffffff, M.NEON, { t: 1, noShade: true }); F.monitor(b, 2.2, -3.62, Math.PI, 1.0, hi, .5); b.slot(2.4, -4.25, 0, 'stand'); b.slot(3.6, -4.25, 0, 'stand');
      F.sofa(b, 2.9, -1.95, 0, 2.2, hi); F.plant(b, .5, -4.6, 1.9, hi, { tree: 1 });
      // glass meeting room
      for (const x of [6.4, 10]) b.box(x - .02, 0, -RD, x + .02, 2.4, -2, 0xcfe4ee, 0, { glass: true }); b.box(6.4, 0, -2.02, 10, 2.4, -1.98, 0xcfe4ee, 0, { glass: true }); b.box(6.36, 2.4, -RD, 10.04, 2.46, -1.96, BLACK, M.METAL, { noShade: true });
      F.table(b, 8.2, -3.5, 2.5, .95, hi, { col: 0xf0efec, seat: 0x3a3f47 }); F.tv(b, 8.2, 1.1, -5.1, 1.5);
      for (let i = 0; i < 3; i++) { const x = 11 + i * 1.75; F.desk(b, x, -2.42, 0, 1.6, hi, { wood: true, top: ASH, big: true }); F.desk(b, x, -3.18, Math.PI, 1.6, hi, { wood: true, top: ASH, big: true }); } F.plant(b, w - .4, -4.75, 1.4, hi); } },
  studio: { home: 1, shell: w => ({ floor: [0xc09a6b, M.WOOD], wall: [0xffffff, M.PAINT, 2], side: 0xf3efe8, win: [[1.9, .8, 3.4, 2.35]], lamps: 'globe', curtain: 0xf0ece2 }),
    fill(b, w, hi) { F.bed(b, .95, -2.95, 1.35, hi, { frame: OAK }); F.nightstand(b, 1.95, -4.9, hi); F.kitchen(b, 3.75, w - .1, hi, { t: 1, col: 0xffffff }); F.rug(b, 2.6, -2.5, 2.2, 1.5); F.armchair(b, 3.35, -2.35, -.5, hi); F.coffee(b, 2.45, -2.1, .6, .5, hi); F.art(b, .95, 1.45, .8, .6); F.plant(b, 2.6, -4.75, 1, hi); b.slot(4.3, -3.9, Math.PI, 'stand'); F.floorLamp(b, 4.65, -2.9); } },
  condo: { home: 1, shell: w => ({ floor: [0xb8895a, M.WOOD], wall: [0xffffff, M.PAINT, 2], side: 0xf5f1ea, win: [[2.7, .55, 4.7, 2.4]], lamps: 'spot', curtain: 0xefe8da }),
    fill(b, w, hi) { F.rug(b, 3.6, -2.75, 2.7, 1.9); F.sofa(b, 3.6, -3.7, 0, 2.2, hi); F.coffee(b, 3.6, -2.55, 1, .55, hi); F.armchair(b, 2.15, -2.5, 1.35, hi); F.floorLamp(b, 2.3, -4.7); F.plant(b, 5.05, -4.75, 1.45, hi);
      b.box(1.72, 0, -RD, 1.8, RH, -2.7, 0xf5f1ea, 0); F.bed(b, .86, -2.75, 1.4, hi); F.art(b, .86, 1.4, .9, .65);
      F.kitchen(b, 5.6, w - .8, hi, { col: 0xdfe5e1 }); F.fridge(b, w - .43); F.island(b, 6.6, -3.1, 1.5, hi, { col: 0x6d7f78, top: 0xf4f2ee }); F.pendant(b, 6.3, -3.1, 1.75, { col: BRASS }); F.pendant(b, 6.95, -3.1, 1.75, { col: BRASS }); F.art(b, 4.95, 1.3, .01, .01); } },
  loft: { home: 1, shell: w => ({ floor: [0x9a6d45, M.WOOD], wall: [0xffffff, M.BRICK, 0], side: 0xe9e3da, win: [[.5, .35, w - 4.2, 2.5]], grid: true, lamps: 'track', ceil: 0x575350, ceilMat: M.WOOD, frame: 0x1f2226 }),
    fill(b, w, hi) { F.rug(b, 2.5, -2.8, 3.4, 2.3); F.sofa(b, 2.4, -3.9, 0, 2.6, hi, { col: 0x8a5433, leather: true }); F.coffee(b, 2.4, -2.7, 1.2, .6, hi, WALNUT); F.armchair(b, .85, -2.4, 1.2, hi); F.floorLamp(b, .5, -4.4); F.plant(b, 4.35, -4.6, 2.1, hi, { tree: 1 });
      F.table(b, 5.75, -3.1, 1.7, .85, hi, { col: 0x7a5233, seat: BLACK }); F.pendant(b, 5.3, -3.1, 1.7); F.pendant(b, 6.2, -3.1, 1.7);
      F.kitchen(b, 7.1, w - .85, hi, { col: 0x2f3a3a, top: 0xd9cbb4 }); F.fridge(b, w - .45); F.island(b, 8.5, -3, 1.7, hi, { col: 0x9a6d45, top: 0x33363b });
      if (hi) for (const y of [2.5]) b.rod(0, y, -4.6, w, y, -4.6, .07, 0x8c6b4c, M.METAL, 9); F.shelf(b, 6.4, -5, 0, .9, 2.2, hi, { col: WALNUT }); b.slot(8.2, -4.0, Math.PI, 'stand'); } },
  penthouse: { home: 1, shell: w => ({ floor: [0xe6e0d6, M.STONE], wall: [0xf1ebe0, M.PAINT], side: 0xefe8dc, win: [[.2, .1, 9.4, 2.6]], lamps: 'spot', curtain: 0xe8dfcf, frame: 0xa88b55 }),
    fill(b, w, hi) { F.rug(b, 5.1, -2.85, 4.2, 2.5); F.sofa(b, 5.1, -4.15, 0, 3.2, hi, { col: 0xe9e2d6 }); F.sofa(b, 3.35, -2.7, Math.PI / 2, 1.7, hi, { col: 0xe9e2d6 }); F.armchair(b, 6.9, -2.6, -1.3, hi, { col: 0xb7784e, leather: true }); F.coffee(b, 5.1, -2.75, 1.4, .8, hi, 0x2d2a28);
      // grand piano
      b.push(1.35, -3.6, .35); b.box(-.72, .62, -.75, .72, .92, .6, 0x101113, M.GLOSS, { r: .05 }); b.box(-.66, .7, .58, .66, .76, .82, 0xf7f5ef, M.GLOSS); b.box(-.7, .62, .56, .7, .69, .84, 0x101113, M.GLOSS); b.push(0, 0, 0, .93); b.box(-.7, .0, -.74, -.66, .62, .3, 0x101113, M.GLOSS); b.pop(); for (const [x, z] of [[-.55, .4], [.55, .4], [0, -.6]]) b.cyl(x, z, 0, .62, .035, .045, 0x101113, M.GLOSS, { seg: 8 }); b.box(-.35, .38, 1.02, .35, .47, 1.3, 0x1c1c1f, M.GLOSS, { r: .02 }); b.slot(0, 1.12, Math.PI, 'type', .02); b.pop();
      // chandelier
      b.rod(5.1, RH, -2.9, 5.1, 2.3, -2.9, .012, BRASS); for (let i = 0; i < 10; i++) { const a = i * .628; b.rod(5.1, 2.32, -2.9, 5.1 + Math.cos(a) * .45, 2.22, -2.9 + Math.sin(a) * .45, .01, BRASS, M.METAL, 4); b.sph(5.1 + Math.cos(a) * .47, 2.24, -2.9 + Math.sin(a) * .47, .055, .055, .055, 0xfff3dd, M.LAMP, { seg: 7, noShade: true }); }
      // fireplace wall
      b.box(9.6, 0, -RD, 11.3, RH, -4.7, 0x4b4742, M.STONE, { r: .01 }); b.box(9.85, .3, -4.72, 11.05, .75, -4.68, 0x120d0a, 0, { noShade: true }); b.box(9.95, .32, -4.69, 10.95, .62, -4.66, 0xffffff, M.FLAME, { noShade: true }); F.art(b, 10.45, 1.25, 1.1, .8, -4.7);
      F.kitchen(b, 11.6, w - .1, hi, { col: 0x3d4a48, top: 0xf4efe6 }); F.island(b, 12.6, -2.95, 1.9, hi, { col: 0x3d4a48, top: 0xf4efe6 }); F.pendant(b, 12.1, -2.95, 1.7, { globe: 1 }); F.pendant(b, 13.1, -2.95, 1.7, { globe: 1 });
      // plunge pool
      b.box(7.5, 0, -3.9, 9.3, .32, -1.6, 0xf3efe7, M.STONE, { r: .03 }); b.box(7.66, .3, -3.74, 9.14, .335, -1.76, 0x46c5d8, M.WATER, { noShade: true }); F.plant(b, 8.4, -4.7, 1.9, hi, { tree: 1 }); F.plant(b, 2.9, -4.75, 1.4, hi); b.slot(10.45, -2.6, Math.PI, 'stand'); } },
  hotel: { hotel: 1, shell: w => ({ floor: [0x6a6f86, M.CARPET, 1], wall: [0xffffff, M.PAINT, 2], side: 0xede6dc, win: [[2.75, .5, 3.6, 2.35]], lamps: 'spot', curtain: 0xffffff, curtainT: 1 }),
    fill(b, w, hi) { F.bed(b, 1.35, -2.95, 1.6, hi); F.nightstand(b, .3, -4.95, hi); F.nightstand(b, 2.4, -4.95, hi); F.art(b, 1.35, 1.5, 1.2, .55); b.box(w - .42, .7, -4.3, w - .08, .74, -2.6, WALNUT, M.WOOD, { r: .01 }); b.box(w - .12, .95, -3.9, w - .08, 1.6, -2.9, BLACK, M.GLOSS); F.armchair(b, 3.2, -2.05, -.4, hi); if (hi) { b.box(.12, 0, -2.1, .55, .48, -1.45, 0x2d5e73, M.GLOSS, { r: .05 }); b.rod(.24, .48, -1.8, .24, .75, -1.8, .012, STEEL); b.rod(.43, .48, -1.8, .43, .75, -1.8, .012, STEEL); b.rod(.24, .75, -1.8, .43, .75, -1.8, .014, BLACK); } } },
  twin: { hotel: 1, shell: w => ({ floor: [0x5f7384, M.CARPET, 1], wall: [0xffffff, M.PAINT, 2], side: 0xece7de, win: [[2.4, .6, 3.6, 2.35]], lamps: 'spot', curtain: 0xffffff, curtainT: 1 }),
    fill(b, w, hi) { F.bed(b, 1.1, -2.95, 1.45, hi); F.bed(b, w - 1.1, -2.95, 1.45, hi); F.nightstand(b, 2.15, -4.95, hi); F.nightstand(b, w - 2.15, -4.95, hi); F.art(b, 1.1, 1.5, .9, .5); F.art(b, w - 1.1, 1.5, .9, .5); F.rug(b, 3, -2.5, 1.7, 1.8); F.armchair(b, 3, -2.3, 0, hi); if (hi) { b.box(2.0, 0, -1.8, 2.4, .5, -1.4, 0xd9713f, M.GLOSS, { r: .05 }); b.box(3.65, 0, -1.85, 4.15, .62, -1.4, 0x3b6ea0, M.GLOSS, { r: .05 }); } } },
  suite: { hotel: 1, shell: w => ({ floor: [0x7d5a3e, M.WOOD], wall: [0xffffff, M.PAINT, 2], side: 0xe9e0d2, win: [[4.3, .15, w - 3.1, 2.55]], lamps: 'spot', curtain: 0xffffff, curtainT: 1, frame: 0xa88b55 }),
    fill(b, w, hi) { F.rug(b, 1.9, -2.6, 3, 2.2); F.bed(b, 1.9, -2.85, 1.9, hi, { head: 0x54413a }); F.nightstand(b, .6, -4.95, hi); F.nightstand(b, 3.2, -4.95, hi); F.art(b, 1.9, 1.5, 1.5, .6);
      F.rug(b, 5.7, -2.7, 2.6, 1.9); F.sofa(b, 5.7, -3.8, 0, 2, hi, { col: 0xd9cdb9 }); F.coffee(b, 5.7, -2.7, .9, .5, hi, 0x2d2a28); F.floorLamp(b, 4.4, -4.4); if (hi) { b.cyl(5.9, -2.7, .39, .62, .05, .035, 0x2f5a3a, M.GLOSS, { seg: 8 }); b.cyl(5.5, -2.6, .39, .55, .02, .03, 0xe8eef0, M.GLOSS, { seg: 6 }); }
      // freestanding bath
      b.box(7.35, 0, -RD, 7.41, RH, -2.6, 0xe9e0d2, 0); b.patch([7.41, .008, -2.5], [2.53, 0, 0], [0, 0, -2.69], 8, 8, [0, 1, 0], 0xf0eeea, M.STONE); b.box(7.8, .06, -4.6, 9.5, .62, -3.75, 0xffffff, M.GLOSS, { r: .2 }); b.box(7.98, .55, -4.45, 9.32, .625, -3.9, 0xcfe9ee, M.WATER, { noShade: true }); b.rod(8.65, 0, -4.8, 8.65, .95, -4.8, .02, BRASS); b.rod(8.65, .95, -4.8, 8.65, .85, -4.5, .02, BRASS); F.plant(b, 9.5, -2.9, 1.3, hi); F.art(b, 8.6, 1.4, .8, .7); } },
  cafe: { shell: w => ({ floor: [0xf0e9dc, M.CHECKER], hall: [0xf0e9dc, M.CHECKER], wall: [0x2f5a50, M.PAINT], side: 0x2f5a50, win: [], lamps: 'pendant', shade: BRASS, ceil: 0xf3ece0 }),
    fill(b, w, hi) { // bar and back shelves
      b.box(.4, 0, -3.95, 4.9, 1.02, -3.35, 0x7a4a2c, M.SLATS, { r: .01 }); b.box(.32, 1.02, -4.05, 4.98, 1.08, -3.25, 0xf0ece6, M.STONE, { r: .015 }); b.patch([.1, 1.05, -RD + .015], [5.2, 0, 0], [0, 1.3, 0], 8, 2, [0, 0, 1], 0xf3f1ea, M.TILE); b.box(.3, .0, -5.15, 5, .95, -4.75, 0x24463f, M.WOOD); b.box(.3, .95, -5.15, 5, 1, -4.72, 0xf0ece6, M.STONE);
      for (const y of [1.55, 1.95]) { b.box(.4, y, -5.12, 3, y + .035, -4.88, OAK, M.WOOD); if (hi) for (let i = 0; i < 13; i++) b.cyl(.55 + i * .19, -5, y + .035, y + .14 + (i % 3) * .06, .045, .04, [0xffffff, 0xc98a5a, 0x7a9aa8, 0xe8dcc4][(i * 3) % 4], M.GLOSS, { seg: 7, noShade: true }); }
      b.box(3.3, 1.35, -5.16, 4.95, 2.25, -5.12, 0x1e2422, 0); if (hi) for (let i = 0; i < 5; i++) b.box(3.42, 2.08 - i * .15, -5.12, 3.9 + (i * 37 % 7) * .12, 2.11 - i * .15, -5.115, 0xf3ece0, 0, { noShade: true });
      b.box(.7, 1.08, -3.9, 1.7, 1.5, -3.45, 0xc8ccd0, M.METAL, { r: .04 }); if (hi) { for (const x of [.95, 1.45]) b.cyl(x, -3.42, 1.2, 1.26, .04, .04, BLACK, M.METAL, { seg: 8 }); b.box(.8, 1.5, -3.85, 1.6, 1.53, -3.5, BRASS, M.METAL); }
      b.box(2.6, 1.08, -3.95, 4.4, 1.5, -3.3, 0xe8f2f4, 0, { glass: true }); b.box(2.6, 1.28, -3.9, 4.4, 1.295, -3.35, 0xffffff, M.GLOSS, { noShade: true }); if (hi) for (let i = 0; i < 14; i++) b.sph(2.75 + (i % 7) * .25, i < 7 ? 1.12 : 1.33, -3.6 + (i % 2) * .1, .07, .045, .06, [0xd9a05a, 0xc47a3a, 0x7a4526, 0xe9c58a][i % 4], M.PAINT, { seg: 6, noShade: true }); b.box(2.62, 1.47, -3.92, 4.38, 1.49, -3.85, 0xfff1d6, M.LAMP, { noShade: true });
      b.worker(1.3, -4.35, 0); b.worker(3.6, -4.35, .2); for (const x of [1.9, 2.7, 3.5]) b.slot(x, -2.9, Math.PI, 'stand');
      for (const [x, z] of [[6.4, -2.3], [8.5, -2.1], [10.6, -2.3], [7.4, -4.1], [9.5, -4.1], [11.2, -4.2]]) F.bistro(b, x, z, hi);
      b.box(5.6, .45, -5.15, w - .3, .55, -4.8, 0x7a4a2c, M.WOOD); F.plant(b, 5.45, -4.6, 1.7, hi, { tree: 1 }); F.plant(b, w - .4, -2, 1.2, hi); for (const x of [6.6, 8.6, 10.6]) F.art(b, x, 1.4, .7, .7); if (hi) { b.rod(5.4, 2.55, -4.95, w - .1, 2.55, -4.95, .012, BRASS); for (let i = 0; i < 9; i++) F.vine ? 0 : b.sph(5.8 + i * .7, 2.45, -4.95, .16, .12, .12, 0x5f8f4e, M.LEAF, { seg: 6, noShade: true }); } } },
  shop: { shell: w => ({ floor: [0xe3ddd2, M.STONE], hall: [0xe3ddd2, M.STONE], wall: [0xffffff, M.PAINT, 2], side: 0xf6f2ec, win: [], lamps: 'track', ceil: 0xf7f4ef }),
    fill(b, w, hi) { F.rack(b, 1.25, -4.6, 1.7, hi, 3); F.rack(b, w - 1.25, -4.6, 1.7, hi, 9); F.rack(b, 1.2, -2.7, 1.3, hi, 14); F.mannequin(b, 2.45, -2.2, .3, 0xc4643f, 0x2f3b4c); F.mannequin(b, 3.05, -2.6, -.2, 0xe9e1d3, 0x7c8a6a);
      b.box(2.35, 0, -4.9, 3.75, .95, -4.35, OAK, M.WOOD, { r: .015 }); b.box(2.3, .95, -4.95, 3.8, 1, -4.3, 0xf2efe9, M.STONE, { r: .01 }); F.monitor(b, 3.4, -4.6, Math.PI, 1, hi, .3); b.box(2.4, 1.35, -RD + .02, 3.7, 2.3, -RD + .06, 0xc9d6da, M.METAL); b.worker(2.85, -4.98 + .0, 0);
      b.box(4, .0, -2.95, 5.5, .78, -2.25, ASH, M.WOOD, { r: .02 }); if (hi) for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) b.box(4.1 + i * .23, .78, -2.88 + k * .32, 4.3 + i * .23, .84 + ((i * 7 + k) % 3) * .05, -2.62 + k * .32, [0x9b4a3c, 0xe7e2d8, 0x5b6f86, 0xc79a5b, 0x33363b, 0x7c8a6a][(i + k * 2) % 6], M.FABRIC, { r: .02, noShade: true }); F.plant(b, w - .4, -1.8, 1.1, hi);
      b.slot(1.2, -2.15, Math.PI, 'stand'); b.slot(4.7, -1.75, Math.PI, 'stand'); b.slot(1.3, -3.9, Math.PI, 'stand'); b.slot(3.05, -3.7, Math.PI, 'stand'); b.slot(w - 1.3, -3.9, Math.PI, 'stand'); b.slot(3.8, -2.3, -1.2, 'stand'); } },
  cinema: { shell: w => ({ floor: [0x4a2430, M.CARPET], wall: [0x241519, M.FABRIC], side: 0x2c181d, sideMat: M.FABRIC, win: [], lamps: 'spot', ceil: 0x1a1214, skirt: 0x1a1214 }),
    fill(b, w, hi) { const c = w / 2; b.box(c - 5.1, .42, -RD + .03, c + 5.1, 2.6, -RD + .09, 0xffffff, M.MOVIE, { noShade: true }); b.box(c - 5.25, .3, -RD + .01, c + 5.25, 2.7, -RD + .06, 0x08080a, 0, { noShade: true }); for (const s of [-1, 1]) for (let i = 0; i < 11; i++) b.box(c + s * (5.35 + i * .23) - .1, .02, -RD + .06, c + s * (5.35 + i * .23) + .1, RH - .02, -RD + .24, 0x8f2330, M.FABRIC, { r: .07, noShade: i > 0 });
      b.box(.1, 0, -2.45, w - .1, .28, -1.2, 0x3d1e28, M.CARPET); for (let r = 0; r < 2; r++) { const z = r ? -1.75 : -3.15, y = r ? .28 : 0; for (let i = 0; i < 18; i++) { const x = 1 + i * (w - 2) / 17; if (i === 8 || i === 9) continue; b.push(x, z, Math.PI, y); b.box(-.27, .12, -.26, .27, .46, .3, 0x8f2330, M.FABRIC, { r: .05 }); b.box(-.26, .4, -.34, .26, 1.02, -.2, 0x9c2836, M.FABRIC, { r: .06 }); if (hi) b.box(.27, .3, -.25, .35, .62, .25, 0x1a1214, M.GLOSS, { r: .02, noShade: true }); b.slot(0, .04, 0, 'sit', .03); b.pop(); } } for (const x of [.12, w - .12]) for (const z of [-2, -3.4]) b.box(x - .05, 1.5, z - .1, x + .05, 1.85, z + .1, 0xffd9a0, M.LAMP, { noShade: true }); } },
  parking: { shell: w => ({ floor: [0x6f7276, M.ASPHALT], hall: [0x6f7276, M.ASPHALT], wall: [0xb9bcbe, M.CONCRETE], win: [], lamps: 'tube', ceil: 0x8f9294, ceilMat: M.CONCRETE, open: true, skirt: 0xe0b23a }),
    fill(b, w, hi) { for (let i = 0; i <= 3; i++) b.box(.3 + i * 2.46 - .05, .004, -4.9, .3 + i * 2.46 + .05, .01, -1.3, 0xf2efe4, 0, { noShade: true }); b.box(-.18, 0, -3.2, .18, RH, -2.8, 0xc9cbcc, M.CONCRETE); b.box(-.19, .3, -3.21, .19, .9, -2.79, 0xe0b23a, 0, { noShade: true }); b.box(3.4, 1.5, -RD + .01, 4.6, 2.4, -RD + .04, 0x2a66b0, M.NEON, { noShade: true }); b.box(3.8, 1.65, -RD + .04, 3.92, 2.25, -RD + .05, 0xffffff, M.NEON, { noShade: true }); b.box(3.8, 2.15, -RD + .04, 4.2, 2.25, -RD + .05, 0xffffff, M.NEON, { noShade: true }); b.box(4.12, 1.95, -RD + .04, 4.24, 2.2, -RD + .05, 0xffffff, M.NEON, { noShade: true }); b.box(3.8, 1.9, -RD + .04, 4.2, 2, -RD + .05, 0xffffff, M.NEON, { noShade: true }); if (hi) b.rod(0, 2.5, -4, w, 2.5, -4, .06, 0xb8432f, M.METAL, 8); b.slot(1.4, -1.4, .4, 'stand'); b.slot(5, -1.4, -.4, 'stand'); } },
  garden: { shell: w => ({ floor: [0xffffff, M.GRASS], hall: [0xcabfa9, M.DECK], wall: [0x4b6b4c, M.LEAF], win: [[.3, 1.2, w - .3, RH - .12]], lamps: RH > 3 ? 'none' : 'globe', ceil: 0xe9efe6, open: true, noSkirt: true }),
    fill(b, w, hi) { const up = RH > 3 ? 1.95 : 1; for (const [x, z, h] of [[1.6, -4.2, 2.4], [4.8, -4.4, 2.5], [8.3, -4.3, 2.3], [12.4, -4.4, 2.55], [15.6, -4.2, 2.35], [18.6, -4.3, 2.5]]) F.tree(b, x, z, h * up, hi);
      b.box(6, .001, -3.2, 14, .02, -2.1, 0xcabfa9, M.DECK, { noShade: true }); b.box(9, .001, -5, 11, .02, -1.2, 0xcabfa9, M.DECK, { noShade: true }); b.cyl(10, -2.9, 0, .4, .9, .85, 0xe6e1d6, M.STONE, { seg: hi ? 24 : 12 }); b.cyl(10, -2.9, .38, .41, .76, .76, 0x5cc0d0, M.WATER, { seg: hi ? 24 : 12, noShade: true }); b.cyl(10, -2.9, .4, .95, .08, .05, 0xe6e1d6, M.STONE, { seg: 10 }); b.cyl(10, -2.9, .92, .98, .3, .34, 0xe6e1d6, M.STONE, { seg: 16 });
      for (const [x, z, r] of [[3.2, -3.1, 0], [6.8, -3.7, 0], [13.2, -3.7, 0], [16.9, -3.1, 0]]) { b.push(x, z, r); b.box(-.75, .42, -.2, .75, .47, .24, OAK, M.WOOD, { r: .015 }); b.box(-.75, .6, -.26, .75, .9, -.21, OAK, M.WOOD, { r: .015 }); for (const k of [-.6, .6]) b.box(k - .03, 0, -.24, k + .03, .6, .2, BLACK, M.METAL); b.slot(-.4, .06, 0, 'sit'); b.slot(.4, .06, 0, 'sit'); b.pop(); }
      const R = seeded(5); for (let i = 0; i < (hi ? 120 : 24); i++) { let x = R() * w, z = -1.4 - R() * 3.6; if ((x > 5.8 && x < 14.2 && z > -3.4 && z < -1.9) || (x > 8.7 && x < 11.3)) continue; const c = [0xf2d04a, 0xe46a7a, 0xf3f0ea, 0xa97bd0, 0xe88a3c][i % 5]; b.tri([x - .05, 0, z], [x + .05, 0, z], [x, .2, z], 0x4f8042, M.LEAF); b.sph(x, .2, z, .045, .035, .045, c, M.FABRIC, { seg: 5, noShade: true }); }
      for (const [x, z] of [[1, -2], [5.5, -1.6], [14.6, -1.6], [19, -2]]) for (let i = 0; i < 4; i++) b.sph(x + Math.cos(i * 1.7) * .25, .22, z + Math.sin(i * 1.7) * .2, .3, .26, .28, 0x4f7d45, M.LEAF, { seg: hi ? 8 : 5 });
      for (let i = 0; i < 6; i++) b.slot(1.5 + i * 3.3, -1.55 - (i % 2) * .5, (i % 2 ? .5 : -2.6), 'stand'); } },
  lobby: { shell: w => ({ floor: [0xe9e4da, M.STONE], hall: [0xe9e4da, M.STONE], wall: [0x9a6d45, M.SLATS], side: 0xe9e4da, win: lobbyDoors(w).map(([c, hw]) => [c - hw, .04, c + hw, 2.5, 4]), frame: BRASS, lamps: 'spot', ceil: 0xf7f3ea, open: true }),
    fill(b, w, hi) { // a glass entrance every 10 m, seating and planting between
      const doors = Math.max(1, Math.round(w / 12)), step = w / doors;
      for (let d = 0; d < doors; d++) { const c = (d + .5) * step, hw = Math.min(1.9, step / 2 - .3); for (let i = 0; i <= 4; i++) { const x = c - hw + i * hw / 2; b.box(x - .03, 0, -RD + .02, x + .03, 2.5, -RD + .1, BRASS, M.METAL, { noShade: true }); } b.box(c - hw - .03, 2.47, -RD + .02, c + hw + .03, 2.55, -RD + .12, BRASS, M.METAL, { noShade: true }); b.box(c - hw * .9, .002, -4.9, c + hw * .9, .014, -3.4, 0x3a3d42, M.CARPET, { noShade: true });
        if (hw > 1) { b.rod(c - .1, .9, -RD + .12, c - .1, 1.4, -RD + .12, .018, BRASS); b.rod(c + .1, .9, -RD + .12, c + .1, 1.4, -RD + .12, .018, BRASS); }
        if (step > 7.5) { const s = d % 2 ? -1 : 1, x = c + s * 3.4; // reception
          if (d === 0) { b.box(x - 1.3, 0, -4, x + 1.3, 1.05, -3.4, 0xf2ede3, M.STONE, { r: .04 }); b.box(x - 1.38, 1.05, -4.08, x + 1.38, 1.11, -3.32, WALNUT, M.WOOD, { r: .015 }); b.box(x - 1.25, .06, -3.39, x + 1.25, .09, -3.37, 0xfff1d6, M.LAMP, { noShade: true }); F.monitor(b, x - .5, -3.8, Math.PI, 1.02, hi, .45); b.worker(x, -4.45, 0); }
          else { F.rug(b, x, -2.9, 2.6, 2.2); F.sofa(b, x, -3.75, 0, 2, hi); F.coffee(b, x, -2.75, .9, .5, hi, WALNUT); }
          const y = c - s * 3.4; F.rug(b, y, -2.9, 2.8, 2.3); F.sofa(b, y, -3.8, 0, 2.1, hi); F.armchair(b, y - 1.1, -2.4, 1.2, hi); F.armchair(b, y + 1.1, -2.4, -1.2, hi); F.coffee(b, y, -2.7, .8, .5, hi, WALNUT); }
        F.plant(b, c - hw - .45, -4.7, 1.9, hi, { tree: 1, pot: 0x2f3338 }); if (step > 5) F.plant(b, c + hw + .45, -4.7, 1.9, hi, { tree: 1, pot: 0x2f3338 }); } } },
  // concrete floor waiting for a tenant
  bare: { shell: w => ({ floor: [0xa9a59d, M.CONCRETE], hall: [0xa9a59d, M.CONCRETE], wall: [0xb5b1a9, M.CONCRETE], win: [], lamps: 'none', ceil: 0x9d9992, ceilMat: M.CONCRETE, open: true, noSkirt: true }), fill() {} },
};

function roomMesh(type, w, hi, filled, h = 1) { // h: how many floors tall
  const R = ROOMS[type], b = new Builder(), T = h > 1 && TALL[type]; RH = highOf(h);
  try { shell(b, w, R.shell(w)); if (filled) { if (!T || !T.own) R.fill(b, w, hi); if (T) T.add(b, w, hi); } b.bake(h > 1 ? (hi ? 10 : 6) : hi ? 14 : 8); } finally { RH = 2.72; } return b.finish();
}

// ---------- structure and props ----------
const PROPS = {
  cube(b) { b.box(0, 0, 0, 1, 1, 1, 0xffffff, M.PAINT, { t: 1 }); },
  slab(b) { b.box(0, 0, 0, 1, 1, 1, 0xffffff, M.CONCRETE, { t: 1 }); },
  facade(b) { b.box(0, 0, 0, 1, 1, 1, 0xffffff, M.FACADE, { t: 1 }); },
  deck(b) { b.box(0, 0, 0, 1, 1, 1, 0xffffff, M.DECK, { t: 1 }); },
  metal(b) { b.box(0, 0, 0, 1, 1, 1, 0xffffff, M.METAL, { t: 1 }); },
  strip(b) { b.box(0, 0, 0, 1, 1, 1, 0xffd9a0, M.TAIL, { noShade: true }); },
  edge(b) { b.box(0, 0, 0, 1, 1, 1, 0xffffff, M.EDGE, { t: 1, noShade: true }); },
  glow(b) { b.box(0, 0, 0, 1, 1, 1, 0xffffff, M.NEON, { t: 1 }); },
  pane(b) { b.box(0, 0, 0, 1, 1, 1, 0xdfeef4, 0, { glass: true }); },
  column(b) { b.box(-.22, 0, -.22, .22, RH, .22, 0xb1ada5, M.CONCRETE, { r: .03 }); },
  works(b) { b.box(-.5, 0, -.35, .5, .3, .35, 0xc99a62, M.WOOD); b.box(-.45, .3, -.3, .2, .5, .3, 0xc99a62, M.WOOD); b.cyl(.85, .1, 0, .28, .13, .14, 0xf2f0ea, M.GLOSS, { seg: 10 }); b.rod(-.9, 0, .2, -.75, 1.7, 0, .025, 0xe0a030, M.METAL); b.rod(-1.3, 0, .2, -1.15, 1.7, 0, .025, 0xe0a030, M.METAL); for (let i = 1; i < 6; i++) b.rod(-.9 + i * .025, i * .28, .2 - i * .033, -1.3 + i * .025, i * .28, .2 - i * .033, .02, 0xe0a030, M.METAL, 4); },
  dot(b) { b.sph(0, 0, 0, .5, .5, .5, 0xffffff, M.NEON, { t: 1, seg: 10, noShade: true }); },
  blob(b) { const a = b.s, n = 14, c = b.v(a, 0, 0, 0, 0, 1, 0, 0, 0, 0); for (let i = 0; i <= n; i++) b.v(a, Math.cos(i / n * 6.28319), 0, Math.sin(i / n * 6.28319), 0, 1, 0, 0xffffff, 0, 0); for (let i = 1; i <= n; i++) a.i.push(c, c + i, c + i + 1); },
  quad(b) { b.patch([0, 0, 0], [1, 0, 0], [0, 1, 0], 1, 1, [0, 0, 1], 0xffffff, 0); },
  flat(b) { b.patch([0, 0, 0], [1, 0, 0], [0, 0, -1], 1, 1, [0, 1, 0], 0xffffff, 0); },
  sign(b) { b.box(0, 0, 0, 1, 1, .06, 0x17191c, M.GLOSS); },
  bulb(b) { b.rod(0, RH, 0, 0, 2.2, 0, .008, BLACK, M.METAL, 4); b.sph(0, 2.14, 0, .06, .075, .06, 0xfff1d6, M.LAMP, { seg: 8, noShade: true }); },
  // elevator pieces
  door(b) { b.box(.3, 0, -1.2, .42, 2.42, -1.12, 0xe6e8ea, M.PAINT, { r: .01, t: 2 }); b.box(2.58, 0, -1.2, 2.7, 2.42, -1.12, 0xe6e8ea, M.PAINT, { r: .01, t: 2 }); b.box(.3, 2.3, -1.2, 2.7, 2.42, -1.12, 0xe6e8ea, M.PAINT, { r: .01, t: 2 }); b.box(0, 2.42, -1.2, 3, RH, -1.14, 0xcfc6b6, M.STONE); b.box(0, 0, -1.2, .3, 2.42, -1.14, 0xcfc6b6, M.STONE); b.box(2.7, 0, -1.2, 3, 2.42, -1.14, 0xcfc6b6, M.STONE); b.box(2.82, 1.02, -1.14, 2.9, 1.2, -1.12, 0xffd28a, M.NEON, { noShade: true }); b.box(1.2, 2.5, -1.14, 1.8, 2.62, -1.12, 0xffffff, M.NEON, { t: 1, noShade: true });
    b.patch([0, 0, 0], [3, 0, 0], [0, 0, -HALL], 6, 3, [0, 1, 0], 0xb9b4ab, M.STONE); b.patch([0, RH, 0], [3, 0, 0], [0, 0, -HALL], 6, 2, [0, -1, 0], 0xf6f4f0, 0); b.cyl(1.5, -.58, RH - .02, RH - .004, .08, .08, 0xffffff, M.LAMP, { seg: 10, noShade: true, bottom: true }); b.occ.push([0, RH, -RD, 3, RH + 1, 0], [0, -1, -RD, 3, 0, 0]); b.box(.42, .02, -1.17, 2.58, 2.3, -1.15, 0xcfe0e8, 0, { glass: true }); b.bake(10); },
  pass(b) { b.box(0, 0, -1.2, 3, RH, -1.14, 0xcfc6b6, M.STONE, { t: 2 }); b.patch([0, 0, 0], [3, 0, 0], [0, 0, -HALL], 6, 3, [0, 1, 0], 0xb9b4ab, M.STONE); b.patch([0, RH, 0], [3, 0, 0], [0, 0, -HALL], 6, 2, [0, -1, 0], 0xf6f4f0, 0); b.cyl(1.5, -.58, RH - .02, RH - .004, .08, .08, 0xffffff, M.LAMP, { seg: 10, noShade: true, bottom: true }); b.box(.5, .5, -1.14, 2.5, 2.2, -1.13, 0xb99a74, M.SLATS, { t: 2 }); b.bake(8); },
  rail(b) { // one floor of an elevator that runs up the front, with a room behind it: guide rails, a header with the floor light, and glass
    for (const x of [.27, 2.67]) { b.box(x, 0, -.1, x + .06, 3, -.03, 0xe6e8ea, M.PAINT, { t: 2 }); b.box(x, 0, -1.1, x + .06, 3, -1.04, 0x59616d, M.METAL); }
    b.box(.33, 2.44, -.1, 2.67, 2.56, -.03, 0x3a4250, M.METAL); b.box(1.22, 2.465, -.03, 1.78, 2.535, -.015, 0xffffff, M.NEON, { t: 1, noShade: true }); b.box(.33, .02, -.05, 2.67, 2.44, -.04, 0xcfe0e8, 0, { glass: true }); },
  shaftBack(b) { b.box(0, 0, 0, 1, 1, .05, 0x465062, M.CONCRETE); b.box(0, 0, .05, .02, 1, 4, 0x3a4354, M.CONCRETE); b.box(.98, 0, .05, 1, 1, 4, 0x3a4354, M.CONCRETE); for (const x of [.12, .86]) b.box(x, 0, .06, x + .02, 1, .2, 0x8b9096, M.METAL); },
  car(b) { b.box(.36, 0, -3.3, 2.64, .06, -1.3, 0x6b452b, M.WOOD); b.box(.36, 2.34, -3.3, 2.64, 2.42, -1.3, 0xd9dcdf, M.METAL); b.box(.36, .06, -3.3, 2.64, 2.34, -3.24, 0xf6ead2, M.PAINT, { t: 1 }); b.box(.36, .06, -3.3, .4, 2.34, -1.3, 0xf6ead2, M.PAINT, { t: 1 }); b.box(2.6, .06, -3.3, 2.64, 2.34, -1.3, 0xf6ead2, M.PAINT, { t: 1 }); b.box(.6, 2.31, -3, 2.4, 2.335, -1.6, 0xffffff, M.LAMP, { noShade: true }); b.rod(.5, 1, -3.2, 2.5, 1, -3.2, .022, BRASS); b.box(.36, .06, -1.32, .56, 2.34, -1.28, 0x2b3442, M.PAINT); b.box(2.44, .06, -1.32, 2.64, 2.34, -1.28, 0x2b3442, M.PAINT); b.box(.9, 2.42, -2.7, 2.1, 2.62, -1.9, 0x3a3e44, M.METAL); b.bake(10); },
  stairs(b) { shell(b, 3, { floor: [0xc9c5bc, M.STONE], wall: [0xe9e5dc, M.PAINT], side: 0xe9e5dc, win: [[.5, 1.2, 2.5, 2.4]], lamps: 'none' }); const n = 15; for (let i = 0; i < n; i++) { const x = .25 + i * 2.5 / n; b.box(x, i * 3 / n, -3.5, x + 2.5 / n + .03, (i + 1) * 3 / n, -1.9, i % 2 ? 0xb98a5a : 0xbd8f60, M.WOOD, { noShade: i % 3 > 0 }); } for (const z of [-1.88, -3.52]) { b.rod(.25, .95, z, 2.75, 3.6, z, .025, BRASS); for (let i = 0; i <= 5; i++) b.rod(.3 + i * .48, i * .58, z, .3 + i * .48, .98 + i * .52, z, .012, BLACK, M.METAL, 4); } b.bake(10); },
  // rooftops
  hvac(b) { b.box(-1.1, 0, -.7, 1.1, 1.1, .7, 0xc3c7ca, M.METAL, { r: .04 }); for (const x of [-.5, .5]) { b.cyl(x, 0, 1.1, 1.22, .38, .38, 0x7f858a, M.METAL, { seg: 16 }); b.box(x - .34, 1.2, -.03, x + .34, 1.23, .03, 0x3a3e44, M.METAL); } for (let i = 0; i < 6; i++) b.box(-1, .2 + i * .13, .7, 1, .25 + i * .13, .73, 0x8f9599, M.METAL, { noShade: true }); b.rod(1.1, .3, 0, 1.8, .3, 0, .12, 0xaab0b4, M.METAL, 8); },
  lounge(b) { b.box(-1.5, 0, -1, 1.5, .04, 1, 0xffffff, M.RUG, { t: 1 }); F.sofa(b, 0, -.6, 0, 2, true); F.coffee(b, 0, .35, .9, .5, true); b.rod(1.7, 0, -.6, 1.7, 2.4, -.6, .03, OAK, M.WOOD); b.cyl(1.7, -.6, 2.1, 2.55, 1.3, .05, 0xf3ede0, M.FABRIC, { seg: 10 }); },
  planter(b, hi) { b.box(-1.2, 0, -.35, 1.2, .5, .35, 0x7a7d80, M.CONCRETE, { r: .03 }); b.box(-1.14, .46, -.29, 1.14, .5, .29, 0x2e2218, M.CARPET, { noShade: true }); const R = seeded(3.3); F.leaves(b, 0, .72, 0, 1.12, .3, .3, hi ? 46 : 16, hi ? .2 : .3, R); },
  solar(b) { for (let i = 0; i < 3; i++) { b.push(-1.3 + i * 1.3, 0); b.box(-.55, .32, -.5, .55, .36, .5, 0x16233f, M.GLOSS); b.box(-.5, 0, -.4, -.45, .32, -.35, STEEL, M.METAL); b.box(.45, 0, .35, .5, .32, .4, STEEL, M.METAL); for (let k = -2; k <= 2; k++) b.box(k * .2 - .004, .361, -.48, k * .2 + .004, .364, .48, 0x8fa3c0, M.METAL, { noShade: true }); b.pop(); } },
  tank(b) { b.cyl(0, 0, .9, 2.8, 1, 1, 0x8a6a4a, M.WOOD, { seg: 18 }); b.cyl(0, 0, 2.8, 3.5, 1.08, .05, 0x5b6268, M.METAL, { seg: 18 }); for (const i of [-1, 1]) for (const k of [-1, 1]) b.rod(i * .7, 0, k * .7, i * .6, .9, k * .6, .06, 0x4a4f55); for (const y of [1.2, 1.8, 2.4]) b.cyl(0, 0, y, y + .05, 1.02, 1.02, 0x3f3f40, M.METAL, { seg: 18, noShade: true }); },
  mast(b) { b.cyl(0, 0, 0, 1.2, .5, .4, 0xa9afb4, M.METAL, { seg: 12 }); b.cyl(0, 0, 1.2, 9, .16, .05, 0xdfe3e6, M.METAL, { seg: 8 }); for (const y of [2.5, 4, 5.5]) { b.rod(-.7, y, 0, .7, y, 0, .03, 0xc3c7ca); b.rod(0, y, -.7, 0, y, .7, .03, 0xc3c7ca); } b.sph(0, 9.1, 0, .16, .16, .16, 0xff2a1a, M.TAIL, { seg: 8 }); },
  penthouseBox(b) { b.box(0, 0, 0, 1, 1, 1, 0xffffff, M.CONCRETE, { t: 1 }); },
  // street
  lamp(b) { b.cyl(0, 0, 0, .3, .12, .09, 0x2b2f34, M.METAL, { seg: 10 }); b.cyl(0, 0, .3, 5, .06, .045, 0x2b2f34, M.METAL, { seg: 8 }); b.rod(0, 4.95, 0, 0, 5.15, 1.1, .035, 0x2b2f34); b.box(-.14, 5.08, .75, .14, 5.16, 1.45, 0x2b2f34, M.METAL, { r: .02 }); b.box(-.1, 5.06, .8, .1, 5.085, 1.4, 0xffe2b0, M.HEAD); },
  bench(b) { b.box(-.8, .42, -.2, .8, .47, .24, OAK, M.WOOD, { r: .015 }); b.box(-.8, .6, -.26, .8, .9, -.21, OAK, M.WOOD, { r: .015 }); for (const k of [-.65, .65]) b.box(k - .03, 0, -.24, k + .03, .6, .2, BLACK, M.METAL); },
  treeA(b, hi) { F.tree(b, 0, 0, 6.5, hi); }, treeB(b, hi) { F.tree(b, 0.01, 0.4, 5, hi); }, bareA(b, hi) { F.tree(b, 0, 0, 6.5, hi, { bare: true }); }, bareB(b, hi) { F.tree(b, 0.01, 0.4, 5, hi, { bare: true }); },
  bush(b) { F.leaves(b, 0, .36, 0, .95, .42, .7, 26, .34, seeded(9.1)); },
  sedan(b, hi) { carBody(b, hi, [[-2.3, .78], [-2.05, .98], [-1.2, 1.24], [-.35, 1.43], [.35, 1.38], [1.15, 1.0], [1.7, .88], [2.18, .74], [2.32, .58]], .93, .90); },
  suv(b, hi) { carBody(b, hi, [[-2.32, .84], [-2.2, 1.12], [-1.75, 1.48], [-.9, 1.66], [.1, 1.64], [.75, 1.44], [1.3, 1.10], [1.85, .98], [2.25, .80], [2.36, .62]], .97, 1.0); },
  van(b, hi) { b.box(-2.7, .45, -1, 2.3, 2.5, 1, 0xf4f4f2, M.GLOSS, { r: .08 }); b.box(2.2, .45, -.98, 3.1, 1.5, .98, 0xf4f4f2, M.CARPAINT, { r: .12 }); b.box(1.6, 1.45, -.97, 2.75, 2.3, .97, 0x1d2730, M.GLOSS, { r: .12 }); b.box(-2.3, 1.1, -1.01, 1.1, 1.7, 1.01, 0xffffff, M.CARPAINT, { t: 1 }); wheels(b, 2.05, -1.75, .98, .42); lights(b, 3.08, -2.7, .85, .8); },
  bus(b) { b.box(-5.6, .4, -1.25, 5.6, 3, 1.25, 0xffffff, M.CARPAINT, { r: .15, t: 1 }); b.box(-5.3, 1.35, -1.27, 5.3, 2.5, 1.27, 0x222c35, M.GLOSS); b.box(5.55, 1.1, -1.1, 5.64, 2.6, 1.1, 0x222c35, M.GLOSS); for (let i = -4; i <= 4; i++) b.box(i * 1.15 - .05, 1.35, -1.29, i * 1.15 + .05, 2.5, 1.29, 0xffffff, M.CARPAINT, { t: 1, noShade: true }); wheels(b, 3.6, -3.4, 1.22, .5); lights(b, 5.62, -5.62, .9, 1); },
  drone(b) { b.box(-.46, -.16, -.32, .46, .18, .32, 0xffb52e, M.GLOSS, { r: .13 }); b.box(-.47, -.03, -.33, .47, .04, .33, 0x1d232c, M.GLOSS); b.box(-.3, -.2, -.2, .3, -.12, .2, 0x2a3038, M.METAL, { r: .03 }); b.box(-.2, -.06, .28, .2, .07, .33, 0x4ce1c8, M.EDGE, { t: 1, noShade: true });
    for (const i of [-1, 1]) for (const k of [-1, 1]) { b.rod(i * .3, .05, k * .2, i * .86, .16, k * .56, .035, 0x39424f); b.cyl(i * .86, k * .56, .12, .26, .07, .07, 0x2a3038, M.METAL, { seg: 10 }); b.cyl(i * .86, k * .56, .27, .285, .38, .38, 0x39424f, M.GLOSS, { seg: 20, noShade: true }); }
    b.rod(-.12, -.2, 0, -.12, -.5, 0, .018, 0x39424f); b.rod(.12, -.2, 0, .12, -.5, 0, .018, 0x39424f); },
  boat(b) { b.box(-9, 0, -2.2, 9, 1.6, 2.2, 0xf4f4f2, M.GLOSS, { r: .6 }); b.box(-7, 1.6, -1.8, 6, 3.4, 1.8, 0xffffff, M.GLOSS, { r: .15 }); b.box(-6.8, 2, -1.85, 5.8, 3, 1.85, 0x6a4a26, M.HEAD); b.box(-4, 3.4, -1.5, 4, 4.8, 1.5, 0xffffff, M.GLOSS, { r: .12 }); b.box(-3.8, 3.7, -1.55, 3.8, 4.4, 1.55, 0x6a4a26, M.HEAD); b.box(-9, .3, -2.22, 9, .6, 2.22, 0x2a5fa0, M.GLOSS); b.cyl(-2, 0, 4.8, 6.2, .5, .45, 0x2a5fa0, M.GLOSS, { seg: 12 }); },
};
function wheels(b, xf, xr, z, r) { for (const x of [xf, xr]) for (const s of [-1, 1]) { b.rod(x, r, s * (z - .2), x, r, s * (z + .01), r, 0x17181a, M.FABRIC, 14); b.rod(x, r, s * z, x, r, s * (z + .03), r * .62, 0xb9bec4, M.METAL, 10); } }
function lights(b, xf, xr, y, z) { for (const s of [-1, 1]) { b.box(xf - .06, y - .09, s * z - .17, xf + .015, y + .07, s * z + .17, 0xfff6e0, M.HEAD, { noShade: true }); b.box(xr - .015, y - .08, s * z - .18, xr + .06, y + .08, s * z + .18, 0xff2a1a, M.TAIL, { noShade: true }); } }
// a smooth electric-car shell: cross-sections swept along its length, glass above the beltline
function carBody(b, hi, prof, W, belt) { // prof: [x, height of the top] from tail to nose
  const a = b.s, n = hi ? 30 : 14, x0 = prof[0][0], x1 = prof[prof.length - 1][0], L = (x1 - x0) / 2, mid = (x0 + x1) / 2, K = 7;
  const top = x => { let i = 0; while (i < prof.length - 2 && x > prof[i + 1][0]) i++; const p = prof[Math.max(0, i - 1)], q = prof[i], r = prof[i + 1], s2 = prof[Math.min(prof.length - 1, i + 2)], t = (x - q[0]) / (r[0] - q[0]), m0 = (r[1] - p[1]) / (r[0] - p[0]) * (r[0] - q[0]), m1 = (s2[1] - q[1]) / (s2[0] - q[0]) * (r[0] - q[0]), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * q[1] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * r[1] + (t3 - t2) * m1; };
  const ring = x => { const T = top(x), u = Math.abs((x - mid) / L), w = W * (1 - .30 * Math.pow(u, 5)), g = Math.max(0, T - belt), lo = .24 + .10 * Math.pow(u, 8), sh = Math.min(belt, T - .02); return [[lo, w * .90], [lo + .16, w], [lo + (sh - lo) * .62, w * 1.01], [sh, w * .95], [sh + g * .5, w * (.95 - Math.min(.10, g * .16))], [sh + g * .88, w * (.95 - Math.min(.26, g * .42))], [T, w * (.95 - Math.min(.42, .12 + g * .5))], [T + .015, 0]]; };
  const R = []; for (let i = 0; i <= n; i++) R.push([x0 + (x1 - x0) * i / n, ring(x0 + (x1 - x0) * i / n)]);
  const P = (i, k, s) => [R[i][0], R[i][1][k][0], R[i][1][k][1] * s], sub = (p, q) => p.map((v, m) => v - q[m]), nor = (i, k, s) => { const A = sub(P(Math.min(n, i + 1), k, s), P(Math.max(0, i - 1), k, s)), B = sub(P(i, Math.min(K, k + 1), s), P(i, Math.max(0, k - 1), s)), N = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]], l = Math.hypot(...N) || 1, f = (N[2] * s < 0 || (k >= K - 1 && N[1] < 0)) ? -1 : 1; return k === K ? [0, 1, 0] : N.map(v => v / l * f); };
  for (const s of [1, -1]) for (let i = 0; i < n; i++) for (let k = 0; k < K; k++) {
    const h = (R[i][1][K][0] + R[i + 1][1][K][0]) / 2 - belt, side = k === 3 || k === 4, glass = h > .16 && (side || (k >= 5 && Math.abs(top(R[i + 1][0]) - top(R[i][0])) / (R[i + 1][0] - R[i][0]) > .19)), q = [];
    for (const [d, e] of [[0, 0], [1, 0], [1, 1], [0, 1]]) q.push(b.v(a, ...P(i + d, k + e, s), ...nor(i + d, k + e, s), glass ? 0x0d1218 : 0xffffff, glass ? M.GLOSS : M.CARPAINT, glass ? 0 : 1)); a.i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
  for (const [i, sx] of [[0, -1], [n, 1]]) { const c = b.v(a, R[i][0], .5, 0, sx, 0, 0, 0xffffff, M.CARPAINT, 1), l = []; for (const s of [1, -1]) for (let k = 0; k <= K; k++) l.push(b.v(a, ...P(i, s > 0 ? k : K - k, s), sx, 0, 0, 0xffffff, M.CARPAINT, 1)); for (let k = 0; k < l.length - 1; k++) a.i.push(c, l[k], l[k + 1]); }
  b.shade(x0 + .3, .2, -W * .9, x1 - .3, .8, W * .9); wheels(b, x1 - .82, x0 + .84, W + .02, .34);
  b.box(x0 + .3, .15, -W + .12, x1 - .3, .26, W - .12, 0x0c0d0e, 0, { noShade: true });
  b.box(x1 - .05, .60, -W * .66, x1 + .012, .64, W * .66, 0xf4f8ff, M.HEAD, { noShade: true }); b.box(x0 - .012, .70, -W * .66, x0 + .05, .735, W * .66, 0xff2a20, M.TAIL, { noShade: true }); // full-width light bars
}

// ---------- people ----------
// Facing +z. Each vertex belongs to one bone; the shader swings the bones.
// bones: 0 body, 1 head, 2/3 left thigh+shin, 4/5 right, 6/7 left arm, 8/9 right, 10 long hair, 11 skirt, 12 suitcase, 13 shopping bag
// tint slots: 1 top, 2 bottoms, 3 skin, 4 hair
function personMesh(hi) {
  const b = new Builder(), s = hi ? 9 : 5, W = 0xffffff;
  b.bone = 0; b.box(-.17, .86, -.1, .17, 1.05, .1, W, M.FABRIC, { r: .06, t: 2 }); b.box(-.2, 1.0, -.115, .2, 1.45, .11, W, M.FABRIC, { r: .085, t: 1 }); b.cyl(0, 0, 1.42, 1.53, .055, .05, W, 0, { seg: s, t: 3 });
  if (hi) { b.bone = 15; b.box(-.045, 1.24, .1, .045, 1.46, .118, 0xf6f3ec, M.FABRIC, { r: .01 }); }
  b.bone = 1; b.sph(0, 1.62, .005, .098, .125, .11, W, 0, { seg: hi ? 12 : 6, t: 3 }); b.sph(0, 1.652, -.014, .108, .112, .118, W, M.FABRIC, { seg: hi ? 12 : 6, cut: .02, t: 4 }); if (hi) { b.box(-.1, 1.56, -.115, .1, 1.7, -.02, W, M.FABRIC, { r: .05, t: 4 }); b.box(-.012, 1.6, .105, .012, 1.63, .125, 0xf0e0d8, 0, { t: 3 }); for (const x of [-.036, .036]) b.sph(x, 1.64, .1, .012, .013, .01, 0x221c1a, M.GLOSS, { seg: 5 }); }
  for (const [k, sd] of [[2, -1], [4, 1]]) {
    b.bone = k; b.cyl(sd * .092, 0, .48, .93, .058, .083, W, M.FABRIC, { seg: s, t: 2 }); b.sph(sd * .092, .5, 0, .06, .06, .06, W, M.FABRIC, { seg: s, t: 2 });
    b.bone = k + 1; b.cyl(sd * .092, 0, .08, .5, .042, .058, W, M.FABRIC, { seg: s, t: 2 }); b.box(sd * .092 - .045, 0, -.07, sd * .092 + .045, .085, .17, 0x2a2522, M.GLOSS, { r: .03 });
  }
  for (const [k, sd] of [[6, -1], [8, 1]]) {
    b.bone = k; b.cyl(sd * .235, 0, 1.1, 1.41, .04, .052, W, M.FABRIC, { seg: s, t: 1 }); b.sph(sd * .228, 1.4, 0, .058, .055, .056, W, M.FABRIC, { seg: s, t: 1 });
    b.bone = k + 1; b.cyl(sd * .235, 0, .88, 1.12, .031, .041, W, M.FABRIC, { seg: s, t: 1 }); b.sph(sd * .235, .85, .005, .036, .05, .034, W, 0, { seg: s, t: 3 });
    if (hi && sd > 0) { b.bone = 14; b.box(.2, .83, .03, .27, .96, .045, 0x15171a, M.GLOSS, { r: .006 }); b.box(.205, .84, .026, .265, .95, .03, 0xdfefff, M.NEON); }
  }
  b.bone = 10; b.box(-.105, 1.36, -.13, .105, 1.7, -.03, W, M.FABRIC, { r: .05, t: 4 }); b.bone = 11; b.cyl(0, 0, .52, .98, .25, .16, W, M.FABRIC, { seg: hi ? 14 : 7, t: 2 });
  b.bone = 12; b.box(.36, .1, -.2, .58, .68, .14, 0x2d5e73, M.GLOSS, { r: .04, t: 1 }); b.rod(.47, .68, -.03, .47, .98, -.03, .014, STEEL, M.METAL, 4);
  b.bone = 13; b.box(-.36, .42, -.12, -.24, .74, .12, 0xf4efe4, 0, { r: .01 }); b.box(-.365, .52, -.08, -.235, .64, .08, 0xd9573f, 0);
  b.bone = 0; for (let i = 3; i < b.s.c.length; i += 4) b.s.c[i] = 255; return b.finish();
}
function personTiny() {
  const b = new Builder(), W = 0xffffff; b.box(-.2, .86, -.11, .2, 1.46, .11, W, M.FABRIC, { t: 1 }); b.bone = 1; b.box(-.1, 1.5, -.1, .1, 1.75, .1, W, 0, { t: 3 }); b.box(-.11, 1.65, -.12, .11, 1.78, .1, W, 0, { t: 4 });
  for (const [k, sd] of [[2, -1], [4, 1]]) { b.bone = k; b.box(sd * .1 - .07, .48, -.07, sd * .1 + .07, .92, .07, W, 0, { t: 2 }); b.bone = k + 1; b.box(sd * .1 - .06, 0, -.06, sd * .1 + .06, .5, .08, W, 0, { t: 2 }); }
  for (const [k, sd] of [[6, -1], [8, 1]]) { b.bone = k; b.box(sd * .24 - .04, 1.1, -.05, sd * .24 + .04, 1.42, .05, W, 0, { t: 1 }); b.bone = k + 1; b.box(sd * .24 - .035, .82, -.04, sd * .24 + .035, 1.12, .04, W, 0, { t: 3 }); }
  b.bone = 0; for (let i = 3; i < b.s.c.length; i += 4) b.s.c[i] = 255; return b.finish();
}
function propMesh(name, hi) { const b = new Builder(); PROPS[name](b, hi); return b.finish(); }

if (typeof module !== 'undefined') module.exports = { roomMesh, personTiny, personMesh, propMesh, ROOMS, PROPS };

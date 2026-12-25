// Pack of archetype builders: water and waterside places. See js/gen/README.md.
// Waterfalls, dams, ghats and river banks, springs, beaches, islands, lighthouses and bridges. Every scene is a typical place of its
// kind and region, never a likeness: nothing here carries a name, a date or any writing, boards are blank and no flag of a state or a
// party flies. The only animals are birds. The sea is drawn only where the land data has a coast, a river only where the kind of
// place lies on one, and still water goes through g.pond and g.lake.
import { T, PI, TAU, Y, mix, dk, lt, grows } from './common.js';

const VIEW = 'The hills, plain or water beyond the site follow the real land around this place at coarse detail: one height every 600 metres.';
const SNOW = '#eef3f6', WOOD = '#7a5a3c', IRON = '#3a4043', FOAM = '#eef5f4';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };   // smooth step from a to b (a may be the larger)
// value noise, the same on every run: 0 to 1
const hash2 = (i, j, s) => { let h = (i * 374761393 + j * 668265263 + s * 974711) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, z, s = 0) => { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), w = fz * fz * (3 - 2 * fz); return lerp(lerp(hash2(i, j, s), hash2(i + 1, j, s), u), lerp(hash2(i, j + 1, s), hash2(i + 1, j + 1, s), u), w); };
const fbm = (x, z, s = 0) => vnoise(x, z, s) * .58 + vnoise(x * 2.3 + 7.1, z * 2.3 + 3.7, s) * .28 + vnoise(x * 5.1 + 1.3, z * 5.1 + 9.2, s) * .14;
// the engine shades the ground it draws from k.height a little lighter and darker in broad patches: ground laid beside it does the same
const gshade = (c, x, z) => { const v = .93 + .1 * Math.sin(x * .2) * Math.cos(z * .17), q = new T.Color(c); return q.setRGB(Math.min(1, q.r * v), Math.min(1, q.g * v), Math.min(1, q.b * v)); };

// ---- one collector = one kit call, whatever the number of pieces. Pieces are only drawn: add k.block() where they must stop the visitor. ----
let ICO = null;
function mk() {
  const P = [], N = [], C = [], I = [], col = new T.Color(); let v = 0;
  const put = (p, nx, ny, nz) => { P.push(p[0], p[1], p[2]); N.push(nx, ny, nz); C.push(col.r, col.g, col.b); return v++; };
  const fn = (a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2], x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
  const B = {
    get count() { return v; },
    // flat pieces: the corners in order, anticlockwise seen from the side that shows
    tri(a, b, c, colour) { col.set(colour); const n = fn(a, b, c); put(a, ...n); put(b, ...n); put(c, ...n); I.push(v - 3, v - 2, v - 1); return B; },
    quad(a, b, c, d, colour) { col.set(colour); const n = fn(a, b, d); put(a, ...n); put(b, ...n); put(c, ...n); put(d, ...n); I.push(v - 4, v - 3, v - 2, v - 4, v - 2, v - 1); return B; },
    poly(pts, colour) { col.set(colour); const n = fn(pts[0], pts[1], pts[pts.length - 1]), i0 = v; for (const q of pts) put(q, ...n); for (let i = 1; i < pts.length - 1; i++) I.push(i0, i0 + i, i0 + i + 1); return B; },
    // box: x, z centre, y base; ry turns it about its own upright axis
    box(x, y, z, w, h, d, c, ry = 0) {
      const cs = Math.cos(ry), sn = Math.sin(ry), q = (a, e, b) => [x + a * w * cs + b * d * sn, y + e * h, z - a * w * sn + b * d * cs];
      const p = [q(-.5, 0, .5), q(.5, 0, .5), q(.5, 0, -.5), q(-.5, 0, -.5), q(-.5, 1, .5), q(.5, 1, .5), q(.5, 1, -.5), q(-.5, 1, -.5)];
      return B.quad(p[0], p[1], p[5], p[4], c).quad(p[1], p[2], p[6], p[5], c).quad(p[2], p[3], p[7], p[6], c).quad(p[3], p[0], p[4], p[7], c).quad(p[4], p[5], p[6], p[7], c).quad(p[3], p[2], p[1], p[0], c);
    },
    // a bar of w (across) by h (up) between two points, for beams, rafters and planks at any slope
    bar(a, b, w, h, c) {
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1, hl = Math.hypot(dx, dz), sx = hl > 1e-6 ? dz / hl * w / 2 : w / 2, sz = hl > 1e-6 ? -dx / hl * w / 2 : 0, ux = -dy * dx / (L * (hl || 1)) * h, uy = hl / L * h, uz = -dy * dz / (L * (hl || 1)) * h;
      const e = hl > 1e-6 ? [ux, uy, uz] : [0, 0, h], c0 = (p, s, t) => [p[0] + s * sx + t * e[0], p[1] + t * e[1], p[2] + s * sz + t * e[2]];
      const p = [c0(a, -1, 0), c0(a, 1, 0), c0(a, 1, 1), c0(a, -1, 1), c0(b, -1, 0), c0(b, 1, 0), c0(b, 1, 1), c0(b, -1, 1)];
      return B.quad(p[1], p[0], p[3], p[2], c).quad(p[4], p[5], p[6], p[7], c).quad(p[0], p[4], p[7], p[3], c).quad(p[5], p[1], p[2], p[6], c).quad(p[3], p[7], p[6], p[2], c).quad(p[0], p[1], p[5], p[4], c);
    },
    // upright post with n sides: radius r at the foot, rt at the top
    post(x, y, z, r, h, c, rt = r, n = 8) { return B.rod([x, y, z], [x, y + h, z], r, c, n, rt, 1); },
    // a round rod between any two points: radius r at a, rt at b; cap closes the far end
    rod(a, b, r, c, n = 6, rt = r, cap = 0) {
      col.set(c); const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1, w = [dx / L, dy / L, dz / L];
      let u = Math.abs(w[1]) < .95 ? [w[2], 0, -w[0]] : [1, 0, 0]; const ul = Math.hypot(u[0], u[1], u[2]); u = [u[0] / ul, u[1] / ul, u[2] / ul]; const t = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]], i0 = v;
      for (let i = 0; i <= n; i++) { const an = i / n * TAU, cs = Math.cos(an), sn = Math.sin(an), nx = u[0] * cs + t[0] * sn, ny = u[1] * cs + t[1] * sn, nz = u[2] * cs + t[2] * sn; put([a[0] + nx * r, a[1] + ny * r, a[2] + nz * r], nx, ny, nz); put([b[0] + nx * rt, b[1] + ny * rt, b[2] + nz * rt], nx, ny, nz); }
      for (let i = 0; i < n; i++) { const q = i0 + i * 2; I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
      if (cap && rt > .02) { const j0 = v; for (let i = 0; i < n; i++) { const an = i / n * TAU, cs = Math.cos(an), sn = Math.sin(an); put([b[0] + (u[0] * cs + t[0] * sn) * rt, b[1] + (u[1] * cs + t[1] * sn) * rt, b[2] + (u[2] * cs + t[2] * sn) * rt], w[0], w[1], w[2]); } for (let i = 1; i < n - 1; i++) I.push(j0, j0 + i, j0 + i + 1); }
      return B;
    },
    // a round shape with smooth sides: prof = [[radius, height], ...] from the bottom up; a colour, or one colour for every band
    lathe(x, y, z, prof, c, n = 16, a0 = 0) {
      const m = prof.length, cols = Array.isArray(c) ? c : null;
      for (let i = 0; i < m - 1; i++) { col.set(cols ? cols[i % cols.length] : c); const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1, nr = dy / l, ny = -dr / l, i0 = v;
        for (let j = 0; j <= n; j++) { const a = a0 + j / n * TAU, cs = Math.cos(a), sn = Math.sin(a); put([x + cs * r0, y + y0, z - sn * r0], cs * nr, ny, -sn * nr); put([x + cs * r1, y + y1, z - sn * r1], cs * nr, ny, -sn * nr); }
        for (let j = 0; j < n; j++) { const q = i0 + j * 2; I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
      return B;
    },
    // a grid of nu by nv faces through fn(i, j) -> [x, y, z, colour]; flip turns the side that shows
    sheet(nu, nv, f, flip = false) {
      const i0 = v, at = (i, j) => i0 + j * (nu + 1) + i, t0 = I.length;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i, j); col.set(q[3]); P.push(q[0], q[1], q[2]); N.push(0, 0, 0); C.push(col.r, col.g, col.b); v++; }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); }
      for (let t = t0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, n = fn([P[a], P[a + 1], P[a + 2]], [P[b], P[b + 1], P[b + 2]], [P[c], P[c + 1], P[c + 2]]); for (const q of [a, b, c]) { N[q] += n[0]; N[q + 1] += n[1]; N[q + 2] += n[2]; } }
      for (let q = i0 * 3; q < v * 3; q += 3) { const l = Math.hypot(N[q], N[q + 1], N[q + 2]) || 1; N[q] /= l; N[q + 1] /= l; N[q + 2] /= l; }
      return B;
    },
    // a boulder: x, z centre, y centre; s turns and shapes it; top is the colour of faces that look up (snow, moss), if any
    rock(x, y, z, sx, sy, sz, c, s = 0, top = null) {
      ICO ||= new T.IcosahedronGeometry(1, 1).attributes.position.array; const A = ICO, cs = Math.cos(s * 1.7), sn = Math.sin(s * 1.7), q = [];
      for (let i = 0; i < A.length; i += 3) { const a = A[i], b = A[i + 1], d = A[i + 2], n = 1 + .2 * Math.sin(a * 3.1 + s) * Math.cos(d * 2.7 + s) + .1 * Math.sin(b * 7 + s + a * 5), e = a * n * sx, f = d * n * sz; q.push([x + e * cs + f * sn, y + b * n * sy, z - e * sn + f * cs]); }
      for (let i = 0; i < q.length; i += 3) { const n = fn(q[i], q[i + 1], q[i + 2]); col.set(top && n[1] > .55 ? top : c); put(q[i], ...n); put(q[i + 1], ...n); put(q[i + 2], ...n); I.push(v - 3, v - 2, v - 1); }
      return B;
    },
    add(k, m = 'smooth') { if (!v) return k; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return k.add(g, 0, 0, 0, 1, 1, 1, '#ffffff', m); }
  };
  return B;
}

// ---- the furniture every scene here shares, drawn into a handful of collectors: smooth, masonry, rock, glowing, ground, paving and
// two-sided pieces. Everything takes its own height y, so it also stands on raised ground. flush() makes the kit calls. ----
function tools(k, g) {
  const B = mk(), W = mk(), Rk = mk(), Gl = mk(), Gd = mk(), Pv = mk(), Tw = mk(), inst = {}, K = [], WAY = [];
  const keep = (x, z, r) => { K.push([x, z, r]); g.keep(x, z, r); };
  const dir = ry => [Math.sin(ry), Math.cos(ry)];   // where a piece's own +z points after a turn of ry
  const blockR = (x, z, w, d, ry, y0, y1) => { const q = Math.abs(Math.sin(ry)); q < .05 ? k.block(x, z, w, d, y0, y1) : q > .95 ? k.block(x, z, d, w, y0, y1) : k.block(x, z, Math.max(w, d) * .78, Math.max(w, d) * .78, y0, y1); };
  const U = {
    B, W, Rk, Gl, Gd, Pv, Tw,
    // nothing is sown within r of (x, z); a way is a path the plants keep off: [[x, z], ...], w wide
    keep(x, z, r) { keep(x, z, r); return U; },
    way(pts, w) { for (let i = 0; i < pts.length - 1; i++) WAY.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w / 2]); return U; },
    clear(x, z, pad = 0) { for (const c of K) if (Math.hypot(x - c[0], z - c[1]) < c[2] + pad) return false; for (const [x1, z1, x2, z2, hw] of WAY) { const dx = x2 - x1, dz = z2 - z1, t = clamp(((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(x - x1 - dx * t, z - z1 - dz * t) < hw + pad) return false; } return true; },
    // Plants set out by hand, for ground the shared planter keeps clear (the inside of a lake's disc, an island out in the water): up to
    // n of the kinds that grow here, at spots pick() offers and ok(x, z, kind, pad) accepts, standing at the height y(x, z).
    sow(n, kinds, pick, y, ok, sc = 1) {
      kinds = [].concat(kinds).filter(q => grows(q, g.set)); let m = 0; if (!kinds.length) return 0;
      for (let i = 0; i < n * 4 && m < n; i++) { const [x, z] = pick(), kind = kinds[Math.floor(g.r() * kinds.length)], s = sc * (.75 + g.r() * .55), a = g.r() * 6.28, pad = PADK[kind] ?? 1; if (!U.clear(x, z, pad) || (ok && !ok(x, z, kind, pad))) continue; U.inst(kind, x, y(x, z), z, s * (g.set.flora === 'scrub' && kind === 'bush' ? .5 : 1), a); if (TALLK[kind]) K.push([x, z, pad * .8]); m++; }
      return m;
    },
    // an instanced model (boat, bird, plant set out by hand): one kit call for each kind when the scene is flushed
    inst(kind, x, y, z, s = 1, a = 0) { (inst[kind] ||= []).push([x, y, z, s, a]); return U; },
    lamp(x, y, z, h = 4.2, light = 0) { B.post(x, y, z, .16, .34, '#2f3437', .1).post(x, y + .34, z, .06, h - .34, IRON, .05).box(x, y + h, z, .3, .06, .3, '#2f3437'); Gl.rock(x, y + h + .22, z, .13, .17, .13, '#ffcf6b', 1); k.block(x, z, .3, .3, y, y + h); if (light && k.lights.length < 4) k.light(x, y + h, z, '#ffc27a', 26, 16); keep(x, z, .6); return U; },
    bench(x, y, z, ry = 0, c = WOOD) { const [ax, az] = dir(ry), lg = dk(c, .3); B.box(x, y + .4, z, 1.8, .07, .46, c, ry).box(x - ax * .21, y + .5, z - az * .21, 1.8, .42, .06, c, ry); for (const s of [-1, 1]) B.box(x + az * s * .75, y, z - ax * s * .75, .08, .4, .42, lg, ry); blockR(x, z, 1.8, .5, ry, y, y + .9); keep(x, z, 1.4); return U; },
    // a notice board with nothing written on it
    board(x, y, z, ry = 0, c = '#5b4a3a') { const [ax, az] = dir(ry); for (const s of [-1, 1]) B.box(x + az * s * .8, y, z - ax * s * .8, .1, 2.1, .1, c, ry); B.box(x, y + .95, z, 1.9, 1.05, .07, dk(c, .1), ry).box(x + ax * .045, y + 1.02, z + az * .045, 1.7, .9, .03, '#e7dfcc', ry).box(x, y + 2.1, z, 2.2, .07, .5, c, ry); blockR(x, z, 1.9, .3, ry, y, y + 2.1); keep(x, z, 1.6); return U; },
    // a post-and-rail fence through the points [[x, z], ...] at height y (a number, or a function of x and z); it stops the visitor
    rail(pts, y = 0, h = 1.05, c = WOOD, o = {}) {
      const yy = typeof y === 'function' ? y : () => y, r = o.r || .05;
      for (let i = 0; i < pts.length - 1; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[i + 1], L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / (o.gap || 1.9)));
        for (let j = i ? 1 : 0; j <= n; j++) { const x = lerp(x1, x2, j / n), z = lerp(z1, z2, j / n); B.post(x, yy(x, z) - .05, z, r * 1.3, h + .1, c, r * 1.1, 6); }
        for (let j = 0; j < n; j++) { const xa = lerp(x1, x2, j / n), za = lerp(z1, z2, j / n), xb = lerp(x1, x2, (j + 1) / n), zb = lerp(z1, z2, (j + 1) / n), ya = yy(xa, za), yb = yy(xb, zb); for (const f of o.bars || [.52, .97]) B.rod([xa, ya + h * f, za], [xb, yb + h * f, zb], r * .8, c, 5); }
        if (o.block !== false) { const ya = Math.min(yy(x1, z1), yy(x2, z2)), yb = Math.max(yy(x1, z1), yy(x2, z2)); if (Math.abs(x2 - x1) < .05 || Math.abs(z2 - z1) < .05) k.block((x1 + x2) / 2, (z1 + z2) / 2, Math.abs(x2 - x1) + .24, Math.abs(z2 - z1) + .24, ya - .3, yb + h + .3); else for (let j = 0, m = Math.ceil(L / .55); j <= m; j++) k.block(lerp(x1, x2, j / m), lerp(z1, z2, j / m), .62, .62, ya - .3, yb + h + .3); } }
      return U;
    },
    // a thatched or tiled hut that nobody enters: w along its own x, d along its own z, the open or door side on its +z
    hut(x, y, z, w, d, h, ry = 0, o = {}) {
      const [ax, az] = dir(ry), wall = o.wall || '#cdb48a', roof = o.roof || '#a8894f', pt = (a, e, b) => [x + a * az + b * ax, y + e, z - a * ax + b * az], rise = o.rise ?? Math.min(w, d) * .42, ov = o.over ?? .55;
      if (o.open) { for (const a of [-1, 1]) for (const b of [-1, 1]) { const q = pt(a * (w / 2 - .12), 0, b * (d / 2 - .12)); B.post(q[0], y, q[2], .09, h, o.post || '#6a4d34', .08, 6); } const q = pt(0, 0, -d / 2 + .2); B.box(q[0], y, q[2], w - .3, h * .62, .1, wall, ry); if (o.counter) { const e = pt(0, 0, d / 2 - .35); B.box(e[0], y, e[2], w - .5, .95, .6, o.counter, ry); } }
      else { B.box(x, y, z, w, h, d, wall, ry); const q = pt(0, .05, d / 2 + .03); B.box(q[0], y + .05, q[2], 1, Math.min(2, h - .3), .08, dk(wall, .55), ry); for (const a of [-1, 1]) { const e = pt(a * w * .3, 0, d / 2 + .03); B.box(e[0], y + 1.1, e[2], .7, .7, .07, '#3b4a50', ry); } }
      const e = h + rise, A0 = pt(-w / 2 - ov, h - .12, d / 2 + ov), A1 = pt(w / 2 + ov, h - .12, d / 2 + ov), A2 = pt(w / 2 + ov, h - .12, -d / 2 - ov), A3 = pt(-w / 2 - ov, h - .12, -d / 2 - ov);
      if (o.gable) { const r0 = pt(-w / 2 - ov, e, 0), r1 = pt(w / 2 + ov, e, 0); Tw.quad(A0, A1, r1, r0, roof).quad(A2, A3, r0, r1, dk(roof, .08)); Tw.tri(pt(-w / 2, h, d / 2), pt(-w / 2, h, -d / 2), pt(-w / 2, e - .1, 0), wall).tri(pt(w / 2, h, -d / 2), pt(w / 2, h, d / 2), pt(w / 2, e - .1, 0), wall); }
      else { const rl = Math.max(0, (w - d) / 2), r0 = pt(-rl, e, 0), r1 = pt(rl, e, 0); Tw.quad(A0, A1, r1, r0, roof).quad(A2, A3, r0, r1, dk(roof, .08)).tri(A1, A2, r1, dk(roof, .04)).tri(A3, A0, r0, dk(roof, .04)); }
      blockR(x, z, w, d, ry, y, y + h); keep(x, z, Math.hypot(w, d) / 2 + .8); return U;
    },
    // a vendor's stall: a counter under a sloping awning, with heaps of goods but no sign
    stall(x, y, z, ry = 0, c = '#d8442f') {
      const [ax, az] = dir(ry), pt = (a, e, b) => [x + a * az + b * ax, y + e, z - a * ax + b * az], G = ['#e8892a', '#4f9140', '#d8a52e', '#c7276b', '#f4efe4'];
      B.box(x, y, z, 2.8, .92, 1.2, '#9b7450', ry); for (const a of [-1, 1]) for (const b of [-1, 1]) { const q = pt(a * 1.42, 0, b * 1.05); B.post(q[0], y, q[2], .045, b > 0 ? 2.25 : 2.75, '#6a4d34', .04, 5); }
      Tw.quad(pt(-1.7, 2.2, 1.45), pt(1.7, 2.2, 1.45), pt(1.7, 2.78, -1.25), pt(-1.7, 2.78, -1.25), c);
      for (let i = 0; i < 6; i++) { const q = pt(-1.05 + (i % 3) * 1.05, .92, -.25 + Math.floor(i / 3) * .5); B.rock(q[0], q[1] + .08, q[2], .3, .16, .22, G[Math.abs(i + Math.round(x * 3)) % 5], i + 1); }
      blockR(x, z, 2.9, 2.3, ry, y, y + 2.2); keep(x, z, 2.6); return U;
    },
    // a sunshade on a pole
    parasol(x, y, z, r = 1.6, c = '#e9e2d0', h = 2.3) { B.post(x, y, z, .035, h, '#d9d0bd', .03, 5); const n = 10; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; Tw.tri([x + Math.cos(a) * r, y + h - .42, z + Math.sin(a) * r], [x, y + h + .1, z], [x + Math.cos(b) * r, y + h - .42, z + Math.sin(b) * r], i % 2 ? c : lt(c, .25)); } keep(x, z, 1); return U; },
    // an open wooden boat of length L drawn up on the ground or lying at a mooring: (x, z) its middle, y the height of its keel line.
    // roll heels it over; c1 is the hull below the top strake of colour c2. No name, no number.
    hull(x, y, z, L = 6, Wd = 1.5, ry = 0, c1 = '#7b4a2b', c2 = '#2f6f8c', o = {}) {
      const [ax, az] = dir(ry), n = 9, roll = o.roll || 0, cr = Math.cos(roll), sr = Math.sin(roll), D = o.depth || Wd * .42, S = [];
      for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, wv = Wd / 2 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.4)), .62) + .02, sh = D * (1 + .55 * t * t * (o.rise ?? 1)), kl = D * .34 * t * t * t * t, row = [];
        for (const [a, e] of [[-1, sh], [-.82, sh * .52 + kl * .5], [0, kl], [.82, sh * .52 + kl * .5], [1, sh]]) { const lx = a * wv, ly = e, rx = lx * cr - ly * sr, ryy = lx * sr + ly * cr; row.push([x + rx * az + t * L / 2 * ax, y + ryy, z - rx * ax + t * L / 2 * az]); } S.push(row); }
      for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) Tw.quad(S[i][j], S[i + 1][j], S[i + 1][j + 1], S[i][j + 1], j === 0 || j === 3 ? c2 : c1);
      for (const t of o.seats || [-.45, 0, .45]) { const i = Math.round((t + 1) / 2 * n), a = S[i][0], b = S[i][4]; B.bar([lerp(a[0], b[0], .06), lerp(a[1], b[1], .5) - D * .25, lerp(a[2], b[2], .06)], [lerp(a[0], b[0], .94), lerp(a[1], b[1], .5) - D * .25, lerp(a[2], b[2], .94)], .26, .05, '#c99a5c'); }
      if (o.block !== false) blockR(x, z, Wd + .3, L * .9, ry, y - .3, y + D + .4); keep(x, z, L / 2 + .4); return U;
    },
    flush() { B.add(k, 'smooth'); W.add(k, 'wall'); Rk.add(k, 'rock'); Gl.add(k, 'glow'); Gd.add(k, 'ground'); Pv.add(k, 'pave'); Tw.add(k, 'two'); for (const kind in inst) k.scatter(kind, inst[kind]); return U; }
  };
  return U;
}
const PADK = { tree: 2.4, dry: 2, pine: 2, cypress: 1.1, palm: 1, mangrove: 2, bush: .9, grass: .4, flower: .35 }, TALLK = { tree: 1, dry: 1, pine: 1, cypress: 1, palm: 1, mangrove: 1 };
// would a plant at (x, z) stand in the way of one of the views? poses: [[x, z, lookX, lookY, lookZ], ...]
const inView = (poses, x, z, tall, pad = 1) => poses.some(([vx, vz, lx, , lz]) => { const dx = x - vx, dz = z - vz; if (Math.hypot(dx, dz) < 3 + pad) return true; if (!tall) return false; const l = Math.hypot(lx - vx, lz - vz) || 1, f = (dx * (lx - vx) + dz * (lz - vz)) / l; return f > 0 && f < Math.min(l + 4, 46) && Math.abs(dx * (lz - vz) - dz * (lx - vx)) / l < 2 + pad * .5 + f * .1; });
// invisible obstacles along a line of points, for cliffs and banks nobody should climb
const chain = (k, pts, w = 1.8, y0 = -9, y1 = 60) => { for (let i = 0; i < pts.length - 1; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / (w * .6))); for (let j = 0; j <= n; j++) k.block(lerp(x1, x2, j / n), lerp(z1, z2, j / n), w, w, y0, y1); } };
// distance from (x, z) to a line through the points [[x, z], ...]
const toLine = (x, z, A) => { let m = 1e9; for (let i = 0; i < A.length - 1; i++) { const x1 = A[i][0], z1 = A[i][1], dx = A[i + 1][0] - x1, dz = A[i + 1][1] - z1, t = clamp(((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - x1 - dx * t, z - z1 - dz * t); if (d < m) m = d; } return m; };
// a flight of drawn steps with a sloping floor under the feet, from height ya at za to yb at zb along z at x (alongX: along x at z = x), w wide
function flight(U, k, x, za, zb, w, ya, yb, c, alongX = false) {
  const n = Math.max(2, Math.round(Math.abs(yb - ya) / .17)), lo = Math.min(ya, yb), len = Math.abs(zb - za) / n + .02;
  for (let i = 0; i < n; i++) { const zm = lerp(za, zb, (i + .5) / n), yt = lerp(ya, yb, ya < yb ? (i + 1) / n : i / n); alongX ? U.W.box(zm, lo - .6, x, len, yt - lo + .6, w, c) : U.W.box(x, lo - .6, zm, w, yt - lo + .6, len, c); }
  const z0 = Math.min(za, zb), z1 = Math.max(za, zb), y0 = (za < zb ? ya : yb) + .06, y1 = (za < zb ? yb : ya) + .06;
  alongX ? k.floor((z0 + z1) / 2, x, z1 - z0, w, y0, y1, 'x') : k.floor(x, (z0 + z1) / 2, w, z1 - z0, y0, y1, 'z');
}
// rows of a rock face from a profile [[height, distance out], ...] given from the foot up, with every corner of the profile on a row
function rows(pts, nv) {
  const m = pts.length - 1, len = []; let tot = 0; for (let i = 0; i < m; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) + .01; len.push(l); tot += l; }
  const cnt = len.map(l => Math.max(1, Math.round(l / tot * nv))); let sum = cnt.reduce((a, b) => a + b, 0);
  while (sum > nv) { cnt[cnt.indexOf(Math.max(...cnt))]--; sum--; } while (sum < nv) { let b = 0; for (let j = 1; j < m; j++) if (len[j] / cnt[j] > len[b] / cnt[b]) b = j; cnt[b]++; sum++; }
  const out = []; for (let i = 0; i < m; i++) for (let j = 0; j < cnt[i]; j++) out.push([lerp(pts[i][0], pts[i + 1][0], j / cnt[i]), lerp(pts[i][1], pts[i + 1][1], j / cnt[i])]); out.push(pts[m]); return out;
}
// a strip of ground or paving draped over uneven land: through the points [[x, z], ...], w wide, lifted dy above the height h(x, z)
function drape(C, pts, w, h, c, dy = .08) {
  for (let i = 0; i < pts.length - 1; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[i + 1], L = Math.hypot(x2 - x1, z2 - z1); if (L < .01) continue; const n = Math.max(1, Math.ceil(L / 1.1)), px = (z2 - z1) / L * w / 2, pz = -(x2 - x1) / L * w / 2;
    C.sheet(n, 2, (a, b) => { const x = lerp(x1, x2, a / n) + (b - 1) * px, z = lerp(z1, z2, a / n) + (b - 1) * pz; return [x, h(x, z) + dy, z, c]; }); }
}

export const ARCH = {};

// ---------------------------------------------------------------------------------------------------------------------------------
// WATERFALL. The height and the width of the fall come from the real relief round the site. The cliff is a face of rock drawn in
// front of the rising ground (the ground itself rises a few metres behind it, under a cap, so the engine's coarse far land never
// shows through the face). The pool and the stream that leaves it are one sheet of still water, g.lake, which shows wherever the
// ground dips below it. o.label names the scene when another archetype borrows it.
function fallScene(k, p, g, o = {}) {
  const st = g.style, set = g.set, U = tools(k, g), { B, W, Rk, Gd, Pv } = U, sd = g.chance(.5) ? 1 : -1, s0 = g.ri(1, 9000), Q = Array.from({ length: 10 }, () => g.r() * TAU);
  const gentle = set.relief < 55 || set.slope < .028, r1 = g.r(), r2 = g.r(), r3 = g.r(), tiers = gentle ? (r1 < .45 ? 3 : 2) : 1, twin = !gentle && r1 < .24;
  const H = gentle ? 4.4 + r2 * 1.8 + g.size * 1.6 : clamp(9 + Math.sqrt(set.relief) * .75 + g.size * 8 + (r2 - .5) * 4, 10, 34), Wf = gentle ? 13 + r3 * 7 + g.size * 7 : (3.2 + r3 * 2.6 + g.size * 4.5) * (twin ? .7 : 1);
  const rp = gentle ? 8.5 + g.size * 2.5 : clamp(5.5 + H * .2 + g.size * 2, 6.5, 12.5), fx = sd * 1.5, pz = -rp - 2, CX = twin ? [fx - Wf / 2 - .9, fx + Wf / 2 + .9] : [fx], hz = twin ? Wf + .9 : Wf / 2, ex = Math.max(1, (hz + 2.5) / rp), rx = rp * ex;
  const dep = (tiers - 1) * 4.6, Zf = pz - rp * .78, Z0 = Zf - dep - 3.55, T = 2.2 + g.size * .8, xs = -sd * 4.5, z0 = 20.5 + H * .25, R = clamp(z0 + 30, 64, 84), Bw = gentle ? 9 : 13 + H * .25;
  const rockC = set.rock, wetC = '#343a3b', grassC = g.white(set.ground), topC = g.snow ? SNOW : set.wet || set.flora === 'lush' ? '#5f7d43' : null, pc = mix(st.pave, '#a8946f', .55);
  // the land: zt the bank of the terrace the visitor arrives on, zc the line of the cliff top, Hc its height, D how far behind the face the ground itself rises
  const zt = x => 11.5 + 1.8 * Math.sin(x * .06 + Q[0]);
  const zc = x => { const a = Math.abs(x - fx); return Z0 + Bw * Math.pow(sst(hz + 2.5, 46, a), 1.35) + (Math.sin(x * .11 + Q[1]) * .55 + Math.sin(x * .23 + Q[2]) * .3 + Math.sin(x * .47 + Q[3]) * .15) * 2.6 * sst(hz + 1.5, hz + 12, a); };
  const notch = x => { let m = 0; for (const c of CX) m = Math.max(m, 1 - sst(Wf * .42, Wf * .5 + .5, Math.abs(x - c))); return m; };
  const Hc = x => H * (1 - sst(gentle ? 30 : 46, gentle ? 62 : 72, Math.abs(x))) * (1 + (Math.sin(x * .09 + Q[4]) * .6 + Math.sin(x * .21 + Q[5]) * .4) * .17 * sst(hz + 2, hz + 12, Math.abs(x - fx))) - .5 * notch(x);
  const D = x => 10 + 4 * sst(28, 58, Math.abs(x)), wfall = x => 1 - sst(hz + .5, hz + 3.5, Math.abs(x - fx));
  const A = [[fx + sd * rx * .5, pz + rp * .55], [sd * (rx + 8.5), 1], [sd * (rx + 8.5), 7.5], [sd * (rx + 6), 23], [sd * (rx + 13), 41], [sd * (rx + 9), 63], [sd * (rx + 16), 112]];   // the stream
  const Kx = sd * (rx + 21), Kz = Math.max(pz + rp * .4, zc(Kx) + 12);   // the knoll of the lookout
  const low = (x, z) => {   // the valley floor: the terrace, the knoll, the bed of the stream and the basin of the pool
    let y = .07 + .1 * (1 + Math.sin(x * .071 + Q[6]) * Math.cos(z * .063 + Q[7]));
    const zb = zt(x); if (z > zb - 3.2) y += T * Math.min(1, (z - zb + 3.2) / 6.4);
    const dK = Math.hypot(x - Kx, z - Kz); if (dK < 13) y += 2.1 * (1 - sst(3, 13, dK));
    if (x * sd > 1 && z > pz) { const v = -.95 + Math.max(0, toLine(x, z, A) - 1.15) * .7; if (v < y) y = v; }
    const dx = (x - fx) / ex, dz = z - pz, dp = Math.hypot(dx, dz); if (dp < rp * 1.3) { const a = Math.atan2(dz, dx), rr = rp * (1 + .1 * Math.sin(2 * a + Q[8]) + .06 * Math.sin(3 * a + Q[9])); y = lerp(-1.75, y, sst(rr * .62, rr * 1.04, dp)); }
    return y;
  };
  const capY = (x, z) => { const hc = Hc(x); return hc + Math.max(0, zc(x) - D(x) - z - 4) * .08 * Math.min(1, Math.max(0, hc) / 3); };
  const height = (x, z) => { const b = zc(x) - D(x) - z, l = low(x, z); if (b <= 0) return l; const hc = Hc(x); return lerp(l, Math.max(hc, l), sst(0, 5, b)) + Math.max(0, b - 4) * .08 * Math.min(1, Math.max(0, hc) / 3); };
  k.height = height; g.lake(0, 0, R, { shore: 0 });

  // ---- the rock face: an ordinary cliff of ledges, and under the falling water the smooth slab the sheet of the engine lies on ----
  const fp = [[-2.4, dep + 3.4], [0, dep + 3.1]]; for (let i = tiers - 1; i >= 1; i--) fp.push([(H - .5) * (1 - i / tiers), i * 4.6 - .05], [(H - .5) * (1 - i / tiers), (i - 1) * 4.6 + 3.1]); fp.push([H - .5, 0]);
  const XR = 76, nu = 122, nv = 12, FP = rows(fp, nv), footZ = x => zc(x) + lerp(1.2 + Math.max(0, Hc(x)) * .05, dep + 3.1, wfall(x));
  Rk.sheet(nu, nv, (i, j) => {
    const x = -XR + i / nu * 2 * XR, a = Math.abs(x - fx), hc = Math.max(0, Hc(x)), w = wfall(x), t = j / nv, yo = lerp(-2.4, hc, Math.pow(t, .92)), up = clamp(yo / Math.max(hc, .5), 0, 1), amp = Math.min(1, hc / 6) * (j > 0 && j < nv ? 1 : 0);
    let zo = (1.2 + hc * .05) * Math.pow(1 - up, 1.15) + (j ? 0 : .3) + ((j % 2 ? -.4 : .4) + (fbm(x * .17, yo * .2, s0 + 7) - .5) * 2.4 + (hash2(Math.floor(x / 3.4 + Q[1]), j >> 1, s0) - .5) * .9) * amp;
    if (twin && j > 0 && j < nv) zo += 0; const y = lerp(yo, FP[j][0] * hc / (H - .5), w), z = zc(x) + lerp(zo, FP[j][1] + (twin ? .8 * (1 - sst(.2, 1.3, a)) * (j > 1 && j < nv ? 1 : 0) : 0), w);
    let col = mix(rockC, dk(rockC, .24), .1 + .55 * hash2(j >> 1, Math.floor(x / 9 + Q[2] + j * .7), s0 + 3) + .25 * fbm(x * .08, yo * .3, s0 + 1)); col = mix(col, wetC, .62 * (1 - sst(hz + .5, hz + 9, a)));
    if (!set.dry && !set.high) col = mix(col, '#5d7a3e', (set.wet ? .55 : .3) * fbm(x * .21, y * .12, s0 + 5) * sst(.15, 1, t)); if (g.snow) col = mix(col, SNOW, .12 + .3 * t);
    return [x, y, z, col];
  });
  // the cap: the top of the cliff from its lip back to where the ground has risen to meet it
  Gd.sheet(nu, 6, (i, j) => {
    const x = -XR + i / nu * 2 * XR, d = D(x), z = zc(x) - [0, .3, .6, 1, 1.4, 1.75, 2][j] * d, hc = Math.max(0, Hc(x)); let y = j ? capY(x, z) + .22 : hc; if (j === 6) y = height(x, z) - .35; if (hc < .3) y = Math.min(y, low(x, zc(x) + 3) - .2);
    return [x, y, z, j ? gshade(grassC, x, z) : mix(rockC, grassC, .35)];
  });
  for (const c of CX) B.sheet(2, 5, (i, j) => { const z = zc(c) - j * (D(c) + 12) / 5, x = c + (i - 1) * Wf * .46 * (1 - j * .05) + Math.sin(j * 1.3 + Q[3]) * j * .25; return [x, capY(c, z) + .33, z, j ? mix('#4f8f96', '#2e6a72', j / 5) : FOAM]; });   // the river arriving on top
  chain(k, Array.from({ length: Math.ceil((2 * R + 12) / 1.2) + 1 }, (_, i) => { const x = -R - 6 + i * 1.2; return [x, footZ(x) - .9]; }), 2.2);
  // the falling water: the lowest fall is the moving sheet of the engine (it brings the spray), the upper steps of a cascade are drawn still
  (k.falls ||= []); for (const c of CX) for (let i = 0; i < tiers; i++) {
    const yt = i ? (H - .5) * (1 - i / tiers) + .12 : H - .28, yb = i === tiers - 1 ? -.3 : (H - .5) * (1 - (i + 1) / tiers) + .04, zl = Z0 + .3 + i * 4.6;
    if (i === tiers - 1) { k.falls.push([c, yt, yb, zl + .05 - 4.6, Wf / 1.3, 0]); continue; }
    B.sheet(10, 3, (a, b) => [c + (a / 10 - .5) * Wf * (1 + b * .03), lerp(yt, yb, b / 3), zl + b / 3 * 3.2, mix('#86b9c2', '#f6fbfb', clamp(.3 + .7 * hash2(a, b, s0) + b * .08, 0, 1))], true);
    B.quad([c - Wf * .53, yb + .03, zl + 4.75], [c + Wf * .53, yb + .03, zl + 4.75], [c + Wf * .53, yb + .03, zl + 3.1], [c - Wf * .53, yb + .03, zl + 3.1], '#7fb3bd');
  }

  // ---- the arrival terrace, the steps down, the platform by the pool, the footbridge and the lookout ----
  const zs = zt(xs), ya = low(xs, zs + 3.4), yb = low(xs, zs - 3.4), Px = fx - sd * (rx * .5 + .5), Pz = -.2 * rp - 1.4, Py = low(Px, Pz + 2.6) + .5, Bx = sd * (rx + 8.5), Bz = 4.25, Ky = low(Kx, Kz);
  flight(U, k, xs, zs + 3.4, zs - 3.4, 2.6, ya + .04, yb + .04, st.stone); U.rail([[xs - sd * 1.45, zs + 3.4], [xs - sd * 1.45, zs - 3.4]], (x, z) => lerp(ya, yb, (zs + 3.4 - z) / 6.8) + .1, .95, IRON, { r: .035 });
  const P1 = [[xs, z0 + 9], [xs, zs + 3.4]], P2 = [[xs, zs - 3.4], [xs, 4.6], [Px, Pz + 3.4]], P3 = [[xs, 4.6], [Bx - sd * 5.3, Bz]], P4 = [[Bx + sd * 5.3, Bz], [Kx - sd * 6, Kz + 6], [Kx, Kz]];
  for (const P of [P1, P2, P3, P4]) { drape(Pv, P, 2.4, low, pc, .06); U.way(P, 2.4); }
  U.rail(Array.from({ length: 5 }, (_, i) => { const x = xs + sd * (1.6 + i * 2.6); return [x, zt(x) + 3.7]; }), low, 1, WOOD); U.rail([[xs - sd * 1.6, zs + 3.7], [xs - sd * 6, zt(xs - sd * 6) + 3.7]], low, 1, WOOD);
  U.bench(xs + sd * 7.5, low(xs + sd * 7.5, zs + 6), zt(xs + sd * 7.5) + 5.9, PI).board(xs - sd * 3.3, low(xs - sd * 3.3, z0 - 3), z0 - 3, sd * PI / 2);
  if (g.size > .2) U.lamp(xs - sd * 2.4, low(xs - sd * 2.4, zs + 5), zs + 5).lamp(xs - sd * 2.2, low(xs - sd * 2.2, 5.4), 5.4);
  if (g.size > .3) U.stall(xs - sd * 6.2, low(xs - sd * 6.2, zs + 10), zs + 10, sd * PI / 2, st.accent).bench(xs - sd * 4.6, low(xs - sd * 4.6, zs + 14), zs + 14, sd * PI / 2);
  if (g.size > .55) U.hut(xs - sd * 9, low(xs - sd * 9, z0 + 3) - .1, z0 + 3, 4.4, 3.4, 2.5, sd * PI / 2, { wall: st.plaster, roof: st.roof });
  if (g.size > .75) U.hut(xs + sd * 10, low(xs + sd * 10, z0 - 1) - .05, z0 - 1, 4.6, 3.6, 2.4, -sd * PI / 2, { open: 1, wall: st.plaster, roof: st.roof, post: st.trim }).stall(xs - sd * 6.2, low(xs - sd * 6.2, zs + 15.5), zs + 15.5, sd * PI / 2, '#2f6f8c');
  // the platform: masonry standing out into the pool, railed on the three sides of the water
  W.box(Px, -2, Pz, 7, Py + 1.84, 5, st.stone).box(Px, Py - .16, Pz, 7.3, .16, 5.3, lt(st.stone, .14)).box(Px, low(Px, Pz + 3) - .3, Pz + 2.85, 3.2, Py - low(Px, Pz + 3) + .04, .7, st.stone); k.floor(Px, Pz, 7, 5, Py); U.keep(Px, Pz, 5.2);
  U.rail([[Px - 1.9, Pz + 2.35], [Px - 3.35, Pz + 2.35], [Px - 3.35, Pz - 2.35], [Px + 3.35, Pz - 2.35], [Px + 3.35, Pz + 2.35], [Px + 1.9, Pz + 2.35]], Py, 1.05, IRON, { r: .04, bars: [.3, .62, .98] }).bench(Px - sd * 2.2, Py, Pz + 1.5, PI);
  // the footbridge: a low timber arch on two stone abutments
  const by = [0, 1, 2, 3, 4].map(i => lerp(low(Bx - 5.1, Bz), low(Bx + 5.1, Bz), i / 4) + .3 + .55 * (1 - (i / 2 - 1) ** 2)), deck = x => { const u = clamp((x - Bx + 4.7) / 9.4, 0, .9999) * 4, i = Math.floor(u); return lerp(by[i], by[i + 1], u - i); };
  for (let i = 0; i < 4; i++) { const xa = Bx - 4.7 + i * 2.35, xb = xa + 2.35; k.floor((xa + xb) / 2, Bz, 2.35, 2.2, by[i], by[i + 1], 'x'); B.bar([xa, by[i] - .12, Bz], [xb, by[i + 1] - .12, Bz], 2.2, .12, WOOD); for (const s of [-.8, .8]) B.bar([xa, by[i] - .36, Bz + s], [xb, by[i + 1] - .36, Bz + s], .22, .24, dk(WOOD, .25)); }
  for (const s of [-1, 1]) { W.box(Bx + s * 5, -1.2, Bz, 1.5, by[s < 0 ? 0 : 4] + 1.14, 2.9, st.stone); U.rail([[Bx - 4.7, Bz + s * 1.02], [Bx + 4.7, Bz + s * 1.02]], deck, 1, WOOD, { gap: 1.6 }); } U.keep(Bx, Bz, 6);
  // the lookout on its knoll: a ring of paving, a parapet towards the pool and a small shelter
  Pv.sheet(12, 2, (i, j) => { const a = i / 12 * TAU, r = j * 1.55, x = Kx + Math.cos(a) * r, z = Kz - Math.sin(a) * r; return [x, low(x, z) + .07, z, pc]; }); U.keep(Kx, Kz, 4.2);
  U.rail(Array.from({ length: 6 }, (_, i) => { const a = Math.atan2(Z0 - Kz, fx - Kx) + (i - 2.5) * .42; return [Kx + Math.cos(a) * 3.2, Kz + Math.sin(a) * 3.2]; }), low, 1, WOOD, { gap: 1.4 });
  U.bench(Kx + sd * 1.6, low(Kx + sd * 1.6, Kz + 1.9), Kz + 1.9, -sd * PI / 2 - sd * .5);

  // ---- stops (worked out before anything is planted, so that plants keep out of the views) ----
  const S1 = xs + sd * 3.6, stops = [g.at(S1, zt(S1) + 5.1, fx, Z0 + 2, H * .42), g.at(Px + sd * .8, Pz - 1.1, fx, Z0 + 1, H * .36), g.at(Bx, Bz, fx + sd, Zf, H * .42), g.at(Kx, Kz, fx - sd * 1.5, Z0 + 1.5, H * .4)], start = g.at(xs, z0, fx, Z0 + 2, H * .4 + 1), poses = [start, ...stops];

  // ---- boulders: under the fall, round the pool, down the stream, along the foot of the cliff and on its lip ----
  const bc = () => mix(rockC, dk(rockC, .3), g.r() * .8), rock = (x, y, z, s, c, solid) => { Rk.rock(x, y, z, s * 1.3, s * .8, s * 1.05, c, g.r() * 90, topC); if (solid && s > .9) { k.block(x, z, s * 1.7, s * 1.5, y - s, y + s * .7); U.keep(x, z, s * 1.2); } };
  for (const c of CX) for (let i = 0; i < 4; i++) rock(c + (g.r() - .5) * (Wf + 3), -.25, Zf + .4 + g.r() * 2.4, .7 + g.r() * .9, mix(wetC, rockC, .3));
  for (let i = 0; i < 13; i++) { const a = g.r() * TAU, r = rp * (.93 + g.r() * .16), x = fx + Math.cos(a) * r * ex, z = pz + Math.sin(a) * r, s = .5 + g.r() * 1; if (z < footZ(x) + 1 || !U.clear(x, z, s) || toLine(x, z, A) < 3) continue; rock(x, Math.max(-.2, low(x, z)) + s * .2, z, s, bc(), 1); }
  for (let i = 0; i < 15; i++) { const q = g.ri(0, 3), t = g.r(), x = lerp(A[q][0], A[q + 1][0], t) + (g.r() - .5) * 3.4, z = lerp(A[q][1], A[q + 1][1], t) + (g.r() - .5) * 2, s = .35 + g.r() * .7; if (Math.abs(z - Bz) < 2 || Math.hypot(x - fx, z - pz) < rp) continue; rock(x, Math.max(-.3, low(x, z)) + s * .15, z, s, bc()); B.poly([0, 1, 2, 3, 4, 5].map(i => [x + Math.cos(i * 1.05) * (.5 + (i % 2) * .3), -.012, z + .5 + s + Math.sin(i * 1.05) * .9]), FOAM); }
  for (let i = 0; i < 18; i++) { const x = (g.r() - .5) * 124, s = .8 + g.r() * 1.5, z = footZ(x) + .4 + g.r() * 2.4; if (Math.abs(x - fx) < hz + 3 || !U.clear(x, z, s + 1) || toLine(x, z, A) < 4) continue; rock(x, low(x, z) + s * .2, z, s, bc(), 1); }
  for (let i = 0; i < 14; i++) { const x = (g.r() - .5) * 120, s = .6 + g.r() * 1; if (notch(x) > 0 || Hc(x) < 2) continue; rock(x, Hc(x) + s * .25, zc(x) - .5 - g.r() * 1.6, s, bc()); }
  for (const c of CX) for (let i = 0; i < 5; i++) { const x = c + (g.r() - .5) * Wf * 1.3, z = Zf + .6 + g.r() * 3, r = .7 + g.r() * 1; B.poly([0, 1, 2, 3, 4, 5, 6].map(i => [x + Math.cos(i * .9) * r * (.8 + (i % 2) * .35), -.01, z - Math.sin(i * .9) * r * .7]), FOAM); }

  // ---- plants: forest on the rim by biome, the valley left open towards the fall ----
  const trees = set.trees, sm = trees.filter(q => !TALLK[q]).concat('bush'), rimY = (x, z) => Math.max(capY(x, z) + .2, height(x, z)), far = (x, z) => Math.hypot(x, z) < 90;
  U.sow(Math.round(50 + g.size * 16), trees, () => { const x = (g.r() - .5) * 164; return [x, zc(x) - 1.6 - g.r() * g.r() * 44]; }, rimY, (x, z) => far(x, z) && notch(x) === 0 && Math.abs(x - fx) > hz + 1.6, 1.05);
  U.sow(26, sm, () => { const x = (g.r() - .5) * 150; return [x, zc(x) - .8 - g.r() * 14]; }, rimY, (x, z) => far(x, z) && notch(x) === 0);
  const pick = () => { const a = g.r() * TAU, d = Math.sqrt(g.r()) * (R - 3); return [Math.cos(a) * d, Math.sin(a) * d]; }, dry = (x, z, pad) => z > footZ(x) + 2.5 + pad && Math.hypot((x - fx) / ex, z - pz) > rp * 1.2 + pad && !inView(poses, x, z, pad > .95, pad);
  U.sow(34, trees, pick, low, (x, z, kd, pad) => dry(x, z, pad) && toLine(x, z, A) > 4.2 + pad * .5 && (!TALLK[kd] || z > zt(x) + 4.5 || Math.abs(x - fx) > rx + 15));
  U.sow(40, sm, pick, low, (x, z, kd, pad) => dry(x, z, pad) && toLine(x, z, A) > 3.3);
  U.sow(44, ['grass'], () => { const q = g.ri(0, 4), t = g.r(), s = g.r() < .5 ? -1 : 1; return [lerp(A[q][0], A[q + 1][0], t) + s * (3 + g.r() * 1.6), lerp(A[q][1], A[q + 1][1], t) + (g.r() - .5) * 2]; }, low, (x, z, kd, pad) => low(x, z) > .03 && dry(x, z, pad));
  if (set.wet || set.flora === 'lush' || set.flora === 'broad' || set.flora === 'conifer') U.sow(18, ['flower'], pick, low, (x, z, kd, pad) => dry(x, z, pad) && toLine(x, z, A) > 3.2);
  g.trees(Math.round(R * .34), R + 4, R + 30, { ok: (x, z) => z > footZ(x) + 6 || z < zc(x) - D(x) - 9 }); g.birds(5, { x: fx, z: Z0 + 8, y: H + 5 });
  U.flush();

  const himal = set.alt >= 1800 && p.lat > 27, season = himal ? 'In the high Himalaya a waterfall is usually fed by melting snow as well as by rain, so it often runs strongest in late spring and summer and may freeze at its edges in winter.' : 'Waterfalls in India are usually at their fullest during and just after the monsoon rains, and many shrink to a thin veil over dark rock, or dry up, before the next rains come.';
  const shape = gentle ? 'Where the land is gentle a river usually falls in low wide steps over ledges of harder rock, as drawn here, rather than in one long plunge.' : 'A plunge fall usually forms where a stream crosses a band of hard rock: the softer rock below wears back faster and leaves a cliff, and the falling water digs a pool at its foot.';
  return { R, ground: set.ground, label: o.label, ...g.stops(stops, start), see: g.tell(['The path to the fall',
    ['The viewing platform', `${season} Railed platforms like this one are typical: the rock near a fall is wet and slippery, and the pool below is often deeper and colder than it looks.`],
    ['The footbridge', `${shape} The stream that leaves the pool typically runs over boulders brought down by floods, and a plain footbridge is often the only crossing.`],
    ['The lookout', `The height and width of this fall are set from the real relief around the site, not from the fall itself: the cliff, the pool and the stream are those of a typical waterfall in such country. ${VIEW}`]]) };
}
ARCH.waterfall = (k, p, g) => fallScene(k, p, g);

// ---------------------------------------------------------------------------------------------------------------------------------
// BEACH. The sea lies where the land data puts it (the engine turns -z to the real sea); a sight called a beach that has no sea
// within three kilometres is a river beach. The line of trees follows the region: coconut palms in the south, on the west coast and
// on the islands, casuarina (the conifer model, made slender) on the east coast, mangrove in the deltas, thorn scrub on the dry coasts.
const BOATC = ['#2f6f8c', '#c7452f', '#e0b030', '#3f8c58', '#f1ead8', '#274a66'];
function beachScene(k, p, g, o = {}) {
  const st = g.style, set = g.set, U = tools(k, g), { B, W, Rk, Gd, Tw } = U, sd = g.chance(.5) ? 1 : -1, Q = Array.from({ length: 6 }, () => g.r() * TAU);
  const sea = !!set.coast, big = g.size > .6, R = Math.round(84 + g.size * 14), wz = -22, sand = set.shore, wl = -1.6;
  const kutch = set.dry || (p.lat > 21.9 && p.lon < 71.2), isle = p.lon > 91.5 || (p.lon < 74.2 && p.lat < 13), east = sea && !isle && !kutch && p.lon > 77.6 && (set.seaDir == null || (set.seaDir > 15 && set.seaDir < 205));
  const mang = sea && !kutch && (g.has('mangrove', 'mangroves', 'sundarbans', 'sundarban') || (p.lon > 88 && p.lat < 22.4 && p.lat > 21.3));
  const zv = x => (big ? 12 : 14) + 3.5 * Math.sin(x * .045 + Q[0]) + 2 * Math.sin(x * .11 + Q[1]), x0 = -sd * 2, zp = 22.5, z0 = (big ? zp : zv(x0)) + 15, RR = R * 1.035, zm = x => Math.sqrt(Math.max(0, RR * RR - x * x));
  sea ? g.sea(wz, { sand }) : g.river(wz, 90, { bank: sand, colour: '#6f8f7a' });
  // the sand, darker where the water has just been, and the breaking surf
  Gd.sheet(56, 3, (i, j) => { const x = -RR + i / 56 * 2 * RR, m = zm(x), z = clamp([wz, wz + 3, wz + 5, zv(x)][j], -m, m); return [x, Y.lawn, z, j < 2 ? dk(sand, .13) : j === 3 ? mix(sand, set.ground, .3) : sand]; }, true);
  if (sea) for (const [s, w, q] of [[5.6, 1.5, 0], [10.6, 1.1, 2], [17.5, .8, 4]]) B.sheet(60, 1, (i, j) => { const x = -R - 30 + i / 60 * (2 * R + 60), a = Math.sin(x * .17 + Q[q + 1]), z = wz - s - 1.1 * Math.sin(x * .09 + Q[q]) - .5 * Math.sin(x * .23 + Q[q + 1]); return [x, wl + .07, z - j * w * (q ? Math.max(0, .35 + .65 * a) : .75 + .25 * a), FOAM]; });
  // fishing boats drawn up above the high-water mark, with a drying rack and a heap of net; a few more lie off the shore
  const nb = Math.min(4, 2 + Math.round(g.size * 2.4));
  for (let i = 0; i < nb; i++) { const x = sd * (10 + i * 8.5 + g.r() * 2), z = wz + 5 + g.r() * 4, L = 6.4 + g.r() * 1.6; U.hull(x, .06, z, L, 1.55 + g.r() * .3, (g.r() - .5) * .5, i % 2 ? '#274a66' : '#7b4a2b', g.pick(BOATC), { roll: (g.r() < .5 ? -1 : 1) * (.14 + g.r() * .12) }); }
  { const x = sd * 15, z = wz + 13; for (const s of [-1.6, 1.6]) B.post(x + s, 0, z, .06, 1.9, WOOD, .05, 5); B.rod([x - 1.8, 1.8, z], [x + 1.8, 1.8, z], .04, WOOD, 5); Tw.quad([x - 1.5, 1.78, z], [x + 1.5, 1.78, z], [x + 1.5, .5, z + .5], [x - 1.5, .5, z + .5], '#4d6f73'); B.rock(x + 3.4, .2, z + .6, 1, .32, .8, '#3c5a5c', 3); k.block(x, z, 3.6, .4, 0, 1.9); U.keep(x, z, 2.4); }
  if (east && !o.shoals) { const x = sd * 6, z = wz + 6.5; for (let i = 0; i < 4; i++) B.rod([x + i * .42 - .6, .24, z - 2.4 + (i % 2) * .3], [x + i * .42 - .6, .3, z + 2.5], .2, '#8a6a48', 7, .15, 1); k.block(x, z, 1.9, 5, 0, .6); U.keep(x, z, 2.6); }   // a raft of lashed logs
  for (let i = 0; i < 3; i++) { const s = 1.7 + g.r() * .6; U.inst('boat', (g.r() - .5) * 110, wl + .12 * s, wz - 18 - g.r() * (sea ? 34 : 50), s, g.r() * 6); }
  // thatched shacks along the line of trees, sunshades for a crowded beach, the lifeguard's chair
  const ns = o.shoals ? 1 : 2 + Math.round(g.size * 3);
  for (let i = 0; i < ns; i++) { const x = -sd * (9 + i * 8.2), z = zv(x) - 2.4; U.hut(x, 0, z, 4.8, 3.6, 2.3, PI + (g.r() - .5) * .3, { open: 1, counter: '#9b7450', wall: '#c9b383', roof: i % 2 ? '#a98f55' : '#b89b5e', post: '#b59a5a', rise: 1.5, over: .8 }); }
  if (g.size > .4 && !o.shoals) for (let i = 0; i < Math.round(g.size * 7); i++) { const x = -sd * (6 + g.r() * 40) + (i % 2) * sd * 30, z = wz + 9 + g.r() * (zv(x) - wz - 16); if (!U.clear(x, z, 2.2)) continue; const c = g.pick(['#e9e2d0', '#d8442f', '#2f6f8c', '#e0b030']); U.parasol(x, 0, z, 1.5, c); for (const s of [-1, 1]) B.box(x + s * .8, .22, z + .5, .6, .08, 1.8, '#f1ead8', .1 * s); }
  if (sea && !o.shoals) { const x = sd * 3.5, z = wz + 9; for (const a of [-1, 1]) for (const b of [-1, 1]) { B.rod([x + a * .85, 0, z + b * .85], [x + a * .5, 2.3, z + b * .5], .06, '#e9e2d0', 5); B.post(x + a * .55, 2.38, z + b * .55, .03, 1.5, '#e9e2d0', .03, 4); }
    B.box(x, 2.3, z, 1.25, .08, 1.25, '#e9e2d0').box(x, 2.38, z + .58, 1.25, .7, .06, '#c7392f'); for (let i = 1; i < 5; i++) B.rod([x - .62, i * .46, z + .62 + (5 - i) * .07], [x + .62, i * .46, z + .62 + (5 - i) * .07], .03, '#e9e2d0', 4);
    Tw.quad([x - .8, 3.9, z + .8], [x, 3.9, z + .8], [x, 4.02, z - .8], [x - .8, 4.02, z - .8], '#c7392f').quad([x, 3.9, z + .8], [x + .8, 3.9, z + .8], [x + .8, 4.02, z - .8], [x, 4.02, z - .8], '#e8c23a'); k.block(x, z, 1.8, 1.8, 0, 3); U.keep(x, z, 2); }
  // the way in: a track through the trees, or the promenade of a town beach with its lamps, benches and stalls
  if (big) { g.path([[-R * .78, zp], [R * .78, zp]], 4.2, st.pave).path([[x0, z0 + 8], [x0, zp + 2]], 2.8, st.pave); W.box(0, 0, zp - 2.3, R * 1.56, .34, .34, st.stone); for (const x of [-48, -24, 24, 48]) g.lampPost(x, zp + 2.6); for (const x of [-36, -12, 12, 36]) g.bench(x, zp + 2.3, PI); for (let i = 0; i < 3; i++) U.stall(-sd * (15 + i * 7), 0, zp + 4.6, PI, g.pick(['#d8442f', '#2f6f8c', '#e0b030'])); }
  else g.path([[x0, z0 + 8], [x0, zv(x0) - 1]], 2.4, mix(sand, '#8a7a5c', .4));
  g.board(x0 - sd * 2.6, z0 - 4, sd * PI / 2); if (!big) g.bench(x0 + sd * 3, zv(x0 + sd * 3) + 2.5, PI);
  // a rocky headland at one end where the land is steep; a chain of shoals for the one sight that is nothing else
  if (sea && (set.relief > 40 || set.slope > .02)) for (let i = 0; i < 18; i++) { const a = g.r() * TAU, d = Math.sqrt(g.r()) * 19, x = sd * R * .8 + Math.cos(a) * d * 1.15, z = wz + 3 + Math.sin(a) * d * .9, s = 5.4 - d * .2 + g.r() * 1.2; Rk.rock(x, z < wz ? -1.2 + s * .3 : s * .32, z, s * 1.25, s * .85, s * 1.1, mix(set.rock, dk(set.rock, .3), g.r()), g.r() * 90); if (Math.hypot(x, z) < R) k.block(x, z, s * 1.9, s * 1.7, -3, s); U.keep(x, z, s * 1.4); }
  if (o.shoals) for (let i = 0; i < 9; i++) { const cx = sd * (4 + 9 * Math.sin(i * .7 + Q[5])), cz = wz - 16 - i * 17, a = 9 + g.r() * 7, b = 4 + g.r() * 3, ry = g.r() * 3; Gd.sheet(14, 3, (u, v) => { const t = u / 14 * TAU, r = 1 - v / 3, c = Math.cos(t) * a * r, s = Math.sin(t) * b * r; return [cx + c * Math.cos(ry) + s * Math.sin(ry), wl - .5 + (1 - r * r) * 1.05, cz - c * Math.sin(ry) + s * Math.cos(ry), v ? sand : dk(sand, .15)]; }, true); }
  // trees and scrub behind the sand
  const ok = (x, z) => z > zv(x) + 1.5 && (!big || Math.abs(z - zp) > 3.4), n = Math.round(R * .62);
  if (!sea) g.trees(n, 0, R + 24, { ok }); else if (kutch) g.trees(14, 0, R + 24, { kinds: ['dry'], ok }).scatter('bush', 34, 0, R + 10, { ok }); else if (mang) g.trees(n, 0, R + 24, { kinds: ['mangrove', 'mangrove', 'pine'], ok }); else if (east) g.trees(n, 0, R + 24, { kinds: ['pine'], s: .72, ok }).trees(9, 0, R, { kinds: ['palm'], ok }); else g.trees(n + 8, 0, R + 24, { kinds: ['palm', 'palm', 'palm', 'palm', 'tree'], ok });
  g.scatter(kutch ? ['grass'] : ['grass', 'bush'], 46, 0, R, { ok: (x, z) => z > zv(x) - 1.2 && z < zv(x) + 6 && (!big || Math.abs(z - zp) > 3.2) });
  if (mang) U.sow(16, ['mangrove'], () => { const s = g.r() < .5 ? -1 : 1; return [s * (R * .5 + g.r() * R * .55), wz + 1 + g.r() * 9]; }, () => -.25, (x, z) => Math.abs(x - sd * R * .8) > 26 || !(set.relief > 40 || set.slope > .02));
  g.birds(sea ? 9 : 5, { z: wz - 14, y: 9 }); U.flush();
  const zb = zv(-sd * 12), stops = [g.at(x0 + sd * .6, (big ? zp - 3.2 : zv(x0) + .5), sd * 10, wz - 40, 1.1), g.at(sd * 1.5, wz + 1.3, -sd * 52, wz - 5, .6), g.at(sd * 8, wz + 13.5, sd * 26, wz - 2, .9), g.at(-sd * 13, zb - 7.5, sd * 64, wz + 1, 1.4)];
  const line = !sea ? 'Along a river the trees and fields of the bank usually begin where the yearly flood stops.' : kutch ? 'On the dry coasts of Kutch and the desert there is usually little behind the sand but thorn scrub and tufts of grass.' : mang ? 'In the deltas mangroves typically edge the shore, standing on arched roots in the mud between the tides.' : east ? 'On the east coast belts of casuarina are often planted behind the beach to hold the sand and to break the wind of cyclones; they are drawn here with the conifer model of this map.' : 'Coconut palms usually line the sandy shores of the west coast, the far south and the islands.';
  return { R, ground: set.ground, noTrees: kutch ? 1 : undefined, label: o.label || (sea ? undefined : 'river beach'), ...g.stops(stops, g.at(x0, z0, x0 + sd * 6, wz - 30, 1.2)), see: g.tell(['The way down to the sand',
    [sea ? 'The edge of the sea' : 'The edge of the river', sea ? 'The surf on the open coasts of India is usually heaviest during the monsoon, when currents are strong and bathing is often unsafe. On a popular beach a lifeguard\'s chair like this one typically marks the stretch that is watched.' : 'A river beach is usually a bank of sand that the falling river leaves bare after the rains: it is typically widest in the dry months and often goes under the flood during the monsoon.'],
    o.shoals ? ['The shoals', 'Chains of shoals and sandbanks like the one drawn out to sea here typically form where currents drop sand over a shallow ridge of rock or reef. They are usually awash at high tide and shift from year to year.'] : ['The fishing boats', sea ? 'Fishing boats are typically launched through the surf before dawn and hauled up above the high-water mark when they return, as here. Open wooden boats with pointed ends are usual, and nets are often spread on the sand or on racks to dry.' : 'Country boats like these typically ferry people across the river and are drawn up on the sand when they are not in use.'],
    ['The line of trees', `${line} Thatched shacks of palm leaf and bamboo are typically put up afresh each season. The ${sea ? 'sea lies on the side where the land data puts it' : 'land data shows no sea within three kilometres, so a river is drawn'}; the shape of the beach itself is typical, not surveyed.`]]) };
}
ARCH.beach = (k, p, g) => beachScene(k, p, g);

// ---------------------------------------------------------------------------------------------------------------------------------
// LIGHTHOUSE: a banded tapering tower with a gallery and a glazed lantern, the keeper's house and a store inside a low walled yard,
// boulders on the shore. The sea is drawn only where the land data has a coast.
ARCH.lighthouse = (k, p, g) => {
  const st = g.style, set = g.set, U = tools(k, g), { B, W, Rk, Gl } = U, sd = g.chance(.5) ? 1 : -1, sea = !!set.coast, R = 82, wz = -34, tz = -6;
  const Ht = 22 + g.size * 12 + g.r() * 5, r0 = 3 + g.size * .9, r1 = r0 * .6, nb = g.ri(4, 7), WH = '#f4f1ea', sch = g.pick([[WH, '#c7392f'], [WH, '#22272a'], ['#c7392f', WH], [WH, WH, WH, '#c7392f']]), dark = sch.find(c => c !== WH) || '#c7392f', n = g.pick([24, 24, 8]);
  const ph = set.slope > .03 || set.relief > 40 ? 2 : 1.1, rad = h => lerp(r0, r1, Math.pow(h / Ht, .85)), gy = mix(set.shore, '#b9ad93', .5);
  if (sea) g.sea(wz);
  g.patch(0, -3, 44, 37.4, gy, 'ground', Y.lawn).path([[0, 50], [0, 16.5]], 3, st.pave).path([[0, 15.5], [0, tz + r0 + 3 + ph * 1.55]], 2.6, st.pave);
  const y0 = g.plinth(0, tz, r0 * 2 + 6, r0 * 2 + 6, ph, st.stone, { steps: 'S', sw: 4 });
  // the tower
  B.lathe(0, y0, tz, [[r0 + .4, 0], [r0 + .4, 1.1], [r0 + .05, 1.3]], st.stone, n).lathe(0, y0 + 1.3, tz, Array.from({ length: nb + 1 }, (_, i) => [rad(1.3 + i / nb * (Ht - 1.3)), i / nb * (Ht - 1.3)]), sch, n);
  B.lathe(0, y0 + Ht, tz, [[r1 - .05, -.7], [r1 + 1.1, -.05], [r1 + 1.1, .2], [r1 - .3, .2]], dark === WH ? '#c7392f' : dark, n).lathe(0, y0 + Ht + .2, tz, [[1.5, 0], [1.5, .5]], WH, 12).lathe(0, y0 + Ht + .7, tz, [[1.45, 0], [1.45, 2.3]], '#2f4753', 12).lathe(0, y0 + Ht + 3, tz, [[1.75, 0], [1.6, .5], [1.15, 1.05], [.45, 1.4], [.12, 1.5]], dark, 12);
  B.post(0, y0 + Ht + 4.5, tz, .22, .35, '#22272a', .22, 8).post(0, y0 + Ht + 4.85, tz, .03, 1.5, '#22272a', .02, 4); Gl.lathe(0, y0 + Ht + .9, tz, [[.1, 0], [.75, .5], [.75, 1.4], [.1, 1.9]], '#fff2bd', 10);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = (i + 1) / 12 * TAU, q = r1 + 1, c = [Math.cos(a) * q, tz + Math.sin(a) * q], d = [Math.cos(b) * q, tz + Math.sin(b) * q]; B.post(c[0], y0 + Ht + .2, c[1], .035, 1.05, '#22272a', .03, 4); for (const h of [.6, 1.05]) B.rod([c[0], y0 + Ht + .2 + h, c[1]], [d[0], y0 + Ht + .2 + h, d[1]], .025, '#22272a', 4); if (i % 2) B.post(Math.cos(a) * 1.47, y0 + Ht + .7, tz + Math.sin(a) * 1.47, .05, 2.3, WH, .05, 4); }
  B.box(0, y0, tz + r0 + .38, 1.3, 2.3, .14, '#3b2f28').box(0, y0 + 2.3, tz + r0 + .36, 1.7, .2, .2, st.stone); for (const f of [.3, .52, .74]) B.box(0, y0 + Ht * f, tz + rad(Ht * f) + .02, .7, 1.1, .12, '#2c3940');
  k.block(0, tz, r0 * 2 + .8, r0 * 2 + .8, y0, 70); k.light(0, y0 + Ht + 1.8, tz, '#fff0c0', 44, 46);
  // the yard: a low white wall with a coloured coping, a gate between two posts
  const X1 = 22, Z0 = -21.7, Z1 = 15.7, wall = (xa, za, xb, zb) => { const w = Math.abs(xb - xa) + .5, d = Math.abs(zb - za) + .5; W.box((xa + xb) / 2, 0, (za + zb) / 2, w, 1.3, d, WH); B.box((xa + xb) / 2, 1.3, (za + zb) / 2, w + .14, .14, d + .14, dark); k.block((xa + xb) / 2, (za + zb) / 2, w, d, 0, 1.6); };
  wall(-X1, Z0, X1, Z0); wall(-X1, Z0, -X1, Z1); wall(X1, Z0, X1, Z1); wall(-X1, Z1, -2.3, Z1); wall(2.3, Z1, X1, Z1);
  for (const s of [-1, 1]) { W.box(s * 2.3, 0, Z1, .8, 2, .8, WH); B.box(s * 2.3, 2, Z1, .96, .16, .96, dark); Gl.rock(s * 2.3, 2.42, Z1, .24, .26, .24, '#ffe9a8', 2); }
  g.building(-sd * 12.5, 5, 9, 6.6, 3.3, WH, { roof: 'hip', rc: st.key === 'kerala' || st.key === 'dravida' ? '#a8452f' : st.roof, door: sd > 0 ? 'E' : 'W' });
  U.hut(sd * 14, 0, -14, 4.4, 3.2, 2.4, -sd * PI / 2, { wall: '#e9e2d0', roof: '#7d8388', gable: 1, over: .3 });
  g.board(sd * 4.6, 20.5, -sd * PI / 2).bench(-sd * 6, -1.5, sd * PI / 2).bench(sd * 8.5, 8, -sd * PI / 2).lampPost(-sd * 3.6, 18.6);
  { const x = sd * 9, z = 2; W.box(x, 0, z, 2.2, .4, 1.4, st.stone); B.rod([x - .7, .5, z], [x + .8, 2.1, z], .07, '#2b2f31', 6).rod([x - 1.1, 1.05, z], [x - .7, .5, z], .06, '#2b2f31', 6).rod([x - .2, .45, z], [x - .7, .5, z], .06, '#2b2f31', 6).rod([x + .45, 2.1, z], [x + 1.15, 2.1, z], .05, '#2b2f31', 5); k.block(x, z, 2.2, 1.4, 0, 1.2); U.keep(x, z, 2); }   // an old anchor on a plinth
  for (let i = 0; i < 18; i++) { const x = (g.r() - .5) * 150, s = 1 + g.r() * 1.7, z = (sea ? wz + 1.5 : -30) + g.r() * 6; if (Math.abs(x - sd * 30) < 4 && z > -30) continue; Rk.rock(x, s * .28, z, s * 1.3, s * .8, s * 1.05, mix(set.rock, dk(set.rock, .3), g.r()), g.r() * 90); if (Math.hypot(x, z) < R) k.block(x, z, s * 1.8, s * 1.5, 0, s); U.keep(x, z, s * 1.3); }
  g.trees(20, 26, R + 22, { ok: (x, z) => z > -18 || Math.abs(x) > 34 }).scatter(set.trees.length ? ['bush', 'grass'] : ['grass'], 30, 6, R, { ok: (x, z) => Math.abs(x) > X1 + 1.5 || z < Z0 - 1.5 || z > Z1 + 1.5 || (Math.abs(x) > 15 && z < -12) });
  g.birds(sea ? 8 : 4, { z: -30, y: 16 }); U.flush();
  return { R, ground: set.ground, note: sea ? undefined : 'The land data of this map shows no sea within three kilometres of this spot, so none is drawn.', ...g.stops([g.at(sd * 1.2, 24, 0, tz, Ht * .5), g.at(sd * 2.4, tz + r0 + 3 + ph * 1.55 + 3, 0, tz, Ht * .78), g.at(sd * 31, -27, 0, tz, Ht * .5), g.at(-sd * 6, 11.5, sd * 3, tz - 30, Ht * .45)], g.at(sd * 2, 44, 0, tz, Ht * .45)), see: g.tell(['The gate of the light station',
    ['The tower', 'A lighthouse tower is usually tall, round and tapering, so that the wind has little to hold. Bands or other bold paint typically make it a daymark: the lights along a coast are often painted differently so that sailors can tell by day which one they see.'],
    ['The seaward side', 'The lamp stands in a glazed lantern at the top, with a gallery round it for cleaning the glass. At night each lighthouse typically shows its own rhythm of flashes, by which sailors know it.'],
    ['The keeper\'s house', `A light station usually has a house for the keepers, a store and a walled yard beside the tower. Many lights now work automatically, and the old quarters are often offices or small museums. The model shows a typical station of this kind, not this one. ${VIEW}`]]) };
};

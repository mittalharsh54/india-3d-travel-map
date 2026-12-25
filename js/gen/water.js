// Pack of archetype builders: water and waterside places. See js/gen/README.md.
// Waterfalls, dams, ghats and river banks, springs, beaches, islands, lighthouses and bridges. Every scene is a typical place of its
// kind and region, never a likeness: nothing here carries a name, a date or any writing, boards are blank and no flag of a state or a
// party flies. The only animals are birds. The engine's sea is drawn only where the land data has open water at sea level within
// three kilometres, a river only where the kind of place lies on one, and still water goes through g.pond and g.lake.
// What a scene SAYS about its water, its faith or its kind comes from the row's own name or the opening of its description (says()
// below), never from a word further on in the text, which may be a passing mention, and never from the land data alone: that data
// cannot tell the sea from a lagoon or a tidal creek, so only a beach or a lighthouse by its own words is told of "the sea".
import { T, PI, TAU, Y, mix, dk, lt, grows } from './common.js';

const VIEW = 'The hills, plain or water beyond the site follow the real land around this place at coarse detail: one height every 600 metres.';
// When the land round a sight could not be loaded the engine hands every builder a level sheet of one height. Nothing may then be
// said about what the land shows, and nothing is decided from it. The shared setting has no flag for this, so the heights are looked
// at: a sheet of one height is either that stand-in or (rarely) real ground that is dead level, and the sentences used in that case
// are true of both. They never say that loading failed (the engine says so itself when it did) and never use its trigger words.
const realLand = p => !!(p && p.dem) && p.dem.some(h => h !== p.dem[0]);
const landLine = p => realLand(p) ? VIEW : 'Beyond the site the country is drawn level.';
const says = (g, ...w) => g.named(...w) || g.opens(...w);   // the row's own words: its name, or the first words of its description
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
  // the falling water: a plunge is the moving sheet of the engine, which brings its spray. That spray rises some thirteen metres whatever the height
  // of the fall and is not dimmed at night, so on the low steps of a cascade it stood several times higher than the water fell: those steps are all
  // drawn still. The empty list stays, so that the engine still gives the scene the sound of falling water.
  (k.falls ||= []); for (const c of CX) for (let i = 0; i < tiers; i++) {
    const last = i === tiers - 1, yt = i ? (H - .5) * (1 - i / tiers) + .12 : H - .28, yb = last ? -.3 : (H - .5) * (1 - (i + 1) / tiers) + .04, zl = Z0 + .3 + i * 4.6;
    if (last && !gentle) { k.falls.push([c, yt, yb, zl + .05 - 4.6, Wf / 1.3, 0]); continue; }
    B.sheet(10, 3, (a, b) => [c + (a / 10 - .5) * Wf * (1 + b * .03), lerp(yt, yb, b / 3), zl + b / 3 * 3.2, mix('#86b9c2', '#f6fbfb', clamp(.3 + .7 * hash2(a, b, s0 + i) + b * .08, 0, 1))], true);
    if (!last) B.quad([c - Wf * .53, yb + .03, zl + 4.75], [c + Wf * .53, yb + .03, zl + 4.75], [c + Wf * .53, yb + .03, zl + 3.1], [c - Wf * .53, yb + .03, zl + 3.1], '#7fb3bd');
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
    ['The lookout', realLand(p) ? `The height and width of this fall are set from the real relief around the site, not from the fall itself: the cliff, the pool and the stream are those of a typical waterfall in such country. ${VIEW}` : 'The height and width of this fall are not taken from the fall itself: the cliff, the pool and the stream are those of a typical waterfall, and the country beyond the site is drawn level.']]) };
}
ARCH.waterfall = (k, p, g) => fallScene(k, p, g);

// ---------------------------------------------------------------------------------------------------------------------------------
// BEACH. Open water lies where the land data puts it (the engine turns -z to it). A sight with none within three kilometres gets a
// strip of water and is told so; it is a river beach only when its own words speak of a river. The words name the sea only for a
// sight that is a beach by its own name or opening: this builder is also the default of its kind and then stays with "the water".
// The line of trees follows the region: coconut palms in the south, on the west coast and on the islands, casuarina (the conifer
// model, made slender) on the east coast, mangrove in the deltas, thorn scrub on the dry coasts. The shacks stand in a row, loosely
// along the trees, or (on some small beaches) not at all.
const BOATC = ['#2f6f8c', '#c7452f', '#e0b030', '#3f8c58', '#f1ead8', '#274a66'];
function beachScene(k, p, g, o = {}) {
  const st = g.style, set = g.set, U = tools(k, g), { B, W, Rk, Gd, Tw } = U, sd = g.chance(.5) ? 1 : -1, Q = Array.from({ length: 6 }, () => g.r() * TAU);
  const sea = !!set.coast, real = realLand(p), big = g.size > .6, R = Math.round(84 + g.size * 14), wz = -22, sand = set.shore, wl = -1.6;
  const river = !sea && says(g, 'river', 'rivers', 'nadi', 'sangam'), seaW = sea && !o.shoals && says(g, 'beach', 'beaches', 'chowpatty', 'chowpaty', 'seashore', 'sea shore', 'seaside') && !g.named('lake', 'river', 'nadi', 'sangam', 'reservoir', 'dam', 'lagoon', 'backwater', 'backwaters');
  const lay = o.shoals ? 'row' : g.size < .3 && g.chance(.4) ? 'quiet' : g.chance(.5) ? 'row' : 'loose', chair = sea && !o.shoals && lay !== 'quiet';
  const kutch = set.dry || (p.lat > 21.9 && p.lon < 71.2), isle = p.lon > 91.5 || (p.lon < 74.2 && p.lat < 13), east = sea && !isle && !kutch && p.lon > 77.6 && (set.seaDir == null || (set.seaDir > 15 && set.seaDir < 205));
  const mang = sea && !kutch && (says(g, 'mangrove', 'mangroves', 'sundarbans', 'sundarban') || (p.lon > 88 && p.lat < 22.4 && p.lat > 21.3));
  const zv = x => (big ? 12 : 14) + 3.5 * Math.sin(x * .045 + Q[0]) + 2 * Math.sin(x * .11 + Q[1]), x0 = -sd * 2, zp = 22.5, z0 = (big ? zp : zv(x0)) + 15, RR = R * 1.035, zm = x => Math.sqrt(Math.max(0, RR * RR - x * x));
  // the first view: from the edge of the dry sand, at an angle to the water, so that the shore runs away across the picture
  const start = g.at(-sd * 9, wz + 7.4, sd * 34, wz - 13, .7); U.keep(start[0], start[1], 3.5);
  sea ? g.sea(wz, { sand }) : g.river(wz, river ? 90 : 140, { bank: sand, colour: river ? '#6f8f7a' : '#4f8388' });
  // the sand, darker where the water has just been, and the breaking surf
  Gd.sheet(56, 3, (i, j) => { const x = -RR + i / 56 * 2 * RR, m = zm(x), z = clamp([wz, wz + 3, wz + 5, zv(x)][j], -m, m); return [x, Y.lawn, z, j < 2 ? dk(sand, .13) : j === 3 ? mix(sand, set.ground, .3) : sand]; }, true);
  // surf: a sheet of foam running up the wet shelf, and two lines of low breakers. Both reach well below the water, so they sit right wherever the engine's surface is drawn
  if (sea) { const sh = d => -.2768 * d, up = x => 3.3 + .9 * Math.sin(x * .09 + Q[0]) + .5 * Math.sin(x * .23 + Q[1]);
    B.sheet(64, 2, (i, j) => { const x = -R - 30 + i / 64 * (2 * R + 60), d = [up(x), up(x) + 1.1, 7.2][j]; return [x, sh(d) + .03, wz - d, j ? FOAM : mix(dk(sand, .13), FOAM, .45)]; });
    for (const [s, q, hm] of [[9.6, 2, 1], [15.5, 4, .8]]) B.sheet(64, 2, (i, j) => { const x = -R - 30 + i / 64 * (2 * R + 60), a = Math.sin(x * .13 + Q[q + 1]) + .35 * Math.sin(x * .37 + Q[q]), d = s + 1.2 * Math.sin(x * .07 + Q[q]) + [-.7, 0, 2.3][j]; return [x, -1.78 + (j === 1 ? hm * clamp(.3 + .6 * a, 0, 1) : 0), wz - d, j === 2 ? '#3d8a93' : FOAM]; }); }
  // fishing boats drawn up above the high-water mark, with a drying rack and a heap of net; a few more lie off the shore
  const nb = Math.min(4, 2 + Math.round(g.size * 2.4));
  for (let i = 0; i < nb; i++) { const x = sd * (10 + i * 8.5 + g.r() * 2), z = wz + 5 + g.r() * 4, L = 6.4 + g.r() * 1.6; U.hull(x, .06, z, L, 1.55 + g.r() * .3, (g.r() - .5) * .5, i % 2 ? '#274a66' : '#7b4a2b', g.pick(BOATC), { roll: (g.r() < .5 ? -1 : 1) * (.14 + g.r() * .12) }); }
  { const x = sd * 15, z = wz + 13; for (const s of [-1.6, 1.6]) B.post(x + s, 0, z, .06, 1.9, WOOD, .05, 5); B.rod([x - 1.8, 1.8, z], [x + 1.8, 1.8, z], .04, WOOD, 5); Tw.quad([x - 1.5, 1.78, z], [x + 1.5, 1.78, z], [x + 1.5, .5, z + .5], [x - 1.5, .5, z + .5], '#4d6f73'); B.rock(x + 3.4, .2, z + .6, 1, .32, .8, '#3c5a5c', 3); k.block(x, z, 3.6, .4, 0, 1.9); U.keep(x, z, 2.4); }
  if (east && !o.shoals) { const x = sd * 6, z = wz + 6.5; for (let i = 0; i < 4; i++) B.rod([x + i * .42 - .6, .24, z - 2.4 + (i % 2) * .3], [x + i * .42 - .6, .3, z + 2.5], .2, '#8a6a48', 7, .15, 1); k.block(x, z, 1.9, 5, 0, .6); U.keep(x, z, 2.6); }   // a raft of lashed logs
  for (let i = 0; i < 3; i++) { const s = 1.7 + g.r() * .6; U.inst('boat', (g.r() - .5) * 110, wl + .2 * s, wz - 18 - g.r() * (sea ? 34 : 50), s, g.r() * 6); }
  // thatched shacks along the line of trees, sunshades for a crowded beach, the lifeguard's chair
  const ns = lay === 'quiet' ? 0 : o.shoals ? 1 : 2 + Math.round(g.size * 3), loose = lay === 'loose';
  for (let i = 0; i < ns; i++) { const x = loose ? (i % 2 ? sd : -sd) * (19 + Math.floor(i / 2) * 14 + g.r() * 6) : -sd * (9 + i * 8.2), z = zv(x) - 2.4 - (loose ? g.r() * 2.2 : 0); U.hut(x, 0, z, 4.8, 3.6, 2.3, PI + (g.r() - .5) * (loose ? .8 : .3), { open: 1, counter: '#9b7450', wall: '#c9b383', roof: i % 2 ? '#a98f55' : '#b89b5e', post: '#b59a5a', rise: 1.5, over: .8 }); }
  if (g.size > .4 && !o.shoals) for (let i = 0; i < Math.round(g.size * 7); i++) { const x = -sd * (6 + g.r() * 40) + (i % 2) * sd * 30, z = wz + 9 + g.r() * (zv(x) - wz - 16); if (!U.clear(x, z, 2.2)) continue; const c = g.pick(['#e9e2d0', '#d8442f', '#2f6f8c', '#e0b030']); U.parasol(x, 0, z, 1.5, c); for (const s of [-1, 1]) B.box(x + s * .8, .22, z + .5, .6, .08, 1.8, '#f1ead8', .1 * s); }
  if (chair) { const x = sd * 3.5, z = wz + 9; for (const a of [-1, 1]) for (const b of [-1, 1]) { B.rod([x + a * .85, 0, z + b * .85], [x + a * .5, 2.3, z + b * .5], .06, '#e9e2d0', 5); B.post(x + a * .55, 2.38, z + b * .55, .03, 1.5, '#e9e2d0', .03, 4); }
    B.box(x, 2.3, z, 1.25, .08, 1.25, '#e9e2d0').box(x, 2.38, z + .58, 1.25, .7, .06, '#c7392f'); for (let i = 1; i < 5; i++) B.rod([x - .62, i * .46, z + .62 + (5 - i) * .07], [x + .62, i * .46, z + .62 + (5 - i) * .07], .03, '#e9e2d0', 4);
    Tw.quad([x - .8, 3.9, z + .8], [x, 3.9, z + .8], [x, 4.02, z - .8], [x - .8, 4.02, z - .8], '#c7392f').quad([x, 3.9, z + .8], [x + .8, 3.9, z + .8], [x + .8, 4.02, z - .8], [x, 4.02, z - .8], '#e8c23a'); k.block(x, z, 1.8, 1.8, 0, 3); U.keep(x, z, 2); }
  // the way in: a track through the trees, or the promenade of a town beach with its lamps, benches and stalls
  if (big) { g.path([[-R * .78, zp], [R * .78, zp]], 4.2, st.pave).path([[x0, z0 + 8], [x0, zp + 2]], 2.8, st.pave); W.box(0, 0, zp - 2.3, R * 1.56, .34, .34, st.stone); for (const x of [-48, -24, 24, 48]) g.lampPost(x, zp + 2.6); for (const x of [-36, -12, 12, 36]) g.bench(x, zp + 2.3, PI); for (let i = 0; i < 3; i++) U.stall(-sd * (15 + i * 7), 0, zp + 4.6, PI, g.pick(['#d8442f', '#2f6f8c', '#e0b030'])); }
  else g.path([[x0, z0 + 8], [x0, zv(x0) - 1]], 2.4, mix(sand, '#8a7a5c', .4));
  g.board(x0 - sd * 2.6, big ? zp + 3.5 : zv(x0) + 1.6, sd * .35); if (!big) g.bench(x0 + sd * 3, zv(x0 + sd * 3) + 2.5, PI);
  // a rocky headland at one end where the land is steep; a chain of shoals for the one sight that is nothing else
  if (sea && (set.relief > 40 || set.slope > .02)) for (let i = 0; i < 18; i++) { const a = g.r() * TAU, d = Math.sqrt(g.r()) * 19, x = sd * R * .8 + Math.cos(a) * d * 1.15, z = wz + 3 + Math.sin(a) * d * .9, s = 5.4 - d * .2 + g.r() * 1.2; Rk.rock(x, z < wz ? -1.2 + s * .3 : s * .32, z, s * 1.25, s * .85, s * 1.1, mix(set.rock, dk(set.rock, .3), g.r()), g.r() * 90); if (Math.hypot(x, z) < R) k.block(x, z, s * 1.9, s * 1.7, -3, s); U.keep(x, z, s * 1.4); }
  if (o.shoals) for (let i = 0; i < 9; i++) { const cx = sd * (4 + 9 * Math.sin(i * .7 + Q[5])), cz = wz - 16 - i * 17, a = 9 + g.r() * 7, b = 4 + g.r() * 3, ry = g.r() * 3; Gd.sheet(14, 3, (u, v) => { const t = u / 14 * TAU, r = 1 - v / 3, c = Math.cos(t) * a * r, s = Math.sin(t) * b * r; return [cx + c * Math.cos(ry) + s * Math.sin(ry), wl - .4 + (1 - r * r) * 1.35, cz - c * Math.sin(ry) + s * Math.cos(ry), v ? sand : dk(sand, .15)]; }, true); }
  // trees and scrub behind the sand
  const ok = (x, z) => z > zv(x) + 1.5 && (!big || Math.abs(z - zp) > 3.4), n = Math.round(R * .62);
  if (!sea) g.trees(n, 0, R + 24, { ok }); else if (kutch) g.trees(14, 0, R + 24, { kinds: ['dry'], ok }).scatter('bush', 34, 0, R + 10, { ok }); else if (mang) g.trees(n, 0, R + 24, { kinds: ['mangrove', 'mangrove', 'pine'], ok }); else if (east) g.trees(n, 0, R + 24, { kinds: ['pine'], s: .72, ok }).trees(9, 0, R, { kinds: ['palm'], ok }); else g.trees(n + 8, 0, R + 24, { kinds: ['palm', 'palm', 'palm', 'palm', 'tree'], ok });
  g.scatter(kutch ? ['grass'] : ['grass', 'bush'], 46, 0, R, { ok: (x, z) => z > zv(x) - 1.2 && z < zv(x) + 6 && (!big || Math.abs(z - zp) > 3.2) });
  if (mang) U.sow(16, ['mangrove'], () => { const s = g.r() < .5 ? -1 : 1; return [s * (R * .5 + g.r() * R * .55), wz + 1 + g.r() * 9]; }, () => -.25, (x, z) => Math.abs(x - sd * R * .8) > 26 || !(set.relief > 40 || set.slope > .02));
  g.birds(sea ? 9 : 5, { z: wz - 14, y: 9 }); U.flush();
  const zb = zv(-sd * 12), stops = [g.at(x0 + sd * .6, (big ? zp - 3.2 : zv(x0) + .5), sd * 10, wz - 40, 1.1), g.at(sd * 1.5, wz + 1.3, -sd * 52, wz - 5, .6), o.shoals ? g.at(-sd * 11, wz + 1.5, sd * 6, wz - 75, -1.2) : g.at(sd * 8, wz + 13.5, sd * 26, wz - 2, .9), g.at(-sd * 13, zb - 7.5, sd * 64, wz + 1, 1.4)];
  const line = river ? 'Along a river the trees and fields of the bank usually begin where the yearly flood stops.' : !sea ? 'The trees behind a beach usually begin where the highest water stops.' : kutch ? 'On the dry coasts of Kutch and the desert there is usually little behind the sand but thorn scrub and tufts of grass.' : mang ? 'In the deltas mangroves typically edge the shore, standing on arched roots in the mud between the tides.' : east ? 'On the east coast belts of casuarina are often planted behind the beach to hold the sand and to break the wind of cyclones; they are drawn here with the conifer model of this map.' : 'Coconut palms usually line the sandy shores of the west coast, the far south and the islands.';
  const where = sea ? (seaW ? 'The sea lies on the side where the land data puts it' : 'The land data shows open water at sea level within three kilometres of this spot, and the water is drawn on that side') : river ? 'The words of this sight speak of a river, so a river is drawn' : !real ? 'The model does not know where the water lies at this spot and draws a strip of it in front' : 'The land data shows no open water at sea level within three kilometres of this spot, so only a strip of water is drawn in front';
  return { R, ground: set.ground, noTrees: kutch ? 1 : undefined, label: o.label || (river ? 'river beach' : undefined), ...g.stops(stops, start), see: g.tell(['The way down to the sand',
    [seaW ? 'The edge of the sea' : river ? 'The edge of the river' : 'The edge of the water', seaW ? `The surf on the open coasts of India is usually heaviest during the monsoon, when currents are strong and bathing is often unsafe.${chair ? ' On a popular beach a lifeguard\'s chair like this one typically marks the stretch that is watched.' : ' A quiet beach like the one drawn here usually has no lifeguard at all.'}` : river ? 'A river beach is usually a bank of sand that the falling river leaves bare after the rains: it is typically widest in the dry months and often goes under the flood during the monsoon.' : 'Sand at the edge of the water is usually laid down and reshaped by the water itself: by the surf on a sea coast, and by the falling flood along a river.'],
    o.shoals ? ['The shoals', 'Chains of shoals and sandbanks like the one drawn out in the water here typically form where currents drop sand over a shallow ridge of rock or reef. They are usually awash at high tide and shift from year to year.'] : ['The fishing boats', seaW ? 'Fishing boats are typically launched through the surf before dawn and hauled up above the high-water mark when they return, as here. Open wooden boats with pointed ends are usual, and nets are often spread on the sand or on racks to dry.' : river ? 'Country boats like these typically ferry people across the river and are drawn up on the sand when they are not in use.' : 'Open wooden boats like these are typically drawn up on the sand when they are not in use.'],
    ['The line of trees', `${line} ${lay === 'quiet' ? 'Many beaches away from the towns have nothing built on them, like the one drawn here.' : 'Thatched shacks of palm leaf and bamboo are typically put up afresh each season.'} ${where}; the shape of the beach itself is typical, not surveyed.`]]) };
}
ARCH.beach = (k, p, g) => beachScene(k, p, g);

// ---------------------------------------------------------------------------------------------------------------------------------
// LIGHTHOUSE: a banded tapering tower with a gallery and a glazed lantern, the keeper's house and a store inside a low walled yard,
// boulders on the shore. The sea is drawn only where the land data has a coast. A light that the row's own name or opening words
// call disused is drawn dark: no lamp in the lantern, no light at night, and the note says so.
ARCH.lighthouse = (k, p, g) => {
  const st = g.style, set = g.set, U = tools(k, g), { B, W, Rk, Gl } = U, sd = g.chance(.5) ? 1 : -1, sea = !!set.coast, R = 82, wz = -34, tz = -6;
  const dead = says(g, 'disused', 'decommissioned', 'defunct', 'inactive', 'deactivated', 'extinguished', 'abandoned', 'ruined', 'ruins', 'former');
  const Ht = 22 + g.size * 12 + g.r() * 5, r0 = 3 + g.size * .9, r1 = r0 * .6, nb = g.ri(4, 7), WH = '#f4f1ea', sch = g.pick([[WH, '#c7392f'], [WH, '#22272a'], ['#c7392f', WH], [WH, WH, WH, '#c7392f']]), dark = sch.find(c => c !== WH) || '#c7392f', n = g.pick([24, 24, 8]);
  const ph = set.slope > .03 || set.relief > 40 ? 2 : 1.1, rad = h => lerp(r0, r1, Math.pow(h / Ht, .85)), gy = mix(set.shore, '#b9ad93', .5);
  if (sea) g.sea(wz);
  g.patch(0, -3, 44, 37.4, gy, 'ground', Y.lawn).path([[0, 50], [0, 16.5]], 3, st.pave).path([[0, 15.5], [0, tz + r0 + 3 + ph * 1.55]], 2.6, st.pave);
  const y0 = g.plinth(0, tz, r0 * 2 + 6, r0 * 2 + 6, ph, st.stone, { steps: 'S', sw: 4 });
  // the tower
  B.lathe(0, y0, tz, [[r0 + .4, 0], [r0 + .4, 1.1], [r0 + .05, 1.3]], st.stone, n).lathe(0, y0 + 1.3, tz, Array.from({ length: nb + 1 }, (_, i) => [rad(1.3 + i / nb * (Ht - 1.3)), i / nb * (Ht - 1.3)]), sch, n);
  B.lathe(0, y0 + Ht, tz, [[r1 - .05, -.7], [r1 + 1.1, -.05], [r1 + 1.1, .2], [r1 - .3, .2]], dark === WH ? '#c7392f' : dark, n).lathe(0, y0 + Ht + .2, tz, [[1.5, 0], [1.5, .5]], WH, 12).lathe(0, y0 + Ht + .7, tz, [[1.45, 0], [1.45, 2.3]], '#2f4753', 12).lathe(0, y0 + Ht + 3, tz, [[1.75, 0], [1.6, .5], [1.15, 1.05], [.45, 1.4], [.12, 1.5]], dark, 12);
  B.post(0, y0 + Ht + 4.5, tz, .22, .35, '#22272a', .22, 8).post(0, y0 + Ht + 4.85, tz, .03, 1.5, '#22272a', .02, 4); (dead ? B : Gl).lathe(0, y0 + Ht + .9, tz, [[.1, 0], [.75, .5], [.75, 1.4], [.1, 1.9]], dead ? '#59646b' : '#fff2bd', 10);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = (i + 1) / 12 * TAU, q = r1 + 1, c = [Math.cos(a) * q, tz + Math.sin(a) * q], d = [Math.cos(b) * q, tz + Math.sin(b) * q]; B.post(c[0], y0 + Ht + .2, c[1], .035, 1.05, '#22272a', .03, 4); for (const h of [.6, 1.05]) B.rod([c[0], y0 + Ht + .2 + h, c[1]], [d[0], y0 + Ht + .2 + h, d[1]], .025, '#22272a', 4); if (i % 2) B.post(Math.cos(a) * 1.47, y0 + Ht + .7, tz + Math.sin(a) * 1.47, .05, 2.3, WH, .05, 4); }
  B.box(0, y0, tz + r0 + .38, 1.3, 2.3, .14, '#3b2f28').box(0, y0 + 2.3, tz + r0 + .36, 1.7, .2, .2, st.stone); for (const f of [.3, .52, .74]) B.box(0, y0 + Ht * f, tz + rad(Ht * f) + .02, .7, 1.1, .12, '#2c3940');
  k.block(0, tz, r0 * 2 + .8, r0 * 2 + .8, y0, 70); if (!dead) k.light(0, y0 + Ht + 1.8, tz, '#fff0c0', 44, 46);
  // the yard: a low white wall with a coloured coping, a gate between two posts
  const X1 = 22, Z0 = -21.7, Z1 = 15.7, wall = (xa, za, xb, zb) => { const w = Math.abs(xb - xa) + .5, d = Math.abs(zb - za) + .5; W.box((xa + xb) / 2, 0, (za + zb) / 2, w, 1.3, d, WH); B.box((xa + xb) / 2, 1.3, (za + zb) / 2, w + .14, .14, d + .14, dark); k.block((xa + xb) / 2, (za + zb) / 2, w, d, 0, 1.6); };
  wall(-X1, Z0, X1, Z0); wall(-X1, Z0, -X1, Z1); wall(X1, Z0, X1, Z1); wall(-X1, Z1, -2.3, Z1); wall(2.3, Z1, X1, Z1);
  for (const s of [-1, 1]) { W.box(s * 2.3, 0, Z1, .8, 2, .8, WH); B.box(s * 2.3, 2, Z1, .96, .16, .96, dark); (dead ? B : Gl).rock(s * 2.3, 2.42, Z1, .24, .26, .24, dead ? '#d9d4c6' : '#ffe9a8', 2); }
  g.building(-sd * 12.5, 5, 9, 6.6, 3.3, WH, { roof: 'hip', rc: st.key === 'kerala' || st.key === 'dravida' ? '#a8452f' : st.roof, door: sd > 0 ? 'E' : 'W' });
  U.hut(sd * 14, 0, -14, 4.4, 3.2, 2.4, -sd * PI / 2, { wall: '#e9e2d0', roof: '#7d8388', gable: 1, over: .3 });
  g.board(sd * 4.6, 20.5, -sd * PI / 2).bench(-sd * 6, -1.5, sd * PI / 2).bench(sd * 8.5, 8, -sd * PI / 2).lampPost(-sd * 3.6, 18.6);
  { const x = sd * 9, z = 2; W.box(x, 0, z, 2.2, .4, 1.4, st.stone); B.rod([x - .7, .5, z], [x + .8, 2.1, z], .07, '#2b2f31', 6).rod([x - 1.1, 1.05, z], [x - .7, .5, z], .06, '#2b2f31', 6).rod([x - .2, .45, z], [x - .7, .5, z], .06, '#2b2f31', 6).rod([x + .45, 2.1, z], [x + 1.15, 2.1, z], .05, '#2b2f31', 5); k.block(x, z, 2.2, 1.4, 0, 1.2); U.keep(x, z, 2); }   // an old anchor on a plinth
  for (let i = 0; i < 18; i++) { const x = (g.r() - .5) * 150, s = 1 + g.r() * 1.7, z = (sea ? wz + 1.5 : -30) + g.r() * 6; if (Math.abs(x - sd * 30) < 4 && z > -30) continue; Rk.rock(x, s * .28, z, s * 1.3, s * .8, s * 1.05, mix(set.rock, dk(set.rock, .3), g.r()), g.r() * 90); if (Math.hypot(x, z) < R) k.block(x, z, s * 1.8, s * 1.5, 0, s); U.keep(x, z, s * 1.3); }
  g.trees(20, 26, R + 22, { ok: (x, z) => z > -18 || Math.abs(x) > 34 }).scatter(set.trees.length ? ['bush', 'grass'] : ['grass'], 30, 6, R, { ok: (x, z) => Math.abs(x) > X1 + 1.5 || z < Z0 - 1.5 || z > Z1 + 1.5 || (Math.abs(x) > 15 && z < -12) });
  g.birds(sea ? 8 : 4, { z: -30, y: 16 }); U.flush();
  const notes = [sea ? '' : realLand(p) ? 'The land data of this map shows no sea within three kilometres of this spot, so none is drawn.' : 'The model does not know where the sea lies at this spot and draws none.', dead ? 'Its own words say that the light is no longer in use, so the lantern is drawn dark; the tower and the yard are those of a typical station of the kind.' : ''].filter(Boolean);
  return { R, ground: set.ground, note: notes.join(' ') || undefined, ...g.stops([g.at(sd * 1.2, 24, 0, tz, Ht * .5), g.at(sd * 2.4, tz + r0 + 3 + ph * 1.55 + 3, 0, tz, Ht * .78), g.at(sd * 31, -27, 0, tz, Ht * .5), g.at(-sd * 6, 11.5, sd * 3, tz - 30, Ht * .45)], g.at(sd * 2, 44, 0, tz, Ht * .45)), see: g.tell(['The gate of the light station',
    ['The tower', 'A lighthouse tower is usually tall, round and tapering, so that the wind has little to hold. Bands or other bold paint typically make it a daymark: the lights along a coast are often painted differently so that sailors can tell by day which one they see.'],
    ['The seaward side', 'The lamp stands in a glazed lantern at the top, with a gallery round it for cleaning the glass. At night a working lighthouse typically shows its own rhythm of flashes, by which sailors know it.' + (dead ? ' The lantern of this model is dark: the words of this sight say that its light is no longer in use.' : '')],
    ['The keeper\'s house', `A light station usually has a house for the keepers, a store and a walled yard beside the tower. Many lights now work automatically, and the old quarters are often offices or small museums. The model shows a typical station of this kind, not this one. ${landLine(p)}`]]) };
};

// ---------------------------------------------------------------------------------------------------------------------------------
// GHAT: the classic river front. The town stands on the high bank; a broad flight of steps comes down to a paved landing, and more
// steps go on into the water, deep enough to be right at any level of the river. Bastions close the two ends. The small pavilions at
// the head of the steps have empty niches: no image, no emblem, no flag. Where the NAME points to another faith or to a secular
// place (a gurdwara, a mosque, a ferry, a pier, a riverfront, a memorial) there are no spired cells and no niches at all: only domed
// kiosks or plain shelters. A ghat of cremation or of a massacre has no stalls and no sunshades, and nothing of its use is drawn.
// A ghat on a lake or a tank by its own words looks out over wide still water; one high in the mountains, or on a stream, has a
// narrow river with boulders and no boats. A sight called a ghat that is a mountain road gets roadScene.
function ghatScene(k, p, g) {
  const st = g.style, set = g.set, U = tools(k, g), { B, W, Gl, Pv } = U, sd = g.chance(.5) ? 1 : -1;
  const R = 90, zr = -22, zf = -15, n = 15 + Math.round(g.size * 8), T = n * .17, zt = zf + n * .5, XW = 30 + Math.round(g.size * 12), BW = 9, XE = XW + BW, zl = zt + 9;
  const stone = st.stone, pave = st.pave, south = st.key === 'dravida' || st.key === 'kerala', plain = st.key === 'himalaya' || st.key === 'tibetan' || st.key === 'assam', NICHE = '#241d1a';
  const other = g.named('gurdwara', 'gurudwara', 'masjid', 'mosque', 'dargah', 'church', 'ferry', 'jetty', 'pier', 'riverfront', 'memorial', 'massacre', 'port', 'steamer') || g.opens('pier', 'ferry', 'jetty', 'memorial', 'promenade', 'riverfront');
  const sober = g.named('burning', 'cremation', 'crematorium', 'smashan', 'shamshan', 'shmashan', 'massacre', 'memorial') || g.opens('cremation', 'crematorium', 'crematoria', 'massacre');
  const still = says(g, 'lake', 'lakes', 'tal', 'talab', 'sarovar', 'sagar', 'jheel', 'tank', 'pond'), mtn = !still && (!!set.high || (realLand(p) && set.relief > 300) || says(g, 'stream', 'source', 'origin', 'spring'));
  const ww = mtn ? 20 + Math.round(g.size * 8) : still ? 240 : 84 + Math.round(g.size * 30);
  k.height = (x, z) => z >= zt ? T : z >= zf ? T * (z - zf) / (zt - zf) - (Math.abs(x) < XE ? .12 : 0) : z >= zr ? 0 : Math.max(-3, -.5 * (zr - z));
  g.river(zr, ww, mtn ? { colour: '#5f9aa0' } : {});
  // the landing, its edge, and the steps into the water (they lie just above the shelf the river helper draws)
  Pv.quad([-XW, Y.pave, zf], [XW, Y.pave, zf], [XW, Y.pave, zr + .4], [-XW, Y.pave, zr + .4], pave); W.box(0, -3, zr - .1, 2 * XW, 3.08, 1, dk(stone, .07));
  for (let i = 1; i <= 13; i++) W.box(0, -3, zr - .35 - .5 * i, 2 * XW, 3 - .15 * i, .5, i % 2 ? stone : dk(stone, .05));
  k.floor(0, zr - 2.85, 2 * XW - .4, 4.5, -1.35, 0, 'z').floor(0, zr - .1, 2 * XW - .4, 1, .07);
  flight(U, k, 0, zf, zt, 2 * XW, 0, T, stone);
  // the terrace at the head of the steps, the lane along its back and the street that comes down to it
  const xs = -sd * Math.round(XW * .42);
  Pv.quad([-XE, T + .06, zl], [XE, T + .06, zl], [XE, T + .06, zt], [-XE, T + .06, zt], pave).quad([-XE, T + .075, zl], [XE, T + .075, zl], [XE, T + .075, zl - 3.4], [-XE, T + .075, zl - 3.4], dk(pave, .1)).quad([xs - 1.7, T + .06, 70], [xs + 1.7, T + .06, 70], [xs + 1.7, T + .06, zl], [xs - 1.7, T + .06, zl], dk(pave, .1));
  U.way([[xs, 70], [xs, zl]], 4.4).way([[-XE, zl - 2], [XE, zl - 2]], 5);
  // a bastion at each end, level with the terrace
  const z0 = zr - 4, zc = (z0 + zt) / 2, len = zt - z0, wallOn = (x, z, w, d) => { W.box(x, T, z, w, .6, d, dk(stone, .05)); B.box(x, T + .6, z, w + .12, .1, d + .12, lt(stone, .12)); k.block(x, z, w, d, T - .2, T + 1.2); };
  for (const s of [-1, 1]) { const xc = s * (XW + BW / 2); W.box(xc, -3, zc, BW, T + 3, len, stone); B.box(xc, T - .55, zc, BW + .3, .2, len + .3, dk(stone, .14)).box(xc, .9, zc, BW + .24, .16, len + .24, dk(stone, .1)); k.block(xc, zc, BW, len, -3, T); k.floor(xc, zc, BW, len, T + .02);
    wallOn(xc, z0 + .2, BW, .4); wallOn(s * (XE - .2), zc, .4, len); wallOn(s * (XW + .2), (z0 + zf) / 2, .4, zf - z0); }
  const mandapa = (x, y, z, s) => { for (const a of [-1, 1]) for (const b of [-1, 1]) W.box(x + a * s * .5, y, z + b * s * .5, .3, 2.3, .3, stone); W.box(x, y + 2.3, z, s + .9, .26, s + .9, dk(stone, .06)).box(x, y + 2.56, z, s + .3, .3, s + .3, stone).box(x, y + 2.86, z, s - .5, .28, s - .5, dk(stone, .06)); };
  const xb = sd * (XW + BW / 2), zb = zr - 1.4;
  south || plain ? mandapa(xb, T, zb, 2.6) : k.chhatri(xb, T, zb, 2.1, stone, st.plaster);
  if (grows('tree', set)) { const x = -xb, z = zf - 1; W.lathe(x, T, z, [[2.3, 0], [2.3, .55], [.01, .55]], dk(stone, .04), 14); U.inst('tree', x, T + .5, z, 1.25, g.r() * 6); k.block(x, z, 3.6, 3.6, T - .2, T + 1.4); U.keep(x, z, 4); } else mandapa(-xb, T, zb, 2.2);
  // the pavilions at the head of the steps: spired cells and domed kiosks in the north and west, pillared ones in the south, plain shelters in the hills
  const np = 3 + Math.round(g.size * 3);
  for (let i = 0; i < np; i++) { const x = ((i + .5) / np * 2 - 1) * (XW - 4), z = zt + 2.5, kind = plain ? 2 : south ? 1 : other || i % 2 ? 3 : 0;
    if (kind === 2) U.hut(x, T, z, 3, 2.4, 2.2, PI, { open: 1, roof: st.roof, gable: 1, wall: st.plaster });
    else if (kind === 1) { mandapa(x, T + .3, z, 2); W.box(x, T, z, 3.3, .3, 3.3, dk(stone, .08)); if (!other) { W.box(x, T + .3, z + .85, 1.5, 1.7, .3, stone); B.box(x, T + .5, z + .68, .8, 1.15, .06, NICHE); } k.block(x, z, 3.3, 3.3, T - .2, other ? T + 1.1 : T + 3); }
    else if (kind === 3) { W.box(x, T, z, 2.9, .3, 2.9, dk(stone, .08)); k.chhatri(x, T + .3, z, 1.5, stone, st.plaster); k.block(x, z, 2.9, 2.9, T - .2, T + 1.1); }
    else { W.box(x, T, z, 2.5, .35, 2.5, dk(stone, .1)).box(x, T + .35, z, 2, 2.2, 2, stone); B.box(x, T + .62, z - 1.02, .92, 1.42, .07, NICHE).box(x, T + 2.04, z - 1.03, 1.2, .1, .1, lt(stone, .15)).box(x, T + 2.55, z, 2.16, .12, 2.16, dk(stone, .12)); k.shikhara(x, T + 2.67, z, 1.9, 2.9, stone); k.block(x, z, 2.5, 2.5, T - .2, T + 5); }
    U.keep(x, z, 2.6); }
  for (let i = 0; i < np + 1; i++) { const x = (i / np * 2 - 1) * (XW - 4) + (i === 0 ? 1.2 : i === np ? -1.2 : 0); U.lamp(x, T, zt + .8, 4.2, g.size > .25 && (i === 1 || i === np - 1)); }
  U.lamp(-XW + 1, 0, zf - .7, 3.8).lamp(XW - 1, 0, zf - .7, 3.8);
  // low platforms on the landing with wicker sunshades, benches on the terrace, stalls in the lane, houses of the town behind
  for (const f of g.size > .45 ? [-.62, -.2, .24, .66] : [-.4, .36]) { const x = f * XW, z = zr + 2.6; W.box(x, 0, z, 3, .42, 3, dk(stone, .04)); k.floor(x, z, 3, 3, .42); if (!sober) U.parasol(x + .2, .42, z, 1.7, '#d2bf8e', 2.2); }
  for (const f of [-.7, -.15, .5]) U.bench(f * XW, T, zl - 4.4, PI);
  const SC = ['#d8442f', '#2f7f6a', '#e0a02a', '#3f6fa8'];
  if (!sober) [sd * 7, sd * 12.5, -sd * (XW - 8), sd * (XW - 2)].slice(0, 2 + Math.round(g.size * 2)).forEach((x, i) => U.stall(x, T, zl + 1.5, PI, SC[i]));
  const nh = 4 + Math.round(g.size * 2), roof = st.key === 'kerala' || plain ? 'hip' : 'flat';
  for (let i = 0; i < nh; i++) { let x = -XE + 7 + i * (2 * XE - 14) / (nh - 1); if (Math.abs(x - xs) < 7.5) x = xs + (x < xs ? -7.5 : 7.5); const w = 7 + g.r() * 3, h = g.chance(.45 + g.size * .3) ? 6.4 : 3.4; g.building(x, zl + 9.5 + g.r() * 1.5, w, 6.5, h, mix(st.plaster, g.pick(['#e8d9b8', '#d9c7a8', '#c9d6d2', '#e3c9b0']), .45), { y: T, door: 'N', roof, rc: st.roof }); U.keep(x, zl + 10, 6.5); }
  // boats at the steps and out on the stream
  const nbt = mtn ? 0 : 3 + Math.round(g.size * 4);
  for (let i = 0; i < nbt; i++) { const s = 1 + g.r() * .3; U.inst('boat', ((i + .5) / nbt * 2 - 1) * (XW - 5) + (g.r() - .5) * 3, -1.6 + .2 * s, zr - 7.6 - g.r() * 1.6, s, PI / 2 + (g.r() - .5) * .3); }
  if (!mtn) for (let i = 0; i < 3; i++) U.inst('boat', (g.r() - .5) * 120, -1.4, zr - 24 - g.r() * (still ? 90 : 40), 1.1, g.r() * 6);
  else for (let i = 0; i < 16; i++) { const x = (g.r() - .5) * 150, z = zr - 8.5 - g.r() * (ww - 11), s = .6 + g.r() * 1.3; U.Rk.rock(x, -1.6 + s * .12, z, s * 1.4, s * .8, s * 1.1, mix(set.rock, '#8d8778', .4), g.r() * 90); if (s > 1) B.poly([0, 1, 2, 3, 4, 5].map(q => [x + sd * (1 + s) + Math.cos(q * 1.05) * (.9 + (q % 2) * .3), -1.585, z + Math.sin(q * 1.05) * .55]), FOAM); }
  g.trees(34, 0, R + 24, { ok: (x, z) => z > zl + 17 || (Math.abs(x) > XE + 5 && z > zf + 2) }).scatter(set.trees.length ? ['bush', 'grass'] : ['grass'], 26, 0, R, { ok: (x, z) => Math.abs(x) > XE + 2 && z > zr + 1 && z < zl + 14 });
  g.birds(7, { z: zr - 30, y: 9 }); U.flush();
  const stops = [g.at(-sd * 4, zr - 1.7, -sd * 2, zt + 3, T + 2.2), g.at(sd * 3, zt + 1.3, -sd * 8, zr - 46, -1), g.at(xs + sd * 3, zl - 1.7, sd * XW * .5, zl + .5, T + 1.5), g.at(sd * (XW + 1.5), zr + 3, -sd * XW * .5, zf + 2.5, T * .5)];
  return { R, ground: set.ground, label: still ? 'lakeside ghat' : mtn ? 'ghat on a mountain stream' : undefined, ...g.stops(stops, g.at(sd * (XW - 5), zf - 3.3, -sd * 9, zf + 3.4, T * .55)), see: g.tell(['The water\'s edge',
    ['The head of the steps', `A ghat is a flight of steps down to the water: most ghats lie on a river, others on a lake or a tank. The steps usually run the whole length of the bank, so that the water can be reached at any level: in the monsoon it often rises over the lower flights, and in the dry months it may lie well below them.${mtn ? ' In the mountains the river at the foot of a ghat is typically narrow, cold and fast, and runs between boulders.' : ''}`],
    ['The lane behind', `${sober ? 'Behind a ghat there is usually a lane and the old houses of the town.' : 'Behind a ghat there is usually a lane with stalls for flowers, sweets and tea, and the old houses of the town.'} ${other ? 'Open kiosks and shelters often stand along the head of the steps, as drawn here.' : 'Small shrines and pavilions often stand along the head of the steps; the images in their niches are not shown in this model.'}${sober ? ' Some ghats are places of cremation or of remembrance; such a place is usually quiet, and the last rites are not shown in this model.' : ''}`],
    ['The bastion', `Stone platforms and bastions often jut into the water at the ends of a ghat${mtn ? '' : ', and boats usually tie up along the steps between them'}. The model shows a typical ghat of this region, not this one. ${landLine(p)}`]]) };
}

// A river named without a ghat: a natural bank with a footpath. In the plains it has a timber landing with country boats, or (by
// the seed) a spread of sand with boats drawn up and a bar out in the stream. High in the mountains, in steep country, or where the
// row's words speak of a stream or a source, the river is narrow and runs between boulders, with no landing and no boats. A canal
// has lined edges, a towpath and a footbridge the visitor can cross. The first view is from the water's edge, along the reach.
function bankScene(k, p, g) {
  const st = g.style, set = g.set, U = tools(k, g), { B, W, Rk } = U, sd = g.chance(.5) ? 1 : -1;
  const canal = g.named('canal', 'nahar', 'channel', 'aqueduct'), src = says(g, 'source', 'origin', 'headwaters'), mtn = !canal && (!!set.high || (realLand(p) && set.relief > 300) || src || says(g, 'stream', 'streams', 'nala', 'nallah', 'brook', 'rivulet'));
  const lay = canal ? 'canal' : mtn ? 'rocks' : g.chance(.45) ? 'sand' : 'stage', R = 84, wz = -13, ww = canal ? 15 + Math.round(g.size * 8) : mtn ? 17 + Math.round(g.size * 8) : 56 + Math.round(g.size * 50), zfar = wz - ww;
  const earth = mix(set.ground, '#b08f62', .55), xj = -sd * 9, sh = d => -.309 * d, CONC = '#b9b4a8';
  g.river(wz, ww, canal ? { colour: '#5f8275' } : mtn ? { colour: '#5f9aa0' } : {});
  const bed = z => Math.max(-1.6, sh(Math.min(wz - z, z - zfar)));   // the height of the shelving bed where it shows above the water
  const xv = lay === 'canal' ? xj + sd * 11 : xj - sd * 5, zv = wz + (lay === 'canal' ? 2.4 : 3.4);   // where the visitor first stands: at the water's edge, looking along the reach
  g.path([[sd * 6, 46], [sd * 4, 22], [xj * .4, 6], [xj, wz + (canal ? 5.6 : 1.1)]], 2.2, earth).path([[-66, -5.4], [-32, -3.8], [0, -4.6], [32, -3.6], [66, -5.2]], canal ? 3 : 2, earth);
  if (canal) {
    for (const z of [wz + .25, zfar - .25]) { W.box(0, -2.6, z, 200, 2.85, .7, CONC); }
    // the footbridge: a ramp at each end, a deck on two piers, railings
    const yd = .95, za = wz + 1, zb = zfar - 1;
    B.box(xj, yd - .16, (za + zb) / 2, 2.3, .16, za - zb, CONC).bar([xj, -.16, za + 4.6], [xj, yd - .16, za], 2.3, .16, CONC).bar([xj, yd - .16, zb], [xj, -.16, zb - 4.6], 2.3, .16, CONC);
    for (const f of [.33, .67]) W.box(xj, -3, lerp(za, zb, f), 1.9, 3 + yd - .16, .7, dk(CONC, .1));
    k.floor(xj, (za + zb) / 2, 2.3, za - zb, yd).floor(xj, za + 2.3, 2.3, 4.6, yd, 0, 'z').floor(xj, zb - 2.3, 2.3, 4.6, 0, yd, 'z');
    for (const s of [-1, 1]) U.rail([[xj + s * 1.1, za + .2], [xj + s * 1.1, zb - .2]], yd, 1, IRON, { gap: 2.4 });
    // a regulator: two gates between piers with a hoist beam over them
    const xg = sd * 30; for (const a of [-1, 0, 1]) W.box(xg + a * 2.6, -3, wz - 1.2, .7, 5.2, 2.6, CONC); for (const a of [-1, 1]) B.box(xg + a * 1.3, -2.4, wz - 1.2, 1.9, 2.6, .12, '#40607a'); B.box(xg, 2.2, wz - 1.2, 6.4, .3, 1, dk(CONC, .12)); for (const a of [-1, 1]) B.post(xg + a * 1.3, .2, wz - 1.2, .05, 2, IRON, .05, 6);
    k.block(xg, wz - 1.2, 6.4, 2.8, -3, 2.6); U.keep(xg, wz, 5);
  } else if (lay === 'rocks') {
    // a mountain river: boulders in the stream and along its edge, white water below the larger ones, a flat stone to sit on
    for (let i = 0; i < 30; i++) { const x = (g.r() - .5) * 156, z = wz - .5 - g.r() * (ww - 1), s = .5 + g.r() * g.r() * 2; if (Math.abs(x - xj) < 2.2 && z > wz - 4) continue; Rk.rock(x, bed(z) + s * .14, z, s * 1.4, s * .8, s * 1.1, mix(set.rock, '#8d8778', .25 + g.r() * .4), g.r() * 90, g.snow ? SNOW : null); if (s > 1 && bed(z) < -1.5) B.poly([0, 1, 2, 3, 4, 5].map(q => [x + sd * (1 + s) + Math.cos(q * 1.05) * (1 + (q % 2) * .3), -1.585, z + Math.sin(q * 1.05) * .5]), FOAM); }
    for (let i = 0; i < 7; i++) { const x = xj + (i % 2 ? 1 : -1) * sd * (6 + i * 5 + g.r() * 3), z = wz + .6 + g.r() * 2.2, s = .7 + g.r() * .9; if (Math.hypot(x - xv, z - zv) < 4.5) continue; Rk.rock(x, s * .22, z, s * 1.3, s * .75, s, mix(set.rock, dk(set.rock, .25), g.r()), g.r() * 90, g.snow ? SNOW : null); if (s > 1) k.block(x, z, s * 1.7, s * 1.4, -.3, s); U.keep(x, z, s * 1.4); }
    { const x = xj + sd * 3.4, z = wz + 2.4; Rk.rock(x, .22, z, 1.1, .3, .8, lt(set.rock, .08), 2 * TAU / 1.7); k.block(x, z, 1.8, 1.3, -.3, .6); U.keep(x, z, 1.6); }
  } else if (lay === 'sand') {
    // a spread of sand above the water with boats drawn up and a rack of nets, and a bar of sand out in the stream
    g.patch(xj + sd * 5, wz + 4.5, 46, 8.6, set.shore, 'ground', Y.shore);
    const bx = xj + sd * 21, bz = wz - 17; U.Gd.sheet(14, 3, (u, v) => { const t = u / 14 * TAU, r = 1 - v / 3; return [bx + Math.cos(t) * 16 * r, -2 + (1 - r * r) * 1.25, bz + Math.sin(t) * 4.6 * r, v ? set.shore : dk(set.shore, .15)]; }, true);
    U.hull(xj + sd * 6.5, .06, wz + 3.4, 5.8, 1.55, PI / 2 + .3, '#7b4a2b', g.pick(BOATC), { roll: .2 }).hull(xj - sd * 9, .06, wz + 4, 6.4, 1.6, .2, '#274a66', g.pick(BOATC), { roll: -.18 });
    { const x = xj + sd * 13, z = wz + 6; for (const s of [-1.6, 1.6]) B.post(x + s, 0, z, .06, 1.9, WOOD, .05, 5); B.rod([x - 1.8, 1.8, z], [x + 1.8, 1.8, z], .04, WOOD, 5); U.Tw.quad([x - 1.5, 1.78, z], [x + 1.5, 1.78, z], [x + 1.5, .5, z + .5], [x - 1.5, .5, z + .5], '#4d6f73'); k.block(x, z, 3.6, .4, 0, 1.9); U.keep(x, z, 2.4); }
    for (let i = 0; i < 2; i++) U.inst('boat', bx - sd * (30 + i * 26) + (g.r() - .5) * 8, -1.4, wz - 20 - g.r() * (ww - 30), 1.1, g.r() * 6);
  } else {
    // the landing stage
    B.bar([xj, -.12, wz + .5], [xj, -.87, wz - 3], 2.2, .12, WOOD).box(xj, -.87, wz - 6, 2.2, .12, 6, WOOD);
    for (const s of [-1, 1]) { for (const z of [wz - 3, wz - 6, wz - 9]) B.post(xj + s * 1.02, -3, z, .09, 3.2, dk(WOOD, .25), .08, 6); B.rod([xj + s * 1.02, .15, wz - 3], [xj + s * 1.02, .15, wz - 9], .04, WOOD, 5).rod([xj + s * 1.02, -.3, wz - 3], [xj + s * 1.02, -.3, wz - 9], .035, WOOD, 5); k.block(xj + s * 1.1, wz - 6, .2, 6, -1.4, .4); }
    k.block(xj, wz - 9.1, 2.4, .2, -1.4, .4); B.rod([xj - 1.02, -.05, wz - 9], [xj + 1.02, -.05, wz - 9], .04, WOOD, 5);
    k.floor(xj, wz - 1.25, 2.2, 3.5, -.75, 0, 'z').floor(xj, wz - 6, 2.2, 6, -.75);
    const nb = 2 + Math.round(g.size * 2); for (let i = 0; i < nb; i++) { const s = 1 + g.r() * .25; U.inst('boat', xj + (i % 2 ? 2.5 : -2.5), -1.6 + .2 * s, wz - 5 - Math.floor(i / 2) * 3.8, s, (g.r() - .5) * .3); }
    for (let i = 0; i < 2; i++) U.inst('boat', (g.r() - .5) * 110, -1.4, wz - 22 - g.r() * (ww - 30), 1.1, g.r() * 6);
    U.hull(xj + sd * 7.5, .06, wz + 3.6, 5.6, 1.55, PI / 2 + .25, '#7b4a2b', g.pick(BOATC), { roll: .2 });
  }
  U.hut(xj - sd * (lay === 'sand' ? 16 : 7), 0, wz + (lay === 'sand' ? 12 : 8), 3.6, 2.8, 2.2, sd * PI / 2, mtn ? { wall: mix(st.stone, '#8b8578', .3), roof: st.key === 'himalaya' || st.key === 'tibetan' ? '#6f6a60' : st.roof, rise: .5, over: .3 } : { roof: st.key === 'kerala' || st.key === 'assam' ? st.roof : '#a8894f', wall: mix(st.plaster, '#b99b76', .5) });
  if (g.size > .3) lay === 'sand' ? U.stall(xj + sd * 24, 0, -8.4, 0, '#d8442f') : U.stall(xj + sd * 14, 0, -9.2, 0, '#d8442f');
  g.bench(sd * 20, -6.4, PI).bench(-sd * 24, -6.6, PI).board(sd * 8.4, 15, -sd * PI / 2);
  // boulders and reeds at the water's edge
  for (let i = 0; i < 9; i++) { const x = (g.r() - .5) * 150, d = g.r() * 3.4, s = .5 + g.r() * .8; if (Math.abs(x - xj) < 4 || canal || mtn) continue; Rk.rock(x, sh(d) + s * .2, wz - d, s * 1.2, s * .7, s, mix(set.rock, '#6f6a60', .4), g.r() * 90); }
  if (grows('grass', set) && !canal) for (let i = 0; i < (mtn ? 14 : 34); i++) { const x = (g.r() - .5) * 160, d = .5 + g.r() * 4; if (Math.abs(x - xj) > 3.2 && Math.abs(x - xv) > 3 && !(lay === 'sand' && Math.abs(x - xj - sd * 5) < 24)) U.inst('grass', x, sh(d) - .05, wz - d, 1.7 + g.r() * .9, g.r() * 6); }
  canal ? g.trees(26, 0, R + 20, { ok: (x, z) => (z > 0 && z < 5) || (z < zfar - 3 && z > zfar - 9) || z > 16 }) : g.trees(32, 6, R + 24, { ok: (x, z) => z > 1 || z < zfar - 5 });
  g.scatter(set.trees.length ? ['bush', 'grass'] : ['grass'], 30, 0, R, { ok: (x, z) => z > wz + 1 }); g.birds(7, { z: wz - ww / 2, y: 9 }); U.flush();
  const stops = canal ? [g.at(xj + sd * 5, -4.4, sd * 40, wz - ww * .4, .3), g.at(xj, wz - ww / 2, -sd * 60, wz - ww / 2, 0), g.at(xj - sd * 3, zfar - 7.5, xj + sd * 20, 10, 1.4), g.at(sd * 24, -3.9, sd * 30, wz - 2, 1.6)]
    : [lay === 'stage' ? g.at(xj, wz - 7.8, xj + sd * 14, wz - ww * .6, -.4) : lay === 'sand' ? g.at(xj + sd * 2, wz + .6, xj + sd * 21, wz - 17, -1.2) : g.at(xj, wz + .5, xj + sd * 30, wz - ww * .55, -1.2), g.at(xj + sd * 13, -4.2, xj - sd * 8, wz + 5, .8), g.at(sd * 21, -3.6, sd * 60, wz - Math.min(12, ww * .5), .4), g.at(-sd * 38, -4, xj, wz - 6, .2)];
  const start = canal ? g.at(xv, zv, xj - sd * 26, wz - ww * .55, .2) : g.at(xv, zv, xj + sd * 26, wz - Math.min(ww * .5, 24), -1);
  const bankT = mtn ? 'A mountain river is typically narrow, cold and fast. It runs over boulders and gravel that floods bring down, and its bed is usually much wider than the stream seen in the dry months.' : set.biome === 'plain' || set.relief < 60 ? 'A river in the plains usually runs between low natural banks of sand and silt, which the monsoon flood often reshapes from year to year. Villages typically stand a little above the flood line and come down to the water by footpaths.' : 'A river usually runs between natural banks of sand, silt and stones, which the monsoon flood often reshapes from year to year. Villages typically stand a little above the flood line and come down to the water by footpaths.';
  const alongT = mtn ? `Rivers that rise in the high mountains are usually fed by melting snow and ice as well as by rain, so they often run highest in summer; those of the lower hills rise and fall with the monsoon. Boats are of little use on such water, and people typically cross by footbridges.${src ? ' The place where a river is said to begin is often a spring, a pool or the foot of a glacier; the model draws only a typical mountain stream.' : ''}` : lay === 'sand' ? 'As a river falls after the rains it typically leaves bars and spreads of sand, which shift from year to year. Country boats are often drawn up on them, and nets are spread to dry.' : 'Where there is no bridge, a small landing with country boats is often the way across, and the same boats are used for fishing. In the dry season the stream may shrink to a few channels between sandbanks.';
  return { R, ground: set.ground, label: canal ? 'canal bank' : mtn ? 'mountain river bank' : undefined, ...g.stops(stops, start), see: g.tell(canal ? ['The towpath',
    ['The footbridge', 'Small bridges typically cross a canal every few kilometres, where a village road meets it. The water is let in at the headworks, so its level usually follows the irrigation season rather than the rain.'],
    ['The far bank', 'An irrigation or navigation canal usually runs straight between raised banks, with a service path along one side and often a line of trees planted for shade.'],
    ['The regulator', `Gates and regulators along a canal share the water out to smaller channels and to the fields. The model shows a typical stretch of canal in this region, not this one. ${landLine(p)}`]] : [lay === 'stage' ? 'The landing stage' : lay === 'sand' ? 'The sandbank' : 'The water\'s edge',
    ['The bank', bankT],
    ['Along the water', alongT],
    ['The reach downstream', `The model shows a typical stretch of river bank in this region, not this one. ${landLine(p)}`]]) };
}

// A "ghat" that is a pass: in the west and south the word also means the road up the escarpment. A road cut into the slope, a
// parapet of whitewashed stones, a lay-by with a shelter and a tea stall, and the real hills beyond.
function roadScene(k, p, g, o = {}) {
  const st = g.style, set = g.set, U = tools(k, g), { B, W, Rk, Gd, Pv } = U, sd = g.chance(.5) ? 1 : -1, s0 = g.ri(1, 9000), R = 92, zl = -8;
  const xr = z => 5 * Math.sin(z * .03 + .5) - 1.5, lay = z => sst(17, 9, Math.abs(z - zl)), ue = z => -4.6 - 10 * lay(z), at = (u, z) => xr(z) + sd * u;
  const hgt = (x, z) => { const u = (x - xr(z)) * sd, e = ue(z); if (u > 4.6) { const d = u - 4.6; return Math.min(d, 5) * .9 + Math.max(0, d - 5) * (.34 + .12 * fbm(x * .03, z * .03, s0)); } if (u < e) { const d = e - u; return -(Math.min(d, 4) * .22 + Math.max(0, d - 4) * .5); } return 0; };
  k.height = hgt;
  const line = (u, a = -96, b = 96, step = 6) => { const q = []; for (let z = a; z <= b + .01; z += step) q.push([at(typeof u === 'function' ? u(z) : u, z), z]); return q; };
  Pv.sheet(96, 2, (i, j) => { const z = -96 + i * 2; return [at((j - 1) * 3.6, z), .07, z, '#4b4d4f']; }, sd < 0);
  for (const s of [-1, 1]) Pv.sheet(96, 1, (i, j) => { const z = -96 + i * 2; return [at(s * (3.22 + j * .16), z), .085, z, '#e6e2d6']; }, (sd < 0) !== (s < 0));
  Gd.sheet(34, 1, (i, j) => { const z = zl - 17 + i; return [at(j ? ue(z) + .2 : -3.6, z), .055, z, mix(set.ground, '#b9ad98', .6)]; }, sd > 0);
  // the parapet on the outer edge: whitewashed stones with a dark band, and nobody walks through it
  for (let z = -90; z <= 90; z += 2.5) { const x = at(ue(z) + .5, z); W.box(x, -.3, z, .42, .95, 1.5, '#ece8dc'); B.box(x, .28, z, .45, .16, 1.52, '#2b2d2f'); }
  chain(k, line(z => ue(z) + .5, -90, 90, 3), .7, -1.5, 1.3);
  // a dry-stone revetment against the cut, blank milestones, boulders on the bank
  for (let z = 12; z <= 44; z += 3) W.box(at(4.75, z), -.2, z, .55, 1.5 + .25 * Math.sin(z), 3.05, mix(set.rock, st.stone, .5));
  for (const z of [-46, 2, 50]) { const x = at(4.1, z); W.box(x, 0, z, .22, .62, .4, '#ece8dc'); B.box(x, .62, z, .24, .16, .42, '#e0b030'); k.block(x, z, .3, .5, 0, .8); }
  for (let i = 0; i < 12; i++) { const z = (g.r() - .5) * 150, u = 6 + g.r() * 9, x = at(u, z), s = .6 + g.r() * 1.1; if (z > 10 && z < 46 && u < 7) continue; Rk.rock(x, hgt(x, z) + s * .2, z, s * 1.3, s * .8, s, mix(set.rock, dk(set.rock, .3), g.r()), g.r() * 90); U.keep(x, z, s * 1.3); }
  // the lay-by
  const uo = ue(zl), hx = at(uo + 3.1, zl - 8.5), sx = at(uo + 3, zl + 8.5), tile = st.key === 'kerala' || st.key === 'assam' || st.key === 'deccan' ? '#a8452f' : st.roof;
  U.hut(hx, 0, zl - 8.5, 4.4, 3, 2.4, sd * PI / 2, { open: 1, roof: tile, gable: 1, wall: st.plaster }).stall(sx, 0, zl + 8.5, sd * PI / 2, '#2f7f6a');
  U.bench(at(uo + 1.5, zl - 2.2), 0, zl - 2.2, -sd * PI / 2).bench(at(uo + 1.5, zl + 2.6), 0, zl + 2.6, -sd * PI / 2).board(at(-4.9, zl + 15), 0, zl + 15, sd * PI / 2 + .5);
  if (g.size > .3) U.lamp(at(uo + 1.2, zl + 5.4), 0, zl + 5.4, 4.2, 1);
  // a footpath up the bank to a seat with the view
  const zs = 16, up = [[at(4.7, zs - 6), zs - 6], [at(8, zs - 3), zs - 3], [at(11.5, zs), zs]]; drape(Gd, up, 1.3, hgt, mix(set.ground, '#b08f62', .6), .06); U.way(up, 3);
  { const x = at(12.6, zs + .4), y = hgt(x, zs + .4); W.box(x, y - .4, zs + .4, .6, .85, 1.7, mix(set.rock, st.stone, .5)); k.block(x, zs + .4, .6, 1.7, y - .4, y + .5); U.keep(x, zs, 3); }
  const off = (x, z, pad = 0) => { const u = (x - xr(z)) * sd; return u > 6.2 + pad || u < ue(z) - 2.5 - pad; };
  g.trees(set.wet || set.flora === 'forest' ? 80 : 54, 0, R + 26, { ok: (x, z) => off(x, z, 1) && U.clear(x, z, 2) }).scatter(set.trees.length ? ['bush', 'grass', 'grass'] : ['grass'], 60, 0, R, { ok: (x, z) => off(x, z) && U.clear(x, z, 1) });
  g.birds(5, { x: -sd * 30, z: -10, y: 16 }); U.flush();
  const v = at(uo + 1.7, zl), stops = [g.at(v, zl, v - sd * 70, zl - 8, -14), g.at(at(-1.6, zl + 3), zl + 3, sx, zl + 8.5, 1.5), g.at(at(1, -46), -46, at(0, -6), -6, 2.2), g.at(at(11.2, zs), zs, at(-30, -6), -6, -5)];
  return { R, ground: set.ground, label: o.label || 'ghat road', ...g.stops(stops, g.at(at(-1.2, 42), 42, at(-3, 0), -4, 1.2)), see: g.tell(['The lay-by',
    ['The tea stall', 'In the west and south of India the word ghat often means a pass through the hills, and the road that climbs it, as well as steps down to a river. Stalls and shelters usually stand where such a road has room to stop.'],
    ['The bend', 'A ghat road typically winds up the slope in loops and hairpin bends. It is usually cut into the hillside, with a bank or a retaining wall on the uphill side and whitewashed stones or a parapet on the outer edge.'],
    ['The slope above', `In the monsoon these slopes usually turn green, mist often lies on the road and small falls may run beside it. The model shows a typical hill road of this region, not this one. ${landLine(p)}`]]) };
}
ARCH.ghat = (k, p, g) => g.opens('waterfall', 'waterfalls') ? fallScene(k, p, g, { label: 'waterfall' })
  : g.opens('mountain pass', 'mountain passes', 'mountain road', 'ghat road', 'hill road', 'mountain range', 'hill station') && !g.named('river', 'nadi') ? roadScene(k, p, g, { label: g.opens('mountain range', 'hill station') ? 'hill road' : 'ghat road' }) : ghatScene(k, p, g);
ARCH['ghat:bank'] = (k, p, g) => bankScene(k, p, g);

// ---------------------------------------------------------------------------------------------------------------------------------
// DAM. The reservoir is the engine's river band on the far side, full almost to the crest; the valley below the wall is cut out of
// the ground by k.height, so the visitor on the abutment looks along the downstream face: gates between piers, the hoist bridge over
// them, the spillway chute and the nearly dry channel. Only the row's own words make it a barrage (low, gates all the way): flat
// land at the spot makes a dam lower and gives it a gate or two more, but it stays a dam in the picture, the label and the words.
// The visitor starts on the viewing platform, close to the downstream face. Some dams have a power house at the toe, some an
// intake tower in the reservoir on one side or the other.
ARCH.dam = (k, p, g) => {
  const st = g.style, set = g.set, U = tools(k, g), { B, W, Rk, Gd, Pv, Tw } = U, sd = g.chance(.5) ? 1 : -1, gx = X => sd * X;
  const real = realLand(p), barrage = says(g, 'barrage', 'barrages', 'weir', 'anicut', 'anicuts', 'anaicut', 'regulator', 'headworks'), flat = real && set.relief < 30;
  const tower = g.r(), house = !barrage && g.chance(.45);
  const R = 104, wz = -6, zu = wz - 5.5, zdn = wz + 2.5, zc = wz - 1.5, Yc = .3, Ys = -3.4, Yg = -.35, fs = .72;
  const Hd = barrage ? 6.5 : clamp(Math.round(9 + (real ? set.relief * .05 : 4) + g.size * 9), 10, 30), ng = barrage ? 9 + Math.round(g.size * 3) : 4 + Math.round(g.size * 4) + (flat ? 2 : 0), bay = 6, pier = 1.7;
  const Ws = ng * (bay + pier) + pier, Xs = Ws / 2, Xv = Xs + 5, Xa = Xv + (barrage ? 12 : 26), XL = Xa + 8, zB = zdn + fs * (Hd + Yc), zE = zB + 12;
  const CONC = mix(st.stone, '#b9b6ac', barrage ? .75 : .55), DARK = dk(CONC, .16), STEEL = '#48667a', grass = g.white(set.grass || '#6f9a4f', .8);
  const zg = zdn + 6, GX0 = Xa + 1, GX1 = Xa + 31, ZT = [zdn, zg + 10, zg + 16, zg + 22, zg + 28, zg + 34, zg + 46], inG = (X, z) => X >= GX0 && X <= GX1 && z >= zg && z <= zg + 46, ter = z => .5 * clamp(Math.floor((z - zg - 10) / 6) + 1, 0, 5);
  const vy = x => -Hd * (1 - sst(Xv, Xa, Math.abs(x)));
  const hgt = (x, z) => { const X = x * sd; if (Math.abs(x) < Xs + .6 && z > zu && z < zE) return -Hd - .7; let h = Math.min(vy(x), z < wz ? -.5 * (wz - z) : 0);
    if (z >= wz && X > Xa - 6) h += inG(X, z) ? ter(z) : 2.5 * clamp((z - zg - 7) / 30, 0, 1) * sst(Xa - 6, Xa + 1, X); return h; };
  k.height = hgt; g.river(wz, 400);
  // the wall: a crest block and a sloping face on either side of the spillway
  for (const s of [-1, 1]) { const xm = s * (Xs + XL) / 2, len = XL - Xs; W.box(xm, -4, zc, len, 4 + Yc, 8, CONC); W.box(xm, Yc, zdn - .2, len, 1, .4, CONC); B.box(xm, Yc + 1, zdn - .2, len, .1, .52, DARK); k.block(xm, zdn - .2, len, .4, Yc - .3, Yc + 1.3);
    W.sheet(14, 6, (i, j) => { const x = s * lerp(Xs + 1.2, XL, i / 14), yb = vy(x) - .8, t = j / 6; return [x, lerp(Yc, yb, t), lerp(zdn, zdn + fs * (Yc - yb), t), j % 2 ? CONC : dk(CONC, .06)]; }, s > 0); }
  W.box(0, Yc, zu + .2, 2 * XL, 1, .4, CONC); B.box(0, Yc + 1, zu + .2, 2 * XL, .1, .52, DARK); k.block(0, zu + .2, 2 * XL, .4, Yc - .3, Yc + 1.3);
  Pv.quad([-XL, Yc + .02, zdn], [XL, Yc + .02, zdn], [XL, Yc + .02, zu], [-XL, Yc + .02, zu], '#5c5e60'); k.floor(0, zc, 2 * XL, 8, Yc + .02);
  // the spillway: sill, chute and stilling basin, piers with gates between them, the bridge and the hoists
  W.box(0, -5, zu + 2, Ws, 5 + Ys, 4, CONC).box(0, Yc - .45, zc, Ws + .2, .45, 8, CONC);
  W.sheet(ng * 2, 10, (i, j) => { const t = j / 10; return [lerp(-Xs, Xs, i / (ng * 2)), lerp(Ys, -Hd, sst(0, 1, t)), lerp(zu + 4, zB, t), j % 2 ? CONC : dk(CONC, .05)]; }, true);
  W.quad([-Xs, -Hd, zE], [Xs, -Hd, zE], [Xs, -Hd, zB], [-Xs, -Hd, zB], dk(CONC, .04)).box(0, -Hd - .7, zE - .3, Ws, 1.5, .6, CONC); B.quad([-Xs, -Hd + .36, zE - .6], [Xs, -Hd + .36, zE - .6], [Xs, -Hd + .36, zB + 1.2], [-Xs, -Hd + .36, zB + 1.2], '#3f7272');
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const za = lerp(zdn, zE, i / 6), zb = lerp(zdn, zE, (i + 1) / 6), top = lerp(Ys, -Hd, sst(0, 1, clamp((za - zu - 4) / (zB - zu - 4), 0, 1))) + 1.7; W.box(s * (Xs + .6), -Hd - 1, (za + zb) / 2, 1.2, top + Hd + 1, zb - za + .02, CONC); }
  for (let i = 0; i <= ng; i++) { const xp = -Xs + pier / 2 + i * (bay + pier); W.box(xp, -Hd - 1, zc + .5, pier, Hd + 1 + Yc - .45, 10, CONC).box(xp, Yc, zu + 1.4, 1.2, 3.1, 1.5, CONC); k.block(xp, zu + 1.4, 1.2, 1.5, Yc - .2, Yc + 3.6);
    if (i < ng) { const xb = xp + (pier + bay) / 2; B.box(xb, Ys - .2, zu + 1.3, bay + .1, Yg - Ys + .2, .22, STEEL).box(xb, Ys + .9, zu + 1.45, bay, .16, .12, dk(STEEL, .25)).box(xb, Ys + 2, zu + 1.45, bay, .16, .12, dk(STEEL, .25)).box(xb, Yc + 3.5, zu + 1.4, 1.5, .7, 1.1, '#39566b'); } }
  W.box(0, Yc + 3.1, zu + 1.4, Ws + 1, .4, 2.3, DARK); U.rail([[-Xs, zdn - .25], [Xs, zdn - .25]], Yc, 1.05, IRON, { gap: 2.6 });
  if (g.size > .5 && !barrage) { const xq = -sd * Xs * .45, CR = '#d9a520'; for (const a of [-2.3, 2.3]) for (const z of [zu + 3.2, zdn - .8]) { B.box(xq + a, Yc, z, .4, 5.4, .4, CR); k.block(xq + a, z, .5, .5, Yc - .2, Yc + 5); } B.box(xq, Yc + 5.4, zc + 1.2, 5.4, .6, zdn - zu - 3.2, CR).box(xq + 1.2, Yc + 3.6, zdn - 1.6, 1.6, 1.8, 1.4, '#e9e4d2'); }
  for (let x = -XL + 7, i = 0; x < XL - 3; x += 19, i++) U.lamp(x, Yc, zu + .8, 5, Math.abs(x) < 24);
  // an intake tower out in the reservoir with its footbridge
  if (tower > .2) { const x = (tower < .62 ? -sd : sd) * (Xs + 15), z = zu - 9; W.box(x, -6, z, 4.2, 9.4, 4.2, CONC); B.box(x, 3.4, z, 5, .25, 5, DARK).box(x, 1.6, z + 2.12, 1, 1.1, .06, '#2c3940').box(x, Yc - .3, zu - 3.4, 1.5, .25, 7.2, CONC); for (const a of [-.7, .7]) B.rod([x + a, Yc + .9, zu], [x + a, Yc + .9, z + 2.1], .04, IRON, 5); Tw.tri([x - 2.5, 3.65, z + 2.5], [x + 2.5, 3.65, z + 2.5], [x, 5, z], st.roof).tri([x + 2.5, 3.65, z + 2.5], [x + 2.5, 3.65, z - 2.5], [x, 5, z], dk(st.roof, .08)).tri([x + 2.5, 3.65, z - 2.5], [x - 2.5, 3.65, z - 2.5], [x, 5, z], st.roof).tri([x - 2.5, 3.65, z - 2.5], [x - 2.5, 3.65, z + 2.5], [x, 5, z], dk(st.roof, .08)); }
  // the channel below: gravel, boulders and a thin stream from the basin
  const gravel = mix(set.rock, '#b9b29c', .6), Q = g.r() * TAU, cx = z => 3.5 * Math.sin(z * .08 + Q);
  Gd.sheet(12, 6, (i, j) => { const z = lerp(zE, 98, i / 12); return [(j / 6 * 2 - 1) * (Xv - 1.5), -Hd + .05, z, j === 0 || j === 6 ? mix(gravel, set.ground, .6) : gravel]; });
  B.sheet(22, 1, (i, j) => { const z = lerp(zE - .2, 98, i / 22); return [cx(z) + (j ? 1 : -1) * (1 + .5 * Math.sin(z * .3)), -Hd + .11, z, '#4c8585']; });
  const hx = -sd * (Xs - 3), hz = zE + 11;   // the power house, where there is one: on the valley floor beside the stream, on the bank across from the garden
  for (let i = 0; i < 16; i++) { const z = zE + 2 + g.r() * (92 - zE), x = (g.r() - .5) * 2 * (Xv - 3), s = .5 + g.r() * 1.1; if (Math.abs(x - cx(z)) < 2 || (house && Math.abs(x - hx) < 6 && Math.abs(z - hz) < 12)) continue; Rk.rock(x, -Hd + s * .2, z, s * 1.3, s * .75, s, mix(set.rock, '#8d8778', .5), g.r() * 90); }
  if (house) { const hc = mix(st.plaster, '#d9d4c6', .6), y = -Hd; W.box(hx, y - .5, hz, 8, 6.9, 13, hc); B.box(hx, y + 6.4, hz, 8.6, .3, 13.6, DARK).box(hx, y, hz, 8.3, .5, 13.3, dk(hc, .2));
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) B.box(hx + s * 4.02, y + 1.6, hz - 5 + i * 2.5, .08, 3.6, 1.2, '#2c3940'); B.box(hx, y + .5, hz + 6.52, 2.6, 3, .08, '#39566b');
    B.quad([hx - 1.6, y + .08, hz + 20], [hx + 1.6, y + .08, hz + 20], [hx + 1.6, y + .08, hz + 6.5], [hx - 1.6, y + .08, hz + 6.5], '#3f7272').quad([cx(hz + 26) - 1, y + .08, hz + 26], [cx(hz + 26) + 1, y + .08, hz + 26], [hx + 1.6, y + .08, hz + 20], [hx - 1.6, y + .08, hz + 20], '#3f7272');
    for (const [a, b] of [[-2, -9.5], [2, -9.5], [-2, -12.5], [2, -12.5]]) B.post(hx + a, y, hz + b, .09, 4.2, IRON, .07, 6); for (const b of [-9.5, -12.5]) B.rod([hx - 2.6, y + 4, hz + b], [hx + 2.6, y + 4, hz + b], .05, IRON, 5); }
  // the viewing platform at the edge of the valley and the terraced garden behind it
  { const xc = gx(Xa - 4), zp = zg + 2.5; W.box(xc, -Hd - 2, zp, 10, Hd + 2.05, 9, st.stone); k.floor(xc, zp, 10, 9, .05); k.block(xc, zp, 10, 9, -Hd - 2, -.5); U.rail([[gx(Xa + 1), zg - 1.8], [gx(Xa - 8.8), zg - 1.8], [gx(Xa - 8.8), zg + 6.8], [gx(Xa + 1), zg + 6.8]], .05, 1.05, IRON, { gap: 2.9 }); U.bench(gx(Xa - 1.6), .05, zg + 5.4, PI + sd * .9); U.keep(xc, zp, 8); }
  // the path runs along the rim of the valley, so the wall stays in view all the way down the terraces
  const xp = gx(Xa + 4.5), span = (Xa0, Xb0) => [Math.min(gx(Xa0), gx(Xb0)), Math.max(gx(Xa0), gx(Xb0))], [xa, xb] = span(Xa - 8, XL + 1.3), [xc0, xc1] = span(XL - 1.3, XL + 1.3);
  Pv.quad([xa, .06, zg + 4], [xb, .06, zg + 4], [xb, .06, zg + 1.4], [xa, .06, zg + 1.4], st.pave).quad([xc0, .06, zg + 1.4], [xc1, .06, zg + 1.4], [xc1, .06, zdn], [xc0, .06, zdn], st.pave);
  for (let i = 0; i < 6; i++) { const y = i * .5, z0 = Math.max(ZT[i], zg + 4), z1 = ZT[i + 1], [x0, x1] = span(Xa + 6.6, GX1 - .5), za = Math.max(ZT[i], zg) + .5;
    Pv.quad([xp - 1.3, y + .06, z1], [xp + 1.3, y + .06, z1], [xp + 1.3, y + .06, z0], [xp - 1.3, y + .06, z0], st.pave); Gd.quad([x0, y + .03, z1 - .3], [x1, y + .03, z1 - .3], [x1, y + .03, za], [x0, y + .03, za], grass);
    if (i) W.box(gx((GX0 + GX1) / 2), y - .9, ZT[i], GX1 - GX0, .96, .4, st.stone); if (i % 2 === 0) U.lamp(xp + sd * 1.9, y, ZT[i] + 1.4, 4.2, i === 2 && g.size > .2); else U.bench(xp + sd * 2.7, y, ZT[i] + 3, -sd * PI / 2); }
  // along the rim of the valley a dwarf wall, low enough to look over from every terrace, keeps the visitor out of the valley
  for (let i = 0; i < 6; i++) { const za = Math.max(ZT[i], zg + 7.4), zb = ZT[i + 1], y = i * .5; W.box(gx(Xa + 1.3), y - .7, (za + zb) / 2, .42, 1.12, zb - za, st.stone); B.box(gx(Xa + 1.3), y + .42, (za + zb) / 2, .54, .07, zb - za + .04, lt(st.stone, .14)); }
  k.block(gx(Xa + 1.3), zg + 26.7, .42, 38.6, -1, 3.6);
  U.way([[xp, zg], [xp, zg + 46]], 4.4).way([[gx(Xa - 8), zg + 2.7], [gx(XL), zg + 2.7], [gx(XL), zdn]], 4);
  U.hut(gx(Xa + 20), 2.5, zg + 40, 4.6, 4.6, 2.6, -sd * PI / 2, { open: 1, roof: st.roof, wall: st.plaster }).board(xp + sd * 3.4, 2.5, zg + 44.6, PI + sd * .5);
  U.sow(30, ['flower'], () => [gx(Xa + 7.4 + g.r() * 3.2), zg + 10.6 + g.r() * 34], (x, z) => ter(z), (x, z) => (z - zg - 10) % 6 > .8 && (z - zg - 10) % 6 < 5.4, .5);
  if (grows('bush', set)) for (let z = zg + 1; z < zg + 46; z += 2.3) if ((z - zg - 10 + 60) % 6 > .8) U.inst('bush', gx(GX1 - .2), ter(z), z, .85, z);
  g.trees(46, 0, R + 24, { ok: (x, z) => { const X = x * sd; return z > zdn + 3 && Math.abs(x) > Xa + 1 && !(X > GX0 - 3 && X < GX1 + 3 && z > zg - 4 && z < zg + 49) && U.clear(x, z, 2); } });
  g.scatter(set.trees.length ? ['bush', 'grass'] : ['grass'], 40, 0, R, { ok: (x, z) => z > zE + 2 && Math.abs(x) > Xv + 3 && Math.abs(x) < Xa + 30 && !inG(x * sd, z) && U.clear(x, z, 1) });
  g.birds(6, { z: zu - 40, y: 12 }); U.flush();
  // the first view is from the platform, close to the downstream face and with no railing across it: the poses stand right at the rail, between two posts
  const stops = [g.at(gx(Xa - 8.32), zg + 6.32, -sd * Xs * .3, zE + 34, -Hd * .7), g.at(gx(Xa + 2), zg + 19, 0, zdn + 3, -Hd * .4), g.at(gx(Xs + 9), zu + 1.7, -sd * 40, zu - 90, -1), g.at(-sd * 3.5, zdn - 1.3, 0, zE + 24, -Hd)];
  return { R, ground: set.ground, label: barrage ? 'barrage' : undefined, ...g.stops(stops, g.at(gx(Xa - 8.28), zg + 2.5, -sd * Xs * .25, zdn + 3 + fs * Hd * .3, -Hd * .3)), see: g.tell(['The viewing platform',
    barrage ? ['The garden above the barrage', 'A barrage is a low dam of many gates across a river in the plains. It typically stores little water: it raises the level just enough to turn part of the flow into canals, and in flood the gates are usually all opened.']
      : ['The garden above the dam', 'A dam of this kind usually closes a river valley with a wall of concrete or masonry that is thickest at the base, where the water presses hardest. The spillway gates are opened to let floods pass; for much of the year the channel below is often almost dry.'],
    ['The crest road', 'The water behind a dam typically rises during the monsoon and is drawn down through the dry months for irrigation, drinking water and often for power, so its level usually changes a good deal in the course of a year.'],
    ['Above the spillway', `Gates are usually raised and lowered by hoists on the piers or by a gantry crane that runs along the top. The model shows a typical ${barrage ? 'barrage' : 'dam'} of this region, not this one. ${landLine(p)}`]]) };
};

// ---------------------------------------------------------------------------------------------------------------------------------
// ISLAND, seen from its jetty: water on all sides. What the scene SAYS about its water comes from the row's own words only: a
// river island or a lake island when the name or the opening says so, otherwise just an island (the land data cannot tell the sea
// from a lagoon or a creek, and an island is never told of "the sea"). What is DRAWN: a river with two banks for a river island;
// open water to the horizon, with a strip of the mainland behind the visitor, where the land data has open water within three
// kilometres; a sheet of still water that fills the site for a lake island inland; a broad strip of water where nothing is known.
// The land is k.height (a rounded outline with a sloping bank); the level top carries floors, because the engine lets nobody stand
// in its water. What stands on the island follows the words too: a ruin, a fort wall, a beacon, a watch tower or bare rock when
// they say so, otherwise a big tree with a stone seat and an open shelter. Never a shrine.
ARCH.island = (k, p, g) => {
  const st = g.style, set = g.set, U = tools(k, g), { B, W, Rk, Gl, Gd, Pv, Tw } = U, sd = g.chance(.5) ? 1 : -1, Q = Array.from({ length: 4 }, () => g.r() * TAU);
  const RIV = ['river', 'rivers', 'riverine', 'nadi', 'char'], LAK = ['lake', 'lakes', 'lagoon', 'lagoons', 'backwater', 'backwaters', 'jheel', 'beel', 'tso', 'kayal', 'reservoir'];
  const water = g.named(...RIV) ? 'river' : g.named(...LAK) ? 'lake' : g.opens(...RIV) ? 'river' : g.opens(...LAK) ? 'lake' : '';
  const real = realLand(p), mode = water === 'river' ? 'river' : set.coast ? 'sea' : water === 'lake' ? 'lake' : 'river', R = 88, Yw = mode === 'lake' ? Y.water : -1.6, y0 = mode === 'lake' ? 1.57 : 0, A = 25 + Math.round(g.size * 13), Bz = 19 + Math.round(g.size * 8), zc = -8, n = 2.6, wz = R - 14, ww = 150, bed = Yw - 3;
  const kind = g.named('volcano', 'volcanic', 'barren', 'rock', 'rocks', 'rocky') || g.opens('volcano', 'volcanic') ? 'rock' : g.named('fort', 'durg', 'kot', 'qila', 'killa', 'kila') ? 'fort' : g.named('bird', 'birds', 'pakshi') ? 'tower' : g.named('light', 'lighthouse', 'beacon', 'reef') ? 'light'
    : says(g, 'ruin', 'ruins', 'ruined', 'abandoned', 'deserted') ? 'ruin' : 'grove';
  const wob = a => 1 + .07 * Math.sin(3 * a + Q[0]) + .04 * Math.sin(5 * a + Q[1]), rad = (a, s) => s * wob(a) / Math.pow(Math.pow(Math.abs(Math.cos(a)) / A, n) + Math.pow(Math.abs(Math.sin(a)) / Bz, n), 1 / n), pt = (a, s) => [Math.cos(a) * rad(a, s), zc + Math.sin(a) * rad(a, s)];
  const sOf = (x, z) => Math.pow(Math.pow(Math.abs(x) / A, n) + Math.pow(Math.abs(z - zc) / Bz, n), 1 / n) / wob(Math.atan2(z - zc, x)), isl = (x, z) => { const s = sOf(x, z); return s <= 1 ? y0 : Math.max(bed, y0 - (s - 1) * Bz * .62); };
  k.height = (x, z) => { const i = isl(x, z); if (mode === 'lake') return Math.max(i, lerp(bed, .4, sst(R - 12, R - 2, Math.hypot(x, z)))); if (z > wz || (mode === 'river' && z < wz - ww)) return 0; return Math.max(i, bed, -.5 * (mode === 'river' ? Math.min(wz - z, z - wz + ww) : wz - z)); };
  mode === 'sea' ? g.sea(wz) : mode === 'river' ? g.river(wz, ww) : g.lake(0, 0, R - 1, { shore: 0 });
  // the level top is floored in strips, the rim is sand or rock
  for (let zi = zc - Bz; zi < zc + Bz; zi += 2) { const inx = x => [zi, zi + 1, zi + 2].every(z => sOf(x, z) <= .93); if (!inx(0)) continue; let xl = 0, xr = 0; while (inx(xl - .25)) xl -= .25; while (inx(xr + .25)) xr += .25; if (xr - xl > 1) k.floor((xl + xr) / 2, zi + 1, xr - xl, 2, y0); }
  const gnd = kind === 'rock' ? '#5d574f' : set.ground, rimc = kind === 'rock' ? mix(set.rock, '#3d3935', .5) : set.shore;
  Gd.sheet(48, 3, (i, j) => { const a = i / 48 * TAU, [x, z] = pt(a, [.9, 1, 1.16, 1.5][j]); return [x, isl(x, z) + .04, z, j === 0 ? mix(rimc, gnd, .7) : j === 3 ? dk(rimc, .2) : rimc]; });
  // round a sea island the bed is drawn dark, like the engine's own sea bed: without it the square of fine ground shows through the water from above
  // (that ground rises by three tenths towards its edge, and the sheet rises with it)
  if (mode === 'sea') Gd.sheet(48, 48, (i, j) => { const x = -96 + i * 4, z = -96 + j * 4; return [x, k.height(x, z) <= bed + .25 ? bed * (1 - .3 * sst(88, 97, Math.hypot(x, z))) + .4 : bed - 3, z, '#5a6a5c']; }, true);
  // the jetty, where the visitor has just landed
  const xj = sd * 3, ze = zc + rad(PI / 2, .88), zh = ze + 15, zm = (ze - 1 + zh) / 2, deck = g.size > .55 ? '#b9b4a8' : WOOD;
  B.box(xj, y0 - .2, zm, 2.8, .22, zh - ze + 1, deck); for (let z = ze + 1.5; z <= zh; z += 3.4) for (const s of [-1, 1]) B.post(xj + s * 1.25, bed, z, .11, y0 - bed, dk(WOOD, .3), .1, 6);
  k.floor(xj, zm - 1, 2.8, zh - ze + 3, y0 + .02); U.rail([[xj - 1.3, ze + .6], [xj - 1.3, zh], [xj + 1.3, zh], [xj + 1.3, ze + .6]], y0, 1, deck === WOOD ? WOOD : IRON);
  const fb = mode === 'lake' ? .12 : .2; for (const [bx, bz, ba] of [[xj - 3.2, zh - 3.6, .1], [xj + 3.2, zh - 3.1, -.12], [xj + sd * .4, zh + 2.3, PI / 2], [xj - sd * 9.5, zh - .5, .6]].slice(0, Math.min(4, 2 + Math.round(g.size * 2.4)))) { const s = 1 + g.r() * .2; U.inst('boat', bx, Yw + fb * s, bz, s, ba + (g.r() - .5) * .2); }
  if (mode !== 'lake') for (let i = 0; i < 3; i++) { const a = g.r() * TAU, d = 52 + g.r() * 26; if (Math.sin(a) * d + zc < wz - 8 && (mode === 'sea' || Math.sin(a) * d + zc > wz - ww + 8)) U.inst('boat', Math.cos(a) * d, -1.4, zc + Math.sin(a) * d, 1.1, g.r() * 6); }
  const earth = mix(set.ground, '#b59a72', .55), way = [[xj, ze - .4], [xj * .6, zc + 9], [0, zc + 3.6]]; drape(Pv, way, 2.1, () => y0, kind === 'rock' ? mix(earth, '#55504a', .5) : earth, .05); U.way(way, 4).keep(xj, ze, 3);
  // what stands on the island
  const fz = zc - 3, plinth = () => { W.box(0, y0, fz, 9, .35, 7.4, dk(st.stone, .06)); k.floor(0, fz, 9, 7.4, y0 + .35); };
  if (kind === 'ruin') { plinth(); const c = mix(st.stone, '#8b8578', .35), yb = y0 + .35;
    for (const [x, z, w, h, d] of [[-2.4, fz - 2.9, 3.8, 2.7, .6], [3, fz - 2.9, 2.2, 1.5, .6], [-4, fz - .9, .6, 1.9, 3.4], [4, fz - 1.6, .6, .9, 2.2]]) { W.box(x, yb, z, w, h, d, c); B.box(x, yb + h, z, w * .6, .22, d * .9, dk(c, .1)); k.block(x, z, w, d, yb - .3, yb + h); }
    for (const [x, z, h] of [[-1.6, fz + 2.4, 2.5], [1.6, fz + 2.4, 1.2], [3.6, fz + 1.2, .7]]) { W.lathe(x, yb, z, [[.36, 0], [.3, h], [.01, h]], lt(c, .06), 10); k.block(x, z, .7, .7, yb - .3, yb + h); }
    U.hut(-sd * 10, y0, zc + 3, 3.6, 2.8, 2.2, sd * PI / 2, { open: 1, roof: '#a8894f' }); }
  else if (kind === 'light') { plinth(); const yb = y0 + .35, h = 7.6, WH = '#f1eee6', RD = '#c7392f';
    B.lathe(0, yb, fz, [[1, 0], [.9, h * .25], [.8, h * .5], [.7, h * .75], [.62, h]], [WH, RD, WH, RD], 14).lathe(0, yb + h, fz, [[.62, 0], [1.15, .12], [1.15, .26], [.5, .26]], '#2b2f31', 14).lathe(0, yb + h + .26, fz, [[.55, 0], [.55, .9]], '#2f4753', 10).lathe(0, yb + h + 1.16, fz, [[.7, 0], [.5, .3], [.05, .55]], RD, 10);
    Gl.lathe(0, yb + h + .36, fz, [[.05, 0], [.3, .2], [.3, .55], [.05, .7]], '#fff2bd', 8); k.block(0, fz, 2, 2, yb - .3, yb + h); if (k.lights.length < 4) k.light(0, yb + h + .6, fz, '#fff0c0', 30, 30);
    U.hut(-sd * 9.5, y0, zc + 2.5, 3.4, 2.6, 2.2, sd * PI / 2, { wall: '#e9e2d0', roof: '#7d8388', gable: 1, over: .3 }); }
  else if (kind === 'fort') { const c = mix(st.stone, '#7d7568', .3), zw = fz - 3, L = Math.min(2 * A - 16, 26);
    W.box(0, y0, zw, L, 4.2, 1.6, c); for (let x = -L / 2 + .5; x < L / 2; x += 1.7) W.box(x, y0 + 4.2, zw + .5, .8, .7, .5, c); B.box(0, y0, zw + .82, 2.3, 3, .08, '#221c18').box(0, y0 + 3, zw + .84, 2.9, .22, .1, lt(c, .12));
    W.lathe(-sd * L / 2, y0, zw, [[3.5, 0], [3.2, 5], [3.5, 5.1], [3.5, 5.8], [.01, 5.8]], c, 14); k.block(0, zw, L, 1.6, y0 - .3, y0 + 5).block(-sd * L / 2, zw, 6.4, 6.4, y0 - .3, y0 + 6); U.keep(0, zw, L / 2 + 3); }
  else if (kind === 'grove') {   // a big tree with a stone seat round its foot (a cairn where no tree grows) and an open shelter
    if (grows('tree', set)) { W.lathe(0, y0, fz, [[2.6, 0], [2.6, .5], [2.2, .5], [2.2, .56], [.01, .56]], dk(st.stone, .05), 14); U.inst('tree', 0, y0 + .5, fz, 1.4, g.r() * 6); k.block(0, fz, 4, 4, y0 - .3, y0 + 1.4); }
    else { for (let i = 0; i < 7; i++) { const a = i * 2.4, d = i ? .5 + (i % 3) * .45 : 0, s = 1.3 - i * .12; Rk.rock(Math.cos(a) * d, y0 + (i ? .3 : 1.1) * s, fz + Math.sin(a) * d, s, s * (i ? .7 : 1), s * .9, mix(set.rock, '#6f6a60', .3 + .08 * (i % 4)), i * 13); } k.block(0, fz, 3, 3, y0 - .3, y0 + 2); }
    U.hut(-sd * 9.5, y0, zc + 2.6, 4.2, 3.2, 2.3, sd * PI / 2, { open: 1, roof: st.key === 'kerala' || st.key === 'assam' ? st.roof : '#a8894f', post: '#6a4d34', wall: mix(st.plaster, '#b99b76', .5) }); }
  else if (kind === 'tower') { const x = 0, yb = y0, c = dk(WOOD, .15); for (const a of [-1.3, 1.3]) for (const b of [-1.3, 1.3]) B.post(x + a, yb, fz + b, .12, 6.3, c, .1, 6); B.box(x, yb + 4, fz, 3.4, .16, 3.4, WOOD);
    for (const a of [-1.55, 1.55]) B.box(x + a, yb + 4.16, fz, .08, .9, 3.3, WOOD).box(x, yb + 4.16, fz + a, 3.3, .9, .08, WOOD); for (let i = 0; i < 9; i++) B.box(x + 1.75, yb + .4 + i * .42, fz, .06, .06, .7, c);
    Tw.tri([x - 2.2, yb + 6.2, fz + 2.2], [x + 2.2, yb + 6.2, fz + 2.2], [x, yb + 7.4, fz], '#a8894f').tri([x + 2.2, yb + 6.2, fz + 2.2], [x + 2.2, yb + 6.2, fz - 2.2], [x, yb + 7.4, fz], '#98793f').tri([x + 2.2, yb + 6.2, fz - 2.2], [x - 2.2, yb + 6.2, fz - 2.2], [x, yb + 7.4, fz], '#a8894f').tri([x - 2.2, yb + 6.2, fz - 2.2], [x - 2.2, yb + 6.2, fz + 2.2], [x, yb + 7.4, fz], '#98793f');
    k.block(x, fz, 3.4, 3.4, yb - .3, yb + 5); U.keep(x, fz, 3.4); }
  else { for (let i = 0; i < 10; i++) { const a = g.r() * TAU, d = i ? 2 + g.r() * 5.5 : 0, h = i ? 2.2 + g.r() * 3.4 * (1 - d / 9) : 6.8, x = Math.cos(a) * d, z = fz - 1.5 + Math.sin(a) * d * .7; Rk.rock(x, y0 + h * .3, z, h * (.5 + g.r() * .25), h * .6, h * .5, mix(set.rock, '#35312e', .55 + g.r() * .2), g.r() * 90); } k.block(0, fz - 1.5, 13, 9, y0 - .3, y0 + 9); U.keep(0, fz - 1.5, 9); }
  if (kind !== 'ruin' && kind !== 'light') U.keep(0, fz, kind === 'grove' ? 5.5 : 7);
  U.bench(sd * 6.5, y0, zc + 6.5, PI - sd * .5).bench(-sd * 3.2, y0, zc - Bz * .62, PI).board(xj + sd * 2.8, y0, ze - 3.2, PI - sd * .6); if (g.size > .35 && kind !== 'rock') U.lamp(xj - sd * 2.2, y0, ze - 1.6, 4, 1);
  for (let i = 0; i < 9; i++) { const a = g.r() * TAU, [x, z] = pt(a, 1.02 + g.r() * .12), s = .5 + g.r() * (kind === 'rock' ? 1.4 : .8); if (Math.abs(x - xj) < 4 && z > zc) continue; Rk.rock(x, isl(x, z) + s * .15, z, s * 1.3, s * .7, s, mix(set.rock, '#6f6a60', .4), g.r() * 90); }
  // plants are set out by hand: the shared planter keeps off everything that lies in the engine's water
  // at the far point a boat lies drawn up on the sand among a few boulders
  const af = -PI / 2 + sd * .25, [hx0, hz0] = pt(af - sd * .22, .93), [lx, lz] = pt(af - sd * .75, 1.12); U.hull(hx0, y0 + .05, hz0, 6.2, 1.6, PI / 2 - (af - sd * .22), '#7b4a2b', g.pick(BOATC), { roll: sd * .16 });
  for (const [da, ds] of [[.2, 1.03], [.34, 1.08], [-.5, 1.05]]) { const [x, z] = pt(af + sd * da, ds), q = .6 + g.r() * .7; Rk.rock(x, isl(x, z) + q * .2, z, q * 1.3, q * .7, q, mix(set.rock, '#6f6a60', .4), g.r() * 90); }
  const start = g.at(xj, zh - 2.6, 0, fz, y0 + 3), as = sd > 0 ? PI * .96 : .04 * PI, [fx, fzz] = pt(af, .68), [gx2, gz2] = pt(as, .7);
  const stops = [g.at(xj + sd * .2, ze - 2.4, xj - sd * 6, zh + 40, Yw), kind === 'grove' ? g.at(sd * 5.2, zc + 9.6, 0, fz, y0 + 3.2) : g.at(sd * 2.6, zc + 5, 0, fz - 1, y0 + (kind === 'light' ? 4.5 : 2.4)), g.at(fx, fzz, lx, lz, Yw + .8), g.at(gx2, gz2, xj, ze + 9, y0 + .6)], poses = [start, ...stops];
  const mang = says(g, 'mangrove', 'mangroves', 'sundarbans', 'sundarban') || (p.lon > 88 && p.lat < 22.4 && p.lat > 21.3), top = () => { const a = g.r() * TAU, s = Math.sqrt(g.r()) * .86; return pt(a, s); };
  if (kind !== 'rock') { U.sow(kind === 'fort' ? 12 : 16 + Math.round(g.size * 10), set.trees, top, () => y0, (x, z, kd, pad) => !inView(poses, x, z, TALLK[kd], pad) && !(Math.abs(x) < 6.5 && Math.abs(z - fz) < 6));
    if (mang) U.sow(26, ['mangrove'], () => pt(g.r() * TAU, .92 + g.r() * .16), (x, z) => isl(x, z) - .1, (x, z, kd, pad) => !inView(poses, x, z, 1, pad) && !(Math.abs(x - xj) < 5 && z > zc)); }
  U.sow(kind === 'rock' ? 8 : 26, ['bush', 'grass', 'grass'], top, () => y0, (x, z, kd, pad) => !inView(poses, x, z, 0, pad) && !(Math.abs(x) < 5.5 && Math.abs(z - fz) < 5));
  mode === 'lake' ? g.trees(30, R + 2, R + 26) : g.trees(26, 0, R + 24, { ok: (x, z) => z > wz + 2 || (mode === 'river' && z < wz - ww - 2) });
  g.birds(kind === 'tower' ? 14 : 8, { x: -sd * 10, z: zc - 6, y: 11 }); U.flush();
  const F = { grove: [grows('tree', set) ? 'The tree and the shelter' : 'The cairn and the shelter', `Many small islands have nothing built on them but a landing, a footpath and an open shelter from sun and rain. ${grows('tree', set) ? 'A big tree with a stone seat round its foot is a usual place to wait for the boat back.' : 'Where no tree grows, a heap of stones often marks the highest point.'} The model draws such an island because the words of this sight do not say what stands on it.`],
    ruin: ['The old walls', 'Small islands were often used as retreats, look-outs or stores, and what was built on them is typically left to the trees once it falls out of use. The words of this sight speak of ruin or abandonment, so the model draws broken walls; they are not those of this island.'],
    light: ['The beacon', 'A small light on an island or a reef typically marks the safe channel for boats. Most such lights now work by themselves and are only visited for upkeep.'],
    fort: ['The fort wall', 'Island forts were typically built to command a harbour, a channel or a river crossing. Their walls usually stand right at the water\'s edge, so that no boat could land unseen.'],
    tower: ['The watch tower', 'Islands with few people are often roosting and nesting places for water birds, which are safer there from animals that hunt on land. Watch towers usually stand back from the trees the birds use.'],
    rock: ['The rocks', 'Some islands are bare rock with almost no soil: lava, or stone swept clean by wind and salt. Plants typically take hold only in cracks and hollows where a little water stays.'] }[kind];
  const far = water === 'river' ? 'A river island is typically built of the sand and silt that floods leave behind. Its shape often changes from one monsoon to the next, and the upstream end is usually the first to wear away.'
    : water === 'lake' ? 'An island in a lake or a lagoon often keeps trees and birds that the busier shore has lost, and a boat is typically the only way across.'
    : mode === 'sea' ? 'The land data shows open water at sea level within three kilometres of this spot, so the island is drawn in open water; whether that water is the open coast, a lagoon or a creek the model cannot tell. Round such an island one shore is usually more sheltered than the other, and that is typically where the boats land.'
    : 'The model does not know whether this island lies in a lake, in a river or in other water, so it is drawn in a broad strip of water. Small islands are often little more than a bank of sand or a knob of rock with a few trees.';
  return { R, ground: gnd, heightGround: kind === 'rock' ? gnd : undefined, people: Math.round(3 + 10 * g.size), ruin: kind === 'ruin' ? 1 : undefined, label: water === 'lake' ? 'lake island' : water === 'river' ? 'river island' : undefined, ...g.stops(stops, start), see: g.tell(['The landing', F, ['The far point', far], ['The quiet side', `The model shows a typical small island of this region, not this one: it knows neither how large this island is nor who lives on it. ${landLine(p)}`]]) };
};

// ---------------------------------------------------------------------------------------------------------------------------------
// BRIDGE over a river that crosses the middle of the site (the engine's river band), seen first from the near bank. The NAME of the
// sight, or else the opening words of its description, choose the kind: a suspension footbridge, a cable-stayed bridge, a steel
// truss, a stone bridge of many arches (also for a name that says Mughal, pul or aqueduct), great slabs on low piers over a narrow
// stream for a megalithic bridge, a low causeway. A row that says nothing gets a plain deck on piers with no street lamps, and is
// told that the model cannot say how its bridge is built; so is a deck whose words call it old. A sea bridge runs out over the
// engine's sea and has no far bank. A passing mention further on in the text decides nothing. The visitor walks up the approach and
// across. The one sight filed here that is a chain of shoals borrows the beach.
const BRIDGES = [['susp', ['suspension', 'hanging', 'jhula', 'jhoola', 'rope']], ['stay', ['cable', 'cable stayed', 'stayed', 'extradosed', 'sea link']], ['truss', ['rail', 'railway', 'train', 'truss', 'girder', 'steel', 'iron', 'loha', 'cantilever']],
  ['slab', ['megalithic', 'megalith', 'megaliths', 'clapper']], ['deck', ['new', 'naya', 'modern', 'road bridge', 'highway', 'expressway']], ['low', ['causeway']], ['arch', ['arch', 'arches', 'arched', 'stone', 'masonry', 'shahi', 'pul', 'pula', 'pulah', 'pullah', 'purana', 'mughal', 'aqueduct']]];
ARCH.bridge = (k, p, g) => {
  const st = g.style, set = g.set;
  if (g.named('shoal', 'shoals') || g.opens('shoal', 'shoals', 'sandbank', 'sandbanks')) return beachScene(k, p, g, { shoals: 1, label: 'chain of shoals' });
  const U = tools(k, g), { B, W, Rk, Pv } = U, sd = g.chance(.5) ? 1 : -1;
  const over = g.named('overbridge', 'flyover', 'flyovers', 'overpass');   // a bridge over a road or a railway: no water is drawn under it
  const hit = over ? null : BRIDGES.find(q => g.named(...q[1])) || (/pul+ah?$/.test(String(p.n).trim().toLowerCase()) ? ['arch'] : null) || BRIDGES.find(q => g.opens(...q[1]));
  let type = over ? (g.opens('cable stayed', 'cable', 'stayed') ? 'stay' : 'deck') : hit ? hit[0] : 'deck';
  const sea = !over && !!set.coast && (g.named('sea', 'sea link', 'harbour', 'harbor') || g.opens('sea bridge', 'sea bridges', 'sea link')); if (sea && type !== 'stay') type = 'deck';
  const slabs = type === 'slab', aqueduct = type === 'arch' && g.named('aqueduct'), old = says(g, 'old', 'purana', 'purani', 'century', 'heritage', 'historic', 'historical', 'ancient', 'colonial');
  const foot = type === 'susp' || (type === 'deck' && !sea && !over && (g.named('footbridge', 'foot', 'pedestrian') || g.opens('footbridge', 'pedestrian'))), railway = type === 'truss' && (g.named('rail', 'railway', 'train') || g.opens('rail', 'railway'));
  const unknown = type === 'deck' && !sea && !over && !foot && (!hit || old);   // nothing says how this bridge is built, or its words call a plain deck old
  const R = 104, wz = 12, ww = slabs ? 15 : Math.round(58 + g.size * 12), zf = wz - ww, wl = -1.6, CONC = mix(st.stone, '#b9b6ac', .7), DARK = dk(CONC, .14), MEG = mix(set.rock, '#8b8578', .45);
  const wd = slabs ? 2.2 : type === 'susp' ? 2.6 : foot ? 3.4 : type === 'truss' ? 7.4 : type === 'arch' ? 6.2 : type === 'low' ? 6 : 8.4 + Math.round(g.size * 2), H = slabs ? 1 : type === 'low' ? 1.05 : type === 'arch' ? 4.2 : type === 'susp' ? 3.4 : type === 'stay' ? 4.4 : 3.7;
  const Lr = H * (slabs ? 3.4 : type === 'low' ? 6 : 7.5), zN = wz + 2, zF = sea ? -1500 : zf - 2, zRl = Math.max(zF, -R - 30), L = zN - zF, zm = (zN + zF) / 2, zE = Math.max(zF, -R - 1), hAt = z => H * clamp(z > zN ? 1 - (z - zN) / Lr : z < zF ? 1 - (zF - z) / Lr : 1, 0, 1), nsp = Math.max(2, Math.round(L / 17)), zx = type === 'stay' ? zN - L * .72 : zN - (Math.floor(nsp / 2) + .5) * L / nsp;
  const wall = slabs ? MEG : type === 'arch' || type === 'susp' ? st.stone : CONC, road = slabs ? lt(MEG, .08) : type === 'arch' ? st.pave : foot ? '#a9a59a' : '#57595c', xr = wd / 2 - (type === 'arch' ? .22 : type === 'truss' ? .67 : .14), xw = xr - .6, slab = type === 'susp' ? .16 : .4;
  if (over) g.path([[-R - 6, zx], [R + 6, zx]], 8, '#57595c'); else sea ? g.sea(wz) : g.river(wz, ww);   // under a flyover a road crosses between two piers
  // the approaches: a ramp between retaining walls on either bank, with a floor to walk up and the parapet or railing of the bridge
  for (const [za, zb] of sea ? [[zN + Lr, zN]] : [[zN + Lr, zN], [zF, zF - Lr]]) { const ya = hAt(za), yb = hAt(zb), n = Math.ceil((za - zb) / 2.2);
    Pv.quad([-wd / 2, ya + .02, za], [wd / 2, ya + .02, za], [wd / 2, yb + .02, zb], [-wd / 2, yb + .02, zb], road);
    W.quad([wd / 2, -.4, za], [wd / 2, -.4, zb], [wd / 2, yb, zb], [wd / 2, ya, za], wall).quad([-wd / 2, -.4, zb], [-wd / 2, -.4, za], [-wd / 2, ya, za], [-wd / 2, yb, zb], wall);
    k.floor(0, (za + zb) / 2, wd - .5, za - zb, yb + .03, ya + .03, 'z');
    for (let j = 0; j < n; j++) { const z0 = lerp(zb, za, j / n), z1 = lerp(zb, za, (j + 1) / n), hm = Math.min(hAt(z0), hAt(z1)); if (hm > .2) k.block(0, (z0 + z1) / 2, wd, z1 - z0, -.3, hm + .3); }
    for (const s of [-1, 1]) if (type === 'arch') { W.bar([s * xr, ya, za], [s * xr, yb, zb], .44, .95, st.stone); k.block(s * xr, (za + zb) / 2, .44, za - zb, -.3, H + 1.7); W.lathe(s * xr, 0, ya < yb ? za : zb, [[.42, 0], [.42, 1.25], [.52, 1.3], [.52, 1.45], [.05, 1.8]], lt(st.stone, .06), 8); }
      else if (type !== 'low' && !slabs) U.rail([[s * xr, za], [s * xr, zb]], (x, z) => hAt(z), 1.05, IRON, { gap: 2.4 }); }
  for (const z of sea ? [zN - 1.1] : [zN - 1.1, zF + 1.1]) { W.box(0, -5, z, wd + 1.2, H + 4.94, 2.6, wall); k.block(0, z, wd + 1.2, 2.6, -.3, Math.max(H - .6, .9)); }
  // the deck, which is a floor from bank to bank
  if (slabs) { const n = Math.max(3, Math.round(L / 2.5)), Ls = L / n;   // great undressed slabs from pier to pier, each a little different, on piers of stacked stone
    for (let i = 0; i < n; i++) { const zc = zN - (i + .5) * Ls, t = .3 + g.r() * .12; W.box((g.r() - .5) * .16, H - t + .01, zc, wd * (.9 + g.r() * .16), t, Ls + .12, mix(MEG, lt(MEG, .16), g.r()), (g.r() - .5) * .07); if (i) { const z = zN - i * Ls; W.box(0, -6, z, wd * .86, H + 5.62, .95, dk(MEG, .1)).box(0, -6, z, wd * 1.1, 5.2, 1.5, dk(MEG, .16)); } } }
  else if (type !== 'arch') (type === 'susp' ? B : W).box(0, H - slab, zm, wd, slab, L, type === 'susp' ? dk(WOOD, .2) : CONC);
  if (!slabs) Pv.quad([-wd / 2 + .1, H + .02, zN], [wd / 2 - .1, H + .02, zN], [wd / 2 - .1, H + .02, zF], [-wd / 2 + .1, H + .02, zF], type === 'susp' ? '#b89a6c' : road);
  k.floor(0, (zN + zE) / 2, wd - .5, zN - zE, H + .03);
  if (type === 'deck' || type === 'stay' || type === 'low') { const gd = type === 'low' ? .3 : 1.05, top = H - slab - gd, piers = [];
    if (type === 'stay') { const Hp = 21 + g.size * 9, CAB = '#f4f1e8', ns = 6, xo = wd / 2 + 1, zp = sea ? zN - 51 : zN - L * .42, yb = H - 1, leg = t => lerp(xo - .6, .9, t);
      for (const s of [-1, 1]) { if (over) k.block(s * xo, zp, 1.7, 2.8, -.3, H); W.box(s * xo, -6, zp, 1.7, H + 5, 2.8, CONC).bar([s * (xo - .6), yb, zp], [s * .9, H + Hp, zp], 2.2, 1.3, CONC); }
      W.box(0, H - 1.6, zp, 2 * xo + 1.7, 1.2, 2.4, CONC).box(0, yb + .7 * (Hp + 1), zp, 2 * leg(.7) + 1.4, 1.1, 1.9, CONC).box(0, H + Hp - 2.4, zp, 4.8, 2.7, 2.4, CONC);
      for (const dir of [1, -1]) { const gz = sea ? 7 : Math.min(7, ((dir > 0 ? .42 : .58) * L - 3) / ns); for (const s of [-1, 1]) for (let j = 1; j <= ns; j++) { const t = .5 + .44 * j / ns; B.rod([s * (leg(t) + .6), yb + t * (Hp + 1), zp], [s * (wd / 2 - .05), H + .15, zp + dir * j * gz], .05, CAB, 5); } }
      if (sea) for (let z = zp - ns * 7 - 9; z > -470; z -= 17) piers.push(z); }
    else if (sea) for (let z = zN - 17; z > -470; z -= 17) piers.push(z); else { const n = Math.max(2, Math.round(L / (type === 'low' ? 6.5 : 17))); for (let i = 1; i < n; i++) piers.push(zN - i * L / n); }
    for (const x of foot ? [-wd * .3, wd * .3] : [-wd * .34, 0, wd * .34]) B.box(x, top, zm, .7, gd, L, DARK);
    for (const z of piers) { if (over) k.block(0, z, wd * .7 + 1.1, 1.2, -.3, top); W.box(0, -6, z, wd * .7, top + 5.5, 1.1, CONC).box(0, top - .5, z, wd + .1, .5, 1.7, CONC); for (const s of [-1, 1]) W.lathe(s * wd * .35, -6, z, [[.55, 0], [.55, top + 5.5]], CONC, 10); }
    if (type === 'low') { for (const s of [-1, 1]) for (let z = zN - .6, i = 0; z > zF; z -= 2.4, i++) B.box(s * (wd / 2 - .22), H, z, .3, .36, 1, i % 2 ? '#e9e6dc' : '#2c2f31'); }
    else { if (!foot) for (const s of [-1, 1]) B.box(s * (wd / 2 - .8), H, zm, 1.3, .1, L, '#a9a59a'); for (const s of [-1, 1]) U.rail([[s * xr, zN], [s * xr, zRl]], H, 1.05, IRON, { gap: 2.4 });
      if (!unknown) for (let z = zN - 7, i = 0; z > zE + 4; z -= 22, i++) U.lamp((i % 2 ? 1 : -1) * (wd / 2 - .42), H + .1, z, 5.4, i === 1); } }
  else if (slabs) { /* drawn above with the deck */ }
  else if (type === 'truss') { const n = Math.max(2, Math.round(L / 31)), Ls = L / n, np = 2 * Math.max(2, Math.round(Ls / 12.6)), pl = Ls / np, Ht = 6.4, ST = g.pick(['#8c3b2e', '#7f8b90', '#5f6f7a', '#40695b']), xt = wd / 2 - .22, y0 = H + .05, y1 = H + Ht;
    for (let i = 1; i < n; i++) { const z = zN - i * Ls; W.box(0, -6, z, wd + .8, H + 5, 2.4, st.stone).box(0, H - 1, z, wd + 1.4, .55, 3, lt(st.stone, .05)); for (const s of [-1, 1]) W.lathe(s * (wd / 2 + .4), -6, z, [[1.2, 0], [1.2, H + 4.4], [.1, H + 5.1]], st.stone, 4); }
    for (let i = 0; i < n; i++) { const z0 = zN - i * Ls, zc = z0 - Ls / 2, zj = j => z0 - j * pl;
      for (const s of [-1, 1]) { const x = s * xt; B.box(x, H - .4, zc, .36, .45, Ls - .2, ST).box(x, y1, zc, .36, .4, Ls - 2 * pl + .36, ST).bar([x, y0, z0 - .2], [x, y1 + .2, zj(1)], .34, .38, ST).bar([x, y1 + .2, zj(np - 1)], [x, y0, z0 - Ls + .2], .34, .38, ST);
        for (let j = 1; j < np; j++) { B.box(x, y0, zj(j), .24, Ht, .24, ST); if (j < np - 1) { const dn = j < np / 2; B.bar([x, dn ? y1 : y0, zj(j)], [x, dn ? y0 : y1, zj(j + 1)], .2, .24, ST); } } }
      for (let j = 1; j < np; j++) { B.box(0, y1 + .08, zj(j), 2 * xt, .26, .26, ST); if (j < np - 1) B.rod([-xt, y1 + .3, zj(j)], [xt, y1 + .3, zj(j + 1)], .05, ST, 4).rod([xt, y1 + .3, zj(j)], [-xt, y1 + .3, zj(j + 1)], .05, ST, 4); } }
    for (const s of [-1, 1]) U.rail([[s * xr, zN], [s * xr, zF]], H, 1.05, IRON, { gap: pl / 3 }); }
  else if (type === 'susp') { const Ht = 7.5 + g.size * 3, xc = wd / 2 + .3, ST = g.pick(['#e9e4d6', '#8c3b2e', '#6f7d84']), CB = '#3b3f42', sag = z => { const t = (zN - z) / L * 2 - 1; return H + 1.25 + (Ht - 1.45) * t * t; };
    for (const zt of [zN, zF]) { for (const s of [-1, 1]) { W.box(s * xc, -5, zt, 1.1, H + 5, 1.5, st.stone); B.box(s * xc, H, zt, .46, Ht, .5, ST); k.block(s * xc, zt, .6, .6, -.3, H + Ht); }
      B.box(0, H + Ht - .5, zt, 2 * xc + .46, .5, .46, ST).box(0, H + Ht * .62, zt, 2 * xc, .3, .3, ST).rod([-xc, H + Ht * .62 + .3, zt], [xc, H + Ht - .5, zt], .05, ST, 4).rod([xc, H + Ht * .62 + .3, zt], [-xc, H + Ht - .5, zt], .05, ST, 4); }
    for (const s of [-1, 1]) { const x = s * xc; let a = [x, H + Ht, zN]; for (let i = 1; i <= 20; i++) { const z = zN - i / 20 * L, b = [x, sag(z), z]; B.rod(a, b, .06, CB, 6); a = b; }
      for (const [zt, dir] of [[zN, 1], [zF, -1]]) { const za = zt + dir * Lr * .8; B.rod([x, H + Ht, zt], [x + s * .5, .7, za], .06, CB, 6); W.box(x + s * .5, 0, za + dir * .5, 1.3, 1, 2.4, st.stone); k.block(x + s * .5, za + dir * .5, 1.3, 2.4, -.3, 1); }
      for (let z = zN - 2; z > zF + 1; z -= 2) B.rod([x, sag(z) - .03, z], [x - s * .22, H + .05, z], .022, CB, 4);
      B.box(s * wd / 2, H - .32, zm, .12, .44, L, ST); U.rail([[s * xr, zN], [s * xr, zF]], H, 1.15, ST, { gap: 2, bars: [.26, .5, .74, .98], r: .04 }); }
    for (let z = zN - 1; z > zF; z -= 2) B.box(0, H - slab - .16, z, wd + .3, .16, .16, ST); }
  else { const n = Math.max(3, Math.round(L / 8.6)), Ls = L / n, ow = Ls - 1.7, pointed = ['nagara', 'maru', 'deccan'].includes(st.key), yb = -5, crown = H - .75 - yb, rise = pointed ? ow * .62 : ow / 2;
    for (let i = 0; i < n; i++) k.arch(0, yb, zN - (i + .5) * Ls, Ls + .02, H - .02 - yb, wd, ow, crown, st.stone, { turn: 1, round: !pointed, sp: crown - rise, solid: false });
    for (let i = 1; i < n; i++) for (const s of [-1, 1]) W.lathe(s * wd / 2, yb, zN - i * Ls, [[.95, 0], [.95, crown - rise + .4], [.08, crown - rise + 1.5]], lt(st.stone, .04), 4);
    for (const s of [-1, 1]) { W.box(s * xr, H, zm, .44, .95, L, st.stone); B.box(s * xr, H + .95, zm, .56, .1, L, dk(st.stone, .1)).box(s * (wd / 2 + .04), H - .34, zm, .1, .16, L, dk(st.stone, .12)); k.block(s * xr, zm, .44, L, H - .3, H + 1.7); } }
  // the banks: the road to the bridge, a footpath down to the water with benches, a stall, boats where the river is gentle
  const xs = sd * (slabs ? 12 : type === 'low' ? 24 : 30), zs = wz + (slabs ? 9.5 : type === 'low' ? 15 : 21), earth = mix(set.ground, '#b59a72', .55);
  g.path([[0, R + 6], [0, zN + Lr - .6]], slabs ? wd + .3 : wd + 1.2, slabs ? earth : road); if (!sea) g.path([[0, zF - Lr + .6], [0, -R - 6]], slabs ? wd + .3 : wd + 1.2, slabs ? earth : road);
  g.path([[xs, zs + 9], [xs, zs - 3], [sd * 16, wz + 3.6]], 2.2, earth).path([[xs, zs + 5.5], [sd * (wd / 2 + 1), zN + Lr + 3]], 2.2, earth);
  U.bench(sd * 19.5, 0, wz + 4.8, PI).bench(sd * 25, 0, wz + 4.5, PI - sd * .2).board(xs + sd * 2.8, 0, zs - 1.5, -sd * .5); if (!slabs) U.lamp(sd * (wd / 2 + 1.7), 0, zN + Lr + 1.2, 4.4, 1);
  if (g.size > .35) U.stall(sd * 31.5, 0, wz + 6.2, -sd * PI / 2, g.pick(['#d8442f', '#2f6f8c', '#e0b030']));
  if (over) { for (const s of [-1, 1]) for (let x = 14; x < R; x += 26) U.lamp(s * x, 0, zx + (x % 4 ? 4.8 : -4.8), 5.4, 0); }
  else if (set.relief < 60 && !set.high && !slabs) { const nb = 2 + Math.round(g.size * 2); for (let i = 0; i < nb; i++) { const s = 1 + g.r() * .3; U.inst('boat', sd * (15 + i * 6.5 + g.r() * 2), wl + .2 * s, wz - 7.8 - g.r() * 1.5, s, PI / 2 + (g.r() - .5) * .3); }
    for (let i = 0; i < 2; i++) U.inst('boat', (g.r() < .5 ? -1 : 1) * (24 + g.r() * 50), wl + .25, wz - (sea ? 30 + g.r() * 50 : ww * (.3 + g.r() * .4)), 1.2, PI / 2 + (g.r() - .5)); }
  else if (!sea) for (let i = 0; i < 14; i++) { const x = (g.r() < .5 ? -1 : 1) * (wd / 2 + 5 + g.r() * 60), z = wz - 5 - g.r() * (ww - 10), s = .7 + g.r() * 1.5; Rk.rock(x, -1.55 + s * .2, z, s * 1.4, s * .8, s * 1.1, mix(set.rock, '#8d8778', .4), g.r() * 90); }
  // no tree may stand between the visitor and the bridge, from the start or from the far bank
  const tri = (x, z, a, b, c) => { const e = (q, w) => (x - w[0]) * (q[1] - w[1]) - (q[0] - w[0]) * (z - w[1]), d1 = e(a, b), d2 = e(b, c), d3 = e(c, a); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };
  const off = x => Math.abs(x) > wd / 2 + 3.5, seen = (x, z) => tri(x, z, [xs + sd * 3, zs + 3], [0, zN + Lr + 4], [0, zf - 4]) || (!sea && tri(x, z, [-sd * 28, zf - 12], [0, zF - Lr - 4], [0, wz + 4]));
  g.trees(Math.round(34 + g.size * 14), 0, R + 24, { ok: (x, z) => off(x) && (over ? Math.abs(z - zx) > 7.5 : z > wz + 6 || z < zf - 6) && !seen(x, z) });
  g.scatter(set.trees.length ? ['grass', 'grass', 'bush'] : ['grass'], 60, 0, R, { ok: (x, z) => off(x) && (over ? Math.abs(z - zx) > 5.5 : (z > wz + .5 && z < wz + 9) || (z < zf - .5 && z > zf - 9)) });
  g.birds(7, { x: -sd * 20, z: wz - ww / 2, y: 14 }); U.flush();
  const up = type === 'stay' ? 7 : type === 'susp' || type === 'truss' ? 2.5 : 0, start = slabs ? g.at(xs, zs, -sd * 2, wz - ww * .5, .2) : type === 'low' ? g.at(xs, zs, -sd * 3, wz - ww * .4, 0) : g.at(xs, zs, -sd * 4, wz - ww * .45, H * .5 + up);
  const stops = [g.at(sd * (wd / 2 + 8), wz + 1.8, -sd * 2, wz - ww * .62, H * .35), g.at(0, zN + 4.5, 0, zN - 40, H + 1.7 + up),
    sea ? g.at(sd * (xw - .15), -44, sd * 90, -70, -1) : over ? g.at(sd * (xw - .15), zx, sd * 90, zx, -2) : g.at(sd * (xw - .15), zm, sd * 90, zm - 14, -1), sea ? g.at(-sd * (xw - .15), -(R - 10), -sd * 70, wz + 6, 1) : g.at(-sd * 25, zf - 9, 0, wz - ww * .36, H * .6)];
  const label = over ? 'flyover' : { susp: 'suspension footbridge', stay: 'cable-stayed bridge', truss: 'steel truss bridge', arch: aqueduct ? 'arched aqueduct' : 'stone arch bridge', slab: 'megalithic stone bridge', low: 'causeway', deck: sea ? 'sea bridge' : foot ? 'footbridge' : undefined }[type];
  const kindText = over ? ['On the approach', `A flyover carries a road over another road or over railway tracks, so that neither stream of traffic has to stop for the other. It is typically a row of concrete girders on piers, reached by long ramps of earth held between retaining walls.${type === 'stay' ? ' Where the gap is wide and no pier can stand in it, the deck is sometimes hung by cables from a tall pylon instead.' : ''}`] : { deck: ['On the approach', sea ? 'A sea bridge typically stands on many piers founded in the sea bed, with a longer span or two left where boats pass under. Salt, wind and waves usually make such a bridge harder to build and to keep up than one over a river.' : unknown ? 'The words of this sight do not say how its bridge is built, so the model draws the plainest kind: a deck on piers. Bridges in India range from old masonry arches and steel trusses to modern spans of concrete. Whatever the kind, the piers usually stand on foundations sunk deep below the bed, because rivers in flood often scour the bed away around them.' : 'A modern road bridge is typically a row of concrete or steel girders resting on piers, with the deck laid on top. The piers usually stand on wells or piles sunk deep below the bed, because rivers in flood often scour the bed away around them.'],
    slab: ['On the approach', 'A megalithic bridge is made of great undressed slabs of stone laid from pier to pier, with no mortar. Such bridges were typically built on old footpaths and market routes, where a stream is narrow enough for single stones to span it, and they usually have no parapet.'],
    stay: ['Under the cables', 'In a cable-stayed bridge straight cables run from a tall pylon directly to the deck and hold it up, so that a long span needs few piers in the water. The form is typical of large road bridges built in recent decades.'],
    truss: ['Under the trusses', `Many of the older bridges over large rivers are steel trusses: frames of triangles that carry a heavy load across a long span with little metal.${railway ? ' Such spans were usually built for railways, often with a road or a footway alongside or on a second level; the model draws the roadway only.' : ' Such spans were often built for railways and later for roads as well.'}`],
    susp: ['Between the towers', 'A suspension bridge hangs its deck from cables slung over a tower on either bank and anchored in the ground behind. Footbridges of this kind are often used in hill country, where a river is hard to bridge from below, and they usually sway a little underfoot.'],
    arch: ['On the approach', 'A masonry bridge typically crosses a river on many short arches, since a single stone arch spans only a few metres. The piers usually have pointed cutwaters towards the current, which part the flood and turn aside drifting wood.' + (aqueduct ? ' An aqueduct carries a channel of water across a river or a valley in the same way; the model draws it as a bridge to walk over and does not show the channel.' : '')],
    low: ['On the causeway', 'A causeway is a low crossing built only a little above the usual level of the river. In the monsoon the flood often runs over it and the crossing is typically closed until the water drops, which is why it usually has no high parapet.'] }[type];
  if (over) return { R, ground: set.ground, label, ...g.stops(stops, start), see: g.tell(['Beside the flyover', kindText,
    ['Over the crossing', 'Flyovers have typically been built in recent decades, where a busy road used to wait at a junction or at the gates of a level crossing. The ground beneath is often put to use for a road, a market or parking.'],
    ['The far end', `The model shows a typical flyover of this region, not this one, and draws it over a road: what lies under this one is not known to the model. ${landLine(p)}`]]) };
  return { R, ground: set.ground, label, ...g.stops(stops, start), see: g.tell([sea ? 'The shore beside the bridge' : 'The bank beside the bridge', kindText,
    sea ? ['Out over the water', 'From the deck of a sea bridge the shore usually shows as a low line. Tides and currents run under the spans twice a day, and fishing boats often work close to the piers.'] : ['In mid-stream', 'Rivers in most of India typically run low and clear in the dry months and high and brown with silt during the monsoon, so a bridge is usually built far longer and higher than the winter river seems to need.'],
    [sea ? 'Looking back at the land' : 'The far bank', `The model shows a typical ${label || 'bridge'} of this region, not this one. ${landLine(p)}`]]) };
};

// ---------------------------------------------------------------------------------------------------------------------------------
// SPRING: water coming out of a rock into a pool. A kund is a stone-lined pool; a hot spring has a second pool and steam (the
// engine's own mist, from a fall hidden under the ground); high in the mountains the pools are hollows ringed with stones. Plain
// sheds for changing stand to one side, the overflow leaves as a small channel, and steps climb to a ledge on the rock from which
// the whole place can be seen. Nothing sacred is drawn. A sight filed here whose description opens by calling it a waterfall
// borrows the waterfall.
function springScene(k, p, g, kund) {
  const st = g.style, set = g.set, U = tools(k, g), { B, W, Rk } = U, sd = g.chance(.5) ? 1 : -1, X = v => -sd * v, stone = st.stone;
  const hot = g.named('hot', 'thermal', 'geothermal', 'tatopani', 'tattapani') || g.opens('hot', 'thermal', 'geothermal', 'warm');
  const wild = set.biome === 'alpine' || (!kund && (!!set.high || g.opens('lake', 'pond', 'crater'))), two = hot || g.size > .45 || g.chance(.4);
  const R = 58, zr = -14.5, zp = -9.25, zc = -6.2, Hr = 3 + 4.5 * clamp((set.relief - 20) / 400, 0, 1) + g.size * 1.5, rc = mix(set.rock, '#6b6459', .35), top = g.snow ? SNOW : set.wet ? '#5f7a48' : null;
  // the pools and the run-off. The shared rules keep sheets of engine water apart, so the run-off is two straight reaches that
  // begin a step away from the pool: the water passes under a slab, as it often does. The paving is laid round them with holes
  const v2 = wild ? 10.6 : 11.7, xa = wild ? 11.2 : 12.75, kq = wild ? { kerb: false } : { kerb: stone, kt: .3, kh: .12 };
  if (wild) { g.lake(0, zp + .4, 4.7, { shore: 1 }); if (two) g.lake(X(v2), zp + 1, 3, { shore: .8 }); g.patch(X(3.5), -2.6, 30, 8.4, mix(set.ground, '#a39c8c', .55), 'ground'); }
  else { g.pond(0, zp, 9, 8.5, { kerb: stone, kt: .5, kh: .32 }); if (two) { g.pond(X(v2), zp + .5, 6, 6, { kerb: stone, kt: .5, kh: .32 }); W.box(X(6.6), 0, zp + 1, 3.6, .34, .7, stone); B.box(X(6.6), .34, zp + 1, 3.6, .02, .3, '#7fb4b8'); } g.pave(X(3.5), -6, 40, 17, st.pave); }
  g.pond(sd * xa, zc, 12, wild ? .9 : 1, kq).pond(sd * (xa + 13.8), zc, 14, wild ? .9 : 1, kq);
  if (wild) { for (const [x, w] of [[4.5, 1.2], [17.6, .9]]) Rk.rock(sd * x, .04, zc, w, .14, 1, lt(rc, .1), x); }
  else { W.box(sd * 5.9, 0, zc, 2.1, .2, 2.4, dk(stone, .08)).box(sd * 19.15, 0, zc, 1.1, .16, 2, dk(stone, .08)); k.floor(sd * 5.9, zc, 2.1, 2.4, .2).floor(sd * 19.15, zc, 1.1, 2, .17); }
  for (let i = 0; i < 5; i++) { const s = .5 + g.r() * .7; Rk.rock(sd * (xa + 21.2 + g.r() * 1.6), s * .2, zc + (g.r() - .5) * 2.4, s * 1.2, s * .7, s, mix(rc, lt(rc, .15), g.r()), g.r() * 90, top); }
  if (wild) for (const [cx, cz, r, n] of two ? [[0, zp + .4, 4.7, 15], [X(v2), zp + 1, 3, 10]] : [[0, zp + .4, 4.7, 15]]) for (let i = 0; i < n; i++) { const a = (i + g.r() * .6) / n * TAU, s = .35 + g.r() * .45, d = r + .35 + g.r() * .5; if (Math.abs(Math.sin(a)) > .9 && Math.sin(a) < 0 && cx === 0) continue; Rk.rock(cx + Math.cos(a) * d, s * .2, cz + Math.sin(a) * d, s * 1.3, s * .7, s, mix(rc, lt(rc, .2), g.r()), g.r() * 90, top); }
  g.path([[0, 37], [0, 2.4]], 2.6, wild ? mix(set.ground, '#b59a72', .5) : st.pave);
  // the rock the water comes out of: tall behind the spout, low where the ledge looks over it
  // (the boulders are only turned a little, so that none of them leans out over the pool or the ledge: the kit's rock turns by 1.7 times its shape number)
  const hx = v => v > 20.6 ? lerp(1.6, Hr * .8, sst(21, 29, v)) : v > 9 ? 1.25 : v > 3 ? lerp(Hr, 1.25, sst(3, 9, v)) : Hr * (.75 + .25 * Math.cos(v * .16)), turn = () => Math.floor(g.r() * 24) * TAU / 1.7 + (g.r() - .5) * .24;
  for (let v = -31; v <= 31; v += 2.5) { if (v > 13.6 && v < 20.6) continue; for (let row = 0; row < 2; row++) { const h = hx(v) * (.8 + g.r() * .35) * (row ? 1.35 : 1), sz = Math.max(1, h * .3), x = X(v) + (g.r() - .5) * 1.4, z = zr - .6 - sz * 1.4 - row * sz * 1.5 - g.r() * .6; Rk.rock(x, h * .3, z, Math.min(2.2 * sz, Math.max(1.6, h * .5) * (1 + g.r() * .25)), h * .58, sz, mix(rc, dk(rc, .25), g.r()), turn(), top); } }
  for (let v = 12.5; v <= 22; v += 2.3) Rk.rock(X(v), 2.4 + Hr * .15, zr - 10.4 - g.r() * 1.5, 2.6, 2.6 + Hr * .45, 2.3, mix(rc, dk(rc, .25), g.r()), g.r() * 90, top);
  Rk.rock(0, Hr * .36, zr - 2.6, 3.6, Hr * .62, 2.3, dk(rc, .12), 2 * TAU / 1.7 + .05, top);
  chain(k, [[X(-32), zr - .9], [X(13.6), zr - .9]], 1.8, -1, 30); chain(k, [[X(20.6), zr - .9], [X(32), zr - .9]], 1.8, -1, 30);
  // the spout: a plain stone trough and the jet falling from it
  B.box(0, 1.22, zr + .9, .56, .1, 2.6, dk(stone, .1)); for (const s of [-1, 1]) B.box(s * .25, 1.32, zr + .9, .08, .12, 2.6, dk(stone, .1));
  { let a = [0, 1.36, zr + 2.15]; for (let i = 1; i <= 5; i++) { const t = i / 5, b = [0, 1.36 - 1.4 * t * t, zr + 2.15 + .55 * t]; B.rod(a, b, .07 + .016 * (i - 1), '#d3ecee', 6, .07 + .016 * i); a = b; } B.rock(0, -.02, zr + 2.75, .55, .05, .45, FOAM, 2); }
  if (hot) (k.falls ||= []).push([0, -.98, -1, zr - 8.5, 5, 0]);   // the mist rises from the rock and the back of the pool, clear of the places to stand
  // steps up to a railed ledge on the rock
  const xf = X(17), zl = zr - 5.7, yl = 2.38;
  flight(U, k, xf, zr + 1.5, zr - 3.2, 1.6, 0, yl, stone); for (let j = 1; j < 4; j++) k.block(xf, lerp(zr + 1.5, zr - 3.2, (j + .5) / 4), 1.6, 4.7 / 4, -.3, yl * j / 4 + .3);
  W.box(xf, -.4, zl, 5.4, yl + .4, 5, stone); k.floor(xf, zl, 5.4, 5, yl + .06); k.block(xf, zl, 5.4, 5, -.3, yl - .3);
  U.rail([[xf + sd * .95, zl + 2.4], [xf + sd * 2.6, zl + 2.4], [xf + sd * 2.6, zl - 2.4]], yl, 1.05, wild ? WOOD : IRON).rail([[xf - sd * .95, zl + 2.4], [xf - sd * 2.6, zl + 2.4]], yl, 1.05, wild ? WOOD : IRON);
  chain(k, [[xf - sd * 3.1, zl + 2.4], [xf - sd * 3.1, zl - 3], [xf + sd * 3.1, zl - 3]], 1.2, yl - .5, 30); for (const s of [-1, 1]) k.block(xf + s * 2, zr - 1.7, 2.2, 3.2, -.3, 30);
  // sheds for changing, a slab over the run-off with a bench behind it, and the things by the way in
  for (let i = 0; i < (wild ? 1 : 2); i++) U.hut(X(21), 0, -9.6 + i * 5.2, 2.8, 2.4, 2.2, sd * PI / 2, wild ? { wall: mix(stone, '#8b8578', .3), roof: '#6f6a60', rise: .35, over: .25 } : { wall: st.plaster, roof: st.roof, gable: 1, over: .3 });
  // in the high mountains nothing but a flat stone to sit on: no lamp, no board, no benches, no stall
  if (wild) { const x = sd * 9.6, z = zc - 4.3; Rk.rock(x, .2, z, 1.1, .3, .75, lt(rc, .1), 2 * TAU / 1.7, top); k.block(x, z, 1.8, 1.2, -.3, .6); U.keep(x, z, 1.6); }
  else { U.bench(sd * 10, 0, zc - 4.4, -sd * 1.15).bench(X(-6), 0, 1.2, PI).board(sd * 3.6, 0, 9.5, -sd * .4).lamp(X(3.4), 0, 3.6, 4.2, g.size > .3); if (g.size > .2) U.bench(X(9), 0, 1.3, PI); }
  if (g.size > .5 && !wild) U.stall(X(12), 0, 10, sd * PI / 2, g.pick(['#d8442f', '#2f6f8c', '#e0b030']));
  g.trees(Math.round(18 + g.size * 10), 0, R + 22, { ok: (x, z) => z > 4.5 || Math.abs(x) > 31 || z < zr - 13 });
  g.scatter(set.trees.length ? ['bush', 'grass', 'grass', 'flower'] : ['grass'], 34, 0, R, { ok: (x, z) => z > 3.5 && Math.abs(x) > 2.5 }); g.rocks(7, 24, 54);
  g.birds(5, { z: -22, y: 13 }); U.flush();
  const stops = [g.at(sd * 1.6, wild ? -2.2 : -3.4, 0, zr, 1.1), g.at(sd * 9.2, -2.5, X(13), zp - 1.5, .3), g.at(X(16.4), -3.2, sd * 2, zr + 1, 1.2), g.at(xf + sd * 1.9, zl + 1.7, sd * 3, zp + 1, -.4)];
  const label = hot ? 'hot spring' : kund ? 'spring pool (kund)' : undefined;
  // the first view is from the end of the path, close enough for the pool to lie open under the rock
  return { R, ground: set.ground, label, ...g.stops(stops, g.at(sd * 1.2, 4.6, 0, zr, Hr * .3)), see: g.tell(['The pool below the spout',
    ['Where the water runs off', 'A spring is a place where water that has soaked into the ground comes out again, often along a crack or at the foot of a bed of rock. Its flow is usually steadier through the year than that of a stream fed by rain, and the overflow typically leaves as a small channel like this one.'],
    wild ? ['The shelter', `In the high mountains a spring pool is usually left much as it is: a hollow ringed with stones, with a simple stone shelter beside it.${hot ? ' The water of a hot spring has typically been warmed deep in the earth before it rises along a fault.' : ''}`]
      : hot ? ['The bathing pools', 'The water of a hot spring has typically been warmed deep in the earth before it rises along a fault. It is often led into stone pools for bathing, with sheds to change in; where it first comes out it can be too hot to touch, and it commonly smells of sulphur.']
      : ['The changing sheds', kund ? 'A kund is a pool or small tank, usually edged with stone. Where a spring feeds it, as in this model, the overflow typically leaves by a small channel, and plain sheds for changing often stand beside pools where people bathe.' : 'The water of a spring is often led into a stone-edged pool, so that it can be drawn or bathed in before it runs off. Plain sheds for changing typically stand beside pools where people bathe.'],
    ['The ledge on the rock', `From a little way up, a small spring can usually be taken in at a glance: the source, the pool and the run-off. The model shows a typical ${label || 'spring'} of this region, not this one. ${landLine(p)}`]]) };
}

// KUND: a sight named a kund (or tank, or tirtha) whose own words do not speak of a spring; most are known by name alone. It is drawn
// as what the word means: a stone-lined pool with steps down to the water on all four sides, sunk below the paving round it. (The
// ground of the whole site is raised by the depth of the steps, so that the water lies at the height the pond helper gives it; the
// steps are drawn rings with sloping floors over them, and the ground under them dips half a metre lower so that the engine's coarse
// mesh of it never shows through.) Three plans by the seed: a walled court with a gate, a pillared shelter at the far side, kiosks at
// the far corners with a tree on a platform. A kund that its own words call a lake or a crater (or a pond, in the mountains), and any kund high in the
// mountains, is a natural pool ringed with stones. No spout, no bathing sheds, nothing sacred; a kund whose name speaks of jauhar
// keeps the pool, the paving and the trees, and its words say only what a kund is.
function kundScene(k, p, g) {
  const st = g.style, set = g.set, U = tools(k, g), { B, W, Rk, Pv } = U, sd = g.chance(.5) ? 1 : -1, stone = st.stone, R = 58;
  const natural = set.biome === 'alpine' || !!set.high || g.opens('lake', 'crater', 'natural') || (set.biome === 'mountain' && g.opens('pond', 'ponds')), grave = g.named('jauhar', 'johar', 'sati');
  if (natural) {
    const r = 8 + g.size * 4 + g.r() * 2.5, zk = -r - 1.5, bare = set.biome === 'alpine' || !set.trees.length, earth = mix(set.ground, '#b59a72', .5), rc = mix(set.rock, '#6b6459', .3), top = g.snow ? SNOW : null, q = r + 2.6;
    g.lake(0, zk, r, { shore: 1.8, rocks: 9, reeds: bare ? 0 : 12 }).path([[sd * 3, 32], [sd * 2.6, zk + q + .4]], 2.2, earth);
    const start = g.at(sd * 3, zk + r + 8, -sd, zk - 2, .2), stops = [g.at(sd * 2.5, zk + q, -sd * 2, zk - r, .2), g.at(sd * q, zk + 1, -sd * r, zk - 2, .2), g.at(-sd * 2, zk - q, sd * 3, zk + r + 8, .6), g.at(-sd * q * .78, zk + q * .62, sd * r * .8, zk - r * .5, .2)];
    for (let i = 0; i < 12; i++) { const a = -PI / 2 + (g.r() - .5) * 3.4, d = r + 3.2 + g.r() * 6, s = .7 + g.r() * 1.5, x = Math.cos(a) * d, z = zk + Math.sin(a) * d; if ([start, ...stops].some(v => Math.hypot(x - v[0], z - v[1]) < 3.4 + s)) continue; Rk.rock(x, s * .24, z, s * 1.3, s * .8, s, mix(rc, dk(rc, .25), g.r()), g.r() * 90, top); if (s > 1) k.block(x, z, s * 1.7, s * 1.4, -.3, s); U.keep(x, z, s * 1.4); }
    { const x = sd * (q * .7 + 1.2), z = zk + q * .7 + 1.2; Rk.rock(x, .2, z, 1.1, .3, .75, lt(rc, .1), 2 * TAU / 1.7, top); k.block(x, z, 1.8, 1.2, -.3, .6); U.keep(x, z, 1.6); }   // a flat stone to sit on
    if (!bare && !grave) { U.bench(-sd * (q * .7 + 1.4), 0, zk + q * .7 + 1.6, PI - sd * .8).board(sd * 5.6, 0, zk + r + 11, -sd * .5); }
    g.trees(Math.round(16 + g.size * 8), r + 7, R + 22, { z: zk, ok: (x, z) => Math.abs(x - sd * 3) > 3 || z < zk + r }).scatter(bare ? ['grass', 'flower'] : ['bush', 'grass', 'grass', 'flower'], 36, r + 2.5, R, { z: zk, ok: (x, z) => Math.abs(x - sd * 3) > 2 || z < zk + r });
    g.birds(5, { z: zk - 12, y: 12 }); U.flush();
    return { R, ground: set.ground, label: 'kund (natural pool)', people: grave ? 3 : undefined, ...g.stops(stops, start), see: g.tell(['The near bank',
      ['The side of the pool', `The word kund means a pool: it is used for stone-lined tanks and equally for natural ponds, small lakes and hollows that hold water, as drawn here.${set.biome === 'alpine' || set.high ? ' High in the mountains such pools are typically fed by melting snow and are often frozen for much of the year.' : ''}`],
      ['The far bank', 'A small natural pool often has no stream running in or out that can be seen: it is typically fed by rain, snow or seepage, and loses its water to the air and the ground. Its level usually changes with the seasons.'],
      ['Across the water', `The model shows a typical small pool of this region, not this one: the words of this sight do not say how large its pool is or what feeds it. ${landLine(p)}`]]) };
  }
  const n = 6 + Math.round(g.size * 4) + g.ri(0, 1), rs = .2, tr = .44, T = n * rs, run = n * tr, cop = 1.2, lay = g.ri(0, 2), oblong = g.chance(.4);
  const a = (oblong ? 5.6 : 4) + g.size * 2.6 + g.r() * 1.2, b = oblong ? a * .6 : a, d1 = run + cop, band = lay === 0 ? 5 : 2.8, bandN = lay === 0 ? 5 : lay === 1 ? 6.2 : 4, d2 = d1 + band, dN = d1 + bandN, zk = -(b + d1) - 2.5, zS = zk + b + d2, zN = zk - b - dN, A = a + run, Bq = b + run, xo = a + d2;
  k.height = (x, z) => { const d = Math.max(Math.abs(x) - a, Math.abs(z - zk) - b); return d <= 0 ? -1.2 : Math.min(T, T * d / run - .5); };
  g.pond(0, zk, 2 * a, 2 * b, { kerb: false });
  // the steps: one ring of stone to a step, the lowest at the water, and a broad coping at the top
  for (let i = 0; i <= n; i++) { const d0 = i * tr, w = i === n ? cop : tr, y = i === n ? T + .05 : Math.max(.04, i * rs), c = i === n ? lt(stone, .08) : i % 2 ? stone : dk(stone, .06), h = y + 1.2;
    W.box(0, -1.2, zk - b - d0 - w / 2, 2 * (a + d0 + w), h, w, c).box(0, -1.2, zk + b + d0 + w / 2, 2 * (a + d0 + w), h, w, c).box(-(a + d0 + w / 2), -1.2, zk, w, h, 2 * (b + d0), c).box(a + d0 + w / 2, -1.2, zk, w, h, 2 * (b + d0), c); }
  k.floor(0, zk - b - run / 2, 2 * A, run, T, .05, 'z').floor(0, zk + b + run / 2, 2 * A, run, .05, T, 'z').floor(-(a + run / 2), zk, run, 2 * Bq, T, .05, 'x').floor(a + run / 2, zk, run, 2 * Bq, .05, T, 'x');
  k.floor(0, zk - Bq - cop / 2, 2 * (A + cop), cop, T + .05).floor(0, zk + Bq + cop / 2, 2 * (A + cop), cop, T + .05).floor(-(A + cop / 2), zk, cop, 2 * Bq, T + .05).floor(A + cop / 2, zk, cop, 2 * Bq, T + .05);
  // the paving round the kund and the path to it, at the height of the raised ground
  const py = T + .06, pc = st.pave, zn = zk - b - d1, zs = zk + b + d1;
  Pv.quad([-xo, py, zn], [xo, py, zn], [xo, py, zN], [-xo, py, zN], pc).quad([-xo, py, zS], [xo, py, zS], [xo, py, zs], [-xo, py, zs], pc).quad([-xo, py, zs], [-(a + d1), py, zs], [-(a + d1), py, zn], [-xo, py, zn], pc).quad([a + d1, py, zs], [xo, py, zs], [xo, py, zn], [a + d1, py, zn], pc);
  Pv.quad([-1.3, T + .09, 36], [1.3, T + .09, 36], [1.3, T + .09, zS - .05], [-1.3, T + .09, zS - .05], dk(pc, .1)); U.way([[0, 36], [0, zS]], 3.4);
  const kiosk = (x, z) => { if (st.key === 'dravida' || st.key === 'kerala') { for (const u of [-1, 1]) for (const v of [-1, 1]) W.box(x + u * 1.05, T, z + v * 1.05, .3, 2.3, .3, stone); W.box(x, T + 2.3, z, 3, .26, 3, dk(stone, .06)).box(x, T + 2.56, z, 2.4, .3, 2.4, stone); }
    else if (st.key === 'himalaya' || st.key === 'tibetan' || st.key === 'assam') U.hut(x, T, z, 2.8, 2.4, 2.2, PI, { open: 1, roof: st.roof, gable: 1, wall: st.plaster }); else { W.box(x, T, z, 2.9, .3, 2.9, dk(stone, .08)); k.chhatri(x, T + .3, z, 1.6, stone, st.plaster); }
    k.block(x, z, 2.9, 2.9, T - .2, T + 1.1); U.keep(x, z, 2.6); };
  const tx = -sd * (xo + 3.4), tz = zk + b * .2, tree = lay > 0 && grows('tree', set);
  if (lay === 0) {   // a walled court: a low wall with a coping, and two posts at the way in
    const wa = xo + .3, zw0 = zN - .3, zw1 = zS + .3, seg = (x, z, w, d) => { W.box(x, T - .3, z, w, 1.2, d, stone); B.box(x, T + .9, z, w + .14, .09, d + .14, lt(stone, .14)); k.block(x, z, w, d, T - .3, T + 1.4); };
    seg(0, zw0, 2 * wa + .45, .45); seg(-wa, (zw0 + zw1) / 2, .45, zw1 - zw0); seg(wa, (zw0 + zw1) / 2, .45, zw1 - zw0); for (const s of [-1, 1]) { seg(s * (wa + 2.1) / 2, zw1, wa - 2.1, .45); W.box(s * 2.1, T - .3, zw1, .8, 2.1, .8, stone); B.box(s * 2.1, T + 1.8, zw1, .96, .14, .96, lt(stone, .14)); W.lathe(s * 2.1, T + 1.94, zw1, [[.3, 0], [.34, .2], [.2, .42], [.02, .5]], lt(stone, .1), 10); k.block(s * 2.1, zw1, .8, .8, T - .3, T + 2.4); }
    if (!grave) for (const s of [-1, 1]) kiosk(s * (xo - 1.9), zN + 1.9);
  } else if (lay === 1) g.pavilion(0, zn - 3.3, Math.min(2 * a + 1, 10.5), 3.4, 2.8, stone, { y: T, roof: st.key === 'kerala' || st.key === 'himalaya' || st.key === 'assam' || st.key === 'bengal' ? 'hip' : 'flat', rc: st.roof, sq: st.key === 'dravida' });
  else if (!grave) for (const s of [-1, 1]) kiosk(s * (xo - 1.8), zN + 1.9);
  if (tree) { W.lathe(tx, T, tz, [[2.5, 0], [2.5, .5], [2.1, .5], [2.1, .56], [.01, .56]], dk(stone, .05), 14); U.inst('tree', tx, T + .5, tz, 1.35, g.r() * 6); k.block(tx, tz, 3.9, 3.9, T - .3, T + 1.4); U.keep(tx, tz, 4.2); }
  for (const s of [-1, 1]) { W.box(s * (A + .6), T, zs - .6, .7, .9, .7, stone); B.box(s * (A + .6), T + .9, zs - .6, .84, .1, .84, lt(stone, .14)); k.block(s * (A + .6), zs - .6, .7, .7, T - .2, T + 1.2); }   // two low piers where the steps begin
  U.lamp(sd * (a + d1 + 1.5), T, zs + 1.6, 4.2, g.size > .3); if (g.size > .35) U.lamp(-sd * (a + d1 + 1.5), T, zn - 1.6, 4.2, 0);
  if (!grave) { U.bench(sd * (a * .5 + 2), T, zs + 1.9, PI).bench(-sd * (a + d1 + 1.7), T, zk - b * .4, sd * PI / 2); if (g.size > .3) U.bench(-sd * (a * .5 + 2), T, zs + 1.9, PI); }
  U.board(-sd * 3.3, T, zS + 3.6 + (lay === 0 ? .6 : 0), sd * .45);
  const out = (x, z, pad) => (Math.abs(x) > xo + pad || z > zS + pad || z < zN - pad) && (Math.abs(x) > 2.6 || z < zS) && U.clear(x, z, pad);
  g.trees(Math.round(18 + g.size * 8), 0, R + 22, { ok: (x, z) => out(x, z, 3.2) }).scatter(['bush', 'grass', 'grass', 'flower'], 34, 0, R, { ok: (x, z) => out(x, z, 1.4) });
  g.birds(5, { z: zk - 10, y: 13 }); U.flush();
  // (the engine leaves out any tree within 6.5 m of a stop or in the first 13 m of a view, so the last stop stands off from the tree and looks past it)
  const start = lay === 0 ? g.at(sd * .5, zS - 1.4, 0, zk - b * .5, 0) : g.at(sd * .7, zS + 1.9, 0, zk - b * .5, 0);
  const stops = [g.at(-sd * 1.4, zk + b + .26, sd * 1.5, zk - b - run * .6, T * .6), g.at(sd * (a + d1 + .9), zk + b * .3, -sd * a * .6, zk - b * .6, 0),
    lay === 1 ? g.at(-sd * 1.6, zn - 3.3, sd * 2.5, zS + 6, T + .9) : g.at(-sd * 1.8, zn - 1.2, sd * 2.5, zS + 6, T + .9), tree ? g.at(-sd * (xo - 1.1), zS - 1.1, -sd * (xo - 1.6), zS - 13.1, T * .5) : g.at(-sd * (xo - 1.1), zk - b * .2, sd * a, zk + b * .6, .2)];
  return { R, ground: set.ground, label: 'kund (stone-lined pool)', people: grave ? 3 : undefined, ...g.stops(stops, start), see: g.tell(['At the water',
    ['The steps', 'A kund is a pool or small tank lined with stone. Steps typically run down to the water on its sides, so that it can be reached whether the pool is full or low; the word is used across much of northern, western and central India, for built pools like this one and for natural pools as well.'],
    [lay === 1 ? 'The shelter' : 'The far side', `Kunds are typically filled by rain, by seepage from the ground or by a spring, so the water usually stands highest after the monsoon and sinks through the dry months.${grave ? '' : ' Many are old and are often held sacred; shrines and sacred images are not shown in this model.'}`],
    [tree ? 'Beside the tree' : lay === 0 ? 'The side of the court' : 'The side of the pool', `The model shows a typical stone-lined pool of this region, not this one: the words of this sight do not say how its pool is built or what feeds it. ${landLine(p)}`]]) };
}

// The spout, the rock and the words about springs are only for a sight whose own name or opening words speak of a spring; a kund
// named without one is the stone-lined pool above.
ARCH.spring = (k, p, g) => {
  if (g.opens('waterfall', 'waterfalls')) return fallScene(k, p, g, { label: 'waterfall' });
  const kund = g.named('kund', 'kunda', 'kunds', 'kundam', 'tank', 'theertha', 'teertha', 'tirtha'), spring = says(g, 'spring', 'springs', 'hot', 'thermal', 'geothermal', 'warm', 'tatopani', 'tattapani', 'jharna', 'chashma', 'chashme', 'geyser', 'source');
  return kund && !spring ? kundScene(k, p, g) : springScene(k, p, g, kund);
};

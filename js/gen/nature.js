// Hills, viewpoints, passes, caves, forests and gardens: the 'nature' pack of the generated walk-throughs (the contract is README.md
// in this folder). These scenes live from the real land round the sight, so the horizon is kept open; where the site itself is a
// hill, a saddle or a valley floor, its shape comes from k.height. Every text is the row's own description or a statement about such
// places in general: nothing here is copied from a real sight, and no board, flag or stone carries writing.
import { T, PI, TAU, Y, parts, dk, lt, mix, pool, clean, grows } from './common.js';

const VIEW = 'The hills, plain or water beyond the site follow the real land around this place at coarse detail: one height every 600 metres.';
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, lerp = (a, b, t) => a + (b - a) * t;
const col = c => new T.Color(c), SNOW = '#eef3f6';
// smooth noise between 0 and 1 from a whole-number seed
const noise = seed => { const h = (i, j) => { let t = Math.imul(i * 374761393 + j * 668265263 ^ seed, 1274126177); t ^= t >>> 15; return (t >>> 0) / 4294967296; };
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; }; };
// a smooth line through the points (Catmull-Rom), one point every `step` metres or so
const spline = (pts, step = 1.5) => { const out = [], P = i => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) { const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2), n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let q = 0; q < n; q++) { const t = q / n, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * (b[j] - c[j]) + d[j] - a[j]) * t * t * t); out.push([f(0), f(1)]); } }
  out.push(pts[pts.length - 1].slice(0, 2)); return out; };
// how far (x, z) is from a line of points
const offLine = (L, x, z) => { let m = 1e9; for (let i = 0; i < L.length - 1; i++) { const ax = L[i][0], az = L[i][1], dx = L[i + 1][0] - ax, dz = L[i + 1][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < m) m = d; } return m; };

// the same, quickly and for many questions: how far (x, z) is from the points of L, or `far` when that is further than `far`
const near = (L, far = 3) => { const m = new Map(), f = v => Math.floor(v / far), P = []; for (let i = 0; i < L.length - 1; i++) { const n = Math.max(1, Math.ceil(Math.hypot(L[i + 1][0] - L[i][0], L[i + 1][1] - L[i][1]) / .6)); for (let q = 0; q < n; q++) P.push([lerp(L[i][0], L[i + 1][0], q / n), lerp(L[i][1], L[i + 1][1], q / n)]); } P.push(L[L.length - 1]);
  for (const p of P) { const q = f(p[0]) * 8192 + f(p[1]); m.has(q) ? m.get(q).push(p) : m.set(q, [p]); }
  return (x, z) => { let d = far * far; const i = f(x), j = f(z); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const B = m.get(a * 8192 + b); if (B) for (const p of B) { const e = (p[0] - x) * (p[0] - x) + (p[1] - z) * (p[1] - z); if (e < d) d = e; } } return Math.sqrt(d); }; };

// ---- free-form geometry as one kit call: grids, strips laid on the ground, boulders ----
const ICO = [], ico = d => ICO[d] ||= new T.IcosahedronGeometry(1, d).attributes.position.array;
function mesh() {
  const P = [], C = [], I = [], c0 = new T.Color(); let v = 0;
  const M = {
    get tris() { return I.length / 3; },
    v(x, y, z, c) { const q = c.isColor ? c : c0.set(c); P.push(x, y, z); C.push(q.r, q.g, q.b); return v++; },
    tri(a, b, c) { I.push(a, b, c); return M; },
    // (nu + 1) by (nv + 1) points f(u, v) = [x, y, z] with u and v from 0 to 1. With u along x and v along z the faces look up; flip turns them. skip(i, j) leaves a cell out.
    grid(nu, nv, f, colour, o = {}) {
      const b0 = v; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); M.v(q[0], q[1], q[2], typeof colour === 'function' ? colour(i / nu, j / nv, q) : colour); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (o.skip && o.skip(i, j)) continue; const a = b0 + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; o.flip ? I.push(a, b, c, b, d, c) : I.push(a, c, b, b, c, d); }
      return M;
    },
    // a strip w wide along a line of points, lying `lift` above the ground H: worn paths and roads
    strip(L, w, H, c, lift = .2, n = 2) {
      const b0 = v; L.forEach((q, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, rx = -(b[1] - a[1]) / l, rz = (b[0] - a[0]) / l;
        for (let j = 0; j <= n; j++) { const s = (j / n - .5) * w, x = q[0] + rx * s, z = q[1] + rz * s; M.v(x, H(x, z) + lift, z, typeof c === 'function' ? c(i / (L.length - 1), j / n) : c); } });
      for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < n; j++) { const a = b0 + i * (n + 1) + j, b = a + 1, e = a + n + 1, d = e + 1; I.push(a, b, e, b, d, e); }
      return M;
    },
    // one flat piece between four corners, turned so that it faces the way n points
    quad(a, b, c, d, colour, n) {
      const i0 = M.v(a[0], a[1], a[2], colour), i1 = M.v(b[0], b[1], b[2], colour), i2 = M.v(c[0], c[1], c[2], colour), i3 = M.v(d[0], d[1], d[2], colour), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] >= 0 ? I.push(i0, i1, i2, i0, i2, i3) : I.push(i0, i2, i1, i0, i3, i2); return M;
    },
    // a boulder: (x, y, z) is its middle, s shapes it, d is its fineness (0 angular, 2 rounded)
    rock(x, y, z, sx, sy, sz, c, s = 0, turn = 0, d = 1) {
      const A = ico(d), cs = Math.cos(turn), sn = Math.sin(turn); c0.set(c); const r = c0.r, gg = c0.g, b = c0.b;
      for (let i = 0; i < A.length; i += 3) { const a = A[i], h = A[i + 1], e = A[i + 2], n = 1 + .2 * Math.sin(a * 3.1 + s) * Math.cos(e * 2.7 + s) + .1 * Math.sin(h * 7 + s + a * 5), px = a * n * sx, pz = e * n * sz, f = .9 + .2 * ((Math.floor(i / 9) * 7 + Math.floor(s)) % 5) / 5;
        P.push(x + px * cs + pz * sn, y + h * n * sy, z - px * sn + pz * cs); C.push(r * f, gg * f, b * f); I.push(v++); }
      return M;
    },
    add(k, m = 'rock') { if (!I.length) return k; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return k.add(g, 0, 0, 0, 1, 1, 1, '#ffffff', m); }
  };
  return M;
}
// The engine draws the ground under k.height as a square of 192 m with 180 cells a side, in one colour. grid(H) gives the height of
// that drawn surface at any point (not of H itself), so that things laid on the ground lie on what is seen.
const CELL = 192 / 180;
const grid = H => (x, z) => { const u = (x + 96) / CELL, v = (z + 96) / CELL, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, x0 = i * CELL - 96, z0 = j * CELL - 96, b = H(x0 + CELL, z0), c = H(x0, z0 + CELL);
  if (fu + fv < 1) { const a = H(x0, z0); return a + (b - a) * fu + (c - a) * fv; } const d = H(x0 + CELL, z0 + CELL); return d + (c - d) * (1 - fu) + (b - d) * (1 - fv); };
// A coat of colour over that ground: a second skin on the very same cells, a few centimetres higher, only where something is painted.
// paint(x, z, y, slope, c) changes the colour c, which starts as the engine's own, and returns how strongly it painted (0 to 1).
// Where that falls to nothing the skin sinks back into the ground in the ground's own colour, so no seam shows.
function skin(k, H, base, x0, x1, z0, z1, paint, o = {}) {
  const lift = o.lift ?? .05, i0 = Math.ceil((x0 + 96) / CELL), i1 = Math.floor((x1 + 96) / CELL), j0 = Math.ceil((z0 + 96) / CELL), j1 = Math.floor((z1 + 96) / CELL), nx = i1 - i0, nz = j1 - j0, W = nx + 1, n = W * (nz + 1);
  const hs = new Float32Array(n), ws = new Float32Array(n), cs = new Float32Array(n * 3), B = col(base), M = mesh(), c = new T.Color(), ids = new Int32Array(n).fill(-1), X = i => (i0 + i) * CELL - 96, Z = j => (j0 + j) * CELL - 96;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) hs[j * W + i] = H(X(i), Z(j));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const q = j * W + i, x = X(i), z = Z(j), il = Math.max(0, i - 1), ir = Math.min(nx, i + 1), ju = Math.max(0, j - 1), jd = Math.min(nz, j + 1);
    const sl = Math.hypot((hs[j * W + ir] - hs[j * W + il]) / ((ir - il) * CELL), (hs[jd * W + i] - hs[ju * W + i]) / ((jd - ju) * CELL)), v = .93 + .1 * Math.sin(x * .2) * Math.cos(z * .17), edge = Math.min(1, Math.min(i, nx - i, j, nz - j) / 5);
    c.setRGB(B.r * v, B.g * v, B.b * v); const r0 = c.r, g0 = c.g, b0 = c.b, w = Math.min(1, paint(x, z, hs[q], sl, c)) * edge; ws[q] = w; cs[q * 3] = lerp(r0, c.r, edge); cs[q * 3 + 1] = lerp(g0, c.g, edge); cs[q * 3 + 2] = lerp(b0, c.b, edge); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * W + i; if (Math.max(ws[a], ws[a + 1], ws[a + W], ws[a + W + 1]) < .03) continue;
    for (const q of [a, a + 1, a + W, a + W + 1]) if (ids[q] < 0) ids[q] = M.v(X(q % W), hs[q] + lift * Math.min(1, ws[q] * 5), Z(Math.floor(q / W)), c.setRGB(cs[q * 3], cs[q * 3 + 1], cs[q * 3 + 2]));
    M.tri(ids[a], ids[a + W], ids[a + 1]).tri(ids[a + 1], ids[a + W], ids[a + W + 1]); }
  M.add(k, 'ground'); return M.tris;
}

// ---- furniture that can stand at any height (the helpers of g stand on y = 0). B collects the pieces, GL the glowing lamp heads. ----
const seat = (k, B, x, y, z, ry = 0, c = '#7a5a3c') => { const ax = Math.sin(ry), az = Math.cos(ry), lg = dk(c, .3); B.box(x, y + .4, z, 1.8, .07, .46, c, ry).box(x - ax * .21, y + .5, z - az * .21, 1.8, .42, .06, c, ry); for (const s of [-1, 1]) B.box(x + az * s * .75, y, z - ax * s * .75, .08, .4, .42, lg, ry);
  const q = Math.abs(ax); k.block(x, z, q > .7 ? .6 : 1.8, q > .7 ? 1.8 : .6, y, y + .9); };
const lamp = (k, B, GL, x, y, z, h = 4.2) => { B.post(x, y, z, .16, .34, '#2f3437', .1).post(x, y + .34, z, .06, h - .34, '#3a4043', .05).box(x, y + h, z, .3, .06, .3, '#2f3437'); GL.post(x, y + h + .06, z, .13, .26, '#ffcf6b', .1, 6); k.block(x, z, .3, .3, y, y + h); };
const noticeBoard = (k, B, x, y, z, ry = 0, c = '#5b4a3a') => { const ax = Math.sin(ry), az = Math.cos(ry); for (const s of [-1, 1]) B.box(x + az * s * .8, y, z - ax * s * .8, .1, 2.1, .1, c, ry); B.box(x, y + .95, z, 1.9, 1.05, .07, dk(c, .1), ry).box(x + ax * .04, y + 1.02, z + az * .04, 1.7, .9, .03, '#e7dfcc', ry).box(x, y + 2.1, z, 2.2, .07, .5, c, ry); k.block(x, z, 1.2, 1.2, y, y + 2.1); };
// a railing through the points [x, z] at heights y (a number, or a function of x and z); it stops the visitor
const rail = (k, B, pts, y, h = 1.05, c = '#4a4f52', gap = 2) => { const Yf = typeof y === 'function' ? y : () => y;
  for (let i = 0; i < pts.length - 1; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[i + 1], L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / gap)), ry = Math.atan2(x2 - x1, z2 - z1);
    for (let j = 0; j < n; j++) { const ax = x1 + (x2 - x1) * j / n, az = z1 + (z2 - z1) * j / n, bx = x1 + (x2 - x1) * (j + 1) / n, bz = z1 + (z2 - z1) * (j + 1) / n, ya = Yf(ax, az), yb = Yf(bx, bz), ym = Math.min(ya, yb), l = Math.hypot(bx - ax, bz - az);
      B.box(ax, ya - .2, az, .1, h + .2, .1, c, ry); if (j === n - 1 && i === pts.length - 2) B.box(bx, yb - .2, bz, .1, h + .2, .1, c, ry);
      for (const t of [.5, .96]) B.box((ax + bx) / 2, (ya + yb) / 2 + h * t - .04, (az + bz) / 2, .05, .07, l, c, ry);
      for (let q = 0, m = Math.ceil(l / .5); q <= m; q++) k.block(ax + (bx - ax) * q / m, az + (bz - az) * q / m, .5, .5, ym - 1, Math.max(ya, yb) + h); } }
  return B; };
// a cairn: a pile of stones about h high
const cairn = (M, x, y, z, h, c, r) => { const n = Math.max(3, Math.round(h / .34)); for (let i = 0; i < n; i++) { const t = i / n, w = h * .46 * (1 - t * .78), m = i ? 3 : 5; for (let j = 0; j < m; j++) { const a = j / m * TAU + i * 1.3, d = i ? w * .42 : w * .6; M.rock(x + Math.cos(a) * d, y + t * h + .14, z + Math.sin(a) * d, w * .52, .2 + r() * .08, w * .46, mix(c, '#ffffff', r() * .22), r() * 90, a, 0); } } M.rock(x, y + h + .06, z, h * .13, .16, h * .11, lt(c, .2), r() * 90, 0, 0); };
// strings of small plain flags between high points [x, y, z], hanging in a curve: the custom of the Himalaya. F is a parts() added as 'two'.
const FLAGS = ['#2f66b0', '#f2f0e8', '#c8392f', '#3d8a4a', '#e8b92e'];
const flagLine = (F, a, b, sag = .9, n = 11) => { const at = t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)], L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, ux = (b[0] - a[0]) / L, uz = (b[2] - a[2]) / L, nn = [-uz, 0, ux];
  for (let i = 0; i < n; i++) { const p = at(i / n), q = at((i + 1) / n); F.quad([p[0], p[1] + .015, p[2]], [q[0], q[1] + .015, q[2]], [q[0], q[1] - .015, q[2]], [p[0], p[1] - .015, p[2]], nn, '#6a6258'); const m = at((i + .5) / n), w = L / n * .36; F.quad([m[0] - ux * w, m[1], m[2] - uz * w], [m[0] + ux * w, m[1], m[2] + uz * w], [m[0] + ux * w, m[1] - .44, m[2] + uz * w], [m[0] - ux * w, m[1] - .44, m[2] - uz * w], nn, FLAGS[i % 5]); } };

// a small rain shelter: a stone floor, four posts, low walls on three sides, a seat and a pitched sheet roof. It opens towards +z (f = 1) or -z.
// B collects the solid pieces ('smooth'), S the thin sheets ('two').
const shelter = (k, B, S, x, y, z, w, d, h, c, rc, f = 1) => {
  const fy = y + .16, wc = dk(c, .06), t = .3, zb = z - f * (d / 2 - t / 2), rise = d * .3, ov = .55, e = fy + h, n = [0, 1, 0];
  B.box(x, y - .8, z, w + .7, .96, d + .7, dk(c, .16)); k.floor(x, z, w + .7, d + .7, fy);
  for (const sx of [-1, 1]) { for (const sz of [-1, 1]) B.box(x + sx * (w / 2 - .1), fy, z + sz * (d / 2 - .1), .2, h, .2, '#5e4a36'); B.box(x + sx * (w / 2 - t / 2), fy, z - f * .5, t, .95, d - 1, wc); k.block(x + sx * (w / 2 - t / 2), z - f * .5, t, d - 1, fy - 1, fy + .95); }
  B.box(x, fy, zb, w, .95, t, wc).box(x, e - .05, z, w + .2, .12, .14, '#5e4a36').box(x, fy + .4, zb + f * .42, w - 1, .07, .44, '#7a5a3c').box(x - w / 2 + .9, fy, zb + f * .42, .08, .4, .4, '#4f3b28').box(x + w / 2 - .9, fy, zb + f * .42, .08, .4, .4, '#4f3b28');
  k.block(x, zb, w, t, fy - 1, fy + .95); k.block(x, zb + f * .42, w - 1, .5, fy - 1, fy + .5);
  for (const s of [-1, 1]) { S.quad([x - w / 2 - ov, e - ov * .3, z + s * (d / 2 + ov)], [x + w / 2 + ov, e - ov * .3, z + s * (d / 2 + ov)], [x + w / 2 + ov, e + rise, z], [x - w / 2 - ov, e + rise, z], n, s > 0 ? rc : dk(rc, .12));
    S.quad([x + s * (w / 2 + .05), e, z - d / 2], [x + s * (w / 2 + .05), e, z + d / 2], [x + s * (w / 2 + .05), e + rise * .96, z], [x + s * (w / 2 + .05), e + rise * .96, z], [s, 0, 0], wc); }
  return fy;
};

// ---- peak: the last climb to a hilltop. A worn path up a knoll, a shelter on its shoulder, rocks and a cairn or a survey pillar on top. ----
function peak(k, p, g) {
  // a row named as a trek or a trail is a route, not a summit: a stretch of trail, with words that say so
  const ROUTE = ['trek', 'treks', 'trekking', 'trail', 'trails', 'hike', 'hiking'], TOP = ['peak', 'top', 'summit', 'hill', 'point', 'parvat', 'mountain', 'mount', 'tibba', 'dhar', 'betta', 'mudi', 'malai', 'glacier'];
  if (g.named(...ROUTE) && !g.named(...TOP)) return pass(k, p, g, { trail: 1 });
  const st = g.style, set = g.set, r = g.r, sd = g.chance(.5) ? 1 : -1, N = noise(g.ri(1, 99999)), alt = set.alt, ice = alt >= 5500, bare = ice || set.flora === 'none' || set.flora === 'scrub';
  const hima = st.key === 'tibetan' || (st.key === 'himalaya' && alt >= 2800), town = !ice && alt < 3200 && (g.named('hill station', 'town', 'village', 'nagar') || g.opens('hill station', 'town', 'village', 'hamlet'));
  const R = 84, zs = -12, Ht = ice ? 30 : Math.min(30, Math.round(14 + 7 * g.size + g.rg(0, 4) + Math.min(7, set.relief / 90))), D = ice ? 42 : 46, Hb = Ht * (g.chance(.6) ? g.rg(.22, .5) : 0), b2x = -sd * g.rg(27, 33), b2z = -g.rg(14, 26), pw = ice ? 2.1 : 1.75, shx = sd * 27, shz = 17, rough = ice ? 3.4 : 2;
  // the knoll: a level top a few metres across, steepest just under it, easing out to the foot; longest on the side the visitor comes from. Its height follows
  // the relief of the real land, and on most hills a second, lower top stands off to one side, so that no two outlines are the same.
  const top2 = (x, z) => { const u = Math.hypot(x - b2x, z - b2z) / 19; return u < 1 ? Hb * (1 - u * u) * (1 - u * u) : 0; };
  const H0 = (x, z) => { const dz = z - zs, d = Math.hypot(x, dz > 0 ? dz * D / 74 : dz * D / 40), t = 1.2 * Math.log(1 + Math.exp((d - 5) / 1.2)) / (D - 5); if (t >= 1) return top2(x, z); const h = Math.max(Ht * Math.pow(1 - t, pw), top2(x, z)) + (N(x / 13 + 7, z / 13) - .5) * rough * ss(.04, .3, t) * ss(1, .7, t); return ice ? Math.max(.03, h) : h; };   // under ice the level ground below is another colour and must not show through a hollow
  const Hs = H0(shx, shz) + 1, H = (x, z) => { const w = ss(11, 5.2, Math.hypot(x - shx, z - shz)); return w ? H0(x, z) * (1 - w) + Hs * w : H0(x, z); }; k.height = H;
  const rock = ice ? '#6f6a66' : st.key === 'deccan' ? '#5f5a54' : st.key === 'maru' ? '#a58a68' : ['dravida', 'kalinga', 'bengal', 'kerala'].includes(st.key) && !bare ? '#93877a' : set.rock, white = g.snow || ice, base = white ? SNOW : set.ground;
  const earth = g.white(mix(set.ground, '#a08660', .82), .6), way = spline([[sd * -3, 82], [sd * -6, 63], [sd * 1, 49], [sd * -8, 37], [sd * 2, 26], [sd * 13, 19.5], [sd * 7, 8.5], [sd * -5, 1.5], [sd * -2.6, zs + 5.4]], 1.6), side = spline([[sd * 13, 19.5], [sd * 17, 18.6], [sd * 21.5, 17.6]], 1.6);
  // colours on the ground: rock where it is steep and round the top, trodden earth on the path, the top and the shoulder, old snow high up
  const cR = col(g.white(rock, .5)), cS = col(g.white(lt(rock, .18), .6)), cE = col(earth), cW = col('#f4f7f9'), cD = col(mix(set.ground, '#39462a', .4)), cI = col('#b4c6d6'), cT = col('#d3dbe1');
  const nearWay = near(way), nearSide = near(side);
  skin(k, H, base, -62, 62, -56, 84, (x, z, y, sl, c) => { const n1 = N(x / 5 + 3, z / 5), n2 = N(x / 11 + 9, z / 11 + 4), top = Math.hypot(x, z - zs), sh = Math.hypot(x - shx, z - shz), pd = Math.min(nearWay(x, z), nearSide(x, z)); let w = 0; const lay = (a, q) => { if (a > .02) { c.lerp(q, Math.min(1, a)); w = Math.max(w, a); } };
    if (ice) { lay(ss(.5, .8, n2) * .45, cI); lay(ss(.42, .7, sl + (n1 - .5) * .5) * ss(.1, .3, y / Ht), cR); lay(ss(.5, .7, n1) * ss(.3, .6, sl), cS); lay(ss(2.2, 1, pd) * .8, cT); }
    else { if (!white && !bare) lay(ss(.5, .8, n2) * .6 * ss(0, 2, y), cD); lay(ss(.46, .8, sl + (n1 - .5) * .4), cR); lay(ss(.45, 1, y / Ht) * (.2 + n1 * .7) * ss(.2, .5, sl), cS); if (bare) lay(ss(.56, .72, n1) * .85, cS);
      if (bare && alt >= 3500 && !white) lay(ss(.62, .72, n2) * ss(.08, .3, y / Ht) * ss(.75, .5, sl), cW); lay(ss(7, 4, top) * .95, cE); lay(ss(8, 5, sh) * .9, cE); lay(ss(2.5, 1.1, pd), white ? cT : cE); }
    return w; });
  for (const q of [...way, ...side]) g.keep(q[0], q[1], 1.6);
  const M = mesh(), B = parts(), S = parts(), at = (f, d) => [Math.cos(f) * d * sd, zs - Math.sin(f) * d], stone = () => g.white(mix(rock, '#ffffff', r() * .16), .4);
  // the top: a crag of boulders on one side, the cairn or the pillar on a rock, and seats where people come up to sit
  const crag = [-.9, -.42, .06, .55, 1.02].map((f, i) => { const [x, z] = at(f + (r() - .5) * .16, 5.9 + r() * 1.1), s = (ice ? 1.5 : 1.3) + r() * .9 + (i === 2 ? .7 : 0), y = H(x, z) + s * .35; M.rock(x, y, z, s * 1.15, s * (.85 + r() * .35), s, stone(), r() * 90, r() * 6, 2); k.block(x, z, s * 1.6, s * 1.5, y - s - 1, y + s * .8); g.keep(x, z, s * 1.3); return [x, y + s * .85, z]; });
  for (let i = 0; i < 5; i++) { const [x, z] = at(2.2 + i * .5 + r() * .3, 7 + r() * 4), s = .7 + r() * .9; M.rock(x, H(x, z) + s * .25, z, s * 1.2, s * .75, s, stone(), r() * 90, r() * 6, 1); k.block(x, z, s * 1.5, s * 1.4, H(x, z) - 1, H(x, z) + s * .8); }
  const cx = sd * 1.7, cz = zs - .5, pillar = !bare && g.chance(.5), by = Ht + .5; M.rock(cx, Ht + .05, cz, 1.5, .5, 1.3, stone(), r() * 90, r() * 6, 2); k.block(cx, cz, 2.2, 2, Ht - 1, Ht + 1.6);
  if (pillar) B.box(cx, by - .1, cz, 1, .2, 1, '#b9b3a6').box(cx, by + .1, cz, .7, .16, .7, '#d9d4c8').box(cx, by + .26, cz, .44, 1, .44, '#efece4').box(cx, by + 1.26, cz, .54, .1, .54, '#8f8a80'); else cairn(M, cx, by - .08, cz, ice ? 1.2 : 1.5, g.white(lt(rock, .12), .25), r);
  if (hima && !ice && !pillar) { const top = [cx, by + 3.5, cz]; B.post(cx, by + .8, cz, .05, 2.75, '#6a5a48', .035, 6); for (const q of [crag[1], crag[3], [...at(2.5, 6.4), 0]]) flagLine(S, top, q[2] === 0 ? [q[0], H(q[0], q[1]) + .5, q[1]] : q, .7, 10); }
  if (!bare) { seat(k, B, sd * -2.8, H(sd * -2.8, zs - 3.7), zs - 3.7, PI); seat(k, B, sd * -4.3, H(sd * -4.3, zs + 1.2), zs + 1.2, sd * PI / 2); }
  // the shoulder: a shelter where the climb eases (above the trees, a ring of stones to sit behind), and a blank board
  if (bare) for (let i = 0; i < 9; i++) { const a = PI * (.1 + 1.15 * i / 8), x = shx + sd * 1.5 + Math.cos(a) * 3 * sd, z = shz - 1 - Math.sin(a) * 2.6, s = ice ? 1 + r() * .7 : .7; M.rock(x, Hs + s * .45, z, s * 1.1, s * (.8 + r() * .3), s * .9, stone(), r() * 90, a, ice ? 2 : 0); k.block(x, z, s * 1.4, s * 1.4, Hs - 1, Hs + s * 1.2); }
  else { shelter(k, B, S, shx + sd * 1.6, Hs, shz - 2.2, 4.4, 3.2, 2.2, st.stone, town ? '#a5432e' : '#3f6f52'); noticeBoard(k, B, shx + sd * 6, Hs, shz + 1.6, sd * -1.1); }
  if (!ice) noticeBoard(k, B, sd * -10.5, H(sd * -10.5, 60), 60, sd * .5);
  // rough stone steps where the path is steepest, and loose rocks on the slopes
  if (!ice) for (let i = 2; i < way.length - 1; i++) { const [x, z] = way[i], [x2, z2] = way[i + 1], dy = H(x2, z2) - H(x, z); if (dy > .5) B.box(x, H(x, z) - .12, z, 1.8, .26, .55, g.white(lt(rock, .14), .3), Math.atan2(x2 - x, z2 - z)); }
  for (let i = 0; i < (bare ? 44 : 30); i++) { const a = r() * TAU, d = 9 + r() * 46, x = Math.cos(a) * d, z = zs + 10 + Math.sin(a) * d * 1.2, s = .4 + r() * r() * (ice ? 2.2 : 1.6); if (offLine(way, x, z) < 2.8 + s || Math.hypot(x - shx, z - shz) < 8 || Math.hypot(x, z - zs) < 9 || Math.hypot(x, z) > R - 6) continue;
    M.rock(x, H(x, z) + s * .2, z, s * 1.2, s * .7, s, stone(), r() * 90, r() * 6, s > 1 ? 2 : 0); if (s > .8) { k.block(x, z, s * 1.5, s * 1.3, H(x, z) - 1, H(x, z) + s * .8); g.keep(x, z, s * 1.4); } }
  // Under ice the ground of the site is white, but the land around it is drawn in its own colours: beyond the foot of the knoll, where the ground is level,
  // the snow thins out into rock towards the edge of the site, so that the site does not end as a white square.
  if (ice && !g.snow) { const Rg = mesh(), c0 = col(SNOW), c1 = col(set.ground), cc = new T.Color(), nu = 96, nv = 7;
    Rg.grid(nu, nv, (u, v) => { const a = u * TAU, cx = Math.cos(a), cz = Math.sin(a), r1 = 96 / Math.max(Math.abs(cx), Math.abs(cz)), d = lerp(63.5, r1, v); return [cx * d, .09 * Math.min(1, v * 7), cz * d]; },
      (u, v, q) => { const sh = .93 + .1 * Math.sin(q[0] * .2) * Math.cos(q[2] * .17), w = v <= 0 ? 0 : v >= 1 ? 1 : ss(.1, .85, v + (N(q[0] / 9 + 4, q[2] / 9) - .5) * .7 * Math.min(1, v * 3, (1 - v) * 4)); return cc.copy(c0).lerp(c1, w).multiplyScalar(sh); }, { flip: true }); Rg.add(k, 'ground'); }
  M.add(k, 'rock'); B.add(k, 'smooth'); S.add(k, 'two');
  // plants by height: none on ice, grass and flowers above the trees, trees on the lower slopes only
  if (!ice && alt < 4800) { g.scatter(['grass', 'grass', 'flower'], bare ? 70 : 130, 7, 64, { z: zs + 14, s: bare ? .5 : 1 }); if (set.flora !== 'none') g.scatter('bush', bare ? 30 : 26, 10, 72, { z: zs + 12 }); }
  if (!bare) { const kinds = set.trees.filter(q => q !== 'palm' || set.trees.length < 2); g.trees(26 + Math.round(g.size * 8), 22, 70, { z: zs + 26, kinds, s: .9, ok: (x, z) => H(x, z) < Ht * .42 && H(x, z) > .5 && Math.abs(x) > 11 }); g.trees(12, 56, R + 30, { z: 0, kinds: set.trees, ok: (x, z) => H(x, z) < 1 && (z < 40 || Math.abs(x) > 16) }); }
  if (town) { const L = []; for (let i = 0; i < 12; i++) { const a = (.04 + i * .083 + r() * .03) * TAU, d = i % 3 ? R + 12 + r() * 40 : 62 + r() * 12, x = Math.cos(a) * d, z = Math.sin(a) * d, q = r() < .5 ? 0 : PI / 2; if (H(x, z) > .6 || (z < -20 && Math.abs(x) < 70) || offLine(way, x, z) < 12) continue; L.push([x, NaN, z, 1, q]); if (d < R) { k.block(x, z, q ? 5.4 : 6.4, q ? 6.4 : 5.4, -1, 5); g.keep(x, z, 6); } } k.scatter('house', L); }
  g.birds(ice ? 2 : 5, { z: zs, y: Ht + 14 });
  return {
    R, ground: ice && g.snow ? SNOW : set.ground, heightGround: ice ? SNOW : set.ground, people: ice ? 0 : bare ? 5 : undefined,   // the land around an ice top is drawn in its own colour; the snow of the site fades into it (above)
    ...g.stops([g.at(sd * -7.6, 38, sd * 2, zs, Ht * .8), g.at(shx - sd * 5.6, shz + 4.4, shx + sd * 2.2, shz - 2.4, Hs + 1.3), g.at(sd * -2.9, zs + 3, cx, cz, Ht + 1.1), g.at(sd * -1.2, zs - .6, sd * -9, zs - 200, Ht - 24)], g.at(sd * -5.5, ice ? 47 : 59, sd * 1.5, zs, Ht * .6)),
    see: g.tell(['The path up', ice ? ['The ridge', 'Tops above about 5,500 metres in the Himalaya usually stay under snow and ice all year. The model shows bare rock, snow and a cairn and no visitors: such summits are usually reached only by mountaineers.'] : bare ? ['The windbreak', 'Above the tree line there is no timber, so the usual shelter on a high path is a low ring of loose stones to sit behind, out of the wind.'] : ['The shelter', 'On hills that many people climb, a small rain shelter usually stands where the path eases, part of the way up.'],
      [pillar ? 'The survey pillar' : 'The cairn', pillar ? 'A small masonry pillar marks many Indian hilltops. Such pillars were set up as fixed points for mapping the country, usually where one hilltop can be seen from the next.' : hima && !ice ? 'Walkers often add a stone to a cairn as they pass. In the high Himalaya, strings of plain coloured flags are usually tied above it and left to fray in the wind.' : 'Walkers often add a stone to a cairn like this as they pass. On open tops it also marks the way when cloud comes down.'],
      ['The view', VIEW]])
  };
}

// ---- peak:valley: an open meadow on a valley floor. A stream under a plank bridge, a herdsman's hut with its pen, a rise to look out from. ----
function valley(k, p, g) {
  const st = g.style, set = g.set, r = g.r, sd = g.chance(.5) ? 1 : -1, N = noise(g.ri(1, 99999)), alt = set.alt, bare = set.flora === 'none' || set.flora === 'scrub', high = alt >= 1500, R = 86, melt = high && (st.key === 'himalaya' || st.key === 'tibetan');   // snow-fed streams and summer herding are a Himalayan matter
  const z0 = 15, f1 = g.rg(0, 6), f2 = g.rg(0, 6), zc = x => z0 + 4.4 * Math.sin(x * .085 + f1) + 1.7 * Math.sin(x * .2 + f2), bx = sd * -3, bump = u => u < 1 ? (1 - u * u) * (1 - u * u) : 0, hw = x => (2 + 1.6 * N(x / 9 + 5, 3.3)) * (1 - .5 * bump(Math.abs(x - bx) / 9)), ends = x => ss(55, 46, Math.abs(x));
  const bz = zc(bx), hx = sd * 14, hz = -7, kx = sd * -24, kz = -46, ax = sd * 5, az = 50;
  // the floor: nearly level, a shallow bed for the stream (the water lies where the ground dips below it), a low rise at the far end
  const H = (x, z) => { const d = Math.abs(z - zc(x)), b = ss(hw(x) + 1.5, hw(x) - .2, d) * ends(x), m = .34 + (N(x / 19 + 2, z / 19) - .5) * 1.6 * ss(11, 24, Math.abs(z - z0)) * ss(88, 70, Math.hypot(x, z)) + 4.2 * bump(Math.hypot(x - kx, z - kz) / 19) + .5 * bump(Math.hypot(x - hx - sd * 4, z - hz) / 13) + 2.6 * bump(Math.hypot(x - ax, z - az) / 22); return m * (1 - b) - .55 * b; };
  k.height = H; g.pond(0, z0, 112, 21, { kerb: false });
  const white = !!g.snow, base = white ? SNOW : set.ground, rock = set.rock, earth = g.white(mix(set.ground, '#a08660', .8), .6), gravel = g.white(mix(set.shore, '#8f8a80', .45), .5);
  const way = spline([[sd * 3, 86], [sd * 5, 66], [ax, az], [sd * 1, 36], [bx, bz + 7], [bx, bz - 7], [sd * 3, bz - 13], [hx - sd * 5, hz + 6.5]], 1.6), far = spline([[sd * 3, bz - 13], [sd * -9, -22], [kx + sd * 3, kz + 7], [kx, kz]], 1.6), nearWay = near(way), nearFar = near(far);
  const cG = col(gravel), cE = col(earth), cR = col(g.white(rock, .5)), cB = col(g.white(mix(set.ground, '#5d6a3a', .5), .6)), cF = col(bare ? set.grass : mix(set.grass, '#c9b84a', .3));
  skin(k, H, base, -66, 66, -64, 86, (x, z, y, sl, c) => { const d = Math.abs(z - zc(x)), pd = Math.min(nearWay(x, z), nearFar(x, z)), n1 = N(x / 5 + 3, z / 5); let w = 0; const lay = (a, q) => { if (a > .02) { c.lerp(q, Math.min(1, a)); w = Math.max(w, a); } };
    if (!white) bare ? lay(ss(15, 6, d) * ends(x) * .6, cF) : lay(ss(.6, .8, N(x / 14 + 9, z / 14 + 4)) * .5 * ss(6, 12, d), cF); lay(ss(hw(x) + 3.2, hw(x) + 1, d) * ends(x) * (.55 + n1 * .5), cG); lay(ss(-.02, -.3, y), cB); lay(ss(.34, .6, sl) * ss(1, 2, y), cR);
    lay(ss(2.4, 1.1, pd), white ? col('#d3dbe1') : cE); lay(ss(7.5, 4.5, Math.hypot(x - hx - sd * 3, z - hz - 2)) * .8, cE); return w; });
  for (const q of [...way, ...far]) g.keep(q[0], q[1], 1.6);
  const M = mesh(), B = parts(), S = parts(), stone = () => g.white(mix(rock, '#ffffff', r() * .16), .4), put = (x, z, s, d, sink = .25) => { M.rock(x, H(x, z) + s * sink, z, s * 1.2, s * (.6 + r() * .3), s, stone(), r() * 90, r() * 6, d); if (s > .7) { k.block(x, z, s * 1.6, s * 1.4, H(x, z) - 1, H(x, z) + s * .8); g.keep(x, z, s * 1.4); } };
  // stones in and beside the stream, and a heap of boulders at either end where it comes out of the ground and sinks away again
  for (let i = 0; i < 46; i++) { const x = -50 + r() * 100, s = .3 + r() * r() * 1.1, z = zc(x) + (r() < .5 ? -1 : 1) * (hw(x) * (.4 + r() * .9) + (s > .8 ? 1.2 : 0)); if (Math.abs(x - bx) < 3.5) continue; put(x, z, s, s > .8 ? 1 : 0, .1); }
  for (const e of [-1, 1]) for (let i = 0; i < 7; i++) { const x = e * (49 + r() * 7), s = 1 + r() * 1.5; put(x, zc(x) + (r() - .5) * 7, s, 2, .2); }
  for (let i = 0; i < 16; i++) { const a = r() * TAU, d = 20 + r() * 52, x = Math.cos(a) * d, z = Math.sin(a) * d, s = .5 + r() * r() * 1.8; if (Math.abs(z - zc(x)) < 7 || nearWay(x, z) < 2.9 || nearFar(x, z) < 2.9 || Math.hypot(x - hx, z - hz) < 12) continue; put(x, z, s, s > 1 ? 2 : 1); }
  for (let i = 0; i < 4; i++) { const a = 2.2 + i * .8 + r() * .3, s = 1 + r() * .7; put(kx + Math.cos(a) * 3.6 * sd, kz - 1 + Math.sin(a) * -3.2, s, 2); }
  // the bridge: two logs, planks across and a rail on either side
  const dy = .68, L = 2 * hw(bx) + 6.4, wood = '#7a5a3c'; for (const s of [-1, 1]) B.box(bx + s * .7, dy - .3, bz, .26, .26, L, dk(wood, .25)); for (let i = 0; i < 20; i++) B.box(bx, dy - .05, bz - L / 2 + .25 + i * (L - .5) / 19, 1.9, .07, .4, i % 3 ? wood : lt(wood, .1)); k.floor(bx, bz, 1.9, L, dy + .02);
  for (const s of [-1, 1]) { rail(k, B, [[bx + s * .95, bz - L / 2 + .3], [bx + s * .95, bz + L / 2 - .3]], dy, .95, dk(wood, .15), 2.6); for (const e of [-1, 1]) B.box(bx + s * .7, -.4, bz + e * (L / 2 - .5), .7, dy + .2, 1, g.white(lt(rock, .05), .3)); }
  // the hut: low walls of stone, timber or earth by region, a door towards the stream, a pitched roof; beside it a pen of loose stones and a wood pile
  const hy = H(hx, hz) - .1, wc = bare ? lt(rock, .04) : high ? '#6e5237' : '#b3946c', rc = bare ? '#5c5a56' : high ? '#565d63' : '#9c8552', w = 5, d = 3.8, wh = 2, e = hy + wh, rise = 1.25, ov = .5;
  k.box(hx, hy - 1, hz, w, wh + 1, d, wc, bare ? 'wall' : 'smooth'); B.box(hx, hy, hz + d / 2, 1.15, 1.7, .12, '#1d1a17').box(hx, hy + 1.7, hz + d / 2 + .04, 1.5, .14, .2, dk(wc, .3)).box(hx - 1.6, hy + .95, hz + d / 2, .6, .5, .1, '#1d1a17').box(hx, hy - .2, hz + d / 2 + .7, 1.6, .3, 1.2, g.white(lt(rock, .1), .3));
  for (const s of [-1, 1]) { S.quad([hx - w / 2 - ov, e - .12, hz + s * (d / 2 + ov)], [hx + w / 2 + ov, e - .12, hz + s * (d / 2 + ov)], [hx + w / 2 + ov, e + rise, hz], [hx - w / 2 - ov, e + rise, hz], [0, 1, 0], g.white(s > 0 ? rc : dk(rc, .12), .7)); S.quad([hx + s * w / 2, e, hz - d / 2], [hx + s * w / 2, e, hz + d / 2], [hx + s * w / 2, e + rise * .97, hz], [hx + s * w / 2, e + rise * .97, hz], [s, 0, 0], wc); }
  B.box(hx, e + rise - .06, hz, w + ov * 2 + .1, .1, .22, dk(rc, .25)); for (let i = 0; i < 10; i++) B.box(hx - sd * (w / 2 + .5), hy + .08 + Math.floor(i / 4) * .2, hz - 1.2 + (i % 4) * .22 + (Math.floor(i / 4) % 2) * .1, 1.1, .18, .18, i % 2 ? '#6b4c30' : '#8a6642'); k.block(hx - sd * (w / 2 + .5), hz - .9, 1.2, 1.2, hy - 1, hy + .8);
  const px = hx + sd * 8.5, pz = hz + 1.5; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; if (Math.abs(a - PI / 2) < .32) continue; const x = px + Math.cos(a) * 4.4, z = pz + Math.sin(a) * 3.8; M.rock(x, H(x, z) + .32, z, .62, .5 + r() * .2, .55, stone(), r() * 90, a, 0); k.block(x, z, 1.1, 1.1, H(x, z) - 1, H(x, z) + .9); } g.keep(px, pz, 5.2); g.keep(hx, hz, 5);
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, x = hx - sd * 1.5 + Math.cos(a) * .6, z = hz + 5.6 + Math.sin(a) * .6; M.rock(x, H(x, z) + .08, z, .22, .16, .2, '#5a5651', i, a, 0); } B.box(hx - sd * 1.5, H(hx - sd * 1.5, hz + 5.6) + .02, hz + 5.6, .7, .06, .7, '#2b2826', .6); g.keep(hx - sd * 1.5, hz + 5.6, 1.4);
  if (!bare) seat(k, B, kx + sd * 1.2, H(kx + sd * 1.2, kz - 2.4), kz - 2.4, PI);
  M.add(k, 'rock'); B.add(k, 'smooth'); S.add(k, 'two');
  const dry = (x, z) => Math.abs(z - zc(x)) > hw(x) + 2.4 || Math.abs(x) > 56;
  g.scatter(['flower', 'flower', 'grass'], bare ? 110 : 190, 6, 74, { ok: dry, s: bare ? .8 : 1.1 }).scatter('grass', 40, 4, 56, { z: z0, ok: (x, z) => !dry(x, z) && H(x, z) > .1, s: 1.2 }); if (set.flora !== 'none') g.scatter('bush', bare ? 16 : 22, 30, R + 6, { ok: dry });
  if (!bare) g.trees(22, 50, R + 26, { s: .95, ok: (x, z) => dry(x, z) && Math.hypot(x - kx, z - kz) > 15 && (z < 38 || Math.abs(x) > 26) });
  if (g.animal('cow')) k.scatter('cow', [[hx + sd * 8.2, NaN, hz + 1.4, 1, 1.2], [sd * -26, NaN, -6, 1, 4], [sd * -31, NaN, -10, .9, 2.2]]);
  g.birds(5, { z: -10, y: 16 });
  const ky = H(kx, kz);
  return {
    R, ground: set.ground, heightGround: set.ground, people: alt >= 3800 ? 6 : undefined,
    ...g.stops([g.at(sd * 2, 34, bx + sd * 4, bz - 14, .8), g.at(bx, bz + 2.2, bx - sd * 30, zc(bx - sd * 30) - 2, .2), g.at(hx - sd * 6.4, hz + 8.6, hx + sd * 1.5, hz, hy + 1.3), g.at(kx + sd * .6, kz + .8, kx - sd * 6, kz - 200, ky + 14)], g.at(ax, az + 1, bx + sd * 5, bz - 12, .6)),
    see: g.tell(['The meadow', ['The footbridge', melt ? 'Streams fed by snow usually run highest late in the day, when the melt of the warm hours reaches them, and lowest at dawn.' : 'Streams like this usually run full in the monsoon months and shrink to a trickle or a chain of pools by the end of the dry season.'],
      ["The herdsman's hut", melt ? 'In the Himalaya and the high hills, herders usually bring their animals up to meadows like this for the summer and go down again before the snow. A low hut and a pen of loose stones are their shelter for the season.' : 'A low hut with a pen beside it is usually the shelter of whoever grazes animals on open ground like this, by day or for a season.'],
      ['The view', VIEW]])
  };
}

// ---- garden: town gardens and parks. Three looks, chosen from the row's own words: the public park, the botanical garden, the walled garden with a water channel. ----
const GREEN = '#5f9a3c', IRON = '#2c3136', JET = '#e6f3f6';
const keepBox = (g, x, z, w, d, pad = .4) => { const n = Math.max(1, Math.round(Math.max(w, d) / Math.min(w, d))), ax = w > d; for (let i = 0; i < n; i++) { const t = (i + .5) / n - .5; g.keep(x + (ax ? t * w : 0), z + (ax ? 0 : t * d), Math.min(w, d) / 2 + pad); } };
// a flower bed at any height: soil in B, flowers into the list F (one scatter for all the beds of a scene)
const bedAt = (g, B, F, x, y, z, w, d, n, soil = '#6b4f38') => { B.box(x, y, z, w, .1, d, g.white(soil, .5)); for (let i = 0; i < n; i++) F.push([x + (g.r() - .5) * (w - .5), y + .1, z + (g.r() - .5) * (d - .5), .9 + g.r() * .7, g.r() * 6]); keepBox(g, x, z, w, d); };
// a blank tag on a stake, as botanical gardens label their plants (never any writing)
const tag = (B, x, y, z, ry = 0) => B.box(x, y, z, .035, .5, .035, '#4a4038').box(x, y + .36, z, .34, .22, .025, '#f3f1e8', ry);
// the front of a town garden: iron railings on a dwarf wall, two gate piers with lamps, the leaves of the gate standing open
function front(k, B, GL, WX, ZF, c) {
  const gw = 5, px = gw / 2 + .6;
  for (const s of [-1, 1]) {
    const x1 = s * (px + .6), x2 = s * WX, L = Math.abs(x2 - x1), xm = (x1 + x2) / 2, n = Math.round(L / .5), m = Math.max(1, Math.round(L / 8));
    B.box(xm, 0, ZF, L, .55, .44, c).box(xm, .55, ZF, L + .06, .09, .52, lt(c, .14)); for (let i = 0; i <= n; i++) B.box(x1 + (x2 - x1) * i / n, .64, ZF, .045, i % 2 ? 1.2 : 1.34, .045, IRON); for (const y of [.82, 1.72]) B.box(xm, y, ZF, L, .05, .05, IRON);
    for (let i = 1; i <= m; i++) { const x = x1 + (x2 - x1) * i / m; B.box(x, 0, ZF, .56, 2.1, .56, c).box(x, 2.1, ZF, .72, .14, .72, lt(c, .14)); } k.block(xm, ZF, L, .6, 0, 2.1);
    B.box(s * px, 0, ZF, 1.2, 3.5, 1.2, c).box(s * px, 0, ZF, 1.4, .5, 1.4, dk(c, .08)).box(s * px, 3.5, ZF, 1.5, .2, 1.5, lt(c, .14)).box(s * px, 3.7, ZF, .9, .16, .9, c).post(s * px, 3.86, ZF, .06, .34, IRON, .05, 6); GL.post(s * px, 4.2, ZF, .2, .36, '#ffd98a', .16, 8); k.block(s * px, ZF, 1.4, 1.4, 0, 4);
    const f = 1.2, dx = -s * Math.cos(f), dz = -Math.sin(f), ry = Math.atan2(-dz, dx), hx = s * gw / 2, at = t => [hx + dx * t, ZF + dz * t];
    for (const y of [.15, 1.1, 2.1]) { const [x, z] = at(1.2); B.box(x, y, z, 2.4, .06, .05, IRON, ry); } for (let i = 0; i <= 10; i++) { const [x, z] = at(.05 + i * .23); B.box(x, .15, z, .04, i % 5 ? 2 : 2.3, .04, IRON, ry); } k.block(at(1.2)[0], at(1.2)[1], .5, 2.2, 0, 2.2);
  }
}
// a round raised basin with a tiered fountain. Its water stands above the ground, so it is put down directly and plants are kept off by hand.
function basin(k, g, B, x, z, r, c) {
  (k.discs ||= []).push([x, z, r, .34]); g.keep(x, z, r + 1.2); k.add(new T.CylinderGeometry(r + .5, r + .58, .5, 40, 1, true), x, .25, z, 1, 1, 1, c, 'two'); k.add(new T.RingGeometry(r - .06, r + .56, 40).rotateX(-PI / 2), x, .5, z, 1, 1, 1, lt(c, .12), 'smooth');
  B.post(x, 0, z, .55, 1.25, c, .3, 10).post(x, 1.25, z, .5, .2, lt(c, .1), 1.5, 12).post(x, 1.45, z, .22, .85, c, .16, 8).post(x, 2.3, z, .2, .14, lt(c, .1), .75, 10).post(x, 2.44, z, .05, .7, JET, .012, 5);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; B.post(x + Math.cos(a) * r * .62, .3, z + Math.sin(a) * r * .62, .045, .95, JET, .012, 5); }
}
// an eight-sided bandstand on a low base: steps on the +z side, posts, a rail and a pointed roof; returns the height of its floor
function bandstand(k, g, B, x, z, c, rc, wood = '#f1ede2') {
  const r = 4.3, y = .75, t = { s: 8, ry: PI / 8 }, ap = r * Math.cos(PI / 8), P = i => { const f = (i + .5) * PI / 4; return [x + Math.sin(f) * (r - .35), z + Math.cos(f) * (r - .35)]; };
  k.cyl(x, 0, z, r, y, c, 'wall', t); k.cyl(x, y - .08, z, r + .16, .1, lt(c, .14), 'smooth', t); k.floor(x, z, 5.6, 5.6, y + .02); g.steps(x, z + ap + y * 1.55, 2.6, 0, y, 'S', c);
  for (let i = 0; i < 8; i++) { const [ax, az] = P(i), [bx, bz] = P(i + 1), L = Math.hypot(bx - ax, bz - az), ry = Math.atan2(az - bz, bx - ax); B.post(ax, y, az, .09, 2.75, wood, .08, 8); k.block(ax, az, .3, .3, y, y + 2.7);
    B.box((ax + bx) / 2, y + 2.5, (az + bz) / 2, L, .2, .08, wood, ry); if (i === 7) continue; for (const h of [.42, .86]) B.box((ax + bx) / 2, y + h, (az + bz) / 2, L, .06, .06, wood, ry); for (let q = 1; q < 6; q++) B.box(ax + (bx - ax) * q / 6, y, az + (bz - az) * q / 6, .04, .86, .04, wood, ry); for (let q = 0; q <= 5; q++) k.block(ax + (bx - ax) * q / 5, az + (bz - az) * q / 5, .5, .5, y - 1, y + 1); }
  k.cyl(x, y + 2.75, z, r + .9, 1.7, rc, 'smooth', { ...t, rt: .5 }); k.cyl(x, y + 4.45, z, .55, .45, wood, 'smooth', t); k.cyl(x, y + 4.9, z, 1, .8, rc, 'smooth', { ...t, rt: .03 }); B.post(x, y + 5.7, z, .04, .7, IRON, .01, 5);
  return y;
}
// a children's corner on sand: swings, a slide, a see-saw and a roundabout
function playCorner(k, g, B, S, x, z) {
  const red = '#c8392f', yel = '#e8b92e', blue = '#2f66b0', steel = '#8d9499', kc = '#b9b3a6'; g.patch(x, z, 14, 11.5, '#d8c69a', 'ground', Y.lawn + .02); g.keep(x, z, 8.2);
  for (const e of [-1, 1]) B.box(x, 0, z + e * 5.85, 14.4, .16, .2, kc).box(x + e * 7.1, 0, z, .2, .16, 11.5, kc);
  const sx = x - 3.4, sz = z - 2.6; for (const e of [-1, 1]) { B.post(sx + e * 2, 0, sz, .06, 2.5, red, .06, 6); k.block(sx + e * 2, sz, .3, .3, 0, 2.5); } B.box(sx, 2.44, sz, 4.2, .1, .1, red);
  for (const e of [-.95, .95]) { for (const q of [-.22, .22]) B.box(sx + e + q, .55, sz, .02, 1.9, .02, steel); B.box(sx + e, .5, sz, .52, .05, .22, yel); }
  const lx = x + 3.4, lz = z - 3.6; for (const a of [-1, 1]) for (const b of [-1, 1]) B.post(lx + a * .45, 0, lz + b * .45, .04, 2.4, blue, .04, 6); B.box(lx, 1.5, lz, 1, .06, 1, yel); for (let i = 1; i < 6; i++) B.box(lx, i * .25, lz - .5, .8, .04, .06, steel);
  S.quad([lx - .35, 1.52, lz + .5], [lx + .35, 1.52, lz + .5], [lx + .35, .22, lz + 3.8], [lx - .35, .22, lz + 3.8], [0, .93, .37], red); for (const a of [-1, 1]) S.quad([lx + a * .35, 1.52, lz + .5], [lx + a * .35, 1.76, lz + .5], [lx + a * .35, .46, lz + 3.8], [lx + a * .35, .22, lz + 3.8], [a, 0, 0], yel); k.block(lx, lz + 1.4, 1.1, 4.8, 0, 2.3);
  const ex = x - 2.8, ez = z + 3.2; B.post(ex, 0, ez, .12, .56, steel, .1, 6); S.quad([ex - 1.7, .3, ez - .13], [ex + 1.7, .82, ez - .13], [ex + 1.7, .82, ez + .13], [ex - 1.7, .3, ez + .13], [-.15, .99, 0], blue); for (const e of [-1, 1]) B.post(ex + e * 1.3, e < 0 ? .36 : .76, ez, .02, .3, steel, .02, 5); k.block(ex, ez, 3.6, .5, 0, .9);
  const mx = x + 3.6, mz = z + 3.2; B.post(mx, .3, mz, 1.15, .07, yel, 1.15, 14).post(mx, 0, mz, .08, 1.1, steel, .08, 6); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; B.post(mx + Math.cos(a) * 1, .37, mz + Math.sin(a) * 1, .02, .7, red, .02, 5).box(mx + Math.cos(a) * .5, 1.03, mz + Math.sin(a) * .5, 1, .03, .03, red, -a); } k.block(mx, mz, 2.2, 2.2, 0, 1);
}
// a vendor's stall: a counter with goods, four poles and an awning
const stall = (k, B, S, x, z, ry, c, y0 = 0) => { const cs = Math.cos(ry), sn = Math.sin(ry), P = (a, b, y) => [x + a * cs + b * sn, y0 + y, z - a * sn + b * cs];
  B.box(x, y0, z, 2.2, .95, 1, '#8a6642', ry); for (const a of [-1, 1]) for (const b of [-1, 1]) { const q = P(a * 1.05, b * .45, 0); B.box(q[0], y0, q[2], .06, 2.3, .06, '#5e4a36', ry); } S.quad(P(-1.4, -.7, 2.5), P(1.4, -.7, 2.5), P(1.4, 1, 2.05), P(-1.4, 1, 2.05), [0, 1, 0], c);
  for (let i = 0; i < 8; i++) { const q = P(-.8 + (i % 4) * .52, -.2 + Math.floor(i / 4) * .42, 0); B.box(q[0], y0 + .95, q[2], .34, .16 + (i % 3) * .05, .3, ['#e8b92e', '#c8392f', '#3d8a4a', '#e88a2e'][i % 4], ry); } k.block(x, z, 2.4, 2.4, y0, y0 + 1); };

// a big shade tree on a round masonry platform built about its trunk: the usual seat in the shade, in gardens as in villages
function treeSeat(k, g, x, z, c, s = 1.6) {
  k.cyl(x, 0, z, 3, .5, c, 'wall', { s: 20, solid: true }); k.cyl(x, .5, z, 2.72, .04, g.white('#5d4a36', .5), 'ground', { s: 20 }); g.keep(x, z, 4.2); if (grows('tree', g.set)) k.scatter('tree', [[x, .5, z, s, g.r() * 6]]);
}
const WALKS = 'Public gardens in Indian towns are busiest early in the morning and again in the evening, when people come to walk; many have a track round the edge for the purpose.';
// The town garden. Its plan changes from one garden to the next: the proportions, what lies at the middle (a fountain, a round pool, a ring of
// flowers, an old tree) and at the far end (a bandstand, a domed kiosk, a plain shelter), and what fills the back corners. o.quiet: a garden kept
// in memory of people or of an event, with lawns, trees, walks and seats only; o.calm: nothing that is out of place where the row speaks of mourning.
function park(k, p, g, o = {}) {
  const st = g.style, set = g.set, C = st.stone, quiet = !!o.quiet, calm = quiet || !!o.calm, R = 84, ZF = 50, sd = g.chance(.5) ? 1 : -1, s = .8 + .2 * g.size;
  const WX = Math.round(44 * s * g.rg(.86, 1)), depth = Math.round(106 * s * g.rg(.82, 1)), ZB = ZF - depth, fz = Math.round(ZF - depth * g.rg(.4, .45)), bz = ZB + 13, zm = (ZF + ZB) / 2, chh = st.key === 'maru' || st.key === 'nagara';
  const centre = quiet ? 'lawn' : g.pick(['fountain', 'fountain', 'pool', 'flowers', 'tree']), end = quiet ? 'water' : g.chance(.62) ? (chh ? 'kiosk' : 'bandstand') : 'shelter', play = !calm && g.chance(.6), ave = g.chance(.55);
  const we = end === 'water' ? bz + 4.3 : bz + 6.4, cornB = play ? 'play' : centre === 'tree' ? 'beds' : 'tree', cornA = centre === 'pool' || end === 'water' ? (cornB === 'beds' ? 'tree' : 'beds') : 'pond';
  const green = mix(set.grass, GREEN, set.flora === 'none' ? .15 : .5), B = parts(), GL = parts(), S = parts(), F = [], tall = set.trees.includes('palm') ? 'palm' : set.trees[0], track = mix(st.pave, '#b5694a', .4), soil = g.white('#6b4f38', .5), lily = grows('lily', set);
  // the ground: one lawn inside the boundary; a walk from the gate to the middle and on to the far end, a cross walk, and a walking track round the edge
  g.lawn(0, zm, WX * 2 - 1.4, ZF - ZB - 1.4, green); g.pave(0, ZF + 17, 5, 34, st.pave, Y.path).pave(0, (ZF + fz + 9.2) / 2, 4.4, ZF - fz - 9.2, st.pave, Y.path).pave(0, (fz - 9.2 + we) / 2, 4, fz - 9.2 - we, st.pave, Y.path);
  k.add(new T.RingGeometry(6.4, 9.6, 48).rotateX(-PI / 2), 0, Y.path + .012, fz, 1, 1, 1, st.pave, 'pave'); g.keep(0, fz, 9.8);
  for (const e of [-1, 1]) g.pave(e * (9.2 + WX - 3.8) / 2, fz, WX - 3.8 - 9.2, 3.2, st.pave, Y.path).pave(e * (WX - 5), zm, 2.4, ZF - ZB - 7.6, track).pave(0, e > 0 ? ZF - 5 : ZB + 5, WX * 2 - 12.4, 2.4, track);
  front(k, B, GL, WX, ZF, C); g.hedge(-WX, ZB, -WX, ZF, 1.4).hedge(WX, ZB, WX, ZF, 1.4).hedge(-WX, ZB, WX, ZB, 1.4);
  // the middle
  if (centre === 'fountain') basin(k, g, B, 0, fz, 4.6, C);
  else if (centre === 'pool') { g.lake(0, fz, 4.6, { shore: 1, sand: lt(C, .1), lilies: lily ? 8 : 0 }); k.add(new T.CylinderGeometry(5.62, 5.7, .34, 40, 1, true), 0, .17, fz, 1, 1, 1, C, 'two'); k.add(new T.RingGeometry(5.3, 5.66, 40).rotateX(-PI / 2), 0, .34, fz, 1, 1, 1, lt(C, .12), 'smooth'); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; k.block(Math.cos(a) * 5.5, fz + Math.sin(a) * 5.5, 2.6, 2.6, 0, .6); } }
  else if (centre === 'tree') treeSeat(k, g, 0, fz, C, 1.9);
  else { const r0 = centre === 'lawn' ? 3.9 : 0, r1 = centre === 'lawn' ? 5.3 : 4.8; k.add(new T.RingGeometry(r0, r1, 40).rotateX(-PI / 2), 0, Y.lawn + .05, fz, 1, 1, 1, soil, 'ground'); for (let i = 0, n = centre === 'lawn' ? 22 : 34; i < n; i++) { const a = i / n * TAU * (centre === 'lawn' ? 1 : 3) + g.r() * .2, d = centre === 'lawn' ? 4.6 + (g.r() - .5) * .8 : 1.1 + 3.4 * i / n; F.push([Math.cos(a) * d, Y.lawn + .08, fz + Math.sin(a) * d, .9 + g.r() * .6, g.r() * 6]); }
    if (centre === 'flowers') { B.post(0, 0, fz, .62, .22, C, .5, 8).post(0, .22, fz, .2, .6, C, .16, 8).post(0, .82, fz, .22, .42, lt(C, .1), .62, 10); k.block(0, fz, 1.2, 1.2, 0, 1.3); } }
  // the far end: a bandstand, in the north and west a domed kiosk on pillars, or a plain shelter; in a garden of remembrance only a long still pool
  let fy = 0; if (end === 'kiosk') { fy = g.plinth(0, bz, 7.6, 7.6, .8, C, { steps: 'S', sw: 3 }); k.chhatri(0, fy, bz, 4.6, C, lt(C, .12), 8); for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU; k.block(Math.cos(a) * 2.85, bz + Math.sin(a) * 2.85, .6, .6, fy, fy + 4); } }
  else if (end === 'bandstand') fy = bandstand(k, g, B, 0, bz, C, st.roof);
  else if (end === 'shelter') { fy = g.pavilion(0, bz, 10, 6.4, 3.2, C, { roof: 'hip' }); for (const e of [-1, 1]) seat(k, B, e * 2.6, fy, bz - 1.9, 0); g.keep(0, bz, 7); }
  else { g.pond(0, bz + .5, 20, 6, { lilies: lily ? 16 : 0 }); for (const e of [-1, 1]) { seat(k, B, e * 13.4, 0, bz + .5, -e * PI / 2); if (tall) for (let x = 4.6; x <= 12; x += 3.6) g.plant(grows('cypress', set) ? 'cypress' : tall, e * x, bz - 5.2, 1.2); } }
  // the back corners: on one side a lily pond with a seat (or beds of flowers), on the other the children's corner or an old tree on its platform
  const qz = Math.round((fz + ZB) / 2 + 3), px = -sd * Math.round(WX * .5), cx = sd * Math.round(WX * .5);
  const corner = (kind, x, e) => { if (kind === 'pond') { g.pond(x, qz, 12, 7.5, { lilies: lily ? 12 : 0 }); seat(k, B, x, 0, qz + 6, PI); } else if (kind === 'play') { playCorner(k, g, B, S, x, qz); seat(k, B, x - e * 8.6, 0, qz + 1, e * PI / 2); seat(k, B, x - e * 8.6, 0, qz - 3, e * PI / 2); }
    else if (kind === 'tree') { treeSeat(k, g, x, qz, C); seat(k, B, x - e * 5.4, 0, qz + 3.4, e * PI / 2); } else { for (const a of [-1, 1]) for (const b of [-1, 1]) bedAt(g, B, F, x + a * 3.2, Y.lawn, qz + b * 2.4, 4.8, 3, 9, soil); seat(k, B, x, 0, qz + 6, PI); } };
  corner(cornA, px, -sd); corner(cornB, cx, sd);
  // beds: long ones beside the main walk, round ones in the front lawns with a tree in the middle
  const L = ZF - 9 - fz - 12; for (const e of [-1, 1]) { bedAt(g, B, F, e * 4.5, Y.lawn, fz + 12 + L * .2, 2, L * .36, 9); bedAt(g, B, F, e * 4.5, Y.lawn, fz + 12 + L * .8, 2, L * .36, 9); seat(k, B, e * 3.6, 0, fz + 12 + L * .5, -e * PI / 2);
    const bx = e * Math.round(WX * .5), bzz = Math.round((ZF + fz) / 2 + 2); B.post(bx, Y.lawn, bzz, 3.2, .1, soil, 3.2, 16); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + g.r() * .2, d = 1.4 + g.r() * 1.5; F.push([bx + Math.cos(a) * d, Y.lawn + .1, bzz + Math.sin(a) * d, .9 + g.r() * .6, g.r() * 6]); } g.keep(bx, bzz, 3.4); if (set.trees[0]) g.plant(set.trees[0], bx, bzz, 1.25); seat(k, B, bx, 0, bzz + 4.6, PI); }
  for (const [x, z] of [[7.6, 7.6], [-7.6, 7.6], [7.6, -7.6], [-7.6, -7.6]]) { seat(k, B, x, 0, fz + z, Math.atan2(-x, -z)); lamp(k, B, GL, x * 1.02, 0, fz + z * 1.34); }
  lamp(k, B, GL, 3.3, 0, ZF - 9); lamp(k, B, GL, -3.3, 0, ZF - 9); lamp(k, B, GL, 3.2, 0, bz + 9); lamp(k, B, GL, -3.2, 0, bz + 9); k.light(0, 4.2, fz + 9, '#ffc27a', 26, 18); k.light(0, 3.6, bz + 2, '#ffc27a', 24, 14);
  noticeBoard(k, B, -sd * 7, 0, ZF - 3.6, sd * .35); if (!calm) { stall(k, B, S, sd * 8.5, ZF + 6.5, sd * -.5, '#c8392f'); if (g.size > .25) stall(k, B, S, -sd * 9.5, ZF + 10, sd * .45, '#2f8f9d'); }
  g.building(-sd * (WX - 9), ZB + 8, 5.4, 4.2, 3, st.plaster, { roof: 'hip', door: 'S' }); g.keep(-sd * (WX - 9), ZB + 8, 5);
  B.add(k, 'smooth'); GL.add(k, 'glow'); S.add(k, 'two'); if (F.length) k.scatter('flower', F);
  // trees: an avenue on the main walk or a row inside the track, shade trees on the lawns, a belt outside the boundary
  if (tall && ave) { g.avenue(0, ZF - 12, fz + 13, 9, { kind: tall, half: 7.4 }); g.avenue(0, fz - 13, bz + 9, 9, { kind: set.trees[0], half: 6.6 }); }
  else if (tall) for (const e of [-1, 1]) for (let z = ZF - 9; z > ZB + 7; z -= 9.5) if (Math.abs(z - fz) > 4) g.plant(z > fz ? tall : set.trees[0], e * (WX - 8.6), z, 1.1);
  g.trees(Math.round((quiet ? 18 : 12) + 8 * g.size), 13, WX - 7, { z: zm, ok: (x, z) => z < ZF - 8 && z > ZB + 8 }).trees(24, WX + 3, R + 34, { ok: (x, z) => (Math.abs(x) > WX + 3 || z < ZB - 3 || z > ZF + 4) && (z < ZF || Math.abs(x) > 9) }).scatter('bush', 16, 11, WX - 6, { z: zm, ok: (x, z) => z < ZF - 6 && z > ZB + 6 }).birds(5);
  // the words: the middle and the far end as they were built, and for the last stop the corner that is most worth the walk
  const mid = { fountain: 'The fountain', pool: 'The round pool', flowers: 'The ring of flowers', tree: 'The old tree', lawn: 'The round lawn' }[centre], last = cornB === 'beds' ? cornA : cornB, lx = last === cornB ? cx : px, le = last === cornB ? sd : -sd;
  const far = { kiosk: ['The pavilion', 'A domed kiosk on pillars, a chhatri, is a usual garden shelter in northern and western India: open to every breeze, shaded at noon.'],
    bandstand: ['The bandstand', 'Town gardens laid out a century or more ago often have a bandstand like this. Where one survives it usually serves as a shelter from sun and rain, and as a stage on festival days.'],
    shelter: ['The shelter', 'An open shelter with a few seats is usual in a town garden: walkers wait out the midday heat or a monsoon shower under it.'],
    water: ['The still pool', 'The model shows no monument, tablet or flame here, and no emblem of any kind: only a pool, trees and seats. What stands at the real place, and what is written there, is its own.'] }[end];
  const corn = { play: ['The play corner', 'Most town parks keep a corner for children, usually with swings, a slide and a see-saw on sand. Towards evening it is usually the liveliest part of the garden.'],
    pond: ['The lily pond', 'Most town gardens keep one still pond. Where the climate allows, it usually holds water lilies or lotus, which flower mainly in the warm, wet months.'],
    tree: ['The shade tree', 'A big tree with a round masonry platform built about its trunk is a usual meeting place in India, in gardens as in villages: the platform is a seat in the shade for whoever comes.'],
    beds: ['The flower beds', 'In the plains of India the flower season of a public garden is usually the cool, dry winter, when the beds are planted afresh; in the hills it is the summer.'] }[last];
  if (quiet && last === 'tree') { corn[0] = 'A seat in the shade'; corn[1] = 'At a place of remembrance people usually walk slowly and keep their voices low. Those who come every day for a morning walk tend to do the same.'; }
  const s3 = end === 'water' ? g.at(0, bz + 8.2, 0, bz - 5, 2.4) : g.at(0, bz + 11.5, 0, bz, fy + 2), s4 = last === 'play' ? g.at(lx - le * 10.5, qz + 5.5, lx + le * 1, qz - 1.5, 1.2) : last === 'pond' ? g.at(lx - le * 2.5, qz + 9, lx, qz - 1, .3) : last === 'tree' ? g.at(lx - le * 11.2, qz + 8.8, lx, qz, 3.4) : g.at(lx - le * 1.5, qz + 9.6, lx, qz, .5);
  return { R, ground: set.ground, label: quiet ? 'memorial garden' : undefined,
    ...g.stops([g.at(0, ZF - 6.5, 0, fz, 1.9), centre === 'tree' ? g.at(1.2, fz + 14.2, 0, fz, 3.6) : g.at(1.2, fz + 11.6, 0, fz, 1.5), s3, s4], g.at(sd * .8, ZF + 9.5, 0, ZF - 16, 2.2)),   // the engine hides a tree that stands within 13 m in front of a stop, so a tree to look at is seen from further back
    see: g.tell(['The gate', [mid, quiet ? 'A garden kept in memory of people or of an event is usually laid out for quiet: plain lawns, shade trees, straight walks and seats, and none of the amusements of a town park.' : WALKS], far, corn]) };
}

// a glasshouse on a low terrace: a tall middle with its gable to the front and a lower wing on either side. The panes are drawn opaque, the bars white.
function glasshouse(k, B, S, x, z, c) {
  const frame = '#f2f3ee', glass = '#9fc9ce', glass2 = '#b6d8dc', y = .5; B.box(x, 0, z, 30, y, 10.6, c).box(x, 0, z + 5.7, 5, y * .5, 1, lt(c, .06));
  const body = (bx, w, d, h, alongX) => { const nx = Math.round(w / 1.15), nz = Math.round(d / 1.15), e = y + h, rise = (alongX ? d : w) * .34;
    B.box(bx, y, z, w - .12, h, d - .12, glass).box(bx, y, z, w + .1, .7, d + .1, lt(c, .06)).box(bx, e - .12, z, w + .16, .14, d + .16, frame);
    for (let i = 0; i <= nx; i++) for (const f of [-1, 1]) B.box(bx - w / 2 + w * i / nx, y + .7, z + f * d / 2, .08, h - .7, .08, frame); for (let j = 0; j <= nz; j++) for (const f of [-1, 1]) B.box(bx + f * w / 2, y + .7, z - d / 2 + d * j / nz, .08, h - .7, .08, frame);
    for (const f of [-1, 1]) B.box(bx, y + h * .62, z + f * d / 2, w, .07, .09, frame).box(bx + f * w / 2, y + h * .62, z, .09, .07, d, frame);
    for (const f of [-1, 1]) if (alongX) { S.quad([bx - w / 2, e, z + f * d / 2], [bx + w / 2, e, z + f * d / 2], [bx + w / 2, e + rise, z], [bx - w / 2, e + rise, z], [0, .8, f * .6], f > 0 ? glass2 : glass); S.quad([bx + f * w / 2, e, z - d / 2], [bx + f * w / 2, e, z + d / 2], [bx + f * w / 2, e + rise, z], [bx + f * w / 2, e + rise, z], [f, 0, 0], glass);
      for (let i = 0; i <= nx; i++) { const X = bx - w / 2 + w * i / nx; S.quad([X - .04, e + .03, z + f * d / 2], [X + .04, e + .03, z + f * d / 2], [X + .04, e + rise + .03, z], [X - .04, e + rise + .03, z], [0, .8, f * .6], frame); } }
    else { S.quad([bx + f * w / 2, e, z - d / 2], [bx + f * w / 2, e, z + d / 2], [bx, e + rise, z + d / 2], [bx, e + rise, z - d / 2], [f * .6, .8, 0], f > 0 ? glass2 : glass); S.quad([bx - w / 2, e, z + f * d / 2], [bx + w / 2, e, z + f * d / 2], [bx, e + rise, z + f * d / 2], [bx, e + rise, z + f * d / 2], [0, 0, f], glass2);
      for (let j = 0; j <= nz; j++) { const Z = z - d / 2 + d * j / nz; S.quad([bx + f * w / 2, e + .03, Z - .04], [bx + f * w / 2, e + .03, Z + .04], [bx, e + rise + .03, Z + .04], [bx, e + rise + .03, Z - .04], [f * .6, .8, 0], frame); }
      for (const t of [.33, .66]) S.quad([bx + f * w / 2 * (1 - t) - .04, e, z + d / 2 + .02], [bx + f * w / 2 * (1 - t) + .04, e, z + d / 2 + .02], [bx + f * w / 2 * (1 - t) + .04, e + rise * t, z + d / 2 + .02], [bx + f * w / 2 * (1 - t) - .04, e + rise * t, z + d / 2 + .02], [0, 0, 1], frame); }
    alongX ? B.box(bx, e + rise - .04, z, w + .1, .1, .12, frame) : B.box(bx, e + rise - .04, z, .12, .1, d + .1, frame); k.block(bx, z, w, d, 0, e + rise); return e + rise; };
  body(x - 9.7, 9.8, 6.4, 3.3, true); body(x + 9.7, 9.8, 6.4, 3.3, true); const top = body(x, 9.6, 8.6, 5.2, false);
  B.box(x, y, z + 4.3, 2.2, 3, .1, frame).box(x, y, z + 4.37, 1.8, 2.8, .06, '#33423f').box(x, top - .3, z, 1.2, .7, 3, frame).box(x, top + .4, z, 1.5, .08, 3.3, glass);
}

function botanic(k, p, g) {
  const st = g.style, set = g.set, C = st.stone, s = .8 + .2 * g.size, R = 84, ZF = 50, WX = Math.round(44 * s), ZB = Math.round(ZF - 106 * s), pz = Math.round(ZF - 47 * s), gz = ZB + 13, zm = (ZF + ZB) / 2, sd = g.chance(.5) ? 1 : -1;
  const green = mix(set.grass, GREEN, set.flora === 'none' ? .15 : .5), B = parts(), GL = parts(), S = parts(), M = mesh(), F = [], soil = g.white('#6b4f38', .5), tall = grows('palm', set) ? 'palm' : grows('cypress', set) ? 'cypress' : set.trees[0], lily = grows('lily', set);
  g.lawn(0, zm, WX * 2 - 1.4, ZF - ZB - 1.4, green); g.pond(0, pz, 15, 8.5, { lilies: lily ? 26 : 0 }); g.pave(0, pz, 24, 17.5).pave(0, ZF + 17, 5, 34, st.pave, Y.path).pave(0, (ZF + pz + 8.7) / 2, 4.4, ZF - pz - 8.7, st.pave, Y.path).pave(0, (pz - 8.7 + gz + 6.2) / 2, 6, pz - 8.7 - gz - 6.2, st.pave, Y.path);
  for (const e of [-1, 1]) g.pave(e * (12 + WX - 4) / 2, pz, WX - 4 - 12, 3.4, st.pave, Y.path);
  front(k, B, GL, WX, ZF, C); g.hedge(-WX, ZB, -WX, ZF, 1.4).hedge(WX, ZB, WX, ZF, 1.4).hedge(-WX, ZB, WX, ZB, 1.4); glasshouse(k, B, S, 0, gz, C); g.keep(0, gz, 9).keep(-10, gz, 8).keep(10, gz, 8);
  // beds in rows, one kind of plant to a bed, each with its blank tag
  const kinds = ['flower', 'tea', 'bush', 'berry', 'coffee', 'grass'].filter(q => grows(q, set)), beds = {}, cols = WX > 40 ? 3 : 2;
  for (const e of [-1, 1]) for (let i = 0; i < cols; i++) for (let j = 0; j < 2; j++) { const x = e * (13 + i * 8.6), z = ZF - 12.5 - j * 8, kind = kinds[(i * 2 + j + (i + j && e > 0 ? 3 : 0)) % kinds.length]; B.box(x, Y.lawn, z, 6, .1, 3, soil); keepBox(g, x, z, 6, 3); tag(B, x - 2.5, Y.lawn + .1, z + 1.25);
    for (let q = 0; q < (kind === 'flower' || kind === 'grass' ? 9 : 4); q++) (beds[kind] ||= []).push(kind === 'flower' || kind === 'grass' ? [x - 2.4 + (q % 5) * 1.2 + (q > 4 ? .6 : 0), Y.lawn + .1, z + (q > 4 ? .7 : -.6), 1 + g.r() * .5, g.r() * 6] : [x - 2.1 + q * 1.4, Y.lawn + .1, z, kind === 'coffee' ? .5 : .75, g.r() * 6]); }
  for (const q in beds) k.scatter(q, beds[q]);
  // trees set singly on the lawns, each in a ring of soil with a tag
  const spec = ['tree', 'palm', 'cypress', 'pine', 'dry'].filter(q => grows(q, set) && (q !== 'pine' || set.alt > 900) && (q !== 'dry' || set.dry)), spots = [[.62, pz - 12], [.36, pz - 22], [.74, pz - 26], [.5, pz + 11], [.76, pz + 9]];
  if (spec.length) for (const e of [-1, 1]) spots.forEach(([fx, z], i) => { const x = e * Math.round(WX * fx); if (z < ZB + 7 || (Math.abs(x) < 18 && z < gz + 9) || (e === sd && Math.abs(z - pz) < 6)) return; B.post(x, Y.lawn, z, 1.3, .08, soil, 1.3, 12); tag(B, x + 1, Y.lawn + .08, z + 1, .5); g.plant(spec[(i + (e > 0 ? 2 : 0)) % spec.length], x, z, 1.05 + g.r() * .3); });
  // a pergola over the cross walk on one side, a rockery at the end of the other
  for (let x = 14; x <= WX - 6; x += 3.3) { for (const f of [-1, 1]) { B.box(sd * x, 0, pz + f * 1.9, .36, 2.5, .36, lt(C, .05)); k.block(sd * x, pz + f * 1.9, .4, .4, 0, 2.5); } B.box(sd * x, 2.62, pz, .12, .12, 5); }
  for (const f of [-1, 1]) B.box(sd * (14 + WX - 6) / 2, 2.5, pz + f * 1.9, WX - 20 + .8, .14, .16, '#6b5138'); for (let x = 15.1; x < WX - 6; x += 1.1) B.box(sd * x, 2.64, pz, .08, .08, 4.6, '#7a5f44');
  const rx = -sd * (WX - 9), rz = pz - 1; g.patch(rx, rz, 11, 9, g.white(mix(set.shore, '#9a968c', .5), .5), 'ground', Y.lawn + .02); g.keep(rx, rz, 6.5); const dryK = grows('dry', set) && set.dry ? 'dry' : 'bush', RL = [];
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + g.r() * .4, d = 1.2 + g.r() * 3, q = .5 + g.r() * .9, x = rx + Math.cos(a) * d * 1.2, z = rz + Math.sin(a) * d; M.rock(x, q * .3, z, q * 1.2, q * .8, q, g.white(mix(set.rock, '#ffffff', g.r() * .15), .4), g.r() * 90, g.r() * 6, 1); if (q > .8) k.block(x, z, q * 1.6, q * 1.4, 0, q); RL.push([x + 1.1, Y.lawn + .03, z + .7, .55 + g.r() * .3, g.r() * 6]); } k.scatter(dryK, RL.filter((_, i) => i % 2 === 0)); k.scatter('grass', RL.filter((_, i) => i % 2).map(q => [q[0] - 2, q[1], q[2] - 1, .6, q[4]]));
  seat(k, B, -9.6, 0, pz + 9.6, PI); seat(k, B, 9.6, 0, pz + 9.6, PI); seat(k, B, sd * 21, 0, pz - 1.2, 0); seat(k, B, -sd * 10.5, 0, ZF - 8, PI / 2 * -sd);
  for (const [x, z] of [[3.3, ZF - 9], [-3.3, ZF - 9], [11.4, pz + 8.2], [-11.4, pz + 8.2], [3.8, gz + 8], [-3.8, gz + 8]]) lamp(k, B, GL, x, 0, z); k.light(0, 4.2, pz + 9, '#ffc27a', 24, 18); k.light(0, 3.6, gz + 7, '#ffc27a', 24, 14); noticeBoard(k, B, sd * 7, 0, ZF - 3.6, -sd * .35);
  for (const e of [-1, 1]) for (const z of [gz + 6.6]) for (const x of [3.6, 6.4, 12, 15]) { B.post(e * x, 0, z, .3, .45, '#a8573a', .38, 8); F.push([e * x, .45, z, 1.1, g.r() * 6]); }
  M.add(k, 'rock'); B.add(k, 'smooth'); GL.add(k, 'glow'); S.add(k, 'two'); if (F.length) k.scatter(grows('bush', set) ? 'bush' : 'flower', F.map(q => [q[0], q[1], q[2], .45, q[4]]));
  if (tall) g.avenue(0, ZF - 10, pz + 12, 6.4, { kind: tall, half: 6.3, s: tall === 'palm' ? 1.2 : 1 });
  g.trees(Math.round(6 + 6 * g.size), 16, WX - 6, { z: zm - 6, ok: (x, z) => z < ZF - 26 && z > ZB + 7 && (Math.abs(x) > 17 || z > gz + 10) && Math.abs(z - pz) > 7 }).trees(24, WX + 3, R + 34, { ok: (x, z) => (Math.abs(x) > WX + 3 || z < ZB - 3 || z > ZF + 4) && (z < ZF || Math.abs(x) > 9) }).birds(5);
  return { R, ground: set.ground, label: 'botanical garden',
    ...g.stops([g.at(0, ZF - 6.5, 0, pz, 2.4), g.at(sd * 3.4, pz + 10.6, 0, gz, 2.6), g.at(0, gz + 12.6, 0, gz, 3.6), g.at(-sd * 9, ZF - 8.4, -sd * 22, ZF - 18, .7)], g.at(sd * .8, ZF + 15, 0, ZF - 14, 2.6)),
    see: g.tell(['The gate', ['The lily pond', 'Botanical gardens in India usually open with a straight avenue of tall palms or old trees and keep a still pond for water lilies and lotus, which flower mainly in the warm, wet months.'],
      ['The glasshouse', 'A glasshouse usually holds the plants that the open garden cannot: those from wetter, cooler or drier places. In the heat of the Indian plains such houses are more often shaded and aired than heated.'],
      ['The labelled beds', 'In a botanical garden each plant usually carries a tag with its scientific name, its family and the region where it grows wild. The tags of this model are left blank.']]) };
}

// The walled garden with running water, as the Mughals built it and many later gardens of north India copied it: a straight channel with fountains
// down the middle, walks and beds either side, a pavilion astride the water. On sloping ground it climbs in terraces and the water falls over chutes.
function waterGarden(k, p, g, named) {
  const st = g.style, set = g.set, C = st.stone, R = 84, hill = clean(p.st) === 'jammu kashmir' || set.biome === 'hills' || set.biome === 'mountain', th = hill ? 1.5 : 0, ZF = 50, WX = 36, Z1 = 20, Z2 = -12, ZB = -50, cw = 1.9;
  const Yl = [0, th, 2 * th], Zs = [[Z1, ZF], [Z2, Z1], [ZB, Z2]], green = mix(set.grass, GREEN, .5), B = parts(), P = parts(), S = parts(), F = [], TL = [], CL = [], kerb = lt(C, .1), slab = lt(C, .16), pvz = Z2 - 17, wx = cw + 2.7, run = th * 1.55, trees = grows('tree', set), cyp = grows('cypress', set);
  g.lawn(0, th ? (Z1 + ZF) / 2 : 0, WX * 2 - .8, (th ? ZF - Z1 : ZF - ZB) - .8, green); g.pave(0, ZF + 17, 5, 34, st.pave, Y.path);
  for (let i = 0; i < 3; i++) { const [z0, z1] = Zs[i], y = Yl[i], zc = (z0 + z1) / 2, len = z1 - z0, top = i === 2, a = top ? z0 + 6 : z0 + (th ? 2.5 : 0), b = i ? z1 - (th ? .1 : 0) : z1 - 7, mid = (a + b) / 2;
    if (th && i) { k.box(0, 0, zc, WX * 2, y, len, C, 'wall', { top: 1 }); k.add(new T.PlaneGeometry(WX * 2 - .8, len - .5).rotateX(-PI / 2), 0, y + .02, zc - .1, 1, 1, 1, g.white(green), 'ground'); }
    for (const e of [-1, 1]) { k.wallRun(e * WX, z0, e * WX, z1, 1.3, .6, C, { y, mer: false }); if (th && i) { P.box(e * wx, y + .02, zc, 2.6, .05, len, st.pave); } else if (!i || !th) g.pave(e * wx, zc, 2.6, len, st.pave, Y.path); B.box(e * (cw + .2), y, mid, .4, .3, b - a + (i ? 0 : .4), kerb); }
    th && i ? P.box(0, y + .025, zc + 1, WX * 2 - 1.4, .05, 2.4, st.pave) : g.pave(0, zc + 1, WX * 2 - 1.4, 2.4, st.pave, Y.pave);
    // the water of this level, its fountains, and a slab to cross it by
    pool(k, 0, mid, cw * 2, b - a, y + .13); for (let z = a; z <= b; z += 4) g.keep(0, z, cw + 1); if (!i) B.box(0, y, b + .2, cw * 2 + .8, .3, .4, kerb); if (top) B.box(0, y, a - .2, cw * 2 + .8, .3, .4, kerb);
    for (let z = a + 2.2; z < b - 1; z += 4.4) if (Math.abs(z - zc - 1) > 2.4 && (!top || Math.abs(z - pvz) > 5.5)) B.post(0, y + .1, z, .12, .1, C, .09, 6).post(0, y + .2, z, .04, .95, JET, .01, 5);
    B.box(0, y + .3, zc + 1, cw * 2 + 1.3, .14, 2.4, slab); k.floor(0, zc + 1, cw * 2 + 1.3, 2.4, y + .44);
    // big shade trees at the corners of the lawns, cypresses along the walks, long beds of flowers
    for (const e of [-1, 1]) { if (trees) for (const f of [-.27, .27]) { TL.push([e * WX * .62, y, zc + f * len, 1.6 + g.r() * .25, g.r() * 6]); k.block(e * WX * .62, zc + f * len, .9, .9, y, y + 4); } for (const f of [-.3, .12]) bedAt(g, B, F, e * (wx + 5.4), y + .02, zc + f * len + 1, 2.2, len * .26, 8);
      if (cyp) for (let z = z0 + 3.5; z < z1 - 2; z += 6.5) if (Math.abs(z - zc - 1) > 2.6 && (!top || Math.abs(z - pvz) > 6)) CL.push([e * (wx + 2.4), y, z, .95, g.r() * 6]); }
    if (i < 2 && th) { const zt = z0, yu = Yl[i + 1], n = [0, .86, .5];   // the chute down from the level above, and steps either side of it
      S.quad([-cw, yu + .16, zt - .1], [cw, yu + .16, zt - .1], [cw, y + .16, zt + 2.5], [-cw, y + .16, zt + 2.5], n, slab); for (let q = 0; q < 6; q++) { const xa = -cw + .15 + q * (cw * 2 - .3) / 6, xb = xa + (cw * 2 - .3) / 6 - .12; S.quad([xa, yu + .19, zt - .1], [xb, yu + .19, zt - .1], [xb, y + .19, zt + 2.5], [xa, y + .19, zt + 2.5], n, q % 2 ? '#d5ebef' : '#f2fafb'); }
      for (const e of [-1, 1]) { S.quad([e * cw, y, zt], [e * cw, yu + .3, zt], [e * cw, yu + .3, zt - .1], [e * cw, y + .3, zt + 2.6], [e, 0, 0], kerb); B.box(e * (cw + .2), y, zt + 1.3, .4, .3, 2.7, kerb); g.steps(e * wx, zt + run, 2.6, y, yu, 'S', C); } k.block(0, zt + 1.2, cw * 2, 2.6, y, yu + .2); }
  }
  k.wallRun(-WX, ZB, WX, ZB, 1.3, .6, C, { y: Yl[2], mer: false }); for (const e of [-1, 1]) k.wallRun(e * WX, ZF, e * 4.4, ZF, 1.3, .6, C, { mer: false });
  // the gate: a tall arch between two slim towers
  g.gateway(0, ZF, 8.8, 6, 3, 3.8, 4.7, C); for (const e of [-1, 1]) { B.post(e * 4.9, 0, ZF, .66, 6.6, C, .58, 8).post(e * 4.9, 6.6, ZF, .86, .16, lt(C, .14), .86, 8).post(e * 4.9, 6.76, ZF, .56, .85, lt(C, .05), .56, 8).post(e * 4.9, 7.61, ZF, .9, .12, lt(C, .14), .9, 8).post(e * 4.9, 7.73, ZF, .74, .34, lt(C, .2), .56, 10).post(e * 4.9, 8.07, ZF, .56, .42, lt(C, .2), .04, 10); for (let q = 0; q < 4; q++) { const a = q / 4 * TAU; B.box(e * 4.9 + Math.cos(a) * .53, 6.9, ZF + Math.sin(a) * .53, .3, .55, .1, dk(C, .4), PI / 2 - a); } k.block(e * 4.9, ZF, 1.3, 1.3, 0, 7);
    for (const f of [-1, 1]) B.box(e * 3.1, 1, ZF + f * 1.52, 1.15, 2, .06, dk(C, .32)).box(e * 3.1, 3.7, ZF + f * 1.52, 1.15, 1.4, .06, dk(C, .32)); }
  for (let q = -4; q <= 4; q++) B.box(q * 1.02, 6.7, ZF + 1.3, .5, .42, .3, lt(C, .1)).box(q * 1.02, 6.7, ZF - 1.3, .5, .42, .3, lt(C, .1));
  // the pavilion astride the water on the highest level: a floor, twelve pillars, deep eaves and a roof
  const y2 = Yl[2], fy = y2 + .5, pw = 11, pd = 7, ph = 3.5; k.box(0, y2, pvz, pw + 1, .5, pd + 1, C, 'wall', { top: 1, solid: false }); B.box(0, y2, pvz + pd / 2 + .85, 3, .25, .7, C);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { if ((i === 1 || i === 2) && j === 1) continue; const x = -pw / 2 + .5 + i * (pw - 1) / 3, z = pvz - pd / 2 + .5 + j * (pd - 1) / 2; B.box(x, fy, z, .62, .3, .62, C).box(x, fy + .3, z, .42, ph - .75, .42, lt(C, .06)).box(x, fy + ph - .45, z, .72, .2, .72, C).box(x, fy + ph - .25, z, .95, .25, .5, C); k.block(x, z, .6, .6, fy, fy + ph); }
  B.box(0, fy + ph, pvz, pw + .3, .4, pd + .3, C).box(0, fy + ph + .4, pvz, pw + 2, .14, pd + 2, lt(C, .12)).box(0, fy + ph + .54, pvz, pw + .2, .5, pd + .2, C);
  if (hill) g.roofHip(0, fy + ph + 1.04, pvz, pw + 1.6, pd + 1.6, 2.5, st.roof); else for (const e of [-1, 1]) for (const f of [-1, 1]) { const x = e * (pw / 2 - .7), z = pvz + f * (pd / 2 - .7), yb = fy + ph + 1.04; for (let q = 0; q < 4; q++) { const a = (q + .5) / 4 * TAU; B.post(x + Math.cos(a) * .55, yb, z + Math.sin(a) * .55, .07, 1, C, .07, 5); } B.post(x, yb + 1, z, .95, .12, lt(C, .12), .95, 8).post(x, yb + 1.12, z, .72, .75, lt(C, .2), .04, 10); }
  B.add(k, 'smooth'); P.add(k, 'pave'); S.add(k, 'two'); if (F.length) k.scatter('flower', F); if (TL.length) k.scatter('tree', TL); if (CL.length) k.scatter('cypress', CL);
  g.trees(24, WX + 5, R + 34, { ok: (x, z) => (Math.abs(x) > WX + 4 || z < ZB - 4 || z > ZF + 5) && (z < ZF || Math.abs(x) > 9) }).scatter('bush', 10, WX + 4, R, { ok: (x, z) => Math.abs(x) > WX + 3 && z < ZF }).birds(5);
  const m0 = (Z1 + ZF) / 2 + 1, m1 = (Z2 + Z1) / 2 + 1;
  return { R, ground: set.ground, label: named ? 'Mughal garden' : 'walled garden with a water channel',
    ...g.stops([g.at(wx, ZF - 6, 0, Z2, Yl[2] + 2), g.at(0, m0, 0, Z1 - 4, th + 1), g.at(0, m1, 0, pvz, y2 + 2.6), g.at(0, pvz + 1.2, 0, ZF, 0)], g.at(.6, ZF + 15, 0, Z1, th + 2.2)),
    see: g.tell(['The gate', ['The water channel', 'Gardens of the Mughal kind are usually built round one straight channel of running water that divides them down the middle. Fountains play in it, and the walks and flower beds follow it on both sides.'],
      th ? ['The cascade', 'Where the ground falls, the water of a terraced garden usually drops from one level to the next over a sloping stone chute, carved so that the thin sheet of water breaks into ripples.'] : ['The four quarters', 'On level ground a garden of this kind is usually a charbagh: a square divided into quarters by walks and channels that meet in the middle.'],
      ['The pavilion', 'A pavilion usually stands astride the water, open on all sides, so that those who sat in it had the channel running under them and the whole length of the garden in front.']]) };
}

// ---- a town's open ground, for names with "maidan" or "ground": a field of grass with a worn middle, a rail and old trees round it, a plain pavilion ----
function maidan(k, p, g) {
  const st = g.style, set = g.set, C = st.stone, R = 84, sd = g.chance(.5) ? 1 : -1, s = .85 + .15 * g.size, WX = Math.round(46 * s), ZF = 44, ZB = Math.round(ZF - 92 * s), zm = (ZF + ZB) / 2, goals = g.chance(.5);
  const green = mix(set.grass, GREEN, .32), worn = g.white(mix(set.ground, '#b89f74', .62), .7), B = parts(), GL = parts(), S = parts(), wood = '#e9e6dc', tree = grows('tree', set) ? 'tree' : set.trees[0];
  g.lawn(0, zm, WX * 2, ZF - ZB, green); g.pave(0, ZF + 20, 4.4, 40, st.pave, Y.path);
  // worn ground: the track that walkers tread round the edge, the middle of the field, the mouths of the goals or a pitch of beaten earth
  for (const e of [-1, 1]) g.patch(e * (WX - 3.6), zm, 2.6, ZF - ZB - 4.6, worn, 'ground', Y.lawn + .02).patch(0, e > 0 ? ZF - 3.6 : ZB + 3.6, WX * 2 - 9.8, 2.6, worn, 'ground', Y.lawn + .02);
  k.add(new T.CircleGeometry(9, 28).rotateX(-PI / 2), 0, Y.lawn + .025, zm, 1.5, 1, 1, worn, 'ground');
  if (goals) for (const e of [-1, 1]) { const z = zm + e * (ZF - ZB) * .36; g.patch(0, z - e * 2.2, 11, 6, worn, 'ground', Y.lawn + .02); for (const a of [-1, 1]) { B.post(a * 3.66, 0, z, .06, 2.44, wood, .06, 6); k.block(a * 3.66, z, .3, .3, 0, 2.4); } B.box(0, 2.38, z, 7.44, .12, .12, wood); }
  else g.patch(sd * 2, zm, 3.2, 21, mix(worn, '#d8c69a', .5), 'ground', Y.lawn + .045);
  // a rail on low posts round the ground, open in the middle of each side, and big trees outside it
  const rc = '#d9d4c8', gap = 4; for (const e of [-1, 1]) { for (const f of [-1, 1]) { g.fence(e * WX, f > 0 ? ZF : ZB, e * WX, zm + f * gap, .9, rc); g.fence(f * gap, e > 0 ? ZF : ZB, f * WX, e > 0 ? ZF : ZB, .9, rc); }
    if (tree) for (let z = ZF - 3; z >= ZB + 2; z -= 10.5) if (Math.abs(z - zm) > 7) g.plant(tree, e * (WX + 5.2), z, 1.35 + g.r() * .3); }
  if (tree) for (let x = -WX + 6; x <= WX - 6; x += 10.5) if (Math.abs(x) > 8) g.plant(tree, x, ZF + 5.4, 1.3 + g.r() * .3);
  // the far end: a plain pavilion with two rows of seats; by the way in: a blank board, lamps, a tea stall or two
  const pz = ZB - 7.5, fy = g.pavilion(0, pz, 15, 5.6, 3.3, C, { roof: 'hip' }); for (const x of [-4.6, 0, 4.6]) seat(k, B, x, fy, pz - 1.3, 0); g.pave(0, ZB - 2.4, 6, 4.4, st.pave, Y.path); g.keep(0, pz, 9.5);
  for (const e of [-1, 1]) { seat(k, B, e * (WX + 2.2), 0, zm + e * 13, -e * PI / 2); seat(k, B, e * (WX + 2.2), 0, zm - e * 16, -e * PI / 2); lamp(k, B, GL, e * (WX + 1.2), 0, ZF + 1.2, 6.5); lamp(k, B, GL, e * (WX + 1.2), 0, ZB - 1.2, 6.5); lamp(k, B, GL, e * 3.4, 0, ZF + 3); }
  noticeBoard(k, B, -sd * 7.5, 0, ZF + 3.4, sd * .3); stall(k, B, S, sd * 9.5, ZF + 8.5, sd * -.5, '#c8392f'); if (g.size > .3) stall(k, B, S, sd * 14, ZF + 11.5, sd * -.7, '#2f8f9d');
  k.light(0, 4.4, ZF + 3, '#ffc27a', 24, 18); k.light(0, fy + 2.8, pz, '#ffc27a', 22, 14);
  B.add(k, 'smooth'); GL.add(k, 'glow'); S.add(k, 'two');
  g.trees(26, WX + 9, R + 34, { ok: (x, z) => (Math.abs(x) > WX + 8 || z < ZB - 14 || z > ZF + 8) && (z < ZF || Math.abs(x) > 8) }).scatter('bush', 12, WX + 6, R, { ok: (x, z) => Math.abs(x) > WX + 4 }).birds(6, { z: zm, y: 20 });
  const bx = sd * (WX + 2.2), bzz = zm + sd * 13;
  return { R, ground: set.ground, label: 'town maidan',
    ...g.stops([g.at(0, ZF + 1.5, 0, zm, 1.2), g.at(sd * 3, zm + 7, -sd * 2, pz, 2.2), g.at(sd * 1.4, ZB - 2.2, -sd * 3, ZF, 1.2), g.at(bx + sd * 2.6, bzz + 5.5, bx - sd * 30, zm - 12, 1.4)], g.at(sd * .7, ZF + 13, 0, zm, 1.6)),
    see: g.tell(['The way in', ['The middle of the ground', 'A maidan is the open ground of an Indian town: a field of grass or beaten earth that is kept free of buildings. It is usually given over to walkers in the early morning and to games of cricket and football in the afternoon, and now and then to a fair, a parade or a public meeting.'],
      ['The pavilion', 'A plain shelter at the edge usually serves as the pavilion for players and as shade for those who watch. The ground itself is seldom marked out for one game only. The model shows no building of the real place.'],
      ['Under the trees', 'The trees round a maidan are usually old and large. The shade under them is where spectators, tea sellers and resting walkers gather, while the middle of the ground is left to the sun.']]) };
}

// ---- open country: for sights that reached the garden builder without a telling word, or whose own name says they are no garden (a national park, a gorge, ----
// a desert, a salt flat), and for anything above the tree line. Only the kind of ground found here: a footpath, a seat, a blank board, a low rise to look out from.
const COUNTRY = { salt: 'A salt flat is usually dry, hard and white for most of the year and lies under shallow water in the monsoon months, so that almost nothing can grow on it.',
  none: 'Above the tree line of the Himalaya no trees grow. The ground is usually grass, moss and low flowers, which have only the few weeks between snow and snow to bloom.',
  cold: 'In the high cold deserts behind the main Himalaya very little rain or snow falls. The slopes are usually bare earth and rock with low thorny bushes, and green only along the streams.',
  scrub: 'Near the tree line the forest usually thins out to low bushes and open grass, and old snow often lies in the hollows well into summer.',
  conifer: 'In the hills the plants change with height: within a morning\'s climb the trees of the plains usually give way to pines, oaks or mountain grassland.',
  dry: 'In the dry west of India the usual plants are thorn trees and bushes that stand far apart, each with the little rain that falls on its own patch of ground.',
  palm: 'On the coast and in the far south the usual trees of open country are coconut and palmyra palms, with scrub and rough grass between them.',
  lush: 'Where the monsoon is heavy, open ground does not stay open for long: grass, bushes and young trees usually cover it within a few seasons unless it is grazed or cut.',
  broad: 'Open country in the plains and low hills of India is usually green through the monsoon months and yellow-brown for the rest of the year, until the first rain.' };
function country(k, p, g, o = {}) {
  const st = g.style, set = g.set, r = g.r, sd = g.chance(.5) ? 1 : -1, N = noise(g.ri(1, 99999)), alt = set.alt, R = 84, bare = set.flora === 'none' || set.flora === 'scrub';
  const dunes = !!o.dunes, salt = !dunes && (g.named('rann', 'salt') || g.opens('salt marsh', 'salt flat', 'salt flats', 'salt desert', 'salt pan', 'salt pans', 'a salt')), sandy = dunes || (!salt && (set.biome === 'desert' || g.named('desert')));
  const kx = -sd * 9, kz = -34, hx = sd * 11, hz = 12, Hk = salt ? .9 : dunes ? 4.6 : 3.2 + 2.2 * Math.min(1, set.relief / 300), amp = salt ? .25 : dunes ? 4.2 : sandy ? 2.2 : 1.5, bump = u => u < 1 ? (1 - u * u) * (1 - u * u) : 0;
  // rolling ground; dunes are long ridges that lie across the way, one after another
  const und = dunes ? (x, z) => Math.pow(N(x / 38 + 2, z / 12 + .25 * Math.sin(x / 15)), 1.4) - .3 : (x, z) => N(x / 23 + 2, z / 23) - .5;
  const H = (x, z) => .3 + und(x, z) * amp * ss(3, 12, Math.hypot(x - hx, z - hz)) * ss(92, 72, Math.hypot(x, z)) + Hk * bump(Math.hypot(x - kx, (z - kz) * 1.15) / 24); k.height = H;
  const white = !!g.snow, soil = salt ? '#dedacd' : dunes ? mix(set.ground, '#d9c391', .65) : set.ground, base = white ? SNOW : soil, rock = st.key === 'deccan' ? '#5f5a54' : set.rock, earth = g.white(salt ? '#c9c2ae' : dunes ? dk(soil, .1) : mix(set.ground, '#a08660', .8), .6);
  const way = spline([[sd * 3, 90], [sd * 6, 66], [-sd * 2, 46], [sd * 3.5, 27], [sd * 4, 12], [-sd * 3, -6], [kx + sd * 5, kz + 13], [kx, kz + 2]], 1.6), side = spline([[sd * 4, 12], [hx - sd * 2.5, hz + .5]], 1.6), nearWay = near(way), nearSide = near(side);
  const cE = col(earth), cR = col(g.white(mix(rock, soil, .35), .5)), cG = col(g.white(salt ? '#efece2' : sandy ? lt(soil, .14) : mix(set.ground, set.grass, .55), .6)), cD = col(g.white(salt ? '#c8c3b4' : dunes ? dk(soil, .12) : mix(set.ground, '#5a5a36', .3), .6)), cW = col('#f4f7f9');
  skin(k, H, base, -64, 64, -64, 90, (x, z, y, sl, c) => { const n1 = N(x / 5 + 3, z / 5), n2 = N(x / 12 + 9, z / 12 + 4), pd = Math.min(nearWay(x, z), nearSide(x, z)), f = ss(84, 60, Math.hypot(x, z)); let w = 0; const lay = (a, q) => { if (a > .02) { c.lerp(q, Math.min(1, a)); w = Math.max(w, a); } };
    if (!white) { lay(ss(.5, .75, n2) * .55 * f, cG); lay(ss(.6, .85, 1 - n2) * .4 * f, cD); if (dunes) lay(ss(.2, .5, sl) * .5 * f, cD); if (alt >= 3500 && !salt && !dunes) lay(ss(.64, .74, N(x / 9 + 30, z / 9)) * ss(.5, .2, sl) * f, cW); } if (!dunes) lay(ss(.3, .6, sl + (n1 - .5) * .3), cR);
    lay(ss(1.9, .8, pd), white ? col('#d3dbe1') : cE); lay(ss(4.6, 2.6, Math.hypot(x - hx, z - hz)) * .8, cE); lay(ss(5.5, 3, Math.hypot(x - kx, z - kz)) * .8, cE); return w; });
  for (const q of [...way, ...side]) g.keep(q[0], q[1], 1.6); g.keep(hx, hz, 4).keep(kx, kz, 4.5);
  const M = mesh(), B = parts(), stone = () => g.white(mix(rock, '#ffffff', r() * .16), .4), put = (x, z, s, d) => { M.rock(x, H(x, z) + s * .22, z, s * 1.2, s * (.6 + r() * .3), s, stone(), r() * 90, r() * 6, d); if (s > .7) { k.block(x, z, s * 1.6, s * 1.4, H(x, z) - 1, H(x, z) + s * .8); g.keep(x, z, s * 1.4); } };
  // a seat and a blank board where a side path ends; a few boulders on the rise and by the way
  seat(k, B, hx + sd * 1.2, H(hx + sd * 1.2, hz - 1.2), hz - 1.2, -sd * .5); noticeBoard(k, B, hx - sd * 1.6, H(hx - sd * 1.6, hz - 2.6), hz - 2.6, sd * .35);
  const gx = -sd * 13, gz = 21; if (!salt && !dunes) { for (let i = 0; i < 5; i++) { const a = i * 1.3 + r(), d = 1 + r() * 2.6; put(gx + Math.cos(a) * d * 1.3, gz + Math.sin(a) * d, .8 + r() * 1.3, 2); } for (let i = 0; i < 4; i++) { const a = 2.4 + i * .7 + r() * .3; put(kx + Math.cos(a) * 4.4 * sd, kz - 1 - Math.sin(a) * 3.6, .9 + r() * .9, 2); } }
  for (let i = 0; i < (salt || dunes ? 4 : bare || sandy ? 22 : 12); i++) { const a = r() * TAU, d = 16 + r() * 56, x = Math.cos(a) * d, z = Math.sin(a) * d, s = .4 + r() * r() * 1.5; if (Math.min(nearWay(x, z), nearSide(x, z)) < 2.8 + s || Math.hypot(x - hx, z - hz) < 6 || Math.hypot(x - kx, z - kz) < 7) continue; put(x, z, s, s > 1 ? 2 : 0); }
  M.add(k, 'rock'); B.add(k, 'smooth');
  // what grows here, and no more of it than the place would carry
  const off = (x, z) => Math.min(nearWay(x, z), nearSide(x, z)) > 2.4, kinds = set.trees.filter(q => q !== 'bush' && (q !== 'palm' || set.coast || set.alt < 300));
  if (dunes) { g.scatter('grass', 34, 8, 80, { ok: off, s: .7 }); if (set.flora !== 'none') g.scatter('bush', 14, 30, 84, { ok: off });
    if (g.animal('camel')) { k.scatter('camel', [[-sd * 15, NaN, 30, 1, sd * 1.9], [-sd * 19.5, NaN, 26, .92, sd * 2.5]]); for (const [x, z] of [[-sd * 15, 30], [-sd * 19.5, 26]]) { k.block(x, z, 2.4, 2.4, H(x, z) - 1, H(x, z) + 2); g.keep(x, z, 3); } } }
  else if (!salt) { if (alt < 4800) g.scatter(['grass', 'grass', 'flower'], bare || set.dry ? 60 : 120, 5, 76, { ok: off, s: bare ? .6 : 1 }); if (set.flora !== 'none') g.scatter('bush', set.dry ? 34 : bare ? 26 : 30, 8, 80, { ok: off });
    if (kinds.length) g.trees(set.dry ? 12 : 26, 14, R + 26, { kinds, ok: (x, z) => off(x, z) && Math.hypot(x - kx, z - kz) > 14 && !(z < kz && Math.abs(x - kx) < 30) }); if (kinds.length && grows(kinds[0], set)) { k.scatter(kinds[0], [[gx - sd * 4.5, NaN, gz - 2.5, 1.3, r() * 6]]); k.block(gx - sd * 4.5, gz - 2.5, .7, .7); } }
  else g.scatter('grass', 14, 20, 80, { ok: off, s: .6 });
  g.birds(4, { z: kz, y: 18 });
  const ky = H(kx, kz), zone = salt ? 'salt' : set.flora === 'scrub' ? (set.dry ? 'cold' : 'scrub') : set.flora;
  return { R, ground: soil, heightGround: soil, people: dunes ? 6 : 4, label: dunes ? 'stretch of sand dunes' : 'stretch of open country', noTrees: salt || dunes || bare || set.dry ? 1 : undefined,
    ...g.stops([g.at(sd * 1.2, 40, sd * 4, 10, 1.2), g.at(hx - sd * 5.4, hz + 4.6, hx + sd * .6, hz - 2.4, H(hx, hz) + 1.1), g.at(-sd * 4.5, 25.5, gx - sd * 2, gz - .5, 1.2), g.at(kx, kz + .6, kx - sd * 8, kz - 220, ky - 12)], g.at(sd * 5.2, 60, sd * 2, 26, 1.4)),
    see: g.tell(dunes ? ['The sand', ['The edge of the dunes', 'Wind builds a dune with a long gentle slope on the side it blows from and a short steep face on the far side, and it ripples the surface in small copies of the same shape. Footprints on a dune are usually gone by the next morning.'],
      ['Where dunes form', 'Dunes form wherever there is loose dry sand, a steady wind and little to hold the ground: in the Thar desert of western India, behind beaches, and on the floors of a few wide, cold valleys beyond the Himalaya.'], ['The high dune', VIEW]]
      : ['The footpath', ['The board', 'The open data this map uses gives this sight a name and a position but does not say what stands here. So the model shows only the kind of country it lies in: the ground, the plants and the altitude are those of this spot, while the footpath, the seat and the board are the model\'s own. The board is blank on purpose.'],
        ['The ground', COUNTRY[zone] || COUNTRY.broad], ['The view', VIEW]]) };
}

// Words of mourning: a grave, a massacre, martyrs. And words of honour, which may only mean that a garden carries somebody's name.
const GRAVE = ['massacre', 'massacres', 'martyr', 'martyrs', 'martyrdom', 'shaheed', 'shahid', 'shahidi', 'shaheedi', 'samadhi', 'samadhis', 'cemetery', 'cemeteries', 'graveyard', 'burial', 'cremation', 'cenotaph', 'cenotaphs', 'war memorial'],
  HONOUR = ['memorial', 'memorials', 'smarak', 'in memory', 'in commemoration'];
function garden(k, p, g) {
  const nm = clean(g.row.name), tx = nm + ' ' + clean(g.row.desc), north = /^(jammu kashmir|punjab|haryana|delhi|uttar pradesh|chandigarh)$/.test(clean(p.st));
  // What a row is comes from its name or from the opening words of its description: a word further on may be a passing mention.
  const BOT = ['botanical', 'botanic', 'arboretum', 'herbal', 'rose garden', 'orchid', 'orchids', 'orchidarium', 'nursery', 'medicinal'], bot = g.named(...BOT) || g.opens(...BOT);
  const kids = g.named('children', 'childrens', 'kids') || g.opens('children', 'childrens', 'kids'), other = bot || kids || g.named('tulip', 'tulips', 'rose', 'roses', 'flower', 'flowers');   // a garden of another kind that carries a name of honour
  if (g.named(...GRAVE) || g.opens(...GRAVE) || (!other && (g.named(...HONOUR) || g.opens(...HONOUR)))) return park(k, p, g, { quiet: 1 });
  const WILD = ['national park', 'national parks', 'fossil', 'fossils', 'desert', 'gorge', 'canyon', 'rann', 'dunes', 'dune', 'battery'];
  if (g.why === 'kind' || g.set.flora === 'none' || g.named(...WILD)) return country(k, p, g);
  if (g.named('maidan', 'maidaan', 'ground', 'grounds') && !g.named('garden', 'gardens', 'park', 'bagh', 'udyan')) return maidan(k, p, g);
  const named = /\b(shalimar|nishat|chashme|chashma|charbagh|char bagh|mughal)\b/.test(nm) || (g.opens('mughal garden', 'mughal gardens', 'mughal style garden', 'mughal styled garden', 'charbagh', 'char bagh') && !/\b(theme areas?|on the lines of)\b/.test(tx));
  const OTHER = ['war', 'zoo', 'zoological', 'prani', 'company', 'stadium'];
  if (!g.named(...OTHER) && !g.opens(...OTHER) && (named || (north && /\bbagh\b/.test(nm) && !/\bpark\b/.test(tx)))) return waterGarden(k, p, g, named);
  // a word of mourning further on in the text may be a passing mention: the garden is still drawn, but without what would be out of place if it is not one
  return bot ? botanic(k, p, g) : park(k, p, g, { calm: !kids && g.has(...GRAVE, ...HONOUR, 'war', 'killed', 'tragedy') });
}

// ---- viewpoint: a railed terrace where the ground falls away, a second one a flight of steps below it, and what gathers behind: ----
// a lay-by, a tea stall, a blank board. Inland the terrace stands at the brink of a bluff that the visitor walks up from behind; right
// on the shore it is a wall along the water with the lower terrace standing in it. Nothing here says what the place is beyond "a view".
const TEA = 'Wherever people stop to look at a view in India a tea stall usually follows: sweet milky tea boiled together with the leaves, and often roasted corn or peanuts in season.';
// a coin telescope on its stand, looking the way ry points
const scope = (k, B, x, y, z, ry = PI) => { const ax = Math.sin(ry), az = Math.cos(ry); B.post(x, y, z, .2, .08, '#3c4043', .2, 8).post(x, y + .08, z, .06, 1.2, '#4a5054', .05, 8).box(x, y + 1.26, z, .3, .12, .3, '#3c4043', ry).box(x, y + 1.38, z, .24, .2, .62, '#2c5f8a', ry).box(x + ax * .36, y + 1.36, z + az * .36, .3, .24, .12, '#1f2326', ry).box(x - ax * .34, y + 1.43, z - az * .34, .1, .1, .1, '#1f2326', ry); k.block(x, z, .5, .5, y, y + 1.6); };
const kettle = (B, x, y, z) => B.post(x, y, z, .13, .2, '#34363a', .09, 8).box(x, y + .2, z, .06, .08, .06, '#34363a').box(x + .34, y, z + .1, .3, .12, .22, '#c9c2b0');

function seafront(k, p, g, sd) {
  const st = g.style, set = g.set, R = 82, wz = -25, U = 1.3, Lw = .45, zn = -23, zs = -14, hw = 42, stone = st.stone, B = parts(), S = parts(), GL = parts(), run = U * 1.55, lr = (U - Lw) * 1.55;
  // The land lies low beside open water. The terrain cannot tell the open sea from a lagoon, a backwater or a harbour, and no row that comes here
  // is a beach, a lighthouse or a sea fort, so the words speak of "the water" only.
  g.sea(wz); g.patch(0, (wz + zn) / 2, hw * 2 + 40, zn - wz + .4, set.shore);
  // the promenade on its wall, steps up from the land, and a lower terrace standing out into the water
  k.box(0, 0, (zn + zs) / 2, hw * 2, U, zs - zn, stone, 'wall', { top: 1 }); B.box(0, U - .04, (zn + zs) / 2, hw * 2 - .6, .07, zs - zn - .6, st.pave);
  g.steps(0, zs + run, 8, 0, U, 'S', stone); for (const e of [-1, 1]) g.steps(e * 26, zs + run, 4, 0, U, 'S', stone);
  k.box(sd * 10, -3.4, zn - 3, 12, 3.4 + Lw, 6, stone, 'wall', { top: 1 }); B.box(sd * 10, Lw - .04, zn - 3, 11.4, .07, 5.4, st.pave); g.steps(sd * 10, zn - lr, 2.4, Lw, U, 'N', stone);
  rail(k, B, [[-sd * (hw - .2), zs + .2], [-sd * (hw - .2), zn + .2], [sd * 8.6, zn + .2]], U); rail(k, B, [[sd * 11.4, zn + .2], [sd * (hw - .2), zn + .2], [sd * (hw - .2), zs + .2]], U);
  for (const [a, b] of [[-hw + .2, -28.2], [-23.8, -4.2], [4.2, 23.8], [28.2, hw - .2]]) rail(k, B, [[a, zs + .2], [b, zs + .2]], U);
  rail(k, B, [[sd * 4.2, zn - .3], [sd * 4.2, zn - 5.8], [sd * 15.8, zn - 5.8], [sd * 15.8, zn - .3]], Lw);
  for (const x of [-33, -21, -9, 21, 33]) seat(k, B, sd * x, U + .03, -19.6, PI); for (const x of [-36, -13, 13, 36]) lamp(k, B, GL, x, U, zs + .9, 4);
  scope(k, B, -sd * 4, U + .03, zn + .9); seat(k, B, sd * 10, Lw + .03, zn - 4.9, PI);
  // behind it: the path from the road, a lay-by, a tea stall, a blank board
  g.path([[sd * 3, R - 4], [sd * 2, 40], [0, zs + run + 1]], 4); g.pave(0, zs + run + 3, 14, 5); g.pave(sd * 17, 3, 12, 9, '#5e5f61');
  k.scatter('jeep', [[sd * 18.5, NaN, 2.2, 1, PI + sd * .1]]); k.block(sd * 18.5, 2.2, 2.2, 4.2, 0, 2); g.keep(sd * 17, 3, 8);
  stall(k, B, S, -sd * 12.5, -5.5, sd * PI / 2, '#c8392f'); kettle(B, -sd * 12.5, .95, -6.2); seat(k, B, -sd * 12.6, 0, -1.6, sd * PI / 2); noticeBoard(k, B, -sd * 7, 0, zs + run + 6.5, sd * .45); g.keep(-sd * 12.5, -4, 4.5).keep(-sd * 7, zs + run + 6.5, 2);
  B.add(k, 'smooth'); S.add(k, 'two'); GL.add(k, 'glow');
  if (set.trees.length) { const row = []; for (let x = -38; x <= 38; x += 6.4) if (Math.abs(x) > 6 && Math.abs(Math.abs(x) - 26) > 3.6) { row.push([x, NaN, zs + 3.4, .95 + g.r() * .25, g.r() * 6]); k.block(x, zs + 3.4, .6, .6); g.keep(x, zs + 3.4, 2); } k.scatter(set.trees.includes('palm') ? 'palm' : set.trees[0], row); }
  g.trees(Math.round(30 + g.size * 12), 10, R + 24, { z: 26, ok: (x, z) => z > -6 && Math.abs(x - sd * 2.5) > 5 }).scatter(['bush', 'flower', 'grass'], 36, 8, 62, { z: 24, ok: (x, z) => z > -8 && Math.abs(x - sd * 2.5) > 4 });
  k.scatter('boat', [[-sd * 20, -.09, wz - 26, 1.4, .5], [sd * 36, -.09, wz - 52, 1.6, 2.2]]); g.birds(7, { z: wz - 10, y: 12 });
  return { R, ground: set.ground, ...g.stops([g.at(sd * 2.2, 9, -sd * 2, zn, U + 1.4), g.at(-sd * 1.5, zn + 1.5, -sd * 8, -220, -8), g.at(sd * 10.8, zn - 4.2, -sd * 70, -62, .6), g.at(-sd * 7.6, -2.6, -sd * 12.5, -5.6, 1.3)], g.at(sd * 3, 22, -sd * 2, zn, U + 1.6)),
    see: g.tell(['The waterfront', ['The promenade', 'A promenade is usually a broad paved walk raised on a wall along open water, with a rail, benches and lamps. It tends to fill up towards evening, when the day cools and a breeze comes off the water; the wall usually also keeps high water off the road behind it.'], ['The lower terrace', VIEW], ['The tea stall', TEA]]) };
}

function viewpoint(k, p, g) {
  const st = g.style, set = g.set, r = g.r, sd = g.chance(.5) ? 1 : -1, alt = set.alt, bare = set.flora === 'none' || set.flora === 'scrub', high = alt >= 3800;
  // Low ground beside open water: a promenade on a wall. Only where the row has a position of its own (one placed at its town says nothing about a shore)
  // and its name and opening words do not speak of a hill or a forest.
  const UP = ['hill', 'hills', 'hilltop', 'peak', 'mountain', 'mountains', 'forest', 'forests', 'cliff', 'cliffs', 'rock', 'rocks', 'mudi', 'mala', 'malai', 'betta', 'fort', 'valley'];
  if (g.named('dune', 'dunes')) return country(k, p, g, { dunes: 1 });   // sand, not a terrace
  if (set.coast && alt < 30 && !p.at && !g.named(...UP) && !g.opens(...UP)) return seafront(k, p, g, sd);
  // The drop follows the real land: hardly a rise where the country is flat, a high brink where the relief is large. A vehicle and its lay-by only below the
  // tree line and only where the row does not speak of walking up.
  const WALK = ['hike', 'hikes', 'hiking', 'trek', 'treks', 'trekking', 'trail', 'trails', 'walk', 'walks', 'climb'], onFoot = high || g.named(...WALK) || g.opens(...WALK), flat = set.relief < 25;
  const N = noise(g.ri(1, 99999)), R = 84, Ht = flat ? 2 : Math.min(20, Math.round(4 + set.relief / 42 + 3 * g.size)), drop = Math.min(3, Math.max(1, Ht * .45)), zc = -3, U = Ht + .45, Lw = U - drop, white = !!g.snow, base = white ? SNOW : set.ground, steep = set.relief > 300 ? .9 : 1.35;
  const tw = 24, zn = -17.5, zs = -8.5, lx0 = sd * 12.3, lx1 = sd * 27, lz0 = -24, lz1 = -13.5, zst = -15.7, run = drop * 1.55, stone = g.white(st.stone, .15), rock = st.key === 'deccan' ? '#6a645d' : set.rock, tar = g.white('#5e5f61', .3);
  // the bluff: a level top, a steep drop beyond the terrace, easier slopes to the sides and a long gentle way up from behind; the ground is cut down where the lower terrace stands
  const H0 = (x, z) => { const dz = z - zc, n = dz < 0, ox = Math.max(0, Math.abs(x) - 17), oz = n ? Math.max(0, -dz - 13) : Math.max(0, dz - 12), d = Math.hypot(ox / Math.max(8, Ht * 2.6), oz / (n ? Math.max(5, Ht * steep) : Math.max(22, Math.min(64, Ht * 5.6)))); if (d >= 1) return 0;
    return Ht * (1 - ss(0, 1, d)) + (N(x / 12 + 7, z / 12) - .5) * Math.min(2, Ht / 3) * ss(.08, .4, d) * ss(1, .7, d) * (n ? 1 : ss(9, 20, Math.abs(x))); };
  const H = (x, z) => { const h = H0(x, z), ex = Math.max(0, sd > 0 ? Math.max(lx0 - x, x - lx1) : Math.max(x - lx0, lx1 - x)), ez = Math.max(0, lz0 - z, z - lz1), w = ss(3, .4, Math.hypot(ex, ez)); return w ? lerp(h, Math.min(h, Lw - .4), w) : h; };
  k.height = H;
  const way = spline([[sd * 5, 94], [sd * 7, 72], [sd * 2, 50], [sd * 7.5, 30], [sd * 9.5, 14], [sd * 9.5, 6]], 1.6), nearWay = near(way, 4);
  const cR = col(g.white(rock, .5)), cS = col(g.white(lt(rock, .16), .6)), cE = col(g.white(mix(set.ground, '#a08660', .8), .6)), cA = col(tar), cW = col('#f4f7f9');
  skin(k, H, base, -60, 60, -52, 92, (x, z, y, sl, c) => { const n1 = N(x / 5 + 3, z / 5), n2 = N(x / 11 + 9, z / 11 + 4), pd = nearWay(x, z); let w = 0; const lay = (a, q) => { if (a > .02) { c.lerp(q, Math.min(1, a)); w = Math.max(w, a); } };
    lay(ss(.5, .85, sl + (n1 - .5) * .4), cR); lay(ss(.4, .8, sl) * ss(.5, .8, n1), cS); if (bare && alt >= 3500 && !white) lay(ss(.62, .72, n2) * ss(.6, .3, sl), cW);
    lay(ss(17, 12, Math.hypot(x * .8, z - 1)) * ss(Ht - .6, Ht - .2, y) * .85, white ? col('#d3dbe1') : cE); lay(onFoot ? ss(2, .9, pd) : ss(3, 2.1, pd), onFoot ? (white ? col('#d3dbe1') : cE) : cA); return w; });
  const M = mesh(), Rd = mesh(), B = parts(), S = parts(), GL = parts(), GH = grid(H), stoneC = () => g.white(mix(rock, '#ffffff', r() * .16), .4);
  if (!onFoot) Rd.strip(way, 4.2, GH, tar, .07, 2); for (const q of way) g.keep(q[0], q[1], onFoot ? 1.8 : 2.8);
  // the upper terrace at the brink, paved, with a rail on three sides; the lower one beside and below it, reached by a flight of steps
  k.box(0, U - 6.5, (zn + zs) / 2, tw, 6.5, zs - zn, stone, 'wall', { top: 1 }); B.box(0, U - .04, (zn + zs) / 2, tw - .6, .07, zs - zn - .6, g.white(st.pave, .3)).box(0, Ht - .1, zs + .32, tw - 3, .33, .64, lt(stone, .1)); k.floor(0, zs + .32, tw - 3, .64, Ht + .23);
  k.box(sd * 19.65, Lw - 9, (lz0 + lz1) / 2, 14.7, 9, lz1 - lz0, stone, 'wall', { top: 1 }); B.box(sd * 19.65, Lw - .04, (lz0 + lz1) / 2, 14.1, .07, lz1 - lz0 - .6, g.white(st.pave, .3));
  for (const x of [15.5, 20, 24.5]) B.box(sd * x, Lw - 8, lz0 - .35, 1, 7.7, .7, dk(stone, .08));
  g.steps(sd * (12 + run), zst, 2.2, Lw, U, sd > 0 ? 'E' : 'W', stone);
  rail(k, B, [[-sd * 11.8, zs + .2], [-sd * 11.8, zn + .2], [sd * 11.8, zn + .2]], U); rail(k, B, [[sd * 11.8, zst + 1.3], [sd * 11.8, zs + .2]], U);
  for (const e of [-1, 1]) rail(k, B, [[sd * 12, zst + e * 1.2], [sd * (12 + run), zst + e * 1.2]], x => U - drop * Math.min(1, Math.max(0, (Math.abs(x) - 12) / run)));
  rail(k, B, [[sd * 12.6, lz0 + .2], [sd * 26.8, lz0 + .2], [sd * 26.8, lz1 - .2]], Lw);
  for (const x of high ? [-8.5, -1.5, 6] : [-1.5, 6]) seat(k, B, sd * x, U + .03, -14.4, PI); seat(k, B, sd * 21, Lw + .03, -16.2, PI);
  if (!high) shelter(k, B, S, -sd * 8.4, U, -13.2, 4.6, 3.4, 2.3, st.stone, g.white(st.roof, .7), -1);   // a roofed seat that looks out over the edge
  if (!high) { scope(k, B, -sd * 4.2, U + .03, zn + .9); for (const e of [-1, 1]) lamp(k, B, GL, e * 11, U, zs + .8, 3.6); }
  // behind the terrace: the lay-by where the road ends, a tea stall (below the tree line), a blank board
  if (!onFoot) { B.box(sd * 9.5, Ht - .3, 2.5, 9, .42, 9, tar); k.floor(sd * 9.5, 2.5, 9, 9, Ht + .12); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.box(sd * 9.5 + a * 4.4, Ht + .12, 2.5 + b * 4.4, .3, .22, .3, '#e9e6dc');   // 7 cm clear of the painted ground
    k.scatter('jeep', [[sd * 11.3, Ht + .12, 1.2, 1, PI + sd * .1]]); k.block(sd * 11.3, 1.2, 2.2, 4.2, Ht, Ht + 2); }
  if (high) for (let i = 0; i < 9; i++) { const a = PI * (.15 + 1.1 * i / 8), x = -sd * 10 - sd * Math.cos(a) * 2.8, z = 2 - Math.sin(a) * 2.4, s = .7 + r() * .3; M.rock(x, Ht + s * .4, z, s * 1.1, s * .85, s * .9, stoneC(), r() * 90, a, 0); k.block(x, z, s * 1.4, s * 1.4, Ht - 1, Ht + s * 1.2); }
  else { stall(k, B, S, -sd * 10.5, 1.5, sd * PI / 2, '#c8392f', Ht); kettle(B, -sd * 10.5, Ht + .95, .8); seat(k, B, -sd * 10.6, Ht, 5.4, sd * PI / 2); }
  noticeBoard(k, B, -sd * 6.4, Ht, 7.6, sd * .5);
  for (let i = 0; i < 22; i++) { const x = (r() - .5) * 64, z = zn - 2.5 - r() * Math.max(6, Ht * 1.25), s = .6 + r() * r() * 2, tn = r() * 90, tu = r() * 6; if (sd * x > 9 && sd * x < 31 && z > lz0 - 4) continue; M.rock(x, H(x, z) + s * .2, z, s * 1.2, s * .75, s, stoneC(), tn, tu, s > 1 ? 2 : 1); if (s > .9) k.block(x, z, s * 1.5, s * 1.3, H(x, z) - 1, H(x, z) + s * .8); }
  M.add(k, 'rock'); Rd.add(k, 'ground'); B.add(k, 'smooth'); S.add(k, 'two'); GL.add(k, 'glow');
  // plants by height; nothing tall in front of the view
  const off = (x, z) => !(Math.abs(x) < 15.5 && z > zn - 1.5 && z < 10.5) && !(sd * x > 11 && sd * x < 29.5 && z > lz0 - 2 && z < lz1 + 4) && nearWay(x, z) > 3.4;
  if (alt < 4800) g.scatter(['grass', 'grass', 'flower'], bare ? 60 : 110, 8, 70, { z: 8, ok: off, s: bare ? .6 : 1 }); if (set.flora !== 'none') g.scatter('bush', bare ? 18 : 30, 12, 76, { z: 10, ok: off });
  if (!bare) { g.trees(Math.round(46 + g.size * 12), 15, R + 24, { z: 24, s: .95, ok: (x, z) => off(x, z) && z > -8 && (Math.abs(x) > 11 || z > 62) });
    // a few trees on the edges of the top, to frame the terrace without standing in the view
    const F = []; for (const [x, z] of [[18.5, 5], [21.5, -2.5], [19.5, 13], [-18.5, 8], [-21, 0], [-19, -6.5], [-22.5, 14.5]]) { F.push([x, NaN, z, .9 + r() * .3, r() * 6]); k.block(x, z, .6, .6); } k.scatter(set.trees[0], F); }
  g.birds(5, { z: zn - 22, y: Ht + 9 });
  // the visit begins on the terrace, looking out over the rail: the view is the sight, and what gathers behind it comes last
  return { R, ground: set.ground, heightGround: set.ground, people: high ? 5 : undefined, noTrees: Ht < 7 ? 1 : undefined,   // from a low terrace the far trees would stand in the view
    ...g.stops([g.at(-sd * 3.6, zs - 1.3, sd * 16, zn - 26, U - 6), g.at(-sd * .6, zn + 1.6, -sd * 10, -230, U - 13 - Ht), g.at(sd * 24.5, lz0 + 1.6, -sd * 6, zn - 4, U - 1.2), g.at(-sd * 5.4, 4.8, -sd * 11, 1.2, Ht + 1.25)], g.at(sd * 2.4, zs - 2.6, -sd * 1.5, -170, U - 14)),
    see: g.tell(['The terrace', ['At the rail', high ? 'Above the tree line the air is thin and very clear, so far ridges usually look nearer than they are. A viewpoint this high is usually no more than a levelled terrace with a rail: wind and cold keep most visits short.' : flat ? 'Where the country is level, a viewpoint is usually no more than a low terrace at the edge of open ground or water, set to face the sunrise or the sunset. Haze often hides the far distance in the hot months; the clearest days usually come just after rain and on winter mornings.' : 'A viewpoint is usually set where a ridge ends in a steep drop, so that nothing stands between the visitor and the land below. Haze often hides the far distance in the hot months; the clearest days usually come just after rain and on winter mornings.'],
      ['The lower terrace', 'Where many people come, a second terrace is often built a few steps below the first, which doubles the room at the rail. ' + VIEW], high ? ['The windbreak', 'Above the tree line there is no timber, so the usual shelter at a high viewpoint is a low ring of loose stones to sit behind, out of the wind.'] : ['The tea stall', TEA]]) };
}

// ---- pass: the way over a saddle between two shoulders of hill. What kind of way is decided by the row's name and opening words alone: a tar road ----
// with its board, kerb stones and a parked jeep only where they name a road or a ghat; a worn foot track where they speak of trekking, and on the
// unnamed high passes of the Himalaya; otherwise an unsurfaced way that claims neither. A cairn with strings of plain flags in the Himalaya or a
// small shelter elsewhere, old snow above 3,500 m. o.trail: the same ground as a stretch of a long trail (for the trek and trail names of 'peak').
const bigBoard = (k, B, x, y, z, ry, c) => { const ax = Math.sin(ry), az = Math.cos(ry); for (const s of [-1, 1]) B.box(x + az * s * 1.45, y - .4, z - ax * s * 1.45, .12, 3.8, .12, '#4a4d50', ry); B.box(x, y + 1.9, z, 3.3, 1.45, .08, dk(c, .3), ry).box(x + ax * .05, y + 1.98, z + az * .05, 3.1, 1.29, .03, c, ry); k.block(x, z, Math.abs(az) > .7 ? 3.2 : .5, Math.abs(az) > .7 ? .5 : 3.2, y - 1, y + 3.4); };
function pass(k, p, g, o = {}) {
  const st = g.style, set = g.set, r = g.r, sd = g.chance(.5) ? 1 : -1, N = noise(g.ri(1, 99999)), alt = set.alt, ice = alt >= 5500, bare = ice || set.flora === 'none' || set.flora === 'scrub';
  // Words of walking win over words of driving, and a word further on in the description decides nothing: a bus to the trailhead is not a road over the pass.
  const TREK = ['trek', 'treks', 'trekking', 'trekkers', 'trekker', 'trail', 'trails', 'col', 'glacier', 'footpath', 'hike', 'hikes', 'hiking', 'bridle path', 'mule track'], ROAD = ['ghat', 'ghats', 'ghati', 'churam', 'road', 'roads', 'highway', 'motorable', 'motor road', 'expressway'];
  const trail = !!o.trail, trek = trail || g.named(...TREK) || g.opens(...TREK), roadN = !trek && (g.named(...ROAD) || g.opens(...ROAD)), mtn = st.key === 'tibetan' || st.key === 'himalaya';
  const hima = st.key === 'tibetan' || (st.key === 'himalaya' && alt >= 2600), foot = trek || (!roadN && (ice || (mtn && alt >= 3800))), road = roadN && !foot, kit = road && !ice;
  const R = 86, z0 = -6, Hc = 5, A1 = 19 + 8 * g.size, A2 = 13 + 6 * g.size, f1 = g.rg(0, 6), xr = z => 3.2 * Math.sin(z / 34 + f1) * ss(0, 30, Math.abs(z - z0)), bump = u => Math.abs(u) < 1 ? (1 - u * u) * (1 - u * u) : 0;
  // the saddle: the way climbs a little to the crest and falls beyond it; on either side the ground rises to a shoulder and falls away again behind
  const H = (x, z) => { const E = ss(1, .5, Math.hypot(x / 92, (z - z0) / 96)); if (!E) return 0; const dx = x - xr(z), a = Math.abs(dx);
    return (Hc * bump((z - z0) / 78) + (dx * sd > 0 ? A1 : A2) * ss(5.5, 46, a) * (.75 + .5 * N(x / 19 + 3, z / 19)) + (N(x / 6 + 11, z / 6) - .5) * 1.6 * ss(7, 16, a)) * E; };
  k.height = H;
  const white = !!g.snow || ice, base = white ? SNOW : set.ground, rock = ice ? '#6f6a66' : st.key === 'deccan' ? '#5f5a54' : set.rock, tar = g.white(hima ? '#7d766b' : '#5e5f61', .82), stone = () => g.white(mix(rock, '#ffffff', r() * .16), .4);
  const way = []; for (let z = 88; z >= -88; z -= 2) way.push([xr(z), z]); const nearWay = near(way, 6), jx = xr(z0 + 14) - sd * 6.4, jz = z0 + 14, cx = xr(z0 - 1.5) + sd * 8.4, cz = z0 - 1.5, cy = H(cx, cz), ux = xr(z0 + 6) - sd * 21, uz = z0 + 6;
  const cR = col(g.white(mix(rock, set.ground, .5), .5)), cS = col(g.white(mix(lt(rock, .18), set.ground, .5), .6)), cV = col(g.white(mix(set.ground, '#8f8a80', .6), .5)), cE = col(g.white(mix(set.ground, '#a08660', .8), .6)), cW = col('#f4f7f9'), cI = col('#b4c6d6'), cT = col('#d3dbe1');
  // the colours stay close to those of the land around and thin out towards the rim of the site, so that the pass does not stand in it as a pale patch
  skin(k, H, base, -64, 64, -72, 88, (x, z, y, sl, c) => { const n1 = N(x / 5 + 3, z / 5), n2 = N(x / 11 + 9, z / 11 + 4), pd = nearWay(x, z), f = ss(90, 58, Math.hypot(x, z - z0)); let w = 0; const lay = (a, q) => { if (a > .02) { c.lerp(q, Math.min(1, a)); w = Math.max(w, a); } };
    if (ice) { lay(ss(.5, .8, n2) * .45, cI); lay(ss(.42, .7, sl + (n1 - .5) * .5), cR); lay(ss(foot ? 1.8 : 5.4, foot ? .8 : 3.6, pd) * .8, cT); return w; }
    lay(ss(.42, .8, sl + (n1 - .5) * .4) * f, cR); lay(ss(.3, .6, sl) * ss(.45, .8, n1) * .8 * f, cS); if (bare) lay(ss(.56, .72, n1) * .45 * f, cS); if (alt >= 3500 && !white) lay(ss(.58, .66, n2 + (n1 - .5) * .22) * ss(.75, .4, sl) * ss(1, 4, y) * ss(4, 7, pd) * f, cW);
    if (foot) lay(ss(2, .9, pd), white ? cT : cE); else if (!road) lay(ss(3.1, 1.7, pd) * (.82 + .18 * n1) * ss(80, 62, Math.abs(z)), white ? cT : cV); else { lay(ss(5.4, 3.6, pd) * ss(86, 70, Math.abs(z)), cV); if (kit) lay(ss(7, 4.5, Math.hypot(x - jx, (z - jz) * .62)), cV); }
    lay(ss(3, 1.2, Math.hypot(x - ux, z - uz)) * .8, white ? cT : cE); return w; });
  const M = mesh(), Rd = mesh(), B = parts(), S = parts(), GH = grid(H);
  if (road) { const cA = col(tar), cB = col(base), cc = new T.Color(); Rd.strip(way, 6.2, GH, t => cc.copy(cA).lerp(cB, ss(.8, .98, Math.abs(t * 2 - 1))), .06, 3); if (!hima && kit && !white) for (let z = 66; z > -68; z -= 5) B.box(xr(z), GH(xr(z), z) + .07, z, .13, .02, 1.7, '#e9e6dc', Math.atan2(xr(z - 1) - xr(z + 1), -2)); }
  for (const q of way) g.keep(q[0], q[1], foot ? 1.8 : road ? 4.2 : 3); g.keep(ux, uz, 2.2);
  // at the crest: the cairn and its flags, or the shelter; the blank board, a milestone with nothing on it, white stones along the edge of the road
  if (hima || foot) { M.rock(cx, cy + .1, cz, 1.8, .6, 1.6, stone(), r() * 90, r() * 6, 2); cairn(M, cx, cy + .6, cz, ice ? 1.3 : 1.7, g.white(lt(rock, .12), .25), r); k.block(cx, cz, 2.8, 2.6, cy - 1, cy + 2.4);
    if (hima && !ice) { const top = [cx, cy + 4.5, cz]; B.post(cx, cy + 1.3, cz, .05, 3.2, '#6a5a48', .035, 6); for (const [ax, az] of [[sd * 7, -5], [sd * 4.5, 6.5], [-sd * 3.4, -6], [sd * 9, 1]]) { const x = cx + ax, z = cz + az, y = H(x, z); M.rock(x, y + .15, z, .5, .4, .45, stone(), r() * 90, r() * 6, 0); flagLine(S, top, [x, y + .45, z], .7, 10); } } }
  else { shelter(k, B, S, cx + sd * 1.4, H(cx + sd * 1.4, cz + 2) + .1, cz + 2, 4.4, 3.2, 2.3, st.stone, '#7d4a3a', 1); g.keep(cx + sd * 1.4, cz + 2, 4.2); }
  g.keep(cx, cz, 3);
  if (kit) { const bx = xr(z0 + 5) - sd * 5.8, bz = z0 + 5; bigBoard(k, B, bx, H(bx, bz), bz, sd * .25, hima ? '#e3b530' : '#2f7d4f'); g.keep(bx, bz, 2.4);
    const mx = xr(z0 + 22) + sd * 3.7, mz = z0 + 22, my = H(mx, mz); B.box(mx, my - .1, mz, .36, .6, .18, '#f0ede2').box(mx, my + .5, mz, .36, .16, .18, '#e3b530');
    for (let z = z0 - 22; z <= z0 + 30; z += 4) for (const e of [-1, 1]) { const x = xr(z) + e * 3.55; if (Math.hypot(x - jx, z - jz) < 7) continue; B.box(x, GH(x, z) - .1, z, .3, .5, .3, (z / 4 & 1) ? '#f0ede2' : '#e3b530'); }
    k.scatter('jeep', [[jx, H(jx, jz) + .04, jz, 1, sd * .07]]); k.block(jx, jz, 2.2, 4.2, H(jx, jz) - 1, H(jx, jz) + 2); g.keep(jx, jz, 4.5); }
  else if (!foot) { const bx = xr(z0 + 6) - sd * 4.4, bz = z0 + 6; noticeBoard(k, B, bx, H(bx, bz), bz, sd * .5); g.keep(bx, bz, 2); }   // an unnamed way: a small blank board, nothing that belongs to a motor road
  // loose rock on the slopes, and banks of old snow beside the way where the pass is high
  for (let i = 0; i < (bare ? 46 : 30); i++) { const z = z0 + (r() - .5) * 120, e = r() < .5 ? -1 : 1, x = xr(z) + e * (7 + r() * r() * 46), s = .4 + r() * r() * (ice ? 2.2 : 1.7), tn = r() * 90, tu = r() * 6; if (Math.hypot(x - jx, z - jz) < 7 || Math.hypot(x - cx, z - cz) < 6 || Math.hypot(x - ux, z - uz) < 3.5 || Math.hypot(x, z) > R - 5) continue;
    M.rock(x, H(x, z) + s * .2, z, s * 1.2, s * .7, s, stone(), tn, tu, s > 1 ? 2 : 0); if (s > .8) { k.block(x, z, s * 1.5, s * 1.3, H(x, z) - 1, H(x, z) + s * .8); g.keep(x, z, s * 1.4); } }
  if (alt >= 3500 && !ice && !white) for (let i = 0; i < 9; i++) { const z = z0 + (r() - .5) * 70, e = r() < .5 ? -1 : 1, x = xr(z) + e * (5.2 + r() * 2.5), s = 1 + r() * 1.3, tn = r() * 90; if (Math.hypot(x - jx, z - jz) < 7 || Math.hypot(x - cx, z - cz) < 6) continue; M.rock(x, H(x, z) + .05, z, s * 1.5, s * .32, s, '#eef2f5', tn, r() * 6, 2); }
  M.add(k, 'rock'); Rd.add(k, 'ground'); B.add(k, 'smooth'); S.add(k, 'two');
  const off = (x, z) => Math.abs(x - xr(z)) > (foot ? 3 : road ? 6.5 : 4.6) && Math.hypot(x - jx, z - jz) > 7 && Math.hypot(x - cx, z - cz) > 6 && Math.hypot(x - ux, z - uz) > 3;
  if (!ice && alt < 4800) { g.scatter(['grass', 'grass', 'flower'], bare ? 60 : 120, 6, 74, { ok: off, s: bare ? .5 : 1 }); if (set.flora !== 'none') g.scatter('bush', bare ? 22 : 30, 8, 78, { ok: off }); }
  if (!bare) g.trees(Math.round(64 + g.size * 16), 12, R + 22, { s: .95, kinds: set.trees.filter(q => q !== 'palm' || set.trees.length < 2), ok: (x, z) => off(x, z) && Math.abs(x - xr(z)) > 9 });
  g.birds(ice ? 2 : 4, { z: z0, y: Hc + 22 });
  const s1 = g.at(xr(34) + sd * 1.2, 34, xr(z0), z0, Hc + 2), s2 = g.at(xr(z0 + 3) + sd * 3.2, z0 + 4.2, cx, cz, cy + 1.7), s3 = g.at(xr(z0 - 15) - sd * 1, z0 - 15, xr(-80), -240, Hc - 34), s4 = g.at(ux, uz, cx, cz - 1, cy + .6);
  const CAIRN = hima && !ice ? (trail ? 'On Himalayan trails a cairn with strings of plain coloured flags usually marks a high point of the way: each passer-by adds a stone, and the flags are left to fray in the wind.' : 'Travellers in the Himalaya usually mark the top of a pass: a cairn to which each passer-by adds a stone, and strings of plain coloured flags that are left to fray in the wind.')
    : trail ? 'A cairn usually marks a trail where it crosses a rise or where the way could be lost. Walkers often add a stone as they go by, and in cloud the pile shows where the path runs.' : 'A cairn usually marks the top of a pass. Walkers often add a stone as they go by, and in cloud or snow the pile shows where the way over lies.';
  // the last words say what kind of way the model shows, and only a way that the row itself names is spoken of as a fact
  const LAST = trail ? 'A trek or a trail is a route of many kilometres. This model shows a short stretch of one where it crosses a spur: a worn path, a cairn and the kind of ground found at this height. The route itself is not drawn.'
    : ice ? 'Passes above about 5,500 metres usually lie under snow and ice for much of the year, and the air there is only about half as dense as at sea level. The model shows rock, snow and a cairn and no visitors.'
    : trek ? 'A pass without a road is usually crossed on a worn track marked by cairns, and often only in the summer months, when the snow has gone from the way up.'
    : foot ? 'A high pass in the Himalaya usually lies above the last trees: the ground is rock, thin grass and old snow, the air is thin, and the weather can turn within the hour. The model shows a worn track, because the open data does not say what kind of way crosses here.'
    : !road ? 'The model shows an unsurfaced way over the pass, because the open data does not say whether a road, a cart track or only a footpath crosses here. In the hills of India all three are common.'
    : hima ? 'High roads in the Himalaya are usually open only for part of the year: snow closes most of the passes from late autumn, and the road has to be cut clear again in early summer. Old snow often lies beside it all season.' : 'In the Ghats and other hill ranges a road up to a pass usually climbs in hairpin bends, and in much of India such a road is itself called a ghat.';
  return { R, ground: ice ? SNOW : set.ground, heightGround: ice ? SNOW : set.ground, people: ice ? 0 : foot || alt >= 3800 ? 5 : undefined, label: trail ? 'stretch of hill trail' : undefined, ...g.stops([s1, s2, s3, s4], g.at(xr(46) - sd * 2.6, 46, xr(z0) + sd * 2, z0, Hc + 3.4)),
    see: g.tell([trail ? 'The trail' : road ? 'The road up' : 'The way up',
      hima || foot ? [hima && !ice ? 'The cairn and the flags' : 'The cairn', CAIRN]
        : ['The shelter', road ? 'A pass is the lowest way across a ridge, so the old mule track and the modern road usually cross at the same notch. A small shelter often stands at the top, where travellers wait out rain or mist.' : 'A pass is the lowest way across a ridge, so footpaths, old mule tracks and, where one was built, the road usually all cross at the same notch. A small shelter often stands at the top, where travellers wait out rain or mist.'],
      [trail ? 'The way on' : 'The far side', VIEW], [trail ? 'Beside the trail' : road ? 'Above the road' : foot ? 'Above the track' : 'Beside the way', LAST]]) };
}

// ---- forest: a trail through dense trees of the kind that grows here. A rest house in a clearing, a stream crossed on stepping stones, ----
// a wooden watchtower on a low rise, undergrowth, and clumps of bamboo in the east. Birds only, unless the row itself names deer.
// Rows that name mangroves get their own scene (mangroves, below).
const bamboo = (M, x, y, z, r, s = 1) => { const n = 7 + Math.floor(r() * 4); for (let i = 0; i < n; i++) { const a = r() * TAU, d = r() * .55 * s, lean = .1 + r() * .2, h = (6.5 + r() * 3.5) * s, bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d, cx = Math.cos(a), cz = Math.sin(a), c = mix('#7d9a3c', '#b5a94f', r() * .5), at = t => [bx + cx * lean * h * t * t, y - .2 + (h + .2) * t * (1 - .1 * t), bz + cz * lean * h * t * t];
    M.grid(3, 4, (u, v) => { const q = at(v), rad = .075 * s * (1 - .62 * v), f = u * TAU; return [q[0] + Math.cos(f) * rad, q[1], q[2] + Math.sin(f) * rad]; }, c);
    for (let j = 0; j < 4; j++) { const q = at(.5 + j * .15 + r() * .05), f = a + (r() - .5) * 2.6, l = (1.1 + r() * 1) * s, ux = Math.cos(f), uz = Math.sin(f), w = l * .2; M.quad(q, [q[0] + ux * l * .6 - uz * w, q[1] - l * .1, q[2] + uz * l * .6 + ux * w], [q[0] + ux * l, q[1] - l * .42, q[2] + uz * l], [q[0] + ux * l * .6 + uz * w, q[1] - l * .1, q[2] + uz * l * .6 - ux * w], mix('#6f9a3a', '#93ad45', r() * .6), [0, 1, 0]); } } };
// a watchtower on four legs: ties and cross-braces, a railed platform under a small roof, a ladder. Nobody climbs it.
const tower = (k, B, S, x, y, z, rc, wood = '#7a5a3c') => { const h = 6.2, a = 1.5, dw = dk(wood, .25), py = y + h;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { B.post(x + sx * a, y - .6, z + sz * a, .13, h + .6, wood, .1, 6).box(x + sx * (a + .25), py + .14, z + sz * (a + .25), .09, 2.1, .09, wood); k.block(x + sx * a, z + sz * a, .4, .4, y - 1, py); }
  for (const t of [2.1, 4.2]) for (const s of [-1, 1]) B.box(x, y + t, z + s * a, a * 2 + .1, .1, .1, dw).box(x + s * a, y + t, z, .1, .1, a * 2 + .1, dw);
  for (const s of [-1, 1]) for (const e of [-1, 1]) { S.quad([x - a * e, y + .3, z + s * (a + .02)], [x + a * e, y + 2.1, z + s * (a + .02)], [x + a * e, y + 2.22, z + s * (a + .02)], [x - a * e, y + .42, z + s * (a + .02)], [0, 0, s], dw); S.quad([x + s * (a + .02), y + 2.3, z - a * e], [x + s * (a + .02), y + 4.2, z + a * e], [x + s * (a + .02), y + 4.32, z + a * e], [x + s * (a + .02), y + 2.42, z - a * e], [s, 0, 0], dw); }
  B.box(x, py, z, a * 2 + 1, .14, a * 2 + 1, wood); for (const s of [-1, 1]) for (const t of [.55, 1.05]) B.box(x, py + .14 + t, z + s * (a + .25), a * 2 + .5, .07, .07, dw).box(x + s * (a + .25), py + .14 + t, z, .07, .07, a * 2 + .5, dw);
  const e = py + 2.24, o = a + .75, top = [x, e + 1.25, z]; for (const [p1, p2, n] of [[[-o, o], [o, o], [0, .6, 1]], [[o, o], [o, -o], [1, .6, 0]], [[o, -o], [-o, -o], [0, .6, -1]], [[-o, -o], [-o, o], [-1, .6, 0]]]) S.quad([x + p1[0], e, z + p1[1]], [x + p2[0], e, z + p2[1]], top, top, n, n[2] > 0 || n[0] > 0 ? rc : dk(rc, .12));
  // the ladder leans against the +z side
  const z1 = z + a + .3, z2 = z + a + 2.1; for (const s of [-1, 1]) S.quad([x + s * .36, y, z2], [x + s * .36, py + .1, z1], [x + s * .36, py + .1, z1 + .1], [x + s * .36, y, z2 + .1], [s, 0, 0], dw); for (let i = 1; i < 16; i++) { const t = i / 16; B.box(x, y + (h + .1) * t, lerp(z2, z1, t) + .03, .72, .05, .06, wood); }
  k.block(x, (z1 + z2) / 2 + .1, 1, 2, y - 1, y + 2.4); return py; };
// a forest rest house on a low plinth: a verandah in front under the long slope of the roof, a door, two windows, a chimney
const restHouse = (k, B, S, x, y, z, wall, rc, trim = '#3f5f45') => { const w = 9.6, d = 7.2, f = y + .45, hw = 2.9, zb = z - 1.2, e = f + hw, rise = 1.7, zf = z + d / 2 - .25, ridge = zb - .1;
  k.box(x, y - .7, z, w, 1.15, d, '#8d877b', 'wall', { top: 1 }); k.box(x, f, zb, w - 1, hw, d - 2.6, wall, 'smooth');
  const zw = zb + (d - 2.6) / 2; B.box(x, f, zw + .02, 1.1, 2.1, .08, trim).box(x, f + 2.1, zw + .04, 1.4, .12, .12, dk(trim, .2)); for (const s of [-1, 1]) B.box(x + s * 2.7, f + 1, zw + .02, 1.1, 1.15, .08, '#26323a').box(x + s * 2.7, f + .92, zw + .05, 1.3, .1, .14, trim).box(x + s * 2.7, f + 1.52, zw + .06, 1.1, .05, .05, trim);
  for (const s of [-1.5, -.5, .5, 1.5]) { B.box(x + s * (w - .6) / 3, f, zf, .14, 2.25, .14, trim); k.block(x + s * (w - .6) / 3, zf, .3, .3, f, f + 2.25); } B.box(x, f + 2.25, zf, w - .2, .12, .16, trim).box(x, e, zw - .1, w - 1, .62, .2, wall); for (const s of [-1, 1]) B.box(x + s * 3, f + .85, zf, 3, .06, .06, trim);
  for (const s of [-1, 1]) B.box(x + s * (w / 2 - .32), f, zw + 1, .06, .9, 1.6, trim);
  S.quad([x - w / 2 - .4, f + 2.3, z + d / 2 + .35], [x + w / 2 + .4, f + 2.3, z + d / 2 + .35], [x + w / 2 + .4, e + rise, ridge], [x - w / 2 - .4, e + rise, ridge], [0, 1, .5], rc); S.quad([x - w / 2 - .4, e - .15, zb - (d - 2.6) / 2 - .45], [x + w / 2 + .4, e - .15, zb - (d - 2.6) / 2 - .45], [x + w / 2 + .4, e + rise, ridge], [x - w / 2 - .4, e + rise, ridge], [0, 1, -.5], dk(rc, .12));
  for (const s of [-1, 1]) S.quad([x + s * (w / 2 - .5), e, zb - (d - 2.6) / 2], [x + s * (w / 2 - .5), e, zw], [x + s * (w / 2 - .5), e + .62, zw], [x + s * (w / 2 - .5), e + rise * .93, ridge], [s, 0, 0], wall);
  B.box(x, e + rise - .05, ridge, w + .9, .1, .2, dk(rc, .25)).box(x + 2.6, e + .4, zb - .6, .6, 1.9, .6, '#8d877b').box(x + 2.6, e + 2.3, zb - .6, .76, .1, .76, '#6f6a60').box(x, y - .1, z + d / 2 + .3, 2.2, .33, .6, '#8d877b'); k.floor(x, z + d / 2 + .3, 2.2, .6, y + .23); return f; };

// Would something at (x, z) stand before the eyes at one of the poses V? The engine itself hides the trees within about 6 m of a pose and 13 m in front of it,
// and the planter keeps what it sets out clear of the sight lines; this is the same test for what a builder sets out by hand.
const inSight = (V, x, z, close = 6.5, far = 22, half = 3) => V.some(([vx, vz, lx, , lz]) => { const dx = x - vx, dz = z - vz; if (Math.hypot(dx, dz) < close) return true; const l = Math.hypot(lx - vx, lz - vz) || 1, f = (dx * (lx - vx) + dz * (lz - vz)) / l; return f > 0 && f < far && Math.abs(dx * (lz - vz) - dz * (lx - vx)) / l < half + f * .12; });

// ---- mangroves (forest rows that name them): a plank walk on posts over tidal mud and shallow water, mangroves on both sides and their breathing roots in ----
// the mud, a creek with a boat, a roofed hide at the far end. The visit starts on the bank where the walk begins.
function mangroves(k, p, g) {
  const st = g.style, set = g.set, r = g.r, sd = g.chance(.5) ? 1 : -1, N = noise(g.ri(1, 99999)), R = 82, f1 = g.rg(0, 6), zb = 33, dy = .6, X1 = sd * 2, X2 = -sd * 12, wood = '#7a5a3c', mk = grows('mangrove', set) ? 'mangrove' : set.trees[0];
  const zcr = x => -9 + 2.4 * Math.sin(x * .07 + f1), creek = (x, z) => ss(5.6, 2.6, Math.abs(z - zcr(x))) * ss(58, 50, Math.abs(x)), oval = (x, z) => Math.hypot(x / 55, (z + 10) / 37) + (N(x / 14 + 5, z / 14) - .5) * .32, rim = (x, z) => ss(.8, 1, oval(x, z));
  // the ground: a low bank the visitor arrives on, then a flat of mud that lies a hand's breadth above or below the water, cut by a creek
  const H = (x, z) => { const c = creek(x, z), flat = (-.3 + .5 * N(x / 10 + 2, z / 10)) * (1 - c) - .65 * c; return lerp(lerp(flat, .3, rim(x, z)), dy, ss(zb - 3, zb + 3, z)); };
  k.height = H; g.pond(0, -10, 124, 76, { kerb: false });
  const way = spline([[sd * 6, 90], [sd * 4.5, 66], [sd * 1, 50], [X1, 37]], 1.6), nearWay = near(way), mud = mix(set.ground, '#6f6553', .8), cMud = col(mud), cWet = col(mix(set.ground, '#4a4438', .85)), cDry = col(lt(mud, .16)), cE = col(mix(set.ground, '#8f7350', .8));
  skin(k, H, set.ground, -66, 66, -66, 90, (x, z, y, sl, c) => { const n1 = N(x / 5 + 3, z / 5), tide = 1 - ss(zb - 2.5, zb + 2.5, z), f = ss(88, 66, Math.hypot(x, z)); let w = 0; const lay = (a, q) => { if (a > .02) { c.lerp(q, Math.min(1, a)); w = Math.max(w, a); } };
    lay(tide * f * .96 * ss(1.24, 1.02, oval(x, z)), cMud); lay(ss(.06, -.1, y) * tide * .9, cWet); lay(ss(.08, .2, y) * ss(.5, .8, n1) * tide * f * .6, cDry); lay(ss(1.9, .8, nearWay(x, z)) * (1 - tide), cE); return w; });
  // the walk: one leg out from the bank, a turn, a second leg over the creek to the hide. Planks on two bearers on posts, a rail on both sides all the way round.
  const P = (x, z) => [sd * x, z], B = parts(), S = parts(), M = mesh(), legs = [[2, 20.8, 2.8, 32.4], [-5, 6, 16.8, 2.8], [-12, -9.8, 2.8, 34.4], [-12, -30.5, 6.8, 7]];   // 2.8 m wide: between its rails a visitor has room to pass
  for (const [x, z, w, d] of legs) { const lx = w > d, n = Math.round((lx ? w : d) / .46); for (let i = 0; i < n; i++) { const t = (i + .5) / n - .5; B.box(sd * x + (lx ? t * w : 0), dy - .07, z + (lx ? 0 : t * d), lx ? .4 : w, .07, lx ? d : .4, i % 3 ? wood : lt(wood, .1)); }
    k.floor(sd * x, z, w, d, dy + .01); for (let t = -.5; t <= .5; t += 2.4 / Math.max(w, d)) for (const e of [-1, 1]) { const px = sd * x + (lx ? t * w : e * (w / 2 - .15)), pz = z + (lx ? e * (d / 2 - .15) : t * d); B.post(px, H(px, pz) - .5, pz, .08, dy - H(px, pz) + .42, dk(wood, .3), .08, 6); } }
  rail(k, B, [P(3.4, 37), P(3.4, 4.6), P(-10.6, 4.6), P(-10.6, -27), P(-8.6, -27), P(-8.6, -34), P(-15.4, -34), P(-15.4, -27), P(-13.4, -27), P(-13.4, 7.4), P(.6, 7.4), P(.6, 37)], dy, .95, dk(wood, .15), 2.4);
  // the hide: four posts, a low screen towards the water and a thatched roof; a seat inside
  const hx = X2, hz = -30.5, e = dy + 2.3; for (const a of [-1, 1]) for (const b of [-1, 1]) B.post(hx + a * 3.1, dy, hz + b * 3.2, .09, 2.3, dk(wood, .2), .08, 6);
  for (const [p1, p2, n] of [[[-4.3, 4.4], [4.3, 4.4], [0, .7, 1]], [[4.3, 4.4], [4.3, -4.4], [1, .7, 0]], [[4.3, -4.4], [-4.3, -4.4], [0, .7, -1]], [[-4.3, -4.4], [-4.3, 4.4], [-1, .7, 0]]]) S.quad([hx + p1[0], e - .25, hz + p1[1]], [hx + p2[0], e - .25, hz + p2[1]], [hx, e + 1.7, hz], [hx, e + 1.7, hz], n, n[2] > 0 || n[0] > 0 ? '#a8925c' : '#93804f');
  B.box(hx, dy + 1.25, hz - 3.42, 6.6, .5, .06, dk(wood, .1)); seat(k, B, hx + sd * 1.6, dy, hz + 1.9, PI);
  // on the bank: a blank board, a seat, the path
  noticeBoard(k, B, X1 - sd * 4.6, H(X1 - sd * 4.6, 40.5), 40.5, sd * .5); seat(k, B, X1 + sd * 4.4, H(X1 + sd * 4.4, 39.6), 39.6, PI); for (const q of way) g.keep(q[0], q[1], 1.6); g.keep(X1 - sd * 4.6, 40.5, 1.8).keep(X1 + sd * 4.4, 39.6, 1.8);
  const stops = [g.at(X1, 27, X1 - sd * 1.5, 2, 1.3), g.at(X1 - sd * .2, 6.2, sd * 15, -5, .9), g.at(X2, -8.2, -sd * 40, zcr(-sd * 40) + 1, .1), g.at(hx - sd * .8, hz - 1.6, hx - sd * 10, -230, -6)], start = g.at(X1 + sd * .4, 42.5, X1, 8, 1.2), V = [start, ...stops];
  // mangroves: thick on both sides of the walk, thinner behind; none where a visitor stops to look. Their breathing roots stand in the mud as short spikes.
  const offWalk = (x, z) => legs.reduce((m, [lx, lz, w, d]) => Math.min(m, Math.max(Math.abs(x - sd * lx) - w / 2, Math.abs(z - lz) - d / 2, 0)), 1e9);   // how far outside the walk a point lies
  if (mk) { const L = []; for (let i = 0; i < 520 && L.length < 190; i++) { const x = (r() - .5) * 124, z = -50 + r() * 80, d = offWalk(x, z), s = .8 + r() * .55, a = r() * 6; if (d < 2.5 || (d > 13 && i % 5 > 1) || creek(x, z) > .75 || oval(x, z) > 1.06 || inSight(V, x, z, 6.2, 16, 2.6)) continue; L.push([x, NaN, z, s, a]); } k.scatter(mk, L); }
  for (let i = 0; i < 230; i++) { const x = (r() - .5) * 60 - sd * 5, z = -40 + r() * 68, d = offWalk(x, z), y = H(x, z); if (d < .4 || d > 9 || y < -.22 || y > .2) continue; B.post(x, y - .05, z, .028, .2 + r() * .22, '#4b4336', .008, 4); }
  k.scatter('boat', [[X2 - sd * 9.5, -.09, zcr(X2 - sd * 9.5) + .4, 1, PI / 2 + .2]]);
  B.add(k, 'smooth'); S.add(k, 'two'); M.add(k, 'rock');
  // the bank: the trees of dry land, bushes and grass
  const bank = (x, z) => z > zb + 5 && nearWay(x, z) > 2.6, land = set.trees.filter(q => q !== 'bush');
  if (land.length) g.trees(22, 6, 50, { z: 66, kinds: land, ok: bank }).trees(20, 56, R + 28, { z: -10, kinds: land, ok: (x, z) => oval(x, z) > 1.3 && z < zb }); g.scatter('bush', 22, 4, 50, { z: 62, ok: bank }).scatter(['grass', 'grass', 'flower'], 40, 3, 48, { z: 60, ok: bank }).birds(9, { z: -12, y: 12 });
  return { R, ground: set.ground, heightGround: set.ground, label: 'mangrove forest', people: Math.round(4 + 6 * g.size), ...g.stops(stops, start),
    see: g.tell(['The plank walk', ['Among the roots', 'Mangroves grow where the tide reaches: twice a day their roots stand in salt water, and twice a day in bare mud. The short spikes that rise from the mud round each tree are roots too, which usually take in air while the ground is under water.'],
      ['The creek', 'A raised walk is usually the only dry way through mangroves, and a boat on the creeks the only other one. The tangle of roots breaks the force of waves and storms, and young fish, crabs and prawns usually grow up in its shelter.'],
      ['The hide', 'At low water the mud between mangroves is usually busy with small crabs, and with the herons, egrets and kingfishers that hunt there. A roofed platform at the end of a walk lets visitors watch without being seen. ' + VIEW]]) };
}

function forest(k, p, g) {
  if (g.named('mangrove', 'mangroves') || g.opens('mangrove', 'mangroves')) return mangroves(k, p, g);
  const st = g.style, set = g.set, r = g.r, sd = g.chance(.5) ? 1 : -1, N = noise(g.ri(1, 99999)), R = 82, east = ['bengal', 'assam', 'kalinga'].includes(st.key), cold = set.alt >= 1500, white = !!g.snow, base = white ? SNOW : set.ground;
  const z0 = -20, f1 = g.rg(0, 6), f2 = g.rg(0, 6), zc = x => z0 + 2.4 * Math.sin(x * .085 + f1) + 1 * Math.sin(x * .2 + f2), hw = x => 1.5 + 1.1 * N(x / 9 + 5, 3.3), ends = x => ss(57, 48, Math.abs(x)), bump = u => u < 1 ? (1 - u * u) * (1 - u * u) : 0;
  const bx = -sd * 2, bz = zc(bx), hx = -sd * 19, hz = 8, tx = sd * 17, tz = -47;
  // the ground: nearly level, a shallow bed for the stream (the water lies where the ground dips below it), a low rise for the watchtower
  const H = (x, z) => { const d = Math.abs(z - zc(x)), b = ss(hw(x) + 1.5, hw(x) - .2, d) * ends(x), m = .32 + (N(x / 21 + 2, z / 21) - .5) * 1.3 * ss(9, 22, Math.abs(z - z0)) * ss(90, 70, Math.hypot(x, z)) * ss(9, 16, Math.hypot(x - hx, z - hz)) + 2.3 * bump(Math.hypot(x - tx, z - tz) / 17); return m * (1 - b) - .5 * b; };
  k.height = H; g.pond(0, z0, 118, 13, { kerb: false });
  const way = spline([[sd * 4, 90], [sd * 7, 64], [-sd * 3, 45], [sd * 4, 28], [sd * 1.5, 12], [-sd * 3.5, 0], [bx, bz + 6.5], [bx, bz - 6.5], [sd * 5, -36], [tx - sd * 5.5, tz + 5]], 1.6), side = spline([[sd * 1.5, 12], [-sd * 7, 11], [hx + sd * 7, hz + 4.5]], 1.6), nearWay = near(way), nearSide = near(side);
  // the floor of a forest is fallen leaves and dark earth, not lawn; the trail and the clearing are trodden bare
  const earth = g.white(mix(set.ground, '#8f7350', .8), .6), cE = col(earth), cL = col(mix(set.ground, set.dry ? '#7a6a48' : '#5b4d30', .62)), cD = col(mix(set.ground, '#2f311c', .62)), cM = col(mix(set.ground, '#4c6a2c', .55)), cG = col(g.white(mix(set.shore, '#8f8a80', .45), .5)), cB = col(g.white(mix(set.ground, '#4f5d33', .6), .6));
  skin(k, H, base, -66, 66, -66, 90, (x, z, y, sl, c) => { const d = Math.abs(z - zc(x)), pd = Math.min(nearWay(x, z), nearSide(x, z)), n1 = N(x / 5 + 3, z / 5), n2 = N(x / 13 + 9, z / 13 + 4), f = ss(90, 64, Math.hypot(x, z)); let w = 0; const lay = (a, q) => { if (a > .02) { c.lerp(q, Math.min(1, a)); w = Math.max(w, a); } };
    if (!white) { lay(.8 * f, cL); lay(ss(.36, .62, n2) * .7 * f, cD); lay(ss(.64, .82, n1) * .3 * f, cM); } lay(ss(hw(x) + 3, hw(x) + .8, d) * ends(x) * (.5 + n1 * .5), cG); lay(ss(-.02, -.3, y), cB); lay(ss(1.7, .7, pd), white ? col('#d3dbe1') : cE); lay(ss(9, 6.2, Math.hypot(x - hx, (z - hz - 2) * .9)) * .8, cE); return w; });
  const hy = H(hx, hz), ty = H(tx, tz), L = 2 * hw(bx) + 4.2, w1 = way.find(q => q[1] < 41), w0 = way.find(q => q[1] < 61);
  const stops = [g.at(w1[0], w1[1], -sd * 1, 14, 2), g.at(hx + sd * 8.2, hz + 9.5, hx - sd * 1, hz, hy + 2.1), g.at(bx + sd * .1, bz + L / 2 + 1.6, bx - sd * 20, zc(bx - sd * 20) - 1, .3), g.at(tx - sd * 6.6, tz + 7.4, tx, tz, ty + 4.6)], start = g.at(w0[0], w0[1], sd * 1, 30, 2.2), V = [start, ...stops];
  for (const q of [...way, ...side]) g.keep(q[0], q[1], 1.2); for (const q of stops) g.keep(q[0], q[1], 1.8); if (g.animal('deer')) g.keep(-sd * 24, -37, 6);
  const M = mesh(), Bm = mesh(), B = parts(), S = parts(), stone = () => g.white(mix(set.rock, '#ffffff', r() * .16), .4);
  // the crossing: stepping stones
  for (let i = 0, n = Math.round(L / .95); i <= n; i++) M.rock(bx + (r() - .5) * .25, -.02, bz - L / 2 + i * L / n, .5, .2, .44, stone(), r() * 90, r() * 6, 1); k.floor(bx, bz, 1.2, L, .15);
  for (let i = 0; i < 40; i++) { const x = -52 + r() * 104, s = .3 + r() * r() * 1, z = zc(x) + (r() < .5 ? -1 : 1) * (hw(x) * (.4 + r() * .9) + (s > .8 ? 1 : 0)), tn = r() * 90, tu = r() * 6; if (Math.abs(x - bx) < 2.6) continue; M.rock(x, H(x, z) + s * .1, z, s * 1.2, s * .7, s, stone(), tn, tu, s > .8 ? 1 : 0); if (s > .8) k.block(x, z, s * 1.5, s * 1.3, H(x, z) - 1, H(x, z) + s * .7); }
  // the rest house in its clearing and the watchtower on its rise
  const fy = restHouse(k, B, S, hx, hy, hz, g.white(cold ? '#d9cfb8' : '#e4dcc6', .2), g.white(['kerala', 'bengal', 'assam', 'kalinga'].includes(st.key) ? '#9a4a36' : '#3f6f52', .7));
  seat(k, B, hx - 2.8, fy, hz + 2.2, 0); noticeBoard(k, B, hx + sd * 8.6, H(hx + sd * 8.6, hz + 6.5), hz + 6.5, sd * -.5); g.keep(hx, hz, 7).keep(hx + sd * 8.6, hz + 6.5, 1.8);
  tower(k, B, S, tx, ty, tz, g.white('#9c8552', .7)); g.keep(tx, tz, 4.6);
  seat(k, B, bx + sd * 3.4, H(bx + sd * 3.4, bz + 6.2), bz + 6.2, -sd * PI / 2); g.keep(bx + sd * 3.4, bz + 6.2, 1.6);
  // The forest. Its trees are the broadleaf trees of the place: palms belong to gardens and shores, and conifers to the Himalaya and the north-eastern hills,
  // unless the row's own name or opening words speak of pines. They stand where the visitor looks: close along the trail, round the clearing, behind the rest
  // house and round the tower, with fewer in the distance, and bushes under them.
  const clear = (x, z) => Math.min(nearWay(x, z), nearSide(x, z)) > 1.6 && Math.hypot(x - hx, (z - hz - 1.5) * .85) > 8 && Math.hypot(x - tx, z - tz) > 5 && !(Math.abs(x - bx) < 3 && Math.abs(z - bz) < L / 2 + 2);
  const wet = (x, z) => Math.abs(z - zc(x)) < hw(x) + 1.1 && Math.abs(x) < 58, PINE = ['pine', 'pines', 'conifer', 'conifers', 'coniferous', 'deodar', 'deodars', 'fir', 'firs', 'cedar', 'cedars', 'chir'], piney = g.named(...PINE) || g.opens(...PINE), hill = ['himalaya', 'tibetan', 'assam'].includes(st.key);
  const tall = piney ? ['pine', 'pine', 'pine', 'cypress'].filter(q => grows(q, set)) : set.flora === 'conifer' && !hill ? ['tree'] : set.trees.filter(q => q !== 'bush' && q !== 'palm'), tk = tall.length ? tall : set.trees;   // above the tree line a forest is scrub at most
  if (tk.length) { const open = (x, z) => clear(x, z) && !(z > 44 && Math.abs(x - sd * 5) < 4.5), q = { kinds: tk, s: 1.15, ok: open };
    for (let i = 4; i < way.length; i += 9) g.trees(8, 2.5, 12.5, { ...q, x: way[i][0], z: way[i][1] });
    g.trees(20, 7.5, 18, { ...q, x: hx, z: hz - 3 }).trees(14, 4.5, 15, { ...q, x: tx, z: tz }).trees(Math.round(30 + g.size * 10), 24, 66, { ...q, z: 4 }).trees(14, 62, R + 34, q);
    const Lb = []; for (let i = 0; i < 30 && Lb.length < 12; i++) { const x = -56 + r() * 112, e = r() < .5 ? -1 : 1, z = zc(x) + e * (hw(x) + 1.6 + r() * 2.6), s = .8 + r() * .5, a = r() * 6; if (!clear(x, z) || inSight(V, x, z)) continue; Lb.push([x, NaN, z, s, a]); k.block(x, z, .6, .6); } if (grows(tk[0], set)) k.scatter(tk[0], Lb);
    if (set.coast && !piney && grows('palm', set)) { const Lp = []; for (const a of [.5, 1.9, 2.9, 4.4, 5.6]) { const x = hx + Math.cos(a) * 9.4, z = hz - 1 + Math.sin(a) * 10.4; if (!clear(x, z) || inSight(V, x, z, 6.5, 14)) continue; Lp.push([x, NaN, z, 1 + r() * .25, r() * 6]); k.block(x, z, .6, .6); } k.scatter('palm', Lp); } }   // by the coast, a few palms at the edge of the clearing
  if (east && tall.length) { for (let i = 0; i < 15; i++) { const a = r() * TAU, d = 9 + r() * 52, x = Math.cos(a) * d, z = 6 + Math.sin(a) * d, s = .9 + r() * .3; if (!clear(x, z) || Math.min(nearWay(x, z), nearSide(x, z)) < 3 || wet(x, z) || Math.abs(z - zc(x)) < hw(x) + 2 || inSight(V, x, z, 5, 26, 3.4)) continue; bamboo(Bm, x, H(x, z), z, r, s); k.block(x, z, 1.2, 1.2); g.keep(x, z, 1.6); } Bm.add(k, 'two'); }
  M.add(k, 'rock'); B.add(k, 'smooth'); S.add(k, 'two');
  const dry = (x, z) => clear(x, z) && !wet(x, z);
  if (set.flora !== 'none') g.scatter('bush', 56, 4, 64, { z: 4, ok: dry }); if (set.alt < 4800) g.scatter(['grass', 'grass', 'flower'], 60, 4, 66, { z: 4, ok: dry, s: 1.1 }).scatter('grass', 24, 4, 58, { z: z0, ok: (x, z) => Math.abs(z - zc(x)) < hw(x) + 2.4 && H(x, z) > .05 && clear(x, z), s: 1.3 });
  if (g.animal('deer')) k.scatter('deer', [[-sd * 24, NaN, -34, 1, 1.2], [-sd * 27, NaN, -37.5, .9, 2.4], [-sd * 21, NaN, -39, 1, .4]]);
  g.birds(6, { z: -10, y: 17 });
  return { R, ground: set.ground, heightGround: set.ground,
    ...g.stops(stops, start),
    see: g.tell(['The trail', ['The rest house', 'Rest houses like this stand in many of India\'s forests. They were usually built for foresters on tour, often about a day\'s walk apart, with a verandah facing the clearing so that the forest can be watched from a chair.'],
      ['The stepping stones', 'Forest streams usually run full in the monsoon and shrink to a chain of pools by the end of the dry season, when animals come to the last water.' + (east ? ' Bamboo, which is a giant grass and not a tree, often grows in clumps along such streams in eastern India.' : '')],
      ['The watchtower', 'A watchtower usually stands beside a clearing, a waterhole or a salt lick. Foresters and visitors watch from it at dawn and dusk, when the animals of a forest are most often on the move.']]) };
}

// ---- cave: a rocky hill with a mouth in its face, steps and a railed terrace up to it, and a chamber the visitor walks into. ----
// Natural caves have a rough arched mouth and one domed chamber (with dripstone where the rock is limestone), rock shelters a wide low
// overhang; rock-cut caves a pillared verandah and a square hall with an empty niche. The hill is drawn and solid: the floors of the
// cave are the only ground inside it, and every wall inside faces inwards, so the hill never shows from within.
function cave(k, p, g) {
  if (g.named('park') && !g.named('cave', 'caves')) { const out = park(k, p, g); out.label = 'public garden'; return out; }   // a park whose name only sounds like a cave
  const st = g.style, set = g.set, r = g.r, N = noise(g.ri(1, 99999)), R = 84, sd = g.chance(.5) ? 1 : -1;
  // What the row says: a natural cave, a rock shelter, or a cave cut by hand. Only its name and the opening words of its description are asked: a word further
  // on may be about something else. Caverns, natural caves, burial caves and megalithic chambers are not pillared halls, so they stand on the plain side.
  // Without a word, the caves of the Deccan and of western India are drawn cut by hand, as most of them are.
  const WILD = ['natural', 'cavern', 'caverns', 'limestone', 'stalactite', 'stalactites', 'stalagmite', 'stalagmites', 'karst', 'krem', 'prehistoric', 'rock shelter', 'rock shelters', 'shelter', 'shelters', 'burial', 'megalithic', 'megalith', 'megaliths', 'subterranean', 'underground'];
  const TOMB = ['burial', 'megalithic', 'megalith', 'megaliths'], CUT = ['rock cut', 'excavated', 'hewn', 'carved', 'man made', 'artificial', 'cut into', 'chaitya', 'vihara'], LIME = ['limestone', 'stalactite', 'stalactites', 'stalagmite', 'stalagmites', 'karst', 'krem'];
  const wild = g.named(...WILD) || g.opens(...WILD), tomb = g.named(...TOMB) || g.opens(...TOMB), mtn = st.key === 'himalaya' || st.key === 'tibetan', west = st.key === 'deccan' || st.key === 'maru', hilly = mtn || st.key === 'assam';
  // The label "rock-cut" is a claim about the sight. In the Himalaya a "gumpha" is a monastery or a hermit's cave, not a hall cut from a cliff.
  const says = !wild && (g.named('rock cut', 'leni', 'lena', 'vihara', 'chaitya') || g.opens(...CUT) || (!mtn && (g.named('gumpha', 'buddhist') || g.opens('buddhist'))));
  const cut = says || (!wild && (west || (!hilly && (g.variant === 'rockcut' || g.named(...CUT) || g.opens(...CUT)))));
  const lime = !cut && !tomb && (g.named(...LIME) || g.opens(...LIME) || clean(p.st) === 'meghalaya'), open = !cut && !lime && (g.named('rock shelter', 'rock shelters', 'shelter', 'shelters') || g.opens('rock shelter', 'rock shelters'));
  const rock = st.key === 'deccan' ? '#7d746a' : st.key === 'maru' ? '#b09672' : lime ? '#989280' : ['dravida', 'kalinga', 'kerala'].includes(st.key) ? '#9c8f80' : set.rock, dark = dk(rock, .42), dim = dk(rock, .22), fl = dk(rock, .5), cutc = lt(rock, .08);
  const zf = -6, Hm = (16 + 7 * g.size) * g.rg(.95, 1.3) + Math.min(6, set.relief / 80), XW = Math.round(g.rg(74, 90)), ZD = 80, skew = g.rg(-.3, .3), bay = g.rg(4, 11), pw = g.rg(1.9, 3), ty = cut ? 2.1 : 1.2, hh = 3.8, mw = cut ? 14 + 2 * Math.round(g.size * 2) : open ? 13 : 6.4, mh = cut ? hh + 1 : open ? 4.4 : 4.2, ex = open ? 3 : 2, tw = mw + (cut ? 5 : 6), td = 8, top = ty + mh, zt = zf + td;
  const zface = x => zf + bay * (x / XW) * (x / XW), E = x => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / XW, pw)), .7) * (1 + skew * ss(8, 40, Math.abs(x)) * Math.sign(x)), Fd = d => (.8 + .2 * ss(0, 12, d)) * ss(ZD, 30, d);
  const hill = (x, z) => { const d = zface(x) - z; return d < -.001 ? 0 : Hm * E(x) * Fd(d) * (.82 + .36 * N(x / 11 + 3, z / 11)); };
  const arch = x => cut ? top : ty + mh * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(x) / (mw / 2), ex)));
  const M = mesh(), G = mesh(), I = mesh(), B = parts(), D = parts(), S = parts(), GL = parts(), c = new T.Color(), cR = col(g.white(lt(rock, .08), .25)), cD = col(g.white(dk(rock, .17), .25)), cG = col(g.white(set.ground));
  // the rock face: a plane round the mouth, rough and leaning back elsewhere; then the top of the hill in the colour of the ground
  const plane = (x, y) => Math.min(1, Math.max(0, (Math.abs(x) - mw / 2) / 4) + Math.max(0, (y - top) / 3)), nL = 32, nM = cut ? 6 : 10, nu = 2 * nL + nM, nv = 9;   // cells small enough for the roughness of the face, which is longer than it was
  const fx = i => i <= nL ? lerp(-XW, -mw / 2, i / nL) : i >= nL + nM ? lerp(mw / 2, XW, (i - nL - nM) / nL) : cut ? lerp(-mw / 2, mw / 2, (i - nL) / nM) : -mw / 2 * Math.cos(PI * (i - nL) / nM);
  // one sheet: its third row of points follows the top of the mouth, and the cells under that row are left out between the jambs
  M.grid(nu, nv, (u, v) => { const i = Math.round(u * nu), j = Math.round(v * nv), x = fx(i), ax = Math.abs(x), y1 = Math.max(.4, hill(x, zface(x))), yk = Math.min(y1 * .5, ax <= mw / 2 + .001 ? arch(x) : lerp(arch(mw / 2), top, ss(0, 3, ax - mw / 2))), y = j <= 2 ? yk * j / 2 : lerp(yk, y1, (j - 2) / (nv - 2)), t = y / y1;
    return [x, y, zface(x) + ((N(x / 7.5 + 9, y / 3.4) - .5) * 2.6 * Math.sin(PI * t) * (cut ? .6 : 1) - t * 1.2) * plane(x, y)]; },
    (u, v, q) => c.copy(cR).lerp(cD, .5 + .5 * Math.sin(q[1] * 1.7 + N(q[0] / 6, 2) * 5)).lerp(cG, ss(.82, 1, v) * .7), { flip: true, skip: (i, j) => j < 2 && i >= nL && i < nL + nM });
  G.grid(46, 22, (u, v) => { const x = lerp(-XW - 1, XW + 1, u), z = lerp(zface(x) - ZD - 2, zface(x) - 1.2, v), h = hill(x, z + 1.2); return [x, h - .15 * (1 - ss(0, .6, h)), z]; }, (u, v, q) => c.copy(cG).lerp(cR, ss(.5, .85, N(q[0] / 6 + 1, q[2] / 6)) * .6));
  // the hill stops the visitor everywhere but at the mouth
  const walls = (wx, zA, zB) => { for (const e of [-1, 1]) for (let x = mw / 2 + .2; x < XW; x += 4) { const x2 = Math.min(XW, x + 4), xm = e * (x + x2) / 2, zb = zface((x + x2) / 2) + (cut || x < tw / 2 + 1 ? .5 : 3), za = zf - ZD; x < wx ? k.block(xm, (zb + zA) / 2, x2 - x, zb - zA).block(xm, (zB + za) / 2, x2 - x, zB - za) : k.block(xm, (zb + za) / 2, x2 - x, zb - za); } };
  // the terrace before the mouth: steps in the middle, a rail along the edge; the path, a blank board, a seat, sometimes a rain shelter
  k.box(0, 0, zf + td / 2 - .6, tw, ty, td + 1.2, g.white(cutc, .2), cut ? 'rock' : 'wall', { top: 1 }); const run = g.steps(0, zt + ty * 1.55, 3.4, 0, ty, 'S', cutc);
  rail(k, D, [[-1.9, zt], [-tw / 2 + .2, zt], [-tw / 2 + .2, zf + .7]], ty); rail(k, D, [[1.9, zt], [tw / 2 - .2, zt], [tw / 2 - .2, zf + .7]], ty); for (const e of [-1, 1]) rail(k, D, [[e * 1.9, zt + run + .3], [e * 1.9, zt]], (x, z) => ty * Math.min(1, Math.max(0, (zt + run - z) / run)));
  // the way to it: a paved path and forecourt for a hall cut by hand, a trodden footpath for a cave in the wild
  if (cut) { g.path([[sd * 3, R - 4], [sd * 2.4, 46], [0, zt + run + 6], [0, zt + run]], 3.2); g.pave(0, zt + run + 2.6, 9, 5.2); }
  else { const way = spline([[sd * 5, R + 4], [sd * 2, 60], [sd * 4.5, 42], [-sd * 1.5, 27], [sd * .8, zt + run + 7], [0, zt + run + 1.2]], 1.5), e1 = col(g.white(mix(set.ground, '#8f7350', .8), .6)), e0 = col(g.white(set.ground)), cc = new T.Color(), Pm = mesh();
    Pm.strip(way, 2.3, () => 0, (u, t) => cc.copy(e1).lerp(e0, Math.max(Math.abs(t - .5) * 1.7, ss(.9, 1, u), 0)), .07, 2); Pm.strip([[-3.6, zt + run + 2.6], [3.6, zt + run + 2.6]], 4.4, () => 0, (u, t) => cc.copy(e1).lerp(e0, Math.max(Math.abs(u - .5), Math.abs(t - .5)) * 1.8), .065, 2); Pm.add(k, 'ground'); for (const q of way) g.keep(q[0], q[1], 1.7); }
  noticeBoard(k, D, -sd * 6.4, 0, zt + run + 3.5, sd * .5); seat(k, D, sd * 6.4, 0, zt + run + 4, -sd * PI / 2); g.keep(-sd * 6.4, zt + run + 3.5, 1.8).keep(sd * 6.4, zt + run + 4, 1.8);
  if (g.size > .3 || g.chance(.4)) { shelter(k, D, S, -sd * 14, 0, 26, 4.6, 3.2, 2.5, st.stone, '#7d4a3a', 1); g.keep(-sd * 14, 26, 4.4); }
  let stops, see, lights = 0; const lamp1 = (x, y, z, i = 34, d = 22) => { if (lights++ < 4) k.light(x, y, z, '#ffb869', i, d); GL.post(x, y - .5, z, .1, .2, '#ffd98a', .07, 6); D.post(x, ty, z, .03, y - .6 - ty, '#3a3d40', .03, 5).post(x, ty, z, .16, .1, '#3a3d40', .1, 6); k.block(x, z, .4, .4, ty, ty + 2); };
  if (cut) {
    walls(0); const bay = mw / 5, vz = zf - 3.2, zh1 = vz - .9, hd = 11.5 + 2 * g.size, zh0 = zh1 - hd, hw = mw / 2 - .7, cy = ty + hh, yv = cy + .2, zm = (zh0 + zh1) / 2, dw = 1.2, dh = 2.9, nw = 1.4, nh = 3.1, zn = zh0 - 2.3, px = hw - 2.3, face2 = g.white(cutc, .15);
    const wallZ = (z, xa, xb, y0, y1, cc, dir, ow = 0, oh = 0) => { const q = (x0, x1, ya, yb) => I.quad([x0, ya, z], [x1, ya, z], [x1, yb, z], [x0, yb, z], cc, [0, 0, dir]); if (!ow) return q(xa, xb, y0, y1); q(xa, -ow, y0, y1); q(ow, xb, y0, y1); q(-ow, ow, y0 + oh, y1); };
    const wallX = (x, za, zb, y0, y1, cc, dir) => I.quad([x, y0, za], [x, y0, zb], [x, y1, zb], [x, y1, za], cc, [dir, 0, 0]), slab = (y, xa, xb, za, zb, cc, dir) => I.quad([xa, y, za], [xb, y, za], [xb, y, zb], [xa, y, zb], cc, [0, dir, 0]);
    const pil = (x, z, h, c0) => { B.box(x, ty, z, .95, .45, .95, c0).box(x, ty + .45, z, .66, h - 1.15, .66, lt(c0, .05)).box(x, ty + h - .7, z, .98, .32, .98, c0).box(x, ty + h - .38, z, 1.7, .38, .8, c0); k.block(x, z, .8, .8, ty, ty + h); };
    // the verandah: four pillars under a plain beam, a doorway and two blind windows in its back wall
    for (let i = 0; i < 4; i++) pil((i - 1.5) * bay, zf - .55, hh + .1, face2); B.box(0, cy + .1, zf - .2, mw + .2, 1, 1.5, face2).box(0, cy + 1.1, zf + .1, mw + 1, .2, 2, g.white(lt(cutc, .06), .2));
    slab(ty + .02, -mw / 2, mw / 2, vz, zf - .1, dim, 1); slab(yv, -mw / 2, mw / 2, vz, zf + .3, dim, -1); wallZ(vz, -mw / 2, mw / 2, ty, yv, dim, 1, dw, dh); wallX(-mw / 2, vz, zface(mw / 2) + .03, ty, yv, dim, 1); wallX(mw / 2, vz, zface(mw / 2) + .03, ty, yv, dim, -1);
    for (const e of [-1, 1]) { B.box(e * (mw / 4 + .4), ty + 1.25, vz + .03, 1.3, 1.3, .1, dk(rock, .62)).box(e * (mw / 4 + .4), ty + 1.85, vz + .08, 1.3, .1, .1, dim).box(e * (mw / 4 + .4), ty + 1.25, vz + .08, .1, 1.3, .1, dim); k.block(e * (dw + mw / 2) / 2, vz - .45, mw / 2 - dw, .9, ty - 1, 30); }
    // the doorway, the hall with its two rows of pillars, the empty niche at the back
    wallX(-dw, zh1, vz, ty, ty + dh, dark, 1); wallX(dw, zh1, vz, ty, ty + dh, dark, -1); slab(ty + dh, -dw, dw, zh1, vz, dark, -1); slab(ty + .02, -dw, dw, zh1, vz, fl, 1);
    slab(ty + .02, -hw, hw, zh0, zh1, fl, 1); slab(cy, -hw, hw, zh0, zh1, dark, -1); wallX(-hw, zh0, zh1, ty, cy, dark, 1); wallX(hw, zh0, zh1, ty, cy, dark, -1); wallZ(zh1, -hw, hw, ty, cy, dark, -1, dw, dh); wallZ(zh0, -hw, hw, ty, cy, dark, 1, nw, nh);
    wallZ(zn, -nw, nw, ty, ty + nh, fl, 1); wallX(-nw, zn, zh0, ty, ty + nh, dark, 1); wallX(nw, zn, zh0, ty, ty + nh, dark, -1); slab(ty + nh, -nw, nw, zn, zh0, dark, -1); slab(ty + .02, -nw, nw, zn, zh0, fl, 1);
    k.floor(0, (zn + zf) / 2, mw + .4, zf - zn + .2, ty + .02); k.block(0, zn - .5, nw * 2 + 2, 1, ty - 1, 30).block(0, zn + .7, nw * 2 - .5, 1.3, ty - 1, ty + 1.2);
    for (const e of [-1, 1]) { k.block(e * (hw + .5), zm, 1, hd + 2, ty - 1, 30).block(e * (nw + hw) / 2, zh0 - .5, hw - nw, 1, ty - 1, 30).block(e * (nw + .5), (zn + zh0) / 2, 1, 2.3, ty - 1, 30);
      for (let j = 0; j < 4; j++) pil(e * px, zh1 - 2 - j * (hd - 4) / 3, hh, dim); B.box(e * (hw - .45), ty, zm, .9, .45, hd - 1.2, dim); k.block(e * (hw - .45), zm, .9, hd - 1.2, ty, ty + .6); B.box(e * (nw + .3), ty, zh0 + .12, .5, nh + .3, .24, dim); }
    B.box(0, ty + nh + .1, zh0 + .12, nw * 2 + 1.5, .4, .26, dim).box(0, ty, zn + .7, nw * 2 - .5, .34, 1.3, dim);
    lamp1(-sd * (px - 1.6), ty + 2.4, zh0 + 2.4, 38, 20); lamp1(sd * (px - 1.6), ty + 2.4, zh1 - 4.6, 30, 18);
    // a few plain cell doors along the cliff, as such groups of caves usually have
    for (const e of [-1, 1]) for (let i = 0; i < 1 + Math.round(g.size * 2); i++) { const x = e * (tw / 2 + 6 + i * 9 + r() * 3), z = zface(x) + .15; if (Math.abs(x) > XW - 14) continue; B.box(x, 0, z, 2.3, 2.9, 1.1, face2).box(x, 0, z + .56, 1.2, 2.1, .06, dk(rock, .66)).box(x, 0, z + 1, 2.6, .25, .9, face2); k.block(x, z + .3, 2.6, 1.7, 0, 3); g.keep(x, z + 1.4, 1.6); }
    stops = [g.at(sd * 9, zt + run + 8, -sd * 2, zf, ty + 3), g.at(sd * (mw / 2 - 1.5), zf + 4.8, -sd * 3, vz, ty + 2), g.at(0, zh1 - 1, 0, zn, ty + 1.6), g.at(-sd * 1.6, zh0 + 1.9, sd * .6, zf, ty + 1.7)];
    see = ['The cliff', ['The verandah', (says ? '' : west ? 'Most of the caves that people visit in western India were cut by hand. ' : 'Many of the caves that people visit in India were cut by hand, and the model shows one of that kind. ') + 'Rock-cut caves were not built but carved. The masons usually began high on the cliff and worked downwards and inwards, leaving the pillars, beams and doorways standing in the living rock.'],
      ['The hall', 'A hall like this is usually square, with rows of pillars left standing in it, although the rock overhead needs no support: the carvers copied the built halls of their time. The niche at the back usually held the image or symbol the cave was cut for. The model leaves it empty.'],
      ['Looking out', 'Such a hall usually has one doorway and a window or two, so daylight reaches only the front of it and the back stays in half darkness. The lamps here are the model\'s own.']];
  } else {
    // the passage and the chamber: one rough tube of arches from the mouth to the back, facing inwards. A ring is [z, half width, height, roughness].
    const rx = open ? 8 : 9 + 3 * g.size, rz = open ? 5.5 : 10.5 + 3 * g.size, Hc = open ? 4.9 : 6 + 1.2 * g.size, neck = mw / 2, zin = zf - (open ? .5 : 3.2), f0 = Math.asin(neck * .96 / rx), zc = zin - rz * Math.cos(f0), Hof = f => Math.max(f < PI / 2 ? mh * .96 : 0, Hc * Math.pow(Math.sin(f), .55));
    walls(rx + .5, zin + .4, zc - rz - 1); const rings = [[zf - .05, neck * 1.04, mh * 1.04, 0], [zf - 1.3, neck * .98, mh * .98, .08]]; if (!open) rings.push([zf - 2.4, neck * .96, mh * .96, .1]);
    const nr = open ? 9 : 15, na = 18, cL = col(lime ? '#a79a7c' : dim); for (let i = 0; i <= nr; i++) { const f = lerp(f0, PI, i / nr); rings.push([zc + rz * Math.cos(f), rx * Math.sin(f), Hof(f), i === nr ? 0 : .13]); }
    const nj = rings.length - 1, hue = (u, v, q) => c.set(dark).lerp(cD, N(q[0] / 2 + 4, q[1] / 2 + q[2] / 3) * .7).lerp(cL, lime ? ss(.5, .9, N(q[0] / 3, q[2] / 3)) * .5 : 0);
    I.grid(na, nj, (u, v) => { const j = Math.round(v * nj), i = Math.round(u * na), [z, W, H, amp] = rings[j], cs = Math.cos(PI * i / na), s1 = 1 + (N(i * .55 + 7, j * .8 + 3) - .5) * 2 * amp, s2 = 1 + (N(i * .55 + 40, j * .8 + 11) - .5) * 2 * amp;
      return [-W * cs * s1, ty + H * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(cs), ex))) * s2, z + (N(i * .7, j * 1.3 + 20) - .5) * amp * 4]; }, hue);
    I.grid(6, 8, (u, v) => [lerp(-rx * 1.2, rx * 1.2, u), ty + .03, lerp(zc - rz * 1.2, zf - .1, v)], (u, v, q) => c.set(fl).lerp(cD, N(q[0] / 2, q[2] / 2) * .5)); k.floor(0, (zc - rz * 1.2 + zf) / 2, rx * 2.4, zf - zc + rz * 1.2, ty + .03);
    for (let j = 1; j <= nj; j++) { const a = rings[j - 1], b = rings[j], w = Math.max(0, Math.min(a[1] * (1 - a[3]), b[1] * (1 - b[3])) - .4); for (const e of [-1, 1]) k.block(e * (w + 1.5), (a[0] + b[0]) / 2, 3, Math.abs(a[0] - b[0]) + .3, ty - 1, 30); } k.block(0, zc - rz - 1, 8, 2, ty - 1, 30);
    // what stands in it: dripstone where the rock is limestone, fallen blocks otherwise; nothing where the visitor stands or walks in
    const s3 = open ? [sd * rx * .56, zc + rz * .08] : [sd * 1.2, zc + rz * .45], s4 = [-sd * rx * .28, zc - rz * .5], L1 = [-sd * rx * .38, zc + rz * .25], L2 = [sd * rx * .2, zc - rz * .62], free = (x, z, d = 2.2) => [s3, s4, L1, L2].every(q => Math.hypot(x - q[0], z - q[1]) > d) && !(Math.abs(x) < 2.4 && z > zc);
    const roof = (x, z) => { const f = Math.acos(Math.max(-1, Math.min(Math.cos(f0), (z - zc) / rz))), W = rx * Math.sin(f) * .87; return Math.abs(x) >= W ? ty : ty + Hof(f) * .87 * Math.sqrt(1 - Math.pow(Math.abs(x) / W, ex)); };
    if (lime) { const cl = '#b3a585', cl2 = '#8f8468';
      for (let i = 0; i < 46; i++) { const a = r() * TAU, d = Math.sqrt(r()) * .78, x = Math.cos(a) * d * rx, z = zc + Math.sin(a) * d * rz, t = roof(x, z), L = .5 + r() * r() * 2.4, w = .1 + r() * .2, h = .3 + r() * 1.3, grow = r() < .45; if (t - ty < 3.6) continue; D.post(x, t - L, z, .025, L + 2, r() < .5 ? cl : cl2, w * (L + 2) / L, 6); if (grow && free(x, z)) { D.post(x, ty, z, w * 1.5, h, cl2, .03, 6); if (h > .9) k.block(x, z, .6, .6, ty, ty + 1); } }
      for (const [fx, fz] of [[-.5, -.35], [.42, -.5], [.55, .1], [-.62, .3]]) { const x = fx * rx * sd, z = zc + fz * rz, t = roof(x, z) + 1.6; D.post(x, ty, z, .55, (t - ty) * .5, cl, .26, 8).post(x, ty + (t - ty) * .5, z, .26, (t - ty) * .5, cl2, .7, 8); k.block(x, z, 1, 1, ty, 30); } }
    for (let i = 0; i < (lime ? 5 : open ? 6 : 12); i++) { const a = r() * TAU, d = .45 + r() * .4, x = Math.cos(a) * d * rx * .9, z = zc + Math.sin(a) * d * rz * .9, s = .5 + r() * (lime ? .6 : 1.2), tn = r() * 90, tu = r() * 6, cc = dk(rock, .3 + r() * .15); if (!free(x, z, 2.6)) continue; I.rock(x, ty + s * .3, z, s * 1.2, s * .75, s, cc, tn, tu, 1); if (s > .7) k.block(x, z, s * 1.5, s * 1.4, ty, ty + s); }
    if (!open) { lamp1(L1[0], ty + 2.5, L1[1], 44, 24); lamp1(L2[0], ty + 2.5, L2[1], 40, 22); }
    stops = [g.at(sd * 9, zt + run + 8, -sd * 2, zf, ty + 3), g.at(sd * 2.2, zf + 5.2, -sd * .5, zin - 6, ty + 1.8), open ? g.at(s3[0], s3[1], -sd * rx * .9, zf + 1.5, ty + 1.5) : g.at(s3[0], s3[1], -sd * rx * .3, zc - rz * .55, ty + 2.6), g.at(s4[0], s4[1], sd * .5, zf, ty + 1.9)];
    see = open ? ['The hillside', ['The overhang', 'A rock shelter is a shallow hollow under an overhanging ledge, not a deep cave: daylight usually reaches its back wall.'],
      ['Under the rock', 'People often used shelters like this long before history was written. In central India many still carry paintings on their walls and ceilings, made over thousands of years. The model shows bare rock.'],
      ['Looking out', 'Shelters like this usually form where a softer layer of rock weathers away under a harder one, so they often lie in a row along the same ledge of a hill.']]
      : ['The hillside', ['The mouth', 'Inside a cave the air usually stays near the same temperature all year, so it feels cool in summer and mild in winter. Bats and swifts often roost just inside the mouth.'],
        lime ? ['The chamber', 'In limestone caves each drop of water leaves a trace of lime behind. Over thousands of years the traces grow into stalactites hanging from the roof and stalagmites rising from the floor; where the two meet they make a column.'] : tomb ? ['The chamber', 'People used caves long before anyone came to look at them: as shelters, as stores and, in some regions, as burial chambers, which were often hollowed out of soft rock for the purpose. The model shows one plain chamber and leaves it empty.'] : ['The chamber', 'Natural caves and overhangs often sheltered people and animals long before anyone came to look at them. Many are a single chamber like this one, opened along a crack in the rock by water or by falling blocks.'],
        ['Looking out', 'Away from its mouth a cave is completely dark: the lamps here are the model\'s own. Where a cave is shown to visitors, a lit path usually leads through the first chambers only.']];
    // a bank of fallen rock along the foot of the face
    for (const e of [-1, 1]) M.grid(20, 2, (u, v) => { const x = e * lerp(tw / 2 + .6, XW - 2, u), h = 2.4 * Math.min(1, u * 5, (1 - u) * 4) * (.7 + .6 * N(x / 5, 7)); return [x, h * (1 - v) - .05, zface(x) + .2 + v * (h * 1.5 + .4)]; }, (u, v, q) => c.copy(cR).lerp(cG, .35 + .45 * v), { flip: e < 0 });
  }
  // boulders at the foot of the face, trees and bushes on the hill above it and around the open ground
  for (let i = 0; i < 30; i++) { const x = (r() - .5) * 130, s = .5 + r() * r() * 1.7, z = zface(x) + (cut ? 1 : 3.4) + r() * 4 + s, tn = r() * 90, tu = r() * 6, w = r() * .14; if (Math.abs(x) < tw / 2 + s + 1.2 || Math.abs(x) > XW - 3) continue; M.rock(x, s * .3, z, s * 1.2, s * .75, s, g.white(mix(rock, '#ffffff', w), .35), tn, tu, s > 1 ? 2 : 1); if (s > .8) k.block(x, z, s * 1.5, s * 1.4, 0, s); g.keep(x, z, s * 1.4); }
  M.add(k, 'rock'); G.add(k, 'ground'); I.add(k, 'rock'); B.add(k, 'rock'); D.add(k, 'smooth'); S.add(k, 'two'); GL.add(k, 'glow');
  const up = (kind, n, s) => { const L = []; for (let i = 0; i < n * 3 && L.length < n; i++) { const x = (r() - .5) * 2 * XW * .86, z = zface(x) - 4 - r() * (ZD - 12), y = hill(x, z + 1.2); if (y > 3 && Math.abs(hill(x + 2, z + 1.2) - y) < 1.6) L.push([x, y - .15, z, s * (.8 + r() * .5), r() * 6]); } if (L.length) k.scatter(kind, L); };
  if (set.trees.length) up(set.trees[0], 24, .9); if (grows('bush', set)) up('bush', 34, 1.2); up('grass', 36, 1);
  const off = (x, z) => z > zface(x) + 6 || Math.abs(x) > XW + 3 || z < zf - ZD - 4;
  g.trees(22, 18, R + 30, { z: 34, ok: (x, z) => off(x, z) && (Math.abs(x) > 9 || z > 60) }).scatter('bush', 20, 10, 60, { z: 20, ok: off }).scatter(['grass', 'flower'], 40, 8, 60, { z: 26, ok: off }).birds(4, { z: zf, y: Hm + 8 });
  return { R, ground: set.ground, label: says ? 'rock-cut cave' : open ? 'rock shelter' : 'cave', ...g.stops(stops, g.at(sd * 3, 37, 0, zf, ty + 4)), see: g.tell(see) };
}

export const ARCH = { peak, 'peak:valley': valley, viewpoint, pass, cave, 'cave:rockcut': cave, forest, garden };

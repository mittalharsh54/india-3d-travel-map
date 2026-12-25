// Pack of archetype builders: Hindu temples of the south and of the Deccan. See js/gen/README.md.
//   'temple:dravida'  Tamil Nadu, Andhra Pradesh, Telangana, Karnataka: gateway tower, pillared hall, shrine tower, tank
//   'temple:kerala'   Kerala: low tiled shrine in a cloister with a wall of lamps, flagstaff, lamp tower, pond
//   'temple:deccan'   Maharashtra and Goa: basalt hall and tower with a lamp tower, or the tiled and domed temple of Goa
// Every scene is a typical temple of its region and size and never a likeness of the sight. Nothing is written anywhere, the
// doors of every sanctum are shut, and a lingam and a seated bull stand only where the row's own words name Shiva.
import { PI, TAU, parts, dk, lt, mix, clean, lingam, nandi } from './common.js';

const WOOD = '#5d4027', FOOT = '#a9a092', BRASS = '#d9a53a', GOLD = '#e2aa36', FLAME = '#ffd27a', NIGHT = '#2a211c';

// ---------- frames: every piece is drawn in its own frame (front towards +z) and set down anywhere, turned by quarter turns ----------
const MAT = { W: 'wall', S: 'smooth', D: 'two', G: 'gold', F: 'glow', P: 'pave' };
const ROT = [(x, z) => [x, z], (x, z) => [z, -x], (x, z) => [-x, -z], (x, z) => [-z, x]];
const sub3 = (a, c) => [a[0] - c[0], a[1] - c[1], a[2] - c[2]], crs = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
// Six batches of small pieces, one kit call each when the scene is done: W masonry, S smooth, D smooth and seen from both sides
// (roofs, awnings), G gold, F glowing, P paving. b.at(x, z, q) is the same set seen from a frame at (x, z) turned q quarter turns:
// its +z points to the site's +z, +x, -z, -x for q = 0, 1, 2, 3. block and floor are the kit's invisible obstacle and floor.
// b.o is shared by all frames of a scene: { quiet: nothing burns, shines or is sold here, stone: the colour of its bare finials }.
function frame(k, opt = {}) {
  const raw = {}; for (const n in MAT) raw[n] = parts();
  const make = (map, Q) => {
    const b = { k, Q, xz: map, o: opt };
    for (const n in MAT) {
      const B = raw[n], w = b[n] = {
        box(x, y, z, wd, h, d, c, ry = 0) { const [X, Z] = map(x, z); B.box(X, y, Z, wd, h, d, c, ry + Q * PI / 2); return w; },
        post(x, y, z, r, h, c, rt, s) { const [X, Z] = map(x, z); B.post(X, y, Z, r, h, c, rt, s); return w; },
        quad(p0, p1, p2, p3, c) {   // four corners in order, anticlockwise seen from the side that shows
          const P = [p0, p1, p2, p3].map(q => { const [X, Z] = map(q[0], q[2]); return [X, q[1], Z]; }); let m = crs(sub3(P[1], P[0]), sub3(P[2], P[0])), l = Math.hypot(m[0], m[1], m[2]);
          if (l < 1e-9) { m = crs(sub3(P[2], P[0]), sub3(P[3], P[0])); l = Math.hypot(m[0], m[1], m[2]) || 1; } B.quad(P[0], P[1], P[2], P[3], [m[0] / l, m[1] / l, m[2] / l], c); return w;
        }
      };
    }
    b.block = (x, z, w, d, y0 = 0, y1 = 99) => { const [X, Z] = map(x, z); k.block(X, Z, Q % 2 ? d : w, Q % 2 ? w : d, y0, y1); return b; };
    b.floor = (x, z, w, d, y, y2 = y, ax = 'z') => { const [X, Z] = map(x, z), odd = Q % 2, flip = ax === 'z' ? Q >= 2 : Q === 1 || Q === 2; k.floor(X, Z, odd ? d : w, odd ? w : d, flip ? y2 : y, flip ? y : y2, odd ? (ax === 'z' ? 'x' : 'z') : ax); return b; };
    b.at = (px, pz, q = 0) => make((x, z) => { const [u, v] = ROT[q](x, z); return map(px + u, pz + v); }, (Q + q) % 4);
    return b;
  };
  const root = make((x, z) => [x, z], 0); root.done = () => { for (const n in MAT) raw[n].add(k, MAT[n]); }; return root;
}

// ---------- small shapes ----------
// a turned shape with n flat sides; prof is [[radius, height, colour?], ...] from the bottom up
function lathe(B, x, y, z, prof, n, c, a0 = PI / n) {
  for (let i = 0; i < n; i++) {
    const a = a0 + i * TAU / n, e = a0 + (i + 1) * TAU / n, ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e);
    for (let j = 0; j < prof.length - 1; j++) { const [r0, h0, cc] = prof[j], [r1, h1] = prof[j + 1]; B.quad([x + ca * r0, y + h0, z - sa * r0], [x + ce * r0, y + h0, z - se * r0], [x + ce * r1, y + h1, z - se * r1], [x + ca * r1, y + h1, z - sa * r1], cc || c); }
  }
  return B;
}
// a hipped roof over the rectangle w by d whose eaves are at height y: the ridge runs along the longer side (a point when square)
function hip(B, x, y, z, w, d, rise, c, ridge) {
  const a = w / 2, e = d / 2, lx = w >= d, r = (ridge ?? Math.abs(w - d)) / 2, rx = lx ? r : 0, rz = lx ? 0 : r, t = y + rise;
  B.quad([x - a, y, z + e], [x + a, y, z + e], [x + rx, t, z + rz], [x - rx, t, z + rz], c); B.quad([x + a, y, z - e], [x - a, y, z - e], [x - rx, t, z - rz], [x + rx, t, z - rz], c);
  B.quad([x + a, y, z + e], [x + a, y, z - e], [x + rx, t, z - rz], [x + rx, t, z + rz], c); B.quad([x - a, y, z - e], [x - a, y, z + e], [x - rx, t, z + rz], [x - rx, t, z - rz], c); return B;
}
// a pitched roof over w by d with its ridge along x (along z with lz): the eaves hang over by ov; wall is the colour of the gable ends
function gable(b, x, y, z, w, d, rise, c, o = {}) {
  const ov = o.ov ?? .5, lz = !!o.lz, half = (lz ? w : d) / 2, len = (lz ? d : w) / 2 + ov, sp = half + ov, y0 = y - rise * ov / half, t = y + rise, B = b.D;
  const face = (E0, E1, R0, R1) => o.n ? tileFace(B, E0, E1, R0, R1, c, o.n) : B.quad(E0, E1, R1, R0, c);   // o.n: tiles laid in n courses
  if (lz) { face([x + sp, y0, z + len], [x + sp, y0, z - len], [x, t, z + len], [x, t, z - len]); face([x - sp, y0, z - len], [x - sp, y0, z + len], [x, t, z - len], [x, t, z + len]); }
  else { face([x - len, y0, z + sp], [x + len, y0, z + sp], [x - len, t, z], [x + len, t, z]); face([x + len, y0, z - sp], [x - len, y0, z - sp], [x + len, t, z], [x - len, t, z]); }
  if (o.wall) for (const s of [-1, 1]) { const e = (lz ? d : w) / 2 * s; lz ? b.D.quad([x - half, y, z + e], [x + half, y, z + e], [x, t, z + e], [x, t, z + e], o.wall) : b.D.quad([x + e, y, z + half], [x + e, y, z - half], [x + e, t, z], [x + e, t, z], o.wall); }
  if (o.ridge !== false) lz ? b.S.box(x, t - .06, z, .26, .16, len * 2, o.ridge || dk(c, .2)) : b.S.box(x, t - .06, z, len * 2, .16, .26, o.ridge || dk(c, .2));
  return t;
}
// steps from y0 up to y1 that end at zTop and climb towards -z of the frame; returns their run. cheeks: low stone blocks on both sides.
// The floor of the flight runs on by o.lip behind zTop, under the overhanging edge of a platform, so that no gap is left to fall into.
function stair(b, x, zTop, w, y0, y1, c, o = {}) {
  const H = y1 - y0, n = Math.max(1, Math.round(H / (o.rise || .19))), tr = o.tread || .32, run = n * tr, dy = H / n, B = b[o.m || 'S'];
  for (let i = 0; i < n; i++) B.box(x, y0, zTop + run - (i + .5) * tr, w, dy * (i + 1), tr, i % 2 ? c : lt(c, .07));
  const lip = o.lip ?? .12; b.floor(x, zTop + (run - lip) / 2, w, run + lip, y1, y0, 'z');
  if (H > 1.1) { const f = .9 / H; b.block(x, zTop + run * (1 - f) / 2, w, run * (1 - f), y0, y0 + 1.1); }
  if (o.cheeks) for (const s of [-1, 1]) { b.W.box(x + s * (w / 2 + .22), y0, zTop + run / 2, .44, H + .22, run + .1, o.cheeks); b.block(x + s * (w / 2 + .22), zTop + run / 2, .44, run + .1, y0, y1 + .22); }
  return run;
}
// a platform to walk on from y0 up to y1; returns the height of its floor
function plat(b, x, z, w, d, y0, y1, c, o = {}) {
  const top = y1 + (o.pave ? .03 : 0); b.W.box(x, y0, z, w, y1 - y0 - .15, d, c); b.S.box(x, y1 - .15, z, w + .22, .15, d + .22, o.lip || lt(c, .12));
  if (o.base) b.W.box(x, y0, z, w + .3, Math.min(.28, (y1 - y0) * .35), d + .3, dk(c, .08)); if (o.pave) b.P.box(x, y1, z, w - .08, .03, d - .08, o.pave);
  b.floor(x, z, w, d, top); if (top - y0 > .5) b.block(x, z, w, d, y0, top); return top;   // a low platform is stepped onto from any side
}
// the finial of a tower or a roof: gilded, or of bare stone at a quiet sight
const kalasha = (b, x, y, z, s = 1, n = 6) => { lathe(b.o.quiet ? b.S : b.G, x, y, z, [[.2 * s, 0], [.34 * s, .16 * s], [.34 * s, .26 * s], [.15 * s, .42 * s], [.12 * s, .5 * s], [.015, .92 * s]], n, b.o.quiet ? b.o.stone : GOLD); return y + .92 * s; };
const flame = (b, x, y, z, s = 1) => { if (!b.o.quiet) b.F.post(x, y, z, .055 * s, .17 * s, FLAME, .004, 5); };
// a standing brass oil lamp
const standLamp = (b, x, y, z, h = 1.3) => { if (b.o.quiet) return; lathe(b.G, x, y, z, [[.2, 0], [.07, .08], [.035, .16], [.035, h - .1], [.15, h - .04], [.16, h]], 6, BRASS); flame(b, x, y + h, z, 1.1); };
// a closed wooden door in a stone frame on a wall that faces +z: (x, y) the middle of the sill, z the face of the wall
function door(b, x, y, z, w, h, o = {}) {
  const S = b.S, fc = o.frame || '#cfc6b3', wd = o.wood || WOOD;
  for (const s of [-1, 1]) S.box(x + s * (w / 2 + .13), y, z + .07, .26, h + .26, .14, fc); S.box(x, y + h, z + .07, w + .52, .26, .14, fc);
  S.box(x, y, z + .03, w, h, .06, wd).box(x, y, z + .065, .04, h, .012, dk(wd, .45)).box(x, y - .001, z + .12, w + .6, .1, .24, fc);
  if (o.studs) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) b.G.box(x + s * w * (.1 + i * .14), y + h * (.13 + j * .22), z + .07, .07, .07, .03, BRASS);
  if (o.toran && !b.o.quiet) for (let i = 0; i <= 10; i++) { const u = i / 10 - .5; S.box(x + u * (w + .3), y + h + .02 - .2 * (1 - 4 * u * u), z + .2, .13, .13, .1, i % 2 ? '#f0a21c' : '#e7c12c'); }
}
// a pillar and the obstacle that goes with it. kind 0: the square, eight-sided, square stone pillar of the south with its bracket;
// 1: a timber post on a stone foot; 2: a stout round stone pillar
function pillar(b, x, y, z, h, r, c, kind = 0) {
  const B = b.S;
  if (kind === 0) B.box(x, y, z, r * 2.5, h * .1, r * 2.5, c).box(x, y + h * .1, z, r * 1.9, h * .26, r * 1.9, c).post(x, y + h * .36, z, r * 1.04, h * .26, lt(c, .04), r * 1.04, 8).box(x, y + h * .62, z, r * 1.9, h * .2, r * 1.9, c).box(x, y + h * .82, z, r * 4.2, h * .09, r * 2, lt(c, .07)).box(x, y + h * .91, z, r * 2.7, h * .09, r * 2.7, c);
  else if (kind === 1) B.box(x, y, z, r * 2.6, h * .09, r * 2.6, FOOT).post(x, y + h * .09, z, r, h * .8, c, r * .82, 8).box(x, y + h * .89, z, r * 3.6, h * .05, r * 1.7, dk(c, .1)).box(x, y + h * .94, z, r * 2.2, h * .06, r * 2.2, c);
  else B.box(x, y, z, r * 2.7, h * .12, r * 2.7, c).post(x, y + h * .12, z, r * 1.1, h * .5, c, r, 8).box(x, y + h * .62, z, r * 2.1, h * .12, r * 2.1, lt(c, .05)).post(x, y + h * .74, z, r, h * .12, c, r * 1.35, 8).box(x, y + h * .86, z, r * 3.6, h * .14, r * 2.5, c);
  b.block(x, z, r * 2, r * 2, y, y + h);
}

// ---------- towers of the south ----------
// Storey after storey, each smaller than the one below: a wall, a rolled cornice, and on it a parapet of little pavilions.
// o: { c wall, c2 cornice and trim, c3 pavilion walls, caps: colours of their roofs, dark, taper, curve, shrink, bay }.
// Returns the height reached and the size left at the top.
function talas(b, x, y, z, w, d, h, n, o) {
  const B = b.S, q = o.shrink ?? .92, th0 = n > 1 ? h * (1 - q) / (1 - Math.pow(q, n)) : h, sc = i => 1 - (o.taper ?? .5) * Math.pow(i / n, o.curve ?? 1); let yy = y;
  for (let i = 0; i < n; i++) {
    const th = th0 * Math.pow(q, i), W = w * sc(i), D = d * sc(i), hb = th * .56, hc = th * .1, hp = th * .34, e = Math.min(.42, th * .13), yp = yy + hb + hc, cap = j => o.caps[(i + j) % o.caps.length];
    B.box(x, yy, z, W, hb, D, o.c).box(x, yy + hb, z, W + e * 2, hc, D + e * 2, o.c2).box(x, yp, z, w * sc(i + 1), hp, d * sc(i + 1), o.c);
    const a = Math.max(.42, Math.min(1.7, Math.min(W, D) * .19)), ph = hp * .5;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const cx = x + sx * (W / 2 + e - a / 2), cz = z + sz * (D / 2 + e - a / 2); B.box(cx, yp, cz, a, ph, a, o.c3); lathe(B, cx, yp + ph, cz, [[a * .76, 0], [a * .5, hp * .26], [.03, hp * .5]], 4, cap(0)); }
    const row = (len, off, lx, j0) => { const free = len - 2 * a, m = Math.max(1, Math.round(free / (a * 2.5))), seg = free / m, L = seg * .76, dp = a * .78;
      for (let j = 0; j < m; j++) for (const s of [-1, 1]) { const u = -free / 2 + (j + .5) * seg, cx = lx ? x + u : x + s * off, cz = lx ? z + s * off : z + u; B.box(cx, yp, cz, lx ? L : dp, ph * .92, lx ? dp : L, o.c3).box(cx, yp + ph * .92, cz, lx ? L * 1.06 : dp * .74, hp * .3, lx ? dp * .74 : L * 1.06, cap(j + j0)); } };
    row(W + 2 * e, D / 2 + e - a * .39, true, 1); row(D + 2 * e, W / 2 + e - a * .39, false, 2);
    // pilasters on the long faces, and the dark opening in the middle of each storey of a gate tower
    const np = Math.max(2, Math.round(W / 1.7)); for (let j = 0; j <= np; j++) for (const s of [-1, 1]) { const u = x - W / 2 + .12 + j * (W - .24) / np; B.quad([u - s * .11, yy, z + s * (D / 2 + .025)], [u + s * .11, yy, z + s * (D / 2 + .025)], [u + s * .11, yy + hb, z + s * (D / 2 + .025)], [u - s * .11, yy + hb, z + s * (D / 2 + .025)], o.c2); }
    if (o.bay) for (const s of [-1, 1]) { const bw = Math.max(.5, W * .13), bh = hb * .8; B.box(x, yy + hb * .06, z + s * (D / 2 + .03), bw * 1.5, bh * 1.14, .07, o.c2).box(x, yy + hb * .06, z + s * (D / 2 + .075), bw, bh, .04, o.dark); }
    yy += th;
  }
  return { y: yy, w: w * sc(n), d: d * sc(n) };
}
// the barrel roof that ends a gate tower: its ridge runs along x and carries a row of gold finials
function vault(b, x, y, z, L, r, o, nk) {
  const B = b.S, P = [[-1, 0], [-.97, .42], [-.7, .86], [0, 1.18], [.7, .86], [.97, .42], [1, 0]].map(([u, v]) => [u * r, v * r]), a = L / 2;
  for (let i = 0; i < 6; i++) { const [z0, y0] = P[i], [z1, y1] = P[i + 1]; B.quad([x - a, y + y0, z + z0], [x - a, y + y1, z + z1], [x + a, y + y1, z + z1], [x + a, y + y0, z + z0], i % 5 === 0 ? o.c2 : o.caps[0]);
    // the horseshoe gables at both ends stand a little proud of the roof, like a frame round its dark mouth
    for (const s of [-1, 1]) { const g = 1.13, e0 = a + .1, p = [x + s * e0, y + y0 * g, z + z0 * g], q = [x + s * e0, y + y1 * g, z + z1 * g], cn = [x + s * e0, y, z]; s > 0 ? B.quad(cn, p, q, q, o.c2) : B.quad(cn, q, p, p, o.c2);
      const pi = [x + s * (a - .22), y + y0 * g, z + z0 * g], qi = [x + s * (a - .22), y + y1 * g, z + z1 * g]; s > 0 ? B.quad(p, pi, qi, q, o.c2) : B.quad(q, qi, pi, p, o.c2);
      const f = .66, e = a + .15, p2 = [x + s * e, y + y0 * f + r * .1, z + z0 * f], q2 = [x + s * e, y + y1 * f + r * .1, z + z1 * f], c2 = [x + s * e, y + r * .1, z]; s > 0 ? B.quad(c2, p2, q2, q2, o.dark) : B.quad(c2, q2, p2, p2, o.dark); } }
  // and one more in the middle of each long side
  for (const s of [-1, 1]) { const gr = r * .5, zz = z + s * (r + .06), yy = y + r * .1, A = [[-1, 0], [-.96, .5], [-.62, .95], [0, 1.28], [.62, .95], [.96, .5], [1, 0]];
    B.box(x, y, z + s * r * .93, gr * 2.5, r * .14, r * .2, o.c2);
    for (let i = 0; i < 6; i++) { const [u0, v0] = A[i], [u1, v1] = A[i + 1], P = (u, v, f, dz) => [x + s * u * gr * f, yy + v * gr * f, zz + s * dz]; B.quad(P(0, 0, 1, 0), P(u1, v1, 1, 0), P(u0, v0, 1, 0), P(u0, v0, 1, 0), o.c2).quad(P(0, 0, .62, .04), P(u1, v1, .62, .04), P(u0, v0, .62, .04), P(u0, v0, .62, .04), o.dark); } }
  B.box(x, y + r * 1.16, z, L + .3, .12, .34, o.c2);
  for (let i = 0; i < nk; i++) kalasha(b, x + (nk > 1 ? (i / (nk - 1) - .5) * L * .84 : 0), y + r * 1.26, z, Math.max(.5, Math.min(1.15, r * .34)));
  return y + r * 1.26;
}
// A gate tower in its own frame: the passage runs along z through the middle of the stone base, and n storeys (one or more) of
// brick and plaster stand on it under a barrel roof. Returns its height.
function gopuram(b, w, d, H, n, pal, o = {}) {
  const st = pal.stone, hb = o.hb ?? H * (n > 3 ? .25 : n > 1 ? .32 : .46), ow = o.ow ?? Math.max(2.8, Math.min(5.2, w * .26)), oh = Math.min(hb - .7, ow * 1.75), pw = (w - ow) / 2, W = b.W, S = b.S, L = lt(st, .12), ft = Math.min(.8, hb * .16);
  for (const s of [-1, 1]) { const cx = s * (ow + pw) / 2; W.box(cx, 0, 0, pw, hb, d, st).box(s * (ow / 2 + (pw + .26) / 2), 0, 0, pw + .26, ft, d + .5, dk(st, .07)); b.block(cx, 0, pw, d, 0, hb); S.box(s * (ow / 2 + pw / 2 + .04), hb * .54, 0, pw + .08, .2, d + .16, L);
    for (const f of [-1, 1]) { for (const u of [ow / 2 + .34, w / 2 - .34]) S.box(s * u, ft, f * (d / 2 + .04), .4, hb - ft, .09, L);
      if (pw > 2.2) S.box(s * (ow / 2 + pw * .5), ft + .5, f * (d / 2 + .03), Math.min(1.1, pw * .34), hb * .54 - ft - .9, .07, dk(st, .22)).box(s * (ow / 2 + pw * .5), hb * .54 - .4, f * (d / 2 + .05), Math.min(1.5, pw * .46), .2, .14, L); } }
  W.box(0, oh, 0, ow, hb - oh, d, st); S.box(0, hb, 0, w + .7, .3, d + .7, L);
  for (const f of [-1, 1]) S.box(0, oh, f * (d / 2 + .05), ow + .7, .3, .14, L);
  if (o.closed) { W.box(0, 0, 0, ow, oh, d - .7, dk(st, .1)); b.block(0, 0, ow, d, 0, oh); for (const f of [0, 2]) door(b.at(0, 0, f), 0, 0, d / 2 - .36, ow - .5, oh - .3, { studs: 1 }); }
  else for (const s of [-1, 1]) S.box(s * (ow / 2 - .08), .04, -d * .2, .1, oh * .95, d * .46, WOOD);   // the leaves of the gate stand open against the walls of the passage
  const tp = pal.taper ?? (n <= 1 ? .24 : n === 2 ? .32 : n === 3 ? .4 : n <= 5 ? .46 : .52), dT = d * .97 * (1 - tp), rv = dT * .56, cap = rv * 1.26 + rv * .45, t = talas(b, 0, hb + .3, 0, w * .97, d * .97, Math.max(.6, H - hb - .3 - cap), n, { ...pal, taper: tp, bay: 1 });
  S.box(0, t.y, 0, t.w * .94, rv * .45, t.d * .86, pal.c); vault(b, 0, t.y + rv * .45, 0, t.w * 1.02, rv, pal, n <= 1 ? 3 : n <= 3 ? 5 : n <= 5 ? 7 : 9);
  return H;
}
// The shrine in its own frame, door towards +z: a square cell of side w on a floor at y, and over it a tower of n storeys under
// an eight-sided dome. open: the doorway shows the inside (nobody walks in). Returns the height of the very top.
function vimana(b, y, w, hc, H, n, pal, o = {}) {
  const S = b.S; cella(b, y, w, hc, pal.stone, o);
  const ht = H * (n === 1 ? .4 : n === 2 ? .56 : .64), tl = n ? talas(b, 0, y + hc + .32, 0, w * .93, w * .93, ht, n, { ...pal, taper: o.taper ?? (n <= 1 ? .3 : n === 2 ? .4 : .46) }) : { y: y + hc + .32, w: w * .7 }, rd = tl.w * .53, hn = H * .09, hd = H - ht - hn, sides = o.sides || 8, dc = o.dome || pal.caps[0];
  lathe(S, 0, tl.y, 0, [[rd * .78, 0], [rd * .78, hn]], sides, pal.c);
  const gold = o.gold && !b.o.quiet; lathe(gold ? b.G : S, 0, tl.y + hn, 0, [[rd * .86, 0, pal.c2], [rd * 1.04, hd * .1], [rd * 1.08, hd * .32], [rd * .98, hd * .56], [rd * .74, hd * .78], [rd * .4, hd * .93], [rd * .14, hd]], sides, gold ? GOLD : dc);
  return kalasha(b, 0, tl.y + hn + hd - .04, 0, Math.max(.7, Math.min(1.5, rd * .5)));
}
// The square cell of a sanctum in its own frame, door towards +z, on a floor at y: walls of height hc with pilasters and a blind
// niche on three sides, and a cornice. With o.open the doorway shows the inside. Returns the height of the top of the cornice.
function cella(b, y, w, hc, st, o = {}) {
  const W = b.W, S = b.S, L = lt(st, .13), t = .7, a = w / 2, dw = o.dw || 1.5, dh = o.dh || 2.5;
  W.box(0, y, 0, w + .5, .42, w + .5, dk(st, .07)); S.box(0, y + .42, 0, w + .28, .16, w + .28, L);
  if (o.open) { const pw = (w - dw) / 2; W.box(0, y, -a + t / 2, w, hc, t, st).box(0, y + dh, a - t / 2, dw, hc - dh, t, st); for (const s of [-1, 1]) W.box(s * (a - t / 2), y, 0, t, hc, w - t * 2, st).box(s * (dw / 2 + pw / 2), y, a - t / 2, pw, hc, t, st);
    S.box(0, y + .005, 0, w - t * 2, .03, w - t * 2, '#4b443c').box(0, y + hc - .25, 0, w - t * 2, .25, w - t * 2, dk(st, .35)); for (const s of [-1, 1]) S.box(s * (dw / 2 + .13), y, a + .07, .26, dh + .26, .14, '#cfc6b3'); S.box(0, y + dh, a + .07, dw + .52, .26, .14, '#cfc6b3'); }
  else W.box(0, y, 0, w, hc, w, st);
  b.block(0, 0, w + .2, w + .2, y, y + hc);
  for (let f = 0; f < 4; f++) { const q = b.at(0, 0, f).S; for (const u of [-a + .3, a - .3]) q.box(u, y + .58, a + .04, .42, hc - .58, .09, L); if (f) { q.box(0, y + 1, a + .03, w * .26, hc * .5, .07, L).box(0, y + 1.1, a + .07, w * .19, hc * .5 - .2, .04, dk(st, .3)).box(0, y + 1 + hc * .5, a + .05, w * .32, .2, .16, L); } else for (const u of [-dw / 2 - .75, dw / 2 + .75]) q.box(u, y + .58, a + .04, .3, hc - .58, .09, L); }
  S.box(0, y + hc, 0, w + 1, .32, w + 1, L); return y + hc + .32;
}
// a small closed shrine in its own frame, door towards +z: a cell of side w, height h, under a little dome
function subShrine(b, w, h, pal, o = {}) {
  const st = pal.stone, a = w / 2; b.W.box(0, 0, 0, w + .4, .4, w + .4, dk(st, .07)).box(0, .4, 0, w, h, w, o.wall || st); b.block(0, 0, w + .4, w + .4, 0, h + .4);
  b.S.box(0, h + .4, 0, w + .7, .24, w + .7, lt(st, .13)); door(b, 0, .4, a, Math.min(1.1, w * .4), Math.min(1.9, h * .74), { toran: o.toran });
  const tl = talas(b, 0, h + .64, 0, w * .9, w * .9, w * .34, 1, { ...pal, taper: .3 }), rd = tl.w * .55;
  lathe(b.S, 0, tl.y, 0, [[rd * .8, 0, pal.c], [rd * .8, rd * .22, pal.c2], [rd * 1.05, rd * .4], [rd * 1.02, rd * .8], [rd * .6, rd * 1.2], [rd * .12, rd * 1.4]], 8, pal.caps[0]); kalasha(b, 0, tl.y + rd * 1.38, 0, .6);
}

// ---------- things that stand in a temple court ----------
// the flagstaff of a southern temple: a gilded mast ringed all the way up, three perches at its head pointing to the shrine (-z)
function flagstaff(b, x, z, h, stone) {
  if (b.o.quiet) return lampPillar(b, x, z, Math.min(5, h * .55), stone);   // nothing gilded at a quiet sight: a stone lamp pillar stands in its place
  b.W.box(x, 0, z, 1.5, .5, 1.5, stone); b.S.box(x, .5, z, 1.2, .3, 1.2, lt(stone, .12)).box(x, .8, z, .9, .25, .9, stone); b.block(x, z, 1.5, 1.5, 0, 2.2);
  const G = b.G; G.post(x, 1.05, z, .3, .5, GOLD, .2, 10).post(x, 1.55, z, .17, h - 2.5, GOLD, .13, 10); for (let yy = 2.3; yy < h - 1.2; yy += .85) G.post(x, yy, z, .22, .09, BRASS, .22, 10);
  for (let i = 0; i < 3; i++) G.box(x, h - 1.05 + i * .3, z - .42, .1, .05, .95, GOLD).box(x, h - 1.15 + i * .3, z - .86, .09, .12, .09, BRASS); G.post(x, h - .95, z, .2, .16, GOLD, .26, 10); kalasha(b, x, h - .8, z, .62);
}
// the altar stone that stands before the flagstaff
const balipitha = (b, x, z, stone, s = 1) => { b.W.box(x, 0, z, 1.3 * s, .34 * s, 1.3 * s, stone); b.S.box(x, .34 * s, z, 1 * s, .3 * s, 1 * s, lt(stone, .08)); lathe(b.S, x, .64 * s, z, [[.36 * s, 0], [.58 * s, .2 * s], [.62 * s, .3 * s], [.3 * s, .42 * s], [.2 * s, .56 * s], [.02, .6 * s]], 8, lt(stone, .14)); b.block(x, z, 1.3 * s, 1.3 * s, 0, 1.2 * s); };
// a stone lamp pillar: a tall shaft with a bowl for the flame
function lampPillar(b, x, z, h, stone) {
  b.W.box(x, 0, z, 1.1, .4, 1.1, stone); b.S.box(x, .4, z, .8, .3, .8, lt(stone, .1)).box(x, .7, z, .46, .9, .46, stone).post(x, 1.6, z, .23, h - 2.3, lt(stone, .05), .17, 8).box(x, h - .7, z, .5, .2, .5, stone);
  lathe(b.S, x, h - .5, z, [[.2, 0], [.44, .24], [.46, .32]], 8, lt(stone, .1)); flame(b, x, h - .2, z, 1.8); b.block(x, z, 1.1, 1.1, 0, h);
}
// a market stall in its own frame, open towards +z: a counter, four posts, a sloping awning and heaps of flowers and fruit
function stall(b, c, goods = ['#f0a21c', '#e7c12c', '#c7276b', '#f4efe4', '#7a9a3c']) {
  if (b.o.quiet) return; const S = b.S; S.box(0, 0, 0, 2.6, .85, 1.3, '#8f6b47').box(0, .85, 0, 2.7, .05, 1.4, '#a98458'); b.block(0, 0, 2.6, 1.3, 0, 2.4);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.box(sx * 1.32, 0, sz * .78, .07, sz > 0 ? 2.2 : 2.6, .07, '#6a4d34');
  b.D.quad([-1.55, 2.12, 1.25], [1.55, 2.12, 1.25], [1.55, 2.66, -.95], [-1.55, 2.66, -.95], c).quad([-1.55, 1.9, 1.27], [1.55, 1.9, 1.27], [1.55, 2.12, 1.25], [-1.55, 2.12, 1.25], lt(c, .25));
  for (let i = 0; i < 8; i++) S.box(-1.05 + (i % 4) * .7, .9, -.3 + Math.floor(i / 4) * .55, .46, .16 + (i * 7 % 3) * .05, .36, goods[(i * 3 + (i > 3 ? 2 : 0)) % goods.length]);
}
// a modern lamp post: its head glows but it is not one of the four real lights
const lampPost = (b, x, z, h = 4.2) => { if (b.o.quiet) return; b.S.post(x, 0, z, .15, .32, '#2f3437', .09).post(x, .32, z, .055, h - .32, '#3a4043', .045).box(x, h, z, .3, .06, .3, '#2f3437'); b.F.post(x, h + .06, z, .13, .26, '#ffcf6b', .09, 6); b.block(x, z, .3, .3, 0, h); };
// a stone seat: a slab on two blocks
const seat = (b, x, z, c, lz) => { b.S.box(x, .42, z, lz ? .5 : 1.9, .1, lz ? 1.9 : .5, lt(c, .1)); for (const s of [-1, 1]) b.S.box(x + (lz ? 0 : s * .7), 0, z + (lz ? s * .7 : 0), lz ? .4 : .22, .42, lz ? .22 : .4, c); b.block(x, z, lz ? .5 : 1.9, lz ? 1.9 : .5, 0, .8); };
// a pattern of white rice-flour lines drawn on the ground before a doorway (a kolam): only lines and dots
function kolam(b, x, z, s, y) {
  if (b.o.quiet) return; const c = '#f2efe6', B = b.S, L = (x1, z1, x2, z2) => { const dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz), nx = -dz / l * .04 * s, nz = dx / l * .04 * s; B.quad([x + (x1 * s) - nx, y, z + (z1 * s) - nz], [x + (x1 * s) + nx, y, z + (z1 * s) + nz], [x + (x2 * s) + nx, y, z + (z2 * s) + nz], [x + (x2 * s) - nx, y, z + (z2 * s) - nz], c); };
  for (const q of [1, .5]) { L(0, q, q, 0); L(q, 0, 0, -q); L(0, -q, -q, 0); L(-q, 0, 0, q); } L(-1, -1, 1, -1); L(1, -1, 1, 1); L(1, 1, -1, 1); L(-1, 1, -1, -1); L(-1, 0, 1, 0); L(0, -1, 0, 1);
}
// A tank with stone steps down to the water on all four sides, in the site's own frame. The water is w by d; round it lie
// n steps and a broad walk at the top. Because the water of the kit lies at ground level, the walk is raised and is reached by
// flights of steps from outside: ups is a list of sides ('S', 'N', 'E', 'W'). Returns the half-sizes of the whole and the height of the walk.
function tank(g, b, x, z, w, d, c, o = {}) {
  const n = o.n ?? 3, sh = o.sh ?? .3, tw = o.tw ?? .5, rim = o.rim ?? 1.6, H = n * sh, W = b.W; g.pond(x, z, w, d, { kerb: false, lilies: o.lilies });
  for (let i = 1; i <= n; i++) { const a = w / 2 + (i - 1) * tw, e = d / 2 + (i - 1) * tw, t = i === n ? rim : tw, yy = i * sh, cc = i % 2 ? c : lt(c, .07);
    for (const s of [-1, 1]) { W.box(x, -.3, z + s * (e + t / 2), 2 * (a + t), yy + .3, t, cc); b.floor(x, z + s * (e + t / 2), 2 * (a + t), t, yy); W.box(x + s * (a + t / 2), -.3, z, t, yy + .3, 2 * e, cc); b.floor(x + s * (a + t / 2), z, t, 2 * e, yy); } }
  const A = w / 2 + (n - 1) * tw + rim, E = d / 2 + (n - 1) * tw + rim;
  { const band = (n - 1) * tw + (H > .5 ? 0 : rim), m = band / 2, a = w / 2 + m, e = d / 2 + m, r = m + .7;   // nothing is planted on the steps: the engine keeps plants off water and off solid rims, but the steps are floors
    if (band > 0) { for (let u = -a; u <= a + .01; u += 1.5) g.keep(x + u, z - e, r).keep(x + u, z + e, r); for (let v = -e; v <= e + .01; v += 1.5) g.keep(x - a, z + v, r).keep(x + a, z + v, r); } }
  for (const s of [-1, 1]) { if (H > .5) { b.block(x, z + s * (E - rim / 2), 2 * A, rim, 0, H); b.block(x + s * (A - rim / 2), z, rim, 2 * E - 2 * rim, 0, H); } b.S.box(x, H - .12, z + s * (E + .06), 2 * A + .24, .12, .12, lt(c, .14)).box(x + s * (A + .06), H - .12, z, .12, .12, 2 * E, lt(c, .14)); }
  for (const side of o.ups ?? 'S') { const q = { S: 0, E: 1, N: 2, W: 3 }[side], f = b.at(x, z, q), off = q % 2 ? A : E; stair(f, o.upAt || 0, off, o.upW || 3.2, 0, H, c, { m: 'W', cheeks: lt(c, .05) }); }
  if (o.pavilion) { const s = o.pavilion, pc = o.pc || c; W.box(x, -.3, z, 2.4 * s, .75, 2.4 * s, pc); b.S.box(x, .45, z, 2.6 * s, .12, 2.6 * s, lt(pc, .12));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.S.box(x + sx * .95 * s, .57, z + sz * .95 * s, .22 * s, 1.9 * s, .22 * s, lt(pc, .06)); b.S.box(x, .57 + 1.9 * s, z, 2.7 * s, .2, 2.7 * s, lt(pc, .12));
    if (o.roof) { hip(b.D, x, .77 + 1.9 * s, z, 3 * s, 3 * s, 1.1 * s, o.roof); kalasha(b, x, .77 + 3 * s - .05, z, .5 * s); }
    else { lathe(b.S, x, .77 + 1.9 * s, z, [[1.2 * s, 0, lt(pc, .12)], [1.2 * s, .2 * s], [.86 * s, .34 * s], [.9 * s, .7 * s], [.5 * s, 1.05 * s], [.1 * s, 1.2 * s]], 8, o.dome || lt(pc, .2)); kalasha(b, x, .77 + 3.08 * s, z, .55 * s); } }
  return { A, E, H };
}
// one big shade tree on a square stone seat
function shadeTree(g, b, x, z, stone, s = 1.5) {
  b.W.box(x, 0, z, 4.2, .62, 4.2, stone); b.S.box(x, .62, z, 4.4, .12, 4.4, lt(stone, .12)).box(x, .74, z, 3, .02, 3, '#6b5540'); b.block(x, z, 4.2, 4.2, 0, .74); g.keep(x, z, 4.6);
  const kind = g.set.trees.includes('tree') ? 'tree' : g.set.trees[0], [X, Z] = b.xz(x, z); if (kind) b.k.scatter(kind, [[X, .74, Z, s, g.r() * 6]]);
}

// ---------- which rows name Shiva ----------
const SHIVA = ['shiva', 'shiv', 'siva', 'sivan', 'shivan', 'shivalaya', 'shivalayam', 'sivalayam', 'mahadev', 'mahadeva', 'mahadevar', 'mahadeo', 'shankar', 'jyotirlinga', 'jyotirling', 'lingam', 'linga', 'nataraja', 'natarajar', 'maheshwar', 'maheshwara', 'maheswara', 'neelkanth', 'nilkanth', 'neelakanta',
  'somnath', 'somanatha', 'kedarnath', 'vishwanath', 'vishwanatha', 'viswanatha', 'visvanatha', 'viswanathar', 'vaidyanath', 'kailasanatha', 'kailasanathar', 'ramanathaswamy', 'mallikarjuna', 'mallikarjun', 'eswaran', 'eeswaran', 'iswaran', 'eshwar', 'eshwara', 'eswara', 'eswar', 'iswara', 'ishwara', 'ishwar', 'eeswarar', 'eswarar', 'nandi', 'nandeeswara',
  'virupaksha', 'thyagaraja', 'thyagarajaswamy', 'annamalaiyar', 'vadakkunnathan', 'vadakkumnathan', 'nagnath', 'vaijnath', 'babulnath', 'mangeshi', 'mangueshi', 'mangesh', 'nageshi', 'nagueshi', 'nagesh'];
const SHIVA_OPENS = ['shiva', 'shiv', 'siva', 'mahadev', 'mahadeva', 'lingam', 'linga', 'shivalinga', 'jyotirlinga', 'shaiva', 'shaivite', 'saivite'];
// names of other gods: where the sight's own name carries one of them, a mention of Shiva in its description decides nothing
const OTHER_GODS = ['vishnu', 'perumal', 'venkateswara', 'venkateshwara', 'venkatesa', 'venkataramana', 'balaji', 'srinivasa', 'narasimha', 'narasimhaswamy', 'lakshminarasimha', 'rama', 'ram', 'ramar', 'ramaswamy', 'ramaswami', 'kodandarama', 'krishna', 'krishnaswamy', 'gopalakrishna', 'venugopala', 'venugopalaswamy', 'gopalaswamy',
  'vitthal', 'vithoba', 'vittala', 'vitthala', 'panduranga', 'ranganatha', 'ranganathaswamy', 'varadaraja', 'padmanabha', 'padmanabhaswamy', 'kesava', 'keshava', 'chennakesava', 'chennakeshava', 'narayana', 'lakshminarayana', 'laxminarayan', 'jagannath', 'murugan', 'subramanya', 'subrahmanya', 'subramaniya', 'subramanian', 'karthikeya', 'kartikeya', 'skanda',
  'ganesh', 'ganesha', 'ganapati', 'ganapathi', 'ganapathy', 'ganpati', 'vinayaka', 'vinayagar', 'vinayak', 'pillaiyar', 'pillayar', 'pilliyar', 'siddhivinayak', 'amman', 'ammavaru', 'devi', 'durga', 'kali', 'bhadrakali', 'bhagavathy', 'bhagavathi', 'bhagavati', 'bhagwati', 'mariamman', 'mariyamma', 'bhavani', 'lakshmi', 'laxmi', 'mahalakshmi', 'mahalaxmi',
  'saraswati', 'saraswathi', 'sharada', 'parvati', 'parvathi', 'gauri', 'kamakshi', 'meenakshi', 'chamundi', 'chamundeshwari', 'yellamma', 'renuka', 'mookambika', 'annapurna', 'hanuman', 'anjaneya', 'anjaneyar', 'anjaneyaswamy', 'maruti', 'ayyappa', 'ayyappan', 'sastha', 'sasta', 'shasta', 'dharmasastha', 'ayyanar',
  'dattatreya', 'datta', 'khandoba', 'shani', 'surya', 'sun', 'brahma', 'sai', 'saibaba', 'swaminarayan', 'iskcon', 'radha', 'sita', 'shantadurga', 'mahalasa', 'navadurga', 'buddha', 'jain', 'mahavir', 'mahavira'];
const SHIVA_END = /\b(?!venk|vign|vighn|vikn|shani|sani|sane|shane|dnyan|jnan|gyan|gnan|yog|gomm|gomat|bahubal|lok|avalok|jagad|jagd|mayur|mor|ballal|subrahm|subram|gowr|gour|gaur|hanum|ganesh|ganap|vinayak|narasimh|lakshm|laxm)[a-z]{2,}?(eshwar|eshwara|eshwarar|eswar|eswara|eswarar|eswaran|eeswar|eeswara|eeswarar|eeswaran|eesvarar|eesvara|esvara|esvarar|isvara|isvarar|iswara|iswarar|iswaran|ishwar|ishwara|ishwarar|ishvara|eshvara|eeshwara|eeshwarar|eshwaran|lingam|linga|lingeshwara|lingeswarar|lingeswara|lingaswamy|shankar)(swamy|swami)?\b/;
// the same ending where it is another god's, a saint's or a guardian's name, or leaves the matter open, wherever it stands in the
// word: Tiruvenkateswara and Chennakeswara (Vishnu), Harihareshwara (both), Muniswaran, Basaveshwara, Veerabhadreswara and the like
const NOT_SHIVA = /venkat|venkad|vengad|chennake|kesav|keshav|harihar|muni(s|ees)h?war|munees|basav|veerabhad|virabhad|bherund|narasing|narasim|govind|krushn|krishn|ballal|vign|vighn|vikn|mayur|shanee|sanee|saniesh|shanish|^ad(i|ee|hee)sh?[wv]ar/;
// A lingam and a seated bull are shown, and Shiva is named in the words, only where the sight's own NAME says whose temple it is
// (a word of the list, or the ending -eshwara in one of its spellings read in the part before a comma), never where that name also
// carries another god or where the description opens by naming another god alone; or where its description OPENS by saying so and
// neither the name nor that opening names another god. A passing mention further on in the description decides nothing, and closed
// doors are always honest.
const AFTER = /^(|temple|temples|templa|group|complex|mandir|mandira|kovil|koil|kshetram|kshethram|kshetra|devasthanam|devasthan|devalaya|alayam|aalayam|gudi|swamy|swami|shrine|sannidhi|math|mutt)$/;
const ASIDE = /\b(?:near|opposite|behind|beside|next to|in front of|close to|adjacent to|(?:north|south|east|west) (?:side )?of)\b.*$/i, SHIVA_WORD = new RegExp('\\b(?:' + SHIVA.join('|') + ')\\b');
const ownName = g => (g.row.name || '').replace(ASIDE, '');   // "... temple near the Sangamesvara temple": what follows names a neighbour, not this sight
const shivaEnding = name => { const w = clean(name.split(/[,(]/)[0]).split(' '); return w.some((x, i) => SHIVA_END.test(x) && !NOT_SHIVA.test(x) && AFTER.test(w[i + 1] || '')); };   // 'Nileshwar' followed by another name is a town
const isShiva = g => g.variant !== 'jain' && !g.named('shivaji', 'chhatrapati') && (((SHIVA_WORD.test(clean(ownName(g))) || shivaEnding(ownName(g))) && !g.named(...OTHER_GODS) && !(g.opens(...OTHER_GODS) && !g.opens(...SHIVA_OPENS)))
  || (g.opens(...SHIVA_OPENS) && !g.named(...OTHER_GODS) && !g.opens(...OTHER_GODS)));
// A sight whose own name, or the opening of its description, speaks of ruin is still drawn whole (the engine says so in its note),
// but quiet: bare stone, nothing gilded, no lamps burning, no stalls, no threshold drawings.
const isQuiet = g => g.named('ruined', 'ruins', 'ruin', 'remains', 'remnants') || g.opens('ruins', 'ruined', 'ruin', 'abandoned', 'dilapidated', 'derelict');

// ---------- tiled roofs ----------
// one slope of a tiled roof between its eave (E0 to E1) and its ridge (R0 to R1), laid in n courses of two shades
function tileFace(B, E0, E1, R0, R1, c, n = 3) {
  const P = (E, R, f) => [E[0] + (R[0] - E[0]) * f, E[1] + (R[1] - E[1]) * f, E[2] + (R[2] - E[2]) * f], c2 = dk(c, .1);
  for (let i = 0; i < n; i++) B.quad(P(E0, R0, i / n), P(E1, R1, i / n), P(E1, R1, (i + 1) / n), P(E0, R0, (i + 1) / n), i % 2 ? c2 : c);
}
// A hipped roof of tiles over w by d whose wall plate is at y: the eaves hang over by o.ov and dip below the plate, the ridge runs
// along the longer side (a point when square), and with o.gablet a small upright gable of timber stands at each end of the ridge.
// Returns the height of the ridge.
function kroof(b, x, y, z, w, d, rise, c, o = {}) {
  const ov = o.ov ?? .9, n = o.n || 3, lx = w >= d, hs = Math.min(w, d) / 2, m = rise / hs, a = w / 2 + ov, e = d / 2 + ov, y0 = y - m * ov, t = y + rise, r = Math.abs(w - d) / 2, rx = lx ? r : 0, rz = lx ? 0 : r, B = b.D;
  tileFace(B, [x - a, y0, z + e], [x + a, y0, z + e], [x - rx, t, z + rz], [x + rx, t, z + rz], c, n); tileFace(B, [x + a, y0, z - e], [x - a, y0, z - e], [x + rx, t, z - rz], [x - rx, t, z - rz], c, n);
  tileFace(B, [x + a, y0, z + e], [x + a, y0, z - e], [x + rx, t, z + rz], [x + rx, t, z - rz], c, n); tileFace(B, [x - a, y0, z - e], [x - a, y0, z + e], [x - rx, t, z - rz], [x - rx, t, z + rz], c, n);
  if (r > .2) b.S.box(x, t - .07, z, lx ? 2 * r + .4 : .3, .2, lx ? .3 : 2 * r + .4, dk(c, .24));
  if (o.gablet && r > .2) for (const s of [-1, 1]) { const gq = hs * .36, wd = o.wood || '#5a3b26', q = (u, v, w2) => lx ? [x + s * (rx + u), v, z + s * w2] : [x - s * w2, v, z + s * (rz + u)];
    B.quad(q(gq, t - m * gq, -gq), q(gq, t - m * gq, gq), q(gq, t + .05, 0), q(gq, t + .05, 0), wd).quad(q(gq + .03, t - m * gq * .62, -gq * .5), q(gq + .03, t - m * gq * .62, gq * .5), q(gq + .03, t - m * gq * .16, 0), q(gq + .03, t - m * gq * .16, 0), '#e9dfc9');
    B.quad(q(0, t, 0), q(gq, t - m * gq, gq), q(gq, t + .05, 0), q(gq, t + .05, 0), c).quad(q(0, t, 0), q(gq, t + .05, 0), q(gq, t - m * gq, -gq), q(gq, t - m * gq, -gq), c); }
  return t;
}

// ---------- halls, walls and gates ----------
// a thin pillar of three blocks, for long halls and covered walks
const post3 = (b, x, y, z, h, r, c) => { b.S.box(x, y, z, r * 2.4, h * .1, r * 2.4, c).box(x, y + h * .1, z, r * 1.7, h * .76, r * 1.7, c).box(x, y + h * .86, z, r * 3.6, h * .14, r * 2.2, lt(c, .06)); b.block(x, z, r * 2, r * 2, y, y + h); };
// An open hall in the frame of b: nx by nz pillars, sx and sz apart, on a floor at height y, under a flat stone roof with a deep eave
// and a parapet. o.back: how far the roof runs on behind the last row (to meet a wall); o.lite: thin pillars; o.kind: see pillar().
// Returns the height of the top of the roof.
function hall(b, x, z, nx, nz, sx, sz, y, h, r, c, o = {}) {
  const w = (nx - 1) * sx, d = (nz - 1) * sz, ov = o.ov ?? 1, zb = z - d / 2 - (o.back ?? ov), zf = z + d / 2 + ov, W = w + 2 * ov, D = zf - zb, zm = (zf + zb) / 2, L = lt(c, .1), yr = y + h;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (!o.skip || !o.skip(i, j)) (o.lite ? post3 : pillar)(b, x - w / 2 + i * sx, y, z - d / 2 + j * sz, h, r, o.pc || c, o.kind || 0);
  if (o.tile) { b.S.box(x, yr, zm, W - 1.2, .26, D - 1.2, o.rc || c); return kroof(b, x, yr + .26, zm, W - 1.2, D - 1.2, Math.min(W, D) * (o.pitch || .3), o.tile, { ov: .8, n: 3, gablet: o.gablet }); }
  b.W.box(x, yr, zm, W, .42, D, o.rc || c); b.S.box(x, yr + .42, zm, W + .8, .14, D + .8, L);
  if (o.par !== 0) { const ph = o.par || .5, pc = o.parc || c, e = .15; b.S.box(x, yr + .56, zf - e, W, ph, .3, pc).box(x - W / 2 + e, yr + .56, zm, .3, ph, D, pc).box(x + W / 2 - e, yr + .56, zm, .3, ph, D, pc); if (o.back === undefined) b.S.box(x, yr + .56, zb + e, W, ph, .3, pc); }
  return yr + .56;
}
// A covered walk along the inside of a wall. In the frame of b the wall runs along x at z = 0 and the walk lies on its +z side from
// x0 to x1: a low floor, one row of pillars dp out from the wall, and a flat roof.
function cloister(b, x0, x1, dp, h, c, o = {}) {
  const n = Math.max(1, Math.round((x1 - x0) / (o.sp || 3.3))), sp = (x1 - x0) / n, xm = (x0 + x1) / 2, y = o.flat ? 0 : plat(b, xm, dp / 2 + .45, x1 - x0 + 1.2, dp + .9, 0, .3, c);
  for (let i = 0; i <= n; i++) post3(b, x0 + i * sp, y, dp, h, o.r || .2, c);
  b.W.box(xm, y + h, dp / 2 + .3, x1 - x0 + 1, .36, dp + .9, o.rc || c); b.S.box(xm, y + h + .36, dp / 2 + .4, x1 - x0 + 1.4, .12, dp + 1.3, lt(c, .1));
}
// The wall of a compound round the rectangle x0..x1, z0..z1, in the frame of b. o.gaps: [[side, at, width], ...] leaves ways through,
// side being 'S' (the near side, z1), 'N', 'E' (x1) or 'W'. o.stripe: [band, ground] paints the upright bands of a southern temple
// wall. o.cap: the colour of the coping. o.foot: the height of a plain course at the bottom.
function compound(b, x0, x1, z0, z1, h, t, c, o = {}) {
  const cap = o.cap || lt(c, .14), per = o.per || 1.1, wc = o.stripe ? o.stripe[1] : c;
  for (const side of 'SNEW') {
    const ns = side === 'S' || side === 'N', f = side === 'S' ? z1 : side === 'N' ? z0 : side === 'E' ? x1 : x0, a = ns ? x0 - t / 2 : z0 + t / 2, e = ns ? x1 + t / 2 : z1 - t / 2;
    const cuts = (o.gaps || []).filter(q => q[0] === side).map(q => [q[1] - q[2] / 2, q[1] + q[2] / 2]).sort((p, q) => p[0] - q[0]), segs = []; let u = a;
    for (const [p, q] of cuts) { if (p - u > .2) segs.push([u, p]); u = Math.max(u, q); } if (e - u > .2) segs.push([u, e]);
    for (const [p, q] of segs) {
      const m = (p + q) / 2, L = q - p, e2 = t / 2 + .03, y0 = o.foot || 0;
      if (ns) { b.W.box(m, 0, f, L, h, t, wc); b.S.box(m, h, f, L + .12, .16, t + .26, cap); b.block(m, f, L, t, 0, h + .16); if (y0) b.W.box(m, 0, f, L + .1, y0, t + .16, o.footC || dk(c, .12)); }
      else { b.W.box(f, 0, m, t, h, L, wc); b.S.box(f, h, m, t + .26, .16, L + .12, cap); b.block(f, m, t, L, 0, h + .16); if (y0) b.W.box(f, 0, m, t + .16, y0, L + .1, o.footC || dk(c, .12)); }
      if (!o.stripe) {   // a bare wall is broken by shallow piers
        if (h > 2 && L > 9) for (let i = 1, n = Math.round(L / 6.5); i < n; i++) { const u = p + i * L / n; ns ? b.W.box(u, 0, f, .9, h, t + .24, lt(wc, .05)) : b.W.box(f, 0, u, t + .24, h, .9, lt(wc, .05)); }
        continue; }
      for (let i = 0, n = Math.max(1, Math.round(L / per)), w = L / n; i < n; i++) { const u0 = p + i * w, u1 = u0 + w * .5, col = o.stripe[0];
        if (ns) b.S.quad([u0, y0, f + e2], [u1, y0, f + e2], [u1, h, f + e2], [u0, h, f + e2], col).quad([u1, y0, f - e2], [u0, y0, f - e2], [u0, h, f - e2], [u1, h, f - e2], col);
        else b.S.quad([f + e2, y0, u1], [f + e2, y0, u0], [f + e2, h, u0], [f + e2, h, u1], col).quad([f - e2, y0, u0], [f - e2, y0, u1], [f - e2, h, u1], [f - e2, h, u0], col); }
    }
  }
}
// The gate of a small compound in its own frame (the way through runs along z): two stout posts with caps and, with o.arch, a beam
// and a blank stepped crest over them.
function gatePosts(b, ow, h, c, o = {}) {
  const L = lt(c, .12), cc = o.cap || L;
  for (const s of [-1, 1]) { const x = s * (ow / 2 + .42); b.W.box(x, 0, 0, .84, h, .84, c); b.S.box(x, h, 0, 1.06, .16, 1.06, L); b.block(x, 0, .84, .84, 0, h + 1);
    if (!o.arch) { b.S.box(x, h + .16, 0, .7, .22, .7, c); lathe(b.S, x, h + .38, 0, [[.4, 0], [.46, .16], [.34, .42], [.1, .6]], 8, cc); if (o.lamp) flame(b, x, h + .98, 0, 1.6); } }
  if (o.arch) { const w = ow + 1.9; b.S.box(0, h + .16, 0, w, .34, .7, c).box(0, h + .5, 0, w + .3, .12, .9, L).box(0, h + .62, 0, w * .62, .55, .5, cc).box(0, h + 1.17, 0, w * .4, .42, .44, c).box(0, h + 1.59, 0, w * .2, .3, .4, cc); kalasha(b, 0, h + 1.85, 0, .5); }
}
// The gate of a compound as an open porch, in its own frame (the way through runs along z): four stout pillars, sx apart across the
// way and sz along it, under a flat stone roof with a deep eave; with o.crest a small stepped crest and a finial over both fronts.
// Nothing closes it, so the court shows through and over it. Returns the height of its top.
function porchGate(b, sx, sz, h, c, pal, o = {}) {
  const yr = hall(b, 0, 0, 2, 2, sx, sz, 0, h, o.r || .26, c, { ov: 1, parc: pal.c });
  if (o.crest) for (const f of [0, 2]) { const q = b.at(0, 0, f), z = sz / 2 + .85; q.S.box(0, yr, z, sx * .62, .5, .34, pal.c2).box(0, yr + .5, z, sx * .42, .45, .3, pal.c).box(0, yr + .95, z, sx * .22, .34, .26, pal.c2); kalasha(q, 0, yr + 1.25, z, .55); }
  return yr + (o.crest ? 1.75 : .5);
}
// a round stone well with its posts, beam and bucket
function well(b, x, z, c) {
  lathe(b.W, x, 0, z, [[1.25, 0], [1.25, .8], [.95, .8], [.95, .1]], 10, c); lathe(b.S, x, .24, z, [[.95, 0], [.001, 0]], 10, '#27474d');
  for (const s of [-1, 1]) b.S.box(x + s * 1.38, 0, z, .22, 2.3, .22, lt(c, .05)); b.S.box(x, 2.3, z, 3.1, .16, .2, WOOD).box(x + .05, 1.05, z, .03, 1.25, .03, '#c9b48a').post(x + .05, .9, z, .13, .24, '#8a8f93', .16, 8);
  b.block(x, z, 2.9, 2.6, 0, 1.2);
}
// the seated bull of a Shiva temple under a small canopy on four pillars, facing -z; the frame must not be turned
function nandiCanopy(b, s, c, pal) {
  const w = 2.9 * s, d = 3.5 * s, h = 2.5 * s, y = plat(b, 0, 0, w + 1, d + 1, 0, .36, c), [X, Z] = b.xz(0, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) pillar(b, sx * w / 2, y, sz * d / 2, h, .15 * s, c, 0);
  b.W.box(0, y + h, 0, w + .9, .3, d + .9, c); b.S.box(0, y + h + .3, 0, w + 1.5, .12, d + 1.5, lt(c, .1)).box(0, y + h + .42, 0, w + .5, .36, d + .5, pal.c);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) lathe(b.S, sx * (w / 2 + .05), y + h + .78, sz * (d / 2 + .05), [[.36, 0], [.24, .3], [.03, .5]], 4, pal.caps[0]);
  nandi(b.k, X, y, Z, .4 * s); b.block(0, 0, 1.2 * s, 1.9 * s, y, y + 1.6);
}
// the bull alone on a low stone in the open, facing -z (the frame must not be turned)
const nandiStone = (b, x, z, s, c) => { const [X, Z] = b.xz(x, z); b.W.box(x, 0, z, 3.2 * s, .3, 5 * s, c); nandi(b.k, X, .3, Z, s); b.block(x, z, 3.2 * s, 5 * s, 0, 1.6); };
// the free-standing pillar before a Jain temple: a stepped foot, a tall shaft and a small empty pavilion at the top
function manastambha(b, x, z, h, c) {
  b.W.box(x, 0, z, 2.4, .45, 2.4, c).box(x, .45, z, 1.9, .4, 1.9, lt(c, .05)); b.S.box(x, .85, z, 1.4, .35, 1.4, c).box(x, 1.2, z, .8, 1.1, .8, lt(c, .06)).post(x, 2.3, z, .36, h - 4.4, lt(c, .08), .27, 8).box(x, h - 2.1, z, .9, .2, .9, c).box(x, h - 1.9, z, 1.5, .16, 1.5, lt(c, .1));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.S.box(x + sx * .55, h - 1.74, z + sz * .55, .12, .9, .12, c);
  b.S.box(x, h - .84, z, 1.5, .12, 1.5, lt(c, .1)); lathe(b.S, x, h - .72, z, [[.7, 0], [.5, .25], [.2, .5], [.03, .62]], 8, c); b.block(x, z, 2.4, 2.4, 0, 3);
}
// The shrine of a southern temple in its own frame: the middle of the sanctum cell is the origin and its door looks towards +z. One
// plinth carries the cell under its tower and, before it, a hall of pillars; steps come up at the front, and at the sides with
// o.side. The frame must not be turned when o.shiva is set (the lingam and the bull are shared models that do not turn).
// Returns in the frame's own measures { y floor, zf front edge of the plinth, zs foot of the steps, zd face of the door, zr first
// row of pillars, hd depth of the hall, hw width of the plinth, zb back edge, top }.
function shrine(b, g, o) {
  const { cw, nx, nz, sx, sz, hh, ph, amb, pal } = o, C = pal.stone, k = b.k, a = cw / 2, zr = a + 1.3, hd = (nz - 1) * sz, zh = zr + hd / 2, zf = zr + hd + 1.2, hw = Math.max(cw + 2 * amb, (nx - 1) * sx + 2.8), zb = -a - amb, hc = hh + 1.1;
  const y = plat(b, 0, (zf + zb) / 2, hw, zf - zb, 0, ph, C, { base: 1, pave: o.pave }), sw = o.sw || Math.min(4.4, (nx - 1) * sx + .6), run = stair(b, 0, zf + .11, sw, 0, ph, lt(C, .05), { cheeks: C });
  if (o.side) for (const t of [1, 3]) stair(b.at(0, zh, t), 0, hw / 2 + .11, 3, 0, ph, lt(C, .05), { cheeks: C });
  const yr = hall(b, 0, zh, nx, nz, sx, sz, y, hh, o.pr || .21, C, { back: 1.3, lite: o.lite, parc: pal.c, kind: o.kind, ...o.hall });
  if (o.crest) { const zc = zh + hd / 2 + .85; b.S.box(0, yr, zc, sw * .8, .5, .34, pal.c2).box(0, yr + .5, zc, sw * .56, .45, .3, pal.c).box(0, yr + .95, zc, sw * .3, .34, .26, pal.c2); kalasha(b, 0, yr + 1.25, zc, .55); }
  const dw = o.dw || 1.5, dh = o.dh || 2.5, top = o.tower ? o.tower(b, y, cw, hc, { open: o.shiva, dw, dh }) : vimana(b, y, cw, hc, o.Hs, o.n, pal, { open: o.shiva, dw, dh, gold: o.gold }), [X, Z] = b.xz(0, 0);
  if (o.shiva) { lingam(k, X, y + .04, Z - .2, o.ls || .6); k.light(X, y + 2.2, Z + .3, '#ffb060', 22, 7); for (const s of [-1, 1]) standLamp(b, s * .6, y, a - 1.25, .8);
    if (o.nandiIn) { nandi(k, X, y, Z + zr + sz * .5, .3); b.block(0, zr + sz * .5, .9, 1.5, y, y + 1.5); } }
  else { door(b, 0, y, a, dw, dh, { studs: 1, toran: !o.jain }); k.light(X, y + 2.5, Z + a + 1.7, '#ffb868', 20, 10); }
  for (const s of [-1, 1]) standLamp(b, s * (dw / 2 + .95), y, a + .55, 1.35);
  return { y, zf, zs: zf + .11 + run, zd: a, zr, hd, hw, zb, top };
}

// A lamp tower in the frame of b: a tapering shaft ringed by n ledges that carry oil lamps. o: { c colour, gold: of brass, stone:
// colour of the foot, s0 s1: radius of the shaft at foot and head, p0 p1: how far the ledges stand out, sides, lamps: flames a ledge,
// niche: a dark niche on every face between the ledges (the storeyed tower of Goa), dome }
function lampTower(b, x, z, h, n, o = {}) {
  const gold = o.gold && !b.o.quiet, c = o.gold && !gold ? o.stone || b.o.stone : o.c, B = gold ? b.G : b.S, s0 = o.s0 ?? .12, s1 = o.s1 ?? .06, p0 = o.p0 ?? .6, p1 = o.p1 ?? .14, base = o.base ?? .5, bw = o.bw || Math.max(1.3, (s0 + p0) * 2.3), sides = o.sides || 8, top = h - (o.dome ? s1 * 1.9 : .45), H = top - base, P = [[s0, base]], Y = [];
  b.W.box(x, 0, z, bw, base * .55, bw, o.stone || c); b.S.box(x, base * .55, z, bw * .78, base * .45, bw * .78, lt(o.stone || c, .1)); b.block(x, z, bw, bw, 0, h);
  for (let i = 0; i < n; i++) { const f = n > 1 ? i / (n - 1) : 0, yy = base + (i + (o.niche ? 1 : .6)) * H / (n + (o.niche ? 0 : .2)), sr = s0 + (s1 - s0) * f, r = sr + p0 + (p1 - p0) * f; P.push([sr, yy], [r, yy, o.c2], [r, yy + .08], [sr, yy + .08]); Y.push([yy, r, sr]); }
  if (o.dome) P.push([s1, top], [s1 * 1.08, top + s1 * .5], [s1 * .8, top + s1 * 1.1], [s1 * .3, top + s1 * 1.5], [.03, top + s1 * 1.62]); else P.push([s1, top], [s1 * 2.4, top + .08], [s1 * 2.4, top + .2], [.02, top + .45]);
  lathe(B, x, 0, z, P, sides, c);
  if (o.dome) kalasha(b, x, top + s1 * 1.55, z, .5);
  for (let i = 0; i < n; i++) { const [yy, r, sr] = Y[i], m = o.lamps ?? 6;
    for (let j = 0; j < m; j++) { const a = (j + (i % 2) * .5) * TAU / m; flame(b, x + Math.cos(a) * (r - .07), yy + .08, z - Math.sin(a) * (r - .07), 1); }
    if (o.niche) { const y0 = i ? Y[i - 1][0] + .08 : base, hh = yy - y0, ap = (i ? Y[i - 1][2] : s0) * Math.cos(PI / sides) + .012, w = ap * .36; for (let f = 0; f < sides; f++) { const th = f * TAU / sides, cx = x + Math.cos(th) * ap, cz = z - Math.sin(th) * ap, tx = -Math.sin(th), tz = -Math.cos(th);
      b.S.quad([cx - tx * w, y0 + hh * .2, cz - tz * w], [cx + tx * w, y0 + hh * .2, cz + tz * w], [cx + tx * w, y0 + hh * .72, cz + tz * w], [cx - tx * w, y0 + hh * .72, cz - tz * w], o.dark || NIGHT).quad([cx - tx * w, y0 + hh * .72, cz - tz * w], [cx + tx * w, y0 + hh * .72, cz + tz * w], [cx, y0 + hh * .86, cz], [cx, y0 + hh * .86, cz], o.dark || NIGHT); } } }
}
// a basil plant in its raised stone planter, with a niche for a lamp on the side towards +z
function tulsi(b, x, z, c, s = 1, trim) {
  if (b.o.quiet) return; const [X, Z] = b.xz(x, z), h = .95 * s; b.W.box(x, 0, z, 1.35 * s, .3, 1.35 * s, c); b.S.box(x, .3, z, s, h, s, c).box(x, .3 + h, z, 1.2 * s, .13, 1.2 * s, trim || lt(c, .12)).box(x, .3, z, 1.08 * s, .1, 1.08 * s, trim || lt(c, .12)).box(x, .3 + h * .3, z + s / 2 + .01, s * .34, h * .4, .03, NIGHT);
  flame(b, x, .3 + h * .32, z + s / 2 + .05, 1.2); b.block(x, z, 1.35 * s, 1.35 * s, 0, 1.6); b.k.scatter('bush', [[X, .38 + h, Z, .42 * s, 1]]);
}

// tall trees of the place set thickly in a belt round a walled yard (x0..x1, z0..z1), between a and e metres out; ok(x, z) says
// where one may stand (the engine itself keeps them off paths, water, buildings and the views of the stops)
function belt(g, x0, x1, z0, z1, a, e, n, ok, s = 1.15) {
  const tall = g.set.trees.filter(t => t !== 'bush'), w = x1 - x0, d = z1 - z0, per = 2 * (w + d); if (!tall.length) return;
  for (let i = 0; i < n; i++) { let t = (i + g.rg(0, .9)) / n * per; const o = g.rg(a, e), kind = g.pick(tall), sc = s * g.rg(.85, 1.25);
    const [x, z] = t < w ? [x0 + t, z0 - o] : (t -= w) < d ? [x1 + o, z0 + t] : (t -= d) < w ? [x1 - t, z1 + o] : [x0 - o, z1 - (t - w)];
    if (!ok || ok(x, z)) g.plant(kind, x, z, sc); }
}

// ---------- the south: Tamil Nadu, Andhra Pradesh, Telangana, Karnataka ----------
// how the brick and plaster of the towers is finished: painted in many colours, whitewashed, washed in ochre, or left bare
const FINISH = {
  painted: () => ({ c: '#e8dcbe', c2: '#f5eedb', c3: '#dccba3', caps: ['#b9503d', '#3d8a94', '#d9a93a', '#5c8a4d', '#c97f98'] }),
  white: () => ({ c: '#eee8d8', c2: '#fbf8ee', c3: '#e3dac4', caps: ['#f2eddf', '#d2b160'] }),
  ochre: () => ({ c: '#e2c88c', c2: '#f3e8c8', c3: '#d6b372', caps: ['#b4513b', '#e2c88c', '#6f8a66'] }),
  stone: C => ({ c: lt(C, .06), c2: lt(C, .2), c3: dk(C, .05), caps: [dk(C, .14), lt(C, .1)] })
};
const AWNING = ['#c7392f', '#2f7f8c', '#e0a030', '#3f7f4b', '#7f5fb0', '#d9634a'], RED = '#b8402f';
const TXT = {
  tower: 'The gateway tower, the gopuram, is usually the tallest part of a temple of the south: a stone base that carries storeys of brick and plaster under a barrel roof with a row of finials. Its storeys are typically covered with rows of painted figures, which are not shown in this model.',
  line: 'An altar stone and a tall flagstaff, often sheathed in brass, usually stand in a line between the gateway and the shrine.',
  bull: ' In a temple of Shiva, Nandi, carved in stone, typically sits facing the sanctum.',
  hall: 'Worshippers usually gather in a pillared hall, the mandapa, before the sanctum.',
  vimana: ' The tower over the sanctum, the vimana, is typically lower than the gateway towers.',
  porch: ' At a small shrine it often takes the form of a porch.',
  shut: ' The doors of the sanctum are shown closed.',
  linga: ' In the sanctum of a temple of Shiva stands the lingam, shown here in a simple form by lamplight.',
  tank: 'Many temples of the south keep a stepped tank for bathing before worship, often with a small pavilion in the middle. Water is drawn level with the ground in this model, so the steps rise round it instead of going down.',
  pond: 'A pond or a small tank for washing before worship commonly lies beside a village temple of the south, and a big shade tree with a stone seat round it often stands near the gate.',
  small: 'A small temple of the south usually keeps the same order as a large one: an altar stone and a lamp pillar or flagstaff before the door, a pillared porch, and the sanctum under its own small tower, the vimana.',
  bands: ' The walls are often painted in upright bands of red and white.',
  jainGate: 'Jain temples of the south are often called basadis. A tall free-standing pillar, the manastambha, usually stands before the entrance.',
  jainHall: 'Jain temples of this region are typically plain outside, with a pillared hall before the sanctum. The image in the sanctum is not shown in this model: its doors are drawn closed.',
  jainPorch: 'Jain temples of this region are typically plain outside. A large one has a pillared hall before the sanctum, a small one often a porch. The image in the sanctum is not shown in this model: its doors are drawn closed.',
  jainTank: 'Water for washing before worship is usually kept close to a temple. Here it is drawn as a small stepped tank, level with the ground, so the steps rise round it.',
  jainPond: 'Water for washing before worship is usually kept close to a temple. Here it is drawn as a small round pond with a flat stone on its bank.'
};

// trees in two bands round a site (the near ones give depth, the far ones close the view), with bushes, grass and flowers between
function grove(g, r0, R, ok, n = 1) {
  const rm = r0 + (R - r0) * .5; g.trees(Math.round(20 * n), r0, rm, { ok }).trees(Math.round(30 * n), rm - 4, R + 26, { ok }).scatter(['bush', 'bush', 'grass', 'grass', 'flower'], Math.round(44 * n), Math.max(6, r0 - 3), R + 6, { ok });
}
// tall trees of the place set out one by one along a line
function treeRow(g, x0, z0, x1, z1, n, s = 1.1) {
  const tall = g.set.trees.filter(t => t !== 'bush'); if (!tall.length) return;
  for (let i = 0; i < n; i++) { const f = n > 1 ? i / (n - 1) : .5; g.plant(tall[i % tall.length], x0 + (x1 - x0) * f + g.rg(-1.2, 1.2), z0 + (z1 - z0) * f + g.rg(-1.2, 1.2), s * g.rg(.85, 1.2)); }
}
// open water behind a temple only where the real shore is at its door (about 300 m): further off, the land the engine draws shows it
const nearSea = g => g.set.coast && g.set.seaKm != null && g.set.seaKm <= .3;

// st0: the colours to build with where they are not the style's own (the Jain halls of Kerala are of granite)
function dravida(k, p, g, st0) {
  const st = st0 || g.style, s = g.size, jain = g.variant === 'jain', quiet = isQuiet(g), state = p.st || '', TN = /Tamil|Puducherry/.test(state), KA = /Karnataka/.test(state), sd = g.chance(.5) ? 1 : -1;
  const paint = jain ? 'stone' : g.pick(TN ? ['painted', 'painted', 'painted', 'ochre', 'white', 'stone'] : KA ? ['white', 'stone', 'stone', 'ochre', 'painted'] : ['white', 'white', 'ochre', 'painted', 'stone']), look = quiet ? 'stone' : paint;
  const bands = !jain && g.chance(TN ? .75 : .3), q = { b: frame(k, { quiet, stone: lt(st.stone, .1) }), st, sd, jain, quiet, shiva: isShiva(g), look, pal: { stone: st.stone, dark: NIGHT, ...FINISH[look](st.stone) }, striped: bands && !quiet, T: s < .14 ? 0 : s < .3 ? 1 : s < .6 ? 2 : 3 };
  const r = (q.T < 2 ? dravidaSmall : dravidaBig)(k, p, g, q); q.b.done(); return r;
}

// a village shrine (T 0) or a small temple with one gate (T 1)
function dravidaSmall(k, p, g, q) {
  const { b, sd, pal, striped, shiva, jain, quiet, T, st } = q, set = g.set, C = st.stone, u = T ? (g.size - .14) / .16 : g.size / .14;
  const R = T ? 64 + 6 * u : 55, W = T ? 30 + 6 * u : 19 + 3 * u, D = T ? 39 + 6 * u : 26 + 3 * u, z1 = T ? 12 : 8, z0 = z1 - D, x1 = W / 2, wh = T ? 2.5 + .5 * u : 1.5, wt = T ? .6 : .5;
  const wc = striped ? st.trim : jain || g.chance(.5) ? C : st.plaster, sand = mix(set.ground, '#cbb48c', .62), side = sd > 0 ? 'E' : 'W';
  // the shrine on its plinth: the foot of its steps lies 8.8 m (13.3 m) inside the gate
  const cw = T ? 5.2 + .6 * u : 4.4 + .5 * u, zc = z1 - (T ? 25.3 : 17.5), Hs = T ? 6.2 + 1.6 * u : 4.8 + .8 * u;
  const sh = shrine(b.at(0, zc), g, { cw, nx: T ? 4 : 2, nz: T ? 3 : 2, sx: T ? 2.7 : 3.3, sz: T ? 2.7 : 2.6, hh: T ? 3.5 : 3.1, ph: T ? .8 : .7, amb: T ? 1.6 : 1.1, n: T || u > .45 ? 2 : 1, Hs, pal, shiva, jain, crest: 1 }), zs = zc + sh.zs, top = sh.top;
  // what stands in line before it
  if (jain) manastambha(b, 0, z1 - (T ? 6.5 : 4), T ? 8.5 + 1.5 * u : 6.5, C);
  else {
    balipitha(b, 0, z1 - (T ? 4.2 : 2.3), C, T ? 1 : .8);
    if (T || g.chance(.5 + .3 * u)) flagstaff(b, 0, z1 - (T ? 7 : 4.4), T ? 8.5 + 2 * u : 6.6 + u, C); else lampPillar(b, 0, z1 - 4.4, 4.2, C);
    if (shiva) T ? nandiCanopy(b.at(0, z1 - 10.6), 1, C, pal) : nandiStone(b, 0, z1 - 6.9, .3, C);
  }
  if (!T) { if (!shiva) kolam(b, 0, zs + 1.1, .7, .125); kolam(b, 0, z1 + 1.7, .8, .125); } else { if (!shiva) kolam(b, 0, zs + 1.6, 1, .125); kolam(b, 0, z1 + 5.2, 1, .125); }
  // the water beside the temple: a stepped tank, or for half of the village shrines a round pond
  const lake = !T && g.chance(.5), tw = T ? 11 : 8, td = T ? 13 : 10, n = T ? 3 : 2, zt = T ? z1 - 16 : z1 - 13, xt = sd * (x1 + (T ? 13.6 : lake ? 14 : 11.4)), lr = 7 + 1.5 * u; let tk = null;
  if (lake) { g.lake(xt, zt, lr, { shore: 2, reeds: 9, lilies: 6 }); plat(b, xt - sd * (lr + 1.7), zt + 2.5, 2.6, 3.6, 0, .3, C); }
  else tk = tank(g, b, xt, zt, tw, td, C, { n, sh: T ? .3 : .25, rim: T ? 1.6 : 1.3, ups: T ? (sd > 0 ? 'WS' : 'ES') : '', pavilion: T && u > .4 ? .7 : 0, dome: pal.caps[0], lilies: 5 });
  // the wall of the compound and its gate: posts at a village shrine; at a small temple a gate tower, or an open porch of four pillars
  // (always at a Jain temple), through and over which the court shows
  const gt = !T ? (g.chance(.5) ? 'lamps' : 'posts') : jain || g.chance(.2) ? 'porch' : 'tower', porch = gt === 'porch', gw = !T ? 3.2 : porch ? 4.9 : 7.6 + 1.4 * u, gaps = [['S', 0, gw]]; let GH = !T ? 2.5 : 8.6 + 3.6 * u;
  if (T) gaps.push([side, zt, 3]);
  compound(b, -x1, x1, z0, z1, wh, wt, wc, { gaps, stripe: striped ? [RED, st.trim] : null, cap: striped ? RED : lt(C, .14), foot: striped ? 0 : .3 });
  if (!T) gatePosts(b.at(0, z1), gw, 2.5, striped ? st.trim : wc, { lamp: gt === 'lamps', cap: pal.caps[0] });
  else { if (porch) GH = porchGate(b.at(0, z1), gw - .7, 2.6, wh + .9, C, pal, { crest: !jain }); else gopuram(b.at(0, z1), gw, 4.4 + .4 * u, GH, u < .35 ? 1 : u < .8 ? 2 : 3, pal);
    k.light(0, 3, z1, '#ffc27a', 16, 9); gatePosts(b.at(sd * x1, zt, 1), 2.5, wh + .5, striped ? st.trim : wc, { cap: pal.caps[0] }); }
  // inside the wall
  if (T) {
    g.pave(0, (z0 + z1) / 2, W - wt, D - wt);
    for (const s of [-1, 1]) subShrine(b.at(s * (x1 - 4.4), z0 + 5), 2.6, 2.6, pal, { toran: !jain });
    shadeTree(g, b, -sd * (x1 - 5.6), z1 - 8, C, 1.3); well(b, sd * (x1 - 3.8), z1 - 5.2, C); seat(b, -sd * (x1 - 1.6), zc + 4, C, 1); seat(b, sd * (x1 - 1.6), zc - 2, C, 1);
  } else {
    g.patch(0, (z0 + z1) / 2, W - wt, D - wt, sand, 'ground').pave(0, zc + (sh.zf + sh.zb) / 2, sh.hw + 3, sh.zf - sh.zb + 3);
    well(b, sd * (x1 - 2.9), zc + 5.5, C); if (u > .4) subShrine(b.at(-sd * (x1 - 2.6), z0 + 3.2), 1.9, 2, pal, { toran: !jain });
  }
  // the way in, and what stands before the gate
  const zf = T ? z1 + 4 : z1 + 3.2;   // where the stalls begin
  g.patch(0, z1 + 9, 23, 17.4, sand, 'ground').path([[0, R - 3], [0, z1 + .4]], T ? 4 : 3.2).path([[0, z1 + .4], [0, zs + .1]], 4.4);
  for (let i = 0; i < (T ? 2 : u > .5 ? 2 : 1); i++) stall(b.at(-sd * (T ? 6.4 : 5.4), zf + 1.4 + i * 4.4, sd > 0 ? 1 : 3), g.pick(AWNING));
  shadeTree(g, b, -sd * (T ? 13.5 : 11.4), z1 + (T ? 12 : 9), C, T ? 1.6 : 1.45); seat(b, sd * 3.5, z1 + (T ? 11.6 : 10.6), C, 1);
  lampPost(b, -sd * (gw / 2 + 1.9), z1 + 2.2); porch ? lampPost(b, sd * (gw / 2 + 1.9), z1 + 2.2) : lampPost(b, sd * (T ? 5.4 : 2.7), z1 + (T ? 10 : 11.5));   // before a porch both lamps flank the gate, clear of the first view
  if (T && g.animal('elephant')) { k.scatter('elephant', [[sd * 8.5, 0, z1 + 12.5, 1, -sd * 1.57]]); k.block(sd * 8.5, z1 + 12.5, 4.6, 2.4, 0, 3); g.keep(sd * 8.5, z1 + 12.5, 3.4); }
  // the path to the water
  const E = tk ? tk.E : lr + 2, A = tk ? tk.A : lr + 2;
  if (T) g.path([[sd * (x1 + .3), zt], [xt - sd * (A + 1.5), zt]], 2.6).path([[sd * 1.8, z1 + 7.4], [xt, z1 + 7.4], [xt, zt + E + 1.5]], 2.6);
  else g.path([[sd * 1.4, z1 + 7.4], [xt - sd * 1.5, z1 + 7.4], [xt - sd * 1.5, zt + E + .3]], 2.2);
  const out = (x, z) => !(Math.abs(x) < x1 + 2.5 && z > z0 - 2.5 && z < z1 + 2) && !(Math.abs(x) < 12.5 && z >= z1 && z < z1 + 18.5);
  treeRow(g, -x1 - 3, z0 - 4.5, x1 + 3, z0 - 4.5, T ? 7 : 5); treeRow(g, -sd * (x1 + 4.5), z0 + 3, -sd * (x1 + 4.5), z1 - 4, T ? 4 : 3);
  grove(g, T ? 22 : 15, R, out, T ? 1.1 : .9); g.birds(4);
  if (['hills', 'mountain'].includes(set.biome)) g.rocks(6, 30, R + 10);
  if (nearSea(g)) g.sea(z0 - 17);
  // the four stops. Before a porch the visitor starts further back and beside the way, where the court shows over the wall
  const gateTop = T ? GH * .5 : top * .46, sx4 = lake ? xt + sd * (lr + 2.6) : xt + sd * (tk.A - .65), sz4 = lake ? zt + 1 : zt + tk.E - .65;
  const start = !T ? g.at(0, z1 + 6.8, 0, zc, gateTop) : !porch ? g.at(0, z1 + GH * 1.35 + 4, 0, z1, gateTop) : g.animal('elephant') ? g.at(0, z1 + 17, 0, z1 - 6.5, top * .5) : g.at(sd * 9, z1 + 16, 0, zc, top * .5);
  return { R, ground: set.ground, label: jain ? 'Jain temple' : 'South Indian temple', ...(quiet ? { people: 3 } : {}),
    ...g.stops([T ? g.at(0, z1 + GH * .95 + 3, 0, z1, gateTop) : g.at(sd * 6.6, z1 + 5.6, -sd * .8, zc + 2, top * .42), g.at(-sd * (T ? 6.5 : 4.6), z1 - (T ? 3.4 : 2.2), sd * .6, zc, top * .46), g.at(0, zc + sh.zr + Math.min(sh.hd + .55, 6.2), 0, zc + sh.zd, sh.y + 1.55), g.at(sx4, sz4, 0, zc, top * .5)], start),
    see: g.tell([T ? (gt === 'tower' ? 'The gateway tower' : 'The gateway') : 'Before the shrine',
      jain ? ['The courtyard', TXT.jainGate] : T ? ['The courtyard', (gt === 'tower' ? TXT.tower + ' ' : '') + TXT.line + (shiva ? TXT.bull : '')] : ['The courtyard', TXT.small + (striped ? TXT.bands : '')],
      jain ? (T ? ['The pillared hall', TXT.jainHall] : ['The porch', TXT.jainPorch]) : [T ? 'The pillared hall' : 'The porch', TXT.hall + (T ? (gt === 'tower' ? TXT.vimana : '') : TXT.porch) + (shiva ? TXT.linga : TXT.shut)],
      [lake ? 'The pond' : 'The tank', jain ? (lake ? TXT.jainPond : TXT.jainTank) : lake ? TXT.pond : TXT.tank]]) };
}

// a temple in one walled enclosure with a tall gateway tower (T 2), or a great temple of two enclosures (T 3)
function dravidaBig(k, p, g, q) {
  const { b, sd, pal, striped, shiva, jain, quiet, T, st } = q, set = g.set, C = st.stone, big = T === 3, u = big ? (g.size - .6) / .4 : (g.size - .3) / .3;
  const R = big ? 110 + 6 * u : 84 + 6 * u, W = big ? 50 + 6 * u : 46 + 6 * u, D = big ? 61 + 6 * u : 56 + 6 * u, z1 = big ? 10 : 24, z0 = z1 - D, x1 = W / 2, wh = big ? 4 : 3.6 + .5 * u, wt = .8;
  const OW = 90 + 10 * u, OD = 108 + 8 * u, oz1 = z1 + 32 + 2 * u, oz0 = oz1 - OD, ox1 = OW / 2, zg = big ? oz1 : z1;   // the outer enclosure of a great temple; zg: the outermost gate
  const band = striped ? [RED, st.trim] : null, wc = striped ? st.trim : C, wo = { stripe: band, cap: striped ? RED : lt(C, .14), foot: striped ? 0 : .4 }, side = sd > 0 ? 'E' : 'W';
  // the gateway towers; a Jain temple has open porches of four pillars instead, through and over which its court shows
  const GH = big ? 26 + 8 * u : 17 + 6 * u, gw = jain ? 6.3 : big ? 16 + 3 * u : 12 + 2.5 * u, gd = jain ? 6 : big ? 10 + 1.5 * u : 7.4 + 1.2 * u, gn = big ? 7 + Math.round(2 * u) : 3 + Math.round(2 * u), iw = jain ? 5.7 : 10.5 + u; let GT = GH;
  if (jain) { GT = porchGate(b.at(0, zg), gw - .7, 3.4, (big ? 5 : wh) + 1.3, C, pal, { r: .32 }); if (big) porchGate(b.at(0, z1), iw - .7, 3, wh + 1.1, C, pal, { r: .28 }); }
  else { gopuram(b.at(0, zg), gw, gd, GT, gn, pal); if (big) gopuram(b.at(0, z1), iw, 6.6, 15 + 3 * u, 3 + (u > .5 ? 1 : 0), pal); }
  k.light(0, 4, zg, '#ffc27a', 22, 14);
  // the shrine: the foot of its steps lies 15.6 m inside the inner face (zi) of the gate tower
  const cw = big ? 7.6 + .8 * u : 6.6 + .8 * u, nz = big ? 6 : 4 + Math.round(u), ph = big ? 1.2 : 1, run = Math.max(1, Math.round(ph / .19)) * .32, zi = z1 - (big ? 3.3 : gd / 2), zc = zi - 15.6 - (cw / 2 + 1.3 + (nz - 1) * 3 + 1.2 + .11 + run);
  const sh = shrine(b.at(0, zc), g, { cw, nx: 6, nz, sx: 3, sz: 3, hh: big ? 4.8 : 4.2, ph, amb: 2.4, n: big || u > .5 ? 3 : 2, Hs: big ? 9 + 3 * u : 6.5 + 2.5 * u, pal, shiva, jain, side: 1, pave: st.pave, gold: big && u > .6 && !jain && g.chance(.5), dw: 1.8, dh: 3, pr: .26, sw: 5 }), zs = zc + sh.zs, top = sh.top;
  if (jain) manastambha(b, 0, zi - 6.6, 10 + 2 * u, C);
  else { balipitha(b, 0, zi - 3.2, C, 1.3); flagstaff(b, 0, zi - 6.6, big ? 13 + 3 * u : 11 + 2 * u, C); if (shiva) nandiCanopy(b.at(0, zi - 11.2), 1.2, C, pal); else lampPillar(b, 0, zi - 11, 5, C); }
  if (!shiva) kolam(b, 0, zs + 1.7, 1.2, .125); kolam(b, 0, zg + gd / 2 + 2.6, 1.3, .125);
  // the covered walks along the inside of the wall
  const cl = 3.8, zm = big ? (z0 + z1) / 2 : (z0 + z1 - 15) / 2, half = big ? D / 2 - 1.2 : (D - 15) / 2 - .6;
  cloister(b.at(0, z0 + wt / 2), -x1 + 4.6, x1 - 4.6, cl, 3.4, C);
  cloister(b.at(x1 - wt / 2, zm, 3), -half, half, cl, 3.4, C); cloister(b.at(-x1 + wt / 2, zm, 1), -half, half, cl, 3.4, C);
  if (big) for (const s of [-1, 1]) cloister(b.at(0, z1 - wt / 2, 2), s > 0 ? iw / 2 + 1.6 : -x1 + 4.6, s > 0 ? x1 - 4.6 : -iw / 2 - 1.6, cl, 3.4, C);
  // lesser shrines: at the back, and beside the main shrine a second one with its own porch
  for (const s of big ? [-1, 0, 1] : [-1, 1]) subShrine(b.at(s * (x1 - 10), z0 + 9.5), 3, 3, pal, { toran: !jain });
  const xs = -sd * (sh.hw / 2 + (x1 - cl - sh.hw / 2) / 2 + .4);
  if (!jain) shrine(b.at(xs, zc - 2), g, { cw: 4, nx: 2, nz: 2, sx: 3.2, sz: 2.6, hh: 3, ph: .6, amb: 1.1, n: 1, Hs: 4.2, pal, crest: 1 });
  shadeTree(g, b, sd * (x1 - 9.5), zc - 1, C, 1.5); well(b, sd * (x1 - 8.5), z1 - 7.5, C);
  for (const s of [-1, 1]) { if (!big) seat(b, s * 10.5, z1 - 1.4, C); lampPost(b, s * 5.2, zi - 8.8); }
  g.pave(0, (z0 + z1) / 2, W - wt, D - wt);
  // the tank with its pavilion: beside the temple, or inside the outer wall of a great one
  const tw = big ? 17 + 3 * u : 14 + 4 * u, td = big ? tw : 18 + 4 * u, xt = sd * (big ? ox1 - 25.5 : x1 + 4.6 + tw / 2 + 2.8), zt = big ? z1 + 16.5 : z1 - 14, hx = -sd * (ox1 - 25.5);
  const tk = tank(g, b, xt, zt, tw, td, C, { n: 3, rim: big ? 2 : 1.8, ups: sd > 0 ? 'WS' : 'ES', pavilion: big ? 1.3 : 1 + .3 * u, dome: pal.caps[0], lilies: 7 });
  const gaps = [['S', 0, big ? iw : gw]]; if (!big) gaps.push([side, zt, 3]);
  compound(b, -x1, x1, z0, z1, wh, wt, wc, { ...wo, gaps });
  if (big) {
    const sg = u > .35 && !jain, sgz = z1 - 14, og = [['S', 0, gw]]; if (sg) og.push(['E', sgz, 11], ['W', sgz, 11]);
    compound(b, -ox1, ox1, oz0, oz1, 5, 1, wc, { ...wo, gaps: og });
    if (sg) for (const s of [-1, 1]) gopuram(b.at(s * ox1, sgz, 1), 11, 7, GH * .6, 4, pal, { closed: 1 });
    // the hall of many pillars across the court from the tank
    const hy = plat(b, hx, zt, 19, 22, 0, .45, C, { pave: st.pave }); hall(b, hx, zt, 6, 7, 3.1, 3.1, hy, 4.2, .24, C, { lite: 1, ov: 1.3, parc: pal.c });
    g.pave(0, (z1 + oz1) / 2, OW - 1, oz1 - z1 - .9);
    for (const s of [-1, 1]) { lampPost(b, s * 5, oz1 - 6); lampPost(b, s * 5, z1 + 6.5); seat(b, s * 6.4, z1 + 12, C, 1); }
    // gardens between the two walls, at the sides and behind
    const xm = (x1 + ox1) / 2, zb = (z0 + oz0) / 2;
    for (const s of [-1, 1]) { treeRow(g, s * (xm - 4.5), z0 + 2, s * (xm - 4.5), z1 - 20, 6, 1.2); treeRow(g, s * (xm + 4.5), z0 - 4, s * (xm + 4.5), z1 - 26, 5, 1.2); }
    treeRow(g, -ox1 + 8, zb, ox1 - 8, zb, 9, 1.2);
    const garden = (x, z) => Math.abs(x) < ox1 - 2.5 && z > oz0 + 2.5 && z < z1 - 3 && !(Math.abs(x) < x1 + 2.5 && z > z0 - 2.5);
    g.scatter(['bush', 'flower', 'grass', 'bush'], 70, 20, 80, { z: (z0 + oz0) / 2 + 20, ok: garden });
  } else {
    gatePosts(b.at(sd * x1, zt, 1), 2.5, wh + .5, wc, { cap: pal.caps[0] });
    g.path([[sd * (x1 + .4), zt], [xt - sd * (tk.A + 1.6), zt]], 3).path([[sd * 2.4, z1 + 6.5], [xt, z1 + 6.5], [xt, zt + tk.E + 1.6]], 3);
  }
  // the way in: stalls, lamps and a big tree before the gate
  const sand = mix(set.ground, '#cbb48c', .62), ns = big ? 4 : u > .5 ? 3 : 2;
  g.patch(0, zg + 15, 30, 29, sand, 'ground').path([[0, R - 3], [0, zs + .1]], 5);
  // (before a Jain temple of one enclosure the stalls stand on one side only: the first view is from the other side)
  for (const s of [-1, 1]) { for (let i = 0; i < ns; i++) if (!jain || big || s === -sd) stall(b.at(s * 6.6, zg + 11.5 + i * 4.6, s > 0 ? 3 : 1), g.pick(AWNING)); lampPost(b, s * (gw / 2 + 2.2), zg + gd / 2 + 1.6); lampPost(b, s * 3.6, zg + 12 + ns * 4.6); }
  shadeTree(g, b, -sd * 15.5, zg + 9.5, C, 1.7); seat(b, -sd * 11.6, zg + 5.4, C); seat(b, sd * 9, zg + 3.6, C);
  if (g.animal('elephant')) { k.scatter('elephant', [[sd * 12.5, 0, zg + 16, 1, -sd * 1.57]]); k.block(sd * 12.5, zg + 16, 4.6, 2.4, 0, 3); g.keep(sd * 12.5, zg + 16, 3.4); }
  const ex = big ? ox1 : x1, ez0 = big ? oz0 : z0, out = (x, z) => !(Math.abs(x) < ex + 3 && z > ez0 - 3 && z < zg + 2) && !(Math.abs(x) < 16.5 && z >= zg && z < zg + 30);
  if (!big) { treeRow(g, -x1 - 4, z0 - 5, x1 + 4, z0 - 5, 8, 1.2); treeRow(g, -sd * (x1 + 5), z0 + 4, -sd * (x1 + 5), z1 - 5, 6, 1.2); }
  grove(g, big ? 58 : 36, R, out, big ? 1.3 : 1.5); g.birds(6);
  if (['hills', 'mountain'].includes(set.biome)) g.rocks(7, big ? 70 : 50, R + 12);
  if (nearSea(g)) g.sea(ez0 - 18);
  // the four stops: the gateway, then (great temple) the tank court, the flagstaff court and the hall; or the court, the hall and the tank
  const s1 = g.at(0, zg + GT * 1.05 + 4, 0, zg, GT * .48), court = g.at(-sd * 3.4, zi - 2.3, sd * .8, zc, top * .46), inHall = g.at(0, zc + sh.zr + Math.min(sh.hd + .55, 6.2), 0, zc + sh.zd, sh.y + 1.7);
  const rim = big ? g.at(xt - sd * (tk.A - .8), zt + tk.E - .8, xt + sd * 3, zt - 5, 2) : g.at(xt + sd * (tk.A - .8), zt + tk.E - .8, 0, zc, top * .5);
  const line = jain ? TXT.jainGate : TXT.line + (shiva ? TXT.bull : ''), hallT = jain ? TXT.jainHall : TXT.hall + TXT.vimana + (shiva ? TXT.linga : TXT.shut), tankT = jain ? TXT.jainTank : TXT.tank;
  // before the porch of a Jain temple of one enclosure the visitor starts beside the way in, where the tall pillar and the tower of
  // the shrine show over the wall next to the gate (seen along the way they would hide behind it)
  return { R, ground: set.ground, label: jain ? 'Jain temple' : 'South Indian temple', ...(quiet ? { people: 4 } : {}),
    ...g.stops(big ? [s1, rim, court, inHall] : [s1, court, inHall, rim], jain ? (big ? g.at(0, Math.min(R - 9, zg + 28), 0, zi - 6.6, 5.5) : g.at(sd * 17, zg + 20, 0, zi - 6.6, 5.5)) : g.at(0, Math.min(R - 9, zg + GT * 1.5 + 5), 0, zg, GT * .48)),
    see: g.tell(big ? [jain ? 'The gateway' : 'The great gateway', ['The tank court', (jain ? '' : TXT.tower + ' ') + 'Great temples of the south typically grew outwards, one walled court round another, and the outer court often holds the tank and a hall of many pillars.'], ['The inner court', line], ['The pillared hall', hallT]]
      : [jain ? 'The gateway' : 'The gateway tower', ['The courtyard', (jain ? '' : TXT.tower + ' ') + line], ['The pillared hall', hallT], ['The tank', tankT]]) };
}

// ---------- Kerala ----------
const GRANITE = '#99948a', COPPER = '#6d9683', BAND = '#b0583a';
const KTX = {
  court: 'A temple of Kerala is typically low and wide rather than tall, under steep roofs of tile or copper sheet that throw off the monsoon rain. Before its entrance there usually stand a tall flagstaff sheathed in metal and a brass lamp tower of many tiers, and the outer wall of the cloister often carries rows of small oil lamps on a wooden frame.',
  inner: 'The shrine, the sreekovil, is usually round or square and stands free in an open court inside a cloister called the nalambalam. Its doors are drawn closed in this model.',
  mandapa: ' A small open pavilion typically stands before its steps.',
  bull: ' In a temple of Shiva, Nandi, carved in stone, typically sits facing the shrine.',
  small: 'A small temple of Kerala usually keeps the same low forms as a large one: a shrine under a steep roof of tile or copper sheet on a stone base, a lamp of stone or brass and an altar stone before it, and a low wall round the compound, often of laterite.',
  shrine: 'The shrine, the sreekovil, is usually square or round, often with a porch under its own little gable. Its doors are drawn closed in this model.',
  shrine0: 'The shrine, the sreekovil, is usually square or round, and at a small temple a few stone steps often lead straight up to its door. Its doors are drawn closed in this model.',
  pond: 'A bathing pond with stone steps usually lies beside a temple in Kerala, often with a small tiled shed on its bank. Water is drawn level with the ground in this model, so the steps rise round it instead of going down.',
  pond0: 'A bathing pond usually lies beside a temple in Kerala, often with stone steps down to the water and a small tiled shed on its bank.',
  grove: ' A clump of old trees is often left standing beside such a temple as a sacred grove.'
};

// The shrine of a Kerala temple in its own frame, door towards +z: a round or square cell (half-width r) on a stone base under a
// steep roof. o: { round, r, base, hw, stone, wall, roof, wood, tiers, porch }. Returns { top, zs: foot of the steps, base }.
function sreekovil(b, o) {
  const { r, base, hw, stone, wall, roof, wood } = o, MURAL = b.o.quiet ? dk(wall, .08) : BAND, round = !!o.round, S = b.S, W = b.W, n = 16, yt = base + hw, ov = .85, m = 1.05, re = r + ov, ye = yt - ov * m, ld = o.porch ? 2.7 : 1.1, lw = o.porch ? 3.3 : 2.6;
  if (round) { lathe(W, 0, 0, 0, [[r + .5, 0], [r + .5, base * .45], [r + .3, base * .45], [r + .3, base], [0, base]], n, stone); lathe(S, 0, 0, 0, [[r, base, wall], [r, base + hw * .56, MURAL], [r, base + hw * .68, wall], [r, yt - .24, wood], [r, yt]], n, wall); }
  else { W.box(0, 0, 0, 2 * r + 1, base * .45, 2 * r + 1, stone).box(0, 0, 0, 2 * r + .6, base, 2 * r + .6, stone); S.box(0, base, 0, 2 * r, hw, 2 * r, wall).box(0, base + hw * .56, 0, 2 * r + .04, hw * .12, 2 * r + .04, MURAL).box(0, yt - .24, 0, 2 * r + .1, .24, 2 * r + .1, wood); }
  b.block(0, 0, 2 * r + .6, 2 * r + .6, 0, yt);
  // the landing before the door, the steps up to it and their stone sides
  W.box(0, 0, r + ld / 2, lw, base, ld, stone); b.floor(0, r + ld / 2, lw, ld, base); door(b, 0, base, r, 1.25, 2.05, { studs: 1, frame: '#b9b2a2' });
  const run = stair(b, 0, r + ld, o.porch ? 2.3 : 1.9, 0, base, lt(stone, .06), { cheeks: stone });
  for (const s of [-1, 1]) standLamp(b, s * (lw / 2 - .32), base, r + (o.porch ? .5 : .62), 1.15);
  if (o.porch) { for (const s of [-1, 1]) pillar(b, s * (lw / 2 - .22), base, r + ld - .25, 2.2, .12, wood, 1); S.box(0, base + 2.2, r + ld - .25, lw, .16, .2, wood); gable(b, 0, base + 2.36, r + ld / 2 - .2, lw, ld + .4, 1.1, roof, { lz: true, ov: .45, wall: wood }); }
  // the roof: a cone over a round shrine, a pyramid over a square one, sometimes in two tiers
  let top;
  if (!o.tiers || o.tiers < 2) {
    if (round) { const H = re * m; lathe(b.D, 0, ye, 0, [[re, 0, roof], [re * .68, H * .32, dk(roof, .1)], [re * .38, H * .62, roof], [.16, H * .84, dk(roof, .1)], [.1, H * .9]], n, roof); top = ye + H * .9; }
    else top = kroof(b, 0, yt, 0, 2 * r, 2 * r, r * m, roof, { ov, n: 4 });
  } else {
    const r2 = r * .56, h1 = (re - r2) * m, dh = 1.25, ov2 = .7, re2 = r2 + ov2, H2 = re2 * m, y2 = ye + h1 + dh - ov2 * m;
    if (round) { lathe(b.D, 0, ye, 0, [[re, 0, roof], [(re + r2) / 2, h1 / 2, dk(roof, .1)], [r2, h1]], n, roof); lathe(S, 0, ye + h1 - .3, 0, [[r2, 0, wall], [r2, dh + .3]], n, wall); lathe(b.D, 0, y2, 0, [[re2, 0, roof], [re2 * .55, H2 * .45, dk(roof, .1)], [.12, H2 * .9]], n, roof); }
    else { kroof(b, 0, yt, 0, 2 * r, 2 * r, r * m, roof, { ov, n: 4 }); S.box(0, ye + h1 - .3, 0, 2 * r2, dh + .3, 2 * r2, wall); kroof(b, 0, ye + h1 + dh, 0, 2 * r2, 2 * r2, r2 * m, roof, { ov: ov2, n: 3 }); }
    top = (round ? y2 + H2 * .9 : ye + h1 + dh + r2 * m);
  }
  return { top: kalasha(b, 0, top - .08, 0, Math.max(.6, r * .3)), zs: r + ld + .0 + run, base };
}
// a small closed shrine of Kerala in its own frame, door towards +z: a square cell under a pyramid of tiles
function kshrine(b, w, h, wall, roof, stone) {
  const a = w / 2; b.W.box(0, 0, 0, w + .5, .4, w + .5, stone).box(0, .4, 0, w, h, w, wall); b.block(0, 0, w + .5, w + .5, 0, h + .4);
  door(b, 0, .4, a, Math.min(.95, w * .42), Math.min(1.7, h * .78), { frame: '#b9b2a2' }); kalasha(b, 0, kroof(b, 0, h + .4, 0, w, w, a * 1.05 + .2, roof, { ov: .55, n: 2 }) - .05, 0, .45);
}
// the open pavilion before the shrine: four timber posts on a low stone floor under a pyramid of tiles
function kmandapam(b, w, h, stone, roof, wood) {
  const y = plat(b, 0, 0, w, w, 0, .45, stone), a = w / 2 - .32; for (const sx of [-1, 1]) for (const sz of [-1, 1]) pillar(b, sx * a, y, sz * a, h, .15, wood, 1);
  b.S.box(0, y + h, 0, w - .2, .2, w - .2, wood); kalasha(b, 0, kroof(b, 0, y + h + .2, 0, w - .2, w - .2, w * .46, roof, { ov: .7, n: 3 }) - .05, 0, .55); return y;
}
// the rows of small brass lamps on a timber frame along the outside of a cloister wall: the wall runs along x at z = 0 and faces +z
function lampWall(b, x0, x1, hw, wood, lit) {
  const n = Math.max(1, Math.round((x1 - x0) / 2.3)), xm = (x0 + x1) / 2;
  for (let i = 0; i <= n; i++) b.S.box(x0 + i * (x1 - x0) / n, .45, .42, .09, hw - 1.05, .09, wood);
  for (let j = 0; j < 5; j++) { const yy = .8 + j * .36; b.S.box(xm, yy, .42, x1 - x0, .06, .1, wood);
    if (lit && !b.o.quiet) for (let u = x0 + .3; u < x1 - .2; u += .46) { b.G.quad([u - .07, yy + .06, .48], [u + .07, yy + .06, .48], [u + .07, yy + .11, .48], [u - .07, yy + .11, .48], BRASS); b.F.quad([u - .035, yy + .12, .48], [u + .035, yy + .12, .48], [u, yy + .25, .48], [u, yy + .25, .48], FLAME); } }
}
// The cloister of a Kerala temple in its own frame (its middle is the origin, its doorway looks towards +z): four wings under one
// tiled roof round an open court, with the lamp frame on the outside. o: { W, D, dp, dpf: depth of the side and front wings, hw,
// wall, roof, stone, wood, ent, porch }
function nalambalam(b, o) {
  const { W: WW, D, dp, dpf, hw, wall, roof, stone, wood } = o, A = WW / 2, E = D / 2, t = .45, ent = o.ent || 2.8, S = b.S, Wm = b.W, fy = .35, m = .8, hh = hw - .25;
  const seg = (x, z, w, d) => { Wm.box(x, 0, z, w, hh, d, wall).box(x, 0, z, w + (w > d ? 0 : .16), .4, d + (w > d ? .16 : 0), stone); b.block(x, z, w + (w > d ? 0 : .8), d + (w > d ? .8 : 0), 0, hw); };
  for (const s of [-1, 1]) { seg(s * (A + ent / 2) / 2, E - t / 2, A - ent / 2, t); seg(s * (A - t / 2), 0, t, D - 2 * t); S.box(s * (ent / 2 - .08), 0, E - t / 2, .16, 2.4, t + .1, wood); }
  seg(0, -E + t / 2, WW, t); Wm.box(0, 2.4, E - t / 2, ent, hh - 2.4, t, wall); S.box(0, 2.3, E - t / 2, ent, .16, t + .12, wood);
  // the floors of the wings, a step above the court, and the posts along their inner edges
  for (const s of [-1, 1]) { plat(b, s * (A - (dp + t) / 2), 0, dp - t, D - 2 * t, 0, fy, stone); plat(b, s * ((A - dp) + ent / 2 + .3) / 2, E - (dpf + t) / 2, (A - dp) - ent / 2 - .3, dpf - t, 0, fy, stone); }
  plat(b, 0, -E + (dp + t) / 2, 2 * (A - dp), dp - t, 0, fy, stone);
  const zi0 = -E + dp, zi1 = E - dpf, xi = A - dp, post = (x, z) => pillar(b, x, fy, z, hh - fy, .12, wood, 1), nz = Math.max(2, Math.round((zi1 - zi0) / 2.7)), nxp = Math.max(2, Math.round(2 * xi / 2.7));
  for (let i = 0; i <= nz; i++) for (const s of [-1, 1]) post(s * (xi + .3), zi0 - .3 + i * (zi1 - zi0 + .6) / nz);
  for (let i = 1; i < nxp; i++) { const x = -xi + i * 2 * xi / nxp; post(x, zi0 - .3); if (Math.abs(x) > ent / 2 + .6) post(x, zi1 + .3); }
  for (const s of [-1, 1]) S.box(s * (xi + .3), hh, (zi0 + zi1) / 2, .2, .25, zi1 - zi0 + .8, wood); S.box(0, hh, zi0 - .3, 2 * xi + .8, .25, .2, wood).box(0, hh, zi1 + .3, 2 * xi + .8, .25, .2, wood);
  // one roof over all four wings: an outer and an inner slope on every side
  const ov = .9, oi = .55, y0 = hw - ov * m, yi = hw - oi * m, tr = hw + dp / 2 * m, rx = A - dp / 2, zb = -(E - dp / 2), zf = E - dpf / 2, ae = A + ov, ee = E + ov, xe = xi - oi, zeb = zi0 + oi, zef = zi1 - oi, B = b.D;
  tileFace(B, [-ae, y0, ee], [ae, y0, ee], [-rx, tr, zf], [rx, tr, zf], roof); tileFace(B, [ae, y0, -ee], [-ae, y0, -ee], [rx, tr, zb], [-rx, tr, zb], roof);
  tileFace(B, [ae, y0, ee], [ae, y0, -ee], [rx, tr, zf], [rx, tr, zb], roof); tileFace(B, [-ae, y0, -ee], [-ae, y0, ee], [-rx, tr, zb], [-rx, tr, zf], roof);
  tileFace(B, [xe, yi, zef], [-xe, yi, zef], [rx, tr, zf], [-rx, tr, zf], roof); tileFace(B, [-xe, yi, zeb], [xe, yi, zeb], [-rx, tr, zb], [rx, tr, zb], roof);
  tileFace(B, [xe, yi, zeb], [xe, yi, zef], [rx, tr, zb], [rx, tr, zf], roof); tileFace(B, [-xe, yi, zef], [-xe, yi, zeb], [-rx, tr, zf], [-rx, tr, zb], roof);
  const rc = dk(roof, .24); S.box(0, tr - .07, zf, 2 * rx + .3, .2, .3, rc).box(0, tr - .07, zb, 2 * rx + .3, .2, .3, rc); for (const s of [-1, 1]) S.box(s * rx, tr - .07, (zf + zb) / 2, .3, .2, zf - zb + .3, rc);
  // the lamps: lit along the front and the sides
  for (const s of [-1, 1]) lampWall(b.at(0, E), s > 0 ? ent / 2 + .5 : -A + .2, s > 0 ? A - .2 : -ent / 2 - .5, hw, wood, 1);
  lampWall(b.at(A, 0, 1), -E + .2, E - .2, hw, wood, 1); lampWall(b.at(-A, 0, 3), -E + .2, E - .2, hw, wood, 1); lampWall(b.at(0, -E, 2), -A + .2, A - .2, hw, wood, 0);
  // the porch before the doorway, its gable towards the visitor
  if (o.porch) { for (const s of [-1, 1]) for (const z of [E + .9, E + 3.5]) pillar(b, s * 2.2, 0, z, hh, .14, wood, 1); for (const s of [-1, 1]) S.box(s * 2.2, hh, E + 2, .2, .25, 3.6, wood); S.box(0, hh, E + 3.5, 4.6, .25, .2, wood); gable(b, 0, hw + .05, E + 1.9, 4.9, 3.9, 1.55, roof, { lz: true, ov: .55, wall: wood }); }
  return { xi, zi0, zi1 };
}
// The small gate of a Kerala compound in its own frame (the way through runs along z): four timber posts on stone feet carry a tiled
// roof over the way, hipped, or with o.front a gable whose timber end looks to the front. Returns its height.
function gateRoof(b, ow, h, o) {
  const { roof, wood, stone } = o, dz = 1.8, S = b.S, w = ow + .8, x = ow / 2 + .3;
  for (const s of [-1, 1]) for (const f of [-1, 1]) { b.W.box(s * x, 0, f * dz / 2, .56, .5, .56, stone); S.box(s * x, .5, f * dz / 2, .3, h - .5, .3, wood); b.block(s * x, f * dz / 2, .56, .56, 0, h); }
  for (const f of [-1, 1]) S.box(0, h, f * dz / 2, w + .3, .2, .22, wood); for (const s of [-1, 1]) S.box(s * x, h, 0, .22, .2, dz + .5, wood);
  return o.front ? gable(b, 0, h + .2, 0, w, dz + .5, w * .3, roof, { lz: true, ov: .55, wall: wood, n: 3 }) : kroof(b, 0, h + .2, 0, w, dz + .5, (dz + .5) * .5, roof, { ov: .6, n: 3 });
}
// The gatehouse of a Kerala temple in its own frame (the way through runs along z): two rooms either side of the passage under a
// tiled roof, hipped with a small gable at each end of the ridge; with o.front the roof is plain and a porch stands before the
// passage, the timber end of its gable towards the visitor; with o.upper a second storey of timber stands on the rooms under the
// main roof. Returns its height.
function padippura(b, w, d, h, o) {
  const ow = o.ow || 3, pw = (w - ow) / 2, { wall, roof, wood, stone } = o, S = b.S;
  for (const s of [-1, 1]) { const cx = s * (ow + pw) / 2; b.W.box(cx, 0, 0, pw, h, d, wall).box(cx, 0, 0, pw + .2, .45, d + .2, stone); b.block(cx, 0, pw, d, 0, h); S.box(s * (ow / 2 - .06), 0, -d * .12, .12, h - .55, d * .5, wood);
    for (const f of [-1, 1]) S.box(cx, 1.15, f * (d / 2 + .03), Math.min(1.1, pw * .5), 1.05, .06, lt(wood, .14)).box(cx, 1.15, f * (d / 2 + .05), .07, 1.05, .04, dk(wood, .2)).box(cx, 1.05, f * (d / 2 + .05), Math.min(1.3, pw * .6), .1, .1, wood); }
  S.box(0, h - .55, 0, ow, .55, d * .8, wood);
  if (o.front) { const pz = d / 2 + 1.75, px = ow / 2 + .5; for (const s of [-1, 1]) { pillar(b, s * px, 0, pz, h - .3, .13, wood, 1); S.box(s * px, h - .3, d / 2 + .9, .2, .25, 1.9, wood); } S.box(0, h - .3, pz, 2 * px + .5, .25, .2, wood);
    gable(b, 0, h - .05, d / 4 + 1.25, 2 * px + .5, d / 2 + 1.5, 1.35, roof, { lz: true, ov: .5, wall: wood, n: 3 }); return kroof(b, 0, h, 0, w, d, Math.min(w, d) / 2 * .85, roof, { ov: .8, n: 3 }); }
  if (!o.upper) return kroof(b, 0, h, 0, w, d, Math.min(w, d) / 2 * .85, roof, { ov: .8, n: 3, gablet: 1, wood });
  const uw = w - 2.2, ud = d - 1.3, y = h + .3; kroof(b, 0, h, 0, w, d, 1, roof, { ov: .8, n: 2 }); S.box(0, y, 0, uw, o.upper, ud, wood);
  for (const f of [-1, 1]) for (let i = 0, n = Math.round(uw / .9); i < n; i++) S.box(-uw / 2 + (i + .5) * uw / n, y + .7, f * (ud / 2 + .02), uw / n * .5, o.upper - 1, .04, lt(wood, .3));
  return kroof(b, 0, y + o.upper, 0, uw, ud, ud / 2 * .95, roof, { ov: 1, n: 3, gablet: 1, wood });
}
// the flagstaff of a Kerala temple: a tall mast sheathed in metal on a stone foot, ringed and capped
function kodimaram(b, x, z, h, stone) {
  if (b.o.quiet) return lampPillar(b, x, z, 4.6, stone);
  b.W.box(x, 0, z, 1.6, .45, 1.6, stone); b.S.box(x, .45, z, 1.25, .3, 1.25, lt(stone, .1)); b.block(x, z, 1.6, 1.6, 0, 3);
  const P = [[.5, .75], [.56, .95], [.4, 1.25], [.22, 1.4]]; for (let y = 2.2; y < h - 1.4; y += 1.1) P.push([.17 - .07 * y / h, y], [.24 - .07 * y / h, y + .04], [.24 - .07 * y / h, y + .12], [.17 - .07 * y / h, y + .16]);
  P.push([.1, h - 1.1], [.3, h - 1], [.3, h - .88], [.08, h - .8]); lathe(b.G, x, 0, z, P, 10, GOLD); kalasha(b, x, h - .82, z, .7);
}
// a bathing shed of tile on four posts, on the walk round a pond; lz: its long side runs along z
function pondShed(b, x, z, y, c, roof, lz) {
  const w = lz ? 1.3 : 4.2, d = lz ? 4.2 : 1.3; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.S.box(x + sx * w / 2, y, z + sz * d / 2, .14, 2.2, .14, c); b.block(x + sx * w / 2, z + sz * d / 2, .14, .14, y, y + 2.2); }
  b.S.box(x, y + 2.2, z, w + .2, .12, d + .2, c); kroof(b, x, y + 2.32, z, w + .2, d + .2, .8, roof, { ov: .45, n: 2 });
}

function kerala(k, p, g) {
  if (g.variant === 'jain') return dravida(k, p, g, { ...g.style, stone: '#a39d90', trim: '#efe6d2', plaster: '#efe6d2', pave: '#b5ad9d' });   // the few Jain temples here are drawn as plain halls of granite
  const st = g.style, sd = g.chance(.5) ? 1 : -1, quiet = isQuiet(g), b = frame(k, { quiet, stone: GRANITE }), bare = g.chance(.55);
  const q = { b, sd, quiet, shiva: isShiva(g), wallC: bare || quiet ? st.stone : st.plaster, plaster: quiet ? lt(st.stone, .1) : st.plaster, roofC: st.roof, wood: st.trim };
  const r = (g.size < .15 ? keralaSmall : keralaRing)(k, p, g, q); b.done(); return r;
}

// a small temple: one shrine in a walled yard. What varies from one to the next: the plan of the shrine and whether it has a porch,
// its roof of tile or copper, the lamp before it (a stone lamp tower, a small one of brass, a plain stone lamp pillar), the gate (two
// posts, or a small tiled roof on four posts), the water beside it, and where the visitor first stands.
function keralaSmall(k, p, g, q) {
  const { b, sd, shiva, quiet, wallC, plaster, roofC, wood } = q, st = g.style, set = g.set, C = st.stone, u = g.size / .15, R = 55, W = 20 + 3 * u, D = 24 + 3 * u, z1 = 8, z0 = z1 - D, x1 = W / 2, sand = mix(set.ground, '#c9ae86', .6);
  const round = g.chance(.4), porch = g.chance(round ? .35 : .65), copper = g.chance(.18) && !quiet, lamp = quiet ? 'pillar' : g.pick(['tower', 'tower', 'brass', 'pillar']), gate = g.pick(['posts', 'lamps', 'roof', 'front']), roofed = gate === 'roof' || gate === 'front';
  const r = 2.4 + .3 * u, zc = z1 - 8.6 - (r + (porch ? 3.98 : 2.38)), sk = sreekovil(b.at(0, zc), { round, r, base: .7, hw: 2.9, stone: GRANITE, wall: plaster, roof: copper ? COPPER : roofC, wood, porch }), zs = zc + sk.zs, top = sk.top;
  k.light(0, 2.6, zc + r + (porch ? 1.6 : 1), '#ffb868', 18, 9);
  if (lamp === 'tower') lampTower(b, 0, z1 - 2.5, 2.7, 5, { c: GRANITE, s0: .13, s1: .08, p0: .42, p1: .16, lamps: 5, base: .45, bw: 1.2 });
  else if (lamp === 'brass') lampTower(b, 0, z1 - 2.5, 2.1, 5, { c: BRASS, gold: 1, stone: GRANITE, s0: .07, s1: .04, p0: .44, p1: .12, lamps: 5, base: .5, bw: 1.1 });
  else lampPillar(b, 0, z1 - 2.5, 3.3, GRANITE);
  balipitha(b, 0, z1 - 4.3, GRANITE, .8);
  if (shiva) nandiStone(b, 0, z1 - 6.1, .28, GRANITE);
  compound(b, -x1, x1, z0, z1, 1.3, .5, wallC, { gaps: [['S', 0, 3.2]], cap: roofC, foot: .25, footC: GRANITE });
  if (roofed) gateRoof(b.at(0, z1), 3.2, 2.5, { roof: roofC, wood, stone: GRANITE, front: gate === 'front' }); else gatePosts(b.at(0, z1), 3.2, 2.1, wallC, { cap: roofC, lamp: gate === 'lamps' });
  g.patch(0, (z0 + z1) / 2, W - .5, D - .5, sand, 'ground').pave(0, (zs + zc - r - 2.78) / 2, 2 * r + 5.4, zs - zc + r + 3.42);
  kshrine(b.at(-sd * (x1 - 2.8), z0 + 3.4), 1.8, 1.7, plaster, roofC, GRANITE); well(b, sd * (x1 - 2.9), zc + 5.2, GRANITE);
  // the pond beside the yard, and its shed
  const lake = g.chance(.4), zt = z1 - 12.5, xt = sd * (x1 + (lake ? 13.5 : 10.8)), lr = 7 + u; let tk = null;
  if (lake) { g.lake(xt, zt, lr, { shore: 2, reeds: 10, lilies: 6 }); plat(b, xt - sd * (lr + 1.6), zt + 2.5, 2.6, 3.6, 0, .3, C); }
  else { tk = tank(g, b, xt, zt, 8.5, 10.5, C, { n: 2, sh: .25, rim: 1.4, ups: '', lilies: 5 }); pondShed(b, xt, zt + tk.E - .78, tk.H, wood, roofC, 0); }
  // before the gate: a stall only where the temple draws enough visitors to keep one
  const sells = g.size >= .1 && !quiet;
  g.patch(0, z1 + 8.5, 22, 16.4, sand, 'ground').path([[0, R - 3], [0, z1 + .4]], 3.2).path([[0, z1 + .4], [0, zs + .1]], 3.6);
  if (sells) stall(b.at(-sd * 5.4, z1 + 4.6, sd > 0 ? 1 : 3), g.pick(AWNING));
  shadeTree(g, b, -sd * 11.2, z1 + 8.6, GRANITE, 1.5); seat(b, sd * 3.5, z1 + 10.6, GRANITE, 1); lampPost(b, -sd * 6.5, z1 + 1.4); lampPost(b, sd * 2.7, z1 + 11.5);
  const E = tk ? tk.E : lr + 2; g.path([[sd * 1.4, z1 + 7.4], [xt - sd * 1.5, z1 + 7.4], [xt - sd * 1.5, zt + E + .3]], 2.2);
  // palms behind, and a clump of old trees left as a grove
  const out = (x, z) => !(Math.abs(x) < x1 + 2.5 && z > z0 - 2.5 && z < z1 + 2) && !(Math.abs(x) < 12 && z >= z1 && z < z1 + 17.5), tall = set.trees.filter(t => t !== 'bush');
  treeRow(g, -x1 - 3, z0 - 4.5, x1 + 3, z0 - 4.5, 6); if (tall.length) for (let i = 0; i < 7; i++) g.plant(tall[(i * 2 + 2) % tall.length], -sd * (x1 + 5 + g.rg(0, 8)), z0 + g.rg(-3, 9), g.rg(1.1, 1.5));
  if (tall.length) for (const [px, pz] of [[sd * (x1 - 1.9), z0 + 2.2], [sd * (x1 - 1.7), z0 + 8], [-sd * (x1 - 1.8), z1 - 3.4]]) g.plant(tall[0], px, pz, g.rg(1.05, 1.3));   // palms in the yard
  belt(g, -x1, x1, z0, z1, 3, 12, 26, out); grove(g, 15, R, out, 1); g.birds(4); if (nearSea(g)) g.sea(z0 - 17);
  const sx4 = lake ? xt + sd * (lr + 2.6) : xt + sd * (tk.A - .6), sz4 = lake ? zt + 1 : zt + tk.E - .6;
  // where the visitor first stands: on the way in, near the gate or further back, or beside the way, where the shrine shows clear of
  // the gate over the low wall (always so before a roofed gate, and on the side away from a stall)
  const view = roofed ? 'side' : g.pick(['near', 'far', 'side']), ss = sells || g.chance(.5) ? sd : -sd;
  const start = view === 'near' ? g.at(0, z1 + 5.6, 0, zc, top * .46) : view === 'far' ? g.at(0, z1 + 12.5, 0, zc, top * .46) : g.at(ss * g.rg(7, 8), z1 + g.rg(12.5, 13.5), 0, zc, top * .46);
  return { R, ground: set.ground, label: 'Kerala temple', ...(quiet ? { people: 3 } : {}),
    ...g.stops([g.at(sd * 6.6, z1 + 5.6, -sd * .8, zc + 2, top * .42), g.at(-sd * 4.6, z1 - 2.2, sd * .6, zc, top * .46), g.at(0, zs + .9, 0, zc, 2.4), g.at(sx4, sz4, 0, zc, top * .5)], start),
    see: g.tell(['Before the shrine', ['The yard', KTX.small], ['The shrine', (porch ? KTX.shrine : KTX.shrine0) + (shiva ? KTX.bull : '')], ['The pond', (lake ? KTX.pond0 : KTX.pond) + KTX.grove]]) };
}

// a temple with its cloister: the shrine stands in the court inside, flagstaff and lamp tower before the door, the pond outside
function keralaRing(k, p, g, q) {
  const { b, sd, shiva, quiet, wallC, plaster, roofC, wood } = q, st = g.style, set = g.set, C = st.stone, s = g.size, T = s < .3 ? 0 : s < .6 ? 1 : 2, u = T === 0 ? (s - .15) / .15 : T === 1 ? (s - .3) / .3 : Math.min(1, (s - .6) / .4);
  const W = [17, 22, 27][T] + 2 * u, D = [20, 27, 33][T] + 2 * u, dp = [3.2, 3.6, 4][T], dpf = [4.2, 5, 5.6][T], hw = 2.9 + .1 * T, A = W / 2, E = D / 2, FG = [15.5, 21, 31][T] + u, z1 = [15, 20, 28][T], zf = z1 - FG, zr = zf - E, z0 = zr - E - [7.5, 9, 11][T], x1 = A + [8.5, 11, 14][T] + u, R = [58, 70, 88][T] + 4 * u;
  const sand = mix(set.ground, '#c9ae86', .6), side = sd > 0 ? 'E' : 'W', copper = T === 2 || (T === 1 && g.chance(.4)), round = g.chance(T === 2 ? .7 : .5);
  // the cloister and what stands in its court
  nalambalam(b.at(0, zr), { W, D, dp, dpf, hw, wall: plaster, roof: roofC, stone: GRANITE, wood, porch: T > 0 });
  const r = [2.3, 2.8, 3.4][T] + .2 * u, zc = zr + [-1.8, -4.4, -5.5][T], sk = sreekovil(b.at(0, zc), { round, r, base: .7 + .1 * T, hw: 2.9, stone: GRANITE, wall: plaster, roof: copper ? COPPER : roofC, wood, tiers: T === 2 ? 2 : 1 });
  const zm = zr + [0, 4.2, 4.9][T], mw = [0, 3.6, 4.4][T]; if (T) { const my = kmandapam(b.at(0, zm), mw, 2.5, GRANITE, roofC, wood); if (shiva) { nandi(k, 0, my, zm, .26); b.block(0, zm, .8, 1.3, my, my + 1.4); } } else if (shiva) nandiStone(b, 0, zc + sk.zs + 1.1, .24, GRANITE);
  k.light(0, 2.8, zc + r + 2, '#ffb868', 20, 10); k.light(0, 2.6, zf + 1.5, '#ffc27a', 18, 9);
  // in line before the door: the altar stone, the flagstaff and the lamp tower of brass
  balipitha(b, 0, zf + (T ? 5.5 : 2.7), GRANITE, T ? 1.2 : 1); kodimaram(b, 0, zf + (T ? 8.9 : 5.7), 9.5 + 2 * T + 2 * u, GRANITE);
  lampTower(b, 0, zf + (T ? 12.7 : 9.1), 3.5 + .6 * T, 7 + T, { c: BRASS, gold: 1, stone: GRANITE, s0: .1, s1: .05, p0: .62 + .08 * T, p1: .14, lamps: 6, base: .5 });
  if (T === 2) { const az = zf + 21.2; hall(b, 0, az, 2, 4, 7.2, 3.2, 0, 5.4, .3, GRANITE, { tile: roofC, pitch: .26, gablet: 1, ov: 1.1, pc: st.plaster, kind: 2 }); }
  // the wall of the compound, its gatehouse and the side gate to the pond. The gatehouse varies: its roof hipped with small gables at
  // the ridge, or plain with a gabled porch before the passage, or (larger temples) over an upper storey of timber; at some of the
  // smaller temples the gate is only a tiled roof on four posts
  const form = T === 2 ? 'upper' : g.pick(T ? ['hip', 'hip', 'front', 'front', 'upper', 'upper'] : ['hip', 'hip', 'front', 'front', 'posts', 'posts']);
  const gw = form === 'posts' ? 3.4 : [7, 8.5, 10.5][T], gd = [3.6, 4.2, 5][T], wh = 1.7 + .3 * T, tw = [10, 12, 15][T] + 2 * u, td = [13, 16, 20][T] + 2 * u, zt = zr + 2, xt = sd * (x1 + 4.4 + tw / 2 + 2.8);
  const tk = tank(g, b, xt, zt, tw, td, C, { n: 3, rim: 1.8, ups: sd > 0 ? 'WS' : 'ES', lilies: 6 }); pondShed(b, xt - sd * (tk.A - .9), zt, tk.H, wood, roofC, 1);
  compound(b, -x1, x1, z0, z1, wh, .55, wallC, { gaps: [['S', 0, gw], [side, zt, 3]], cap: roofC, foot: .3, footC: GRANITE });
  const GH = form === 'posts' ? gateRoof(b.at(0, z1), gw, 2.7, { roof: roofC, wood, stone: GRANITE, front: g.chance(.5) })
    : padippura(b.at(0, z1), gw, gd, 3 + .2 * T, { wall: plaster, roof: roofC, wood, stone: GRANITE, upper: form === 'upper' ? (T === 2 ? 2.3 : 2.1) : 0, front: form === 'front' });
  k.light(0, 2.6, z1, '#ffc27a', 14, 8);
  gatePosts(b.at(sd * x1, zt, 1), 2.5, wh + .4, wallC, { cap: roofC });
  g.patch(0, (z0 + z1) / 2, 2 * x1 - .6, z1 - z0 - .6, sand, 'ground').pave(0, zr, W + 5.6, D + 5.6).path([[0, R - 3], [0, zf + E * 0 + .2]], 3.6);
  g.path([[sd * (A + 2.8), zt], [xt - sd * (tk.A + 1.6), zt]], 2.6).path([[sd * 2, z1 + 5.5], [xt, z1 + 5.5], [xt, zt + tk.E + 1.6]], 2.6);
  // lesser shrines, and in a great temple the theatre hall and the dining hall
  kshrine(b.at(-sd * (x1 - 3.6), z0 + 4.2), 2.2, 2, plaster, roofC, GRANITE); if (T) kshrine(b.at(sd * (x1 - 3.6), z0 + 4.2), 2.2, 2, plaster, roofC, GRANITE);
  well(b, sd * (x1 - 3.4), z1 - 4.2, GRANITE);
  if (T === 2) {
    const kx = -sd * (x1 - 7.6), kz = z1 - 10; b.W.box(kx, 0, kz, 9.4, .7, 12.4, GRANITE); b.S.box(kx, .7, kz, 9, 2.9, 12, wood); b.block(kx, kz, 9.4, 12.4, 0, 4);
    for (let i = 0; i < 12; i++) for (const f of [-1, 1]) b.S.box(kx + f * 4.52, 1.1, kz - 5.5 + i, .04, 2.1, .5, lt(wood, .3)); kroof(b, kx, 3.6, kz, 9, 12, 3.4, roofC, { ov: 1.1, n: 4, gablet: 1, wood });
    const ox = sd * (x1 - 13.5), oz = z0 + 4.6; b.W.box(ox, 0, oz, 14, 3, 5, st.plaster).box(ox, 0, oz, 14.2, .45, 5.2, GRANITE); b.block(ox, oz, 14, 5, 0, 3); for (let i = 0; i < 5; i++) b.S.box(ox - 5.2 + i * 2.6, 1.1, oz + 2.53, 1, 1.2, .06, dk(wood, .2)); kroof(b, ox, 3, oz, 14, 5, 1.9, roofC, { ov: .8, n: 3, gablet: 1, wood });
  }
  if (T && g.animal('elephant')) { k.scatter('elephant', [[-sd * 7, 0, zf + 9, 1, sd * 1.57]]); k.block(-sd * 7, zf + 9, 4.6, 2.4, 0, 3); g.keep(-sd * 7, zf + 9, 3.4); }
  // before the gate
  g.patch(0, z1 + 9, 24, 17, sand, 'ground');
  for (let i = 0; i <= T; i++) stall(b.at(-sd * 6.4, z1 + 5 + i * 4.4, sd > 0 ? 1 : 3), g.pick(AWNING));
  shadeTree(g, b, -sd * 13.5, z1 + 10.5, GRANITE, 1.6); seat(b, sd * 3.6, z1 + 11, GRANITE, 1); lampPost(b, -sd * (gw / 2 + 1.8), z1 + 2.4); lampPost(b, sd * (T === 2 ? 8 : 3), z1 + (T === 2 ? 9 : 14));
  const out = (x, z) => !(Math.abs(x) < x1 + 2.5 && z > z0 - 2.5 && z < z1 + 2) && !(Math.abs(x) < 13 && z >= z1 && z < z1 + 18);
  treeRow(g, -x1 - 3, z0 - 5, x1 + 3, z0 - 5, 7 + 2 * T); treeRow(g, -sd * (x1 + 5), z0 + 3, -sd * (x1 + 5), z1 - 4, 5 + T);
  const tall = set.trees.filter(t => t !== 'bush'), inOk = (x, z) => !(x * sd > 0 && Math.abs(z - zt) < 3.4) && !(T === 2 && x * sd > 0 && z < z0 + 10) && !(z < z0 + 8 && Math.abs(Math.abs(x) - (x1 - 3.6)) < 3.2);
  if (tall.length) for (const sx of [-1, 1]) for (let i = 0, n = 3 + T; i < n; i++) { const x = sx * (A + (x1 - A) * .62) + g.rg(-1, 1), z = z0 + 5 + (zf - 7 - z0) * i / (n - 1) + g.rg(-1, 1), sc = g.rg(1.05, 1.35); if (inOk(x, z)) g.plant(tall[(i + (sx > 0 ? 1 : 0)) % tall.length], x, z, sc); }   // palms inside the compound
  belt(g, -x1, x1, z0, z1, 3.5, 13, 30 + 8 * T, out); grove(g, Math.hypot(x1, z0) * .62, R, out, 1.1 + .2 * T); g.birds(5); if (nearSea(g)) g.sea(z0 - 18);
  // the four stops: the gatehouse, the outer court, the court of the shrine, the pond. At some of the smaller temples the visitor
  // first stands beside the way and further back, where the flagstaff and the roofs of cloister and shrine show over the wall
  const s3 = g.at(-sd * (A - dp - 1), zr + E - dpf - 1.2, 0, zc, sk.top * .5), aside = T < 2 && g.chance(.55);
  const start = aside ? g.at(sd * g.rg(10, 11.5), z1 + g.rg(14, 16), 0, zf + 3, 4.2) : g.at(0, z1 + GH * 1.5 + 5, 0, z1, GH * .5);
  return { R, ground: set.ground, label: 'Kerala temple', ...(quiet ? { people: 4 } : {}),
    ...g.stops([g.at(0, z1 + GH + 4, 0, z1, GH * .5), T === 2 ? g.at(sd * (A * .55 + 5), z1 - 4, -sd * 2, zf + 6, 3.2) : g.at(-sd * (A * .55 + 2), z1 - 3.4, sd * 1.5, zf, 2.8), s3, g.at(xt + sd * (tk.A - .8), zt + tk.E - .8, 0, zr, 3.5)], start),
    see: g.tell([form === 'posts' ? 'The gate' : 'The gatehouse', ['The outer court', KTX.court], ['The shrine', KTX.inner + (T ? KTX.mandapa : '') + (shiva ? KTX.bull : '')], ['The pond', KTX.pond]]) };
}

// ---------- the Deccan: Maharashtra and Goa ----------
const LATERITE = '#a2644a';
const DTX = {
  court: 'Temples of the Deccan are typically built of dark basalt, with plain, strong walls. A stone lamp tower, the deepmala, usually stands in the courtyard: its rows of brackets carry oil lamps on festival nights.',
  drum: ' The room over the gate is often a drum house, where drums and pipes were played at set hours of the day.',
  tulsi: ' A sacred tulsi plant in a raised stone vrindavan often stands before the hall.',
  hall: 'Worshippers usually gather in a pillared hall that is open on three sides. The sanctum lies beyond it under the tower, which is typically a stepped or ribbed spire, often plastered and whitewashed.',
  tank: 'A stepped tank of cut stone often lies beside a temple of the Deccan. Water is drawn level with the ground in this model, so the steps rise round it instead of going down.',
  goaCourt: 'Temples of Goa typically look unlike those of the rest of India: plastered walls, tiled roofs, and in the courtyard a tall lamp tower of many storeys, the deepastambha, usually painted white. A sacred tulsi plant in a raised vrindavan typically stands before the entrance.',
  goaHall: 'The hall of a Goan temple usually has a pitched roof of tiles, and the sanctum beyond it typically carries an eight-sided tower under a dome.',
  goaTank: 'A large tank with steps usually lies beside a temple of Goa, often ringed with coconut palms. Water is drawn level with the ground in this model, so the steps rise round it instead of going down.'
};

// The tower over a sanctum of the Deccan, set on the cornice of its cell at height y (w: the side of the cell). kind 'stepped': a
// pyramid of stone courses; 'ribbed': a tall plastered spire with ribs; 'goa': an eight-sided drum under a dome, rising out of a low
// roof of tiles. Returns the height of the very top.
function deccanTower(b, y, w, H, kind, c, c2, o = {}) {
  const S = b.S, a = w / 2;
  if (kind === 'stepped') {
    const n = Math.max(4, Math.round(H / 1.1)), hs = H * .68 / n; for (let i = 0; i < n; i++) { const ww = w * .98 * (1 - .8 * i / n); S.box(0, y + i * hs, 0, ww, hs * .72, ww, c).box(0, y + i * hs + hs * .72, 0, ww + .22, hs * .28, ww + .22, c2); }
    const yy = y + n * hs, rd = w * .15; lathe(S, 0, yy, 0, [[rd * .7, 0], [rd * .7, H * .05], [rd * 1.5, H * .08, c2], [rd * 1.6, H * .13], [rd * 1.2, H * .17], [rd * .5, H * .2]], 12, c); return kalasha(b, 0, yy + H * .19, 0, Math.max(.6, rd * 1.2));
  }
  if (kind === 'ribbed') {
    const rb = a * 1.02, P = [[rb, 0], [rb * .97, H * .14], [rb * .86, H * .34], [rb * .68, H * .54], [rb * .46, H * .7], [rb * .32, H * .78]];
    lathe(S, 0, y, 0, P, 8, c, 0); lathe(S, 0, y, 0, P, 8, c2, PI / 8);   // two eight-sided spires, one turned against the other, give the ribs
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { lathe(S, sx * a * .82, y, sz * a * .82, [[a * .2, 0], [a * .2, H * .1], [a * .16, H * .2], [a * .05, H * .3]], 6, c2); }
    const yy = y + H * .78, rd = rb * .4; lathe(S, 0, yy, 0, [[rd * .7, 0], [rd * .7, H * .03], [rd * 1.25, H * .05, c2], [rd * 1.3, H * .09], [rd * .9, H * .12], [rd * .3, H * .14]], 12, c); return kalasha(b, 0, yy + H * .13, 0, Math.max(.6, rd * .9));
  }
  const rd = a * .78, hd = H * .5, hm = H * .32, y1 = y + hd; kroof(b, 0, y, 0, w, w, H * .16, o.roof, { ov: .5, n: 2 });
  lathe(S, 0, y, 0, [[rd, 0], [rd, hd, c2], [rd + .2, hd], [rd + .2, hd + .16], [rd * .96, hd + .16]], 8, c);
  for (let f = 0; f < 8; f++) { const th = f * TAU / 8, ap = rd * Math.cos(PI / 8) + .012, cx = Math.cos(th) * ap, cz = -Math.sin(th) * ap, tx = -Math.sin(th), tz = -Math.cos(th), ww = ap * .2, q0 = y + H * .22, q1 = y + hd * .78;
    S.quad([cx - tx * ww, q0, cz - tz * ww], [cx + tx * ww, q0, cz + tz * ww], [cx + tx * ww, q1, cz + tz * ww], [cx - tx * ww, q1, cz - tz * ww], NIGHT).quad([cx - tx * ww, q1, cz - tz * ww], [cx + tx * ww, q1, cz + tz * ww], [cx, q1 + ww * 1.2, cz], [cx, q1 + ww * 1.2, cz], NIGHT); }
  lathe(S, 0, y1 + .16, 0, [[rd * .96, 0], [rd, hm * .22], [rd * .9, hm * .5], [rd * .66, hm * .76], [rd * .32, hm * .93], [rd * .2, hm], [rd * .2, hm + H * .06], [rd * .3, hm + H * .06, c2], [rd * .3, hm + H * .08], [rd * .08, hm + H * .13]], 16, o.dome || c);
  return kalasha(b, 0, y1 + .16 + hm + H * .12, 0, Math.max(.6, rd * .3));
}
// a small closed shrine of the Deccan in its own frame, door towards +z
function dshrine(b, w, h, c, kind, tc, tc2, o) {
  b.W.box(0, 0, 0, w + .4, .4, w + .4, dk(c, .07)).box(0, .4, 0, w, h, w, c); b.block(0, 0, w + .4, w + .4, 0, h + .4); b.S.box(0, h + .4, 0, w + .5, .2, w + .5, lt(c, .13));
  door(b, 0, .4, w / 2, Math.min(1.05, w * .4), Math.min(1.8, h * .74), {}); deccanTower(b, h + .6, w, w * (kind === 'goa' ? 1.25 : 1.5), kind, tc, tc2, o);
}
// The gate of a Deccan temple in its own frame (the way through runs along z): a block of stone with an arched passage and a lamp
// niche in each pier; with o.upper the drum house stands on it, a gallery of three arches under a roof. Returns its height.
function deccanGate(b, w, d, hb, o) {
  const c = o.c, L = lt(c, .12), ow = o.ow || 3.2, oh = Math.min(hb - 1.5, 3.4), pw = (w - ow) / 2, S = b.S, W = b.W, ya = Math.min(oh + ow * .34, hb - .5);
  for (const s of [-1, 1]) { const cx = s * (ow + pw) / 2; W.box(cx, 0, 0, pw, hb, d, c).box(cx, 0, 0, pw + .24, .5, d + .3, dk(c, .08)); b.block(cx, 0, pw, d, 0, hb); S.box(s * (ow / 2 - .07), .04, -d * .15, .12, oh * .96, d * .5, WOOD);
    for (const f of [-1, 1]) S.box(cx, 1.3, f * (d / 2 + .03), .5, .7, .06, NIGHT).box(cx, 1.2, f * (d / 2 + .05), .7, .1, .12, L); flame(b, cx, 1.32, d / 2 + .1, 1.3); }
  W.box(0, ya, 0, ow, hb - ya, d, c);
  for (const f of [-1, 1]) { const z = f * (d / 2 + .04), P = (x, yy, dz = 0) => [x, yy, z - f * dz], n = 5, w = ow / 2, ri = ya - oh, q = PI / 2;   // the pointed arch of the passage, on both faces
    const cx = t => w * (.72 * Math.cos(t * q) + .28 * (1 - t)), cy = t => oh + ri * (.72 * Math.sin(t * q) + .28 * t), O = (s, t) => P(s * (cx(t) + .32 * Math.cos(t * q)), cy(t) + .34 * Math.sin(t * q));
    for (const s of [-1, 1]) { const J = P(s * w, ya + .02, .02), Q = (p0, p1, p2, p3, col) => s * f > 0 ? S.quad(p1, p0, p3, p2, col) : S.quad(p0, p1, p2, p3, col);
      Q(P(s * (w + .32), oh - 1), P(s * w, oh - 1), P(s * w, oh), P(s * (w + .32), oh), L);   // the band of lighter stone round the arch, and the wall in the corners above the curve
      for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n; Q(O(s, t0), P(s * cx(t0), cy(t0)), P(s * cx(t1), cy(t1)), O(s, t1), L); Q(P(s * cx(t0), cy(t0), .02), P(s * cx(t1), cy(t1), .02), J, J, c); } } }
  S.box(0, hb, 0, w + .5, .28, d + .5, L);
  if (!o.upper) { for (const s of [-1, 1]) for (const f of [-1, 1]) lathe(S, s * (w / 2 - .35), hb + .28, f * (d / 2 - .35), [[.4, 0], [.4, .3], [.3, .5], [.05, .8]], 6, L); return hb + 1.08; }
  const uh = o.upper, uw = w - .9, ud = d - .7, y = hb + .28, c2 = o.c2 || c; W.box(0, y, 0, uw, uh, ud, c2);
  for (const f of [-1, 1]) for (let i = -1; i <= 1; i++) { const x = i * uw * .3, z = f * (ud / 2 + .03), aw = uw * .1, y1 = y + .4 + uh * .42; S.box(x, y + .4, z, aw * 2, uh * .42, .06, NIGHT).box(x, y + .28, f * (ud / 2 + .06), aw * 2.6, .12, .14, lt(c2, .12));
    f > 0 ? S.quad([x - aw, y1, z + .03], [x + aw, y1, z + .03], [x, y1 + aw * 1.1, z + .03], [x, y1 + aw * 1.1, z + .03], NIGHT) : S.quad([x + aw, y1, z - .03], [x - aw, y1, z - .03], [x, y1 + aw * 1.1, z - .03], [x, y1 + aw * 1.1, z - .03], NIGHT); }
  S.box(0, y + uh, 0, uw + .6, .22, ud + .6, lt(c2, .12));
  if (o.tile) return kroof(b, 0, y + uh + .22, 0, uw, ud, ud / 2 * .8, o.tile, { ov: .7, n: 3, gablet: 1 });
  S.box(0, y + uh + .22, 0, uw, .36, ud, c2); for (const s of [-1, 1]) for (const f of [-1, 1]) lathe(S, s * (uw / 2 - .55), y + uh + .58, f * (ud / 2 - .55), [[.5, 0], [.54, .25], [.4, .55], [.1, .78]], 8, lt(c2, .12));
  return y + uh + 1.36;
}

// (The Jain temples of Maharashtra and Goa are not built here: their rows go to the builder 'temple:jain' of another pack.)
function deccan(k, p, g) {
  const st = g.style, set = g.set, s = g.size, goa = /Goa/.test(p.st || ''), quiet = isQuiet(g), shiva = isShiva(g), sd = g.chance(.5) ? 1 : -1, big = s >= .3, u = big ? Math.min(1, (s - .3) / .7) : s / .3;
  const white = goa ? '#f3eee1' : st.plaster, red = '#a8452f', C = goa ? white : st.stone, TC = goa ? LATERITE : C, roofC = st.roof, side = sd > 0 ? 'E' : 'W', sand = mix(set.ground, '#c2ad8c', .6), b = frame(k, { quiet, stone: lt(st.stone, .1) });
  // a quiet sight keeps to bare stone: a stepped tower, a flat stone roof over the hall, no basil planter
  const drawn = goa ? 'goa' : g.pick(['ribbed', 'ribbed', 'stepped']), kind = quiet && !goa ? 'stepped' : drawn, tc = kind === 'stepped' ? C : white, tc2 = kind === 'stepped' ? lt(C, .12) : goa ? red : mix(white, st.accent, .28);
  const tiles = goa || (drawn === 'ribbed' && g.chance(.45)), tiled = tiles && (goa || !quiet), wantTulsi = (goa || g.chance(.6)) && !quiet, pal = { stone: C, c: lt(C, .06), c2: lt(C, .14), caps: [lt(C, .1)], dark: NIGHT };
  const R = big ? 76 + 14 * u : 56 + 6 * u, W = big ? 38 + 10 * u : 24 + 6 * u, D = big ? 52 + 10 * u : 33 + 6 * u, z1 = big ? 22 : 10, z0 = z1 - D, x1 = W / 2, wh = goa ? (big ? 2.4 : 1.6) : big ? 3.2 + .8 * u : u < .5 ? 1.5 : 2.4, wt = big ? .8 : .55;
  // the gate: two posts, an arched gateway, or the gateway with the drum house over it
  const gt = big ? 'drum' : u < .5 ? 'posts' : 'arch', gw = big ? 9 + 2 * u : gt === 'arch' ? 6 : 3.4, gd = big ? 5 : 2.6;
  const GH = gt === 'posts' ? 2.6 : deccanGate(b.at(0, z1), gw, gd, big ? 4.9 + .4 * u : 4.3, { c: C, upper: big ? 2.7 : 0, c2: goa ? white : kind === 'stepped' ? C : white, tile: big && (goa || g.chance(.35)) ? roofC : 0 });
  if (gt === 'posts') gatePosts(b.at(0, z1), gw, 2.6, C, { cap: goa ? red : lt(C, .14), lamp: 1 }); else k.light(0, 3, z1, '#ffc27a', 16, 9);
  const zi = z1 - gd / 2;
  // the hall and the sanctum under its tower
  const cw = big ? 6 + .8 * u : 4.4 + .6 * u, nx = big || u >= .5 ? 4 : 2, nz = big ? 3 + Math.round(u) : 2, sx = big ? 3 : nx === 4 ? 2.6 : 3.2, sz = big ? 3 : 2.8, ph = big ? 1 : .7, Hs = big ? 9 + 4 * u : u < .5 ? 6 + 2 * u : 7.5 + 2 * u, run = Math.max(1, Math.round(ph / .19)) * .32;
  const zc = zi - (big ? 17 : 8.6) - (cw / 2 + 1.3 + (nz - 1) * sz + 1.2 + .11 + run);
  const sh = shrine(b.at(0, zc), g, { cw, nx, nz, sx, sz, hh: big ? 4 : 3.2, ph, amb: big ? 2 : 1.2, pal, shiva, side: big, pave: big ? st.pave : 0, dw: big ? 1.7 : 1.5, dh: big ? 2.8 : 2.4, pr: big ? .26 : .2, sw: big ? 5 : 0, kind: tiled ? (goa ? 2 : 1) : 2,
    hall: tiled ? { tile: roofC, pc: goa ? white : WOOD, pitch: .3, gablet: 1, rc: goa ? white : WOOD } : { parc: lt(C, .05) },
    tower: (bb, y, w2, hc, oo) => deccanTower(bb, cella(bb, y, w2, hc, C, oo), w2, Hs, kind, tc, tc2, { roof: roofC }) }), zs = zc + sh.zs, top = sh.top;
  // what stands in the court before it: lamp towers, the basil planter, and for a temple of Shiva the bull
  const dh2 = big ? 7.5 + 2.5 * u : 4.6 + 1.6 * u, lx = sh.hw / 2 + (goa ? 2.7 : 2.1), lz = zs + (big ? 2.2 : -1.4);   // the lamp towers stand either side of the way up to the hall
  if (goa) lampTower(b, sd * lx, lz, big ? 9 + 3 * u : 6 + u, big ? 6 : 5, { c: white, c2: red, stone: white, s0: big ? 1 : .8, s1: big ? .6 : .5, p0: .16, p1: .12, niche: 1, lamps: 0, base: .8, bw: big ? 2.8 : 2.3, dome: 1 });
  else for (const s of big ? [-1, 1] : [sd]) lampTower(b, s * lx, lz, dh2, Math.round(dh2 / .62), { c: C, stone: C, s0: big ? .55 : .42, s1: big ? .26 : .2, p0: .3, p1: .2, lamps: big ? 6 : 5, base: .7, bw: big ? 2 : 1.6, dome: 1 });
  if (wantTulsi) tulsi(b, 0, zi - (big ? 8.2 : 3.8), goa ? white : C, goa ? 1.3 : 1, goa ? red : 0);
  if (shiva) big ? nandiCanopy(b.at(0, zi - 12.6), 1, C, { c: lt(C, .06), caps: [lt(C, .14)] }) : nandiStone(b, 0, zi - 6.4, .3, C);
  else kolam(b, 0, zs + 1.4, big ? 1.1 : .8, .125);
  // the wall, and the cells along it in a large temple
  const tw = big ? 13 + 4 * u + (goa ? 3 : 0) : 8.5, td = big ? 16 + 4 * u : 10.5, zt = big ? z1 - 16 : z1 - 14, xt = sd * (x1 + (big ? 4.6 + tw / 2 + 2.8 : 11.6));
  const tk = tank(g, b, xt, zt, tw, td, TC, big ? { n: 3, rim: 1.8, ups: sd > 0 ? 'WS' : 'ES', pavilion: !goa && u > .4 ? .9 : 0, lilies: 6 } : { n: 2, sh: .25, rim: 1.4, ups: '', lilies: 5 });
  const gaps = [['S', 0, gw]]; if (big) gaps.push([side, zt, 3]);
  compound(b, -x1, x1, z0, z1, wh, wt, C, { gaps, cap: goa ? red : lt(C, .14), foot: .4, footC: goa ? red : dk(C, .12) });
  if (big) {
    const cl = 3.6, zm = (z0 + z1 - 14) / 2, half = (D - 14) / 2 - .6; cloister(b.at(0, z0 + wt / 2), -x1 + 4.4, x1 - 4.4, cl, 3.1, C);
    cloister(b.at(x1 - wt / 2, zm, 3), -half, half, cl, 3.1, C); cloister(b.at(-x1 + wt / 2, zm, 1), -half, half, cl, 3.1, C);
    for (const s of [-1, 1]) dshrine(b.at(s * (x1 - 9.5), z0 + 9.5), 2.6, 2.5, C, kind, tc, tc2, { roof: roofC });
    gatePosts(b.at(sd * x1, zt, 1), 2.5, wh + .4, C, { cap: goa ? red : lt(C, .14) });
    shadeTree(g, b, -sd * (x1 - 9.5), zc + 3, C, 1.5); well(b, sd * (x1 - 8.2), z1 - 7, C); for (const s of [-1, 1]) seat(b, s * 9.5, z1 - 1.4, C);
    g.pave(0, (z0 + z1) / 2, W - wt, D - wt).path([[sd * (x1 + .4), zt], [xt - sd * (tk.A + 1.6), zt]], 3).path([[sd * 2.4, z1 + 6.5], [xt, z1 + 6.5], [xt, zt + tk.E + 1.6]], 3);
  } else {
    dshrine(b.at(-sd * (x1 - 2.9), z0 + 3.4), 2, 2, C, kind, tc, tc2, { roof: roofC }); well(b, sd * (x1 - 3), zc + 4.5, C); seat(b, -sd * (x1 - 1.4), zc + 6, C, 1);
    g.patch(0, (z0 + z1) / 2, W - wt, D - wt, sand, 'ground').pave(0, zc + (sh.zf + sh.zb) / 2, sh.hw + 3, sh.zf - sh.zb + 3).path([[sd * 1.4, z1 + 7.6], [xt - sd * 1.5, z1 + 7.6], [xt - sd * 1.5, zt + tk.E + .3]], 2.2);
  }
  // before the gate: stalls, a big tree on its platform, lamps
  g.patch(0, z1 + (big ? 13 : 9), big ? 28 : 22, big ? 25 : 17, sand, 'ground').path([[0, R - 3], [0, zs + .1]], big ? 4.6 : 3.4); kolam(b, 0, z1 + gd / 2 + 1.7, big ? 1.2 : .8, .125);
  for (const s of big ? [-1, 1] : [-sd]) for (let i = 0; i < (big ? 2 : 1); i++) stall(b.at(s * (big ? 6.4 : 5.6), z1 + (big ? 10 : 4.6) + i * 4.6, s > 0 ? 3 : 1), g.pick(AWNING));
  shadeTree(g, b, -sd * (big ? 15 : 11.6), z1 + (big ? 8.5 : 9), C, big ? 1.7 : 1.5); seat(b, sd * (big ? 9 : 3.6), z1 + (big ? 3.6 : 10.8), C, big ? 0 : 1);
  gt === 'posts' ? lampPost(b, -sd * 6.4, z1 + 1.5) : lampPost(b, -sd * (gw / 2 + 2), z1 + gd / 2 + 1.4); lampPost(b, sd * 3.2, z1 + (big ? 18 : 12));
  if (big && g.animal('elephant')) { k.scatter('elephant', [[sd * 12.5, 0, z1 + 14, 1, -sd * 1.57]]); k.block(sd * 12.5, z1 + 14, 4.6, 2.4, 0, 3); g.keep(sd * 12.5, z1 + 14, 3.4); }
  const out = (x, z) => !(Math.abs(x) < x1 + 2.5 && z > z0 - 2.5 && z < z1 + 2) && !(Math.abs(x) < (big ? 15 : 12) && z >= z1 && z < z1 + (big ? 26 : 18));
  treeRow(g, -x1 - 3.5, z0 - 5, x1 + 3.5, z0 - 5, big ? 8 : 5, 1.15); treeRow(g, -sd * (x1 + 5), z0 + 3, -sd * (x1 + 5), z1 - 4, big ? 6 : 3, 1.15);
  if (goa) { treeRow(g, xt - tk.A, zt - tk.E - 3.5, xt + tk.A, zt - tk.E - 3.5, 4, 1.2); treeRow(g, xt + sd * (tk.A + 3.5), zt - tk.E, xt + sd * (tk.A + 3.5), zt + tk.E, 3, 1.2); }   // palms round the tank
  belt(g, -x1, x1, z0, z1, 4, 13, big ? 22 : 14, out); grove(g, big ? 34 : 16, R, out, big ? 1.4 : .9); g.birds(5); if (['hills', 'mountain'].includes(set.biome)) g.rocks(7, big ? 46 : 28, R + 10); if (nearSea(g)) g.sea(z0 - 18);
  // the four stops
  const posts = gt === 'posts', s1 = posts ? g.at(sd * 6.8, z1 + 5.8, -sd * .8, zc + 2, top * .42) : g.at(0, z1 + GH * 1.05 + 3.5, 0, z1, GH * .5);
  const s2 = g.at(-sd * (big ? 6.8 : 4.8), zi - (big ? 2.4 : 2.2), sd * .7, zc, top * .46), s3 = g.at(0, zc + sh.zr + Math.min(sh.hd + .55, 6.2), 0, zc + sh.zd, sh.y + (big ? 1.7 : 1.55));
  const s4 = big ? g.at(xt + sd * (tk.A - .8), zt + tk.E - .8, 0, zc, top * .5) : g.at(xt + sd * (tk.A - .6), zt + tk.E - .6, 0, zc, top * .5);
  const start = posts ? g.at(0, z1 + 6.2, 0, zc, top * .46) : big ? g.at(0, Math.min(R - 8, z1 + GH * 1.5 + 5), 0, z1, GH * .5) : g.at(0, z1 + 14, 0, zc, top * .42);
  const hallT = (goa ? DTX.goaHall : DTX.hall) + (shiva ? TXT.linga : TXT.shut), courtT = goa ? DTX.goaCourt : DTX.court + (big ? DTX.drum : '') + (wantTulsi ? DTX.tulsi : '') + (shiva ? TXT.bull : '');
  b.done();
  return { R, ground: set.ground, label: goa ? 'Goan temple' : 'Deccan temple', ...(quiet ? { people: big ? 4 : 3 } : {}), ...g.stops([s1, s2, s3, s4], start),
    see: g.tell([posts ? 'Before the temple' : 'The gate', ['The courtyard', goa && shiva ? courtT + TXT.bull : courtT], ['The hall', hallT], ['The tank', goa ? DTX.goaTank : DTX.tank]]) };
}

// The two finer keys keep the Jain temples of the south on the granite model built here (a plain stone hall behind an open porch of
// four pillars, with a free-standing pillar before it): by the lookup order they come before a general 'temple:jain' of another pack.
export const ARCH = { 'temple:dravida': dravida, 'temple:kerala': kerala, 'temple:deccan': deccan, 'temple:jain:dravida': dravida, 'temple:jain:kerala': kerala };

// Pack of archetype builders: tombs, cemeteries, memorials, stepwells and ruins. See js/gen/README.md.
// Every scene is a typical place of its kind and region, never a likeness of the sight: all stones, panels and boards are blank,
// no figure has a face, and every text states only what is usual for such places.
import { T, PI, TAU, Y, dk, lt, mix, grows, buddha } from './common.js';

// ---- private: many shapes as one geometry (one kit call), with smooth normals on turned pieces. parts() of common.js has boxes, posts and flat quads only. ----
function sculpt() {
  const P = [], N = [], C = [], I = [], col = new T.Color(); let v = 0;
  const put = (x, y, z, a, b, c) => { P.push(x, y, z); N.push(a, b, c); C.push(col.r, col.g, col.b); return v++; };
  const S = {
    get count() { return v; },
    // a flat piece through three or more points in order. hint: a direction its face must look to (the order is turned round when it does not)
    poly(pts, c, hint) {
      col.set(c); const a = pts[0], b = pts[1], d = pts[pts.length - 1], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
      let gx = uy * wz - uz * wy, gy = uz * wx - ux * wz, gz = ux * wy - uy * wx; const l = Math.hypot(gx, gy, gz); if (l < 1e-9) return S; gx /= l; gy /= l; gz /= l;
      if (hint && gx * hint[0] + gy * hint[1] + gz * hint[2] < 0) { pts = [...pts].reverse(); gx = -gx; gy = -gy; gz = -gz; }
      const i = v; for (const q of pts) put(q[0], q[1], q[2], gx, gy, gz); for (let q = 1; q < pts.length - 1; q++) I.push(i, i + q, i + q + 1); return S;
    },
    // a block: four corners of its foot in order and the four above them
    hexa(b, t, c) {
      const m = [0, 1, 2].map(q => (b[0][q] + b[1][q] + b[2][q] + b[3][q] + t[0][q] + t[1][q] + t[2][q] + t[3][q]) / 8), out = f => [(f[0][0] + f[2][0]) / 2 - m[0], (f[0][1] + f[2][1]) / 2 - m[1], (f[0][2] + f[2][2]) / 2 - m[2]];
      for (const f of [b, t, ...[0, 1, 2, 3].map(q => [b[q], b[(q + 1) % 4], t[(q + 1) % 4], t[q]])]) S.poly(f, c, out(f)); return S;
    },
    // frust: x, z centre, y foot, w0 by d0 at the foot and w1 by d1 at the top, which may be pushed aside by (sx, sz) for a leaning block. box: the same, upright.
    frust(x, y, z, w0, d0, w1, d1, h, c, ry = 0, sx = 0, sz = 0) {
      const cs = Math.cos(ry), sn = Math.sin(ry), at = (a, b, yy) => [x + a * cs + b * sn, yy, z - a * sn + b * cs], Q = [[-.5, .5], [.5, .5], [.5, -.5], [-.5, -.5]];
      return S.hexa(Q.map(([a, b]) => at(a * w0, b * d0, y)), Q.map(([a, b]) => at(a * w1 + sx, b * d1 + sz, y + h)), c);
    },
    box(x, y, z, w, h, d, c, ry = 0) { return S.frust(x, y, z, w, d, w, d, h, c, ry); },
    // a turned piece: the profile [[radius, height], ...] from the foot up, n sides. o: s scale, a turn, arc part of a full turn, sz flattening front to back, inside (faces look inward), flat (no smoothing along the profile)
    lathe(x, y, z, pts, c, n = 12, o = {}) {
      col.set(c); const s = o.s || 1, a0 = o.a || 0, arc = o.arc || TAU, fz = o.sz || 1, m = pts.length - 1, f = o.inside ? -1 : 1, sg = [];
      for (let i = 0; i < m; i++) { const dr = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dr, dy) || 1; sg.push([dy / l, -dr / l]); }
      const nrm = (i, j) => { const q = j ? i + 1 : i - 1; let [a, b] = sg[i]; if (!o.flat && q >= 0 && q < m && sg[q][0] * a + sg[q][1] * b > .55) { a += sg[q][0]; b += sg[q][1]; const l = Math.hypot(a, b) || 1; a /= l; b /= l; } return [a, b]; };
      for (let i = 0; i < m; i++) {
        if (pts[i][0] < 1e-5 && pts[i + 1][0] < 1e-5) continue; const base = v;
        for (let j = 0; j < 2; j++) { const [r, h] = pts[i + j], [nr, ny] = nrm(i, j); for (let q = 0; q <= n; q++) { const a = a0 + q / n * arc, ca = Math.cos(a), sa = Math.sin(a); put(x + ca * r * s, y + h * s, z - sa * r * s * fz, f * ca * nr, f * ny, -f * sa * nr); } }
        for (let q = 0; q < n; q++) { const a = base + q, b = a + 1, e = b + n + 1, d = a + n + 1; o.inside ? I.push(a, e, b, a, d, e) : I.push(a, b, e, a, e, d); }
      }
      return S;
    },
    // a round bar from point a to point b, r0 thick at a and r1 at b, closed at both ends
    tube(a, b, r0, r1, c, n = 8) {
      col.set(c); const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]) || 1, w = d.map(q => q / L), h = Math.abs(w[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
      let u = [h[1] * w[2] - h[2] * w[1], h[2] * w[0] - h[0] * w[2], h[0] * w[1] - h[1] * w[0]]; const ul = Math.hypot(u[0], u[1], u[2]); u = u.map(q => q / ul); const t = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]], base = v, ends = [[], []];
      [[a, r0], [b, r1]].forEach(([p, r], j) => { for (let i = 0; i <= n; i++) { const q = i / n * TAU, cq = Math.cos(q), sq = Math.sin(q), nx = u[0] * cq + t[0] * sq, ny = u[1] * cq + t[1] * sq, nz = u[2] * cq + t[2] * sq; put(p[0] + nx * r, p[1] + ny * r, p[2] + nz * r, nx, ny, nz); if (i < n) ends[j].push([p[0] + nx * r, p[1] + ny * r, p[2] + nz * r]); } });
      for (let i = 0; i < n; i++) { const e = base + i, f = e + 1, g = f + n + 1, q = e + n + 1; I.push(e, f, g, e, g, q); }
      if (r0 > .01) S.poly(ends[0], c, w.map(q => -q)); if (r1 > .01) S.poly(ends[1], c, w); return S;
    },
    // a flat blind arch standing on (x, y, z) and looking along ry (0: towards +z), w wide and h high. o.round: a round head; o.sp: where the curve starts, as a share of h
    arch(x, y, z, w, h, ry, c, o = {}) {
      const cs = Math.cos(ry), sn = Math.sin(ry), at = (a, b) => [x + a * cs, y + b, z - a * sn], sp = o.sp ?? .62, m = o.round ? 5 : 4, pts = [at(-w / 2, 0), at(w / 2, 0)];
      const curve = q => o.round ? [Math.cos(q * PI / 2) * w / 2, h * sp + Math.sin(q * PI / 2) * h * (1 - sp)] : [(1 - q * q) * w / 2, (1 - q) * (1 - q) * h * sp + 2 * q * (1 - q) * h * (sp + (1 - sp) * .74) + q * q * h];
      for (let i = 0; i <= m; i++) pts.push(at(...curve(i / m))); for (let i = m - 1; i >= 0; i--) { const [a, b] = curve(i / m); pts.push(at(-a, b)); }
      return S.poly(pts, c, [sn, 0, cs]);
    },
    add(k, m = 'smooth') { if (!v) return k; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return k.add(g, 0, 0, 0, 1, 1, 1, '#ffffff', m); }
  };
  return S;
}
// profiles for lathe(), one unit wide unless said otherwise
const orb = (r, rv = r, m = 6, half) => Array.from({ length: m + 1 }, (_, i) => { const q = i / m * (half ? PI / 2 : PI); return half ? [Math.cos(q) * r, Math.sin(q) * rv] : [Math.sin(q) * r, rv - Math.cos(q) * rv]; });   // a ball r wide and 2 rv high, or its upper half
const scale = (pts, s, sy = s, y0 = 0) => pts.map(([r, y]) => [r * s, y * sy + y0]);
const FINIAL = [[.5, 0], [.5, .16], [.16, .3], [.62, .62], [.62, .82], [.16, 1.1], [.3, 1.3], [.1, 1.52], [0, 2.2]];   // a plain stone pinnacle
const BULB = [[.74, 0], [.86, .1], [.96, .25], [1, .42], [.98, .6], [.9, .8], [.76, 1], [.58, 1.17], [.38, 1.3], [.2, 1.39], [.07, 1.45], [0, 1.5]];   // the swelling dome of the Deccan, radius 1
const URN = [[.5, 0], [.5, .12], [.18, .26], [.18, .42], [.6, .7], [.66, 1], [.48, 1.22], [.3, 1.3], [.36, 1.4], [.12, 1.56], [0, 1.8]];
const FACES = [[0, 1], [1, 0], [0, -1], [-1, 0]];   // the outward directions of four faces: south (towards the visitor), east, north, west
const weather = (c, t = .18) => mix(c, '#6b6a58', t);   // old stone: greyer and darker
const SOIL = '#5d4a36', MARBLE = '#efe9de';
// What the row itself says it is. g.has() also fires on a passing mention ("near the samadhi of ...", "kept by the Archaeological Survey"), so every choice that
// would be wrong then asks the NAME, and the first words of the description only when the name has none of the words asked about.
const says = (g, ...w) => g.named(...w) || g.opens(...w);
// the same for rival readings: one true/false per list of words; when the name settles any of them, the description is not asked
const told = (g, ...lists) => { const n = lists.map(w => g.named(...w)); return n.some(Boolean) ? n : lists.map(w => g.opens(...w)); };

// ---- private: pieces that several scenes share ----
// walls round a rectangle w by d centred on (x, z), drawn into batch B, with a gap in the middle of the south side for a gatehouse (0: none). Nobody walks through them.
function court(k, B, x, z, w, d, h, c, gap = 0, t = .8) {
  const X0 = x - w / 2, X1 = x + w / 2, Z0 = z - d / 2, Z1 = z + d / 2, cc = lt(c, .14), run = (cx, cz, a, b) => { B.box(cx, 0, cz, a, h, b, c).box(cx, h, cz, a + .24, .16, b + .24, cc); k.block(cx, cz, a, b, 0, h + .2); };
  run(x, Z0, w + t, t); run(X0, z, t, d - t); run(X1, z, t, d - t);
  if (!gap) run(x, Z1, w + t, t); else for (const q of [-1, 1]) { const e0 = x + q * gap / 2, e1 = x + q * (w + t) / 2; run((e0 + e1) / 2, Z1, Math.abs(e1 - e0), t); }
}
// a small domed kiosk s metres across on n slender pillars, as stand on roofs and gate tops (1.5 s high)
function kiosk(S, x, y, z, s, c, dc = c, n = 4) {
  S.box(x, y, z, s * 1.04, s * .08, s * 1.04, c); for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU; S.lathe(x + Math.cos(a) * s * .5, y + s * .08, z + Math.sin(a) * s * .5, [[s * .05, 0], [s * .04, s * .62]], c, 6); }
  n === 4 ? S.frust(x, y + s * .7, z, s * 1.5, s * 1.5, s * 1.08, s * 1.08, s * .1, c) : S.lathe(x, y + s * .7, z, [[0, 0], [s * .8, 0], [s * .56, s * .1]], c, n, { a: PI / n });
  return S.lathe(x, y + s * .8, z, [[s * .44, 0], [s * .44, s * .08], ...scale(orb(.42, .4, 5, true), s, s, s * .08)], dc, 10).lathe(x, y + s * 1.26, z, scale(FINIAL, s * .1, s * .12), dc, 6);
}
// a carved stone pillar of the western and southern kind: square foot, eight-sided shaft, bracket capital
function carved(S, x, y, z, h, r, c) {
  const d = dk(c, .1); return S.box(x, y, z, r * 2.7, h * .07, r * 2.7, d).box(x, y + h * .07, z, r * 2.1, h * .25, r * 2.1, c).lathe(x, y + h * .32, z, [[r * 1.05, 0], [r, h * .4]], c, 8, { a: PI / 8 }).box(x, y + h * .72, z, r * 2.1, h * .12, r * 2.1, c)
    .frust(x, y + h * .84, z, r * 2.1, r * 2.1, r * 4.6, r * 2.3, h * .09, d).frust(x, y + h * .84, z, r * 2.1, r * 2.1, r * 2.3, r * 4.6, h * .09, d).box(x, y + h * .93, z, r * 3.3, h * .07, r * 3.3, c);
}
// a pierced stone screen w wide and h high at (x, z), looking along ry: a dark field behind a pale lattice
function jali(S, x, y, z, w, h, ry, c, dark) {
  const cs = Math.cos(ry), sn = Math.sin(ry); S.box(x, y, z, w, h, .12, c, ry).box(x, y + h * .1, z, w * .86, h * .8, .15, dark, ry);
  for (let i = 1; i < 5; i++) { const u = (i / 5 - .5) * w * .86; S.box(x + u * cs, y + h * .1, z - u * sn, .06, h * .8, .19, c, ry); } for (let j = 1; j < 6; j++) S.box(x, y + h * (.1 + .8 * j / 6) - .03, z, w * .86, .06, .19, c, ry); return S;
}
// a well: a round stone kerb, two posts and a beam with a pulley
function well(k, S, x, z, c, r = 1.15) {
  S.lathe(x, 0, z, [[r, 0], [r, .8], [r - .28, .8], [r - .28, .25]], c, 16).lathe(x, 0, z, [[r - .28, .3], [0, .3]], '#1d2b30', 16);
  for (const q of [-1, 1]) S.box(x + q * (r + .05), 0, z, .2, 2.3, .2, dk(c, .1)); S.box(x, 2.3, z, 2 * r + .7, .16, .2, '#6a4d34').tube([x, 2.05, z - .12], [x, 2.05, z + .12], .16, .16, '#3d3a36', 10);
  k.block(x, z, 2 * r + .3, 2 * r, 0, 2.3); return S;
}
// a tree on a round masonry platform, where people sit in the shade
function treeSeat(k, g, S, x, z, r, c, s = 1.2) {
  S.lathe(x, 0, z, [[r, 0], [r, .5], [r - .45, .5]], c, 18).lathe(x, 0, z, [[r - .45, .47], [0, .47]], SOIL, 18); k.block(x, z, r * 1.7, r * 1.7, 0, .5); g.keep(x, z, r + 1.2);
  const kind = g.set.trees.includes('tree') ? 'tree' : g.set.trees[0]; if (kind) k.scatter(kind, [[x, .45, z, kind === 'bush' ? 1.6 : s, g.r() * 6]]); return S;
}

// ---- tomb: a domed mausoleum on a platform in a walled garden, with a gateway facing it. The form follows the region. ----
function tomb(k, p, g) {
  if (says(g, 'samadhi', 'samadhis')) return chhatri(k, p, g);   // the row itself says it is a samadhi
  if (says(g, 'cemetery', 'cemeteries', 'graveyard', 'burial ground')) return cemetery(k, p, g);   // "Dutch Tombs": a burial ground, not one mausoleum
  const st = g.style, set = g.set, s = g.size, sd = g.chance(.5) ? 1 : -1, big = s > .62, mid = s > .3;
  const form = st.key === 'deccan' || st.key === 'dravida' ? 'deccan' : st.key === 'bengal' ? 'bengal' : p.st === 'Gujarat' ? 'guj' : 'north';
  const a = 4.4 + s * 4.8, ph = form === 'guj' ? (big ? 1.5 : mid ? 1.1 : .7) : big ? 3 : mid ? 1.8 : .9, tr = form === 'guj' ? (big ? 4 : mid ? 3.2 : 2.6) : big ? 7 : mid ? 4.6 : 3.2, pw = a + tr;   // half-width of the tomb, height of its platform, the terrace round it
  const h = form === 'deccan' ? a * 1.75 + 1.6 : form === 'guj' ? 4.3 + s * 1.3 : form === 'bengal' ? a * .95 + 1.2 : a * 1.25 + 1.6, rd = form === 'deccan' ? a * .7 : form === 'guj' ? (mid ? a * .54 : a * .84) : form === 'bengal' ? a * .82 : a * .76;
  const Ht = ph + h + (form === 'deccan' ? a * .22 + rd * 1.6 : form === 'guj' ? .9 + rd : form === 'bengal' ? 1.2 + rd * .85 : a * .3 + rd * 1.5);   // the whole height: the start is set back by it, so that the tomb fills about half the view
  const dS = Math.max(Ht * (form === 'bengal' ? 1.6 : 1.35) + 8, pw + ph * 1.55 + (form === 'guj' ? 19 : 25)), dN = pw + 9 + s * 9, GW = pw + 11 + s * 8, zS = (dS + dN) / 2, cz = zS - dS, R = Math.max(58, Math.round(Math.hypot(GW, zS) + 20));
  const C = form === 'deccan' ? weather(mix(st.stone, st.plaster, g.rg(.05, .3)), .1) : form === 'north' ? mix(st.stone, st.trim, g.rg(.2, .6)) : form === 'bengal' ? mix(st.stone, '#8a5a44', .35) : st.stone, B = form === 'deccan' ? st.stone : dk(C, .07), L = form === 'bengal' ? dk(C, .22) : lt(C, .3), dark = dk(C, .6);
  const D = form === 'north' ? (g.chance(.6) ? lt(st.plaster, .4) : weather(st.plaster, .22)) : form === 'deccan' ? mix(C, st.plaster, .6) : form === 'guj' ? weather(lt(C, .1), .14) : mix(C, '#7d7468', .55);
  const W = sculpt(), M = sculpt(), green = mix(set.grass, '#5f9a3c', .45);
  // the walled garden and its gatehouse
  const wh = big ? 3.4 : mid ? 2.8 : 2.1, gw = big ? 4.6 : mid ? 3.6 : 2.8, gW = gw + (big ? 9 : mid ? 6 : 3.6), gH = big ? 10.5 : mid ? 7.6 : 4.8, gD = big ? 5 : mid ? 3.6 : 2.2, zG = zS - gD / 2;
  court(k, W, 0, 0, 2 * GW, 2 * zS, wh, B, gW); k.arch(0, 0, zS, gW, gH, gD, gw, gH * .68, C, { trim: L, ts: big ? 1.5 : 1 });
  M.box(0, gH, zS, gW + .5, .3, gD + .5, L).box(0, gH + .3, zS, gW - .4, .55, gD - .2, C);
  if (mid) for (const q of [-1, 1]) { const x = q * (gw / 2 + (gW - gw) / 4); for (const f of [-1, 1]) for (const [y0, hh] of [[.5, gH * .3], [gH * .46, gH * .26]]) M.arch(x, y0, zS + f * (gD / 2 + .03), (gW - gw) * .3, hh * 1.1, f > 0 ? 0 : PI, L).arch(x, y0 + .06, zS + f * (gD / 2 + .06), (gW - gw) * .25, hh, f > 0 ? 0 : PI, dark); }
  if (form === 'north' && mid) for (const q of [-1, 1]) kiosk(M, q * (gW / 2 - 1.3), gH + .85, zS, big ? 2.3 : 1.8, C, D);
  if (form === 'deccan') for (const q of [-1, 1]) for (const f of [-1, 1]) M.lathe(q * gW / 2, 0, zS + f * gD / 2, [[.34, 0], [.34, gH + .9], [.5, gH + 1], [.5, gH + 1.2], [.3, gH + 1.3]], C, 8).lathe(q * gW / 2, gH + 1.3, zS + f * gD / 2, scale(BULB, .42), D, 8);
  g.path([[0, R - 8], [0, zS + gD / 2]], gw - .4);
  // the platform
  const y = g.plinth(0, cz, 2 * pw, 2 * pw, ph, B, { steps: 'S', sw: big ? 8 : mid ? 5.6 : 4 }), zP = cz + pw + ph * 1.55, top = y + h, t = Math.max(1.1, a * .2);
  g.patch(0, cz, 2 * pw - .6, 2 * pw - .6, st.pave, 'pave', y + .04);
  if (mid) { const n = Math.floor((2 * pw - 2) / 3.2), sp = (2 * pw - 2) / n; for (const [nx, nz] of FACES) for (let i = 0; i < n; i++) { const u = -pw + 1 + sp * (i + .5); if (nz === 1 && Math.abs(u) < (big ? 5.6 : 4.4)) continue; M.arch(nz * u + nx * (pw + .04), .25, cz - nx * u + nz * (pw + .04), sp * .62, ph - .6, Math.atan2(nx, nz), dark); } }
  if (big) for (const [nx, nz] of FACES) for (const q of [-1, 1]) { const l = nz === 1 ? pw - 4.4 : pw, u = nz === 1 ? q * (4.4 + l / 2) : q * pw / 2, x = nz * u + nx * (pw - .25), z = cz - nx * u + nz * (pw - .25); M.box(x, y, z, nx ? .3 : l, .8, nx ? l : .3, L); k.block(x, z, nx ? .3 : l, nx ? l : .3, y, y + 1.2); }
  // the tomb: four walls round one chamber, the doorway on the south face
  const P = (nx, nz, u, o) => [nz * u + nx * (a + o), cz - nx * u + nz * (a + o)];
  const panel = (nx, nz, u, y0, w, hh) => { const ry = Math.atan2(nx, nz), [x1, z1] = P(nx, nz, u, .03), [x2, z2] = P(nx, nz, u, .06); M.arch(x1, y0 - hh * .02, z1, w * 1.2, hh * 1.1, ry, L).arch(x2, y0, z2, w, hh, ry, dark); };
  const walls = (ow, oh, ts) => { k.arch(0, y, cz + a - t / 2, 2 * a, h, t, ow, oh, C, { trim: L, ts }); k.box(0, y, cz - a + t / 2, 2 * a, h, t, C, 'wall'); for (const q of [-1, 1]) k.box(q * (a - t / 2), y, cz, t, h, 2 * a - 2 * t, C, 'wall'); };
  const battlements = ms => { for (const [nx, nz] of FACES) { const [x1, z1] = P(nx, nz, -a + .2, -.3), [x2, z2] = P(nx, nz, a - .2, -.3); k.merlons(x1, z1, x2, z2, top, C, ms); } };
  let stone = true, in3 = [-sd * Math.min(1.4, a * .3), cz + a - t - 1.2];
  if (form === 'north') {
    const ow = a * .6, oh = h * .6, fw = a * .11, e = ow / 2 + fw * 1.6, ft = h + a * .2; walls(ow, oh, a / 5);
    for (const [nx, nz] of FACES) { const ry = Math.atan2(nx, nz);
      for (const q of [-1, 1]) { const [x, z] = P(nx, nz, q * e, .1); M.box(x, y, z, fw, ft, .34, C, ry).lathe(x, y + ft, z, scale(FINIAL, fw * .9, fw * .7), L, 6); }   // the tall frame of the middle arch
      const [bx, bz] = P(nx, nz, 0, .1), [lx, lz] = P(nx, nz, 0, .28); M.box(bx, y + oh + a * .1, bz, 2 * e - fw, ft - oh - a * .1, .3, C, ry).box(lx, y + oh + a * .26, lz, 2 * e - fw * 2.4, a * .1, .04, L, ry);
      if (nz !== 1) panel(nx, nz, 0, y, ow, oh);
      for (const q of [-1, 1]) for (const [y0, hh] of [[.4, h * .33], [h * .5, h * .3]]) panel(nx, nz, q * (e + fw / 2 + a) / 2, y + y0, (a - e - fw / 2) * .6, hh);
    }
    M.box(0, top - .3, cz, 2 * a + .7, .3, 2 * a + .7, L); battlements(a / 5.5);
    k.cyl(0, top, cz, rd * 1.07, a * .3, C, 'wall', { s: 16 }); M.lathe(0, top + a * .3 - .06, cz, [[rd * 1.07, 0], [rd * 1.15, .1], [rd * 1.15, .26], [rd, .3]], L, 20);
    k.dome(0, top + a * .3 + .2, cz, rd, D, { h: 1.02, onion: .1, f: .3 });
    if (mid) for (const qx of [-1, 1]) for (const qz of [-1, 1]) kiosk(M, qx * a * .72, top, cz + qz * a * .72, a * .36, C, D);
  } else if (form === 'deccan') {
    const n = mid ? 5 : 3, bay = 2 * a * .94 / n, ow = bay * .7, oh = h * .36, y2 = y + h * .47, tw = a * .09; walls(ow, oh, a / 6);
    for (const [nx, nz] of FACES) { const ry = Math.atan2(nx, nz);
      for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * bay; if (!(nz === 1 && u === 0)) panel(nx, nz, u, y + .05, ow, oh); panel(nx, nz, u, y2 + .6, ow * .8, h * .27); }
      const [sx, sz] = P(nx, nz, 0, .1), [cx, c2] = P(nx, nz, 0, .16); M.box(sx, y2, sz, 2 * a + .5, .28, .36, L, ry).box(cx, top - .36, c2, 2 * a + .8, .36, .5, L, ry);
    }
    M.box(0, top - .3, cz, 2 * a - .2, .3, 2 * a - .2, dk(C, .15)); battlements(a / 7);
    for (const qx of [-1, 1]) for (const qz of [-1, 1]) M.lathe(qx * a, y, cz + qz * a, [[tw, 0], [tw, h + .2], [tw * 1.5, h + .35], [tw * 1.5, h + .6], [tw * .9, h + .7], [tw * .9, h + a * .42]], C, 8, { a: PI / 8 }).lathe(qx * a, y + h + a * .42, cz + qz * a, scale(BULB, tw * 1.7), D, 8);
    const yd = top + a * .22; k.cyl(0, top, cz, rd * .86, a * .22, C, 'wall', { s: 16 });
    for (let i = 0; i < 16; i++) { const q = (i + .5) / 16 * TAU, cx = Math.cos(q), sx = Math.sin(q), wb = rd * .15, at = (r, w, yy) => [cx * r - sx * w, yy, cz + sx * r + cx * w]; M.poly([at(rd * .84, -wb, yd - .08), at(rd * .84, wb, yd - .08), at(rd * 1.0, wb * 1.15, yd + rd * .2), at(rd * 1.07, 0, yd + rd * .42), at(rd * 1.0, -wb * 1.15, yd + rd * .2)], lt(D, .1), [cx, .3, sx]); }   // the ring of petals the dome rises from
    k.lathe(0, yd, cz, BULB, D, 'smooth', 24, rd); k.lathe(0, yd + rd * 1.47, cz, FINIAL, '#e2aa36', 'gold', 8, rd * .16);
  } else if (form === 'guj') {
    const nP = mid ? 6 : 4, bay = 2 * a / (nP - 1), pr = .2 + s * .08, ai = mid ? bay * 1.5 : a; stone = false; in3 = [0, cz + a - (mid ? bay / 2 : 1.1)];
    for (let i = 0; i < nP; i++) for (let j = 0; j < nP; j++) if (i === 0 || j === 0 || i === nP - 1 || j === nP - 1 || (mid && (i === 1 || i === 4 || j === 1 || j === 4) && i > 0 && i < 5 && j > 0 && j < 5)) { const x = -a + i * bay, z = cz - a + j * bay; carved(M, x, y, z, h - .3, pr, C); k.block(x, z, pr * 2.3, pr * 2.3, y, top); }
    for (const [nx, nz] of FACES) for (let i = -1; i <= 1; i++) { if (nz === 1 && i === 0) continue; const x = nz * i * bay + nx * ai, z = cz - nx * i * bay + nz * ai; jali(M, x, y, z, bay - pr * 2.2, h - 1.1, Math.atan2(nx, nz), lt(C, .14), dk(C, .45)); k.block(x, z, nz ? bay : .3, nz ? .3 : bay, y, top); }
    M.box(0, top - .3, cz, 2 * a + .5, .34, 2 * a + .5, L).frust(0, top - .02, cz, 2 * a + 2.4, 2 * a + 2.4, 2 * a + .8, 2 * a + .8, .26, C);
    for (const [nx, nz] of FACES) { const [x, z] = P(nx, nz, 0, -.05); M.box(x, top + .04, z, 2 * a + .4, .5, .3, C, Math.atan2(nx, nz)); }
    if (mid) for (const qx of [-1, 1]) for (const qz of [-1, 1]) M.lathe(qx * (a - bay / 2), top + .04, cz + qz * (a - bay / 2), [[bay * .38, 0], [bay * .38, .3], ...scale(orb(.36, .3, 5, true), bay, bay, .3)], D, 12);
    k.cyl(0, top + .04, cz, rd * 1.08, .9, C, 'wall', { s: 8, ry: PI / 8 }); k.dome(0, top + .9, cz, rd, D, { h: .82, onion: .03, f: .22 });
  } else {
    const ow = a * .42, oh = h * .5, bow = a * .16, tw = a * .13; walls(ow, oh, a / 6);
    for (const [nx, nz] of FACES) { const ry = Math.atan2(nx, nz);
      for (const q of [-1, 0, 1]) { if (!(nz === 1 && q === 0)) panel(nx, nz, q * a * .58, y + .05, ow, oh); if (q) { const [x, z] = P(nx, nz, q * a * .29, .05); M.box(x, y, z, a * .09, h - .2, .16, L, ry); } }
      for (const f of [.62, .8]) { const [x, z] = P(nx, nz, 0, .05); M.box(x, y + h * f, z, 2 * a + .1, .2, .14, L, ry); }
      for (let i = 0; i < 9; i++) { const u = (i - 4) / 4.5, e = bow * (1 - u * u), [x, z] = P(nx, nz, u * a, -.3), [x2, z2] = P(nx, nz, u * a, -.2); W.box(x, top - .2, z, 2 * a / 9 + .04, e + .5, .7, C, ry); M.box(x2, top + e + .3, z2, 2 * a / 9 + .06, .16, 1, L, ry); }   // the curved cornice, in nine short lengths
    }
    M.box(0, top - .3, cz, 2 * a - .2, .3, 2 * a - .2, dk(C, .15));
    for (const qx of [-1, 1]) for (const qz of [-1, 1]) M.lathe(qx * a, y, cz + qz * a, [[tw, 0], [tw, h + .5], [tw * 1.3, h + .6], [tw * 1.3, h + .8], [tw * 1.05, h + .8], ...scale(orb(tw * 1.05, tw * .8, 4, true), 1, 1, h + .8)], C, 8, { a: PI / 8 });
    k.cyl(0, top, cz, rd * 1.06, 1.2, C, 'wall', { s: 8, ry: PI / 8 }); k.dome(0, top + 1.2, cz, rd, D, { h: .85, onion: 0, f: .2, m: 'wall' });
  }
  if (stone) { const ri = a - t - .1; k.add(new T.SphereGeometry(ri, 20, 8, 0, TAU, 0, PI / 2), 0, top - .3 - ri * .5, cz, 1, .5, 1, lt(C, .22), 'two'); }   // the vault seen from inside
  const cw = Math.min(1.5, a * .26), fl = stone ? 2 * a - 2 * t : 2 * a + .4; M.box(0, y, cz, fl, .08, fl, dk(st.pave, .12)).box(0, y + .08, cz, cw * 1.7, .22, cw * 3, lt(C, .2)).box(0, y + .3, cz, cw, .5, cw * 2.1, MARBLE).box(0, y + .8, cz, cw * .72, .16, cw * 1.7, MARBLE);
  k.block(0, cz, cw * 1.7, cw * 3, y, y + 1); k.light(0, y + Math.min(h * .55, 4.2), cz, '#ffd9a5', 50 + s * 60, 2 * a + 10);
  // the garden: the walk from the gate to the steps (with a water channel down its middle in the north), the cross walks, the lawns between them
  const wk = big ? 7.5 : mid ? 5.5 : 3.2, wc = mid ? wk * .6 : 0, chan = form === 'north' && mid, tank = mid, zc = (zG + zP) / 2, Lc = zG - zP - 15, fx = sd * (pw + (GW - pw) * .52), fz = cz + pw + 5 + (zS - cz - pw) * .22;
  g.pave(0, zc, wk, zG - zP).pave(0, cz, 2 * pw + 5, 2 * pw + 5).lawn(0, (cz - wc / 2 - .6 - zS + 1.4) / 2, 2 * GW - 2.6, cz - wc / 2 - .6 + zS - 1.4, green); if (chan) g.pond(0, zc - 1.5, big ? 1.5 : 1.1, Lc, { kerb: L, kt: .25, kh: .14 });
  if (mid) for (const q of [-1, 1]) g.pave(q * (pw + 2.5 + GW - .4) / 2, cz, GW - .4 - pw - 2.5, wc);
  for (const q of [-1, 1]) { const x0 = wk / 2 + .7, x1 = GW - 1.3, z0 = cz + wc / 2 + .6, z1 = zS - 1.4, b0 = q === sd ? fz + 6.6 : cz + pw + 5, b1 = z1 - (q === sd ? 2 : 6); g.lawn(q * (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, green); if (b1 - b0 > 3) g.bed(q * (x0 + 2.3), (b0 + b1) / 2, 1.6, b1 - b0, Math.round((b1 - b0) * (mid ? .8 : .5)) + 2); }
  // something to find in the garden: a tank or a well on one side, a small pavilion on the other, an old tree with a seat
  if (tank) { g.pond(fx, fz, 6, 6, { kerb: B, lilies: set.dry ? 0 : 5 }); g.pave(fx, fz + 4.6, 5, 2.2); } else well(k, M, fx, fz, B);
  g.path([[sd * wk / 2, fz + 4.6], [fx - sd * (tank ? 2.5 : 2.2), fz + (tank ? 4.6 : 0)]], 1.8);
  treeSeat(k, g, W, -sd * (pw + (GW - pw) * .5), cz + pw + 9, 2.1, B);
  if (mid) { const x = -sd * (GW - 4.6), fy = .45; W.box(x, 0, cz, 6.4, fy, 8.4, B); k.floor(x, cz, 6.4, 8.4, fy); for (const qx of [-1, 1]) for (const qz of [-1, 0, 1]) { M.box(x + qx * 2.7, fy, cz + qz * 3.7, .36, 3, .36, C); k.block(x + qx * 2.7, cz + qz * 3.7, .4, .4, fy, 3.6); } M.box(x, fy + 3, cz, 6.8, .3, 8.8, L).frust(x, fy + 3.26, cz, 8, 10, 6.9, 8.9, .24, C).box(x, fy + 3.5, cz, 6.6, .4, 8.6, C); }
  g.bench(sd * (wk / 2 + 1.1), zc + 4, -sd * PI / 2).bench(-sd * (wk / 2 + 1.1), zc - 5, sd * PI / 2).board(-sd * (wk / 2 + 2.6), zG - 3.4, sd * .5);
  g.lampPost(-(wk / 2 + .5), zG - 1.2, 4.2, { light: 1 }).lampPost(wk / 2 + .5, zG - 1.2, 4.2, { light: 1 }); if (mid) g.lampPost(-(wk / 2 + .5), zP + 2).lampPost(wk / 2 + .5, zP + 2);
  W.add(k, 'wall'); M.add(k, 'smooth');
  g.avenue(0, zG - 8, zP + 6, big ? 9 : 7.5, { kind: set.flora === 'palm' && form !== 'north' ? 'palm' : 'cypress', half: Math.max(8, wk / 2 + 4.6) });
  g.trees(8 + Math.round(s * 8), pw + 7, GW + 6, { z: cz + 6 }).trees(22, Math.hypot(GW, zS) * .8, R + 30).scatter('bush', 10, pw + 5, R - 4).birds(5, { z: cz, y: Ht + 8 });
  const north = form === 'north', TXT = {
    north: ['A tomb of this kind usually stands on a stone platform, with one tall pointed arch in the middle of each face and a dome over the single chamber.', mid ? 'Garden tombs of the Mughal age were usually set in a walled garden cut in four by paths and water channels, a plan known as charbagh.' : 'Smaller tombs often stand in a plain walled garden with a well and a few old trees. The grander ones have a garden cut in four by water channels.'],
    deccan: ['Tombs of the Deccan sultans usually stand tall and square, their walls lined with rows of blind arches, under a bulb-shaped dome that rises from a ring of stone petals.', 'Such tombs usually stand on a raised terrace in open ground or in a garden, often with others of the same family close by.'],
    guj: ['The old tombs of Gujarat are usually built with pillars and beams where tombs further north use arches, and are closed with pierced stone screens.', 'The dome of such a tomb is usually low and rests on a ring of pillars, with a deep stone eave to throw off the rain and the sun.'],
    bengal: ['Old tombs in Bengal are usually built of brick, with a gently curved cornice that copies the bamboo roof of a village hut.', 'Brick weathers fast in this wet country, so tombs like this often stand among tanks and old trees with their plaster long gone.']
  }[form];
  return {
    R, ground: set.ground,
    ...g.stops([g.at(sd * (chan ? wk / 2 - 1 : .6), zP + (zG - zP) * .42, 0, cz, y + h * .62), g.at(0, zP + 1.3, 0, cz + a, y + h * .52), [in3[0], in3[1], 0, y + .9, cz - a * .3], g.at(fx + sd * 2.6, Math.min(fz + 6.4, zS - 3.4), 0, cz, y + h * .7)], g.at(0, zG - 4.6, 0, cz, y + h * .5)),
    see: g.tell(['The garden walk', ['The platform', TXT[0]], ['The chamber', 'The stone in the middle is a cenotaph, a marker: in tombs like this the grave itself usually lies below the floor. It is drawn plain, because this map does not know what is carved on the real one.'],
      [tank ? 'The tank' : 'The well', TXT[1]]])
  };
}

// ---- tomb:chhatri: the royal cenotaphs of the west and the centre (open domed pavilions on a platform, beside a tank), or a samadhi: a small platform shrine under trees ----
function chhatri(k, p, g) {
  const st = g.style, set = g.set, s = g.size, sd = g.chance(.5) ? 1 : -1, [isCh, isSam] = told(g, ['chhatri', 'chhatris', 'chatri', 'chatris', 'chhatardi', 'cenotaph', 'cenotaphs'], ['samadhi', 'samadhis']), royal = isCh || !isSam;
  const W = sculpt(), M = sculpt(), marble = g.chance(royal ? .35 : .7), C = marble ? MARBLE : st.stone, B = marble ? st.stone : dk(st.stone, .08), L = lt(C, .25), D = marble ? lt(MARBLE, .3) : weather(lt(st.stone, .12), .1);
  // the chief pavilion: n carved pillars in a ring of radius r under a deep eave and a dome, on a low base with two steps
  const pavilion = (x, y, z, r, n, hp) => {
    M.lathe(x, y, z, [[r + 1.2, 0], [r + 1.2, .22], [r + .7, .22], [r + .7, .44], [0, .44]], C, n, { a: PI / n }); k.floor(x, z, 2 * r + 2.2, 2 * r + 2.2, y + .22); k.floor(x, z, 2 * r + 1.2, 2 * r + 1.2, y + .44);
    for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; carved(M, px, y + .44, pz, hp, r * .075, C); k.block(px, pz, r * .2, r * .2, y, y + hp + .6); }
    const ye = y + .44 + hp, rr = r + .25; M.lathe(x, ye, z, [[rr - .5, 0], [rr + .15, 0], [rr + .15, .3], [rr - .5, .3]], L, n, { a: PI / n }).lathe(x, ye + .3, z, [[rr - .3, -.02], [rr + 1.3, -.02], [rr + .2, .34]], C, n, { a: PI / n }).lathe(x, ye + .3, z, [[rr - .1, .3], [rr - .1, .9], [rr - .25, .9]], C, n, { a: PI / n });
    M.lathe(x, ye + 1.2, z, orb(rr - .3, (rr - .3) * .82, 7, true), D, 20).lathe(x, ye + .3, z, orb(rr - .55, (rr - .55) * .9, 6, true), lt(C, .1), 16, { inside: 1 }).lathe(x, ye + 1.2 + (rr - .3) * .8, z, scale(FINIAL, r * .17, r * .2), D, 8);
    return ye + 1.2 + (rr - .3) * .82 + r * .44;
  };
  if (royal) {
    const big = s > .55, n = 2 + Math.round(s * 4), r = 2.8 + s * 1.8, hp = 3.3 + s * 1.3, th = 1.2 + s * 1.3, tw = 17 + n * 4.6, td = 12.5 + s * 4.5, cz = -15, R = Math.round(58 + s * 10), zt = cz + td / 2, sw = 5 + s * 2;
    const y = g.plinth(0, cz, tw, td, th, B, { steps: 'S', sw }), zP = zt + th * 1.55, top = pavilion(0, y, cz, r, big ? 12 : 8, hp);
    g.patch(0, cz, tw - .5, td - .5, st.pave, 'pave', y + .04); M.box(0, y + .44, cz, 1.5, .28, 1.5, lt(C, .15)).box(0, y + .72, cz, 1, .12, 1, MARBLE); k.block(0, cz, 1.5, 1.5, y, y + 1);   // a plain memorial slab where the image or the footprints would be
    for (let i = 0; i < n; i++) { const q = i % 2 ? 1 : -1, x = q * (r + 4.4 + Math.floor(i / 2) * 4.6), z = cz + (i % 4 < 2 ? 0 : -1.2), ss = 2.6 + g.r() * .9; M.box(x, y, z, ss * 1.25, .36, ss * 1.25, C); kiosk(M, x, y + .36, z, ss, C, D, i % 4 < 2 ? 4 : 8); M.box(x, y + .36 + ss * .08, z, ss * .3, .2, ss * .3, MARBLE); k.block(x, z, ss * 1.25, ss * 1.25, y, y + 2.4); }
    for (const [nx, nz] of FACES) { const n2 = Math.floor(((nx ? td : tw) - 2) / 3), sp = ((nx ? td : tw) - 2) / n2; for (let i = 0; i < n2; i++) { const u = -(nx ? td : tw) / 2 + 1 + sp * (i + .5), o = (nx ? tw : td) / 2 + .04; if (nz === 1 && Math.abs(u) < sw / 2 + 1.2) continue; M.arch(nz * u + nx * o, .2, cz - nx * u + nz * o, sp * .6, th - .5, Math.atan2(nx, nz), dk(B, .5)); } }
    // the tank in front of the platform, to one side of the way in, and a second, older terrace on the other side
    const pwd = 13 + s * 7, pd = 11 + s * 5, px = sd * (pwd / 2 + 3.4), pz = zP + 5.5 + pd / 2, kx = px + sd * (pwd / 2 + 4.9), kz = pz + pd / 2 + 4.9, x2 = -sd * (tw / 2 + 9), z2 = cz + 2.5;
    g.pond(px, pz, pwd, pd, { kerb: B, kt: .7, kh: .35, lilies: set.dry ? 0 : 7 }); g.pave(px, pz, pwd + 5.6, pd + 5.6).pave(0, zP + 1.6, sw + 6, 3.2).path([[0, R - 9], [0, zP]], 3.6);
    M.box(kx, 0, kz, 3.4, .4, 3.4, C); kiosk(M, kx, .4, kz, 2.7, C, D, 8); k.block(kx, kz, 3.4, 3.4, 0, 2.6);
    if (s > .3) { const y2 = g.plinth(x2, z2, 9.5, 9.5, .9, B, { steps: 'S', sw: 3.2 }); pavilion(x2, y2, z2, 2.4, 8, 3); M.box(x2, y2 + .44, z2, 1.1, .3, 1.1, MARBLE); k.block(x2, z2, 1.1, 1.1, y2, y2 + 1); g.path([[-sd * 1.6, zP + 1.6], [x2, zP + 1.6], [x2, z2 + 4.75 + 1.4]], 2); }
    treeSeat(k, g, W, -sd * 13.5, zP + (s > .3 ? 8 : 3), 2.3, B); g.bench(-sd * 3.4, zP + 8.5, sd * PI / 2).bench(px, pz + pd / 2 + 2, PI).board(-sd * 6, zP + 5.6, sd * .7).lampPost(-(sw / 2 + 1.2), zP + .8, 4.2, { light: 1 }).lampPost(sw / 2 + 1.2, zP + .8, 4.2, { light: 1 });
    k.light(0, y + 2.6, cz, '#ffd9a5', 30, 14); W.add(k, 'wall'); M.add(k, 'smooth');
    g.trees(16 + Math.round(s * 10), 24, R + 30, { ok: (x, z) => z < cz - td / 2 - 4 || Math.abs(x) > tw / 2 + 14 }).scatter('bush', 12, 20, R - 4).birds(6, { z: cz, y: top + 8 });
    if (set.dry) g.rocks(6, 26, R - 6); else g.scatter('grass', 20, 22, R - 3);
    return {
      R, ground: set.ground,
      ...g.stops([g.at(-sd * .5, zP + 9, 0, cz, y + hp * .8), g.at(-sd * 1.2, cz + td / 2 - 1.6, 0, cz, y + hp), [r * .45, cz + r * .5, -r, y + 1.5, cz - r], g.at(px + sd * (pwd / 2 + 1.5), pz + pd / 2 + 1.5, 0, cz, y + hp * .7)], g.at(-sd * .9, zP + 15, 0, cz, y + hp * .75)),
      see: g.tell(['The cenotaphs', ['The platform', 'Royal cenotaphs of this region are usually open pavilions: a dome carried on pillars above a raised platform. The word for them, chhatri, means umbrella.'],
        ['Under the dome', 'A cenotaph is a memorial, not a grave. Pavilions like this were usually raised where a ruler had been cremated, and they stand empty but for a plain stone.'],
        ['The tank', 'Such cenotaphs often stand in a group beside a tank or a river, with a new one added for each generation of a ruling family.']])
    };
  }
  // a samadhi: a low platform under a domed canopy in a railed court, inside a walled grove with an old tree and a rest shelter
  const rc = 8.5 + s * 3, ps = 4.6 + s * 2, R = Math.round(56 + s * 10), cz = -6, y = .75, hp = 3 + s, GW = rc + 14, zS = cz + rc + 14, zN = cz - rc - 11, e = ps / 2 - .36;
  court(k, W, 0, (zS + zN) / 2, 2 * GW, zS - zN, 1.5, B, 5.2); for (const q of [-1, 1]) { W.box(q * 3, 0, zS, 1.1, 2.7, 1.1, B); M.box(q * 3, 2.7, zS, 1.4, .22, 1.4, L).lathe(q * 3, 2.92, zS, scale(URN, .46, .5), L, 10); k.block(q * 3, zS, 1.1, 1.1, 0, 3); }
  g.disc(0, cz, rc).path([[0, R - 9], [0, cz + rc - .5]], 3.2);
  W.box(0, 0, cz, ps + 2.2, .25, ps + 2.2, B).box(0, .25, cz, ps + 1.1, .25, ps + 1.1, B); M.box(0, .5, cz, ps, .25, ps, C).box(0, y, cz, 1.9, .36, 1.2, lt(C, .1)).box(0, y + .36, cz, 1.5, .1, .9, MARBLE);
  k.floor(0, cz, ps + 2.2, ps + 2.2, .25); k.floor(0, cz, ps + 1.1, ps + 1.1, .5); k.floor(0, cz, ps, ps, y); k.block(0, cz, 1.9, 1.2, y, y + 1);
  for (let i = 0; i < 9; i++) M.lathe(-.6 + (i % 5) * .3 + (i > 4 ? .15 : 0), y + .46, cz + (i > 4 ? .18 : -.14), orb(.1, .065, 3), i % 2 ? '#f39a1d' : '#e9b31f', 5);   // marigolds left by visitors
  for (const qx of [-1, 1]) for (const qz of [-1, 1]) { carved(M, qx * e, y, cz + qz * e, hp, .16, C); k.block(qx * e, cz + qz * e, .38, .38, y, y + hp); }
  M.box(0, y + hp, cz, ps + .1, .28, ps + .1, L).frust(0, y + hp + .26, cz, ps + 1.7, ps + 1.7, ps + .2, ps + .2, .28, C).box(0, y + hp + .54, cz, ps - .5, .34, ps - .5, C).lathe(0, y + hp + .88, cz, [[ps * .43, 0], ...scale(orb(.43, .42, 7, true), ps, ps, .12)], D, 18).lathe(0, y + hp + .28, cz, orb(ps * .36, ps * .3, 5, true), lt(C, .1), 14, { inside: 1 }).lathe(0, y + hp + .98 + ps * .41, cz, scale(FINIAL, ps * .075, ps * .1), D, 8);
  const gap = a => Math.abs(a - PI / 2) < .3, ring = (i, m) => { const a = (i + .5) / m * TAU; return [Math.cos(a) * (rc - .4), cz + Math.sin(a) * (rc - .4), a]; };
  for (let i = 0; i < 24; i++) { const [x, z, a] = ring(i, 24), [x2, z2, a2] = ring(i + 1, 24); if (gap(a)) continue; M.box(x, 0, z, .22, .95, .22, C, -a).lathe(x, .95, z, orb(.14, .12, 3), C, 6); if (!gap(a2)) for (const h of [.4, .72]) M.tube([x, h, z], [x2, h, z2], .05, .05, dk(C, .2), 5); }
  for (let i = 0; i < 48; i++) { const [x, z, a] = ring(i, 48); if (!gap(a) || Math.abs(a - PI / 2) > .2) k.block(x, z, 1.3, 1.3, 0, 1); }
  treeSeat(k, g, W, sd * (rc + 6.5), cz - 1, 2.6, B, 1.5); treeSeat(k, g, W, -sd * (rc + 7), cz + 9.5, 1.9, B, 1.1); well(k, M, sd * (GW - 5), zS - 6, B);
  const hx = -sd * (GW - 7), hz = cz - 5; g.pavilion(hx, hz, 8, 5, 2.9, st.plaster, { roof: ['kerala', 'assam', 'himalaya', 'bengal'].includes(st.key) ? 'gable' : 'hip', sq: 1 });
  g.path([[0, cz + rc + 3], [hx + sd * 4.6, hz + 3.4]], 2).path([[0, cz + rc + 3], [sd * (rc + 3.4), cz + 2.5]], 2);
  g.bench(-(rc - 2.2) * .8, cz + (rc - 2.2) * .6, Math.atan2(.8, -.6)).bench((rc - 2.2) * .8, cz + (rc - 2.2) * .6, Math.atan2(-.8, -.6)).bench(hx, hz - .6, 0).board(-sd * 4.4, zS - 2.6, sd * .5).lampPost(-2.7, cz + rc + .9, 4.2, { light: 1 }).lampPost(2.7, cz + rc + .9, 4.2, { light: 1 });
  g.bed(-(rc - 2.8) * .7, cz - (rc - 2.8) * .7, 2.4, 2.4, 7).bed((rc - 2.8) * .7, cz - (rc - 2.8) * .7, 2.4, 2.4, 7);
  W.add(k, 'wall'); M.add(k, 'smooth');
  g.trees(12 + Math.round(s * 6), rc + 4, GW + 4, { z: cz }).trees(20, GW + 8, R + 30).scatter('bush', 12, rc + 3, R - 4).scatter(['grass', 'flower'], 16, rc + 2, GW - 2).birds(5, { z: cz, y: 16 });
  return {
    R, ground: set.ground, label: 'samadhi',
    ...g.stops([g.at(sd * .6, cz + rc + 4.5, 0, cz, 2.6), g.at(sd * 1.5, cz + rc - 2.6, 0, cz, 2.4), g.at(-sd * (ps / 2 + 2.3), cz + .8, 0, cz, 1.4), g.at(hx + sd * 1.2, hz + .6, 0, cz, 2.6)], g.at(0, zS - 4, 0, cz, 2.8)),
    see: g.tell(['The way in', ['The court', 'A samadhi marks the place where a revered person was cremated or laid to rest. It is usually a low platform, often under a small canopy and shaded by old trees.'],
      ['The platform', 'Visitors usually take off their shoes before they come close, walk round the platform and leave flowers. The stone is drawn plain: this map does not know what the real one carries.'],
      ['The rest shelter', 'A shelter like this is where people sit for a while. Such places are usually kept quiet, and photographs are not always welcome.']])
  };
}

// ---- private: old walls, railings, kerb stones, a keeper's cabin ----
// a run of old wall along x or z from (x1, z1) to (x2, z2), t thick, its top broken into steps between h0 and h1 (the same: a whole wall). Returns its greatest height.
function ragged(k, S, g, x1, z1, x2, z2, t, h0, h1, c, y = 0) {
  const ax = Math.abs(x2 - x1) > Math.abs(z2 - z1), L = ax ? Math.abs(x2 - x1) : Math.abs(z2 - z1), n = Math.max(1, Math.round(L / 1.5)); let h = h0 + g.r() * (h1 - h0), top = 0;
  for (let i = 0; i < n; i++) { h = Math.max(h0, Math.min(h1, h + (g.r() - .5) * (h1 - h0) * 1.1)); const u = (i + .5) / n; S.box(x1 + (x2 - x1) * u, y, z1 + (z2 - z1) * u, ax ? L / n + .02 : t, h, ax ? t : L / n + .02, i % 2 ? c : dk(c, .06)); top = Math.max(top, h); }
  k.block((x1 + x2) / 2, (z1 + z2) / 2, ax ? L : t, ax ? t : L, y, y + Math.max(top, .9)); return top;
}
// a railing from (x1, z1) to (x2, z2): posts and two bars; nobody walks through it
function rail(k, S, x1, z1, x2, z2, h, c, o = {}) {
  const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / (o.gap || 2.2))), ry = Math.atan2(x2 - x1, z2 - z1), y = o.y || 0, pw = o.pw || .14;
  for (let i = 0; i <= n; i++) S.box(x1 + (x2 - x1) * i / n, y, z1 + (z2 - z1) * i / n, pw, h, pw, o.post || c, ry); for (const f of o.bars || [.5, .92]) S.box((x1 + x2) / 2, y + h * f - .03, (z1 + z2) / 2, .05, .06, L, c, ry);
  if (Math.abs(x2 - x1) < .05 || Math.abs(z2 - z1) < .05) k.block((x1 + x2) / 2, (z1 + z2) / 2, Math.abs(x2 - x1) + .24, Math.abs(z2 - z1) + .24, y, y + h); else for (let i = 0, m = Math.ceil(L / .6); i <= m; i++) k.block(x1 + (x2 - x1) * i / m, z1 + (z2 - z1) * i / m, .7, .7, y, y + h);
  return S;
}
// a railing round a rectangle, with a gap gw wide in the middle of its south side (0: closed)
function fenceBox(k, S, x, z, w, d, h, c, gw = 0, o) {
  const X0 = x - w / 2, X1 = x + w / 2, Z0 = z - d / 2, Z1 = z + d / 2; rail(k, S, X0, Z0, X1, Z0, h, c, o); rail(k, S, X0, Z0, X0, Z1, h, c, o); rail(k, S, X1, Z0, X1, Z1, h, c, o);
  if (gw) { rail(k, S, X0, Z1, x - gw / 2, Z1, h, c, o); rail(k, S, x + gw / 2, Z1, X1, Z1, h, c, o); } else rail(k, S, X0, Z1, X1, Z1, h, c, o); return S;
}
// kerb stones along both sides of a straight path w wide
function edging(S, x1, z1, x2, z2, w, c) {
  const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / 1.1)), ry = Math.atan2(x2 - x1, z2 - z1), px = Math.cos(ry), pz = -Math.sin(ry);
  for (let i = 0; i < n; i++) for (const q of [-1, 1]) { const u = (i + .5) / n; S.box(x1 + (x2 - x1) * u + q * px * w / 2, 0, z1 + (z2 - z1) * u + q * pz * w / 2, .22, .17, L / n - .14, i % 2 ? c : dk(c, .07), ry); } return S;
}
// two gate piers with caps, gw apart
function piers(k, S, x, z, gw, h, c) { for (const q of [-1, 1]) { S.box(x + q * gw / 2, 0, z, .8, h, .8, c).frust(x + q * gw / 2, h, z, 1.05, 1.05, .5, .5, .3, lt(c, .12)); k.block(x + q * gw / 2, z, .8, .8, 0, h + .3); } return S; }
// a keeper's cabin with a sloping tin roof, its door towards dz (1: south)
function cabin(k, S, x, z, c, dz = 1) {
  const w = 2.6, d = 2.4; S.box(x, 0, z, w, 2.3, d, c).box(x - .4, 0, z + dz * (d / 2 + .02), .85, 1.9, .06, '#4f4034').box(x + .75, 1.1, z + dz * (d / 2 + .02), .7, .7, .06, '#34424a');
  S.hexa([[x - w / 2 - .3, 2.3, z + dz * (d / 2 + .5)], [x + w / 2 + .3, 2.3, z + dz * (d / 2 + .5)], [x + w / 2 + .3, 2.75, z - dz * (d / 2 + .3)], [x - w / 2 - .3, 2.75, z - dz * (d / 2 + .3)]], [[x - w / 2 - .3, 2.37, z + dz * (d / 2 + .5)], [x + w / 2 + .3, 2.37, z + dz * (d / 2 + .5)], [x + w / 2 + .3, 2.82, z - dz * (d / 2 + .3)], [x - w / 2 - .3, 2.82, z - dz * (d / 2 + .3)]], '#8d9aa0');
  S.box(x, 2.3, z - dz * d / 2 + dz * .1, w, .45, .2, c); k.block(x, z, w, d, 0, 2.8); return S;
}
// loose stones laid out in rows on a low platform: drums, slabs, a capital or two (all plain)
function looseStones(k, S, g, x, z, w, d, c) {
  S.box(x, 0, z, w, .3, d, dk(c, .1)); k.block(x, z, w, d, 0, .9); const n = Math.floor(w / 1.25);
  for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const px = x - w / 2 + (i + .5) * w / n, pz = z + (j - .5) * d * .46, q = g.r(), cc = weather(c, g.r() * .25);
    if (q < .3) S.lathe(px, .3, pz, [[.3, 0], [.3, .28 + g.r() * .3], [0, .28 + g.r() * .3]].slice(0, 3), cc, 8); else if (q < .55) S.box(px, .3, pz, .7, .22 + g.r() * .2, .5, cc, g.r() - .5); else if (q < .8) S.frust(px, .3, pz, .36, .36, .62, .62, .3, cc, g.r()).box(px, .6, pz, .66, .1, .66, cc); else S.box(px, .3, pz, .34, .5 + g.r() * .5, .26, cc, g.r() - .5); }
  return S;
}
const MATERIAL = { brick: 'thin burnt bricks laid in lime mortar', nagara: 'sandstone, often quarried not far away', maru: 'sandstone, often quarried not far away', deccan: 'dark basalt, the rock of the Deccan plateau', laterite: 'laterite, a red stone that is cut soft from the ground and hardens in the air', dravida: 'granite, split into long beams and pillars',
  kalinga: 'laterite and sandstone blocks', himalaya: 'rough stone, often tied together with bands of timber', tibetan: 'rough stone and rammed earth, with walls that lean inwards' };

// ---- ruins: an old monument of unknown kind (a weathered masonry building in a fenced plot), standing ruins, or an excavated site: the row's own words decide ----
const DUG = ['excavation', 'excavations', 'excavated', 'archaeological', 'archeological', 'mound', 'mounds', 'tila', 'dhipi', 'dhibi', 'timbo', 'dibba', 'indus', 'harappan', 'chalcolithic', 'stupa', 'stupas', 'buddhist', 'vihara', 'viharas'];
function ruins(k, p, g) {
  if (says(g, 'megalith', 'megaliths', 'megalithic', 'dolmen', 'dolmens', 'menhir', 'menhirs', 'stone circle', 'stone circles', 'cairn', 'cairns', 'rock formation', 'rock formations', 'rock engravings')) return stones(k, p, g);
  // the plain look of a dig may also follow words further on in the description that are said of the sight itself; whether it is Buddhist may not (see excavation)
  return says(g, ...DUG) || g.has('excavated', 'excavations', 'excavation', 'archaeological site', 'archeological site', 'archaeological findings', 'archeological findings', 'archaeological heritage site', 'stupa', 'stupas', 'monasteries') ? excavation(k, p, g) : monument(k, p, g);
}
function monument(k, p, g) {
  const st = g.style, set = g.set, s = g.size, sd = g.chance(.5) ? 1 : -1, ruin = says(g, 'ruins', 'ruin', 'ruined', 'remains', 'remnants', 'ancient city', 'ancient town', 'ancient site', 'abandoned', 'uninhabited') || g.has('in ruins', 'now ruined', 'is ruined', 'ruined structure', 'ruined structures', 'ruined building', 'ruined buildings', 'ancient ruins', 'dilapidated');
  const post = ['dravida', 'kalinga', 'kerala'].includes(st.key), flat = ['himalaya', 'tibetan'].includes(st.key), late = st.key === 'kerala' || p.st === 'Goa', brick = !late && (st.key === 'bengal' || st.key === 'assam' || (st.key === 'nagara' && g.chance(.3)));
  const C = weather(brick ? mix(st.stone, '#a5583c', st.key === 'bengal' ? .25 : .7) : late ? '#a8674a' : st.stone, g.rg(.12, .3)), L = lt(C, .15), B = dk(C, .08), dark = dk(C, .55), W = sculpt(), M = sculpt();
  const bw = 15 + s * 8, bd = 10 + s * 4, hp = .7 + s * .5, H = post ? 3.6 + s * 1.3 : 5 + s * 2.4, t = .9, cz = -4, zf = cz + bd / 2, zS = zf + hp * 1.55 + 16 + s * 7, zN = cz - bd / 2 - 13, PW = bw / 2 + 13 + s * 4, R = Math.round(Math.max(60, Math.hypot(PW, zS) + 22)), sw = 4.6 + s * 2;
  const y = g.plinth(0, cz, bw + 2.6, bd + 2.6, hp, B, { steps: 'S', sw }), zP = zf + 1.3 + hp * 1.55, top = y + H, low = ruin ? .32 : .86;
  M.box(0, y, cz, bw - .2, .06, bd - .2, dk(st.pave, .15));
  if (post) {
    // a hall of stone pillars and beams, with a wall behind it
    const nx = s > .5 ? 6 : 4, dx = (bw - 2.4) / (nx - 1), z0 = zf - 1.3, dz = (bd - 4.4) / 2, sq = late, gone = ruin ? [g.ri(0, nx - 1), g.ri(0, nx - 1) + nx] : [];
    for (let j = 0; j < 3; j++) for (let i = 0; i < nx; i++) { const x = -bw / 2 + 1.2 + i * dx, z = z0 - j * dz, broken = gone.includes(j * nx + i), h = broken ? H * g.rg(.25, .5) : H;
      if (sq) M.box(x, y, z, .62, h, .62, C).box(x, y, z, .8, .3, .8, B); else if (broken) M.box(x, y, z, .7, H * .07, .7, B).box(x, y + H * .07, z, .56, h, .56, C); else carved(M, x, y, z, H, .26, C);
      if (broken) M.box(x + g.rg(1, 1.6), y, z + g.rg(.6, 1.3), .5, .5, H * .5, C, g.rg(-.8, .8)); else if (sq) M.box(x, y + H - .25, z, .9, .25, .9, B); k.block(x, z, .66, .66, y, y + h); }
    for (let j = ruin ? 1 : 0; j < 3; j++) M.box(0, top, z0 - j * dz, bw - 1.2, .42, .56, B);
    if (!ruin) { M.box(0, top + .42, cz - .5, bw + .5, .3, bd + .2, C).box(0, top + .72, cz - .5, bw - .6, .4, bd - .9, B); if (st.key === 'kerala') g.roofHip(0, top + .7, cz - .5, bw + 2.6, bd + 2.2, 2.6); else M.frust(0, top + .3, cz - .5, bw + 2, bd + 1.6, bw + .5, bd + .2, .22, L); }
    else { for (let i = 0; i < nx - 1; i++) if (g.chance(.62)) M.box(-bw / 2 + 1.2 + (i + .5) * dx, top + .42, z0 - 1.5 * dz, dx * .96, .24, dz + .7, i % 2 ? C : B); M.box(sd * bw * .2, y, zf - .2, 2.6, .24, 1.1, C, .5).box(-sd * bw * .3, y, cz, 2.2, .24, 1, B, -.3); }
    ragged(k, W, g, -bw / 2, cz - bd / 2 + .5, bw / 2, cz - bd / 2 + .5, t, (H + .5) * low, H + .4, C, y);
    for (const q of [-1, 1]) ragged(k, W, g, q * (bw / 2 - .45), cz - bd / 2 + 1, q * (bw / 2 - .45), cz - bd * .05, t, (H + .5) * low * .8, H + .4, C, y);
  } else {
    // a hall behind three arches (or three plain doorways in the mountains), with a second room behind
    const wc = bw * .36, ws = (bw - wc) / 2, zc = cz - bd * .14, o = { trim: L, flat, m: 'wall' };
    k.arch(0, y, zf - t / 2, wc, H * (ruin ? 1 : 1.12), t, wc * .56, H * .7, C, o); k.arch(sd * (wc + ws) / 2, y, zf - t / 2, ws, H, t, ws * .52, H * .58, C, o);
    if (ruin) { const x0 = -sd * wc / 2, x1 = -sd * bw / 2; ragged(k, W, g, x0, zf - t / 2, x0 - sd * ws * .3, zf - t / 2, t, H * .5, H * .9, C, y); ragged(k, W, g, x1 + sd * ws * .25, zf - t / 2, x1, zf - t / 2, t, H * .25, H * .6, C, y);
      for (let i = 0; i < 5; i++) M.box(-sd * (wc / 2 + ws * (.38 + g.r() * .3)), y, zf - t / 2 + g.rg(-.6, 1), g.rg(.5, 1), g.rg(.3, .6), g.rg(.4, .8), i % 2 ? C : B, g.r() * 3);
      for (let i = 0; i < 4; i++) W.box(sd * wc * (.5 - (i + .5) * .16), y + H, zf - t / 2, wc * .16 + .02, g.rg(.25, .5) * (4 - i) * .5, t, i % 2 ? C : B);
      const kind = ['tree', 'dry', 'pine', 'bush'].find(q => (q === 'bush' || set.trees.includes(q)) && grows(q, set)); if (kind) k.scatter(kind, [[-sd * (bw / 2 - 2.6), y, cz - bd / 2 + 2.4, kind === 'bush' ? 1.5 : .8, g.r() * 6]]); if (grows('bush', set)) k.scatter('bush', [[sd * (bw / 2 - 1.8), y, cz - bd * .3, 1, 1], [-sd * (wc / 2 + ws * .6), y, zf - 2.2, .8, 3]]); }
    else k.arch(-sd * (wc + ws) / 2, y, zf - t / 2, ws, H, t, ws * .52, H * .58, C, o);
    k.arch(0, y, zc, bw - 2 * t, H * (ruin ? .8 : 1), t * .8, wc * .5, H * .56, C, { flat, m: 'wall' });
    ragged(k, W, g, -bw / 2, cz - bd / 2 + t / 2, bw / 2, cz - bd / 2 + t / 2, t, H * low, H, C, y); for (const q of [-1, 1]) ragged(k, W, g, q * (bw / 2 - t / 2), cz - bd / 2 + t, q * (bw / 2 - t / 2), zf - t, t, H * low, H, C, y);
    for (const q of [-1, 1]) for (let i = 0; i < 2; i++) { const z = cz - bd / 2 + (i + .5) * bd / 2; M.arch(q * (bw / 2 + .03), y + .3, z, bd * .26, H * low * .8, q * PI / 2, dark); }
    for (let i = 0; i < 3; i++) M.arch((i - 1) * bw * .3, y + .3, cz - bd / 2 - .03, bw * .15, H * low * .8, PI, dark);
    if (!ruin) { M.box(0, top, cz - t / 2, bw + .5, .34, bd + .5, L).box(0, top + .34, cz - bd / 2 + .2, bw, .7, .36, C); for (const q of [-1, 1]) M.box(q * (wc + ws) / 2, y + H * .84, zf + .03, ws - 1.2, .16, .12, L);
      if (!flat) k.merlons(-bw / 2 + .7, zf - .3, bw / 2 - .7, zf - .3, top + .34, C, .8); for (let i = 0; i < 7; i++) { const x = g.rg(-.47, .47) * bw; if (Math.abs(Math.abs(x) - (wc + ws) / 2) < ws * .3 || Math.abs(x) < wc * .32) continue; M.box(x, y + H * g.rg(.3, .5), zf + .012, g.rg(.3, .7), H * g.rg(.3, .5), .02, dk(C, g.rg(.06, .14))); } for (const q of [-1, 1]) M.box(q * (bw / 2 - .2), top + .34, cz - .4, .36, .7, bd - .5, C);
      for (const q of [-1, 1]) { const x = q * (bw / 2 - .1); M.lathe(x, y, zf - .1, [[.5, 0], [.5, H + 1], [.66, H + 1.1], [.66, H + 1.4], [.42, H + 1.5]], C, 8, { a: PI / 8 }).lathe(x, y + H + 1.5, zf - .1, orb(.42, .34, 4, true), L, 8); }
      if (!flat && s > .45 && ['nagara', 'maru'].includes(st.key)) for (const q of [-1, 1]) kiosk(M, q * (bw / 2 - 1.6), top + .34, cz - bd / 2 + 1.6, 2, C, weather(L, .1)); k.light(0, y + H * .6, (zf + zc) / 2, '#ffd9a5', 30, bd + 6); }
  }
  if (ruin && grows('grass', set)) k.scatter('grass', Array.from({ length: 9 }, (_, i) => [(g.r() - .5) * (bw - 1), y + H * low + .05, cz - bd / 2 + .5 + (i % 3 ? 0 : g.r() * 2), .7 + g.r() * .6, g.r() * 6]));
  // the plot: a railing, gate piers, a path with kerb stones, lawns, a board, the keeper's cabin, loose stones laid out in rows, an old boundary wall behind
  const zc2 = (zS + zN) / 2, lx = sd * (bw / 2 + 7.5), lz = cz + 1.5, green = mix(set.grass, '#5f9a3c', .35);
  fenceBox(k, M, 0, zc2, 2 * PW, zS - zN, 1.15, '#3f4649', 4.2, { post: B, pw: .2, gap: 2.6 }); piers(k, W, 0, zS, 4.2, 2.4, B);
  g.path([[0, R - 8], [0, zP]], 3).pave(0, zP + .8, sw + 3, 3.2); edging(M, 0, zS - .6, 0, zP + 2.4, 3.3, B);
  for (const q of [-1, 1]) g.lawn(q * (PW + 1.9) / 2, zc2, PW - 3.1, zS - zN - 2, green);
  cabin(k, M, sd * (PW - 3.6), zS - 3.8, st.plaster); g.board(-sd * 4.3, zS - 3.2, sd * .5);
  looseStones(k, M, g, lx, lz, 3.4, 8.4, C); g.path([[sd * (sw / 2 + 1.5), zP + .8], [lx - sd * 3.4, zP + .8], [lx - sd * 3.4, lz]], 1.8);
  treeSeat(k, g, W, -sd * (bw / 2 + 7), zf + 4.5, 2.2, B); g.bench(-sd * 3.2, zP + 6.5, sd * PI / 2).bench(lx - sd * 5, lz - 2.4, sd * PI / 2);
  g.lampPost(-2.6, zS - 1.6, 4.2, { light: 1 }).lampPost(2.6, zS - 1.6, 4.2, { light: 1 });
  ragged(k, W, g, -PW + 3, zN + 3, PW - 8, zN + 3, .8, .3, ruin ? 2.8 : 2, B); if (s > .4) { const x = sd * (PW - 6), z = cz - bd / 2 - 5; k.arch(x, 0, z, 5.4, 4.6, 1, 2.6, 3.2, C, { flat, m: 'wall' }); ragged(k, W, g, x - 2.7 - 3.5, z, x - 2.7, z, 1, .6, 2.6, C); }
  W.add(k, 'wall'); M.add(k, 'smooth');
  g.trees(7 + Math.round(s * 5), bw / 2 + 5, PW + 2, { z: cz, ok: (x, z) => z < zf + 3 || Math.abs(x) > bw / 2 + 5 }).trees(22, Math.hypot(PW, zS) * .85, R + 30).scatter('bush', 12, bw / 2 + 4, R - 4).scatter('grass', ruin ? 26 : 10, bw / 2 + 2, PW).birds(5, { z: cz, y: H + 12 });
  const mat = MATERIAL[brick ? 'brick' : late ? 'laterite' : st.key] || MATERIAL.nagara;
  return {
    R, ground: set.ground, label: ruin ? 'ruined monument' : undefined,
    ...g.stops([g.at(sd * .5, zS - 9, 0, cz, y + H * .5), g.at(-sd * 1, zP + 1.2, 0, cz, y + H * .55), [sd * 1.2, zf - (post ? 3 : 2.6), -sd * bw * .3, y + 1.8, cz - bd / 2], g.at(lx - sd * 3.4, lz + 1, 0, cz, y + H * .5)], g.at(0, zS - 3.6, 0, cz, y + H * .5)),
    see: g.tell(['The gate', [ruin ? 'The ruin' : 'The old building', ruin ? `Old buildings in this region are usually built of ${mat}. Once a roof has fallen the walls stand open to the rain, and they usually break down from the top.`
      : `This map knows that an old monument stands here, but not what kind it is. The model shows the sort of old hall that often survives in this region, built of ${mat}.`],
      ['Inside', ruin ? 'Rain gets into the top of a bare wall and plants root in the joints: that is usually how an old building comes apart. Much of the care of a ruin is weeding and filling joints.' : 'The inside of such a hall is usually bare. Plaster, paint and woodwork are mostly the first things to go, and what is left is the masonry itself.'],
      ['The loose stones', 'Fallen and carved stones are often gathered and laid out in rows beside a protected monument, so that they are not carried off and can one day be put back.']])
  };
}

// low wall footings from (x1, z1) to (x2, z2) with door gaps gw wide at the given distances from the start
function footing(k, S, g, x1, z1, x2, z2, t, h0, h1, c, gaps = [], gw = 1.3) {
  const L = Math.hypot(x2 - x1, z2 - z1), cuts = [0, ...gaps.flatMap(a => [a - gw / 2, a + gw / 2]), L];
  for (let i = 0; i < cuts.length; i += 2) { const a = cuts[i] / L, b = cuts[i + 1] / L; if ((b - a) * L > .3) ragged(k, S, g, x1 + (x2 - x1) * a, z1 + (z2 - z1) * a, x1 + (x2 - x1) * b, z1 + (z2 - z1) * b, t, h0, h1, c); }
}
// an excavated site: wall footings in a grid beside an old lane, a few columns and a doorway (or the base of a stupa), a tin shed over an open trench, and the mound that has not been dug
function excavation(k, p, g) {
  const st = g.style, set = g.set, s = g.size, sd = g.chance(.5) ? 1 : -1, bud = says(g, 'stupa', 'stupas', 'buddhist', 'buddha', 'vihara', 'viharas', 'mahavihara'), brick = bud || !['dravida', 'deccan', 'himalaya', 'tibetan', 'kerala'].includes(st.key);
  const C = brick ? weather(mix('#a85e42', st.stone, .2), g.rg(.1, .25)) : weather(st.stone, .2), B = dk(C, .1), L = lt(C, .12), dark = dk(C, .6), soil = mix(set.ground, '#8a6a48', .55), W = sculpt(), M = sculpt();
  const PW = 27 + s * 5, zS = 24 + s * 3, ew = 20 + s * 8, ed = 13 + s * 4, ez = zS - 9 - ed / 2, za = ez - ed / 2, zb = ez + ed / 2, pz = za - 9.5 - (bud ? 4 + s * 2 : 0), R = Math.round(66 + s * 6);
  const tx = sd * (ew / 2 + 10), tz = ez - 2, mr = 17 + s * 4, Hm = 3.6 + s * 1.6, mx = -sd * (PW - 1), mz = pz - 16 - s * 3;
  k.height = (x, z) => { if (Math.abs(x - tx) < 3.9 && Math.abs(z - tz) < 5.4) return -2.6; const u = Math.hypot(x - mx, z - mz) / mr; return u < 1 ? Hm * (1 - u * u) ** 2 : 0; };
  // the dug quarter: rooms on both sides of a lane
  const nz = Math.round(ed / 4.3), h0 = .3, h1 = .85 + s * .25, rooms = [];
  for (const q of [-1, 1]) { const xa = q * 1.5, xb = q * ew / 2, xm = (xa + xb) / 2, mids = Array.from({ length: nz }, (_, i) => (i + .5) * ed / nz);
    footing(k, W, g, xb, za, xb, zb, .55, h0, h1, C); footing(k, W, g, xa, za, xb, za, .55, h0, h1, C); footing(k, W, g, xa, zb, xb, zb, .55, h0, h1 * .7, C);
    footing(k, W, g, xa, za, xa, zb, .55, h0, h1, C, mids, 1.3); footing(k, W, g, xm, za, xm, zb, .5, h0, h1, C, mids.map(m => m + .7), 1.2);
    for (let i = 1; i < nz; i++) footing(k, W, g, xa, za + i * ed / nz, xb, za + i * ed / nz, .5, h0, h1, C);
    for (let i = 0; i < nz; i++) rooms.push([(xa + xm) / 2, za + mids[i], Math.abs(xm - xa) - .6, ed / nz - .6], [(xm + xb) / 2, za + mids[i], Math.abs(xb - xm) - .6, ed / nz - .6]); }
  g.patch(0, ez, ew + 4, ed + 4, soil, 'ground', Y.lawn).pave(0, ez, 2.5, ed + 3.4, mix(C, st.pave, .45)); M.box(sd * .98, 0, ez, .1, .12, ed, B).box(sd * .62, 0, ez, .1, .12, ed, B).box(sd * .8, 0, ez, .26, .09, ed, dark);
  { const [wx, wz] = rooms[g.ri(0, rooms.length - 1)]; M.lathe(wx, 0, wz, [[.85, 0], [.85, .5], [.6, .5], [.6, .1]], C, 14, { flat: 1 }).lathe(wx, .1, wz, [[.6, 0], [0, 0]], '#1d2b30', 14); k.block(wx, wz, 1.6, 1.6, 0, .9);
    for (let i = 0; i < 5; i++) { const [rx, rz, rw, rd] = rooms[g.ri(0, rooms.length - 1)], x = rx + g.rg(-.3, .3) * rw, z = rz + g.rg(-.3, .3) * rd; if (Math.hypot(x - wx, z - wz) < 1.6) continue; i % 2 ? M.lathe(x, 0, z, [[.34, 0], [.4, .1], [.28, .14], [.24, .02], [0, .02]], '#9c5b3c', 10) : M.box(x, 0, z, Math.min(rw, 1.8), .07, Math.min(rd, 1.4), dk(C, .12)); } }
  // what still stands: columns and a doorway on a platform, or the base of a stupa with small ones beside it
  let rs = 0;
  if (bud) { rs = 5.5 + s * 2.5; g.disc(0, pz, rs + 2.8, mix(C, st.pave, .5));
    k.lathe(0, 0, pz, [[rs + .5, 0], [rs + .5, .35], [rs, .35], [rs, 1.5], [rs * .93, 1.5], [rs * .9, rs * .22 + 1.5], [rs * .76, rs * .4 + 1.5], [rs * .52, rs * .5 + 1.5], [rs * .2, rs * .54 + 1.5], [0, rs * .52 + 1.5]], C, 'wall', 26); k.block(0, pz, rs * 1.75, rs * 1.75, 0, 3);
    for (let i = 0; i < 4 + Math.round(s * 2); i++) { const x = -sd * (rs + 4.2 + (i % 2) * 2.2), z = pz + 3 - i * 1.9, r = .55 + g.r() * .5; M.lathe(x, 0, z, [[r + .15, 0], [r + .15, .2], [r, .2], [r, .6 + r * .4], ...scale(orb(r * .9, r * .7, 4, true), 1, 1, .6 + r * .4)], i % 2 ? C : B, 10); k.block(x, z, r * 2, r * 2, 0, 1.2); }
  } else { const y = g.plinth(0, pz, 13 + s * 3, 7.4, .55, B, { steps: 'S', sw: 3.4 }), round = !brick, hc = 3.3 + s * .8;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) { const x = (i - 2) * (2.6 + s * .6), z = pz + 1.6 - j * 3.2, f = g.r(), h = f < .25 ? hc : hc * g.rg(.15, .7);
      if (round) { M.lathe(x, y, z, [[.5, 0], [.5, .16], [.36, .22], [.33, h]], C, 10); if (h === hc) M.frust(x, y + h, z, .7, .7, 1.05, 1.05, .28, B).box(x, y + h + .28, z, 1.1, .14, 1.1, B); } else { M.box(x, y, z, .8, h, .8, i % 2 ? C : B); if (h === hc) M.box(x, y + h, z, 1.02, .18, 1.02, B); }
      k.block(x, z, .8, .8, y, y + Math.max(h, 1)); }
    const dzr = pz - 3.2; for (const q of [-1, 1]) { M.box(q * 1.05, y, dzr, .5, 3.1, .6, L); k.block(q * 1.05, dzr, .5, .6, y, y + 3.1); } M.box(0, y + 3.1, dzr, 3.2, .42, .7, L).box(0, y, dzr, 2.6, .14, .8, B);
    M.box(sd * 4.6, y, pz - .2, .6, .5, 2.6, C, .5).lathe(-sd * 3.9, y + .3, pz + .1, [[.33, 0], [.33, .7]], C, 10, { flat: 1 }); }
  // the open trench under its tin roof, with a walk and a rail round it
  for (const [fx, fz, fw, fd] of [[tx, tz - 5.7, 10.8, 2.4], [tx, tz + 5.7, 10.8, 2.4], [tx - 4.2, tz, 2.4, 9], [tx + 4.2, tz, 2.4, 9]]) { M.box(fx, -.3, fz, fw, .36, fd, st.pave); k.floor(fx, fz, fw, fd, .06); }
  fenceBox(k, M, tx, tz, 6.4, 9.4, 1, '#4d4238', 0, { gap: 1.6, pw: .1 }); g.keep(tx, tz, 8.5);
  for (const [nx, nz2] of FACES) { const w = nx ? 9 : 6, o = (nx ? 3 : 4.5) - .14; [['#5d4a36', .5], ['#8c8576', .3], [mix(soil, '#b08d57', .5), 1.3]].reduce((y0, [c, h]) => { M.box(tx + nx * o, y0 - h, tz + nz2 * o, nx ? .3 : w, h, nx ? w : .3, c); return y0 - h; }, .06); }
  M.box(tx, -2.1, tz, 6, .4, 9, mix(soil, '#6f5a40', .4)).box(tx - 1, -1.7, tz - 1.5, .5, .6, 4.4, C).box(tx + .6, -1.7, tz - 3.4, 3.6, .5, .5, C).box(tx + 1.6, -1.7, tz + 2, 1.6, .25, 1.6, B).lathe(tx + 1.7, -1.7, tz + 2.1, scale(URN, .5, .34), '#9c5b3c', 8).lathe(tx - 2, -1.7, tz + 3, scale(URN, .4, .3), '#8a5238', 8);
  for (const q of [-.25, .25]) M.tube([tx - sd * 2.3, -1.7, tz + 3.4 + q], [tx - sd * 2.85, .9, tz + 3.4 + q], .04, .04, '#7a5a3c', 5); for (let i = 1; i < 7; i++) M.tube([tx - sd * (2.3 + i * .078), -1.7 + i * .37, tz + 3.15], [tx - sd * (2.3 + i * .078), -1.7 + i * .37, tz + 3.65], .03, .03, '#7a5a3c', 4);
  for (const qx of [-1, 1]) for (const qz of [-1, 0, 1]) { M.tube([tx + qx * 5.2, 0, tz + qz * 6.5], [tx + qx * 5.2, 3.1, tz + qz * 6.5], .07, .07, '#5a5f62', 6); k.block(tx + qx * 5.2, tz + qz * 6.5, .3, .3, 0, 3.1); }
  for (const q of [-1, 1]) { const tin = q > 0 ? '#93a0a6' : '#87949a', e = [tx + q * 5.9, 3.05], m = [tx, 4]; M.hexa([[e[0], e[1], tz + 7.1], [m[0], m[1], tz + 7.1], [m[0], m[1], tz - 7.1], [e[0], e[1], tz - 7.1]], [[e[0], e[1] + .07, tz + 7.1], [m[0], m[1] + .07, tz + 7.1], [m[0], m[1] + .07, tz - 7.1], [e[0], e[1] + .07, tz - 7.1]], tin); }
  for (const qz of [-1, 0, 1]) M.box(tx, 3.05, tz + qz * 6.5, 10.4, .08, .08, '#5a5f62'); k.light(tx, 2.7, tz, '#fff1d6', 26, 13);
  // the fence along the front, the cabin, the board, the paths; a square pegged out with string, a barrow, heaps of sifted soil
  rail(k, M, -PW, zS, -2.1, zS, 1.15, '#3f4649', { post: B, pw: .2, gap: 2.6 }); rail(k, M, 2.1, zS, PW, zS, 1.15, '#3f4649', { post: B, pw: .2, gap: 2.6 }); for (const q of [-1, 1]) rail(k, M, q * PW, zS, q * PW, za - 4, 1.15, '#3f4649', { post: B, pw: .2, gap: 2.6 }); piers(k, W, 0, zS, 4.2, 2.2, B);
  g.path([[0, R - 8], [0, zb + 1.7]], 3).path([[0, za - 1.7], [0, bud ? pz + rs + 2.6 : pz + 3.7 + .55 * 1.55]], 2.4).path([[sd * 1, za - 2.6], [tx - sd * 5.4, za - 2.6], [tx - sd * 5.4, tz]], 1.8); edging(M, 0, zS - .6, 0, zb + 2.2, 3.3, B);
  cabin(k, M, sd * (PW - 3.6), zS - 3.8, st.plaster); g.board(-sd * 4.3, zS - 3.2, sd * .5).bench(-sd * 3, za - 5.2, sd * PI / 2).bench(tx - sd * 6.9, tz + 3, sd * PI / 2);
  { const x = -sd * (ew / 2 + 6.5), z = ez + .5; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { M.box(x + a * 2.5, 0, z + b * 2.5, .07, .45, .07, '#c9b48a'); M.tube([x + a * 2.5, .36, z + b * 2.5], [x + (a === b ? -a : a) * 2.5, .36, z + (a === b ? b : -b) * 2.5], .012, .012, '#e8e2d2', 3); }
    g.patch(x, z, 5, 5, mix(soil, set.ground, .3), 'ground', Y.lawn); g.keep(x, z, 4.2);
    const bx = x + 1.2, bz = z + 3.9; M.frust(bx, .32, bz, .5, .8, .7, 1.1, .3, '#59615f').tube([bx, .16, bz + .75], [bx, .16, bz + .75 + .01], .16, .16, '#2f3437', 8).tube([bx - .3, .5, bz - .5], [bx - .36, .6, bz - 1.3], .025, .025, '#7a5a3c', 4).tube([bx + .3, .5, bz - .5], [bx + .36, .6, bz - 1.3], .025, .025, '#7a5a3c', 4); k.block(bx, bz, .9, 1.6, 0, .7);
    for (const [hx, hz, hr] of [[x - 2.6, z + 4.4, 1.2], [tx + sd * 6.6, tz - 8.2, 1.5], [tx + sd * 5.2, tz - 9.8, 1]]) { M.lathe(hx, 0, hz, [[hr, 0], [hr * .6, hr * .42], [0, hr * .58]], mix(soil, '#b08d57', .3), 9); k.block(hx, hz, hr * 1.2, hr * 1.2, 0, .9); g.keep(hx, hz, hr + .6); } }
  // the mound: a survey pillar on top and old brickwork showing in its flank
  M.box(mx, k.height(mx, mz) - .2, mz, .45, 1.1, .45, '#b9b5aa').box(mx, k.height(mx, mz) + .9, mz, .55, .08, .55, '#a6a299'); k.block(mx, mz, .45, .45, 0, 9);
  { const a = Math.atan2(-mz, -mx), ux = Math.cos(a), uz = Math.sin(a), d = mr * .56, x = mx + ux * d, z = mz + uz * d, y = k.height(x, z); for (let i = 0; i < 3; i++) W.box(x + ux * i * .5 - uz * (i - 1) * 1.2, y - .9 + i * .1, z + uz * i * .5 + ux * (i - 1) * 1.2, 2.6, .9, 1.1, i % 2 ? C : B, -a + PI / 2); }
  W.add(k, 'wall'); M.add(k, 'smooth');
  const off = (x, z) => Math.abs(x) > ew / 2 + 2.5 || z < za - 12 || z > zb + 3; g.trees(9 + Math.round(s * 5), 22, R - 6, { ok: (x, z) => off(x, z) && Math.hypot(x - mx, z - mz) > mr * .5 }).trees(18, R - 4, R + 30).scatter('bush', 14, 18, R - 4, { ok: off }).scatter('grass', 26, 14, R - 4, { ok: off }).birds(5, { z: -10, y: 16 });
  if (set.dry) g.rocks(5, 30, R - 6);
  const top = [mx + sd * 1.4, mz + 1.2];
  return {
    R, ground: set.ground, label: bud ? 'excavated Buddhist site' : 'excavated site',
    ...g.stops([g.at(sd * .5, zb + 4.2, 0, pz, 1.4), g.at(0, ez + ed * .18, -sd * ew * .3, za, .4), bud ? g.at(sd * 2, pz + rs + 5, 0, pz, 2.2) : g.at(tx - sd * 4.2, tz + 1, tx, tz - 1, -1.2), g.at(top[0], top[1], 0, ez, 1)], g.at(0, zS - 3.6, 0, pz, 1.8)),
    see: g.tell(['The gate', bud ? ['The cells', 'A Buddhist monastery was usually a square of small cells round a court. What an excavation leaves to see is mostly the lowest courses of their walls.'] : ['The old lane', 'What an excavation leaves to see is usually only the lowest courses of the walls: enough to read the plan of rooms, lanes and drains.'],
      bud ? ['The stupa', 'A stupa is a solid mound of brick or stone raised over relics. At excavated sites usually only the round base and part of the dome are left; visitors walk round it clockwise.'] : ['The open trench', 'A tin roof is often put up over a trench that has been left open, to keep the rain off the exposed layers. Each band of soil in the side of a trench is a different age.'],
      ['The mound', 'Many ancient settlements survive as a low mound, because for centuries each house was built on the levelled remains of the last. Usually only a small part of such a mound has been dug.']])
  };
}

// ---- ruins:stones: megaliths in a field, an old carved rock under a shelter, or inscribed and hero stones stood up in a row: the row's own words decide ----
// a rough standing stone or boulder drawn into batch K: w by d at the foot, h high, leaning by (lx, lz)
const rough = (K, g, x, y, z, w, h, d, c, lx = 0, lz = 0) => K.frust(x, y, z, w, d, w * g.rg(.55, .85), d * g.rg(.6, .9), h, c, g.r() * 3, lx, lz);
function stones(k, p, g) {
  if (says(g, 'kund', 'stepped tank', 'stepwell')) return stepwell(k, p, g);
  const st = g.style, set = g.set, s = g.size, sd = g.chance(.5) ? 1 : -1, W = sculpt(), M = sculpt(), K = sculpt(), C = weather(mix(st.stone, set.rock, .5), g.rg(.15, .3)), B = dk(C, .1);
  const tum = says(g, 'tumuli', 'tumulus', 'moidam', 'moidams', 'maidam', 'maidams'), mega = tum || says(g, 'megalith', 'megaliths', 'megalithic', 'dolmen', 'dolmens', 'menhir', 'menhirs', 'stone circle', 'stone circles', 'cairn', 'cairns', 'umbrellas', 'kudakkallu');
  const natural = says(g, 'rock formation', 'rock formations', 'natural'), art = says(g, 'rock art', 'rock paintings', 'paintings', 'painted'), peck = says(g, 'petroglyph', 'petroglyphs', 'geoglyph', 'geoglyphs', 'engravings', 'rock engravings'), edict = says(g, 'edict', 'edicts', 'shilalekh', 'ashoka', 'ashok', 'asoka', 'ashokan');
  const rock = !mega && (natural || art || peck || edict || says(g, 'rock', 'rocks', 'bas relief', 'relief', 'cave', 'caves', 'hathigumpha', 'boulder', 'boulders', 'granite', 'penance') || g.has('rock edict', 'rock edicts', 'rock inscription', 'rock inscriptions', 'rock shelter', 'rock shelters'));
  const front = (zS, PW, c) => { rail(k, M, -PW, zS, -1.9, zS, 1.1, '#4d4238', { post: c, pw: .2, gap: 2.6 }); rail(k, M, 1.9, zS, PW, zS, 1.1, '#4d4238', { post: c, pw: .2, gap: 2.6 }); piers(k, W, 0, zS, 3.8, 1.7, c); };
  if (mega) {
    const R = Math.round(60 + s * 8), zS = 11.5, PW = 24 + s * 5, kerala = st.key === 'kerala' || says(g, 'umbrellas', 'kudakkallu'), late = kerala ? weather('#a8674a', .25) : C, grassy = g.white(mix(set.grass, set.ground, .3));
    front(zS, PW, B); g.path([[0, R - 8], [0, 5.4]], 2.4).disc(0, 3.4, 2.8, mix(st.pave, set.ground, .5)); edging(M, 0, zS - .5, 0, 6.2, 2.7, B); g.board(-sd * 3.4, zS - 2.4, sd * .5).bench(-sd * 3.7, 3.6, sd * PI / 2);
    const F = {
      // upright slabs under a great capstone
      dolmen(x, z, f) { const h = 2.1 * f, w = 2.6 * f, d = 2.9 * f; for (const q of [-1, 1]) K.frust(x + q * w / 2, -.1, z, .36 * f, d, .3 * f, d * .9, h + .1, q > 0 ? late : dk(late, .1), 0, q * -.12, 0); K.frust(x, -.1, z - d / 2, w + .3, .34 * f, w, .3 * f, h * .95, dk(late, .1), 0, 0, .1).box(x, 0, z, w - .3, .1, d - .3, dk(late, .3));
        K.hexa([[x - w * .75, h, z + d * .7], [x + w * .72, h + .1, z + d * .66], [x + w * .66, h + .1, z - d * .7], [x - w * .7, h, z - d * .62]], [[x - w * .6, h + .5 * f, z + d * .6], [x + w * .62, h + .46 * f, z + d * .56], [x + w * .55, h + .55 * f, z - d * .6], [x - w * .6, h + .6 * f, z - d * .52]], weather(late, .1)); k.block(x, z, w + .6, d + .2, 0, h + .6); g.keep(x, z, 2 + 2 * f);
        return [g.at(x - sd * 1.4 * f, z + d / 2 + 4.2, x, z, 1.1 * f), ['The dolmen', 'A dolmen is a chamber of upright slabs roofed with one great capstone. Chambers like this usually marked a burial, and bones and pots were often put in through a hole cut in one slab.']]; },
      // a ring of boulders round a low cairn
      circle(x, z, rc) { for (let i = 0, n = Math.round(rc * 1.7); i < n; i++) { const a = (i + g.rg(-.2, .2)) / n * TAU, px = x + Math.cos(a) * rc, pz = z + Math.sin(a) * rc, w = g.rg(1, 1.8); rough(K, g, px, -.1, pz, w, g.rg(.9, 2.2), w * g.rg(.6, .9), i % 3 ? C : B, g.rg(-.2, .2), g.rg(-.2, .2)); k.block(px, pz, w, w, 0, 1.2); }
        K.lathe(x, 0, z, [[rc * .5, 0], [rc * .34, .45], [0, .7]], dk(C, .05), 9, { flat: 1 }); rough(K, g, x + .3, .5, z, 2.2, .4, 1.6, B); k.block(x, z, rc * .7, rc * .7, 0, 1); g.keep(x, z, rc + 1.5);
        return [g.at(x + sd * 2.5, z + rc + 3.4, x, z, .7), ['The stone circle', 'A ring of boulders like this usually surrounds a burial pit or an urn under a low heap of rubble. Circles of this kind are the commonest megaliths of peninsular India.']]; },
      // menhirs in a line, or the umbrella stones of Kerala
      line(x, z, n, f) { const P = []; for (let i = 0; i < n; i++) { const px = x + sd * (i * 3.5 + g.rg(-.5, .5)), pz = z - i * 2.5 + g.rg(-.6, .6), h = g.rg(2.8, 4.6) * f * (i === 1 ? 1.15 : 1); P.push([px, pz]); g.keep(px, pz, 2);
          if (kerala) { const r = g.rg(1.2, 1.6) * f; for (let j = 0; j < 4; j++) { const a = (j + .5) / 4 * TAU; K.frust(px + Math.cos(a) * r * .5, 0, pz + Math.sin(a) * r * .5, .5, .4, .36, .3, 1.1 * f, late, -a, -Math.cos(a) * .2, -Math.sin(a) * .2); } K.lathe(px, 1.1 * f, pz, [[r * .3, 0], [r, .02], ...orb(r, r * .55, 5, true).slice(1)], weather(late, .12), 10); k.block(px, pz, r * 1.5, r * 1.5, 0, 2); }
          else { rough(K, g, px, -.1, pz, g.rg(.9, 1.3), h, g.rg(.45, .7), i % 2 ? C : B, g.rg(-.35, .35), g.rg(-.3, .3)); k.block(px, pz, 1.2, 1.2, 0, h); } }
        const m = P[Math.min(1, n - 1)]; return [g.at(m[0] - sd * 3.6, m[1] + 5, m[0], m[1], kerala ? 1 : 2.2), kerala ? ['The umbrella stones', 'Mushroom-shaped stones like these are usually cut from laterite: a domed cap resting on four leaning legs. They are found mostly in Kerala and usually stand over an urn burial.']
          : ['The standing stones', 'A menhir is a single tall stone set upright. Some stand alone and some in rows; what the rows were for is still argued over.']]; }
    };
    let V;
    if (tum) { const big = 9 + s * 2, T3 = [[0, -22, big], [-sd * 19, -9, 6.5], [sd * 18, -28, 7.2]];
      for (const [x, z, r] of T3) { const ro = (r + .5) / Math.cos(PI / 8); k.lathe(x, 0, z, [[r, 0], [r, 1.1], [r * .97, 1.1], ...scale(orb(.97, .62, 7, true), r, r, 1.1)], grassy, 'ground', 24); W.lathe(x, 0, z, [[ro, 0], [ro, 1.2], [r - .2, 1.2]], weather('#a85e42', .2), 8, { a: PI / 8, flat: 1 }); M.arch(x, 0, z + r + .53, 1.5, 1.08, 0, dk('#a85e42', .6)); kiosk(M, x, 1.1 + r * .62 - .1, z, 1.5, weather('#a85e42', .15)); k.block(x, z, r * 1.9, r * 1.9, 0, 4); g.keep(x, z, r + 2); }
      g.path([[0, 2.6], [0, -22 + big + 1.6]], 2);
      V = [[g.at(sd * 1.6, -3.5, 0, -22, 3), ['The great mound', 'A burial mound of this kind usually hides a vaulted chamber under a dome of earth. A small pavilion often stands on the very top.']], [g.at(sd * 2.6, -22 + big + 3.6, 0, -22, 1.2), ['The brick wall', 'A low eight-sided wall of brick usually holds the foot of such a mound, with an arched doorway on one side that was closed after the burial.']],
        [g.at(-sd * 8.5, -2.5, -sd * 19, -9, 2.4), ['The smaller mounds', 'Mounds like these usually stand in groups, the largest for the most important burials. Grass is kept on them, because bare earth would wash away in the rains.']]]; }
    else { const nm = 3 + Math.round(s * 2), A = [sd * 4.6, -4.5], Bp = [-sd * 11.5, -13.5], Cp = [sd * 13.5, -14.5];
      V = kerala ? [F.line(sd * 3, -3, nm, 1.25), F.circle(Bp[0], Bp[1], 6 + s * 2.5), F.dolmen(Cp[0] + sd * 5, Cp[1] - 4, .9)]
        : g.has('menhir', 'menhirs') && !g.has('dolmen', 'dolmens') ? [F.line(sd * 3.4, -3.5, nm + 1, 1.2), F.circle(Bp[0], Bp[1], 6 + s * 2.5), F.dolmen(Cp[0] + sd * 3, Cp[1] - 2, .95)]
        : g.has('stone circle', 'stone circles') && !g.has('dolmen', 'dolmens') ? [F.circle(sd * 1.5, -9.5, 7.5 + s * 2), F.dolmen(-sd * 15.5, -5, 1), F.line(sd * 14.5, -6, nm, 1)]
        : [F.dolmen(A[0], A[1], 1.5), F.circle(Bp[0], Bp[1], 6 + s * 2.5), F.line(Cp[0], Cp[1] + 3, nm, 1)]; }
    W.add(k, 'wall'); M.add(k, 'smooth'); K.add(k, 'rock');
    g.rocks(7 + Math.round(s * 4), 12, R - 8).trees(8, 32, R - 4, { ok: (x, z) => z < -26 || Math.abs(x) > 26 }).trees(16, R - 4, R + 30).scatter('bush', 12, 14, R - 4).scatter('grass', 34, 5, R - 4).birds(5, { z: -14, y: 14 });
    return {
      R, ground: set.ground, label: tum ? 'group of burial mounds' : 'megalithic site',
      ...g.stops([g.at(sd * .4, 7, V[0][0][2], V[0][0][4], 1.4), V[0][0], V[1][0], V[2][0]], g.at(0, zS - 2.6, V[0][0][2], V[0][0][4], 1.6)),
      see: g.tell(['The field', V[0][1], V[1][1], V[2][1]])
    };
  }
  if (rock) {
    const R = Math.round(62 + s * 8), zS = 17, PW = 24 + s * 5, rc = mix(set.rock, st.stone, .35), rz = -13, rw = 9 + s * 3, rh = 4.6 + s * 1.6, cover = !natural && !art && (edict || g.chance(.7));
    front(zS, PW, B); g.path([[0, R - 8], [0, 3]], 2.6).disc(0, 0, 4.6, mix(st.pave, set.ground, .35)); edging(M, 0, zS - .5, 0, 4.9, 2.9, B); g.board(-sd * 3.6, zS - 2.8, sd * .5).bench(-sd * 3.4, 1.2, sd * PI / 2).bench(sd * 3.4, 1.2, -sd * PI / 2);
    if (natural) { k.rock(0, rh * .62, rz, rw * .72, rh * .8, 5.2, rc, true); k.rock(1.2, rh * 1.72, rz - .4, rw * .5, rh * .5, 3.8, rc); k.rock(-.5, rh * 2.42, rz, rw * .3, rh * .34, 2.5, dk(rc, .06)); k.rock(-sd * 8.5, 1.6, rz + 2, 4.2, 2.6, 3.6, rc, true); k.rock(sd * 9.5, 2.2, rz - 2, 4.6, 3.4, 4.4, dk(rc, .05), true); }
    else if (art) { k.rock(0, rh * .5, rz - 2.6, rw * .8, rh * .78, 3, dk(rc, .08), true); k.rock(-6.4, 2.1, rz + 1, 3, 3.4, 4.2, rc, true); k.rock(6.4, 2.1, rz + 1, 3, 3.4, 4.2, rc, true); k.rock(0, rh + 1.2, rz + 1.6, rw * .86, 1.9, 5.6, rc); M.box(0, 0, rz - .2, 7.6, 3.2, .1, dk(rc, .55)); }
    else { k.rock(0, rh * .52, rz, rw, rh, 6, rc, true); k.rock(-sd * (rw + 1.5), 1.5, rz + 1.5, 4.4, 2.7, 4, dk(rc, .05), true); k.rock(sd * (rw + 2), 1.3, rz - 1, 4, 2.3, 4.4, rc, true);
      const fw = 6.4 + s * 2, fh = 3.3 + s, fz = rz + 6.3; K.frust(0, -.2, fz - 1.5, fw + .8, 3.4, fw - .4, 2.6, fh + .2, rc, 0, 0, -.35); K.poly([[-fw * .42, .7, fz + .21 - .07], [fw * .42, .7, fz + .21 - .07], [fw * .4, fh * .86, fz + .21 - .33], [-fw * .4, fh * .86, fz + .21 - .33]], lt(rc, .14), [0, 0, 1]); k.block(0, fz - 1.5, fw + .8, 3.4, 0, fh);
      if (cover) { for (const q of [-1, 1]) { M.tube([q * (fw / 2 + .9), 0, fz + 2.5], [q * (fw / 2 + .9), fh + .5, fz + 2.5], .09, .09, '#5a5f62', 6); k.block(q * (fw / 2 + .9), fz + 2.5, .3, .3, 0, fh); }
        M.hexa([[-fw / 2 - 1.5, fh + .5, fz + 3.3], [fw / 2 + 1.5, fh + .5, fz + 3.3], [fw / 2 + 1.5, fh + 1.5, fz - 2.2], [-fw / 2 - 1.5, fh + 1.5, fz - 2.2]], [[-fw / 2 - 1.5, fh + .58, fz + 3.3], [fw / 2 + 1.5, fh + .58, fz + 3.3], [fw / 2 + 1.5, fh + 1.58, fz - 2.2], [-fw / 2 - 1.5, fh + 1.58, fz - 2.2]], st.key === 'kerala' || st.key === 'dravida' ? '#a45a3c' : '#93a0a6').box(0, fh + .42, fz + 2.5, fw + 2, .1, .1, '#5a5f62'); }
      rail(k, M, -fw / 2 - .8, fz + 1.5, fw / 2 + .8, fz + 1.5, 1, '#4d4238', { gap: 1.7, pw: .1 }); }
    for (const [x, z] of [[-sd * (rw + 6), rz + 7.5], [sd * (rw + 13.5), rz + 8], [-sd * (rw + 12), rz + 1], [sd * (rw + 14.5), rz - 6]]) k.rock(x, .5, z, 1.2 + g.r(), .8 + g.r() * .5, 1.1 + g.r(), dk(rc, g.r() * .1), true);
    g.path([[sd * 2.6, -2.6], [sd * (rw + 5), -4.5], [sd * (rw + 8.5), rz + 2]], 1.6);
    W.add(k, 'wall'); M.add(k, 'smooth'); K.add(k, 'rock');
    g.rocks(6, 20, R - 8).trees(10 + Math.round(s * 4), 22, R - 4, { ok: (x, z) => z < rz - 8 || Math.abs(x) > rw + 12 }).trees(16, R - 4, R + 30).scatter('bush', 14, 12, R - 4).scatter('grass', 26, 6, R - 4).birds(5, { z: rz, y: rh + 12 });
    const what = natural ? 'rock formation' : art ? 'painted rock shelter' : 'ancient carved rock';
    return {
      R, ground: set.ground, label: what,
      ...g.stops([g.at(sd * .4, 9.5, 0, rz, rh * .5), g.at(0, -1.6, 0, rz, rh * .45), natural ? g.at(-sd * 5.5, -4.5, 0, rz, rh * 1.3) : art ? g.at(sd * 1.2, rz + 3.4, -sd * 1.5, rz - 1, 1.6) : g.at(-sd * 2.2, rz + 9.2, sd * 1, rz + 6, 1.8), g.at(sd * (rw + 8.5), rz + 2.6, 0, rz, rh * .5)], g.at(0, zS - 3.2, 0, rz, rh * .5)),
      see: g.tell(['The path', natural ? ['The rocks', 'Great rounded boulders like these are usually what is left when softer, weathered rock has been washed away from round a harder core over a very long time.']
        : art ? ['The shelter', 'Old rock paintings usually survive under an overhang like this one, where the rain cannot reach the surface. Most were drawn in red and white earth colours.']
        : edict ? ['The rock', 'The edicts of the emperor Ashoka were usually cut into a smoothed face of a large boulder beside an old road, where travellers would pass. They date from the third century BCE.']
        : peck ? ['The rock', 'Rock engravings are pecked or scratched into the surface of the stone. They usually show best in the low light of early morning or evening.'] : ['The rock', 'Old inscriptions and reliefs were usually cut into a face of living rock that had first been dressed smooth, at a place where many people would pass.'],
        natural ? ['Under the tor', 'Rocks piled like this look as if they had been stacked, but they usually weathered where they stand: the joints between them are old cracks in a single mass of stone.']
        : art ? ['The back wall', 'The wall is drawn bare: this map does not know what is painted on the real one. A railing is often put up, because touching wears such paintings away.']
        : ['The carved face', `The face is drawn blank: what is cut into the real rock is not known to this map.${cover ? ' A roof is often built over such a surface to keep the rain off it.' : ' A railing often keeps hands away from such a surface.'}`],
        ['The outcrop', 'An outcrop like this was a landmark for the whole country round it, which is often why it was chosen for carvings, shelters and shrines.']])
    };
  }
  // inscribed slabs and hero stones stood up in a row on a platform, in a small walled yard with an old tree
  const R = Math.round(56 + s * 6), n = 4 + g.ri(0, 2) + Math.round(s * 4), pw = n * 1.25 + 1.6, cz = -3, YW = Math.max(13, pw / 2 + 8.5), zS = cz + 11.5, zN = cz - 9, roofed = s > .12 || g.chance(.5), tiles = ['dravida', 'kerala', 'deccan', 'kalinga', 'bengal'].includes(st.key);
  court(k, W, 0, (zS + zN) / 2, 2 * YW, zS - zN, 1.3, B, 4.2); piers(k, W, 0, zS, 4.2, 2, B); g.path([[0, R - 8], [0, cz + 4]], 2.6).pave(0, cz + 1.4, pw + 4, 7.6);
  W.box(0, 0, cz - 1.2, pw, .5, 2.4, B).box(0, .5, cz - 1.2, pw - .5, .1, 1.9, dk(B, .06)); k.block(0, cz - 1.2, pw, 2.4, 0, 2.4);
  for (let i = 0; i < n; i++) { const x = -pw / 2 + .8 + (i + .5) * (pw - 1.6) / n, w = g.rg(.6, 1), h = g.rg(1.2, 2.3) * (1 + s * .25), t = g.rg(.16, .26), z = cz - 1.2 + g.rg(-.15, .15), c = weather(C, g.r() * .3), ry = g.rg(-.12, .12), lean = g.rg(-.12, .05), np = h > 1.5 ? 3 : 2;
    K.frust(x, .6, z, w, t, w * .96, t * .9, h * .8, c, ry, 0, lean * .8).frust(x, .6 + h * .8, z + lean * .8, w * .96, t * .9, w * g.rg(.3, .7), t * .8, h * .2, c, ry, 0, lean * .2);
    if (i % 3 !== 1) for (let j = 0; j < np; j++) K.box(x, .6 + h * .8 * (j + .12) / np, z + t / 2 + lean * .8 * (j + .5) / np + .006, w * .76, h * .8 / np * .76, .02, dk(c, .18), ry); }
  if (roofed) { const rw2 = pw + 1.2, yf = 3.1, yb = 3.6, zf = cz + .5, zb = cz - 2.8; for (const q of [-1, 1]) for (const z of [zf - .3, zb + .3]) { M.box(q * (pw / 2 + .2), 0, z, .2, z > cz ? yf : yb, .2, '#5b4a3a'); k.block(q * (pw / 2 + .2), z, .2, .2, 0, 3); }
    M.hexa([[-rw2 / 2, yf - .15, zf + .5], [rw2 / 2, yf - .15, zf + .5], [rw2 / 2, yb, zb - .3], [-rw2 / 2, yb, zb - .3]], [[-rw2 / 2, yf - .05, zf + .5], [rw2 / 2, yf - .05, zf + .5], [rw2 / 2, yb + .1, zb - .3], [-rw2 / 2, yb + .1, zb - .3]], tiles ? '#a45a3c' : '#93a0a6').box(0, yf - .2, zf - .3, pw + .6, .14, .14, '#5b4a3a').box(0, yb - .14, zb + .3, pw + .6, .14, .14, '#5b4a3a'); }
  rail(k, M, -pw / 2 - .3, cz + .7, -1, cz + .7, .8, '#4d4238', { gap: 1.5, pw: .09 }); rail(k, M, 1, cz + .7, pw / 2 + .3, cz + .7, .8, '#4d4238', { gap: 1.5, pw: .09 });
  const tx = sd * (YW - 4.6), tz = cz + 5, lx = -sd * (YW - 4.2), lz = cz + 4.5; treeSeat(k, g, W, tx, tz, 2.4, B, 1.5);
  K.frust(lx, 0, lz, .8, .24, .76, .22, 1.3, weather(C, .2), .5, .25, -.5).box(lx + sd * 1.6, 0, lz + 1.2, 1.7, .22, .7, weather(C, .3), .8).frust(lx - sd * .6, 0, lz - 2.2, .7, .22, .5, .2, .7, C, -.4, 0, .2); k.block(lx, lz, 1.6, 1.6, 0, 1); g.keep(lx, lz, 3.4);
  g.bench(sd * (pw / 2 + 2.4 > YW - 2 ? YW - 2 : pw / 2 + 2.4), cz + 2.6, -sd * PI / 2).board(-sd * 3.6, zS - 2.4, sd * .5).lampPost(-sd * (pw / 2 + 1.6), cz + 4.4, 4.2, { light: 1 });
  W.add(k, 'wall'); M.add(k, 'smooth'); K.add(k, 'rock');
  g.trees(5, 6, YW + 2, { z: cz, ok: (x, z) => z < cz - 3.5 || Math.abs(x) > pw / 2 + 3 }).trees(22, YW + 6, R + 30).scatter('bush', 10, YW + 2, R - 4).scatter(['grass', 'flower'], 14, 6, YW - 1, { z: cz + 3 }).birds(4, { z: cz, y: 12 });
  return {
    R, ground: set.ground,
    ...g.stops([g.at(sd * .4, cz + 6.6, 0, cz - 1, 1.5), g.at(0, cz + 2.4, 0, cz - 1.2, 1.4), g.at(-sd * (pw / 2 - .4), cz + 1.9, sd * 1, cz - 1.2, 1.3), g.at(lx + sd * 2.6, lz + 2.4, lx, lz, .5)], g.at(0, zS - 2.4, 0, cz - 1, 1.7)),
    see: g.tell(['The yard', ['The row of stones', 'A hero stone usually remembers someone who died fighting, often in defence of the village and its cattle. An inscribed slab usually records a gift of land or money to a temple, a tank or a village.'],
      ['The panels', 'A hero stone is usually carved in two or three panels that are read from the bottom upwards. The stones are drawn blank here: this map does not know what is carved or written on the real ones.'],
      ['Stones not yet set up', 'Many such stones were found lying in fields or built into later walls. Where there is someone to look after them they are often stood up again together in one safe place.']])
  };
}

// ---- stepwell: a vav or baoli (one long flight of steps down through pillared landings to a well shaft) or a kund (a square tank with small flights of steps on all four sides) ----
// The pit is cut out of the ground with k.height; everything a visitor walks on down there is a floor of its own, and the paved rim hides the edge of the cut.
function stepwell(k, p, g) {
  const st = g.style, set = g.set, s = g.size, sd = g.chance(.5) ? 1 : -1, kund = says(g, 'kund', 'kunda', 'kunds', 'pushkarani', 'pushkarini', 'jhalra', 'stepped tank', 'stepped pond') || /kunda?\b/.test((g.row.name || '').toLowerCase());   // "Ramkund"
  const C = weather(st.stone, g.rg(.08, .2)), B = dk(C, .1), L = lt(C, .14), dark = dk(C, .55), D2 = weather(lt(C, .12), .08), W = sculpt(), M = sculpt(), P = sculpt(), ap = 3.8;
  const rim = (x, z, w, d, yb) => { W.box(x, yb, z, w, -yb, d, C); P.box(x, 0, z, w, .06, d, st.pave); k.floor(x, z, w, d, .06); };
  const yard = (GW, zG, zN) => { court(k, W, 0, (zG + zN) / 2, 2 * GW, zG - zN, 1.6, B, 4.4); piers(k, W, 0, zG, 4.4, 2.5, B); g.board(-sd * 4.4, zG - 3, sd * .5).lampPost(-2.7, zG - 1.5, 4.2, { light: 1 }).lampPost(2.7, zG - 1.5, 4.2, { light: 1 }); };
  if (kund) {
    const nL = s > .55 ? 5 : 4, dh = 1.45, fw = 1.05, tw = 2.1, a0 = 11.5 + s * 3.5 + (nL - 4) * 2.1, D = nL * dh, an = a0 - nL * tw, yb = -D - 1.6, A = i => a0 - i * tw, GW = a0 + ap + 7 + s * 3, zG = a0 + ap + 5.5, zN = -(a0 + ap + 8), R = Math.round(Math.hypot(GW, -zN) + 22);
    k.height = (x, z) => Math.abs(x) < a0 + .9 && Math.abs(z) < a0 + .9 ? yb - .4 : 0;
    const ring = (i0, i1, y, f) => { const o = (i0 + i1) / 2, w = i1 - i0; f(0, -o, 2 * i1, w, y); f(0, o, 2 * i1, w, y); f(-o, 0, w, 2 * i0, y); f(o, 0, w, 2 * i0, y); };
    ring(a0, a0 + ap, 0, (x, z, w, d) => rim(x, z, w, d, yb)); for (let i = 1; i <= nL; i++) ring(A(i), A(i - 1), -i * dh, (x, z, w, d, y) => { W.box(x, yb, z, w, y - yb, d, i % 2 ? B : C); k.floor(x, z, w, d, y); });
    (k.pools ||= []).push([0, 0, 2 * an, 2 * an, -D - .45]); W.box(0, yb, 0, 2 * an, .5, 2 * an, '#4a5a4f');
    // the flights: pairs that go down to left and right from a small platform, each row set half a step sideways from the one above, so that the whole wall is cut into diamonds
    const per = 5.4, fl = 2.4;
    for (let i = 1; i <= nL; i++) { const half = A(i - 1), yT = -(i - 1) * dh, yL = -i * dh, cs = []; for (let j = -4; j <= 4; j++) { const u = (j + (i % 2 ? 0 : .5)) * per; if (Math.abs(u) + fl + .3 < half - .5) cs.push(u); } if (!cs.length) cs.push(0);
      for (const [nx, nz] of FACES) for (const u of cs) { const at = (a, o) => [nz * a + nx * o, -nx * a + nz * o], o = half - fw / 2, [px, pz] = at(u, o); W.box(px, yL, pz, nx ? fw : .32, dh, nx ? .32 : fw, L); k.floor(px, pz, nx ? fw : .32, nx ? .32 : fw, yT + (i === 1 ? .06 : 0));
        for (const q of [-1, 1]) { for (let j = 0; j < 6; j++) { const [x, z] = at(u + q * (.16 + (j + .5) * fl / 6), o); W.box(x, yL, z, nx ? fw : fl / 6 + .01, dh * (5 - j) / 6 + .001, nx ? fl / 6 + .01 : fw, j % 2 ? C : L); }
          const [x0, z0] = at(u + q * .16, o), [x1, z1] = at(u + q * (.16 + fl), o), ax = nx ? 'z' : 'x', lowFirst = ax === 'x' ? x1 < x0 : z1 < z0; k.floor((x0 + x1) / 2, (z0 + z1) / 2, nx ? fw : fl, nx ? fl : fw, lowFirst ? yL : yT, lowFirst ? yT : yL, ax);
          const [hx, hz] = at(u + q * (fl + .45), half + .02); if (Math.abs(u + q * (fl + .45)) < half - 1) M.arch(hx, yL + .45, hz, .56, .78, Math.atan2(-nx, -nz), dark); } } }
    // kiosks at the corners, a pillared pavilion on the far side
    for (const qx of [-1, 1]) for (const qz of [-1, 1]) { const x = qx * (a0 + ap - 1.7), z = qz * (a0 + ap - 1.7); kiosk(M, x, .06, z, 2.5, C, D2); k.floor(x, z, 2.6, 2.6, .26); for (const a of [-1, 1]) for (const b of [-1, 1]) k.block(x + a * .88, z + b * .88, .3, .3, 0, 2); }
    const pz = -(a0 + ap / 2 + .2), pwd = Math.min(12, a0 * .9), hp = 3.1; for (let i = 0; i < 4; i++) for (const q of [-1, 1]) { const x = (i - 1.5) * pwd / 3, z = pz + q * 1.3; carved(M, x, .06, z, hp, .17, C); k.block(x, z, .4, .4, 0, hp); }
    M.box(0, hp + .06, pz, pwd + .8, .3, 3.4, L).frust(0, hp + .32, pz, pwd + 2.2, 4.8, pwd + 1, 3.6, .24, C).box(0, hp + .56, pz, pwd + .4, .4, 3, C); for (const q of [-1, 0, 1]) M.lathe(q * pwd * .33, hp + .96, pz, [[.95, 0], [.95, .15], ...scale(orb(.9, .8, 5, true), 1, 1, .15)], D2, 12).lathe(q * pwd * .33, hp + 1.9, pz, scale(FINIAL, .16, .2), D2, 6);
    yard(GW, zG, zN); g.path([[0, R - 8], [0, a0 + ap]], 3); treeSeat(k, g, W, -sd * (a0 + ap + 3.6), a0 + 1, 2.2, B); well(k, M, sd * (a0 + ap + 3.4), a0 - 2, B, 1); g.bench(sd * 4.6, a0 + ap + 1.2, PI).bench(-sd * (a0 + ap + 1), -3, sd * PI / 2);
    k.light(0, -D + 2.5, 0, '#ffe2b8', 40, a0 + 6); W.add(k, 'wall'); M.add(k, 'smooth'); P.add(k, 'pave'); g.keep(0, 0, a0 + ap + .5);
    g.trees(8 + Math.round(s * 5), a0 + ap + 3, GW + 5).trees(20, Math.hypot(GW, zG) * .9, R + 30).scatter('bush', 10, a0 + ap + 3, R - 4).birds(5, { z: 0, y: 14 }); if (set.dry) g.rocks(4, GW + 4, R - 6);
    return {
      R, ground: set.ground, label: 'stepped tank',
      ...g.stops([g.at(sd * .6, a0 + ap - .9, 0, -a0 * .45, -D * .85), g.at(sd * 2.2, A(2) + (tw - fw) / 2, -sd * 2, -A(2), -D + .5), g.at(-sd * (a0 + 1.2), a0 - 2.4, sd * a0 * .45, -a0 * .5, -D * .9), g.at(0, pz + .5, 0, a0 * .3, -D)], g.at(0, zG - 2.6, 0, -a0 * .45, -D * .8)),
      see: g.tell(['The rim', ['On the steps', 'A kund is a stepped tank, usually square and lined with stone on all four sides. As the water falls in the dry months people simply go further down: there is always a step at the edge of the water.'],
        ['From the corner', 'The small flights of steps are set in pairs, each row shifted half a step sideways from the one above, so that the walls seem cut into a pattern of diamonds. The small niches between them are usually empty now.'],
        ['The pavilion', 'A pillared pavilion usually stands on one side of such a tank, for shade and for looking over the water. Tanks like this are mostly filled by the monsoon and by water seeping in from the ground.']])
    };
  }
  const nF = s > .5 ? 4 : 3, dh = 2.6, rl = 5.2, ll = 4.2, cw = 5 + s * 2, wt = .9, hw = cw / 2 + wt, D = nF * dh, rs = cw / 2 + .2, len = nF * rl + (nF - 1) * ll + 3.2, z0 = Math.round(len * .42), zE = z0 - len, zs = zE - wt - rs, z1 = zs - rs - wt, yb = -D - 1.4, zm = (z0 + z1) / 2;
  const GW = hw + ap + 9 + s * 4, zG = z0 + ap + 14, zN = z1 - ap - 8, R = Math.round(Math.max(60, Math.hypot(GW, Math.max(zG, -zN)) + 20));
  k.height = (x, z) => Math.abs(x) < hw + .9 && z > z1 - .9 && z < z0 + .9 ? yb - .4 : 0;
  rim(0, z0 + ap / 2, 2 * hw + 2 * ap, ap, -.6); rim(0, z1 - ap / 2, 2 * hw + 2 * ap, ap, -.6); for (const q of [-1, 1]) rim(q * (hw + ap / 2), zm, ap, z0 - z1, -.6);
  // the two long walls with their parapets, the end of the pit
  for (const q of [-1, 1]) { W.box(q * (cw / 2 + wt / 2), yb, zm, wt, .06 - yb, z0 - z1, C); k.block(q * (cw / 2 + wt / 2), zm, wt, z0 - z1, yb, .95); M.box(q * (hw - .3), .06, zm - .2, .5, .8, z0 - z1 + .4, B).box(q * (hw - .3), .86, zm - .2, .66, .1, z0 - z1 + .5, L); }
  W.box(0, yb, z1 + wt / 2, cw, .06 - yb, wt, C); for (const q of [-1, 1]) { M.box(q * (cw / 4 + .65), .06, z1 + .25, cw / 2 - 1.3, .8, .5, B); k.block(q * (cw / 4 + .65), z1 + .25, cw / 2 - 1.3, .5, 0, .95); }
  // flights and landings, from the head of the stairs down to the last platform
  const lands = [], fy = []; { let z = z0, y = 0; for (let f = 0; f < nF; f++) { for (let i = 0; i < 10; i++) W.box(0, yb, z - (i + .5) * rl / 10, cw, y - (i + 1) * dh / 10 - yb, rl / 10 + .01, i % 2 ? C : L); k.floor(0, z - rl / 2, cw, rl, y - dh, y, 'z'); fy.push([z - rl, z, y - dh, y]);
      z -= rl; y -= dh; const l = f < nF - 1 ? ll : 3.2; W.box(0, yb, z - l / 2, cw, y - yb, l, B); k.floor(0, z - l / 2, cw, l, y); fy.push([z - l, z, y, y]); if (f < nF - 1) lands.push([z - l / 2, y]); z -= l; } }
  const floorY = z => { for (const [a, b, ya, yb2] of fy) if (z >= a && z <= b) return ya + (yb2 - ya) * (z - a) / (b - a); return 0; };
  // the wall before the shaft, with one opening to each storey; the round shaft, its water, a ledge to stand on at the bottom
  for (let j = 0; j < nF; j++) k.arch(0, -D + j * dh, zE - wt / 2, cw, dh + (j === nF - 1 ? .06 : 0), wt, 2.4, 2, C, { trim: L, m: 'wall' });
  W.lathe(0, yb, zs, [[rs, 0], [rs, .06 - yb]], dk(C, .06), 20, { inside: 1 }); (k.discs ||= []).push([0, zs, rs - .04, -D - .55]);
  for (let i = 0; i < 20; i++) { const sq = a => { const c = Math.cos(a), sn = Math.sin(a), f = (rs + wt + .02) / Math.max(Math.abs(c), Math.abs(sn)); return [[c * rs, .07, zs + sn * rs], [Math.max(-hw, Math.min(hw, c * f)), .07, zs + sn * f]]; }, [i0, o0] = sq(i / 20 * TAU), [i1, o1] = sq((i + 1) / 20 * TAU); P.poly([i0, o0, o1, i1], st.pave, [0, 1, 0]); }
  M.lathe(0, .07, zs, [[rs + .42, 0], [rs + .42, .7], [rs + .02, .7], [rs + .02, 0]], B, 20, { flat: 1 }); W.box(0, -D - .3, zE - wt - .5, 2.4, .3, 1, B); k.floor(0, zE - wt - .5, 2.4, 1, -D); M.box(0, -D, zE - wt - .95, 2.4, .22, .12, L);
  // a balcony over the shaft at the far end, and the frame from which water was drawn straight up
  P.box(0, -.15, z1 + wt + .2, 2.6, .22, 1.1, st.pave); k.floor(0, z1 + (wt + .6) / 2, 2.6, wt + .6, .075); rail(k, M, -1.3, z1 + wt + .68, 1.3, z1 + wt + .68, 1, '#4d4238', { gap: 1.3, pw: .08, y: .07 }); for (const q of [-1, 1]) rail(k, M, q * 1.3, z1 + .5, q * 1.3, z1 + wt + .68, 1, '#4d4238', { gap: 1.3, pw: .08, y: .07 });
  for (const q of [-1, 1]) { M.box(q * (hw - .3), .96, zs, .5, 2.6, .5, C).box(q * (hw - .3), 3.56, zs, .7, .16, .7, L); } M.box(0, 3.3, zs, 2 * hw, .2, .24, '#6a4d34').tube([sd * 1.1, 3.05, zs - .16], [sd * 1.1, 3.05, zs + .16], .2, .2, '#3d3a36', 10).tube([sd * 1.28, 3, zs], [sd * 1.28, -D - .5, zs], .015, .015, '#c9b48a', 3);
  // a pavilion of pillars and beams over every landing: one storey more at each landing down, and a domed kiosk above ground
  for (const [zc, yl] of lands) { const n = Math.round(-yl / dh), e = ll / 2 - .42, x0 = cw / 2 - .34;
    for (let j = 0; j < n; j++) { const y = yl + j * dh; for (const qx of [-1, 1]) for (const qz of [-1, 1]) carved(M, qx * x0, y, zc + qz * e, dh - .34, .17, j % 2 ? B : C); for (const qz of [-1, 1]) M.box(0, y + dh - .34, zc + qz * e, cw, .34, .44, L); for (const qx of [-1, 1]) M.box(qx * x0, y + dh - .34, zc, .44, .3, ll - .5, L); }
    for (const qx of [-1, 1]) for (const qz of [-1, 1]) k.block(qx * x0, zc + qz * e, .42, .42, yl, .1); M.box(0, -.1, zc, cw + .1, .22, ll, B); kiosk(M, 0, .12, zc, Math.min(3.1, cw * .5), C, D2); }
  // string courses and corbels at each storey along both walls, and small empty niches between them
  for (let j = 1; j < nF; j++) { const za = lands[j - 1][0] - ll / 2, zb = zE; for (const q of [-1, 1]) { M.box(q * (cw / 2 - .2), -j * dh - .22, (za + zb) / 2, .4, .22, za - zb, L); for (let z = za - .8; z > zb + .5; z -= 1.5) M.frust(q * (cw / 2 - .15), -j * dh - .5, z, .1, .3, .3, .3, .28, B); } }
  for (let j = 0; j < nF; j++) for (let z = z0 - 2.2; z > zE + 1.2; z -= 2.6) { const y = -(j + 1) * dh + .75; if (floorY(z) > y - .5 || lands.some(([zc]) => Math.abs(z - zc) < ll / 2 + .4)) continue; for (const q of [-1, 1]) M.arch(q * (cw / 2 - .02), y, z, .8, 1.15, -q * PI / 2, dark); }
  // the porch at the head of the stairs
  { const hp = 3.2, za = z0 + .45, zb = z0 + ap - .5, x0 = hw - .3; for (const qx of [-1, 1]) for (const z of [za, zb]) { carved(M, qx * x0, .06, z, hp, .2, C); k.block(qx * x0, z, .46, .46, 0, hp); }
    M.box(0, hp + .06, (za + zb) / 2, 2 * hw + .3, .32, zb - za + .7, L).frust(0, hp + .36, (za + zb) / 2, 2 * hw + 1.8, zb - za + 2.2, 2 * hw + .5, zb - za + .9, .24, C).box(0, hp + .6, (za + zb) / 2, 2 * hw - .2, .36, zb - za + .2, C);
    M.lathe(0, hp + .96, (za + zb) / 2, [[hw * .57, 0], [hw * .57, .2], ...scale(orb(.55, .44, 6, true), hw, hw, .2)], D2, 16).lathe(0, hp + 1.16 + hw * .43, (za + zb) / 2, scale(FINIAL, hw * .09, hw * .11), D2, 8); }
  yard(GW, zG, zN); g.path([[0, R - 8], [0, z0 + ap]], 3); treeSeat(k, g, W, -sd * (hw + ap + 4.6), z0 - 1, 2.3, B);
  { const x = sd * (hw + ap + 2.2), z = zs + 2; W.box(x, 0, z, 1.1, .62, 3.2, B); M.box(x, .5, z, .8, .08, 2.9, '#3a5560'); k.block(x, z, 1.1, 3.2, 0, .9); g.keep(x, z, 2.6); }
  g.bench(sd * (hw + ap + .9), z0 - 6, -sd * PI / 2).bench(-sd * (hw + ap + .9), zs + 3, sd * PI / 2);
  k.light(0, lands[0][1] + 2.2, lands[0][0], '#ffe2b8', 34, 16); k.light(0, -D + 2.2, zE + 3, '#ffe2b8', 30, 16); W.add(k, 'wall'); M.add(k, 'smooth'); P.add(k, 'pave'); g.keep(0, zs, rs + 3);
  g.trees(8 + Math.round(s * 5), hw + ap + 3, GW + 4, { z: zm }).trees(20, Math.hypot(GW, zG) * .95, R + 30).scatter('bush', 10, hw + ap + 3, R - 4).birds(5, { z: zm, y: 14 }); if (set.dry) g.rocks(4, GW + 5, R - 6);
  return {
    R, ground: set.ground,
    ...g.stops([g.at(sd * .6, zG - 4.4, 0, z0, 2.8), g.at(sd * .7, z0 + 1, 0, zE, -D + 3), g.at(sd * 1, lands[0][0] + .4, 0, zE, -D + 1.5), g.at(0, z1 + wt + .05, 0, zE - wt, -D * .42)], g.at(0, zG - 2.6, 0, z0, 3)),
    see: g.tell(['The gate', ['The steps', 'A stepwell of this kind, called a vav or a baoli, is a well with a stairway built down to it, so that the water can be reached in any season. The steps usually run in one straight line, broken by landings.'],
      ['The pillared landing', 'Each landing is usually roofed by a frame of pillars and beams, which also braces the long side walls against the earth behind them. It stays cool down here, and people used the landings to rest out of the heat.'],
      ['The well shaft', 'At the far end is the well itself, a round shaft from which water was also drawn straight up by rope. The water rises and falls with the seasons, covering more of the steps or fewer.']])
  };
}

const cemetery = monument;
export const ARCH = { tomb, 'tomb:chhatri': chhatri, ruins, 'ruins:stones': stones, stepwell };

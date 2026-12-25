// Pack of archetype builders: churches, mosques, dargahs, gurdwaras, synagogues and ashrams. See js/gen/README.md.
// Every scene here is a typical place of its kind and region, never a likeness: no names, no dates, no writing, no figures, blank
// boards and dials without numerals. Each building shows the forms of its own faith only, and an ashram shows the emblem of none.
import { T, PI, TAU, dk, lt, mix, grows, clean, words } from './common.js';

const SNOW = '#eef3f6', DARK = '#2b2520', WOOD = '#6b4a30', IRON = '#34383b', GLASS = '#34424a', GOLD = '#d9a93a', WHITE = '#f1e8d4';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- one collector = one kit call. Like parts() of common.js, with flat pieces of any outline, smooth round shapes, rods between
// two points and any three.js geometry. Pieces are only drawn: the builder adds k.block() where they must stop the visitor. ----
const FACE = [[1, 0, 0, [.5, 0, .5, .5, 0, -.5, .5, 1, -.5, .5, 1, .5]], [-1, 0, 0, [-.5, 0, -.5, -.5, 0, .5, -.5, 1, .5, -.5, 1, -.5]], [0, 1, 0, [-.5, 1, .5, .5, 1, .5, .5, 1, -.5, -.5, 1, -.5]],
  [0, -1, 0, [-.5, 0, -.5, .5, 0, -.5, .5, 0, .5, -.5, 0, .5]], [0, 0, 1, [-.5, 0, .5, .5, 0, .5, .5, 1, .5, -.5, 1, .5]], [0, 0, -1, [.5, 0, -.5, -.5, 0, -.5, -.5, 1, -.5, .5, 1, -.5]]];
function mk() {
  const P = [], N = [], C = [], I = [], col = new T.Color(), va = new T.Vector3(), vb = new T.Vector3(); let v = 0;
  const put = (x, y, z, nx, ny, nz) => { P.push(x, y, z); N.push(nx, ny, nz); C.push(col.r, col.g, col.b); return v++; };
  const B = {
    get count() { return v; },
    // a flat piece through the points, given anticlockwise as seen from the side that shows (convex, or star-shaped round its first point)
    poly(pts, c) { col.set(c); const a = pts[0], b = pts[1], d = pts[pts.length - 1]; va.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); vb.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]); va.cross(vb).normalize(); const i0 = v; for (const q of pts) put(q[0], q[1], q[2], va.x, va.y, va.z); for (let i = 1; i < pts.length - 1; i++) I.push(i0, i0 + i, i0 + i + 1); return B; },
    // box: x, z centre, y base; ry turns it about its own upright axis
    box(x, y, z, w, h, d, c, ry = 0) { col.set(c); const cs = Math.cos(ry), sn = Math.sin(ry); for (const [nx, ny, nz, q] of FACE) { const i0 = v; for (let i = 0; i < 12; i += 3) { const a = q[i] * w, b = q[i + 2] * d; put(x + a * cs + b * sn, y + q[i + 1] * h, z - a * sn + b * cs, nx * cs + nz * sn, ny, -nx * sn + nz * cs); } I.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3); } return B; },
    // upright post with n flat sides: radius r at the foot, rt at the top; a0 turns it (n = 4, a0 = PI / 4 is a square post)
    post(x, y, z, r, h, c, rt = r, n = 8, a0 = 0) {
      col.set(c); const sl = Math.atan2(r - rt, h), cy = Math.sin(sl), cr = Math.cos(sl);
      for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, b = a0 + (i + 1) / n * TAU, m = (a + b) / 2, nx = Math.cos(m) * cr, nz = -Math.sin(m) * cr, i0 = v; put(x + Math.cos(a) * r, y, z - Math.sin(a) * r, nx, cy, nz); put(x + Math.cos(b) * r, y, z - Math.sin(b) * r, nx, cy, nz); put(x + Math.cos(b) * rt, y + h, z - Math.sin(b) * rt, nx, cy, nz); put(x + Math.cos(a) * rt, y + h, z - Math.sin(a) * rt, nx, cy, nz); I.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3); }
      if (rt > .02) { const i0 = v; for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; put(x + Math.cos(a) * rt, y + h, z - Math.sin(a) * rt, 0, 1, 0); } for (let i = 1; i < n - 1; i++) I.push(i0, i0 + i, i0 + i + 1); }
      return B;
    },
    // a round shape with smooth sides: prof = [[radius, height], ...] from the bottom up; null in the list starts a new surface (a crisp
    // edge). o.lobes and o.dep flute it (a ribbed dome), o.cap = false leaves the top open.
    lathe(x, y, z, prof, c, n = 14, o = {}) {
      col.set(c); const lob = o.lobes || 0, dep = o.dep || 0, a0 = o.a0 || 0, segs = [[]]; for (const q of prof) q ? segs[segs.length - 1].push(q) : segs.push([]);
      for (const G of segs) {
        const m = G.length; if (m < 2) continue; const at = (i, j) => { const a = a0 + j / n * TAU, r = G[i][0] * (lob ? 1 + dep * Math.cos(lob * a) : 1); return [Math.cos(a) * r, G[i][1], -Math.sin(a) * r]; }, i0 = v;
        for (let i = 0; i < m; i++) for (let j = 0; j <= n; j++) { const q = at(i, j), u0 = at(i, j - 1), u1 = at(i, j + 1), w0 = at(Math.max(0, i - 1), j), w1 = at(Math.min(m - 1, i + 1), j); va.set(u1[0] - u0[0], u1[1] - u0[1], u1[2] - u0[2]); vb.set(w1[0] - w0[0], w1[1] - w0[1], w1[2] - w0[2]); va.cross(vb); va.lengthSq() > 1e-18 ? va.normalize() : va.set(0, 1, 0); put(x + q[0], y + q[1], z + q[2], va.x, va.y, va.z); }
        for (let i = 0; i < m - 1; i++) for (let j = 0; j < n; j++) { const a = i0 + i * (n + 1) + j, b = a + n + 1; I.push(a, a + 1, b + 1, a, b + 1, b); }
        const top = G[m - 1]; if (o.cap !== false && top[0] > .02) { const j0 = v; for (let j = 0; j < n; j++) { const q = at(m - 1, j); put(x + q[0], y + q[1], z + q[2], 0, 1, 0); } for (let j = 1; j < n - 1; j++) I.push(j0, j0 + j, j0 + j + 1); }
      }
      return B;
    },
    // a flat round piece lying at height y, seen from above
    disc(x, y, z, r, c, n = 16) { col.set(c); const i0 = v; for (let j = 0; j < n; j++) { const a = j / n * TAU; put(x + Math.cos(a) * r, y, z - Math.sin(a) * r, 0, 1, 0); } for (let j = 1; j < n - 1; j++) I.push(i0, i0 + j, i0 + j + 1); return B; },
    // a round bar from point a to point b (radius r at a, r2 at b), closed at both ends
    rod(a, b, r, c, n = 6, r2 = r) {
      col.set(c); const d = va.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length() || 1; d.multiplyScalar(1 / L); const u = Math.abs(d.y) > .99 ? vb.set(1, 0, 0) : vb.set(d.z, 0, -d.x).normalize(), ux = u.x, uy = u.y, uz = u.z, dx = d.x, dy = d.y, dz = d.z, wx = dy * uz - dz * uy, wy = dz * ux - dx * uz, wz = dx * uy - dy * ux, i0 = v;
      for (let j = 0; j <= n; j++) { const t = j / n * TAU, cs = Math.cos(t), s = Math.sin(t), nx = cs * ux + s * wx, ny = cs * uy + s * wy, nz = cs * uz + s * wz; put(a[0] + nx * r, a[1] + ny * r, a[2] + nz * r, nx, ny, nz); put(b[0] + nx * r2, b[1] + ny * r2, b[2] + nz * r2, nx, ny, nz); }
      for (let j = 0; j < n; j++) { const q = i0 + j * 2; I.push(q, q + 2, q + 3, q, q + 3, q + 1); }
      for (const [e, rr, s] of [[b, r2, 1], [a, r, -1]]) { if (rr < .02) continue; const j0 = v; for (let j = 0; j < n; j++) { const t = j / n * TAU * s, cs = Math.cos(t), sn = Math.sin(t); put(e[0] + (cs * ux + sn * wx) * rr, e[1] + (cs * uy + sn * wy) * rr, e[2] + (cs * uz + sn * wz) * rr, dx * s, dy * s, dz * s); } for (let j = 1; j < n - 1; j++) I.push(j0, j0 + j, j0 + j + 1); }
      return B;
    },
    // any three.js geometry that has normals, turned by ry about the upright axis and moved to (x, y, z)
    geo(g, x, y, z, c, ry = 0, s = 1) {
      col.set(c); const cs = Math.cos(ry), sn = Math.sin(ry), q = g.attributes.position, nm = g.attributes.normal, i0 = v; for (let i = 0; i < q.count; i++) { const a = q.getX(i) * s, b = q.getZ(i) * s, na = nm.getX(i), nb = nm.getZ(i); put(x + a * cs + b * sn, y + q.getY(i) * s, z - a * sn + b * cs, na * cs + nb * sn, nm.getY(i), -na * sn + nb * cs); }
      if (g.index) for (let i = 0; i < g.index.count; i++) I.push(i0 + g.index.getX(i)); else for (let i = 0; i < q.count; i++) I.push(i0 + i); return B;
    },
    add(k, m = 'smooth') { if (!v) return k; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return k.add(g, 0, 0, 0, 1, 1, 1, '#ffffff', m); }
  };
  return B;
}

// ---- shapes built from the collector ----
// the curve of an arch from its right springing over the crown to its left: 'p' the pointed arch of Indian mosques, 'c' the same with cusps,
// 'g' the two-centred Gothic arch, 'r' round, 'f' a flat lintel. ow wide, oh to the crown, sp: height of the jambs
function archPts(kind, ow, oh, sp) {
  const a = ow / 2, L = [];
  if (kind === 'f') return [[a, oh], [-a, oh]];
  if (kind === 'r') { const s0 = sp ?? Math.max(0, oh - a); for (let i = 0; i <= 10; i++) { const t = i / 10 * PI; L.push([a * Math.cos(t), s0 + (oh - s0) * Math.sin(t)]); } return L; }
  if (kind === 'g') { const s0 = Math.min(sp ?? oh * .56, oh - a * 1.02), h = oh - s0, r = (a * a + h * h) / (2 * a), th = Math.asin(Math.min(1, h / r)); for (let i = 0; i <= 6; i++) { const t = i / 6 * th; L.push([a - r + r * Math.cos(t), s0 + r * Math.sin(t)]); } for (let i = 5; i >= 0; i--) L.push([-L[i][0], L[i][1]]); return L; }
  if (kind === 'c') { const s0 = sp ?? oh * .6, cy = s0 + (oh - s0) * .72, yc = s0 * .8; for (let i = 0; i <= 14; i++) { const t = i / 14, f = 1 - .1 * (1 - Math.abs(Math.sin(t * 3.5 * PI))), y = s0 * (1 - t) * (1 - t) + 2 * cy * t * (1 - t) + oh * t * t; L.push([a * (1 - t * t) * f, yc + (y - yc) * f]); } for (let i = 13; i >= 0; i--) L.push([-L[i][0], L[i][1]]); return L; }
  const s0 = sp ?? oh * .62, cy = s0 + (oh - s0) * .72; for (let i = 0; i <= 5; i++) { const t = i / 5; L.push([a * (1 - t * t), s0 * (1 - t) * (1 - t) + 2 * cy * t * (1 - t) + oh * t * t]); } for (let i = 4; i >= 0; i--) L.push([-L[i][0], L[i][1]]); return L;
}
// a wall w wide, h high and t thick standing on (x, y, z) and facing along ry, with real openings through it. opens: [u, v, ow, oh, kind, sp]:
// v = 0 makes a doorway, kind 'o' a round window. top: more points of the outline above h, from right to left (a gable: [[0, h + rise]])
function pierce(B, x, y, z, ry, w, h, t, c, opens = [], top = []) {
  const s = new T.Shape(); s.moveTo(-w / 2, 0);
  for (const [u, , ow, oh, kind, sp] of opens.filter(o => !o[1]).sort((a, b) => a[0] - b[0])) { const L = archPts(kind || 'p', ow, oh, sp); s.lineTo(u - ow / 2, 0); for (let i = L.length - 1; i >= 0; i--) s.lineTo(u + L[i][0], L[i][1]); s.lineTo(u + ow / 2, 0); }
  s.lineTo(w / 2, 0); s.lineTo(w / 2, h); for (const [a, b] of top) s.lineTo(a, b); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
  for (const [u, v0, ow, oh, kind, sp] of opens) if (v0) { const q = new T.Path(); if (kind === 'o') q.absarc(u, v0 + ow / 2, ow / 2, 0, TAU, false); else { q.moveTo(u - ow / 2, v0); q.lineTo(u + ow / 2, v0); for (const [a, b] of archPts(kind || 'p', ow, oh, sp)) q.lineTo(u + a, v0 + b); q.lineTo(u - ow / 2, v0); } s.holes.push(q); }
  return B.geo(new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -t / 2), x, y, z, c, ry);
}
// a wall face to draw on: (ox, oz) a point on the face, ry the way it looks (0: towards +z, PI / 2: towards +x). u runs to the right
// as you look at the face, v is the height, e the distance in front of it.
function face(B, ox, oz, ry = 0) {
  const fx = Math.sin(ry), fz = Math.cos(ry), rx = fz, rz = -fx, at = (u, v, e = 0) => [ox + rx * u + fx * e, v, oz + rz * u + fz * e];
  const F = {
    B, ry, at,
    rect(u, v, w, h, c, e = .05) { B.poly([at(u - w / 2, v, e), at(u + w / 2, v, e), at(u + w / 2, v + h, e), at(u - w / 2, v + h, e)], c); return F; },
    // a flat panel with an arched head standing on (u, v)
    panel(u, v, w, h, kind, c, e = .09, sp) { if (kind === 'f') return F.rect(u, v, w, h, c, e); const L = archPts(kind, w, h, sp), c0 = at(u, v + h * .3, e), pts = [[-w / 2, 0], [w / 2, 0], ...L, [-w / 2, 0]]; for (let i = 0; i < pts.length - 1; i++) B.poly([c0, at(u + pts[i][0], v + pts[i][1], e), at(u + pts[i + 1][0], v + pts[i + 1][1], e)], c); return F; },
    disc(u, v, r, c, e = .09, n = 18) { B.poly(Array.from({ length: n }, (_, i) => at(u + Math.cos(i / n * TAU) * r, v + Math.sin(i / n * TAU) * r, e)), c); return F; },
    // a window: a pale frame, a dark panel and a sill. o.bars: glazing bars; o.slats: louvres; o.shut: the colour of closed shutters
    win(u, v, w, h, kind, dark, frame, o = {}) {
      if (frame) F.panel(u, v - .1, w + .36, h + .28, kind, frame, .04); F.panel(u, v, w, h, kind, o.shut || dark, .08);
      if (o.shut) F.rect(u, v, .05, h * (kind === 'f' ? 1 : .8), dk(o.shut, .35), .1); else if (o.slats) for (let i = 1; i < o.slats; i++) F.rect(u, v + h * .72 * i / o.slats, w * .86, .06, frame || lt(dark, .3), .1); else if (o.bars) { F.rect(u, v, .06, h * (kind === 'f' ? 1 : .85), frame, .1); F.rect(u, v + h * .45, w, .06, frame, .1); }
      if (frame && o.sill !== false) F.box(u, v - .2, w + .5, .12, .2, frame); return F;
    },
    box(u, v, w, h, d, c, e = 0) { const q = at(u, v, e + d / 2); B.box(q[0], v, q[2], w, h, d, c, ry); return F; },
    post(u, v, e, r, h, c, rt = r, n = 8, a0 = 0) { const q = at(u, v, e); B.post(q[0], v, q[2], r, h, c, rt, n, a0 + ry); return F; }
  };
  return F;
}
// a pitched roof over a building w by d whose side walls end at height y: ridge along x, or along z with turn. The eaves and the verges reach
// ov beyond the walls; gc is the colour of the two gable walls (null: none are drawn).
function gable(B, x, y, z, w, d, rise, c, turn = false, gc = null, ov = .6) {
  const L = (turn ? d : w) / 2, sp = (turn ? w : d) / 2, sl = rise / sp, P = (u, q, e) => turn ? [x + q, y + e, z + u] : [x + u, y + e, z + q], un = dk(c, .4), th = .14;
  for (const s of [1, -1]) { const e0 = P(-(L + ov) * s, (sp + ov) * s, -ov * sl), e1 = P((L + ov) * s, (sp + ov) * s, -ov * sl), r1 = P((L + ov) * s, 0, rise), r0 = P(-(L + ov) * s, 0, rise), q = turn ? [e1, e0, r0, r1] : [e0, e1, r1, r0]; B.poly(q, c); B.poly(q.slice().reverse().map(a => [a[0], a[1] - th, a[2]]), un); }
  if (gc) for (const s of [1, -1]) { const g0 = P(s * L, -sp, 0), g1 = P(s * L, sp, 0), gt = P(s * L, 0, rise), q = s > 0 ? [g1, g0, gt] : [g0, g1, gt]; B.poly(turn ? q.slice().reverse() : q, gc); }
  return B;
}
// a hipped roof over a building w by d whose walls end at height y (a pyramid over a square); the ridge runs along the longer side
function hip(B, x, y, z, w, d, rise, c, ov = .6) {
  const m = Math.min(w, d) / 2, sl = rise / m, a = w / 2 + ov, b = d / 2 + ov, r = Math.abs(w - d) / 2, ye = y - ov * sl, E = [[-a, b], [a, b], [a, -b], [-a, -b]].map(([u, q]) => [x + u, ye, z + q]), top = y + rise;
  if (r < .01) for (let i = 0; i < 4; i++) B.poly([E[i], E[(i + 1) % 4], [x, top, z]], c);
  else if (d > w) { const R1 = [x, top, z + r], R2 = [x, top, z - r]; B.poly([E[0], E[1], R1], c); B.poly([E[1], E[2], R2, R1], c); B.poly([E[2], E[3], R2], c); B.poly([E[3], E[0], R1, R2], c); }
  else { const R1 = [x - r, top, z], R2 = [x + r, top, z]; B.poly([E[0], E[1], R2, R1], c); B.poly([E[1], E[2], R2], c); B.poly([E[2], E[3], R1, R2], c); B.poly([E[3], E[0], R1], c); }
  B.poly([E[3], E[2], E[1], E[0]], dk(c, .4)); return B;
}
// lean-to roofs round a rectangle w by d: from the wall at height y out by `out` and down by `drop`, on the sides named ('SNEW')
function skirt(B, x, y, z, w, d, out, drop, c, sides = 'SNEW') {
  const a = w / 2, b = d / 2, has = s => sides.includes(s), A = s => a + (has(s) ? out : 0), Z = s => b + (has(s) ? out : 0), yl = y - drop, un = dk(c, .4), q = (...L) => { B.poly(L, c); B.poly(L.slice().reverse().map(e => [e[0], e[1] - .1, e[2]]), un); };
  if (has('S')) q([x - A('W'), yl, z + b + out], [x + A('E'), yl, z + b + out], [x + a, y, z + b], [x - a, y, z + b]);
  if (has('N')) q([x + A('E'), yl, z - b - out], [x - A('W'), yl, z - b - out], [x - a, y, z - b], [x + a, y, z - b]);
  if (has('E')) q([x + a + out, yl, z + Z('S')], [x + a + out, yl, z - Z('N')], [x + a, y, z - b], [x + a, y, z + b]);
  if (has('W')) q([x - a - out, yl, z - Z('N')], [x - a - out, yl, z + Z('S')], [x - a, y, z + b], [x - a, y, z - b]);
  return B;
}
// profile of a dome of radius r: h its height as a share of r, on the swelling of an onion dome, pt a pointed crown
const domeProf = (r, h = 1, on = 0, m = 9, pt = 0) => Array.from({ length: m + 1 }, (_, i) => { const t = i / m, a = t * PI / 2; return [r * Math.max(.001, Math.cos(a) * (1 + on * Math.sin(t * PI) * 1.6)), r * (Math.sin(a) * h * (1 + on * t * 1.4) + pt * t * t * t * t)]; });
const finial = (B, x, y, z, f, c = GOLD) => B.lathe(x, y, z, [[f * .34, 0], [f * .4, f * .22], [f * .12, f * .5], [f * .26, f * .78], [f * .1, f * 1.02], [.001, f * 1.7]], c, 8);
// a dome with a finial (o.fin: its colour, or null for none; o.au: the collector the finial goes to). Returns the height of its crown
function dome(B, x, y, z, r, c, o = {}) {
  const h = o.h ?? 1, on = o.on ?? 0, top = r * (h * (1 + on * 1.4) + (o.pt || 0)); B.lathe(x, y, z, domeProf(r, h, on, o.m || 9, o.pt || 0), c, o.n || 16, { lobes: o.lobes, dep: o.dep });
  if (o.fin !== null) finial(o.au || B, x, y + top - r * .05, z, r * (o.f || .3), o.fin || GOLD); return y + top;
}
// a domed kiosk (chhatri) on n posts, s wide; returns the height of the crown of its dome
function kiosk(B, x, y, z, s, c, dc = c, n = 4, o = {}) {
  const sq = n === 4, a0 = sq ? PI / 4 : 0, R = s * (sq ? .78 : .7); B.post(x, y, z, R * 1.05, s * .12, c, R * 1.05, sq ? 4 : n, a0);
  for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; B.post(x + Math.cos(a) * R * .82, y + s * .12, z - Math.sin(a) * R * .82, s * .065, s * .85, c, s * .055, 6); }
  B.post(x, y + s * .97, z, R * 1.42, s * .09, lt(c, .08), R * 1.3, sq ? 4 : n, a0); B.post(x, y + s * 1.06, z, R * .92, s * .1, c, R * .86, sq ? 4 : Math.max(n, 8), a0);
  return dome(B, x, y + s * 1.16, z, s * .56, dc, { h: o.h ?? .95, on: o.on ?? .06, n: 12, fin: o.fin, au: o.au, lobes: o.lobes, dep: o.dep, pt: o.pt });
}
// a plain cross h high, its arms along x when ry = 0
const cross = (B, x, y, z, h, c, t = .2, ry = 0) => B.box(x, y, z, t, h, t, c, ry).box(x, y + h * .6, z, h * .56, t, t * .9, c, ry);

// ---- the collectors of a scene and the small things every scene needs ----
function sceneKit(k, g) {
  const W = mk(), S = mk(), Au = mk(), Gl = mk(), Pv = mk(), Gd = mk(), Lf = mk(), Q = { k, g, W, S, Au, Gl, Pv, Gd, Lf };
  // a lamp post that costs no kit call of its own
  Q.lamp = (x, z, h = 4.2, y = 0) => { S.post(x, y, z, .16, .34, '#2f3437', .1).post(x, y + .34, z, .06, h - .34, '#3a4043', .05).box(x, y + h, z, .3, .06, .3, '#2f3437'); Gl.lathe(x, y + h + .06, z, [[.1, 0], [.14, .12], [.1, .26], [.001, .32]], '#ffcf6b', 6); k.block(x, z, .3, .3, y, y + h); g.keep(x, z, .8); return Q; };
  // a bench facing along ry (0: towards +z)
  Q.bench = (x, z, ry = 0, y = 0, c = '#7a5a3c') => { const fx = Math.sin(ry), fz = Math.cos(ry); S.box(x, y + .4, z, 1.8, .07, .46, c, ry).box(x - fx * .21, y + .5, z - fz * .21, 1.8, .42, .06, c, ry); for (const s of [-1, 1]) S.box(x + fz * s * .75, y, z - fx * s * .75, .08, .4, .42, dk(c, .3), ry); const q = Math.abs(fx) > .7; k.block(x, z, q ? .5 : 1.8, q ? 1.8 : .5, y, y + .9); g.keep(x, z, 1.4); return Q; };
  // a notice board with nothing written on it: this map does not know what the real one says
  Q.board = (x, z, ry = 0, c = '#5b4a3a') => { const fx = Math.sin(ry), fz = Math.cos(ry); for (const s of [-1, 1]) S.box(x + fz * s * .8, 0, z - fx * s * .8, .1, 2.1, .1, c, ry); S.box(x, .95, z, 1.9, 1.05, .07, dk(c, .1), ry).box(x + fx * .04, 1.02, z + fz * .04, 1.7, .9, .03, '#e7dfcc', ry).box(x, 2.1, z, 2.2, .07, .5, c, ry); k.block(x, z, Math.abs(fz) > .7 ? 1.9 : .4, Math.abs(fz) > .7 ? .4 : 1.9, 0, 2.1); g.keep(x, z, 1.6); return Q; };
  // a market stall: a counter with goods under a sloping cloth roof on four poles; side: +1 opens towards +x, -1 towards -x, 0 towards +z.
  // goods: colours of the heaps; flat: the goods are folded cloth instead of heaps
  Q.stall = (x, z, side, cloth, goods, flat) => {
    const tx = side === 0, w = tx ? 3 : 2.4, d = tx ? 2.4 : 3; S.box(x, 0, z, w, .95, d, '#9b7450'); for (const a of [-1, 1]) for (const b of [-1, 1]) S.box(x + a * (w / 2 - .06), 0, z + b * (d / 2 - .06), .08, 2.5, .08, '#6a4d34');
    const lo = 2.15, hi = 2.95, o = .35, P = tx ? [[x - w / 2 - o, lo, z + d / 2 + o], [x + w / 2 + o, lo, z + d / 2 + o], [x + w / 2 + o, hi, z - d / 2 - o], [x - w / 2 - o, hi, z - d / 2 - o]] : side > 0 ? [[x + w / 2 + o, lo, z + d / 2 + o], [x + w / 2 + o, lo, z - d / 2 - o], [x - w / 2 - o, hi, z - d / 2 - o], [x - w / 2 - o, hi, z + d / 2 + o]] : [[x - w / 2 - o, lo, z - d / 2 - o], [x - w / 2 - o, lo, z + d / 2 + o], [x + w / 2 + o, hi, z + d / 2 + o], [x + w / 2 + o, hi, z - d / 2 - o]];
    S.poly(P, cloth); S.poly(P.slice().reverse().map(q => [q[0], q[1] - .04, q[2]]), dk(cloth, .3)); const V = [P[0], P[1], [P[1][0], lo - .4, P[1][2]], [P[0][0], lo - .4, P[0][2]]]; S.poly(V, lt(cloth, .12)); S.poly(V.slice().reverse(), dk(cloth, .1));
    for (const [e0, e1] of [[P[1], P[2]], [P[3], P[0]]]) { const E = [e0, e1, [e1[0], e1[1] - .36, e1[2]], [e0[0], e0[1] - .36, e0[2]]]; S.poly(E, lt(cloth, .2)); S.poly(E.slice().reverse(), dk(cloth, .12)); }
    for (let j = 0; j < 6; j++) { const gx = x + ((j % 3) - 1) * w * .28, gz = z + (Math.floor(j / 3) - .5) * d * .42, c = goods[j % goods.length]; flat ? S.box(gx, .95, gz, w * .22, .1 + (j % 3) * .06, d * .3, c) : S.lathe(gx, .95, gz, [[.3, 0], [.24, .14], [.001, .24]], c, 6); }
    k.block(x, z, w, d, 0, 1.2); g.keep(x, z, 2.6); return Q;
  };
  // a well: a round kerb, two posts and a beam with a pulley
  Q.well = (x, z, c, r = 1.3) => { W.lathe(x, 0, z, [[r + .25, 0], [r + .25, .75], null, [r + .25, .75], [r - .2, .85], null, [r - .2, .85], [r - .2, .3]], c, 14, { cap: false }); S.disc(x, .32, z, r - .18, '#27353a', 14); for (const s of [-1, 1]) S.box(x + s * (r + .05), 0, z, .22, 2.5, .22, lt(c, .1)); S.box(x, 2.5, z, r * 2 + .6, .2, .24, WOOD).rod([x, 2.3, z - .1], [x, 2.3, z + .1], .2, IRON, 8); k.block(x, z, r * 2 + .5, r * 2 + .5, 0, 1.2); g.keep(x, z, r + 1.6); return Q; };
  // a tree on a round stone platform to sit on; the tree is one that grows here, or none
  Q.treeSeat = (x, z, c, r = 2.4, s = 1.15) => { W.lathe(x, 0, z, [[r, 0], [r, .5], null, [r, .5], [r - .25, .56]], c, 16, { cap: false }); Gd.disc(x, .57, z, r - .25, g.white('#6a573d'), 16); k.block(x, z, r * 1.7, r * 1.7, 0, .56); const kind = g.set.trees.find(t => t === 'tree' || t === 'dry' || t === 'pine'); if (kind) k.scatter(kind, [[x, .56, z, s, g.r() * 6]]); else g.r(); g.keep(x, z, r + 1.5); return Q; };
  // a clay pot with a shrub in it. The shrub is drawn here: the engine clears scattered bushes from around the stops
  Q.pot = (x, z, y = 0, s = 1) => { const c = ['#4f7c37', '#5c8a3f', '#44702f'][Math.floor(g.r() * 3)], a = g.r() * 6; S.lathe(x, y, z, [[.2 * s, 0], [.34 * s, .3 * s], [.3 * s, .5 * s], [.24 * s, .52 * s]], '#a8623f', 8, { cap: false }); Lf.lathe(x, y + .44 * s, z, [[.1 * s, 0], [.36 * s, .16 * s], [.42 * s, .4 * s], [.27 * s, .62 * s], [.001, .74 * s]], c, 6, { a0: a }).lathe(x + Math.cos(a) * .2 * s, y + .5 * s, z + Math.sin(a) * .2 * s, [[.05 * s, 0], [.25 * s, .12 * s], [.2 * s, .36 * s], [.001, .48 * s]], dk(c, .12), 5, { a0: a }); g.keep(x, z, .7); return Q; };
  // a flight of steps drawn in a collector, with the sloping floor to climb it: (x, z) the middle of the foot; dir as g.steps
  Q.steps = (x, z, w, y0, y1, dir = 'S', c, run, M = W) => {
    const H = y1 - y0, n = Math.max(1, Math.round(H / .19)); run ||= H * 1.6; const ns = dir === 'S' || dir === 'N', s = dir === 'S' || dir === 'E' ? -1 : 1, d = run / n;
    for (let i = 0; i < n; i++) { const L = run - i * d, m = s * (i * d + L / 2); ns ? M.box(x, y0, z + m, w, H * (i + 1) / n, L, c) : M.box(x + m, y0, z, L, H * (i + 1) / n, w, c); }
    ns ? k.floor(x, z + s * run / 2, w, run, s < 0 ? y1 : y0, s < 0 ? y0 : y1, 'z') : k.floor(x + s * run / 2, z, run, w, s < 0 ? y1 : y0, s < 0 ? y0 : y1, 'x');
    if (H > 1.1) { const f = Math.min(1, .9 / H), L = run * (1 - f), m = s * run * (1 + f) / 2; ns ? k.block(x, z + m, w, L, y0, y0 + 1.1) : k.block(x + m, z, L, w, y0, y0 + 1.1); } return run;
  };
  // a raised tank standing on a floor at height y: a kerb all round and real water, which the engine draws; nobody can walk into it
  Q.basin = (x, z, w, d, y, c, kh = .5, t = .35) => { W.box(x, y, z - d / 2 + t / 2, w, kh, t, c).box(x, y, z + d / 2 - t / 2, w, kh, t, c).box(x - w / 2 + t / 2, y, z, t, kh, d - 2 * t, c).box(x + w / 2 - t / 2, y, z, t, kh, d - 2 * t, c); S.box(x, y, z, w - 2 * t, .1, d - 2 * t, '#2c4245'); (k.pools ||= []).push([x, z, w - 2 * t, d - 2 * t, y + kh - .13]); k.block(x, z, w, d, y, y + kh + .5); g.keep(x, z, Math.hypot(w, d) / 2 + .5); return Q; };
  // a straight low wall along x or z with a coping; it stops the visitor
  Q.wall = (x1, z1, x2, z2, h, c, t = .5, M = W, cap) => { const ax = Math.abs(x2 - x1) > Math.abs(z2 - z1), L = ax ? Math.abs(x2 - x1) : Math.abs(z2 - z1), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2; if (L < .2) return Q; M.box(cx, 0, cz, ax ? L : t, h, ax ? t : L, c); S.box(cx, h, cz, ax ? L + .1 : t + .22, .12, ax ? t + .22 : L + .1, g.snow ? mix(cap || lt(c, .14), SNOW, .85) : cap || lt(c, .14)); k.block(cx, cz, ax ? L : t, ax ? t : L, 0, h + .7); return Q; };
  // a walled yard w by d round (x, z) with a gap gw wide in its +z side (at x + off): returns the middle of the gap
  Q.yard = (x, z, w, d, h, c, gw = 4, o = {}) => { const X0 = x - w / 2, X1 = x + w / 2, Z0 = z - d / 2, Z1 = z + d / 2, m = x + (o.off || 0), M = o.M || W; Q.wall(X0, Z0, X1, Z0, h, c, o.t, M, o.cap).wall(X0, Z0, X0, Z1, h, c, o.t, M, o.cap).wall(X1, Z0, X1, Z1, h, c, o.t, M, o.cap).wall(X0, Z1, m - gw / 2, Z1, h, c, o.t, M, o.cap).wall(m + gw / 2, Z1, X1, Z1, h, c, o.t, M, o.cap); return [m, Z1]; };
  // a shrub that grows wild, drawn here so that the engine does not clear it from the stops; fallen blocks of a ruin
  Q.shrub = (x, z, y = 0, s = 1) => { const c = ['#55733a', '#617d40', '#4b6a33'][Math.floor(g.r() * 3)], a = g.r() * 6; Lf.lathe(x, y, z, [[.16 * s, 0], [.5 * s, .22 * s], [.56 * s, .5 * s], [.34 * s, .8 * s], [.001, .95 * s]], g.snow ? mix(c, SNOW, .5) : c, 6, { a0: a }).lathe(x + Math.cos(a) * .34 * s, y, z + Math.sin(a) * .34 * s, [[.1 * s, 0], [.34 * s, .16 * s], [.26 * s, .46 * s], [.001, .6 * s]], dk(c, .12), 5, { a0: a }); return Q; };
  Q.rubble = (x, z, c, n = 4, r = 1.4, y = 0) => { for (let i = 0; i < n; i++) { const a = g.r() * 6, d = g.r() * r, w = .35 + g.r() * .5; W.box(x + Math.cos(a) * d, y, z + Math.sin(a) * d, w, .18 + g.r() * .3, w * (.6 + g.r() * .6), i % 2 ? dk(c, .08) : c, g.r() * 3); } k.block(x, z, r * 1.2, r * 1.2, y, y + .9); g.keep(x, z, r + .6); return Q; };
  Q.done = () => { Lf.add(k, 'leaf'); W.add(k, 'wall'); S.add(k, 'smooth'); Au.add(k, 'gold'); Gl.add(k, 'glow'); Pv.add(k, 'pave'); Gd.add(k, 'ground'); return Q; };
  return Q;
}

// a closed building nobody enters: walls, rows of windows, one door, a roof. o: y, fl (floors), roof ('flat', 'hip', 'gable', 'none'), turn,
// rc, rise, ov, door ('S', 'N', 'E', 'W' or ''), blank (sides without windows), M (the collector of the walls), wk (kind of window), win,
// fr (frames), shut (shutters), bay, ver (sides with a verandah: posts and a lean-to roof), vd, vc
function house(Q, x, z, w, d, h, c, o = {}) {
  const { S, k, g } = Q, M = o.M || Q.W, y = o.y || 0, fl = o.fl || Math.max(1, Math.round(h / 3.2)), fh = h / fl, fr = o.fr ?? lt(c, .25), door = o.door ?? 'S', wk = o.wk || 'f', rc = o.rc || g.style.roof;
  M.box(x, y, z, w, h, d, c); S.box(x, y, z, w + .24, .35, d + .24, dk(c, .18));
  for (const [sn, ry, ox, oz, len] of [['S', 0, x, z + d / 2, w], ['N', PI, x, z - d / 2, w], ['E', PI / 2, x + w / 2, z, d], ['W', -PI / 2, x - w / 2, z, d]]) {
    if ((o.blank || '').includes(sn)) continue; const F = face(S, ox, oz, ry), n = Math.max(1, Math.floor(len / (o.bay || 3)));
    for (let f = 0; f < fl; f++) for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * len / n, dh = Math.min(2.5, fh - .5); if (!f && sn === door && i === Math.floor(n / 2)) { F.panel(u, y + .02, 1.7, dh + .14, wk, fr, .04); F.panel(u, y + .02, 1.4, dh, wk, o.dc || '#4a3526', .08); } else F.win(u, y + f * fh + fh * .34, o.ww || 1, Math.min(1.5, fh * .46), wk, o.win || GLASS, fr, { shut: o.shut, bars: !o.shut }); }
  }
  const roof = o.roof || 'flat', top = y + h;
  if (roof === 'hip') hip(S, x, top, z, w, d, o.rise || Math.min(w, d) * .3, rc, o.ov ?? .7); else if (roof === 'gable') gable(S, x, top, z, w, d, o.rise || (o.turn ? w : d) * .28, rc, !!o.turn, c, o.ov ?? .6);
  else if (roof === 'flat') { S.box(x, top, z, w + .5, .22, d + .5, lt(c, .12)); for (const s of [-1, 1]) S.box(x, top + .22, z + s * (d / 2 + .05), w + .3, .5, .22, c).box(x + s * (w / 2 + .05), top + .22, z, .22, .5, d + .3, c); }
  if (o.ver) { const vd = o.vd || 2.2, vy = y + (o.vh || Math.min(h, 3)), vc = o.vc || WOOD; skirt(S, x, vy, z, w, d, vd, .7, rc, o.ver);
    for (const sn of o.ver) { const ns = sn === 'S' || sn === 'N', sg = sn === 'S' || sn === 'E' ? 1 : -1, len = ns ? w : d, n = Math.max(2, Math.round(len / 2.8)) + 1; for (let i = 0; i < n; i++) { const u = -len / 2 + i * len / (n - 1); ns ? S.box(x + u, y, z + sg * (d / 2 + vd - .15), .16, vy - y - .66, .16, vc) : S.box(x + sg * (w / 2 + vd - .15), y, z + u, .16, vy - y - .66, .16, vc); } } }
  k.block(x, z, w, d, y, top + 3); g.keep(x, z, Math.hypot(w, d) / 2 + 1); return top;
}
// a low square base of three steps with a cross on a pedestal: the cross that stands before a church
function yardCross(Q, x, z, c, base, h = 3.2, s = 1) { const { W, S } = Q; W.box(x, 0, z, 2.7 * s, .32, 2.7 * s, base).box(x, .32, z, 2 * s, .32, 2 * s, base).box(x, .64, z, 1.35 * s, .32, 1.35 * s, base); S.box(x, .96, z, .8 * s, 1, .8 * s, c).box(x, 1.96, z, s, .14, s, lt(c, .1)); cross(S, x, 2.1, z, h, c, .26 * s); Q.k.block(x, z, 2.7 * s, 2.7 * s, 0, 5); Q.g.keep(x, z, 2.6 * s); }

// ---- views, ruins and glass: shared by the builders below ----
const PANE = '#8399a8', DEG = PI / 180;
// the height to look at, L metres away, for a pleasant picture of something whose top is at height yt, dt metres away: the line of sight
// rises by about two fifths of the angle to that top, and by more when the top would otherwise leave the picture (the camera of the engine
// sees 33 degrees above and below its line of sight; m: degrees kept free above the top). It stays between lo and hi degrees, since a
// camera that looks up steeply makes every wall lean.
const aim = (L, yt, dt = L, ey = 1.62, m = 4, lo = 0, hi = 13, kf = .42) => { const E = Math.atan2(yt - ey, dt) / DEG; return ey + L * Math.tan(clamp(Math.max(E - 33 + m, kf * E), lo, hi) * DEG); };
// a pose at (x, z), on a floor at o.fy, looking at (tx, tz), framed for a top at height yt (o.dt metres away; by default at the target)
const view = (g, x, z, tx, tz, yt, o = {}) => { const L = Math.hypot(tx - x, tz - z) || 1; return g.at(x, z, tx, tz, aim(L, yt, o.dt ?? L, (o.fy || 0) + 1.62, o.m ?? 4, o.lo ?? 0, o.hi ?? 13, o.kf ?? .42)); };
// for g.trees and g.scatter: true outside the wedge of view from (cx, cz) towards (tx, tz), a degrees to either side, as far as L metres
const wedge = (cx, cz, tx, tz, a = 30, L = 0) => { const dx = tx - cx, dz = tz - cz, D = Math.hypot(dx, dz) || 1, ca = Math.cos(a * DEG); L ||= D; return (x, z) => { const ex = x - cx, ez = z - cz, e = Math.hypot(ex, ez); return e > L || e < .1 || (ex * dx + ez * dz) / (e * D) < ca; }; };
// does the row itself call the building a ruin? Only then is a shell built in place of the building in use.
const RUIN_NAME = words('ruin|ruins|ruined|abandoned|abondoned'), RUIN_W = words('ruined|roofless|in ruins|in shambles|church ruins|mosque ruins|submerged|(abandoned|abondoned) (church|mosque|masjid|chapel|structure|building|dargah|tomb)');
const RUIN_OF = /\bruins of (a |an |the )?(\w+ ){0,4}(church|mosque|masjid|chapel|monastery|convent|cathedral|basilica|dargah|mausoleum|tomb)\b/, RUIN_LEFT = /\bnothing (much )?(is |now |has been |remains )?left\b/;
const ruined = g => { const t = clean(g.row.name + ' ' + (g.row.desc || '')); return RUIN_NAME.test(clean(g.row.name)) || RUIN_W.test(t) || RUIN_OF.test(t) || RUIN_LEFT.test(t); };
// the colour of a wall left to the weather; the broken top of such a wall for pierce(): steps between the heights h0 and h1, from right to left
const worn = (c, t = .42) => mix(c, '#8c8474', t);
const jag = (g, w, h0, h1, n = 7) => { const L = []; let v = g.rg(h0, h1); for (let i = 0; i < n; i++) { L.push([w / 2 - i * w / n - (i ? 0 : .002), v], [w / 2 - (i + 1) * w / n + (i === n - 1 ? .002 : 0), v]); v = clamp(v + g.rg(-.8, .8) * (h1 - h0), h0, h1); } return L; };

// ---- church ----
const STAIN = ['#d9655a', '#5f8fc4', '#e9c45a', '#69a877', '#b37fc0'];
// The body of a church behind its front wall: side walls with windows, the end wall, a floor, a ceiling, pews either side of an aisle and
// a bare altar with a plain cross. The nave runs from z = zf back to zb, nw wide and nh high, on a floor at y. M: the collector of its walls.
// o.ruin: only the shell is built, with empty windows and a broken top, as for a church the row itself calls a ruin.
function nave(Q, M, zf, zb, nw, nh, y, C, L, o = {}) {
  const { S, Gl, Pv, Gd, k, g } = Q, t = .6, zc = (zf + zb) / 2, nl = zf - zb, a = nw / 2 - t, wk = o.wk || 'r', n = Math.max(2, Math.round(nl / 4.2)), ww = o.ww || 1, wh = o.wh || nh * .34, wv = y + (o.wv ?? nh * .36);
  if (o.ruin) {
    const hb = wv - y + wh + .5, op = Array.from({ length: n }, (_, i) => [(i + .5 - n / 2) * nl / n, wv - y, ww, wh, wk]);
    for (const s of [-1, 1]) { pierce(M, s * (nw / 2 - t / 2), y, zc, s * PI / 2, nl, hb, t, C, op, jag(g, nl, hb, nh, n + 3)); k.block(s * (nw / 2 - t / 2), zc, t, nl, 0, 60); if (o.butt) for (let i = 0; i <= n; i++) M.box(s * (nw / 2 + .3), y, zb + i * nl / n, .6, nh * (i % 2 ? .62 : .4), .6, C); }
    pierce(M, 0, y, zb + t / 2, 0, nw - 2 * t, nh * .42, t, C, [], jag(g, nw - 2 * t, nh * .42, nh * .95, 5)); k.block(0, zb + t / 2, nw, t, 0, 60);
    Gd.poly([[-a, y + .02, zf], [a, y + .02, zf], [a, y + .02, zb + t], [-a, y + .02, zb + t]], g.white(o.floor || '#8f8466'));
    // the bare base of the altar, fallen stones, weeds along the walls
    S.box(0, y, zb + t + 1.5, 2.4, .55, 1.1, lt(C, .06)); k.block(0, zb + t + 1.5, 2.4, 1.1, y, y + 1);
    for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) Q.shrub(s * g.rg(1.5, a - .5), g.rg(zb + 2.5, zf - 3.5), y, g.rg(.7, 1.3)); Q.rubble(s * (a - 1.1), zb + nl * (s > 0 ? .3 : .62), C, 4, 1, y); }
    return zc;
  }
  for (const s of [-1, 1]) {
    M.box(s * (nw / 2 - t / 2), y, zc, t, nh, nl, C); k.block(s * (nw / 2 - t / 2), zc, t, nl, 0, 60); const Fo = face(S, s * nw / 2, zc, s * PI / 2), Fi = face(o.shut ? S : Gl, s * a, zc, -s * PI / 2);
    // inside, closed shutters show their wooden backs; glass shows a quiet grey-blue at every hour, never a white lamp
    for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * nl / n; if (!o.aisle) Fo.win(u, wv, ww, wh, wk, GLASS, L, o.shut ? { shut: o.shut } : { bars: 1 }); else Fo.win(u, wv, ww, wh, wk, GLASS, L, { bars: 1, sill: false });
      if (o.shut) { Fi.panel(u, wv - .08, ww + .24, wh + .2, wk, dk(C, .1), .03); Fi.panel(u, wv, ww, wh, wk, dk(o.shut, .12), .05); Fi.rect(u, wv, .05, wh * (wk === 'f' ? 1 : .8), dk(o.shut, .4), .07); }
      else { Fi.panel(u, wv, ww, wh, wk, PANE, .03); if (o.stain) for (let q = 0; q < 3; q++) Fi.rect(u, wv + wh * (.06 + q * .17), ww * .7, wh * .13, mix(STAIN[(i + q * 2 + (s > 0 ? 1 : 0)) % 5], PANE, .35), .05); } }
    if (!o.aisle) for (let i = 0; i <= n; i++) { const z = zb + i * nl / n; if (o.butt) M.box(s * (nw / 2 + .3), y, z, .6, nh * .7, .6, C).box(s * (nw / 2 + .16), y + nh * .7, z, .32, nh * .2, .5, C); else S.box(s * (nw / 2 + .07), y, z, .14, nh, .5, L); }
  }
  M.box(0, y, zb + t / 2, nw - 2 * t, nh, t, C); k.block(0, zb + t / 2, nw, t, 0, 60);
  Pv.poly([[-a, y + .02, zf], [a, y + .02, zf], [a, y + .02, zb + t], [-a, y + .02, zb + t]], o.floor || '#b9a58c'); S.poly([[-a, y + nh - .02, zb + t], [a, y + nh - .02, zb + t], [a, y + nh - .02, zf], [-a, y + nh - .02, zf]], o.ceil || '#5a4532');
  for (let i = 1; i < n; i++) S.box(0, y + nh - .44, zb + i * nl / n, 2 * a, .3, .24, dk(o.ceil || '#5a4532', .25));
  // pews
  const pw = a - 1.45, px = 1.1 + pw / 2, z1 = zf - 3.4, z0 = zb + 6.6, rows = Math.max(1, Math.floor((z1 - z0) / 1.45) + 1);
  for (const s of [-1, 1]) { for (let i = 0; i < rows; i++) { const z = z1 - i * 1.45; S.box(s * px, y + .42, z, pw, .07, .42, WOOD).box(s * px, y + .42, z + .2, pw, .5, .06, WOOD).box(s * (px - pw / 2 + .04), y, z, .07, .9, .46, dk(WOOD, .2)).box(s * (px + pw / 2 - .04), y, z, .07, .9, .46, dk(WOOD, .2)); } k.block(s * px, z1 - (rows - 1) * .725, pw, (rows - 1) * 1.45 + .7, y, y + 1); }
  // the altar: a step, a table under a white cloth with two candles, a plain cross on the wall behind
  const za = zb + t + 1.9; S.box(0, y, za, 2 * a - 1.2, .2, 3.8, o.step || lt(C, .08)); k.floor(0, za, 2 * a - 1.2, 3.8, y + .2); S.box(0, y + .2, za - .6, 2.3, .98, .85, '#f4efe2').box(0, y + 1.18, za - .6, 2.5, .04, 1, '#fbf8f0'); k.block(0, za - .6, 2.3, .85, y, y + 1.4);
  for (const s of [-1, 1]) { S.post(s * .85, y + 1.22, za - .6, .03, .3, '#f4efe2', .03, 5); Gl.post(s * .85, y + 1.52, za - .6, .035, .1, '#ffd98a', .005, 5); }
  const Fb = face(S, 0, zb + t, 0), ch = Math.min(2.4, nh * .3);
  if (o.east) { const Fg = face(Gl, 0, zb + t, 0), ew = Math.min(2.6, a * .8), eh = nh * .46, ev = y + nh * .42; Fb.panel(0, ev - .14, ew + .4, eh + .34, wk, L, .03); Fg.panel(0, ev, ew, eh, wk, lt(PANE, .12), .06); for (let q = 0; q < 3; q++) for (const u of [-1, 0, 1]) Fg.rect(u * ew * .3, ev + eh * (.06 + q * .18), ew * .22, eh * .14, mix(STAIN[(q + u + 4) % 5], PANE, .3), .08); cross(S, 0, y + 1.5, zb + t + .14, Math.min(ch, ev - y - 1.7), WOOD, .14); }
  else { Fb.panel(0, y + .9, 3.2, nh * .64, wk, o.rer || mix(C, L, .5), .04); cross(S, 0, y + 1.7, zb + t + .16, ch, WOOD, .16); }
  k.light(0, y + nh * .62, zc - nl * .22, '#ffdcae', 30, nl * .8 + 6); return zc;
}
// Words that choose the look. 'baptist' counts only as the name of a denomination ("Baptist Church"), never after "John the".
const GOTHIC = words('gothic|neo gothic|anglican|presbyterian|methodist|lutheran|wesleyan|scottish|scots|kirk|garrison|cantonment|csi|cni'), BAPTIST = words('baptist (church|churches|mission|convention|chapel|union|association)');
const CLASSIC = words('neoclassical|neo classical|classical|doric|ionic|corinthian|palladian|georgian|greco roman|renaissance');
const CH_IN = 'Inside, the nave is usually one long room with rows of benches facing the altar at the far end. The altar of this model is left bare: a table, two candles and a plain cross. In a real church, dress modestly and keep quiet, above all while a service is on.';
const CH_RUIN_IN = 'When such a church was in use, the nave was one long room with rows of benches facing the altar at the far end. This model keeps only the walls: no roof, no benches and no altar. In a real ruin, keep clear of loose masonry and do not climb the walls.';
const CH_RUIN = ' The model shows such a church as a roofless shell, since the description says the real one is abandoned or in ruins; it does not copy the real walls.';
function church(k, p, g) {
  const stn = p.st || '', txt = clean(g.row.name + ' ' + (g.row.desc || '')), chapel = words('chapel|chappel|capela|capella').test(clean(g.row.name)) && !g.has('cathedral', 'basilica'), grand = g.has('cathedral', 'basilica');
  const ker = g.style.key === 'kerala', coastSt = stn === 'Goa' || /Daman/.test(stn) || (stn === 'Karnataka' && p.lon < 75.15 && p.lat < 15) || (stn === 'Maharashtra' && p.lon < 73.25) || (stn === 'Tamil Nadu' && p.lat < 9.3 && !!g.set.coast);
  // the word Portuguese wins over every other; Gothic and the classical orders win over the fashion of the coast; 'baroque' alone names no builder
  const goth = GOTHIC.test(txt) || BAPTIST.test(txt.replace(/\b(the|john) baptist\b/g, ' ')), cls0 = CLASSIC.test(txt) || g.has('armenian'), port = g.has('portuguese') || (!goth && !cls0 && (ker || coastSt)), cls = !port && !goth && (cls0 || g.has('baroque'));
  const o = { ruin: ruined(g), cls, coast: !!g.set.coast || coastSt }, sz = clamp(chapel ? g.size * .3 : g.size + (grand ? .35 : 0), 0, 1);
  return (port ? churchPort : churchGothic)(k, p, g, chapel, sz, o);
}
// the whitewashed church of Goa, Kerala and the west coast: a tall front built up in tiers under a gable, bell towers or none, a long tiled
// nave, a cross on a stepped base in the forecourt. Small ones vary by row: two tiers or three, a colour wash, a porch, a bell arch on the gable.
// o.ruin: the shell only; o.coast: the church stands on or near the coast the Portuguese held
function churchPort(k, p, g, chapel, sz, o = {}) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S, Au, Gl } = Q, sd = g.chance(.5) ? 1 : -1, c1 = g.chance(.4), c2 = g.chance(.55), c3 = g.chance(.5), c4 = g.chance(.5), ker = st.key === 'kerala', f = chapel ? .7 : 1, ruin = !!o.ruin, small = chapel || sz < .5;
  const nw = (9 + 5 * sz) * f, nl = (20 + 14 * sz) * (chapel ? .55 : 1), nh = (6.2 + 4.8 * sz) * f, rise = nw * .3, y0 = .45;
  // the wash: mostly white; on the smaller churches also cream, pale blue or pale pink, with the mouldings picked out in white
  const wi = small ? g.ri(0, 4) : g.ri(0, 1), WH0 = ['#f4eedd', '#f4eedd', '#efdfb4', '#cfe0e8', '#f1d8c8'][wi], PL0 = wi < 2 ? g.pick(['#fbf6ea', '#fbf6ea', '#e6cf9c', '#cdd9dc']) : '#fbf6ea';
  const WH = ruin ? worn(WH0, .5) : WH0, PL = ruin ? worn(PL0, .44) : PL0, BASE0 = ker ? st.stone : '#9c6248', BASE = ruin ? worn(BASE0, .25) : BASE0, RC = g.snow ? mix(st.roof, SNOW, .8) : st.roof, SH = g.pick(['#4a3526', '#3f5d63', '#6b4a30']), NICHE = dk(WH, .13);
  const twin = !chapel && (sz > .55 || (sz > .3 && c1)), one = !chapel && !twin && sz > .12 && c2, tws = twin ? [-1, 1] : one ? [sd] : [], bare = !tws.length, two = bare && c3, porch = bare && !ruin && c4, bel = bare && !ruin && (chapel ? !c1 : c1);
  const tw = 3.4 + 1.4 * sz, cw = nw + 1, h2 = nh + .7, h1 = two ? h2 : (4.4 + 1.2 * sz) * (chapel ? .8 : 1), h3 = nh + rise + .9, pr = 1.2 + .6 * sz, bw = cw * .52, th = ruin ? h2 + .6 : h2 + 3.4 + 1.2 * sz + (one ? 2.6 : 0);
  const dw = chapel ? 2.2 : 2.5, dh = two ? Math.min(h2 * .52, 3.9 * f + .3) : h1 - .9, wv0 = two ? dh + 1.35 : h1 + .95, wh0 = two ? Math.max(.85, (h2 - dh - 2.05) * .75) : (h2 - h1 - .28) * .58, yb = y0 + h3 + pr * (1 - 1.7 / bw) - .05;
  const top = Math.max(bel ? yb + 3.15 : y0 + h3 + pr + (ruin ? .2 : 1.7), tws.length ? y0 + th + (ruin ? .3 : tw * .8 + 1.6) : 0), Hf = top - y0;
  // the plan: the gate stands far enough out for the whole front to be seen from just inside it; the yard is wider on the side of stop 4
  const R = Math.round(58 + 16 * sz), zgo = Math.max(chapel ? 9.6 : 11.5, 1.2 * Hf + 2.6), dS = zgo + 7, fz = R - 14 - dS, zf = fz - .7, zb = zf - nl, zg = fz + zgo, zS = fz + dS, hw = cw / 2 + (tws.length ? tw : 0) + 1.2, zm = (zf + zb) / 2;
  const d4 = Math.max(13, 1.3 * (tws.length ? th + tw * .8 + 1.6 : nh + rise + 1), .72 * (nl + 6) - hw), ywR = hw + 15, ywL = hw + d4 + 3.5, X0 = sd > 0 ? -ywL : -ywR, X1 = sd > 0 ? ywR : ywL, xc = (X0 + X1) / 2, yd = zg - zb + 18;
  // the ground: a lane to the gate of a low white wall, a paved forecourt, a plinth of three steps under the whole church
  g.path([[0, R - 5], [0, zg + .5]], 3.4).pave(0, (zg + fz + 3) / 2, cw + 12, zg - fz - 3 + .4, ruin ? mix(st.pave, set.ground, .6) : st.pave); Q.yard(xc, zg - yd / 2, X1 - X0, yd, ruin ? .8 : 1.15, WH, 4.6, { M: S, cap: BASE, off: -xc });
  for (const s of [-1, 1]) { S.box(s * 2.75, 0, zg, .9, ruin ? 1.5 : 2.3, .9, WH); if (!ruin) S.box(s * 2.75, 2.3, zg, 1.1, .16, 1.1, BASE).post(s * 2.75, 2.46, zg, .5, .6, WH, .02, 4, PI / 4); k.block(s * 2.75, zg, .9, .9, 0, 3); }
  const sxc = -sd * (nw / 2 + 2 * f), szc = zb + 4.2 * f; W.box(0, 0, (fz + 3 + zb - 5.6) / 2, 2 * hw, y0, fz + 3 - zb + 5.6, BASE).box(sxc, 0, szc, 4 * f + 1.4, y0, 6.4 * f + 1.4, BASE); k.floor(0, (fz + 3 + zb - 5.6) / 2, 2 * hw, fz + 3 - zb + 5.6, y0).floor(sxc, szc, 4 * f + 1.4, 6.4 * f + 1.4, y0); Q.steps(0, fz + 3.72, cw * .62, 0, y0, 'S', BASE, .72);
  // the front: tiers between cornices, scrolls either side of the gable, a round window, a cross or a bell arch on top
  const e = (cw - bw) / 2, sc = [1, 2, 3, 4, 5].map(i => [cw / 2 - e * Math.sin(i / 5 * PI / 2), h3 - (h3 - h2) * Math.cos(i / 5 * PI / 2)]), oy = h2 + (h3 - h2) * .5 + .15;
  pierce(S, 0, y0, fz - .35, 0, cw, h2, .7, WH, [[0, 0, dw, dh, 'r'], ...(ruin ? [[0, wv0, 1.3 * f, wh0, 'r'], [0, oy - .5 * f, f, 0, 'o']] : [])], [...sc, [0, h3 + pr], ...sc.slice().reverse().map(([u, v]) => [-u, v])]); pierce(S, 0, y0, fz + .06, 0, dw + 1, dh + .7, .12, PL, [[0, 0, dw, dh, 'r']]);
  for (const s of [-1, 1]) k.block(s * (dw / 2 + (cw - dw) / 4), fz - .35, (cw - dw) / 2, .7, 0, 60);
  const F = face(S, 0, fz, 0), wide = cw > 8.6, pu = wide ? [cw / 2 - .32, cw / 4 + .2] : [cw / 2 - .32], su = (cw / 2 - .32 + cw / 4 + .2) / 2;
  for (const s of [-1, 1]) for (const u of pu) { if (two) F.box(s * u, y0, .5, h2, .16, PL); else { F.box(s * u, y0, .5, h1, .16, PL); F.box(s * u, y0 + h1 + .28, .46, h2 - h1 - .28, .14, PL); } }
  if (!two) F.box(0, y0 + h1, cw + .5, .28, .36, PL); F.box(0, y0 + h2, cw + .5, .28, .36, PL).box(0, y0 + h3, bw + .4, .22, .3, PL);
  if (!ruin) { F.win(0, y0 + wv0, 1.3 * f, wh0, 'r', GLASS, PL, { bars: 1 }); F.disc(0, y0 + oy, .68 * f, PL, .04).disc(0, y0 + oy, .48 * f, GLASS, .08); }
  if (wide) for (const s of [-1, 1]) { if (!two) F.panel(s * su, y0 + h1 + 1.05, .95, (h2 - h1) * .46, 'r', NICHE, .05); F.panel(s * su, y0 + .55, 1.05, two ? h2 * .46 : h1 * .52, 'r', NICHE, .05); }
  if (!ruin) for (const s of [-1, 1]) { S.post(s * (bw / 2 - .1), y0 + h3 + .22, fz - .35, .2, .8, PL, .12, 4, PI / 4).post(s * (bw / 2 - .1), y0 + h3 + 1.02, fz - .35, .24, .45, PL, .01, 4, PI / 4); if (!tws.includes(s)) S.post(s * (cw / 2 - .3), y0 + h2 + .28, fz - .35, .22, .9, PL, .14, 4, PI / 4).post(s * (cw / 2 - .3), y0 + h2 + 1.18, fz - .35, .26, .5, PL, .01, 4, PI / 4); }
  if (bel) { pierce(S, 0, yb, fz - .35, 0, 1.7, 1.5, .5, WH, [[0, .4, .8, .92, 'r']], [[0, 2.05]]); S.lathe(0, yb + .72, fz - .35, [[.26, 0], [.22, .2], [.1, .4], [.04, .5]], '#5a4a32', 8); cross(S, 0, yb + 2, fz - .35, 1.15, PL, .14); }
  else if (!ruin) cross(S, 0, y0 + h3 + pr - .06, fz - .35, 1.7, PL, .22);
  // a porch before the door of some small churches: a tiled lean-to on posts in Kerala, a gabled arch elsewhere
  if (porch) {
    const pd = 2.3, pwd = dw + 2.2;
    if (ker) { skirt(S, 0, y0 + dh + .95, fz, pwd, 0, pd, .75, RC, 'S'); for (const s of [-1, 1]) { S.box(s * (pwd / 2 - .15), y0, fz + pd - .2, .18, dh + .1, .18, WOOD); k.block(s * (pwd / 2 - .15), fz + pd - .2, .3, .3, 0, 4); } S.box(0, y0 + dh, fz + pd - .2, pwd, .14, .16, WOOD); }
    else { pierce(S, 0, y0, fz + pd, 0, pwd, dh + .5, .4, WH, [[0, 0, dw - .2, dh - .1, 'r']], [[0, dh + 1.4]]); for (const s of [-1, 1]) { S.box(s * (pwd / 2 - .2), y0, fz + pd / 2 - .1, .4, dh + .5, pd - .2, WH); k.block(s * (pwd / 2 - .2), fz + pd / 2, .4, pd + .4, 0, 5); } gable(S, 0, y0 + dh + .5, fz + pd / 2 + .1, pwd, pd + .2, .9, RC, true, null, .3); cross(S, 0, y0 + dh + 1.4, fz + pd, .8, PL, .1); }
  }
  // bell towers: square, in stages, with open arches at the top under a small dome (a tiled pyramid in Kerala)
  for (const s of tws) {
    const tx = s * (cw / 2 + tw / 2 - .04), tz = fz - tw / 2 + .12; S.box(tx, y0, tz, tw, th, tw, WH); for (const h of ruin ? [h1] : one ? [h1, h2, th - 3.4 - 1.2 * sz, th] : [h1, h2, th]) S.box(tx, y0 + h, tz, tw + .44, .28, tw + .44, PL); k.block(tx, tz, tw, tw, 0, 60);
    if (ruin) { Q.rubble(tx + s * (tw / 2 + 1.2), tz + .6, WH, 5, 1.1); continue; }
    for (let q = 0; q < 4; q++) { if (q === (s > 0 ? 3 : 1)) continue; const Ft = face(S, tx + Math.sin(q * PI / 2) * tw / 2, tz + Math.cos(q * PI / 2) * tw / 2, q * PI / 2); Ft.panel(0, y0 + th - 3 - 1.1 * sz, tw * .42, 2.5 + sz, 'r', '#2f2a26', .06); if (!q) { Ft.win(0, y0 + h1 + .95, .9, (h2 - h1) * .46, 'r', GLASS, PL, { bars: 1 }); Ft.panel(0, y0 + .55, 1.05, h1 * .52, 'r', NICHE, .05); } }
    let ty = y0 + th + .28; if (ker) { hip(S, tx, ty, tz, tw, tw, tw * .8, RC, .35); ty += tw * .8; } else { S.post(tx, ty, tz, tw * .46, .7, WH, tw * .46, 8, PI / 8); ty = dome(S, tx, ty + .7, tz, tw * .43, WH, { h: 1.05, n: 12, fin: null }); }
    cross(S, tx, ty - .05, tz, 1.3, PL, .16);
  }
  // the nave: whitewashed walls with shuttered windows under a long tiled roof, a lower chancel behind and a sacristy at its side
  nave(Q, S, zf, zb, nw, nh, y0, WH, PL, { shut: SH, floor: ruin ? mix(set.ground, set.grass, .4) : '#b98f72', rer: mix(WH, PL0 === '#fbf6ea' ? '#e6cf9c' : PL, .6), ruin });
  const cwd = nw * .62, cd = 4.5, chh = nh * .76;
  if (ruin) { for (const s of [-1, 1]) { S.box(s * (cwd / 2 - .25), y0, zb - cd / 2, .5, chh * (s > 0 ? .55 : .3), cd, WH); k.block(s * (cwd / 2 - .25), zb - cd / 2, .5, cd, 0, 8); } S.box(0, y0, zb - cd + .25, cwd, chh * .4, .5, WH); k.block(0, zb - cd + .25, cwd, .5, 0, 8); Q.rubble(sxc, szc, WH, 6, 1.6, y0).rubble(sd * (nw / 2 + 2.2), zm + 2, WH, 5, 1.3, y0); }
  else {
    gable(S, 0, y0 + nh, zm - .2, nw, nl - .4, rise, RC, true, null, .7); S.poly([[nw / 2, y0 + nh, zb], [-nw / 2, y0 + nh, zb], [0, y0 + nh + rise, zb]], WH);
    S.box(0, y0, zb - cd / 2, cwd, chh, cd, WH); gable(S, 0, y0 + chh, zb - cd / 2, cwd, cd, cwd * .3, RC, true, WH, .5); k.block(0, zb - cd / 2, cwd, cd, 0, 60); face(S, 0, zb - cd, PI).win(0, y0 + chh * .4, 1, chh * .36, 'r', GLASS, PL, { shut: SH });
    house(Q, sxc, szc, 4 * f, 6.4 * f, 3.1 * f, WH, { M: S, y: y0, roof: 'hip', rc: RC, rise: 1.3 * f, ov: .5, door: '', fr: PL, shut: SH, blank: sd > 0 ? 'E' : 'W' });
  }
  // the forecourt: the cross on its steps, lamps, benches, a blank board; in Kerala a brass flagstaff as well
  const cz = fz + clamp(1.2 * Hf - 6.2, 5.9, 9.6); yardCross(Q, 0, cz, ruin ? worn('#b5b0a6', .3) : ker ? '#b5b0a6' : WHITE, BASE, (2.4 + .8 * sz) * (chapel ? .8 : 1), chapel ? .75 : 1);
  if (!ruin) {
    Q.lamp(-(hw + 1.2), fz + 3.8).lamp(hw + 1.2, fz + 3.8).bench(-(cw / 2 + 4.6), fz + 6.4, PI / 2).bench(cw / 2 + 4.6, fz + 6.4, -PI / 2).board(sd * 8.2, zg + 2.2, -sd * .5); g.bed(-5.2, zg - 3.4, 1.5, 3.4, 8).bed(5.2, zg - 3.4, 1.5, 3.4, 8);
    if (ker) { const mx = -sd * 3.6, mz = fz + 5.2, mh = 8.5 + 3 * sz; S.box(mx, 0, mz, 1.3, .5, 1.3, st.stone); Au.lathe(mx, .5, mz, [[.2, 0], [.13, .3], [.1, mh * .5], [.075, mh], null, [.2, mh], [.24, mh + .12], [.001, mh + .5]], '#c9a13a', 10); for (let i = 1; i < 7; i++) Au.lathe(mx, .5 + mh * i / 7.5, mz, [[.15, 0], [.17, .05], [.15, .1]], '#c9a13a', 10); k.block(mx, mz, 1.3, 1.3, 0, 9); g.keep(mx, mz, 1.4); }
    k.light(0, y0 + 3, fz + 4.5, '#ffd9a0', 12, 14);
    // the priest's house for the larger ones: two floors under a tiled roof, with a verandah towards the church
    if (sz > .25) house(Q, sd * (hw + 8.5), zb + nl * .45, 8, 13, 6.2, WHITE, { M: S, fl: 2, roof: 'hip', rc: RC, door: sd > 0 ? 'W' : 'E', fr: PL, shut: SH, wk: 'r', ver: sd > 0 ? 'W' : 'E', vd: 2 }); else Q.well(sd * (hw + 6), zb + nl * .5, BASE);
  }
  // the four views, and plants that keep out of them
  const x4 = -sd * (hw + d4), z4 = tws.length ? zm + nl * .18 : zm - 1.5, x2 = sd * .775 * Hf, z2 = fz + .975 * Hf, xt = twin ? -sd * (cw / 2 + tw / 2) : one ? sd * (cw / 2 + tw / 2) : 0, T0 = set.trees[0] || 'tree';
  const w0 = wedge(0, zS, 0, fz, 36, dS + 8), w2 = wedge(x2, z2, 0, fz - 2, 36, 1.4 * Hf + 8), w4 = wedge(x4, z4, 0, zm, 44, hw + d4 + 4), ok = (x, z) => w0(x, z) && w2(x, z) && w4(x, z) && !(Math.abs(x) < cw / 2 + 7 && z > fz && z < zg + 1);
  for (const s of [-1, 1]) { g.plant(T0, s * (hw + 6.5), fz + 3.5, 1.1).plant(T0, (s > 0 ? X1 : X0) - s * 3, zg - 5, 1); if (!ruin) Q.pot(s * (dw / 2 + 1.5), fz + 1.4, y0, 1.2); else Q.shrub(s * (cw / 2 + 1.6), fz + 1.5, 0, 1.3).shrub(s * (hw + 3), zm + s * 3, 0, 1.5); }
  g.trees(Math.round(16 + 10 * sz), ruin ? 13 : 20, R + 26, { z: zm, ok }).scatter('bush', ruin ? 18 : 10, ruin ? 8 : 14, R - 4, { z: zb, ok: w0 }).birds(5, { y: top + 4, z: fz - 6 }); Q.done();
  const how = ker ? 'Old churches of Kerala usually show a tall whitewashed front built up in tiers, with a cross at the top' + (tws.length ? '; the larger ones add a bell tower or a pair of them.' : ' and little or no tower.') + ' Many keep a stone cross on a stepped base and a brass flagstaff in the forecourt, as the temples of the region do.'
    : (o.coast ? 'Churches along this coast often follow a fashion the Portuguese brought: ' : 'Churches founded by the Portuguese often follow the fashion of their homeland: ') + 'a tall whitewashed front built up in tiers under a gable, with the bells in a tower at the side or in a pair of towers. A cross on a stepped base usually stands in the forecourt.';
  return {
    R, ground: set.ground, label: ruin ? (chapel ? 'ruined chapel' : 'ruined church') : chapel ? 'chapel' : ker ? 'Kerala church' : 'church in the Portuguese style', ...(ruin ? { people: 3 } : {}),
    ...g.stops([view(g, -sd * 2.6, fz + 1.2 * Hf, 0, fz, top, { lo: 2 }), view(g, x2, z2, -sd * .5, fz - 2, top, { lo: 2 }), g.at(0, zf - 1.6, 0, zb, y0 + 2.2), view(g, x4, z4, 0, tws.length ? zm + nl * .12 : zm - 1.5, tws.length ? top : y0 + nh + rise + 1, { dt: tws.length ? Math.hypot(x4 - xt, z4 - fz) : hw + d4, m: 5, lo: 1 })], view(g, 0, zS, 0, fz, top, { m: 5, lo: 3, hi: 14 })),
    see: g.tell(['The forecourt', [chapel ? 'The chapel front' : 'The church front', how + (chapel ? ' A chapel is a small church, often built for a village, a family or a hilltop, and may be opened only on certain days.' : '') + (ruin ? CH_RUIN : '')],
      ['Inside', ruin ? CH_RUIN_IN : CH_IN], ['The long side', ruin ? 'Behind the tall front such a church was usually a long, plain room under a roof of clay tiles. When a church is no longer in use the roof usually goes first, as its timbers decay or are taken away; rain and roots then work on the walls, and the thick front wall is often the last part to stand.' : 'Behind the tall front the church itself is usually a long, plain room under a roof of clay tiles. The whitewash is typically renewed after the monsoon, often in time for the yearly feast of the church, when stalls fill the forecourt and a procession goes round it.']])
  };
}
// the stone church of hill stations, old cantonments and cities: a tower or a spire over or beside the door, pointed windows between
// buttresses, a steep roof, a lawn with old graves behind a low wall and a roofed gate. Rows differ in stone and roof, in where the tower
// stands, in aisles, arms and porches. o.cls: the classical church of the early colonial towns instead (a porch of columns, round arches,
// plaster, a tower in stages under a small dome); o.ruin: the shell only
function churchGothic(k, p, g, chapel, sz, o = {}) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S, Au } = Q, sd = g.chance(.5) ? 1 : -1, c1 = g.chance(.5), c2 = g.chance(.35), c3 = g.chance(.3), c4 = g.chance(.5), c5 = g.chance(.5), pk = g.ri(0, 2), f = chapel ? .78 : 1, cls = !!o.cls, ruin = !!o.ruin, wk = cls ? 'r' : 'g';
  const hill = set.alt > 1100 || ['himalaya', 'tibetan'].includes(st.key), brick = !cls && c3 && ['nagara', 'dravida', 'bengal', 'kalinga'].includes(st.key), yel = !cls && !brick && !hill && c5;
  const C0 = cls ? ['#efe2bc', '#f1ead8', '#e7d096'][pk] : brick ? '#8a4a38' : yel ? '#c4a56c' : ['bengal', 'kalinga', 'assam'].includes(st.key) ? '#cfc3a8' : st.key === 'deccan' ? lt(st.stone, .22) : st.stone, C = ruin ? worn(C0, .38) : C0, L = cls ? (ruin ? worn('#fbf8ee') : '#fbf8ee') : brick ? '#e2d6bc' : lt(C, .24), M = cls ? S : W;
  const RC0 = hill ? ['#7d4036', '#4f6b5a', '#5a5f63'][pk] : cls ? mix(st.roof, '#6a5f58', .4) : mix(st.roof, '#565b5f', c4 ? .62 : .22), RC = g.snow ? mix(RC0, SNOW, .82) : RC0;
  const nw = (8.5 + 4.5 * sz) * f, nl = (18 + 14 * sz) * (chapel ? .6 : 1), nh = (6 + 3.5 * sz) * f, rise = nw * (cls ? .3 : .48), y0 = .3;
  const tower = !chapel && (sz > .22 || c2), spire = tower && !ruin && (g.has('spire', 'steeple') || (!cls && c1)), big = !chapel && sz > .6, corner = tower && !cls && !big && pk === 1, west = tower && !corner, aisle = !chapel && !cls && !big && !ruin && sz > .28 && pk === 2, sporch = west && !aisle && !big && !ruin && !cls && c5;
  const tw = 4.4 + 1.8 * sz, th0 = spire ? 8 + 8 * sz : 10.5 + 8.5 * sz, th = ruin ? th0 * .6 : th0, shh = tw * 1.5 + 1.5, lan = tw * .7, capH = !tower ? 0 : ruin ? 2 : cls ? lan + (spire ? shh + 2.2 : tw * .36 + 2.1) : spire ? shh + 1.5 : 2.1;
  const top = y0 + (tower ? th + capH : nh + rise + 3.2), R = Math.round(58 + 16 * sz), Ds = clamp(Math.max(1.6 * (tower ? th : nh + rise), 1.25 * (top - 1.6)), 16, R - 26), zS = R - 13, zt = zS - Ds, fz = zt - (west ? tw - .3 : 0), zf = fz - .6, zb = zf - nl, zc = (zf + zb) / 2, zg = zS - 5.8;
  // the gate stands a little off the axis of the church and the visitor starts beside it, so that tower and long side show together
  const gx = sd * clamp(.42 * Ds - 6.2, 0, 9), cx = gx + sd * 6.2, tro = 3.6, tzw = 5.6, ztr = zb + nl * .3, aw = aisle ? 2.7 + sz : 0, ah = nh * .5;
  const hw = nw / 2 + Math.max(big ? tro : 0, aw, sporch ? 2.9 : 0, corner ? tw - .4 : 0) + 1.3, pw = nw / 2 + Math.max(big ? tro : 0, aw) + 1.3, cwd = nw * .64, cd = 5, chh = nh * .8, yw = hw + 14, yd = zg - zb + cd + 12, dwn = west ? 2.7 : 2.2, dhn = west ? 3.9 : Math.min(3.1, nh * .6);
  // the ground: a gravel path from a roofed gate in a low stone wall, across a lawn, to a low plinth under the church
  const green = mix(set.grass, '#5f9a3c', set.dry || set.high ? 0 : .35), gravel = mix(st.pave, '#b3a58c', .5), pf = zt + (cls && !ruin ? 4.6 : west ? 1.6 : 3.3), pb = zb - cd - .8;
  // the yard is wider on the side of the graves, so that the long side of the church can be seen whole from its wall
  const t4 = west ? top : y0 + nh + rise + 1, z4 = (zt + zb - cd) / 2, d4 = Math.max(hw + 12, 1.1 * (t4 - 1.6), .66 * (zt - zb + cd)), ywL = Math.max(yw, d4 + 3.5), X0 = sd > 0 ? -ywL : -yw, X1 = sd > 0 ? yw : ywL, xc = (X0 + X1) / 2;
  g.lawn(xc, zg - yd / 2, X1 - X0 - 1, yd - 1, ruin ? mix(green, set.ground, .5) : green).path([[gx, R - 4.5], [gx, zg - 2.5], [0, pf + 5], [0, pf + .1]], 2.6, gravel); Q.yard(xc, zg - yd / 2, X1 - X0, yd, ruin ? .8 : 1.05, C, 3.7, { off: gx - xc });
  if (cls || ruin) for (const s of [-1, 1]) { S.box(gx + s * 2.1, 0, zg, .8, ruin ? 1.4 : 2.5, .8, C); if (!ruin) { S.box(gx + s * 2.1, 2.5, zg, 1, .16, 1, L); S.lathe(gx + s * 2.1, 2.66, zg, [[.2, 0], [.34, .22], [.3, .46], [.001, .66]], L, 8); } k.block(gx + s * 2.1, zg, .8, .8, 0, 3); }
  else { for (const s of [-1, 1]) { for (const q of [-1, 1]) S.box(gx + s * 1.75, 0, zg + q * 1.1, .22, 2.5, .22, WOOD); S.box(gx + s * 1.75, 2.38, zg, .2, .16, 2.9, WOOD).box(gx + s * 1.75, 0, zg, .3, .9, 2.2, C); k.block(gx + s * 1.75, zg, .3, 2.6, 0, 2.6); } gable(S, gx, 2.5, zg, 4.3, 3, 1.4, RC, false, dk(WOOD, .1), .4); }
  W.box(0, 0, (pf + pb) / 2, 2 * pw, y0, pf - pb, dk(C, .08)); k.floor(0, (pf + pb) / 2, 2 * pw, pf - pb, y0);
  if (hw > pw) { const ex = sd * (pw + (hw - pw) / 2 - .02), ez = corner ? fz - tw / 2 + 1.1 : zf - nl * .28, ed = corner ? tw + 3.4 : 5.4; W.box(ex, 0, ez, hw - pw, y0, ed, dk(C, .08)); k.floor(ex, ez, hw - pw, ed, y0); }
  // a tower whose front stands at z = zB: with the door in its foot (hollow), or solid beside the front
  const towerAt = (tx, zB, td, hollow) => {
    const tzc = zB - td / 2, zA = zB - td, a = tw / 2 - .7, D2 = dk(C, .06), ty = y0 + th + .22;
    if (hollow) {
      pierce(M, tx, y0, zB - .35, 0, tw, th, .7, C, [[0, 0, 2.3, 3.5, wk]]); M.box(tx, y0 + nh * .9, zA + .35, tw, Math.max(.3, th - nh * .9), .7, C);
      for (const s of [-1, 1]) { M.box(tx + s * (tw / 2 - .35), y0, (zA + zB - .7) / 2, .7, th, td - .7, C); k.block(tx + s * (tw / 2 - .35), tzc, .7, td, 0, 60); k.block(tx + s * (1.15 + (tw - 2.3) / 4), zB - .35, (tw - 2.3) / 2, .7, 0, 60); }
      if (!ruin) S.poly([[tx - a, y0 + 4.5, zA], [tx + a, y0 + 4.5, zA], [tx + a, y0 + 4.5, zB - .7], [tx - a, y0 + 4.5, zB - .7]], '#4a3a2c');
    } else { M.box(tx, y0, tzc, tw, th, td, C); k.block(tx, tzc, tw, td, 0, 60); }
    for (const s of [-1, 1]) {
      if (cls) { S.box(tx + s * (tw / 2 - .28), y0, zB + .07, .56, th, .14, L); continue; }
      W.box(tx + s * (tw / 2 - .3), y0, zB + .45, .8, th * .36, .9, D2).box(tx + s * (tw / 2 - .3), y0 + th * .36, zB + .3, .68, th * .32, .6, D2).box(tx + s * (tw / 2 - .3), y0 + th * .68, zB + .17, .54, th * .2, .34, D2).box(tx + s * (tw / 2 + .45), y0, zB - .45, .9, th * .36, .8, D2).box(tx + s * (tw / 2 + .3), y0 + th * .36, zB - .45, .6, th * .32, .68, D2).box(tx + s * (tw / 2 + .17), y0 + th * .68, zB - .45, .34, th * .2, .54, D2);
      k.block(tx + s * (tw / 2 - .3), zB + .45, .8, .9, 0, 8); k.block(tx + s * (tw / 2 + .45), zB - .45, .9, .8, 0, 8);
    }
    for (const h of ruin ? [th * .36] : [th * .36, th * .68, th]) S.box(tx, y0 + h, tzc, tw + .36, .22, td + .36, L);
    for (let q = 0; q < 4; q++) {
      const Ft = face(S, tx + Math.sin(q * PI / 2) * tw / 2, tzc + Math.cos(q * PI / 2) * td / 2, q * PI / 2), b = q % 2 ? td : tw; if (ruin) { if (q !== 2) Ft.panel(0, y0 + th * .36 + .7, b * (q ? .2 : .3), th * .3, wk, DARK, .05); continue; }
      for (const u of [-1, 1]) Ft.win(u * b * .18, y0 + th * .68 + .7, b * .2, th * .23, wk, '#2f2a26', L, { slats: 6, sill: false });
      if (q !== 2) Ft.win(0, y0 + th * .36 + .8, b * (q ? .2 : .3), th * .2, wk, GLASS, L, { bars: 1 }); if (!spire && !cls) for (const u of [-1, 0, 1]) Ft.box(u * b * .32, ty, b * .2, .7, .36, C, -.36);
    }
    if (ruin) { for (const u of [-1, 1]) for (const v of [-1, 1]) M.box(tx + u * (tw / 2 - .55), y0 + th, tzc + v * (td / 2 - .55), 1.1, g.rg(.2, 1.9), 1.1, C); return; }
    if (cls) {
      // a parapet with urns, an eight-sided lantern with louvred arches, then a small dome or a needle spire
      const lr = tw * .36, ly = ty + .5; S.box(tx, ty, tzc, tw + .1, .5, td + .1, C); for (const u of [-1, 1]) for (const v of [-1, 1]) S.lathe(tx + u * (tw / 2 - .3), ly, tzc + v * (td / 2 - .3), [[.18, 0], [.3, .2], [.26, .42], [.001, .62]], L, 8);
      S.post(tx, ly, tzc, lr, lan, C, lr * .96, 8, PI / 8).post(tx, ly + lan, tzc, lr + .22, .2, L, lr + .22, 8, PI / 8); for (let q = 0; q < 4; q++) face(S, tx + Math.sin(q * PI / 2) * lr * .93, tzc + Math.cos(q * PI / 2) * lr * .93, q * PI / 2).panel(0, ly + lan * .16, lr * .46, lan * .66, 'r', '#2f2a26', .03);
      if (spire) { S.post(tx, ly + lan + .2, tzc, lr * .8, shh, RC, .05, 8, PI / 8); cross(Au, tx, ly + lan + .1 + shh, tzc, 1.3, GOLD, .1); }
      else cross(Au, tx, dome(S, tx, ly + lan + .2, tzc, lr * .94, g.snow ? mix('#77858a', SNOW, .6) : '#77858a', { h: 1, on: .04, n: 12, fin: null }) - .05, tzc, 1.3, GOLD, .1);
      return;
    }
    for (const u of [-1, 1]) for (const v of [-1, 1]) S.post(tx + u * (tw / 2 - .25), ty, tzc + v * (td / 2 - .25), .3, 1.9, L, .02, 4, PI / 4);
    if (spire) { S.post(tx, ty, tzc, tw * .5, shh, RC, .05, 8, PI / 8); cross(Au, tx, ty + shh - .15, tzc, 1.5, GOLD, .1); }
  };
  if (west) towerAt(0, zt, zt - fz, true);
  else {
    // no tower over the door: a porch before it, a window in the gable and, where there is no tower at all, a small arch for the bell
    if (!ruin && !cls) { for (const s of [-1, 1]) { W.box(s * 1.55, y0, fz + 1.3, .35, 2.3, 2.6, C); k.block(s * 1.55, fz + 1.3, .35, 2.6, 0, 4); S.box(s * 1.55, y0 + 2.3, fz + 1.3, .3, .14, 2.9, WOOD); } gable(S, 0, y0 + 2.44, fz + 1.35, 3.45, 2.7, 1.35, RC, true, null, .35); }
    if (!ruin) face(S, 0, fz, 0).win(0, y0 + 4.5 * f, 1.2 * f, 2.1 * f, wk, GLASS, L, { bars: 1 });
    if (!tower && !ruin) { const by = y0 + nh + rise - .3; pierce(M, 0, by, fz - .3, 0, 1.7, 1.9, .5, C, [[0, .45, .75, 1.05, wk]], [[0, 2.5]]); S.lathe(0, by + .95, fz - .3, [[.27, 0], [.23, .2], [.1, .4], [.04, .5]], '#5a4a32', 8); cross(S, 0, by + 2.45, fz - .3, 1.1, L, .12); }
    if (corner) towerAt(sd * (nw / 2 + tw / 2 - .7), fz + .5, tw, false);
  }
  // the classical front: columns under a low gable before the door
  if (cls && !ruin) {
    const zq = zt + 2.9, pwd = (west ? tw : nw * .7) + 2.4, ph = Math.min(nh * .82, 5.6 + sz), nc = pwd > 8.4 ? 6 : 4;
    for (let i = 0; i < nc; i++) { const x = -pwd / 2 + .45 + i * (pwd - .9) / (nc - 1); S.post(x, y0, zq, .36, .22, L, .36, 12).post(x, y0 + .22, zq, .29, ph - .5, L, .25, 12).box(x, y0 + ph - .28, zq, .74, .28, .74, L); k.block(x, zq, .6, .6, 0, 8); }
    S.box(0, y0 + ph, zt + 1.6, pwd + .2, .55, 3.3, L); gable(S, 0, y0 + ph + .55, zt + 1.6, pwd + .2, 3.3, pwd * .15, RC, true, L, .25);
  }
  const gtop = ruin ? [[nw * .22, nh + rise * .56], [nw * .05, nh + rise * .56], [nw * .05, nh + rise * .2], [-nw * .3, nh + rise * .2]] : [[0, nh + rise]];
  pierce(M, 0, y0, fz - .3, 0, nw, nh, .6, C, [[0, 0, dwn, dhn, wk], ...(ruin && !west ? [[0, 4.3 * f, 1.2 * f, 1.9 * f, wk]] : [])], gtop); for (const s of [-1, 1]) k.block(s * (dwn / 2 + (nw - dwn) / 4), fz - .3, (nw - dwn) / 2, .6, 0, 60);
  // the nave between its buttresses, the chancel behind it; an aisle on either side of some, an arm on either side of the largest
  nave(Q, M, zf, zb, nw, nh, y0, C, L, { wk, ww: .95, wh: aisle ? nh * .24 : nh * .44, wv: aisle ? nh * .66 : undefined, butt: !cls, stain: !cls, east: 1, floor: ruin ? mix(set.ground, set.grass, .4) : '#a59a8a', ceil: '#4a3a2c', aisle, ruin });
  if (ruin) { for (const s of [-1, 1]) { M.box(s * (cwd / 2 - .3), y0, zb - cd / 2, .6, chh * (s > 0 ? .5 : .28), cd, C); k.block(s * (cwd / 2 - .3), zb - cd / 2, .6, cd, 0, 8); } M.box(0, y0, zb - cd + .3, cwd, chh * .38, .6, C); k.block(0, zb - cd + .3, cwd, .6, 0, 8); Q.rubble(sd * (nw / 2 + 2.4), zc + 3, C, 6, 1.5, y0).rubble(-sd * (nw / 2 + 2), zb + 3, C, 5, 1.3, y0).rubble(sd * 2.4, zt + 2.6, C, 4, 1, 0); }
  else {
    gable(S, 0, y0 + nh, zc - .1, nw, nl - .2, rise, RC, true, null, .5); M.poly([[nw / 2, y0 + nh, zb], [-nw / 2, y0 + nh, zb], [0, y0 + nh + rise, zb]], C); S.box(0, y0 + nh + rise - .06, zc - .1, .22, .14, nl + .6, dk(RC, .25));
    M.box(0, y0, zb - cd / 2, cwd, chh, cd, C); gable(S, 0, y0 + chh, zb - cd / 2, cwd, cd, cwd * (cls ? .3 : .48), RC, true, C, .4); k.block(0, zb - cd / 2, cwd, cd, 0, 60); face(S, 0, zb - cd, PI).win(0, y0 + chh * .28, cwd * .34, chh * .58, wk, GLASS, L, { bars: 1 });
    for (const s of [-1, 1]) {
      face(S, s * cwd / 2, zb - cd / 2, s * PI / 2).win(0, y0 + chh * .36, .8, chh * .42, wk, GLASS, L, { bars: 1 });
      if (aisle) {
        const ax = s * (nw / 2 + aw / 2), al = nl - 2, na = Math.max(2, Math.round(al / 4.2)), xo = s * (nw / 2 + aw + .4), yh = y0 + ah + aw * .55, q = [[xo, y0 + ah - .15, zc + al / 2 + .3], [xo, y0 + ah - .15, zc - al / 2 - .3], [s * nw / 2, yh, zc - al / 2 - .3], [s * nw / 2, yh, zc + al / 2 + .3]];
        W.box(ax, y0, zc, aw, ah, al, C); k.block(ax, zc, aw, al, 0, 60); S.poly(s > 0 ? q : q.slice().reverse(), RC); const Fa = face(S, s * (nw / 2 + aw), zc, s * PI / 2);
        for (let i = 0; i < na; i++) Fa.win((i + .5 - na / 2) * al / na, y0 + ah * .3, .8, ah * .5, 'g', GLASS, L, { bars: 1 }); for (let i = 0; i <= na; i++) W.box(s * (nw / 2 + aw + .25), y0, zc - al / 2 + i * al / na, .5, ah * .8, .55, C);
        for (const e of [-1, 1]) { const zz = zc + e * al / 2, tri = [[s * nw / 2, y0 + ah, zz], [s * (nw / 2 + aw), y0 + ah, zz], [s * nw / 2, yh, zz]]; W.poly(e * s > 0 ? tri : tri.slice().reverse(), C); }
      }
      if (!big) continue;
      const tx = s * (nw / 2 + tro / 2), ex = s * (nw / 2 + tro), E = [[ex, y0 + nh, ztr + tzw / 2], [ex, y0 + nh, ztr - tzw / 2], [ex, y0 + nh + tzw * .48, ztr]]; M.box(tx, y0, ztr, tro, nh, tzw, C); gable(S, tx - s * .5, y0 + nh, ztr, tro + 1, tzw, tzw * .48, RC, false, null, .4); M.poly(s > 0 ? E : E.reverse(), C);
      face(S, ex, ztr, s * PI / 2).win(0, y0 + nh * .3, 1.3, nh * .5, wk, GLASS, L, { bars: 1 }); k.block(tx, ztr, tro, tzw, 0, 60);
    }
    // a porch on the long side of some, where the path from the gate would reach it first
    if (sporch) { const px = sd * (nw / 2 + 1.3), pzz = zf - nl * .28; W.box(px, y0, pzz, 2.6, 2.5, 3, C); gable(S, px + sd * .1, y0 + 2.5, pzz, 2.8, 3, 1.25, RC, false, C, .3); face(S, sd * (nw / 2 + 2.6), pzz, sd * PI / 2).panel(0, y0, 1.5, 2.3, 'g', L, .04).panel(0, y0, 1.2, 2.1, 'g', '#3a2a20', .08); k.block(px, pzz, 2.6, 3, 0, 8); }
  }
  // the churchyard: blank stones in the grass on one side, benches and flower beds by the path, a house for the priest by the larger ones
  const GS = ['#9a968c', '#8a8a84', '#aaa397'];
  for (let i = 0, n = 7 + Math.round(8 * sz); i < n; i++) { const x = -sd * (hw + 2.6 + (i % 3) * 3 + g.rg(-.4, .4)), z = zt - 3 - Math.floor(i / 3) * 3.6 + g.rg(-.5, .5), c = g.pick(GS), kind = g.ri(0, 2), r = g.r();
    if (kind === 0) S.box(x, 0, z, .7, .85 + r * .3, .14, c); else if (kind === 1) { S.box(x, 0, z, .62, .3, .4, c); cross(S, x, .3, z, .95, c, .11); } else S.box(x, 0, z, .9, .2, 1.9, c); k.block(x, z, .9, kind === 2 ? 1.9 : .4, 0, 1.2); g.keep(x, z, 1); }
  if (!ruin) {
    Q.bench(sd * 3.6, pf + 5, -sd * PI / 2).bench(-sd * 3.6, pf + 8, sd * PI / 2).lamp(sd * 2.2, pf + .9, 3.6).lamp(gx + sd * 2.6, zg - 3, 3.6).board(gx - sd * 4.8, zg + 2.3, sd * .3); k.light(0, y0 + 3, pf + 2.4, '#ffd9a0', 12, 14);
    g.bed(-sd * 3.5, pf + 4, 1.4, 4.4, 9).bed(-sd * 6.6, pf + 9.5, 4.4, 1.4, 9).plant('cypress', -sd * 5.8, pf + 6.2, 1.1).plant('cypress', sd * (hw + 1.6), fz - 1.5, 1.1).plant('cypress', -sd * (hw + 1.6), zb + 2, 1.1);
    if (sz > .4) house(Q, sd * (hw + 8.5), zb + 5, 8.5, 11, 5.8, mix(st.plaster, C0, .25), { fl: 2, roof: 'gable', turn: 1, rc: RC, door: sd > 0 ? 'W' : 'E', bay: 2.8 });
  }
  // the four views, and trees that keep out of them
  const d2 = 1.2 * (top - 1.6), z2o = Math.min(.85 * d2, zg - 2 - zt), x2 = -sd * Math.min(ywL - 2.5, Math.sqrt(Math.max(16, d2 * d2 - z2o * z2o))), z2 = zt + z2o, x1 = gx - sd * 1.2, z1 = zg + 9.5;
  const wS = wedge(cx, zS, 0, zt - 4, 40, Ds + 16), w1 = wedge(x1, z1, 0, zt, 26, Ds + 14), w2 = wedge(x2, z2, 0, fz - 3, 36, d2 + 10), w4 = wedge(-sd * d4, z4, 0, z4, 46, d4 + 6), ok = (x, z) => wS(x, z) && w1(x, z) && w2(x, z) && w4(x, z) && !(x > X0 && x < X1 && z > zt - 2 && z < zg + 1);
  g.trees(Math.round(18 + 10 * sz), ruin ? 14 : 20, R + 26, { z: zc, ok }).scatter('bush', ruin ? 18 : 10, ruin ? 9 : 16, R - 4, { z: zc, ok: wS }).birds(5, { y: top + 4, z: fz - 6 }); Q.done();
  return {
    R, ground: set.ground, label: ruin ? (chapel ? 'ruined chapel' : 'ruined church') : chapel ? 'chapel' : cls ? 'church in the classical style of the colonial age' : 'church in the Gothic style', ...(ruin ? { people: 3 } : {}),
    ...g.stops([view(g, x1, z1, gx * .45, zt, top, { lo: 4, hi: 8 }), view(g, x2, z2, 0, fz - 3, top, { lo: 2 }), g.at(0, zf - 1.6, 0, zb, y0 + 2.2), view(g, -sd * d4, z4, 0, z4, t4, { dt: west ? Math.hypot(d4, z4 - zt + tw / 2) : d4, lo: 2 })], view(g, cx, zS, -sd * .5, zt - 3, top, { m: 5, lo: 3 })),
    see: g.tell(['The gate', [chapel ? 'The chapel' : cls && tower ? 'The portico and the tower' : tower ? 'The tower' : 'The front',
      (cls ? 'Many of the older churches of the colonial towns follow the classical taste of their day and not the Gothic that came later: a porch of columns under a low gable, round-headed windows, walls of plaster washed white or yellow and, over the door, a tower built up in stages to a small dome or a spire. The trading towns and cantonments of the early colonial age often have one, typically set in a walled yard.'
        : 'Churches built in British times usually copy the Gothic churches of Europe: pointed arches, buttresses along the walls, a steep roof and, where money allowed, a tower or a spire over or beside the door. Hill stations, old cantonments and the older quarters of the cities often have one, typically set in a lawn behind a low wall with a roofed gate.') + (chapel ? ' A chapel is a small church, often built for a school, a hospital or a village, with room for a few dozen people.' : '') + (ruin ? CH_RUIN : '')],
      ['Inside', ruin ? CH_RUIN_IN : CH_IN + (cls ? '' : ' The coloured glass here shows plain panes, not pictures.')], ['The churchyard', 'The lawn round an old station church is often its graveyard too, with stones that go back many generations. The stones of this model are blank: this map does not know who lies in the real one.']])
  };
}

// ---- mosque ----
// a row of small pointed battlements along the top of a wall
const crest = (B, x1, z1, x2, z2, y, c, s = 1) => { const n = Math.max(1, Math.round(Math.hypot(x2 - x1, z2 - z1) / (1.05 * s))); for (let i = 0; i < n; i++) { const q = (i + .5) / n; B.post(x1 + (x2 - x1) * q, y, z1 + (z2 - z1) * q, .36 * s, .7 * s, c, .03, 4, PI / 4); } return B; };
// a dome on a low drum; o.petals: the colour of a ring of leaves round its foot. Returns the height of its crown
const drumDome = (Q, x, y, z, r, c, dc, o = {}) => { const d = o.drum ?? r * .42; Q.S.post(x, y, z, r * 1.06, d, c, r * 1.03, 12); if (o.petals) Q.S.lathe(x, y + d - .02, z, [[r * 1.03, 0], [r * 1.2, r * .2], [r * 1.02, r * .3]], o.petals, 16, { lobes: 16, dep: .06, cap: false }); return dome(Q.S, x, y + d, z, r, dc, { h: o.h, on: o.on, pt: o.pt, n: 16, fin: o.fin, au: Q.Au, f: o.f }); };
// a tower for the call to prayer: an eight-sided foot, a round tapering shaft with corbelled balconies, an open kiosk under a small dome.
// h: the height of the shaft; returns the height of the crown
function minaret(Q, M, x, y, z, h, r, c, o = {}) {
  const { S, Au, k } = Q, nb = o.nb ?? 2, fh = Math.min(h * .2, 3.2), tc = o.trim || lt(c, .14), sh = h - fh, rt = r * .74;
  M.post(x, y, z, r * 1.3, fh, c, r * 1.3, 8, PI / 8); S.post(x, y + fh, z, r * 1.45, .22, tc, r * 1.45, 8, PI / 8); M.lathe(x, y + fh + .22, z, [[r, 0], [rt, sh]], c, 10, { cap: false });
  for (let i = 1; i <= nb; i++) { const q = i / nb, rr = r + (rt - r) * q, yb = y + fh + .22 + sh * q - (i === nb ? 0 : .5); S.lathe(x, yb - .45, z, [[rr, 0], [rr * 1.6, .4], null, [rr * 1.7, .4], [rr * 1.7, .52], null, [rr * 1.6, .52], [rr * 1.6, 1.02], null, [rr * 1.6, 1.02], [rr * .8, 1.02]], tc, 8, { cap: false }); }
  k.block(x, z, r * 2.6, r * 2.6, 0, 60); return kiosk(S, x, y + h + .79, z, rt * 2.3, c, o.dc || c, 6, { fin: GOLD, au: Au, on: o.on ?? .1, pt: o.pt });
}
const MQ_COURT = 'Most mosques in India open onto a courtyard, and somewhere in it there is water: a tank or a row of taps where people wash hands, face and feet before prayer. Shoes are usually left at the edge of the court, and visitors are expected to dress modestly.';
const MQ_JAMA = ' A Jama or Jami mosque is usually the main mosque of its town, where the whole community gathers for the noon prayer on Fridays.';
const MQ_HALL = 'The prayer hall is typically a simple room with an open front: mats or carpets in rows, and in the far wall a niche, the mihrab, which marks the direction of Mecca that everyone faces in prayer. Steps beside it usually lead up to a pulpit for the Friday sermon. A mosque shows no pictures of people. The walls of this model are left plain, where a real one often carries verses in fine lettering.';
const MQ_OLD = words('old|oldest|ancient|medieval|sultanate|sultans?|mughals?|mogul|century|centuries|stone|pathar|historic|historical|heritage|monument|protected|archaeological|tughlaq|tughluq|lodi|khilji|khalji|bahmani|nawabs?|emperor|dynasty'), MQ_NEW = words('glass|modern|contemporary|newly|new (mosque|masjid|building|structure)|recently (built|constructed)');
const MQ_TOWN = words('old city|walled city|city centre|city center|heart of the city|in the city|town|bazaar|bazar|market|chowk|street|lane|mohalla|downtown|locality|neighbourhood|neighborhood|busy|crowded|commercial|shopping');
const MQ_RUIN_COURT = 'A mosque in India usually opens onto a courtyard, and somewhere in it there is water: a tank where people wash hands, face and feet before prayer. The model shows such a mosque as a roofless shell with a dry tank, since the description says the real one is abandoned or in ruins; it does not copy the real walls.';
const MQ_RUIN_HALL = 'When such a mosque was in use, the prayer hall was a simple room with an open front: mats in rows, and in the far wall a niche, the mihrab, which marks the direction of Mecca that everyone faces in prayer. This model keeps only the walls and the niche: no roof, no mats and no lamps. In a real ruin, keep clear of loose masonry and do not climb the walls.';
// the mosque of the plains: a walled court with water for washing, the prayer hall across its far side under domes, two minarets, a gate
// on steps. Rows differ by seed: three, five or seven arches, one dome or three, a gate with or without turrets, an arcade along the court,
// the colour of the walls; stalls and houses stand outside only where the row speaks of a town. The old mosque of Bengal is of brick with a
// curved cornice, a dome over every arch and corner turrets, and has no minaret. imam: an imambara instead, a wide hall of many arches
// without minarets. o.stone: a mosque that the row calls a stone or Mughal one. A row that says the place is in ruins gets the shell only.
function mosqueCourt(k, p, g, sz, imam, o = {}) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S, Au, Gl, Pv } = Q, sd = g.chance(.5) ? 1 : -1, c1 = g.chance(.5), c2 = g.chance(.5), pk = g.ri(0, 3), CARPET = g.pick(['#7c2f2b', '#2f5f4a', '#7a5a2e']), key = st.key;
  const c3 = g.chance(.5), c4 = g.chance(.5), v1 = g.ri(0, 2), v2 = g.ri(0, 2), pk2 = g.ri(0, 5), txt = clean(g.row.name + ' ' + (g.row.desc || '')), isOld = MQ_OLD.test(txt) || /\b1[0-8]\d\d\b/.test(txt), recent = !isOld && /\b(19[5-9]\d|20[0-2]\d)\b/.test(txt), ruin = !imam && ruined(g);
  const ben = key === 'bengal', mar = key === 'maru', dec = key === 'deccan' || key === 'dravida', big = sz >= .62, mid = !big && sz >= .3, jama = g.has('jama', 'jami', 'jamia', 'juma', 'jumma'), glass = g.has('glass');
  const old = ruin || imam || !!o.stone || (!MQ_NEW.test(txt) && (isOld || (!recent && !['himalaya', 'tibetan', 'assam', 'kerala'].includes(key) && (big || (mid && c2))))), bo = ben && old && !imam && !g.has('minaret', 'minarets', 'mughal', 'saracenic'), town = !ruin && (MQ_TOWN.test(txt) || (jama && big)), lime = old && !imam && !ben && !mar && !dec && !o.stone && pk === 3;
  // colours: new and small mosques are washed white, cream, pale green or pink with painted trim; old ones show the stone or brick of their region
  const PAINT = ['#2f7d5a', '#2a7f86', '#3d8a4f', '#3a6f9a'][pk], WASH = glass ? '#dce9ea' : [WHITE, WHITE, '#efe3c4', '#d5e5d0', '#eed6cb', '#f4efe0'][pk2];
  const C0 = !old ? WASH : imam ? '#e6d7b4' : o.stone ? mix(st.stone, '#9b978c', .45) : bo ? '#a85540' : mar ? [st.stone, lt(st.stone, .1), mix(st.stone, '#b0563e', .5), st.stone][pk] : dec ? '#dccfb2' : ['#a5503a', '#a5503a', '#b9a27e', '#ddd3bd'][pk];
  const TR0 = !old ? PAINT : imam ? '#f6efdc' : bo ? '#8a4030' : mar || o.stone ? lt(C0, .2) : dec ? '#f3ecd9' : pk < 2 ? '#efe6d2' : pk === 2 ? lt(C0, .22) : '#f6f1e4', C = ruin ? worn(C0, .34) : C0, TR = ruin ? worn(TR0, .4) : TR0, M = old && !dec && !imam && !lime ? W : S;
  const DC0 = !old ? (glass ? '#9fc0c4' : c1 ? PAINT : '#f4f1e8') : bo ? '#8f8072' : mar || o.stone ? lt(C, .1) : '#f4f1e8', DC = g.snow ? mix(DC0, SNOW, .55) : DC0, BASE = dk(mix(st.stone, '#8d867b', .5), .06), NICHE = dk(C, .14);
  const on = bo ? 0 : mar ? .05 : dec ? .2 : .13, dO = { h: bo ? .68 : mar ? .85 : 1, on, pt: bo || mar ? 0 : .12, fin: GOLD, petals: dec ? TR : null };
  const n = imam ? (big ? 7 : 5) : big ? (v1 === 2 && !bo ? 7 : 5) : mid && v1 === 2 ? 5 : 3, nd = imam || bo ? 0 : mid || big ? (v2 ? 3 : 1) : c1 ? 3 : 1, cw = (15 + 13 * sz) * (imam ? 1.2 : 1), hd = 6 + 3.5 * sz, hh = 5 + 3.5 * sz + (imam ? 2.4 : 0), cd = 13 + 15 * sz;
  const yp = big ? 1.6 + 1.2 * (sz - .62) / .38 : mid ? .9 : .45, wh = big ? 3.6 : mid ? 2.7 : 1.3, t = old ? .7 : .5, mr = .5 + .45 * sz, mh = hh + 4 + 9 * sz, gw = big ? 9 : mid ? 6.4 : 5, gh = big ? 10.5 : mid ? 7 : 3.3, gd = big ? 4.4 : mid ? 3.2 : 1, ow = big ? 4.2 : mid ? 3 : 3, oh = big ? 7.4 : mid ? 4.9 : 3.5;
  // the start stands far enough from the gate for the kiosks on it to show; the first stop is nearer, at one side of the path
  const gt = big && (imam || c3), clo = big && !imam && !ruin && c4, cdp = 3, gtop = yp + gh + (ruin ? .3 : big ? (gt ? 4.9 : 4.2) : mid ? 3.3 : 1.1), ds1 = mid || big ? clamp(1.05 * (gtop - 1.62), 8, 13) : 6.5;
  const run = yp < .5 ? .72 : yp * 1.6, sw = big ? gw + 4 : ow + 2.2, d1 = Math.max(8 + 12 * sz, run + 5.4, 1.35 * (gtop - 1.62), ds1 + (mid || big ? 6 : 5)), total = hd + cd + gd + d1, zb = -total / 2 - 3, fz = zb + hd, zg = fz + cd, zgc = zg + gd / 2, zgo = zg + gd, zf0 = zgo + 1.2, zS = zgo + d1;
  const R = Math.round(56 + 24 * sz), top = yp + (imam ? hh + 3.4 : bo || ruin ? hh + 4.2 : mh + mr * 4.2), hzc = fz - hd / 2, X = cw / 2 + t / 2, Xw = cw / 2 + t, wy = yp + wh * (ruin ? .62 : 1), yr = yp + hh + .3;
  // the ground: a path to the steps, a plinth under the court and the hall
  const pc = (zb - .6 + zf0) / 2, pd = zf0 - zb + .6, pw0 = cw + 2 * t + 2.4; g.path([[0, R - 5], [0, zf0 + run]], big ? 4.4 : 3.2);
  W.box(0, 0, pc, pw0, yp, pd, BASE); k.floor(0, pc, pw0, pd, yp); if (yp > .5) k.block(0, pc, pw0, pd, 0, yp); Q.steps(0, zf0 + run, sw, 0, yp, 'S', BASE, run);
  Pv.poly([[-cw / 2, yp + .04, zg], [cw / 2, yp + .04, zg], [cw / 2, yp + .04, fz], [-cw / 2, yp + .04, fz]], ruin ? mix(st.pave, set.ground, .55) : g.white(st.pave));
  // the prayer hall: arches open to the court, the middle one in a taller frame; nobody is shown inside
  const bay = (cw - (imam ? 1 : 2.4)) / n, a1 = Math.min(bay - 1.1, 2.3 + .9 * sz), h1 = hh * (imam ? .5 : .6), a0 = bo ? a1 : Math.min(bay - 1, 3 + 1.3 * sz), h0 = bo ? h1 : hh * (imam ? .56 : .74), pw = a0 + 2.4, ph = bo ? 0 : imam ? 1.4 : .6 + 1.2 * sz, opens = [], proj = !bo && !ruin;
  for (let i = 0; i < n; i++) { const m = i === (n - 1) / 2; opens.push([(i - (n - 1) / 2) * bay, 0, m ? a0 : a1, m ? h0 : h1, 'p']); }
  const ftop = ruin ? jag(g, cw + 2 * t, hh * .82, hh + .3, 9) : bo ? Array.from({ length: 7 }, (_, i) => [Xw * Math.cos((i + 1) / 8 * PI), hh + .6 * Math.sin((i + 1) / 8 * PI)]) : [[pw / 2, hh], [pw / 2, hh + ph], [-pw / 2, hh + ph], [-pw / 2, hh]];
  pierce(M, 0, yp, fz - .4, 0, cw + 2 * t, hh, .8, C, opens, ftop); if (proj) pierce(M, 0, yp, fz + .12, 0, pw, hh + ph, .24, C, [[0, 0, a0, h0, 'p']]);
  const Ff = face(S, 0, fz, 0), gap = hh - h1 - .55;
  for (const [u, , a, b] of opens) {
    const e = u || !proj ? 0 : .24; pierce(S, u, yp, fz + e + .05, 0, a + .7, b + .55, .1, TR, [[0, 0, a, b, 'p']]); if (!ruin) for (const s of [-1, 1]) Ff.disc(u + s * (a / 2 - .05), yp + b + .15, .17, old ? lt(C, .1) : '#f4f1e8', e + .16, 10);
    if (imam) Ff.win(u, yp + hh * .68, Math.min(1.3, a * .45), hh * .2, 'p', DARK, TR, { sill: false }); else if ((u || !proj) && gap > 1.7 && !ruin) for (const q of [-1, 0, 1]) Ff.panel(u + q * a * .36, yp + b + .85, a * .24, gap - 1.05, 'p', NICHE, .05);
  }
  const mhh = Math.min(3.7, hh * .66);
  for (const s of [-1, 1]) { M.box(s * X, yp, hzc - .4, t, ruin ? hh * (s * sd > 0 ? .78 : .46) : hh, hd - .8, C); if (proj) { crest(S, s * X, zb, s * X, fz - .8, yr, TR); crest(S, s * Xw, fz - .25, s * pw / 2, fz - .25, yr, TR); } }
  M.box(0, yp, zb + t / 2, cw + 2 * t, ruin ? Math.max(mhh + .8, hh * .7) : hh, t, C); if (!ruin) S.box(0, yp + hh, hzc, cw + 2 * t + .3, .3, hd + .3, TR); if (proj) crest(S, -pw / 2 + .2, fz - .1, pw / 2 - .2, fz - .1, yp + hh + ph, TR); k.block(0, hzc, cw + 2 * t, hd, 0, 60);
  const zi = zb + t, ai = cw / 2, Fb = face(S, 0, zi, 0), FL = [[-ai, yp + .05, fz - .8], [ai, yp + .05, fz - .8], [ai, yp + .05, zi], [-ai, yp + .05, zi]];
  if (ruin) { S.poly(FL, mix(set.ground, set.grass, .35)); Q.shrub(-sd * ai * .5, hzc + .6, yp, 1.3).shrub(sd * ai * .3, zi + 1.6, yp, 1).shrub(sd * ai * .72, hzc, yp, 1.5).rubble(-sd * ai * .15, hzc - .5, C, 6, 1.6, yp); }
  else { S.poly(FL, CARPET).poly([[-ai, yp + hh - .02, zi], [ai, yp + hh - .02, zi], [ai, yp + hh - .02, fz - .8], [-ai, yp + hh - .02, fz - .8]], lt(C, .08)); for (let z = fz - 1.9; z > zi + .8; z -= 1.25) S.poly([[-ai, yp + .08, z + .04], [ai, yp + .08, z + .04], [ai, yp + .08, z - .04], [-ai, yp + .08, z - .04]], lt(CARPET, .5)); }
  Fb.panel(0, yp, 2.3, mhh, 'p', old ? TR : lt(PAINT, .55), .05).panel(0, yp, 1.5, mhh * .8, 'p', dk(old ? C : PAINT, .3), .1); for (let i = 0; i < 3; i++) S.box(2.7, yp, zi + 1.5 - i * .42, .85, .3 * (i + 1), .42, ruin ? lt(BASE, .12) : WOOD);
  if (!ruin) { S.box(2.7, yp, zi + .14, .85, 2, .12, dk(WOOD, .15)); for (const [u] of opens) { Gl.lathe(u, yp + hh - 1.7, hzc, [[.001, 0], [.15, .08], [.19, .28], [.08, .42]], '#ffd98a', 6); S.rod([u, yp + hh - 1.3, hzc], [u, yp + hh, hzc], .015, IRON, 4); } k.light(0, yp + hh * .55, hzc + .5, '#ffdcae', 26, cw * .6 + 8); }
  // domes over the hall, minarets at its corners (in Gujarat either side of the middle arch); in Bengal a low dome over every arch, set
  // forward on a drum so that it shows from the court, and stout corner turrets in place of minarets. A ruin has lost them.
  const r0 = Math.min(hd * .42, 2.1 + 2.4 * sz) * (nd === 1 && (mid || big) ? 1.12 : 1), rb = Math.min(bay * .4, hd * .34), tgx = mar && old && mid && !bo ? pw / 2 + mr * 1.3 : Xw - .15;
  if (imam) for (let i = 0; i <= n; i++) kiosk(S, clamp((i - n / 2) * bay, -cw / 2 + .4, cw / 2 - .4), yr, fz - 1.1, 1.5, C, DC, 4, { fin: GOLD, au: Au, on: .1 });
  else if (bo && !ruin) for (const [u] of opens) drumDome(Q, u, yr, fz - 1 - rb * 1.06, rb, C, DC, { ...dO, drum: rb * .62 });
  else if (!ruin) { drumDome(Q, 0, yr, hzc, r0, C, DC, dO); if (nd === 3) for (const s of [-1, 1]) drumDome(Q, s * bay * (n === 7 ? 2 : n === 5 ? 1.5 : 1), yr, hzc, r0 * .62, C, DC, dO); }
  if (!imam && !bo) for (const s of [-1, 1]) { if (!ruin) { minaret(Q, M, s * tgx, yp, fz - .25, mh, mr, C, { dc: DC, trim: TR, nb: big ? 3 : 2, on, pt: dO.pt }); continue; } M.post(s * tgx, yp, fz - .25, mr * 1.3, hh * (s * sd > 0 ? 1.2 : .55), C, mr * 1.2, 8, PI / 8); k.block(s * tgx, fz - .25, mr * 2.6, mr * 2.6, 0, 60); }
  else for (const s of [-1, 1]) for (const z of [fz - .3, zb + .3]) {
    const x = s * (Xw - .2), rr = bo ? 1.15 : .95, hq = ruin ? hh * g.rg(.4, 1.05) : hh + 1.2; M.post(x, yp, z, rr, hq, C, rr * .9, 8, PI / 8); k.block(x, z, rr * 2, rr * 2, 0, 60); if (ruin) continue;
    if (bo) S.post(x, yp + hh * .5, z, rr + .06, .18, TR, rr + .06, 8, PI / 8).post(x, yp + hq, z, rr + .08, .2, TR, rr + .08, 8, PI / 8);
    if (imam) kiosk(S, x, yp + hq, z, 1.6, C, DC, 8, { fin: GOLD, au: Au, on: .1 }); else dome(S, x, yp + hq + (bo ? .2 : 0), z, bo ? 1 : .9, DC, { ...dO, au: Au, f: .4 });
  }
  // the walls of the court and the gate; the corner posts stand on the plinth
  for (const s of [-1, 1]) {
    Q.wall(s * X, fz, s * X, zg + t, wy, C, t, M, TR).wall(s * Xw, zg + t / 2, s * gw / 2, zg + t / 2, wy, C, t, M, TR); const cx = s * X, cz = zg + t / 2;
    if (wh > 2) {
      if (!ruin) {
        const Fo = face(S, s * Xw, (fz + zg) / 2, s * PI / 2), Fi = face(S, s * cw / 2, (fz + zg) / 2, -s * PI / 2), m = Math.round(cd / 3.4), fl = (Xw - gw / 2), m2 = Math.max(1, Math.round(fl / 3.4)), F2 = face(S, s * (Xw + gw / 2) / 2, zg + t, 0), F3 = face(S, s * (cw / 2 + gw / 2) / 2, zg, PI);
        for (let i = 0; i < m; i++) { const u = (i + .5 - m / 2) * cd / m; Fo.panel(u, yp + .4, 1.8, wh * .66, 'p', NICHE, .05); if (!clo) Fi.panel(u, yp + .25, 1.8, wh * .7, 'p', NICHE, .05); }
        for (let i = 0; i < m2; i++) { const u = (i + .5 - m2 / 2) * fl / m2; F2.panel(u, yp + .4, 1.8, wh * .66, 'p', NICHE, .05); F3.panel(u, yp + .25, 1.8, wh * .7, 'p', NICHE, .05); }
        if (!bo) { crest(S, cx, fz, cx, zg + t, wy + .12, TR); crest(S, s * Xw, cz, s * gw / 2, cz, wy + .12, TR); }
      }
      M.post(cx, yp, cz, .95, wy + (ruin ? .3 : 1) - yp, C, .85, 8, PI / 8); k.block(cx, cz, 1.9, 1.9, 0, 60);
      if (!ruin) { if (big && !bo) kiosk(S, cx, wy + 1, cz, 1.7, C, DC, 8, { fin: GOLD, au: Au, on, pt: dO.pt }); else dome(S, cx, wy + 1, cz, .9, DC, { ...dO, au: Au, f: .4 }); }
    } else { M.post(cx, yp, cz, .42, wy + .5 - yp, C, .36, 8, PI / 8); if (!ruin) dome(S, cx, wy + .5, cz, .44, DC, { ...dO, au: Au, f: .5 }); k.block(cx, cz, .9, .9, 0, 60); }
    k.block(s * (ow / 2 + (gw - ow) / 4 + .3), zgc, (gw - ow) / 2 + .6, gd, 0, 60);
    // an arcade along the side of the court of some large mosques: shade for those who wait or study
    if (clo) {
      const ax = s * (cw / 2 - cdp), m = Math.max(3, Math.round(cd / 3.6)), b = cd / m, zm = (fz + zg) / 2, ah = wh - .5;
      pierce(M, ax, yp, zm, -s * PI / 2, cd, ah, .45, C, Array.from({ length: m }, (_, i) => [(i + .5 - m / 2) * b, 0, b - .9, ah - .7, 'p'])); S.box(s * (cw / 2 - cdp / 2 - .1), yp + ah, zm, cdp + .7, .25, cd, TR); for (let i = 0; i <= m; i++) k.block(ax, fz + i * b, .5, .9, 0, 60);
    }
  }
  if (!mid && !big) for (const s of [-1, 1]) { const x = s * (ow / 2 + .5); M.box(x, yp, zgc, 1, ruin ? gh * (s * sd > 0 ? .8 : .5) : gh, 1, C); if (ruin) continue; S.box(x, yp + gh, zgc, 1.2, .16, 1.2, TR).box(x, yp + .9, zgc, 1.07, .12, 1.07, TR); dome(S, x, yp + gh + .16, zgc, .5, DC, { ...dO, au: Au, f: .5 }); }
  else {
    pierce(M, 0, yp, zgc, 0, gw, gh, gd, C, [[0, 0, ow, oh, 'p']], ruin ? jag(g, gw, gh - 1.5, gh, 5) : big ? [[gw * .3, gh], [gw * .3, gh + 1.3], [-gw * .3, gh + 1.3], [-gw * .3, gh]] : []);
    if (!ruin) {
      for (const [zz, ry] of [[zgo, 0], [zg, PI]]) { pierce(S, 0, yp, zz + (ry ? -.06 : .06), ry, ow + 1.7, oh + 1.25, .1, TR, [[0, 0, ow, oh, 'p']]); const F = face(S, 0, zz, ry), bw = (gw - ow - 1.7) / 2 - .5; if (bw > .6) for (const s of [-1, 1]) for (const v of [.5, gh * .52]) F.panel(s * (gw / 2 + ow / 2 + .85) / 2, yp + v, bw, gh * .34, 'p', NICHE, .05); }
      if (!bo) { crest(S, -gw / 2 + .4, zgo - .3, gw / 2 - .4, zgo - .3, yp + gh, TR); if (big) crest(S, -gw * .3 + .3, zgc, gw * .3 - .3, zgc, yp + gh + 1.3, TR); }
      for (const s of [-1, 1]) {
        if (bo) { S.post(s * (gw / 2 - .8), yp + gh, zgc, .7, 1.1, C, .62, 8, PI / 8); dome(S, s * (gw / 2 - .8), yp + gh + 1.1, zgc, .72, DC, { ...dO, au: Au, f: .4 }); } else kiosk(S, s * (gw / 2 - 1), yp + gh, zgc, big ? 1.9 : 1.5, C, DC, 4, { fin: GOLD, au: Au, on, pt: dO.pt });
        if (gt) { const x = s * (gw / 2 + .5); M.post(x, yp, zgo - .5, .8, gh + 1.6, C, .66, 8, PI / 8); if (bo) dome(S, x, yp + gh + 1.6, zgo - .5, .8, DC, { ...dO, au: Au, f: .4 }); else kiosk(S, x, yp + gh + 1.6, zgo - .5, 1.5, C, DC, 8, { fin: GOLD, au: Au, on, pt: dO.pt }); k.block(x, zgo - .5, 1.6, 1.6, 0, 60); }
      }
    }
  }
  // water for washing, a rack for shoes, pots; outside a tree to sit under and the house of the imam. A ruin keeps a dry tank and the tree.
  const KERB = mix(st.pave, '#ffffff', .25), bs = 4.5 + 4 * sz, tkx = imam || mid || big ? 0 : sd * cw * .27, [bx, bz, bw2, bd2] = imam ? [0, fz + cd * .58, 3, cd * .42] : mid || big ? [0, fz + cd * .56, bs, bs] : [tkx, fz + cd * .5, 3.8, 3];
  if (!ruin) Q.basin(bx, bz, bw2, bd2, yp, KERB);
  else { const kc = worn(KERB, .3), tk = .35; W.box(bx, yp, bz - bd2 / 2 + tk / 2, bw2, .5, tk, kc).box(bx, yp, bz + bd2 / 2 - tk / 2, bw2, .5, tk, kc).box(bx - bw2 / 2 + tk / 2, yp, bz, tk, .5, bd2 - 2 * tk, kc).box(bx + bw2 / 2 - tk / 2, yp, bz, tk, .5, bd2 - 2 * tk, kc); S.box(bx, yp, bz, bw2 - 2 * tk, .1, bd2 - 2 * tk, mix(set.ground, '#8c8474', .4)); k.block(bx, bz, bw2, bd2, yp, yp + 1); Q.shrub(bx + bw2 * .2, bz - bd2 * .15, yp + .1, .9).rubble(sd * cw * .3, fz + cd * .3, C, 5, 1.3, yp).rubble(-sd * (cw / 2 + 3.4), zg - 6, C, 6, 1.5); }
  if (!ruin) {
    const rx = -sd * (gw / 2 + 1.7), rz = zg - .3; for (const v of [.04, .4, .76]) S.box(rx, yp + v, rz, 2, .05, .42, WOOD); for (const s of [-1, 1]) S.box(rx + s * 1, yp, rz, .06, .85, .42, dk(WOOD, .2)); for (let i = 0; i < 5; i++) S.box(rx - .7 + i * .35, yp + (i % 2 ? .45 : .09), rz, .2, .08, .28, ['#3a2c22', '#6b4a30', '#2b2b2b'][i % 3]); k.block(rx, rz, 2, .5, yp, yp + 1);
    for (const s of [-1, 1]) { Q.pot(s * (a0 / 2 + 1.2), fz + .9, yp, 1.1); Q.lamp(s * (gw / 2 + (mid || big ? 1.9 : 1.2)), zgo + .62, 3.6, yp); }
    // stalls beside the path and houses beside the court only where the row speaks of a town or a market, or names the great mosque of one
    if (town && (mid || big)) for (let i = 0; i < 2; i++) Q.stall(-sd * 6.4, zgo + ds1 - 5.5 + i * 4.2, sd, ['#c9483a', '#3f7fae', '#d9a93a', '#4f9c6a'][(i * 2 + pk) % 4], i ? ['#e9e2d0', '#c94f6a', '#3f8f7a', '#d9a93a'] : ['#e0a23a', '#c9483a', '#7fae4f', '#e6d36a'], !!i);
    if (town && big) for (const s of [-1, 1]) for (const z of [zg - 3, zg - 16]) house(Q, s * (cw / 2 + 13.5), z, 7.5, 9.5, 6.4, mix(st.plaster, '#d9c9a8', .5), { M: S, fl: 2, roof: 'flat', door: s > 0 ? 'W' : 'E', shut: '#5b4630' });
    if (!big) house(Q, sd * (Xw + 5.4), hzc + 1.5, 6.5, 8.5, 3.5, old ? st.plaster : WHITE, { M: S, roof: 'flat', door: 'S', fr: old ? lt(st.plaster, .2) : PAINT, shut: old ? '#5b4630' : dk(PAINT, .15) });
    Q.bench(-sd * (cw / 2 + 6.6), zg + 3, 0);
  }
  Q.treeSeat(-sd * (cw / 2 + 6.6), zg - 1.5, BASE, 2.4, 1.2); const wS = wedge(0, zS, 0, zgc, 28, d1 + 2);
  g.trees(9, Math.max(cw, total) / 2 + 8, R - 8, { ok: wS }).trees(Math.round(12 + 8 * sz), R - 8, R + 24).scatter('bush', ruin ? 16 : 8, Math.max(cw, total) / 2 + 4, R - 4, { ok: wS }).birds(5, { y: top + 4, z: fz }); Q.done();
  // the four views
  const x1 = sd * (big ? 4 : mid ? 3.4 : 1.3), s4x = -sd * (clo ? cw / 2 - cdp - 1.6 : cw / 2 - 1.9), z4 = fz + cd * .7, Ls = zS - zgc;
  const how = mar ? 'In Gujarat and Rajasthan the old mosques are often of carved yellow or red stone, and the minarets may stand either side of the middle arch.' : dec ? 'In the Deccan and the south the domes often rise from a ring of petals, and the minarets end in small bulb-shaped domes.' : 'Domes over the hall and a pair of minarets became the usual look of a mosque across north India under the sultans and the Mughals; small mosques repeat it in painted plaster.';
  const BENGAL = 'The old mosques of Bengal are usually of brick, with many low domes and corner turrets in place of tall minarets.';
  const r = {
    R, ground: set.ground,
    ...g.stops([mid || big ? view(g, x1, zgo + ds1, 0, zgc, yp + oh + 1.6, { lo: 2, hi: 10 }) : g.at(x1, zgo + ds1, 0, zgc - 3, yp + 2.7), view(g, -sd * cw * .24, zg - 2.6, sd * cw * .08, fz, top, { fy: yp, dt: cd - 2.6, lo: 3 }), g.at(sd * (imam ? 3.3 : .8), fz + 5, 0, zb, yp + 1.9),
      imam ? g.at(-sd * (cw / 2 - 1.9), fz + cd * .5, sd * cw * .3, hzc, yp + hh + 3) : bo || ruin ? view(g, -sd * cw * .3, z4, sd * (Xw - .2), fz - .3, yp + hh + 3.3, { fy: yp, lo: 3, hi: 10 }) : view(g, s4x, z4, sd * tgx * .45, fz - .3, top, { fy: yp, dt: Math.hypot(sd * tgx - s4x, cd * .7), lo: 4, hi: 10 })],
    g.at(0, zS, 0, zgc, Math.max(aim(Ls, gtop, d1, 1.62, 5, 3), aim(Ls, top, d1 + gd + cd, 1.62, 5, 3)))),
    see: g.tell(['The gate', ['The courtyard', imam ? 'An imambara is a hall where Shia Muslims gather, above all in the month of Muharram, to mourn the martyrdom of Imam Husain, the grandson of the Prophet Muhammad, at Karbala. It usually stands at the end of a court like this one, often with a long pool or a garden before it, and a mosque close by.' : ruin ? MQ_RUIN_COURT : MQ_COURT + (jama ? MQ_JAMA : '')],
      imam ? ['The hall', 'Inside, an imambara is typically one long hall with a raised end where replicas of the shrine of Imam Husain, called tazias, and the banners carried in the Muharram processions are kept. The hall of this model is left empty. Visitors are usually welcome outside the days of mourning; shoes come off at the door.'] : ['The prayer hall', ruin ? MQ_RUIN_HALL : MQ_HALL],
      imam ? ['The parapet', 'The builders of imambaras, most of them the Shia rulers and nobles of the north and the Deccan, liked wide fronts of many arches under a parapet crowded with small domed kiosks. Tall minarets are not usual, since the hall is a place of assembly and not a mosque.']
        : ruin ? ['The remaining walls', (bo ? BENGAL + ' ' : 'Domes over the prayer hall and a pair of minarets at its corners are the usual outline of a mosque in India. ') + 'When a mosque is no longer in use, the domes and the roof usually fall first and the towers lose their tops; the thick walls and the arches of the front often stand for centuries after.']
        : bo ? ['The domes and turrets', BENGAL + ' The delta has clay and very little stone, so its builders worked in brick, and they often curved the line of the roof like the thatch of a village hut.']
        : ['The minarets', 'The towers are minarets. The call to prayer was once given by voice from their balconies five times a day; today it usually comes from loudspeakers fixed to them. ' + how]])
  };
  if (imam) r.label = 'imambara (Shia assembly hall)'; else if (ruin) { r.label = 'ruined mosque'; r.people = 3; } return r;
}
// the roof of the Kerala coast: a gable along x whose ends are hipped below, so that only a small timber gable shows under the ridge
function gablet(B, x, y, z, w, d, rise, c, gc, ov = 1) {
  gable(B, x, y, z, w, d, rise, c, false, gc, ov); const sl = rise / (d / 2), b = d / 2 + ov, un = dk(c, .4);
  for (const s of [-1, 1]) { const xe = x + s * (w / 2 + ov), xg = x + s * (w / 2 + .05), q = [[xe, y - ov * sl, z + b], [xe, y - ov * sl, z - b], [xg, y + rise * .5, z - d / 4], [xg, y + rise * .5, z + d / 4]], P = s > 0 ? q : [q[1], q[0], q[3], q[2]]; B.poly(P, c); B.poly(P.slice().reverse().map(e => [e[0], e[1] - .1, e[2]]), un); }
  return B;
}
// the old mosque of Kerala and the coast south of Goa: laterite and timber under tiled roofs that step in floor by floor, a verandah, a
// tank at the side; no dome and no minaret
function mosqueKerala(k, p, g, sz) {
  const st = g.style, set = g.set, stn = p.st || '', Q = sceneKit(k, g), { W, S } = Q, sd = g.chance(.5) ? 1 : -1, jama = g.has('jama', 'jami', 'jamia', 'juma', 'jumma'), LAT = '#a8674a', RC = g.snow ? mix('#8a4a35', SNOW, .8) : '#8a4a35', TW = '#5a3b26', TL = '#7c5538';
  const fl = sz > .45 ? 3 : 2, w = 12 + 7 * sz, d = 9.5 + 5.5 * sz, h1 = 3.4, h2 = 2.7, h3 = 2.3, y0 = .6, vd = 2.3, w2 = w - 1.2, d2 = d - 1.2, w3 = w2 - 3, d3 = d2 - 3, wt = fl === 3 ? w3 : w2, dt = fl === 3 ? d3 : d2, yt = y0 + h1 + h2 + (fl === 3 ? h3 : 0), rise = dt * .42, top = yt + rise;
  // the gate stands far enough out for the whole front to be seen from inside it; the visitor starts well before the gate
  const R = Math.round(58 + 10 * sz), dG = clamp(top * .95, 8.5, 12.5), dS = dG + 11.5, zb = -(d + vd + dS) / 2 - 2, zc = zb + d / 2, fz = zb + d, zv = fz + vd, zS = zv + dS, zgate = zv + dG, pw = w + 2 * vd, pdz = d + vd, yw = pw / 2 + 14;
  g.path([[0, R - 5], [0, zgate + .4]], 3).pave(0, (zv + 1.2 + zgate) / 2, w + 5, zgate - zv - .9); Q.yard(0, (zb - 8 + zgate) / 2, 2 * yw, zgate - zb + 8, 1.1, LAT, 4.4, { cap: dk(LAT, .15) });
  for (const s of [-1, 1]) { W.box(s * 2.65, 0, zgate, .9, 2.2, .9, LAT); hip(S, s * 2.65, 2.2, zgate, .9, .9, .55, RC, .22); k.block(s * 2.65, zgate, .9, .9, 0, 3); }
  // the plinth with a verandah on three sides, the whitewashed ground floor
  W.box(0, 0, zc + vd / 2, pw, y0, pdz, LAT); k.floor(0, zc + vd / 2, pw, pdz, y0); Q.steps(0, zv + 1, 3.2, 0, y0, 'S', LAT, 1); S.box(0, y0, zc, w, h1 + .6, d, WHITE); k.block(0, zc, w, d, 0, 60);
  const F = face(S, 0, fz, 0), nd = w > 15 ? 5 : 3; for (let i = 0; i < nd; i++) { const u = (i - (nd - 1) / 2) * w / nd; if (i % 2 === (nd === 3 ? 1 : 0)) F.panel(u, y0, 1.8, 2.62, 'f', TL, .04).panel(u, y0, 1.45, 2.45, 'f', TW, .08).rect(u, y0, .05, 2.45, dk(TW, .3), .1); else F.win(u, y0 + 1, 1.1, 1.3, 'f', DARK, TL, { bars: 1 }); }
  for (const [ry, ox, oz, len] of [[PI / 2, w / 2, zc, d], [-PI / 2, -w / 2, zc, d], [PI, 0, zc - d / 2, w]]) { const Fs = face(S, ox, oz, ry), m = Math.max(2, Math.round(len / 3.6)); for (let i = 0; i < m; i++) Fs.win((i + .5 - m / 2) * len / m, y0 + 1, 1.05, 1.3, 'f', DARK, TL, { bars: 1 }); }
  const post = (x, z) => S.box(x, y0, z, .2, 2.9, .2, TW).box(x, y0 + 2.9, z, .5, .14, .5, TW), nb = 2 * Math.round(pw / 5.2) + 1, ns = Math.round(d / 2.8);
  for (let i = 0; i <= nb; i++) post(-pw / 2 + .25 + i * (pw - .5) / nb, zv - .25); for (const s of [-1, 1]) for (let i = 1; i <= ns; i++) post(s * (pw / 2 - .25), zv - .25 - i * (pdz - .5) / ns);
  // the roofs: one round every floor, the timber floors with slatted screens, a ridge with small gables on top
  const out = (w - w2) / 2 + vd + .7; skirt(S, 0, y0 + h1 + .9, zc, w2, d2, out, out * .45, RC, 'SNEW');
  const slats = (wd, dd, yb, hg) => { S.box(0, yb, zc, wd, hg, dd, TW); for (const [ry, ox, oz, len] of [[0, 0, zc + dd / 2, wd], [PI, 0, zc - dd / 2, wd], [PI / 2, wd / 2, zc, dd], [-PI / 2, -wd / 2, zc, dd]]) { const Fs = face(S, ox, oz, ry), m = Math.floor((len - .8) / .36); Fs.rect(0, yb + hg * .4, len - .7, hg * .42, '#2a1f18', .04).rect(0, yb + hg * .36, len - .5, .1, TL, .08).rect(0, yb + hg * .82, len - .5, .1, TL, .08); for (let i = 0; i <= m; i++) Fs.rect(-(len - .8) / 2 + i * (len - .8) / m, yb + hg * .4, .09, hg * .42, TL, .07); } };
  slats(w2, d2, y0 + h1, h2); if (fl === 3) { const o2 = (w2 - w3) / 2 + .9; skirt(S, 0, y0 + h1 + h2 + .75, zc, w3, d3, o2, o2 * .45, RC, 'SNEW'); slats(w3, d3, y0 + h1 + h2, h3); }
  gablet(S, 0, yt, zc, wt, dt, rise, RC, TW, 1.1); S.box(0, yt + rise - .04, zc, wt + 2.2, .16, .24, dk(RC, .3));
  // the tank for washing, a well, lamps, pots
  // the tank for washing: laterite kerbs, a flight of steps down to the water on the side of the mosque
  const tx = sd * (pw / 2 + 7.5), tz = zc + 1; g.pond(tx, tz, 8, 10, { kerb: LAT });
  [.17, .34, .2, .07, -.02].forEach((v, i) => W.box(tx - sd * (4.75 - i * .5), -.25, tz, .5, v + .25, 5.6, i % 2 ? lt(LAT, .08) : dk(LAT, .06))); Q.well(-sd * (pw / 2 + 6), zc + 2, LAT).lamp(-3.6, zv + 2.4, 3.8).lamp(3.6, zv + 2.4, 3.8).bench(-sd * (w / 2 + 1), zv + 5, 0);
  for (const s of [-1, 1]) { Q.pot(s * 2.1, zv + 1.3, 0, 1.1); g.plant('palm', s * (pw / 2 + 3.5), zv + 5.5, 1.1).plant('palm', s * (yw - 3), zgate - 4, 1); }
  g.trees(Math.round(16 + 8 * sz), 22, R + 24).scatter('bush', 8, 16, R - 4).birds(5, { y: top + 5, z: zc }); Q.done();
  return {
    R, ground: set.ground, label: stn === 'Lakshadweep' ? 'tiled mosque of the coast and islands' : stn === 'Kerala' ? 'mosque in the old style of Kerala' : 'tiled mosque in the old style of the west coast',
    ...g.stops([view(g, sd * 2.2, zgate + 6.6, 0, zv, top, { dt: dG + 6.6 + vd + d / 2, lo: 3 }), g.at(-sd * (w / 2 + 6.5), zv + 6.5, 0, zc, top * .5), g.at(sd * (pw / 2 + 2.2), zc + 8.4, tx, tz, .4), g.at(-sd * (pw / 2 + 9), zb - 4.5, 0, zc, top * .62)], view(g, 0, zS, 0, zv, top, { dt: dS + vd + d / 2, m: 5, lo: 3 })),
    see: g.tell(['The gate', ['The front', 'The old mosques of Kerala, of the coast near it and of the islands off it usually look nothing like those of the north: no dome and no minaret, but a house of laterite and timber under steep tiled roofs, built by the carpenters who built the temples and houses of the same coast. Islam is said to have come here by sea with Arab traders, and its mosques took up the building ways of the land.' + (jama ? MQ_JAMA : '')],
      ['The tank', 'A mosque needs water for washing before prayer. On this coast it is often a tank cut into the laterite, with steps down to the water, in place of the fountain of a northern courtyard. Shoes are left at the steps of the verandah, visitors are expected to dress modestly, and the prayer hall of many mosques is kept for worshippers.'],
      ['The roofs', 'Each floor steps in under its own tiled roof, and small gables under the ridge let the air through. The upper floors are usually of timber, with slatted screens in place of windows; they typically serve as classrooms and give more room for worshippers at the Friday noon prayer. The prayer hall inside is typically a plain room with a niche in the wall that faces Mecca.']])
  };
}
// the timber hall of Kashmir: square, on a stone plinth, and above all a roof: two or three steep pyramid tiers with wide eaves, an open
// square pavilion on top and a slender spire. o.tiers: 2 or 3; o.wall: the colour of the walls. timberTop gives the height of the tip.
const timberTop = (w, h, y0, sz, tiers) => { const q = tiers === 3 ? .62 : .5, ps = Math.max(2.1, w * .2); let ww = w, yb = y0 + h, rise = w * .36; for (let i = 1; i < tiers; i++) { yb += rise * (1 - q) + 1.23 + .5 * sz; ww *= q; rise = ww * .36; } return yb + rise * (1 - ps / ww) + 2.3 + .4 * sz + ps * .3 + 5 + 4 * sz + 1.35; };
function timberHall(Q, x, zc, w, h, y0, sz, RC, o = {}) {
  const { W, S, Au, k, g } = Q, BR = o.wall || '#9a5b44', TW = '#5a4030', TL = '#8f6f4c', DK = '#2c211a', ST = o.stone || g.style.stone, fz = zc + w / 2, tiers = o.tiers || 2, q = tiers === 3 ? .62 : .5;
  W.box(x, 0, zc + 1.2, w + 2.4, y0, w + 4.8, ST); k.floor(x, zc + 1.2, w + 2.4, w + 4.8, y0); k.block(x, zc + 1.2, w + 2.4, w + 4.8, 0, y0); Q.steps(x, fz + 3.6 + y0 * 1.6, 3.4, 0, y0, 'S', ST, y0 * 1.6);
  // the walls: brick or plaster laced with timber, rectangular windows filled with lattice in timber frames
  W.box(x, y0, zc, w, h, w, BR); k.block(x, zc, w, w, 0, 60); for (const v of [0, h * .5, h - .2]) S.box(x, y0 + v, zc, w + .14, .2, w + .14, TW); for (const a of [-1, 1]) for (const b of [-1, 1]) S.box(x + a * w / 2, y0, zc + b * w / 2, .32, h, .32, TW);
  const m = 2 * Math.round((w / 3.2 - 1) / 2) + 1, lat = (F, u, v, lw, lh) => { F.rect(u, v - .14, lw + .36, lh + .3, TW, .04).rect(u, v, lw, lh, DK, .07); for (let i = 1; i < 4; i++) F.rect(u - lw / 2 + i * lw / 4, v, .05, lh, TL, .09); for (let j = 1; j < 4; j++) F.rect(u, v + j * lh / 4 - .025, lw, .05, TL, .09); F.box(u, v - .24, lw + .5, .1, .18, TW); };
  for (let d = 0; d < 4; d++) {
    const F = face(S, x + Math.sin(d * PI / 2) * w / 2, zc + Math.cos(d * PI / 2) * w / 2, d * PI / 2);
    for (let i = 0; i < m; i++) { const u = (i + .5 - m / 2) * w / m; if (!d && i === (m - 1) / 2) F.rect(u, y0, 2.1, 2.95, TL, .05).rect(u, y0, 1.6, 2.7, '#4a3526', .09).rect(u, y0, .05, 2.7, '#2f2219', .11); else { lat(F, u, y0 + h * .22, 1.25, h * .3); if (h > 5.4) lat(F, u, y0 + h * .68, 1.25, h * .16); } }
  }
  // the porch: timber posts with brackets under a lean-to roof
  for (const u of [-2.15, -.85, .85, 2.15]) { S.box(x + u, y0, fz + 2.35, .2, 2.75, .2, TW).box(x + u, y0 + 2.6, fz + 2.35, .52, .14, .34, TL); k.block(x + u, fz + 2.35, .3, .3, 0, 4); }
  S.box(x, y0 + 2.75, fz + 2.35, 4.9, .16, .22, TW); skirt(S, x, y0 + 3.6, fz, 4.9, 0, 2.75, .78, RC, 'S');
  // the roof: each tier a steep pyramid with wide eaves over a short timber storey with slatted openings
  const yA = y0 + h, ov = 1.5; let ww = w, yb = yA, rise = w * .36; hip(S, x, yb, zc, ww, ww, rise, RC, ov);
  for (const a of [-1, 1]) for (const b of [-1, 1]) S.lathe(x + a * (w / 2 + ov - .15), yA - ov * rise / (w / 2) - .55, zc + b * (w / 2 + ov - .15), [[.02, 0], [.13, .16], [.1, .42], [.03, .52]], TL, 6);
  for (let i = 1; i < tiers; i++) {
    const wn = ww * q, dh = 1.2 + .5 * sz, yD = yb + rise * (1 - q) - .12, nb = Math.max(4, Math.round(wn / .7)); S.box(x, yD, zc, wn, dh + .15, wn, TW);
    for (let d = 0; d < 4; d++) { const F = face(S, x + Math.sin(d * PI / 2) * wn / 2, zc + Math.cos(d * PI / 2) * wn / 2, d * PI / 2); F.rect(0, yD + .38, wn - .7, dh - .5, DK, .04); for (let j = 1; j < nb; j++) F.rect(-(wn - .7) / 2 + j * (wn - .7) / nb, yD + .38, .07, dh - .5, TL, .06); }
    ww = wn; yb = yD + dh + .15; rise = ww * .36; hip(S, x, yb, zc, ww, ww, rise, RC, ov * .72);
  }
  // the open pavilion from which the call to prayer was given, and the spire
  const ps = Math.max(2.1, w * .2), yP = yb + rise * (1 - ps / ww) - .1, phh = 2.2 + .4 * sz, yR = yP + .2 + phh, sh = 5 + 4 * sz, ys = yR + ps * .3; S.box(x, yP, zc, ps + .3, .2, ps + .3, TW);
  for (const [a, b] of [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]) S.box(x + a * (ps / 2 - .1), yP + .2, zc + b * (ps / 2 - .1), a && b ? .16 : .1, phh, a && b ? .16 : .1, TW);
  for (const [a, b, lw, ld] of [[0, 1, ps, .07], [0, -1, ps, .07], [1, 0, .07, ps], [-1, 0, .07, ps]]) S.box(x + a * (ps / 2 - .1), yP + .2, zc + b * (ps / 2 - .1), lw, .75, ld, TL);
  hip(S, x, yR, zc, ps, ps, ps * .42, RC, .75); S.post(x, ys, zc, ps * .24, sh, RC, .03, 4, PI / 4); Au.lathe(x, ys + sh - .15, zc, [[.06, 0], [.34, .12], [.07, .5], [.22, .66], [.04, .95], [.001, 1.5]], GOLD, 8);
  return ys + sh + 1.35;
}
const KASHMIR_ROOF = 'In place of a dome the roof climbs in tiers to an open pavilion, from which the call to prayer was once given, and ends in a slender spire. Mosques and the shrines of saints share this outline in the valley. The roofs were once often covered with birch bark and earth, on which flowers grew in spring; today most are of sheet metal.';
function mosqueKashmir(k, p, g, sz, shrine) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S } = Q, sd = g.chance(.5) ? 1 : -1, pk = g.ri(0, 2), jama = g.has('jama', 'jami', 'jamia', 'juma', 'jumma'), RC0 = ['#5d7f6b', '#6a6f72', '#8a4a3c'][pk], RC = g.snow ? mix(RC0, SNOW, .85) : RC0, ST = st.stone;
  // rows differ in the number of tiers, the colour of the walls and their size
  const wk = g.ri(0, 3), tiers = sz > .55 || g.chance(.35) ? 3 : 2, WALL = ['#9a5b44', '#b48d64', '#e4dccb', '#8a5a44'][wk], w = 10.5 + 7 * sz + (tiers === 3 ? 1 : 0), h = 4.6 + 2.2 * sz, y0 = .9, R = Math.round(58 + 12 * sz);
  const tp = timberTop(w, h, y0, sz, tiers), dG = clamp(tp, 16, 30) - 6.5, dS = dG + (shrine ? 11.5 : 6.5), zb = -(w + dS) / 2 - 2, zc = zb + w / 2, fz = zb + w, zS = fz + dS, zgate = fz + dG, D4 = 1.15 * (tp - 1.6), yw = Math.max(w / 2 + 15, .66 * D4 + 3.5);
  g.lawn(0, (zb - 9 + zgate) / 2, 2 * yw - 1, zgate - zb + 8, mix(set.grass, '#5f9a3c', set.dry || set.high ? 0 : .3)).path([[0, R - 5], [0, fz + 3.6 + y0 * 1.6]], 3, mix(st.pave, '#b3a58c', .4)); Q.yard(0, (zb - 9 + zgate) / 2, 2 * yw, zgate - zb + 9, 1.1, ST, 4.4);
  for (const s of [-1, 1]) { W.box(s * 2.65, 0, zgate, .9, 2.3, .9, ST); hip(S, s * 2.65, 2.3, zgate, .9, .9, .6, RC, .25); k.block(s * 2.65, zgate, .9, .9, 0, 3); }
  const top = timberHall(Q, 0, zc, w, h, y0, sz, RC, { tiers, wall: WALL }), tx = sd * (w / 2 + 7.5), yA = y0 + h;
  // a shrine: graves of followers beside the hall, and the stalls of flowers and cloth outside the gate, along the path
  if (shrine) { for (let i = 0; i < 4; i++) slab(Q, tx - 1.3 + (i % 2) * 2.6, fz + 2.6 + Math.floor(i / 2) * 3.4, mix(ST, '#d9d2c2', .4)); for (const s of [-1, 1]) Q.stall(s * 5.3, zgate + 3.5, -s, AWNING[(pk + (s > 0 ? 1 : 0)) % 4], s > 0 ? FLOWERS : CLOTHS, s < 0); }
  else { Q.basin(tx, fz + 4.5, 4.4, 3.2, 0, ST); house(Q, sd * (w / 2 + 8.5), zc - 1, 5.5, 7, 3, '#a8715a', { roof: 'hip', rc: RC, door: 'S', fr: '#8f6f4c', shut: '#5a4030' }); }
  Q.treeSeat(-sd * (w / 2 + 9), zc - 2, ST, 2.6, 1.4).lamp(-3.5, fz + 5.2, 3.6).lamp(3.5, fz + 5.2, 3.6).bench(-sd * 3.4, fz + 11.5, sd * PI / 2); g.bed(-sd * 3.6, fz + 15, 1.4, 4, 8).bed(sd * 3.6, fz + 12, 1.4, 4, 8);
  const x4 = -sd * .66 * D4, z4 = zc + .75 * D4, x2 = sd * (w / 2 + 12.5), z2 = fz + 10, z3 = fz + 1.6 * yA + 2, wS = wedge(0, zS, 0, zc, 30, dS + w), ok = (x, z) => wS(x, z) && !(Math.abs(x) < yw && z > zb - 9 && z < zgate + 1);
  g.trees(Math.round(16 + 8 * sz), 24, R + 24, { ok }).scatter('bush', 8, 18, R - 4, { ok }).birds(5, { y: top + 5, z: zc }); Q.done();
  return {
    R, ground: set.ground, label: shrine ? 'Sufi shrine in the timber style of Kashmir' : 'mosque in the timber style of Kashmir',
    ...g.stops([view(g, sd * 2.6, zgate - 3.2, 0, fz, top, { dt: zgate - 3.2 - zc, lo: 3 }), view(g, x2, z2, sd * 1.5, zc + 1, top, { dt: Math.hypot(x2, z2 - zc), lo: 3 }), view(g, sd * 1.2, z3, 0, fz, yA + w * .3, { lo: 3, hi: 10 }), view(g, x4, z4, 0, zc, top, { lo: 4 })], view(g, 0, zS, 0, fz, top, { dt: zS - zc, m: 4, lo: 3 })),
    see: shrine ? g.tell(['The garden', ['The shrine', DG_WHAT.replace('A dargah is', 'A dargah, in Kashmir often called a ziarat, is') + 'The grave lies inside the hall and is not shown in this model.'], ['The hall', 'In Kashmir the shrines of saints are built like the old mosques of the valley, of timber and brick: a square hall on a stone plinth, with latticed windows and a porch over the door. ' + DG_THREAD + ' ' + DG_URS], ['The roof and the spire', KASHMIR_ROOF]])
      : g.tell(['The garden', ['The tank', 'Before prayer people wash hands, face and feet, so every mosque keeps water close to its door: here a small tank, and in the cold of the hills there is often a room with warm water as well. Shoes come off at the steps, and visitors are expected to dress modestly.' + (jama ? MQ_JAMA : '')],
      ['The hall', 'In Kashmir, mosques were traditionally built of timber and brick: a square hall on a stone plinth, with latticed windows and a porch over the door. Inside, such a hall is typically one room with tall wooden pillars, carpets in rows and a niche in the wall that faces Mecca. A mosque shows no pictures of people.'], ['The roof and the spire', KASHMIR_ROOF]])
  };
}
// an open ground for the prayers of the two Eid festivals: a long wall with a niche and a pulpit, and nothing else
function idgah(k, p, g, sz) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S, Au } = Q, sd = g.chance(.5) ? 1 : -1, c1 = g.chance(.5), pk = g.ri(0, 3), old = sz > .45 || c1, mar = st.key === 'maru';
  const PAINT = ['#2f7d5a', '#2a7f86', '#3d8a4f', '#3a6f9a'][pk], C = old ? (mar ? st.stone : '#a5503a') : WHITE, M = old ? W : S, TR = old ? '#efe6d2' : PAINT, DC = old ? '#f4f1e8' : PAINT, NICHE = dk(C, .14), BASE = dk(mix(st.stone, '#8d867b', .5), .06), dO = { h: 1, on: .12, pt: .1, fin: GOLD };
  const gw = 34 + 20 * sz, gd = 26 + 14 * sz, h = 3.6 + 1.6 * sz, ph = h + 2.6 + sz, pwd = 6 + 2 * sz, R = Math.round(60 + 20 * sz), zw = -gd / 2 - 3, zg = zw + gd, top = ph + 3, dS = clamp(top * 2, 16, gd - 4.5), zS = zw + dS, nh = ph * .62;
  g.lawn(0, zw + gd / 2, gw - .6, gd, mix(set.ground, set.grass, .35)).path([[0, R - 5], [0, zw + 5.2]], 3.2); W.box(0, 0, zw + 2.4, gw - 2, .3, 4.8, BASE); k.floor(0, zw + 2.4, gw - 2, 4.8, .3);
  // the wall: blind arches, a taller middle with the niche, turrets at the ends
  M.box(0, 0, zw - .4, gw, h, .8, C); k.block(0, zw - .4, gw, .8, 0, 60); const F = face(S, 0, zw, 0), nb = Math.round(gw / 3.6);
  for (let i = 0; i < nb; i++) { const u = (i + .5 - nb / 2) * gw / nb; if (Math.abs(u) > pwd / 2 + 1.2) F.panel(u, .62, 2.3, h * .66 + .26, 'p', TR, .04).panel(u, .75, 2, h * .66, 'p', NICHE, .07); }
  for (const s of [-1, 1]) { crest(S, s * (pwd / 2 + .3), zw - .4, s * (gw / 2 - 1), zw - .4, h, TR); const x = s * gw / 2; M.post(x, 0, zw - .4, 1.1, h + 1.5, C, .95, 8, PI / 8); kiosk(S, x, h + 1.5, zw - .4, 1.8, C, DC, 8, { fin: GOLD, au: Au, on: .1, pt: .1 }); k.block(x, zw - .4, 2.2, 2.2, 0, 60); M.post(s * pwd / 2, 0, zw + .5, .5, ph + 1.3, C, .42, 8, PI / 8); dome(S, s * pwd / 2, ph + 1.3, zw + .5, .52, DC, { ...dO, au: Au, f: .5 }); }
  pierce(M, 0, 0, zw + .5, 0, pwd, ph, 1.8, C, [[0, .3, 2.6, nh, 'p']]); M.box(0, 0, zw - .5, 3.2, nh + .6, .2, dk(C, .28)); pierce(S, 0, 0, zw + 1.46, 0, 4, nh + 1.3, .1, TR, [[0, .3, 2.6, nh, 'p']]); crest(S, -pwd / 2 + .7, zw + .5, pwd / 2 - .7, zw + .5, ph, TR); k.block(0, zw + .5, pwd, 1.8, 0, 60);
  drumDome(Q, 0, ph, zw + .5, 1.1 + .5 * sz, C, DC, dO);
  for (let i = 0; i < 5; i++) W.box(3.6, .3, zw + 3.2 - i * .42, 1, .26 * (i + 1), .42, lt(BASE, .2)); k.block(3.6, zw + 2.4, 1, 2.2, 0, 2);
  // a low wall round the ground, gate posts, water for washing, shade trees along the sides
  const X = gw / 2; Q.wall(-X, zw, -X, zg, 1.1, C, .5, M, TR).wall(X, zw, X, zg, 1.1, C, .5, M, TR).wall(-X, zg, -2.6, zg, 1.1, C, .5, M, TR).wall(2.6, zg, X, zg, 1.1, C, .5, M, TR);
  for (const s of [-1, 1]) { M.box(s * 2.9, 0, zg, .9, 2.6, .9, C); S.box(s * 2.9, 2.6, zg, 1.1, .16, 1.1, TR); dome(S, s * 2.9, 2.76, zg, .46, DC, { ...dO, au: Au, f: .5 }); k.block(s * 2.9, zg, .9, .9, 0, 4); Q.lamp(s * (pwd / 2 + 3.2), zw + 5.6, 3.8); for (let z = zg - 5; z > zw + 9; z -= 9) g.plant(set.trees.find(e => e === 'tree' || e === 'dry') || set.trees[0] || 'tree', s * (X - 3.2), z, 1.1); }
  Q.basin(sd * (X - 6), zg - 5.5, 4.4, 3.2, 0, mix(st.pave, '#ffffff', .25)); g.trees(Math.round(16 + 8 * sz), Math.max(gw, gd) / 2 + 8, R + 24).birds(5, { y: top + 6, z: zw }); Q.done();
  return {
    R, ground: set.ground, label: 'idgah (open-air prayer ground)',
    ...g.stops([g.at(sd * 3, zg + 11.5, 0, zw, 3.4), g.at(-sd * (X - 6), zg - 6, sd * 3, zw, h * .6), g.at(-1.2, zw + 8.6, 1, zw, 2.3), g.at(sd * (X - 3.5), zw + 6.6, -sd * gw * .1, zw, h * .55)], g.at(0, zS, 0, zw, top * .36)),
    see: g.tell(['The gate', ['The ground', 'An idgah is an open ground kept for the prayers of the two Eid festivals, when the gathering is too large for any mosque. On other days it is usually kept as open ground for the community.'],
      ['The niche and the pulpit', 'The heart of an idgah is a wall that shows the direction of Mecca. The niche in its middle is the mihrab, which the rows of worshippers face; beside it steps lead up to the pulpit from which the Eid sermon is given. This wall is left plain, where a real one may carry verses in fine lettering.'],
      ['The long wall', 'The wall is typically a single free-standing screen of brick or stone with a taller middle, small domes and a turret at each end. On the morning of Eid the rows of worshippers fill the ground and often continue along the roads around it.']])
  };
}
function mosque(k, p, g) {
  const nm = clean(g.row.name), sz = clamp(g.size + (g.has('jama', 'jami', 'jamia', 'juma', 'jumma') ? .3 : 0), 0, 1), key = g.style.key, stn = p.st || '', kash = stn === 'Jammu & Kashmir' || stn === 'Ladakh', stone = g.has('pathar', 'stone', 'mughal');
  if (words('idgah|eidgah|idgaah').test(nm) && !words('masjid|mosque').test(nm)) return idgah(k, p, g, g.size);
  if (words('imambara|imambada|imambargah').test(nm)) return mosqueCourt(k, p, g, sz, true);
  // the tiled mosque belongs to Kerala, the coast north of it and Lakshadweep; the timber hall under a spire to Kashmir and Ladakh alone
  if (stn !== 'Andaman & Nicobar' && (key === 'kerala' || (stn === 'Karnataka' && p.lon < 75.15 && p.lat < 15))) return mosqueKerala(k, p, g, sz);
  if (kash && !stone) return mosqueKashmir(k, p, g, sz);
  return mosqueCourt(k, p, g, sz, false, { stone: kash && stone });
}

// ---- gurdwara ----
// the three-cornered flag of a gurdwara, plain, waving like the flags of the kit (which are rectangles)
function pennant(k, x, y, z, len, hgt, c) {
  const G = new T.PlaneGeometry(len, hgt, 8, 1).translate(len / 2, 0, 0), P = G.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) * (1 - P.getX(i) / len * .96));
  const b = P.array.slice(), m = new T.Mesh(G, new T.MeshStandardMaterial({ color: c, side: T.DoubleSide, roughness: 1 })); m.position.set(x + k.ox, y, z + k.oz); k.extra.push(m);
  k.anim.push(t => { for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin(b[i * 3] / len * 5 - t * 5) * len * .09 * b[i * 3] / len); P.needsUpdate = true; });
}
// the dining hall of a gurdwara: one long plain room, open along its front and at one end, so that from that end the mats laid in rows for
// the meal, the plates set out on them and the hearth at the far end (e = 1: the end towards +x) can be seen. Nobody walks inside: the meal
// is not acted out.
function langarHall(Q, x, z, l, w, e, C, TRIM) {
  const { S, W, Au, Gl, k, g } = Q, y0 = .3, h = 3.4, zf = z + w / 2 - .2, n = Math.max(3, Math.round(l / 3.3)), bay = l / n, STEEL = '#b9bec2', hx = x + e * (l / 2 - 1.2), hd = w - 2.8, SH = '#7d8a8f';
  S.box(x, 0, z, l + 1, y0, w + 1.6, dk(C, .12)).box(x, y0, z, l - .3, .03, w - .3, '#cfc6b2').box(x, y0, z - w / 2 + .15, l, h, .3, C);
  { S.box(x + e * (l / 2 - .15), y0, z, .3, h, w, C); const F = face(S, x + e * l / 2, z, e * PI / 2); for (const u of [-1, 1]) F.win(u * w * .24, y0 + 1.15, 1.05, 1.35, 'f', GLASS, TRIM, { shut: SH }); const xo = x - e * (l / 2 - .2); S.box(xo, y0 + h - .5, z, .34, .5, w - .3, C).box(xo, y0, z - w / 2 + .2, .38, h - .5, .38, C).box(xo, y0, z - w / 2 + .2, .5, .28, .5, TRIM); }
  { const F = face(S, x, z - w / 2, PI), m = Math.max(2, Math.round(l / 4)); for (let i = 0; i < m; i++) F.win((i + .5 - m / 2) * l / m, y0 + 1.15, 1.05, 1.35, 'f', GLASS, TRIM, { shut: SH }); }
  S.box(x, y0 + h, z, l + 1.1, .2, w + 1.5, lt(C, .04)).box(x, y0 + h + .2, z, l + .5, .4, w + .7, C).box(x, y0 + h + .6, z, l + .7, .08, w + .9, TRIM).box(x, y0 + h - .5, zf, l - .3, .5, .34, C);
  for (let i = 0; i <= n; i++) { const px = clamp(x - l / 2 + i * bay, x - l / 2 + .2, x + l / 2 - .2); S.box(px, y0, zf, .38, h - .5, .38, C).box(px, y0, zf, .5, .28, .5, TRIM).box(px, y0 + h - .64, zf, .52, .14, .52, TRIM); }
  for (const u of [-1, 0, 1]) { const mz = z - .3 + u * (w / 2 - 1.5); S.box(x - e * 1.4, y0 + .03, mz, l - 5.6, .03, .9, u ? '#c7a25a' : '#9c3d2e').box(x - e * 1.4, y0 + .03, mz, l - 5.6, .035, .12, u ? '#8f6f3a' : '#e3c27a'); if (u) for (let q = x - e * 1.4 - (l - 5.6) / 2 + .7; q < x - e * 1.4 + (l - 5.6) / 2 - .4; q += 1.3) Au.post(q, y0 + .06, mz - u * .62, .17, .025, STEEL, .17, 10); }
  W.box(hx, y0, z - .3, 1.1, .5, hd, '#8a5a44');
  for (const u of [-1, 1]) { const pz = z - .3 + u * hd * .25; S.box(hx - e * .56, y0 + .1, pz, .03, .26, .46, '#1c1512'); Gl.box(hx - e * .58, y0 + .12, pz, .02, .09, .3, '#ff9a3c'); Au.lathe(hx, y0 + .5, pz, [[.36, 0], [.52, .22], [.5, .48], [.42, .56], null, [.46, .56], [.46, .61], [.08, .66], [.08, .72], [.001, .74]], STEEL, 10); }
  const tx = x - e * (l / 2 - 1.3), tz = z + w / 2 - 1.7; S.box(tx, y0, tz, .7, .7, 1.3, '#7a5a3c'); for (const u of [-.35, .22]) Au.post(tx, y0 + .7, tz + u, .2, u > 0 ? .34 : .22, STEEL, .2, 10);
  k.block(x, z, l, w, 0, 5); g.keep(x, z, Math.hypot(w, l) / 2 + 1);
}
// A gurdwara: the white hall under its ribbed dome, the tall flagstaff beside it, the dining hall to one side, a pool where the name speaks of
// one. Rows differ by seed and size: an arcade in front only or round three sides, or a turret at each corner; two floors or, in some rows of
// middle size, one floor under a broader dome; the dome low or on a drum; a window bay or a kiosk over the door; the colour of the trim and of
// the flag; lawns, or sand and paving where the land is dry.
function gurdwara(k, p, g) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { S, Au, Gl } = Q, nm = clean(g.row.name);
  const sd = g.chance(.5) ? 1 : -1, c1 = g.chance(.5), blue = g.chance(.22), pk = g.ri(0, 2), hv0 = g.ri(0, 2), c2 = g.chance(.5), c3 = g.chance(.5), dry = !!set.dry;
  const sz = clamp(g.size + (g.has('takht', 'takhat') ? .15 : 0), 0, 1), big = sz >= .6, mid = sz >= .25, up = mid && (big || !c1 || c2), tower = words('tower|burj').test(nm), hv = tower ? 0 : hv0;
  const water = g.has('sarovar', 'sarowar', 'sar', 'tal', 'tank', 'pool', 'lake') || nm.split(' ').some(e => e.length > 4 && e.endsWith('sar') && e !== 'amritsar');
  const MB = '#f4f1e8', C = big ? MB : WHITE, TRIM = big ? ['#dccb9c', '#e3b85c', '#b9c9d6'][pk] : ['#e39a3c', '#4f7db0', '#d9b24a'][pk], FL = blue ? '#24407c' : '#f08a1e', gilt = sz >= .8, PAVE = mix(st.pave, '#f2ede0', .6), DOOR = '#6a4a2e';
  const y0 = .45, h1 = 4 + 1.4 * sz, h2 = up ? 3 + .9 * sz : 0, vd = 2.3, t = .5, w = tower ? 10 + 3 * sz : 11 + 9 * sz, d = tower ? w : w * (c1 ? 1 : 1.18), w2 = w - 3.4, d2 = d - 3.4, rD = (up ? w2 : w * .62) * .3, dr = c3 && !tower ? rD * .45 : 0;
  const rT = 3 + 1.5 * sz, ns = 5 + Math.round(4 * sz), sh = 3.2, topE = tower ? y0 + ns * sh + rT * 2 : y0 + h1 + .16 + (up ? h2 + .16 : 0) + .5 + dr + rD * 2.5;
  const hN = topE + (big ? 1.5 : .8), D = clamp(1.22 * hN, 17.5, 34), zb = -(d + D) / 2 - 1, zc = zb + d / 2, fz = zb + d, zS = fz + D, zgate = zS - (mid ? 7.5 : 6.5);
  const pw = 13 + 9 * sz, pd = 17 + 11 * sz, px = sd * (w / 2 + 9.5 + pw / 2), pz = zc + 3, lw = 7, ll = 14 + 8 * sz, lx = -sd * (w / 2 + 7.5 + ll / 2), lz = zc - 2;
  const XL = w / 2 + 7.5 + ll + 4.5, XR = water ? w / 2 + 9.5 + pw + 6.5 : w / 2 + 19.5, xC = sd * (XR - XL) / 2, Z0 = zb - (big ? 16 : 7), R = Math.round(clamp(Math.max(58 + 20 * sz, Math.hypot(Math.max(XL, XR) + 2, Math.max(zgate, -Z0) + 2) + 4), 56, 116));
  // the ground: lawns (sand where the land is dry) inside a low white wall, a paved apron round the hall, paved walks from the gate and before the dining hall
  g.lawn(xC, (Z0 + zgate) / 2, XL + XR - .6, zgate - Z0 - .6, dry ? mix(set.ground, '#e6d8b4', .45) : mix(set.grass, '#5f9a3c', set.high ? 0 : .3)).pave(0, zc + .5, w + 12.6, d + 10, PAVE).pave(0, (fz + 5.5 + zgate) / 2, 6, zgate - fz - 5.5, PAVE).pave(lx + sd * .4, lz + lw / 2 + 1.5, ll + 1.8, 3, PAVE).path([[0, R - 5], [0, zgate]], 3.6, PAVE);
  Q.yard(xC, (Z0 + zgate) / 2, XL + XR, zgate - Z0, 1.15, WHITE, 5.2, { off: -xC, M: S, cap: TRIM });
  for (const s of [-1, 1]) { const hp = 2.7 + .4 * sz; S.box(s * 2.95, 0, zgate, .66, hp, .66, C).box(s * 2.95, 0, zgate, .82, .3, .82, TRIM).box(s * 2.95, hp, zgate, .9, .14, .9, TRIM); dome(S, s * 2.95, hp + .14, zgate, .4, MB, { h: 1, on: .14, pt: .12, fin: GOLD, au: Au, f: .45 }); k.block(s * 2.95, zgate, .7, .7, 0, 6); }
  // the plinth
  S.box(0, 0, zc + .5, w + 4.2, y0 / 2, d + 6.2, dk(MB, .08)).box(0, 0, zc + .5, w + 3.2, y0, d + 5.2, MB); k.floor(0, zc + .5, w + 3.2, d + 5.2, y0);
  let top;
  if (tower) {
    // a tower of several floors, each a little narrower than the one below
    for (let i = 0; i < ns; i++) {
      const r = rT * (1 - i * .03), yb = y0 + i * sh, ap = r * Math.cos(PI / 8); S.post(0, yb, zc, r, sh, C, r, 8, PI / 8).post(0, yb + sh - .16, zc, r + .28, .16, TRIM, r + .28, 8, PI / 8);
      for (let q = 0; q < 8; q++) { const a = q * PI / 4, Fs = face(S, Math.sin(a) * ap, zc + Math.cos(a) * ap, a); if (!i && !q) Fs.panel(0, y0, 1.7, 2.75, 'c', TRIM, .03).panel(0, y0, 1.4, 2.55, 'c', DOOR, .06).rect(0, y0, .05, 2, dk(DOOR, .3), .08); else if (i || q % 2 === 0) Fs.win(0, yb + .75, Math.min(1.1, r * .4), sh - 1.5, 'c', GLASS, TRIM, { bars: 1 }); }
    }
    const yT = y0 + ns * sh, rr = rT * (1 - ns * .03) * .84; S.lathe(0, yT - .02, zc, [[rr * 1.03, 0], [rr * 1.22, rr * .2], [rr * 1.02, rr * .3]], MB, 32, { lobes: 16, dep: .06, cap: false });
    top = dome(gilt ? Au : S, 0, yT, zc, rr, gilt ? GOLD : MB, { h: 1.08, on: .16, pt: .14, n: 32, m: 10, lobes: 16, dep: .03, fin: GOLD, au: Au, f: .3 }); k.block(0, zc, 2 * rT, 2 * rT, 0, 60);
  } else {
    // the hall: an arcade in front with the doors behind it, windows round the other sides
    const n = big ? 5 : 3, bay = (w - 1) / n, opens = [], zi = fz - vd, zm = (zb + zi) / 2, len = d - vd, core = hv === 2 ? w - 2 * vd : w;
    for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * bay, m = Math.abs(u) < .01; opens.push([u, 0, bay - (m ? .7 : 1), h1 - (m ? .8 : 1.3), 'c']); }
    pierce(S, 0, y0, fz - t / 2, 0, w, h1, t, C, opens); S.box(0, y0, zm, core, h1, len, C).box(0, y0 + h1 - .12, fz - (vd + t) / 2, w - 2 * t, .12, vd - t, C); k.block(0, zm, w, len, 0, 60);
    for (const s of [-1, 1]) { S.box(s * (w / 2 - t / 2), y0, fz - (vd + t) / 2, t, h1, vd - t, C); k.block(s * (w / 2 - t / 2), fz - vd / 2, t, vd, 0, 60); }
    let e0 = -w / 2; const Fi = face(S, 0, zi, 0);
    for (const [u, , aw, ah] of opens) {
      k.block((e0 + u - aw / 2) / 2, fz - t / 2, u - aw / 2 - e0, t, 0, 60); e0 = u + aw / 2; pierce(S, u, y0, fz + .05, 0, aw + .5, ah + .5, .08, TRIM, [[0, 0, aw, ah, 'c']]);
      // every door is shut: two leaves of panelled wood in an arched frame
      Fi.panel(u, y0, aw * .74, ah * .92, 'c', TRIM, .03).panel(u, y0, aw * .62, ah * .86, 'c', DOOR, .06).rect(u, y0, .05, ah * .7, dk(DOOR, .3), .08); for (const q of [-1, 1]) for (const v of [.3, 1.25]) Fi.rect(u + q * aw * .155, y0 + v, aw * .19, .75, dk(DOOR, .12), .075);
    }
    k.block((e0 + w / 2) / 2, fz - t / 2, w / 2 - e0, t, 0, 60); S.rod([0, y0 + h1 - .12, fz - vd / 2], [0, y0 + h1 - .7, fz - vd / 2], .015, IRON, 4); Gl.lathe(0, y0 + h1 - 1.2, fz - vd / 2, [[.001, 0], [.16, .1], [.2, .3], [.12, .5], [.001, .56]], '#ffd98a', 8);
    // in some rows the arcade runs on along both sides of the hall
    if (hv === 2) { const m = Math.max(2, Math.round(len / 3.3)), so = []; for (let i = 0; i < m; i++) so.push([(i + .5 - m / 2) * len / m, 0, len / m - 1, h1 - 1.3, 'c']);
      for (const s of [-1, 1]) { pierce(S, s * (w / 2 - t / 2), y0, zm, s * PI / 2, len, h1, t, C, so); S.box(s * (w / 2 - vd / 2), y0, zb + t / 2, vd, h1, t, C); for (const [u, , aw, ah] of so) pierce(S, s * (w / 2 + .05), y0, zm + u, s * PI / 2, aw + .5, ah + .5, .08, TRIM, [[0, 0, aw, ah, 'c']]); } }
    for (const [ry, ox, oz, ln] of [[PI / 2, core / 2, zm, len], [-PI / 2, -core / 2, zm, len], [PI, 0, zb, core]]) { const Fs = face(S, ox, oz, ry), m = Math.max(2, Math.round(ln / 3.6)); for (let i = 0; i < m; i++) Fs.win((i + .5 - m / 2) * ln / m, y0 + 1.1, 1.3, h1 - 2.5, 'c', GLASS, TRIM, { bars: 1 }); }
    // the eaves slab, the terrace with its rim and kiosks, the upper floor
    const rim = (ww, dd, y, hh) => { for (const s of [-1, 1]) S.box(0, y, zc + s * (dd / 2 - .12), ww, hh, .24, C).box(s * (ww / 2 - .12), y, zc, .24, hh, dd - .48, C).box(0, y + hh, zc + s * (dd / 2 - .12), ww + .12, .09, .36, TRIM).box(s * (ww / 2 - .12), y + hh, zc, .36, .09, dd + .12, TRIM); };
    const y1 = y0 + h1 + .16, ks = 1.5 + .7 * sz, kO = { fin: GOLD, au: Au, on: .12, pt: .1 }; let yr = y1; S.box(0, y0 + h1, zc, w + 1.7, .16, d + 1.7, lt(C, .04)); rim(w, d, y1, .75);
    if (hv === 1) for (const a of [-1, 1]) for (const b of [-1, 1]) {
      // or a turret stands at each corner and carries its kiosk above the roof
      const x = a * w / 2, z = b > 0 ? fz - .1 : zb + .1, rt = .85 + .35 * sz, ht = h1 + 2.1; S.post(x, y0, z, rt, ht, C, rt * .95, 8, PI / 8); for (const v of [0, h1 - .05, ht - .14]) S.post(x, y0 + v, z, rt + .1, v ? .14 : .3, TRIM, rt + .1, 8, PI / 8); kiosk(S, x, y0 + ht, z, rt * 1.75, C, MB, 8, kO); k.block(x, z, 2 * rt, 2 * rt, 0, 60);
    } else for (const a of [-1, 1]) for (const b of [-1, 1]) kiosk(S, a * (w / 2 - ks * .62), y1, zc + b * (d / 2 - ks * .62), ks, C, MB, 4, kO);
    if (!up && !c2) kiosk(S, 0, y1, fz - ks * .72, ks * 1.15, C, MB, 4, kO);
    if (up) {
      S.box(0, y1, zc, w2, h2, d2, C).box(0, y1 + h2, zc, w2 + 1.2, .16, d2 + 1.2, lt(C, .04)); yr = y1 + h2 + .16; rim(w2, d2, yr, .6);
      for (const [ry, ox, oz, ln] of [[0, 0, zc + d2 / 2, w2], [PI, 0, zc - d2 / 2, w2], [PI / 2, w2 / 2, zc, d2], [-PI / 2, -w2 / 2, zc, d2]]) { const Fs = face(S, ox, oz, ry), m = 2 * Math.round((ln / 3 - 1) / 2) + 1; for (let i = 0; i < m; i++) { const u = (i + .5 - m / 2) * ln / m; if (ry || !c2 || Math.abs(u) > .1) Fs.win(u, y1 + .7, 1.15, h2 - 1.5, 'c', GLASS, TRIM, { bars: 1 }); } }
      // a window bay over the door, or small kiosks on the corners of the upper roof
      const zj = zc + d2 / 2; if (c2) { S.box(0, y1 + .55, zj + .35, 2.1, h2 - 1.05, .7, C).box(0, y1 + .4, zj + .4, 2.4, .15, .8, TRIM).box(0, y1 + h2 - .5, zj + .4, 2.5, .12, .85, TRIM); face(S, 0, zj + .7, 0).win(0, y1 + .85, 1.2, h2 - 1.75, 'c', GLASS, TRIM, { bars: 1, sill: false }); dome(S, 0, y1 + h2 - .38, zj + .3, 1.05, MB, { h: .62, on: .1, pt: .1, fin: GOLD, au: Au, f: .32 }); }
      if (big || !c2) for (const a of [-1, 1]) for (const b of [-1, 1]) kiosk(S, a * (w2 / 2 - ks * .5), yr, zc + b * (d2 / 2 - ks * .5), ks * .8, C, MB, 4, kO);
    }
    // the dome: ribbed, swelling above a ring of leaves, with a gilded finial; in some rows it is lifted on a drum with small windows
    const hd = dr + rD * .5, yd = yr + .5 + hd; S.box(0, yr, zc, rD * 2.5, .5, rD * 2.5, C);
    if (dr) { S.post(0, yr + .5, zc, rD * 1.06, hd, C, rD * 1.06, 16, PI / 16).post(0, yr + .5 + hd - .12, zc, rD * 1.14, .12, TRIM, rD * 1.14, 16, PI / 16); const ap = rD * 1.06 * Math.cos(PI / 16); for (let q = 0; q < 8; q++) { const a = q * PI / 4; face(S, Math.sin(a) * ap, zc + Math.cos(a) * ap, a).panel(0, yr + .75, rD * .34, hd - .6, 'c', TRIM, .02).panel(0, yr + .8, rD * .25, hd - .75, 'c', PANE, .04); } }
    else S.post(0, yr + .5, zc, rD * 1.06, hd, C, rD * 1.03, 16);
    (gilt ? Au : S).lathe(0, yd - .02, zc, [[rD * 1.03, 0], [rD * 1.22, rD * .2], [rD * 1.02, rD * .3]], gilt ? GOLD : MB, 32, { lobes: 16, dep: .06, cap: false });
    top = dome(gilt ? Au : S, 0, yd, zc, rD, gilt ? GOLD : MB, { h: 1.08, on: .16, pt: .14, n: 32, m: 10, lobes: 16, dep: .03, fin: GOLD, au: Au, f: .3 });
  }
  // the flagstaff: a tall mast wrapped in cloth on a marble base, a steel point, a plain three-cornered flag
  const nx = -sd * (w / 2 + 4.4), nz = fz + 3.6, fl = 2.4 + sz, fh = 1.7 + .5 * sz;
  S.box(nx, 0, nz, 2.4, .45, 2.4, MB).box(nx, .45, nz, 1.6, .4, 1.6, MB).post(nx, .85, nz, .3, .8, MB, .22, 8).post(nx, 1.65, nz, .13, hN - 1.65, FL, .075, 8); for (let y = 4.2; y < hN - 2.5; y += 3) S.post(nx, y, nz, .15, .1, dk(FL, .14), .15, 8);
  Au.lathe(nx, hN, nz, [[.08, 0], [.2, .12], [.07, .3], [.13, .55], [.001, 1.5]], '#d5d9dc', 8); pennant(k, nx + .1, hN - .35 - fh / 2, nz, fl, fh, FL); k.block(nx, nz, 2.4, 2.4, 0, 4); g.keep(nx, nz, 2.4);
  // the kitchen and dining hall, the pool, water to wash, lamps and seats
  langarHall(Q, lx, lz, ll, lw, -sd, WHITE, TRIM);
  if (big) house(Q, lx - sd * (ll / 2 - 4.5), lz - lw / 2 - 7.5, 9, 10, 6.6, WHITE, { M: S, fl: 2, roof: 'flat', door: 'S', fr: TRIM, shut: '#7d8a8f' });
  if (water) { g.pave(px, pz, pw + 6.4, pd + 6.4, PAVE).pond(px, pz, pw, pd, { kerb: MB, kt: .45, kh: .22 }); for (const a of [-1, 1]) for (const b of [-1, 1]) Q.lamp(px + a * (pw / 2 + 2.6), pz + b * (pd / 2 + 2.6), 3.6); Q.bench(px + sd * (pw / 2 + 2.4), pz, -sd * PI / 2); }
  Q.basin(-sd * 7.4, zgate - 3.2, 3.2, 1.5, 0, MB, .45).bench(sd * (w / 2 + 5.6), zgate - 2.6, 0).lamp(sd * (w / 2 + 2.7), fz + 2.2, 3.8).lamp(-sd * (w / 2 + 5.6), zgate - 1.1, 3.8);
  for (const s of [-1, 1]) { if (dry) for (let z = fz + 8; z < zgate - 2.5; z += 4.5) Q.pot(s * 3.7, z, 0, 1.15); else g.bed(s * 4.5, (fz + 6.6 + zgate - 1.4) / 2, 1.5, zgate - fz - 8, Math.round((zgate - fz - 8) * 1.4)); Q.pot(s * 1.9, fz + 2.6, y0, 1.1); }
  const TK = set.trees.find(e => e === 'tree' || e === 'dry' || e === 'pine'), tk = set.trees[0], ex = water ? -sd * (XL - 5.5) : sd * (w / 2 + 12), ez = water ? zgate - 5.5 : zc - 1;
  if (TK) Q.treeSeat(ex, ez, MB, 2.4, 1.2); else Q.well(ex, ez, WHITE);
  if (tk) { for (let x = -XL + 4; x < XR - 3; x += 8) g.plant(tk, sd * x, Z0 + 3.2, 1.1); g.avenue(0, zgate + 5, R - 7, 9, { half: 7 }); }
  g.trees(8, Math.max(XL, XR) + 6, R - 6).trees(Math.round(12 + 8 * sz), R - 6, R + 24).scatter('bush', 8, Math.max(XL, XR) + 2, R - 4).birds(5, { y: top + 5, z: zc }); Q.done();
  // the four views: the dome from the front quarter (the pool, where there is one), the flag with the hall, the doors from well back, the dining hall
  const d3 = clamp(1.5 * (y0 + h1 + h2 + 1), 8, zgate - fz - 2.5), x1 = sd * (w / 2 + 15), z1 = fz + 7, x2 = sd * (w / 2 + 1.5), z2 = zgate - 2.2, x4 = lx + sd * (ll / 2 + 3.4), z4 = lz - .3;
  return {
    R, ground: set.ground, ...(tower ? { label: 'gurdwara in the form of a tower' } : {}),
    ...g.stops([water ? g.at(px + sd * (pw / 2 + 1.7), pz + pd / 2 + 1.7, 0, zc, topE * .4) : tower ? g.at(sd * (XR - 2.2), Z0 + 2.2, 0, zc, topE * .42) : view(g, x1, z1, 0, zc, top, { lo: 3, hi: 11 }),
      view(g, x2, z2, nx * .2, fz + 1, hN + .4, { dt: Math.hypot(x2 - nx, z2 - nz), lo: 3, hi: 11, kf: .3 }), tower ? view(g, sd * 1.2, fz + 9.5, 0, zc + rT, y0 + sh * 2.4, { lo: 2, hi: 8 }) : view(g, sd * 1.2, fz + d3, 0, fz, y0 + h1 + h2 + 1, { lo: 2, hi: 7 }), g.at(x4, z4, lx - sd * (ll / 2 - 1), lz - .3, 1.25)], g.at(0, zS, 0, fz, topE * .36)),
    see: g.tell([water ? 'The pool' : tower ? 'The garden' : 'The dome',
      [tower ? 'The flag and the tower' : 'The flag and the hall', 'A gurdwara is known from afar by its flagstaff, the Nishan Sahib: a tall mast wrapped in cloth, usually saffron and sometimes deep blue, with a three-cornered flag at the top. A real flag carries the emblem of the Sikhs; this one is left plain. ' + (tower ? 'Most gurdwaras are halls under a dome; a few are towers of several floors, usually raised as memorials.' : 'The hall is usually white, with a ribbed dome and small domed kiosks at the corners, the graceful style of Sikh architecture.') + (water ? ' Many of the larger gurdwaras stand beside a pool, the sarovar, with a paved walk round it; pilgrims often bathe there before they go in.' : '')],
      ['The door', 'A gurdwara is open to everyone, of any faith. Shoes are left outside, hands and feet are washed, and all cover their heads, usually with a scarf. Inside, Sri Guru Granth Sahib, revered by Sikhs as the living Guru, is enthroned on a raised seat under a canopy. People bow their heads in respect, then sit together on the floor to listen to kirtan, the singing of shabads. The doors of this model are closed.'],
      ['The kitchen', 'Every gurdwara keeps a langar, a kitchen where volunteers cook and serve a free meal to all who come. People usually sit in rows on the floor to eat, side by side whatever their faith or standing: that all are equal is the point of it. Visitors are welcome to eat, and are often welcome to help with the cooking or the washing-up. This model shows the dining hall open at the front and at one end, with the mats laid in rows, the plates set out and the hearth at the far end; nobody is shown eating.']])
  };
}

// ---- dargah ----
const FLOWERS = ['#c9365a', '#e77f9d', '#e9a021', '#f3efe2'], CLOTHS = ['#2f8a52', '#b93a3a', '#d9a93a', '#3a6f9a'], AWNING = ['#c9483a', '#3f7fae', '#d9a93a', '#4f9c6a'];
const DG_WHAT = 'A dargah is the shrine built over the grave of a Sufi saint. People of many faiths come to ask for the blessing of the saint; they typically bring rose petals, incense and a cloth sheet, the chadar, to lay over the grave. Heads are covered and shoes are left at the edge of the court. ';
const DG_URS = 'On Thursday evenings there is often qawwali, devotional singing, before the tomb, and once a year the urs, the anniversary of the death of the saint, draws the largest crowds.';
const DG_THREAD = 'At many shrines people tie a thread to a screen or a window when they make a wish, and come back to untie it when the wish has come true.';
// a plain grave: a low slab with a ridge, no stone and no writing
const slab = (Q, x, z, c) => { Q.W.box(x, 0, z, 1.2, .16, 2.3, dk(c, .1)).box(x, .16, z, .9, .26, 2, c); Q.S.box(x, .42, z, .34, .14, 1.6, lt(c, .12)); Q.k.block(x, z, 1.2, 2.3, 0, .9); Q.g.keep(x, z, 1.6); };
const DG_NUM = { two: 2, twin: 2, three: 3, triple: 3, four: 5, five: 5, six: 5, seven: 9, eight: 9, nine: 9, ten: 9, twelve: 9 }, DG_LONE = words('village|desert|hill|hilltop|hillock|knoll|forest|jungle|fort|island|remote|mountain|cave');
// the shrine of a Sufi saint: a lane with stalls to a tall gate, a paved court, the domed tomb chamber at one side of it with a doorway and
// lattice screens, a tree, graves of followers, a small mosque wing. Rows differ by region and size: whitewash with painted trim, brick in
// Bengal, yellow stone in Rajasthan and Gujarat, red stone under a marble dome where the row speaks of an old tomb, a gate between
// minarets in the south, a tiled house in Kerala; several small domes where the row counts them; no stalls or houses at a shrine that
// stands in a village, a desert or on a hill. A row that calls the tomb roofless gets four walls open to the sky.
function dargah(k, p, g) {
  const st = g.style, key = st.key, stn = p.st || ''; if (stn === 'Jammu & Kashmir' || stn === 'Ladakh') return mosqueKashmir(k, p, g, g.size, true);
  const set = g.set, Q = sceneKit(k, g), { W, S, Au, Gl } = Q, sz = g.size, big = sz >= .6, mid = sz >= .3, sd = g.chance(.5) ? 1 : -1, c1 = g.chance(.5), pk = g.ri(0, 2), txt = clean(g.row.name + ' ' + (g.row.desc || ''));
  const open = ruined(g), ker = key === 'kerala' && stn !== 'Andaman & Nicobar', ben = key === 'bengal', dec = !ker && (key === 'deccan' || key === 'dravida'), mar = key === 'maru', aged = MQ_OLD.test(txt) || /\b1[0-8]\d\d\b/.test(txt);
  const nm = !open && !ker && txt.match(/\b(two|twin|three|triple|four|five|six|seven|eight|nine|ten|twelve) (domed|domes)\b/), many = nm ? DG_NUM[nm[1]] : 0, lonely = open || DG_LONE.test(txt) || (set.dry && !mid), town = !lonely && (big || MQ_TOWN.test(txt));
  const brick = ben && (sz >= .5 || open || aged), red = !brick && !mar && !ker && !dec && aged && !open, PAINT = ['#2f7d5a', '#2a7f86', '#3d8a4f'][pk], MB = '#f4f1e8', TW = '#5a3b26', RC = g.snow ? mix('#8a4a35', SNOW, .8) : '#8a4a35';
  const C0 = brick ? '#a85540' : mar ? st.stone : red ? '#a5503a' : ker ? WHITE : dec && aged ? '#dccfb2' : WHITE, C = open ? worn(C0, .3) : C0, M = brick || mar || red ? W : S, TR = brick ? '#8a4030' : mar ? lt(C, .2) : red ? '#efe6d2' : ker ? '#7c5538' : PAINT;
  const TC = open ? C : brick || mar && !big ? C : big || red ? MB : WHITE, DC = brick ? '#8f8072' : mar ? (c1 || big ? MB : lt(C, .1)) : c1 || big || red ? MB : PAINT, NICHE = dk(C, .14), PAVE = open ? mix(st.pave, set.ground, .5) : mix(st.pave, '#e9e2d2', .35), GRAVE = mix(st.stone, '#d9d2c2', .5);
  const dO = dec ? { h: 1.05, on: .2, pt: .1 } : ben ? { h: .86, on: 0, pt: 0 } : { h: 1, on: .12, pt: .12 }, kO = { ...dO, fin: GOLD, au: Au };
  const a = (many >= 5 ? 8 : open ? 8 : 6) + 3.5 * sz, ht = 4.2 + 1.6 * sz + (open ? 1.5 : 0), y0 = .45, rD = a * .36, gw = 5.6 + 2 * sz, gh = ker ? 2.7 : open ? 1.5 : 5.4 + 3 * sz, gd = 2.2, ow = 2.8 + .7 * sz, oh = 3.8 + 2 * sz, wh = open ? 1.2 : 2.5, pier = (gw - ow - .9) / 2, mnh = gh + 2.5 + 2 * sz;
  // the plan: the lane runs straight to the gate; the tomb stands to one side behind the wall, so that its dome shows beside the gate
  const gtop = ker ? 4.1 : open ? 2.6 : dec ? mnh + 2.7 : gh + 2.5, ds1 = open ? 4.5 : clamp(1.05 * (gtop - 1.62), 7.6, 13), D = open ? 8.5 : clamp(Math.max(1.75 * gh + 4, ds1 + 5.5), 13, 21), tx = sd * (open ? a / 2 + 2.4 : gw / 2 + a / 2 + 3.2), mw = 9 + 4 * sz, md = 4.6, mh = 4 + sz;
  const depth = open ? a + 14 : Math.max(a + 17.5, a / 2 + 24), zg = (depth - D) / 2, zb = zg - depth, zS = zg + D, zt = zg - (open ? 4.5 : 9) - a / 2, XR = Math.abs(tx) + a / 2 + 9, XL = mw + 3.5, X0 = sd > 0 ? -XL : -XR, X1 = sd > 0 ? XR : XL, R = Math.round(56 + 14 * sz);
  g.pave((X0 + X1) / 2, (zb + zg) / 2, X1 - X0, depth, PAVE).path([[0, R - 5], [0, zg + gd / 2]], lonely ? 3 : 4.4, mix(st.pave, set.ground, lonely ? .6 : .25));
  // the gate: a tall arch between two slender turrets (minarets in the south); a tiled gatehouse in Kerala; two plain posts at a ruin
  if (ker || open) for (const s of [-1, 1]) { const x = s * (ow / 2 + .5), pw = open ? .72 : 1; M.box(x, 0, zg, pw, open ? (s * sd > 0 ? .62 : .95) : gh, pw, open ? C : '#a8674a'); k.block(x, zg, pw, pw, 0, 60); if (open) Q.rubble(x + s * 1.1, zg + .35, C, 3, .6); if (ker && s > 0) { S.box(0, gh, zg, ow + 2.2, .16, .3, TW); gable(S, 0, gh + .16, zg, ow + 2.4, 2.6, 1.1, RC, false, TW, .5); } }
  else {
    pierce(M, 0, 0, zg, 0, gw, gh, gd, C, [[0, 0, ow, oh, 'p']]); crest(S, -gw / 2 + .7, zg, gw / 2 - .7, zg, gh, TR); S.box(0, gh - .5, zg, gw + .16, .14, gd + .16, TR);
    for (const s of [-1, 1]) {
      k.block(s * (gw + ow) / 4, zg, (gw - ow) / 2, gd, 0, 60); pierce(S, 0, 0, zg + s * (gd / 2 + .05), 0, ow + .9, oh + .7, .1, TR, [[0, 0, ow, oh, 'p']]); const Fg = face(S, 0, zg + s * gd / 2, s > 0 ? 0 : PI);
      for (const q of [-1, 1]) for (const v of [.9, .9 + oh * .44]) Fg.panel(q * (gw / 2 - pier / 2), v, pier * .56, oh * .34, 'p', NICHE, .05);
      if (dec) minaret(Q, M, s * gw / 2, 0, zg, mnh, .5, C, { dc: DC, trim: TR, nb: 2, on: dO.on, pt: dO.pt });
      else { M.post(s * gw / 2, 0, zg, .52, gh + 1.3, C, .44, 8, PI / 8); S.post(s * gw / 2, gh + 1.3, zg, .6, .14, TR, .6, 8, PI / 8); dome(S, s * gw / 2, gh + 1.44, zg, .56, DC, { ...kO, f: .5 }); k.block(s * gw / 2, zg, 1.1, 1.1, 0, 60); }
      if (big) kiosk(S, s * gw * .24, gh, zg, 1.25, C, DC, 4, kO);
    }
  }
  // the wall of the court, a small dome on each corner
  const WC = ker ? '#a8674a' : C, gq = ker || open ? ow / 2 + 1 : gw / 2;
  Q.wall(X0, zg, -gq, zg, wh, WC, .5, M, TR).wall(gq, zg, X1, zg, wh, WC, .5, M, TR).wall(X0, zb, X0, zg, wh, WC, .5, M, TR).wall(X1, zb, X1, zg, wh, WC, .5, M, TR).wall(X0, zb, X1, zb, wh, WC, .5, M, TR);
  if (!ker && !open) for (const [x, z] of [[X0, zg], [X1, zg], [X0, zb], [X1, zb]]) { M.post(x, 0, z, .55, wh + .9, C, .5, 8, PI / 8); dome(S, x, wh + .9, z, .58, DC, { ...kO, f: .45 }); }
  // the tomb chamber: square, a doorway towards the court, lattice screens in every bay of the other sides
  M.box(tx, 0, zt, a + 2.6, y0 / 2, a + 2.6, dk(TC, .1)).box(tx, 0, zt, a + 1.8, y0, a + 1.8, lt(TC, .02)); k.floor(tx, zt, a + 1.8, a + 1.8, y0); k.block(tx, zt, a, a, 0, 60); if (!open) M.box(tx, y0, zt, a, ht, a, TC);
  const bar = lt(TC, .06), FR = brick || mar ? TR : ker ? TW : PAINT, sh = ht - 2.4, sw2 = Math.min(1.25, (a - 2.9) / 2 - .5);
  const jali = (F, u, v, w, h) => { F.panel(u, v - .15, w + .4, h + .3, 'p', FR, .03).panel(u, v, w, h, 'p', '#26221f', .05); const n = Math.max(2, Math.round(w / 2 / .17)); for (let i = -n + 1; i < n; i++) F.rect(u + i * w / 2 / n, v, .04, h * (.62 + .34 * (1 - Math.pow(Math.abs(i) / n, 1.6))), bar, .07); for (let q = .17; q < h * .62; q += .17) F.rect(u, v + q, w - .04, .04, bar, .07); F.rect(u, v + h * .72, w * .78, .04, bar, .07).rect(u, v + h * .84, w * .52, .04, bar, .07); };
  const slats = (F, u, v, w, h) => { F.rect(u, v - .12, w + .3, h + .26, TW, .03).rect(u, v, w, h, '#26221f', .05); for (let q = -w / 2 + .1; q < w / 2; q += .2) F.rect(u + q, v, .07, h, '#8f6f4c', .07); };
  for (const ry of [0, PI / 2, PI, -PI / 2]) {
    const door = Math.abs(ry + sd * PI / 2) < .01, cx = tx + Math.sin(ry) * a / 2, cz = zt + Math.cos(ry) * a / 2, F = face(S, cx, cz, ry);
    if (open) pierce(M, tx + Math.sin(ry) * (a / 2 - .25), y0, zt + Math.cos(ry) * (a / 2 - .25), ry, a, ht * .8, .5, TC, door ? [[0, 0, 1.5, 2.7, 'p']] : [[0, .95, 1.7, sh * .7, 'p']], jag(g, a, ht * .7, ht, 5));
    if (door) {
      const q = F.at(0, 0, .18); pierce(S, q[0], y0, q[2], ry, 2.7, open ? 3.1 : 3.7, .36, brick || mar || open ? TR : lt(TC, .03), [[0, 0, 1.5, 2.7, 'p']]); if (!open) { F.panel(0, y0, 1.5, 2.7, 'p', '#241c18', .03); const e = F.at(0, y0 + 1.95, .2); Gl.lathe(e[0], e[1], e[2], [[.001, 0], [.13, .08], [.16, .24], [.09, .4], [.001, .45]], '#ffd98a', 8); }
      for (let i = 0; i < 6; i++) { const u0 = -1.2 + i * .4, u1 = u0 + .4, sag = u => y0 + (open ? 3 : 3.62) - .42 * (1 - u * u / 1.44); S.rod(F.at(u0, sag(u0), .42), F.at(u1, sag(u1), .42), .06, i % 2 ? '#c9365a' : '#e9a021', 5); }
      if (!open) for (const q of [-1, 1]) F.panel(q * (a / 2 - .95), y0 + .9, .95, ht * .52, 'p', TR, .03).panel(q * (a / 2 - .95), y0 + 1, .75, ht * .47, 'p', mix(TC, TR, .14), .05);
    } else if (!open) { if (ker) { slats(F, 0, y0 + 1, 1.9, sh + .2); for (const q of [-1, 1]) slats(F, q * (a / 2 - 1), y0 + 1, sw2, sh + .2); } else { jali(F, 0, y0 + .95, 1.7, sh); for (const q of [-1, 1]) jali(F, q * (a / 2 - 1), y0 + .95, sw2, sh * .86); } }
  }
  const yp = y0 + ht + .14; let top = y0 + ht;
  if (open) {
    // four walls open to the sky: inside, a plain grave under a green sheet, as visitors would leave it
    S.poly([[tx - a / 2 + .5, y0 + .02, zt + a / 2 - .5], [tx + a / 2 - .5, y0 + .02, zt + a / 2 - .5], [tx + a / 2 - .5, y0 + .02, zt - a / 2 + .5], [tx - a / 2 + .5, y0 + .02, zt - a / 2 + .5]], mix(set.ground, '#b3a58c', .5));
    W.box(tx, y0, zt, 1.3, .16, 2.4, dk(GRAVE, .1)).box(tx, y0 + .16, zt, 1, .26, 2.1, GRAVE); S.box(tx, y0 + .42, zt, 1.06, .04, 1.7, '#2f8a52'); Q.rubble(tx + sd * 1.5, zt - a / 2 - 2.2, C, 5, 1.2).rubble(tx - sd * (a / 2 + 2), zt + a / 2 + 1.6, C, 4, 1);
  } else if (ker) {
    // the shrine of the Kerala coast: a tiled roof with small gables over the chamber, a lean-to verandah on posts all round
    skirt(S, tx, y0 + ht - .5, zt, a, a, 1.7, .75, RC, 'SNEW'); for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) if (u || v) S.box(tx + u * (a / 2 + 1.45), .2, zt + v * (a / 2 + 1.45), .18, y0 + ht - 1.45, .18, TW);
    gablet(S, tx, y0 + ht, zt, a, a, a * .36, RC, TW, .9); S.box(tx, y0 + ht + a * .36 - .04, zt, a + 1.8, .16, .24, dk(RC, .3)); top = y0 + ht + a * .36 + .2;
  } else {
    S.box(tx, y0 + ht, zt, a + 1.3, .14, a + 1.3, lt(TC, .05)).box(tx, y0, zt, a + .1, .5, a + .1, TR);
    for (const s of [-1, 1]) { M.box(tx, yp, zt + s * (a / 2 - .12), a, .6, .24, TC).box(tx + s * (a / 2 - .12), yp, zt, .24, .6, a - .48, TC); crest(S, tx - a / 2 + .9, zt + s * (a / 2 - .12), tx + a / 2 - .9, zt + s * (a / 2 - .12), yp + .6, TR, .7); crest(S, tx + s * (a / 2 - .12), zt - a / 2 + .9, tx + s * (a / 2 - .12), zt + a / 2 - .9, yp + .6, TR, .7); }
    if (many) {
      // several small domes where the row counts them: a row of two or three, a middle one among four, or three rows of three
      const L = many === 2 ? [[-.5, 0], [.5, 0]] : many === 3 ? [[-1, 0], [0, 0], [1, 0]] : many === 5 ? [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]] : [-1, 0, 1].flatMap(u => [-1, 0, 1].map(v => [u, v])), sp = many === 2 ? a * .5 : a / 3.1, rr = many === 2 ? a * .2 : a * .15;
      for (const [u, v] of L) top = Math.max(top, drumDome(Q, tx + (many <= 3 ? sd * 0 : 0) + u * sp * (many <= 3 ? 0 : 1), yp, zt + (many <= 3 ? u : v) * sp, rr * (many >= 5 && !u && !v ? (many === 5 ? 1.5 : 1.25) : 1), TC, DC, { drum: rr * (many >= 5 && !u && !v ? 1 : .5), ...dO, fin: GOLD, f: .3 }));
    } else {
      for (const u of [-1, 1]) for (const v of [-1, 1]) kiosk(S, tx + u * (a / 2 - .6), yp, zt + v * (a / 2 - .6), 1 + .35 * sz, TC, DC, 4, kO);
      top = drumDome(Q, tx, yp, zt, rD, TC, DC, { drum: rD * .7, petals: dec ? lt(TC, .04) : null, ...dO, fin: GOLD, f: .3 });
    }
  }
  // the small mosque at the back of the court: three arches under three domes (under a tiled roof in Kerala); a ruin has none
  const mx = -sd * (1.5 + mw / 2), mz = zb + md / 2 + .35, mf = mz + md / 2, bay = (mw - .8) / 3, opens = [-1, 0, 1].map(i => [i * bay, 0, bay - .9, mh - 1.1, ker ? 'f' : 'p']);
  if (!open) {
    M.box(mx, 0, mz + .7, mw + 1, .3, md + 2, dk(C, .12)); k.floor(mx, mz + .7, mw + 1, md + 2, .3); pierce(M, mx, .3, mf - .3, 0, mw, mh, .6, C, opens); M.box(mx, .3, mz - md / 2 + .25, mw, mh, .5, C); for (const s of [-1, 1]) M.box(mx + s * (mw / 2 - .25), .3, mz - .05, .5, mh, md - 1.1, C);
    S.box(mx, .3, mz + .1, mw - 1.2, .03, md - 1.4, '#3f6f5a'); face(S, mx, mz - md / 2 + .5, 0).panel(0, .3, 1.5, mh * .66, 'p', TR, .03).panel(0, .3, 1.2, mh * .6, 'p', NICHE, .05);
    if (ker) hip(S, mx, .3 + mh, mz, mw, md, md * .36, RC, .8); else { S.box(mx, .3 + mh, mz, mw + .5, .2, md + .5, lt(C, .08)); crest(S, mx - mw / 2 + .4, mf - .2, mx + mw / 2 - .4, mf - .2, .5 + mh, TR, .8); }
    for (const [u, , aw, ah] of opens) { pierce(S, mx + u, .3, mf + .05, 0, aw + .6, ah + .5, .1, TR, [[0, 0, aw, ah, ker ? 'f' : 'p']]); if (!ker) dome(S, mx + u, .5 + mh, mz, bay * .3, DC, { ...kO, f: .36 }); }
    k.block(mx, mz, mw, md, 0, 60);
  }
  // the court: a tree to sit under, graves of followers between it and the tomb, water to wash, lamps
  const TK = set.trees.find(e => e === 'tree' || e === 'dry' || e === 'pine'), ex = tx + sd * (a / 2 + 4.6), ez = zt + 2.2;
  TK ? Q.treeSeat(ex, ez, GRAVE, 2.6, 1.15) : Q.well(ex, ez, GRAVE); for (const [u, v] of [[3, -2.2], [4.6, -2.2], [3.8, -5.5]]) slab(Q, tx - sd * (a / 2 + u), zt + v, GRAVE);
  if (!open) { Q.basin(-sd * (XL - 3), zg - 5.5, 3, 2.2, 0, mix(PAVE, '#ffffff', .3), .45).bench(-sd * (XL - 1.1), zt - 1, sd * PI / 2).lamp(-sd * (gq + 1.6), zg - gd / 2 - 1.2, 3.8).lamp(mx + sd * (mw / 2 + 1.2), mf + .8, 3.8); for (const s of [-1, 1]) Q.pot(tx - sd * (a / 2 + .55), zt + s * 1.9, y0, 1); }
  // the lane outside: stalls of flowers and of cloth and, in a town, the low houses of the quarter well back from the lane
  const ns = lonely ? 0 : Math.min(mid ? 3 : 2, Math.floor((D - gd / 2 - 9.7) / 4.5) + 1);
  for (const s of [-1, 1]) { for (let i = 0; i < ns; i++) { const fl = (i + (s > 0 ? 1 : 0)) % 2 === 0; Q.stall(s * 4.6, zg + gd / 2 + 2.7 + i * 4.5, -s, AWNING[(i * 2 + (s > 0 ? 1 : 0) + pk) % 4], fl ? FLOWERS : CLOTHS, !fl); }
    if (town) house(Q, s * 15.5, zg + 6.6, 8, 9, 3.4, mix(st.plaster, s > 0 ? '#d9c9a8' : '#cdbb98', .5), { M: S, roof: 'flat', door: s > 0 ? 'W' : 'E', shut: s > 0 ? '#5b7a6a' : '#6a5a48' }); }
  const wS = wedge(0, zS, open ? tx * .7 : sd * 4.2, zg - 4, 36, D + 16);
  g.trees(8, Math.max(XL, XR) + 7, R - 8, { ok: wS }).trees(Math.round(12 + 6 * sz), R - 8, R + 24).scatter('bush', lonely ? 16 : 8, Math.max(XL, XR) + 4, R - 4, { ok: wS }).birds(5, { y: top + 5, z: zt }); Q.done();
  const x4 = tx + sd * (a / 2 + 5.5), z4 = zt - a / 2 - 5.5, x3 = open ? -sd * (XL - 2.5) : -sd * 1.5, z3 = open ? zg - 2.5 : zg - gd / 2 - 1.6, x2 = tx - sd * (a / 2 + 8.6);
  const r = {
    R, ground: set.ground,
    ...g.stops([open ? view(g, -sd * 1.4, zg + ds1, tx * .6, zt, top, { lo: 3, hi: 8, kf: .3 }) : view(g, -sd * 1.4, zg + gd / 2 + ds1, sd * .6, zg, gtop, { lo: 3, hi: 12 }), view(g, x2, zt + 3.5, tx, zt, top, { lo: 4 }), view(g, x3, z3, open ? tx : sd * 3.5, zt - 1, top, { dt: Math.hypot(tx - x3, zt - z3), lo: 4 }), view(g, x4, z4, tx + sd * 1.6, zt + .5, top, { dt: Math.hypot(tx - x4, zt - z4), lo: 4 })],
      open ? view(g, 0, zS, tx * .7, zt, top, { lo: 3 }) : view(g, 0, zS, sd * 4.2, zg - 4, gtop, { dt: D, kf: .25, lo: 4 })),
    see: g.tell(['The gate', ['The tomb', DG_WHAT + (open ? 'The model shows the tomb as four walls open to the sky, since the description says the real one is roofless; it does not copy the real walls, and the grave is shown as a plain slab under a green sheet.' : (many ? 'Where the chamber is wide, the roof is often shared out among several small domes in place of a single large one. ' : '') + 'The grave lies inside the ' + (ker ? 'tiled' : 'domed') + ' chamber and is not shown in this model; at many shrines women do not go into the inner chamber.')],
      ['The court', open ? 'The court of a dargah is seldom without visitors, even where the building is old and partly in ruins. Followers and descendants of the saint are often buried around him, and a tree gives shade to those who sit a while.' : 'The court of a dargah is seldom empty. Followers and descendants of the saint are often buried around him, a tree gives shade, and a small mosque usually stands to one side for the daily prayers. ' + DG_URS],
      open ? ['The walls', 'The walls of a tomb chamber are often pierced with lattice screens of stone, called jali, which let in light and air and let people outside see in. Some old tombs were never roofed and others have lost a dome; a grave that lies open to the sky is still visited and cared for. ' + DG_THREAD]
        : ['The screens', (ker ? 'On the coast of Kerala a shrine is usually a tiled house of laterite and timber, like the old mosques beside it, and slatted screens of wood take the place of the stone lattice of the north. ' : 'The walls of a tomb chamber are often pierced with lattice screens of stone, called jali, which let in light and air and let people outside see in. ') + DG_THREAD + (ns ? ' Stalls in the lane outside typically sell what pilgrims offer: rose petals, incense, sweets and embroidered sheets.' : '')]])
  };
  if (open) { r.label = 'roofless tomb of a saint (dargah)'; r.people = 3; } else if (ker) r.label = 'dargah in the tiled style of Kerala'; return r;
}

// ---- synagogue ----
// a whitewashed hall under a tiled roof with a small clock tower at its corner, a walled court and a lane before it, the houses of the
// quarter either side of the court. The dials carry no numerals and the hall shows no symbol; inside: the reading platform in the middle,
// benches round the walls, a curtained cabinet. Rows differ by seed: the colour of the walls and of the tiles, the side of the tower and
// the roof on it, the porch, a gabled or a hipped roof.
function synagogue(k, p, g) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S, Au, Gl, Pv } = Q, ker = st.key === 'kerala', sz = g.size, sd = g.chance(.5) ? 1 : -1, pk = g.ri(0, 2), c1 = g.chance(.5), c2 = g.chance(.5), cap = g.ri(0, 2), rk = g.ri(0, 2);
  const brick = !ker && sz > .5 && (st.key === 'bengal' || set.alt > 400), TILE0 = ker ? ['#8a4a35', '#93513a', '#7d4433'][rk] : brick ? '#5a5f66' : ['#9a5a44', '#8a4a35', '#84584a'][rk], hipped = ker || (c2 && !brick), wi = pk + (c1 ? 3 : 0), TILE = g.snow ? mix(TILE0, SNOW, .82) : TILE0;
  const C = ker ? WHITE : brick ? '#9a4a3a' : ['#f1e8d4', '#a9c6d6', '#ead9b0', '#f4f1ea', '#e8c9a8', '#c9d8c0'][wi], L = ker ? '#5a3b26' : brick ? '#d9cfb8' : ['#7fa6c4', '#f4f1e8', '#b9a27c', '#8fa39a', '#f6eedc', '#f2efe4'][wi], M = brick ? W : S;
  const SHUT = ker ? ['#3f6f7a', '#5a3b26', '#4f7a56'][pk] : '', IN = brick ? '#ead9c0' : C, BASE = ker ? '#a8674a' : dk(mix(st.stone, '#8d867b', .5), .05), TW = '#6a4a30', WD = '#7a5636', CLOTH = ['#7a2f3a', '#2f4f7a', '#5a3a6a'][pk], PAVE = mix(st.pave, '#d9d2c2', .3);
  const w = 9 + 4 * sz, d = 13 + 6 * sz, h = 6.2 + 2 * sz, y0 = .45, t = .45, ts = 2.8 + .6 * sz, th = h + 5.2 + 3 * sz, rise = w * .3, wk = ker ? 'f' : 'r', a = w / 2 - t - (brick ? .06 : 0), dw = 2.2, dh = 3.1;
  const capH = ker ? (cap === 2 ? ts * 1.15 : ts * .75) : brick ? (cap === 2 ? ts * .7 : ts * 1.5) : cap === 1 ? ts * .62 : cap === 2 ? ts * 1.3 : ts * 1.2;
  const top = y0 + th + capH, D = clamp(1.25 * (top - 1.6), 16, 24), zb = -(d + D) / 2, zc = zb + d / 2, fz = zb + d, zS = fz + D, zg = zS - 5.6, R = 56 + Math.round(8 * sz), yw = w / 2 + 7.5, wo = SHUT ? { shut: SHUT } : { bars: 1 };
  g.lawn(0, (zb - 4 + fz) / 2, 2 * yw - .5, d + 4, mix(set.grass, '#5f9a3c', .3)).pave(0, (fz + zg) / 2, 2 * yw - .5, zg - fz, PAVE).path([[0, R - 5], [0, zg]], 3.6, mix(st.pave, set.ground, .3));
  Q.yard(0, (zb - 4 + zg) / 2, 2 * yw, zg - zb + 4, ker ? 1.25 : 1.05, ker ? WHITE : C, 3.8, { M: ker ? S : M, cap: ker ? TILE0 : L });
  for (const s of [-1, 1]) { M.box(s * 2.2, 0, zg, .6, 2, .6, ker ? WHITE : C); if (ker) hip(S, s * 2.2, 2, zg, .6, .6, .42, TILE, .2); else S.box(s * 2.2, 2, zg, .78, .14, .78, L).post(s * 2.2, 2.14, zg, .24, .3, L, .1, 8); k.block(s * 2.2, zg, .6, .6, 0, 4); }
  // the hall: two rows of windows, the upper one for the gallery
  W.box(0, 0, zc + 1.1, w + .8, y0, d + 3, BASE); k.floor(0, zc + 1.1, w + .8, d + 3, y0);
  const n = Math.max(3, Math.round(d / 3.6)), rows = [[y0 + 1.1, h * .3], [y0 + h * .58, h * .26]], zi = fz - t;
  for (const s of [-1, 1]) {
    M.box(s * (w / 2 - t / 2), y0, zc, t, h, d, C); k.block(s * (w / 2 - t / 2), zc, t, d, 0, 60); if (brick) S.box(s * (a + .03), y0, zc, .06, h, d - 2 * t, IN);
    const Fo = face(S, s * w / 2, zc, s * PI / 2), Fi = face(S, s * a, zc, -s * PI / 2);
    for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * d / n; for (const [v, hh] of rows) { Fo.win(u, v, 1.1, hh, wk, GLASS, L, wo); Fi.panel(u, v, 1.1, hh, wk, PANE, .03); } }
    if (!ker) for (let i = 0; i <= n; i++) S.box(s * (w / 2 + .06), y0, zb + i * d / n, .12, h, .5, L);
  }
  M.box(0, y0, zb + t / 2, w - 2 * t, h, t, C); k.block(0, zb + t / 2, w, t, 0, 60); if (brick) S.box(0, y0, zb + t + .03, 2 * a, h, .06, IN);
  { const Fb = face(S, 0, zb, PI), Fn = face(S, 0, zb + t + (brick ? .06 : 0), 0), bu = w / 2 - 1.7; for (const u of [-bu, bu]) for (const [v, hh] of rows) { Fb.win(u, v, 1.1, hh, wk, GLASS, L, wo); Fn.panel(u, v, 1.1, hh, wk, PANE, .03); } if (!hipped) Fb.disc(0, y0 + h + rise * .4, .62, L, .04).disc(0, y0 + h + rise * .4, .46, GLASS, .06); }
  pierce(M, 0, y0, fz - t / 2, 0, w, h, t, C, [[0, 0, dw, dh, wk]]); for (const s of [-1, 1]) k.block(s * (w + dw) / 4, fz - t / 2, (w - dw) / 2, t, 0, 60);
  const F = face(S, 0, fz, 0), fu = w / 2 - 1.7; pierce(S, 0, y0, fz + .05, 0, dw + .6, dh + .45, .1, L, [[0, 0, dw, dh, wk]]); F.rect(0, y0 + h * .5, w, .15, L, .03);
  for (const u of [-fu, fu]) for (const [v, hh] of rows) F.win(u, v, 1.1, hh, wk, GLASS, L, wo);
  if (ker) { if (c1) { gable(S, 0, y0 + dh + .5, fz + 1, 3.4, 2, .95, TILE, true, null, .35); S.box(0, y0 + dh + .34, fz + 1.86, 3.4, .16, .16, TW); } else skirt(S, 0, y0 + dh + 1.1, fz, 3.6, 0, 2, .65, TILE, 'S'); for (const s of [-1, 1]) { S.box(s * 1.6, y0, fz + 1.8, .16, dh + .42, .16, TW); k.block(s * 1.6, fz + 1.8, .3, .3, 0, 4); } if (h - dh - 2.9 > .9) F.win(0, y0 + dh + 2, 1.1, h - dh - 2.9, 'f', GLASS, L, wo); hip(S, 0, y0 + h, zc, w, d, rise, TILE, 1.1); }
  else { for (const s of [-1, 1]) { S.post(s * 1.7, y0, fz + 1.9, .21, dh + .55, L, .18, 10); k.block(s * 1.7, fz + 1.9, .45, .45, 0, 5); } S.box(0, y0 + dh + .55, fz + 1.05, 4.4, .24, 2.3, L); if (c1) gable(S, 0, y0 + dh + .79, fz + 1.05, 4.2, 2.2, .85, L, true, L, .1); F.win(0, y0 + dh + (c1 ? 2 : 1.3), 1.5, h - dh - (c1 ? 2.7 : 2), 'r', GLASS, L, { bars: 1 });
    if (hipped) { S.box(0, y0 + h, zc, w + .5, .2, d + .5, L); hip(S, 0, y0 + h + .2, zc, w, d, rise, TILE, .7); } else { F.disc(0, y0 + h + rise * .4, .62, L, .04).disc(0, y0 + h + rise * .4, .46, GLASS, .06); gable(S, 0, y0 + h, zc, w, d, rise, TILE, true, C, .45); S.box(0, y0 + h, fz + .06, w + .5, .2, .3, L); } }
  // inside
  Pv.poly([[-a, y0 + .02, zi], [a, y0 + .02, zi], [a, y0 + .02, zb + t], [-a, y0 + .02, zb + t]], ker ? '#c9d6e2' : '#d8cdb8'); S.poly([[-a, y0 + h - .02, zb + t], [a, y0 + h - .02, zb + t], [a, y0 + h - .02, zi], [-a, y0 + h - .02, zi]], '#e9e2d0'); for (let i = 1; i < n; i++) S.box(0, y0 + h - .3, zb + i * d / n, 2 * a, .28, .2, TW);
  const gy = y0 + h * .5, zm = zc - .2, za = zb + t, Fa = face(S, 0, za + .72, 0);
  S.box(0, gy, zi - 1.3, 2 * a, .16, 2.6, WD).box(0, gy + .16, zi - 2.56, 2 * a, .85, .08, dk(WD, .12)); for (const s of [-1, 1]) { S.box(s * (a - .3), y0, zi - 2.5, .18, h * .5, .18, WD); k.block(s * (a - .3), zi - 2.5, .3, .3, 0, 4); }
  S.post(0, y0, zm, 1.5, .4, WD, 1.5, 8, PI / 8).box(0, y0 + .4, zm - .3, 1, .95, .5, dk(WD, .1)).box(0, y0 + 1.35, zm - .3, 1.15, .05, .62, CLOTH); for (let i = 0; i < 8; i++) { const q = PI / 8 + i * PI / 4; Au.post(Math.cos(q) * 1.4, y0 + .4, zm - Math.sin(q) * 1.4, .035, .85, GOLD, .035, 6); }
  Au.lathe(0, y0 + 1.25, zm, [[1.36, 0], [1.44, 0], [1.44, .06], [1.36, .06]], GOLD, 8, { a0: PI / 8, cap: false }); k.block(0, zm, 3, 3, 0, 2.2);
  for (const s of [-1, 1]) for (const z of [zc - d * .2, zc + d * .16]) { S.box(s * (a - .45), y0 + .42, z, .5, .07, 3, WD).box(s * (a - .2), y0 + .42, z, .06, .6, 3, WD).box(s * (a - .45), y0, z - 1.4, .5, .42, .07, dk(WD, .2)).box(s * (a - .45), y0, z + 1.4, .5, .42, .07, dk(WD, .2)); k.block(s * (a - .4), z, .7, 3, 0, 1.6); }
  S.box(0, y0, za + .95, 4.2, .2, 1.9, lt(IN, .04)).box(0, y0 + .2, za + .65, 3.2, .2, 1.3, lt(IN, .04)).box(0, y0 + .4, za + .36, 2.2, 3.1, .7, WD); Fa.rect(0, y0 + .55, 1.7, 2.6, CLOTH, .02).rect(0, y0 + 2.95, 1.8, .26, '#c9a13a', .04).panel(0, y0 + 3.5, 2.4, .9, 'r', WD, -.3);
  for (const s of [-1, 1]) S.post(s * 1.35, y0 + .4, za + .8, .11, 3.1, '#e9e2d0', .09, 8); k.block(0, za + .95, 4.2, 1.9, 0, 4);
  for (const s of [-1, 1]) for (const z of [zc - d * .24, zc + d * .2]) { S.rod([s * a * .5, y0 + h - .3, z], [s * a * .5, y0 + h - 1.7, z], .012, IRON, 4); Gl.lathe(s * a * .5, y0 + h - 2.15, z, [[.001, 0], [.14, .1], [.17, .28], [.09, .42], [.001, .46]], '#ffe2a8', 8); }
  S.rod([0, y0 + h - .3, zm], [0, y0 + h - 1.9, zm], .015, IRON, 4); Au.lathe(0, y0 + h - 2, zm, [[.62, 0], [.7, 0], [.7, .07], [.62, .07]], GOLD, 10, { cap: false }); for (let i = 0; i < 6; i++) Gl.lathe(Math.cos(i * PI / 3) * .66, y0 + h - 1.93, zm - Math.sin(i * PI / 3) * .66, [[.05, 0], [.08, .1], [.001, .2]], '#ffe2a8', 6);
  k.light(0, y0 + h * .62, zc, '#ffdcae', 28, d * .8 + 6);
  // the clock tower: a dial with hands and no numerals on each face, louvres under the roof
  const tx = sd * (w / 2 + ts / 2 - .25), tz = fz - ts / 2 + .8, yt = y0 + th, yc = y0 + (h + .6 + th - 2.3) / 2;
  M.box(tx, 0, tz, ts, yt, ts, C); k.block(tx, tz, ts, ts, 0, 60); S.box(tx, y0 + h + .5, tz, ts + .16, .16, ts + .16, L).box(tx, yt - 2.3, tz, ts + .16, .14, ts + .16, L).box(tx, yt, tz, ts + .34, .18, ts + .34, L);
  for (let q = 0; q < 4; q++) {
    const ry = q * PI / 2, Ft = face(S, tx + Math.sin(ry) * ts / 2, tz + Math.cos(ry) * ts / 2, ry);
    Ft.disc(0, yc, .95, dk(L, .2), .04).disc(0, yc, .8, '#f2ecdc', .06).rect(0, yc + .6, .06, .14, DARK, .08).rect(0, yc - .74, .06, .14, DARK, .08).rect(.67, yc - .03, .14, .06, DARK, .08).rect(-.67, yc - .03, .14, .06, DARK, .08);
    S.rod(Ft.at(0, yc, .1), Ft.at(-.3, yc + .3, .1), .04, DARK, 4).rod(Ft.at(0, yc, .1), Ft.at(.26, yc + .56, .1), .03, DARK, 4); Ft.win(0, yt - 2, ts * .36, 1.5, wk, '#2a2622', L, { slats: 5, sill: false }); if (q !== 2 && q !== (sd > 0 ? 3 : 1)) Ft.win(0, y0 + 1.6, .6, 1.2, wk, GLASS, L, wo);
  }
  const LEAD = g.snow ? mix('#6f777c', SNOW, .6) : '#6f777c';
  if (ker) { hip(S, tx, yt + .18, tz, ts, ts, cap === 2 ? ts * 1.05 : ts * .7, TILE, .5); if (cap === 2) S.post(tx, yt + .1 + ts * 1.05, tz, .05, .5, '#8a9196', .02, 6); }
  else if (brick) { if (cap === 2) { for (const a of [-1, 1]) for (const b of [-1, 1]) S.box(tx + a * (ts / 2 - .2), yt + .18, tz + b * (ts / 2 - .2), .5, .7, .5, C); hip(S, tx, yt + .18, tz, ts - .9, ts - .9, ts * .45, TILE, .1); } else S.post(tx, yt + .18, tz, ts * .66, ts * 1.5, TILE, .03, 4, PI / 4); }
  else if (cap === 1) hip(S, tx, yt + .18, tz, ts, ts, ts * .58, TILE, .45);
  else if (cap === 2) { for (const a of [-1, 1]) for (const b of [-1, 1]) S.box(tx + a * ts * .3, yt + .18, tz + b * ts * .3, .16, ts * .5, .16, L); S.box(tx, yt + .18 + ts * .5, tz, ts * .8, .12, ts * .8, L); hip(S, tx, yt + .3 + ts * .5, tz, ts * .74, ts * .74, ts * .6, LEAD, .2); }
  else { S.post(tx, yt + .18, tz, ts * .36, .8, C, ts * .36, 8, PI / 8); dome(S, tx, yt + .98, tz, ts * .42, LEAD, { h: 1, on: .08, pt: .1, n: 12, fin: '#8a9196', f: .28 }); }
  // the court and the lane
  if (ker) Q.well(-sd * (w / 2 + 3.6), fz + 3.4, BASE); else Q.bench(-sd * (w / 2 + 3.6), fz + .6, 0);
  Q.lamp(-sd * (w / 2 + 1.3), fz + 1.3, 3.6).bench(sd * (yw - 1.5), fz + 5.4, -sd * PI / 2); for (const s of [-1, 1]) { Q.pot(s * 2.7, fz + 2, y0, 1); g.bed(s * (w / 2 + 3.6), zc, 1.6, d * .6, 10); }
  // the houses of the quarter stand either side of the court, behind its wall, where they frame the hall and do not crowd the lane
  for (const s of [-1, 1]) house(Q, s * (yw + 4.7), zb + 2.5 + (s * sd > 0 ? 0 : 3), 6.6, 9, s * sd > 0 ? 5.6 : 3.3, ker ? WHITE : mix(st.plaster, s > 0 ? '#d9c9a8' : '#cbb893', .4), { M: S, roof: ker ? 'hip' : 'flat', rc: TILE, ov: .9, door: 'S', shut: ker ? SHUT : s > 0 ? '#5b7a6a' : '#6a5a48' });
  const wS = wedge(0, zS, 0, fz, 36, D + 6);
  g.trees(8, yw + 8, R - 6, { ok: wS }).trees(12, R - 6, R + 24).scatter('bush', 8, yw + 4, R - 4, { ok: wS }).birds(5, { y: top + 5, z: zc }); Q.done();
  return {
    R, ground: set.ground,
    ...g.stops([view(g, -sd * 4.6, zg - 1.6, sd * 1.2, fz, top, { dt: Math.hypot(tx + sd * 4.6, zg - 1.6 - tz), lo: 3, hi: 12, kf: .3 }), view(g, -sd * (yw - 1.8), zg - 1.9, tx, tz, top, { lo: 4, hi: 12, kf: .34 }), g.at(0, zi - 1.3, 0, zb, y0 + 2.1), view(g, sd * (w / 2 + 6.3), zb - 2.5, 0, zc + 3, y0 + h + rise * .6, { lo: 3, hi: 9, kf: .3 })],
      view(g, 0, zS, sd * .8, fz, top, { dt: D + ts / 2, lo: 3, hi: 11, kf: .3 })),
    see: g.tell(['The court', ['The clock tower', 'India has only a few dozen synagogues, built by small Jewish communities: on the Kerala coast, around Mumbai and Pune, in Ahmedabad and in Kolkata. Most look like the buildings of their own town, a whitewashed hall under a tiled roof in Kerala, a hall of the colonial age elsewhere, and some have a clock tower. The dials of this model carry no numerals, and its walls no lettering.'],
      ['Inside', 'A synagogue typically has a raised platform in the middle of the hall, from which the scripture is read aloud, and benches round the walls that face it. The scrolls are kept in a cabinet, the ark, behind a curtain on the wall that faces Jerusalem. Women traditionally sit in a gallery upstairs, and glass lamps often hang from the ceiling. In the synagogues of Kerala shoes are usually left at the door.'],
      ['The garden', 'Most Jews of India moved to Israel in the decades after 1948, and only a small community still lives in the old quarters. Many synagogues are now kept up by a handful of families or by a trust; some open only for festivals, others receive visitors on most days. Visitors are usually asked to dress modestly, and men are often asked to cover the head.']])
  };
}

// ---- ashram ----
// low buildings with verandahs round a court of beaten earth, a great tree with a platform, a plain hall open to the court. Rows differ by
// seed and size: two ranges of rooms facing each other across the court with the tree in the middle; one range and a block beside the hall
// that make an L, the garden on the open side; for a small place a row of huts and the garden; a math or satra of some size gets rooms on
// two floors, a wider hall and taller gate posts. No image, no emblem and no writing: ashrams belong to many traditions and this map does
// not know which. Nobody walks inside the hall.
function ashram(k, p, g) {
  const st = g.style, set = g.set, key = st.key, Q = sceneKit(k, g), { W, S, Au, Gl, Pv } = Q, sz = g.size, sd = g.chance(.5) ? 1 : -1, pk = g.ri(0, 2), nm = clean(g.row.name), lv = g.ri(0, 9);
  const satra = words('satra|sattra|xatra').test(nm), math = words('math|mutt|matha|matham|peeth|peetham').test(nm), order = satra || math, two = order && sz >= .25, thatch = key === 'assam' || key === 'bengal', flat = key === 'maru', long = key === 'assam';
  const lay = two ? 'A' : sz < .3 ? (lv < 4 ? 'H' : lv < 7 ? 'L' : 'A') : lv < 4 ? 'L' : 'A', side = lay !== 'A';
  const river = g.has('river', 'riverside', 'riverbank', 'ganga', 'ganges', 'ghat', 'ghats', 'yamuna', 'godavari', 'narmada', 'kaveri', 'cauvery', 'brahmaputra', 'sangam'), pond = !river && !!set.wet, cold = key === 'himalaya' || key === 'tibetan';
  const RC0 = thatch ? '#b59a5a' : cold ? '#5d6468' : st.roof, RC = g.snow ? mix(RC0, SNOW, .82) : RC0, HR0 = cold ? '#5d6468' : key === 'kerala' ? st.roof : '#b59a5a', HRC = g.snow ? mix(HR0, SNOW, .82) : HR0;
  const C = thatch ? '#e3d3ad' : mix(st.plaster, ['#f1e8d4', '#f4efe6', '#e9d9b8'][pk], .5), WD = '#6a4a30', PIL = thatch ? WD : lt(C, .06), BASE = dk(mix(st.stone, '#8d867b', .5), .04), EARTH = mix(set.ground, '#c9b089', .55), WAY = mix(st.pave, EARTH, .45), SH = ['#5b7a6a', '#6a5a48', '#4f6a7a'][pk], HUT = mix(C, EARTH, .4);
  const w = (long ? 9 + 4 * sz : 12 + 6 * sz) + (order ? 2 : 0), d = long ? 13 + 5 * sz : 8 + 3 * sz, h = 3.6 + .8 * sz + (order ? .5 : 0), y0 = .45, t = .35, kx = 11.5 + 3 * sz, kl = 13 + 4 * sz, zt = (d - 7.5) / 2, fzH = zt - 11 - 2 * sz, zh = fzH - d / 2, zbH = fzH - d;
  const zg = zt + 14.5 + 2 * sz, zS = zg + 5.5, zk = zt - 2, yw = kx + 7.8, R = Math.round(58 + 12 * sz), px = sd * (w / 2 + 2.6), tx = side ? sd * 4.8 : 0, wh = order ? .95 : .8;
  g.patch(0, (zbH - 3 + zg) / 2, 2 * yw - 1, zg - zbH + 2.4, EARTH); if (side) g.path([[0, R - 5], [0, fzH + 1.5]], 2.6, WAY); else g.path([[0, R - 5], [0, zt + 3.5]], 2.6, WAY).path([[0, zt - 3.5], [0, fzH + 1.5]], 2.6, WAY);
  // a low wall and two gate posts (taller at a math), no board and no name
  const WL = mix(C, EARTH, .45); Q.wall(-yw, zg, -2.25, zg, wh, WL, .5, S, BASE).wall(2.25, zg, yw, zg, wh, WL, .5, S, BASE).wall(-yw, zbH - 3, -yw, zg, wh, WL, .5, S, BASE).wall(yw, zbH - 3, yw, zg, wh, WL, .5, S, BASE); if (!river && !pond) Q.wall(-yw, zbH - 3, yw, zbH - 3, wh, WL, .5, S, BASE);
  for (const s of [-1, 1]) { const ph = order ? 2.1 : 1.7, pw = order ? .6 : .5; S.box(s * 2.25, 0, zg, pw, ph, pw, WL).box(s * 2.25, ph, zg, pw + .18, .12, pw + .18, BASE); if (order) S.box(s * 2.25, ph + .12, zg, pw - .16, .22, pw - .16, WL).post(s * 2.25, ph + .34, zg, .2, .3, BASE, .03, 8); k.block(s * 2.25, zg, pw + .05, pw + .05, 0, 3); }
  // the tree
  const TK = set.trees.find(e => e === 'tree' || e === 'dry' || e === 'pine'), tk = set.trees[0]; if (TK) Q.treeSeat(tx, zt, BASE, 3, 1.75); else Q.well(tx, zt, BASE, 1.5);
  // the hall: three walls, a row of pillars towards the court, mats on the floor, a low empty platform with a lamp
  W.box(0, 0, zh + .8, w + 1.4, y0, d + 3, BASE); k.floor(0, zh + .8, w + 1.4, d + 3, y0); S.box(0, y0, zbH + t / 2, w, h, t, C); k.block(0, zh, w, d, 0, 60);
  for (const s of [-1, 1]) { S.box(s * (w / 2 - t / 2), y0, zh, t, h, d, C); const Fo = face(S, s * w / 2, zh, s * PI / 2), Fi = face(S, s * (w / 2 - t), zh, -s * PI / 2), m = Math.max(2, Math.round(d / 3.4)); for (let i = 0; i < m; i++) { const u = (i + .5 - m / 2) * d / m; Fo.win(u, y0 + 1, 1.1, 1.4, 'f', GLASS, lt(WD, .15), { bars: 1 }); Fi.panel(u, y0 + 1, 1.1, 1.4, 'f', PANE, .03); } }
  const np = Math.max(2, Math.floor((w - .5) / 2.9)), bw = (w - .5) / np; for (let i = 0; i <= np; i++) S.box(-w / 2 + .25 + i * bw, y0, fzH - .2, .34, h, .34, PIL); S.box(0, y0 + h - .3, fzH - .2, w, .3, .36, PIL);
  if (flat) { S.box(0, y0 + h, zh, w + .6, .22, d + .6, lt(C, .1)); for (const s of [-1, 1]) S.box(0, y0 + h + .22, zh + s * (d / 2 + .05), w + .3, .45, .22, C).box(s * (w / 2 + .05), y0 + h + .22, zh, .22, .45, d + .3, C); }
  else if (thatch) { gable(S, 0, y0 + h, zh, w, d, w * .34, RC, true, C, 1.1); S.poly([[-w / 2, y0 + h, zbH + t], [w / 2, y0 + h, zbH + t], [0, y0 + h + w * .34, zbH + t]], dk(C, .05)); } else { hip(S, 0, y0 + h, zh, w, d, Math.min(w, d) * .32, RC, 1.3); const yc = y0 + h - .87; S.poly([[-w / 2 + t, yc, zbH + t], [w / 2 - t, yc, zbH + t], [w / 2 - t, yc, fzH - .38], [-w / 2 + t, yc, fzH - .38]], '#d6c9a8'); }
  const zd = zbH + t + .85; Pv.poly([[-w / 2 + t, y0 + .02, fzH], [w / 2 - t, y0 + .02, fzH], [w / 2 - t, y0 + .02, zbH + t], [-w / 2 + t, y0 + .02, zbH + t]], '#cdbf9f'); for (const s of [-1, 1]) S.box(s * w * .22, y0 + .02, zh + .5, w * .3, .03, d - 3.2, '#c2a56a');
  const DADO = mix(C, '#b08a52', .4), Fb = face(S, 0, zbH + t, 0); Fb.rect(0, y0, w - 2 * t, .92, DADO, .02).rect(0, y0 + .92, w - 2 * t, .06, dk(DADO, .2), .025);
  for (const s of [-1, 1]) { face(S, s * (w / 2 - t), zh, -s * PI / 2).rect(0, y0, d, .92, DADO, .02).rect(0, y0 + .92, d, .06, dk(DADO, .2), .025); const m = Math.max(2, Math.floor((d - 4.2) / 1.5)); for (let i = 0; i < m; i++) for (const q of [-1, 1]) S.box(s * (w * .22 + q * w * .075), y0 + .05, zh + .5 + (i - (m - 1) / 2) * 1.5, .66, .03, .66, (i + (q > 0 ? 1 : 0)) % 2 ? '#9b4a3a' : '#b98a3e');
    Au.post(s * 2, y0, zd + .2, .16, .05, GOLD, .12, 8).post(s * 2, y0 + .05, zd + .2, .03, 1.05, GOLD, .03, 6).post(s * 2, y0 + 1.1, zd + .2, .05, .05, GOLD, .15, 8); Gl.lathe(s * 2, y0 + 1.15, zd + .2, [[.03, 0], [.045, .05], [.001, .14]], '#ffd27a', 6); }
  S.box(0, y0, zd, 2.8, .3, 1.4, '#e9e2d0').box(0, y0 + .3, zd, 1.6, .04, .9, '#f4efe2'); Au.post(0, y0 + .34, zd, .1, .05, GOLD, .1, 8).post(0, y0 + .39, zd, .025, .3, GOLD, .025, 6).post(0, y0 + .69, zd, .09, .04, GOLD, .11, 8); Gl.lathe(0, y0 + .73, zd, [[.03, 0], [.045, .05], [.001, .14]], '#ffd27a', 6); k.light(0, y0 + h * .7, zh, '#ffe2b8', 14, d + 7);
  // the rooms of the community: a range with a verandah towards the court, a block beside the hall, or a row of huts
  const hO = s => ({ M: S, roof: flat ? 'flat' : 'hip', rc: RC, ov: .9, shut: SH, bay: 3.2, door: s > 0 ? 'W' : 'E' });
  const range = s => { house(Q, s * kx, zk, 6.5, kl, two ? 5.9 : 3.1, C, { ...hO(s), ...(two ? { fl: 2 } : {}), ver: s > 0 ? 'W' : 'E', vd: 2.1, vh: 2.6, vc: WD }); Q.bench(s * (kx - 4.3), zk + kl * .2, -s * PI / 2).pot(s * (kx - 5.1), zk - kl * .2, 0, 1); };
  const block = s => house(Q, s * (w / 2 + 7.5), zh, 7, d, 3.3, C, { ...hO(s), door: 'S' });
  const huts = s => { const n = sz < .15 ? 3 : 4; for (let i = 0; i < n; i++) { const z = zk + (i - (n - 1) / 2) * 4.9; house(Q, s * (kx + .4), z, 3.8, 3.5, 2.3, HUT, { M: S, roof: flat ? 'flat' : 'hip', rc: HRC, rise: 1.7, ov: .75, shut: SH, bay: 4, door: s > 0 ? 'W' : 'E', fr: WD }); S.box(s * (kx - 2.1), 0, z, 1.2, .2, 2.4, BASE); if (i % 2) Q.pot(s * (kx - 2.3), z + 2.45, 0, .9); } Q.bench(s * (kx - 4.6), zk + 1.2, -s * PI / 2); };
  if (lay === 'A') { range(-1); range(1); if (sz > .5) { block(-1); block(1); } } else if (lay === 'L') { range(-sd); block(-sd); } else huts(-sd);
  // a well, beds of flowers and vegetables, a hedge inside the wall; where one side of the court is open, the kitchen garden lies there
  if (side) { Q.well(sd * (kx + 1), zk + 5, BASE); for (let i = 0; i < 3; i++) g.bed(sd * (kx - .5), zk - 4.5 + i * 3.6, 5.5, 2, 10); g.bed(-sd * 8.6, zg - 3.7, 4, 2, 12); }
  else { if (TK) Q.well(-sd * (kx + 1.5), zg - 4.6, BASE); g.bed(sd * 7.4, zg - 3.7, 4, 2, 12); }
  g.bed(-sd * (kx - 7.2), zk + 1, 2.4, 3, 8); for (let x = 4.4; x < yw - 1.5; x += 2.6) for (const s of [-1, 1]) g.plant('bush', s * x, zg - 1.5, .9);
  if (tk) for (const s of [-1, 1]) g.plant(tk, s * (yw - 2.6), zg - 4, 1.1).plant(tk, s * (yw - 2.4), zbH + 1, 1.1);
  // water where the land or the words of the row give it: a river behind the hall, or a pond
  let s4, t4; const live = 'The members of an ashram typically live in small rooms with a verandah, eat plain vegetarian meals together and share the work of the kitchen and the garden. Many ashrams take guests for a few days or weeks, who are expected to follow the routine of the house.';
  if (river) { const wz = zbH - 10; g.river(wz, 46).path([[px, fzH + 1], [px, wz + 3.2]], 2.2, WAY).keep(px, wz + 1.9, 6); Pv.box(px, 0, wz + 1.9, 10, .12, 2.6, st.pave); Q.lamp(px - sd * 4.2, wz + 1.1, 3.4).lamp(px + sd * 4.2, wz + 1.1, 3.4).bench(px - sd * 7, wz + 2.3, PI); s4 = g.at(px + sd * 1.6, wz + 4.8, px - sd * 12, wz - 14, .5); t4 = ['The river', 'Many ashrams stand beside a river: the day there often begins with a bath at the bank before dawn and ends with lamps set afloat at dusk. ' + live]; }
  else if (pond) { const pr = 6.5 + 2 * sz, pz = zbH - 5 - pr; g.lake(px + sd * .4, pz, pr, { reeds: 8, lilies: 6 }).path([[px, fzH + 1], [px, zbH - 3.5]], 2.2, WAY); Q.bench(px - sd * 3.2, zbH - 2.6, PI); s4 = g.at(px, zbH - 3.2, px + sd * 2, pz - pr, .5); t4 = ['The pond', 'Where the land has water an ashram often keeps a pond: for bathing before the morning prayer, for the garden and often for lotus flowers. ' + live]; }
  else if (side) { s4 = g.at(sd * (kx + 4.6), zt - 10, -sd * kx, zt - 3, 2); t4 = ['The garden', 'An ashram often grows some of its own food: beds of vegetables and flowers, a few fruit trees and a well are part of the place, and work in them is part of the day. ' + live]; }
  else { s4 = view(g, sd * 1.2, zk + kl / 2 + 4.5, sd * (kx - 3.25), zk - 1, (two ? 5.9 : 3.1) + 1.7, { lo: 2, hi: 9 }); t4 = ['The rooms', live]; }
  const wS = wedge(0, zS, 0, zt, 34, zS - fzH);
  g.trees(10, yw + 6, R - 6, { ok: wS }).trees(Math.round(12 + 6 * sz), R - 6, R + 24).scatter('bush', 8, yw + 3, R - 4, { ok: wS }).birds(5, { y: 16, z: zt }); Q.done();
  const kind = satra ? 'A satra is a monastery of the Vaishnava tradition of Assam: monks live in rows of rooms round a large prayer hall, and many satras are known for their dance, music and masks. ' : math ? 'A math is a monastery, usually the seat of an order of monks and of its teacher. ' : '';
  // the tree is looked at from more than thirteen metres away and well clear of the rooms; the hall from its plinth, between two pillars
  const x2 = side ? tx + sd * 9.5 : sd * (kx - 8.6), z2 = side ? zt + 10 : zt + Math.sqrt(13.6 * 13.6 - (kx - 8.6) * (kx - 8.6)), x3 = np % 2 ? 0 : sd * bw / 2;
  return {
    R, ground: set.ground, ...(satra ? { label: 'satra (monastery of Assam)' } : math ? { label: 'math (monastery)' } : {}),
    ...g.stops([g.at(-sd * 3.2, zg - 2.6, -sd * kx * (side ? 1 : .5), zk, 2.4), g.at(x2, z2, side ? tx : -sd * 2.5, zt, 4.6), g.at(x3, fzH + .75, x3 * .6, zbH, y0 + 1.3), s4], g.at(0, zS, side ? sd * 1.2 : 0, zt, 4.4)),
    see: g.tell(['The court', ['The tree', kind + 'An ashram is a retreat where a teacher and a small community live simply, usually away from the town. Its heart is often not a building but a tree: a platform is built round the trunk, and in its shade people sit to meditate, to read or to listen, as pupils in India have traditionally sat before a teacher.'],
      ['The hall', 'The hall is typically plain: a floor with mats, open on one side to the air, where the community gathers before dawn and again at dusk to pray, to chant or to sit in silence. This model shows no image and no emblem, since ashrams belong to many traditions; a real hall usually has a shrine or the picture of its teacher at one end. Shoes are left outside, and visitors are expected to dress modestly and to keep their voices low.'], t4])
  };
}

export const ARCH = { church, mosque, dargah, gurdwara, synagogue, ashram };

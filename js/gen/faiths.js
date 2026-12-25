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
// the curve of an arch from its right springing over the crown to its left: 'p' the pointed arch of Indian mosques, 'g' the two-centred
// Gothic arch, 'r' round, 'f' a flat lintel. ow wide, oh to the crown, sp: height of the jambs
function archPts(kind, ow, oh, sp) {
  const a = ow / 2, L = [];
  if (kind === 'f') return [[a, oh], [-a, oh]];
  if (kind === 'r') { const s0 = sp ?? Math.max(0, oh - a); for (let i = 0; i <= 10; i++) { const t = i / 10 * PI; L.push([a * Math.cos(t), s0 + (oh - s0) * Math.sin(t)]); } return L; }
  if (kind === 'g') { const s0 = Math.min(sp ?? oh * .56, oh - a * 1.02), h = oh - s0, r = (a * a + h * h) / (2 * a), th = Math.asin(Math.min(1, h / r)); for (let i = 0; i <= 6; i++) { const t = i / 6 * th; L.push([a - r + r * Math.cos(t), s0 + r * Math.sin(t)]); } for (let i = 5; i >= 0; i--) L.push([-L[i][0], L[i][1]]); return L; }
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
    const lo = 2.25, hi = 2.85, o = .35, P = tx ? [[x - w / 2 - o, lo, z + d / 2 + o], [x + w / 2 + o, lo, z + d / 2 + o], [x + w / 2 + o, hi, z - d / 2 - o], [x - w / 2 - o, hi, z - d / 2 - o]] : side > 0 ? [[x + w / 2 + o, lo, z + d / 2 + o], [x + w / 2 + o, lo, z - d / 2 - o], [x - w / 2 - o, hi, z - d / 2 - o], [x - w / 2 - o, hi, z + d / 2 + o]] : [[x - w / 2 - o, lo, z - d / 2 - o], [x - w / 2 - o, lo, z + d / 2 + o], [x + w / 2 + o, hi, z + d / 2 + o], [x + w / 2 + o, hi, z - d / 2 - o]];
    S.poly(P, cloth); S.poly(P.slice().reverse().map(q => [q[0], q[1] - .04, q[2]]), dk(cloth, .3));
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

// ---- church ----
const STAIN = ['#d9655a', '#5f8fc4', '#e9c45a', '#69a877', '#b37fc0'];
// The body of a church behind its front wall: side walls with windows, the end wall, a floor, a ceiling, pews either side of an aisle and
// a bare altar with a plain cross. The nave runs from z = zf back to zb, nw wide and nh high, on a floor at y. M: the collector of its walls.
function nave(Q, M, zf, zb, nw, nh, y, C, L, o = {}) {
  const { S, Gl, Pv, k } = Q, t = .6, zc = (zf + zb) / 2, nl = zf - zb, a = nw / 2 - t, wk = o.wk || 'r', n = Math.max(2, Math.round(nl / 4.2)), ww = o.ww || 1, wh = o.wh || nh * .34, wv = y + nh * .36;
  for (const s of [-1, 1]) {
    M.box(s * (nw / 2 - t / 2), y, zc, t, nh, nl, C); k.block(s * (nw / 2 - t / 2), zc, t, nl, 0, 60); const Fo = face(S, s * nw / 2, zc, s * PI / 2), Fi = face(Gl, s * a, zc, -s * PI / 2);
    for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * nl / n; Fo.win(u, wv, ww, wh, wk, GLASS, L, o.shut ? { shut: o.shut } : { bars: 1 }); Fi.panel(u, wv, ww, wh, wk, o.stain ? '#f1ead2' : '#e4eced', .03); if (o.stain) for (let q = 0; q < 3; q++) Fi.rect(u, wv + wh * (.06 + q * .17), ww * .7, wh * .13, mix(STAIN[(i + q * 2 + (s > 0 ? 1 : 0)) % 5], '#ffffff', .25), .05); }
    for (let i = 0; i <= n; i++) { const z = zb + i * nl / n; if (o.butt) M.box(s * (nw / 2 + .3), y, z, .6, nh * .7, .6, C).box(s * (nw / 2 + .16), y + nh * .7, z, .32, nh * .2, .5, C); else S.box(s * (nw / 2 + .07), y, z, .14, nh, .5, L); }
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
  if (o.east) { const Fg = face(Gl, 0, zb + t, 0), ew = Math.min(2.6, a * .8), eh = nh * .46, ev = y + nh * .42; Fb.panel(0, ev - .14, ew + .4, eh + .34, wk, L, .03); Fg.panel(0, ev, ew, eh, wk, '#f1ead2', .06); for (let q = 0; q < 3; q++) for (const u of [-1, 0, 1]) Fg.rect(u * ew * .3, ev + eh * (.06 + q * .18), ew * .22, eh * .14, mix(STAIN[(q + u + 4) % 5], '#ffffff', .2), .08); cross(S, 0, y + 1.5, zb + t + .14, Math.min(ch, ev - y - 1.7), WOOD, .14); }
  else { Fb.panel(0, y + .9, 3.2, nh * .64, wk, o.rer || mix(C, L, .5), .04); cross(S, 0, y + 1.7, zb + t + .16, ch, WOOD, .16); }
  k.light(0, y + nh * .62, zc - nl * .22, '#ffdcae', 30, nl * .8 + 6); return zc;
}
const GOTHIC = ['gothic', 'neo gothic', 'anglican', 'presbyterian', 'methodist', 'baptist', 'lutheran', 'wesleyan', 'scottish', 'scots', 'kirk', 'garrison', 'cantonment', 'csi', 'cni'];
const CH_IN = 'Inside, the nave is usually one long room with rows of benches facing the altar at the far end. The altar of this model is left bare: a table, two candles and a plain cross. In a real church, dress modestly and keep quiet, above all while a service is on.';
function church(k, p, g) {
  const stn = p.st || '', chapel = words('chapel|chappel|capela|capella').test(clean(g.row.name)) && !g.has('cathedral', 'basilica'), grand = g.has('cathedral', 'basilica');
  const port = !g.has(...GOTHIC) && (g.has('portuguese', 'baroque') || g.style.key === 'kerala' || stn === 'Goa' || /Daman/.test(stn) || (stn === 'Karnataka' && p.lon < 75.15 && p.lat < 15) || (stn === 'Maharashtra' && p.lon < 73.25) || (stn === 'Tamil Nadu' && p.lat < 9.3 && g.set.coast));
  return (port ? churchPort : churchGothic)(k, p, g, chapel, clamp(chapel ? g.size * .3 : g.size + (grand ? .35 : 0), 0, 1));
}
// the whitewashed church of Goa, Kerala and the west coast: a tall front built up in tiers under a gable, bell towers or none, a long tiled
// nave, a cross on a stepped base in the forecourt
function churchPort(k, p, g, chapel, sz) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S, Au, Gl } = Q, sd = g.chance(.5) ? 1 : -1, c1 = g.chance(.4), c2 = g.chance(.55), ker = st.key === 'kerala', f = chapel ? .7 : 1;
  const nw = (9 + 5 * sz) * f, nl = (20 + 14 * sz) * (chapel ? .55 : 1), nh = (7 + 4 * sz) * f, rise = nw * .3, y0 = .45, PL = g.pick(['#fbf6ea', '#fbf6ea', '#e6cf9c', '#cdd9dc']), BASE = ker ? st.stone : '#9c6248', RC = g.snow ? mix(st.roof, SNOW, .8) : st.roof, SH = g.pick(['#4a3526', '#3f5d63', '#6b4a30']), NICHE = dk(WHITE, .13);
  const twin = !chapel && (sz > .55 || (sz > .3 && c1)), one = !chapel && !twin && sz > .12 && c2, tws = twin ? [-1, 1] : one ? [sd] : [], tw = 3.4 + 1.4 * sz, cw = nw + 1, h1 = (4.4 + 1.2 * sz) * (chapel ? .8 : 1), h2 = nh + .7, h3 = nh + rise + .9, pr = 1.2 + .6 * sz, bw = cw * .52, th = h2 + 3.4 + 1.2 * sz + (one ? 2.6 : 0);
  const top = y0 + Math.max(h3 + pr + 1.7, tws.length ? th + tw * .8 + 1.6 : 0), R = Math.round(58 + 16 * sz), dS0 = 3.7 + top * 1.15, zgo = Math.max(chapel ? 9.6 : 11.5, dS0 - 7.5), dS = Math.max(dS0, zgo + 6.5), fz = R - 14 - dS, zf = fz - .7, zb = zf - nl, dw = chapel ? 2.2 : 2.5, dh = h1 - .9, hw = cw / 2 + (tws.length ? tw : 0) + 1.2, zg = fz + zgo, yw = hw + 15, yd = zg - zb + 18;
  // the ground: a lane to the gate of a low white wall, a paved forecourt, a plinth of three steps under the whole church
  g.path([[0, R - 5], [0, zg + .5]], 3.4).pave(0, (zg + fz + 3) / 2, Math.min(2 * yw - 4, cw + 16), zg - fz - 3 + .4); const gate = Q.yard(0, zg - yd / 2, 2 * yw, yd, 1.15, WHITE, 4.6, { M: S, cap: BASE });
  for (const s of [-1, 1]) { S.box(s * 2.75, 0, zg, .9, 2.3, .9, WHITE).box(s * 2.75, 2.3, zg, 1.1, .16, 1.1, BASE).post(s * 2.75, 2.46, zg, .5, .6, WHITE, .02, 4, PI / 4); k.block(s * 2.75, zg, .9, .9, 0, 3); }
  const sxc = -sd * (nw / 2 + 2 * f), szc = zb + 4.2 * f; W.box(0, 0, (fz + 3 + zb - 5.6) / 2, 2 * hw, y0, fz + 3 - zb + 5.6, BASE).box(sxc, 0, szc, 4 * f + 1.4, y0, 6.4 * f + 1.4, BASE); k.floor(0, (fz + 3 + zb - 5.6) / 2, 2 * hw, fz + 3 - zb + 5.6, y0).floor(sxc, szc, 4 * f + 1.4, 6.4 * f + 1.4, y0); Q.steps(0, fz + 3.72, cw * .62, 0, y0, 'S', BASE, .72);
  // the front: three tiers between cornices, scrolls either side of the gable, a round window, a cross on top
  const e = (cw - bw) / 2, sc = [1, 2, 3, 4, 5].map(i => [cw / 2 - e * Math.sin(i / 5 * PI / 2), h3 - (h3 - h2) * Math.cos(i / 5 * PI / 2)]);
  pierce(S, 0, y0, fz - .35, 0, cw, h2, .7, WHITE, [[0, 0, dw, dh, 'r']], [...sc, [0, h3 + pr], ...sc.slice().reverse().map(([u, v]) => [-u, v])]); pierce(S, 0, y0, fz + .06, 0, dw + 1, dh + .7, .12, PL, [[0, 0, dw, dh, 'r']]);
  for (const s of [-1, 1]) k.block(s * (dw / 2 + (cw - dw) / 4), fz - .35, (cw - dw) / 2, .7, 0, 60);
  const F = face(S, 0, fz, 0), wide = cw > 8.6, pu = wide ? [cw / 2 - .32, cw / 4 + .2] : [cw / 2 - .32], su = (cw / 2 - .32 + cw / 4 + .2) / 2;
  for (const s of [-1, 1]) for (const u of pu) { F.box(s * u, y0, .5, h1, .16, PL); F.box(s * u, y0 + h1 + .28, .46, h2 - h1 - .28, .14, PL); }
  F.box(0, y0 + h1, cw + .5, .28, .36, PL).box(0, y0 + h2, cw + .5, .28, .36, PL).box(0, y0 + h3, bw + .4, .22, .3, PL); F.win(0, y0 + h1 + .95, 1.3 * f, (h2 - h1 - .28) * .58, 'r', GLASS, PL, { bars: 1 });
  if (wide) for (const s of [-1, 1]) { F.panel(s * su, y0 + h1 + 1.05, .95, (h2 - h1) * .46, 'r', NICHE, .05); F.panel(s * su, y0 + .55, 1.05, h1 * .52, 'r', NICHE, .05); }
  const oy = y0 + h2 + (h3 - h2) * .5 + .15; F.disc(0, oy, .68 * f, PL, .04).disc(0, oy, .48 * f, GLASS, .08);
  for (const s of [-1, 1]) { S.post(s * (bw / 2 - .1), y0 + h3 + .22, fz - .35, .2, .8, PL, .12, 4, PI / 4).post(s * (bw / 2 - .1), y0 + h3 + 1.02, fz - .35, .24, .45, PL, .01, 4, PI / 4); if (!tws.includes(s)) S.post(s * (cw / 2 - .3), y0 + h2 + .28, fz - .35, .22, .9, PL, .14, 4, PI / 4).post(s * (cw / 2 - .3), y0 + h2 + 1.18, fz - .35, .26, .5, PL, .01, 4, PI / 4); }
  cross(S, 0, y0 + h3 + pr - .06, fz - .35, 1.7, PL, .22);
  // bell towers: square, in stages, with open arches at the top under a small dome (a tiled pyramid in Kerala)
  for (const s of tws) {
    const tx = s * (cw / 2 + tw / 2 - .04), tz = fz - tw / 2 + .12; S.box(tx, y0, tz, tw, th, tw, WHITE); for (const h of one ? [h1, h2, th - 3.4 - 1.2 * sz, th] : [h1, h2, th]) S.box(tx, y0 + h, tz, tw + .44, .28, tw + .44, PL); k.block(tx, tz, tw, tw, 0, 60);
    for (let q = 0; q < 4; q++) { if (q === (s > 0 ? 3 : 1)) continue; const Ft = face(S, tx + Math.sin(q * PI / 2) * tw / 2, tz + Math.cos(q * PI / 2) * tw / 2, q * PI / 2); Ft.panel(0, y0 + th - 3 - 1.1 * sz, tw * .42, 2.5 + sz, 'r', '#2f2a26', .06); if (!q) { Ft.win(0, y0 + h1 + .95, .9, (h2 - h1) * .46, 'r', GLASS, PL, { bars: 1 }); Ft.panel(0, y0 + .55, 1.05, h1 * .52, 'r', NICHE, .05); } }
    let ty = y0 + th + .28; if (ker) { hip(S, tx, ty, tz, tw, tw, tw * .8, RC, .35); ty += tw * .8; } else { S.post(tx, ty, tz, tw * .46, .7, WHITE, tw * .46, 8, PI / 8); ty = dome(S, tx, ty + .7, tz, tw * .43, WHITE, { h: 1.05, n: 12, fin: null }); }
    cross(S, tx, ty - .05, tz, 1.3, PL, .16);
  }
  // the nave: whitewashed walls with shuttered windows under a long tiled roof, a lower chancel behind and a sacristy at its side
  nave(Q, S, zf, zb, nw, nh, y0, WHITE, PL, { shut: SH, floor: '#b98f72', rer: mix(WHITE, PL === '#fbf6ea' ? '#e6cf9c' : PL, .6) });
  gable(S, 0, y0 + nh, (zf + zb) / 2 - .2, nw, nl - .4, rise, RC, true, null, .7); S.poly([[nw / 2, y0 + nh, zb], [-nw / 2, y0 + nh, zb], [0, y0 + nh + rise, zb]], WHITE);
  const cwd = nw * .62, cd = 4.5, chh = nh * .76; S.box(0, y0, zb - cd / 2, cwd, chh, cd, WHITE); gable(S, 0, y0 + chh, zb - cd / 2, cwd, cd, cwd * .3, RC, true, WHITE, .5); k.block(0, zb - cd / 2, cwd, cd, 0, 60); face(S, 0, zb - cd, PI).win(0, y0 + chh * .4, 1, chh * .36, 'r', GLASS, PL, { shut: SH });
  house(Q, sxc, szc, 4 * f, 6.4 * f, 3.1 * f, WHITE, { M: S, y: y0, roof: 'hip', rc: RC, rise: 1.3 * f, ov: .5, door: '', fr: PL, shut: SH, blank: sd > 0 ? 'E' : 'W' });
  // the forecourt: the cross on its steps, lamps, benches, a blank board; in Kerala a brass flagstaff as well
  const cz = fz + Math.min(9.6, 3.72 + (zgo - 3.72) * .52); yardCross(Q, 0, cz, ker ? '#b5b0a6' : WHITE, BASE, (2.4 + .8 * sz) * (chapel ? .8 : 1), chapel ? .75 : 1); Q.lamp(-(cw / 2 + 1.5), fz + 4.4).lamp(cw / 2 + 1.5, fz + 4.4).bench(-(cw / 2 + 5.4), fz + zgo * .62, PI / 2).bench(cw / 2 + 5.4, fz + zgo * .62, -PI / 2).board(sd * 5.6, zg + 2.6, -sd * .35);
  g.bed(-(cw / 2 + 5.4), fz + zgo * .62 - 3.4, 1.5, 3.4, 8).bed(cw / 2 + 5.4, fz + zgo * .62 - 3.4, 1.5, 3.4, 8);
  if (ker) { const mx = -sd * 3.6, mz = fz + 5.2, mh = 8.5 + 3 * sz; S.box(mx, 0, mz, 1.3, .5, 1.3, st.stone); Au.lathe(mx, .5, mz, [[.2, 0], [.13, .3], [.1, mh * .5], [.075, mh], null, [.2, mh], [.24, mh + .12], [.001, mh + .5]], '#c9a13a', 10); for (let i = 1; i < 7; i++) Au.lathe(mx, .5 + mh * i / 7.5, mz, [[.15, 0], [.17, .05], [.15, .1]], '#c9a13a', 10); k.block(mx, mz, 1.3, 1.3, 0, 9); g.keep(mx, mz, 1.4); }
  k.light(0, y0 + 3, fz + 4.5, '#ffd9a0', 12, 14);
  // the priest's house for the larger ones: two floors under a tiled roof, with a verandah towards the church
  const hx = sd * (hw + 8.5); if (sz > .25) house(Q, hx, zb + nl * .45, 8, 13, 6.2, WHITE, { M: S, fl: 2, roof: 'hip', rc: RC, door: sd > 0 ? 'W' : 'E', fr: PL, shut: SH, wk: 'r', ver: sd > 0 ? 'W' : 'E', vd: 2 });
  else Q.well(sd * (hw + 6), zb + nl * .5, BASE);
  for (const s of [-1, 1]) { g.plant(set.trees[0] || 'tree', s * (hw + 6.5), fz + 3.5, 1.1).plant(set.trees[0] || 'tree', s * (yw - 3), zg - 5, 1); Q.pot(s * (dw / 2 + 1.5), fz + 1.4, y0, 1.2); }
  g.trees(Math.round(16 + 10 * sz), 20, R + 26, { z: zb + nl / 2 }).scatter('bush', 10, 14, R - 4, { z: zb }).birds(5, { y: top + 4, z: fz - 6 }); Q.done();
  const sx4 = -sd * (hw + 13), side = (zf + zb) / 2 + 2;
  return {
    R, ground: set.ground, label: chapel ? 'chapel' : ker ? 'Kerala church' : 'church in the Portuguese style',
    ...g.stops([g.at(sd * 3.4, zg - 2.4, -sd * .8, fz, top * .38), g.at(sd * (yw - 4.5), zg - 3.2, 0, fz - 3, top * .36), g.at(0, zf - 1.6, 0, zb, y0 + 2.2), g.at(sx4, side, 0, (zf + zb) / 2 + 3, nh * .75)], g.at(0, R - 14, 0, fz, top * .45)),
    see: g.tell(['The gate', [chapel ? 'The chapel front' : 'The church front', (ker ? 'Old churches of Kerala usually show a tall whitewashed front built up in tiers, with a cross at the top and little or no tower. Many keep a stone cross on a stepped base and a brass flagstaff in the forecourt, as the temples of the region do.' : 'Churches along this coast often follow a fashion the Portuguese brought: a tall whitewashed front built up in tiers under a gable, with the bells in a tower at the side or in a pair of towers. A cross on a stepped base usually stands in the forecourt.') + (chapel ? ' A chapel is a small church, often built for a village, a family or a hilltop, and may be opened only on certain days.' : '')],
      ['Inside', CH_IN], ['The long side', 'Behind the tall front the church itself is usually a long, plain room under a roof of clay tiles. The whitewash is typically renewed after the monsoon, often in time for the yearly feast of the church, when stalls fill the forecourt and a procession goes round it.']])
  };
}
// the stone church of hill stations, old cantonments and cities: a tower or a spire over the door, pointed windows between buttresses, a
// steep roof, a lawn with old graves behind a low wall and a roofed gate
function churchGothic(k, p, g, chapel, sz) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S, Au } = Q, sd = g.chance(.5) ? 1 : -1, c1 = g.chance(.5), c2 = g.chance(.35), c3 = g.chance(.3), f = chapel ? .78 : 1;
  const brick = c3 && ['nagara', 'dravida', 'bengal', 'kalinga'].includes(st.key), C = brick ? '#8a4a38' : ['bengal', 'kalinga', 'assam'].includes(st.key) ? '#cfc3a8' : st.key === 'deccan' ? lt(st.stone, .22) : st.stone, L = brick ? '#e2d6bc' : lt(C, .24);
  const RC0 = ['himalaya', 'tibetan'].includes(st.key) ? st.roof : mix(st.roof, '#565b5f', .6), RC = g.snow ? mix(RC0, SNOW, .82) : RC0;
  const nw = (8.5 + 4.5 * sz) * f, nl = (18 + 14 * sz) * (chapel ? .6 : 1), nh = (6 + 3.5 * sz) * f, rise = nw * .48, y0 = .3;
  const tower = !chapel && (sz > .22 || c2), spire = tower && (c1 || g.has('spire', 'steeple')), big = !chapel && sz > .6, tw = 4.4 + 1.8 * sz, th = 12 + 10 * sz, shh = tw * 1.9 + 2;
  const top = y0 + (tower ? th + (spire ? shh + 1.5 : 2.1) : nh + rise + 3.2), R = Math.round(58 + 16 * sz), D = clamp(top * 1.3, 17, R - 27), zt = R - 14 - D, fz = zt - (tower ? tw - .3 : 0), zf = fz - .6, zb = zf - nl, zc = (zf + zb) / 2;
  const tro = 3.6, tzw = 5.6, ztr = zb + nl * .3, hw = nw / 2 + (big ? tro : 0) + 1.3, cwd = nw * .64, cd = 5, chh = nh * .8, zg = R - 10.6, yw = hw + 14, yd = zg - zb + cd + 12, dwn = tower ? 2.7 : 2.2, dhn = tower ? 3.9 : Math.min(3.1, nh * .6);
  // the ground: a gravel path from a roofed gate in a low stone wall, across a lawn, to a low plinth under the church
  const green = mix(set.grass, '#5f9a3c', set.dry || set.high ? 0 : .35), gravel = mix(st.pave, '#b3a58c', .5);
  g.lawn(0, zg - yd / 2, 2 * yw - 1, yd - 1, green).path([[0, R - 4.5], [0, zt + 1.7]], 2.6, gravel); Q.yard(0, zg - yd / 2, 2 * yw, yd, 1.05, C, 3.7);
  for (const s of [-1, 1]) { for (const q of [-1, 1]) S.box(s * 1.75, 0, zg + q * 1.1, .22, 2.5, .22, WOOD); S.box(s * 1.75, 2.38, zg, .2, .16, 2.9, WOOD).box(s * 1.75, 0, zg, .3, .9, 2.2, C); k.block(s * 1.75, zg, .3, 2.6, 0, 2.6); }
  gable(S, 0, 2.5, zg, 4.3, 3, 1.4, RC, false, dk(WOOD, .1), .4);
  const pz = (zt + 1.6 + zb - cd - .8) / 2, pd = zt + 1.6 - (zb - cd - .8); W.box(0, 0, pz, 2 * hw, y0, pd, dk(C, .08)); k.floor(0, pz, 2 * hw, pd, y0);
  if (tower) {
    // the tower: the door in its foot, a window over it, louvred openings for the bells, then battlements or a spire
    const tzc = (fz + zt) / 2, td = zt - fz, a = tw / 2 - .7, D2 = dk(C, .06), ty = y0 + th + .22;
    pierce(W, 0, y0, zt - .35, 0, tw, th, .7, C, [[0, 0, 2.3, 3.5, 'g']]); W.box(0, y0 + nh * .9, fz + .35, tw, th - nh * .9, .7, C);
    for (const s of [-1, 1]) {
      W.box(s * (tw / 2 - .35), y0, (fz + zt - .7) / 2, .7, th, td - .7, C); k.block(s * (tw / 2 - .35), tzc, .7, td, 0, 60); k.block(s * (1.15 + (tw - 2.3) / 4), zt - .35, (tw - 2.3) / 2, .7, 0, 60);
      W.box(s * (tw / 2 - .3), y0, zt + .45, .8, th * .36, .9, D2).box(s * (tw / 2 - .3), y0 + th * .36, zt + .3, .68, th * .32, .6, D2).box(s * (tw / 2 - .3), y0 + th * .68, zt + .17, .54, th * .2, .34, D2).box(s * (tw / 2 + .45), y0, zt - .45, .9, th * .36, .8, D2).box(s * (tw / 2 + .3), y0 + th * .36, zt - .45, .6, th * .32, .68, D2).box(s * (tw / 2 + .17), y0 + th * .68, zt - .45, .34, th * .2, .54, D2);
      k.block(s * (tw / 2 - .3), zt + .45, .8, .9, 0, 8); k.block(s * (tw / 2 + .45), zt - .45, .9, .8, 0, 8);
    }
    S.poly([[-a, y0 + 4.5, fz], [a, y0 + 4.5, fz], [a, y0 + 4.5, zt - .7], [-a, y0 + 4.5, zt - .7]], '#4a3a2c'); for (const h of [th * .36, th * .68, th]) S.box(0, y0 + h, tzc, tw + .36, .22, td + .36, L);
    for (let q = 0; q < 4; q++) {
      const Ft = face(S, Math.sin(q * PI / 2) * tw / 2, tzc + Math.cos(q * PI / 2) * td / 2, q * PI / 2), b = q % 2 ? td : tw; for (const u of [-1, 1]) Ft.win(u * b * .18, y0 + th * .68 + .7, b * .2, th * .23, 'g', '#2f2a26', L, { slats: 6, sill: false });
      if (q !== 2) Ft.win(0, y0 + th * .36 + .8, b * (q ? .2 : .3), th * .2, 'g', GLASS, L, { bars: 1 }); if (!spire) for (const u of [-1, 0, 1]) Ft.box(u * b * .32, ty, b * .2, .7, .36, C, -.36);
    }
    for (const u of [-1, 1]) for (const v of [-1, 1]) S.post(u * (tw / 2 - .25), ty, tzc + v * (td / 2 - .25), .3, 1.9, L, .02, 4, PI / 4);
    if (spire) { S.post(0, ty, tzc, tw * .5, shh, RC, .05, 8, PI / 8); cross(Au, 0, ty + shh - .15, tzc, 1.5, GOLD, .1); }
  } else {
    // no tower: a porch before the door, a window in the gable and a small arch for the bell on top of it
    for (const s of [-1, 1]) { W.box(s * 1.55, y0, fz + 1.3, .35, 2.3, 2.6, C); k.block(s * 1.55, fz + 1.3, .35, 2.6, 0, 4); S.box(s * 1.55, y0 + 2.3, fz + 1.3, .3, .14, 2.9, WOOD); }
    gable(S, 0, y0 + 2.44, fz + 1.35, 3.45, 2.7, 1.35, RC, true, null, .35); face(S, 0, fz, 0).win(0, y0 + 4.5 * f, 1.2 * f, 2.1 * f, 'g', GLASS, L, { bars: 1 });
    const by = y0 + nh + rise - .3; pierce(W, 0, by, fz - .3, 0, 1.7, 1.9, .5, C, [[0, .45, .75, 1.05, 'g']], [[0, 2.5]]); S.lathe(0, by + .95, fz - .3, [[.27, 0], [.23, .2], [.1, .4], [.04, .5]], '#5a4a32', 8); cross(S, 0, by + 2.45, fz - .3, 1.1, L, .12);
  }
  pierce(W, 0, y0, fz - .3, 0, nw, nh, .6, C, [[0, 0, dwn, dhn, 'g']], [[0, nh + rise]]); for (const s of [-1, 1]) k.block(s * (dwn / 2 + (nw - dwn) / 4), fz - .3, (nw - dwn) / 2, .6, 0, 60);
  // the nave between its buttresses, the chancel behind it and, for the larger ones, an arm on either side
  nave(Q, W, zf, zb, nw, nh, y0, C, L, { wk: 'g', ww: .95, wh: nh * .44, butt: 1, stain: 1, east: 1, floor: '#a59a8a', ceil: '#4a3a2c' });
  gable(S, 0, y0 + nh, zc - .1, nw, nl - .2, rise, RC, true, null, .5); W.poly([[nw / 2, y0 + nh, zb], [-nw / 2, y0 + nh, zb], [0, y0 + nh + rise, zb]], C); S.box(0, y0 + nh + rise - .06, zc - .1, .22, .14, nl + .6, dk(RC, .25));
  W.box(0, y0, zb - cd / 2, cwd, chh, cd, C); gable(S, 0, y0 + chh, zb - cd / 2, cwd, cd, cwd * .48, RC, true, C, .4); k.block(0, zb - cd / 2, cwd, cd, 0, 60); face(S, 0, zb - cd, PI).win(0, y0 + chh * .28, cwd * .34, chh * .58, 'g', GLASS, L, { bars: 1 });
  for (const s of [-1, 1]) { face(S, s * cwd / 2, zb - cd / 2, s * PI / 2).win(0, y0 + chh * .36, .8, chh * .42, 'g', GLASS, L, { bars: 1 }); if (!big) continue;
    const tx = s * (nw / 2 + tro / 2), ex = s * (nw / 2 + tro), E = [[ex, y0 + nh, ztr + tzw / 2], [ex, y0 + nh, ztr - tzw / 2], [ex, y0 + nh + tzw * .48, ztr]]; W.box(tx, y0, ztr, tro, nh, tzw, C); gable(S, tx - s * .5, y0 + nh, ztr, tro + 1, tzw, tzw * .48, RC, false, null, .4); W.poly(s > 0 ? E : E.reverse(), C);
    face(S, ex, ztr, s * PI / 2).win(0, y0 + nh * .3, 1.3, nh * .5, 'g', GLASS, L, { bars: 1 }); k.block(tx, ztr, tro, tzw, 0, 60); }
  // the churchyard: blank stones in the grass on one side, benches and flower beds by the path, a house for the priest by the larger ones
  const GS = ['#9a968c', '#8a8a84', '#aaa397'];
  for (let i = 0, n = 7 + Math.round(8 * sz); i < n; i++) { const x = -sd * (hw + 2.6 + (i % 3) * 3 + g.rg(-.4, .4)), z = zt - 3 - Math.floor(i / 3) * 3.6 + g.rg(-.5, .5), c = g.pick(GS), kind = g.ri(0, 2), r = g.r();
    if (kind === 0) S.box(x, 0, z, .7, .85 + r * .3, .14, c); else if (kind === 1) { S.box(x, 0, z, .62, .3, .4, c); cross(S, x, .3, z, .95, c, .11); } else S.box(x, 0, z, .9, .2, 1.9, c); k.block(x, z, .9, kind === 2 ? 1.9 : .4, 0, 1.2); g.keep(x, z, 1); }
  Q.bench(sd * 3.6, zt + 6.5, -sd * PI / 2).bench(-sd * 3.6, zt + 9.5, sd * PI / 2).lamp(sd * 2.2, zt + 2.4, 3.6).board(-sd * 4.8, zg + 2.3, sd * .3); k.light(0, y0 + 3, zt + 4, '#ffd9a0', 12, 14);
  for (let z = zt + 13, i = 0; z < zt + D - 7; z += 12, i++) Q.lamp((i % 2 ? sd : -sd) * 2.2, z, 3.6);
  g.bed(sd * 3.5, zt + 9.8, 1.4, 4.4, 9).bed(-sd * 3.5, zt + 5.2, 1.4, 4.4, 9).plant('cypress', -5.6, zt + 9, 1.1).plant('cypress', 5.6, zt + 9, 1.1); if (D > 26) g.avenue(0, zt + 18, zg - 8, 9.5, { half: 8.5 });
  if (sz > .4) house(Q, sd * (hw + 8.5), zb + 5, 8.5, 11, 5.8, mix(st.plaster, C, .25), { fl: 2, roof: 'gable', turn: 1, rc: RC, door: sd > 0 ? 'W' : 'E', bay: 2.8 });
  g.trees(Math.round(18 + 10 * sz), 20, R + 26, { z: zc }).scatter('bush', 10, 16, R - 4, { z: zc }).birds(5, { y: top + 4, z: fz - 6 }); Q.done();
  const d2 = top * .9 + 8;
  return {
    R, ground: set.ground, label: chapel ? 'chapel' : 'church in the Gothic style',
    ...g.stops([g.at(sd * 4.6, zg + 5.4, -sd, zg - 10, 4.6 + top * .05), g.at(sd * Math.min(yw - 3, d2 * .64), zt + d2 * .77, 0, fz - 3, top * .4), g.at(0, zf - 1.6, 0, zb, y0 + 2.2), g.at(-sd * (hw + 12), zc + 1, 0, zc, nh * .8)], g.at(0, R - 14, 0, zt, top * .42)),
    see: g.tell(['The gate', [chapel ? 'The chapel' : tower ? 'The tower' : 'The front', 'Churches built in British times usually copy the Gothic churches of Europe: pointed arches, buttresses along the walls, a steep roof and, where money allowed, a tower or a spire over the door. Hill stations, old cantonments and the older quarters of the cities often have one, typically set in a lawn behind a low wall with a roofed gate.' + (chapel ? ' A chapel is a small church, often built for a school, a hospital or a village, with room for a few dozen people.' : '')],
      ['Inside', CH_IN + ' The coloured glass here shows plain panes, not pictures.'], ['The churchyard', 'The lawn round an old station church is often its graveyard too, with stones that go back many generations. The stones of this model are blank: this map does not know who lies in the real one.']])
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
const MQ_HALL = 'The prayer hall is typically a room with an open front and little in it: mats or carpets in rows, and in the far wall a niche, the mihrab, which marks the direction of Mecca that everyone faces in prayer. Steps beside it usually lead up to a pulpit for the Friday sermon. A mosque shows no pictures of people. The walls of this model are left plain, where a real one often carries verses in fine lettering.';
// the mosque of the plains: a walled court with water for washing, the prayer hall across its far side under domes, two minarets, a gate
// on steps. imam: an imambara instead, a wide hall of many arches without minarets
function mosqueCourt(k, p, g, sz, imam) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S, Au, Gl, Pv } = Q, sd = g.chance(.5) ? 1 : -1, c1 = g.chance(.5), c2 = g.chance(.5), pk = g.ri(0, 3), CARPET = g.pick(['#7c2f2b', '#2f5f4a', '#7a5a2e']), key = st.key;
  const ben = ['bengal', 'assam', 'kalinga'].includes(key), mar = key === 'maru', dec = key === 'deccan' || key === 'dravida', big = sz >= .62, mid = !big && sz >= .3, old = big || imam || (mid && c2), jama = g.has('jama', 'jami', 'jamia', 'juma', 'jumma');
  const PAINT = ['#2f7d5a', '#2a7f86', '#3d8a4f', '#3a6f9a'][pk], C = !old ? WHITE : imam ? '#e6d7b4' : ben ? '#a85540' : mar ? st.stone : dec ? '#dccfb2' : '#a5503a', M = old && !dec && !imam ? W : S;
  const TR = !old ? PAINT : imam ? '#f6efdc' : ben ? '#8a4030' : mar ? lt(C, .2) : dec ? '#f3ecd9' : '#efe6d2', DC = !old ? (c1 ? PAINT : '#f4f1e8') : ben ? '#8f8072' : mar ? lt(C, .1) : '#f4f1e8', BASE = dk(mix(st.stone, '#8d867b', .5), .06), NICHE = dk(C, .14);
  const on = ben ? 0 : mar ? .05 : dec ? .2 : .13, dO = { h: ben ? .68 : mar ? .85 : 1, on, pt: ben || mar ? 0 : .12, fin: GOLD, petals: dec ? TR : null };
  const n = imam ? (big ? 7 : 5) : big ? 5 : 3, cw = (15 + 13 * sz) * (imam ? 1.2 : 1), hd = 6 + 3.5 * sz, hh = 5 + 3.5 * sz + (imam ? 2.4 : 0), cd = 13 + 15 * sz, yp = big ? 1.6 + 1.2 * (sz - .62) / .38 : mid ? .9 : .45, wh = big ? 3.6 : mid ? 2.7 : 1.3, t = old ? .7 : .5;
  const mr = .5 + .45 * sz, mh = hh + 6.5 + 7 * sz, gw = big ? 9 : mid ? 6.4 : 5, gh = big ? 10.5 : mid ? 7 : 3.3, gd = big ? 4.4 : mid ? 3.2 : 1, ow = big ? 4.2 : mid ? 3 : 3, oh = big ? 7.4 : mid ? 4.9 : 3.5;
  const run = yp < .5 ? .72 : yp * 1.6, sw = big ? gw + 4 : ow + 2.2, d1 = Math.max(8 + 12 * sz, run + 5.4), total = hd + cd + gd + d1, zb = -total / 2 - 3, fz = zb + hd, zg = fz + cd, zgc = zg + gd / 2, zgo = zg + gd, zf0 = zgo + 1.2, zS = zgo + d1;
  const R = Math.round(56 + 24 * sz), top = yp + (imam ? hh + 3.4 : mh + mr * 4.2), hzc = fz - hd / 2, X = cw / 2 + t / 2, wy = yp + wh, yr = yp + hh + .3;
  // the ground: a path to the steps, a plinth under the court and the hall
  const pc = (zb - .6 + zf0) / 2, pd = zf0 - zb + .6, pw0 = cw + 2 * t + 1; g.path([[0, R - 5], [0, zf0 + run]], big ? 4.4 : 3.2);
  W.box(0, 0, pc, pw0, yp, pd, BASE); k.floor(0, pc, pw0, pd, yp); if (yp > .5) k.block(0, pc, pw0, pd, 0, yp); Q.steps(0, zf0 + run, sw, 0, yp, 'S', BASE, run);
  Pv.poly([[-cw / 2, yp + .04, zg], [cw / 2, yp + .04, zg], [cw / 2, yp + .04, fz], [-cw / 2, yp + .04, fz]], st.pave);
  // the prayer hall: arches open to the court, the middle one in a taller frame; nobody is shown inside
  const bay = (cw - (imam ? 1 : 2.4)) / n, a0 = Math.min(bay - 1, 3 + 1.3 * sz), h0 = hh * (imam ? .56 : .74), a1 = Math.min(bay - 1.1, 2.3 + .9 * sz), h1 = hh * (imam ? .5 : .6), pw = a0 + 2.4, ph = imam ? 1.4 : .6 + 1.2 * sz, opens = [];
  for (let i = 0; i < n; i++) { const m = i === (n - 1) / 2; opens.push([(i - (n - 1) / 2) * bay, 0, m ? a0 : a1, m ? h0 : h1, 'p']); }
  pierce(M, 0, yp, fz - .4, 0, cw + 2 * t, hh, .8, C, opens, [[pw / 2, hh], [pw / 2, hh + ph], [-pw / 2, hh + ph], [-pw / 2, hh]]); pierce(M, 0, yp, fz + .12, 0, pw, hh + ph, .24, C, [[0, 0, a0, h0, 'p']]);
  const Ff = face(S, 0, fz, 0), gap = hh - h1 - .55;
  for (const [u, , a, b] of opens) {
    const e = u ? 0 : .24; pierce(S, u, yp, fz + e + .05, 0, a + .7, b + .55, .1, TR, [[0, 0, a, b, 'p']]); for (const s of [-1, 1]) Ff.disc(u + s * (a / 2 - .05), yp + b + .15, .17, old ? lt(C, .1) : '#f4f1e8', e + .16, 10);
    if (imam) Ff.win(u, yp + hh * .68, Math.min(1.3, a * .45), hh * .2, 'p', DARK, TR, { sill: false }); else if (u && gap > 1.7) for (const q of [-1, 0, 1]) Ff.panel(u + q * a * .36, yp + b + .85, a * .24, gap - 1.05, 'p', NICHE, .05);
  }
  for (const s of [-1, 1]) { M.box(s * X, yp, hzc - .4, t, hh, hd - .8, C); crest(S, s * X, zb, s * X, fz - .8, yr, TR); crest(S, s * (cw / 2 + t), fz - .25, s * pw / 2, fz - .25, yr, TR); }
  M.box(0, yp, zb + t / 2, cw + 2 * t, hh, t, C); S.box(0, yp + hh, hzc, cw + 2 * t + .3, .3, hd + .3, TR); crest(S, -pw / 2 + .2, fz - .1, pw / 2 - .2, fz - .1, yp + hh + ph, TR); k.block(0, hzc, cw + 2 * t, hd, 0, 60);
  const zi = zb + t, ai = cw / 2, Fb = face(S, 0, zi, 0), mhh = Math.min(3.7, hh * .66);
  S.poly([[-ai, yp + .05, fz - .8], [ai, yp + .05, fz - .8], [ai, yp + .05, zi], [-ai, yp + .05, zi]], CARPET).poly([[-ai, yp + hh - .02, zi], [ai, yp + hh - .02, zi], [ai, yp + hh - .02, fz - .8], [-ai, yp + hh - .02, fz - .8]], lt(C, .08));
  for (let z = fz - 1.9; z > zi + .8; z -= 1.25) S.poly([[-ai, yp + .08, z + .04], [ai, yp + .08, z + .04], [ai, yp + .08, z - .04], [-ai, yp + .08, z - .04]], lt(CARPET, .5));
  Fb.panel(0, yp, 2.3, mhh, 'p', old ? TR : lt(PAINT, .55), .05).panel(0, yp, 1.5, mhh * .8, 'p', dk(old ? C : PAINT, .3), .1); for (let i = 0; i < 3; i++) S.box(2.7, yp, zi + 1.5 - i * .42, .85, .3 * (i + 1), .42, WOOD); S.box(2.7, yp, zi + .14, .85, 2, .12, dk(WOOD, .15));
  for (const [u] of opens) { Gl.lathe(u, yp + hh - 1.7, hzc, [[.001, 0], [.15, .08], [.19, .28], [.08, .42]], '#ffd98a', 6); S.rod([u, yp + hh - 1.3, hzc], [u, yp + hh, hzc], .015, IRON, 4); }
  k.light(0, yp + hh * .55, hzc + .5, '#ffdcae', 26, cw * .6 + 8);
  // domes over the hall, minarets at its corners (in Gujarat either side of the middle arch; in Bengal low corner turrets instead)
  const r0 = Math.min(hd * .42, 2.1 + 2.4 * sz);
  if (imam) for (let i = 0; i <= n; i++) kiosk(S, clamp((i - n / 2) * bay, -cw / 2 + .4, cw / 2 - .4), yr, fz - 1.1, 1.5, C, DC, 4, { fin: GOLD, au: Au, on: .1 });
  else if (ben && old) for (const [u] of opens) drumDome(Q, u, yr, hzc, Math.min(bay * .4, hd * .4), C, DC, { ...dO, drum: .5 });
  else { drumDome(Q, 0, yr, hzc, r0, C, DC, dO); if (mid || big || c1) for (const s of [-1, 1]) drumDome(Q, s * bay * (n === 5 ? 1.5 : 1), yr, hzc, r0 * .62, C, DC, dO); }
  if (!imam && !(ben && old)) for (const s of [-1, 1]) minaret(Q, M, s * (mar && old && mid ? pw / 2 + mr * 1.3 : cw / 2 + t - .15), yp, fz - .25, mh, mr, C, { dc: DC, trim: TR, nb: big ? 3 : 2, on, pt: dO.pt });
  else for (const s of [-1, 1]) for (const z of [fz - .3, zb + .3]) { const x = s * (cw / 2 + t - .2); M.post(x, yp, z, .95, hh + 1.2, C, .85, 8, PI / 8); k.block(x, z, 1.9, 1.9, 0, 60); if (imam) kiosk(S, x, yp + hh + 1.2, z, 1.6, C, DC, 8, { fin: GOLD, au: Au, on: .1 }); else dome(S, x, yp + hh + 1.2, z, .9, DC, { ...dO, au: Au, f: .4 }); }
  // the walls of the court and the gate
  for (const s of [-1, 1]) {
    Q.wall(s * X, fz, s * X, zg + t, wy, C, t, M, TR).wall(s * (cw / 2 + t), zg + t / 2, s * gw / 2, zg + t / 2, wy, C, t, M, TR); const cx = s * X, cz = zg + t / 2;
    if (wh > 2) {
      const Fo = face(S, s * (cw / 2 + t), (fz + zg) / 2, s * PI / 2), Fi = face(S, s * cw / 2, (fz + zg) / 2, -s * PI / 2), m = Math.round(cd / 3.4), fl = (cw / 2 + t - gw / 2), m2 = Math.max(1, Math.round(fl / 3.4)), F2 = face(S, s * (cw / 2 + t + gw / 2) / 2, zg + t, 0), F3 = face(S, s * (cw / 2 + gw / 2) / 2, zg, PI);
      for (let i = 0; i < m; i++) { const u = (i + .5 - m / 2) * cd / m; Fo.panel(u, yp + .4, 1.8, wh * .66, 'p', NICHE, .05); Fi.panel(u, yp + .25, 1.8, wh * .7, 'p', NICHE, .05); }
      for (let i = 0; i < m2; i++) { const u = (i + .5 - m2 / 2) * fl / m2; F2.panel(u, yp + .4, 1.8, wh * .66, 'p', NICHE, .05); F3.panel(u, yp + .25, 1.8, wh * .7, 'p', NICHE, .05); }
      crest(S, cx, fz, cx, zg + t, wy + .12, TR); crest(S, s * (cw / 2 + t), cz, s * gw / 2, cz, wy + .12, TR); M.post(cx, 0, cz, .95, wy + 1, C, .85, 8, PI / 8); k.block(cx, cz, 1.9, 1.9, 0, 60);
      if (big) kiosk(S, cx, wy + 1, cz, 1.7, C, DC, 8, { fin: GOLD, au: Au, on, pt: dO.pt }); else dome(S, cx, wy + 1, cz, .9, DC, { ...dO, au: Au, f: .4 });
    } else { M.post(cx, 0, cz, .42, wy + .5, C, .36, 8, PI / 8); dome(S, cx, wy + .5, cz, .44, DC, { ...dO, au: Au, f: .5 }); k.block(cx, cz, .9, .9, 0, 60); }
    k.block(s * (ow / 2 + (gw - ow) / 4 + .3), zgc, (gw - ow) / 2 + .6, gd, 0, 60);
  }
  if (!mid && !big) for (const s of [-1, 1]) { const x = s * (ow / 2 + .5); M.box(x, 0, zgc, 1, yp + gh, 1, C); S.box(x, yp + gh, zgc, 1.2, .16, 1.2, TR).box(x, yp + .9, zgc, 1.07, .12, 1.07, TR); dome(S, x, yp + gh + .16, zgc, .5, DC, { ...dO, au: Au, f: .5 }); }
  else {
    pierce(M, 0, yp, zgc, 0, gw, gh, gd, C, [[0, 0, ow, oh, 'p']], big ? [[gw * .3, gh], [gw * .3, gh + 1.3], [-gw * .3, gh + 1.3], [-gw * .3, gh]] : []);
    for (const [zz, ry] of [[zgo, 0], [zg, PI]]) { pierce(S, 0, yp, zz + (ry ? -.06 : .06), ry, ow + 1.7, oh + 1.25, .1, TR, [[0, 0, ow, oh, 'p']]); const F = face(S, 0, zz, ry), bw = (gw - ow - 1.7) / 2 - .5; if (bw > .6) for (const s of [-1, 1]) for (const v of [.5, gh * .52]) F.panel(s * (gw / 2 + ow / 2 + .85) / 2, yp + v, bw, gh * .34, 'p', NICHE, .05); }
    crest(S, -gw / 2 + .4, zgo - .3, gw / 2 - .4, zgo - .3, yp + gh, TR); if (big) crest(S, -gw * .3 + .3, zgc, gw * .3 - .3, zgc, yp + gh + 1.3, TR);
    for (const s of [-1, 1]) { kiosk(S, s * (gw / 2 - 1), yp + gh, zgc, big ? 1.9 : 1.5, C, DC, 4, { fin: GOLD, au: Au, on, pt: dO.pt }); if (big) { const x = s * (gw / 2 + .5); M.post(x, 0, zgo - .5, .8, yp + gh + 1.6, C, .66, 8, PI / 8); kiosk(S, x, yp + gh + 1.6, zgo - .5, 1.5, C, DC, 8, { fin: GOLD, au: Au, on, pt: dO.pt }); k.block(x, zgo - .5, 1.6, 1.6, 0, 60); } }
  }
  // water for washing, a rack for shoes, pots; outside a tree to sit under and the house of the imam
  const KERB = mix(st.pave, '#ffffff', .25), bs = 4.5 + 4 * sz, tkx = imam || mid || big ? 0 : sd * cw * .27;
  if (imam) Q.basin(0, fz + cd * .58, 3, cd * .42, yp, KERB); else if (mid || big) Q.basin(0, fz + cd * .56, bs, bs, yp, KERB); else Q.basin(tkx, fz + cd * .5, 3.8, 3, yp, KERB);
  const rx = -sd * (gw / 2 + 1.7), rz = zg - .3; for (const v of [.04, .4, .76]) S.box(rx, yp + v, rz, 2, .05, .42, WOOD); for (const s of [-1, 1]) S.box(rx + s * 1, yp, rz, .06, .85, .42, dk(WOOD, .2)); for (let i = 0; i < 5; i++) S.box(rx - .7 + i * .35, yp + (i % 2 ? .45 : .09), rz, .2, .08, .28, ['#3a2c22', '#6b4a30', '#2b2b2b'][i % 3]); k.block(rx, rz, 2, .5, yp, yp + 1);
  for (const s of [-1, 1]) { Q.pot(s * (a0 / 2 + 1.2), fz + .9, yp, 1.1); if (mid || big) Q.lamp(s * (sw / 2 + 1.4), zf0 + run + .6, 3.8); else Q.lamp(s * (gw / 2 + 2.2), zgo + 1.6, 3.8); }
  if (big) for (const s of [-1, 1]) { for (let i = 0; i < 2; i++) Q.stall(s * (sw / 2 + 3.4), zf0 + run + 3 + i * 4.6, -s, ['#c9483a', '#3f7fae', '#d9a93a', '#4f9c6a'][(i * 2 + (s > 0 ? 1 : 0) + pk) % 4], i ? ['#e9e2d0', '#c94f6a', '#3f8f7a', '#d9a93a'] : ['#e0a23a', '#c9483a', '#7fae4f', '#e6d36a'], !!i); for (const z of [zg - 3, zg - 16]) house(Q, s * (cw / 2 + 13), z, 7.5, 9.5, 6.4, mix(st.plaster, '#d9c9a8', .5), { M: S, fl: 2, roof: 'flat', door: s > 0 ? 'W' : 'E', shut: '#5b4630' }); }
  Q.treeSeat(-sd * (cw / 2 + 6), zg - 1.5, BASE, 2.4, 1.2).bench(-sd * (cw / 2 + 6), zg + 3, 0);
  if (!big) house(Q, sd * (cw / 2 + t + 4.8), hzc + 1.5, 6.5, 8.5, 3.5, old ? st.plaster : WHITE, { M: S, roof: 'flat', door: 'S', fr: old ? lt(st.plaster, .2) : PAINT, shut: old ? '#5b4630' : dk(PAINT, .15) });
  g.trees(9, Math.max(cw, total) / 2 + 8, R - 8).trees(Math.round(12 + 8 * sz), R - 8, R + 24).scatter('bush', 8, Math.max(cw, total) / 2 + 4, R - 4).birds(5, { y: top + 4, z: fz }); Q.done();
  const r = {
    R, ground: set.ground,
    ...g.stops([g.at(sd * (cw / 2 + 7), zgo + 6, -sd * 2, fz + cd * .3, yp + hh * .8), g.at(-sd * cw * .24, zg - 2.6, sd * cw * .08, fz, yp + hh * .8), g.at(sd * (imam ? 3.3 : .8), fz + 5, 0, zb, yp + 1.9), g.at(-sd * (cw / 2 - 1.9), fz + cd * .5, sd * cw * .3, hzc, yp + hh + 3)], g.at(0, zS, 0, fz, top * .3)),
    see: g.tell(['The gate', ['The courtyard', imam ? 'An imambara is a hall where Shia Muslims gather, above all in the month of Muharram, to mourn the death of Husain, the grandson of the Prophet, at Karbala. It usually stands at the end of a court like this one, often with a long pool or a garden before it, and a mosque close by.' : MQ_COURT + (jama ? MQ_JAMA : '')],
      imam ? ['The hall', 'Inside, an imambara is typically one long hall with a raised end where models of the tomb of Husain, called tazias, and the banners carried in the Muharram processions are kept. The hall of this model is left empty. Visitors are usually welcome outside the days of mourning; shoes come off at the door.'] : ['The prayer hall', MQ_HALL],
      imam ? ['The parapet', 'The builders of imambaras, most of them the Shia rulers and nobles of the north and the Deccan, liked wide fronts of many arches under a parapet crowded with small domed kiosks. Tall minarets are not usual, since the hall is a place of assembly and not a mosque.'] : ['The minarets', 'The towers are minarets. The call to prayer was once given by voice from their balconies five times a day; today it usually comes from loudspeakers fixed to them. ' + (ben && old ? 'The old mosques of Bengal are usually of brick, with many low domes and corner turrets in place of tall minarets.' : mar ? 'In Gujarat and Rajasthan the old mosques are often of carved yellow or red stone, and the minarets may stand either side of the middle arch.' : dec ? 'In the Deccan and the south the domes often rise from a ring of petals, and the minarets end in small bulb-shaped domes.' : 'Domes over the hall and a pair of minarets became the usual look of a mosque across north India under the sultans and the Mughals; small mosques repeat it in painted plaster.')]])
  };
  if (imam) r.label = 'imambara (Shia assembly hall)'; return r;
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
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S } = Q, sd = g.chance(.5) ? 1 : -1, jama = g.has('jama', 'jami', 'jamia', 'juma', 'jumma'), LAT = '#a8674a', RC = g.snow ? mix('#8a4a35', SNOW, .8) : '#8a4a35', TW = '#5a3b26', TL = '#7c5538';
  const fl = sz > .45 ? 3 : 2, w = 12 + 7 * sz, d = 9.5 + 5.5 * sz, h1 = 3.4, h2 = 2.7, h3 = 2.3, y0 = .6, vd = 2.3, w2 = w - 1.2, d2 = d - 1.2, w3 = w2 - 3, d3 = d2 - 3, wt = fl === 3 ? w3 : w2, dt = fl === 3 ? d3 : d2, yt = y0 + h1 + h2 + (fl === 3 ? h3 : 0), rise = dt * .42, top = yt + rise;
  const R = Math.round(56 + 10 * sz), dS = top * 1.5, zb = -(d + vd + dS) / 2 - 2, zc = zb + d / 2, fz = zb + d, zv = fz + vd, zS = zv + dS, zgate = zv + Math.min(10, dS - 5.5), pw = w + 2 * vd, pdz = d + vd, yw = pw / 2 + 14;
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
  const tx = sd * (pw / 2 + 7.5), tz = zc + 1; g.pond(tx, tz, 8, 10, { kerb: LAT, lilies: 5 }); Q.well(-sd * (pw / 2 + 6), zc + 2, LAT).lamp(-3.6, zv + 2.4, 3.8).lamp(3.6, zv + 2.4, 3.8).bench(-sd * (w / 2 + 1), zv + 5, 0);
  for (const s of [-1, 1]) { Q.pot(s * 2.1, zv + 1.3, 0, 1.1); g.plant('palm', s * (pw / 2 + 3.5), zv + 5.5, 1.1).plant('palm', s * (yw - 3), zgate - 4, 1); }
  g.trees(Math.round(16 + 8 * sz), 22, R + 24).scatter('bush', 8, 16, R - 4).birds(5, { y: top + 5, z: zc }); Q.done();
  return {
    R, ground: set.ground, label: 'mosque in the old style of Kerala',
    ...g.stops([g.at(sd * 1.9, zgate + 3.2, 0, fz, top * .45), g.at(-sd * (w / 2 + 6.5), zv + 6.5, 0, zc, top * .5), g.at(sd * (pw / 2 + 2.2), zc + 8.4, tx, tz, .4), g.at(-sd * (pw / 2 + 9), zb - 4.5, 0, zc, top * .62)], g.at(0, zS, 0, fz, top * .42)),
    see: g.tell(['The gate', ['The front', 'The old mosques of Kerala and the coast near it usually look nothing like those of the north: no dome and no minaret, but a house of laterite and timber under steep tiled roofs, built by the carpenters who built the temples and houses of the same coast. Islam is said to have come here by sea with Arab traders, and its mosques took up the building ways of the land.' + (jama ? MQ_JAMA : '')],
      ['The tank', 'A mosque needs water for washing before prayer. On this coast it is often a tank cut into the laterite, with steps down to the water, in place of the fountain of a northern courtyard. Shoes are left at the steps of the verandah, visitors are expected to dress modestly, and the prayer hall of many mosques is kept for worshippers.'],
      ['The roofs', 'Each floor steps in under its own tiled roof, and small gables under the ridge let the air through. The upper floors are usually of timber, with slatted screens in place of windows; they typically serve as classrooms and take the overflow of the Friday noon prayer. The prayer hall inside is typically a plain room with a niche in the wall that faces Mecca.']])
  };
}
// the timber hall of Kashmir and the hills: square, on a stone plinth, under a roof that climbs in tiers to an open pavilion and a slender
// spire. Returns the height of the tip
function timberHall(Q, x, zc, w, h, y0, sz, RC, o = {}) {
  const { W, S, Au, k, g } = Q, BR = o.brick || '#9a5b44', TW = '#5a4030', TL = '#8f6f4c', ST = o.stone || g.style.stone, fz = zc + w / 2;
  W.box(x, 0, zc + 1.2, w + 2.4, y0, w + 4.8, ST); k.floor(x, zc + 1.2, w + 2.4, w + 4.8, y0); k.block(x, zc + 1.2, w + 2.4, w + 4.8, 0, y0); Q.steps(x, fz + 3.6 + y0 * 1.6, 3.4, 0, y0, 'S', ST, y0 * 1.6);
  W.box(x, y0, zc, w, h, w, BR); k.block(x, zc, w, w, 0, 60); for (const v of [0, h * .52, h - .2]) S.box(x, y0 + v, zc, w + .14, .2, w + .14, TW); for (const a of [-1, 1]) for (const b of [-1, 1]) S.box(x + a * w / 2, y0, zc + b * w / 2, .32, h, .32, TW);
  const m = 2 * Math.round((w / 3.2 - 1) / 2) + 1;
  for (let q = 0; q < 4; q++) { const F = face(S, x + Math.sin(q * PI / 2) * w / 2, zc + Math.cos(q * PI / 2) * w / 2, q * PI / 2); for (let i = 0; i < m; i++) { const u = (i + .5 - m / 2) * w / m; if (!q && i === (m - 1) / 2) F.panel(u, y0, 2.1, 3.05, 'p', TL, .05).panel(u, y0, 1.6, 2.75, 'p', '#4a3526', .09).rect(u, y0, .05, 2.2, '#2f2219', .11); else F.win(u, y0 + h * .2, 1.15, h * .52, 'p', '#33261d', TL, { bars: 1 }); } }
  for (const s of [-1, 1]) S.box(x + s * 1.6, y0, fz + 2.1, .2, 3.1, .2, TW); gable(S, x, y0 + 3.1, fz + 1.15, 3.6, 2.3, .95, RC, true, TW, .3);
  const yA = y0 + h, r1 = w * .2, wd = w * .44, dh = 1.4 + .6 * sz, yD = yA + r1 * .5, r2 = wd * .4, ps = Math.max(2.2, w * .2), yP = yD + dh + .3 + r2 * (1 - ps / wd) - .1, phh = 2.5, sh = 6 + 5 * sz, ov = 1.3, ye = yA - ov * r1 / (w / 2);
  hip(S, x, yA, zc, w, w, r1, RC, ov); S.box(x, yD, zc, wd, dh + .3, wd, TW); for (let q = 0; q < 4; q++) { const F = face(S, x + Math.sin(q * PI / 2) * wd / 2, zc + Math.cos(q * PI / 2) * wd / 2, q * PI / 2); for (const u of [-1, 0, 1]) F.rect(u * wd * .28, yD + r1 * .12 + .45, wd * .16, dh * .5, '#2f2219', .04); }
  hip(S, x, yD + dh + .3, zc, wd, wd, r2, RC, .9); S.box(x, yP, zc, ps + .3, .2, ps + .3, TW); for (const a of [-1, 1]) for (const b of [-1, 1]) S.box(x + a * (ps / 2 - .1), yP + .2, zc + b * (ps / 2 - .1), .16, phh, .16, TW);
  for (const [a, b, ww, dd] of [[0, 1, ps, .08], [0, -1, ps, .08], [1, 0, .08, ps], [-1, 0, .08, ps]]) S.box(x + a * (ps / 2 - .1), yP + .2, zc + b * (ps / 2 - .1), ww, .8, dd, TL);
  const ys = yP + .2 + phh + ps * .2; hip(S, x, yP + .2 + phh, zc, ps, ps, ps * .32, RC, .6); S.post(x, ys, zc, ps * .3, sh, RC, .04, 4, PI / 4); Au.lathe(x, ys + sh - .15, zc, [[.06, 0], [.34, .12], [.07, .5], [.22, .66], [.04, .95], [.001, 1.5]], GOLD, 8);
  for (const a of [-1, 1]) for (const b of [-1, 1]) S.lathe(x + a * (w / 2 + ov - .15), ye - .55, zc + b * (w / 2 + ov - .15), [[.02, 0], [.13, .16], [.1, .42], [.03, .52]], TL, 6);
  return ys + sh + 1.35;
}
const KASHMIR_ROOF = 'In place of a dome the roof climbs in tiers to an open pavilion, from which the call to prayer was once given, and ends in a slender spire. Mosques and the shrines of saints share this outline in the valley. The roofs were once often covered with birch bark and earth, on which flowers grew in spring; today most are of sheet metal.';
function mosqueKashmir(k, p, g, sz) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S } = Q, sd = g.chance(.5) ? 1 : -1, pk = g.ri(0, 2), jama = g.has('jama', 'jami', 'jamia', 'juma', 'jumma'), RC0 = ['#5d7f6b', '#6a6f72', '#8a4a3c'][pk], RC = g.snow ? mix(RC0, SNOW, .85) : RC0, ST = st.stone;
  const w = 11 + 7 * sz, h = 5 + 2.2 * sz, y0 = .9, R = Math.round(56 + 12 * sz), tp = y0 + h + w * .26 + 13.4 + 5.6 * sz, dS = clamp(tp * 1.25, 18, 36), zb = -(w + dS) / 2 - 2, zc = zb + w / 2, fz = zb + w, zS = fz + dS, zgate = zS - 6.5, yw = w / 2 + 15;
  g.lawn(0, (zb - 9 + zgate) / 2, 2 * yw - 1, zgate - zb + 8, mix(set.grass, '#5f9a3c', set.dry || set.high ? 0 : .3)).path([[0, R - 5], [0, fz + 3.6 + y0 * 1.6]], 3, mix(st.pave, '#b3a58c', .4)); Q.yard(0, (zb - 9 + zgate) / 2, 2 * yw, zgate - zb + 9, 1.1, ST, 4.4);
  for (const s of [-1, 1]) { W.box(s * 2.65, 0, zgate, .9, 2.3, .9, ST); hip(S, s * 2.65, 2.3, zgate, .9, .9, .6, RC, .25); k.block(s * 2.65, zgate, .9, .9, 0, 3); }
  const top = timberHall(Q, 0, zc, w, h, y0, sz, RC), tx = sd * (w / 2 + 7.5);
  Q.basin(tx, fz + 4.5, 4.4, 3.2, 0, ST); house(Q, sd * (w / 2 + 8.5), zc + 1, 5.5, 7, 3, '#a8715a', { roof: 'hip', rc: RC, door: 'S', fr: '#8f6f4c', shut: '#5a4030' });
  Q.treeSeat(-sd * (w / 2 + 8.5), fz + 6, ST, 2.6, 1.4).lamp(-3.5, fz + 5.2, 3.6).lamp(3.5, fz + 5.2, 3.6).bench(-sd * 3.4, fz + 11.5, sd * PI / 2); g.bed(-sd * 3.6, fz + 15, 1.4, 4, 8).bed(sd * 3.6, fz + 12, 1.4, 4, 8);
  g.trees(Math.round(16 + 8 * sz), 24, R + 24).scatter('bush', 8, 18, R - 4).birds(5, { y: top + 5, z: zc }); Q.done();
  return {
    R, ground: set.ground, label: 'mosque in the timber style of Kashmir and the hills',
    ...g.stops([g.at(sd * 1.9, zgate + 3.2, 0, fz, top * .42), g.at(sd * (w / 2 + 12.5), fz + 10, 0, zc, top * .4), g.at(sd * 1.2, fz + 10.5, 0, zc, y0 + h * .8), g.at(-sd * (w / 2 + 11), zb - 5, 0, zc, top * .5)], g.at(0, zS, 0, fz, top * .4)),
    see: g.tell(['The gate', ['The tank', 'Before prayer people wash hands, face and feet, so every mosque keeps water close to its door: here a small tank, and in the cold of the hills there is often a room with warm water as well. Shoes come off at the steps, and visitors are expected to dress modestly.' + (jama ? MQ_JAMA : '')],
      ['The hall', 'In Kashmir and the hills around it, mosques were traditionally built of timber and brick: a square hall on a stone plinth, with latticed windows and a porch over the door. Inside, such a hall is typically one room with tall wooden pillars, carpets in rows and a niche in the wall that faces Mecca. A mosque shows no pictures of people.'], ['The roof and the spire', KASHMIR_ROOF]])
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
    ...g.stops([g.at(sd * 3, zg + 5, 0, zw, 3), g.at(-sd * (X - 6), zg - 6, sd * 3, zw, h * .6), g.at(-1.2, zw + 8.6, 1, zw, 2.3), g.at(sd * (X - 3.5), zw + 6.6, -sd * gw * .1, zw, h * .55)], g.at(0, zS, 0, zw, top * .36)),
    see: g.tell(['The gate', ['The ground', 'An idgah is an open ground kept for the prayers of the two Eid festivals, when the gathering is too large for any mosque. For most of the year it lies empty, and is often used as a playing field or for fairs.'],
      ['The niche and the pulpit', 'All an idgah needs is a wall that shows the direction of Mecca. The niche in its middle is the mihrab, which the rows of worshippers face; beside it steps lead up to the pulpit from which the Eid sermon is given. This wall is left plain, where a real one may carry verses in fine lettering.'],
      ['The long wall', 'The wall is typically a single screen of brick or stone with a taller middle, small domes and a turret at each end, and nothing behind it. On the morning of Eid the rows of people fill the ground and often spill into the roads around it.']])
  };
}
function mosque(k, p, g) {
  const nm = clean(g.row.name), sz = clamp(g.size + (g.has('jama', 'jami', 'jamia', 'juma', 'jumma') ? .3 : 0), 0, 1), key = g.style.key, stn = p.st || '';
  if (words('idgah|eidgah|idgaah').test(nm) && !words('masjid|mosque').test(nm)) return idgah(k, p, g, g.size);
  if (words('imambara|imambada|imambargah').test(nm)) return mosqueCourt(k, p, g, sz, true);
  if (key === 'kerala' || (stn === 'Karnataka' && p.lon < 75.15 && p.lat < 15)) return mosqueKerala(k, p, g, sz);
  if (key === 'himalaya' || key === 'tibetan') return mosqueKashmir(k, p, g, sz);
  return mosqueCourt(k, p, g, sz, false);
}

export const ARCH = { church, mosque };

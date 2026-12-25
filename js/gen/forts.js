// Pack of archetype builders: forts, palaces, gates and towers. See js/gen/README.md.
// Every scene here is a typical place of its kind and region, never a likeness: no names, no dates, no writing, blank boards and dials
// without numerals. Flags are left out altogether. A cannon never points at the visitor's way in.
import { T, PI, TAU, Y, dk, lt, mix } from './common.js';

const SNOW = '#eef3f6', DARK = '#2b2520', WOOD = '#6b4a30', IRON = '#34383b';
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sst = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

// ---- one collector = one kit call. Like parts() of common.js, with smooth round shapes, rods between any two points, flat pieces of
// any outline and any three.js geometry. Pieces are only drawn: the builder adds k.block() where they must stop the visitor. ----
const FACE = [[1, 0, 0, [.5, 0, .5, .5, 0, -.5, .5, 1, -.5, .5, 1, .5]], [-1, 0, 0, [-.5, 0, -.5, -.5, 0, .5, -.5, 1, .5, -.5, 1, -.5]], [0, 1, 0, [-.5, 1, .5, .5, 1, .5, .5, 1, -.5, -.5, 1, -.5]],
  [0, -1, 0, [-.5, 0, -.5, .5, 0, -.5, .5, 0, .5, -.5, 0, .5]], [0, 0, 1, [-.5, 0, .5, .5, 0, .5, .5, 1, .5, -.5, 1, .5]], [0, 0, -1, [.5, 0, -.5, -.5, 0, -.5, -.5, 1, -.5, .5, 1, -.5]]];
function mk() {
  const P = [], N = [], C = [], I = [], col = new T.Color(), va = new T.Vector3(), vb = new T.Vector3(); let v = 0;
  const put = (x, y, z, nx, ny, nz) => { P.push(x, y, z); N.push(nx, ny, nz); C.push(col.r, col.g, col.b); return v++; };
  const B = {
    get count() { return v; },
    // a flat piece through the points, given anticlockwise as seen from the side that shows (convex, or star-shaped round its first point);
    // with away, a point the piece must face away from, the order of the points does not matter
    poly(pts, c, away) { col.set(c); const a = pts[0], b = pts[1], d = pts[pts.length - 1]; va.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); vb.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]); va.cross(vb).normalize();
      if (away && va.x * (a[0] - away[0]) + va.y * (a[1] - away[1]) + va.z * (a[2] - away[2]) < 0) { pts = [a, ...pts.slice(1).reverse()]; va.negate(); } const i0 = v; for (const p of pts) put(p[0], p[1], p[2], va.x, va.y, va.z); for (let i = 1; i < pts.length - 1; i++) I.push(i0, i0 + i, i0 + i + 1); return B; },
    // box: x, z centre, y base; ry turns it about its own upright axis
    box(x, y, z, w, h, d, c, ry = 0) { col.set(c); const cs = Math.cos(ry), sn = Math.sin(ry); for (const [nx, ny, nz, q] of FACE) { const i0 = v; for (let i = 0; i < 12; i += 3) { const a = q[i] * w, b = q[i + 2] * d; put(x + a * cs + b * sn, y + q[i + 1] * h, z - a * sn + b * cs, nx * cs + nz * sn, ny, -nx * sn + nz * cs); } I.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3); } return B; },
    // upright post with n flat sides: radius r at the foot, rt at the top; a0 turns it (n = 4, a0 = PI / 4 is a square post)
    post(x, y, z, r, h, c, rt = r, n = 8, a0 = 0) {
      col.set(c); const sl = Math.atan2(r - rt, h), cy = Math.sin(sl), cr = Math.cos(sl);
      for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, b = a0 + (i + 1) / n * TAU, m = (a + b) / 2, nx = Math.cos(m) * cr, nz = -Math.sin(m) * cr, i0 = v; put(x + Math.cos(a) * r, y, z - Math.sin(a) * r, nx, cy, nz); put(x + Math.cos(b) * r, y, z - Math.sin(b) * r, nx, cy, nz); put(x + Math.cos(b) * rt, y + h, z - Math.sin(b) * rt, nx, cy, nz); put(x + Math.cos(a) * rt, y + h, z - Math.sin(a) * rt, nx, cy, nz); I.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3); }
      if (rt > .02) { const i0 = v; for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; put(x + Math.cos(a) * rt, y + h, z - Math.sin(a) * rt, 0, 1, 0); } for (let i = 1; i < n - 1; i++) I.push(i0, i0 + i, i0 + i + 1); }
      return B;
    },
    // a round shape with smooth sides: prof = [[radius, height], ...] from the bottom up. hard: every band keeps its own slope (crisp mouldings)
    lathe(x, y, z, prof, c, n = 14, hard = false, cap = true) {
      col.set(c); const m = prof.length, sn = []; for (let i = 0; i < m - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], l = Math.hypot(dr, dy) || 1; sn.push([dy / l, -dr / l]); }
      const ring = (i, nr, ny) => { const i0 = v; for (let j = 0; j <= n; j++) { const a = j / n * TAU, cs = Math.cos(a), s = Math.sin(a); put(x + cs * prof[i][0], y + prof[i][1], z - s * prof[i][0], cs * nr, ny, -s * nr); } return i0; };
      const band = (a, b) => { for (let j = 0; j < n; j++) I.push(a + j, a + j + 1, b + j + 1, a + j, b + j + 1, b + j); };
      if (hard) for (let i = 0; i < m - 1; i++) band(ring(i, sn[i][0], sn[i][1]), ring(i + 1, sn[i][0], sn[i][1]));
      else { let last = -1; for (let i = 0; i < m; i++) { const p = sn[Math.max(0, i - 1)], q = sn[Math.min(m - 2, i)], l = Math.hypot(p[0] + q[0], p[1] + q[1]) || 1, cur = ring(i, (p[0] + q[0]) / l, (p[1] + q[1]) / l); if (last >= 0) band(last, cur); last = cur; } }
      const top = prof[m - 1]; if (cap && top[0] > .02) { const i0 = v; for (let j = 0; j < n; j++) { const a = j / n * TAU; put(x + Math.cos(a) * top[0], y + top[1], z - Math.sin(a) * top[0], 0, 1, 0); } for (let j = 1; j < n - 1; j++) I.push(i0, i0 + j, i0 + j + 1); }
      return B;
    },
    // a flat round piece lying at height y, seen from above
    disc(x, y, z, r, c, n = 16) { col.set(c); const i0 = v; for (let j = 0; j < n; j++) { const a = j / n * TAU; put(x + Math.cos(a) * r, y, z - Math.sin(a) * r, 0, 1, 0); } for (let j = 1; j < n - 1; j++) I.push(i0, i0 + j, i0 + j + 1); return B; },
    // a round bar from point a to point b (radius r at a, r2 at b), closed at both ends
    rod(a, b, r, c, n = 6, r2 = r) {
      col.set(c); const d = va.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length() || 1; d.multiplyScalar(1 / L); const u = Math.abs(d.y) > .99 ? vb.set(1, 0, 0) : vb.set(d.z, 0, -d.x).normalize(), ux = u.x, uy = u.y, uz = u.z, wx = d.y * uz - d.z * uy, wy = d.z * ux - d.x * uz, wz = d.x * uy - d.y * ux, i0 = v;
      for (let j = 0; j <= n; j++) { const t = j / n * TAU, cs = Math.cos(t), s = Math.sin(t), nx = cs * ux + s * wx, ny = cs * uy + s * wy, nz = cs * uz + s * wz; put(a[0] + nx * r, a[1] + ny * r, a[2] + nz * r, nx, ny, nz); put(b[0] + nx * r2, b[1] + ny * r2, b[2] + nz * r2, nx, ny, nz); }
      for (let j = 0; j < n; j++) { const q = i0 + j * 2; I.push(q, q + 2, q + 3, q, q + 3, q + 1); }
      for (const [e, rr, s] of [[b, r2, 1], [a, r, -1]]) { if (rr < .02) continue; const j0 = v; for (let j = 0; j < n; j++) { const t = j / n * TAU * s, cs = Math.cos(t), sn2 = Math.sin(t); put(e[0] + (cs * ux + sn2 * wx) * rr, e[1] + (cs * uy + sn2 * wy) * rr, e[2] + (cs * uz + sn2 * wz) * rr, d.x * s, d.y * s, d.z * s); } for (let j = 1; j < n - 1; j++) I.push(j0, j0 + j, j0 + j + 1); }
      return B;
    },
    // any three.js geometry that has normals, turned by ry about the upright axis and moved to (x, y, z)
    geo(g, x, y, z, c, ry = 0, s = 1) {
      col.set(c); const cs = Math.cos(ry), sn = Math.sin(ry), p = g.attributes.position, nm = g.attributes.normal, i0 = v; for (let i = 0; i < p.count; i++) { const a = p.getX(i) * s, b = p.getZ(i) * s, na = nm.getX(i), nb = nm.getZ(i); put(x + a * cs + b * sn, y + p.getY(i) * s, z - a * sn + b * cs, na * cs + nb * sn, nm.getY(i), -na * sn + nb * cs); }
      if (g.index) for (let i = 0; i < g.index.count; i++) I.push(i0 + g.index.getX(i)); else for (let i = 0; i < p.count; i++) I.push(i0 + i); return B;
    },
    add(k, m = 'smooth') { if (!v) return k; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return k.add(g, 0, 0, 0, 1, 1, 1, '#ffffff', m); }
  };
  return B;
}

// ---- shapes built from the collector ----
// profile of a dome of radius r: h its height as a share of r, on the swelling of an onion dome
const domeProf = (r, h = 1, on = 0, m = 6) => Array.from({ length: m + 1 }, (_, i) => { const t = i / m, a = t * PI / 2; return [r * Math.max(.001, Math.cos(a) * (1 + on * Math.sin(t * PI) * 1.6)), r * Math.sin(a) * h * (1 + on * t * 1.4)]; });
// a dome with a finial; fin: colour of the finial or null. Returns the height of its top
function dome(B, x, y, z, r, c, o = {}) {
  const h = o.h ?? 1, on = o.on ?? 0, top = r * h * (1 + on * 1.4); B.lathe(x, y, z, domeProf(r, h, on, o.m || 6), c, o.n || 14);
  if (o.fin !== null) { const f = r * (o.f || .32), fc = o.fin || '#d9a93a'; (o.au || B).lathe(x, y + top - r * .05, z, [[f * .34, 0], [f * .4, f * .22], [f * .12, f * .5], [f * .26, f * .78], [f * .1, f * 1.02], [.001, f * 1.7]], fc, 8); }
  return y + top;
}
// a hipped roof over a building w by d whose walls end at height y: the eaves reach ov beyond the walls and hang below y, the ridge runs
// along the longer side (a pyramid over a square). The underside is drawn too.
function roofHip(B, x, y, z, w, d, rise, c, ov = .6) {
  const tz = d > w, m = Math.min(w, d) / 2, sl = rise / m, a = w / 2 + ov, b = d / 2 + ov, r = Math.abs(w - d) / 2, ye = y - ov * sl, E = [[-a, b], [a, b], [a, -b], [-a, -b]].map(([u, q]) => [x + u, ye, z + q]), top = y + rise;
  if (r < .01) for (let i = 0; i < 4; i++) B.poly([E[i], E[(i + 1) % 4], [x, top, z]], c);
  else if (tz) { const R1 = [x, top, z + r], R2 = [x, top, z - r]; B.poly([E[0], E[1], R1], c); B.poly([E[1], E[2], R2, R1], c); B.poly([E[2], E[3], R2], c); B.poly([E[3], E[0], R1, R2], c); }
  else { const R1 = [x - r, top, z], R2 = [x + r, top, z]; B.poly([E[0], E[1], R2, R1], c); B.poly([E[1], E[2], R2], c); B.poly([E[2], E[3], R1, R2], c); B.poly([E[3], E[0], R1], c); }
  B.poly([E[3], E[2], E[1], E[0]], dk(c, .4)); return B;
}
// a pitched roof over a building w by d whose side walls end at height y: ridge along x, or along z with turn. The eaves and the verges reach
// ov beyond the walls; gc is the colour of the two gable walls (null: none are drawn).
function roofGable(B, x, y, z, w, d, rise, c, turn = false, gc = null, ov = .6) {
  const L = (turn ? d : w) / 2, sp = (turn ? w : d) / 2, sl = rise / sp, P = (u, q, e) => turn ? [x + q, y + e, z + u] : [x + u, y + e, z + q], un = dk(c, .4), th = .14;
  for (const s of [1, -1]) { const e0 = P(-(L + ov) * s, (sp + ov) * s, -ov * sl), e1 = P((L + ov) * s, (sp + ov) * s, -ov * sl), r1 = P((L + ov) * s, 0, rise), r0 = P(-(L + ov) * s, 0, rise), q = turn ? [e1, e0, r0, r1] : [e0, e1, r1, r0]; B.poly(q, c); B.poly(q.slice().reverse().map(p => [p[0], p[1] - th, p[2]]), un); }
  if (gc) for (const s of [1, -1]) { const g0 = P(s * L, -sp, 0), g1 = P(s * L, sp, 0), gt = P(s * L, 0, rise), q = s > 0 ? [g1, g0, gt] : [g0, g1, gt]; B.poly(turn ? q.slice().reverse() : q, gc); }
  return B;
}
// the curve of an arch from its right springing over the crown to its left: 'p' pointed, 'r' round, 'c' cusped, 'f' flat lintel. ow wide, oh to the crown, sp: height of the jambs
function archPts(kind, ow, oh, sp) {
  const a = ow / 2, L = [];
  if (kind === 'f') return [[a, oh], [-a, oh]];
  if (kind === 'r') { const s0 = sp ?? Math.max(oh * .3, oh - a); for (let i = 0; i <= 10; i++) { const t = i / 10 * PI; L.push([a * Math.cos(t), s0 + (oh - s0) * Math.sin(t)]); } return L; }
  const s0 = sp ?? oh * .62, cy = s0 + (oh - s0) * .72, n = kind === 'c' ? 12 : 5;
  for (let i = 0; i <= n; i++) { const t = i / n; L.push([a * (1 - t * t), s0 * (1 - t) * (1 - t) + 2 * cy * t * (1 - t) + oh * t * t]); } for (let i = n - 1; i >= 0; i--) L.push([-L[i][0], L[i][1]]);
  if (kind === 'c') return L.map(([u, q], i) => { const s = i / (L.length - 1), f = 1 - .16 * (1 - Math.abs(Math.cos(PI * 6 * s))); return [u * f, s0 + (q - s0) * f]; });
  return L;
}
// a straight wall w wide, h high and t thick, standing on (x, y, z) and facing along ry, with n real arched openings through it.
// o: ow, oh (opening), kind, sp, sill (0: the openings reach the floor), pitch (spacing, default even), c. Returns the centres of the openings along the wall
function arcade(B, x, y, z, ry, w, h, t, n, o = {}) {
  const ow = o.ow || 2, oh = o.oh || h * .7, sill = o.sill || 0, pitch = o.pitch || w / n, s = new T.Shape(), U = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * pitch), curve = archPts(o.kind || 'p', ow, oh, o.sp).map(([u, q]) => [u, q + sill]);
  s.moveTo(-w / 2, 0); if (!sill) for (const u of U) { s.lineTo(u - ow / 2, 0); for (let i = curve.length - 1; i >= 0; i--) s.lineTo(u + curve[i][0], curve[i][1]); s.lineTo(u + ow / 2, 0); }
  s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
  if (sill) for (const u of U) { const q = new T.Path(); q.moveTo(u - ow / 2, sill); q.lineTo(u + ow / 2, sill); for (const [a, b] of curve) q.lineTo(u + a, b); q.lineTo(u - ow / 2, sill); s.holes.push(q); }
  B.geo(new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2), x, y, z, o.c, ry); return U;
}
// a wall face to draw on: (ox, oz) a point on the face, ry the way it looks (0: towards +z, PI / 2: towards +x). u runs to the right
// as you look at the face, v is the height, e the distance in front of it.
function face(B, ox, oz, ry = 0) {
  const fx = Math.sin(ry), fz = Math.cos(ry), rx = fz, rz = -fx, at = (u, v, e = 0) => [ox + rx * u + fx * e, v, oz + rz * u + fz * e];
  const F = {
    B, ry, at,
    rect(u, v, w, h, c, e = .05) { B.poly([at(u - w / 2, v, e), at(u + w / 2, v, e), at(u + w / 2, v + h, e), at(u - w / 2, v + h, e)], c); return F; },
    // a blind arch: a dark flat panel of the given kind standing on (u, v)
    panel(u, v, w, h, kind, c, e = .09, sp) { const L = archPts(kind, w, h, sp), c0 = at(u, v + h * .3, e); for (let i = 0, pts = [[-w / 2, 0], [w / 2, 0], ...L, [-w / 2, 0]]; i < pts.length - 1; i++) B.poly([c0, at(u + pts[i][0], v + pts[i][1], e), at(u + pts[i + 1][0], v + pts[i + 1][1], e)], c); return F; },
    // a window: a pale frame, a dark panel and a sill
    win(u, v, w, h, kind, dark, frame, sill = true) { if (frame) F.rect(u, v - .12, w + .44, h + .4, frame, .04); F.panel(u, v, w, h, kind, dark, .08); if (sill && frame) F.box(u, v - .22, w + .7, .14, .26, frame); return F; },
    box(u, v, w, h, d, c, e = 0) { const p = at(u, v, e + d / 2); B.box(p[0], v, p[2], w, h, d, c, ry); return F; },
    post(u, v, e, r, h, c, rt = r, n = 8, a0 = 0) { const p = at(u, v, e); B.post(p[0], v, p[2], r, h, c, rt, n, a0 + ry); return F; },
    each(u0, u1, n, f) { for (let i = 0; i < n; i++) f(n === 1 ? (u0 + u1) / 2 : u0 + (u1 - u0) * i / (n - 1), i); return F; }
  };
  return F;
}
// one battlement w wide, h high and t thick, turned by ry: pointed, or square with sq
function merlon(B, x, y, z, ry, w, h, t, c, sq) {
  if (sq) return B.box(x, y, z, w, h, t, c, ry);
  const cs = Math.cos(ry), sn = Math.sin(ry), m = h * .62, e = t / 2, P = (u, v, q) => [x + cs * u + sn * q, y + v, z - sn * u + cs * q];
  return B.box(x, y, z, w, m, t, c, ry).poly([P(-w / 2, m, e), P(w / 2, m, e), P(0, h, e)], c).poly([P(w / 2, m, -e), P(-w / 2, m, -e), P(0, h, -e)], c).poly([P(-w / 2, m, e), P(0, h, e), P(0, h, -e), P(-w / 2, m, -e)], c).poly([P(w / 2, m, e), P(w / 2, m, -e), P(0, h, -e), P(0, h, e)], c);
}
// a row of battlements along a straight line. o: s (scale), h, t, flat (square ones)
function merlons(B, x1, z1, x2, z2, y, c, o = {}) {
  const L = Math.hypot(x2 - x1, z2 - z1), s = o.s || 1, n = Math.max(1, Math.floor(L / (1.55 * s))), ry = Math.atan2(x2 - x1, z2 - z1) + PI / 2;
  for (let i = 0; i < n; i++) { const q = (i + .5) / n; merlon(B, x1 + (x2 - x1) * q, y, z1 + (z2 - z1) * q, ry, .95 * s, (o.h || 1.05) * s, o.t || .5, c, o.flat); }
  return B;
}
// a low parapet along the part of a circle of radius r round (x, z) for which ok(px, pz, i) holds, in n short straight pieces h high and t thick
function ringWall(B, x, y, z, r, h, t, c, ok, n = 24) {
  const w = 2 * (r + t / 2) * Math.tan(PI / n) + .01; for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, px = x + Math.cos(a) * r, pz = z - Math.sin(a) * r; if (!ok || ok(px, pz, i)) B.box(px, y, pz, w, h, t, c, a + PI / 2); } return B;
}
// a domed kiosk (chhatri) on n posts, s wide; returns the height of its top
function kiosk(B, x, y, z, s, c, dc = c, n = 4, o = {}) {
  const sq = n === 4, a0 = sq ? PI / 4 : 0, R = s * (sq ? .78 : .7); B.post(x, y, z, R * 1.05, s * .12, c, R * 1.05, sq ? 4 : n, a0);
  for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; B.post(x + Math.cos(a) * R * .82, y + s * .12, z - Math.sin(a) * R * .82, s * .065, s * .85, c, s * .055, 6); }
  B.post(x, y + s * .97, z, R * 1.42, s * .09, lt(c, .08), R * 1.3, sq ? 4 : n, a0); B.post(x, y + s * 1.06, z, R * .92, s * .1, c, R * .86, sq ? 4 : Math.max(n, 8), a0);
  return dome(B, x, y + s * 1.16, z, s * .56, dc, { h: o.h ?? .95, on: o.on ?? .06, n: 12, fin: o.fin, au: o.au });
}
// a boulder: a lumpy ball for the 'rock' collector (that material is flat-shaded). rr: the seeded random
let ICO = null;
function boulder(B, rr, x, y, z, sx, sy, sz, c) {
  ICO ||= new T.IcosahedronGeometry(1, 1); const g = ICO.clone(), p = g.attributes.position, s = rr() * 90;
  for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), d = p.getZ(i), n = 1 + .2 * Math.sin(a * 3.1 + s) * Math.cos(d * 2.7 + s) + .1 * Math.sin(b * 6 + s + a * 4); p.setXYZ(i, a * n * sx, b * n * sy, d * n * sz); }
  g.computeVertexNormals(); return B.geo(g, x, y, z, c, s);
}

// ---- the collectors of a scene and the small things every scene needs ----
function sceneKit(k, g) {
  const Q = { W: mk(), S: mk(), Au: mk(), Gl: mk(), Rk: mk(), Pv: mk(), Gd: mk() };
  // a lamp post that costs no kit call of its own
  Q.lamp = (x, z, h = 4.2, y = 0) => { Q.S.post(x, y, z, .16, .34, '#2f3437', .1).post(x, y + .34, z, .06, h - .34, '#3a4043', .05).box(x, y + h, z, .3, .06, .3, '#2f3437'); Q.Gl.lathe(x, y + h + .06, z, [[.1, 0], [.14, .12], [.1, .26], [.001, .32]], '#ffcf6b', 6); k.block(x, z, .3, .3, y, y + h); g.keep(x, z, .8); };
  // a bench facing along ry (0: towards +z)
  Q.bench = (x, z, ry = 0, y = 0, c = '#7a5a3c') => { const fx = Math.sin(ry), fz = Math.cos(ry); Q.S.box(x, y + .4, z, 1.8, .07, .46, c, ry).box(x - fx * .21, y + .5, z - fz * .21, 1.8, .42, .06, c, ry); for (const s of [-1, 1]) Q.S.box(x + fz * s * .75, y, z - fx * s * .75, .08, .4, .42, dk(c, .3), ry); const q = Math.abs(fx) > .7; k.block(x, z, q ? .5 : 1.8, q ? 1.8 : .5, y, y + .9); g.keep(x, z, 1.4); };
  // a market stall: a counter with goods under a sloping cloth roof on four poles; side: +1 opens towards +x, -1 towards -x, 0 towards +z
  Q.stall = (x, z, side, cloth, goods) => { const S = Q.S, tx = side === 0, w = tx ? 3 : 2.4, d = tx ? 2.4 : 3; S.box(x, 0, z, w, .95, d, '#9b7450');
    for (const a of [-1, 1]) for (const b of [-1, 1]) S.box(x + a * (w / 2 - .06), 0, z + b * (d / 2 - .06), .08, 2.5, .08, '#6a4d34');
    const lo = 2.25, hi = 2.85, o = .35, P = tx ? [[x - w / 2 - o, lo, z + d / 2 + o], [x + w / 2 + o, lo, z + d / 2 + o], [x + w / 2 + o, hi, z - d / 2 - o], [x - w / 2 - o, hi, z - d / 2 - o]] : side > 0 ? [[x + w / 2 + o, lo, z + d / 2 + o], [x + w / 2 + o, lo, z - d / 2 - o], [x - w / 2 - o, hi, z - d / 2 - o], [x - w / 2 - o, hi, z + d / 2 + o]] : [[x - w / 2 - o, lo, z - d / 2 - o], [x - w / 2 - o, lo, z + d / 2 + o], [x + w / 2 + o, hi, z + d / 2 + o], [x + w / 2 + o, hi, z - d / 2 - o]];
    S.poly(P, cloth); S.poly(P.slice().reverse().map(p => [p[0], p[1] - .04, p[2]]), dk(cloth, .3));
    for (let j = 0; j < 6; j++) S.lathe(x + ((j % 3) - 1) * w * .28, .95, z + (Math.floor(j / 3) - .5) * d * .42, [[.3, 0], [.24, .14], [.001, .24]], goods[j % goods.length], 6);
    k.block(x, z, w, d, 0, 1.2); g.keep(x, z, 2.6); };
  // a well: a round kerb, two posts and a beam with a pulley
  Q.well = (x, z, c, r = 1.3) => { Q.W.lathe(x, 0, z, [[r + .25, 0], [r + .25, .75], [r + .05, .85], [r - .2, .85], [r - .2, .3]], c, 14, true, false); Q.S.disc(x, .32, z, r - .18, '#27353a', 14); for (const s of [-1, 1]) Q.S.box(x + s * (r + .05), 0, z, .22, 2.5, .22, lt(c, .1)); Q.S.box(x, 2.5, z, r * 2 + .6, .2, .24, WOOD).rod([x, 2.3, z - .1], [x, 2.3, z + .1], .2, IRON, 8); k.block(x, z, r * 2 + .5, r * 2 + .5, 0, 1.2); g.keep(x, z, r + 1.6); };
  // a tree on a round stone platform to sit on (the meeting place of a village or a court)
  Q.treeSeat = (x, z, c, r = 2.4, y = 0) => { Q.W.lathe(x, y, z, [[r, 0], [r, .5], [r - .25, .56]], c, 16, true); Q.Gd.disc(x, y + .57, z, r - .25, g.white('#6a573d'), 16); k.block(x, z, r * 1.7, r * 1.7, y, y + 1.1); const kind = g.set.trees.find(t => t === 'tree' || t === 'dry' || t === 'pine') || g.set.trees[0], a = g.r() * 6; if (kind) k.scatter(kind, [[x, y + .56, z, 1.15, a]]); g.keep(x, z, r + 1.5); };
  // a notice board with nothing written on it
  Q.board = (x, z, ry = 0, c = '#5b4a3a') => { const fx = Math.sin(ry), fz = Math.cos(ry), S = Q.S; for (const s of [-1, 1]) S.box(x + fz * s * .8, 0, z - fx * s * .8, .1, 2.1, .1, c, ry); S.box(x, .95, z, 1.9, 1.05, .07, dk(c, .1), ry).box(x + fx * .04, 1.02, z + fz * .04, 1.7, .9, .03, '#e7dfcc', ry).box(x, 2.1, z, 2.2, .07, .5, c, ry); k.block(x, z, Math.abs(fz) > .7 ? 1.9 : .4, Math.abs(fz) > .7 ? .4 : 1.9, 0, 2.1); g.keep(x, z, 1.6); };
  // a flight of steps drawn in the 'wall' collector, with a sloping floor: (x, z) the middle of its foot, w its width; dir as g.steps
  // ('S' climbs towards -z, 'N' towards +z, 'W' towards +x, 'E' towards -x). Every step is solid down to y0. Returns its length.
  Q.steps = (x, z, w, y0, y1, dir = 'S', c, run) => { const H = y1 - y0, n = Math.max(2, Math.round(H / .2)); run ||= H * 1.5; const ns = dir === 'S' || dir === 'N', s = dir === 'S' || dir === 'E' ? -1 : 1, d = run / n;
    for (let i = 0; i < n; i++) { const m = s * (i + .5) * d; ns ? Q.W.box(x, y0, z + m, w, H * (i + 1) / n, d, c) : Q.W.box(x + m, y0, z, d, H * (i + 1) / n, w, c); }
    ns ? k.floor(x, z + s * run / 2, w, run, s < 0 ? y1 : y0, s < 0 ? y0 : y1, 'z') : k.floor(x + s * run / 2, z, run, w, s < 0 ? y1 : y0, s < 0 ? y0 : y1, 'x');
    if (H > 1.1) { const f = Math.min(1, .9 / H), L = run * (1 - f), m = s * run * (1 + f) / 2; ns ? k.block(x, z + m, w, L, y0, y0 + 1.1) : k.block(x + m, z, L, w, y0, y0 + 1.1); } return run; };
  Q.done = () => { Q.W.add(k, 'wall'); Q.S.add(k, 'smooth'); Q.Au.add(k, 'gold'); Q.Gl.add(k, 'glow'); Q.Rk.add(k, 'rock'); Q.Pv.add(k, 'pave'); Q.Gd.add(k, 'ground'); };
  return Q;
}

// ---- parts of a town that several scenes share ----
const CLOTH = ['#d8442f', '#f0a21c', '#2f8f9d', '#c7276b', '#3f7f4b'], GOODS = ['#e2643d', '#f3c53b', '#7fae3f', '#c7276b', '#e8e2d2', '#a8642c'];
// pitched roofs where it rains or snows hard, flat ones elsewhere
const pitched = g => ['kerala', 'himalaya', 'assam', 'bengal', 'kalinga'].includes(g.style.key) || g.set.wet;
// a row of n shop-houses whose fronts stand on the line through (x, z) and look along ry; each is w wide. Returns nothing; blocks the whole row
function shops(Q, k, g, x, z, ry, n, w = 6, dp = 7) {
  const { W, S } = Q, st = g.style, fx = Math.sin(ry), fz = Math.cos(ry), rx = fz, rz = -fx, pit = pitched(g), tints = ['#d9b48a', '#c9d3c0', '#e3c0a8', '#b9c8d4', '#ead9a8', '#d6a39a'];
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) / 2) * w, cx = x + rx * u - fx * dp / 2, cz = z + rz * u - fz * dp / 2, two = g.chance(.55), h = two ? 6.6 + g.rg(0, .6) : 3.7 + g.rg(0, .4), c = mix(st.plaster, g.pick(tints), .6), F = face(S, x + rx * u, z + rz * u, ry), cl = g.pick(CLOTH);
    S.box(cx, 0, cz, w - .12, h, dp, c, ry); F.rect(0, .12, w - 1.7, 2.55, '#4b3a2c', .06); for (const v of [1.02, 1.72]) { F.rect(0, v, w - 2, .07, '#9a7a55', .08); for (let j = 0; j < 5; j++) F.rect(-(w - 2.8) / 2 + j * (w - 2.8) / 4, v + .07, .42, .3 + ((j + i) % 3) * .08, g.pick(GOODS), .09); } F.box(0, 0, w - 2.1, .82, .55, '#8d6b49').box(0, .82, w - 1.9, .06, .65, '#b08a5e');
    const a0 = F.at(-w / 2 + .2, 2.5, 1.7), a1 = F.at(w / 2 - .2, 2.5, 1.7), a2 = F.at(w / 2 - .2, 3.05, .04), a3 = F.at(-w / 2 + .2, 3.05, .04); S.poly([a0, a1, a2, a3], cl).poly([a3, a2, a1, a0].map(q => [q[0], q[1] - .05, q[2]]), dk(cl, .35));
    if (two) { for (const q of [-1, 1]) F.win(q * w * .23, 4.15, .95, 1.5, i % 2 ? 'r' : 'f', '#34424a', lt(c, .3)); if (g.chance(.5)) { F.box(0, 3.55, w - .9, .12, .9, dk(c, .15)); for (let j = 0; j < 6; j++) F.post(-(w - 1.1) / 2 + j * (w - 1.1) / 5, 3.67, .84, .04, .8, WOOD, .04, 4); F.box(0, 4.42, w - .9, .07, .08, WOOD, .8); } }
    if (pit) roofGable(S, cx, h, cz, Math.abs(rx) > .5 ? w - .12 : dp, Math.abs(rx) > .5 ? dp : w - .12, 1.5, g.snow ? mix(st.roof, SNOW, .8) : mix(st.roof, '#7a4a3a', g.rg(0, .3)), Math.abs(rx) < .5, c, .5); else { S.box(cx, h, cz, w + .1, .18, dp + .3, lt(c, .15), ry); S.box(cx + fx * (dp / 2 - .1), h + .18, cz + fz * (dp / 2 - .1), w - .1, .45, .22, c, ry); }
  }
  const L = n * w, bx = x - fx * dp / 2, bz = z - fz * dp / 2; k.block(bx, bz, Math.abs(rx) > .5 ? L : dp, Math.abs(rx) > .5 ? dp : L, 0, 9); g.keep(bx, bz, Math.max(L, dp) / 2 + 2);
}
// a hand cart loaded with goods
function cart(Q, k, g, x, z, ry = 0) {
  const { S } = Q, fx = Math.sin(ry), fz = Math.cos(ry), rx = fz, rz = -fx; S.box(x, .75, z, 1.3, .12, 2.1, '#8a6a48', ry); for (const a of [-1, 1]) for (const b of [-1, 1]) { const wx = x + rx * a * .72 + fx * b * .6, wz = z + rz * a * .72 + fz * b * .6; S.rod([wx - rx * .05, .4, wz - rz * .05], [wx + rx * .05, .4, wz + rz * .05], .4, '#3a302a', 10); }
  for (let j = 0; j < 6; j++) S.lathe(x + rx * ((j % 2) - .5) * .6 + fx * (Math.floor(j / 2) - 1) * .6, .87, z + rz * ((j % 2) - .5) * .6 + fz * (Math.floor(j / 2) - 1) * .6, [[.27, 0], [.2, .16], [.001, .24]], GOODS[(j * 2 + 1) % 6], 6);
  k.block(x, z, 1.8, 1.8, 0, 1.2); g.keep(x, z, 1.8);
}
// a strip of something flat drawn on a wall face, turned by th clockwise from upright about the point (cu, cv): the hands and ticks of a dial
const bar = (F, cu, cv, th, r0, r1, hw, e, c) => { const dx = Math.sin(th), dy = Math.cos(th), nx = dy, ny = -dx, P = (r, s) => F.at(cu + dx * r + nx * s * hw, cv + dy * r + ny * s * hw, e); F.B.poly([P(r0, -1), P(r0, 1), P(r1, 1), P(r1, -1)], c); };

// ---- tower:clock — a clock tower where the streets of a market meet. The dials carry no numerals. ----
function clockTower(k, p, g) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S, Au } = Q, sz = g.size, R = 66, sd = g.chance(.5) ? 1 : -1, tz = -4;
  const spire = ['bengal', 'himalaya', 'kerala', 'assam', 'kalinga', 'tibetan'].includes(st.key), C = st.stone, L = lt(C, .26), D = dk(C, .12), b0 = 2.5 + sz * .9, w1 = b0 * 2, tall = sz > .45, roofC = g.snow ? mix(st.roof, SNOW, .8) : st.roof;
  // the square, the streets that meet in it and the low plinth of the tower
  const sq = 17; g.pave(0, tz, sq * 2, sq * 2).pave(0, tz + sq + 3.5, sq * 2, 7).pave(0, tz + sq + 22, 11.2, 30).path([[0, R - 8], [0, tz + sq + 37]], 6).path([[0, tz - sq], [0, -R + 8]], 6).path([[-R + 8, tz], [-sq, tz]], 5).path([[sq, tz], [R - 8, tz]], 5);
  const pw = w1 + 3.4; W.box(0, 0, tz, pw + .9, .22, pw + .9, D).box(0, .22, tz, pw, .23, pw, C); k.floor(0, tz, pw + .9, pw + .9, .22).floor(0, tz, pw, pw, .45); let y = .45;
  // the shaft, stage by stage: each a little narrower than the one below, with a moulding between
  const stage = (w, h, f) => { W.box(0, y, tz, w, h, w, C); for (const a of [-1, 1]) for (const b of [-1, 1]) W.box(a * (w / 2 - .22), y, tz + b * (w / 2 - .22), .62, h, .62, D); for (let q = 0; q < 4; q++) f(face(S, Math.sin(q * PI / 2) * w / 2, tz + Math.cos(q * PI / 2) * w / 2, q * PI / 2), q, y, w, h); y += h; S.box(0, y, tz, w + .7, .16, w + .7, L).box(0, y + .16, tz, w + .36, .16, w + .36, D); y += .32; };
  const h1 = 5.6 + sz * 2, ak = spire ? 'r' : 'p';
  stage(w1, h1, (F, q, y0, w, h) => { if (q === 0 || q === 2) { F.rect(0, y0, w * .5, h * .66, L, .05); F.panel(0, y0, w * .38, h * .6, ak, '#2a1d14', .09); F.rect(0, y0, w * .34, h * .36, WOOD, .12); F.rect(0, y0, .06, h * .36, DARK, .14); } else { F.rect(0, y0 + .5, w * .46, h * .62, L, .05); F.panel(0, y0 + .5, w * .36, h * .56, ak, dk(C, .32), .09); } });
  const mid = (F, q, y0, w, h) => { for (const u of tall ? [-w * .2, w * .2] : [0]) F.win(u, y0 + h * .2, tall ? w * .2 : w * .3, h * .56, ak, '#34424a', L); };
  stage(w1 - .5, 4.6 + sz * 2, mid);
  if (tall) { stage(w1 - .9, 4.4 + sz * 1.6, mid);   // a balcony on brackets runs round a tall tower below the clock
    const bw = w1 - .9 + 1.9; S.box(0, y - .32, tz, bw, .2, bw, L); for (let q = 0; q < 4; q++) { const F = face(S, Math.sin(q * PI / 2) * bw / 2, tz + Math.cos(q * PI / 2) * bw / 2, q * PI / 2); F.each(-bw / 2 + .1, bw / 2 - .1, 9, u => F.post(u, y - .12, -.1, .05, .85, D, .05, 4)); F.box(0, y + .7, bw, .08, .1, D, -.15); } }
  // the clock stage: a white dial on each of the four faces, with ticks and hands and nothing written
  const w3 = w1 - (tall ? 1.1 : .7), h3 = w3 + .5, yc = y + h3 * .5, dr = w3 * .37, hr = g.rg(0, TAU), mn = g.rg(0, TAU);
  stage(w3, h3, F => { const ring = (r, e, c) => F.B.poly(Array.from({ length: 20 }, (_, i) => F.at(Math.cos(i / 20 * TAU) * r, yc + Math.sin(i / 20 * TAU) * r, e)), c); ring(dr * 1.14, .05, D); ring(dr, .09, '#f1ead8');
    for (let i = 0; i < 12; i++) bar(F, 0, yc, i / 12 * TAU, dr * (i % 3 ? .84 : .76), dr * .94, i % 3 ? .04 : .07, .12, DARK); bar(F, 0, yc, hr, -dr * .1, dr * .52, .075, .14, DARK); bar(F, 0, yc, mn, -dr * .12, dr * .8, .05, .16, DARK); ring(dr * .07, .18, IRON); });
  // on top: a domed pavilion, or a belfry under a steep roof where roofs are pitched
  if (spire) { const bh = 2.6 + sz; W.box(0, y, tz, w3 - .5, bh, w3 - .5, C); for (let q = 0; q < 4; q++) face(S, Math.sin(q * PI / 2) * (w3 - .5) / 2, tz + Math.cos(q * PI / 2) * (w3 - .5) / 2, q * PI / 2).win(0, y + .4, (w3 - .5) * .42, bh - .9, 'r', '#2f2a26', L, false); y += bh;
    roofHip(S, 0, y, tz, w3 - .5, w3 - .5, (w3 - .5) * 1.25, roofC, .5); for (const a of [-1, 1]) for (const b of [-1, 1]) S.post(a * (w3 / 2 + .05), y - bh - .3, tz + b * (w3 / 2 + .05), .2, 1.1, L, .2, 4, PI / 4).post(a * (w3 / 2 + .05), y - bh + .8, tz + b * (w3 / 2 + .05), .26, .8, D, .001, 4, PI / 4);
    y += (w3 - .5) * 1.25; S.rod([0, y - .3, tz], [0, y + 1.5, tz], .05, IRON, 5); Au.lathe(0, y + .6, tz, [[.001, 0], [.2, .16], [.001, .32]], '#d9a93a', 8); y += 1.5; }
  else { for (const a of [-1, 1]) for (const b of [-1, 1]) kiosk(S, a * (w3 / 2 - .35), y, tz + b * (w3 / 2 - .35), .95, L, L, 4, { fin: null }); y = kiosk(S, 0, y, tz, w3 * .82, L, st.key === 'maru' || st.key === 'nagara' ? lt(C, .1) : '#d8d2c2', 8, { au: Au, on: .1 }); }
  const H = y; k.block(0, tz, w1, w1, 0, H);
  // the market round it: shop-houses line the street and close the square, with stalls, a cart, a tree with a seat and lamps
  const az = tz + sq + 7 + 15; for (const a of [-1, 1]) { shops(Q, k, g, a * 5.6, az, -a * PI / 2, 5); shops(Q, k, g, a * 11.3, tz + sq, PI, 2, 5.7, 7); for (const b of [-1, 1]) shops(Q, k, g, a * sq, tz + b * 10.5, -a * PI / 2, 2, 6.5); shops(Q, k, g, a * 10.5, tz - sq, 0, 2, 6.5, 6); }
  Q.stall(sd * 12.6, tz + 4.5, -sd, CLOTH[0], GOODS); Q.stall(sd * 12.6, tz - 5, -sd, CLOTH[2], GOODS); Q.stall(-sd * 9.5, tz - 12.6, 0, CLOTH[1], GOODS); cart(Q, k, g, -sd * 9, tz + 9, .5);
  Q.treeSeat(-sd * 11, tz + 1.5, C, 2.1); Q.bench(-sd * 7.6, tz + 4.6, -sd * 2.2); Q.bench(sd * 8, tz + 12, PI); Q.board(-sd * 4.6, tz + sq + 5.6, sd * .3);
  for (const a of [-1, 1]) for (const b of [-1, 1]) Q.lamp(a * (pw / 2 + 1.5), tz + b * (pw / 2 + 1.5), 3.6); Q.lamp(-3.5, tz + sq + 4); Q.lamp(3.5, tz + sq + 4); k.light(-3.5, 4.2, tz + sq + 4, '#ffc27a', 26, 16).light(0, h1 * .6, tz + w1 / 2 + 2.2, '#ffc27a', 30, 14);
  g.trees(26, sq + 16, R + 30, { z: tz }).scatter('bush', 8, sq + 14, R - 4, { z: tz }).birds(6, { y: H + 2 }); Q.done();
  return {
    R, ground: set.ground, people: Math.round(16 + 16 * sz),
    ...g.stops([g.at(0, tz + sq + 18, 0, tz, H * .5), g.at(sd * 4.5, tz + w1 / 2 + 9.5, 0, tz, H * .66), g.at(sd * 6, tz + 13.5, -sd * 11, tz - 4, 2.6), g.at(sd * 2.5, tz - sq + 2.2, 0, tz, H * .42)], g.at(0, R - 13, 0, tz, H * .45)),
    see: g.tell(['The street to the tower', ['The clock', 'A clock tower, in the north often called a ghanta ghar, usually stands where the main streets of a town meet, with a dial on each face so that the time can be read from every side. The dials of this model carry no numerals and its boards are blank: the map does not know what is written at the real place.'],
      ['The market', 'A market usually grows up round such a tower, and the tower often gives the square its name. Shops open on to the street under cloth awnings, and hawkers set up carts and stalls wherever there is room.'],
      ['The far side', 'The door at the foot of a clock tower usually opens on a narrow stair for the keeper who winds the clock. Most such towers are admired from the street and are not open to climb.']])
  };
}

// ---- pieces of a fort ----
const VIEW = 'The hills, plain or water beyond the site follow the real land around this place at coarse detail: one height every 600 metres.';
const flat = (B, x0, x1, z0, z1, y, c) => B.poly([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], c);
const flatHole = (B, x0, x1, z0, z1, a0, a1, b0, b1, y, c) => { flat(B, x0, x1, b1, z1, y, c); flat(B, x0, x1, z0, b0, y, c); flat(B, x0, a0, b0, b1, y, c); flat(B, a1, x1, b0, b1, y, c); };
// how forts are built in this region: the stone, the arch of the gates, the battlements, whether kiosks and balconies adorn them
// (rich), and for the mountains the square, battered towers with a flat top that take the place of round gun bastions (sq) and the band of timber
// or of dark paint that runs round the walls (band)
function fortLook(g) {
  const st = g.style, key = st.key, red = '#a8563f'; let C = st.stone, ak = 'p', rich = 0, mer = 'p', sq = 0, band = null, top = null;
  if (key === 'maru') { C = g.chance(.3) ? mix(red, st.stone, .25) : dk(st.stone, .04); ak = 'c'; rich = 1; }
  else if (key === 'nagara') { C = g.chance(.4) ? mix(red, st.stone, .2) : dk(st.stone, .08); rich = 1; }
  else if (key === 'dravida' || key === 'kalinga') { C = dk(st.stone, .1); mer = 'f'; }
  else if (key === 'kerala') { C = g.chance(.5) ? mix(LATERITE, st.stone, .35) : st.stone; mer = 'f'; ak = 'r'; }
  else if (key === 'bengal' || key === 'assam') { C = mix('#9c5644', st.stone, .3); ak = 'r'; }   // brick
  else if (key === 'himalaya') { C = mix(st.stone, '#8f887c', .3); mer = ''; sq = 1; band = '#5a4130'; top = g.snow ? mix(st.roof, SNOW, .8) : st.roof; ak = 'f'; }
  else if (key === 'tibetan') { C = g.chance(.6) ? '#e3ddcf' : mix(st.stone, '#9a948a', .5); mer = ''; sq = 1; band = '#6a2a24'; ak = 'f'; }
  return { C, L: lt(C, .2), Dk: dk(C, .2), ak, rich, mer, sq, band, top, tib: key === 'tibetan', pit: pitched(g) };
}
// a straight length of wall from (x1, z1) to (x2, z2): t thick, standing on y0, h high, with a footing, a string course and battlements on its
// outer edge. o: inside ([x, z] of a point within the fort, to tell which edge is the outer one), mer ('p', 'f' or '' for a plain top), slits, block
function curtain(Q, k, x1, z1, x2, z2, y0, h, t, c, o = {}) {
  const { W, S } = Q, dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz), ry = Math.atan2(dx, dz), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, rx = Math.cos(ry), rz = -Math.sin(ry), trim = o.trim || lt(c, .16), mer = o.mer ?? 'p';
  const out = o.out ?? (o.inside ? Math.sign(rx * (cx - o.inside[0]) + rz * (cz - o.inside[1])) || 1 : 1), e = out * (t / 2 - .26);
  W.box(cx, y0, cz, t, h, L, c, ry); if (o.foot !== false) W.box(cx, y0, cz, t + .5, Math.min(1.1, h * .16), L, dk(c, .1), ry);
  const lk = Q.lk; if (lk && lk.band && h > 3) { if (lk.tib) W.box(cx, y0 + h - .95, cz, t + .12, .7, L, lk.band, ry); else for (const q of [.34, .67, 1]) W.box(cx, y0 + h * q - (q === 1 ? .2 : 0), cz, t + .1, .2, L, lk.band, ry); }
  if (mer) { W.box(cx, y0 + h - 1.25, cz, t + .24, .24, L, trim, ry); merlons(W, x1 + rx * e, z1 + rz * e, x2 + rx * e, z2 + rz * e, y0 + h, c, { flat: mer === 'f' }); }
  if (o.slits && h > 4.5) { const n = Math.max(1, Math.round(L / 6.5)), F = face(S, cx + rx * out * t / 2, cz + rz * out * t / 2, ry + out * PI / 2); for (let i = 0; i < n; i++) F.rect((i + .5 - n / 2) * L / n, y0 + h - 3.4, .17, 1.2, DARK, .03); }
  if (o.block !== false) { if (Math.abs(dx) < .05 || Math.abs(dz) < .05) k.block(cx, cz, Math.abs(dx) < .05 ? t : Math.abs(dx), Math.abs(dz) < .05 ? t : Math.abs(dz), y0, y0 + h + 1); else for (let i = 0, m = Math.ceil(L / (t * .8)); i <= m; i++) k.block(x1 + dx * i / m, z1 + dz * i / m, t, t, y0, y0 + h + 1); }
}
// a round bastion (o.n: with that many flat sides) of radius r standing on y0, h high and a little wider at its foot, with battlements round its top.
// o: mer, kiosk (a domed kiosk on top: its width), slits, au
function bastion(Q, k, g, x, z, r, y0, h, c, o = {}) {
  const { W, S } = Q, n = o.n || 16, trim = o.trim || lt(c, .16), b = o.batter ?? Math.min(.9, h * .06), mer = o.mer ?? 'p', m = Math.max(6, Math.floor(TAU * r / 1.62)), lk = Q.lk;
  if (o.sq ?? (lk && lk.sq)) {   // a square tower that leans inwards as it rises. In the mountains its top is flat, with a dark band below it or, in the western Himalaya, courses of timber and a roof of slate
    const mt = !!(lk && lk.sq), a = r * .88, q2 = Math.SQRT2, hh = h + (mt ? .8 : 0), bt = mt ? Math.min(1.3, hh * .09) : Math.min(.7, hh * .05); W.post(x, y0, z, (a + bt) * q2, hh, c, a * q2, 4, PI / 4);
    if (!mt) { W.post(x, y0 + hh - 1.3, z, (a + .16) * q2, .3, trim, (a + .16) * q2, 4, PI / 4); if (mer) for (let i = 0; i < 4; i++) { const fx = Math.sin(i * PI / 2), fz = Math.cos(i * PI / 2), e = a - .27; merlons(W, x + fx * e - fz * a, z + fz * e + fx * a, x + fx * e + fz * a, z + fz * e - fx * a, y0 + hh, c, { flat: mer === 'f' }); } if (o.kiosk) kiosk(S, x, y0 + hh, z, o.kiosk, trim, o.dome || trim, 8, { au: Q.Au }); }
    else if (lk.tib) W.post(x, y0 + hh - 1, z, (a + .07) * q2, .72, lk.band, (a + .07) * q2, 4, PI / 4); else for (const q of [.4, .7, 1]) { const e = a + bt * (1 - q) + .06; W.post(x, y0 + hh * q - (q === 1 ? .22 : 0), z, e * q2, .22, lk.band, e * q2, 4, PI / 4); }
    for (let i = 0; i < 4; i++) face(S, x + Math.sin(i * PI / 2) * (a + bt * 3.1 / hh + .03), z + Math.cos(i * PI / 2) * (a + bt * 3.1 / hh + .03), i * PI / 2).rect(0, y0 + hh - 3.1, mt ? .5 : .17, mt ? .8 : 1.2, DARK, .02);
    if (mt && lk.top) { for (const u of [-1, 1]) for (const v of [-1, 1]) S.box(x + u * (a - .3), y0 + hh, z + v * (a - .3), .2, 1.3, .2, WOOD); roofHip(S, x, y0 + hh + 1.3, z, a * 2, a * 2, a * .8, lk.top, .9); }
    k.block(x, z, a * 2 + .6, a * 2 + .6, y0, y0 + hh + 1); g.keep(x, z, r + 1.5); return;
  }
  W.lathe(x, y0, z, [[r + b, 0], [r, h]], c, n, !!o.n).lathe(x, y0 + h - 1.3, z, [[r + .02, 0], [r + .2, .1], [r + .2, .32], [r + .02, .4]], trim, n, true, false);
  if (mer) for (let i = 0; i < m; i++) { const a = (i + .5) / m * TAU; merlon(W, x + Math.cos(a) * (r - .27), y0 + h, z - Math.sin(a) * (r - .27), a + PI / 2, .95, 1.05, .5, c, mer === 'f'); } else W.lathe(x, y0 + h, z, [[r, 0], [r, .5], [r - .5, .5]], c, n, true, false);
  if (o.slits !== false && h > 5) for (let i = 0; i < 5; i++) { const a = (i + .5) / 5 * TAU, rr = r + b * 3.4 / h + .03; face(S, x + Math.cos(a) * rr, z - Math.sin(a) * rr, Math.atan2(Math.cos(a), -Math.sin(a))).rect(0, y0 + h - 3.4, .17, 1.2, DARK, .02); }
  if (o.kiosk) kiosk(S, x, y0 + h, z, o.kiosk, trim, o.dome || trim, 8, { au: Q.Au });
  k.block(x, z, r * 1.6, r * 1.6, y0, y0 + h + 1); g.keep(x, z, r + 1.5);
}
// the two leaves of a great door standing open inside a gateway, banded with iron and studded with spikes on the side that faces out
function doors(Q, x, y, z, ry, ow, dh, open = 1.2) {
  const { S } = Q, fx = Math.sin(ry), fz = Math.cos(ry), rx = fz, rz = -fx, L = ow / 2 - .05, co = Math.cos(open), so = Math.sin(open);
  for (const s of [-1, 1]) {
    const hx = x + rx * s * (ow / 2 - .04), hz = z + rz * s * (ow / 2 - .04), dx = -s * rx * co - fx * so, dz = -s * rz * co - fz * so, nx = fx * co - s * rx * so, nz = fz * co - s * rz * so, a = Math.atan2(dx, dz), P = (q, v, e) => [hx + dx * q + nx * e, y + v, hz + dz * q + nz * e];
    S.box(hx + dx * L / 2, y, hz + dz * L / 2, .13, dh, L, '#5a4030', a); for (const v of [.5, dh * .5, dh - .5]) S.box(hx + dx * L / 2 + nx * .02, y + v, hz + dz * L / 2 + nz * .02, .15, .14, L, IRON, a);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) S.rod(P(L * (j + .5) / 4, 2 + i * .55, .06), P(L * (j + .5) / 4, 2 + i * .55, .36), .07, '#4a4f52', 4, .006);
  }
}
// a gatehouse with a real way through it. (x, z): the middle of the foot of its front, which looks along ry (a multiple of PI / 2; 0 looks towards +z).
// o: w, h, d (width, height, depth), ow, oh (the opening), n and pitch (several openings side by side), c, y, kind (of arch), doors, mer, kiosks (their
// width), plain (no room above), frame (false: no frame round the arch), M (the collector its walls are drawn in), trim, dark, dome
function gatehouse(Q, k, g, x, z, ry, o) {
  const { S } = Q, M = o.M || Q.W, { w, h, d, ow, oh, c } = o, y = o.y || 0, kind = o.kind || 'p', fx = Math.sin(ry), fz = Math.cos(ry), rx = fz, rz = -fx, trim = o.trim || lt(c, .2), dark = o.dark || dk(c, .55), mx = x - fx * d / 2, mz = z - fz * d / 2, mer = o.mer ?? 'p';
  const U = arcade(M, mx, y, mz, ry, w, h, d, o.n || 1, { ow, oh, kind, c, pitch: o.pitch });
  for (const s of [1, -1]) {   // on both faces a tall frame round the arch, a boss in each spandrel and the windows of the room above
    const F = face(S, s > 0 ? x : x - fx * d, s > 0 ? z : z - fz * d, s > 0 ? ry : ry + PI), fw = ow + 1.9, fh = Math.min(h - 1.2, oh + 1.6);
    if (o.frame !== false) for (const u of U) { F.box(u - fw / 2, y, .46, fh, .14, trim).box(u + fw / 2, y, .46, fh, .14, trim).box(u, y + fh, fw + .46, .36, .14, trim);
      if (fh > oh + 1.2) for (const q of [-1, 1]) S.poly(Array.from({ length: 10 }, (_, i) => F.at(u + q * ow * .36 + Math.cos(i / 10 * TAU) * .33, y + oh * .9 + .48 + Math.sin(i / 10 * TAU) * .33, .06)), trim); }
    if (!o.plain && h - fh > 2.9) for (const u of [-w * .27, 0, w * .27]) F.win(u, y + fh + .95, .85, Math.min(1.5, h - fh - 1.9), kind === 'r' ? 'r' : 'p', dark, trim);
  }
  M.box(mx, y + h - .34, mz, Math.abs(rx) > .5 ? w + .3 : d + .3, .34, Math.abs(rx) > .5 ? d + .3 : w + .3, trim);
  if (mer !== '') for (const s of [1, -1]) { const ax = mx + fx * s * (d / 2 - .26), az = mz + fz * s * (d / 2 - .26); merlons(M, ax - rx * w / 2, az - rz * w / 2, ax + rx * w / 2, az + rz * w / 2, y + h, c, { flat: mer === 'f' }); const bx = mx + rx * s * (w / 2 - .26), bz = mz + rz * s * (w / 2 - .26); merlons(M, bx - fx * (d / 2 - .6), bz - fz * (d / 2 - .6), bx + fx * (d / 2 - .6), bz + fz * (d / 2 - .6), y + h, c, { flat: mer === 'f' }); }
  if (Q.lk && Q.lk.band && mer === '' && !o.M) { const lk = Q.lk, aw = Math.abs(rx) > .5 ? w : d, ad = Math.abs(rx) > .5 ? d : w; lk.tib ? M.box(mx, y + h - 1.15, mz, aw + .12, .72, ad + .12, lk.band) : M.box(mx, y + h - .62, mz, aw + .12, .22, ad + .12, lk.band); if (lk.top) roofHip(S, mx, y + h, mz, aw, ad, Math.min(aw, ad) * .3, lk.top, .9); }
  if (o.kiosks) for (const s of [-1, 1]) kiosk(S, x + rx * s * (w / 2 - o.kiosks * .7) - fx * o.kiosks * .7, y + h, z + rz * s * (w / 2 - o.kiosks * .7) - fz * o.kiosks * .7, o.kiosks, trim, o.dome || trim, 4, { au: Q.Au });
  if (o.doors) doors(Q, x - fx * .9, y, z - fz * .9, ry, ow, oh * .8);
  let a = -w / 2; for (const u of [...U, null]) { const b = u === null ? w / 2 : u - ow / 2, m = (a + b) / 2, pw = b - a + .3, px = mx + rx * m, pz = mz + rz * m; if (b - a > .1) Math.abs(rx) > .5 ? k.block(px, pz, pw, d, y, y + h + 1) : k.block(px, pz, d, pw, y, y + h + 1); if (u !== null) a = u + ow / 2; }
  g.keep(mx, mz, Math.max(w, d) / 2 + 1);
}
// living rock round a raised site: a berm, then a cliff falling from the foot of walls that stand on the rectangle x0..x1, z0..z1 at height D down
// to the ground. o.skip(x, z) leaves a gap in it, where a ramp or a stair climbs; the open ends are closed with a rock face. Returns points along its foot.
function crag(Q, g, x0, x1, z0, z1, D, o = {}) {
  const Rk = Q.Rk, c = o.c || g.set.rock, ph = g.r() * 60, berm = o.berm ?? 4.6, run = o.run ?? 6.5, P = [], nz = (j, i) => { const v = Math.sin(j * 12.9898 + i * 78.233 + ph) * 43758.5453; return v - Math.floor(v); };
  const edge = (ax, az, bx, bz, nx, nzz) => { const n = Math.max(2, Math.round(Math.hypot(bx - ax, bz - az) / 3.4)); for (let i = 0; i < n; i++) P.push([ax + (bx - ax) * i / n, az + (bz - az) * i / n, nx, nzz]); };
  const corner = (cx, cz, a0) => { for (let i = 1; i < 4; i++) { const a = a0 + i / 4 * PI / 2; P.push([cx, cz, Math.cos(a), -Math.sin(a)]); } };
  edge(x1, z1, x1, z0, 1, 0); corner(x1, z0, 0); edge(x1, z0, x0, z0, 0, -1); corner(x0, z0, PI / 2); edge(x0, z0, x0, z1, -1, 0); corner(x0, z1, PI); edge(x0, z1, x1, z1, 0, 1); corner(x1, z1, PI * 1.5);
  const N = P.length, rings = [[-.25, D - .12, 0, 0], [berm, D - .75, .9, .45], [berm + run * .14, D * .76, 1, D * .06], [berm + run * .36, D * .5, 1.2, D * .07], [berm + run * .66, D * .22, 1.5, D * .06], [berm + run, -.5, 1.9, 0]], M = rings.length - 1;
  const V = rings.map(([e, y, ne, ny], i) => P.map(([px, pz, nx, nzz], j) => { const q = e + (nz(j, i) - .5) * 2 * ne; return [px + nx * q, y + (nz(j, i + 9) - .5) * 2 * ny, pz + nzz * q]; }));
  const keep = P.map(q => !(o.skip && o.skip(q[0], q[1]))), tint = (j, i) => { const q = mix(mix(c, dk(c, .4), nz(j, i + 20) * .85), lt(c, .2), nz(j * 3, i + 31) > .8 ? .5 : 0); return i === 0 && g.snow ? mix(q, SNOW, .75) : q; }, mid = D / 2;
  for (let j = 0; j < N; j++) { const jn = (j + 1) % N, jp = (j + N - 1) % N;
    if (keep[j] && keep[jn]) for (let i = 0; i < M; i++) { Rk.poly([V[i][j], V[i + 1][j], V[i + 1][jn]], tint(j, i)); Rk.poly([V[i][j], V[i + 1][jn], V[i][jn]], tint(j + .5, i)); }
    if (keep[j] && keep[jn] !== keep[jp]) { const q = keep[jn] ? P[jn] : P[jp]; Rk.poly([[P[j][0] - P[j][2] * .3, -.5, P[j][1] - P[j][3] * .3], ...V.map(r => r[j]).reverse()], dk(c, .2), [q[0], mid, q[1]]); } }
  return V[M].filter((_, j) => keep[j]);
}
// a tank cut into the rock of a raised site: water lying below the ground at height y, a kerb round it and steps going down
function cistern(Q, k, g, x, z, w, d, y, c) {
  const { W } = Q, x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, bot = y - 1.7, cc = dk(c, .16);
  (k.pools ||= []).push([x, z, w, d, y - .95]);
  W.poly([[x0, bot, z0], [x1, bot, z0], [x1, y, z0], [x0, y, z0]], cc).poly([[x1, bot, z1], [x0, bot, z1], [x0, y, z1], [x1, y, z1]], cc).poly([[x0, bot, z1], [x0, bot, z0], [x0, y, z0], [x0, y, z1]], cc).poly([[x1, bot, z0], [x1, bot, z1], [x1, y, z1], [x1, y, z0]], cc);
  for (const [a, b, ww, dd] of [[x, z0 - .35, w + 1.4, .7], [x, z1 + .35, w + 1.4, .7], [x0 - .35, z, .7, d], [x1 + .35, z, .7, d]]) W.box(a, y, b, ww, .42, dd, c);
  for (let i = 0; i < 4; i++) W.box(x0 + 1.2, bot, z1 - .3 - i * .55, 2.4, 1.5 - i * .32, .55, cc);
  k.block(x, z, w + 1.4, d + 1.4, y - 2, y + 1.1); g.keep(x, z, Math.hypot(w, d) / 2 + 1.4);
}
// a roofless hall of two storeys whose front, on its +z side, is a row of arches to walk through: the shell of a palace or an audience hall
function ruinHall(Q, k, g, x, z, w, d, y, c, o = {}) {
  const { W, Rk } = Q, t = .8, h1 = 4.4, h2 = 3.5, kind = o.kind || 'p', n = Math.max(3, Math.round(w / 4.2)), cc = dk(c, .08), fz = z + d / 2 - t / 2, bz = z - d / 2 + t / 2, fy = y + .4, sd = o.sd || 1, wu = w * .6, ux = x - sd * (w - wu) / 2;
  W.box(x, y, z, w + 1, .4, d + 1, dk(c, .16)); k.floor(x, z, w + 1, d + 1, fy);
  const U = arcade(W, x, fy, fz, 0, w, h1, t, n, { ow: 2.3, oh: 3.4, kind, c });
  arcade(W, ux, fy + h1, fz, 0, wu, h2, t, Math.max(2, Math.round(wu / 4.2)), { ow: 1.4, oh: 1.9, sill: .8, kind, c }); W.box(ux + sd * (wu / 2 + 1), fy + h1, fz, 2, h2 * .42, t, cc);
  arcade(W, x, fy, bz, 0, w, h1 + 1.2, t, n, { ow: 1.5, oh: 2.2, sill: 1.2, kind, c }); arcade(W, ux, fy + h1 + 1.2, bz, 0, wu, h2 - 1.2, t, 2, { ow: 1.2, oh: 1.3, sill: .5, kind, c });
  arcade(W, x - sd * (w / 2 - t / 2), fy, z, PI / 2, d - t * 2, h1 + h2, t, 2, { ow: 1.3, oh: 2, sill: 1.3, kind, c }); arcade(W, x - sd * (w / 2 - t / 2), fy + h1 + .6, z, PI / 2, d - t * 2 - .02, h2 - .7, t + .02, 2, { ow: 1.2, oh: 1.6, sill: .3, kind, c: cc });
  arcade(W, x + sd * (w / 2 - t / 2), fy, z, PI / 2, d - t * 2, h1 * .8, t, 2, { ow: 1.3, oh: 1.9, sill: 1.1, kind, c }); W.box(x + sd * (w / 2 - t / 2), fy + h1 * .8, z - d * .2, t, h1 * .45, d * .4, cc);
  for (let i = 0; i < 3; i++) W.box(ux - sd * wu * .3 + sd * i * wu * .3, fy + h1 - .3, z, .3, .3, d - t, WOOD);   // what is left of the beams of the upper floor
  for (let i = 0; i < 4; i++) boulder(Rk, g.r, x + sd * (w / 2 - 1.5 - i * 1.3), fy + .1, z - d * .25 + (i % 2) * d * .3, .5 + i * .12, .35, .5, dk(c, .1));
  const pw = w / n - 2.3; for (let i = 0; i <= n; i++) { const u = i === 0 ? -w / 2 + pw / 4 : i === n ? w / 2 - pw / 4 : (U[i - 1] + U[i]) / 2; k.block(x + u, fz, i === 0 || i === n ? pw / 2 : pw, t, fy, fy + 9); }
  k.block(x, bz, w, t, fy, fy + 9).block(x - (w / 2 - t / 2), z, t, d, fy, fy + 9).block(x + (w / 2 - t / 2), z, t, d, fy, fy + 9); g.keep(x, z, Math.hypot(w, d) / 2 + 1);
}
// a long store house under a stone vault, with buttresses and one door in its +z end (or its -z end with back)
function granary(Q, k, g, x, z, w, len, y, c, back) {
  const { W, S } = Q, h = 3, s = back ? -1 : 1, F = face(S, x, z + s * len / 2, back ? PI : 0);
  W.box(x, y, z, w, h, len, c).rod([x, y + h, z - len / 2 + .01], [x, y + h, z + len / 2 - .01], w / 2, dk(c, .06), 12).box(x, y, z, w + .5, .5, len + .5, dk(c, .14));
  for (const q of [-1, 1]) for (let i = 0; i < 3; i++) W.box(x + q * (w / 2 + .3), y, z + (i - 1) * len * .32, .6, h * .8, .9, dk(c, .1));
  F.rect(0, y, 1.9, 2.6, lt(c, .2), .04).panel(0, y, 1.4, 2.3, 'p', DARK, .08); F.rect(0, y + h + w * .16, .5, .5, DARK, .04);
  k.block(x, z, w + 1.2, len, y, y + h + w / 2); g.keep(x, z, len / 2 + 1);
}
// an open pavilion of arches on a low plinth, to walk into. o: h, nx, nz (arches along x and z), kind, roof ('flat', 'hip'), kiosks, rc
function baradari(Q, k, g, x, z, w, d, y, c, o = {}) {
  const { W, S } = Q, ph = .45, h = o.h || 4, t = .55, nx = o.nx || 3, nz = o.nz || 2, kind = o.kind || 'p', trim = lt(c, .18), fy = y + ph, px = w / nx, pz = (d - t * 2) / nz, ow = Math.min(px, pz) - .8;
  W.box(x, y, z, w + 1.2, ph, d + 1.2, dk(c, .1)); k.floor(x, z, w + 1.2, d + 1.2, fy);
  for (const s of [1, -1]) { arcade(S, x, fy, z + s * (d / 2 - t / 2), 0, w, h, t, nx, { ow, oh: h - .9, kind, c }); arcade(S, x + s * (w / 2 - t / 2), fy, z, PI / 2, d - t * 2, h, t, nz, { ow, oh: h - .9, kind, c }); }
  for (let i = 0; i <= nx; i++) for (const s of [1, -1]) k.block(x - w / 2 + i * px, z + s * (d / 2 - t / 2), px - ow, t, fy, fy + h); for (let i = 1; i < nz; i++) for (const s of [1, -1]) k.block(x + s * (w / 2 - t / 2), z - d / 2 + t + i * pz, t, pz - ow, fy, fy + h);
  S.box(x, fy + h, z, w + 2, .14, d + 2, trim);
  if (o.roof === 'hip') roofHip(S, x, fy + h + .14, z, w + .6, d + .6, Math.min(w, d) * .34, o.rc || g.style.roof, .7);
  else { S.box(x, fy + h + .14, z, w + .2, .55, d + .2, c); if (o.kiosks) for (const a of [-1, 1]) for (const b of [-1, 1]) kiosk(S, x + a * (w / 2 - 1), fy + h + .69, z + b * (d / 2 - 1), 1.5, trim, trim, 4, { au: Q.Au }); }
  g.keep(x, z, Math.hypot(w, d) / 2 + 1.2); return fy;
}
// an old cannon on a stone bed, its muzzle pointing along ry (PI: towards -z, away from where the visitor comes in)
function cannon(Q, k, g, x, z, y, ry = PI) {
  const { S, W } = Q, fx = Math.sin(ry), fz = Math.cos(ry), rx = fz, rz = -fx, P = (a, h, s = 0) => [x + fx * a + rx * s, y + h, z + fz * a + rz * s], ic = '#2c3033';
  W.box(x - fx * .35, y, z - fz * .35, 1.2, .5, 1.9, '#8d8676', ry);
  S.rod(P(-1.2, .86), P(1.5, 1), .21, ic, 8, .15).rod(P(1.34, .992), P(1.56, 1.003), .19, ic, 8).rod(P(-1.36, .852), P(-1.18, .861), .1, ic, 6, .2).rod(P(-.3, .91, -.44), P(-.3, .91, .44), .07, ic, 5);
  for (const s of [-1, 1]) S.box(x + rx * s * .36 - fx * .35, y + .5, z + rz * s * .36 - fz * .35, .14, .4, 1.5, WOOD, ry);
  k.block(x, z, 2, 2, y, y + 1.3); g.keep(x, z, 2.2);
}
// a square look-out tower with a gallery on brackets round its top. o: roof (colour of a pyramid roof on posts; none: battlements only), mer
function watchtower(Q, k, g, x, z, y, h, s, c, o = {}) {
  const { W, S } = Q, trim = lt(c, .16), gw = s + 1.3;
  W.box(x, y, z, s, h, s, c).box(x, y, z, s + .5, .8, s + .5, dk(c, .12)).box(x, y + h - .5, z, gw - .5, .25, gw - .5, dk(c, .1)).box(x, y + h - .25, z, gw, .25, gw, trim);
  for (let q = 0; q < 4; q++) { const F = face(S, x + Math.sin(q * PI / 2) * s / 2, z + Math.cos(q * PI / 2) * s / 2, q * PI / 2); if (q === (o.door ?? 0)) F.rect(0, y, 1.5, 2.5, trim, .04).panel(0, y, 1.1, 2.2, 'p', DARK, .08); for (let i = 1; i * 3.4 < h - 2; i++) F.rect(q % 2 ? .5 : -.5, y + i * 3.4, .18, 1.1, DARK, .03); }
  for (let q = 0; q < 4; q++) { const fx = Math.sin(q * PI / 2), fz = Math.cos(q * PI / 2), ax = x + fx * (gw / 2 - .26), az = z + fz * (gw / 2 - .26); o.mer === '' ? W.box(ax, y + h, az, q % 2 ? .4 : gw, .7, q % 2 ? gw : .4, c) : merlons(W, ax - fz * gw / 2, az + fx * gw / 2, ax + fz * gw / 2, az - fx * gw / 2, y + h, c, { flat: o.mer === 'f', s: .8 }); }
  if (o.roof) { for (const a of [-1, 1]) for (const b of [-1, 1]) S.box(x + a * (s / 2 - .3), y + h, z + b * (s / 2 - .3), .22, 2.3, .22, WOOD); roofHip(S, x, y + h + 2.3, z, s, s, s * .42, o.roof, .8); }
  k.block(x, z, s + .5, s + .5, y, y + h + 3); g.keep(x, z, s);
}
// a balcony window that juts out of a wall on brackets, under a small dome. F: a face (see face()), (u, v): the middle of its floor, s: its scale
function jharokha(F, u, v, s, c, kind = 'c', o = {}) {
  F.box(u, v - .1 * s, 1.7 * s, .12 * s, .8 * s, c); for (const q of [-.6, 0, .6]) F.box(u + q * s, v - .5 * s, .16 * s, .4 * s, .55 * s, dk(c, .1));
  F.box(u, v + .02 * s, 1.6 * s, .5 * s, .07 * s, lt(c, .1), .72 * s); for (const q of [-1, 1]) { F.box(u + q * .78 * s, v + .02 * s, .07 * s, .5 * s, .72 * s, lt(c, .1)); F.post(u + q * .74 * s, v + .02 * s, .7 * s, .06 * s, 1.5 * s, c, .05 * s, 6); }
  F.panel(u, v + .02 * s, 1.1 * s, 1.35 * s, kind, o.dark || '#3a2c24', .06); F.box(u, v + 1.52 * s, 1.9 * s, .09 * s, .95 * s, lt(c, .12));
  const p = F.at(u, v + 1.61 * s, .3 * s); dome(F.B, p[0], v + 1.61 * s, p[2], .62 * s, o.dome || c, { h: .8, on: .05, n: 10, m: 4, fin: o.fin, f: .4, au: o.au });
}

// ---- fort on a crag: a stepped way up through the gates, walls along the edge of the rock, and inside them open ground, a tank cut in the rock,
// a roofless hall and a store. A small one (little fame) is a walled outpost with one gate and a look-out tower. ----
function fortHill(k, p, g) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S, Rk, Pv, Gd } = Q, sz = g.size, small = sz < .3, lk = Q.lk = fortLook(g), C = lk.C, sd = g.chance(.5) ? 1 : -1, X = u => sd * u;
  const D = small ? clamp(5.8 + set.relief / 120, 6.2, 8) : clamp(7.4 + set.relief / 110 + sz * 1.5, 8, 11), hw = small ? 20 : 30 + 8 * sz, dep = small ? 30 : 44 + 10 * sz, R = small ? 60 : 70, zB = 14 - R, zF = zB + dep, hF = small ? 6 : 7 + 2 * sz, hS = hF - 1.6;
  const t = 2.6, zc = zF - t / 2, zi = zF - t, gc = g.white(mix(set.ground, set.rock, .3)), pc = mix(st.pave, set.ground, .3), IN = [0, (zB + zF) / 2], rC = small ? 4.2 : 5, rV = small ? 5 : 6.2, roofC = g.snow ? mix(st.roof, SNOW, .8) : st.roof;
  const wall = (u1, z1, u2, z2, y0, h, o = {}) => curtain(Q, k, X(u1), z1, X(u2), z2, y0, h, o.t || t, C, { inside: IN, slits: 1, mer: lk.mer, ...o });
  const tower = (u, z, r, y0, h, o = {}) => bastion(Q, k, g, X(u), z, r, y0, h, C, { mer: lk.mer, ...o });
  const paveTop = (u0, u1, z0, z1) => flat(Pv, Math.min(X(u0), X(u1)), Math.max(X(u0), X(u1)), z0, z1, D + .06, pc);
  // the top of the rock is a floor of its own, and nobody walks in under it
  k.floor(0, (zB + zF) / 2, hw * 2, dep, D).block(0, (zB - 11 + zF) / 2, hw * 2 + 22, dep + 11, -1, D - .3);
  let stops, zFoot, xg = 0;
  if (small) {
    // one gate in the middle of the front, reached by two flights of steps with a landing between them
    const r1 = D * .85, zL = zF + 4.5, zM = zL + r1, zN = zM + 3; zFoot = zN + r1;
    W.box(0, 0, zF + 2.25, 10, D, 4.5, C).box(0, 0, zM + 1.5, 6, D / 2, 3, C); k.floor(0, zF + 2.25, 10, 4.5, D).floor(0, zM + 1.5, 6, 3, D / 2).block(0, zF + 2.25, 10, 4.5, 0, D - .3).block(0, zM + 1.5, 6, 3, 0, D / 2 - .3);
    Q.steps(0, zM, 6, D / 2, D, 'S', C, r1); W.box(0, 0, zL + r1 / 2, 6, D / 2, r1, C); k.block(0, zL + r1 / 2, 6, r1, 0, D / 2 - .3); Q.steps(0, zFoot, 6, 0, D / 2, 'S', C, r1);
    for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { W.box(s * 3.3, 0, zL + (i + .5) * r1 / 4, .6, D - (i + .5) * D / 8 + .75, r1 / 4, C); W.box(s * 3.3, 0, zN + (i + .5) * r1 / 4, .6, D / 2 - (i + .5) * D / 8 + .75, r1 / 4, C); } W.box(s * 3.3, 0, zM + 1.5, .6, D / 2 + .9, 3, C); W.box(s * 4.7, D, zF + 2.4, .6, .9, 4.2, C); }
    wall(hw, zc, 5.5, zc, D - 1.5, hF + 1.5); wall(-5.5, zc, -hw, zc, D - 1.5, hF + 1.5);
    gatehouse(Q, k, g, 0, zF + .5, 0, { w: 11, h: hF + 2.2, d: 5.5, ow: 3.4, oh: 4.4, c: C, y: D, kind: lk.ak, doors: 1, mer: lk.mer, kiosks: lk.rich ? 1.7 : 0 });
    for (const s of [-1, 1]) { tower(s * 8.4, zF - .7, 3.1, D - 1.5, hF + 2.5); tower(s * hw, zF - .3, rC, D - 2.5, hF + 3.5); k.block(s * (hw + 11 + 5.6) / 2, zF + 5.5, hw + 11 - 5.6, 11, -1, D - .3); }
    stops = [g.at(0, zFoot + 9, 0, zF, D + 3), g.at(0, zM + 1.6, 0, zF, D + 3.4), g.at(0, zi - 2.5, 0, zB + 6, D + 2.2), 0];
  } else {
    // a lower gate on the level ground, steps up to a landing under the wall, then a second flight along the wall to the main gate between two bastions
    xg = hw - 13; const run3 = xg - 9, h1 = D * 20 / (20 + run3), zT = zF + 8, zG = zF + 34; zFoot = zT + 20;
    W.box(X(0), 0, zF + 4, 8, h1, 8, C).box(X(4 + run3 / 2), 0, zF + 4, run3, h1, 8, C).box(X((xg + hw - 8) / 2), 0, zF + 4, hw - 3 - xg + 5, D, 8, C);
    k.floor(X(0), zF + 4, 8, 8, h1).block(X(0), zF + 4, 8, 8, 0, h1 - .3).block(X(4 + run3 / 2), zF + 4, run3, 8, 0, h1 - .3).floor(X((xg + hw - 8) / 2), zF + 4, hw - 3 - xg + 5, 8, D).block(X((xg + hw - 8) / 2), zF + 4, hw - 3 - xg + 5, 8, 0, D - .3);
    Q.steps(X(0), zFoot, 5.2, 0, h1, 'S', C, 20); Q.steps(X(4), zF + 4, 8, h1, D, sd > 0 ? 'W' : 'E', C, run3);
    for (let i = 0; i < 10; i++) for (const s of [-1, 1]) W.box(X(s * 2.9), 0, zFoot - (i + .5) * 2, .6, h1 * (i + 1) / 10 + .9, 2, C);
    const n3 = Math.max(3, Math.round(run3 / 1.8)); for (let i = 0; i < n3; i++) W.box(X(4 + (i + .5) * run3 / n3), h1, zT - .3, run3 / n3, (D - h1) * (i + 1) / n3 + .95, .6, C);
    for (const [a, b] of [[-4, -2.6], [2.6, 4]]) W.box(X((a + b) / 2), h1, zT - .3, b - a, .95, .6, C); W.box(X(-3.7), h1, zF + 4, .6, .95, 8, C);
    W.box(X((xg + hw - 8) / 2), D, zT - .3, hw - 3 - xg + 5, .5, .6, C); merlons(W, X(xg - 5), zT - .3, X(hw - 3), zT - .3, D + .5, C, { s: .8, flat: lk.mer === 'f' });
    wall(hw, zc, xg + 5, zc, 0, D + hF); wall(xg - 5, zc, -4.5, zc, 0, D + hF); wall(-4.5, zc, -hw, zc, D - 1.5, hF + 1.5);
    gatehouse(Q, k, g, X(xg), zF + .6, 0, { w: 10, h: hF + 2.4, d: 7.4, ow: 3.6, oh: 4.6, c: C, y: D, kind: lk.ak, doors: 1, mer: lk.mer, kiosks: lk.rich ? 1.8 : 0 });
    tower(xg - 7.8, zF - .4, 3.3, 0, D + hF + 1.2); tower(hw, zF - .3, rC, 0, D + hF + 1.6, { kiosk: lk.rich && sz > .5 ? 3 : 0 }); tower(-hw, zF - .3, rC + .4, D - 2.5, hF + 4.1, { kiosk: lk.rich && sz > .5 ? 3 : 0 });
    k.block(X(-(hw + 11 + 5) / 2), zF + 5.5, hw + 11 - 5, 11, -1, D - .3);
    gatehouse(Q, k, g, 0, zG, 0, { w: 9, h: 6.4, d: 4.5, ow: 3.6, oh: 4.5, c: C, kind: lk.ak, doors: 1, mer: lk.mer, plain: 1 });
    for (const s of [-1, 1]) { curtain(Q, k, s * 4.5, zG - 2.2, s * 11, zG - 2.2, 0, 4.4, 1.4, C, { inside: [0, zG - 20], mer: lk.mer, slits: 1 }); bastion(Q, k, g, s * 12.4, zG - 2.2, 2.4, 0, 5.8, C, { mer: lk.mer }); }
    for (const s of [-1, 1]) tower(s * (hw + .2), (zF + zB) / 2, 3.6, D - 2.5, hS + 3.3);
    stops = [g.at(0, zG + 10, X(5), zF, D + 3), g.at(X(xg - 1.6), zF + 6.6, X(xg + .5), zF, D + 2.7), g.at(X(2), zi - 8, 0, zB + 6, D + 2.4), 0];
  }
  const zS = zFoot + (small ? 24 : 27); g.path([[0, Math.min(R - 5, zS + 14)], [0, zFoot]], 4.4, pc);
  // side walls, a low parapet along the back, bastions at the back corners and one in the middle of the back to look out from
  wall(-hw + t / 2, zF - 1, -hw + t / 2, zB + 1, D - 1.5, hS + 1.5); wall(hw - t / 2, zB + 1, hw - t / 2, zF - 1, D - 1.5, hS + 1.5);
  for (const s of [-1, 1]) { curtain(Q, k, s * rV * .8, zB + .45, s * hw, zB + .45, D - 1, 1.95, .9, C, { mer: '', foot: false, slits: 0 }); tower(s * hw, zB + .3, rC - .5, D - 2.5, hS + 3.1); }
  const vy = D + 2.4, vz = zB - 1; W.lathe(0, D - 2.5, vz, [[rV + .5, 0], [rV, 4.9]], C, lk.sq ? 8 : 18, !!lk.sq); ringWall(W, 0, vy, vz, rV - .28, .9, .55, C, (x, z) => z < vz + rV * .6 || Math.abs(x) > 1.9);
  k.floor(0, vz, rV * 1.45, rV * 1.45, vy).block(0, vz, rV * 1.6, rV * 1.6, D - 1, vy - .1); stops[3] = g.at(X(-rV * .45), vz - rV * .1, X(hw + 9), zB - hw * .5, vy + 1.25); Q.steps(0, vz + rV * .72 + 3.8, 3.2, D, vy, 'S', C, 3.8); cannon(Q, k, g, X(2.4), vz - rV + 3, vy, PI);
  for (const sx of [-1.78, 1.78]) for (let j = 0; j < 3; j++) { const zt = vz + rV * .72, z1 = zt + 2.85 - j * .95, hj = (vy - D) * (3.8 - (z1 - .95 - zt)) / 3.8 + .45; W.box(sx, D, z1 - .475, .34, hj, .95, C); k.block(sx, z1 - .475, .34, .95, D, D + hj); }   // stepped cheek walls, so that the flight is entered only at its foot   // the last stop: from the edge of the bastion, level, along the back wall to the corner tower and the land beyond
  // the rock itself, with boulders at its foot (and built into the walls where forts are raised on granite tors)
  const foot = crag(Q, g, -hw, hw, zB, zF, D, { skip: small ? (x, z) => z > zF - 1 && Math.abs(x) < 5.6 : (x, z) => z > zF - 3 && sd * x > -5 }), tor = st.key === 'dravida' || st.key === 'kalinga';
  foot.forEach((q, j) => { if (j % (tor ? 2 : 4)) return; const s = (tor ? 1.5 : .9) + g.r() * (tor ? 1.8 : 1.1); boulder(Rk, g.r, q[0], s * .3, q[2], s * 1.3, s, s * 1.15, mix(set.rock, lt(set.rock, .2), g.r() * .6)); k.block(q[0], q[2], s * 1.7, s * 1.7, 0, 2.5); g.keep(q[0], q[2], s * 1.6 + 1); });
  if (tor) for (const [u, z] of [[-hw - 1, zF - 9], [-hw * .55, zF + 1.2], [hw + 1, zB + 12], [-hw - 1.2, zB + 9]]) { const s = 2.2 + g.r() * 1.2; boulder(Rk, g.r, X(u), D - .6, z, s * 1.3, s, s * 1.2, lt(set.rock, .1)); }
  // inside the walls
  const tk = small ? [X(-10), zB + 11, 9, 7] : [X(13.5), zB + 12, 13, 9]; flatHole(Gd, -hw, hw, zB, zF, tk[0] - tk[2] / 2, tk[0] + tk[2] / 2, tk[1] - tk[3] / 2, tk[1] + tk[3] / 2, D, gc); cistern(Q, k, g, tk[0], tk[1], tk[2], tk[3], D, C);
  if (small) {
    paveTop(-1.6, 1.6, vz + rV * .72 + 3.8, zF - 5); ruinHall(Q, k, g, X(10), zB + 12.5, 12, 7.5, D, C, { kind: lk.ak, sd });
    watchtower(Q, k, g, X(-13), zi - 5.5, D, hF + 5, 4.6, C, { roof: lk.pit ? roofC : 0, mer: lk.mer }); Q.treeSeat(X(8.5), zi - 6, C, 2.2, D);
  } else {
    paveTop(xg - 2, xg + 2, zi - 15, zF - 6.8); paveTop(-hw + 14, xg + 2, zi - 15, zi - 11); paveTop(-1.6, 1.6, vz + rV * .72 + 3.8, zi - 15);
    ruinHall(Q, k, g, X(-15.5), zB + 14.5, 18, 9, D, C, { kind: lk.ak, sd: -sd }); granary(Q, k, g, X(hw - 6.2), zi - 15, 6, 13, D, C);
    baradari(Q, k, g, X(-hw + 9), zi - 18.5, 8, 6, D, C, { kind: lk.ak, roof: lk.pit ? 'hip' : 'flat', rc: roofC, kiosks: lk.rich });
    if (lk.rich) {   // a palace block whose balconies look out over the front wall
      const bx = X(-hw + 14), bz = zi - 5.5, bh = hF + 5.5, F = face(S, bx, bz + 4, 0), Fb = face(S, bx, bz - 4, PI); W.box(bx, D, bz, 16, bh, 8, C); S.box(bx, D + bh, bz, 16.6, .3, 8.6, lk.L);
      for (const u of [-5.2, 0, 5.2]) jharokha(F, u, D + bh - 3.3, 1.5, lk.L, lk.ak); for (const u of [-2.6, 2.6]) F.win(u, D + bh - 2.9, .9, 1.5, lk.ak, dk(C, .55), lk.L);
      for (let j = 0; j < 2; j++) for (const u of [-5.4, -1.8, 1.8, 5.4]) Fb.win(u, D + 1.4 + j * 4.2, 1, 1.7, lk.ak, dk(C, .55), lk.L); Fb.rect(0, D, 2.2, 2.9, lk.L, .04).panel(0, D, 1.6, 2.6, lk.ak, DARK, .08);
      for (const s of [-1, 1]) kiosk(S, bx + s * 6.6, D + bh + .3, bz, 2.3, lk.L, lk.L, 8, { au: Q.Au }); k.block(bx, bz, 16, 8, D, D + bh + 3); g.keep(bx, bz, 9);
    } else watchtower(Q, k, g, X(-hw + 9), zi - 6, D, hF + 6, 6, C, { roof: lk.pit ? roofC : 0, mer: lk.mer });
    Q.treeSeat(X(9), zi - 19.5, C, 2.4, D);
  }
  // the ground below: a notice board and a seat under a tree by the way in, rocks in the scrub, and no trees to hide the view from the look-out
  Q.board(X(-7.5), zS - 15, sd * .6); Q.treeSeat(X(11), zS - 13, C, 2.2); Q.bench(X(7.6), zS - 13, -sd * PI / 2);
  for (let i = 0; i < 9; i++) { const a = g.rg(-1.1, 1.1) + (i % 2 ? .0 : PI), d = g.rg(20, R - 8), x = Math.sin(a) * d * 1.2, z = zFoot + 8 + Math.abs(Math.cos(a)) * g.rg(-4, 26), s = g.rg(.6, 1.5); if (Math.abs(x) < 5 || Math.hypot(x, z) > R - 4) continue; boulder(Rk, g.r, x, s * .25, z, s * 1.4, s * .8, s * 1.1, set.rock); k.block(x, z, s * 1.6, s * 1.6, 0, 2); g.keep(x, z, s * 1.6 + .6); }
  const open = (x, z) => z > zB + 2 || Math.abs(x) > 9 + (zB + 2 - z) * .45 || z < zB - 62, wood = set.wet || set.flora === 'lush' || set.flora === 'conifer' ? 2 : 1;
  g.trees(26 * wood, 30, R + 4, { ok: open }).scatter('bush', 18, 24, R - 3, { ok: open }).scatter(['grass', 'bush'], 16, 22, R - 4).birds(7, { y: D + hF + 6, z: zB }); Q.done();
  return {
    R, ground: set.ground, label: 'hill fort',
    ...g.stops(stops, g.at(0, zS, X(small ? 0 : 4), zF, D + 2.5)),
    see: g.tell(['The way up', ['The gates', 'The way into a hill fort usually climbs in turns under the walls, so that nobody could rush the gate. The great doors are often studded with iron spikes, set high to stop an elephant from being used to push them in.'],
      ['Inside the walls', 'The level ground inside a hill fort often held store houses for grain and powder and tanks cut into the rock, which kept rain water through the dry months. Many of the halls in such forts stand roofless today.'],
      ['The look-out', 'Hill forts were usually built to watch the roads, passes and fields below them, and old guns often still lie on their bastions. ' + VIEW]])
  };
}

// rows of windows on a wall face (see face()) w wide, from height y to y + h. o: storeys, bays, kind (arch of the windows), trim, dark,
// jh (balconies on brackets: 'top' storey, 'all' upper storeys, 'alt' every other bay, 'mid' the middle bay), door ('mid' or the number of a bay), blind (no windows in the ground storey)
function facade(F, w, y, h, c, o = {}) {
  const st = o.storeys || Math.max(1, Math.round(h / 3.7)), fh = h / st, nb = o.bays || Math.max(1, Math.round(w / 3.3)), bw = w / nb, kind = o.kind || 'p', trim = o.trim || lt(c, .2), dark = o.dark || mix(c, DARK, .7);
  for (let s = 0; s < st; s++) {
    const v = y + s * fh; if (s) F.box(0, v - .12, w + .1, .2, .12, trim);
    for (let b = 0; b < nb; b++) {
      const u = (b + .5 - nb / 2) * bw, mid = nb % 2 === 1 && b === (nb - 1) / 2;
      if (s === 0 && o.door !== undefined && (o.door === 'mid' ? mid : b === o.door)) { F.rect(u, v, Math.min(2.4, bw * .8), Math.min(3.2, fh - .5), trim, .04).panel(u, v, Math.min(1.8, bw * .6), Math.min(2.9, fh - .7), kind, DARK, .08); continue; }
      if (s === 0 && o.blind) continue;
      const jh = o.jh === 'all' ? s > 0 : o.jh === 'top' ? s === st - 1 && st > 1 : o.jh === 'alt' ? s > 0 && (b + s) % 2 === 0 : o.jh === 'mid' ? s > 0 && mid : false;
      if (jh) jharokha(F, u, v + fh * .22, Math.min(bw * .5, fh * .42), trim, kind === 'r' ? 'r' : 'c', { au: o.au, dark }); else F.win(u, v + fh * .3, Math.min(1.15, bw * .38), Math.min(1.7, fh * .46), kind, dark, trim);
    }
  }
}
// a closed palace block of several storeys with rows of windows all round; its front (+z) may carry balconies, its roof kiosks or a tiled roof.
// o: kind, jh (see facade), door, back (a doorway in the -z side), kiosks (their width), roof (colour of a hipped roof) and pitch, blind, storeys,
// bays (of the front), faces (which sides are drawn: some of 'fblr'), M (the collector its walls are drawn in), trim, dark
function mahal(Q, k, g, x, z, w, d, h, y, c, o = {}) {
  const { S } = Q, M = o.M || Q.W, trim = o.trim || lt(c, .2), kind = o.kind || 'c', fs = o.faces || 'fblr', fo = { kind, trim, dark: o.dark, storeys: o.storeys };
  M.box(x, y, z, w, h, d, c); if (o.roof) roofHip(S, x, y + h, z, w, d, Math.min(w, d) * (o.pitch || .3), o.roof, .7); else S.box(x, y + h, z, w + .7, .3, d + .7, trim).box(x, y + h + .3, z, w + .1, .6, d + .1, c);
  if (fs.includes('f')) facade(face(S, x, z + d / 2, 0), w, y, h, c, { ...fo, bays: o.bays, jh: o.jh ?? 'top', door: o.door, au: Q.Au, blind: o.blind });
  if (fs.includes('b')) facade(face(S, x, z - d / 2, PI), w, y, h, c, { ...fo, door: o.back });
  for (const s of [-1, 1]) if (fs.includes(s < 0 ? 'l' : 'r')) facade(face(S, x + s * w / 2, z, s * PI / 2), d, y, h, c, fo);
  if (o.kiosks && !o.roof) for (const s of [-1, 1]) kiosk(S, x + s * (w / 2 - o.kiosks * .8), y + h + .9, z, o.kiosks, trim, o.dome || trim, 8, { au: Q.Au });
  k.block(x, z, w, d, y, y + h + 3); g.keep(x, z, Math.hypot(w, d) / 2 + 1);
}
// a long low range of rooms behind a row of arches (barracks, stables, stores). (x, z): its middle; its front looks along ry (a multiple of PI / 2).
// o: kind, roof (colour of a tiled roof; none: a flat roof with a parapet)
function range(Q, k, g, x, z, ry, len, dp, h, c, o = {}) {
  const { W, S } = Q, y = o.y || 0, fx = Math.sin(ry), fz = Math.cos(ry), ax = Math.abs(fx) > .5, n = Math.max(2, Math.round(len / 3.6)), F = face(S, x + fx * dp / 2, z + fz * dp / 2, ry), trim = lt(c, .18), w = ax ? dp : len, d = ax ? len : dp;
  W.box(x, y, z, w, h, d, c).box(x, y, z, w + .4, .35, d + .4, dk(c, .12));
  for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * len / n; F.rect(u, y + .35, len / n - .7, h - .9, trim, .04).panel(u, y + .35, len / n - 1.2, h - 1.2, o.kind || 'p', i % 3 === 1 ? '#3b2d24' : dk(c, .5), .08); if (i % 3 === 1) F.rect(u, y + .35, len / n - 1.5, h - 2, '#5a4030', .1); }
  if (o.roof) roofHip(S, x, y + h, z, w, d, Math.min(w, d) * .34, o.roof, .8); else S.box(x, y + h, z, w + .5, .22, d + .5, trim).box(x, y + h + .22, z, w, .45, d, c);
  k.block(x, z, w, d, y, y + h + 3); g.keep(x, z, Math.max(w, d) / 2 + 1);
}
// a gun bastion on the back wall of a fort on level ground. The wall is t thick and hW high and its inner face is the line z = zw. The bastion is a
// broad round tower of radius r, no higher than the wall-walk, with a low parapet and gun ports. Behind it a platform from x0 to x1 joins it to steps
// that climb from the court at sx. The wall between x - r + .3 and x + r - .3 must be built without battlements and without a block. Returns the middle [x, z].
function gunBastion(Q, k, g, x, zw, hW, t, y0, c, r, x0, x1, sx) {
  const { W } = Q, zc = zw - t - 1.2, run = hW * 1.3, zp = zw + 6, pw = x1 - x0, px = (x0 + x1) / 2, wl = r - .3, port = (qx, qz) => qz < zw - t + .25;
  W.lathe(x, y0, zc, [[r + Math.min(.9, (hW - y0) * .06), 0], [r, hW - y0]], c, 20).lathe(x, hW - 1.3, zc, [[r + .02, 0], [r + .2, .1], [r + .2, .32], [r + .02, .4]], lt(c, .16), 20, true, false).box(px, 0, zw + 3, pw, hW, 6, c);
  ringWall(W, x, hW, zc, r - .35, .7, .7, c, port); ringWall(W, x, hW + .7, zc, r - .35, .55, .7, c, (qx, qz, i) => port(qx, qz) && i % 2 === 0);
  for (const [a, b] of [[x0, sx - 1.8], [sx + 1.8, x1]]) if (b - a > .3) W.box((a + b) / 2, hW, zp - .25, b - a, .9, .5, c); for (const e of [x0 + .25, x1 - .25]) W.box(e, hW, zw + 2.75, .5, .9, 5.5, c);
  k.floor(px, zw + 3, pw, 6, hW).floor(x, zw - t / 2, wl * 2, t, hW).floor(x, zc, r * 1.24, r * 1.24, hW).floor(x, zc - .41 * r, .6 * r, .82 * r, hW);
  k.block(px, zw + 3, pw, 6, 0, hW - .3).block(x, zw - t / 2, wl * 2, t, y0, hW - .3).block(x, zc, r * 1.6, r * 1.6, y0, hW - .3);
  Q.steps(sx, zp + run, 3.4, 0, hW, 'S', c, run); g.keep(x, zw + 5, 8); g.keep(x, zc, r + 1.5); return [x, zc];
}

// ---- fort on the plain: a moat (dry where the land is dry) crossed by a bridge, a walled court before the main gate and massive bastions at the
// corners. A small one is a garhi: a walled enclosure with one gate, a house, a well and a tree. ----
function fortPlain(k, p, g) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S, Rk } = Q, sz = g.size, small = sz < .3, lk = Q.lk = fortLook(g), C = lk.C, sd = g.chance(.5) ? 1 : -1, X = u => sd * u, roofC = g.snow ? mix(st.roof, SNOW, .8) : st.roof;
  // a little-known fort is a small one, and the seed decides its plan (square, broad or deep), the shape of its towers, where its gate stands and what is inside
  const pv = small ? g.ri(0, 2) : 0, bv = small ? g.ri(0, 2) : 0, gv = small ? g.ri(0, 2) : 0, hv = small ? g.ri(0, 2) : 0, mid = small && g.chance(.5), noChief = st.key === 'kerala' || ['Tamil Nadu', 'Goa', 'Puducherry'].includes(p.st), bo = bv === 1 ? { n: 8 } : bv === 2 ? { sq: 1 } : {};
  const hw = small ? [19, 23, 17][pv] : 30 + 8 * sz, dep = small ? [32, 29, 35][pv] : 52 + 8 * sz, hW = small ? 6.2 + (pv === 2 ? .8 : 0) : 8.5 + 2.5 * sz, t = small ? 2.2 : 3, gx = gv === 2 ? X(-(hw - 12.5)) : 0, R = small ? 62 : 86, zB = small ? -34 : 22 - R, zF = zB + dep, zc = zF - t / 2, zi = zF - t, pc = mix(st.pave, set.ground, .25), IN = [0, (zB + zF) / 2];
  const poly = st.key === 'nagara' ? 8 : 0, wet = !set.dry && set.biome !== 'desert', uL = small ? 7 : hw * .42, rL = small ? 5 : 6.5;
  const wall = (u1, z1, u2, z2, o = {}) => curtain(Q, k, X(u1), z1, X(u2), z2, o.y0 ?? -.4, hW + .4, t, C, { inside: IN, slits: 1, mer: lk.mer, ...o });
  // walls and bastions
  const gw = small ? 5 : 6.5; curtain(Q, k, hw, zc, gx + gw, zc, -.4, hW + .4, t, C, { inside: IN, slits: 1, mer: lk.mer }); curtain(Q, k, gx - gw, zc, -hw, zc, -.4, hW + .4, t, C, { inside: IN, slits: 1, mer: lk.mer }); wall(-hw + t / 2, zF - 1, -hw + t / 2, zB + 1); wall(hw - t / 2, zB + 1, hw - t / 2, zF - 1);
  const a0 = X(uL) - rL + .3, a1 = X(uL) + rL - .3; curtain(Q, k, -hw, zB + t / 2, a0, zB + t / 2, -.4, hW + .4, t, C, { inside: IN, slits: 1, mer: lk.mer }); curtain(Q, k, a0, zB + t / 2, a1, zB + t / 2, -.4, hW + .4, t, C, { inside: IN, mer: '', block: false }); curtain(Q, k, a1, zB + t / 2, hw, zB + t / 2, -.4, hW + .4, t, C, { inside: IN, slits: 1, mer: lk.mer });
  const rC = small ? 4.2 : 6.5, yb = small ? -.4 : -3.2; for (const a of [-1, 1]) for (const b of [0, 1]) bastion(Q, k, g, a * hw, b ? zF - .4 : zB + .4, rC, yb, hW + 1.5 - yb, C, { mer: lk.mer, kiosk: lk.rich && b && (small ? bv === 2 && gv !== 1 : sz > .55) ? (small ? 2.6 : 3.4) : 0, ...bo });
  if (mid) for (const a of [-1, 1]) bastion(Q, k, g, a * (hw + .2), (zF + zB) / 2 + 1, 3.2, -.4, hW + 1.6, C, { mer: lk.mer, ...bo });
  if (!small) { for (const a of [-1, 1]) { for (const f of [1 / 3, 2 / 3]) bastion(Q, k, g, a * (hw + .3), zF - dep * f, 4, -1.6, hW + 2.4, C, { mer: lk.mer }); } bastion(Q, k, g, X(-hw * .42), zB - .3, 4, -1.6, hW + 2.4, C, { mer: lk.mer }); }
  // the gate: between two bastions, or a taller gate tower by itself, or set to one side next to a single bastion
  const gh = small ? hW + (gv === 1 ? 4.4 : 2.6) : hW + 3.6, gd = small ? 5 : 9; gatehouse(Q, k, g, gx, zF + .8, 0, { w: small ? 10 : 13, h: gh, d: gd, ow: small ? 3.4 : 4.2, oh: small ? 4.4 : 5.6, c: C, kind: lk.ak, doors: 1, mer: lk.mer, kiosks: lk.rich ? (small ? (gv === 1 ? 2.1 : 1.7) : 2.2) : 0 });
  if (gv !== 1) for (const a of [-1, 1]) if (gv === 0 || a * sd > 0) bastion(Q, k, g, gx + a * (small ? 7.6 : 9.7), zF - .5, small ? 3 : 3.8, -.4, hW + (small ? 1.9 : 2.9), C, { mer: lk.mer, n: poly, kiosk: lk.rich && !small ? 2.5 : 0, ...(small ? bo : {}) });
  let stops, zS;
  if (small) {
    zS = zF + 26; g.path([[gx, Math.min(R - 5, zS + 12)], [gx, zi - 3]], 4.2, pc).pave(gx, zi - 9, gv === 2 ? 13 : 20, 12, pc);
    Q.treeSeat(gx + X(10), zS - 12, C, 2.3); Q.bench(gx + X(6.4), zS - 12, -sd * PI / 2); Q.board(gx + X(-7), zS - 13, sd * .6);
    // inside, against the back wall: the house of the family that held the fort (of two storeys, or a tower house with a low wing, or a long low house).
    // In the far south and in Goa, where small forts were mostly posts of a garrison, a range of barracks takes its place
    const hx = X(-(hw - t - 8)), hz = zB + t + 5, hc = lk.rich ? C : mix(st.plaster, C, .35), ho = { kind: lk.ak, door: 'mid', roof: lk.pit ? roofC : 0, kiosks: 0 };
    if (noChief) range(Q, k, g, hx, zB + t + 3.8, 0, 14, 5.4, 3.7, C, { kind: lk.ak, roof: roofC });
    else if (hv === 1) { mahal(Q, k, g, hx - sd * 3.2, hz, 7.6, 7.5, 10.6, 0, hc, { ...ho, jh: lk.rich ? 'top' : 'none', storeys: 3, bays: 2, kiosks: lk.rich ? 2 : 0 }); mahal(Q, k, g, hx + sd * 3.9, hz - .6, 6.2, 6.3, 3.7, 0, hc, { ...ho, jh: 'none', storeys: 1, bays: 2, faces: sd > 0 ? 'fbr' : 'fbl' }); }
    else if (hv === 2) mahal(Q, k, g, hx, hz - .4, 14, 6.7, 4, 0, hc, { ...ho, jh: 'none', storeys: 1, bays: 5, kiosks: lk.rich ? 1.9 : 0 });
    else mahal(Q, k, g, hx, hz, 14, 7.5, 7.2, 0, hc, { ...ho, jh: lk.rich ? 'mid' : 'none' });
    range(Q, k, g, X(-hw + t + 2.8), zF - 11.5, sd > 0 ? PI / 2 : -PI / 2, 12, 5, 3.4, C, { kind: lk.ak, roof: lk.pit ? roofC : 0 }); Q.well(X(10.5), zi - 7, C, 1.2); Q.treeSeat(X(5.5), zB + 16.5, C, 2.1);
    stops = [g.at(gx, zF + 17, gx, zF, 4.5), g.at(gx + X(1), zi - 5, hx + sd * 2, zB + 8, 3), g.at(hx + sd * 5, zB + t + 17, hx, zB + t + 6, noChief || hv === 2 ? 2.6 : 3.6)];
  } else {
    // the moat is a ditch in the ground, with water in it where the land is not dry
    const mi = [hw + 3, zB - 3, zF + 20], mo = [hw + 15, zB - 15, zF + 32], tx = X(-hw + 17), tz = zF - 19;
    k.height = (x, z) => { if (Math.abs(x - tx) < 6.2 && Math.abs(z - tz) < 7.7) return -1.75; const a = Math.abs(x), o = Math.min(mo[0] - a, z - mo[1], mo[2] - z), i = Math.max(a - mi[0], mi[1] - z, z - mi[2]); return o > 0 && i > 0 ? -2.8 * sst(0, 2.6, Math.min(o, i)) : 0; };
    if (wet) (k.pools ||= []).push([0, zF + 26, mo[0] * 2, 12, -1.1], [0, zB - 9, mo[0] * 2, 12, -1.1], [-hw - 9, (mi[1] + mi[2]) / 2, 12, mi[2] - mi[1], -1.1], [hw + 9, (mi[1] + mi[2]) / 2, 12, mi[2] - mi[1], -1.1]);
    arcade(W, 0, -3, zF + 26, PI / 2, 13, 3.12, 5.2, 2, { ow: 4.2, oh: 2.3, kind: 'r', c: C }); for (const a of [-1, 1]) W.box(a * 2.35, .12, zF + 26, .5, .9, 13, C); k.floor(0, zF + 26, 5.2, 13, .12).block(0, zF + 26, 5.2, 13, -4, -.4);
    zS = zF + 49; g.path([[0, Math.min(R - 5, zS + 12)], [0, zF + 32.4]], 4.6, pc).path([[0, zF + 19.6], [0, zi - 3]], 4.6, pc);
    // the barbican: a walled court before the main gate, with a gate of its own at the head of the bridge
    for (const a of [-1, 1]) { curtain(Q, k, a * 11, zF + .5, a * 11, zF + 18.2, 0, 5.6, 1.6, C, { inside: [0, zF + 9], mer: lk.mer, slits: 1 }); curtain(Q, k, a * 4.5, zF + 18.2, a * 11, zF + 18.2, 0, 5.6, 1.6, C, { inside: [0, zF + 9], mer: lk.mer, slits: 1 }); bastion(Q, k, g, a * 11, zF + 18.2, 2.5, 0, 6.9, C, { mer: lk.mer }); }
    gatehouse(Q, k, g, 0, zF + 19.4, 0, { w: 9, h: 7.4, d: 4.4, ow: 3.6, oh: 4.6, c: C, kind: lk.ak, doors: 1, mer: lk.mer, plain: 1 }); g.pave(0, zF + 9.5, 20.4, 16, pc);
    W.box(X(-7.6), 0, zF + 4.4, 4.4, 3, 3.6, C).box(X(-7.6), 3, zF + 4.4, 4.8, .25, 4, lk.L); face(S, X(-7.6), zF + 6.2, 0).rect(0, 0, 1.5, 2.3, lk.L, .04).panel(0, 0, 1.1, 2.1, lk.ak, DARK, .08); k.block(X(-7.6), zF + 4.4, 4.4, 3.6, 0, 4); Q.bench(X(7.6), zF + 6, -sd * PI / 2); Q.lamp(X(8.6), zF + 15.6, 3.8); Q.lamp(X(-8.6), zF + 15.6, 3.8);
    // inside: a hall of audience in the middle, a tank, a long range for the garrison, a palace block at the back
    const zC = zF - 31; g.pave(0, zC, 26, 17, pc).path([[0, zi - 3], [0, zC + 8.5]], 4, pc).path([[X(uL - 2.3), zC - 8.5], [X(uL - 2.3), zB + t + 6 + hW * 1.3]], 3.4, pc);
    baradari(Q, k, g, 0, zC, 12, 8.4, 0, C, { kind: lk.ak, nx: 3, nz: 2, h: 4.6, roof: lk.pit ? 'hip' : 'flat', rc: roofC, kiosks: lk.rich });
    cistern(Q, k, g, tx, tz, 10, 13, 0, C); flatHole(Q.Pv, tx - 7.4, tx + 7.4, tz - 8.9, tz + 8.9, tx - 5.7, tx + 5.7, tz - 7.2, tz + 7.2, .06, pc); k.floor(tx, tz, 14.8, 17.8, 0); granary(Q, k, g, X(-hw + 7), zi - 9, 6, 12, 0, C);
    range(Q, k, g, X(hw - t - 3.4), zF - 27, sd > 0 ? -PI / 2 : PI / 2, 32, 6, 4.2, C, { kind: lk.ak, roof: lk.pit ? roofC : 0 }); Q.well(X(hw - 15), zF - 13, C); Q.treeSeat(X(9.5), zF - 17, C, 2.4);
    if (lk.rich && sz > .45) mahal(Q, k, g, X(-hw + 14.5), zB + t + 6, 19, 8, 11, 0, C, { kind: lk.ak, door: 'mid', kiosks: 2.4 }); else ruinHall(Q, k, g, X(-hw + 14.5), zB + t + 6.5, 18, 9, 0, C, { kind: lk.ak, sd: -sd });
    for (const [u, z] of [[-9, zF - 12], [-hw + 9, zC - 4], [hw - 13, zC - 10]]) if (set.trees[0]) g.plant(set.trees[0], X(u), z, 1.1);
    k.light(0, 4.4, zF + 12, '#ffc27a', 22, 18);
    stops = [g.at(0, zF + 37, 0, zF, hW * .6), g.at(X(2.5), zF + 13.5, 0, zF, hW * .75), g.at(X(1.5), zF - 15, X(-3), zC, 3)];
  }
  // the gun bastion on the back wall is the place to look out from
  const gb = small ? gunBastion(Q, k, g, X(uL), zB + t, hW, t, -.4, C, rL, Math.min(X(1.2), X(hw - t)), Math.max(X(1.2), X(hw - t)), X(hw - t - 1.7)) : gunBastion(Q, k, g, X(uL), zB + t, hW, t, -3.2, C, rL, X(uL) - 6.2, X(uL) + 6.2, X(uL - 2.3));
  cannon(Q, k, g, gb[0] + sd * rL * .33, gb[1] - rL * .45, hW, PI); stops.push(g.at(gb[0] - sd * 1.5, gb[1] - rL * .25, X(-hw * .75), zF, hW + (small ? .9 : 1.2)));   // from the outer edge of the bastion back across the court to the far corner, level
  const m = small ? 6 : 16, out = (x, z) => Math.abs(x) > hw + m || z > zF + (small ? 8 : 33) || z < zB - m, open = (x, z) => out(x, z) && (z > zB - 6 || Math.abs(x - X(uL)) > 9 + (zB - 6 - z) * .45 || z < zB - 66), wood = set.wet || set.flora === 'lush' || set.flora === 'conifer' ? 2 : 1;
  g.trees(small ? 24 : 30, 24, R + 4, { ok: open }).scatter('bush', 16, 24, R - 3, { ok: open }).scatter(['grass', 'bush'], 14, 22, R - 4, { ok: out }).birds(6, { y: hW + 8, z: zF - 10 }); Q.done();
  return {
    R, ground: set.ground, label: small ? 'small fort' : undefined,
    ...g.stops(stops, g.at(gx, zS, gx, zF, hW * .55)),
    see: g.tell(small ? ['The way in', noChief ? ['The court', 'Many of the lesser-known forts of the coasts and of the far south are small: a walled enclosure with a single gate and, inside it, barracks, a store and a well. This model shows a small fort of that kind.']
        : ['The court', 'Many of the lesser-known forts of the plains are garhis: small forts, often the walled seat of a local chief or landholder, with a house, a well and a store inside walls with a single gate. This model shows a fort of that kind.'],
      noChief ? ['The barracks', 'The garrison of a small fort usually lived in a low range of rooms inside the walls, close to the stores of grain and powder. Small forts like this were held by local rulers and, near the coasts, often by the European trading companies.']
        : ['The house', 'The family that held such a fort usually lived in a house inside the walls, with the stores and the animals close by. In times of trouble the people of the village often took shelter in the court.'],
      ['The look-out', 'Even a small fort usually had a place on its walls from which to watch the road and the fields. ' + VIEW]]
      : [wet ? 'The moat and the bridge' : 'The dry moat and the bridge', ['The outer gate', 'A fort on open ground has no cliff to protect it, so its builders usually gave it a moat, thick walls and a gate behind a gate. The walled court between the two gates is a barbican: attackers who broke through the first gate stood in it under fire from the walls above.'],
        ['Inside the walls', 'The court of such a fort often held a hall where its commander sat in audience, a tank or a well, and long ranges of rooms for the garrison, the horses and the stores.'],
        ['The look-out', 'The bastions of a fort on the plain are usually its strongest part: broad towers that carried the heaviest guns and covered the walls between them. ' + VIEW]])
  };
}

// a tower like a lighthouse: a square base, a round white shaft, a gallery and a glazed lantern under a small dome
function seaTower(Q, k, g, x, z, h, c) {
  const { W, S } = Q, wh = '#e9e6dc', y1 = 2.6, y2 = y1 + h; W.box(x, 0, z, 5.4, y1, 5.4, c); S.box(x, y1, z, 5.8, .2, 5.8, lt(c, .15)); face(S, x, z + 2.7, 0).rect(0, 0, 1.5, 2.2, lt(c, .2), .04).panel(0, 0, 1.1, 2, 'r', DARK, .08);
  S.lathe(x, y1 + .2, z, [[2.2, 0], [1.6, h - .2]], wh, 16).lathe(x, y1 + h * .45, z, [[1.95, 0], [1.85, h * .12]], '#a8483a', 16, true, false).lathe(x, y2, z, [[1.6, 0], [2.5, .25], [2.5, .4]], lt(c, .1), 16, true);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; S.post(x + Math.cos(a) * 2.4, y2 + .4, z - Math.sin(a) * 2.4, .04, .9, IRON, .04, 4); } S.lathe(x, y2 + 1.25, z, [[2.44, 0], [2.44, .07], [2.36, .07]], IRON, 16, true, false);
  S.lathe(x, y2 + .4, z, [[1.25, 0], [1.25, 1.9]], '#a9c9d2', 8, true); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; S.post(x + Math.cos(a) * 1.27, y2 + .4, z - Math.sin(a) * 1.27, .05, 1.9, IRON, .05, 4); }
  S.lathe(x, y2 + 2.3, z, [[1.55, 0], [1.55, .12]], IRON, 12, true); dome(S, x, y2 + 2.42, z, 1.4, '#a8483a', { h: .75, n: 12, fin: IRON, f: .5 });
  for (const [a, v] of [[PI * 1.5, .3], [PI * 1.5, .62], [0, .45], [PI, .45]]) { const rr = 2.2 - .6 * v + .03; face(S, x + Math.cos(a) * rr, z - Math.sin(a) * rr, Math.atan2(Math.cos(a), -Math.sin(a))).rect(0, y1 + h * v, .4, .9, DARK, .01); }
  k.block(x, z, 5.4, 5.4, 0, 40); g.keep(x, z, 4.5);
}
// ---- fort on the shore: it stands out into the water with low, thick walls and gun ports facing the water, a bastion in the water and a signal tower.
// The words say "the sea" only when the sight's own words do ----
function fortSea(k, p, g) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S, Rk, Gd } = Q, sz = g.size, lk = fortLook(g), euro = ['kerala', 'dravida', 'bengal', 'kalinga', 'assam'].includes(st.key), C = euro && g.chance(.5) ? mix(lk.C, '#d6d0c2', .4) : lk.C, mer = euro ? 'f' : 'p', sd = g.chance(.5) ? 1 : -1, X = u => sd * u, bySea = seaWords(g);
  const hw = 22 + 10 * sz, wz = 8, zF = wz + 12, zB = wz - 30 - 10 * sz, hW = 5 + 1.4 * sz, hP = hW - 1.1, t = 3, tS = 5, R = 76, zS = zF + 27, IN = [0, (zF + zB) / 2], court = mix(set.ground, set.shore, .45), pc = mix(st.pave, set.shore, .3), roofC = st.roof, rB = 6.5 + 1.5 * sz, zQ = zB - 1.5;
  g.sea(wz); flat(Gd, -hw, hw, zB, wz, 0, g.white(court)); k.floor(0, (zB + wz) / 2, hw * 2, wz - zB, 0);
  // the landward wall with the gate, the side walls running out into the water, and the thick sea wall whose top is a walk for the gunners
  for (const a of [-1, 1]) { curtain(Q, k, a * 5, zF - t / 2, a * hw, zF - t / 2, -.5, hW + .5, t, C, { inside: IN, slits: 1, mer }); curtain(Q, k, a * (hw - t / 2), zF - 1, a * (hw - t / 2), zB + 1, -3.5, hW + 3.5, t, C, { inside: IN, mer }); }
  gatehouse(Q, k, g, 0, zF + .5, 0, { w: 10, h: hW + 3.5, d: 5.6, ow: 3.4, oh: 4.2, c: C, kind: euro ? 'r' : lk.ak, doors: !euro, mer });
  W.box(0, -3.5, zB + tS / 2, hw * 2, hP + 3.5, tS, C).box(0, -3.5, zB + tS / 2 - .4, hw * 2 + .8, 2.7, tS + .8, dk(C, .14)).box(0, hP, zB + .5, hw * 2, .45, 1, C);
  for (const a of [-1, 1]) merlons(W, a * (rB - .5), zB + .5, a * hw, zB + .5, hP + .45, C, { flat: 1, s: 1.9, h: .36, t: 1 });
  k.floor(0, zB + tS / 2, hw * 2, tS, hP).block(0, zB + tS / 2, hw * 2, tS, -4, hP - .3);
  W.lathe(0, -3.5, zQ, [[rB + .9, 0], [rB, hP + 3.5]], C, 20); ringWall(W, 0, hP, zQ, rB - .5, .45, 1, C, (x, z) => z < zB + .3);
  for (let i = 0, m = Math.floor(TAU * rB / 3); i < m; i++) { const a = (i + .5) / m * TAU; if (Math.sin(a) < -.35) continue; merlon(W, Math.cos(a) * (rB - .5), hP + .45, zQ - Math.sin(a) * (rB - .5), a + PI / 2, 1.8, .68, 1, C, true); }
  k.floor(0, zQ, rB * 1.45, rB * 1.45, hP).block(0, zQ - rB * .4, rB * 1.6, rB * .8, -4, hP - .3);
  for (const a of [-1, 1]) for (const b of [0, 1]) { const x = a * hw, z = b ? zF - 1 : zB + 1, h = hW + .8;
    if (euro) { W.box(x, -3.5, z, 8.6, h + 3.5, 8.6, C, PI / 4); for (let q = 0; q < 4; q++) { const c0 = q * PI / 2, c1 = c0 + PI / 2, r = 5.6; merlons(W, x + Math.cos(c0) * r, z - Math.sin(c0) * r, x + Math.cos(c1) * r, z - Math.sin(c1) * r, h, C, { flat: 1, s: 1.3, h: .7 }); } k.block(x, z, 8.6, 8.6, -4, h + 2); g.keep(x, z, 7); }
    else bastion(Q, k, g, x, z, 5, -3.5, h + 3.5, C, { mer }); }
  // rocks in the water at the foot of the walls
  for (let i = 0; i < 14; i++) { const q = i / 13, s = g.rg(.9, 1.9), side = i % 3, x = side === 2 ? (q - .5) * hw * 2.2 : (side ? 1 : -1) * (hw + 1.5 + g.r() * 2.5), z = side === 2 ? zB - 2 - g.r() * 3 - (Math.abs(x) < rB + 2 ? rB : 0) : wz - 3 - q * (wz - 3 - zB); boulder(Rk, g.r, x, -1.7, z, s * 1.4, s * .9, s * 1.2, mix(set.rock, '#3c4244', .35)); }
  // inside: the gunners' steps, barracks, a powder store, a well and the tower
  const run = hP * 1.5; Q.steps(X(6), zB + tS + run, 3.4, 0, hP, 'S', C, run); g.path([[0, zS + 10], [0, zF - 5.4]], 4.2, pc).path([[0, zF - 5.4], [0, wz - 4], [X(6), zB + tS + run + 1.5]], 3.6, pc);
  range(Q, k, g, X(hw - t - 3.4), (zF + zB) / 2 + 3, sd > 0 ? -PI / 2 : PI / 2, 22 + 8 * sz, 6.4, 4, euro ? mix(st.plaster, C, .4) : C, { kind: euro ? 'r' : lk.ak, roof: lk.pit || euro ? roofC : 0 });
  seaTower(Q, k, g, X(-hw + 9.5), zB + tS + 8, 11 + 5 * sz, C); granary(Q, k, g, X(-hw + 7.5), zF - 11, 5.4, 9, 0, C); Q.well(X(-6.5), zF - 12, C, 1.2);
  cannon(Q, k, g, 0, zQ - rB + 3, hP, PI); cannon(Q, k, g, X(rB - 3.2), zQ - 1.2, hP, PI - sd * 1.05); cannon(Q, k, g, X(-hw * .52), zB + 2.6, hP, PI); cannon(Q, k, g, X(hw * .6), zB + 2.6, hP, PI);
  if (set.trees.includes('palm')) k.scatter('palm', [[X(-9), 0, zF - 6, 1, 1], [X(9), 0, wz - 7, 1.1, 2.4], [X(-hw + 6), 0, wz - 3, .9, 4], [X(11), 0, zF - 8, .95, 5]]);
  Q.board(X(-7), zS - 14, sd * .6); Q.bench(X(6.5), zS - 12, -sd * PI / 2);
  g.trees(20, 22, R + 22).scatter('bush', 12, 20, R - 3).scatter('grass', 12, 18, R - 4).birds(9, { y: hW + 10, z: zB }); Q.done();
  return {
    R, ground: court, label: bySea ? 'coastal fort' : 'fort by the water',
    ...g.stops([g.at(X(hw + 14), wz + 7, X(hw - 3), zB + 4, 2.4), g.at(X(3), zF - 9, X(-hw + 9.5), zB + tS + 8, 7), g.at(X(5), zB + 2.7, X(hw), zB - 3, hP + .4), g.at(X(-1.2), zQ + .5, X(-2), zQ - 80, hP - 5)], g.at(0, zS, 0, zF, hW * .8)),
    see: g.tell(['The walls in the water', ['The court', bySea ? 'A fort on the coast was usually a small town of its own: barracks, a powder store, a well of fresh water and often a tower from which to signal to ships or to show a light.' : 'A fort beside open water was usually a small town of its own: barracks, a powder store, a well of fresh water and often a tower from which to signal to boats or to show a light.'],
      bySea ? ['The sea wall', 'Walls that face the sea are usually low and very thick, so that they could take cannon fire and carry heavy guns of their own. The gaps in the parapet are the gun ports.'] : ['The water wall', 'Walls that face open water are usually low and very thick, so that they could take cannon fire and carry heavy guns of their own. The gaps in the parapet are the gun ports.'],
      bySea ? ['The sea bastion', 'From bastions like this one the guns of a coastal fort covered the anchorage and the mouth of the harbour. ' + VIEW] : ['The water bastion', 'From bastions like this one the guns of such a fort covered the landing place and the boats that passed. The map cannot tell whether this water is the open sea, a creek, a lagoon or a tidal river. ' + VIEW]])
  };
}

// does the sight's own name, or the opening of its description, speak of the sea? The terrain cannot tell the open sea from a lagoon, a creek or a
// tidal river, so without such a word a scene says "the water"
const seaWords = g => g.named('sea', 'seaside', 'seashore', 'ocean', 'island', 'marine', 'coast', 'coastal', 'beach') || g.opens('sea', 'seaside', 'seashore', 'ocean', 'island', 'marine', 'coast', 'coastal', 'beach');
// ---- fort: the form follows the real land. Only the sight's own name, or the opening words of its description, may call a level site a hill fort ----
function fort(k, p, g) {
  const s = g.set, hilly = g.named('hill', 'hills', 'hilltop', 'hillock', 'rock', 'giri') || g.opens('hill', 'hilltop', 'hillock', 'mountain');
  if (!hilly && s.coast && s.alt <= 35 && s.relief < 100 && (seaWords(g) || s.seaKm <= .55)) return fortSea(k, p, g);
  if (hilly || s.relief >= 110 || s.slope >= .06) return fortHill(k, p, g);
  return fortPlain(k, p, g);
}

// ---- pieces of a palace ----
const SHUT = '#3f6b52', LATERITE = '#9a5a44', GRANITE = '#8f8b80', PFORM = { maru: 'rajput', nagara: 'mughal', bengal: 'rajbari', assam: 'brick', kalinga: 'rajbari', deccan: 'wada', kerala: 'kerala', dravida: 'south', himalaya: 'lodge', tibetan: 'tibetan' };
// a round column with a square base and capital
const column = (B, x, y, z, r, h, c, n = 10) => B.post(x, y, z, r * 1.9, .2, c, r * 1.9, 4, PI / 4).post(x, y + .2, z, r, h - .46, c, r * .86, n).post(x, y + h - .26, z, r * 1.5, .26, c, r * 1.9, 4, PI / 4);
// two storeys of verandas in front of the wall face F, w wide and h high: floors, a rail, columns, an entablature and a parapet, and a shuttered
// door or window in every bay. o: e (depth), col, shut
function verandas(F, w, h, o = {}) {
  const n = Math.max(2, Math.round(w / 3.2)), bw = w / n, e = o.e || 2, hc = h / 2, col = o.col || '#f4efe2', sh = o.shut || SHUT;
  F.box(0, 0, w, .35, e + .25, dk(col, .14)).box(0, hc - .14, w, .28, e + .1, col).box(0, h - .62, w, .62, e + .15, col).box(0, h, w, .66, .2, col, e - .1).box(0, hc + .14, w - .5, .5, .07, col, e - .3).box(0, hc + .86, w - .5, .09, .1, dk(col, .12), e - .32);
  for (let i = 0; i <= n; i++) { const u = -w / 2 + i * bw + (i === 0 ? .32 : i === n ? -.32 : 0), q = F.at(u, 0, e - .3); column(F.B, q[0], .35, q[2], .26, hc - .49, col); column(F.B, q[0], hc + .14, q[2], .22, h - .76 - hc, col); }
  for (let i = 0; i < n; i++) { const u = -w / 2 + (i + .5) * bw, ww = Math.min(1.5, bw * .5); for (const v of [.35, hc + .14]) F.rect(u, v, ww, hc * .62, col, .03).rect(u, v, ww - .3, hc * .62 - .15, sh, .05); }
}
// the side of a range that looks on a court: a row of arches below and windows above. fh: the height of the ground storey
function courtFace(F, w, h, fh, c, o = {}) {
  const n = Math.max(1, Math.round(w / 3.4)), bw = w / n, trim = o.trim || lt(c, .2), dark = o.dark || mix(c, DARK, .7), kind = o.kind || 'p', ah = Math.min(fh, h) - .7;
  for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * bw; F.rect(u, .1, bw - .8, ah, trim, .04).panel(u, .1, bw - 1.3, ah - .25, kind, dark, .08); }
  if (h > fh + 2) facade(F, w, fh, h - fh, c, { kind, trim, dark, bays: n, storeys: o.storeys });
}
// a dial without numerals on a wall face: a pale disc in a dark ring, twelve ticks and two hands
function dial(F, cu, cv, r, hr, mn) {
  const disc = (rr, e, c) => F.B.poly(Array.from({ length: 20 }, (_, i) => F.at(cu + Math.cos(i / 20 * TAU) * rr, cv + Math.sin(i / 20 * TAU) * rr, e)), c); disc(r * 1.14, .05, '#5a5148'); disc(r, .09, '#f1ead8');
  for (let i = 0; i < 12; i++) bar(F, cu, cv, i / 12 * TAU, r * (i % 3 ? .84 : .76), r * .94, i % 3 ? .04 : .07, .12, DARK); bar(F, cu, cv, hr, -r * .1, r * .52, .075, .14, DARK); bar(F, cu, cv, mn, -r * .12, r * .8, .05, .16, DARK); disc(r * .07, .18, IRON);
}
// an open hall on stone pillars under a tiled roof, on a low plinth that can be walked on
function pillarHall(Q, k, g, x, z, w, d, y, c, rc) {
  const { W, S } = Q, ph = .45, h = 3, nx = Math.max(2, Math.round(w / 2.5)), nz = Math.max(1, Math.round(d / 2.6)), fy = y + ph;
  W.box(x, y, z, w + 1.2, ph, d + 1.2, dk(c, .16)); k.floor(x, z, w + 1.2, d + 1.2, fy);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const px = x - w / 2 + i * w / nx, pz = z - d / 2 + j * d / nz; column(S, px, fy, pz, .17, h, c, 8); k.block(px, pz, .46, .46, fy, fy + h); }
  S.box(x, fy + h, z, w + .7, .26, d + .7, lt(c, .06)); roofHip(S, x, fy + h + .26, z, w + .7, d + .7, Math.min(w, d) * .36, rc, 1); g.keep(x, z, Math.hypot(w, d) / 2 + 1.2); return fy;
}
// a square basin of water with a stone bowl standing in it
function fountain(Q, k, g, x, z, s, c) {
  g.pond(x, z, s, s, { kerb: c, kt: .45, kh: .35 }); Q.S.lathe(x, -.1, z, [[.5, 0], [.32, .5], [.22, 1.2], [.95, 1.42], [1, 1.55], [.2, 1.5], [.16, 2], [.5, 2.15], [.52, 2.24], [.001, 2.3]], lt(c, .15), 12, true); g.keep(x, z, s / 2 + 1.5);
}
// what the guide says in a palace of each form: the name of the kind, then the titles and texts of the stops
const PTEXT = {
  rajput: ['courtyard palace', 'The court', 'The palaces of western India usually grew round courts: an outer one for audiences and business, inner ones for the family. Balconies that jut out under small domes, latticed windows and domed kiosks at the corners of the roof are the usual marks of the Rajput style, which this model follows.',
    'Across the court', 'The rooms that look down on a court were often screened with stone lattices, so that the women of the house could watch the life below without being seen.',
    'The garden pavilion', 'Open pavilions like this one usually stood in a palace garden as places to sit in the breeze. Many palaces of this kind are museums, hotels or family homes today, and what is shown inside differs from place to place.'],
  haveli: ['haveli', 'The court', 'A haveli is a town mansion built round courts, usually by a merchant or a noble family.',
    'Across the court', 'The outer court of a haveli was usually the place for guests and business, and the family lived round an inner court behind it. Balconies and lattices let the household look out without being seen.',
    'The garden pavilion', 'Open pavilions like this one usually stood in a garden beside the house as places to sit in the breeze.'],
  mughal: ['courtyard palace', 'The court', 'Across the northern plains the palaces of the later centuries usually followed the fashion of the Mughal court: ranges and pavilions round courts and gardens, in red sandstone or white marble, with cusped arches, deep stone eaves and domed kiosks on the roof.',
    'Across the court', 'The private rooms usually lay furthest from the gate. Water was often led through such courts in channels and basins to cool the air in the hot months.',
    'The garden pavilion', 'Open pavilions like this one usually stood in a palace garden as places to sit in the breeze. Many old palaces stand empty today or serve as museums.'],
  rajbari: ['colonnaded mansion', 'The court', 'Mansions of this kind were usually built in colonial times by rulers, landholders and rich merchants who took up European fashions: a long front of columns, verandas on both floors and louvred shutters against the sun and the rain.',
    'Across the court', 'Life in such a house turned inwards, to the court. The verandas round it joined the rooms and gave shade, and the household gathered here for its festivals.',
    'The pond', 'A large pond or a garden usually lay beside a house of this kind. Many such mansions are still family homes, and others have become museums, schools or offices.'],
  bengal: ['rajbari', 'The court', 'A rajbari is the mansion of a landed family of Bengal. It usually has a long front of columns with verandas on both floors and louvred shutters, and behind it a court where the life of the house went on.',
    'The pillared hall', 'In Bengal the court of such a house often ends in a pillared hall, the thakur dalan, where the festivals of the family are held. The model leaves the hall empty.',
    'The pond', 'A large pond usually lies beside a rajbari: the household bathed and washed in it, and it was often stocked with fish. Many of these houses are still family homes, and some are crumbling.'],
  wada: ['courtyard mansion', 'The court', 'In the Maratha country the traditional great house is the wada: rooms of timber and brick round one or more open courts, often behind a strong gate of stone, with upper floors that usually rest on wooden pillars. This model follows that tradition.',
    'Across the court', 'The court was the heart of such a house, used for meetings, ceremonies and daily work. Larger wadas often had fountains fed from wells or from a distant reservoir.',
    'The well', 'The stone base and the spiked doors made such a house hard to break into. The well, the stables and the stores usually lay close by.'],
  kerala: ['palace of Kerala', 'The inner court', 'The palaces of Kerala are usually low halls of timber and laterite under steep tiled roofs, built round an inner court that is open to the sky. The wide eaves and the slatted gables keep out the monsoon rain and let the air through.',
    'Across the court', 'Timber does most of the work in such a building: pillars, beams and ceilings are of wood, and the walls are coated with lime plaster. Many palaces of this kind are museums today.',
    'The pond', 'A bathing pond, often with a small tiled bathing house, usually lies in the grounds of a traditional house or palace in Kerala.'],
  south: ['courtyard palace', 'The court', 'The older palaces and great houses of the south are usually low ranges round a court that is open to the sky: plastered walls, verandas on pillars of stone or wood, and tiled roofs with deep eaves against the sun and the rain. This model follows that tradition.',
    'The pillared hall', 'An open hall on pillars often stood in or beside the court of a southern palace: the place where the ruler or the head of the house received visitors and held audience. The model leaves the hall empty.',
    'The tank', 'A tank or a well usually lay in the grounds of such a house. Many old palaces of the south are museums or offices today, others stand empty, and of some only the foundations are left.'],
  brick: ['brick palace', 'The court', 'In the valleys of the north-east the old palaces that survive are usually of thin burnt brick: ranges with arched doorways round a court, often on a raised base. Halls of timber and bamboo under thatch usually stood beside them, and those have rarely lasted.',
    'Across the court', 'Brick was usually kept for the buildings of the ruler and for temples, while most other houses were of timber, bamboo and thatch. The arches of such palaces are usually low and round.',
    'The pond', 'A large pond often lies beside an old palace of this region: the earth dug from it raised the ground for the buildings, and it held water through the dry months.'],
  saracenic: ['domed palace', 'The court', 'Many princely states built new palaces in late colonial times in a mixed style often called Indo-Saracenic: European plans dressed with domes, pointed arches, kiosks and towers taken from Indian buildings.',
    'Across the court', 'The largest room of such a palace was usually the durbar hall, where the ruler held court on state occasions, often under the main dome.',
    'The bandstand', 'Formal gardens with lawns, fountains and a bandstand were usually laid out before a palace of this kind. Many such palaces are museums, hotels, colleges or public offices today.'],
  lodge: ['hill palace', 'The court', 'In the hills, palaces were usually built like the houses around them, only larger: thick walls of stone below, timber galleries above, and steep roofs of slate or shingle to shed rain and snow.',
    'Across the court', 'The wooden galleries usually face the sun and the court. In the western Himalaya walls were often built of alternate courses of timber and stone, a way of building that stands up well to earthquakes.',
    'The terrace', 'Hill palaces were usually set where they could overlook the valley below. ' + VIEW],
  tibetan: ['palace of the high country', 'The court', 'The palaces of the high country usually look like fortresses: tall whitewashed walls, small windows in dark frames, flat roofs and a dark band below the parapet.',
    'The high block', 'The rooms of the ruler were usually on the top floors, where a timber balcony catches the sun; stores and stables lay below.',
    'The terrace', 'Such palaces were usually built on a spur above the town or the river. ' + VIEW]
};

// ---- palace: a house of rule round a court the visitor can walk into. Its form follows the region, or the word for it in the sight's own name ----
function palace(k, p, g) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S, Au } = Q, sz = g.size, small = sz < .3, key = st.key, sd = g.chance(.5) ? 1 : -1, X = u => sd * u, sn = c => g.snow ? mix(c, SNOW, .8) : c;
  const hav = g.named('haveli', 'havelis'); let form = PFORM[key] || 'mughal';
  // the word for the house in the sight's own name decides before the region does. "Castle" means a mansion only in Bengal; in the south only a name or
  // opening words that point to a princely palace of colonial date bring the domes
  if (g.named('wada', 'rajwada')) form = 'wada'; else if (!['kerala', 'himalaya', 'tibetan'].includes(key) && (g.named('rajbari', 'rajbati', 'kothi', 'mansion') || key === 'bengal' && g.named('castle'))) form = 'rajbari'; else if (hav && key === 'nagara') form = 'rajput';
  else if (key === 'dravida' && (g.named('vilas', 'vilasa', 'jubilee', 'manzil', 'devdi', 'deodi') || g.opens('saracenic', 'maharaja', 'maharajas', 'nizam', 'nizams', 'european'))) form = 'saracenic';
  const painted = hav && key === 'maru', bengal = form === 'rajbari' && g.named('rajbari', 'rajbati'), is = (...f) => f.includes(form), roofC = sn(st.roof), up = mix(st.plaster, '#b5694a', form === 'wada' ? .5 : 0), high = is('lodge', 'tibetan');
  const ker = is('kerala', 'south'), sth = form === 'south', POST = sth ? GRANITE : WOOD, PLC = sth ? dk(GRANITE, .12) : LATERITE, hall = bengal || sth, rear = hall || form === 'tibetan', clock = form === 'saracenic' && (g.named('clock') || g.chance(.4));
  let C, trim, kind, M = W, dark, domeC = '#e7e0cf';
  if (form === 'rajput') { C = g.chance(.4) ? mix('#d8a08a', st.stone, .3) : st.stone; trim = lt(C, .32); kind = 'c'; }
  else if (form === 'mughal') { const marble = g.named('marble', 'moti', 'sheesh', 'shish', 'khas') || g.chance(.25); C = marble ? '#ebe6da' : mix('#a8563f', st.stone, .25); trim = marble ? '#cbbfa8' : '#eadfc8'; kind = 'c'; if (marble) M = S; }
  else if (form === 'rajbari') { C = mix(st.plaster, g.pick(['#e8cf8a', '#e3b9a0', '#e9e2d0', '#d9c7a0']), .6); trim = '#f4efe2'; kind = 'r'; M = S; dark = SHUT; }
  else if (form === 'wada') { C = key === 'deccan' ? st.stone : dk(st.stone, .25); trim = lt(C, .3); kind = 'c'; }
  else if (form === 'kerala') { C = '#efe9dc'; trim = WOOD; kind = 'f'; M = S; dark = '#3d2c20'; }
  else if (form === 'south') { C = g.pick(['#ece2c6', '#e6d2a6', '#eae4d6', '#e2c9a4']); trim = WOOD; kind = 'f'; M = S; dark = '#3d2c20'; }
  else if (form === 'brick') { C = mix('#9c5a44', st.stone, .2); trim = '#dccfb6'; kind = 'r'; }
  else if (form === 'saracenic') { C = g.chance(.5) ? mix('#d9b08c', st.stone, .4) : mix(st.plaster, '#e6d2a8', .5); trim = lt(C, .3); kind = 'p'; M = S; domeC = g.chance(.5) ? '#7fa79a' : '#e7e0cf'; }
  else if (form === 'lodge') { C = st.stone; trim = '#e8e1d2'; kind = 'f'; }
  else { C = '#ece6d6'; trim = '#3a2a22'; kind = 'f'; M = S; dark = '#2a2220'; }
  dark ||= mix(C, DARK, .72);
  const flatTop = is('rajput', 'mughal', 'rajbari', 'saracenic', 'tibetan', 'brick'), two = is('wada', 'lodge'), tw = { kind: 'f', trim: WOOD, dark: '#3d2c20' };
  // a little-known house is a small one, and the seed decides its width, the depth of its court, whether its front has one storey or two and how its roof line runs
  const v1 = g.ri(0, 2), v2 = g.ri(0, 2), low = small && is('rajput', 'mughal', 'saracenic') && g.chance(.45), tops = !small || g.chance(.6), gx = small ? g.rg(0, 1.5) : 0;
  const fh = ker ? 3.4 : 3.9, nW = ker || low ? 1 : small || is('rajbari', 'lodge', 'tibetan', 'brick') ? 2 : sz > .62 ? 3 : 2, hW = nW * fh, hR = (form === 'tibetan' ? nW + 3 : nW + 1) * fh, hb = form === 'wada' ? fh + .5 : fh;
  const Wd = small ? 23 + 4 * v1 : 38 + 14 * sz, dF = ker ? 8 : 7, ds = 6, cd = small ? 11 + 2 * v2 : 17 + 6 * sz, dR = 8.5, gw = small ? 9 : 11, R = small ? 64 : 84, zF = 8, zc0 = zF - dF, zc1 = zc0 - cd, cw = Wd - 2 * ds, zm = (zc0 + zc1) / 2, zRc = zc1 - dR / 2, zS = zF + (ker ? (small ? 19 : 27) : small ? 28 : 37 + 4 * sz), pc = mix(st.pave, set.ground, .2);
  const gateH = ker ? hW : hW + (form === 'rajbari' ? .7 : 2.2 + gx), ow = small ? 3.2 : 3.8, oh = ker ? 2.8 : Math.min(gateH - 2.6, small ? 4.4 : 5.2), zG = zF + .8, zgm = zG - (dF + .8) / 2, F0 = face(S, 0, zG, 0);
  const top = (cx, cz, w, d, h) => { S.box(cx, h, cz, w + .5, .26, d + .5, lt(C, .15)).box(cx, h + .26, cz, w + .1, .6, d + .1, C); if (form === 'tibetan') S.box(cx, h - .75, cz, w + .14, .75, d + .14, '#6a2a24'); };

  // the middle of the front: the gate, with the way through to the court
  gatehouse(Q, k, g, 0, zG, 0, { w: gw, h: gateH, d: dF + .8, ow, oh, c: C, M, dark, kind: is('rajbari', 'lodge') ? 'r' : kind, doors: is('wada', 'rajput'), mer: form === 'wada' ? 'p' : '', kiosks: is('rajput', 'mughal') ? (small ? 1.8 : 2.2) : form === 'saracenic' ? 1.4 : 0, dome: domeC,
    trim: form === 'rajput' ? mix(st.accent, trim, .4) : trim, plain: ker || is('rajput', 'rajbari', 'tibetan'), frame: !ker && !is('rajbari', 'tibetan') });
  if (form === 'rajput') { const js = Math.min(1.9, (gateH - oh - 2.4) / 2.1); if (js > .9) { jharokha(F0, 0, oh + 2, js, trim, 'c', { au: Au, dark }); for (const s of [-1, 1]) F0.win(s * gw * .33, oh + 2.3, .8, 1.4, 'c', dark, trim); } }
  else if (form === 'mughal') for (const s of [-1, 1]) { S.post(s * (gw / 2 - .12), 0, zG + .06, .38, gateH + 1.6, trim, .3, 8); dome(S, s * (gw / 2 - .12), gateH + 1.6, zG + .06, .5, trim, { h: 1.2, n: 8, m: 4, fin: null }); }
  else if (form === 'rajbari') {   // a portico of four tall columns under a pediment
    const e = 2.6, wh = gateH - 2 - oh; for (const u of [-gw / 2 + .5, -ow / 2 - .9, ow / 2 + .9, gw / 2 - .5]) { const q = F0.at(u, 0, e - .45); column(S, q[0], 0, q[2], .42, gateH - .9, trim, 12); k.block(q[0], q[2], .9, .9, 0, gateH); }
    F0.box(0, gateH - .9, gw + .4, .9, e, trim); roofGable(S, 0, gateH, zG + e / 2, gw + .4, e, 2.3, '#8f8a80', true, C, .15); if (wh > 1) F0.rect(0, oh + .7, 1.5, wh, trim, .03).rect(0, oh + .8, 1.2, wh - .2, SHUT, .05);
  } else if (form === 'wada') {   // a gate of stone between two bastions, and over it the gallery where the drums were beaten
    for (const s of [-1, 1]) bastion(Q, k, g, s * (gw / 2 + 1.3), zG - .9, 2.5, 0, gateH - .6, C, { mer: 'p' });
    for (const a of [-1, 1]) for (const b of [-1, 1]) S.box(a * 2.6, gateH, zgm + b * 1.7, .2, 2.5, .2, WOOD); S.box(0, gateH + .8, zgm + 1.7, 5.4, .08, .1, WOOD); roofHip(S, 0, gateH + 2.5, zgm, 5.8, 4, 1.5, roofC, .7);
  } else if (form === 'kerala') {   // a gabled porch on timber posts
    for (const a of [-1, 1]) for (const z of [zG + .5, zG + 3.6]) S.box(a * 2.5, 0, z, .22, hW - .3, .22, WOOD); roofGable(S, 0, hW - .35, zG + 1.7, 6.6, 5, 2.3, roofC, true, WOOD, .6); for (const a of [-1, 1]) k.block(a * 2.5, zG + 3.6, .4, .4, 0, 3);
    roofHip(S, 0, hW, zF - dF / 2, Wd, dF, dF * .5, roofC, 1.1); for (const s of [-1, 1]) { roofGable(S, s * (Wd - dF) / 2, hW + dF * .5 - 1.5, zF - dF / 2, 1.8, 2.8, 1.5, roofC, false, WOOD, .25); roofGable(S, s * Wd / 4, hW + .9, zF - 2.1, 3.4, 2.6, 1.9, roofC, true, WOOD, .3); }
  } else if (form === 'south') {   // a porch on four stone pillars under a tiled roof of its own, and one long tiled roof with deep eaves over the front
    for (const a of [-1, 1]) for (const z of [zG + .6, zG + 3.4]) { column(S, a * 2.7, .3, z, .2, hW - .5, GRANITE, 8); if (z > zG + 1) k.block(a * 2.7, z, .5, .5, 0, 3); } S.box(0, 0, zG + 2, 6.8, .3, 4, PLC).box(0, hW - .2, zG + 2, 6.4, .22, 3.6, WOOD); k.floor(0, zG + 2, 6.8, 4, .3);
    roofHip(S, 0, hW, zF - dF / 2, Wd, dF, dF * .4, roofC, 1.3); roofHip(S, 0, hW + .02, zG + 2, 6.4, 3.6, 1.5, roofC, .8); if (v2) roofGable(S, 0, hW + dF * .4 - 1.3, zF - dF / 2, 3.2, 3, 1.5, roofC, true, C, .3);
  } else if (form === 'saracenic' && !clock) {   // a domed pavilion over the gate
    const tw2 = small ? 4.4 : 5.4; S.box(0, gateH, zgm, tw2 + 1.2, .3, tw2 + 1.2, trim); kiosk(S, 0, gateH + .3, zgm, tw2 * .8, trim, domeC, 8, { au: Au, on: .16 });
  } else if (form === 'saracenic') {   // a clock tower over the gate, under an onion dome
    const tw2 = small ? 5 : 6, th = tw2 + 1.2, hr = g.rg(0, TAU), mn = g.rg(0, TAU); M.box(0, gateH, zgm, tw2, th, tw2, C); S.box(0, gateH + th, zgm, tw2 + .6, .3, tw2 + .6, trim);
    for (const q of [0, 1, -1]) dial(face(S, q * tw2 / 2, zgm + (q ? 0 : tw2 / 2), q * PI / 2), 0, gateH + th * .52, tw2 * .33, hr, mn);
    S.lathe(0, gateH + th + .3, zgm, [[tw2 * .4, 0], [tw2 * .4, .7]], trim, 14); dome(S, 0, gateH + th + 1, zgm, tw2 * .42, domeC, { on: .2, au: Au });
  } else if (form === 'lodge') roofGable(S, 0, gateH, zgm, gw, dF + .8, 2.6, roofC, true, trim, .7);
  else {   // a dark band under the parapet and a painted timber porch
    S.box(0, gateH - .75, zgm, gw + .14, .75, dF + .94, '#6a2a24'); for (const a of [-1, 1]) { S.box(a * (ow / 2 + .5), 0, zG + 1.6, .3, oh + .4, .3, '#7a2f27'); k.block(a * (ow / 2 + .5), zG + 1.6, .5, .5, 0, 3); }
    S.box(0, oh + .4, zG + .9, ow + 2, .3, 1.9, '#7a2f27').box(0, oh + .7, zG + .9, ow + 2.6, .16, 2.3, '#e0b13a');
  }

  // the two wings of the front
  for (const s of [-1, 1]) {
    const w = Wd / 2 - gw / 2, cx = s * (gw / 2 + w / 2), zc = zF - dF / 2, Ff = face(S, cx, zF, 0), Fb = face(S, cx, zc0, PI);
    if (form === 'rajbari') { S.box(cx, 0, zc - 1, w, hW, dF - 2, C).box(cx, hW, zc - 1, w + .2, .22, dF - 1.8, trim); verandas(face(S, cx, zF - 2, 0), w, hW, { col: trim }); facade(Fb, w, 0, hW, C, { kind: 'r', trim, dark }); }
    else if (ker) {   // a plastered wall behind a veranda of posts (timber in Kerala, stone elsewhere in the south) on a plinth of laterite or granite
      const Fk = face(S, cx, zF - 2, 0), n = Math.max(2, Math.round(w / 2.6)); S.box(cx, 0, zc - 1, w, hW, dF - 2, C); Fk.box(0, 0, w, .5, 2, PLC);
      for (let i = 0; i <= n; i++) Fk.post(-w / 2 + i * w / n + (i === 0 ? .2 : i === n ? -.2 : 0), .5, 1.8, sth ? .17 : .13, hW - .5, POST, sth ? .15 : .13, sth ? 8 : 4, PI / 4);
      for (let i = 0; i < n; i++) { const u = -w / 2 + (i + .5) * w / n; i % 2 ? Fk.rect(u, .5, 1.2, 2.2, WOOD, .03).rect(u, .5, .9, 2.05, dark, .05) : Fk.rect(u, 1.3, 1.3, 1.3, WOOD, .03).rect(u, 1.4, 1.05, 1.1, dark, .05); }
      facade(Fb, w, 0, hW, C, { ...tw, dark, storeys: 1 });
    } else if (two) {   // a ground storey of stone, timber and plaster above it, and a pitched roof
      W.box(cx, 0, zc, w, hb, dF, C); S.box(cx, hb, zc, w - .2, hW - hb, dF - .2, up).box(cx, hb - .2, zc, w + .2, .2, dF + .2, trim);
      if (form === 'lodge') { facade(Ff, w, 0, fh, C, { kind: 'r', trim: lt(C, .25), dark, storeys: 1 }); Ff.box(0, fh - .12, w, .12, 1.25, WOOD).box(0, fh + .85, w, .08, .08, WOOD, 1.15); const n = Math.max(2, Math.round(w / 2.4)); for (let i = 0; i <= n; i++) Ff.post(-w / 2 + i * w / n + (i === 0 ? .1 : i === n ? -.1 : 0), fh, 1.15, .07, hW - fh, WOOD, .07, 4, PI / 4); }
      else for (let i = 0, n = Math.max(1, Math.round(w / 4)); i < n; i++) Ff.rect((i + .5 - n / 2) * w / n, hb - 2.2, .18, 1.1, DARK, .03);
      facade(face(S, cx, zF - .1, 0), w - .2, hb, hW - hb, up, { ...tw, storeys: nW - 1 }); courtFace(Fb, w, hW, hb, C, { ...tw, kind });
      roofGable(S, cx, hW, zc + (form === 'lodge' ? .6 : 0), w, dF + (form === 'lodge' ? 1.3 : 0), dF * .34, roofC, false, up, .7);
    } else {
      M.box(cx, 0, zc, w, hW, dF, C); top(cx, zc, w, dF, hW);
      if (form === 'saracenic') courtFace(Ff, w, hW, fh, C, { kind, trim, dark }); else facade(Ff, w, 0, hW, C, { kind, trim, dark, au: Au, jh: form === 'rajput' ? (painted ? 'all' : 'alt') : 'none', blind: form === 'tibetan' });
      courtFace(Fb, w, hW, fh, C, { kind, trim, dark });
      if (form === 'mughal') Ff.box(0, hW - .55, w, .1, 1, trim);
      if (painted) Ff.rect(0, hW - .5, w - .3, .36, '#3f5f8a', .03).rect(0, fh - .42, w - .3, .3, '#b5482f', .03);
      if (is('rajput', 'mughal') && tops) kiosk(S, s * (Wd / 2 - 1.7), hW + .86, zF - 1.7, small ? 2 : 2.5, trim, trim, 8, { au: Au });
      if (form === 'saracenic') { const tx = s * (Wd / 2 - .1); M.post(tx, 0, zF - .1, 2.2, hW + 2, C, 2.2, 8); S.post(tx, hW + 2, zF - .1, 2.45, .28, trim, 2.45, 8); dome(S, tx, hW + 2.28, zF - .1, 2, domeC, { on: .16, au: Au }); k.block(tx, zF - .1, 3.6, 3.6, 0, hW + 4); }
    }
    k.block(cx, zc, w, dF, 0, hW + 3);
  }
  // the ranges at the sides of the court
  for (const s of [-1, 1]) {
    const cx = s * (Wd / 2 - ds / 2), Fo = face(S, s * Wd / 2, zm, s * PI / 2), Fi = face(S, s * (Wd / 2 - ds), zm, -s * PI / 2);
    if (form === 'rajbari') { S.box(cx + s * .8, 0, zm, ds - 1.6, hW, cd, C).box(cx + s * .8, hW, zm, ds - 1.4, .22, cd, trim); verandas(face(S, s * (Wd / 2 - ds + 1.6), zm, -s * PI / 2), cd, hW, { e: 1.6, col: trim }); facade(Fo, cd, 0, hW, C, { kind: 'r', trim, dark }); }
    else if (ker) { const Fk = face(S, s * (Wd / 2 - ds + 1.6), zm, -s * PI / 2), n = Math.max(2, Math.round(cd / 2.6)); S.box(cx + s * .8, 0, zm, ds - 1.6, hW, cd, C); Fk.box(0, 0, cd, .5, 1.6, PLC);
      for (let i = 0; i <= n; i++) Fk.post(-cd / 2 + i * cd / n + (i === 0 ? .2 : i === n ? -.2 : 0), .5, 1.42, sth ? .17 : .13, hW - .5, POST, sth ? .15 : .13, sth ? 8 : 4, PI / 4); for (let i = 0; i < n; i++) Fk.rect(-cd / 2 + (i + .5) * cd / n, .5, 1.1, 2.1, WOOD, .03).rect(-cd / 2 + (i + .5) * cd / n, .5, .8, 1.95, dark, .05);
      facade(Fo, cd, 0, hW, C, { ...tw, dark, storeys: 1 }); roofHip(S, cx, hW, zm, ds, cd, ds * (sth ? .4 : .5), roofC, .9); }
    else if (two) { W.box(cx, 0, zm, ds, hb, cd, C); S.box(cx, hb, zm, ds - .2, hW - hb, cd - .2, up); courtFace(Fi, cd, hW, hb, C, { ...tw, kind }); facade(face(S, s * (Wd / 2 - .1), zm, s * PI / 2), cd - .2, hb, hW - hb, up, { ...tw, storeys: nW - 1 }); roofGable(S, cx, hW, zm, ds, cd, ds * .3, roofC, true, null, .7); }
    else { M.box(cx, 0, zm, ds, hW, cd, C); top(cx, zm, ds, cd, hW); courtFace(Fi, cd, hW, fh, C, { kind, trim, dark }); facade(Fo, cd, 0, hW, C, { kind, trim, dark, blind: form === 'tibetan' }); }
    k.block(cx, zm, ds, cd, 0, hW + 3);
  }
  // the high block at the back of the court
  mahal(Q, k, g, 0, zRc, Wd, dR, hR, 0, form === 'wada' ? up : C, { M: form === 'wada' ? S : M, kind: form === 'lodge' ? 'f' : kind, trim: form === 'wada' || ker ? WOOD : trim, dark: is('wada') ? '#3d2c20' : dark, jh: form === 'rajput' ? 'top' : form === 'mughal' ? 'mid' : 'none', door: 'mid',
    kiosks: is('rajput', 'mughal') ? (small ? 2 : 2.5) : 0, roof: flatTop ? 0 : roofC, pitch: form === 'kerala' ? .5 : sth ? .4 : .3, faces: 'flr', blind: form === 'tibetan', bays: 2 * Math.round(Wd / 6.6) + 1 });
  if (form === 'saracenic') { S.lathe(0, hR + .9, zRc, [[3.3, 0], [3.3, 1]], trim, 16); dome(S, 0, hR + 1.9, zRc, 3.5, domeC, { on: .18, au: Au }); }
  if (form === 'tibetan') { const Fr = face(S, 0, zc1, 0), v = hR - fh * .95, rd = '#7a2f27'; S.box(0, hR - .8, zRc, Wd + .14, .8, dR + .14, '#6a2a24'); Fr.rect(0, v, 5.2, 2.1, dark, .04).box(0, v - .15, 6, .15, 1.2, rd).box(0, v + 2.3, 6.4, .14, 1.4, trim).box(0, v + .8, 6, .08, .08, rd, 1.1); for (const u of [-2.9, -1, 1, 2.9]) Fr.post(u, v, 1.08, .08, 2.3, rd, .08, 4, PI / 4); }

  // the court and what stands in it
  const green = set.flora !== 'none' && key !== 'tibetan'; g.pave(0, zm, cw, cd, pc);
  if (bengal) baradari(Q, k, g, 0, zc1 + (small ? 2.1 : 3.5), Math.min(cw - 3, 16), small ? 3.6 : 5.6, 0, trim, { kind: 'c', nx: small ? 3 : 5, nz: 1, h: 4.4 });
  else if (sth) pillarHall(Q, k, g, 0, zc1 + (small ? 2.6 : 3.6), Math.min(cw - 3.4, 15), small ? 3.2 : 5, 0, lt(GRANITE, .1), roofC);
  else if (form === 'kerala') g.pond(0, zm - 1, small ? 3.4 : 5, small ? 3 : 4, { kerb: LATERITE, lilies: 3 });
  else if (high || form === 'brick') Q.well(0, zm - 1, C, 1.1);
  else fountain(Q, k, g, 0, zm - 1, small ? 2.6 : 3.8, lt(C, .1));
  if (!high && green) { const L = []; for (const a of [-1, 1]) for (const b of [-1, 1]) if (!hall || b > 0) { const x = a * (cw / 2 - 1.3), z = zm + b * (cd / 2 - 1.3); S.box(x, 0, z, 1, .5, 1, lt(C, .08)); k.block(x, z, 1, 1, 0, 1.3); L.push([x, .45, z, .6, a + b]); } k.scatter('bush', L); }
  // the forecourt: lawns either side of the way in, a basin before the larger houses, lamps, seats and a blank board
  const basin = !small && is('rajput', 'mughal', 'saracenic', 'rajbari'), fz = zF + 16;
  if (basin) { g.path([[0, Math.min(R - 5, zS + 16)], [0, fz + 5.5]], 4.2, pc).path([[0, fz - 5.5], [0, zc0 - .5]], 4.2, pc).pave(0, fz, 12, 11, pc); fountain(Q, k, g, 0, fz, 4.6, lt(C, .1)); } else g.path([[0, Math.min(R - 5, zS + 16)], [0, zc0 - .5]], 4.2, pc);
  for (const s of [-1, 1]) { if (green) g.lawn(s * (Wd / 4 + 1.7), zF + 14.5, Wd / 2 - 3.6, 19, set.grass).bed(s * (Wd / 4 + 1.7), zF + 4, Wd / 2 - 7, 1.5, small ? 6 : 10); Q.lamp(s * 3.3, zF + 6.5, 3.8); }
  Q.treeSeat(X(small ? 16 : 11), zF + (small ? 10 : ker ? 17 : 25), C, 2.2); Q.bench(X(small ? 12.4 : 7.6), zF + (small ? 11 : ker ? 17.5 : 25.5), -sd * PI / 2); Q.board(X(-6), zS - (ker ? 8 : 11), sd * .5); if (!small && green) g.avenue(0, zF + 7, zF + 31, 8, { half: Wd / 2 - 1.5 });
  if (ker) {   // behind the start: a gatehouse with a tiled gable in the wall of the grounds
    const zw = zS + 8; gatehouse(Q, k, g, 0, zw, 0, { w: 5.6, h: 3.1, d: 3, ow: 2.6, oh: 2.5, c: C, M: S, kind: 'f', mer: '', plain: 1, frame: false, trim: WOOD }); roofGable(S, 0, 3.1, zw - 1.5, 7, 4.4, 1.9, roofC, true, WOOD, .7);
    for (const s of [-1, 1]) { const L = Wd / 2 + 1.2; W.box(s * (2.8 + L / 2), 0, zw - 1.5, L, 1.5, .5, PLC); S.box(s * (2.8 + L / 2), 1.5, zw - 1.5, L, .12, .7, dk(PLC, .2)); k.block(s * (2.8 + L / 2), zw - 1.5, L, .6, 0, 2.2); }
  } else if (form === 'rajbari') for (const s of [-1, 1]) { const zw = zS + 3.5; S.box(s * 3.2, 0, zw, 1, 3.2, 1, trim).box(s * 3.2, 3.2, zw, 1.3, .25, 1.3, trim); k.block(s * 3.2, zw, 1, 1, 0, 3.4); g.fence(s * 3.7, zw, s * (Wd / 2 + 3), zw, 1.5, '#3a4043'); k.block(s * (3.7 + Wd / 2 + 3) / 2, zw, Wd / 2 - .7, .3, 0, 1.7); }
  // something more to find at the side of the grounds
  const xf = X(-(Wd / 2 + 9)), zf = zF + 8; let s4 = g.at(X(-(Wd / 2 - 4.5)), zF + 19, xf, zf, 2.4);
  if (is('rajput', 'mughal')) baradari(Q, k, g, xf, zf, 7, 7, 0, C, { kind, nx: 2, nz: 2, h: 3.6, kiosks: !small });
  else if (form === 'saracenic') { W.lathe(xf, 0, zf, [[4.4, 0], [4.2, .5]], lt(C, .1), 8, true); kiosk(S, xf, .5, zf, 5.2, trim, domeC, 8, { au: Au }); k.block(xf, zf, 6.6, 6.6, 0, 6); g.keep(xf, zf, 6); }
  else if (ker || is('rajbari', 'brick')) {
    g.pond(xf, zf, 12, 9, { kerb: ker ? PLC : lt(C, .1), lilies: 5 }); if (set.trees[0]) for (const q of [-1, 0, 1]) g.plant(set.trees[(q + 1) % set.trees.length], xf + q * 5.2, zf - 7.6);
    if (form === 'kerala') { const bx = xf + sd * 7.9; S.box(bx, 0, zf, 3, 2.4, 3.4, C).box(bx, 0, zf, 3.16, .4, 3.56, LATERITE); face(S, bx, zf + 1.7, 0).rect(0, .4, 1.1, 1.8, WOOD, .03).rect(0, .4, .84, 1.66, dark, .05); face(S, bx - sd * 1.5, zf, -sd * PI / 2).rect(0, .4, 1.1, 1.8, WOOD, .03).rect(0, .4, .84, 1.66, dark, .05); roofHip(S, bx, 2.4, zf, 3, 3.4, 1.4, roofC, .6); k.block(bx, zf, 3, 3.4, 0, 4); g.keep(bx, zf, 3); }
  }
  else if (form === 'wada') { Q.well(xf, zf, C); cart(Q, k, g, xf - sd * 4.5, zf + 3.5, .6); Q.treeSeat(xf - sd * 7.5, zf - 3, C, 2.2); s4 = g.at(X(-(Wd / 2 + 2)), zF + 15.5, xf, zf, 1.6); }
  else { const tx = X(-(Wd / 2 + 9)), tz = zc1 - 3; W.box(tx, 0, tz - 2.6, 13, .8, .5, C); k.block(tx, tz - 2.6, 13, .6, 0, 1.4); Q.bench(tx - 3, tz, PI); Q.bench(tx + 3, tz, PI); s4 = g.at(tx + sd * .6, tz + 3.4, tx - sd * 4, -R * 3, 0); }
  const out = (x, z) => (Math.abs(x) > Wd / 2 + 4 || z > zF + 31 || z < zc1 - dR - 4) && !(sd * x < -(Wd / 2 - 6) && sd * x > -(Wd / 2 + 21) && z > zF - 5 && z < zF + 24), view = (x, z) => !(z < zc1 + 8 && sd * x < -(Wd / 2 + 1) && sd * x > -(Wd / 2 + 18) - (zc1 - z) * .45), ok = high ? (x, z) => out(x, z) && view(x, z) : out;
  g.trees(small ? 22 : 28, Wd / 2 + 8, R + 4, { ok }).scatter('bush', 12, Wd / 2 + 6, R - 3, { ok }).scatter(['flower', 'grass'], 12, 14, R - 4, { ok: out }).birds(6, { y: hR + 8, z: zm });
  Q.done();
  const T = PTEXT[hav && form === 'rajput' ? 'haveli' : bengal ? 'bengal' : form], dials = clock ? ' A clock tower was a favourite feature; the dials of this model carry no numerals.' : '';
  // one stop looks from the gate to the back of the court and one from the back to the gate range; where a hall or a high block closes the court, the look at it comes second
  const sIn = g.at(X(cw * .22), zc0 - 2.5, X(-cw * .1), zc1, hall ? 3 : hR * .45), sBack = hall ? g.at(X(-(cw / 2 - 2.3)), zc1 + (small ? 6 : 8.5), X(cw * .32), zc0, hW * .5) : g.at(X(-cw * .3), zc1 + 2.4, X(cw * .14), zc0, hW * .55);
  const more = T !== PTEXT.haveli ? '' : painted ? ' In parts of Rajasthan the walls of such houses were often covered with paintings; this model shows only bands of colour, because the map does not know what is painted on the real house.' : ' Its carved balconies and its doorway usually face the street, and the rooms open on the courts within.';
  return {
    R, ground: set.ground, label: hav ? 'haveli' : bengal ? 'rajbari' : form === 'wada' && g.named('wada', 'rajwada') ? 'wada' : undefined, people: Math.round(12 + 14 * sz),
    ...g.stops([g.at(X(8.5), zF + 15, X(-1.5), zF, hW * .62), rear ? sBack : sIn, rear ? sIn : sBack, s4], g.at(0, zS, 0, zF, form === 'saracenic' ? hW * .85 : low ? hW : hW * .6)),
    see: g.tell(['The front', [T[1], T[2] + more + dials], [T[3], T[4]], [T[5], T[6]]])
  };
}

// ---- gate: a city gate standing by itself. The road runs through a tall archway between two bastions, with stubs of the old wall to each side
// and the market street of the town behind it ----
function townGate(k, p, g) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, Rk } = Q, sz = g.size, small = sz < .3, lk = fortLook(g), C = lk.C, sd = g.chance(.5) ? 1 : -1, X = u => sd * u, R = 62;
  const three = g.named('teen', 'tripolia', 'tripoliya') || g.named('tin') && g.named('darwaza', 'darwaja', 'darwaaza'), ow = three ? 3.3 : small ? 4 : 4.6 + sz * .8, oh = small ? 5.6 : 6.6 + 2 * sz, pitch = ow + 2.3, w = three ? pitch * 2 + ow + 4.4 : small ? 10.5 : 12.5 + 3 * sz, h = oh + (small ? 3.9 : 4.8 + sz), d = small ? 6 : 8;
  const zG = 2, zb = zG - d, rb = small ? 2.7 : 3.2 + sz * .8, xb = w / 2 + rb * .45, hs = h * .62, Ls = small ? 9 : 13, road = mix(st.pave, '#77736c', .35), ns = small ? 3 : 4, zs = zb - 17, zE = zs - ns * 3.2 - 7;
  gatehouse(Q, k, g, 0, zG, 0, { w, h, d, ow, oh, c: C, kind: lk.ak, n: three ? 3 : 1, pitch, doors: 1, mer: lk.mer, kiosks: lk.rich ? (small ? 1.8 : 2.3) : 0 });
  for (const s of [-1, 1]) {
    bastion(Q, k, g, s * xb, zG - 1.2, rb, 0, h - 1, C, { n: 8, mer: lk.mer, kiosk: lk.rich && !small ? rb * .8 : 0 });
    // what is left of the town wall: a length of it that breaks off in steps, with fallen stone at its end
    const x0 = s * (xb + rb - .4), x1 = s * (xb + rb + Ls), zw = zG - d / 2; curtain(Q, k, x0, zw, x1, zw, 0, hs, 2.4, C, { inside: [0, zG - 30], mer: lk.mer, slits: 1 });
    for (let i = 0; i < 3; i++) W.box(x1 + s * (.8 + i * 1.5), 0, zw, 1.6, hs * (.7 - i * .22), 2.4 - i * .2, dk(C, .05)); k.block(x1 + s * 2.4, zw, 4.8, 2.6, 0, 3); g.keep(x1 + s * 3, zw, 5);
    for (let i = 0; i < 3; i++) boulder(Rk, g.r, x1 + s * (5.4 + i * 1.3), .2, zw + (i - 1) * 1.6, .7, .45, .6, dk(C, .1));
    shops(Q, k, g, s * 7.7, zs, -s * PI / 2, ns, 6.4, 7); Q.lamp(s * 4.4, zG + 9, 4); Q.lamp(s * (w / 2 + .8), zb - 2.6, 4);
  }
  // the road, the market street inside the gate and the open ground outside it
  g.path([[0, R - 6], [0, zE + 6.6]], 6.4, road).path([[-27, zE + 3.4], [27, zE + 3.4]], 6.4, road).pave(0, zs, 15.4, ns * 6.4 + 4, road); shops(Q, k, g, 0, zE, 0, 3, 6.4, 7);
  Q.stall(X(5.9), zb - 12, -sd, CLOTH[1], GOODS); Q.stall(X(-5.9), zb - 21, sd, CLOTH[3], GOODS); cart(Q, k, g, X(-5), zb - 8.5, .4);
  Q.treeSeat(X(-12), zG + 14, C, 2.3); Q.bench(X(-8.4), zG + 14.5, sd * PI / 2); Q.board(X(8), zG + 25, -sd * .5); Q.stall(X(10.5), zG + 7.5, 0, CLOTH[0], GOODS); cart(Q, k, g, X(-9.5), zG + 6.5, 1.1);
  const ok = (x, z) => Math.abs(x) > (z > zG + 4 ? 7 : 19);
  g.trees(24, 15, R + 20, { ok }).scatter('bush', 10, 16, R - 3, { ok }).scatter('grass', 10, 12, R - 4, { ok }).birds(6, { y: h + 7, z: zG }); Q.done();
  return {
    R, ground: set.ground, label: three ? 'gateway of three arches' : undefined, people: Math.round(14 + 12 * sz),
    ...g.stops([g.at(X(10), zG + 16, X(-1), zG, h * .5), g.at(X(.9), zG + 6.5, 0, zb, oh * .55), g.at(X(-1.2), zb - 13, X(1), zb - 45, 2.4), g.at(X(1.6), zb - 24, 0, zb, h * .55)], g.at(0, zG + 31, 0, zG, h * .5)),
    see: g.tell(['The gate from outside', ['The archway', 'A city gate was usually built tall enough for an elephant with a howdah to pass, and its doors were often studded with iron spikes. The rooms over the arch usually housed the guard, and sometimes the drummers who marked the hours.'],
      ['Inside the gate', 'A walled town usually had several gates, each often named for the place its road led to or for the trade carried on beside it. Markets tend to gather just inside a gate, where travellers and goods came into the town.'],
      ['The town side', 'Most town walls were pulled down as towns grew, so a gate often stands alone today with only stubs of the wall to either side. Traffic often still passes through the old arch or round it.']])
  };
}

// ---- the gate of a fort: steps climb to a gatehouse between two bastions on a footing of rock, the wall runs on to either side, and behind the
// spiked doors lies a walled court with the rooms of the guard and, shut, the next gate. For gates on steep land and for those whose own words say fort ----
function fortGate(k, p, g) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S, Rk, Gd } = Q, sz = g.size, lk = Q.lk = fortLook(g), C = lk.C, sd = g.chance(.5) ? 1 : -1, X = u => sd * u, R = 62, steep = set.slope >= .085;
  const three = g.named('teen', 'tripolia', 'tripoliya') || g.named('tin') && g.named('darwaza', 'darwaja', 'darwaaza'), ow = three ? 3.2 : 3.6 + sz * .6, oh = 4.6 + sz, pitch = ow + 2.3, gw = three ? pitch * 2 + ow + 4 : 10.5 + sz, hF = 6 + 1.6 * sz, hS = hF - 1.2, t = 2.4;
  const D = steep ? clamp(2.6 + set.slope * 5 + g.rg(0, .6), 3, 4.4) : 1.5, hw = gw / 2 + 10.5, dep = 22, zF = 0, zB = zF - dep, zc = zF - t / 2, zi = zF - t, zm = (zB + zF) / 2, IN = [0, zm], m = 2.2 + 3 + D * .5, lw = gw - 1, run = D * 1.7, zFoot = zF + 4 + run, zS = Math.min(R - 14, zFoot + 22);
  const gc = g.white(mix(set.ground, set.rock, .3)), pc = mix(st.pave, set.ground, .3), roofC = g.snow ? mix(st.roof, SNOW, .8) : st.roof, rB = 3.1, xb = gw / 2 + rB - .3, Ls = 13;
  const wall = (u1, z1, u2, z2, y0, h, o = {}) => curtain(Q, k, X(u1), z1, X(u2), z2, y0, h, o.t || t, C, { inside: IN, slits: 1, mer: lk.mer, ...o });
  // the raised ground behind the gate is a floor of its own, and nobody walks in under it
  k.floor(0, zm, hw * 2, dep, D).block(0, zm - m / 2, hw * 2 + m * 2, dep + m, -1, D - .3); for (const s of [-1, 1]) k.block(s * (hw + m + lw / 2 + .6) / 2, zF + m / 2, hw + m - lw / 2 - .6, m, -1, D - .3);
  flat(Gd, -hw, hw, zB, zF, D, gc); flat(Q.Pv, -2.4, 2.4, zB + t + 4, zi + .2, D + .06, pc);
  // the landing before the doors and the steps up to it, between low walls
  W.box(0, 0, zF + 2, lw, D, 4, C); k.floor(0, zF + 2, lw, 4, D).block(0, zF + 2, lw, 4, 0, D - .3); Q.steps(0, zFoot, 6, 0, D, 'S', C, run);
  for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) W.box(s * 3.3, 0, zF + 4 + (i + .5) * run / 4, .6, D * (1 - (i + .5) / 4) + .8, run / 4, C); W.box(s * (lw / 2 - .3), D, zF + 2.2, .6, .9, 3.6, C); if (lw > 8) W.box(s * (lw / 4 + 1.5), D, zF + 3.7, lw / 2 - 3.6, .9, .6, C); }
  // the gatehouse, its bastions, and the wall: on the rock to the corner towers, then on down to the level ground, where it breaks off
  gatehouse(Q, k, g, 0, zF + .5, 0, { w: gw, h: hF + 2.2, d: 5.5, ow, oh, c: C, y: D, kind: lk.ak, n: three ? 3 : 1, pitch, doors: 1, mer: lk.mer, kiosks: lk.rich ? 1.7 : 0 });
  for (const s of [-1, 1]) {
    bastion(Q, k, g, s * xb, zF - .7, rB, D - 1.5, hF + 2.6, C, { mer: lk.mer, n: lk.rich ? 8 : 0 }); bastion(Q, k, g, s * hw, zF - .3, 3.8, 0, D + hF + .6, C, { mer: lk.mer });
    curtain(Q, k, s * (xb + rB - .5), zc, s * hw, zc, D - 1.5, hF + 1.5, t, C, { inside: IN, slits: 1, mer: lk.mer }); curtain(Q, k, s * (hw - t / 2), zF - 1, s * (hw - t / 2), zB + 1, D - 1.5, hS + 1.5, t, C, { inside: IN, mer: lk.mer });
    const x1 = s * (hw + Ls); curtain(Q, k, s * (hw + 3), zc, x1, zc, 0, D * .5 + hF - .6, t, C, { inside: [0, zF - 30], slits: 1, mer: lk.mer });
    for (let i = 0; i < 3; i++) W.box(x1 + s * (.8 + i * 1.5), 0, zc, 1.6, (D * .5 + hF) * (.66 - i * .2), t - i * .2, dk(C, .05)); k.block(x1 + s * 2.4, zc, 4.8, t + .2, 0, 3); g.keep(x1 + s * 3, zc, 5);
    for (let i = 0; i < 3; i++) boulder(Rk, g.r, x1 + s * (5.2 + i * 1.3), .2, zc + (i - 1) * 1.5, .7, .45, .6, dk(C, .1));
  }
  // the back of the court: a wall with the next gate in it, off the line of the first so that the way turns. Its doors are shut
  const xi = X(-5.5), iw = 8, ih = hS + 1.6, io = 3, ioh = 3.9, zbw = zB + t; wall(-hw, zB + t / 2, -5.5 - iw / 2, zB + t / 2, D - 1.5, hS + 1.5); wall(-5.5 + iw / 2, zB + t / 2, hw, zB + t / 2, D - 1.5, hS + 1.5);
  gatehouse(Q, k, g, xi, zbw + .9, 0, { w: iw, h: ih, d: t + .9, ow: io, oh: ioh, c: C, y: D, kind: lk.ak, mer: lk.mer, plain: 1 }); doors(Q, xi, D, zbw + .5, 0, io, ioh * .86, 0); k.block(xi, zbw, io + .4, t + 1, D, D + 6);
  // the rooms of the guard, a seat under a tree and a lamp; rock under it all
  range(Q, k, g, X(hw - t - 2.6), zm - .5, sd > 0 ? -PI / 2 : PI / 2, 12.5, 5, 3.3, C, { y: D, kind: lk.ak, roof: lk.pit ? roofC : 0 }); Q.treeSeat(X(-(hw - t - 5)), zi - 5.5, C, 2, D); Q.bench(X(3.4), zB + t + 3.2, 0, D); Q.lamp(X(-2.8), zi - 1.6, 3.6, D);
  const foot = crag(Q, g, -hw, hw, zB, zF, D, { berm: 2.2, run: 3 + D * .5, skip: (x, z) => z > zF - 1 && Math.abs(x) < lw / 2 + .7 }), tor = st.key === 'dravida' || st.key === 'kalinga';
  foot.forEach((q, j) => { if (j % (tor ? 2 : 3) || Math.abs(q[0]) > hw + 1 && q[2] > zF - 4 && q[2] < zF + 1) return; const e = (tor ? 1.2 : .8) + g.r() * (tor ? 1.4 : .9); boulder(Rk, g.r, q[0], e * .3, q[2], e * 1.3, e, e * 1.15, mix(set.rock, lt(set.rock, .2), g.r() * .6)); k.block(q[0], q[2], e * 1.7, e * 1.7, 0, 2.5); g.keep(q[0], q[2], e * 1.6 + 1); });
  // below: the path to the steps, a blank board, a seat under a tree and rocks in the scrub
  g.path([[0, Math.min(R - 5, zS + 12)], [0, zFoot]], 4.4, pc); Q.board(X(-7), zS - 12, sd * .6); Q.treeSeat(X(11.5), zS - 9, C, 2.2); Q.bench(X(8), zS - 9, -sd * PI / 2);
  for (let i = 0; i < 7; i++) { const x = (i % 2 ? 1 : -1) * g.rg(9, R - 12), z = zFoot + g.rg(-3, 22), e = g.rg(.6, 1.4); if (Math.hypot(x, z) > R - 4) continue; boulder(Rk, g.r, x, e * .25, z, e * 1.4, e * .8, e * 1.1, set.rock); k.block(x, z, e * 1.6, e * 1.6, 0, 2); g.keep(x, z, e * 1.6 + .6); }
  const ok = (x, z) => Math.abs(x) > (z > zF ? 7 : hw + m + 1) || z < zB - m - 1, wood = set.wet || set.flora === 'lush' || set.flora === 'conifer' ? 2 : 1;
  g.trees(22 * wood, 20, R + 12, { ok }).scatter('bush', 14, 16, R - 3, { ok }).scatter(['grass', 'bush'], 12, 14, R - 4, { ok }).birds(6, { y: D + hF + 7, z: zF }); Q.done();
  return {
    R, ground: set.ground, label: 'fort gate', people: Math.round(8 + 8 * sz),
    ...g.stops([g.at(X(8.5), zFoot + 8, X(-1), zF, D + 3.6), g.at(X(.8), zF + 3.3, 0, zF - 4, D + 2.7), g.at(X(2.2), zi - 3.2, X(-6), zB + 4, D + 2.6), g.at(xi + sd * 1.5, zbw + 4.6, X(1.5), zF, D + 4)], g.at(0, zS, 0, zF, D + 3.2)),
    see: g.tell(['The gate from below', ['The doors', (steep ? 'The way into a hill fort usually climbs to its gate, and the gate stands between bastions from which the last stretch of the path could be watched.' : 'The gate is usually the strongest part of a fort: it stands between bastions from which the way up to it could be watched.') + ' The great doors are often studded with iron spikes, set high to stop an elephant from being used to push them in.'],
      ['The court behind the gate', 'A fort usually has several gates one behind another, with a walled court between them. The way often turns sharply inside, so that nobody could rush straight through, and the rooms of the guard open on the court.'],
      ['The next gate', 'The larger forts often have three or four gates in a row on the way in, each with a name of its own. The inner gate of this model is drawn shut: the model shows one gate and its court, not the fort beyond.']])
  };
}

// ---- a gateway that stands free, without walls, bastions or doors: the two carved pillars and the arch of a torana, or the small roofed gateway
// of a village in the high hills ----
function archGate(k, p, g, torana) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S } = Q, sz = g.size, key = st.key, sd = g.chance(.5) ? 1 : -1, X = u => sd * u, R = 56, zG = 0, C = torana ? st.stone : key === 'tibetan' ? '#e3ddcf' : mix(st.stone, '#8f887c', .3), L = lt(C, .2), Dc = dk(C, .14);
  const pc = mix(st.pave, set.ground, .3), roofC = g.snow ? mix(st.roof, SNOW, .8) : st.roof, pit = pitched(g), green = set.flora !== 'none', zS = 27 + 4 * sz; let H, title, texts;
  if (torana) {
    // two pillars on a low platform: a square foot, an eight-sided and then a round shaft with rings, a spreading capital; brackets, a beam, a cusped arch and a crest
    const ow = 3.4 + 1.2 * sz, ph = 4.6 + 2.4 * sz + g.rg(0, .8), px = ow / 2 + .55, pw = ow + 5.4; H = ph + 2.3;
    W.box(0, 0, zG, pw, .3, 5, Dc).box(0, .3, zG, pw - 1, .25, 4, C); k.floor(0, zG, pw, 5, .3).floor(0, zG, pw - 1, 4, .55);
    for (const s of [-1, 1]) { const x = s * px, y = .55;
      S.post(x, y, zG, .78, .9, C, .78, 4, PI / 4).post(x, y + .9, zG, .66, .16, L, .66, 4, PI / 4).post(x, y + 1.06, zG, .5, ph * .3, C, .47, 8, PI / 8).lathe(x, y + 1.06 + ph * .3, zG, [[.47, 0], [.56, .1], [.56, .26], [.44, .34]], L, 12, true).lathe(x, y + 1.4 + ph * .3, zG, [[.44, 0], [.4, ph * .4 - 1.4]], C, 14);
      S.lathe(x, y + ph * .7, zG, [[.4, 0], [.5, .1], [.5, .24], [.42, .3], [.42, .5], [.66, .82], [.7, 1]], L, 12, true).post(x, y + ph * .7 + 1, zG, .84, ph * .3 - 1, C, .84, 4, PI / 4);
      for (const q of [.5, 1.05]) S.box(x - s * (.5 + q / 2), y + ph - .62 + (q > 1 ? -.3 : 0), zG, q, .3, .55, L); S.lathe(x, y + ph + 1.5, zG, [[.3, 0], [.4, .18], [.16, .42], [.26, .62], [.001, 1]], L, 8);
      k.block(x, zG, 1.3, 1.3, 0, H + 2); }
    S.box(0, .55 + ph, zG, ow + 3.3, .5, 1.05, C).box(0, 1.05 + ph, zG, ow + 3.9, .2, 1.25, L).box(0, 1.25 + ph, zG, ow + 1.2, .5, .8, C).box(0, 1.75 + ph, zG, ow - .2, .3, .6, L);
    arcade(S, 0, .55 + ph - 1.75, zG, 0, ow - .2, 1.75, .45, 1, { ow: ow - .9, oh: 1.3, kind: 'c', sp: 0, c: L });
    // what it leads to is not known: a paved court with a low platform, seats and lamps
    g.path([[0, R - 6], [0, zG + 2.5]], 4, pc).path([[0, zG - 2.5], [0, -13]], 4, pc).pave(0, -22, 22, 18, pc); W.box(0, 0, -24, 9, .5, 6, Dc); k.floor(0, -24, 9, 6, .5);
    for (const s of [-1, 1]) { Q.lamp(s * 4.2, zG + 6.5, 3.8); Q.bench(s * 9.6, -22, -s * PI / 2); if (green) g.lawn(s * 9, zG + 11, 12, 14, set.grass).bed(s * 6.2, zG + 5, 4.5, 1.3, 6); }
    Q.treeSeat(X(12), zG + 10, C, 2.2); Q.board(X(-7), zG + 10.5, sd * .5);
    title = ['The gateway', 'The pillars', 'Beyond the arch', 'From the far side'];
    texts = ['A torana is a gateway that stands free: two pillars joined by a beam or an arch. It was usually raised to honour the way into a sacred or a royal place, not to defend it, so it has no doors and no walls. Such gateways are usually covered with carving; the model shows plain stone, because the map does not know the carving of the real one.',
      'A torana often outlasts the building it led to, and then stands by itself in front of open ground. The model does not guess what stood behind this one: it shows an empty paved court.',
      'The word torana is also used for the garlands and arches put up over a doorway on festive days. Stone gateways of this kind are usually no wider than a path and are meant to be walked through on foot.'];
  } else {
    // two piers of stone, beams of timber across them and a roof: flat where little rain falls, pitched elsewhere. Then the lane between the houses
    const ow = 2.6, ph = 2.9, pd = 3.2, px = ow / 2 + .75; H = ph + 2;
    for (const s of [-1, 1]) { W.post(s * px, 0, zG, 1.2, ph, C, 1.06, 4, PI / 4); if (key !== 'tibetan') for (const q of [.4, .8]) W.box(s * px, ph * q, zG, 1.62, .16, pd + .1, '#5a4130'); W.box(s * px, 0, zG, 1.5, ph, pd, C); k.block(s * px, zG, 1.5, pd, 0, H + 1); }
    for (const z of [-1.2, 0, 1.2]) S.box(0, ph, zG + z, ow + 3.6, .22, .24, WOOD); S.box(0, ph + .22, zG, ow + 3.2, .12, pd + .3, dk(WOOD, .1));
    if (pit) roofGable(S, 0, ph + .34, zG, ow + 3.2, pd + .3, 1.3, roofC, false, '#6b4a30', .5); else { S.box(0, ph + .34, zG, ow + 3.4, .3, pd + .5, key === 'tibetan' ? '#6a2a24' : Dc); W.box(0, ph + .64, zG, ow + 3.1, .28, pd + .2, C); }
    g.path([[0, R - 6], [0, -34]], 3, pc);
    const tint = ['#d9cfbc', '#cfc4ae', '#e3ddcf', '#c9bda6']; for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, j = Math.floor(i / 2), w = g.rg(6, 8), d = g.rg(5.5, 7.5), hh = g.chance(.5) ? 5.6 : 3.2, x = s * (2.4 + w / 2 + g.rg(.4, 1.6)), z = -7 - j * 9.5 - g.rg(0, 1.5);
      mahal(Q, k, g, x, z, w, d, hh, 0, key === 'tibetan' ? g.pick(tint) : mix(C, g.pick(tint), .4), { M: W, kind: 'f', jh: 'none', door: undefined, roof: pit ? roofC : 0, storeys: hh > 4 ? 2 : 1, bays: 2, trim: WOOD, dark: '#2f2622', faces: s > 0 ? 'fbl' : 'fbr' }); }
    for (const s of [-1, 1]) { W.box(s * (px + 5), 0, zG, 8.4, 1.1, .7, Dc); k.block(s * (px + 5), zG, 8.4, .8, 0, 1.6); W.box(s * 9.5, 0, zG + 8, .7, 1, 15, Dc); k.block(s * 9.5, zG + 8, .8, 15, 0, 1.5); }
    Q.bench(X(4.2), zG + 6, -sd * PI / 2); Q.board(X(-4.6), zG + 12, sd * .5); if (set.trees[0]) Q.treeSeat(X(-6), zG + 6.5, C, 1.9); g.rocks(6, 14, 40, { z: 16 });
    title = ['The village gateway', 'The gateway', 'The lane', 'Looking back'];
    texts = ['In the villages of the high hills a lane often enters between the houses through a small gateway: two piers of stone, beams of timber and a roof over them. It marks where the village begins and is not built to defend it.',
      'Houses in such villages are usually built close together, of stone, earth and timber, with flat roofs where little rain or snow falls and pitched ones elsewhere. Fodder and firewood are often stored on the roofs for the winter.',
      'Gateways like this are usually kept up by the village itself. Many are carved or painted on the inside; the model leaves the inside plain, because the map does not know what the real ones show.'];
  }
  const ok = torana ? (x, z) => Math.abs(x) > 6 && !(Math.abs(x) < 13 && z < -11 && z > -33) : (x, z) => Math.abs(x) > (z > zG ? 10.5 : 13) || z < -38;
  g.trees(torana ? 26 : 14, 12, R + 14, { ok }).scatter('bush', 10, 12, R - 3, { ok }).scatter(['grass', 'flower'], 12, 10, R - 4, { ok }).birds(6, { y: H + 8, z: zG }); Q.done();
  return {
    R, ground: set.ground, label: torana ? 'torana gateway' : 'village gateway', people: torana ? undefined : 8,
    ...g.stops(torana ? [g.at(X(6.5), zG + 12, 0, zG, H * .5), g.at(X(1.2), zG + 4.6, X(-1.5), zG, H * .62), g.at(X(-1), -11, X(2), -30, 1.6), g.at(X(4), -17, 0, zG, H * .5)]
      : [g.at(X(3.5), zG + 9, 0, zG, 2.4), g.at(X(1.8), zG + 7, 0, zG, 2.9), g.at(X(.3), -5, X(-.6), -30, 2.4), g.at(X(-.4), -15, 0, zG, 2.4)], g.at(0, torana ? zG + 19 + 3 * sz : zS, 0, zG, H * .5)),
    see: g.tell([title[0], [title[1], texts[0]], [title[2], texts[1]], [title[3], texts[2]]])
  };
}

// ---- gate: what kind of gate? The sight's own name says torana or village; steep land, or the word fort in the name or the opening words, means the
// gate of a fort; every other gate is the gate of a walled town ----
function gate(k, p, g) {
  if (g.named('torana', 'toran', 'toranas', 'thoranam')) return archGate(k, p, g, true);
  if (g.named('village', 'villages') || ['tibetan', 'himalaya'].includes(g.style.key) && g.set.alt >= 2500) return archGate(k, p, g, false);
  if (g.set.slope >= .085 || g.named('fort', 'forts', 'qila', 'quila', 'killa', 'citadel') || g.opens('fort', 'forts', 'qila', 'quila', 'killa', 'citadel')) return fortGate(k, p, g);
  return townGate(k, p, g);
}

// a low round or eight-sided platform is walked on as a cross of three level floors
const roundFloor = (k, x, z, r, y) => k.floor(x, z, r * 1.4, r * 1.4, y).floor(x, z, r * 1.84, r * .76, y).floor(x, z, r * .76, r * 1.84, y);
// ---- a kos minar: a milestone of the old highway, a solid pillar beside the road. The seed decides how tall it is, whether its plaster
// has lasted and what it stands on, so that two of them are not alike ----
function kosMinar(k, p, g) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S } = Q, sz = g.size, sd = g.chance(.5) ? 1 : -1, X = u => sd * u, R = 56, tz = -6;
  const coat = g.pick(['plaster', 'plaster', 'worn', 'brick']), base = g.pick(['square', 'eight', 'round', 'foot']), PL = mix('#cfc1a2', st.plaster, .25), BR = mix('#9c5c44', '#b58260', g.r()), C = coat === 'brick' ? BR : PL, Cf = coat === 'plaster' ? PL : BR, trim = dk(C, .1), Cb = dk(coat === 'plaster' ? PL : mix(BR, '#8d8676', .5), .12);
  const H = 7.2 + 3.4 * g.r() + 2 * sz, r0 = 1.65 + .45 * g.r(), fs = .18 + .1 * g.r(), tp = .56 + .1 * g.r(), rt = 6.5, zr = tz + rt + 2.6, zS = tz + 17.5 + 4 * sz, pc = mix(st.pave, set.ground, .2), rc = mix(set.ground, '#b09770', .7), tree = set.trees[0];
  // what it stands on: two square steps, two eight-sided or round ones, or nothing but a low foot of its own
  let y0 = .8;
  if (base === 'square') { W.box(0, 0, tz, 7, .4, 7, dk(Cb, .1)).box(0, .4, tz, 5.6, .4, 5.6, Cb); k.floor(0, tz, 7, 7, .4).floor(0, tz, 5.6, 5.6, .8); }
  else if (base === 'foot') { y0 = .35; W.post(0, 0, tz, r0 + .75, .35, Cb, r0 + .6, 8, PI / 8); }
  else { const n = base === 'eight' ? 8 : 20, a0 = base === 'eight' ? PI / 8 : 0; W.post(0, 0, tz, 4.1, .4, dk(Cb, .1), 4.1, n, a0).post(0, .4, tz, 3.3, .4, Cb, 3.3, n, a0); roundFloor(k, 0, tz, 4.1, .4); roundFloor(k, 0, tz, 3.3, .8); }
  // an eight-sided foot, a round shaft that tapers, a moulding at each change and a rounded head: there is no room and no stair inside
  const y1 = y0 + H * fs, y2 = y1 + .3 + H * (.82 - fs), q = r0 * tp;
  S.lathe(0, y0, tz, [[r0, 0], [r0, H * fs]], Cf, 8).lathe(0, y1, tz, [[r0 - .02, 0], [r0 + .12, 0], [r0 + .12, .22], [r0 * .93, .3]], trim, 8, true).lathe(0, y1 + .3, tz, [[r0 * .93, 0], [q, H * (.82 - fs)]], C, 16).lathe(0, y2, tz, [[q - .02, 0], [q + .12, 0], [q + .12, .2], [q - .02, .2]], trim, 16, true);
  dome(S, 0, y2 + .2, tz, q, C, { h: 1.1, fin: null }); k.block(0, tz, r0 * 1.8, r0 * 1.8, 0, H + 3);
  // the old road passes the pillar, with shade trees along it; a well and a seat for travellers
  g.disc(0, tz, rt, pc).path([[0, Math.min(R - 5, zS + 8)], [0, zr + 2.5]], 3, pc).path([[-R + 3, zr + 4], [-16, zr], [16, zr], [R - 3, zr - 4]], 5.2, rc);
  if (tree) for (let x = -49.5; x <= 50; x += 11) for (const s of [-1, 1]) if (Math.abs(x) > (s > 0 ? 6 : 20)) g.plant(tree, x, zr + s * 5.8);
  Q.well(X(-12.5), tz - 1, Cb, 1.1); Q.treeSeat(X(12.5), tz - 2, Cb, 2.2); Q.bench(X(9), tz + 3.5, -sd * PI / 2); Q.board(X(-7.4), tz + 2.6, sd * .5);
  const ok = (x, z) => Math.abs(z - zr) > 4.5 && (Math.abs(x) > 5 || z < tz);
  g.trees(20, rt + 12, R + 20, { ok }).scatter('bush', 10, rt + 6, R - 3, { ok }).scatter(['grass', 'flower'], 14, rt + 2, R - 4, { ok }).birds(6, { y: H + 6, z: tz }); Q.done();
  return {
    R, ground: set.ground, label: 'kos minar', people: 6,
    ...g.stops([g.at(X(7), zr + 6, 0, tz, H * .45), g.at(X(4.4), tz + rt - .8, 0, tz, H * .5), g.at(X(-21), zr + .5, X(30), zr - 4, 2.4), g.at(X(2.5), tz - 16, 0, tz, H * .45)], g.at(0, zS, 0, tz, H * .45)),
    see: g.tell(['The kos minar', ['The pillar', 'A kos minar is a milestone of the old imperial highways: a solid pillar of brick and lime plaster, with no room and no stair inside. It usually tapers to a rounded head and often stands on a low platform. Where the plaster has fallen away the brick shows.'],
      ['The old road', 'Such pillars were usually set up one kos apart, an old measure usually reckoned at roughly three kilometres, so that travellers and messengers could tell how far they had come. Wells, shade trees and rest houses were often provided along the same roads.'],
      ['From the fields', 'Many kos minars now stand alone in fields or between houses, because the modern road often runs on another line. Dozens of them survive across the northern plains.']])
  };
}

// ---- tower:minar — a tall tapering tower that stands by itself in a garden ----
function minar(k, p, g, label) {
  if (g.named('kos')) return kosMinar(k, p, g);
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S, Au } = Q, sz = g.size, key = st.key, sd = g.chance(.5) ? 1 : -1, X = u => sd * u, R = 60, tz = -6;
  const white = key === 'deccan' || (key === 'maru' && g.chance(.5)), C = white ? '#e8e0d0' : key === 'nagara' ? mix('#a8563f', st.stone, .3) : key === 'bengal' ? mix(st.stone, '#8a4d3a', .15) : st.stone, band = white ? '#b0563f' : lt(C, .4), trim = lt(C, .22), M = white ? S : W;
  const H = 15 + 22 * sz, r0 = 2.1 + 1.7 * sz, n = sz > .62 ? 4 : sz > .4 ? 3 : 2, wts = [[.6, .4], [.44, .32, .24], [.36, .27, .21, .16]][n - 2], rt = r0 + 9, pc = mix(st.pave, set.ground, .2), zS = tz + 32 + 16 * sz, zp = tz - rt - 12;
  // a square platform of two steps, and the shaft: each stage a little narrower, with bands of paler stone and a balcony on brackets round its top
  W.box(0, 0, tz, (r0 + 3) * 2, .45, (r0 + 3) * 2, dk(C, .12)).box(0, .45, tz, (r0 + 2) * 2, .45, (r0 + 2) * 2, C); k.floor(0, tz, (r0 + 3) * 2, (r0 + 3) * 2, .45).floor(0, tz, (r0 + 2) * 2, (r0 + 2) * 2, .9);
  let y = .9, r = r0;
  for (let i = 0; i < n; i++) {
    const hs = (H - 2) * wts[i], rb = r - r0 * .43 * wts[i], F = face(S, 0, tz + lerp(r, rb, .5) + .02, 0); M.lathe(0, y, tz, [[r, 0], [rb, hs]], C, 18);
    for (const q of [.3, .62]) S.lathe(0, y + hs * q, tz, [[lerp(r, rb, q) + .03, 0], [lerp(r, rb, q + .035) + .03, hs * .035]], band, 18, true, false);
    S.lathe(0, y + hs - .95, tz, [[rb, 0], [rb + .85, .7], [rb + .85, .92], [rb - .1, .92]], trim, 18, true); ringWall(S, 0, y + hs - .03, tz, rb + .72, .78, .1, trim, null, 18);
    F.rect(0, y + hs * .45, .34, 1.1, DARK, .01); if (i) face(S, 0, tz + r + .05, 0).rect(0, y + .05, .7, 1.7, DARK, .01);
    y += hs; r = rb - .28;
  }
  if (key === 'nagara' || key === 'maru') y = kiosk(S, 0, y, tz, r * 1.9, trim, trim, 8, { au: Au }); else { S.lathe(0, y, tz, [[r, 0], [r, .9]], C, 14); y = dome(S, 0, y + .9, tz, r * 1.02, white ? band : C, { h: 1.05, on: .08, au: Au }); }
  face(S, 0, tz + r0 + .03, 0).rect(0, .9, 1.9, 3, trim, .03).panel(0, .9, 1.4, 2.7, 'p', DARK, .06).rect(0, .9, 1.1, 1.9, WOOD, .09).rect(0, .9, .05, 1.9, DARK, .1); k.block(0, tz, r0 * 1.75, r0 * 1.75, 0, y + 2);
  // the garden: a paved round with four ways in, lawns between them, seats and lamps, and a pavilion at the far end
  g.disc(0, tz, rt, pc).path([[0, Math.min(R - 5, zS + 9)], [0, tz + rt - .5]], 4, pc).path([[-(rt + 16), tz], [-rt + .5, tz]], 3, pc).path([[rt - .5, tz], [rt + 16, tz]], 3, pc).path([[0, tz - rt + .5], [0, zp + 4.2]], 3, pc);
  if (set.flora !== 'none') for (const a of [-1, 1]) for (const b of [-1, 1]) g.lawn(a * (rt + 19) / 2, tz + b * (rt + 19) / 2, rt + 13, rt + 13, set.grass);
  for (const a of [-1, 1]) { for (const b of [-1, 1]) Q.lamp(a * rt * .7, tz + b * rt * .7, 3.8); Q.bench(a * (rt - 1.2), tz + 4.5, -a * PI / 2); }
  baradari(Q, k, g, 0, zp, 7.5, 7, 0, C, { kind: key === 'nagara' || key === 'maru' ? 'c' : 'p', nx: 3, nz: 2, h: 3.6, kiosks: key === 'nagara' || key === 'maru' });
  Q.treeSeat(X(rt + 7), tz + rt + 5, C, 2.2); Q.board(X(-4.6), tz + rt + 7, sd * .5);
  g.trees(30, rt + 10, R + 20, { ok: (x, z) => Math.abs(x) > 5 || z < tz }).scatter('bush', 10, rt + 8, R - 3).scatter(['flower', 'grass'], 14, rt + 3, R - 4).birds(7, { y: H * .8, z: tz }); Q.done();
  return {
    R, ground: set.ground, label: typeof label === 'string' ? label : 'minar',
    ...g.stops([g.at(X(11), tz + rt + 9, 0, tz, H * .42), g.at(X(1.3), tz + r0 + 6.8, 0, tz, 3.4), g.at(X(-(rt + 6)), tz + 3, 0, tz, Math.min(H * .5, 11)), g.at(X(1.2), zp + 6, 0, tz, Math.min(H * .36, 11))], g.at(0, zS, 0, tz, H * .42)),
    see: g.tell([typeof label === 'string' ? 'The tower' : 'The minar', ['The door and the stair', 'Inside such a tower a narrow winding stair usually climbs to the balconies. The stair is often closed to visitors today, to protect both the tower and the people.'],
      ['The shaft', 'A minar that stands by itself was usually raised as a mark to be seen from far: of a victory, of a road or a boundary, or of the power of a ruler. Most taper towards the top, and the storeys are usually marked by balconies carried on brackets.'],
      ['From the pavilion', 'Bands of stone or brick of another colour, fluting and carved rings are the usual ways of adorning a minar. The model shows them plain, because the map does not know the patterns or the inscriptions of the real tower.']])
  };
}

// ---- a tower of silence, seen only from outside its enclosure ----
function dakhma(k, p, g) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S } = Q, sd = g.chance(.5) ? 1 : -1, X = u => sd * u, R = 60, tz = -8, r = 10.5, h = 5.6, C = g.chance(.5) ? '#e4ddcd' : st.stone, a = r + 5.5, wc = dk(C, .1), pc = mix(st.pave, set.ground, .25), roofC = g.snow ? mix(st.roof, SNOW, .8) : st.roof;
  W.lathe(0, 0, tz, [[r + .35, 0], [r, h]], C, 28, false, false).lathe(0, 0, tz, [[r + .7, 0], [r + .7, .5], [r + .3, .6]], dk(C, .12), 28, true, false).disc(0, h - .3, tz, r - .5, dk(C, .18), 28); ringWall(W, 0, h - .3, tz, r - .3, 1, .6, C, null, 28);
  face(S, 0, tz + r + .2, 0).rect(0, 1.5, 1.5, 2.1, '#8d8676', .03).rect(0, 1.5, 1.1, 1.9, IRON, .06); for (let i = 0; i < 5; i++) W.box(0, 0, tz + r + .5 + (4 - i) * .42 + .21, 2, .3 * (i + 1), .42, C);
  // a low wall round the square grounds keeps everyone at a distance: its gate is shut, and nobody stands inside
  W.box(0, 0, tz - a, 2 * a + .45, 1.15, .45, wc); for (const q of [-1, 1]) { W.box(q * a, 0, tz, .45, 1.15, 2 * a, wc).box(q * (a + 2) / 2, 0, tz + a, a - 2, 1.15, .45, wc).box(q * 1.7, 0, tz + a, .6, 2.1, .6, C); for (const v of [.25, 1.6]) S.box(q * .72, v, tz + a, 1.36, .07, .06, IRON); for (let i = 0; i < 6; i++) S.box(q * (.12 + i * .24), .1, tz + a, .045, 1.75, .045, IRON); }
  k.block(0, tz, 2 * a + .6, 2 * a + .6, 0, h + 3);
  if (set.flora !== 'none') g.lawn(0, tz, 2 * a, 2 * a, set.grass); g.pave(0, tz + a + 2.2, 2 * a + 8.8, 4, pc).pave(0, tz - a - 2.2, 2 * a + 8.8, 4, pc).path([[0, R - 6], [0, tz + a + 4]], 3.6, pc); for (const q of [-1, 1]) g.pave(q * (a + 2.2), tz, 4, 2 * a + .4, pc);
  const xs = X(a + 12), zs = tz + 11; baradari(Q, k, g, xs, zs, 7, 5.5, 0, C, { kind: 'r', nx: 2, nz: 1, h: 3.4, roof: 'hip', rc: roofC }); g.path([[X(a + 4), zs], [xs - sd * 4.2, zs]], 2.6, pc);
  Q.bench(X(-(a + 5.4)), tz + 9, sd * PI / 2); Q.bench(X(4.6), tz + a + 9, -sd * PI / 2); Q.board(X(-4.4), tz + a + 10, sd * .5);
  // trees stand round the grounds
  const P4 = [[0, tz + a + 24], [X(7), tz + a + 11], [X(1.5), tz + a + 5], [X(a + 5.4), zs + 4.5], [X(-(a + 9)), tz - a + 2], [xs, zs]];
  if (set.trees[0]) for (let i = 0; i < 20; i++) { const u = (i % 5 - 2) * (a + 9) / 2.4, d = a + 8.5 + (i % 3) * 2.5, q = Math.floor(i / 5), x = q === 0 ? u : q === 1 ? d : q === 2 ? -u : -d, z = tz + (q === 0 ? -d : q === 1 ? u : q === 2 ? d : -u); if (!(Math.abs(x) < 8 && z > tz) && P4.every(e => Math.hypot(x - e[0], z - e[1]) > 7.5)) g.plant(set.trees[i % set.trees.length], x, z); }
  const ok = (x, z) => !(z > tz && Math.abs(x) < 8.5);   // nothing stands in the way in
  g.trees(34, a + 9, R + 22, { ok }).scatter('bush', 12, a + 8, R - 3, { ok }).scatter(['grass', 'flower'], 10, a + 7, R - 4, { ok }); Q.done();
  return {
    R, ground: set.ground, label: 'tower of silence', people: 4,
    ...g.stops([g.at(...P4[1], 0, tz, h * .6), g.at(...P4[2], 0, tz, 2.6), g.at(...P4[3], xs, zs, 2), g.at(...P4[4], 0, tz, h * .6)], g.at(...P4[0], 0, tz, h * .6)),
    see: g.tell(['The grounds', ['The tower', 'A tower of silence, or dakhma, is a round, roofless tower of the Parsi community, who follow the Zoroastrian faith. By tradition the dead are laid to rest at its top in the open air, in place of burial or cremation.'],
      ['The shelter', 'Such towers usually stand in quiet, wooded grounds away from houses. Only the bearers go into a dakhma: everyone else stays outside, and the model too shows the tower only from outside its wall.'],
      ['The far side', 'Many towers of silence are still in use and their grounds are usually closed to visitors. An old tower that is no longer used is often left standing as it is.']])
  };
}

// a plain tower for a landmark, a memorial or a survey mark: a foot with the door, a shaft of four, eight or many sides that tapers, a railed gallery
// near the top and a small lantern under a cap. Returns its height
function plainTower(Q, k, g, x, z, y, h, s, c, roofC, pit) {
  const { W, S } = Q, n = g.pick([4, 8, 16]), a0 = PI / n, r = n === 4 ? s * .72 : s * .56, ap = Math.cos(PI / n), rs = r * .93, rt = r * .76, trim = lt(c, .22), fh = 3.4, gr = rt + 1, gy = y + h, ln = n === 4 ? 4 : 8, lr = rt * .66, lh = 2.4;
  W.post(x, y, z, r + .3, .6, dk(c, .14), r + .3, n, a0).post(x, y + .6, z, r, fh - .6, c, r, n, a0).post(x, y + fh, z, r + .16, .26, trim, r + .16, n, a0).post(x, y + fh + .26, z, rs, h - fh - .26, c, rt, n, a0);
  for (const q of [.36, .68]) { const rr = lerp(rs, rt, q) + .09; S.post(x, y + fh + (h - fh) * q, z, rr, .2, trim, rr, n, a0); }
  face(S, x, z + r * ap, 0).rect(0, y, 1.6, 2.6, trim, .03).panel(0, y, 1.2, 2.35, 'r', DARK, .06).rect(0, y, .95, 1.75, WOOD, .09).rect(0, y, .05, 1.75, DARK, .1);
  for (let i = 0; i < 2; i++) { const q = .2 + i * .4, rr = lerp(rs, rt, q) * ap + .02; for (const a of [0, PI / 2, PI, -PI / 2]) face(S, x + Math.sin(a) * rr, z + Math.cos(a) * rr, a).rect(0, y + fh + (h - fh) * q, .3, 1.1, DARK, .02); }
  // the gallery: a slab on a corbel, with a rail of thin iron bars
  S.post(x, gy - .55, z, rt + .05, .4, dk(c, .08), gr, 12).post(x, gy - .15, z, gr, .15, trim, gr, 12).lathe(x, gy + .86, z, [[gr - .16, 0], [gr - .08, 0], [gr - .08, .07], [gr - .16, .07]], IRON, 12, true, false);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; S.post(x + Math.cos(a) * (gr - .12), gy, z - Math.sin(a) * (gr - .12), .035, .9, IRON, .035, 4); }
  // the lantern and its cap
  S.post(x, gy, z, lr, lh, c, lr, ln, PI / ln); for (const a of [0, PI / 2, PI, -PI / 2]) face(S, x + Math.sin(a) * lr * Math.cos(PI / ln), z + Math.cos(a) * lr * Math.cos(PI / ln), a).panel(0, gy + .25, lr * .7, lh - .6, 'r', DARK, .03);
  S.post(x, gy + lh, z, lr + .3, .18, trim, lr + .3, ln, PI / ln); let top;
  if (pit) { S.post(x, gy + lh + .18, z, lr + .34, lr * 1.5, roofC, .001, ln, PI / ln); top = gy + lh + .18 + lr * 1.5; } else top = dome(S, x, gy + lh + .18, z, lr * .98, lt(c, .12), { h: .9, n: 12, fin: IRON, f: .5 });
  k.block(x, z, r * 1.7, r * 1.7, y, top + 2); g.keep(x, z, s); return top;
}
// ---- tower: a tower that stands by itself. Only a name that says so (watch, signal, buruj) makes it a battlemented look-out with the house of its
// keeper; any other is a plain shaft with a railed gallery, for the map does not know what it was built for ----
function tower(k, p, g) {
  if (g.named('silence')) return dakhma(k, p, g);
  if (g.named('clock', 'ghanta', 'ghantaghar') || g.opens('clock')) return clockTower(k, p, g);
  if (g.named('victory', 'vijay', 'vijaya', 'kirti', 'jaya', 'stambh', 'stambha')) return minar(k, p, g, 'victory tower');
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S } = Q, sz = g.size, lk = fortLook(g), C = lk.C, sd = g.chance(.5) ? 1 : -1, X = u => sd * u, R = 58, wz = -17, roofC = g.snow ? mix(st.roof, SNOW, .8) : st.roof;
  const watch = g.named('watch', 'watchtower', 'lookout', 'signal', 'semaphore', 'flagstaff', 'buruj', 'burj') || g.opens('watchtower', 'watch'), sea = !!set.coast && set.seaKm <= .55, tz = sea ? wz + 14 : -5;
  const H = 11 + 9 * sz + (watch ? 0 : g.rg(0, 4)), s = 4.4 + 1.4 * sz, pc = mix(st.pave, set.ground, .25), xh = X(-(s / 2 + 9.5)), zh = tz + 3, wood = set.wet || set.flora === 'lush' || set.flora === 'conifer' ? 2 : 1;
  if (sea) g.sea(wz);
  W.box(0, 0, tz, s + 5, .4, s + 5, dk(C, .12)).box(0, .4, tz, s + 3, .4, s + 3, C); k.floor(0, tz, s + 5, s + 5, .4).floor(0, tz, s + 3, s + 3, .8);
  if (watch) { watchtower(Q, k, g, 0, tz, .8, H, s, C, { roof: lk.pit || g.chance(.5) ? roofC : 0, mer: lk.mer, door: 0 });
    mahal(Q, k, g, xh, zh, 6.5, 5, 3.3, 0, mix(st.plaster, C, .3), { M: S, kind: 'f', jh: 'none', door: 'mid', roof: lk.pit ? roofC : 0, storeys: 1, bays: 3, trim: WOOD }); Q.well(xh - sd * 1.5, zh - 7.5, C, 1.1);
  } else { const Cp = g.chance(.5) ? mix(st.plaster, C, .35) : C; plainTower(Q, k, g, 0, tz, .8, H, s, Cp, roofC, lk.pit); baradari(Q, k, g, xh, zh, 6.4, 5, 0, C, { kind: 'r', nx: 2, nz: 1, h: 3.2, roof: 'hip', rc: roofC }); Q.bench(xh, zh - 6, 0); }
  g.disc(0, tz, s / 2 + 7.5, pc).path([[0, R - 7], [0, tz + s / 2 + 7]], 3.6, pc).path([[X(-(s / 2 + 7)), tz + 6.4], [xh, zh + 4.6]], 2.4, pc);
  Q.treeSeat(X(s / 2 + 12), tz + 11, C, 2.2); Q.bench(X(s / 2 + 5.5), tz + 3, -sd * PI / 2); Q.bench(X(-(s / 2 + 5.2)), tz - 3.5, sd * PI / 2); Q.board(X(-4.4), tz + s / 2 + 12, sd * .5); Q.lamp(X(3.2), tz + s / 2 + 8.5, 3.8);
  if (!watch && set.flora !== 'none') for (const a of [-1, 1]) g.bed(a * (s / 2 + 5.4), tz + s / 2 + 9.5, 5, 1.4, 7);
  if (set.relief > 60) g.rocks(7, 16, 44); if (sea) for (let i = 0; i < 5; i++) boulder(Q.Rk, g.r, X(-9 + i * 5.5 + g.rg(-1, 1)), .1, wz + 1.2 + g.rg(0, 2.4), g.rg(.7, 1.5), g.rg(.4, .8), g.rg(.6, 1.2), set.rock);
  const ok = (x, z) => (!sea || z > wz + 5) && !(z < tz - 4 && Math.abs(x - X(4)) < 9 + (tz - 4 - z) * (sea ? .45 : 0) && z > tz - s / 2 - 22);
  g.trees(22 * wood, 15, R + 4, { ok }).scatter('bush', 12, 14, R - 3, { ok }).scatter('grass', 10, 12, R - 4, { ok }).birds(7, { y: H + 6, z: tz });
  Q.done();
  return {
    R, ground: set.ground, label: watch || g.named('view', 'observation') ? 'look-out tower' : undefined,
    ...g.stops([g.at(X(9), tz + 17, 0, tz, H * .5), g.at(X(1), tz + s / 2 + 6.4, 0, tz, 3), g.at(X(-(s / 2 + 4)), tz + 11, xh, zh, 2), sea ? g.at(X(3.5), tz - s / 2 - 6.5, X(6), -R * 3, 0) : g.at(X(7), tz - s / 2 - 15, 0, tz, H * .45)], g.at(0, tz + 29 + 6 * sz, 0, tz, H * .5)),
    see: g.tell(['The tower', watch ? ['The door and the stair', 'A look-out tower is usually little more than a stair inside a shell of masonry: a door at the foot, slits for light and a gallery at the top. Such towers were built to watch a road, a border, a forest or a stretch of water, and to pass signals from one post to the next.']
        : ['The door and the stair', 'A tower that stands by itself is usually little more than a stair inside a shell of masonry: a door at the foot, openings for light and a railed gallery near the top. Such towers have been built as landmarks and memorials, as fixed points for surveyors, to carry a signal or a tank of water, or simply for the view. The map does not know which of these this one is, so the model is a plain one.'],
      watch ? ["The keeper's house", 'A watchman or caretaker often lives beside such a tower. Most old towers are closed today and are admired from the ground. The boards of this model are blank, because the map does not know what is written at the real place.']
        : ['The shelter', 'A tower that people come to see usually has a shaded place to sit near it, and often a small garden round its foot. Most towers are admired from the ground. The boards of this model are blank, because the map does not know what is written at the real place.'],
      sea ? ['Towards the water', 'From the gallery of a tower by the water a watcher could usually see boats long before they reached the bank. ' + VIEW] : ['From the far side', 'A tall tower is usually meant to be seen as much as to see from: the higher it stands, the farther it shows. Most such towers can be picked out from far around.']])
  };
}

export const ARCH = { fort, palace, gate, tower, 'tower:clock': clockTower, 'tower:minar': minar };

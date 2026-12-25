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
  stage(w1, h1, (F, q, y0, w, h) => { if (q === 0) { F.rect(0, y0, w * .5, h * .66, L, .05); F.panel(0, y0, w * .38, h * .6, ak, '#2a1d14', .09); F.rect(0, y0, w * .34, h * .36, WOOD, .12); F.rect(0, y0, .06, h * .36, DARK, .14); } else { F.rect(0, y0 + .5, w * .46, h * .62, L, .05); F.panel(0, y0 + .5, w * .36, h * .56, ak, dk(C, .32), .09); } });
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
    ...g.stops([g.at(0, tz + sq + 18, 0, tz, H * .5), g.at(sd * 4.5, tz + w1 / 2 + 9.5, 0, tz, H * .66), g.at(sd * 6, tz + 13.5, -sd * 11, tz - 4, 2.6), g.at(sd * 3, tz - sq + 4.5, 0, tz, H * .52)], g.at(0, R - 13, 0, tz, H * .45)),
    see: g.tell(['The street to the tower', ['The clock', 'A clock tower, often called a ghanta ghar, usually stands where the main streets of a town meet, with a dial on each face so that the time can be read from every side. The dials of this model carry no numerals and its boards are blank: the map does not know what is written at the real place.'],
      ['The market', 'A market usually grows up round such a tower, and the tower gives the square its name. Shops open on to the street under cloth awnings, and hawkers set up carts and stalls wherever there is room.'],
      ['The far side', 'The door at the foot of a clock tower usually opens on a narrow stair for the keeper who winds the clock. Most such towers are admired from the street and are not open to climb.']])
  };
}

// ---- pieces of a fort ----
const VIEW = 'The hills, plain or water beyond the site follow the real land around this place at coarse detail: one height every 600 metres.';
const flat = (B, x0, x1, z0, z1, y, c) => B.poly([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], c);
const flatHole = (B, x0, x1, z0, z1, a0, a1, b0, b1, y, c) => { flat(B, x0, x1, b1, z1, y, c); flat(B, x0, x1, z0, b0, y, c); flat(B, x0, a0, b0, b1, y, c); flat(B, a1, x1, b0, b1, y, c); };
// how forts are built in this region: the stone, the arch of the gates, the battlements, and whether kiosks and balconies adorn them
function fortLook(g) {
  const st = g.style, key = st.key, red = '#a8563f'; let C = st.stone, ak = 'p', rich = 0, mer = 'p';
  if (key === 'maru') { C = g.chance(.3) ? mix(red, st.stone, .25) : dk(st.stone, .04); ak = 'c'; rich = 1; }
  else if (key === 'nagara') { C = g.chance(.4) ? mix(red, st.stone, .2) : dk(st.stone, .08); rich = 1; }
  else if (key === 'dravida' || key === 'kalinga') C = dk(st.stone, .1);
  else if (key === 'bengal' || key === 'assam') C = mix(st.stone, '#8a4d3a', .35);
  else if (key === 'tibetan') C = mix(st.stone, '#9a948a', .5);
  return { C, L: lt(C, .2), Dk: dk(C, .2), ak, rich, mer, pit: pitched(g) };
}
// a straight length of wall from (x1, z1) to (x2, z2): t thick, standing on y0, h high, with a footing, a string course and battlements on its
// outer edge. o: inside ([x, z] of a point within the fort, to tell which edge is the outer one), mer ('p', 'f' or '' for a plain top), slits, block
function curtain(Q, k, x1, z1, x2, z2, y0, h, t, c, o = {}) {
  const { W, S } = Q, dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz), ry = Math.atan2(dx, dz), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, rx = Math.cos(ry), rz = -Math.sin(ry), trim = o.trim || lt(c, .16), mer = o.mer ?? 'p';
  const out = o.out ?? (o.inside ? Math.sign(rx * (cx - o.inside[0]) + rz * (cz - o.inside[1])) || 1 : 1), e = out * (t / 2 - .26);
  W.box(cx, y0, cz, t, h, L, c, ry); if (o.foot !== false) W.box(cx, y0, cz, t + .5, Math.min(1.1, h * .16), L, dk(c, .1), ry);
  if (mer) { W.box(cx, y0 + h - 1.25, cz, t + .24, .24, L, trim, ry); merlons(W, x1 + rx * e, z1 + rz * e, x2 + rx * e, z2 + rz * e, y0 + h, c, { flat: mer === 'f' }); }
  if (o.slits && h > 4.5) { const n = Math.max(1, Math.round(L / 6.5)), F = face(S, cx + rx * out * t / 2, cz + rz * out * t / 2, ry + out * PI / 2); for (let i = 0; i < n; i++) F.rect((i + .5 - n / 2) * L / n, y0 + h - 3.4, .17, 1.2, DARK, .03); }
  if (o.block !== false) { if (Math.abs(dx) < .05 || Math.abs(dz) < .05) k.block(cx, cz, Math.abs(dx) < .05 ? t : Math.abs(dx), Math.abs(dz) < .05 ? t : Math.abs(dz), y0, y0 + h + 1); else for (let i = 0, m = Math.ceil(L / (t * .8)); i <= m; i++) k.block(x1 + dx * i / m, z1 + dz * i / m, t, t, y0, y0 + h + 1); }
}
// a round bastion (o.n: with that many flat sides) of radius r standing on y0, h high and a little wider at its foot, with battlements round its top.
// o: mer, kiosk (a domed kiosk on top: its width), slits, au
function bastion(Q, k, g, x, z, r, y0, h, c, o = {}) {
  const { W, S } = Q, n = o.n || 16, trim = o.trim || lt(c, .16), b = o.batter ?? Math.min(.9, h * .06), mer = o.mer ?? 'p', m = Math.max(6, Math.floor(TAU * r / 1.62));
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
// o: w, h, d (width, height, depth), ow, oh (the opening), c, y, kind (of arch), doors, mer, kiosks (their width), plain (no room above)
function gatehouse(Q, k, g, x, z, ry, o) {
  const { W, S } = Q, { w, h, d, ow, oh, c } = o, y = o.y || 0, kind = o.kind || 'p', fx = Math.sin(ry), fz = Math.cos(ry), rx = fz, rz = -fx, trim = o.trim || lt(c, .2), dark = dk(c, .55), mx = x - fx * d / 2, mz = z - fz * d / 2, mer = o.mer ?? 'p';
  arcade(W, mx, y, mz, ry, w, h, d, 1, { ow, oh, kind, c });
  for (const s of [1, -1]) {   // on both faces a tall frame round the arch, a boss in each spandrel and the windows of the room above
    const F = face(S, s > 0 ? x : x - fx * d, s > 0 ? z : z - fz * d, s > 0 ? ry : ry + PI), fw = ow + 1.9, fh = Math.min(h - 1.2, oh + 1.6);
    F.box(-fw / 2, y, .46, fh, .14, trim).box(fw / 2, y, .46, fh, .14, trim).box(0, y + fh, fw + .46, .36, .14, trim);
    if (fh > oh + 1.2) for (const q of [-1, 1]) S.poly(Array.from({ length: 10 }, (_, i) => F.at(q * ow * .36 + Math.cos(i / 10 * TAU) * .33, y + oh * .9 + .48 + Math.sin(i / 10 * TAU) * .33, .06)), trim);
    if (!o.plain && h - fh > 2.9) for (const u of [-w * .27, 0, w * .27]) F.win(u, y + fh + .95, .85, Math.min(1.5, h - fh - 1.9), kind === 'r' ? 'r' : 'p', dark, trim);
  }
  W.box(mx, y + h - .34, mz, Math.abs(rx) > .5 ? w + .3 : d + .3, .34, Math.abs(rx) > .5 ? d + .3 : w + .3, trim);
  if (mer !== '') for (const s of [1, -1]) { const ax = mx + fx * s * (d / 2 - .26), az = mz + fz * s * (d / 2 - .26); merlons(W, ax - rx * w / 2, az - rz * w / 2, ax + rx * w / 2, az + rz * w / 2, y + h, c, { flat: mer === 'f' }); const bx = mx + rx * s * (w / 2 - .26), bz = mz + rz * s * (w / 2 - .26); merlons(W, bx - fx * (d / 2 - .6), bz - fz * (d / 2 - .6), bx + fx * (d / 2 - .6), bz + fz * (d / 2 - .6), y + h, c, { flat: mer === 'f' }); }
  if (o.kiosks) for (const s of [-1, 1]) kiosk(S, x + rx * s * (w / 2 - o.kiosks * .7) - fx * o.kiosks * .7, y + h, z + rz * s * (w / 2 - o.kiosks * .7) - fz * o.kiosks * .7, o.kiosks, trim, o.dome || trim, 4, { au: Q.Au });
  if (o.doors) doors(Q, x - fx * .9, y, z - fz * .9, ry, ow, oh * .8);
  const pw = (w - ow) / 2 + .3; for (const s of [-1, 1]) { const px = mx + rx * s * (w - pw) / 2, pz = mz + rz * s * (w - pw) / 2; Math.abs(rx) > .5 ? k.block(px, pz, pw, d, y, y + h + 1) : k.block(px, pz, d, pw, y, y + h + 1); }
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
  for (let q = 0; q < 4; q++) { const fx = Math.sin(q * PI / 2), fz = Math.cos(q * PI / 2), ax = x + fx * (gw / 2 - .26), az = z + fz * (gw / 2 - .26); merlons(W, ax - fz * gw / 2, az + fx * gw / 2, ax + fz * gw / 2, az - fx * gw / 2, y + h, c, { flat: o.mer === 'f', s: .8 }); }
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
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S, Rk, Pv, Gd } = Q, sz = g.size, small = sz < .3, lk = fortLook(g), C = lk.C, sd = g.chance(.5) ? 1 : -1, X = u => sd * u;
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
    stops = [g.at(0, zFoot + 9, 0, zF, D + 3), g.at(0, zM + 1.6, 0, zF, D + 3.4), g.at(0, zi - 2.5, 0, zB + 6, D + 2.2), g.at(X(-1), zB - 1.6, X(-4), zB - 80, D - 6)];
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
    stops = [g.at(0, zG + 10, X(5), zF, D + 3), g.at(X(-1.2), zF + 4.6, X(xg), zF, D + 3.5), g.at(X(2), zi - 8, 0, zB + 6, D + 2.4), g.at(X(-1), zB - 1.6, X(-4), zB - 80, D - 6)];
  }
  const zS = zFoot + (small ? 24 : 27); g.path([[0, Math.min(R - 5, zS + 14)], [0, zFoot]], 4.4, pc);
  // side walls, a low parapet along the back, bastions at the back corners and one in the middle of the back to look out from
  wall(-hw + t / 2, zF - 1, -hw + t / 2, zB + 1, D - 1.5, hS + 1.5); wall(hw - t / 2, zB + 1, hw - t / 2, zF - 1, D - 1.5, hS + 1.5);
  for (const s of [-1, 1]) { curtain(Q, k, s * rV * .8, zB + .45, s * hw, zB + .45, D - 1, 1.95, .9, C, { mer: '', foot: false, slits: 0 }); tower(s * hw, zB + .3, rC - .5, D - 2.5, hS + 3.1); }
  const vy = D + 2.4, vz = zB - 1; W.lathe(0, D - 2.5, vz, [[rV + .5, 0], [rV, 4.9]], C, 18); ringWall(W, 0, vy, vz, rV - .28, .9, .55, C, (x, z) => z < vz + rV * .6 || Math.abs(x) > 1.9);
  k.floor(0, vz, rV * 1.45, rV * 1.45, vy).block(0, vz, rV * 1.6, rV * 1.6, D - 1, vy - .1); Q.steps(0, vz + rV * .72 + 3.8, 3.2, D, vy, 'S', C, 3.8); cannon(Q, k, g, X(2.4), vz - rV + 3, vy, PI);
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
  const open = (x, z) => z > zB + 6 || Math.abs(x) > hw + 14 + (zB + 6 - z) * 1.3, wood = set.wet || set.flora === 'lush' || set.flora === 'conifer' ? 2 : 1;
  g.trees(26 * wood, 30, R + 4, { ok: open }).trees(70 * wood, R + 6, R + 95, { ok: open }).scatter('bush', 18, 24, R - 3, { ok: open }).scatter(['grass', 'bush'], 16, 22, R - 4).birds(7, { y: D + hF + 6, z: zB }); Q.done();
  return {
    R, ground: set.ground, noTrees: 1, label: small ? 'small hill fort' : 'hill fort',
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
// o: kind, jh (see facade), door, back (a doorway in the -z side), kiosks (their width), roof (colour of a hipped roof), blind
function mahal(Q, k, g, x, z, w, d, h, y, c, o = {}) {
  const { W, S } = Q, trim = o.trim || lt(c, .2), kind = o.kind || 'c';
  W.box(x, y, z, w, h, d, c); if (o.roof) roofHip(S, x, y + h, z, w, d, Math.min(w, d) * .3, o.roof, .7); else S.box(x, y + h, z, w + .7, .3, d + .7, trim).box(x, y + h + .3, z, w + .1, .6, d + .1, c);
  facade(face(S, x, z + d / 2, 0), w, y, h, c, { kind, trim, jh: o.jh ?? 'top', door: o.door, au: Q.Au, blind: o.blind }); facade(face(S, x, z - d / 2, PI), w, y, h, c, { kind, trim, door: o.back });
  for (const s of [-1, 1]) facade(face(S, x + s * w / 2, z, s * PI / 2), d, y, h, c, { kind, trim });
  if (o.kiosks && !o.roof) for (const s of [-1, 1]) kiosk(S, x + s * (w / 2 - o.kiosks * .8), y + h + .9, z, o.kiosks, trim, o.dome || trim, 8, { au: Q.Au });
  k.block(x, z, w, d, y, y + h + 3); g.keep(x, z, Math.hypot(w, d) / 2 + 1);
}
// a long low range of rooms behind a row of arches (barracks, stables, stores). (x, z): its middle; its front looks along ry (a multiple of PI / 2).
// o: kind, roof (colour of a tiled roof; none: a flat roof with a parapet)
function range(Q, k, g, x, z, ry, len, dp, h, c, o = {}) {
  const { W, S } = Q, fx = Math.sin(ry), fz = Math.cos(ry), ax = Math.abs(fx) > .5, n = Math.max(2, Math.round(len / 3.6)), F = face(S, x + fx * dp / 2, z + fz * dp / 2, ry), trim = lt(c, .18), w = ax ? dp : len, d = ax ? len : dp;
  W.box(x, 0, z, w, h, d, c).box(x, 0, z, w + .4, .35, d + .4, dk(c, .12));
  for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * len / n; F.rect(u, .35, len / n - .7, h - .9, trim, .04).panel(u, .35, len / n - 1.2, h - 1.2, o.kind || 'p', i % 3 === 1 ? '#3b2d24' : dk(c, .5), .08); if (i % 3 === 1) F.rect(u, .35, len / n - 1.5, h - 2, '#5a4030', .1); }
  if (o.roof) roofHip(S, x, h, z, w, d, Math.min(w, d) * .34, o.roof, .8); else S.box(x, h, z, w + .5, .22, d + .5, trim).box(x, h + .22, z, w, .45, d, c);
  k.block(x, z, w, d, 0, h + 3); g.keep(x, z, Math.max(w, d) / 2 + 1);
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
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S, Rk } = Q, sz = g.size, small = sz < .3, lk = fortLook(g), C = lk.C, sd = g.chance(.5) ? 1 : -1, X = u => sd * u, roofC = g.snow ? mix(st.roof, SNOW, .8) : st.roof;
  const hw = small ? 19 : 30 + 8 * sz, dep = small ? 32 : 52 + 8 * sz, hW = small ? 6.2 : 8.5 + 2.5 * sz, t = small ? 2.2 : 3, R = small ? 62 : 86, zB = small ? -34 : 22 - R, zF = zB + dep, zc = zF - t / 2, zi = zF - t, pc = mix(st.pave, set.ground, .25), IN = [0, (zB + zF) / 2];
  const poly = st.key === 'nagara' ? 8 : 0, wet = !set.dry && set.biome !== 'desert', uL = small ? 7 : hw * .42, rL = small ? 5 : 6.5;
  const wall = (u1, z1, u2, z2, o = {}) => curtain(Q, k, X(u1), z1, X(u2), z2, o.y0 ?? -.4, hW + .4, t, C, { inside: IN, slits: 1, mer: lk.mer, ...o });
  // walls and bastions
  const gw = small ? 5 : 6.5; wall(hw, zc, gw, zc); wall(-gw, zc, -hw, zc); wall(-hw + t / 2, zF - 1, -hw + t / 2, zB + 1); wall(hw - t / 2, zB + 1, hw - t / 2, zF - 1);
  const a0 = X(uL) - rL + .3, a1 = X(uL) + rL - .3; curtain(Q, k, -hw, zB + t / 2, a0, zB + t / 2, -.4, hW + .4, t, C, { inside: IN, slits: 1, mer: lk.mer }); curtain(Q, k, a0, zB + t / 2, a1, zB + t / 2, -.4, hW + .4, t, C, { inside: IN, mer: '', block: false }); curtain(Q, k, a1, zB + t / 2, hw, zB + t / 2, -.4, hW + .4, t, C, { inside: IN, slits: 1, mer: lk.mer });
  const rC = small ? 4.2 : 6.5, yb = small ? -.4 : -3.2; for (const a of [-1, 1]) for (const b of [0, 1]) bastion(Q, k, g, a * hw, b ? zF - .4 : zB + .4, rC, yb, hW + 1.5 - yb, C, { mer: lk.mer, kiosk: lk.rich && !small && sz > .55 && b ? 3.4 : 0 });
  if (!small) { for (const a of [-1, 1]) { for (const f of [1 / 3, 2 / 3]) bastion(Q, k, g, a * (hw + .3), zF - dep * f, 4, -1.6, hW + 2.4, C, { mer: lk.mer }); } bastion(Q, k, g, X(-hw * .42), zB - .3, 4, -1.6, hW + 2.4, C, { mer: lk.mer }); }
  const gh = small ? hW + 2.6 : hW + 3.6, gd = small ? 5 : 9; gatehouse(Q, k, g, 0, zF + .8, 0, { w: small ? 10 : 13, h: gh, d: gd, ow: small ? 3.4 : 4.2, oh: small ? 4.4 : 5.6, c: C, kind: lk.ak, doors: 1, mer: lk.mer, kiosks: lk.rich ? (small ? 1.7 : 2.2) : 0 });
  for (const a of [-1, 1]) bastion(Q, k, g, a * (small ? 7.6 : 9.7), zF - .5, small ? 3 : 3.8, -.4, hW + (small ? 1.9 : 2.9), C, { mer: lk.mer, n: poly, kiosk: lk.rich && !small ? 2.5 : 0 });
  let stops, zS;
  if (small) {
    zS = zF + 26; g.path([[0, Math.min(R - 5, zS + 12)], [0, zi - 3]], 4.2, pc).pave(0, zi - 9, 20, 12, pc);
    Q.treeSeat(X(10), zS - 12, C, 2.3); Q.bench(X(6.4), zS - 12, -sd * PI / 2); Q.board(X(-7), zS - 13, sd * .6);
    mahal(Q, k, g, X(-7.6), zB + t + 5, 15, 7.5, 7.2, 0, lk.rich ? C : mix(st.plaster, C, .35), { kind: lk.ak, jh: lk.rich ? 'mid' : 'none', door: 'mid', roof: lk.pit ? roofC : 0, kiosks: 0 });
    range(Q, k, g, X(-hw + t + 2.8), zF - 12.5, sd > 0 ? PI / 2 : -PI / 2, 13, 5, 3.4, C, { kind: lk.ak, roof: lk.pit ? roofC : 0 }); Q.well(X(10.5), zi - 7, C, 1.2); Q.treeSeat(X(5.5), zB + 16.5, C, 2.1);
    stops = [g.at(0, zF + 17, 0, zF, 4.5), g.at(X(1), zi - 5, X(-5), zB + 8, 3), g.at(X(-3), zB + t + 17, X(-7.6), zB + t + 6, 3.6)];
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
  cannon(Q, k, g, gb[0] + sd * rL * .33, gb[1] - rL * .45, hW, PI); stops.push(g.at(gb[0] - sd, gb[1] + 2.2, gb[0] - sd * 3.5, zB - 80, hW - 5));
  const m = small ? 6 : 16, out = (x, z) => Math.abs(x) > hw + m || z > zF + (small ? 8 : 33) || z < zB - m, open = (x, z) => out(x, z) && (z > zB - 6 || Math.abs(x - X(uL)) > 16 + (zB - 6 - z) * 1.2), wood = set.wet || set.flora === 'lush' || set.flora === 'conifer' ? 2 : 1;
  g.trees(small ? 24 : 30, 24, R + 4, { ok: open }).trees(60 * wood, R + 6, R + 95, { ok: open }).scatter('bush', 16, 24, R - 3, { ok: open }).scatter(['grass', 'bush'], 14, 22, R - 4, { ok: out }).birds(6, { y: hW + 8, z: zF - 10 }); Q.done();
  return {
    R, ground: set.ground, noTrees: 1, label: small ? 'small fort' : undefined,
    ...g.stops(stops, g.at(0, zS, 0, zF, hW * .55)),
    see: g.tell(small ? ['The way in', ['The court', 'A garhi is a small fort, often the walled seat of a local chief or landholder: a house, a well and a store inside walls with a single gate.'],
      ['The house', 'The family that held such a fort usually lived in a house of two storeys inside the walls, with the stores and the animals close by. In times of trouble the people of the village often took shelter in the court.'],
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
// ---- fort on the shore: it stands out into the water with low, thick walls and gun ports facing the sea, a sea bastion and a tower like a lighthouse ----
function fortSea(k, p, g) {
  const st = g.style, set = g.set, Q = sceneKit(k, g), { W, S, Rk, Gd } = Q, sz = g.size, lk = fortLook(g), euro = ['kerala', 'dravida', 'bengal', 'kalinga', 'assam'].includes(st.key), C = euro && g.chance(.5) ? mix(lk.C, '#d6d0c2', .4) : lk.C, mer = euro ? 'f' : 'p', sd = g.chance(.5) ? 1 : -1, X = u => sd * u;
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
    R, ground: court, label: 'sea fort',
    ...g.stops([g.at(X(hw + 14), wz + 7, X(hw - 3), zB + 4, 2.4), g.at(X(3), zF - 9, X(-hw + 9.5), zB + tS + 8, 7), g.at(X(5), zB + 2.7, X(hw), zB - 3, hP + .4), g.at(X(-1.2), zQ + .5, X(-2), zQ - 80, hP - 5)], g.at(0, zS, 0, zF, hW * .8)),
    see: g.tell(['The walls in the water', ['The court', 'A fort on the coast was usually a small town of its own: barracks, a powder store, a well of fresh water and often a tower from which to signal to ships or to show a light.'],
      ['The sea wall', 'Walls that face the sea are usually low and very thick, so that they could take cannon fire and carry heavy guns of their own. The gaps in the parapet are the gun ports.'],
      ['The sea bastion', 'From bastions like this one the guns of a coastal fort covered the anchorage and the mouth of the harbour. ' + VIEW]])
  };
}

// ---- fort: the form follows the real land ----
function fort(k, p, g) {
  const s = g.set; if (s.coast && s.alt <= 35 && s.relief < 100) return fortSea(k, p, g);
  if (s.relief >= 110 || s.slope >= .06 || g.has('hill', 'hills', 'hilltop', 'hillock', 'rock', 'cliff', 'atop', 'perched', 'summit')) return fortHill(k, p, g);
  return fortPlain(k, p, g);
}

export const ARCH = { fort, 'tower:clock': clockTower };

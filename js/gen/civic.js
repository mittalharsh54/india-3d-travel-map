// Pack of archetype builders: museums, science centres, public buildings, railway stations and historic houses. See js/gen/README.md.
// Every scene is a typical place of its kind and region, never a likeness: no names, dates or writing (boards, dials and frames are
// blank), no portraits, no flags. What a museum is shown to hold follows the row's own name only (g.named), never a passing mention.
import { T, PI, TAU, Y, dk, lt, mix, grows } from './common.js';
import { ARCH as BASE } from './base.js';   // its 'shrine' and 'site' stand in where a name tells of a place of worship or a grave

const SNOW = '#eef3f6', GLASS = '#2f3d46', IRON = '#2e3336', WOOD = '#6b4a30', SOIL = '#6b4f38', CREAM = '#ead9b8', STONE = '#9a917f';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lum = c => new T.Color(c).getHSL({}).l;

// ---- one collector = one kit call: boxes, tapered blocks, posts, turned shapes, bars between two points, flat pieces of any outline and
// any three.js geometry, all drawn with their own colours. Pieces are only drawn: the builder adds k.block() where they must stop a visitor. ----
function mk() {
  const P = [], N = [], C = [], I = [], col = new T.Color(), va = new T.Vector3(), vb = new T.Vector3(); let v = 0;
  const put = (x, y, z, nx, ny, nz) => { P.push(x, y, z); N.push(nx, ny, nz); C.push(col.r, col.g, col.b); return v++; };
  const B = {
    get count() { return v; },
    // a flat piece through the points, given anticlockwise as seen from the side that shows (convex)
    poly(pts, c) { col.set(c); const p = pts[0], q = pts[1], e = pts[pts.length - 1]; va.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); vb.set(e[0] - p[0], e[1] - p[1], e[2] - p[2]); va.cross(vb).normalize(); const i0 = v; for (const t of pts) put(t[0], t[1], t[2], va.x, va.y, va.z); for (let i = 1; i < pts.length - 1; i++) I.push(i0, i0 + i, i0 + i + 1); return B; },
    // the same with thickness: th below the face that shows; cu is the colour of the underside
    slab(pts, th, c, cu = c) { B.poly(pts, c); const nx = va.x * th, ny = va.y * th, nz = va.z * th, lo = pts.map(t => [t[0] - nx, t[1] - ny, t[2] - nz]); for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; B.poly([lo[i], lo[j], pts[j], pts[i]], c); } return B.poly(lo.slice().reverse(), cu); },
    // a block w by d at the foot and w2 by d2 at the top, h high: x, z centre, y base; ry turns it about its upright axis
    frust(x, y, z, w, d, w2, d2, h, c, ry = 0, under = false) {
      const cs = Math.cos(ry), sn = Math.sin(ry), pt = (a, b, e) => [x + a * cs + b * sn, y + e, z - a * sn + b * cs], L = [[-1, 1], [1, 1], [1, -1], [-1, -1]], lo = L.map(([a, b]) => pt(a * w / 2, b * d / 2, 0)), hi = L.map(([a, b]) => pt(a * w2 / 2, b * d2 / 2, h));
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; B.poly([lo[i], lo[j], hi[j], hi[i]], c); } if (w2 > .02 && d2 > .02) B.poly(hi, c); if (under) B.poly([lo[3], lo[2], lo[1], lo[0]], c); return B;
    },
    box(x, y, z, w, h, d, c, ry = 0) { return B.frust(x, y, z, w, d, w, d, h, c, ry, true); },
    // an upright post with n flat sides: radius r at the foot, rt at the top (n = 4 and a0 = PI / 4 make it square)
    post(x, y, z, r, h, c, rt = r, n = 8, a0 = 0) { const ring = (rr, e) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * TAU; return [x + Math.cos(a) * rr, y + e, z - Math.sin(a) * rr]; }), lo = ring(r, 0), hi = ring(Math.max(rt, .001), h); for (let i = 0; i < n; i++) { const j = (i + 1) % n; B.poly([lo[i], lo[j], hi[j], hi[i]], c); } if (rt > .02) B.poly(hi, c); return B; },
    // a turned shape with smooth sides: prof = [[radius, height], ...] from the foot up; hard keeps every band crisp
    lathe(x, y, z, prof, c, n = 12, hard = false, cap = true) {
      col.set(c); const m = prof.length, bn = []; for (let i = 0; i < m - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], l = Math.hypot(dr, dy) || 1; bn.push([dy / l, -dr / l]); }
      const ring = (i, nr, ny) => { const i0 = v; for (let j = 0; j <= n; j++) { const a = j / n * TAU, cs = Math.cos(a), sn = Math.sin(a); put(x + cs * prof[i][0], y + prof[i][1], z - sn * prof[i][0], cs * nr, ny, -sn * nr); } return i0; };
      const band = (a, b) => { for (let j = 0; j < n; j++) I.push(a + j, a + j + 1, b + j + 1, a + j, b + j + 1, b + j); };
      if (hard) for (let i = 0; i < m - 1; i++) band(ring(i, bn[i][0], bn[i][1]), ring(i + 1, bn[i][0], bn[i][1]));
      else { let last = -1; for (let i = 0; i < m; i++) { const a = bn[Math.max(0, i - 1)], b = bn[Math.min(m - 2, i)], l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1, cur = ring(i, (a[0] + b[0]) / l, (a[1] + b[1]) / l); if (last >= 0) band(last, cur); last = cur; } }
      const top = prof[m - 1]; if (cap && top[0] > .02) { const i0 = v; for (let j = 0; j < n; j++) { const a = j / n * TAU; put(x + Math.cos(a) * top[0], y + top[1], z - Math.sin(a) * top[0], 0, 1, 0); } for (let j = 1; j < n - 1; j++) I.push(i0, i0 + j, i0 + j + 1); }
      return B;
    },
    // a round bar from point a to point b: radius r at a, r2 at b, closed at both ends
    rod(a, b, r, c, n = 6, r2 = r) {
      col.set(c); let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
      let ux = 1, uz = 0; if (Math.abs(dy) < .99) { const l = Math.hypot(dx, dz); ux = dz / l; uz = -dx / l; } const wx = dy * uz, wy = dz * ux - dx * uz, wz = -dy * ux, i0 = v;
      for (let j = 0; j <= n; j++) { const q = j / n * TAU, cs = Math.cos(q), sn = Math.sin(q), nx = cs * ux + sn * wx, ny = sn * wy, nz = cs * uz + sn * wz; put(a[0] + nx * r, a[1] + ny * r, a[2] + nz * r, nx, ny, nz); put(b[0] + nx * r2, b[1] + ny * r2, b[2] + nz * r2, nx, ny, nz); }
      for (let j = 0; j < n; j++) { const q = i0 + j * 2; I.push(q, q + 2, q + 3, q, q + 3, q + 1); }
      for (const [e, rr, s] of [[b, r2, 1], [a, r, -1]]) { if (rr < .02) continue; const j0 = v; for (let j = 0; j < n; j++) { const q = j / n * TAU * s, cs = Math.cos(q), sn = Math.sin(q); put(e[0] + (cs * ux + sn * wx) * rr, e[1] + sn * wy * rr, e[2] + (cs * uz + sn * wz) * rr, dx * s, dy * s, dz * s); } for (let j = 1; j < n - 1; j++) I.push(j0, j0 + j, j0 + j + 1); }
      return B;
    },
    // a solid ridge: a triangle rise high over a w by d rectangle, ridge along x (along z with turn); ce is the colour of its two ends
    prism(x, y, z, w, d, rise, c, turn = false, ce = c) {
      const L = (turn ? d : w) / 2, sp = (turn ? w : d) / 2, pt = (u, q, e) => turn ? [x + q, y + e, z + u] : [x + u, y + e, z + q];
      for (const s of [1, -1]) { const e0 = pt(-L, s * sp, 0), e1 = pt(L, s * sp, 0), r1 = pt(L, 0, rise), r0 = pt(-L, 0, rise); B.poly((turn ? s < 0 : s > 0) ? [e0, e1, r1, r0] : [e1, e0, r0, r1], c); }
      for (const s of [1, -1]) { const a = pt(s * L, -sp, 0), b = pt(s * L, sp, 0), q = pt(s * L, 0, rise); B.poly((turn ? s > 0 : s < 0) ? [a, b, q] : [b, a, q], ce); }
      return B;
    },
    // any three.js geometry that has normals, turned by ry about the upright axis and set at (x, y, z)
    geo(G, x, y, z, c, ry = 0, sc = 1) {
      col.set(c); const cs = Math.cos(ry), sn = Math.sin(ry), p = G.attributes.position, nm = G.attributes.normal, i0 = v;
      for (let i = 0; i < p.count; i++) { const a = p.getX(i) * sc, b = p.getZ(i) * sc, na = nm.getX(i), nb = nm.getZ(i); put(x + a * cs + b * sn, y + p.getY(i) * sc, z - a * sn + b * cs, na * cs + nb * sn, nm.getY(i), -na * sn + nb * cs); }
      if (G.index) for (let i = 0; i < G.index.count; i++) I.push(i0 + G.index.getX(i)); else for (let i = 0; i < p.count; i++) I.push(i0 + i); return B;
    },
    add(k, m = 'smooth') { if (!v) return k; const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); G.setAttribute('color', new T.Float32BufferAttribute(C, 3)); G.setIndex(I); return k.add(G, 0, 0, 0, 1, 1, 1, '#ffffff', m); }
  };
  return B;
}

// ---- shapes ----
const BALL = (r, m = 6) => Array.from({ length: m + 1 }, (_, i) => { const q = i / m * PI; return [Math.max(.001, Math.sin(q) * r), r - Math.cos(q) * r]; });
const DOME = (r, h = 1, on = 0, m = 8) => Array.from({ length: m + 1 }, (_, i) => { const t = i / m, a = t * PI / 2; return [r * Math.max(.001, Math.cos(a) * (1 + on * Math.sin(t * PI) * 1.6)), r * Math.sin(a) * h * (1 + on * t * 1.4)]; });
const JAR = s => [[.16 * s, 0], [.36 * s, .14 * s], [.46 * s, .44 * s], [.36 * s, .74 * s], [.2 * s, .86 * s], [.27 * s, s]];
const VASE = s => [[.15 * s, 0], [.3 * s, .28 * s], [.22 * s, .6 * s], [.1 * s, .8 * s], [.17 * s, s]];
const BOWL = s => [[.14 * s, 0], [.38 * s, .18 * s], [.48 * s, .42 * s]];
// the curve of an arch from its right springing over the crown to its left: 'r' round, 's' segmental, 'p' pointed, 'c' cusped, 'f' a flat lintel.
// ow wide, oh to the crown, sp the height of the jambs
function archPts(kind, ow, oh, sp) {
  const a = ow / 2, L = [];
  if (kind === 'f') return [[a, oh], [-a, oh]];
  if (kind === 'r' || kind === 's') { const s0 = sp ?? (kind === 's' ? oh - a * .45 : Math.max(oh * .3, oh - a)); for (let i = 0; i <= 10; i++) { const q = i / 10 * PI; L.push([a * Math.cos(q), s0 + (oh - s0) * Math.sin(q)]); } return L; }
  const s0 = sp ?? oh * .62, cy = s0 + (oh - s0) * .74, m = kind === 'c' ? 12 : 6;
  for (let i = 0; i <= m; i++) { const q = i / m; L.push([a * (1 - q * q), s0 * (1 - q) * (1 - q) + 2 * cy * q * (1 - q) + oh * q * q]); } for (let i = m - 1; i >= 0; i--) L.push([-L[i][0], L[i][1]]);
  return kind === 'c' ? L.map(([u, q], i) => { const f = 1 - .13 * (1 - Math.abs(Math.cos(PI * 5 * i / (L.length - 1)))); return [u * f, s0 + (q - s0) * f]; }) : L;
}
// a wall w wide, h high and t thick standing on (x, y, z) and looking along ry, with openings that reach the floor:
// holes = [{ u (middle, along the wall), w, h (to the crown), kind, sp }]
function wallWith(B, x, y, z, ry, w, h, t, holes, c) {
  const sh = new T.Shape(); sh.moveTo(-w / 2, 0);
  for (const q of holes.slice().sort((a, b) => a.u - b.u)) { const cv = archPts(q.kind || 'f', q.w, q.h, q.sp); sh.lineTo(q.u - q.w / 2, 0); for (let i = cv.length - 1; i >= 0; i--) sh.lineTo(q.u + cv[i][0], cv[i][1]); sh.lineTo(q.u + q.w / 2, 0); }
  sh.lineTo(w / 2, 0); sh.lineTo(w / 2, h); sh.lineTo(-w / 2, h); sh.lineTo(-w / 2, 0);
  B.geo(new T.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2), x, y, z, c, ry); return B;
}
// the same with n equal openings: o: ow, oh, kind, sp, at (their middles) or pitch, c. Returns the middles
function arcade(B, x, y, z, ry, w, h, t, n, o = {}) { const U = o.at || Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * (o.pitch || w / n)); wallWith(B, x, y, z, ry, w, h, t, U.map(u => ({ u, w: o.ow || 2.2, h: o.oh || h * .72, kind: o.kind || 'r', sp: o.sp })), o.c); return U; }
// a wall face to draw on: (ox, oz) a point on it, ry the way it looks (0: towards +z, PI / 2: towards +x). u runs to the right as you
// look at the face, v is the height, e the distance in front of it
function face(B, ox, oz, ry = 0) {
  const fx = Math.sin(ry), fz = Math.cos(ry), rx = fz, rz = -fx, at = (u, v, e = 0) => [ox + rx * u + fx * e, v, oz + rz * u + fz * e];
  const fan = (u, v, pts, c, e, cv) => { const c0 = at(u, v + cv, e), L = pts.map(([a, b]) => at(u + a, v + b, e)); for (let i = 0; i < L.length; i++) B.poly([c0, L[i], L[(i + 1) % L.length]], c); };
  const F = {
    B, at, ry,
    rect(u, v, w, h, c, e = .05) { B.poly([at(u - w / 2, v, e), at(u + w / 2, v, e), at(u + w / 2, v + h, e), at(u - w / 2, v + h, e)], c); return F; },
    // a flat panel with an arched head standing on (u, v)
    arch(u, v, w, h, kind, c, e = .07, sp) { if (kind === 'f') return F.rect(u, v, w, h, c, e); fan(u, v, [[-w / 2, 0], [w / 2, 0], ...archPts(kind, w, h, sp)], c, e, h * .35); return F; },
    disc(u, v, r, c, e = .07, n = 14) { fan(u, v, Array.from({ length: n }, (_, i) => [Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * r]), c, e, 0); return F; },
    // a block standing d out from the face: its foot is at height v
    box(u, v, w, h, d, c, e = 0) { const p = at(u, v, e + d / 2); B.box(p[0], v, p[2], w, h, d, c, ry); return F; },
    post(u, v, e, r, h, c, rt = r, n = 8, a0 = 0) { const p = at(u, v, e); B.post(p[0], v, p[2], r, h, c, rt, n, a0 + ry); return F; }
  };
  return F;
}
// a window drawn on a face, (u, v) the middle of its sill. o: kind (the head), fr (frame), gl (glass), sh (shutters folded back on
// both sides), bars, hood, sill: false
function win(F, u, v, w, h, o = {}) {
  const kind = o.kind || 'f', fr = o.fr;
  if (fr) { F.arch(u, v - .08, w + .34, h + .26, kind, fr, .03); if (o.sill !== false) F.box(u, v - .2, w + .6, .13, .2, fr); }
  F.arch(u, v, w, h, kind, o.gl || GLASS, .06);
  if (o.bars) { F.rect(u, v, .06, h * (kind === 'f' ? 1 : .86), fr || '#d8d2c4', .08); F.rect(u, v + h * .5, w, .06, fr || '#d8d2c4', .08); }
  if (o.sh) for (const q of [-1, 1]) F.rect(u + q * (w * .75 + .2), v, w * .5, kind === 'f' ? h : h * .78, o.sh, .05);
  if (o.hood) F.box(u, v + h + .2, w + .7, .12, .28, o.hood === true ? fr : o.hood);
  return F;
}
// a hipped roof over a w by d rectangle whose walls end at height y: the eaves reach ov beyond the walls and hang below y.
// under: a colour for a flat soffit (default), 'slope' for undersides that follow the roof, false for none
function hip(B, x, y, z, w, d, rise, c, ov = .6, under) {
  const m = Math.min(w, d) / 2, sl = rise / m, a = w / 2 + ov, b = d / 2 + ov, r = Math.abs(w - d) / 2, ye = y - ov * sl, top = y + rise, E = [[-a, b], [a, b], [a, -b], [-a, -b]].map(([u, q]) => [x + u, ye, z + q]), F = [];
  if (r < .01) for (let i = 0; i < 4; i++) F.push([E[i], E[(i + 1) % 4], [x, top, z]]);
  else if (w > d) { const R0 = [x - r, top, z], R1 = [x + r, top, z]; F.push([E[0], E[1], R1, R0], [E[1], E[2], R1], [E[2], E[3], R0, R1], [E[3], E[0], R0]); }
  else { const R0 = [x, top, z + r], R1 = [x, top, z - r]; F.push([E[0], E[1], R0], [E[1], E[2], R1, R0], [E[2], E[3], R1], [E[3], E[0], R0, R1]); }
  for (const f of F) { B.poly(f, c); if (under === 'slope') B.poly(f.map(p => [p[0], p[1] - .07, p[2]]).reverse(), dk(c, .45)); }
  return under === false || under === 'slope' ? B : B.poly([E[3], E[2], E[1], E[0]], under || dk(c, .35));
}
// a pitched roof of two slabs over a w by d rectangle whose walls end at height y: ridge along x, or along z with turn. o: ov (eaves),
// og (verges), th, wall (the colour of the two gable walls), ridge (the colour of a ridge capping)
function gable(B, x, y, z, w, d, rise, c, o = {}) {
  const t = o.turn, ov = o.ov ?? .6, og = o.og ?? ov, th = o.th ?? .12, H = (t ? d : w) / 2, L = H + og, sp = (t ? w : d) / 2, sl = rise / sp, pt = (u, q, e) => t ? [x + q, y + e, z + u] : [x + u, y + e, z + q];
  for (const s of [1, -1]) { const e0 = pt(-L, s * (sp + ov), -ov * sl), e1 = pt(L, s * (sp + ov), -ov * sl), r1 = pt(L, 0, rise), r0 = pt(-L, 0, rise); B.slab((t ? s < 0 : s > 0) ? [e0, e1, r1, r0] : [e1, e0, r0, r1], th, c, o.under || dk(c, .3)); }
  if (o.wall) for (const s of [1, -1]) { const a = pt(s * H, -sp, 0), b = pt(s * H, sp, 0), q = pt(s * H, 0, rise); B.poly((t ? s > 0 : s < 0) ? [a, b, q] : [b, a, q], o.wall); }
  if (o.ridge) t ? B.box(x, y + rise - .04, z, .34, .14, L * 2, o.ridge) : B.box(x, y + rise - .04, z, L * 2, .14, .34, o.ridge);
  return B;
}

// ---- the collectors of a scene and the small things every scene needs ----
function tools(k, g) {
  const set = g.set, W = mk(), S = mk(), Gl = mk(), Au = mk(), Gd = mk(), Pv = mk(), Tw = mk(), inst = {}, Q = { W, S, Gl, Au, Gd, Pv, Tw, k };
  Q.roof = c => g.snow ? mix(c, SNOW, .85) : c;                               // a roof, white under snow
  Q.green = c => g.snow ? mix(c, SNOW, .6) : c;                               // a hedge or a creeper under snow
  Q.tall = set.trees.find(t => t !== 'bush') || null;                         // a tree that grows here, if any does
  // a plant set by hand at a height of its own (in a tub, on a platform): left out where it cannot grow
  Q.plant = (kind, x, y, z, s = 1) => { const a = g.r() * 6; if (kind && grows(kind, set)) (inst[kind] ||= []).push([x, y, z, s, a]); return Q; };
  Q.put = (kind, x, y, z, s = 1, a = 0) => { (inst[kind] ||= []).push([x, y, z, s, a]); return Q; };   // a kit model set by hand
  Q.lamp = (x, z, h = 4, y = 0) => { S.post(x, y, z, .18, .35, IRON, .1, 8).post(x, y + .35, z, .055, h - .35, IRON, .045, 6).post(x, y + h, z, .21, .05, IRON, .21, 6).post(x, y + h + .4, z, .22, .12, IRON, .03, 6); Gl.lathe(x, y + h + .05, z, [[.12, 0], [.17, .18], [.13, .35]], '#ffd98c', 6); k.block(x, z, .3, .3, y, y + h); g.keep(x, z, .9); return Q; };
  Q.bench = (x, z, ry = 0, y = 0, c = '#7a5a3c') => { const fx = Math.sin(ry), fz = Math.cos(ry), tn = Math.abs(fx) > .7; S.box(x, y + .4, z, 1.8, .07, .46, c, ry).box(x - fx * .21, y + .5, z - fz * .21, 1.8, .42, .06, c, ry); for (const q of [-1, 1]) S.box(x + fz * q * .75, y, z - fx * q * .75, .08, .4, .42, dk(c, .3), ry); k.block(x, z, tn ? .5 : 1.8, tn ? 1.8 : .5, y, y + .9); g.keep(x, z, 1.4); return Q; };
  // a notice board with nothing written on it: this map does not know what the real one says
  Q.board = (x, z, ry = 0, c = '#5b4a3a') => { const fx = Math.sin(ry), fz = Math.cos(ry), tn = Math.abs(fx) > .7; for (const q of [-1, 1]) S.box(x + fz * q * .8, 0, z - fx * q * .8, .1, 2.1, .1, c, ry); S.box(x, .95, z, 1.9, 1.05, .07, dk(c, .1), ry).box(x + fx * .04, 1.02, z + fz * .04, 1.7, .9, .03, '#e7dfcc', ry).box(x, 2.1, z, 2.2, .07, .5, c, ry); k.block(x, z, tn ? .4 : 1.9, tn ? 1.9 : .4, 0, 2.1); g.keep(x, z, 1.6); return Q; };
  Q.urn = (x, y, z, s, c) => { S.lathe(x, y, z, [[.2 * s, 0], [.27 * s, .07 * s], [.12 * s, .22 * s], [.4 * s, .55 * s], [.48 * s, .8 * s], [.3 * s, .98 * s], [.36 * s, 1.06 * s], [.001, 1.3 * s]], c, 8); return Q; };
  // a classical column h high: plinth, base, tapering shaft, capital
  Q.column = (x, y, z, h, r, c) => { S.box(x, y, z, r * 2.8, h * .035, r * 2.8, c).lathe(x, y + h * .035, z, [[r * 1.3, 0], [r * 1.34, h * .02], [r * 1.06, h * .04]], c, 12).lathe(x, y + h * .075, z, [[r, 0], [r * .98, h * .3], [r * .84, h * .84]], c, 12, false, false).lathe(x, y + h * .915, z, [[r * .84, 0], [r * .9, h * .015], [r * 1.28, h * .04], [r * 1.28, h * .05]], c, 12).box(x, y + h * .965, z, r * 2.8, h * .035, r * 2.8, c); k.block(x, z, r * 2.2, r * 2.2, y, y + h); return Q; };
  // a dwarf wall with an iron railing on it, from (x1, z1) to (x2, z2), along x or along z
  Q.railing = (x1, z1, x2, z2, c, h = 1.7, wh = .6) => {
    const ax = Math.abs(x2 - x1) > Math.abs(z2 - z1), L = ax ? Math.abs(x2 - x1) : Math.abs(z2 - z1), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, n = Math.max(1, Math.round(L / 2.8)), m = Math.round(L / .45);
    W.box(cx, 0, cz, ax ? L : .4, wh, ax ? .4 : L, c); S.box(cx, wh, cz, ax ? L : .5, .08, ax ? .5 : L, lt(c, .12));
    for (let i = 0; i <= n; i++) { const q = i / n, x = x1 + (x2 - x1) * q, z = z1 + (z2 - z1) * q; W.box(x, 0, z, .5, h - .25, .5, c); S.frust(x, h - .25, z, .62, .62, .2, .2, .25, lt(c, .12)); }
    for (const y of [wh + .2, h - .32]) S.box(cx, y, cz, ax ? L : .05, .05, ax ? .05 : L, IRON);
    for (let i = 1; i < m; i++) { const q = i / m; S.box(x1 + (x2 - x1) * q, wh + .08, z1 + (z2 - z1) * q, .035, h - wh - .28, .035, IRON); }
    k.block(cx, cz, ax ? L + .5 : .5, ax ? .5 : L + .5, 0, h); return Q;
  };
  // two gate piers gw apart on the line z; the iron leaves are folded back against the railing inside
  Q.gate = (x, z, gw, c, ph = 3) => {
    for (const q of [-1, 1]) { const px = x + q * (gw / 2 + .45), L = gw / 2 - .2, lx = x + q * (gw / 2 + L / 2), lz = z - .52, lh = Math.min(1.95, ph - .35); W.box(px, 0, z, .9, ph, .9, c); S.box(px, ph, z, 1.14, .16, 1.14, lt(c, .14)).frust(px, ph + .16, z, .9, .9, .4, .4, .3, lt(c, .1)).lathe(px, ph + .46, z, BALL(.27), lt(c, .14), 8); k.block(px, z, .9, .9, 0, ph);
      S.box(lx, .12, lz, L, .06, .05, IRON).box(lx, lh, lz, L, .06, .05, IRON); for (let i = 0; i <= 6; i++) S.box(x + q * (gw / 2 + L * i / 6), .12, lz, .045, i % 6 ? lh - .09 : lh + .1, .045, IRON); }
    g.keep(x, z, gw / 2 + 2); return Q;
  };
  // a clipped hedge along x or z, and a flower bed
  Q.hedge = (x1, z1, x2, z2, h = .7, t = .8, c = '#4c7a37') => { if (isBare(set) || !grows('bush', set)) return Q.wallLow(x1, z1, x2, z2, mix(g.style.stone, STONE, .5), Math.min(h, .6)); const ax = Math.abs(x2 - x1) > Math.abs(z2 - z1), L = ax ? Math.abs(x2 - x1) : Math.abs(z2 - z1); Gd.box((x1 + x2) / 2, 0, (z1 + z2) / 2, ax ? L : t, h, ax ? t : L, Q.green(c)); k.block((x1 + x2) / 2, (z1 + z2) / 2, ax ? L : t, ax ? t : L, 0, h); return Q; };
  Q.bed = (x, z, w, d, n = 8) => { Gd.box(x, 0, z, w, .12, d, g.white(SOIL)); for (let i = 0; i < n; i++) Q.plant('flower', x + (g.r() - .5) * (w - .5), .12, z + (g.r() - .5) * (d - .5), .9 + g.r() * .6); for (let i = 0, m = Math.ceil(Math.max(w, d) / 2); i < m; i++) g.keep(x + (w > d ? (i + .5 - m / 2) * w / m : 0), z + (w > d ? 0 : (i + .5 - m / 2) * d / m), Math.min(w, d) / 2 + .6); return Q; };
  // a shade tree on a round masonry seat, the meeting place of many an Indian court
  Q.treeSeat = (x, z, c, r = 2.1, s = 1.15) => { W.lathe(x, 0, z, [[r, 0], [r, .48], [r - .2, .55]], c, 16, true); Gd.lathe(x, .55, z, [[r - .2, 0], [r - .21, .01]], g.white(SOIL), 16); k.block(x, z, r * 1.75, r * 1.75, 0, 1.1); Q.plant(Q.tall, x, .55, z, s); g.keep(x, z, r + 1.4); return Q; };
  // a tub with a bush in it
  Q.tub = (x, y, z, s = 1, c = '#a8583c') => { S.lathe(x, y, z, [[.26 * s, 0], [.36 * s, .5 * s], [.4 * s, .52 * s]], c, 8); if (grows('bush', set)) Gd.lathe(x, y + .46 * s, z, [[.3 * s, 0], [.46 * s, .24 * s], [.4 * s, .52 * s], [.18 * s, .72 * s], [.001, .76 * s]], Q.green('#4a7a35'), 7); return Q; };
  // a block of stone or masonry to stand something on
  Q.stand = (x, z, w, d, h, c, y = 0) => { W.box(x, y, z, w, h, d, c); S.box(x, y + h, z, w + .14, .08, d + .14, lt(c, .12)); k.block(x, z, w + .1, d + .1, y, y + h + 1); g.keep(x, z, Math.max(w, d) / 2 + .8); return y + h + .08; };
  // a low wall with a coping, along x or z
  Q.wallLow = (x1, z1, x2, z2, c, h = .9) => { const ax = Math.abs(x2 - x1) > Math.abs(z2 - z1), L = ax ? Math.abs(x2 - x1) : Math.abs(z2 - z1), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2; W.box(cx, 0, cz, ax ? L : .45, h, ax ? .45 : L, c); S.box(cx, h, cz, ax ? L + .1 : .6, .1, ax ? .6 : L + .1, lt(c, .12)); k.block(cx, cz, ax ? L : .5, ax ? .5 : L, 0, h + .1); return Q; };
  // a round basin with a bowl on a stem and a jet of water
  Q.fountain = (x, z, r, c) => { W.lathe(x, 0, z, [[r, 0], [r, .55], [r - .12, .62], [r - .3, .62], [r - .34, .3]], c, 20, true, false); S.lathe(x, .3, z, [[r - .32, 0], [r - .33, .02]], '#5f9fb0', 20).lathe(x, .3, z, [[.5, 0], [.34, .25], [.2, .9], [.16, 1.25], [.75, 1.5], [.8, 1.58], [.1, 1.6]], lt(c, .1), 12).post(x, 1.9, z, .05, .9, '#dff1f5', .015, 5); k.block(x, z, r * 1.8, r * 1.8, 0, 1.2); g.keep(x, z, r + .8); return Q; };
  // a small dome with a brass finial, to stand on a turret; and a roof pavilion of four posts under such a dome
  Q.cupola = (x, y, z, r, c, dc) => { S.post(x, y, z, r * 1.5, .12, c, r * 1.3, 8, PI / 8).lathe(x, y + .12, z, DOME(r * 1.12, 1.15, .1, 6), dc, 10); Au.lathe(x, y + .12 + r * 1.45, z, [[.09 * r, 0], [.16 * r, .2 * r], [.04 * r, .45 * r], [.001, .9 * r]], '#d8b45a', 6); return Q; };
  Q.chhatri = (x, y, z, r, c, dc) => { for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; S.post(x + Math.cos(a) * r * .8, y, z + Math.sin(a) * r * .8, .1 * r, r * 1.9, c, .085 * r, 6); } S.box(x, y, z, r * 1.9, .12, r * 1.9, c); return Q.cupola(x, y + r * 1.9, z, r * .95, lt(c, .1), dc); };
  Q.done = () => { W.add(k, 'wall'); S.add(k, 'smooth'); Gl.add(k, 'glow'); Au.add(k, 'gold'); Gd.add(k, 'ground'); Pv.add(k, 'pave'); Tw.add(k, 'two'); for (const kind of Object.keys(inst).sort()) k.scatter(kind, inst[kind]); };
  return Q;
}

// ---- things to show: out of doors, and in the cases of a gallery. All of them are plain shapes. ----
function cannon(Q, k, g, x, z, ry, y = 0) {
  const { S } = Q, fx = Math.sin(ry), fz = Math.cos(ry), rx = fz, rz = -fx, P = (a, b, e) => [x + rx * a + fx * b, y + e, z + rz * a + fz * b], c = '#3a3d3a', w = '#5a4128';
  S.rod(P(0, -1.05, .86), P(0, 1.3, .98), .21, c, 8, .14).rod(P(0, -1.22, .85), P(0, -1.05, .86), .09, c, 6, .2).rod(P(0, 1.24, .975), P(0, 1.34, .98), .17, c, 8);
  for (const q of [-1, 1]) { S.rod(P(q * .5, -.1, .6), P(q * .6, -.1, .6), .6, w, 12).rod(P(q * .6, -.1, .6), P(q * .64, -.1, .6), .12, '#2e2a26', 6); const t = P(q * .3, -.55, .5); S.box(t[0], t[1], t[2], .12, .34, 1.9, w, ry); }
  S.rod(P(-.6, -.1, .6), P(.6, -.1, .6), .07, '#2e2a26', 6); k.block(x, z, 2.2, 2.2, y, y + 1.4); return Q;
}
// a broken column, an eight-sided pillar with bands, a block of dressed stone in two courses, a quern: fragments with nothing carved on them
function stone(Q, kind, x, y, z, c, ry = 0, s = 1) {
  const { S } = Q;
  if (kind === 'drums') S.post(x, y, z, .42 * s, .5 * s, c, .42 * s, 10).post(x + .04 * s, y + .5 * s, z, .41 * s, .5 * s, lt(c, .06), .41 * s, 10, .3).post(x, y + s, z - .03 * s, .4 * s, .32 * s, c, .33 * s, 10, .1);
  else if (kind === 'pillar') S.box(x, y, z, .8 * s, .25 * s, .8 * s, c, ry).post(x, y + .25 * s, z, .3 * s, 2.3 * s, c, .27 * s, 8, ry).post(x, y + .7 * s, z, .36 * s, .16 * s, lt(c, .08), .36 * s, 8, ry).post(x, y + 1.7 * s, z, .34 * s, .14 * s, lt(c, .08), .34 * s, 8, ry).box(x, y + 2.55 * s, z, .74 * s, .2 * s, .74 * s, c, ry).box(x, y + 2.75 * s, z, .9 * s, .16 * s, .9 * s, lt(c, .06), ry);
  else if (kind === 'block') S.box(x, y, z, 1.05 * s, .42 * s, .62 * s, c, ry).box(x, y + .42 * s, z, .84 * s, .1 * s, .5 * s, dk(c, .12), ry).box(x, y + .52 * s, z, .92 * s, .34 * s, .56 * s, lt(c, .05), ry);
  else if (kind === 'quern') S.lathe(x, y, z, [[.5 * s, 0], [.5 * s, .22 * s], [.16 * s, .24 * s], [.14 * s, .1 * s]], c, 12, true, false).lathe(x, y + .24 * s, z, [[.44 * s, 0], [.44 * s, .16 * s], [.1 * s, .17 * s]], lt(c, .06), 12, true);
  else S.lathe(x, y, z, JAR(s), c, 10);
  return Q;
}
// a table case along z (along x with turn): a wooden stand, a glazed frame and three small things in it: finds (pots, a stone tool, coins)
// or, with plain, things that claim nothing: a closed book, an open one, a small box, folded cloth
function tableCase(Q, k, g, x, y, z, turn, plain) {
  const { S } = Q, w = turn ? 1.9 : .8, d = turn ? .8 : 1.9, fr = '#3a2c20', cl = ['#b5623f', '#8a8172', '#c9a36a', '#6f6a60', '#a8794a'];
  S.box(x, y, z, w, .84, d, WOOD).box(x, y + .84, z, w - .1, .03, d - .1, '#e6dfcc'); for (const a of [-1, 1]) { for (const b of [-1, 1]) S.box(x + a * (w / 2 - .03), y + .84, z + b * (d / 2 - .03), .045, .42, .045, fr); S.box(x, y + 1.24, z + a * (d / 2 - .03), w, .04, .045, fr).box(x + a * (w / 2 - .03), y + 1.24, z, .045, .04, d, fr); }
  for (let i = -1; i <= 1; i++) { const px = x + (turn ? i * .56 : 0), pz = z + (turn ? 0 : i * .56), c = g.pick(cl), q = g.ri(0, 4), yy = y + .87, ry = (g.r() - .5) * .7;
    if (plain) { if (q === 0 || q === 4) S.box(px, yy, pz, .26, .05, .34, c, ry).box(px, yy + .006, pz, .23, .04, .35, '#efe8d6', ry); else if (q === 1) S.box(px, yy, pz, .44, .02, .32, '#efe8d6', ry).box(px, yy, pz, .03, .03, .32, c, ry); else if (q === 2) S.box(px, yy, pz, .3, .15, .22, c, ry).box(px, yy + .15, pz, .32, .03, .24, dk(c, .2), ry); else for (let j = 0; j < 3; j++) S.box(px, yy + j * .035, pz, .36 - j * .03, .035, .28 - j * .02, g.pick(['#b5623f', '#c9a36a', '#5f7f8f', '#8a9a5b', '#d9d2c0']), ry); continue; }
    if (q === 0) S.lathe(px, y + .87, pz, JAR(.3), c, 8); else if (q === 1) S.lathe(px, y + .87, pz, BOWL(.36), c, 8, false, false); else if (q === 2) S.lathe(px, y + .87, pz, VASE(.32), c, 8);
    else if (q === 3) S.frust(px, y + .87, pz, .34, .12, .2, .02, .08, '#77736a', .6).box(px + .12, y + .87, pz - .1, .3, .03, .05, '#5c5a55', -.4); else for (let j = 0; j < 5; j++) S.post(px + Math.cos(j * 1.3) * .14, y + .87, pz + Math.sin(j * 1.3) * .14, .045, .015, j % 2 ? '#b08d3c' : '#8d8a80', .045, 8); }
  k.block(x, z, w, d, y, y + 1.3); return Q;
}

// an old anchor, a boat on cradles, a small aircraft on a pylon, a house of the region: none carries a mark or a number
// The anchor lies at rest as anchors are shown on a quay: on the bill of one arm and on its stock, the shank sloping down from the crown
// to the ring (ry: the way the shank points, crown to ring). The arms stand in an upright curve at one END of the shank and the short
// stock lies on the ground at the other, so nothing crosses the shank in the air: from the path, the gate or above it is an anchor only.
function anchor(Q, k, x, y, z, ry, s = 1) {
  const { S } = Q, c = '#34383a', fx = Math.sin(ry), fz = Math.cos(ry), R = .8, L = 2.44, te = 1.45, Bu = R * (1 - Math.cos(te)), Bw = -R * Math.sin(te) - .1, Su = 2.3, Sw = -.1, ph = Math.atan2(Sw - Bw, Su - Bu), cs = Math.cos(ph), sn = Math.sin(ph);
  const A = (u, w, t = 0) => { const h = ((u - Bu) * cs + (w - Bw) * sn - 1.05) * s, e = (-(u - Bu) * sn + (w - Bw) * cs) * s; return [x + fx * h + fz * t * s, y + e, z + fz * h - fx * t * s]; }, arm = (t, q) => A(R * (1 - Math.cos(t)), q * R * Math.sin(t));
  S.rod(A(-.07, 0), A(.12, 0), .15 * s, c, 8).rod(A(.1, 0), A(L, 0), .1 * s, c, 8, .075 * s).rod(A(Su, 0, -.33), A(Su, 0, .33), .1 * s, '#5a4128', 8).rod(A(Su, 0, -.36), A(Su, 0, -.3), .115 * s, c, 8).rod(A(Su, 0, .3), A(Su, 0, .36), .115 * s, c, 8);
  for (const q of [-1, 1]) { let last = A(0, 0); for (let i = 1; i <= 6; i++) { const pt = arm(i / 6 * te, q); S.rod(last, pt, (.135 - i * .008) * s, c, 6, (.127 - i * .008) * s); last = pt; } const e = A(Bu + .13, q * (R * Math.sin(te) + .03)); S.rod(arm(.95, q), e, .21 * s, c, 6, .02 * s); }   // the fluke: a broad point on the end of each arm
  const rp = A(L + .3, 0); S.geo(new T.TorusGeometry(.2 * s, .045 * s, 6, 14).rotateX(PI / 2), rp[0], y + .05 * s, rp[2], c);
  const tn = Math.abs(fx) > .7; k.block(x, z, tn ? 3.1 * s : 1 * s, tn ? 1 * s : 3.1 * s, y, y + 1.7 * s); return Q;
}
// a rowing boat laid up on two wooden cradles
function boatOnCradles(Q, k, g, x, z, ry) {
  const { S } = Q, fx = Math.sin(ry), fz = Math.cos(ry); for (const e of [-1.25, 1.25]) { const px = x + fx * e, pz = z + fz * e; S.box(px, 0, pz, 1.5, .16, .22, WOOD, ry).box(px + fz * .5, .16, pz - fx * .5, .16, .3, .22, WOOD, ry).box(px - fz * .5, .16, pz + fx * .5, .16, .3, .22, WOOD, ry); }
  Q.put('boat', x, .5, z, 1, ry); const tn = Math.abs(fx) > .7; k.block(x, z, tn ? 5.2 : 1.5, tn ? 1.5 : 5.2, 0, 1.2); g.keep(x, z, 3.2); return Q;
}
function aircraft(Q, k, g, x, z, ry, s = 1, y0 = 0, h = 2.3) {   // with y0: a small model on a stand, on a piece of furniture
  const { S } = Q, c = '#a9b0b3', d = '#8b9296', ps = Math.min(1, s * 2.4), fx = Math.sin(ry), fz = Math.cos(ry), A = (a, e, b = 0) => [x + fx * a * s + fz * b * s, y0 + h + e * s, z + fz * a * s - fx * b * s];
  S.post(x, y0, z, .3 * ps, h - .3 * s, '#8b8982', .16 * ps, 8).box(x, y0, z, 1.5 * ps, .2 * ps, 1.5 * ps, '#8b8982');
  S.rod(A(-3.3, .15), A(1.6, 0), .2 * s, c, 8, .5 * s).rod(A(1.6, 0), A(3.6, -.1), .5 * s, c, 8, .1 * s).rod(A(.9, .42), A(2.2, .3), .3 * s, GLASS, 6, .1 * s);
  S.slab([A(1.5, -.1), A(-.2, -.05, -3.5), A(-1, -.05, -3.5), A(-.7, -.1), A(-1, -.05, 3.5), A(-.2, -.05, 3.5)], .09 * s, c, d).slab([A(-2.4, .2), A(-3, .22, -1.3), A(-3.5, .22, -1.3), A(-3.4, .2), A(-3.5, .22, 1.3), A(-3, .22, 1.3)], .06 * s, c, d);
  for (const q of [-1, 1]) S.poly(q > 0 ? [A(-2.3, .3, .04), A(-3.25, 1.6, .04), A(-3.6, 1.6, .04), A(-3.5, .3, .04)] : [A(-3.5, .3, -.04), A(-3.6, 1.6, -.04), A(-3.25, 1.6, -.04), A(-2.3, .3, -.04)], c);
  if (!y0) { k.block(x, z, 1.6, 1.6, 0, h); g.keep(x, z, 4.2 * s); } return Q;
}
function mudHut(Q, k, g, x, z, r = 2.1) {   // see folkHouse(): the round mud house of the dry plains and the plateau
  const { S, Tw } = Q, c = '#b98f63';
  S.lathe(x, 0, z, [[r + .22, 0], [r + .22, .28], [r, .3], [r, 2.15]], c, 14, true, false); face(S, x, z + r, 0).rect(0, .3, .9, 1.65, '#2e241c', .03).box(0, 1.95, 1.2, .12, .1, '#5a4128');
  Tw.lathe(x, 1.95, z, [[r + .75, 0], [r * .5, r * .5 + .1], [.1, r * .95 + .25]], '#b39a5a', 14, false, false); S.post(x, 1.95 + r * .95 + .2, z, .12, .3, '#8f7a45', .02, 6);
  k.block(x, z, r * 1.8, r * 1.8, 0, 3); g.keep(x, z, r + 1.6); return Q;
}
// The house a museum of village life builds in its grounds, of the kind its region builds: round and mud-walled under thatch on the dry
// plains and the plateau, of stone laced with timber under slate in the hills, of bamboo on posts in the north-east, long and low under
// a hipped roof of tile or thatch elsewhere. r is half its size; the roof is white under snow.
function folkHouse(Q, k, g, x, z, r = 2.1) {
  const K = g.style.key, { S, W } = Q; if (K === 'maru' || K === 'deccan' || K === 'kalinga') return mudHut(Q, k, g, x, z, r);
  const w = r * 2.1, d = r * 1.5, hill = K === 'himalaya' || K === 'tibetan', stilt = K === 'assam', y0 = stilt ? .9 : .25, h = hill ? 2.3 : 1.9, wall = hill ? '#8d8777' : stilt ? '#c2a66b' : '#b98f63', rc = Q.roof(hill ? '#5f6468' : K === 'kerala' || g.set.coast ? '#a5563c' : '#b39a5a'), tm = '#5a4128';
  if (stilt) { for (const a of [-1, 0, 1]) for (const b of [-1, 1]) S.post(x + a * (w / 2 - .15), 0, z + b * (d / 2 - .15), .08, y0, '#8a7446', .08, 6); S.box(x, y0 - .12, z, w + .5, .12, d + 1.3, '#a88d55'); for (let i = 0; i < 4; i++) S.box(x, i * y0 / 4, z + d / 2 + 1.5 - i * .22, .9, .05, .2, '#8a7446'); }   // a floor of bamboo on posts, and steps up to it
  else W.box(x, 0, z, w + .5, y0, d + .5, hill ? '#7d776a' : dk(wall, .12));
  (hill ? W : S).box(x, y0, z, w, h, d, wall); if (hill) for (const e of [.7, 1.5]) S.box(x, y0 + e, z, w + .06, .12, d + .06, tm);
  face(S, x, z + d / 2, 0).rect(0, y0, .85, 1.6, '#2e241c', .03).box(0, y0 + 1.6, 1.15, .1, .1, tm).rect(-w * .3, y0 + .9, .5, .5, '#2e241c', .03).rect(w * .3, y0 + .9, .5, .5, '#2e241c', .03);
  if (hill || stilt) gable(S, x, y0 + h, z, w, d, d * (hill ? .34 : .5), rc, { ov: .55, og: .45, wall: hill ? tm : wall, th: .1 }); else hip(S, x, y0 + h, z, w, d, d * .42, rc, .7, 'slope');
  k.block(x, z, w + .4, d + (stilt ? 1.2 : .4), 0, 3); g.keep(x, z, r + 1.9); return Q;
}
// a small steam locomotive of a narrow-gauge line, a coach, and a length of track along x. ry: PI / 2 faces +x
function loco(Q, k, x, y, z, ry, c = '#2f5d8a') {
  const { S, Au, Gl } = Q, fx = Math.sin(ry), fz = Math.cos(ry), A = (a, e, b = 0) => [x + fx * a + fz * b, y + e, z + fz * a - fx * b], bk = '#26282a', red = '#a3322a', bx = (a, e, w, h, d, cc) => { const p = A(a, e); S.box(p[0], p[1], p[2], w, h, d, cc, ry); };
  bx(0, .55, 1.5, .25, 4.8, bk); bx(2.45, .5, 1.8, .36, .14, red); bx(-2.45, .5, 1.8, .36, .14, red);
  for (const q of [-1, 1]) { for (const a of [-.95, .95]) S.rod(A(a, .45, q * .46), A(a, .45, q * .6), .45, bk, 12).rod(A(a, .45, q * .6), A(a, .45, q * .66), .13, red, 6); S.rod(A(-.95, .3, q * .68), A(.95, .3, q * .68), .04, '#9a9a96', 4).rod(A(1.45, .52, q * .8), A(2.1, .52, q * .8), .2, bk, 8); const p = A(-1.55, 1.75, q * .91); S.box(p[0], p[1], p[2], .04, .55, .8, GLASS, ry); }
  S.rod(A(-.8, 1.55), A(1.9, 1.55), .62, c, 12).rod(A(1.9, 1.55), A(2.35, 1.55), .66, bk, 12).rod(A(2.35, 1.55), A(2.41, 1.55), .12, '#9a9a96', 6);
  bx(.6, 1.5, 1.5, .85, 2.1, c); bx(-1.55, .8, 1.8, 1.75, 1.5, c); bx(-1.55, 2.55, 2, .1, 1.9, bk); bx(-2.4, .8, 1.7, 1, .4, c);
  S.lathe(...A(2.1, 2.17), [[.16, 0], [.13, .5], [.2, .62], [.2, .7]], bk, 8); Au.lathe(...A(.3, 2.35), [[.25, 0], [.25, .14], [.14, .32], [.001, .38]], '#c9a24a', 8); S.lathe(...A(1.2, 2.35), [[.1, 0], [.1, .2], [.001, .26]], bk, 6); Gl.lathe(...A(2.28, 2.22), BALL(.1, 4), '#ffe9b8', 6);
  const tn = Math.abs(fx) > .7; k.block(x, z, tn ? 5.2 : 2, tn ? 2 : 5.2, y, y + 2.7); return Q;
}
function coach(Q, k, x, y, z, ry, c1 = '#2f5d8a', c2 = '#e6dcc0') {
  const { S } = Q, fx = Math.sin(ry), fz = Math.cos(ry), A = (a, e, b = 0) => [x + fx * a + fz * b, y + e, z + fz * a - fx * b], bk = '#26282a', bx = (a, e, w, h, d, cc) => { const p = A(a, e); S.box(p[0], p[1], p[2], w, h, d, cc, ry); };
  bx(0, .52, 1.5, .2, 5.4, bk); bx(0, .72, 1.9, .85, 5.5, c1); bx(0, 1.57, 1.9, .9, 5.5, c2); const p = A(0, 2.47); S.frust(p[0], p[1], p[2], 2, 5.7, 1.2, 5.5, .26, '#b9b4a6', ry);
  for (const q of [-1, 1]) { for (const a of [-2.05, -1.4, 1.4, 2.05]) S.rod(A(a, .32, q * .46), A(a, .32, q * .58), .32, bk, 10); for (let i = 0; i < 6; i++) { const w = A(-2.1 + i * .84, 1.68, q * .955); S.box(w[0], w[1], w[2], .03, .58, .56, GLASS, ry); } }
  const tn = Math.abs(fx) > .7; k.block(x, z, tn ? 5.6 : 2, tn ? 2 : 5.6, y, y + 2.7); return Q;
}
function track(Q, x0, x1, z, y = 0, turn) {   // with turn the line runs along z from x0 to x1, at x = z
  const { S, Gd } = Q, L = x1 - x0, cx = (x0 + x1) / 2, bx = (u, e, v, w, h, d, c) => turn ? S.box(v, e, u, d, h, w, c) : S.box(u, e, v, w, h, d, c); turn ? Gd.frust(z, y, cx, 2.7, L, 1.9, L, .16, '#8f877a') : Gd.frust(cx, y, z, L, 2.7, L, 1.9, .16, '#8f877a');
  for (let x = x0 + .4; x < x1; x += .75) bx(x, y + .16, z, .22, .08, 1.5, '#4a3b2e'); for (const q of [-1, 1]) bx(cx, y + .24, z + q * .4, L, .1, .07, '#6f6a66'); return Q;
}

// ---- a public building: a hall the visitor can enter between two closed wings, on a plinth ----
// the measures from the fame of the sight (g.size): n bays to a wing and fl storeys unless given
const plan = (g, o = {}) => { const s = o.s ?? g.size, n = o.n ?? 2 + Math.round(s * 3), fl = o.fl ?? (s > .45 ? 2 : 1), bw = o.bw || 3.3, hG = o.hG || 4.6, hU = o.hU || 3.9, wh = fl === 2 ? hG + hU : hG + .35, ww = n * bw + .7, cw = o.cw ?? 9.4 + s * 4.6, wd = o.wd ?? 9 + s * 2.5; return { ph: .9 + s * .5, ...o, s, n, fl, bw, hG, hU, wh, ww, cw, wd, W: cw + 2 * ww }; };
// walls, plinth, floors and colliders. o: z (the front line of the wings), cw, hd, hh (the hall: width, depth, height of its walls), hi (its
// ceiling), ww, wd, wh (a wing), ph (plinth), fw (how far the hall stands forward), vd (depth of a verandah along the wings), dw, dh, kind
// (the doorway), back (a second doorway behind), wall, base, inC. Returns the measures and the faces to draw on.
function massing(Q, k, g, o) {
  const { S } = Q, B = o.smooth ? Q.S : Q.W, { z, cw, hd, hh, ww, wd, wh, ph, wall, base } = o, fw = o.fw ?? .6, vd = o.vd || 0, t = .45, dw = o.dw || 2.4, dh = o.dh || 3.4, inC = o.inC || CREAM, sk = '#5a4630', cn = dk(inC, .14);
  const xw = cw / 2 + ww / 2, bd = wd - vd, zw = z - vd - bd / 2, z0 = z + fw, z1 = z0 - hd, zh = (z0 + z1) / 2, hi = o.hi ?? hh - .3, a = cw / 2 - t, pier = (cw - dw) / 2, zi0 = z0 - t, zi1 = z1 + t, sw = a - dw / 2;
  if (ww > 0) { Q.W.box(0, 0, z - wd / 2, cw + 2 * ww + .5, ph, wd + .5, base); k.block(0, z - wd / 2, cw + 2 * ww + .5, wd + .5, 0, ph); }
  Q.W.box(0, 0, zh, cw + .5, ph, hd + .5, base); k.block(0, zh, cw + .5, hd + .5, 0, ph); k.floor(0, zh, cw + .5, hd + .5, ph);
  if (ww > 0) for (const q of [-1, 1]) { B.box(q * xw, ph, zw, ww, wh, bd, wall); k.block(q * xw, zw, ww, bd, ph, ph + wh + 3); if (vd) k.floor(q * xw, z - vd / 2 + .1, ww, vd + .2, ph); }
  // the hall: four walls with a real doorway, lined inside, with a skirting, a floor and a ceiling
  const end = (zz, zi, F, open) => {
    if (open) { wallWith(B, 0, ph, zz, 0, cw, hh, t, [{ u: 0, w: dw, h: dh, kind: o.kind || 'f' }], wall); for (const q of [-1, 1]) { k.block(q * (dw / 2 + pier / 2), zz, pier, t, ph, ph + hh); F.rect(q * (dw / 2 + sw / 2), ph, sw, hi, inC, .012).box(q * (dw / 2 + sw / 2), ph + .04, sw, .18, .05, sk, .012); } F.rect(0, ph + dh, dw, hi - dh, inC, .012); }
    else { B.box(0, ph, zz, cw, hh, t, wall); k.block(0, zz, cw, t, ph, ph + hh); F.rect(0, ph, 2 * a, hi, inC, .012).box(0, ph + .04, 2 * a, .18, .05, sk, .012); }
    F.box(0, ph + hi - .14, 2 * a, .14, .1, cn, .012);
  };
  end(z0 - t / 2, zi0, face(S, 0, zi0, PI), true); end(z1 + t / 2, zi1, face(S, 0, zi1, 0), o.back);
  for (const q of [-1, 1]) { B.box(q * (cw / 2 - t / 2), ph, zh, t, hh, hd - 2 * t, wall); k.block(q * (cw / 2 - t / 2), zh, t, hd, ph, ph + hh); face(S, -q * a, zh, q * PI / 2).rect(0, ph, hd - 2 * t, hi, inC, .012).box(0, ph + .04, hd - 2 * t, .18, .05, sk, .012).box(0, ph + hi - .14, hd - 2 * t, .14, .1, cn, .012); }
  S.box(0, ph, zh, 2 * a, .04, hd - 2 * t, o.floor || '#8e7c68').poly([[-a, ph + hi, zi1], [a, ph + hi, zi1], [a, ph + hi, zi0], [-a, ph + hi, zi0]], o.ceil || '#e4dccb');
  return { ...o, B, t, fw, vd, xw, zw, bd, z0, z1, zh, zi0, zi1, hi, a, dw, dh, wf: q => face(S, q * xw, z - vd, 0), ws: q => face(S, q * (cw / 2 + ww), zw, q * PI / 2), wb: q => face(S, q * xw, z - wd, PI), hf: face(S, 0, z0, 0), hb: face(S, 0, z1, PI), hs: q => face(S, q * cw / 2, zh, q * PI / 2) };
}
// windows high in the side walls of the hall where it stands above the wings, and two in its back wall: dark outside, bright inside
function hallLights(Q, M, kind, fr, cy = 1.15) {
  const { Gl } = Q, { ph, wh, hd, cw } = M, y = ph + wh + cy, h = Math.min(1, M.hi - wh - cy - .1);
  if (h > .45) for (const q of [-1, 1]) for (let i = -1; i <= 1; i++) { win(M.hs(q), i * hd * .28, y, 1.7, h, { fr }); face(Gl, q * M.a, M.zh, -q * PI / 2).rect(i * hd * .28, y, 1.7, h, '#fff4d6', .03); }
  if (!M.back) for (const q of [-1, 1]) { win(M.hb, q * cw * .25, ph + 1.6, 1.3, Math.min(3, M.hi - 2.2), { kind, fr }); face(Gl, q * cw * .25, M.zi1, 0).arch(0, ph + 1.6, 1.3, Math.min(3, M.hi - 2.2), kind, '#fff4d6', .03); }
  k_light(Q, M);
}
const k_light = (Q, M) => Q.k.light(0, M.ph + Math.min(M.hi - .8, 4.6), M.zh, '#ffd9a8', 44 + (M.cw - 9) * 4, Math.max(M.cw, M.hd) + 12);
// the stop inside a hall: in a deep hall it stands inside the doorway and looks down the room; in a shallow one it stands in a front
// corner and looks across to the far back corner, so that the room is seen and not only the wall in front
const inHall = (M, sd) => M.hd < 8.2 ? [sd * (M.a - 1.7), M.zi0 - 1, -sd * (M.a - 1), M.ph + 1.3, M.zi1 + .3] : [0, M.zi0 - 1.3, 0, M.ph + 1.5, M.z1];
// a platform before the hall with steps down to the ground; returns the z of the foot of the steps
function porch(Q, k, g, M, pd, sw, base) { const { z0, cw, ph } = M, run = ph * 1.55, zp = z0 + pd / 2; Q.W.box(0, 0, zp, cw + .6, ph, pd, base); k.block(0, zp, cw + .6, pd, 0, ph); k.floor(0, zp, cw + .6, pd + .1, ph); g.steps(0, z0 + pd + run, sw, 0, ph, 'S', base); return z0 + pd + run; }
// one wing's roof: it runs into the hall at xi and ends at xo in a hip or in a gable wall
function wingRoof(B, q, xi, xo, zc, d, y, rise, c, ov, hipped, wall) {
  const sl = rise / (d / 2), ye = y - ov * sl, yt = y + rise, zf = zc + d / 2 + ov, zb = zc - d / 2 - ov, xe = xo + ov, xr = hipped ? Math.max(xi + .3, xo - d / 2) : xe, m = L => { const P2 = L.map(p => [q * p[0], p[1], p[2]]); return q < 0 ? P2.reverse() : P2; }, dn = L => L.map(p => [p[0], p[1] - .08, p[2]]).reverse();
  const F = [[[xi, ye, zf], [xe, ye, zf], [xr, yt, zc], [xi, yt, zc]], [[xe, ye, zb], [xi, ye, zb], [xi, yt, zc], [xr, yt, zc]]]; if (hipped) F.push([[xe, ye, zf], [xe, ye, zb], [xr, yt, zc]]);
  for (const f of F) { B.poly(m(f), c); B.poly(m(dn(f)), dk(c, .45)); }
  if (!hipped && wall) B.poly(m([[xo, y, zc + d / 2], [xo, y, zc - d / 2], [xo, yt - .05, zc]]), wall);
  return B;
}

// colours of a plastered colonial building, by region; and the colours of each manner of building
const WASH = { bengal: ['#efe3c4', '#e8c98c', '#c8674c', '#f1ede2'], nagara: ['#efe3c4', '#e3cc9c', '#f1ede2', '#dcc096'], dravida: ['#c96a50', '#efe3c4', '#e8c98c'], deccan: ['#efe3c4', '#e6cf9f', '#dcd6c6'], kalinga: ['#efe3c4', '#e0c79a'], maru: ['#ecd9a8', '#e7c9a0'] };
function colours(g, look) {
  const st = g.style, K = st.key, pk = L => g.pick(L);
  if (look === 'classical') { const wall = pk(WASH[K] || [st.plaster]), pale = lum(wall) > .86; return { wall, trim: pale ? '#d8cbb0' : '#f4f0e6', base: mix(st.stone, '#857c6e', .4), shut: K === 'bengal' ? '#3f6b4a' : pk(['#3f6b4a', '#6b4a30', '#4a6076']), roof: '#8f6a55', dome: '#e9e4d6' }; }
  if (look === 'saracenic') { const [wall, trim, dome] = pk(K === 'maru' ? [['#d9b77a', '#ecd9ae', '#e3c88f'], ['#c9906a', '#ecd9b0', '#ecd9b0']] : K === 'dravida' ? [['#b5553f', '#efe3c4', '#efe6d2'], ['#c0694c', '#f1ead8', '#8e8a84']] : K === 'deccan' ? [['#8d8478', '#d9c9a3', '#dcd6c6'], ['#e6d6b0', '#f4eede', '#efe9da']] : [['#b0553c', '#ecdcc0', '#efe9da'], ['#d8c49a', '#f1e8d2', '#efe9da']]); return { wall, trim, dome, base: dk(wall, .22), shut: '#5a4630', roof: dk(wall, .1) }; }
  if (look === 'modern') {   // off-white, or with the seed a wall of the region: buff in the desert, exposed brick in Bengal, laterite red on the west coast
    const reg = K === 'maru' ? ['#dcc79d', '#e3d0a8'] : K === 'bengal' ? ['#b0684c', '#bb7355'] : (K === 'deccan' || K === 'kerala') && g.set.biome === 'coast' ? ['#a9583f', '#b46248'] : K === 'kalinga' ? ['#d9b98c', '#b9694c'] : K === 'dravida' ? ['#efe0b8', '#e6cf9f'] : K === 'nagara' ? ['#e6d5ae', '#d9c49a'] : K === 'deccan' ? ['#cfc8b8', '#e6cf9f'] : null;
    const white = pk(['#ece8de', '#e3ddd0', '#d9d4c8']), wall = reg && g.chance(.6) ? pk(reg) : white, dark = lum(wall) < .6;
    return { wall, trim: '#f4f1ea', base: '#8b8982', accent: pk(dark ? ['#e6dcc0', '#c9a36a', '#5f7f8f'] : ['#b5623f', '#c9a36a', '#5f7f8f', '#8a9a5b', mix(st.accent, '#8a7f70', .4)]), shut: '#4a4f52', roof: '#b9b4a8', dome: '#f1efe9' };
  }
  if (look === 'tibetan') return { wall: '#efe9dc', trim: '#6e2a25', base: '#b8b0a0', shut: '#1d1b1a', roof: '#6e2a25', timber: '#8a2f24', dome: '#efe9dc' };
  if (K === 'kerala' && !hilly(g.set)) return { wall: pk(['#f1ebdc', '#efe3c4']), trim: '#5a3d28', base: '#9a5a3c', shut: '#5a3d28', roof: pk(['#a5512f', '#9c4a30']), timber: '#5a3d28', sl: .78, seat: 1, dome: '#e9e4d6' };
  if (K === 'assam') return { wall: '#efe9dc', trim: '#3d3229', base: '#8b8982', shut: '#3d3229', roof: pk(['#8d3b2d', '#7d8488', '#5e7a5a']), timber: '#3d3229', sl: .5, frame: 1, gab: 1, dome: '#e9e4d6' };
  if (K === 'himalaya' || K === 'tibetan' || hilly(g.set)) return { wall: pk(['#b9ac98', '#cfc4ae', '#e6dcc6']), trim: '#f1ece0', base: '#8d8478', shut: pk(['#3f5e4a', '#7a3b2e', '#4a5a6e']), roof: pk(['#8a3a2e', '#5d6468', '#3f6b4f']), timber: '#5a4630', sl: .62, chim: 1, gab: 1, rough: 1, dome: '#e9e4d6' };
  return { wall: pk(WASH[K] || [st.plaster]), trim: '#f4f0e6', base: mix(st.stone, '#857c6e', .4), shut: pk(['#3f6b4a', '#6b4a30']), roof: pk(['#a5512f', '#8f5a45']), timber: '#6b4a30', sl: .5, dome: '#e9e4d6' };
}

// a colonial block in the classical manner: a columned portico with a pediment before the hall, wings with tall shuttered windows.
// P.flat: a flat porch with a balustrade in place of the pediment
function classical(Q, k, g, P) {
  const { S, W } = Q, { n, fl, s, bw, ww, wd, cw, ph, hG, wh, z } = P, { wall, trim, base, shut, roof } = P.col, pj = P.pj ?? 3 + s * .9, hh = wh + 2.3, hd = wd + 1.2;
  const M = massing(Q, k, g, { ...P, hd, hh, fw: .6, dw: 2.4, dh: 3.5, kind: 'f', wall, base, smooth: true }), z0 = M.z0, zc = z0 + pj, nc = cw > 11.6 ? 6 : 4, ch = wh - .3, ye = ph + ch, pd = pj + .9, run = ph * 1.55;
  // the portico: a platform with steps between two cheek blocks, columns, an entablature and a pediment
  W.box(0, 0, z0 + pd / 2, cw + .6, ph, pd, base); k.block(0, z0 + pd / 2, cw + .6, pd, 0, ph); k.floor(0, z0 + pd / 2, cw + .6, pd + .1, ph); g.steps(0, z0 + pd + run, cw - 2.2, 0, ph, 'S', base);
  for (const q of [-1, 1]) { const x = q * (cw / 2 - .4), zz = z0 + pd + run / 2; W.box(x, 0, zz, 1.4, ph, run, base); S.box(x, ph, zz, 1.5, .1, run + .1, lt(base, .12)); k.block(x, zz, 1.4, run, 0, ph + .1); Q.urn(x, ph + .1, zz + run / 2 - .7, .6, trim); }
  for (let i = 0; i < nc; i++) Q.column(-(cw / 2 - .75) + i * (cw - 1.5) / (nc - 1), ph, zc, ch, .33 + s * .07, trim);
  const eb = z0 - .05, ef = zc + .55, pr = (cw + 1) * .15, yb = ye + 1.12, Fp = face(S, 0, ef + .35, 0);
  S.box(0, ye, (eb + ef) / 2, cw + .3, .92, ef - eb, trim).box(0, ye + .92, (eb + ef) / 2 + .1, cw + 1, .2, ef - eb + .5, lt(trim, .05));
  if (P.flat) { S.box(0, yb, ef + .1, cw + .4, .16, .3, trim).box(0, yb + .16, ef + .1, cw + .2, .5, .14, wall).box(0, yb + .66, ef + .1, cw + .4, .1, .3, trim); for (const q of [-1, 1]) S.box(q * (cw / 2 + .05), yb, (eb + ef) / 2 + .1, .3, .76, ef - eb, trim); }
  else { S.prism(0, yb, (ef + .35 + z0) / 2, cw + 1, ef + .35 - z0, pr, Q.roof(roof), true, trim).poly([Fp.at(-(cw + 1) * .39, yb + .14, .04), Fp.at((cw + 1) * .39, yb + .14, .04), Fp.at(0, yb + pr * .86, .04)], wall); Fp.disc(0, yb + pr * .36, pr * .2, trim, .07); }
  // the doorway and the windows of the hall
  const Fh = M.hf; for (const q of [-1, 1]) Fh.box(q * 1.36, ph, .32, 3.66, .1, trim); Fh.box(0, ph + 3.5, 3.4, .3, .18, trim);
  if (cw > 10.4) for (const q of [-1, 1]) win(Fh, q * (cw / 4 + .75), ph + 1, 1.1, 2.5, { kind: 'r', fr: trim, bars: 1 });
  if (fl === 2) for (let i = -1; i <= 1; i++) win(Fh, i * cw * .27, ph + hG + .8, 1.2, 2.1, { fr: trim, sh: shut, bars: 1 });
  S.box(0, ph + hh - .3, M.zh, cw + .7, .3, hd + .7, lt(trim, .05)).box(0, ph + hh, M.zh, cw - .3, .4, hd - .3, wall);
  for (const q of [-1, 1]) {
    const F = M.wf(q), x = q * (M.xw + .2), top = ph + wh, Fs = M.ws(q), Fb = M.wb(q), ns = Math.max(2, Math.round(wd / 3.6));
    for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * bw; win(F, u, ph + 1.05, 1.25, 2.6, { kind: 'r', fr: trim, sh: shut, bars: 1 }); if (fl === 2) win(F, u, ph + hG + .8, 1.2, 2.1, { fr: trim, sh: shut, bars: 1, hood: 1 }); for (let j = -2; j <= 2; j++) F.rect(u + j * .44, top + .3, .2, .4, dk(wall, .45), .05); win(Fb, u, ph + 1.2, 1.2, 2.2, { fr: trim }); if (fl === 2) win(Fb, u, ph + hG + .8, 1.2, 2, { fr: trim }); }
    for (let i = 0; i <= n; i++) { const u = (i - n / 2) * bw; F.box(u, ph, .5, wh - .75, .13, trim).box(u, ph, .68, .3, .2, trim).box(u, top - 1, .68, .22, .2, trim); Q.urn(F.at(u, 0)[0], top + .95, z - .3, .5, trim); }
    for (let i = 0; i < ns; i++) { const u = (i + .5 - ns / 2) * wd / ns; win(Fs, u, ph + 1.05, 1.2, 2.5, { kind: 'r', fr: trim, sh: shut }); if (fl === 2) win(Fs, u, ph + hG + .8, 1.15, 2.1, { fr: trim, sh: shut }); }
    // the floor band, the frieze, the cornice and the parapet run round the whole wing
    if (fl === 2) S.box(x, ph + hG - .12, M.zw, ww + .7, .26, wd + .3, trim);
    S.box(x, top - .75, M.zw, ww + .56, .5, wd + .16, trim).box(x, top - .25, M.zw, ww + 1.1, .25, wd + .7, lt(trim, .05)).box(q * M.xw, top, M.zw, ww, .85, wd, wall).box(q * M.xw, top + .85, M.zw, ww + .16, .1, wd + .16, trim);
  }
  hallLights(Q, M, 'r', trim);
  return { ...M, foot: z0 + pd + run, fz: z, roofY: ph + hh + .4, top: ph + hh + .4 + (P.flat ? 0 : 1), lookY: ph + wh * .55 };
}
// the Indo-Saracenic manner: a tall portal with turrets before a domed hall, arcaded verandahs on a terrace, deep eaves and roof pavilions
function saracenic(Q, k, g, P) {
  const { S, W, Au } = Q, { n, fl, s, bw, ww, wd, cw, ph, hG, hU, wh, z } = P, { wall, trim, base, dome } = P.col, ak = g.style.key === 'maru' ? 'c' : 'p', vd = 2.3, hh = wh + 2.5, hd = wd + 1.2, pd = 3.4, run = ph * 1.55, Wt = P.W, top = ph + wh, fh = 4.1;
  const M = massing(Q, k, g, { ...P, hd, hh, vd, fw: 1.2, dw: 2.8, dh: fh, kind: ak, wall, base }), z0 = M.z0, Fh = M.hf, B = M.B;
  W.box(0, 0, z + pd / 2, Wt + .5, ph, pd, base); S.box(0, ph - .3, z + pd / 2, Wt + .64, .16, pd + .14, lt(base, .1)); k.block(0, z + pd / 2, Wt + .5, pd, 0, ph); k.floor(0, z + pd / 2, Wt + .5, pd + .1, ph); g.steps(0, z + pd + run, Math.min(cw - 2, 8), 0, ph, 'S', base);
  // the portal: a frame round the doorway, small windows over it, a parapet of merlons between two turrets, and the dome on its drum
  for (const q of [-1, 1]) { Fh.box(q * 1.95, ph, .5, fh + 1.3, .14, trim).disc(q * 1.02, ph + fh - .2, .2, trim, .05); const p = Fh.at(q * (cw / 2 + .05), 0, .05); S.post(p[0], 0, p[2], .5, ph + hh + 1.5, trim, .42, 8, PI / 8); Q.cupola(p[0], ph + hh + 1.5, p[2], .55, trim, dome); k.block(p[0], p[2], .9, .9, 0, ph + hh); }
  Fh.box(0, ph + fh + .8, 4.4, .5, .14, trim);
  if (fl === 2) win(Fh, 0, ph + hG + 1.5, 2.6, hU, { kind: ak, fr: trim, bars: 1 }); else for (let i = -1; i <= 1; i++) win(Fh, i * 1.5, ph + fh + 1.7, .8, Math.min(1.5, hh - fh - 2.3), { kind: ak, fr: trim });
  S.box(0, ph + hh - .25, M.zh, cw + .5, .25, hd + .5, trim).box(0, ph + hh, M.zh, cw + .1, .7, hd + .1, wall);
  for (let i = 0, m = Math.round(cw / 1.1); i < m; i++) Fh.box((i + .5 - m / 2) * cw / m, ph + hh + .7, .5, .42, .22, trim, -.11);
  const rd = Math.min(cw, hd) * .31, yd = ph + hh + .7;
  S.lathe(0, yd, M.zh, [[rd * 1.08, 0], [rd * 1.08, .3], [rd, .36], [rd, 1.5], [rd * 1.07, 1.62]], trim, 16, true).lathe(0, yd + 1.62, M.zh, DOME(rd, 1.05, .1, 8), dome, 20); Au.lathe(0, yd + 1.62 + rd * 1.19, M.zh, [[.1 * rd, 0], [.16 * rd, .12 * rd], [.05 * rd, .28 * rd], [.11 * rd, .4 * rd], [.001, .7 * rd]], '#d8b45a', 8);
  for (const q of [-1, 1]) {
    const x = q * M.xw, Fi = M.wf(q), F0 = face(S, x, z, 0), Fs = M.ws(q), Fb = M.wb(q), ns = Math.max(2, Math.round(M.bd / 3.4)), xo = q * (cw / 2 + ww - .25);
    for (let f = 0; f < fl; f++) { const y = ph + f * hG, th = f ? hU : fl === 2 ? hG : wh, U = arcade(B, x, y, z - .25, 0, ww, th, .5, n, { ow: bw - 1.15, oh: th - .95, kind: ak, pitch: bw, c: wall });
      for (const u of U) { win(Fi, u, y + (f ? .25 : 0), 1.3, 2.7, { kind: ak, gl: '#4a3626', fr: trim, sill: false }); F0.disc(u - bw / 2, y + th - .5, .16, trim, .03); } F0.disc(U[n - 1] + bw / 2, y + th - .5, .16, trim, .03);
      if (f) S.box(x, y - .22, z - vd / 2, ww, .22, vd, trim); }
    for (let i = 0; i <= n; i++) k.block(x + (i === 0 ? -ww / 2 + .46 : i === n ? ww / 2 - .46 : (i - n / 2) * bw), z - .25, i % n ? 1.15 : .93, .5, ph, top);
    B.box(xo, ph, z - vd / 2 - .25, .5, wh, vd - .5, wall); k.block(xo, z - vd / 2, .5, vd, ph, top); S.box(x, top - .22, z - vd / 2, ww, .22, vd, trim);
    // the eaves on brackets, the parapet with its merlons and a roof pavilion at the corner
    S.slab([[x - ww / 2 - .3, top - .55, z + 1], [x + ww / 2 + .3, top - .55, z + 1], [x + ww / 2 + .3, top - .12, z + .1], [x - ww / 2 - .3, top - .12, z + .1]], .07, trim, dk(trim, .2)); for (let i = 0; i <= n; i++) F0.box((i - n / 2) * bw, top - .78, .16, .5, .5, trim);
    S.box(x, top, z - wd / 2, ww + .24, .75, wd + .24, wall); for (let i = 0, m = Math.round(ww / 1.1); i < m; i++) F0.box((i + .5 - m / 2) * ww / m, top + .75, .5, .4, .22, trim, .01);
    Q.chhatri(q * (cw / 2 + ww - 1), top + .75, z - 1, .95, trim, dome); if (s > .5) Q.chhatri(q * (cw / 2 + ww - 1), top + .75, z - wd + 1, .95, trim, dome);
    for (let i = 0; i < ns; i++) { const u = (i + .5 - ns / 2) * M.bd / ns; win(Fs, u, ph + 1.1, 1.15, 2.5, { kind: ak, fr: trim }); if (fl === 2) win(Fs, u, ph + hG + .9, 1.15, 2.2, { kind: ak, fr: trim }); }
    for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * bw; win(Fb, u, ph + 1.2, 1.2, 2.3, { kind: ak, fr: trim }); if (fl === 2) win(Fb, u, ph + hG + .9, 1.2, 2.1, { kind: ak, fr: trim }); }
  }
  hallLights(Q, M, ak, trim);
  return { ...M, foot: z + pd + run, fz: z + pd, roofY: ph + hh + .7, top: yd + 1.62 + rd * 1.9, lookY: ph + wh * .6, domed: 1 };
}
// a plain building of the later twentieth century: flat roofs, bands of windows between fins, a thin canopy over the entrance
function modern(Q, k, g, P) {
  const { S } = Q, { n, fl, bw, ww, wd, cw, ph, hG, wh, z } = P, { wall, trim, base, accent, shut } = P.col, hh = wh + 1.7, hd = wd + 1, pd = 4.4, top = ph + wh, dw = 3.4;
  const M = massing(Q, k, g, { ...P, hd, hh, fw: 1.4, dw, dh: 3.1, kind: 'f', wall, base, smooth: true }), z0 = M.z0, Fh = M.hf, zp = z0 + pd / 2, cy = ph + 3.5, foot = porch(Q, k, g, M, pd, cw - 2.4, base), gw = cw / 2 - dw / 2 - 1.1, uc = dw / 2 + .45 + gw / 2, ah = hh - 3.5 - .95;
  S.box(0, cy, zp + .2, cw + 1.2, .2, pd + .8, trim).box(0, cy + .2, zp + .2, cw + 1.3, .12, pd + .9, dk(trim, .25));
  for (const q of [-1, 1]) { for (const e of [.4, pd - .5]) { S.post(q * (cw / 2 - .7), ph, z0 + e, .09, 3.5, shut, .09, 8); k.block(q * (cw / 2 - .7), z0 + e, .25, .25, ph, cy); } Fh.rect(q * uc, ph + .2, gw, 2.9, GLASS, .04).rect(q * uc, ph + 2.3, gw, .06, trim, .06); for (const j of [-1, 1]) Fh.rect(q * uc + j * gw / 6, ph + .2, .06, 2.9, trim, .06); }
  // over the porch, by the seed: a band of upright fins, a screen of pierced blocks, or a plain band under a glazed roof light
  const v = g.ri(0, 2), gw2 = cw - .9; Fh.rect(0, cy + .5, gw2, ah, v === 1 ? dk(accent, .5) : accent, .03);
  if (v === 0) for (let i = 0, m = Math.round(gw2 / .9); i <= m; i++) Fh.box(-gw2 / 2 + i * gw2 / m, cy + .5, .1, ah, .16, lt(accent, .14));
  else if (v === 1) { const mx = Math.round(gw2 / .55), my = Math.max(3, Math.round(ah / .55)); for (let i = 0; i <= mx; i++) Fh.box(-gw2 / 2 + i * gw2 / mx, cy + .5, .14, ah, .12, lt(accent, .1)); for (let j = 0; j <= my; j++) Fh.box(0, cy + .5 + j * (ah - .14) / my, gw2, .14, .12, lt(accent, .1)); }
  else { const lw2 = cw * .5, ld2 = hd * .5, yl = ph + hh + .3; S.box(0, yl, M.zh, lw2, 1.05, ld2, GLASS).box(0, yl + 1.05, M.zh, lw2 + .6, .16, ld2 + .6, trim); for (const q of [-1, 1]) for (const e of [-1, 1]) S.box(q * lw2 / 2, yl, M.zh + e * ld2 / 2, .14, 1.05, .14, trim); for (const q of [-1, 0, 1]) Fh.box(q * gw2 * .33, cy + .5, .1, ah, .1, lt(accent, .14)); }
  S.box(0, ph + hh, M.zh, cw + 1, .3, hd + 1, trim);
  for (const q of [-1, 1]) {
    const x = q * M.xw, F = M.wf(q);
    for (let f = 0; f < fl; f++) { const y = ph + f * hG + 1.15; for (const [G, w2] of [[F, ww - 1.3], [M.wb(q), ww - 1.3], [M.ws(q), wd - 1.6]]) { G.rect(0, y, w2, 1.75, GLASS, .04).box(0, y - .14, w2 + .3, .14, .22, trim).box(0, y + 1.75, w2 + .3, .14, .3, trim); for (let i = 1, m = Math.round(w2 / 1.1); i < m; i++) G.rect(-w2 / 2 + i * w2 / m, y, .06, 1.75, trim, .06); } }
    for (let i = 0; i <= n; i++) F.box((i - n / 2) * bw, ph, .24, wh, .55, trim);
    S.box(x, top, M.zw, ww + 1, .3, wd + 1, trim).box(x, top + .3, M.zw - 1, Math.min(4, ww * .4), 1.2, 2.6, dk(wall, .08));
  }
  hallLights(Q, M, 'f', trim, .45);
  return { ...M, foot, fz: z, roofY: ph + hh + .3, top: ph + hh + .3, lookY: ph + wh * .55 };
}
// pitched roofs with deep eaves and a verandah on posts along the whole front: tiled in the wet south-west, of metal sheets or slate in the hills
function pitched(Q, k, g, P) {
  const { S, W } = Q, { n, fl, bw, ww, wd, cw, ph, hG, wh, z } = P, C = P.col, { wall, trim, base, shut, timber } = C, sl = C.sl, rc = Q.roof(C.roof), vd = P.vd || 2.6, bd = wd - vd, rise = bd / 2 * sl, hh = wh + rise + .35, run = ph * 1.55, Wt = P.W, top = ph + wh, rh = cw / 2 * Math.min(sl, .62);
  const M = massing(Q, k, g, { ...P, hd: bd, hh, hi: Math.min(hh - .3, wh + .6), vd, fw: -vd, dw: 2.2, dh: 3, kind: 'f', wall, base, smooth: !C.rough }), Fh = M.hf;
  k.floor(0, z - vd / 2 + .1, cw + .2, vd + .4, ph); g.steps(0, z + .25 + run, 3.2, 0, ph, 'S', base);
  for (const q of [-1, 1]) wingRoof(S, q, cw / 2 - .05, cw / 2 + ww, M.zw, bd, top, rise, rc, .7, !C.gab, wall);
  gable(S, 0, ph + hh, M.zh, cw, bd, rh, rc, { turn: true, ov: .7, og: .8, wall, ridge: dk(rc, .15) }); Fh.disc(0, ph + hh + rh * .4, Math.min(.7, rh * .24), shut, .04).box(0, ph + hh - .1, cw + .2, .16, .1, timber);
  // the verandah: a lean-to roof on posts with a rail between them, open at the steps
  const yv = ph + (fl === 2 ? hG : wh) - .3, dv = (vd + .55) * .36, xe = Wt / 2 + .5, yp = yv - (vd - .15) * .36 - .1, zp = z - .15, m = Math.max(2, Math.round(Wt / 3.3)), X = Array.from({ length: m + 1 }, (_, i) => -Wt / 2 + .2 + i * (Wt - .4) / m).filter(x => Math.abs(x) > 1.7);
  S.slab([[-xe, yv - dv, z + .55], [xe, yv - dv, z + .55], [xe, yv, z - vd], [-xe, yv, z - vd]], .1, rc, dk(timber, .1)).box(0, yp - .18, zp, Wt + .3, .18, .16, timber);
  for (let i = 0; i < X.length; i++) {
    const x = X[i], x2 = X[i + 1]; S.box(x, ph, zp, .17, yp - ph - .18, .17, timber); k.block(x, zp, .25, .25, ph, yp); if (x2 === undefined || (x < 0 && x2 > 0)) continue; const mx = (x + x2) / 2, L = x2 - x;
    if (C.seat) { W.box(mx, ph, zp, L, .5, .3, wall); S.box(mx, ph + .5, zp, L, .07, .44, timber); } else { S.box(mx, ph + .92, zp, L, .07, .09, timber).box(mx, ph + .12, zp, L, .06, .07, timber).rod([x, ph + .15, zp], [x2, ph + .92, zp], .028, timber, 4).rod([x, ph + .92, zp], [x2, ph + .15, zp], .028, timber, 4); }
    k.block(mx, zp, L, .25, ph, ph + 1);
  }
  for (const q of [-1, 1]) {
    const F = M.wf(q), Fs = M.ws(q), Fb = M.wb(q), ns = Math.max(1, Math.round(bd / 3.4)), xo = q * (Wt / 2 - .1);
    S.box(xo, ph + .92, z - vd / 2, .07, .07, vd, timber).box(xo, ph + .12, z - vd / 2, .06, .06, vd, timber); k.block(xo, z - vd / 2, .25, vd, ph, ph + 1);
    for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * bw; win(F, u, ph + .95, 1.2, 2.1, { fr: trim, sh: shut, bars: 1 }); win(Fb, u, ph + 1, 1.2, 2, { fr: trim, sh: shut }); if (fl === 2) { win(F, u, ph + hG + .9, 1.2, 1.9, { fr: trim, sh: shut, bars: 1 }); win(Fb, u, ph + hG + .9, 1.2, 1.9, { fr: trim, sh: shut }); } }
    for (let i = 0; i < ns; i++) { const u = (i + .5 - ns / 2) * bd / ns; win(Fs, u, ph + 1, 1.15, 2, { fr: trim, sh: shut }); if (fl === 2) win(Fs, u, ph + hG + .9, 1.15, 1.9, { fr: trim, sh: shut }); }
    if (C.frame) for (const [G, w2] of [[F, ww], [Fb, ww], [Fs, bd]]) { G.box(0, ph + .7, w2, .12, .05, timber).box(0, top - .16, w2, .14, .05, timber); for (let i = 0, mm = Math.round(w2 / 1.65); i <= mm; i++) G.box(-w2 / 2 + .07 + i * (w2 - .14) / mm, ph, .13, wh, .05, timber); }
    if (C.chim) { const x = q * (cw / 2 + ww * .55); S.box(x, top + rise - 1.3, M.zw, .9, 2.3, .9, base).box(x, top + rise + 1, M.zw, 1.1, .15, 1.1, lt(base, .1)); }
  }
  for (const q of [-1, 1]) Fh.box(q * 1.25, ph, .28, 3.14, .08, trim); Fh.box(0, ph + 3, 2.8, .26, .12, trim); if (cw > 7.6) for (const q of [-1, 1]) win(Fh, q * (cw / 4 + .6), ph + .95, 1.2, 2.1, { fr: trim, sh: shut, bars: 1 });
  if (ph + hh - yv > 2.4) win(Fh, 0, yv + .75, 1.5, Math.min(1.7, ph + hh - yv - 1.2), { kind: 'r', fr: trim, bars: 1 });
  hallLights(Q, M, 'f', trim);
  return { ...M, foot: z + .25 + run, fz: z + .55, roofY: ph + hh + rh, top: ph + hh + rh, lookY: ph + wh * .6, ridged: 1 };
}
// the manner of the high valleys along the Tibetan border: thick white walls, a dark band under a flat roof, black frames that widen
// downwards round the windows, a porch on painted posts. Nothing here belongs to any faith.
function tibetan(Q, k, g, P) {
  const { S } = Q, { n, fl, bw, ww, wd, cw, ph, hG, wh, z } = P, { wall, trim, base, shut, timber } = P.col, hh = wh + 1.9, hd = wd + .8, pd = 3.2, top = ph + wh, ye = '#d9a441', bl = '#2a2522', wt = '#efe9dc';
  const M = massing(Q, k, g, { ...P, hd, hh, fw: .9, dw: 2.4, dh: 3.1, kind: 'f', wall, base, smooth: true }), z0 = M.z0, Fh = M.hf, zp = z0 + pd / 2, py = ph + 3.6, foot = porch(Q, k, g, M, pd, cw - 3, base);
  const tw = (F, u, v, w, h) => { F.B.poly([F.at(u - w / 2 - .32, v - .12, .04), F.at(u + w / 2 + .32, v - .12, .04), F.at(u + w / 2 + .14, v + h + .1, .04), F.at(u - w / 2 - .14, v + h + .1, .04)], shut); F.rect(u, v, w, h, '#3d4a52', .06).rect(u, v, .07, h, timber, .07).rect(u, v + h * .55, w, .07, timber, .07).box(u, v + h + .1, w + .7, .2, .3, timber).box(u, v + h + .3, w + .9, .1, .38, ye); };
  const band = (x, zz, w, d, y, F) => { S.box(x, y - .8, zz, w + .12, .62, d + .12, trim).box(x, y - .18, zz, w + .5, .18, d + .5, bl).box(x, y, zz, w, .5, d, wall).box(x, y + .5, zz, w + .2, .12, d + .2, trim).box(x, y + .62, zz, w - .5, .02, d - .5, Q.roof('#b9ad98')); for (let i = 0, m = Math.round(w / .7); i < m; i++) F.disc((i + .5 - m / 2) * w / m, y - .49, .1, wt, .08, 6); };
  for (const q of [-1, 1]) for (const u of [cw / 2 - .8, 1.9]) { const x = q * u, zz = z0 + pd - .5; S.box(x, ph, zz, .26, 3.2, .26, timber).box(x, ph + 3.2, zz, .9, .16, .34, ye).box(x, ph + 3.36, zz, 1.5, .16, .34, '#3f6b8a'); k.block(x, zz, .3, .3, ph, py); }
  S.box(0, py - .08, zp + .1, cw + .4, .3, pd + .5, timber).box(0, py + .22, zp + .1, cw + .7, .5, pd + .8, trim).box(0, py + .72, zp + .1, cw + .9, .14, pd + 1, bl); for (let i = 0, m = Math.round(cw / .7), F = face(S, 0, zp + .1 + (pd + .8) / 2, 0); i < m; i++) F.disc((i + .5 - m / 2) * cw / m, py + .47, .1, wt, .03, 6);
  for (const q of [-1, 1]) Fh.box(q * 1.36, ph, .3, 3.2, .1, timber); Fh.box(0, ph + 3.1, 3.3, .24, .14, timber); if (hh - 3.6 > 3) tw(Fh, 0, py + 1.5, 2.6, hh - 3.6 - 3.1); band(0, M.zh, cw, hd, ph + hh, face(S, 0, z0 + .06, 0));
  for (const q of [-1, 1]) {
    const x = q * M.xw, F = M.wf(q), Fs = M.ws(q), Fb = M.wb(q), ns = Math.max(2, Math.round(wd / 3.6)); band(x, M.zw, ww, wd, top, face(S, x, z + .06, 0));
    for (let f = 0; f < fl; f++) { const v = ph + f * hG + 1.1; for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * bw; tw(F, u, v, 1.15, 1.9); tw(Fb, u, v, 1.15, 1.9); } for (let i = 0; i < ns; i++) tw(Fs, (i + .5 - ns / 2) * wd / ns, v, 1.1, 1.9); }
    for (const zz of [z, z - wd]) S.frust(q * (cw / 2 + ww), ph, zz, 1.5, 1.5, .8, .8, wh - .85, wall);
  }
  hallLights(Q, M, 'f', timber);
  return { ...M, foot, fz: z, roofY: ph + hh + .62, top: ph + hh + .62, lookY: ph + wh * .55 };
}
const LOOKS = { classical, saracenic, modern, pitched, tibetan }, LOOK = { bengal: 'cccm', nagara: 'ccsm', dravida: 'sscm', deccan: 'ccsm', maru: 'sssm', kalinga: 'ccm', kerala: 'p', himalaya: 'p', assam: 'p', tibetan: 't' }, LK = { c: 'classical', s: 'saracenic', m: 'modern', p: 'pitched', t: 'tibetan' };
const lookOf = (g, plain) => { const L = LOOK[g.style.key] || 'ccm', q = L[Math.floor(g.r() * L.length)]; return LK[plain && 'cs'.includes(q) && g.chance(.5) ? 'm' : q]; };
// hill country by the land itself: a hill station in the Nilgiris or the Satpuras is built like one in the Himalaya
const hilly = set => set.alt >= 1000 || set.biome === 'mountain' || set.biome === 'alpine';
const isBare = set => set.flora === 'none' || set.flora === 'scrub', noWater = (set, p) => isBare(set) || set.alt >= 2000 || (set.alt >= 1500 && p.lat > 26);   // bare: cold desert and above the trees. No open water there, nor where the engine can lay snow (its rule: above 1,500 m north of latitude 26)
// what is usually true of each manner of building, for the narration
const MANNER = {
  classical: 'Public buildings of the nineteenth and early twentieth centuries in India were often given a columned portico and a pediment, the classical manner then usual for museums, colleges and courts.',
  saracenic: 'From the late nineteenth century public buildings in India were often built in the Indo-Saracenic manner, which joins domes, pointed or cusped arches, deep eaves and roof pavilions to a European plan.',
  modern: 'Public buildings put up after the middle of the twentieth century are usually plain: flat roofs, long bands of windows shaded by fins, and a thin canopy over the entrance.',
  pitched: { kerala: 'In the wet south-west public buildings usually keep the form of the houses of the region: steep tiled roofs with deep eaves, and a verandah that keeps the rain off the walls.', assam: 'In the north-east older public buildings are often of a light timber-framed kind under a roof of metal sheets, a way of building that stands up well to heavy rain and to earthquakes.', hill: 'In the hills public buildings usually follow the manner of the hill stations: stone or timber-framed walls, a steep roof of metal sheets or slate to shed rain and snow, and a verandah along the front.', plain: 'Smaller public buildings of the colonial period were often built like large bungalows: one tall storey under a tiled roof, with a verandah along the front to shade the walls.' },
  tibetan: 'In the high valleys along the Tibetan border buildings usually have thick whitewashed walls, flat roofs for a dry climate, a dark band under the roof and dark frames that widen downwards round the windows.'
};
const manner = (g, look) => look === 'pitched' ? MANNER.pitched[g.style.key === 'assam' ? 'assam' : g.style.key === 'himalaya' || g.style.key === 'tibetan' || hilly(g.set) ? 'hill' : g.style.key === 'kerala' ? 'kerala' : 'plain'] : MANNER[look];
const LAND = ' The land beyond follows the real terrain around this place at coarse detail.';

// ---- museum ----
// What the lawn and the cases show follows the NAME of the museum, and its opening words only where the name is silent. A museum whose
// name tells nothing more is 'plain': a garden with an urn and a sundial, cases of things that claim nothing. A cannon stands only before
// a museum of history or of arms ('history'), never before one named for a person, a faith, a memorial or a library. 'Gallery' alone is
// not art: a viewing gallery and the galleries of a border museum are called so too.
const THEMES = [['rail', ['rail', 'railway', 'railways', 'train', 'trains', 'tram', 'locomotive', 'locomotives']], ['sea', ['maritime', 'naval', 'navy', 'ship', 'ships', 'marine', 'boat', 'boats', 'submarine']], ['air', ['aircraft', 'aviation', 'air force', 'aerospace', 'aeronautical', 'airforce']],
  ['folk', ['tribal', 'folk', 'folklore', 'rural', 'village', 'adivasi', 'janapada']], ['art', ['art', 'arts', 'kala', 'chitra', 'chitrakala', 'painting', 'paintings', 'picture', 'pictures', 'portrait', 'portraits']]];
const QUIET = ['gandhi', 'gandhiji', 'bapu', 'mahatma', 'ashram', 'memorial', 'smriti', 'smarak', 'samadhi', 'jain', 'buddha', 'buddhist', 'sikh', 'bible', 'christian', 'church', 'islamic', 'library', 'peace', 'shanti', 'temple', 'mandir', 'gurudwara', 'gurdwara', 'natural', 'children', 'childrens', 'science', 'wax', 'doll', 'dolls'];
const ARMS = ['archaeological', 'archaeology', 'archeological', 'archeology', 'war', 'army', 'military', 'regiment', 'regimental', 'cavalry', 'rifles', 'artillery', 'armoury'], HIST = [...ARMS, 'history', 'historical', 'fort', 'state', 'government', 'govt', 'district'];
function themeOf(g) {
  for (const [t, w] of THEMES) if (g.named(...w)) return t;
  if (g.named(...QUIET)) return 'plain'; if (g.named(...HIST)) return 'history'; if (g.named('museum', 'museums', 'sangrahalaya')) return 'plain';
  for (const [t, w] of THEMES) if (g.opens(...w)) return t; return g.opens(...ARMS) ? 'history' : 'plain';
}
// what stands on the dais at the end of a gallery: three plain pieces that fit the name of the museum. (0, y, z) is the middle of the dais
function dais(Q, k, g, theme, a, y, z) {
  const { S, Au, Tw } = Q, x1 = -a * .42, x2 = a * .42, bk = '#34383a', st = '#8a8f92', wd = '#7a5a3c';
  if (theme === 'history' || theme === 'folk') { stone(Q, 'block', x1, y, z, STONE, .15, 1.1); stone(Q, 'jar', 0, y, z + .05, '#b5623f', 0, 1.25); stone(Q, 'drums', x2, y, z, '#a59c8a', 0, .9); }
  else if (theme === 'rail') {   // a pair of wheels on their axle on a short length of rail, a hand lamp, a bell on a bracket
    for (const q of [-1, 1]) S.box(q * .46, y, z, .09, .09, 1.3, '#6f6a66').rod([q * .4, y + .59, z], [q * .5, y + .59, z], .5, bk, 16).rod([q * .5, y + .59, z], [q * .55, y + .59, z], .15, '#8f2f28', 8); S.rod([-.5, y + .59, z], [.5, y + .59, z], .075, st, 8);
    S.box(x1, y, z, .3, .38, .3, bk).frust(x1, y + .38, z, .34, .34, .1, .1, .12, bk).geo(new T.TorusGeometry(.13, .018, 5, 12), x1, y + .6, z, bk).rod([x1, y + .2, z + .15], [x1, y + .2, z + .19], .09, '#c9443a', 10);
    S.post(x2, y, z, .16, .08, wd, .16, 8).post(x2, y + .08, z, .04, 1.25, bk, .04, 6).box(x2 + .17, y + 1.27, z, .42, .05, .05, bk); Au.lathe(x2 + .3, y + .88, z, [[.2, 0], [.19, .1], [.11, .28], [.04, .36], [.001, .38]], '#c9a24a', 10);
  } else if (theme === 'sea') {   // a ship's wheel on a stand, a model of a sailing boat, a coil of rope
    S.post(0, y, z, .22, .1, wd, .22, 8).post(0, y + .1, z, .07, .85, wd, .06, 8).geo(new T.TorusGeometry(.42, .05, 6, 20), 0, y + 1, z + .1, wd).rod([0, y + 1, z - .02], [0, y + 1, z + .2], .09, '#b08d3c', 8);
    for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; S.rod([0, y + 1, z + .1], [Math.cos(q) * .58, y + 1 + Math.sin(q) * .58, z + .1], .028, wd, 5); }
    S.box(x1, y, z, 1.1, .06, .4, wd).frust(x1, y + .06, z, 1.0, .12, 1.3, .36, .2, '#5a4128').box(x1 + .05, y + .26, z, .04, 1.0, .04, wd); Tw.poly([[x1 + .09, y + .36, z], [x1 + .6, y + .4, z], [x1 + .09, y + 1.2, z]], '#efe8d6').poly([[x1 + .01, y + .4, z], [x1 + .01, y + 1.05, z], [x1 - .45, y + .4, z]], '#efe8d6');
    for (let j = 0; j < 3; j++) S.geo(new T.TorusGeometry(.3 - j * .02, .055, 6, 16).rotateX(PI / 2), x2, y + .055 + j * .1, z, '#c9a36a');
  } else if (theme === 'air') {   // a two-bladed propeller on a post, a small model on a stand, a wheel
    S.box(0, y, z, .5, .12, .5, wd).post(0, y + .12, z, .06, .95, st, .06, 8).rod([0, y + 1.1, z - .06], [0, y + 1.1, z + .14], .1, st, 8);
    for (const q of [-1, 1]) S.slab(q > 0 ? [[.08, y + 1.02, z + .1], [.98, y + 1.06, z + .1], [1.02, y + 1.14, z + .1], [.08, y + 1.18, z + .1]] : [[-.08, y + 1.18, z + .1], [-1.02, y + 1.14, z + .1], [-.98, y + 1.06, z + .1], [-.08, y + 1.02, z + .1]], .05, wd);
    aircraft(Q, k, g, x1, z, 1.2, .15, y, .55); S.box(x2, y, z, .6, .1, .3, wd).geo(new T.TorusGeometry(.26, .1, 8, 16), x2, y + .46, z, '#2a2c2e').rod([x2, y + .46, z - .06], [x2, y + .46, z + .06], .15, st, 10);
  } else {   // plain: a wooden chest, a copper pot, a blank board on a stand
    S.box(x1, y, z, .95, .46, .55, wd, .12).box(x1, y + .46, z, .99, .1, .59, dk(wd, .15), .12); for (const u of [-.3, .3]) S.box(x1 + u, y, z + u * .12, .07, .57, .6, bk, .12);
    S.lathe(0, y, z + .05, JAR(1.15), '#b0763c', 12);
    for (const u of [-.36, .36]) S.box(x2 + u, y, z, .05, .5, .05, wd); S.box(x2, y + .5, z, .98, .76, .05, '#3a2c20').box(x2, y + .55, z + .012, .86, .66, .04, '#e7dfcc');
  }
}
// a garden shelter: a low floor, four posts and a hipped roof; returns the height of its floor
function shelter(Q, k, g, x, z, w, d, c, rc, tc) {
  const { S, W } = Q, h = 2.7; W.box(x, 0, z, w + .8, .3, d + .8, c); k.floor(x, z, w + .8, d + .8, .3);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { S.box(x + a * (w / 2 - .1), .3, z + b * (d / 2 - .1), .2, h, .2, tc); k.block(x + a * (w / 2 - .1), z + b * (d / 2 - .1), .3, .3, .3, h); }
  S.box(x, .3 + h, z, w + .3, .16, d + .3, tc); hip(S, x, .46 + h, z, w + .3, d + .3, Math.min(w, d) * .28, rc, .6, 'slope'); g.keep(x, z, Math.max(w, d) / 2 + 1.6); return .3;
}
// the bounds of a compound: a gate between railings in front, hedges down the sides with a row of trees inside them
function compound(Q, k, g, o) {
  const { zg, zback, hx, pw, base } = o, gw = Math.max(pw + 2, 6.8); g.pave(0, zg, gw, 3.4); Q.gate(0, zg, gw, base, 2.6).railing(gw / 2 + .9, zg, hx, zg, base).railing(-gw / 2 - .9, zg, -hx, zg, base);
  for (const q of [-1, 1]) { Q.railing(q * hx, zg, q * hx, zg - 8, base).hedge(q * hx, zg - 8.4, q * hx, zback, 1.1, .9); if (Q.tall) for (let zz = zg - 5; zz > zback + 3; zz -= 9 + g.r() * 2) g.plant(Q.tall, q * (hx - 2.6), zz, 1 + g.r() * .3); }
}
const LAWN = { plain: 'Smaller museums in India often stand behind a formal garden: a lawn with clipped hedges and flower beds, and a stone urn or a sundial on a pedestal beside the path.', bare: 'Smaller museums usually stand in a walled yard of their own, with a stone urn or a sundial on a pedestal beside the path.',
  history: 'Museums of history in India often stand their heaviest pieces out of doors: an old cannon, a stone pillar or a block of dressed stone on a plinth beside the path.', rail: 'Museums of transport usually keep their largest pieces in the open, where a locomotive can stand on a short length of track.',
  sea: 'Maritime and naval museums often set an old anchor, a ship\'s gun or a boat on the lawn, pieces too heavy and too weatherproof to need a roof.', air: 'Museums of flight usually show a retired aircraft out of doors, raised on a pylon or parked on the grass.',
  folk: 'Museums of village and tribal life often build a house of the kind they describe in their grounds, with the grindstone and the storage jars of a household beside it.', art: 'Art galleries often keep a piece or two of sculpture on the lawn.' };
const CASES = { art: 'A picture gallery is usually a tall, evenly lit room with benches down the middle. The frames of this model are left as plain fields of colour, because this map does not know the pictures that hang here.',
  finds: 'A typical gallery keeps small finds such as pots, tools and coins under glass and larger pieces on open stands. Nothing in this model is labelled, because this map does not know what the real cases hold.',
  plain: 'A small museum usually keeps its things in glass cases along the walls, with boards beside them to tell their story. The cases of this model hold plain shapes and its boards are blank, because this map does not know what is kept here.' };
function museum(k, p, g) {
  const st = g.style, set = g.set, s = g.size, Q = tools(k, g), { S, W, Gl } = Q, sd = g.chance(.5) ? 1 : -1, theme = themeOf(g), look = lookOf(g, theme === 'art'), col = colours(g, look), P0 = plan(g), bare = isBare(set);
  const Wd = P0.W, D0 = clamp(Wd * .72, 17, 36), z = Math.round((P0.wd + 24.5 - D0) / 2), M = LOOKS[look](Q, k, g, { ...P0, z, col }), { cw, hd, ph, wd } = M, zb = z - wd, zs = M.foot, zg = Math.max(z + D0, zs + 9.5), pw = 3.2 + s * 1.2, hx = Wd / 2 + 10, R = clamp(Math.max(62, hx + 26, zg + 20), 62, 100);
  const green = g.snow ? set.grass : mix(set.grass, '#5f9a3c', set.dry ? .15 : .4), stoneC = mix(st.stone, STONE, .5), sx = sd * (Wd / 2 + 4.6), zc = zs + 1.4, lz0 = zs + 2.9, lz1 = zg - 1.2, lw = hx - 1.6 - pw / 2 - 1, lx = pw / 2 + 1 + lw / 2, lzc = (lz0 + lz1) / 2, gz = zb - 14, tz = zb - 26;
  // the way in: a gate in a railing, the path to the steps, a walk along the front that leads round one side to the garden behind
  g.path([[0, R - 4], [0, zs - .2]], pw).path([[-(Wd / 2 + 4.6), zc], [Wd / 2 + 4.6, zc]], 2.2).path([[sx, zc], [sx, zb - 7], [0, zb - 7], [0, gz + 3]], 2.2);
  compound(Q, k, g, { zg, zback: tz - 8, hx, pw, base: col.base });
  for (const q of [-1, 1]) {
    bare ? g.patch(q * lx, lzc, lw, lz1 - lz0, mix(set.ground, '#b9ad95', .5)) : g.lawn(q * lx, lzc, lw, lz1 - lz0, green);
    Q.hedge(q * (pw / 2 + 1), lz0 + .4, q * (pw / 2 + 1), lz1 - 3.4, .5, .6).lamp(q * (pw / 2 + .5), zg - 2.6).lamp(q * (cw / 2 + 2), zc + 1.8).bench(q * (cw / 2 + 3), lz0 + .7, 0);
    if (!bare && zc - 1.1 - M.fz > 2.4) Q.bed(q * M.xw, M.fz + 1.4, P0.ww - 1.6, 1.2, 4 + P0.n * 2);
  }
  if (s >= .25) { const kx = -sd * (pw / 2 + 7.6), kz = zg - 3; S.box(kx, 0, kz, 2.4, 2.5, 2.4, col.wall); hip(S, kx, 2.5, kz, 2.4, 2.4, .9, Q.roof(col.roof), .5); face(S, kx, kz - 1.2, PI).rect(0, 1, 1.1, .9, GLASS, .04).box(0, .92, 1.5, .08, .35, WOOD); k.block(kx, kz, 2.4, 2.4, 0, 3); g.keep(kx, kz, 2.6); }
  Q.board(sd * (Wd / 2 + 2.4), zc + 2, 0);
  // what stands on the lawns: it follows the name of the museum, and claims nothing where the name tells nothing
  const ex = pw / 2 + 4.6, ez = lzc, E = (q, dx = 0, dz = 0) => [q * sd * (ex + dx), ez + dz], [x1, z1] = E(1), [x2, z2] = E(-1, 0, .3), e2 = Q.stand(x2, z2, 1.3, 1.3, .7, stoneC), finds = theme === 'history' || theme === 'folk';
  if (theme === 'art') { const y = Q.stand(x1, z1, 1.5, 1.5, .9, stoneC); S.geo(new T.TorusGeometry(.95, .2, 8, 20), x1, y + 1.12, z1, '#6b5a3e', sd * .9); S.lathe(x2, e2, z2, BALL(.5), '#8a8f92', 10).box(x2 + .3, e2 + .9, z2, .9, .16, .5, '#b5623f', .5); }
  else if (theme === 'plain') {   // an urn on a pedestal, a sundial on another, a second urn on the larger lawns
    Q.urn(x1, Q.stand(x1, z1, 1.2, 1.2, 1, stoneC), z1, 1.1, lt(stoneC, .1)); S.post(x2, e2, z2, .5, .05, '#e9e2cf', .5, 16).slab([[x2 + .03, e2 + .05, z2 + .4], [x2 + .03, e2 + .05, z2 - .4], [x2 + .03, e2 + .5, z2 - .4]], .06, '#b9a67a');
    if (s > .2) { const [x, zz] = E(-1, 5, -1.8); Q.urn(x, Q.stand(x, zz, 1, 1, .6, stoneC), zz, .85, lt(stoneC, .1)); }
    if (!bare && lz1 - lz0 > 7) for (const q of [-1, 1]) if (q === sd || s < .25) Q.bed(q * (ex + 5.4), lz1 - 1.5, Math.min(7, lw - 11), 1.3, 7);   // not where the ticket kiosk stands
  } else {
    if (theme === 'rail') { const x = x1 + sd * 2.4; track(Q, x - 4.6, x + 4.6, z1); loco(Q, k, x, .24, z1, -sd * PI / 2, g.pick(['#2f5d8a', '#3f6b4a', '#26282a'])); g.keep(x, z1, 5.6); }
    else if (theme === 'air') aircraft(Q, k, g, x1 + sd * 2.6, z1, -sd * 1.1, Math.min(.95, (lz1 - lz0) / 7.6));
    else if (theme === 'folk') folkHouse(Q, k, g, x1 + sd * 1.2, z1, Math.min(2.1, (lz1 - lz0) / 2 - .9));
    else if (theme === 'sea') { const as = Math.min(1.25, (lz1 - lz0 - .8) / 3.7); anchor(Q, k, x1, Q.stand(x1, z1, 1.8, 3.6 * as, .3, stoneC), z1, 0, as); g.keep(x1, z1, 2.6); }
    else cannon(Q, k, g, x1, z1, sd * PI / 2, Q.stand(x1, z1, 3.4, 2.6, .45, stoneC));
    if (theme === 'folk') { stone(Q, 'quern', x2, e2, z2, stoneC, 0, 1.1); const [x, zz] = E(-1, 4.4, -1.4); stone(Q, 'jar', x, 0, zz, '#a8583c', 0, 1.5); k.block(x, zz, 1.3, 1.3, 0, 1.5); g.keep(x, zz, 1.5); }
    else { if (theme === 'sea') cannon(Q, k, g, x2, z2, -sd * PI / 2, e2 - .25); else stone(Q, 'pillar', x2, e2, z2, stoneC, .3); if (s > .2) { const [x, zz] = E(-1, 5, -1.8), y = Q.stand(x, zz, 1.5, 1.1, .4, stoneC); stone(Q, 'block', x, y, zz, dk(stoneC, .08), -sd * .4); } }
    if (s > .4 && theme === 'history') { const [x, zz] = E(1, 6.5, 1.5), y = Q.stand(x, zz, 1.2, 1.2, .35, stoneC); stone(Q, 'drums', x, y, zz, lt(stoneC, .05)); }
    if (s > .4 && theme === 'sea' && lz1 - lz0 > 7.5) { const [x, zz] = E(1, 6.5, 0); boatOnCradles(Q, k, g, x, zz, 0); }
  }
  // inside the hall
  const a = M.a, y0 = ph + .04, nc = Math.max(1, Math.floor((hd - 3.6) / 2.4)), dz = (hd - 3.6) / nc, zm = M.zh - .2;
  if (theme === 'art') {
    const fc = ['#b5623f', '#c9a36a', '#5f7f8f', '#8a9a5b', '#7a4a6a', '#d9d2c0', '#3f5e6a'], fr = (F, u, w, h) => F.rect(u, ph + 1.25, w + .16, h + .16, '#3a2c20', .03).rect(u, ph + 1.33, w, h, g.pick(fc), .05);
    for (const q of [-1, 1]) for (let i = 0; i < nc; i++) fr(face(S, q * a, M.zh, -q * PI / 2), (i + .5 - nc / 2) * dz * q - q * .2, 1.5 + g.r() * .5, 1.1 + g.r() * .3);
    fr(face(S, 0, M.zi1, 0), 0, 2.2, 1.5); if (hd > 7) Q.bench(0, M.zh + .3, PI, y0); S.box(0, y0, M.zi1 + 1.7, .9, .9, .9, '#e6dfcc').geo(new T.TorusGeometry(.42, .12, 8, 16), 0, y0 + 1.44, M.zi1 + 1.7, '#6b5a3e', .6); k.block(0, M.zi1 + 1.7, .9, .9, ph, ph + 2);
  } else {
    for (const q of [-1, 1]) for (let i = 0; i < nc; i++) { tableCase(Q, k, g, q * (a - .62), y0, M.z1 + 2.8 + (i + .5) * dz, false, !finds); if (!finds) face(S, q * a, M.zh, -q * PI / 2).rect((i + .5 - nc / 2) * dz * q - q * .2, ph + 1.7, 1.3, .86, '#3a2c20', .03).rect((i + .5 - nc / 2) * dz * q - q * .2, ph + 1.76, 1.18, .74, '#e7dfcc', .05); }
    S.box(0, ph, M.zi1 + .8, 2 * a - 2.6, .3, 1.5, '#7b6a58'); k.block(0, M.zi1 + .8, 2 * a - 2.6, 1.5, ph, ph + 1.8); dais(Q, k, g, theme, a, ph + .3, M.zi1 + .8);
    if (hd > 8.6) for (const q of cw > 11 ? [-1, 1] : [0]) { const x = q * a * .36; S.box(x, y0, zm, .9, .9, .9, '#e6dfcc'); if (finds) stone(Q, q < 0 ? 'quern' : 'jar', x, y0 + .9, zm, q < 0 ? STONE : '#a8583c', 0, q < 0 ? .8 : .9); else S.lathe(x, y0 + .9, zm, q < 0 ? VASE(.95) : BOWL(.8), q < 0 ? '#5f7f8f' : '#b0763c', 10, false, q < 0); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S.post(x + u * .95, y0, zm + v * .95, .035, .9, '#b08d3c', .035, 6); for (const [u, v, w2, d2] of [[0, -1, 1.9, .03], [0, 1, 1.9, .03], [-1, 0, .03, 1.9], [1, 0, .03, 1.9]]) S.box(x + u * .95, y0 + .78, zm + v * .95, w2, .03, d2, '#7a2f2f'); k.block(x, zm, 1.9, 1.9, ph, ph + 1.6); }
  }
  for (const q of [-1, 1]) { S.box(q * a * .4, ph + M.hi - 1.3, M.zh, .03, 1.3, .03, IRON); Gl.lathe(q * a * .4, ph + M.hi - 1.62, M.zh, BALL(.2), '#ffe9b8', 8); }
  // the garden behind: a shelter, a tank, a tree on a round seat
  shelter(Q, k, g, 0, gz, 5, 4.4, stoneC, Q.roof(look === 'modern' || look === 'tibetan' ? '#8f6a55' : col.roof), col.timber || WOOD); g.path([[-9, tz + 5.4], [9, tz + 5.4]], 2);
  // by the seed a tank, a paved court round an urn or stepped seats; always the court where the land is bare or lies high enough for hard frost (a model cannot freeze its water)
  const gk = noWater(set, p) ? 'court' : g.pick(['tank', 'tank', 'court', 'seats']);
  if (gk === 'court') { g.pave(0, tz, 12, 7); Q.wallLow(-6, tz - 3.5, 6, tz - 3.5, stoneC, .5); Q.urn(0, Q.stand(0, tz, 1.3, 1.3, .8, stoneC), tz, 1.1, lt(stoneC, .1)); for (const q of [-1, 1]) Q.bench(q * 3.6, tz - 2.6, 0); }
  else if (gk === 'seats') { g.pave(0, tz + 1.7, 10, 3.6); for (let i = 0; i < 3; i++) W.box(0, 0, tz - .9 - i * .95, 11, .38 * (i + 1), .95, i % 2 ? lt(stoneC, .07) : stoneC); k.block(0, tz - 1.85, 11, 2.85, 0, 1.2); g.keep(0, tz - 1.85, 6); }   // stepped seats of stone before a paved floor, as for talks out of doors
  else g.pond(0, tz, 12, 7, { kerb: stoneC, lilies: set.dry ? 0 : 9 });
  Q.bench(-6, gz, PI / 2).bench(6, gz, -PI / 2).lamp(-4.2, gz + 3.6).lamp(4.2, gz + 3.6); if (!bare) for (const q of [-1, 1]) g.lawn(q * 13.5, (gz + tz) / 2 - 1, 13, 22, green); if (Q.tall) Q.treeSeat(-sd * 12, gz + 1.5, stoneC);
  if (Q.tall) for (const q of [-1, 1]) g.plant(Q.tall, q * (Wd / 2 + 6.5), zb - 3, 1.1);
  g.trees(18 + Math.round(s * 14), hx + 4, R + 34).scatter('bush', 8, hx + 2, R - 2).birds(5);
  Q.done();
  return {
    R, ground: set.ground,
    ...g.stops([g.at(0, zg - 3, 0, z, M.lookY), g.at(sd * (pw / 2 - .5), Math.min(ez + 2.6, zg - 4.8), sd * (ex + 1), ez - 1.6, 1.3), inHall(M, sd), g.at(0, gz - 1.5, -sd * 5, tz - 40, 1.2)], g.at(0, zg + 5.5, 0, z, M.lookY)),
    see: g.tell(['The gate', [bare ? 'The yard' : 'The lawn', (theme === 'plain' && bare ? LAWN.bare : LAWN[theme]) + ' The pieces of this model are plain shapes, not copies of anything kept here.'],
      ['The gallery', CASES[theme === 'art' ? 'art' : finds ? 'finds' : 'plain']],
      ['The garden behind', manner(g, look) + LAND]])
  };
}

// ---- campus: an institute, a college, a library, a court, a secretariat ----
// what crowns the hall of a public building: a dome on a drum, a clock tower whose dials are blank, a turret on the ridge, or a plain
// upper block with a bare mast. Returns the height of its top.
function crown(Q, k, g, M, look, col, s) {
  const { S, Au } = Q, { cw, hd, zh, z0 } = M, y = M.roofY, { trim, wall } = col, four = (x, z, w, fn) => { for (let i = 0; i < 4; i++) { const ry = i * PI / 2; fn(face(S, x + Math.sin(ry) * w / 2, z + Math.cos(ry) * w / 2, ry)); } };
  if (look === 'saracenic') return M.top;
  if (look === 'pitched') { const zt = z0 - 2.2, w = 1.8; S.box(0, y - .7, zt, w, 2.5, w, lum(trim) > .6 ? trim : wall).box(0, y + 1.8, zt, w + .3, .14, w + .3, col.timber); four(0, zt, w, F => F.rect(0, y + .7, w - .7, .8, col.shut, .03)); hip(S, 0, y + 1.94, zt, w + .3, w + .3, 1.7, Q.roof(col.roof), .25, false); S.post(0, y + 3.6, zt, .05, 1, IRON, .012, 5); return y + 4.4; }
  if (look === 'modern') { const w = cw - 1.6, d = hd - 1.6; S.box(0, y, zh, w, 3.2, d, wall).box(0, y + 3.2, zh, w + .8, .26, d + .8, trim).post(-w / 2 + 1, y + 3.46, zh, .06, 5, '#d9dcdd', .03, 6); for (const q of [1, -1]) face(S, 0, zh + q * d / 2, q > 0 ? 0 : PI).rect(0, y + 1.1, w - 1.4, 1.4, GLASS, .04); return y + 4; }
  if (look === 'tibetan') { const w = cw - 2.4, d = hd - 2.4; S.box(0, y, zh, w, 2.6, d, wall).box(0, y + 1.8, zh, w + .1, .6, d + .1, trim).box(0, y + 2.6, zh, w + .5, .16, d + .5, '#2a2522'); for (const q of [-1, 0, 1]) face(S, 0, zh + d / 2, 0).rect(q * w * .3, y + .45, .9, 1.1, col.shut, .04); return y + 2.8; }
  if (g.chance(.5)) {   // a dome on an eight-sided drum
    const r = Math.min(cw, hd) * .34, ap = r * Math.cos(PI / 8), dc = g.pick(['#6f7478', '#7fa08c', col.dome]);
    S.post(0, y, zh, r * 1.08, .4, trim, r * 1.08, 8, PI / 8).post(0, y + .4, zh, r, 2.2, wall, r, 8, PI / 8).post(0, y + 2.6, zh, r * 1.1, .25, trim, r * 1.1, 8, PI / 8).lathe(0, y + 2.85, zh, DOME(r * .98, 1, 0, 8), Q.roof(dc), 20);
    for (let i = 0; i < 8; i++) { const a = i * PI / 4; face(S, Math.sin(a) * ap, zh + Math.cos(a) * ap, a).arch(0, y + .8, r * .34, 1.45, 'r', GLASS, .03); }
    S.post(0, y + 2.85 + r * .95, zh, r * .17, r * .34, trim, r * .17, 8).lathe(0, y + 2.85 + r * 1.29, zh, DOME(r * .2, 1.1, 0, 4), Q.roof(dc), 8); Au.post(0, y + 2.85 + r * 1.5, zh, .05, r * .4, '#d8b45a', .01, 5); return y + 2.85 + r * 1.9;
  }
  const zt = z0 - 2.7, w = Math.min(4.6, cw * .42), H = 7 + s * 5, yt = y + H; M.tower = 1;   // a clock tower
  S.box(0, y - .2, zt, w, H + .2, w, wall).box(0, y + H * .46, zt, w + .3, .22, w + .3, trim).box(0, yt, zt, w + .7, .3, w + .7, trim).lathe(0, yt + .3, zt, DOME(w * .44, 1.15, .06, 6), Q.roof(col.dome), 12); Au.post(0, yt + .3 + w * .55, zt, .05, 1, '#d8b45a', .01, 5);
  for (const a of [-1, 1]) for (const b of [-1, 1]) S.box(a * (w / 2 - .18), y, zt + b * (w / 2 - .18), .5, H, .5, trim);
  four(0, zt, w, F => F.arch(0, y + H * .52, w * .3, H * .2, 'r', GLASS, .04).disc(0, yt - w * .42, w * .3, trim, .04, 18).disc(0, yt - w * .42, w * .25, '#f3efe4', .06, 18).arch(0, y + H * .12, w * .22, H * .2, 'r', GLASS, .04));
  return yt + w * .6 + 1;
}
// a bookcase against a side wall (q: the side, its back towards q along x), or with turn against the back wall, facing +z: the books
// have blank spines
function bookcase(Q, k, g, x, y, z, q, L = 2.2, turn) {
  const { S } = Q, c = '#5a4028', cl = ['#7a2f2f', '#2f4a6b', '#3f5e3a', '#8a6a3a', '#4a3a5a', '#6b5a48', '#9a8a70'], e = turn ? -1 : q, bx = (u, v, w, h, d, cc, n = 0) => turn ? S.box(x + n, v, z + u, d, h, w, cc) : S.box(x + u, v, z + n, w, h, d, cc);
  bx(e * .19, y, .06, 2.5, L, dk(c, .2)); bx(0, y, .44, .1, L, c); bx(0, y + 2.5, .5, .08, L + .1, c); for (const m of [-1, 1]) bx(0, y, .44, 2.5, .06, c, m * (L / 2 - .03));
  for (let j = 0; j < 4; j++) { const sy = y + .1 + j * .6; bx(0, sy + .52, .42, .05, L - .1, c); for (let u = -L / 2 + .12; u < L / 2 - .2;) { const w = .06 + g.r() * .07; if (g.chance(.9)) bx(-e * .04, sy, .3, .3 + g.r() * .18, w, g.pick(cl), u + w / 2); u += w + .012; } }
  k.block(x, z, turn ? L : .5, turn ? .5 : L, y, y + 2.5); return Q;
}
// What the name of a sight sorted with the public buildings tells (and, where the name tells nothing, the opening words of its
// description): 'formal' an institution, which gets the formal building; 'worship' and 'grave', which are no institutions and get the
// neutral stand-ins of base.js; 'retreat' a centre of meditation; otherwise 'plain', a building of which the map knows nothing more.
const FORMAL = ['college', 'colleges', 'university', 'vidyapeeth', 'vidyapith', 'school', 'highschool', 'institute', 'inst', 'academy', 'library', 'libraries', 'granthalaya', 'pustakalaya', 'secretariat', 'collectorate', 'municipal', 'corporation', 'office', 'offices', 'headquarters', 'assembly', 'parliament', 'legislative', 'legislature', 'vidhan', 'vidhana', 'soudha',
  'town hall', 'custom house', 'customs house', 'raj bhavan', 'raj bhawan', 'lok bhavan', 'rashtrapati bhavan', 'society', 'research', 'campus', 'madrasa', 'madrassa', 'hostel', 'police', 'capitol', 'board', 'department', 'high court', 'supreme court', 'district court', 'sessions court', 'civil court'];
const FORMAL_OPENS = ['office', 'offices', 'headquarters', 'administrative', 'secretariat', 'courthouse', 'district court', 'high court', 'parliament', 'legislative', 'legislature', 'assembly', 'university', 'college', 'institute', 'library'];
const WORSHIP = ['masjid', 'masjidh', 'mosque', 'temple', 'mandir', 'church', 'dargah', 'gurudwara', 'gurdwara', 'upasana', 'buddhist'], GRAVE = ['grave', 'graves', 'tomb', 'tombs', 'cemetery', 'samadhi'];
function tierOf(g) {
  if (g.named(...GRAVE)) return 'grave'; if (g.named(...WORSHIP)) return 'worship'; if (g.named('meditation', 'vipassana')) return 'retreat'; if (g.named(...FORMAL)) return 'formal';
  if (g.opens('temple', 'temples', 'mosque', 'church', 'shrine', 'prayer hall')) return 'worship'; return !g.opens('art deco', 'apartment', 'apartments', 'residential') && g.opens(...FORMAL_OPENS) ? 'formal' : 'plain';
}
const YARD = { plain: 'Older buildings of some standing in Indian towns often stand back from the street in a walled yard of their own, with a gate, a short drive and a patch of garden. This map does not know what kind of building this one is, so the model shows a plain one.',
  retreat: 'Centres of meditation usually keep a plain hall in quiet walled grounds, well back from the road. This model shows a plain building and nothing of any teaching or faith.' };
function campus(k, p, g) {
  if (g.named('observatory', 'observatories', 'vedhshala', 'jantar', 'mantar')) return observatory(k, p, g);
  const tier = tierOf(g); if (tier === 'grave') return { ...BASE.site(k, p, g), label: 'visitor site' }; if (tier === 'worship') return { ...BASE.shrine(k, p, g), label: 'place of worship' };
  const st = g.style, set = g.set, s = g.size, Q = tools(k, g), { S, Gl } = Q, sd = g.chance(.5) ? 1 : -1, formal = tier === 'formal', deco = g.opens('art deco', 'apartment', 'apartments'), L0 = LOOK[st.key] || 'ccm';
  const look = formal ? lookOf(g) : L0 === 'p' && !deco ? 'pitched' : L0 === 't' ? 'tibetan' : 'modern', col = colours(g, look), lib = formal && g.named('library', 'libraries', 'granthalaya', 'pustakalaya'), bare = isBare(set);
  const P0 = plan(g, { n: 3 + Math.round(s * 3), fl: s > .3 || deco ? 2 : 1, cw: 10 + s * 4.5 }), Wd = P0.W, D0 = clamp(Wd * .7, 24, 40), z = Math.round((P0.wd + 24.5 - D0) / 2), M = LOOKS[look](Q, k, g, { ...P0, z, col }), { cw, hd, ph, wd } = M, zb = z - wd, zs = M.foot, zg = Math.max(z + D0, zs + 20), pw = 4.6, hx = Wd / 2 + 10, R = clamp(Math.max(64, hx + 26, zg + 20), 64, 112);
  const top = formal ? crown(Q, k, g, M, look, col, s) : M.top, lookY = Math.max(M.lookY, top * .4), green = g.snow ? set.grass : mix(set.grass, '#5f9a3c', .4), stoneC = mix(st.stone, STONE, .5), sx = sd * (Wd / 2 + 4.6), zA = zg - 7.4, zB = zs + 2.4, dx = clamp(cw / 2 + 2, 7, 10.5), dv = 3.6, zF = (zA + zB) / 2, ld = zA - zB - dv, qz = zb - 17;
  // a drive from the gate round a lawn to the steps; a walk along the front that leads round one side to the court behind
  g.path([[0, R - 4], [0, zA]], pw).path([[-dx - dv / 2, zA], [dx + dv / 2, zA]], dv).path([[-(Wd / 2 + 4.6), zB], [Wd / 2 + 4.6, zB]], dv).path([[-dx, zA], [-dx, zB]], dv).path([[dx, zA], [dx, zB]], dv).path([[0, zB], [0, zs - .2]], pw).path([[sx, zB], [sx, zb - 7], [0, zb - 7], [0, qz + 4]], 2.2);
  compound(Q, k, g, { zg, zback: qz - 14, hx, pw, base: col.base });
  bare ? g.patch(0, zF, 2 * dx - dv, ld, mix(set.ground, '#b9ad95', .5)) : g.lawn(0, zF, 2 * dx - dv, ld, green);
  // in the middle of the lawn: a fountain before an institution; an urn where the land is bare or lies high enough for hard frost, and before a plain
  // building, which has a tree on a seat on the lawn at one side (not on the axis: the walk engine clears trees out of the line of a view)
  if (!formal || noWater(set, p) || ld < 5) Q.urn(0, Q.stand(0, zF, 1.1, 1.1, .8, stoneC), zF, 1, col.trim); else { const fr = clamp(ld * .24, 1.3, 2.3); Q.fountain(0, zF, fr, stoneC); if (!bare) for (const q of [-1, 1]) Q.bed(q * (fr + 1.5), zF, 1, Math.min(3.4, ld - 1), 6); }
  const lw = hx - 1.6 - dx - dv / 2 - .6, lx = dx + dv / 2 + .6 + lw / 2; if (!formal && Q.tall && lw >= 8) Q.treeSeat(-sd * (lx + .8), zF + .6, stoneC, 1.9, 1.1);
  for (const q of [-1, 1]) {
    bare ? g.patch(q * lx, zF + .6, lw, zA - zB - 1.2, mix(set.ground, '#b9ad95', .5)) : g.lawn(q * lx, zF + .6, lw, zA - zB - 1.2, green);
    Q.lamp(q * (dx + dv / 2 + .5), zA + .4).lamp(q * (dx + dv / 2 + .5), zB + 2.4).bench(q * (dx + dv / 2 + 1.6), zF, -q * PI / 2); if (!bare && zB - dv / 2 - M.fz > 2.6) Q.bed(q * M.xw, M.fz + 1.5, P0.ww - 1.6, 1.2, 4 + P0.n * 2);
    if (!formal) continue;
    // a lodge on each side of the gate
    const x = q * 7.2, zl = zg - 2.6, flat = look === 'modern' || look === 'tibetan'; S.box(x, 0, zl, 3.2, 2.9, 3.2, col.wall).box(x, 0, zl, 3.36, .4, 3.36, col.base); flat ? S.box(x, 2.9, zl, 3.8, .22, 3.8, col.trim) : hip(S, x, 2.9, zl, 3.2, 3.2, 1.15, Q.roof(col.roof), .5);
    win(face(S, x - q * 1.6, zl, -q * PI / 2), 0, 1.05, .9, 1.2, { fr: col.trim, bars: 1 }); face(S, x, zl - 1.6, PI).rect(0, .4, .95, 2, WOOD, .04); k.block(x, zl, 3.3, 3.3, 0, 3.4); g.keep(x, zl, 3);
  }
  if (formal) Q.board(sd * (Wd / 2 + 2.4), zB + 2.4, 0);
  // inside the hall: an enquiry desk (against the back wall where the hall is shallow) and benches, or the shelves and the long table of a reading room; a plain building has the benches only
  const a = M.a, y0 = ph + .04, nb = Math.max(1, Math.floor((hd - 3) / 2.6)), db = (hd - 3) / nb, shallow = hd < 8.2, zk = M.zi1 + (shallow ? .75 : 1.5);
  if (formal && !lib) { S.box(0, y0, zk, 3, .95, .8, WOOD).box(0, y0 + .95, zk, 3.2, .06, .95, dk(WOOD, .25)); k.block(0, zk, 3.2, .95, ph, ph + 1.2); }
  if (formal && !(lib && shallow)) for (const q of [-1, 1]) { S.box(q * (a - .45), y0, M.zi1 + .5, .9, 2.1, .6, dk(WOOD, .1)).box(q * (a - .45), y0 + 2.1, M.zi1 + .5, 1, .06, .7, dk(WOOD, .3)); k.block(q * (a - .45), M.zi1 + .5, .9, .6, ph, ph + 2.1); }
  if (lib && shallow) { for (const q of [-1, 1]) bookcase(Q, k, g, q * a * .5, y0, M.zi1 + .3, 0, Math.min(2.6, a - .8), true); for (const q of [-1, 1]) bookcase(Q, k, g, q * (a - .3), y0, M.zh - .4, q, Math.min(2.2, hd - 3.4)); S.box(0, y0 + .72, M.zh, 2.4, .07, 1, WOOD); for (const u of [-1, 1]) for (const v of [-1, 1]) S.box(u * 1.1, y0, M.zh + v * .4, .08, .72, .08, dk(WOOD, .2)); k.block(0, M.zh, 2.4, 1, ph, ph + 1); }   // a shallow reading room: the shelves on the back wall face the door
  else if (lib) { for (const q of [-1, 1]) for (let i = 0; i < nb; i++) bookcase(Q, k, g, q * (a - .3), y0, M.z1 + 2.9 + (i + .5) * (db - .25), q, Math.min(2.2, db - .5)); S.box(0, y0 + .72, M.zh - .6, 1.1, .07, 2.6, WOOD); for (const u of [-1, 1]) for (const v of [-1, 1]) S.box(u * .45, y0, M.zh - .6 + v * 1.2, .08, .72, .08, dk(WOOD, .2)); k.block(0, M.zh - .6, 1.1, 2.6, ph, ph + 1); }
  else { for (const q of [-1, 1]) { for (let i = 0; i < nb; i++) Q.bench(q * (a - .4), M.z1 + 2.6 + (i + .5) * db, -q * PI / 2, y0); face(S, q * a, M.zh, -q * PI / 2).rect(0, ph + 1.35, 1.9, 1.1, '#5a4630', .03).rect(0, ph + 1.42, 1.76, .96, '#d9cfb4', .05); } }
  for (const q of [-1, 1]) { S.box(q * a * .4, ph + M.hi - 1.3, M.zh, .03, 1.3, .03, IRON); Gl.lathe(q * a * .4, ph + M.hi - 1.62, M.zh, BALL(.2), '#ffe9b8', 8); }
  // the court behind: a tree on a round seat where the walks cross
  g.disc(0, qz, 4.4).path([[-12, qz], [12, qz]], 2.2).path([[0, qz - 4], [0, qz - 10]], 2.2); if (Q.tall) Q.treeSeat(0, qz, stoneC, 2.1, 1.3); else stone(Q, 'pillar', 0, Q.stand(0, qz, 1.3, 1.3, .6, stoneC), qz, stoneC, .2);
  for (const q of [-1, 1]) { for (const e of [-1, 1]) if (!bare) g.lawn(q * 7.6, qz + e * 5.6, 10.6, 8.4, green); Q.bench(q * 5.6, qz + 1.7, -q * PI / 2).lamp(q * 1.8, qz + 5.6); if (Q.tall) g.plant(Q.tall, q * (Wd / 2 + 6.5), zb - 3, 1.1); }
  Q.hedge(-13, qz - 10.6, -1.6, qz - 10.6, .8, .9).hedge(1.6, qz - 10.6, 13, qz - 10.6, .8, .9);
  g.trees(20 + Math.round(s * 14), hx + 4, R + 34).scatter('bush', 8, hx + 2, R - 2).birds(5);
  Q.done();
  const yard = bare ? 'The yard' : 'The lawn', behind = (Q.tall ? ' A tree with a masonry seat round it is a usual meeting place in such a court.' : '') + LAND;
  return {
    R, ground: set.ground, ...(formal ? {} : { label: 'plain building', note: tier === 'retreat' ? 'The model shows no more than a plain building in a walled yard: nothing in it belongs to any teaching or faith.' : 'The name of this sight does not tell what kind of building it is, so the model shows a plain one and no more.' }),
    ...g.stops([g.at(0, zg - 2.8, 0, z, lookY), g.at(sd * dx, zF + 2.4, -sd * 1.5, z, lookY), inHall(M, sd), g.at(sd * 6.5, qz - 5.2, -sd * 2, zb, top * .42)], g.at(0, zg + 5.5, 0, z, lookY)),
    see: g.tell(['The gate', formal ? [yard, 'Institutions of this kind are usually set back from the road behind a lawn, with a drive that sweeps round it from the gate to the steps and a lodge at the gate.' + (M.tower ? ' The dials of the clock tower in this model are left blank.' : '')] : [yard, YARD[tier]],
      ['The hall', !formal ? 'The hall of this model is a plain room with benches along its walls. It is not the real room: this map does not know what the building holds.' : lib ? 'A public library of the older kind usually opens into a high reading room lined with shelves, with a long table down the middle. The books of this model are blank: this map does not know what the real shelves hold.' : 'The entrance hall of a public building is usually a tall plain room, with benches for those who wait and a desk for enquiries. This model shows a typical hall, not the real one.'],
      ['The court behind', (formal ? manner(g, look) : 'Behind a building of this size there is usually a quiet yard: a walk, a bench or two and some shade.') + behind]])
  };
}
// an observatory: telescopes under white domes that turn, or, where the name says so, the great masonry instruments of the eighteenth century
function observatory(k, p, g) {
  const st = g.style, set = g.set, s = g.size, Q = tools(k, g), { S, W, Tw } = Q, sd = g.chance(.5) ? 1 : -1, bare = isBare(set), old = g.named('jantar', 'mantar', 'vedhshala', 'vedh', 'yantra'), R = 68, zg = old ? 31 : 25, hx = 31, stoneC = mix(st.stone, STONE, .5), green = g.snow ? set.grass : mix(set.grass, '#5f9a3c', set.dry ? .15 : .35), wt = '#efe9dc';
  compound(Q, k, g, { zg, zback: -40, hx, pw: 3.2, base: stoneC }); const lawn = (x, z, w, d) => bare ? g.patch(x, z, w, d, mix(set.ground, '#b9ad95', .45)) : g.lawn(x, z, w, d, green);
  let stops, see;
  if (old) {
    const pc = g.pick(['#c98a6a', '#d9b48c', '#c9a383']), L = 18 + s * 8, H = L * .5, zc = -3, n = 24, al = Math.atan2(H, L), rq = H * .45, C = [0, H / 2 + .2, zc], bx = -sd * 12, rx = sd * 12, bz = 22.5, r = 3.1;
    g.path([[0, R - 4], [0, 15]], 3.2).path([[-L / 2 - 5.1, 15], [L / 2 + 5.1, 15]], 2.2).path([[-L / 2 - 4, 15], [-L / 2 - 4, zc - 9]], 2.2).path([[-L / 2 - 5.1, zc - 9], [L / 2 + 5.1, zc - 9]], 2.2).path([[L / 2 + 4, zc - 9], [L / 2 + 4, 15]], 2.2); for (const q of [-1, 1]) lawn(q * 11.1, 22.5, 17.8, 11);
    // the great gnomon: a stepped triangular wall between two parapets, and a curved scale on either side of it
    for (let i = 0; i < n; i++) W.box(-L / 2 + (i + .5) * L / n, 0, zc, L / n, (i + 1) * H / n, 2.4, pc); k.block(0, zc, L + .4, 2.8, 0, H); g.keep(0, zc, L / 2 + 2);
    for (const q of [-1, 1]) { const zz = zc + q * 1.3, F = [[-L / 2, 0, zz], [L / 2, H, zz], [L / 2, H + .75, zz], [-L / 2, .75, zz]]; S.slab(q > 0 ? F : F.slice().reverse(), .24, wt);
      for (let j = 0; j < 8; j++) { const pt = (t, e) => { const c = Math.cos(t) * rq; return [C[0] + c * Math.sin(al) + e * Math.cos(al), C[1] - c * Math.cos(al) + e * Math.sin(al), zc + q * (1.2 + Math.sin(t) * rq)]; }, t0 = .26 + j * .164, t1 = t0 + .164, A = [pt(t0, -.45), pt(t0, .45), pt(t1, .45), pt(t1, -.45)], m = pt((t0 + t1) / 2, 0);
        S.slab(q < 0 ? A : A.slice().reverse(), .22, wt, pc); W.box(m[0], 0, m[2], 1.1, Math.max(.1, m[1] - .3), Math.abs(pt(t1, 0)[2] - pt(t0, 0)[2]) + .02, pc); k.block(m[0], m[2], 1.1, .9, 0, m[1]); } }
    // a bowl sunk in a round platform under two crossed wires; a ring of pillars round a post
    W.lathe(bx, 0, bz, [[r + .5, 0], [r + .5, .7], [r + .42, .72]], pc, 20, true, false); S.lathe(bx, .72, bz, [[r + .42, 0], [r, .001]], wt, 20, true, false).lathe(bx, 0, bz, Array.from({ length: 7 }, (_, i) => { const q = 1 - i / 6; return [Math.max(.001, r * q), .72 - .6 * (1 - q * q)]; }), '#e6dcc6', 20, false, false);
    S.rod([bx - r, .8, bz], [bx + r, .8, bz], .02, IRON, 4).rod([bx, .8, bz - r], [bx, .8, bz + r], .02, IRON, 4).post(bx, .78, bz, .12, .04, '#b08d3c', .12, 8); k.block(bx, bz, 2 * r + 1, 2 * r + 1, 0, 1.4); g.keep(bx, bz, r + 1.6);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, x = rx + Math.cos(a) * r, z = bz + Math.sin(a) * r; W.box(x, 0, z, .55, 3, .55, pc, -a); k.block(x, z, .6, .6, 0, 3); } Tw.lathe(rx, 3, bz, [[r - .32, 0], [r + .32, 0], [r + .32, .4], [r - .32, .4], [r - .32, 0]], wt, 24, true, false); S.post(rx, 0, bz, .25, 1.1, wt, .2, 8).post(rx, 1.1, bz, .5, .06, pc, .5, 12); k.block(rx, bz, .6, .6, 0, 1.2); g.keep(rx, bz, r + 1.4);
    Q.bench(-4.5, 17.2, PI).bench(4.5, 17.2, PI).lamp(-7.5, 28.5).lamp(7.5, 28.5);
    stops = g.stops([g.at(0, zg - 3, 2, zc, H * .45), g.at(-L / 2 - 3.2, zc + 5.5, L * .1, zc - 1, H * .5), g.at(bx + sd * 4.6, bz - 3.2, bx - sd * .5, bz + .5, .5), g.at(rx - sd * 5.2, bz - 3.4, rx + sd, bz + .6, 1.7)], g.at(0, zg + 5.5, 2, zc, H * .45));
    see = g.tell(['The gate', ['The gnomon', 'Masonry observatories of the eighteenth century in India usually have one great gnomon: a triangular wall whose sloping edge points at the pole of the sky, with a curved scale on either side on which its shadow tells the time. The scales of this model carry no marks.'],
      ['The bowl', 'A bowl sunk into a platform is another usual instrument of such observatories: the shadow of a marker hung over its middle falls on lines cut inside, which map the sky upside down.'], ['The ring of pillars', 'Round instruments open to the sky were usually used to read the height and the bearing of a star or of the sun against the pillars and the floor.' + LAND]]);
  } else {
    const r = 4.6 + s * 1.6, hw = 4.2 + s * 1.5, cx = 0, cz = -6, N = 16, pwd = 2 * r * Math.tan(PI / N) + .03, ap = r * Math.cos(PI / N), wall = '#eeeae0', psi = sd * .9, grey = '#5a5f63', dome = (x, y, z, rr, B) => {
      B.lathe(x, y, z, DOME(rr, 1, 0, 10), Q.roof('#f3f1ea'), 24); const d = [Math.sin(psi), Math.cos(psi)], pp = [d[1], -d[0]];
      for (let j = 0; j < 7; j++) { const e0 = .14 + j * .215, e1 = e0 + .215, pt = (e, u) => [x + (rr + .06) * Math.cos(e) * d[0] + u * pp[0], y + (rr + .06) * Math.sin(e), z + (rr + .06) * Math.cos(e) * d[1] + u * pp[1]], w = rr * .15; S.poly([pt(e0, -w), pt(e0, w), pt(e1, w), pt(e1, -w)], '#2a2d30'); }
    }, px = -sd * (r + 10.5);
    g.path([[0, R - 4], [0, cz + r + .4]], 3.2).path([[0, 12], [px, 12], [px, -36], [0, -36], [0, -38.8]], 2.2); for (const q of [-1, 1]) lawn(q * 13.6, 16, 23, 14);
    // the dome: a round room of flat panels that the visitor can enter, with a telescope on its pier
    for (let i = 0; i < N; i++) { const t = i * TAU / N, x = cx + Math.sin(t) * ap, z = cz + Math.cos(t) * ap; if (i) { S.box(x, 0, z, pwd, hw + .32, .36, wall, t); for (const u of [-1, 0, 1]) k.block(x + Math.cos(t) * u * pwd / 3, z - Math.sin(t) * u * pwd / 3, .7, .7, 0, hw); } else S.box(x, 2.7, z, pwd, hw - 2.38, .36, wall, t).box(x, 0, z + .3, pwd + .5, .3, .5, stoneC); }
    S.post(cx, 0, cz, r - .15, .3, '#9a9488', r - .15, N, PI / N + PI / 2).lathe(cx, hw, cz, [[r + .16, 0], [r + .16, .26], [r, .3]], '#d9d4c8', 24, true, false); for (const [w, d] of [[.92, .38], [.7, .7], [.38, .92]]) k.floor(cx, cz, 2 * r * w, 2 * r * d, .3); dome(cx, hw + .3, cz, r, Tw); g.keep(cx, cz, r + 1.5);
    const t = [Math.sin(psi) * .57, .82, Math.cos(psi) * .57], c0 = [cx, 3.2, cz], at = e => [c0[0] + t[0] * e, c0[1] + t[1] * e, c0[2] + t[2] * e], sdw = [Math.cos(psi) * .46, 0, -Math.sin(psi) * .46], off = e => { const q = at(e); return [q[0] + sdw[0], q[1], q[2] + sdw[2]]; };
    S.post(cx, .3, cz, .7, 1.7, '#9a9a96', .5, 10).rod([cx, 1.9, cz], [cx, 3.1, cz], .15, grey, 8).rod(at(-1.9), at(1.9), .33, '#e9e6df', 10).rod(at(1.9), at(2.05), .36, '#3a3d40', 10).rod(at(-1.9), at(-2.2), .2, '#3a3d40', 8, .1).rod(off(-.6), off(.8), .07, grey, 6);
    k.block(cx, cz, 2.4, 2.4, .3, 2.6); k.light(cx, hw - .4, cz, '#ffdcae', 30, 2 * r + 9);
    // a low block beside it, a smaller dome, and the instruments of the garden: a sundial with a blank plate, a louvred box on legs
    const ax = sd * (r + 5.2), F = face(S, ax, cz + 3, 0); S.box(ax, 0, cz, 9, 3.5, 6, wall).box(ax, 0, cz, 9.2, .4, 6.2, stoneC).box(ax, 3.5, cz, 9.8, .24, 6.8, '#d9d4c8'); F.rect(-sd * 2.8, .4, 1, 2.1, WOOD, .04); for (const u of [0, 2.6]) win(F, sd * u, 1.2, 1.5, 1.3, { fr: '#d9d4c8', bars: 1 }); k.block(ax, cz, 9, 6, 0, 3.8); g.keep(ax, cz, 6);
    if (s > .2) { const x = -sd * (r + 6.5), z = cz + 5, r2 = 2.3; S.lathe(x, 0, z, [[r2, 0], [r2, 2.7], [r2 + .1, 2.8]], wall, 16, true, false); dome(x, 2.8, z, r2, S); face(S, x, z + r2, 0).rect(0, 0, .9, 2, WOOD, .06); k.block(x, z, r2 * 1.8, r2 * 1.8, 0, 3); g.keep(x, z, r2 + 1); }
    const dxs = -sd * 6.5, dzs = 9, yd = Q.stand(dxs, dzs, .9, .9, 1, stoneC); S.post(dxs, yd, dzs, .44, .05, '#c9c4b8', .44, 16).slab([[dxs, yd + .05, dzs - .3], [dxs, yd + .05, dzs + .32], [dxs, yd + .42, dzs + .32]], .03, '#8d7a4a');
    const wx = sd * 8.5, wz = 13.6; for (const u of [-1, 1]) for (const v of [-1, 1]) S.box(wx + u * .3, 0, wz + v * .3, .05, 1.25, .05, wt); S.box(wx, 1.25, wz, .75, .7, .75, wt); for (let j = 0; j < 4; j++) face(S, wx, wz + .375, 0).rect(0, 1.35 + j * .14, .6, .03, '#9a9a96', .02); gable(S, wx, 1.95, wz, .75, .75, .18, wt, { ov: .1, th: .04 }); k.block(wx, wz, .8, .8, 0, 2); g.keep(wx, wz, 1.4);
    // a terrace at the back of the hill
    const tz = -42; g.pave(0, tz, 12, 6); for (const [x1, z1, x2, z2] of [[-6, tz - 3, 6, tz - 3], [-6, tz - 3, -6, tz + 3], [6, tz - 3, 6, tz + 3]]) Q.wallLow(x1, z1, x2, z2, stoneC, .55); Q.bench(-3.6, tz + 1.8, PI).bench(3.6, tz + 1.8, PI);
    // a small telescope on a tripod and a mast with wind cups stand on it
    const ux = sd * 2.2, uz = tz - 1.2, vx = -sd * 1.5, vz = tz - 2.4; for (let i = 0; i < 3; i++) S.rod([ux + Math.cos(i * 2.1) * .5, 0, uz + Math.sin(i * 2.1) * .5], [ux, 1.3, uz], .025, '#5a4630', 4); S.rod([ux - sd * .45, 1.1, uz + .35], [ux + sd * .5, 1.75, uz - .4], .07, '#e9e6df', 8).rod([ux + sd * .5, 1.75, uz - .4], [ux + sd * .58, 1.8, uz - .46], .085, '#3a3d40', 8); k.block(ux, uz, .9, .9, 0, 1.8);
    S.post(vx, 0, vz, .06, 2.9, '#8b8982', .04, 6); for (let i = 0; i < 3; i++) { const q = i * 2.094 + .4, ex = vx + Math.cos(q) * .45, ez = vz + Math.sin(q) * .45; S.rod([vx, 2.9, vz], [ex, 2.9, ez], .014, '#55585a', 3).lathe(ex, 2.8, ez, BALL(.1, 4), '#3a3d40', 6); } k.block(vx, vz, .3, .3, 0, 2.9);
    stops = g.stops([g.at(0, zg - 3, 0, cz, hw * .8), g.at(dxs - sd * 2.4, dzs + 6.5, dxs + sd * 4, cz, 2.4), [cx - sd * (r - 1) * .55, cz + (r - 1) * .83, cx, 3.2, cz], g.at(-sd * 1.2, tz + 1.6, sd * 30, tz - 60, 2.2)], g.at(0, zg + 5.5, 0, cz, hw * .8));
    see = g.tell(['The gate', ['The garden', 'Observatories usually keep a few simple instruments out of doors: a sundial, and a white louvred box on legs that shades the thermometers. The dial of this model is blank.'],
      ['Under the dome', 'A telescope usually stands on a heavy pier of its own, apart from the floor, under a dome that turns so that its slit can face any part of the sky. The instrument of this model is a plain shape, not a copy of the one kept here.'], ['The terrace', 'Observatories are usually built on high or dry ground away from the lights and the dust of towns, which is why so many of them look out over open country.' + LAND]]);
  }
  g.trees(old ? 16 : 8, hx + 5, R + 34).birds(4); Q.done();
  return { R, ground: set.ground, ...stops, see, label: 'observatory' };
}

// ---- house: a heritage house, a bungalow, a birthplace, a memorial home ----
// a town house of Rajasthan: a carved front on the street, balconies that hang out over it and a raised seat on each side of the door
function haveli(Q, k, g, P) {
  const { S } = Q, { n, fl, bw, ww, wd, cw, ph, hG, wh, z } = P, { wall, trim, base, dome } = P.col, hh = wh + .9, hd = wd + .6, top = ph + wh, dkc = '#4a3626';
  const M = massing(Q, k, g, { ...P, hd, hh, fw: .5, dw: 2, dh: 2.9, kind: 'c', wall, base }), Fh = M.hf, foot = porch(Q, k, g, M, 2.2, 3, base);
  // a balcony hung on brackets: three small arches under a sloping eave and a curved roof
  const jh = (F, u, v, w) => { F.box(u, v - .22, w + .2, .22, .85, trim).box(u, v, w, 2.15, .7, lt(wall, .1)).box(u, v + 2.15, w + .5, .1, 1, trim); for (const q of [-1, 1]) F.box(u + q * (w / 2 - .2), v - .75, .16, .55, .5, trim); for (let i = -1; i <= 1; i++) F.arch(u + i * w * .3, v + .75, w * .22, 1.1, 'c', dkc, .72); F.rect(u, v + .12, w - .2, .5, dk(wall, .2), .72); const p = F.at(u, 0, .4); S.frust(p[0], v + 2.25, p[2], w + .1, .75, w * .5, .25, .45, dome, F.ry); };
  // a window behind a pierced stone screen
  const jali = (F, u, v, w, h) => { F.arch(u, v, w, h, 'c', dk(wall, .35), .05).box(u, v - .16, w + .4, .14, .2, trim).box(u, v + h + .12, w + .7, .1, .45, trim); for (let i = 1; i < 4; i++) F.rect(u - w / 2 + i * w / 4, v, .05, h * .8, lt(wall, .1), .07); for (let j = 1; j < 4; j++) F.rect(u, v + j * h * .2, w, .05, lt(wall, .1), .07); };
  for (const q of [-1, 1]) Fh.box(q * 1.25, ph, .36, 3.3, .12, trim); Fh.box(0, ph + 3.1, 3, .3, .16, trim); fl === 2 ? jh(Fh, 0, ph + hG + .5, Math.min(2.6, cw - 2.4)) : jali(Fh, 0, ph + 3.7, 1.2, Math.max(.7, hh - 4.6));
  S.box(0, ph + hh - .2, M.zh, cw + .4, .2, hd + .4, trim).box(0, ph + hh, M.zh, cw + .1, .6, hd + .1, wall); for (let i = 0, m = Math.round(cw / .9); i < m; i++) Fh.box((i + .5 - m / 2) * cw / m, ph + hh + .6, .42, .34, .2, trim, -.1);
  for (const q of [-1, 1]) {
    const x = q * M.xw, F = M.wf(q), Fs = M.ws(q), Fb = M.wb(q), ns = Math.max(1, Math.round(wd / 3.6));
    for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * bw; jali(F, u, ph + 1, 1.1, 1.7); if (fl === 2) jh(F, u, ph + hG + .5, 1.9); jali(Fb, u, ph + 1.1, 1, 1.5); if (fl === 2) jali(Fb, u, ph + hG + .9, 1, 1.5); }
    for (let i = 0; i < ns; i++) { const u = (i + .5 - ns / 2) * wd / ns; jali(Fs, u, ph + 1.1, 1, 1.5); if (fl === 2) jali(Fs, u, ph + hG + .9, 1, 1.5); }
    if (fl === 2) S.box(x, ph + hG - .1, M.zw, ww + .16, .2, wd + .16, trim);
    S.box(x, top - .2, M.zw, ww + .4, .2, wd + .4, trim).box(x, top, M.zw, ww + .1, .6, wd + .1, wall); for (let i = 0, m = Math.round(ww / .9), F0 = face(S, x, z, 0); i < m; i++) F0.box((i + .5 - m / 2) * ww / m, top + .6, .42, .34, .2, trim, -.1);
    if (P.s > .4) Q.chhatri(q * (cw / 2 + ww - .8), top + .6, z - .8, .7, trim, dome);
  }
  hallLights(Q, M, 'c', trim);
  return { ...M, foot, fz: z, roofY: ph + hh + .6, top: ph + hh + .9, lookY: ph + wh * .55 };
}
// a town house of the plains: a plain two-storey front on the street, a heavy door in a timber frame, a timber balcony with a small tiled
// roof across the upper floor of the middle part, shuttered windows; a flat roof behind a low parapet or (col.tiled) one hipped roof of tiles
function townhouse(Q, k, g, P) {
  const { S } = Q, { n, fl, bw, ww, wd, cw, ph, hG, hU, wh, z } = P, { wall, trim, base, shut } = P.col, tm = P.col.timber || '#5a4128', rc = Q.roof(P.col.roof), tiled = P.col.tiled, hh = wh + (tiled ? 0 : .5), hd = wd + .6, top = ph + wh, rise = hd / 2 * .42;
  const M = massing(Q, k, g, { ...P, hd, hh, fw: .5, dw: 2.2, dh: 3, kind: 'f', wall, base, smooth: true }), Fh = M.hf, foot = porch(Q, k, g, M, 1.9, 3.2, base), yb = ph + hG, bl = cw - .5, bz = 1;
  for (const q of [-1, 1]) Fh.box(q * 1.27, ph, .34, 3.14, .14, tm); Fh.box(0, ph + 3, 3.1, .3, .18, tm).box(0, ph + 3.3, 3.5, .1, .3, tm);
  if (cw > 7.2) for (const q of [-1, 1]) win(Fh, q * (cw / 4 + .65), ph + 1, .95, 1.9, { fr: trim, sh: shut, bars: 1 });
  if (fl === 2) {   // the balcony: a deck on brackets, posts and a rail, two doors behind it, a lean-to roof of tiles over it
    Fh.box(0, yb - .14, bl, .14, bz, tm); for (let i = 0, m = Math.max(3, Math.round(bl / 1.3)); i <= m; i++) { const u = -bl / 2 + .08 + i * (bl - .16) / m; Fh.box(u, yb - .55, .12, .42, .55, tm).box(u, yb, .1, 2.25, .1, tm, bz - .12); }
    Fh.box(0, yb + .9, bl, .07, .07, tm, bz - .1).box(0, yb + .15, bl, .05, .05, tm, bz - .1).box(0, yb + 2.25, bl, .12, .12, tm, bz - .13); for (let i = 0, m = Math.round(bl / .28); i <= m; i++) Fh.box(-bl / 2 + .1 + i * (bl - .2) / m, yb + .15, .04, .75, .04, tm, bz - .09);
    const a0 = Fh.at(-bl / 2 - .2, yb + 2.3, bz + .25), a1 = Fh.at(bl / 2 + .2, yb + 2.3, bz + .25), b1 = Fh.at(bl / 2 + .2, yb + 2.85, 0), b0 = Fh.at(-bl / 2 - .2, yb + 2.85, 0); S.slab([a0, a1, b1, b0], .08, rc, dk(tm, .1));
    for (const q of [-1, 1]) win(Fh, q * cw * .22, yb + .02, 1, 2.05, { fr: trim, sh: shut, sill: false });
  }
  if (tiled) hip(S, 0, top, M.zh, P.W, hd, rise, rc, .6); else S.box(0, ph + hh - .2, M.zh, cw + .36, .2, hd + .36, trim).box(0, ph + hh, M.zh, cw + .1, .55, hd + .1, wall).box(0, ph + hh + .55, M.zh, cw + .24, .08, hd + .24, trim);
  for (const q of [-1, 1]) {
    const x = q * M.xw, F = M.wf(q), Fs = M.ws(q), Fb = M.wb(q), ns = Math.max(1, Math.round(wd / 3.6));
    for (let f = 0; f < fl; f++) { const v = ph + (f ? hG + .8 : 1); for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * bw; win(F, u, v, 1.05, f ? 1.8 : 2, { fr: trim, sh: shut, bars: 1, hood: f ? tm : false }); win(Fb, u, v, 1, 1.7, { fr: trim }); } for (let i = 0; i < ns; i++) win(Fs, (i + .5 - ns / 2) * wd / ns, v, 1, 1.7, { fr: trim, sh: shut }); }
    if (fl === 2) S.box(x, ph + hG - .1, M.zw, ww + .14, .18, wd + .14, trim);
    if (!tiled) S.box(x, top - .2, M.zw, ww + .36, .2, wd + .36, trim).box(x, top, M.zw, ww + .1, .55, wd + .1, wall).box(x, top + .55, M.zw, ww + .24, .08, wd + .24, trim);
  }
  hallLights(Q, M, 'f', trim);
  return { ...M, foot, fz: z, roofY: tiled ? top + rise : ph + hh + .6, top: tiled ? top + rise : ph + hh + .8, lookY: ph + wh * .55 };
}
LOOKS.haveli = haveli; LOOKS.townhouse = townhouse;
// a well with a pulley on a beam; a court open to the sky inside a ring of tiled roof on timber posts
function well(Q, k, g, x, z, c) {
  const { S, W } = Q; W.lathe(x, 0, z, [[1.15, 0], [1.15, .8], [.85, .8], [.85, .1]], c, 14, true, false); S.post(x, .2, z, .85, .02, '#2f4a52', .85, 14);
  for (const q of [-1, 1]) S.box(x + q * 1.05, 0, z, .14, 2.1, .14, WOOD); S.box(x, 2.1, z, 2.5, .12, .14, WOOD).rod([x, 1.93, z - .1], [x, 1.93, z + .1], .17, IRON, 8).box(x + .17, .95, z, .02, 1, .02, '#b9a67a').lathe(x + .17, .72, z, [[.13, 0], [.17, .28]], '#8d8a80', 8, false, false);
  k.block(x, z, 2.4, 2.4, 0, 1.3); g.keep(x, z, 2.3); return Q;
}
function court(Q, k, g, x, z, wc, tc, rc, rough) {
  const { S, W } = Q, Wl = rough ? W : S, a = 4.3, b = 2, yo = 2.9, yi = 2.2; g.pave(x, z, 2 * a, 2 * a, mix(g.style.pave, '#a08a70', .4)).patch(x, z, 2 * b - .3, 2 * b - .3, '#8f877a', 'pave', Y.path);
  for (let i = 0; i < 4; i++) { const cs = Math.round(Math.cos(i * PI / 2)), sn = Math.round(Math.sin(i * PI / 2)), R2 = (u, v) => [x + u * cs + v * sn, z - u * sn + v * cs];
    S.slab([[...R2(-a, a), yo], [...R2(a, a), yo], [...R2(b, b), yi], [...R2(-b, b), yi]].map(([px, pz, y]) => [px, y, pz]), .08, rc, dk(tc, .1)); const e = R2(0, b), ax = Math.abs(cs) > .5;
    W.box(e[0], 0, e[1], ax ? 2 * b + .3 : .3, .22, ax ? .3 : 2 * b + .3, wc); for (const u of [-b, 0, b]) { const p2 = R2(u, b); S.box(p2[0], 0, p2[1], .16, yi - .05, .16, tc); k.block(p2[0], p2[1], .22, .22, 0, yi); }
    if (i) { const m = R2(0, a), gap = i === 2; for (const q of gap ? [-1, 1] : [0]) { const c2 = R2(q * (a / 2 + .45), a), L = gap ? a - .9 : 2 * a; Wl.box(c2[0], 0, c2[1], ax ? L : .35, 2.85, ax ? .35 : L, wc); k.block(c2[0], c2[1], ax ? L : .4, ax ? .4 : L, 0, 2.9); } } }
  Q.tub(x, 0, z, 1.5); k.block(x, z, .8, .8, 0, 1); g.keep(x, z, a + 1); return Q;
}
const FRONT = { classical: 'Older town houses of Bengal usually have tall louvred shutters, often painted green, which keep out the sun and let the air through, and a columned porch on the street.', haveli: 'Older town houses of Rajasthan and Gujarat often turn a carved front of stone or wood to the street, with balconies that hang out over it, pierced screens in the windows and a raised seat on each side of the door.',
  townhouse: 'Older town houses in much of India often show a plain front to the street: a heavy door in a timber frame, shuttered windows, and on the upper floor a timber balcony that looks down on it.',
  tibetan: MANNER.tibetan, kerala: 'Traditional houses of Kerala usually have steep tiled roofs with deep eaves, timber posts along a verandah with a seat built into it, and rooms set round a small court open to the sky.', hill: 'Houses of the hill stations usually have stone or timber-framed walls, a steep roof of metal sheets or slate, chimneys, and a verandah that faces the view.',
  assam: 'Older houses of the north-east are usually of a light timber frame filled with plastered reed panels under a roof of metal sheets, a way of building that stands up well to heavy rain and to earthquakes.', plain: 'Older bungalows in India often have a deep verandah along the front under a wide tiled roof: a shaded place where much of the day is spent and where visitors are received.' };
function house(k, p, g) {
  const st = g.style, set = g.set, s = g.size, K = st.key, Q = tools(k, g), { S, W, Gl, Au } = Q, sd = g.chance(.5) ? 1 : -1, bare = isBare(set);
  // the form follows the name and the land: a bungalow where the name says so and in the hills, the wet south-west and the north-east; a carved
  // haveli in the maru style only where the name fits one; the columned town house of Bengal; elsewhere a plain town house or a bungalow
  const bung = g.named('bungalow', 'bunglow', 'villa', 'cottage', 'lodge', 'residency', 'kuti', 'kutir'), town = g.named('haveli', 'kothi', 'delo', 'birthplace', 'birth place', 'ancestral') || /(?:wada|vada)\b/i.test(g.row.name), hill = hilly(set);
  const look = K === 'tibetan' ? 'tibetan' : bung || hill || K === 'kerala' || K === 'assam' || K === 'himalaya' ? 'pitched' : K === 'bengal' ? 'classical' : K === 'maru' ? (g.named('haveli', 'delo', 'kothi') ? 'haveli' : 'townhouse') : town || g.chance(.5) ? 'townhouse' : 'pitched';
  const col = colours(g, look === 'haveli' ? 'saracenic' : look === 'townhouse' ? 'pitched' : look), two = look === 'pitched' ? s > .35 : look === 'townhouse' ? true : look === 'tibetan' ? s > .3 : s > .15 || g.chance(.6), kind = look !== 'pitched' ? look : K === 'assam' ? 'assam' : hill || K === 'himalaya' ? 'hill' : K === 'kerala' && !bung ? 'kerala' : 'plain';
  if (kind === 'plain' && g.chance(.45)) col.gab = 1;   // the bungalow of the plains: hipped, or gabled at its ends
  if (look === 'townhouse' && g.chance(K === 'maru' ? .35 : .6)) col.tiled = 1;   // the town house: a flat roof behind a parapet, or one hipped roof of tiles
  const P0 = plan(g, { n: s > .55 ? 2 : 1, fl: two ? 2 : 1, cw: 6.4 + s * 1.6, wd: 7.6 + s, hG: 3.7, hU: 3.3, ph: look === 'pitched' ? .55 : .7, vd: look === 'pitched' ? 2.4 : 0, pj: 2.3, flat: 1, back: 1 }), Wd = P0.W, D0 = clamp(Wd * .8, 12, 20), z = Math.round((P0.wd + 13 - D0) / 2), M = LOOKS[look](Q, k, g, { ...P0, z, col }), { cw, hd, ph } = M, zb = M.z1, zs = M.foot, zg = Math.max(z + D0, zs + 6.5), hx = Wd / 2 + 7, R = 58, run = ph * 1.55, gw = 4.8, zy = zb - 18;
  const green = g.snow ? set.grass : mix(set.grass, '#5f9a3c', set.dry ? .15 : .4), stoneC = mix(st.stone, STONE, .5), px = sd * (Wd / 2 + 2.8), zf = zb - .25 - run, a = M.a, y0 = ph + .04;
  // a low wall round the plot with a gate, a path to the steps and round one side to the yard behind
  g.path([[0, R - 4], [0, zs - .2]], 2.2).path([[0, zs + 1.2], [px, zs + 1.2], [px, zf - 1.4], [0, zf - 1.4]], 1.6).pave(0, zg, gw, 2.6); Q.gate(0, zg, gw, col.base, 1.8);
  for (const q of [-1, 1]) { Q.wallLow(q * (gw / 2 + .9), zg, q * hx, zg, col.base, 1).wallLow(q * hx, zg, q * hx, zy, col.base, 1); bare ? g.patch(q * (hx / 2 + .4), (zs + zg) / 2, hx - 2.8, zg - zs - 2.4, mix(set.ground, '#b9ad95', .5)) : g.lawn(q * (hx / 2 + .4), (zs + zg) / 2, hx - 2.8, zg - zs - 2.4, green); if (!bare) Q.bed(q * M.xw, M.fz + 1.2, P0.ww - .8, 1, 6); Q.tub(q * 1.75, ph, M.z0 + .55, 1); }
  Q.wallLow(-hx, zy, hx, zy, col.base, 1).lamp(-sd * (Wd / 2 + 1.3), zs + 2.6, 3.2).bench(-sd * (hx - 3.2), zs + 3.4, sd * PI / 2); if (Q.tall) Q.treeSeat(sd * (hx - 4.2), Math.min(zg - 3.6, zs + 5.5), stoneC, 1.7, 1.1);
  // the front room: a cot, a table and chairs, a cupboard, a trunk, a shelf of brass pots; the walls are bare
  const cot = -sd * (a - .75), tb = sd * (a - 1.15), zr = M.zh, wd2 = '#6b4a30';
  S.box(0, y0, zr, 1.9, .012, Math.min(3, hd - 2.6), '#8a3f33').box(0, y0 + .004, zr, 1.6, .012, Math.min(3, hd - 2.6) - .3, '#b98f55');
  S.box(cot, y0 + .4, zr - .5, .95, .09, 1.95, '#d9c9a3').box(cot, y0 + .49, zr - 1.25, .7, .1, .36, '#e9e2d0'); for (const u of [-1, 1]) for (const v of [-1, 1]) S.box(cot + u * .43, y0, zr - .5 + v * .93, .08, .5, .08, wd2); k.block(cot, zr - .5, .95, 1.95, ph, ph + .7);
  S.post(tb, y0 + .7, zr - .2, .5, .05, wd2, .5, 12).post(tb, y0, zr - .2, .07, .7, wd2, .05, 6).post(tb, y0, zr - .2, .26, .04, wd2, .2, 8).lathe(tb, y0 + .75, zr - .2, VASE(.3), '#a8583c', 8); for (const v of [-1, 1]) S.box(tb, y0 + .42, zr - .2 + v * .85, .42, .05, .42, wd2).box(tb, y0, zr - .2 + v * .85, .38, .42, .38, dk(wd2, .25)).box(tb, y0 + .47, zr - .2 + v * 1.04, .42, .5, .05, wd2); k.block(tb, zr - .2, 1, 2.3, ph, ph + .9);
  S.box(-sd * (a - .5), y0, M.zi1 + .35, .95, 1.9, .5, dk(wd2, .15)).box(-sd * (a - .5), y0 + 1.9, M.zi1 + .35, 1.05, .06, .58, dk(wd2, .35)).box(sd * (a - .6), y0, M.zi1 + .32, .9, .42, .5, '#4f5f4a').box(sd * (a - .6), y0 + .42, M.zi1 + .32, .94, .04, .54, '#3a4636'); k.block(-sd * (a - .5), M.zi1 + .35, .95, .5, ph, ph + 2); k.block(sd * (a - .6), M.zi1 + .32, .9, .5, ph, ph + .5);
  const Fw = face(S, -sd * a, zr - .5, sd * PI / 2); Fw.box(0, ph + 1.55, 1.3, .05, .24, wd2); for (let i = -1; i <= 1; i++) { const pt = Fw.at(i * .4, 0, .13); Au.lathe(pt[0], ph + 1.6, pt[2], i ? BOWL(.26) : JAR(.3), '#c9a24a', 8, false, !!i); }
  S.box(0, ph + M.hi - .9, zr, .02, .9, .02, IRON); Gl.lathe(0, ph + M.hi - 1.22, zr, [[.1, 0], [.15, .16], [.1, .32]], '#ffe2a6', 6);
  if (col.chim) { const F = face(S, -sd * a, zr + 1.35, sd * PI / 2); F.box(0, ph, 1.5, 1.25, .28, stoneC).box(0, ph + 1.25, 1.8, .1, .36, wd2).rect(0, ph + .1, .8, .8, '#1d1b1a', .29); face(Gl, -sd * a, zr + 1.35, sd * PI / 2).rect(0, ph + .12, .5, .16, '#ff9a4a', .3); }
  // behind: steps down from the back door to a yard with a well; in Kerala a court open to the sky comes first
  g.steps(0, zf, 2.2, 0, ph, 'N', col.base); const ker = kind === 'kerala', zc = zf - 6.3, wx = sd * (ker ? 5.6 : 4.4), wz = ker ? zy + 3.6 : zf - 6.5;
  if (ker) court(Q, k, g, 0, zc, col.wall, col.timber, Q.roof(col.roof), col.rough); else { g.pave(0, zf - 2.6, 5, 3.2); S.box(-sd * 3.6, 0, zf - 4.6, 1.6, .16, 1.1, stoneC); if (Q.tall) for (const q of [-1, 1]) g.plant(Q.tall, q * (hx - 2.6), zy + 3, 1); if (!bare) Q.bed(-sd * (hx - 3.4), zf - 9, 3.6, 4.2, 12); }
  well(Q, k, g, wx, wz, stoneC); g.path([[0, ker ? zc - 4.3 : zf - 4.2], [0, wz - .2], [wx - sd * 1.6, wz - .2]], 1.4); Q.bench(-sd * 2.2, zy + 1.5, 0);
  // a shed with a lean-to roof in a back corner of the yard
  const hxs = -sd * (hx - 2.6), hzs = zy + 2.4; S.box(hxs, 0, hzs, 3.4, 2.2, 2.8, col.wall).slab([[hxs - 2, 2.1, hzs + 1.9], [hxs + 2, 2.1, hzs + 1.9], [hxs + 2, 2.75, hzs - 1.6], [hxs - 2, 2.75, hzs - 1.6]], .08, Q.roof(col.roof)); face(S, hxs, hzs + 1.4, 0).rect(sd * .6, 0, .85, 1.8, WOOD, .04); k.block(hxs, hzs, 3.4, 2.8, 0, 2.6); g.keep(hxs, hzs, 3);
  g.trees(22 + Math.round(s * 10), hx + 4, R + 34).scatter('bush', 8, hx + 2, R - 2).birds(4);
  Q.done();
  return {
    R, ground: set.ground,
    ...g.stops([g.at(0, zg - 2.2, 0, z, M.lookY), g.at(-sd * (hx - 2.4), zs + 5.6, sd * 1.5, z, M.lookY * .9), [sd * .5, M.zi0 - .95, -sd * (a - .8), ph + 1.05, M.zi1 + .5], ker ? g.at(-sd * 3.3, zc + 1, sd * 2.5, zc + .4, 1.2) : g.at(-sd * 2.4, zf - 10.5, sd * 2.4, zb, 1.9)], g.at(0, zg + 5, 0, z, M.lookY)),
    see: g.tell(['The gate', ['The front', FRONT[kind]],
      ['The front room', 'The front room of such a house was usually where visitors were received. The furniture of this model is of a plain and common kind, and its walls are bare: this map does not know what the real rooms hold.'],
      [ker ? 'The court' : 'The yard behind', (ker ? 'A court open to the sky in the middle of the house usually brought light, air and rainwater into it; a well and the kitchen garden lay beyond.' : 'A well, a washing stone, a shed and a few fruit trees usually stood behind a house of this kind.') + LAND]])
  };
}

// ---- museum:science: a science centre, a planetarium ----
// the pieces of a science park: a model rocket on a pad, a parabolic dish, swings of unequal length, a lever on its fulcrum, a sundial.
// None carries a mark, a number or a name.
function rocket(Q, k, g, x, z, h) {
  const { S } = Q, y = Q.stand(x, z, 2.8, 2.8, .5, '#9a958a'), r = h * .07, w = '#f1efe9', d = '#3a3d3e', yb = y + .55;
  S.post(x, y, z, r * .95, .55, d, r * .6, 10).post(x, yb, z, r, h * .7, w, r, 14).post(x, yb + h * .42, z, r * 1.03, h * .04, d, r * 1.03, 14).lathe(x, yb + h * .7, z, [[r, 0], [r * .82, h * .09], [r * .48, h * .19], [.001, h * .27]], '#b5402f', 14);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, cx = Math.cos(a), cz = Math.sin(a), pt = (u, e) => [x + cx * u, yb + e, z + cz * u]; S.slab([pt(r * .9, .1), pt(r * 2.6, 0), pt(r * 2.6, .5), pt(r * .9, h * .2)], .07, d); }
  S.box(x - 1.15, y, z - 1.15, .14, h * .6, .14, '#8b8982').rod([x - 1.15, y + h * .55, z - 1.15], [x - r * .7, y + h * .55, z - r * .7], .04, '#8b8982', 4);
  k.block(x, z, 2.9, 2.9, 0, h); g.keep(x, z, 3); return Q;
}
function dish(Q, k, g, x, z, ry, r = 1.45) {
  const { S, Tw } = Q, G = new T.LatheGeometry([[.06, 0], [.4, .035], [.8, .14], [1.1, .27], [1.4, .44]].map(([a, b]) => new T.Vector2(a * r / 1.4, b * r / 1.4)), 16); G.rotateX(PI / 2 - .1);
  const fx = Math.sin(ry), fz = Math.cos(ry), yc = r + .8, c = '#6f7478', bx = x - fx * .3, bz = z - fz * .3, f = r * .95;
  Tw.geo(G, x, yc, z, '#d9d6cc', ry); S.post(bx, 0, bz, .15, yc, c, .09, 8).box(bx, 0, bz, 1.1, .12, 1.1, '#8b8982').rod([bx, yc, bz], [x + fx * .02, yc, z + fz * .02], .08, c, 6);
  S.rod([x, yc, z], [x + fx * f, yc + f * .1, z + fz * f], .025, c, 4).geo(new T.TorusGeometry(.15, .028, 5, 12), x + fx * f, yc + f * .1, z + fz * f, c, ry);
  k.block(x, z, 1.6, 1.6, 0, yc + r); g.keep(x, z, r + 1.2); return Q;
}
function swings(Q, k, g, x, z, c) {
  const { S } = Q, h = 2.9, L = 2.6; for (const q of [-1, 1]) for (const b of [-1, 1]) S.rod([x + q * L, 0, z + b * 1.05], [x + q * L, h, z], .05, c, 6); S.rod([x - L - .15, h, z], [x + L + .15, h, z], .055, c, 6);
  for (const [u, len] of [[-1.6, 2.25], [0, 1.75], [1.6, 1.25]]) { for (const w of [-.22, .22]) S.rod([x + u + w, h, z], [x + u + w, h - len, z], .012, '#55585a', 4); S.box(x + u, h - len - .04, z, .56, .05, .22, '#7a5a3c'); }
  k.block(x, z, 2 * L + .3, 2.2, 0, h); g.keep(x, z, L + 1.2); return Q;
}
function lever(Q, k, g, x, z, c) {
  const { S } = Q; S.frust(x, 0, z, 1, .6, .14, .6, .78, '#8b8982').rod([x - 2.5, .36, z], [x + 1.4, 1.02, z], .06, c, 6).box(x - 2.4, .38, z, .5, .06, .36, '#7a5a3c').box(x + 1.3, 1.04, z, .5, .06, .36, '#7a5a3c').box(x + 1.3, .5, z, .46, .46, .46, '#55585a').rod([x + 1.3, .96, z], [x + 1.3, 1.02, z], .02, '#55585a', 4);
  k.block(x - .5, z, 4.1, .8, 0, 1.2); g.keep(x - .5, z, 2.8); return Q;
}
function sundial(Q, k, g, x, z, c) {
  const { S, W } = Q; W.lathe(x, 0, z, [[1.7, 0], [1.7, .5], [1.55, .56]], c, 16, true); S.post(x, .56, z, 1.45, .03, '#e9e2cf', 1.45, 16);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; S.box(x + Math.cos(a) * 1.18, .59, z + Math.sin(a) * 1.18, .3, .012, .05, '#4a4038', -a); }
  S.slab([[x + .04, .59, z + 1.05], [x + .04, .59, z - 1.05], [x + .04, 1.8, z - 1.05]], .08, '#b9a67a'); k.block(x, z, 3.2, 3.2, 0, 1.3); g.keep(x, z, 2.6); return Q;
}
// a desk with something to try on it: gears, hanging balls, a sun with its planets, a prism
function desk(Q, k, x, y, z, q, kind, c) {
  const { S, Au } = Q, yt = y + .85, st = '#8a8f92'; S.box(x, y, z, .7, .8, 1.3, c).box(x, y + .8, z, .82, .05, 1.42, '#3a3d3e');
  if (kind === 0) { S.box(x + q * .3, yt, z, .05, .9, 1.1, '#e6dfcc').rod([x + q * .26, yt + .5, z - .2], [x + q * .18, yt + .5, z - .2], .3, '#b08d3c', 12).rod([x + q * .26, yt + .38, z + .27], [x + q * .18, yt + .38, z + .27], .2, st, 10); }
  else if (kind === 1) { for (const u of [-.4, .4]) for (const v of [-.14, .14]) S.box(x + v, yt, z + u, .03, .6, .03, st); for (const v of [-.14, .14]) S.box(x + v, yt + .6, z, .03, .03, .83, st); for (let i = -2; i <= 2; i++) { S.lathe(x, yt + .14, z + i * .13, BALL(.062, 4), st, 6); for (const v of [-.14, .14]) S.rod([x + v, yt + .6, z + i * .13], [x, yt + .26, z + i * .13], .006, '#55585a', 3); } }
  else if (kind === 2) { Au.lathe(x, yt + .3, z, BALL(.13, 5), '#e0b64a', 8); S.post(x, yt, z, .03, .34, st, .03, 5); for (const [d, a, r2, cc] of [[.26, .5, .04, '#b5623f'], [.42, 2.4, .055, '#5f7f8f'], [.58, 4.1, .05, '#8a9a5b']]) { const px = x + Math.cos(a) * d * .55, pz = z + Math.sin(a) * d; S.rod([x, yt + .36, z], [px, yt + .36, pz], .008, st, 3).lathe(px, yt + .36 - r2, pz, BALL(r2, 4), cc, 6); } }
  else { S.box(x, yt, z, .3, .06, .5, '#e6dfcc').prism(x, yt + .06, z, .3, .34, .3, '#a9c8d6', false).box(x, yt, z - .5, .2, .3, .12, st).rod([x, yt + .22, z - .44], [x, yt + .22, z - .2], .012, '#f4e9a8', 3); }
  k.block(x, z, .82, 1.42, y, y + 1.5);
}
// a round hall under a dome: fins round the drum; three blocks stand for the round wall
function roundHall(Q, k, g, x, z, rd, hdm, wall, trim, dome, joined) {
  const { S } = Q; S.lathe(x, 0, z, [[rd, 0], [rd, hdm], [rd + .3, hdm], [rd + .3, hdm + .34], [rd - .1, hdm + .34]], wall, 28, true, false).lathe(x, hdm + .34, z, DOME(rd - .1, 1, 0, 8), dome, 28).post(x, hdm + .34 + rd - .14, z, .55, .3, trim, .35, 10);
  S.lathe(x, 0, z, [[rd + .16, 0], [rd + .16, .9], [rd, .95]], dk(wall, .22), 28, true, false);
  for (let i = 0, m = Math.round(rd * 1.9); i < m; i++) { const a = (i + .5) / m * TAU; if (joined && Math.sin(a) > .8) continue; S.box(x + Math.cos(a) * (rd + .06), 0, z + Math.sin(a) * (rd + .06), .42, hdm, .2, trim, PI / 2 - a); }
  for (const [w, d] of [[2, .9], [.9, 2], [1.5, 1.5]]) k.block(x, z, rd * w, rd * d, 0, hdm + rd); g.keep(x, z, rd + 1.5); return Q;
}
const SCI = ['science', 'sciences', 'scientific', 'planetarium', 'planetaria', 'taramandal', 'technology', 'technological', 'space', 'vigyan', 'astronomy', 'invention', 'inventions'];
function science(k, p, g) {
  // the list makes a museum a science centre when its description mentions science anywhere, even in passing: where neither the name nor
  // the opening words of the description do, the row is an ordinary museum and is built and labelled as one
  if (!g.named(...SCI) && !g.opens(...SCI)) return { label: 'museum', ...museum(k, p, g) };
  const st = g.style, set = g.set, s = g.size, Q = tools(k, g), { S, W, Gl, Au } = Q, sd = g.chance(.5) ? 1 : -1, sp = g.chance(.5) ? 1 : -1, bare = isBare(set), col = colours(g, 'modern'), plm = g.named('planetarium', 'planetaria', 'taramandal'), air = !plm && g.chance(.35), flip = g.chance(.5) ? 1 : -1;
  const P0 = plan(g, { n: plm ? 1 : 1 + Math.round(s * 2), fl: 1, cw: 9.4 + s * 3, wd: 9 }), Wd = P0.W, rd = plm ? 7.5 + s * 3.5 : 5 + s * 2.5, D0 = clamp(Wd * .8, 22, 32), z = Math.round((P0.wd + 24.5 - D0) / 2), M = modern(Q, k, g, { ...P0, z, col }), { cw, hd, ph, wd } = M;
  const zb = z - wd, zs = M.foot, zg = Math.max(z + D0, zs + 16), pw = 3.2 + s * 1.2, hx = plm ? Wd / 2 + 17 : Wd / 2 + Math.max(10, 2 * rd + 6.5), R = clamp(Math.max(62, hx + 26, zg + 20), 62, 100);
  const green = g.snow ? set.grass : mix(set.grass, '#5f9a3c', set.dry ? .15 : .4), stoneC = mix(st.stone, STONE, .5), sx = sd * (Wd / 2 + 4.6), zc = zs + 1.4, lz0 = zs + 2.9, lz1 = zg - 1.2, lw = hx - 1.6 - pw / 2 - 1, lx = pw / 2 + 1 + lw / 2, lzc = (lz0 + lz1) / 2, D = lz1 - lz0;
  // the round hall: behind the entrance when the place is named a planetarium, beside the block otherwise
  const xd = plm ? 0 : sd * (Wd / 2 + 1.8 + rd), zdm = plm ? M.z1 - rd + .2 : z - wd / 2 - 1, hdm = plm ? ph + M.hh + 2.8 : 4.4 + s * 1.2, vx = sd * (Wd / 2 + 14), vz = zb - 3;
  roundHall(Q, k, g, xd, zdm, rd, hdm, col.wall, col.trim, '#f4f2ec', plm);
  g.path([[0, R - 4], [0, zs - .2]], pw).path([[-sd * (Wd / 2 + 4.6), zc], [sd * Math.max(Wd / 2 + 4.6, Math.abs(xd) + 1.2), zc]], 2.2);
  if (plm) g.path([[sx, zc], [sx, vz], [vx, vz]], 2.2);
  else { const zp = zdm + rd; S.box(sd * (Wd / 2 + 1.4), 0, zdm + 1, 3.4, 3.2, 3.6, col.wall).box(sd * (Wd / 2 + 1.4), 3.2, zdm + 1, 3.6, .2, 3.9, col.trim); k.block(sd * (Wd / 2 + 1.4), zdm + 1, 3.4, 3.6, 0, 3.4);
    S.box(xd, 0, zp + .6, 4.2, 3.3, 2.2, col.wall).box(xd, 3.3, zp + 1.3, 5.2, .18, 3.8, col.trim); const F = face(S, xd, zp + 1.7, 0); F.rect(0, .12, 2.6, 2.6, GLASS, .04).rect(0, .12, .07, 2.6, col.trim, .06).rect(0, 2.72, 2.8, .1, col.trim, .06); for (const q of [-1, 1]) { F.rect(q * 1.35, .12, .1, 2.7, col.trim, .06); S.post(xd + q * 2.3, 0, zp + 2.9, .08, 3.3, col.shut, .08, 8); k.block(xd + q * 2.3, zp + 2.9, .25, .25, 0, 3.3); }
    k.block(xd, zp + .6, 4.2, 2.2, 0, 3.4); g.pave(xd, zp + 2.6, 6, 2.8).path([[xd, zc], [xd, zp + 3.4]], 2.6); }
  compound(Q, k, g, { zg, zback: Math.min(zb - 16, zdm - rd - 8), hx, pw, base: col.base });
  for (const q of [-1, 1]) { bare ? g.patch(q * lx, lzc, lw, D, mix(set.ground, '#b9ad95', .5)) : g.lawn(q * lx, lzc, lw, D, green); Q.hedge(q * (pw / 2 + 1), lz0 + .4, q * (pw / 2 + 1), lz1 - 3.4, .5, .6).lamp(q * (pw / 2 + .5), zg - 2.6).lamp(q * (cw / 2 + 2), zc + 1.8).bench(q * (cw / 2 + 3.4), lz0 + .7, 0); }
  Q.board(-sd * (Wd / 2 + 2.4), zc + 2, 0);
  // the science park on the two lawns, laid out by the seed apart from the side of the round hall: two dishes face each other across the
  // path; a model rocket, or with the seed an aircraft on a stand, is the tall piece; swings, a lever and a sundial stand on either side
  const X = (q, f) => q * sp * (pw / 2 + 1 + lw * f), tc = g.pick(['#b5623f', '#3f6b8a', '#c9a23a']), rx = X(-1, .6), rz = lz0 + Math.max(3, D * .26), rh = 6.5 + s * 3;
  if (air) aircraft(Q, k, g, rx, rz + .6, sp * .7, .8, 0, 3.1); else rocket(Q, k, g, rx, rz, rh);
  for (const q of [-1, 1]) dish(Q, k, g, X(q, .74), lzc + 2.4, -q * sp * PI / 2); swings(Q, k, g, X(-flip, flip > 0 ? .3 : .36), flip > 0 ? lz1 - 5.9 : lz1 - 4.6, tc); lever(Q, k, g, X(flip, flip > 0 ? .36 : .3), flip > 0 ? lz1 - 3.2 : lz1 - 5.4, tc); sundial(Q, k, g, X(1, .22), lz0 + Math.max(2.8, D * .24), stoneC);
  // inside the hall: a long pendulum over a ring of pegs, desks with things to try, a globe
  const a = M.a, y0 = ph + .04, nc = Math.max(1, Math.floor((hd - 3.6) / 2.4)), dz = (hd - 3.6) / nc, zm = M.zh - .2, Fb = face(S, 0, M.zi1, 0), gx = plm ? -sd * a * .56 : 0, gz = M.zi1 + 1.3;
  for (const q of [-1, 1]) for (let i = 0; i < nc; i++) { desk(Q, k, q * (a - .6), y0, M.z1 + 2.8 + (i + .5) * dz, q, (i * 2 + (q > 0 ? 1 : 0)) % 4, i % 2 ? col.accent : lt(col.accent, .2)); face(S, q * a, M.zh, -q * PI / 2).rect((i + .5 - nc / 2) * dz * q - q * .2, ph + 1.85, 1.5, 1, '#3a2c20', .03).rect((i + .5 - nc / 2) * dz * q - q * .2, ph + 1.92, 1.36, .86, g.pick(['#5f7f8f', '#c9a36a', '#8a9a5b', '#b5623f']), .05); }
  if (hd > 8.4) { const ring = new T.TorusGeometry(1.75, .022, 5, 24); ring.rotateX(PI / 2); S.post(0, y0, zm, 1.5, .1, '#d9d2c0', 1.5, 20).geo(ring, 0, y0 + .85, zm, '#7a2f2f').rod([0, ph + M.hi, zm], [.45, y0 + 1.02, zm + .15], .012, '#55585a', 4);
    for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; S.post(Math.cos(q) * 1.28, y0 + .1, zm + Math.sin(q) * 1.28, .03, .16, '#7a2f2f', .03, 5); if (i % 2 === 0) S.post(Math.cos(q) * 1.75, y0, zm + Math.sin(q) * 1.75, .03, .87, '#b08d3c', .03, 6); }
    Au.lathe(.45, y0 + .74, zm + .15, [[.001, 0], [.13, .1], [.16, .22], [.05, .3]], '#c9a24a', 10); k.block(0, zm, 3.4, 3.4, ph, ph + 1.2); }
  S.post(gx, y0, gz, .5, .9, WOOD, .34, 8).lathe(gx, y0 + .98, gz, BALL(.62, 8), '#3f6f9a', 14).geo(new T.TorusGeometry(.7, .025, 5, 20), gx, y0 + 1.6, gz, '#b08d3c', .5).rod([gx - .2, y0 + .9, gz], [gx + .2, y0 + 2.3, gz], .02, '#b08d3c', 4); k.block(gx, gz, 1.3, 1.3, ph, ph + 2.2);
  for (const q of [-1, 1]) { S.box(q * a * .4, ph + M.hi - 1.3, M.zh + 2.2, .03, 1.3, .03, IRON); Gl.lathe(q * a * .4, ph + M.hi - 1.62, M.zh + 2.2, BALL(.2), '#ffe9b8', 8); }
  if (plm) Fb.rect(0, ph + .04, 2.3, 2.8, '#4a3626', .03).rect(0, ph + .04, .05, 2.8, '#2a2019', .05).box(0, ph + 2.84, 2.7, .16, .1, col.trim);
  if (Q.tall) for (const q of [-1, 1]) g.plant(Q.tall, q * (hx - 5), zb - 6, 1.1);
  g.trees(18 + Math.round(s * 14), hx + 4, R + 34).scatter('bush', 8, hx + 2, R - 2).birds(5);
  Q.done();
  return {
    R, ground: set.ground, ...(plm ? { label: 'planetarium' } : {}),
    ...g.stops([g.at(0, zg - 3, plm ? 0 : sd * 3, z, plm ? hdm * .7 : M.lookY), g.at(-sp * (pw / 2 - .4), Math.min(lz1 - 4.8, rz + 9), rx, rz, air ? 2.7 : rh * .45), [0, M.zi0 - 1.3, 0, ph + 1.5, M.z1],
      plm ? g.at(vx, vz, 0, zdm, hdm) : g.at(xd + sd * 2, zc + 2.6, xd, zdm, hdm * .9)], g.at(plm ? 0 : -sd * 1.3, zg + 5.5, plm ? 0 : sd * 3.5, z, plm ? hdm * .7 : M.lookY)),
    see: g.tell(['The gate', ['The science park', 'Science centres in India usually keep a park of working exhibits out of doors: a pair of dishes that carry a whisper across a lawn, swings and levers that show how forces work, a sundial, and often a model rocket' + (air ? ' or, at some, an aircraft on a stand' : '') + '. The pieces of this model are plain shapes, not copies of anything kept here.'],
      ['The hall', 'The halls of a science centre are usually filled with things to try by hand rather than to look at through glass. A long pendulum is a common centrepiece: the slow turning of its swing during the day shows that the Earth rotates.'],
      ['The dome', (plm ? 'A planetarium projects the night sky onto the inside of a dome, usually from a projector in the middle of a round hall with reclining seats.' : 'Many science centres have a round hall under a dome beside the galleries, where the night sky is projected onto the inside of the dome.') + ' The dome of this model is closed: this map does not know what is shown here.' + LAND]])
  };
}

// ---- station: a railway station on a branch or a hill line ----
// a water column for steam locomotives (its arm lies along the track towards q), a signal with one arm, a footbridge of iron lattice
function waterColumn(Q, k, x, z, q, c) {
  const { S } = Q; S.post(x, 0, z, .3, .3, c, .2, 8).post(x, .3, z, .14, 3, c, .11, 8).post(x, 3.3, z, .19, .16, c, .19, 8).rod([x, 3.38, z], [x + q * 1.9, 3.38, z], .085, c, 6).rod([x, 2.3, z], [x + q * 1.15, 3.3, z], .028, c, 4).rod([x + q * 1.9, 3.36, z], [x + q * 1.96, 2.2, z], .1, '#5a4a3a', 6, .07).post(x, 1.1, z + .2, .1, .04, '#a3322a', .1, 6);
  k.block(x, z, .5, .5, 0, 3.4); return Q;
}
function semaphore(Q, k, x, z, q) {   // the arm stands out across the line (towards q along z), as a driver sees it
  const { S, Gl } = Q, c = '#e9e6dc', d = '#55585a'; S.box(x, 0, z, .5, .2, .5, '#8b8982').post(x, .2, z, .15, 6.2, c, .085, 6).lathe(x, 6.4, z, [[.11, 0], [.03, .3], [.001, .5]], '#a3322a', 6);
  S.box(x + .1, 5.5, z + q * .78, .04, .28, 1.5, '#a3322a').box(x + .125, 5.5, z + q * 1.22, .02, .28, .16, '#f1ece0').box(x + .075, 5.5, z + q * 1.22, .02, .28, .16, '#26282a').box(x + .1, 5.42, z - q * .12, .05, .44, .32, '#26282a'); Gl.box(x + .13, 5.52, z - q * .12, .02, .14, .14, '#d94a3a');
  for (const u of [-.16, .16]) S.rod([x - .42, 0, z + u], [x - .16, 5.5, z + u], .018, d, 4); for (let i = 1; i < 14; i++) S.box(x - .42 + i * .0185, i * .39, z, .02, .02, .32, d);
  k.block(x - .15, z, .8, .5, 0, 6); return Q;
}
// the deck runs along z from z0 (over the platform, whose floor is at yN) to z1 (on the ground beyond the tracks); a flight of steps
// leads down from each end towards sd; zl is where the legs between the tracks stand
function footbridge(Q, k, g, xb, z0, z1, sd, yN, c, base, zl) {
  const { S } = Q, h = 4.4, w = 1.9, zc = (z0 + z1) / 2, L = z1 - z0, dir = sd > 0 ? 'E' : 'W', sw = 1.7;
  S.box(xb, h - .18, zc, w, .18, L, '#5a5f62'); k.floor(xb, zc, w, L, h);
  for (const q of [-1, 1]) { const x = xb + q * (w / 2 - .04), a = q === sd ? z0 + sw : z0, b = q === sd ? z1 - sw : z1, m = Math.max(1, Math.round((b - a) / 1.5)), dz = (b - a) / m;
    S.box(x, h + 1.05, (a + b) / 2, .07, .07, b - a, c).box(x, h, (a + b) / 2, .07, .07, b - a, c);
    for (let i = 0; i <= m; i++) { const zz = a + i * dz; S.box(x, h, zz, .06, 1.1, .06, c); if (i < m) S.rod([x, h + .06, zz], [x, h + 1.05, zz + dz], .02, c, 4).rod([x, h + 1.05, zz], [x, h + .06, zz + dz], .02, c, 4); } }
  for (const zz of [z0, z1]) S.box(xb, h + 1.05, zz, w, .07, .07, c).box(xb, h + .5, zz, w, .05, .05, c);
  const rN = g.steps(xb + sd * (w / 2 + (h - yN) * 1.55), z0 + sw / 2, sw, yN, h, dir, base), rS = g.steps(xb + sd * (w / 2 + h * 1.55), z1 - sw / 2, sw, 0, h, dir, base);
  for (const [zz, y0, run] of [[z0 + sw / 2, yN, rN], [z1 - sw / 2, 0, rS]]) for (const e of [-1, 1]) S.rod([xb + sd * (w / 2 + run), y0 + .95, zz + e * (sw / 2 - .05)], [xb + sd * w / 2, h + 1.05, zz + e * (sw / 2 - .05)], .03, c, 4).box(xb + sd * (w / 2 + run), y0, zz + e * (sw / 2 - .05), .07, 1, .07, c);
  for (const [dx, zz] of [[-sd * .8, z0 + .3], [-sd * .8, z1 - .3], [-.8, zl], [.8, zl]]) { S.box(xb + dx, 0, zz, .14, h - .18, .14, c); k.block(xb + dx, zz, .22, .22, 0, h - .2); }
  g.keep(xb, zc, L / 2 + 1).keep(xb + sd * 4.5, z1 - sw / 2, 5); return Q;
}
// a sheet of ground over the points xs by zs (both ascending) at the heights f(x, z), smooth-shaded: for a mound of this model's own making
function sheet(xs, zs, f) { const G = new T.PlaneGeometry(1, 1, xs.length - 1, zs.length - 1), P = G.attributes.position; let i = 0; for (const z of zs) for (const x of xs) P.setXYZ(i++, x, f(x, z), z); G.computeVertexNormals(); return G; }
// A tunnel on a hill line: no station at all. The single line runs up a short cutting to a stone portal, through a spur of the hill and
// out on the far side. The spur is a mound of this model's own making on the level site, and the visitor can walk through the bore.
function tunnel(k, p, g) {
  const st = g.style, set = g.set, Q = tools(k, g), { S, W, Gd, Tw } = Q, sd = g.chance(.5) ? 1 : -1, R = 70, zN = -4, zP = -13, zQ = -35, zF = -44, H = 10.5, bw = 2.25, bh = 5.1, XE = R + 26, Lb = zP - zQ, zc = (zP + zQ) / 2;
  const stoneC = mix(st.stone, '#8a8172', .55), pale = lt(stoneC, .16), soot = '#55504a', earth = g.white(mix(set.grass, set.ground, .45)), o1 = g.r() * 6, o2 = g.r() * 6, sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const hump = (x, z) => H * Math.pow(Math.sin(clamp((z - zF) / (zN - zF), 0, 1) * PI), .8) * (1 + .15 * Math.sin(x * .09 + o1) + .07 * Math.sin(x * .23 + o2)) * (1 - sm(R * .55, XE, Math.abs(x))), cut = (x, z) => hump(x, z) * sm(3.3, 9, Math.abs(x));
  const xp = [3.3, 4.3, 5.6, 7.2, 9, 12, 16, 22, 30, 40, 52, 64, 76, 88, XE], xs = [...xp.map(v => -v).reverse(), 0, ...xp], rows = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
  Gd.geo(sheet(xs, rows(zF, zQ, 4), (x, z) => cut(x, z) - .06), 0, 0, 0, earth).geo(sheet(xs, rows(zQ, zP, 8), (x, z) => hump(x, z) - .06), 0, 0, 0, earth).geo(sheet(xs, rows(zP, zN, 4), (x, z) => cut(x, z) - .06), 0, 0, 0, earth);
  for (const q of [-1, 1]) { k.block(q * (3.3 + XE) / 2, (zF + zN) / 2, XE - 3.3, zN - zF, 0, H + 4); k.block(q * (bw + .6), zc, 1.2, Lb, 0, bh); W.box(q * (bw + .2), 0, zc, .4, bh - bw + .05, Lb - .8, soot); }
  Tw.geo(new T.CylinderGeometry(bw, bw, Lb - .8, 14, 1, true, PI / 2, PI).rotateX(PI / 2), 0, bh - bw, zc, soot);
  // a portal at each end: a wall of coursed stone across the head of the cutting, a ring of pale stones round the arch, and over it the
  // plate that would carry the number of the tunnel, left blank
  const portal = (zz, dir) => {
    const ry = dir > 0 ? 0 : PI, hw = Math.max(...[-9, -6, -3, 0, 3, 6, 9].map(x => hump(x, zz))) + 1, F = face(S, 0, zz + dir * .46, ry);
    wallWith(W, 0, 0, zz, ry, 19.4, hw, .9, [{ u: 0, w: 2 * bw, h: bh, kind: 'r', sp: bh - bw }], stoneC); S.box(0, hw, zz, 19.8, .28, 1.3, pale);
    for (let i = 0; i <= 14; i++) { const a2 = i / 14 * PI; F.box(Math.cos(a2) * (bw + .3), bh - bw + Math.sin(a2) * (bw + .3) - .26, .62, .52, .16, pale); }
    for (const q of [-1, 1]) { F.box(q * (bw + .3), 0, .62, bh - bw, .16, pale).box(q * (bw + 2.3), 0, 1.1, hw - 1.4, .4, stoneC).box(q * 8.9, 0, 1.2, hw - .6, .5, stoneC); k.block(q * (bw + (9.7 - bw) / 2), zz, 9.7 - bw, 1.2, 0, hw); }
    F.box(0, hw - 1.4, 19.4, .24, .22, pale).box(0, bh + .8, 1.5, .7, .1, '#d9d4c4').box(0, bh + .7, 1.7, .1, .14, pale);
  };
  portal(zP, 1); portal(zQ, -1);
  // the line, a footway beside it, a linesman's hut, a post with a blank plate
  track(Q, -(R - 3), R - 3, 0, 0, true); k.floor(0, 0, 1.9, 2 * R - 6, .2); for (let zz = -(R - 6); zz < R; zz += 6) g.keep(0, zz, 3.4); g.patch(0, zc, 2 * bw - .1, Lb + 1.2, '#6b665e');
  g.path([[sd * 2.35, R - 4], [sd * 2.35, zN + 3], [sd * 1.72, zP + 1.5], [sd * 1.72, zQ - 1.5], [sd * 2.35, zF - 3], [sd * 2.35, -(R - 4)]], 1.05, mix(st.pave, '#8f877a', .5));
  const hx = -sd * 8.5, hz = 13; W.box(hx, 0, hz, 3, 2.3, 2.6, stoneC); gable(S, hx, 2.3, hz, 3, 2.6, .95, Q.roof('#6b6f72'), { ov: .3, og: .3, wall: stoneC }); face(S, hx + sd * 1.5, hz, sd * PI / 2).rect(0, 0, .85, 1.85, WOOD, .04); face(S, hx, hz + 1.3, 0).rect(0, 1.1, .7, .7, GLASS, .04); k.block(hx, hz, 3, 2.6, 0, 3); g.keep(hx, hz, 3.2);
  S.box(-sd * 2.7, 0, zN + 7, .14, 1.25, .14, '#e9e6dc').box(-sd * 2.7, .95, zN + 7.09, .5, .34, .04, '#e9e6dc'); k.block(-sd * 2.7, zN + 7, .3, .3, 0, 1.3); Q.bench(sd * 4.4, 22, -sd * PI / 2); for (const zz of [9, 26]) Q.wallLow(sd * 5.6, zz - 4, sd * 5.6, zz + 4, stoneC, .7);
  // beyond the far portal: a parapet on the outer side of the line, a post with a blank plate, a stack of spare sleepers
  Q.wallLow(sd * 4.6, zF - 11, sd * 4.6, zF - 27, stoneC, .8); S.box(-sd * 2.7, 0, zF - 13, .14, 1.25, .14, '#e9e6dc').box(-sd * 2.7, .95, zF - 12.91, .5, .34, .04, '#e9e6dc'); k.block(-sd * 2.7, zF - 13, .3, .3, 0, 1.3);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { const u = (i - 1.5) * .42; j % 2 ? S.box(-sd * 4.8, j * .17, zF - 19 + u, 2.4, .16, .26, '#4a3b2e') : S.box(-sd * 4.8 + u, j * .17, zF - 19, .26, .16, 2.4, '#4a3b2e'); } k.block(-sd * 4.8, zF - 19, 2.5, 2.5, 0, .6);
  g.keep(sd * 4.6, zF - 15, 3.2).keep(sd * 4.6, zF - 23, 3.2).keep(-sd * 4.8, zF - 19, 2.8);
  // trees and bushes on the spur and round it, none on the line
  for (let i = 0; i < 16; i++) { const x = (g.r() - .5) * 130, z = zF + 5 + g.r() * (zN - zF - 10), mid = z < zP - 1 && z > zQ + 1; if (!mid && Math.abs(x) < 11) continue; Q.plant(i % 3 ? Q.tall : 'bush', x, (mid ? hump : cut)(x, z) - .2, z, .85 + g.r() * .45); }
  const ok = (x, z) => (z > zN + 3 || z < zF - 3) && Math.abs(x) > 4.6; g.trees(26, 10, R + 34, { ok }).scatter('bush', 10, 8, R - 2, { ok }).birds(4);
  Q.done();
  return {
    R, ground: set.ground, label: 'railway tunnel', people: 3,
    ...g.stops([g.at(sd * 2.35, 17, 0, zP, 3.4), g.at(sd * 1.9, zN + 2.5, -sd * .5, zP, 4.3), [sd * 1.5, zP - 4, -sd * .4, 1.7, zQ - 14], g.at(sd * 2.35, zF - 8, -sd * 6, zF - 70, 1.5)], g.at(sd * 2.35, 31, 0, zP, 3.2)),
    see: g.tell(['The line', ['The portal', 'Tunnels on India\'s hill railways are usually short bores through a spur of the hillside, lined with stone and entered through a masonry portal with a rounded arch; a plate over the arch usually gives the number of the tunnel. The plate of this model is blank, and its portal is a typical one, not a copy of this tunnel.'],
      ['Inside the bore', 'Many hill lines in India were built to a narrow gauge so that the track could turn tightly round the slopes, and where a spur stood in the way the line was driven straight through it. On a real line a tunnel is no place to walk, because trains run through it: this model has no train.'],
      ['Beyond the spur', 'Beyond a tunnel a hill line usually comes out on a ledge cut into the slope and winds on along the hillside.' + LAND]])
  };
}
// the little train of a park railway: an engine in bright paint and open coaches with benches under a canopy. Plain shapes, no marks.
function parkTrain(Q, k, x, z, sd, c) {
  const { S, Au } = Q, bk = '#26282a', y = .24, wheels = cx => { for (const q of [-1, 1]) for (const u of [-.6, .6]) S.rod([cx + u, y + .26, z + q * .42], [cx + u, y + .26, z + q * .53], .26, bk, 10); };
  S.box(x, y + .3, z, 2.6, .16, 1.05, bk).rod([x - sd * .25, y + .98, z], [x + sd * 1.22, y + .98, z], .42, c, 12).rod([x + sd * 1.22, y + .98, z], [x + sd * 1.3, y + .98, z], .45, bk, 12).box(x - sd * .85, y + .46, z, .95, 1.25, 1.1, c).box(x - sd * .85, y + 1.71, z, 1.15, .07, 1.25, bk).lathe(x + sd * .95, y + 1.36, z, [[.1, 0], [.08, .34], [.14, .42], [.14, .48]], bk, 8);
  Au.lathe(x + sd * .3, y + 1.36, z, [[.15, 0], [.15, .08], [.08, .2], [.001, .24]], '#c9a24a', 8); wheels(x); k.block(x, z, 2.7, 1.3, 0, 2);
  for (let j = 1; j <= 3; j++) { const cx = x - sd * (j * 3.3 - .1), cc = j % 2 ? '#e6dcc0' : c; S.box(cx, y + .3, z, 2.9, .14, 1.05, bk).box(cx, y + .44, z + .5, 2.9, .5, .05, cc).box(cx, y + .44, z - .5, 2.9, .5, .05, cc).box(cx - 1.42, y + .44, z, .05, .5, 1.05, cc).box(cx + 1.42, y + .44, z, .05, .5, 1.05, cc); for (const u of [-.75, .75]) S.box(cx + u, y + .44, z, .35, .3, .9, '#7a5a3c'); for (const u of [-1.38, 1.38]) for (const v of [-.48, .48]) S.box(cx + u, y + .94, z + v, .05, .95, .05, bk); S.box(cx, y + 1.89, z, 3.05, .06, 1.2, c); wheels(cx); k.block(cx, z, 3, 1.3, 0, 2); }
}
// A toy train: the small railway of a park, which is no station of the main line. A straight run of narrow track with a buffer stop at
// each end, a low platform, a shelter that serves as its station, a booth, swings and a garden. No signal, water column or footbridge.
function parkLine(k, p, g) {
  const st = g.style, set = g.set, Q = tools(k, g), { S, W } = Q, sd = g.chance(.5) ? 1 : -1, R = 60, zt = 3, Lh = 38, bare = isBare(set), C = colours(g, 'pitched'), rc = Q.roof(C.roof), stoneC = mix(st.stone, STONE, .5), green = g.snow ? set.grass : mix(set.grass, '#5f9a3c', set.dry ? .15 : .4), paint = g.pick(['#c0392b', '#2f6f9a', '#3f7a4a']), wc = '#ece8dc', zp = zt - 2.75, zs = zt - 6.45, pc = sd * 3, Lpf = 30;
  track(Q, -Lh, Lh, zt); for (const q of [-1, 1]) { const bx = q * (Lh + .3), tm = '#5a3a30'; for (const e of [-1, 1]) S.box(bx, 0, zt + e * .55, .2, 1, .2, tm).rod([bx, .95, zt + e * .55], [bx + q * 1.1, .05, zt + e * .55], .07, tm, 5); S.box(bx - q * .17, .55, zt, .14, .3, 1.6, '#a3322a'); k.block(bx + q * .4, zt, 1.3, 1.5, 0, 1); }
  W.box(pc, 0, zp, Lpf, .3, 2.9, C.base); S.box(pc, .2, zp + 1.37, Lpf, .11, .2, '#d9d4c4'); g.pave(pc, zp, Lpf - .4, 2.5, mix(st.pave, '#8f877a', .35), .312); k.floor(pc, zp, Lpf, 2.9, .3);
  shelter(Q, k, g, 0, zs, 7, 3.6, stoneC, rc, C.timber || WOOD); for (const q of [-1, 1]) Q.bench(q * 2, zs - 1.1, 0, .3);
  parkTrain(Q, k, sd * 14.3, zt, sd, paint);   // the train stands at the platform clear of the crossing
  // the way in: a path over a boarded crossing to the platform; a white fence along the near side of the line; a booth, a blank board
  g.path([[0, R - 4], [0, zt + 1.35]], 2.4).path([[0, zs - 2.4], [0, zs - 9], [sd * 13, zs - 9]], 1.8).path([[-sd * 9, zp - 1.6], [-sd * 9, zs - 9], [0, zs - 9]], 1.6); S.box(0, .2, zt, 2.4, .1, 2.6, '#6b5a48');
  const zf = zt + 3.1; for (const q of [-1, 1]) { const L = R - 12, cx = q * (1.7 + L / 2); S.box(cx, .45, zf, L, .07, .05, wc).box(cx, .85, zf, L, .07, .05, wc); for (let x = 1.7; x <= 1.7 + L; x += 2.4) S.box(q * x, 0, zf, .1, 1.05, .1, wc); k.block(cx, zf, L, .2, 0, 1); }
  const kx = -sd * 9, kz = zs - .2; S.box(kx, 0, kz, 2.3, 2.4, 2.3, C.wall); hip(S, kx, 2.4, kz, 2.3, 2.3, .9, rc, .5); face(S, kx, kz + 1.15, 0).rect(0, 1, 1.1, .9, GLASS, .04).box(0, .92, 1.5, .08, .35, WOOD); k.block(kx, kz, 2.3, 2.3, 0, 3); g.keep(kx, kz, 2.6); Q.board(sd * 9.5, zs - .4, 0);
  // the park round it: lawns, flower beds, swings, lamps and benches
  for (const q of [-1, 1]) { bare ? g.patch(q * 19, zs - 9, 22, 20, mix(set.ground, '#b9ad95', .5)) : g.lawn(q * 19, zs - 9.8, 22, 17, green); if (!bare) Q.bed(q * 15.5, zs - 3, 7, 1.4, 9); Q.lamp(pc + q * (Lpf / 2 + 1.2), zp - .2, 3.4).bench(q * 5.6, zs - 9.9, 0); }
  swings(Q, k, g, sd * 19, zs - 12, paint); if (Q.tall) Q.treeSeat(-sd * 17, zs - 12, stoneC, 1.8, 1.1);
  const ok = (x, z) => z < zt - 3.2 || z > zt + 4.4; g.trees(24, 28, R + 34, { ok }).scatter('bush', 8, 26, R - 2, { ok }).birds(5);
  Q.done();
  return {
    R, ground: set.ground, label: 'park railway',
    ...g.stops([g.at(-sd * 2, zt + 6.8, sd * 5.5, zt - 2, 1.3), g.at(-sd * 2.2, zp - .3, sd * 8, zt, 1.1), [-sd * 2.2, zs - .3, sd * 8, 1.3, zt], g.at(-sd * (Lh + 4.6), zt - 2, sd * 4, zt + .5, 1.1)], g.at(sd * .4, zt + 13, sd * 4, zs, 1.8)),
    see: g.tell(['Across the line', ['The platform', 'Many parks and hill resorts in India run a small train for children: a short line of narrow track, a little engine and a few open coaches with benches. The train of this model is a plain shape, not a copy of the one that runs here.'],
      ['The shelter', 'A shelter beside the line usually serves as the station of such a railway, with a booth for tickets close by. The board of this model is blank.'],
      ['The end of the line', 'A park railway is usually only a few hundred metres long, laid as a loop or as a straight run with a buffer stop at each end.' + LAND]])
  };
}
function station(k, p, g) {
  if (g.named('tunnel', 'tunnels')) return tunnel(k, p, g); if (g.named('toy train', 'toy trains', 'joy train', 'mini train')) return parkLine(k, p, g);
  // a station that its name calls old or abandoned stands idle: no train, grass between the rails, few people. A terminus, a junction or
  // a 'station building' is the station of a town whatever the fame of the row: a floor is put under its size
  const idle = g.named('abandoned', 'abondoned', 'disused', 'derelict', 'deserted', 'ruined', 'ruins', 'old'), big = !idle && g.named('station building', 'terminus', 'terminal', 'junction', 'central'), s = big ? Math.max(g.size, .8) : g.size;
  const st = g.style, set = g.set, Q = tools(k, g), { S, W, Gl } = Q, sd = g.chance(.5) ? 1 : -1, C = colours(g, 'pitched'), { wall, trim, base, shut, timber } = C, rc = Q.roof(C.roof), iron = g.pick(['#3f5548', '#5a3a30', '#3d4650']), stoneC = mix(st.stone, STONE, .5);
  const P = plan(g, { s, n: 1 + Math.round(s * 2), fl: s > .6 ? 2 : 1, cw: 7.6 + s * 3, wd: 6.6 + s * 1.6, hG: 4.2, hU: 3.6, ph: .55 }), { n, fl, bw, ww, wd, cw, ph, hG, wh } = P, Wd = P.W, sl = C.sl, rise = wd / 2 * sl, hh = wh + rise + .35, rh = cw / 2 * Math.min(sl, .62), top = ph + wh;
  const z = -3, pdp = 4.8, zt = z + pdp + 1.15, zt2 = zt + 3.5, zb = z - wd, R = clamp(Wd / 2 + 60, 78, 96), run = ph * 1.55, hillLine = set.slope >= .08 || set.relief >= 300, tall = fl === 2, ly = (ph + hh) * (tall ? .5 : .37);
  const M = massing(Q, k, g, { ...P, z, hd: wd, hh, hi: Math.min(hh - .3, wh + .6), vd: 0, fw: 0, dw: 2.4, dh: 3, kind: 'f', back: 1, wall, base, smooth: !C.rough }), Fh = M.hf, a = M.a, y0 = ph + .04;
  // the roofs, a clock without figures in the gable over the platform, windows and doors
  for (const q of [-1, 1]) wingRoof(S, q, cw / 2 - .05, cw / 2 + ww, M.zw, wd, top, rise, rc, .7, !C.gab, wall);
  gable(S, 0, ph + hh, M.zh, cw, wd, rh, rc, { turn: true, ov: .7, og: .8, wall, ridge: dk(rc, .15) });
  const yk = ph + hh + rh * .36, rk = Math.min(.6, rh * .27); Fh.disc(0, yk, rk + .09, '#2a2522', .04).disc(0, yk, rk, '#f1ece0', .06).rect(0, yk, .05, rk * .78, '#2a2522', .08).rect(rk * .26, yk - .025, rk * .52, .05, '#2a2522', .08).box(0, ph + hh - .1, cw + .2, .16, .1, timber);
  for (const q of [-1, 1]) {
    const F = M.wf(q), Fs = M.ws(q), Fb = M.wb(q);
    for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * bw; win(F, u, ph + .95, 1.2, 2.1, { fr: trim, sh: shut, bars: 1 }); win(Fb, u, ph + 1, 1.2, 2, { fr: trim, sh: shut }); if (fl === 2) { win(F, u, ph + hG + .9, 1.2, 1.9, { fr: trim, sh: shut }); win(Fb, u, ph + hG + .9, 1.2, 1.9, { fr: trim, sh: shut }); } }
    win(Fs, 0, ph + 1, 1.15, 2, { fr: trim, sh: shut }); if (fl === 2) win(Fs, 0, ph + hG + .9, 1.15, 1.9, { fr: trim, sh: shut });
    if (C.frame) for (const [G, w2] of [[F, ww], [Fb, ww], [Fs, wd]]) { G.box(0, ph + .7, w2, .12, .05, timber).box(0, top - .16, w2, .14, .05, timber); for (let i = 0, mm = Math.round(w2 / 1.65); i <= mm; i++) G.box(-w2 / 2 + .07 + i * (w2 - .14) / mm, ph, .13, wh, .05, timber); }
    if (C.chim) { const x = q * (cw / 2 + ww * .55); S.box(x, top + rise - 1.3, M.zw, .9, 2.3, .9, base).box(x, top + rise + 1, M.zw, 1.1, .15, 1.1, lt(base, .1)); }
  }
  for (const F2 of [Fh, M.hb]) { for (const q of [-1, 1]) F2.box(q * 1.35, ph, .28, 3.14, .08, trim); F2.box(0, ph + 3, 3, .26, .12, trim); }
  // the canopy over the platform: a sloping roof on iron posts with brackets and a valance
  const Lc = Wd + 1.6, yv = ph + (fl === 2 ? hG : wh) - .3, zc1 = z + pdp - 1, yp = yv - .9, m = Math.max(3, Math.round(Lc / 3.6));
  S.slab([[-Lc / 2, yp - .12, zc1 + .8], [Lc / 2, yp - .12, zc1 + .8], [Lc / 2, yv, z], [-Lc / 2, yv, z]], .08, rc, dk(timber, .1)).box(0, yp - .3, zc1, Lc, .16, .12, iron).box(0, yp - .56, zc1 + .78, Lc, .36, .04, trim);
  for (let i = 0; i <= m; i++) { const x = -Lc / 2 + .5 + i * (Lc - 1) / m; if (Math.abs(x) < 1.3) continue; S.post(x, ph, zc1, .11, .7, iron, .075, 8).post(x, ph + .7, zc1, .07, yp - .3 - ph - .7, iron, .055, 8).rod([x, yp - .2, zc1], [x, yv - .12, z + .1], .035, iron, 4); for (const e of [-1, 1]) S.rod([x, yp - .95, zc1], [x + e * .7, yp - .32, zc1], .028, iron, 4); k.block(x, zc1, .22, .22, ph, yp); }
  // the platform: a low stone bank with a pale edge and a ramp at each end
  const xa = -sd * (Wd / 2 + 13.5), xe = sd * Math.max(Wd / 2 + 6, 22.5), cxp = (xa + xe) / 2, Lp = Math.abs(xe - xa), zpc = z + .25 + (pdp - .25) / 2, zf1 = z + pdp, zf0 = z + .25;
  W.box(cxp, 0, zpc, Lp, ph, pdp - .25, base); S.box(cxp, ph - .1, zf1 - .16, Lp, .13, .32, '#d9d4c4'); g.pave(cxp, z + pdp / 2 - .08, Lp, pdp - .5, mix(st.pave, '#8f877a', .35), ph + .012); k.block(cxp, zpc, Lp, pdp - .25, 0, ph); k.floor(cxp, zpc, Lp, pdp - .25, ph);
  for (const [xr, q] of [[xa, -sd], [xe, sd]]) { const x2 = xr + q * 3; W.poly(q > 0 ? [[xr, ph, zf1], [x2, .02, zf1], [x2, .02, zf0], [xr, ph, zf0]] : [[x2, .02, zf1], [xr, ph, zf1], [xr, ph, zf0], [x2, .02, zf0]], base).poly(q > 0 ? [[xr, 0, zf1], [x2, 0, zf1], [xr, ph, zf1]] : [[x2, 0, zf1], [xr, 0, zf1], [xr, ph, zf1]], base); k.floor(xr + q * 1.5, zpc, 3, pdp - .25, q > 0 ? ph : 0, q > 0 ? 0 : ph, 'x'); }
  // two tracks, the train at the platform, a boarded crossing, the water column and the signal
  track(Q, -(R - 3), R - 3, zt); track(Q, -(R - 3), R - 3, zt2); for (const zz of [zt, zt2]) S.box(0, .2, zz, 2.6, .12, 2.6, '#6b5a48');
  const lc = g.pick(['#2f5d8a', '#3f6b4a', '#26282a']), c1 = g.pick(['#2f5d8a', '#7a2f2a', '#3f6b4a']); if (big) { /* the small engine of a branch line would be wrong here: the platform stands empty between trains */ } else if (!idle) { loco(Q, k, sd * 5.4, .24, zt, -sd * PI / 2, lc); coach(Q, k, sd * 11.15, .24, zt, -sd * PI / 2, c1); coach(Q, k, sd * 17, .24, zt, -sd * PI / 2, c1); }
  else for (let i = 0; i < 26; i++) Q.plant('grass', (g.r() - .5) * 64, .14, (i % 2 ? zt : zt2) + (g.r() - .5) * 1.3, .7 + g.r() * .5);   // where the name calls the station abandoned: no train, and grass between the rails
  g.path([[0, R - 4], [0, zt2 + 1.35]], 2.6).path([[0, zt2 - 1.35], [0, zt + 1.35]], 2.6); if (!big) waterColumn(Q, k, sd * 2.3, zt + 1.75, sd, iron); semaphore(Q, k, -sd * clamp(.41 * (Wd / 2 + 1.2), 4.4, 7.4), zt2 + 2.05, 1);
  // a white fence along the far side of the line, with a pair of gates standing open where the path crosses
  const zfn = zt2 + 5.2, wc = '#ece8dc', fl2 = R - 8; for (const q of [-1, 1]) { const cx = q * (1.9 + fl2 / 2); S.box(cx, .5, zfn, fl2, .08, .05, wc).box(cx, .98, zfn, fl2, .08, .05, wc); for (let x = 1.9; x <= 1.9 + fl2; x += 3.2) S.box(q * x, 0, zfn, .12, x < 2 ? 1.5 : 1.15, .12, wc); S.lathe(q * 1.9, 1.5, zfn, BALL(.1, 4), wc, 6); k.block(cx, zfn, fl2, .2, 0, 1.1);
    const A = (u, e) => [q * (1.9 + u * .17), e, zfn + u * .985]; for (const e of [.3, .65, 1]) S.rod(A(.1, e), A(1.7, e), .025, wc, 4); S.rod(A(.1, .2), A(.1, 1.1), .03, wc, 4).rod(A(1.7, .2), A(1.7, 1.1), .03, wc, 4).rod(A(.1, .3), A(1.7, 1), .022, wc, 4); k.block(q * 2.05, zfn + .9, .3, 1.7, 0, 1.1); }
  if (Q.tall) for (const q of [-1, 1]) for (const dz of [-3.6, 1.75, 7.4]) g.plant(Q.tall, q * (R - 1.5 - g.r() * 2.5), zt + dz, 1 + g.r() * .3);
  const xb = -sd * (Wd / 2 + 9); footbridge(Q, k, g, xb, z + 1.2, zt2 + 3.4, sd, ph, iron, base, (zt + zt2) / 2);
  // on the platform: benches, lamps, a blank name board, a trolley with luggage
  for (const q of [-1, 1]) Q.bench(q * (cw / 2 + ww / 2), z + .75, 0, ph); Q.lamp(sd * (Wd / 2 + 3.2), z + .9, 3.6, ph).lamp(xa + sd * 1.4, z + pdp / 2, 3.6, ph).lamp(xe - sd * 1.4, z + .9, 3.6, ph);
  const nb = sd * (Wd / 2 + 6.4); for (const e of [-1, 1]) S.box(nb + e * 1.25, ph, z + .9, .12, 2, .12, '#3a3d3e'); S.box(nb, ph + 1.05, z + .9, 2.7, .95, .07, '#2a2522').box(nb, ph + 1.11, z + .94, 2.56, .83, .02, '#e2c24a'); k.block(nb, z + .9, 2.7, .3, ph, ph + 2);
  if (!idle) { const tx = sd * (Wd / 2 + 1.7), tz = z + 2.7; S.box(tx, ph + .3, tz, 1.7, .08, .9, WOOD).rod([tx - sd * .85, ph + .36, tz], [tx - sd * 1.5, ph + .9, tz], .025, '#3a3d3e', 4).box(tx - .3, ph + .38, tz, .8, .42, .55, '#6b4a30').box(tx + .45, ph + .38, tz + .05, .55, .3, .45, '#4f5f4a').box(tx - .25, ph + .8, tz, .6, .26, .42, '#8a3f33');
  for (const u of [-.6, .6]) for (const v of [-.4, .4]) S.rod([tx + u, ph + .17, tz + v - .03], [tx + u, ph + .17, tz + v + .03], .17, '#3a3d3e', 8); k.block(tx, tz, 1.8, 1, ph, ph + 1.2); }
  // inside the hall: a booking window, benches, a blank board, a weighing machine, a row of fire buckets, luggage
  const Fk = face(S, -sd * a, M.zh, sd * PI / 2); Fk.rect(0, ph + 1.05, 1.3, 1.1, '#241f1b', .03).box(0, ph + .98, 1.7, .07, .32, WOOD).box(0, ph + 2.15, 1.6, .1, .08, WOOD); for (let i = -2; i <= 2; i++) Fk.rect(i * .26, ph + 1.05, .03, 1.1, '#8a8f92', .05); for (const e of [-1, 1]) Fk.box(e * .72, ph + 1.05, .1, 1.1, .08, WOOD);
  for (const e of [-1, 1]) Q.bench(sd * (a - .42), M.zh + e * 1.25, -sd * PI / 2, y0); face(S, sd * a, M.zh, -sd * PI / 2).rect(0, ph + 1.6, 2.2, 1.2, '#3a2c20', .03).rect(0, ph + 1.68, 2.04, 1.04, '#e7dfcc', .05);
  const wx = -sd * (a - .55), wz = M.zi1 + .6; S.box(wx, y0, wz, .55, .12, .7, '#8a2f2a').box(wx, y0 + .12, wz - .22, .16, 1.25, .16, '#8a2f2a').rod([wx, y0 + 1.5, wz - .3], [wx, y0 + 1.5, wz - .14], .24, '#8a2f2a', 12).rod([wx, y0 + 1.5, wz - .14], [wx, y0 + 1.5, wz - .13], .2, '#f1ece0', 12); k.block(wx, wz, .6, .75, ph, ph + 1.8);
  const fx = -sd * (1.5 + a) / 2, fn = a > 4 ? 4 : 3, fy = ph + 2.3; S.box(fx, fy, M.zi1 + .05, fn * .5 + .2, .09, .07, WOOD); for (let i = 0; i < fn; i++) { const x = fx + (i - (fn - 1) / 2) * .5; S.rod([x, fy, M.zi1 + .08], [x, fy - .12, M.zi1 + .2], .012, IRON, 4).lathe(x, fy - .44, M.zi1 + .2, [[.001, 0], [.09, .04], [.14, .3], [.15, .32]], '#b3261e', 8); }
  if (!idle) S.box(sd * (a - .6), y0, M.zi1 + .5, .9, .45, .55, '#4f5f4a').box(sd * (a - .6), y0 + .45, M.zi1 + .5, .7, .3, .45, '#6b4a30'); if (!idle) k.block(sd * (a - .6), M.zi1 + .5, .9, .55, ph, ph + .8);
  S.box(0, ph + M.hi - .9, M.zh, .02, .9, .02, IRON); Gl.lathe(0, ph + M.hi - 1.22, M.zh, [[.1, 0], [.15, .16], [.1, .32]], '#ffe2a6', 6); hallLights(Q, M, 'f', trim);
  // the town side: steps, a paved yard, a tree on a round seat, the road away
  g.steps(0, zb - .25 - run, 2.6, 0, ph, 'N', base); g.pave(0, zb - 6.5, 16, 10).path([[0, zb - 11], [0, -(R - 4)]], 3); if (Q.tall) Q.treeSeat(sd * 10.5, zb - 7, stoneC, 1.9, 1.15); Q.lamp(-sd * 6.5, zb - 2.2).lamp(sd * 6.5, zb - 2.2).bench(-sd * 4.6, zb - 1.2, PI);
  for (const q of [-1, 1]) Q.wallLow(q * 8.6, zb - 11.6, q * (Wd / 2 + 5), zb - 11.6, base, .9);
  const ok = (x, zz) => zz < zt - 3 || zz > zt2 + 6.2; g.trees(22 + Math.round(s * 10), 26, R + 34, { ok }).scatter('bush', 8, 24, R - 2, { ok }).birds(4);
  Q.done();
  return {
    R, ground: set.ground, ...(idle ? { people: 3 } : {}),
    // the first view takes in the whole building: from farther back, and aimed higher, where it has two storeys
    ...g.stops([g.at(0, zt2 + (tall ? 8.6 : 3.9), sd * 1.5, z, ly), g.at(-sd * .7, z + pdp - 1.6, sd * 9, zt - .4, 1.9), [0, M.zi0 - 1.2, -sd * a * .5, ph + 1.4, M.zi1], [xb, (zt + zt2) / 2, sd * 5, 1.5, zt - 1.5]], g.at(0, zt2 + (tall ? 15 : 11), sd * 1.5, z, ly)),
    see: g.tell(['Across the line', ['The platform', big ? 'The stations of India\'s larger towns usually have a long main building of two storeys with the booking hall in the middle, and platforms under canopies on iron posts, with the name of the station on a board at each end. The boards of this model are blank. It shows one platform and no train: this map does not know how large the real station is.'
      : 'Stations on India\'s branch lines usually have a low platform under a canopy on iron posts, with the name of the station on a board at each end. A water column beside the track filled the tank of a steam locomotive. The boards of this model are blank' + (idle ? ', and no train stands at its platform.' : ', and its engine and coaches are plain shapes, not copies of any that run here.')],
      ['The booking hall', 'The hall of a ' + (big ? '' : 'small ') + 'station usually holds a booking window, a bench or two and a board for the timetable; a weighing machine often stands in a corner, and red fire buckets usually hang in a row somewhere about the station.' + (hillLine ? ' Many hill lines in India were built to a narrow gauge so that the track could turn tightly round the slopes.' : '')],
      ['The footbridge', 'A footbridge of iron lattice often crosses the line at one end of the platform. From it the whole station can be seen: the line beside the platform, a loop where trains can pass each other, and the signal that guards them.' + LAND]])
  };
}

export const ARCH = { museum, 'museum:science': science, campus, station, house };

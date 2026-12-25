// Pack of archetype builders: museums, science centres, public buildings, railway stations and historic houses. See js/gen/README.md.
// Every scene is a typical place of its kind and region, never a likeness: no names, dates or writing (boards, dials and frames are
// blank), no portraits, no flags. What a museum is shown to hold follows the row's own name only (g.named), never a passing mention.
import { T, PI, TAU, Y, dk, lt, mix, grows } from './common.js';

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
  // two gate piers gw apart on the line z, with iron leaves standing open towards the building
  Q.gate = (x, z, gw, c, ph = 3) => {
    for (const q of [-1, 1]) { const px = x + q * (gw / 2 + .45), lx = x + q * (gw / 2 - .05), L = gw / 2 - .2; W.box(px, 0, z, .9, ph, .9, c); S.box(px, ph, z, 1.14, .16, 1.14, lt(c, .14)).frust(px, ph + .16, z, .9, .9, .4, .4, .3, lt(c, .1)).lathe(px, ph + .46, z, BALL(.27), lt(c, .14), 8); k.block(px, z, .9, .9, 0, ph);
      S.box(lx, .12, z - L / 2 - .3, .05, .06, L, IRON).box(lx, 1.95, z - L / 2 - .3, .05, .06, L, IRON); for (let i = 0; i <= 6; i++) S.box(lx, .12, z - .3 - L * i / 6, .045, i % 6 ? 1.86 : 2.05, .045, IRON); }
    g.keep(x, z, gw / 2 + 2); return Q;
  };
  // a clipped hedge along x or z, and a flower bed
  Q.hedge = (x1, z1, x2, z2, h = .7, t = .8, c = '#4c7a37') => { if (!grows('bush', set)) return Q.wallLow(x1, z1, x2, z2, mix(g.style.stone, STONE, .5), Math.min(h, .6)); const ax = Math.abs(x2 - x1) > Math.abs(z2 - z1), L = ax ? Math.abs(x2 - x1) : Math.abs(z2 - z1); Gd.box((x1 + x2) / 2, 0, (z1 + z2) / 2, ax ? L : t, h, ax ? t : L, Q.green(c)); k.block((x1 + x2) / 2, (z1 + z2) / 2, ax ? L : t, ax ? t : L, 0, h); return Q; };
  Q.bed = (x, z, w, d, n = 8) => { Gd.box(x, 0, z, w, .12, d, g.white(SOIL)); for (let i = 0; i < n; i++) Q.plant('flower', x + (g.r() - .5) * (w - .5), .12, z + (g.r() - .5) * (d - .5), .9 + g.r() * .6); for (let i = 0, m = Math.ceil(Math.max(w, d) / 2); i < m; i++) g.keep(x + (w > d ? (i + .5 - m / 2) * w / m : 0), z + (w > d ? 0 : (i + .5 - m / 2) * d / m), Math.min(w, d) / 2 + .6); return Q; };
  // a shade tree on a round masonry seat, the meeting place of many an Indian court
  Q.treeSeat = (x, z, c, r = 2.1, s = 1.15) => { W.lathe(x, 0, z, [[r, 0], [r, .48], [r - .2, .55]], c, 16, true); Gd.lathe(x, .55, z, [[r - .2, 0], [r - .21, .01]], g.white(SOIL), 16); k.block(x, z, r * 1.75, r * 1.75, 0, 1.1); Q.plant(Q.tall, x, .55, z, s); g.keep(x, z, r + 1.4); return Q; };
  // a tub with a bush in it
  Q.tub = (x, y, z, s = 1, c = '#a8583c') => { S.lathe(x, y, z, [[.26 * s, 0], [.36 * s, .5 * s], [.4 * s, .52 * s]], c, 8); Q.plant('bush', x, y + .42 * s, z, .7 * s); return Q; };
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
// a broken column, an eight-sided pillar with bands, an upright slab, a quern: fragments of stone with nothing carved on them
function stone(Q, kind, x, y, z, c, ry = 0, s = 1) {
  const { S } = Q;
  if (kind === 'drums') S.post(x, y, z, .42 * s, .5 * s, c, .42 * s, 10).post(x + .04 * s, y + .5 * s, z, .41 * s, .5 * s, lt(c, .06), .41 * s, 10, .3).post(x, y + s, z - .03 * s, .4 * s, .32 * s, c, .33 * s, 10, .1);
  else if (kind === 'pillar') S.box(x, y, z, .8 * s, .25 * s, .8 * s, c, ry).post(x, y + .25 * s, z, .3 * s, 2.3 * s, c, .27 * s, 8, ry).post(x, y + .7 * s, z, .36 * s, .16 * s, lt(c, .08), .36 * s, 8, ry).post(x, y + 1.7 * s, z, .34 * s, .14 * s, lt(c, .08), .34 * s, 8, ry).box(x, y + 2.55 * s, z, .74 * s, .2 * s, .74 * s, c, ry).box(x, y + 2.75 * s, z, .9 * s, .16 * s, .9 * s, lt(c, .06), ry);
  else if (kind === 'slab') S.box(x, y, z, .95 * s, 1.25 * s, .2 * s, c, ry).frust(x, y + 1.25 * s, z, .95 * s, .2 * s, .5 * s, .2 * s, .28 * s, c, ry).box(x, y, z, 1.15 * s, .14 * s, .4 * s, dk(c, .1), ry);
  else if (kind === 'quern') S.lathe(x, y, z, [[.5 * s, 0], [.5 * s, .22 * s], [.16 * s, .24 * s], [.14 * s, .1 * s]], c, 12, true, false).lathe(x, y + .24 * s, z, [[.44 * s, 0], [.44 * s, .16 * s], [.1 * s, .17 * s]], lt(c, .06), 12, true);
  else S.lathe(x, y, z, JAR(s), c, 10);
  return Q;
}
// a table case along z (along x with turn): a wooden stand, a glazed frame and three small things in it
function tableCase(Q, k, g, x, y, z, turn) {
  const { S } = Q, w = turn ? 1.9 : .8, d = turn ? .8 : 1.9, fr = '#3a2c20', cl = ['#b5623f', '#8a8172', '#c9a36a', '#6f6a60', '#a8794a'];
  S.box(x, y, z, w, .84, d, WOOD).box(x, y + .84, z, w - .1, .03, d - .1, '#e6dfcc'); for (const a of [-1, 1]) { for (const b of [-1, 1]) S.box(x + a * (w / 2 - .03), y + .84, z + b * (d / 2 - .03), .045, .42, .045, fr); S.box(x, y + 1.24, z + a * (d / 2 - .03), w, .04, .045, fr).box(x + a * (w / 2 - .03), y + 1.24, z, .045, .04, d, fr); }
  for (let i = -1; i <= 1; i++) { const px = x + (turn ? i * .56 : 0), pz = z + (turn ? 0 : i * .56), c = g.pick(cl), q = g.ri(0, 4);
    if (q === 0) S.lathe(px, y + .87, pz, JAR(.3), c, 8); else if (q === 1) S.lathe(px, y + .87, pz, BOWL(.36), c, 8, false, false); else if (q === 2) S.lathe(px, y + .87, pz, VASE(.32), c, 8);
    else if (q === 3) S.frust(px, y + .87, pz, .34, .12, .2, .02, .08, '#77736a', .6).box(px + .12, y + .87, pz - .1, .3, .03, .05, '#5c5a55', -.4); else for (let j = 0; j < 5; j++) S.post(px + Math.cos(j * 1.3) * .14, y + .87, pz + Math.sin(j * 1.3) * .14, .045, .015, j % 2 ? '#b08d3c' : '#8d8a80', .045, 8); }
  k.block(x, z, w, d, y, y + 1.3); return Q;
}

// an old anchor standing against the sky, a small aircraft on a pylon, a round mud house under thatch: none carries a mark or a number
function anchor(Q, k, x, y, z, ry, s = 1) {
  const { S } = Q, c = '#3a3d3e', fx = Math.sin(ry), fz = Math.cos(ry), A = (a, e, b = 0) => [x + fz * a + fx * b, y + e * s, z - fx * a + fz * b];
  S.rod(A(0, .12), A(0, 2.3), .075 * s, c, 6).rod(A(0, 2.0, -.8 * s), A(0, 2.0, .8 * s), .06 * s, '#5a4128', 6).geo(new T.TorusGeometry(.16 * s, .04 * s, 6, 12), ...A(0, 2.44), c, ry);
  for (const q of [-1, 1]) { S.rod(A(0, .12), A(q * .75 * s, .8), .07 * s, c, 6, .05 * s); const p = A(q * .75 * s, .62); S.box(p[0], p[1], p[2], .34 * s, .36 * s, .06 * s, c, ry + q * .5); }
  k.block(x, z, 1.4 * s, 1.4 * s, y, y + 2); return Q;
}
function aircraft(Q, k, g, x, z, ry, s = 1) {
  const { S } = Q, c = '#a9b0b3', d = '#8b9296', h = 2.3, fx = Math.sin(ry), fz = Math.cos(ry), A = (a, e, b = 0) => [x + fx * a * s + fz * b * s, h + e * s, z + fz * a * s - fx * b * s];
  S.post(x, 0, z, .3, h - .3, '#8b8982', .16, 8).box(x, 0, z, 1.5, .2, 1.5, '#8b8982');
  S.rod(A(-3.3, .15), A(1.6, 0), .2 * s, c, 8, .5 * s).rod(A(1.6, 0), A(3.6, -.1), .5 * s, c, 8, .1 * s).rod(A(.9, .42), A(2.2, .3), .3 * s, GLASS, 6, .1 * s);
  S.slab([A(1.5, -.1), A(-.2, -.05, -3.5), A(-1, -.05, -3.5), A(-.7, -.1), A(-1, -.05, 3.5), A(-.2, -.05, 3.5)], .09 * s, c, d).slab([A(-2.4, .2), A(-3, .22, -1.3), A(-3.5, .22, -1.3), A(-3.4, .2), A(-3.5, .22, 1.3), A(-3, .22, 1.3)], .06 * s, c, d);
  for (const q of [-1, 1]) S.poly(q > 0 ? [A(-2.3, .3, .04), A(-3.25, 1.6, .04), A(-3.6, 1.6, .04), A(-3.5, .3, .04)] : [A(-3.5, .3, -.04), A(-3.6, 1.6, -.04), A(-3.25, 1.6, -.04), A(-2.3, .3, -.04)], c);
  k.block(x, z, 1.6, 1.6, 0, h); g.keep(x, z, 4.2 * s); return Q;
}
function mudHut(Q, k, g, x, z, r = 2.1) {
  const { S, Tw } = Q, c = '#b98f63';
  S.lathe(x, 0, z, [[r + .22, 0], [r + .22, .28], [r, .3], [r, 2.15]], c, 14, true, false); face(S, x, z + r, 0).rect(0, .3, .9, 1.65, '#2e241c', .03).box(0, 1.95, 1.2, .12, .1, '#5a4128');
  Tw.lathe(x, 1.95, z, [[r + .75, 0], [r * .5, r * .5 + .1], [.1, r * .95 + .25]], '#b39a5a', 14, false, false); S.post(x, 1.95 + r * .95 + .2, z, .12, .3, '#8f7a45', .02, 6);
  k.block(x, z, r * 1.8, r * 1.8, 0, 3); g.keep(x, z, r + 1.6); return Q;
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
function track(Q, x0, x1, z, y = 0) {
  const { S, Gd } = Q, L = x1 - x0, cx = (x0 + x1) / 2; Gd.frust(cx, y, z, L, 2.7, L, 1.9, .16, '#8f877a');
  for (let x = x0 + .4; x < x1; x += .75) S.box(x, y + .16, z, .22, .08, 1.5, '#4a3b2e'); for (const q of [-1, 1]) S.box(cx, y + .24, z + q * .4, L, .1, .07, '#6f6a66'); return Q;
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
    F.box(0, ph + hi - .14, 2 * a, .14, .1, cn, .012); for (const q of [-1, 1]) F.box(q * (a - .08), ph, .16, hi, .16, cn);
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
const k_light = (Q, M) => Q.k.light(0, M.ph + M.hi - .9, M.zh, '#ffdcae', 34, Math.max(M.cw, M.hd) + 10);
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
  if (look === 'modern') return { wall: pk(['#ece8de', '#e3ddd0', '#d9d4c8']), trim: '#f4f1ea', base: '#8b8982', accent: pk(['#b5623f', '#c9a36a', '#5f7f8f', '#8a9a5b', mix(st.accent, '#8a7f70', .4)]), shut: '#4a4f52', roof: '#b9b4a8', dome: '#f1efe9' };
  if (look === 'tibetan') return { wall: '#efe9dc', trim: '#6e2a25', base: '#b8b0a0', shut: '#1d1b1a', roof: '#6e2a25', timber: '#8a2f24', dome: '#efe9dc' };
  if (K === 'kerala') return { wall: pk(['#f1ebdc', '#efe3c4']), trim: '#5a3d28', base: '#9a5a3c', shut: '#5a3d28', roof: pk(['#a5512f', '#9c4a30']), timber: '#5a3d28', sl: .78, seat: 1, dome: '#e9e4d6' };
  if (K === 'assam') return { wall: '#efe9dc', trim: '#3d3229', base: '#8b8982', shut: '#3d3229', roof: pk(['#8d3b2d', '#7d8488', '#5e7a5a']), timber: '#3d3229', sl: .5, frame: 1, gab: 1, dome: '#e9e4d6' };
  if (K === 'himalaya' || K === 'tibetan') return { wall: pk(['#b9ac98', '#cfc4ae', '#e6dcc6']), trim: '#f1ece0', base: '#8d8478', shut: pk(['#3f5e4a', '#7a3b2e', '#4a5a6e']), roof: pk(['#8a3a2e', '#5d6468', '#3f6b4f']), timber: '#5a4630', sl: .62, chim: 1, gab: 1, rough: 1, dome: '#e9e4d6' };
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
  Fh.rect(0, cy + .5, cw - .9, ah, accent, .03); for (let i = 0, m = Math.round((cw - .9) / .9); i <= m; i++) Fh.box(-(cw - .9) / 2 + i * (cw - .9) / m, cy + .5, .1, ah, .16, lt(accent, .14));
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
  const band = (x, zz, w, d, y, F) => { S.box(x, y - .8, zz, w + .12, .62, d + .12, trim).box(x, y - .18, zz, w + .5, .18, d + .5, bl).box(x, y, zz, w, .5, d, wall).box(x, y + .5, zz, w + .2, .12, d + .2, trim); for (let i = 0, m = Math.round(w / .7); i < m; i++) F.disc((i + .5 - m / 2) * w / m, y - .49, .1, wt, .08, 6); };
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
const isBare = set => set.flora === 'none' || set.flora === 'scrub';
// what is usually true of each manner of building, for the narration
const MANNER = {
  classical: 'Public buildings of the nineteenth and early twentieth centuries in India were often given a columned portico and a pediment, the classical manner then usual for museums, colleges and courts.',
  saracenic: 'From the late nineteenth century public buildings in India were often built in the Indo-Saracenic manner, which joins domes, pointed or cusped arches, deep eaves and roof pavilions to a European plan.',
  modern: 'Public buildings put up after the middle of the twentieth century are usually plain: flat roofs, long bands of windows shaded by fins, and a thin canopy over the entrance.',
  pitched: { kerala: 'In the wet south-west public buildings usually keep the form of the houses of the region: steep tiled roofs with deep eaves, and a verandah that keeps the rain off the walls.', assam: 'In the north-east older public buildings are often of a light timber-framed kind under a roof of metal sheets, a way of building that stands up well to heavy rain and to earthquakes.', hill: 'In the hills public buildings usually follow the manner of the hill stations: stone or timber-framed walls, a steep roof of metal sheets or slate to shed rain and snow, and a verandah along the front.', plain: 'Smaller public buildings of the colonial period were often built like large bungalows: one tall storey under a tiled roof, with a verandah along the front to shade the walls.' },
  tibetan: 'In the high valleys along the Tibetan border buildings usually have thick whitewashed walls, flat roofs for a dry climate, a dark band under the roof and dark frames that widen downwards round the windows.'
};
const manner = (g, look) => look === 'pitched' ? MANNER.pitched[g.style.key === 'kerala' ? 'kerala' : g.style.key === 'assam' ? 'assam' : g.style.key === 'himalaya' || g.style.key === 'tibetan' ? 'hill' : 'plain'] : MANNER[look];
const LAND = ' The land beyond follows the real terrain around this place at coarse detail.';

// ---- museum ----
// what the lawn and the cases show follows the name of the museum, and its opening words only where the name is silent
function themeOf(g) {
  const T2 = [['rail', ['rail', 'railway', 'railways', 'train', 'trains', 'tram', 'locomotive', 'locomotives']], ['sea', ['maritime', 'naval', 'navy', 'ship', 'ships', 'marine', 'boat', 'boats', 'submarine']], ['air', ['aircraft', 'aviation', 'air force', 'aerospace', 'aeronautical', 'airforce']],
    ['folk', ['tribal', 'folk', 'folklore', 'rural', 'village', 'adivasi', 'janapada']], ['art', ['art', 'arts', 'gallery', 'galleries', 'kala', 'chitra', 'chitrakala', 'painting', 'paintings']]];
  for (const [t, w] of T2) if (g.named(...w)) return t; if (g.named('museum', 'museums', 'sangrahalaya')) return 'stone'; for (const [t, w] of T2) if (g.opens(...w)) return t; return 'stone';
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
const LAWN = { stone: 'Museums in India often stand their heaviest pieces out of doors: an old cannon, a carved pillar or a stone slab on a plinth beside the path.', rail: 'Museums of transport usually keep their largest pieces in the open, where a locomotive can stand on a short length of track.', sea: 'Museums of the sea often set an old anchor or a ship\'s gun on the lawn, pieces too heavy and too weatherproof to need a roof.',
  air: 'Museums of flight usually show a retired aircraft out of doors, raised on a pylon or parked on the grass.', folk: 'Museums of village and tribal life often build a house of the kind they describe in their grounds, with the grindstone and the storage jars of a household beside it.', art: 'Art galleries often keep a piece or two of sculpture on the lawn.' };
function museum(k, p, g) {
  const st = g.style, set = g.set, s = g.size, Q = tools(k, g), { S, W, Gl } = Q, sd = g.chance(.5) ? 1 : -1, theme = themeOf(g), look = lookOf(g, theme === 'art'), col = colours(g, look), P0 = plan(g), bare = isBare(set);
  const Wd = P0.W, D0 = clamp(Wd * .72, 17, 36), z = Math.round((P0.wd + 24.5 - D0) / 2), M = LOOKS[look](Q, k, g, { ...P0, z, col }), { cw, hd, ph, wd } = M, zb = z - wd, zs = M.foot, zg = Math.max(z + D0, zs + 9.5), pw = 3.2 + s * 1.2, hx = Wd / 2 + 10, R = clamp(Math.max(62, hx + 26, zg + 20), 62, 100);
  const green = g.snow ? set.grass : mix(set.grass, '#5f9a3c', .4), stoneC = mix(st.stone, STONE, .5), sx = sd * (Wd / 2 + 4.6), zc = zs + 1.4, lz0 = zs + 2.9, lz1 = zg - 1.2, lw = hx - 1.6 - pw / 2 - 1, lx = pw / 2 + 1 + lw / 2, lzc = (lz0 + lz1) / 2, gz = zb - 14, tz = zb - 26;
  // the way in: a gate in a railing, the path to the steps, a walk along the front that leads round one side to the garden behind
  g.path([[0, R - 4], [0, zs - .2]], pw).path([[-(Wd / 2 + 4.6), zc], [Wd / 2 + 4.6, zc]], 2.2).path([[sx, zc], [sx, zb - 7], [0, zb - 7], [0, gz + 3]], 2.2);
  compound(Q, k, g, { zg, zback: tz - 8, hx, pw, base: col.base });
  for (const q of [-1, 1]) {
    bare ? g.patch(q * lx, lzc, lw, lz1 - lz0, mix(set.ground, '#b9ad95', .5)) : g.lawn(q * lx, lzc, lw, lz1 - lz0, green);
    Q.hedge(q * (pw / 2 + 1), lz0 + .4, q * (pw / 2 + 1), lz1 - 3.4, .5, .6).lamp(q * (pw / 2 + .5), zg - 2.6).lamp(q * (pw / 2 + .5), zc + 1.8).bench(q * (cw / 2 + 3), lz0 + .7, 0);
    if (!bare && zc - 1.1 - M.fz > 2.4) Q.bed(q * M.xw, M.fz + 1.4, P0.ww - 1.6, 1.2, 4 + P0.n * 2);
  }
  if (s >= .25) { const kx = -sd * (pw / 2 + 3.2), kz = zg - 3.2; S.box(kx, 0, kz, 2.4, 2.5, 2.4, col.wall); hip(S, kx, 2.5, kz, 2.4, 2.4, .9, Q.roof(col.roof), .5); face(S, kx, kz - 1.2, PI).rect(0, 1, 1.1, .9, GLASS, .04).box(0, .92, 1.5, .08, .35, WOOD); k.block(kx, kz, 2.4, 2.4, 0, 3); g.keep(kx, kz, 2.6); }
  Q.board(sd * (Wd / 2 + 2.4), zc + 2, 0);
  // what stands on the lawns: it follows the name of the museum
  const ex = pw / 2 + 4.6, ez = lzc, E = (q, dx = 0, dz = 0) => [q * sd * (ex + dx), ez + dz], [x1, z1] = E(1), [x2, z2] = E(-1, 0, .3), e2 = Q.stand(x2, z2, 1.3, 1.3, .7, stoneC);
  if (theme === 'art') { const y = Q.stand(x1, z1, 1.5, 1.5, .9, stoneC); S.geo(new T.TorusGeometry(.95, .2, 8, 20), x1, y + 1.12, z1, '#6b5a3e', .5); S.lathe(x2, e2, z2, BALL(.5), '#8a8f92', 10).box(x2 + .3, e2 + .9, z2, .9, .16, .5, '#b5623f', .5); }
  else {
    if (theme === 'rail') { const x = x1 + sd * 2.4; track(Q, x - 4.6, x + 4.6, z1); loco(Q, k, x, .24, z1, -sd * PI / 2, g.pick(['#2f5d8a', '#3f6b4a', '#26282a'])); g.keep(x, z1, 5.6); }
    else if (theme === 'air') aircraft(Q, k, g, x1 + sd * 2.6, z1, -sd * 1.1, Math.min(.95, (lz1 - lz0) / 7.6));
    else if (theme === 'folk') mudHut(Q, k, g, x1 + sd * 1.2, z1, Math.min(2.1, (lz1 - lz0) / 2 - .9));
    else if (theme === 'sea') anchor(Q, k, x1, Q.stand(x1, z1, 1.7, 1.7, .5, stoneC), z1, sd * .6, 1.25);
    else cannon(Q, k, g, x1, z1, sd * PI / 2, Q.stand(x1, z1, 3.4, 2.6, .45, stoneC));
    if (theme === 'folk') { stone(Q, 'quern', x2, e2, z2, stoneC, 0, 1.1); const [x, zz] = E(-1, 4.4, -1.4); stone(Q, 'jar', x, 0, zz, '#a8583c', 0, 1.5); k.block(x, zz, 1.3, 1.3, 0, 1.5); g.keep(x, zz, 1.5); }
    else { if (theme === 'sea') cannon(Q, k, g, x2, z2, -sd * PI / 2, e2 - .25); else stone(Q, 'pillar', x2, e2, z2, stoneC, .3); if (s > .2) { const [x, zz] = E(-1, 5, -1.8), y = Q.stand(x, zz, 1.4, .8, .4, stoneC); stone(Q, 'slab', x, y, zz, dk(stoneC, .08), -sd * .4); } }
    if (s > .4 && (theme === 'stone' || theme === 'sea')) { const [x, zz] = E(1, 6.5, 1.5), y = Q.stand(x, zz, 1.2, 1.2, .35, stoneC); stone(Q, 'drums', x, y, zz, lt(stoneC, .05)); }
  }
  // inside the hall
  const a = M.a, y0 = ph + .04, nc = Math.max(1, Math.floor((hd - 3.6) / 2.4)), dz = (hd - 3.6) / nc, zm = M.zh - .2;
  if (theme === 'art') {
    const fc = ['#b5623f', '#c9a36a', '#5f7f8f', '#8a9a5b', '#7a4a6a', '#d9d2c0', '#3f5e6a'], fr = (F, u, w, h) => F.rect(u, ph + 1.25, w + .16, h + .16, '#3a2c20', .03).rect(u, ph + 1.33, w, h, g.pick(fc), .05);
    for (const q of [-1, 1]) for (let i = 0; i < nc; i++) fr(face(S, q * a, M.zh, -q * PI / 2), (i + .5 - nc / 2) * dz * q - q * .2, 1.5 + g.r() * .5, 1.1 + g.r() * .3);
    fr(face(S, 0, M.zi1, 0), 0, 2.2, 1.5); Q.bench(0, M.zh - .3, PI / 2, y0); S.box(0, y0, M.zi1 + 1.7, .9, .9, .9, '#e6dfcc').geo(new T.TorusGeometry(.42, .12, 8, 16), 0, y0 + 1.44, M.zi1 + 1.7, '#6b5a3e', .6); k.block(0, M.zi1 + 1.7, .9, .9, ph, ph + 2);
  } else {
    for (const q of [-1, 1]) for (let i = 0; i < nc; i++) tableCase(Q, k, g, q * (a - .62), y0, M.z1 + 2.8 + (i + .5) * dz, false);
    S.box(0, ph, M.zi1 + .8, 2 * a - 2.6, .3, 1.5, '#7b6a58'); k.block(0, M.zi1 + .8, 2 * a - 2.6, 1.5, ph, ph + 1.8); stone(Q, 'slab', -a * .42, ph + .3, M.zi1 + .8, STONE, .15, 1.1); stone(Q, 'jar', 0, ph + .3, M.zi1 + .85, '#b5623f', 0, 1.25); stone(Q, 'drums', a * .42, ph + .3, M.zi1 + .8, '#a59c8a', 0, .9);
    if (hd > 8.6) for (const q of cw > 11 ? [-1, 1] : [0]) { const x = q * a * .36; S.box(x, y0, zm, .9, .9, .9, '#e6dfcc'); stone(Q, q < 0 ? 'quern' : 'jar', x, y0 + .9, zm, q < 0 ? STONE : '#a8583c', 0, q < 0 ? .8 : .9); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S.post(x + u * .95, y0, zm + v * .95, .035, .9, '#b08d3c', .035, 6); for (const [u, v, w2, d2] of [[0, -1, 1.9, .03], [0, 1, 1.9, .03], [-1, 0, .03, 1.9], [1, 0, .03, 1.9]]) S.box(x + u * .95, y0 + .78, zm + v * .95, w2, .03, d2, '#7a2f2f'); k.block(x, zm, 1.9, 1.9, ph, ph + 1.6); }
  }
  for (const q of [-1, 1]) { S.box(q * a * .4, ph + M.hi - 1.3, M.zh, .03, 1.3, .03, IRON); Gl.lathe(q * a * .4, ph + M.hi - 1.62, M.zh, BALL(.2), '#ffe9b8', 8); }
  // the garden behind: a shelter, a tank, a tree on a round seat
  shelter(Q, k, g, 0, gz, 5, 4.4, stoneC, Q.roof(look === 'modern' || look === 'tibetan' ? '#8f6a55' : col.roof), col.timber || WOOD); g.pond(0, tz, 12, 7, { kerb: stoneC, lilies: bare || set.dry ? 0 : 9 }).path([[-9, tz + 5.4], [9, tz + 5.4]], 2);
  Q.bench(-6, gz, PI / 2).bench(6, gz, -PI / 2).lamp(-4.2, gz + 3.6).lamp(4.2, gz + 3.6); if (!bare) for (const q of [-1, 1]) g.lawn(q * 13.5, (gz + tz) / 2 - 1, 13, 22, green); if (Q.tall) Q.treeSeat(-sd * 12, gz + 1.5, stoneC);
  if (Q.tall) for (const q of [-1, 1]) g.plant(Q.tall, q * (Wd / 2 + 6.5), zb - 3, 1.1);
  g.trees(18 + Math.round(s * 14), hx + 4, R + 34).scatter('bush', 8, hx + 2, R - 2).birds(5);
  Q.done();
  return {
    R, ground: set.ground,
    ...g.stops([g.at(0, zg - 3, 0, z, M.lookY), g.at(sd * (pw / 2 - .5), ez + 2.6, sd * (ex + 1), ez - 1.6, 1.3), [0, M.zi0 - 1.3, 0, ph + 1.5, M.z1], g.at(0, gz + .4, -sd * 5, tz - 40, 1.2)], g.at(0, zg + 5.5, 0, z, M.lookY)),
    see: g.tell(['The gate', ['The lawn', LAWN[theme] + ' The pieces of this model are plain shapes, not copies of anything kept here.'],
      ['The gallery', theme === 'art' ? 'A picture gallery is usually a tall, evenly lit room with benches down the middle. The frames of this model are left as plain fields of colour, because this map does not know the pictures that hang here.' : 'A typical gallery keeps small finds such as pots, tools and coins under glass and larger pieces on open stands. Nothing in this model is labelled, because this map does not know what the real cases hold.'],
      ['The garden behind', manner(g, look) + LAND]])
  };
}

export const ARCH = { museum };

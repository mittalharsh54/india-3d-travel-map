// Pack of archetype builders: wildlife reserves, zoos and places of entertainment, markets and villages. See js/gen/README.md.
// Every scene is a typical place of its kind and region, never a likeness of the sight: nothing here carries a name, a date or any
// writing (boards, marquees and shop fronts are blank), no flag of a state or a party flies, and no emblem of any faith is shown.
// Birds may appear anywhere; any other animal only where g.animal(kind) allows it, which is where the row itself names the animal.
import { T, PI, TAU, Y, lt, dk, mix } from './common.js';

const VIEW = 'The land beyond the site follows the real terrain around this place at coarse detail: one height every 600 metres.';
const TIMBER = '#7a5a3c', DARKWOOD = '#5b4636', THATCH = '#b59a5c', BAMBOO = '#b9a469', IRON = '#3a4043', GLASS = '#34424a', PANEL = '#e7dfcc', WHITE = '#efe9dc';
const AWN = ['#c8442f', '#e0a11f', '#2f8f9d', '#c7276b', '#3f7f4b', '#3f6fa8', '#e0673a'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, neg = a => [-a[0], -a[1], -a[2]];

// ---- one collector = one kit call, however many pieces go into it. Pieces are only drawn: k.block() and k.floor() make them solid. ----
function mesh() {
  const P = [], N = [], C = [], I = [], col = new T.Color(); let v = 0, X = null;
  const put = (p, n) => { if (X) { const dx = p[0] - X[0], dz = p[2] - X[1]; P.push(X[0] + dx * X[2] + dz * X[3], p[1], X[1] - dx * X[3] + dz * X[2]); N.push(n[0] * X[2] + n[2] * X[3], n[1], -n[0] * X[3] + n[2] * X[2]); } else { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); } C.push(col.r, col.g, col.b); return v++; };
  const B = {
    get count() { return v; },
    // from now on everything is turned by a about the upright axis through (x0, z0); turn() ends it
    turn(x0, z0, a) { X = a ? [x0, z0, Math.cos(a), Math.sin(a)] : null; return B; },
    // flat pieces: the corners in order, anticlockwise seen from the side that shows
    tri(a, b, c, colour) { col.set(colour); const n = unit(crs(sub(b, a), sub(c, a))); put(a, n); put(b, n); put(c, n); I.push(v - 3, v - 2, v - 1); return B; },
    quad(a, b, c, d, colour) { col.set(colour); const n = unit(crs(sub(b, a), sub(d, a))); put(a, n); put(b, n); put(c, n); put(d, n); I.push(v - 4, v - 3, v - 2, v - 4, v - 2, v - 1); return B; },
    // the same, turned to show towards n whatever the order of the corners
    face(a, b, c, d, n, colour) { return dot(crs(sub(b, a), sub(d, a)), n) < 0 ? B.quad(a, d, c, b, colour) : B.quad(a, b, c, d, colour); },
    poly(pts, n, colour) { col.set(colour); const q = dot(crs(sub(pts[1], pts[0]), sub(pts[pts.length - 1], pts[0])), n) < 0 ? pts.slice().reverse() : pts, m = unit(n), i0 = v; for (const e of q) put(e, m); for (let i = 1; i < q.length - 1; i++) I.push(i0, i0 + i, i0 + i + 1); return B; },
    // a flat fan from one corner over a chain of points, showing towards n (for a shape that every point of the chain can see from that corner)
    fan(apex, pts, n, colour) { for (let i = 0; i < pts.length - 1; i++) { const e = crs(sub(pts[i], apex), sub(pts[i + 1], apex)); if (Math.hypot(e[0], e[1], e[2]) < 1e-9) continue; dot(e, n) < 0 ? B.tri(apex, pts[i + 1], pts[i], colour) : B.tri(apex, pts[i], pts[i + 1], colour); } return B; },
    // box: x, z centre, y base; ry turns it about its own upright axis
    box(x, y, z, w, h, d, c, ry = 0) {
      const cs = Math.cos(ry), sn = Math.sin(ry), q = (a, e, f) => [x + a * w * cs + f * d * sn, y + e * h, z - a * w * sn + f * d * cs];
      const p = [q(-.5, 0, .5), q(.5, 0, .5), q(.5, 0, -.5), q(-.5, 0, -.5), q(-.5, 1, .5), q(.5, 1, .5), q(.5, 1, -.5), q(-.5, 1, -.5)];
      return B.quad(p[0], p[1], p[5], p[4], c).quad(p[1], p[2], p[6], p[5], c).quad(p[2], p[3], p[7], p[6], c).quad(p[3], p[0], p[4], p[7], c).quad(p[4], p[5], p[6], p[7], c).quad(p[3], p[2], p[1], p[0], c);
    },
    // a beam w across and h deep, centred on the line from a to b, at any slope
    bar(a, b, w, h, c) {
      const d = unit(sub(b, a)), hl = Math.hypot(d[0], d[2]), s = hl > 1e-4 ? [d[2] / hl, 0, -d[0] / hl] : [1, 0, 0], u = hl > 1e-4 ? crs(d, s) : [0, 0, 1];
      const e = (o, i, j) => [o[0] + s[0] * w / 2 * i + u[0] * h / 2 * j, o[1] + u[1] * h / 2 * j, o[2] + s[2] * w / 2 * i + u[2] * h / 2 * j];
      B.face(e(a, -1, 1), e(a, 1, 1), e(b, 1, 1), e(b, -1, 1), u, c).face(e(a, -1, -1), e(a, 1, -1), e(b, 1, -1), e(b, -1, -1), neg(u), c).face(e(a, 1, -1), e(a, 1, 1), e(b, 1, 1), e(b, 1, -1), s, c).face(e(a, -1, -1), e(a, -1, 1), e(b, -1, 1), e(b, -1, -1), neg(s), c);
      return B.face(e(a, -1, -1), e(a, 1, -1), e(a, 1, 1), e(a, -1, 1), neg(d), c).face(e(b, -1, -1), e(b, 1, -1), e(b, 1, 1), e(b, -1, 1), d, c);
    },
    // a round rod between any two points: radius r at a, rt at b; cap closes the end at b
    rod(a, b, r, c, n = 6, rt = r, cap = 0) {
      col.set(c); const d = unit(sub(b, a)), e = Math.abs(d[1]) < .95 ? unit([d[2], 0, -d[0]]) : [1, 0, 0], f = crs(d, e);
      const ring = (o, q, i) => { const t = i / n * TAU, cs = Math.cos(t), sn = Math.sin(t), m = [e[0] * cs + f[0] * sn, e[1] * cs + f[1] * sn, e[2] * cs + f[2] * sn]; return [[o[0] + m[0] * q, o[1] + m[1] * q, o[2] + m[2] * q], m]; };
      for (let i = 0; i < n; i++) { const [p0, n0] = ring(a, r, i), [p1, n1] = ring(a, r, i + 1), [p2, n2] = ring(b, rt, i + 1), [p3, n3] = ring(b, rt, i), i0 = v, out = dot(crs(sub(p1, p0), sub(p3, p0)), n0) >= 0; put(p0, n0); put(p1, n1); put(p2, n2); put(p3, n3); out ? I.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3) : I.push(i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2); }
      if (cap && rt > .02) B.poly(Array.from({ length: n }, (_, i) => ring(b, rt, i)[0]), d, c);
      return B;
    },
    // upright post with n sides: radius r at the foot, rt at the top, closed on top
    post(x, y, z, r, h, c, rt = r, n = 8) { return B.rod([x, y, z], [x, y + h, z], r, c, n, rt, 1); },
    // a round shape about an upright axis: prof = [[radius, height], ...] from the bottom up; c is one colour or one for every band; sx, sz stretch it
    lathe(x, y, z, prof, c, n = 16, sx = 1, sz = 1, a0 = 0, a1 = TAU) {
      const cols = Array.isArray(c) ? c : null;
      for (let i = 0; i < prof.length - 1; i++) { col.set(cols ? cols[i % cols.length] : c); const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1, nr = dy / l, ny = -dr / l;
        for (let j = 0; j < n; j++) { const ta = a0 + (a1 - a0) * j / n, tb = a0 + (a1 - a0) * (j + 1) / n, ca = Math.cos(ta), sa = Math.sin(ta), cb = Math.cos(tb), sb = Math.sin(tb), i0 = v;
          const p0 = [x + ca * r0 * sx, y + y0, z - sa * r0 * sz], p1 = [x + cb * r0 * sx, y + y0, z - sb * r0 * sz], p2 = [x + cb * r1 * sx, y + y1, z - sb * r1 * sz], p3 = [x + ca * r1 * sx, y + y1, z - sa * r1 * sz], na = [ca * nr, ny, -sa * nr], nb = [cb * nr, ny, -sb * nr];
          put(p0, na); put(p1, nb); put(p2, nb); put(p3, na); const gn = crs(sub(p1, p0), sub(r1 > .001 ? p3 : p2, p0)); dot(gn, na) >= 0 ? I.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3) : I.push(i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2); } }
      return B;
    },
    // a plate t thick whose upper face runs through the corners given in order
    slab(pts, t, c, cu = c) {
      let n = unit(crs(sub(pts[1], pts[0]), sub(pts[pts.length - 1], pts[0]))); if (n[1] < 0) n = neg(n); const m = pts.length, lo = pts.map(q => [q[0] - n[0] * t, q[1] - n[1] * t, q[2] - n[2] * t]), ctr = [0, 1, 2].map(i => pts.reduce((s, q) => s + q[i], 0) / m);
      B.poly(pts, n, c); B.poly(lo, neg(n), cu);
      for (let i = 0; i < m; i++) { const a = pts[i], e = pts[(i + 1) % m]; if (Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]) < 1e-4) continue; let o = crs(sub(e, a), n); if (dot(o, sub([(a[0] + e[0]) / 2, (a[1] + e[1]) / 2, (a[2] + e[2]) / 2], ctr)) < 0) o = neg(o); B.face(a, e, lo[(i + 1) % m], lo[i], o, cu); }
      return B;
    },
    // flat on the ground, showing upwards: a strip w wide along the points [[x, z], ...], and an ellipse
    ribbon(pts, w, c, y) {
      const E = pts.map((q, i) => { const a = pts[Math.max(0, i - 1)], e = pts[Math.min(pts.length - 1, i + 1)], dx = e[0] - a[0], dz = e[1] - a[1], l = Math.hypot(dx, dz) || 1, hw = (typeof w === 'function' ? w(i) : w) / 2; return [[q[0] - dz / l * hw, y, q[1] + dx / l * hw], [q[0] + dz / l * hw, y, q[1] - dx / l * hw]]; });
      for (let i = 0; i < E.length - 1; i++) B.face(E[i][0], E[i][1], E[i + 1][1], E[i + 1][0], [0, 1, 0], c); return B;
    },
    disc(x, y, z, rx, rz, c, n = 28, ry = 0) { const cs = Math.cos(ry), sn = Math.sin(ry); return B.poly(Array.from({ length: n }, (_, i) => { const t = i / n * TAU, a = Math.cos(t) * rx, e = Math.sin(t) * rz; return [x + a * cs + e * sn, y, z - a * sn + e * cs]; }), [0, 1, 0], c); },
    add(k, m = 'smooth') { if (!v) return k; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return k.add(g, 0, 0, 0, 1, 1, 1, '#ffffff', m); }
  };
  return B;
}
// the collectors of one scene, one to a material: W masonry, S smooth, D smooth and seen from both sides, G open ground, P paving, L glowing, K rock
const batch = () => { const b = { W: mesh(), S: mesh(), D: mesh(), G: mesh(), P: mesh(), L: mesh(), K: mesh() }; b.flush = k => { b.W.add(k, 'wall'); b.S.add(k, 'smooth'); b.D.add(k, 'two'); b.G.add(k, 'ground'); b.P.add(k, 'pave'); b.L.add(k, 'glow'); b.K.add(k, 'rock'); }; return b; };
// Draws what fn draws turned q quarter turns about (x0, z0): what faced +z then faces +x (q = 1), -z (2) or -x (3). fn receives a kit and a context
// whose blocks, floors, instances and clear spots turn with the drawing; inside fn use only k.block, k.floor, k.scatter and g.keep to place things.
function turned(k, g, b, x0, z0, q, fn) {
  q = ((q % 4) + 4) % 4; if (!q) return fn(k, g);
  const cs = [1, 0, -1, 0][q], sn = [0, 1, 0, -1][q], P = (x, z) => [x0 + (x - x0) * cs + (z - z0) * sn, z0 - (x - x0) * sn + (z - z0) * cs], odd = q & 1;
  const k2 = { block: (x, z, w, d, y0, y1) => { const [a, e] = P(x, z); return k.block(a, e, odd ? d : w, odd ? w : d, y0, y1); },
    floor: (x, z, w, d, y, y2, ax) => { const [a, e] = P(x, z); if (y2 === undefined || y2 === y) return k.floor(a, e, odd ? d : w, odd ? w : d, y); const lz = ax !== 'x', swap = q === 2 || (q === 1 && !lz) || (q === 3 && lz); return k.floor(a, e, odd ? d : w, odd ? w : d, swap ? y2 : y, swap ? y : y2, odd ? (lz ? 'x' : 'z') : (lz ? 'z' : 'x')); },
    scatter: (kind, L) => k.scatter(kind, L.map(([x, y, z, s, t]) => { const [a, e] = P(x, z); return [a, y, e, s, (t || 0) + q * PI / 2]; })), get solids() { return k.solids; } };
  const g2 = Object.create(g); g2.keep = (x, z, r) => { const [a, e] = P(x, z); g.keep(a, e, r); return g2; };
  for (const m of 'WSDGPLK') b[m].turn(x0, z0, q * PI / 2); try { return fn(k2, g2); } finally { for (const m of 'WSDGPLK') b[m].turn(); }
}

// ---- roofs and small buildings, drawn into a batch ----
// a roof over a box w (along x) by d (along z) whose walls end at height y. kinds: flat, gable, tin, hip, thatch, bangla, cone
function roofOn(b, kind, x, y, z, w, d, o = {}) {
  const c = o.rc || '#9c5a40', wc = o.c || WHITE, S = b.S, M = o.m === 'smooth' ? b.S : b.W;
  if (kind === 'flat') { S.box(x, y, z, w + .4, .18, d + .4, dk(c, .1)); for (const [a, e, ww, dd] of [[0, 1, w + .4, .16], [0, -1, w + .4, .16], [1, 0, .16, d + .4], [-1, 0, .16, d + .4]]) M.box(x + a * (w / 2 + .12), y + .18, z + e * (d / 2 + .12), ww, o.par ?? .42, dd, wc); return y + .6; }
  if (kind === 'cone') { const r = Math.max(w, d) / 2 + (o.ov ?? .6), rise = o.rise ?? r * .95; S.lathe(x, y, z, [[r, -.3], [r * .55, rise * .5], [.06, rise]], c, 14); return y + rise; }
  const t = o.turn ?? (kind !== 'gable' && kind !== 'tin' && kind !== 'bangla' ? d > w : false), ov = o.ov ?? (kind === 'thatch' ? .7 : .5), L = (t ? d : w) / 2 + ov, sp = (t ? w : d) / 2, rise = o.rise ?? sp * (kind === 'thatch' ? .95 : kind === 'tin' ? .4 : .62), th = kind === 'thatch' ? .26 : kind === 'tin' ? .07 : .13, E = sp + ov, drop = -ov * rise / sp;
  const Q = (u, v, h) => t ? [x + v, y + h, z + u] : [x + u, y + h, z + v];   // u runs along the ridge, v across it
  if (kind === 'gable' || kind === 'tin') {
    for (const s of [-1, 1]) { S.slab([Q(-L, 0, rise), Q(L, 0, rise), Q(L, s * E, drop), Q(-L, s * E, drop)], th, c, dk(c, .25)); const u = s * (L - ov); M.face(Q(u, -sp, 0), Q(u, sp, 0), Q(u, 0, rise), Q(u, 0, rise), t ? [0, 0, s] : [s, 0, 0], wc); }
    S.bar(Q(-L, 0, rise + .04), Q(L, 0, rise + .04), .34, .12, dk(c, .22)); return y + rise;
  }
  if (kind === 'bangla') {   // the bowed roof of a Bengal hut: the ridge is highest in the middle and the eaves droop towards the corners
    const n = 6, yr = u => rise * (1 - .28 * (u / L) ** 2), ye = u => drop - .55 * (u / L) ** 2;
    for (let i = 0; i < n; i++) { const u0 = -L + 2 * L * i / n, u1 = -L + 2 * L * (i + 1) / n; for (const s of [-1, 1]) S.slab([Q(u0, 0, yr(u0)), Q(u1, 0, yr(u1)), Q(u1, s * E, ye(u1)), Q(u0, s * E, ye(u0))], .2, c, dk(c, .25)); }
    for (const s of [-1, 1]) { const u = s * (L - ov); M.face(Q(u, -sp, 0), Q(u, sp, 0), Q(u, 0, yr(u)), Q(u, 0, yr(u)), t ? [0, 0, s] : [s, 0, 0], wc); } return y + rise;
  }
  // hip and thatch: the ridge runs along the longer side
  const rl = Math.max(0, L - E), hi = L >= E ? rise : rise * L / E;
  for (const s of [-1, 1]) { S.slab(rl > .01 ? [Q(-rl, 0, hi), Q(rl, 0, hi), Q(L, s * E, drop), Q(-L, s * E, drop)] : [Q(0, 0, hi), Q(L, s * E, drop), Q(-L, s * E, drop)], th, c, dk(c, .25)); S.slab([Q(s * rl, 0, hi), Q(s * L, E, drop), Q(s * L, -E, drop)], th, c, dk(c, .25)); }
  return y + hi;
}
// a small closed building: walls, a door, windows and a roof. Nobody enters it. o: c, m ('smooth' for plain walls), door, roof, rc, turn, rise, ov, blind (sides without windows), tc, dc
function cabin(k, g, b, x, z, w, d, h, o = {}) {
  const st = g.style, c = o.c || st.plaster, y = o.y || 0, M = o.m === 'smooth' ? b.S : b.W, door = o.door ?? 'S', tc = o.tc || st.trim, S = b.S;
  M.box(x, y, z, w, h, d, c); S.box(x, y, z, w + .2, .3, d + .2, dk(c, .22)); k.block(x, z, w, d, y, y + h + 1);
  for (const sdn of 'SNEW') {
    const ns = sdn === 'S' || sdn === 'N', sg = sdn === 'S' || sdn === 'E' ? 1 : -1, len = ns ? w : d, n = Math.max(1, Math.round(len / 2.7)), off = (ns ? d : w) / 2;
    for (let i = 0; i < n; i++) {
      const u = (i + .5 - n / 2) * len / n, isDoor = sdn === door && i === Math.floor(n / 2); if (!isDoor && o.blind && o.blind.includes(sdn)) continue;
      const ww = isDoor ? 1 : Math.min(1, len / n - .7), wh = isDoor ? Math.min(2.05, h - .45) : Math.min(1.1, h * .4), wy = y + (isDoor ? .3 : h * .36);
      const put = (e, a, hh, yy, cc) => ns ? S.box(x + u, yy, z + sg * (off + e / 2 - .02), a, hh, e, cc) : S.box(x + sg * (off + e / 2 - .02), yy, z + u, e, hh, a, cc);
      put(.06, ww + .24, wh + .24, wy - .12, tc); put(.1, ww, wh, wy, isDoor ? o.dc || DARKWOOD : o.win || GLASS);
    }
  }
  return roofOn(b, o.roof || 'gable', x, y + h, z, w, d, { c, rc: o.rc || st.roof, turn: o.turn, rise: o.rise, ov: o.ov, m: o.m, par: o.par });
}
// an open shelter: posts and a roof over a thin floor
function shelter(k, g, b, x, z, w, d, h, o = {}) {
  const c = o.c || TIMBER, nx = Math.max(2, Math.round(w / 3.2) + 1), nz = Math.max(2, Math.round(d / 3.2) + 1);
  if (o.floor !== false) { b.W.box(x, 0, z, w + .5, .12, d + .5, o.fc || dk(g.style.pave, .08)); k.floor(x, z, w + .5, d + .5, .12); }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (i === 0 || j === 0 || i === nx - 1 || j === nz - 1) { const px = x - w / 2 + .15 + i * (w - .3) / (nx - 1), pz = z - d / 2 + .15 + j * (d - .3) / (nz - 1); b.S.post(px, 0, pz, o.pr || .11, h, c, o.pr || .11, 6); k.block(px, pz, .26, .26, 0, h); }
  b.S.box(x, h, z, w + .1, .14, d + .1, dk(c, .15)); return roofOn(b, o.roof || 'hip', x, h + .14, z, w, d, { rc: o.rc || g.style.roof, c: o.wc || c, rise: o.rise, ov: o.ov, turn: o.turn, m: 'smooth' });
}
// a notice board under a small roof, with nothing written on it: this map does not know what the real one says. ry = 0 faces +z.
function bigBoard(k, b, x, z, ry = 0, w = 3, c = DARKWOOD) {
  const S = b.S, ax = Math.cos(ry), az = -Math.sin(ry), fx = Math.sin(ry), fz = Math.cos(ry);
  for (const s of [-1, 1]) S.box(x + ax * s * w / 2, 0, z + az * s * w / 2, .14, 2.75, .14, c, ry);
  S.box(x, .95, z, w - .1, 1.55, .08, dk(c, .1), ry).box(x + fx * .05, 1.05, z + fz * .05, w - .45, 1.35, .04, PANEL, ry).box(x, 2.75, z, w + .5, .1, .8, c, ry);
  k.block(x, z, Math.abs(ax) * w + Math.abs(fx) * .3 + .1, Math.abs(az) * w + Math.abs(fz) * .3 + .1, 0, 2.7);
}
// a post-and-rail fence along x or z that stops the visitor
function railing(k, b, x1, z1, x2, z2, h = 1.1, c = DARKWOOD) {
  const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / 2.5)); for (let i = 0; i <= n; i++) b.S.box(x1 + (x2 - x1) * i / n, 0, z1 + (z2 - z1) * i / n, .13, h, .13, c);
  for (const y of [h * .5, h - .12]) b.S.bar([x1, y, z1], [x2, y, z2], .07, .09, c);
  k.block((x1 + x2) / 2, (z1 + z2) / 2, Math.abs(x2 - x1) + .2, Math.abs(z2 - z1) + .2, 0, h);
}
// a verandah on posts along the +z front of a cabin
function verandah(k, g, b, x, z, w, d, h, dep = 2.2, rc) {
  const z0 = z + d / 2, n = Math.max(2, Math.round(w / 2.8) + 1); b.W.box(x, 0, z0 + dep / 2, w, .14, dep, dk(g.style.pave, .08));
  for (let i = 0; i < n; i++) { const px = x - w / 2 + .15 + i * (w - .3) / (n - 1); b.S.post(px, 0, z0 + dep - .15, .09, h - .75, TIMBER, .09, 6); k.block(px, z0 + dep - .15, .22, .22, 0, h - .75); }
  b.S.slab([[x - w / 2 - .3, h - .2, z0], [x + w / 2 + .3, h - .2, z0], [x + w / 2 + .3, h - .85, z0 + dep + .35], [x - w / 2 - .3, h - .85, z0 + dep + .35]], .1, rc || g.style.roof, dk(rc || g.style.roof, .25));
}
// The way in to a reserve, a zoo or a park, across the line z: stone piers and a beam, or a roofed timber gate (kind 'logs'), with a blank board; a ticket hut
// with its counter on one side, a notice board on the other and a low boundary both ways. o: sd (side of the board), ow (clear width), h, c, boom, ext, roof, kind
function entry(k, g, b, z, o = {}) {
  const st = g.style, sd = o.sd || 1, ow = o.ow || 5.6, h = o.h || 4.3, C = o.c || st.stone, px = ow / 2 + .5, ext = o.ext || 44, S = b.S, W = b.W;
  if (o.kind === 'logs') {   // two pairs of round posts carry a small roof across the way
    for (const s of [-1, 1]) { for (const f of [-1, 1]) S.post(s * px, 0, z + f * .9, .18, h, DARKWOOD, .15, 7); S.bar([s * px, h - .6, z - .9], [s * px, h - .6, z + .9], .14, .16, DARKWOOD).bar([s * px, 1.2, z - .9], [s * px, 1.2, z + .9], .1, .12, DARKWOOD); k.block(s * px, z, .5, 2.2, 0, h + 2); }
    for (const f of [-1, 1]) S.bar([-px - .6, h - .12, z + f * .9], [px + .6, h - .12, z + f * .9], .16, .22, DARKWOOD);
    roofOn(b, o.groof || 'thatch', 0, h, z, ow + 2.4, 2.3, { rc: o.grc || THATCH, ov: .6, rise: 1.25, c: DARKWOOD, m: 'smooth' });
    for (const s of [-1, 1]) S.box(s * ow * .2, h - .5, z, .06, .4, .06, IRON); S.box(0, h - 1.42, z, ow * .56, .92, .1, DARKWOOD); for (const f of [-1, 1]) S.box(0, h - 1.34, z + f * .06, ow * .56 - .24, .76, .03, PANEL);
  } else {
    for (const s of [-1, 1]) { W.box(s * px, 0, z, 1, h, 1, C); S.box(s * px, h, z, 1.3, .2, 1.3, lt(C, .16)); W.box(s * px, h + .2, z, .7, .35, .7, C); k.block(s * px, z, 1, 1, 0, h + 2); }
    S.box(0, h - .62, z, ow + 2.4, .3, .34, DARKWOOD); S.box(0, h - .1, z, ow * .62, 1.2, .14, DARKWOOD); for (const f of [-1, 1]) S.box(0, h, z + f * .08, ow * .62 - .3, 1, .04, PANEL);   // the board over the way in is blank
  }
  // low walls from the gate, then a rail fence
  for (const s of [-1, 1]) { const x0 = px + .5, x1 = Math.min(ext, px + 7.5); W.box(s * (x0 + x1) / 2, 0, z, x1 - x0, 1.15, .5, C); S.box(s * (x0 + x1) / 2, 1.15, z, x1 - x0 + .1, .1, .64, lt(C, .16)); k.block(s * (x0 + x1) / 2, z, x1 - x0, .5, 0, 1.3); if (ext > x1 + 2) railing(k, b, s * x1, z, s * ext, z, 1.15); }
  if (o.boom) {   // a boom, shown raised
    const x0 = -sd * (ow / 2 - .3), zz = z - 1.5, L = ow - .6, a = 1.08, n = 6; S.box(x0, 0, zz, .22, 1.15, .22, IRON); S.box(x0 - sd * .45, .85, zz, .7, .4, .3, IRON); k.block(x0, zz, .3, .3, 0, 1.2);
    for (let i = 0; i < n; i++) S.bar([x0 + sd * Math.cos(a) * L * i / n, 1.05 + Math.sin(a) * L * i / n, zz], [x0 + sd * Math.cos(a) * L * (i + 1) / n, 1.05 + Math.sin(a) * L * (i + 1) / n, zz], .12, .12, i % 2 ? '#c23a2e' : '#e8e4d8');
  }
  // ticket hut with a counter under an awning on the side of the way in
  const hx = -sd * (px + 5), hz = z + 4.4; cabin(k, g, b, hx, hz, 3.8, 3.4, 2.7, { c: o.hc || st.plaster, roof: o.roof || 'hip', rc: o.rc, door: 'S', blind: sd > 0 ? 'E' : 'W' });
  S.box(hx + sd * 1.93, 1.05, hz, .1, 1, 1.5, GLASS); S.box(hx + sd * 2.15, .98, hz, .5, .08, 1.8, TIMBER); S.slab([[hx + sd * 1.9, 2.5, hz - 1.3], [hx + sd * 1.9, 2.5, hz + 1.3], [hx + sd * 3.1, 2.15, hz + 1.3], [hx + sd * 3.1, 2.15, hz - 1.3]], .07, o.ac || st.accent);
  bigBoard(k, b, sd * (px + 4.2), z + 3.4, -sd * .5, 3.2); g.keep(hx, hz, 4.5).keep(sd * (px + 4.2), z + 3.4, 3);
}
// the gate and hut of a reserve in the manner of the region
const gateOf = (g, sd) => { const key = g.style.key, wet = ['assam', 'bengal', 'kalinga'].includes(key), logs = wet || key === 'kerala' || key === 'himalaya' || g.chance(.4);
  return { sd, kind: logs ? 'logs' : 'piers', groof: wet ? 'thatch' : key === 'himalaya' ? 'tin' : logs && !['kerala', 'dravida'].includes(key) ? 'thatch' : 'hip', grc: wet || (logs && !['kerala', 'dravida', 'himalaya'].includes(key)) ? THATCH : g.style.roof,
    roof: key === 'maru' || key === 'tibetan' ? 'flat' : wet ? 'thatch' : key === 'himalaya' ? 'tin' : 'hip', rc: wet ? THATCH : g.style.roof, c: key === 'tibetan' ? '#e4dccb' : g.style.stone }; };
// a timber watchtower on four legs. Its deck, H above the ground, is a floor that the visitor reaches by an open stair on the +z side.
function tower(k, g, b, x, z, H, o = {}) {
  const hw = o.hw || 2.3, c = o.c || TIMBER, dc = dk(c, .25), S = b.S, run = H * 1.5, sw = 2, side = o.side || 1, sx = x + side * (hw - sw / 2), z0 = z + hw, top = H + 2.9, q = hw - .15;
  for (const i of [-1, 1]) for (const j of [-1, 1]) { S.post(x + i * q, 0, z + j * q, .16, top, dc, .12, 6); k.block(x + i * q, z + j * q, .3, .3, 0, H - .3); }
  for (const [x1, z1, x2, z2] of [[-1, -1, 1, -1], [-1, -1, -1, 1], [1, -1, 1, 1]]) for (const f of [0, 1]) S.bar([x + x1 * q, f ? H - .5 : .4, z + z1 * q], [x + x2 * q, f ? .4 : H - .5, z + z2 * q], .09, .12, c);
  S.box(x, H - .2, z, hw * 2 + .3, .2, hw * 2 + .3, c); k.floor(x, z, hw * 2 + .3, hw * 2 + .3, H);
  for (const [x1, z1, x2, z2] of [[-1, -1, 1, -1], [-1, -1, -1, 1], [1, -1, 1, 1], [-side, 1, side * (1 - sw / hw), 1]]) for (const yy of [.5, .95]) S.bar([x + x1 * q, H + yy, z + z1 * q], [x + x2 * q, H + yy, z + z2 * q], .07, .08, c);
  roofOn(b, o.roof || 'thatch', x, top, z, hw * 2, hw * 2, { rc: o.rc || THATCH, ov: .7, rise: 1.5 });
  // the stair: strings, treads and hand rails over a sloping floor
  const n = Math.round(H / .26); for (let i = 0; i < n; i++) { const t = (i + .5) / n; S.box(sx, H * (1 - t) - .05, z0 + run * t, sw - .1, .06, run / n * .82, c); }
  for (const s of [-1, 1]) { const ex = sx + s * (sw / 2 - .04); S.bar([ex, H - .16, z0], [ex, -.16, z0 + run], .08, .3, dc); S.bar([ex, H + 1, z0], [ex, 1, z0 + run], .06, .08, c); for (let i = 0; i <= 4; i++) { const t = i / 4; S.box(ex, H * (1 - t), z0 + run * t, .07, 1, .07, c); } }
  k.floor(sx, z0 + run / 2 - .05, sw, run + .1, H, 0, 'z'); k.block(sx, z0 + run * (1 - 1.55 / H), sw, run * 1.3 / H, 0, 1.1);
  g.keep(x, z, hw + 3).keep(sx, z0 + run * .35, 3).keep(sx, z0 + run * .8, 3);
  return { foot: [sx, z0 + run + 1.2], deck: [x, z], run };
}
// animals the row itself names, set down at the spots given ([[x, z, turn], ...]); none at all for every other row. Returns the kinds shown.
const BEASTS = [['deer', 4, 'deer'], ['elephant', 2, 'elephants'], ['rhino', 2, 'rhinos'], ['tiger', 1, 'tiger'], ['lion', 2, 'lions'], ['camel', 2, 'camels']];
function fauna(k, g, spots, only) {
  const shown = []; let i = 0;
  for (const [kind, n, word] of BEASTS) { if ((only && !only.includes(kind)) || !g.animal(kind)) continue; const L = []; for (let j = 0; j < n && i < spots.length; j++, i++) { const [x, z, a] = spots[i]; L.push([x, NaN, z, g.rg(.88, 1.08), a + g.rg(-.5, .5)]); k.block(x, z, 1.2, 1.2, 0, 1.4); g.keep(x, z, 2); } if (L.length) { k.scatter(kind, L); shown.push(word); } }
  return shown;
}
const listed = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1];
const beastNote = shown => shown.length ? ` The ${listed(shown)} drawn here ${shown.length === 1 && !/s$/.test(shown[0]) ? 'is' : 'are'} shown because this sight's own name or description mentions ${shown.length === 1 && !/s$/.test(shown[0]) ? 'it' : 'them'}.` : ' No animals are drawn here, because the words this map holds about the sight name none.';
// the colour of a beaten earth track on this ground
const earthOf = (g, t = .85) => g.white(g.set.dry ? '#d6bf94' : mix('#b3946a', g.set.ground, .22), t);
// trees for a stretch of wild country (the usual list favours garden trees and palms)
// (the hill forests of the south are broad-leaved: conifers belong to the Himalaya and the hills of the north-east)
const wildTrees = (set, p) => set.flora === 'conifer' && p && p.lat < 21 ? ['tree'] : ({ none: [], scrub: ['bush'], conifer: ['pine', 'pine', 'pine', 'tree'], dry: ['dry', 'dry', 'dry', 'bush'], palm: ['tree'], lush: ['tree'], broad: ['tree', 'tree', 'tree', 'dry'] })[set.flora] || ['tree'];
// tufts of tall dry grass, n of them in the ring r0..r1 wherever ok(x, z) allows. Under snow they are counted but not drawn, so the scene stays the same.
function tufts(g, b, n, r0, r1, ok, cols = ['#c9b064', '#b9a352', '#d6c078', '#a8a04e']) {
  for (let i = 0; i < n; i++) { const a = g.r() * TAU, d = Math.sqrt(r0 * r0 + g.r() * (r1 * r1 - r0 * r0)), x = Math.cos(a) * d, z = Math.sin(a) * d, s = g.rg(.8, 1.5), q = Array.from({ length: 7 }, () => [g.r() * TAU, g.rg(.1, .5), g.rg(.55, 1.05)]); if (g.snow || (ok && !ok(x, z))) continue;
    q.forEach(([t, l, hh], j) => { const w = .035 * s, h = hh * s, bx = x + Math.cos(t) * .12, bz = z + Math.sin(t) * .12; b.D.tri([bx - Math.sin(t) * w, 0, bz + Math.cos(t) * w], [bx + Math.sin(t) * w, 0, bz - Math.cos(t) * w], [bx + Math.cos(t) * l * h, h, bz + Math.sin(t) * l * h], cols[(i + j) % cols.length]); }); }
}
// a wading bird standing in the shallows: body, neck, head, bill and two thin legs
function wader(S, x, y, z, a, s = 1, c = '#f4f1ea', bill = '#d9a531', leg = '#3a3a34') {
  const fx = Math.sin(a), fz = Math.cos(a), P = (f, h, r = 0) => [x + (fx * f + fz * r) * s, y + h * s, z + (fz * f - fx * r) * s];
  for (const r of [-.035, .035]) S.rod(P(0, 0, r), P(.02, .44, r), .012 * s, leg, 4);
  S.rod(P(-.2, .47), P(.12, .52), .05 * s, c, 6, .085 * s, 1).rod(P(-.2, .47), P(-.32, .42), .05 * s, c, 6, .012 * s, 1);
  S.rod(P(.1, .54), P(.2, .82), .028 * s, c, 5, .022 * s).rod(P(.19, .8), P(.27, .84), .035 * s, c, 5, .028 * s, 1).rod(P(.26, .84), P(.42, .8), .016 * s, bill, 4, .004 * s);
}
// part of the level disc of the site between two lines across it (and between x0 and x1), for a beach or a mud flat
function band(B, R, za, zb, c, y, x0 = -R, x1 = R, n = 40) {
  for (let i = 0; i < n; i++) { const a = x0 + (x1 - x0) * i / n, e = x0 + (x1 - x0) * (i + 1) / n, m = Math.sqrt(Math.max(0, R * R - Math.max(a * a, e * e))), u = Math.max(za, -m), v = Math.min(zb, m); if (v > u) B.face([a, y, v], [e, y, v], [e, y, u], [a, y, u], [0, 1, 0], c); }
}
// a timber walk over water or soft ground: planks on posts, a floor to walk on. Runs along z (or along x with ax = 'x').
function boardwalk(k, b, x, z, w, L, y, ax = 'z', rail = 1) {
  const S = b.S, n = Math.round(L / .62), m = Math.max(1, Math.round(L / 3.4)), P = (u, v, h) => ax === 'z' ? [x + v, h, z + u] : [x + u, h, z + v];
  for (let i = 0; i < n; i++) { const u = -L / 2 + (i + .5) * L / n, q = P(u, 0, y - .07); S.box(q[0], q[1], q[2], ax === 'z' ? w : L / n * .9, .07, ax === 'z' ? L / n * .9 : w, i % 3 ? TIMBER : lt(TIMBER, .1)); }
  for (const s of [-1, 1]) { S.bar(P(-L / 2, s * (w / 2 - .2), y - .17), P(L / 2, s * (w / 2 - .2), y - .17), .12, .2, DARKWOOD); for (let i = 0; i <= m; i++) { const q = P(-L / 2 + L * i / m, s * (w / 2 - .08), -1.4); S.post(q[0], q[1], q[2], .08, y + 1.4 + (rail ? 1 : -.1), DARKWOOD, .07, 6); } if (rail) S.bar(P(-L / 2, s * (w / 2 - .08), y + .95), P(L / 2, s * (w / 2 - .08), y + .95), .07, .08, TIMBER); }
  ax === 'z' ? k.floor(x, z, w, L, y) : k.floor(x, z, L, w, y);
}
// a bird hide on a platform y0 above the water: a dark timber room with a watching slot on three sides and its door on the +z side
function birdHide(k, b, x, z, y0, rk, rc) {
  const S = b.S, w = 5.6, d = 4.4, h = 2.3, c = DARKWOOD, c2 = dk(TIMBER, .14), t = .12;
  S.box(x, y0 - .18, z, w + 1.3, .18, d + 1.3, TIMBER); k.floor(x, z, w + 1.3, d + 1.3, y0);
  for (const i of [-1, 1]) for (const j of [-1, 1]) S.post(x + i * (w / 2 + .45), -1.4, z + j * (d / 2 + .45), .1, y0 + 1.3, dk(c, .2), .1, 6);
  const wall = (x1, z1, x2, z2, slot) => { const ax = Math.abs(x2 - x1) > Math.abs(z2 - z1), L = Math.hypot(x2 - x1, z2 - z1), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    if (slot) { S.box(cx, y0, cz, ax ? L : t, 1.1, ax ? t : L, c2).box(cx, y0 + 1.95, cz, ax ? L : t, h - 1.95, ax ? t : L, c2); const n = Math.max(1, Math.round(L / 1.9)); for (let i = 0; i <= n; i++) S.box(x1 + (x2 - x1) * i / n, y0 + 1.1, z1 + (z2 - z1) * i / n, .12, .85, .12, c); S.box(cx + (ax ? 0 : (cx > x ? -1 : 1) * .15), y0 + 1.04, cz + (ax ? .15 : 0), ax ? L : .3, .05, ax ? .3 : L, TIMBER); }
    else S.box(cx, y0, cz, ax ? L : t, h, ax ? t : L, c2);
    k.block(cx, cz, ax ? L : .2, ax ? .2 : L, y0, y0 + h); };
  wall(x - w / 2, z - d / 2, x + w / 2, z - d / 2, 1); wall(x - w / 2, z - d / 2, x - w / 2, z + d / 2, 1); wall(x + w / 2, z - d / 2, x + w / 2, z + d / 2, 1);
  wall(x - w / 2, z + d / 2, x - .8, z + d / 2); wall(x + .8, z + d / 2, x + w / 2, z + d / 2); S.box(x, y0 + 2.02, z + d / 2, 1.6, h - 2.02, t, c2);
  S.box(x - w / 2 + 1.35, y0 + .42, z + d / 2 - .5, 1.9, .07, .42, TIMBER); for (const e of [-.8, .8]) S.box(x - w / 2 + 1.35 + e, y0, z + d / 2 - .5, .08, .42, .36, c); k.block(x - w / 2 + 1.35, z + d / 2 - .5, 1.9, .42, y0, y0 + .5);
  roofOn(b, rk, x, y0 + h, z, w, d, { rc, c: c2, ov: .7, rise: rk === 'thatch' ? 1.7 : 1.1, m: 'smooth' });
}

// ---- wild: the way in to a forest or grassland reserve and the first stretch inside ----
// gate, ticket hut and blank board; a jeep track winding in; a waterhole with a watchtower beside it
function reserve(k, p, g, grassland, o = {}) {
  const st = g.style, set = g.set, b = batch(), sd = g.chance(.5) ? 1 : -1, S = g.size, R = 98, gz = 50, big = S > .4, dry = set.dry || set.flora === 'dry', hide = !!o.hide, bird = hide && g.named('bird', 'birds', 'birding'), go = gateOf(g, sd);
  // the floor of a forest is leaf litter, darker than open country; dry forest and grassland are paler
  const gc = grassland ? mix(set.ground, '#b3a05c', dry ? .2 : .45) : dry ? mix(set.ground, '#8a7a52', .3) : mix(set.biome === 'coast' ? '#72893f' : set.ground, '#4f4a2b', .42), earth = earthOf(g), tx = z => z > gz - 4 ? 0 : sd * 7 * (1 - Math.cos((gz - 4 - z) * .05)), pts = [];
  for (let z = R - 3; z > -R + 9; z -= 3.2) { pts.push([tx(z), z]); g.keep(tx(z), z, 3.1); }
  b.G.ribbon(pts, 3.7, earth, Y.path); b.G.ribbon(pts.filter(q => q[1] < gz - 6 || q[1] > gz + 6), .75, g.white(gc), Y.path + .03);   // two wheel ruts with grass between them
  entry(k, g, b, gz, { ...go, boom: !bird, ext: 46 });
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) b.S.box(s * 2.45, 0, gz + 2.6 + i * 2.3, .2, .2, .46, i % 2 ? '#b5523a' : '#efeadc');   // lime-washed kerb stones along the approach
  g.lampPost(-sd * 4.2, gz + 8.2, 4.2, { light: 1 }).bench(-sd * 10, gz + 9.4, PI).lampPost(sd * 9.6, gz + 1.6);
  if (big) { cabin(k, g, b, sd * 24, gz + 9, 9, 5.6, 3.1, { roof: go.roof, rc: go.rc, door: 'S' }); verandah(k, g, b, sd * 24, gz + 9, 9, 5.6, 3.1, 2.2, go.rc); g.keep(sd * 24, gz + 9, 8); }   // the forest rest house
  // the waterhole and the tower that looks over it
  const wr = Math.round((hide ? 13 : 10) + S * 4), wx = sd * (26 + wr), wz = -24, H = 5.6 + Math.round(S * 2.4), twx = wx + sd * 2, twz = wz + wr + 11, hx = wx - sd * 9.5, hz = wz + Math.sqrt(wr * wr - 90) + 2.2;
  g.lake(wx, wz, wr, { reeds: hide ? 0 : dry ? 10 : 34, rocks: 7, lilies: dry || set.alt > 1800 ? 0 : 5, sand: mix(set.shore, '#8a7a5c', .35) });
  const tw = tower(k, g, b, twx, twz, H, { side: -sd, roof: st.key === 'himalaya' || st.key === 'tibetan' ? 'tin' : 'thatch', rc: st.key === 'himalaya' || st.key === 'tibetan' ? st.roof : THATCH });
  b.G.ribbon([[tx(twz + 22), twz + 22], [tw.foot[0] - sd * 6, tw.foot[1] + 2], tw.foot], 1.5, earth, Y.path); g.keep((tx(twz + 22) + tw.foot[0]) / 2, twz + 21, 6);
  if (hide) {   // a bird hide on the near bank, its slots towards the water; reeds, a dead tree where birds perch, more waders
    birdHide(k, b, hx, hz, .25, go.roof === 'flat' ? 'tin' : go.roof, go.roof === 'thatch' ? THATCH : dk(st.roof, .1)); g.keep(hx, hz, 5.5);
    b.G.ribbon([[tw.foot[0] - sd * 6, tw.foot[1] + 2], [hx, hz + 9], [hx, hz + 2.9]], 1.5, earth, Y.path); g.keep(hx, hz + 6, 3);
    const RD = []; for (let i = 0; i < (dry ? 30 : 64); i++) { const t = g.rg(0, TAU), d = wr + g.rg(-.3, 2.4), x = wx + Math.cos(t) * d, z = wz + Math.sin(t) * d; if (Math.hypot(x - hx, z - hz) > 4.8) RD.push([x, NaN, z, g.rg(.9, 1.8), g.rg(0, 6)]); } k.scatter('grass', RD);
    { const x = wx + sd * 2.5, z = wz - 3; b.S.rod([x, -.6, z], [x + .3, 3.1, z + .2], .17, '#6b6257', 6, .07).rod([x + .2, 1.9, z + .1], [x + 1.2, 2.9, z - .3], .06, '#6b6257', 5, .03).rod([x + .15, 1.4, z + .1], [x - .9, 2.3, z + .4], .06, '#6b6257', 5, .03); k.scatter('bird', [[x + .3, 3.16, z + .2, 1.5, g.rg(0, 6)], [x + 1.2, 2.95, z - .3, 1.4, g.rg(0, 6)], [x - .9, 2.35, z + .4, 1.3, g.rg(0, 6)]]); }
    for (let i = 0; i < 6; i++) { const a = 4.2 + i * .42; wader(b.S, wx + Math.cos(a) * (wr - g.rg(.5, 2.2)), -.08, wz + Math.sin(a) * (wr - g.rg(.5, 2.2)), g.rg(0, 6), g.rg(.85, 1.15), i % 3 === 2 ? '#8f989c' : '#f4f1ea'); }
  }
  // a parked jeep or two on the verge (a bird sanctuary is walked, not driven)
  const jz = 22, jeeps = bird ? [] : [[tx(jz) - sd * 3.3, 0, jz, 1, PI + sd * .12]]; if (big && !bird) jeeps.push([tx(-6) + sd * 3.4, 0, -6, 1, PI - sd * .3]); if (jeeps.length) k.scatter('jeep', jeeps); for (const j of jeeps) { k.block(j[0], j[2], 1.9, 3.8, 0, 1.8); g.keep(j[0], j[2], 3.2); }
  // animals stand on the far bank, away from where people walk
  const shown = fauna(k, g, [[wx - sd * 5, wz - wr - 4, sd * 1.2], [wx + sd * 3, wz - wr - 6.5, -sd * .5], [wx - sd * 11, wz - wr - 1, sd * 1.5], [wx + sd * 9, wz - wr - 3, -sd], [wx - sd * 2, wz - wr - 10, .3], [wx - sd * 16, wz - wr + 4, sd * 1.6], [wx + sd * 14, wz - wr + 1, -sd * 1.3], [wx + sd * 6, wz - wr - 12, 0], [wx - sd * 9, wz - wr - 9, sd], [wx - sd * 20, wz - 8, sd * 1.5], [wx + sd * 1, wz - wr - 15, .2], [wx - sd * 14, wz - wr - 14, sd]]);
  for (let i = 0; i < 4; i++) { const a = 3.6 + i * .55; wader(b.S, wx + Math.cos(a) * (wr - .6), -.06, wz + Math.sin(a) * (wr - .6), g.rg(0, 6), g.rg(.85, 1.1)); }
  // the forest itself, or the open grass
  const clear = (x, z) => !(z > gz - 3 && Math.abs(x) < 17) && Math.hypot(x - wx, z - wz) > wr + 4.5 && !(Math.abs(x - wx) < wr + 2 && z > wz && z < twz + 4), off = (x, z) => clear(x, z) && Math.abs(x - tx(z)) > 2.6 && !(z > gz - 2 && z < gz + 12 && Math.abs(x) < 16) && Math.hypot(x - twx, z - twz - 4) > 8 && Math.hypot(x, z) < R + 4;
  const nb = BEASTS.filter(([kind]) => g.animal(kind)).length;   // every kind of animal shown costs about as much as a dozen trees
  if (grassland) { g.trees(22, 14, R + 60, { kinds: set.flora === 'conifer' ? (p.lat < 21 ? ['tree'] : ['pine', 'tree']) : dry ? ['dry'] : ['dry', 'dry', 'tree'], s: 1.15, ok: clear }).scatter('grass', 560 - nb * 40, 5, R + 6, { s: 1.5, ok: clear }).scatter('bush', 36, 10, R, { ok: clear }); tufts(g, b, 1100, 4, R + 3, off); }
  else {   // the plants stand where the visitor walks: dense belts along the track and round the waterhole, a thinner ring far out
    const kinds = wildTrees(set, p), s = set.flora === 'conifer' && p.lat >= 21 ? 1.2 : 1.55, nT = (dry ? 126 : 142) - nb * (dry ? 8 : 14), per = Math.max(4, Math.round(nT * .52 / 7));
    for (let i = 0; i < 7; i++) { const z = gz - 9 - i * 15; g.trees(per, 3, 21, { x: tx(z), z, kinds, s, ok: clear }).scatter('bush', dry ? 6 : 7, 3, 19, { x: tx(z), z, ok: clear }).scatter('grass', 22, 2, 17, { x: tx(z), z, s: 1.1, ok: clear }); }
    g.trees(Math.round(nT * .16), wr + 4, wr + 25, { x: wx, z: wz, kinds, s, ok: clear }).scatter('bush', 12, wr + 3, wr + 20, { x: wx, z: wz, ok: clear });
    for (const e of [-1, 1]) g.trees(5, 0, 11, { x: e * 30, z: gz + 13, kinds, s, ok: clear });
    g.trees(Math.max(8, Math.round(nT * .32) - 10), 30, R + (dry ? 34 : 16), { kinds, s, ok: clear }).scatter('bush', 30, 24, R, { ok: clear }).scatter('grass', 40, 20, R, { s: 1.1, ok: clear });
    if (dry) tufts(g, b, 260, 5, R, off); if (set.biome === 'hills' || set.biome === 'mountain') g.rocks(7, 24, R - 10);
  }
  g.birds(grassland ? 5 : hide ? 11 : 7, { z: -20 }); b.flush(k);
  const tiger = g.named('tiger'), sx = tx(31) + sd * 1.1;
  return {
    R, ground: gc, people: Math.round(5 + S * 7), noTrees: grassland, label: hide ? (bird ? 'bird sanctuary' : 'forest reserve') : undefined,
    ...g.stops([g.at(sd * 1.2, gz + 7, -sd * 1.5, gz, 2.5), g.at(sx, 31, tx(4), 4, 1.5), hide ? g.at(hx, hz - .7, wx + sd * 3, wz - wr * .5, .5) : g.at(wx - sd * (wr + 8), wz + 9, wx + sd * 2, wz - wr, .5), g.at(twx, twz - .9, wx, wz - wr, 0)], g.at(0, gz + 16.5, 0, gz, 2.7)),
    see: g.tell(['The gate', bird ? ['The way in', 'Bird sanctuaries are usually visited on foot and early in the morning, along a track or an earth bank that leads to the water. Many are small: a village tank or a grove where birds have long nested.']
      : ['The safari track', (grassland ? 'Visitors usually cross a grassland reserve by open jeep along beaten tracks like this one, and keep to them so that the ground cover is not broken.' : 'Visitors usually go into an Indian forest reserve by open jeep along tracks like this one, mostly early in the morning and late in the afternoon, when animals are on the move.') + (tiger ? ' A tiger reserve usually has a core, where the animals are left to themselves, and a buffer around it where people may go.' : '')],
      hide ? ['The bird hide', 'A hide usually has a narrow slot at eye level, so that people can watch without being seen. Water draws birds as it draws larger animals, so hides are often built beside a pool.' + (bird ? ' Herons, egrets, storks and cormorants often nest together in the trees round such water.' : '') + (shown.length ? beastNote(shown) : ' The birds in this model are plain white and grey waders, not a particular kind.')]
      : ['The waterhole', (grassland ? 'Open grassland can look empty, but it often shelters antelope, foxes and birds that nest on the ground. Water is scarce here, so a waterhole draws them in.' : 'In the dry months animals come to drink at waterholes like this one, so forest staff often keep them filled and build towers and hides beside them.') + beastNote(shown)],
      ['The watchtower', 'Forest guards use towers like this to watch for fire and to count animals, and visitors to look out over the ' + (grassland ? 'grass' : 'tree tops') + '. ' + VIEW]])
  };
}
const high = g => g.set.flora === 'none' || g.set.flora === 'scrub';
const forest = (k, p, g) => high(g) ? highReserve(k, p, g) : reserve(k, p, g, false);
const grass = (k, p, g) => high(g) ? highReserve(k, p, g) : reserve(k, p, g, true);
// open water at sea level right beside a low site: only then is a shore drawn (the land data cannot tell the sea from a lagoon, a backwater or a creek)
const shoreSite = g => !!g.set.coast && g.set.seaKm <= .6 && g.set.alt <= 15;

// a reserve above the tree line: a foot trail, a checkpost hut, a walled camping ground, a tarn and a lookout. No forest and no jeep.
function highReserve(k, p, g) {
  const st = g.style, set = g.set, b = batch(), sd = g.chance(.5) ? 1 : -1, S = g.size, R = 84, C = st.key === 'tibetan' ? '#e4dccb' : st.stone, earth = g.white(mix(set.ground, '#7d6a52', .5), .85), rock = dk(set.rock, .04);
  const tx = z => sd * 5 * Math.sin((40 - z) * .045), pts = []; for (let z = R - 3; z > -52; z -= 3) { pts.push([tx(z), z]); g.keep(tx(z), z, 1.8); } b.G.ribbon(pts, 1.5, earth, Y.path);
  // the checkpost: a low stone hut inside a dry-stone wall, a pole across the trail, a blank board and a bench
  const hx = tx(36) - sd * 8.5, hz = 34; cabin(k, g, b, hx, hz, 6.8, 4.6, 2.7, { c: C, roof: st.key === 'tibetan' ? 'flat' : 'tin', rc: st.key === 'tibetan' ? '#7a2f27' : st.roof, door: sd > 0 ? 'E' : 'W', tc: st.trim });
  const wall = (x1, z1, x2, z2, h = .95) => { const L = Math.hypot(x2 - x1, z2 - z1), ax = Math.abs(x2 - x1) > Math.abs(z2 - z1); b.K.box((x1 + x2) / 2, 0, (z1 + z2) / 2, ax ? L : .7, h, ax ? .7 : L, rock); k.block((x1 + x2) / 2, (z1 + z2) / 2, ax ? L : .7, ax ? .7 : L, 0, h + .05); };
  wall(hx - 6, hz - 4.6, hx + 6, hz - 4.6); wall(hx - sd * 6, hz - 4.6, hx - sd * 6, hz + 4.6); for (let i = 0; i < 5; i++) b.S.rod([hx - sd * 5.2, .3 + i * .22, hz + 3.4 - (i % 2) * .15], [hx - sd * 3.4, .3 + i * .22, hz + 3.4 - (i % 2) * .15], .11, i % 2 ? '#8a6a4c' : '#75583e', 6, .11, 1);   // split firewood
  { const x0 = tx(31), s2 = -sd; b.S.post(x0 + s2 * 1.5, 0, 31, .09, 1.1, DARKWOOD, .09, 6).post(x0 - s2 * 1.5, 0, 31, .09, 1.1, DARKWOOD, .09, 6); b.S.bar([x0 + s2 * 1.5, 1.05, 31], [x0 - s2 * 1.2, 2.6, 31], .1, .1, '#e8e4d8'); k.block(x0 + s2 * 1.5, 31, .25, .25, 0, 1.1); k.block(x0 - s2 * 1.5, 31, .25, .25, 0, 1.1); }
  bigBoard(k, b, tx(38) + sd * 4.6, 37.5, -sd * .6, 2.8); g.bench(hx + sd * 4.9, hz + 2.6, sd * PI / 2).keep(hx, hz, 7);
  // the camping ground inside a dry-stone wall, with two tents: a door flap rolled open, a ridge pole and guy lines to pegs
  const cx = -sd * 20, cz = 4, cw = 22, cd = 16;
  wall(cx - cw / 2, cz - cd / 2, cx + cw / 2, cz - cd / 2); wall(cx - cw / 2, cz + cd / 2, cx + cw / 2, cz + cd / 2); wall(cx - sd * cw / 2, cz - cd / 2, cx - sd * cw / 2, cz + cd / 2); wall(cx + sd * cw / 2, cz - cd / 2, cx + sd * cw / 2, cz - 2.2); wall(cx + sd * cw / 2, cz + 2.2, cx + sd * cw / 2, cz + cd / 2);
  for (const [ox, oz, col] of [[-4.5, -2.5, '#d9772b'], [3.5, 2.2, '#3f7f8c']]) { const x = cx + ox, z = cz + oz, guy = '#e3decd'; for (const s of [-1, 1]) b.D.quad([x - 1.7, 0, z + s * 1.3], [x + 1.7, 0, z + s * 1.3], [x + 1.7, 1.5, z], [x - 1.7, 1.5, z], col); for (const e of [-1, 1]) b.D.tri([x + e * 1.7, 0, z - 1.3], [x + e * 1.7, 0, z + 1.3], [x + e * 1.7, 1.5, z], dk(col, .2));
    b.D.tri([x + sd * 1.72, 0, z - .5], [x + sd * 1.72, 0, z + .5], [x + sd * 1.72, 1.15, z], '#26221f'); b.S.rod([x + sd * 1.75, .06, z + .52], [x + sd * 1.75, 1.08, z + .1], .055, lt(col, .3), 5).rod([x - 1.95, 1.5, z], [x + 1.95, 1.5, z], .025, DARKWOOD, 4);
    for (const e of [-1, 1]) { b.S.rod([x + e * 1.95, 1.5, z], [x + e * 3.1, 0, z], .012, guy, 3).box(x + e * 3.1, 0, z, .05, .16, .05, DARKWOOD); for (const s of [-1, 1]) b.S.rod([x + e * 1.2, .8, z + s * .61], [x + e * 1.5, 0, z + s * 2], .012, guy, 3).box(x + e * 1.5, 0, z + s * 2, .05, .16, .05, DARKWOOD); }
    b.S.box(x + sd * 2.5, 0, z + .9, .5, .34, .34, '#5a5148').box(x + sd * 2.5, 0, z + 1.5, .34, .5, .3, '#40607a'); k.block(x, z, 3.2, 2.4, 0, 1.4); }
  g.keep(cx, cz, 12); b.G.ribbon([[tx(8), 8], [cx + sd * (cw / 2 + 1), cz]], 1.3, earth, Y.path);
  // a tarn among boulders, and a lookout of piled stones with a cairn
  const lr = Math.round(8 + S * 4), lx = sd * (15 + lr), lz = -14; g.lake(lx, lz, lr, { rocks: 12, shore: 2 });
  const vz = -56, ty = g.plinth(tx(-50), vz, 9, 7, .9, rock, { steps: 'S', sw: 4, m: 'rock', trim: false }); for (const [ox, oz, w, d] of [[0, -3.3, 9, .5], [-4.3, 0, .5, 7], [4.3, 0, .5, 7]]) { b.K.box(tx(-50) + ox, ty, vz + oz, w, .5, d, set.rock); k.block(tx(-50) + ox, vz + oz, w, d, ty, ty + 1.2); }
  const kx = tx(-50) + sd * 9.5; for (let i = 0; i < 6; i++) b.K.box(kx + (i % 2 ? .08 : -.06), i * .32, vz + 2, 1.5 - i * .21, .32, 1.3 - i * .18, i % 2 ? set.rock : lt(set.rock, .12), i * .5); k.block(kx, vz + 2, 1.5, 1.3, 0, 2);
  // grass in tufts; flowers only below about 4,500 m, few and low
  g.rocks(16, 12, R - 6).scatter('grass', 330, 4, R); if (set.alt < 4500) g.scatter('flower', 26, 6, R - 10, { s: .55 }); g.scatter('bush', 46, 8, R + 20).trees(10, 20, R + 30).birds(4, { z: -30, y: 26 }); b.flush(k);
  return {
    R, ground: set.ground, label: 'high mountain reserve', people: Math.round(3 + S * 4),
    ...g.stops([g.at(tx(42) + sd * 1, 42, hx, hz, 1.6), g.at(cx + sd * (cw / 2 + 4), cz + 1, cx - sd * 3, cz, 1), g.at(lx - sd * (lr + 5), lz + 7, lx, lz - 3, .6), g.at(tx(-50), vz + .6, -sd * 2, -2, .4)], g.at(tx(47) + sd * 2.5, 47.5, hx + sd * 2, hz, 1.6)),
    see: g.tell(['The checkpost', ['The camping ground', 'Reserves in the high mountains are usually entered on foot. Walkers often have their permits checked at a hut like this one and camp inside low stone walls that keep the wind off.'],
      ['The tarn', 'Above the tree line only grass, low shrubs and flowers grow, and the ground lies under snow for much of the year. The animals of such country are few and shy, and this model shows none.'],
      ['The lookout', 'From a rise like this one the tarn, the camp and the trail back to the checkpost lie in one view. In high country distances usually deceive: the air is thin and clear, and there are no trees to give a sense of scale. ' + VIEW]])
  };
}
// ---- wild:wetland: a bird lake. A bund leads from the gate to a boardwalk over the reeds and a hide; a watchtower and a boat landing stand on the bank ----
// words by which a sight's own name (or the opening of its description) says that it is a sheet of water or a marsh
const WATERWORD = ['lake', 'lakes', 'wetland', 'wetlands', 'jheel', 'jhil', 'tal', 'taal', 'talab', 'talav', 'beel', 'bil', 'kere', 'cheruvu', 'eri', 'lagoon', 'marsh', 'marshes', 'swamp', 'backwater', 'backwaters', 'mangrove', 'mangroves', 'sarovar', 'tank', 'pond', 'reservoir', 'dam', 'barrage', 'kole', 'dhand', 'drain', 'creek', 'estuary', 'river', 'waterfowl', 'waterbird', 'waterbirds', 'pat', 'haor'];
function wetland(k, p, g) {
  // A sight sorted as a wetland only by a passing word, or one that is a bird sanctuary and says no more, is not shown as a marsh: it gets the forest entry with a hide by its pool.
  if (!g.named(...WATERWORD) && !g.opens(...WATERWORD)) return high(g) ? highReserve(k, p, g) : reserve(k, p, g, false, { hide: 1 });
  if (shoreSite(g)) return marine(k, p, g, true);   // open water lies right beside the site: the scene stands on its real edge and no second lake is dug inside it
  const st = g.style, set = g.set, b = batch(), sd = g.chance(.5) ? 1 : -1, S = g.size, R = 100, gz = 54, cold = set.alt > 1800, bare = high(g), y0 = .45;
  const earth = earthOf(g), lr = 36 + Math.round(S * 5), lx = -sd * 8, lz = -19, bank = lz + Math.sqrt(lr * lr - 64), mud = mix(set.shore, '#6f6a4c', .45), o = gateOf(g, sd), gc = mix(set.ground, '#6f7a3c', .2);
  g.lake(lx, lz, lr, { reeds: 70, lilies: cold ? 0 : 16, rocks: bare ? 9 : 3, sand: mud });
  entry(k, g, b, gz, { ...o, ow: 3.6, h: 3.6, ext: 40 }); g.lampPost(-sd * 3.4, gz + 8, 4, { light: 1 }).bench(-sd * 9.4, gz + 9, PI);
  // the bund, and the paths along the bank to the tower and to the boat landing
  const top = bank + 4.4, ring = t => [lx + sd * (lr + 8) * Math.cos(t), lz + (lr + 8) * Math.sin(t)], way = [[0, top + 3]]; for (let t = 1.32; t > .15; t -= .13) way.push(ring(t));
  b.G.ribbon([[0, R - 3], [0, gz], [0, top]], 2.6, earth, Y.path); b.G.ribbon(way, 1.7, earth, Y.path); for (let z = R - 4; z > top; z -= 3) g.keep(0, z, 2.2); for (const q of way) g.keep(q[0], q[1], 2);
  // the boardwalk over the reeds, and the hide at its end
  const hz = bank - 25, L = top - 1.8 - (hz + 2.85); b.S.slab([[-1.2, 0, top], [1.2, 0, top], [1.2, y0, top - 1.8], [-1.2, y0, top - 1.8]], .1, TIMBER); k.floor(0, top - .9, 2.4, 1.8, y0, 0, 'z');
  boardwalk(k, b, 0, hz + 2.85 + L / 2, 2.4, L, y0); birdHide(k, b, 0, hz, y0, o.roof === 'flat' ? 'tin' : o.roof, o.roof === 'thatch' ? THATCH : dk(st.roof, .1));
  k.scatter('grass', Array.from({ length: 120 }, () => { const s = g.chance(.5) ? 1 : -1; return [s * g.rg(1.9, 11), -.08, bank - g.rg(.5, 17), g.rg(1.4, 2.3), g.rg(0, 6)]; }));
  { const RD = []; for (let i = 0; i < 11; i++) { const t = .55 + i * .52 + g.rg(-.12, .12), d = lr + g.rg(-2.6, .6), x = lx + Math.cos(t) * d, z = lz + Math.sin(t) * d, rx = g.rg(5, 9.5), rz = g.rg(2.4, 4.6); if (Math.abs(x) < 9 && z > lz) continue;   // low mud banks break the round outline
      b.G.disc(x, .07, z, rx, rz, i % 2 ? g.white(mix(set.grass, mud, .5)) : g.white(mud), 18, PI / 2 - t); for (let j = 0; j < 9; j++) { const u = g.rg(-1, 1) * rx * .8, v = g.rg(-1, 1) * rz * .7, c = Math.cos(PI / 2 - t), n = Math.sin(PI / 2 - t); RD.push([x + u * c + v * n, .05, z - u * n + v * c, g.rg(1.1, 1.9), g.rg(0, 6)]); } }
    k.scatter('grass', RD); }
  // islets where birds roost; the largest lies before the hide
  const pink = g.named('flamingo', 'flamingos', 'flamingoes') || g.opens('flamingo', 'flamingos', 'flamingoes'), isles = [[sd * 2, hz - 17, 6.5], [lx - sd * 21, lz - 9, 5], [lx + sd * 22, lz - 12, 4.5]], tk = bare ? null : set.flora === 'broad' || set.flora === 'dry' ? 'dry' : 'tree', ic = g.white(mix(set.grass, mud, .35)), T0 = [];
  for (const [ix, iz, ir] of isles) { b.G.lathe(ix, -.3, iz, [[ir, 0], [ir * .82, .5], [ir * .45, .8], [.01, .9]], ic, 14); for (let i = 0; i < (ir > 6 ? 3 : 2); i++) { const a = g.rg(0, 6), d = g.rg(0, ir * .4); T0.push([ix + Math.cos(a) * d, .42, iz + Math.sin(a) * d, g.rg(.8, 1.1), g.rg(0, 6)]); }
    for (let i = 0; i < (ir > 6 ? 7 : 3); i++) { const a = g.rg(0, 6), d = ir * g.rg(.86, 1.08); wader(b.S, ix + Math.cos(a) * d, d > ir ? -.1 : .12, iz + Math.sin(a) * d, g.rg(0, 6), g.rg(.85, 1.15), pink ? '#f0a8a0' : i % 4 === 3 ? '#8f989c' : '#f4f1ea'); } }
  if (tk && T0.length) k.scatter(tk, T0);
  for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1; wader(b.S, s * g.rg(3, 12), -.1, bank - g.rg(8, 20), g.rg(0, 6), g.rg(.85, 1.1), i % 3 === 2 ? '#8f989c' : '#f4f1ea'); }
  for (const [ox, oz] of [[-sd * 9, -7], [sd * 12, -22]]) { const x = sd * 2 + ox, z = hz - 17 + oz; b.S.rod([x, -.6, z], [x + .3, 3.1, z + .2], .17, '#6b6257', 6, .07).rod([x + .2, 1.9, z + .1], [x + 1.2, 2.9, z - .3], .06, '#6b6257', 5, .03).rod([x + .15, 1.4, z + .1], [x - .9, 2.3, z + .4], .06, '#6b6257', 5, .03); k.scatter('bird', [[x + .3, 3.16, z + .2, 1.5, g.rg(0, 6)], [x + 1.2, 2.95, z - .3, 1.4, g.rg(0, 6)]]); }
  // the watchtower on the bank and the landing with its boats
  const H = 4.6 + Math.round(S * 2), twx = lx - sd * 20, twz = lz + Math.sqrt(lr * lr - 400) + 10.5, tw = tower(k, g, b, twx, twz, H, { side: sd, roof: o.roof === 'thatch' ? 'thatch' : 'tin', rc: o.roof === 'thatch' ? THATCH : st.roof });
  b.G.ribbon([[0, top + 5], [tw.foot[0] * .5, tw.foot[1] + 3], tw.foot], 1.7, earth, Y.path); for (let i = 1; i < 6; i++) g.keep(tw.foot[0] * i / 6, top + 5 + (tw.foot[1] - top - 3) * i / 6, 2.4); g.keep(twx, twz - 7, 6);
  const zl = ring(.17)[1], xe = lx + sd * Math.sqrt(lr * lr - (zl - lz) ** 2); boardwalk(k, b, xe, zl, 2.2, 13, y0 - .1, 'x', 0); k.floor(xe + sd * 7.2, zl, 1.6, 2.2, sd > 0 ? y0 - .1 : 0, sd > 0 ? 0 : y0 - .1, 'x'); b.S.slab([[xe + sd * 6.5, y0 - .1, zl - 1.1], [xe + sd * 6.5, y0 - .1, zl + 1.1], [xe + sd * 8, 0, zl + 1.1], [xe + sd * 8, 0, zl - 1.1]], .1, TIMBER);
  k.scatter('boat', [[xe - sd * 3.5, -.09, zl - 2.1, 1.15, PI / 2 + .1], [xe - sd * 5, -.09, zl + 2.2, 1, PI / 2 - .2], ...(S > .3 ? [[lx + sd * 20, -.09, lz - 24, 1.1, g.rg(0, 6)]] : [])]); bigBoard(k, b, xe + sd * 10.5, zl + 4.2, -sd * 1.2, 2.4); g.keep(xe + sd * 9, zl, 4);
  g.trees(bare ? 0 : 80, 12, R + 40, { kinds: wildTrees(set, p), s: 1.2 }).scatter('bush', 50, 8, R).scatter('grass', 290, 5, R, { s: 1.2 }).birds(16, { z: lz - 6, y: 14 }); if (bare) g.rocks(10, 20, R - 8); b.flush(k);
  return {
    R, ground: gc, people: Math.round(5 + S * 7),
    ...g.stops([g.at(sd * 1, gz + 6.5, -sd * 1, gz, 2.2), g.at(0, bank - 5, 0, hz, 1.6), g.at(0, hz - .7, isles[0][0], isles[0][1], .4), g.at(twx, twz - .9, lx - sd * 3, lz - 12, 0)], g.at(0, gz + 14.5, 0, gz, 2.4)),
    see: g.tell(['The gate', ['The boardwalk', 'Marsh is easily damaged by feet, so wetland reserves often carry visitors over the reeds on raised walks and earth bunds like these. The reeds give cover to nesting birds.'],
      ['The bird hide', 'A hide usually has a narrow slot at eye level, so that people can watch without being seen. In winter many wetlands of India fill with ducks, geese and waders that fly in from colder lands to the north.'],
      ['The watchtower', 'Staff often cross the open water in small boats to count the birds, and a tower gives them a view over the whole sheet. ' + VIEW]])
  };
}

// A marine or river reserve at a spot where the land data shows no open water close by and at the level of the site (it is far off, or far below): the
// reserve's centre on dry land, with a patrol boat in the yard and a lookout. No water is invented.
function marineCentre(k, p, g, seaName) {
  const st = g.style, set = g.set, b = batch(), sd = g.chance(.5) ? 1 : -1, S = g.size, R = 84, gz = 46, go = gateOf(g, sd), earth = earthOf(g), B = b.S, W = 14 + Math.round(S * 6), cz = 0;
  entry(k, g, b, gz, { ...go, ow: 3.8, h: 3.7, ext: 40 }); g.lampPost(-sd * 3.4, gz + 8, 4, { light: 1 }).bench(-sd * 9.4, gz + 9, PI);
  b.G.ribbon([[0, R - 3], [0, 15]], 2.6, earth, Y.path); for (let z = R - 4; z > 15; z -= 3) g.keep(0, z, 2.2);
  // the interpretation centre across the end of the path: a long house with a verandah, a paved court before it, blank display boards under small roofs
  cabin(k, g, b, 0, cz, W, 6.5, 3.4, { roof: go.roof, rc: go.rc, door: 'S' }); verandah(k, g, b, 0, cz, W, 6.5, 3.4, 2.4, go.rc); g.pave(0, cz + 10.6, W + 3, 9.4).keep(0, cz + 1, W / 2 + 3);
  for (const [x, a] of [[-sd * (W / 2 + 4.2), sd * .55], [-sd * (W / 2 + 6.4), sd * .9]]) bigBoard(k, b, x, cz + 12 + Math.abs(x) * .28, a, 2.8); g.keep(-sd * (W / 2 + 5), cz + 15, 5).bench(sd * (W / 2 - 1), cz + 13.6, PI).lampPost(sd * (W / 2 + 2.2), cz + 7, 4.2);
  // the patrol boat on its stocks in the yard
  const bx = sd * (W / 2 + 10), bz = cz + 15; k.scatter('boat', [[bx, .62, bz, 1.75, .45]]); for (const u of [-1.5, 1.5]) { const x = bx + Math.sin(.45) * u, z = bz + Math.cos(.45) * u; B.box(x, 0, z, 1.7, .5, .22, DARKWOOD, .45).box(x, .5, z, 1.2, .2, .2, TIMBER, .45); }
  k.block(bx, bz, 4.4, 4.4, 0, 1.6); g.keep(bx, bz, 4.6); b.G.ribbon([[sd * (W / 2 + 1.5), cz + 13], [bx - sd * 4, bz + 1.5]], 1.6, earth, Y.path);
  B.rod([bx - sd * 3.2, .15, bz - 3.4], [bx - sd * 3.2, .15, bz - 2.2], .32, '#c7533a', 9, .32, 1).rod([bx - sd * 2.3, .1, bz - 3.6], [bx - sd * 1.2, .1, bz - 3.9], .1, '#d9c9a0', 6, .1, 1);   // a float and a coil of rope
  // the lookout tower behind the centre
  const H = 5.6 + Math.round(S * 2), twx = -sd * (W / 2 + 9), twz = -24, tw = tower(k, g, b, twx, twz, H, { side: sd, roof: go.roof === 'thatch' ? 'thatch' : 'tin', rc: go.roof === 'thatch' ? THATCH : st.roof });
  b.G.ribbon([[-sd * (W / 2 + 1.5), cz + 11], [-sd * (W / 2 + 7), cz + 4], tw.foot], 1.6, earth, Y.path); g.keep(-sd * (W / 2 + 6), cz + 5, 3).keep(tw.foot[0], tw.foot[1], 3);
  const kinds = set.flora === 'palm' || set.flora === 'lush' ? ['palm', 'tree', 'tree'] : set.trees, ok = (x, z) => !(Math.abs(x) < W / 2 + 15 && z > cz - 5 && z < cz + 22);
  g.trees(34, 8, 34, { kinds, ok }).trees(40, 34, R + 30, { kinds, ok }).scatter('bush', 34, 8, R, { ok }).scatter('grass', 130, 6, R, { ok }).birds(8, { z: -10, y: 18 }); b.flush(k);
  return {
    R, ground: set.ground, label: seaName ? 'marine reserve' : 'wildlife reserve', people: Math.round(5 + S * 6),
    ...g.stops([g.at(sd * 1, gz + 6.5, -sd * 1, gz, 2.2), g.at(sd * 1.5, cz + 14.5, 0, cz, 2.2), g.at(bx - sd * 6.5, bz + 4.5, bx, bz, .9), g.at(twx, twz - .9, twx + sd * 12, twz - 60, 1)], g.at(0, gz + 14.5, 0, gz, 2.4)),
    see: g.tell(['The gate', ['The reserve centre', (seaName ? 'A marine reserve protects the life of shallow coastal water: reefs, beds of seagrass and the beaches where turtles nest. ' : 'A reserve for the animals of rivers, creeks and estuaries protects the water and its banks together. ') + 'Its office and interpretation centre usually stand on dry land, where visitors take their permits. The display boards in this model are blank.'],
      ['The patrol boat', 'Such reserves are usually watched, and visited, by boat. The land data of this map shows no open water right beside this spot, so the model draws none: the boat stands on its stocks in the yard, as boats often do between trips.'],
      ['The watchtower', 'A tower lets the staff look out over the country round the centre and watch who comes and goes. ' + VIEW]])
  };
}
// ---- wild:marine: the shore of a marine reserve. A jetty for the boats, the tideline, a fringe of mangrove; coral heads only where the row speaks of coral.
// lagoon: the same shore for a wetland reserve that lies on open water (which may be a lagoon, a backwater or a creek: the words then never say "sea") ----
function marine(k, p, g, lagoon) {
  const seaName = !lagoon && g.named('marine', 'gulf', 'reef', 'reefs', 'coral', 'sea', 'ocean');
  if (!shoreSite(g)) return marineCentre(k, p, g, seaName);   // no open water beside the site and at its level: nothing is invented
  const st = g.style, set = g.set, b = batch(), sd = g.chance(.5) ? 1 : -1, S = g.size, R = 96, gz = 50, wz = -24, wl = -1.6, sand = set.shore, RR = R * 1.03, o = gateOf(g, sd), coral = seaName && (g.named('coral', 'corals', 'reef', 'reefs') || g.opens('coral', 'corals', 'reef', 'reefs')), mud = mix(sand, '#5f5a48', .5), y1 = 1;
  g.sea(wz, { sand }); const edge = x => 5 + 3 * Math.sin(x * .05 + sd);
  for (let i = 0; i < 40; i++) { const a = -RR + 2 * RR * i / 40, e = a + 2 * RR / 40, m = Math.sqrt(Math.max(0, RR * RR - Math.max(a * a, e * e))); if (m > 6) b.G.face([a, Y.lawn, Math.min(m, edge(a))], [e, Y.lawn, Math.min(m, edge(e))], [e, Y.lawn, Math.max(-m, wz)], [a, Y.lawn, Math.max(-m, wz)], [0, 1, 0], sand); }
  band(b.G, RR, wz, wz + 3.5, dk(sand, .12), Y.lawn + .03); band(b.G, RR, wz, wz + 6, mix(sand, mud, .6), Y.lawn + .06, -sd > 0 ? 24 : -RR, -sd > 0 ? RR : -24); band(b.G, RR, wz + 6, wz + 9.5, mix(sand, mud, .25), Y.lawn + .06, -sd > 0 ? 27 : -RR, -sd > 0 ? RR : -27);
  entry(k, g, b, gz, { ...o, ow: 3.6, h: 3.6, ext: 40 }); g.lampPost(-sd * 3.4, gz + 8, 4, { light: 1 }).bench(-sd * 9.4, gz + 9, PI);
  if (S > .35) { cabin(k, g, b, sd * 20, 26, 10, 6, 3.2, { roof: o.roof, rc: o.rc, door: 'S' }); verandah(k, g, b, sd * 20, 26, 10, 6, 3.2, 2.2, o.rc); g.keep(sd * 20, 27, 9); }   // the interpretation centre
  b.G.ribbon([[0, R - 3], [0, wz + 12]], 2.6, earthOf(g), Y.path); for (let z = R - 4; z > 6; z -= 3) g.keep(0, z, 2.2);
  // the jetty: a ramp from the sand, a long deck on piles and a roofed head where the boats tie up
  const ze = wz - 34, L = wz + 8 - ze; b.S.slab([[-1.5, 0, wz + 12], [1.5, 0, wz + 12], [1.5, y1, wz + 8], [-1.5, y1, wz + 8]], .12, TIMBER); k.floor(0, wz + 10, 3, 4, y1, 0, 'z');
  { const zc = ze + L / 2, n = Math.round(L / .7); for (let i = 0; i < n; i++) b.S.box(0, y1 - .08, ze + (i + .5) * L / n, 3, .08, L / n * .9, i % 3 ? TIMBER : lt(TIMBER, .1)); k.floor(0, zc, 3, L, y1);
    for (const s of [-1, 1]) { b.S.bar([s * 1.3, y1 - .2, ze], [s * 1.3, y1 - .2, wz + 8], .14, .24, DARKWOOD).bar([s * 1.42, y1 + 1, ze], [s * 1.42, y1 + 1, wz + 8], .07, .08, TIMBER).bar([s * 1.42, y1 + .5, ze], [s * 1.42, y1 + .5, wz + 8], .05, .06, TIMBER); for (let z = ze; z <= wz + 8.1; z += 4) b.S.post(s * 1.42, z < wz ? -3.6 : -.3, z, .1, y1 + 1 - (z < wz ? -3.6 : -.3), DARKWOOD, .08, 6); } }
  const pz = ze - 3.5; b.S.box(0, y1 - .2, pz, 8, .2, 7, TIMBER); k.floor(0, pz, 8, 7, y1); for (const i of [-1, 1]) for (const j of [-1, 1]) { b.S.post(i * 3.7, -3.6, pz + j * 3.2, .13, y1 + 3.6, DARKWOOD, .11, 6); b.S.post(i * 2.6, y1, pz + j * 2.2, .09, 2.5, DARKWOOD, .09, 6); k.block(i * 2.6, pz + j * 2.2, .22, .22, y1, y1 + 2.5); }
  roofOn(b, o.roof === 'thatch' ? 'thatch' : 'hip', 0, y1 + 2.5, pz, 5.4, 4.6, { rc: o.roof === 'thatch' ? THATCH : st.roof, ov: .6, m: 'smooth', c: DARKWOOD });
  for (const [x1, z1, x2, z2] of [[-4, pz - 3.5, 4, pz - 3.5], [-4, pz - 3.5, -4, pz + 3.5], [4, pz - 3.5, 4, pz + 3.5], [-4, pz + 3.5, -1.5, pz + 3.5], [1.5, pz + 3.5, 4, pz + 3.5]]) for (const yy of [.5, 1]) b.S.bar([x1 * .97, y1 + yy, z1 + (z1 < pz ? .1 : -.1)], [x2 * .97, y1 + yy, z2 + (z2 < pz ? .1 : -.1)], .07, .08, TIMBER);
  b.S.box(-2.4, y1 + .42, pz - 2.6, 2.4, .07, .45, TIMBER).box(-3.4, y1, pz - 2.6, .08, .42, .4, DARKWOOD).box(-1.4, y1, pz - 2.6, .08, .42, .4, DARKWOOD); k.block(-2.4, pz - 2.6, 2.4, .45, y1, y1 + .5);
  k.scatter('boat', [[sd * 5.3, wl + .2, pz + .5, 1.7, .08], [-sd * 5.2, wl + .17, pz - 1, 1.4, PI + .15], [sd * 34, wl + .2, wz - 46, 1.8, 1.2], [-sd * 48, wl + .2, wz - 62, 1.9, 2.1], [sd * 9, .1, wz + 7, 1.25, 1.1]]); k.block(sd * 9, wz + 7, 4.6, 2.2, 0, .9); g.keep(sd * 9, wz + 7, 3.4);
  // the mangrove fringe at one end of the beach
  const M = []; for (let i = 0; i < 34; i++) { const x = -sd * g.rg(26, 96), z = wz + g.rg(-7, 6.5); M.push([x, z < wz ? (z - wz) * .277 - .05 : 0, z, g.rg(.75, 1.3), g.rg(0, 6)]); } k.scatter('mangrove', M); k.block(-sd * 62, wz + 2, 70, 9, -2, 3);
  // coral heads that the low tide leaves just clear of the water, drawn only where the words of the row speak of coral
  if (coral) for (let i = 0; i < 46; i++) { const x = sd * g.rg(4.5, 44), z = wz - g.rg(6.2, 20), r = g.rg(.45, 1.5), t = wl + g.rg(.02, .2); b.K.lathe(x, t, z, [[r, -1.3], [r * .96, -.35], [r * .6, -.05], [.02, 0]], g.pick(['#c9a27e', '#b98a72', '#d9c9a0', '#a48a9b', '#c7b08a']), 9, 1, g.rg(.7, 1.3)); }
  else for (let i = 0; i < 9; i++) { const x = sd * g.rg(14, 60), z = wz + g.rg(-5, 2); k.rock(x, z < wz ? (z - wz) * .277 + .1 : .15, z, g.rg(.7, 1.6), g.rg(.4, .8), g.rg(.7, 1.4), dk(set.rock, .1)); }
  for (let i = 0; i < 9; i++) wader(b.S, sd * g.rg(8, 46) * (i % 3 ? 1 : -1), 0, wz + g.rg(.4, 3), g.rg(0, 6), g.rg(.8, 1.05), i % 3 === 1 ? '#8f989c' : '#f4f1ea');
  const kinds = set.flora === 'palm' || set.flora === 'lush' ? ['palm', 'palm', 'tree'] : set.trees;
  g.trees(60, 10, R + 40, { kinds, ok: (x, z) => z > edge(x) + 3 }).scatter('bush', 40, 8, R, { ok: (x, z) => z > edge(x) + 1 }).scatter('grass', 160, 6, R, { ok: (x, z) => z > edge(x) }).birds(12, { z: wz - 20, y: 12 }); b.flush(k);
  return {
    R, ground: set.ground, people: Math.round(5 + S * 7), label: lagoon ? 'wetland reserve' : seaName ? undefined : 'wildlife reserve',
    ...g.stops([g.at(sd * 1, gz + 6.5, -sd * 1, gz, 2.2), g.at(-sd * .7, pz + 14.5, sd * 1.6, pz, 2.1), g.at(sd * 17, wz + 3.2, sd * 26, wz - 14, -1.2), g.at(-sd * 15, wz + 5.5, -sd * 44, wz - 1, 1.2)], g.at(0, gz + 14.5, 0, gz, 2.4)),
    see: g.tell(['The gate', ['The jetty', (seaName ? 'A marine reserve protects the life of shallow coastal water: reefs, beds of seagrass and the beaches where turtles nest.' : 'A reserve on a lagoon, a backwater or an estuary protects shallow open water and its muddy margins, where fish breed and birds feed.') + ' Visitors usually see it from small boats that leave from a jetty like this one, with a shelter at its head.'],
      coral ? ['The reef flat', 'Coral grows only in clear, warm, shallow water. At the lowest tides the tops of a reef can stand just clear of the sea, and feet easily break growth that took many years.'] : seaName ? ['The tideline', 'Between the tides the shore is wet for part of the day and dry for the rest. Crabs, shellfish and wading birds feed here, and on some Indian beaches sea turtles come ashore at night to lay their eggs.']
      : ['The water\'s edge', 'Where shallow water meets the land, the mud is often wet for part of the day and dry for the rest. Crabs, shellfish and wading birds feed here. The birds in this model are plain white and grey waders, not a particular kind.'],
      ['The mangroves', (seaName ? 'Mangroves are trees that stand in salt water on stilt-like roots. They break the force of storm waves and shelter young fish, which is one reason why reserves on Indian coasts often protect them. ' : 'Mangroves are trees that stand in salt or brackish water on stilt-like roots. They often fringe sheltered creeks and lagoons near the coast, where they hold the mud together and shelter young fish. ') + VIEW]])
  };
}


// ---------------------------------------------------------------------------------------------------------------------------------
// pieces of a town: windows, blank frames, lines of bulbs, parked cars, town houses with shops, handcarts
// a row of n windows (or doors) on a wall face. side: 'S' faces +z, 'N' -z, 'E' +x, 'W' -x; (x, z) the middle of the face, len its length, y the sill
function winRow(b, x, z, side, len, n, y, ww, wh, o = {}) {
  const ns = side === 'S' || side === 'N', sg = side === 'S' || side === 'E' ? 1 : -1, tc = o.tc || WHITE, gc = o.gc || GLASS, S = b.S;
  for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * len / n, put = (e, a, hh, yy, cc, du = 0) => ns ? S.box(x + u + du, yy, z + sg * e / 2, a, hh, e, cc) : S.box(x + sg * e / 2, yy, z + u + du, e, hh, a, cc);
    put(.1, ww + .28, wh + .28, y - .14, tc); put(.16, ww, wh, y, gc); if (o.bars) { put(.2, .06, wh, y, tc); put(.2, ww, .06, y + wh * .58, tc); } if (o.sill) put(.3, ww + .5, .1, y - .24, tc); if (o.hood) put(.55, ww + .7, .09, y + wh + .16, o.hc || tc);
    if (o.grille) for (let j = 1; j < 5; j++) put(.22, .04, wh, y, '#2a2d2f', (j / 5 - .5) * ww); }
}
// a blank frame on a wall face (a poster case, a notice board, a shop sign): nothing is written in it
function frame(b, x, y, z, w, h, side, c = DARKWOOD, pc = PANEL) { const ns = side === 'S' || side === 'N', sg = side === 'S' || side === 'E' ? 1 : -1; ns ? b.S.box(x, y, z + sg * .04, w, h, .08, c).box(x, y + .1, z + sg * .1, w - .2, h - .2, .04, pc) : b.S.box(x + sg * .04, y, z, .08, h, w, c).box(x + sg * .1, y + .1, z, .04, h - .2, w - .2, pc); }
function bulbs(b, x1, y, z1, x2, z2, gap = .6, c = '#ffdf9a') { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / gap)); for (let i = 0; i <= n; i++) b.L.box(x1 + (x2 - x1) * i / n, y, z1 + (z2 - z1) * i / n, .11, .11, .11, c); }
const CARS = ['#c9c9c4', '#8a2a25', '#2f4a6b', '#e4e1d6', '#3a3d40', '#a8a08c', '#b9bcc0'];
function car(k, b, x, z, a, c) {
  const S = b.S, cs = Math.cos(a), sn = Math.sin(a), at = (u, v) => [x + u * sn + v * cs, z + u * cs - v * sn], [cx, cz] = at(-.2, 0);
  S.box(x, .3, z, 1.62, .62, 4, c, a).box(cx, .92, cz, 1.46, .5, 2.2, '#27333a', a).box(cx, 1.42, cz, 1.5, .07, 2.3, c, a);
  for (const u of [1.25, -1.3]) for (const v of [-1, 1]) { const [ax, az] = at(u, v * .55), [ex, ez] = at(u, v * .84); S.rod([ax, .32, az], [ex, .32, ez], .32, '#1f2224', 8, .32, 1); }
  k.block(x, z, Math.abs(cs) * 1.7 + Math.abs(sn) * 4, Math.abs(sn) * 1.7 + Math.abs(cs) * 4, 0, 1.5);
}
// an apron of asphalt, w by d, with bays marked along one long side (side -1: the -z edge) and a few cars standing in them
function parking(k, g, b, x, z, w, d, cars, side = -1) {
  g.patch(x, z, w, d, '#55585a', 'pave', Y.pave); const n = Math.floor((w - 1) / 2.7), x0 = x - n * 2.7 / 2, zb = z + side * (d / 2 - 2.7), free = Array.from({ length: n }, (_, i) => i);
  for (let i = 0; i <= n; i++) b.S.box(x0 + i * 2.7, Y.pave + .005, zb, .1, .03, 5, '#d8d6cc');
  for (let j = 0; j < Math.min(cars, n); j++) { const i = free.splice(g.ri(0, free.length - 1), 1)[0]; car(k, b, x0 + (i + .5) * 2.7, zb, (side > 0 ? PI : 0) + g.rg(-.04, .04), g.pick(CARS)); }
}
// a street lamp of the plain municipal kind is g.lampPost; this is a line of them
const lamps = (g, pts, lit = 1) => pts.forEach(([x, z], i) => g.lampPost(x, z, 4.4, { light: i < lit }));
// A town building of fl floors whose front faces +z: shops on the ground floor under awnings or a slab, a blank sign band, windows and sometimes a balcony above.
// o: c, roof ('flat', 'hip', 'gable', 'tin'), rc, open (shop fronts open, with goods), aw (awning colour, or 0), bal, m
function townHouse(k, g, b, x, z, w, d, fl, o = {}) {
  const st = g.style, c = o.c || st.plaster, fh = o.fh || 3.1, h = fl * fh + .15, S = b.S, zf = z + d / 2, M = o.m === 'wall' ? b.W : S, ns = Math.max(1, Math.round(w / 3.3)), tc = o.tc || st.trim;
  M.box(x, 0, z, w, h, d, c); S.box(x, 0, z, w + .16, .28, d + .16, dk(c, .25)); k.block(x, z, w, d, 0, h + 1);
  for (let i = 0; i < ns; i++) { const u = x + (i + .5 - ns / 2) * w / ns, sw = w / ns - .55, open = o.open ?? g.chance(.7);
    if (open) { S.box(u, .28, zf + .02, sw, 2.3, .06, '#2b2622'); for (let j = 0; j < 3; j++) S.box(u, .5 + j * .68, zf + .07, sw - .3, .05, .12, '#6b5540'); for (let j = 0; j < 9; j++) S.box(u + (j % 3 - 1) * sw * .28, .55 + Math.floor(j / 3) * .68, zf + .09, sw * .2, .32, .14, g.pick(['#c8442f', '#e0a11f', '#2f8f9d', '#e9e2d0', '#3f7f4b', '#c7276b', '#b98a4a'])); S.box(u, .28, zf + .45, sw, .62, .7, dk(c, .18)); }
    else { S.box(u, .28, zf + .03, sw, 2.3, .08, '#8d949a'); for (let j = 1; j < 7; j++) S.box(u, .28 + j * .33, zf + .08, sw, .03, .03, '#6f767b'); }
    if (o.aw !== 0) { const ac = o.aw || g.pick(AWN); S.slab([[u - sw / 2 - .15, 2.95, zf], [u + sw / 2 + .15, 2.95, zf], [u + sw / 2 + .15, 2.4, zf + 1.5], [u - sw / 2 - .15, 2.4, zf + 1.5]], .05, ac, dk(ac, .2)); } }
  S.box(x, fh - .02, zf + .05, w - .3, .55, .1, o.sign || PANEL);   // the sign band is blank
  if (o.aw === 0) { S.box(x, 2.75, zf + .6, w + .1, .12, 1.2, dk(c, .1)); }
  for (let f = 1; f < fl; f++) { winRow(b, x, zf, 'S', w - .5, Math.max(2, Math.round(w / 2.3)), f * fh + .95, .85, 1.35, { tc, bars: 1 }); if (o.bal && f === 1) { S.box(x, f * fh + .1, zf + .55, w - .4, .12, 1.1, dk(c, .12)); for (let q = 0; q <= Math.round(w / .9); q++) S.box(x - w / 2 + .3 + q * (w - .6) / Math.round(w / .9), f * fh + .22, zf + 1.05, .05, .85, .05, '#3a3d40'); S.box(x, f * fh + 1.05, zf + 1.05, w - .4, .06, .08, '#3a3d40'); } }
  if (fl > 1) for (const sgn of [-1, 1]) winRow(b, x + sgn * w / 2, z, sgn > 0 ? 'E' : 'W', d - 1, Math.max(1, Math.round(d / 3.4)), fh + .95, .8, 1.3, { tc });
  return roofOn(b, o.roof || 'flat', x, h, z, w, d, { c, rc: o.rc || st.roof, m: o.m === 'wall' ? 'wall' : 'smooth', rise: o.rise, ov: o.ov, turn: o.turn, par: o.par });
}
// the roofs and wall colours a town of this region shows
const townLook = g => { const key = g.style.key, tiled = ['kerala', 'dravida', 'kalinga'].includes(key), tin = ['himalaya', 'assam'].includes(key);
  return { roof: tiled ? 'hip' : tin ? 'tin' : 'flat', rc: tin ? g.pick(['#8a4a3c', '#5f7a6a', '#7d8488', '#9a3f33']) : g.style.roof, cols: key === 'maru' ? ['#e6d3a8', '#d9bf8f', '#efe2c4', '#cfa77c', '#e9d2c0'] : key === 'tibetan' ? ['#efe9dc', '#e4dccb', '#f3efe6'] : key === 'bengal' ? ['#e9dfc8', '#d9c6a8', '#cfd8cc', '#e6c9b8', '#c9d2d8'] : ['#efe6d2', '#e3d2b0', '#d6dccd', '#ead0c0', '#d2d9e0', '#e9e0b8'] }; };
// a handcart with a heap of goods on it, standing in the street
function handcart(k, b, x, z, a, goods = ['#d98a2b', '#c8442f', '#8aa83c']) {
  const S = b.S, cs = Math.cos(a), sn = Math.sin(a), at = (u, v) => [x + u * sn + v * cs, z + u * cs - v * sn];
  S.box(x, .78, z, 1.15, .09, 1.9, TIMBER, a); for (const u of [-.55, .55]) for (const v of [-1, 1]) { const [ax, az] = at(u, v * .5), [ex, ez] = at(u, v * .62); S.rod([ax, .4, az], [ex, .4, ez], .4, '#3a3d40', 10, .4, 1); }
  for (let i = 0; i < 6; i++) { const [gx, gz] = at((i % 3 - 1) * .55, (i < 3 ? -1 : 1) * .25); S.lathe(gx, .87, gz, [[.26, 0], [.2, .16], [.02, .24]], goods[i % goods.length], 7); }
  for (const v of [-1, 1]) { const [ax, az] = at(.95, v * .5), [ex, ez] = at(1.55, v * .5); S.rod([ax, .84, az], [ex, .95, ez], .025, TIMBER, 4); } k.block(x, z, 1.7, 1.7, 0, 1.2);
}

// ---- hall: a cinema, a public hall, or (where the row says no more) a public venue of no particular kind ----
const CINEMA = ['cinema', 'talkies', 'talkie', 'movie', 'movies', 'bioscope'];   // the names of single houses
const PLEX = ['multiplex', 'imax', 'inox', 'pvr', 'cinemax', 'cinepolis', 'cinépolis', 'cineplex', 'cinemall'], PLEX2 = ['cinemas', 'city gold', 'fame'];   // chains and houses of several screens; the second list only where no hall word stands beside it
const PUBHALL = ['hall', 'auditorium', 'theatre', 'theater', 'opera', 'sadan', 'bhavan', 'bhawan', 'bhavana', 'mancha', 'manch', 'gruha', 'gruh', 'nagargruh', 'griha', 'convention', 'mandapam', 'kendra', 'academy', 'rangmanch', 'kalakshetra', 'kala'];
const DECO = ['#e9dcbc', '#e3c7b0', '#cfdccb', '#dccfa6', '#c5d3de', '#e6cfd0'], DECO2 = ['#b5523a', '#2f6f7d', '#7b4a6a', '#3f6f5a', '#a8782f'];
function hall(k, p, g) {
  if (g.named('mall') && g.set.alt > 900 && ARCH.market) return ARCH.market(k, p, g);   // "The Mall" of a hill station is its promenade of shops
  if (g.named('studio', 'studios')) return venue(k, p, g);   // a film studio is no cinema: all that is known is that people come here
  if (g.named('mall')) return bigBox(k, p, g, 'mall');
  const pub = g.named(...PUBHALL), film = ['cinema', 'cinemas', 'multiplex', 'movie', 'movies'];   // a film or a studio mentioned in passing does not make a cinema
  if (g.named(...PLEX) || (!pub && g.named(...PLEX2)) || (g.named(...CINEMA) && g.opens('multiplex'))) return bigBox(k, p, g, 'plex');
  if (g.named(...CINEMA) || (g.named('theatre', 'theater') ? g.opens(...film) : !pub && !g.named('club', 'gymkhana') && g.opens(...film))) return cinema(k, p, g, false);
  if (pub || (!g.named('club', 'gymkhana') && g.opens('auditorium', 'theatre', 'theater', 'convention', 'conference', 'conferences', 'concert'))) return civic(k, p, g);
  return venue(k, p, g);
}
// A plain modern box on a city street: a multiplex cinema ('plex') or a shopping mall ('mall') with a glazed lobby and blank poster frames, or the closed
// shed of an indoor park ('indoor') with its doors under a canopy. Nothing is written anywhere on it.
function bigBox(k, p, g, kind) {
  const st = g.style, set = g.set, b = batch(), sd = g.chance(.5) ? 1 : -1, S = g.size, B = b.S, R = 78, shut = kind === 'indoor', mall = kind === 'mall', zf = 0, snow = shut && g.named('snow');
  const W = 30 + Math.round(S * 8), D = 24, H = (shut ? 10 : 12) + Math.round(S * 3), zc = zf - D / 2, C = g.pick(['#dcdfe0', '#e4e1d9', '#d2d9dc', '#e7e3da']), A = g.pick(shut ? BRIGHT : DECO2), joint = dk(C, .13), glass = '#3d5560', dark = '#2f383d', mull = '#e9ecec', np = Math.round(W / 3.4), lw = 15, lh = 6.2, ld = 4.4, zl = zf + ld;
  // the hall itself: cladding in wide panels, one band of colour, plant on the roof
  B.box(0, 0, zc, W, H, D, C).box(0, H, zc, W + .3, .45, D + .3, dk(C, .14)).box(0, 0, zc, W + .12, .45, D + .12, dk(C, .32)).box(0, H - 1.7, zc, W + .16, 1.1, D + .16, A); k.block(0, zc, W, D, 0, H + 3);
  for (let i = 1; i < np; i++) B.box(-W / 2 + i * W / np, .45, zf + .02, .07, H - 2.15, .07, joint); for (const s of [-1, 1]) for (let i = 1; i < 7; i++) B.box(s * (W / 2 + .02), .45, zf - i * D / 7, .07, H - 2.15, .07, joint);
  for (const [x, z, w, d, h] of [[-W * .22, zc - 3, 5, 3.4, 1.7], [W * .2, zc + 2, 3.6, 3.6, 1.3], [W * .3, zc - 6, 2.4, 5, 1.1]]) B.box(sd * x, H + .45, z, w, h, d, '#aab0b3');
  if (!shut) {   // a glass lobby stands out from the front; doors under a canopy
    B.box(0, 0, zf + ld / 2, lw, lh, ld, glass).box(0, lh, zf + ld / 2, lw + .5, .3, ld + .5, lt(C, .1)); k.block(0, zf + ld / 2, lw, ld, 0, lh + 1);
    for (let i = 0; i <= 8; i++) B.box(-lw / 2 + i * lw / 8, 0, zl + .02, .1, lh, .1, mull); for (const y of [2.6, 4.4]) B.box(0, y, zl + .02, lw, .1, .1, mull);
    for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) B.box(s * (lw / 2 + .02), 0, zf + i * ld / 3 + .05, .1, lh, .1, mull); B.box(s * (lw / 2 + .02), 2.6, zf + ld / 2, .1, .1, ld, mull); }
    B.box(0, 0, zl + .06, 3.7, 2.6, .08, '#1f2629').box(0, 0, zl + .1, .08, 2.6, .06, '#c9ccce'); for (const s of [-1, 1]) B.box(s * .25, 1, zl + .12, .05, .5, .05, '#d9dcdd');
    B.box(0, 2.95, zl + 1.7, 7.4, .22, 3.4, A).box(0, 3.17, zl + 1.7, 7.6, .06, 3.6, lt(A, .3)); for (const s of [-1, 1]) { B.post(s * 3.4, 0, zl + 3.1, .07, 2.95, '#c9ccce', .07, 6); k.block(s * 3.4, zl + 3.1, .2, .2, 0, 3); } for (const x of [-2.4, 0, 2.4]) b.L.box(x, 2.9, zl + 1.7, .34, .05, .34, '#fff1c9');
    if (mall) {   // rows of shop windows, a blank frame for the name
      for (const s of [-1, 1]) { const x0 = lw / 2 + .9, x1 = W / 2 - .9, n = Math.max(2, Math.round((x1 - x0) / 2.6)); for (const [y, h] of [[.7, 2.4], [4.4, 1.9], [7.4, 1.9]]) if (y + h < H - 1.9) winRow(b, s * (x0 + x1) / 2, zf, 'S', x1 - x0, n, y, (x1 - x0) / n - .5, h, { tc: mull, gc: glass }); }
      frame(b, 0, lh + .9, zf, 7.6, 2, 'S', A);
    } else {   // poster frames above the lobby and at eye level beside it: all blank
      const fh = Math.min(3.6, H - 2 - lh - 1); for (let i = 0; i < 4; i++) frame(b, (i - 1.5) * 3.5, lh + .8, zf, 2.7, fh, 'S', dark); for (const s of [-1, 1]) for (const f of [0, 1]) if (lw / 2 + 2.2 + f * 3 < W / 2 - 1.2) frame(b, s * (lw / 2 + 2.2 + f * 3), .9, zf, 2, 2.9, 'S', dark);
    }
  } else {   // an indoor park: doors and ticket windows under a deep canopy, a blank frame for the name, fins of colour on a wall without windows
    B.box(0, 0, zf + .06, 7.2, 2.7, .12, '#1f2629'); for (const x of [-2.4, 0, 2.4]) B.box(x, 0, zf + .13, .08, 2.7, .06, '#c9ccce'); B.box(0, 2.7, zf + .08, 7.6, .16, .16, A);
    B.box(0, 3.5, zf + 3, 13, .35, 6, A).box(0, 3.85, zf + 3, 13.2, .1, 6.2, lt(A, .3)); for (const s of [-1, 1]) { B.post(s * 5.9, 0, zf + 5.5, .14, 3.5, '#d9dcdd', .14, 8); k.block(s * 5.9, zf + 5.5, .34, .34, 0, 3.5); } for (const x of [-4, 0, 4]) b.L.box(x, 3.44, zf + 3, .4, .06, .4, '#fff1c9');
    frame(b, 0, 4.9, zf, 10, 2.3, 'S', A);
    for (const s of [-1, 1]) { winRow(b, s * 7.6, zf, 'S', 4.4, 2, 1.15, 1.2, .9, { tc: A, gc: '#1f2426', grille: 1 }); B.box(s * 7.6, 1.02, zf + .25, 4.4, .07, .45, TIMBER); if (W / 2 > 13.4) frame(b, s * 11.6, .9, zf, 1.8, 2.6, 'S', A);
      for (let i = 0; i < 3; i++) B.box(s * (W / 2 - 1 - i * 1.5), .45, zf + .2, .45, H - 2.15, .4, i % 2 ? lt(A, .4) : A);
      for (const e of [0, 1.2]) { const x = s * (3 - e); B.bar([x, .95, zf + 6.4], [x, .95, zf + 10.4], .05, .05, IRON); for (const z of [zf + 6.4, zf + 8.4, zf + 10.4]) B.box(x, 0, z, .05, .95, .05, IRON); k.block(x, zf + 8.4, .12, 4, 0, .95); } }
  }
  // the side: a steel escape stair in two flights, exit doors below
  { const x = -sd * (W / 2 + 1), z0 = zc + 4, gr = '#8f969a'; B.bar([x, 0, z0], [x, 3.2, z0 - 6], 1.4, .12, gr).bar([x, 3.2, z0 - 7.6], [x, 6.4, z0 - 1.6], 1.4, .12, gr); B.box(x, 3.1, z0 - 6.8, 1.6, .1, 1.7, gr).box(x, 6.3, z0 - .8, 1.6, .1, 1.7, gr);
    for (const [e, z] of [[-.75, z0 + .05], [.75, z0 + .05], [-.75, z0 - 7.6], [.75, z0 - 7.6]]) B.post(x + e, 0, z, .06, 7.4, gr, .06, 5); for (const e of [-.75, .75]) B.bar([x + e, 4.2, z0 - 7.6], [x + e, 7.4, z0 - 1.6], .05, .05, gr).bar([x + e, 1, z0], [x + e, 4.2, z0 - 6], .05, .05, gr);
    B.box(-sd * (W / 2 + .04), 6.4, z0 - .8, .08, 2.1, 1, dark); winRow(b, -sd * W / 2, zc - 4, sd > 0 ? 'W' : 'E', 8, 2, .45, 1.5, 2.2, { tc: joint, gc: '#5a6368' }); k.block(x, z0 - 3.8, 1.7, 8, 0, 7.4); g.keep(x, z0 - 3.8, 4); }
  // forecourt, street and the pavement beyond it; a blank pylon, lamps, benches, planters
  const zs = zf + 28, hw = Math.sqrt(R * R - (zs + 16) ** 2) - 2; g.pave(0, zf + 14, W + 12, 28); b.S.ribbon([[-hw, zs + 5], [hw, zs + 5]], 10, '#55585a', Y.pave); g.pave(0, zs + 13, hw * 2, 6, dk(st.pave, .06)); for (let x = -hw; x <= hw; x += 8) g.keep(x, zs + 5, 6.5);
  for (let x = -hw + 3; x < hw - 2; x += 5) b.S.box(x, Y.pave + .005, zs + 5, 2.2, .03, .14, '#d8d6cc'); b.W.box(0, 0, zs + .1, hw * 2, .2, .3, lt(st.pave, .1)); b.W.box(0, 0, zs + 9.9, hw * 2, .2, .3, lt(st.pave, .1));
  { const x = -sd * (W / 2 + 2.5), z = zs - 3; B.box(x, 0, z, 1.9, 7.6, .5, A).box(x, 7.6, z, 2.1, .16, .7, lt(A, .3)); for (let i = 0; i < 3; i++) for (const f of [-1, 1]) B.box(x, 1.5 + i * 2, z + f * .27, 1.5, 1.7, .04, PANEL); k.block(x, z, 1.9, .6, 0, 8); }
  const pl = [-12, -6.5, 6.5, 12].map(x => [x, zs - 6]); for (const [x, z] of pl) { b.W.box(x, 0, z, 1.7, .6, 1.7, dk(C, .28)); k.block(x, z, 1.7, 1.7, 0, .9); } if (set.flora !== 'none') k.scatter('bush', pl.map(([x, z]) => [x, .55, z, .85, g.rg(0, 6)]));
  lamps(g, [[-(W / 2 + 3), zs - 1.6], [W / 2 + 3, zs - 1.6], [-21, zs + 10.8], [21, zs + 10.8]], 2); g.bench(sd * (lw / 2 + 4.2), zf + 6.6, PI).bench(-sd * 9.2, zs - 6, PI).bench(-sd * 5, zs + 14.6, PI);
  parking(k, g, b, sd * (W / 2 + 9.6), zf - 12.2, 15.2, 22, 2 + Math.round(S * 4), 1); b.S.ribbon([[sd * (W / 2 + 9.6), zf - 1.2], [sd * (W / 2 + 9.6), zs]], 5, '#55585a', Y.pave); g.keep(sd * (W / 2 + 9.6), zf + 13, 3.6);
  const tk = set.trees.filter(t => t !== 'bush'); if (tk.length) for (const x of [-30, -12, 12, 30]) g.plant(g.pick(tk), x, zs + 12, 1.1);
  // the neighbours along the street: ordinary town houses with shops below
  { const look = townLook(g); for (const x of [-sd * (W / 2 + 15.5), -sd * (W / 2 + 24.5), sd * (W / 2 + 17.5), sd * (W / 2 + 26.5)]) { const w = g.rg(7, 8.4), d = g.rg(7, 9); townHouse(k, g, b, x, zs - 1.7 - d / 2, w, d, 2 + (g.chance(.5) ? 1 : 0), { c: g.pick(look.cols), roof: look.roof, rc: look.rc, bal: g.chance(.4) }); g.keep(x, zs - 1.7 - d / 2, 6.5); } }
  g.trees(30, 30, R + 30, { ok: (x, z) => z < zf - D - 5 || Math.abs(x) > W / 2 + 21 || z > zs + 20 }).birds(5, { z: 0, y: 26 }); b.flush(k);
  const side = ['The side wall', (shut ? 'From outside, a building like this tells little of what it holds: blank walls with few openings keep the cold, or the dark, in. ' : mall ? 'Behind its glass front a mall is mostly blank wall: the shops face inwards to a covered hall, and goods usually come in through a yard at the side or the back. ' : 'The halls themselves are closed boxes without windows, which keeps light and street noise out; plant on the roof usually cools the air. ') + 'An outside stair lets a crowd leave quickly. ' + VIEW];
  return {
    R, ground: mix(set.ground, '#8f8a7c', .35), label: shut ? 'indoor theme park' : mall ? 'shopping mall' : 'multiplex cinema', people: Math.round(14 + S * 12),
    ...g.stops([g.at(sd * 2.5, zs - 2.5, 0, zf, 5), shut ? g.at(-sd * 4.6, zf + 13, 0, zf, 3) : g.at(-sd * 2.5, zl + 9, 0, zl, 3), shut ? g.at(sd * 4.4, zf + 4.4, sd * 8, zf, 1.5) : g.at(sd * (lw / 2 + 2.2), zf + 7.5, sd * (lw / 2 + 3.6), zf, mall ? 2.2 : 2.4), g.at(-sd * (W / 2 + 8), zf + 5, -sd * W / 2, zc - 2, 4)], g.at(sd * 3, zs + 13.2, 0, zf, 5.5)),
    see: g.tell(['The forecourt', shut ? ['The entrance', 'An indoor park is usually one large closed hall: inside, the light and the temperature are made by machines, so that it can offer the same thing in every season.' + (snow ? ' A snow park usually keeps its hall below freezing and lends visitors warm coats and boots at the door.' : '')]
      : mall ? ['The glass lobby', 'Shopping malls in Indian cities usually stack their shops on several floors around a covered hall, often with a cinema of several screens on the top floor.']
        : ['The glass lobby', 'A multiplex is a cinema of several small halls under one roof, usually with a shared lobby where tickets and snacks are sold. In Indian cities most of them stand inside or beside a shopping mall.'],
      shut ? ['The ticket windows', 'Tickets are usually sold from windows beside the doors, and rails keep the queue in line. The frames on the wall are blank in this model.']
      : mall ? ['The shop windows', 'Glass doors, a guard at the entrance and frames for notices are common to most such buildings. Nothing is written on any board in this model.']
        : ['The poster frames', 'The frames on the front of a cinema usually carry the posters of the films now showing. Here they are blank: this map does not know what the real ones show.'], side])
  };
}
// A single-screen cinema of the Art Deco years on a town street: a tall front with a fin, a canopy with a blank marquee, the long auditorium behind
function cinema(k, p, g, mall) {
  const st = g.style, set = g.set, b = batch(), sd = g.chance(.5) ? 1 : -1, S = g.size, R = 78, W = 22 + Math.round(S * 6), Hf = 11 + Math.round(S * 3), Ha = Hf - 2.2, pw = 9, ph = 3.5, zf = 4, C = g.pick(DECO), A = g.pick(DECO2), T2 = lt(C, .35), look = townLook(g);
  const B = b.S, wing = (W - pw) / 2, wx = pw / 2 + wing / 2;
  // the front block, hollowed by the porch; the auditorium behind
  for (const s of [-1, 1]) { B.box(s * wx, 0, zf - 3, wing, Hf, 6, C); k.block(s * wx, zf - 3, wing, 6, 0, Hf + 4); }
  B.box(0, ph, zf - 3, pw, Hf - ph, 6, C).box(0, 0, zf - 4.5, pw, ph, 3, dk(C, .08)); k.block(0, zf - 4.5, pw, 3, 0, Hf); b.W.box(0, 0, zf - 1.5, pw, .15, 3, dk(st.pave, .1)); k.floor(0, zf - 1.5, pw, 3, .15);
  B.box(0, 0, zf - 19, W - 2, Ha, 26, dk(C, .06)); k.block(0, zf - 19, W - 2, 26, 0, Ha + 3); roofOn(b, 'tin', 0, Ha, zf - 19, W - 2, 26, { rc: '#8a8d8a', c: dk(C, .06), turn: true, rise: 2.2, ov: .4, m: 'smooth' });
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) B.box(s * (W / 2 - 1 + .12), 0, zf - 7.5 - i * 4.9, .3, Ha, .7, dk(C, .14)); for (let i = 0; i < 5; i++) B.box(s * (W / 2 - 1 + .06), Ha - 2.1, zf - 9.95 - i * 4.9, .12, .9, 2.4, '#3a4043');
    for (const i of [1, 3]) { const z = zf - 9.95 - i * 4.9; B.box(s * (W / 2 - 1 + .05), .1, z, .1, 2.3, 1.5, A).box(s * (W / 2 - .2), 0, z, 1.5, .12, 2.2, dk(st.pave, .1)).box(s * (W / 2 - 1 + .5), 2.6, z, 1, .08, 2, dk(C, .2)); } }
  // bands, strip windows and the stepped top
  for (const y of [ph + .25, Hf - 1.7, Hf - 1.1]) B.box(0, y, zf - 3, W + .16, .2, 6.16, A);
  B.box(0, Hf, zf - 3, W + .2, .5, 6.2, T2).box(0, Hf + .5, zf - 3, pw + 3, 1.1, 6, C).box(0, Hf + 1.6, zf - 3, pw + 3.2, .22, 6.2, A);
  for (const s of [-1, 1]) { winRow(b, s * wx, zf, 'S', wing - 1.6, 3, ph + 1.3, .8, Hf - ph - 4, { tc: T2, gc: '#2c3a42' }); for (const f of [0, 1]) frame(b, s * (pw / 2 + 1.5 + f * (wing - 3)), .7, zf, 1.6, 2.2, 'S', A); winRow(b, s * W / 2, zf - 3, s > 0 ? 'E' : 'W', 4, 2, ph + 1.3, .8, Hf - ph - 4, { tc: T2, gc: '#2c3a42' }); }
  if (mall) { for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) B.box((i - 2) * 1.7, ph + .9 + j * ((Hf - ph - 2.6) / 3), zf + .04, 1.55, (Hf - ph - 2.6) / 3 - .14, .08, j % 2 ? '#3d5560' : '#34484f'); }
  else { B.box(0, ph, zf + .45, 2.3, Hf + 3.4 - ph, .9, A); for (const e of [-.75, 0, .75]) B.box(e, ph, zf + .92, .22, Hf + 3.7 - ph, .12, T2); B.box(0, Hf + 3.4, zf + .45, 1.5, .7, .7, T2); }   // the fin, which carries the name of the house on the real thing: blank here
  // doors, ticket windows, the canopy and its marquee
  winRow(b, 0, zf - 3, 'S', 6.9, 3, .15, 1.9, 2.5, { tc: A, gc: '#3d5560', bars: 1 }); for (const s of [-1, 1]) { winRow(b, s * pw / 2, zf - 1.6, s > 0 ? 'W' : 'E', 2, 1, 1.15, 1.2, .85, { tc: A, gc: '#1f2426', grille: 1 }); B.box(s * (pw / 2 - .22), 1.02, zf - 1.6, .44, .07, 1.6, TIMBER); frame(b, s * pw / 2, 1.1, zf - .3, 1.0, 1.5, s > 0 ? 'W' : 'E', A); }
  const cw = pw + 3.4, cz = zf + 2.4; B.box(0, ph, cz, cw, .3, 4.8, T2).box(0, ph + .3, cz, cw + .1, .12, 4.9, A); for (const s of [-1, 1]) B.rod([s * (cw / 2 - .5), ph + .3, zf + 4.3], [s * (cw / 2 - .5), ph + 3.6, zf + .1], .04, IRON, 5);
  for (let i = 0; i < 5; i++) for (const j of [0, 1]) b.L.box((i - 2) * 2.3, ph - .06, zf + 1.4 + j * 2, .34, .06, .34, '#fff1c9');
  if (!mall) { B.box(0, ph + .42, zf + 4.5, cw - 1.2, 2, .16, IRON).box(0, ph + .56, zf + 4.6, cw - 1.6, 1.72, .05, PANEL); bulbs(b, -(cw - 1.2) / 2, ph + 2.48, zf + 4.62, (cw - 1.2) / 2, zf + 4.62); bulbs(b, -(cw - 1.2) / 2, ph + .36, zf + 4.62, (cw - 1.2) / 2, zf + 4.62);
    for (const s of [-1, 1]) { B.box(s * (cw / 2 - .1), ph + .42, zf + 2.6, .16, 1.5, 3.4, IRON).box(s * (cw / 2 - .0), ph + .56, zf + 2.6, .05, 1.22, 3, PANEL); } }
  // the forecourt, the street and the houses beside the cinema
  const zs = zf + 14, hw = Math.sqrt(R * R - (zs + 30) ** 2) - 2; g.pave(0, zf + 7, W + 12, 14); b.S.ribbon([[-hw, zs + 5], [hw, zs + 5]], 10, '#55585a', Y.pave); g.pave(0, zs + 13, hw * 2, 6, dk(st.pave, .06)); for (let x = -hw; x <= hw; x += 8) g.keep(x, zs + 5, 6.5);
  for (let x = -hw + 3; x < hw - 2; x += 5) b.S.box(x, Y.pave + .005, zs + 5, 2.2, .03, .14, '#d8d6cc'); b.W.box(0, 0, zs + .1, hw * 2, .2, .3, lt(st.pave, .1)); b.W.box(0, 0, zs + 9.9, hw * 2, .2, .3, lt(st.pave, .1));
  { let x = -hw + 1; while (x < hw - 8) { const w = g.rg(7, 10.5), fl = g.ri(1, 3), d = g.rg(8, 11), cx = x + w / 2; if (Math.abs(cx) > 9 + w / 2) turned(k, g, b, cx, zs + 16.6 + d / 2, 2, (k2, g2) => { townHouse(k2, g2, b, cx, zs + 16.6 + d / 2, w, d, fl, { c: g.pick(look.cols), roof: look.roof, rc: look.rc, bal: g.chance(.5) }); g2.keep(cx, zs + 16.6 + d / 2, w / 2 + 2); }); x += w + g.rg(.4, 2.6); } }   // the houses across the street
  for (const s of [-1, 1]) { let x = s * (W / 2 + (s === sd ? 19 : 2.5)); for (let i = 0; i < 3; i++) { const w = g.rg(7, 10.5), fl = g.ri(1, 3), d = g.rg(8, 11); if (Math.abs(x) + w > hw - 3) break; townHouse(k, g, b, x + s * w / 2, zs - .6 - d / 2, w, d, fl, { c: g.pick(look.cols), roof: look.roof, rc: look.rc, bal: g.chance(.5) }); g.keep(x + s * w / 2, zs - d / 2, w / 2 + 2); x += s * (w + g.rg(.4, 2.2)); } }
  parking(k, g, b, sd * (W / 2 + 9.5), zf - 1, 15, 22, 2 + Math.round(S * 3), 1); railing(k, b, sd * (W / 2 + 2.2), zs - 1, sd * (W / 2 + 16.8), zs - 1, 1, IRON);
  // queue rails, a snack cart, boards, benches and lamps
  for (const s of [-1, 1]) for (const e of [0, 1.1]) { const x = s * (pw / 2 - .7 - e); B.bar([x, .95, zf + .4], [x, .95, zf + 5.4], .05, .05, IRON); for (const z of [zf + .4, zf + 2.9, zf + 5.4]) B.box(x, 0, z, .05, .95, .05, IRON); k.block(x, zf + 2.9, .12, 5, 0, .95); }
  handcart(k, b, -sd * (pw / 2 + 4.6), zf + 7.4, sd * .5); B.post(-sd * (pw / 2 + 4.6), 0, zf + 8.8, .03, 2.3, IRON, .03, 5); b.D.lathe(-sd * (pw / 2 + 4.6), 2.15, zf + 8.8, [[1.2, 0], [.05, .35]], g.pick(AWN), 8);
  bigBoard(k, b, -sd * (W / 2 + 1.5), zf + 9.5, sd * .9, 2.8, IRON); g.bench(sd * (pw / 2 + 3.5), zf + 7, PI).bench(-sd * 5, zs + 14.6, PI);
  lamps(g, [[-(W / 2 + 3), zs - 1.6], [W / 2 + 3, zs - 1.6], [-21, zs + 10.8], [21, zs + 10.8]], 2);
  const tk = set.trees.filter(t => t !== 'bush'); if (tk.length) for (const x of [-30, -12, 12, 30]) g.plant(g.pick(tk), x, zs + 12, 1.1);
  g.trees(30, 30, R + 30, { ok: (x, z) => z < zf - 34 || Math.abs(x) > hw + 2 || z > zs + 30 }).birds(5, { z: 0, y: 26 }); b.flush(k);
  return {
    R, ground: mix(set.ground, '#8f8a7c', .35), label: mall ? 'shopping mall' : 'cinema hall', people: Math.round(14 + S * 12),
    ...g.stops([g.at(sd * 3, zs + 3.5, 0, zf, 6), g.at(-sd * 2.2, zf + 9.5, 0, zf + 4, 4.6), g.at(sd * 1.2, zf - .9, -sd * 4.4, zf - 1.6, 1.5), g.at(sd * (W / 2 + 13.5), zf + 12.6, sd * (W / 2 + 1), zf - 16, 3)], g.at(sd * 3.5, zs + 11.6, 0, zf, 7)),
    see: g.tell(['The street front', mall ? ['The entrance canopy', 'Shopping malls in Indian cities usually stack their shops on several floors around a covered hall, often with a cinema of several screens on the top floor.'] : ['The marquee', 'Cinemas built in Indian towns between the 1930s and the 1960s often have a tall front in the Art Deco manner, a deep canopy and a frame above it for the name of the film now showing. The frame here is blank: this map does not know what the real one shows.'],
      ['The ticket windows', mall ? 'Glass doors, a guard at the entrance and a blank frame for notices are common to most such buildings. Nothing is written on any board in this model.' : 'Tickets are usually sold from small barred windows beside the doors, and the cases on the walls hold posters of the films to come. Here the cases are empty.'],
      ['The side yard', 'The hall itself is a long plain box with few windows: light and street noise are kept out, and side doors let the audience leave quickly. ' + VIEW]])
  };
}
// A public hall: a town hall, an auditorium or a theatre with a raised front, columns and wide steps, set back behind a forecourt
function civic(k, p, g) {
  const st = g.style, set = g.set, b = batch(), sd = g.chance(.5) ? 1 : -1, S = g.size, R = 84, W = 30 + Math.round(S * 12), D = 17, ph = 1.3, zf = 3, H = 8 + Math.round(S * 2.5), C = st.plaster, T2 = st.trim, key = st.key;
  const tiled = ['kerala', 'kalinga'].includes(key), tin = ['himalaya', 'assam', 'tibetan'].includes(key), mughal = ['maru', 'nagara'].includes(key), pw = 15, B = b.S, y0 = ph, zc = zf - D / 2;
  const top = g.plinth(0, zf + 1.75 - (D + 5.5) / 2 + 1.75, W + 3, D + 5.5, ph, st.stone, { steps: 'S', sw: pw - 1 });
  b.W.box(0, y0, zc, W, H, D, C); k.block(0, zc, W, D, y0, y0 + H + 3);
  B.box(0, y0 + H, zc, W + .5, .28, D + .5, T2).box(0, y0 + H * .5 - .1, zc, W + .12, .2, D + .12, T2).box(0, y0, zc, W + .16, .5, D + .16, dk(C, .14));
  // the portico: columns, a beam and a pediment, a flat top with kiosks or a tiled porch, after the region
  const n = 6, cr = .43, ch = H - 1.1;
  for (let i = 0; i < n; i++) { const x = -pw / 2 + .6 + i * (pw - 1.2) / (n - 1), z = zf + 2.9; B.box(x, y0, z, 1.15, .3, 1.15, T2); mughal ? B.box(x, y0 + .3, z, .78, ch - .6, .78, st.stone) : B.post(x, y0 + .3, z, cr, ch - .6, lt(C, .3), cr * .86, 12); B.box(x, y0 + ch - .3, z, 1.1, .3, 1.1, T2); k.block(x, z, .9, .9, y0, y0 + ch); }
  B.box(0, y0 + ch, zf + 1.7, pw, 1.1, 3.5, C).box(0, y0 + ch + .78, zf + 1.7, pw + .3, .2, 3.8, T2);
  if (tiled || tin) { roofOn(b, tiled ? 'hip' : 'tin', 0, y0 + H + .28, zc, W, D, { rc: st.roof, c: C, ov: 1, rise: tiled ? 4.2 : 3 }); roofOn(b, 'gable', 0, y0 + H + .1, zf + 1.7, pw, 3.6, { rc: st.roof, c: C, turn: true, rise: 2.6, ov: .5 }); }
  else { for (const [ox, oz, w, d] of [[0, D / 2, W + .3, .3], [0, -D / 2, W + .3, .3], [W / 2, 0, .3, D], [-W / 2, 0, .3, D]]) b.W.box(ox, y0 + H + .28, zc + oz, w, .8, d, C);
    if (mughal) { B.slab([[-pw / 2 - .4, y0 + ch + .3, zf + 3.4], [pw / 2 + .4, y0 + ch + .3, zf + 3.4], [pw / 2 + .4, y0 + ch - .25, zf + 4.5], [-pw / 2 - .4, y0 + ch - .25, zf + 4.5]], .1, T2); B.box(0, y0 + H + .1, zf + 1.7, pw, .9, 3.5, C); for (const s of [-1, 1]) for (const x of [pw / 2 - 1.2, W / 2 - 1.6]) k.chhatri(s * x, y0 + H + (x < pw / 2 ? 1 : 1.08), x < pw / 2 ? zf + 1.7 : zf - 1.6, 1.5, T2, st.roof); }
    else roofOn(b, 'gable', 0, y0 + H + .1, zf + 1.7, pw, 3.6, { rc: dk(T2, .25), c: C, turn: true, rise: 2.5, ov: .35 }); }
  // doors under the portico, windows in the wings and round the sides
  winRow(b, 0, zf, 'S', 10.5, 3, y0 + .1, 1.8, 3.1, { tc: T2, gc: DARKWOOD, bars: 1 }); winRow(b, 0, zf, 'S', 10.5, 3, y0 + 4.2, 1.6, Math.min(1.9, H - 5.6), { tc: T2, bars: 1 });
  const wl = W / 2 - pw / 2 - .8, wn = Math.max(2, Math.round(wl / 2.9)), f2 = H > 7.5; for (const s of [-1, 1]) { const x = s * (pw / 2 + .4 + wl / 2); winRow(b, x, zf, 'S', wl, wn, y0 + 1.2, 1.2, 2.1, { tc: T2, bars: 1, sill: 1, hood: mughal }); if (f2) winRow(b, x, zf, 'S', wl, wn, y0 + H * .5 + 1, 1.2, 1.9, { tc: T2, bars: 1, sill: 1 }); frame(b, s * (pw / 2 - 1.1), y0 + 1.3, zf, 1.5, 1.2, 'S');
    winRow(b, s * W / 2, zc, s > 0 ? 'E' : 'W', D - 2, 4, y0 + 1.2, 1.2, 2.1, { tc: T2, bars: 1, sill: 1 }); if (f2) winRow(b, s * W / 2, zc, s > 0 ? 'E' : 'W', D - 2, 4, y0 + H * .5 + 1, 1.2, 1.9, { tc: T2, bars: 1, sill: 1 }); }
  winRow(b, 0, zf - D, 'N', W - 3, Math.round(W / 4), y0 + 1.2, 1.2, 2.1, { tc: T2, bars: 1 });
  // the forecourt: a walk between lawns, hedges and beds; a gate in a railing; lamps, benches and a blank board
  const zg = zf + 33, fw = W + 14; g.pave(0, (zf + 6 + zg) / 2 + 1, 9, zg - zf - 4).pave(0, zf + 8.2, fw, 6.4);
  for (const s of [-1, 1]) { const lx = s * (4.5 + (fw / 2 - 4.5) / 2), lw = fw / 2 - 4.5 - 1; g.lawn(lx, zf + 21.5, lw, 19).hedge(lx, zf + 12.6, lx + .01, zf + 30.4, .8, '#4c7a37', lw > 6 ? 1 : .8); g.bed(lx - s * (lw / 2 - 1.6), zf + 21.5, 2, 14, 14); g.keep(lx, zf + 21.5, 3); }
  for (const s of [-1, 1]) { b.W.box(s * 5.4, 0, zg, 1.1, 3.2, 1.1, st.stone); B.box(s * 5.4, 3.2, zg, 1.4, .2, 1.4, T2); b.L.box(s * 5.4, 3.5, zg, .4, .4, .4, '#ffe2a8'); k.block(s * 5.4, zg, 1.1, 1.1, 0, 4); const x1 = s * 6, x2 = s * (fw / 2 + 4); b.W.box((x1 + x2) / 2, 0, zg, Math.abs(x2 - x1), .7, .4, st.stone); for (let x = Math.min(x1, x2) + .3; x < Math.max(x1, x2); x += .45) B.box(x, .7, zg, .05, 1.1, .05, IRON); B.box((x1 + x2) / 2, 1.75, zg, Math.abs(x2 - x1), .06, .08, IRON); k.block((x1 + x2) / 2, zg, Math.abs(x2 - x1), .4, 0, 1.9); }
  lamps(g, [[-6.2, zf + 13], [6.2, zf + 13], [-6.2, zf + 28], [6.2, zf + 28]], 2); g.bench(-6.4, zf + 20.5, -PI / 2).bench(6.4, zf + 20.5, PI / 2); bigBoard(k, b, -sd * 9.5, zg - 2.6, sd * .35, 3);
  parking(k, g, b, sd * (fw / 2 + 12), zf + 18, 16, 24, 2 + Math.round(S * 4), -1); g.path([[sd * (fw / 2 - .5), zf + 8.2], [sd * (fw / 2 + 4), zf + 8.2]], 3, dk(st.pave, .05));
  const tk = set.trees.filter(t => t !== 'bush'); if (tk.length) for (let x = -fw / 2 - 2; x <= fw / 2 + 2.1; x += (fw + 4) / 6) if (Math.abs(x) > 9) g.plant(tk[0], x, zg + 4.5, 1.15);
  g.trees(34, 26, R + 30, { ok: (x, z) => z < zf - D - 6 || Math.abs(x) > fw / 2 + (x * sd > 0 ? 22 : 3) }).scatter('bush', 14, 20, R).birds(5, { z: 0, y: 26 }); b.flush(k);
  return {
    R, ground: set.ground, label: 'public hall',
    ...g.stops([g.at(sd * 1.5, zg + 3.5, 0, zf, 4.5), g.at(-sd * 2, zf + 12.5, 0, zf + 2, y0 + 3.4), [sd * (pw / 2 + 2.6), zf + 2.1, -sd * pw / 2, y0 + 2.4, zf + 1.3], g.at(sd * (fw / 2 + 4.5), zf + 24, 0, zc, 5)], g.at(sd * 2, zg + 8.5, 0, zf, 5.5)),
    see: g.tell(['The gate', ['The steps and the portico', mughal ? 'Public halls built in north and west India in the last century and a half often mix the plan of a European assembly hall with Indian piers, deep stone eaves and roof kiosks.' : 'Town halls, theatres and auditoriums built in India in the last two centuries often borrow the columns, pediment and wide steps of European classical buildings.'],
      ['The doors', 'Halls like this are usually let for meetings, concerts, plays and exhibitions, so the notices by the doors change from week to week. The frames here are blank.'], ['The forecourt', 'A forecourt of lawns and a carriage sweep sets such a building apart from the street and gives a crowd somewhere to gather before the doors open. ' + VIEW]])
  };
}
// A public venue of no particular kind: all that the row tells is that people come here. A reception building with a verandah, a court, a lawn with a stage
function venue(k, p, g) {
  const st = g.style, set = g.set, b = batch(), sd = g.chance(.5) ? 1 : -1, S = g.size, R = 78, W = 20 + Math.round(S * 8), D = 9, H = 3.7, zf = 2, C = st.plaster, key = st.key, club = g.named('club', 'gymkhana');
  const kind = ['kerala', 'dravida', 'kalinga', 'bengal'].includes(key) ? 'hip' : ['himalaya', 'assam'].includes(key) ? 'tin' : 'flat', rc = st.roof, zc = zf - D / 2, B = b.S;
  const y0 = g.plinth(0, zc + 1.6, W + 2, D + 4.6, .45, st.stone, { steps: 'S', sw: 7 });
  b.W.box(0, y0, zc, W, H, D, C); k.block(0, zc, W, D, y0, y0 + H + 3); B.box(0, y0, zc, W + .14, .4, D + .14, dk(C, .16));
  const nd = Math.max(3, Math.round(W / 4.2)); for (let i = 0; i < nd; i++) { const x = (i + .5 - nd / 2) * (W - 1) / nd, door = i === Math.floor(nd / 2) || (nd > 4 && (i === 0 || i === nd - 1)); door ? winRow(b, x, zf, 'S', 2, 1, y0 + .05, 1.5, 2.5, { tc: st.trim, gc: DARKWOOD, bars: 1 }) : i % 2 ? frame(b, x, y0 + 1.1, zf, 1.9, 1.3, 'S') : winRow(b, x, zf, 'S', 2, 1, y0 + 1.05, 1.3, 1.6, { tc: st.trim, bars: 1, sill: 1 }); }
  for (const s of [-1, 1]) winRow(b, s * W / 2, zc, s > 0 ? 'E' : 'W', D - 1.5, 2, y0 + 1.05, 1.2, 1.6, { tc: st.trim, bars: 1, sill: 1 }); winRow(b, 0, zf - D, 'N', W - 2, nd, y0 + 1.05, 1.2, 1.6, { tc: st.trim, bars: 1 });
  // the verandah along the front and the roof over all
  const vn = Math.max(4, Math.round(W / 3.2) + 1), vz = zf + 2.9; for (let i = 0; i < vn; i++) { const x = -W / 2 + .3 + i * (W - .6) / (vn - 1); kind === 'flat' ? b.W.box(x, y0, vz, .5, H - .35, .5, C) : B.post(x, y0, vz, .13, H - .5, kind === 'tin' ? WHITE : TIMBER, .11, 8); k.block(x, vz, .5, .5, y0, y0 + H); }
  if (kind === 'flat') { B.box(0, y0 + H - .35, zf + 1.6, W + .4, .35, 3.4, lt(C, .08)); roofOn(b, 'flat', 0, y0 + H, zc, W, D, { rc: dk(C, .2), c: C }); B.box(0, y0 + H, zf + 1.6, W + .5, .12, 3.5, dk(C, .2)); }
  else { roofOn(b, kind, 0, y0 + H, zc, W, D, { rc, c: C, ov: .7, rise: kind === 'tin' ? 2.2 : 3.2 }); B.slab([[-W / 2 - .5, y0 + H + .05, zf - .1], [W / 2 + .5, y0 + H + .05, zf - .1], [W / 2 + .5, y0 + H - .75, zf + 3.5], [-W / 2 - .5, y0 + H - .75, zf + 3.5]], .1, rc, dk(rc, .25)); B.box(0, y0 + H - .62, vz, W, .16, .18, kind === 'tin' ? WHITE : TIMBER); }
  for (const s of [-1, 1]) { B.box(s * (W / 2 - 2.4), y0 + .42, zf + .5, 2, .07, .45, TIMBER).box(s * (W / 2 - 3.2), y0, zf + .5, .08, .42, .4, DARKWOOD).box(s * (W / 2 - 1.6), y0, zf + .5, .08, .42, .4, DARKWOOD); k.block(s * (W / 2 - 2.4), zf + .5, 2, .45, y0, y0 + .5); }
  // the court before it: paving, a tree on a round platform, a kiosk, lamps and benches
  const zg = zf + 30, cw = W + 10; g.pave(0, zf + 15.2, cw, 21).path([[0, zf + 25], [0, zg + 12]], 5, st.pave);
  const tx = -sd * (cw / 2 - 6), tz = zf + 17, tk = set.trees.find(t => !['bush', 'cypress', 'palm'].includes(t)) || set.trees.find(t => t !== 'bush'); b.W.lathe(tx, 0, tz, [[2.7, 0], [2.7, .5], [2.5, .5]], st.stone, 18); b.G.disc(tx, .51, tz, 2.5, 2.5, g.white(mix(set.ground, '#6b4f38', .4)), 18); k.block(tx, tz, 4.6, 4.6, 0, .5); g.keep(tx, tz, 3.4); if (tk) k.scatter(tk, [[tx, .5, tz, 1.25, g.rg(0, 6)]]);
  cabin(k, g, b, sd * (cw / 2 - 3.5), zf + 21.5, 3.6, 3, 2.6, { c: lt(C, .1), roof: kind === 'flat' ? 'flat' : kind, rc, door: 'N', blind: sd > 0 ? 'W' : 'E', m: 'smooth' }); { const x = sd * (cw / 2 - 3.5) - sd * 1.83, z = zf + 21.5, ac = g.pick(AWN); B.box(x, 1.05, z, .1, 1, 1.6, '#2b2622').box(x - sd * .25, .98, z, .5, .08, 1.9, TIMBER); B.slab([[x, 2.45, z - 1.3], [x, 2.45, z + 1.3], [x - sd * 1.3, 2.05, z + 1.3], [x - sd * 1.3, 2.05, z - 1.3]], .06, ac, dk(ac, .2)); g.keep(sd * (cw / 2 - 3.5), z, 4); }
  lamps(g, [[-4.4, zf + 7.5], [4.4, zf + 7.5], [-(cw / 2 - 1), zf + 24.6], [cw / 2 - 1, zf + 24.6]], 2); g.bench(tx + sd * 4.2, tz, sd * PI / 2).bench(sd * (cw / 2 - 9), zf + 9.4, PI); bigBoard(k, b, -sd * 5.6, zf + 27.4, sd * .3, 2.8);
  // the lawn with its stage, the parking apron and the boundary
  const lx = -sd * (cw / 2 + 15), lz = zf + 6; g.lawn(lx, lz, 24, 34); const sy = g.plinth(lx - sd * 5, lz - 9, 9, 6, .7, st.stone, { steps: sd > 0 ? 'E' : 'W', sw: 3 }); for (const i of [-1, 1]) for (const j of [-1, 1]) { B.post(lx - sd * 5 + i * 4.1, sy, lz - 9 + j * 2.6, .11, 3, TIMBER, .1, 6); k.block(lx - sd * 5 + i * 4.1, lz - 9 + j * 2.6, .25, .25, sy, sy + 3); }
  roofOn(b, kind === 'flat' ? 'hip' : kind, lx - sd * 5, sy + 3, lz - 9, 8.6, 5.6, { rc, c: TIMBER, m: 'smooth', ov: .6 }); g.keep(lx - sd * 5, lz - 9, 7).hedge(lx - 12, lz + 17.4, lx + 12, lz + 17.4, .8);
  parking(k, g, b, sd * (cw / 2 + 11), zf + 9, 16, 24, 2 + Math.round(S * 3), -1);
  for (const s of [-1, 1]) { b.W.box(s * 3.4, 0, zg, .9, 2.6, .9, st.stone); B.box(s * 3.4, 2.6, zg, 1.15, .18, 1.15, st.trim); k.block(s * 3.4, zg, .9, .9, 0, 3); const x1 = s * 3.9, x2 = s * (cw / 2 + 20); b.W.box((x1 + x2) / 2, 0, zg, Math.abs(x2 - x1), 1, .4, st.stone); B.box((x1 + x2) / 2, 1, zg, Math.abs(x2 - x1), .08, .5, st.trim); k.block((x1 + x2) / 2, zg, Math.abs(x2 - x1), .4, 0, 1.2); }
  g.trees(40, 22, R + 30, { ok: (x, z) => (z < zf - D - 4 || z > zg + 2 || Math.abs(x) > cw / 2 + 26) }).scatter('bush', 20, 16, R, { ok: (x, z) => z > zg + 1 || z < zf - D - 3 }).scatter('flower', 60, 4, 30, { x: lx, z: lz + 12 }).birds(5, { z: 0, y: 24 }); b.flush(k);
  return {
    R, ground: set.ground, label: club ? 'club house' : 'public venue',
    ...g.stops([g.at(sd * 1, zg + 4, 0, zf, 3), g.at(sd * 2, zf + 11, -sd * 1, zf, 2.4), g.at(-sd * (cw / 2 + 5), zf + 13, lx - sd * 5, lz - 9, 2), g.at(sd * (cw / 2 + 3.5), zf + 27, sd * (cw / 2 + 11), zf, 1.5)], g.at(sd * 1.5, zg + 8.5, 0, zf, 3)),
    see: g.tell(['The gate', ['The verandah', club ? 'Clubs in Indian towns usually keep a long, low house with a deep verandah where members sit out of the sun. This model shows that common pattern and nothing that is particular to this club.' : 'This map holds little about this place beyond its name and a few words, so the model shows only what most public venues in the region share: a reception building with a shaded verandah.'],
      ['The lawn and the stage', 'Open ground beside such a building is often used for gatherings, fairs and performances, with a covered platform at one end.'], ['The court', 'Visitors usually arrive in a paved court with a kiosk, a notice board and room to park. The board here is blank. ' + VIEW]])
  };
}


// ---- stadium: stands round a field. An oval for cricket; a pitch inside a running track for football and hockey; an oval course between rails for racing ----
const SEATS = ['#2f6fa8', '#d98a2b', '#3f8f5a', '#c8442f', '#e0c23a', '#7d8a94', '#2f8f9d'];
// a board for scores with nothing on it: rows of empty panels
function scoreboard(k, b, x, z, w, h, c = '#22282b') {
  const S = b.S; for (const s of [-1, 1]) S.box(x + s * (w / 2 - .4), 0, z - .3, .4, 2.6, .4, IRON); S.box(x, 2.6, z - .3, w, h, .5, c);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) S.box(x + (i - 1.5) * w / 4.3, 2.6 + .4 + j * (h - .5) / 3, z - .03, w / 5.2, (h - .5) / 3 - .35, .06, j === 2 && i > 0 && i < 3 ? '#39434a' : '#2f383d'); k.block(x, z - .3, w, .6, 0, 2.6 + h);
}
function stadium(k, p, g) {
  const st = g.style, set = g.set, b = batch(), sd = g.chance(.5) ? 1 : -1, S = g.size, B = b.S;
  // Which game: the sight's own name decides, and where the name is silent the opening of its description. With neither, the ground is the common
  // multi-purpose one (a field inside a running track); a place whose words speak of no stadium, ground or sport at all gets the same field unmarked.
  const nm = (...w) => g.named(...w), op = (...w) => g.opens(...w), silent = !nm('cricket', 'football', 'soccer', 'hockey', 'athletics', 'athletic', 'race', 'racecourse', 'race course', 'turf', 'derby', 'circuit', 'speedway', 'raceway', 'velodrome', 'karting', 'indoor');
  const stroll = op('stroll', 'walk', 'walks', 'walking', 'recreation', 'jogging', 'promenade', 'park');   // a "Race Course" that its own description calls a place to walk
  const motor = nm('circuit', 'speedway', 'raceway', 'karting') || (silent && op('motor', 'motorsport', 'motorsports', 'formula')), velo = nm('velodrome'), horse = !motor && !velo && !stroll && (nm('race', 'racecourse', 'race course', 'turf', 'derby') || (silent && op('racecourse', 'race course', 'horse', 'horses'))), race = motor || velo || horse;
  const indoor = !race && (nm('indoor') || (silent && op('indoor') && !op('outdoor', 'multipurpose', 'multi-purpose'))), hockey = !race && !indoor && (nm('hockey') || (silent && op('hockey') && !op('cricket', 'football', 'soccer')));
  const cricket = !race && !indoor && !hockey && (nm('cricket') || (silent && op('cricket') && !op('football', 'soccer', 'athletics'))), mode = race ? 'race' : indoor ? 'hall' : cricket ? 'cricket' : 'field';
  const quiet = mode === 'field' && !hockey && !nm('football', 'soccer', 'athletics', 'athletic') && (nm('pool', 'swimming', 'parade', 'esplanade') || (stroll && nm('race', 'racecourse', 'race course')) || (!nm('stadium', 'stadia', 'ground', 'grounds', 'sports', 'sport', 'gymkhana', 'krirangan', 'oval', 'ovals', 'club', 'academy', 'maidan') && !op('stadium', 'football', 'soccer', 'athletics', 'sports', 'sport')));
  const plain = !indoor && (quiet || (!nm('stadium', 'stadia', 'arena') && nm('ground', 'grounds', 'gymkhana', 'maidan', 'club', 'oval', 'ovals', 'academy', 'centre', 'center')));   // a club or town ground: a pavilion, a short stand and grass banks
  const [a, c] = { cricket: [44, 40], field: [51, 35], race: [56, 36], hall: [30, 22] }[mode], rb = (a + c) / 2, sx = a / rb, sz = c / rb, nt = plain ? 6 + Math.round(S * 3) : indoor ? 8 + Math.round(S * 4) : 10 + Math.round(S * 8), tr = .8, ri = .45, r0 = rb + 3, rT = r0 + nt * tr, top = 1 + nt * ri, r1 = rT + 2.6, full = indoor || (mode !== 'race' && !plain && S > .3);
  const R = indoor ? 76 : mode === 'cricket' ? 86 : 88, zin = r0 * sz, zout = (r1 + .4) * sz, GAP = 9, conc = '#c9c5b9', wallc = g.pick(['#e9e2d0', '#e3d9c2', '#dcd9cf', '#e6dccb']), riser = '#b3afa4', sc = [g.pick(SEATS), g.pick(SEATS)], seatc = i => sc[Math.floor(i / 4) % 2];
  const at = (t, r) => [Math.cos(t) * r * sx, -Math.sin(t) * r * sz], G0 = 1.5 * PI, dA = (GAP / 2 + .2) / (r0 * sx), aw = 3.5 / (r0 * sx), A1 = dA + aw, pa = mode === 'race' || indoor ? 0 : 19 / (r0 * sx);
  // solid ground a visitor cannot enter: squares along an arc
  const ring = (tA, tB, r, size, h) => { const m = Math.max(1, Math.ceil(Math.abs(tB - tA) * r * Math.max(sx, sz) / (size - .4))); for (let i = 0; i < m; i++) { const [x, z] = at(tA + (tB - tA) * (i + .5) / m, r); k.block(x, z, size, size, 0, h); } };
  // the stands: tiers of seats in a ring of sectors, with an outer wall
  const tail = [[r1, top], [r1, top + 1.1], [r1 + .4, top + 1.1], [r1 + .4, 0]], tailc = [conc, wallc, conc, wallc];
  const prof = [[r0, 0], [r0, 1]], cols = [conc]; for (let i = 0; i < nt; i++) { prof.push([r0 + (i + 1) * tr, 1 + i * ri]); cols.push(seatc(i)); prof.push([r0 + (i + 1) * tr, 1 + (i + 1) * ri]); cols.push(riser); }
  prof.push(...tail); cols.push(...tailc); prof.reverse(); cols.reverse();
  const endFace = (pr, t, sign) => { const q = pr.map(([r, y]) => [Math.cos(t) * r * sx, y, -Math.sin(t) * r * sz]); b.W.fan(q[0], q.slice(1), [Math.sin(t) * sign, 0, Math.cos(t) * sign], wallc); };
  const half = full ? PI - pa : mode === 'race' ? .66 : plain ? .8 : 1.15, sectors = [[G0 + A1, G0 + half, 1], [G0 - half, G0 - A1, -1]];
  for (const [t0, t1, s] of sectors) {
    const n = Math.max(3, Math.round((t1 - t0) / .09)), far = s > 0 ? t1 : t0, near = s > 0 ? t0 : t1; b.W.lathe(0, 0, 0, prof, cols, n, sx, sz, t0, t1); B.lathe(0, 0, 0, [[r1 + .46, top - 1], [r1 + .46, top - .35]], sc[0], n, sx, sz, t0, t1);
    endFace(prof, far, -s); ring(t0, t1, r0 + .9, 2.5, top - .3); ring(t0, t1, r1 - .8, 3, top - .3); for (let r = r0 + 2; r < r1 - 1; r += 2.1) { const [x, z] = at(far - s * 1.2 / r0, r); k.block(x, z, 2.3, 2.3, 0, top - .3); }
    const D = nt * tr - 1.85, rows = Math.ceil(D / 4.6), sq = D / rows + .5; for (let j = 0; j < rows; j++) ring(near + s * .35 / r0, near + s * Math.min(.6, Math.abs(far - near)), r0 + 2.15 + D * (j + .5) / rows, sq, top - .3);   // near the gate the inside of the stand is closed too
    for (let t = t0 + .06; t < t1 - .03; t += .14) { const [x, z] = at(t, r1 + .55); b.W.box(x, 0, z, .9, top + 1.1, .5, dk(wallc, .1), t + PI / 2); const [x2, z2] = at(t + .07, r1 + .42); if (t + .1 < t1) B.box(x2, 0, z2, 3.2, 2.7, .12, '#3a3d40', t + .07 + PI / 2); }
    if (!plain && !indoor && (S > .45 || mode === 'race')) { const u0 = mode === 'race' ? t0 : s > 0 ? t1 - (t1 - t0) * .5 : t0, u1 = mode === 'race' ? t1 : s > 0 ? t1 : t0 + (t1 - t0) * .5, m = Math.max(3, Math.round((u1 - u0) / .09)); b.D.lathe(0, 0, 0, [[r1 + .9, top + 5], [r0 + nt * tr * .35, top + 6.8]], '#d9dcdd', m, sx, sz, u0, u1); for (let i = 0; i <= m; i += 2) { const [x, z] = at(u0 + (u1 - u0) * i / m, r1 + .2); B.post(x, top + 1.1, z, .13, 3.9, '#9aa0a4', .1, 6); } }
  }
  // an indoor stadium: one shallow dome over everything, carried on short posts above the outer wall so that daylight comes in under its rim
  if (indoor) { const yb = top + 3.2, rd = r1 + 1.3; b.D.lathe(0, 0, 0, [[rd, yb], [rd * .8, yb + 4.2], [rd * .5, yb + 7], [rd * .2, yb + 8.3], [.01, yb + 8.6]], '#d3d8db', 48, sx, sz); B.lathe(0, 0, 0, [[rd + .1, yb - .5], [rd + .1, yb + .1]], sc[0], 48, sx, sz); for (let i = 0; i < 40; i++) { const [x, z] = at(i * TAU / 40 + .04, r1 + .2); B.post(x, top + 1.1, z, .16, 1.7, '#9aa0a4', .16, 6); }
    for (let i = 0; i < 10; i++) { const [x, z] = at(i * TAU / 10 + .3, rb * .62); b.L.box(x, top + 6.2, z, 1.7, .16, 1.7, '#fff6d8'); B.rod([x, top + 6.3, z], [x, top + 10.4, z], .03, IRON, 4); } for (const s of [-1, 1]) k.light(s * 12, top + 5.6, 0, '#fff1d6', 420, 80); }
  if (!full && mode !== 'race') for (const [t0, t1] of [[G0 + half, G0 + PI - pa], [G0 - PI + pa, G0 - half]]) { const n = Math.round((t1 - t0) / .09); b.W.lathe(0, 0, 0, [[r0 + 2.9, 0], [r0 + 2.9, 2.3], [r0 + 2.5, 2.3], [r0 + 2.5, 0]], wallc, n, sx, sz, t0, t1); b.G.lathe(0, 0, 0, [[r0 + 2.5, 1.5], [r0, .05]], g.white(mix(set.grass, set.ground, .3)), n, sx, sz, t0, t1); ring(t0, t1, r0 + 1.6, 3.4, 2.5); }
  // a flight of steps on either side of the way in climbs between the seats to the walk along the top
  const ra = r0 - 1.76, STEPC = '#d8b340', ap = [[ra, 0]], ac = []; for (let j = 1; j <= 4; j++) { ap.push([ra + (j - 1) * .44, j * .25], [ra + j * .44, j * .25]); ac.push(STEPC, conc); }
  for (let i = 0; i < nt; i++) { const r = r0 + i * tr; ap.push([r + tr / 2, 1 + i * ri], [r + tr / 2, 1 + (i + .5) * ri], [r + tr, 1 + (i + .5) * ri], [r + tr, 1 + (i + 1) * ri]); ac.push(conc, STEPC, conc, STEPC); }
  ap.push(...tail); ac.push(...tailc); ap.reverse(); ac.reverse();
  const dC = dA + aw / 2, szc = sz * Math.cos(dC), slope = (top - .1) / (rT - ra), hA = r => (r - ra) * slope, x1 = r => r * sx * Math.sin(dA), x2 = r => r * sx * Math.sin(A1), rm = (ra + rT) / 2, land = {};
  for (const s of [1, -1]) {
    const ta = G0 + s * dA, tb = G0 + s * A1; b.W.lathe(0, 0, 0, ap, ac, 2, sx, sz, Math.min(ta, tb), Math.max(ta, tb)); endFace(ap, ta, -s); endFace(ap, tb, s);
    for (const [ra2, rb2, xa, xb] of [[ra, rm, x1(rm) + .3, x2(ra) - .1], [rm, rT, x1(rT) + .3, x2(rm) - .1]]) k.floor(s * (xa + xb) / 2, (ra2 + rb2) / 2 * szc, xb - xa, (rb2 - ra2) * szc, hA(ra2), hA(rb2), 'z');
    const xl = x1(r1) + .3, xh = x2(r1) + 1.2, zl = rT * szc - .05, zh = (r1 - .15) * sz * Math.sqrt(1 - (xh / (r1 * sx)) ** 2); k.floor(s * (xl + xh) / 2, (zl + zh) / 2, xh - xl, zh - zl, top); land[s] = [s * (xl + xh) / 2, (zl + zh) / 2];
    for (let r = ra + 1; r < rT - .2; r += 2) { const re = Math.min(r + 2, rT), rc = (r + re) / 2; k.block(s * (x1(rc) + x2(rc)) / 2, rc * szc, x2(rc) - x1(rc), (re - r) * szc + .1, 0, hA(r) + .1); } k.block(s * (x1(r1) + x2(r1)) / 2, (rT + r1) / 2 * szc, x2(r1) - x1(r1), 3, 0, top - .3);
    const e = (r, y) => [s * r * sx * Math.sin(dA + .012), y, r * sz * Math.cos(dA + .012)]; B.rod(e(ra + .3, 1), e(r0, 2), .035, IRON, 5).rod(e(r0, 2), e(rT, top + 1), .035, IRON, 5).rod(e(rT, top + 1), e(r1, top + 1), .035, IRON, 5);
    for (let r = r0; r <= rT + .1; r += (rT - r0) / Math.ceil((rT - r0) / 2.4)) B.rod(e(r, hA(r) + .1), e(r, hA(r) + 1.05), .03, IRON, 5); B.rod(e(ra + .3, 0), e(ra + .3, 1), .03, IRON, 5);
  }
  // the way in: turnstile booths under a beam with a blank frame, then an open passage through the stand
  const zg = zout + 1.2; for (const s of [-1, 1]) { b.W.box(s * (GAP / 2 + .2), 0, zg, 1.1, 5.2, 1.3, wallc); k.block(s * (GAP / 2 + .2), zg, 1.1, 1.3, 0, 6); B.box(s * 1.6, 0, zg, 1.2, 2.3, 1.5, sc[0]).box(s * 1.6, 2.3, zg, 1.5, .12, 1.8, conc).box(s * 1.6, 1, zg + .76, .8, .7, .04, GLASS); k.block(s * 1.6, zg, 1.2, 1.5, 0, 2.4); }
  B.box(0, 4.3, zg, GAP + 1.4, .9, .5, sc[0]); B.box(0, 5.2, zg, GAP - 2, 1.5, .16, IRON).box(0, 5.32, zg + .1, GAP - 2.4, 1.26, .04, PANEL);
  for (const x of [-3.35, 0, 3.35]) { B.post(x, 0, zg, .04, 1, IRON, .04, 5); for (let i = 0; i < 3; i++) B.rod([x, .95, zg], [x + Math.cos(i * 2.094) * .5, .82, zg + Math.sin(i * 2.094) * .5], .022, '#c9ccce', 4); }
  // floodlight masts
  const mh = 24 + Math.round(S * 14); for (let i = 0; i < (plain || indoor ? 0 : 4); i++) { const t = PI / 4 + i * PI / 2, [x, z] = at(t, (full || mode === 'race' && Math.sin(t) < 0 ? r1 : r0 + 4) + 4.5), ry = Math.atan2(-x, -z); B.post(x, 0, z, .55, mh, '#b4b8bb', .26, 8); B.box(x, mh - .4, z, 5.6, 3.6, .45, '#6f767b', ry); for (let u = -2; u <= 2; u++) for (let v = 0; v < 3; v++) b.L.box(x + Math.cos(ry) * u * 1.02 + Math.sin(ry) * .26, mh - .1 + v * 1.1, z - Math.sin(ry) * u * 1.02 + Math.cos(ry) * .26, .8, .8, .12, '#fff6d8', ry); k.block(x, z, 1.2, 1.2, 0, 8); g.keep(x, z, 3); }
  // the pavilion opposite the gate: club rooms below, a terrace of seats, glazed boxes above and a roof on thin posts; beside it a blank scoreboard
  const zp = -zin + .5;
  if (mode !== 'race' && !indoor) { const pw = 34, C = st.plaster; b.W.box(0, 0, zp - 6.5, pw, 4.2, 13, C); B.box(0, 4.2, zp - 9, pw, 5.6, 8, lt(C, .08)); k.block(0, zp - 6.5, pw, 13, 0, 13);
    winRow(b, 0, zp, 'S', pw - 3, 9, .3, 1.5, 2.3, { tc: st.trim, gc: '#2c3a42', bars: 1 }); for (let i = 0; i < 3; i++) B.box(0, 4.2 + i * .42, zp - 1 - i * 1.25, pw - 1, .42, 1.3, i % 2 ? sc[0] : sc[1]);
    for (let i = 0; i < 11; i++) B.box((i - 5) * (pw - 2) / 11, 5.7, zp - 4.96, (pw - 2) / 11 - .35, 3.3, .1, '#31434c'); B.box(0, 9.8, zp - 6, pw + 1.6, .3, 15, '#d9dcdd').box(0, 9.3, zp - 5, pw, .5, .3, sc[0]); for (let i = 0; i < 7; i++) B.post((i - 3) * (pw - 1.5) / 6, 4.2, zp - .35, .1, 5.6, '#9aa0a4', .1, 6);
    B.box(0, 10.1, zp - 9, 7, 1.6, 5, lt(C, .08)); roofOn(b, 'hip', 0, 11.7, zp - 9, 7, 5, { rc: st.roof, ov: .5, rise: 1.6 });
    if (!quiet) scoreboard(k, b, -sd * (pw / 2 + 7.5), zp - 1.5, 10, 5.6); for (const s of quiet ? [] : [-1, 1]) { const x = s * 9; B.box(x, 0, zp + 2.6, 5, .1, 1.6, conc).box(x, .42, zp + 2.3, 4.4, .07, .45, TIMBER); for (const e of [-2.3, 2.3]) B.box(x + e, 0, zp + 2.2, .08, 2, .08, IRON); B.slab([[x - 2.6, 2.05, zp + 1.7], [x + 2.6, 2.05, zp + 1.7], [x + 2.6, 1.8, zp + 3.5], [x - 2.6, 1.8, zp + 3.5]], .06, sc[1]); k.block(x, zp + 2.3, 5, 1, 0, 2); } }
  // the field itself
  const g1 = g.white(mix(set.grass, '#4f8a3c', .55)), g2 = g.white(mix(set.grass, '#6aa348', .6)), white = '#f3f1ea', yl = Y.lawn, line = (xa, za, xb, zb, w = .12, y = yl + .06, col = white) => b.G.ribbon([[xa, za], [xb, zb]], w, col, y);
  if (mode === 'cricket') {
    b.G.lathe(0, yl, 0, [[r0 + .3, 0], [rb, 0], [rb * .84, 0], [rb * .68, 0], [rb * .52, 0], [rb * .36, 0], [rb * .2, 0], [.01, 0]], [dk(g1, .12), g1, g2, g1, g2, g1, g2], 60, sx, sz); B.lathe(0, yl + .04, 0, [[rb + .13, 0], [rb - .13, 0]], white, 64, sx, sz);
    b.G.face([-13, yl + .03, 6], [13, yl + .03, 6], [13, yl + .03, -6], [-13, yl + .03, -6], [0, 1, 0], lt(g2, .12)).face([-10.06, yl + .06, 1.52], [10.06, yl + .06, 1.52], [10.06, yl + .06, -1.52], [-10.06, yl + .06, -1.52], [0, 1, 0], g.white('#cdbd8f'));
    for (const s of [-1, 1]) { line(s * 8.84, -1.83, s * 8.84, 1.83, .06, yl + .09); line(s * 10.06, -1.32, s * 10.06, 1.32, .06, yl + .09); for (const z of [-.115, 0, .115]) B.post(s * 10.06, 0, z, .02, .74, '#ead9a8', .02, 5); B.box(s * 10.06, .74, 0, .03, .025, .27, '#ead9a8');
      const x = s * (a - 5); B.box(x, .7, 0, .22, 4.4, 7.4, white).box(x, 0, -3, .5, .7, .5, IRON).box(x, 0, 3, .5, .7, .5, IRON); k.block(x, 0, .6, 7.6, 0, 5); }
    for (let i = 0; i < 36; i++) { const t0 = i * TAU / 36 + .012, t1 = (i + 1) * TAU / 36 - .012, tm = (t0 + t1) / 2; if (Math.abs(tm - G0) < .3 || (Math.abs(tm - PI / 2) < pa * .9)) continue; b.D.lathe(0, 0, 0, [[rb + 1.5, .04], [rb + 1.5, .8]], [sc[0], white, sc[1], '#d8d6cc'][i % 4], 2, sx, sz, t0, t1); ring(t0, t1, rb + 1.5, 1.6, .8); }
  } else if (indoor) {   // a clear floor marked for a court game, a hoop on a stand at each end
    B.lathe(0, yl, 0, [[r0 + .3, 0], [.01, 0]], '#4f8fb0', 48, sx, sz).face([-14, yl + .03, 7.5], [14, yl + .03, 7.5], [14, yl + .03, -7.5], [-14, yl + .03, -7.5], [0, 1, 0], '#e3b877').lathe(0, yl + .07, 0, [[1.86, 0], [1.74, 0]], white, 24);
    line(-14, 7.5, 14, 7.5); line(-14, -7.5, 14, -7.5); line(0, -7.5, 0, 7.5); for (const s of [-1, 1]) { const x = s * 14; line(x, -7.5, x, 7.5); line(x, -2.45, x - s * 5.8, -2.45); line(x, 2.45, x - s * 5.8, 2.45); line(x - s * 5.8, -2.45, x - s * 5.8, 2.45);
      B.box(x + s * 1.2, 0, 0, .25, 3.1, .25, IRON).box(x + s * .5, 3, 0, 1.6, .14, .14, IRON).box(x - s * .2, 2.9, 0, .06, 1.05, 1.8, '#f1efe6').lathe(x - s * .5, 3.05, 0, [[.25, 0], [.21, 0], [.21, -.03], [.25, -.03]], '#d9483b', 10); k.block(x + s * 1.2, 0, .5, .5, 0, 3.2); }
  } else if (mode === 'field') {
    const turf = hockey ? ['#2f7f8f', '#37899a'] : [g1, g2], pl = 62, pd = 40, rt = 25, Ls = 44, path = rr => { const q = []; for (let i = 0; i <= 14; i++) q.push([Ls / 2 + Math.sin(i / 14 * PI) * rr, -Math.cos(i / 14 * PI) * rr]); for (let i = 0; i <= 14; i++) q.push([-Ls / 2 - Math.sin(i / 14 * PI) * rr, Math.cos(i / 14 * PI) * rr]); q.push(q[0], q[1]); return q; };
    b.G.lathe(0, yl, 0, [[r0 + .3, 0], [.01, 0]], g.white(mix(set.grass, '#5c8f45', .5)), 60, sx, sz); b.G.ribbon(path(rt), 5.2, '#a8533c', yl + .03); for (let i = 0; i < 5; i++) b.G.ribbon(path(rt - 2.5 + i * 1.25), .07, white, yl + .06);
    if (!quiet) { for (let i = 0; i < 10; i++) b.G.face([-pl / 2 + i * pl / 10, yl + .03, pd / 2], [-pl / 2 + (i + 1) * pl / 10, yl + .03, pd / 2], [-pl / 2 + (i + 1) * pl / 10, yl + .03, -pd / 2], [-pl / 2 + i * pl / 10, yl + .03, -pd / 2], [0, 1, 0], turf[i % 2]);
    line(-pl / 2, pd / 2, pl / 2, pd / 2); line(-pl / 2, -pd / 2, pl / 2, -pd / 2); line(0, -pd / 2, 0, pd / 2); B.lathe(0, yl + .07, 0, [[5.6, 0], [5.48, 0]], white, 32);
    for (const s of [-1, 1]) { const x = s * pl / 2, gw = hockey ? 1.83 : 2.9, gh = hockey ? 1.9 : 2.2; line(x, -pd / 2, x, pd / 2);
      if (hockey) B.lathe(x, yl + .07, 0, [[9.1, 0], [8.98, 0]], white, 16, 1, 1, s > 0 ? PI / 2 : -PI / 2, s > 0 ? 1.5 * PI : PI / 2); else { line(x - s * 9.6, -11.5, x - s * 9.6, 11.5); line(x, -11.5, x - s * 9.6, -11.5); line(x, 11.5, x - s * 9.6, 11.5); line(x - s * 3.2, -5.2, x - s * 3.2, 5.2); line(x, -5.2, x - s * 3.2, -5.2); line(x, 5.2, x - s * 3.2, 5.2); }
      for (const z of [-gw, gw]) { B.rod([x, 0, z], [x, gh, z], .055, white, 6); B.rod([x, gh, z], [x + s * 1.3, 0, z], .03, white, 4); k.block(x + s * .6, z, 1.4, .3, 0, gh); } B.rod([x, gh, -gw], [x, gh, gw], .055, white, 6); B.rod([x + s * 1.3, .03, -gw], [x + s * 1.3, .03, gw], .03, white, 4); if (hockey) B.box(x + s * .65, 0, 0, 1.3, .46, gw * 2, '#2a3338');
      for (const z of [-pd / 2, pd / 2]) { B.post(x, 0, z, .02, 1.5, white, .02, 4); b.D.tri([x, 1.5, z], [x, 1.2, z], [x + .35, 1.35, z], '#e0c23a'); } } }
  } else {
    const tc = motor ? '#4b4e50' : velo ? '#c9a36a' : g.white('#cdb78d'), ri2 = rb * .8; b.G.lathe(0, yl, 0, [[r0 + .3, 0], [rb + .5, 0], [ri2, 0]], [g.white(mix(set.grass, set.ground, .4)), tc], 72, sx, sz); floorOval(b.G, ri2 * sx, ri2 * sz, sd * 15, -8, 7.5, yl, g1);
    for (const r of [rb + .7, ri2 - .2]) { for (let i = 0; i < 72; i++) { const t = i * TAU / 72, [x, z] = at(t, r), [xn, zn] = at(t + TAU / 72, r); if (!motor && Math.abs(t + TAU / 144 - G0) < .2) continue; B.post(x, 0, z, .05, 1.05, white, .05, 5); k.block((x + xn) / 2, (z + zn) / 2, Math.abs(xn - x) + .3, Math.abs(zn - z) + .3, 0, 1.05); } b.D.lathe(0, 0, 0, [[r, .93], [r, 1.07]], motor ? '#b9bcbf' : white, motor ? 72 : 68, sx, sz, motor ? 0 : G0 + 2.5 * TAU / 72, motor ? TAU : G0 + TAU - 2.5 * TAU / 72); }
    if (motor) { const Zm = (rb + .7) * sz; for (let z = -Zm + 1.5; z < Zm - 1.4; z += 3) k.block(0, z, 2 * (rb + .7) * sx * Math.sqrt(Math.max(0, 1 - ((Math.abs(z) + 1.5) / Zm) ** 2)), 3.05, 0, 1.05); }   // nobody walks on a racing track: the circuit and its infield are closed
    if (motor) { for (let i = 0; i < 72; i++) B.lathe(0, yl + .03, 0, [[ri2 + .7, 0], [ri2, 0]], i % 2 ? '#c8442f' : white, 1, sx, sz, i * TAU / 72, (i + 1) * TAU / 72); for (let i = 0; i < 6; i++) line(-8 + i * 3.2, zin * .93 - (i % 2) * 2.4, -8 + i * 3.2 + 1.1, zin * .93 - (i % 2) * 2.4, .1, yl + .04); }
    if (velo) B.lathe(0, yl + .03, 0, [[ri2 + 1.1, 0], [ri2, 0]], '#3f7fb0', 72, sx, sz);
    scoreboard(k, b, -sd * 15, 7, 12, 5); if (horse) { const [x, z] = at(G0 - sd * .26, ri2 - .2); B.post(x, 0, z, .07, 3.6, white, .07, 6); b.D.lathe(x, 3.6, z, [[.01, -.45], [.45, 0], [.01, .45]], '#c8442f', 10, .12, 1); }
    g.lake(sd * 15, -8, 7, { reeds: 8, shore: 1.6 });
  }
  // the ground outside: a paved court before the gate, railings to queue between, lamps, a blank board, room to park
  g.pave(0, zg + 9, 30, 15).path([[0, zg + 16], [0, R - 2]], 6, st.pave); for (const x of [-2.2, 2.2]) { B.bar([x, .95, zg + 1.2], [x, .95, zg + 7], .05, .05, IRON); for (const z of [zg + 1.2, zg + 4.1, zg + 7]) B.box(x, 0, z, .05, .95, .05, IRON); k.block(x, zg + 4.1, .12, 5.8, 0, .95); }
  cabin(k, g, b, -sd * 11, zg + 6.5, 4, 3.2, 2.7, { c: wallc, roof: 'flat', door: 'N', m: 'smooth', blind: 'SN' }); winRow(b, -sd * 11, zg + 8.1, 'S', 3.4, 2, 1.1, 1, .8, { tc: sc[0], gc: '#1f2426', grille: 1 }); B.box(-sd * 11, 1, zg + 8.3, 3.4, .07, .4, TIMBER); g.keep(-sd * 11, zg + 6.5, 4.4);
  bigBoard(k, b, sd * 11.5, zg + 7.5, -sd * .5, 3.2, IRON); lamps(g, [[-7, zg + 13.5], [7, zg + 13.5]], 2); g.bench(sd * 8, zg + 14.4, PI);
  parking(k, g, b, sd * 30, zg + 14, 21, 14, 3 + Math.round(S * 4), 1);
  const outside = (x, z) => (x / ((r1 + 4) * sx)) ** 2 + (z / ((r1 + 4) * sz)) ** 2 > 1 || (!full && Math.sin(Math.atan2(-z / sz, x / sx) - G0) < Math.cos(half) - .05 && (x / ((r0 + 5) * sx)) ** 2 + (z / ((r0 + 5) * sz)) ** 2 > 1);
  g.trees(mode === 'race' ? 44 : 30, 30, R + 30, { ok: (x, z) => outside(x, z) && !(z > zout && Math.abs(x) < 20) }).scatter('bush', 18, 40, R, { ok: outside }).birds(6, { z: 0, y: 34 }); b.flush(k);
  const s2 = mode === 'cricket' ? ['The boundary', 'A cricket ground is an oval of mown grass of no fixed size. A rope marks the boundary, and the large white screens at each end give the batter a plain background against which to see the ball.']
    : indoor ? ['The court side', 'An indoor stadium is a hall with a clear floor for court games such as badminton, basketball, volleyball and table tennis, with banks of seats on all sides under one wide roof.']
    : quiet ? ['The open ground', 'A public ground in an Indian town usually serves many uses in turn: morning walkers, school sports days, parades, fairs and public meetings. A track round a field of grass is a common layout.']
    : mode === 'field' ? ['The touchline', 'Many Indian stadiums are built for several sports at once: a pitch for football or hockey inside a running track of several lanes. ' + (hockey ? 'Hockey is now usually played on artificial turf, which is often blue or green.' : 'The lines are usually painted on the grass again before each match.')]
      : [motor ? 'The barrier' : 'The rails', motor ? 'A motor racing circuit is a ribbon of smooth asphalt with barriers along its edge; grandstands usually face the main straight, where races start and finish. Nobody walks on such a track, and in this model too it is closed.' : velo ? 'A velodrome is an oval track for cycle racing, usually banked steeply at the two ends so that riders can hold their speed through the turns.' : 'A racecourse is a long oval of turf or sand between white rails, usually with the stands along the last straight, where the races finish.'];
  const s3 = mode === 'cricket' ? ['The pitch', 'Play centres on the pitch, a strip of rolled clay twenty-two yards long with three stumps at each end. Groundsmen usually keep several strips side by side on the square and use them in turn.']
    : indoor ? ['The court', 'The floor of such a hall is usually of sprung wood or a synthetic mat, often marked with the lines of more than one game; nets and posts are set up as each sport needs them.']
    : quiet ? ['The middle of the field', 'This map knows little of this place beyond its name and a few words, so the model shows only an open field with a track round it, a short stand and a pavilion, without the markings of any one game.']
    : mode === 'field' ? ['The centre circle', 'Each half begins from the centre spot. The stands of such a ground usually stand well back from the pitch because the running track lies between them.']
    : motor ? ['The bend', 'At the bends the inner edge of the track is usually marked by low kerbs painted in two colours, and the ground inside is kept as open grass so that marshals can see every car. The board in this model is blank.'] : ['The infield', 'The ground inside the track is often left as open grass, with a board that shows the runners and the results. The board in this model is blank.'];
  return {
    R, ground: mix(set.ground, '#8f8a7c', .2), label: quiet ? 'public ground' : plain ? (mode === 'cricket' ? 'cricket ground' : horse ? 'racecourse' : 'sports ground') : indoor ? 'indoor stadium' : mode === 'cricket' ? 'cricket stadium' : motor ? 'racing circuit' : velo ? 'velodrome' : horse ? 'racecourse' : 'stadium', people: Math.round(14 + S * 14),
    ...g.stops([g.at(sd * 1.5, zg + 10, 0, zg, 4.5), motor ? g.at(-sd * 2.5, (rb + 1.9) * sz, -sd * 6, -c, 2) : g.at(-sd * 2.5, zin - 4.5, 0, zp, 3.5), mode === 'cricket' ? g.at(sd * 3, 8.5, -sd * 9, 0, .3) : indoor ? g.at(sd * 2, 5, -sd * 13.5, 0, 2.2) : quiet ? g.at(sd * 2, -5, -sd * 17, zin + 9, 4) : mode === 'field' ? g.at(sd * 2, 9, -sd * 30, 0, 1) : motor ? [...at(G0 + sd * (half + .17), rb + 4.6), ...((q) => [q[0], 1.2, q[1]])(at(G0 + sd * 1.45, rb * .86))] : g.at(sd * 4, zin * .55, -sd * 15, 7, 3), g.at(land[sd][0], land[sd][1], -sd * 6, mode === 'race' ? -c : zp, 1)], g.at(sd * 2.5, Math.min(R - 4, zg + 24), 0, zg, 6)),
    see: g.tell(['The gates', s2, s3, ['The upper tier', 'Stands are raked in steps so that each row sees over the one in front' + (plain ? '; a club ground often has only a short stand and a pavilion, with grass banks round the rest of the field. ' : indoor ? '; in an indoor stadium the roof usually spans the whole floor without a column in the way. ' : horse ? ', and at a racecourse the stands usually line the last straight, where the races finish. ' : motor ? ', and at a circuit the main stand usually faces the start line. ' : velo ? ', so that the whole track can be seen from every seat. ' : ', and tall masts carry banks of lamps for play after dark. ') + VIEW]])
  };
}

// a round floor of open ground that leaves a round sheet of water inside it uncovered (the sheet lies lower than any floor)
function floorRound(M, cx, cz, r, lx, lz, rl, y, c, n = 36) {
  for (let i = 0; i < n; i++) { const P = j => { const a = j / n * TAU, ux = Math.cos(a), uz = Math.sin(a), ex = lx - cx, ez = lz - cz, bq = ux * ex + uz * ez, t = -bq + Math.sqrt(Math.max(0, bq * bq - (ex * ex + ez * ez - r * r))); return [[lx + ux * rl, y, lz + uz * rl], [lx + ux * t, y, lz + uz * t]]; }, [a0, a1] = P(i), [b0, b1] = P(i + 1); M.face(a0, a1, b1, b0, [0, 1, 0], c); }
  return M;
}
// the same for an oval about the origin with half-axes ax and az
function floorOval(M, ax, az, lx, lz, rl, y, c, n = 40) {
  for (let i = 0; i < n; i++) { const P = j => { const a = j / n * TAU, ux = Math.cos(a), uz = Math.sin(a), A = ux * ux / (ax * ax) + uz * uz / (az * az), Bq = 2 * (lx * ux / (ax * ax) + lz * uz / (az * az)), Cq = lx * lx / (ax * ax) + lz * lz / (az * az) - 1, t = (-Bq + Math.sqrt(Math.max(0, Bq * Bq - 4 * A * Cq))) / (2 * A); return [[lx + ux * rl, y, lz + uz * rl], [lx + ux * t, y, lz + uz * t]]; }, [a0, a1] = P(i), [b0, b1] = P(i + 1); M.face(a0, a1, b1, b0, [0, 1, 0], c); }
  return M;
}
// ---- zoo: a gate, a plaza under a tree, two enclosures seen from a cross path and one thing further in. Other kinds of the same family follow from the name alone:
// a deer park (paddocks and a pond), a reptile park (open pits and a house of glass cases), a public aquarium (a gallery of tanks) and a butterfly park (gardens and a netted house) ----
function zoo(k, p, g) {
  const st = g.style, set = g.set, b = batch(), sd = g.chance(.5) ? 1 : -1, S = g.size, B = b.S, W = b.W, K = b.K, R = 90, nm = (...w) => g.named(...w);
  const kind = nm('aquarium', 'aqua', 'marine') ? 'aqua' : nm('snake', 'snakes', 'crocodile', 'crocodiles', 'reptile', 'reptiles') ? 'reptile' : nm('butterfly', 'butterflies') ? 'butterfly' : nm('deer') ? 'deer' : 'zoo';
  const earth = earthOf(g), turf = g.white(mix(set.grass, earth, .45)), sand = g.white('#d9c79a'), rockc = g.white(mix(set.rock, '#8a7f70', .5)), stone = st.stone, zg = 52, zc = 27, zf = 24, zb = -8, XL = -sd * 27, XR = sd * 27;
  const tree = set.trees.find(t => t !== 'bush') || null, trees = L => { if (tree) k.scatter(tree, L.map(([x, z, s]) => [x, NaN, z, s, g.rg(0, 6)])); for (const [x, z] of L) { k.block(x, z, .7, .7, 0, 3); g.keep(x, z, 2.5); } };
  // --- the pieces ---
  const meshFence = (xa, za, xb, zb2, h = 3.2, wall = 1) => { const L = Math.hypot(xb - xa, zb2 - za), n = Math.max(1, Math.round(L / 3)); if (wall) W.box((xa + xb) / 2, 0, (za + zb2) / 2, Math.abs(xb - xa) + .35, wall, Math.abs(zb2 - za) + .35, stone);
    for (let i = 0; i <= n; i++) B.box(xa + (xb - xa) * i / n, 0, za + (zb2 - za) * i / n, .1, h, .1, IRON); for (let q = 1; q <= 4; q++) B.bar([xa, wall + (h - wall) * q / 4 - .05, za], [xb, wall + (h - wall) * q / 4 - .05, zb2], .03, .03, '#59615f'); };
  const parapet = (X, w) => { W.box(X, -.3, zf + .45, w, 1.25, .4, stone); B.box(X, .95, zf + .45, w + .1, .08, .5, lt(stone, .15)).bar([X - w / 2, 1.22, zf + .45], [X + w / 2, 1.22, zf + .45], .05, .05, IRON); const n = Math.round(w / 2.2); for (let i = 0; i <= n; i++) B.box(X - w / 2 + w * i / n, 1.03, zf + .45, .05, .19, .05, IRON); k.block(X, zf + .45, w, .5, 0, 1.3); };
  const mound = (x, z, r, h, e = 1) => K.lathe(x, -.2, z, [[r, 0], [r * .86, h * .5], [r * .55, h * .86], [r * .2, h]], g.pick([rockc, dk(rockc, .08), lt(rockc, .06)]), 7, e, 1);
  // big cats and bears: a water moat in place of bars, rockwork that hides the night shelters
  const den = X => {
    parapet(X, 34.4); g.pond(X, zf - 2.8, 33.6, 5.4, { kerb: false }); g.patch(X, (zb + zf - 5.5) / 2, 33.6, zf - 5.5 - zb, turf, 'ground', Y.lawn);
    for (let i = 0; i < 9; i++) { const r = g.rg(.5, 1); K.lathe(X - 15 + i * 3.75 + g.rg(-.8, .8), -.1, zf - 5.8 - g.rg(0, .5), [[r, 0], [r * .8, r * .35], [r * .3, r * .55]], rockc, 6, 1.3, .8); }
    K.box(X, 0, zb - .3, 34.4, 4.6, .6, dk(rockc, .1)); mound(X - 9, zb + 3, 5.5, 4.2, 1.4); mound(X + 2, zb + 2.5, 6, 5.2, 1.5); mound(X + 11, zb + 3.5, 4.6, 3.6, 1.3); mound(X - 3, zb + 6, 3.4, 2.2, 1.6); mound(X + 9, zb + 7, 2.6, 1.6, 1.4); mound(X - 14, zb + 6.5, 2.4, 1.5, 1.2);
    K.box(X + 2, 0, zb + 8.6, 5.2, 2.3, 1.6, dk(rockc, .05)).box(X + 2, 2.3, zb + 8.7, 5.9, .35, 2, rockc); B.box(X + 2, 0, zb + 9.42, 1.6, 1.5, .06, '#1b1917');
    B.box(X - 9, 1.1, 9, 3.4, .14, 2.2, TIMBER); for (const [dx, dz] of [[-1.5, -.9], [1.5, -.9], [-1.5, .9], [1.5, .9]]) B.post(X - 9 + dx, 0, 9 + dz, .11, 1.1, DARKWOOD, .11, 6); B.rod([X + 7, .25, 13], [X + 12, .4, 10.5], .24, DARKWOOD, 7, .17, 1);
    trees([[X - 14, 13, 1.05], [X + 15, 5, .95]]); meshFence(X - 17.2, zb, X - 17.2, zf - .2); meshFence(X + 17.2, zb, X + 17.2, zf - .2); k.block(X, (zb + zf) / 2 - .4, 34.4, zf - zb + .2, 0, 1.4);
    return fauna(k, g, [[X - 3, 12, sd * .6], [X + 6, 15.5, -sd * .8], [X - 12, 15, .3]], ['tiger', 'lion']);
  };
  // grazing animals: a paddock behind a rail, a shelter, a trough and (pool) water
  const paddock = (X, pool) => {
    railing(k, b, X - 17.2, zf + .3, X + 17.2, zf + .3, 1.25, TIMBER); g.patch(X, (zb + zf) / 2, 34, zf - zb, turf, 'ground', Y.lawn);
    meshFence(X - 17.2, zb, X - 17.2, zf + .3, 2.2, 0); meshFence(X + 17.2, zb, X + 17.2, zf + .3, 2.2, 0); meshFence(X - 17.2, zb, X + 17.2, zb, 2.2, 0);
    shelter(k, g, b, X - sd * 9, zb + 5, 7, 4.4, 2.5, { roof: 'thatch', rc: THATCH, floor: false }); B.box(X + sd * 2, 0, 12.5, 2.6, .5, .6, TIMBER).box(X + sd * 2, .5, 12.5, 2.3, .14, .4, '#b7a24a'); for (const e of [-1.1, 1.1]) B.box(X + sd * 2 + e, 0, 12.5, .12, .75, .7, DARKWOOD);
    if (pool) g.pond(X + sd * 9, 16, 6, 3.6, { kerb: '#9b9486', kt: .35, kh: .1 }); trees([[X + sd * 13, zb + 6, 1.1], [X - sd * 14, 15, 1]]); k.block(X, (zb + zf) / 2 + .1, 34.4, zf - zb + .3, 0, 1.4);
    return fauna(k, g, [[X - sd * 3, 16, sd * .7], [X + sd * 6, 9, -sd * .4], [X - sd * 8, 11, 1.2], [X + sd * 1, 5, .2], [X - sd * 12, 4, sd], [X + sd * 14, 10, -sd]], ['deer', 'elephant', 'rhino', 'camel']);
  };
  // reptiles: a round pit to look down into, with sand and rocks and (wet) a pool
  const pit = (X, wet) => {
    const z = 9.5, r = 9; W.lathe(X, -.2, z, [[r + .3, 0], [r + .3, 1.15], [r - .25, 1.15], [r - .1, 0]], stone, 32); wet ? floorRound(b.G, X, z, r - .1, X + sd * 1.5, z - 1, 4.7, Y.lawn, sand) : b.G.disc(X, Y.lawn, z, r - .1, r - .1, sand, 28);
    if (wet) { g.lake(X + sd * 1.5, z - 1, 3.6, { shore: 1.4, sand: '#cdb98a', rocks: 4, lilies: 3 }); mound(X - sd * 4.5, z + 3.5, 1.9, 1, 1.3); B.rod([X - sd * 5, .2, z - 4], [X - sd * 1, .3, z - 6], .2, DARKWOOD, 7, .15, 1); }
    else { mound(X - 2, z - 2, 3, 2, 1.3); mound(X + 2.5, z - 3.5, 2.2, 1.4, 1.2); mound(X + 3.5, z + 2.5, 1.5, .8); B.rod([X - 5, .2, z + 3], [X - 1, .9, z + 1], .16, DARKWOOD, 6, .1, 1).rod([X - 2.6, .6, z + 1.8], [X - 2, 1.5, z + 3], .08, DARKWOOD, 5, .04, 1); k.scatter('bush', [[X + sd * 5, NaN, z + 1, .8, 1], [X - sd * 5.5, NaN, z - 2.5, .7, 2]]); }
    k.block(X, z, 12.6, 12.6, 0, 1.4); for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) k.block(X + dx * 7.6, z + dz * 7.6, dx ? 2.8 : 8.6, dx ? 8.6 : 2.8, 0, 1.4);
    g.path([[X, zc], [X, z + r + 1.6]], 2.6); g.keep(X, z, r + 1);
  };
  // a garden court: lawn, flower beds and a pool, with a fountain or with lilies
  const garden = (X, fountain) => {
    g.pond(X, 9, 9, 6, { lilies: fountain ? 0 : 9 }); if (fountain) { B.lathe(X, -.1, 9, [[.55, 0], [.3, .9], [1.5, 1.2], [1.55, 1.38], [.25, 1.3], [.12, 2.1]], lt(stone, .1), 14); for (let i = 0; i < 6; i++) B.rod([X, 2.1, 9], [X + Math.cos(i * 1.047) * 1.1, 1.45, 9 + Math.sin(i * 1.047) * 1.1], .02, '#e9f3f6', 4); }
    for (const [dx, dz] of [[-10, 17], [10, 17], [-10, 0], [10, 0]]) g.bed(X + dx, dz, 7, 3.4, 16); g.bed(X, -4.5, 12, 2.6, 18); g.path([[X, zc], [X, 14.5]], 2.6); g.bench(X - 4, 15.6, PI); g.bench(X + 4, 15.6, PI);
    for (const s of [-1, 1]) g.hedge(X + s * 16.6, zb + 1, X + s * 16.6, zf - 2, .9); g.hedge(X - 16.6, zb + 1, X + 16.6, zb + 1, .9); g.keep(X, 9, 9);
  };
  // a tall cage of mesh over a pool and a tree, to walk into (with flowers and no birds: a butterfly house)
  const dome = (zd, r, flowers) => {
    const H = r * .78, n = 14, da = 1.7 / r, P = (a, f) => [Math.sin(a) * r * Math.cos(f), .8 + H * Math.sin(f), zd + Math.cos(a) * r * Math.cos(f)], mc = '#6c7672';
    W.lathe(0, 0, zd, [[r + .22, 0], [r + .22, .8], [r - .22, .8], [r - .22, 0]], stone, 36, 1, 1, 1.5 * PI + da, 3.5 * PI - da);
    for (let i = 0; i < n; i++) for (let q = 0; q < 6; q++) B.rod(P((i + .5) / n * TAU, q / 6 * PI / 2), P((i + .5) / n * TAU, (q + 1) / 6 * PI / 2), .05, mc, 4);
    for (let q = 1; q <= 5; q++) for (let i = 0; i < 28; i++) B.rod(P(i / 28 * TAU, q / 6 * PI / 2), P((i + 1) / 28 * TAU, q / 6 * PI / 2), .035, mc, 4);
    for (const s of [-1, 1]) { B.box(s * 1.75, 0, zd + r, .24, 2.8, .5, TIMBER); k.block(s * 1.95, zd + r, .6, .7, 0, 3); } B.box(0, 2.8, zd + r, 4.1, .22, .7, TIMBER); roofOn(b, 'gable', 0, 3.02, zd + r, 4.4, 1.3, { rc: st.roof, c: TIMBER, m: 'smooth', rise: .8 });
    const N = Math.ceil(TAU * r / 1.7); for (let i = 0; i < N; i++) { const a = (i + .5) / N * TAU; if (Math.abs(Math.sin(a) * r) < 2.4 && Math.cos(a) > 0) continue; k.block(Math.sin(a) * r, zd + Math.cos(a) * r, 1.9, 1.9, 0, 3); }
    const lr = r * (flowers ? .16 : .25); floorRound(b.G, 0, zd, r - .25, -sd * r * .12, zd - r * .04, lr + .7, Y.lawn, flowers ? g.white(set.grass) : turf); const ring = []; for (let i = 0; i <= 32; i++) ring.push([Math.sin(i / 32 * TAU) * r * .64, zd + Math.cos(i / 32 * TAU) * r * .64]); b.G.ribbon(ring, 2.1, earth, Y.path).ribbon([[0, zd + r + .6], [0, zd + r * .64]], 2.3, earth, Y.path);
    g.lake(-sd * r * .12, zd - r * .04, lr, { shore: 1, reeds: flowers ? 4 : 9, rocks: 3, lilies: 4 }); g.keep(0, zd, r + 1.5); trees([[sd * r * .33, zd - r * .16, .9]]);
    if (flowers) { k.scatter('flower', Array.from({ length: 70 }, () => { const a = g.rg(0, TAU), d = g.rg(.72, .94) * r; return [Math.sin(a) * d, NaN, zd + Math.cos(a) * d, g.rg(.9, 1.6), g.rg(0, 6)]; }).filter(q => !(Math.abs(q[0]) < 2.2 && q[2] > zd))); k.scatter('bush', [[-sd * r * .5, NaN, zd - r * .45, .8, 1], [sd * r * .1, NaN, zd + r * .3, .6, 2]]); }
    else { for (const [x, z] of [[-sd * r * .3, zd + r * .3], [sd * r * .1, zd - r * .42]]) { B.post(x, 0, z, .07, 2.3, DARKWOOD, .05, 6); B.bar([x - .7, 2.25, z], [x + .7, 2.25, z], .06, .06, DARKWOOD).rod([x, 1.4, z], [x + .5, 1.9, z + .4], .035, DARKWOOD, 4); k.block(x, z, .3, .3, 0, 2.3); }
      k.scatter('bird', Array.from({ length: 6 }, () => { const a = g.rg(0, TAU), d = g.rg(0, .5) * r; return [Math.sin(a) * d, g.rg(3, H * .7), zd + Math.cos(a) * d, g.rg(1, 1.5), g.rg(0, 6)]; }));
      const lx = -sd * r * .12, lz = zd - r * .04; for (const [a, c] of [[.6, '#f4f1ea'], [2.4, '#f4f1ea'], [4.4, '#9aa3ad']]) wader(B, lx + Math.cos(a) * (lr - .5), Y.water, lz + Math.sin(a) * (lr - .5), a + 2, g.rg(.9, 1.2), c); }
  };
  // an open-fronted hall whose back wall holds lit glass cases: tanks of water (aq) or dry cases for reptiles
  const gallery = (zh, w, aq) => {
    const d = 9, h = aq ? 4.6 : 3.5, y0 = .3, C = aq ? '#e3e9ea' : st.plaster, z0 = zh - d / 2, z1 = zh + d / 2, n = Math.round(w / 5.4), np = Math.round(w / 4.6);
    W.box(0, 0, zh + .7, w + 1, y0, d + 2.4, st.pave); k.floor(0, zh + .7, w + 1, d + 2.4, y0); W.box(0, y0, z0 + .2, w, h, .4, C); k.block(0, z0 + .2, w, .4, 0, h + 2); for (const s of [-1, 1]) { W.box(s * (w / 2 - .2), y0, zh, .4, h, d, C); k.block(s * (w / 2 - .2), zh, .4, d, 0, h + 2); }
    for (let i = 0; i <= np; i++) { const x = -w / 2 + .3 + (w - .6) * i / np; W.box(x, y0, z1 - .3, .6, h - .7, .6, C); k.block(x, z1 - .3, .6, .6, 0, h); } B.box(0, y0 + h - .7, z1 - .3, w, .7, .6, lt(C, .05));
    if (aq) { B.box(0, y0 + h, zh, w + 1.4, .3, d + 1.8, '#eef1f2').box(0, y0 + h - .1, z1 + .62, w + 1.4, .55, .1, '#2f7f9d'); for (let i = 0; i < w / 1.1; i++) B.box(-w / 2 - .2 + i * 1.1, y0 + h + .3, z1 + .55, .8, .22 + .18 * Math.sin(i * 1.3), .16, '#2f7f9d'); }
    else roofOn(b, 'hip', 0, y0 + h, zh, w, d, { rc: st.roof, c: C, ov: .8 });
    b.S.box(0, y0 + h - .06, zh, w - .8, .06, d - .8, '#2a3236');   // a dark ceiling, so that the cases glow
    for (let i = 0; i < n; i++) { const x = (i + .5 - n / 2) * w / n, tw = w / n - 1.5, th = aq ? 2 : 1.3, ty = y0 + (aq ? 1 : 1.25), zt = z0 + .42;
      B.box(x, ty - .15, zt, tw + .3, th + .3, .08, '#30373b'); b.L.box(x, ty, zt + .05, tw, th, .03, aq ? '#2f9fc0' : '#c9cf9a').box(x, ty + th * .55, zt + .07, tw, th * .45, .02, aq ? '#57bcd6' : '#dfe2b4'); B.box(x, ty, zt + .09, tw, .16, .03, '#c9b98a');
      for (let q = 0; q < 4; q++) { const e = (q + .5) / 4 - .5 + g.rg(-.08, .08); q % 2 ? B.box(x + e * tw, ty + .14, zt + .1, g.rg(.4, .8), g.rg(.2, .5), .04, aq ? '#244a52' : '#6f6a5c') : aq ? B.box(x + e * tw, ty + .14, zt + .1, .07, g.rg(.6, 1.3), .03, '#2f8f5a').box(x + e * tw + .14, ty + .14, zt + .1, .06, g.rg(.4, .9), .03, '#3fa06a') : B.rod([x + e * tw - .3, ty + .16, zt + .11], [x + e * tw + .3, ty + g.rg(.6, .95), zt + .11], .03, DARKWOOD, 4); }
      B.box(x, y0 + .45, zt + .02, 1.1, .32, .04, PANEL); }
    g.keep(0, zh, w / 2 + 2);
  };
  // --- the plan ---
  entry(k, g, b, zg, { ...gateOf(g, sd), kind: 'piers', ow: 6.4, h: 5.2 + S * .8, ext: 46 }); for (const s of [-1, 1]) { W.box(s * 11.6, 0, zg, .9, 3, .9, stone); B.box(s * 11.6, 3, zg, 1.15, .18, 1.15, lt(stone, .16)).lathe(s * 11.6, 3.18, zg, [[.3, 0], [.42, .3], [.3, .6], [.05, .7]], '#efe6c8', 8); k.block(s * 11.6, zg, .9, .9, 0, 4); g.bed(s * 7.6, zg + 2.2, 6, 1.6, 12); }
  g.path([[0, R - 2], [0, zc]], 4.6); g.path([[-45, zc], [45, zc]], 4.2); g.disc(0, 39, 8.5);
  const px = -sd * 4.9;   // the plaza tree stands to one side, so that the walk and what lies at its end show through the gate
  W.lathe(px, 0, 39, [[2.5, 0], [2.5, .5], [2.2, .5], [2.2, .4]], stone, 20); b.G.disc(px, .45, 39, 2.25, 2.25, earth, 18); k.block(px, 39, 4.4, 4.4, 0, 1.2); k.scatter(tree || 'bush', [[px, .45, 39, tree ? 1.25 : 1, g.rg(0, 6)]]); g.keep(px, 39, 4);
  g.bench(sd * 6.7, 36.6, -sd * PI / 2); g.bench(sd * 6.7, 41.4, -sd * PI / 2); lamps(g, [[sd * 7.4, 46.5], [-sd * 7.4, 31.5]], 2);
  { const x = -sd * 14, z = 41.5; cabin(k, g, b, x, z, 3.6, 3, 2.5, { roof: 'hip', door: 'N', blind: 'NSEW', c: lt(st.plaster, .05) }); B.box(x + sd * 1.84, 1, z, .1, .9, 1.7, '#2b2622').box(x + sd * 2.05, .95, z, .5, .08, 2, TIMBER); B.slab([[x + sd * 1.8, 2.4, z - 1.4], [x + sd * 1.8, 2.4, z + 1.4], [x + sd * 3.2, 2.05, z + 1.4], [x + sd * 3.2, 2.05, z - 1.4]], .07, g.pick(AWN)); for (let i = 0; i < 4; i++) B.box(x + sd * 2.05, 1.03, z - .7 + i * .45, .16, .26, .16, g.pick(AWN)); g.keep(x, z, 4); }
  const far = kind === 'zoo' || kind === 'butterfly' ? 'dome' : kind === 'deer' ? 'lake' : 'gallery', r = 12 + Math.round(S * 3), zd = -17 - r, gw = kind === 'aqua' ? 26 + Math.round(S * 6) : 20, zh = -22;
  let shownL = [], shownR = [], s4;
  if (kind === 'zoo') { shownL = den(XL); shownR = paddock(XR, true); } else if (kind === 'deer') { shownL = paddock(XL, false); shownR = paddock(XR, true); } else if (kind === 'reptile') { pit(XL, true); pit(XR, false); } else { garden(XL, true); garden(XR, false); }
  if (far === 'dome') { dome(zd, r, kind === 'butterfly'); g.path([[0, zc], [0, zd + r + .5]], 3.6); s4 = g.at(sd * 2.5, zd + r * .6, -sd * r * .25, zd - r * .3, 3.2); }
  else if (far === 'gallery') { gallery(zh, gw, kind === 'aqua'); g.path([[0, zc], [0, zh + 6.6]], 3.6); s4 = g.at(sd * gw * .2, zh + 1.2, -sd * gw * .22, zh - 4.5, 2); }
  else { g.lake(0, -34, 12, { shore: 2.5, reeds: 24, lilies: 10, rocks: 6 }); mound(-sd * 2, -35, 3, 1.1, 1.5); for (const [dx, dz, a] of [[-1, .5, 1], [1.2, -.4, 4], [.2, 1.3, 2.5]]) wader(B, -sd * 2 + dx, .82, -35 + dz, a, 1.1); shelter(k, g, b, 0, -16.5, 5.4, 3.6, 2.5, { roof: 'thatch', rc: THATCH }); g.path([[0, zc], [0, -14.4]], 3.6); g.keep(0, -16.5, 5); s4 = g.at(sd * .8, -16.4, -sd * 3, -35, .8); }
  if (kind === 'deer') { g.path([[XR + sd * 17, zc], [XR + sd * 19.6, zc - 5], [XR + sd * 19.6, 5]], 2.4); g.keep(XR + sd * 19.6, 12, 3.2).keep(XR + sd * 19.6, 20, 3).bench(XR + sd * 21.4, 14, -sd * PI / 2); }   // a side path along the outer fence of the second paddock
  // the walk between the two enclosures, and trees wherever nothing else stands
  for (const s of [-1, 1]) g.bed(s * 6, 9, 2.6, 15, 16); g.bench(3.1, -2, -PI / 2); g.bench(-3.1, -2, PI / 2); g.lampPost(-sd * 3.2, 14, 4.2, {});
  if (tree) for (const [x, z] of [[20, 41], [-21, 40], [33, 36], [-34, 37], [27, 47], [-28, 46.5], [41, 44], [-42, 43]]) g.plant(tree, x, z, g.rg(.9, 1.2));
  g.trees(70, 16, R + 24, { ok: (x, z) => !(Math.abs(x) < 47 && z > zb - 3 && z < zg + 1) && !(Math.abs(x) < 20 && z <= zb - 3 && z > -52) }).scatter('bush', 16, 46, R, {}).birds(5, { z: 10, y: 20 }); b.flush(k);
  const none = ' No animals are drawn in this model.', shown = [...shownL, ...shownR.filter(w => !shownL.includes(w))];
  const T2 = { zoo: ['The moated enclosure', 'Many zoos now keep big cats and bears behind a moat instead of bars: the animals do not cross the ditch, and visitors look across open ground. The rockwork at the back usually hides the night shelters.' + (shownL.length ? beastNote(shownL) : '')],
    deer: ['The deer paddock', 'A deer park is usually a fenced stretch of grass and trees where a herd lives half wild, and visitors watch from a path along the rail.' + beastNote(shown)],
    reptile: ['The pool pit', 'Crocodiles and turtles are usually kept in open pits with a pool and a bank of sand to bask on, and visitors look down over a low wall.' + none],
    aqua: ['The fountain court', 'A public aquarium usually stands in a small garden, often near a sea front or a lake, with a pool or a fountain before the hall.'],
    butterfly: ['The flower garden', 'A butterfly park is first of all a garden: it is usually planted with the nectar flowers that feed the adults and with the plants on which their caterpillars feed.'] }[kind];
  const T3 = { zoo: ['The paddock', 'Deer, antelope and other grazing animals are usually kept in open paddocks with a shade shelter, a pool and a feeding trough.' + beastNote(shown)],
    deer: ['The feeding place', 'The animals are usually fed at fixed places, at a trough near a shade shelter, and a pool gives them water through the dry months. From the side of a paddock the whole herd can often be watched at once.'],
    reptile: ['The dry pit', 'Snake parks in India often grew out of efforts to teach people which snakes are dangerous and which are harmless; many also keep lizards and tortoises on sand and rocks like these.'],
    aqua: ['The lily pool', 'Gardens of this kind often keep an open pool of water lilies, where the hardier pond fish can be seen from above.' + none],
    butterfly: ['The lily pool', 'Butterflies often gather at damp ground and shallow water to drink, so such gardens usually keep a pool or a patch of wet sand.'] }[kind];
  const T4 = { zoo: ['The aviary', 'A walk-through aviary is a tall cage of mesh over trees and a pool: visitors walk inside while the birds fly free above them. '],
    deer: ['The pond', 'Parks of this kind often include a pond, which draws herons, egrets and ducks of its own accord. '],
    reptile: ['The reptile house', 'Smaller reptiles are usually shown indoors, in glass-fronted cases that are kept warm and humid. The labels in this model are blank. '],
    aqua: ['The tank gallery', 'The tanks are usually set into the walls of a darkened gallery, so that the lit water glows like a row of windows. No fish are drawn in this model, and the labels are blank. '],
    butterfly: ['The butterfly house', 'Many butterfly parks have a netted or glazed house, kept warm and humid, where visitors walk among free-flying butterflies. None are drawn in this model. '] }[kind];
  const s2 = kind === 'reptile' ? g.at(XL + sd * 2.5, 22.4, XL, 8, 1) : kind === 'zoo' || kind === 'deer' ? g.at(XL + sd * 3, zf + 2.6, XL - sd * 1, 4, 2.7) : g.at(XL + sd * 3.5, 17.6, XL - sd * 1, 8, .9);
  const s3 = kind === 'reptile' ? g.at(XR - sd * 2.5, 22.4, XR, 8, 1.1) : kind === 'deer' ? g.at(XR + sd * 19.3, 10, XR - sd * 5, 4, 1.3) : kind === 'zoo' ? g.at(XR - sd * 4, zf + 2.6, XR + sd * 3, 5, 2) : g.at(XR - sd * 3.5, 17.6, XR + sd * 1, 8, .3);
  return { R, ground: set.ground, label: { zoo: 'zoo', deer: 'deer park', reptile: 'reptile park', aqua: 'public aquarium', butterfly: 'butterfly park' }[kind], people: Math.round(12 + S * 10),
    ...g.stops([g.at(sd * 1.6, 59.5, -sd * .6, 20, 3.2), s2, s3, s4], g.at(sd * 2.2, 68.5, -sd * .4, zg, 3.6)), see: g.tell(['The gate', T2, T3, [T4[0], T4[1] + VIEW]]) };
}

// ---- funpark: rides behind a gate arch (a big wheel, a roundabout, a slide tower, a swing ride, stalls under strings of lamps); a water park has pools and flumes instead;
// an adventure park has a rope course, a climbing wall and a zip line; a park built round a story of faith or history is a quiet garden with a hall of blank panels ----
const BRIGHT = ['#d9483b', '#2f7fb8', '#e08a2b', '#3f9b6a', '#8a56a8', '#d6417f'];
// an open channel w wide along the points given ([[x, y, z], ...]): a floor and two lips, on posts
function flume(b, pts, w, c, lip = .35, posts = 3) {
  const D = b.D, E = pts.map((q, i) => { const a = pts[Math.max(0, i - 1)], e = pts[Math.min(pts.length - 1, i + 1)], dx = e[0] - a[0], dz = e[2] - a[2], l = Math.hypot(dx, dz) || 1, nx = dz / l * w / 2, nz = -dx / l * w / 2; return [[q[0] - nx, q[1], q[2] - nz], [q[0] + nx, q[1], q[2] + nz]]; }), up = q => [q[0], q[1] + lip, q[2]];
  for (let i = 0; i < E.length - 1; i++) { const [a0, a1] = E[i], [b0, b1] = E[i + 1]; D.face(a0, a1, b1, b0, [0, 1, 0], c).quad(a0, b0, up(b0), up(a0), lt(c, .15)).quad(a1, b1, up(b1), up(a1), lt(c, .15)); }
  if (posts) for (let i = posts; i < pts.length - 1; i += posts) if (pts[i][1] > .6) b.S.post(pts[i][0], 0, pts[i][2], .09, pts[i][1] - .05, '#c9ccce', .09, 6);
}
const umbrella = (b, x, z, c, h = 2.3) => { b.S.post(x, 0, z, .03, h, '#d8d8d8', .03, 5); b.D.lathe(x, h - .35, z, [[1.4, 0], [.05, .5]], c, 8); };
// a round thing nobody walks through: a square and four strips stand in for the circle
const roundBlock = (k, x, z, r, h) => { k.block(x, z, r * 1.42, r * 1.42, 0, h); for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) k.block(x + dx * r * .855, z + dz * r * .855, dx ? r * .29 : r, dx ? r : r * .29, 0, h); };
function funpark(k, p, g) {
  const nm = (...w) => g.named(...w), water = ['water', 'waterpark', 'aqua', 'aquatica', 'aquaworld', 'splash', 'jalavihar'];
  const byName = nm('snow', 'kidzania', 'indoor') ? 'indoor' : nm(...water) ? 'water' : nm('adventure') ? 'adventure' : nm('buddha', 'buddhavanam', 'parashurama', 'saiteerth', 'ramayana', 'mahabharata') ? 'theme' : nm('amusement', 'fun', 'funcity', 'rides', 'fair', 'mela') ? 'fun' : null;
  const kind = byName || (g.opens('indoor') ? 'indoor' : g.opens(...water) ? 'water' : g.opens('adventure') ? 'adventure' : g.opens('buddhist', 'saint', 'spiritual', 'religious', 'pilgrimage', 'mythological', 'heritage', 'cultural') ? 'theme' : 'fun');
  if (kind === 'indoor') return bigBox(k, p, g, 'indoor');
  if (kind === 'adventure') return adventure(k, p, g); if (kind === 'theme') return themeGarden(k, p, g); if (kind === 'water') return rides(k, p, g, true);
  // a fairground only where the sight's own words speak of an amusement park; a ride on horseback or a picnic place gets a plain recreation ground
  const fair = nm('park', 'parks', 'world', 'worlds', 'land', 'kingdom', 'fun', 'funcity', 'amusement', 'rides', 'fair', 'mela', 'wonderla', 'wonderland', 'dreamland', 'funtasia', 'imagicaa', 'imagica') || g.opens('amusement', 'theme park', 'rides');
  return fair ? rides(k, p, g, false) : { ...venue(k, p, g), label: 'recreation ground' };
}
function rides(k, p, g, wet) {
  const st = g.style, set = g.set, b = batch(), sd = g.chance(.5) ? 1 : -1, S = g.size, B = b.S, W = b.W, D = b.D, R = 88, zg = 50, ci = g.ri(0, 5), arch = !wet && g.chance(.5), Ht = arch ? 3.3 : 6.2;
  const C1 = BRIGHT[ci], C2 = g.pick(['#f2c53d', '#f3efe6', '#58b8c9']), CW = '#f3efe6', deck = wet ? g.white('#d5dfe0', .5) : st.pave, tilec = '#bfd8de', palm = set.trees.includes('palm') ? 'palm' : set.trees.find(t => t !== 'bush') || null;
  // the gate: two ticket towers under pointed caps and a band between them with a blank frame and rows of lamps
  for (const s of [-1, 1]) { B.box(s * 5.6, 0, zg, 2.6, Ht, 2.6, C1).box(s * 5.6, Ht, zg, 3, .3, 3, CW); if (!arch) roofOn(b, 'cone', s * 5.6, 6.5, zg, 2.6, 2.6, { rc: C2, ov: .3, rise: 2.5 }); B.box(s * 5.6, 1.05, zg + 1.32, 1.5, 1.1, .06, GLASS).box(s * 5.6, .95, zg + 1.5, 1.9, .08, .45, TIMBER).box(s * 5.6, 2.5, zg + 1.33, 1.9, .5, .05, CW); k.block(s * 5.6, zg, 2.6, 2.6, 0, 9);
    if (!arch) B.box(s * 3.75, 4, zg, 1.1, .7, .7, C2).box(s * 4.05, 3.3, zg, .5, .7, .7, C2); railing(k, b, s * 7, zg, s * 44, zg, 1.5, C1); for (const x of [4.3, 6.9]) { B.bar([s * x, .95, zg + 1.6], [s * x, .95, zg + 5], .05, .05, IRON).box(s * x, 0, zg + 1.6, .05, .95, .05, IRON).box(s * x, 0, zg + 5, .05, .95, .05, IRON); k.block(s * x, zg + 3.3, .12, 3.4, 0, .95); } }
  if (!arch) { B.box(0, 4.7, zg, 8.6, 1.6, .7, C2); frame(b, 0, 4.9, zg + .35, 6.6, 1.2, 'S', C1, PANEL); bulbs(b, -4.2, 6.42, zg + .4, 4.2, zg + .4, .5); bulbs(b, -4.2, 4.58, zg + .4, 4.2, zg + .4, .5, '#ff9a8a'); }
  else { for (let j = 0; j < 3; j++) { const r = 4.65 + j * .7, c = [C2, CW, C1][j]; for (let i = 0; i < 18; i++) { const a0 = i / 18 * PI, a1 = (i + 1) / 18 * PI; B.bar([Math.cos(a0) * r, 3.6 + Math.sin(a0) * r, zg], [Math.cos(a1) * r, 3.6 + Math.sin(a1) * r, zg], .8 - j * .1, .72, c); } }
    for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * PI; b.L.box(Math.cos(a) * 6.45, 3.6 + Math.sin(a) * 6.45, zg + .42, .16, .16, .1, i % 2 ? '#ffd98a' : '#ff9a8a'); } B.box(0, 6.2, zg + .3, 3.6, 1.1, .12, PANEL).box(0, 6.1, zg + .26, 3.9, 1.3, .1, C1); }
  g.path([[0, R - 2], [0, wet ? 21 : 24.5]], 6.4, deck);
  const zz = [[-4.3, 46.5], [4.3, 41], [-4.3, 35.5], [4.3, 30], [-4.3, 24.5]]; zz.forEach(([x, z], i) => { B.post(x, 0, z, .07, 4.7, IRON, .05, 6); k.block(x, z, .25, .25, 0, 4.7); if (i) bulbs(b, zz[i - 1][0], 4.55, zz[i - 1][1], x, z, .6, i % 2 ? '#ffd98a' : '#ff9a8a'); });
  // stalls with striped awnings: prizes on the shelves, nothing written anywhere
  const stall = (x, z, e, c) => { B.box(x - e * 1.1, 0, z, .12, 2.5, 3.2, c); for (const f of [-1, 1]) B.box(x - e * .1, 0, z + f * 1.6, 2.1, 2.5, .1, c); B.box(x + e * .9, 0, z, .45, .95, 3.2, lt(c, .3));
    for (let i = 0; i < 6; i++) B.slab([[x - e * 1.2, 2.75, z - 1.7 + i * .5667], [x - e * 1.2, 2.75, z - 1.7 + (i + 1) * .5667], [x + e * 1.9, 2.25, z - 1.7 + (i + 1) * .5667], [x + e * 1.9, 2.25, z - 1.7 + i * .5667]], .05, i % 2 ? CW : c);
    for (let q = 0; q < 2; q++) { B.box(x - e * .95, 1.1 + q * .6, z, .3, .05, 2.8, TIMBER); for (let i = 0; i < 6; i++) B.box(x - e * .95, 1.15 + q * .6, z - 1.2 + i * .48, .2, .26, .2, g.pick(AWN)); } k.block(x - e * .1, z, 2.4, 3.4, 0, 2.6); g.keep(x, z, 3); };
  [[-7.9, 44], [-7.9, 38.2], [-7.9, 32.4], [7.9, 44], [7.9, 38.2]].forEach(([x, z], i) => stall(sd * x, z, sd * x < 0 ? 1 : -1, BRIGHT[(ci + 1 + i) % 6]));
  for (const [x, z] of [[9, 32.6], [12.2, 29.6], [9.4, 26.8]]) { B.post(sd * x, 0, z, .05, .72, IRON, .05, 5); B.lathe(sd * x, .72, z, [[.55, 0], [.55, .05], [.01, .05]], '#e9e4d8', 10); umbrella(b, sd * x, z, g.pick(AWN), 2.4); for (let i = 0; i < 3; i++) B.box(sd * x + Math.cos(i * 2.1) * .95, 0, z + Math.sin(i * 2.1) * .95, .32, .44, .32, C2); k.block(sd * x, z, 1.2, 1.2, 0, 1); g.keep(sd * x, z, 2); }
  let stops, see;
  if (!wet) {
    g.disc(0, 14, 10.5, deck);
    // the roundabout: seats on poles under a striped canopy (plain seats, no figures)
    const round = (x, z) => { const r = 5.4, top = 6, rim = 3.9; W.lathe(x, 0, z, [[r + .5, 0], [r + .5, .35], [.01, .35]], '#b9b4a8', 24); B.lathe(x, .35, z, [[1.3, 0], [1.3, rim - .5]], C2, 12);
      for (let i = 0; i < 16; i++) { const a0 = i / 16 * TAU, a1 = (i + 1) / 16 * TAU; D.tri([x, top, z], [x + Math.cos(a0) * (r + .9), rim, z + Math.sin(a0) * (r + .9)], [x + Math.cos(a1) * (r + .9), rim, z + Math.sin(a1) * (r + .9)], i % 2 ? CW : C1); }
      D.lathe(x, rim - .45, z, [[r + .9, 0], [r + .9, .45]], C2, 16); B.lathe(x, top - .05, z, [[.25, 0], [.3, .3], [.05, .7]], '#e8c24a', 8);
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, px = x + Math.cos(a) * (r - 1.2), pz = z + Math.sin(a) * (r - 1.2), c = BRIGHT[i % 6], y = .85 + (i % 2) * .3; B.post(px, .35, pz, .035, rim - .6, '#e8c24a', .035, 5); B.box(px, y, pz, .9, .12, .5, c, -a - PI / 2).box(px + Math.cos(a) * .24, y + .1, pz + Math.sin(a) * .24, .9, .5, .08, c, -a - PI / 2); }
      roundBlock(k, x, z, r + .5, 4); g.keep(x, z, r + 2); };
    // the helter-skelter: a tower with a slide winding down round it
    const helter = (x, z) => { const H = 11, rt = y => 3 - .8 * y / H; B.lathe(x, 0, z, [[3, 0], [rt(2.75), 2.75], [rt(5.5), 5.5], [rt(8.25), 8.25], [2.2, H]], [C1, CW, C1, CW], 14).lathe(x, H, z, [[2.75, 0], [2.75, .25], [2.2, .25]], CW, 14);
      for (let i = 0; i < 8; i++) B.post(x + Math.cos(i * .785) * 2.5, H + .25, z + Math.sin(i * .785) * 2.5, .05, 1.9, CW, .05, 5); D.lathe(x, H + 2.15, z, [[3.1, 0], [.1, 2.3]], C1, 14); B.lathe(x, H + 4.4, z, [[.2, 0], [.26, .25], [.04, .6]], '#e8c24a', 8);
      const pts = []; for (let i = 0; i <= 44; i++) { const t = i / 44, y = (H - 1.2) * (1 - t) + .5, a = t * 2.5 * TAU + 1.2, rr = rt(y) + .75; pts.push([x + Math.cos(a) * rr, y, z + Math.sin(a) * rr]); } flume(b, pts, 1.1, C2, .3, 0);
      B.box(x, 0, z + 2.97, 1.1, 2, .12, '#2b2622'); k.block(x, z, 7.6, 7.6, 0, 12); g.keep(x, z, 5.5); };
    // the swing ride: seats on chains fly out from a turning crown
    const swing = (x, z) => { B.post(x, 0, z, .5, 8.4, C1, .32, 10); D.lathe(x, 8.2, z, [[4.9, 0], [4.6, .5], [.3, 1.5]], C2, 16).lathe(x, 7.75, z, [[4.9, 0], [4.9, .45]], CW, 16); B.lathe(x, 0, z, [[2.2, 0], [2.2, .4], [.6, .4]], '#b9b4a8', 14);
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, p0 = [x + Math.cos(a) * 4.5, 7.8, z + Math.sin(a) * 4.5], p1 = [x + Math.cos(a + .25) * 6.9, 3.1, z + Math.sin(a + .25) * 6.9], c = BRIGHT[i % 6]; B.rod(p0, p1, .016, '#8c9296', 3); B.box(p1[0], p1[1] - .35, p1[2], .5, .08, .5, c, -a).box(p1[0] + Math.cos(a) * .24, p1[1] - .3, p1[2] + Math.sin(a) * .24, .08, .5, .5, c, -a); }
      for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) railing(k, b, x + (dx ? dx * 8.2 : -8.2), z + (dz ? dz * 8.2 : -8.2), x + (dx ? dx * 8.2 : 8.2), z + (dz ? dz * 8.2 : 8.2), 1, IRON); g.keep(x, z, 9); };
    // the big wheel
    const wheel = zw => { const Rw = 13 + Math.round(S * 6), hy = Rw + 3.2, n = 16, rimc = '#e8e4d8', P = (a, r, dz) => [Math.sin(a) * r, hy + Math.cos(a) * r, zw + dz];
    for (const dz of [-.9, .9]) { for (let i = 0; i < 32; i++) { B.rod(P(i / 32 * TAU, Rw, dz), P((i + 1) / 32 * TAU, Rw, dz), .09, rimc, 4); B.rod(P(i / 32 * TAU, Rw * .55, dz), P((i + 1) / 32 * TAU, Rw * .55, dz), .04, rimc, 4); } for (let i = 0; i < n; i++) B.rod([0, hy, zw + dz * .5], P(i / n * TAU, Rw, dz), .05, '#cfd3d6', 4); }
    for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, q = P(a, Rw, 0), c = AWN[i % AWN.length]; B.rod(P(a, Rw, -.9), P(a, Rw, .9), .06, rimc, 4).rod(q, [q[0], q[1] - .75, q[2]], .03, IRON, 4); B.box(q[0], q[1] - 2.1, q[2], 1.3, .8, 1.25, c).box(q[0], q[1] - .82, q[2], 1.5, .09, 1.45, lt(c, .3)); for (const [ex, ez] of [[-.6, -.57], [.6, -.57], [-.6, .57], [.6, .57]]) B.box(q[0] + ex, q[1] - 1.3, q[2] + ez, .05, .5, .05, IRON); }
    B.rod([0, hy, zw - 1.4], [0, hy, zw + 1.4], .6, '#c8442f', 10, .6, 1); for (const dz of [-1, 1]) { for (const s of [-1, 1]) { B.rod([s * Rw * .42, 0, zw + dz * 2.4], [0, hy, zw + dz * 1.3], .26, '#3f6f9d', 6, .18); k.block(s * Rw * .42, zw + dz * 2.4, .8, .8, 0, 4); } B.rod([-Rw * .21, hy / 2, zw + dz * 1.85], [Rw * .21, hy / 2, zw + dz * 1.85], .1, '#3f6f9d', 5); }
    const py = g.plinth(0, zw + 1.2, 10, 6.4, 1.1, '#b9b4a8', { steps: 'S', sw: 4.6 }); B.bar([-5, py + 1, zw + .95], [5, py + 1, zw + .95], .06, .06, IRON); for (let i = 0; i <= 5; i++) B.box(-5 + i * 2, py, zw + .95, .06, 1, .06, IRON); k.block(0, zw + .95, 10, .2, py, py + 1.1);
    B.box(sd * 4, py, zw + 3.4, 1.4, 2.1, 1.4, C1).box(sd * 4, py + 2.1, zw + 3.4, 1.7, .12, 1.7, CW).box(sd * 4 - sd * .72, py + 1, zw + 3.4, .05, .8, .9, GLASS); k.block(sd * 4, zw + 3.4, 1.4, 1.4, py, py + 2.2); g.path([[0, 3.6], [0, zw + 6.4]], 4.4, deck); g.keep(0, zw, Rw * .5 + 2); return hy; };
    // a swinging ship and a hall of small cars
    const ship = (x, z) => { const sy = 9, a = .42, cx = x + Math.sin(a) * 7, cy = sy - Math.cos(a) * 7; for (const dz of [-2, 2]) for (const s of [-1, 1]) B.rod([x + s * 5.2, 0, z + dz], [x, sy, z + dz * .5], .2, '#3f6f9d', 6, .14); B.rod([x, sy, z - 1.2], [x, sy, z + 1.2], .22, IRON, 6, .22, 1).rod([x, sy, z], [cx, cy + .5, z], .12, IRON, 5);
      B.bar([cx - Math.cos(a) * 3.6, cy - Math.sin(a) * 3.6, z], [cx + Math.cos(a) * 3.6, cy + Math.sin(a) * 3.6, z], 1.9, 1.1, C1).bar([cx + Math.cos(a) * 3.5, cy + Math.sin(a) * 3.5, z], [cx + Math.cos(a + .5) * 5.4, cy + Math.sin(a + .5) * 5.4 + .3, z], 1.5, .9, C1).bar([cx - Math.cos(a) * 3.5, cy - Math.sin(a) * 3.5, z], [cx - Math.cos(a - .5) * 5.4, cy - Math.sin(a - .5) * 5.4 + .3, z], 1.5, .9, C1);
      for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) railing(k, b, x + (dx ? dx * 8 : -8), z + (dz ? dz * 5 : -5), x + (dx ? dx * 8 : 8), z + (dz ? dz * 5 : 5), 1, IRON); g.keep(x, z, 9); };
    const cars = (hx, hz) => { shelter(k, g, b, hx, hz, 12, 8, 3.3, { roof: 'hip', rc: C1, c: IRON }); for (let i = 0; i < 6; i++) { const ux = hx - 4 + (i % 3) * 4 + g.rg(-.8, .8), uz = hz - 1.8 + Math.floor(i / 3) * 3.6 + g.rg(-.5, .5), ry = g.rg(0, 6); B.box(ux, .2, uz, 1.3, .42, .85, BRIGHT[i], ry).box(ux, .62, uz, .5, .2, .7, '#2b2622', ry); B.post(ux, .6, uz, .02, 2.7, '#8c9296', .02, 4); } k.block(hx, hz, 11.4, 7.4, 0, 2); g.keep(hx, hz, 8); };
    // which rides stand where differs from park to park: one in the round place, one to either side, one at the far end; a larger park has two more
    const RIDE = { round: [round, 'The roundabout', 'The roundabout is one of the oldest fairground rides: seats on poles circle under a painted canopy, usually to music.', 'a roundabout turns under its striped canopy', 6.6, 2.8],
      helter: [helter, 'The helter-skelter', 'A helter-skelter is a tower with a slide that winds down round the outside: riders usually climb the stairs inside and come down on a mat.', 'a helter-skelter tower stands with its slide wound round it', 4.6, 6],
      swing: [swing, 'The swing ride', 'A swing ride hangs its seats on chains from a turning crown: as it gathers speed, the seats usually fly outwards and upwards.', 'a swing ride lifts its seats outwards as it turns', 8.9, 5],
      ship: [ship, 'The swinging ship', 'A swinging ship is a boat-shaped car hung from a tall frame: it usually swings like a pendulum, a little higher at every pass.', 'a swinging ship hangs in its frame', 8.7, 5],
      cars: [cars, 'The car hall', 'Under a roof like this, small electric cars usually run on a smooth floor, and many take their current through a pole from a mesh under the roof; bumping into the others is the point of the ride.', 'small cars wait under the roof of their hall', 6.7, 2] };
    const [mid, sa, sb, far] = [['round', 'helter', 'swing', 'wheel'], ['helter', 'swing', 'ship', 'wheel'], ['round', 'ship', 'cars', 'wheel'], ['round', 'swing', 'helter', 'ship']][g.ri(0, 3)], zw = far === 'wheel' ? -34 : -30;
    RIDE[mid][0](0, 14); RIDE[sa][0](-sd * 27, 16); RIDE[sb][0](sd * 27, 15); g.path([[-sd * 10, 14.5], [-sd * (27 - RIDE[sa][4]), 16]], 3.4, deck); g.path([[sd * 10, 14.5], [sd * (27 - RIDE[sb][4]), 15]], 3.4, deck);
    let hy = 8; if (far === 'wheel') hy = wheel(zw); else { ship(0, zw); g.path([[0, 3.6], [0, zw + 6.4]], 4.4, deck); }
    if (S > .4) { const rest = ['ship', 'cars', 'swing', 'helter'].filter(n => ![mid, sa, sb, far].includes(n)); if (rest[0]) RIDE[rest[0]][0](sd * 30, -13); if (rest[1]) RIDE[rest[1]][0](-sd * 30, -13); }
    stops = [g.at(sd * 1.6, 60.5, 0, zg, 4.4), g.at(sd * .6, 27.6, 0, 14, RIDE[mid][5]), g.at(-sd * 13.5, 21.5, -sd * 27, 16, RIDE[sa][5]), far === 'wheel' ? g.at(sd * 3.5, zw + 27, 0, zw, hy * .62) : g.at(sd * 3.5, zw + 19, 0, zw, 5)];
    see = ['The gate', [RIDE[mid][1], RIDE[mid][2] + (mid === 'round' ? ' Parks like this often keep one near the gate for small children.' : '')],
      [RIDE[sa][1], RIDE[sa][2] + ' Across the square ' + RIDE[sb][3] + '.'],
      far === 'wheel' ? ['The big wheel', 'The big wheel is usually the landmark of an amusement park, seen from far outside it. Its cabins hang free, so they stay level as the wheel turns. Every board in this model is blank. ' + VIEW]
      : [RIDE.ship[1], RIDE.ship[2] + ' Every board in this model is blank. ' + VIEW]];
  } else {
    const zt = -33; g.pave(0, 0, 46, 46, deck);
    g.pond(0, 12, 22, 12, { kerb: tilec, kt: .7, kh: .12 }); B.face([-11, .1, 18], [11, .1, 18], [11, -.6, 12.5], [-11, -.6, 12.5], [0, 1, 0], '#e6dcc0'); for (let i = 0; i < 22; i++) B.box(-10.5 + i, -.08, 7.6, .5, .16, .16, i % 2 ? '#d9483b' : CW);
    { const x = sd * 13.1, z = 15; for (const [dx, dz] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) B.rod([x + dx * 1.3, 0, z + dz * 1.3], [x + dx, 2.2, z + dz], .04, CW, 4); B.box(x, 2.2, z, 1.1, .08, 1.1, CW).box(x + sd * .5, 2.28, z, .08, .7, 1.1, CW); umbrella(b, x, z, '#d9483b', 4.3); k.block(x, z, 1.4, 1.4, 0, 3); }
    g.pond(0, zt + 18.5, 23, 6, { kerb: tilec, kt: .7, kh: .15 });
    // the slide tower: decks on four posts, a wide racing slide, a spiral flume and a winding one
    for (const [dx, dz] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) B.post(dx, 0, zt + dz, .16, 12.6, '#c9ccce', .16, 6); for (const y of [6, 10.6]) { B.box(0, y, zt, 5.4, .2, 5.4, '#d9d4c6'); for (const [x1, z1, x2, z2] of [[-2.6, -2.6, 2.6, -2.6], [-2.6, -2.6, -2.6, 2.6], [2.6, -2.6, 2.6, 2.6]]) B.bar([x1, y + 1.15, zt + z1], [x2, y + 1.15, zt + z2], .05, .05, IRON); }
    D.lathe(0, 12.6, zt, [[4, 0], [.1, 2.2]], C1, 4, 1, 1, PI / 4, PI / 4 + TAU); B.bar([-2.4, 0, zt - 3.4], [2.4, 3.1, zt - 3.4], 1.2, .15, '#b9b4a8').bar([2.4, 3.1, zt - 4.7], [-2.4, 6.1, zt - 4.7], 1.2, .15, '#b9b4a8').bar([-2.4, 6.2, zt - 3.4], [2.4, 8.4, zt - 3.4], 1.2, .15, '#b9b4a8').bar([2.4, 8.4, zt - 4.7], [-2.4, 10.7, zt - 4.7], 1.2, .15, '#b9b4a8');
    const race = [[0, 6.2, zt + 2.7], [0, 5.2, zt + 5], [0, 3.5, zt + 8], [0, 2.7, zt + 10], [0, 1.3, zt + 13], [0, .4, zt + 15.6], [0, .28, zt + 17]]; flume(b, race, 4.6, '#f2c53d', .4, 2); for (const x of [-1.15, 0, 1.15]) for (let i = 0; i < race.length - 1; i++) B.bar([x, race[i][1] + .12, race[i][2]], [x, race[i + 1][1] + .12, race[i + 1][2]], .07, .24, CW);
    const sp = [[-sd * 2.7, 10.8, zt + 3]]; for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * 2.25 * TAU; sp.push([-sd * 8.5 + sd * Math.cos(a) * 4.2, 10.6 - t * 9.9, zt + 3 + Math.sin(a) * 4.2]); } sp.push([-sd * 8.5, .5, zt + 12], [-sd * 8.5, .3, zt + 16.6]); flume(b, sp, 1.3, '#2f9fc0', .45, 4);
    flume(b, [[sd * 2.7, 6.2, zt + 1], [sd * 6, 5.6, zt + 1.5], [sd * 9.5, 4.9, zt + 4], [sd * 10.5, 4.1, zt + 7.5], [sd * 8, 3.2, zt + 10.5], [sd * 5.5, 2.3, zt + 12.5], [sd * 6.5, 1.3, zt + 14.6], [sd * 8, .5, zt + 16.6]], 1.3, '#e0673a', .45, 1);
    k.block(0, zt + 5.2, 27, 20.4, 0, 13); for (const s of [-1, 1]) railing(k, b, s * 13.6, zt - 5, s * 13.6, zt + 15.3, 1, IRON); g.keep(0, zt + 4, 16);
    // a shallow pool for children with a mushroom fountain; long chairs under sunshades; a block of changing rooms
    g.lake(sd * 31.5, 13, 5.5, { shore: 1.7, sand: tilec }); B.post(sd * 31.5, -.1, 13, .25, 2.3, CW, .18, 8); D.lathe(sd * 31.5, 2.2, 13, [[2.2, -.5], [1.6, .1], [.1, .5]], '#d9483b', 14); for (let i = 0; i < 10; i++) B.rod([sd * 31.5 + Math.cos(i * .628) * 2.15, 1.7, 13 + Math.sin(i * .628) * 2.15], [sd * 31.5 + Math.cos(i * .628) * 2.3, 0, 13 + Math.sin(i * .628) * 2.3], .02, '#dff1f6', 3); g.keep(sd * 31.5, 13, 8);
    for (const s of [-1, 1]) for (const [z, u] of [[2, 1], [6, 0], [10, 1]]) { const x = s * 15.6; B.box(x, .3, z, 1.9, .07, .62, CW).box(x - s * .1, 0, z, 1.5, .3, .5, '#c9ccce'); B.slab([[x + s * .95, .37, z - .31], [x + s * .95, .37, z + .31], [x + s * 1.5, .85, z + .31], [x + s * 1.5, .85, z - .31]], .06, CW); k.block(x + s * .2, z, 2.6, .7, 0, .8); if (u) umbrella(b, x + s * .4, z + 1.5, g.pick(AWN)); }
    cabin(k, g, b, -sd * 31, 14, 10, 4.4, 2.9, { roof: 'flat', door: 'S', c: lt(C1, .6), m: 'smooth' }); frame(b, -sd * 31, 3.15, 16.2, 4, .9, 'S', C1, PANEL); g.bench(-sd * 28, 18.3, 0); g.bench(-sd * 34, 18.3, 0); g.keep(-sd * 31, 14, 7);
    if (palm) for (const [x, z] of [[25.5, 20], [-25.5, 21], [25.5, -4], [-25.5, -6], [25.5, -20], [-25.5, -20], [17, 28], [-17, 28]]) g.plant(palm, x, z, g.rg(.9, 1.2));
    stops = [g.at(sd * 1.6, 60.5, 0, zg, 4.4), g.at(sd * 4, 20.3, -sd * 1, 8, .3), g.at(sd * 21.5, 19.5, sd * 31.5, 13, 1.2), g.at(-sd * 7, -5.3, sd * 1, zt + 3, 6.5)];
    see = ['The gate', ['The wave pool', 'A wave pool is a wide shallow basin with a floor that slopes like a beach; machines at the deep end usually send waves across it at set times of the day.'],
      ['The children\'s pool', 'Most water parks keep a shallow pool with fountains and small slides for young children, apart from the bigger rides.'],
      ['The slide tower', 'Water slides start from a tower: pumps carry water to the top, and riders come down open flumes or closed tubes into a splash pool. Every board in this model is blank. ' + VIEW]];
  }
  g.trees(46, 30, R + 24, { ok: (x, z) => z > zg + 2 || Math.abs(x) > 40 || z < -54 }).scatter('bush', 14, 44, R, {}).birds(5, { z: 0, y: 30 }); b.flush(k);
  return { R, ground: set.ground, label: wet ? 'water park' : 'amusement park', people: Math.round(20 + S * 12), ...g.stops(stops, g.at(sd * 2, 73, 0, zg, 5.5)), see: g.tell(see) };
}
function adventure(k, p, g) {
  const st = g.style, set = g.set, b = batch(), sd = g.chance(.5) ? 1 : -1, S = g.size, B = b.S, D = b.D, R = 86, zg = 50, earth = earthOf(g), rope = '#b89b63', wire = '#3a4043', CZ = 4, N = 6, py = 5.4;
  entry(k, g, b, zg, { ...gateOf(g, sd), kind: 'logs', ow: 5.2, ext: 42 }); g.path([[0, R - 2], [0, 21]], 3.4, earth);
  // the rope course: six poles with decks, joined by bridges of rope, plank and tyre under a safety line
  const pole = i => { const a = i / N * TAU + PI / 6; return [Math.sin(a) * 10, CZ + Math.cos(a) * 10]; };
  for (let i = 0; i < N; i++) { const [x, z] = pole(i), [x2, z2] = pole((i + 1) % N), L = Math.hypot(x2 - x, z2 - z), ax = (x2 - x) / L, az = (z2 - z) / L, ry = Math.atan2(ax, az);
    B.post(x, 0, z, .2, 9.6, DARKWOOD, .15, 7); B.box(x, py, z, 1.9, .14, 1.9, TIMBER); for (const [dx, dz] of [[-.9, -.9], [.9, -.9], [.9, .9], [-.9, .9]]) B.box(x + dx, py + .14, z + dz, .06, 1, .06, TIMBER); k.block(x, z, .5, .5, 0, 9.6); g.keep(x, z, 1.6);
    B.rod([x, 7.7, z], [x2, 7.7, z2], .015, wire, 3); const at = (t, h, o = 0) => [x + ax * (1 + (L - 2) * t) + az * o, py + .12 + h - 1.6 * t * (1 - t), z + az * (1 + (L - 2) * t) - ax * o], seg = (h, o, r = .02, c = rope) => { for (let q = 0; q < 8; q++) B.rod(at(q / 8, h, o), at((q + 1) / 8, h, o), r, c, 3); };
    seg(1, .42); seg(1, -.42); if (i % 3 === 0) { seg(0, .3); seg(0, -.3); for (let q = 0; q < 12; q++) { const c = at((q + .5) / 12, .03); B.box(c[0], c[1], c[2], .8, .05, .24, TIMBER, ry); } }
    else if (i % 3 === 1) { seg(0, 0, .03); for (let q = 1; q < 8; q++) { B.rod(at(q / 8, 0), at(q / 8, 1, .42), .012, rope, 3); B.rod(at(q / 8, 0), at(q / 8, 1, -.42), .012, rope, 3); } }
    else for (let q = 1; q < 7; q++) { const c = at(q / 7, -.1); B.rod([c[0], 7.7 - 0, c[2]], [c[0], c[1] + .3, c[2]], .012, rope, 3); B.lathe(c[0], c[1] - .08, c[2], [[.2, 0], [.36, 0], [.36, .16], [.2, .16], [.2, 0]], '#26282a', 10); } }
  { const [x, z] = pole(0); for (const o of [-.22, .22]) B.rod([x + o, 0, z + .32], [x + o, py + .9, z + .32], .025, TIMBER, 4); for (let q = 1; q < 14; q++) B.box(x, q * .4, z + .32, .5, .04, .04, TIMBER); }
  b.G.disc(0, Y.lawn, CZ, 13.5, 13.5, g.white(mix(set.grass, earth, .6)), 30);
  // the zip line runs from the course to a low deck
  const [zx, zz0] = pole(sd > 0 ? 4 : 2), lx = -sd * 29, lz = -29; B.rod([zx, py + 2.1, zz0], [lx, 2.6, lz], .02, wire, 3); B.post(lx, 0, lz, .16, 3.4, DARKWOOD, .13, 6); B.rod([lx, 3.2, lz], [lx - sd * 2.4, 0, lz - 2.4], .02, wire, 3); k.block(lx, lz, .4, .4, 0, 3.4);
  { const t = .55, c = [zx + (lx - zx) * t, py + 2.1 + (2.6 - py - 2.1) * t, zz0 + (lz - zz0) * t]; B.box(c[0], c[1] - .14, c[2], .3, .14, .1, wire).rod([c[0], c[1] - .14, c[2]], [c[0], c[1] - 1, c[2]], .012, rope, 3).box(c[0], c[1] - 1.04, c[2], .5, .04, .04, TIMBER); }
  B.box(lx + sd * 2.6, 0, lz + 2.6, 4.2, .5, 4.2, TIMBER); k.floor(lx + sd * 2.6, lz + 2.6, 4.2, 4.2, .5); g.keep(lx + sd * 2.6, lz + 2.6, 4); b.G.ribbon([[0, 21], [-sd * 4, 18], [-sd * 15, 4], [-sd * 22, -16], [lx + sd * 2.6, lz + 5]], 2, earth, Y.path);
  // the climbing wall: a leaning board set with holds, a mat at its foot
  { const x = -sd * 27, z = 9; B.slab([[x - 4, 0, z + .6], [x + 4, 0, z + .6], [x + 4, 8.4, z - .7], [x - 4, 8.4, z - .7]], .25, '#c9b58f', '#8f7f66'); for (let i = 0; i < 56; i++) { const u = g.rg(-3.7, 3.7), t = g.rg(.04, .97); B.box(x + u, t * 8.4, z + .6 - t * 1.3 + .1, g.rg(.12, .2), g.rg(.1, .18), .12, g.pick(BRIGHT), g.rg(0, 3)); }
    for (const u of [-3.6, 0, 3.6]) B.rod([x + u, 8.2, z - .8], [x + u, 0, z - 4], .09, IRON, 5); B.box(x, 8.4, z - .8, 8.4, .2, .3, IRON).box(x, 0, z + 2.2, 8, .3, 2.2, '#3f6fa8'); k.block(x, z - 1.4, 8.4, 5.6, 0, 8.6); k.block(x, z + 2.2, 8, 2.2, 0, .4); g.keep(x, z, 7); b.G.ribbon([[-sd * 4, 18], [-sd * 14, 17.5], [x, z + 5.5]], 2, earth, Y.path); }
  // targets for archery down a roped lane, a row of tyres to hop through, a beam to balance on, tents and a ring of logs round a hearth
  { const x = sd * 27; for (const u of [-2.6, 0, 2.6]) { const tx = x + u, tz = -4; [[.62, '#f1ede2'], [.47, '#26282a'], [.33, '#3f6fa8'], [.2, '#c8442f'], [.08, '#e0c23a']].forEach(([r, c], i) => B.rod([tx, 1.3, tz + i * .012], [tx, 1.3, tz + .05 + i * .012], r, c, 14, r, 1)); for (const [dx, dz] of [[-.5, -.5], [.5, -.5], [0, .25]]) B.rod([tx + dx, 0, tz + dz - .1], [tx, 1.5, tz - .06], .03, TIMBER, 4); k.block(tx, tz - .2, 1.3, .9, 0, 2); }
    for (const s of [-1, 1]) { for (let z = -4; z <= 20; z += 6) B.box(x + s * 4.6, 0, z, .07, .8, .07, TIMBER); B.bar([x + s * 4.6, .75, -4], [x + s * 4.6, .75, 20], .03, .03, rope); k.block(x + s * 4.6, 8, .2, 24, 0, .8); } B.box(x, 0, 21.4, 2.4, .8, .7, TIMBER); k.block(x, 21.4, 2.4, .7, 0, .9); k.block(x, 8, 9, 23.4, 0, .9); b.G.ribbon([[sd * 3, 22], [sd * 14, 23.5], [x - sd * 1, 23.2]], 2, earth, Y.path); g.keep(x, 8, 13); }
  for (let i = 0; i < 8; i++) { const x = sd * (8 + (i % 2) * .9), z = -14 - Math.floor(i / 2) * 1.5 - (i % 2) * .75; B.lathe(x, 0, z, [[.3, 0], [.45, 0], [.45, .2], [.3, .2], [.3, 0]], '#26282a', 10); } B.rod([sd * 12, .55, -22], [sd * 17, .55, -24], .14, DARKWOOD, 7, .14, 1); for (const t of [.1, .9]) B.box(sd * (12 + 5 * t), 0, -22 - 2 * t, .3, .45, .3, DARKWOOD);
  for (const [x, z, c] of [[sd * 23, -27, '#8a7a4a'], [sd * 30, -22, '#6f7f5a']]) { D.quad([x - 1.6, 0, z + 1.8], [x - 1.6, 0, z - 1.8], [x, 1.9, z - 1.8], [x, 1.9, z + 1.8], c).quad([x + 1.6, 0, z - 1.8], [x + 1.6, 0, z + 1.8], [x, 1.9, z + 1.8], [x, 1.9, z - 1.8], c).tri([x - 1.6, 0, z - 1.8], [x + 1.6, 0, z - 1.8], [x, 1.9, z - 1.8], dk(c, .12)); k.block(x, z, 3.2, 3.6, 0, 1.9); g.keep(x, z, 3.5); }
  { const x = sd * 16, z = -30; for (let i = 0; i < 7; i++) b.K.lathe(x + Math.cos(i * .9) * .8, 0, z + Math.sin(i * .9) * .8, [[.24, 0], [.2, .16], [.08, .22]], g.white(set.rock), 5); for (let i = 0; i < 3; i++) B.rod([x + Math.cos(i * 2.1 + .5) * 2.6 - .7, .22, z + Math.sin(i * 2.1 + .5) * 2.6], [x + Math.cos(i * 2.1 + .5) * 2.6 + .7, .22, z + Math.sin(i * 2.1 + .5) * 2.6 + .5], .2, DARKWOOD, 6, .2, 1); k.block(x, z, 1.8, 1.8, 0, .5); g.keep(x, z, 4); }
  g.trees(120, 24, R + 30, { kinds: wildTrees(set, p), ok: (x, z) => (Math.hypot(x, z - 2) > 38 || z > zg + 1) }).scatter('bush', 20, 20, 40, { ok: (x, z) => Math.hypot(x, z - CZ) > 15 }).birds(5, { z: 0, y: 26 }); b.flush(k);
  return { R, ground: set.ground, label: 'adventure park', people: Math.round(12 + S * 8),
    ...g.stops([g.at(sd * 1.2, 60, 0, CZ, 5), g.at(sd * 3.5, 19.5, 0, CZ, 5.6), g.at(-sd * 23.5, 17.5, -sd * 27, 9, 4.6), g.at(lx + sd * 2.6, lz + 2.6, zx, zz0, 5)], g.at(sd * 1.5, 70, 0, zg, 3.2)),
    see: g.tell(['The gate', ['The rope course', 'A rope course strings bridges of rope, plank and tyre between tall poles. Climbers usually wear a harness clipped to a safety line that runs overhead from pole to pole.'],
      ['The climbing wall', 'An artificial climbing wall is a leaning board set with bolted holds of many shapes. Routes of different difficulty are often marked by the colour of the holds, and a rope from the top usually protects the climber.'],
      ['The zip line', 'A zip line, often called a flying fox, is a cable stretched from a high deck to a lower anchor: the rider hangs from a pulley and gravity does the rest. ' + VIEW]]) };
}
function themeGarden(k, p, g) {
  const st = g.style, set = g.set, b = batch(), sd = g.chance(.5) ? 1 : -1, S = g.size, B = b.S, W = b.W, R = 86, zg = 50, tree = set.trees.find(t => t !== 'bush') || null;
  entry(k, g, b, zg, { ...gateOf(g, sd), kind: 'piers', ow: 6.2, h: 5 + S * .6, ext: 44 }); g.path([[0, R - 2], [0, 36]], 4.6); g.pave(0, 36, 22, 5);
  g.pond(0, 14, 7, 34, { lilies: 16 }); for (const s of [-1, 1]) { g.path([[s * 8.2, 36], [s * 8.2, -9]], 3.2); g.lawn(s * 16.5, 13.5, 13, 40); for (const z of [28, 13.5, -1]) g.bed(s * 13.4, z, 2.4, 9, 12); g.hedge(s * 23.4, -6, s * 23.4, 33, 1, '#4c7a37', .9); g.bench(s * 10.6, 21, s * -PI / 2); g.bench(s * 10.6, 6, s * -PI / 2); }
  g.pave(0, -11.5, 26, 6);
  // the hall: an open pavilion on a low floor; the boards that would tell the story are blank
  const hz = -22, hw = 18, hd = 9, hh = 4.2; shelter(k, g, b, 0, hz, hw, hd, hh, { roof: ['kerala', 'bengal', 'assam', 'kalinga', 'himalaya'].includes(st.key) ? 'hip' : 'flat', rc: st.roof, c: st.key === 'maru' || st.key === 'nagara' ? st.stone : lt(st.plaster, .1), pr: .2, fc: st.pave });
  for (let i = 0; i < 5; i++) { const x = -6.6 + i * 3.3; for (const e of [-.9, .9]) B.box(x + e, .12, hz - 2.6, .08, 2.3, .08, DARKWOOD); B.box(x, .85, hz - 2.6, 2, 1.4, .07, DARKWOOD).box(x, .93, hz - 2.55, 1.8, 1.24, .03, PANEL); k.block(x, hz - 2.6, 2, .3, 0, 2.4); } g.keep(0, hz, 11);
  // a shaded walk of posts and beams on one side, a tree with a seat round it on the other
  { const x = -sd * 31, z0 = -4, z1 = 30; for (let z = z0; z <= z1; z += 3.4) { for (const e of [-1.5, 1.5]) { B.box(x + e, 0, z, .22, 2.7, .22, st.key === 'maru' ? st.stone : TIMBER); k.block(x + e, z, .25, .25, 0, 2.7); } B.box(x, 2.7, z, 3.9, .16, .16, DARKWOOD); } for (const e of [-1.5, 1.5]) B.box(x + e, 2.86, (z0 + z1) / 2, .14, .14, z1 - z0 + 1.2, DARKWOOD); for (let z = z0 + .6; z < z1; z += 1.1) B.box(x, 3, z, 3.6, .06, .1, DARKWOOD);
    g.path([[x, z0 - 1], [x, z1 + 1]], 2.4); g.path([[x, 13], [-sd * 23.4, 13]], 2.4); g.path([[-sd * 23.4, 13], [-sd * 8.2, 13]], 2.4); g.bench(x - 1.02, 20, PI / 2); }
  { const x = sd * 31, z = 13; W.lathe(x, 0, z, [[3, 0], [3, .5], [2.6, .5], [2.6, .42]], st.stone, 20); b.G.disc(x, .45, z, 2.65, 2.65, earthOf(g), 18); k.scatter(tree || 'bush', [[x, .45, z, tree ? 1.3 : 1, g.rg(0, 6)]]); roundBlock(k, x, z, 3, 1.2); g.keep(x, z, 4.6); g.disc(x, z, 6.2); g.path([[sd * 8.2, 13], [x - sd * 6, 13]], 2.4); }
  if (tree) for (const [x, z] of [[17, 42], [-17, 42], [29, 40], [-30, 41], [38, 26], [-39, 0], [39, -2], [20, -30], [-20, -30]]) g.plant(tree, x, z, g.rg(.9, 1.2));
  g.trees(60, 34, R + 24, { ok: (x, z) => z > zg + 2 || Math.abs(x) > 42 || z < -36 }).scatter('bush', 14, 44, R, {}).birds(4, { z: 0, y: 24 }); b.flush(k);
  return { R, ground: set.ground, label: 'theme park', people: Math.round(10 + S * 8),
    ...g.stops([g.at(sd * 1.2, 59.5, 0, 14, 2.6), g.at(sd * 8.2, 34.5, 0, 6, .4), g.at(-sd * 31, 31.5, -sd * 31, 10, 2), g.at(sd * 2.5, hz + 2.2, -sd * 3, hz - 2.6, 1.7)], g.at(sd * 1.5, 69, 0, zg, 3.4)),
    see: g.tell(['The gate', ['The long pool', 'Theme parks of this quiet kind are usually laid out as gardens around a story: a straight walk beside water leads from the gate towards the main hall.'],
      ['The shaded walk', 'Shaded walks and seats let visitors rest between the displays. Parks like this are often places of calm rather than of rides.'],
      ['The hall of panels', 'The story is usually told in a hall or along a walk, by sculptures, models and painted panels. None of them are reproduced here: the panels in this model are blank. ' + VIEW]]) };
}

// ---- village: houses of the regional kind round a tree with a platform and a well; a pond, fields on the way in, a cart track ----
const HOMEWORDS = { tiled: 'Houses here usually carry tiled roofs with deep eaves against the rain, and a verandah along the front.',
  thatch: 'Houses of mud walls under thick thatch are common in this region; the thatch usually comes down low to shield the walls from the rain.',
  stilt: 'In much of the north-east, houses are often raised on posts and built of bamboo and timber, which keeps the floor dry in the rains.',
  slate: 'In these hills, houses are usually built of stone and timber under pitched roofs of slate or metal sheet that shed rain and snow.',
  white: 'In the high dry valleys, houses usually have thick whitewashed walls and flat roofs, where fodder and fuel are stacked for the winter.',
  flat: 'Village houses in this region usually have thick walls of brick or mud and flat roofs, used for drying grain and for sleeping out in the hot months.',
  round: 'In the desert, round huts under conical thatch are common; the shape usually stays cool and stands up well to the wind.' };
const CROPS = { paddy: ['#5f7f5c', '#7fb347', .28], wheat: ['#b9a160', '#d2b55a', .5], mustard: ['#7f9a48', '#d6c43a', .55], millet: ['#8f7f56', '#6f9440', .8], barley: ['#a39a63', '#a9b556', .45], fallow: [null, null, 0], stubble: ['#c9b27c', '#b39a60', .1] };
// one house, its front to +z. kinds: tiled, thatch, stilt, slate, white, flat, round. o: w, d, c, tin
function home(k, g, b, x, z, kind, o = {}) {
  const st = g.style, S = b.S, W = b.W, w = o.w || 7, d = o.d || 5, zf = z + d / 2, sn = c => g.snow ? g.white(c, .8) : c, dark = '#3a2f28';
  const body = (y, h, c, M, q = {}) => { M.box(x, y, z, w, h, d, c); k.block(x, z, w, d, 0, y + h + 1); const tc = q.tc || dk(c, .3), dx = q.dx || 0;
    S.box(x + dx, y, zf + .03, 1.2, 1.95, .08, tc).box(x + dx, y, zf + .06, 1, 1.85, .08, q.dc || DARKWOOD);
    for (const u of q.win || [-w * .31, w * .31]) S.box(x + u, y + h * .4, zf + .03, .95, .95, .08, tc).box(x + u, y + h * .4 + .08, zf + .06, .79, .79, .08, q.wc || dark);
    for (const e of [-1, 1]) S.box(x + e * (w / 2 + .03), y + h * .4, z, .08, .9, .9, tc).box(x + e * (w / 2 + .06), y + h * .4 + .08, z, .08, .74, .74, q.wc || dark); };
  g.keep(x, z + 1, Math.max(w, d) * .5 + 2.6);
  if (kind === 'round') { const r = Math.min(w, d) * .5, c = o.c || '#d6b98a'; W.lathe(x, 0, z, [[r + .14, 0], [r + .14, .3], [r, .3], [r, 2.05]], c, 14); S.lathe(x, 1.3, z, [[r + .02, 0], [r + .02, .2]], '#f1ead8', 14);
    roofOn(b, 'cone', x, 2.05, z, r * 2, r * 2, { rc: sn(THATCH), ov: .55, rise: r * 1.1 }); S.box(x, .3, z + r - .03, 1, 1.6, .12, '#f1ead8').box(x, .3, z + r + .02, .78, 1.5, .1, DARKWOOD); k.block(x, z, r * 1.9, r * 1.9, 0, 4); return; }
  if (kind === 'tiled') { const c = o.c || st.plaster, rc = sn(st.roof), n = Math.max(2, Math.round(w / 2.6) + 1); W.box(x, 0, z + 1.1, w + .7, .3, d + 2.9, dk(st.stone, .08)); k.floor(x, zf + 1.3, w + .7, 2.5, .3); body(.3, 2.6, c, S);
    for (let i = 0; i < n; i++) { const px = x - w / 2 + .1 + i * (w - .2) / (n - 1); S.box(px, .3, zf + 2.2, .16, 2.55, .16, DARKWOOD); k.block(px, zf + 2.2, .2, .2, 0, 2.9); } S.box(x, 2.85, zf + 2.2, w + .1, .14, .16, DARKWOOD);
    roofOn(b, 'hip', x, 2.9, z + 1.15, w + .3, d + 2.5, { rc, ov: .7, rise: 2.3, turn: false }); return; }
  if (kind === 'thatch') { const c = o.c || '#c9a877'; S.box(x, 0, z + .7, w + 1, .32, d + 2.2, dk(c, .16)); k.floor(x, zf + .9, w + 1, 1.6, .32); body(.32, 2.1, c, S, { tc: dk(c, .25) }); roofOn(b, st.key === 'bengal' ? 'bangla' : 'thatch', x, 2.42, z, w, d, { rc: sn(THATCH), c, m: 'smooth', ov: .9 }); return; }
  if (kind === 'stilt') { const c = o.c || BAMBOO; for (const u of [-1, 0, 1]) for (const v of [-1, 1, 2.1]) S.post(x + u * (w / 2 - .3), 0, z + v * (d / 2 - .3), .11, 1.4, DARKWOOD, .11, 6);
    S.box(x, 1.4, z + 1, w + .3, .14, d + 2.2, TIMBER); body(1.54, 2.1, c, S, { tc: DARKWOOD }); k.block(x, z + 1, w + .3, d + 2.2, 0, 2.6); roofOn(b, o.tin ? 'tin' : 'thatch', x, 3.64, z + .6, w, d + 1.4, { rc: sn(o.tin ? '#8a4a3c' : THATCH), c, m: 'smooth', ov: .7, turn: false });
    for (const u of [-.3, .3]) S.rod([x + u + 1.7, 0, zf + 3.3], [x + u + 1.7, 1.56, zf + 2.1], .04, TIMBER, 4); for (let q = 1; q < 5; q++) S.box(x + 1.7, q * .31, zf + 3.3 - q * .24, .6, .04, .04, TIMBER);
    S.bar([x - w / 2, 2.4, zf + 2.05], [x + 1.2, 2.4, zf + 2.05], .05, .05, TIMBER); for (let q = 0; q < 4; q++) S.box(x - w / 2 + .05 + q * (w / 2 + 1.1) / 3, 1.54, zf + 2.05, .05, .9, .05, TIMBER); return; }
  if (kind === 'slate') { const c = o.c || st.stone, up = '#8a6a48', rc = sn('#5f6468'); W.box(x, 0, z, w, 2.3, d, c); S.box(x, 0, zf + .03, 1.1, 1.8, .08, DARKWOOD).box(x - w * .3, .9, zf + .03, .7, .6, .08, dark).box(x + w * .28, 0, zf + .45, 1.7, .9, .6, '#7b6248');
    S.box(x, 2.3, zf + .6, w + .5, .12, 1.3, DARKWOOD); body(2.42, 2.1, up, S, { dx: w * .28, win: [-w * .28, 0], tc: DARKWOOD }); for (let i = 0; i <= 4; i++) S.box(x - w / 2 - .15 + i * (w + .3) / 4, 2.42, zf + 1.18, .1, 2.05, .1, DARKWOOD); S.box(x, 3.3, zf + 1.18, w + .4, .08, .08, DARKWOOD);
    roofOn(b, 'gable', x, 4.52, z + .5, w + .4, d + 1.4, { rc, c: up, m: 'smooth', ov: .7, rise: 1.6, turn: false }); return; }
  if (kind === 'white') { const c = o.c || '#efe9dc', h = 4.7; W.box(x, 0, z, w, h, d, c); k.block(x, z, w, d, 0, h + 1.5); S.box(x, h, z, w + .3, .45, d + .3, '#6b3a2c').box(x, h + .45, z, w + .36, .1, d + .36, sn(c));
    for (const [u, y, ww, hh] of [[0, 0, 1.1, 1.75], [-w * .3, 1, .6, .5], [w * .3, 1, .6, .5], [-w * .28, 2.75, 1, 1.15], [w * .28, 2.75, 1, 1.15]]) { S.box(x + u, y, zf + .03, ww + .3, hh + (y ? .3 : .15), .08, '#2e2622').box(x + u, y + (y ? .15 : 0), zf + .07, ww, hh, .08, y ? '#6a8296' : DARKWOOD); if (y > 2) S.box(x + u, y + hh + .3, zf + .2, ww + .5, .1, .4, '#2e2622'); }
    S.box(x - w * .22, h + .55, z - d * .3, w * .45, .5, .9, sn('#bfae6e')).box(x + w * .3, h + .55, z + d * .1, .8, .4, d * .55, '#7b6248'); return; }
  const c = o.c || '#cdb48c'; body(0, 2.9, c, W, { tc: dk(c, .3), dc: '#4f6a74' }); roofOn(b, 'flat', x, 2.9, z, w, d, { rc: dk(c, .1), c, par: .5 });   // flat: a thatch shade on posts and a cot before the door
  for (const u of [-1, 1]) { S.post(x + u * (w / 2 - .4), 0, zf + 2.3, .07, 2.2, TIMBER, .07, 5); k.block(x + u * (w / 2 - .4), zf + 2.3, .2, .2, 0, 2.2); } S.slab([[x - w / 2, 2.6, zf], [x + w / 2, 2.6, zf], [x + w / 2, 2.2, zf + 2.6], [x - w / 2, 2.2, zf + 2.6]], .14, sn(THATCH), dk(THATCH, .25));
  S.box(x - w * .2, .42, zf + 1.3, 1.9, .07, .95, '#c9b68a'); for (const [u, v] of [[-.9, -.42], [.9, -.42], [-.9, .42], [.9, .42]]) S.box(x - w * .2 + u, 0, zf + 1.3 + v, .07, .42, .07, DARKWOOD); k.block(x - w * .2, zf + 1.3, 1.9, .95, 0, .6);
}
function village(k, p, g) {
  const st = g.style, set = g.set, b = batch(), sd = g.chance(.5) ? 1 : -1, S = g.size, B = b.S, W = b.W, G = b.G, R = 84, key = st.key, earth = earthOf(g), X = x => sd * x;
  const bare = set.flora === 'none' || set.biome === 'alpine', desert = set.biome === 'desert', hilly = bare || set.biome === 'hills' || set.biome === 'mountain', wetl = !desert && (set.wet || ['kerala', 'bengal', 'assam', 'kalinga'].includes(key));
  const kind = bare || key === 'tibetan' ? 'white' : key === 'himalaya' ? 'slate' : key === 'assam' ? 'stilt' : key === 'bengal' || key === 'kalinga' ? 'thatch' : key === 'maru' && desert ? 'round' : ['kerala', 'dravida', 'deccan', 'maru'].includes(key) ? 'tiled' : 'flat';
  const craft = g.named('crafts', 'craft', 'artists', 'artist', 'arts', 'shilparamam', 'shilpgram', 'haat');
  // A shore is drawn only where open water lies right beside a low site (it may be the sea, a lagoon or a backwater: the words say "the water"); a crafts village gets no boats.
  const coast = !bare && !craft && !!set.coast && set.seaKm <= .6 && set.alt <= 12, gcol = set.biome === 'coast' ? mix(set.ground, set.grass, .5) : set.ground, tree = bare ? null : set.flora === 'conifer' && p.lat >= 21 ? 'pine' : 'tree', rockc = g.white(set.rock, .4);
  // the cart track with its two ruts
  const tr = [[X(2), R - 2], [X(1), 60], [0, 40], [0, 22], [X(3), 10], [X(2), -4], [0, -14], [0, -24], ...(coast ? [[0, -33]] : [[X(-6), -44], [X(-14), -72]])]; g.path(tr, 3.2, earth);
  for (const o of [-.8, .8]) G.ribbon(tr.map(([x, z], i) => { const a = tr[Math.max(0, i - 1)], e = tr[Math.min(tr.length - 1, i + 1)], l = Math.hypot(e[0] - a[0], e[1] - a[1]); return [x + o * (e[1] - a[1]) / l, z - o * (e[0] - a[0]) / l]; }), .34, g.white(dk(earth, .13)), Y.path + .02);
  G.disc(X(1), Y.lawn + .012, 8, 15, 12, g.white(mix(earth, set.ground, .35)), 26);
  // the tree and its platform (above the tree line: the paved threshing floor)
  const TX = X(-6.5), TZ = 5;
  if (tree) { W.box(TX, 0, TZ, 5.2, .5, 5.2, st.stone); B.box(TX, .5, TZ, 5.4, .07, 5.4, lt(st.stone, .12)); k.floor(TX, TZ, 5.4, 5.4, .57); G.disc(TX, .585, TZ, 1.5, 1.5, earth, 12); k.scatter(tree, [[TX, .57, TZ, tree === 'pine' ? 1.7 : 1.9, g.rg(0, 6)]]); k.block(TX, TZ, 1.1, 1.1, 0, 8); }
  else { W.lathe(TX, 0, TZ, [[4.4, 0], [4.4, .22], [.01, .22]], rockc, 20); k.floor(TX, TZ, 6.2, 6.2, .22); B.post(TX, .22, TZ, .09, 2.4, DARKWOOD, .07, 6); k.block(TX, TZ, .4, .4, 0, 2.6); } g.keep(TX, TZ, 5.4);
  // the well (above the tree line: a trough fed by a pipe)
  const WX = X(8.5), WZ = 11.5;
  if (!bare) { W.lathe(WX, 0, WZ, [[1.5, 0], [1.5, .85], [1.12, .85], [1.12, .2]], st.stone, 16); B.disc(WX, .3, WZ, 1.12, 1.12, '#2a4650', 14); for (const e of [-1, 1]) { W.box(WX + e * 1.7, 0, WZ, .32, 2.5, .32, st.stone); k.block(WX + e * 1.7, WZ, .34, .34, 0, 2.6); }
    B.box(WX, 2.5, WZ, 4, .16, .2, DARKWOOD).rod([WX, 2.2, WZ - .12], [WX, 2.2, WZ + .12], .22, DARKWOOD, 10, .22, 1).rod([WX, 2.2, WZ], [WX, .4, WZ], .015, '#c9b98f', 3).lathe(WX + 1.3, .85, WZ + .25, [[.15, 0], [.19, .3]], '#8a8f92', 8); k.block(WX, WZ, 3, 3, 0, 1.2); g.disc(WX, WZ, 3.6, lt(st.stone, .1)); }
  else { W.box(WX, 0, WZ, 2.4, .6, .9, rockc).box(WX - sd * 1.9, 0, WZ, .4, 1.05, .4, rockc); B.box(WX, .5, WZ, 2.1, .11, .6, '#3f6470').rod([WX - sd * 1.9, 1, WZ], [WX - sd * 1.1, .75, WZ], .04, '#5a5f62', 5); k.block(WX - sd * .3, WZ, 3.2, 1, 0, 1.1); } g.keep(WX, WZ, 4.2);
  // the pond
  const PX = X(30), PZ = 40, pr = 8 + Math.round(S * 2); if (!bare) { g.lake(PX, PZ, pr, { shore: 1.6, reeds: desert ? 0 : 12, lilies: wetl ? 8 : 0 }); W.box(PX - sd * (pr + .5), 0, PZ + 3, 2.2, .14, 3.4, st.stone); }
  // fields with bunds (on slopes: terraces held by dry stone walls)
  const plots = [[-14.5, 62, 19, 18], [-34.5, 62, 19, 18], [-14.5, 42.5, 19, 17], [-34.5, 42.5, 19, 17], [14.5, 62, 19, 18], [34.5, 62, 19, 18], ...(coast ? [] : [[-30, -42, 32, 18], [14.5, -42, 29, 18], [-32, -61, 28, 14], [10, -61, 34, 14]])].map(([x, z, w, d]) => [X(x), z, w, d]);
  const inPlot = (x, z, m = 1.5) => plots.some(([px, pz, w, d]) => Math.abs(x - px) < w / 2 + m && Math.abs(z - pz) < d / 2 + m), crops = bare ? ['barley', 'barley', 'fallow'] : desert ? ['millet', 'stubble', 'fallow'] : wetl ? ['paddy', 'paddy', 'paddy', 'fallow'] : hilly ? ['wheat', 'millet', 'mustard', 'paddy'] : ['wheat', 'mustard', 'millet', 'fallow'];
  for (const [x, z, w, d] of plots) { const [c0, c1, h] = CROPS[g.pick(crops)], along = g.chance(.5); G.face([x - w / 2, Y.lawn, z - d / 2], [x + w / 2, Y.lawn, z - d / 2], [x + w / 2, Y.lawn, z + d / 2], [x - w / 2, Y.lawn, z + d / 2], [0, 1, 0], g.white(c0 || mix(earth, '#8a6f4d', .4)));
    const n = Math.floor((along ? w : d) / 1.3); if (!g.snow) for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * 1.3, hh = h || .08, cc = h ? c1 : dk(earth, .2); along ? G.box(x + u, 0, z, .5, hh, d - 1, cc) : G.box(x, 0, z + u, w - 1, hh, .5, cc); }
    const M = hilly ? W : G, wc = hilly ? rockc : g.white(dk(earth, .08)), bh = hilly ? .5 : .2; M.box(x, 0, z + d / 2 + .3, w + 1.2, bh, .5, wc).box(x, 0, z - d / 2 - .3, w + 1.2, bh, .5, wc).box(x - w / 2 - .3, 0, z, .5, bh, d + .1, wc).box(x + w / 2 + .3, 0, z, .5, bh, d + .1, wc); }
  // the houses (in a crafts village two of them are open sheds where things are made and sold)
  const shed = (k2, g2, x, z) => { shelter(k2, g2, b, x, z, 6.4, 4.4, 2.5, { roof: 'thatch', rc: g.snow ? g.white(THATCH, .8) : THATCH }); B.box(x, .12, z - .6, 4.6, .7, 1.2, '#8a6f4d');
    for (let i = 0; i < 6; i++) { const u = -1.9 + i * .76; i % 3 === 0 ? B.lathe(x + u, .82, z - .6, [[.14, 0], [.26, .18], [.2, .42], [.12, .5], [.16, .56]], '#b5653a', 8) : i % 3 === 1 ? B.box(x + u, .82, z - .6, .5, .22, .7, g.pick(BRIGHT)) : B.lathe(x + u, .82, z - .6, [[.28, 0], [.34, .2], [.3, .22]], '#c9aa5c', 8); } k2.block(x, z - .6, 4.6, 1.2, 0, 1.4); g2.keep(x, z, 5); };
  const slots = [[-16, 22, 1], [-19.5, 4, 1], [20, 2, 3], [-8, -16.5, 0], [9, -17.5, 0], [17, 24, 3], [-30, -10, 0], [31, -12, 3], [-24, -26, 0], [22, -28, 0]], nh = Math.min(slots.length, (kind === 'tiled' ? 6 : 7) + Math.round(S * 3)), cols = townLook(g).cols;
  slots.slice(0, nh).forEach(([x, z, q], i) => { const w = g.rg(6.4, 8), d = g.rg(4.6, 5.4), c = kind === 'tiled' ? g.pick(cols) : kind === 'flat' ? g.pick(['#cdb48c', '#d9c4a0', '#c2a67c', '#e0d2b4']) : undefined;
    turned(k, g, b, X(x), z, sd > 0 ? q : (4 - q) % 4, (k2, g2) => craft && (i === 1 || i === 2) ? shed(k2, g2, X(x), z) : home(k2, g2, b, X(x), z, kind, { w, d, c, tin: set.alt > 600 })); });
  if (kind === 'tiled') { const L = []; for (let i = 0; i < 9 + Math.round(S * 6); i++) { const a = g.rg(-.12, 1.12) * PI, rr = g.rg(41, 60), x = Math.cos(a) * rr, z = -Math.sin(a) * rr * (coast ? .5 : 1) + 2, t = g.chance(.5), sc = g.rg(.9, 1.08);
      if (inPlot(x, z, 5) || (z < -22 && Math.abs(x + sd * 6) < 9) || L.some(q => Math.hypot(q[0] - x, q[2] - z) < 10) || slots.some(q => Math.hypot(X(q[0]) - x, q[1] - z) < 11) || Math.hypot(x - PX, z - PZ) < pr + 7) continue; L.push([x, 0, z, sc, t ? PI / 2 : 0]); k.block(x, z, t ? 5.6 : 6.9, t ? 6.9 : 5.6, 0, 6); g.keep(x, z, 5.6); } k.scatter('house', L); }
  // a haystack, a cart with its pole on the ground
  const hay = (x, z, s = 1) => { B.lathe(x, 0, z, [[1.5 * s, 0], [1.75 * s, .9 * s], [1.2 * s, 1.9 * s], [.12, 2.8 * s]], g.snow ? g.white('#c9aa5c', .6) : '#c9aa5c', 10); B.post(x, 2.7 * s, z, .03, .5, DARKWOOD, .03, 4); k.block(x, z, 2.6 * s, 2.6 * s, 0, 2.6); g.keep(x, z, 3); };
  if (!bare) { hay(X(-25.5), 29.5); if (S > .3) hay(X(26.5), -4.5, .85); }
  { const x = X(5.6), z = 31; for (const e of [-1, 1]) B.rod([x + e * .85, .75, z], [x + e * .95, .75, z], .75, DARKWOOD, 12, .75, 1).rod([x + e * .8, .75, z], [x + e * 1.02, .75, z], .12, '#3a2f28', 6, .12, 1);
    B.box(x, .95, z, 1.5, .1, 2.6, TIMBER).box(x - .72, 1.05, z, .06, .35, 2.6, TIMBER).box(x + .72, 1.05, z, .06, .35, 2.6, TIMBER).rod([x, .95, z + 1.3], [x, .12, z + 3.6], .05, TIMBER, 5).box(x, .12, z + 3.6, 1.3, .07, .07, TIMBER); k.block(x, z + .6, 2.1, 4.6, 0, 1.3); g.keep(x, z + 1, 3.4); }
  // by the water: a band of sand, boats drawn up on it and a net hung out to dry
  if (coast) { g.sea(-44); G.ribbon([[-70, -37.5], [70, -37.5]], 14, set.shore, Y.lawn + .008); const L = [[X(-6), .22, -36.5, 1.5, .3], [X(4.5), .22, -37.5, 1.4, -.25], [X(-15), .22, -38, 1.5, .5]]; k.scatter('boat', L); for (const q of L) { k.block(q[0], q[2], 4.6, 2.4, 0, .9); g.keep(q[0], q[2], 3.4); }
    const nx = Math.min(X(9), X(15.4)), nz = -35; for (const u of [0, 3.2, 6.4]) { B.post(nx + u, 0, nz, .05, 2, TIMBER, .05, 5); k.block(nx + u, nz, .2, .2, 0, 2); } B.bar([nx, 1.95, nz], [nx + 6.4, 1.95, nz], .05, .05, TIMBER); b.D.quad([nx, 1.9, nz], [nx + 6.4, 1.9, nz], [nx + 6.4, .5, nz + .5], [nx, .5, nz + .5], '#7d8a86'); }
  const palm = set.trees.includes('palm') ? 'palm' : tree; if (palm) for (const [x, z] of [[-25, 13], [26, 12], [-14, -23], [15.5, -24.5], [-36, -1], [37, 1], [-11, 30], [12, 33]]) g.plant(palm, X(x), z, g.rg(.9, 1.25));
  g.trees(bare ? 0 : 34, 20, R + 22, { ok: (x, z) => !inPlot(x, z, 2.5) && (!coast || z > -30) }).scatter('bush', bare ? 0 : 16, 16, R, { ok: (x, z) => !inPlot(x, z, 1) && (!coast || z > -30) }).birds(5, { z: 0, y: 24 }); if (bare) g.rocks(12, 24, R - 4, {}); b.flush(k);
  const s4 = coast ? g.at(X(.5), -24.5, 0, -45, 1) : bare ? g.at(X(-24.5), 52.2, 0, 5, 3) : g.at(PX - sd * (pr + 3.4), PZ + 4, PX + sd * 3, PZ - 5, .3);
  return { R, ground: gcol, label: craft ? 'crafts village' : undefined, people: Math.round(8 + S * 6),
    ...g.stops([g.at(X(.8), 37, TX, TZ, 3), g.at(X(4), 17.8, TX, TZ, tree ? 3.6 : 1.2), craft ? g.at(X(9.5), 6, X(20), 2, 1.3) : g.at(WX + sd * 1.5, WZ + 6.5, WX, WZ, 1.2), s4], g.at(X(1.4), 68, 0, 14, 3)),
    see: g.tell(['The cart track', tree ? ['The village tree', (tree === 'pine' ? 'Many hill villages keep one large old tree, often a deodar, an oak or a walnut, with a stone platform round its trunk' : 'Many villages keep one large old tree, often a banyan, a peepal or a neem, with a masonry platform round its trunk') + ': usually the place where people sit, talk and settle the affairs of the village. ' + HOMEWORDS[kind]]
      : ['The threshing floor', 'Where flat ground is scarce, a village usually keeps one paved circle where the harvest is threshed and winnowed; it often serves as the meeting place too. ' + HOMEWORDS[kind]],
      craft ? ['The craft sheds', 'A crafts village is usually laid out like a real one: under thatched sheds potters, weavers, metal workers and painters show and sell their work, often making it while visitors watch.']
      : bare ? ['The water point', 'High villages usually take their water from a spring or from a channel led off a stream of snow melt; a trough by the path often holds water for the households and for their animals.']
      : ['The well', 'Before piped water and hand pumps, an open well was usually the main source of drinking water, and drawing it was a daily task. Many villages still keep their old well.'],
      coast ? ['The water\'s edge', 'In a village by open water, boats are usually drawn up on the bank when they are not in use, and nets are often hung out to dry in the open air. ' + VIEW]
      : bare ? ['The fields', 'At this height there is usually one short growing season: barley, peas and fodder are grown in small walled plots watered by channels. ' + VIEW]
      : ['The pond', 'A village pond usually stores the monsoon rain: it serves for washing, for cattle and for watering the fields, and is often stocked with fish. ' + (hilly ? 'On slopes the fields around are usually cut as terraces held by dry stone walls. ' : '') + VIEW]]) };
}

// ---- market: a street of small shops under awnings that opens into a chowk; stalls of fruit, cloth and brassware, handcarts, a tea stall, a line of lamp posts, many people ----
function stallOf(k, g, b, x, z, e, what) {   // an open stall whose front faces e (1: towards +x, -1: towards -x)
  const S = b.S, c = g.pick(AWN);
  for (const dz of [-1.3, 1.3]) for (const dx of [-.9, .9]) S.post(x + dx, 0, z + dz, .04, dx * e > 0 ? 2.05 : 2.4, TIMBER, .04, 5); S.slab([[x - e * 1.1, 2.45, z - 1.5], [x - e * 1.1, 2.45, z + 1.5], [x + e * 1.3, 2, z + 1.5], [x + e * 1.3, 2, z - 1.5]], .05, c, dk(c, .2)); S.box(x, 0, z, 1.7, .8, 2.6, '#8a6f4d');
  if (what === 'fruit') for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) S.lathe(x - .55 + j * .55, .8, z - .95 + i * .64, [[.26, 0], [.2, .14], [.03, .22]], ['#e08a1e', '#c8442f', '#e3c23a', '#7fa83c'][i], 7);
  else if (what === 'cloth') { for (let i = 0; i < 5; i++) S.box(x - e * .2, .8 + (i % 2) * .16, z - 1 + i * .5, 1.2, .16, .42, g.pick(BRIGHT)); for (let i = 0; i < 4; i++) S.box(x - e * .95, 1, z - .95 + i * .63, .04, 1.3, .5, g.pick(BRIGHT)); }
  else for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) S.lathe(x - .35 + j * .7, .8, z - .95 + i * .64, [[.16, 0], [.26, .12], [.2, .3], [.12, .34], [.17, .42]], j ? '#c9a03a' : '#d8b24a', 8);
  k.block(x, z, 2, 2.9, 0, 2.2); g.keep(x, z, 2.6);
}
function market(k, p, g) {
  const st = g.style, set = g.set, b = batch(), sd = g.chance(.5) ? 1 : -1, S = g.size, B = b.S, W = b.W, R = 70, look = townLook(g), key = st.key, X = x => sd * x, bare = set.flora === 'none' || set.biome === 'alpine';
  const old = key === 'himalaya' || key === 'tibetan' || key === 'maru' || set.biome === 'mountain', road = g.white(old ? dk(st.pave, .1) : '#6f6d68', .45), walk = g.white(lt(st.pave, .04), .6), zc = -7, cw = 10, plaza = g.named('chowk', 'circle', 'square', 'chauraha', 'crossing'), ir = plaza ? 5 : 3;
  // a bazaar only where the sight's own name says so; any other town, road or quarter sorted here gets a quiet main street with most shutters down
  const quiet = !g.named('bazaar', 'bazar', 'bazaars', 'market', 'markets', 'chowk', 'mandi', 'mandai', 'haat', 'angadi', 'valiyangadi', 'keithel', 'santhe', 'mall', 'katra') || g.named('monument', 'monuments', 'memorial');
  g.patch(0, 6, 9, 124, road, 'pave', Y.pave); g.patch(0, zc, 120, cw, road, 'pave', Y.pave);
  // shops on both sides: each a house with its front to the street
  const tin = look.roof === 'tin', house = (x, z, q, w, d, one) => { const f0 = 1 + (g.chance(.4 + S * .4) ? 1 : 0) + (g.chance(S * .45) ? 1 : 0), fl = one ? 1 : f0, c = g.pick(look.cols), rc = tin ? g.pick(['#8a4a3c', '#5f7a6a', '#7d8488', '#9a3f33']) : look.rc, bal = g.chance(.4); turned(k, g, b, x, z, q, (k2, g2) => townHouse(k2, g2, b, x, z, w, d, fl, { c, roof: look.roof, rc, bal, open: quiet ? g.chance(.22) : undefined })); g.keep(x, z, Math.max(w, d) * .5 + 2); };
  const rowOf = (s, z0, z1) => { let z = z0; while (z - z1 > 5.4) { const w = Math.min(g.rg(5.6, 9), z - z1), d = g.rg(7, 9); house(s * (7 + d / 2), z - w / 2, s < 0 ? 1 : 3, w - .25, d); b.P.box(s * 5.75, 0, z - w / 2, 2.5, .12, w, walk); z -= w; } };
  for (const s of [-1, 1]) { house(s * 10.5, 55.8, 0, 6.4, 3.4, 1); b.P.box(s * 5.75, 0, 56, 2.5, .12, 4, walk); for (const e of [-1, 1]) b.P.box(s * 33, 0, zc + e * (cw / 2 + .75), 52, .12, 1.5, walk); rowOf(s, 54, zc + cw / 2 + 1.5); rowOf(s, zc - cw / 2 - 1.5, -48); for (const x0 of [21.5, 31]) { house(s * x0, zc - cw / 2 - 5.5, 0, 8.6, 8); house(s * x0, zc + cw / 2 + 5.5, 2, 8.6, 8); } }
  // the houses behind the street: plain blocks under the roofs of the region
  for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, x = s * g.rg(21, 46), z = g.rg(-46, 50), w = g.rg(6, 9), d = g.rg(6, 9), h = g.rg(3, 6.4), c = g.pick(look.cols); if (Math.abs(z - zc) < cw / 2 + 12 || Math.hypot(x, z) > R - 8 || k.solids.some(q => Math.abs(q[0] - x) < 11 && Math.abs(q[1] - z) < 11 && q[3] > 4)) continue;
    B.box(x, 0, z, w, h, d, c); for (const e of [-1, 1]) for (let f = 0; f * 3 + 2.6 < h; f++) B.box(x + e * w * .22, f * 3 + 1.1, z + d / 2 + .02, .8, 1.1, .06, GLASS).box(x - s * (w / 2 + .02), f * 3 + 1.1, z + e * d * .22, .06, 1.1, .8, GLASS); roofOn(b, look.roof, x, h, z, w, d, { c, rc: tin ? '#7d8488' : look.rc, m: 'smooth' }); k.block(x, z, w, d, 0, h + 2); g.keep(x, z, Math.max(w, d) * .5 + 1.5); }
  // the island in the chowk: a fountain, a tree or a cluster of lamps
  const tree = bare ? null : set.trees.find(t => t !== 'bush') || null, isle = g.pick(!tree ? ['lamp', 'fountain'] : plaza ? ['fountain', 'fountain', 'tree'] : ['tree', 'lamp', 'fountain']);
  W.lathe(0, 0, zc, [[ir, 0], [ir, .45], [ir - .35, .45], [ir - .35, .3]], st.stone, 20);
  if (isle === 'fountain') { B.disc(0, .3, zc, ir - .35, ir - .35, '#3f7f96', 18); W.lathe(0, .3, zc, [[.9, 0], [.5, .5], [.3, 1.3], [1.1, 1.45], [1.1, 1.55], [.2, 1.6]], lt(st.stone, .1), 12); B.rod([0, 1.9, zc], [0, 3, zc], .05, '#dff1f6', 5); for (let i = 0; i < 6; i++) B.rod([Math.cos(i * 1.05) * .2, 2.9, zc + Math.sin(i * 1.05) * .2], [Math.cos(i * 1.05) * 1, 1.9, zc + Math.sin(i * 1.05) * 1], .02, '#dff1f6', 3); }
  else if (isle === 'tree') { b.G.disc(0, .32, zc, ir - .35, ir - .35, earthOf(g), 16); k.scatter(tree, [[0, .32, zc, 1.35, g.rg(0, 6)]]); }
  else { b.G.disc(0, .32, zc, ir - .35, ir - .35, g.white(set.grass), 16); B.post(0, .3, zc, .12, 5, IRON, .08, 8); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .6; B.rod([0, 5, zc], [Math.cos(a) * 1.1, 5.3, zc + Math.sin(a) * 1.1], .04, IRON, 4); b.L.box(Math.cos(a) * 1.1, 4.95, zc + Math.sin(a) * 1.1, .34, .34, .34, '#ffe9b0'); } }
  roundBlock(k, 0, zc, ir, 1.5); g.keep(0, zc, ir + 1);
  // stalls, handcarts, a tea stall with its bench, parked cars, the lamp posts
  stallOf(k, g, b, X(-5.7), 27, sd, 'fruit'); if (!quiet) { stallOf(k, g, b, X(5.7), 38, -sd, 'cloth'); stallOf(k, g, b, X(-5.7), 17.5, sd, 'brass'); handcart(k, b, X(3.3), 44, .25); handcart(k, b, X(15), zc + 3.3, 1.6, ['#7fa83c', '#e9e2d0', '#d98a2b']); }
  handcart(k, b, X(-3.4), 6.5, 2.8, ['#e3c23a', '#7fa83c', '#c8442f']);
  { const x = X(10.4), z = zc - cw / 2 - .25, c = g.pick(AWN); B.box(x, 0, z, 2.6, .9, .8, '#7a6248').box(x, 0, z - .75, 2.6, 2.1, .12, dk(st.plaster, .2)).box(x, 1.5, z - .6, 2.4, .05, .3, TIMBER); for (const e of [-1.2, 1.2]) B.post(x + e, 0, z + 1.3, .04, 2.1, TIMBER, .04, 5);
    B.slab([[x - 1.5, 2.5, z - .8], [x + 1.5, 2.5, z - .8], [x + 1.5, 2.1, z + 1.5], [x - 1.5, 2.1, z + 1.5]], .05, c, dk(c, .2)).lathe(x - .7, .9, z, [[.3, 0], [.32, .12], [.1, .14]], '#2e2c2a', 10).lathe(x - .7, 1.04, z, [[.2, 0], [.24, .2], [.12, .3]], '#b9bcc0', 8).lathe(x + .1, .9, z + .1, [[.13, 0], [.16, .22], [.07, .32]], '#b9bcc0', 8);
    for (let i = 0; i < 5; i++) B.box(x + .55 + i * .14, .9, z + .15, .07, .11, .07, '#e9e4d2'); for (let i = 0; i < 4; i++) B.lathe(x - .8 + i * .5, 1.55, z - .6, [[.1, 0], [.12, .22], [.09, .26]], g.pick(['#c9a03a', '#d9d2bd', '#a8573a']), 6);
    k.block(x, z - .3, 2.8, 1.6, 0, 2.2); g.bench(x + sd * 3.6, z + .5, 0); g.keep(x, z, 3.2); }
  car(k, b, X(-14.5), zc + 2.6, PI / 2, g.pick(CARS)); car(k, b, X(-22), zc - 2.6, -PI / 2, g.pick(CARS));
  lamps(g, [[X(-4.9), 46], [X(4.9), 33], [X(-4.9), 22.5], [X(4.9), 9], [X(-5.6), zc - cw / 2 - .7], [X(5.6), -24], [X(-4.9), -36]], 2);
  if (tree) g.trees(22, 24, R + 18, {}).scatter('bush', 8, 26, R, {}); g.birds(5, { z: 0, y: 26 }); b.flush(k);
  return { R, ground: set.ground, people: quiet ? Math.round(10 + S * 6) : Math.round(30 + S * 10), label: quiet ? 'town street' : undefined,
    ...g.stops([g.at(X(.8), 47, 0, 0, 3.2), g.at(X(2.6), 34, X(-5.7), 26, 1.3), g.at(X(1.8), zc + 14.8, 0, zc, 2.2), g.at(X(6.2), zc + .8, X(10.4), zc - cw / 2 - .4, 1.3)], g.at(X(1.2), 64, 0, 10, 3.4)),
    see: g.tell(quiet ? ['The street', ['The shop fronts', 'The main street of a small Indian town is usually a row of small shops on the ground floor, often with the owners\' homes above. Rolling steel shutters close the fronts out of hours, and a fruit seller\'s stall or a handcart usually stands somewhere at the roadside.'],
      ['The crossing', 'Where two streets cross, a small town often keeps a tree, a fountain or a cluster of lamps on an island in the road; buses and shared jeeps usually stop near such a crossing. The model shows an ordinary street of this kind, not this place itself.'],
      ['The tea stall', 'The tea stall is usually the meeting place of a street: tea is boiled with milk and sugar in an open pan and served in small glasses or clay cups. Every sign board in this model is blank. ' + VIEW]]
      : ['The street', ['The stalls', 'A market street usually mixes permanent shops with stalls and handcarts at the roadside. Fruit and vegetables, cloth sold by the length and vessels of brass and steel, often sold by weight, are common sights.'],
      ['The chowk', 'A chowk is a crossing or small square where market streets meet. It is often the busiest spot of an old town, and its name often becomes the name of the whole quarter.'],
      ['The tea stall', 'The tea stall is usually the meeting place of a market: tea is boiled with milk and sugar in an open pan and served in small glasses or clay cups. Every sign board in this model is blank. ' + VIEW]]) };
}

// ---- golf: a clubhouse with a verandah, the first tee, a fairway between trees with a pond beside it, bunkers and a green with a flag ----
function golf(k, p, g) {
  const st = g.style, set = g.set, b = batch(), sd = g.chance(.5) ? 1 : -1, S = g.size, B = b.S, G = b.G, R = 104, X = x => sd * x, wh = c => g.white(c, .9), look = townLook(g);
  const fair = wh(mix(set.grass, '#86c463', .5)), fair2 = wh(mix(set.grass, '#74b455', .5)), green = wh('#84d267'), sand = wh('#ead9a6');
  // the hole differs from course to course: how far the fairway swings, whether it turns as a dog-leg, on which side the pond lies
  const bend = g.rg(-1, 1), dog = g.chance(.45) ? g.rg(.5, 1) : 0, ps = g.chance(.5) ? 1 : -1, pt = g.rg(.15, .85), pr = g.rg(7, 9.5), pines = set.trees.includes('pine') && set.alt > 900;
  const line = [[X(9), 40], [X(7 + 2 * bend), 18], [X(1 + 7 * bend), -8], [X(-7 + 12 * bend - 5 * dog), -32 + 2 * dog], [X(-11 + 15 * bend - 20 * dog), -52 + 8 * dog]], gx = X(-13 + 16 * bend - 31 * dog), gz = -64 + 12 * dog, hx = gx + sd * 2.5, hz = gz - 1.5;
  const nrm = i => { const a = line[Math.max(0, i - 1)], e = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(e[0] - a[0], e[1] - a[1]); return [(e[1] - a[1]) / l, -(e[0] - a[0]) / l]; }, off = o => line.map(([x, z], i) => { const n = nrm(i); return [x + n[0] * o, z + n[1] * o]; });
  const beside = (i, t, o) => { const a = line[i], e = line[i + 1], l = Math.hypot(e[0] - a[0], e[1] - a[1]); return [a[0] + (e[0] - a[0]) * t + (e[1] - a[1]) / l * o, a[1] + (e[1] - a[1]) * t - (e[0] - a[0]) / l * o]; };
  const [lx, lz] = beside(1, pt, ps * (23.5 + pr * .3)), [bx, bz] = beside(2, g.rg(.1, .6), -ps * 18.5), [sx3, sz3] = beside(1, pt, ps * 9);
  const dLine = (x, z) => { let m = 1e9; for (let i = 0; i < line.length - 1; i++) { const [ax, az] = line[i], [ex, ez] = line[i + 1], t = clamp(((x - ax) * (ex - ax) + (z - az) * (ez - az)) / ((ex - ax) ** 2 + (ez - az) ** 2), 0, 1); m = Math.min(m, Math.hypot(x - ax - t * (ex - ax), z - az - t * (ez - az))); } return m; };
  G.disc(X(9), Y.lawn + .01, 40, 14, 6, fair, 20).disc(line[4][0], Y.lawn + .01, line[4][1], 14, 7, fair, 20); for (let i = -2; i <= 2; i++) G.ribbon(off(i * 5.6), 5.7, i % 2 ? fair2 : fair, Y.lawn + .012 + (i % 2 ? .002 : 0));
  // the green: a fringe, the putting surface, the hole and its flag; bunkers round it and one beside the fairway
  G.disc(gx, Y.lawn + .02, gz, 13, 11, fair2, 28).disc(gx, Y.lawn + .03, gz, 10.8, 8.8, green, 28); B.disc(hx, Y.lawn + .04, hz, .1, .1, '#1c1c1c', 8).post(hx, 0, hz, .02, 2.3, '#f2f2ee', .02, 5); b.D.tri([hx, 2.28, hz], [hx, 1.86, hz], [hx + .75, 2.07, hz + .1], '#d9483b'); k.block(hx, hz, .2, .2, 0, 2.3);
  for (const [x, z, rx, rz, a] of [[gx + sd * 14.5, gz + 5, 5, 3.1, .4], [gx - sd * 14, gz + 1, 4.2, 3, -.5], [gx + sd * 4, gz - 13.5, 5.2, 2.6, .1], [bx, bz, 4.6, 3, g.rg(0, 3)]]) { G.disc(x, Y.lawn + .02, z, rx + .5, rz + .5, wh(dk(set.grass, .12)), 16, a).disc(x, Y.lawn + .035, z, rx, rz, sand, 16, a); g.keep(x, z, rx + 1); }
  B.rod([gx + sd * 13, .06, gz + 6.5], [gx + sd * 14.6, .06, gz + 5.6], .02, TIMBER, 4).box(gx + sd * 14.7, .03, gz + 5.5, .1, .06, .5, IRON, .5);
  g.lake(lx, lz, pr, { shore: 1.4, reeds: 8, lilies: set.alt < 1200 && !set.dry ? 6 : 0 });
  // low mounds in the rough
  const mounds = []; for (let i = 0; i < 4; i++) { const [x, z] = beside(1 + (i >> 1), g.rg(.1, .9), (i % 2 ? 1 : -1) * g.rg(19, 24)), r = g.rg(3.4, 5), h = g.rg(.6, 1); if (Math.hypot(x - lx, z - lz) < pr + r + 3 || Math.hypot(x - bx, z - bz) < r + 6 || Math.hypot(x - gx, z - gz) < r + 16) continue;
    G.lathe(x, Y.lawn, z, [[r, 0], [r * .72, h * .62], [r * .36, h * .94], [.01, h]], wh(mix(set.grass, '#7fae56', .3)), 14); k.block(x, z, r * 1.2, r * 1.2, 0, h); g.keep(x, z, r + .6); mounds.push([x, z, r]); }
  // the first tee: a level box of mown turf with its two markers, a bench and a blank board
  const tx = X(9), tz = 48; G.box(tx, 0, tz, 7, .25, 9, fair2); k.floor(tx, tz, 7, 9, .25); for (const e of [-2.4, 2.4]) B.lathe(tx + e, .25, tz - 3.4, [[.11, 0], [.13, .1], [.02, .2]], '#d9483b', 8); g.bench(tx + sd * .5, tz + 6.4, PI); bigBoard(k, b, tx + sd * 5.6, tz + 2.5, -sd * .5, 1.6);
  // the clubhouse, its verandah towards the course, tables under sunshades on the terrace, cars behind
  const cx = X(-28), cz = 50, rk = look.roof === 'flat' ? 'hip' : look.roof, rc = g.snow ? g.white(look.rc, .8) : look.rc;
  const wing = g.chance(.5), cc = g.pick(look.cols);   // half the clubhouses have a wing at the back
  turned(k, g, b, cx, cz, sd > 0 ? 1 : 3, (k2, g2) => { cabin(k2, g2, b, cx, cz, 18, 9, 3.6, { c: cc, m: 'smooth', roof: rk, rc, door: 'S', rise: rk === 'tin' ? 1.9 : 2.6 }); verandah(k2, g2, b, cx, cz, 18, 9, 3.6, 2.8, rc);
    if (wing) cabin(k2, g2, b, cx - 5.2, cz - 7.6, 7.6, 6.4, 3.6, { c: cc, m: 'smooth', roof: rk, rc, blind: 'S', rise: rk === 'tin' ? 1.5 : 2.1 }); b.P.box(cx, 0, cz + 10.4, 19, .08, 6.4, g.white(st.pave, .6));
    for (const u of [-6, 0, 6]) { const zz = cz + 10.6; umbrella(b, cx + u, zz, g.pick(AWN), 2.5); B.lathe(cx + u, 0, zz, [[.08, 0], [.08, .72], [.6, .72], [.6, .78], [.01, .78]], '#e9e4d8', 10); for (let i = 0; i < 3; i++) B.box(cx + u + Math.cos(i * 2.1 + 1) * 1, 0, zz + Math.sin(i * 2.1 + 1) * 1, .42, .46, .42, '#8a6a48'); k2.block(cx + u, zz, 1.3, 1.3, 0, 1); }
    g2.keep(cx, cz + 4, 14); });
  car(k, b, X(-41), 63, .1, g.pick(CARS)); car(k, b, X(-44.4), 63, -.06, g.pick(CARS)); b.P.box(X(-42.5), 0, 63, 10, .05, 6.4, g.white('#77756f', .5));
  g.path([[X(-2), R - 4], [X(-4), 68], [X(-10), 58], [X(-14), 52.5]], 2.6); g.path([[X(-4), 68], [X(3), 60], [X(8), 54.2]], 2.2);
  // a practice green by the path and a cart
  { const x = X(13), z = 72; G.disc(x, Y.lawn + .02, z, 6.6, 5, fair2, 20).disc(x, Y.lawn + .03, z, 5.6, 4, green, 20); for (const [u, v] of [[-2.5, .8], [.4, -1.4], [2.8, 1.2]]) { B.disc(x + u, Y.lawn + .04, z + v, .09, .09, '#1c1c1c', 8).post(x + u, 0, z + v, .015, .9, '#f2f2ee', .015, 4); b.D.tri([x + u, .9, z + v], [x + u, .68, z + v], [x + u + .3, .79, z + v], '#e3c23a'); } g.keep(x, z, 7); }
  { const x = X(1.2), z = 63.5, a = sd * .8; B.box(x, .32, z, 1.2, .45, 2.3, '#f1efe6', a).box(x, .77, z, 1.1, .3, .7, '#3a3d40', a).box(x, 1.9, z, 1.3, .07, 2, '#f1efe6', a); for (const [u, v] of [[-.55, -.9], [.55, -.9], [-.55, .9], [.55, .9]]) { const px = x + u * Math.cos(a) + v * Math.sin(a), pz = z - u * Math.sin(a) + v * Math.cos(a); B.post(px, .7, pz, .025, 1.2, '#3a3d40', .025, 4).rod([px - Math.cos(a) * .08, .22, pz + Math.sin(a) * .08], [px + Math.cos(a) * .08, .22, pz - Math.sin(a) * .08], .22, '#26282a', 8, .22, 1); } k.block(x, z, 2.2, 2.2, 0, 1.9); g.keep(x, z, 3); }
  const tk = pines ? ['pine'] : set.trees.filter(t => t !== 'bush'), free = (x, z) => Math.hypot(x - lx, z - lz) > pr + 3 && Math.hypot(x - bx, z - bz) > 7 && Math.hypot(x - gx, z - gz) > 18 && !mounds.some(m => Math.hypot(x - m[0], z - m[1]) < m[2] + 1.5);   // on hill courses conifers line the fairway
  if (tk.length) for (let i = 0; i < line.length - 1; i++) for (let t = pines ? .1 : .15; t < 1; t += pines ? .2 : .3) for (const e of [-1, 1]) { const [x, z] = beside(i, t, e * (pines ? 18.5 + g.rg(0, 2) : 19 + g.rg(0, 5))); if (free(x, z) && (i > 0 || t > .3 || e * sd < 0)) g.plant(g.pick(tk), x, z, g.rg(1, 1.35)); }
  g.trees(120, 14, R + 18, { ok: (x, z) => dLine(x, z) > 19 && Math.hypot(x - gx, z - gz) > 19 && !(z > 36 && Math.abs(x - X(-8)) < 34 && z < 82) }).scatter('bush', 20, 20, R, { ok: (x, z) => dLine(x, z) > 17 && Math.hypot(x - gx, z - gz) > 17 && z < 36 }).birds(5, { z: 0, y: 26 }); b.flush(k);
  return { R, ground: wh(dk(set.grass, .06)), people: Math.round(6 + S * 6),
    ...g.stops([g.at(X(-8.5), 57.5, cx, cz, 2.6), g.at(tx, tz + 1.5, line[2][0], line[2][1], 1.3), g.at(sx3, sz3, lx, lz, .2), g.at(gx + sd * 5, gz + 14, hx, hz, .9)], g.at(X(-3), 82, X(-12), 46, 2.6)),
    see: g.tell(['The clubhouse', ['The first tee', 'A round of golf is usually played over eighteen holes. Each begins on a level tee, from which the ball is driven down a mown fairway between rough grass and trees.'],
      ['The pond', 'Ponds, trees and sand bunkers are placed as hazards: they are meant to punish a wayward shot and make the player think about the line to take.'],
      ['The green', 'The hole is cut in the green, a patch of very closely mown turf. A flag on a thin stick marks it from afar and is usually taken out while players putt. ' + VIEW]]) };
}

export const ARCH = { wild: forest, 'wild:forest': forest, 'wild:grass': grass, 'wild:wetland': wetland, 'wild:marine': marine, hall, stadium, zoo, funpark, village, market, golf };

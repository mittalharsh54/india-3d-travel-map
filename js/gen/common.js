// Shared parts for the generated walk-throughs of local sights. The contract for builders is written up in js/gen/README.md.
// Scene axes: x to the right, y up, and the visitor starts on the +z side looking towards -z. The site is a level disc of
// radius R at y = 0 with the real land beginning beyond it. All lengths are metres.
import * as T from '../../vendor/three.min.js';
import { Walk } from '../walk.js';
import { mix, dk, lt, lawn, dust, pave, ground, pool, boat, suspension, buddha, lingam, deity, nandi, avenueTrees, stalls, hut, table } from '../scenes.js';
export { T, mix, dk, lt, lawn, dust, pave, ground, pool, boat, suspension, buddha, lingam, deity, nandi, avenueTrees, stalls, hut, table };
export const PI = Math.PI, TAU = Math.PI * 2;
// Heights of the flat layers. They are 3 cm apart or more so that two of them never flicker against each other across a wide site.
export const Y = { water: -.03, base: 0, lawn: .03, shore: .04, pave: .06, path: .09 };

// ---- words and seeds ----
export const clean = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export const words = s => new RegExp(`\\b(${s})\\b`);
export const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % 2147483646 + 1; };   // FNV-1a, never 0: a seed the kit's generator accepts

// ---- many small pieces as one geometry: one kit call instead of dozens ----
const FACE = [[1, 0, 0, [.5, 0, .5, .5, 0, -.5, .5, 1, -.5, .5, 1, .5]], [-1, 0, 0, [-.5, 0, -.5, -.5, 0, .5, -.5, 1, .5, -.5, 1, -.5]], [0, 1, 0, [-.5, 1, .5, .5, 1, .5, .5, 1, -.5, -.5, 1, -.5]],
  [0, -1, 0, [-.5, 0, -.5, .5, 0, -.5, .5, 0, .5, -.5, 0, .5]], [0, 0, 1, [-.5, 0, .5, .5, 0, .5, .5, 1, .5, -.5, 1, .5]], [0, 0, -1, [.5, 0, -.5, -.5, 0, -.5, -.5, 1, -.5, .5, 1, -.5]]];
export function parts() {
  const P = [], N = [], C = [], I = [], col = new T.Color(); let v = 0;
  const put = (p, n) => { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); C.push(col.r, col.g, col.b); };
  const quad = (a, b, c, d, n) => { put(a, n); put(b, n); put(c, n); put(d, n); I.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4; };
  const B = {
    get count() { return v; },
    // box: x, z centre, y base; ry turns it about its own upright axis
    box(x, y, z, w, h, d, c, ry = 0) { col.set(c); const cs = Math.cos(ry), sn = Math.sin(ry); for (const [nx, ny, nz, q] of FACE) { const p = []; for (let i = 0; i < 12; i += 3) { const a = q[i] * w, b = q[i + 2] * d; p.push([x + a * cs + b * sn, y + q[i + 1] * h, z - a * sn + b * cs]); } quad(p[0], p[1], p[2], p[3], [nx * cs + nz * sn, ny, -nx * sn + nz * cs]); } return B; },
    // upright post with n sides: radius r at the foot, rt at the top
    post(x, y, z, r, h, c, rt = r, n = 8) { col.set(c); for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2, p0 = [x + Math.cos(a) * r, y, z - Math.sin(a) * r], p1 = [x + Math.cos(b) * r, y, z - Math.sin(b) * r], p2 = [x + Math.cos(b) * rt, y + h, z - Math.sin(b) * rt], p3 = [x + Math.cos(a) * rt, y + h, z - Math.sin(a) * rt]; quad(p0, p1, p2, p3, [Math.cos(m), 0, -Math.sin(m)]); if (rt > .02) { put([x, y + h, z], [0, 1, 0]); put(p3, [0, 1, 0]); put(p2, [0, 1, 0]); I.push(v, v + 1, v + 2); v += 3; } } return B; },
    // flat four-cornered piece through four points given in order, seen from the side its normal n points to
    quad(a, b, c, d, n, colour) { col.set(colour); quad(a, b, c, d, n); return B; },
    add(k, m = 'smooth') { if (!v) return k; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return k.add(g, 0, 0, 0, 1, 1, 1, '#ffffff', m); }
  };
  return B;
}
let CONE = null;
const cone4 = () => { if (!CONE) { CONE = new T.ConeGeometry(1, 1, 4, 1, true).rotateY(PI / 4).translate(0, .5, 0).toNonIndexed(); CONE.computeVertexNormals(); } return CONE; };   // a square pyramid with flat faces: base half-width .7071, height 1
const along = ry => [Math.sin(ry), Math.cos(ry)];   // where a part's own +z points after a turn of ry

// ---- the engine's own rule for where a person can stand, usable while building ----
export const walker = (k, r) => Object.assign(Object.create(Walk.prototype), { s: r, k });
export const standAt = (W, x, z) => { const y = W.floorAt(x, z, 999); return W.stand(x, z, y) === null ? null : y; };

const PAD = { tree: 2.4, dry: 2, pine: 2, cypress: 1.1, palm: 1, mangrove: 2, bush: .9, grass: .4, flower: .35, tea: .8, coffee: .8, berry: .4, lily: 0 }, TALL = { tree: 1, dry: 1, pine: 1, cypress: 1, palm: 1, mangrove: 1 };
const FIRST = ['The approach', 'The middle of the site', 'A closer look', 'The far side'];
export const NO_DESC = 'No description of this sight is available in the open data this map uses.';
// The first stop always speaks the row's own words and says where they come from; nothing else in a scene may claim a fact about this sight.
export const firstText = row => row.desc ? `From ${row.wv ? 'Wikivoyage' : 'Wikidata'}: ${row.desc}` : NO_DESC;

// The object every builder gets as its third argument. o: { row, arch, variant, key, style, set, size, snow }
export function context(k, p, o) {
  const R = k.r, S = { clear: [], water: [], plants: [], warn: [], lights: 0 }, NM = clean(o.row.name), DS = clean(o.row.desc), st = o.style, set = o.set;
  const g = {
    k, p, _: S, r: R, rg: (a, b) => a + R() * (b - a), ri: (a, b) => a + Math.floor(R() * (b - a + 1)), pick: L => L[Math.floor(R() * L.length)], chance: q => R() < q,
    row: o.row, arch: o.arch, variant: o.variant, key: o.key, style: st, set, size: o.size, snow: !!o.snow,
    has: (...w) => { const re = words(w.map(clean).filter(Boolean).join('|')); return re.test(NM) || re.test(DS); }
  };
  const turnBlock = (x, z, w, d, ry, y0, y1) => { const q = Math.abs(Math.sin(ry)); q < .02 ? k.block(x, z, w, d, y0, y1) : q > .98 ? k.block(x, z, d, w, y0, y1) : k.block(x, z, Math.max(w, d) * .75, Math.max(w, d) * .75, y0, y1); };

  // ---- ground ----
  g.patch = (x, z, w, d, c, m = 'ground', y = Y.lawn) => { ground(k, x, z, w, d, c, m, y); if (m === 'pave') S.clear.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]); return g; };
  g.pave = (x, z, w, d, c = st.pave, y = Y.pave) => g.patch(x, z, w, d, c, 'pave', y);
  g.lawn = (x, z, w, d, c = set.grass, y = Y.lawn) => g.patch(x, z, w, d, c, 'ground', y);
  g.disc = (x, z, r, c = st.pave, m = 'pave', y = Y.pave) => { k.add(new T.CircleGeometry(r, 40).rotateX(-PI / 2), x, y, z, 1, 1, 1, c, m); if (m === 'pave') S.clear.push([x, z, r]); return g; };
  g.path = (pts, w = 3, c = st.pave, y = Y.path) => { for (let i = 0; i < pts.length - 1; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[i + 1], L = Math.hypot(x2 - x1, z2 - z1); if (L < .01) continue; k.add(new T.PlaneGeometry(w, L).rotateX(-PI / 2), (x1 + x2) / 2, y, (z1 + z2) / 2, 1, 1, 1, c, 'pave', Math.atan2(x2 - x1, z2 - z1)); S.clear.push([x1, z1, x2, z2, w / 2]); } for (const [x, z] of pts.slice(1, -1)) k.add(new T.CircleGeometry(w / 2, 14).rotateX(-PI / 2), x, y, z, 1, 1, 1, c, 'pave'); return g; };
  g.keep = (x, z, r) => { S.clear.push([x, z, r]); return g; };   // nothing is planted within r of this spot

  // ---- still water inside the site: a sheet the visitor and the crowd cannot walk into ----
  g.pond = (x, z, w, d, q = {}) => {
    (k.pools ||= []).push([x, z, w, d, Y.water]); const t = q.kerb === false ? 0 : q.kt || .5, h = q.kh || .3; S.water.push({ x, z, w, d, t });
    if (t) { const c = typeof q.kerb === 'string' ? q.kerb : st.stone, e = h + .3; parts().box(x, -.3, z - d / 2 - t / 2, w + 2 * t, e, t, c).box(x, -.3, z + d / 2 + t / 2, w + 2 * t, e, t, c).box(x - w / 2 - t / 2, -.3, z, t, e, d, c).box(x + w / 2 + t / 2, -.3, z, t, e, d, c).add(k, 'wall'); }
    if (q.lilies) k.scatter('lily', Array.from({ length: q.lilies }, () => [x + (R() - .5) * (w - 1.4), Y.water + .012, z + (R() - .5) * (d - 1.4), .7 + R() * .6, R() * 6]));
    return g;
  };
  g.lake = (x, z, r, q = {}) => {
    const sh = q.shore ?? 2.6; (k.discs ||= []).push([x, z, r, Y.water]); S.water.push({ x, z, r, cut: Math.max(0, sh - .3) });
    if (sh) k.add(new T.RingGeometry(r - .8, r + sh, 64).rotateX(-PI / 2), x, Y.shore, z, 1, 1, 1, q.sand || set.shore, 'ground');
    const ring = (n, a, b) => Array.from({ length: n }, () => { const t = R() * TAU, d = r + a + R() * (b - a); return [x + Math.cos(t) * d, z + Math.sin(t) * d, t]; });
    if (q.reeds) k.scatter('grass', ring(q.reeds, -.2, sh).map(([a, b]) => [a, NaN, b, .9 + R() * .9, R() * 6]));
    if (q.lilies) k.scatter('lily', ring(q.lilies, -r * .45, -2.5).map(([a, b]) => [a, Y.water + .012, b, .8 + R() * .7, R() * 6]));
    for (const [a, b] of ring(q.rocks || 0, -.4, sh)) { const s = .5 + R() * .9; k.rock(a, .1, b, s * 1.3, s * .7, s, set.rock); }
    return g;
  };
  g.wet = (x, z, m = 0) => S.water.some(w => w.r ? Math.hypot(x - w.x, z - w.z) < w.r + m : Math.abs(x - w.x) < w.w / 2 + m && Math.abs(z - w.z) < w.d / 2 + m);

  // ---- plants: placed when the builder has returned, so they keep off paths, paving, water, buildings, the stops and their views ----
  g.scatter = (kinds, n, r0, r1, q = {}) => { const L = []; kinds = [].concat(kinds); for (let i = 0; i < Math.ceil(n * 1.8) + 4; i++) { const a = R() * TAU, d = Math.sqrt(r0 * r0 + R() * (r1 * r1 - r0 * r0)); L.push([kinds[Math.floor(R() * kinds.length)], (q.x || 0) + Math.cos(a) * d, (q.z || 0) + Math.sin(a) * d, (q.s || 1) * (.75 + R() * .55), R() * 6.28]); } S.plants.push({ L, n, ok: q.ok, y: q.y }); return g; };
  g.trees = (n, r0, r1, q = {}) => { const kinds = q.kinds || set.trees; return kinds.length ? g.scatter(kinds, n, r0, r1, q) : g; };
  g.plant = (kind, x, z, s = 1, y) => { S.plants.push({ L: [[kind, x, z, s, R() * 6.28]], n: 1, y, fixed: 1 }); return g; };   // one plant at a chosen spot: still dropped if it would stand in the way
  g.avenue = (x, z0, z1, gap = 8, q = {}) => { const kind = q.kind || set.trees[0], hw = q.half ?? 5; if (!kind) return g; for (let z = Math.max(z0, z1); z >= Math.min(z0, z1); z -= gap) for (const s of [-1, 1]) g.plant(kind, x + s * hw, z, q.s || 1); return g; };
  g.birds = (n = 6, q = {}) => { const cx = q.x || 0, cz = q.z ?? -20, y = q.y || 22; k.scatter('bird', Array.from({ length: n }, () => [cx + (R() - .5) * 60, y + R() * 14, cz + (R() - .5) * 50, 1.6 + R(), R() * 6])); return g; };
  g.rocks = (n, r0, r1, q = {}) => { for (let i = 0; i < n; i++) { const a = R() * TAU, d = r0 + R() * (r1 - r0), x = (q.x || 0) + Math.cos(a) * d, z = (q.z || 0) + Math.sin(a) * d, s = (q.s || 1) * (.6 + R() * 1.1); if (g.wet(x, z, s * 2)) continue; k.rock(x, s * .25, z, s * 1.4, s * .8, s * 1.1, q.c || set.rock, s > 1.1); S.clear.push([x, z, s * 1.5]); } return g; };

  // ---- steps, plinths, walls ----
  // (x, z) is the middle of the foot of the flight; dir is the side you come from: 'S' climbs towards -z, 'N' towards +z, 'W' towards +x, 'E' towards -x
  g.steps = (x, z, w, y0, y1, dir = 'S', c = st.stone, q = {}) => {
    const run = q.run || (y1 - y0) * 1.55, H = y1 - y0, f = Math.min(1, .9 / H), L = run * (1 - f);
    if (dir === 'S' || dir === 'N') { const s = dir === 'S' ? -1 : 1; k.stairs(x, z, w, y0, y1, run, c, { dir: s, m: q.m }); if (H > 1.1) k.block(x, z + s * run * (1 + f) / 2, w, L, y0, y0 + 1.1); }
    else { const s = dir === 'W' ? 1 : -1; k.stairsX(x, z, w, y0, y1, run, c, s); if (H > 1.1) k.block(x + s * run * (1 + f) / 2, z, L, w, y0, y0 + 1.1); }
    return run;
  };
  g.plinth = (x, z, w, d, h, c = st.stone, q = {}) => {
    const y = q.y || 0, sw = q.sw || Math.min(w, d, 6), run = h * 1.55; k.box(x, y, z, w, h, d, c, q.m || 'wall', { top: 1 }); if (q.trim !== false) k.deco(x, y + h - .16, z, w + .3, .16, d + .3, lt(c, .14));
    for (const s of q.steps ?? 'S') s === 'S' ? g.steps(x + (q.sx || 0), z + d / 2 + run, sw, y, y + h, 'S', c) : s === 'N' ? g.steps(x + (q.sx || 0), z - d / 2 - run, sw, y, y + h, 'N', c) : s === 'E' ? g.steps(x + w / 2 + run, z + (q.sz || 0), sw, y, y + h, 'E', c) : g.steps(x - w / 2 - run, z + (q.sz || 0), sw, y, y + h, 'W', c);
    return y + h;
  };
  g.gateway = (x, z, w, h, d, ow, oh, c = st.stone, q = {}) => { k.arch(x, q.y || 0, z, w, h, d, ow, oh, c, { turn: q.turn, trim: q.trim ?? lt(c, .2), m: q.m || 'wall', round: q.round, flat: q.flat }); const a = q.turn ? d : w, b = q.turn ? w : d, y = (q.y || 0) + h; parts().box(x, y, z, a + .5, .3, b + .5, lt(c, .14)).box(x, y + .3, z, a * (q.turn ? 1 : .62) + .2, .4, b * (q.turn ? .62 : 1) + .2, c).add(k, 'smooth'); return g; };
  // a walled enclosure w by d around (x, z) with one gateway; gate: 'S' (default), 'N', 'E', 'W' or false
  g.wall = (x, z, w, d, h, c = st.stone, q = {}) => {
    const t = q.t || .9, gate = q.gate === undefined ? 'S' : q.gate, gw = q.gw || 4.4, X0 = x - w / 2, X1 = x + w / 2, Z0 = z - d / 2, Z1 = z + d / 2, cap = parts(), cc = lt(c, .14); let G = null;
    for (const s of 'NSWE') {
      const ns = s === 'N' || s === 'S', a = ns ? X0 : Z0, b = ns ? X1 : Z1, f = s === 'N' ? Z0 : s === 'S' ? Z1 : s === 'W' ? X0 : X1;
      const seg = (p0, p1) => { if (p1 - p0 < .2) return; ns ? k.wallRun(p0, f, p1, f, h, t, c, { mer: !!q.mer, m: q.m }) : k.wallRun(f, p0, f, p1, h, t, c, { mer: !!q.mer, m: q.m }); if (!q.mer) ns ? cap.box((p0 + p1) / 2, h, f, p1 - p0 + .2, .16, t + .26, cc) : cap.box(f, h, (p0 + p1) / 2, t + .26, .16, p1 - p0 + .2, cc); };
      if (s !== gate) { seg(a, b); continue; }
      const m = (a + b) / 2 + (q.off || 0), pw = gw + 3.2, gh = h + 1.8, oh = Math.min(gh - 1.1, gw * 1.2); seg(a, m - pw / 2); seg(m + pw / 2, b);
      ns ? g.gateway(m, f, pw, gh, t + .9, gw, oh, q.gc || c) : g.gateway(f, m, pw, gh, t + .9, gw, oh, q.gc || c, { turn: 1 }); G = ns ? [m, f] : [f, m];
    }
    cap.add(k, 'smooth'); return { gate: G, x0: X0, x1: X1, z0: Z0, z1: Z1 };
  };
  // low railing between two points; blocks walking. Straight along x or z is cheapest.
  g.fence = (x1, z1, x2, z2, h = 1, c = '#5b4a3a') => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / 2.4)), ry = Math.atan2(x2 - x1, z2 - z1), B = parts(); for (let i = 0; i <= n; i++) B.box(x1 + (x2 - x1) * i / n, 0, z1 + (z2 - z1) * i / n, .12, h, .12, c, ry); for (const y of [h * .55, h - .1]) B.box((x1 + x2) / 2, y, (z1 + z2) / 2, .06, .08, L, c, ry); B.add(k, 'smooth');
    if (Math.abs(x2 - x1) < .05 || Math.abs(z2 - z1) < .05) k.block((x1 + x2) / 2, (z1 + z2) / 2, Math.abs(x2 - x1) + .2, Math.abs(z2 - z1) + .2, 0, h); else for (let i = 0, m = Math.ceil(L / .6); i <= m; i++) k.block(x1 + (x2 - x1) * i / m, z1 + (z2 - z1) * i / m, .7, .7, 0, h); return g; };
  g.hedge = (x1, z1, x2, z2, h = .9, c = '#4c7a37', t = .9) => { const ax = Math.abs(x2 - x1) > Math.abs(z2 - z1), L = ax ? Math.abs(x2 - x1) : Math.abs(z2 - z1); k.box((x1 + x2) / 2, 0, (z1 + z2) / 2, ax ? L : t, h, ax ? t : L, c, 'ground'); return g; };   // clipped hedge along x or z

  // ---- roofs and simple buildings ----
  g.roofHip = (x, y, z, w, d, rise, c = st.roof) => { k.add(cone4(), x, y, z, w / 1.4142, rise, d / 1.4142, c, 'smooth'); return g; };   // pyramid roof over a w by d rectangle
  g.roofGable = (x, y, z, w, d, rise, c = st.roof, q = {}) => {   // ridge along x, or along z with turn
    const ov = q.over ?? .6, t = q.turn, span = (t ? w : d) / 2 + ov, len = (t ? d : w) + ov * 2, a = Math.atan2(rise, (t ? w : d) / 2), L = span / Math.cos(a), yc = y + rise - span * Math.tan(a) / 2;
    for (const f of [1, -1]) t ? k.add(new T.BoxGeometry(L, .16, len), x + f * span / 2, yc, z, 1, 1, 1, c, 'smooth', 0, 0, -f * a) : k.add(new T.BoxGeometry(len, .16, L), x, yc, z + f * span / 2, 1, 1, 1, c, 'smooth', 0, f * a);
    if (q.wall) { const s = new T.Shape(), hw = (t ? w : d) / 2; s.moveTo(-hw, 0); s.lineTo(hw, 0); s.lineTo(0, rise); s.lineTo(-hw, 0); const e = new T.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }).translate(0, 0, -.15); for (const f of [1, -1]) t ? k.add(e, x, y, z + f * (d / 2 - .15), 1, 1, 1, q.wall, 'wall') : k.add(e, x + f * (w / 2 - .15), y, z, 1, 1, 1, q.wall, 'wall', PI / 2); }
    return g;
  };
  const roofOn = (kind, x, y, z, w, d, c, rc, q) => { if (kind === 'none') return y; if (kind === 'hip') { g.roofHip(x, y, z, w + 1.4, d + 1.4, q.rise || Math.min(w, d) * .32, rc); return y; } if (kind === 'gable') { g.roofGable(x, y, z, w, d, q.rise || Math.min(w, d) * .3, rc, { wall: c, turn: q.turn }); return y; }
    parts().box(x, y, z, w + .7, .28, d + .7, rc).box(x, y + .28, z - d / 2 - .1, w + .5, .5, .3, c).box(x, y + .28, z + d / 2 + .1, w + .5, .5, .3, c).box(x - w / 2 - .1, y + .28, z, .3, .5, d + .5, c).box(x + w / 2 + .1, y + .28, z, .3, .5, d + .5, c).add(k, 'smooth'); return y; };
  // a closed building you cannot enter: walls, rows of windows, one door, a roof ('flat', 'hip', 'gable' or 'none')
  g.building = (x, z, w, d, h, c = st.plaster, q = {}) => {
    const y = q.y || 0, B = parts(), win = q.win || '#34424a', fl = q.floors || Math.max(1, Math.round(h / 3.3)), fh = h / fl, door = q.door === undefined ? 'S' : q.door; k.box(x, y, z, w, h, d, c, q.m || 'wall'); B.box(x, y, z, w + .3, .4, d + .3, dk(c, .16));
    for (const [side, len] of [['S', w], ['N', w], ['E', d], ['W', d]]) { const n = Math.max(1, Math.floor(len / 3.1)), ns = side === 'S' || side === 'N', sg = side === 'S' || side === 'E' ? 1 : -1;
      for (let f = 0; f < fl; f++) for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * len / n, isDoor = f === 0 && side === door && i === Math.floor(n / 2), ww = isDoor ? 1.5 : 1.05, wh = isDoor ? Math.min(2.4, fh - .5) : Math.min(1.5, fh * .46), wy = y + f * fh + (isDoor ? .4 : fh * .32); ns ? B.box(x + u, wy, z + sg * (d / 2 + .02), ww, wh, .1, isDoor ? dk(win, .2) : win) : B.box(x + sg * (w / 2 + .02), wy, z + u, .1, wh, ww, isDoor ? dk(win, .2) : win); } }
    B.add(k, 'smooth'); roofOn(q.roof || 'flat', x, y + h, z, w, d, c, q.rc || st.roof, q); return g;
  };
  // a room you can walk into through a doorway on the +z side; returns the height of its floor
  g.room = (x, z, w, d, h, c = st.plaster, q = {}) => {
    const y = q.y || 0, t = .5, dw = q.dw || Math.min(3, w * .4), dh = q.dh || Math.min(h - .7, 3.4); k.arch(x, y, z + d / 2 - t / 2, w, h, t, dw, dh, c, { m: 'wall', trim: q.trim ?? lt(c, .2), flat: q.flat, round: q.round }); k.box(x, y, z - d / 2 + t / 2, w, h, t, c, 'wall'); for (const s of [-1, 1]) k.box(x + s * (w / 2 - t / 2), y, z, t, h, d - t * 2, c, 'wall');
    const B = parts(); B.box(x, y, z, w - t, .05, d - t, q.fl || dk(st.pave, .1)); B.box(x, y + h, z, w - .1, .12, d - .1, dk(c, .3)); B.add(k, 'smooth'); roofOn(q.roof || 'flat', x, y + h + .1, z, w, d, c, q.rc || st.roof, q);
    if (q.light !== false && S.lights < 4) { k.light(x, y + h - .7, z, q.lc || '#ffc27a', q.li || 28, Math.max(w, d) + 6); S.lights++; } return y;
  };
  // an open pavilion: a low floor, pillars round the edge and a roof; returns the height of its floor
  g.pavilion = (x, z, w, d, h, c = st.stone, q = {}) => {
    const y0 = q.y || 0, ph = q.ph ?? .4, y = y0 + ph, nx = Math.max(2, Math.round(w / 3.4) + 1), nz = Math.max(2, Math.round(d / 3.4) + 1), sx = (w - .8) / (nx - 1), sz = (d - .8) / (nz - 1); if (ph) k.box(x, y0, z, w + .8, ph, d + .8, q.pc || dk(c, .1), 'wall', { top: 1, solid: false });
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (i === 0 || j === 0 || i === nx - 1 || j === nz - 1) k.pillar(x - (w - .8) / 2 + i * sx, y, z - (d - .8) / 2 + j * sz, q.pr || .2, h, c, { sq: q.sq });
    k.deco(x, y + h, z, w + .5, .3, d + .5, lt(c, .1)); roofOn(q.roof || 'hip', x, y + h + .3, z, w, d, c, q.rc || st.roof, q); return y;
  };

  // ---- furniture ----
  g.bench = (x, z, ry = 0, c = '#7a5a3c') => { const [ax, az] = along(ry), B = parts(), lg = dk(c, .3); B.box(x, .4, z, 1.8, .07, .46, c, ry).box(x - ax * .21, .5, z - az * .21, 1.8, .42, .06, c, ry); for (const s of [-1, 1]) B.box(x + az * s * .75, 0, z - ax * s * .75, .08, .4, .42, lg, ry); B.add(k, 'smooth'); turnBlock(x, z, 1.8, .5, ry, 0, .9); S.clear.push([x, z, 1.4]); return g; };
  g.lampPost = (x, z, h = 4.2, q = {}) => { parts().post(x, 0, z, .16, .34, '#2f3437', .1).post(x, .34, z, .06, h - .34, '#3a4043', .05).box(x, h, z, .3, .06, .3, '#2f3437').add(k, 'smooth'); k.lamp(x, h + .2, z); k.block(x, z, .3, .3, 0, h); if (q.light && S.lights < 4) { k.light(x, h, z, '#ffc27a', 26, 16); S.lights++; } return g; };
  g.mast = (x, z, h = 9, c = st.accent) => { parts().box(x, 0, z, 1.1, .35, 1.1, st.stone).post(x, .35, z, .07, h - .35, '#d9dcdd', .045).add(k, 'smooth'); k.flag(x + .05, h - 1.35, z, 1.9, 1.15, c); k.block(x, z, 1.1, 1.1, 0, 2); return g; };
  // a notice board with nothing written on it: this map does not know what the real one says
  g.board = (x, z, ry = 0, c = '#5b4a3a') => { const [ax, az] = along(ry), B = parts(); for (const s of [-1, 1]) B.box(x + az * s * .8, 0, z - ax * s * .8, .1, 2.1, .1, c, ry); B.box(x, .95, z, 1.9, 1.05, .07, dk(c, .1), ry).box(x + ax * .04, 1.02, z + az * .04, 1.7, .9, .03, '#e7dfcc', ry).box(x, 2.1, z, 2.2, .07, .5, c, ry).add(k, 'smooth'); turnBlock(x, z, 1.9, .3, ry, 0, 2.1); S.clear.push([x, z, 1.6]); return g; };
  g.stalls = (x, z0, n, dz, side = 1, C) => { stalls(k, x, z0, n, dz, side, C); S.clear.push([x - 2.2, x + 2.2, z0 - (n - 1) * dz - 1.8, z0 + 1.8]); return g; };
  g.bed = (x, z, w, d, n = 10, c = '#6b4f38') => { ground(k, x, z, w, d, c, 'ground', Y.lawn + .03); k.scatter('flower', Array.from({ length: n }, () => [x + (R() - .5) * (w - .5), NaN, z + (R() - .5) * (d - .5), .9 + R() * .7, R() * 6])); S.clear.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]); return g; };

  // ---- stops and words ----
  g.at = (x, z, lx, lz, ly = 1.6) => [x, z, lx, ly, lz];   // stand at (x, z), look at (lx, ly, lz)
  g.stops = (list, start) => { if (!Array.isArray(list) || list.length !== 4) throw new Error('a scene needs exactly four stops'); return { stops: list.map(s => s.slice(0, 5)), start: (start || [list[0][0], list[0][1] + 5, list[0][2], list[0][3], list[0][4]]).slice(0, 5) }; };
  g.tell = list => { if (!Array.isArray(list) || list.length !== 4) throw new Error('a scene needs exactly four titles and texts'); return list.map((q, i) => { const [a, b] = Array.isArray(q) ? q : [q]; return [String(a || FIRST[i]), i ? String(b || '') : firstText(o.row)]; }); };
  return g;
}

// Called for every scene once its builder has returned: lays the ground, sets out the plants, checks the stops and fills what is missing.
export function finish(k, p, g, r, strict) {
  const S = g._, set = g.set, st = g.style, warn = t => S.warn.push(t);
  if (!r || typeof r !== 'object') throw new Error('the builder returned nothing');
  r.R = Math.max(55, Math.min(120, +r.R || 80)); r.ground ||= g.snow ? '#e9eef1' : set.ground; r.small ??= 1; if (set.dry && r.dry === undefined) r.dry = 1; if (g.snow && r.snow === undefined) r.snow = 1;
  const reach = w => w.r ? w.r + (w.cut || 0) : Math.hypot(w.w, w.d) / 2 + (w.t || 0);
  S.water.forEach((w, i) => { if (Math.hypot(w.x, w.z) + reach(w) > r.R * 1.03) throw new Error('water reaches beyond the site: keep ponds and lakes inside R'); for (const v of S.water.slice(0, i)) if (Math.hypot(w.x - v.x, w.z - v.z) < reach(w) + reach(v)) throw new Error('two sheets of water touch: keep them apart'); });
  // the level ground of the site, cut away where there is water, so nobody ever walks on the bare terrain mesh
  if (!r.bare && !k.height) { const s = new T.Shape(); s.absarc(0, 0, r.R * 1.045, 0, TAU, false); for (const w of S.water) { const h = new T.Path(); if (w.r) h.absarc(w.x, -w.z, w.r + (w.cut || 0), 0, TAU, true); else { const a = w.w / 2, b = w.d / 2; h.moveTo(w.x - a, -w.z - b); h.lineTo(w.x - a, -w.z + b); h.lineTo(w.x + a, -w.z + b); h.lineTo(w.x + a, -w.z - b); h.lineTo(w.x - a, -w.z - b); } s.holes.push(h); } k.add(new T.ShapeGeometry(s, 48).rotateX(-PI / 2), 0, Y.base, 0, 1, 1, 1, r.ground, 'ground'); }
  // stops and start: five finite numbers each, on ground a person can stand on
  if (!Array.isArray(r.stops) || r.stops.length !== 4) throw new Error('a scene needs exactly four stops');
  const W = walker(k, r), fix = (s, name) => {
    if (!Array.isArray(s) || s.length < 5 || s.slice(0, 5).some(v => typeof v !== 'number' || v !== v || Math.abs(v) > 1e5)) throw new Error(name + ' is not five numbers');
    s = s.slice(0, 5); if (Math.hypot(s[2] - s[0], s[4] - s[1]) < .5) s[4] -= 6;
    if (Math.hypot(s[0], s[1]) < r.R - 1 && standAt(W, s[0], s[1]) !== null) return s;
    for (let d = 1; d <= 14; d++) for (let a = 0; a < 16; a++) { const x = s[0] + Math.cos(a / 16 * TAU) * d, z = s[1] + Math.sin(a / 16 * TAU) * d; if (Math.hypot(x, z) < r.R - 1 && standAt(W, x, z) !== null) { warn(`${name} was moved ${d} m to ground a person can stand on`); return [x, z, s[2], s[3], s[4]]; } }
    throw new Error(name + ' has nowhere to stand');
  };
  r.stops = r.stops.map((s, i) => fix(s, 'stop ' + (i + 1))); r.start = fix(r.start || [r.stops[0][0], r.stops[0][1] + 5, r.stops[0][2], r.stops[0][3], r.stops[0][4]], 'start');
  // plants, now that buildings, water, paths and stops are known
  const V = [r.start, ...r.stops], by = {}, bad = (kind, x, z) => {
    const pad = PAD[kind] ?? 1;
    if (kind !== 'lily') for (const w of S.water) if (w.r ? Math.hypot(x - w.x, z - w.z) < w.r + (w.cut || 0) + pad + .5 : Math.abs(x - w.x) < w.w / 2 + (w.t || 0) + pad + .5 && Math.abs(z - w.z) < w.d / 2 + (w.t || 0) + pad + .5) return true;
    for (const c of S.clear) { if (c.length === 3) { if (Math.hypot(x - c[0], z - c[1]) < c[2] + pad) return true; } else if (c.length === 4) { if (x > c[0] - pad && x < c[1] + pad && z > c[2] - pad && z < c[3] + pad) return true; } else { const dx = c[2] - c[0], dz = c[3] - c[1], t = Math.max(0, Math.min(1, ((x - c[0]) * dx + (z - c[1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - c[0] - dx * t, z - c[1] - dz * t) < c[4] + pad) return true; } }
    if (Math.hypot(x, z) < r.R * 1.2) { for (const s of k.solids) if (s[4] < 3 && x > s[0] - pad && x < s[1] + pad && z > s[2] - pad && z < s[3] + pad) return true; for (const f of k.floors) if (x > f[0] - pad && x < f[1] + pad && z > f[2] - pad && z < f[3] + pad) return true; }
    for (const [vx, vz, lx, , lz] of V) { const dx = x - vx, dz = z - vz; if (Math.hypot(dx, dz) < 3 + pad) return true; if (!TALL[kind]) continue; const l = Math.hypot(lx - vx, lz - vz) || 1, f = (dx * (lx - vx) + dz * (lz - vz)) / l; if (f > 0 && f < Math.min(l + 4, 46) && Math.abs(dx * (lz - vz) - dz * (lx - vx)) / l < 2 + pad * .5 + f * .1) return true; }
    return false;
  };
  for (const q of S.plants) { let n = 0; for (const [kind, x, z, s, a] of q.L) { if (n >= q.n) break; if ((q.ok && !q.ok(x, z)) || bad(kind, x, z)) continue; (by[kind] ||= []).push([x, q.y ?? NaN, z, s, a]); n++; } }
  for (const kind in by) k.scatter(kind, by[kind]);
  // words: four titles and texts, the first of them always the row's own description
  const see = Array.isArray(r.see) ? r.see : []; r.see = FIRST.map((t, i) => { const q = Array.isArray(see[i]) ? see[i] : []; return [String(q[0] || t), i ? String(q[1] || 'This part of the model is typical of such a place. It is not copied from this one.') : firstText(g.row)]; });
  if (k.lights.length > 4) { warn(`${k.lights.length} lights: only four are kept`); k.lights.length = 4; }
  r.warn = S.warn; return r;
}

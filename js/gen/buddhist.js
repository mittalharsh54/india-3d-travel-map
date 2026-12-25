// Pack of archetype builders: Buddhist monasteries and stupas. See js/gen/README.md.
// Every scene is a typical place of its kind, never a likeness. Nothing here carries writing: prayer wheels, flags and boards are
// plain. No figure with a face is modelled: a hall's altar holds lamps, bowls and books, and its niches are left empty.
// Which look a row gets is decided by the real land (cold desert, forested hill, plain) and by the row's own words, never by its fame.
import { T, PI, TAU, Y, parts, dk, lt, mix, buddha, lingam, deity } from './common.js';

const VIEW = 'The hills, plain or water beyond the site follow the real land around this place at coarse detail: one height every 600 metres.';
const FLAGS = ['#2f6fae', '#f4f1ea', '#c93a35', '#3f8f56', '#e8b52e'];   // a string of prayer flags: blue, white, red, green, yellow
// WHITE is a warm whitewash: a cooler white would be drawn as polished marble by the kit
const WHITE = '#f3ebd9', RED = '#7b2e27', GOLD = '#e2aa36', TIMBER = '#5a3a2c', DARK = '#27201d', MUD = '#b9a78a', BRASS = '#c9902f', BRICK = '#a65d40';
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const kit5 = () => ({ B: parts(), Bw: parts(), Bg: parts(), Bf: parts(), Bl: parts() });   // smooth, masonry, gold, two-sided (cloth and sheet roofs), glowing
const flush = (k, P) => { P.B.add(k, 'smooth'); P.Bw.add(k, 'wall'); P.Bg.add(k, 'gold'); P.Bf.add(k, 'two'); P.Bl.add(k, 'glow'); };
const RUINS = ['ruins', 'ruin', 'ruined', 'in ruins'];

// ---- small parts, all drawn into parts() collections so that a whole monastery costs a handful of kit calls ----
// a flat four-cornered piece given counter-clockwise as seen from its front: the normal is worked out here
const face = (B, a, b, c, d, col) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(n[0], n[1], n[2]) || 1; return B.quad(a, b, c, d, [n[0] / l, n[1] / l, n[2] / l], col); };
const SIDES = { S: [1, 0, 0, 1], E: [0, -1, 1, 0], N: [-1, 0, 0, -1], W: [0, 1, -1, 0] };   // for each face of a block: its right-hand direction (x, z) and its outward direction (x, z)
// a point on face f of a block whose walls lean inward by q.ins over its height q.h: u along the face from its middle, v above the base, e out from the wall
const onFace = (q, f, u, v, e = 0) => { const [rx, rz, ox, oz] = SIDES[f], half = (ox ? q.w : q.d) / 2 - (q.ins || 0) * v / q.h + e; return [q.x + ox * half + rx * u, q.y + v, q.z + oz * half + rz * u]; };
const fbox = (B, q, f, u, v, wu, hv, de, c, e = 0) => { const [x, y, z] = onFace(q, f, u, v, e + de / 2); return f === 'S' || f === 'N' ? B.box(x, y, z, wu, hv, de, c) : B.box(x, y, z, de, hv, wu, c); };
// a window in the Tibetan manner: a black surround wider at the foot, a timber lattice, a short projecting lintel
function win(B, q, f, u, v, w, h) {
  const p = (a, b, e) => onFace(q, f, a, b, e);
  face(B, p(u - w / 2 - .24, v - .12, .03), p(u + w / 2 + .24, v - .12, .03), p(u + w / 2 + .09, v + h + .05, .03), p(u - w / 2 - .09, v + h + .05, .03), DARK);
  face(B, p(u - w / 2, v, .05), p(u + w / 2, v, .05), p(u + w / 2, v + h, .05), p(u - w / 2, v + h, .05), '#7a553c');
  face(B, p(u - .035, v, .06), p(u + .035, v, .06), p(u + .035, v + h, .06), p(u - .035, v + h, .06), DARK); face(B, p(u - w / 2, v + h * .56, .06), p(u + w / 2, v + h * .56, .06), p(u + w / 2, v + h * .56 + .06, .06), p(u - w / 2, v + h * .56 + .06, .06), DARK);
  fbox(B, q, f, u, v + h + .19, w + .56, .13, .3, RED); fbox(B, q, f, u, v + h + .07, w + .4, .12, .16, '#efe6d0');
}
// a whitewashed block whose walls lean inward a little, with windows on its upper floors. Flat-roofed, with the dark red band under the
// roof, unless o.tin: then it ends in a plain band and takes a pitched roof (tinRoof). Returns the height of its top.
function leanBlock(B, q, o = {}) {
  const ins = q.ins ??= q.h * .05, c = q.c || WHITE, bh = o.band ?? .55, tw = q.w - 2 * ins, td = q.d - 2 * ins, ty = q.y + q.h, L = lt(c, .35);
  for (const f in SIDES) { const hw = (f === 'S' || f === 'N' ? q.w : q.d) / 2; face(B, onFace(q, f, -hw, 0), onFace(q, f, hw, 0), onFace(q, f, hw - ins, q.h), onFace(q, f, -hw + ins, q.h), c); }
  if (o.tin) B.box(q.x, ty - bh, q.z, tw + .16, bh, td + .16, o.bc || TIMBER);
  else B.box(q.x, ty - bh - .12, q.z, tw + .36, .12, td + .36, L).box(q.x, ty - bh, q.z, tw + .22, bh, td + .22, o.bc || RED).box(q.x, ty, q.z, tw + .38, .14, td + .38, L).box(q.x, ty + .14, q.z, tw - .2, .04, td - .2, o.roof || MUD);
  const n = Math.max(1, Math.round((q.h - (o.sunk || 0)) / 3)), fh = (q.h - bh - (o.sunk || 0)) / n;
  for (const f of o.faces ?? 'SEWN') { const fw = (f === 'S' || f === 'N' ? q.w : q.d) - 2 * ins - 1.3, m = Math.max(1, Math.round(fw / 2.7));
    for (let j = n > 1 && !o.low ? 1 : 0; j < n; j++) for (let i = 0; i < m; i++) { if (o.rabsel && f === 'S' && j === n - 1 && Math.abs(i - (m - 1) / 2) < .6) continue; win(B, q, f, (i - (m - 1) / 2) * fw / m, (o.sunk || 0) + j * fh + fh * .32, Math.min(1.05, fw / m - .8), Math.min(1.4, fh * .46)); } }
  if (o.rabsel) { const v = (o.sunk || 0) + (n - 1) * fh + fh * .2, bw = Math.min(2.6, q.w * .34), bhh = fh * .62;   // a timber balcony window in the middle of the top floor
    fbox(B, q, 'S', 0, v, bw, bhh, .62, TIMBER); fbox(B, q, 'S', 0, v + bhh, bw + .3, .12, .8, RED); fbox(B, q, 'S', 0, v - .1, bw + .16, .1, .7, DARK);
    for (let i = 0; i < 3; i++) fbox(B, q, 'S', (i - 1) * bw * .31, v + bhh * .3, bw * .22, bhh * .5, .04, '#d9cba6', .62); }
  return ty + .18;
}
// a hipped roof with a soffit: the eaves are a w by d rectangle at y; the ridge is an rw by rd rectangle rise higher, over (rx, rz)
function hip(B, x, y, z, w, d, rise, c, o = {}) {
  const rw = o.rw ?? Math.max(.2, w - d), rd = o.rd ?? .2, rx = o.rx ?? x, rz = o.rz ?? z, a = w / 2, b = d / 2, c2 = dk(c, .1), yr = y + rise;
  const E = [[x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], [x - a, y, z - b]], G = [[rx - rw / 2, yr, rz + rd / 2], [rx + rw / 2, yr, rz + rd / 2], [rx + rw / 2, yr, rz - rd / 2], [rx - rw / 2, yr, rz - rd / 2]];
  for (let i = 0; i < 4; i++) face(B, E[i], E[(i + 1) % 4], G[(i + 1) % 4], G[i], i % 2 ? c2 : c);
  face(B, G[0], G[1], G[2], G[3], c); face(B, E[3], E[2], E[1], E[0], o.under || dk(c, .45)); return yr;
}
// a pitched sheet roof over a block, its ridge along the longer side, with the gable ends closed in the colour of the wall
function tinRoof(P, x, y, z, w, d, rise, c, wallc, ov = .7) {
  const X = w >= d, a = (X ? w : d) / 2, b = (X ? d : w) / 2, pt = (u, v, yy) => X ? [x + u, yy, z + v] : [x + v, yy, z - u];
  face(P.Bf, pt(-a - ov, b + ov, y - .15), pt(a + ov, b + ov, y - .15), pt(a + ov, 0, y + rise), pt(-a - ov, 0, y + rise), c); face(P.Bf, pt(a + ov, -b - ov, y - .15), pt(-a - ov, -b - ov, y - .15), pt(-a - ov, 0, y + rise), pt(a + ov, 0, y + rise), dk(c, .12));
  const ry = y + rise * b / (b + ov) - .03; for (const s of [-1, 1]) face(P.B, pt(s * a, s * b, y), pt(s * a, -s * b, y), pt(s * a, 0, ry), pt(s * a, 0, ry), wallc);
}
// a square timber pillar painted red, with the long painted bracket of the region on top (the bracket runs along x)
const pillar = (B, x, y, z, h, s = .34, c = RED) => B.box(x, y, z, s + .22, .2, s + .22, '#8d8777').box(x, y + .2, z, s, h - .78, s, c).box(x, y + h - .58, z, s + .12, .1, s + .12, '#d8a23a').box(x, y + h - .48, z, s * 2.6, .18, s + .06, '#2f6fae').box(x, y + h - .3, z, s * 4.2, .18, s + .1, '#3f8f56').box(x, y + h - .12, z, s * 5, .12, s + .14, '#d8a23a');
// a gilded victory banner, the cylinder that stands on the roof corners of a Tibetan temple
const banner = (Bg, x, y, z, s = 1) => Bg.post(x, y, z, .18 * s, .12 * s, GOLD, .27 * s, 10).post(x, y + .12 * s, z, .27 * s, .82 * s, GOLD, .27 * s, 10).post(x, y + .94 * s, z, .31 * s, .1 * s, GOLD, .12 * s, 10).post(x, y + 1.04 * s, z, .06 * s, .3 * s, GOLD, .01, 6);
// a gilded pinnacle for the top of a roof
const pinnacle = (Bg, x, y, z, s = 1) => Bg.post(x, y, z, .42 * s, .16 * s, GOLD, .42 * s, 10).post(x, y + .16 * s, z, .24 * s, .34 * s, GOLD, .46 * s, 10).post(x, y + .5 * s, z, .46 * s, .42 * s, GOLD, .12 * s, 10).post(x, y + .92 * s, z, .09 * s, .9 * s, GOLD, .01, 6);
// a string of prayer flags between two points, sagging in the middle: plain squares, nothing printed on them
function flagString(Bf, a, b, sag = 1.2, s = .42, off = 0) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(3, Math.floor(L / (s + .06))), hx = b[0] - a[0], hz = b[2] - a[2], hl = Math.hypot(hx, hz) || 1, nm = [-hz / hl, 0, hx / hl];
  const at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i < n; i++) { const p = at((i + .07) / n), q = at((i + .93) / n); Bf.quad(p, q, [q[0], q[1] - s * 1.12, q[2]], [p[0], p[1] - s * 1.12, p[2]], nm, FLAGS[(i + off) % 5]); }
}
// a tall prayer-flag pole: a mast with one long strip of plain cloth down its length
function flagPole(P, k, x, y, z, h, c, ry = 0) {
  const cx = Math.cos(ry), sz = Math.sin(ry), w = .62; P.B.box(x, y, z, .7, .36, .7, '#8d8777').post(x, y + .36, z, .075, h - .36, '#8a6a4a', .05, 6); P.Bg.post(x, y + h, z, .1, .22, GOLD, .02, 6);
  P.Bf.quad([x + cx * .07, y + h - .25, z + sz * .07], [x + cx * .07, y + h * .3, z + sz * .07], [x + cx * (w + .07), y + h * .3, z + sz * (w + .07)], [x + cx * (w + .07), y + h - .25, z + sz * (w + .07)], [-sz, 0, cx], c);
  k.block(x, z, .7, .7, y - 1, y + 3);
}
// a Tibetan chorten of base width s: throne, steps, vase, and a spire of rings under a parasol. Returns its height.
function chorten(P, x, y, z, s, o = {}) {
  const W = o.c || '#f5efe0', B = P.B, Bg = P.Bg;
  B.box(x, y, z, s, .14 * s, s, o.foot || '#a9a294').box(x, y + .14 * s, z, .86 * s, .32 * s, .86 * s, W).box(x, y + .4 * s, z, .88 * s, .035 * s, .88 * s, RED).box(x, y + .46 * s, z, .96 * s, .06 * s, .96 * s, W);
  for (let i = 0; i < 3; i++) B.box(x, y + (.52 + i * .07) * s, z, (.78 - i * .12) * s, .07 * s, (.78 - i * .12) * s, W);
  B.post(x, y + .73 * s, z, .2 * s, .32 * s, W, .29 * s, 14).post(x, y + 1.05 * s, z, .29 * s, .07 * s, W, .16 * s, 14).box(x, y + 1.12 * s, z, .2 * s, .09 * s, .2 * s, W);
  (o.red ? B : Bg).post(x, y + 1.21 * s, z, .085 * s, .42 * s, o.red ? RED : GOLD, .025 * s, 10); Bg.post(x, y + 1.52 * s, z, .11 * s, .02 * s, GOLD, .11 * s, 10).post(x, y + 1.63 * s, z, .035 * s, .08 * s, GOLD, .004, 6);
  return 1.71 * s;
}
// a small stupa of the Indian kind, s wide at its base: square foot, drum, dome, a little square railing and a mast with parasols
function miniStupa(P, x, y, z, s, c, o = {}) {
  const B = o.wall ? P.Bw : P.B, M = o.gold ? P.Bg : B, mc = o.gold ? GOLD : c;
  B.box(x, y, z, s, .2 * s, s, o.base || c).box(x, y + .2 * s, z, .84 * s, .1 * s, .84 * s, c).post(x, y + .3 * s, z, .37 * s, .2 * s, c, .37 * s, 14).post(x, y + .5 * s, z, .37 * s, .15 * s, c, .31 * s, 14).post(x, y + .65 * s, z, .31 * s, .11 * s, c, .2 * s, 14).post(x, y + .76 * s, z, .2 * s, .055 * s, c, .07 * s, 14).box(x, y + .8 * s, z, .17 * s, .08 * s, .17 * s, c);
  M.post(x, y + .88 * s, z, .03 * s, .3 * s, mc, .012 * s, 6); for (let i = 0; i < 3; i++) M.post(x, y + (.96 + i * .075) * s, z, (.13 - i * .035) * s, .02 * s, mc, (.12 - i * .035) * s, 10);
  return 1.2 * s;
}
// a row of prayer wheels on a low wall under a narrow roof, along x or along z. The drums are plain brass.
function wheelRow(P, k, x1, z1, x2, z2, y = 0, roofc = RED) {
  const B = P.B, L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(3, Math.round(L / .8)), ax = Math.abs(x2 - x1) > Math.abs(z2 - z1), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, bx = (w, h, d, c, yy) => ax ? B.box(cx, yy, cz, w, h, d, c) : B.box(cx, yy, cz, d, h, w, c);
  bx(L + .6, .72, .62, '#efe9db', y); bx(L + .6, .1, .5, RED, y + 1.6); bx(L + 1, .08, 1.05, roofc, y + 1.72);
  for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t; P.Bg.post(x, y + .9, z, .21, .5, i % 2 ? BRASS : '#b8762c', .21, 10); B.post(x, y + .72, z, .03, .9, DARK, .03, 4); }
  for (let i = 0; i <= n; i += 4) { const t = Math.min(1, i / n), x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t; B.box(x, y + .72, z, .11, .9, .11, RED); }
  k.block(cx, cz, ax ? L + .6 : .7, ax ? .7 : L + .6, y - .5, y + 1.8);
}
// a mani wall: a long low wall of dry stone with flat stones laid along its top (plain here: the real ones are carved with prayers)
function maniWall(P, k, g, x, z, len, c) {
  k.box(x, -.3, z, 1.5, 1.35, len, c, 'rock'); for (let i = 0, n = Math.round(len / .5); i < n; i++) P.B.box(x + g.rg(-.42, .42), 1.05 + g.rg(0, .06), z - len / 2 + (i + .5) * len / n, g.rg(.45, .8), .07, g.rg(.34, .5), g.pick(['#8f8778', '#a39a88', '#7d7568', '#b3a58c', '#c9bda6']), g.rg(-.5, .5));
}
const seat = (P, k, x, y, z, turn, c = '#9a948a') => { turn ? P.B.box(x, y, z, .5, .42, 1.9, c).box(x, y + .42, z, .62, .09, 2.1, lt(c, .15)) : P.B.box(x, y, z, 1.9, .42, .5, c).box(x, y + .42, z, 2.1, .09, .62, lt(c, .15)); k.block(x, z, turn ? .6 : 2, turn ? 2 : .6, y, y + .9); };
const lampAt = (P, k, x, y, z, h = 3.6) => { P.B.post(x, y, z, .14, .3, '#2f3437', .09, 8).post(x, y + .3, z, .055, h - .3, '#3a4043', .045, 6).box(x, y + h, z, .28, .05, .28, '#2f3437'); P.Bl.post(x, y + h + .05, z, .12, .26, '#ffd27a', .09, 6); k.block(x, z, .3, .3, y, y + h); };
const roundBlock = (k, x, z, r, y0 = 0, y1 = 99) => { for (const a of [.3, .78, 1.27]) k.block(x, z, 2 * r * Math.cos(a), 2 * r * Math.sin(a), y0, y1); };
// a low parapet with a coping, along x or z
const parapet = (P, k, x, z, w, d, y, c = WHITE, cap = RED) => { P.B.box(x, y - .5, z, w, 1.35, d, c).box(x, y + .85, z, w + .14, .1, d + .14, cap); k.block(x, z, w, d, y - 1, y + 1.2); };

// ---- a knoll with a level top (half-sizes px by pz around (0, cz), H high, flanks L long) and a stair of two flights cut into its south face ----
function knoll(k, g, { cz, px, pz, H, L, stone, sw = 3.6 }) {
  const zt = cz + pz, zf = zt + L, H1 = H * .5, zl1 = zf - (L - 3) / 2, zl2 = zl1 - 3, o1 = g.rg(0, 6), o2 = g.rg(0, 6), amp = Math.min(1, H / 9);
  const hill = (x, z) => { const d = Math.hypot(Math.max(0, Math.abs(x) - px), Math.max(0, Math.abs(z - cz) - pz)); return d >= L ? 0 : H * (.5 + .5 * Math.cos(PI * d / L)); };
  const hs = z => z >= zf ? 0 : z >= zl1 ? H1 * (zf - z) / (zf - zl1) : z >= zl2 ? H1 : z >= zt ? H1 + (H - H1) * (zl2 - z) / (zl2 - zt) : H;
  k.height = (x, z) => { const h0 = hill(x, z); if (h0 <= 0 || h0 >= H) return h0; const t = h0 / H, hh = h0 + 4 * t * (1 - t) * amp * (Math.sin(x * .23 + o1) * Math.sin(z * .19 + o2) * 1.2 + Math.sin(x * .57 + z * .41 + o1) * .45);
    if (z <= zt || Math.abs(x) > sw / 2 + 6) return hh; const c = ss(sw / 2 + .6, sw / 2 + 5.6, Math.abs(x)), s = hs(z) - .3 * ss(zf + .2, zf - 1.6, z) * ss(zt - .2, zt + 1.6, z); return s + (hh - s) * c; };
  k.stairs(0, zf, sw, 0, H1, zf - zl1, stone, { rise: .25, m: 'wall' }); k.box(0, H1 - .5, (zl1 + zl2) / 2, sw, .5, 3.1, stone, 'wall', { top: 1, solid: false }); k.stairs(0, zl2, sw, H1, H, zl2 - zt, stone, { rise: .25, m: 'wall' });
  for (let z = zt + 1; z < zf + 2; z += 3.5) g.keep(0, z, sw / 2 + 2.4);
  return { zt, zf };
}

// ---- the prayer hall: a plinth with steps, a porch of red pillars, a room the visitor can enter ----
// o: { x, zb (the back wall), y, w, d, h, c, stone, ph, roof: 'flat' (a lantern storey, gilded when o.gilt) or 'pagoda' (pitched roofs in two tiers, rc),
//      faith: 'b' Buddhist emblems, anything else none; inside: 'gompa' (default), 'wheels' or 'plain'; shrine(x, y, z): what stands at the back of a plain hall }
function prayerHall(k, g, P, o) {
  const { B, Bg, Bf, Bl } = P, { x = 0, zb, y = 0, w, d, h } = o, S = g.size, C = o.c || WHITE, t = .55, a = w / 2, zF = zb + d, hz = zb + d / 2, ins = o.ins ?? h * .06, pd = 3.4, stone = o.stone || '#a9a294', bud = o.faith === 'b', pag = o.roof === 'pagoda';
  const ph = o.ph ?? .9, fy = g.plinth(x, zb + (d + pd + .2) / 2, w + 3.2, d + pd + 2.6, ph, stone, { y, steps: 'S', sw: Math.min(7, w * .45) });
  const phh = Math.min(3.6, h - 2.2), dw = Math.min(3, w * .2), dh = Math.min(3.2, phh - .1), pw = Math.min(w - 2.6, 6 + S * 4 + (w > 16 ? 2 : 0)), wing = a - pw / 2;
  k.arch(x, fy, zF - t / 2, w, h, t, dw, dh, C, { flat: 1, m: 'smooth', trim: '#c79a3a' }); k.box(x, fy, zb + t / 2, w, h, t, C, 'smooth'); for (const s of [-1, 1]) k.box(x + s * (a - t / 2), fy, hz, t, h, d - 2 * t, C, 'smooth');
  // leaning outer faces on the sides and the back, and windows
  face(B, [x + a + ins, fy, zF], [x + a + ins, fy, zb - ins], [x + a, fy + h, zb], [x + a, fy + h, zF], C); face(B, [x + a + ins, fy, zb - ins], [x - a - ins, fy, zb - ins], [x - a, fy + h, zb], [x + a, fy + h, zb], C); face(B, [x - a - ins, fy, zb - ins], [x - a - ins, fy, zF], [x - a, fy + h, zF], [x - a, fy + h, zb], C);
  face(B, [x + a, fy, zF], [x + a + ins, fy, zF], [x + a, fy + h, zF], [x + a, fy + h, zF], C); face(B, [x - a - ins, fy, zF], [x - a, fy, zF], [x - a, fy + h, zF], [x - a, fy + h, zF], C);
  const q2 = { x, y: fy, z: hz, w: w + 2 * ins, d: d + 2 * ins, h, ins }, qf = { x, y: fy, z: hz, w, d, h, ins: 0 }, ns = Math.max(2, Math.round(d / 3.6));
  for (const f of 'EW') for (let i = 0; i < ns; i++) win(B, q2, f, (i - (ns - 1) / 2) * (d - 2.4) / ns, h * .56, .95, Math.min(1.4, h * .2));
  for (let i = 0; i < 3; i++) win(B, q2, 'N', (i - 1) * w * .28, h * .6, .9, Math.min(1.2, h * .18));
  if (wing > 2.3) for (const s of [-1, 1]) for (const v of h > 6.6 ? [h * .16, h * .56] : [h * .46]) win(B, qf, 'S', s * (pw / 2 + wing / 2 + .15), v, Math.min(1, wing - 1.5), Math.min(1.35, h * .2));
  // the ceiling, a white ledge and the dark red band with its gilt discs
  const ry = fy + h, bh = Math.min(1.1, h * .14), ty = ry + .42 + bh; let top;
  B.box(x, ry, hz, w + .3, .3, d + .3, dk(TIMBER, .25)).box(x, ry + .3, hz, w + .7, .12, d + .7, lt(C, .4)).box(x, ry + .42, hz, w + .5, bh, d + .5, RED);
  for (let i = 0, n = Math.max(2, Math.round(w / 1.8)); i < n; i++) Bg.box(x + (i - (n - 1) / 2) * (w - .9) / (n - 1), ry + .42 + bh / 2 - .13, zF + .27, .26, .26, .04, GOLD);
  if (!pag) {   // a flat roof with a lantern storey
    B.box(x, ty, hz, w + .74, .13, d + .74, lt(C, .4)).box(x, ty + .13, hz, w + .2, .04, d + .2, g.white(MUD));
    const lw = w * .5, ld = d * .46, lz = hz - d * .1, lh = 2.6 + S * 1.2; top = leanBlock(B, { x, y: ty + .17, z: lz, w: lw, d: ld, h: lh, ins: .12, c: o.upper || C }, { band: .45, low: 1, roof: g.white(MUD) });
    if (o.gilt) top = hip(Bg, x, top - .04, lz, lw + 2.4, ld + 2.4, 1.5, g.white(GOLD, .5), { rw: lw * .42, rd: .18, under: '#8a6a22' });
    pinnacle(Bg, x, top, lz, 1 + S * .2); top += 1.8;
    if (bud) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) banner(Bg, x + sx * (a - .5), ty + .17, hz + sz * (d / 2 - .5), 1 + S * .25);
      const wy = ty + 1.2, wz = zF - .45; k.add(new T.TorusGeometry(.6, .085, 6, 20), x, wy, wz, 1, 1, 1, GOLD, 'gold'); Bg.box(x, wy - .6, wz, .06, 1.2, .06, GOLD).box(x, wy - .03, wz, 1.2, .06, .06, GOLD).post(x, ty + .17, wz, .34, .12, GOLD, .22, 8).post(x, ty + .29, wz, .1, .32, GOLD, .08, 6); }
  } else {   // pitched roofs in two tiers, the way of the wet eastern hills
    const e = 1.7, z0 = zb - e, z1 = zF + pd + .7, rc = o.rc || '#a8362a', r1 = 2 + S * .8, lw = w * .46, ld = d * .44, lh = 2.1 + S * .8, under = '#6a4a33';
    B.box(x, ty - .06, (z0 + z1) / 2, w + 2 * e - .5, .14, z1 - z0 - .5, dk(TIMBER, .1));
    const uy = hip(Bf, x, ty + .06, (z0 + z1) / 2, w + 2 * e, z1 - z0, r1, g.white(rc), { rw: lw + .5, rd: ld + .5, rz: hz, under }) - .4;
    B.box(x, uy, hz, lw, lh, ld, o.upper || '#8a3a2c').box(x, uy + lh - .3, hz, lw + .16, .3, ld + .16, '#d8a23a');
    for (const f of 'SEWN') { const q3 = { x, y: uy, z: hz, w: lw, d: ld, h: lh, ins: 0 }, fw = f === 'S' || f === 'N' ? lw : ld, m = Math.max(2, Math.round(fw / 1.5)); for (let i = 0; i < m; i++) fbox(B, q3, f, (i - (m - 1) / 2) * (fw - .5) / m, lh * .34, (fw - .5) / m - .22, lh * .38, .05, '#e9dcb8'); }
    top = hip(Bf, x, uy + lh, hz, lw + 2.8, ld + 2.8, 1.4 + S * .5, g.white(o.rc2 || '#c29a2e'), { rw: .5, rd: .5, under }); pinnacle(Bg, x, top - .05, hz, 1 + S * .2); top += 1.8;
  }
  // the porch: pillars, a stack of painted beams, and the timber gallery above it with its striped curtain
  const pz = zF + pd - .45, xs = pw > 8 ? [-pw / 2, -pw / 6, pw / 6, pw / 2] : [-pw / 2, pw / 2];
  for (const px of xs) { pillar(B, x + px, fy, pz, phh); k.block(x + px, pz, .5, .5, fy, fy + phh); }
  B.box(x, fy + phh, zF + pd / 2, pw + 1.3, .2, pd + .1, RED).box(x, fy + phh + .2, zF + pd / 2 + .06, pw + 1.4, .13, pd + .2, '#d8a23a').box(x, fy + phh + .33, zF + pd / 2 + .12, pw + 1.5, .13, pd + .3, '#2f6fae').box(x, fy + phh + .46, zF + pd / 2 + .2, pw + 1.8, .12, pd + .5, '#efe6d0');
  const gy0 = fy + phh + .58, gh = Math.max(.7, ry - gy0 - .25); B.box(x, gy0, zF + .3, pw, gh, .6, TIMBER).box(x, gy0 + gh, zF + .34, pw + .3, .12, .8, RED).box(x, gy0 + gh * .62, zF + .62, pw + .04, gh * .38, .04, DARK).box(x, gy0 + gh * .72, zF + .65, pw + .04, .07, .02, '#efe6d0').box(x, gy0 + gh * .86, zF + .65, pw + .04, .07, .02, '#efe6d0');
  for (let i = 0, m = Math.max(3, Math.round(pw / 1.5)); i < m; i++) B.box(x + (i - (m - 1) / 2) * pw / m, gy0 + gh * .1, zF + .62, pw / m - .3, gh * .46, .03, '#d9cba6');
  for (const s of [-1, 1]) { if (pw / 2 - dw / 2 > 2) B.box(x + s * (dw / 2 + 1.25), fy + .5, zF + .04, 1.5, dh - .7, .05, s > 0 ? '#c9873a' : '#35608c').box(x + s * (dw / 2 + 1.25), fy + .42, zF + .03, 1.66, dh - .54, .04, '#c79a3a'); B.box(x + s * (dw / 2 + Math.sin(.3) * dw / 4), fy, zF - t - Math.cos(.3) * dw / 4, dw / 2, dh, .07, '#8a2c24', PI / 2 - s * .3); }
  // inside
  const iw = w - 2 * t, id = d - 2 * t, z0 = zb + t, z1 = zF - t, mode = o.inside || 'gompa';
  B.box(x, fy + .01, hz, iw, .04, id, mode === 'plain' ? '#7d766a' : '#6e4630'); for (const [bx, bz, bw, bd] of [[x, z0 + .04, iw, .06], [x - iw / 2 + .04, hz, .06, id], [x + iw / 2 - .04, hz, .06, id]]) B.box(bx, fy, bz, bw, 1.1, bd, '#7d2a24').box(bx, fy + 1.1, bz, bw, h - 1.9, bd, '#b98a4a').box(bx, fy + h - .8, bz, bw, .8, bd, '#2f5c6e');
  if (mode === 'gompa') {   // pillars, facing rows of seats, the altar with its lamps, the shelves of books
    const np = Math.max(1, Math.round(id / 3.6) - 1), pxo = iw * .27; for (const s of [-1, 1]) for (let j = 0; j < np; j++) { const pzz = z0 + id * (j + 1) / (np + 1) + .6; pillar(B, x + s * pxo, fy, pzz, h); k.block(x + s * pxo, pzz, .5, .5, fy, fy + h); }
    const bl = id - 5.2, bzc = z1 - 1.2 - bl / 2; for (const s of [-1, 1]) for (const e of [-1.25, 1.25]) { const bxx = x + s * (pxo + e); if (Math.abs(bxx - x) > iw / 2 - .7 || Math.abs(bxx - x) < dw / 2 + .5 || bl < 2) continue; B.box(bxx, fy, bzc, .86, .3, bl, '#6d1f2a').box(bxx, fy + .3, bzc, .76, .05, bl - .1, '#c58a2f').box(bxx - s * .72 * Math.sign(e), fy, bzc, .36, .42, bl, '#4a2f22'); k.block(bxx, bzc, .9, bl, fy, fy + .7); }
    const aw = iw * .4, az = z0 + 1.1, ch = h - 2.5;
    B.box(x, fy, az, aw, .95, 1.3, '#8a2c24').box(x, fy + .2, az + .66, aw - .3, .6, .03, '#c79a3a').box(x, fy + .95, az - .3, aw * .7, .4, .6, '#8a2c24');
    B.box(x, fy + 1.35, z0 + .3, aw, ch, .5, '#7d2a24').box(x, fy + 1.35 + ch, z0 + .34, aw + .3, .2, .64, '#c79a3a');   // the shrine cabinet: three niches, left empty
    for (let i = -1; i <= 1; i++) { const nx = x + i * aw * .32, nw = aw * (i ? .24 : .3), nh = ch * (i ? .7 : .84); B.box(nx, fy + 1.5, z0 + .56, nw + .16, nh + .16, .03, '#c79a3a').box(nx, fy + 1.58, z0 + .58, nw, nh, .03, '#2b1d1b'); }
    for (let i = 0; i < 9; i++) { Bl.post(x + (i - 4) * aw * .1, fy + 1.03, az + .45, .04, .13, '#ffd27a', .008, 5); Bg.post(x + (i - 4) * aw * .1, fy + .95, az + .45, .035, .08, GOLD, .07, 6); if (i % 2 === 0) Bg.post(x + (i - 4) * aw * .075, fy + 1.35, az - .28, .09, .1, GOLD, .13, 8); }
    k.block(x, az - .2, aw, 1.9, fy, fy + 1.4);
    for (const s of [-1, 1]) { const sx = x + s * (iw * .36), sw = iw * .2, sh = h - 1.9; B.box(sx, fy + .5, z0 + .3, sw, sh, .5, '#6a2620'); for (let r = 0, nr = Math.floor(sh / .34); r < nr; r++) for (let c2 = 0, nc = Math.max(2, Math.floor(sw / .5)); c2 < nc; c2++) B.box(sx + (c2 - (nc - 1) / 2) * sw / nc, fy + .58 + r * .34, z0 + .57, sw / nc - .1, .2, .05, ['#d9812a', '#e2b33c', '#b8342c'][(r + c2) % 3]); k.block(sx, z0 + .3, sw, .6, fy, fy + sh); }
    for (const s of [-1, 1]) for (let j = 0; j < 2; j++) { const hx = x + s * iw * .12, hzz = z0 + id * (.38 + j * .3); for (let q = 0; q < 4; q++) B.post(hx, fy + h - .5 - (q + 1) * .42, hzz, .2, .42, FLAGS[(q + j + (s > 0 ? 2 : 0)) % 5], .2, 8); }
    for (const s of [-1, 1]) for (let j = 0; j < 2; j++) { const zz = z0 + id * (.34 + j * .36), xx = x + s * (iw / 2 - .1); B.box(xx, fy + 1.5, zz, .04, 2, 1.3, '#8a6a2c').box(xx - s * .02, fy + 1.72, zz, .04, 1.5, 1, j ? '#35608c' : '#8a2c24').box(xx - s * .03, fy + 3.5, zz, .07, .06, 1.5, DARK); }   // hanging cloths, shown plain
  } else if (mode === 'wheels') {   // great prayer wheels that fill the room; the drums are plain
    for (let i = -1; i <= 1; i++) { const wx = x + i * iw * .31, wz = hz - .3, wr = Math.min(.85, iw * .11); Bg.post(wx, fy + .55, wz, wr, 2, i ? BRASS : '#b8762c', wr, 18); B.post(wx, fy, wz, wr * .5, .55, '#7d2a24', wr * .9, 12).post(wx, fy + 2.55, wz, wr * 1.05, .12, RED, wr * .8, 18).post(wx, fy + 2.67, wz, .05, h - 2.67, DARK, .05, 6); for (const b of [.75, 1.55, 2.35]) B.post(wx, fy + b, wz, wr + .02, .07, RED, wr + .02, 18); k.block(wx, wz, wr * 1.9, wr * 1.9, fy, fy + 3); }
    B.box(x, fy, z0 + .5, iw * .5, .8, .7, '#8a2c24'); for (let i = 0; i < 7; i++) { Bl.post(x + (i - 3) * iw * .06, fy + .88, z0 + .6, .04, .13, '#ffd27a', .008, 5); Bg.post(x + (i - 3) * iw * .06, fy + .8, z0 + .6, .035, .08, GOLD, .07, 6); } k.block(x, z0 + .5, iw * .5, .8, fy, fy + 1.2);
  } else { const sy = fy + .3; B.box(x, fy, z0 + 1.5, iw * .56, .3, 2.6, '#8d8777'); if (o.shrine) o.shrine(x, sy, z0 + 1.4); else for (let i = 0; i < 5; i++) { Bl.post(x + (i - 2) * .5, sy + .12, z0 + 1.6, .05, .14, '#ffd27a', .01, 5); Bg.post(x + (i - 2) * .5, sy, z0 + 1.6, .05, .12, GOLD, .09, 6); } k.block(x, z0 + 1.3, iw * .56, 2.4, fy, fy + 1.6); }
  k.light(x, fy + h - 1.2, hz + .6, '#ffb45e', 55, Math.max(w, d) + 8);
  return { fy, zF, zb, hz, ty, top, w, d, door: [x, zF - 2.3], foot: zF + pd + 1.4 + ph * 1.55 };
}

// ---- gompa on a crag: the monastery of the high cold desert, stacked up a rock above the valley floor ----
function crag(k, p, g) {
  const set = g.set, st = g.style, S = g.size, sd = g.chance(.5) ? 1 : -1, stone = mix(set.rock, '#c9bfa9', .45);
  const H = Math.round(10 + S * 7 + Math.min(3, set.slope * 8)), px = 13 + S * 11, pz = 14 + S * 6, L = 20 + S * 9, cz = -12 - S * 6, R = 84 + S * 12;
  const { zt, zf } = knoll(k, g, { cz, px, pz, H, L, stone }), P = kit5(), { B, Bg, Bf } = P;
  g.path([[0, R - 6], [0, zf + .4]], 3.2, mix(set.ground, '#d9cfb8', .5));
  // monks' houses stacked on the slope, each sunk into the rock at its back
  const tiers = S > .55 ? [L * .2, L * .5, L * .8] : [L * .24, L * .64], per = S > .7 ? 3 : 2;
  tiers.forEach((dd, ti) => { for (const s of [-1, 1]) { let x = 5.6 + g.rg(0, 1); const m = per - (S < .3 && ((ti + (s * sd > 0 ? 1 : 0)) % 2) ? 1 : 0);
    for (let i = 0; i < m; i++) { const w = g.rg(6.2, 8.8), d = g.rg(5.4, 6.8), xc = s * (x + w / 2), z = zt + dd + g.rg(-.8, .8); let lo = 1e9, hi = -1e9; for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) { const hh = k.height(xc + u * w / 2, z + v * d / 2); lo = Math.min(lo, hh); hi = Math.max(hi, hh); }
      const y = lo - .6, h = hi - y + g.rg(2.6, 4.6) + (ti === 0 ? .8 : 0); leanBlock(B, { x: xc, y, z, w, d, h, c: WHITE }, { sunk: Math.max(0, k.height(xc, z + d / 2) - y - .2), rabsel: g.chance(.4), roof: g.white(MUD), faces: 'SEW' }); k.block(xc, z, w, d, y - 3, y + h); g.keep(xc, z, Math.max(w, d) * .75); x += w + g.rg(.5, 1.6); } } });
  // the top: court, prayer hall, flag pole, prayer wheels, a low parapet round the edge
  const w = 12 + S * 9, d = 9.5 + S * 4.5, h = 6 + S * 2.8, zb = cz - pz + 5.2, red = S > .45 && g.chance(.6);
  g.pave(0, cz, 2 * px - 1.4, 2 * pz - 1.4, st.pave, H + Y.pave);
  const hall = prayerHall(k, g, P, { zb, y: H, w, d, h, stone, faith: 'b', upper: red ? '#8a3a2c' : WHITE, gilt: S > .5 });
  for (const s of [-1, 1]) { parapet(P, k, s * (px + 2.4) / 2, zt - .25, px - 2.4, .5, H); parapet(P, k, s * (px - .25), cz, .5, 2 * pz, H); } parapet(P, k, 0, cz - pz + .25, 2 * px, .5, H);
  const fx = sd * Math.min(px - 5, w / 2 + 2), fz = zt - 4, fh = 9 + S * 3; flagPole(P, k, fx, H, fz, fh, '#f4f1ea', .4);
  flagString(Bf, [fx, H + fh - .4, fz], [sd * (w / 2 - .5), hall.ty + 1.2, hall.zF - .5], 1.4); flagString(Bf, [fx, H + fh - .4, fz], [sd * (px - .4), H + 1.1, zt - 1], 1); flagString(Bf, [fx, H + fh - .4, fz], [-sd * (w / 2 - .5), hall.ty + 1.2, hall.zF - .5], 2, .42, 2);
  const wx = -sd * (px - 1.3), wl = Math.min(d + 3, 6 + S * 8); wheelRow(P, k, wx, zb + .5, wx, zb + .5 + wl, H);
  chorten(P, sd * (px - 2.4), H, zt - 2.6, 2.2); k.block(sd * (px - 2.4), zt - 2.6, 2.2, 2.2, H, H + 3);
  seat(P, k, sd * (px - 1.3), H, cz + 1, 1);
  // the foot: a row of chortens, a mani wall, a prayer-flag pole
  const nc = 3 + Math.round(S * 4), cx = -sd * 7.2, c0 = zf + 5; k.box(cx, -.3, c0 + (nc - 1) * 2.1, 3.6, .62, nc * 4.2 + .6, stone, 'wall', { top: 1 });
  for (let i = 0; i < nc; i++) { const s = 2.6 + (i === 0 ? .5 : 0); chorten(P, cx, .32, c0 + i * 4.2, s, { red: i % 3 === 2 }); k.block(cx, c0 + i * 4.2, s, s, 0, 4); }
  maniWall(P, k, g, sd * 7.2, zf + 9 + S * 4, 9 + S * 8, mix(set.rock, '#a89c86', .4));
  const tx = sd * 4.4, tz = zf + 2.4; flagPole(P, k, tx, 0, tz, 10, FLAGS[g.ri(0, 4)], -.5);
  flagString(Bf, [tx, 9.6, tz], [cx, 4.6, c0], 1.2); flagString(Bf, [tx, 9.6, tz], [sd * 7.2, 1.3, zf + 5 + S * 4], 1.1, .42, 3); if (nc > 3) flagString(Bf, [cx, 4.4, c0 + 4.2], [cx, 4.4, c0 + (nc - 1) * 4.2], .8, .36, 1);
  g.bench(sd * 5.2, zf + 22 + S * 6, -sd * PI / 2).board(-sd * 3.6, zf + 1.6, sd * .5);
  for (let i = 0; i < 9; i++) { const a = (i + g.rg(.1, .9)) / 9 * TAU, rr = L * g.rg(.3, .9), x = Math.cos(a) * (px + rr), z = cz + Math.sin(a) * (pz + rr), s = g.rg(1.2, 2.8); if (z > cz + pz * .4 && Math.abs(x) < px + 14) continue; k.rock(x, k.height(x, z) + s * .15, z, s * 1.5, s * .9, s * 1.2, set.rock, true); g.keep(x, z, s * 1.6); }
  flush(k, P);
  g.scatter(set.flora === 'none' ? ['grass'] : ['grass', 'grass', 'bush'], 30, px + 10, R + 6, { ok: (x, z) => !(Math.abs(x) < 12 && z > 0) }).birds(4, { y: H + 22 });
  const sx = -sd * (px - 3.7), sz = zb + wl + 2.6;
  return {
    R, ground: set.ground, noTrees: 1, people: Math.round(5 + S * 14),
    ...g.stops([g.at(sd * 1, zf + 12, 0, cz, H + 3), g.at(0, zt - 1.6, 0, hall.hz, H + 4.6), [hall.door[0], hall.door[1], 0, hall.fy + 1.6, zb], g.at(sx, sz, sx - sd * 1.6, sz - 60, H - 3)], g.at(0, Math.min(R - 20, zf + 28 + S * 10), 0, cz, H * .8)),
    see: g.tell(['The way up', ['The courtyard', 'In the high, dry Himalaya a monastery usually crowns a rock above its village, with the monks\' houses stacked below the temples. The walls are typically whitewashed and lean slightly inward, with a dark red band under the flat roofs. The assembly hall usually opens onto a court like this one, where masked dances are often held at the yearly festival.'],
      ['The assembly hall', 'Monks usually sit in facing rows down the length of the hall. Butter lamps typically burn before the altar, and the cloth-wrapped books of the scriptures are often kept in pigeonholes beside it. The niches of this model are empty: the map does not know which images the real hall holds.'],
      ['Prayer wheels', 'Prayer wheels are usually turned clockwise as you walk past them, and chortens and mani walls are typically passed keeping them on your right. ' + VIEW]])
  };
}

// ---- gompa on a forested spur: the monastery of the green Himalaya, on a levelled knoll among the trees ----
function ridge(k, p, g) {
  const set = g.set, st = g.style, S = g.size, sd = g.chance(.5) ? 1 : -1, stone = mix(set.rock, '#9a958a', .5), steep = Math.min(1, set.slope / .4), wet = set.wet;
  const H = Math.round(3 + S * 2 + steep * 4), px = 14 + S * 8, pz = 14.5 + S * 5, L = 11 + H * 1.6, cz = -10 - S * 4, R = 78 + S * 12;
  const { zt, zf } = knoll(k, g, { cz, px, pz, H, L, stone }), P = kit5(), { B, Bg, Bf } = P, rc = g.pick(['#a8362a', '#b8922e', '#8f3226']), tin = g.pick(['#4f7a56', '#a8362a', '#6b7f8a']);
  g.path([[0, R - 6], [0, zf + .4]], 3, mix(set.ground, '#b9b0a0', .6));
  // on the way up: tall poles with long prayer flags (white ones above all in the wet east), a chorten or a row of them, a mani wall
  const np = 2 + Math.round(S * 3); for (let i = 0; i < np; i++) for (const s of [-1, 1]) flagPole(P, k, s * 3.3, 0, zf + 3.5 + i * 4.4 + (s > 0 ? 1.2 : 0), g.rg(6.5, 8.5), wet && g.chance(.7) ? '#f4f1ea' : FLAGS[g.ri(0, 4)], s > 0 ? .3 : PI - .3);
  const nc = 1 + Math.round(S * 2), cx = -sd * 8.6, c0 = zf + 6; k.box(cx, -.3, c0 + (nc - 1) * 2.1, 3.6, .62, nc * 4.2 + .6, stone, 'wall', { top: 1 });
  for (let i = 0; i < nc; i++) { chorten(P, cx, .32, c0 + i * 4.2, 2.7, { red: i % 2 === 1 }); k.block(cx, c0 + i * 4.2, 2.7, 2.7, 0, 4); } g.keep(cx, c0 + (nc - 1) * 2.1, nc * 2.2 + 2);
  if (S > .3) { maniWall(P, k, g, sd * 8.4, zf + 8, 7 + S * 6, mix(set.rock, '#8f8a80', .4)); g.keep(sd * 8.4, zf + 8, 5 + S * 3); }
  if (!wet) { flagString(Bf, [3.3, 7, zf + 4.7], [-3.3, 6.6, zf + 3.5], 1); flagString(Bf, [3.3, 7, zf + 4.7], [sd * 14, 4, zf + 14], 1.6, .42, 2); }
  // monks' houses at the foot, under pitched sheet roofs
  const nh = 2 + Math.round(S * 2); for (let i = 0; i < nh; i++) { const s = i % 2 ? -sd : sd, w = g.rg(7, 9.5), d = g.rg(5.6, 6.8), x = s * (15.5 + g.rg(0, 3) + (i > 1 ? 1 : 0)), z = zf + 7 + (i > 1 ? 13 : 0) + g.rg(0, 3), h = g.rg(5, 6.2);
    leanBlock(B, { x, y: -.3, z, w, d, h: h + .3, ins: .14, c: WHITE }, { tin: 1, band: .3, sunk: .3, faces: 'SEW' }); tinRoof(P, x, h, z, w - .28, d - .28, 1.5, g.white(tin), WHITE); k.block(x, z, w, d, 0, h); g.keep(x, z, Math.max(w, d) * .72); }
  // the top: court, temple, wheels, a butter-lamp house
  const w = 11 + S * 8, d = 9 + S * 4, h = 5.6 + S * 2.4, zb = cz - pz + 5.2;
  g.pave(0, cz, 2 * px - 1.4, 2 * pz - 1.4, st.pave, H + Y.pave);
  const hall = prayerHall(k, g, P, { zb, y: H, w, d, h, stone, faith: 'b', roof: wet ? 'pagoda' : 'flat', rc, gilt: 1, upper: wet ? '#8a3a2c' : WHITE });
  for (const s of [-1, 1]) { parapet(P, k, s * (px + 2.4) / 2, zt - .25, px - 2.4, .5, H, WHITE, '#8d8777'); parapet(P, k, s * (px - .25), cz, .5, 2 * pz, H, WHITE, '#8d8777'); } parapet(P, k, 0, cz - pz + .25, 2 * px, .5, H, WHITE, '#8d8777');
  if (wet) for (const s of [-1, 1]) for (let i = 0, n = Math.floor((px - 4.4) / 2.3); i < n; i++) flagPole(P, k, s * (4.6 + i * 2.3), H, zt - 1.1, g.rg(5.4, 7), g.chance(.75) ? '#f4f1ea' : FLAGS[g.ri(0, 4)], s > 0 ? .2 : PI - .2);
  else { const fx = sd * Math.min(px - 5, w / 2 + 2), fz = zt - 4; flagPole(P, k, fx, H, fz, 9.5, '#f4f1ea', .4); flagString(Bf, [fx, H + 9.1, fz], [sd * (w / 2 - .5), hall.ty + 1.2, hall.zF - .5], 1.4); flagString(Bf, [fx, H + 9.1, fz], [-sd * (px - .6), H + 1.2, zt - 1], 1.8, .42, 2); }
  const wx = -sd * (px - 1.3), wl = Math.min(d + 3, 6 + S * 8); wheelRow(P, k, wx, zb + .5, wx, zb + .5 + wl, H, wet ? rc : RED);
  chorten(P, sd * (px - 2.6), H, zt - 4.4, 2.3); k.block(sd * (px - 2.6), zt - 4.4, 2.3, 2.3, H, H + 3);
  // the butter-lamp house: a small stone room whose windows glow
  const lx = -sd * (px - 3), lz = zt - 4.6; B.box(lx, H, lz, 3, 2.5, 3, WHITE).box(lx, H + 2.2, lz, 3.12, .3, 3.12, RED); for (const [ax, az] of [[0, 1], [1, 0], [-1, 0]]) P.Bl.box(lx + ax * 1.5, H + .9, lz + az * 1.5, ax ? .06 : 1.5, 1, ax ? 1.5 : .06, '#ffbe5c'); for (const [ax, az] of [[0, 1], [1, 0], [-1, 0]]) for (const u of [-.25, .25]) B.box(lx + ax * 1.53 + (ax ? 0 : u), H + .9, lz + az * 1.53 + (ax ? u : 0), ax ? .04 : .06, 1, ax ? .06 : .04, DARK);
  hip(Bf, lx, H + 2.5, lz, 4.4, 4.4, 1.1, g.white(wet ? rc : '#6b6f72'), { rw: .2, rd: .2, under: '#6a4a33' }); k.block(lx, lz, 3, 3, H, H + 3);
  seat(P, k, sd * (px - 1.3), H, cz + 1, 1);
  g.bench(sd * 5.4, zf + 20 + S * 5, -sd * PI / 2).board(-sd * 4.6, zf + 1.6, sd * .5);
  flush(k, P);
  g.keep(0, cz, Math.max(px, pz) + 1);
  g.trees(Math.round(26 + S * 12), Math.max(px, pz) + 5, R + 22, { ok: (x, z) => !(Math.abs(x) < 7 && z > zt) }).scatter(['bush', 'bush', 'flower', 'grass'], 34, Math.max(px, pz) + 3, R, { ok: (x, z) => !(Math.abs(x) < 5 && z > zt) }).birds(4, { y: H + 20 });
  const sx = -sd * (px - 3.7), sz = zb + wl + 2.6;
  return {
    R, ground: set.ground, people: Math.round(5 + S * 14),
    ...g.stops([g.at(sd * 1, zf + 11, 0, cz, H + 3.4), g.at(0, zt - 1.6, 0, hall.hz, H + 4.4), [hall.door[0], hall.door[1], 0, hall.fy + 1.6, zb], g.at(sx, sz, sx - sd * 1.6, sz - 60, H - 2)], g.at(0, Math.min(R - 20, zf + 26 + S * 8), 0, cz, H + 3)),
    see: g.tell(['The way up', ['The courtyard', wet ? 'In the wet eastern Himalaya a monastery usually stands on a levelled spur among the trees. The temple is typically a whitewashed block under a broad pitched roof, often of painted metal sheets, with a small upper storey under a second roof. Tall poles with long white prayer flags often line the way up and the edge of the court.'
      : 'In the forested Himalaya a monastery usually stands on a levelled spur among the trees, with the monks\' houses below it. The temple is typically whitewashed, its walls leaning slightly inward, with a dark red band under the roof and gilded ornaments above. Strings of prayer flags in five colours are often hung from a tall pole in the court.'],
      ['The prayer hall', 'Monks usually sit in facing rows down the length of the hall. Butter lamps typically burn before the altar, and the cloth-wrapped books of the scriptures are often kept in pigeonholes beside it. The niches of this model are empty: the map does not know which images the real hall holds.'],
      ['Prayer wheels', 'Prayer wheels are usually turned clockwise as you walk past them, and chortens are typically passed keeping them on your right. ' + VIEW]])
  };
}

// ---- the hall of a newer monastery of the plains: plastered walls, a verandah of columns, a roof in tiers ----
// o: { x, zb, w, d, h, c, rc, trim, col, stone, tiers, fin: 'stupa' | 'spire' | '' }
function tieredHall(k, g, P, o) {
  const { B, Bg, Bf, Bl } = P, { x = 0, zb, w, d, h, rc } = o, C = o.c, S = g.size, t = .5, a = w / 2, zF = zb + d, hz = zb + d / 2, vd = 3.2, trim = o.trim || lt(C, .3), ph = 1.1;
  const fy = g.plinth(x, zb + (d + vd) / 2, w + 3, d + vd + 2.4, ph, o.stone, { steps: 'S', sw: Math.min(8, w * .5) }), dw = Math.min(3, w * .2), dh = Math.min(3.2, h - 1.3);
  k.arch(x, fy, zF - t / 2, w, h, t, dw, dh, C, { m: 'smooth', trim, round: 1 }); k.box(x, fy, zb + t / 2, w, h, t, C, 'smooth'); for (const s of [-1, 1]) k.box(x + s * (a - t / 2), fy, hz, t, h, d - 2 * t, C, 'smooth');
  const q = { x, y: fy, z: hz, w, d, h, ins: 0 }, wn = (f, u) => { fbox(B, q, f, u, h * .26, 1.1, h * .46, .06, '#3d4a50'); fbox(B, q, f, u, h * .26 - .14, 1.5, .14, .2, trim); fbox(B, q, f, u, h * .72, 1.5, .16, .24, trim); };
  const nf = Math.max(1, Math.floor((a - dw / 2 - 1) / 2.7)); for (const s of [-1, 1]) for (let i = 0; i < nf; i++) wn('S', s * (dw / 2 + 1.7 + i * (a - dw / 2 - 1.8) / nf));
  const nsd = Math.max(2, Math.round(d / 3.2)); for (const f of 'EWN') for (let i = 0; i < nsd; i++) wn(f, (i - (nsd - 1) / 2) * ((f === 'N' ? w : d) - 2) / nsd);
  B.box(x, fy, hz, w + .24, .5, d + .24, dk(C, .14));
  // the verandah
  const nc = Math.max(4, 2 * Math.round(w / 6.4)), cz2 = zF + vd - .45, ch = h - .5;
  for (let i = 0; i < nc; i++) { const cx = x - a + .5 + i * (w - 1) / (nc - 1); B.box(cx, fy, cz2, .62, .3, .62, trim).post(cx, fy + .3, cz2, .23, ch - .6, o.col || C, .2, 10).box(cx, fy + ch - .3, cz2, .6, .3, .6, trim); k.block(cx, cz2, .5, .5, fy, fy + ch); }
  B.box(x, fy + ch, zF + vd / 2 - .2, w + .5, .5, vd + .5, trim);
  // the roofs
  const e = 1.5, y1 = fy + h, z0r = zb - e, z1r = zF + vd + .5, r1 = 1.7 + S * .7, uw = w * .62, ud = d * .56, uh = 1.5 + S * .6, under = dk(rc, .5), rcs = g.white(rc);
  B.box(x, y1, hz, w + .3, .14, d + .3, dk(C, .3));
  const y2 = hip(Bf, x, y1 + .1, (z0r + z1r) / 2, w + 2 * e, z1r - z0r, r1, rcs, { rw: uw + .4, rd: ud + .4, rz: hz, under }) - .3;
  B.box(x, y2, hz, uw, uh, ud, C).box(x, y2 + uh * .3, hz, uw + .06, uh * .42, ud * .8, '#3d4a50').box(x, y2 + uh * .3, hz, uw * .86, uh * .42, ud + .06, '#3d4a50').box(x, y2 + uh - .16, hz, uw + .2, .16, ud + .2, trim);
  let top = y2 + uh, tw = uw, td = ud;
  if (o.tiers === 3) { top = hip(Bf, x, top, hz, tw + 2.4, td + 2.4, 1.2 + S * .4, rcs, { rw: tw * .5 + .3, rd: td * .5 + .3, under }) - .25; tw *= .5; td *= .5; B.box(x, top, hz, tw, 1.1, td, C).box(x, top + .3, hz, tw + .05, .5, td + .05, '#3d4a50'); top += 1.1; }
  top = hip(Bf, x, top, hz, tw + 2.4, td + 2.4, 1.4 + S * .6, rcs, { rw: o.fin === 'stupa' ? 1.5 : Math.max(.3, tw * .4), rd: o.fin === 'stupa' ? 1.5 : .3, under });
  if (o.fin === 'stupa') top += miniStupa(P, x, top - .1, hz, 2.3 + S * .8, '#f1ecdf', { gold: 1 });
  else if (o.fin === 'spire') { Bg.post(x, top - .1, hz, .5, .5, GOLD, .28, 10).post(x, top + .4, hz, .28, 2.2 + S, GOLD, .02, 10); top += 2.6 + S; }
  else { B.box(x, top - .06, hz, Math.max(.6, tw * .4) + .5, .22, .3, dk(rc, .3)); for (const s of [-1, 1]) Bg.post(x + s * (Math.max(.3, tw * .4) / 2 + .2), top + .1, hz, .14, .5, GOLD, .03, 6); top += .5; }
  // inside: an open floor to sit on, a dais with lamps and flowers, a throne left empty
  const iw = w - 2 * t, id = d - 2 * t, z0 = zb + t;
  B.box(x, fy + .01, hz, iw, .04, id, '#8a7f70'); for (let i = -1; i <= 1; i += 2) for (let j = 0; j < Math.floor(id / 2.4) - 1; j++) B.box(x + i * iw * .26, fy + .05, z0 + 4 + j * 2.2, iw * .34, .03, 1.5, j % 2 ? '#8a2c24' : '#a5612a');
  B.box(x, fy, z0 + 1.5, iw * .5, .5, 2.6, lt(C, .1)).box(x, fy + .5, z0 + .9, iw * .3, .5, 1.2, '#c79a3a').box(x, fy + 1, z0 + .34, iw * .26, h - 2.6, .1, '#8a2c24').box(x, fy + 1.1, z0 + .4, iw * .2, h - 2.9, .06, '#c79a3a');
  Bg.post(x, fy + 1, z0 + 1, .7, .16, GOLD, .82, 14).post(x, fy + 1.16, z0 + 1, .86, .08, GOLD, .7, 14);   // the lotus seat, with nothing on it
  for (let i = 0; i < 7; i++) { Bl.post(x + (i - 3) * iw * .06, fy + .62, z0 + 2.4, .04, .13, '#ffd27a', .008, 5); Bg.post(x + (i - 3) * iw * .06, fy + .5, z0 + 2.4, .04, .12, GOLD, .08, 6); if (i % 2) B.post(x + (i - 3) * iw * .07, fy + .5, z0 + 2, .13, .14, ['#e24a86', '#f3c53b', '#ffffff'][i % 3], .17, 8); }
  k.block(x, z0 + 1.4, iw * .5, 2.7, fy, fy + 1.6);
  k.light(x, fy + h - 1, hz + .6, '#ffc27a', 50, Math.max(w, d) + 8);
  return { fy, zF, zb, hz, ty: y1, top, w, d, door: [x, zF - 2.2], foot: zF + vd + 1.2 + ph * 1.55 };
}

// a run of broken wall from (x1, z1) to (x2, z2), along x or along z: pieces of uneven height, with an optional doorway [where along it, how wide]
function brokenWall(P, k, g, x1, z1, x2, z2, t, h0, h1, c, gap) {
  const ax = Math.abs(x2 - x1) > Math.abs(z2 - z1), L = ax ? Math.abs(x2 - x1) : Math.abs(z2 - z1), n = Math.max(1, Math.round(L / 2.3)), sx = ax ? Math.sign(x2 - x1) : 0, sz = ax ? 0 : Math.sign(z2 - z1), cuts = [0, L];
  for (let i = 1; i < n; i++) cuts.push(i * L / n); if (gap) cuts.push(Math.max(0, gap[0] - gap[1] / 2), Math.min(L, gap[0] + gap[1] / 2)); cuts.sort((p, q) => p - q);
  for (let i = 0; i + 1 < cuts.length; i++) { const a0 = cuts[i], a1 = cuts[i + 1], m = (a0 + a1) / 2; if (a1 - a0 < .12 || (gap && Math.abs(m - gap[0]) < gap[1] / 2)) continue;
    const h = g.rg(h0, h1), x = x1 + sx * m, z = z1 + sz * m, w = ax ? a1 - a0 + .02 : t, d = ax ? t : a1 - a0 + .02; P.Bw.box(x, -.2, z, w, h + .2, d, c);
    if (g.chance(.45)) P.Bw.box(x + (ax ? g.rg(-.3, .3) : 0), h, z + (ax ? 0 : g.rg(-.3, .3)), ax ? (a1 - a0) * .5 : t * .8, g.rg(.15, .45), ax ? t * .8 : (a1 - a0) * .5, dk(c, .07)); k.block(x, z, w, d, 0, h); }
}
// the remains of a monastery court: an outer wall, a range of cells on three sides, the stumps of verandah pillars, a shrine platform at the back
function cells(P, k, g, cx, cz, Q, c, hi = 1) {
  const a = Q / 2, t = 1, cd = 3, x0 = cx - a, x1 = cx + a, z0 = cz - a, z1 = cz + a, n = Math.max(3, Math.round((Q - 2 * t) / 3.1)), cw = (Q - 2 * t) / n, W = (...q) => brokenWall(P, k, g, ...q);
  W(x0, z1, x1, z1, t, .5 * hi, 1.5 * hi, c, [a, 3.2]); W(x0, z0, x1, z0, t, 1.7 * hi, 3.1 * hi, c); W(x0, z0 + t / 2, x0, z1 - t / 2, t, 1 * hi, 2.5 * hi, c); W(x1, z0 + t / 2, x1, z1 - t / 2, t, 1 * hi, 2.5 * hi, c);
  for (const s of [-1, 1]) { const xi = cx + s * (a - t - cd); for (let i = 0; i < n; i++) { const zz = z0 + t + i * cw; W(xi, zz, xi, zz + cw, .6, .5 * hi, 1.5 * hi, c, [cw / 2, 1.4]); if (i) W(cx + s * (a - t / 2), zz, xi, zz, .55, .7 * hi, 1.9 * hi, c); } }
  const m = Math.max(2, Math.round((Q - 2 * (t + cd)) / 3.1)), mw = (Q - 2 * (t + cd)) / m, zi = z0 + t + cd;
  for (let i = 0; i < m; i++) { const xx = x0 + t + cd + i * mw, mid = Math.abs(i - (m - 1) / 2) < .6; W(xx, zi, xx + mw, zi, .6, .6 * hi, 1.6 * hi, c, [mw / 2, mid ? 2.2 : 1.4]); if (i && !(mid && m % 2 === 0)) W(xx, z0 + t / 2, xx, zi, .55, .8 * hi, 2 * hi, c); }
  // the court: brick paving, pillar stumps of the verandah, a well, the shrine platform before the middle cell
  const ci = a - t - cd; g.pave(cx, cz + cd / 2, 2 * ci - .8, 2 * ci + cd - 2.4, dk(c, .12));
  for (const s of [-1, 1]) for (let i = 0; i < n - 1; i++) P.B.post(cx + s * (ci - 2.3), 0, z0 + t + cd + 2.3 + i * cw, .26, g.rg(.25, .9), '#b3a896', .22, 8); for (let i = 1; i < m; i++) P.B.post(x0 + t + cd + i * mw, 0, zi + 2.3, .26, g.rg(.25, .9), '#b3a896', .22, 8);
  P.Bw.box(cx, 0, zi + 2.2, 5.2, .7, 3.4, c).box(cx, .7, zi + 1.4, 3.4, .5, 1.5, dk(c, .06)).box(cx, 0, zi + 4.2, 2.2, .35, .7, c); k.block(cx, zi + 2.2, 5.2, 3.4, 0, 1.3);
  const wxx = cx - ci * .5, wzz = cz + ci * .45; k.cyl(wxx, 0, wzz, 1.1, .7, c, 'wall', { s: 14, solid: 1 }); P.B.post(wxx, .66, wzz, .78, .06, '#20262a', .78, 12);
  g.keep(cx, cz, a * 1.42 + 1);
}

// ---- the remains of an ancient monastery: used only where the row's own words speak of ruins or of digging ----
function ruin(k, p, g) {
  const set = g.set, st = g.style, S = g.size, sd = g.chance(.5) ? 1 : -1, R = 72 + S * 14, P = kit5(), c = mix(BRICK, st.stone, .18);
  const Q = 24 + S * 10, qx = -sd * 6, qz = -8 - S * 2, zq = qz + Q / 2, mx = sd * (Q / 2 + 8 + S * 2), mz = -14;
  g.lawn(0, -4, R * 1.5, R * 1.25);
  g.path([[0, R - 8], [0, zq + 9], [qx, zq + 9], [qx, zq + .4]], 2.8, '#b7a488').path([[0, zq + 9], [mx, zq + 9], [mx, mz + 8.8]], 2.4, '#b7a488');
  cells(P, k, g, qx, qz, Q, c);
  // the great stupa or temple beside it: brick terraces, the stump of a dome, small votive stupas round its foot
  const ty = g.plinth(mx, mz, 12, 12, 1.7, c, { steps: 'S', sw: 3.4 }); k.box(mx, ty, mz - .6, 7.6, 1.3, 7.6, dk(c, .05), 'wall'); k.dome(mx, ty + 1.3, mz - .6, 3.2, c, { m: 'wall', h: .5, onion: 0, fin: false, s: 24 });
  for (let i = 0, n = 5 + Math.round(S * 4); i < n; i++) { const a = PI * (.1 + 1.3 * i / n) * sd + PI / 2, rr = 9.5 + (i % 2) * 2.4, x = mx + Math.cos(a) * rr, z = mz + Math.sin(a) * rr * .9 + 2, s = g.rg(1.2, 2.1); if (Math.abs(x - mx) < 3 && z > mz) continue; miniStupa(P, x, 0, z, s, mix(c, '#b3a896', g.rg(0, .5)), { wall: 1 }); k.block(x, z, s, s, 0, 2); g.keep(x, z, s); }
  g.keep(mx, mz, 9.5);
  g.board(sd * 2.6, zq + 12.5, -sd * .4).bench(-sd * 3.2, zq + 16, sd * PI / 2); g.fence(sd * 1.9, zq + 22, sd * 1.9, zq + 30, .9);
  flush(k, P);
  g.trees(Math.round(12 + S * 8), Q * .9 + 14, R + 22).scatter(['bush', 'grass'], 14, Q * .8 + 10, R).birds(4);
  return {
    R, ground: set.ground, label: 'ruined Buddhist monastery', people: Math.round(3 + S * 10), note: 'The remains follow the usual plan of such a monastery, not a survey of this one.',
    ...g.stops([g.at(sd * .6, zq + 15, qx, qz, 1.4), g.at(qx, qz + Q * .16, qx, qz - Q / 2, 1.5), g.at(qx + sd * (Q / 2 - 6.6), qz + 1.5, qx + sd * (Q / 2 - 1.5), qz - 4.5, .9), g.at(mx - sd * 4.9, mz + 4.8, qx, qz, 0)], g.at(0, Math.min(R - 12, zq + 30), qx * .4, qz, 1.6)),
    see: g.tell(['The way in', ['The courtyard', 'An ancient Buddhist monastery of the plains was usually a square of small cells opening onto a verandah around an open court, with a shrine in the middle of the far side. What survives is typically the lowest courses of brick, cleared and made firm by archaeologists.'],
      ['The cells', 'Each cell was typically the room of one or two monks, often with a niche for a lamp. Where there were upper floors they were usually reached by a stair in a corner, and the verandah roof often stood on pillars of which only the stumps remain.'],
      ['The stupa mound', 'Beside the monks\' quarters there was usually a great stupa or temple, often rebuilt larger several times, with small votive stupas set round its foot by pilgrims. ' + VIEW]])
  };
}

// ---- a newer monastery of the plains and settlements: a broad hall in a walled garden ----
function vihara(k, p, g) {
  const set = g.set, st = g.style, S = g.size, sd = g.chance(.5) ? 1 : -1, R = 74 + S * 12, P = kit5(), { B, Bg, Bf } = P;
  const tib = st.key === 'tibetan' || st.key === 'himalaya' || g.has('tibetan', 'tibet', 'gompa', 'gonpa', 'nyingma', 'kagyu', 'gelug', 'gelugpa', 'sakya', 'lama', 'dalai lama', 'rinpoche', 'dratsang', 'ladakh'), thai = !tib && g.has('thai', 'watthai', 'wat', 'burmese', 'myanmar'), east = !tib && !thai && g.has('japanese', 'nipponzan', 'chinese', 'korean', 'vietnamese');
  const C = tib ? WHITE : thai ? '#f4eee0' : east ? '#eee6d6' : st.plaster, rc = thai ? '#b8472b' : east ? '#4f5357' : st.roof, stone = mix(st.stone, '#a9a294', .4);
  const W = 46 + S * 16, D = 52 + S * 12, zc = -2, zS = zc + D / 2, zN = zc - D / 2, w = 14 + S * 8, d = 10 + S * 4, h = 5.6 + S * 2.2, zb = zN + 5.5;
  const hall = tib ? prayerHall(k, g, P, { zb, w, d, h, stone, faith: 'b', gilt: 1, upper: S > .5 ? '#8a3a2c' : WHITE }) : tieredHall(k, g, P, { zb, w, d, h, c: C, rc, stone, trim: thai ? '#d8a93a' : east ? '#5a3a2c' : undefined, col: east ? '#8a2f25' : undefined, tiers: thai || S > .7 ? 3 : 2, fin: thai ? 'spire' : east ? '' : 'stupa' });
  const foot = hall.foot;
  g.path([[0, R - 8], [0, foot + .2]], 3.6).pave(0, foot + 3.4, w * .8, 6.8);
  g.wall(0, zc, W, D, 2.2, tib ? WHITE : lt(C, .05), { gate: 'S', gw: 4.6, m: 'smooth', gc: tib ? '#8a3a2c' : stone });
  hip(Bf, 0, 4.7, zS, 10, 3.6, 1.3, g.white(tib ? '#c29a2e' : rc), { rw: 5, rd: .3, under: '#6a4a33' }); if (tib) pinnacle(Bg, 0, 5.95, zS, .6);
  for (const s of [-1, 1]) g.lawn(s * (W / 4 + 1.4), (foot + zS) / 2 - .5, W / 2 - 7, zS - foot - 6);
  // the pipal tree on its platform, and a small stupa across the path from it
  const tx = sd * (W / 4 + 1.4), tz = zS - 12 - S * 2; k.box(tx, 0, tz, 5.4, .58, 5.4, stone, 'wall', { top: 1 }); B.box(tx, .58, tz, 5.6, .08, 5.6, lt(stone, .2)).box(tx, .66, tz, 1.5, .14, 1.5, dk(stone, .2)); g.plant('tree', tx, tz, 1.9, .7); k.block(tx, tz, 1, 1, 0, 6);
  if (tib || g.has('prayer wheel', 'prayer wheels')) wheelRow(P, k, tx - 2.4, tz + 3.5, tx + 2.4, tz + 3.5, 0);
  const sx = -sd * (W / 4 + 1.4), sz = tz + 1; g.disc(sx, sz, 4.6, st.pave);
  if (tib) { B.box(sx, 0, sz, 4.2, .5, 4.2, stone); chorten(P, sx, .5, sz, 3.3); k.block(sx, sz, 3.6, 3.6, 0, 6); } else { miniStupa(P, sx, 0, sz, 4.6, '#f1ecdf', { gold: 1, base: stone }); k.block(sx, sz, 4.4, 4.4, 0, 6); }
  // the monks' house along one side, a lotus pond on the other
  const bx = sd * (W / 2 - 6), bz = zN + 14.5; g.building(bx, bz, 7, 18, 6.2, C, { floors: 2, roof: tib ? 'flat' : 'gable', turn: 1, rc, door: sd > 0 ? 'W' : 'E', m: 'smooth' }); if (tib) B.box(bx, 5.7, bz, 7.16, .5, 18.16, RED);
  const px = -sd * (W / 2 - 8.5), pzz = zN + 12.5, pond = S > .3 || g.has('pond', 'lake', 'lotus');
  if (pond) { g.pond(px, pzz, 10, 11, { lilies: 7 }); g.hedge(px + sd * 6.2, zN + 1, px + sd * 6.2, pzz + 5.5, .9);
    // a seated figure, drawn only where the row itself speaks of a statue of the Buddha: a plain gilded form with no face, out of reach across the water
    if (g.has('buddha statue', 'statue of buddha', 'statue of the buddha', 'statue of lord buddha') && !g.has('standing')) { const fx = -sd * (W / 2 - 3.4), fz = zN + 3.6; k.box(fx, 0, fz, 3.4, 2.2, 3.4, lt(stone, .1), 'smooth'); k.cyl(fx, 2.2, fz, 1.5, .3, '#d8a93a', 'gold', { s: 14 }); buddha(k, fx, 2.5, fz, 1.05); } }
  else { g.bed(px, pzz, 8, 6, 12); g.bench(px + sd * 5.4, pzz, sd * PI / 2); }
  if (g.has(...RUINS)) { const rx = -sd * (w / 2 + 6.5), rz = hall.hz + 1; for (const [a, b, c2, e] of [[-3, -4, 3, -4], [-3, 4, 3, 4], [-3, -4, -3, 4], [3, -4, 3, 4], [0, -4, 0, 1]]) brokenWall(P, k, g, rx + a, rz + b, rx + c2, rz + e, .8, .3, .9, mix(BRICK, st.stone, .2)); g.keep(rx, rz, 6); }   // the row speaks of ruins under or beside the living temple
  // the forecourt
  for (const s of [-1, 1]) { g.lampPost(s * 2.7, zS - 5, 4.2, { light: s === sd }); g.lampPost(s * 2.7, foot + 8.5); }
  g.bench(sd * 3.9, (foot + zS) / 2 + 2, -sd * PI / 2).bench(-sd * 3.9, (foot + zS) / 2 - 4, sd * PI / 2).board(-sd * 4.4, zS + 3.6, sd * .3);
  if (S > .5) g.stalls(sd * 7.5, zS + 16, 3, 5, -sd);
  if (tib) { const fx = sd * 6.4, fz = foot + 5, fh = 9.5; flagPole(P, k, fx, 0, fz, fh, '#f4f1ea', .4); flagString(Bf, [fx, fh - .4, fz], [sd * (w / 2 - .5), hall.ty + 1.2, hall.zF - .5], 1.4); flagString(Bf, [fx, fh - .4, fz], [sd * 3.6, 4.4, zS], 2.2, .42, 2); flagString(Bf, [fx, fh - .4, fz], [tx, 2.2, tz + 3.5], 1.6, .42, 4); }
  flush(k, P);
  g.keep(0, hall.hz, w * .75).avenue(0, zS + 7, R - 12, 9, { half: 5.6 }).trees(Math.round(12 + S * 8), 14, R + 24, { ok: (x, z) => Math.abs(x) > W / 2 + 3 || z > zS + 3 || z < zN - 3 || (Math.abs(x) > w / 2 + 4 && Math.abs(x) < W / 2 - 3 && z < zS - 4 && z > zN + 3) }).scatter(['bush', 'flower'], 16, 10, W / 2, { ok: (x, z) => Math.abs(x) > 4 && Math.abs(x) < W / 2 - 2 && z < zS - 2 && z > foot }).birds(5);
  return {
    R, ground: set.ground,
    ...g.stops([g.at(sd * 1.2, zS + 9, 0, hall.hz, 4.5), g.at(0, foot + 8 + S * 3, 0, hall.hz, hall.fy + h * .7), [hall.door[0], hall.door[1], 0, hall.fy + 1.6, zb], g.at(sd * (W / 4 - 5), tz + 6.4, tx, tz, 3.2)], g.at(0, Math.min(R - 12, zS + 24), 0, hall.hz, 5)),
    see: g.tell(['The gate', ['The prayer hall', tib ? 'Tibetan communities settled in India usually build their monasteries in the manner of the plateau: whitewashed walls that lean slightly inward, a dark red band under a flat roof and gilded ornaments above the door. Prayer flags are typically hung in strings of five colours.'
      : 'A newer Buddhist monastery in the plains is usually a walled garden around one broad prayer hall. The hall often has a roof in tiers, and communities from other Buddhist countries typically build it in the manner of their own homeland.'],
      ['Inside the hall', tib ? 'Monks usually sit in facing rows down the length of the hall, with butter lamps before the altar and the cloth-wrapped books of the scriptures beside it. The niches of this model are empty: the map does not know which images the real hall holds.'
        : 'Visitors usually leave their shoes at the door and sit on the floor facing the altar, where lamps and flowers are typically offered. The seat at the back of this model is empty: the map does not know which image the real hall holds.'],
      ['The pipal tree', 'A pipal tree is often grown in a monastery garden, in memory of the tree under which the Buddha is said to have awakened, and is usually given a platform to sit on. A small stupa typically stands nearby, and people usually walk round it clockwise.']])
  };
}

function gompa(k, p, g) {
  const set = g.set, mount = set.biome === 'mountain' || set.biome === 'alpine';
  if (g.has(...RUINS, 'excavation', 'excavations', 'excavated', 'historic site', 'pala king', 'copper plate') && !g.has('temple stands')) return ruin(k, p, g);
  if (mount && (set.dry || set.flora === 'none' || set.flora === 'scrub')) return crag(k, p, g);
  return mount ? ridge(k, p, g) : vihara(k, p, g);
}
export const ARCH = { gompa };

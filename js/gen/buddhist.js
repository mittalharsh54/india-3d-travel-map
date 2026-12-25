// Pack of archetype builders: Buddhist monasteries and stupas. See js/gen/README.md.
// Every scene is a typical place of its kind, never a likeness. Nothing here carries writing: prayer wheels, flags and boards are
// plain. No figure of the Buddha is modelled at all: a hall's altar holds lamps, bowls and books, its niches and its seat are left empty.
// Which look a row gets is decided by the real land (cold desert, forested hill, plain) and by the sight's NAME, or by the first
// words of its description where the name says nothing (g.named, g.opens): never by a passing mention further on, never by its fame.
import { T, PI, TAU, Y, parts, dk, lt, mix, lingam, deity, grows, clean } from './common.js';

const VIEW = 'The hills, plain or water beyond the site follow the real land around this place at coarse detail: one height every 600 metres.';
const FLAGS = ['#2f6fae', '#f4f1ea', '#c93a35', '#3f8f56', '#e8b52e'];   // a string of prayer flags: blue, white, red, green, yellow
// WHITE is a warm whitewash: a cooler white would be drawn as polished marble by the kit
const WHITE = '#f3ebd9', RED = '#7b2e27', GOLD = '#e2aa36', TIMBER = '#5a3a2c', DARK = '#27201d', MUD = '#b9a78a', BRASS = '#c9902f', BRICK = '#a65d40';
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const kit5 = () => ({ B: parts(), Bw: parts(), Bg: parts(), Bf: parts(), Bl: parts() });   // smooth, masonry, gold, two-sided (cloth and sheet roofs), glowing
const flush = (k, P) => { P.B.add(k, 'smooth'); P.Bw.add(k, 'wall'); P.Bg.add(k, 'gold'); P.Bf.add(k, 'two'); P.Bl.add(k, 'glow'); };
const RUINS = ['ruins', 'ruin', 'ruined'];
// words that name a tradition; they are looked for in the name, and in the first words of the description when the name has none of them
const TIB = ['tibetan', 'tibet', 'gompa', 'gonpa', 'dratsang', 'shedra', 'ling', 'choling', 'choeling', 'chokhor', 'nyingma', 'nyingmapa', 'kagyu', 'kagyud', 'gelug', 'gelugpa', 'sakya', 'ladakh', 'lama', 'rinpoche', 'karmapa', 'padmasambhava'];
const THAI = ['thai', 'watthai', 'wat', 'burmese', 'myanmar', 'cambodian', 'khmer', 'lao', 'laotian', 'sri lankan', 'sinhalese'], EAST = ['japanese', 'nipponzan', 'chinese', 'korean', 'vietnamese'];
// Tibetan monasteries are very often named "... ling" in one word (Namdroling, Chokhorling): a word of the NAME that ends so counts as well. A few English words are kept out.
const lingName = g => clean(g.row.name).split(' ').some(w => w.length > 5 && w.endsWith('ling') && !/^(dwelling|travelling|traveling|darjeeling|sterling|stirling|kipling|rolling|falling|calling|healing|sibling|sapling|bowling|cycling|sailing|trailing|schooling|counselling|counseling)$/.test(w));
const WALLS = ['#b98a4a', '#a8563a', '#c2a15a', '#96703c'];   // the painted walls inside a Tibetan hall
// words by which a name, or the opening of a description, says that a stupa is an ancient one
const OLD = ['ancient', 'ashoka', 'asoka', 'ashokan', 'maurya', 'mauryan', 'gupta', 'kushan', 'kushana', 'satavahana', 'excavated', 'excavation', 'excavations', 'archaeological', 'century', 'centuries'];
// who lives in a monastery: nuns where the NAME says so, otherwise the text leaves it open
const folk = g => g.named('nunnery', 'nunneries', 'ani', 'anila', 'nuns') ? { nun: 1, n: 'nuns', N: 'Nuns', of: 'the nuns\' houses' } : { n: 'monks or nuns', N: 'Monks or nuns', of: 'the houses of the monks or nuns' };

// ---- small parts, all drawn into parts() collections so that a whole monastery costs a handful of kit calls ----
// a flat four-cornered piece given counter-clockwise as seen from its front: the normal is worked out here
const face = (B, a, b, c, d, col) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(n[0], n[1], n[2]) || 1; return B.quad(a, b, c, d, [n[0] / l, n[1] / l, n[2] / l], col); };
const SIDES = { S: [1, 0, 0, 1], E: [0, -1, 1, 0], N: [-1, 0, 0, -1], W: [0, 1, -1, 0] };   // for each face of a block: its right-hand direction (x, z) and its outward direction (x, z)
// a point on face f of a block whose walls lean inward by q.ins over its height q.h: u along the face from its middle, v above the base, e out from the wall
const onFace = (q, f, u, v, e = 0) => { const [rx, rz, ox, oz] = SIDES[f], half = (ox ? q.w : q.d) / 2 - (q.ins || 0) * v / q.h + e; return [q.x + ox * half + rx * u, q.y + v, q.z + oz * half + rz * u]; };
const fbox = (B, q, f, u, v, wu, hv, de, c, e = 0) => { const [x, y, z] = onFace(q, f, u, v, e + de / 2); return f === 'S' || f === 'N' ? B.box(x, y, z, wu, hv, de, c) : B.box(x, y, z, de, hv, wu, c); };
// a window in the Tibetan manner: a black surround wider at the foot, a timber lattice, a short projecting lintel
function win(B, q, f, u, v, w, h, plain) {
  const p = (a, b, e) => onFace(q, f, a, b, e);
  if (plain) {   // a plain timber frame with a lattice and a sill
    face(B, p(u - w / 2 - .11, v - .11, .03), p(u + w / 2 + .11, v - .11, .03), p(u + w / 2 + .11, v + h + .11, .03), p(u - w / 2 - .11, v + h + .11, .03), TIMBER); face(B, p(u - w / 2, v, .05), p(u + w / 2, v, .05), p(u + w / 2, v + h, .05), p(u - w / 2, v + h, .05), '#2e2a27');
    for (const a of [-w / 6, w / 6]) face(B, p(u + a - .025, v, .06), p(u + a + .025, v, .06), p(u + a + .025, v + h, .06), p(u + a - .025, v + h, .06), TIMBER); face(B, p(u - w / 2, v + h * .5, .06), p(u + w / 2, v + h * .5, .06), p(u + w / 2, v + h * .5 + .05, .06), p(u - w / 2, v + h * .5 + .05, .06), TIMBER);
    fbox(B, q, f, u, v - .22, w + .44, .11, .14, TIMBER); return;
  }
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
    for (let j = n > 1 && !o.low ? 1 : 0; j < n; j++) for (let i = 0; i < m; i++) { if (o.rabsel && f === 'S' && j === n - 1 && Math.abs(i - (m - 1) / 2) < .6) continue; win(B, q, f, (i - (m - 1) / 2) * fw / m, (o.sunk || 0) + j * fh + fh * .32, Math.min(1.05, fw / m - .8), Math.min(1.4, fh * .46), o.plain); } }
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
// a bare timber post with a plain bracket, for halls that are not built in the Tibetan manner
const tpost = (B, x, y, z, h, s = .3, c = TIMBER) => B.box(x, y, z, s + .24, .22, s + .24, '#8d8777').box(x, y + .22, z, s, h - .62, s, c).box(x, y + h - .4, z, s * 2.6, .18, s + .04, dk(c, .12)).box(x, y + h - .22, z, s * 4.4, .22, s + .08, c);
// a bar of rectangular section from (ax, ay) to (bx, by) in the upright plane at z: w wide in that plane, t thick. For the spokes of a wheel.
const bar = (B, ax, ay, bx, by, z, w, t, c) => { const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2, f = z + t / 2, r = z - t / 2;
  face(B, [ax - nx, ay - ny, f], [bx - nx, by - ny, f], [bx + nx, by + ny, f], [ax + nx, ay + ny, f], c); face(B, [bx - nx, by - ny, r], [ax - nx, ay - ny, r], [ax + nx, ay + ny, r], [bx + nx, by + ny, r], c);
  face(B, [ax + nx, ay + ny, f], [bx + nx, by + ny, f], [bx + nx, by + ny, r], [ax + nx, ay + ny, r], c); face(B, [bx - nx, by - ny, f], [ax - nx, ay - ny, f], [ax - nx, ay - ny, r], [bx - nx, by - ny, r], c); };
// the gilded wheel of the Dharma that stands over the door of a Tibetan temple: a rim, eight spokes that end in small knobs outside it, and a hub.
// It faces +z; (x, y, z) is its middle, r the radius of the rim.
function wheel(k, Bg, x, y, z, r) {
  k.add(new T.TorusGeometry(r, r * .14, 6, 24), x, y, z, 1, 1, 1, GOLD, 'gold');
  for (let i = 0; i < 4; i++) { const a = i * PI / 4, cx = Math.cos(a) * (r + r * .3), cy = Math.sin(a) * (r + r * .3); bar(Bg, x - cx, y - cy, x + cx, y + cy, z, r * .15, r * .12, GOLD); }
  const hr = r * .27, hz = z + r * .13, hb = z - r * .13, pt = (i, zz) => [x + Math.cos(i * PI / 4) * hr, y + Math.sin(i * PI / 4) * hr, zz];
  for (let i = 0; i < 8; i += 2) { face(Bg, [x, y, hz], pt(i, hz), pt(i + 1, hz), pt(i + 2, hz), GOLD); face(Bg, [x, y, hb], pt(i + 2, hb), pt(i + 1, hb), pt(i, hb), GOLD); }
  for (let i = 0; i < 8; i++) face(Bg, pt(i, hz), pt(i, hb), pt(i + 1, hb), pt(i + 1, hz), GOLD);
}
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
// ---- brick: drawn smooth with thin darker lines for the courses. The joints of the kit's 'wall' are the size of dressed stone and stay for stone ----
const JOINT = .22;
const brickBox = (B, x, y, z, w, h, d, c, ry) => { B.box(x, y, z, w, h, d, c, ry); const j = dk(c, JOINT); for (let yy = y + .26; yy < y + h - .1; yy += .32) B.box(x, yy, z, w + .03, .045, d + .03, j, ry); return B; };
const brickDrum = (B, x, y, z, r, h, c, n = 36, from = .26) => { const j = dk(c, JOINT), rr = r * 1.004 + .02; for (let yy = from; yy < h - .1; yy += .32) B.post(x, y + yy, z, rr, .045, j, rr, n); };
// the courses of a dome of radius r whose height is hf times r (the dome of the kit), from the height `from` up to where it flattens
const brickDome = (B, x, y, z, r, hf, c, n = 40, from = .3) => { const j = dk(c, JOINT), H = r * hf, e = r * .004 + .02; for (let yy = from; yy < H * .86; yy += .36) B.post(x, y + yy, z, r * Math.sqrt(1 - (yy / H) ** 2) + e, .05, j, r * Math.sqrt(1 - ((yy + .05) / H) ** 2) + e, n); };
// a parasol with body, the way they are made in stone or sheet metal: a sloping underside, a thick rim and a domed top. r: the rim, t: the whole height
const parasol = (B, x, y, z, r, t, c, n = 12) => B.post(x, y, z, r * .3, t * .3, c, r, n).post(x, y + t * .3, z, r, t * .22, c, r * .97, n).post(x, y + t * .52, z, r * .97, t * .48, c, r * .34, n);
// a bud to close a spire: about 2 r high
const bud = (B, x, y, z, r, c, n = 8) => B.post(x, y, z, r * .45, r * .6, c, r, n).post(x, y + r * .6, z, r, r * .55, c, r * .8, n).post(x, y + r * 1.15, z, r * .8, r * .85, c, .01, n);
// a Tibetan chorten of base width s: throne, steps, vase, a spire of rings, a drooping parasol over it and a ball to close it. Returns its height.
function chorten(P, x, y, z, s, o = {}) {
  const W = o.c || '#f5efe0', B = P.B, Bg = P.Bg, S = o.red ? B : Bg, sc = o.red ? RED : GOLD;
  B.box(x, y, z, s, .14 * s, s, o.foot || '#a9a294').box(x, y + .14 * s, z, .86 * s, .32 * s, .86 * s, W).box(x, y + .4 * s, z, .88 * s, .035 * s, .88 * s, RED).box(x, y + .46 * s, z, .96 * s, .06 * s, .96 * s, W);
  for (let i = 0; i < 3; i++) B.box(x, y + (.52 + i * .07) * s, z, (.78 - i * .12) * s, .07 * s, (.78 - i * .12) * s, W);
  B.post(x, y + .73 * s, z, .2 * s, .32 * s, W, .29 * s, 14).post(x, y + 1.05 * s, z, .29 * s, .07 * s, W, .16 * s, 14).box(x, y + 1.12 * s, z, .22 * s, .09 * s, .22 * s, W);
  S.post(x, y + 1.21 * s, z, .075 * s, .4 * s, sc, .03 * s, 10); for (let i = 0; i < 6; i++) S.post(x, y + (1.225 + i * .062) * s, z, (.108 - i * .012) * s, .036 * s, sc, (.1 - i * .012) * s, 10);   // the spire and its rings
  Bg.post(x, y + 1.6 * s, z, .05 * s, .025 * s, GOLD, .16 * s, 12).post(x, y + 1.625 * s, z, .16 * s, .03 * s, GOLD, .15 * s, 12).post(x, y + 1.655 * s, z, .15 * s, .04 * s, GOLD, .045 * s, 12);   // the parasol
  bud(Bg, x, y + 1.69 * s, z, .05 * s, GOLD);
  return 1.79 * s;
}
// a small stupa of the Indian kind, s wide at its base: square foot, drum, dome, a little square railing and a stout mast with three parasols and a bud
function miniStupa(P, x, y, z, s, c, o = {}) {
  const B = o.gilt ? P.Bg : P.B, M = o.gold || o.gilt ? P.Bg : B, mc = o.gold || o.gilt ? GOLD : o.top || c;
  B.box(x, y, z, s, .2 * s, s, o.base || c).box(x, y + .2 * s, z, .84 * s, .1 * s, .84 * s, c).post(x, y + .3 * s, z, .37 * s, .2 * s, c, .37 * s, 14).post(x, y + .5 * s, z, .37 * s, .15 * s, c, .31 * s, 14).post(x, y + .65 * s, z, .31 * s, .11 * s, c, .2 * s, 14).post(x, y + .76 * s, z, .2 * s, .055 * s, c, .07 * s, 14).box(x, y + .8 * s, z, .2 * s, .08 * s, .2 * s, c);
  M.post(x, y + .88 * s, z, .045 * s, .36 * s, mc, .03 * s, 8); for (let i = 0; i < 3; i++) parasol(M, x, y + (.93 + i * .095) * s, z, (.18 - i * .042) * s, .07 * s, mc, 10);
  bud(M, x, y + 1.22 * s, z, .04 * s, mc);
  return 1.3 * s;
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
// collisions and floors for round things: n rectangles that stay inside the circle, their corners spaced so that every notch
// between two of them is equally shallow (about r / 2n, a third of a metre at most)
const rects = (r, n = Math.max(5, Math.ceil(r / .7))) => Array.from({ length: n }, (_, i) => { const s = Math.sqrt((i + .5) / n); return [2 * r * Math.sqrt(1 - s * s), 2 * r * s]; });
const roundBlock = (k, x, z, r, y0 = 0, y1 = 99) => { for (const [w, d] of rects(r)) k.block(x, z, w, d, y0, y1); };
const roundFloor = (k, x, z, r, y) => { for (const [w, d] of rects(r)) k.floor(x, z, w, d, y); };
const inGap = (gaps, a) => gaps.some(([c, hw]) => Math.abs(((a - c + 3 * PI) % TAU) - PI) < hw);   // gaps: [angle of the middle, half-width in radians]; angle 0 points to +x, PI/2 to +z
const ringBlock = (k, x, z, r, y0, y1, gaps = []) => { for (let i = 0, n = Math.ceil(TAU * r / .9); i < n; i++) { const a = i / n * TAU; if (!inGap(gaps, a)) k.block(x + Math.cos(a) * r, z + Math.sin(a) * r, 1.1, 1.1, y0, y1); } };
// a railing in a ring: posts, rails and a coping, open at the gaps. The stone railing of a stupa, or a balustrade.
function railing(B, k, x, y, z, r, h, c, gaps = [], o = {}) {
  const n = Math.max(8, Math.round(TAU * r / (o.bay || 1.35))), L = 2 * r * Math.sin(PI / n) + .04, pw = o.pw || .34, rm = r * Math.cos(PI / n);
  for (let i = 0; i < n; i++) { const a = i / n * TAU, am = (i + .5) / n * TAU, ry = PI / 2 - am;
    if (!inGap(gaps, a)) B.box(x + Math.cos(a) * r, y, z + Math.sin(a) * r, pw, h + .12, pw * .9, c, PI / 2 - a);
    if (inGap(gaps, a) || inGap(gaps, am) || inGap(gaps, (i + 1) / n * TAU)) continue;
    for (const f of o.rails || [.22, .47, .72]) B.box(x + Math.cos(am) * rm, y + h * f, z + Math.sin(am) * rm, L, h * .17, pw * .42, c, ry);
    B.box(x + Math.cos(am) * rm, y + h, z + Math.sin(am) * rm, L + .1, .2, pw * 1.25, lt(c, .1), ry); }
  ringBlock(k, x, z, r, y - .2, y + h + .4, gaps);
}
// low walls on both flanks of a flight of steps (its upper end at ze, climbing h from y towards -z over run): besides looking right,
// they keep a visitor from walking in under the steps from the side
function cheeks(B, k, x, ze, sw, y, h, c, run = h * 1.55) {
  for (const s of [-1, 1]) { const cx = x + s * (sw / 2 + .2); B.box(cx, y - .2, ze + run * .3, .4, h + .2, run * .6, c).box(cx, y - .2, ze + run * .8, .4, h * .55 + .2, run * .4, c); k.block(cx, ze + run / 2, .4, run, y - .5, y + h + .1); }
}
// a low parapet with a coping, along x or z
const parapet = (P, k, x, z, w, d, y, c = WHITE, cap = RED) => { P.B.box(x, y - .5, z, w, 1.35, d, c).box(x, y + .85, z, w + .14, .1, d + .14, cap); k.block(x, z, w, d, y - 1, y + 1.2); };
// a butter-lamp house: a small stone room whose windows glow
function lampHouse(P, k, g, x, y, z, rc) {
  const { B, Bl, Bf } = P; B.box(x, y, z, 3, 2.5, 3, WHITE).box(x, y + 2.2, z, 3.12, .3, 3.12, RED);
  for (const [ax, az] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { Bl.box(x + ax * 1.5, y + .9, z + az * 1.5, ax ? .06 : 1.5, 1, ax ? 1.5 : .06, '#ffbe5c'); for (const u of [-.25, .25]) B.box(x + ax * 1.53 + (ax ? 0 : u), y + .9, z + az * 1.53 + (ax ? u : 0), ax ? .04 : .06, 1, ax ? .06 : .04, DARK); }
  hip(Bf, x, y + 2.5, z, 4.4, 4.4, 1.1, g.white(rc), { rw: .2, rd: .2, under: '#6a4a33' }); k.block(x, z, 3, 3, y, y + 3);
}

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

// ---- the prayer hall: a plinth with steps, a porch of pillars, a room the visitor can enter ----
// o: { x, zb (the back wall), y, w, d, h, c, stone, ph, roof: 'flat' (a lantern storey, gilded when o.gilt) or 'pagoda' (pitched roofs, rc; o.tiers 1 or 2),
//      faith: 'b' Buddhist emblems, anything else none; plain: bare timber and plaster instead of the painted Tibetan porch, band and gallery;
//      inside: 'gompa' (default; o.altar 0, 1 or 2 chooses what stands at the back), 'wheels' or 'plain'; shrine(x, y, z): what stands at the back of a plain hall;
//      wallc: the colour of the walls inside; sd: which side the smaller things inside stand on }
function prayerHall(k, g, P, o) {
  const { B, Bg, Bf, Bl } = P, { x = 0, zb, y = 0, w, d, h } = o, S = g.size, C = o.c || WHITE, t = .55, a = w / 2, zF = zb + d, hz = zb + d / 2, plain = !!o.plain, ins = o.ins ?? (plain ? 0 : h * .06), pd = 3.4, stone = o.stone || '#a9a294', bud = o.faith === 'b', pag = o.roof === 'pagoda', sd = o.sd || 1;
  const ph = o.ph ?? .9, fy = g.plinth(x, zb + (d + pd + .2) / 2, w + 3.2, d + pd + 2.6, ph, stone, { y, steps: 'S', sw: Math.min(7, w * .45) }); cheeks(P.Bw, k, x, zF + pd + 1.4, Math.min(7, w * .45), y, ph, stone);
  const phh = Math.min(3.6, h - 2.2), dw = Math.min(3, w * .2), dh = Math.min(3.2, phh - .1), pw = Math.min(w - 2.6, 6 + S * 4 + (w > 16 ? 2 : 0)), wing = a - pw / 2;
  k.arch(x, fy, zF - t / 2, w, h, t, dw, dh, C, { flat: 1, m: 'smooth', trim: plain ? TIMBER : '#c79a3a' }); k.box(x, fy, zb + t / 2, w, h, t, C, 'smooth'); for (const s of [-1, 1]) k.box(x + s * (a - t / 2), fy, hz, t, h, d - 2 * t, C, 'smooth');
  // leaning outer faces on the sides and the back, and windows
  if (ins > .01) { face(B, [x + a + ins, fy, zF], [x + a + ins, fy, zb - ins], [x + a, fy + h, zb], [x + a, fy + h, zF], C); face(B, [x + a + ins, fy, zb - ins], [x - a - ins, fy, zb - ins], [x - a, fy + h, zb], [x + a, fy + h, zb], C); face(B, [x - a - ins, fy, zb - ins], [x - a - ins, fy, zF], [x - a, fy + h, zF], [x - a, fy + h, zb], C);
    face(B, [x + a, fy, zF], [x + a + ins, fy, zF], [x + a, fy + h, zF], [x + a, fy + h, zF], C); face(B, [x - a - ins, fy, zF], [x - a, fy, zF], [x - a, fy + h, zF], [x - a, fy + h, zF], C); }
  const q2 = { x, y: fy, z: hz, w: w + 2 * ins, d: d + 2 * ins, h, ins }, qf = { x, y: fy, z: hz, w, d, h, ins: 0 }, ns = Math.max(2, Math.round(d / 3.6));
  for (const f of 'EW') for (let i = 0; i < ns; i++) win(B, q2, f, (i - (ns - 1) / 2) * (d - 2.4) / ns, h * .56, .95, Math.min(1.4, h * .2), plain);
  for (let i = 0; i < 3; i++) win(B, q2, 'N', (i - 1) * w * .28, h * .6, .9, Math.min(1.2, h * .18), plain);
  if (wing > 2.3) for (const s of [-1, 1]) for (const v of h > 6.6 ? [h * .16, h * .56] : [h * .46]) win(B, qf, 'S', s * (pw / 2 + wing / 2 + .15), v, Math.min(1, wing - 1.5), Math.min(1.35, h * .2), plain);
  // the ceiling, a ledge and the band under the roof: dark red with gilt discs in the Tibetan manner, a plain timber plate otherwise
  const ry = fy + h, bh = plain ? .36 : Math.min(1.1, h * .14), ty = ry + .42 + bh; let top;
  B.box(x, ry, hz, w + .3, .3, d + .3, dk(TIMBER, .25)).box(x, ry + .3, hz, w + .7, .12, d + .7, plain ? dk(TIMBER, .15) : lt(C, .4)).box(x, ry + .42, hz, w + .5, bh, d + .5, plain ? TIMBER : RED);
  if (!plain) for (let i = 0, n = Math.max(2, Math.round(w / 1.8)); i < n; i++) Bg.box(x + (i - (n - 1) / 2) * (w - .9) / (n - 1), ry + .42 + bh / 2 - .13, zF + .27, .26, .26, .04, GOLD);
  if (!pag) {   // a flat roof with a lantern storey
    B.box(x, ty, hz, w + .74, .13, d + .74, plain ? dk(TIMBER, .15) : lt(C, .4)).box(x, ty + .13, hz, w + .2, .04, d + .2, g.white(MUD));
    const lw = w * .5, ld = d * .46, lz = hz - d * .1, lh = 2.6 + S * 1.2; top = leanBlock(B, { x, y: ty + .17, z: lz, w: lw, d: ld, h: lh, ins: plain ? .01 : .12, c: o.upper || C }, { band: .45, low: 1, roof: g.white(MUD), bc: plain ? TIMBER : RED, plain });
    if (o.gilt) top = hip(Bg, x, top - .04, lz, lw + 2.4, ld + 2.4, 1.5, g.white(GOLD, .5), { rw: lw * .42, rd: .18, under: '#8a6a22' });
    pinnacle(Bg, x, top, lz, 1 + S * .2); top += 1.8;
    if (bud) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) banner(Bg, x + sx * (a - .5), ty + .17, hz + sz * (d / 2 - .5), 1 + S * .25);
      const wr = .68 + S * .14, wz = zF - .45, wy = ty + .64 + wr * 1.16; wheel(k, Bg, x, wy, wz, wr); Bg.post(x, ty + .17, wz, .36, .13, GOLD, .24, 8).post(x, ty + .3, wz, .12, .34, GOLD, .09, 6); }
  } else {   // pitched roofs, the way of the wet eastern hills: one broad roof, or a small upper storey under a second one
    const e = 1.3 + S * .5, rc = o.rc || '#a8362a', r1 = 2 + S * .8, lw = w * .46, ld = d * .44, lh = 2.1 + S * .8, under = '#6a4a33';
    B.box(x, ty - .06, hz, w + 2 * e - .5, .14, d + 2 * e - .5, dk(TIMBER, .1));
    if (o.tiers === 1) { const rw = Math.max(.8, w * .36); top = hip(Bf, x, ty + .06, hz, w + 2 * e, d + 2 * e, r1 + 1, g.white(rc), { rw, rd: .36, under }); B.box(x, top - .1, hz, rw + .5, .26, .56, dk(rc, .3)); pinnacle(Bg, x, top + .12, hz, .9 + S * .2); top += 1.8; }
    else { const uy = hip(Bf, x, ty + .06, hz, w + 2 * e, d + 2 * e, r1, g.white(rc), { rw: lw + .5, rd: ld + .5, under }) - .4;
      B.box(x, uy, hz, lw, lh, ld, o.upper || '#8a3a2c').box(x, uy + lh - .3, hz, lw + .16, .3, ld + .16, plain ? TIMBER : '#d8a23a');
      for (const f of 'SEWN') { const q3 = { x, y: uy, z: hz, w: lw, d: ld, h: lh, ins: 0 }, fw = f === 'S' || f === 'N' ? lw : ld, m = Math.max(2, Math.round(fw / 1.5)); for (let i = 0; i < m; i++) fbox(B, q3, f, (i - (m - 1) / 2) * (fw - .5) / m, lh * .34, (fw - .5) / m - .22, lh * .38, .05, '#e9dcb8'); }
      top = hip(Bf, x, uy + lh, hz, lw + 2.8, ld + 2.8, 1.4 + S * .5, g.white(o.rc2 || '#c29a2e'), { rw: .5, rd: .5, under }); pinnacle(Bg, x, top - .05, hz, 1 + S * .2); top += 1.8; }
  }
  // the porch: pillars and a stack of beams (painted in the Tibetan manner, with the timber gallery and its striped curtain above; bare timber otherwise)
  const pz = zF + pd - .45, xs = pw > 8 ? [-pw / 2, -pw / 6, pw / 6, pw / 2] : [-pw / 2, pw / 2];
  for (const px of xs) { plain ? tpost(B, x + px, fy, pz, phh) : pillar(B, x + px, fy, pz, phh); k.block(x + px, pz, .5, .5, fy, fy + phh); }
  if (plain) B.box(x, fy + phh, zF + pd / 2, pw + 1.3, .22, pd + .1, TIMBER).box(x, fy + phh + .22, zF + pd / 2 + .08, pw + 1.5, .16, pd + .26, dk(TIMBER, .2)).box(x, fy + phh + .38, zF + pd / 2 + .2, pw + 1.8, .2, pd + .5, lt(TIMBER, .12));
  else B.box(x, fy + phh, zF + pd / 2, pw + 1.3, .2, pd + .1, RED).box(x, fy + phh + .2, zF + pd / 2 + .06, pw + 1.4, .13, pd + .2, '#d8a23a').box(x, fy + phh + .33, zF + pd / 2 + .12, pw + 1.5, .13, pd + .3, '#2f6fae').box(x, fy + phh + .46, zF + pd / 2 + .2, pw + 1.8, .12, pd + .5, '#efe6d0');
  const gy0 = fy + phh + .58, gh = Math.max(.7, ry - gy0 - .25); B.box(x, gy0, zF + .3, pw, gh, .6, TIMBER).box(x, gy0 + gh, zF + .34, pw + .3, .12, .8, plain ? dk(TIMBER, .2) : RED);
  if (!plain) B.box(x, gy0 + gh * .62, zF + .62, pw + .04, gh * .38, .04, DARK).box(x, gy0 + gh * .72, zF + .65, pw + .04, .07, .02, '#efe6d0').box(x, gy0 + gh * .86, zF + .65, pw + .04, .07, .02, '#efe6d0');
  for (let i = 0, m = Math.max(3, Math.round(pw / 1.5)); i < m; i++) B.box(x + (i - (m - 1) / 2) * pw / m, gy0 + gh * (plain ? .2 : .1), zF + .62, pw / m - .3, gh * (plain ? .6 : .46), .03, plain ? '#cdbf9c' : '#d9cba6');
  for (const s of [-1, 1]) { if (!plain && pw / 2 - dw / 2 > 2) B.box(x + s * (dw / 2 + 1.25), fy + .5, zF + .04, 1.5, dh - .7, .05, s > 0 ? '#c9873a' : '#35608c').box(x + s * (dw / 2 + 1.25), fy + .42, zF + .03, 1.66, dh - .54, .04, '#c79a3a'); B.box(x + s * (dw / 2 + Math.sin(.3) * dw / 4), fy, zF - t - Math.cos(.3) * dw / 4, dw / 2, dh, .07, plain ? dk(TIMBER, .1) : '#8a2c24', PI / 2 - s * .3); }
  // inside
  const iw = w - 2 * t, id = d - 2 * t, z0 = zb + t, z1 = zF - t, mode = o.inside || 'gompa', wc = o.wallc || '#b98a4a'; let view = [x, zF - 2.3, x, fy + 1.6, zb];
  B.box(x, fy + .01, hz, iw, .04, id, mode === 'plain' ? '#7d766a' : '#6e4630');
  for (const [bx, bz, bw, bd] of [[x, z0 + .04, iw, .06], [x - iw / 2 + .04, hz, .06, id], [x + iw / 2 - .04, hz, .06, id]]) plain ? B.box(bx, fy, bz, bw, 1, bd, '#8f8370').box(bx, fy + 1, bz, bw, .07, bd, TIMBER).box(bx, fy + 1.07, bz, bw, h - 1.07, bd, '#e4d8bf') : B.box(bx, fy, bz, bw, 1.1, bd, '#7d2a24').box(bx, fy + 1.1, bz, bw, h - 1.9, bd, wc).box(bx, fy + h - .8, bz, bw, .8, bd, '#2f5c6e');
  if (mode === 'gompa') {   // pillars, facing rows of seats, the altar with its lamps; behind it one of three arrangements, their niches and seats all left empty
    const arr = o.altar || 0, np = Math.max(1, Math.round(id / 3.6) - 1), pxo = iw * .27; for (const s of [-1, 1]) for (let j = 0; j < np; j++) { const pzz = z0 + id * (j + 1) / (np + 1) + .6; pillar(B, x + s * pxo, fy, pzz, h); k.block(x + s * pxo, pzz, .5, .5, fy, fy + h); }
    const bl = id - 5.2, bzc = z1 - 1.2 - bl / 2; for (const s of [-1, 1]) for (const e of [-1.25, 1.25]) { const bxx = x + s * (pxo + e); if (Math.abs(bxx - x) > iw / 2 - .7 || Math.abs(bxx - x) < dw / 2 + .5 || bl < 2) continue; B.box(bxx, fy, bzc, .86, .3, bl, '#6d1f2a').box(bxx, fy + .3, bzc, .76, .05, bl - .1, arr === 1 ? '#b8342c' : '#c58a2f').box(bxx - s * .72 * Math.sign(e), fy, bzc, .36, .42, bl, '#4a2f22'); k.block(bxx, bzc, .9, bl, fy, fy + .7); }
    const aw = iw * (arr === 2 ? .56 : .4), az = z0 + 1.1, ch = h - 2.5;
    B.box(x, fy, az, aw, .95, 1.3, '#8a2c24').box(x, fy + .2, az + .66, aw - .3, .6, .03, '#c79a3a').box(x, fy + .95, az - .3, aw * .7, .4, .6, '#8a2c24');
    B.box(x, fy + 1.35, z0 + .3, aw, ch, .5, '#7d2a24').box(x, fy + 1.35 + ch, z0 + .34, aw + .3, .2, .64, '#c79a3a');   // the shrine cabinet
    const niche = (nx, nw, nh) => B.box(nx, fy + 1.5, z0 + .56, nw + .16, nh + .16, .03, '#c79a3a').box(nx, fy + 1.58, z0 + .58, nw, nh, .03, '#2b1d1b');
    if (arr === 1) { niche(x, aw * .5, ch * .84); B.box(x, fy + 1.35 + ch + .2, z0 + .5, aw * .66, .16, .5, '#2f6fae').box(x, fy + 1.35 + ch + .36, z0 + .5, aw * .5, .14, .44, '#c79a3a'); }   // one tall niche under a canopy
    else if (arr === 2) for (let i = -2; i <= 2; i++) niche(x + i * aw * .19, aw * .135, ch * (i ? .62 : .8));   // a row of five
    else for (let i = -1; i <= 1; i++) niche(x + i * aw * .32, aw * (i ? .24 : .3), ch * (i ? .7 : .84));   // three, the middle one taller
    for (let i = 0; i < 9; i++) { Bl.post(x + (i - 4) * aw * .1, fy + 1.03, az + .45, .04, .13, '#ffd27a', .008, 5); Bg.post(x + (i - 4) * aw * .1, fy + .95, az + .45, .035, .08, GOLD, .07, 6); if (i % 2 === 0) Bg.post(x + (i - 4) * aw * .075, fy + 1.35, az - .28, .09, .1, GOLD, .13, 8); }
    k.block(x, az - .2, aw, 1.9, fy, fy + 1.4);
    if (arr === 2) for (const s of [-1, 1]) { const sx = x + s * (iw * .4), cw = Math.min(1.5, iw * .13), sh = h - 2.6; B.box(sx, fy + 1.3, z0 + .12, cw + .2, sh + .2, .05, '#8a6a2c').box(sx, fy + 1.4, z0 + .15, cw, sh, .04, s > 0 ? '#35608c' : '#3f7a5a').box(sx, fy + 1.4 + sh * .3, z0 + .18, cw * .6, sh * .4, .03, '#c9873a').box(sx, fy + 1.3 + sh + .2, z0 + .14, cw + .5, .07, .1, DARK); }   // two long cloths hang beside the cabinet, shown plain
    else for (const s of [-1, 1]) { const sx = x + s * (iw * .36), sw = iw * .2, sh = h - 1.9; B.box(sx, fy + .5, z0 + .3, sw, sh, .5, '#6a2620'); for (let r = 0, nr = Math.floor(sh / .34); r < nr; r++) for (let c2 = 0, nc = Math.max(2, Math.floor(sw / .5)); c2 < nc; c2++) B.box(sx + (c2 - (nc - 1) / 2) * sw / nc, fy + .58 + r * .34, z0 + .57, sw / nc - .1, .2, .05, ['#d9812a', '#e2b33c', '#b8342c'][(r + c2) % 3]); k.block(sx, z0 + .3, sw, .6, fy, fy + sh); }   // shelves of cloth-wrapped books
    if (arr === 1) { const tx = x - sd * (aw / 2 + .95), tz = az + .5; B.box(tx, fy, tz, 1.1, .8, 1.1, '#8a2c24').box(tx, fy + .8, tz, 1, .12, 1, '#d8a23a').box(tx, fy + .92, tz - .46, 1.1, 1.1, .12, '#b8342c').box(tx, fy + 1.06, tz - .39, .8, .8, .03, '#e2b33c').box(tx, fy, tz + .8, .9, .5, .4, '#6d1f2a'); Bg.post(tx, fy + .5, tz + .8, .07, .06, GOLD, .1, 6); k.block(tx, tz + .2, 1.2, 1.7, fy, fy + 1.6); }   // the teacher's high seat, left empty
    for (const s of [-1, 1]) for (let j = 0; j < 2; j++) { const hx = x + s * iw * .12, hzz = z0 + id * (.38 + j * .3); for (let q = 0; q < 4; q++) B.post(hx, fy + h - .5 - (q + 1) * .42, hzz, .2, .42, FLAGS[(q + j + (s > 0 ? 2 : 0) + arr) % 5], .2, 8); }
    for (const s of [-1, 1]) for (let j = 0; j < 2; j++) { const zz = z0 + id * (.34 + j * .36), xx = x + s * (iw / 2 - .1); B.box(xx, fy + 1.5, zz, .04, 2, 1.3, '#8a6a2c').box(xx - s * .02, fy + 1.72, zz, .04, 1.5, 1, (j + arr) % 2 ? '#35608c' : '#8a2c24').box(xx - s * .03, fy + 3.5, zz, .07, .06, 1.5, DARK); }   // hanging cloths, shown plain
  } else if (mode === 'wheels') {   // great prayer wheels in the rear third of the room, seen from a front corner; the drums are plain
    const wr = Math.min(.85, iw * .11), wz = z0 + wr + 1;
    for (let i = -1; i <= 1; i++) { const wx = x + i * iw * .3; Bg.post(wx, fy + .55, wz, wr, 2, i ? BRASS : '#b8762c', wr, 18); B.post(wx, fy, wz, wr * .5, .55, '#7d2a24', wr * .9, 12).post(wx, fy + 2.55, wz, wr * 1.05, .12, RED, wr * .8, 18).post(wx, fy + 2.67, wz, .05, h - 2.67, DARK, .05, 6); for (const b of [.75, 1.55, 2.35]) B.post(wx, fy + b, wz, wr + .02, .07, RED, wr + .02, 18); k.block(wx, wz, wr * 1.9, wr * 1.9, fy, fy + 3); }
    const lx = x + sd * (iw / 2 - .42), lz = hz + .9; B.box(lx, fy, lz, .7, .8, 2.2, '#8a2c24'); for (let i = 0; i < 6; i++) { Bl.post(lx, fy + .88, lz + (i - 2.5) * .34, .04, .13, '#ffd27a', .008, 5); Bg.post(lx, fy + .8, lz + (i - 2.5) * .34, .035, .08, GOLD, .07, 6); } k.block(lx, lz, .8, 2.3, fy, fy + 1.2);
    view = [x - sd * (iw / 2 - 1), z1 - .9, x + sd * iw * .16, fy + 1.5, wz];
  } else { const sy = fy + .3; B.box(x, fy, z0 + 1.5, iw * .56, .3, 2.6, '#8d8777'); if (o.shrine) o.shrine(x, sy, z0 + 1.4); else for (let i = 0; i < 5; i++) { Bl.post(x + (i - 2) * .5, sy + .12, z0 + 1.6, .05, .14, '#ffd27a', .01, 5); Bg.post(x + (i - 2) * .5, sy, z0 + 1.6, .05, .12, GOLD, .09, 6); } k.block(x, z0 + 1.3, iw * .56, 2.4, fy, fy + 1.6); }
  k.light(x, fy + h - 1.2, hz + .6, '#ffb45e', 55, Math.max(w, d) + 8);
  return { fy, zF, zb, hz, ty, top, w, d, door: [x, zF - 2.3], view, foot: zF + pd + 1.4 + ph * 1.55 };
}

// ---- gompa on a crag: the monastery of the high cold desert, stacked up a rock above the valley floor ----
function crag(k, p, g) {
  const set = g.set, st = g.style, S = g.size, sd = g.chance(.5) ? 1 : -1, stone = mix(set.rock, '#c9bfa9', .45);
  const H = Math.round(10 + S * 7 + Math.min(3, set.slope * 8)), px = 13 + S * 11, pz = 14 + S * 6, L = 20 + S * 9, cz = -12 - S * 6, R = 84 + S * 12;
  const { zt, zf } = knoll(k, g, { cz, px, pz, H, L, stone }), P = kit5(), { B, Bg, Bf } = P, F = folk(g);
  g.path([[0, R - 6], [0, zf + .4]], 3.2, mix(set.ground, '#d9cfb8', .5));
  // monks' houses stacked on the slope, each sunk into the rock at its back
  const tiers = S > .55 ? [L * .2, L * .5, L * .8] : [L * .24, L * .64], per = S > .7 ? 3 : 2;
  tiers.forEach((dd, ti) => { for (const s of [-1, 1]) { let x = 5.6 + g.rg(0, 1); const m = per - (S < .3 && ((ti + (s * sd > 0 ? 1 : 0)) % 2) ? 1 : 0);
    for (let i = 0; i < m; i++) { const w = g.rg(6.2, 8.8), d = g.rg(5.4, 6.8), xc = s * (x + w / 2), z = zt + dd + g.rg(-.8, .8); let lo = 1e9, hi = -1e9; for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) { const hh = k.height(xc + u * w / 2, z + v * d / 2); lo = Math.min(lo, hh); hi = Math.max(hi, hh); }
      const y = lo - .6, h = hi - y + g.rg(2.6, 4.6) + (ti === 0 ? .8 : 0); leanBlock(B, { x: xc, y, z, w, d, h, c: WHITE }, { sunk: Math.max(0, k.height(xc, z + d / 2) - y - .2), rabsel: g.chance(.4), roof: g.white(MUD), faces: 'SEW' }); k.block(xc, z, w, d, y - 3, y + h); g.keep(xc, z, Math.max(w, d) * .75); x += w + g.rg(.5, 1.6); } } });
  // the top: court, prayer hall, flag pole, prayer wheels, a low parapet round the edge
  const w = 12 + S * 9, d = 9.5 + S * 4.5, h = 6 + S * 2.8, zb = cz - pz + 5.2, red = S > .45 && g.chance(.6);
  g.pave(0, cz, 2 * px - 1.4, 2 * pz - 1.4, st.pave, H + Y.pave);
  const hall = prayerHall(k, g, P, { zb, y: H, w, d, h, stone, faith: 'b', upper: red ? '#8a3a2c' : WHITE, gilt: S > .5, altar: g.ri(0, 2), wallc: g.pick(WALLS), sd });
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
    R, ground: set.ground, label: F.nun ? 'Buddhist nunnery' : null, noTrees: 1, people: Math.round(5 + S * 14),
    ...g.stops([g.at(sd * 1, zf + 12, 0, cz, H + 3), g.at(0, zt - 1.6, 0, hall.hz, H + 4.6), [hall.door[0], hall.door[1], 0, hall.fy + 1.6, zb], g.at(sx, sz, sx - sd * 1.6, sz - 60, H - 3)], g.at(0, Math.min(R - 20, zf + 28 + S * 10), 0, cz, H * .8)),
    see: g.tell(['The way up', ['The courtyard', 'In the high, dry Himalaya a monastery usually crowns a rock above its village, with ' + F.of + ' stacked below the temples. The walls are typically whitewashed and lean slightly inward, with a dark red band under the flat roofs. The assembly hall usually opens onto a court like this one, where masked dances are often held at the yearly festival.'],
      ['The assembly hall', F.N + ' usually sit in facing rows down the length of the hall. Butter lamps typically burn before the altar, and the cloth-wrapped books of the scriptures are often kept in pigeonholes beside it. The niches of this model are empty: the map does not know which images the real hall holds.'],
      ['Prayer wheels', 'Prayer wheels are usually turned clockwise as you walk past them, and chortens and mani walls are typically passed keeping them on your right. ' + VIEW]])
  };
}

// ---- gompa on a forested spur: the monastery of the green Himalaya, on a levelled knoll among the trees ----
function ridge(k, p, g) {
  const set = g.set, st = g.style, S = g.size, sd = g.chance(.5) ? 1 : -1, stone = mix(set.rock, '#9a958a', .5), steep = Math.min(1, set.slope / .4), wet = set.wet;
  const H = Math.round(3 + S * 2 + steep * 4), px = 14 + S * 8, pz = 13 + S * 3.5, L = 8 + H * 1.25, cz = -10 - S * 4, R = 64 + S * 10;
  const { zt, zf } = knoll(k, g, { cz, px, pz, H, L, stone }), P = kit5(), { B, Bg, Bf } = P, rc = g.pick(['#a8362a', '#b8922e', '#8f3226']), tin = g.pick(['#4f7a56', '#a8362a', '#6b7f8a']), F = folk(g);
  g.path([[0, R - 6], [0, zf + .4]], 3, mix(set.ground, '#b9b0a0', .6));
  // on the way up: tall poles with long prayer flags (white ones above all in the wet east), a chorten or a row of them, a mani wall.
  // The poles stand well clear of the path, so that from the start they frame the stair and the temple and do not cover them
  const np = Math.min(3, 2 + Math.round(S * 2)), fpx = 4.7; for (let i = 0; i < np; i++) for (const s of [-1, 1]) flagPole(P, k, s * fpx, 0, zf + 3.2 + i * 2.6 + (s > 0 ? 1.2 : 0), g.rg(5.4, 7), wet && g.chance(.7) ? '#f4f1ea' : FLAGS[g.ri(0, 4)], s > 0 ? .3 : PI - .3);
  const nc = 1 + Math.round(S * 2), cx = -sd * 8.6, c0 = zf + 6; k.box(cx, -.3, c0 + (nc - 1) * 2.1, 3.6, .62, nc * 4.2 + .6, stone, 'wall', { top: 1 });
  for (let i = 0; i < nc; i++) { chorten(P, cx, .32, c0 + i * 4.2, 2.7, { red: i % 2 === 1 }); k.block(cx, c0 + i * 4.2, 2.7, 2.7, 0, 4); } g.keep(cx, c0 + (nc - 1) * 2.1, nc * 2.2 + 2);
  if (S > .3) { maniWall(P, k, g, sd * 8.4, zf + 8, 7 + S * 6, mix(set.rock, '#8f8a80', .4)); g.keep(sd * 8.4, zf + 8, 5 + S * 3); }
  if (!wet) { flagString(Bf, [fpx, 5.3, zf + 4.4], [-fpx, 5.3, zf + 3.2], 1.2); flagString(Bf, [sd * fpx, 5.3, zf + (sd > 0 ? 4.4 : 3.2)], [sd * 14, 4, zf + 14], 1.4, .42, 2); }
  // monks' houses at the foot, under pitched sheet roofs
  const nh = 2 + Math.round(S * 2); for (let i = 0; i < nh; i++) { const s = i % 2 ? -sd : sd, w = g.rg(7, 9.5), d = g.rg(5.6, 6.8), x = s * (15.5 + g.rg(0, 3) + (i > 1 ? 1 : 0)), z = zf + 7 + (i > 1 ? 12 : 0) + g.rg(0, 2), h = g.rg(5, 6.2);
    leanBlock(B, { x, y: -.3, z, w, d, h: h + .3, ins: .14, c: WHITE }, { tin: 1, band: .3, sunk: .3, faces: 'SEW' }); tinRoof(P, x, h, z, w - .28, d - .28, 1.5, g.white(tin), WHITE); k.block(x, z, w, d, 0, h); g.keep(x, z, Math.max(w, d) * .72); }
  // the top: court, temple, wheels, a butter-lamp house
  const w = 11 + S * 8, d = 9 + S * 4, h = 5.6 + S * 2.4, zb = cz - pz + 3.8;
  g.pave(0, cz, 2 * px - 1.4, 2 * pz - 1.4, st.pave, H + Y.pave);
  const hall = prayerHall(k, g, P, { zb, y: H, w, d, h, stone, faith: 'b', roof: wet ? 'pagoda' : 'flat', rc, gilt: 1, upper: wet ? '#8a3a2c' : WHITE, tiers: 2, altar: g.ri(0, 2), wallc: g.pick(WALLS), sd });
  for (const s of [-1, 1]) { parapet(P, k, s * (px + 2.4) / 2, zt - .25, px - 2.4, .5, H, WHITE, '#8d8777'); parapet(P, k, s * (px - .25), cz, .5, 2 * pz, H, WHITE, '#8d8777'); } parapet(P, k, 0, cz - pz + .25, 2 * px, .5, H, WHITE, '#8d8777');
  if (wet) for (const s of [-1, 1]) for (let i = 0, n = Math.floor((px - 4.4) / 2.3); i < n; i++) flagPole(P, k, s * (4.6 + i * 2.3), H, zt - 1.1, g.rg(5.4, 7), g.chance(.75) ? '#f4f1ea' : FLAGS[g.ri(0, 4)], s > 0 ? .2 : PI - .2);
  else { const fx = sd * Math.min(px - 5, w / 2 + 2), fz = zt - 4; flagPole(P, k, fx, H, fz, 9.5, '#f4f1ea', .4); flagString(Bf, [fx, H + 9.1, fz], [sd * (w / 2 - .5), hall.ty + 1.2, hall.zF - .5], 1.4); flagString(Bf, [fx, H + 9.1, fz], [-sd * (px - .6), H + 1.2, zt - 1], 1.8, .42, 2); }
  const wx = -sd * (px - 1.3), wl = Math.min(d + 3, 6 + S * 8); wheelRow(P, k, wx, zb + .5, wx, zb + .5 + wl, H, wet ? rc : RED);
  chorten(P, sd * (px - 2.6), H, zt - 4.4, 2.3); k.block(sd * (px - 2.6), zt - 4.4, 2.3, 2.3, H, H + 3);
  lampHouse(P, k, g, -sd * (px - 3), H, zt - 4.6, wet ? rc : '#6b6f72');
  seat(P, k, sd * (px - 1.3), H, cz + 1, 1);
  g.bench(sd * 5.4, zf + 15 + S * 3, -sd * PI / 2).board(-sd * 4.6, zf + 1.6, sd * .5);
  flush(k, P);
  g.keep(0, cz, Math.max(px, pz) + 1);
  g.trees(Math.round(26 + S * 12), Math.max(px, pz) + 5, R + 22, { ok: (x, z) => !(Math.abs(x) < 7 && z > zt) }).scatter(['bush', 'bush', 'flower', 'grass'], 34, Math.max(px, pz) + 3, R, { ok: (x, z) => !(Math.abs(x) < 5 && z > zt) }).birds(4, { y: H + 20 });
  const sx = -sd * (px - 3.7), sz = zb + wl + 2.6;
  return {
    R, ground: set.ground, label: F.nun ? 'Buddhist nunnery' : null, people: Math.round(5 + S * 14),
    ...g.stops([g.at(sd * .8, zf + 2.4, 0, cz, H + 3.4), g.at(0, zt - 1.6, 0, hall.hz, H + 4.4), [hall.door[0], hall.door[1], 0, hall.fy + 1.6, zb], g.at(sx, sz, sx - sd * 1.6, sz - 60, H - 2)], g.at(0, Math.min(R - 8, zf + 15 + S * 3), 0, cz, H + 3)),
    see: g.tell(['The way up', ['The courtyard', wet ? 'In the wet eastern Himalaya a monastery usually stands on a levelled spur among the trees. The temple is typically a whitewashed block under a broad pitched roof, often of painted metal sheets, with a small upper storey under a second roof. Tall poles with long white prayer flags often line the way up and the edge of the court.'
      : 'In the forested Himalaya a monastery usually stands on a levelled spur among the trees, with ' + F.of + ' below it. The temple is typically whitewashed, its walls leaning slightly inward, with a dark red band under the roof and gilded ornaments above. Strings of prayer flags in five colours are often hung from a tall pole in the court.'],
      ['The prayer hall', F.N + ' usually sit in facing rows down the length of the hall. Butter lamps typically burn before the altar, and the cloth-wrapped books of the scriptures are often kept in pigeonholes beside it. The niches of this model are empty: the map does not know which images the real hall holds.'],
      ['Prayer wheels', 'Prayer wheels are usually turned clockwise as you walk past them, and chortens are typically passed keeping them on your right. ' + VIEW]])
  };
}

// ---- the hall of a newer monastery of the plains: plastered walls, a verandah of columns, a roof in tiers ----
// o: { x, zb, w, d, h, c, rc, trim, col, stone, tiers: 1 to 3, fin: 'stupa' | 'spire' | '', ver: false for a hall without a verandah, bays: how many columns the verandah has (an even number) }
function tieredHall(k, g, P, o) {
  const { B, Bg, Bf, Bl } = P, { x = 0, zb, w, d, h, rc } = o, C = o.c, S = g.size, t = .5, a = w / 2, zF = zb + d, hz = zb + d / 2, ver = o.ver !== false, vd = ver ? 3.2 : 1.8, trim = o.trim || lt(C, .3), ph = 1.1;
  const fy = g.plinth(x, zb + (d + vd) / 2, w + 3, d + vd + 2.4, ph, o.stone, { steps: 'S', sw: Math.min(8, w * .5) }), dw = Math.min(3, w * .2), dh = Math.min(3.2, h - 1.3);
  k.arch(x, fy, zF - t / 2, w, h, t, dw, dh, C, { m: 'smooth', trim, round: 1 }); k.box(x, fy, zb + t / 2, w, h, t, C, 'smooth'); for (const s of [-1, 1]) k.box(x + s * (a - t / 2), fy, hz, t, h, d - 2 * t, C, 'smooth');
  const q = { x, y: fy, z: hz, w, d, h, ins: 0 }, wn = (f, u) => { fbox(B, q, f, u, h * .26, 1.1, h * .46, .06, '#3d4a50'); fbox(B, q, f, u, h * .26 - .14, 1.5, .14, .2, trim); fbox(B, q, f, u, h * .72, 1.5, .16, .24, trim); };
  const nf = Math.max(1, Math.floor((a - dw / 2 - 1) / 2.7)); for (const s of [-1, 1]) for (let i = 0; i < nf; i++) wn('S', s * (dw / 2 + 1.7 + i * (a - dw / 2 - 1.8) / nf));
  const nsd = Math.max(2, Math.round(d / 3.2)); for (const f of 'EWN') { for (let i = 0; i < nsd; i++) wn(f, (i - (nsd - 1) / 2) * ((f === 'N' ? w : d) - 2) / nsd); fbox(B, q, f, 0, 0, (f === 'N' ? w : d) + .2, .5, .1, dk(C, .14)); }
  for (const s of [-1, 1]) fbox(B, q, 'S', s * (a + dw / 2 + .5) / 2, 0, a - dw / 2 - .5, .5, .1, dk(C, .14));
  // the verandah
  const nc = o.bays || Math.max(4, 2 * Math.round(w / 6.4)), cz2 = zF + vd - .45, ch = h - .5;
  if (ver) { for (let i = 0; i < nc; i++) { const cx = x - a + .5 + i * (w - 1) / (nc - 1); B.box(cx, fy, cz2, .62, .3, .62, trim).post(cx, fy + .3, cz2, .23, ch - .6, o.col || C, .2, 10).box(cx, fy + ch - .3, cz2, .6, .3, .6, trim); k.block(cx, cz2, .5, .5, fy, fy + ch); }
    B.box(x, fy + ch, zF + vd / 2 - .2, w + .5, .5, vd + .5, trim); }
  else { B.box(x, fy + dh + .5, zF + .75, dw + 2.4, .16, 1.5, trim).box(x, fy + dh + .66, zF + .8, dw + 2.8, .1, 1.7, dk(rc, .2)); for (const s of [-1, 1]) B.box(x + s * (dw / 2 + .9), fy + dh - .1, zF + .38, .16, .6, .76, trim); }   // no verandah: a canopy over the door
  // the roofs: one broad roof, or an upper storey under a second roof, or a third above that
  const e = 1.5, y1 = fy + h, z0r = zb - e, z1r = zF + (ver ? vd + .5 : e), r1 = 1.7 + S * .7, uw = w * .62, ud = d * .56, uh = 1.5 + S * .6, under = dk(rc, .5), rcs = g.white(rc), st1 = o.fin === 'stupa';
  B.box(x, y1, hz, w + .3, .14, d + .3, dk(C, .3));
  let top, fw;   // fw: the length of the topmost ridge
  if (o.tiers === 1) { fw = st1 ? 1.5 : Math.max(1.4, w * .3); top = hip(Bf, x, y1 + .1, (z0r + z1r) / 2, w + 2 * e, z1r - z0r, r1 + 1.3, rcs, { rw: fw, rd: st1 ? 1.5 : .3, rz: hz, under }); }
  else { const y2 = hip(Bf, x, y1 + .1, (z0r + z1r) / 2, w + 2 * e, z1r - z0r, r1, rcs, { rw: uw + .4, rd: ud + .4, rz: hz, under }) - .3; let tw = uw, td = ud;
    B.box(x, y2, hz, uw, uh, ud, C).box(x, y2 + uh * .3, hz, uw + .06, uh * .42, ud * .8, '#3d4a50').box(x, y2 + uh * .3, hz, uw * .86, uh * .42, ud + .06, '#3d4a50').box(x, y2 + uh - .16, hz, uw + .2, .16, ud + .2, trim); top = y2 + uh;
    if (o.tiers === 3) { top = hip(Bf, x, top, hz, tw + 2.4, td + 2.4, 1.2 + S * .4, rcs, { rw: tw * .5 + .3, rd: td * .5 + .3, under }) - .25; tw *= .5; td *= .5; B.box(x, top, hz, tw, 1.1, td, C).box(x, top + .3, hz, tw + .05, .5, td + .05, '#3d4a50'); top += 1.1; }
    fw = st1 ? 1.5 : Math.max(.3, tw * .4); top = hip(Bf, x, top, hz, tw + 2.4, td + 2.4, 1.4 + S * .6, rcs, { rw: fw, rd: st1 ? 1.5 : .3, under }); }
  if (st1) top += miniStupa(P, x, top - .1, hz, 2.3 + S * .8, WHITE, { gold: 1 });
  else if (o.fin === 'spire') { Bg.post(x, top - .1, hz, .5, .5, GOLD, .28, 10).post(x, top + .4, hz, .28, 2.2 + S, GOLD, .02, 10); top += 2.6 + S; }
  else { B.box(x, top - .06, hz, fw + .5, .22, .3, dk(rc, .3)); for (const s of [-1, 1]) Bg.post(x + s * (fw / 2 + .2), top + .1, hz, .14, .5, GOLD, .03, 6); top += .5; }
  // inside: mats to sit on, hanging lamps, a dais with lamps and flowers, and a seat left empty under a parasol.
  // o.altar 0, 1 or 2: the cloth behind the seat and what stands beside it (nothing, two standing lamps, two tables with flowers)
  const iw = w - 2 * t, id = d - 2 * t, z0 = zb + t, arr = o.altar || 0, [fr, cl] = arr === 1 ? ['#2f4a6b', '#e9dcb8'] : arr === 2 ? ['#c79a3a', '#8a2c24'] : ['#8a2c24', '#d8a93a'];
  B.box(x, fy + .01, hz, iw, .04, id, '#8f8577'); for (const s of [-1, 1]) for (let j = 0, n = Math.max(1, Math.floor((id - 5.6) / 2.2)); j < n; j++) B.box(x + s * iw * .2, fy + .05, z0 + 4.8 + j * 2.2, iw * .22, .03, 1.5, (j + arr) % 2 ? '#8a2c24' : arr === 1 ? '#6b7a45' : '#a5612a');
  for (const [bx, bz, bw, bd] of [[x, z0 + .03, iw, .05], [x - iw / 2 + .03, hz, .05, id], [x + iw / 2 - .03, hz, .05, id]]) B.box(bx, fy, bz, bw, 1.2, bd, dk(C, .2)).box(bx, fy + 1.2, bz, bw, .08, bd, '#c79a3a');
  if (w > 15) for (const s of [-1, 1]) for (let j = 0, n = Math.max(1, Math.round(id / 4.5) - 1); j < n; j++) { const cx = x + s * iw * .37, cz3 = z0 + id * (j + 1) / (n + 1) + .8; B.box(cx, fy, cz3, .6, .25, .6, trim).post(cx, fy + .25, cz3, .2, h - .5, o.col || C, .18, 10).box(cx, fy + h - .25, cz3, .56, .25, .56, trim); k.block(cx, cz3, .5, .5, fy, fy + h); }
  B.box(x, fy, z0 + 1.6, iw * .5, .5, 2.8, lt(C, .08)).box(x, fy + .5, z0 + 1.1, iw * .28, .45, 1.4, '#c79a3a').box(x, fy + .95, z0 + .3, iw * .24, h - 2.9, .1, fr).box(x, fy + 1.05, z0 + .37, iw * .19, h - 3.2, .05, cl);
  if (arr === 1) for (const s of [-1, 1]) { const lx = x + s * (iw * .25 + .9), lz = z0 + 1.7; B.post(lx, fy, lz, .24, .08, '#8a6a2c', .16, 10).post(lx, fy + .08, lz, .045, 1.45, '#8a6a2c', .045, 6); Bg.post(lx, fy + 1.53, lz, .07, .1, GOLD, .2, 10); Bl.post(lx, fy + 1.63, lz, .08, .22, '#ffd27a', .01, 6); }
  if (arr === 2) for (const s of [-1, 1]) { const vx = x + s * (iw * .25 - .75), vz = z0 + 1.2; B.box(vx, fy + .5, vz, .8, .45, .6, '#6e4630').post(vx, fy + .95, vz, .09, .3, '#3f6f8f', .15, 8).post(vx, fy + 1.25, vz, .24, .2, s > 0 ? '#e24a86' : '#f3c53b', .1, 8); }
  Bg.post(x, fy + .95, z0 + 1.1, .62, .14, GOLD, .74, 14).post(x, fy + 1.09, z0 + 1.1, .78, .07, GOLD, .64, 14);   // the lotus seat, with nothing on it
  const py = fy + Math.min(h - 1.2, 3.9); B.post(x, fy + .95, z0 + .55, .035, py - fy - .95, '#8a6a2c', .035, 6).post(x, py - .24, z0 + 1.1, .93, .24, '#8a2c24', .95, 16); Bg.post(x, py, z0 + 1.1, .95, .1, GOLD, .78, 16).post(x, py + .1, z0 + 1.1, .78, .2, GOLD, .16, 16).post(x, py + .3, z0 + 1.1, .06, .22, GOLD, .01, 6);   // the parasol over it
  for (let i = 0; i < 7; i++) { Bl.post(x + (i - 3) * iw * .06, fy + .62, z0 + 2.7, .04, .13, '#ffd27a', .008, 5); Bg.post(x + (i - 3) * iw * .06, fy + .5, z0 + 2.7, .04, .12, GOLD, .08, 6); if (i % 2) B.post(x + (i - 3) * iw * .07, fy + .5, z0 + 2.3, .13, .14, ['#e24a86', '#f3c53b', '#ffffff'][i % 3], .17, 8); }
  for (let j = 0; j < 2; j++) { const lz = z0 + id * (.42 + j * .3); B.post(x, fy + h - 1.1, lz, .015, 1.1, DARK, .015, 4); Bl.post(x, fy + h - 1.4, lz, .17, .3, '#ffd9a0', .1, 8); }
  k.block(x, z0 + 1.5, iw * .5, 2.9, fy, fy + 1.6);
  k.light(x, fy + h - 1.2, hz + .6, '#ffc27a', 34, Math.max(w, d) + 8);
  return { fy, zF, zb, hz, ty: y1, top, w, d, door: [x, zF - 2.2], foot: zF + vd + 1.2 + ph * 1.55 };
}

// a run of broken brick wall from (x1, z1) to (x2, z2), along x or along z: pieces of uneven height, with an optional doorway [where along it, how wide]
function brokenWall(P, k, g, x1, z1, x2, z2, t, h0, h1, c, gap) {
  const ax = Math.abs(x2 - x1) > Math.abs(z2 - z1), L = ax ? Math.abs(x2 - x1) : Math.abs(z2 - z1), n = Math.max(1, Math.round(L / 2.3)), sx = ax ? Math.sign(x2 - x1) : 0, sz = ax ? 0 : Math.sign(z2 - z1), cuts = [0, L];
  for (let i = 1; i < n; i++) cuts.push(i * L / n); if (gap) cuts.push(Math.max(0, gap[0] - gap[1] / 2), Math.min(L, gap[0] + gap[1] / 2)); cuts.sort((p, q) => p - q);
  for (let i = 0; i + 1 < cuts.length; i++) { const a0 = cuts[i], a1 = cuts[i + 1], m = (a0 + a1) / 2; if (a1 - a0 < .12 || (gap && Math.abs(m - gap[0]) < gap[1] / 2)) continue;
    const h = g.rg(h0, h1), x = x1 + sx * m, z = z1 + sz * m, w = ax ? a1 - a0 + .02 : t, d = ax ? t : a1 - a0 + .02; brickBox(P.B, x, -.2, z, w, h + .2, d, c);
    if (g.chance(.45)) P.B.box(x + (ax ? g.rg(-.3, .3) : 0), h, z + (ax ? 0 : g.rg(-.3, .3)), ax ? (a1 - a0) * .5 : t * .8, g.rg(.15, .45), ax ? t * .8 : (a1 - a0) * .5, dk(c, .07)); k.block(x, z, w, d, 0, h); }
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
  brickBox(P.B, cx, 0, zi + 2.2, 5.2, .7, 3.4, c); brickBox(P.B, cx, .7, zi + 1.4, 3.4, .5, 1.5, dk(c, .06)); P.B.box(cx, 0, zi + 4.2, 2.2, .35, .7, c); k.block(cx, zi + 2.2, 5.2, 3.4, 0, 1.3);
  const wxx = cx - ci * .5, wzz = cz + ci * .45; k.cyl(wxx, 0, wzz, 1.1, .7, c, 'smooth', { s: 16, solid: 1 }); brickDrum(P.B, wxx, 0, wzz, 1.1, .7, c, 16); P.B.post(wxx, .66, wzz, .78, .06, '#20262a', .78, 12);
  g.keep(cx, cz, a * 1.42 + 1);
}
// a ruined brick stupa or temple: terraces with a walk on the lowest, the stump of a drum and dome on top. Returns the height of the walk.
function mound(k, g, P, x, z, w, S, c) {
  const h1 = 2.2 + S * .8, h2 = 2.4 + S * 1.2, h3 = 1.8 + S, w2 = w - 5.6, w3 = w2 * .62, z2 = z - .4, ty = g.plinth(x, z, w, w, h1, c, { steps: 'S', sw: 3.6, m: 'smooth', trim: false }), rr = w3 * .43, hc = 1 + S * .8, B = P.B, j = dk(c, JOINT), y3 = ty + h2 + h3;
  for (let yy = .26; yy < h1 - .1; yy += .32) B.box(x, yy, z, w + .04, .045, w + .04, j);
  brickBox(B, x, ty, z2, w2, h2, w2, dk(c, .04)); k.block(x, z2, w2, w2, ty, ty + h2); brickBox(B, x, ty + h2, z2, w3, h3, w3, c);
  k.cyl(x, y3, z2, rr, hc, dk(c, .06), 'smooth', { s: 20 }); brickDrum(B, x, y3, z2, rr, hc, c, 20, .2); k.dome(x, y3 + hc, z2, rr, c, { m: 'smooth', h: .45, onion: 0, fin: false, s: 20 }); brickDome(B, x, y3 + hc, z2, rr, .45, c, 20, .2);
  return ty;
}

// ---- the remains of an ancient monastery: used only where the name, or the first words of the description, speak of ruins or of digging ----
function ruin(k, p, g) {
  const set = g.set, st = g.style, S = g.size, sd = g.chance(.5) ? 1 : -1, R = 64 + S * 12, P = kit5(), c = mix(BRICK, st.stone, .18), gravel = '#b7a488';
  const Q = 22 + S * 10, qx = -sd * (Q / 2 + 2.8), qz = -7 - S * 2, zq = qz + Q / 2, w1 = 15 + S * 6, mx = sd * (w1 / 2 + 3.6), mz = qz - 1, mf = mz + w1 / 2, h1 = 2.2 + S * .8;
  const zs = zq + 9 + S * 3, E = Math.max(Q + 9, w1 + 11), zn = qz - Q / 2 - 8, zj = zq + 5, zm = mf + h1 * 1.55 + 2.6;
  // a fenced lawn, the way such remains are usually kept; gravel walks to the court of cells and to the brick mound beside it
  g.lawn(0, (zs + zn) / 2, 2 * E, zs - zn, mix(set.grass, set.ground, .25)); for (const s of [-1, 1]) { g.fence(s * 2.4, zs, s * E, zs, 1); g.fence(s * E, zs, s * E, zn, 1); }
  g.path([[0, R - 6], [0, zn + 3]], 2.8, gravel).path([[0, zj], [qx, zj], [qx, zq + .4]], 2.4, gravel).path([[0, zm], [mx, zm], [mx, mf + h1 * 1.55]], 2.4, gravel);
  cells(P, k, g, qx, qz, Q, c);
  mound(k, g, P, mx, mz, w1, S, c); g.keep(mx, mz, w1 * .75);
  for (let i = 0, n = 4 + Math.round(S * 4); i < n; i++) { const sg = i % 2 ? 1 : -1, x = mx + sg * (3.6 + Math.floor(i / 2) * 2.7), z = mf + 2 + ((i >> 1) % 2) * 1.6 + g.rg(0, .5), s = g.rg(1.2, 2); miniStupa(P, x, 0, z, s, mix(c, '#b3a896', g.rg(0, .5))); k.block(x, z, s, s, 0, 2); g.keep(x, z, s); }   // small votive stupas at its foot
  g.board(-sd * 2.6, zs - 2.2, sd * .4).bench(sd * 3, zj + 2.4, -sd * PI / 2);
  flush(k, P);
  g.trees(Math.round(12 + S * 8), E * .7 + 8, R + 22, { ok: (x, z) => Math.abs(x) > E + 2 || z > zs + 2 || z < zn - 2 }).scatter(['bush', 'grass'], 12, E * .6, R).birds(4);
  return {
    R, ground: set.ground, label: 'ruined Buddhist monastery', ruin: 1, people: Math.round(3 + S * 10), note: 'The remains follow the usual plan of such a monastery, not a survey of this one.',
    ...g.stops([g.at(sd * .6, zs - 3.4, sd * 2, qz, 3), g.at(qx, qz - Q / 2 + 12.4, qx, qz - Q / 2, 1.5), g.at(qx + sd * (Q / 2 - 8), qz + 1.5, qx + sd * (Q / 2 - 1.5), qz - 4.5, .9), g.at(mx - sd * (w1 / 2 - 1.3), mz + w1 / 2 - 1.3, qx, qz, 0)], g.at(0, Math.min(R - 8, zs + 5 + S * 2), sd * 3, qz, 3.5)),
    see: g.tell(['The way in', ['The courtyard', 'An ancient Buddhist monastery of the plains was usually a square of small cells opening onto a verandah around an open court, with a shrine in the middle of the far side. What survives is typically the lowest courses of brick, cleared and made firm by archaeologists.'],
      ['The cells', 'Each cell was typically the room of one or two monks, often with a niche for a lamp. Where there were upper floors they were usually reached by a stair in a corner, and the verandah roof often stood on pillars of which only the stumps remain.'],
      ['The stupa mound', 'Beside the monks\' quarters there was usually a great stupa or temple of brick, often rebuilt larger several times, with small votive stupas set round its foot by pilgrims. ' + VIEW]])
  };
}

// ---- a monastery of the plains and settlements: a broad hall in a walled garden. The seed is spent on its form: the gate, the front and the roofs of
// the hall, the colours, what stands in the garden and where the house of the monks or nuns is ----
const T_OPEN = ['tibetan', 'nyingma', 'kagyu', 'gelug', 'gelugpa', 'sakya', 'rinpoche', 'lama', 'karmapa'], AGED = ['ancient', 'century', 'centuries', 'bce', 'medieval', 'mediaeval'];
function vihara(k, p, g) {
  const set = g.set, st = g.style, S = g.size, sd = g.chance(.5) ? 1 : -1, R = 62 + S * 12, P = kit5(), { B, Bg, Bf } = P, F = folk(g);
  // which tradition built it: the name decides, then the first words of the description, and only where both are silent the region
  const nT = g.named(...TIB) || lingName(g), nH = g.named(...THAI), nE = g.named(...EAST), quiet = !(nT || nH || nE), himal = st.key === 'tibetan' || st.key === 'himalaya';
  const oT = quiet && g.opens(...T_OPEN), oH = quiet && !oT && g.opens(...THAI), oE = quiet && !oT && !oH && g.opens(...EAST), mute = quiet && !oT && !oH && !oE;
  // in the plains of the far north-east (upper Assam, the low east of Arunachal Pradesh) the Buddhists are mostly Tai peoples of the Theravada tradition
  const tai = mute && p.lon > 94.8 && p.lat > 26.5 && set.alt < 600 && (st.key === 'tibetan' || st.key === 'assam');
  const tib = nT || oT || (mute && himal && !tai), thai = !tib && (nH || oH || tai), east = !tib && !thai && (nE || oE), old = g.opens(...AGED);
  const gate = g.ri(0, 2), ver = g.chance(.7), r1 = g.r(), r2 = g.r(), r3 = g.r(), r4 = g.r(), r5 = g.r(), r6 = g.r(), house = g.ri(0, 2), altar = g.ri(0, 2), wallc = g.pick(WALLS);
  const tiers = thai ? (S > .7 || r1 < .5 ? 3 : 2) : S > .7 ? 3 : r1 < .3 ? 1 : 2, fin = thai ? 'spire' : east ? '' : r2 < .65 ? 'stupa' : '', hasStupa = tib || r6 < .72;
  const C = tib ? WHITE : thai ? (r3 < .6 ? '#f4eee0' : '#f1e3c2') : east ? (r3 < .6 ? '#eee6d6' : '#e3d9c6') : [st.plaster, '#efe3c6', '#e9d3a2', '#f2ead9'][Math.floor(r3 * 4)];
  const rc = thai ? ['#b8472b', '#a33a2a', '#3f6b4f'][Math.floor(r4 * 3)] : east ? (r4 < .5 ? '#4f5357' : '#5b5148') : [st.roof, st.roof, '#a04a32', '#6f4a36'][Math.floor(r4 * 4)], stone = mix(st.stone, '#a9a294', .4);
  const W = 44 + S * 14, D = 40 + S * 10, zc = -4, zS = zc + D / 2, zN = zc - D / 2, w = 14 + S * 8, d = 10 + S * 4, h = 5.6 + S * 2.2, zb = zN + 4.5, gw = 5.2, wh = 2;
  const hall = tib ? prayerHall(k, g, P, { zb, w, d, h, stone, faith: 'b', gilt: 1, upper: S > .5 ? '#8a3a2c' : WHITE, altar, wallc, sd })
    : tieredHall(k, g, P, { zb, w, d, h, c: C, rc, stone, trim: thai ? '#d8a93a' : east ? '#5a3a2c' : undefined, col: east ? '#8a2f25' : undefined, tiers, fin, ver, altar, bays: (w < 17 ? 4 : 6) + (r5 < .5 ? 0 : 2) });
  const foot = hall.foot, wc = tib ? WHITE : lt(C, .05), cap = tib ? RED : lt(stone, .1);
  g.path([[0, R - 6], [0, foot + .2]], 3.6).pave(0, foot + 3, w * .8, 6);
  // the compound wall. On the side of the road: an open gateway between two piers, a roofed gate, or no wall at all but a clipped hedge, so that the hall shows from the road
  const wall = (x, z, ww, dd) => { B.box(x, 0, z, ww, wh, dd, wc).box(x, wh, z, ww + .2, .14, dd + .2, cap); k.block(x, z, ww, dd, 0, wh + .4); };
  wall(0, zN, W + .7, .7); for (const s of [-1, 1]) wall(s * W / 2, zc, .7, D);
  if (gate === 2) for (const s of [-1, 1]) g.hedge(s * (gw / 2 + .7), zS, s * (W / 2 - .35), zS, 1.1, g.white('#4c7a37', .7), 1);
  else { const a = gw / 2 + 1.25, py = wh + (gate ? 2 : 1.3);
    for (const s of [-1, 1]) { const gx = s * (gw / 2 + .6); wall(s * (W / 2 + a) / 2, zS, W / 2 - a, .7); B.box(gx, 0, zS, 1.3, py, 1.3, tib ? WHITE : C).box(gx, py, zS, 1.6, .22, 1.6, cap); k.block(gx, zS, 1.3, 1.3, 0, 5);
      if (gate) continue; tib ? banner(Bg, gx, wh + 1.52, zS, .9) : thai ? Bg.post(gx, wh + 1.52, zS, .3, .9, GOLD, .02, 8) : B.post(gx, wh + 1.52, zS, .36, .5, lt(C, .2), .06, 10); }
    if (gate) { const y = py + .22, gl = gw + 3.6;   // the roofed gate: a beam across the piers under a small roof, or in the Tibetan manner a flat top with the red band
      if (tib) { B.box(0, y, zS, gl, .3, 1.2, '#efe6d0').box(0, y + .3, zS, gl - .1, .55, 1.1, RED).box(0, y + .85, zS, gl + .3, .14, 1.5, '#efe6d0'); for (const s of [-1, 1]) banner(Bg, s * (gl / 2 - .5), y + .99, zS, .8); }
      else { B.box(0, y, zS, gl, .36, 1.1, dk(C, .16)); hip(Bf, 0, y + .36, zS, gl + 1.8, 3, 1.25, g.white(rc), { rw: gl * .5, rd: .2, under: dk(rc, .5) }); if (thai) Bg.post(0, y + 1.55, zS, .2, .9, GOLD, .02, 8); } } }
  for (const s of [-1, 1]) g.lawn(s * (W / 4 + 1.2), (foot + zS) / 2 - .3, W / 2 - 6.4, zS - foot - 4);
  // the pipal tree on its platform; across the path from it a small stupa, or a shelter to sit in
  const tx = sd * (W / 4 + 1.4), tz = zS - 7.5 - S * 2, kind = grows('tree', set) ? 'tree' : set.trees[0];
  k.cyl(tx, 0, tz, 2.6, .55, stone, 'wall', { s: 20, solid: true }); if (kind) { k.cyl(tx, .55, tz, 2.3, .04, '#5d4a36', 'ground', { s: 20 }); k.scatter(kind, [[tx, .55, tz, 1.5, g.rg(0, 6)]]); } g.keep(tx, tz, 4.4);
  if (tib) wheelRow(P, k, tx + sd * 4.6, tz - 2.4, tx + sd * 4.6, tz + 2.4, 0);
  const sx = -sd * (W / 4 + 1.4), sz = tz + .5; g.disc(sx, sz, 4.4, st.pave);
  if (tib) { B.box(sx, 0, sz, 4, .5, 4, stone); chorten(P, sx, .5, sz, 2.9 + S * .8); k.block(sx, sz, 3.6, 3.6, 0, 6); }
  else if (hasStupa) { miniStupa(P, sx, 0, sz, 4.2 + S * 1.2, WHITE, { gold: 1, base: stone }); k.block(sx, sz, 4 + S * 1.2, 4 + S * 1.2, 0, 6); }
  else g.pavilion(sx, sz, 4, 4, 2.6, lt(C, .05), { roof: 'hip', rc, pc: stone, sq: 1 });
  // the house of the monks or nuns: along one side wall or the other, or beside the hall at the back. A lotus pond or a flower bed on the other side
  const hs = house === 1 ? -sd : sd, bw = house === 2 ? 9.5 : 7, bd = house === 2 ? 6.4 : 14, bx = hs * (W / 2 - (house === 2 ? 6.5 : 5.5)), bz = zN + (house === 2 ? 5.6 : 11.5);
  g.building(bx, bz, bw, bd, 6.2, C, { floors: 2, roof: tib ? 'flat' : 'gable', turn: house === 2 ? 0 : 1, rc, door: house === 2 ? 'S' : hs > 0 ? 'W' : 'E', m: 'smooth' }); if (tib) B.box(bx, 5.7, bz, bw + .16, .5, bd + .16, RED);
  const px = -hs * (W / 2 - 6.5), pzz = zN + 10.5;
  if (S > .3 || r1 > .62 || g.named('pond', 'lotus', 'tank')) g.pond(px, pzz, 8, 9, { lilies: 6 }); else { g.bed(px, pzz, 7, 6, 12); g.bench(px + hs * 4.8, pzz, hs * PI / 2); }
  // the forecourt
  for (const s of [-1, 1]) { g.lampPost(s * (gw / 2 + 2.4), zS - 2.6, 4.2, { light: s === sd }); g.lampPost(s * (w * .4 + 1.6), foot + 1.4); }
  g.bench(sd * 3.4, (foot + zS) / 2 + 1, -sd * PI / 2).bench(-sd * 3.4, (foot + zS) / 2 - 3, sd * PI / 2).board(-sd * (gw / 2 + 2.8), zS + 2.2, sd * .3);
  if (S > .5) g.stalls(sd * 8, zS + 13, 2, 5, -sd);
  if (tib) { const fx = sd * 6.4, fz = foot + 4.5, fh = 9.5; flagPole(P, k, fx, 0, fz, fh, '#f4f1ea', .4); flagString(Bf, [fx, fh - .4, fz], [sd * (w / 2 - .5), hall.ty + 1.2, hall.zF - .5], 1.4); flagString(Bf, [fx, fh - .4, fz], [sd * (gw / 2 + .6), wh + (gate === 2 ? .4 : 2.3), zS], 2.2, .42, 2); flagString(Bf, [fx, fh - .4, fz], [tx + sd * 4.6, 1.9, tz], 1.6, .42, 4); }
  flush(k, P);
  g.keep(0, hall.hz, w * .75).avenue(0, zS + 15, R - 8, 9, { half: 5.6 }).trees(Math.round(12 + S * 8), 14, R + 24, { ok: (x, z) => Math.abs(x) > W / 2 + 3 || z > zS + 4 || z < zN - 3 || (Math.abs(x) > w / 2 + 5 && Math.abs(x) < W / 2 - 2.5 && z < foot - 2 && z > zN + 2.5) })
    .scatter(['bush', 'flower'], 16, 8, W / 2, { ok: (x, z) => Math.abs(x) > 4 && Math.abs(x) < W / 2 - 2 && z < zS - 2 && z > foot }).birds(5);
  const how = ' whitewashed walls that lean slightly inward, a dark red band under a flat roof and gilded ornaments above the door. Prayer flags are typically hung in strings of five colours.';
  return {
    R, ground: set.ground, label: F.nun ? 'Buddhist nunnery' : null, note: old ? 'The description speaks of an ancient site. The model shows a present-day monastery of the kind, not what stands at the site.' : null,
    ...g.stops([g.at(sd * 1.2, zS + 5.5, 0, hall.hz, 5), g.at(0, foot + 7 + S * 3, 0, hall.hz, hall.fy + h * .75), [hall.door[0], hall.door[1], 0, hall.fy + 1.6, zb], g.at(-sd * (W / 2 - 2.2), sz + 5, tx, tz, 3.4)], g.at(0, Math.min(R - 8, zS + 10 + S * 4), 0, hall.hz, 5.5)),
    see: g.tell([gate === 2 ? 'The way in' : 'The gate', ['The prayer hall', tib ? (nT || oT ? 'Tibetan communities settled in India usually build their monasteries in the manner of the plateau:' : 'A monastery of the Tibetan tradition is usually built in the manner of the plateau:') + how
      : tai ? 'In the plains of the far north-east of India a Buddhist monastery is often one of the Tai peoples, who follow the Theravada tradition of Myanmar and Thailand. It is typically a hall under a tiered roof with a slender gilded spire, set in a garden.'
        : 'A Buddhist monastery in the plains is usually a garden around one broad prayer hall, often behind a wall. The hall often has a roof in tiers, and communities from other Buddhist countries typically build it in the manner of their own homeland.'],
      ['Inside the hall', tib ? F.N + ' usually sit in facing rows down the length of the hall, with butter lamps before the altar and the cloth-wrapped books of the scriptures beside it. The niches of this model are empty: the map does not know which images the real hall holds.'
        : 'Visitors usually leave their shoes at the door and sit on the floor facing the altar, where lamps and flowers are typically offered. Early Buddhist carving often showed the Buddha by a sign such as an empty seat under a parasol rather than as a figure, and this model does the same: the map does not know which image the real hall holds.'],
      [kind ? 'The pipal tree' : hasStupa ? 'The small stupa' : 'The garden', (kind ? 'A pipal tree is often grown in a monastery garden, in memory of the tree under which the Buddha is said to have awakened, and is usually given a platform to sit on. ' : '') + (hasStupa ? 'A small stupa typically stands in the garden, and people usually walk round it clockwise.' : 'A monastery garden usually also has a roofed place to sit, and it is typically kept quiet.')]])
  };
}

function gompa(k, p, g) {
  const set = g.set, mount = set.biome === 'mountain' || set.biome === 'alpine';
  // The remains of an ancient monastery are a look of the plains and the low hills only: a monastery of the mountains is never drawn as an excavated brick
  // court (where its own words speak of ruin, the engine says so in the note). The look is chosen by the NAME (ruins, remains, excavated, a mound, or
  // "university": a university that the list files under monasteries is one of the ancient ones) or, where the name does not say temple, by the opening of
  // the description (ruins, an excavation, an archaeological site). Two more openings are fitted to single sights whose words say nothing general about
  // what they are: "Diamond Triangle" (Lalitgiri; the three excavated sites of Odisha go by that name) and the find of a "copper plate" (Nandadirghi Mahavihara).
  if (!mount && (g.named(...RUINS, 'remains', 'excavated', 'mound', 'university') || (!g.named('temple', 'mandir') && g.opens(...RUINS, 'in ruins', 'excavation', 'excavations', 'excavated', 'archaeological site', 'archaeological remains', 'diamond triangle', 'copper plate')))) return ruin(k, p, g);
  if (mount && (set.dry || set.flora === 'none' || set.flora === 'scrub')) return crag(k, p, g);
  return mount ? ridge(k, p, g) : vihara(k, p, g);
}

// ================================================= stupas =================================================
// a gateway of the ancient kind, two posts and three crossbeams, left plain (the real ones are carved all over). turn: it spans z instead of x
function torana(B, k, x, z, turn, s, c, y = 0) {
  const hw = 1.3 * s, ph = 5 * s, pt = .52 * s, bx = (u, yy, w, h, d, col = c) => turn ? B.box(x, y + yy, z + u, d, h, w, col) : B.box(x + u, y + yy, z, w, h, d, col);
  for (const sg of [-1, 1]) { bx(sg * hw, 0, pt, ph, pt); bx(sg * hw, ph * .52, pt * 1.5, .24 * s, pt * 1.4, lt(c, .08)); turn ? k.block(x, z + sg * hw, pt + .1, pt + .1, y, y + ph) : k.block(x + sg * hw, z, pt + .1, pt + .1, y, y + ph); }
  [.58, .74, .9].forEach((f, i) => { const w = 2 * hw + pt + (2.2 - i * .3) * s; bx(0, ph * f, w, .38 * s, pt * .8, i % 2 ? lt(c, .06) : c); for (const sg of [-1, 1]) bx(sg * (w / 2), ph * f - .06 * s, .26 * s, .5 * s, pt * .88, dk(c, .1)); if (i < 2) for (const u of [-.5, 0, .5]) bx(u * hw, ph * f + .38 * s, .2 * s, ph * .16 - .38 * s, pt * .5, dk(c, .05)); });
}
// the body of a stupa of the Indian kind: a round terrace with a parapet, the dome, the square railing on its top and the mast with three parasols
// m: 'wall' (stone), 'smooth' (plaster) or 'brick' (smooth with course lines)
function stupaBody(P, k, x, z, r, hd, c, m0 = 'wall', y = 0) {
  const brick = m0 === 'brick', m = brick ? 'smooth' : m0, rd = r + 1.5, y1 = y + hd + .9 * r * .97, B = m === 'wall' ? P.Bw : P.B, hs = r * .3;
  k.cyl(x, y - .2, z, rd, hd + .2, c, m, { s: 40 }); k.cyl(x, y + hd, z, rd + .12, .9, lt(c, .07), 'smooth', { s: 40 }); k.dome(x, y + hd, z, r, c, { m, h: .9, onion: 0, fin: false, s: 40 });
  if (brick) { brickDrum(P.B, x, y, z, rd, hd, c, 40); brickDome(P.B, x, y + hd, z, r, .9, c, 40, 1.15); }
  B.box(x, y1 - .05 * r, z, hs, r * .2, hs, lt(c, .05)); P.B.box(x, y1 + r * .15, z, hs + .3, r * .04, hs + .3, lt(c, .15)).post(x, y1 + r * .19, z, r * .04, r * .58, lt(c, .1), r * .025, 8);
  for (let i = 0; i < 3; i++) P.B.post(x, y1 + r * (.36 + i * .13), z, r * (.27 - i * .06), r * .045, lt(c, .12), r * (.22 - i * .06), 16);
  roundBlock(k, x, z, rd + .25, y - 1, 99);
}

// ---- the stupa of the ancient Indian kind: whole, worn down to its drum, or a modern memorial in the old form ----
function indian(k, p, g) {
  const set = g.set, st = g.style, S = g.size, sd = g.chance(.5) ? 1 : -1, P = kit5(), { B, Bw } = P;
  const worn = g.named(...RUINS, 'remains', 'mound') || g.opens(...RUINS, 'in ruins'), modern = !worn && (g.named('memorial', 'museum', 'bhoomi', 'bhumi') || g.opens('shrine', 'memorial')), many = !modern && (g.named('stupas') || g.opens('stupas'));
  // ancient only where the name or the first words say so: a row that says nothing but "stupa" is not called ancient, and gets no remains of a monastery beside it
  const old = worn || (!modern && (g.named(...OLD) || g.opens(...OLD)));
  const andhra = !modern && st.key === 'dravida' && p.lat > 14.5 && p.lat < 18 && p.lon > 78.5 && p.lon < 82.8;   // the lower Krishna and Godavari country
  // brick where the row itself says brick, and in the stoneless plains of the north; stone on the plateau, in the hills and in the south
  const north = (st.key === 'nagara' || st.key === 'bengal') && set.alt < 350 && set.biome === 'plain', brick = !modern && (north || g.named('brick', 'bricks') || g.opens('brick', 'bricks')), bm = modern ? 'smooth' : brick ? 'brick' : 'wall', c = modern ? WHITE : brick ? mix(BRICK, st.stone, .15) : mix(st.stone, '#b9a587', .35), stone = modern ? '#d9d2c2' : mix(st.stone, '#b3a896', .45);
  const hilly = !modern && set.slope >= .12 && set.biome !== 'plain', steep = Math.min(1, set.slope / .4);
  const r = worn ? 6 + S * 6 : modern ? 4.5 + S * 3.5 : 5.5 + S * 6.5, hd = worn ? 1.5 + S : 1.6 + S * 2.2, rd = r + 1.5, rv = rd + 3.4, rh = worn ? 1.5 : 1.9 + S * .7, ts = .95 + S * .45;
  const H = hilly ? Math.round(2.5 + steep * 2.5) : 0, cz = hilly ? -6 : -6 - S * 4, R = hilly ? 68 : 62 + S * 14, south = cz + rv, top = worn ? H + hd + 1 : H + hd + r * .6;
  let zt = south + 3.5, zf = zt;
  if (hilly) { ({ zt, zf } = knoll(k, g, { cz: cz + 1.4, px: rv + 2.4, pz: rv + 3.8, H, L: 6 + H * 1.25, stone: mix(set.rock, '#a9a294', .5) })); g.pave(0, cz + 1.4, 2 * rv + 3.4, 2 * rv + 6.2, st.pave, H + Y.pave); g.path([[0, R - 6], [0, zf + .4]], 3); }
  else { if (!set.dry) g.disc(0, cz, rv + (modern ? 11 : 28), mix(set.grass, set.ground, .3), 'ground', Y.lawn); g.disc(0, cz, rv + 1.3, st.pave); g.path([[0, R - 6], [0, south + 1]], 3.2); }
  if (worn) {   // the drum, the broken core above it and the grass that has grown over the top
    k.cyl(0, H - .2, cz, rd, hd + .2, c, brick ? 'smooth' : 'wall', { s: 36 }); k.cyl(0, H + hd, cz, r * .86, .8 + S * .6, dk(c, .05), brick ? 'smooth' : 'wall', { s: 32 }); if (brick) { brickDrum(B, 0, H, cz, rd, hd, c, 36); brickDrum(B, 0, H + hd, cz, r * .86, .8 + S * .6, c, 32, .2); } k.dome(0, H + hd + .8 + S * .6, cz, r * .84, mix(set.ground, set.grass, .5), { m: 'ground', h: .26, onion: 0, fin: false, s: 30 });
    for (let i = 0, n = Math.round(r * 2.2); i < n; i++) { const a = g.rg(0, TAU), rr = rd - g.rg(.3, 1); (brick ? B : Bw).box(Math.cos(a) * rr, H + hd, cz + Math.sin(a) * rr, g.rg(.8, 1.8), g.rg(.15, .6), g.rg(.6, 1.1), dk(c, g.rg(0, .1)), PI / 2 - a); }
    roundBlock(k, 0, cz, rd + .25, H - 1, 99);
  } else stupaBody(P, k, 0, cz, r, hd, c, bm, H);
  if (andhra) for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {   // the platform that stands out from the drum at each of the four sides, with its five pillars (stumps on a worn stupa)
    const pw = Math.min(5.2, rd * .62), pd = 1.3, x = ax * (rd + pd / 2 - .25), z = cz + az * (rd + pd / 2 - .25); brick ? brickBox(B, x, H - .2, z, ax ? pd : pw, hd + .2, ax ? pw : pd, lt(c, .04)) : Bw.box(x, H - .2, z, ax ? pd : pw, hd + .2, ax ? pw : pd, lt(c, .04));
    for (let i = -2; i <= 2; i++) B.post(x + (ax ? 0 : i * pw * .2), H + hd, z + (ax ? i * pw * .2 : 0), .13, worn ? g.rg(.3, 1.3) : 2.6 + S, stone, .11, 8); k.block(x, z, ax ? pd : pw, ax ? pw : pd, H - 1, H + hd + 3);
  }
  // the railing round the path, whole or in pieces, and the gateways
  railing(B, k, 0, H, cz, rv, rh, stone, worn ? [[PI / 2, .5], [PI / 2 + sd * 2, .8], [-PI / 2 + sd * .4, 1], [PI / 2 - sd * 1.3, .3]] : [0, PI / 2, PI, -PI / 2].map(a => [a, 1.75 * ts / rv]));
  if (!worn) for (const [a, t] of modern || S < .35 ? [[PI / 2, 0]] : [[PI / 2, 0], [0, 1], [PI, 0], [-PI / 2, 1]]) torana(B, k, Math.cos(a) * rv, cz + Math.sin(a) * rv, t, ts, stone, H);
  let s4, t4;
  if (hilly) { s4 = g.at(sd * (rv + 1.3), cz + rv * .85, -sd * rv * .1, cz - 45, H + 3); t4 = ['The hilltop', 'A stupa was often raised on a hill, where it could be seen from far along the roads below. ' + VIEW]; }
  else if (modern) {
    for (const s of [-1, 1]) { g.lampPost(s * (rv + 2.4), cz + rv * .6, 4.2).lampPost(s * (rv + 2.4), cz - rv * .6, 4.2).bed(s * 7, south + 9, 6, 3, 10); } g.bench(sd * (rv + 3.4), cz, -sd * PI / 2).bench(-sd * (rv + 3.4), cz + 3, sd * PI / 2).board(sd * 4.8, south + 3, -sd * .3);
    if (set.coast) g.sea(cz - rv - 14);
    s4 = g.at(-sd * (rv + 7), south + 2, 0, cz, hd + r * .6); t4 = ['The garden', 'A memorial stupa usually stands in a small garden with lamps and seats, and people typically walk round it clockwise before they sit. ' + VIEW];
  } else {
    const Qc = 15 + S * 6, cxx = sd * (rv + Qc / 2 + 5), czz = cz + 2, zq = czz + Qc / 2, zb2 = Math.max(zq + 3, south + 4);
    if (old) { cells(P, k, g, cxx, czz, Qc, brick ? c : mix(BRICK, st.stone, .3), worn ? .55 : .7); g.path([[0, zb2], [cxx, zb2], [cxx, zq + .4]], 2.2, '#b7a488'); }
    for (let i = 0, nv = many ? 3 : 3 + Math.round(S * 4); i < nv; i++) { const a = PI / 2 + sd * (.75 + i * .33), rr = rv + 3.2 + (i % 2) * 2.6, x = Math.cos(a) * rr, z = cz + Math.sin(a) * rr, s = g.rg(1.3, 2.2); miniStupa(P, x, 0, z, s, mix(c, '#b3a896', g.rg(0, .4)), { wall: 1 }); k.block(x, z, s, s, 0, 2); g.keep(x, z, s); }
    if (many) for (const [x, z] of [[-sd * (rv + 13), cz + 1], [-sd * (rv + 5.5), cz - rv - 3.5]]) { stupaBody(P, k, x, z, r * .42, hd * .5, c, bm); g.keep(x, z, r * .42 + 3); }
    g.board(sd * 4.8, south + 3, -sd * .3).bench(-sd * 3.4, south + 6.5, sd * PI / 2);
    if (old) { s4 = g.at(cxx + 1.3, czz + Qc * .1, 0, cz, hd + r * .5); t4 = ['The monastery remains', 'Monks usually lived beside a great stupa, in small cells around a court, and pilgrims often added little votive stupas near it. ' + VIEW]; }
    else {   // a tree on a stone platform to sit under, with the dome beyond it
      const tx = sd * (rv + 9.5), tz = cz + 12.5, kind = grows('tree', set) ? 'tree' : set.trees.find(n => n !== 'bush'), stn = mix(st.stone, '#a9a294', .4);
      k.cyl(tx, 0, tz, 2.3, .5, stn, 'wall', { s: 18 }); roundBlock(k, tx, tz, 2.3, 0, 2.5); if (kind) { k.cyl(tx, .5, tz, 2, .04, '#5d4a36', 'ground', { s: 18 }); k.scatter(kind, [[tx, .5, tz, 1.3, g.rg(0, 6)]]); } g.keep(tx, tz, 4.2);
      g.bench(sd * (rv + 14.6), cz + 8, -sd * PI / 2);
      s4 = g.at(sd * (rv + 12.5), cz + 9.5, 0, cz, hd + r * .5); t4 = ['Beside the stupa', 'Small stupas are often built beside a large one, and people usually walk round each of them clockwise' + (kind ? '. A tree with a stone platform to sit on often stands near by. ' : '. ') + VIEW];
    }
  }
  flush(k, P);
  if (hilly) g.trees(22, rv + 8, R + 22, { ok: (x, z) => !(Math.abs(x) < 14 && z > zt - 2) }).scatter(['bush', 'grass'], 20, rv + 6, R, { ok: (x, z) => !(Math.abs(x) < 6 && z > zt) }).birds(4, { y: H + 20 });
  else g.trees(Math.round(12 + S * 8), rv + 12, R + 22).scatter(['bush', 'grass'], 12, rv + 8, R).birds(4);
  // stop 3 stands on the path by the railing and looks the way pilgrims walk: clockwise, the dome on the right. It looks ahead along
  // the railing, not at the drum, so that the drum fills only the right third of the view
  const rs = rv - 1.35, a3 = (sd > 0 ? 0 : PI) - 1, a3b = a3 + .75;
  return {
    R, ground: set.ground, label: worn ? 'ruined stupa' : modern ? 'memorial stupa' : null, ruin: worn ? 1 : undefined,
    note: worn ? 'The remains follow the usual plan of such a stupa, not a survey of this one.' : modern ? null : old ? 'The model shows such a stupa complete: of most ancient stupas far less stands today.' : 'The map does not say what kind of stupa this is: the model shows the oldest Indian form.', people: Math.round(4 + S * 16),
    ...g.stops([hilly ? g.at(sd * 1, zf + 1.6, 0, cz, top) : g.at(-sd * (rv * .55 + 3), south + 4, 0, cz, top), g.at(-sd * 2.4, hilly ? south + 4.2 : south + 5, 0, cz, top + (worn ? 0 : r * .15)),
      g.at(Math.cos(a3) * rs, cz + Math.sin(a3) * rs, Math.cos(a3b) * (rv - .5), cz + Math.sin(a3b) * (rv - .5), H + hd + (worn ? .4 : r * .12 + .3)), s4],
      hilly ? g.at(0, Math.min(R - 8, zf + 5.5), 0, cz, top) : g.at(0, Math.min(R - 8, south + (worn ? 8 : 12) + S * 6), 0, cz, top * .9)),
    see: g.tell(['The approach', worn ? ['The drum', 'What survives of an ancient stupa is often only its lowest part: the round drum of brick or stone that carried the dome, and stumps of the railing that ran round it. The dome above was usually a solid mass over a small sealed chamber for relics.']
      : modern ? ['The gateway', 'A memorial stupa of today usually keeps the ancient Indian form: a solid dome on a round drum, a small square railing and a mast with parasols on top, a railing round the path and a gateway of two posts and three crossbeams.']
        : ['The gateway', 'A stupa of the ancient Indian kind is usually a solid dome raised over relics, on a round drum. A stone railing typically surrounds it, often with a gateway of two posts and three crossbeams at each of the four sides; on the best preserved ones these are covered in carved stories, which this model leaves plain.' + (north ? ' In the plains of the north, where stone is scarce, the dome was usually built of brick.' : '')],
      ['The path round the dome', 'Pilgrims usually walk round a stupa clockwise, keeping the dome on their right, on a path between the railing and the drum.' + (worn ? '' : ' The square railing on top typically marks the relic chamber below, and the mast with its parasols is an old sign of honour.') + (andhra ? ' In the Andhra country a platform typically stood out from the drum at each of the four sides and carried five tall pillars.' : '')], t4])
  };
}

// ---- Tibetan chortens: one, or a row of them, on a stone terrace with prayer wheels and flags ----
function chortens(k, p, g) {
  const set = g.set, st = g.style, S = g.size, sd = g.chance(.5) ? 1 : -1, P = kit5(), { B, Bf } = P, steep = Math.min(1, set.slope / .4), hilly = set.slope >= .1, dry = set.dry || set.flora === 'none' || set.flora === 'scrub', stone = mix(set.rock, dry ? '#c9bfa9' : '#9a958a', .45);
  const s = 5.6 + S * 3.2, n = g.named('five') ? 5 : 1 + 2 * Math.round(S * 1.6 + .3), m = (n - 1) / 2, s2 = s * .55, sp = s2 + 1.5, off = j => s / 2 + .9 + s2 / 2 + j * sp;
  const tw = Math.max(s + 9, m ? 2 * (off(m - 1) + s2 / 2) + 6.4 : 0), td = s + 7.5, H = hilly ? Math.round(2 + steep * 2.5) : 0, cz = -8, z0 = cz - .8, px = tw / 2 + 4.4, pz = td / 2 + 6, R = Math.max(60, Math.min(84, px + 44));
  let zt = cz + pz, zf = cz + td / 2 + 8;
  if (hilly) { ({ zt, zf } = knoll(k, g, { cz, px, pz, H, L: 6 + H * 1.25, stone })); g.pave(0, cz, 2 * px - 1.4, 2 * pz - 1.4, st.pave, H + Y.pave); for (const sg of [-1, 1]) { parapet(P, k, sg * (px + 2.4) / 2, zt - .25, px - 2.4, .5, H, WHITE, '#8d8777'); parapet(P, k, sg * (px - .25), cz, .5, 2 * pz, H, WHITE, '#8d8777'); } parapet(P, k, 0, cz - pz + .25, 2 * px, .5, H, WHITE, '#8d8777'); }
  else g.pave(0, cz + 1.5, tw + 9, td + 12);
  g.path([[0, R - 6], [0, hilly ? zf + .4 : cz + td / 2 + 1.4]], 3, mix(set.ground, '#c9c0ae', .6));
  const ty = g.plinth(0, cz, tw, td, .9, stone, { y: H, steps: 'S', sw: Math.min(6, s + 1) }); cheeks(P.Bw, k, 0, cz + td / 2, Math.min(6, s + 1), H, .9, stone);
  chorten(P, 0, ty, z0, s); k.block(0, z0, s, s, ty, ty + 20);
  for (let j = 0; j < m; j++) for (const sg of [-1, 1]) { const x = sg * off(j); chorten(P, x, ty, z0, s2, { red: (j + (sg > 0 ? 1 : 0)) % 2 === 1 }); k.block(x, z0, s2, s2, ty, ty + 12); }
  for (const sg of S > .15 ? [-1, 1] : [-sd]) wheelRow(P, k, sg * (tw / 2 - .65), cz - td / 2 + 1.1, sg * (tw / 2 - .65), cz + td / 2 - 1.1, ty, RED);
  const tip = [0, ty + s * 1.6, z0]; [[-1, 1, 0], [1, 1, 2], [-1, -1, 3], [1, -1, 1]].forEach(([fx, fz, o]) => { const x = fx * (tw / 2 - 2), z = cz + fz * (td / 2 - .5); B.post(x, ty, z, .06, 3.2, '#8a6a4a', .04, 6); k.block(x, z, .2, .2, ty, ty + 3); flagString(Bf, tip, [x, ty + 3.2, z], 1 + s * .1, .42, o); });
  // beside the terrace: a butter-lamp house and a seat; on the way in: a mani wall in the cold desert, tall white flags in the wet hills
  lampHouse(P, k, g, -sd * (tw / 2 + 2.3), H, cz + td / 2 + 3.2, dry ? '#6b6f72' : '#a8362a'); seat(P, k, sd * (tw / 2 + 3), H, cz - 1, 1);
  if (dry) { maniWall(P, k, g, sd * 6.5, zf + 9, 8 + S * 6, mix(set.rock, '#a89c86', .4)); g.keep(sd * 6.5, zf + 9, 6 + S * 3); }
  else { const ex = hilly ? px - 1.2 : tw / 2 + 3.7, zfr = hilly ? zt - 1.1 : cz + td / 2 + 6.6, zbk = hilly ? cz - pz + 1.2 : cz - td / 2 - 3.6;   // at the corners of the court, where they frame the chortens (the lamp house has the fourth corner)
    for (const [fx, fz] of [[sd * ex, zfr], [ex, zbk], [-ex, zbk]]) flagPole(P, k, fx, H, fz, g.rg(5.2, 6.6), g.chance(.7) ? '#f4f1ea' : FLAGS[g.ri(0, 4)], fx > 0 ? PI - .3 : .3); }
  g.bench(sd * 4.6, zf + 13, -sd * PI / 2).board(-sd * 4.2, zf + 1.8, sd * .5);
  flush(k, P);
  if (dry) g.scatter(set.flora === 'none' ? ['grass'] : ['grass', 'grass', 'bush'], 24, Math.max(px, pz) + 6, R + 6, { ok: (x, z) => !(Math.abs(x) < 8 && z > 0) }).birds(4, { y: H + 20 });
  else g.keep(0, cz, Math.max(px, pz) + 1).trees(Math.round(20 + S * 10), Math.max(px, pz) + 5, R + 22, { ok: (x, z) => !(Math.abs(x) < 12 && z > zt - 2) }).scatter(['bush', 'flower', 'grass'], 24, Math.max(px, pz) + 3, R, { ok: (x, z) => !(Math.abs(x) < 5 && z > zt) }).birds(4, { y: H + 20 });
  return {
    R, ground: set.ground, label: n > 1 ? 'row of chortens' : 'chorten', noTrees: dry ? 1 : undefined, people: Math.round(4 + S * 12),
    ...g.stops([hilly ? g.at(sd * .8, zf + 2.2, 0, cz, H + s) : g.at(sd * 1.2, zf + 3, 0, z0, s * .9), g.at(sd * 1.4, cz + td / 2 + 4.4, 0, z0, ty + s * .85), g.at(-sd * (tw / 2 - 2.3), cz + td / 2 - 1.5, -sd * (tw / 2 - 2), cz - td / 2 - 30, ty + 1.2), g.at(sd * (tw / 2 + 2.6), cz + td / 2 + 2.6, 0, z0, ty + s * .6)],
      hilly ? g.at(0, Math.min(R - 8, zf + 6 + S * 2), 0, cz, H + s * .8) : g.at(0, Math.min(R - 8, zf + 8 + S * 4), 0, z0, s * .85)),
    see: g.tell([hilly ? 'The way up' : 'The way in', ['The chorten', 'A chorten is the Tibetan form of the stupa. It typically rises in stages: a stepped base, a rounded vase and a tapering spire of rings under a small parasol. It is usually whitewashed, often afresh each year.'],
      ['Prayer wheels', 'People usually walk round a chorten clockwise, keeping it on their right, and turn the prayer wheels as they pass. The wheels of this model are plain; real ones typically hold a rolled-up written prayer.'],
      [n > 1 ? 'The row of chortens' : 'Round the chorten', 'Chortens are often built in a row, and strings of prayer flags in five colours are usually tied from their spires. ' + VIEW]])
  };
}

// ---- a pagoda with a ring walkway: the white peace pagoda on its hill, or (zedi) the gilded bell of the Burmese kind on level ground ----
const ZEDI = [[1, 0], [1, .1], [.94, .1], [.94, .2], [.88, .2], [.88, .3], [.8, .3], [.78, .36], [.7, .4], [.66, .5], [.6, .75], [.5, .98], [.38, 1.14], [.3, 1.24], [.3, 1.3], [.25, 1.33], [.27, 1.4], [.2, 1.45], [.2, 1.52], [.16, 1.62], [.12, 1.85], [.08, 2.1], [.1, 2.2], [.11, 2.3], [.07, 2.45], [.03, 2.6], [.09, 2.62], [.09, 2.66], [.02, 2.7], [.02, 2.86], [.001, 2.9]];
// a small copy of the gilded bell and spire on a square white foot s wide: for the corners of a large pagoda. Returns its height.
const ZEDI_S = [[.5, 0], [.5, .06], [.44, .06], [.44, .14], [.37, .14], [.35, .2], [.3, .38], [.25, .5], [.18, .58], [.15, .65], [.1, .76], [.06, .93], [.035, 1.1], [.05, 1.15], [.015, 1.3], [.045, 1.32], [.001, 1.45]];
function zediSmall(P, x, y, z, s, base) {
  P.B.box(x, y, z, s, .22 * s, s, base).box(x, y + .22 * s, z, .86 * s, .08 * s, .86 * s, lt(base, .1));
  for (let i = 0; i + 1 < ZEDI_S.length; i++) { const [r0, h0] = ZEDI_S[i], [r1, h1] = ZEDI_S[i + 1]; if (h1 > h0) P.Bg.post(x, y + (.3 + h0 * .92) * s, z, r0 * .92 * s, (h1 - h0) * .92 * s, GOLD, r1 * .92 * s, 14); }
  return 1.63 * s;
}
function pagoda(k, p, g, zedi) {
  const set = g.set, st = g.style, S = g.size, sd = g.chance(.5) ? 1 : -1, P = kit5(), { B, Bg, Bf } = P, steep = Math.min(1, set.slope / .4), dry = set.dry || set.flora === 'none' || set.flora === 'scrub', himal = st.key === 'tibetan' || st.key === 'himalaya';
  const stone = mix(set.rock, '#b9b2a4', .5), W2 = zedi ? '#f1e6cf' : WHITE, r = zedi ? 4.2 + S * 4.2 : 5.5 + S * 4.5, R1 = r + 3.6, hb = 1.5, lake = zedi && g.opens('lake', 'pond', 'tank'), RL = R1 + 10;
  const H = zedi ? 0 : set.slope >= .1 ? Math.round(3 + steep * 3 + S * 1.5) : 2.5, cz = -8 - S * 2, px = R1 + 6, pz = R1 + 7.5, R = 66 + S * 12, by = H + hb, y0s = lake ? .32 : H;
  let zt = cz + pz, zf = cz + R1 + 7.5;
  if (!zedi) { ({ zt, zf } = knoll(k, g, { cz, px, pz, H, L: 6 + H * 1.25, stone, sw: 4.2 })); g.pave(0, cz, 2 * px - 1.4, 2 * pz - 1.4, st.pave, H + Y.pave);
    for (const s of [-1, 1]) { parapet(P, k, s * (px + 2.8) / 2, zt - .25, px - 2.8, .5, H, WHITE, stone); parapet(P, k, s * (px - .25), cz, .5, 2 * pz, H, WHITE, stone); } parapet(P, k, 0, cz - pz + .25, 2 * px, .5, H, WHITE, stone); }
  else if (lake) { g.lake(0, cz, RL, { lilies: 8, reeds: 10 }); k.box(0, -.4, cz + (R1 + RL) / 2 + 1, 4.2, .72, RL - R1 + 4, stone, 'wall', { top: 1, solid: false }); zf = cz + RL + 3; }
  else g.disc(0, cz, R1 + 7.5, st.pave);
  g.path([[0, R - 6], [0, zf + (zedi ? -.4 : .4)]], 3.2);
  // the round base with its walkway and balustrade, and the stair up to it
  k.cyl(0, H - .5, cz, R1, hb + .5, W2, 'smooth', { s: 44 }); roundFloor(k, 0, cz, R1 - .15, by); k.floor(0, cz + R1 - 1.3, 3.4, 2.6, by); roundBlock(k, 0, cz, R1 + .15, H - 1, by - .05); roundBlock(k, 0, cz, r + .25, by - .3, 99);
  railing(B, k, 0, by, cz, R1 - .4, .85, W2, [[PI / 2, 2.3 / R1]], { bay: 1.7, rails: [.45], pw: .26 });
  k.stairs(0, cz + R1 + 2.3, 3.4, y0s, by, 2.6, W2, { m: 'smooth' }); cheeks(B, k, 0, cz + R1 - .3, 3.4, y0s, by - y0s, W2, 2.6);
  if (zedi) k.lathe(0, by, cz, ZEDI, GOLD, 'gold', 40, r);   // terraces, bell, rings, bud and umbrella in one gilded piece
  else { const hdr = 1.8 + S * .8, yd = by + hdr + .3, y0 = yd + .82 * r * .98, nw = 1.5 + S * .5;
    k.cyl(0, by, cz, r, hdr, W2, 'smooth', { s: 44 }); k.cyl(0, by + hdr, cz, r + .14, .3, GOLD, 'gold', { s: 44 }); k.dome(0, yd, cz, r, W2, { h: .82, onion: 0, fin: false, s: 44 });
    for (const [ry, nx, nz] of [[0, 0, 1], [PI / 2, 1, 0], [PI, 0, -1], [-PI / 2, -1, 0]]) { k.niche(nx * (r + .08), by + .3, cz + nz * (r + .08), nw, hdr + .5, ry, '#3a2a22', GOLD, 'gold'); Bg.box(nx * (r + .3), by + hdr + 1.05, cz + nz * (r + .3), nx ? .7 : nw + .8, .16, nx ? nw + .8 : .7, GOLD); }   // four niches, left empty
    Bg.box(0, y0 - .1, cz, r * .32, r * .2, r * .32, GOLD); for (let i = 0; i < 8; i++) Bg.post(0, y0 + r * (.2 + i * .08), cz, r * (.2 - i * .02), r * .055, GOLD, r * (.16 - i * .017), 14); Bg.post(0, y0 + r * .84, cz, r * .04, r * .4, GOLD, .01, 8); }
  // around it
  if (!zedi) { for (const s of [-1, 1]) { lampAt(P, k, s * (px - 1.6), H, zt - 1.6); lampAt(P, k, s * (px - 1.6), H, cz - pz + 1.6); seat(P, k, s * (px - 1.4), H, cz + 3, 1); }
    if (himal) { const fx = sd * (px - 3.2), fz = zt - 3.4; flagPole(P, k, fx, H, fz, 9, '#f4f1ea', .4); flagString(Bf, [fx, H + 8.6, fz], [-sd * (px - .6), H + 1.2, zt - .6], 2.4); flagString(Bf, [fx, H + 8.6, fz], [sd * (px - .6), H + 1.2, cz - 2], 1.6, .42, 2); }
    g.bench(sd * 5, zf + 9, -sd * PI / 2).board(-sd * 4.6, zf + 1.8, sd * .5); }
  else {   // the Burmese kind: small gilded stupas at the corners, lamps on the balustrade at the head of the stair, a garden before it
    for (const s of [-1, 1]) for (const q of [-1, 1]) { const x = s * (R1 + 2.6) * .707, z = cz + q * (R1 + 2.6) * .707; if (!lake) { zediSmall(P, x, 0, z, 2.7 + S * 1.3, W2); k.block(x, z, 2.7 + S * 1.3, 2.7 + S * 1.3, 0, 4); } }
    for (const s of [-1, 1]) { lampAt(P, k, s * 2.62, by, cz + Math.sqrt((R1 - .4) ** 2 - 2.62 ** 2), 3.4); g.bed(s * 7.5, zf + 7, 6, 3, 10); } g.pavilion(sd * (lake ? RL + 8 : R1 + 14), cz + 8, 6, 5, 3, W2, { roof: 'hip', rc: '#b8472b' }); g.bench(-sd * 4.6, zf + 4, sd * PI / 2); if (!lake) g.board(sd * 4.8, zf + .2, -sd * .4); }
  flush(k, P);
  if (zedi) g.trees(Math.round(14 + S * 8), (lake ? RL : R1) + 12, R + 22).scatter(['bush', 'flower'], 12, (lake ? RL : R1) + 9, R).birds(5);
  else if (dry) g.scatter(set.flora === 'none' ? ['grass'] : ['grass', 'grass', 'bush'], 26, Math.max(px, pz) + 6, R + 6, { ok: (x, z) => !(Math.abs(x) < 8 && z > 0) }).birds(4, { y: H + 22 });
  else g.keep(0, cz, Math.max(px, pz) + 1).trees(Math.round(22 + S * 10), Math.max(px, pz) + 5, R + 22, { ok: (x, z) => !(Math.abs(x) < 14 && z > zt - 2) }).scatter(['bush', 'bush', 'grass'], 26, Math.max(px, pz) + 3, R, { ok: (x, z) => !(Math.abs(x) < 6 && z > zt) }).birds(4, { y: H + 22 });
  // on the walkway: stop 3 stands at its outer edge and looks along it the way people walk (clockwise, the dome on the right, the western
  // niche ahead where the dome curves out of sight), stop 4 looks out over the balustrade on the far side
  const up = by + r * (zedi ? 1.3 : .9), rw = r + 1.35, ro = r + 1.95, a3 = PI / 2 + 1.02, a3b = a3 + .8, a4 = -PI / 2 + sd * .3, level = !zedi && set.slope < .1, rb = zedi ? (lake ? RL + 3.6 : R1 + 12) : 0, ab = -PI / 2 + sd * .45;
  // the last stop: on a height it looks out over the balustrade of the walkway; on level land it stands behind the pagoda (on the far bank of its pond, among the
  // small pagodas, or at the back corner of the court) and looks back at it
  const s4 = zedi ? g.at(Math.cos(ab) * rb, cz + Math.sin(ab) * rb, 0, cz, by + r * 1.15) : level ? g.at(sd * (px - 2.4), cz - pz + 2.4, 0, cz, by + r * .62) : g.at(Math.cos(a4) * rw, cz + Math.sin(a4) * rw, Math.cos(a4) * 60, cz + Math.sin(a4) * 60, by + 3);
  return {
    R, ground: set.ground, label: zedi ? 'Burmese-style pagoda' : 'peace pagoda', noTrees: !zedi && dry ? 1 : undefined, people: Math.round(5 + S * 16),
    ...g.stops([zedi ? g.at(-sd * 1.2, zf + (lake ? 3 : 4.5), 0, cz, up) : g.at(sd * 1, zf + 5, 0, cz, up), zedi ? g.at(0, lake ? cz + R1 + 7 : zf - 1.5, 0, cz, up) : g.at(0, zt - 1.5, 0, cz, up),
      g.at(Math.cos(a3) * ro, cz + Math.sin(a3) * ro, Math.cos(a3b) * (r + 2.7), cz + Math.sin(a3b) * (r + 2.7), by + (zedi ? 1.6 + r * .2 : 2.6)), s4],
      zedi ? g.at(0, Math.min(R - 8, zf + (lake ? 8 : 9 + S * 4)), 0, cz, up) : g.at(0, Math.min(R - 8, zf + 12 + S * 4), 0, cz, up)),
    see: g.tell(zedi ? ['The way in', ['The pagoda', 'A pagoda of the Burmese kind is usually a bell-shaped stupa covered in gold leaf or gold paint. It typically rises from stepped terraces to a slender spire with a metal umbrella at its tip, often hung with small bells that ring in the wind. The form came to India from Myanmar and the Buddhist lands to its east.'],
      ['The terrace', 'Visitors usually go barefoot on the terrace of a pagoda and walk round it clockwise. The bell is usually solid, with what it honours sealed inside; a few modern ones are built hollow, as halls.'],
      ['The far side', 'A large pagoda is often ringed by smaller ones, and rest halls for pilgrims usually stand close by. ' + VIEW]]
      : ['The foot of the stairs', ['The peace pagoda', 'A peace pagoda is a modern stupa built as a prayer for world peace, most often by a Buddhist order from Japan together with people of the place. It is usually a white dome on a round base with a gilded spire of rings, set where it can be seen from far away.'],
        ['The walkway', 'A ring walkway usually runs round the dome, and people typically walk it clockwise. Four niches usually face the four directions, each with a gilded image from the life of the Buddha. The niches of this model are empty: the map does not know the real images.'],
        ['The far side', (level ? 'A peace pagoda usually looks much the same from every side: the dome is round, and a niche typically faces each of the four directions. ' : 'Peace pagodas are usually placed on a height, so the walkway is typically also a lookout. ') + VIEW]])
  };
}

function stupa(k, p, g) {
  const st = g.style, set = g.set, mount = set.biome === 'mountain' || set.biome === 'alpine';
  if (g.named('peace', 'shanti', 'nipponzan', 'japanese')) return pagoda(k, p, g, false);
  if (g.named('pagoda', 'vipassana', 'burmese') || (!g.named('stupa', 'stupas', 'chorten') && g.opens('pagoda', 'burmese'))) return pagoda(k, p, g, true);
  if (g.named('chorten', 'chortens') || ((st.key === 'tibetan' || st.key === 'himalaya') && mount)) return chortens(k, p, g);
  return indian(k, p, g);
}

// ================================================= a temple in a Tibetan-Buddhist region =================================================
// A small hall in the building manner of the region on a levelled knoll. Which signs it carries follows the row's own words:
// - the name (or, where the name is silent, the opening of the description) says Buddhist: a small gompa hall with wheel, banners, chorten, prayer wheels and flags;
// - it says Hindu: a plain hall of brick or plaster and bare timber, a bell, a pennant, and in the shrine a lingam where the name speaks of Shiva, otherwise the plain form of the shared kit;
// - it names no faith: the hall of the region and no sign of any faith. A room of great prayer wheels is shown only where the description itself says the temple has them.
const HINDU = ['hindu', 'mandir', 'mahadev', 'mahadeva', 'mahadeo', 'shiva', 'shiv', 'hanuman', 'vinayaka', 'ganesh', 'ganesha', 'ganapati', 'thakurbari', 'devi', 'durga', 'kali', 'krishna', 'vishnu', 'narayan', 'ram', 'shri', 'sri', 'mata'];
const BUDDHIST = ['buddhist', 'buddha', 'gompa', 'gonpa', 'monastery', 'lhakhang', 'chorten', 'lama'];
const HAS_WHEELS = /\b(?:housing|houses|house|holds|holding|contains|containing|has|have|with)\b(?: \w+){0,4} prayer wheels?\b/;   // "housing several giant prayer wheels", not "near the prayer wheels of ..."
function hillTemple(k, p, g) {
  const set = g.set, st = g.style, S = g.size, sd = g.chance(.5) ? 1 : -1, P = kit5(), { B, Bg, Bf } = P, steep = Math.min(1, set.slope / .4), hilly = set.slope >= .1, dry = set.dry || set.flora === 'none' || set.flora === 'scrub';
  const mount = set.biome === 'mountain' || set.biome === 'alpine', low = !mount && !dry && set.alt < 700;   // low: the valleys and foothills, where nothing is built in the manner of the high hills
  const nb = g.named(...BUDDHIST), nh = g.named(...HINDU), hin = !nb && (nh || g.opens('hindu')), bud = !hin && (nb || g.opens('buddhist', 'buddha')), shiva = hin && g.named('shiva', 'shiv', 'siva', 'mahadev', 'mahadeva', 'mahadeo', 'shankar', 'lingam', 'linga');
  const wheels = !hin && (g.named('prayer wheel', 'prayer wheels') || HAS_WHEELS.test(clean(g.row.desc)));
  // the seed is spent on form: the roof and its colour, the walls, what stands at the back of the hall, where the shelter and the bell are
  const rc = g.pick(['#a8362a', '#8f3226', '#4f7a56', '#6b6f72', '#b8922e']), tiers = low ? 1 : g.chance(bud ? .7 : .5) ? 2 : 1, back = g.chance(.5), bell = g.ri(0, 2), altar = g.ri(0, 2), wallc = g.pick(['#b98a4a', '#a8563a', '#c2a15a']);
  const C = hin ? (dry ? WHITE : g.pick([BRICK, '#b0664a', '#e6d9bd'])) : WHITE, cap = bud && dry ? RED : '#8d8777';
  const stone = mix(set.rock, dry ? '#c9bfa9' : '#9a958a', .45), w = 8.5 + S * 5 + g.rg(-.4, 1.4), d = 7 + S * 3, h = 4.6 + S * 1.6, px = w / 2 + 6.5, pz = (d + 3.4) / 2 + 6.2, H = hilly ? Math.round(2 + steep * 2.6) : 0, cz = -8, zb = cz - pz + 3.6, R = 60;
  let zt = cz + pz, zf = zt + 1;
  if (hilly) ({ zt, zf } = knoll(k, g, { cz, px, pz, H, L: 6 + H * 1.25, stone }));
  g.pave(0, cz, 2 * px - 1.4, 2 * pz - 1.4, st.pave, H + Y.pave).path([[0, R - 6], [0, zf + (hilly ? .4 : -1.6)]], 3, mix(set.ground, '#b9b0a0', .6));
  for (const s of [-1, 1]) { parapet(P, k, s * (px + 2.4) / 2, zt - .25, px - 2.4, .5, H, WHITE, cap); parapet(P, k, s * (px - .25), cz, .5, 2 * pz, H, WHITE, cap); } parapet(P, k, 0, cz - pz + .25, 2 * px, .5, H, WHITE, cap);
  const hall = prayerHall(k, g, P, { zb, y: H, w, d, h, c: C, stone, faith: bud ? 'b' : '', plain: hin, roof: dry ? 'flat' : 'pagoda', rc, rc2: hin ? rc : undefined, upper: hin ? (C === WHITE ? WHITE : dk(C, .12)) : undefined, tiers, gilt: bud && S > .5, altar, wallc, sd,
    inside: hin ? 'plain' : wheels ? 'wheels' : bud ? 'gompa' : 'plain', shrine: hin ? (x, y, z) => shiva ? lingam(k, x, y, z, .62) : deity(k, x, y, z, .6) : null });
  const cx = -sd * (px - 2.5), cz2 = zt - 2.7;   // the front corner away from the shelter
  if (hin) {   // a bell (over the way to the steps, beside the stair head, or under the porch) and a pennant on a pole
    const frame = (bx, bz, hw) => { for (const s of [-1, 1]) { B.box(bx + s * hw, H, bz, .22, 3, .22, TIMBER); k.block(bx + s * hw, bz, .3, .3, H, H + 3); } B.box(bx, H + 3, bz, 2 * hw + .6, .2, .28, TIMBER).post(bx, H + 2.76, bz, .02, .24, DARK, .02, 4); Bg.post(bx, H + 2.42, bz, .2, .34, BRASS, .09, 10); };
    if (bell === 0) frame(0, hall.foot + 1.5, 2.1); else if (bell === 1) frame(-sd * 4.4, zt - 2, 1); else { const by = hall.fy + Math.min(3.6, h - 2.2); B.post(0, by - .26, hall.zF + 2.95, .02, .26, DARK, .02, 4); Bg.post(0, by - .62, hall.zF + 2.95, .2, .36, BRASS, .09, 10); }
    const fx = cx, fz = zt - 1.8, fh = 6; B.box(fx, H, fz, .6, .3, .6, stone).post(fx, H + .3, fz, .06, fh - .3, '#d9dcdd', .04, 6); face(Bf, [fx, H + fh - .1, fz], [fx, H + fh - 1, fz], [fx + 1.5, H + fh - .55, fz], [fx + 1.5, H + fh - .55, fz], '#e8862a'); k.block(fx, fz, .6, .6, H, H + 3);
  } else if (bud) {   // prayer wheels along one side, a chorten at the corner, flags
    const wx = -sd * (px - 1.3), wl = Math.min(d + 2, 6); wheelRow(P, k, wx, zb + .5, wx, zb + .5 + wl, H, dry ? RED : rc);
    chorten(P, cx, H, cz2, 2); k.block(cx, cz2, 2, 2, H, H + 3);
    if (dry) { const fx = -sd * 4.6, fz = zt - 2.2; flagPole(P, k, fx, H, fz, 8, '#f4f1ea', .4); flagString(Bf, [fx, H + 7.6, fz], [-sd * (w / 2 - .5), hall.ty + 1.1, hall.zF - .5], 1.2); flagString(Bf, [fx, H + 7.6, fz], [sd * (px - .6), H + 1.2, zt - .8], 1.6, .42, 2); }
    else for (let i = 0; i < 2; i++) flagPole(P, k, -sd * (3.4 + i * 2.2), H, zt - 1.1, g.rg(5.2, 6.6), g.chance(.7) ? '#f4f1ea' : FLAGS[g.ri(0, 4)], sd > 0 ? PI - .2 : .2);
  } else {   // no faith is named: lamps at the head of the stair, and a tree on a stone platform to sit under (a stone seat where no tree grows)
    for (const s of [-1, 1]) lampAt(P, k, s * 3.3, H, zt - 1.3, 3.4);
    const kind = grows('tree', set) ? 'tree' : set.trees.find(n => n !== 'bush');
    if (kind) { k.cyl(cx, H, cz2, 1.7, .5, stone, 'wall', { s: 18 }); k.cyl(cx, H + .5, cz2, 1.5, .04, '#5d4a36', 'ground', { s: 18 }); k.scatter(kind, [[cx, H + .5, cz2, .85, g.rg(0, 6)]]); roundBlock(k, cx, cz2, 1.7, H, H + 2.5); } else seat(P, k, cx, H, cz2, 1);
  }
  // a rest shelter with the view: at the front corner of the court or at the back one
  const vx = sd * (px - 2.7), vz = back ? cz - pz + 2.9 : zt - 2.9; g.pavilion(vx, vz, 3.2, 3.2, 2.5, '#8a6a4a', { y: H, roof: 'hip', rc: dry ? '#6b6f72' : rc, pc: stone, sq: 1 });
  g.bench(sd * 4.6, zf + 7, -sd * PI / 2).board(-sd * 4.2, zf + 2.2, sd * .5);
  flush(k, P);
  if (dry) g.scatter(set.flora === 'none' ? ['grass'] : ['grass', 'grass', 'bush'], 22, Math.max(px, pz) + 6, R + 6, { ok: (x, z) => !(Math.abs(x) < 8 && z > 0) }).birds(4, { y: H + 18 });
  else g.keep(0, cz, Math.max(px, pz) + 1).trees(24, Math.max(px, pz) + 5, R + 22, { ok: (x, z) => !(Math.abs(x) < 12 && z > zt - 2) }).scatter(['bush', 'flower', 'grass'], 24, Math.max(px, pz) + 3, R, { ok: (x, z) => !(Math.abs(x) < 5 && z > zt) }).birds(4, { y: H + 18 });
  // stop 4 stands at the outer edge of the shelter, between two of its posts, and looks out over the parapet
  const s4 = back ? g.at(vx, vz - 1.3, vx + sd * 8, vz - 50, H - 4) : g.at(vx + sd * 1.3, vz, vx + sd * 50, vz - 30, H - 4);
  return {
    R, ground: set.ground, label: bud ? 'small Buddhist temple' : null, noTrees: dry ? 1 : undefined, people: Math.round(3 + S * 10),
    note: hin ? 'The name or description of this sight points to a Hindu temple, so the model shows a plain hall with a bell and a pennant and no Buddhist signs.' : bud ? null : 'The map does not say which faith this temple serves: the model shows the building manner of the region and no sign of any faith.' + (wheels ? ' The great prayer wheels inside are shown because its description speaks of them.' : ''),
    ...g.stops([g.at(sd * 1, zf + (hilly ? 1.8 : 3.5), 0, cz, H + 3.4), g.at(0, zt - 1.5, 0, hall.hz, H + h * .8), hall.view, s4], g.at(0, Math.min(R - 8, zf + (hilly ? 6.5 : 9)), 0, cz, H + 3.6)),
    see: g.tell([hilly ? 'The way up' : 'The way in', ['The temple', hin ? (low ? 'In the valleys and foothills of the eastern Himalaya a small Hindu temple is often a plain hall under a pitched roof, built in the manner of the houses around it.' : dry ? 'In the hills a Hindu temple is often a small hall built in the manner of the houses around it.' : tiers === 2 ? 'In the eastern Himalaya a Hindu temple is often a small hall under a tiered, pagoda-like roof, a form it shares with Nepal.' : 'In the eastern Himalaya a Hindu temple is often a small hall of brick or plaster and timber under a broad pitched roof.') + ' A bell usually hangs at the way in, and worshippers typically ring it as they enter.'
      : (dry ? 'A small temple in the high, dry Himalaya is usually a single whitewashed room with walls that lean slightly inward, a dark red band under its flat roof and a porch of painted timber.' : 'A small temple in the wet eastern Himalaya is usually a whitewashed room under a broad pitched roof, with a porch of painted timber.') + (bud ? ' It is often looked after by a monk or by a family of the village.' : ' This model carries no sign of any faith: the map does not say which one the temple serves.')],
      ['Inside', hin ? 'Shoes are usually left outside. Worshippers typically bring flowers, and a lamp is often kept burning before the shrine.' + (shiva ? ' A temple of Shiva usually enshrines a Shivling, the sacred form of Lord Shiva, as here.' : ' The form in the shrine of this model is a plain one: the map does not know the real image.')
        : wheels ? 'Some small temples house great prayer wheels, which visitors typically turn clockwise as they walk round them. The drums of this model are plain; real ones usually hold rolls of written prayers.'
          : bud ? 'Butter lamps typically burn before the altar, and the walls of such a room are often covered in paintings. The niches of this model are empty: the map does not know which images the real temple holds.'
            : 'A small temple of these hills is usually a single room where lamps are kept burning. The room of this model is left bare but for a few lamps: it holds no image and no sign of a faith, because the map names none.'],
      ['The rest shelter', 'A village temple in the hills usually has a place to sit out of the rain or the sun. ' + VIEW]])
  };
}

export const ARCH = { gompa, stupa, 'temple:tibetan': hillTemple };

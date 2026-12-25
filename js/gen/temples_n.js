// Pack of archetype builders: Hindu and Jain temples of the west (Maru-Gurjara), of Odisha (Kalinga), of Bengal, of Assam and the north-east,
// and of the Himalaya. See js/gen/README.md. Every scene is a typical temple of its region, never a likeness of the sight: no writing, no
// image of a deity, and the doors of every sanctum are shut unless the sight's own name (or the opening words of its description, when the name
// names no other deity) has a word for Shiva: then a plain linga stands in a lamp-lit recess.
import { T, PI, TAU, dk, lt, mix, grows, clean } from './common.js';

const SHIVA = ['shiva', 'shiv', 'siva', 'sivan', 'mahadev', 'mahadeva', 'mahadeo', 'shankar', 'jyotirlinga', 'jyotirling', 'lingam', 'linga', 'shivling', 'shivalaya'];
const OTHER_GODS = ['vishnu', 'krishna', 'rama', 'ram', 'hanuman', 'ganesh', 'ganesha', 'ganapati', 'durga', 'kali', 'lakshmi', 'laxmi', 'devi', 'mata', 'murugan', 'narasimha', 'jagannath', 'balaji', 'venkateswara', 'surya', 'saraswati', 'parvati', 'amman', 'bhagavathi', 'ayyappa', 'radha', 'gopal', 'govinda', 'narayan', 'narayana', 'sun'];
const HILL = ['hill', 'hills', 'hilltop', 'hillock', 'tekri', 'tekdi', 'dongar', 'parvat', 'parbat', 'pahar', 'pahad', 'tibba', 'peak', 'summit', 'atop'];
const GOLD = '#e2aa36', FLAME = '#ffcf6b', WOOD = '#6b4a2e', BRASS = '#c9a04a', DARK = '#2a1d14', MARI = ['#f39a1d', '#f6c531'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// A linga and a bull are shown only where the sight's NAME has a word for Shiva, or where the name names no other deity and the description opens
// with one: a passing mention further on in the text ("west of the Shiva temple") is not enough.
const shiva = g => g.named(...SHIVA) || (!g.named(...OTHER_GODS) && g.opens(...SHIVA));
// a taller platform for a temple whose name, or the opening of its description, puts it on a hill
const onHill = g => g.set.slope > .09 || g.named(...HILL) || g.opens(...HILL);
// Palms beside a tank or a pond: on the coast, in the wet north-east and on the low plains of Bengal and Odisha, never in the hills.
const palmy = set => set.alt < 700 && (set.flora === 'palm' || set.flora === 'lush' || (set.flora === 'broad' && set.alt < 250 && set.biome !== 'hills' && set.biome !== 'mountain'));
const bankTrees = (g, n, at) => { const kind = palmy(g.set) ? 'palm' : g.set.trees[0]; if (kind) for (let i = 0; i < (kind === 'palm' ? n : Math.ceil(n / 2)); i++) { const [x, z] = at(kind === 'palm' ? i : i * 2); g.plant(kind, x, z, kind === 'palm' ? .85 + (i % 3) * .11 : .8 + (i % 2) * .15); } };
// Does the sight's own NAME, or the opening of its description, say that it is a ruin? 1: a ruin, a mound or the site of a temple, and the scene is
// drawn as one. 2: a temple that stands beside ruins ("temple and ruins"): the temple is drawn whole and the note owns up to the rest. 0: neither;
// a word further on in the text is left to the engine, which adds its own sentence to the note. "Rebuilt from a ruined temple" is a whole building.
const RUIN_N = /\b(?:ruins?|ruined|remains|remnants|mounds?|temple site|collapsed)\b/, RUIN_O = /\b(?:ruins?|ruined|remains of|remnants of|collapsed|excavated)\b/, STANDS = /\b(?:temples?|mandir|mandirs|shrines?|deul)\b/, MENDED = /\b(?:rebuilt|restored|renovated|reconstructed|reconstruction|renovation|rebuilding)\b/;
function ruinOf(g) {
  const look = (t, re) => { const P = t.split(/[,;&(]|\band\b|\bwith\b/i).map(clean).filter(Boolean); return !P.some(q => re.test(q)) || MENDED.test(clean(t)) ? 0 : P.some(q => !re.test(q) && STANDS.test(q)) ? 2 : 1; };
  return look(g.row.name || '', RUIN_N) || look((g.row.desc || '').split(/\s+/).slice(0, 8).join(' '), RUIN_O);
}
// Is one of these words, further on in the description, said of this temple itself? "built in the at-chala style", "a stone temple": yes.
// "approached by a dochala porch", "the earlier navaratna temple has been abandoned", "near the wooden bridge": no.
const TIE = /^(?:style|styled|type|temple|temples|shrine|structure|architecture|design|form|roofed|mandir)$/, NOT_THIS = /^(?:earlier|former|formerly|older|old|original|previous|another|adjacent|adjoining|nearby|neighbouring|neighboring|other)$/, PART = /^(?:porch|verandah|veranda|entrance|gate|gateway|pavilion|mandapa|platform)$/;
function tied(g, ws) {
  const DS = clean(g.row.desc), re = new RegExp('\\b(?:' + ws.map(clean).join('|') + ')\\b', 'g'); let m;
  while ((m = re.exec(DS))) { const af = DS.slice(m.index + m[0].length).trim().split(' ').slice(0, 3), bf = DS.slice(0, m.index).trim().split(' ').slice(-3); if (!PART.test(af[0] || '') && af.some(w => TIE.test(w)) && !bf.some(w => NOT_THIS.test(w))) return true; }
  return false;
}
// the first of several lists of words that the sight's name has, else the opening of its description, else its later text where tied to the temple
const worded = (g, lists) => { for (const test of [w => g.named(...w), w => g.opens(...w), w => tied(g, w)]) for (const [f, w] of lists) if (test(w)) return f; return ''; };
const BESIDE_RUINS = 'Its name or description also speaks of ruins beside the temple. The model does not show them.';

// ---- a private mesh builder: any number of boxes, posts, quads, lofts and smooth lathes as ONE kit call ----
// (parts() of common.js has boxes, posts and quads with a given normal; curved towers and roofs need worked-out and smooth normals.)
const CC = new Map(), TC = new T.Color();
const rgb = c => { let v = CC.get(c); if (!v) { TC.set(c); CC.set(c, v = [TC.r, TC.g, TC.b]); } return v; };
function mesh() {
  const P = [], N = [], C = [], I = []; let v = 0;
  const put = (x, y, z, nx, ny, nz, c) => { P.push(x, y, z); N.push(nx, ny, nz); C.push(c[0], c[1], c[2]); return v++; };
  const M = {
    get count() { return I.length / 3; },
    // flat piece through four points given counter-clockwise as seen from outside; the normal is worked out
    quad(a, b, c, d, colour) {
      const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const k = rgb(colour), i = v; put(a[0], a[1], a[2], nx, ny, nz, k); put(b[0], b[1], b[2], nx, ny, nz, k); put(c[0], c[1], c[2], nx, ny, nz, k); put(d[0], d[1], d[2], nx, ny, nz, k); I.push(i, i + 1, i + 2, i, i + 2, i + 3); return M;
    },
    tri(a, b, c, colour) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const k = rgb(colour), i = v; put(a[0], a[1], a[2], nx, ny, nz, k); put(b[0], b[1], b[2], nx, ny, nz, k); put(c[0], c[1], c[2], nx, ny, nz, k); I.push(i, i + 1, i + 2); return M;
    },
    // box: x, z centre, y base; ry turns it about its own upright axis (its own +z then points along (sin ry, cos ry))
    box(x, y, z, w, h, d, colour, ry = 0) {
      const cs = Math.cos(ry), sn = Math.sin(ry), hw = w / 2, hd = d / 2, p = (i, j, e) => [x + i * hw * cs + e * hd * sn, y + j * h, z - i * hw * sn + e * hd * cs];
      M.quad(p(1, 0, 1), p(1, 0, -1), p(1, 1, -1), p(1, 1, 1), colour); M.quad(p(-1, 0, -1), p(-1, 0, 1), p(-1, 1, 1), p(-1, 1, -1), colour); M.quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), colour);
      M.quad(p(-1, 0, -1), p(1, 0, -1), p(1, 0, 1), p(-1, 0, 1), colour); M.quad(p(-1, 0, 1), p(1, 0, 1), p(1, 1, 1), p(-1, 1, 1), colour); M.quad(p(1, 0, -1), p(-1, 0, -1), p(-1, 1, -1), p(1, 1, -1), colour); return M;
    },
    // upright post with n flat sides: radius r at the foot, rt at the top; a0 turns it (PI / 4 with n = 4 gives a square set straight)
    post(x, y, z, r, h, colour, rt = r, n = 8, a0 = 0) {
      for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, b = a0 + (i + 1) / n * TAU, p0 = [x + Math.cos(a) * r, y, z - Math.sin(a) * r], p1 = [x + Math.cos(b) * r, y, z - Math.sin(b) * r], p2 = [x + Math.cos(b) * rt, y + h, z - Math.sin(b) * rt], p3 = [x + Math.cos(a) * rt, y + h, z - Math.sin(a) * rt];
        M.quad(p0, p1, p2, p3, colour); if (rt > .02) M.tri([x, y + h, z], p3, p2, colour); } return M;
    },
    // a surface of revolution, smoothly shaded: prof [[radius, height], ...] from the bottom up; sx, sz stretch it
    lathe(x, y, z, prof, n, colour, sx = 1, sz = 1) {
      const k = rgb(colour), m = prof.length, o = v;
      for (let j = 0; j < m; j++) { const [r, h] = prof[j], [r0, h0] = prof[Math.max(0, j - 1)], [r1, h1] = prof[Math.min(m - 1, j + 1)]; let nr = h1 - h0, nh = r0 - r1; const l = Math.hypot(nr, nh) || 1; nr /= l; nh /= l;
        for (let i = 0; i <= n; i++) { const a = i / n * TAU, c = Math.cos(a), s = -Math.sin(a); put(x + c * r * sx, y + h, z + s * r * sz, c * nr, nh, s * nr, k); } }
      for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) { const a = o + j * (n + 1) + i; I.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); } return M;
    },
    ball(x, y, z, rx, ry, rz, colour, n = 10, m = 6) { const pr = []; for (let j = 0; j <= m; j++) { const t = j / m * PI; pr.push([Math.max(.001, Math.sin(t)), -Math.cos(t) * ry]); } return M.lathe(x, y, z, pr, n, colour, rx, rz); },
    add(k, m = 'smooth') { if (!v) return k; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return k.add(g, 0, 0, 0, 1, 1, 1, '#ffffff', m); }
  };
  return M;
}
// the meshes of one scene: masonry, smooth stone, gold, unlit glow, two-sided cloth and thin roofs
const meshes = () => ({ W: mesh(), S: mesh(), G: mesh(), F: mesh(), D: mesh(), bushes: [] });
const flush = (k, Q) => { if (Q.W !== Q.S) Q.W.add(k, 'wall'); Q.S.add(k, 'smooth'); Q.G.add(k, 'gold'); Q.F.add(k, 'glow'); Q.D.add(k, 'two'); if (Q.bushes.length) k.scatter('bush', Q.bushes); };

// ---- rings and lofts ----
// The plan of a tower from one of its four faces: [[u, d], ...] with u from -1 to 1 along the face and d how far it stands from the middle.
// The ring runs east, north, west, south, as the sides of a post do.
const ringOf = face => { const r = []; for (let q = 0; q < 4; q++) for (const [u, d] of face) { let x = d, z = -u; for (let i = 0; i < q; i++) [x, z] = [z, -x]; r.push([x, z]); } return r; };
const SQUARE = ringOf([[-1, 1]]), TRIRATHA = ringOf([[-1, 1], [-.44, 1], [-.44, 1.09], [.44, 1.09], [.44, 1]]),
  PANCHA = ringOf([[-1, 1], [-.7, 1], [-.7, 1.07], [-.36, 1.07], [-.36, 1.14], [.36, 1.14], [.36, 1.07], [.7, 1.07], [.7, 1]]);
const poly = (n, a0 = 0) => Array.from({ length: n }, (_, i) => [Math.cos(a0 + i / n * TAU), -Math.sin(a0 + i / n * TAU)]);
const gear = (n, depth) => Array.from({ length: n * 2 }, (_, i) => { const a = i / (n * 2) * TAU, r = i % 2 ? 1 - depth : 1; return [Math.cos(a) * r, -Math.sin(a) * r]; });
// ring through prof [[height, scale, scaleZ = scale], ...] from the bottom up. colour: one colour, or j => the colour of the band above prof[j]. cap closes the top.
function loft(M, x, y, z, ring, prof, colour, cap) {
  const n = ring.length, f = typeof colour === 'function' ? colour : () => colour, pt = (j, i) => { const q = ring[i % n], e = prof[j]; return [x + q[0] * e[1], y + e[0], z + q[1] * (e[2] ?? e[1])]; };
  for (let j = 0; j < prof.length - 1; j++) { const c = f(j); for (let i = 0; i < n; i++) M.quad(pt(j, i), pt(j, i + 1), pt(j + 1, i + 1), pt(j + 1, i), c); }
  if (cap) { const j = prof.length - 1, c = cap === true ? f(j - 1) : cap, o = [x, y + prof[j][0], z]; for (let i = 0; i < n; i++) M.tri(o, pt(j, i), pt(j, i + 1), c); }
  return M;
}
// the curve of a tower: full width w at the foot, `top` of it at height H, in n storeys each closed by a fine groove
function curve(H, n, top, p, y0 = 0, w = 1) {
  const L = [], s = t => w * (1 - (1 - top) * Math.pow(t, p));
  for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + .8) / n, t2 = (i + 1) / n; L.push([y0 + t0 * H, s(t0)], [y0 + t1 * H, s(t1)], [y0 + t1 * H, s(t2) * .965], [y0 + t2 * H, s(t2) * .965]); }
  L.push([y0 + H, s(1)]); return L;
}
// bands of a curve(): the storey itself, its ledge, the groove, the under-side of the next storey
const banded = (c, c2 = dk(c, .22), c3 = lt(c, .1)) => j => [c, c3, c2, c][j % 4];

// ---- crowning pieces ----
// ribbed stone disc (amalaka); returns the height of its top
function amalaka(M, x, y, z, r, h, c, lobes = 14) { loft(M, x, y, z, gear(lobes, .1), [[0, r * .6], [h * .14, r * .86], [h * .34, r * .98], [h * .5, r], [h * .66, r * .98], [h * .86, r * .86], [h, r * .6]], c, true); return y + h; }
// pot finial (kalasha) s wide at its belly; returns the height of its tip
function kalasha(G, x, y, z, s, c = GOLD, lite) { if (lite) { G.lathe(x, y, z, [[.3, 0], [.2, .16], [.52, .5], [.2, .88], [.1, 1.1], [.012, 1.55]].map(([r, h]) => [r * s, h * s]), 6, c); return y + 1.55 * s; } G.lathe(x, y, z, [[.3, 0], [.34, .08], [.2, .16], [.26, .24], [.5, .42], [.54, .58], [.44, .74], [.2, .86], [.15, .93], [.24, 1], [.12, 1.1], [.07, 1.32], [.012, 1.55]].map(([r, h]) => [r * s, h * s]), 10, c); return y + 1.55 * s; }
// neck, ribbed disc, cap and pot over a tower or a stepped roof: r is the radius of the disc. Returns the height of the tip.
function crown(M, G, x, y, z, r, c, o = {}) {
  M.post(x, y, z, r * .62, r * .3, dk(c, .18), r * .62, 12); const t = amalaka(M, x, y + r * .3, z, r, r * .52, o.c2 || c, o.lobes || 14);
  M.lathe(x, t, z, [[r * .62, 0], [r * .6, r * .1], [r * .42, r * .24], [r * .16, r * .3]], 12, c); return kalasha(G, x, t + r * .28, z, r * (o.pot || .62), o.gold || GOLD);
}
// A roof of stone eaves drawing in to the top (pidha): n slabs over a w by d rectangle, each t high with a sloping top, each `inset` narrower
// all round than the one below. Returns [height, width, depth] at its top.
function pidha(M, x, y, z, w, d, n, t, inset, c, c2 = lt(c, .12)) {
  const D = dk(c, .34);
  for (let i = 0; i < n; i++) { const hw = w / 2 - i * inset, hd = d / 2 - i * inset, q = inset * .62, e = inset * .82;
    loft(M, x, y + i * t, z, SQUARE, [[0, hw, hd], [t * .24, hw, hd], [t * .66, hw - q, hd - q], [t * .66, hw - e, hd - e], [t, hw - e, hd - e]], j => [c2, i % 2 ? c2 : c, D, D][j], i === n - 1 ? c : 0); }
  return [y + n * t, w - n * inset * 2, d - n * inset * 2];
}

// ---- walls, doors and what stands in a sanctum ----
// local frame of a piece that faces along (sin ry, cos ry): u to its right, w outwards
const frame = (x, z, ry) => { const cs = Math.cos(ry), sn = Math.sin(ry); return (u, w) => [x + u * cs + w * sn, z - u * sn + w * cs]; };
// Closed double doors in a stone frame on a wall that faces along ry (0: +z). Nothing is shown of what lies behind them.
function doors(M, x, y, z, w, h, c, ry = 0, o = {}) {
  const at = frame(x, z, ry), fw = o.fw || Math.max(.14, w * .13), wood = o.wood || WOOD, B = (u, yy, ww, bw, bh, bd, col) => { const [X, Z] = at(u, ww); M.box(X, yy, Z, bw, bh, bd, col, ry); };
  for (const s of [-1, 1]) { B(s * (w / 2 + fw / 2), y, .07, fw, h + fw * .4, .2, c); B(s * (w / 4), y + .04, .03, w / 2 - .015, h - .04, .07, s > 0 ? wood : dk(wood, .08)); if (!o.plain) for (const q of [.2, .5, .8]) B(s * (w / 4), y + h * q, .075, w / 2 - .08, .05, .025, BRASS); }
  B(0, y + h, .09, w + fw * 2 + .24, fw * 1.1, .26, lt(c, .12)); B(0, y, .2, w + fw * 2 + .3, .1, .46, dk(c, .1)); if (!o.plain) B(0, y + h * .46, .08, .09, .16, .04, BRASS);
}
// five faces of a recess seen from its open +z side: x0..x1, y0..y1, from z1 (the mouth) back to z0
function recess(M, x0, x1, y0, y1, z0, z1, c, cf = c) {
  M.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], c); M.quad([x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], c); M.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], c);
  M.quad([x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0], cf); M.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], dk(c, .2));
}
// the two sides and the top of a block that is open towards +z and -z (what joins a hall to its tower)
function shell(M, x0, x1, y0, y1, z0, z1, c) {
  M.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c); M.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c); M.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], c);
}
// a linga on its round base: the plain, imageless sign of Shiva. Only where the row's own words name him.
function linga(M, x, y, z, s) {
  M.post(x, y, z, .62 * s, .1 * s, '#3f3b37', .66 * s, 16); M.post(x, y + .1 * s, z, .66 * s, .12 * s, '#4a4642', .6 * s, 16); M.box(x - .78 * s, y + .08 * s, z, .44 * s, .12 * s, .2 * s, '#4a4642');
  M.post(x, y + .22 * s, z, .21 * s, .46 * s, '#25221f', .21 * s, 12); M.lathe(x, y + .68 * s, z, [[.21 * s, 0], [.19 * s, .09 * s], [.13 * s, .17 * s], [.02 * s, .21 * s]], 12, '#25221f');
  for (let i = 0; i < 6; i++) M.box(x + Math.cos(i * 1.05 + .4) * .44 * s, y + .22 * s, z + Math.sin(i * 1.05 + .4) * .44 * s, .09 * s, .04 * s, .09 * s, i % 2 ? '#f39a1d' : '#e23d6d', i);
}
// The wall that holds the door of a sanctum: W wide, H high, t thick, its face towards +z at z. Shut, the doors hide what lies behind. Open (only for a
// row that names Shiva), a plain recess `deep` behind the face holds a linga; whoever builds the wall behind keeps that space free.
function sanctum(Q, k, x, y, z, W, H, t, dw, dh, c, open, deep = 1.5) {
  const M = Q.S, pw = (W - dw) / 2, fw = Math.max(.16, dw * .14), L = lt(c, .14);
  for (const s of [-1, 1]) { Q.W.box(x + s * (dw + pw) / 2, y, z - t / 2, pw, H, t, c); k.block(x + s * (dw + pw) / 2, z - t / 2, pw, t, y, y + H); M.box(x + s * (dw / 2 + fw / 2), y, z + .06, fw, dh + fw * .5, .12, L); M.box(x + s * (dw / 2 + fw * 1.6), y, z + .03, fw, dh + fw * 1.6, .06, dk(c, .12)); }
  Q.W.box(x, y + dh, z - t / 2, dw, H - dh, t, c); M.box(x, y + dh, z + .08, dw + fw * 2 + .3, fw * 1.1, .2, L); M.box(x, y + dh + fw * 1.1, z + .05, dw + fw * 4.4, fw * .7, .12, dk(c, .12)); M.box(x, y, z + .16, dw + fw * 2 + .4, .12, .5, dk(c, .08));
  k.block(x, z - t / 2, dw, t, y, y + H); garland(M, x - dw / 2 - fw, x + dw / 2 + fw, y + dh + fw * .9, z + .22, dh * .13, 13);
  if (!open) { for (const s of [-1, 1]) { M.box(x + s * dw / 4, y + .05, z - .12, dw / 2 - .015, dh - .05, .08, s > 0 ? WOOD : dk(WOOD, .08)); for (const q of [.16, .39, .62, .85]) M.box(x + s * dw / 4, y + dh * q, z - .07, dw / 2 - .1, .06, .025, BRASS); } M.box(x, y + dh * .48, z - .06, .1, .2, .04, BRASS); return; }
  recess(M, x - dw / 2 - .3, x + dw / 2 + .3, y, y + dh + .25, z - deep, z - .02, '#6a4a34', '#4d4038'); linga(M, x, y, z - deep * .56, Math.min(1.15, dw * .5)); flame(Q.F, x - dw * .34, y + .18, z - deep * .3, .8); flame(Q.F, x + dw * .34, y + .18, z - deep * .3, .8);
  M.post(x - dw * .34, y, z - deep * .3, .09, .18, BRASS, .05, 6); M.post(x + dw * .34, y, z - deep * .3, .09, .18, BRASS, .05, 6);
}
// a string of marigolds hung between two points
function garland(M, x0, x1, y, z, sag, n) { for (let i = 0; i <= n; i++) { const t = i / n, q = 2 * t - 1; M.box(x0 + (x1 - x0) * t, y - sag * (1 - q * q), z, .1, .1, .1, MARI[i % 2], i); } }
// a brass bell on a chain
function bell(M, x, y, z, s = 1) { M.post(x, y - .5 * s, z, .012, .5 * s, '#5a4a30', .012, 4); M.lathe(x, y - .5 * s - .3 * s, z, [[.17 * s, 0], [.15 * s, .05 * s], [.1 * s, .2 * s], [.05 * s, .28 * s], [.02 * s, .3 * s]], 8, BRASS); }
// a seated stone bull on a pedestal, facing -z (towards the sanctum). Only where the row's own words name Shiva.
function bull(M, k, x, y, z, s, c) {
  const L = lt(c, .12); M.box(x, y, z, 1.25 * s, .22 * s, 2.3 * s, L); const b = y + .22 * s;
  M.ball(x, b + .46 * s, z + .1 * s, .5 * s, .46 * s, .92 * s, c); M.ball(x, b + .92 * s, z - .42 * s, .26 * s, .22 * s, .3 * s, c); M.ball(x, b + .92 * s, z - .92 * s, .25 * s, .3 * s, .3 * s, c); M.ball(x, b + .78 * s, z - 1.2 * s, .17 * s, .17 * s, .24 * s, c);
  for (const e of [-1, 1]) { M.post(x + e * .14 * s, b + 1.14 * s, z - .88 * s, .05 * s, .26 * s, dk(c, .2), .012, 6); M.box(x + e * .3 * s, b + .98 * s, z - .84 * s, .16 * s, .08 * s, .1 * s, c); M.box(x + e * .3 * s, b, z - .82 * s, .17 * s, .15 * s, .56 * s, c); }
  k.block(x, z, 1.25 * s, 2.3 * s, y, y + 1.4 * s);
}
// a cell or hall whose walls are t thick, with a doorway dw by dh in its +z wall: the inside is drawn too, and the walls stop the visitor.
// back: false leaves the -z side open for a sanctum() wall of its own.
function cell(M, k, x, y, z, w, d, h, t, c, o = {}) {
  const dw = o.dw || 1.6, dh = o.dh || 2.4, pw = (w - dw) / 2, zf = z + d / 2 - t / 2, put = (bx, bz, bw, bd, by = y, bh = h) => { M.box(bx, by, bz, bw, bh, bd, c); k.block(bx, bz, bw, bd, by, by + bh); };
  if (o.back !== false) put(x, z - d / 2 + t / 2, w, t); for (const s of [-1, 1]) { put(x + s * (w / 2 - t / 2), z, t, d - t * 2); put(x + s * (dw + pw) / 2, zf, pw, t); }
  M.box(x, y + dh, zf, dw, h - dh, t, c); M.box(x, y + .01, z, w - t * 2, .04, d - t, o.fl || '#8d7f6c'); M.box(x, y + h - .12, z, w - .1, .12, d - .1, o.ceil || dk(c, .3));
  // beams under the ceiling, so that it is not one blank plane when seen from inside
  const iw = w - t * 2, id = d - t * 2, nx = Math.max(1, Math.round(iw / 2.3) - 1), nz = Math.max(1, Math.round(id / 2.3) - 1), bc = o.beam || mix(c, '#ffffff', .12);
  for (let i = 1; i <= nx; i++) M.box(x - iw / 2 + i * iw / (nx + 1), y + h - .3, z, .22, .18, id, bc); for (let j = 1; j <= nz; j++) M.box(x, y + h - .26, z - id / 2 + j * id / (nz + 1), iw, .14, .2, bc);
}
// a carved pillar from stacked blocks: square foot, eight-sided shaft, round neck, bracket capital
function pillar(M, k, x, y, z, r, h, c, o = {}) {
  const c2 = o.c2 || lt(c, .12); M.box(x, y, z, r * 2.7, h * .08, r * 2.7, c2); M.box(x, y + h * .08, z, r * 2.1, h * .2, r * 2.1, c); M.post(x, y + h * .28, z, r, h * .36, c, r * .92, 8, PI / 8); M.box(x, y + h * .64, z, r * 2.2, h * .05, r * 2.2, c2);
  M.post(x, y + h * .69, z, r * .9, h * .15, c, r * .9, 10); M.box(x, y + h * .84, z, r * 2.7, h * .06, r * 2.7, c2); M.box(x, y + h * .9, z, o.turn ? r * 2.2 : r * 4, h * .1, o.turn ? r * 4 : r * 2.2, c);
  if (o.solid !== false) k.block(x, z, r * 2.2, r * 2.2, y, y + h);
}
// A slab that stands on a line: us are places along it, bot(u) and top(u) its lower and upper edge there, t its thickness behind the face.
// Arches, bowed cornices and gables are all slabs. The face looks along ry from (x, z).
function slab(M, x, z, ry, us, bot, top, t, c, cb = c) {
  const at = frame(x, z, ry), P = (u, yy, w) => { const [X, Z] = at(u, w); return [X, yy, Z]; };
  for (let i = 0; i < us.length - 1; i++) { const a = us[i], b = us[i + 1], ba = bot(a), bb = bot(b), ta = top(a), tb = top(b); if (b - a < 1e-6) continue;
    M.quad(P(a, ba, 0), P(b, bb, 0), P(b, tb, 0), P(a, ta, 0), c); M.quad(P(b, bb, -t), P(a, ba, -t), P(a, ta, -t), P(b, tb, -t), cb); M.quad(P(a, ta, 0), P(b, tb, 0), P(b, tb, -t), P(a, ta, -t), c); M.quad(P(a, ba, -t), P(b, bb, -t), P(b, bb, 0), P(a, ba, 0), cb); }
  const a = us[0], b = us[us.length - 1]; M.quad(P(a, bot(a), -t), P(a, bot(a), 0), P(a, top(a), 0), P(a, top(a), -t), c); M.quad(P(b, bot(b), 0), P(b, bot(b), -t), P(b, top(b), -t), P(b, top(b), 0), c);
}
// the line of an arch over an opening hw to each side of its middle: springs at hs, rises hr; point 0 is round, 1 sharply pointed; cusps scallops it
const archLine = (hs, hr, hw, point = .4, cusps = 0, sc = .12) => u => { const t = Math.min(1, Math.abs(u) / hw), f = Math.sqrt(Math.max(0, (1 + point) ** 2 - (t + point) ** 2)) / Math.sqrt(1 + 2 * point); return hs + hr * f - (cusps ? sc * hr * Math.abs(Math.sin(cusps * PI * t)) * (1 - t * .3) : 0); };
const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

// ---- small things of a temple court ----
// a free-standing pillar on a stepped foot, with a lotus capital and a plain knob: no figure stands on it
function stambha(M, k, x, y, z, h, c, r = .26) {
  const L = lt(c, .14); M.box(x, y, z, r * 6, .28, r * 6, c); M.box(x, y + .28, z, r * 4.4, .26, r * 4.4, L); M.box(x, y + .54, z, r * 3, .3, r * 3, c); M.post(x, y + .84, z, r, h * .78, c, r * .7, 12);
  const t = y + .84 + h * .78; M.post(x, t, z, r * .7, r * .5, L, r * 1.7, 12); M.post(x, t + r * .5, z, r * 1.7, r * .4, L, r * 1.7, 12); M.box(x, t + r * .9, z, r * 2.6, r * .5, r * 2.6, c); amalaka(M, x, t + r * 1.4, z, r * 1.1, r * .8, L, 10); M.post(x, t + r * 2.2, z, r * .4, r * 1.2, L, .02, 8);
  k.block(x, z, r * 6, r * 6, y, y + 1.2); k.block(x, z, r * 2.4, r * 2.4, y, y + h); return t + r * 3.4;
}
// the small pedestal on which a tulsi bush is grown in the court of a Hindu temple or house
function tulsi(Q, k, g, x, z, c, y = 0) {
  const M = Q.S, l = lt(c, .2); M.box(x, y, z, 1.1, .22, 1.1, c); M.box(x, y + .22, z, .8, .5, .8, l); M.box(x, y + .72, z, 1, .14, 1, c); M.box(x, y + .86, z, .62, .2, .62, l); for (const s of [-1, 1]) for (const e of [-1, 1]) M.box(x + s * .4, y + .86, z + e * .4, .16, .3, .16, c);
  k.block(x, z, 1.1, 1.1, y, y + 1.3); g.keep(x, z, 1.2); if (grows('bush', g.set)) Q.bushes.push([x, y + 1.0, z, .42, 1]);
}
// a round stone seat with a tree growing out of it: the meeting place of a village temple
function treeSeat(M, k, g, x, z, r, c, kind = g.set.trees[0], s = 1.25) {
  M.post(x, 0, z, r, .5, c, r, 14); M.post(x, .5, z, r * 1.06, .1, lt(c, .14), r * 1.06, 14); k.block(x, z, r * 1.8, r * 1.8, 0, .6); g.keep(x, z, r + 2.6);
  if (kind && kind !== 'bush' && grows(kind, g.set)) k.scatter(kind, [[x, .55, z, kind === 'palm' ? 1 : s, 2]]);
}
// Beside a small temple that has no tank or pond in this model: an old tree on a broad round platform, with two small lamps at its foot.
function villageTree(Q, k, g, x, z, c, earth) {
  const kind = g.set.flora === 'dry' ? 'dry' : grows('tree', g.set) ? 'tree' : g.set.trees[0]; g.disc(x, z, 4.7, g.white(earth, .85), 'ground'); treeSeat(Q.W, k, g, x, z, 2.5, c, kind, 1.7);
  for (const a of [.9, 2.5]) standLamp(Q, x + Math.cos(a) * 2.05, .6, z + Math.sin(a) * 2.05, .45);
}
// The view of that tree. The walk-through takes away any tree that stands within 6.5 m of a viewpoint or close to the line of its view (13 m ahead),
// so the visitor stands 12 m off and looks past the tree towards the temple: the tree fills one side of the picture.
const treeStop = (g, x, z, sd) => g.at(x + sd * 5.5, z + 11, x - sd * 13, z - 4.5, 3.2);
const TREE_TEXT = 'Beside a village temple there is often an old tree on a round platform of stone or brick, where people sit in the shade and talk. Such a tree is often held sacred in its own right, and small lamps are often lit at its foot. ';
// a village well: round kerb, two posts and a beam with a pulley wheel
function well(M, k, g, x, z, c) {
  M.post(x, 0, z, 1.25, .2, dk(c, .1), 1.25, 14); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; M.box(x + Math.cos(a) * .95, .2, z + Math.sin(a) * .95, .46, .62, .2, i % 2 ? c : lt(c, .1), PI / 2 - a); }
  M.post(x, .3, z, .84, .02, '#1d2b2e', .84, 14); for (const s of [-1, 1]) M.box(x + s * 1.02, .2, z, .16, 2.1, .16, c); M.box(x, 2.3, z, 2.4, .14, .16, WOOD); M.post(x, 1.92, z, .16, .08, '#3a3d40', .16, 8); k.block(x, z, 2.3, 2.3, 0, 1.4); g.keep(x, z, 1.8);
}
// a stall of flowers and offerings under a cloth awning; side: which way its counter faces (1: +x)
function stall(Q, k, g, x, z, side, i = 0) {
  const M = Q.S, C = ['#d8442f', '#f0a21c', '#2f8f9d', '#c7276b', '#3f7f4b'], c = C[i % 5]; M.box(x, 0, z, 1.9, .9, 2.6, '#9b7450'); for (const a of [-1, 1]) for (const b of [-1, 1]) M.box(x + a * .9, 0, z + b * 1.25, .07, a * side > 0 ? 2.3 : 2.8, .07, '#6a4d34');
  const y0 = 2.3, y1 = 2.8, xa = x + side * 1.25, xb = x - side * 1.05, za = z + 1.45 * side, zb = z - 1.45 * side; Q.D.quad([xa, y0, za], [xa, y0, zb], [xb, y1, zb], [xb, y1, za], c);
  for (let j = 0; j < 6; j++) M.post(x + (j < 3 ? -.42 : .42), .9, z + ((j % 3) - 1) * .78, .3, .2, ['#f39a1d', '#f6c531', '#e23d6d', '#f3ead6'][(i + j) % 4], .08, 7);
  k.block(x, z, 2, 2.7, 0, 2.4); g.keep(x, z, 2.2);
}
// lamp flames: small glowing drops, all in one unlit mesh
const flame = (F, x, y, z, s = 1) => F.post(x, y, z, .07 * s, .2 * s, FLAME, .01, 6);
// a standing brass lamp with a flame
function standLamp(Q, x, y, z, h = 1.1) { const M = Q.S; M.post(x, y, z, .16, .06, BRASS, .1, 8); M.post(x, y + .06, z, .035, h - .16, BRASS, .035, 6); M.post(x, y + h - .1, z, .05, .08, BRASS, .16, 8); flame(Q.F, x, y + h, z, 1); }
// A low wall round a court, w by d round (x, z), with a gap gw wide in the middle of its +z side (o.off moves it) and in the sides named: { E: [z, width] }.
function compound(M, k, x, z, w, d, h, t, c, gw, o = {}) {
  const cap = lt(c, .14), X0 = x - w / 2, X1 = x + w / 2, Z0 = z - d / 2, Z1 = z + d / 2, run = (x1, z1, x2, z2) => { const ax = Math.abs(x2 - x1) > Math.abs(z2 - z1), L = ax ? Math.abs(x2 - x1) : Math.abs(z2 - z1); if (L < .3) return; const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    M.box(cx, 0, cz, ax ? L : t, h, ax ? t : L, c); M.box(cx, h, cz, ax ? L + .1 : t + .24, .14, ax ? t + .24 : L + .1, cap); k.block(cx, cz, ax ? L : t, ax ? t : L, 0, h + .2); };
  const side = (s, a, b, fixed) => { const q = o[s], ew = s === 'E' || s === 'W'; if (!q) return ew ? run(fixed, a, fixed, b) : run(a, fixed, b, fixed); const [m, g2] = q; if (ew) { run(fixed, a, fixed, m - g2 / 2); run(fixed, m + g2 / 2, fixed, b); } else { run(a, fixed, m - g2 / 2, fixed); run(m + g2 / 2, fixed, b, fixed); } };
  run(X0, Z1, x + (o.off || 0) - gw / 2, Z1); run(x + (o.off || 0) + gw / 2, Z1, X1, Z1); side('N', X0, X1, Z0); side('W', Z0, Z1, X0); side('E', Z0, Z1, X1);
  return { x0: X0, x1: X1, z0: Z0, z1: Z1 };
}
// two gate piers with stepped caps and a small pot each: the way in stays open to the sky, so the temple is seen from the road
function gatePiers(Q, k, x, z, gw, h, c, o = {}) {
  const L = lt(c, .16), w = o.w || 1.05;
  for (const e of [-1, 1]) { const px = x + e * (gw / 2 + w / 2); Q.W.box(px, 0, z, w, h, w, c); Q.S.box(px, 0, z, w + .22, .28, w + .22, L); Q.S.box(px, h * .62, z, w + .1, .12, w + .1, L); const [ty] = pidha(Q.S, px, h, z, w + .34, w + .34, 3, .2, .15, o.c2 || L); amalaka(Q.S, px, ty, z, w * .3, .2, L, 8); kalasha(Q.G, px, ty + .2, z, .34); k.block(px, z, w, w, 0, h + 1); }
}
// A tank with a raised stone rim: water w by d at ground level and n steps inside, rising to a walk tw wide and h high. The walk and the
// steps can be walked on. o.out: sides ('S', 'N', 'E', 'W') with stairs up from the ground outside, for a rim higher than a step.
function tank(Q, k, g, x, z, w, d, o = {}) {
  const M = o.M || Q.W, n = o.n || 2, h = o.h || .5, tr = o.tr || .36, tw = o.tw || 1.8, c = o.c || g.style.stone, L = lt(c, .12), rz = h / n, b = (n - 1) * tr, R = b + tw;
  g.pave(x, z, w + R * 2 + .5, d + R * 2 + .5, o.pave || g.style.pave).pond(x, z, w, d, { kerb: false, lilies: o.lilies || 0 });
  for (let i = 0; i < n; i++) { const a = i * tr, e1 = i === n - 1 ? R : (i + 1) * tr, top = (i + 1) * rz, m = (a + e1) / 2, e = e1 - a, col = i % 2 ? L : c, W2 = w + e1 * 2, D2 = d + a * 2;
    for (const s of [-1, 1]) { M.box(x, -.3, z + s * (d / 2 + m), W2, top + .3, e, col); k.floor(x, z + s * (d / 2 + m), W2, e, top); M.box(x + s * (w / 2 + m), -.3, z, e, top + .3, D2, col); k.floor(x + s * (w / 2 + m), z, e, D2, top); } }
  if (h > .6) { const m = b + tw / 2; for (const s of [-1, 1]) { k.block(x, z + s * (d / 2 + m), w + R * 2, tw, 0, h - .06); k.block(x + s * (w / 2 + m), z, tw, d + b * 2, 0, h - .06); }
    for (const s of o.out || 'S') { const sw = o.sw || 4, run = h * 1.55; if (s === 'S') g.steps(x + (o.sx || 0), z + d / 2 + R + run, sw, 0, h, 'S', c); else if (s === 'N') g.steps(x + (o.sx || 0), z - d / 2 - R - run, sw, 0, h, 'N', c); else if (s === 'E') g.steps(x + w / 2 + R + run, z + (o.sz || 0), sw, 0, h, 'E', c); else g.steps(x - w / 2 - R - run, z + (o.sz || 0), sw, 0, h, 'W', c); } }
  return { h, R, x0: x - w / 2 - R, x1: x + w / 2 + R, z0: z - d / 2 - R, z1: z + d / 2 + R };
}
// where to stand for a three-quarter view of something H high round (cx, cz): `turn` radians off the axis towards side sd, far enough that it fills about half the view
const threeQuarter = (cx, cz, H, sd, turn = .6, far = 1.7, add = 5) => { const D = H * far + add; return [cx + sd * D * Math.sin(turn), cz + D * Math.cos(turn)]; };
// Where the visitor starts, and the path that brings them in. The view is a three-quarter one, `turn` off the axis on the side sd, of something H high
// round (0, zc); the court is cx to each side and its front wall, with the gate in the middle, is at gz. The start keeps m clear of the wall. The path
// runs from behind the visitor to a junction before the gate; where the start lies beside the court it runs round the corner, or, when `back` (the z of
// the back wall) is given, straight on to a gap in the side wall. Returns [x, z, path, side]: side is the z of that gap, or null.
function approach(zc, H, sd, turn, far, add, cx, gz, m = 4.5, back) {
  const D = Math.max(H * far + add, Math.min((gz + m - zc) / Math.cos(turn), (cx + m) / Math.sin(turn))), sx = sd * D * Math.sin(turn), sz = zc + D * Math.cos(turn), jz = gz + 3.2, beside = sz < gz + 2;
  let side = beside && back !== undefined ? zc + (sz - zc) * cx / Math.abs(sx) : null; if (side !== null && (side < back + 3 || side > gz - 3)) side = null;
  const via = side !== null ? [sd * (cx + .2), side] : beside ? [sd * (cx + 3), jz] : [0, jz], dl = Math.hypot(sx - via[0], sz - via[1]) || 1, pts = [[sx + (sx - via[0]) / dl * 8, sz + (sz - via[1]) / dl * 8], via];
  if (side === null) { if (via[0]) pts.push([0, jz]); pts.push([0, gz + .4]); }
  return [sx, sz, pts, side];
}

// =====================================================================================================================================
// A ruined temple, for sights whose own name or opening words say that they are ruins, a mound or the site of a temple (ruinOf): the
// platform, the stump of the sanctum, a door frame or an arch left standing, pillar stumps, fallen blocks and a grassed-over mound.
// Nothing is whole and nothing is new: no bench, lamp, stall or flag, no image, and the notice board is blank. kind: the key's region.
// =====================================================================================================================================
function ruined(k, p, g, kind) {
  const st = g.style, set = g.set, s = g.size, sd = g.chance(.5) ? 1 : -1, look = g.ri(0, 2), Q = meshes(), Ms = Q.S, Mw = Q.W, E = mesh(), grass = [];
  const brick = kind === 'bengal' || kind === 'assam', moundy = g.named('mound', 'mounds', 'temple site') || g.opens('mound', 'temple site', 'excavated');
  const C = brick ? mix(st.stone, ['#9a5038', '#a85a3c', '#8c4a36'][look], .7) : kind === 'jain' ? ['#d6d1c3', '#cbc5b6', '#d9d0bc'][look] : kind === 'himalaya' ? [mix(st.stone, '#8d8a84', .5), '#a09886', '#85827c'][look]
    : kind === 'maru' ? [mix(st.stone, '#e0c896', .5), st.stone, mix(st.stone, '#c99a66', .5)][look] : [mix(st.stone, '#a8755a', .5), mix(st.stone, '#c7a37c', .45), mix('#8a5038', st.trim, .3)][look];
  const L = lt(C, .12), D = dk(C, .22), WX = mix(C, '#6f7455', .3), earth = g.white(mix(set.ground, '#9a8660', .5), .85), turf = g.white(mix(set.grass, set.ground, .45), .9);
  const W = (4.6 + 2.6 * s) * g.rg(.9, 1.12), a = W / 2, far = brick ? 1 : kind === 'kalinga' || kind === 'himalaya' ? 1.14 : 1.2, py = .6 + .3 * s + g.rg(0, .25), run = py * 1.55, Hd = brick ? 3.6 + s : 4.4 + 2 * s, pw = W * far + 3.4 + s, cz = -5 - 2 * s, zf = cz + a * far, z0 = zf + Hd + .7, zB = cz - a * far - 1.3, R = Math.round(58 + 10 * s);
  const hs = (moundy ? 1 + .5 * s : 2.8 + 1.6 * s) + g.rg(0, 1), dw = 1.15 + .3 * s, dh = 2.05 + .3 * s, pzc = (z0 + zB) / 2, pdz = z0 - zB;
  // the platform: its mouldings, a broken corner, and steps that are still whole
  Mw.box(0, 0, pzc, pw, py, pdz, D); Ms.box(0, 0, pzc, pw + .34, .2, pdz + .34, C); Ms.box(-sd * .5, py - .16, pzc + .4, pw - .74, .14, pdz - .54, L); k.block(0, pzc, pw, pdz, 0, py); k.floor(0, pzc, pw, pdz, py); Ms.box(0, py + .012, (zf + z0) / 2, pw - .5, .03, z0 - zf - .3, dk(C, .1));
  for (let i = 0; i < 5; i++) Ms.box(sd * (pw / 2 + .25 + g.rg(0, .9)), -.08, z0 - .4 - i * .75 + g.rg(-.2, .2), g.rg(.5, 1), g.rg(.25, py * .8), g.rg(.5, .9), i % 2 ? C : WX, g.rg(0, 3));
  g.steps(0, z0 + run, 3 + s, 0, py, 'S', L);
  // a wall of brick broken down in steps: hts are its heights along its length
  const stepped = (len, hts) => { const us = []; for (let i = 0; i < hts.length; i++) us.push(-len / 2 + len * i / hts.length + 1e-4, -len / 2 + len * (i + 1) / hts.length - 1e-4); return [us, u => hts[clamp(Math.floor((u + len / 2) / len * hts.length), 0, hts.length - 1)]]; };
  const sx2 = -sd * (pw / 2 + 3.3), sz2 = zf + 1.6;   // a second, smaller shrine beside the first: only its foot is left
  if (brick) {
    // of a brick temple: the square cell with walls broken down in steps, and one arch of the front still standing
    const t = .7, n = 6, hi = 3.3 + s + g.rg(0, .7), lo = moundy ? .5 : 1, hF = [lo, 1.8, hi, hi + .15, 2.4, lo * .8].map(v => py + (moundy ? Math.min(v, hs + 1.7) : v));
    const ow = Math.min(1.5, W * .3), arch = archLine(py + 1.35, ow * .5, ow / 2, .45, kind === 'bengal' ? 3 : 0, .11), [uF, tF] = stepped(W, hF), usF = [...uF, ...span(-ow / 2, ow / 2, 12), -ow / 2 - 1e-4, ow / 2 + 1e-4].sort((x, y) => x - y);
    slab(Mw, 0, zf, 0, usF, u => Math.abs(u) <= ow / 2 ? arch(u) : py, tF, t, C, dk(C, .2));
    const hBk = Array.from({ length: n }, (_, i) => py + Math.max(lo, (hi - .4) * (1 - i / n * .75) * g.rg(.8, 1.1))), [uB, tB] = stepped(W, sd > 0 ? hBk : hBk.slice().reverse()); slab(Mw, 0, cz - a, PI, uB, () => py, tB, t, C, dk(C, .2));
    for (const f of [-1, 1]) { const hS = Array.from({ length: n }, (_, i) => py + Math.max(lo * .6, (f === sd ? hi - .6 : 1.9) * (.45 + .55 * (f > 0 ? i : n - 1 - i) / (n - 1)) * g.rg(.8, 1.1))), [uS, tS] = stepped(W - .02, hS); slab(Mw, f * a, cz, f * PI / 2, uS, () => py, tS, t, C, dk(C, .2)); k.block(f * (a - t / 2), cz, t, W, py, py + 8); }
    k.block(0, zf - t / 2, W, t, py, py + 8); k.block(0, cz - a + t / 2, W, t, py, py + 8); Ms.box(0, py + .02, cz, W - t * 2, .1, W - t * 2, dk(earth, .08)); for (let i = 0; i < 7; i++) Ms.box(g.rg(-1, 1) * (a - 1.1), py + .08, cz + g.rg(-1, 1) * (a - 1.1), g.rg(.3, .7), g.rg(.15, .4), g.rg(.3, .6), i % 2 ? C : D, g.rg(0, 3));
    if (kind === 'bengal' && !moundy) for (const e of [-1, 1]) plaques(Ms, 0, zf, 0, e > 0 ? ow / 2 + .25 : -a + .3, e > 0 ? a - .3 : -ow / 2 - .25, () => py + .55, .34, dk(C, .14));
    for (const e of [-1, 1]) { Ms.box(e * (ow / 2 + .3), py, zf + .04, .5, .26, .1, L); Ms.box(e * (ow / 2 + .3), py + 1.2, zf + .04, .5, .14, .1, L); }
    Mw.box(sx2, 0, sz2, 3, .3, 3, D); for (const [bx, bz, bw, bd] of [[0, -1.1, 2.6, .5], [-1.05, .1, .5, 2], [1.05, .1, .5, 2]]) Mw.box(sx2 + bx, .3, sz2 + bz, bw, g.rg(.5, 1.4), bd, C); k.block(sx2, sz2, 3, 3, 0, 1.2);
  } else {
    // of a stone temple: the foot of the tower with its base mouldings, broken off unevenly; the frame of the door; the stumps of the pillars of the hall
    const pb = .8, prof = [[0, 1.1], [pb * .3, 1.1], [pb * .3, 1.07], [pb * .55, 1.07], [pb * .55, 1.03], [pb * .8, 1.045], [pb * .8, 1], [hs, 1]], RING = kind === 'kalinga' || kind === 'himalaya' ? PANCHA : MARU;
    loft(Mw, 0, py, cz, RING, prof.map(([h, q]) => [h, q * a]), j => [L, D, C, D, L, D, C][j], dk(C, .5));
    for (let i = 0; i < 9; i++) { const u = i % 3 - 1, v = ((i / 3) | 0) - 1; if (!u && !v) continue; Mw.box(u * a * .65, py + hs, cz + v * a * .65, a * .68, Math.max(.15, (.95 - v * .7 + u * sd * .55) * g.rg(.55, 1.15) * (moundy ? .45 : 1)), a * .68, i % 2 ? C : WX); }
    k.block(0, cz, W * far, W * far, py, py + 10);
    Ms.box(0, py, zf + .03, dw, Math.min(dh, hs - .1), .06, DARK); for (const e of [-1, 1]) Ms.box(e * (dw / 2 + .17), py, zf + .2, .34, dh + .1, .36, L); Ms.box(0, py + dh + .1, zf + .2, dw + 1.1, .34, .42, L); Ms.box(0, py, zf + .32, dw + .9, .12, .5, D); k.block(0, zf + .2, dw + .7, .4, py, py + 3);
    const hm = 2.5 + .5 * s, full = g.ri(0, 2), ex = Math.max(dw / 2 + .9, a * .8);
    for (let j = 0; j < 3; j++) for (const e of [-1, 1]) { const px = e * ex, pz = zf + 1.3 + j * (Hd - 1.6) / 2;
      if (j === full) pillar(Ms, k, px, py, pz, .2 + .04 * s, hm, C, { c2: L, turn: 0 }); else { const h = g.rg(.25, 1.5); Ms.box(px, py, pz, .62, .2, .62, L); Ms.box(px, py + .2, pz, .46, Math.min(h, .5), .46, C); if (h > .5) Ms.post(px, py + .7, pz, .2, h - .5, C, .19, 8, PI / 8); k.block(px, pz, .6, .6, py, py + .7 + h); } }
    Ms.box(0, py + hm, zf + 1.3 + full * (Hd - 1.6) / 2, ex * 2 + .9, .3, .5, L);
    const h2 = g.rg(1, 1.9); Mw.box(sx2, 0, sz2, 2.9, .34, 2.9, D); loft(Mw, sx2, .34, sz2, TRIRATHA, [[0, 1.12], [.2, 1.12], [.2, 1.05], [.4, 1.05], [.4, 1], [h2, 1]], j => [L, D, C, D, C][j], dk(C, .5)); for (const [bx, bz] of [[-.5, -.5], [.5, -.5], [-.5 * sd, .5]]) Mw.box(sx2 + bx, .34 + h2, sz2 + bz, .9, g.rg(.2, .9), .9, bx > 0 ? WX : C); k.block(sx2, sz2, 2.9, 2.9, 0, 3);
  }
  // fallen pieces: blocks lying at all angles, a pillar on its side, and (of a stone temple) the ribbed disc that crowned the tower
  const fx = sd * (pw / 2 + 2.6), fz = zf - .5;
  for (let i = 0, n = 13 + Math.round(s * 8); i < n; i++) { const q = g.rg(0, TAU), d = g.rg(.6, 4.2), x = fx + Math.cos(q) * d * .8, z = fz + Math.sin(q) * d * 1.5, w = g.rg(.4, 1.15), h = g.rg(.22, .62), dd = g.rg(.35, .8); if (Math.abs(x) < pw / 2 + .5 + w * .6) continue; Ms.box(x, -.06, z, w, h, dd, [C, WX, D, L][i % 4], g.rg(0, 3)); if (h > .45) k.block(x, z, .7, .7, 0, h); }
  if (!brick) { amalaka(Ms, fx + sd * .6, -.1, fz + 2.2, .8 + .25 * s, .5 + .1 * s, WX, 12); k.block(fx + sd * .6, fz + 2.2, 1.4, 1.4, 0, .5); Ms.box(fx - sd * .2, 0, fz - 2.3, 2.3, .36, .36, C, .5 * sd); Ms.box(fx - sd * .2 + Math.cos(.5 * sd) * 1.3, 0, fz - 2.3 - Math.sin(.5 * sd) * 1.3, .56, .5, .56, L, .5 * sd); k.block(fx - sd * .2, fz - 2.3, 2, 1.2, 0, .4); }
  g.keep(fx, fz, 5.5);
  // pieces that were picked up are often set out in a row on a low platform
  const rx = sd * (pw / 2 + 7.6), rz = zf - 2; Mw.box(rx, 0, rz, 1.4, .3, 6.6, D); k.block(rx, rz, 1.4, 6.6, 0, .9); g.keep(rx, rz, 3.6);
  for (let i = 0; i < 6; i++) { const z = rz - 2.7 + i * 1.08; if (!brick && i === 2) amalaka(Ms, rx, .3, z, .42, .3, C, 10); else Ms.box(rx + g.rg(-.1, .1), .3, z, g.rg(.5, .9), g.rg(.25, .7), g.rg(.4, .7), [C, L, WX][i % 3], g.rg(-.2, .2)); }
  // the mound: what is left where the rest has fallen in. Round a 'mound' or 'temple site' it lies over the back of the building itself.
  const mr = moundy ? a * far + 5 + s : 5.2 + 2 * s, mh = moundy ? py + hs + .7 : 1.5 + .5 * s, mx = moundy ? sd * 1.2 : -sd * (pw / 2 + mr * .8 + .5), mz = moundy ? cz - a - 1.6 : zB - 1 + g.rg(-1, 1), msx = 1.15, msz = .9;
  const mAt = (x, z) => mh * (1 - ((x - mx) / msx) ** 2 / (mr * mr) - ((z - mz) / msz) ** 2 / (mr * mr));
  E.lathe(mx, -.02, mz, Array.from({ length: 8 }, (_, i) => { const d = mr * (1 - i / 7); return [Math.max(.01, d), mh * (1 - (d / mr) ** 2)]; }), 18, turf, msx, msz); k.block(mx, mz, mr * msx * 1.45, mr * msz * 1.45, 0, mh);
  for (let i = 0; i < 16; i++) { const q = g.rg(0, TAU), d = mr * Math.sqrt(g.r()) * .9, x = mx + Math.cos(q) * d * msx, z = mz + Math.sin(q) * d * msz, y = mAt(x, z); if (Math.abs(x) < pw / 2 + .4 && z > zB - .4 && z < z0) continue;
    if (i % 4 === 0) Ms.box(x, y - .12, z, g.rg(.4, .9), g.rg(.25, .45), g.rg(.3, .6), i % 8 ? C : WX, g.rg(0, 3)); else if (i % 4 === 1 && grows('bush', set)) Q.bushes.push([x, y - .05, z, g.rg(.6, 1), g.rg(0, 6)]); else grass.push([x, y - .02, z, g.rg(.9, 1.6), g.rg(0, 6)]); }
  for (let i = 0; i < 7; i++) grass.push([g.rg(-1, 1) * (pw / 2 - .5), py, zf + g.rg(.3, Hd), g.rg(.7, 1.2), g.rg(0, 6)]);
  flush(k, Q); E.add(k, 'ground'); k.scatter('grass', grass);
  // a low railing round the protected ground, with a gap where the path comes in; a blank board beside it
  const xa = -sd * (pw / 2 + 16.5 + 2.5 * s), xb = sd * (pw / 2 + 11.5 + s), zFen = z0 + run + 5.6 + 2 * s, zFb = zB - 11.5 - 2 * s, gx = -sd * (5.6 + s), RAIL = '#4f5b50';
  g.fence(xa, zFb, xb, zFb, 1, RAIL).fence(xa, zFb, xa, zFen, 1, RAIL).fence(xb, zFb, xb, zFen, 1, RAIL).fence(xa, zFen, gx - sd * 1.7, zFen, 1, RAIL).fence(gx + sd * 1.7, zFen, xb, zFen, 1, RAIL);
  const sx = gx * .8, sz = zFen - 2.4, jz = z0 + run + 2.6; g.path([[gx - sd * 2.5, zFen + 10], [gx, zFen + .4], [sx, sz], [gx * .3, jz + .7], [0, jz], [0, z0 + run + .3]], 2.2).board(gx - sd * 3.1, zFen - 1.3, sd * .5);
  g.keep(sx * .45 + sd * .5, (sz + cz) / 2, 3.6).plant(set.trees[0] || 'bush', sd * (pw / 2 + 1.6), zB - 1.4, 1.15).plant(set.trees[1] || 'bush', xa + sd * 3, zFen - 4, .95).plant(set.trees[0] || 'bush', xb - sd * 2.5, zFb + 4, 1.1);
  g.trees(5, 9, 15, { z: zB - 6 }).trees(26 + Math.round(s * 8), pw / 2 + 14, R - 2).scatter('bush', 20, 5, 26).scatter(['grass', 'grass', 'flower'], 40, 2.5, 22).rocks(set.biome === 'plain' || set.biome === 'coast' || set.biome === 'wet' ? 0 : 6, 16, R - 6).birds(4, { z: cz, y: 14 });
  const far4 = moundy ? g.at(-sd * (a * far + 8.5), cz - a + 1, mx, mz, 1.3) : g.at(mx - sd * (mr * msx + 2.6), mz - 2.6, sd * 1, cz, 1.4);
  return {
    R, ground: set.ground, label: kind === 'jain' ? 'ruined Jain temple' : 'ruined temple', ruin: 1, people: Math.round(3 + 7 * s),
    ...g.stops([g.at(sd * .4, z0 + run + 3.4, 0, cz, 2.2), [0, z0 - (brick ? .9 : 1.5), 0, py + 1.5, cz], g.at(fx + sd * 3.6, fz + 5.2, fx - sd * 1.2, fz - .5, .3), far4], g.at(sx, sz, sd * 1.2, cz + 2, 2.3)),
    see: g.tell(['The approach',
      ['The platform', brick ? 'What is left of an old brick temple is often its platform and the lower part of its walls: the roof usually falls first. The plan can often still be read on the ground: a small square room for the sanctum, with a porch before it. An arch or a corner of a wall often stands longest. No image is shown in this model.'
        : 'What is left of an old stone temple is often its platform and the lowest courses of its walls: the roof and the tower usually fall first. The plan can often still be read on the ground: a small square room for the sanctum, with a hall or a porch on pillars before it. The stone frame of a door often outlasts the walls around it. No image is shown in this model.'],
      ['The fallen pieces', brick ? 'A brick temple leaves fewer large pieces than a stone one: mostly loose brick, which was often reused in other buildings. Carved bricks and small terracotta panels are usually found among it, and pieces that are recovered are often set out in a row. The pieces in this model are plain: the map does not know what the real ones show.'
        : 'Carved blocks often lie where they fell, and the ribbed stone disc that crowned the tower is often found on the ground beside it. Over the centuries many stones were usually reused in other buildings, and pieces that are recovered are often set out in a row. The blocks in this model are plain: the map does not know what is carved on the real ones.'],
      ['The mound', 'Where little of a temple still stands, what remains is often a low mound of earth, brick and stone, grown over with grass. Such a mound often still holds the lower part of the building, which is usually seen again only when it is dug out with care. The mound is drawn here in a plain round form; a real one has a shape of its own.']])
  };
}

// =====================================================================================================================================
// Odisha (Kalinga): the tall tower with a curved outline (rekha deul) over the sanctum, a hall with a roof of stone eaves (pidha deul)
// in front of it, a low laterite wall, a pillar in the court and a tank beside it.
// =====================================================================================================================================
// the tower: wall (bada) hb high with base mouldings, a waist band and a cornice, then the curved gandi hg high, a neck, the ribbed disc and the pot
function rekhaDeul(Q, x, y, z, a, hb, hg, c, o = {}) {
  const Ms = Q.S, L = lt(c, .13), D = dk(c, .2), n = o.n || 6, top = o.top || .6, pb = Math.min(.9, hb * .22), ring = o.ring || PANCHA, sc = t => 1 - (1 - top) * Math.pow(t, 2.3);
  const base = [[0, 1.1], [pb * .3, 1.1], [pb * .3, 1.07], [pb * .55, 1.07], [pb * .55, 1.03], [pb * .8, 1.045], [pb * .8, 1.0], [pb, 1.0]], bc = [L, D, c, D, L, D, c];
  const wall = [[hb * .5, 1.0], [hb * .5, 1.035], [hb * .5 + .22, 1.035], [hb * .5 + .22, 1.0], [hb - .52, 1.0], [hb - .52, 1.06], [hb - .3, 1.06], [hb - .3, .955], [hb, .955], [hb, 1.0]], wc = [c, L, L, D, c, L, L, D, D, D];
  const gd = curve(hg, n, top, 2.3, hb), gc = banded(c, D, L), prof = [...base, ...wall, ...gd.slice(1)], nb = base.length - 1, nw = wall.length;
  loft(Q.W, x, y, z, ring, prof.map(([h, s]) => [h, s * a]), j => j < nb ? bc[j] : j < nb + nw ? wc[j - nb] : gc(j - nb - nw), L);
  // a small ribbed disc at each corner of every storey
  if (o.amla) for (let i = 0; i < n; i++) { const r = a * sc((i + .8) / n) * .95, yy = y + hb + (i + .8) / n * hg; for (const e of [-1, 1]) for (const f of [-1, 1]) Ms.post(x + e * r, yy, z + f * r, a * .08, hg / n * .2, c, a * .08, 8); }
  // an empty niche on each free face of the wall, and a framed plaque over it at the foot of the curve
  const far = ring === PANCHA ? 1.14 : ring === TRIRATHA ? 1.09 : 1;
  for (const [ry, on] of [[PI / 2, 1], [-PI / 2, 1], [PI, 1], [0, o.front]]) if (on && ry !== o.door) { const at = frame(x, z, ry), nw2 = a * .36, nh = hb * .3, ny = y + pb + hb * .08, B = (u, yy, w2, bw, bh, bd, col) => { const [bx, bz] = at(u, a * far + w2); Ms.box(bx, yy, bz, bw, bh, bd, col, ry); };
    B(0, ny, .03, nw2, nh, .06, DARK); for (const s of [-1, 1]) B(s * (nw2 / 2 + .09), ny - .05, .06, .18, nh + .1, .12, L); B(0, ny + nh, .07, nw2 + .5, .16, .16, L); B(0, ny + nh + .16, .06, nw2 + .2, .14, .12, c); B(0, ny - .16, .08, nw2 + .5, .14, .2, L);
    if (!o.plain) { B(0, y + hb + hg * .05, .04, a * .44, a * .44, .1, L); B(0, y + hb + hg * .05 + a * .1, .08, a * .24, a * .24, .06, D); } }
  return o.bare ? y + hb + hg : crown(Ms, Q.G, x, y + hb + hg, z, a * top * 1.1, c, { c2: L, pot: .6 });
}
function kalinga(k, p, g) {
  const rn = ruinOf(g); if (rn === 1) return ruined(k, p, g, 'kalinga');
  const st = g.style, set = g.set, s = g.size, sd = g.chance(.5) ? 1 : -1, look = g.ri(0, 3), fc = g.ri(0, 2), Sv = shiva(g), hilly = onHill(g), Q = meshes(), Ms = Q.S, Mw = Q.W;
  // No two village temples are alike: the proportions vary a little at every size, and the least-known sights (most of the list) differ in what stands
  // round them: with or without a wall, a pillar, a tank; none, one or two small shrines.
  const few = s < .3, vW = g.rg(.9, 1.13), vH = g.rg(.88, 1.14), vP = g.rg(.8, 1.5), nMini = s > .7 ? 4 : s > .45 ? 2 : few ? g.ri(0, 2) : 1, walled = !few || g.chance(.7), tanked = !few || g.chance(.67), pillared = !few || g.chance(.7);
  // the stone: bare sandstone in two shades, or lime-washed; the wall of the court is dark laterite
  const C = look === 0 ? mix(st.plaster, '#f1e6d2', .5) : look === 1 ? mix(st.stone, '#a8755a', .5) : mix(st.stone, '#c7a37c', .45), L = lt(C, .14), D = dk(C, .2), LAT = mix('#8a5038', st.trim, .3), PV = st.pave, earth = mix(set.ground, '#b08e62', .55);
  // sizes: the tower is W wide; the hall in front of it a little wider and about half as high; the best-known temples have a pillared hall before that
  const W = (4 + 5.4 * s) * vW, a = W / 2, py = hilly ? 1.6 + Math.min(2.2, set.slope * 7) : (.5 + .5 * s) * vP, t = .6 + .2 * s, Wj = W * 1.3 + .6, hj = Wj * .46 + .9, deep = 1.5, dw = 1.62 + .6 * s, dh = 2.3 + .5 * s, nat = s > .66, Wn = nat ? Wj * .84 : 0, hn = 3.3 + s;
  const z0 = 2 + 12 * s, zf = z0 - (nat ? Wn + 2.6 : 1.7 + s), hz = zf - Wj / 2, zb = zf - Wj, zi = zb + t, cz = zi - deep - a * 1.254 - .05, hb = W * .92, hg = W * 1.6 * vH, pw = Wj + 2.6 + s * 2, zpb = cz - a * 1.254 - 1.2 - s;
  const run = py * 1.55, gz = z0 + run + 7 + 5 * s, Cw = pw + 10 + 8 * s, cx = Cw / 2, Cz0 = zpb - 4 - 3 * s, wh = 1.1 + s * .3, gw = 2.8 + s * 1.2, zc = (gz + z0 + run) / 2, R = Math.round(56 + 28 * s);
  // the court, its low wall and the gate piers
  g.pave(0, (Cz0 + gz) / 2, Cw - .6, gz - Cz0 - .6, PV).patch(0, gz + 5.5, 15 + 9 * s, 10 + 4 * s, earth, 'ground');
  if (walled) { compound(Mw, k, 0, (Cz0 + gz) / 2, Cw, gz - Cz0, wh, .7, LAT, gw + 2.1); gatePiers(Q, k, 0, gz, gw, 2.3 + s * 1.2, LAT, { c2: L }); }
  else for (const e of [-1, 1]) for (const [bx, bz] of [[cx - .3, gz - .3], [cx - .3, Cz0 + .3], [gw / 2 + 1.2, gz - .3]]) { Mw.box(e * bx, 0, bz, .46, .7, .46, LAT); Ms.box(e * bx, .7, bz, .56, .1, .56, L); k.block(e * bx, bz, .46, .46, 0, .8); }   // an open court: only boundary stones
  // the plinth both buildings stand on
  Mw.box(0, 0, (z0 + zpb) / 2, pw, py, z0 - zpb, D); Ms.box(0, py - .16, (z0 + zpb) / 2, pw + .3, .14, z0 - zpb + .3, L); Ms.box(0, 0, (z0 + zpb) / 2, pw + .36, .22, z0 - zpb + .36, C); k.block(0, (z0 + zpb) / 2, pw, z0 - zpb, 0, py); k.floor(0, (z0 + zpb) / 2, pw, z0 - zpb, py);
  g.steps(0, z0 + run, Math.min(pw - 1, dw + 2.6 + s * 2), 0, py, 'S', L);
  // the best-known temples: an open pillared hall in front, under a low roof of eaves
  if (nat) { const zn = z0 - 1.3 - Wn / 2, e = Wn / 2 - .5; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (i % 3 === 0 || j % 3 === 0) pillar(Ms, k, -e + i * e * 2 / 3, py, zn - e + j * e * 2 / 3, .26, hn, C, { c2: L });
    Ms.box(0, py + hn, zn, Wn + .5, .4, Wn + .5, L); const [ny, nw] = pidha(Ms, 0, py + hn + .4, zn, Wn + 1, Wn + 1, 4, .36, Wn * .085, C, L); Ms.box(0, ny, zn, nw * .5, .3, nw * .5, D); crown(Ms, Q.G, 0, ny + .3, zn, nw * .16, C, { c2: L }); Ms.box(0, py + .02, zn, Wn, .05, Wn, dk(PV, .1)); }
  // the hall (jagamohana): thick walls, a door to the front, the door of the sanctum in its back wall
  cell(Mw, k, 0, py, hz, Wj, Wj, hj, t, C, { dw, dh, back: false, fl: dk(PV, .12) }); sanctum(Q, k, 0, py, zi, Wj - t * 2, hj, t, dw * .82, dh * .9, C, Sv, deep);
  shell(Mw, -dw / 2 - 1.2, dw / 2 + 1.2, py, py + hj * .92, cz, zb, C); k.block(0, (cz + zb) / 2, dw + 2.4, zb - cz, py, py + hj);
  loft(Ms, 0, py, hz, SQUARE, [[0, Wj / 2 + .22], [.3, Wj / 2 + .22], [.3, Wj / 2 + .12], [.55, Wj / 2 + .12], [.55, Wj / 2 + .02]], j => [L, D, C, D][j]);
  // two bands round the hall, kept inside the thickness of its walls so that nothing crosses the room or its doorways
  for (const [y, h, o, gf, gb] of [[py + hj * .5, .2, .08, dw / 2 + .7, dw / 2 + 1.2], [py + hj - .3, .3, .17, 0, 0]]) { const r = Wj / 2 + o;
    for (const e of [-1, 1]) { Ms.box(e * (r - .15), y, hz, .3, h, r * 2, L); for (const [f, g0] of [[1, gf], [-1, gb]]) if (g0) Ms.box(e * (g0 + r) / 2, y, hz + f * (r - .15), r - g0, h, .3, L); else if (e > 0) Ms.box(0, y, hz + f * (r - .15), r * 2, h, .3, L); } }
  // the frame of its door and its windows with stone balusters
  for (const e of [-1, 1]) { Ms.box(e * (dw / 2 + .2), py, zf + .08, .4, dh + .2, .2, L); Ms.box(e * (dw / 2 + .55), py, zf + .04, .3, dh + .5, .1, D); const wx = e * (Wj / 2 + .04), ww = Wj * .3, wy = py + hj * .5 + .35, wh2 = hj * .3;
    Ms.box(wx, wy, hz, .1, wh2, ww, DARK); for (let i = 0; i < 5; i++) Ms.post(wx + e * .07, wy, hz + (i - 2) * ww / 5.4, .09, wh2, L, .09, 6); Ms.box(wx + e * .05, wy - .14, hz, .2, .14, ww + .4, L); Ms.box(wx + e * .05, wy + wh2, hz, .2, .14, ww + .4, L); }
  Ms.box(0, py + dh + .2, zf + .1, dw + 1.2, .3, .26, L); Ms.box(0, py + dh + .5, zf + .07, dw + 1.7, .2, .16, D); garland(Ms, -dw / 2 - .2, dw / 2 + .2, py + dh + .12, zf + .26, dh * .12, 13);
  // its roof of stone eaves, in one tier or two, closed by a bell-shaped block, a ribbed disc and a pot
  const big = s > .55, n1 = big ? 4 : 5 + Math.round(s * 2), rh = Wj * (big ? .22 : .44), ins = (Wj + .5) * (big ? .16 : .33) / n1; let [ry, rw] = pidha(Ms, 0, py + hj, hz, Wj + .5, Wj + .5, n1, rh / n1, ins, C, L);
  if (big) { Ms.box(0, ry, hz, rw - .1, Wj * .05, rw - .1, D); [ry, rw] = pidha(Ms, 0, ry + Wj * .05, hz, rw + ins, rw + ins, 4, Wj * .2 / 4, (rw + ins) * .2 / 4, C, L); }
  Ms.post(0, ry, hz, rw * .3, .22, D, rw * .3, 12); Ms.lathe(0, ry + .22, hz, [[rw * .46, 0], [rw * .5, rw * .07], [rw * .47, rw * .2], [rw * .36, rw * .3], [rw * .2, rw * .36]], 14, C); crown(Ms, Q.G, 0, ry + .22 + rw * .34, hz, rw * .3, C, { c2: L, pot: .55 });
  k.light(0, py + hj - .9, hz, '#ffc27a', 22, Wj + 6); standLamp(Q, -dw * .95, py, zi + .5); standLamp(Q, dw * .95, py, zi + .5); bell(Ms, 0, py + hj - .12, zi + 1.3, 1.5 + s * .5); if (Sv) k.light(0, py + dh * .8, zi - .5, '#ffb050', 7, 5);
  // the tower over the sanctum, and its flag
  const top = rekhaDeul(Q, 0, py, cz, a, hb, hg, C, { n: 5 + Math.round(s * 4), amla: s > .2 }); k.block(0, cz, W * 1.14, W * 1.14, py, py + 30);
  k.flag(.12, top - .1, cz, 1.5 + s * 1.3, .8 + s * .6, [st.accent, '#e3b23a', '#d9482f'][fc]); Ms.post(0, top - .2, cz, .04, 1.2 + s * 1.2, '#d9dcdd', .03, 5);
  // in the court: the pillar on the axis, a tulsi pedestal, a tree on a round seat, small shrines of the same form, the bull of a Shiva temple
  if (pillared) stambha(Ms, k, 0, 0, zc + .8, 3.4 + s * 5, C, .2 + s * .12); tulsi(Q, k, g, -sd * (cx - 3.4), z0 + 1.5, C); if (Sv) bull(Ms, k, 0, 0, zc - 1.9 - s, .62 + s * .3, dk(C, .35));
  if (tanked) treeSeat(Mw, k, g, sd * (cx - 3.6), gz - 3.8, 1.5, LAT);
  const mini = (mx, mz, ma) => { Mw.box(mx, 0, mz, ma * 2.5 + .6, .4, ma * 2.5 + .6, D); rekhaDeul(Q, mx, .4, mz, ma, ma * 1.7, ma * 2.9, C, { n: 4, ring: TRIRATHA, front: 0, plain: 1 }); doors(Ms, mx, .4, mz + ma * 1.09, ma * .7, ma * 1.15, L, 0, { plain: 1 }); k.block(mx, mz, ma * 2.5 + .6, ma * 2.5 + .6, 0, 12); };
  if (nMini > 0) mini(-sd * (cx - 3.2), cz + 1, .95 + s * .5); if (nMini > 1) mini(few ? -sd * (cx - 3.2) : sd * (cx - 3.2), few ? cz + 3.7 : hz, 1 + s * .5);   // at the small end both stand on one side, so that the way round the tower stays open if (nMini > 3) { mini(-sd * (cx - 3.2), hz + 2, 1.15); mini(-sd * (cx - 3.6), Cz0 + 3.6, 1.05); }
  g.bench(-sd * (cx - 1.3), zc, sd * PI / 2).bench(sd * (cx - 1.3), z0 - 3, -sd * PI / 2).lampPost(sd * (gw / 2 + 5.2), gz + .9, 4.2, { light: 1 }).lampPost(walled ? -sd * (gw / 2 + 5.2) : -sd * (cx - .3), walled ? gz + .9 : Cz0 + 2.4);   // with no wall the second lamp stands at the back of the court, out of the first view
  // the tank beside the court, with steps down to the water and, where they grow, palms on its far bank
  const tw = 13 + 14 * s, td = 15 + 16 * s, tx = tanked ? sd * (cx + 5.5 + tw / 2 + 2.6) : sd * (cx + 9.5), tz = tanked ? Math.min(hz + 1, gz - td / 2 - 3) : hz + 1;
  if (tanked) tank(Q, k, g, tx, tz, tw, td, { c: LAT, n: 2, h: .5, tw: 2.2, lilies: 8 + Math.round(s * 10) }); else villageTree(Q, k, g, tx, tz, LAT, earth);
  if (s > .4) { const iw = 3.4; Mw.box(tx, -.3, tz, iw, .8, iw, LAT); for (const e of [-1, 1]) for (const f of [-1, 1]) Ms.post(tx + e * 1.3, .5, tz + f * 1.3, .14, 1.9, C, .12, 8); Ms.box(tx, 2.4, tz, iw + .2, .2, iw + .2, L); const [iy] = pidha(Ms, tx, 2.6, tz, iw + .5, iw + .5, 3, .3, .44, C, L); kalasha(Q.G, tx, iy, tz, .5); }
  if (tanked) bankTrees(g, 5, i => [tx + sd * (tw / 2 + 5 + (i % 2) * 2.2), tz - td / 2 + 1.5 + i * td / 4.4]);
  // the way in: a path along the axis, a side path to the tank, and the path the visitor comes by, which gives the view of both buildings side by side
  const H = top, [sx, sz] = threeQuarter(0, (hz + cz) / 2, H, -sd, .5, 1.48, 5), jz = gz + 3.2, dl = Math.hypot(sx, sz - jz);
  g.path([[sx + sx / dl * 9, sz + (sz - jz) / dl * 9], [0, jz], [0, gz + .4]], 2.6 + s * 1.2).path([[0, jz], [0, gz + 10 + 6 * s]], 2.4 + s).path([[sd * (gw / 2 + 1), gz + 2.6], [sd * (cx + 2.8), gz + 2.6], [sd * (cx + 2.8), tz + 2]], 2.2);
  const sea = set.coast && set.seaKm <= .7; if (sea) g.sea(Cz0 - 18 - 6 * s);
  if (s <= .5) well(Mw, k, g, sd * (gw / 2 + 5.5), gz + 6.5, LAT); else for (let i = 0; i < (s > .8 ? 4 : 3); i++) stall(Q, k, g, sd * (5.4 + s * 2), gz + 6.5 + i * 3.4, -sd, i);
  flush(k, Q);
  g.trees(sea ? 0 : 10 + Math.round(s * 8), 5, 24 + 10 * s, { z: Cz0 - 12 - 6 * s }).trees(20 + Math.round(s * 14), cx + 5, R - 2).scatter('bush', 12, cx + 2, R - 4).scatter(['grass', 'flower'], 18, cx + 1, R - 6).birds(5, { z: cz, y: top + 6 });
  return {
    R, ground: set.ground, label: 'Odisha temple', note: [g.named('jogini', 'joginis', 'yogini', 'yoginis', 'chausathi', 'chausath', 'chaunsath', 'chausatti') ? 'Its name speaks of a temple of the sixty-four yoginis. Such temples are usually round and open to the sky: this map has no model of them yet, so the usual temple of Odisha is shown.' : '', rn === 2 ? BESIDE_RUINS : ''].filter(Boolean).join(' ') || null,
    ...g.stops([g.at(-sd * 1.3, gz + 5.2, 0, hz, H * .36), g.at(sd * (cx - 1.9), Cz0 + 2.2, 0, cz, H * .5), [0, hz + Wj * .16, 0, py + 1.5, zi], tanked ? g.at(tx + sd * (tw / 2 + 1.5), tz + td * .2, 0, cz, H * .34) : treeStop(g, tx, tz, sd)], g.at(sx, sz, sd * (1 + s * 2), (hz + cz) / 2 + 2, H * .4)),
    see: g.tell([walled ? 'The gate' : 'The court', ['The tower', 'The tower over the sanctum of an Odisha temple is called the deul. It usually rises straight to the height of the wall and then curves in towards the top, with upright ribs down each face. A ribbed stone disc and a pot usually crown it. In a real temple the niches in its walls often hold carved figures; they are left empty here.'],
      ['The hall', 'In front of the tower there is usually a hall for worshippers, the jagamohana, under a roof of stone eaves that step in to a point. Inside, it is often simple and the light is low, while the carving is kept for the outer walls. ' + (Sv ? 'A temple of Shiva usually has a linga in the sanctum, and a stone Nandi, the sacred bull, that faces it from outside.' : 'The doors of the sanctum are shut in this model: the map does not know what stands behind the real ones.')],
      tanked ? ['The tank', 'Old temples in Odisha often have a tank close by, with steps down to the water for bathing before worship. It is drawn here as a plain rectangle; a real tank has a shape of its own.']
        : ['The tree', TREE_TEXT + 'Many temples of Odisha also have a tank close by; this model has none.']])
  };
}

// =====================================================================================================================================
// Gujarat and Rajasthan (Maru-Gurjara): a curved spire with smaller spires clustered against it, an open hall on carved pillars under a
// low pyramid of bells, a free-standing arch (torana), a stepped square tank (kund). The white marble Jain temples built in the same
// tradition use the same parts: a tall pillar in front, small shrines round the court, every door shut and no image anywhere.
// =====================================================================================================================================
const MARU = ringOf([[-1, 1], [-.72, 1], [-.72, 1.08], [-.42, 1.08], [-.42, 1.2], [.42, 1.2], [.42, 1.08], [.72, 1.08], [.72, 1]]);
// a small spire with its own ribbed disc and pot: such spires lean against the main one, and crown the small shrines
function spirelet(Q, x, y, z, a, h, c, o = {}) {
  const M = o.M || Q.S, r = a * .4; loft(M, x, y, z, o.ring || SQUARE, curve(h, o.n || 3, .32, 1.7).map(([hh, s]) => [hh, s * a]), banded(c), lt(c, .1));
  M.post(x, y + h, z, r * .6, r * .25, dk(c, .18), r * .6, 8); if (o.lite) { M.post(x, y + h + r * .25, z, r, r * .5, lt(c, .12), r, 8); return kalasha(Q.G, x, y + h + r * .75, z, r * .75, GOLD, 1); }
  const t = amalaka(M, x, y + h + r * .25, z, r, r * .5, lt(c, .12), 8); return kalasha(Q.G, x, t, z, r * .75);
}
// the tower: a stepped wall hb high with base mouldings and a cornice, the curved spire hg high, and tiers of smaller spires against it
function sekhari(Q, x, y, z, a, hb, hg, c, o = {}) {
  const M = o.M || Q.W, Ms = Q.S, L = lt(c, .13), D = dk(c, .2), n = o.n || 6, top = .3, tiers = o.tiers ?? 1, pb = Math.min(1.1, hb * .26);
  const base = [[0, 1.12], [pb * .22, 1.12], [pb * .22, 1.08], [pb * .5, 1.08], [pb * .5, 1.03], [pb * .62, 1.03], [pb * .62, 1.06], [pb * .8, 1.06], [pb * .8, 1], [pb, 1]], bc = [L, D, c, D, D, L, L, D, c];
  const wall = [[hb * .56, 1], [hb * .56, 1.04], [hb * .56 + .2, 1.04], [hb * .56 + .2, 1], [hb - .5, 1], [hb - .5, 1.07], [hb - .28, 1.07], [hb - .28, 1], [hb, 1]], wc = [c, L, L, D, c, L, L, D, D];
  const gd = curve(hg, n, top, 1.75, hb), gc = banded(c, D, L), prof = [...base, ...wall, ...gd.slice(1)], nb = base.length - 1, nw = wall.length;
  loft(M, x, y, z, MARU, prof.map(([h, s]) => [h, s * a]), j => j < nb ? bc[j] : j < nb + nw ? wc[j - nb] : gc(j - nb - nw), L);
  for (let q = 0; q < 4; q++) { const ry = [PI / 2, PI, -PI / 2, 0][q], at = frame(x, z, ry), B = (u, yy, w2, bw, bh, bd, col) => { const [bx, bz] = at(u, a * 1.2 + w2); Ms.box(bx, yy, bz, bw, bh, bd, col, ry); };
    // a framed blank panel where a real temple has a carved figure
    if (q < 3 || o.front) { const nw2 = a * .42, nh = hb * .3, ny = y + pb + hb * .05; B(0, ny, .03, nw2, nh, .06, dk(c, .34)); for (const s of [-1, 1]) B(s * (nw2 / 2 + .08), ny - .05, .06, .16, nh + .1, .12, L); B(0, ny + nh, .07, nw2 + .46, .14, .16, L); B(0, ny + nh + .14, .06, nw2 + .16, .12, .12, c); B(0, ny - .14, .08, nw2 + .46, .12, .2, L); }
    B(0, y + hb - .34, .1, a * .96, .34, .2, L); const [ux, uz] = at(0, a * .9); spirelet(Q, ux, y + hb, uz, a * .42, hg * .56, c, { M, ring: TRIRATHA, n: 4 });
    if (tiers > 1) { B(0, y + hb * .56 + .2, .2, a * .62, hb * .44 - .2, .4, c); B(0, y + hb - .16, .22, a * .7, .16, .46, L); const [vx, vz] = at(0, a * 1.27); spirelet(Q, vx, y + hb, vz, a * .27, hg * .3, c, { M }); } }
  if (tiers > 2) for (const e of [-1, 1]) for (const f of [-1, 1]) spirelet(Q, x + e * a * .86, y + hb, z + f * a * .86, a * .26, hg * .38, c, { M });
  return crown(Ms, Q.G, x, y + hb + hg, z, a * top * 1.36, c, { c2: L, pot: .62 });
}
// the low pyramid roof of a hall in western India: tiers of stone, each edged with small bells, under one large bell and a pot. Returns its top.
function samvarana(Q, x, y, z, w, n, rise, c) {
  const Ms = Q.S, L = lt(c, .13), D = dk(c, .24), t = rise / n, ins = w * .36 / n, rb = Math.min(ins * .42, t * .5);
  for (let i = 0; i < n; i++) { const hw = w / 2 - i * ins, m = Math.max(2, n - i + 1); Ms.box(x, y + i * t, z, hw * 2, t * .34, hw * 2, i % 2 ? c : L); Ms.box(x, y + i * t + t * .34, z, hw * 2 - ins * 1.7, t * .66, hw * 2 - ins * 1.7, D);
    for (let q = 0; q < m - 1; q++) { const u = -hw + rb + .03 + (hw * 2 - rb * 2 - .06) * q / (m - 1), e = hw - rb - .03; for (const [bx, bz] of [[u, e], [e, -u], [-u, -e], [-e, u]]) { Ms.post(x + bx, y + i * t + t * .34, z + bz, rb, t * .5, c, rb * .5, 6); Ms.post(x + bx, y + i * t + t * .84, z + bz, rb * .3, t * .26, L, .02, 6); } } }
  const wt = w / 2 - n * ins, yt = y + n * t; Ms.box(x, yt, z, wt * 2, t * .3, wt * 2, L); Ms.lathe(x, yt + t * .3, z, [[wt * .86, 0], [wt * .92, wt * .14], [wt * .82, wt * .42], [wt * .56, wt * .66], [wt * .3, wt * .76]], 12, c);
  const ty = amalaka(Ms, x, yt + t * .3 + wt * .74, z, wt * .42, wt * .24, L, 10); return kalasha(Q.G, x, ty, z, wt * .46);
}
// The ceiling of such a hall seen from below: flat to the edges of a square e to each side, then rings of stone that step in and up to a hanging bud.
function ringCeiling(M, x, y, z, e, r, rise, n, c, c2) {
  const seg = 16, P = (rr, yy, i) => { const a = i / seg * TAU; return [x + Math.cos(a) * rr, yy, z - Math.sin(a) * rr]; }, d = dk(c, .1);
  for (let q = 0; q < 4; q++) { const a0 = q * PI / 2, C = [x + (Math.cos(a0) - Math.sin(a0)) * e, y, z - (Math.sin(a0) + Math.cos(a0)) * e], M0 = [x + Math.cos(a0) * e, y, z - Math.sin(a0) * e], M1 = [x - Math.sin(a0) * e, y, z - Math.cos(a0) * e];
    M.tri(C, M0, P(r, y, q * 4), d); for (let i = q * 4; i < q * 4 + 4; i++) M.tri(C, P(r, y, i), P(r, y, i + 1), d); M.tri(C, P(r, y, q * 4 + 4), M1, d); }
  for (let j = 0; j < n; j++) { const r0 = r * (1 - j / n * .84), r1 = r * (1 - (j + 1) / n * .84), y0 = y + rise * j / n, y1 = y + rise * (j + 1) / n, col = j % 2 ? c2 : c;
    for (let i = 0; i < seg; i++) { M.quad(P(r0, y0, i + 1), P(r0, y0, i), P(r0, y1, i), P(r0, y1, i + 1), col); M.quad(P(r0, y1, i + 1), P(r0, y1, i), P(r1, y1, i), P(r1, y1, i + 1), dk(col, .14)); } }
  const rt = r * .16, yt = y + rise; for (let i = 0; i < seg; i++) M.tri([x, yt, z], P(rt, yt, i + 1), P(rt, yt, i), c2);
  M.lathe(x, yt - rise * .5, z, [[.02, 0], [rt * .5, rise * .08], [rt * .7, rise * .2], [rt * .4, rise * .34], [rt * .8, rise * .44], [rt * .5, rise * .5]], 8, c2);
}
// the ceremonial arch: two carved pillars, a lintel with small finials, and a scalloped arch hung between the pillars
function torana(Q, k, x, y, z, gap, h, c) {
  const Ms = Q.S, L = lt(c, .14), r = .2 + h * .018; for (const e of [-1, 1]) pillar(Ms, k, x + e * gap / 2, y, z, r, h, c, { c2: L });
  Ms.box(x, y + h, z, gap + r * 7, .3, r * 2.6, L); Ms.box(x, y + h + .3, z, gap + r * 5, .22, r * 2.2, c); Ms.box(x, y + h + .52, z, gap * .5, .3, r * 2, L); Ms.box(x, y + h + .82, z, gap * .3, .2, r * 1.8, c);
  let t = amalaka(Ms, x, y + h + 1.02, z, r * 1.3, r * .7, L, 8); kalasha(Q.G, x, t, z, r * 1.7); for (const e of [-1, 1]) { t = amalaka(Ms, x + e * gap / 2, y + h + .52, z, r * 1.1, r * .6, L, 8); kalasha(Q.G, x + e * gap / 2, t, z, r * 1.3); }
  const hw = gap / 2 - r * .9, f = archLine(y + h * .66, h * .28, hw, .15, 3, .22); slab(Ms, x, z + .08, 0, span(-hw, hw, 24), f, u => f(u) + .17, .16, L, c);
}
// a small open kiosk under a dome (chhatri), as they stand on the corners of tanks, walls and roofs in Rajasthan and Gujarat
function chhatri(Q, x, y, z, w, h, c) {
  const Ms = Q.S, L = lt(c, .14), e = w / 2 - .12; Ms.box(x, y, z, w + .2, .14, w + .2, L); for (const i of [-1, 1]) for (const j of [-1, 1]) Ms.post(x + i * e, y + .14, z + j * e, .09, h, c, .08, 8);
  Ms.box(x, y + .14 + h, z, w + .1, .16, w + .1, L); loft(Ms, x, y + .3 + h, z, SQUARE, [[0, w / 2], [-.2, w / 2 + .38], [-.14, w / 2 + .38], [.08, w / 2]], j => [dk(c, .2), L, c][j]);
  Ms.lathe(x, y + .34 + h, z, [[w * .5, 0], [w * .52, w * .1], [w * .46, w * .26], [w * .32, w * .4], [w * .14, w * .48], [.03, w * .5]], 12, c); return kalasha(Q.G, x, y + .34 + h + w * .49, z, w * .22);
}
// a small shrine of the same form: a cell with shut doors towards ry under a small spire
function shrinelet(Q, k, x, y, z, w, h, c, ry = 0, o = {}) {
  const M = o.M || Q.W, L = lt(c, .13), at = frame(x, z, ry), [dx, dz] = at(0, w / 2); M.box(x, y, z, w + .3, .22, w + .3, dk(c, .16)); M.box(x, y + .22, z, w, h, w, c); Q.S.box(x, y + .22 + h, z, w + .24, .16, w + .24, L);
  doors(Q.S, dx, y + .22, dz, w * .42, h * .74, L, ry, { plain: 1 }); k.block(x, z, w + .3, w + .3, y, y + h + 3); return spirelet(Q, x, y + .38 + h, z, w * .46, w * (o.sp || 1.25), c, { M: o.M, lite: o.lite });
}
function western(k, p, g, jain) {
  const rn = ruinOf(g); if (rn === 1) return ruined(k, p, g, jain ? 'jain' : 'maru');
  const st = g.style, set = g.set, s = g.size, sd = g.chance(.5) ? 1 : -1, look = g.ri(0, 3), fc = g.ri(0, 2), Sv = !jain && shiva(g), Q = meshes(), Ms = Q.S;
  // No two village temples are alike: the proportions vary a little at every size, and the least-known sights (most of the list) differ in what stands
  // round them: a hall or only a porch, with or without an arch, a wall, a tank; none, one or two small shrines (a Jain temple: two to six).
  const few = s < .3, vW = g.rg(.9, 1.13), vH = g.rg(.88, 1.14), vM = few ? g.rg(.74, 1.08) : 1, turn = g.rg(.44, .58), nMini = s > .7 ? 4 : s > .45 ? 2 : few ? g.ri(0, 2) : 1, nJ = g.ri(2, 6), ringed = s > .4;
  const walled = jain || !few || g.chance(.7), arched = jain || !few || g.chance(.55), tanked = !few || g.chance(jain ? .5 : .67);
  // the stone: honey or pale sandstone, sometimes white marble; a Jain temple is always white marble, here and there with a creamy cast
  const marble = jain || look === 0, C = marble ? ['#efece4', '#f2eddf', '#ebe8de', '#f3f0e8'][jain ? look : 0] : look === 1 ? mix(st.stone, '#e8d3a4', .55) : look === 2 ? st.stone : mix(st.stone, '#c99a66', .5), L = lt(C, .14), D = dk(C, marble ? .1 : .2), PV = marble ? '#dcd6c8' : st.pave, WALL = marble ? mix('#e6dfd0', st.stone, .4) : mix(C, st.trim, .25), earth = mix(set.ground, '#bfa074', .5);
  if (marble) Q.W = Q.S; const Mw = Q.W, Mb = marble ? mesh() : Mw;   // Mb: the walls round the court and the tank, always of coursed stone
  // sizes: the tower is W wide; the open hall before it Wm square on pillars hm high; both on a platform py high
  const W = (3.4 + 4.4 * s) * vW, a = W / 2, Wm = (4.4 + 4.6 * s) * vM, hm = 2.7 + 1.1 * s, py = .9 + .7 * s, run = py * 1.55, deep = 1.5, t = .5, dw = 1.2 + .6 * s, dh = 2 + .6 * s, np = Wm >= 6.4 ? 4 : 2, pr = .2 + .06 * s, e = Wm / 2 - .45;
  const z0 = 2 + 11 * s, zf = z0 - 1.3 - s * .5, hz = zf - Wm / 2, zb = zf - Wm, zi = zb + .02, cz = zi - deep - a * 1.344 - .05, hb = W * .8, hg = W * 1.7 * vH, pw = Math.max(Wm, a * 2.69) + 2.6 + s * 2, zpb = cz - a * 1.344 - 1.2 - s * .6;
  const gz = z0 + run + 7.5 + 5 * s + (Sv ? 2 : 0), dv = jain ? 1.7 + s * .9 : 0, Cw = pw + (jain ? 7 + 6 * s : 10 + 8 * s) + dv * 2, cx = Cw / 2, Cz0 = zpb - 4 - 3 * s - dv, wh = 1 + s * .3, gw = 2.8 + s * 1.2, zc = (gz + z0 + run) / 2, R = Math.round(56 + 28 * s);
  // the court, its low wall and the gate piers
  g.pave(0, (Cz0 + gz) / 2, Cw - .6, gz - Cz0 - .6, PV).patch(0, gz + 5.5, 15 + 9 * s, 10 + 4 * s, earth, 'ground');
  if (walled) compound(Mb, k, 0, (Cz0 + gz) / 2, Cw, gz - Cz0, wh, .6, WALL, gw + 2.1); else for (const f of [-1, 1]) for (const bz of [gz - .3, Cz0 + .3]) { Mb.box(f * (cx - .3), 0, bz, .46, .7, .46, WALL); Ms.box(f * (cx - .3), .7, bz, .56, .1, .56, L); k.block(f * (cx - .3), bz, .46, .46, 0, .8); }   // an open court: only boundary stones
  if (walled) for (const f of [-1, 1]) { const px = f * (gw / 2 + .52), ph = 2 + s * .9; Mb.box(px, 0, gz, 1.04, ph, 1.04, WALL); Ms.box(px, 0, gz, 1.24, .26, 1.24, L); Ms.box(px, ph, gz, 1.3, .16, 1.3, L); Ms.lathe(px, ph + .16, gz, [[.5, 0], [.52, .1], [.44, .3], [.26, .46], [.04, .52]], 10, C); kalasha(Q.G, px, ph + .66, gz, .3); k.block(px, gz, 1.04, 1.04, 0, ph + 1); }
  // the platform, its steps and the arch at their foot
  Mw.box(0, 0, (z0 + zpb) / 2, pw, py, z0 - zpb, D); Ms.box(0, py - .16, (z0 + zpb) / 2, pw + .3, .14, z0 - zpb + .3, L); Ms.box(0, 0, (z0 + zpb) / 2, pw + .36, .22, z0 - zpb + .36, C); Ms.box(0, py * .5, (z0 + zpb) / 2, pw + .14, .12, z0 - zpb + .14, L);
  k.block(0, (z0 + zpb) / 2, pw, z0 - zpb, 0, py); k.floor(0, (z0 + zpb) / 2, pw, z0 - zpb, py); g.steps(0, z0 + run, Math.min(pw - 1, 3.4 + s * 3), 0, py, 'S', L);
  const tg = 2.5 + s * 1.5, th = 3.2 + s * 2, tz0 = z0 + run + 1.5 + s; if (arched) torana(Q, k, 0, 0, tz0, tg, th, C);
  // the open hall: pillars round the edge, low seats between them at the sides, deep eaves
  const yb = py + hm, P = [], at = i => np > 2 ? [-e, -e * .42, e * .42, e][i] : i ? e : -e; for (let i = 0; i < np; i++) for (let j = 0; j < np; j++) if (i === 0 || j === 0 || i === np - 1 || j === np - 1) P.push([at(i), hz + at(j)]);   // the middle bay is the widest: the way in
  for (const [px, pz] of P) pillar(Ms, k, px, py, pz, pr, hm, C, { c2: L });
  for (const f of [-1, 1]) { Ms.box(f * e, yb, hz, .5, .36, Wm, L); Ms.box(0, yb, hz + f * e, Wm, .36, .5, L); Ms.box(f * (e + .08), py, hz, .3, .5, e * 2 - pr * 2, C); Ms.box(f * (e + .26), py + .4, hz, .16, .5, e * 2 - pr * 2, L); Ms.box(f * (e + .3), py + .9, hz, .3, .08, e * 2, C); k.block(f * (e + .12), hz, .5, e * 2, py, py + 1.2);
    if (np > 2) { const bx = f * e * .71, bw = e * .58 - pr * 2.4; Ms.box(bx, py, hz + e + .08, bw, .5, .3, C); Ms.box(bx, py + .4, hz + e + .26, bw, .5, .16, L); k.block(bx, hz + e + .12, bw, .5, py, py + 1.2); } }
  loft(Ms, 0, yb + .36, hz, SQUARE, [[0, Wm / 2], [-.26, Wm / 2 + .6], [-.18, Wm / 2 + .6], [.1, Wm / 2]], j => [dk(C, .22), L, C][j]); Ms.box(0, py + .015, hz, Wm - .2, .04, Wm - .2, dk(PV, .1));
  ringCeiling(Ms, 0, yb, hz, e - .25, e - .3, Math.min(1.7, Wm * .2), 5, C, L); const hallTop = samvarana(Q, 0, yb + .36, hz, Wm + .3, 3 + Math.round(s * 2), Wm * .34, C);
  // the wall of the sanctum closes the back of the hall
  sanctum(Q, k, 0, py, zi, Wm - .3, hm + .36, t, dw, dh, C, Sv, deep); const nk = Math.max(dw + 2, a * 1.3); shell(Mw, -nk / 2, nk / 2, py, py + hm + .3, cz, zi - t, C); k.block(0, (cz + zi) / 2, nk, zi - cz, py, py + hm);
  k.light(0, yb - .3, hz, '#ffd9a0', 16, Wm + 6); standLamp(Q, -dw * .95, py, zi + .45); standLamp(Q, dw * .95, py, zi + .45); bell(Ms, 0, yb, zf - .5, 1.3 + s * .5); if (Sv) k.light(0, py + dh * .8, zi - .5, '#ffb050', 7, 5);
  // the tower over the sanctum
  const top = sekhari(Q, 0, py, cz, a, hb, hg, C, { M: Mw, n: 5 + Math.round(s * 3), tiers: s > .7 ? 3 : s > .33 ? 2 : 1 }); k.block(0, cz, W * 1.25, W * 1.25, py, py + 34);
  if (!jain) { k.flag(.12, top + .5 + s, cz, 1.6 + s * 1.4, .8 + s * .5, [st.accent, '#e9b53a', '#f0efe9'][fc]); Ms.post(0, top - .3, cz, .04, 2 + s * 2, '#d9dcdd', .03, 5); }
  // in the court
  const mini = (mx, mz, w, ry) => shrinelet(Q, k, mx, 0, mz, w, w * 1.15, C, ry, { M: Mw, lite: jain, sp: jain ? 1.05 : 1.25 }), jz0 = z0 - .6;
  const mh = 5 + s * 6, mz = gz + 6.5 + s * 2;
  if (jain) {
    // the tall pillar before a Jain temple, with an empty kiosk on top; and the row of small shrines round the court, every door shut
    const mt = stambha(Ms, k, 0, 0, mz, mh, C, .24 + s * .12); chhatri(Q, 0, mt - .5, mz, .9 + s * .4, .8 + s * .3, C); g.disc(0, mz, 2.6 + s, PV);
    const w = 1.25 + s * .95, gap = w + .9, zA = z0 + run - .5, zB = Cz0 + dv + 1.2, nS = Math.max(2, Math.floor((zA - zB) / gap)), nB = Math.max(2, Math.floor((Cw - dv * 2 - 3) / gap));
    if (ringed) { for (const f of [-1, 1]) { Mw.box(f * (cx - dv / 2 - .4), 0, (zA + zB) / 2, dv, .3, zA - zB + w + .6, D); for (let i = 0; i <= nS; i++) mini(f * (cx - dv / 2 - .45), zA - (zA - zB) * i / nS, w, -f * PI / 2); }
      Mw.box(0, 0, Cz0 + dv / 2 + .4, Cw - 1.4, .3, dv, D); for (let i = 1; i < nB; i++) mini(-cx + dv + 1.5 + (Cw - dv * 2 - 3) * i / nB, Cz0 + dv / 2 + .45, w, 0); }
    else for (let i = 0; i < nJ; i++) { const f = i % 2 ? sd : -sd, j = i >> 1, w2 = w * 1.2; mini(f * (cx - dv / 2 - .45), jz0 - j * (w2 + 1.5), w2, -f * PI / 2); }   // a village temple: a few shrines beside the hall, the first on the side the visitor comes from
  } else {
    tulsi(Q, k, g, -sd * (cx - 3.4), z0 + 1.5, C); if (Sv) bull(Ms, k, 0, 0, gz - 2.4 - s * .3, .6 + s * .3, dk(C, .3)); if (tanked) treeSeat(Mb, k, g, sd * (cx - 3.6), gz - 3.8, 1.5, WALL);
    if (nMini > 0) mini(-sd * (cx - 3), cz + 1, 1.5 + s * .7, sd * PI / 2); if (nMini > 1) mini(sd * (cx - 3), hz, 1.6 + s * .7, -sd * PI / 2); if (nMini > 3) { mini(-sd * (cx - 3), hz + 3, 1.8, sd * PI / 2); mini(sd * (cx - 3), cz - 2, 1.8, -sd * PI / 2); }
  }
  g.bench(-sd * (cx - 1.3 - dv), zc + 1, sd * PI / 2).bench(sd * (cx - 1.3 - dv), zc - 2, -sd * PI / 2).lampPost(-gw / 2 - 2.6, gz + 1.4, 4.2, { light: 1 }).lampPost(gw / 2 + 2.6, gz + 1.4);
  // the stepped tank beside the court, with a domed kiosk on each corner of its rim
  const nk2 = 3 + Math.round(s * 2), kh = nk2 * .28, kw = 9 + 9 * s, kr = (nk2 - 1) * .4 + 1.9, krun = kh * 1.55, tx = tanked ? sd * (cx + 4.5 + kw / 2 + kr) : sd * (cx + 9.5), tz = tanked ? gz - 1 - krun - kr - kw / 2 : gz - 6;
  if (tanked) tank(Q, k, g, tx, tz, kw, kw, { M: Mb, c: marble ? WALL : C, n: nk2, h: kh, tr: .4, tw: 1.9, out: 'S', sw: 3.6, lilies: set.dry ? 0 : 6 + Math.round(s * 8), pave: PV }); else villageTree(Q, k, g, tx, tz, WALL, earth);
  if (s > .25) for (const f of [-1, 1]) for (const h of [-1, 1]) chhatri(Q, tx + f * (kw / 2 + kr - .95), kh, tz + h * (kw / 2 + kr - .95), 1.5, 1.7, C);
  // the way in: the path the visitor comes by gives the view of hall and spire side by side; a second path leads to the tank
  // The visitor starts well clear of the wall of the court (approach), so that its top does not fill the foot of the first view.
  const H = top, jz = gz + 3.2, [sx, sz, pts] = approach((hz + cz) / 2, H, -sd, turn, jain ? 1.6 : 1.45, 5, cx, gz, 7), z1 = jain ? Math.min(mz + 1.5 * (mh + 2), R - 9) : 0;
  g.path(pts, 2.6 + s * 1.2).path([[0, jz], [0, jain ? z1 + 3 : gz + 10 + 6 * s]], 2.4 + s).path(tanked ? [[sd * (gw / 2 + 1), gz + 2.6], [tx, gz + 2.6], [tx, gz - .6]] : [[sd * (gw / 2 + 1), gz + 2.6], [tx - sd * 3.4, gz + 2.6], [tx - sd * 3.4, tz + 1]], 2.2);
  if (jain) { if (s > .3) g.bench(sd * 4.6, gz + 5, -sd * PI / 2); } else if (s > .5) for (let i = 0; i < (s > .8 ? 4 : 3); i++) stall(Q, k, g, sd * (5.4 + s * 2), gz + 7 + i * 3.4, -sd, i); else well(Mb, k, g, sd * (gw / 2 + 5.5), gz + 7.5, WALL);
  const sea = set.coast && set.seaKm <= .7; if (sea) g.sea(Cz0 - 18 - 6 * s);
  flush(k, Q); if (marble) Mb.add(k, 'wall');
  g.trees(sea ? 0 : 9 + Math.round(s * 8), 5, 24 + 10 * s, { z: Cz0 - 12 - 6 * s }).trees(18 + Math.round(s * 14), cx + 5, R - 2).scatter('bush', 14, cx + 2, R - 4).scatter(set.dry ? ['grass'] : ['grass', 'flower'], 18, cx + 1, R - 6).birds(5, { z: cz, y: top + 6 });
  if (set.dry) g.rocks(6, cx + 8, R - 6);
  const ky = tx + sd * (kw / 2 + (nk2 - 1) * .4 + .95), stop4 = jain ? ringed ? g.at(sd * (cx - dv - 2.2), zc - .5, -sd * (cx - dv), Cz0 + dv + 4, 2.2) : g.at(-sd * (pw / 2 + 1.4), z0 + run + 2.4, -sd * (cx - dv / 2 - .45), jz0 - ((nJ - 1) >> 1) * 1.3, 1.9)
    : tanked ? g.at(ky, tz + kw * .22, 0, cz, H * .36) : treeStop(g, tx, tz, sd);
  const caves = jain && (g.named(...CAVES) || g.opens(...CAVES) || new RegExp('\\b(?:' + CAVES.map(clean).join('|') + ')\\b').test(clean((g.row.desc || '').split(/\.\s/)[0])));
  const hall = Sv ? 'A temple of Shiva usually has a linga in the sanctum, and a stone Nandi, the sacred bull, that faces it from outside.' : 'The doors of the sanctum are shut in this model: the map does not know what stands behind the real ones.';
  return {
    R, ground: set.ground, label: jain ? 'Jain temple' : 'temple of western India',
    note: [jain && st.key !== 'maru' ? 'This map has no separate model yet of the Jain temples of this region: the form usual in western India is shown.' : '', caves ? 'Its name or description speaks of caves or of rooms cut into rock. The model does not show that: it shows a temple that was built.' : '', rn === 2 ? BESIDE_RUINS : ''].filter(Boolean).join(' ') || null,
    ...g.stops([jain ? g.at(-sd * (2.8 + s), z1, 0, mz, (mh + 2) * .47) : g.at(-sd * 1.2, tz0 + 4.3 + s * 2, 0, hz, H * .36), [0, hz + Wm * .34, 0, py + 1.9, zi], g.at(sd * (cx - 1.9 - dv), Cz0 + 2.2 + dv, 0, cz, H * .5), stop4], g.at(sx, sz, sd * (1 + s * 2), (hz + cz) / 2 + 2, H * .4)),
    see: g.tell(jain ? ['The pillar',
      ['The hall', 'In western India a Jain temple is usually built of white marble and kept very clean. An open hall on carved pillars usually stands before the sanctum, and its ceiling is often cut as rings of stone that step in to a hanging centre. The doors of the sanctum are shut in this model, and no image is shown anywhere.'],
      ['The spire', 'The spire over the sanctum usually curves to a ribbed stone disc and a pot, and smaller copies of it often lean against it on every side. The walls below are usually stepped in plan. In a real temple they are covered with carving, which this model leaves out.'],
      ['The small shrines', 'Small shrines often stand in the court of a Jain temple, each under its own spire; round the largest temples they run in a row on every side. A tall free-standing pillar, the manastambha, usually stands on the way in.']]
    : [arched ? 'The arch' : 'The court',
      ['The hall', 'In Gujarat and Rajasthan an open hall on carved pillars usually stands before the sanctum, under a low pyramid of small bell shapes. Its ceiling is often cut as rings of stone that step in to a hanging centre. A free-standing arch on two pillars, a torana, often marks the way in. ' + hall],
      ['The spire', 'The spire over the sanctum usually curves to a ribbed stone disc and a pot, and smaller copies of it often lean against it on every side, so that the whole looks like a cluster of peaks. The walls below are usually stepped in plan. In a real temple they are covered with carving, which this model leaves out.'],
      tanked ? ['The tank', 'In the dry country of western India a square tank with steps on all four sides, a kund, often lies close to a temple to hold the rain. Small domed kiosks often stand at its corners. It is drawn here as a plain square; a real tank has a shape of its own.']
        : ['The tree', TREE_TEXT + 'Many temples of western India also have a stepped tank close by; this model has none.']])
  };
}
const CAVES = ['cave', 'caves', 'gumpha', 'gumphas', 'gufa', 'rock cut', 'rockcut'];
const maru = (k, p, g) => western(k, p, g, false), jain = (k, p, g) => western(k, p, g, true);

// =====================================================================================================================================
// Bengal: brick temples under roofs that copy the village hut, with eaves that droop towards the corners (char-chala, at-chala, the
// twin-hut jor-bangla), or square blocks with a curved cornice and one, five or nine pinnacles (ratna); three arches into a narrow porch;
// rows of terracotta panels; a row of small matching shrines and a pond.
// =====================================================================================================================================
// A hut roof of four curved faces over a square hr to each side: the eave is y high in the middle and droops towards the corners, the slope
// bulges (p) up to the apex HR above. m1 > 0 cuts the top off that fraction of the way out from the apex, for an upper storey to stand in.
function charChala(M, x, y, z, hr, HR, droop, p, c, m1 = 0, c2 = c, trim) {
  const nm = m1 ? 4 : 5, nw = 6, H = (m, w) => y + HR * (1 - Math.pow(m, p)) - droop * w * w * m, P = (q, m, w, dy = 0) => { let px = w * m * hr, pz = m * hr; for (let i = 0; i < q; i++) [px, pz] = [pz, -px]; return [x + px, H(m, w) + dy, z + pz]; };
  for (let q = 0; q < 4; q++) for (let j = 0; j < nw; j++) { const wa = -1 + 2 * j / nw, wb = -1 + 2 * (j + 1) / nw;
    for (let i = 0; i < nm; i++) { const ma = m1 + (1 - m1) * i / nm, mb = m1 + (1 - m1) * (i + 1) / nm; M.quad(P(q, mb, wa), P(q, mb, wb), P(q, ma, wb), P(q, ma, wa), i % 2 ? c2 : c); }
    if (trim) M.quad(P(q, 1, wa, -.2), P(q, 1, wb, -.2), P(q, 1, wb, .02), P(q, 1, wa, .02), trim); }
  return { top: y + HR * (1 - Math.pow(m1, p)), hw: m1 * hr, droop: droop * m1 };
}
// the same roof fitted to walls hw to each side whose top is yW high in the middle and droops dW at the corners: it overhangs by ov and rises Hr above the wall top
function chalaOn(M, x, yW, z, hw, dW, ov, Hr, p, c, m1, c2, trim) { const hr = hw + ov, m0 = hw / hr, HR = Hr / Math.pow(m0, p); return charChala(M, x, yW - HR * (1 - Math.pow(m0, p)), z, hr, HR, dW / m0, p, c, m1, c2, trim); }
// A hut roof of two curved faces (do-chala) with its ridge along x (along z with turn): hl to each side along the ridge, hd across; eaves y high in the middle of each long side; ridge and eaves droop towards the ends
function doChala(M, x, y, z, hl, hd, Hr, droop, p, c, c2 = c, trim, turn) {
  const nu = 8, nv = 8, H = (u, v) => y + Hr * (1 - Math.pow(Math.abs(v), p)) - droop * u * u, P = (u, v, dy = 0) => turn ? [x + v * hd, H(u, v) + dy, z - u * hl] : [x + u * hl, H(u, v) + dy, z + v * hd];
  for (let i = 0; i < nu; i++) { const ua = -1 + 2 * i / nu, ub = -1 + 2 * (i + 1) / nu; for (let j = 0; j < nv; j++) { const va = -1 + 2 * j / nv, vb = -1 + 2 * (j + 1) / nv; M.quad(P(ua, vb), P(ub, vb), P(ub, va), P(ua, va), (j === 3 || j === 4) ? c2 : c); }
    if (trim) { M.quad(P(ua, 1, -.2), P(ub, 1, -.2), P(ub, 1, .02), P(ua, 1, .02), trim); M.quad(P(ub, -1, -.2), P(ua, -1, -.2), P(ua, -1, .02), P(ub, -1, .02), trim); } }
}
// four walls round a square hw to each side, their tops yW high in the middle and drooping dW towards the corners (o.flat: level tops)
function bowWalls(M, x, y, z, hw, yW, dW, t, c, o = {}) { const us = span(-hw, hw, o.n || 6), top = u => yW - dW * (u / hw) * (u / hw); for (const [ry, sx, sz] of [[0, 0, 1], [PI / 2, 1, 0], [PI, 0, -1], [-PI / 2, -1, 0]]) if (!(o.skip && ry === 0)) slab(M, x + sx * hw, z + sz * hw, ry, us, () => y, top, t, c, o.cb || dk(c, .25)); }
// a row of small square plaques along a wall that faces ry: u0..u1 along it, yy(u) their height
function plaques(M, x, z, ry, u0, u1, yy, sz, c, gap = .14) { const at = frame(x, z, ry), n = Math.max(1, Math.floor((u1 - u0) / (sz + gap))), st = (u1 - u0) / n; for (let i = 0; i < n; i++) { const u = u0 + (i + .5) * st, [bx, bz] = at(u, .02); M.box(bx, yy(u), bz, sz, sz, .05, i % 2 ? c : dk(c, .1), ry); } }
// a pinnacle (ratna): a small square turret with a blank arched panel on each side, a curved cap and a pot
function ratna(Q, x, y, z, w, h, C, RC, L) {
  const Ms = Q.S; Ms.box(x, y, z, w * 1.18, h * .07, w * 1.18, L); Ms.box(x, y + h * .07, z, w, h * .5, w, C); for (const [ry, sx, sz] of [[0, 0, 1], [PI / 2, 1, 0], [PI, 0, -1], [-PI / 2, -1, 0]]) { Ms.box(x + sx * (w / 2 + .01), y + h * .13, z + sz * (w / 2 + .01), w * .46, h * .3, .05, dk(C, .34), ry); Ms.box(x + sx * (w / 2 + .02), y + h * .43, z + sz * (w / 2 + .02), w * .6, h * .03, .07, L, ry); }
  Ms.box(x, y + h * .57, z, w * 1.22, h * .05, w * 1.22, L); const r = charChala(Ms, x, y + h * .62, z, w * .68, h * .36, w * .07, 1.5, RC, 0, dk(RC, .08), L); return kalasha(Q.G, x, r.top - .04, z, w * .3, GOLD, w < 1.3);
}
// A small shrine under two curved roofs, one upon the other (at-chala): its door, towards ry, is shut. Returns its height.
function chalaShrine(Q, k, x, y, z, W, C, RC, L, ry = 0) {
  const hw = W / 2, yW = y + W * .95, dW = W * .07, M = Q.S; bowWalls(M, x, y, z, hw, yW, dW, .2, C, { n: 4 }); const at = frame(x, z, ry), [dx, dz] = at(0, hw);
  M.box(...at(0, hw + .02).slice(0, 1), y + .1, at(0, hw + .02)[1], W * .44, W * .62, .06, dk(C, .32), ry); doors(M, dx, y + .1, dz, W * .3, W * .5, L, ry, { plain: 1 }); M.box(x, y - .02, z, W + .3, .12, W + .3, L);
  const r1 = chalaOn(Q.D, x, yW, z, hw, dW, .22, W * .5, 1.6, RC, .5, dk(RC, .08), L), h2 = r1.hw + .03, yb = r1.top - r1.droop - .12, yW2 = r1.top + W * .16; bowWalls(M, x, yb, z, h2, yW2, h2 * .12, .1, C, { n: 2 });
  const r2 = chalaOn(Q.D, x, yW2, z, h2, h2 * .12, .14, h2 * 1.2, 1.6, RC, 0, dk(RC, .08), L); k.block(x, z, W, W, y, y + W * 2); return kalasha(Q.G, x, r2.top - .04, z, W * .12, GOLD, 1);
}
// The words for each roof form. Temples of thirteen, seventeen or twenty-five pinnacles are drawn in the largest pinnacled form this pack has, the
// nine-pinnacled one. "Bangla" alone names no form, and a temple called do-chala or ek-bangla is a single hut, not the twin jor-bangla.
const BENGAL_FORMS = [['nava', ['navaratna', 'nabaratna', 'nava ratna', 'naba ratna', 'nine pinnacled', 'nine pinnacles', 'nine pinnacle', 'nine spires', 'nine spired', '9 pinnacled', '13 pinnacled', 'thirteen pinnacled', '17 pinnacled', 'seventeen pinnacled', '25 pinnacled', 'twenty five pinnacled', 'panchabimsati ratna', 'panchavimsati ratna', 'trayodasa ratna', 'saptadasa ratna']],
  ['pancha', ['pancharatna', 'pancha ratna', 'panch ratna', 'panchratna', 'five pinnacled', 'five pinnacles', 'five pinnacle', '5 pinnacled', 'five spired']], ['eka', ['ek ratna', 'eka ratna', 'ekaratna', 'ekratna', 'single pinnacle', 'single pinnacled', 'one pinnacle', 'one pinnacled']],
  ['at', ['at chala', 'aat chala', 'atchala', 'aatchala', 'eight sloped', 'eight roofed']], ['char', ['char chala', 'charchala', 'four sloped']], ['jor', ['jor bangla', 'jorbangla', 'jora bangla', 'jorebangla']],
  ['do', ['do chala', 'dochala', 'ek bangla', 'ekbangla', 'char bangla']], ['deul', ['deul', 'rekha deul']]];
function bengal(k, p, g) {
  const rn = ruinOf(g); if (rn === 1) return ruined(k, p, g, 'bengal');
  const st = g.style, set = g.set, s = g.size, sd = g.chance(.5) ? 1 : -1, look = g.ri(0, 5), pick = g.ri(0, 5), Sv = shiva(g), Q = meshes(), Ms = Q.S, Mw = Q.W;
  // No two village temples are alike: the size and the plinth vary a little, and the least-known sights (most of the list) have two to four small
  // shrines beside them and, two times in three, a pond.
  const few = s < .3, vW = g.rg(.9, 1.14), vP = g.rg(.85, 1.6), nRow = g.ri(2, 4), ponded = !few || g.chance(.67), turn = g.rg(.44, .58);
  // the form: from the row's own words where they name it, else by fame and by chance
  const form = worded(g, BENGAL_FORMS) || (s >= .8 ? ['nava', 'nava', 'nava', 'pancha', 'pancha', 'at'][pick] : s >= .45 ? ['pancha', 'at', 'jor', 'eka', 'at', 'pancha'][pick] : ['at', 'at', 'char', 'eka', 'do', 'jor'][pick]), hut = form === 'jor' || form === 'do';
  // brick, bare or lime-washed
  const C = look < 3 ? mix(st.stone, ['#a94f35', '#bd6240', '#9c4a34'][look], .6) : look === 3 ? '#e9dcc2' : look === 4 ? '#dcae5c' : mix(st.stone, '#b45a3c', .5), wash = look === 3 || look === 4, L = wash ? mix(st.trim, '#a04a32', .5) : st.plaster, D = dk(C, .22), RC = wash ? mix(C, '#8a6a52', .45) : mix(C, '#6b5146', .4), PV = mix(st.pave, '#b9805e', .35), earth = mix(set.ground, '#a88a62', .5), PL = dk(C, .14);
  const ratnaT = form === 'nava' || form === 'pancha' || form === 'eka', W = (form === 'deul' ? 4.6 + 4 * s : ratnaT ? 6.4 + 4.6 * s : hut ? 6.2 + 3.4 * s : 5.2 + 3.6 * s) * vW, hw = W / 2, py = (.5 + .4 * s) * vP, run = py * 1.55, t = .5, pd = 1.5 + s * .5, dw = 1.1 + .5 * s, dh = 2 + .4 * s;
  const cz = -3 + 4 * s, Dz = form === 'jor' ? W * .84 : form === 'do' ? W * .7 : W, zF = cz + Dz / 2, zBk = cz - Dz / 2, z0 = zF + 1.3, zG = z0 + run + 8 + 4 * s, zB = zBk - 5 - 2 * s, Cw = W + 13 + 6 * s, cx = Cw / 2, R = Math.round(56 + 26 * s);
  g.pave(0, (zG + zB) / 2, Cw, zG - zB, PV).patch(0, zG + 4, 13 + 8 * s, 8, earth, 'ground');
  // the plinth and its steps
  const pw = W + 2.4, pdz = z0 - zBk + 1.2, pzc = (z0 + zBk - 1.2) / 2; Mw.box(0, 0, pzc, pw, py, pdz, D); Ms.box(0, py - .14, pzc, pw + .24, .12, pdz + .24, L); k.block(0, pzc, pw, pdz, 0, py); k.floor(0, pzc, pw, pdz, py); g.steps(0, z0 + run, Math.min(pw - 1, W * .62), 0, py, 'S', L);
  let top, hc = 0;
  if (form === 'deul') {
    // the tall brick tower of old Bengal: a single cell with a curved spire and one doorway
    top = rekhaDeul(Q, 0, py, cz, hw, W * .85, W * 1.75, C, { n: 6, ring: TRIRATHA, front: 0, plain: 1, top: .5 }); const pz = cz + hw * 1.09, pp = hw * .2 + .1; Ms.box(0, py, pz + pp / 2, dw + 1.2, dh + 1.1, pp, C); Ms.box(0, py + dh + 1.1, pz + pp / 2, dw + 1.5, .16, pp + .16, L); doors(Ms, 0, py, pz + pp, dw, dh, L, 0);
    const f = archLine(py + dh + .28, dw * .42, dw / 2 + .2, .5, 3, .12); slab(Ms, 0, pz + pp + .1, 0, span(-dw / 2 - .2, dw / 2 + .2, 12), u => f(u), u => f(u) + .16, .1, L); k.block(0, cz + pp / 2, W * 1.1, W * 1.1 + pp, py, py + 30);
  } else {
    // the body: walls with a bowed top, three arches to the porch in front, corner strips and rows of plaques
    const jor = hut, hd = Dz / 2, hwall = ratnaT ? W * .56 + .9 : jor ? W * .4 + .7 : W * .6 + .6, yW = py + hwall, dW = jor ? 0 : W * (ratnaT ? .045 : .07), dJ = W * .07, topS = u => yW - (jor ? dJ : dW) * (u / hw) * (u / hw), topE = jor ? () => yW - dJ : v => yW - dW * (v / hd) * (v / hd);
    const open = W >= 6.6, ow = open ? (W - 2.5) / 3 : Math.max(1.5, W * .3), bw = open ? ow : (W - ow - 2.3) / 2, cs = [-(ow / 2 + .55 + bw / 2), 0, ow / 2 + .55 + bw / 2], ws = [bw, ow, bw], hs = py + hwall * .36, us = [-hw];
    for (let i = 0; i < 3; i++) { us.push(cs[i] - ws[i] / 2 - 1e-4); for (let j = 0; j <= 12; j++) us.push(cs[i] - ws[i] / 2 + ws[i] * j / 12); us.push(cs[i] + ws[i] / 2 + 1e-4); } us.push(hw);
    const arch = cs.map((c, i) => archLine(hs, ws[i] * .52, ws[i] / 2, .45, 3, .11)), bot = u => { for (let i = 0; i < 3; i++) if (Math.abs(u - cs[i]) <= ws[i] / 2) return arch[i](u - cs[i]); return py; }, aT = hs + Math.max(ow, bw) * .52;
    slab(Ms, 0, zF, 0, us, bot, topS, t, C, dk(C, .2)); slab(Ms, 0, zBk, PI, span(-hw, hw, 6), () => py, topS, t, C); for (const f of [-1, 1]) slab(Ms, f * hw, cz, f * PI / 2, span(-hd, hd, 6), () => py, topE, t, C);
    k.block(0, zBk + t / 2, W, t, py, py + 20); for (const f of [-1, 1]) { k.block(f * (hw - t / 2), cz, t, Dz, py, py + 20); k.block(f * (cs[2] + bw / 2 + hw) / 2, zF - t / 2, hw - cs[2] - bw / 2, t, py, py + 20); k.block(f * (ow / 2 + .275), zF - t / 2, .55, t, py, py + 20);
      if (!open) { Ms.box(f * cs[2], py, zF - .2, bw + .1, aT - py + .1, .1, dk(C, .3)); k.block(f * cs[2], zF - t / 2, bw, t, py, py + 20); }
      Ms.box(f * (ow / 2 + .275), py, zF + .04, .7, .3, .12, L); Ms.box(f * (ow / 2 + .275), hs - .2, zF + .04, .7, .16, .12, L); for (const e of [-1, 1]) Ms.box(f * (hw - .22), py, cz + e * (hd - .22) + (e > 0 ? .06 : -.06), .5, (jor ? yW - dJ : yW - dW) - py, .5, PL); }
    for (const [yy, sz] of [[aT + .28, .36], [aT + .86, .3]]) if (yy + sz < yW - (jor ? dJ : dW) - .5) { plaques(Ms, 0, zF, 0, -hw + .6, hw - .6, () => yy, sz, PL); Ms.box(0, yy - .1, zF + .03, W - .9, .06, .06, L); }
    for (const f of [-1, 1]) { const at = frame(f * hw, cz, f * PI / 2); for (const yy of [py + hwall * .3, py + hwall * .62]) { plaques(Ms, f * hw, cz, f * PI / 2, -hd + .7, hd - .7, () => yy, .4, PL, .2); const [bx, bz] = at(0, .03); Ms.box(bx, yy - .12, bz, Dz - 1.2, .06, .06, L, f * PI / 2); } }
    for (const d of [.16, .4]) { slab(Ms, 0, zF + .05, 0, span(-hw - .04, hw + .04, 8), u => topS(u) - d - .12, u => topS(u) - d, .06, L); for (const f of [-1, 1]) slab(Ms, f * (hw + .05), cz, f * PI / 2, span(-hd - .04, hd + .04, 8), v => topE(v) - d - .12, v => topE(v) - d, .06, L); }
    // the porch and the wall of the sanctum behind it
    const zs = zF - t - pd; hc = Math.min(yW - dW - .5, aT + .5) - py; Ms.quad([-hw + t, py + hc, zs], [hw - t, py + hc, zs], [hw - t, py + hc, zF - t], [-hw + t, py + hc, zF - t], dk(C, .3)); Ms.box(0, py + .012, (zs + zF) / 2, W - t * 2, .03, pd + t, dk(PV, .1));
    sanctum(Q, k, 0, py, zs, W - t * 2, hc, t, dw, dh, wash ? C : lt(C, .06), Sv, 1.4); k.light(0, py + hc - .5, zs + pd * .6, '#ffd09a', 14, W + 4); standLamp(Q, -dw * .9 - .2, py, zs + .4); standLamp(Q, dw * .9 + .2, py, zs + .4); if (Sv) k.light(0, py + dh * .8, zs - .5, '#ffb050', 7, 5);
    if (jor) {
      // two hut-shaped halls side by side, the front one the porch, with a small turret between their ridges (jor-bangla); or a single such hall
      // (do-chala), with three small pots along its ridge
      const one = form === 'do', hd2 = one ? hd : hd / 2, Hr = hd2 * (one ? .72 : .82), v0 = hd2 / (hd2 + .3), yE = yW - Hr * (1 - Math.pow(v0, 1.7)), dR = dJ * ((hw + .35) / hw) ** 2;
      for (const f of one ? [0] : [-1, 1]) { doChala(Q.D, 0, yE, cz + f * hd2, hw + .35, hd2 + .3, Hr, dR, 1.7, RC, dk(RC, .1), L); for (const e of [-1, 1]) slab(Ms, e * hw, cz + f * hd2, e * PI / 2, span(-hd2, hd2, 10), () => yW - dJ - .3, v => yE + Hr * (1 - Math.pow(Math.abs(v / (hd2 + .3)), 1.7)) - dJ - .03, t, C); }
      if (one) { top = kalasha(Q.G, 0, yE + Hr - .06, cz, W * .1); for (const e of [-1, 1]) kalasha(Q.G, e * hw * .62, yE + Hr - dR * .36 - .06, cz, W * .065, GOLD, 1); }
      else { Ms.box(0, yW - .2, cz, W * .34, Hr + .4, W * .34, C); top = ratna(Q, 0, yE + Hr - dR * .05 + .1, cz, W * .3, W * .42, C, RC, L); }
    } else if (ratnaT) {
      // a low curved roof, and the pinnacles: one in the middle, four at the corners, and in the largest four more on an upper storey
      const r0 = chalaOn(Q.D, 0, yW, cz, hw, dW, .3, W * .1, 1.5, RC, 0, dk(RC, .08), L), yR = yW - dW - .1, cw = W * .19, ch = W * .44, co = hw - cw * .72;
      if (form !== 'eka') for (const e of [-1, 1]) for (const f of [-1, 1]) ratna(Q, e * co, yR, cz + f * co, cw, ch, C, RC, L);
      if (form === 'nava') { const h2 = W * .3, w2 = W * .56, y2 = yW + W * .04, yW2 = y2 + h2, d2 = w2 * .045; bowWalls(Ms, 0, y2, cz, w2 / 2, yW2, d2, .2, C); for (const [ry, sx, sz] of [[0, 0, 1], [PI / 2, 1, 0], [PI, 0, -1], [-PI / 2, -1, 0]]) { for (const c of [-w2 * .27, 0, w2 * .27]) { const at = frame(sx * w2 / 2, cz + sz * w2 / 2, ry), [bx, bz] = at(c, .02); Ms.box(bx, y2 + h2 * .12, bz, w2 * .2, h2 * .46, .05, dk(C, .34), ry); } }
        chalaOn(Q.D, 0, yW2, cz, w2 / 2, d2, .26, W * .06, 1.5, RC, 0, dk(RC, .08), L); const c2 = w2 / 2 - W * .1; for (const e of [-1, 1]) for (const f of [-1, 1]) ratna(Q, e * c2, yW2 - d2 - .08, cz + f * c2, W * .135, W * .32, C, RC, L); Ms.box(0, yW2 - .1, cz, W * .3, W * .1, W * .3, C); top = ratna(Q, 0, yW2 + W * .04, cz, W * .25, W * .58, C, RC, L); }
      else { Ms.box(0, yW - .1, cz, W * .44, W * .16 + .1, W * .44, C); Ms.box(0, yW + W * .16, cz, W * .5, .14, W * .5, L); top = ratna(Q, 0, yW + W * .16 + .14, cz, W * (form === 'eka' ? .42 : .36), W * (form === 'eka' ? .9 : .8), C, RC, L); }
    } else {
      // one curved roof (char-chala), or a second smaller one upon it (at-chala)
      if (form === 'char') { const r = chalaOn(Q.D, 0, yW, cz, hw, dW, .4, W * .56, 1.7, RC, 0, dk(RC, .08), L); top = kalasha(Q.G, 0, r.top - .06, cz, W * .1); }
      else { const r1 = chalaOn(Q.D, 0, yW, cz, hw, dW, .4, W * .52, 1.7, RC, .5, dk(RC, .08), L), h2 = r1.hw + .04, yb = r1.top - r1.droop - .15, yW2 = r1.top + W * .17, d2 = h2 * .14; bowWalls(Ms, 0, yb, cz, h2, yW2, d2, .2, C); for (const [ry, sx, sz] of [[0, 0, 1], [PI / 2, 1, 0], [PI, 0, -1], [-PI / 2, -1, 0]]) Ms.box(sx * (h2 + .01), r1.top + .05, cz + sz * (h2 + .01), h2 * .7, W * .09, .05, dk(C, .34), ry);
        const r2 = chalaOn(Q.D, 0, yW2, cz, h2, d2, .26, h2 * 1.15, 1.7, RC, 0, dk(RC, .08), L); top = kalasha(Q.G, 0, r2.top - .06, cz, W * .1); }
    }
  }
  // in the court: a tulsi pedestal, the bull of a Shiva temple, a small festival platform for the better-known temples, benches and lamps
  tulsi(Q, k, g, -sd * (hw + 2.6), z0 + run + 1.5, wash ? C : L); if (Sv) bull(Ms, k, 0, 0, z0 + run + 3.4 + s, .55 + s * .25, '#6d6a66');
  if (s > .5) { const mx = -sd * (cx - 3.4), mz = zB + 3.6, mw = 3 + s; Mw.box(mx, 0, mz, mw + .8, 1.1, mw + .8, D); Ms.box(mx, 1.1, mz, mw + 1, .12, mw + 1, L); for (const e of [-1, 1]) for (const f of [-1, 1]) Ms.box(mx + e * (mw / 2 - .25), 1.22, mz + f * (mw / 2 - .25), .5, 2.2, .5, C);
    for (const [ry, sx, sz] of [[0, 0, 1], [PI / 2, 1, 0], [PI, 0, -1], [-PI / 2, -1, 0]]) { const hwa = mw / 2 - .5, f = archLine(1.22 + 1.5, .6, hwa, .45, 3, .12); slab(Ms, mx + sx * (mw / 2 - .05), mz + sz * (mw / 2 - .05), ry, span(-hwa, hwa, 12), f, () => 3.42 + .3, .4, C); }
    const r = chalaOn(Q.D, mx, 3.72, mz, mw / 2, mw * .05, .3, mw * .16, 1.5, RC, 0, RC, L); ratna(Q, mx, 3.6, mz, mw * .34, mw * .6, C, RC, L); k.block(mx, mz, mw + .8, mw + .8, 0, 6); }
  g.bench(-sd * (cx - 1.2), cz + 2, sd * PI / 2).bench(-sd * (cx - 1.2), cz + 6.2, sd * PI / 2).lampPost(sd * (hw + 3), zG + 1.2, 4.2, { light: 1 }).lampPost(-sd * (cx - .8), zB + .8);
  // the row of small matching shrines beside the court, and the pond behind them
  const n = few ? nRow : 2 + Math.round(s * 4), sw = 2.5 + s * .5, gap = sw + .9, rx = sd * (cx + sw / 2 + .2), rz0 = zG - 3 - sw / 2, rl = (n - 1) * gap + sw + 1; Mw.box(rx, 0, rz0 - (n - 1) * gap / 2, sw + 1.4, .4, rl, D); g.pave(rx, rz0 - (n - 1) * gap / 2, sw + 2.2, rl + .8, PV); k.block(rx, rz0 - (n - 1) * gap / 2, sw + 1.4, rl, 0, .4);
  for (let i = 0; i < n; i++) chalaShrine(Q, k, rx, .4, rz0 - i * gap, sw, C, RC, L, -sd * PI / 2);
  const lr = 9 + 6 * s, lx = ponded ? sd * (cx + sw + 2.4 + lr + 3) : sd * (cx + sw + 10.5), lz = rz0 - (n - 1) * gap / 2 - 1;
  if (ponded) { g.lake(lx, lz, lr, { shore: 2.4, reeds: 16, lilies: 9 + Math.round(s * 8) }); bankTrees(g, 6, i => { const a = (i - 2.5) * .42; return [lx + sd * Math.cos(a) * (lr + 3.6), lz + Math.sin(a) * (lr + 3.6)]; }); }
  else villageTree(Q, k, g, lx, lz, wash ? C : D, earth);
  // the way in
  const H = top, [sx, sz] = threeQuarter(0, cz, H, -sd, turn, form === 'deul' ? 1.2 : 1.5, 5), dl = Math.hypot(sx, sz - zG);
  g.path([[sx + sx / dl * 9, sz + (sz - zG) / dl * 9], [0, zG + .5], [0, z0 + run + .2]], 2.6 + s).path([[sd * (hw + 1.5), zG - 2.4], [rx - sd * (sw / 2 + 1.6), zG - 2.4], [rx - sd * (sw / 2 + 1.6), rz0 - (n - 1) * gap - 1]], 2);
  if (s > .5) for (let i = 0; i < 3; i++) stall(Q, k, g, sd * (5 + s * 2), zG + 4 + i * 3.4, -sd, i + 1);
  const sea = set.coast && set.seaKm <= .7; if (sea) g.sea(zB - 22 - 6 * s);
  flush(k, Q);
  g.trees(sea ? 0 : 10 + Math.round(s * 8), 5, 24 + 8 * s, { z: zB - 13 - 5 * s }).trees(18 + Math.round(s * 12), cx + 6, R - 2).scatter('bush', 16, cx + 2, R - 4).scatter(['grass', 'flower'], 18, cx + 1, R - 6).scatter('bush', ponded ? 8 : 0, lr + 2.6, lr + 6, { x: lx, z: lz }).birds(5, { z: cz, y: top + 6 });
  const names = { at: 'With a second, smaller roof of the same shape on top, the form is called at-chala, the eight-roofed.', char: 'A single roof of four such curved faces is called char-chala.', jor: 'Two such hut-shaped halls joined side by side are called jor-bangla.', do: 'A single hall under one such roof of two curved faces, as drawn here, is called do-chala or ek-bangla.', deul: 'Some old temples of Bengal are tall brick towers with a curved outline instead, called deul, as this one is drawn.' };
  const what = names[form] || 'Another form, drawn here, is a square block with a curved cornice, crowned by one, five or nine pinnacles called ratnas.', shut = Sv && form !== 'deul' ? 'A temple of Shiva usually has a linga in the sanctum.' : 'The doors of the sanctum are shut in this model: the map does not know what stands behind the real ones.';
  return {
    R, ground: set.ground, label: 'Bengal temple', note: rn === 2 ? BESIDE_RUINS : null,
    ...g.stops([g.at(-sd * 1, z0 + run + 5.5 + s * 3, 0, cz, H * .42), n > 3 ? g.at(rx - sd * (sw / 2 + 3.4), rz0 + 1.2, rx - sd * .5, rz0 - (n - 1) * gap, 2.6) : g.at(rx - sd * (sw / 2 + 5.4), rz0 + 3.4, rx, rz0 - (n - 1) * gap * .6, 2.4), form === 'deul' ? g.at(sd * (hw + 4.5), zF + 3.5, 0, cz, H * .5) : [0, z0 + run + 1, 0, py + 1.9, zF - t - pd], ponded ? g.at(lx + sd * (lr + 1.3), lz + lr * .25, 0, cz, H * .4) : treeStop(g, lx, lz, sd)], g.at(sx, sz, sd * (1 + s), cz + 1, H * .42)),
    see: g.tell(['The front', ['The small shrines', 'Beside a larger temple in Bengal there is often a row of small matching shrines, each under its own curved roof. They are often shrines of Shiva. Their doors are shut in this model.'],
      [form === 'deul' ? 'The tower' : 'The porch', 'A Bengal temple is usually built of brick, because the delta has little stone, and its walls are often faced with rows of small terracotta panels. The front often opens through three arches into a narrow porch before the sanctum. The usual roof copies the bamboo and thatch hut of the village, with eaves that droop towards the corners. ' + what + ' ' + shut],
      ponded ? ['The pond', 'Temples in Bengal often stand beside a pond with steps down to the water. Coconut palms and bananas usually grow on its banks. The pond is drawn here as a plain round sheet of water; a real one has a shape of its own.']
        : ['The tree', TREE_TEXT + 'Many temples of Bengal also stand beside a pond; this model has none.']])
  };
}

// =====================================================================================================================================
// Assam and the north-east: a many-sided shrine under a tall beehive dome of brick and plaster, a long low hall roofed like a curved
// hut before it, a gate under a small curved roof, a big pond. A namghar, the prayer hall of the Vaishnava villages, is one long hall
// under a plain pitched roof with a small room at its far end.
// =====================================================================================================================================
// the shrine: a ribbed many-sided wall hb high with mouldings, and the dome hd high that draws in to a ribbed disc and a pot
function beehive(Q, x, y, z, r, hb, hd, C, o = {}) {
  const L = o.trim || lt(C, .12), D = dk(C, .18), sc = t => Math.pow(1 - Math.pow(t, 2.4), .6), n = 9, tm = .93;
  const prof = [[0, 1.14], [.3, 1.14], [.3, 1.07], [.55, 1.07], [.55, 1], [hb * .52, 1], [hb * .52, 1.04], [hb * .52 + .18, 1.04], [hb * .52 + .18, 1], [hb - .42, 1], [hb - .42, 1.1], [hb - .2, 1.1], [hb - .2, 1.03], [hb, 1.03]], pc = [L, D, C, D, C, L, L, D, C, L, L, D, D];
  for (let i = 1; i <= n; i++) { const t = i / n * tm; prof.push([hb + t * hd, sc(t) * 1.02]); }
  loft(o.M || Q.W, x, y, z, gear(8, .08), prof.map(([h, s]) => [h, s * r]), j => j < 13 ? pc[j] : (j - 13) % 2 ? lt(C, .06) : C, L);
  // a slim turret under its own small dome against each diagonal of the larger shrines
  if (o.turrets) for (const e of [-1, 1]) for (const f of [-1, 1]) { const tx = x + e * r * .76, tz = z + f * r * .76, q = r * .26; loft(Q.S, tx, y, tz, poly(8, PI / 8), [[0, q], [hb * .9, q], [hb * .9, q * 1.15], [hb * .9 + .14, q * 1.15], [hb * .9 + .14, q], [hb * .9 + q * .8, q * .86], [hb * .9 + q * 1.5, q * .5], [hb * .9 + q * 1.9, q * .12]], j => [C, L, L, D, C, C, C][j], C); kalasha(Q.G, tx, y + hb * .9 + q * 1.85, tz, q * .55, GOLD, 1); }
  return crown(Q.S, Q.G, x, y + hb + tm * hd, z, r * sc(tm) * 1.07, C, { c2: L, pot: o.pot || .7 });
}
function assam(k, p, g) {
  const rn = ruinOf(g); if (rn === 1) return ruined(k, p, g, 'assam');
  const st = g.style, set = g.set, s = g.size, sd = g.chance(.5) ? 1 : -1, look = g.ri(0, 3), rc = g.ri(0, 2), Sv = shiva(g), hilly = onHill(g), Q = meshes(), Ms = Q.S, Mw = Q.W;
  const nam = g.named('namghar', 'bornamghar', 'namghor', 'satra', 'sattra', 'xatra') || g.opens('namghar', 'satra', 'sattra'), linga = Sv && !nam;
  const few = s < .3, vW = g.rg(.9, 1.14), vH = g.rg(.88, 1.15), vL = g.rg(.88, 1.14), ponded = !few || g.chance(.67);   // small temples differ a little in their proportions, and one in three has no pond
  // brick under plaster: whitewash, a warm pink, pale ochre, or old bare brick; the roof of the hall thatch-coloured, red or grey
  const C = [mix(st.plaster, '#f4efe2', .5), '#e8cfc0', '#e7d6a6', mix('#b27863', st.stone, .3)][look], L = look === 3 ? st.plaster : mix(st.roof, '#8e3f33', .5), D = dk(C, .2), RC = [st.roof, '#b39a62', '#868c90'][rc], PV = st.pave, earth = mix(set.ground, '#a98b63', .5), WALL = mix(C, st.stone, .5);
  const r = (2.4 + 2.1 * s) * vW, Wh = nam ? 7 + 3 * s : 5 + 2.6 * s, Lh = (nam ? 13 + 8 * s : 7.5 + 6 * s) * vL, hh = 2.8 + .6 * s, t = .45, py = hilly ? 1.4 + Math.min(2, set.slope * 6) : .5 + .4 * s, run = py * 1.55, dw = 1.7 + .4 * s, dh = 2.2 + .3 * s, wm = Wh * .56, hb = hh + .6 + s * 1.2, hd = r * 2.5 * vH;
  const z0 = 6 + 9 * s, zf = z0 - 1.4, hz = zf - Lh / 2, zb = zf - Lh, zi = zb + t, cz = nam ? zb - wm / 2 + .2 : zi - 1.5 - r * 1.14 - .05, back = nam ? cz - wm / 2 : cz - r * 1.14, zpb = back - 1.2, pw = Math.max(Wh, nam ? wm : r * 2.3) + 2.8;
  const gz = z0 + run + (nam ? 5 + 2 * s : 7 + 4 * s), Cw = pw + (nam ? 7 + 3 * s : 10 + 6 * s), cx = Cw / 2, Cz0 = zpb - 4 - 2 * s, gw = 2.8 + s, R = Math.round(58 + 26 * s);
  // the court, its low wall, and the gate under a small curved roof
  g.pave(0, (Cz0 + gz) / 2, Cw - .5, gz - Cz0 - .5, PV).patch(0, gz + 6.5, 14 + 8 * s, 12 + 4 * s, earth, 'ground');
  const gh = 2.5 + s * .5; for (const f of [-1, 1]) { const px = f * (gw / 2 + .55); Mw.box(px, 0, gz, 1.1, gh, 1.3, C); Ms.box(px, 0, gz, 1.3, .28, 1.5, L); Ms.box(px, gh - .16, gz, 1.3, .16, 1.5, L); k.block(px, gz, 1.1, 1.3, 0, gh + 1.5); }
  Ms.box(0, gh, gz, gw + 2.5, .3, 1.1, L); doChala(Q.D, 0, gh + .22, gz, gw / 2 + 1.75, 1.15, .62, .3, 1.7, RC, dk(RC, .1), L); kalasha(Q.G, 0, gh + .78, gz, .28, GOLD, 1);
  // the platform and its steps
  Mw.box(0, 0, (z0 + zpb) / 2, pw, py, z0 - zpb, D); Ms.box(0, py - .15, (z0 + zpb) / 2, pw + .26, .13, z0 - zpb + .26, L); k.block(0, (z0 + zpb) / 2, pw, z0 - zpb, 0, py); k.floor(0, (z0 + zpb) / 2, pw, z0 - zpb, py); g.steps(0, z0 + run, Math.min(pw - 1, dw + 2.4 + s * 2), 0, py, 'S', L);
  // the long hall: its roof is curved like a hut of bamboo and thatch (in a namghar a plain pitched roof), with the ridge along the way in
  const Hr = Wh * (nam ? .3 : .36), dr = nam ? 0 : Lh * .03, pp = nam ? 1 : 1.7, ov = .55, hl = Lh / 2 + ov, hdr = Wh / 2 + ov, v0 = (Wh / 2) / hdr, uW = (Lh / 2) / hl, yE = py + hh - Hr * (1 - Math.pow(v0, pp)) + dr * uW * uW + .02;
  cell(Mw, k, 0, py, hz, Wh, Lh, hh, t, C, { dw, dh, back: false, fl: dk(PV, .12), ceil: dk(C, .28) }); doChala(Q.D, 0, yE, hz, hl, hdr, Hr, dr, pp, RC, dk(RC, .1), L, 1);
  for (const f of [-1, 1]) { if (dr) slab(Ms, f * Wh / 2, hz, f * PI / 2, span(-Lh / 2, Lh / 2, 8), () => py + hh - .02, u => py + hh + dr * uW * uW * (1 - (u / (Lh / 2)) ** 2), t * .7, C);
    slab(Ms, 0, hz + f * Lh / 2, f > 0 ? 0 : PI, span(-Wh / 2, Wh / 2, 10), () => py + hh - .02, v => yE + Hr * (1 - Math.pow(Math.abs(v / hdr), pp)) - dr * uW * uW - .03, t * .7, C);
    Ms.box(f * (Wh / 2 + .03), py, hz, .1, .34, Lh + .1, L); Ms.box(f * (Wh / 2 + .03), py + hh - .2, hz, .12, .2, Lh + .1, L);
    for (let i = 0, nw = Math.max(2, Math.floor(Lh / 2.7)); i < nw; i++) { const wz = hz - Lh / 2 + (i + .5) * Lh / nw, wx = f * (Wh / 2 + .02); Ms.box(wx, py + 1, wz, .08, 1.25, .9, DARK); Ms.box(wx + f * .02, py + .88, wz, .14, .12, 1.2, L); Ms.box(wx + f * .02, py + 2.25, wz, .14, .12, 1.2, L); Ms.box(wx + f * .03, py + 1, wz, .06, 1.25, .07, L);
      // seen from inside: an opening with upright bars in a wooden frame, the green of the trees below and the sky above
      const ix = f * (Wh / 2 - t - .015); Q.F.box(ix, py + 1.02, wz, .03, .46, .86, g.white('#86a777', .7)); Q.F.box(ix, py + 1.48, wz, .03, .74, .86, '#cfe3f0');
      for (let b = -1.5; b < 2; b++) Ms.box(ix - f * .035, py + 1, wz + b * .19, .035, 1.25, .035, DARK); Ms.box(ix - f * .04, py + .9, wz, .16, .12, 1.14, WOOD); Ms.box(ix - f * .04, py + 2.2, wz, .12, .1, 1.1, WOOD); for (const e of [-1, 1]) Ms.box(ix - f * .04, py + 1, wz + e * .48, .12, 1.22, .1, WOOD); }
    Ms.box(f * (dw / 2 + .16), py, zf + .05, .32, dh + .1, .14, L); }
  const fa = archLine(py + dh + .1, dw * .34, dw / 2 + .32, .3); slab(Ms, 0, zf + .1, 0, span(-dw / 2 - .32, dw / 2 + .32, 12), fa, u => fa(u) + .2, .12, L);
  if (nam) for (let i = 1, np = Math.max(2, Math.round(Lh / 4)); i < np; i++) for (const f of [-1, 1]) { Ms.post(f * Wh * .26, py, zf - Lh * i / np, .13, hh - .12, lt(C, .08), .12, 8); k.block(f * Wh * .26, zf - Lh * i / np, .3, .3, py, py + hh); }
  sanctum(Q, k, 0, py, zi, Wh - t * 2, hh - .12, t, dw * .8, dh * .92, C, linga, 1.5); k.light(0, py + hh - .7, hz, '#ffd09a', 20, Lh + 4); standLamp(Q, -dw * .8 - .3, py, zi + .45); standLamp(Q, dw * .8 + .3, py, zi + .45); bell(Ms, 0, py + hh - .12, zf - 1.2, 1.2); if (linga) k.light(0, py + dh * .8, zi - .5, '#ffb050', 7, 5);
  let top;
  if (nam) {
    // the small room at the far end of a namghar, under a stepped roof and a small dome: its door is shut, and no image is shown
    const mh = hh + .9; Mw.box(0, py, cz, wm, mh, wm, C); Ms.box(0, py + mh - .2, cz, wm + .16, .2, wm + .16, L); k.block(0, cz, wm, wm, py, py + 12); const r1 = chalaOn(Q.D, 0, py + mh, cz, wm / 2, 0, .45, wm * .42, 1.3, RC, .5, dk(RC, .1), L), q = r1.hw * .92;
    Ms.box(0, r1.top - .1, cz, r1.hw * 2 + .1, .55, r1.hw * 2 + .1, C); Ms.lathe(0, r1.top + .45, cz, [[q, 0], [q * 1.05, q * .2], [q * .92, q * .6], [q * .56, q * .95], [q * .14, q * 1.12]], 12, lt(C, .05)); top = kalasha(Q.G, 0, r1.top + .45 + q * 1.08, cz, q * .5);
  } else {
    const nk = dw + 2; shell(Mw, -nk / 2, nk / 2, py, py + hh * .96, cz, zb, C); k.block(0, (cz + zb) / 2, nk, zb - cz, py, py + hh); top = beehive(Q, 0, py, cz, r, hb, hd, C, { trim: L, turrets: s > .4, pot: s > .6 ? .95 : .7 }); k.block(0, cz, r * 2.2, r * 2.2, py, py + 40);
  }
  // where the visitor starts decides where the low wall of the court opens: at the gate, and at a side gate when the start lies beside the court
  const H = top, Hv = Math.max(H, Lh * .55), zc = (hz + cz) / 2, jz = gz + 3.2, [sx, sz, pts, side] = approach(zc, Hv, -sd, .9 - .3 * s, 1.35, 4, cx, gz, 4.5, Cz0), wh = .7 + .3 * s;
  compound(Mw, k, 0, (Cz0 + gz) / 2, Cw, gz - Cz0, wh, .5, WALL, gw + 2.2, side === null ? {} : { [sd > 0 ? 'W' : 'E']: [side, 2.6] });
  if (side !== null) for (const e of [-1, 1]) { Mw.box(-sd * cx, 0, side + e * 1.6, .7, wh + .5, .7, C); Ms.box(-sd * cx, wh + .5, side + e * 1.6, .88, .12, .88, L); k.block(-sd * cx, side + e * 1.6, .7, .7, 0, wh + .7); }
  // in the court
  tulsi(Q, k, g, -sd * (pw / 2 + 2.2), z0 + run + 1.2, C); if (linga) bull(Ms, k, 0, 0, z0 + run + 2.8 + s, .55 + s * .25, '#77736d'); treeSeat(Mw, k, g, sd * (cx - 3.4), gz - 3.6, 1.4, WALL);
  g.bench(-sd * (cx - 1.2), side === null ? hz : side + (side + 5 < gz ? 3.4 : -3.4), sd * PI / 2).bench(sd * (cx - 1.2), hz - 3, -sd * PI / 2).lampPost(sd * (gw / 2 + 2.8), gz + 1.4, 4.2, { light: 1 }).lampPost(-sd * (gw / 2 + 2.2), gz + 9 + 3 * s);
  // the pond, with palms on its far bank
  const lr = 10 + 7 * s, lx = ponded ? sd * (cx + 5 + lr + 2.4) : sd * (cx + 9.5), lz = (hz + cz) / 2;
  if (ponded) { g.lake(lx, lz, lr, { shore: 2.4, reeds: 16, lilies: 8 + Math.round(s * 8) }); bankTrees(g, 6, i => { const a = (i - 2.5) * .42; return [lx + sd * Math.cos(a) * (lr + 3.6), lz + Math.sin(a) * (lr + 3.6)]; }); }
  else villageTree(Q, k, g, lx, lz, WALL, earth);
  // the way in
  g.keep(sx * .62, zc + (sz - zc) * .62, 6).path(pts, 2.6 + s).path([[0, side === null ? jz : gz + .4], [0, gz + 13 + 5 * s]], 2.4 + s).path([[sd * (gw / 2 + 1), gz + 2.6], [sd * (cx + 2.6), gz + 2.6], [sd * (cx + 2.6), lz + 2]], 2.2);
  if (s > .55) for (let i = 0; i < 3; i++) stall(Q, k, g, sd * (5.2 + s * 2), gz + 6.5 + i * 3.4, -sd, i + 2);
  flush(k, Q);
  g.trees(10 + Math.round(s * 8), 5, 24 + 8 * s, { z: Cz0 - 13 - 5 * s }).trees(28 + Math.round(s * 14), cx + 5, R - 2).scatter('bush', 22, cx + 2, R - 4).scatter(['grass', 'flower'], 18, cx + 1, R - 6).scatter('bush', ponded ? 8 : 0, lr + 2.6, lr + 6, { x: lx, z: lz }).birds(5, { z: cz, y: top + 6 });
  const shut = linga ? 'A temple of Shiva usually has a linga in the sanctum, and a stone Nandi, the sacred bull, that faces it from outside.' : 'The doors of the sanctum are shut in this model: the map does not know what stands behind the real ones.';
  return {
    R, ground: set.ground, label: nam ? 'prayer hall of Assam' : 'temple of Assam', note: [p.st && p.st !== 'Assam' ? 'This map has no separate model yet of the temples of this state: the form usual in Assam is shown.' : '', rn === 2 ? BESIDE_RUINS : ''].filter(Boolean).join(' ') || null,
    ...g.stops([g.at(-sd, gz + 9 + s * 2, 0, hz, H * .36), g.at(sd * (cx - 1.8), Cz0 + 2, 0, cz, nam ? 3.4 : H * .5), [0, hz + Lh * .22, 0, py + 1.5, zi], ponded ? g.at(lx + sd * (lr + 1.3), lz + lr * .25, 0, (hz + cz) / 2, H * .36) : treeStop(g, lx, lz, sd)], g.at(sx, sz, sd * (1 + s), (hz + cz) / 2 + 1.5, H * .4)),
    see: g.tell(['The gate',
      nam ? ['The small room', 'At the far end of a namghar there is usually a small room, the manikut, where the holy book is kept under a roof of its own. Its door is shut in this model.']
        : ['The dome', 'In Assam the shrine is often roofed with a tall dome shaped like a beehive, usually many-sided and ribbed, built of brick and plaster. It usually ends in a ribbed disc and a pot, which on the best-known temples is often gilded.'],
      ['The hall', nam ? 'A namghar is the prayer hall of a Vaishnava village in Assam: one long hall under a single big roof, where people usually sit on the floor to sing and pray. As a rule no image is worshipped in it.'
        : 'In front of the shrine there is usually a long, low hall whose roof is curved like a village hut of bamboo and thatch, with the ridge highest in the middle. ' + shut],
      ponded ? ['The pond', 'Large ponds were often dug beside the temples and prayer halls of Assam, and betel palms and bananas usually grow round them. The pond is drawn here as a plain round sheet of water; a real one has a shape of its own.']
        : ['The tree', TREE_TEXT + 'Many temples and prayer halls of Assam also have a large pond close by; this model has none.']])
  };
}

// =====================================================================================================================================
// The Himalaya: a tower of grey stone with a curved spire under a wooden canopy, or a timber temple under one to three tiers of steep
// roofs on carved posts; small stone shrines beside it, a rough stone court behind a gate hung with bells, deodar or pine around,
// snow in winter (g.snow changes colours only).
// =====================================================================================================================================
// a steep roof all round a square: from half-width e0 at the eave (height y) in to e1 at y + h, hollow in outline like a tent
const pent = (M, x, y, z, e0, e1, h, c, c2) => loft(M, x, y, z, SQUARE, [[0, e0], [h * .3, e0 - (e0 - e1) * .42], [h * .64, e0 - (e0 - e1) * .76], [h, e1]], j => j % 2 ? c2 : c);
const pentT = f => f <= .42 ? f / .42 * .3 : f <= .76 ? f - .12 : .64 + (f - .76) * 1.5;   // how far up such a roof its width has drawn in by the fraction f
// the wooden canopy over the ribbed disc of a hill spire: a square frame and a steep roof of planks with a pot on top. Returns the height of the tip.
function canopy(Q, x, y, z, r, RC, RC2, TB) {
  const e = r * 1.42, h = r * 1.3; Q.S.box(x, y - .12, z, e * 1.8, .16, e * 1.8, TB); loft(Q.S, x, y - .14, z, SQUARE, [[0, e * 1.01], [.16, e * 1.01]], TB);
  loft(Q.D, x, y, z, SQUARE, [[0, e], [h * .34, e * .58], [h * .7, e * .28], [h, e * .06]], j => j % 2 ? RC2 : RC); return kalasha(Q.G, x, y + h - .1, z, r * .5);
}
// The timber temple round (x, cz) on a platform py high: a cella of stone and timber, a covered walk on carved posts, one to three steep roofs. Returns the height of the tip.
function timberTemple(Q, k, x, py, cz, s, C, TB, RC, RC2, open, dw, dh, tiers) {
  const Ms = Q.S, Mw = Q.W, a = 1.8 + 1.1 * s, vd = 1.4 + .5 * s, t = .4, e0 = a + vd + .55, yv = py + 2.4 + .2 * s, vp = a + vd - .15, L = mix(TB, '#a8845c', .5), TF = mix(TB, '#84603f', .5);
  const a2 = a * .72, e1 = tiers > 1 ? a2 + .1 : 0, h1 = tiers > 1 ? (e0 - e1) * .9 : e0 * 1.02, hw = yv - py + h1 * pentT((e0 - a) / (e0 - e1)) - .05;
  // the cella: side and back walls of stone with beams of timber laid between the courses, the front all of carved wood
  sanctum(Q, k, x, py, cz + a, a * 2, hw, t, dw, dh, TF, open, 1.5); shell(Mw, x - a, x + a, py, py + hw, cz - a, cz + a - t, C); Mw.quad([x + a, py, cz - a], [x - a, py, cz - a], [x - a, py + hw, cz - a], [x + a, py + hw, cz - a], C); k.block(x, cz - t / 2, a * 2, a * 2 - t, py, py + 30);
  for (let yy = py + .45; yy < py + hw - .25; yy += .66) { for (const e of [-1, 1]) Ms.box(x + e * (a + .012), yy, cz - t / 2, .05, .16, a * 2 - t + .05, TB); Ms.box(x, yy, cz - a - .012, a * 2 + .05, .16, .05, TB); }
  const fw = Math.max(.16, dw * .14); for (const e of [-1, 1]) { Ms.box(x + e * (dw / 2 + fw * 2.9), py, cz + a + .08, .26, dh + fw * 2.4, .16, TB); Ms.box(x + e * (a - .14), py, cz + a + .05, .28, hw, .1, TB); }
  Ms.box(x, py + dh + fw * 2.1, cz + a + .1, dw + fw * 5.8 + .7, .3, .2, TB); for (let i = 0; i < 7; i++) Ms.box(x + (i - 3) * (dw + fw * 5) / 7, py + dh + fw * 2.1 + .3, cz + a + .1, .16, .14, .16, L);
  // the covered walk: carved posts, beams, and a fringe of small pendants along the eaves
  const ph = yv - py - .32; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (i % 3 === 0 || j % 3 === 0) pillar(Ms, k, x + (i - 1.5) * vp / 1.5, py, cz + (j - 1.5) * vp / 1.5, .13, ph, TB, { c2: L, turn: i % 3 === 0 && j % 3 !== 0 });
  for (const e of [-1, 1]) { Ms.box(x, yv - .32, cz + e * vp, vp * 2 + .3, .26, .24, TB); Ms.box(x + e * vp, yv - .32, cz, .24, .26, vp * 2 + .3, TB); }
  pent(Q.D, x, yv, cz, e0, e1, h1, RC, RC2); loft(Ms, x, yv - .14, cz, SQUARE, [[0, e0], [.16, e0]], TB);
  for (let q = 0, n = Math.round(e0 * 4); q < 4; q++) { const at = frame(x, cz, q * PI / 2); for (let i = 0; i < n; i++) { const [bx, bz] = at((i + .5) / n * 2 * e0 - e0, e0 - .03); Ms.box(bx, yv - .32, bz, .07, .18, .07, i % 2 ? L : TB, q * PI / 2); } }
  // the upper storeys: a room of timber with a band of lattice, and its own roof
  let y = yv + h1;
  if (tiers > 1) { const sh = 1.1 + .5 * s, yb = y - .12, e20 = a2 + .85 + .25 * s, a3 = a2 * .66, e21 = tiers > 2 ? a3 + .1 : 0, h2 = tiers > 2 ? (e20 - e21) * .95 : e20 * 1.08, y2 = yb + sh - .22;
    Ms.box(x, yb, cz, a2 * 2, sh, a2 * 2, TB); Ms.box(x, yb + sh * .3, cz, a2 * 2 + .07, sh * .36, a2 * 2 + .07, L); pent(Q.D, x, y2, cz, e20, e21, h2, RC, RC2); loft(Ms, x, y2 - .12, cz, SQUARE, [[0, e20], [.14, e20]], TB); y = y2 + h2;
    if (tiers > 2) { const sh3 = 1 + .3 * s, yb3 = y - .1, e30 = a3 + .75, h3 = e30 * 1.2, y3 = yb3 + sh3 - .2; Ms.box(x, yb3, cz, a3 * 2, sh3, a3 * 2, TB); Ms.box(x, yb3 + sh3 * .3, cz, a3 * 2 + .07, sh3 * .36, a3 * 2 + .07, L); pent(Q.D, x, y3, cz, e30, 0, h3, RC, RC2); loft(Ms, x, y3 - .12, cz, SQUARE, [[0, e30], [.14, e30]], TB); y = y3 + h3; } }
  return kalasha(Q.G, x, y - .12, cz, .5 + .35 * s);
}
const HILL_FORMS = [['timber', ['wooden', 'timber', 'pagoda']], ['stone', ['stone', 'rock cut', 'rockcut', 'monolithic', 'shikhara', 'shikara', 'sikhara', 'shikhar', 'sikhar', 'nagara']]];
function himalaya(k, p, g) {
  const rn = ruinOf(g); if (rn === 1) return ruined(k, p, g, 'himalaya');
  const st = g.style, set = g.set, s = g.size, sd = g.chance(.5) ? 1 : -1, look = g.ri(0, 2), pick = g.ri(0, 9), rc = g.ri(0, 1), fc = g.ri(0, 2), Sv = shiva(g), Q = meshes(), Ms = Q.S, Mw = Q.W;
  // Which of the two? The sight's own words decide first: its name, then the opening of its description, then a word tied to the temple further on.
  // Without such words the timber temple is drawn only in the conifer forests of Himachal Pradesh (more often) and Uttarakhand, and the stone tower
  // everywhere else: above the tree line, in the broadleaf foothills, in the plains at their foot, in Jammu and in the Kashmir valley.
  const high = set.flora === 'none' || set.flora === 'scrub' || set.alt > 3300, said = worded(g, HILL_FORMS), cano = set.alt >= 900;
  const few = s < .3, vW = g.rg(.92, 1.15), vH = g.rg(.9, 1.14), nRow = g.ri(1, 3), two = g.chance(.4);   // small temples differ a little: proportions, one roof or two, one to three small shrines
  const timber = said ? said === 'timber' : !high && set.flora === 'conifer' && pick < (p.st === 'Himachal Pradesh' ? 6 : p.st === 'Uttarakhand' ? 2 : 0);
  const C = [mix(st.stone, '#8d8a84', .5), '#a09886', '#7f7d7a'][look], L = lt(C, .13), D = dk(C, .2), TB = mix(st.trim, '#5b3f2a', .55), R0 = rc ? mix(st.roof, '#5c6166', .5) : '#6d5642', RC = g.white(R0, .8), RC2 = g.white(lt(R0, .1), .7), P0 = mix(st.pave, '#9a968e', .4), PV = g.white(P0, .72), WC = dk(C, .12), earth = mix(set.ground, '#8f8676', .45);
  const py = .45 + .35 * s, run = py * 1.55, z0 = 3 + 6 * s, dw = 1 + .5 * s, dh = 1.95 + .3 * s, t = .45;
  let top, cz, zi, zF, pw, zpb, hz = 0, hall = false, Wm = 0;
  if (timber) { const a = 1.8 + 1.1 * s, vd = 1.4 + .5 * s; pw = (a + vd + .25) * 2; cz = z0 - pw / 2; zpb = z0 - pw; zi = zF = cz + a; top = timberTemple(Q, k, 0, py, cz, s, C, TB, RC, RC2, Sv, dw, dh, s > .7 ? 3 : s > .22 || two ? 2 : 1); }
  else {
    // the stone temple: a porch on two pillars under a gable of slates, in the larger ones a hall under a roof of stone slabs, and the tower over the sanctum
    const W = (2.8 + 4 * s) * vW, a = W / 2, far = s > .4 ? 1.254 : 1.2, pd = 1.5 + .7 * s, vw = dw + 1.5, ph = dh + .6, yE = py + ph, m = .8, yR = yE + m * vw / 2, ex = vw / 2 + .5, zP = z0 - .4, hm = ph + m * vw / 2 + .35;
    hall = s > .5; Wm = W * 1.15 + 1.4; zF = z0 - .9 - pd; hz = zF - Wm / 2; const zb = hall ? zF - Wm : zF; zi = hall ? zb + t : zF; cz = zi - 1.5 - a * far - .05; zpb = cz - a * far - 1.1; pw = Math.max(W * far, hall ? Wm : vw) + 2.6;
    for (const e of [-1, 1]) { pillar(Ms, k, e * (vw / 2 - .24), py, zF + pd - .3, .17, ph - .3, C, { c2: L }); Ms.box(e * (vw / 2 - .24), yE - .3, zF + pd / 2 - .15, .3, .3, pd - .3, L); }
    Ms.box(0, yE - .3, zF + pd - .3, vw + .2, .3, .34, L); const zA = hall ? zF : cz + a * .9; for (const e of [-1, 1]) Q.D.quad([e * ex, yE - m * .5, zP], [e * ex, yE - m * .5, zA], [0, yR, zA], [0, yR, zP], e > 0 ? RC : RC2);
    slab(Ms, 0, zF + pd - .13, 0, span(-vw / 2 + .15, vw / 2 - .15, 4), () => yE, u => yR - .08 - m * Math.abs(u), .22, C); Ms.box(0, yE + (yR - yE) * .22, zF + pd - .1, .44, .44, .06, L); Ms.box(0, yR - .05, (zA + zP) / 2, .18, .13, zP - zA, D); bell(Ms, 0, yE - .3, zF + pd - .3, 1);
    if (hall) {
      cell(Mw, k, 0, py, hz, Wm, Wm, hm, t, C, { dw: Math.max(1.7, dw + .3), dh, back: false, fl: dk(P0, .12) }); sanctum(Q, k, 0, py, zi, Wm - t * 2, hm, t, dw, dh, C, Sv, 1.5); shell(Mw, -dw / 2 - 1.1, dw / 2 + 1.1, py, py + hm * .9, cz, zb, C); k.block(0, (cz + zb) / 2, dw + 2.2, zb - cz, py, py + hm);
      Ms.box(0, py + hm - .28, hz, Wm + .3, .28, Wm + .3, L); const [ry, rw] = pidha(Ms, 0, py + hm, hz, Wm + .6, Wm + .6, 5, .38, (Wm + .6) * .36 / 5, g.white(C, .5), g.white(L, .62)); crown(Ms, Q.G, 0, ry, hz, rw * .3, C, { c2: L, pot: .6 });
      for (const e of [-1, 1]) { Ms.box(e * (Wm / 2 + .03), py + 1.2, hz, .08, 1.1, .5, DARK); Ms.box(e * (Wm / 2 + .05), py + 1.06, hz, .14, .14, .8, L); Ms.box(e * (Wm / 2 + .05), py + 2.3, hz, .14, .14, .8, L); }
      k.light(0, py + hm - .8, hz, '#ffc98a', 20, Wm + 5); standLamp(Q, -dw * .95, py, zi + .5); standLamp(Q, dw * .95, py, zi + .5);
    } else { sanctum(Q, k, 0, py, zi, vw, ph, t, dw, dh, C, Sv, 1.5); shell(Mw, -vw / 2, vw / 2, py, yE, cz, zi - t, C); k.block(0, (cz + zi - t) / 2, vw, zi - t - cz, py, py + ph); }
    const yT = rekhaDeul(Q, 0, py, cz, a, W * .95, W * 1.7 * vH, C, { n: 5 + Math.round(s * 2), ring: s > .4 ? PANCHA : TRIRATHA, front: 0, bare: 1, plain: s < .3, top: .56 }), rA = a * .56 * 1.1;
    // in the hills a wooden canopy stands over the ribbed disc; at their foot, where little snow falls, the plain disc and pot of the plains
    if (cano) { Ms.post(0, yT, cz, rA * .62, rA * .3, D, rA * .62, 12); top = canopy(Q, 0, amalaka(Ms, 0, yT + rA * .3, cz, rA, rA * .52, L, 14), cz, rA, RC, RC2, TB); } else top = crown(Ms, Q.G, 0, yT, cz, rA, C, { c2: L, pot: .62 }); k.block(0, cz, W * far, W * far, py, py + 40);
  }
  if (Sv) k.light(0, py + dh * .8, zi - .5, '#ffb050', 7, 5);
  // the court of rough stone, its low wall, and the gate: two piers and a beam hung with bells, open to the sky
  const cx = pw / 2 + 5.4 + 3.6 * s, Cw = cx * 2, gz = z0 + run + 5.6 + 4.9 * s, Cz0 = zpb - 4 - 2 * s, gw = 2.6 + .8 * s, gh = 2.4 + .7 * s, gq = .7 + .2 * s, R = Math.round(56 + 24 * s);
  g.pave(0, (Cz0 + gz) / 2, Cw - .5, gz - Cz0 - .5, PV).patch(0, gz + 5.5, 13 + 7 * s, 10 + 3 * s, earth, 'ground'); compound(Mw, k, 0, (Cz0 + gz) / 2, Cw, gz - Cz0, .55 + .45 * s, .55, WC, gw + gq * 2);
  for (const e of [-1, 1]) { const px = e * (gw / 2 + gq / 2); Mw.box(px, 0, gz, gq, gh, gq, WC); Ms.box(px, gh, gz, gq + .22, .14, gq + .22, g.white(D, .6)); k.block(px, gz, gq, gq, 0, gh + .3); }
  Ms.box(0, gh - .3, gz, gw + .1, .2, .22, TB); for (let i = 0, n = 3 + Math.round(s * 2); i < n; i++) bell(Ms, (i - (n - 1) / 2) * gw / (n + .6), gh - .3, gz, .62);
  // the platform and its steps
  Mw.box(0, 0, (z0 + zpb) / 2, pw, py, z0 - zpb, D); Ms.box(0, py - .14, (z0 + zpb) / 2, pw + .24, .12, z0 - zpb + .24, L); k.block(0, (z0 + zpb) / 2, pw, z0 - zpb, 0, py); k.floor(0, (z0 + zpb) / 2, pw, z0 - zpb, py); g.steps(0, z0 + run, Math.min(pw - 1, dw + 2.2 + s * 2), 0, py, 'S', L);
  // small shrines of stone in a row beside it, their shut doors towards the main temple
  const ma = .72 + .3 * s, xm = pw / 2 + 2.2 + ma * 1.3, zs = Cz0 + 2.4 + ma * 1.3, sp = ma * 2.6 + 1.3, nm = Math.max(1, Math.min((few ? nRow : 2) + Math.round(s * (timber ? 2 : 4)), Math.floor((gz - 8.5 - zs) / sp) + 1)), zl = zs + (nm - 1) * sp;
  for (let i = 0; i < nm; i++) { const q = ma * (1 + .14 * ((i * 2 + 1) % 3 - 1)), mx = sd * xm, mz = zs + i * sp; Mw.box(mx, 0, mz, q * 2.5 + .5, .35, q * 2.5 + .5, D); rekhaDeul(Q, mx, .35, mz, q, q * 1.7, q * 2.9, C, { n: 4, ring: TRIRATHA, front: 1, plain: 1, door: -sd * PI / 2 });
    doors(Ms, mx - sd * q * 1.11, .35, mz, q * .7, q * 1.15, L, -sd * PI / 2, { plain: 1 }); k.block(mx, mz, q * 2.5 + .5, q * 2.5 + .5, 0, 12); }
  // in the court: a pennant on a pole, the bull of a Shiva temple, a tree on a round seat where trees grow, benches
  const fx = -sd * (pw / 2 + 1.7), fz = z0 - 1, hp = 5 + 2 * s; Ms.post(fx, 0, fz, .07, hp, '#7d6a55', .04, 6); k.flag(fx + .04, hp - .82, fz, 1.25, .68, [st.accent, '#d9482f', '#e3a02a'][fc]); k.block(fx, fz, .3, .3, 0, 3);
  if (Sv) bull(Ms, k, 0, 0, z0 + run + (timber ? 3.7 : 2.6) + s, .5 + s * .25, dk(C, .3)); if (set.alt < 1600 && !high) tulsi(Q, k, g, -sd * (pw / 2 + 2), z0 + run + 1.2, C);
  if (set.trees[0] && grows(set.trees[0], set)) treeSeat(Mw, k, g, sd * (cx - 2.7), gz - 2.9, 1.3, WC);
  g.bench(-sd * (cx - 1.2), (z0 + gz) / 2, sd * PI / 2).bench(-sd * (cx - 1.2), cz, sd * PI / 2).lampPost(sd * (gw / 2 + 2.6), gz + 1.4, 4.2, { light: 1 }).lampPost(-sd * (gw / 2 + 2), gz + 8.5 + 3 * s);
  // the way in
  const H = top, zc = timber ? cz : (zF + cz) / 2, jz = gz + 3.2, [sx, sz, pts] = approach(zc, H, -sd, timber ? .6 : .52, timber ? 1.35 : 1.45, 4.6, cx, gz, timber ? 7 : 6);
  g.keep(sx * .62, zc + (sz - zc) * .62, 6).path(pts, 2.4 + s).path([[0, jz], [0, gz + 10 + 5 * s]], 2.2 + s);
  if (s > .6) for (let i = 0; i < 3; i++) stall(Q, k, g, sd * (5 + s * 2), gz + 6.5 + i * 3.4, -sd, i + 1);
  flush(k, Q);
  g.trees(12 + Math.round(s * 8), 6, 26 + 8 * s, { z: Cz0 - 13 - 5 * s }).trees(22 + Math.round(s * 12), cx + 5, R - 2).scatter('bush', 12, cx + 2, R - 4).scatter(['grass', 'flower'], 16, cx + 1, R - 6).rocks(7 + Math.round(s * 4), cx + 5, R - 5).birds(4, { z: cz, y: top + 7 });
  const shut = Sv ? 'A temple of Shiva usually has a linga in the sanctum, and a stone Nandi, the sacred bull, that faces it from outside.' : 'The doors of the sanctum are shut in this model: the map does not know what stands behind the real ones.';
  return {
    R, ground: set.ground, label: 'Himalayan temple', note: [/kashmir/i.test(p.st || '') && p.lat > 33.4 ? 'This map has no separate model yet of the old stone temples of Kashmir: a temple of the kind usual in the hills further east is shown.' : '', rn === 2 ? BESIDE_RUINS : ''].filter(Boolean).join(' ') || null,
    ...g.stops([g.at(-sd * 1.1, gz + 6.5 + s * 2, 0, zF, H * .36), g.at(-sd * (cx - 1.8), Cz0 + 2, 0, cz, H * .5), hall ? [0, hz + Wm * .16, 0, py + 1.5, zi] : [-sd * .3, z0 + run + (timber ? 2.2 : 1.1), 0, py + (timber ? 1.8 : 2), zi], g.at(sd * (xm - 2.3), Math.min(zl + 7 + 2 * s, gz - 2.2), sd * (xm - 1.1), (zs + zl) / 2, 2.6)], g.at(sx, sz, sd * (.6 + s), zc + 1, H * .42)),
    see: g.tell(['The gate',
      timber ? ['The roofs', 'In much of the western Himalaya temples are built of deodar wood and stone, often with beams of timber laid between the courses of the walls. The roofs are steep, to shed rain and, where it falls, snow: they are usually covered with slates or wooden shingles and often rise in two or three tiers, each smaller than the one below.']
        : ['The spire', cano ? 'The stone temples of the hills usually keep the curved spire of the north Indian plains, built of the grey stone of the valley. Above the ribbed disc near the top there is often a square wooden canopy with a roof of planks or slates, which keeps snow and rain off the stonework.'
          : 'The stone temples of the hills, and of the plains at their foot, usually keep the curved spire of north India, crowned by a ribbed disc and a pot. Higher up, where snow falls, a square wooden canopy with a roof of planks or slates often sits over the disc to keep the weather off the stonework.'],
      timber ? ['The verandah', 'A covered walk usually runs round the shrine under the lowest roof. Its wooden posts and the frame of the door are often richly carved, and small wooden pendants often hang in a row along the eaves. ' + shut]
        : hall ? ['The hall', 'The larger stone temples of the hills often have a hall in front of the sanctum, usually under a roof of stone slabs that steps in like a pyramid. Bells are often hung at the entrance, and worshippers usually ring one as they go in. ' + shut]
          : ['The porch', 'The sanctum of a hill temple is usually a small, dimly lit chamber, entered through a porch on two pillars. Bells are often hung at the entrance, and worshippers usually ring one as they go in. ' + shut],
      ['The small shrines', 'A temple in the hills is often one of a group: small shrines of stone, usually of the same form as a large one, stand beside it, added by worshippers over the generations. Their doors are shut in this model.']])
  };
}

export const ARCH = { 'temple:kalinga': kalinga, 'temple:maru': maru, 'temple:jain': jain, 'temple:bengal': bengal, 'temple:assam': assam, 'temple:himalaya': himalaya };

// The fallback and the reference archetypes for local sights: 'site' (anything without a builder of its own), 'shrine' (a place of
// worship whose faith the data does not state), 'temple' in the North Indian form, 'lake' and 'garden'. A pack replaces any of these
// by exporting the same key. Every text here is either the row's own description or a statement about such places in general.
import { T, PI, TAU, Y, parts, dk, lt, mix, lingam, nandi, grows, clean } from './common.js';

const SHIVA = ['shiva', 'shiv', 'siva', 'sivan', 'mahadev', 'mahadeva', 'mahadeo', 'shankar', 'jyotirlinga', 'lingam', 'linga'];
const OTHER_GODS = ['vishnu', 'krishna', 'rama', 'ram', 'hanuman', 'ganesh', 'ganesha', 'ganapati', 'durga', 'kali', 'lakshmi', 'laxmi', 'devi', 'mata', 'murugan', 'narasimha', 'jagannath', 'balaji', 'venkateswara', 'surya', 'saraswati', 'parvati', 'amman', 'bhagavathi', 'ayyappa'];
const VIEW = 'The hills, plain or water beyond the site follow the real land around this place at coarse detail: one height every 600 metres.';
const sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
// A temple named "X-eshwar Temple" bears a name of Shiva, "lord of X". The word must stand straight before "temple" in the first part of the
// name: after it, or after a comma, it is usually a town (Maheshwar, Omkareshwar). A few such names belong to other gods or to none, and
// "-eshwari" is a goddess: all of these are left out, and so is "-nath", which is far too wide.
const ESHWAR = /\b(\w{2,}?)(?:eshwara?|eswara?|ishwara?|eshvara?|esvara?) (?:nath |mahadev |mahadeva )?(?:temples?|mandir|sthan|asthan|dham)\b|\btemple of (\w{2,}?)(?:eshwara?|eswara?|eshvara?|esvara?)\b/;
const NOT_SHIVA = /^(venkat|vyankat|yog|jog|vign|vighn|shan|dnyan|gyan|jnan|mayur|mor|ballal|lok|avalokit|dakshin|param|parm|jagad|jagd|gan|hanuman)/;
const eshwar = g => { const m = ESHWAR.exec(clean(String(g.row.name || '').split(',')[0])); return !!m && !NOT_SHIVA.test(m[1] || m[2]); };
// a low wall round a court, w by d about (x, z), with an open gap between two plain piers in the middle of its +z side
const lowWall = (k, x, z, w, d, h, c, gw = 4) => {
  const X0 = x - w / 2, X1 = x + w / 2, Z0 = z - d / 2, Z1 = z + d / 2, t = .5, o = { mer: false }, a = gw / 2 + .45, B = parts(), cc = lt(c, .14);
  k.wallRun(X0, Z0, X1, Z0, h, t, c, o).wallRun(X0, Z0, X0, Z1, h, t, c, o).wallRun(X1, Z0, X1, Z1, h, t, c, o).wallRun(X0, Z1, x - a, Z1, h, t, c, o).wallRun(x + a, Z1, X1, Z1, h, t, c, o);
  B.box(x, h, Z0, w + .3, .14, t + .24, cc).box(X0, h, z, t + .24, .14, d + .3, cc).box(X1, h, z, t + .24, .14, d + .3, cc);
  for (const e of [-1, 1]) { B.box(x + e * (a + (w / 2 - a) / 2), h, Z1, w / 2 - a + .15, .14, t + .24, cc).box(x + e * a, 0, Z1, .9, h + .8, .9, c).box(x + e * a, h + .8, Z1, 1.12, .16, 1.12, cc); k.block(x + e * a, Z1, .9, .9, 0, h + .9); }
  B.add(k, 'smooth');
};
// a tree on a round stone platform, the usual shady seat of a court
const treeSeat = (k, g, x, z, c, s = 1.15) => { k.cyl(x, 0, z, 2.3, .5, c, 'wall', { s: 20, solid: true }); k.cyl(x, .5, z, 2.05, .04, '#5d4a36', 'ground', { s: 20 }); if (g.set.trees[0]) k.scatter(g.set.trees[0], [[x, .5, z, s, 2]]); g.keep(x, z, 3.2); };

// ---- site: open ground with a court, a shelter and a terrace to look out from. Nothing here belongs to any faith. ----
function site(k, p, g) {
  const st = g.style, set = g.set, R = 56 + Math.round(g.size * 6), sd = g.chance(.5) ? 1 : -1, C = st.stone, green = set.flora !== 'none' && !set.dry;
  g.path([[0, R - 8], [0, 9.5]], 3.2).disc(0, 0, 10).path([[0, -9.5], [0, -17.2]], 3.2).path([[sd * 9, -2.5], [sd * 16.2, -6]], 2.4);
  // a round planter with a lamp in the middle of the court, three benches and a blank board. Flowers only where flowers would be kept alive.
  k.cyl(0, 0, 0, 2.3, .45, C, 'wall', { s: 20, solid: true }); k.cyl(0, .45, 0, 2.05, .04, green ? '#5d4a36' : mix(set.ground, '#8a8073', .5), 'ground', { s: 20 });
  if (green && grows('flower', set)) k.scatter('flower', Array.from({ length: 9 }, (_, i) => [Math.cos(i * .7) * 1.3, .47, Math.sin(i * .7) * 1.3, 1.2, i]));
  else for (let i = 0; i < 3; i++) k.rock(Math.cos(i * 2.1 + 1) * 1.1, .6, Math.sin(i * 2.1 + 1) * 1.1, .5 - i * .1, .34, .42, set.rock);
  g.lampPost(0, 0, 5, { light: 1 }).bench(8.4, 0, -PI / 2).bench(-8.4, 0, PI / 2).bench(sd * -4.6, -7.4, sd * .55).board(sd * -7.3, -3.6, sd * 1.1);
  // the shelter and the terrace
  const py = g.pavilion(sd * 21, -6, 8, 6, 3.1, C, { roof: 'hip' }), ty = g.plinth(0, -22, 13, 7.5, 1, C, { steps: 'S', sw: 5 });
  parts().box(0, ty, -25.55, 13, .85, .4, lt(C, .1)).box(-6.3, ty, -22, .4, .85, 7.5, lt(C, .1)).box(6.3, ty, -22, .4, .85, 7.5, lt(C, .1)).add(k, 'wall'); k.block(0, -25.55, 13, .4, ty, ty + 1.4);
  g.lampPost(-2.6, 30).lampPost(2.6, 30).lampPost(sd * 14, -1.5, 4.2, { light: 1 });
  // trees close to the court and the path, so that the first view is not of empty ground
  g.trees(8, 12, 26).trees(14 + Math.round(g.size * 8), 24, R + 34).scatter('bush', 14, 12, R - 4).birds(5);
  if (set.biome === 'hills' || set.biome === 'mountain' || set.biome === 'alpine') g.rocks(6, 22, R - 6); else if (!set.dry) g.scatter('grass', 26, 13, R - 2);
  return {
    R, ground: set.ground, ...g.stops([g.at(sd * -4.5, 13, sd * 21, -6, 2.2), g.at(sd * -1.6, 3.6, sd * -7.3, -3.6, 1.5), [sd * 21, -5.4, 0, 1.3, -14], g.at(0, -24.6, 0, -260, ty + 3)], g.at(sd * -1.4, 25, sd * 12, -6, 2.2)),
    see: g.tell(['The approach', ['The court', 'A plain court with benches and a notice board stands in for this sight. The board is blank on purpose: this map does not know what is written at the real place.'],
      ['The shelter', 'A simple shelter for shade. Shelters like this stand at sights all over India, but this one is not copied from here.'], ['The view', VIEW]])
  };
}

// ---- shrine: a low-walled court and a plain hall. No emblem, image, deity or script of any faith. ----
function shrine(k, p, g) {
  const st = g.style, set = g.set, s = g.size, sd = g.chance(.5) ? 1 : -1, C = st.plaster, S = st.stone, R = Math.round(60 + 14 * s);
  const cw = Math.round(26 + 14 * s), cd = Math.round(30 + 18 * s), zc = -6, zb = zc - cd / 2, zg = zc + cd / 2, hw = 9 + 6 * s, hd = 7 + 3 * s, hh = 4 + .7 * s, dw = Math.min(3.4, hw * .36), dh = Math.min(3.5, hh - .7);
  const pd = hd + 6.4, pz = zb + 1.6 + pd / 2, hz = zb + 2.6 + hd / 2, zv = hz + hd / 2 + 3.2, ph = hh - .6, few = s < .35;
  // the wall is low, so that the hall and its verandah show from the gate
  g.path([[0, R - 10], [0, zg + .6]], 3.4).pave(0, zc, cw - 1.2, cd - 1.2); lowWall(k, 0, zc, cw, cd, 1.5, C, 4.2);
  // the hall on a low plinth, with a verandah on plain pillars in front of its doorway
  const y = g.plinth(0, pz, hw + 5, pd, .9, S, { steps: 'S', sw: Math.min(8, hw - 2) }); g.room(0, hz, hw, hd, hh, C, { y, dw, dh, roof: 'flat', rc: lt(S, .1), li: 34 });
  for (const x of few ? [-dw / 2 - 1, dw / 2 + 1] : [-hw / 2 + .9, -dw / 2 - .9, dw / 2 + .9, hw / 2 - .9]) k.pillar(x, y, zv, .24, ph, S, {});
  parts().box(0, y + ph, hz + hd / 2 + 1.9, hw + 1, .3, 4.4, lt(S, .1)).add(k, 'smooth'); for (const e of [-1, 1]) k.lamp(e * (dw / 2 + .7), y + dh - .5, hz + hd / 2 + .2);
  // the court: a tree on a round seat on one side, a small tank on the other, a plain lamp on a stone post, benches along the walls
  const tx = cw / 2 - 6, tz = zc + 4; treeSeat(k, g, -sd * tx, tz, S); g.pond(sd * (tx - .4), tz, 5, 5, { kerb: S });
  parts().box(-sd * 3.6, 0, zg - 6.5, .8, .3, .8, S).post(-sd * 3.6, .3, zg - 6.5, .2, 1.9, lt(S, .08), .16, 8).box(-sd * 3.6, 2.2, zg - 6.5, .5, .1, .5, S).add(k, 'smooth'); k.lamp(-sd * 3.6, 2.5, zg - 6.5); k.block(-sd * 3.6, zg - 6.5, .8, .8, 0, 2.3);
  g.bench(-cw / 2 + 1.5, zc - 2, PI / 2).bench(cw / 2 - 1.5, zc - 5, -PI / 2).lampPost(-3.8, zg + 2.6, 4.2, { light: 1 }).lampPost(3.8, zg + 2.6);
  g.trees(26, Math.hypot(cw, cd) / 2 + 3, R + 30, { z: zc }).scatter('bush', 10, Math.hypot(cw, cd) / 2 + 1, R - 4, { z: zc }).birds(4);
  return {
    R, ground: set.ground, ...g.stops([g.at(0, zg + 5, 0, hz, 2.6), g.at(-sd * 1.2, zg - 2.2, 0, hz, 2.8), [0, hz - 1.4, 0, y + 1.5, zg], g.at(sd * (tx + 1.5), tz + 5.5, -sd * 3, hz, 2.6)], g.at(-sd * 2.6, zg + 14, 0, hz, 2.6)),
    see: g.tell(['The gateway', ['The courtyard', 'A walled court and a plain hall stand in for this place of worship. ' + (g.why === 'mixed' ? 'Its name and description do not point to one faith alone, so this model shows none.' : g.arch !== 'shrine' || g.why === 'name' || g.why === 'text' ? 'This map has no model of its own for this kind of place of worship, so nothing here carries the signs of any one faith.' : 'This map cannot tell from the data which faith it belongs to, so nothing here carries the signs of any one.')],
      ['The hall', 'The hall is left bare on purpose. At the real place you would find what its own community holds sacred.'],
      ['In the court', 'At a real place of worship, dress modestly, follow what the people there do and ask before you take photographs.']])
  };
}

// ---- temple in the North Indian (nagara) form: a curved tower over the sanctum, and before it a porch or a pillared hall. Three sizes:
// the small temple of a village or a roadside, the walled temple of a town, and the large one with lesser shrines along its back wall. ----
function temple(k, p, g) {
  const st = g.style, set = g.set, s = g.size, sd = g.chance(.5) ? 1 : -1, C = st.stone, L = lt(C, .22), jain = g.variant === 'jain', tier = s < .15 ? 0 : s > .45 ? 2 : 1, big = tier === 2, home = st.key === 'nagara' || st.key === 'maru';   // Rajasthan and Gujarat build the same curved tower
  // What stands in the sanctum is only what the row's own words allow. A lingam where the name speaks of Shiva, or where the name is silent and the
  // description opens with him and with no other god; the bull only where the name itself does. Otherwise the doors are shut. A Jain sanctum is left without an image.
  const byName = !jain && (g.named(...SHIVA) || (eshwar(g) && !g.named(...OTHER_GODS))), shiva = byName || (!jain && !g.named(...OTHER_GODS) && g.opens(...SHIVA) && !g.opens(...OTHER_GODS)), open = jain || shiva;
  const w = [5.6, 8, 9.5][tier], sh = [4.2, 5.6, 6.4][tier], H = tier ? Math.round(14 + s * 9) : Math.round(8 + s * 13), cz = tier ? -27 : -15, ow = tier ? 2.6 : 1.7, oh = tier ? 3.9 : 2.7, zf = cz + w / 2, R = tier ? 82 : 60, timber = '#6b4526';
  // ground, wall and plinth
  let y, walled = true;
  if (tier) { g.path([[0, R - 12], [0, 24.4]], 3.6).pave(0, -11, 54.2, 68.2); g.wall(0, -11, 56, 70, 3, C, { gate: 'S' }); y = g.plinth(0, -17, w + 14, 36, 1.3, L, { steps: 'S', sw: 7 }); }
  else { walled = g.chance(.6); g.path([[0, R - 10], [0, walled ? 9.6 : 5.4]], 3); if (walled) { g.pave(0, -8, 28.8, 32.8); lowWall(k, 0, -8, 30, 34, 1.3, C, 3.8); } else g.pave(0, -9, 21, 28); y = g.plinth(0, zf - 1, w + 4.8, w + 6.8, .7, L, { steps: 'S', sw: 4.4 }); }
  // sanctum: a square cell under its tower, the ribbed stone disc below the finial drawn as a ring of ribs
  k.arch(0, y, zf, w, sh, 1.2, ow, oh, C, { flat: 1, trim: L }); k.box(0, y, cz - w / 2, w, sh, 1.2, C, 'wall'); for (const e of [-1, 1]) k.box(e * w / 2, y, cz, 1.2, sh, w, C, 'wall');
  const B = parts(); B.box(0, y + sh, cz, w * 1.16, .6, w * 1.16, L); for (let q = 0; q < 3; q++) for (const [dx, dz, a, b] of [[0, -1, w + 1.3, .3], [1, 0, .3, w + 1.3], [-1, 0, .3, w + 1.3]]) B.box(dx * (w / 2 + .68), y + sh * (.14 + q * .3), cz + dz * (w / 2 + .68), a, .32, b, q % 2 ? L : dk(C, .12)); B.box(0, y + .01, cz, w - 1.4, .04, w - 1.4, '#6d6258');
  k.shikhara(0, y + sh + .6, cz, w * .94, H, C, { gold: 1, flag: jain ? 0 : st.accent });
  const G = parts(), ar = w * .94 / 2 * .3 * 1.35, ay = y + sh + .6 + H * 1.055; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; G.box(Math.cos(a) * ar * .9, ay - H * .027, cz + Math.sin(a) * ar * .9, ar * .2, H * .054, ar * .42, '#e2aa36', PI / 2 - a); } G.add(k, 'gold');
  if (jain) B.box(0, y, cz - w * .22, 2.4, .9, 1.5, L).box(0, y + .9, cz - w * .22, 1.9, .12, 1.2, st.accent);
  else if (shiva) { const ls = [.62, .8, .9][tier]; lingam(k, 0, y, cz - .2, ls); k.block(0, cz - .2, 3 * ls, 3 * ls, y, y + 1.6); }
  else {   // two plain leaves of timber, shut, with a lamp on a bracket at each side
    const dz = zf + .22, lw = ow / 2 - .04, dkk = dk(timber, .22); for (const e of [-1, 1]) { B.box(e * (lw / 2 + .02), y + .05, dz, lw, oh - .1, .1, timber); for (let i = 0; i < 4; i++) B.box(e * (lw / 2 + .02), y + .25 + i * (oh - .6) / 3, dz + .06, lw - .12, .1, .04, dkk); B.box(e * .13, y + oh * .46, dz + .08, .09, .16, .05, '#c9a24a').box(e * (ow / 2 + .72), y + oh * .58, zf + .68, .16, .08, .3, L); }
    B.box(0, y + .05, dz + .05, .08, oh - .1, .05, dkk).box(0, y, zf + .1, ow, .1, 1, dk(C, .15)); k.block(0, zf, ow, 1.2, y, y + sh);
  }
  B.add(k, 'smooth');
  if (open) { k.light(0, y + sh * .62, cz + .8, '#ffb050', 70, 16); for (const e of [-1, 1]) k.lamp(e * (w / 2 - 1.3), y + 2.2, zf - 1); }
  else { k.light(0, y + oh * .85, zf + 2.4, '#ffb050', 44, 13); for (const e of [-1, 1]) k.lamp(e * (ow / 2 + .72), y + oh * .58 + .22, zf + .78); }
  // the small lamp pillar and the shrines of the lesser gods are drawn alike at every size
  const lampPillar = (x, z, h) => { parts().box(x, 0, z, 1.5, .6, 1.5, L).post(x, .6, z, .34, h - .6, C, .2, 10).box(x, h, z, .9, .14, .9, L).add(k, 'smooth'); k.block(x, z, 1.5, 1.5, 0, h); k.lamp(x, h + .3, z); };
  const lesser = at => { const W = parts(), D = parts(); for (const [x, z] of at) { W.box(x, 0, z, 4.9, .35, 4.9, L).box(x, .35, z, 4.2, 3, 4.2, C).box(x, 3.35, z, 4.6, .25, 4.6, L); D.box(x, .35, z + 2.12, 1.7, 2.4, .08, L).box(x, .4, z + 2.16, 1.3, 2.15, .06, timber).box(x, .4, z + 2.2, .06, 2.15, .04, dk(timber, .22)); k.block(x, z, 4.6, 4.6, 0, 3.6); k.shikhara(x, 3.6, z, 3.9, 5.8, C, {}); } W.add(k, 'wall'); D.add(k, 'smooth'); };
  const top = y + sh + H * .45; let stops, start, hallName = 'The pillared hall';
  if (tier) {
    // pillared hall in front of the sanctum, under a stepped roof. With three pillars to a row the middle column is left out: nothing stands on the axis.
    const nx = big ? 4 : 3, nz = 3, sp = 3.3, hz = zf + .9 + (nz - 1) * sp / 2 + .6, hh = 4.3; k.hall(0, y, hz, nx, nz, sp, hh, .3, L, { sq: 1, rc: C, skip: i => nx === 3 && i === 1 });
    const hw = (nx - 1) * sp + sp * .9, hd = (nz - 1) * sp + sp * .9, T2 = parts(); for (let i = 0; i < 4; i++) T2.box(0, y + hh + 1 + i * .62, hz, hw * (1 - i * .2), .56, hd * (1 - i * .2), i % 2 ? L : C); T2.add(k, 'smooth'); k.ball(0, y + hh + 3.9, hz, .5, .44, .5, '#e8b23c', 'gold', 1);
    if (byName) { nandi(k, 0, y, -9.4, .55); k.block(0, -9.4, 1.6, 2.6, y, y + 1.7); }
    // lesser shrines: three or four along the back wall of a large temple, one in each back corner of a middling one
    if (big) lesser(g.chance(.5) ? [[-20, -41.6], [-7, -41.6], [7, -41.6], [20, -41.6]] : [[-19, -41.6], [0, -41.6], [19, -41.6]]); else if (s > .3) lesser([[-19, -36], [19, -36]]);
    // in the court: a lamp pillar, a tree on its round seat, a small kerbed tank; stalls outside the gate of the better known
    lampPillar(sd * 6, 13, 6); treeSeat(k, g, -sd * 17.5, 7, L, 1.2); g.pond(sd * 18.5, -1, 6, 6, { kerb: C, lilies: grows('lily', set) && !set.dry ? 4 : 0 });
    if (s > .25) { g.stalls(-7.4, R - 26, 2, 6.2, 1); g.stalls(7.4, R - 26, 2, 6.2, -1); }
    g.bench(-26.4, 4, PI / 2).bench(26.4, -8, -PI / 2).lampPost(-4, 26.8, 4.2, { light: 1 }).lampPost(4, 26.8); g.avenue(0, 46, 30, 8, { half: 8.5 }).trees(30, 40, R + 30).scatter('bush', 8, 38, R - 3).birds(5);
    stops = [g.at(0, 36, 0, cz, H * .5), g.at(sd * 10, 13.5, 0, cz, top), [0, hz + 1.4, 0, y + 1.9, cz], g.at(-sd * 20, cz + 9, 0, cz, top)]; start = g.at(0, R - 22, 0, cz, H * .5);
  } else {
    // a porch on two pillars before the doorway, under a small stepped roof
    const pzz = zf + 3.7, T2 = parts(); for (const e of [-1, 1]) k.pillar(e * 2, y, pzz, .24, 3.1, L, { sq: 1 });
    T2.box(0, y + 3.1, zf + 2.5, 5.6, .32, 4.4, C).box(0, y + 3.42, zf + 2.5, 4.6, .4, 3.5, L).box(0, y + 3.82, zf + 2.5, 3.4, .4, 2.5, C).box(0, y + 4.22, zf + 2.5, 2, .34, 1.4, L).add(k, 'smooth'); k.ball(0, y + 4.72, zf + 2.5, .3, .28, .3, '#e8b23c', 'gold', 1);
    if (byName) { nandi(k, 0, 0, -2.4, .42); k.block(0, -2.4, 1.3, 2, 0, 1.3); }
    lampPillar(-sd * 6.2, 1.5, 3.8); treeSeat(k, g, sd * 9.6, -.5, L, 1.1);
    g.bench(-sd * 12.4, -11, sd * PI / 2).lampPost(-sd * 3.2, 12.4, 4.2, { light: 1 }); g.trees(6, walled ? 19 : 13, 25).trees(14, 25, R + 30).scatter('bush', 8, 20, R - 3).birds(4);
    stops = [g.at(0, 17, 0, cz, y + sh + H * .3), g.at(sd * 5.6, 4.6, 0, cz, y + sh + H * .35), [0, zf + 2.7, 0, y + 1.7, cz], g.at(-sd * 10.6, cz + 2.5, 0, cz, y + sh + H * .35)]; start = g.at(-sd * 1.6, 25, 0, cz, 4.5); hallName = 'The porch';
  }
  return {
    R, ground: set.ground, label: jain ? 'Jain temple' : home ? 'North Indian temple' : null, note: home ? null : 'This map has no model yet of the temple style of this region, so the North Indian form is shown.',
    ...g.stops(stops, start),
    see: g.tell(['The gateway', ['The courtyard', 'A North Indian temple is known by its curved tower, the shikhara, which rises over the sanctum and is seen from far off. A ribbed stone disc usually crowns it, under the finial.' + (home ? '' : ' Temples in this part of India are usually built in another form.')],
      [hallName, (tier ? 'Worshippers gather in the pillared hall, the mandapa, before the doorway of the sanctum.' : 'A small temple often consists of the sanctum and a porch before its doorway, where worshippers stand.') + ' At most temples shoes are left outside.'
        + (jain ? ' The sanctum of this model is left without an image.' : shiva ? ' In a temple of Shiva the sanctum usually holds a lingam, as drawn here' + (byName ? ', and Nandi, the sacred bull, carved in stone, often sits facing it.' : '.') : ' The doors of the sanctum are shut in this model: the map does not know which sacred image or symbol the real one holds.')],
      ['Round the shrine', 'It is the custom to walk round a shrine clockwise, keeping it on your right.']])
  };
}

// ---- lake: water with a shore of its own in a hollow of the ground, a landing, a shelter on the bank and a path between them.
// A pond for a little-known sight, a broad lake for a famous one; a bare tarn in the high mountains; a dam across the far side of a reservoir. ----
function lake(k, p, g) {
  if (g.variant === 'tank' && !g.opens('reservoir')) return tank(k, p, g);   // a tank the row does not call a reservoir: a stone basin with steps
  const st = g.style, set = g.set, s = g.size, sx = g.chance(.5) ? 1 : -1, q = [g.r() * TAU, g.r() * TAU, g.r() * TAU, g.r() * TAU], stone = st.stone, wood = '#7a5a3c';
  const steep = sst(.06, .25, set.slope), hilly = set.biome === 'hills' || set.biome === 'mountain' || set.biome === 'alpine', high = set.alt >= 2500, wild = high || set.flora === 'none', bare = wild || set.dry;
  const dam = g.opens('reservoir') && set.slope < .12 && !wild, jetty = g.chance(.55) && g.variant !== 'tank', plat = g.chance(.35), boats = s > .5 ? g.ri(4, 6) : s > .2 ? 2 : g.ri(0, 1);
  // the water is smaller on steep land, and the site with it; where the land slopes at all the site stays wide enough for the ground drawn here to meet the real land
  const r = Math.round(Math.min(24 + 51 * s, lerp(75, 30, steep))), R = Math.round(Math.max(60 + 55 * s, 62 + 30 * sst(.015, .05, set.slope))), cz = -Math.min(.5 * r, 92 - r), zs = cz + r, WL = -.14;
  // the shore: a wavering outline inside the round sheet, close to it at the landing and at the shelter, with one tongue of land on the far side
  const ang = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))), aS = sx > 0 ? 0 : PI, aT = -PI / 2 - sx * .6, pt = (a, d) => [Math.cos(a) * d, cz + Math.sin(a) * d];
  const RS = Array.from({ length: 361 }, (_, i) => { const a = -PI + i * TAU / 360, t = Math.max(.02, .1 + .05 * Math.sin(2 * a + q[0]) + .035 * Math.sin(3 * a + q[1]) + .025 * Math.sin(5 * a + q[2])) + .14 * Math.exp(-((ang(a, aT) / .2) ** 2)); return r * (1 - lerp(t, .02, Math.max(1 - sst(.15, .5, ang(a, PI / 2)), .8 * (1 - sst(.1, .4, ang(a, aS)))))); });
  const rs = a => { const f = (a + PI) / TAU * 360, i = Math.max(0, Math.min(359, Math.floor(f))); return RS[i] + (RS[i + 1] - RS[i]) * (f - i); };
  // the ground: a basin under the water, level by the landing and the paths, a bank behind the far and side shores (higher where the real land is steep), an islet in a larger lake
  const Hb = lerp(hilly ? 2.4 : 1.3, 7, steep), wb = 10 + 1.6 * Hb, bw = 3.5 + .04 * r, px = sx * (r + 10), isl = !wild && s > .35, ix = sx * r * .3, iz = cz - r * .3, ir = 4.5 + 4 * s;
  const zd = cz - .6 * r, Hd = 2.6 + 1.6 * s, fw = 2.2 * Hd, xd = .8 * r;   // the dam of a reservoir: a straight earth bank across the far side, pitched with stone on the water face
  const damH = (x, z) => { const t = zd - z; return (t < fw ? -1.2 + (Hd + 1.2) * t / fw : t < fw + 3.2 ? Hd : Hd * (1 - sst(0, 2.6 * Hd, t - fw - 3.2))) * (1 - sst(xd + 6, xd + 16, Math.abs(x))); };
  const land = (x, z, d, a, u, rr) => { const far = dam ? 0 : 1 - sst(-.35, -.05, u), foot = lerp(r + 12, rr + 3.5, far), w = (1 - sst(.55, .9, u)) * (dam ? sst(-.6, -.25, u) : 1); return w && d > foot ? Hb * w * sst(0, wb, d - foot) * (1 + .16 * Math.sin(3 * a + q[3])) * sst(8, 14, Math.hypot(x - px, z - cz)) : 0; };
  const H = (x, z) => {
    const dz = z - cz, d = Math.hypot(x, dz) || 1e-6, a = Math.atan2(dz, x), u = dz / d, rr = rs(a);
    if (dam && z < zd) return Math.max(damH(x, z), d > rr ? land(x, z, d, a, u, rr) : -9);
    if (d >= rr) return land(x, z, d, a, u, rr);
    let h = -1.9 * sst(0, bw, rr - d); if (isl) { const di = Math.hypot(x - ix, z - iz); if (di < ir + 3) h = Math.max(h, lerp(-1.9, .85, 1 - sst(ir * .45, ir + 3, di))); } return h;
  };
  k.height = H; g.lake(0, cz, r, { shore: 0 }); k.discs[k.discs.length - 1][3] = WL;   // the sheet lies a hand below the level ground, so the land inside its round outline can be walked on
  if (g.snow && high) k.add(new T.CircleGeometry(r, 48).rotateX(-PI / 2), 0, WL + .05, cz, 1, 1, 1, '#c3d8e4', 'smooth');   // a high lake under snow is frozen over
  // a strip of bare shore along the water's edge, reeds and lilies where they grow, stones
  const SH = parts(), sc = g.white(set.shore, .8); for (let i = 0; i < 72; i++) { const a0 = -PI + i * TAU / 72, a1 = a0 + TAU / 72, r0 = rs(a0), r1 = rs(Math.min(PI, a1)), A = pt(a0, r0 - .9), Bq = pt(a1, r1 - .9), Cq = pt(a1, r1 + 2.2), D = pt(a0, r0 + 2.2); if (dam && Math.min(Cq[1], D[1]) < zd + 1) continue; SH.quad([A[0], Y.shore, A[1]], [Bq[0], Y.shore, Bq[1]], [Cq[0], Y.shore, Cq[1]], [D[0], Y.shore, D[1]], [0, 1, 0], sc); } SH.add(k, 'ground');
  const round = (n, d0, d1, f) => { for (let i = 0; i < n; i++) { const a = g.r() * TAU - PI, d = rs(a) + g.rg(d0, d1), [x, z] = pt(a, d), v = g.r(), w = g.r(); if (ang(a, PI / 2) > .2 && !(dam && z < zd + 2)) f(x, z, v, w, a); } };
  if (!bare) { const P = []; round(Math.round(24 + r * .7), -.5, 1.7, (x, z, v, w) => P.push([x, NaN, z, .9 + v * .9, w * 6])); k.scatter('grass', P);
    if (grows('lily', set)) { const Q = []; round(Math.round(6 + r * .22), -.42 * r, -3.5, (x, z, v, w) => { if (H(x, z) < -1 && !(Math.abs(x) < 6 && z > zs - 20)) Q.push([x, WL + .012, z, .8 + v * .7, w * 6]); }); k.scatter('lily', Q); } }
  round(hilly || wild ? 11 : 4, -.4, 2.2, (x, z, v) => { const e = .5 + v * .9; k.rock(x, .1, z, e * 1.3, e * .7, e, set.rock); });
  if (hilly || wild) for (let i = 0; i < (wild ? 12 : 8); i++) { const a = -PI / 2 + (g.r() - .5) * 3.6, [x, z] = pt(a, rs(a) + 5 + g.r() * 22), e = .8 + g.r() * 1.5, y = H(x, z); if (y > .3 && Math.hypot(x, z) < R + 6) k.rock(x, y + e * .2, z, e * 1.4, e * .8, e * 1.1, set.rock, e > 1.3); }
  if (isl) { if (s > .5) g.pavilion(ix, iz, 4, 4, 2.6, stone, { y: .45, ph: .4, roof: 'hip' }); else if (set.trees[0]) k.scatter(set.trees[0], [[ix - 1.2, NaN, iz, .9, 1], [ix + 1.6, NaN, iz + .8, .7, 3]]); k.rock(ix + ir * .55, .5, iz - ir * .4, 1.3, .8, 1, set.rock); }
  if (dam) {   // the stone pitching of the water face, kerb stones along the crest and a small valve house on it
    const X = xd + 5, y0 = -.3, t0 = fw * (y0 + 1.2) / (Hd + 1.2), t1 = fw * .95, y1 = -1.2 + (Hd + 1.2) * .95, pc = mix(set.rock, '#9a958a', .5), n = [0, fw, Hd + 1.2].map(v => v / Math.hypot(fw, Hd + 1.2)), D = parts();
    D.quad([-X, y0 + .09, zd - t0], [X, y0 + .09, zd - t0], [X, y1 + .09, zd - t1], [-X, y1 + .09, zd - t1], n, pc); for (let x = -X; x <= X; x += 3.5) D.box(x, Hd, zd - fw - .25, .45, .5, .45, lt(pc, .15)).box(x, Hd, zd - fw - 2.95, .45, .5, .45, lt(pc, .15)); D.add(k, 'wall');
    const hx = -sx * xd * .45, hzz = zd - fw - 1.6; parts().box(hx, Hd, hzz, 2.6, 2.3, 2.2, st.plaster).box(hx, Hd + 2.3, hzz, 3, .18, 2.6, dk(st.plaster, .25)).box(hx, Hd, hzz + 1.11, .9, 1.8, .06, '#3d4a50').add(k, 'smooth'); k.block(hx, hzz, 2.6, 2.2, Hd, Hd + 2.5);
  }
  // the way in, the landing, and the path round to the shelter on one side and to the other bank
  const way = wild ? mix(set.ground, '#5e5142', .4) : st.pave, pw = wild ? 1.8 : 2.4, arc = (a0, a1) => Array.from({ length: 9 }, (_, i) => pt(a0 + (a1 - a0) * i / 8, r + 7)), aO = sx > 0 ? PI - .34 : .34, [ex, ez] = pt(aO, r + 7);
  const TR = parts(), lay = (pts, w) => { if (!wild) return g.path(pts, w, way);   // paving, or for a lake in the wild a track of beaten earth: plain ground of another colour, kept clear of plants
    for (let i = 0; i < pts.length - 1; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[i + 1], L = Math.hypot(x2 - x1, z2 - z1) || 1, ux = (x2 - x1) / L, uz = (z2 - z1) / L, nx = uz * w / 2, nz = -ux * w / 2, a = [x1 - ux * .2, z1 - uz * .2], b = [x2 + ux * .2, z2 + uz * .2];
      TR.quad([a[0] + nx, Y.path, a[1] + nz], [a[0] - nx, Y.path, a[1] - nz], [b[0] - nx, Y.path, b[1] - nz], [b[0] + nx, Y.path, b[1] + nz], [0, 1, 0], way); for (let t = 0; t <= L; t += 2) g.keep(x1 + ux * t, z1 + uz * t, w / 2 + .3); } };
  lay([[0, Math.min(R - 8, zs + 46)], [0, zs + 2.6]], wild ? 2 : 3); lay([[0, zs + 7], ...arc(PI / 2 - sx * .12, aS)], pw); lay([[0, zs + 7], ...arc(PI / 2 + sx * .12, aO)], pw); TR.add(k, 'ground');
  let s2, s3, t2, t3, py = 0;
  if (wild) {   // a cairn on the shore and a low dry-stone windbreak: nothing else is built at a lake like this
    const aC = PI / 2 + sx * .5, [cx, cc] = pt(aC, rs(aC) + 3.2), rc = mix(set.rock, '#8d877c', .35); for (const [dx, dy, dzz, e] of [[-.5, .3, .2, .62], [.45, .3, .35, .58], [0, .32, -.45, .6], [-.1, .85, .1, .5], [.2, 1.3, 0, .38], [.1, 1.68, .05, .26]]) k.rock(cx + dx, dy, cc + dzz, e, e * .72, e, rc); k.block(cx, cc, 1.7, 1.7, 0, 2);
    parts().box(px + sx * 1.9, 0, cz, .7, 1.1, 5, rc).box(px + sx * .5, 0, cz - 2.5, 3.4, 1.05, .7, rc).box(px + sx * .5, 0, cz + 2.5, 3.4, 1, .7, rc).add(k, 'wall'); k.block(px + sx * 1.9, cz, .7, 5, 0, 1.2).block(px + sx * .5, cz - 2.5, 3.4, .7, 0, 1.2).block(px + sx * .5, cz + 2.5, 3.4, .7, 0, 1.2);
    s2 = g.at(cx - sx * 1.2, cc + 3.4, sx * r * .2, cz - r, 1.3); s3 = [px - sx * .3, cz, -sx * r, 1.2, cz]; t2 = 'The cairn'; t3 = 'The windbreak';
  } else {
    const z0 = zs - .02 * r - .6;   // about where the water begins at the landing
    if (jetty) {   // a timber deck on posts
      const Lj = Math.max(7, Math.min(14, r * .3)), za = zs + 1.1, zb = z0 - Lj, J = parts(); k.box(0, -.3, (za + zb) / 2, 3, .65, za - zb, wood, 'smooth', { top: 1 }); for (let z = za - 2; z > zb; z -= 3.6) for (const e of [-1, 1]) J.post(e * 1.6, -1.6, z, .12, 2.25, dk(wood, .25)); J.add(k, 'smooth');
      s2 = [0, zb + 1.6, 0, 1.4, cz - r]; t2 = 'The jetty';
    } else {   // a stone landing with a few courses stepping down into the water
      const za = zs + 1.7, zb = z0 - 1.2, c2 = lt(stone, .08), J = parts(); k.box(0, -.6, (za + zb) / 2, 6.4, .74, za - zb, stone, 'wall', { top: 1 }); for (let i = 0; i < 3; i++) J.box(0, -1.2, zb - .3 - i * .6, 7 + i * .5, 1.2 + .02 - i * .13, .62, i % 2 ? stone : c2); J.add(k, 'wall');
      s2 = [0, zb + 1.2, 0, 1.3, cz - r]; t2 = 'The steps';
    }
    const B = []; for (let i = 0; i < boats; i++) B.push(i < 2 ? [(i ? -1 : 1) * (jetty ? 3.3 : 5.6), WL - .06, z0 - (i ? 2.2 : 5.4), 1, i ? 2.9 : .3] : [sx * (r * .12 + i * 4.2), WL - .06, z0 - 9 - i * 2.7, 1, i * 1.7]); if (B.length) k.scatter('boat', B);
    // the shelter (7 by 5: no pillar stands in the middle of the side that faces the water), or an open platform with a rail behind it
    if (plat) { py = g.plinth(px, cz, 7, 5, .45, stone, { steps: '' }); parts().box(px + sx * 3.35, py, cz, .16, .9, 5, dk(stone, .2)).box(px, py, cz - 2.42, 7, .9, .16, dk(stone, .2)).box(px, py, cz + 2.42, 7, .9, .16, dk(stone, .2)).add(k, 'smooth'); k.block(px + sx * 3.35, cz, .2, 5, py, py + 1).block(px, cz - 2.42, 7, .2, py, py + 1).block(px, cz + 2.42, 7, .2, py, py + 1); }
    else py = g.pavilion(px, cz, 7, 5, 3.1, stone, { roof: 'hip' });
    if (s > .3) g.bench(sx * 7.5, zs + 8.8, PI).bench(-sx * 18, zs + 6.6, PI).lampPost(sx * 4.2, zs + 9.8, 4.2, { light: 1 }).lampPost(px - sx, cz + 5.2, 4.2, { light: 1 });
    s3 = [px - sx * .6, cz, -sx * r, py + 1.2, cz]; t3 = plat ? 'The platform on the bank' : 'The shelter on the bank';
  }
  // trees: a close belt on the far and side banks in the hills, groups by the landing and the shelter on the plains, one large tree beside the start
  const open = (x, z) => z - cz < .5 * Math.hypot(x, z - cz);
  if (hilly) g.trees(50, r + 3, r + 30, { z: cz, ok: open }).trees(18, r + 12, R + 50, { z: cz });
  else g.trees(7, 5, 15, { x: -sx * 16, z: zs + 14 }).trees(7, 7, 17, { x: px + sx * 5, z: cz - 5 }).trees(Math.round(12 + 10 * s), r + 10, R + 44, { z: cz });
  if (!wild && set.trees[0]) g.plant(set.trees[0], -sx * 14, cz + Math.sqrt((r + 11) ** 2 - 196), 1.5);
  g.scatter(wild ? ['bush', 'grass', 'flower'] : 'bush', wild ? 26 : 14, r + 4, R - 6, { z: cz }).birds(wild ? 4 : 8, { z: cz, y: 14 });
  const himal = high && p.lat > 26.5;
  return {
    R, ground: set.ground, people: wild ? 3 : undefined,
    ...g.stops([g.at(-sx * 4, zs + 3.6, sx * r * .3, cz - r, 1.2), s2, s3, g.at(ex, ez, px, cz, 1.6)], g.at(-sx * 9, zs + (wild ? 9 : 15), sx * r * .6, cz - r * .2, 1.3)),
    see: g.tell(['The shore', [t2, (himal ? 'Most high lakes of the Himalaya are fed by snow melt, and many freeze over in winter.' : 'Most lakes in India are fullest just after the monsoon and at their lowest before it.') + (dam ? ' A reservoir is usually held back by a bank of earth or masonry across the low end of its valley.' : '')],
      [t3, 'The water is drawn here with a simple shore. The real water has a shore of its own, which this model does not copy.' + (g.why === 'kind' ? ' The open data says only that this is a body of water, so a plain lake is shown.' : '')], ['The far bank', VIEW]])
  };
}

// A tank: a stone basin sunk a little into the ground, with a broad flight of steps down to the water on the near side, stepped courses round
// the other three, a small pillared pavilion on the rim and a tree on its round seat. No boats and no reeds: this is built water.
function tank(k, p, g) {
  const st = g.style, set = g.set, s = g.size, sd = g.chance(.5) ? 1 : -1, C = st.stone, L = lt(C, .12), D = dk(C, .1);
  const a = Math.round(11 + 13 * s), b = Math.round(8 + 10 * s), zn = -6, zk = zn - b, zf = zk - b, WL = -.8, cop = 2.4, run = 2.8, zt = zn + run, top = .12, pe = 1.1;
  const R = Math.round(Math.max(58 + 14 * s, 62 + 30 * sst(.015, .05, set.slope)));
  // the pit: wider than the water by about a pace, so that the sloping edge the engine gives it lies under the stone rim
  k.height = (x, z) => Math.abs(x) < a + pe && z > zf - pe && z < zt + pe ? -1.4 : 0;
  g.pond(0, zk, 2 * a, 2 * b, { kerb: false }); k.pools[k.pools.length - 1][4] = WL;
  // the rim: four broad copings to walk on, and the steps between the two side ones
  k.box(0, -1.5, zf - cop / 2, 2 * (a + cop), 1.5 + top, cop, L, 'wall', { top: 1 }); k.box(0, -1.5, zt + cop / 2, 2 * (a + cop), 1.5 + top, cop, L, 'wall', { top: 1 });
  for (const e of [-1, 1]) k.box(e * (a + cop / 2), -1.5, (zf + zt) / 2, cop, 1.5 + top, zt - zf, L, 'wall', { top: 1 });
  k.stairs(0, zn - 1.2, 2 * a, -1.25, top, run + 1.2, C, { dir: 1, m: 'wall' });
  // three courses stepping down to the water along the far side and the two long sides
  const W = parts(); for (let i = 0; i < 3; i++) { const t = .2 + i * .45, y1 = top - .25 * (i + 1), c = i % 2 ? C : D; W.box(0, -1.4, zf + t, 2 * (a - t + .225), y1 + 1.4, .45, c); for (const e of [-1, 1]) W.box(e * (a - t), -1.4, (zf + zn - 1.2) / 2 + t / 2, .45, y1 + 1.4, zn - 1.2 - zf - t, c); } W.add(k, 'wall');
  // paving round the rim, the way in, and what stands on the rim
  const o = a + cop, pv = 5; g.pave(0, zf - cop - pv / 2, 2 * (o + pv), pv).pave(0, zt + cop + pv / 2, 2 * (o + pv), pv).pave(-o - pv / 2, (zf + zt) / 2, pv, zt - zf + 2 * cop).pave(o + pv / 2, (zf + zt) / 2, pv, zt - zf + 2 * cop);
  g.path([[0, R - 8], [0, zt + cop + pv - .2]], 3);
  const px = sd * (o + 2.7), py = g.pavilion(px, zk, 4.2, 4.2, 2.7, C, { roof: 'hip' }); treeSeat(k, g, -sd * (o + 2.6), zt + cop + 2.4, L);
  if (s > .3) g.bench(-sd * (o + 3.4), zk, sd * PI / 2).bench(sd * 6, zt + cop + 3.6, PI).lampPost(sd * 9.4, zt + cop + 3.8, 4.2, { light: 1 }).lampPost(sd * (o + 1.2), zf - cop - 1.6, 4.2, { light: 1 });
  if (!set.dry && grows('lily', set)) k.scatter('lily', Array.from({ length: 5 + Math.round(4 * s) }, () => [(g.r() - .5) * (2 * a - 5), WL + .012, zf + 2.4 + g.r() * (2 * b - 6), .8 + g.r() * .6, g.r() * 6]));
  const m = Math.max(o + pv, zk - zf + cop + pv); g.trees(6 + g.ri(0, 4), m + 2, m + 26, { z: zk }).trees(8, m + 20, R + 36, { z: zk }).scatter('bush', 8, m + 1, R - 4, { z: zk }).birds(5, { z: zk, y: 14 });
  return {
    R, ground: set.ground,
    ...g.stops([g.at(-sd * 2.6, zt + cop + 3.4, sd * a * .3, zf, -.5), g.at(0, zt + 1.1, 0, zf, -.8), [px - sd * .5, zk, -sd * a, py + .6, zk], g.at(-sd * a * .5, zf - cop - 1.4, sd * a * .2, zn + 4, -.4)], g.at(-sd * 6.5, zt + cop + 8.5, sd * a * .35, zf, -.2)),
    see: g.tell(['The edge of the tank', ['The steps', 'Tanks like this were typically built to hold the rain of the monsoon through the dry months. Steps down the sides let people reach the water at whatever level it stands.'],
      ['The pavilion', 'The tank is drawn here as a plain stone basin. The real tank has its own edge and steps, which this model does not copy.' + (g.why === 'kind' ? ' The open data says only that this is a body of water of this kind.' : '')], ['The far side', VIEW]])
  };
}
// ---- garden: a public garden on a simple cross plan, with a pool in the middle and a pavilion at the far end ----
function garden(k, p, g) {
  const st = g.style, set = g.set, R = 84, C = st.stone, gz = 46, bz = -62, green = mix(set.grass, '#5f9a3c', .45);
  g.wall(0, -8, 96, 108, 1.5, C, { gate: 'S', gw: 5 }); g.path([[0, R - 10], [0, gz]], 4).path([[0, gz], [0, 9.4]], 4).path([[0, -9.4], [0, -40.4]], 4).path([[-43, 0], [-9.4, 0]], 3).path([[9.4, 0], [43, 0]], 3);
  // pool with a stone rim and a ring of paving round it
  g.lake(0, 0, 5.6, { shore: 1, sand: lt(C, .1) }); k.add(new T.RingGeometry(6.5, 10, 48).rotateX(-PI / 2), 0, Y.pave, 0, 1, 1, 1, st.pave, 'pave'); g.keep(0, 0, 10); parts().post(0, -.2, 0, .5, .9, C, .34, 10).post(0, .7, 0, 1.1, .16, lt(C, .1), 1.3, 12).add(k, 'smooth');
  // four lawns, beds along the walk, clipped hedges at the corners of the lawns
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * 24, z = sz * 22 - (sz < 0 ? 3 : -1); g.lawn(x, z, 36, 30, green); g.hedge(x - sx * 18.5, z - 12, x - sx * 18.5, z + 12, .8); g.bed(sx * 4.2, sz * 24, 2, 9, 9); }
  const py = g.pavilion(0, -46, 9, 7.5, 3.4, C, { roof: 'hip' });
  g.bench(3.8, 31, -PI / 2).bench(-3.8, 31, PI / 2).bench(3.8, -30, -PI / 2).bench(-3.8, -30, PI / 2).bench(26, 3.4, PI).bench(-26, 3.4, PI);
  g.lampPost(-3.4, 40, 4.2, { light: 1 }).lampPost(3.4, 40).lampPost(-7.6, -7.6).lampPost(7.6, 7.6, 4.2, { light: 1 }).board(6.4, 50.5, -.3);
  g.avenue(0, 38, -56, 12, { half: 43.5 }).trees(12, 14, 40).trees(22, 60, R + 34).scatter('bush', 12, 12, 44).birds(5);
  return {
    R, ground: set.ground,
    ...g.stops([g.at(0, 56, 0, 0, 2), g.at(0, 13.4, 0, -46, 2.4), g.at(22, 15, -14, -22, 1.5), [0, -45.4, 0, py + 1.4, 30]], g.at(0, R - 14, 0, 0, 2.2)),
    see: g.tell(['The gate', ['The pool', 'Public gardens in Indian towns are busiest early in the morning and again in the evening, when people come to walk.'],
      ['The lawns', 'The beds and lawns are set out here on a simple cross plan. The planting of the real garden is its own.'],
      ['The pavilion', 'A shelter like this is where walkers wait out the midday heat or a monsoon shower.']])
  };
}

export const ARCH = { site, shrine, temple, 'temple:nagara': temple, lake, garden };

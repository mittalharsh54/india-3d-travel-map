// The fallback and the reference archetypes for local sights: 'site' (anything without a builder of its own), 'shrine' (a place of
// worship whose faith the data does not state), 'temple' in the North Indian form, 'lake' and 'garden'. A pack replaces any of these
// by exporting the same key. Every text here is either the row's own description or a statement about such places in general.
import { T, PI, TAU, Y, parts, dk, lt, mix, deity, lingam } from './common.js';

const SHIVA = ['shiva', 'shiv', 'siva', 'sivan', 'mahadev', 'mahadeva', 'mahadeo', 'shankar', 'jyotirlinga', 'lingam', 'linga'];
const OTHER_GODS = ['vishnu', 'krishna', 'rama', 'ram', 'hanuman', 'ganesh', 'ganesha', 'ganapati', 'durga', 'kali', 'lakshmi', 'laxmi', 'devi', 'mata', 'murugan', 'narasimha', 'jagannath', 'balaji', 'venkateswara', 'surya', 'saraswati', 'parvati', 'amman', 'bhagavathi', 'ayyappa'];
const VIEW = 'The hills, plain or water beyond the site follow the real land around this place at coarse detail: one height every 600 metres.';

// ---- site: open ground with a court, a shelter and a terrace to look out from. Nothing here belongs to any faith. ----
function site(k, p, g) {
  const st = g.style, set = g.set, R = 66 + Math.round(g.size * 10), sd = g.chance(.5) ? 1 : -1, C = st.stone;
  g.path([[0, R - 10], [0, 9.5]], 3.2).disc(0, 0, 10).path([[0, -9.5], [0, -17.2]], 3.2).path([[sd * 9, -2.5], [sd * 16.2, -6]], 2.4);
  // a round planter with a lamp in the middle of the court, three benches and a blank board
  k.cyl(0, 0, 0, 2.3, .45, C, 'wall', { s: 20, solid: true }); k.cyl(0, .45, 0, 2.05, .04, '#5d4a36', 'ground', { s: 20 }); k.scatter('flower', Array.from({ length: 9 }, (_, i) => [Math.cos(i * .7) * 1.3, .47, Math.sin(i * .7) * 1.3, 1.2, i]));
  g.lampPost(0, 0, 5, { light: 1 }).bench(8.4, 0, -PI / 2).bench(-8.4, 0, PI / 2).bench(sd * -5.4, -6.6, sd * .7).board(sd * -6.8, 5.6, sd * .45);
  // the shelter and the terrace
  const py = g.pavilion(sd * 21, -6, 8, 6, 3.1, C, { roof: 'hip' }), ty = g.plinth(0, -22, 13, 7.5, 1, C, { steps: 'S', sw: 5 });
  parts().box(0, ty, -25.55, 13, .85, .4, lt(C, .1)).box(-6.3, ty, -22, .4, .85, 7.5, lt(C, .1)).box(6.3, ty, -22, .4, .85, 7.5, lt(C, .1)).add(k, 'wall'); k.block(0, -25.55, 13, .4, ty, ty + 1.4);
  g.lampPost(-2.6, R - 24).lampPost(2.6, R - 24).lampPost(sd * 14, -1.5, 4.2, { light: 1 });
  g.trees(22 + Math.round(g.size * 12), 15, R + 34).scatter('bush', 16, 12, R - 4).birds(5);
  if (set.biome === 'hills' || set.biome === 'mountain' || set.biome === 'alpine') g.rocks(6, 24, R - 8); else if (!set.dry) g.scatter('grass', 26, 13, R - 2);
  return {
    R, ground: set.ground, ...g.stops([g.at(0, R - 26, 0, 0, 1.8), g.at(sd * -3.6, 6.4, sd * 21, -6, 2.2), [sd * 21, -5.4, 0, 1.3, -14], g.at(0, -22.6, 0, -260, ty + 3)], g.at(0, R - 15, 0, 0, 1.8)),
    see: g.tell(['The approach', ['The court', 'A plain court with benches and a notice board stands in for this sight. The board is blank on purpose: this map does not know what is written at the real place.'],
      ['The shelter', 'A simple shelter for shade. Shelters like this stand at sights all over India, but this one is not copied from here.'], ['The view', VIEW]])
  };
}

// ---- shrine: a walled court and a plain hall. No emblem, image, deity or script of any faith. ----
function shrine(k, p, g) {
  const st = g.style, set = g.set, R = 74, sd = g.chance(.5) ? 1 : -1, C = st.plaster, S = st.stone, hz = -19.5, hw = 15, hd = 10, hh = 4.7;
  g.path([[0, R - 12], [0, 19.4]], 3.4).pave(0, -6, 38.2, 46.2); g.wall(0, -6, 40, 48, 2.7, C, { gate: 'S', gc: S });
  // the hall on a low plinth, with a verandah of four pillars in front of its doorway
  const y = g.plinth(0, -17.5, 21, 16, .9, S, { steps: 'S', sw: 8 }); g.room(0, hz, hw, hd, hh, C, { y, dw: 3.4, dh: 3.5, roof: 'flat', rc: lt(S, .1), li: 34 });
  for (const x of [-6.6, -2.3, 2.3, 6.6]) k.pillar(x, y, -11, .24, 3.9, S, {}); parts().box(0, y + 3.9, -12.6, 16, .3, 4.4, lt(S, .1)).box(0, y + .01, hz + 1, 5, .03, 3.4, st.accent).add(k, 'smooth'); for (const x of [-5.6, 5.6]) k.lamp(x, y + 3.2, hz + hd / 2 - .9);
  // court: a small tank on one side, a seat round a planter on the other, benches along the walls
  g.pond(sd * 12, -1, 5, 5, { kerb: S }); k.cyl(-sd * 11, 0, 3, 2.2, .5, S, 'wall', { s: 18, solid: true }); k.cyl(-sd * 11, .5, 3, 1.95, .04, '#5d4a36', 'ground', { s: 18 }); if (set.trees[0]) k.scatter(set.trees[0], [[-sd * 11, .5, 3, 1, 2]]);
  g.bench(-17.6, -8, PI / 2).bench(17.6, -12, -PI / 2).lampPost(-3.6, 21.6, 4.2, { light: 1 }).lampPost(3.6, 21.6).lampPost(sd * 8, 8);
  g.trees(26, 30, R + 30).scatter('bush', 10, 27, R - 4).birds(4);
  return {
    R, ground: set.ground, ...g.stops([g.at(0, 31, 0, 18, 3), g.at(0, 11, 0, hz, 3.4), [0, hz - 1.6, 0, y + 1.5, 18], g.at(sd * 12, 4.4, 0, hz, 4)], g.at(0, R - 18, 0, 18, 3)),
    see: g.tell(['The gateway', ['The courtyard', 'A walled court and a plain hall stand in for this place of worship. ' + (g.why === 'mixed' ? 'Its name and description do not point to one faith alone, so this model shows none.' : g.arch !== 'shrine' || g.why === 'name' || g.why === 'text' ? 'This map has no model of its own for this kind of place of worship, so nothing here carries the signs of any one faith.' : 'This map cannot tell from the data which faith it belongs to, so nothing here carries the signs of any one.')],
      ['The hall', 'The hall is left bare on purpose. At the real place you would find what its own community has put there.'],
      ['The tank', 'At a real place of worship, dress modestly, follow what the people there do and ask before you take photographs.']])
  };
}

// ---- temple in the North Indian (nagara) form: gateway, court, pillared hall and a curved tower over the sanctum ----
function temple(k, p, g) {
  const st = g.style, set = g.set, R = 82, sd = g.chance(.5) ? 1 : -1, C = st.stone, L = lt(C, .22), jain = g.variant === 'jain', big = g.size > .45, home = st.key === 'nagara' || st.key === 'maru';   // Rajasthan and Gujarat build the same curved tower
  const w = big ? 9.5 : 8, sh = big ? 6.4 : 5.6, H = Math.round(14 + g.size * 9), cz = -27, pw = w + 14, pd = 36, pz = -17;
  g.path([[0, R - 12], [0, 24.4]], 3.6).pave(0, -11, 54.2, 68.2); g.wall(0, -11, 56, 70, 3, C, { gate: 'S' });
  const y = g.plinth(0, pz, pw, pd, 1.3, L, { steps: 'S', sw: 7 });
  // sanctum: a square cell open to the front, with its tower
  k.arch(0, y, cz + w / 2, w, sh, 1.2, 2.6, 3.9, C, { flat: 1, trim: L }); k.box(0, y, cz - w / 2, w, sh, 1.2, C, 'wall'); for (const s of [-1, 1]) k.box(s * w / 2, y, cz, 1.2, sh, w, C, 'wall');
  const B = parts(); B.box(0, y + sh, cz, w * 1.16, .6, w * 1.16, L); for (let q = 0; q < 3; q++) for (const [dx, dz, a, b] of [[0, -1, w + 1.3, .3], [1, 0, .3, w + 1.3], [-1, 0, .3, w + 1.3]]) B.box(dx * (w / 2 + .68), y + sh * (.14 + q * .3), cz + dz * (w / 2 + .68), a, .32, b, q % 2 ? L : dk(C, .12)); B.box(0, y + .01, cz, w - 1.4, .04, w - 1.4, '#6d6258'); B.add(k, 'smooth');
  k.shikhara(0, y + sh + .6, cz, w * .94, H, C, { gold: 1, flag: jain ? 0 : st.accent });
  // what stands in the sanctum is only what the row's own words allow: a lingam where it names Shiva, nothing at all in a Jain temple
  if (jain) { parts().box(0, y, cz - w * .22, 2.4, .9, 1.5, L).box(0, y + .9, cz - w * .22, 1.9, .12, 1.2, st.accent).add(k, 'smooth'); }
  else if (g.named(...SHIVA) || (!g.named(...OTHER_GODS) && g.opens(...SHIVA))) lingam(k, 0, y, cz - .6, .8); else deity(k, 0, y, cz - w * .26, .78);   // a passing mention further on in the text is not enough
  k.light(0, y + sh * .62, cz + .8, '#ffb050', 70, 16); for (const s of [-1, 1]) k.lamp(s * (w / 2 - 1.3), y + 2.2, cz + w / 2 - 1);
  // pillared hall in front of it, under a stepped roof
  const nx = big ? 4 : 3, nz = 3, sp = 3.3, hz = cz + w / 2 + .9 + (nz - 1) * sp / 2 + .6, hh = 4.3; k.hall(0, y, hz, nx, nz, sp, hh, .3, L, { sq: 1, rc: C, skip: (i, j) => nx === 3 && i === 1 && j === 1 });
  const hw = (nx - 1) * sp + sp * .9, hd = (nz - 1) * sp + sp * .9, T2 = parts(); for (let i = 0; i < 4; i++) T2.box(0, y + hh + 1 + i * .62, hz, hw * (1 - i * .2), .56, hd * (1 - i * .2), i % 2 ? L : C); T2.add(k, 'smooth'); k.ball(0, y + hh + 3.9, hz, .5, .44, .5, '#e8b23c', 'gold', 1);
  // smaller shrines at the back corners of the court, a lamp pillar, stalls outside the gate
  if (g.size > .3) for (const s of [-1, 1]) { k.box(s * 19, 0, -36, 4.4, 3.3, 4.4, C, 'wall'); k.niche(s * 19, .3, -33.75, 1.5, 2.3, 0, '#2a1d14', L); k.shikhara(s * 19, 3.3, -36, 4.1, 6.2, C, {}); }
  parts().box(sd * 6, 0, 13, 1.5, .6, 1.5, L).post(sd * 6, .6, 13, .34, 5.4, C, .2, 10).box(sd * 6, 6, 13, .9, .14, .9, L).add(k, 'smooth'); k.block(sd * 6, 13, 1.5, 1.5, 0, 6); k.lamp(sd * 6, 6.3, 13);
  if (g.size > .25) { g.stalls(-7.4, R - 26, 2, 6.2, 1); g.stalls(7.4, R - 26, 2, 6.2, -1); }
  g.bench(-26.4, 4, PI / 2).bench(26.4, -6, -PI / 2).lampPost(-4, 26.8, 4.2, { light: 1 }).lampPost(4, 26.8); g.avenue(0, 46, 30, 8, { half: 8.5 }).trees(30, 40, R + 30).scatter('bush', 8, 38, R - 3).birds(5);
  const top = y + sh + H * .45;
  return {
    R, ground: set.ground, label: jain ? 'Jain temple' : home ? 'North Indian temple' : null, note: home ? null : 'This map has no model yet of the temple style of this region, so the North Indian form is shown.',
    ...g.stops([g.at(0, 36, 0, cz, H * .5), g.at(sd * 10, 13.5, 0, cz, top), [0, hz + 1.4, 0, y + 1.9, cz], g.at(-sd * 20, cz + 9, 0, cz, top)], g.at(0, R - 22, 0, cz, H * .5)),
    see: g.tell(['The gateway', ['The courtyard', 'A North Indian temple is known by its curved tower, the shikhara, which rises over the sanctum and is seen from far off.' + (home ? '' : ' Temples in this part of India are usually built in another form.')],
      ['The pillared hall', 'Worshippers gather in the pillared hall, the mandapa, before the doorway of the sanctum. At most temples shoes are left outside.' + (jain ? ' The sanctum of this model is left without an image.' : '')],
      ['Round the shrine', 'It is the custom to walk round a shrine clockwise, keeping it on your right.']])
  };
}

// ---- lake: a round sheet of water inside the site, with a jetty, a shelter on the bank and a path between them ----
function lake(k, p, g) {
  const st = g.style, set = g.set, R = 112, r = Math.round(58 + g.size * 12), cz = -30, zs = cz + r, high = set.alt >= 2500, bare = high || set.dry, wood = '#7a5a3c', px = -(r + 10);
  g.lake(0, cz, r, { reeds: bare ? 0 : 56, lilies: bare ? 0 : 18, rocks: set.biome === 'plain' || set.biome === 'coast' ? 3 : 12 });
  // jetty: a timber deck on posts, two boats beside it
  g.path([[0, R - 10], [0, zs + 2.2]], 3); k.box(0, -.3, zs - 5.5, 3, .65, 15.4, wood, 'smooth', { top: 1 }); const B = parts(); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) B.post(s * 1.6, -.6, zs - 1 - i * 4, .12, 1.25, dk(wood, .25)); B.add(k, 'smooth');
  k.scatter('boat', [[3.4, -.09, zs - 8, 1, .3], [-3.6, -.09, zs - 4.5, 1, 2.9]]);
  // path round the western bank to a shelter; a second way to the eastern bank
  const arc = (a0, a1, rr) => Array.from({ length: 7 }, (_, i) => { const a = a0 + (a1 - a0) * i / 6; return [Math.cos(a) * rr, cz + Math.sin(a) * rr]; });
  g.path([[0, zs + 7], ...arc(PI / 2 + .12, PI, r + 7)], 2.4).path([[0, zs + 7], ...arc(PI / 2 - .12, .3, r + 7)], 2.4);
  const py = g.pavilion(px, cz, 7, 5, 3.1, st.stone, { roof: 'hip' }); g.bench(8, zs + 9.5, PI).bench(-8, zs + 9.5, PI).board(4.6, zs + 13, -.4).lampPost(-2.4, zs + 5);   // 7 by 5: no pillar stands in the middle of the side that faces the water
  const ea = .34, ex = Math.cos(ea) * (r + 7), ez = cz + Math.sin(ea) * (r + 7);
  // an islet with a few trees for larger lakes
  if (g.size > .35 && !high) { const ix = r * .3, iz = cz - r * .32; k.cyl(ix, -.5, iz, 5.5, .8, set.ground, 'ground', { s: 18, rt: 4.4 }); if (set.trees.length) k.scatter(set.trees[0], [[ix - 1.2, .3, iz, .9, 1], [ix + 1.6, .3, iz + .8, .7, 3]]); k.rock(ix + 3.2, 0, iz - 2.4, 1.3, .8, 1, set.rock); }
  g.trees(40, r + 12, R + 60, { z: cz }).scatter('bush', 14, r + 5, R - 8, { z: cz }).birds(8, { z: cz, y: 14 });
  return {
    R, ground: set.ground,
    ...g.stops([g.at(0, zs + 9, 0, cz, 1.2), [0, zs - 11.6, 0, 1.4, cz - r], [px + .6, cz, r, py + 1.2, cz], g.at(ex, ez, px, cz, 1.6)], g.at(0, zs + 24, 0, cz, 1.4)),
    see: g.tell(['The shore', ['The jetty', high ? 'High lakes like this are fed by snow melt, and many of them freeze over in winter.' : 'Most lakes in India are fullest just after the monsoon and at their lowest before it.'],
      ['The shelter on the bank', 'The water is drawn here as a simple round sheet. The real lake has a shore of its own, which this model does not copy.'], ['The far bank', VIEW]])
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

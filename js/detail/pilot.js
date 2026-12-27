// Taj Mahal, Red Fort: more of what stands there, and more stops.
import { SCENES } from '../scenes.js'; import { pyramid, cluster, plinth, band, pot, garland, shade } from './parts.js';
const PI = Math.PI;
export const DETAIL = {
  taj(k, p) {
    const r = SCENES.taj(k, p), S = '#b0573d', W = '#f3efe6', PV = '#c9a88c';
    // the raised marble tank in the middle of the garden, halfway between the gate and the tomb, with four seats of marble
    k.box(0, 0, 44, 15, 1.1, 15, W, 'smooth', { solid: false, top: 1 }); k.stairs(0, 53, 5, 0, 1.1, 1.6, W); k.deco(0, 1.1, 44, 9.4, .3, 9.4, '#e7dccb'); k.deco(0, 1.36, 44, 8, .06, 8, '#4f7e8c'); k.block(0, 44, 9.4, 9.4, 1.1, 3);
    for (const [x, z] of [[0, 50.6], [0, 37.4], [6.6, 44], [-6.6, 44]]) k.box(x, 1.1, z, x ? .7 : 2.6, .5, x ? 2.6 : .7, '#ffffff');
    for (const [x, z] of [[-7.2, 36.8], [7.2, 36.8], [-7.2, 51.2], [7.2, 51.2]]) k.cyl(x, 1.1, z, .22, .7, W, 'smooth', { s: 10 });
    // the cross walk of the charbagh
    k.box(0, .03, 44, 150, .02, 9, PV, 'pave', { solid: false });
    r.stops = [[0, 118, 0, 12, 134], [0, 108, 0, 22, -36], [4.6, 51.4, 0, 16, -36], [16, -2, 0, 24, -36], [6.4, -3.6, 1.5, 12, -20], [0, -28.8, -1, 8, -36], [-30, -8, -62, 12, -36], [30, -74, 0, 26, -36]]; return r;
  },
  // Ram Mandir: pink sandstone, three storeys, five halls under stepped pyramid roofs that climb to one great spire, steps from the east, a walled walk round it.
  ayodhya(k, p) {
    const C = '#bd8468', L = '#cb977c', D = '#ab7659', W = '#e2c4b0', by = 3.4, F = 5.2;
    k.box(0, 0, 0, 210, .02, 210, '#cfc4b4', 'pave', { solid: false }); k.box(0, .02, 45, 5, .03, 40, '#a8443c', 'smooth', { solid: false });
    plinth(k, 0, 0, -18, 46, 66, by, L); for (const [x, w] of [[0, 14]]) { k.stairs(x, 24.5, w, 0, by, 9, L, { rise: .2 }); }
    for (const s of [-1, 1]) { k.box(s * 8.6, 0, 20, 2.4, 2.2, 9, L); for (const [z, m] of [[23.6, 'elephant'], [19.6, 'lion']]) k.stone(m, s * 8.6, 2.2, z, m === 'elephant' ? .55 : .9, 0, C); for (let i = 0; i < 4; i++) k.cyl(s * 6.9, i * .75, 23 - i * 2.2, .16, 1.3, '#c08a2e', 'gold', { s: 8 }); }
    for (const s of [-1, 1]) k.block(s * 23.4, -18, .5, 66, 0, by - .4); k.block(0, -51.4, 46, .5, 0, by - .4); for (const s of [-1, 1]) k.block(s * 15.5, 15.3, 15, .5, 0, by - .4);
    // the storeys: open pillared halls in front, closed walls round the sanctum
    const storey = (y, w, d, z, h, deep) => { k.deco(0, y + h, z, w + 1.6, .5, d + 1.6, L); k.deco(0, y + h + .5, z, w + .6, .5, d + .6, C); band(k, 'scroll', 0, y + h + .02, z, w + 1.6, d + 1.6, .46, L); if (deep) { k.box(0, y, z - d * .3, w - 5, h, d * .4, D, 'wall', { solid: y > by + 1 }); } };
    const P = (x, y, z, h) => { k.pillar(x, y, z, .42, h, L); k.orn('figures', x, y + h * .3, z + .56, .8, h * .3, C, 0, .2); };
    for (const x of [-15, -10, -5.2, 5.2, 10, 15]) for (const z of [11, 5, -1, -7, -13]) if (Math.abs(x) < 6 || z < 6) { P(x, by, z, F); k.block(x, z, 1, 1, by, by + F); }
    storey(by, 34, 32, -4, F, false); storey(by, 13, 10, 11, F, false);
    k.box(0, by, -36, 27, F, 27, D, 'wall', { solid: false }); for (const s of [-1, 1]) k.block(s * 9.5, -36, 8, 27, by, by + 40); k.block(0, -46, 27, 6, by, by + 40);
    // the sanctum opens to the hall: a gold door frame and the light inside; the image is not shown, only its flowers and lamps
    k.deco(0, by, -22.38, 8, 5, .1, '#5a3a22'); k.orn('door', -2, by, -22.2, 3.8, 4.6, '#d6a03a', 0, 1, 1); k.orn('door', 2, by, -22.2, 3.8, 4.6, '#d6a03a', 0, 1, 1); k.orn('scroll', 0, by + 4.6, -22.2, 9, .7, '#d6a03a'); for (const s of [-1, 1]) { k.deco(s * 4.4, by, -22.2, .6, 5.2, .3, '#d6a03a', 'gold'); k.cyl(s * 5.6, by, -21, .1, 1.5, '#c79a45', 'gold', { s: 8 }); k.lamp(s * 5.6, by + 1.6, -21); } garland(k, -4.4, by + 4.9, -22, 0, by + 4.9, -22, .7); garland(k, 0, by + 4.9, -22, 4.4, by + 4.9, -22, .7); k.light(0, by + 4, -17, '#ffc67a', 150, 24); k.light(0, by + 4, 2, '#ffd9a8', 70, 22);
    k.ornFlat('coffer', 0, by + F - .02, -4, 33, 31, L, 3); k.ornFlat('round', 0, by + F - .06, -4, 7, 7, W, 7);
    // second storey, set back
    const y2 = by + F + 1; for (const x of [-12, -7.4, -2.6, 2.6, 7.4, 12]) for (const z of [7, 1]) k.pillar(x, y2, z, .3, 3.4, L); k.box(0, y2, -12, 25, 3.4, 22, D, 'wall', { solid: false }); band(k, 'figures', 0, y2 + .5, -12, 25, 22, 2.4, C); k.deco(0, y2 + 3.4, -6, 30, .5, 30, L); band(k, 'scroll', 0, y2 + 3.42, -6, 30, 30, .46, L); k.box(0, y2 - 1, -36, 25, 6, 25, D, 'wall', { solid: false }); band(k, 'figures', 0, y2 + .6, -36, 25, 25, 2.6, C); k.deco(0, y2 + 5, -36, 27, .5, 27, L);
    // the roofs: low pyramids on the front and side halls, higher ones behind, then the spire
    pyramid(k, 0, by + F + 1, 12.5, 12, 7.5, 4.6, L); for (const s of [-1, 1]) { pyramid(k, s * 13.4, by + F + 1, -2, 10, 11, 5.2, L); pyramid(k, s * 13.4, by + F + 1, -14, 9, 9, 4.4, L); pyramid(k, s * 9.6, y2 + 3.9, -3, 8.5, 8.5, 5, L); }
    pyramid(k, 0, y2 + 3.9, 3.4, 12.5, 11, 6.4, L); pyramid(k, 0, y2 + 3.9, -9, 17, 15, 10.5, L); pyramid(k, 0, y2 + 3.9, -20, 15, 8, 9, L, { bells: false });
    cluster(k, 0, y2 + 5.5, -36, 23, 31, L, { flag: '#f0872a', rich: 1 });
    // the walled walk round the temple (parkota) with its corner shrines
    const R = 62, zc = -14; for (const s of [-1, 1]) { k.box(s * (R + 3), 0, zc, .6, 5.2, 2 * R, C, 'wall'); k.deco(s * R, 5, zc, 7.4, .5, 2 * R, L); for (let i = 0; i < 26; i++) k.pillar(s * (R - 3), 0, zc - R + 3 + i * 4.7, .28, 5, L, { sq: 1 }); } k.box(0, 0, zc - R - 3, 2 * R, 5.2, .6, C, 'wall'); k.deco(0, 5, zc - R, 2 * R, .5, 7.4, L); for (let i = 0; i < 26; i++) k.pillar(-R + 3 + i * 4.7, 0, zc - R + 3, .28, 5, L, { sq: 1 });
    for (const [x, z] of [[-R, zc - R], [R, zc - R], [-R, zc + R], [R, zc + R]]) { k.box(x, 0, z, 11, 6, 11, C, 'wall'); band(k, 'shrine', x, 1.4, z, 11, 11, 3, L); k.shikhara(x, 6, z, 9.4, 14, L, { gold: 1, flag: '#f0872a' }); }
    for (const s of [-1, 1]) for (const z of [40, 58, 76]) { k.scatter('bush', [[s * 14, 0, z, 1.2, 1], [s * 17, 0, z, 1.1, 2]]); k.cyl(s * 10, 0, z, .09, 5, '#6b5a3c', 'smooth', { s: 8 }); k.ball(s * 10, 5.1, z, .3, .36, .3, '#fff1cf', 'glow'); } k.ring('tree', 60, 98, 150);
    return { start: [0, 88, 0, 15, -18], stops: [[0, 46, 0, 14, -10], [-24, 34, -1, 13, -10], [2.6, 12, -1, 7, -20], [0, -12.5, 0, 6.4, -22], [40, 8, 0, 18, -30], [-50, -60, 0, 14, -30]], ground: '#a7ab74', R: 120 };
  },
};

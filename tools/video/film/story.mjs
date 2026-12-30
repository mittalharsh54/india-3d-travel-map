// The film "A wish on paper": a wish becomes a paper plane, sees India, falls in the rain, gets up again and brings the way home. Every flight goes through the real 3D places of the map.
const fly = (walk, n, hour, plane, cam, look, more) => ({ walk, n, hour, plane, cam, look, ...more });
export const SHOTS = {
  write: { room: 'write', n: 72 }, fold: { room: 'fold', n: 66 }, launch: { room: 'launch', n: 54 }, home: { room: 'home', n: 60 }, open: { room: 'open', n: 108 },
  india: { over: true, n: 66 },
  taj: fly('taj', 60, 7, [[1.6, 3.4, 122], [-.5, 1.1, 108], [.5, .75, 94], [.2, 1.6, 78], [-.4, 5, 62]], [[.6, 3.6, 127], [0, 2.3, 112.5], [0, 1.7, 98.5], [0, 2.2, 83], [0, 4.4, 67.5]], [[0, 14, -36], [0, 17, -36]], { track: .4, people: 70, fov: 62, size: 1.05 }),
  rhino: fly('kaziranga', 60, 9.2, [[2, 3.4, 19], [5.5, 1.5, 14.8], [9, 1.9, 12.8], [12.2, 3.3, 11.4], [16.4, 4.9, 10]], [[-2, 2.6, 21.5], [1.4, 2, 18.6], [3, 1.9, 17.4], [4, 2, 16.8], [4.6, 2.1, 16.4]], [[13, 1.2, 7.6], [13, 2, 7.6]], { track: .45, people: 0, size: 1 }),
  boat: fly('alleppey', 54, 17, [[6, 2.6, -25], [14, 1.5, -21.5], [23, 1.1, -19.5], [33, 2.4, -18.4], [44, 4.6, -16]], [[1.6, 2.8, -27.6], [9.4, 2.1, -24.4], [18, 1.9, -22.6], [27.6, 2.5, -21.8], [37.6, 3.5, -20.6]], [[36, 3.6, -10], [48, 4, -9]], { track: .55, size: 1.05 }),
  ghat: fly('varanasi', 66, 17.55, [[43, 2.8, -48], [32, 1.5, -38], [19, 1.7, -29], [8, 4, -20], [-5, 8, -14]], [[43, 3.4, -53.4], [32.6, 2.4, -43], [20.2, 2.4, -34], [9, 4, -25.2], [-3.6, 7.4, -19.4]], [[30, 11, 44], [-16, 12, 44]], { track: .4, people: 160, size: 1.05, glow: .5, hours: [17.45, 17.75] }),
  rain: fly('rootbridge', 90, 17.2, [[9, 6.6, .3], [5.5, 5.6, -.2], [2.6, 4.6, .1], [.6, 3.22, 0], [.2, 3.22, 0]], [[-5.4, 5.2, .5], [-4.6, 5, .4], [-3.9, 4.8, .3], [-3.1, 4.5, .3], [-2.4, 4.2, .3]], [[8, 5, 0], [2, 3.4, 0]], { track: .7, people: 0, wx: { rain: .95 }, fall: [18, 62], shake: 1, rest: [-.9, 0, .3], nodots: 1, size: 1 }),
  up: fly('rootbridge', 60, 11, [[.2, 3.22, 0], [.2, 3.22, 0], [.1, 3.4, 0], [-.5, 4.3, .05], [-3.6, 6.6, .1]], [[-2.4, 4.2, .3], [-2.7, 4.3, .3], [-3, 4.4, .3], [-3.2, 4.5, .3], [-3.4, 4.6, .3]], [[2, 3.4, 0], [3, 4.4, 0]], { track: .7, people: 0, wx: { rain: .7 }, clear: [0, 26], lift: 26, rest: [-.9, 0, .3], nodots: 1, size: 1 }),
  lake: fly('pangong', 84, 7.4, [[84, 14, 88], [72, 22, 78], [61, 30, 69], [48, 34, 58], [30, 37, 42]], [[88, 14.4, 91.2], [75.6, 22, 81.2], [64.4, 30, 72], [51.8, 34.4, 61.4], [34.4, 37.8, 46.2]], [[-10, 14, -16], [-14, 12, -30]], { track: .5, hours: [7.4, 8.6], people: 10, size: 1.05 }),
};
// the order of the film; say: [picture, words (| new line, *orange*), size, height]
export const CUT = [
  { id: 'write', n: 72 }, { id: 'fold', n: 66, say: [[8, 'So I gave it *wings*', 108]] }, { id: 'launch', n: 54, say: [[10, 'and let it *go*', 116]] },
  { id: 'india', n: 66, dir: 'map/film-map/india', over: 'india', cloud: 1, say: [[20, 'It had all of *India*|to choose from', 98]] },
  { id: 'taj', n: 60, say: [[4, 'It beat the *crowds*', 108]], tag: 'Taj Mahal, Agra' }, { id: 'rhino', n: 60, say: [[4, 'It met the *locals*', 112]], tag: 'Kaziranga, Assam' }, { id: 'boat', n: 54, say: [[4, 'It took the *slow* road', 104]], tag: 'Alappuzha, Kerala' }, { id: 'ghat', n: 66, say: [[4, 'It stayed for|the *lamps*', 112]], tag: 'Varanasi, Uttar Pradesh' },
  { id: 'rain', n: 90, flash: 1, grade: 'brightness(.84) saturate(.66) contrast(1.06)', say: [[10, 'Then it *rained*', 116]], tag: 'Root bridge, Meghalaya' }, { id: 'up', n: 60, grade: 'brightness(1.12) saturate(1.1)', say: [[24, 'It got *up*', 124]] },
  { id: 'lake', n: 84, cloud: 1, say: [[24, 'And then|it saw *this*', 116]], tag: 'Pangong Lake, Ladakh' }, { id: 'home', n: 60, say: [[4, 'It came *home*', 116]] }, { id: 'open', n: 108, say: [[46, 'with a *plan*', 120, 260]] },
];
export const END = { n: 78, ask: 'Where would|*you* send yours?', more: ['A free 3D map of India, in your browser', 'Every place here is a 3D model you can visit'] };

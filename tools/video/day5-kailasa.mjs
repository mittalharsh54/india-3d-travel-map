// Ellora: the Kailasa temple from above, over the rim of the rock, down into the court and along the stone elephants.
const fly = (n, fov, path, more) => ({ walk: 'ellora', n, hour: 10, fly: true, even: true, fov, path, people: 40, ...more });
export default {
  name: 'day5-kailasa',
  // one beat is 12 pictures (.48 s), and every cut falls on a beat
  shots: {
    top: fly(96, 60, [[20, 60, 0, 13, -10, 46], [9, 47, 0, 12, -10, 36]]),
    back: fly(84, 60, [[0, -84, 0, 14, 10, 44], [-3, -72, 0, 13, 10, 37]]),
    rim: fly(84, 62, [[16, 15, 0, 14, -10, 25], [17.4, 9, 1, 10, -14, 15]]),
    court: fly(72, 62, [[6, 5, 11, 6.6, -15, 2.2], [7.4, 1, 12, 6.2, -16, 2]]),
    elephants: fly(96, 62, [[17.4, -7, 11, 5.4, -36, 2.8], [16.8, -17, 11, 5, -44, 2.3]], { hour: 12 }),
    close: fly(72, 58, [[15.6, -21, 8, 3.6, -30, 2], [15.4, -26, 8, 3.8, -36, 1.9]], { hour: 12 }),
    front: fly(72, 62, [[4, 48, 0, 7.4, 4, 4], [-1, 36, 0, 7.6, 4, 2.8]]),
  },
  cut: [['top', 96], ['back', 84], ['rim', 84], ['court', 72], ['elephants', 96], ['close', 72], ['front', 72]],
  caps: [[0.1, 3.7, 'Carved from the *top* *down*', 124, 250], [3.94, 7.1, 'out of *one* *rock*', 140, 250], [7.36, 10.4, '*Kailasa* temple, at *Ellora*', 116, 250], [10.7, 13.3, 'About *200,000* *tonnes* of rock cut away', 100, 250], [13.56, 20.2, 'Stone *elephants* seem to *carry* it all', 104, 250], [20.4, 22.9, 'Made in the *8th* *century*', 116, 250]],
  voice: [],
  end: ['Look down from the cliff yourself', 'Free 3D map of India, in your browser'], endFor: 3, cover: 1.6,
  music: { mood: 'bright', beat: .48, drums: 8, end: 48, key: 146.83, level: .5 },
};

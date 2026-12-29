// Rani ki Vav: from the grass down level by level to the lowest storey, then a turn and a look up out of the well.
const fly = (n, fov, path, more) => ({ walk: 'ranikivav', n, hour: 11, fly: true, even: true, fov, path, people: 30, ...more });
export default {
  name: 'day5-stepwell',
  // one beat is 12 pictures (.48 s), and every cut falls on a beat
  shots: {
    above: fly(96, 60, [[18, 66, 0, -4, -10, 28], [9, 56, 0, -5, -14, 19], [2, 47, 0, -7, -18, 10]]),
    ground: fly(84, 62, [[0, 34, 0, -7, -20, 3.4], [0, 22, 0, -8, -20, .8]]),
    first: fly(72, 62, [[0, 12, 0, -9, -28, -2.6], [0, 5, 0, -10, -30, -3.6]]),
    second: fly(72, 62, [[0, -5, 0, -12, -40, -7.4], [0, -9.5, 0, -12.6, -42, -7.5]]),
    third: fly(72, 62, [[0, -28, 0, -16, -60, -13], [0, -32, 0, -16.4, -62, -13]]),
    lowest: fly(72, 62, [[0, -49, 0, -16, -77, -19], [0, -56, 0, -15.4, -80, -19]]),
    up: fly(108, 66, [[2, -73, -1, -15, -89, -18.8], [1.4, -74.5, -1, -9, -89.5, -18.8], [0, -77, 0, 1, -90, -18.8]]),
  },
  cut: [['above', 96], ['ground', 84], ['first', 72], ['second', 72], ['third', 72], ['lowest', 72], ['up', 108]],
  caps: [[.1, 1.82, 'A *temple*', 160, 250], [1.94, 3.74, 'turned *upside* *down*', 124, 250], [4, 7.1, '*Rani* *ki* *Vav*, in Gujarat', 116, 250], [7.36, 10, '*Seven* levels, going down', 116, 250], [10.24, 12.9, 'Over *500* large sculptures', 112, 250], [13.12, 15.8, '*Buried* in silt for centuries', 112, 250], [16, 18.6, 'About *28 m* deep', 124, 250], [18.9, 22.9, 'Now look *up*', 150, 1380]],
  voice: [],
  end: ['Walk down all the levels yourself', 'Free 3D map of India, in your browser'], endFor: 3, cover: 1.2,
  music: { mood: 'bright', beat: .48, drums: 8, end: 48, key: 130.81, level: .5 },
};

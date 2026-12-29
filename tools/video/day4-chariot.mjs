// Hampi: the stone chariot of the 50 rupee note, from its wheels to the whole court, then over the wall to the boulders and the round boats on the river.
const fly = (n, fov, path, more) => ({ walk: 'hampi', n, hour: 8.4, fly: true, even: true, fov, path, people: 30, ...more });
export default {
  name: 'day4-chariot',
  // one beat is 12 pictures (.48 s), and every cut falls on a beat
  shots: {
    note: fly(96, 60, [[80, 25, 66, 6.4, 11, 3], [75, 28.5, 66, 6.2, 11, 2.8], [69, 30.5, 66, 6, 11, 2.7]], { people: 12 }),
    wheel: fly(84, 52, [[75, 18, 66, 3.4, 12.8, 1.7], [71.6, 15.6, 66, 2.9, 12.8, 1.5]]),
    front: fly(72, 60, [[66, 31, 66, 5.4, 11, 2.6], [66, 25.4, 66, 5, 11, 2.3]], { people: 12 }),
    rise: fly(96, 62, [[76, 28, 65, 5, 8, 7], [86, 44, 58, 7, -12, 20]]),
    rocks: fly(84, 62, [[34, -64, -8, 7, -128, 22], [4, -88, -8, 6, -130, 13], [-14, -101, -4, 5, -132, 6]]),
    boats: fly(60, 58, [[-16, -108, 6, 1.4, -124, 3.4], [-8, -107, 8, 1, -126, 2.6]]),
    dusk: fly(84, 62, [[-62, 74, 10, 12, -30, 47], [-44, 84, 10, 14, -30, 40]], { hour: 16.8, hours: [16.8, 17.3, 17.75] }),
  },
  cut: [['note', 96], ['wheel', 84], ['front', 72], ['rise', 96], ['rocks', 84], ['boats', 60], ['dusk', 84]],
  caps: [[.1, 1.82, 'Check your *50* *rupee* note', 116, 250], [1.94, 3.74, 'This *stone* *chariot* is on it', 116, 250], [4.0, 7.1, 'It looks like a *chariot*', 116, 250], [7.36, 10, 'but it is a small *shrine*', 108, 250], [10.24, 13.8, '*Hampi* was the capital of an *empire*', 108, 250], [14.08, 17.2, 'Giant *boulders* on both banks', 116, 250], [17.4, 19.6, 'and *round* boats on the river', 116, 250], [19.84, 22.9, 'Its city fell in *1565*', 124, 250]],
  voice: [],
  end: ['Walk around the chariot yourself', 'Free 3D map of India, in your browser'], endFor: 3, cover: 1.4,
  music: { mood: 'bright', beat: .48, drums: 9, end: 48, key: 146.83, level: .5 },
};

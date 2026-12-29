// Alappuzha backwaters: a slow drift along the canal in early light, past a houseboat and across its deck, past the snake boat, then up over the water.
const fly = (n, fov, path, more) => ({ walk: 'alleppey', n, hour: 7, fly: true, even: true, fov, path, people: 24, ...more });
export default {
  name: 'day4-backwaters',
  // one beat is 15 pictures (.6 s), and every cut falls on a beat
  shots: {
    drift: fly(135, 62, [[2, -26, 31, 4.4, -6, 1.3], [12, -24.6, 38, 4.2, -5, 1.2], [21, -23, 47, 4, -4, 1.1]]),
    past: fly(120, 60, [[45, -18, 12, 3.8, -5, 1.7], [36, -17, 4, 3.6, -5, 1.6], [27, -16, -5, 3.4, -6, 1.5]]),
    deck: fly(90, 62, [[24.8, -5.55, -6, 2.6, -8, 1.8], [21.4, -5.7, -10, 2.5, -8, 1.8]]),
    snake: fly(105, 60, [[40, -25, 0, 4.4, -10, 3], [27, -26, -8, 4, -12, 2.2]]),
    above: fly(120, 62, [[-90, -11, 0, 6, -20, 18], [-68, -12, 14, 6, -18, 11]]),
  },
  cut: [['drift', 135], ['past', 120], ['deck', 90], ['snake', 105], ['above', 120]],
  caps: [[.1, 2.5, 'Slow *down*', 170, 250], [2.62, 5.3, 'This is *Alappuzha*, in Kerala', 116, 250], [5.6, 10.1, 'The *canal* is the *road* here', 116, 250], [10.4, 13.7, 'A *houseboat*: bedrooms, a deck and a *cook*', 100, 250], [14, 17.9, 'Snake boats *race* here, usually in *August*', 104, 250], [18.2, 22.6, 'More than *900 km* of lakes, rivers and *canals*', 104, 250]],
  voice: [],
  end: ['Where would you drift first?', 'Free 3D map of India, in your browser'], endFor: 3, cover: 1.6,
  music: { mood: 'calm', beat: .6, drums: 10, end: 38, key: 130.81, level: .5 },
};

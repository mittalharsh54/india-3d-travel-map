// Pangong Lake: from the turquoise shore to the deep blue, over the camp, past the yaks and the geese, and away along the lake as evening comes.
const fly = (n, fov, path, more) => ({ walk: 'pangong', n, hour: 9.2, fly: true, even: true, fov, path, people: 16, ...more });
export default {
  name: 'day3-pangong',
  // one beat is 12 pictures (.48 s), and every cut falls on a beat
  shots: {
    shore: fly(96, 66, [[40, 17, -8, -1, -26, 5], [24, 9, -24, -2, -20, 3.2], [8, -3, -22, -3, -30, 6]]),
    spit: fly(108, 66, [[-25, 34, -21, -4, -50, 22], [-20, 4, -10, -4, -80, 18], [-9, -34, 2, -2, -140, 11]]),
    high: fly(108, 66, [[76, 82, -8, 2, -10, 36], [60, 70, -8, 1, -16, 25]]),
    camp: fly(84, 62, [[72, 67, 30, 3, 44, 13], [66, 50, 26, 3, 38, 9.5]]),
    yaks: fly(108, 48, [[-25, 27, -35, 2.4, 37, 2.8], [-24.5, 35, -36, 2.2, 38, 2.3], [-28, 41.8, -36.5, 2, 36, 2.1]]),
    geese: fly(108, 52, [[-13, 23, -22, 1.8, 10, 3], [-20, 16.5, -30, 1.2, 4, 2.3], [-26, 11.5, -38, 1, 2, 2.1]]),
    east: fly(96, 66, [[-15, -8, 0, 0, -120, 7], [-7, -36, 4, 2, -160, 12]], { hour: 16, hours: [16, 17.6, 18.4] }),
  },
  cut: [['shore', 96], ['spit', 108], ['high', 108], ['camp', 84], ['yaks', 108], ['geese', 108], ['east', 96]],
  caps: [[.1, 3.7, 'Watch the *water* change', 124, 250], [3.94, 8, 'from *turquoise* to deep *blue*', 112, 250], [8.26, 12.3, '*Pangong* Lake, about *4,250 m* high', 96, 256], [12.58, 15.7, 'Past the *camp*', 140, 250], [15.94, 20, 'and the *yaks*', 140, 250], [20.26, 24.3, '*Geese* rest at the edge', 116, 250], [24.58, 28.2, 'It goes on, *far* to the east', 112, 250]],
  voice: [[.5, 'en', 'Colours shift from turquoise to deep blue.'], [5, 'en', 'A long, salty, intensely blue lake at about 4,250 m on the high plateau.'], [15.9, 'en', 'Dark woolly animals graze on the thin grass beside the lake.'], [20.3, 'en', 'Visitors pile up stones, and geese rest at the edge of the water.'], [25.1, 'en', 'The lake continues far to the east.']],
  end: ['See the whole lake yourself', 'Free 3D map of India, in your browser'], endFor: 3, cover: 6.6,
  music: { mood: 'bright', beat: .48, drums: 8, end: 59, key: 155.56, level: .42 },
};

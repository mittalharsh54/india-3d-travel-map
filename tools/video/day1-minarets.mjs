export default {
  name: 'day1-minarets',
  shots: {
    wide: { walk: 'taj', n: 140, hour: 8, fov: 60, path: [[0, 92, 0, 17, -36], [0, 79, 0, 18, -36]] },
    look: { walk: 'taj', n: 130, hour: 8, fov: 62, path: [[15, 7, 20, 10, -10], [16.5, 9, 25, 27, -10]] },
    front: { walk: 'taj', n: 210, hour: 8, fov: 58, path: [[34, 34, 25, 20, -10], [12, 36, 10, 21, -20], [-14, 34, -14, 21, -12]] },
    dusk: { walk: 'taj', n: 110, hour: 17.4, fov: 60, path: [[-3, 66, 0, 16, -36], [0, 60, 0, 17, -36]] },
  },
  cut: [['wide', 140], ['look', 130], ['front', 210], ['dusk', 110]],
  caps: [[.2, 2.5, 'Look closely at these towers'], [2.7, 5.2, 'They are not straight'], [5.5, 10, 'They lean outward, away from the tomb'], [10.4, 13.6, 'Each one is more than 40 metres tall'], [13.8, 18, 'If one ever fell, it would fall away from the tomb'], [18.6, 22, 'Did you know this about the Taj Mahal?']],
  voice: [[2, 'en', 'Four minarets lean very slightly outward, away from the tomb.'], [10.2, 'en', 'Each minaret is more than 40 metres tall. If one ever fell, it would fall away from the tomb and not onto it. Visitors cover their shoes before they step on the marble.']],
  end: ['Stand under them yourself', 'Free 3D map of India, in your browser'], cover: 7.5,
  music: { mood: 'calm', beat: .66, drums: 8, end: 34, key: 138.59, level: .34 },
};

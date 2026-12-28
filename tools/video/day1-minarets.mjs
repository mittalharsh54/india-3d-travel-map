const ORB = r => a => [r * Math.sin(a), -36 + r * Math.cos(a)];
export default {
  name: 'day1-minarets',
  // one beat is 15 pictures (.6 s), and every cut falls on a beat
  shots: {
    up: { walk: 'taj', n: 60, hour: 7.8, fly: true, fov: 62, path: [[34, 6, 25.6, 9, -10.4, 7], [32, 8, 25.6, 26, -10.4, 15], [30, 14, 25.6, 32, -10.4, 30]] },
    test: { walk: 'taj', n: 90, hour: 8.6, fly: true, even: true, fov: 40, people: 30, lines: [[22.4, -10.4, 5, 47, .13], [28.8, -10.4, 5, 47, .13]], path: [[25.6, 56, 25.6, 24, -10.4, 24], [25.6, 51, 25.6, 24, -10.4, 24]] },
    orbit: { walk: 'taj', n: 150, hour: 8.2, fly: true, even: true, fov: 60, path: [-.75, -.4, 0, .4].map(a => { const [x, z] = ORB(88)(a); return [x, z, 0, 18, -36, 40]; }) },
    fall: { walk: 'taj', n: 150, hour: 16.8, fly: true, even: true, fov: 62, path: [[30, 34, 14, 20, -30, 8], [46, 24, 14, 20, -30, 12]] },
    dusk: { walk: 'taj', n: 90, hour: 17, hours: [16.6, 18.2, 19.2], fly: true, fov: 60, path: [[0, 96, 0, 19, -36, 6], [0, 70, 0, 20, -36, 14]] },
  },
  cut: [['up', 60], ['test', 90], ['orbit', 150], ['fall', 150], ['dusk', 90]],
  caps: [[.1, 2.35, 'These towers are *not* *straight*', 134], [2.5, 4.4, 'Orange = *perfectly* upright', 112, 1120], [4.5, 5.95, 'See the *gap*?', 134, 1120], [6.1, 10.3, 'All *four* lean *outward*', 134], [10.45, 13.7, 'each over *40* *metres* tall', 124], [13.85, 15.6, 'If one ever *fell*...', 134], [15.7, 17.9, 'it would miss the *tomb*', 134], [18.1, 21.4, 'Did *you* know this?', 140]],
  voice: [[6.2, 'en', 'Four minarets lean very slightly outward, away from the tomb.'], [10.6, 'en', 'Each minaret is more than 40 metres tall. If one ever fell, it would fall away from the tomb and not onto it. Visitors cover their shoes before they step on the marble.', 7.2]],
  end: ['Stand under them yourself', 'Free 3D map of India, in your browser'], endFor: 3, cover: 4,
  music: { mood: 'calm', beat: .6, drums: 4, end: 36, key: 138.59, level: .4 },
};

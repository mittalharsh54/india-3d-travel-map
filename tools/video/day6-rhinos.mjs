// Kaziranga: a one-horned rhino up close, the jeep track, the wetland, elephants, buffalo and swamp deer, and the view from the watchtower.
const fly = (n, fov, path, more) => ({ walk: 'kaziranga', n, hour: 10, fly: true, even: true, fov, path, people: 20, ...more });
export default {
  name: 'day6-rhinos',
  // one beat is 12 pictures (.48 s), and every cut falls on a beat
  shots: {
    rhino: fly(96, 60, [[3, 15.6, 13, 1.8, 7.6, 1.8], [8, 17, 12, 1.6, 7.6, 1.6]]),
    track: fly(84, 62, [[-3.4, 60, 1, 1.2, 46, 2.9], [-4.2, 54, 0, 1.2, 36, 2.5]]),
    herd: fly(84, 60, [[4, -72, 6, 0, 0, 26], [9, -58, 9, 0, 6, 18]]),
    wetland: fly(72, 60, [[22.6, -44.6, 11.4, 1.2, -34, 2.1], [19.6, -42.6, 11.4, 1.2, -34, 1.9]]),
    elephants: fly(72, 62, [[-10, -5.9, -24.5, 2.2, -10, 2.1], [-12.4, -7.6, -25, 2, -10, 2]]),
    deer: fly(60, 58, [[21, 27, 35, 1.2, 13, 1.9], [24, 25, 35.4, 1.1, 13, 1.8]]),
    tower: fly(108, 62, [[-13.7, -53.1, 30, -1, -10, 8.9], [-13.5, -52.4, 14, -1, 10, 8.9]]),
  },
  cut: [['rhino', 96], ['track', 84], ['herd', 84], ['wetland', 72], ['elephants', 72], ['deer', 60], ['tower', 108]],
  caps: [[0.1, 3.7, 'The *one-horned* rhino', 124, 250], [3.94, 7.1, '*Kaziranga*, in Assam', 124, 250], [7.36, 10.4, 'About *two-thirds* of them live here', 108, 250], [10.7, 13.3, 'They *graze* by the water', 116, 250], [13.56, 16.2, 'Wild *elephants* feed together', 112, 250], [16.42, 18.6, '*Buffalo* and swamp *deer*', 116, 250], [18.86, 22.9, 'All this from the *watchtower*', 112, 250]],
  voice: [],
  end: ['Go on the safari in 3D', 'Free 3D map of India, in your browser'], endFor: 3, cover: 1.4,
  music: { mood: 'bright', beat: .48, drums: 8, end: 48, key: 164.81, level: .5 },
};

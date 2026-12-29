// Hawa Mahal: how many windows? Closer and closer. The drums come in, and the picture cuts, on the beat that shows the answer.
const fly = (n, fov, path, more) => ({ walk: 'hawamahal', n, hour: 8, fly: true, fov, path, people: 30, ...more });
export default {
  name: 'day2-windows',
  // one beat is 15 pictures (.6 s), and every cut falls on a beat
  shots: {
    street: fly(180, 68, [[0, 68, 0, 9, 0, 2.6], [0, 54, 0, 11, 0, 3.4], [0, 34, 0, 13.4, 0, 11]]),
    bays: fly(150, 60, [[-11, 22, -2, 13.6, 0, 12], [3, 14.5, 0, 14, 0, 14.6]], { even: true }),
    lattice: fly(120, 56, [[10, 9.4, 3, 11.4, 0, 10.4], [5, 7, -1, 12, 0, 12]], { even: true }),
    close: fly(90, 50, [[-1.6, 6.4, -.6, 13, 0, 13], [-1, 5, 0, 13.2, 0, 13.4]], { even: true }),
  },
  cut: [['street', 180], ['bays', 150], ['lattice', 120], ['close', 90]],
  caps: [[.1, 3.9, 'How many *windows* does Hawa Mahal have?', 104], [4, 7.1, 'Take a *guess*', 150], [7.2, 10.6, '*953*', 320], [10.8, 14.4, 'in the *real* palace, not in this 3D model', 110], [14.6, 21.4, 'Look for the *flowers* and the *white* lines', 110]],
  voice: [[.2, 'en', 'Every small bay has its own windows, eave and roof.'], [7.6, 'en', 'There are 953 windows in all, arranged like a honeycomb. The builder was Lal Chand Ustad. Look for the lotus and flower patterns, and for the white lines on the red and pink sandstone.']],
  end: ['How close was your guess?', 'Free 3D map of India, in your browser'], endFor: 3, cover: 2.5,
  music: { mood: 'calm', beat: .6, drums: 12, end: 36, key: 130.81, level: .36 },
};

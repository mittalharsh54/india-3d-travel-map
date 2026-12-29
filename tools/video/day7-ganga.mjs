// Varanasi: the riverfront from a boat at first light, slowly along the steps, the palaces and the leaning temple.
const fly = (n, fov, path, more) => ({ walk: 'varanasi', n, hour: 7, fly: true, even: true, fov, path, people: 40, ...more });
export default {
  name: 'day7-ganga',
  // one beat is 15 pictures (.6 s), and every cut falls on a beat
  shots: {
    dawn: fly(135, 62, [[46, -46, 16, 11, 44, 1.9], [30, -44, 4, 11, 44, 1.9]]),
    steps: fly(120, 60, [[6, -16, -12, 9, 44, 2], [-6, -17, -24, 9, 44, 2]]),
    palaces: fly(105, 60, [[-52, -20, -66, 12, 36, 2], [-62, -19, -74, 12, 36, 2]]),
    lean: fly(105, 60, [[38, -14, 59, 8, 7, 2], [46, -15, 60, 8, 7, 2]]),
    river: fly(105, 62, [[10, -78, 0, 8, 40, 22], [6, -66, 0, 8, 40, 16]]),
  },
  cut: [['dawn', 135], ['steps', 120], ['palaces', 105], ['lean', 105], ['river', 105]],
  caps: [[0.1, 5.2, 'Dawn, from a *boat*', 130, 250], [5.5, 10, '*Varanasi*, on the *Ganga*', 120, 250], [10.3, 14.2, '*Palaces* above the steps', 116, 250], [14.5, 18.4, 'A temple that *leans* at the water', 108, 250], [18.7, 22.6, 'The city has *84* ghats', 120, 250]],
  voice: [],
  end: ['Take the boat yourself', 'Free 3D map of India, in your browser'], endFor: 3, cover: 1.8,
  music: { mood: 'calm', beat: .6, drums: 9, end: 38, key: 130.81, level: .5 },
};

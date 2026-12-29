// The double-decker living root bridge of Nongriat: from the bank, from the stream, over the lower deck, and from above.
const fly = (n, fov, path, more) => ({ walk: 'rootbridge', n, hour: 10, fly: true, even: true, fov, path, people: 24, ...more });
export default {
  name: 'day6-rootbridge',
  // one beat is 12 pictures (.48 s), and every cut falls on a beat
  shots: {
    bridge: fly(96, 62, [[-5, 21, .8, 5.4, -2, 3.9], [-2.3, 18, 2.6, 5.7, -2, 4]]),
    low: fly(84, 62, [[-2.4, 18, .8, 5.8, -1, 2], [.4, 13, 1.2, 6, -1, 1.8]]),
    deck: fly(96, 64, [[-9, .1, 12, 4.2, -.4, 4.7], [-3, 0, 14, 4.8, -.4, 4.7]]),
    upper: fly(72, 64, [[-12, -2.8, 12, 8.6, -4, 9.4], [-6.5, -3.2, 14, 9.4, -4.2, 9.4]]),
    falls: fly(72, 60, [[-6.7, -7, 0, 3, -31, 1.9], [-4.6, -12, 0, 3.4, -31, 1.8]]),
    below: fly(72, 62, [[4, -20, -2, 6, 0, 1.8], [1, -16, -1, 6.4, 0, 1.8]]),
    above: fly(84, 60, [[0, -72, 0, 0, 10, 35], [0, -58, 0, 2, 8, 25]]),
  },
  cut: [['bridge', 96], ['low', 84], ['deck', 96], ['upper', 72], ['falls', 72], ['below', 72], ['above', 84]],
  caps: [[0.1, 3.7, '*Grown*, not *built*', 140, 250], [3.94, 7.1, 'A bridge of *living* *roots*', 120, 250], [7.36, 10.9, 'The *Khasi* people guide the roots across', 104, 250], [11.2, 13.8, '*Two* decks, one above the other', 112, 250], [14.1, 16.6, '*Nongriat*, in Meghalaya', 116, 250], [16.9, 19.5, 'Strong enough for *50* people', 112, 250], [19.8, 22.9, 'Thought to be *200* years old', 112, 250]],
  voice: [],
  end: ['Cross both decks yourself', 'Free 3D map of India, in your browser'], endFor: 3, cover: 1.4,
  music: { mood: 'bright', beat: .48, drums: 8, end: 48, key: 130.81, level: .5 },
};

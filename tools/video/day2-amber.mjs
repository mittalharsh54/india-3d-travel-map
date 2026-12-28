// Amber Fort: over Maota Lake to the palace, through Suraj Pol into the main courtyard, and into the hall of mirrors.
const fly = (n, fov, path, more) => ({ walk: 'amber', n, hour: 9, fly: true, fov, path, ...more });
export default {
  name: 'day2-amber',
  // one beat is 12 pictures (.48 s), and every cut falls on a beat
  shots: {
    lake: fly(96, 64, [[14, 78, -8, 19, -18, 2], [6, 66, -14, 20, -18, 3.4], [-8, 48, -20, 23, -18, 12]], { people: 0 }),
    palace: fly(96, 66, [[-76, 26, -36, 26, -30, 36], [-34, 30, -20, 26, -34, 46]], { even: true, people: 30 }),
    gate: fly(144, 68, [[46, 14, 34, 28.5, -18, 28], [37, 3, 34, 27.4, -20, 24.8], [34, -14, 34, 25.4, -42, 24], [34, -28, 26, 26, -44, 24]]),
    court: fly(96, 66, [[46, -55, 13, 28.5, -41, 23.8], [30, -47, 12, 29, -41, 29.5]]),
    hall: fly(96, 68, [[-43, -39, -48, 30, -26, 27.8], [-47, -33, -48, 30.4, -20, 28.4], [-48, -28, -48, 30.6, -18, 28.8]]),
    mirrors: fly(96, 62, [[-45.5, -27.4, -54, 32, -18, 28.6], [-49, -25.5, -42.4, 32.6, -18, 29.4]], { even: true }),
  },
  cut: [['lake', 96], ['palace', 96], ['gate', 144], ['court', 96], ['hall', 96], ['mirrors', 96]],
  caps: [[.1, 3.75, 'A *palace* above a *lake*', 124, 270], [3.94, 7.6, '*Amber* Fort, near Jaipur', 88, 1325], [7.78, 13.3, 'In through *Suraj* *Pol*, the sun gate', 100, 1215], [13.54, 17.2, 'Across the *main* courtyard', 100, 1215], [17.38, 21, 'Now look *inside*', 140], [21.22, 24.8, 'Thousands of tiny *mirrors*', 130]],
  voice: [[.5, 'en', 'A honey-coloured hill palace above Maota Lake, just outside Jaipur.'], [8.2, 'en', 'The sun gate, where armies returned.'], [13.7, 'en', 'Broad steps climb to the audience hall.'], [21.3, 'en', 'Walls set with thousands of tiny mirrors.']],
  end: ['Walk in yourself', 'Free 3D map of India, in your browser'], endFor: 3, cover: 5.5,
  music: { mood: 'bright', beat: .48, drums: 8, end: 52, key: 174.61, level: .42 },
};

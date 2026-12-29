// Tawang Monastery: over the walled town, through the painted gate, up to the courtyard, quietly before the gilded Buddha; then who needs which permit (js/fees.js, p_arunachal).
const fly = (n, fov, path, more) => ({ walk: 'tawang', n, hour: 9, fly: true, even: true, fov, path, people: 24, ...more });
export default {
  name: 'day3-tawang',
  // one beat is 13 pictures (.52 s), and every cut falls on a beat
  shots: {
    town: fly(104, 64, [[-34, 92, 0, 13, 0, 30], [-14, 80, 0, 14, -8, 21]]),
    gate: fly(117, 66, [[2.4, 64, 0, 6.4, 44, 3.4], [.6, 54, 0, 6, 44, 2.9], [.2, 48.8, 0, 5.8, 40, 2.4]]),
    steps: fly(78, 64, [[1, 27, -1, 18, -20, 10], [-.6, 6, 0, 23, -44, 20.6]]),
    court: fly(104, 62, [[-2, -10, -2, 23.4, -48, 20.6], [5, -27, 0, 25, -50, 20.6]]),
    hall: fly(169, 58, [[0, -46.6, 0, 22.2, -63, 20.6], [0, -53.4, 0, 22.5, -64, 21]], { people: 0 }),
    permit: fly(195, 64, [[48, 26, -4, 16, -34, 34], [34, 44, -4, 15, -30, 37]]),
  },
  cut: [['town', 104], ['gate', 117], ['steps', 78], ['court', 104], ['hall', 169], ['permit', 195]],
  caps: [[.1, 4, '*Tawang* Monastery', 132, 250], [4.32, 8.6, 'In through the *painted* gate', 112, 250], [8.96, 11.8, 'Up to the *courtyard*', 116, 250], [12.08, 15.9, 'Masked *dances* are held here in January', 96, 250], [16.24, 19.3, 'The *gilded* Buddha', 116, 250], [19.5, 22.6, 'in the *Dukhang* hall', 96, 256],
    [23, 25.1, 'You need a *permit* to go', 116, 250], [25.2, 27.9, 'Indians from other states: *Inner* *Line* *Permit*', 92, 250], [28, 30.55, 'Foreigners: *Protected* *Area* *Permit*', 96, 250]],
  voice: [[.4, 'en', 'India’s largest monastery, at about 3,000 m. Visitors need an Inner Line Permit.'], [8.3, 'en', 'Laid out like a small walled town.'], [12, 'en', 'Masked dances are held in this open court in January.'], [16.2, 'en', 'This hall is the Dukhang. It was built in 1860 and 1861, and repaired in 2002. The Buddha is so tall that the head reaches the floor above. Walk slowly past the old painted scrolls on the walls.', 7.35]],
  end: ['Get the permit first, then go', 'Check the official portal before you travel.', 'Free 3D map of India, in your browser'], endFor: 3, cover: 2.6,
  music: { mood: 'calm', beat: .52, drums: 8, end: 59, key: 123.47, level: .4 },
};

const plan = { before: async p => { await p.evaluate(() => document.getElementById('tab-plan').click()); await p.waitForTimeout(700); await p.evaluate(() => [...document.querySelectorAll('#plan .pre button')][0].click()); await p.waitForTimeout(6000); await p.evaluate(() => { document.getElementById('plan').scrollTop = 0; }); }, tick: async (p, i) => { if (i > 30) await p.evaluate(() => { document.getElementById('plan').scrollTop += 6; }); } };
export default {
  name: 'day1-launch',
  shots: {
    india: { n: 205, map: { from: ['home', .98, .62, .5], go: [[4, 'home', .8, .4, 0, 4.2], [118, 'taj', 6, .78, -.2, 3.2]] } },
    gate: { walk: 'taj', n: 130, hour: 9, path: [[0, 146, 0, 9, 110], [0, 134, 0, 11, 60], [0, 118, 0, 17, -36]] },
    tank: { walk: 'taj', n: 130, hour: 9, fov: 62, path: [[-7, 76, 0, 15, -36], [0, 62, 0, 17, -36]] },
    hawa: { walk: 'hawamahal', n: 65, path: [[5, 44, 0, 13, 0], [0, 36, 0, 14, 0]] },
    chariot: { walk: 'hampi', n: 65, path: [[60, 27, 66, 4, 11], [62.5, 23.5, 66, 4, 11]] },
    pangong: { walk: 'pangong', n: 65, path: [[17, 24, 2, 3.4, -60], [14, 17.5, 2, 3.4, -60]] },
    plan: { n: 110, page: plan },
  },
  cut: [['india', 205], ['gate', 130], ['tank', 130], ['hawa', 65], ['chariot', 65], ['pangong', 65], ['plan', 110]],
  caps: [[.2, 3.6, 'I built a 3D map of India'], [4, 7.8, 'Pick a place'], [8.4, 12.4, 'Step inside'], [13, 17.4, 'Look around'], [18, 24.4, 'Palaces, ruins, mountain lakes'], [25, 28.6, 'Then plan the whole trip', 72, 330]],
  voice: [[2.4, 'en', 'Shah Jahan’s white marble tomb for Mumtaz Mahal, finished in the mid-1600s on the bank of the Yamuna.'], [9, 'en', 'This red sandstone gate hides the tomb until you walk through its arch.'], [13.9, 'en', 'Halfway to the tomb, a raised marble tank mirrors the dome.']],
  label: [[8, 25]], end: ['Walk through India', 'Free, in your browser. No sign-up.', 'Made with Claude'], cover: 15,
  music: { mood: 'bright', beat: .4925, drums: 16, end: 58 },
};

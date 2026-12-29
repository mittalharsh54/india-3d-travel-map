// Where next: five places of the week, then the whole map of India.
const fly = (walk, n, hour, fov, path, more) => ({ walk, n, hour, fly: true, even: true, fov, path, people: 20, ...more });
const go = (p, lat, lon, D, tilt, s) => p.evaluate(([lat, lon, D, tilt, s]) => { const m = window.APP.map; m.go(m.view(m.X(lon), m.Z(lat), D, tilt), s); }, [lat, lon, D, tilt, s]), wait = (p, ms) => p.waitForTimeout(ms);
export default {
  name: 'day7-next',
  // one beat is 12 pictures (.48 s), and every cut falls on a beat
  shots: {
    hampi: fly('hampi', 48, 8.4, 60, [[69, 30.5, 66, 6, 11, 2.7], [66, 30, 66, 5.4, 11, 2.6]], { people: 12 }),
    ellora: fly('ellora', 48, 10, 60, [[20, 60, 0, 13, -10, 46], [14.5, 53.5, 0, 12.5, -10, 41]]),
    kaziranga: fly('kaziranga', 48, 10, 60, [[3, 15.6, 13, 1.8, 7.6, 1.8], [5.5, 16.3, 12.5, 1.7, 7.6, 1.7]]),
    bridge: fly('rootbridge', 48, 10, 62, [[-5, 21, .8, 5.4, -2, 3.9], [-3.7, 19.5, 1.7, 5.5, -2, 3.95]], { people: 24 }),
    ganga: fly('varanasi', 48, 7, 62, [[46, -46, 16, 11, 44, 1.9], [41, -45.4, 12.2, 11, 44, 1.9]], { people: 40 }),
    map: { n: 240, page: { before: async p => { await go(p, 25.3, 83, 60, .8, .1); await wait(p, 4000); }, tick: async (p, i) => { if (i === 0) await p.evaluate(() => { const m = window.APP.map; m.setPad(0, 40, 170); m.home(4); }); if (i === 126) await p.evaluate(() => { const m = window.APP.map, [x, z, d, t] = m.homeAt(); m.go(m.view(x, z + 6, d * .84, t + .06), 4.5); }); } } },
  },
  cut: [['hampi', 48], ['ellora', 48], ['kaziranga', 48], ['bridge', 48], ['ganga', 48], ['map', 240]],
  caps: [[.08, 1.86, '*Hampi*', 180, 250], [2, 3.78, '*Ellora*', 180, 250], [3.92, 5.7, '*Kaziranga*', 150, 250], [5.84, 7.62, 'Root *bridge*', 140, 250], [7.76, 9.54, '*Varanasi*', 160, 250], [9.9, 13, 'And the *whole* *map*', 104, 180], [13.3, 19, 'Where should we go *next*?', 96, 135]],
  voice: [], label: [[0, 9.6]],
  end: ['Name a place in the replies', 'Free 3D map of India, in your browser'], endFor: 3, cover: 1.4,
  music: { mood: 'bright', beat: .48, drums: 6, end: 40, key: 196, level: .5 },
};

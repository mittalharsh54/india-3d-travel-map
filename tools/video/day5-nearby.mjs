// The small local sights: the map comes closer until they appear near Jaisalmer, two are tapped and added to the trip.
const fly = (n, fov, path, more) => ({ walk: 'jaisalmer', n, hour: 10, fly: true, even: true, fov, path, people: 40, ...more });
const tap = (p, s) => p.evaluate(s => document.querySelector(s).click(), s), wait = (p, ms) => p.waitForTimeout(ms);
const go = (p, lat, lon, D, tilt, s) => p.evaluate(([lat, lon, D, tilt, s]) => { const m = window.APP.map; m.go(m.view(m.X(lon), m.Z(lat), D, tilt), s); }, [lat, lon, D, tilt, s]);
const dot = (p, name) => p.evaluate(name => { [...document.querySelectorAll('#lmarks .lm')].find(e => e.textContent.includes(name)).click(); }, name);
const HERE = [26.86, 70.93], near = async p => { await go(p, ...HERE, 5, .9, .1); await wait(p, 4000); };
export default {
  name: 'day5-nearby',
  // one beat is 12 pictures (.48 s); every cut and every tap falls on a beat
  shots: {
    fort: fly(72, 62, [[42, 92, 0, 16, 0, 25], [35, 80, 0, 16, 0, 21]], { hour: 16.8 }),
    zoom: { n: 168, page: { tick: async (p, i) => { if (i === 0) await go(p, ...HERE, 14, .8, 2.8); if (i === 84) await go(p, ...HERE, 5, .9, 2.4); } } },
    tap: { n: 252, page: { before: near, tick: async (p, i) => { if (i === 12) await dot(p, 'Kuldhara'); if (i === 96) await tap(p, '#ladd'); if (i === 144) await dot(p, 'Akal Wood Fossil Park'); if (i === 204) await tap(p, '#ladd'); } } },
  },
  cut: [['fort', 72], ['zoom', 168], ['tap', 252]],
  caps: [[.1, 2.8, 'You came for *Jaisalmer*', 108, 250], [3, 6.1, 'What *else* is near?', 104, 180], [6.3, 9.8, 'Zoom in: *small* *local* sights', 92, 180], [10.1, 13.2, 'Tap one: *Kuldhara*', 100, 180], [13.5, 15.2, '*Add* it to your trip', 100, 180], [15.4, 19.6, 'and *one* *more*', 104, 180]],
  voice: [], label: [[0, 2.88]],
  end: ['What is hiding near your next stop?', 'Free 3D map of India, in your browser'], endFor: 3, cover: 1.2,
  music: { mood: 'play', beat: .48, drums: 8, end: 41, key: 196, level: .5 },
};

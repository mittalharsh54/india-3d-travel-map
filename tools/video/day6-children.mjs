// With children: the filter "Good with children" over the wildlife parks, then the family tips on the card of Kaziranga, with "Extra care with toddlers" and its reason.
// Only wildlife parks are listed, so no place of worship is in the picture.
const fly = (n, fov, path, more) => ({ walk: 'kaziranga', n, hour: 10, fly: true, even: true, fov, path, people: 40, ...more });
const tap = (p, s) => p.evaluate(s => document.querySelector(s).click(), s), wait = (p, ms) => p.waitForTimeout(ms);
const slide = (p, i, a, b, from, to) => { if (i < a || i > b) return; const u = (i - a) / (b - a); return p.evaluate(y => { document.getElementById('explore').scrollTop = y; }, from + (to - from) * u * u * (3 - 2 * u)); };
const wild = async p => { await p.evaluate(() => { [...document.querySelectorAll('#cats button')].find(e => /Wildlife/.test(e.textContent + e.title + e.getAttribute('aria-label'))).click(); document.getElementById('fbtn').click(); document.getElementById('grip').click(); }); await wait(p, 1500); };
export default {
  name: 'day6-children',
  // one beat is 12 pictures (.48 s); every cut and every tap falls on a beat
  shots: {
    elephants: fly(72, 60, [[-10.4, -5.6, -24, 2.2, -10, 2], [-11.8, -7, -24.5, 2.1, -10, 1.9]]),
    filter: { n: 180, page: { before: wild, tick: async (p, i) => { if (i === 36) await tap(p, '#fkids'); if (i === 72) await tap(p, '#grip'); await slide(p, i, 72, 102, 0, 498); await slide(p, i, 134, 164, 498, 657); } } },
    card: { n: 216, page: { hash: '#kaziranga', before: async p => { await tap(p, '#grip'); await wait(p, 1200); }, tick: async (p, i) => { if (i === 48) await p.evaluate(() => { document.getElementById('kidsbox').open = true; }); await slide(p, i, 52, 76, 0, 112); await slide(p, i, 124, 144, 112, 222); } } },
    park: fly(84, 60, [[2, -68, 6, 0, 0, 23], [6, -61, 8, 0, 3, 19]]),
  },
  cut: [['elephants', 72], ['filter', 180], ['card', 216], ['park', 84]],
  caps: [[.1, 2.8, 'A safari with the *children*?', 104, 230], [3, 5.5, 'Tick *Good* *with* *children*', 92, 180], [5.8, 9.9, 'Parks that children *love*', 96, 180], [10.2, 12, 'Open *Kaziranga*', 104, 180], [12.2, 15, 'Tips for *families*', 104, 180], [15.2, 18.6, 'It says *why* toddlers need extra care', 88, 180], [18.9, 22, 'Now you can *plan* *it* *well*', 104, 230]],
  voice: [], label: [[0, 2.88], [18.72, 22.08]],
  end: ['Which park would your children choose?', 'Free 3D map of India, in your browser'], endFor: 3, cover: 1.2,
  music: { mood: 'bright', beat: .48, drums: 8, end: 46, key: 220, level: .5 },
};

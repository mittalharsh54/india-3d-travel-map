// The trip planner: three places of the south, first in 3D, then added to a trip in the app. The stops in order, the days with their trains, and the budget.
const fly = (walk, n, hour, fov, path, more) => ({ walk, n, hour, fly: true, even: true, fov, path, people: 24, ...more });
const tap = (p, s) => p.evaluate(s => document.querySelector(s).click(), s), wait = (p, ms) => p.waitForTimeout(ms), open = (p, id) => p.evaluate(id => window.APP.open(id), id);
const sheet = async (p, want) => { for (let k = 0; k < 5 && await p.evaluate(() => document.body.dataset.sheet) !== want; k++) { await tap(p, '#grip'); await wait(p, 700); } };
// an empty trip from Bengaluru on 10 January, then the places already added
const trip = (...ids) => async p => { await tap(p, '#tab-plan'); await wait(p, 500); for (const [id, v] of [['from', 'Bengaluru'], ['tdate', '2027-01-10']]) await p.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]); await tap(p, '#tab-explore'); await wait(p, 500); for (const id of ids) { await open(p, id); await wait(p, 1200); await tap(p, '#addtrip'); await wait(p, 500); } if (!ids.length) await open(p, 'hampi'); await wait(p, 5000); };
const plan = (want, more) => async p => { await trip('hampi', 'mysore', 'alleppey')(p); await tap(p, '#tab-plan'); await wait(p, 800); await sheet(p, want); await wait(p, 5000); await p.evaluate(() => { document.getElementById('plan').scrollTop = 0; }); if (more) await more(p); };
// scrolls the plan: [picture, scrolled to], gently from one to the next
const roll = K => async (p, i) => { const k = K.findIndex((q, j) => i >= q[0] && (!K[j + 1] || i < K[j + 1][0])), [a, x] = K[k], [b, y] = K[k + 1] || K[k], u = b > a ? (i - a) / (b - a) : 0; await p.evaluate(v => { document.getElementById('plan').scrollTop = v; }, x + (y - x) * u * u * (3 - 2 * u)); };
export default {
  name: 'day4-planner',
  // one beat is 12 pictures (.48 s); every cut and every tap falls on a beat
  shots: {
    hampi: fly('hampi', 36, 8.4, 58, [[73, 26, 66, 5.6, 11, 2.6], [70, 24, 66, 5.2, 11, 2.4]], { people: 12 }),
    mysore: fly('mysore', 36, 16.4, 60, [[31, 61, 0, 12, 0, 5], [26, 56, 0, 12, 0, 5]]),
    canal: fly('alleppey', 36, 7, 60, [[45, -18, 12, 3.8, -5, 1.7], [41, -17.5, 8, 3.7, -5, 1.7]]),
    add: { n: 180, page: { hash: '#hampi', before: trip(), tick: async (p, i) => { if ([24, 84, 144].includes(i)) await tap(p, '#addtrip'); if (i === 60) await open(p, 'mysore'); if (i === 120) await open(p, 'alleppey'); } } },
    order: { n: 84, page: { before: trip('hampi', 'mysore', 'alleppey'), tick: async (p, i) => { if (i === 6) await tap(p, '#tab-plan'); } } },
    days: { n: 156, page: { before: plan('tall'), tick: roll([[0, 380], [24, 640], [60, 640], [84, 1180], [108, 1180], [132, 1575], [156, 1575]]) } },
    budget: { n: 96, page: { before: plan('tall', async p => { await tap(p, '#budget summary'); await wait(p, 300); }), tick: roll([[0, 1900], [24, 2230], [96, 2230]]) } },
  },
  cut: [['hampi', 36], ['mysore', 36], ['canal', 36], ['add', 180], ['order', 84], ['days', 156], ['budget', 96]],
  caps: [[.06, 1.38, '*Hampi*', 190, 250], [1.5, 2.82, '*Mysore*', 190, 250], [2.94, 4.26, '*Alappuzha*', 170, 250], [4.5, 11.3, 'Tap *Add* *to* *trip* on each', 96, 180], [11.8, 14.8, 'Your stops, in *order*', 100, 180], [15.1, 21, 'Day by *day*, with the *trains*', 96, 180], [21.3, 25.1, 'Costs and times are *estimates*', 96, 180]],
  voice: [], label: [[0, 4.32]],
  end: ['Where would your trip start?', 'Free 3D map of India, in your browser'], endFor: 3, cover: 0.9,
  music: { mood: 'play', beat: .48, drums: 9, end: 52, key: 196, level: .5 },
};

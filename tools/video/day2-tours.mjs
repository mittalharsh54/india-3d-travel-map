// Themed tours in the app itself: open them, start the forts of Rajasthan, fly from fort to fort, add the whole tour to a trip.
const tap = (p, s) => p.evaluate(s => document.querySelector(s).click(), s), wait = (p, ms) => p.waitForTimeout(ms);
const sheet = async (p, want) => { for (let k = 0; k < 5 && await p.evaluate(() => document.body.dataset.sheet) !== want; k++) { await tap(p, '#grip'); await wait(p, 700); } };
// the tour is already at stop `at` (0 is the first), with the sheet low, so that the map is what one looks at
const tour = at => async p => { await tap(p, '#tourbtn'); await wait(p, 800); await tap(p, '.trcard[data-tour=rajasthan]'); await wait(p, 2500); for (let k = 0; k < at; k++) { await tap(p, '#trnext'); await wait(p, 2500); } await sheet(p, 'peek'); await wait(p, 3500); };
const next = (...at) => async (p, i) => { if (at.includes(i)) await tap(p, '#trnext'); };
export default {
  name: 'day2-tours',
  // one beat is 12 pictures (.48 s); every cut and every flight starts on a beat
  shots: {
    open: { n: 144, page: { tick: async (p, i) => { if (i === 12) await tap(p, '#tourbtn'); if (i > 36 && i <= 56) await p.evaluate(() => { document.getElementById('trailrow').scrollLeft += 12; }); if (i === 72) await tap(p, '.trcard[data-tour=rajasthan]'); } } },
    fly: { n: 228, page: { before: tour(0), tick: next(0, 60) } },
    more: { n: 240, page: { before: tour(2), tick: next(0, 60, 120, 180) } },
    add: { n: 120, page: { before: tour(6), tick: async (p, i) => { if (i === 12) await p.evaluate(() => { const g = document.getElementById('grip'); g.click(); if (document.body.dataset.sheet === 'half') g.click(); }); if (i === 60) await tap(p, '#tradd'); } } },
    plan: { n: 60, page: { before: async p => { await tour(6)(p); await tap(p, '#tradd'); await wait(p, 600); await tap(p, '#tab-plan'); await wait(p, 800); await sheet(p, 'half'); await wait(p, 6000); await p.evaluate(() => { document.getElementById('plan').scrollTop = 0; }); }, tick: async (p, i) => { if (i > 20) await p.evaluate(() => { document.getElementById('plan').scrollTop += 6; }); } } },
  },
  cut: [['open', 144], ['fly', 228], ['more', 240], ['add', 120], ['plan', 60]],
  caps: [[.1, 5.6, 'Pick a *themed* tour', 104, 250], [5.86, 14.7, 'The *forts* of Rajasthan', 88, 260], [14.98, 24.3, 'Fly from *fort* to *fort*', 104, 250], [24.58, 29.1, 'Add *all* to your trip', 104, 250], [29.38, 31.6, 'Then *plan* the days', 104, 250]],
  voice: [[9.1, 'en', 'A sheer-walled fort about 120 m above the blue houses of Jodhpur.'], [22.9, 'en', 'A hill fort with a perimeter wall about 36 km long, birthplace of Maharana Pratap.']], label: [],
  end: ['Which tour would you take?', 'Free 3D map of India, in your browser'], cover: 7,
  music: { mood: 'play', beat: .48, drums: 12, end: 66, key: 196, level: .38 },
};

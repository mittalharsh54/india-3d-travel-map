// Keep a trip: a trip of three places gets a name and is saved, then "Email this trip" is opened. The name is invented and nothing is sent.
const fly = (walk, n, hour, fov, path, more) => ({ walk, n, hour, fly: true, even: true, fov, path, people: 24, ...more });
const tap = (p, s) => p.evaluate(s => document.querySelector(s).click(), s), wait = (p, ms) => p.waitForTimeout(ms);
const sheet = async (p, want) => { for (let k = 0; k < 5 && await p.evaluate(() => document.body.dataset.sheet) !== want; k++) { await tap(p, '#grip'); await wait(p, 700); } };
const NAME = 'Winter in the south', type = (p, v) => p.evaluate(v => { const e = document.getElementById('tripname'); if (e) e.value = v; }, v), save = p => p.evaluate(() => document.querySelector('form.tname').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
const plan = (want, more) => async p => { for (const id of ['hampi', 'mysore', 'alleppey']) { await p.evaluate(id => window.APP.open(id), id); await wait(p, 1200); await tap(p, '#addtrip'); await wait(p, 500); } await tap(p, '#tab-plan'); await wait(p, 800); for (const [id, v] of [['from', 'Bengaluru'], ['tdate', '2027-01-10']]) await p.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]); await sheet(p, want); await wait(p, 5000); if (more) await more(p); };
const slide = (p, i, a, b, from, to) => { if (i < a || i > b) return; const u = (i - a) / (b - a); return p.evaluate(y => { document.getElementById('plan').scrollTop = y; }, from + (to - from) * u * u * (3 - 2 * u)); };
export default {
  name: 'day7-save',
  // one beat is 12 pictures (.48 s); every cut and every tap falls on a beat
  shots: {
    boats: fly('alleppey', 84, 17.4, 60, [[-58, -20, 0, 5, -10, 6], [-40, -20, 14, 5, -10, 4]]),
    name: { n: 216, page: { before: plan('half'), tick: async (p, i) => { if (i === 36) await tap(p, '#savetrip'); if (i === 36 || i === 48) await type(p, ''); if (i > 48 && i <= 124 && i % 4 === 0) await type(p, NAME.slice(0, (i - 48) / 4)); if (i === 144) await save(p); } } },
    email: { n: 192, page: { before: plan('tall', async p => { await tap(p, '#savetrip'); await type(p, NAME); await save(p); await wait(p, 6000); }), tick: async (p, i) => { await slide(p, i, 6, 54, 0, 267); if (i === 84) await p.evaluate(() => { document.getElementById('mail').open = true; }); await slide(p, i, 86, 104, 267, 347); } } },
    chariot: fly('hampi', 60, 17.2, 58, [[73, 26, 66, 5.6, 11, 2.6], [70, 24, 66, 5.2, 11, 2.4]], { people: 12 }),
  },
  cut: [['boats', 84], ['name', 216], ['email', 192], ['chariot', 60]],
  caps: [[.1, 3.3, 'Keep the trip you *planned*', 108, 250], [3.6, 5, 'Tap *Save* *trip*', 104, 180], [5.2, 9, 'Give it a *name*', 104, 180], [9.3, 11.8, '*Saved* in your browser', 86, 175], [12.2, 15.2, 'Want to *share* it?', 104, 180], [15.4, 19.5, '*Email* *this* *trip*: you choose who gets it', 84, 180], [19.8, 22, 'Now just *go*', 124, 250]],
  voice: [], label: [[0, 3.36], [19.68, 22.08]],
  end: ['What would you name yours?', 'Free 3D map of India, in your browser'], endFor: 3, cover: 1.4,
  music: { mood: 'play', beat: .48, drums: 7, end: 46, key: 220, level: .5 },
};

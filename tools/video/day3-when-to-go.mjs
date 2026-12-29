// Right place, wrong month: the app's own "Weather by month" for Pangong Lake and for a beach in Goa, January against July.
const ease = u => (u = Math.max(0, Math.min(1, u)), u * u * (3 - 2 * u)), wait = (p, ms) => p.waitForTimeout(ms);
const sheet = async (p, want) => { for (let k = 0; k < 5 && await p.evaluate(() => document.body.dataset.sheet) !== want; k++) { await p.evaluate(() => document.querySelector('#grip').click()); await wait(p, 700); } };
// only the weather section open, as after a tap on it; the card at its top
const ready = want => async p => { await p.evaluate(() => { for (const d of document.querySelectorAll('#card details')) d.open = d.id === 'wxbox'; }); await sheet(p, want); await wait(p, 6000); await p.evaluate(() => { document.getElementById('explore').scrollTop = 0; }); };
// how far to scroll: the weather section's heading under the card's header, then (the last line of the section, a hand above the foot) the note on averages
const goal = (p, what) => p.evaluate(what => { const e = document.getElementById('explore'), y = q => e.scrollTop + document.querySelector(q).getBoundingClientRect().top; globalThis.SCR = { from: e.scrollTop, to: what === 'note' ? y('#wxbox p.note:last-of-type') - 700 : y('#wxbox') - 234 }; }, what);
const scroll = async (p, i, a, b, what) => { if (i === a) await goal(p, what); if (i >= a && i <= b) await p.evaluate(u => { document.getElementById('explore').scrollTop = SCR.from + (SCR.to - SCR.from) * u; }, ease((i - a) / (b - a))); };
// a finger on the temperature chart: month 0 is January, 6 is July
const finger = (p, m) => p.evaluate(m => { const s = document.querySelector('#wxbox svg.wx'), b = s.getBoundingClientRect(), W = +s.getAttribute('width'); s.dispatchEvent(new PointerEvent('pointermove', { clientX: b.left + b.width * (30 + (W - 30) / 12 * (m + .5)) / W, clientY: b.top + 60, bubbles: true })); }, m);
const slide = async (p, i, jan, a, b) => { if (i >= jan && i < a) await finger(p, 0); else if (i >= a) await finger(p, 6 * ease((i - a) / (b - a))); };
const palolem = { walk: 'goabeach', hour: 10, fov: 66, even: true, path: [[40, 20, -20, 2, -10], [32, 15, -30, 2, -12]] };
export default {
  name: 'day3-when-to-go', time: '2026-12-29T03:07:00Z',
  // one beat is 12 pictures (.48 s); every cut, and every change of month, falls on a beat
  shots: {
    sunny: { ...palolem, n: 48, month: 1, people: 40, fly: true, path: [[42, 21, -20, 2, -10, 7], [38, 18.5, -23, 2, -10.5, 6.4]] },
    rain: { ...palolem, n: 72, month: 7, people: 4, wx: { rain: 1, over: 1 }, fly: true, path: [[38, 18.5, -23, 2, -10.5, 6.4], [32, 15, -28, 2, -11.5, 5.5]] },
    lake: { n: 252, page: { hash: '#pangong', before: async p => { await ready('half')(p); await p.evaluate(() => { const m = window.APP.map, q = m.by.pangong, v = m.view(q.x, q.z, 330, .72, -.5); m.fly = null; m.cam.position.copy(v.p); m.ctl.target.copy(v.t); m.dirty = true; }); await wait(p, 6000); },
      tick: async (p, i) => { if (i === 0) await p.evaluate(() => { window.APP.map.flyTo('pangong'); }); if (i === 48) await p.evaluate(() => document.querySelector('#grip').click()); await scroll(p, i, 60, 88, 'months'); await slide(p, i, 96, 144, 186); } } },
    goa: { n: 276, page: { hash: '#goabeach', before: ready('tall'), tick: async (p, i) => { await scroll(p, i, 20, 50, 'months'); await slide(p, i, 60, 108, 144); await scroll(p, i, 198, 222, 'note'); } } },
  },
  cut: [['sunny', 48], ['rain', 72], ['lake', 144], ['lake', 108, 144], ['goa', 108], ['goa', 168, 108]],
  caps: [[.1, 1.86, 'Right *place*', 128, 300], [1.98, 3.3, 'wrong *month*', 128, 300], [3.42, 4.74, 'It *ruins* trips', 128, 300],
    [4.9, 8.5, '*Pangong* Lake, Ladakh', 92, 250], [8.66, 10.46, '*January*: days of *-7°C*', 88, 254], [10.62, 12.16, 'Slide to *July*', 92, 250], [12.3, 14.8, '*July*: days of *21°C*', 92, 250],
    [14.96, 17.1, 'Now a *beach* in Goa', 92, 250], [17.3, 19.1, '*January*: *1 mm* of rain', 88, 254], [19.22, 20.56, 'Slide to *July*', 92, 250], [20.7, 22.7, '*July*: *829 mm* of rain', 88, 254], [22.85, 25.8, 'Usual *averages*, not a *forecast*', 84, 176]],
  voice: [[5.0, 'en', 'Pangong Lake'], [15.0, 'en', 'A palm-lined crescent in quieter south Goa.']], label: [[0, 4.8]],
  end: ['Pick the right month first', 'Free 3D map of India, in your browser'], endFor: 3, cover: 3,
  music: { mood: 'play', beat: .48, drums: 4, end: 54, key: 185, level: .38 },
};

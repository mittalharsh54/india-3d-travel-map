// the same card in five languages; each voice reads the line that stands on it
const D = 'The ruined capital of the Vijayanagara empire, among giant boulders.';
const card = (lang, tap) => ({ hash: '#hampi', lang, css: '#areabtn{visibility:hidden!important}', before: async p => { await p.waitForTimeout(6000); await p.evaluate(() => { document.getElementById('explore').scrollTop = 0; }); },
  tick: async (p, i) => { if (i > 6 && i <= 34) await p.evaluate(() => { document.getElementById('explore').scrollTop += 5; }); if (i === tap) await p.evaluate(() => { const r = document.getElementById('langbox').getBoundingClientRect(); console.log(r.top); }); } });
const L = [['en', 145], ['hi', 130], ['ta', 165], ['bn', 135], ['gu', 215]];
export default {
  name: 'day1-languages', shots: Object.fromEntries(L.map(([l, n]) => [l, { n, page: card(l) }])), cut: L,
  capTop: 418, pill: true, caps: [[.2, 2.5, 'One map, eleven languages', 72], [2.7, 5.4, 'English', 120], [5.7, 10.3, 'हिन्दी', 130], [10.6, 16.5, 'தமிழ்', 120], [16.9, 21.6, 'বাংলা', 130], [22, 29.8, 'ગુજરાતી', 130]],
  voice: [[.7, 'en', D], [5.9, 'hi', D], [10.7, 'ta', D], [16.9, 'bn', D], [22, 'gu', D]], label: [],
  end: ['Which language next?', 'English and ten Indian languages. Free, in your browser.'], cover: 7,
  music: { mood: 'play', beat: .5, drums: 4, end: 60, key: 164.81, level: .42 },
};

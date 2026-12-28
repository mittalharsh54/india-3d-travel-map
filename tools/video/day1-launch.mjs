// What a visitor can do with the map. Music only: no voice.
const plan = { before: async p => { await p.evaluate(() => document.getElementById('tab-plan').click()); await p.waitForTimeout(700); await p.evaluate(() => [...document.querySelectorAll('#plan .pre button')][0].click()); await p.waitForTimeout(6000); await p.evaluate(() => { document.getElementById('plan').scrollTop = 0; }); }, tick: async (p, i) => { if (i > 30) await p.evaluate(() => { document.getElementById('plan').scrollTop += 6; }); } };
// the Taj Mahal's card, section after section, 52 pictures each
const PARTS = ['kidsbox', 'wxbox', 'costbox', 'accessbox', 'nearbox'], EACH = 52;
const info = { hash: '#taj', css: '#areabtn{visibility:hidden!important}', before: async p => { await p.waitForTimeout(5000); await p.evaluate(P => { for (const i of P) document.getElementById(i).open = true; }, PARTS); await p.waitForTimeout(1500); await p.evaluate(P => { const e = document.getElementById('explore'); window.VY = P.map(i => document.getElementById(i).offsetTop - 72); e.scrollTop = VY[0]; }, PARTS); },
  tick: async (p, i) => { await p.evaluate(([i, n]) => { const k = Math.min(VY.length - 1, Math.floor(i / n)), t = Math.min(1, (i % n) / 14), a = VY[Math.max(0, k - 1)], g = t * t * (3 - 2 * t); document.getElementById('explore').scrollTop = a + (VY[k] - a) * g; }, [i, EACH]); } };
const hindi = { hash: '#hampi', lang: 'hi', css: '#areabtn{visibility:hidden!important}', before: async p => { await p.waitForTimeout(6000); await p.evaluate(() => { document.getElementById('explore').scrollTop = 0; }); }, tick: async (p, i) => { if (i > 6 && i <= 34) await p.evaluate(() => { document.getElementById('explore').scrollTop += 5; }); } };
const fly = (walk, n, hour, a, b, more) => ({ walk, n, hour, fly: true, even: true, fov: 72, path: [a, b], ...more });
export default {
  name: 'day1-launch',
  // one beat is 12 pictures (.48 s), and every cut falls on a beat
  shots: {
    gate: { walk: 'taj', n: 96, hour: 8.4, fly: true, fov: 74, people: 90, path: [[0, 150, 0, 9, 90, 1.9], [0, 132, 0, 11, 40, 2.4], [0, 104, 0, 16, -36, 6], [0, 66, 0, 20, -36, 13]] },
    amber: fly('amber', 36, 8.2, [52, 84, 0, 14, 0, 34], [30, 74, 0, 17, 0, 40]),
    hawa: fly('hawamahal', 36, 7.8, [-34, 44, 0, 9, 0, 5], [-20, 36, 0, 12, 0, 13]),
    gopuram: fly('meenakshi', 36, 8.6, [24, 100, 0, 22, 40, 34], [10, 104, 0, 28, 40, 44]),
    victoria: fly('victoria', 36, 16.9, [62, 78, 0, 10, 0, 16], [40, 78, 0, 13, 0, 26]),
    india: { n: 205, map: { from: ['home', .98, .62, .5], go: [[4, 'home', .8, .4, 0, 4.2], [118, 'taj', 6, .78, -.2, 3.2]] } },
    hours: { walk: 'taj', n: 96, hour: 6, hours: [6.7, 7.3, 12, 17, 17.8, 19.5], fly: true, even: true, fov: 66, path: [[-26, 84, 0, 15, -20, 20], [26, 84, 0, 15, -20, 20]] },
    rain: { walk: 'alleppey', n: 48, hour: 15, month: 7, wx: { rain: .9 }, fly: true, even: true, fov: 72, path: [[34, 26, 0, 3, -8, 12], [22, 20, 0, 3, -8, 8]] },
    info: { n: PARTS.length * EACH, page: info },
    hindi: { n: 75, page: hindi }, ta: { n: 0, page: {} }, bn: { n: 0, page: {} }, gu: { n: 0, page: {} },
    plan: { n: 110, page: plan },
  },
  cut: [['gate', 96], ['amber', 36, 0, , .12], ['hawa', 36, 0, , .12], ['gopuram', 36, 0, , .12], ['victoria', 36, 0, , .12], ['india', 96, 100], ['hours', 96], ['rain', 48], ['info', 36, 0], ['info', 36, 52], ['info', 36, 104], ['info', 36, 156], ['hindi', 12, 0], ['ta', 12, 0], ['bn', 12, 0], ['gu', 12, 0], ['plan', 48, 26]],
  caps: [[.1, 1.9, 'Walk into the *Taj* *Mahal*', 140], [1.96, 3.8, 'from your *phone*', 140], [3.88, 5.24, '*Amber* Fort', 140], [5.32, 6.68, '*Hawa* Mahal', 140], [6.76, 8.12, '*Meenakshi* Temple', 104, 1440], [8.2, 9.56, '*Victoria* Memorial', 130, 1200], [9.68, 13.4, 'All of *India* in *3D*', 140],
    [13.52, 17.2, 'Pick any *hour* of the day', 130, 1200], [17.36, 19.1, 'and any *weather*', 140], ...['Going with *children*?', 'When is it *cool*?', 'What does it *cost*?', 'How do I *get* *there*?'].map((t, i) => [19.24 + i * 1.44, 20.6 + i * 1.44, t, 92, 250]), [25, 26.8, 'In *10* *languages*', 104, 240], [26.92, 28.72, '*Plan* the whole trip', 100, 245]],
  voice: [], label: [[0, 9.55], [13.45, 19.1]], end: ['Where will you go first?', 'Free, in your browser. No sign-up.', 'Made with Claude'], endFor: 3, cover: 6.3,
  music: { mood: 'bright', beat: .48, drums: 8, end: 60 },
};

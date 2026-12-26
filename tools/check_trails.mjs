// Checks the themed tours (js/trails.js) in a headless browser: the row of tours in the Explore panel, the tour bar over the
// place card, Play, "Add all to my trip", how a tour ends, the phone sheet at each height, and reduced motion.
// One browser, one page at a time.
// usage:  export NODE_PATH=$(npm root -g); node tools/check_trails.mjs [base url] [names of checks ...]
//         base url defaults to http://localhost:8123; checks: desktop phone small landscape reduced
// The page skips its opening (window.INTRO = 'off') and Play stays 1.5 s at a stop instead of 9 (window.TRAILS). Timed
// behaviour is followed by the clock: nothing here waits on frames, which come about three a second in a headless browser.
// A console error fails the run, with one exception that is listed and not counted: photos of places that are not found
// (assets/photos/...), which have nothing to do with the tours.
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
import { PLACES } from '../js/places.js'; import { KIDS } from '../js/kids.js';
const args = process.argv.slice(2), base = (args[0] && /^https?:/.test(args[0]) ? args.shift() : 'http://localhost:8123').replace(/\/(index\.html)?$/, ''), only = args, URL = base + '/index.html';
const WAIT = 1.5, SETTLE = .5, STOP = (WAIT + SETTLE) * 1000;   // seconds at a stop, the longest wait for a flight to end, and the two together in ms
let failed = 0, passed = 0; const notes = new Set(), BY = Object.fromEntries(PLACES.map(p => [p.id, p]));
const ok = (c, msg, extra) => { console.log((c ? '  ok    ' : '  FAIL  ') + msg + (extra === undefined ? '' : '   [' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) + ']')); c ? passed++ : failed++; return !!c; };
// the tours as the brief lists them; the tenth is worked out by the page from js/kids.js
const WANT = [
  ['World Heritage wonders', 'taj qutub khajuraho ajanta ellora hampi mahabalipuram konark'], ['Forts and palaces of Rajasthan', 'amber hawamahal mehrangarh jaisalmer udaipur chittor kumbhalgarh'],
  ['Himalayan heights', 'srinagar gulmarg leh pangong manali shimla darjeeling gangtok'], ['Coast and islands', 'goabeach gokarna varkala kanyakumari pondicherry radhanagar lakshadweep'],
  ['Wild India', 'corbett ranthambore kaziranga sundarbans kanha bandhavgarh gir periyar'], ['Sacred places of many faiths', 'amritsar lotus fatehpur varanasi bodhgaya meenakshi oldgoa mountabu'],
  ['The south: temples, hills and backwaters', 'mysore hampi meenakshi thanjavur munnar alleppey fortkochi rameswaram'], ['The north-east', 'kaziranga majuli kamakhya tawang rootbridge nohkalikai kohima loktak'],
  ['Waterfalls and lakes', 'dudhsagar jog chitrakote nohkalikai pangong chilika loktak nainital'], ['Good with children', null]];

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
// o: { w, h, touch, reduced }
async function page(o = {}) {
  const cx = await browser.newContext({ viewport: { width: o.w || 1280, height: o.h || 800 }, deviceScaleFactor: 1, hasTouch: !!o.touch, isMobile: !!o.touch, reducedMotion: o.reduced ? 'reduce' : 'no-preference' });
  await cx.addInitScript(() => { try { localStorage.getItem('india3d.lang') || localStorage.setItem('india3d.lang', '"en"'); } catch { } });   // not the first-visit language box
  const pg = await cx.newPage(), errs = [];
  pg.on('console', m => { if (m.type() !== 'error') return; const u = m.location()?.url || '', t = m.text(); if (/assets\/photos\//.test(u)) return void notes.add('not found, and not part of the tours: ' + u.replace(base, '')); errs.push(t.slice(0, 240) + (u ? '  <' + u.replace(base, '') + '>' : '')); });
  pg.on('pageerror', e => errs.push('page error: ' + e.message));
  await pg.addInitScript(`window.INTRO = 'off'; window.TRAILS = { wait: ${WAIT}, settle: ${SETTLE} };`);
  await pg.goto(URL, { waitUntil: 'commit' });
  await pg.waitForFunction(() => window.APP && (!document.getElementById('load') || document.getElementById('load').hidden), null, { timeout: 120000, polling: 200 });
  const until = (f, a, ms = 15000) => pg.waitForFunction(f, a, { timeout: ms, polling: 100 }).then(() => true, () => false);
  const press = s => o.touch ? pg.tap(s) : pg.click(s);
  // what the visitor can see of the tour, read from the page
  const see = () => pg.evaluate(() => {
    const $ = i => document.getElementById(i), vis = e => !!e && !e.closest('[hidden]') && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0, m = window.APP.map, t = m.ctl.target;
    return { bar: vis($('trailbar')), title: $('trtitle')?.textContent || '', count: $('trcount')?.textContent || '', name: $('trname')?.textContent || '', note: vis($('trnote')) ? $('trnote').textContent : '', live: $('trsay')?.textContent || '',
      card: $('card').hidden ? null : document.querySelector('#card h2')?.textContent || '', list: vis($('finder')), play: vis($('trplay')) ? $('trplay').getAttribute('aria-label') : null, next: vis($('trnext')) ? $('trnext').getAttribute('aria-label') : null, nextText: $('trnext')?.textContent.trim() || '',
      prevOff: !!$('trprev')?.disabled, add: vis($('tradd')) ? $('tradd').getAttribute('aria-label') : null, trip: $('tripcount').hidden ? 0 : +$('tripcount').textContent, toast: $('toast').classList.contains('on') ? $('toast').textContent : '', said: $('toast').textContent,
      sel: m.sel ? m.sel.p.id : null, fly: !!m.fly, at: [t.x, t.z], sheet: document.body.dataset.sheet || '', inside: window.APP.inside, focus: document.activeElement?.id || document.activeElement?.tagName || '', st: window.TRAILS.state ? window.TRAILS.state() : null };
  });
  // how the bar or the row sits on the page: boxes of what is shown, anything smaller than 44 px to press, any text under 13 px, anything cut off
  const fit = root => pg.evaluate(root => {
    const R = document.getElementById(root), shown = e => !e.closest('[hidden]') && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0, P = document.getElementById('panel').getBoundingClientRect(), b = R.getBoundingClientRect();
    const btn = [...R.querySelectorAll('button')].filter(shown).map(e => { const r = e.getBoundingClientRect(); return { id: e.id || e.dataset.tour || e.getAttribute('aria-label'), nav: e.classList.contains('trnav'), w: Math.round(r.width), h: Math.round(r.height), l: r.left, r: r.right, t: r.top, b: r.bottom, name: e.getAttribute('aria-label') || e.textContent.trim() }; });
    const text = [...R.querySelectorAll('*')].filter(e => shown(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => ({ id: e.id || e.tagName, px: parseFloat(getComputedStyle(e).fontSize) }));
    return { box: [b.left, b.top, b.right, b.bottom].map(Math.round), panel: [P.left, P.top, P.right, P.bottom].map(Math.round), view: [innerWidth, innerHeight], small: btn.filter(x => !x.nav && (x.w < 44 || x.h < 44)).map(x => `${x.id} ${x.w}x${x.h}`), nav: btn.filter(x => x.nav).length, tiny: text.filter(x => x.px < 13).map(x => `${x.id} ${x.px}px`), nameless: btn.filter(x => !x.name).map(x => x.id),
      addLines: (() => { const e = R.querySelector('#tradd span'); return e && shown(e) ? Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)) : 0; })(),
      out: btn.filter(x => x.l < b.left - .5 || x.r > b.right + .5 || x.b > innerHeight + .5 || x.t < b.top - .5 || x.t < P.top - .5).map(x => x.id), wide: R.scrollWidth > R.clientWidth + 1, n: btn.length,
      cut: [...R.querySelectorAll('#trtitle, #trname, .trcard b')].filter(e => shown(e) && e.scrollWidth > e.clientWidth + 1).map(e => e.id || e.textContent), lines: [...R.querySelectorAll('.trcard b')].map(e => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight))) };
  }, root);
  const sheetTo = async want => { for (let k = 0; k < 5 && (await pg.evaluate(() => document.body.dataset.sheet)) !== want; k++) { await pg.tap('#grip'); await pg.waitForTimeout(450); } return (await pg.evaluate(() => document.body.dataset.sheet)) === want; };
  return { pg, cx, errs, until, press, see, fit, sheetTo, wait: ms => pg.waitForTimeout(ms), T: (f, a) => pg.evaluate(f, a), close: () => cx.close() };
}
const clean = (p, what) => ok(!p.errs.length, `${what}: no page errors and no console errors`, p.errs.length ? p.errs.slice(0, 4) : undefined);
const count = (p, t, ms) => p.until(t => document.getElementById('trcount').textContent === t && !document.getElementById('trailbar').hidden, t, ms);
const near = (s, id, tol = .6) => { const q = s.by[id]; return Math.hypot(s.at[0] - q[0], s.at[1] - q[1]) <= tol; };

// ---- the whole of it at one size ----
async function tours(o, what) {
  const p = await page(o), ph = !!o.touch, short = ph && o.h < 900 /* a phone at half shows the bar as one row (css/trails.css): the note is said in the toast, and Previous and the trip button are in the bar when the sheet is tall */, NOTE = 'Eight sites on the UNESCO World Heritage list.';
  try {
    const by = await p.T(() => Object.fromEntries(Object.entries(window.APP.map.by).map(([k, v]) => [k, [v.x, v.z]]))), see = async () => ({ ...(await p.see()), by });
    if (ph) ok(await p.sheetTo('half'), 'the sheet is lifted to half, as a visitor would');
    // -- the row --
    await p.until(() => document.querySelector('#trailrow .trcard img')?.dataset.ok === '1', null, 6000);   // its sheet of small pictures is fetched when the card comes into view
    const row = await p.T(() => { const R = document.getElementById('trailrow'), E = document.getElementById('explore').getBoundingClientRect(), S = document.getElementById('trails').getBoundingClientRect(), L = document.querySelector('#list li')?.getBoundingClientRect(), c0 = R?.querySelector('.trcard');
      return { n: R ? R.querySelectorAll('.trcard').length : 0, cards: R ? [...R.querySelectorAll('.trcard')].map(b => [b.querySelector('b')?.textContent, b.querySelector('span')?.textContent, !!b.querySelector('img'), b.getBoundingClientRect().height]) : [], head: document.getElementById('trailsh')?.textContent, note: document.getElementById('trailnote')?.textContent,
        sideways: !!R && R.scrollWidth > R.clientWidth + 40 && getComputedStyle(R).overflowX !== 'visible', top: S.top, bottom: S.bottom, eTop: E.top, eBottom: Math.min(E.bottom, innerHeight), scrolled: document.getElementById('explore').scrollTop, pic: !!c0 && c0.querySelector('img').dataset.ok === '1', lucky: document.getElementById('lucky').getBoundingClientRect().bottom, listTop: L ? L.top : null, tours: window.TRAILS.state().tours }; });
    ok(row.n === 10, 'the row shows ten tours', row.n);
    ok(row.head === 'Themed tours' && row.note === 'Our own pick, not a ranking.', 'it is headed "Themed tours" and the quiet line stands beside it', [row.head, row.note]);
    ok(row.cards.every((c, k) => c[0] === WANT[k]?.[0] && c[1] === `${row.tours[k].ids.length} places` && c[2]), 'each card has a picture, its title and its number of places, in the order of the brief', row.cards.map(c => `${c[0]}: ${c[1]}`).join(' | '));
    ok(WANT.every(([, s], k) => !s || row.tours[k].ids.join(' ') === s) && row.tours.every(t => t.ids.every(d => BY[d])), 'the nine typed tours hold exactly the listed stops, and every stop is a place of js/places.js');
    { const kid = row.tours[9].ids, top = Math.max(...Object.values(KIDS).map(k => k[0])); ok(kid.length === 8 && new Set(kid).size === 8 && kid.every(d => KIDS[d][0] === top && !KIDS[d][2]), '"Good with children" is eight places with the top rating of js/kids.js and no caution for toddlers', kid.join(' ')); }
    ok(row.sideways, 'the row scrolls sideways'); ok(row.pic, 'the picture of the first card has loaded');
    { const nav = (await p.fit('trails')).nav;
      if (ph) ok(nav === 0, 'a touch screen swipes the row: the two mouse buttons beside the heading are not shown', nav);
      else { await p.press('.trnav[data-to="1"]'); const moved = await p.until(() => document.getElementById('trailrow').scrollLeft > 100 && !document.querySelector('.trnav[data-to="-1"]').disabled, null, 6000);
        ok(nav === 2 && moved, 'with a mouse, "More tours" beside the heading moves the row on, and "Earlier tours" then works', { shown: nav, scrollLeft: await p.T(() => Math.round(document.getElementById('trailrow').scrollLeft)) });
        await p.T(() => { document.getElementById('trailrow').scrollLeft = 0; }); await p.wait(300); } }
    ok(row.scrolled === 0 && row.top >= row.lucky - 1 && row.bottom <= row.eBottom + .5, 'the row is in view without scrolling, under "Surprise me"', { rowBottom: Math.round(row.bottom), panelBottom: Math.round(row.eBottom) });
    { const f = await p.fit('trails'); ok(!f.small.length && !f.tiny.length && !f.nameless.length, 'tour cards are at least 44 px high, text is at least 13 px, every card has a name', { small: f.small, tiny: f.tiny });
      ok(!f.cut.length && Math.max(...f.lines) <= 2 && new Set(row.cards.map(c => Math.round(c[3]))).size === 1, 'every title is whole, on one or two lines, and the cards are one height', { cut: f.cut, lines: f.lines, height: Math.round(row.cards[0][3]) }); }
    if (ph) { await p.sheetTo('tall'); const y = await p.T(() => { const L = document.querySelector('#list li')?.getBoundingClientRect(); return L ? [Math.round(L.top), Math.round(L.bottom), innerHeight, document.getElementById('explore').scrollTop] : null; }); ok(!!y && y[3] === 0 && y[0] <= y[2] - 80, 'with the sheet tall the place list is still on the screen, unscrolled: at least 80 px of its first row, the picture and the name', y); await p.sheetTo('half'); }
    else ok(row.listTop != null && row.listTop < row.eBottom - 60, 'the place list is still on the screen under the row', { listTop: Math.round(row.listTop), panelBottom: Math.round(row.eBottom) });

    // -- starting a tour --
    await p.press('.trcard[data-tour=heritage]'); ok(await count(p, '1 of 8'), 'starting "World Heritage wonders" shows the tour bar at 1 of 8');
    let s = await see();
    ok(s.card === 'Taj Mahal' && s.name === 'Taj Mahal' && s.title === 'World Heritage wonders' && s.sel === 'taj' && !s.list, 'stop 1 is the Taj Mahal: its card is open and it is the place selected on the map', [s.card, s.name, s.sel]);
    { const c = await p.T(() => ['stepin', 'addtrip', 'cardback', 'saveit', 'kidsbox', 'wxbox', 'whenbox', 'costbox'].filter(d => !document.querySelector('#card #' + d)));
      ok(!c.length, 'it is the ordinary card: Step inside, Add to trip, Save, the guide for visiting with children, the weather, opening hours and costs are there', c.length ? 'missing: ' + c.join(' ') : undefined); }
    ok(short ? !s.note && s.said === NOTE : s.note === NOTE, short ? 'a phone has no room for the one-line note in the bar at half: it is said in the toast' : 'the first stop shows the one-line note of the tour in the bar', [s.note, s.said]);
    ok(s.live === '1 of 8: Taj Mahal' && await p.T(() => document.getElementById('trsay').getAttribute('aria-live') === 'polite'), 'the stop is announced politely as "1 of 8: Taj Mahal"', s.live);
    ok(s.prevOff && /^Next stop: Qutub Minar/.test(s.next) && s.play === 'Play the tour' && (short ? s.add === null : s.add === 'Add all to my trip') && s.focus === 'trailbar', short ? 'Previous is off at the first stop, Next names the next stop, Play is there, and the focus is on the bar' : 'Previous is off at the first stop, Next names the next stop, Play and "Add all to my trip" are there, and the focus is on the bar', [s.next, s.play, s.add, s.focus]);
    ok(s.fly || near(s, 'taj'), 'the map is on its way to the stop', { flying: s.fly });
    ok(await p.until(() => !window.APP.map.fly, null, 60000) && near(await see(), 'taj'), 'and it comes to rest over the Taj Mahal');
    if (ph) ok(s.sheet === 'half', 'on a phone the tour starts with the sheet at half', s.sheet);
    { const f = await p.fit('trailbar'); if (short) ok(f.n === 3 && !f.small.length && !f.tiny.length && !f.nameless.length && !f.out.length && !f.wide && !f.cut.length, 'the bar at half is one row: Play, Next and Close of at least 44 px, each with a name, text of at least 13 px, nothing cut off or cut short', f);
      else ok(f.n === 5 && !f.small.length && !f.tiny.length && !f.nameless.length && !f.out.length && !f.wide && !f.cut.length && f.addLines === 1, 'the bar: five buttons of at least 44 px, each with a name, text of at least 13 px, nothing cut off or cut short, "Add all to my trip" on one line', f); }

    // -- Next twice --
    await p.press('#trnext'); await count(p, '2 of 8'); await p.press('#trnext'); ok(await count(p, '3 of 8'), 'Next twice gives 3 of 8'); s = await see();
    ok(s.card === 'Khajuraho' && s.name === 'Khajuraho' && s.sel === 'khajuraho' && s.live === '3 of 8: Khajuraho' && !s.prevOff && !s.note, 'and the right card: Khajuraho, announced as "3 of 8: Khajuraho"', [s.card, s.live]);
    ok(s.focus === 'trnext', 'the focus stays on Next, so it can be pressed again', s.focus);

    // -- Step inside and back --
    await p.press('#stepin'); const inside = await p.until(() => window.APP.inside && !document.getElementById('fade').classList.contains('on'), null, 150000);
    if (ok(inside, 'Step inside opens the walk-through of the stop', await p.T(() => document.getElementById('wname')?.textContent))) {
      await p.wait(500); await p.T(() => window.APP.leave()); ok(await p.until(() => !window.APP.inside && !document.getElementById('fade').classList.contains('on') && !document.body.classList.contains('in'), null, 60000), 'and Back to the map leaves it');
      await p.wait(400); s = await see(); ok(s.bar && s.count === '3 of 8' && s.card === 'Khajuraho' && s.title === 'World Heritage wonders' && s.st.tour === 'heritage' && s.st.stop === 2, 'coming back, the same tour is at the same stop: 3 of 8, Khajuraho', [s.title, s.count, s.card]);
    }

    // -- Play --
    await p.press('#trplay'); s = await see(); ok(s.play === 'Pause the tour' && s.st.playing, 'Play turns into Pause', s.play);
    if (ph) ok(s.sheet === 'half', 'the sheet stays at half for Play', s.sheet);
    ok(await count(p, '4 of 8', STOP * 3 + 8000), 'Play moves on to stop 4 by itself'); s = await see(); ok(s.card === 'Ajanta Caves' && s.st.playing && s.live === '4 of 8: Ajanta Caves', 'with the card of that stop, and it is still playing', [s.card, s.live]);
    ok(await count(p, '5 of 8', STOP * 3 + 8000), 'and on to stop 5');
    const inputs = [['a key', () => p.pg.keyboard.press('ArrowDown')], ['the wheel', async () => { const b = await p.T(() => { const r = document.getElementById('card').getBoundingClientRect(); return [r.left + r.width / 2, Math.min(innerHeight - 90, r.top + 60)]; }); await p.pg.mouse.move(b[0], b[1]); await p.pg.mouse.wheel(0, 60); }],
      [ph ? 'a tap' : 'a click', () => p.press('#trhead')], ['a scroll of the card', () => p.T(() => { document.getElementById('explore').scrollTop += 50; })]];
    for (const [k, [name, act]] of inputs.entries()) {
      if (k) { await p.press('#trplay'); if (!ok((await see()).st.playing, 'Play starts again')) continue; }
      const a = await see(); await act(); const stopped = await p.until(() => !window.TRAILS.state().playing, null, 3000), b = await see(); await p.wait(STOP + 700); const c = await see();
      ok(stopped && b.play === 'Play the tour' && c.count === b.count && c.card === b.card && (b.st.stop === a.st.stop || b.st.stop === a.st.stop + 1), `${name} pauses it, and the tour stays where it is`, [a.count, b.count, c.count, b.play]);
    }
    await p.T(() => { document.getElementById('explore').scrollTop = 0; }); await p.wait(300);

    // -- Add all to my trip --
    s = await see(); const here = s.st.id, t0 = s.trip; await p.press('#addtrip'); await p.until(() => document.getElementById('addtrip')?.getAttribute('aria-pressed') === 'true', null, 4000); s = await see();
    ok(s.trip === t0 + 1, 'the card\'s own "Add to trip" puts this stop in the trip', s.trip);
    if (short) { ok(await p.sheetTo('tall'), 'with the sheet tall the bar offers "Add all to my trip"'); await p.wait(400); }
    await p.press('#tradd'); await p.until(n => +document.getElementById('tripcount').textContent === n, t0 + 8, 5000); s = await see();
    ok(s.trip === t0 + 8, '"Add all to my trip" raises the trip count by the seven stops that were not in it', `${t0 + 1} -> ${s.trip}`);
    ok(s.toast === '7 places added to your trip. 1 was already in it.', 'and says how many were added', s.toast);
    { const stops = await p.T(() => JSON.parse(localStorage.getItem('india3d.trip')).stops), want = [here, ...WANT[0][1].split(' ').filter(d => d !== here)]; ok(stops.slice(-8).join(' ') === want.join(' '), 'the new stops are in tour order', stops.join(' ')); }
    ok(s.add === 'All in my trip' && await p.T(() => document.getElementById('addtrip').getAttribute('aria-pressed') === 'true' && /In your trip/.test(document.getElementById('addtrip').textContent)), 'the button then reads "All in my trip", and the card still says "In your trip"', s.add);
    await p.wait(300); await p.press('#tradd'); await p.wait(500); s = await see();
    ok(s.trip === t0 + 8 && /already in your trip/.test(s.toast), 'a second press adds none and says so', [s.trip, s.toast]);
    if (short) { await p.sheetTo('half'); await p.wait(400); }

    // -- the last stop --
    for (let k = s.st.stop; k < 7; k++) { await p.press('#trnext'); await count(p, `${k + 2} of 8`); } s = await see();
    ok(s.count === '8 of 8' && s.card === 'Sun Temple, Konark' && s.play === null && s.nextText === 'Start again' && (short ? s.add === null : /^All in my trip|^Add all to my trip/.test(s.add || '')), short ? 'the last stop offers "Start again", and no Play' : 'the last stop offers "Start again" and the trip button, and no Play', [s.count, s.nextText, s.add, s.note]);
    { const f = await p.fit('trailbar'); ok(!f.small.length && !f.tiny.length && !f.out.length && !f.wide && !f.cut.length && (short || f.addLines === 1), short ? 'the bar of the last stop fits, with nothing cut short' : 'the bar of the last stop fits, with nothing cut short and the trip button on one line', f); }
    await p.press('#trnext'); ok(await count(p, '1 of 8') && (await see()).card === 'Taj Mahal', '"Start again" goes back to stop 1');

    // -- on a phone: the sheet at peek and tall --
    if (ph) {
      ok(await p.sheetTo('peek'), 'the sheet goes down to peek with the tour running'); await p.wait(400);
      let f = await p.fit('trailbar'); ok(f.n === 3 && !f.small.length && !f.tiny.length && !f.nameless.length && !f.out.length && !f.wide && !f.cut.length && f.box[3] <= f.view[1] + 1, 'at peek the bar is one row on the screen: Play, Next and Close of 44 px, the place and the tour in full', f);
      { const t = await p.T(() => [document.getElementById('trname').getBoundingClientRect().top < document.getElementById('trcount').getBoundingClientRect().top, document.getElementById('trhead').textContent]); ok(t[0], 'there the place stands over "1 of 8" and the tour', t[1]); }
      await p.press('#trnext'); ok(await count(p, '2 of 8'), 'Next works at peek'); await p.wait(700); s = await see(); ok(s.sheet === 'peek' && s.card === 'Qutub Minar', 'and the sheet stays at peek: the visitor lowered it to watch the map', s.sheet);
      ok(await p.sheetTo('tall'), 'the sheet goes up to tall'); await p.wait(400); f = await p.fit('trailbar'); ok(f.n === 5 && !f.small.length && !f.out.length && !f.wide && !f.cut.length, 'with the sheet tall the bar has all five buttons again and fits', f);
      await p.press('#trplay'); await p.wait(500); s = await see(); ok(s.st.playing && s.sheet === 'half', 'Play lowers a tall sheet to half, so that the map can be watched', s.sheet); await p.press('#trplay'); ok(!(await see()).st.playing, 'and the Play button pauses it again');
    } else {
      // -- keys --
      await p.T(() => document.getElementById('trailbar').focus()); await p.pg.keyboard.press('Tab'); const ring = await p.T(() => { const e = document.activeElement, c = getComputedStyle(e); return { id: e.id, ring: e.matches(':focus-visible') && c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 2 }; });
      ok(ring.ring && /^tr/.test(ring.id), 'Tab moves into the bar and the focus is visible', ring);
      await p.T(() => document.getElementById('trnext').focus()); await p.pg.keyboard.press('Enter'); ok(await count(p, '2 of 8'), 'Enter on Next moves on');
    }

    // -- how a tour ends --
    await p.press('#trclose'); await p.wait(300); s = await see(); ok(!s.bar && s.st.tour === null && s.card && !s.list && s.focus === 'card', 'Close ends the tour: the bar goes, the place card stays and has the focus', [s.bar, s.card, s.focus]);
    await p.wait(STOP + 500); ok((await see()).card === s.card, 'nothing moves afterwards');
    await p.press('#cardback'); await p.until(() => !document.getElementById('finder').hidden, null, 4000); if (ph) await p.sheetTo('half');
    await p.press('.trcard[data-tour=rajasthan]'); ok(await count(p, '1 of 7'), 'another tour starts from the row: "Forts and palaces of Rajasthan", 1 of 7'); s = await see(); ok(s.card === 'Amber Fort' && !s.note && await p.T(() => document.getElementById('tradd').getAttribute('aria-label')) === 'Add all to my trip', 'with its first stop, no note, and a fresh "Add all to my trip"', [s.card, s.note, s.add]);
    await p.press('#trplay'); await p.wait(200); await p.pg.keyboard.press('Escape'); await p.wait(400); s = await see();
    ok(!s.bar && s.st.tour === null && !s.st.playing && s.card === 'Amber Fort', 'Escape ends the tour, playing or not, and leaves the card', [s.bar, s.card]);
    await p.pg.keyboard.press('Escape'); await p.wait(400); s = await see(); ok(s.card === null && s.list, 'a second Escape closes the card as always');
    if (ph) await p.sheetTo('half');
    await p.press('.trcard[data-tour=himalaya]'); await count(p, '1 of 8'); await p.press('#trnext'); await count(p, '2 of 8'); await p.press('#cardback'); await p.wait(400); s = await see();
    ok(!s.bar && s.st.tour === null && s.card === null && s.list && s.sel === null, 'closing the card ("All places") ends the tour too, and the list is back', [s.bar, s.card, s.sel]);
    await p.wait(STOP + 500); s = await see(); ok(s.card === null && !s.bar, 'and nothing opens by itself afterwards');
    clean(p, what);
  } finally { await p.close(); }
}
const CHECKS = {};
CHECKS.desktop = () => tours({ w: 1280, h: 800 }, 'desktop 1280 x 800');
CHECKS.phone = () => tours({ w: 390, h: 780, touch: true }, 'phone 390 x 780');
CHECKS.small = () => tours({ w: 360, h: 640, touch: true }, 'phone 360 x 640');

// ---- a phone held sideways: the panel stands beside the map ----
CHECKS.landscape = async () => {
  const p = await page({ w: 780, h: 390, touch: true });
  try {
    ok(await p.T(() => document.querySelectorAll('#trailrow .trcard').length === 10), 'the row shows ten tours');
    await p.press('.trcard[data-tour=coast]'); ok(await count(p, '1 of 7'), 'a tour starts: "Coast and islands", 1 of 7');
    let f = await p.fit('trailbar'); ok(f.n === 3 && !f.small.length && !f.tiny.length && !f.out.length && !f.wide && f.box[3] <= 64, 'the bar is one row: Play, Next and Close of 44 px, nothing cut off', f);
    await p.press('#trnext'); ok(await count(p, '2 of 7') && (await p.see()).card === 'Gokarna', 'Next shows the second stop');
    ok(await p.T(() => { const b = document.getElementById('stepin').getBoundingClientRect(); return b.height >= 44 && b.bottom <= innerHeight; }), 'Step inside is on the screen under the bar');
    for (let k = 2; k < 7; k++) { await p.press('#trnext'); await count(p, `${k + 1} of 7`); } f = await p.fit('trailbar'); ok((await p.see()).nextText === 'Start again' && !f.small.length && !f.out.length && !f.wide && f.addLines === 1, 'the last stop fits as well: "Start again" and "Add all to my trip" side by side, each on one line', f);
    await p.press('#trclose'); ok(!(await p.see()).bar, 'Close ends it'); clean(p, 'landscape 780 x 390');
  } finally { await p.close(); }
};

// ---- reduced motion: nothing moves by itself, and the map jumps ----
CHECKS.reduced = async () => {
  const p = await page({ w: 1280, h: 800, reduced: true });
  try {
    const by = await p.T(() => Object.fromEntries(Object.entries(window.APP.map.by).map(([k, v]) => [k, [v.x, v.z]]))), see = async () => ({ ...(await p.see()), by });
    await p.press('.trcard[data-tour=heritage]'); ok(await count(p, '1 of 8'), 'a tour starts'); let s = await see();
    ok(s.play === null, 'there is no Play button'); ok(!s.fly && near(s, 'taj'), 'the map is over the first stop at once: it jumped', { flying: s.fly });
    await p.press('#trnext'); await count(p, '2 of 8'); s = await see(); ok(!s.fly && near(s, 'qutub') && s.card === 'Qutub Minar', 'Next jumps to the second stop', { flying: s.fly });
    await p.wait(STOP * 2 + 500); s = await see(); ok(s.count === '2 of 8' && s.card === 'Qutub Minar' && !s.st.playing, 'and nothing moves on by itself', [s.count, s.st.playing]);
    // "Add all to my trip" at a stop that is not yet in the trip: the card's own button follows
    await p.press('#tradd'); await p.until(() => +document.getElementById('tripcount').textContent === 8, null, 5000); s = await see();
    ok(s.trip === 8 && s.said === '8 places added to your trip' && s.count === '2 of 8' && await p.T(() => document.getElementById('addtrip').getAttribute('aria-pressed') === 'true'), '"Add all to my trip" with none of them in the trip adds all eight and says so, and the card of the stop then reads "In your trip"', [s.trip, s.said]);
    // other places opened while a tour runs
    await p.T(() => window.APP.open('redfort', { still: true })); await p.wait(300); s = await see();
    ok(s.bar && s.card === BY.redfort.n && s.count === '2 of 8' && s.name === 'Qutub Minar' && s.st.away && !s.prevOff, 'a place outside the tour, opened from the map, leaves the bar at its stop', [s.card, s.count, s.name]);
    await p.press('#trprev'); await p.wait(300); s = await see(); ok(s.card === 'Qutub Minar' && s.count === '2 of 8' && !s.st.away, 'and Previous goes back to that stop', [s.card, s.count]);
    await p.T(() => window.APP.open('hampi', { still: true })); await p.wait(300); s = await see(); ok(s.count === '6 of 8' && s.name === 'Hampi' && s.card === 'Hampi' && s.live === '6 of 8: Hampi', 'a stop of the tour opened from the map moves the tour there', [s.count, s.name]);
    // the card of a local sight, opened from the stop's own list of sights nearby
    if (await p.until(() => !!document.querySelector('#nearbox .near.local:not(#nearmain) li button'), null, 40000)) {
      const first = await p.T(() => { const b = document.querySelector('#nearbox .near.local:not(#nearmain) li button'), n = b.querySelector('b')?.textContent || ''; b.click(); return n; });
      await p.until(() => !!document.getElementById('lstep'), null, 10000); await p.wait(300); s = await see(); const prev = await p.T(() => document.getElementById('trprev').getAttribute('aria-label'));
      ok(s.bar && s.st.away && s.count === '6 of 8' && s.name === 'Hampi' && !s.prevOff && prev === 'Back to Hampi' && s.card === first, 'the card of a local sight near the stop leaves the bar at its stop, and Previous reads "Back to Hampi"', [s.card, s.count, prev]);
      await p.press('#trprev'); await p.wait(400); s = await see(); ok(s.card === 'Hampi' && !s.st.away && s.count === '6 of 8', 'and it leads back to the card of the stop', [s.card, s.count]);
    } else notes.add('the list of local sights near Hampi did not load in time, so the card of a local sight during a tour was not checked');
    await p.press('#trclose'); ok(!(await see()).bar, 'Close ends it');
    // the tenth tour is worked out by the page
    await p.press('#cardback'); await p.until(() => !document.getElementById('finder').hidden, null, 4000);
    await p.press('.trcard[data-tour=children]'); ok(await count(p, '1 of 8'), '"Good with children" starts from the row'); s = await see();
    ok(s.title === 'Good with children' && /own suggestions .*not official advice\.$/.test(s.note) && s.st.tours[9].ids[0] === s.sel && s.card === BY[s.sel].n, 'its note says that the choice is the map\'s own', s.note);
    await p.press('#trclose');
    // while the visitor searches, the results come first
    await p.press('#cardback'); await p.until(() => !document.getElementById('finder').hidden, null, 4000); await p.pg.fill('#q', 'fort'); await p.wait(500);
    const q = await p.T(() => { const L = document.querySelector('#list li')?.getBoundingClientRect(); return { row: getComputedStyle(document.getElementById('trails')).display, first: L ? Math.round(L.top) : null, tour: window.TRAILS.state().tour }; });
    await p.pg.fill('#q', ''); await p.wait(500); const back = await p.T(() => getComputedStyle(document.getElementById('trails')).display !== 'none' && document.getElementById('trailrow').getBoundingClientRect().height > 44);
    ok(q.row === 'none' && q.first != null && q.tour === null && back, 'while the search field holds text the row steps aside for the results, and it is back when the field is empty', q);
    clean(p, 'reduced motion');
  } finally { await p.close(); }
};

try {
  for (const k of Object.keys(CHECKS)) { if (only.length && !only.includes(k)) continue; console.log('\n' + k); const t = Date.now(); try { await CHECKS[k](); } catch (e) { ok(false, `${k} could not be finished`, (e.stack || e.message || String(e)).split('\n').slice(0, 3).join(' | ').slice(0, 400)); } console.log(`  (${((Date.now() - t) / 1000).toFixed(1)} s)`); }
} finally { await browser.close(); }
if (notes.size) console.log('\nnotes\n  ' + [...notes].slice(0, 8).join('\n  '));
console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);

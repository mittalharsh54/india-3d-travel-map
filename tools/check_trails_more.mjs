// node tools/check_trails_more.mjs [url] [focus click dbl keep addall peek plan]   (PEEK=390: only that width of "peek")
// The themed tours, second set of checks: the focus is never under the tour bar, any click ends Play, a double click on a tour card,
// the focus when Previous or Play go away, "Add all to my trip" keeps the card, the bar at peek on three phone sizes, Escape on the Plan tab.
// Needs the page served (python3 -m http.server 8123 in the project folder) and Playwright (NODE_PATH=$(npm root -g)).
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), URL = (args[0] && /^http/.test(args[0]) ? args.shift() : 'http://localhost:8123/'), only = args;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0; const ok = (c, t, x = '') => { if (!c) bad++; console.log(`  ${c ? 'ok  ' : 'FAIL'} ${t}${x !== '' ? '  ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`); };
async function page(o = {}) {
  const cx = await browser.newContext({ viewport: { width: o.w || 1280, height: o.h || 800 }, deviceScaleFactor: 1, hasTouch: !!o.touch, isMobile: !!o.touch });
  await cx.addInitScript(() => { try { localStorage.getItem('india3d.lang') || localStorage.setItem('india3d.lang', '"en"'); } catch { } });   // not the first-visit language box
  const pg = await cx.newPage(), errs = []; pg.on('console', m => { if (m.type() === 'error' && !/assets\/photos\//.test(m.location()?.url || '')) errs.push(m.text().slice(0, 200)); }); pg.on('pageerror', e => errs.push('page error: ' + e.message.slice(0, 200)));
  await pg.addInitScript(`window.INTRO = 'off'; window.TRAILS = ${JSON.stringify(o.trails || {})}; ${o.init || ''}`);
  await pg.goto(URL, { waitUntil: 'commit' }); await pg.waitForFunction(() => window.APP && (!document.getElementById('load') || document.getElementById('load').hidden) && document.querySelector('.trcard'), null, { timeout: 120000 });
  const T = (f, a) => pg.evaluate(f, a), until = (f, a, ms = 20000) => pg.waitForFunction(f, a, { timeout: ms, polling: 100 }).then(() => true, () => false);
  const st = () => T(() => ({ ...window.TRAILS.state(), tours: undefined, bar: !document.getElementById('trailbar').hidden, card: document.querySelector('#card h2')?.textContent || '', cardShown: !document.getElementById('card').hidden, focus: document.activeElement?.id || document.activeElement?.className || document.activeElement?.tagName, sheet: document.body.dataset.sheet || '' }));
  return { pg, cx, errs, T, until, st, sleep: ms => pg.waitForTimeout(ms), close: () => cx.close() };
}
const startTour = (p, id) => p.T(id => document.querySelector(`.trcard[data-tour="${id}"]`).click(), id);
const CHECKS = {};
// 1. the focus is never under the sticky bar when tabbing backwards through the card
CHECKS.focus = async () => {
  const p = await page();
  try {
    await startTour(p, 'heritage'); await p.sleep(700); await p.T(() => document.getElementById('trnext').click()); await p.sleep(1500);
    for (let k = 0, was = -1, same = 0; k < 40 && same < 4; k++) { const now = await p.T(() => document.getElementById('card').innerHTML.length); same = now === was ? same + 1 : 0; was = now; await p.sleep(400); }   // the card's late parts (photographs, today's weather) have arrived: a card that is redrawn under the keyboard would lose the focus
    await p.T(() => document.getElementById('addtrip').focus()); let under = [], n = 0;
    for (let k = 0; k < 60; k++) { await p.pg.keyboard.press('Shift+Tab'); await p.sleep(60); const r = await p.T(() => { const a = document.activeElement, C = document.getElementById('card'), b = document.getElementById('trailbar').getBoundingClientRect(); if (!a || !C.contains(a)) return null; const q = a.getBoundingClientRect(), cy = q.top + q.height / 2; return { id: a.id || a.textContent.trim().slice(0, 24), hid: cy > b.top && cy < b.bottom || Math.min(q.bottom, b.bottom) - Math.max(q.top, b.top) > q.height / 2 }; }); if (!r) break; n++; if (r.hid) under.push(r.id); }
    ok(n > 8 && !under.length, `Shift+Tab back through the card: none of the ${n} controls comes to rest under the tour bar`, under);
    // forwards: nothing comes to rest under the card's own bottom row of buttons either
    await p.T(() => { document.getElementById('explore').scrollTop = 0; document.querySelector('#card h2')?.closest('#card').querySelector('a,button,summary')?.focus(); }); let low = [], m = 0;
    for (let k = 0; k < 60; k++) { await p.pg.keyboard.press('Tab'); await p.sleep(60); const r = await p.T(() => { const a = document.activeElement, C = document.getElementById('card'), c = C.querySelector('.cta'); if (!a || !C.contains(a)) return null; if (c.contains(a)) return { skip: 1 }; const q = a.getBoundingClientRect(), b = c.getBoundingClientRect(), cy = q.top + q.height / 2; return { id: a.id || a.textContent.trim().slice(0, 24), hid: cy > b.top && cy < b.bottom }; }); if (!r) break; if (r.skip) continue; m++; if (r.hid) low.push(r.id); }
    ok(m > 8 && !low.length, `Tab forwards through the card: none of the ${m} controls comes to rest under the card's bottom row`, low);
    // Tab along the bar's own buttons scrolls nothing
    const E = () => p.T(() => document.getElementById('explore').scrollTop); await p.T(() => { const e = document.getElementById('explore'); e.scrollTop = 400; }); await p.sleep(150); const top0 = await E(); await p.T(() => document.getElementById('trplay').focus({ preventScroll: true })); const tops = [];
    for (let k = 0; k < 4; k++) { await p.pg.keyboard.press('Tab'); await p.sleep(80); if (!await p.T(() => document.getElementById('trailbar').contains(document.activeElement))) break; tops.push(await E()); }
    ok(top0 > 100 && tops.length >= 2 && tops.every(t => Math.abs(t - top0) < 2), 'Tab along the bar\'s own buttons does not scroll the card', { top0, tops });
    const room = () => p.T(() => ({ v: getComputedStyle(document.getElementById('explore')).getPropertyValue('--trbar').trim(), bar: document.getElementById('trailbar').offsetHeight, m: getComputedStyle(document.getElementById('addtrip')).scrollMarginTop })); const r1 = await room(); await p.T(() => document.getElementById('trclose').click()); await p.sleep(300); const m2 = await p.T(() => getComputedStyle(document.getElementById('addtrip') || document.body).scrollMarginTop);
    ok(parseFloat(r1.v) === r1.bar + 8 && parseFloat(r1.m) === r1.bar + 8 && (m2 === '0px' || m2 === ''), 'the room for the bar equals its height and is there only while a tour runs', [r1, m2]);
    ok(!p.errs.length, 'no errors', p.errs);
  } finally { await p.close(); }
};
// 2. a bare click ends Play
CHECKS.click = async () => {
  const p = await page({ trails: { wait: 3 } });
  try {
    await startTour(p, 'heritage'); await p.sleep(900); await p.T(() => document.getElementById('trplay').click()); await p.sleep(1200); ok((await p.st()).playing, 'Play is on');
    await p.T(() => document.getElementById('addtrip').click()); await p.sleep(300); const s = await p.st(); ok(!s.playing && s.stop === 0, 'a click without a pointer or a key before it ends Play', s);
    await p.sleep(3500); const s2 = await p.st(); ok(s2.stop === 0, 'and the tour does not move on by itself afterwards', s2);
    await p.T(() => document.getElementById('trplay').click()); await p.sleep(400); ok((await p.st()).playing, 'the Play button itself still starts Play'); const moved = await p.until(() => window.TRAILS.state().stop === 1, null, 25000); const s3 = await p.st(); ok(moved, 'and Play moves on to the next stop', s3);
    ok(!p.errs.length, 'no errors', p.errs);
  } finally { await p.close(); }
};
// 3. a double click on a tour card starts the tour and nothing else
CHECKS.dbl = async () => {
  for (const [w, h, touch] of [[1280, 800, false], [390, 780, true]]) {
    const p = await page({ w, h, touch });
    try {
      for (const id of ['heritage', 'rajasthan']) {
        if (touch) { await p.pg.tap('#tabs button').catch(() => { }); await p.sleep(500); }
        const spot = () => p.T(id => { const e = document.querySelector(`.trcard[data-tour="${id}"]`); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = e.getBoundingClientRect(), x = r.left + Math.min(40, r.width / 2), y = r.top + r.height / 2; return [x, y, !!document.elementFromPoint(x, y)?.closest(`.trcard[data-tour="${id}"]`)]; }, id);
        let b = await spot(); for (let k = 0; k < 30; k++) { await p.sleep(300); const c = await spot(); if (c[2] && Math.abs(c[0] - b[0]) < 1 && Math.abs(c[1] - b[1]) < 1) { b = c; break; } b = c; }   // the sheet and the row have come to rest, and the tour card is what lies under the finger
        if (!b[2]) { ok(false, `${w}x${h}: the tour card "${id}" can be reached for the double ${touch ? 'tap' : 'click'}`, b); continue; }
        if (touch) { const c = await p.cx.newCDPSession(p.pg), t = Date.now() / 1000, pt = [{ x: Math.round(b[0]), y: Math.round(b[1]) }]; for (const [type, dt] of [['touchStart', 0], ['touchEnd', .03], ['touchStart', .16], ['touchEnd', .19]]) await c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? pt : [], timestamp: t + dt }); await c.detach(); }   // the two taps carry the times of a real double tap, however long the page takes over the first one
        else await p.pg.mouse.dblclick(b[0], b[1]);
        await p.sleep(1200); const s = await p.st(), dlg = await p.T(() => !!document.querySelector('dialog[open]'));
        ok(s.tour === id && s.bar && s.cardShown && !dlg, `${w}x${h}: a double ${touch ? 'tap' : 'click'} on "${id}" starts the tour and opens nothing else`, { tour: s.tour, card: s.card, dialog: dlg });
        await p.T(() => document.getElementById('trclose').click()); await p.sleep(300); await p.T(() => document.getElementById('cardback')?.click()); await p.sleep(700);
      }
      // a single click, then a click on Next soon after, is not swallowed
      await startTour(p, 'heritage'); await p.sleep(250); await p.T(() => document.getElementById('trnext').click()); await p.sleep(600); ok((await p.st()).stop === 1, `${w}x${h}: Next pressed right after the start still works`);
      ok(!p.errs.length, 'no errors', p.errs);
    } finally { await p.close(); }
  }
};
// 4. the focus does not fall off Previous or Play when they go away
CHECKS.keep = async () => {
  const p = await page({ trails: { wait: 2 } });
  try {
    await startTour(p, 'heritage'); await p.sleep(700); await p.T(() => document.getElementById('trnext').click()); await p.sleep(800);
    await p.T(() => document.getElementById('trprev').focus()); await p.pg.keyboard.press('Enter'); await p.sleep(700); const s = await p.st(); ok(s.stop === 0 && s.focus === 'trnext', 'Previous pressed at stop 2: the focus goes to Next when Previous is switched off', s.focus);
    await p.T(() => { for (let k = 0; k < 6; k++) document.getElementById('trnext').click(); }); await p.sleep(900); const a = await p.st(); ok(a.stop === 6, 'at stop 7 of 8', a.stop);
    await p.T(() => document.getElementById('trplay').focus()); await p.pg.keyboard.press('Enter'); await p.until(() => window.TRAILS.state().stop === 7, null, 25000); await p.sleep(300); const b = await p.st(); ok(b.stop === 7 && b.focus === 'trnext', 'Play runs into the last stop: the focus goes to Next when Play is hidden', b);
    ok(!p.errs.length, 'no errors', p.errs);
  } finally { await p.close(); }
};
// 5. "Add all to my trip" keeps the card as it is
CHECKS.addall = async () => {
  const p = await page();
  try {
    await startTour(p, 'heritage'); await p.sleep(900); await p.T(() => { const c = document.getElementById('card'); c.dataset.mark = 'same'; window.__h2 = c.querySelector('h2'); });
    await p.T(() => document.getElementById('tradd').click()); await p.sleep(500);
    const r = await p.T(() => ({ sameCard: document.getElementById('card').querySelector('h2') === window.__h2, pressed: document.getElementById('addtrip').getAttribute('aria-pressed'), label: document.getElementById('addtrip').textContent.trim(), bar: document.getElementById('tradd').textContent.trim(), n: APP.trip?.stops?.length ?? JSON.parse(localStorage.getItem('india3d.trip') || '{}').stops?.length }));
    ok(r.sameCard, 'the card is not drawn again', r); ok(r.pressed === 'true' && r.label === 'In your trip', 'its own button says "In your trip"', r); ok(r.bar === 'All in my trip' && r.n === 8, 'all eight stops are in the trip', r);
    ok(!p.errs.length, 'no errors', p.errs);
  } finally { await p.close(); }
};
// 6. on a phone at peek the list is not scrolled when a tour ends; 8. at peek a title is whole or absent
CHECKS.peek = async () => {
  for (const [w, h] of [[390, 780], [360, 640], [320, 568]]) { if (process.env.PEEK && +process.env.PEEK !== w) continue;
    const p = await page({ w, h, touch: true });
    try {
      const toPeek = async () => { for (let k = 0; k < 5 && (await p.T(() => document.body.dataset.sheet)) !== 'peek'; k++) { await p.pg.tap('#grip'); await p.sleep(450); } return (await p.T(() => document.body.dataset.sheet)) === 'peek'; };
      const ids = await p.T(() => window.TRAILS.state().tours.map(t => t.id)); const cut = [], gone = [], tall = [];
      for (const id of ids) {
        await startTour(p, id); await p.sleep(500); if (!await toPeek()) { ok(false, `${w}x${h}: the sheet goes to peek`); break; } await p.sleep(250);
        const m = await p.T(() => { const H = document.getElementById('trhead').getBoundingClientRect(), t = document.getElementById('trtitle'), tb = t.getBoundingClientRect(), R = document.createRange(), nm = document.getElementById('trname'), b = document.getElementById('trailbar').getBoundingClientRect(), c = document.getElementById('trcount').getBoundingClientRect(); R.selectNodeContents(t); const q = R.getBoundingClientRect(), cy = q.top + q.height / 2, shown = q.width > 0 && cy > tb.top && cy < tb.bottom && cy > H.top && cy < H.bottom, lh = parseFloat(getComputedStyle(nm).lineHeight) || 18.1; nm.style.webkitLineClamp = 'unset'; const lines = Math.round(nm.getBoundingClientRect().height / lh); nm.style.webkitLineClamp = ''; return { title: t.textContent, whole: shown && q.right <= H.right + 1 && q.left >= H.left - 1, hidden: !shown, nameCut: lines > 2, barH: Math.round(b.height), bottom: Math.round(b.bottom), view: innerHeight, count: c.width > 0 && c.bottom <= H.bottom + 1 }; });
        if (!m.whole && !m.hidden) cut.push(m.title); if (m.hidden) gone.push(m.title); if (m.nameCut || !m.count || m.bottom > m.view + 1 || m.barH > 65) tall.push({ t: m.title, ...m });
        await p.T(() => document.getElementById('trclose').click()); await p.sleep(200); await p.T(() => document.getElementById('cardback')?.click()); await p.sleep(450);
      }
      ok(!cut.length, `${w}x${h} at peek: every tour title is shown whole or not at all (${gone.length} of ${ids.length} left out)`, cut.length ? cut : gone); ok(!tall.length, `${w}x${h} at peek: the bar is one row on the screen with the place and "1 of 8" in full`, tall);
      // every stop of every tour, with its real name, laid out in the bar at peek: the name whole on one or two lines, "2 of 8" always there, the title whole or absent, and the bar still one row
      await startTour(p, ids[0]); await p.sleep(500);
      if (await toPeek()) {
        await p.sleep(250); const all = await p.T(async () => { const { PLACES } = await import('/js/places.js'), N = Object.fromEntries(PLACES.map(x => [x.id, x.n])), H = document.getElementById('trhead'), t = document.getElementById('trtitle'), c = document.getElementById('trcount'), nm = document.getElementById('trname'), bar = document.getElementById('trailbar'), keep = [t.textContent, c.textContent, nm.textContent], out = { stops: 0, two: [], clamped: [], noCount: [], cutTitle: [], tall: [], titleShown: 0 };
          const box = el => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
          for (const T of window.TRAILS.state().tours) for (let k = 0; k < T.ids.length; k++) { t.textContent = T.n; c.textContent = `${k + 1} of ${T.ids.length}`; nm.textContent = N[T.ids[k]]; const h = H.getBoundingClientRect(), n = nm.getBoundingClientRect(), q = box(t), cc = c.getBoundingClientRect(), lh = parseFloat(getComputedStyle(nm).lineHeight) || 18.1; out.stops++;
            nm.style.webkitLineClamp = 'unset'; const lines = Math.round(nm.getBoundingClientRect().height / lh); nm.style.webkitLineClamp = '';   // how many lines the name would take if nothing held it to two
            if (lines === 2) out.two.push(nm.textContent); if (lines > 2 || n.bottom > h.bottom + 1.5) out.clamped.push(nm.textContent); if (!(cc.width > 0 && cc.bottom <= h.bottom + 1 && cc.right <= h.right + 1)) out.noCount.push(nm.textContent);
            const tb = t.getBoundingClientRect(), cy = q.top + q.height / 2, shown = q.width > 0 && cy > tb.top && cy < tb.bottom && cy > h.top && cy < h.bottom, whole = q.left >= h.left - 1 && q.right <= h.right + 1; if (shown) { out.titleShown++; if (!whole) out.cutTitle.push(T.n + ' | ' + nm.textContent); }
            const b = bar.getBoundingClientRect(); if (b.height > 65 || b.bottom > innerHeight + 1) out.tall.push(nm.textContent + ' ' + Math.round(b.height)); }
          t.textContent = keep[0]; c.textContent = keep[1]; nm.textContent = keep[2]; return out; });
        ok(all.stops > 50 && !all.noCount.length && !all.cutTitle.length && !all.tall.length, `${w}x${h} at peek, all ${all.stops} stops of all tours: "2 of 8" is always shown, a title is whole or absent (shown at ${all.titleShown} stops), the bar stays one row`, { noCount: all.noCount, cutTitle: all.cutTitle, tall: all.tall });
        ok(w < 360 ? all.clamped.length <= 6 : !all.clamped.length, `${w}x${h} at peek: place names are whole (${all.two.length} take two lines; ${all.clamped.length} still end in an ellipsis)`, all.clamped);
      } else ok(false, `${w}x${h}: the sheet goes to peek for the all-stops measure`);
      await p.T(() => document.getElementById('trclose').click()); await p.sleep(200); await p.T(() => document.getElementById('cardback')?.click()); await p.sleep(450);
      // 6
      await startTour(p, 'heritage'); await p.sleep(500); await toPeek(); await p.T(() => document.getElementById('trnext').click()); await p.sleep(900); await p.pg.touchscreen.tap(w / 2, 150); await p.sleep(1200);
      const s = await p.st(), top = await p.T(() => document.getElementById('explore').scrollTop); ok(!s.tour && top === 0, `${w}x${h}: a tap on empty map ends the tour and the list is not scrolled`, { tour: s.tour, scrollTop: top, sheet: s.sheet });
      ok(!p.errs.length, 'no errors', p.errs);
    } finally { await p.close(); }
  }
};
// 7. Escape on the Plan tab leaves the tour alone
CHECKS.plan = async () => {
  const p = await page();
  try {
    await startTour(p, 'heritage'); await p.sleep(700); await p.T(() => document.getElementById('trnext').click()); await p.sleep(900);
    await p.T(() => [...document.querySelectorAll('#tabs button')].find(b => /plan/i.test(b.textContent)).click()); await p.sleep(500); await p.pg.keyboard.press('Escape'); await p.sleep(400);
    await p.T(() => [...document.querySelectorAll('#tabs button')].find(b => /explore/i.test(b.textContent)).click()); await p.sleep(500); const s = await p.st(); ok(s.tour === 'heritage' && s.stop === 1 && s.bar && s.cardShown, 'Escape on the Plan tab: the tour and its card are still there', s);
    await p.pg.keyboard.press('Escape'); await p.sleep(300); const a = await p.st(); ok(!a.tour && a.cardShown, 'Escape on the Explore tab closes the tour first', a); await p.pg.keyboard.press('Escape'); await p.sleep(400); ok(!(await p.st()).cardShown, 'and a second Escape closes the card');
    ok(!p.errs.length, 'no errors', p.errs);
  } finally { await p.close(); }
};
for (const [k, f] of Object.entries(CHECKS)) { if (only.length && !only.includes(k)) continue; console.log(k); try { await f(); } catch (e) { bad++; console.log('  FAIL threw', e.message.slice(0, 300)); } }
await browser.close(); console.log(bad ? `${bad} FAILED` : 'all tour fixes pass'); process.exit(bad ? 1 : 0);

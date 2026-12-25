// node tools/check_trails_more.mjs [url] [focus click dbl keep addall peek plan]
// The themed tours, second set of checks: the focus is never under the tour bar, any click ends Play, a double click on a tour card,
// the focus when Previous or Play go away, "Add all to my trip" keeps the card, the bar at peek on three phone sizes, Escape on the Plan tab.
// Needs the page served (python3 -m http.server 8123 in the project folder) and Playwright (NODE_PATH=$(npm root -g)).
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), URL = (args[0] && /^http/.test(args[0]) ? args.shift() : 'http://localhost:8123/'), only = args;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0; const ok = (c, t, x = '') => { if (!c) bad++; console.log(`  ${c ? 'ok  ' : 'FAIL'} ${t}${x !== '' ? '  ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`); };
async function page(o = {}) {
  const cx = await browser.newContext({ viewport: { width: o.w || 1280, height: o.h || 800 }, deviceScaleFactor: 1, hasTouch: !!o.touch, isMobile: !!o.touch });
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
    await p.T(() => document.getElementById('addtrip').focus()); let under = [], n = 0;
    for (let k = 0; k < 60; k++) { await p.pg.keyboard.press('Shift+Tab'); await p.sleep(60); const r = await p.T(() => { const a = document.activeElement, C = document.getElementById('card'), b = document.getElementById('trailbar').getBoundingClientRect(); if (!a || !C.contains(a)) return null; const q = a.getBoundingClientRect(), cy = q.top + q.height / 2; return { id: a.id || a.textContent.trim().slice(0, 24), hid: cy > b.top && cy < b.bottom || Math.min(q.bottom, b.bottom) - Math.max(q.top, b.top) > q.height / 2 }; }); if (!r) break; n++; if (r.hid) under.push(r.id); }
    ok(n > 8 && !under.length, `Shift+Tab back through the card: none of the ${n} controls comes to rest under the tour bar`, under);
    const pad = await p.T(() => document.getElementById('explore').style.scrollPaddingTop); await p.T(() => document.getElementById('trclose').click()); await p.sleep(300); const pad2 = await p.T(() => document.getElementById('explore').style.scrollPaddingTop); ok(parseFloat(pad) > 40 && pad2 === '', 'the room for the bar is there only while a tour runs', [pad, pad2]);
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
        const b = await p.T(id => { const e = document.querySelector(`.trcard[data-tour="${id}"]`); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = e.getBoundingClientRect(); return [r.left + Math.min(40, r.width / 2), r.top + r.height / 2]; }, id); await p.sleep(300);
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
  for (const [w, h] of [[390, 780], [360, 640], [320, 568]]) {
    const p = await page({ w, h, touch: true });
    try {
      const toPeek = async () => { for (let k = 0; k < 5 && (await p.T(() => document.body.dataset.sheet)) !== 'peek'; k++) { await p.pg.tap('#grip'); await p.sleep(450); } return (await p.T(() => document.body.dataset.sheet)) === 'peek'; };
      const ids = await p.T(() => window.TRAILS.state().tours.map(t => t.id)); const cut = [], gone = [], tall = [];
      for (const id of ids) {
        await startTour(p, id); await p.sleep(500); if (!await toPeek()) { ok(false, `${w}x${h}: the sheet goes to peek`); break; } await p.sleep(250);
        const m = await p.T(() => { const H = document.getElementById('trhead').getBoundingClientRect(), t = document.getElementById('trtitle'), q = t.getBoundingClientRect(), nm = document.getElementById('trname'), b = document.getElementById('trailbar').getBoundingClientRect(), c = document.getElementById('trcount').getBoundingClientRect(); return { title: t.textContent, whole: q.top >= H.top - 1 && q.bottom <= H.bottom + 1 && q.right <= H.right + 1 && q.left >= H.left - 1, hidden: q.top >= H.bottom - 1, nameCut: nm.scrollWidth > nm.clientWidth + 1, barH: Math.round(b.height), bottom: Math.round(b.bottom), view: innerHeight, count: c.width > 0 && c.bottom <= H.bottom + 1 }; });
        if (!m.whole && !m.hidden) cut.push(m.title); if (m.hidden) gone.push(m.title); if (m.nameCut || !m.count || m.bottom > m.view + 1 || m.barH > 65) tall.push({ t: m.title, ...m });
        await p.T(() => document.getElementById('trclose').click()); await p.sleep(200); await p.T(() => document.getElementById('cardback')?.click()); await p.sleep(450);
      }
      ok(!cut.length, `${w}x${h} at peek: every tour title is shown whole or not at all (${gone.length} of ${ids.length} left out)`, cut.length ? cut : gone); ok(!tall.length, `${w}x${h} at peek: the bar is one row on the screen with the place and "1 of 8" in full`, tall);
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

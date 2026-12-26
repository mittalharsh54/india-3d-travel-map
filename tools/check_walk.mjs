// node tools/check_walk.mjs [url] [cancel cancelLocal options reduced double keys sound trap pano]
// Stepping inside and the guided walk, replayed in a headless browser: calling the entering off (Escape, Cancel), the tap that closes Options,
// two presses of Next stop during a fade, Shift and browser shortcuts, no turning by itself with reduced motion, sound that arrives late.
// Needs the page served (python3 -m http.server 8123 in the project folder) and Playwright (NODE_PATH=$(npm root -g)).
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), URL = (args[0] && /^http/.test(args[0]) ? args.shift() : 'http://localhost:8123/') , only = args;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let bad = 0; const ok = (c, t, x = '') => { if (!c) bad++; console.log(`  ${c ? 'ok  ' : 'FAIL'} ${t}${x !== '' ? '  ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`); };
async function page(o = {}) {
  const cx = await browser.newContext({ viewport: { width: o.w || 1100, height: o.h || 700 }, deviceScaleFactor: 1, hasTouch: !!o.touch, isMobile: !!o.touch, reducedMotion: o.reduced ? 'reduce' : 'no-preference' });
  await cx.addInitScript(() => { try { localStorage.getItem('india3d.lang') || localStorage.setItem('india3d.lang', '"en"'); } catch { } });   // not the first-visit language box
  const pg = await cx.newPage(), errs = []; pg.on('console', m => { if (m.type() === 'error' && !/assets\/photos\//.test(m.location()?.url || '')) errs.push(m.text().slice(0, 200)); }); pg.on('pageerror', e => errs.push('page error: ' + e.message.slice(0, 200)));
  await pg.addInitScript(`window.INTRO = 'off'; window.TOUR = ${JSON.stringify(o.tour || {})}; window.__ac = 0; for (const k of ['AudioContext', 'webkitAudioContext']) if (window[k]) { const A = window[k]; window[k] = class extends A { constructor(...a) { super(...a); window.__ac++; } }; } ${o.init || ''}`);
  for (const [r, ms] of o.hold || []) await pg.route(r, x => setTimeout(() => x.continue().catch(() => { }), ms));
  await pg.goto(URL, { waitUntil: 'commit' }); await pg.waitForFunction(() => window.APP && (!document.getElementById('load') || document.getElementById('load').hidden), null, { timeout: 120000 });
  const T = (f, a) => pg.evaluate(f, a), until = (f, a, ms = 30000) => pg.waitForFunction(f, a, { timeout: ms, polling: 100 }).then(() => true, () => false);
  const st = () => T(() => ({ ...APP.hud.state(), inside: APP.inside, on: !!APP.walk?.on, wstop: APP.walk?.stop ?? null, fade: document.getElementById('fade').classList.contains('on'), toast: document.getElementById('toast').classList.contains('on') ? document.getElementById('toast').textContent : '', card: !document.getElementById('card')?.hidden }));
  const enter = async (id, stop) => { await T(([id, stop]) => { window.__entered = false; APP.enter(id, stop).then(() => { window.__entered = true; }); }, [id, stop]); return until(() => window.__entered && APP.inside && !document.getElementById('fade').classList.contains('on'), null, 90000); };
  return { pg, cx, errs, T, until, st, enter, sleep: ms => pg.waitForTimeout(ms), close: () => cx.close() };
}
const CHECKS = {};
// 1. the entering screen can be left: Escape, then the Cancel button
CHECKS.cancel = async () => {
  const p = await page({ hold: [['**/assets/terrain/*.png', 9000]] });
  try {
    const hid = await p.T(() => getComputedStyle(document.getElementById('fadebox')).visibility); ok(hid === 'hidden', 'the veil that is not shown is hidden from reading and focus', hid);
    await p.T(() => APP.open('redfort')); await p.sleep(600); const t0 = Date.now();
    await p.T(() => { window.__done = 0; APP.enter('redfort').then(() => { window.__done = 1; }); }); await p.sleep(3500);
    const a = await p.st(), btn = await p.T(() => { const b = document.getElementById('fadeoff'), r = b.getBoundingClientRect(), s = getComputedStyle(b); return { shown: s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0, w: Math.round(r.width), h: Math.round(r.height), text: b.textContent, top: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === b }; });
    ok(a.fade && !a.inside, 'the entering screen is up while the land is on its way', a); ok(btn.shown && btn.top && btn.w >= 44 && btn.h >= 44 && btn.text === 'Cancel', 'it shows a Cancel button that can be pressed', btn);
    await p.pg.screenshot({ path: process.env.OUT ? process.env.OUT + '/veil.png' : '/dev/null' }).catch(() => { });
    await p.pg.keyboard.press('Escape'); await p.sleep(900); const b = await p.st();
    ok(!b.fade && !b.inside && await p.T(() => window.__done === 1), 'Escape calls the entering off within a second', b); ok(b.toast === '', 'no error message is shown for it', b.toast);
    const card = await p.T(() => ({ sel: document.body.classList.contains('in'), shown: !!document.querySelector('#card:not([hidden])'), name: document.querySelector('#card h2, #cname')?.textContent || '' })); ok(card.shown && /Red Fort/.test(card.name), 'the place card is still there afterwards', card);
    await p.sleep(9500); const c = await p.st(); ok(!c.inside && !c.on, 'the walk-through does not open later by itself', c);
    // again, with the button
    await p.T(() => { window.__done = 0; APP.enter('qutub').then(() => { window.__done = 1; }); }); await p.sleep(3200); await p.T(() => document.getElementById('fadeoff').click()); await p.sleep(700); const d = await p.st();
    ok(!d.fade && !d.inside && d.toast === '', 'the Cancel button does the same', d);
    await p.pg.unroute('**/assets/terrain/*.png'); const e = await p.enter('redfort'); ok(e, 'and the place can be entered right after'); const f = await p.st(); ok(f.inside && f.on, 'inside', f);
    await p.pg.keyboard.press('Escape'); await p.sleep(1200); const g = await p.st(); ok(!g.inside, 'Escape inside still leaves the walk-through', g);
    ok(!p.errs.length, 'no errors', p.errs);
  } finally { await p.close(); }
};
// 1b. the same for a local sight (its land comes from another file)
CHECKS.cancelLocal = async () => {
  const p = await page({ hold: [['**/assets/lt/*', 9000]] });
  try {
    ok(await p.until(() => typeof APP.enterLocal === 'function', null, 60000), 'the list of local sights is loaded');
    await p.T(() => { window.__done = 0; Promise.resolve(APP.enterLocal(5)).then(() => { window.__done = 1; }); }); await p.sleep(3500); const a = await p.st(); ok(a.fade && !a.inside, 'a local sight: the entering screen is up', a);
    await p.pg.keyboard.press('Escape'); await p.sleep(900); const b = await p.st(); ok(!b.fade && !b.inside && b.toast === '', 'Escape calls it off', b);
    await p.sleep(9000); const c = await p.st(); ok(!c.inside && !c.on, 'and it does not open later', c);
    await p.pg.unroute('**/assets/lt/*'); await p.T(() => { window.__done = 0; Promise.resolve(APP.enterLocal(5)).then(() => { window.__done = 1; }); }); const e = await p.until(() => APP.inside && !document.getElementById('fade').classList.contains('on'), null, 90000); ok(e, 'it can be entered right after');
    ok(!p.errs.length, 'no errors', p.errs);
  } finally { await p.close(); }
};
// 2. the tap that closes Options is not a step
CHECKS.options = async () => {
  const p = await page({ w: 390, h: 780, touch: true, tour: { wait: 60, dwell: 60, leg: 1.2, hint: 600 } });
  try {
    ok(await p.enter('redfort'), 'inside Red Fort on a phone'); await p.T(() => document.getElementById('wtour').click()); await p.until(() => APP.hud.state().mode === 'tour' && APP.walk.stop === 0 && !APP.hud.state().leg, null, 20000); await p.sleep(300);
    const pos = await p.T(() => [APP.walk.pos.x, APP.walk.pos.z]); await p.T(() => document.getElementById('woptb').click()); await p.sleep(400); ok((await p.st()).options, 'Options open');
    const r = await p.T(() => { const b = document.getElementById('wopt').getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }); const y = r[1] > 120 ? r[1] - 60 : r[3] + 40;
    await p.pg.touchscreen.tap(195, y); await p.sleep(900); const s = await p.st(), w = await p.T(() => ({ to: APP.walk.walkTo, pos: [APP.walk.pos.x, APP.walk.pos.z] }));
    ok(!s.options, 'a tap on the view closes Options', { y }); ok(s.mode === 'tour', 'the guided tour goes on', s.mode); ok(!w.to && Math.hypot(w.pos[0] - pos[0], w.pos[1] - pos[1]) < .05, 'and the visitor is not walked to the tapped spot', w);
    await p.pg.touchscreen.tap(195, y); await p.sleep(700); const s2 = await p.st(); ok(s2.mode === 'paused', 'a tap with Options closed still takes over', s2.mode);
    ok(!p.errs.length, 'no errors', p.errs);
  } finally { await p.close(); }
};
// 3. two presses of Next stop during a fade; 6. no turning by itself with reduced motion
CHECKS.reduced = async () => {
  const p = await page({ reduced: true, tour: { wait: 60, dwell: 60, leg: 1.2, hint: 600 } });
  try {
    ok(await p.enter('redfort'), 'inside Red Fort with reduced motion'); await p.T(() => document.getElementById('wtour').click()); await p.until(() => APP.hud.state().mode === 'tour' && APP.walk.stop === 0 && !APP.hud.state().leg, null, 20000); await p.sleep(500);
    const y0 = await p.T(() => APP.walk.yaw); await p.sleep(1500); const y1 = await p.T(() => APP.walk.yaw); ok(Math.abs(y1 - y0) < 1e-6, 'the view does not turn by itself at a stop', [y0, y1]);
    await p.T(() => { document.getElementById('wfwd').click(); document.getElementById('wfwd').click(); }); await p.sleep(2500); const s = await p.st(); ok(s.mode === 'tour' && s.stop === 1 && s.wstop === 1, 'two quick presses of Next stop: the tour is at stop 2 and goes on', s);
    await p.T(() => { document.getElementById('wfwd').click(); }); await p.sleep(60); await p.T(() => { document.getElementById('wprev').click(); }); await p.sleep(2500); const s2 = await p.st(); ok(s2.mode === 'tour' && s2.stop === 2, 'Next then Previous during the fade: still the guided tour', s2);
    ok(!p.errs.length, 'no errors', p.errs);
  } finally { await p.close(); }
};
// 3b. the same at the Taj Mahal, whose second leg has no way on foot
CHECKS.double = async () => {
  const p = await page({ tour: { wait: 60, dwell: 60, leg: 1.2, hint: 600 } });
  try {
    ok(await p.enter('taj'), 'inside the Taj Mahal'); const y0 = await p.T(() => APP.walk.yaw);
    await p.pg.screenshot({ path: process.env.OUT ? process.env.OUT + '/taj-start.png' : '/dev/null' }).catch(() => { });
    await p.T(() => document.getElementById('wtour').click()); await p.until(() => APP.hud.state().mode === 'tour' && APP.walk.stop === 0 && !APP.hud.state().leg, null, 25000); await p.sleep(400);
    await p.pg.screenshot({ path: process.env.OUT ? process.env.OUT + '/taj-stop1.png' : '/dev/null' }).catch(() => { });
    const a0 = await p.T(() => APP.walk.yaw); await p.sleep(1200); const a1 = await p.T(() => APP.walk.yaw); ok(Math.abs(a1 - a0) > 1e-4, 'without reduced motion the view still turns slowly at a stop', [a0, a1]);
    await p.T(() => { document.getElementById('wfwd').click(); document.getElementById('wfwd').click(); }); await p.until(() => { const h = APP.hud.state(); return !h.leg && APP.walk.stop === h.stop && h.stop > 0; }, null, 20000); await p.sleep(400); const s = await p.st(); ok(s.mode === 'tour' && (s.stop === 1 || s.stop === 2) && s.wstop === s.stop, 'two quick presses of Next stop keep the guided tour (one or two stops on, depending on whether the second press came during the fade)', s);
    ok(!p.errs.length, 'no errors', p.errs);
  } finally { await p.close(); }
};
// 4. Shift alone, 7. shortcuts of the browser
CHECKS.keys = async () => {
  const p = await page({ tour: { wait: 6, dwell: 60, leg: 1.2, hint: 600 } });
  try {
    ok(await p.enter('redfort'), 'inside Red Fort'); await p.until(() => APP.hud.state().mode === 'count', null, 9000); await p.pg.keyboard.down('Shift'); await p.sleep(200); await p.pg.keyboard.up('Shift'); await p.sleep(200); ok((await p.st()).mode === 'count', 'Shift alone does not call the automatic start off');
    await p.until(() => APP.hud.state().mode === 'tour' && APP.walk.stop === 0 && !APP.hud.state().leg, null, 25000); await p.sleep(300);
    await p.pg.keyboard.down('Shift'); await p.sleep(200); await p.pg.keyboard.up('Shift'); await p.sleep(200); ok((await p.st()).mode === 'tour', 'Shift alone does not pause the guided tour');
    await p.pg.keyboard.press('Control+d'); await p.pg.keyboard.press('Alt+ArrowLeft').catch(() => { }); await p.sleep(300); const s = await p.st(), k = await p.T(() => Object.keys(APP.walk.keys)); ok(s.mode === 'tour' && s.inside, 'a shortcut with Ctrl or Alt is not a step', { mode: s.mode, keys: k });
    await p.pg.keyboard.press('d'); await p.sleep(300); ok((await p.st()).mode === 'paused', 'a plain movement key still takes over');
    ok(!p.errs.length, 'no errors', p.errs);
  } finally { await p.close(); }
};
// 5. sound that arrives after the visitor has left
CHECKS.sound = async () => {
  const p = await page({ hold: [['**/js/sound.js', 2500]], tour: { wait: 60 } });
  try {
    ok(await p.enter('redfort'), 'inside Red Fort'); await p.T(() => document.getElementById('wsound').click()); await p.sleep(300); await p.T(() => document.getElementById('wmap').click()); await p.sleep(4500);
    const s = await p.st(), n = await p.T(() => window.__ac); ok(!s.inside && n === 0, 'Sound pressed and then left at once: no sound starts on the map', { inside: s.inside, audioContexts: n });
    ok(await p.enter('redfort'), 'inside again'); await p.until(() => document.getElementById('wsound').getAttribute('aria-pressed') === 'true', null, 8000); const n2 = await p.T(() => ({ n: window.__ac, on: document.getElementById('wsound').getAttribute('aria-pressed') })); ok(n2.n >= 1 && n2.on === 'true', 'the wish is kept: in the next place the sound is on by itself', n2);
    await p.T(() => document.getElementById('wsound').click()); await p.sleep(500); ok(await p.T(() => document.getElementById('wsound').getAttribute('aria-pressed')) === 'false', 'and the Sound button turns it off again');
    ok(!p.errs.length, 'no errors', p.errs);
  } finally { await p.close(); }
};
// the loading screen keeps the keyboard: Tab goes to Cancel, not to the page behind
CHECKS.trap = async () => {
  const p = await page({ hold: [['**/assets/terrain/*.png', 7000]] });
  try {
    await p.T(() => APP.open('redfort')); await p.sleep(600); await p.T(() => { window.__done = 0; APP.enter('redfort').then(() => { window.__done = 1; }); }); await p.sleep(3000);
    const seen = []; for (const k of ['Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Tab']) { await p.pg.keyboard.press(k); await p.sleep(120); seen.push(await p.T(() => document.activeElement === document.body ? 'body' : document.activeElement?.id || document.activeElement?.tagName)); }
    ok(seen[0] === 'fadeoff' && seen.every(x => x === 'fadeoff' || x === 'body'), 'Tab and Shift+Tab reach Cancel (and the browser itself) but nothing of the page behind while a place loads', seen); await p.T(() => document.getElementById('fadeoff').focus());
    await p.pg.keyboard.press('Enter'); await p.sleep(800); const s = await p.st(); ok(!s.fade && !s.inside && s.toast === '', 'Enter on Cancel calls the entering off', s);
    await p.pg.keyboard.press('Tab'); await p.sleep(150); const d = await p.T(() => document.activeElement?.id); ok(d !== 'fadeoff', 'afterwards Tab moves through the page again', d);
    ok(!p.errs.length, 'no errors', p.errs);
  } finally { await p.close(); }
};
// a 360° photo that is slow to arrive can be called off
CHECKS.pano = async () => {
  const p = await page({ hold: [['**/assets/pano/*', 7000]] });
  try {
    await p.T(() => APP.open('gateway')); await p.sleep(700); const has = await p.T(() => !!document.getElementById('pano360')); ok(has, 'the Gateway of India card has a 360° photo button'); if (!has) return;
    await p.T(() => document.getElementById('pano360').click()); await p.sleep(1500); const v = await p.T(() => { const b = document.getElementById('fadeoff'), r = b.getBoundingClientRect(); return { fade: document.getElementById('fade').classList.contains('on'), cancel: getComputedStyle(b).display !== 'none' && r.width >= 44 && r.height >= 44, text: document.getElementById('fadetext').textContent }; });
    ok(v.fade && v.cancel, 'while the photo loads the screen shows a Cancel button', v); await p.pg.screenshot({ path: process.env.OUT ? process.env.OUT + '/pano-veil.png' : '/dev/null' }).catch(() => { });
    await p.pg.keyboard.press('Escape'); await p.sleep(700); const a = await p.T(() => ({ fade: document.getElementById('fade').classList.contains('on'), pano: !document.getElementById('pano').hidden, in: document.body.classList.contains('in'), toast: document.getElementById('toast').classList.contains('on') ? document.getElementById('toast').textContent : '', card: !document.getElementById('card').hidden }));
    ok(!a.fade && !a.pano && !a.in && a.toast === '' && a.card, 'Escape calls it off: back at the card, no error message', a);
    await p.sleep(7500); const b = await p.T(() => ({ pano: !document.getElementById('pano').hidden, in: document.body.classList.contains('in') })); ok(!b.pano && !b.in, 'the photo does not open later by itself', b);
    await p.pg.unroute('**/assets/pano/*'); await p.T(() => document.getElementById('pano360').click()); const o = await p.until(() => !document.getElementById('pano').hidden && !document.getElementById('fade').classList.contains('on'), null, 30000); ok(o, 'and it opens when asked again');
    await p.pg.keyboard.press('Escape'); await p.sleep(600); ok(await p.T(() => document.getElementById('pano').hidden), 'Escape closes the open photo as before');
    ok(!p.errs.length, 'no errors', p.errs);
  } finally { await p.close(); }
};
for (const [k, f] of Object.entries(CHECKS)) { if (only.length && !only.includes(k)) continue; console.log(k); try { await f(); } catch (e) { bad++; console.log('  FAIL threw', e.message.slice(0, 300)); } }
await browser.close(); console.log(bad ? `${bad} FAILED` : 'all walk fixes pass'); process.exit(bad ? 1 : 0);

// Checks the opening of the map in a headless browser: first paint, the opening sequence and how it is skipped, the signs
// that the map can be explored, and the phone sheet. One browser, one page at a time.
// usage:  export NODE_PATH=$(npm root -g); node tools/check_intro.mjs [base url] [names of checks ...]
//         base url defaults to http://localhost:8123; checks: first sequence skip reduced deeplink restored hover phone small
// A console error fails the run, with one exception that is listed and not counted: photos of places that are not found
// (assets/photos/...), which have nothing to do with the opening.
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), base = (args[0] && /^https?:/.test(args[0]) ? args.shift() : 'http://localhost:8123').replace(/\/(index\.html)?$/, ''), only = args, URL = base + '/index.html';
let failed = 0, passed = 0; const notes = new Set();
const ok = (c, msg, extra) => { console.log((c ? '  ok    ' : '  FAIL  ') + msg + (extra === undefined ? '' : '   [' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) + ']')); c ? passed++ : failed++; return !!c; };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

// Runs in the page before its own scripts: records what the opening does, frame by frame, and offers a few measurements.
const INIT = `(() => {
  window.__ev = []; window.__rec = []; window.__rip = 0;
  Object.defineProperty(window, 'APP', { configurable: true, get() { return undefined; }, set(v) { Object.defineProperty(window, 'APP', { value: v, writable: true, configurable: true });
    const m = v.map, f = m.fx.intro, r = m.ripple.bind(m); m.fx.intro = (k, w) => { window.__ev.push([k, performance.now(), !!w]); if (f) f(k, w); }; m.ripple = (...a) => { window.__rip++; return r(...a); }; } });
  const T = window.__t = {
    on: () => APP.map.P.filter(o => o.on).length,
    full: () => { const m = APP.map; return m.P.filter(o => o.on && Math.abs(o.s - o.ts * m.base) <= .03 * o.ts * m.base + 1e-3).length; },
    up: () => { const m = APP.map; return m.P.filter(o => o.on && o.s >= .4 * m.base).length; },   // landmarks that stand: at least the small size of one that gives way to a neighbour
    labs: () => document.querySelectorAll('.lab.on').length,
    home: () => { const m = APP.map, v = m.view(...m.homeAt()); return m.cam.position.distanceTo(v.p); },   // how far the camera is from the home view
    px: (lon, lat) => { const m = APP.map, x = m.X(lon), z = m.Z(lat), v = m.cam.position.clone().set(x, Math.max(0, m.h(x, z)), z).project(m.cam); return [(v.x + 1) / 2 * m.w, (1 - v.y) / 2 * m.hh]; },
    target: () => { const m = APP.map, v = m.ctl.target.clone().project(m.cam); return [(v.x + 1) / 2 * m.w, (1 - v.y) / 2 * m.hh]; },
    seq: () => { const I = window.APP && APP.map.io; return I && I.ph ? (performance.now() - I.t0) / 1000 : -1; },
    box: id => { const e = document.getElementById(id); if (!e) return null; const r = e.getBoundingClientRect(), s = getComputedStyle(e); return { x: r.left, y: r.top, w: r.width, h: r.height, shown: !e.hidden && s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0, font: parseFloat(s.fontSize), op: +s.opacity, pe: s.pointerEvents }; },
    small: sel => [...document.querySelectorAll(sel)].filter(e => e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 13).map(e => (e.id || e.tagName) + ' ' + getComputedStyle(e).fontSize),
    india: () => [[76.6, 35.4], [77.5, 8.1], [68.5, 23.6], [97.0, 28.0]].map(p => T.px(p[0], p[1]).map(Math.round)),   // north, south, west and east ends of the country
  };
  (function f() { const m = window.APP && APP.map, c = document.querySelector('#stage canvas'); if (c && window.__rec.length < 3000) window.__rec.push({ t: Math.round(performance.now()), op: +getComputedStyle(c).opacity, ph: m && m.io ? m.io.ph : -1, full: m ? T.full() : -1, up: m ? T.up() : -1, labs: T.labs(), D: m && m.D ? +m.D.toFixed(2) : 0, home: m && m.homeAt ? +T.home().toFixed(2) : -1 }); requestAnimationFrame(f); })();
})();`;

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
// o: { w, h, touch, reduced, init: more script, hash, abort: [regex], hold: [[regex, ms]], after(pg, cx): before the page loads, wait: false to return before the app is ready }
async function page(o = {}) {
  const cx = await browser.newContext({ viewport: { width: o.w || 1280, height: o.h || 800 }, deviceScaleFactor: 1, hasTouch: !!o.touch, isMobile: !!o.touch, reducedMotion: o.reduced ? 'reduce' : 'no-preference' });
  await cx.addInitScript(() => { try { localStorage.getItem('india3d.lang') || localStorage.setItem('india3d.lang', '"en"'); } catch { } });   // not the first-visit language box
  const pg = await cx.newPage(), errs = [], mine = u => (o.abort || []).some(r => r.test(u)); await pg.route('**/api/hit', r => r.fulfill({ status: 204, body: '' }));
  pg.on('console', m => { if (m.type() !== 'error') return; const u = m.location()?.url || '', t = m.text(); if (mine(u)) return; if (/assets\/photos\//.test(u)) return void notes.add('not found, and not part of the opening: ' + u.replace(base, '')); errs.push(t.slice(0, 240) + (u ? '  <' + u.replace(base, '') + '>' : '')); });
  pg.on('pageerror', e => errs.push('page error: ' + e.message));
  await pg.addInitScript(INIT + (o.init || ''));
  for (const r of o.abort || []) await pg.route(r, x => x.abort());
  for (const [r, ms] of o.hold || []) await pg.route(r, x => setTimeout(() => x.continue().catch(() => { }), ms));
  if (o.before) await o.before(pg, cx);
  const t0 = Date.now(); await pg.goto(URL + (o.hash || ''), { waitUntil: 'commit' });
  const ready = () => pg.waitForFunction(() => window.APP && (!document.getElementById('load') || document.getElementById('load').hidden), null, { timeout: 90000, polling: 'raf' });
  if (o.wait !== false) await ready();
  return { pg, cx, errs, ready, ms: () => Date.now() - t0, T: (f, a) => pg.evaluate(f, a), frames: (n = 2) => pg.evaluate(n => new Promise(ok => { const f = () => --n < 0 ? ok() : requestAnimationFrame(f); requestAnimationFrame(f); }), n), until: (f, a, ms = 15000) => pg.waitForFunction(f, a, { timeout: ms, polling: 'raf' }).then(() => true, () => false), close: () => cx.close() };
}
const clean = (p, what) => ok(!p.errs.length, `${what}: no page errors and no console errors`, p.errs.length ? p.errs.slice(0, 4) : undefined);
const CHECKS = {};

// ---- A. first paint: the map does not wait for the road distances or for the local sights ----
CHECKS.first = async () => {
  let roads = 0; const p = await page({ abort: [/js\/local\.js/], hold: [[/assets\/roads\.json/, 6000]], before: pg => pg.on('requestfinished', r => { if (/roads\.json/.test(r.url())) roads = Date.now(); }) });
  try {
    const shown = await p.until(() => APP.map.shown && +getComputedStyle(document.querySelector('#stage canvas')).opacity === 1, null, 12000), at = Date.now();
    ok(shown, 'the map is on screen while assets/roads.json is still on its way and js/local.js cannot be loaded', `ready after ${p.ms()} ms`);
    ok(!roads || roads > at, 'the road distances had not arrived when the map appeared');
    const png = await p.pg.screenshot({ clip: { x: 420, y: 100, width: 800, height: 600 } }); ok(png.length > 150000, 'the map area is drawn (not a flat colour)', `${Math.round(png.length / 1024)} kB of picture`);
    ok(await p.until(() => __t.full() === __t.on() && __t.on() > 100), 'every landmark stands', await p.T(() => `${__t.full()} of ${__t.on()}`));
    const n0 = await p.T(() => document.querySelectorAll('#list li').length); await p.pg.fill('#q', 'kerala'); await p.pg.waitForTimeout(400); const n1 = await p.T(() => document.querySelectorAll('#list li').length); await p.pg.fill('#q', ''); await p.pg.waitForTimeout(200);
    ok(n0 > 50 && n1 > 0 && n1 < n0, 'the list and the search work from the first moment', `${n0} rows, ${n1} for "kerala"`);
    ok(await p.until(() => /real routes/.test(document.getElementById('roadnote').textContent), null, 12000), 'the road distances are taken up when they arrive later');
    ok(await p.T(() => !/local sights/.test(document.getElementById('sub').textContent) && !APP.map.dots), 'without js/local.js the page simply has no local sights');
    clean(p, 'first paint');
  } finally { await p.close(); }
};

// ---- B. the opening sequence, forced; then the shorter one for a returning visitor ----
CHECKS.sequence = async () => {
  let before = null; const p = await page({ init: `window.INTRO = 'force';`, wait: false, before: pg => pg.route(/js\/local\.js/, async r => { if (before === null) before = await pg.evaluate(() => !(window.APP && APP.map.introDone)).catch(() => true); r.continue().catch(() => { }); }) });
  try {
    ok(await p.until(() => __t.seq() >= 0, null, 60000), 'the sequence starts', `page ready after ${p.ms()} ms`);
    await p.until(() => { if (__t.seq() >= .3 && !window.__a) window.__a = { t: +__t.seq().toFixed(2), full: __t.full(), up: __t.up(), on: __t.on(), labs: __t.labs(), home: +__t.home().toFixed(1), short: !!APP.map.io?.o.short }; return !!window.__a; }, null, 8000); const a = await p.T(() => window.__a);
    ok(a.t >= .3 && a.t < 1 && a.full < a.on && a.up < a.on / 2, 'on the first frame after 0.3 s most landmarks have not risen yet', a);
    ok(a.labs === 0, 'the labels wait for the landmarks'); ok(a.home > 3, 'the camera is still on its way to the home view', `${a.home} units away`); ok(!a.short, 'a first-time visitor gets the full sequence');
    ok(await p.until(() => APP.map.introDone, null, 12000), 'the sequence ends'); await p.frames(3);
    const b = await p.T(() => ({ up: __t.up(), on: __t.on(), labs: __t.labs(), home: +__t.home().toFixed(2), ev: __ev.map(e => [e[0], Math.round(e[1]), e[2]]) })), play = b.ev.find(e => e[0] === 'play'), end = b.ev.find(e => e[0] === 'end'), took = play && end ? (end[1] - play[1]) / 1000 : 0;
    ok(b.up === b.on, 'at its end every landmark stands', `${b.up} of ${b.on}`); ok(await p.until(() => __t.full() === __t.on(), null, 10000), 'and each settles at its size (one that gives way to a neighbour shrinks)'); ok(b.labs > 3, 'the labels are shown', `${b.labs} labels`); ok(b.home < .5, 'the camera is in the home view');
    ok(end && end[2] && took > 1.9 && took < 3.3, 'it takes two to three seconds', `${took.toFixed(2)} s`);
    ok(await p.until(() => { const h = document.getElementById('maphint'); return !h.hidden && /^Drag to move, scroll to zoom, hold the right button and drag to turn$/.test(h.textContent); }, null, 4000), 'then the hint for a mouse is shown');
    ok(await p.until(() => APP.map.dots && APP.map.dotN > 0, null, 30000), 'the local sights are loaded after the sequence and drawn as dots'); ok(before === false, 'js/local.js was not asked for before the sequence was over');
    const d = await p.T(async () => { const L = (await import('./js/local.js')).LOCAL, m = APP.map; return { rows: L.length, dots: m.dotN, calls: m.dots.isPoints ? 1 : 0, note: document.getElementById('dotnote')?.textContent || '', kinds: new Set(m.dots.geometry.attributes.k.array.reduce((a, v, i) => { if (i % 3 === 0) a.push([...m.dots.geometry.attributes.k.array.slice(i, i + 3)].map(x => x.toFixed(2)).join()); return a; }, [])).size }; });
    ok(d.dots > 0 && d.dots <= d.rows && d.rows - d.dots < 20 && d.calls === 1, 'one set of points holds a dot for every local sight in the data', `${d.dots} dots for ${d.rows} rows`);
    ok(d.note.includes(d.dots.toLocaleString('en-IN')) && /Zoom in to open them/.test(d.note), 'the legend says what the dots are, with the count from the data', d.note); ok(d.kinds > 3, 'the dots are coloured by kind', `${d.kinds} colours`);
    ok(await p.until(() => APP.map.dots.material.uniforms.o.value > .15 /* at the zoom that shows all of India the dots are now kept faint on purpose, so that the landmarks lead */, null, 20000), 'the dots fade in after the sequence');
    await p.T(() => { const m = APP.map, o = m.by.taj; m.go(m.view(o.x, o.z, 14, .9), 0); }); ok(await p.until(() => !APP.map.dots.visible, null, 8000), 'zoomed in to where the markers take over (distance 14), the dots are gone');
    await p.T(() => APP.map.home(0)); ok(await p.until(() => APP.map.dots.visible && APP.map.dots.material.uniforms.o.value > .15, null, 8000), 'and they come back when zoomed out');
    // a key press: the hint goes and stays away for the session
    await p.pg.keyboard.press('Shift'); ok(await p.until(() => document.getElementById('maphint').hidden || !document.getElementById('maphint').classList.contains('on'), null, 3000), 'the first input removes the hint');
    ok(await p.until(() => { const h = document.getElementById('maphint'); return !h.hidden && /^Small dots are [\d,]+ local sights\. Zoom in to open them\.$/.test(h.textContent); }, null, 5000), 'then, once, a line says what the small dots are', await p.T(() => document.getElementById('maphint').textContent));
    clean(p, 'sequence');
    // the same visitor comes back: the shorter version, no hint
    await p.pg.reload({ waitUntil: 'commit' }); ok(await p.until(() => __t.seq() >= 0, null, 60000), 'on the next visit the sequence starts again'); const s = await p.T(() => ({ short: !!APP.map.io?.o.short, dur: APP.map.io?.dur, end: APP.map.io?.end }));
    ok(s.short && s.end <= 1.3, 'a returning visitor gets the shorter version', s); ok(await p.until(() => APP.map.introDone, null, 12000), 'which ends'); await p.frames(3);
    const c = await p.T(() => ({ up: __t.up(), on: __t.on(), home: +__t.home().toFixed(2) })); ok(c.up === c.on && c.home < .5, 'with the landmarks up and the camera at home', c);
    await p.until(() => APP.map.dots, null, 30000); await p.pg.waitForTimeout(2200); ok(await p.T(() => document.getElementById('maphint').hidden), 'neither hint is shown a second time');
    clean(p, 'returning visitor');
  } finally { await p.close(); }
};

// ---- B. any input ends the sequence at once, and the gesture that ended it already works ----
CHECKS.skip = async () => {
  for (const how of ['drag', 'wheel', 'key']) {
    const p = await page({ init: `window.INTRO = 'force';`, wait: false });
    try {
      await p.until(() => __t.seq() >= .35, null, 60000); const a = await p.T(() => { const m = APP.map; return { t: +__t.seq().toFixed(2), x: m.ctl.target.x, z: m.ctl.target.z, D: m.D, up: __t.up(), on: __t.on() }; });
      if (how === 'drag') {
        await p.pg.mouse.move(860, 400); await p.pg.mouse.down(); const gone = await p.T(() => !APP.map.io); await p.frames(2); const b = await p.T(() => ({ io: !!APP.map.io, up: __t.up(), on: __t.on(), labs: __t.labs(), cur: document.getElementById('stage').style.cursor }));
        ok(a.up < a.on && gone, `a press ${a.t} s into the sequence ends it at once`, `landmarks up before: ${a.up} of ${a.on}`); ok(!b.io && b.up === b.on && b.labs > 3, 'two frames later every landmark and the labels are there', b); ok(b.cur === 'grabbing', 'the pointer shows that the map is held');
        await p.pg.mouse.move(980, 470, { steps: 6 }); await p.frames(2); await p.pg.mouse.up(); await p.frames(2); const c = await p.T(() => { const m = APP.map; return { x: m.ctl.target.x, z: m.ctl.target.z, fly: !!m.fly, sel: !!m.sel }; }), moved = Math.hypot(c.x - a.x, c.z - a.z);
        ok(moved > 3 && !c.fly && !c.sel, 'the same drag moved the map', `${moved.toFixed(1)} map units`);
      } else if (how === 'wheel') {
        await p.pg.mouse.move(860, 400); await p.pg.mouse.wheel(0, -500); await p.frames(1); ok(await p.T(() => !APP.map.io), `a turn of the wheel ${a.t} s into the sequence ends it`); await p.pg.mouse.wheel(0, -500); await p.frames(4);
        const c = await p.T(() => ({ D: APP.map.D, fly: !!APP.map.fly })); ok(c.D < a.D - 5 && !c.fly, 'and the wheel zooms the map', `distance ${a.D.toFixed(0)} to ${c.D.toFixed(0)}`);
      } else {
        await p.pg.keyboard.press('Shift'); ok(await p.T(() => !APP.map.io), `a key ${a.t} s into the sequence ends it`); ok(await p.until(() => !APP.map.fly && __t.home() < .5 && __t.full() === __t.on(), null, 8000), 'and the camera settles in the home view by itself');
      }
      await p.pg.waitForTimeout(900); ok(await p.T(() => { const h = document.getElementById('maphint'); return h.hidden || !/^Drag/.test(h.textContent); }), 'no hint on how to move for someone who is already moving the map'); clean(p, 'skip by ' + how);
    } finally { await p.close(); }
  }
};

// ---- B. reduced motion: everything is complete on the first frame and nothing moves ----
CHECKS.reduced = async () => {
  const p = await page({ reduced: true, init: `window.INTRO = 'force';` });
  try {
    await p.pg.waitForTimeout(1800); const r = await p.T(() => ({ rec: __rec, still: APP.map.still, ev: __ev.length, on: __t.on(), anim: document.getAnimations().filter(a => a.playState === 'running' && a.effect?.getTiming().duration > 1).length /* app.css cuts every transition to 0.01 ms, which is not a movement */, fly: !!APP.map.fly, io: !!APP.map.io, hint: document.getElementById('maphint').textContent }));
    const vis = r.rec.filter(f => f.full >= 0 && f.op > 0) /* until the map is ready its canvas is empty, and the page shows through */, first = vis[0], last = vis[vis.length - 1];
    ok(r.still && !r.ev && r.rec.every(f => f.ph !== 1), 'no sequence is played, even when one is asked for'); ok(first && first.op === 1 && vis.every(f => f.op === 1), 'the map appears without a fade', first && { opacity: first.op });
    ok(first && first.full === r.on && first.labs > 3 && first.home < .5, 'on its first frame the camera is at home and all landmarks and labels are there', first);
    ok(last && vis.every(f => f.D === first.D && f.full === first.full && f.home < .5) && !r.fly && !r.io && !r.anim, 'nothing moves afterwards', { frames: vis.length, running: r.anim }); ok(/^Drag to move/.test(r.hint), 'the hint is still given', r.hint);
    clean(p, 'reduced motion');
  } finally { await p.close(); }
};

// ---- B. a link to a place opens its card, with no sequence ----
CHECKS.deeplink = async () => {
  const p = await page({ hash: '#taj', init: `window.INTRO = 'force';` });
  try {
    ok(await p.until(() => !document.getElementById('card').hidden && /Taj Mahal/.test(document.querySelector('#card h2')?.textContent || ''), null, 10000), 'index.html#taj opens the card of the Taj Mahal'); await p.pg.waitForTimeout(1500);
    const r = await p.T(() => ({ rec: __rec, ev: __ev.length, sel: APP.map.sel?.p.id, on: __t.on(), full: __t.full(), shown: APP.map.shown })), vis = r.rec.filter(f => f.full >= 0 && f.op > 0);
    ok(r.sel === 'taj' && r.shown && !r.ev && r.rec.every(f => f.ph !== 1), 'no sequence is played'); ok(vis.length && vis[0].up === r.on, 'the landmarks stand on the first frame that shows', vis[0]);
    clean(p, 'deep link');
  } finally { await p.close(); }
  // any other link into the page (a local sight, say) gets no sequence either
  const q = await page({ hash: '#local=no-such-sight', init: `window.INTRO = 'force';` });
  try {
    await q.pg.waitForFunction(() => window.APP?.map?.shown, null, { timeout: 20000 }).catch(() => { }); await q.pg.waitForTimeout(1500); const r = await q.T(() => ({ rec: __rec, ev: __ev.length, on: __t.on(), shown: APP.map.shown, done: APP.map.introDone })), vis = r.rec.filter(f => f.full >= 0 && f.op > 0);
    ok(r.shown && r.done && !r.ev && r.rec.every(f => f.ph !== 1) && vis.length && vis[0].up === r.on, 'a link of another kind (#local=...) gets no sequence either', vis[0]); clean(q, 'other deep link');
  } finally { await q.close(); }
};

// ---- B. a session that is handed over (window.claude.hot) carries on where it was, with no sequence ----
CHECKS.restored = async () => {
  const p = await page({ init: `window.INTRO = 'force'; window.claude = { hot: { data: { F: { q: 'fort' }, sel: '', tab: 'explore' } } };` });
  try {
    await p.pg.waitForFunction(() => window.APP?.map?.shown, null, { timeout: 20000 }).catch(() => { }); await p.pg.waitForTimeout(1500); const r = await p.T(() => ({ rec: __rec, ev: __ev.length, on: __t.on(), all: APP.map.P.length, q: document.getElementById('q').value, shown: APP.map.shown, done: APP.map.introDone })), vis = r.rec.filter(f => f.full >= 0 && f.op > 0);
    ok(r.q === 'fort' && r.on > 0 && r.on < r.all, 'the handed-over search is back', `"${r.q}": ${r.on} of ${r.all} landmarks`); ok(r.shown && r.done && !r.ev && r.rec.every(f => f.ph !== 1), 'no sequence is played'); ok(vis.length && vis[0].up === r.on, 'the landmarks stand on the first frame that shows', vis[0]);
    clean(p, 'handed-over session');
  } finally { await p.close(); }
};

// ---- C. mouse: pointer feedback, preview of a place, name of a state ----
CHECKS.hover = async () => {
  const p = await page({ init: `window.INTRO = 'off';` });
  try {
    await p.until(() => __t.full() === __t.on()); await p.pg.keyboard.press('Shift'); await p.pg.waitForTimeout(700);   // no hint in the way
    ok(await p.T(() => getComputedStyle(document.getElementById('stage')).cursor === 'grab'), 'over the map the pointer is a hand that can grab');
    // free land, away from landmarks and labels: the state is outlined and named
    const land = await p.T(() => { const m = APP.map; for (let lat = 30; lat > 10; lat -= .5) for (let lon = 70; lon < 92; lon += .5) { const [x, y] = __t.px(lon, lat), at = m.spot(x, y), s = at && m.h(at.x, at.z) > 0 && m.stateAt(at.x, at.z); if (!s || x < 440 || x > 1240 || y < 150 || y > 690) continue;
      if (m.P.some(o => o.on && Math.min(Math.hypot(o.sx - x, o.sy - y), Math.hypot(o.sx - x, o.gy - y)) < 50 || o.show && Math.abs(o.lx - x) < o.w / 2 + 12 && Math.abs(o.ly - y) < 34)) continue; return { x, y, n: s.n }; } });
    if (ok(!!land, 'there is free land to point at', land && land.n)) {
      await p.pg.mouse.move(land.x - 8, land.y - 6); await p.pg.mouse.move(land.x, land.y, { steps: 2 });
      ok(await p.until(n => { const b = __t.box('stname'); return b.shown && document.querySelector('#stname b').textContent === n && APP.map.hl.visible && APP.map.hs?.n === n; }, land.n, 5000), `resting on free land outlines the state and names it (${land.n})`, await p.T(() => document.getElementById('stname').innerText.replace(/\n+/g, ' | ')));
      ok(await p.T(() => !__t.small('#stname *').length && __t.box('stname').pe === 'none'), 'the name is readable and takes no clicks');
    }
    // a landmark: larger, ringed, labelled, and after a moment a preview
    const pin = await p.T(() => { const o = APP.map.P.filter(o => o.show && o.sx > 520 && o.sx < 1150 && o.sy > 180 && o.sy < 600).sort((a, b) => b.rank - a.rank)[0]; return { id: o.p.id, n: o.p.n, st: o.p.st, x: o.sx, y: o.sy }; });
    await p.pg.mouse.move(pin.x - 60, pin.y - 90); await p.pg.mouse.move(pin.x, pin.y, { steps: 3 });
    ok(await p.until(id => APP.map.hov?.p.id === id && document.getElementById('stage').style.cursor === 'pointer', pin.id, 4000), `over a landmark (${pin.n}) the pointer changes`);
    ok(await p.until(() => APP.map.hov && APP.map.hov.ts > 1.1 && APP.map.hr.visible && APP.map.hov.show && document.getElementById('stname').hidden, null, 5000), 'the landmark grows, gets a soft ring and its label; the name of the state steps back');
    const seen = await p.until(n => { const b = __t.box('preview'); return b.shown && b.op > .9 && document.querySelector('#preview b').textContent === n; }, pin.n, 5000); await p.until(() => document.querySelector('#preview img')?.dataset.ok === '1', null, 5000); const v = await p.T(() => { const e = document.getElementById('preview'), i = e.querySelector('img'), b = __t.box('preview'); return { text: e.innerText.replace(/\n+/g, ' | '), img: i.dataset.th, loaded: +(i.dataset.ok === '1'), pe: b.pe, x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h), small: __t.small('#preview *') }; });
    ok(seen && v.text.includes(pin.st) && /Click to open/.test(v.text) && v.img === pin.id && v.loaded > 0, 'after a moment a preview shows its picture, name, state and crowd', v.text);
    ok(v.pe === 'none' && v.y + v.h < pin.y && v.x >= 400 && v.x + v.w <= 1280, 'the preview takes no clicks and stands clear of the landmark', { x: v.x, y: v.y, w: v.w, h: v.h }); ok(!v.small.length, 'no text in it is under 13 px', v.small);
    await p.T(() => addEventListener('pointerdown', () => setTimeout(() => { window.__press = { rip: __rip, hidden: document.getElementById('preview').hidden }; }), { once: true, capture: true })); await p.pg.mouse.down(); await p.pg.mouse.up(); const press = await p.T(() => window.__press);
    ok(press && press.rip === 1 && press.hidden, 'a press answers at once with a pulse, and the preview goes', press); ok(await p.until(n => !document.getElementById('card').hidden && document.querySelector('#card h2')?.textContent.includes(n), pin.n, 8000), 'the click opens the card');
    await p.until(() => !APP.map.fly, null, 8000); await p.frames(3);
    // a click on free land: a ripple, and the open card closes
    const spot = await p.T(() => { const m = APP.map; for (let y = 240; y < 640; y += 40) for (let x = 520; x < 1200; x += 40) { const at = m.spot(x, y); if (!at || m.h(at.x, at.z) <= 0 || !document.elementFromPoint(x, y)?.closest('#stage')) continue; if (m.P.some(o => o.on && Math.min(Math.hypot(o.sx - x, o.sy - y), Math.hypot(o.sx - x, o.gy - y)) < 60 || o.show && Math.abs(o.lx - x) < o.w / 2 + 12 && Math.abs(o.ly - y) < 34)) continue; return { x, y }; } });
    if (ok(!!spot, 'there is free land to click next to the open place')) { const rip = await p.T(() => __rip); await p.pg.mouse.click(spot.x, spot.y); ok(await p.T(r => __rip === r + 1, rip), 'a click on free land draws a ripple'); ok(await p.until(() => document.getElementById('card').hidden && !APP.map.sel, null, 5000), 'and still closes the open card'); }
    await p.pg.mouse.move(12, 300); ok(await p.until(() => document.getElementById('stname').hidden && !APP.map.hl.visible && document.getElementById('preview').hidden && !APP.map.hov, null, 4000), 'nothing lingers when the pointer leaves the map');
    clean(p, 'hover');
  } finally { await p.close(); }
};

// ---- E. phones: the map is the hero; the sheet has three heights ----
async function phone(w, h, name) {
  const p = await page({ w, h, touch: true, init: `window.INTRO = 'off';` });
  try {
    const cdp = await p.cx.newCDPSession(p.pg), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: Math.round(x), y: Math.round(y) }] });
    const drag = async (x, y0, y1) => { await touch('touchStart', x, y0); for (let i = 1; i <= 8; i++) { await touch('touchMove', x, y0 + (y1 - y0) * i / 8); await p.pg.waitForTimeout(40); } await p.pg.waitForTimeout(250); await touch('touchEnd'); };
    const st = () => p.T(() => { const m = APP.map; return { s: document.body.dataset.sheet, h: Math.round(document.getElementById('panel').getBoundingClientRect().height), pad: m.pad.map(Math.round), eased: m.pe.map(Math.round), fly: !!m.fly }; });
    const settle = s => p.until(s => document.body.dataset.sheet === s && !APP.map.fly && APP.map.pe.every((v, i) => v === APP.map.pad[i]) && Math.abs(document.getElementById('panel').getBoundingClientRect().height - parseFloat(document.getElementById('panel').style.height)) < 1, s, 8000);
    const grip = () => p.T(() => { const r = document.getElementById('grip').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }), tapGrip = async () => { const g = await grip(); await p.pg.touchscreen.tap(g[0], g[1]); };
    await p.until(() => __t.full() === __t.on()); await settle('peek'); const a = await st(), free = [a.pad[2], h - a.pad[1]];
    ok(a.s === 'peek' && a.h >= 200 && a.h <= 225 && a.pad[1] === a.h, `${name}: the sheet opens at peek, about 210 px high (the search field and its two buttons)`, a);
    const peek = await p.T(() => ({ grip: __t.box('grip'), q: __t.box('q'), tabs: __t.box('tabs'), handle: (() => { const r = document.querySelector('#grip i').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), +getComputedStyle(document.querySelector('#grip i')).opacity]; })(), cap: APP.map.cap, coarse: APP.map.coarse }));
    ok(peek.grip.shown && peek.grip.h >= 44 && peek.handle[0] >= 36 && peek.q.shown && peek.q.y + peek.q.h <= h && peek.tabs.y + peek.tabs.h <= peek.q.y + 2, 'at peek it shows a drag handle, the tabs and the whole search field', { handle: peek.handle, searchBottom: Math.round(peek.q.y + peek.q.h), screen: h });
    const c = await p.T(() => ({ t: __t.target().map(Math.round), india: __t.india(), home: +__t.home().toFixed(2), labels: __t.labs() })), mid = (free[0] + free[1]) / 2;
    ok(near(c.t[0], w / 2, 6) && near(c.t[1], mid, 8) && c.home < .5, 'the home view is centred in the part of the screen the sheet and the time bar leave free', { centre: c.t, wanted: [w / 2, Math.round(mid)] });
    ok(c.india.every(q => q[0] >= -4 && q[0] <= w + 4 && q[1] >= free[0] - 6 && q[1] <= free[1] + 6), 'all of India is inside that free part', { ends: c.india, free }); ok(peek.cap > 2.1, 'landmarks are allowed to be larger than on a desktop', `cap ${peek.cap} against 2.1`);
    ok(await p.until(() => /^Drag to move, pinch to zoom, twist two fingers to turn$/.test(document.getElementById('maphint').textContent) && !document.getElementById('maphint').hidden, null, 4000), 'the hint is worded for touch');
    const hb = await p.T(() => __t.box('maphint')); ok(hb.x >= 0 && hb.x + hb.w <= w && hb.y + hb.h <= free[1] && hb.font >= 13, 'the hint fits on the screen, above the sheet', { x: Math.round(hb.x), w: Math.round(hb.w), bottom: Math.round(hb.y + hb.h) });
    // the handle, by tap
    const seen = []; for (const want of ['half', 'tall', 'half', 'peek']) { await tapGrip(); await settle(want); seen.push((await st()).s); }
    ok(seen.join() === 'half,tall,half,peek', 'a tap on the handle moves the sheet through half, tall, half and back to peek', seen.join(' > '));
    await tapGrip(); await settle('half'); await p.frames(2); const half = await st(), ch = await p.T(() => ({ t: __t.target().map(Math.round), india: __t.india(), cut: APP.map.P.filter(o => o.show && o.ly + o.lh / 2 > innerHeight - APP.map.pad[1] + 4).map(o => o.p.n), labs: __t.labs() })), mh = (half.pad[2] + h - half.pad[1]) / 2;
    ok(near(half.h, h / 2, 4) && half.pad[1] === half.h, 'half is half of the screen, and the map knows', half); ok(near(ch.t[1], mh, 8) && ch.india[0][1] >= half.pad[2] - 30 && ch.india[1][1] <= h - half.pad[1] + 30, 'the home view follows: India is centred in the smaller free part', { centre: ch.t, wanted: Math.round(mh), northSouth: [ch.india[0][1], ch.india[1][1]] }); ok(!ch.cut.length && ch.labs >= 2, 'no label is cut in half by the edge of the sheet', ch.cut.length ? ch.cut : `${ch.labs} labels`);
    await tapGrip(); await settle('tall'); const tall = await st(); ok(tall.h >= h - 80 && tall.h <= h - 56, 'tall leaves the time bar in view', tall); await tapGrip(); await settle('half'); await tapGrip(); await settle('peek');
    // the handle, by drag
    let g = await grip(); await drag(g[0], g[1], g[1] - (h / 2 - 160) - 20); await settle('half'); const d1 = (await st()).s; g = await grip(); await drag(g[0], g[1], g[1] + h / 2); await settle('peek'); const d2 = (await st()).s;
    ok(d1 === 'half' && d2 === 'peek', 'dragging the handle up and down moves the sheet too', `${d1}, then ${d2}`);
    // a place raises it
    const pin = await p.T(() => { const o = APP.map.P.filter(o => o.show && o.sy > 150).sort((a, b) => b.rank - a.rank)[0]; return { id: o.p.id, n: o.p.n, x: o.sx, y: o.sy }; }); await p.pg.touchscreen.tap(pin.x, pin.y);
    ok(await p.until(n => !document.getElementById('card').hidden && document.querySelector('#card h2')?.textContent.includes(n), pin.n, 8000), `a tap on a landmark opens its card (${pin.n})`); await settle('half'); const up = await st();
    ok(up.s === 'half' && up.pad[1] === up.h, 'opening a place raises the sheet to half', up); await p.until(() => !APP.map.fly, null, 8000); await p.frames(2);
    const at = await p.T(id => { const o = APP.map.by[id]; return [Math.round(o.sx), Math.round(o.gy)]; }, pin.id); ok(near(at[0], w / 2, 30) && at[1] > up.pad[2] && at[1] < h - up.pad[1], 'the place is shown in the free part above the sheet', { place: at, free: [up.pad[2], h - up.pad[1]] });
    // a tap on free land names the state
    await p.T(() => document.getElementById('cardback')?.click()); for (let i = 0; i < 4 && (await st()).s !== 'peek'; i++) { await tapGrip(); await settle((await st()).s); } await p.T(() => { const m = APP.map; m.go(m.view(m.X(80.5), m.Z(21.5), 70, .7), 0); }); await settle('peek'); await p.frames(3);   // zoomed in a little: from far away every tap on a small screen finds a landmark
    const land = await p.T(([w, h]) => { const m = APP.map; for (let lat = 33; lat > 9; lat -= .5) for (let lon = 69; lon < 96; lon += .5) { const [x, y] = __t.px(lon, lat), at = m.spot(x, y), s = at && m.h(at.x, at.z) > 0 && m.stateAt(at.x, at.z); if (!s || x < 20 || x > w - 20 || y < m.pad[2] + 60 || y > h - m.pad[1] - 20) continue;
      if (m.P.some(o => o.on && Math.min(Math.hypot(o.sx - x, o.sy - y), Math.hypot(o.sx - x, o.gy - y)) < 44 || o.show && Math.abs(o.lx - x) < o.w / 2 + 6 && Math.abs(o.ly - y) < 24)) continue; return { x, y, n: s.n }; } }, [w, h]);   // a finger picks the landmark within 34 px, 41 px for a small one
    if (ok(!!land, 'there is free land to tap', land && land.n)) { const r0 = await p.T(() => __rip); await p.pg.touchscreen.tap(land.x, land.y); ok(await p.until(([n, r]) => __rip > r && !document.getElementById('stname').hidden && document.querySelector('#stname b').textContent === n, [land.n, r0], 4000), 'a tap on free land draws a ripple and names the state for a moment', land.n); ok(await p.until(() => document.getElementById('stname').hidden, null, 5000), 'the name goes away by itself'); }
    // sizes of what was added
    await p.T(() => document.getElementById('legbtn').click()); await p.frames(1);
    const z = await p.T(() => ({ legbtn: __t.box('legbtn'), legend: __t.box('legend'), how: __t.box('how'), grip: __t.box('grip'), zhome: __t.box('zhome'), small: __t.small('#grip span, #maphint, #legend, #legend *, #stname *, .lab b, .lab span, #tabs button, #q'), wide: document.documentElement.scrollWidth, levels: document.querySelectorAll('#levels li').length, note: document.getElementById('dotnote')?.textContent || '' }));
    ok(z.legbtn.shown && z.legbtn.w >= 44 && z.legbtn.h >= 44 && z.grip.h >= 44 && z.how.shown && z.how.h >= 44 && z.zhome.w >= 44 && z.zhome.h >= 44, 'the handle, the legend button and what the legend holds are at least 44 px', { legbtn: [z.legbtn.w, z.legbtn.h], grip: [z.grip.w, z.grip.h], how: [Math.round(z.how.w), z.how.h] });
    ok(z.legend.shown && z.legend.x >= 0 && z.legend.x + z.legend.w <= w && z.levels >= 5, 'the legend opens from its button and fits on the screen', { x: z.legend.x, w: Math.round(z.legend.w) }); ok(!z.small.length, 'no text is under 13 px', z.small); ok(z.wide <= w, 'nothing is wider than the screen', z.wide);
    const lp = await p.T(([w, h]) => { const m = APP.map, L = document.getElementById('legend').getBoundingClientRect(), o = m.P.filter(o => o.on && o.vis && !o.clash && o.sx > 30 && o.sx < w - 30 && (o.sy > L.bottom + 40 || o.gy < L.top - 12) /* the key now opens upwards from its button above the sheet: the landmark for this tap is one clear of it, above or below */ && o.sy > m.pad[2] + 12 && o.gy < h - m.pad[1] - 30).sort((a, b) => b.rank - a.rank)[0]; return o ? { n: o.p.n, x: o.sx, y: (o.sy + o.gy) / 2 } : null; }, [w, h]);
    await p.pg.touchscreen.tap(lp ? lp.x : w / 2, lp ? lp.y : free[0] + 200); ok(await p.until(() => !document.getElementById('legend').classList.contains('open'), null, 3000), 'a tap elsewhere closes the legend');
    if (ok(!!lp, 'that tap was on a landmark', lp && lp.n)) { await p.pg.waitForTimeout(700); ok(await p.T(() => document.getElementById('card').hidden && !APP.map.sel), 'and on the map it does nothing else: the place under the finger does not open');
      await p.pg.touchscreen.tap(lp.x, lp.y); ok(await p.until(n => !document.getElementById('card').hidden && document.querySelector('#card h2')?.textContent.includes(n), lp.n, 8000), 'the next tap opens it as usual'); }
    clean(p, name);
  } finally { await p.close(); }
}
CHECKS.phone = () => phone(390, 780, 'phone 390 x 780');
CHECKS.small = () => phone(360, 640, 'phone 360 x 640');

try {
  for (const k of Object.keys(CHECKS)) { if (only.length && !only.includes(k)) continue; console.log('\n' + k); const t = Date.now(); try { await CHECKS[k](); } catch (e) { ok(false, `${k} could not be finished`, (e.stack || e.message || String(e)).split('\n').slice(0, 3).join(' | ').slice(0, 400)); } console.log(`  (${((Date.now() - t) / 1000).toFixed(1)} s)`); }
} finally { await browser.close(); }
if (notes.size) console.log('\nnotes\n  ' + [...notes].slice(0, 8).join('\n  '));
console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);

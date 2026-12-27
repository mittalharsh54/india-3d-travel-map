// Finds the texts of the page that the translation tables do not cover.
//   node tools/check_i18n.mjs [http://localhost:8123] --pseudo <folder>   every key "translates" to itself between ⟦ and ⟧ (the folder is
//                                                                         written by: node tools/i18n_build.mjs --pseudo <folder>);
//                                                                         whatever the page shows outside brackets has no key at all
//   node tools/check_i18n.mjs [http://localhost:8123] --lang ta           the real table of a language: lists what stayed English
// Options: --size 1280x800 (default; a width under 800 is driven as a phone)   --places 12 (open only the first 12 place cards; default all)
//          --out <file.json> (the full list)   --shots <folder> (a picture of each state)   --quick (skip the walk-throughs)
// It drives the page through its screens: the list and its filters, every place card, the trip planner with each ready route, the themed
// tours, a walk-through of a headline place and of a local sight. Text under an element marked data-notr (a local sight's own name and
// description, an answer from Claude) is not the page's own and is left out. Exit code 1 when something uncovered was found.
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf('--' + n); return i < 0 ? d : A[i + 1]; }, flag = n => A.includes('--' + n);
const url = (A[0] && !A[0].startsWith('--') ? A[0] : 'http://localhost:8123').replace(/\/$/, ''), pseudo = opt('pseudo', ''), lang = pseudo ? 'hi' : opt('lang', 'hi');
const [W, H] = opt('size', '1280x800').split('x').map(Number), nPlaces = opt('places', 'all'), shots = opt('shots', ''), out = opt('out', '');
if (shots) fs.mkdirSync(shots, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const cx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: W < 800, isMobile: W < 800 }); await cx.addInitScript(() => { try { localStorage.getItem('india3d.lang') || localStorage.setItem('india3d.lang', '"en"'); } catch { } });   // not the first-visit language box
const pg = await cx.newPage(), errs = [];
pg.on('pageerror', e => errs.push(e.message));
if (pseudo) for (const f of ['hi.js', 'gen_hi.js', 'stops_hi.js']) await pg.route('**/js/lang/' + f, r => r.fulfill({ body: fs.readFileSync(path.join(pseudo, f)), contentType: 'text/javascript' }));
await pg.addInitScript(() => { window.INTRO = 'off'; window.TOUR = 'off'; });
const T = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms), found = new Map(), log = [];   // text → { where, state, n }
// What is on screen and not covered. In the test table a covered text sits between brackets; with a real table, the engine's own list says what stayed English.
const collect = async state => {
  const L = await T(pseudo => { const out = [], off = e => e.closest('[data-notr],script,style,noscript,textarea,code'), vis = e => e.checkVisibility ? e.checkVisibility({ visibilityProperty: true }) : !!e.offsetParent;
    const bare = s => { let d = 0, o = ''; for (const c of s) { if (c === '⟦') d++; else if (c === '⟧') d = Math.max(0, d - 1); else if (!d) o += c; } return o.trim(); };
    const where = e => { const p = []; for (let x = e; x && x !== document.body && p.length < 4; x = x.parentElement) p.unshift(x.id ? '#' + x.id : x.tagName.toLowerCase() + (x.classList[0] ? '.' + x.classList[0] : '')); return p.join(' > '); };
    if (!pseudo) return window.I18N.missing.map(m => [m[0], '']);
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { const e = n.parentElement; if (!e || off(e) || !vis(e)) continue; const t = n.nodeValue.trim(); if (t && /[a-z]{2}/.test(bare(t))) out.push([t, where(e)]); }
    for (const e of document.querySelectorAll('[aria-label],[title],[placeholder],[alt]')) { if (off(e) || !vis(e)) continue; for (const a of ['aria-label', 'title', 'placeholder', 'alt']) { const t = e.getAttribute(a); if (t && /[a-z]{2}/.test(bare(t))) out.push([t, where(e) + ' @' + a]); } }
    return out; }, !!pseudo);
  let fresh = 0; for (const [t, w] of L) { const k = t.replace(/\d+/g, '0'); const f = found.get(k); if (f) f.n++; else { found.set(k, { text: t, where: w, state, n: 1 }); fresh++; } }
  log.push(`${state}: ${fresh} new`); if (shots) await pg.screenshot({ path: path.join(shots, `${String(log.length).padStart(2, '0')}-${state.replace(/[^a-z0-9]+/gi, '-').slice(0, 40)}.png`) }).catch(() => { });
};
const step = async (state, f) => { try { await f(); await wait(250); await collect(state); } catch (e) { log.push(`${state}: COULD NOT BE DRIVEN (${String(e.message).split('\n')[0].slice(0, 140)})`); } };
const click = s => T(s => { const e = document.querySelector(s); if (!e) throw new Error('no ' + s); e.click(); }, s), has = s => T(s => !!document.querySelector(s), s);
const openAll = root => T(root => { const r = document.querySelector(root); if (!r) return; r.querySelectorAll('details').forEach(d => { d.open = true; }); }, root);
const idle = () => pg.waitForFunction(() => !document.getElementById('fade')?.classList.contains('on'), null, { timeout: 90000 });

await pg.goto(url + '/index.html', { waitUntil: 'load' });
await pg.waitForFunction(() => window.APP && (!document.getElementById('load') || document.getElementById('load').hidden), null, { timeout: 120000 });
await pg.waitForFunction(() => !!document.getElementById('dotnote') || !!window.APP.enterLocal, null, { timeout: 90000 }).catch(() => { });
const ok = await T(async lang => { if (!window.I18N) await import('./js/i18n.js'); try { await window.I18N.set(lang); return window.I18N.lang; } catch (e) { return 'failed: ' + e.message; } }, lang);
if (ok !== lang) { console.error(`the language ${lang} could not be set: ${ok}`); await b.close(); process.exit(2); }
await wait(600);
await step('start', async () => { });
await step('filters open', async () => { await click('#fbtn'); await wait(300); await T(() => { for (const s of document.querySelectorAll('#finder select')) s.dispatchEvent(new Event('focus')); }); });
await step('search without a match', async () => { await pg.fill('#q', 'zzqqzz'); await wait(500); });
await T(() => { const q = document.getElementById('q'); q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true })); });
await step('legend', async () => { await click('#legbtn'); });
await step('about', async () => { await click('#how'); await wait(500); });
await T(() => { document.querySelector('#about [aria-label], #about button')?.click(); const a = document.getElementById('about'); if (a?.open) a.close?.(); });
await step('date', async () => { await click('#datebtn'); });
// every place card, with everything in it unfolded
const ids = await T(async () => (await import('./js/places.js')).PLACES.map(p => p.id)), some = nPlaces === 'all' ? ids : ids.slice(0, +nPlaces);
let cards = 0; for (const id of some) { try { await T(id => window.APP.open(id), id); await wait(160); await openAll('#card'); await wait(60); await collect('card ' + id); cards++; log.pop(); } catch (e) { log.push(`card ${id}: COULD NOT BE DRIVEN (${String(e.message).slice(0, 100)})`); } }
log.push(`place cards: ${cards} of ${some.length} opened`);
await step('ask the guide', async () => { await T(() => window.APP.open('taj')); await wait(300); await T(() => { const bt = [...document.querySelectorAll('#card button')].find(x => /ask/i.test(x.id + x.className)); bt?.click(); }); await wait(300); });
// the planner: empty, then each ready route with its options open
await step('plan, empty', async () => { await click('#tab-plan'); await wait(500); });
const routes = await T(() => [...document.querySelectorAll('#plan button')].filter(x => x.querySelector('img.th')).length);
for (let i = 0; i < routes; i++) await step('route ' + (i + 1), async () => {
  await T(() => { try { localStorage.removeItem('india3d.trip'); } catch { /* no storage */ } }); await click('#tab-plan'); await wait(200);
  const n = await T(i => { const L = [...document.querySelectorAll('#plan button')].filter(x => x.querySelector('img.th')); if (!L[i]) return 0; L[i].click(); return L.length; }, i); if (!n) { await T(() => { const c = [...document.querySelectorAll('#plan button')].find(x => /clear/i.test(x.id + x.className)); c?.click(); }); throw new Error('the ready routes are not on screen'); }
  await wait(900); await openAll('#plan'); await T(() => { for (const x of document.querySelectorAll('#plan [aria-expanded="false"]')) { if (!/more/.test(x.className)) x.click(); } }); await wait(400); await openAll('#plan');
  if (i === 0) { await T(() => document.querySelector('#plan .more')?.click()); await wait(200); }
  await collect('route ' + (i + 1) + ', unfolded'); log.pop();
  await T(() => { const c = [...document.querySelectorAll('#plan button')].find(x => x.id === 'clear' || /clear/i.test(x.className)); c?.click(); }); await wait(300); if (await has('#toast button')) await wait(50);
});
// themed tours
await click('#tab-explore').catch(() => { }); await wait(300);
const tours = await T(() => document.querySelectorAll('.trcard').length);
for (let i = 0; i < tours; i++) await step('themed tour ' + (i + 1), async () => { await T(i => document.querySelectorAll('.trcard')[i].click(), i); await wait(1500); await collect('themed tour ' + (i + 1) + ', running'); log.pop(); await T(() => { const x = document.querySelector('#trail [aria-label], .trbar button:last-child'); x?.click(); }); await wait(400); });
if (!flag('quick')) {
  // inside a headline place
  await step('walk-through of the Taj Mahal', async () => { await T(() => window.APP.enter('taj')); await pg.waitForFunction(() => window.APP.inside && !document.getElementById('walk').hidden, null, { timeout: 120000 }); await idle(); await wait(900); });
  await step('walk-through, options', async () => { await click('#woptb'); await wait(400); });
  for (let i = 0; i < 4; i++) await step('walk-through, stop ' + (i + 1), async () => { await T(i => document.querySelectorAll('#wstops button')[i]?.click(), i); await wait(700); await idle(); });
  await step('walk-through, guided tour', async () => { await click('#wtour'); await wait(1500); await idle(); }); await click('#wtour').catch(() => { });
  await step('walk-through, rain in January', async () => { await pg.selectOption('#wmonth', '1'); await wait(600); await idle(); await pg.selectOption('#wwx', 'rain').catch(() => { }); await wait(500); });
  await step('back on the map', async () => { await click('#wback'); await pg.waitForFunction(() => !window.APP.inside, null, { timeout: 60000 }); await idle(); await wait(600); });
  // a local sight: its card, then its typical model
  await step('local sight, card', async () => { await T(() => window.APP.open('hampi')); await pg.waitForSelector('#nearbox .near.local:not(#nearmain) li button', { timeout: 30000 }); await T(() => document.querySelector('#nearbox .near.local:not(#nearmain) li button').click()); await pg.waitForSelector('#lstep', { timeout: 15000 }); await wait(1500); await openAll('#card'); });
  await step('local sight, inside', async () => { await click('#lstep'); await pg.waitForFunction(() => window.APP.inside && !document.getElementById('walk').hidden, null, { timeout: 120000 }); await idle(); await T(() => window.I18N.models()); await wait(900); });
  for (let i = 0; i < 4; i++) await step('local sight, stop ' + (i + 1), async () => { await T(i => document.querySelectorAll('#wstops button')[i]?.click(), i); await wait(700); await idle(); });
  await step('local sight, back', async () => { await click('#wback'); await pg.waitForFunction(() => !window.APP.inside, null, { timeout: 60000 }); await idle(); await wait(500); });
  await step('local sights of an area', async () => { await T(() => { const m = window.APP.map; m.go(m.view(m.X(73.83), m.Z(15.49), 3.8, .86), .6); }); await wait(3500);   /* over Goa, close enough for the button that lists an area's sights */ if (await has('#areabtn:not([hidden])')) { await click('#areabtn'); await wait(900); } });
}
await b.close();
const L = [...found.values()].sort((a, b) => a.state.localeCompare(b.state) || b.n - a.n);
console.log(log.join('\n')); console.log(`\n${L.length} texts ${pseudo ? 'have no key' : 'stayed English'}${errs.length ? `; page errors: ${[...new Set(errs)].slice(0, 3).join(' | ')}` : ''}`);
for (const f of L.slice(0, +opt('show', 400))) console.log(`  [${f.state}] ${JSON.stringify(f.text.slice(0, 200))}${f.where ? '   ' + f.where : ''}${f.n > 1 ? '  ×' + f.n : ''}`);
if (out) fs.writeFileSync(out, JSON.stringify(L, null, 1));
process.exit(L.length ? 1 : 0);

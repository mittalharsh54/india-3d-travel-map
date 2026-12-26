// The icons and the link-preview picture for the copy of the map on its own web address, written to site/ and favicon.ico.
// Icons: the outline of India from assets/india.json. Preview: the real map, photographed in a headless browser.
// Needs playwright (NODE_PATH) and the site served locally:   python3 -m http.server 8140 &   node tools/build_site_art.mjs http://127.0.0.1:8140/
import fs from 'fs'; import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright'), root = new URL('..', import.meta.url).pathname, base = process.argv[2] || 'http://127.0.0.1:8140/';
fs.mkdirSync(root + 'site', { recursive: true });
const D = JSON.parse(fs.readFileSync(root + 'assets/india.json', 'utf8')), rings = [];
for (const s of D.states) { if (/Andaman|Lakshadweep/.test(s.n)) continue; for (const r of s.p) rings.push(r); }
const X = 100, k = Math.cos(22 * Math.PI / 180), xs = rings.flat().map(p => p[0] * k), ys = rings.flat().map(p => -p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), sc = X / Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0), ox = (X - (Math.max(...xs) - x0) * sc) / 2, oy = (X - (Math.max(...ys) - y0) * sc) / 2;
const d = rings.map(r => { let last = null, o = ''; r.forEach((p, i) => { const q = [(p[0] * k - x0) * sc + ox, (-p[1] - y0) * sc + oy]; if (last && i < r.length - 1 && Math.hypot(q[0] - last[0], q[1] - last[1]) < .7) return; o += (o ? 'L' : 'M') + q.map(v => v.toFixed(1)).join(' '); last = q; }); return o + 'Z'; }).filter(s => s.length > 24).join('');
const svg = (m, r) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${r}" fill="#c4125a"/><g transform="translate(${m} ${m}) scale(${(512 - 2 * m) / 100})"><path d="${d}" fill="#fff" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></g></svg>`;
fs.writeFileSync(root + 'site/icon.svg', svg(62, 104));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const shot = async (s, size, file) => { const p = await b.newPage({ viewport: { width: size, height: size } }); await p.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${s}`); const o = await p.screenshot({ omitBackground: true, ...(file ? { path: root + file } : {}) }); await p.close(); return o; };
await shot(svg(62, 104), 192, 'site/icon-192.png'); await shot(svg(62, 104), 512, 'site/icon-512.png'); await shot(svg(110, 0), 512, 'site/icon-mask-512.png'); await shot(svg(62, 0), 180, 'site/icon-180.png');
const png = await shot(svg(40, 90), 32), head = Buffer.alloc(22); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4); head[6] = 32; head[7] = 32; head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12); head.writeUInt32LE(png.length, 14); head.writeUInt32LE(22, 18); fs.writeFileSync(root + 'favicon.ico', Buffer.concat([head, png]));
const p = await b.newPage({ viewport: { width: 1200, height: 630 } }); await p.addInitScript(() => { localStorage.setItem('india3d.lang', '"en"'); localStorage.setItem('india3d.theme', '"light"'); });
await p.goto(base); await p.waitForFunction(() => window.APP, null, { timeout: 60000 }); await p.waitForTimeout(6000);
await p.addStyleTag({ content: 'body>*:not(#stage):not(#og){display:none!important}#og{position:fixed;left:56px;top:0;bottom:0;width:500px;display:flex;flex-direction:column;justify-content:center;z-index:99;color:#0b2a33}#og b{font:400 82px/1 "Rozha One",serif}#og p{font:500 33px/1.35 Mukta,sans-serif;margin:22px 0 0}' });
await p.evaluate(() => { const o = document.createElement('div'); o.id = 'og'; o.innerHTML = '<b>India 3D travel map</b><p>Step inside 121 places across India and plan your trip</p>'; document.body.append(o); const m = APP.map; m.pad = [500, 0, 0]; m.pe = [500, 0, 0]; m.resize(); const g = m.homeAt; m.homeAt = function () { return this.box(this.X(68.2), this.Z(36.9), this.X(97.4), this.Z(7.6), .5, 1, [0, 0, 0, 44]); }; m.home(0); m.homeAt = g; });
await p.waitForTimeout(3500); await p.screenshot({ path: root + 'site/preview.jpg', type: 'jpeg', quality: 86 }); await b.close();
for (const f of fs.readdirSync(root + 'site')) console.log(f, fs.statSync(root + 'site/' + f).size);

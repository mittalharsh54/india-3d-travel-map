// The pages that search engines and link previews read, for the copy of the map on its own web address:
//   places/<id>/index.html   one plain page for each headline place, made from the same data as the map
//   places/index.html        the list of them, by state
//   sitemap.xml, robots.txt, manifest.json
// The hosted Claude artifact does not use them. Pictures: tools/build_site_art.mjs.
// Run from the project folder after changing js/places.js, js/fees.js, js/photos.js or js/climate.js:   node tools/build_pages.mjs
import fs from 'fs';
const SITE = 'https://india.addrawtech.com', root = new URL('..', import.meta.url).pathname, js = f => import(root + 'js/' + f);
// the full guide of each place, as the walk-through gives it (data/guide, tools/build_guides.mjs)
const SEE = Object.assign({}, ...fs.readdirSync(root + 'data/guide').filter(f => f.endsWith('.json')).map(f => Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(root + 'data/guide/' + f, 'utf8'))).map(([k, v]) => [k, v.see]))));
// the well-known sights near a place and the shrines that belong to the same visit: the lists of the card (js/local_more.js, WITH in js/nearby.js)
const { ADD, CHANGE, PICKS } = await js('local_more.js'), { LOCAL } = await js('local.js'), SN = new Map(), CNT = new Map();
for (const r of [...LOCAL, ...ADD]) { let k = 'L' + r[7]; if (!r[7]) { const c = `${r[1].toFixed(4)},${r[2].toFixed(4)}`, n = (CNT.get(c) || 0) + 1; CNT.set(c, n); k = 'L' + c + (n > 1 ? '~' + n : ''); } SN.set(k, CHANGE[k]?.n || r[0]); }
const src = fs.readFileSync(root + 'js/nearby.js', 'utf8'), WITH = Function(`${src.slice(src.indexOf('const WITH'), src.indexOf('let PICKS'))}; return WITH;`)(), x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const sights = p => { const w = WITH[p.id] || [], s = [...new Set((PICKS[p.id] || []).filter(i => !w.some(y => y[0] === i)).map(i => SN.get(i)))].slice(0, 12);
  return (w.length ? `<h2>Visit together</h2>\n<ul>${w.map(([i, y]) => `<li><b>${x(SN.get(i))}</b>${y ? ': ' + x(y) : ''}</li>`).join('')}</ul>\n` : '') + (s.length ? `<h2>Well-known sights nearby</h2>\n<p>${s.map(x).join(', ')}.</p>\n` : ''); };
const { PLACES, CATS } = await js('places.js'), { FEES } = await js('fees.js'), { RULES } = await js('fees.js'), { PHOTOS } = await js('photos.js'), { ACCESS } = await js('access.js'), { SACRED } = await js('kids.js'), { CLIMATE } = await js('climate.js'), { VIEWS } = await js('view_list.js');
const OBS = (await js('climate_obs.js')).CLIMATE_OBS || {};
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], DAY = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
const e = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), url = u => /^https?:\/\//.test(u || '') ? e(encodeURI(decodeURI(u))) : '', dot = s => /[.!?]$/.test(s) ? s : s + '.';
const clock = h => { const H = Math.floor(h), m = Math.round((h - H) * 60); return `${H % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${H % 24 < 12 ? 'am' : 'pm'}`; }, inr = v => v === 0 ? 'Free' : '₹' + v.toLocaleString('en-IN');
// months in a row become a range: [10,11,12,1,2,3] is "October to March"
const months = L => { const S = new Set(L); if (S.size === 12) return 'all year'; const out = []; for (const m of L) if (!S.has((m + 10) % 12 + 1)) { let z = m; while (S.has(z % 12 + 1)) z = z % 12 + 1; out.push(m === z ? MONTH[m - 1] : (m % 12 + 1 === z ? `${MONTH[m - 1]} and ${MONTH[z - 1]}` : `${MONTH[m - 1]} to ${MONTH[z - 1]}`)); } return out.join(', '); };
const km = (a, b) => { const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
const css = `:root{--ink:#0b2a33;--mut:#4a636b;--bg:#eef5f5;--panel:#fff;--line:#d5e2e4;--acc:#c4522c;--on:#fff;color-scheme:light dark}@media(prefers-color-scheme:dark){:root{--ink:#e9f3f4;--mut:#a6bec4;--bg:#0b232b;--panel:#0f2c35;--line:#284a54;--acc:#e58f70;--on:#2f1207}}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 Mukta,'Noto Sans Devanagari',system-ui,sans-serif}main,header.top,footer{max-width:860px;margin:auto;padding:0 20px}header.top{padding:16px 20px;display:flex;gap:18px;flex-wrap:wrap}a{color:var(--acc);text-underline-offset:3px}h1,h2{font-family:'Rozha One',Georgia,serif;font-weight:400;line-height:1.15;text-wrap:balance}h1{font-size:clamp(32px,7vw,48px);margin:14px 0 4px}h2{font-size:26px;margin:34px 0 10px}.sub{color:var(--mut);margin:0 0 18px}figure{margin:0 0 20px}figure img{display:block;width:100%;height:auto;max-height:520px;object-fit:cover;border-radius:16px}figcaption{color:var(--mut);font-size:14px;margin-top:6px;overflow-wrap:anywhere}.go{display:inline-block;background:var(--acc);color:var(--on);text-decoration:none;font-weight:600;font-size:18px;padding:12px 24px;border-radius:12px;margin:6px 0 4px}dl{display:grid;grid-template-columns:minmax(120px,auto) 1fr;gap:8px 20px;background:var(--panel);border-radius:14px;padding:18px 20px;margin:0}dt{color:var(--mut)}dd{margin:0}.wrap{overflow-x:auto;background:var(--panel);border-radius:14px;padding:6px 16px}table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:7px 10px 7px 0;border-bottom:1px solid var(--line);font-weight:400}tr:last-child>*{border:0}thead th{color:var(--mut)}td{font-variant-numeric:tabular-nums}.note{color:var(--mut);font-size:15px}li{margin:6px 0}footer{padding:30px 20px 50px;color:var(--mut);font-size:15px}.cols{columns:2;column-gap:34px;padding-left:20px}@media(max-width:560px){.cols{columns:1}dl{grid-template-columns:1fr;gap:0}dd{margin-bottom:10px}}`;
const page = (o, body) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(o.title)}</title>
<meta name="description" content="${e(o.desc)}">
<link rel="canonical" href="${SITE}${o.path}">
<meta property="og:type" content="website"><meta property="og:site_name" content="India 3D travel map">
<meta property="og:title" content="${e(o.title)}"><meta property="og:description" content="${e(o.desc)}">
<meta property="og:url" content="${SITE}${o.path}"><meta property="og:image" content="${SITE}/${o.img[0]}"><meta property="og:image:width" content="${o.img[1]}"><meta property="og:image:height" content="${o.img[2]}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/site/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/site/icon-180.png">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Mukta:wght@400;600&family=Rozha+One&display=swap">
<style>${css}</style>
${o.ld ? `<script type="application/ld+json">${JSON.stringify(o.ld).replace(/</g, '\\u003c')}</script>\n` : ''}</head>
<body>
<header class="top"><a href="/">India 3D travel map</a><a href="/places/">All places</a></header>
<main>
${body}
</main>
<footer>Ticket prices, hours and rules change. Please check with the place before you go.</footer>
</body>
</html>
`;
const cut = (s, n) => s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n - 1)).replace(/[\s,;:.]+$/, '') + '…';
fs.rmSync(root + 'places', { recursive: true, force: true });
for (const p of PLACES) {
  const ph = PHOTOS[p.id]?.pics?.[0], f = FEES[p.id], a = ACCESS[p.id], c = CLIMATE[p.id], o = OBS[p.id], hi = o?.hi || c?.hi, lo = o?.lo || c?.lo, rain = o?.rain || c?.rain, holy = SACRED.has(p.id), best = months(p.best), path = `/places/${p.id}/`;
  const img = ph ? [ph.f, ph.w, ph.h] : ['site/preview.jpg?v=2', 1200, 630], hours = p.hrs[1] - p.hrs[0] >= 24 ? 'Open all day' : `${clock(p.hrs[0])} to ${clock(p.hrs[1])}`, off = p.off == null ? '' : `, closed on ${DAY[p.off]}`;
  const near = PLACES.filter(q => q !== p).map(q => [q, km(p, q)]).sort((x, y) => x[1] - y[1]).slice(0, 5), R = Object.values(RULES).filter(r => !r.kids && r.places?.includes(p.id));
  const desc = cut(`${p.n} in 3D: walk through it online. Best time to visit: ${best}. ${dot(p.d)}`, 160);
  const body = `<h1>${e(p.n)}</h1>
<p class="sub"><span lang="hi">${e(p.hi)}</span> · ${e(p.st)} · ${e(CATS[p.cat])}</p>
${ph ? `<figure><img src="/${e(ph.f)}" width="${ph.w}" height="${ph.h}" alt="${e(ph.cap || p.n)}"><figcaption>${ph.cap ? e(dot(cut(ph.cap, 160))) + ' ' : ''}Photo: ${ph.page ? `<a href="${url(ph.page)}">${e(ph.by || 'Wikimedia Commons')}</a>` : e(ph.by)}, ${ph.licUrl ? `<a href="${url(ph.licUrl)}">${e(ph.lic)}</a>` : e(ph.lic)}</figcaption></figure>
` : ''}<p>${e(dot(p.d))}</p>
<p><a class="go" href="/#${p.id}">Open ${e(p.n)} on the 3D map</a></p>${VIEWS[p.id] ? `\n<p><a class="go" href="/#${p.id}/3d">3D view: walk through ${VIEWS[p.id]} real photographs of ${e(p.n)}</a></p>` : ''}
<p class="note">Choose “Step inside” there to walk through a simplified 3D model. It is free and needs no sign-up.</p>
<h2>Plan your visit</h2>
<dl><dt>Best months</dt><dd>${e(best[0].toUpperCase() + best.slice(1))}</dd><dt>Hours</dt><dd>${e(hours + off)}</dd>${p.opt.season ? `<dt>Season</dt><dd>Open ${e(months(p.opt.season))}</dd>` : ''}<dt>Time to allow</dt><dd>About ${p.stay} hour${p.stay === 1 ? '' : 's'}</dd>${a?.air ? `<dt>Nearest airport</dt><dd>${e(a.air[0])}, ${a.air[5]} km in a straight line</dd>` : ''}${a?.rail ? `<dt>Nearest main station</dt><dd>${e(a.rail[0])}, ${a.rail[4]} km in a straight line</dd>` : ''}</dl>
<h2>What to see</h2>
<ul>${(SEE[p.id] || p.see).map(([t, d, m]) => `<li><b>${e(t)}.</b> ${e(d)}${m ? ' ' + e(m) : ''}</li>`).join('')}</ul>
${f && (f.free || f.rows?.length) ? `<h2>${f.rows?.length ? 'Tickets and fares' : 'Entry'}</h2>
${f.free ? '<p>Entry is free.</p>' : ''}${f.rows?.length ? `<div class="wrap"><table><tbody>${f.rows.map(([k, v, u]) => `<tr><th scope="row">${e(k)}</th><td>${inr(v)}${u ? ' ' + e(u) : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}${[f.child && dot(f.child), f.note, f.season, f.closed && (/day/.test(f.closed.split(',')[0]) && !/ is | a /.test(f.closed.split(',')[0]) ? 'Closed: ' : '') + dot(f.closed), f.warn].filter(Boolean).map(t => `<p>${e(t)}</p>`).join('')}
<p class="note">${url(f.url) ? `Source: <a href="${url(f.url)}">${e((f.src || 'source').replace(/\s*\([^)]*$/, ''))}</a>. ` : ''}Collected in December 2026 and not checked at the counter.</p>
` : ''}${R.length ? `<h2>Permits and rules</h2>
<ul>${R.map(r => `<li>${e(r.t)}${r.warn ? ' ' + e(r.warn) : ''}${url(r.url) ? ` <a href="${url(r.url)}">Source</a>` : ''}</li>`).join('')}</ul>
` : ''}${hi ? `<h2>Weather by month</h2>
<div class="wrap"><table><thead><tr><th scope="col">Month</th><th scope="col">Day</th><th scope="col">Night</th><th scope="col">Rain</th></tr></thead><tbody>${MONTH.map((m, i) => `<tr><th scope="row">${m}</th><td>${Math.round(hi[i])}°C</td><td>${Math.round(lo[i])}°C</td><td>${Math.round(rain[i])} mm</td></tr>`).join('')}</tbody></table></div>
<p class="note">Long-run averages, not a forecast.</p>
` : ''}${sights(p)}<h2>Nearby on the map</h2>
<ul>${near.map(([q, d]) => `<li><a href="/places/${q.id}/">${e(q.n)}</a>, ${Math.max(1, Math.round(d))} km in a straight line</li>`).join('')}</ul>`;
  const ld = { '@context': 'https://schema.org', '@type': holy ? 'Place' : 'TouristAttraction', name: p.n, alternateName: p.hi, description: p.d, url: SITE + path, geo: { '@type': 'GeoCoordinates', latitude: p.lat, longitude: p.lon }, address: { '@type': 'PostalAddress', addressRegion: p.st, addressCountry: 'IN' }, ...(ph ? { image: `${SITE}/${ph.f}` } : {}) };
  fs.mkdirSync(root + 'places/' + p.id, { recursive: true }); fs.writeFileSync(root + `places/${p.id}/index.html`, page({ title: `${p.n}: 3D virtual tour, best time and visitor guide`, desc, path, img, ld }, body));
}
const ST = [...new Set(PLACES.map(p => p.st))].sort();
fs.writeFileSync(root + 'places/index.html', page({ title: 'Places in India to walk through in 3D', desc: `Visitor guides and free 3D virtual tours of places across India: forts, temples, beaches, mountains and wildlife parks, listed by state.`, path: '/places/', img: ['site/preview.jpg?v=2', 1200, 630] },
  `<h1>Places in India to walk through in 3D</h1>\n<p class="sub">By state and union territory</p>\n<p><a class="go" href="/">Open the 3D map</a></p>\n` + ST.map(s => `<h2>${e(s)}</h2>\n<ul class="cols">${PLACES.filter(p => p.st === s).map(p => `<li><a href="/places/${p.id}/">${e(p.n)}</a></li>`).join('')}</ul>`).join('\n')));
fs.writeFileSync(root + 'sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/', '/places/', ...PLACES.map(p => `/places/${p.id}/`)].map(u => `<url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(root + 'robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
fs.writeFileSync(root + 'manifest.json', JSON.stringify({ name: 'India 3D travel map', short_name: 'India 3D', description: 'Walk through places across India in 3D and plan a trip.', id: '/', start_url: '/', scope: '/', display: 'standalone', background_color: '#a9cfd3', theme_color: '#c4522c', icons: [['icon-192.png', 192, 'any'], ['icon-512.png', 512, 'any'], ['icon-mask-512.png', 512, 'maskable']].map(([f, s, purpose]) => ({ src: '/site/' + f, sizes: `${s}x${s}`, type: 'image/png', purpose })) }, null, 1) + '\n');
console.log(PLACES.length, 'pages,', PLACES.filter(p => !PHOTOS[p.id]?.pics?.length).length, 'without a photograph');

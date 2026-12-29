// The local-sights layer: thousands of places from Wikivoyage and Wikidata. They are listed near every headline place,
// drawn on the map once you zoom in, found by search and can be added to a trip. They carry facts and links, and
// "Step inside" opens a typical model of that kind of place on the real land around it (js/gen), never a likeness
// of the sight itself. The list itself is js/local.js, loaded after the map is up.
import { $, h, icon, link, put, sec, km, ICON, sheetMode, thumb, nameHit } from './dom.js';
import { askBox } from './ask.js';
// The town a part of the map is named after ("Local sights around Jaipur"): the nearest of the cities the trip planner knows (js/cities.js), or else the nearest headline place.
let CITY = null; import('./cities.js').then(m => { CITY = m.CITY_LIST; }, () => { });
const townNear = (lat, lon, rad) => { let best = rad, name = ''; for (const c of CITY || []) { if (Math.abs(c[2] - lat) > 2 || Math.abs(c[3] - lon) > 2) continue; const d = km({ lat, lon }, { lat: c[2], lon: c[3] }); if (d < best) { best = d; name = c[0]; } } if (!name) for (const p of A?.PLACES || []) { if (Math.abs(p.lat - lat) > 1 || Math.abs(p.lon - lon) > 1) continue; const d = km({ lat, lon }, p); if (d < best) { best = d; name = p.n.replace(/,.*/, ''); } } return name; };
const NAME = 0, LAT = 1, LON = 2, KIND = 3, SCORE = 4, DESC = 5, WV = 6, QID = 7, WP = 8, HOURS = 9, PRICE = 10, IMG = 11, UN = 12, AT = 13;   // AT: the town a row is shown at when its own spot is not recorded (empty in most rows)
const WORSHIP = 'M3 20h18M5 20v-9M19 20v-9M4 11l8-6 8 6M10 20v-4a2 2 0 014 0v4M9 13.5h.01M15 13.5h.01';   /* a plain hall with a gable and an arched door: places of worship of every faith share this sign */
export const KINDS = { monument: ['Monument or fort', ICON.monument, 'monument', 2], worship: ['Place of worship', WORSHIP, 'temple', 1], museum: ['Museum', ICON.museum, 'city', 1.5], nature: ['Nature', ICON.leaf, 'mountain', 2], view: ['Viewpoint', ICON.eye, 'mountain', 1], water: ['Lake, river or falls', ICON.water, 'water', 1.5], beach: ['Beach', ICON.beach, 'beach', 2], wild: ['Wildlife', ICON.wild, 'wild', 3], fun: ['Things to do', ICON.star, 'city', 2], other: ['Sight', ICON.pin, 'city', 1] };
let L = null, META = null, A = null, layer = null, marks = [], view = [], key = '', areaBtn = null, lastT = 0, gkey = '', Gc = [], sig = '';
const GRID = new Map(), cellOf = (a, b) => (a + 400) * 2000 + b + 800, norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
export const ready = () => !!L, meta = () => META, count = () => L ? L.length : 0;
const kindOf = r => KINDS[r[KIND]] || KINDS.other, ll = r => ({ lat: r[LAT], lon: r[LON] });
let RK = [], IDS = [], APX = new Set();   // RK: order used in lists; IDS: one id per row; APX: rows whose map position is shared with another row
export const idOf = i => IDS[i];
// Places that belong to one visit: [sight, why]. The customs are told as customs (sources: the Wikipedia articles on these temples, and the tourism and temple pages that repeat them).
const WITH = {
  vaishno: [['L33.0308,74.9490', 'By tradition the pilgrimage to Vaishno Devi is complete only after a visit to Bhairavnath Temple. Visit it on the way back from the shrine, on foot or by cable car.'], ['L139499839', 'This cave shrine is on the walk from Katra, about halfway up.']],
  varanasi: [['L25.3108,83.0106', 'By tradition a visit to Kashi is complete only with the blessing of Kaal Bhairav, the guardian of the city.']],
  ayodhya: [['L5651372', 'By custom many pilgrims visit Hanuman Garhi first, and then Ram Mandir.']],
  tirupati: [['L48731552', 'By tradition Varahaswamy is visited first, before Lord Venkateswara.'], ['L13.6096,79.4498', 'The temple of the goddess Padmavathi is below the hills, at Tiruchanur.']],
  puri: [['L5451747', 'By local tradition the pilgrimage to Puri is complete only after a visit to Sakhigopal Temple.']],
  dwarka: [['L24931006', 'By local tradition the pilgrimage to Dwarka is complete only after prayers at the temple of Rukmini Devi.']],
  badrinath: [['L30.7424,79.4960~5', 'Many pilgrims bathe in these hot springs before they enter the temple.']],
  kedarnath: [['L30.7352,79.0669', 'Bhairavnath is held to be the guardian of Kedarnath, and his temple is close by.']],
  ujjain: [['L15646113', 'Kal Bhairav is held to be the guardian of Ujjain.']],
  haridwar: [['L6751543', 'Pilgrims often visit Mansa Devi and Chandi Devi on the same trip. Both have a ropeway.'], ['L5071047', '']],
  sabarimala: [['L9.4375,77.0805', 'This shrine stands beside the main temple and is part of the visit.'], ['L9.4711,76.7650', 'Many pilgrims also visit this mosque in Erumely, which is dedicated to Vavar.']]
}; WITH.kashi = WITH.varanasi;
let PICKS = {};
// ---- loading and lookups ----
export async function load(app) {
  A = app; const m = await import('./local.js'); META = m.LOCAL_META || {};
  // js/local_more.js: well-known sights that the open data left out, and better scores, names and kinds for some that it holds. The added rows come last, so the land files stay matched to the others by row number.
  const x = await import('./local_more.js').catch(() => null), hide = new Set(x?.HIDE || []); L = x ? m.LOCAL.concat(x.ADD) : m.LOCAL; PICKS = x?.PICKS || {};
  L.forEach((r, i) => { const k = cellOf(Math.floor(r[LAT] * 4), Math.floor(r[LON] * 4)); let g = GRID.get(k); if (!g) GRID.set(k, g = []); g.push(i); });
  // The score in the data follows how famous the linked Wikidata item is, which pushes courts, universities and company sites to the top:
  // rows of kind 'other' are moved down the lists, and so are rows without a description.
  const seen = new Map(), co = new Map(); for (const r of L) { const k = r[LAT] + ',' + r[LON]; co.set(k, (co.get(k) || 0) + 1); }
  IDS = L.map(r => { if (r[QID]) return 'L' + r[QID]; const k = `${r[LAT].toFixed(4)},${r[LON].toFixed(4)}`, n = (seen.get(k) || 0) + 1; seen.set(k, n); return 'L' + k + (n > 1 ? '~' + n : ''); });
  if (x) IDS.forEach((id, i) => { const c = x.CHANGE[id], r = L[i]; if (c) { r[SCORE] = c.s; if (c.n) r[NAME] = c.n; if (c.d) r[DESC] = c.d; if (c.k) r[KIND] = c.k; } });
  RK = L.map(r => r[SCORE] - (r[KIND] === 'other' ? 22 : 0) - (r[DESC] ? 0 : 6));
  APX = new Set(); L.forEach((r, i) => { if (co.get(r[LAT] + ',' + r[LON]) > 1) APX.add(i); });
  // rows that are really one of the headline places are dropped from every list, so nothing is shown twice: the same Wikidata item, or the same
  // full name within 2.5 km. The names are compared whole: "Mysore Zoo" is not Mysore Palace, and "Ooty Lake" is not Ooty.
  const Q = new Map(Object.entries(app.qids || {}).map(([id, q]) => [+String(q).replace(/^Q/i, ''), id])), P = app.PLACES.map(p => [p, norm(p.n.replace(/,.*/, ''))]); twin = new Map();
  IDS.forEach((id, i) => { if (hide.has(id)) twin.set(i, ''); });   // a sight whose position in the source is wrong
  L.forEach((r, i) => { if (twin.has(i)) return; if (r[QID] && Q.has(+r[QID])) { twin.set(i, Q.get(+r[QID])); return; } const n = norm(r[NAME]); if (!n) return; for (const [p, pn] of P) if (Math.abs(p.lat - r[LAT]) < .03 && Math.abs(p.lon - r[LON]) < .03 && pn && n === pn && km(p, ll(r)) < 2.5) { twin.set(i, p.id); break; } });
  return L.length;
}
let twin = new Map();
export function around(lat, lon, rad, keep = i => !twin.has(i)) {
  const out = [], dLat = rad / 111, dLon = rad / (111 * Math.max(.2, Math.cos(lat * Math.PI / 180)));
  for (let a = Math.floor((lat - dLat) * 4); a <= Math.floor((lat + dLat) * 4); a++) for (let b = Math.floor((lon - dLon) * 4); b <= Math.floor((lon + dLon) * 4); b++) for (const i of GRID.get(cellOf(a, b)) || []) { if (!keep(i)) continue; const d = km({ lat, lon }, ll(L[i])); if (d <= rad) out.push([i, d]); }
  return out;
}
const best = (lat, lon, rad) => around(lat, lon, rad).sort((x, y) => RK[y[0]] * (1 - .45 * y[1] / rad) - RK[x[0]] * (1 - .45 * x[1] / rad));
export const bestNear = (lat, lon, rad, skip) => L ? best(lat, lon, rad).find(([i]) => !skip?.(i)) : undefined;   // [row, km] of the best-known sight within rad km that skip() does not rule out
// The names that hold what was typed, then those that hold all its words in any order, then the sights whose town or text names it. Only when there is none of these (and `strict` is off: no main place carries the word either) come the names that sound like it, and at last those with a letter or two wrong. search.close: the result is one of the first kinds.
let heard = ['', []], city = null;
// What was typed may name a sight and its city ("siddhivinayak mumbai"): { rest, at: [towns] } from the page, which knows the cities.
export function inTown(c) { city = c; }
export function search(q, max = 24, strict = false) { q = q.trim().toLowerCase(); if (!L || q.length < 3) { search.close = false; return []; } const hk = q + strict + !!city; if (heard[0] === hk) { search.close = heard[2]; return heard[1].slice(0, max); } let out = [];
  for (let i = 0; i < L.length; i++) { if (twin.has(i)) continue; const n = L[i][NAME].toLowerCase(), at = n.indexOf(q); if (at >= 0) out.push([i, (at === 0 ? 4 : n[at - 1] === ' ' ? 3 : 2) * 1e6 + RK[i]]); else if (nameHit(n, q) || city && nameHit(n, city.rest) && city.at.some(c => Math.hypot(c.lat - L[i][LAT], (c.lon - L[i][LON]) * .92) < .4)) out.push([i, 1e6 + RK[i]]); else if (q.length > 3 && ` ${L[i][DESC]} ${L[i][AT]}`.toLowerCase().includes(' ' + q)) out.push([i, RK[i]]); }
  const close = out.length > 0; for (const lv of strict || q.length < 4 ? [] : [1, 2]) if (!out.length) for (let i = 0; i < L.length; i++) if (!twin.has(i) && nameHit(L[i][NAME], q, lv)) out.push([i, RK[i]]);
  search.close = close; heard = [hk, out.sort((a, b) => b[1] - a[1]).map(x => x[0]), close]; return heard[1].slice(0, max); }
// The sights a search has found are always marked on the map, however many better known ones stand around them.
let found = []; export function mark(I = []) { if (I.join() === found.join()) return; found = I.slice(0, 8); key = gkey = ''; }
// Four small territories that the outlines in assets/india.json miss: Diu has no ring of its own, the Lakshadweep islands have one (at Minicoy), and the
// rings of Mahe and Yanam do not hold their towns. Two more boxes stand for the village of Dadra, which has no ring, and for the north of Daman, which its
// seven-point ring cuts off. Tested before the outlines, and the rings of the small territories before those of the states around them; the same rule as
// territory() and enclavesFirst() in js/gen/index.js.
const ENCLAVE = /^(Puducherry|Dadra and Nagar Haveli and Daman and Diu|Chandigarh|Delhi)$/, ORDER = new WeakMap(), enclavesFirst = S => ORDER.get(S) || (ORDER.set(S, [...S.filter(s => ENCLAVE.test(s.n)), ...S.filter(s => !ENCLAVE.test(s.n))]), ORDER.get(S));
const territory = (lat, lon) => (lat > 20.69 && lat < 20.745 && lon > 70.86 && lon < 71.02) || (lat > 20.305 && lat < 20.335 && lon > 72.955 && lon < 72.985) || (lat > 20.44 && lat < 20.468 && lon > 72.825 && lon < 72.87) ? 'Dadra and Nagar Haveli and Daman and Diu' : lon < 74.2 && lat > 8 && lat < 12.6 ? 'Lakshadweep' : (lat > 11.6935 && lat < 11.708 && lon > 75.526 && lon < 75.546) || (lat > 16.685 && lat < 16.75 && lon > 82.2 && lon < 82.24) ? 'Puducherry' : '';
function stateOf(r) { const small = territory(r[LAT], r[LON]); if (small) return small; const S = A.map?.geo?.states; if (!S) return ''; const x = r[LON], y = r[LAT]; for (const s of enclavesFirst(S)) for (const ring of s.p) { let inside = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; } if (inside) return s.n; }
  // a few hundred sights on beaches, jetties and islets lie just outside every outline: they belong to the state whose boundary is nearest
  let best = 1e9, name = ''; const c = Math.cos(y * Math.PI / 180), E = {};
  for (const s of S) for (const ring of s.p) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ax = (ring[j][0] - x) * c, ay = ring[j][1] - y, bx = (ring[i][0] - x) * c, by = ring[i][1] - y, ex = bx - ax, ey = by - ay, q = ex * ex + ey * ey, t = q ? Math.max(0, Math.min(1, -(ax * ex + ay * ey) / q)) : 0, d = Math.hypot(ax + t * ex, ay + t * ey);
    if (bx * bx + by * by < best) { best = bx * bx + by * by; name = s.n; } if (!(d >= E[s.n])) E[s.n] = d;
  }
  let near = name; for (const n in E) if (E[n] < E[near]) near = n; return E[name] - E[near] > .009 ? near : name; }   /* the nearest corner's state, unless another state's boundary is more than about 1 km nearer: the same rule as stateAt in js/gen/index.js */
export const rowOf = i => L[i], stateAt = i => stateOf(L[i]);
// a local sight as a trip stop: enough of a place for the planner, flagged local so nothing pretends to know its hours or crowds
export function asPlace(i) { const r = L[i], k = kindOf(r); return { id: idOf(i), n: r[NAME], st: stateOf(r), lat: r[LAT], lon: r[LON], cat: k[2], stay: k[3], d: r[DESC] || '', kind: r[KIND], at: r[AT] || '' /* the town it is shown at when its own spot is not recorded */, hill: A.PLACES.some(p => p.cat === 'mountain' && Math.abs(p.lat - r[LAT]) < .3 && km(p, ll(r)) < 25) /* hill roads: a headline hill place is close by */ }; }
export const find = id => L ? IDS.indexOf(id) : -1;
// ---- lists ----
const dist = d => d < 1 ? `${Math.round(d * 10) * 100 || 100} m` : d < 10 ? `${d.toFixed(1)} km` : `${Math.round(d)} km`;
const where = r => { let s = ''; try { s = stateOf(r); } catch { } return s ? ` · ${s}` : ''; };   /* a search covers all of India: its rows say which state a sight is in */
const lk = (i, k) => { const e = h('i', { class: 'lk', 'data-i': i }, icon(k[1])); if (seen && A.pictureOf) seen.observe(e); return e; };
const row = (i, d, from) => { const r = L[i], k = kindOf(r), li = h('li', null, h('button', { type: 'button', on: { click: () => show(i, from) } }, lk(i, k), h('b', { 'data-notr': true }, r[NAME]), h('small', null, `${k[0]}${r[AT] ? `, in or around ${r[AT]}` : d != null ? `, in a straight line ${dist(d)} away` : ''}${d == null && !from?.area && !from?.stack ? where(r) : ''}`), r[DESC] ? h('span', { 'data-notr': true }, r[DESC]) : null),
  h('button', { type: 'button', class: 'rin', 'aria-label': `Walk in 3D through a typical model for ${r[NAME]}`, on: { click: () => A.stepLocal(i, from) } }, icon(ICON.walk), h('span', null, 'Walk in 3D'))); li.append(A.tripCtl(idOf(i), li.querySelector('b'), () => A.toggleLocal(asPlace(i)))); return li; };   // Step inside and Add to trip straight from the row: controls of their own, so the row still opens the card
export const picNote = () => h('p', { class: 'note' }, 'The pictures show typical models of each kind of place, not the places themselves.');
const credit = () => h('p', { class: 'note' }, 'Local sights come from ', link('https://en.wikivoyage.org/wiki/India', 'Wikivoyage'), ' (CC BY-SA) and ', link('https://www.wikidata.org/', 'Wikidata'), ' (CC0), written by volunteers. Opening times, access and permits have not been checked, and some may have closed or moved.');
export const rows = (I, from = {}) => h('ul', { class: 'near local' }, I.map(i => row(i, null, from)));
// the "worth visiting nearby" section of a headline place card
// It opens with the sights people know: those of PICKS close by, the best known of the other rows, the PICKS further off, and then the rest. The other order is plain distance, with the
// nameless passes, tanks and hills of the open data after everything else.
export function nearBox(p) {
  if (!L) return null; const minor = i => RK[i] < 12, plain = i => norm(L[i][NAME].replace(/,.*|\(.*/g, '').replace(/\b(temple|mandir|fort|lake|beach)\b/gi, '')), pick = (PICKS[p.id] || []).map(find).filter(i => i >= 0 && !twin.has(i)).map(i => [i, km(p, ll(L[i]))]), has = new Set(pick.map(x => x[0]));
  let rad = 25, R = best(p.lat, p.lon, rad); if (R.filter(([i]) => !minor(i)).length < 6) { rad = 60; R = best(p.lat, p.lon, rad); }
  const from = { place: p.id }, rest = R.filter(([i]) => !has.has(i)), top = rest.filter(([i]) => RK[i] >= 55).slice(0, 6), far = pick.filter(x => x[1] > 15),
    // one place that the open data lists twice is shown once
    B = [...pick.filter(x => x[1] <= 15), ...top, ...far, ...rest.filter(x => !top.includes(x))].filter(([i], j, A) => { const n = plain(i); return !A.slice(0, j).some(([o]) => plain(o) === n && km(ll(L[o]), ll(L[i])) < 4); }), n = B.length, first = Math.max(8, Math.min(12, pick.length + top.length)), N = [...B].sort((a, b) => minor(a[0]) - minor(b[0]) || a[1] - b[1]), list = h('ul', { class: 'near local' }); let byNear = false, shown = first;   /* two orders of one list */
  const fill = () => put(list, (byNear ? N : B).slice(0, shown).map(([i, d]) => row(i, d, from))), sw = h('div', { class: 'seg2', role: 'group', 'aria-label': 'Order of the list' }, ['Best known', 'Nearest'].map((t, j) => h('button', { type: 'button', 'aria-pressed': String(!j), on: { click: () => { byNear = !!j; [...sw.children].forEach((b, q) => b.setAttribute('aria-pressed', String(q === j))); fill(); } } }, t)));
  // The other headline places close by come first: they are no longer in the list of local sights, so a visitor to Vaishno Devi would not see Patnitop.
  const main = A.PLACES.filter(q => q !== p).map(q => [q, km(p, q)]).filter(x => x[1] <= 60).sort((a, b) => a[1] - b[1]).slice(0, 6), M = main.length ? [h('h4', { class: 'nearh' }, 'Famous places nearby'), h('ul', { class: 'near local', id: 'nearmain' }, main.map(([q, d]) => { const pic = thumb(h('img', { class: 'lk pic', alt: '', width: 56, height: 42 }), q.id), li = h('li', null, h('button', { type: 'button', on: { click: () => A.open(q.id) } }, pic, h('b', null, q.n), h('small', null, `${q.st}, ${d < 1.5 ? 'next door' : Math.round(d) + ' km in a straight line'}`), h('span', null, q.d)), h('button', { type: 'button', class: 'rin', 'aria-label': `Walk in 3D: ${q.n}`, on: { click: () => A.enter(q.id) } }, icon(ICON.walk), h('span', null, 'Walk in 3D'))); li.append(A.tripCtl(q.id, li.querySelector('b'), () => A.toggle(q.id))); return li; })), n ? h('h4', { class: 'nearh' }, 'Local sights nearby') : null] : [];
  const more = n > first ? h('button', { type: 'button', class: 'btn w', id: 'nearmore', on: { click: e => { shown = 60; fill(); e.currentTarget.remove(); } } }, `Show ${Math.min(n, 60) - first} more`) : null; fill();
  return sec('nearbox', 'Nearby places', pick.length > 1 || main.length ? [...main.map(([q]) => q.n.replace(/,.*/, '')).slice(0, 1), ...B.map(([i]) => L[i][NAME])].slice(0, 2).join(', ') + ' and more' : n ? `${n} within ${rad} km in a straight line` : `Nothing listed within ${rad} km`, n ? [...M, h('p', { class: 'note' }, `Distances are straight lines from ${p.n.replace(/,.*/, '')}. By road it can be much further.`), picNote(), n > 2 ? sw : null, list, more, credit()] : [...M, h('p', { class: 'note' }, 'No local sights are listed near here in the open data this map uses.')]);
}
// Near the top of the card of a place of pilgrimage: the shrines that belong to the same visit, and why.
export function withBox(p) {
  const W = L && (WITH[p.id] || []).map(([id, why]) => [find(id), why]).filter(([i]) => i >= 0); if (!W?.length) return null;
  return h('section', { class: 'withbox', id: 'withbox', 'aria-labelledby': 'withname' }, h('h3', { id: 'withname' }, 'Visit together'), W.map(([i, why]) => [why ? h('p', null, why) : null, h('ul', { class: 'near local' }, row(i, km(p, ll(L[i])), { place: p.id }))]).flat());
}
// ---- the picture of a sight: the tile, in one sheet of pictures (js/local_thumbs.js), of the typical model that "Step inside" builds for it. Never a picture of the sight itself. ----
let TH = null; const sheet = () => TH ||= import('./local_thumbs.js').then(m => m.LOCAL_THUMBS, () => null);
export const picOf = i => Promise.all([A.prepare(i), sheet()]).then(([p, T]) => { const k = T ? T.keys.indexOf(p.gen.key) : -1; return { label: p.gen.label, tile: k < 0 ? null : { url: T.url, cols: T.cols, rows: T.rows, c: k % T.cols, r: Math.floor(k / T.cols) } }; });
export const paint = (el, t) => { const s = el.style; s.backgroundImage = `url(${t.url})`; s.backgroundSize = `${t.cols * 100}% ${t.rows * 100}%`; s.backgroundPosition = `${t.c / (t.cols - 1) * 100}% ${t.r / (t.rows - 1) * 100}%`; };
// The same picture in the rows of a list, painted when the row comes into view: the sign of the kind of sight gives way to it.
const rowPic = el => { const i = +el.dataset.i; Promise.all([A.pictureOf(L[i], stateOf(L[i])), sheet()]).then(([q, T]) => { const k = T ? T.keys.indexOf(q.key) : -1; if (k >= 0 && el.isConnected) { el.replaceChildren(); el.classList.add('pic'); paint(el, { url: T.url, cols: T.cols, rows: T.rows, c: k % T.cols, r: Math.floor(k / T.cols) }); } }, () => { }); };
const seen = typeof IntersectionObserver === 'function' ? new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { seen.unobserve(e.target); rowPic(e.target); } }, { rootMargin: '200px' }) : null;
// ---- one local sight ----
export function show(i, from = {}) {
  const r = L[i], k = kindOf(r), id = idOf(i), g = `${r[LAT]},${r[LON]}`, back = from.place ? () => A.open(from.place, { still: true, quiet: true }) : from.stack ? () => stack(from.stack) : from.area ? () => area() : () => A.close(), inTrip = () => A.hasStop(id);
  const add = h('button', { type: 'button', class: 'btn w', id: 'ladd', 'aria-pressed': String(inTrip()), on: { click: () => { A.toggleLocal(asPlace(i)); put(add, icon(inTrip() ? ICON.check : ICON.plus), h('span', null, inTrip() ? 'In your trip' : 'Add to trip')); add.setAttribute('aria-pressed', inTrip()); } } }, icon(inTrip() ? ICON.check : ICON.plus), h('span', null, inTrip() ? 'In your trip' : 'Add to trip'));   /* the words are in a span: on a narrow card the button shows its sign only (css/app.css) and keeps the words as its name */
  const out = (u, t, where = '') => h('a', { href: u, target: '_blank', rel: 'noopener', 'aria-label': `${t}${where && ' ' + where}, opens in a new tab` }, t, icon(ICON.ext)), cut = /(…|\.\.\.)$/.test((r[DESC] || '').trim()), wiki = t => encodeURIComponent(t.replace(/ /g, '_'));
  // Step inside: a typical model of this kind of place, generated on the real land here (js/gen). The note names the model once it is known.
  const step = h('button', { type: 'button', class: 'btn pri w', id: 'lstep', on: { click: () => A.stepLocal(i, from) } }, icon(ICON.walk), 'Walk in 3D'), stepNote = (t, flat) => `Walk in 3D shows a typical ${t}${flat ? '' : ' on the real lie of the land here'}, not a likeness of this place. Whether it is open to visitors, or needs a ticket or a permit, has not been checked: confirm before you go.`, note = h('p', { class: 'note', id: 'lnote' }, stepNote('model of this kind of place'));
  A.prepare?.(i).then(p => { if (p?.gen?.label && note.isConnected) note.textContent = stepNote(p.gen.label, p.gen.terrain === false); }, () => { });
  // the picture of that model beside the note; it steps inside too
  const pic = h('button', { type: 'button', class: 'lpic', hidden: true, 'aria-label': `Walk in 3D through a typical model for ${r[NAME]}`, on: { click: () => A.stepLocal(i, from) } }, h('i', { class: 'tile' }), h('span', null, 'Typical model'));
  if (A.prepare) picOf(i).then(q => { if (q.tile && pic.isConnected) { paint(pic.firstChild, q.tile); pic.hidden = false; } }, () => { });
  const near = from.place ? A.BY[from.place] : null, facts = [r[HOURS] && ['Hours', r[HOURS]], r[PRICE] && ['Price', r[PRICE]]].filter(Boolean);
  A.card([h('div', { class: 'ctop flat' }, h('button', { type: 'button', class: 'back', id: 'cardback', on: { click: back } }, icon(ICON.left), h('span', null, near ? near.n.replace(/,.*/, '') : from.stack ? 'Sights at this point' : from.area ? 'Sights in this area' : 'All places')), h('b', { class: 'cbn', 'aria-hidden': 'true', 'data-notr': true }, r[NAME])),
    h('p', { class: 'kindline' }, h('i', { class: 'lk' }, icon(k[1])), k[0], r[UN] ? h('span', { class: 'tag' }, 'World Heritage') : null),
    h('h2', { id: 'cardname', tabindex: -1, class: r[NAME].length > 60 && 'long', 'data-notr': true }, r[NAME]), h('p', { class: 'hi' }, [stateOf(r), r[AT] ? `In or around ${r[AT]}` : near && `${dist(km(near, ll(r)))} from ${near.n.replace(/,.*/, '')} in a straight line`].filter(Boolean).join('. ')),
    r[DESC] ? h('p', { class: 'desc' }, h('span', { 'data-notr': true }, r[DESC]), cut && (r[WV] || r[WP]) ? [' ', r[WV] ? link(`https://en.wikivoyage.org/wiki/${wiki(r[WV])}`, 'Read on at Wikivoyage') : link(`https://en.wikipedia.org/wiki/${wiki(r[WP])}`, 'Read on at Wikipedia')] : null) : h('p', { class: 'note' }, 'No description is available for this sight.'),
    h('div', { class: 'lmodel' }, pic, note),
    h('p', { class: 'note' }, 'From Wikivoyage and Wikidata, not checked: confirm hours and access before you go.'),
    facts.length ? h('dl', { class: 'facts' }, facts.flatMap(([a, b]) => [h('dt', null, a), h('dd', null, b)])) : null, r[AT] ? h('p', { class: 'note', id: 'lat' }, `Exact spot not recorded: shown at ${r[AT]}.`) : APX.has(i) ? h('p', { class: 'note' }, 'Other sights share this exact map position in the source data, so the pin may mark only the town or neighbourhood. Check the map link before you set out.') : null,
    h('div', { class: 'links' }, out(`https://www.google.com/maps/search/?api=1&query=${r[AT] ? encodeURIComponent(`${r[NAME]}, ${r[AT]}, ${stateOf(r)}`) : encodeURIComponent(r[NAME]) + '%20' + g}`, 'Google Maps'), r[AT] ? null : out(`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${g}`, 'Street View', 'on Google Maps'), r[WP] ? out(`https://en.wikipedia.org/wiki/${wiki(r[WP])}`, 'Wikipedia') : null, r[WV] ? out(`https://en.wikivoyage.org/wiki/${wiki(r[WV])}`, `Wikivoyage: ${r[WV]}`) : null, r[IMG] ? out(`https://commons.wikimedia.org/wiki/File:${wiki(r[IMG])}`, 'Photo on Wikimedia Commons') : null),
    askBox({ n: r[NAME], st: stateOf(r), lat: r[LAT], lon: r[LON], at: r[AT] || '', kind: k[0], d: r[DESC], hours: r[HOURS], fee: r[PRICE] }),
    sec('linfo', 'About this information', 'Where it comes from and what was not checked', facts.length ? h('p', { class: 'note' }, 'Hours and prices are as written on Wikivoyage and may be out of date.') : null, credit(), h('p', { class: 'note' }, 'The model you step into is typical of this kind of place in this region. No 3D survey of the sight itself exists.')),
    h('div', { class: 'cta lcta' }, step, h('button', { type: 'button', class: 'btn w', id: 'lshow', 'aria-label': 'Show on map', title: 'Show on map', on: { click: () => { A.sheet?.(false); A.map?.go(A.map.view(A.map.X(r[LON]), A.map.Z(r[LAT]), 3.8, .86), 1.1); A.toast?.(`${r[NAME]} is marked on the map`); } } }, icon(ICON.pin)), add)]);
  cur = i; key = ''; try { history.replaceState(history.state, '', '#local=' + encodeURIComponent(id)); } catch { }   /* history.state is kept: the Back button counts the open card by it (js/app.js) */
  if (from.area && A.map && sheetMode()) { const m = A.map, t = m.ctl.target, d = new A.T.Vector3(m.X(r[LON]) - t.x, 0, m.Z(r[LAT]) - t.z); if (d.lengthSq() > 1e-4) m.go({ t: t.clone().add(d), p: m.cam.position.clone().add(d) }, .6); }   /* on a phone the sheet now covers the lower half of the map: bring the sight into the part that is still free */   // a link to this card: read again in app.js once the layer has loaded
}
let cur = -1;
export const current = () => cur;
export const clear = () => { cur = -1; key = ''; };
// Sights that the source data puts on one exact point (most often the point of their town) share one dot on the map, and open as a list.
function stack(g, clu) { const r = L[g[0]], at = g.every(i => L[i][AT] === r[AT]) && r[AT];
  // clu: not one point, but dots that stand too close together on the screen to be told apart, at the closest zoom
  if (clu && new Set(g.map(i => L[i][LAT] + ',' + L[i][LON])).size > 1) { A.card([h('div', { class: 'ctop flat' }, h('button', { type: 'button', class: 'back', id: 'cardback', on: { click: () => area() } }, icon(ICON.left), 'Sights in this area')), h('h2', { id: 'cardname', tabindex: -1 }, `${g.length} sights close together`), h('p', { class: 'note', id: 'stacknote' }, 'These sights stand so close together that the map shows them as one dot.'), picNote(), rows(g, { area: 1, stack: g }), credit()]); cur = -1; key = ''; return; }
  A.card([h('div', { class: 'ctop flat' }, h('button', { type: 'button', class: 'back', id: 'cardback', on: { click: () => area() } }, icon(ICON.left), 'Sights in this area')), h('h2', { id: 'cardname', tabindex: -1 }, `${g.length} sights ${at ? `in or around ${at}` : 'at one point on the map'}`),
    h('p', { class: 'note', id: 'stacknote' }, at ? `The source data does not record where in or around ${at} these stand, so the map shows them together at the town's point.` : 'The source data gives these sights the same map position, so the dot may mark only their town or neighbourhood.'), picNote(), rows(g, { area: 1, stack: g }), credit()]);
  cur = -1; key = ''; }
const pick = g => g.length > 1 ? stack(g) : show(g[0], { area: 1 });
// ---- everything in the part of the map on screen ----
export function area() {
  if (!L || !A.map) return; AR = { h: h('h2', { id: 'cardname', tabindex: -1 }), n: h('p', { class: 'note' }), p0: picNote(), u: h('ul', { class: 'near local' }), k: '', p: '', t: 0 };
  A.card([h('div', { class: 'ctop flat' }, h('button', { type: 'button', class: 'back', id: 'cardback', on: { click: () => A.close() } }, icon(ICON.left), 'All places')), AR.h, AR.n, AR.p0, AR.u, credit()]); areaFill();
}
// The open list of the area on screen: its heading, its note and its rows. It is filled again when the map has come to rest somewhere else (frame), so nobody has to open it twice.
let AR = null; let from = null; /* a satellite or street layer that is open tells where it looks (js/tiles.js) */ export const watch = f => { from = f; }; const areaKey = () => { const v = from?.(); if (v) return `${v.lat.toFixed(2)},${v.lon.toFixed(2)},${v.D.toFixed(0)}`; const m = A.map, t = m.ctl.target; return `${t.x.toFixed(1)},${t.z.toFixed(1)},${m.D.toFixed(0)}`; };
function areaFill() { const c = centre(), rad = radius(), R = best(c.lat, c.lon, rad).slice(0, 80), t = townNear(c.lat, c.lon, Math.max(45, rad)), n = R.length;
  AR.h.textContent = n ? `${n} local sight${n > 1 ? 's' : ''} ${t ? `around ${t}` : 'in this part of the map'}` : `No local sights ${t ? `around ${t}` : 'in this part of the map'}`;
  AR.n.textContent = n ? `The best-known within about ${Math.round(rad)} km of the middle of the map. The list follows the map as you move or zoom it.` : 'Nothing is listed here. Try zooming out a little.';
  AR.p0.hidden = !n; AR.u.replaceChildren(...R.map(([i]) => row(i, null, { area: 1 }))); AR.k = AR.p = areaKey(); }
const centre = () => { const v = from?.(); if (v) return v; const m = A.map, t = m.ctl.target, lon = m.b ? m.b[0] + (t.x / 100 + .5) * (m.b[2] - m.b[0]) : 0; let lo = 5, hi = 38; for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (m.Z(mid) > t.z) lo = mid; else hi = mid; } return { lat: (lo + hi) / 2, lon }; };
const radius = () => Math.max(8, Math.min(220, (from?.()?.D ?? A.map.D) * 14));
export function follow(now) { if (AR) { const ak = areaKey(); if (ak !== AR.p) { AR.p = ak; AR.t = now; } else if (ak !== AR.k && now - AR.t > 400) areaFill(); } }
// ---- markers on the map, once it is zoomed in ----
export function frame(now) {
  if (!L || !A.map || !layer) return; const m = A.map, vis = A.mapOn() && m.D < 17;   // not "show": that is the function that opens a sight's card, and every dot calls it
  if (!m.fx.local) m.fx.local = hit;
  if (AR && !AR.h.isConnected) AR = null;
  if (areaBtn) areaBtn.hidden = !vis || !!AR;   /* the list of this area is open already */
  { const mu = vis && cur >= 0; if (!!m.mute !== mu) { m.mute = mu; m.dirty = true; } if (!mu && m.keepL) { m.keepL = null; m.dirty = true; } }   /* while the card of a local sight is open, its own dot carries the mark of the selection, not the landmark near it */
  if (!vis) { if (marks.length) { heat(-1); marks.forEach(e => e.remove()); marks = []; view = []; key = ''; } return; }
  follow(now);
  const LB = (m.P || []).filter(o => o.show);   /* the names of the landmarks that show now: where they stand decides which dots are gathered under them (below), so it is part of the key */
  const t = m.ctl.target, cp = m.cam.position, k = `${t.x.toFixed(2)},${t.z.toFixed(2)},${m.D.toFixed(1)},${cp.x.toFixed(1)},${cp.y.toFixed(1)},${layer.clientWidth},${cur},${LB.map(o => `${o.p.id}${Math.round(o.lx / 6)}.${Math.round(o.ly / 6)}.${Math.round(o.w / 6)}`).join()}`;
  if (k !== key && now - lastT > 220) { const force = !key, gk = `${t.x.toFixed(2)},${t.z.toFixed(2)},${m.D.toFixed(1)},${cur}`; key = k; lastT = now;
    /* The sights are looked up again only when the map has moved or zoomed. A camera that merely turns sorts the same sights into dots again, and the dots are built anew only when that sorting comes out differently. */
    if (force || gk !== gkey) { gkey = gk; const c = centre(), R = best(c.lat, c.lon, radius()), spot = new Map(), G = Gc = [];
    for (const [i] of R) { const q = L[i][LAT] + ',' + L[i][LON]; let g = spot.get(q); if (!g) { if (G.length >= 34) continue; spot.set(q, g = []); G.push(g); } g.push(i); }   // the 34 best-known positions; every sight on one of them is counted
    for (const i of [...found].reverse()) { const at = G.findIndex(g => g.includes(i)), g = at < 0 ? [i] : G.splice(at, 1)[0]; G.unshift([i, ...g.filter(j => j !== i)]); }
    if (cur >= 0 && !G.some(g => g.includes(cur))) G.push([cur]);
    if (areaBtn) { const tn = R.length ? townNear(c.lat, c.lon, Math.max(45, radius())) : ''; areaBtn.lastChild.textContent = R.length ? (tn ? `Local sights around ${tn}` : 'Local sights here') : 'No local sights here'; } }
    const G = Gc;
    // Dots that would stand on one another on the screen are drawn as one dot with their number. A press on it brings the map closer, and where the map can go no closer it opens the list of those sights.
    const v0 = frame.v ||= new A.T.Vector3(), W0 = layer.clientWidth, H0 = layer.clientHeight, thr = thru ? 42 : 28, CL = [];
    /* Two or more dots that would stand on the name of a landmark are gathered into one numbered dot just under that name, so a town's sights do not vanish behind it; a single one waits for a closer view, as before. */
    const Q = G.map(g => { const r = L[g[0]], x = m.X(r[LON]), z = m.Z(r[LAT]); v0.set(x, m.h(x, z) + .02, z).project(m.cam); const sx = (v0.x + 1) / 2 * W0, sy = (1 - v0.y) / 2 * H0, on = g.includes(cur); return { g, sx, sy, on, lo: on ? null : LB.find(o => Math.abs(sx - o.lx) < o.w / 2 + 7 && Math.abs(sy - o.ly) < o.lh / 2 + 7 || o.vis && !o.clash && Math.abs(sx - o.sx) < o.r && sy > o.sy - o.r && sy < o.gy + 3) || null }; });   /* on the name, or on the model itself */
    for (const o of LB) if (Q.filter(q => q.lo === o).length < 2) for (const q of Q) if (q.lo === o) q.lo = null;
    for (const q of Q) if (q.lo) { const c = CL.find(c => c.lab === q.lo); if (c) { c.g.push(...q.g); c.n++; } else CL.push({ x: q.lo.lx, y: q.lo.ly + q.lo.lh / 2 + 23, g: [...q.g], n: 1, on: false, lab: q.lo }); }
    for (const q of Q) if (!q.lo) { const c = q.on ? null : CL.find(c => !c.on && Math.hypot(c.x - q.sx, c.y - q.sy) < (c.lab ? thr + 10 : thr)); if (c) { c.g.push(...q.g); c.n++; } else CL.push({ x: q.sx, y: q.sy, g: [...q.g], n: 1, on: q.on }); }
    const sg = CL.map(c => (c.on ? '*' : '') + (c.lab ? '^' + c.lab.p.id : '') + c.g.join('.')).join('|'); if (force || sg !== sig) { sig = sg; view = CL.map(c => c.g); heat(-1); const old = new Map(marks.map(e => [e._sg, e])); /* a dot that stays keeps its element, so it does not blink while the map moves */ const now1 = CL.map(c => { const g = c.g, clu = c.n > 1, on = c.on, sg1 = `${+on}${+clu}|${on ? cur : ''}|${g.join('.')}`, was = old.get(sg1); if (was) { old.delete(sg1); was._o = c.lab || null; return was; } const i = on ? cur : g[0], r = L[i], n = g.length, name = clu ? `${n} sights close together` : n < 2 ? r[NAME] : on ? `${r[NAME]} and ${n - 1} more` : `${n} sights${r[AT] && g.every(j => L[j][AT] === r[AT]) ? ` in or around ${r[AT]}` : ' at this point'}`,
      e = h('button', { type: 'button', class: 'lm' + (on ? ' cur' : '') + (clu ? ' clu' : n > 1 ? ' many' : ''), 'aria-label': clu ? `${name}: zoom in` : n > 1 ? `${name}: open the list` : `${r[NAME]}, ${kindOf(r)[0].toLowerCase()}`, on: { click: ev => { const j = ev.detail ? nearest(ev) : -1; heat(-1); act(j >= 0 ? j : marks.indexOf(e)); }, pointermove: ev => { if (ev.pointerType !== 'touch') heat(nearest(ev)); }, pointerleave: ev => { if (!ev.relatedTarget?.closest?.('.lm')) heat(-1); }, focus: () => { if (e.matches(':focus-visible')) peek(e, g, name); }, blur: () => peek() } }, h('i', null, clu ? String(n) : null), h('span', { 'data-notr': clu || n < 2 } /* a sight's own name stays as it is written */, clu ? [h('b', null, r[NAME]), ` +${n - 1}`] : name)); e._clu = clu; e._o = c.lab || null; e._p = [m.X(r[LON]), 0, m.Z(r[LAT])]; e._p[1] = m.h(e._p[0], e._p[2]); e._n = name; e._w = clu ? Math.min(136, width(r[NAME])) + width(` +${n - 1}`) + 6 : Math.min(170, width(name)) + 4; e._sg = sg1; layer.append(e); return e; }); old.forEach(e => e.remove()); marks = now1; } }
  const v = frame.v ||= new A.T.Vector3(), w = layer.clientWidth, hh = layer.clientHeight, pad = m.pad || [0, 0], HL = [];   // HL: the labels of the landmarks. A dot that would sit on one waits until the map is closer, so the label stays readable; the sight is still in the lists and in search.
  for (const o of m.P || []) if (o.show) HL.push([o.lx - o.w / 2, o.ly - o.lh / 2, o.lx + o.w / 2, o.ly + o.lh / 2]);
  const KP = m.keeps || [], inK = (x, y, g) => KP.some(q => x > q[0] - g && x < q[2] + g && y > q[1] - g && y < q[3] + g);   /* the buttons that float over the map (js/intro.js fence): a dot under one could not be pressed, so it is not drawn there */
  for (const e of marks) { v.set(e._p[0], e._p[1] + .02, e._p[2]).project(m.cam); let x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * hh; const lo = e._o && e._o.show ? e._o : null; if (lo) { /* the dot that stands for the sights behind a landmark's name hangs under that name, or beside it where another landmark stands below */ const hw = lo.w / 2, C = [[lo.lx, lo.ly + lo.lh / 2 + 23], [lo.lx + hw + 23, lo.ly], [lo.lx - hw - 23, lo.ly]], f = C.find(c => c[0] > pad[0] + 20 && c[0] < w - 20 && c[1] > 82 && c[1] < hh - pad[1] - 20 && !inK(c[0], c[1], 16) && !(m.P || []).some(o => o !== lo && o.vis && c[0] > o.sx - o.r - 15 && c[0] < o.sx + o.r + 15 && c[1] > o.sy - o.r - 15 && c[1] < o.gy + 18)) || C[0]; x = f[0]; y = f[1]; } else if (e._clu) { /* a numbered dot that would touch a landmark's name stands beside it */ const q = HL.find(q => x > q[0] - 16 && x < q[2] + 16 && y > q[1] - 14 && y < q[3] + 14); if (q) { const nx = x < (q[0] + q[2]) / 2 ? q[0] - 17 : q[2] + 17; if (Math.abs(nx - x) < 26) x = nx; } } const ok = v.z < 1 && x > pad[0] + 8 && x < w - 8 && y > 70 && y < hh - pad[1] - 8 && (e.classList.contains('cur') || !inK(x, y, 4) && !HL.some(q => x > q[0] - 7 && x < q[2] + 7 && y > q[1] - 7 && y < q[3] + 7)); e.hidden = !ok; if (!ok) continue; e._x = x; e._y = y; e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
  // Every dot gets its name where one fits: under the dot, or beside or above it. A name never covers a landmark, a landmark's label, another dot or another name.
  // The sight that is open is named first, then the best-known (the marks are in that order); a name keeps the side it had while that side stays free, so names do not jump about.
  const B = m.keep ? [m.keep, ...HL] : HL; for (const o of m.P || []) if (o.vis && !o.clash) B.push([o.sx - o.r, o.sy - o.r, o.sx + o.r, o.gy + 3]);
  const dots = marks.map(e => { const q = e._clu ? 15 : 9; return e.hidden ? null : [e._x - q, e._y - q, e._x + q, e._y + q]; }), x0 = pad[0] + 4, y1 = hh - pad[1] - 4, free = (a, own) => a[0] >= x0 && a[2] <= w - 4 && a[1] >= 62 && a[3] <= y1 && !B.some(q => a[0] < q[2] + 5 && a[2] > q[0] - 5 && a[1] < q[3] + 1 && a[3] > q[1] - 1) && !dots.some(q => q && q !== own && a[0] < q[2] + 2 && a[2] > q[0] - 2 && a[1] < q[3] && a[3] > q[1]);
  const order = marks.map((e, j) => j).sort((a, b) => marks[b].classList.contains('cur') - marks[a].classList.contains('cur') || a - b);
  let kl = null;
  for (const j of order) { const e = marks[j]; if (e.hidden) continue; /* a dot that stands for several carries their number, and the name of the best known with how many more */
    if (e.classList.contains('cur')) { /* The sight whose card is open is always named: on a plate above its dot (under it at the top of the map), moved inwards at the edge. The names of the landmarks give way to it (keepL, js/map.js). */
      const lw2 = e._w + 20, up = e._y - 40 > Math.max(62, pad[2] || 0), cx = Math.max(x0 + 4 + lw2 / 2, Math.min(w - 8 - lw2 / 2, e._x)), bx = up ? [cx - lw2 / 2, e._y - 38, cx + lw2 / 2, e._y - 10] : [cx - lw2 / 2, e._y + 10, cx + lw2 / 2, e._y + 38], side = up ? 'pa' : 'pb';
      e.style.setProperty('--dx', (cx - e._x).toFixed(1) + 'px'); if (side !== e._s) { if (e._s) e.classList.remove(e._s); e.classList.add(side); e._s = side; } e.classList.add('named'); B.push(bx); kl = bx.map(Math.round); continue; }
    const x = e._x, y = e._y, lw = e._w, q = e._clu ? 6 : 0, C = { pb: [x - lw / 2, y + 9 + q, x + lw / 2, y + 27 + q], pr: [x + 12 + q, y - 9, x + 12 + q + lw, y + 9], pl: [x - 12 - q - lw, y - 9, x - 12 - q, y + 9], pa: [x - lw / 2, y - 27 - q, x + lw / 2, y - 9 - q] };
    const side = [e._s, 'pb', 'pr', 'pl', 'pa'].find(s => s && free(C[s], dots[j])) || ''; if (side !== e._s) { if (e._s) e.classList.remove(e._s); if (side) e.classList.add(side); e._s = side; } e.classList.toggle('named', !!side); if (side) B.push(C[side]); }
  if (kl ? !m.keepL || kl.some((q, n) => Math.abs(q - m.keepL[n]) > 2) : m.keepL) { m.keepL = kl; m.dirty = true; }
}
// A press on a dot: one sight opens its card, sights on one point open their list, and a dot that stands for several close together brings the map closer (their list, where it can go no closer).
function act(j) { const g = view[j], e = marks[j], m = A.map; if (!g) return; if (!e?._clu) return pick(g); if (m.D <= 4.4) return stack(g, true);
  const t = new A.T.Vector3(e._p[0], e._p[1], e._p[2]), v = m.cam.position.clone().sub(m.ctl.target); m.go({ t, p: t.clone().add(v.setLength(Math.max(3.5, v.length() * .5))) }, .55); }
// the width of a name as the map writes it, to see where it fits
let pen = null; const width = t => { if (!pen) { pen = document.createElement('canvas').getContext('2d'); pen.font = `600 13px ${getComputedStyle(layer).fontFamily}`; } return pen.measureText(t).width; };
// Under a mouse the nearest dot answers, not the one drawn last: where dots crowd, their buttons overlap, and the pointer can be on one dot while over the button of another.
let hot = null;
const nearest = ev => { const b = layer.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top; let k = -1, d0 = 22; marks.forEach((e, j) => { if (e.hidden) return; const d = Math.hypot(e._x - x, e._y - y); if (d < d0) { d0 = d; k = j; } }); return k; };
const heat = j => { const e = marks[j] || null; if (e === hot) return; hot?.classList.remove('hot'); hot = e; if (e) { e.classList.add('hot'); peek(e, view[j], e._n); } else peek(); };
// The picture card of the dot under the pointer or the keyboard (drawn by js/intro.js, the same card as a landmark's). Without arguments it goes.
function peek(e, g, name) { const f = A?.map?.fx.peek; if (!f) return; if (!e) return f(null); const b = layer.getBoundingClientRect(), n = g.length, i = g.includes(cur) ? cur : g[0], r = L[i], x = b.left + e._x, y = b.top + e._y;
  f({ n: r[NAME], st: stateOf(r), more: n > 1 ? `and ${n - 1} more` : '', line: 'Model of this kind of place', act: n < 2 ? 'Click to open' : e._clu && A.map.D > 4.4 ? 'Click to come closer' : 'Click to open the list', x, y, pic: A.prepare ? () => picOf(i) : null }); }
export function mount(el, btn) { layer = el; areaBtn = btn; if (btn) btn.onclick = () => area(); el.classList.toggle('thru', thru);
  el.addEventListener('wheel', e => { e.preventDefault(); A?.map?.el.dispatchEvent(new WheelEvent('wheel', e)); }, { passive: false }); }   // a wheel turn over a dot zooms the map all the same
// On a touch screen the dots let every touch through to the map (css/app.css), so that a drag or a pinch can start on one, and the map hands
// its taps over here: the nearest dot within reach of the finger opens, unless a headline landmark is nearer still (lim, in px).
const thru = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches;
export function hit(x, y, lim = 1e9) { if (!thru || !L || !layer || !marks.length) return false; const b = layer.getBoundingClientRect(); let k = -1, d0 = Math.min(26, lim);
  marks.forEach((e, j) => { if (e.hidden) return; const d = Math.hypot(e._x - (x - b.left), e._y - (y - b.top)); if (d < d0) { d0 = d; k = j; } }); if (k < 0) return false; act(k); return true; }

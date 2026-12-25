// The local-sights layer: thousands of places from Wikivoyage and Wikidata. They are listed near every headline place,
// drawn on the map once you zoom in, found by search and can be added to a trip. They carry facts and links, and
// "Step inside" opens a typical model of that kind of place on the real land around it (js/gen), never a likeness
// of the sight itself. The list itself is js/local.js, loaded after the map is up.
import { $, h, icon, link, put, sec, km, ICON } from './dom.js';
import { askBox } from './ask.js';
const NAME = 0, LAT = 1, LON = 2, KIND = 3, SCORE = 4, DESC = 5, WV = 6, QID = 7, WP = 8, HOURS = 9, PRICE = 10, IMG = 11, UN = 12, AT = 13;   // AT: the town a row is shown at when its own spot is not recorded (empty in most rows)
export const KINDS = { monument: ['Monument or fort', ICON.monument, 'monument', 2], worship: ['Place of worship', ICON.temple, 'temple', 1], museum: ['Museum', ICON.museum, 'city', 1.5], nature: ['Nature', ICON.leaf, 'mountain', 2], view: ['Viewpoint', ICON.eye, 'mountain', 1], water: ['Lake, river or falls', ICON.water, 'water', 1.5], beach: ['Beach', ICON.beach, 'beach', 2], wild: ['Wildlife', ICON.wild, 'wild', 3], fun: ['Things to do', ICON.star, 'city', 2], other: ['Sight', ICON.pin, 'city', 1] };
let L = null, META = null, A = null, layer = null, marks = [], view = [], key = '', areaBtn = null, lastT = 0;
const GRID = new Map(), cellOf = (a, b) => (a + 400) * 2000 + b + 800, norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
export const ready = () => !!L, meta = () => META, count = () => L ? L.length : 0;
const kindOf = r => KINDS[r[KIND]] || KINDS.other, ll = r => ({ lat: r[LAT], lon: r[LON] });
let RK = [], IDS = [], APX = new Set();   // RK: order used in lists; IDS: one id per row; APX: rows whose map position is shared with another row
export const idOf = i => IDS[i];
// ---- loading and lookups ----
export async function load(app) {
  A = app; const m = await import('./local.js'); L = m.LOCAL; META = m.LOCAL_META || {};
  L.forEach((r, i) => { const k = cellOf(Math.floor(r[LAT] * 4), Math.floor(r[LON] * 4)); let g = GRID.get(k); if (!g) GRID.set(k, g = []); g.push(i); });
  // The score in the data follows how famous the linked Wikidata item is, which pushes courts, universities and company sites to the top:
  // rows of kind 'other' are moved down the lists, and so are rows without a description.
  RK = L.map(r => r[SCORE] - (r[KIND] === 'other' ? 22 : 0) - (r[DESC] ? 0 : 6));
  const seen = new Map(), co = new Map(); for (const r of L) { const k = r[LAT] + ',' + r[LON]; co.set(k, (co.get(k) || 0) + 1); }
  IDS = L.map(r => { if (r[QID]) return 'L' + r[QID]; const k = `${r[LAT].toFixed(4)},${r[LON].toFixed(4)}`, n = (seen.get(k) || 0) + 1; seen.set(k, n); return 'L' + k + (n > 1 ? '~' + n : ''); });
  APX = new Set(); L.forEach((r, i) => { if (co.get(r[LAT] + ',' + r[LON]) > 1) APX.add(i); });
  // rows that are really one of the headline places are dropped from every list, so nothing is shown twice: the same Wikidata item, or the same
  // full name within 2.5 km. The names are compared whole: "Mysore Zoo" is not Mysore Palace, and "Ooty Lake" is not Ooty.
  const Q = new Map(Object.entries(app.qids || {}).map(([id, q]) => [+String(q).replace(/^Q/i, ''), id])), P = app.PLACES.map(p => [p, norm(p.n.replace(/,.*/, ''))]); twin = new Map();
  L.forEach((r, i) => { if (r[QID] && Q.has(+r[QID])) { twin.set(i, Q.get(+r[QID])); return; } const n = norm(r[NAME]); if (!n) return; for (const [p, pn] of P) if (Math.abs(p.lat - r[LAT]) < .03 && Math.abs(p.lon - r[LON]) < .03 && pn && n === pn && km(p, ll(r)) < 2.5) { twin.set(i, p.id); break; } });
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
export function search(q, max = 24) { q = q.trim().toLowerCase(); if (!L || q.length < 3) return []; const out = []; for (let i = 0; i < L.length; i++) { if (twin.has(i)) continue; const n = L[i][NAME].toLowerCase(), at = n.indexOf(q); if (at >= 0) out.push([i, (at === 0 ? 2 : n[at - 1] === ' ' ? 1 : 0) * 1e6 + RK[i]]); } return out.sort((a, b) => b[1] - a[1]).slice(0, max).map(x => x[0]); }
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
const row = (i, d, from) => { const r = L[i], k = kindOf(r); return h('li', null, h('button', { type: 'button', on: { click: () => show(i, from) } }, h('i', { class: 'lk' }, icon(k[1])), h('b', null, r[NAME]), h('small', null, `${k[0]}${r[AT] ? `, in or around ${r[AT]}` : d != null ? `, ${dist(d)} away` : ''}`), r[DESC] ? h('span', null, r[DESC]) : null),
  h('button', { type: 'button', class: 'rin', 'aria-label': `Step inside a typical model for ${r[NAME]}`, on: { click: () => A.stepLocal(i, from) } }, icon(ICON.walk), h('span', null, 'Step inside'))); };   // Step inside straight from the row: a control of its own, so the row still opens the card
const credit = () => h('p', { class: 'note' }, 'Local sights come from ', link('https://en.wikivoyage.org/wiki/India', 'Wikivoyage'), ' (CC BY-SA) and ', link('https://www.wikidata.org/', 'Wikidata'), ' (CC0), written by volunteers. Opening times, access and permits have not been checked, and some may have closed or moved.');
export const rows = (I, from = {}) => h('ul', { class: 'near local' }, I.map(i => row(i, null, from)));
// the "worth visiting nearby" section of a headline place card
export function nearBox(p) {
  if (!L) return null; let rad = 25, R = best(p.lat, p.lon, rad); if (R.length < 6) { rad = 60; R = best(p.lat, p.lon, rad); }
  const from = { place: p.id }, n = R.length, first = 8, list = h('ul', { class: 'near local' }, R.slice(0, first).map(([i, d]) => row(i, d, from)));
  const more = n > first ? h('button', { type: 'button', class: 'btn w', id: 'nearmore', on: { click: e => { list.append(...R.slice(first, 60).map(([i, d]) => row(i, d, from))); e.currentTarget.remove(); } } }, `Show ${Math.min(n, 60) - first} more`) : null;
  return sec('nearbox', 'Worth visiting nearby', n ? `${n} local sight${n > 1 ? 's' : ''} within ${rad} km` : `Nothing listed within ${rad} km`, n ? [list, more, credit()] : h('p', { class: 'note' }, 'No local sights are listed near here in the open data this map uses.'));
}
// ---- one local sight ----
export function show(i, from = {}) {
  const r = L[i], k = kindOf(r), id = idOf(i), g = `${r[LAT]},${r[LON]}`, back = from.place ? () => A.open(from.place, { still: true, quiet: true }) : from.stack ? () => stack(from.stack) : from.area ? () => area() : () => A.close(), inTrip = () => A.hasStop(id);
  const add = h('button', { type: 'button', class: 'btn w', id: 'ladd', 'aria-pressed': String(inTrip()), on: { click: () => { A.toggleLocal(asPlace(i)); put(add, icon(inTrip() ? ICON.check : ICON.plus), inTrip() ? 'In your trip' : 'Add to trip'); add.setAttribute('aria-pressed', inTrip()); } } }, icon(inTrip() ? ICON.check : ICON.plus), inTrip() ? 'In your trip' : 'Add to trip');
  // Step inside: a typical model of this kind of place, generated on the real land here (js/gen). The note names the model once it is known.
  const step = h('button', { type: 'button', class: 'btn pri w', id: 'lstep', on: { click: () => A.stepLocal(i, from) } }, icon(ICON.walk), 'Step inside'), stepNote = (t, flat) => `Step inside shows a typical ${t}, built by this map${flat ? '' : ' on the real lie of the land here'}. It is not a likeness of this place: no 3D survey of it exists. Whether it is open to visitors, and whether you need a ticket or a permit, has not been checked: confirm before you set out.`, note = h('p', { class: 'note', id: 'lnote' }, stepNote('model of this kind of place'));
  A.prepare?.(i).then(p => { if (p?.gen?.label && note.isConnected) note.textContent = stepNote(p.gen.label, p.gen.terrain === false); }, () => { });
  const near = from.place ? A.BY[from.place] : null, facts = [r[HOURS] && ['Hours', r[HOURS]], r[PRICE] && ['Price', r[PRICE]]].filter(Boolean);
  A.card([h('div', { class: 'ctop flat' }, h('button', { type: 'button', class: 'back', id: 'cardback', on: { click: back } }, icon(ICON.left), near ? near.n.replace(/,.*/, '') : from.stack ? 'Sights at this point' : from.area ? 'Sights in this area' : 'All places')),
    h('p', { class: 'kindline' }, h('i', { class: 'lk' }, icon(k[1])), k[0], r[UN] ? h('span', { class: 'tag' }, 'World Heritage') : null),
    h('h2', { id: 'cardname', tabindex: -1, class: r[NAME].length > 60 && 'long' }, r[NAME]), h('p', { class: 'hi' }, [stateOf(r), r[AT] ? `In or around ${r[AT]}` : near && `${dist(km(near, ll(r)))} from ${near.n.replace(/,.*/, '')}`].filter(Boolean).join('. ')),
    r[DESC] ? h('p', { class: 'desc' }, r[DESC]) : h('p', { class: 'note' }, 'No description is available for this sight.'),
    facts.length ? h('dl', { class: 'facts' }, facts.flatMap(([a, b]) => [h('dt', null, a), h('dd', null, b)])) : null, facts.length ? h('p', { class: 'note' }, 'Hours and prices are as written on Wikivoyage and may be out of date. Check before you go.') : null, r[AT] ? h('p', { class: 'note', id: 'lat' }, `Exact spot not recorded: shown at ${r[AT]}.`) : APX.has(i) ? h('p', { class: 'note' }, 'Other sights share this exact map position in the source data, so the pin may mark only the town or neighbourhood. Check the map link before you set out.') : null,
    h('div', { class: 'links' }, link(`https://www.google.com/maps/search/?api=1&query=${r[AT] ? encodeURIComponent(`${r[NAME]}, ${r[AT]}, ${stateOf(r)}`) : encodeURIComponent(r[NAME]) + '%20' + g}`, 'Google Maps'), r[AT] ? null : link(`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${g}`, 'Street View'), r[WP] ? link(`https://en.wikipedia.org/wiki/${encodeURIComponent(r[WP].replace(/ /g, '_'))}`, 'Wikipedia') : null, r[WV] ? link(`https://en.wikivoyage.org/wiki/${encodeURIComponent(r[WV].replace(/ /g, '_'))}`, `Wikivoyage: ${r[WV]}`) : null, r[IMG] ? link(`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(r[IMG].replace(/ /g, '_'))}`, 'Photo on Wikimedia Commons') : null),
    note, askBox({ n: r[NAME], st: stateOf(r), lat: r[LAT], lon: r[LON], at: r[AT] || '', kind: k[0], d: r[DESC], hours: r[HOURS], fee: r[PRICE] }), credit(),
    h('div', { class: 'cta lcta' }, step, h('button', { type: 'button', class: 'btn w', id: 'lshow', on: { click: () => { A.sheet?.(false); A.map?.go(A.map.view(A.map.X(r[LON]), A.map.Z(r[LAT]), 3.8, .86), 1.1); } } }, icon(ICON.pin), 'Show on map'), add)]);
  cur = i; key = ''; try { history.replaceState(null, '', '#local=' + encodeURIComponent(id)); } catch { }
  if (from.area && A.map && innerWidth <= 760) { const m = A.map, t = m.ctl.target, d = new A.T.Vector3(m.X(r[LON]) - t.x, 0, m.Z(r[LAT]) - t.z); if (d.lengthSq() > 1e-4) m.go({ t: t.clone().add(d), p: m.cam.position.clone().add(d) }, .6); }   /* on a phone the sheet now covers the lower half of the map: bring the sight into the part that is still free */   // a link to this card: read again in app.js once the layer has loaded
}
let cur = -1;
export const clear = () => { cur = -1; key = ''; };
// Sights that the source data puts on one exact point (most often the point of their town) share one dot on the map, and open as a list.
function stack(g) { const r = L[g[0]], at = g.every(i => L[i][AT] === r[AT]) && r[AT];
  A.card([h('div', { class: 'ctop flat' }, h('button', { type: 'button', class: 'back', id: 'cardback', on: { click: () => area() } }, icon(ICON.left), 'Sights in this area')), h('h2', { id: 'cardname', tabindex: -1 }, `${g.length} sights ${at ? `in or around ${at}` : 'at one point on the map'}`),
    h('p', { class: 'note', id: 'stacknote' }, at ? `The source data does not record where in or around ${at} these stand, so the map shows them together at the town's point.` : 'The source data gives these sights the same map position, so the dot may mark only their town or neighbourhood.'), rows(g, { area: 1, stack: g }), credit()]);
  cur = -1; key = ''; }
const pick = g => g.length > 1 ? stack(g) : show(g[0], { area: 1 });
// ---- everything in the part of the map on screen ----
export function area() {
  if (!L || !A.map) return; const c = centre(), R = best(c.lat, c.lon, radius()).slice(0, 80), from = { area: 1 };
  A.card([h('div', { class: 'ctop flat' }, h('button', { type: 'button', class: 'back', id: 'cardback', on: { click: () => A.close() } }, icon(ICON.left), 'All places')), h('h2', { id: 'cardname', tabindex: -1 }, 'Local sights in this part of the map'), h('p', { class: 'note' }, R.length ? `The ${R.length} best-known within about ${Math.round(radius())} km of the middle of the map. Move or zoom the map and open this again for another area.` : 'Nothing is listed here. Try zooming out a little.'), h('ul', { class: 'near local' }, R.map(([i]) => row(i, null, from))), credit()]);
}
const centre = () => { const m = A.map, t = m.ctl.target, lon = m.b ? m.b[0] + (t.x / 100 + .5) * (m.b[2] - m.b[0]) : 0; let lo = 5, hi = 38; for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (m.Z(mid) > t.z) lo = mid; else hi = mid; } return { lat: (lo + hi) / 2, lon }; };
const radius = () => Math.max(8, Math.min(220, A.map.D * 14));
// ---- markers on the map, once it is zoomed in ----
export function frame(now) {
  if (!L || !A.map || !layer) return; const m = A.map, vis = A.mapOn() && m.D < 17;   // not "show": that is the function that opens a sight's card, and every dot calls it
  if (!m.fx.local) m.fx.local = hit;
  if (areaBtn) areaBtn.hidden = !vis;
  if (!vis) { if (marks.length) { marks.forEach(e => e.remove()); marks = []; view = []; key = ''; } return; }
  const t = m.ctl.target, k = `${t.x.toFixed(2)},${t.z.toFixed(2)},${m.D.toFixed(1)},${cur}`;
  if (k !== key && now - lastT > 220) { key = k; lastT = now; const c = centre(), R = best(c.lat, c.lon, radius()), spot = new Map(), G = [];
    for (const [i] of R) { const q = L[i][LAT] + ',' + L[i][LON]; let g = spot.get(q); if (!g) { if (G.length >= 34) continue; spot.set(q, g = []); G.push(g); } g.push(i); }   // the 34 best-known positions; every sight on one of them is counted
    if (cur >= 0 && !G.some(g => g.includes(cur))) G.push([cur]);
    view = G; marks.forEach(e => e.remove()); marks = G.map(g => { const on = g.includes(cur), i = on ? cur : g[0], r = L[i], n = g.length, name = n < 2 ? r[NAME] : on ? `${r[NAME]} and ${n - 1} more` : `${n} sights${r[AT] && g.every(j => L[j][AT] === r[AT]) ? ` in or around ${r[AT]}` : ' at this point'}`,
      e = h('button', { type: 'button', class: 'lm' + (on ? ' cur' : '') + (n > 1 ? ' many' : ''), 'aria-label': n > 1 ? `${name}: open the list` : `${r[NAME]}, ${kindOf(r)[0].toLowerCase()}`, on: { click: () => pick(g) } }, h('i', null), h('span', null, name)); e._p = [m.X(r[LON]), 0, m.Z(r[LAT])]; e._p[1] = m.h(e._p[0], e._p[2]); layer.append(e); return e; });
    if (areaBtn) areaBtn.lastChild.textContent = R.length ? `Local sights here` : 'No local sights here'; }
  const v = frame.v ||= new A.T.Vector3(), w = layer.clientWidth, hh = layer.clientHeight, pad = m.pad || [0, 0], near = m.D < 7; let named = 0; const boxes = [];
  for (const e of marks) { v.set(e._p[0], e._p[1] + .02, e._p[2]).project(m.cam); const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * hh, ok = v.z < 1 && x > pad[0] + 8 && x < w - 8 && y > 70 && y < hh - pad[1] - 8; e.hidden = !ok; if (!ok) continue; e._x = x; e._y = y; e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    const lab = (near || e.classList.contains('cur')) && named < 12 && !boxes.some(b => Math.abs(b[0] - x) < 96 && Math.abs(b[1] - y) < 26); e.classList.toggle('named', lab); if (lab) { named++; boxes.push([x, y]); } }
}
export function mount(el, btn) { layer = el; areaBtn = btn; if (btn) btn.onclick = () => area(); el.classList.toggle('thru', thru);
  el.addEventListener('wheel', e => { e.preventDefault(); A?.map?.el.dispatchEvent(new WheelEvent('wheel', e)); }, { passive: false }); }   // a wheel turn over a dot zooms the map all the same
// On a touch screen the dots let every touch through to the map (css/app.css), so that a drag or a pinch can start on one, and the map hands
// its taps over here: the nearest dot within reach of the finger opens, unless a headline landmark is nearer still (lim, in px).
const thru = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches;
export function hit(x, y, lim = 1e9) { if (!thru || !L || !layer || !marks.length) return false; const b = layer.getBoundingClientRect(); let k = -1, d0 = Math.min(26, lim);
  marks.forEach((e, j) => { if (e.hidden) return; const d = Math.hypot(e._x - (x - b.left), e._y - (y - b.top)); if (d < d0) { d0 = d; k = j; } }); if (k < 0) return false; pick(view[k]); return true; }

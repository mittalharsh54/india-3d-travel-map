// Small DOM helpers shared by the page modules.
import { SHEET } from './thumbs.js';
export const $ = id => document.getElementById(id);
// The layout with the bottom sheet: narrow screens, and upright screens up to 900 px wide. A phone on its side keeps the panel beside the map.
// The same words stand in the @media blocks of css/app.css, css/intro.css and css/trails.css.
export const SHEETQ = '(max-width:560px),(max-width:760px) and (min-height:521px),(max-width:900px) and (orientation:portrait)';
export const sheetMode = () => matchMedia(SHEETQ).matches;
export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SVG = new Set(['svg', 'path', 'rect', 'line', 'text', 'circle', 'g', 'title']);
// h('tag', {attrs, on: {event: fn}, style: 'css'}, ...children). Text is always set as text, never as HTML.
export const h = (t, a, ...k) => {
  const e = SVG.has(t) ? document.createElementNS('http://www.w3.org/2000/svg', t) : document.createElement(t);
  for (const n in a || {}) { const v = a[n]; if (v == null || v === false) continue; if (n === 'on') for (const q in v) e.addEventListener(q, v[q]); else if (n === 'style') e.style.cssText = v; else e.setAttribute(n, v === true ? '' : v); }
  e.append(...k.flat(9).filter(x => x != null && x !== false)); return e;
};
export const icon = d => { const s = h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }); s.append(h('path', { d })); return s; };
export const link = (u, t) => h('a', { href: u, target: '_blank', rel: 'noopener' }, t);
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('india3d.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('india3d.' + k, JSON.stringify(v)); return true; } catch { return false; } },
};
// A section that opens on demand: a title, a one-line digest that stays visible while it is closed, and the body.
// Which sections are open is remembered, so the next place opens the same way.
const OPEN = (o => o && typeof o === 'object' && !Array.isArray(o) ? o : { cbox: true, nearbox: true })(store.get('open'));
export const sec = (id, title, digest, ...body) => {
  const d = h('details', { class: 'sec', id, open: !!OPEN[id] }, h('summary', null, h('span', { class: 'st' }, title), h('span', { class: 'dg' }, digest)), h('div', { class: 'sb' }, body));
  d.addEventListener('toggle', () => { OPEN[id] = d.open; store.set('open', OPEN); });
  return d;
};
export const reduced = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export const put = (el, ...k) => (el.replaceChildren(...k.flat(9).filter(x => x != null && x !== false && x !== '')), el);   // replaceChildren that accepts arrays and skips empty values
export const inr = n => '₹' + (Number.isInteger(n) ? n.toLocaleString('en-IN') : n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export const km = (a, b) => { const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
export const ICON = {
  warn: 'M12 4l9 16H3zM12 10v4M12 17.2v.1', child: 'M12 7.2a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4zM7 11.5c3-1.6 7-1.6 10 0M12 9.5v6M12 15.5l-3 5M12 15.5l3 5',
  sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5',
  plane: 'M3 13l18-7-5 14-3.5-6z', train: 'M7 4h10a2 2 0 012 2v9a3 3 0 01-3 3H8a3 3 0 01-3-3V6a2 2 0 012-2zM5 11h14M9 21l1.5-3M15 21l-1.5-3M9 15v.1M15 15v.1',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.6-7 10-7 10z', pin: 'M12 21s6-6.2 6-11a6 6 0 10-12 0c0 4.8 6 11 6 11zM12 12.2a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4z',
  x: 'M6 6l12 12M18 6L6 18', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', pano: 'M3 7c6 2 12 2 18 0v10c-6-2-12-2-18 0zM9 12a3 3 0 106 0 3 3 0 00-6 0',
  photo: 'M4 6h16v12H4zM4 15l4.5-4.5 4 4 2.5-2.5 5 5M15.5 9.5v.1', sound: 'M4 10v4h3l5 4V6L7 10zM16 9a4 4 0 010 6M18.5 6.5a7.5 7.5 0 010 11',
  mute: 'M4 10v4h3l5 4V6L7 10zM16 9.5l5 5M21 9.5l-5 5',
  shuffle: 'M4 7h3c5 0 5 10 10 10h3M17 14l3 3-3 3M4 17h3c1.6 0 2.7-1 3.6-2.4M20 7h-3c-1.6 0-2.7 1-3.6 2.4M17 4l3 3-3 3', tune: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  monument: 'M4 20h16M6 20v-7M18 20v-7M5 13h14M8 13c0-4 2-6 4-7 2 1 4 3 4 7M12 6V3M10 20v-3a2 2 0 014 0v3', temple: 'M4 20h16M6 20v-5h12v5M8 15l4-11 4 11M12 4V2M10.5 20v-2.5h3V20',
  mountain: 'M3 19l6-11 4 6.5 2-3 6 7.5zM9 8l-1.5 2.8 1.5 1 1.5-1.2', beach: 'M3 20c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0M13 16c0-4-.5-7-2-10M11 6c-2.5-1.5-5-1-6.5 1M11 6c2-2.2 4.8-2.4 7-.8M11 6c-.8-1.8-.4-3 .6-4',
  wild: 'M12 20c-3 0-5-1.4-5-3.4C7 14 10 12 12 12s5 2 5 4.6c0 2-2 3.4-5 3.4zM6.5 11a1.5 2 0 100-4 1.5 2 0 000 4zM17.5 11a1.5 2 0 100-4 1.5 2 0 000 4zM10 7.5a1.5 2 0 100-4 1.5 2 0 000 4zM14 7.5a1.5 2 0 100-4 1.5 2 0 000 4z',
  water: 'M4 15h16l-2.5 4.5h-11zM12 15V4l5.5 8H12M3 21.5c1.5-1 3-1 4.5 0', desert: 'M2 19c4-6 7-6 10-2 2-3 5-4 10 2M15 6a2.5 2.5 0 105 0 2.5 2.5 0 00-5 0', city: 'M3 20h18M5 20V10l4-2v12M9 20V5l6 2.5V20M15 20v-8l4 1.5V20M11.5 10v.1M11.5 13.5v.1M11.5 17v.1',
  ext: 'M8 16l8-8M10 8h6v6',
  museum: 'M3 9l9-5 9 5M5 9.5v8.5M9.5 9.5v8.5M14.5 9.5v8.5M19 9.5v8.5M3 20h18', leaf: 'M12 21v-6M12 15c-3.6 0-6-2.6-6-6 0-3.4 2.7-6 6-6s6 2.6 6 6c0 3.4-2.4 6-6 6z', eye: 'M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12zM12 9.2a2.8 2.8 0 100 5.6 2.8 2.8 0 000-5.6z', star: 'M12 3.5l2.5 5.3 5.8.8-4.2 4 1 5.8-5.1-2.8-5.1 2.8 1-5.8-4.2-4 5.8-.8z',
  stamp: 'M9 4h6l-1 8h4v4H6v-4h4zM5 20h14', back: 'M15 5l-7 7 7 7', walk: 'M13 5.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM9 21l2-6-2-3 1-4 3 1 2 3 3 1M7 12l1-3 2-1M13 15l2 2 1 4', plus: 'M12 5v14M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5', phone: 'M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2',
};
// The small pictures of the places (72 x 54 in the lists) are cut from sheets of 25, assets/thumbs/s/<k>.jpg: a file for each
// place would break the page's limit on its number of files. An <img> shows its cell as a background behind one transparent
// pixel, so its size, corners and place in a grid stay those of an ordinary picture. A sheet is fetched when one of its
// pictures first comes into view; data-ok="1" marks a picture whose sheet has arrived.
const PX1 = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', sheets = new Map(), sheetOk = new Set(), THI = new Map(SHEET.ids.map((id, i) => [id, i]));
const sheet = k => { if (!sheets.has(k)) sheets.set(k, new Promise(res => { const im = new Image(); im.onload = () => { sheetOk.add(k); res(true); }; im.onerror = () => res(false); im.src = `assets/thumbs/s/${k}.jpg`; })); return sheets.get(k); };
const thSeen = typeof IntersectionObserver === 'function' ? new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { thSeen.unobserve(e.target); e.target._th?.(); } }, { rootMargin: '200px' }) : null;
export function thumb(im, id) {
  const i = THI.get(id), s = im.style; im.dataset.th = id; delete im.dataset.ok; im._th = null; s.backgroundImage = 'none'; if (im.getAttribute('src') !== PX1) im.setAttribute('src', PX1);
  if (i == null) return im;
  const k = Math.floor(i / SHEET.per), j = i % SHEET.per, W = SHEET.cols * SHEET.cw, H = SHEET.rows * SHEET.ch, show = () => { s.backgroundImage = `url(assets/thumbs/s/${k}.jpg)`; im.dataset.ok = '1'; };
  s.backgroundRepeat = 'no-repeat'; s.backgroundSize = `${W / SHEET.vw * 100}% ${H / SHEET.vh * 100}%`;
  s.backgroundPosition = `${(j % SHEET.cols * SHEET.cw + SHEET.px) / (W - SHEET.vw) * 100}% ${(Math.floor(j / SHEET.cols) * SHEET.ch + SHEET.py) / (H - SHEET.vh) * 100}%`;
  if (sheetOk.has(k)) { show(); return im; }
  im._th = () => sheet(k).then(ok => { if (ok && im.dataset.th === id) show(); });
  if (thSeen) { thSeen.unobserve(im); thSeen.observe(im); } else im._th();
  return im;
}
// ---- comparing what is typed with the names of places ----
// Indian names are written in many ways in Latin letters (Khatu, Khatoo; Shyam, Shyaam; Shiva, Siva; Vrindavan, Brindaban), and people add or leave out words such as "ji", "shri" or "mandir".
// plainName keeps the letters of every script; soundName also brings the usual spellings of one sound together; nameHit says whether every word that was typed begins (or, from three letters on, sits in) a word of the name.
export const plainName = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
const FILL = new Set(['ji', 'jee', 'shri', 'shree', 'sri', 'shree', 'the', 'of', 'in', 'at', 'near', 'and', 'जी', 'श्री']), SAME = { mandir: 'temple', kovil: 'temple', koil: 'temple', devasthan: 'temple', masjid: 'mosque', qila: 'fort', kila: 'fort', jheel: 'lake' };
export const soundName = s => plainName(s).split(' ').map(w => SAME[w] || w).join(' ').replace(/oo|ou/g, 'u').replace(/ee|ea/g, 'i').replace(/aa/g, 'a').replace(/ph/g, 'f').replace(/([kgcjtdbsp])h/g, '$1').replace(/w/g, 'v').replace(/v/g, 'b').replace(/z/g, 'j').replace(/y/g, 'i').replace(/([a-z])\1+/g, '$1').replace(/a\b/g, '');
const words = q => { const W = q.split(' ').filter(Boolean), K = W.filter(w => !FILL.has(w)); return K.length ? K : W; };
// The ten scripts lie in the same order in Unicode, so one table reads them all: a name typed in Hindi, Gujarati, Tamil... is turned into rough Latin letters. The short "a" is written in none of them, so it is left out on both sides then.
const CONS = 'k kh g gh n c ch j jh n t th d dh n t th d dh n n p ph b bh m y r r l l l v s s s h'.split(' '), VOW = { 5: 'a', 6: 'aa', 7: 'i', 8: 'ii', 9: 'u', 10: 'uu', 11: 'ri', 14: 'e', 15: 'e', 16: 'ai', 18: 'o', 19: 'o', 20: 'au' }, SIGN = { 62: 'a', 63: 'i', 64: 'i', 65: 'u', 66: 'u', 67: 'ri', 70: 'e', 71: 'e', 72: 'ai', 74: 'o', 75: 'o', 76: 'au', 1: 'n', 2: 'n', 3: 'h' };
const INDIC = /[\u0900-\u0d7f]/, latin = s => s.replace(/[\u0900-\u0d7f]/g, c => { const k = c.charCodeAt(0) % 128; return k >= 21 && k <= 57 ? CONS[k - 21] : VOW[k] ?? SIGN[k] ?? (k === 88 ? 'k' : k === 89 ? 'kh' : k === 90 ? 'g' : k === 91 ? 'j' : k === 92 ? 'd' : k === 93 ? 'dh' : k === 94 ? 'f' : ''); });
export function nameHit(name, typed, sound) { if (sound && INDIC.test(typed)) { const bare = s => soundName(s).replace(/a/g, '').replace(/([a-z])\1+/g, '$1'), n = ' ' + bare(name), q = words(plainName(typed).normalize('NFC')).map(w => bare(latin(w))).filter(Boolean); return q.join('').length > 2 && q.every(w => w.length > 1 && n.includes(' ' + w)); }
  if (sound === 2) { const n = soundName(name).split(' '), q = words(plainName(typed)).map(soundName).filter(Boolean); return q.join('').length > 4 && q.every(w => n.some(m => w.length < 5 ? m === w : slips(w, m) <= (w.length < 7 || w.slice(0, 3) !== m.slice(0, 3) ? 1 : 2))); }   // the last try: a letter or two wrong
  const f = sound ? soundName : plainName, n = ' ' + f(name).trim(), q = words(plainName(typed)).map(w => f(w)).filter(Boolean); if (!q.length) return false; const solid = n.replace(/ /g, ''); return q.join('').length > 1 && (q.every(w => n.includes(' ' + w) || !sound && w.length > 2 && n.includes(w)) || q.join('').length > 4 && solid.includes(q.join(''))); }
// How many letters must change to turn the one word into the other; two that stand the wrong way round count once.
function slips(a, b) { if (Math.abs(a.length - b.length) > 2 || a[0] !== b[0]) return 9; let p2 = [], p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1); } p2 = p; p = c; } return p[b.length]; }

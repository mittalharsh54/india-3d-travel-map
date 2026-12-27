// The page in eleven languages: English, in which it is written, and the ten most spoken languages of India (2011 census):
// Hindi, Bengali, Marathi, Telugu, Tamil, Gujarati, Urdu, Kannada, Odia and Malayalam.
//
// How it works. Nothing in the rest of the code knows about languages: it goes on writing English. This module watches the page
// and, wherever a text or a label appears, looks the English up in the chosen language's table and puts the translation in its
// place. It remembers the English, so the language can be changed at any moment and English comes back exactly as written.
//   js/lang/keys.js    the English: K, whole texts; KP, texts with holes ("About {0} people here"); KG, short words (months,
//                      days, units) that may also be translated one by one inside a short text such as a date
//   js/lang/<code>.js  one table a language, in the same order: { t: [...], p: [...], g: [...] }
//   js/lang/keys_gen.js and gen_<code>.js  the same for the sentences of the typical models, loaded when a local sight is entered
// A text that is in no table stays in English and is counted (I18N.missing), which is how tools/check_i18n.mjs finds what is
// left. The translations were made by Claude and checked by a second, independent pass, not by native speakers: see the README.
// Text that the page did not write itself (a sight's description from Wikivoyage, an answer from Claude, what the visitor types)
// sits under an element marked data-notr and is never touched.
export const LANGS = [['en', 'English'], ['hi', 'हिन्दी'], ['bn', 'বাংলা'], ['mr', 'मराठी'], ['te', 'తెలుగు'], ['ta', 'தமிழ்'], ['gu', 'ગુજરાતી'], ['ur', 'اردو'], ['kn', 'ಕನ್ನಡ'], ['or', 'ଓଡ଼ିଆ'], ['ml', 'മലയാളം']];
export const NAMES = { en: 'English', hi: 'Hindi', bn: 'Bengali', mr: 'Marathi', te: 'Telugu', ta: 'Tamil', gu: 'Gujarati', ur: 'Urdu', kn: 'Kannada', or: 'Odia', ml: 'Malayalam' };
import { HAVE } from './lang/index.js';
let lang = 'en', T = new Map(), P = [], G = new Map(), cache = new Map(), watching = false, KEYS = null, MISS = [];
const missing = new Map();   // English text → how often it was met without a translation
const TABLES = new Map(), listeners = new Set();
export const current = () => lang, onChange = f => { listeners.add(f); return () => listeners.delete(f); };

// ---- looking a text up ----
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// "About {0} people here" becomes a pattern: the fixed parts must be there, in order, and each hole takes what lies between
const SHORT = '(?:[^.!?;\\n]|(?<=\\d)\\.(?=\\d))';   // what a short pattern's hole may hold: no end of a sentence, but "9.30" and "9:00 am"
function compile(src, out) {
  const parts = src.split(/\{(\d+)\}/), lits = parts.filter((_, i) => i % 2 === 0), order = parts.filter((_, i) => i % 2 === 1).map(Number), letters = lits.join('').replace(/[^A-Za-z]/g, '').length;
  if (!letters) return null;   // "{0}, {1}" would fit anything
  const num = letters < 3;        // "{0} of {1}" would fit nearly anything too: it is used for numbers only ("2 of 3")
  const few = letters < 8;        // "{0} and {1}" joins two short things: it must not take a whole paragraph that has an "and" in it
  // a hole at either end, right beside another hole, or stuck between a word and its full stop ("of rain{3}.") may be empty
  let re = '^'; lits.forEach((l, i) => { re += esc(l); if (i < lits.length - 1) re += num ? '([\\d.,:]+)' : l === '' || lits[i + 1] === '' || /[A-Za-z0-9)]$/.test(l) && /^[.,;:!?)]/.test(lits[i + 1]) ? (few ? '(' + SHORT + '{0,60}?)' : '([\\s\\S]*?)') : few ? '(' + SHORT + '{1,60}?)' : '([\\s\\S]+?)'; });
  return { re: new RegExp(re + '$'), late: order.length > 1 ? new RegExp(re.replace(/\+\?\)/g, '+)').replace(/\*\?\)/g, '*)') + '$') : null, order, out, probe: lits.reduce((a, b) => b.length > a.length ? b : a, ''), w: letters };
}
// Returns [text, whole]: whole says that every part of it was found (a name or a number in a hole counts as found)
// Somebody else's words (a local sight's own name and description, from Wikivoyage or Wikidata) stay exactly as written, also where the
// page puts them inside a text of its own ("From Wikivoyage: ..."): only what stands around them is looked up. Such a text never counts
// as whole, so the spoken guide reads it in English.
const KEEP = new Set();
export function keep(...texts) { KEEP.clear(); for (const t of texts) if (typeof t === 'string' && t.trim().length >= 12) KEEP.add(t.trim()); cache.clear(); }
function look(s) {
  const hit = cache.get(s); if (hit) return hit;
  for (const k of KEEP) { const i = s.indexOf(k); if (i < 0) continue; MISS = []; const a = s.slice(0, i), b = s.slice(i + k.length), r = [(a.trim() ? look2(a, 1)[0] : a) + k + (b.trim() ? look2(b, 1)[0] : b), false]; cache.set(s, r); return r; }
  MISS = []; const r = find(s, 0); if (!r[1]) { if (r[0] === s || !MISS.length) note(s); else for (const m of new Set(MISS)) note(m); }
  if (cache.size > 8000) cache.clear(); cache.set(s, r); return r;
}
// The hour. "10:24 pm" is not how anyone says it in these languages: they name the part of the day, रात 10:24 बजे. W: the parts of the day
// (from 4, 12, 16 and 20 o'clock on), what follows a time that stands by itself, and what follows it in "at 8 am".
const DAY = {
  hi: ['सुबह', 'दोपहर', 'शाम', 'रात', ' बजे', ' बजे'], mr: ['सकाळी', 'दुपारी', 'संध्याकाळी', 'रात्री', '', ' वाजता'], bn: ['সকাল', 'দুপুর', 'বিকেল', 'রাত', '', '-এ'], te: ['ఉదయం', 'మధ్యాహ్నం', 'సాయంత్రం', 'రాత్రి', '', ' గంటలకు'],
  ta: ['காலை', 'மதியம்', 'மாலை', 'இரவு', ' மணி', ' மணிக்கு'], gu: ['સવારે', 'બપોરે', 'સાંજે', 'રાત્રે', '', ' વાગ્યે'], ur: ['صبح', 'دوپہر', 'شام', 'رات', ' بجے', ' بجے'], kn: ['ಬೆಳಿಗ್ಗೆ', 'ಮಧ್ಯಾಹ್ನ', 'ಸಂಜೆ', 'ರಾತ್ರಿ', '', ' ಗಂಟೆಗೆ'],
  or: ['ସକାଳ', 'ଦିନ', 'ଅପରାହ୍ନ', 'ରାତି', '', 'ରେ'], ml: ['രാവിലെ', 'ഉച്ചയ്ക്ക്', 'വൈകിട്ട്', 'രാത്രി', '', ' മണിക്ക്'] };
// Where a part of the day begins later or earlier than that, and the word some languages have for the hours from 18 to 20
const FROM = { mr: [4, 12, 17, 20], ta: [4, 12, 16, 19], te: [4, 12, 16, 19] }, DUSK = { bn: 'সন্ধে', or: 'ସନ୍ଧ୍ୟା' };
const FULL = { bn: ['টা', 'টায়'], or: ['ଟା', 'ଟାରେ'] };   // a whole hour takes an ending of its own here: সকাল 8টা, সকাল 8টায়
const AT = /^(at )?(\d{1,2})(:\d\d)? ([ap])m$/, SPAN = /\b(\d{1,2})(:\d\d)? ([ap])m\b/g;
function clockIn(h, m, ap, at) { const D = DAY[lang]; if (!D) return `${at ? 'at ' : ''}${h}${m || ''} ${ap}m`; const H = +h % 12 + (ap === 'p' ? 12 : 0); const F = FROM[lang] || [4, 12, 16, 20]; return `${DUSK[lang] && H >= 18 && H < 20 ? DUSK[lang] : D[H < F[0] || H >= F[3] ? 3 : H < F[1] ? 0 : H < F[2] ? 1 : 2]} ${h}${m || ''}${(!m || m === ':00') && FULL[lang] ? FULL[lang][at ? 1 : 0] : at == null ? '' : D[at ? 5 : 4]}`; }
// An exact text or a text with holes; null where neither fits
// (the code writes some words small and shows them with a capital, "pleasant" as "Pleasant", or the other way round: both are tried)
function direct(s, depth) { return exact(s, depth) || (/^[A-Za-z][a-z]/.test(s) ? exact((/^[A-Z]/.test(s) ? s[0].toLowerCase() : s[0].toUpperCase()) + s.slice(1), depth) : null); }
function exact(s, depth) {
  const tm = AT.exec(s); if (tm) return [clockIn(tm[2], tm[3], tm[4], !!tm[1]), true];
  const x = T.get(s); if (x) return [x, true];
  for (const p of P) { if (!s.includes(p.probe)) continue; let m = p.re.exec(s); if (!m) continue; let whole, o;
    const fill = () => { whole = true; o = p.out.replace(/\{(\d+)\}/g, (_, i) => { const k = p.order.indexOf(+i); if (k < 0) return ''; const v = m[k + 1]; if (depth >= 3) { const t = v.replace(SPAN, (_, h, m, ap) => clockIn(h, m, ap, null)); if (/[A-Za-z]/.test(t) && !nameLike(v)) { whole = false; MISS.push(v.trim()); } return t; } const r = look2(v, depth + 1); if (!r[1] && !nameLike(v)) { whole = false; MISS.push(v.trim()); } return r[0]; }); };
    fill(); if (!whole && p.late && depth < 3) { const first = [o, MISS.length], m2 = p.late.exec(s); if (m2 && m2.slice(1).join('\u0001') !== m.slice(1).join('\u0001')) { const at = MISS.length; m = m2; fill(); if (!whole) { MISS.length = at; o = first[0]; } } }
    return [o, whole]; }
  return null;
}
// The code puts many texts together from smaller ones ("Karnataka" + ", 250 km away" + ". 29° by day, dry"). What has no key as a whole is
// therefore taken apart the way it was put together, and each part looked up: a full stop or a comma at the end, a part in brackets,
// a tail that begins with its separator, sentences, the items of a list, and last the words of a date or a range.
const SEPS = [', ', '. ', ' · ', ': ', '; '], ENDS = /[.।۔!?…]+$/;
// The marks a language writes where English has a full stop, a comma, a question mark or a semicolon: used for what the code adds around a translated text
const MARKS = { hi: { '.': '।' }, bn: { '.': '।' }, or: { '.': '।' }, ur: { '.': '۔', ',': '،', '?': '؟', ';': '؛' } }, mark = s => { const m = MARKS[lang]; return m ? s.replace(/[.,?;]/g, c => m[c] || c) : s; };
// Each way of taking a text apart, in the order tried. The first that accounts for all of the text wins; failing that, the first that translated any of it.
const WAYS = [
  (s, d) => { const end = /^([\s\S]*[^\s.!?:;…,])([.!?:;…,]+)$/.exec(s); if (end) { const r = direct(end[1], d); if (r) return [r[0] + (end[2] === '.' && /[.।۔]$/.test(r[0]) ? '' : /[A-Za-z0-9]$/.test(r[0]) ? end[2] : mark(end[2])), r[1]]; }   // the same text with a full stop or a comma after it,
    if (!/[.!?:;…,]$/.test(s)) for (const e of ['.', ':']) { const r = direct(s + e, d); if (r) return [r[0].replace(e === '.' ? ENDS : /[:：]+$/, ''), r[1]]; } },   // or without the one it has in the table
  (s, d) => { for (let i = s.length - 2; i > 0; i--) { if (!SEPS.some(x => s.startsWith(x, i))) continue; const t = direct(s.slice(i), d); if (!t) continue; const h = part(s.slice(0, i), d); return [h[0] + t[0], h[1] && t[1]]; } },   // a tail that carries its separator: ", 250 km away"
  (s, d) => { const parts = s.split(/(?<=[.!?…])\s+/), N = parts.length; if (N < 2 || N > 14) return; let n = 0, all = true; const o = [];   // several sentences: the longest run that the table holds as one text first
    for (let i = 0; i < N;) { let hit = null, j = N; for (; j > i + 1; j--) { if (i === 0 && j === N) continue; hit = direct(parts.slice(i, j).join(' '), d); if (hit && !hit[1]) { /* a run that fits only with English left in it: the first sentence by itself is better, where it can be translated whole */ const r = part(parts[i], d); if (r[1] && r[2]) hit = null; } if (hit) break; } if (hit) { o.push(hit[0]); n++; if (!hit[1]) all = false; i = j; } else { const r = part(parts[i], d); o.push(r[0]); if (r[2]) n++; if (!r[1]) all = false; i++; } }
    if (n) return [o.join(' '), all]; },
  (s, d) => { const m = /^([·,;:—–-]\s+)(\S[\s\S]*)$/.exec(s); if (!m) return; const r = part(m[2], d); if (r[2]) return [(r[1] ? mark(m[1]) : m[1]) + r[0], r[1]]; },   // a part that begins with its separator: "· Karnataka"
  (s, d) => { const m = /^\(([^()]+)\)([.!?:;…,]*)$/.exec(s); if (!m) return; const r = part(m[1], d); if (r[2]) return ['(' + r[0] + ')' + (r[1] ? mark(m[2]) : m[2]), r[1]]; },   // all of it in brackets: "(official site)."
  (s, d) => { const par = /^([\s\S]*[^\s(])(\s*)\(([^()]+)\)([.!?:;…,]*)$/.exec(s); if (!par) return; const a = part(par[1], d), b = part(par[3], d); if (a[2] || b[2]) return [a[0] + par[2] + '(' + b[0] + ')' + par[4], a[1] && b[1]]; },   // "Agra Airport (AGR)", "A warm jacket (Taj Mahal; Agra Fort)."
  ...[' · ', '; ', ', ', ': '].map(sep => (s, d) => { const parts = s.split(sep), N = parts.length; if (N < 2) return; let n = 0, all = true; const o = [];
    for (let i = 0; i < N;) { let hit = null, j = Math.min(N, i + 4); for (; j > i + 1; j--) { if (i === 0 && j === N) continue; hit = direct(parts.slice(i, j).join(sep).trim(), d); if (hit && hit[1]) break; hit = null; }
      if (hit) { o.push(hit[0]); n++; i = j; } else { const r = part(parts[i], d); o.push(r[0]); if (r[2]) n++; if (!r[1]) all = false; i++; } }
    if (n) return [o.join(all ? mark(sep) : sep), all]; }),   // the items of a list
  s => { s = s.replace(SPAN, (_, h, m, ap) => clockIn(h, m, ap, null)); if (!/[A-Za-z]/.test(s)) return [s, true]; const words = s.split(/([A-Za-z]+)/); if (words.length <= 13 && words.every((w, i) => i % 2 === 0 || G.has(w))) { const o = words.map((w, i) => i % 2 ? G.get(w) : w).join(''); return [s.includes('..') ? o : o.replace(/\.\.(?!\.)/g, '.'), true]; } }   /* a unit that is written with a full stop of its own, before the sentence's full stop */,   // a date, a range of months, "9 am to 5 pm"
];
function find(s, depth) {
  const m0 = MISS.length, d = direct(s, depth); if (d && d[1]) return d;
  if (!d && !/[A-Za-z]/.test(s)) return [s, true];   // a number, a symbol, or text that is not English
  if (depth >= 4) return d || [s, false];
  let best = d, bestMiss = d ? MISS.splice(m0) : null;   // a text with holes that fitted, but with a hole left in English: kept in case no other way accounts for all of the text
  for (const way of WAYS) { const mark = MISS.length, r = way(s, depth + 1); if (r && r[1]) return r; const miss = MISS.splice(mark); if (r && !best) { best = r; bestMiss = miss; } }
  if (best) { MISS.push(...bestMiss); return best; }
  return [s, false];
}
// One part of a text that was taken apart: [text, whole, changed]. A part that stays as it is counts as whole when it reads as a name or holds no letters; otherwise it is remembered as missing.
function part(s, depth) { const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), c = m[2]; if (!c || !/[A-Za-z]/.test(c)) return [s, true, false]; const r = find(c, depth), same = r[0] === c;
  if (!r[1] && same) { if (nameLike(c)) return [s, true, false]; MISS.push(c); } return [m[1] + r[0] + m[3], r[1], !same]; }
// What fills a hole and has no translation is a name ("Fort of Moti Daman", "Daman") or English that nobody translated ("31° by day, rain"): names mostly begin with capitals
const nameLike = s => { const w = s.match(/[A-Za-z][A-Za-z'’-]*/g) || []; return !w.length || w.filter(x => /^[A-Z]/.test(x)).length * 2 >= w.length && !/[a-z]{3}[.!?] [A-Z]/.test(s); /* two sentences are no name */ };
const note = s => { if (/[A-Za-z]{2}/.test(s)) missing.set(s, (missing.get(s) || 0) + 1); };
const look2 = (s, depth) => { const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s); if (!m[2]) return [s, true]; const r = find(m[2], depth); return [m[1] + r[0] + m[3], r[1]]; };
// The translation of a text the page wrote, or the text itself where there is none. English in, English out while the page is in English.
export function tr(s) { return say(s).text; }
// The same with the verdict: { text, whole }. whole is false when some of it stayed English (the spoken guide then reads the English instead).
export function say(s) {
  if (lang === 'en' || s == null) return { text: s, whole: true }; const str = String(s), m = /^(\s*)([\s\S]*?)(\s*)$/.exec(str), core = m[2]; if (!core) return { text: str, whole: true };
  const r = look(core); return { text: m[1] + r[0] + m[3], whole: r[1] };
}

// ---- the page ----
const TXT = new WeakMap(), ATT = new WeakMap(), ATTRS = ['aria-label', 'title', 'placeholder', 'alt', 'aria-valuetext', 'aria-description', 'label'];
let ver = 0;   // counts the tables put in force: a text translated under an earlier table is looked up again (the models' sentences arrive later than the rest)
const off = n => { for (let e = n.nodeType === 1 ? n : n.parentElement; e; e = e.parentElement) if (e.hasAttribute?.('data-notr') || /^(SCRIPT|STYLE|TEXTAREA|CODE|NOSCRIPT)$/.test(e.tagName)) return true; return false; };
// On a chart's axis and in the time bar the hour stands without the word that follows it: there is little room
const brief = n => n.parentNode && (n.parentNode.namespaceURI?.endsWith('svg') || n.parentNode.id === 'timelabel');
// A month's single letter (data-mi: which month; J alone could be three of them): the first letter, with its signs, of the month's name
const MI = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], letter = n => { const i = n.parentNode?.getAttribute?.('data-mi'), t = i == null || lang === 'en' ? '' : tr(MI[i]); return t && t !== MI[i] ? /^.\p{M}*/u.exec(t)[0] : ''; };
function text(n) { const now = n.nodeValue, r = TXT.get(n), en = r && r.out === now ? r.en : now; if (r && r.out === now && r.lang === lang && r.ver === ver) return; const out = letter(n) || tr(lang !== 'en' && brief(n) ? en.replace(SPAN, (_, h, m, ap) => clockIn(h, m, ap, null)) : en); TXT.set(n, { en, out, lang, ver }); if (out !== now) n.nodeValue = out; }
function attr(e, a) { if (!e.hasAttribute(a)) return; const now = e.getAttribute(a); let R = ATT.get(e); if (!R) ATT.set(e, R = {}); const r = R[a], en = r && r.out === now ? r.en : now; if (r && r.out === now && r.lang === lang && r.ver === ver) return; const out = tr(en); R[a] = { en, out, lang, ver }; if (out !== now) e.setAttribute(a, out); }
function walk(root) {
  if (root.nodeType === 3) { if (!off(root)) text(root); return; } if (root.nodeType !== 1 || off(root)) return;
  const it = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode: n => n.nodeType === 1 && (n.hasAttribute('data-notr') || /^(SCRIPT|STYLE|TEXTAREA|CODE|NOSCRIPT)$/.test(n.tagName)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  for (let n = root; n; n = it.nextNode()) { if (n.nodeType === 3) { if (n.nodeValue.trim()) text(n); } else for (const a of ATTRS) if (n.hasAttribute(a)) attr(n, a); }
}
function watch() { if (watching) return; watching = true;
  new MutationObserver(list => { for (const m of list) { if (m.type === 'characterData') { if (!off(m.target)) text(m.target); } else if (m.type === 'attributes') { if (!off(m.target)) attr(m.target, m.attributeName); } else for (const n of m.addedNodes) walk(n); } })
    .observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS }); }

// ---- choosing a language ----
// A language's tables: the page's own texts, loaded with the language, and the sentences of the typical models (js/gen), loaded the first time a local sight is entered
const load = async code => { let t = TABLES.get(code); if (!t) { KEYS ||= import('./lang/keys.js'); const [k, m] = await Promise.all([KEYS, import(`./lang/${code}.js`)]); t = { parts: [[k, m.default]], gen: !!m.default.gen }; TABLES.set(code, t); } return t; };
function fill(t) { T = new Map(); G = new Map(); P = [];
  for (const [k, m] of t.parts) { k.K.forEach((s, i) => { if (m.t[i]) T.set(s, m.t[i]); }); (k.KG || []).forEach((s, i) => { if (m.g?.[i]) { G.set(s, m.g[i]); if (!T.has(s)) T.set(s, m.g[i]); } }); for (const [i, s] of (k.KP || []).entries()) { const c = m.p?.[i] && compile(s, m.p[i]); if (c) P.push(c); } }
  P.sort((a, b) => b.w - a.w); cache = new Map(); ver++; }
// Resolves to the language now in force. A language whose table cannot be loaded leaves the page as it was and rejects.
export async function set(code) {
  if (!LANGS.some(l => l[0] === code)) code = 'en'; if (code === lang) return lang;
  if (code !== 'en') fill(await load(code));
  lang = code; cache = new Map(); missing.clear(); const d = document.documentElement; d.lang = code; d.classList.toggle('tr', code !== 'en'); fonts(code);
  // the two words that the style sheets write themselves (css/lang.css reads them)
  for (const [k, en, pre] of [['--t-closed', 'closed', ' · '], ['--t-stops', 'Stops', '']]) code === 'en' ? d.style.removeProperty(k) : d.style.setProperty(k, JSON.stringify(pre + tr(en)));
  if (code !== 'en') watch(); if (watching) walk(document.body); for (const f of listeners) { try { f(code); } catch { /* a listener's own trouble */ } } return lang;
}
// Brings in the sentences of the typical models for the language in force. Resolves to whether they are there: a language may not have them yet, and the walk-through of a local sight then stays in English.
export async function models() { if (lang === 'en') return true; const code = lang, t = TABLES.get(code); if (!t?.gen) return false; 
  return bring(t, code, 'gen'); }
// Brings in what the guide says at the stops of the headline places (js/guides_more.js) for the language in force.
export async function stops() { if (lang === 'en') return true; return bring(TABLES.get(lang), lang, 'stops'); }
async function bring(t, code, set) { const M = t.more ||= {}, first = !M[set]; M[set] ||= Promise.all([import(`./lang/keys_${set}.js`), import(`./lang/${set}_${code}.js`)]).then(([k, m]) => { t.parts.push([k, m.default]); }); try { await M[set]; } catch { M[set] = null; return false; }
  if (first && lang === code) { fill(t); walk(document.body); } return true; }
// The letters of each script: Mukta and Rozha One, which the page loads anyway, carry Devanagari (Hindi, Marathi); the other scripts get a
// Noto family from Google Fonts the first time their language is chosen (css/lang.css names them), and the device's own font until it arrives
const FONTS = { bn: ['Noto Sans Bengali', 'Noto Serif Bengali'], te: ['Noto Sans Telugu', 'Noto Serif Telugu'], ta: ['Noto Sans Tamil', 'Noto Serif Tamil'], gu: ['Noto Sans Gujarati', 'Noto Serif Gujarati'], kn: ['Noto Sans Kannada', 'Noto Serif Kannada'], or: ['Noto Sans Oriya', 'Noto Serif Oriya'], ml: ['Noto Sans Malayalam', 'Noto Serif Malayalam'], ur: ['Noto Naskh Arabic'] };
function fonts(code) { const f = FONTS[code]; if (!f || document.getElementById('lf-' + code)) return; const l = document.createElement('link'); l.id = 'lf-' + code; l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=' + f[0].replace(/ /g, '+') + ':wght@400;500;600;700' + (f[1] ? '&family=' + f[1].replace(/ /g, '+') + ':wght@700' : '') + '&display=swap'; document.head.append(l); }
// The languages the page offers: English, and each language whose own controls are translated nearly in full (js/lang/index.js says how far each has got)
export const offered = () => LANGS.filter(([c]) => c === 'en' || (HAVE[c]?.ui ?? 0) >= 90);
// The language to start in: the one chosen on an earlier visit, else the first language of the visitor's device if the page offers it. Resolves to the language in force.
export function boot(store) { const ok = c => offered().some(l => l[0] === c); let c = store?.get('lang'); if (!ok(c)) c = ok(wanted()) ? wanted() : 'en'; return c === 'en' ? Promise.resolve('en') : set(c).catch(() => 'en'); }
// The menus that choose the language (in the panel, in a walk-through's Options): each lists the offered languages by their own names and is never translated itself
export function mount(sels, store) { const L = offered(); sels = sels.filter(Boolean);
  for (const s of sels) { s.setAttribute('data-notr', ''); s.replaceChildren(...L.map(([c, n]) => { const o = document.createElement('option'); o.value = c; o.textContent = n; o.lang = c; return o; })); s.value = lang; const box = s.closest('[data-lang]') || s; box.hidden = L.length < 2;
    s.addEventListener('change', async () => { const c = s.value; try { await set(c); store?.set('lang', lang); } catch { /* its table did not load: the page stays as it was */ } for (const x of sels) x.value = lang; }); }
  onChange(c => { for (const x of sels) x.value = c; }); }
// The first visit asks once which language to use. The page is already in the device's language by then, and that one is marked; one tap on any
// language chooses it, and closing the box keeps the marked one. The menu in the panel changes it later. Nothing is asked where the browser cannot keep the answer.
export function ask(store) {
  const L = offered(); if (L.length < 2 || !store || store.get('lang') || !globalThis.HTMLDialogElement) return Promise.resolve(false);
  store.set('langask', 1); if (!store.get('langask')) return Promise.resolve(false);
  return new Promise(done => {
    const E = (t, a, ...k) => { const e = document.createElement(t); for (const x in a) e.setAttribute(x, a[x]); e.append(...k); return e; }, mine = L.some(l => l[0] === wanted()) ? wanted() : 'en';
    const d = E('dialog', { id: 'langask', 'aria-labelledby': 'langaskh', 'data-notr': '', dir: 'ltr' }), said = E('p', { class: 'langwait', role: 'status' });
    const pick = async c => { d.dataset.busy = 1; said.textContent = c === lang ? '' : '…'; try { await set(c); } catch { /* its table did not load: the page stays as it was */ } store.set('lang', lang); for (const f of listeners) f(lang); d.close(); };
    d.append(E('h2', { id: 'langaskh' }, 'Choose your language'), E('p', { class: 'langhi', lang: 'hi' }, 'अपनी भाषा चुनिए'), E('div', { class: 'langs' }, ...L.map(([c, n]) => {
      const b = E('button', { type: 'button', lang: c, ...(c === mine ? { 'aria-current': 'true', autofocus: '' } : {}) }, E('b', {}, n), E('span', { lang: 'en' }, c === 'en' ? 'India' : NAMES[c])); if (c === 'en') b.lastChild.remove();
      b.addEventListener('click', () => d.dataset.busy || pick(c)); return b; })), said, E('p', { class: 'langlater' }, 'You can change it any time with the ', E('b', {}, 'Aअ'), ' button.'));
    d.addEventListener('close', () => { if (!store.get('lang')) store.set('lang', lang); d.remove(); done(true); });
    document.body.append(d); d.showModal(); });
}
// What the visitor's device asks for first, if it is one of the eleven
export const wanted = () => { const b = String(navigator.language || '').toLowerCase().split('-')[0]; return LANGS.some(l => l[0] === b) ? b : 'en'; };
if (typeof window !== 'undefined') window.I18N = { keep, get lang() { return lang; }, get name() { return NAMES[lang]; }, set, tr, say, models, offered, fix: el => { if (lang !== 'en' && el) walk(el); } /* translate this element now, before it is measured */, get missing() { return [...missing].sort((a, b) => b[1] - a[1]); }, LANGS };

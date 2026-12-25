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
let lang = 'en', T = new Map(), P = [], G = new Map(), cache = new Map(), watching = false, KEYS = null;
const missing = new Map();   // English text → how often it was met without a translation
const TABLES = new Map(), listeners = new Set();
export const current = () => lang, onChange = f => { listeners.add(f); return () => listeners.delete(f); };

// ---- looking a text up ----
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// "About {0} people here" becomes a pattern: the fixed parts must be there, in order, and each hole takes what lies between
function compile(src, out) {
  const parts = src.split(/\{(\d+)\}/), lits = parts.filter((_, i) => i % 2 === 0), order = parts.filter((_, i) => i % 2 === 1).map(Number), letters = lits.join('').replace(/[^A-Za-z]/g, '').length;
  if (letters < 3) return null;   // "{0}, {1}" would fit anything
  return { re: new RegExp('^' + lits.map(esc).join('([\\s\\S]+?)') + '$'), order, out, probe: lits.reduce((a, b) => b.length > a.length ? b : a, ''), w: letters };
}
// Returns [text, whole]: whole says that every part of it was found (a name or a number in a hole counts as found)
function look(s, depth) {
  const hit = cache.get(s); if (hit) return hit; let r = find(s, depth); if (depth === 0) { if (cache.size > 8000) cache.clear(); cache.set(s, r); } return r;
}
function find(s, depth) {
  const x = T.get(s); if (x) return [x, true];
  if (!/[A-Za-z]/.test(s)) return [s, true];   // a number, a symbol, or text that is not English
  for (const p of P) { if (!s.includes(p.probe)) continue; const m = p.re.exec(s); if (!m) continue; return [p.out.replace(/\{(\d+)\}/g, (_, i) => { const k = p.order.indexOf(+i); return k < 0 ? '' : depth < 3 ? inner(m[k + 1], depth + 1) : m[k + 1]; }), true]; }
  const end = /^([\s\S]*[^\s.!?:;…,])([.!?:;…,]+)$/.exec(s); if (end && depth < 3) { const r = find(end[1], depth + 1); if (r[1]) return [r[0] + end[2], true]; }   // the same text with a full stop or a comma after it
  if (depth < 2) {   // several sentences: each on its own
    const parts = s.split(/(?<=[.!?:;…])\s+/); if (parts.length > 1) { let n = 0; const o = parts.map(q => { const r = look2(q, depth + 1); if (r[1]) n++; return r[0]; }); if (n) return [o.join(' '), n === parts.length]; }
  }
  const words = s.split(/([A-Za-z]+)/); if (words.length <= 13 && words.every((w, i) => i % 2 === 0 || G.has(w))) return [words.map((w, i) => i % 2 ? G.get(w) : w).join(''), true];   // a date, a range of months, "9 am to 5 pm"
  return [s, false];
}
const look2 = (s, depth) => { const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s); if (!m[2]) return [s, true]; const r = find(m[2], depth); return [m[1] + r[0] + m[3], r[1]]; };
const inner = (s, depth) => look2(s, depth)[0];
// The translation of a text the page wrote, or the text itself where there is none. English in, English out while the page is in English.
export function tr(s) { return say(s).text; }
// The same with the verdict: { text, whole }. whole is false when some of it stayed English (the spoken guide then reads the English instead).
export function say(s) {
  if (lang === 'en' || s == null) return { text: s, whole: true }; const str = String(s), m = /^(\s*)([\s\S]*?)(\s*)$/.exec(str), core = m[2]; if (!core) return { text: str, whole: true };
  const r = look(core, 0); if (!r[1] && /[A-Za-z]{2}/.test(core)) missing.set(core, (missing.get(core) || 0) + 1); return { text: m[1] + r[0] + m[3], whole: r[1] };
}

// ---- the page ----
const TXT = new WeakMap(), ATT = new WeakMap(), ATTRS = ['aria-label', 'title', 'placeholder', 'alt', 'aria-valuetext', 'aria-description'];
const off = n => { for (let e = n.nodeType === 1 ? n : n.parentElement; e; e = e.parentElement) if (e.hasAttribute?.('data-notr') || /^(SCRIPT|STYLE|TEXTAREA|CODE|NOSCRIPT)$/.test(e.tagName)) return true; return false; };
function text(n) { const now = n.nodeValue, r = TXT.get(n), en = r && r.out === now ? r.en : now; if (r && r.out === now && r.lang === lang) return; const out = tr(en); TXT.set(n, { en, out, lang }); if (out !== now) n.nodeValue = out; }
function attr(e, a) { if (!e.hasAttribute(a)) return; const now = e.getAttribute(a); let R = ATT.get(e); if (!R) ATT.set(e, R = {}); const r = R[a], en = r && r.out === now ? r.en : now; if (r && r.out === now && r.lang === lang) return; const out = tr(en); R[a] = { en, out, lang }; if (out !== now) e.setAttribute(a, out); }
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
  P.sort((a, b) => b.w - a.w); cache = new Map(); }
// Resolves to the language now in force. A language whose table cannot be loaded leaves the page as it was and rejects.
export async function set(code) {
  if (!LANGS.some(l => l[0] === code)) code = 'en'; if (code === lang) return lang;
  if (code !== 'en') fill(await load(code));
  lang = code; cache = new Map(); missing.clear(); const d = document.documentElement; d.lang = code; d.classList.toggle('tr', code !== 'en');
  if (code !== 'en') watch(); if (watching) walk(document.body); for (const f of listeners) { try { f(code); } catch { /* a listener's own trouble */ } } return lang;
}
// Brings in the sentences of the typical models for the language in force. Resolves to whether they are there: a language may not have them yet, and the walk-through of a local sight then stays in English.
export async function models() { if (lang === 'en') return true; const code = lang, t = TABLES.get(code); if (!t?.gen) return false; if (t.parts.length > 1) return true;
  t.more ||= Promise.all([import('./lang/keys_gen.js'), import(`./lang/gen_${code}.js`)]).then(([k, m]) => { t.parts.push([k, m.default]); }); try { await t.more; } catch { t.more = null; return false; }
  if (lang === code) { fill(t); walk(document.body); } return true; }
// What the visitor's device asks for first, if it is one of the eleven
export const wanted = () => { const b = String(navigator.language || '').toLowerCase().split('-')[0]; return LANGS.some(l => l[0] === b) ? b : 'en'; };
if (typeof window !== 'undefined') window.I18N = { get lang() { return lang; }, set, tr, say, models, get missing() { return [...missing].sort((a, b) => b[1] - a[1]); }, LANGS };

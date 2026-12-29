// Collects every English text the page can show, for translation: the texts in the code and the data (string literals,
// template literals with their holes, strings put together with +) and the fixed text of index.html.
//   node tools/i18n_extract.mjs            writes data/i18n/src.json and prints what it found, part by part
// Needs the parsers acorn and acorn-walk where Node can find them, e.g.
//   npm i --prefix ~/.cache/bharat-tools acorn acorn-walk
//   export NODE_PATH="$(npm root -g):$HOME/.cache/bharat-tools/node_modules"
// src.json holds, for each part, a list of entries { en, kind, from }:
//   kind K   a whole text
//   kind KP  a text with holes, written {0} {1} ...; a hole stands for a name, a number or another text
//   kind KG  a short word (a month, a day, a unit) that may also be translated on its own inside a date or a range
// The parts follow how the page is used, so that the most visible text can be translated first:
//   ui      the controls, labels and messages of the page itself
//   places  the 171 headline places: names, descriptions, the stops of their walk-throughs
//   guide   what a visitor needs to know about them: fees, children, how to get there, visitor counts, climate
//   gen     the sentences of the typical models that local sights get (the packs in js/gen; what such a model is called,
//           its label, is on the sight's card too and so goes to ui)
// Text that is not the page's own never comes through here: a local sight's description, an answer from Claude.
// tools/i18n_build.mjs turns src.json and the translations in data/i18n/<language>.json into js/lang/*.js.
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let acorn, walk; try { acorn = require('acorn'); walk = require('acorn-walk'); } catch { console.error('acorn and acorn-walk are needed: see the top of this file'); process.exit(2); }
const PARTS = {
  ui: ['index.html', 'js/app.js', 'js/nearby.js', 'js/tour.js', 'js/walk.js', 'js/intro.js', 'js/trails.js', 'js/trip.js', 'js/crowd.js', 'js/pano.js', 'js/view3d.js', 'js/dom.js', 'js/map.js', 'js/sound.js', 'js/ask.js', 'js/trips.js', 'js/stats.js', 'js/scenes.js', 'js/gen/index.js', 'js/gen/common.js'],
  places: ['js/places.js', 'js/guides.js'],
  stops: ['js/guides_more.js', 'js/view_stops.js'],
  guide: ['js/guide.js', 'js/fees.js', 'js/kids.js', 'js/access.js', 'js/footfall.js', 'js/climate.js'],
  gen: fs.readdirSync(path.join(ROOT, 'js/gen')).filter(f => f.endsWith('.js') && !/^(index|common)\.js$/.test(f)).sort().map(f => 'js/gen/' + f),
};
// ---- what counts as text ----
const letters = s => (s.match(/[A-Za-z]/g) || []).length;
// Never text: addresses, colours, styles, selectors, ids, code, key names, file names, calendar lines, patterns, what is written for Claude
const noise = s => /^(https?:|assets\/|\.\/|\.\.\/|#[0-9a-f]{3,8}$)/.test(s) || /^[A-Z][a-zA-Z0-9]*$/.test(s) && /[a-z][A-Z]|\d/.test(s) || /^M ?-?\d/.test(s)
  || /^(rgba?|hsla?|translate|scale|rotate|calc|url|var)\(/.test(s) || /^\s*<\/?[a-z]/.test(s) || /^[a-z]{2,3}-[A-Z]{2}(-u-[a-z-]+)?$/.test(s) || /^[\w-]+(\.[\w-]+)+$/.test(s) && !/ /.test(s) || /^\d+(px|%|em|rem|ms|s)?( \d+(px|%)?)*$/.test(s) || /^(\d+ )?\d+px /.test(s) || /^[a-z]+(:[a-z-]+)+$/.test(s)
  || /\b(vec[234]|gl_[A-Z]|uniform |varying |attribute |#include|#ifdef|\bfloat [a-z]\w*\s*[=;(]|void main)/.test(s) || /^data:/.test(s) || PROMPT.test(s)
  || /[a-z]\|[a-z(]/.test(s) || /\(\?[:!=]/.test(s) || /\\[wbsd]/.test(s)                      // the source of a pattern
  || /^[a-z-]+:[^ ]*;?$/.test(s) || /^[a-z-]+:[^ ;]+;/.test(s) || /^\d{3} \{0\}px/.test(s) || /\.(jpe?g|png|webp|ics|json|txt|js)$/.test(s)   // styles, a canvas font, a file name
  || /^[A-Z-]{3,}[:;]/.test(s) || /^[A-Z]{2,}$/.test(s) || /^(Shift|Control|Alt|Meta|Enter|Escape|Tab|Backspace|Delete|Home|End|Space|PageUp|PageDown)$/.test(s)   // calendar file lines, tag names, key names
  || /^[^\s]*\/[^\s]*$/.test(s) || /^[.#][a-z][\w-]*([\[.#: >]|$)/.test(s) || /\[data-/.test(s)                       // a path or a time zone, a selector
  || /^[a-z0-9_.-]*$/.test(s.replace(/\{\d+\}/g, '')) && /[_\d.-]|\{\d+\}/.test(s)                                   // an id or a storage key, with or without a hole in it
  || /^\((pointer|hover|prefers|max-|min-|orientation)/.test(s) || /^M[\s{\d-]/.test(s) || /^(opacity|transform|background|color|width|height|margin|padding|border|display|visibility|transition)\b.*\d/.test(s)   // a media query, a drawn path, a style
  || /\?/.test(s) && !/[A-Z]/.test(s) || /^(none|auto|true|false|null|undefined)$/.test(s) || /^[#&?][\w-]+=/.test(s);                            // a pattern ("waterfalls?"), a keyword
// Text: something with a capital or with the punctuation of prose in it; a lowercase phrase with an everyday word in it; and a lowercase
// word or phrase that stands beside text in a choice (hi < 21 ? 'cool' : 'mild days, cold nights') or is listed in ALSO
function textish(s, sibling) { const b = s.replace(/\{\d+\}/g, ' x ').trim(); if (letters(b.replace(/\bx\b/g, '')) < 2) return false;
  if (/(^|[\s(“"'‘,.:;·–≈-])[A-Z][a-z]|^[A-Z]\b/.test(b)) return true; if (/[.,:;!?…()°%₹≈·]/.test(b) && /[a-z]{2}/.test(b)) return true;
  const w = b.split(/\s+/).filter(x => x !== 'x'), long = w.some(x => x.length >= 4); if (/\{\d+\}/.test(s)) return long || /^\{\d+\} (of|to|and|or|from) (\{\d+\}|\d+)$/.test(s.trim());   // with a hole in it: "{0} local sights", "{0} of {1}", but not "lm {0}"
  return sibling || (w.length >= 2 ? long && w.some(x => WORDS.has(x)) : ALSO.has(b)); }
// Lowercase single words that are shown as they are
const ALSO = new Set(['about', 'via', 'overnight', 'closed', 'free', 'estimate', 'today', 'tomorrow', 'now']);
const WORDS = new Set('a an the of to in on at by for from with and or not is are it its this that these those my your you we our as if so than then there here be been can may will was were has have had no any all more most few each one two some such per into out up down over under about after before between near around inside along within without through during until while when where what which who how why very much many both either only also still just now today'.split(' '));
// What js/ask.js sends to Claude is written for Claude, and stays in English
const PROMPT = /^(You are a careful local guide|Place: \{0\}|Kind of place:|Background shown on the map|Opening hours as listed|Entry fee as listed|Today is \{0\}|The visitor's question|Search the web for anything|You cannot search the web here|How to answer:|Plan a trip in India for the visitor|The visitor wrote|Places, one per line|Possible starting cities|Rules: |Reply with JSON only|Write the answer in)/;
const GLOSS = new Set(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'am', 'pm', 'to', 'and', 'or', 'lakh', 'crore', 'million', 'km', 'h', 'min', 'days', 'day', 'hours', 'hour', 'noon', 'midnight', 'January', 'February', 'March', 'April', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
const out = { ui: new Map(), places: new Map(), stops: new Map(), guide: new Map(), gen: new Map() }, seen = new Map();
function add(part, en, kind, from, force, sibling) { if (force) { en = en.trim(); if (!/[A-Za-z]{2}/.test(en) || /[|?\\]/.test(en)) return; } else if (!en.trim() || noise(en.trim()) || !textish(en, sibling)) return; en = en.trim();
  if (kind === 'KP' && !/\{\d+\}/.test(en)) kind = 'K'; const first = seen.get(kind + en); if (first) { if (!first.from.includes(from)) first.from.push(from); return; } const e = { en, kind, from: [from] }; seen.set(kind + en, e); out[part].set(kind + en, e); }
// ---- the code ----
// Every text an expression can be, so that each whole sentence is listed: a choice gives each of its branches, a + or a template
// joins its parts, a constant set to fixed text stands for that text, and anything else is a hole. A variant is a list of pieces:
// text, or HOLE. More than 12 sentences from one expression and it is left as a hole.
let DECL = new Map();   // the constants of the file being read: name → what they are set to (null where a name is declared more than once)
const HOLE = { hole: 1 }, MAXV = 12, isPlus = n => n.type === 'BinaryExpression' && n.operator === '+', flatPlus = n => isPlus(n) ? [...flatPlus(n.left), ...flatPlus(n.right)] : [n];
const sig = v => v.map(x => x === HOLE ? '\u0000' : x).join('\u0001'), uniq = V => { const seen = new Set(); return V.filter(v => !seen.has(sig(v)) && seen.add(sig(v))); }, whole = V => V.every(v => !v.includes(HOLE));
function cross(lists) { let V = [[]]; for (const L of lists) { if (V.length * L.length > MAXV) return null; V = V.flatMap(v => L.map(x => [...v, ...x])); } return uniq(V); }
function vary(n, deep = 0) { const hole = [[HOLE]]; if (!n) return hole;
  if (n.type === 'Identifier') { const d = DECL.get(n.name); if (!d || deep >= 2) return hole; const v = vary(d, deep + 1); return whole(v) ? v : hole; }
  if (n.type === 'Literal') return typeof n.value === 'string' ? [[n.value]] : hole;
  if (n.type === 'TemplateLiteral') return cross(n.quasis.flatMap((q, i) => i < n.expressions.length ? [[[q.value.cooked]], vary(n.expressions[i], deep)] : [[[q.value.cooked]]])) || hole;
  if (isPlus(n)) { const ops = flatPlus(n); return ops.some(o => o.type === 'Literal' && typeof o.value === 'string' || o.type === 'TemplateLiteral') ? cross(ops.map(o => vary(o, deep))) || hole : hole; }   // a sum of numbers is one hole
  if (n.type === 'ConditionalExpression') { const v = uniq([...vary(n.consequent, deep), ...vary(n.alternate, deep)]); return v.length <= MAXV ? v : hole; }
  if (n.type === 'LogicalExpression') { if (n.operator === '&&') { const v = vary(n.right, deep); return whole(v) ? uniq([...v, ['']]) : hole; } const v = uniq([...vary(n.left, deep), ...vary(n.right, deep)]); return v.length <= MAXV ? v : hole; }
  return hole; }
// pieces: fixed strings and expressions, in order → the sentences, holes numbered
function spell(pieces) { let V = [[]]; for (const p of pieces) { const L = typeof p === 'string' ? [[p]] : vary(p); V = V.length * L.length <= MAXV ? V.flatMap(v => L.map(x => [...v, ...x])) : V.map(v => [...v, HOLE]); }
  return [...new Set(V.map(v => { let k = 0; return v.map(x => x === HOLE ? `{${k++}}` : x).join(''); }))]; }
function code(part, file) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8'), ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module' });
  DECL = new Map(); walk.simple(ast, { VariableDeclaration(n) { for (const d of n.declarations) if (d.id.type === 'Identifier') DECL.set(d.id.name, DECL.has(d.id.name) || n.kind !== 'const' ? null : d.init); },
    Function(n) { for (const a of n.params) for (const id of a.type === 'Identifier' ? [a] : a.type === 'AssignmentPattern' && a.left.type === 'Identifier' ? [a.left] : []) DECL.set(id.name, null); } });
  const plus = n => n.type === 'BinaryExpression' && n.operator === '+', flat = n => plus(n) ? [...flat(n.left), ...flat(n.right)] : [n];
  const piecesOf = n => n.type === 'TemplateLiteral' ? n.quasis.flatMap((q, i) => i < n.expressions.length ? [q.value.cooked, n.expressions[i]] : [q.value.cooked]) : n.type === 'Literal' && typeof n.value === 'string' ? [n.value] : [n];
  // What a value is given to: climbs out of a ? b : c, a || b, `...${}` and a + b to the property or the assignment that takes it
  const taker = anc => { let i = anc.length - 2, child = anc[anc.length - 1]; while (i > 0) { const a = anc[i]; if (a.type === 'ConditionalExpression' ? a.test !== child : /^(LogicalExpression|TemplateLiteral|SequenceExpression|ParenthesizedExpression)$/.test(a.type) || plus(a)) { child = a; i--; } else break; } const p = anc[i]; if (!p) return '';
    if (p.type === 'Property' && !p.computed) return p.key.name || String(p.key.value ?? ''); if (p.type === 'AssignmentExpression' && p.left.type === 'MemberExpression' && !p.left.computed) return p.left.property.name || ''; return ''; };
  const NONTEXT = /^(class|className|id|role|for|htmlFor|href|rel|target|viewBox|d|style|cssText|font|inputmode|autocomplete|enterkeyhint|aria-controls|aria-labelledby|aria-live|aria-haspopup|xmlns|points|transform|lang|dir)$/;
  // The builders' own complaints (thrown, or passed to warn) are for whoever builds the page, not for a visitor
  const dev = anc => file.startsWith('js/gen/') && anc.some((a, i) => a.type === 'ThrowStatement' || (a.type === 'CallExpression' || a.type === 'NewExpression') && (a.callee.type === 'Identifier' && /^(warn|fail|Error|TypeError|RangeError)$/.test(a.callee.name) || a.callee.type === 'MemberExpression' && a.callee.object.name === 'console'));
  const inLabels = anc => anc.some(a => a.type === 'VariableDeclarator' && a.id.name === 'LABELS');
  // The other branches of the choice a value stands in: is one of them text?
  const branches = n => n.type === 'ConditionalExpression' ? [...branches(n.consequent), ...branches(n.alternate)] : n.type === 'LogicalExpression' ? [...branches(n.left), ...branches(n.right)] : [n];
  const beside = (n, anc) => { let i = anc.length - 2; while (i > 0 && /^(ConditionalExpression|LogicalExpression)$/.test(anc[i].type)) i--; const top = anc[i + 1]; if (!top || top === n) return false;
    return branches(top).some(x => x !== n && (x.type === 'Literal' && typeof x.value === 'string' && !noise(x.value) && textish(x.value, false) || x.type === 'TemplateLiteral' && textish(x.quasis.map(q => q.value.cooked).join(' x '), false))); };
  const skip = anc => NONTEXT.test(taker(anc)) || dev(anc), label = anc => file.startsWith('js/gen/') && (taker(anc) === 'label' || inLabels(anc));
  walk.ancestor(ast, {
    Literal(n, st, anc) { if (typeof n.value !== 'string') return; const p = anc[anc.length - 2]; if (!p) return; if (label(anc) && !(p.type === 'Property' && p.key === n)) { add('ui', n.value, 'K', file, true); return; } if (skip(anc)) return;
      if (/^(Import|Export)/.test(p.type) || p.type === 'Property' && p.key === n && !p.computed || p.type === 'MemberExpression' && p.property === n || p.type === 'BinaryExpression' && /^[!=]==?$|^in$/.test(p.operator) || p.type === 'SwitchCase' || plus(p)) return;
      if (p.type === 'CallExpression' && p.callee.type === 'MemberExpression' && /^(getElementById|querySelector|querySelectorAll|getAttribute|setAttribute|removeAttribute|hasAttribute|addEventListener|removeEventListener|add|remove|toggle|contains|matches|closest|get|set|has|includes|startsWith|endsWith|indexOf|split|join|getItem|setItem|createElement|test|replace|use)$/.test(p.callee.property?.name || '') && !(p.callee.property.name === 'join' || p.callee.property.name === 'set' && p.arguments[1] === n)) { if (!/ [a-z]+ /.test(n.value)) return; }
      if (file === 'js/places.js' && p.type === 'CallExpression' && p.callee.name === 'P' && p.arguments[1] === n && n.value.includes(',')) add(part, n.value.replace(/,.*/, ''), 'K', file, true);   // lists show "City Palace" for "City Palace, Udaipur"
      add(part, n.value, GLOSS.has(n.value) ? 'KG' : 'K', file, false, beside(n, anc) || p.type === 'Property' && p.value === n && (p.key.name || p.key.value) === 'kind' && / /.test(n.value)); },
    TemplateLiteral(n, st, anc) { const p = anc[anc.length - 2]; if (p && (p.type === 'TaggedTemplateExpression' || plus(p)) || skip(anc)) return; for (const s of spell(piecesOf(n))) add(part, s, 'KP', file); },
    BinaryExpression(n, st, anc) { if (!plus(n)) return; const p = anc[anc.length - 2]; if (p && plus(p) || skip(anc)) return; const ops = flat(n); if (!ops.some(o => o.type === 'Literal' && typeof o.value === 'string' && /[A-Za-z]{2}/.test(o.value) || o.type === 'TemplateLiteral')) return; for (const s of spell(ops.flatMap(piecesOf))) add(part, s, 'KP', file); },
  });
}
// ---- index.html: its text and its labels ----
function html(part, file) {
  let s = fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, ' ');
  for (const m of s.matchAll(/\b(?:aria-label|title|placeholder|alt|aria-description)="([^"]+)"/g)) add(part, decode(m[1]), 'K', file);
  // the text between tags; inline tags (b, i, em, strong, span, a) keep a sentence in one piece only where the page shows it as one text, so each run of text is taken on its own
  for (const m of s.matchAll(/>([^<>]+)</g)) add(part, decode(m[1]), GLOSS.has(m[1].trim()) ? 'KG' : 'K', file, false, /[A-Za-z]{3}/.test(m[1]) && !/^[\s\W]*[a-z-]+[\s\W]*$/.test(m[1]) || ALSO.has(m[1].trim()));
}
const decode = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, '\u00a0').replace(/&deg;/g, '°').replace(/&hellip;/g, '…').replace(/&middot;/g, '·').replace(/&rarr;/g, '→').replace(/&times;/g, '×').replace(/&ndash;/g, '–').replace(/&mdash;/g, '\u2014').replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&#x([0-9a-f]+);/gi, (_, d) => String.fromCodePoint(parseInt(d, 16))).replace(/\s+/g, ' ');
for (const [part, files] of Object.entries(PARTS)) for (const f of files) { if (!fs.existsSync(path.join(ROOT, f))) continue; try { f.endsWith('.html') ? html(part, f) : code(part, f); } catch (e) { console.error(`${f}: ${e.message}`); process.exitCode = 1; } }
// the towns a trip can start from (js/cities.js, a list of rows)
for (const [n] of (await import('../js/cities.js')).CITY_LIST) add('ui', n, 'K', 'js/cities.js', true);
for (const w of GLOSS) if (!seen.has('KG' + w) && !seen.has('K' + w)) { const e = { en: w, kind: 'KG', from: ['dates and units'] }; seen.set('KG' + w, e); out.ui.set('KG' + w, e); }
// clock times that the code writes into a longer text ("About 300 people here at 9:00 am"): the word order of "at" differs by language, so they are texts of their own
for (const w of ['at {0} am', 'at {0} pm', 'at noon', 'at midnight', '{0} lakh', '{0} crore', '{0} season', 'From Wikivoyage:', 'From Wikidata:', 'From Wikivoyage or Wikidata:']) if (!seen.has('KP' + w) && !seen.has('K' + w)) { const e = { en: w, kind: /\{/.test(w) ? 'KP' : 'K', from: ['dates and units'] }; seen.set(e.kind + w, e); out.ui.set(e.kind + w, e); }
// words the packs pick from a table while a model is built, so the code never shows them as whole texts: names of models, animals, things
for (const w of ['ancient carved rock', 'stone arch bridge', 'suspension footbridge', 'steel truss bridge', 'cable-stayed bridge', 'arched aqueduct', 'megalithic stone bridge', 'sea bridge', 'footbridge', 'causeway', 'flyover', 'public aquarium', 'reptile park', 'butterfly park', 'painted rock shelter', 'rock formation', 'victory tower',
  'deer', 'elephants', 'rhinos', 'tiger', 'lions', 'camels', 'Stone images', 'Stone figures', 'A dargah, in Kashmir often called a ziarat, is the shrine built over the grave of a Sufi saint.']) if (![...seen.keys()].some(k => k.slice(1) === w || k.slice(2) === w)) { const e = { en: w, kind: 'K', from: ['js/gen (names of models, animals, things)'] }; seen.set('K' + w, e); out.gen.set('K' + w, e); }
// The sentences of the typical models come in every combination the code can join ("A. B." and "A. C." and "A."), which would have
// each sentence translated many times over. The page looks a paragraph up sentence by sentence (js/i18n.js), so here every paragraph
// is cut into its sentences and each sentence is kept once, in the order in which the paragraphs hold them.
{ const cut = s => s.replace(/(^|[.!?…])\s*\{\d+\}\s*(?=[A-Z])/g, '$1 ').replace(/([.!?…])\s*\{\d+\}$/, '$1') /* a hole that stands for a whole sentence before or after */.split(/(?<=[.!?…])\s+/).map(x => x.trim()).filter(Boolean), m = new Map();
  const renum = t => { const seen = []; return t.replace(/\{(\d+)\}/g, (_, d) => { let i = seen.indexOf(d); if (i < 0) i = seen.push(d) - 1; return `{${i}}`; }); };
  for (const e of out.gen.values()) { const P = e.kind === 'KG' ? [e.en] : cut(e.en); for (let t of P.length ? P : [e.en]) { { t = renum(t); if (!/[A-Za-z]{2}/.test(t.replace(/\{\d+\}/g, ''))) continue; /* a hole that stood for a whole sentence */ }
      const kind = e.kind === 'KG' ? 'KG' : /\{\d+\}/.test(t) ? 'KP' : 'K', k = kind + t, o = m.get(k); if (o) { for (const f of e.from) if (!o.from.includes(f)) o.from.push(f); } else m.set(k, { ...e, en: t, kind, from: [...e.from] }); } }
  out.gen = m; }
const words = s => s.replace(/\{\d+\}/g, ' ').split(/\s+/).filter(w => /[A-Za-z]/.test(w)).length, res = { parts: {} };
for (const [part, m] of Object.entries(out)) { const L = [...m.values()]; res.parts[part] = L; console.log(`${part.padEnd(7)} ${String(L.length).padStart(5)} texts  ${String(L.reduce((s, e) => s + words(e.en), 0)).padStart(6)} words  (${L.filter(e => e.kind === 'KP').length} with holes)`); }
fs.mkdirSync(path.join(ROOT, 'data/i18n'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'data/i18n/src.json'), JSON.stringify(res, null, 0).replace(/\},\{/g, '},\n{') + '\n');

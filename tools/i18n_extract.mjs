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
//   places  the 121 headline places: names, descriptions, the stops of their walk-throughs
//   guide   what a visitor needs to know about them: fees, children, how to get there, visitor counts, climate
//   gen     the sentences of the typical models that local sights get (js/gen)
// Text that is not the page's own never comes through here: a local sight's description, an answer from Claude.
// tools/i18n_build.mjs turns src.json and the translations in data/i18n/<language>.json into js/lang/*.js.
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let acorn, walk; try { acorn = require('acorn'); walk = require('acorn-walk'); } catch { console.error('acorn and acorn-walk are needed: see the top of this file'); process.exit(2); }
const PARTS = {
  ui: ['index.html', 'js/app.js', 'js/nearby.js', 'js/tour.js', 'js/walk.js', 'js/intro.js', 'js/trails.js', 'js/trip.js', 'js/crowd.js', 'js/pano.js', 'js/dom.js', 'js/map.js', 'js/sound.js', 'js/ask.js', 'js/i18n.js', 'js/scenes.js'],
  places: ['js/places.js'],
  guide: ['js/guide.js', 'js/fees.js', 'js/kids.js', 'js/access.js', 'js/footfall.js', 'js/climate.js'],
  gen: fs.readdirSync(path.join(ROOT, 'js/gen')).filter(f => f.endsWith('.js')).sort().map(f => 'js/gen/' + f),
};
// ---- what counts as text ----
const letters = s => (s.match(/[A-Za-z]/g) || []).length;
const isText = s => /[A-Za-z]{2,}/.test(s) && (/[A-Za-z]{2,}[ ,.:;!?…’'-]+[A-Za-z]/.test(s.trim()) || /^[\s,.:;(]*[A-Z][a-z]{2,}[\s,.:;!?…)]*$/.test(s) || /^[ ,.:;]+[a-z]{2,}/.test(s) || /[a-z]{2,}[ ,.:;]+$/.test(s));
const notText = s => /^[a-z0-9_.#:\-\/\[\]=>"'(), *+~^$|]*$/.test(s) && !/ [a-z]{3,} [a-z]{3,}/.test(s) || /^(https?:|assets\/|\.\/|\.\.\/|#[0-9a-f]{3,8}$)/.test(s) || /^[A-Z][a-zA-Z0-9]*$/.test(s) && /[a-z][A-Z]|\d/.test(s) || /^M ?-?\d/.test(s)
  || /^(rgba?|hsla?|translate|scale|rotate|calc|url|var)\(/.test(s) || /^\s*<\/?[a-z]/.test(s) || /^[a-z]{2,3}-[A-Z]{2}(-u-[a-z-]+)?$/.test(s) || /^[\w-]+(\.[\w-]+)+$/.test(s) && !/ /.test(s) || /^\d+(px|%|em|rem|ms|s)?( \d+(px|%)?)*$/.test(s) || /^(\d+ )?\d+px /.test(s) || /^[a-z]+(:[a-z-]+)+$/.test(s)
  || /\b(vec[234]|gl_[A-Z]|uniform |varying |attribute |#include|#ifdef|float |void main)/.test(s) || /^data:/.test(s) || PROMPT.test(s);
// What js/ask.js sends to Claude is written for Claude, and stays in English
const PROMPT = /^(You are a careful local guide|Place: \{0\}|Kind of place:|Background shown on the map|Opening hours as listed|Entry fee as listed|Today is \{0\}|The visitor's question|Search the web for anything|You cannot search the web here|How to answer:|Plan a trip in India for the visitor|The visitor wrote|Places, one per line|Possible starting cities|Rules: |Reply with JSON only)/;
const GLOSS = new Set(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'am', 'pm', 'to', 'and', 'or', 'km', 'h', 'min', 'days', 'day', 'hours', 'hour', 'noon', 'midnight', 'January', 'February', 'March', 'April', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
const out = { ui: new Map(), places: new Map(), guide: new Map(), gen: new Map() }, seen = new Map();
function add(part, en, kind, from) { if (kind === 'KP' && /^[a-z#.:\-_ ]*$/.test(en.replace(/\{\d+\}/g, '').trim()) && !/[a-z]{3,} [a-z]{3,}/.test(en)) return; if (!en.trim() || !isText(en.replace(/\{\d+\}/g, ' x ')) || notText(en) || letters(en.replace(/\{\d+\}/g, '')) < 2) return; en = en.trim();
  if (kind === 'KP' && !/\{\d+\}/.test(en)) kind = 'K'; const first = seen.get(kind + en); if (first) { if (!first.from.includes(from)) first.from.push(from); return; } const e = { en, kind, from: [from] }; seen.set(kind + en, e); out[part].set(kind + en, e); }
// ---- the code ----
// The values a hole can take when the code picks between fixed texts (n > 1 ? 's' : ''), so that each whole sentence is listed; null when it can be anything
function fixed(n) { if (!n) return null; if (n.type === 'Literal' && typeof n.value === 'string') return [n.value]; if (n.type === 'TemplateLiteral' && !n.expressions.length) return [n.quasis[0].value.cooked];
  if (n.type === 'ConditionalExpression') { const a = fixed(n.consequent), b = fixed(n.alternate); return a && b ? [...a, ...b] : null; } if (n.type === 'LogicalExpression' && n.operator === '&&') { const b = fixed(n.right); return b ? [...b, ''] : null; }
  if (n.type === 'LogicalExpression' && n.operator === '||') { const a = fixed(n.left), b = fixed(n.right); return a && b ? [...a, ...b] : null; } return null; }
// pieces: fixed strings and holes, in order. Every choice between fixed texts is written out (up to 12 sentences), every other hole numbered.
function spell(pieces) { let V = [['', 0]]; for (const p of pieces) { if (typeof p === 'string') V = V.map(([s, k]) => [s + p, k]); else { const f = fixed(p); if (f && V.length * f.length <= 12) V = V.flatMap(([s, k]) => [...new Set(f)].map(x => [s + x, k])); else V = V.map(([s, k]) => [s + `{${k}}`, k + 1]); } } return [...new Set(V.map(v => v[0]))]; }
function code(part, file) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8'), ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module' });
  const plus = n => n.type === 'BinaryExpression' && n.operator === '+', flat = n => plus(n) ? [...flat(n.left), ...flat(n.right)] : [n];
  const piecesOf = n => n.type === 'TemplateLiteral' ? n.quasis.flatMap((q, i) => i < n.expressions.length ? [q.value.cooked, n.expressions[i]] : [q.value.cooked]) : n.type === 'Literal' && typeof n.value === 'string' ? [n.value] : [n];
  walk.ancestor(ast, {
    Literal(n, st, anc) { if (typeof n.value !== 'string') return; const p = anc[anc.length - 2]; if (!p) return;
      if (/^(Import|Export)/.test(p.type) || p.type === 'Property' && p.key === n && !p.computed || p.type === 'MemberExpression' && p.property === n || p.type === 'BinaryExpression' && /^[!=]==?$|^in$/.test(p.operator) || p.type === 'SwitchCase' || plus(p)) return;
      if (p.type === 'CallExpression' && p.callee.type === 'MemberExpression' && /^(getElementById|querySelector|querySelectorAll|getAttribute|setAttribute|removeAttribute|hasAttribute|addEventListener|removeEventListener|add|remove|toggle|contains|matches|closest|get|set|has|includes|startsWith|endsWith|indexOf|split|join|getItem|setItem|createElement|test|replace|use)$/.test(p.callee.property?.name || '') && !(p.callee.property.name === 'join' || p.callee.property.name === 'set' && p.arguments[1] === n)) { if (!/ [a-z]+ /.test(n.value)) return; }
      add(part, n.value, GLOSS.has(n.value) ? 'KG' : 'K', file); },
    TemplateLiteral(n, st, anc) { const p = anc[anc.length - 2]; if (p && (p.type === 'TaggedTemplateExpression' || plus(p))) return; for (const s of spell(piecesOf(n))) add(part, s, 'KP', file); },
    BinaryExpression(n, st, anc) { if (!plus(n)) return; const p = anc[anc.length - 2]; if (p && plus(p)) return; const ops = flat(n); if (!ops.some(o => o.type === 'Literal' && typeof o.value === 'string' && /[A-Za-z]{2}/.test(o.value) || o.type === 'TemplateLiteral')) return; for (const s of spell(ops.flatMap(piecesOf))) add(part, s, 'KP', file); },
  });
}
// ---- index.html: its text and its labels ----
function html(part, file) {
  let s = fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, ' ');
  for (const m of s.matchAll(/\b(?:aria-label|title|placeholder|alt|aria-description)="([^"]+)"/g)) add(part, decode(m[1]), 'K', file);
  // the text between tags; inline tags (b, i, em, strong, span, a) keep a sentence in one piece only where the page shows it as one text, so each run of text is taken on its own
  for (const m of s.matchAll(/>([^<>]+)</g)) add(part, decode(m[1]), GLOSS.has(m[1].trim()) ? 'KG' : 'K', file);
}
const decode = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, '\u00a0').replace(/&deg;/g, '°').replace(/&hellip;/g, '…').replace(/&middot;/g, '·').replace(/&rarr;/g, '→').replace(/&times;/g, '×').replace(/&ndash;/g, '–').replace(/&mdash;/g, '\u2014').replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&#x([0-9a-f]+);/gi, (_, d) => String.fromCodePoint(parseInt(d, 16))).replace(/\s+/g, ' ');
for (const [part, files] of Object.entries(PARTS)) for (const f of files) { if (!fs.existsSync(path.join(ROOT, f))) continue; try { f.endsWith('.html') ? html(part, f) : code(part, f); } catch (e) { console.error(`${f}: ${e.message}`); process.exitCode = 1; } }
for (const w of GLOSS) if (!seen.has('KG' + w)) { const e = { en: w, kind: 'KG', from: ['dates and units'] }; seen.set('KG' + w, e); out.ui.set('KG' + w, e); }
const words = s => s.replace(/\{\d+\}/g, ' ').split(/\s+/).filter(w => /[A-Za-z]/.test(w)).length, res = { parts: {} };
for (const [part, m] of Object.entries(out)) { const L = [...m.values()]; res.parts[part] = L; console.log(`${part.padEnd(7)} ${String(L.length).padStart(5)} texts  ${String(L.reduce((s, e) => s + words(e.en), 0)).padStart(6)} words  (${L.filter(e => e.kind === 'KP').length} with holes)`); }
fs.mkdirSync(path.join(ROOT, 'data/i18n'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'data/i18n/src.json'), JSON.stringify(res, null, 0).replace(/\},\{/g, '},\n{') + '\n');

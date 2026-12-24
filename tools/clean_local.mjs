// Clean js/local.js after tools/bake_local.py has written it. Run from the project folder:  node tools/clean_local.mjs
// The rows are volunteer-written text (Wikivoyage, Wikidata). Before the map was published every row was read once, and
// data/local_review.json records what that reading decided: rows to leave out (businesses, places outside India or
// closed to visitors, pins in the wrong place, things that are not places) and words to cut (contact details, adverts,
// rude or loaded wording, garbled text). This tool applies those decisions and a few general rules. It is safe to run
// twice. After a new bake the decisions still apply to the rows they name; new rows have not been read by anyone.
import fs from 'fs';
const root = new URL('..', import.meta.url).pathname, file = root + 'js/local.js';
const { LOCAL, LOCAL_META } = await import(file + '?t=' + Date.now());
const R = JSON.parse(fs.readFileSync(root + 'data/local_review.json', 'utf8'));
const NAME = 0, LAT = 1, LON = 2, DESC = 5, WV = 6, Q = 7, HOURS = 9, PRICE = 10, IMG = 11, FIELD = { desc: DESC, hours: HOURS, price: PRICE, img: IMG };
const key = r => `${r[Q]}|${r[NAME]}|${r[LAT]}|${r[LON]}`;
const tidy = s => s.replace(/\s{2,}/g, ' ').replace(/\s+([.,;:!?…])/g, '$1').replace(/\(\s*\)/g, '').replace(/([.,;:])[.,;:]+/g, '$1').replace(/^[\s.,;:|–-]+/, '').replace(/[\s,;:(|–-]+$/, '').trim();
const cap = s => s.replace(/^[a-z]/, c => c.toUpperCase());
const drop = new Map(R.drop.map(d => [d.k, d.why])), by = new Map(LOCAL.map(r => [key(r), r]));
let nDrop = 0, nEdit = 0, nRule = 0, missing = 0; const touched = new Set();
for (const e of R.edit) { const r = by.get(e.k); if (!r || drop.has(e.k)) continue; const f = FIELD[e.f]; if (!r[f].includes(e.a)) { missing++; continue; } r[f] = r[f].replace(e.a, e.b); touched.add(r); nEdit++; }
for (const b of R.blank) { const r = by.get(b.k); if (!r || drop.has(b.k) || !r[FIELD[b.f]]) continue; r[FIELD[b.f]] = ''; touched.add(r); nEdit++; }
for (const s of R.swapHoursPrice) { const r = by.get(s.k); if (!r || /\d\s*[AP]M|\d:\d\d/i.test(r[HOURS]) || !/\d\s*[AP]M|\d:\d\d/i.test(r[PRICE])) continue; [r[HOURS], r[PRICE]] = [r[PRICE], r[HOURS]]; nEdit++; }
const PICT = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, phones = [];
const rows = LOCAL.filter(r => { if (drop.has(key(r))) { nDrop++; return false; } return true; });
for (const r of rows) { const before = [r[DESC], r[HOURS], r[PRICE]].join('\u0001');
  for (const f of [DESC, HOURS, PRICE]) r[f] = r[f].replace(PICT, '').replace(/\[\d{1,3}\]/g, '');
  r[DESC] = r[DESC].replace(/^\d{1,3}\.\s+(?=[A-Z"“(])/, '');
  if (/^\d{1,3}\.?$/.test(r[DESC].trim()) || /^(human settlement|geographical object)( in india)?\.?$/i.test(r[DESC].trim()) || (r[DESC] && !/[A-Za-z]{2}/.test(r[DESC]))) r[DESC] = '';
  const after = [r[DESC], r[HOURS], r[PRICE]].join('\u0001'); if (after !== before) { nRule++; touched.add(r); }
  if (touched.has(r)) { r[DESC] = cap(tidy(r[DESC])); r[HOURS] = tidy(r[HOURS]); r[PRICE] = tidy(r[PRICE]); if ((r[DESC].match(/[A-Za-z]/g) || []).length < 3) r[DESC] = ''; }
  const t = [r[DESC], r[HOURS], r[PRICE]].join(' ').replace(/\d{1,2}[:.]\d{2}/g, '').replace(/\b(1[0-9]|20)\d{2}\b/g, ''); if (/\+?\d[\d\s().-]{7,}\d/.test(t) && /phone|call|contact|whatsapp|mobile|tel\b/i.test(t)) phones.push(r[NAME]); }
const src = fs.readFileSync(file, 'utf8'), head = src.slice(0, src.indexOf('export const LOCAL_META')).split('\n').filter(l => l.startsWith('//') && !l.startsWith('// Cleaned by'));
head.splice(2, 0, '// Cleaned by tools/clean_local.mjs with the decisions in data/local_review.json (every row was read once before publishing).');
const meta = { ...LOCAL_META, count: rows.length, wikivoyage: rows.filter(r => r[WV]).length, wikidataOnly: rows.filter(r => !r[WV]).length };
meta.incomplete = (LOCAL_META.incomplete || []).map(s => s.replace(/\. Fewest places:.*$/, ''));
meta.review = { read: '2026-12-24', leftOut: (LOCAL_META.review?.leftOut || 0) + nDrop, textTrimmed: (LOCAL_META.review?.textTrimmed || 0) + touched.size, notChecked: 'opening times, tickets, permits and whether each place is open to visitors' };
const js = v => JSON.stringify(v).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
fs.writeFileSync(file, head.join('\n') + '\nexport const LOCAL_META = ' + JSON.stringify(meta) + ';\nexport const LOCAL = [\n' + rows.map(js).join(',\n') + '\n];\n');
console.log(`rows ${LOCAL.length} -> ${rows.length} | left out ${nDrop} | review edits applied ${nEdit} (phrases not found: ${missing}) | rows changed by general rules ${nRule} | rows with trimmed text ${touched.size}`);
if (phones.length) console.log('CHECK: these rows still look like they hold a phone number:', phones.join('; '));

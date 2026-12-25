// Clean js/local.js after tools/bake_local.py has written it. Run from the project folder:  node tools/clean_local.mjs
// To clean a file somewhere else (a bake written with --out), give its path:  node tools/clean_local.mjs <path to local.js>
// The rows are volunteer-written text (Wikivoyage, Wikidata). Before the map was published every row was read once, and
// data/local_review.json records what that reading decided: rows to leave out (businesses, places outside India or
// closed to visitors, pins in the wrong place, things that are not places) and words to cut (contact details, adverts,
// rude or loaded wording, garbled text). This tool applies those decisions and a few general rules. It is safe to run
// twice. After a new bake the decisions still apply to the rows they name; new rows have not been read by anyone.
// Besides text ("edit", "blank") a decision can correct a row's kind ("kind": [{k, to, why}]) or its name (an edit with f "name").
// General rules also put names into plain English letters: underscores become spaces, catalogue codes in front of a name go,
// and the scholarly transliteration letters of the gazetteer names (a with a bar, t with a dot ...) become plain letters.
// Decisions are keyed "wikidata id|name|lat|lon". A row read when it had no Wikidata id (0) may be given one by a later,
// wider bake: its decision still applies as long as no other row has that name at that spot.
// A --wide file has two more columns, at (13) and from (14: "v" the description is a Wikivoyage listing's, "d" the
// Wikidata item's, "" there is none). Both pass through as they are; from is set to "" where this tool blanks a description.
// A file from "bake_local.py --wide" holds many rows nobody has read. Its header and LOCAL_META.review say so until
// data/local_review.json carries "wideRead": "<date>", to be added once those rows have been read and decided on.
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
const root = new URL('..', import.meta.url).pathname, file = process.argv[2] ? path.resolve(process.argv[2]) : root + 'js/local.js';
const { LOCAL, LOCAL_META } = await import(pathToFileURL(file).href + '?t=' + Date.now());
const R = JSON.parse(fs.readFileSync(root + 'data/local_review.json', 'utf8'));
const NAME = 0, LAT = 1, LON = 2, KIND = 3, DESC = 5, WV = 6, Q = 7, HOURS = 9, PRICE = 10, IMG = 11, AT = 13, FIELD = { name: NAME, desc: DESC, hours: HOURS, price: PRICE, img: IMG };
const KINDS = new Set(['worship', 'monument', 'museum', 'water', 'nature', 'wild', 'fun', 'beach', 'view', 'other']); R.kind = R.kind || [];
const key = r => `${r[Q]}|${r[NAME]}|${r[LAT]}|${r[LON]}`;
const tidy = s => s.replace(/\s{2,}/g, ' ').replace(/\s+([.,;:!?…])/g, '$1').replace(/\(\s*\)/g, '').replace(/([.,;:])[.,;:]+/g, '$1').replace(/^[\s.,;:|–-]+/, '').replace(/[\s,;:(|–-]+$/, '').trim();
const cap = s => s.replace(/^[a-z]/, c => c.toUpperCase());
const K = new Set([...R.drop, ...R.edit, ...R.blank, ...R.swapHoursPrice, ...R.kind].map(d => d.k)), exact = new Set(LOCAL.map(key));
const spot = r => `${r[NAME]}|${r[LAT]}|${r[LON]}`, nSpot = new Map(); for (const r of LOCAL) nSpot.set(spot(r), (nSpot.get(spot(r)) || 0) + 1);
const dkey = r => { const k = key(r), k0 = '0|' + spot(r); return !K.has(k) && r[Q] && K.has(k0) && !exact.has(k0) && nSpot.get(spot(r)) === 1 ? k0 : k; };   // the key its decisions are filed under
const carried = LOCAL.filter(r => dkey(r) !== key(r)).length;
const drop = new Map(R.drop.map(d => [d.k, d.why])), by = new Map(LOCAL.map(r => [dkey(r), r]));
let nDrop = 0, nEdit = 0, nRule = 0, nKind = 0, nName = 0, missing = 0; const touched = new Set(), named = new Set();
for (const e of R.edit) { const r = by.get(e.k); if (!r || drop.has(e.k)) continue; const f = FIELD[e.f]; if (!r[f].includes(e.a)) { missing++; continue; } r[f] = r[f].replace(e.a, e.b); if (f === NAME) named.add(r); else touched.add(r); nEdit++; }
for (const b of R.blank) { const r = by.get(b.k); if (!r || drop.has(b.k) || !r[FIELD[b.f]]) continue; r[FIELD[b.f]] = ''; touched.add(r); nEdit++; }
for (const s of R.swapHoursPrice) { const r = by.get(s.k); if (!r || /\d\s*[AP]M|\d:\d\d/i.test(r[HOURS]) || !/\d\s*[AP]M|\d:\d\d/i.test(r[PRICE])) continue; [r[HOURS], r[PRICE]] = [r[PRICE], r[HOURS]]; nEdit++; }
for (const c of R.kind) { const r = by.get(c.k); if (!r || drop.has(c.k) || !KINDS.has(c.to) || r[KIND] === c.to) continue; r[KIND] = c.to; nKind++; }
// names in plain English letters (see the top of this file)
const PLAIN = { 'ā': 'a', 'ī': 'i', 'ū': 'u', 'ē': 'e', 'ō': 'o', 'ṛ': 'ri', 'ṝ': 'ri', 'ḷ': 'l', 'ṅ': 'n', 'ṭ': 't', 'ḍ': 'd', 'ṇ': 'n', 'ś': 'sh', 'ṣ': 'sh', 'ṃ': 'm', 'ṁ': 'm', 'ḥ': 'h',
  'Ā': 'A', 'Ī': 'I', 'Ū': 'U', 'Ē': 'E', 'Ō': 'O', 'Ṛ': 'Ri', 'Ḷ': 'L', 'Ṅ': 'N', 'Ṭ': 'T', 'Ḍ': 'D', 'Ṇ': 'N', 'Ś': 'Sh', 'Ṣ': 'Sh', 'Ṃ': 'M', 'Ḥ': 'H' }, PLAIN_RE = new RegExp('[' + Object.keys(PLAIN).join('') + ']', 'g');
const plainName = s => s.normalize('NFC').replace(PLAIN_RE, c => PLAIN[c]).replace(/_/g, ' ').replace(/^[A-Z]{3} \d{2,3} (?=[A-Z])/, '').replace(/ \/ [A-Z]{3} \d{2,3} (?=[A-Z])/g, ' and ').replace(/\s{2,}/g, ' ').trim();
const PICT = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, phones = [];
const rows = LOCAL.filter(r => { if (drop.has(dkey(r))) { nDrop++; return false; } return true; });
for (const r of rows) { const n = plainName(r[NAME]); if (n && n !== r[NAME]) { r[NAME] = n; nName++; }
  if (r[AT] && r[WV].includes('/') && r[AT] === r[WV].split('/').pop()) r[AT] = `${r[WV].split('/')[0]} (${r[AT]})`; }   // "South" says nothing: "Kolkata (South)"
for (const r of rows) { const before = [r[DESC], r[HOURS], r[PRICE]].join('\u0001');
  for (const f of [DESC, HOURS, PRICE]) r[f] = r[f].replace(PICT, '').replace(/\[\d{1,3}\]/g, '');
  r[DESC] = r[DESC].replace(/^\d{1,3}\.\s+(?=[A-Z"“(])/, '');
  if (/^\d{1,3}\.?$/.test(r[DESC].trim()) || /^(human settlement|geographical object)( in india)?\.?$/i.test(r[DESC].trim()) || (r[DESC] && !/[A-Za-z]{2}/.test(r[DESC]))) r[DESC] = '';
  const after = [r[DESC], r[HOURS], r[PRICE]].join('\u0001'); if (after !== before) { nRule++; touched.add(r); }
  if (touched.has(r)) { r[DESC] = cap(tidy(r[DESC])); r[HOURS] = tidy(r[HOURS]); r[PRICE] = tidy(r[PRICE]); if ((r[DESC].match(/[A-Za-z]/g) || []).length < 3) r[DESC] = ''; }
  if (r.length > 14 && !r[DESC]) r[14] = '';                 // --wide: no description, so nothing to say where it comes from
  const t = [r[DESC], r[HOURS], r[PRICE]].join(' ').replace(/\d{1,2}[:.]\d{2}/g, '').replace(/\b(1[0-9]|20)\d{2}\b/g, ''); if (/\+?\d[\d\s().-]{7,}\d/.test(t) && /phone|call|contact|whatsapp|mobile|tel\b/i.test(t)) phones.push(r[NAME]); }
const src = fs.readFileSync(file, 'utf8'), head = src.slice(0, src.indexOf('export const LOCAL_META')).split('\n').filter(l => l.startsWith('//') && !l.startsWith('// Cleaned by'));
const unread = !!LOCAL_META.wide && !R.wideRead;      // a --wide bake whose added rows have not been read yet
head.splice(2, 0, unread ? '// Cleaned by tools/clean_local.mjs with the decisions in data/local_review.json. They come from reading the plain build: the rows that --wide adds have NOT been read by anyone yet.'
  : '// Cleaned by tools/clean_local.mjs with the decisions in data/local_review.json (every row was read once before publishing).');
const meta = { ...LOCAL_META, count: rows.length, wikivoyage: rows.filter(r => r[WV]).length, wikidataOnly: rows.filter(r => !r[WV]).length };
if ('atTown' in LOCAL_META) meta.atTown = rows.filter(r => r[13]).length;          // --wide: rows that stand at the point of their article
if ('noArticle' in LOCAL_META) meta.noArticle = rows.filter(r => !r[WV] && !r[8]).length;   // --wide: Wikidata rows without an English Wikipedia article
meta.incomplete = (LOCAL_META.incomplete || []).map(s => s.replace(/\. Fewest places:.*$/, ''));
meta.review = { read: '2026-12-24', leftOut: (LOCAL_META.review?.leftOut || 0) + nDrop, textTrimmed: (LOCAL_META.review?.textTrimmed || 0) + touched.size, notChecked: 'opening times, tickets, permits and whether each place is open to visitors' };
if (LOCAL_META.wide) Object.assign(meta.review, unread ? { notRead: 'the rows added by the --wide build' } : { wideRead: R.wideRead });
const js = v => JSON.stringify(v).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
fs.writeFileSync(file, head.join('\n') + '\nexport const LOCAL_META = ' + JSON.stringify(meta) + ';\nexport const LOCAL = [\n' + rows.map(js).join(',\n') + '\n];\n');
console.log(`rows ${LOCAL.length} -> ${rows.length} | left out ${nDrop} | review edits applied ${nEdit} (phrases not found: ${missing}) | kinds corrected ${nKind} | names put into plain letters ${nName} | rows changed by general rules ${nRule} | rows with trimmed text ${touched.size}`);
if (carried) console.log(`decisions carried over to ${carried} row(s) that have gained a Wikidata id since they were read`);
if (phones.length) console.log('CHECK: these rows still look like they hold a phone number:', phones.join('; '));

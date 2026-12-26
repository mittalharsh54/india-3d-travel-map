// The lines the guide speaks, for tools/bake_voice.py.   node tools/voice_units.mjs <out folder> [folder with spoken forms]
// Writes units.json: [{ h, part, en }] (h: the hash js/clips.js looks lines up by; part "head": the headline places, "gen": the typical models of local sights)
// and say_<language>.json: { h: "the text as it is to be spoken" } for English and for every language in data/i18n. Digits and Latin letters cannot be read by the
// voices, so numbers must be written out: for English that is done here in bake_voice.py, for the others the folder holds <language>.json = { english: "spoken form" }
// (data/i18n/spoken/). A line that still holds a digit or a Latin letter is left out and listed.
import fs from 'fs'; import { hash } from '../js/clips.js'; import { PLACES } from '../js/places.js';
const ROOT = new URL('..', import.meta.url).pathname, [out, spoken = ROOT + 'data/i18n/spoken'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const U = new Map(), add = (en, part) => { const h = hash(en); if (U.has(h)) { if (U.get(h).en !== en) throw new Error('two lines share a hash: ' + en); return; } U.set(h, { h, part, en }); };
for (const p of PLACES) { add(p.n, 'head'); add(p.d, 'head'); for (const s of p.see) { add(s[0], 'head'); add(s[1], 'head'); } }
for (const e of JSON.parse(fs.readFileSync(ROOT + 'data/i18n/src.json', 'utf8')).parts.gen) if (e.kind === 'K') add(e.en, 'gen');
const MORE = JSON.parse(fs.readFileSync(ROOT + 'data/voice_extra.json', 'utf8')).lines; for (const en in MORE) add(en, 'gen');   // sentences put together from templates
fs.writeFileSync(`${out}/units.json`, JSON.stringify([...U.values()])); console.log('lines', U.size, 'headline', [...U.values()].filter(u => u.part === 'head').length);
for (const f of fs.readdirSync(ROOT + 'data/i18n').filter(f => /^[a-z]{2}\.json$/.test(f))) { const l = f.slice(0, 2), T = JSON.parse(fs.readFileSync(ROOT + 'data/i18n/' + f, 'utf8')), sf = `${spoken}/${l}.json`, S = fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf, 'utf8')) : {}, o = {}; let left = 0;
  for (const u of U.values()) { const t = S[u.en] || T[u.en] || MORE[u.en]?.[l]; if (!t) continue; if (/[0-9A-Za-z]/.test(t)) { left++; continue; } o[u.h] = t; } fs.writeFileSync(`${out}/say_${l}.json`, JSON.stringify(o)); console.log(l, Object.keys(o).length, 'lines', left ? `(${left} left out: digits or Latin letters without a spoken form)` : ''); }

// Clean js/photos.js after tools/bake_photos.py has written it. Run from the project folder:  node tools/clean_photos.mjs
// The file holds text written by Wikimedia Commons uploaders. Its titles, captions and credits were read once before the
// map was published, and data/photo_review.json records what that reading decided. This tool leaves out the files that
// plainly do not show their place, reduces author credits to the author's name (no e-mail or web address, no requests to
// reusers) and replaces captions that are template or provenance text with the file's own name. Safe to run twice.
import fs from 'fs';
const root = new URL('..', import.meta.url).pathname, file = root + 'js/photos.js';
const { PHOTOS, PHOTO_CANDIDATES } = await import(file + '?t=' + Date.now());
const R = JSON.parse(fs.readFileSync(root + 'data/photo_review.json', 'utf8'));
const drop = new Set(R.drop.map(d => d.id + '|' + d.title)), plain = new Set(R.plainCaption.map(d => d.id + '|' + d.title));
const fromTitle = t => t.replace(/^File:/, '').replace(/\.\w{3,4}$/, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
export function author(s) {
  if (!s) return s; let a = s.replace(/\(\s*(talk|website|contribs?|contributions)\s*\)/gi, ' ');
  const m = a.match(/^This (?:picture|photo|image|file|work) (?:has been|was|is) (?:taken|created|made|uploaded) by (.+?)\s+\.(?:\s|$)/i); if (m) a = m[1];
  const fl = a.match(/^https?:\/\/(?:www\.)?flickr\.com\/(?:photos|people)\/([^/\s]+)\/?$/i); if (fl) a = fl[1] + ' (Flickr)';
  a = a.replace(/\b(contact|e-?mail)\b.*$/i, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/\S+@\S+/g, ' ').replace(/\bUser:/gi, '');
  return a.replace(/\s+/g, ' ').replace(/\s+([.,;:])/g, '$1').replace(/[\s.,;:]+$/, m => m.includes('…') ? m : '').trim() || null; }
function caption(id, x) { let c = x.cap || '';
  if (plain.has(id + '|' + x.title) || /^Wikidata has entry|Derivative work on the following/i.test(c)) return fromTitle(x.title);
  c = c.replace(/\s*(Camera|Object) location\b.*$/i, '').replace(/\s*View this and other nearby images.*$/i, '').replace(/https?:\/\/\S+/g, ' ').replace(/\S+@\S+/g, ' ').replace(/\s+/g, ' ').trim();
  return c.length < 8 ? fromTitle(x.title) : c; }
let nDrop = 0, nBy = 0, nCap = 0;
const fix = (id, list) => (list || []).filter(x => { if (drop.has(id + '|' + x.title)) { nDrop++; return false; } return true; }).map(x => { const by = author(x.by), cap = caption(id, x); if (by !== x.by) nBy++; if (cap !== (x.cap || '')) nCap++; return { ...x, by, cap }; });
const P = {}, C = {}; for (const id in PHOTOS) P[id] = { ...PHOTOS[id], pics: fix(id, PHOTOS[id].pics), pano: fix(id, PHOTOS[id].pano) };
for (const id in PHOTO_CANDIDATES) C[id] = { pics: fix(id, PHOTO_CANDIDATES[id].pics), pano: fix(id, PHOTO_CANDIDATES[id].pano) };
const src = fs.readFileSync(file, 'utf8'), head = src.slice(0, src.indexOf('export const PHOTOS')).split('\n').filter(l => l.startsWith('//') && !l.startsWith('// Cleaned by'));
head.push('// Cleaned by tools/clean_photos.mjs with the decisions in data/photo_review.json (titles, captions and credits were read once; the pictures were not looked at).');
const js = v => JSON.stringify(v).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'), rows = o => Object.entries(o).map(([k, v]) => `  ${js(k)}: ${js(v)},`).join('\n');
fs.writeFileSync(file, head.join('\n') + '\nexport const PHOTOS = {\n' + rows(P) + '\n};\nexport const PHOTO_CANDIDATES = {\n' + rows(C) + '\n};\n');
const all = Object.values(C).flatMap(v => [...v.pics, ...v.pano]), odd = all.filter(x => /@|https?:|www\.|e-?mail|contact|please/i.test([x.by, x.cap].join(' ')));
console.log(`left out ${nDrop} | credits tidied ${nBy} | captions replaced ${nCap} | candidates now ${Object.values(C).reduce((n, v) => n + v.pics.length, 0)} photographs and ${Object.values(C).reduce((n, v) => n + v.pano.length, 0)} 360° photographs`);
if (odd.length) console.log('CHECK these credits or captions by hand:\n' + odd.map(x => `  ${x.title} | ${x.by} | ${x.cap}`).join('\n'));

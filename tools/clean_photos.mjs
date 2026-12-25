// Clean js/photos.js after tools/bake_photos.py has written it. Run from the project folder:  node tools/clean_photos.mjs
// The file holds text written by Wikimedia Commons uploaders. Its titles, captions and credits were read once before the
// map was published, and data/photo_review.json records what that reading decided. This tool leaves out the files that
// plainly do not show their place, reduces author credits to the author's name (no e-mail or web address, no requests to
// reusers) and replaces captions that are template or provenance text with the file's own name. Safe to run twice.
// Since 2026-12-25 every bundled picture has also been LOOKED AT (see the note in data/photo_review.json): the titles in
// its "seen" list were looked at and kept. A bundled picture that is not in that list has not been looked at by anyone,
// so this tool holds it back from PHOTOS (it stays among the candidates), and it deletes picture files nothing refers to.
import fs from 'fs';
const root = new URL('..', import.meta.url).pathname, file = root + 'js/photos.js';
const { PHOTOS, PHOTO_CANDIDATES } = await import(file + '?t=' + Date.now());
const R = JSON.parse(fs.readFileSync(root + 'data/photo_review.json', 'utf8'));
const drop = new Set(R.drop.map(d => d.id + '|' + d.title)), plain = new Set(R.plainCaption.map(d => d.id + '|' + d.title)), seen = new Set(R.seen || []), own = new Map((R.caption || []).map(d => [d.id + '|' + d.title, d.cap])), changed = new Map((R.cover || []).map(d => [d.title, d.note])), byHand = new Map((R.credit || []).map(d => [d.title, d.by]));   // cover: 360° photographs whose lowest part tools/pano_cover.py covers; the note is shown with the credit
const neat = s => s.replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, '').replace(/\s+/g, ' ').replace(/\s+([,.;:!?)\]])/g, '$1').replace(/([(\[])\s+/g, '$1').trim();
// a file's own name as a caption, unless it is only a camera's number (DSC 0241, IMG 1234 and the like): then no caption
const fromTitle = t => { const s = neat(t.replace(/^File:/, '').replace(/\.\w{3,4}$/, '').replace(/_/g, ' ')); return /[A-Za-z]{4}/.test(s.replace(/\b(DSC[NF]?|IMG|PIC|P|DJI|GOPR|MVIMG|PANO|WP)\b/gi, '')) ? s : ''; };
export function author(s) {
  if (!s) return s; let a = s.replace(/^[^:]{3,90}\.(?:jpe?g|png|tiff?|gif)\s*:\s*/i, '').replace(/\s*;?\s*derivative work\s*(?:…|\.\.\.)?\s*$/i, '').replace(/\(\s*(talk|website|contribs?|contributions)\s*\)/gi, ' ');
  const m = a.match(/^This (?:picture|photo|image|file|work) (?:has been|was|is) (?:taken|created|made|uploaded) by (.+?)\s+\.(?:\s|$)/i); if (m) a = m[1];
  const fl = a.match(/^https?:\/\/(?:www\.)?flickr\.com\/(?:photos|people)\/([^/\s]+)\/?$/i); if (fl) a = fl[1] + ' (Flickr)';
  a = a.replace(/\b(contact|e-?mail)\b.*$/i, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/\S+@\S+/g, ' ').replace(/\bUser:/gi, '');
  return a.replace(/\s+/g, ' ').replace(/\s+([.,;:])/g, '$1').replace(/[\s.,;:]+$/, m => m.includes('…') ? m : '').trim() || null; }
function caption(id, x) { let c = x.cap || ''; if (own.has(id + '|' + x.title)) return own.get(id + '|' + x.title);
  if (plain.has(id + '|' + x.title) || /^Wikidata has entry|Derivative work on the following/i.test(c)) return fromTitle(x.title);
  c = c.replace(/\s*(Camera|Object) location\b.*$/i, '').replace(/\s*View this and other nearby images.*$/i, '').replace(/https?:\/\/\S+/g, ' ').replace(/\S+@\S+/g, ' ').replace(/\s+/g, ' ').trim();
  c = neat(c); return c.length < 8 ? fromTitle(x.title) : c; }
let nDrop = 0, nBy = 0, nCap = 0, nHeld = 0;
const fix = (id, list) => (list || []).filter(x => { if (drop.has(id + '|' + x.title)) { nDrop++; return false; } return true; }).map(x => { const by = byHand.get(x.title) ?? author(x.by), cap = caption(id, x); if (by !== x.by) nBy++; if (cap !== (x.cap || '')) nCap++; const o = { ...x, by, cap }; if (changed.has(x.title)) o.mod = changed.get(x.title); else delete o.mod; return o; });
const looked = list => list.filter(x => seen.has(x.title) || (nHeld++, false));
const P = {}, C = {}; for (const id in PHOTOS) P[id] = { ...PHOTOS[id], pics: looked(fix(id, PHOTOS[id].pics)), pano: looked(fix(id, PHOTOS[id].pano)) };
for (const id in PHOTO_CANDIDATES) C[id] = { pics: fix(id, PHOTO_CANDIDATES[id].pics), pano: fix(id, PHOTO_CANDIDATES[id].pano) };
const src = fs.readFileSync(file, 'utf8'), head = src.slice(0, src.indexOf('export const PHOTOS')).split('\n').filter(l => l.startsWith('//') && !l.startsWith('// Cleaned by'));
head.push('// Cleaned by tools/clean_photos.mjs with the decisions in data/photo_review.json (titles, captions and credits were read; every bundled picture was looked at).');
const js = v => JSON.stringify(v).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'), rows = o => Object.entries(o).map(([k, v]) => `  ${js(k)}: ${js(v)},`).join('\n');
fs.writeFileSync(file, head.join('\n') + '\nexport const PHOTOS = {\n' + rows(P) + '\n};\nexport const PHOTO_CANDIDATES = {\n' + rows(C) + '\n};\n');
const all = Object.values(C).flatMap(v => [...v.pics, ...v.pano]), odd = all.filter(x => /@|https?:|www\.|e-?mail|contact|please/i.test([x.by, x.cap].join(' ')));
const used = new Set(Object.values(P).flatMap(v => [...v.pics, ...v.pano]).map(x => x.f)); let nGone = 0;
for (const dir of ['assets/photos', 'assets/pano']) if (fs.existsSync(root + dir)) for (const n of fs.readdirSync(root + dir)) if (!used.has(dir + '/' + n)) { fs.unlinkSync(root + dir + '/' + n); nGone++; }
console.log(`left out ${nDrop} | held back because nobody has looked at them ${nHeld} | bundled now ${used.size} | unused files deleted ${nGone} | credits tidied ${nBy} | captions replaced ${nCap} | candidates now ${Object.values(C).reduce((n, v) => n + v.pics.length, 0)} photographs and ${Object.values(C).reduce((n, v) => n + v.pano.length, 0)} 360° photographs`);
if (odd.length) console.log('CHECK these credits or captions by hand:\n' + odd.map(x => `  ${x.title} | ${x.by} | ${x.cap}`).join('\n'));

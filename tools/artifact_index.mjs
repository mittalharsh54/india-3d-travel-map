// Writes the index.html for the hosted Claude artifact: the page without the parts between "site-only" marks
// (link preview, icons, install, the plain pages), which only work on the map's own web address.
//   node tools/artifact_index.mjs <output file>
import fs from 'fs';
const s = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/[ \t]*<!-- site-only[^]*?<!-- \/site-only -->\n?/g, '').replace(/((?:href|src)="(?:css|js)\/[^"?]+)\?v=\w+"/g, '$1"');
if (/site-only|\/places\/|manifest\.json/.test(s)) throw new Error('a site-only part is left');
fs.writeFileSync(process.argv[2], s);

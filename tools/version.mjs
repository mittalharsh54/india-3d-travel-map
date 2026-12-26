// Gives every script and style its own address per version, so a browser never mixes files of two versions of the map.
//   node tools/version.mjs          write index.html and version.txt (run before every commit that changes index.html, js/, css/ or vendor/)
//   node tools/version.mjs --check  only say whether they are up to date
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
const sha = b => crypto.createHash('sha256').update(b).digest('hex').slice(0, 10), files = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(d + '/' + e.name) : [d + '/' + e.name]);
const was = fs.readFileSync('index.html', 'utf8'), v = f => f + '?v=' + sha(fs.readFileSync(f));
const map = Object.fromEntries([...files('js'), ...files('vendor')].filter(f => /\.m?js$/.test(f) && f !== 'js/app.js').sort().map(f => ['./' + f, './' + v(f)]));
let t = was.replace(/(href="|src=")((?:css|js)\/[\w/-]+\.(?:css|js))(?:\?v=\w+)?"/g, (_, a, f) => `${a}${v(f)}"`)
  .replace(/<script type="importmap">.*?<\/script>/s, () => `<script type="importmap">${JSON.stringify({ imports: map })}</script>`).replace(/const V = '\w*'/, "const V = ''");
if (!t.includes('importmap') || !t.includes("const V = ''")) throw Error('index.html has lost its import map or its version line');
const V = sha(t); t = t.replace("const V = ''", `const V = '${V}'`);
if (process.argv.includes('--check')) { const ok = t === was && fs.readFileSync('version.txt', 'utf8').trim() === V; console.log(ok ? 'up to date ' + V : 'run node tools/version.mjs'); process.exit(ok ? 0 : 1); }
fs.writeFileSync('index.html', t); fs.writeFileSync('version.txt', V + '\n'); console.log('version', V, Object.keys(map).length, 'scripts');

// Writes js/heights.js, the list of the squares that have finer heights (assets/ht, made by tools/bake_world.py).   node tools/height_index.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
const by = new Map(); for (const n of fs.readdirSync('assets/ht')) { const [i, j] = n.split('.')[0].split('-').map(Number); by.set(j, [...(by.get(j) || []), i].sort((a, b) => a - b)); }
fs.writeFileSync('js/heights.js', `// Made by tools/height_index.mjs: the squares of the finest ground level (12 x 16) that have finer heights in assets/ht, as "row:columns".
export const HEIGHTS = new Set('${[...by].sort((a, b) => a[0] - b[0]).map(([j, X]) => `${j}:${X}`).join(' ')}'.split(' ').flatMap(r => { const [j, X] = r.split(':'); return X.split(',').map(i => \`\${i}-\${j}\`); }));
`); console.log([...by.values()].flat().length, 'squares');

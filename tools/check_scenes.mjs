// Builds every place without a browser and reports broken geometry or stops.
import { SCENES } from '../js/scenes.js'; import { Kit } from '../js/kit.js'; import { PLACES } from '../js/places.js';
const seen = {}; let ok = 0;
for (const p of PLACES) { try { const k = new Kit(p.n.length * 31 + 7), t = Date.now(), r = SCENES[p.scene](k, p); let v = 0, nan = 0; for (const B of Object.values(k.b)) { v += B.v; for (const q of B.p) if (q !== q) nan++; }
  const bad = [...r.stops, r.start].some(s => s.some(n => typeof n !== 'number' || n !== n)); if (nan || bad || r.stops.length !== 4) console.log('BAD', p.id, nan, bad); else ok++;
  if (!seen[p.scene]) { seen[p.scene] = 1; console.log(p.scene.padEnd(14), String(v).padStart(7), 'verts', Date.now() - t + 'ms'); } } catch (e) { console.log('ERR', p.id, p.scene, e.message.slice(0, 160), e.stack.split('\n')[1]); } }
console.log(ok + '/' + PLACES.length + ' places build');

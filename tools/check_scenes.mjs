// Builds every place without a browser and reports broken geometry or stops.
// a stand-in for the drawing surface of the few places that paint their own pictures
const any = () => new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4 << 20) : any(), set: () => true, apply: () => any() });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: any }), createElementNS: () => ({ style: {} }) };
import { DETAIL, OF, need } from '../js/detail/index.js'; import { SCENES } from '../js/scenes.js'; import { Kit } from '../js/kit.js'; import { PLACES } from '../js/places.js';
const seen = {}; let ok = 0;
for (const id of Object.keys(OF)) await need(id);
for (const p of PLACES) { try { const k = new Kit(p.n.length * 31 + 7), t = Date.now(), r = (DETAIL[p.id] || SCENES[p.scene])(k, p); let v = 0, nan = 0; for (const B of Object.values(k.b)) { v += B.v; for (const q of B.p) if (q !== q) nan++; }
  const bad = [...r.stops, r.start].some(s => s.some(n => typeof n !== 'number' || n !== n)); if (nan || bad || r.stops.length !== p.see.length) console.log('BAD', p.id, nan, bad, 'stops', r.stops.length, 'texts', p.see.length); else ok++;
  if (!seen[p.scene]) { seen[p.scene] = 1; console.log(p.scene.padEnd(14), String(v).padStart(7), 'verts', Date.now() - t + 'ms'); } } catch (e) { console.log('ERR', p.id, p.scene, e.message.slice(0, 160), e.stack.split('\n')[1]); } }
console.log(ok + '/' + PLACES.length + ' places build');  process.exit(ok === PLACES.length ? 0 : 1);   // pictures still loading do not matter here

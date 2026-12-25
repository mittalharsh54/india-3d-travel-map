// Builds the generated walk-through of every local sight without a browser and checks it. Exit code 1 when any row fails.
//   node tools/check_local.mjs                 every row (a few minutes)
//   node tools/check_local.mjs --sample 500    an even sample of 500 rows
//   node tools/check_local.mjs --arch fort     only rows of one archetype, or of one registry key ("temple:dravida")
//   node tools/check_local.mjs --rows 12,340   only these row numbers          --jobs 2   worker threads (default 3)
// For each row: classify, take the regional style and the real terrain (assets/lt), build with the real Kit, then check that
// nothing throws, no vertex is NaN, the start and the four stops are finite, inside R and on ground a person can stand on,
// all four stops can be walked to from the start (the engine's own standing rule, water is not ground), the four titles and
// texts are there, a second build gives the very same scene, and the budgets hold: 60,000 triangles, 150 top-level kit calls, 4 lights.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { Worker, isMainThread, parentPort } from 'worker_threads';
const FILE = fileURLToPath(import.meta.url), ROOT = path.resolve(path.dirname(FILE), '..'), MAX_TRIS = 60000, MAX_ITRIS = 150000, MAX_CALLS = 150, MAX_LIGHTS = 4, SLOW = 60;

async function setup() {
  const G = await import('../js/gen/index.js'), { LOCAL } = await import('../js/local.js'), K = await import('../js/kit.js'), C = await import('../js/gen/common.js');
  G.setLoader(async p => { const b = fs.readFileSync(path.join(ROOT, p)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); }, LOCAL);
  return { G, LOCAL, K, C, states: JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/india.json'), 'utf8')).states };
}

// ---- one row ----
async function worker() {
  const { G, LOCAL, K, C, states } = await setup(), { Kit, MODELS, model } = K;
  // count the kit calls a builder makes itself: a call made inside another kit call is not counted
  let depth = 0, calls = 0; for (const n of Object.getOwnPropertyNames(Kit.prototype)) { const f = Kit.prototype[n]; if (n === 'constructor' || typeof f !== 'function' || ['build', 'block', 'floor'].includes(n)) continue; Kit.prototype[n] = function (...a) { if (!depth) calls++; depth++; try { return f.apply(this, a); } finally { depth--; } }; }
  const TRI = {}, tri = n => TRI[n] ??= (g => (g.index ? g.index.count : g.attributes.position.count) / 3)(model(n));
  // the planter's own table of model weights (js/gen/common.js TRI_OF) must be the truth, or its budget means nothing
  for (const n of Object.keys(MODELS)) if (C.TRI_OF[n] !== Math.round(tri(n))) throw new Error(`js/gen/common.js TRI_OF.${n} is ${C.TRI_OF[n]}, the model has ${Math.round(tri(n))} triangles: correct the table`);
  // Can a visitor walk from the start to every stop? Best-first search over a 1 m grid, every move made in quarter-metre steps with the engine's own rule.
  const reach = (W, r) => {
    const [sx, sz] = r.start, sy = W.floorAt(sx, sz, 999), miss = [];
    const go = (x, z, y, tx, tz) => { const d = Math.hypot(tx - x, tz - z), n = Math.max(1, Math.ceil(d / .25)); for (let i = 1; i <= n; i++) { y = W.stand(x + (tx - x) * i / n, z + (tz - z) * i / n, y); if (y === null) return null; } return y; };
    r.stops.forEach(([tx, tz], q) => {
      const ty = W.floorAt(tx, tz, 999), seen = new Set(), heap = [[Math.hypot(tx - sx, tz - sz), 0, 0, sy]]; let n = 0, ok = false;
      const pop = () => { let b = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[b][0]) b = i; const v = heap[b]; heap[b] = heap[heap.length - 1]; heap.pop(); return v; };
      while (heap.length && n++ < 60000) {
        const [, ix, iz, y] = pop(), x = sx + ix, z = sz + iz;
        if (Math.hypot(tx - x, tz - z) < 1.6 && Math.abs(y - ty) < 1.2) { const e = go(x, z, y, tx, tz); if (e !== null && Math.abs(e - ty) < .3) { ok = true; break; } }
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { if (!dx && !dz) continue; const jx = ix + dx, jz = iz + dz, y2 = go(x, z, y, sx + jx, sz + jz); if (y2 === null) continue; const id = ((jx + 300) * 601 + jz + 300) * 64 + Math.max(0, Math.min(63, Math.round(y2 * 1.5) + 16)); if (seen.has(id)) continue; seen.add(id); heap.push([Math.hypot(tx - sx - jx, tz - sz - jz), jx, jz, y2]); }
      }
      if (!ok) miss.push(q + 1);
    });
    return miss;
  };
  const check = async i => {
    const row = LOCAL[i], st = G.stateAt(states, row[1], row[2]), c = G.classify(row), sty = G.styleOf(row, st), res = G.resolve(c.arch, c.variant, sty.key), fail = [];
    const out = { i, n: row[0], st, arch: c.arch, variant: c.variant, why: c.why, style: sty.key, key: res.key, fb: res.fallback, fail, warn: [] }; let p;
    try { p = await G.placeFor(i, row, { st, strict: true }); } catch (e) { fail.push(`throws: ${e.message} ${(e.stack.split('\n').find(l => /js\/gen\/(?!index|common)/.test(l)) || e.stack.split('\n')[1] || '').trim()}`); return out; }
    const gen = p.gen; Object.assign(out, { biome: gen.setting.biome, alt: gen.setting.alt, coast: gen.setting.coast, terrain: gen.terrain, label: gen.label, warn: gen.warn });
    let k, r; try { calls = 0; depth = 0; k = new Kit(gen.seed); const t = performance.now(); r = p.build(k, p); out.ms = performance.now() - t; out.calls = calls; } catch (e) { fail.push('second build throws: ' + e.message); return out; }
    if (G.signature(k, r) !== gen.sig) fail.push('two builds of the same row differ: use g.r() or k.r(), never Math.random() or the clock');
    // a sight that can lie under snow is built for both seasons: the walk-through keeps its stops and words when the month changes
    if (p.opt.snow) { try { const r2 = p.build(new Kit(gen.seed), { ...p, opt: { ...p.opt, snow: 0 } }); if (JSON.stringify([r2.start, r2.stops, r2.see]) !== JSON.stringify([r.start, r.stops, r.see])) fail.push('without snow the scene has other stops or words than under snow: g.snow may change colours and plants only'); } catch (e) { fail.push('the build without snow throws: ' + e.message); } }
    let tris = 0, nan = 0; for (const B of Object.values(k.b)) { tris += B.i.length / 3; for (const v of B.p) if (v !== v) nan++; } for (const m of k.extra) if (m.geometry) tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
    let inst = 0, itris = 0; for (const [n, L] of k.inst) { if (!MODELS[n]) { fail.push('unknown model: ' + n); continue; } inst += L.length; itris += L.length * tri(n); for (const q of L) if (q[0] !== q[0] || q[2] !== q[2]) nan++; }
    for (const s of [...k.solids, ...k.floors.map(f => f.slice(0, 6))]) if (s.some(v => v !== v)) nan++;
    Object.assign(out, { tris: Math.round(tris), inst, itris: Math.round(itris), lights: k.lights.length, R: r.R });
    if (nan) fail.push(nan + ' NaN values in the geometry'); if (tris > MAX_TRIS) fail.push(`${Math.round(tris)} triangles (budget ${MAX_TRIS})`); if (itris > MAX_ITRIS) fail.push(`${Math.round(itris)} triangles in planted and repeated models (budget ${MAX_ITRIS})`); if (out.calls > MAX_CALLS) fail.push(`${out.calls} top-level kit calls (budget ${MAX_CALLS})`); if (k.lights.length > MAX_LIGHTS) fail.push(k.lights.length + ' lights');
    if (!(r.R >= 55 && r.R <= 120)) fail.push('R is ' + r.R);
    const W = C.walker(k, r), pts = [...(Array.isArray(r.stops) ? r.stops : []), r.start]; if (!Array.isArray(r.stops) || r.stops.length !== 4) fail.push('not exactly four stops');
    pts.forEach((s, q) => { const name = q < 4 ? 'stop ' + (q + 1) : 'start'; if (!Array.isArray(s) || s.length !== 5 || s.some(v => typeof v !== 'number' || !isFinite(v))) fail.push(name + ' is not five finite numbers'); else if (Math.hypot(s[0], s[1]) >= r.R) fail.push(name + ' is outside R'); else if (C.standAt(W, s[0], s[1]) === null) fail.push(name + ' is not on ground a person can stand on'); });
    if (!Array.isArray(r.see) || r.see.length !== 4 || r.see.some(q => !Array.isArray(q) || q.length !== 2 || q.some(t => typeof t !== 'string' || !t.trim()))) fail.push('see is not four pairs of title and text');
    else if (r.see[0][1] !== C.firstText({ desc: row[5] || '', wv: row[6] || '', src: row[14] })) fail.push('the text of stop 1 is not the description of the row');
    if (typeof gen.label !== 'string' || !gen.label.trim()) fail.push('no label');
    for (const w of gen.warn) if (/^animal/.test(w)) fail.push(w);
    if (!fail.length) { const miss = reach(W, r); if (miss.length) fail.push(`stop ${miss.join(', ')} cannot be reached on foot from the start`); }
    return out;
  };
  parentPort.on('message', async rows => { const res = []; for (const i of rows) res.push(await check(i)); parentPort.postMessage(res); });
  parentPort.postMessage('ready');
}

// ---- the whole list ----
async function main() {
  const A = process.argv.slice(2), opt = n => { const i = A.indexOf('--' + n); return i < 0 ? null : A[i + 1]; }, t0 = Date.now(), { G, LOCAL, states } = await setup();
  let rows = LOCAL.map((_, i) => i); const only = opt('arch'), jobs = Math.max(1, +opt('jobs') || 3);
  if (opt('rows')) rows = opt('rows').split(',').map(Number).filter(i => i >= 0 && i < LOCAL.length);
  if (opt('sample')) { const n = Math.min(rows.length, Math.max(1, +opt('sample'))); rows = Array.from({ length: n }, (_, j) => rows[Math.floor(j * rows.length / n)]); }
  // --arch takes an archetype or any registry key: the rows for which that key is one of the four the registry would try
  if (only) rows = rows.filter(i => { const r = LOCAL[i], c = G.classify(r), s = G.styleOf(r, G.stateAt(states, r[1], r[2])).key; return [c.arch, `${c.arch}:${s}`, c.variant && `${c.arch}:${c.variant}`, c.variant && `${c.arch}:${c.variant}:${s}`].includes(only); });
  const terrain = await G.demOf(0); console.log(`check_local: ${rows.length} of ${LOCAL.length} rows, terrain ${terrain.ok ? 'matches the list' : 'DOES NOT MATCH THE LIST (flat land is used)'}, ${jobs} threads`);
  const all = []; let next = 0, lastTick = 0;
  await new Promise(done => { let live = 0; for (let j = 0; j < Math.min(jobs, Math.ceil(rows.length / 40) || 1); j++) { live++; const w = new Worker(FILE); const give = () => { if (next >= rows.length) { w.terminate(); if (!--live) done(); return; } w.postMessage(rows.slice(next, next += 40)); };
    w.on('message', m => { if (m !== 'ready') { all.push(...m); if (all.length - lastTick >= 2000) { lastTick = all.length; console.error(`  ${all.length} rows, ${((Date.now() - t0) / 1000).toFixed(0)} s`); } } give(); }); w.on('error', e => { console.error('worker failed:', e); process.exit(2); }); } });
  all.sort((a, b) => a.i - b.i); const done = all, bad = done.filter(r => r.fail.length), count = (f, L = done) => { const m = {}; for (const r of L) { const k = f(r); m[k] = (m[k] || 0) + 1; } return Object.entries(m).sort((a, b) => b[1] - a[1]); }, list = e => e.map(([k, n]) => `${k} ${n}`).join(', ');
  console.log('\narchetype      rows   builder each row resolved to (fallbacks marked *)');
  for (const [arch, n] of count(r => r.arch)) { const L = done.filter(r => r.arch === arch), fb = new Set(L.filter(r => r.fb).map(r => r.key)); console.log(arch.padEnd(13), String(n).padStart(5), '  ' + count(r => r.key, L).map(([k, m]) => `${k}${fb.has(k) && k !== arch ? '*' : ''} ${m}`).join(', ') + (count(r => r.variant, L).some(([v]) => v) ? `   [variants: ${list(count(r => r.variant || 'none', L))}]` : '')); }
  console.log('\nstyles: ' + list(count(r => r.style))); console.log('biomes: ' + list(count(r => r.biome || 'unknown'))); console.log('decided by: ' + list(count(r => r.why)));
  const fbs = done.filter(r => r.fb || r.key === 'site' || r.key === 'shrine'), site = fbs.filter(r => r.key === 'site'), shrine = fbs.filter(r => r.key === 'shrine');
  console.log(`\nrows built by the fallback 'site': ${site.length} (${site.filter(r => r.arch === 'site').length} classified as site, ${site.filter(r => r.arch !== 'site').length} waiting for a builder: ${list(count(r => r.arch, site.filter(r => r.arch !== 'site')))})`);
  console.log(`rows built by 'shrine': ${shrine.length} (${shrine.filter(r => r.arch === 'shrine').length} classified as shrine, ${shrine.filter(r => r.arch !== 'shrine').length} waiting for a builder: ${list(count(r => r.arch, shrine.filter(r => r.arch !== 'shrine')))})`);
  const good = done.filter(r => r.tris != null), keys = count(r => r.key, good); console.log('\nbuilder            rows  triangles avg/max  instances max  kit calls max  ms avg/max');
  for (const [key, n] of keys) { const L = good.filter(r => r.key === key), mx = f => Math.max(...L.map(f)), av = f => L.reduce((s, r) => s + f(r), 0) / n; console.log(key.padEnd(18), String(n).padStart(5), `${Math.round(av(r => r.tris))}/${mx(r => r.tris)}`.padStart(17), String(mx(r => r.inst)).padStart(13), String(mx(r => r.calls)).padStart(14), `${av(r => r.ms).toFixed(1)}/${mx(r => r.ms).toFixed(0)}`.padStart(11)); }
  const top = (f, u) => [...good].sort((a, b) => f(b) - f(a)).slice(0, 5).map(r => `${r.i} ${r.n} [${r.key}] ${u(f(r))}`).join('; ');
  console.log('\nheaviest: ' + top(r => r.tris, v => v + ' triangles')); console.log('planted:  ' + top(r => r.itris || 0, v => v + ' triangles in planted and repeated models')); console.log('slowest:  ' + top(r => r.ms, v => v.toFixed(0) + ' ms'));
  const slow = good.filter(r => r.ms > SLOW).length; if (slow) console.log(`${slow} rows took more than ${SLOW} ms to build on this run (a warning, not a failure: the time depends on the machine)`);
  const warns = count(w => w, done.flatMap(r => r.warn.map(w => `[${r.key}] ${w.replace(/\d+(\.\d+)? m\b/, 'N m')}`))); if (warns.length) { console.log('\nwarnings:'); for (const [w, n] of warns.slice(0, 30)) console.log(`  ${n} x ${w}`); }
  const flat = done.filter(r => r.terrain === false).length; if (flat) console.log(`\n${flat} rows had no terrain and were built on flat land`);
  if (bad.length) { console.log(`\n${bad.length} FAILURES`); for (const r of bad.slice(0, 200)) console.log(`FAIL row ${r.i} "${r.n}" [${r.key}] ${r.fail.join(' | ')}`); if (bad.length > 200) console.log(`... and ${bad.length - 200} more`); const by = count(r => `[${r.key}] ${r.fail[0].replace(/\d+/g, 'N').slice(0, 90)}`, bad); console.log('\nfailures by kind:'); for (const [k, n] of by.slice(0, 25)) console.log(`  ${n} x ${k}`); }
  console.log(`\n${done.length - bad.length}/${done.length} rows build, ${bad.length} failures, ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(bad.length ? 1 : 0);
}
isMainThread ? main() : worker();

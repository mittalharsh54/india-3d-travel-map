// Renders the generated walk-through of local sights to JPEG files, to look at them. Needs Playwright and the local server.
//   export NODE_PATH=$(npm root -g)
//   node tools/shot_local.mjs http://localhost:8123 <out dir> <spec>... [--stops] [--above] [--hour 10.5] [--month 10] [--size 960x540] [--pack file.js]
// A spec is a row number (1234), name:<text> (the sight whose name is, or contains, the text) or arch:<key>:<n>: n rows that the
// registry key would build, spread over different states and styles. The key may be composite: arch:fort:3, arch:temple:dravida:4,
// arch:temple:jain:2. Writes <out>/<row>-<archetype>.jpg from the start pose (with --stops also -s1 to -s4 from the four stops, with --above also -above, the whole site seen from the air) and
// prints one JSON line per row: {file, i, name, state, arch, variant, style, key, biome, alt, tris, ms}. key is the builder that ran.
// --pack loads a pack file that is not wired into js/gen/index.js yet. --month 1 shows winter snow where a sight lies high enough.
// The tool queues itself: at most two renders run on this machine at a time, the rest wait their turn. So put all your specs in
// ONE call (the page is reused, which is also much faster) instead of starting many.
import { createRequire } from 'module'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), A = process.argv.slice(2), flag = n => { const i = A.indexOf('--' + n); if (i < 0) return null; const v = A[i + 1]; const bare = n === 'stops' || n === 'above'; A.splice(i, bare ? 1 : 2); return bare ? true : v; };
const stops = !!flag('stops'), above = !!flag('above'), hour = +(flag('hour') ?? 10.5), month = +(flag('month') ?? 10), [w, h] = (flag('size') || '960x540').split('x').map(Number), packs = []; for (let f; (f = flag('pack'));) packs.push(f);
const [url, out, ...specs] = A; if (!url || !out || !specs.length) { console.error('usage: node tools/shot_local.mjs <base url> <out dir> <spec>... [--stops] [--above] [--hour H] [--month M] [--size WxH] [--pack file.js]'); process.exit(2); }

// ---- which rows ----
const G = await import('../js/gen/index.js'), { LOCAL } = await import('../js/local.js'), states = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/india.json'), 'utf8')).states;
const meta = i => { const r = LOCAL[i], c = G.classify(r), st = G.stateAt(states, r[1], r[2]), style = G.styleOf(r, st).key; return { i, st, style, score: r[4], ...c, res: G.resolve(c.arch, c.variant, style).key, keys: [c.variant && `${c.arch}:${c.variant}:${style}`, c.variant && `${c.arch}:${c.variant}`, `${c.arch}:${style}`, c.arch].filter(Boolean) }; };
let ALL = null; const rows = [];
for (const s of specs) {
  if (/^\d+$/.test(s)) { if (+s < LOCAL.length) rows.push(+s); else console.error('no row ' + s); continue; }
  if (s.startsWith('name:')) { const t = G.clean(s.slice(5)), i = LOCAL.findIndex(r => G.clean(r[0]) === t), j = i < 0 ? LOCAL.findIndex(r => G.clean(r[0]).includes(t)) : i; if (j < 0) console.error('no sight named ' + s.slice(5)); else rows.push(j); continue; }
  if (s.startsWith('arch:')) {
    const q = s.slice(5).split(':'), n = /^\d+$/.test(q[q.length - 1]) ? +q.pop() : 1, key = q.join(':'); ALL ||= LOCAL.map((_, i) => meta(i));
    // rows the registry gives to this key today come first; failing that, rows for which the key is the closest match. Then one row a style, then one a state, best known first.
    const cand = ALL.filter(m => m.keys.includes(key)).map(m => ({ ...m, rank: m.res === key ? -1 : m.keys.indexOf(key) })), best = Math.min(...cand.map(m => m.rank)); let pool = cand.filter(m => m.rank === best); if (pool.length < n) pool = cand.sort((a, b) => a.rank - b.rank);
    const by = {}, pick = [], states = new Set(); for (const m of pool.sort((a, b) => a.rank - b.rank || b.score - a.score)) (by[m.style] ||= []).push(m); const styles = Object.keys(by).sort((a, b) => by[b].length - by[a].length);
    for (let round = 0; pick.length < n && round < 80; round++) for (const st of styles) { if (pick.length >= n) break; const m = by[st].find(m => !pick.includes(m.i) && !states.has(m.st)) || by[st].find(m => !pick.includes(m.i)); if (m) { pick.push(m.i); states.add(m.st); } }
    if (!pick.length) console.error('no row for ' + s); rows.push(...pick); continue;
  }
  console.error('not a spec: ' + s);
}
if (!rows.length) process.exit(2);

// ---- wait for a render slot: two at most on this machine ----
const LOCKS = process.env.BHARAT_LOCKS || (fs.existsSync('/tmp/claude-0/s/607647707839/scratchpad') ? '/tmp/claude-0/s/607647707839/scratchpad/locks' : path.join(os.tmpdir(), 'bharat-3d-locks')), STALE = 10 * 60e3; fs.mkdirSync(LOCKS, { recursive: true });
let lock = null, beat = null; const release = () => { if (beat) clearInterval(beat); if (lock) { try { fs.rmSync(lock, { recursive: true, force: true }); } catch (e) { } lock = null; } };
process.on('exit', release); for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { release(); process.exit(130); }); process.on('uncaughtException', e => { console.error(e); release(); process.exit(1); }); process.on('unhandledRejection', e => { console.error(e); release(); process.exit(1); });
// A slot is a directory: mkdir either makes it or fails, so two tools can never take the same one. Its owner touches it every 30 s;
// one left untouched for ten minutes belonged to a render that was killed. It is moved aside before it is removed, so that of two
// waiting tools only one clears it, and it is put back if its owner turns out to be alive after all.
const take = d => { try { fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'owner'), `${process.pid} ${new Date().toISOString()} ${specs.join(' ')}\n`); return true; } catch (e) { return false; } };
const old = d => Date.now() - fs.statSync(d).mtimeMs > STALE, clearStale = d => { try { if (!old(d)) return false; const t = `${d}.stale-${process.pid}`; fs.renameSync(d, t); if (!old(t)) { try { fs.renameSync(t, d); return false; } catch (e) { } } fs.rmSync(t, { recursive: true, force: true }); return true; } catch (e) { return false; } };
for (let said = false; !lock;) {
  for (const n of [0, 1]) { const d = path.join(LOCKS, 'render-' + n); if (take(d) || (clearStale(d) && take(d))) { lock = d; break; } }
  if (!lock) { if (!said) { said = true; console.error('waiting for a render slot'); } await new Promise(r => setTimeout(r, 1000 + Math.random() * 400)); }
}
beat = setInterval(() => { try { const t = new Date(); fs.utimesSync(lock, t, t); } catch (e) { } }, 30e3); beat.unref();

// ---- render ----
const { chromium } = createRequire(import.meta.url)('playwright'); fs.mkdirSync(out, { recursive: true }); let errors = 0, b = null;
try {
  b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const p = await b.newPage({ viewport: { width: 1000, height: 700 } });
  p.on('pageerror', e => { errors++; console.error('PAGE ERROR', e.message); }); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) { errors++; console.error('CONSOLE', m.text().slice(0, 500)); } });
  await p.goto(url + '/tools/blank.html');
  // an experimental pack is loaded as a module of its own: its relative imports are pointed back at js/gen
  const src = packs.map(f => fs.readFileSync(f, 'utf8').replace(/from\s+(['"])\.\//g, `from $1${url}/js/gen/`).replace(/from\s+(['"])\.\.\//g, `from $1${url}/js/`));
  await p.evaluate(async ([w, h, src]) => {
    const T = await import('/vendor/three.min.js'), { Walk } = await import('/js/walk.js'), G = await import('/js/gen/index.js'), { LOCAL } = await import('/js/local.js'), states = (await (await fetch('/assets/india.json')).json()).states;
    for (const s of src) { const u = URL.createObjectURL(new Blob([s], { type: 'text/javascript' })); G.register((await import(u)).ARCH); }
    const e = document.createElement('div'); e.style.cssText = `width:${w}px;height:${h}px`; document.body.append(e); const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(w, h); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.ACESFilmicToneMapping; e.append(r.domElement);
    const W = new Walk(r, e, { fade: f => f(), stop() { } }), snap = () => { W.cam.fov = 66; W.cam.updateProjectionMatrix(); W.tick(.016, 3); W.tick(.016, 3.02); return r.domElement.toDataURL('image/jpeg', .86); };
    window.go = async (i, o) => {
      const row = LOCAL[i], st = G.stateAt(states, row[1], row[2]), t = performance.now(), pl = await G.placeFor(i, row, { st }), g = pl.gen; await W.enter(pl, { hour: o.hour, month: o.month, people: g.people, wx: { ground: pl.opt.snow && [12, 1, 2].includes(o.month) ? 1 : 0 } }); const ms = Math.round(performance.now() - t);
      let tris = 0; for (const B of Object.values(W.k.b)) tris += B.i.length / 3; const shots = [['', snap()]]; if (o.stops) W.s.stops.forEach((s, q) => { W.place(...s); shots.push(['-s' + (q + 1), snap()]); });
      if (o.above) { const R = W.s.R; W.pos.set(0, R * .8, R * 1.3); W.ey = W.pos.y; W.look(0, 0, -R * .1); shots.push(['-above', snap()]); } W.exit();
      return { shots, info: { i, name: row[0], state: st, arch: g.arch, variant: g.variant, style: g.style, key: g.key, biome: g.setting.biome, alt: g.setting.alt, tris: Math.round(tris), ms, ...(g.failed ? { failed: g.failed } : {}), ...(g.warn.length ? { warn: g.warn } : {}), ...(g.terrain ? {} : { terrain: 'flat' }) } };
    };
  }, [w, h, src]);
  for (const i of rows) {
    try { const { shots, info } = await p.evaluate(([i, o]) => go(i, o), [i, { hour, month, stops, above }]), file = path.join(out, `${i}-${info.arch}.jpg`); for (const [suffix, d] of shots) fs.writeFileSync(file.replace(/\.jpg$/, suffix + '.jpg'), Buffer.from(d.split(',')[1], 'base64')); if (info.failed) errors++; console.log(JSON.stringify({ file, ...info })); }
    catch (e) { errors++; console.log(JSON.stringify({ i, name: LOCAL[i][0], error: e.message.split('\n')[0].slice(0, 300) })); }
  }
} finally { if (b) await b.close().catch(() => { }); release(); }
process.exit(errors ? 1 : 0);

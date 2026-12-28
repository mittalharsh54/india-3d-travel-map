// Upright videos (1080 x 1920, 25 pictures a second) of the map, for YouTube Shorts and X. The guide's own recorded lines speak in them.
//   node tools/video.mjs shot tools/video/day1-launch.mjs OUT gate      record one shot, picture by picture, into OUT/<video>/gate/
//   node tools/video.mjs peek tools/video/day1-launch.mjs OUT gate      first, middle and last picture only: look at these before recording
//   node tools/video.mjs join tools/video/day1-launch.mjs OUT           captions, voice and music: OUT/<video>.mp4 and its cover OUT/<video>.jpg
//   node tools/video.mjs sound tools/video/day1-launch.mjs OUT          the voice and the music again, under pictures that are joined already
// The map must be served from the project's folder at http://127.0.0.1:8140 (python3 -m http.server 8140 --bind 127.0.0.1). Needs playwright and ffmpeg.
// A video is a file that exports: name; shots: { id: { n: pictures, walk | map | page ... } }; cut: [[shot, pictures used], ...];
//   caps: [[from s, to s, text, letter size, how far down], ...] (with the last one it stands on a dark plate, for shots of the app; capTop and pill do so for the whole film); voice: [[at s, language, English line as in js/places.js or js/guides_more.js], ...]; label: [[from s, to s], ...] ("3D model"); end: [lines of the last card]; cover: seconds;
//   music: { mood, beat, drums, end, key, level } for tools/music.mjs: choose beat so that the drums come in on a cut and the last chord falls on the last card
//   walk: place id, path: [[x, z, look x, look y, look z], ...] in metres (the stops of the place's scene are such points), hour, fov, people
//   map:  { from: [place id | 'home', distance (for 'home': 1 fits all of India), tilt, turn], go: [[picture, place id | 'home', distance, tilt, turn, seconds], ...] }
//   page: { hash, lang, before(page), tick(page, i) }: the app itself, as on a phone
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { execFileSync, spawnSync } from 'child_process'; import { pathToFileURL } from 'url';
const { chromium } = createRequire(import.meta.url)(process.env.NODE_PATH ? process.env.NODE_PATH.split(':')[0] + '/playwright' : 'playwright');
const [what, spec, OUT, id] = process.argv.slice(2), V = (await import(pathToFileURL(path.resolve(spec)))).default, FPS = 25, W = 1080, H = 1920, U = process.env.MAP || 'http://127.0.0.1:8140/', D = path.join(OUT, V.name); fs.mkdirSync(D, { recursive: true });
const launch = () => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
if (what === 'join' || what === 'sound') await join(what === 'sound'); else await shot(what === 'peek');

async function shot(peek) {
  const o = V.shots[id], dir = path.join(D, peek ? 'peek-' + id : id), want = i => !peek || i === 0 || i === o.n - 1 || i === o.n >> 1; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const file = i => path.join(dir, String(i).padStart(4, '0') + '.jpg'), b = await launch(), t0 = Date.now();
  if (o.walk) {
    const p = await b.newPage({ viewport: { width: W, height: H } }); p.on('pageerror', e => console.log('ERR', e.message)); await p.goto(U + 'tools/blank.html');
    await p.evaluate(async ({ o, W: w, H: h }) => { const T = await import('/vendor/three.min.js'), { Walk } = await import('/js/walk.js'), { PLACES } = await import('/js/places.js'), e = document.createElement('div'); e.style.cssText = `width:${w}px;height:${h}px`; document.body.append(e);
      const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(w, h); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.ACESFilmicToneMapping; e.append(r.domElement); const K = new Walk(r, e, { fade: f => f(), stop() { } }); K.meta = await (await fetch('/assets/terrain.json')).json(); globalThis.KEEPRES = 1;
      const q = PLACES.find(q => q.id === o.walk); await K.enter(q, { hour: o.hour ?? 9.5, month: o.month || (q.best.includes(12) ? 12 : q.best[0]), people: o.people ?? 60 }); K.hud.visible = false; await new Promise(r => setTimeout(r, 5000));
      const P = o.path, m = P.length - 1, at = t => { t = o.even ? t : t * t * (3 - 2 * t); const i = Math.min(m - 1, Math.floor(t * m)), f = t * m - i, g = k => P[Math.max(0, Math.min(m, k))]; return P[0].map((_, j) => { const a = g(i - 1)[j], b = g(i)[j], c = g(i + 1)[j], d = g(i + 2)[j]; return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f); }); };
      for (let i = 0; i < 40; i++) for (const a of K.anim) a(i * .1, .1); let ey = null; const C = document.createElement('canvas'); C.width = w; C.height = h; const x = C.getContext('2d');
      window.frame = (i, draw) => { const s = at(i / (o.n - 1)); K.place(...s); const y = K.pos.y; ey = ey == null ? y : ey + (y - ey) * .2; K.pos.y = K.ey = ey; K.look(s[2], s[3], s[4]); K.cam.fov = o.fov || 68; K.cam.updateProjectionMatrix(); K.tick(.04, 4 + i * .04); if (!draw) return ''; x.drawImage(r.domElement, 0, 0, w, h); return C.toDataURL('image/jpeg', .92); }; }, { o, W, H });
    for (let i = 0; i < o.n; i++) { if (peek && !want(i)) continue; if (peek) for (let k = 0; k < 14; k++) await p.evaluate(i => frame(i, false), i); fs.writeFileSync(file(i), Buffer.from((await p.evaluate(i => frame(i, true), i)).split(',')[1], 'base64')); }
  } else {
    // the page's clock stands still between two pictures, so that a slow computer still gives an even film
    const g = o.page || {}, c = await b.newContext({ viewport: { width: W / 2.5, height: H / 2.5 }, deviceScaleFactor: 2.5, timezoneId: 'Asia/Kolkata', hasTouch: true }), p = await c.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); await p.route('**/api/hit', r => r.fulfill({ status: 204, body: '' }));
    await p.clock.install({ time: new Date(V.time || '2026-12-28T05:30:00Z') }); await p.addInitScript(() => { const q = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => window.STEP ? setTimeout(() => f(performance.now()), 40) : q(f); });
    await p.addInitScript(l => { window.INTRO = 'off'; window.KEEPRES = 1; localStorage.setItem('india3d.lang', JSON.stringify(l)); localStorage.setItem('india3d.hello', '1'); }, g.lang || 'en');
    await p.goto(U + (g.hash || '')); await p.waitForFunction(() => window.APP, null, { timeout: 60000 }); await p.waitForTimeout(3500);
    if (o.map) { await p.evaluate(([a, d, t, r]) => { const m = window.APP.map; m.setPad(0, 0, 0); const h = m.homeAt(), q = a === 'home' ? { x: h[0], z: h[1] } : m.by[a], v = m.view(q.x, q.z, a === 'home' ? d * h[2] : d, t, r); m.fly = null; m.cam.position.copy(v.p); m.ctl.target.copy(v.t); m.dirty = true; }, o.map.from); await p.waitForTimeout(6000); }
    if (g.before) await g.before(p);
    await p.addStyleTag({ content: (o.map ? 'body>*:not(#stage):not(script):not(style),#maphint,aside,#timebar,#legend,#legbtn,#ctl,#north,#stname,#areabtn,#preview,header{visibility:hidden!important}aside *,header *{visibility:hidden!important}' : '#maphint{visibility:hidden!important}') + '#toast{visibility:hidden!important}' + (g.css || '') });
    await p.evaluate(() => { window.STEP = 1; }); await p.waitForTimeout(600); await p.clock.pauseAt(await p.evaluate(() => Date.now() + 8000));
    for (let i = 0; i < o.n; i++) {
      for (const [at, a, d, t, r, s] of o.map?.go || []) if (at === i) await p.evaluate(([a, d, t, r, s]) => { const m = window.APP.map, h = m.homeAt(), q = a === 'home' ? { x: h[0], z: h[1] } : m.by[a]; m.go(m.view(q.x, q.z, a === 'home' ? d * h[2] : d, t, r), s); }, [a, d, t, r, s]);
      if (g.tick) await g.tick(p, i); await p.clock.runFor(1000 / FPS);
      await p.evaluate(dt => { for (const x of document.getAnimations()) try { if (x.playState === 'running') x.pause(); if (x.playState === 'paused') { const e = x.effect.getComputedTiming().endTime, n = (x.currentTime || 0) + dt; if (n >= e) x.finish(); else x.currentTime = n; } } catch { } }, 1000 / FPS);
      if (want(i)) await p.screenshot({ path: file(i), type: 'jpeg', quality: 92 });
    }
  }
  console.log(V.name, id, o.n, 'pictures', Math.round((Date.now() - t0) / 1000), 's'); await b.close();
}

async function join(sound) {
  const { hash } = await import(pathToFileURL(path.resolve('js/clips.js'))), X = JSON.parse(fs.readFileSync('assets/voice/index.json')), pos = new Map(X.units.map((h, i) => [h, i])), F = .32, ff = a => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a], { stdio: ['ignore', 'pipe', 'inherit'] }), dur = f => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]);
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), FONT = `<meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Mukta:wght@500;700&family=Mukta+Malar:wght@700&family=Mukta+Vaani:wght@700&family=Baloo+Da+2:wght@700&display=block"><style>*{box-sizing:border-box}body{margin:0;width:1080px;height:1920px;font-family:Mukta,"Mukta Malar","Mukta Vaani","Baloo Da 2",sans-serif;text-align:center}`;
  // captions stay clear of the buttons and titles that YouTube and X lay over the right side and the lowest quarter
  const b = await launch(), p = await b.newPage({ viewport: { width: W, height: H } }), png = async (f, h, clear) => { await p.setContent(h, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: path.join(D, f), omitBackground: clear }); };
  for (const [i, c] of V.caps.entries()) await png(`cap${i}.png`, `${FONT}p{position:absolute;left:70px;right:70px;top:${c[4] || V.capTop || 1290}px;margin:0;font-weight:700;font-size:${c[3] || 74}px;line-height:1.16;color:#fff;text-wrap:balance;-webkit-text-stroke:14px #1d1512e6;paint-order:stroke fill}${V.pill || c[4] ? 'p{-webkit-text-stroke:0}span{display:inline-block;background:#1d1512;border-radius:34px;padding:14px 48px}' : ''}</style><p><span>${esc(c[2])}</span></p>`, true);
  await png('label.png', `${FONT}p{position:absolute;left:50px;top:150px;margin:0;font-weight:700;font-size:34px;padding:6px 22px;border-radius:12px;color:#fff;background:#1d1512b8}</style><p>3D model</p>`, true);
  await png('end.png', `${FONT}body{background:#0c3039;color:#fff;display:grid;align-content:center;gap:34px;padding:0 80px 200px}h1{font-size:96px;line-height:1.08;margin:0;text-wrap:balance}b{font-size:70px;color:#0c3039;background:#fff;border-radius:22px;padding:18px 10px}p{font-size:46px;line-height:1.3;margin:0;color:#d3e2e3;text-wrap:balance}</style><h1>${esc(V.end[0])}</h1><b>india.addrawtech.com</b>${V.end.slice(1).map(t => `<p>${esc(t)}</p>`).join('')}`); await b.close();
  const ends = V.endFor || 2.6, C = [...V.cut.map(([s, n, from]) => ({ in: ['-framerate', FPS, '-start_number', from || 0, '-i', path.join(D, s, '%04d.jpg')], n })), { in: ['-loop', 1, '-framerate', FPS, '-t', ends, '-i', path.join(D, 'end.png')], n: Math.round(ends * FPS) }];
  const I = C.flatMap(c => c.in.map(String)); let f = C.map((c, i) => `[${i}:v]trim=end_frame=${c.n},setpts=PTS-STARTPTS,scale=${W}:${H},format=yuv420p,fps=${FPS},settb=AVTB[v${i}];`).join(''), last = 'v0', t = C[0].n / FPS, n = C.length;
  for (let i = 1; i < C.length; i++) { f += `[${last}][v${i}]xfade=transition=fade:duration=${F}:offset=${(t - F).toFixed(3)}[x${i}];`; last = 'x' + i; t += C[i].n / FPS - F; }
  const over = (file, a, z) => { I.push('-loop', '1', '-framerate', String(FPS), '-t', z.toFixed(2), '-i', path.join(D, file)); f += `[${n}:v]format=rgba,fade=in:st=${a}:d=0.2:alpha=1,fade=out:st=${(z - .2).toFixed(2)}:d=0.2:alpha=1[o${n}];[${last}][o${n}]overlay=enable='between(t,${a},${z})':eof_action=pass[y${n}];`; last = 'y' + n; n++; };
  for (const [a, z] of V.label || [[0, t - ends]]) over('label.png', a, z); for (const [i, c] of V.caps.entries()) over(`cap${i}.png`, c[0], c[1]);
  const pic = path.join(D, 'picture.mp4'); if (!sound) ff([...I, '-filter_complex', f.replace(/;$/, ''), '-map', `[${last}]`, '-t', t.toFixed(2), '-r', String(FPS), '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', pic]);
  // the sound: the music steps back whenever the guide speaks, and the whole is brought to one even loudness with a single, steady gain
  const J = [], A = []; let g = ''; n = 0;
  for (const [i, [at, l, en]] of V.voice.entries()) { const L = X.langs[l], k = pos.get(hash(en)) ?? pos.get(hash(en.replace(/[.]$/, ''))); if (k == null || !L.at[k * 3 + 2]) throw new Error(`no ${l} recording: ${en}`); const [q, from, len] = L.at.slice(k * 3, k * 3 + 3), h = fs.openSync('assets/voice/' + L.files[q]), B = Buffer.alloc(len); fs.readSync(h, B, 0, len, from); fs.closeSync(h); const m = path.join(D, `say${i}.mp3`); fs.writeFileSync(m, B); const s = dur(m); console.log(`voice ${at.toFixed(1)}-${(at + s).toFixed(1)} s ${l}: ${en}`); if (at + s > t) console.log('  runs past the end'); J.push('-i', m); g += `[${n}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round(at * 1000)}:all=1[a${n}];`; A.push(`[a${n}]`); n++; }
  const M = path.join(D, 'music.wav'), mix = path.join(D, 'mix.wav'), T = t.toFixed(2); fs.writeFileSync(M, (await import('./music.mjs')).music({ secs: t, ...V.music })); J.push('-i', M);
  g += `${A.join('')}amix=inputs=${A.length}:normalize=0,loudnorm=I=-16:TP=-2:LRA=7,aresample=48000,apad,atrim=0:${T},asplit=2[v][key];[${n}:a]volume=${V.music?.level ?? .5}[m];[m][key]sidechaincompress=threshold=.015:ratio=5:attack=60:release=550:makeup=1[low];[v][low]amix=inputs=2:normalize=0[mix]`; ff([...J, '-filter_complex', g, '-map', '[mix]', '-t', T, '-c:a', 'pcm_f32le', mix]);
  const heard = +/I:\s+(-?[\d.]+) LUFS\s+Threshold/.exec(spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', mix, '-af', 'ebur128', '-f', 'null', '-']).stderr.toString())[1], gain = -14.5 - heard;
  const out = path.join(OUT, V.name + '.mp4'); ff(['-i', pic, '-i', mix, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=.84:attack=4:release=60:level=0`, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', out]);
  ff(['-ss', String(V.cover ?? 1.5), '-i', out, '-frames:v', '1', '-q:v', '3', path.join(OUT, V.name + '.jpg')]); console.log(out, t.toFixed(1) + ' s', (fs.statSync(out).size / 1e6).toFixed(1) + ' MB');
}

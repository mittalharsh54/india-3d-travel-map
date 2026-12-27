// The walk-through screen: the countdown and the guided tour, the bar for walking yourself, the Options panel and "Save a picture".
// js/app.js owns the place, the engine (js/walk.js) and the sound. It calls init() once, entered() and left() around a visit,
// stop() and touched() from the engine's callbacks, and tick() once a frame, just before the engine draws.
// Everything timed here follows the clock, never the number of frames drawn, so a slow device gets the same tour.
// For tests: window.TOUR = { wait, dwell, leg, hint } in seconds (countdown, time at a stop, time on the way, time a hint stays).
// The object is picked up when this file loads; each value is read at the moment it is needed.
import { $, h, put, store, reduced } from './dom.js';

// ---- finding a way on foot ----
// The engine's own rule says where a visitor can stand (Walk.stand). A leg is first tried as a straight walk, then as a search
// over a 1 m grid whose corners are pulled straight. When neither arrives the tour uses the engine's fade instead.
const STEP = .25;
// a straight walk from a to b ([x, y, z]): the height at its end, or null where something is in the way
export function line(W, a, b) { const d = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.ceil(d / STEP)); let y = a[1]; for (let i = 1; i <= n; i++) { y = W.stand(a[0] + (b[0] - a[0]) * i / n, a[2] + (b[2] - a[2]) * i / n, y); if (y === null) return null; } return y; }
// The nearest spot a visitor can stand on, preferring the direction (dx, dz). A few starts and stops of the hand-built scenes lie
// inside a gateway or a wall, where the engine lets nobody take a step: this is the way out.
export function freeSpot(W, x, y, z, dx = 0, dz = 0) {
  const l = Math.hypot(dx, dz) || 1; let best = null, bc = 1e9;
  for (let r = .5; r <= 8 && r - 1.6 < bc; r += .5) for (let a = 0; a < 16; a++) { const ux = Math.sin(a * .3927), uz = Math.cos(a * .3927), X = x + ux * r, Z = z + uz * r, Y = W.stand(X, Z, W.floorAt(X, Z, y + .6)); if (Y === null || Math.abs(Y - y) > 1.3) continue; const c = r - 1.5 * (ux * dx + uz * dz) / l; if (c < bc) { bc = c; best = [X, Y, Z]; } }
  return best;
}
const push = (H, v) => { let i = H.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= v[0]) break; H[i] = H[p]; i = p; } H[i] = v; };
const pop = H => { const t = H[0], v = H.pop(); if (H.length) { let i = 0; for (; ;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= v[0]) break; H[i] = H[c]; i = c; } H[i] = v; } return t; };
// The way from a to b. run(ms) works for about ms milliseconds and returns true once it is done; path is then the way as points
// a quarter of a metre apart, or null. cap: the search gives up after this many milliseconds of work.
export class Way {
  constructor(W, a, b, cap = 700) {
    this.W = W; this.a0 = a; this.b0 = b; this.done = false; this.path = null; this.len = 0; this.how = ''; this.n = 0; this.spent = 0; this.cap = cap;
    const d = Math.hypot(b[0] - a[0], b[2] - a[2]), sa = W.stand(a[0], a[2], a[1]) !== null, sb = W.stand(b[0], b[2], b[1]) !== null;
    if (d < 6.5 && Math.abs(b[1] - a[1]) < 1.6 && (!sa || !sb)) { this.a = a; this.b = b; this.how = 'through'; return void this.lay([a, b], true); }   // a few steps inside one gateway
    this.a = sa ? a : freeSpot(W, a[0], a[1], a[2], b[0] - a[0], b[2] - a[2]); this.b = sb ? b : freeSpot(W, b[0], b[1], b[2], a[0] - b[0], a[2] - b[2]);
    if (!this.a || !this.b) return void (this.done = true);
    const e = line(W, this.a, this.b); if (e !== null && Math.abs(e - this.b[1]) < .45) { this.how = 'line'; return void this.lay([this.a, this.b]); }
    this.how = 'search'; this.heap = [[Math.hypot(this.b[0] - this.a[0], this.b[2] - this.a[2]), 0, 0, 0, this.a[1], null]]; this.seen = new Map();
  }
  run(ms = 8) {
    if (this.done) return true; const W = this.W, t0 = performance.now(), [sx, , sz] = this.a, [tx, ty, tz] = this.b, H = this.heap;
    while (H.length && this.n < 3200) {
      if ((++this.n & 7) === 0) { const now = performance.now(); if (this.spent + now - t0 > this.cap) break; if (now - t0 > ms) { this.spent += now - t0; return false; } }
      const cur = pop(H), g = cur[1], ix = cur[2], iz = cur[3], y = cur[4], x = sx + ix, z = sz + iz;
      if (Math.hypot(tx - x, tz - z) < 1.6 && Math.abs(y - ty) < 1.2) { const e = line(W, [x, y, z], this.b); if (e !== null && Math.abs(e - ty) < .3) { const C = [this.b]; for (let q = cur; q; q = q[5]) C.push([sx + q[2], q[4], sz + q[3]]); this.lay(this.pull(C.reverse())); return true; } }
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        if (!dx && !dz) continue; const jx = ix + dx, jz = iz + dz, y2 = line(W, [x, y, z], [sx + jx, 0, sz + jz]); if (y2 === null) continue;
        const k = ((jx + 300) * 601 + jz + 300) * 64 + Math.max(0, Math.min(63, Math.round(y2 * 1.5) + 16)), g2 = g + (dx && dz ? 1.414 : 1); if (this.seen.get(k) <= g2) continue; this.seen.set(k, g2);
        push(H, [g2 + 1.3 * Math.hypot(tx - sx - jx, tz - sz - jz), g2, jx, jz, y2, cur]);
      }
    }
    this.done = true; return true;
  }
  // pull the corners straight: from each corner, walk on to the farthest of the next ones that can be reached directly
  pull(C) { const W = this.W, S = [C[0]]; let i = 0; while (i < C.length - 1) { let j = i + 1; const end = Math.min(C.length - 1, i + 34); for (let k = end; k > i + 1; k -= k - i > 8 ? 3 : 1) { const y = line(W, C[i], C[k]); if (y !== null && Math.abs(y - C[k][1]) < .3) { j = k; break; } } S.push(C[j]); i = j; } return S; }
  // the corners as points a quarter of a metre apart; the first and last steps may pass through what the visitor was standing in
  lay(C, through) {
    const W = this.W, P = [this.a0]; let len = 0;
    const seg = (p, q, thru) => { const d = Math.hypot(q[0] - p[0], q[2] - p[2]), n = Math.max(1, Math.ceil(d / STEP)); let y = p[1]; for (let s = 1; s <= n; s++) { const x = p[0] + (q[0] - p[0]) * s / n, z = p[2] + (q[2] - p[2]) * s / n; if (thru) y = p[1] + (q[1] - p[1]) * s / n; else { const v = W.stand(x, z, y); if (v !== null) y = v; } P.push([x, y, z]); } len += d; };
    if (through) seg(C[0], C[1], true); else { if (this.a !== this.a0) seg(this.a0, this.a, true); for (let k = 1; k < C.length; k++) seg(C[k - 1], C[k]); if (this.b !== this.b0) seg(this.b, this.b0, true); }
    this.len = len; this.path = len <= 280 ? P : null; this.done = true;
  }
}

// ---- the screen ----
const O = (typeof window !== 'undefined' && window.TOUR) || {}, AUTO = 3;   // AUTO: how many times a visitor is shown the automatic start
const PAUSE = 'M8.5 5.5v13M15.5 5.5v13', PLAY = 'M8 5.5v13l10.5-6.5z';
const now = () => performance.now(), coarse = () => matchMedia('(pointer:coarse)').matches;
const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; }, sstep = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// mode: 'free' (walking yourself), 'tour', 'paused' or 'end'. ti: the stop the tour is at or on its way to.
// leg: a move in progress: { to, tour, way } while the way is worked out, { path, t0, ms, yaw, pitch } on foot, { nudge, path } out of a wall.
// jumping: a move through the engine's fade that has not arrived yet. dwell: the time at a stop, { t0, ms }. cd: the countdown before the
// automatic start. gen: raised whenever a move is called off, so that work still under way for it stops.
let api = null, P = null, mode = 'free', ti = 0, leg = null, jumping = null, dwell = null, spare = 0, frac = 0, cd = null, ways = new Map(), gen = 0, last = 0, hintEnd = 0, told = false, more = null, shot = null;
const walk = () => api?.walk(), touring = () => mode === 'tour' || mode === 'paused', auto = () => !reduced() && store.get('autotour', 0) < AUTO;
// for tests and for anyone curious in the console: APP.hud.state()
export const state = () => ({ mode: cd ? 'count' : mode, stop: ti, leg: jumping ? 'fade' : !leg ? '' : leg.nudge ? 'nudge' : leg.path ? 'walk' : 'plan', autos: store.get('autotour', 0), options: $('wopt').classList.contains('open'), shot });
// the second line of the entering screen of a headline place: what is coming
export const coming = (p, at) => at != null && p.see[at] ? `Straight to stop ${at + 1} of ${p.see.length}: ${p.see[at][0]}` : auto() ? `A guided tour of its ${p.see.length} stops starts by itself` : `${p.see.length} stops to walk between, with a guided tour if you like`;
const spot = (W, i) => { const s = i < 0 ? W.s.start : W.s.stops[i]; return [s[0], W.floorAt(s[0], s[1], 999), s[1]]; };
const near = (W, i, d) => { const s = i < 0 ? W.s.start : W.s.stops[i]; return Math.hypot(W.pos.x - s[0], W.pos.z - s[1]) < d && Math.abs(W.pos.y - W.floorAt(s[0], s[1], 999)) < Math.max(.3, d / 2); };
const here = W => { for (let i = -1; i < W.s.stops.length; i++) if (near(W, i, .3)) return i; return null; };   // the stop the visitor stands on (-1: the start), or null
const nextOf = W => W?.stop == null || !P ? 0 : (W.stop + 1) % P.see.length;
const moving = W => { const K = W.keys; return !!(K.w || K.s || K.a || K.d || K.arrowup || K.arrowdown || W.joy[0] || W.joy[1] || W.walkTo); };

// The way to stop i from where the visitor stands. Ways that start on a stop are kept for the visit, and the next one is worked out
// a little ahead of time, in small pieces between frames, so nobody waits at the moment of setting off.
function wayTo(W, i) { const k = here(W), key = k == null ? '' : k + '>' + i; let w = key && ways.get(key); if (!w) { w = new Way(W, [W.pos.x, W.pos.y, W.pos.z], spot(W, i)); if (key) ways.set(key, w); } return w; }
function ahead(W, i) { if (reduced() || !W.s?.stops[i] || here(W) == null) return; const w = wayTo(W, i), g = gen, f = () => { if (g !== gen || w.done || w.busy) return; w.run(6); if (!w.done) setTimeout(f, 30); }; setTimeout(f, 30); }

// ---- moving to a stop ----
function go(i, tour) {
  const W = walk(); if (!W?.on || !P?.see?.[i] || !W.s?.stops[i]) return; const g = ++gen; W.walkTo = null; dwell = null; frac = 0; leg = null;
  if (tour) { ti = i; mode = 'tour'; W.tour = true; }
  caption(...P.see[i]); paint();   // the words come first: the visitor reads where the walk is going
  if (reduced()) return jump(W, i, tour);       // no camera travel: the engine's own fade
  const w = wayTo(W, i); leg = { to: i, tour, way: w }; w.busy = true;
  const f = ms => {
    if (g !== gen || !leg || leg.way !== w) return void (w.busy = false); if (!w.run(ms)) return void setTimeout(f, 0, 30); w.busy = false;
    if (!w.path || w.path.length < 2 || w.len > 85) return jump(W, i, tour);   // no way on foot, or too far to be worth the walk
    const s = W.s.stops[i], b = w.path[w.path.length - 1], dx = s[2] - b[0], dy = s[3] - b[1] - 1.62, dz = s[4] - b[2];
    leg = { to: i, tour, path: w.path, t0: now(), ms: (O.leg ?? Math.min(13, Math.max(w.len < 1 ? .7 : 1.4, w.len / 7 + 1))) * 1000, yaw: Math.atan2(-dx, -dz), pitch: Math.max(-1, Math.min(1.1, Math.atan2(dy, Math.hypot(dx, dz)))) };
    api.speak(i);
  };
  f(100);
}
function jump(W, i, tour) { leg = null; jumping = { to: i, tour }; W.goStop(i, true); }   // it arrives in stop(), which the engine calls
function follow(W, t, dt) {
  const L = leg, Q = L.path, u = Math.min(1, Math.max(0, (t - L.t0) / L.ms)), r = Math.min(.5, 1200 / L.ms), e = u < r ? u * u / (2 * r * (1 - r)) : u > 1 - r ? 1 - (1 - u) * (1 - u) / (2 * r * (1 - r)) : (u - r / 2) / (1 - r);   // a gentle start and a gentle stop
  const s = e * (Q.length - 1), k = Math.min(Q.length - 2, Math.floor(s)), f = s - k, a = Q[k], c = Q[k + 1], x = a[0] + (c[0] - a[0]) * f, y = a[1] + (c[1] - a[1]) * f, z = a[2] + (c[2] - a[2]) * f;
  W.bob = (W.bob || 0) + Math.hypot(x - W.pos.x, z - W.pos.z) * 1.9; W.pos.set(x, y, z);
  if (L.nudge) { if (W.walkTo) W.walkTo[2] = 0; if (u >= 1) leg = null; return; } W.walkTo = null;
  // look where the way leads, and turn to the view of the stop over the last stretch
  const q = Q[Math.min(Q.length - 1, k + 12)], dx = q[0] - x, dz = q[2] - z, bl = sstep(.66, .97, u), ty = Math.hypot(dx, dz) > .5 ? Math.atan2(-dx, -dz) : L.yaw, g = 1 - Math.exp(-dt * (u >= 1 ? 10 : 4.5));
  W.yaw += wrap(ty + wrap(L.yaw - ty) * bl - W.yaw) * g; W.pitch += (-.03 + (L.pitch + .03) * bl - W.pitch) * g;
  if (u >= 1 && (Math.abs(wrap(L.yaw - W.yaw)) < .02 && Math.abs(L.pitch - W.pitch) < .02 || t - L.t0 > L.ms + 900)) { W.yaw += wrap(L.yaw - W.yaw); W.pitch = L.pitch; arrive(W, L.to, L.tour); }
}
function arrive(W, i, tour) { leg = null; W.stop = i; if (tour && mode === 'tour') stay(W, i); paint(); ahead(W, tour ? i + 1 : (i + 1) % P.see.length); }
// a stop lasts as long as its words take to read
const stay = (W, i, ms) => { dwell = { t0: now(), ms: ms ?? (O.dwell != null ? O.dwell * 1000 : Math.min(26000, Math.max(6500, 4200 + 52 * P.see[i].join(' ').length))) }; W.tour = true; };
// A visitor who wants to move but stands where the engine lets nobody stand is walked to the nearest free spot.
function unstick(W, t) {
  const K = W.keys, f = (K.w || K.arrowup ? 1 : 0) - (K.s || K.arrowdown ? 1 : 0) - W.joy[1], s = (K.d ? 1 : 0) - (K.a ? 1 : 0) + W.joy[0]; let dx = 0, dz = 0;
  if (f || s) { dx = -Math.sin(W.yaw) * f + Math.cos(W.yaw) * s; dz = -Math.cos(W.yaw) * f - Math.sin(W.yaw) * s; } else if (W.walkTo) { dx = W.walkTo[0] - W.pos.x; dz = W.walkTo[1] - W.pos.z; } else return;
  if (W.stand(W.pos.x, W.pos.z, W.pos.y) !== null) return; const q = freeSpot(W, W.pos.x, W.pos.y, W.pos.z, dx, dz);
  if (q) leg = { nudge: true, path: [[W.pos.x, W.pos.y, W.pos.z], q], t0: t, ms: 140 + 70 * Math.hypot(q[0] - W.pos.x, q[2] - W.pos.z) };
}

// ---- the guided tour ----
function start(byItself) { const W = walk(); if (!W?.on || !P) return; cd = null; hush(); if (byItself) store.set('autotour', store.get('autotour', 0) + 1); go(0, true); }
function advance(d) { const W = walk(); if (!W?.on || !touring() || jumping) return; /* a fade of the tour is on its way: a second press waits for it */ if (ti + d >= P.see.length) return finish(); go(Math.max(0, ti + d), true); }
function pause() { if (mode !== 'tour') return; const W = walk(); spare = dwell ? Math.max(0, dwell.ms - (now() - dwell.t0)) : 0; dwell = null; leg = null; gen++; mode = 'paused'; if (W) W.tour = false; paint(); }
function resume() {
  const W = walk(); if (mode !== 'paused' || !W?.on) return; mode = 'tour'; W.tour = true;
  if (jumping) return paint();                                                    // the fade is still on its way to the stop
  if (W.stop !== ti) go(ti, true);                                                // it had not arrived yet
  else if (near(W, ti, 3)) { stay(W, ti, Math.max(2500, spare)); paint(); }        // still at the stop: the rest of its time
  else advance(1);                                                                // the visitor has walked on, and so does the tour
}
function quit() { const W = walk(); mode = 'free'; leg = null; dwell = null; gen++; if (W) W.tour = false; recap(W); paint(); hint(); }
// back to the words of the last stop reached, or of the place itself before the first one
function recap(W) { const s = W?.stop != null && P?.see[W.stop]; if (s) caption(...s); else if (P) caption(P.gen ? P.see[0][1] : P.d); }
function finish() {
  const W = walk(); mode = 'end'; leg = null; dwell = null; gen++; if (W) W.tour = false; more = api.another?.() || null; $('wmore').hidden = !more; if (more) put($('wmore'), h('b', null, `Step inside ${more.n}`), h('span', null, more.sub));
  $('wprog').textContent = news ? news[1] : ''; news = null;   // a first visit is counted here, in the line above the last words, and not over the countdown
  // The last picture of the tour is the widest view the place has, its opening view or one of its stops, and not the wall the last stop may stand at.
  // It comes through the engine's fade. The last stop stays the last one reached, so "Next" still leads to the first stop.
  if (W?.on && W.s?.start && W.s.stops?.length) { const wide = s => Math.hypot(s[2] - s[0], s[4] - s[1]), last = W.stop != null ? W.s.stops[W.stop] : null, best = [W.s.start, ...W.s.stops].reduce((a, s) => wide(s) > wide(a) ? s : a), g = gen;
    if (!last || wide(last) < .7 * wide(best)) W.ui.fade(() => { if (g === gen && mode === 'end' && W.on) W.place(...best); }); }
  caption('End of the guided tour', P.gen ? `Those were the ${P.see.length} stops of this typical model. Walk on by yourself, or choose another place.` : `Those were the ${P.see.length} stops of ${P.n}. Walk on by yourself, or choose another place.`); paint();
}

// ---- what the bar shows ----
function caption(b, t, m) { api.say(b, t, m); fit(); }
// A long caption (the description of a local sight) folds to a few lines, with "More" to read it all.
function fit() { const E = $('wtext'), s = E.lastElementChild; E.classList.remove('open', 'long'); if (s) { const h0 = E.offsetHeight; E.classList.add('all'); /* measured: the words as folded against the words in full (css/tour.css), which holds however the browser folds them */ const h1 = E.offsetHeight; E.classList.remove('all'); if (h1 > h0 + 2) E.classList.add('long'); } $('wmoreb').firstChild.textContent = 'More'; $('wmoreb').setAttribute('aria-expanded', 'false'); }
// Does the longest word of a name stand wider than its box, or the name in more lines than are shown? whole(): its letters get smaller until neither is so.
const tight = n => { const c = n.style.cssText, room = n.clientWidth; n.style.cssText += ';display:block;position:absolute;overflow-wrap:normal;width:min-content;max-width:none;flex:none'; const need = Math.ceil(n.getBoundingClientRect().width); n.style.cssText = c + ';overflow-wrap:normal'; const cut = n.scrollHeight > n.clientHeight + 3; n.style.cssText = c; return room > 0 && need > room || cut; };
export function whole(n, least = 13) { n.style.fontSize = ''; for (let f = parseFloat(getComputedStyle(n).fontSize) - 1; tight(n) && f >= least; f--) n.style.fontSize = f + 'px'; }
// The head of the walk on a narrow phone: no word of the place's name is broken. The word on the Options button goes first, then the letters get a little smaller; the real photo stands clear of the line under the name.
function head() {
  const W = $('walk'), n = $('wname'); if (W.hidden) return; W.classList.remove('slim'); n.style.fontSize = ''; if (tight(n)) W.classList.add('slim'); whole(n);
  const r = $('wreal'), y = $('wsub').getBoundingClientRect().bottom + 7; r.style.top = ''; if (!r.hidden && y > r.getBoundingClientRect().top) r.style.top = y + 'px';
}
function paint() {
  const W = walk(), on = touring(), held = mode === 'paused', A = document.activeElement, had = !!A && $('wbot').contains(A), was = $('wbot').dataset.mode; $('wbot').dataset.mode = mode; if (was !== mode && !$('wtext').classList.contains('open')) fit(); /* on the narrowest phones the words fold to one line or two by the mode (css/tour.css), so "More" is worked out again */ const slim = innerWidth < 350; $('wtour').textContent = on ? (slim ? 'Stop' : 'Stop the tour') : (slim ? 'Tour' : 'Guided tour'); $('wtour').setAttribute('aria-label', on ? 'Stop the tour' : 'Guided tour');   /* on the narrowest phones the short word keeps the button on the row of the other controls */
  [...$('wstops').children].forEach((b, j) => b.setAttribute('aria-pressed', String(W?.stop === j))); strip(W?.stop);
  const n = nextOf(W); $('wnextt').textContent = P?.see?.[n] ? `Next: ${P.see[n][0]}` : 'Next stop';
  if (on) { $('wprog').textContent = `${held ? 'Guided tour paused' : 'Guided tour'}, stop ${ti + 1} of ${P.see.length}`;
    $('wpauset').textContent = held ? (innerWidth >= 520 ? 'Resume guided tour' : 'Resume') : 'Pause'; $('wpause').setAttribute('aria-label', held ? 'Resume the guided tour' : 'Pause the guided tour'); $('wpausei').setAttribute('d', held ? PLAY : PAUSE); $('wpause').classList.toggle('go', held); $('wprev').disabled = ti === 0; bars(); }
  // a control that held the keyboard focus and is no longer there to use hands it to the main control of the bar as it is now
  if (had && (A.disabled || !A.getClientRects().length)) (mode === 'end' ? $('wfree') : on ? $('wpause') : $('wnext')).focus({ preventScroll: true });
}
// The row of numbers: the one of the stop the visitor stands at is kept in sight, and the row says whether more follow.
function strip(i) { const E = $('wstops'), b = E.children[i]; if (b && E.scrollWidth > E.clientWidth + 4) E.scrollTo({ left: b.offsetLeft - E.offsetLeft - E.clientWidth / 2 + b.offsetWidth / 2, behavior: reduced() ? 'auto' : 'smooth' }); edge(); }
function edge() { $('wstops').style.setProperty('--sx', $('wstops').scrollLeft + 'px'); const E = $('wstops'); E.classList.toggle('many', E.scrollWidth > E.clientWidth + 4); E.classList.toggle('end', E.scrollLeft + E.clientWidth > E.scrollWidth - 8); }
function bars() { const S = $('wseg').children; for (let j = 0; j < S.length; j++) S[j].firstChild.style.transform = `scaleX(${j < ti ? 1 : j > ti ? 0 : frac.toFixed(3)})`; }
const hush = () => { $('whint').classList.remove('on'); hintEnd = 0; };
// how to walk, said once in a session
function hint() {
  if (cd || mode !== 'free' || !api.inside()) return; if (told) return void tell(); told = true; try { sessionStorage.setItem('india3d.walkhint', '1'); } catch { }
  $('whint').textContent = coarse() ? 'Drag to look around. Use the joystick or tap the ground to walk.' : 'Click the ground to walk there, drag to look. Keys: W A S D or arrows, number keys for the stops.'; $('whint').className = 'on'; hintEnd = now() + (O.hint ?? 9) * 1000;
}
// A first visit to a headline place is counted in words, but never over the countdown or the hint: it waits (news) until the visitor walks alone
// and the hint has gone, and is then said in the same chip; a guided tour that runs to its end says it in its last panel instead (finish()).
let news = null;
const tell = () => { if (!news || cd || mode !== 'free' || !api.inside()) return; $('whint').textContent = news[0]; $('whint').className = 'on'; hintEnd = now() + 7000; news = null; };
export function first(n, k, all) { news = [`First time inside ${n}. You have stepped inside ${k} of ${all} places.`, `You have now stepped inside ${k} of ${all} places.`]; if (!hintEnd) tell(); }
function counting(s) { put($('whint'), h('span', null, 'Guided tour starts in '), h('b', null, String(s)), h('span', null, coarse() ? ' … touch to walk yourself' : ' … click or press a key to walk yourself')); $('whint').className = 'on cd'; }
function uncount() { if (!cd) return; cd = null; hush(); hint(); }

// ---- Options ----
// The panel starts under the top bar, however many lines that has (--t in css/tour.css); worked out when it opens and when the window changes.
const under = () => $('wopt').style.setProperty('--t', Math.round(Math.max($('wsub').getBoundingClientRect().bottom, $('woptb').getBoundingClientRect().bottom) + 8) + 'px');
function opt(v) {
  const E = $('wopt'), B = $('woptb'), was = E.classList.contains('open'); if (v === was) return; E.classList.toggle('open', v); E.inert = !v; B.setAttribute('aria-expanded', String(v)); $('walk').classList.toggle('opts', v);   /* where the panel is a sheet or a side column it takes the place of the bottom bar (css/tour.css) */
  if (v) { under(); $('woptx').focus({ preventScroll: true }); } else if (E.contains(document.activeElement)) B.focus({ preventScroll: true });   // the close button, not the month list: there, the letters used for walking would pick a month
}
export const esc = () => $('wopt').classList.contains('open') ? (opt(false), true) : false;   // Escape closes the panel first, and leaves only when it is closed

// ---- a picture to keep ----
const slug = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'place';
// The caption is part of the picture. A generated scene is always named as a typical model, never as the place itself, and no model is passed off as a photograph.
function label(x, w, hh, p) {
  const u = Math.max(13, Math.round(Math.min(w, hh * 1.5) / 46)), pad = Math.round(u * .9), font = getComputedStyle(document.body).fontFamily || 'sans-serif', text = p.gen ? `Typical model (a typical ${p.gen.label}), not a likeness of this place. India 3D travel map.` : `${p.st ? p.st + '. ' : ''}A 3D model, not a photograph. India 3D travel map.`;
  x.font = `500 ${u}px ${font}`; const L = ['']; for (const word of text.split(' ')) { const t = L[L.length - 1] ? L[L.length - 1] + ' ' + word : word; if (x.measureText(t).width > w - 2 * pad && L[L.length - 1]) L.push(word); else L[L.length - 1] = t; }
  const H = pad * 2 + u * 1.75 + L.length * u * 1.3, g = x.createLinearGradient(0, hh - H * 1.5, 0, hh); g.addColorStop(0, 'rgba(6,25,31,0)'); g.addColorStop(.45, 'rgba(6,25,31,.62)'); g.addColorStop(1, 'rgba(6,25,31,.86)'); x.fillStyle = g; x.fillRect(0, hh - H * 1.5, w, H * 1.5);
  x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; L.forEach((t, i) => x.fillText(t, pad, hh - pad - (L.length - 1 - i) * u * 1.3)); x.font = `700 ${Math.round(u * 1.4)}px ${font}`; let name = p.n; while (name.length > 8 && x.measureText(name).width > w - 2 * pad) name = name.slice(0, -2).trimEnd() + '…'; x.fillText(name, pad, hh - pad - L.length * u * 1.3 - u * .3);
  return `${p.n}. ${text}`;
}
async function snap() {
  const W = walk(), p = P; if (!W?.scene || !W.on || !p) return; let c, said;
  try { if (W.hud) W.hud.visible = false; W.tick(0, W.uT.value); const s = W.r.domElement; c = document.createElement('canvas'); c.width = s.width; c.height = s.height; const x = c.getContext('2d'); x.drawImage(s, 0, 0); said = label(x, c.width, c.height, p); if (W.hud) W.hud.visible = true; }   // one frame is drawn and read in the same task: the renderer does not keep its drawing buffer
  catch (e) { console.error(e); return api.toast('The picture could not be made'); }
  const name = `${slug(p.n)}${p.gen ? '-typical-model' : '-3d-model'}.jpg`, blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); if (!blob) return api.toast('The picture could not be made');
  shot = { name, w: c.width, h: c.height, caption: said, bytes: blob.size };
  try {
    if (window.claude?.use) { const d = await window.claude.use('downloads'); if (!d) return api.toast('Pictures cannot be saved from this view'); await d.save({ filename: name, data: blob }); }
    else { const a = h('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    api.toast(p.gen ? 'Picture of the typical model saved' : 'Picture saved');
  } catch (e) { if (e?.code !== 'declined') api.toast('The picture was not saved'); }   // a visitor who says no to the download is not told about it again
}

// ---- called by js/app.js ----
// a: { walk(), inside(), say(title, text), speak(i): say stop i aloud when sound is on, busy(): still speaking, leave(), toast(text), another(): { n, sub, go() } or null }
export function init(a) {
  api = a; try { told = !!sessionStorage.getItem('india3d.walkhint'); } catch { }
  $('wtour').onclick = () => touring() ? quit() : start(false);
  $('wnext').onclick = () => { const W = walk(); if (!W?.on) return; const n = nextOf(W); if (mode === 'end') mode = 'free'; if (leg && leg.path && !leg.tour && !leg.nudge && leg.to === n) { gen++; jump(W, n, false); } else go(n, false); };   // a second press does not wait for the walk
  $('wprev').onclick = () => advance(-1); $('wfwd').onclick = () => advance(1); $('wpause').onclick = () => mode === 'tour' ? pause() : resume();
  $('wfree').onclick = () => quit(); $('wmap').onclick = () => api.leave(); $('wmore').onclick = () => more?.go();
  $('woptb').onclick = () => opt(!$('wopt').classList.contains('open')); $('woptx').onclick = () => opt(false); $('wshot').onclick = snap;
  $('wmoreb').onclick = () => { const o = $('wtext').classList.toggle('open'); $('wmoreb').firstChild.textContent = o ? 'Less' : 'More'; $('wmoreb').setAttribute('aria-expanded', String(o)); };
  // the automatic start is called off by any touch, click or key
  const sndKey = e => !!e.target?.closest?.('#wsnd');   // turning the sound on or off does not call off the tour that is about to start
  $('walk').addEventListener('pointerdown', e => { if (!sndKey(e)) uncount(e); }, true); addEventListener('keydown', e => { if (cd && !sndKey(e) && api.inside() && !['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) uncount(); }, true);
  $('stage').addEventListener('pointerdown', e => { if (api.inside() && !$('walk').hidden && $('wopt').classList.contains('open')) { opt(false); e.stopImmediatePropagation(); } }, true);   // the tap that closes Options is not also a step: it never reaches the engine
  $('wmonth').addEventListener('change', () => { leg = null; gen++; if (mode === 'tour') pause(); ways = new Map(); });   // the scene is built again for the month
  $('wpano').addEventListener('click', () => { uncount(); if (mode === 'tour') pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { uncount(); if (mode === 'tour') pause(); } });
  addEventListener('resize', () => { if (api.inside()) { paint(); if (!$('wtext').classList.contains('open')) fit(); if ($('wopt').classList.contains('open')) under(); } });
  let due = 0; const again = () => { due ||= requestAnimationFrame(() => { due = 0; if (!api.inside()) return; head(); if (!$('wtext').classList.contains('open')) fit(); }); }, MO = new MutationObserver(again); for (const i of ['wtext', 'wname', 'wsub']) MO.observe($(i), { childList: true, characterData: true, subtree: true });   // measured again once the words stand there in the visitor's language
  document.fonts?.addEventListener?.('loadingdone', again); addEventListener('resize', again);
  const J = $('joy'), rest = () => { clearTimeout(J._t); J._t = setTimeout(() => J.classList.remove('used'), 1800); };   // the stick is faint until it is used
  J.addEventListener('pointerdown', () => { clearTimeout(J._t); J.classList.add('used'); }); J.addEventListener('pointerup', rest); J.addEventListener('pointercancel', rest);
}
// the scene of place p is on screen; at: the stop the visitor asked for, if any
export function entered(p, at) {
  const W = walk(); P = p; mode = 'free'; leg = jumping = dwell = cd = news = null; ti = 0; frac = 0; gen++; ways = new Map(); more = null; if (W) { W.tour = false; if (at != null) W.stop = at; } hush(); opt(false);
  $('wstops').onscroll = edge; $('wstops').scrollLeft = 0;
  put($('wstops'), p.see.map(([t], i) => h('button', { type: 'button', 'aria-pressed': 'false', 'aria-label': `Stop ${i + 1}: ${t}`, title: t, on: { click: () => walk()?.goStop(i) } }, String(i + 1))));
  paint(); last = now(); setTimeout(fit, 0);   // the first words are put in by js/app.js right after this
  if (at == null && auto()) { cd = { t0: 0, n: 0, s: -1 }; if (W) ahead(W, 0); } else hint();
}
export function left() { mode = 'free'; leg = jumping = dwell = cd = news = null; gen++; ways = new Map(); P = null; hush(); opt(false); }
// the engine has put the visitor at stop i: a stop button, a number key, or the tour's own fade
export function stop(i) {
  const W = walk(), j = jumping;
  if (j && j.to === i) { jumping = null; if (j.tour && mode === 'tour') stay(W, i); }                              // the fade this file asked for has arrived
  else if (mode !== 'free') { mode = 'free'; leg = dwell = null; gen++; if (W) W.tour = false; hint(); }        // the visitor chose a stop: they are walking by themselves now
  fit(); paint(); if (W?.on && P) ahead(W, mode === 'tour' ? i + 1 : (i + 1) % P.see.length);
}
// the visitor has taken over: a drag, the stick, a movement key, a stop button
export function touched() { uncount(); if (leg && !leg.nudge) { leg = null; gen++; } if (mode === 'tour') pause(); }
export function tick(t = now()) {
  const W = walk(); if (!W?.on || !P) { last = t; return; } const dt = Math.min(1, Math.max(0, (t - last) / 1000)); last = t;
  if (cd) { if (!cd.t0) { if (!$('fade').classList.contains('on') && ++cd.n > 1) cd.t0 = t + 280; }   // the clock starts when the scene is really on screen
    else { const w = O.wait ?? 3, s = Math.min(Math.ceil(w), Math.ceil(w - (t - cd.t0) / 1000)); if (s <= 0) start(true); else if (s !== cd.s) counting(cd.s = s); } }   // three seconds, counted down in the chip
  if (leg?.path) follow(W, t, dt);
  else if (mode === 'tour' && dwell) { frac = Math.min(1, (t - dwell.t0) / dwell.ms); if (frac >= 1 && !(api.busy() && t - dwell.t0 < 45000)) advance(1); }   // sound on: it also waits for the words to be spoken
  if (mode === 'tour') { W.tour = true; W.tt = 0; W.ti = ti; bars(); }   // while its tour flag is up the engine turns the view slowly; its own nine-second timer is held at zero, because the clock here decides when to move on
  else if (mode === 'end' && moving(W)) quit();
  if (!leg && !jumping && mode !== 'tour') unstick(W, t);
  if (hintEnd && t > hintEnd) { hush(); tell(); }
}

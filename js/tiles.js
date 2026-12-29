// The satellite and street layers: real map tiles in Web Mercator (EPSG:3857), 256 x 256 pixels each, laid out here without a map
// library. They are a second face of the same map. While one of them is open, the 3D map (js/map.js) rests, and everything the page
// asks of it (go to a place, show all of India, zoom, turn north, a search, a trip) is done here; changing back hands the same
// spot, zoom and turn over. Loaded only when a visitor picks a layer, so a visit without them asks nothing of the tile servers.
import { h } from './dom.js';
import { CONFIG } from '../config.js';

const T = 256, ZMIN = 3, ZMAX = 19, PER = 1400, TILT = 24 * Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mx = lon => lon / 360 + .5, my = lat => .5 - Math.asinh(Math.tan(lat * Math.PI / 180)) / (2 * Math.PI);
export const lonOf = x => (x - .5) * 360, latOf = y => Math.atan(Math.sinh((.5 - y) * 2 * Math.PI)) * 180 / Math.PI;

// ---- the providers ----
// Esri: with a key of ArcGIS Location Platform in config.js the tiles come from the service made for websites; without one, from the
// open address of World Imagery, which Esri does not offer for commercial use. blankTile=false answers "not there" where there is no
// picture that close, in place of a grey "no data" tile; the nearest coarser picture is then shown larger.
const ESRI = CONFIG.ESRI_API_KEY ? ['https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/', '&token=' + encodeURIComponent(CONFIG.ESRI_API_KEY)] : ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/', ''];
const a = (href, t) => h('a', { href, target: '_blank', rel: 'noopener', 'data-notr': true }, t);
export const LAYERS = {
  satellite: { url: (x, y, z) => `${ESRI[0]}${z}/${y}/${x}?blankTile=false${ESRI[1]}`, sharp: .75, deeper: true, credit: () => [a('https://www.esri.com/', 'Powered by Esri'), ' · ', h('span', { 'data-notr': true }, 'Esri, Vantor, Earthstar Geographics, and the GIS User Community')] },
  street: { url: (x, y, z) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`, sharp: 0, deeper: false, credit: () => [a('https://www.openstreetmap.org/copyright', '© OpenStreetMap contributors'), ' · ', h('a', { href: 'https://www.openstreetmap.org/fixthemap', target: '_blank', rel: 'noopener' }, 'Report a map issue')] }
};

// the smooth way between two views that first draws back, then comes closer (van Wijk and Nuij, 2003); w: how much of the world is seen
function flight(x0, y0, w0, x1, y1, w1) {
  const r2 = 2, r = Math.SQRT2, d = Math.hypot(x1 - x0, y1 - y0); if (d < w0 * 1e-4) { const S = Math.log(w1 / w0) / r; return { S: Math.abs(S), at: t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, w0 * Math.exp(r * S * t)] }; }
  const b0 = (w1 * w1 - w0 * w0 + r2 * r2 * d * d) / (2 * w0 * r2 * d), b1 = (w1 * w1 - w0 * w0 - r2 * r2 * d * d) / (2 * w1 * r2 * d), q0 = Math.asinh(-b0), q1 = Math.asinh(-b1), S = (q1 - q0) / r;
  return { S, at: t => { const s = t * S, u = clamp(w0 / (r2 * d) * (Math.cosh(q0) * Math.tanh(r * s + q0) - Math.sinh(q0)), 0, 1); return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, w0 * Math.cosh(q0) / Math.cosh(r * s + q0)]; } };
}

export class TileMap {
  // map: the 3D map. ui: { pick(id), thumb(img, id), rows(): local sights, near(): the module of the local sights, turned(angle), left() }
  constructor(map, ui) {
    this.map = map; this.ui = ui; this.on = false; this.kind = ''; this.x = this.y = .5; this.zoom = 5; this.b = 0; this.tilt = 0; this.flat = false; this.levels = new Map(); this.none = new Set(); this.P = new Map(); this.tagN = [];
    this.el = h('div', { id: 'tiles', tabindex: '0', role: 'application', 'aria-label': 'Satellite and street map. Drag to move, scroll or pinch to zoom, right-drag to turn. Every place is also in the list.', hidden: true },
      this.plane = h('div', { class: 'tplane' }), this.cv = h('canvas', { class: 'tlines', 'aria-hidden': 'true' }), this.pins = h('div', { class: 'tpins', 'aria-hidden': 'true' }), this.note = h('p', { class: 'tnote', role: 'status', hidden: true }), this.cr = h('p', { class: 'tcredit' }));
    document.getElementById('stage').after(this.el); this.input(); new ResizeObserver(() => { if (this.on) this.size(); }).observe(this.el); addEventListener('online', () => { this.none.clear(); this.retry(); });
  }
  // ---- where things stand on the screen ----
  get S() { return T * 2 ** this.zoom; }
  size() { this.w = this.el.clientWidth || innerWidth; this.hh = this.el.clientHeight || innerHeight; this.moved = true; }
  // The point of the map in the middle of what the panel leaves free: [x, y] on the page. The plane is tilted and turned about it.
  mid() { const p = this.pe || this.map.pad; return [(this.w + p[0]) / 2, (this.hh - p[1] + p[2]) / 2]; }
  // map (0..1, 0..1) → screen, the same sum the browser does for perspective(1400px) rotateX(tilt) rotateZ(turn)
  out(x, y) { const S = this.S, dx = (x - this.x) * S, dy = (y - this.y) * S, X = dx * this.cb - dy * this.sb, Y = dx * this.sb + dy * this.cb, k = PER / Math.max(60, PER - Y * this.st); return [this.cx + X * k, this.cy + Y * this.ct * k, k]; }
  // screen → map
  in(sx, sy) { const X = sx - this.cx, Y = Math.max(sy - this.cy, -PER * this.ct / Math.max(this.st, 1e-6) * .8), v = PER * Y / (PER * this.ct + Y * this.st), k = PER / (PER - v * this.st), u = X / k, S = this.S; return [this.x + (u * this.cb + v * this.sb) / S, this.y + (v * this.cb - u * this.sb) / S]; }
  trig() { const m = this.mid(); this.cx = m[0]; this.cy = m[1]; this.cb = Math.cos(this.b); this.sb = Math.sin(this.b); this.ct = Math.cos(this.tilt); this.st = Math.sin(this.tilt); }
  hold(x, y, sx, sy) { const n = this.in(sx, sy); this.x += x - n[0]; this.y = clamp(this.y + y - n[1], .02, .98); const far = Math.floor(this.x); if (far) { this.x -= far; for (const L of this.levels.values()) { const N = far * 2 ** L.z, m = new Map(); L.ox -= N; for (const t of L.tiles.values()) { t.x -= N; m.set(t.x + '/' + t.y, t); } L.tiles = m; } } this.moved = true; }
  // ---- the 3D map's views, translated ----
  span() { return (this.map.X(this.map.b[2]) - this.map.X(this.map.b[0])) / (this.map.b[2] - this.map.b[0]) * 360; }   // the width of the whole world in units of the 3D map
  zoomOf(d) { return d <= 4.2 ? 16 : clamp(Math.log2(this.map.hh / (2 * d * Math.tan(this.map.cam.fov * Math.PI / 360)) * this.span() / T), ZMIN, ZMAX); }
  farOf(z) { return clamp(this.map.hh * this.span() / (T * 2 ** z * 2 * Math.tan(this.map.cam.fov * Math.PI / 360)), 3.6, 330); }
  geo(X, Z) { const m = this.map, w = m.X(m.b[2]) * 2; return [(m.b[0] + (X / w + .5) * (m.b[2] - m.b[0])) / 360 + .5, .5 - (m.Y1 - (Z / m.H + .5) * (m.Y1 - m.Y0)) / (2 * Math.PI)]; }
  // ---- on and off ----
  open(kind) {
    const m = this.map, L = LAYERS[kind]; if (!L) return; const first = !this.on; if (first && m.fly) { m.cam.position.copy(m.fly.v.p); m.ctl.target.copy(m.fly.v.t); m.fly.ok?.(); m.fly = null; }   // it was on its way somewhere: that is the view to keep
    if (first) { this.on = true; this.home = m.atHome; m.skip('stay'); if (m.follow) { m.follow = false; m.ui.follow?.(false); } m.on = false; m.ctl.enabled = false; this.el.hidden = false; this.pe = m.pad.slice(); this.size(); const t = m.ctl.target, d = m.cam.position.distanceTo(t); [this.x, this.y] = this.geo(t.x, t.z); this.zoom = clamp(Math.log2(m.hh / (2 * d * Math.tan(m.cam.fov * Math.PI / 360)) * this.span() / T), ZMIN, ZMAX); this.b = m.az(); this.tilt = 0; this.vx = this.vy = 0; this.fly = this.zt = null; this.take(); this.ui.near()?.watch(() => this.on ? { lat: latOf(this.y), lon: lonOf(this.x), D: this.farOf(this.zoom) } : null); if (m.sel && d < 20 && Math.hypot(m.sel.x - t.x, m.sel.z - t.z) < d * .4) this.goTo(mx(m.sel.p.lon), my(m.sel.p.lat), Math.max(this.zoom, 16)); }
    if (kind !== this.kind) { this.clear(); this.kind = kind; this.el.dataset.layer = kind; this.say(''); this.lz = null; this.cr.replaceChildren(...L.credit()); }
    this.moved = this.dirty = true;
  }
  close() {
    if (!this.on) return; const m = this.map; if (this.fly) { const F = this.fly; this.x = F.x; this.y = F.y; this.zoom = F.z; this.b = F.b; } this.on = false; for (const k of this.took) delete m[k]; this.done?.(); this.done = this.fly = null; this.el.hidden = true; this.clear(); this.kind = ''; m.on = true; m.ctl.enabled = true; this.ui.left?.();
    if (this.home) m.home(0); else { const lon = lonOf(this.x), lat = latOf(this.y), d = this.farOf(this.zoom); m.go(m.view(m.X(clamp(lon, m.b[0], m.b[2])), m.Z(clamp(lat, m.b[1], m.b[3])), d, d > 60 ? .45 : .8, this.b), 0); } m.dirty = true;
  }
  // What the page asks of the 3D map is done here while a layer is open. Only the moves are taken over; filters, crowds, the trip and the chosen place are read from it.
  take() { const m = this.map, on = { go: (v, s = 1.6) => { m.atHome = this.home = false; return this.goTo(...this.geo(v.t.x, v.t.z), this.zoomOf(v.p.distanceTo(v.t)), s); }, home: s => { const v = m.view(...m.homeAt()), r = this.goTo(...this.geo(v.t.x, v.t.z), this.zoomOf(v.p.distanceTo(v.t)), s ?? 1.4, 0); m.atHome = this.home = true; return r; }, flyTo: id => { const o = m.by[id]; m.atHome = this.home = false; return this.goTo(mx(o.p.lon), my(o.p.lat), 16); }, zoom: k => this.step(-Math.log2(k)), north: () => { this.nor = true; this.moved = true; } }; this.took = Object.keys(on); Object.assign(m, on); }
  goTo(x, y, z, s = 1.6, b = this.b) {
    this.done?.(); this.done = null; this.vx = this.vy = 0; this.zt = null; this.hs = null; z = clamp(z, ZMIN, ZMAX); this.moved = true;
    if (!s || this.map.still) { this.x = x; this.y = y; this.zoom = z; this.b = b; this.fly = null; return Promise.resolve(); }
    const f = flight(this.x, this.y, 2 ** -this.zoom, x, y, 2 ** -z), b0 = this.b; return new Promise(ok => { this.done = ok; this.fly = { f, u: 0, s: clamp(f.S * .34, .35, 2.3), z, x, y, b0, b }; });
  }
  step(dz, sx = this.cx, sy = this.cy) { this.stop(); this.home = this.map.atHome = false; this.zt = { z: clamp((this.zt?.z ?? this.zoom) + dz, ZMIN, ZMAX), sx, sy }; }
  stop() { if (this.fly) { this.fly = null; this.done?.(); this.done = null; } this.nor = false; }
  setFlat(v) { this.flat = v; this.moved = true; }
  say(t, again) { this.note.hidden = !t; this.note.replaceChildren(...t ? [h('span', null, t), again ? h('button', { type: 'button', on: { click: () => { this.none.clear(); this.say(''); this.retry(); } } }, 'Try again') : ''] : []); }
  // ---- a frame ----
  tick(dt) {
    const m = this.map; if (m.follow) { this.ui.leave(); return; }   // following the route is something the 3D map does
    if (m.dirty) { m.dirty = false; this.dirty = true; } const N = this.ui.near(), nk = N ? `${N.current()},${N.ready()},${m.dq}` : ''; if (nk !== this.nk) { this.nk = nk; this.trig(); this.locals(); this.dirty = true; } N?.follow?.(performance.now());
    const p = m.pad, e = this.pe; if (e.some((v, i) => Math.abs(v - p[i]) > .5)) { const k = m.still ? 1 : 1 - Math.exp(-dt * 12); for (let i = 0; i < 3; i++) e[i] += (p[i] - e[i]) * k; this.moved = true; }
    const want = this.flat ? 0 : TILT; if (Math.abs(this.tilt - want) > 1e-4) { this.tilt = m.still || Math.abs(this.tilt - want) < .002 ? want : this.tilt + (want - this.tilt) * (1 - Math.exp(-dt * 7)); this.moved = true; }
    this.trig();
    if (this.nor) { let d = Math.atan2(Math.sin(this.b), Math.cos(this.b)); d *= m.still ? 0 : Math.exp(-dt * 8); if (Math.abs(d) < .003) { d = 0; this.nor = false; } this.b = d; this.trig(); this.moved = true; }
    if (this.fly) { const F = this.fly; F.u = Math.min(1, F.u + dt / F.s); const t = F.u < .5 ? 2 * F.u * F.u : 1 - (2 - 2 * F.u) ** 2 / 2, [x, y, w] = F.f.at(t); this.x = x; this.y = y; this.zoom = clamp(-Math.log2(w), ZMIN, ZMAX); this.b = F.b0 + (F.b - F.b0) * t; this.moved = true; if (F.u >= 1) { this.x = F.x; this.y = F.y; this.zoom = F.z; this.b = F.b; this.fly = null; const ok = this.done; this.done = null; ok?.(); } this.trig(); }
    else if (this.zt) { const Z = this.zt, q = this.in(Z.sx, Z.sy), g = Z.z - this.zoom; this.zoom = m.still || Math.abs(g) < .004 ? Z.z : this.zoom + g * (1 - Math.exp(-dt * 13)); this.hold(q[0], q[1], Z.sx, Z.sy); if (this.zoom === Z.z) this.zt = null; }
    else if (!this.F.size && (this.vx || this.vy)) { const q = this.in(this.cx, this.cy), k = Math.exp(-dt * 4.5); this.hold(q[0], q[1], this.cx + this.vx * dt, this.cy + this.vy * dt); this.vx *= k; this.vy *= k; if (Math.hypot(this.vx, this.vy) < 12 || m.still) this.vx = this.vy = 0; }
    if (this.moved) { this.moved = false; this.dirty = true; this.lay(); this.ui.turned?.(this.b); this.late = performance.now() + 120; }
    if (this.late && performance.now() > this.late) { this.late = 0; this.lay(); this.locals(); this.dirty = true; }
    if (this.dirty) { this.dirty = false; this.lines(); this.marks(); }
  }
  // ---- the tiles ----
  clear() { for (const L of this.levels.values()) { for (const t of L.tiles.values()) this.drop(t); L.el.remove(); } this.levels.clear(); }
  drop(t) { t.gone = true; clearTimeout(t.w); if (!t.ok) t.im.removeAttribute('src'); t.el.remove(); }
  lay() {
    const L = LAYERS[this.kind]; this.plane.style.transform = `translate(${this.cx}px,${this.cy}px) perspective(${PER}px) rotateX(${this.tilt}rad) rotateZ(${this.b}rad)`;
    const dpr = devicePixelRatio || 1, more = dpr >= 1.5 ? L.sharp : 0, F = this.fly, l1 = F && Math.abs(F.z - this.zoom) < .5 ? F.z : null, busy = l1 == null && (F || this.zt || this.F.size === 2);
    // While the map is zooming, the pictures there are get larger or smaller; new ones are asked for only every few levels, and the right ones when it rests. That spares the servers and the visitor's data.
    let z = clamp(Math.round((l1 ?? this.zoom) + more - (busy && F ? 2 : 0)), 2, ZMAX); if (busy && this.lz != null && z - this.lz < 3 && z - this.lz > -2) z = this.lz; const l0 = this.pe[0] > 60 ? this.pe[0] - 20 : 0, b0 = this.hh - Math.max(0, this.pe[1] > 120 ? this.pe[1] - 20 : 0);
    let n, want; const C = [this.in(l0, 0), this.in(this.w, 0), this.in(l0, b0), this.in(this.w, b0)], lo = i => Math.min(...C.map(c => c[i])), hi = i => Math.max(...C.map(c => c[i]));
    for (; ; z--) { n = 2 ** z; want = []; const x0 = Math.floor(lo(0) * n), x1 = Math.floor(hi(0) * n), y0 = Math.max(0, Math.floor(lo(1) * n)), y1 = Math.min(n - 1, Math.floor(hi(1) * n)), px = T * 2 ** (this.zoom - z); if ((x1 - x0 + 1) * (y1 - y0 + 1) < 3000) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = this.out((x + .5) / n, (y + .5) / n), r = px * c[2] * .75; if (c[0] < l0 - r || c[0] > this.w + r || c[1] < -r || c[1] > b0 + r) continue; want.push([x, y, Math.hypot(c[0] - this.cx, c[1] - this.cy)]); } if (want.length && want.length <= 240 || z <= 2) break; }   // a very large, very sharp screen gets the next coarser level rather than gaps at its edges
    this.lz = z;
    let V = this.levels.get(z); if (!V) { V = { z, tiles: new Map(), el: h('div', { class: 'tlevel' }), ox: Math.floor(this.x * n), oy: Math.floor(this.y * n) }; this.levels.set(z, V); let before = null; for (const o of this.levels.values()) if (o.z > z && (!before || o.z < before.z)) before = o; this.plane.insertBefore(V.el, before?.el || null); }
    want.sort((p, q) => p[2] - q[2]); const seen = new Set(), now = performance.now(); let all = true;
    for (const [x, y] of want) { const k = x + '/' + y; seen.add(k); let t = V.tiles.get(k); if (!t) { t = this.tile(V, x, y); V.tiles.set(k, t); } if (!t.ok || now - t.ok < 230) all = false; }   // the old pictures stay until the new ones have faded in
    for (const [k, t] of V.tiles) if (!seen.has(k)) { this.drop(t); V.tiles.delete(k); }   // outside the screen: taken away
    // pictures of the other levels stay under or over the new ones only until those are there
    for (const [q, o] of this.levels) { const s = 2 ** (this.zoom - q), N = 2 ** q; if (o !== V) { if (all) { for (const t of o.tiles.values()) this.drop(t); o.el.remove(); this.levels.delete(q); continue; } for (const [k, t] of o.tiles) { const c = this.out((t.x + .5) / N, (t.y + .5) / N), r = T * s * c[2]; if (!t.ok || c[0] < -r || c[0] > this.w + r || c[1] < -r || c[1] > this.hh + r) { this.drop(t); o.tiles.delete(k); } } } o.el.style.transform = `translate(${(o.ox / N - this.x) * this.S}px,${(o.oy / N - this.y) * this.S}px) scale(${s})`; }
  }
  tile(V, x, y) {
    const n = 2 ** V.z, X = ((x % n) + n) % n, L = LAYERS[this.kind], im = h('img', { alt: '', draggable: 'false', decoding: 'async' }), t = { x, y, im, ok: 0, up: 0, n: 0, miss: [], el: h('div', { class: 'tt', style: `left:${(x - V.ox) * T}px;top:${(y - V.oy) * T}px` }, im) }, key = () => `${V.z - t.up}/${X >> t.up}/${y >> t.up}`;
    t.ask = () => { clearTimeout(t.w); t.dead = false; while (L.deeper && V.z - t.up > 10 && this.none.has(key())) t.up++; const u = t.up, k = 2 ** u; im.style.cssText = u ? `width:${T * k}px;height:${T * k}px;left:${-(X % k) * T}px;top:${-(y % k) * T}px` : ''; im.src = L.url(X >> u, y >> u, V.z - u); };
    im.onload = () => { if (t.gone) return; t.ok = performance.now(); for (const k of t.miss) this.none.add(k); t.miss = []; t.el.classList.add('on'); this.late = t.ok + 250; this.health(); };
    // A browser does not say whether a picture is missing or the network is. Only when a coarser picture of the same spot does arrive was the finer one really missing, and is then not asked for again.
    im.onerror = () => { if (t.gone) return; if (L.deeper && V.z - t.up > 10 && navigator.onLine !== false) { t.miss.push(key()); t.up++; t.ask(); return; } t.up = 0; t.miss = []; t.dead = true; t.w = setTimeout(() => { if (!t.gone) t.ask(); }, [2, 5, 12, 30][Math.min(3, t.n++)] * 1000); this.health(); };
    t.ask(); V.el.append(t.el); return t;
  }
  health() { const V = this.levels.get(this.lz); if (!V) return; let bad = 0, all = 0; for (const t of V.tiles.values()) { all++; if (!t.ok && (t.dead || t.n)) bad++; } if (all && bad >= all * .4) { if (this.note.hidden) this.say('The map pictures could not be loaded. Check your internet connection.', true); } else if (!this.note.hidden) this.say(''); }
  retry() { for (const L of this.levels.values()) for (const t of L.tiles.values()) if (t.dead) { t.n = 0; t.ask(); } }
  // ---- borders and the trip, drawn over the tiles ----
  // India's outline and the states come from the same data as the 3D map; it is a drawing for the whole country, so it steps back once a town fills the screen.
  border() { if (this.bd) return this.bd; const E = new Map(); for (const s of this.map.geo.states) for (const r of s.p) for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; if (p[0] === q[0] && p[1] === q[1]) continue; const k = p < q ? p + '|' + q : q + '|' + p, o = E.get(k); if (o) o[4]++; else E.set(k, [mx(p[0]), my(p[1]), mx(q[0]), my(q[1]), 1]); } return this.bd = [...E.values()]; }
  lines() {
    const c = this.cv, r = Math.min(2, devicePixelRatio || 1), W = Math.round(this.w * r), H = Math.round(this.hh * r); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const g = this.g2 ||= c.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, this.w, this.hh); g.lineCap = g.lineJoin = 'round';
    const f = clamp(10.2 - this.zoom, 0, 1), sat = this.kind === 'satellite'; if (f) for (const [n, w, col] of [[2, 1, sat ? '#ffffff99' : '#0b2a3355'], [1, 2.2, sat ? '#ffd9c7' : '#c4522c']]) { g.globalAlpha = f; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (const e of this.border()) { if (e[4] !== n) continue; const p = this.out(e[0], e[1]), q = this.out(e[2], e[3]); if (Math.max(p[0], q[0]) < 0 || Math.min(p[0], q[0]) > this.w || Math.max(p[1], q[1]) < 0 || Math.min(p[1], q[1]) > this.hh) continue; g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); } g.stroke(); } g.globalAlpha = 1;
    const R = this.map.curves; if (R?.length) { if (this.rk !== R) { this.rk = R; this.rp = R.map(o => ({ m: o.m, p: Array.from({ length: 41 }, (_, i) => { const v = o.c.getPoint(i / 40); return this.geo(v.x, v.z); }) })); } for (const [w, over] of [[6, '#ffffff'], [3.4, null]]) for (const o of this.rp) { g.strokeStyle = over || ({ train: '#5b2a86', flight: '#0b4f6c', boat: '#0e7490' }[o.m] || '#c4522c'); g.lineWidth = w; g.setLineDash(!over && o.m === 'flight' ? [9, 8] : []); g.beginPath(); o.p.forEach((q, i) => { const s = this.out(q[0], q[1]); i ? g.lineTo(s[0], s[1]) : g.moveTo(s[0], s[1]); }); g.stroke(); } g.setLineDash([]); }
  }
  // ---- the places ----
  // They stand in a layer of their own that is neither tilted nor turned, at the spot worked out for them: so names and pictures stay upright and sharp however the map is turned.
  pin(o) { let e = this.P.get(o.p.id); if (!e) { const im = h('img', { alt: '', width: 72, height: 54, draggable: 'false' }), el = h('div', { class: 'tpin', 'data-id': o.p.id }, h('i', null, im, h('em', { 'data-notr': true })), h('span', null, h('b', null, o.p.n), h('small'))); if (o.own) el.setAttribute('data-stop', ''); else this.ui.thumb(im, o.p.id); this.pins.append(el); e = { el, num: el.querySelector('em'), sm: el.querySelector('small'), ring: el.firstChild, lb: el.lastChild }; this.P.set(o.p.id, e); } return e; }
  marks() {
    const m = this.map, near = this.zoom > 13.5, B = [], put = [], hit = (x0, y0, x1, y1) => B.some(b => x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1]);
    for (const o of m.P) { const s = o.on || o === m.sel || m.nums?.has(o.p.id) ? this.out(mx(o.p.lon), my(o.p.lat)) : null; if (!s || s[0] < -60 || s[0] > this.w + 60 || s[1] < -20 || s[1] > this.hh + 70) { const e = this.P.get(o.p.id); if (e && !e.off) { e.off = true; e.el.style.display = 'none'; } continue; } put.push([o, s]); }
    // stops of the trip that are local sights, and the city it starts from, have no place of their own on the 3D map either: they are marked while the trip is open
    if (this.pk !== m.pts) { this.pk = m.pts; for (const o of this.own || []) { this.P.get(o.p.id)?.el.remove(); this.P.delete(o.p.id); } this.own = [...m.pts || []].filter(([id]) => !m.by[id]).map(([id, q]) => ({ p: { id, n: q.n }, own: this.geo(q.x, q.z), lc: '#c4522c', txt: '', rank: 9e4 })); }
    for (const o of this.own || []) put.push([o, this.out(...o.own)]);
    put.sort((p, q) => m.pr(q[0]) - m.pr(p[0]));
    for (let i = 0; i < put.length; i++) { const [o, s] = put[i], e = this.pin(o), no = m.nums?.get(o.p.id); if (e.off !== false) { e.off = false; e.el.style.display = ''; }
      if (e.txt !== o.txt) { e.txt = o.txt; e.sm.textContent = o.txt || ''; e.w = 0; } if (e.c !== o.lc) { e.c = o.lc; e.ring.style.setProperty('--c', o.lc); } if (e.no !== no) { e.no = no; e.num.textContent = no || ''; e.el.classList.toggle('no', !!no); } if (!e.w) e.w = e.lb.offsetWidth || 0;
      const x = s[0], y = s[1], sel = o === m.sel, big = sel || no || o.own || !hit(x - 17, y - 46, x + 17, y), w = e.w / 2, name = big && w && (sel || near || !hit(x - w, y + 2, x + w, y + 38)); if (big) B.push([x - 17, y - 46, x + 17, y]); else B.push([x - 5, y - 5, x + 5, y + 5]); if (name) B.push([x - w, y + 2, x + w, y + 38]);
      const cls = `${big ? '' : ' dot'}${name ? ' nm' : ''}${sel ? ' sel' : ''}${no ? ' no' : ''}`; if (e.cls !== cls) { e.cls = cls; e.el.className = 'tpin' + cls + (o.own ? ' own' : ''); } e.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; e.el.style.zIndex = sel ? 9999 : big ? 500 - i : 1; }
    for (const e of this.tagN) { const s = this.out(e.x, e.y), gone = s[0] < this.pe[0] + 6 || s[0] > this.w + 20 || s[1] < -20 || s[1] > this.hh + 20; if (e.off !== gone) { e.off = gone; e.el.style.display = gone ? 'none' : ''; } if (gone) continue; const w = e.w ||= e.lb.offsetWidth / 2, cur = e.i === this.ui.near()?.current?.(), nm = cur || !hit(s[0] - w, s[1] + 7, s[0] + w, s[1] + 27); if (nm) B.push([s[0] - w, s[1] + 7, s[0] + w, s[1] + 27]); e.el.className = `tloc${nm ? ' nm' : ''}${cur ? ' sel' : ''}`; e.el.style.transform = `translate3d(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px,0)`; }
  }
  // the local sights round the middle of the map, best known first; only once the map is close enough to tell them apart
  locals() {
    const N = this.ui.near(), want = []; if (N?.ready() && this.zoom >= 11 && this.map.dq !== 0 || N?.current?.() >= 0) { const c = N.current?.() ?? -1, C = [[0, 0], [this.w, 0], [0, this.hh], [this.w, this.hh]].map(p => this.in(...p)), x0 = Math.min(...C.map(p => p[0])), x1 = Math.max(...C.map(p => p[0])), y0 = Math.min(...C.map(p => p[1])), y1 = Math.max(...C.map(p => p[1])); if (c >= 0) want.push(c); if (this.zoom >= 11 && this.map.dq !== 0) { const Q = []; for (let i = 0, n = N.count(); i < n; i++) { const r = N.rowOf(i), x = mx(r[2]); if (x < x0 || x > x1 || i === c) continue; const y = my(r[1]); if (y < y0 || y > y1) continue; Q.push([i, r[4] || 0]); } Q.sort((p, q) => q[1] - p[1]); want.push(...Q.slice(0, 40).map(q => q[0])); } }
    const k = want.join(); if (k === this.lk) return; this.lk = k; const old = new Map(this.tagN.map(e => [e.i, e])); this.tagN = want.map(i => { const o = old.get(i); if (o) { old.delete(i); return o; } const r = N.rowOf(i), el = h('div', { class: 'tloc', 'data-loc': i }, h('i'), h('span', { 'data-notr': true }, r[0])); this.pins.append(el); return { i, el, lb: el.lastChild, x: mx(r[2]), y: my(r[1]) }; }); for (const e of old.values()) e.el.remove();
  }
  // ---- fingers, mouse and keys ----
  input() {
    const el = this.el, F = this.F = new Map(); let g = null, tap = null, last = null; const at = e => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }, pair = () => { const [p, q] = [...F.values()]; return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, d: Math.max(20, Math.hypot(q.x - p.x, q.y - p.y)), a: Math.atan2(q.y - p.y, q.x - p.x) }; }, mine = () => { this.stop(); this.zt = null; this.home = this.map.atHome = false; };
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('pointerdown', e => { if (e.target.closest('.tcredit,.tnote') || e.button === 1) return; const [x, y] = at(e); if (F.size >= 2) return; el.setPointerCapture(e.pointerId); el.focus({ preventScroll: true }); this.stop(); this.vx = this.vy = 0; F.set(e.pointerId, { x, y, t: performance.now() }); tap = F.size === 1 && e.button === 0 && !e.ctrlKey ? { x, y, hit: e.target.closest('[data-id],[data-loc]'), touch: e.pointerType !== 'mouse' } : null; g = F.size === 2 ? { ...pair(), tw: 0 } : { turn: e.button === 2 || e.ctrlKey }; });
    el.addEventListener('pointermove', e => { const p = F.get(e.pointerId); if (!p) return; const [x, y] = at(e), dx = x - p.x, dy = y - p.y, now = performance.now(); if (tap) { if (Math.hypot(x - tap.x, y - tap.y) < (tap.touch ? 9 : 5)) return; tap = null; } mine(); this.trig(); el.classList.add('drag');
      if (F.size === 2) { const q = this.in(g.x, g.y); p.x = x; p.y = y; const n = pair(), r = Math.log2(n.d / g.d); let da = n.a - g.a; da = Math.atan2(Math.sin(da), Math.cos(da)); g.tw += da; if (g.tk ||= Math.abs(g.tw) > .16 /* a pinch is never quite straight: the map turns only for a real twist */) this.b += da; this.zoom = clamp(this.zoom + r, ZMIN, ZMAX); this.trig(); this.hold(q[0], q[1], n.x, n.y); Object.assign(g, n); return; }
      if (g.turn) { p.x = x; p.y = y; this.b += dx * .006; this.moved = true; return; }
      const q = this.in(p.x, p.y), k = Math.max(.008, (now - p.t) / 1000); p.x = x; p.y = y; p.t = now; this.hold(q[0], q[1], x, y); this.vx = this.vx * .5 + dx / k * .5; this.vy = this.vy * .5 + dy / k * .5; });
    const up = e => { const p = F.get(e.pointerId); if (!p) return; F.delete(e.pointerId); el.classList.remove('drag'); if (F.size) { g = {}; tap = null; this.vx = this.vy = 0; return; } if (g?.turn || performance.now() - p.t > 90) this.vx = this.vy = 0; if (!tap || e.type === 'pointercancel') return; const t = tap, now = performance.now(); tap = null;
      if (t.hit) { last = null; t.hit.dataset.id ? this.ui.pick(t.hit.dataset.id, 'stop' in t.hit.dataset) : this.ui.near()?.show(+t.hit.dataset.loc); return; }
      if (last && now - last.t < 320 && Math.hypot(t.x - last.x, t.y - last.y) < 30) { last = null; this.step(1, t.x, t.y); } else last = { t: now, x: t.x, y: t.y }; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { e.preventDefault(); this.trig(); const [x, y] = at(e), d = clamp(e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 400 : 1), -240, 240); this.vx = this.vy = 0; this.step(-d * (e.ctrlKey ? .012 : .0035), x, y); }, { passive: false });
    el.addEventListener('keydown', e => { if (e.target !== el || e.altKey || e.metaKey || e.ctrlKey) return; const k = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (k) { mine(); this.vx = k[0] * 520; this.vy = k[1] * 520; if (this.map.still) { this.trig(); const q = this.in(this.cx, this.cy); this.vx = this.vy = 0; this.hold(q[0], q[1], this.cx + k[0] * 110, this.cy + k[1] * 110); } } else if (e.key === '+' || e.key === '=') this.step(1); else if (e.key === '-') this.step(-1); else return; e.preventDefault(); });
  }
}

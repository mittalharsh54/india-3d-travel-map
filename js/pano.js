// Real pictures of a place: a look-around viewer for 360° photographs and a plain gallery for ordinary photos.
// Every picture is a freely licensed file from Wikimedia Commons that is bundled with the page, and its author
// and licence stay on screen while it is shown.
import * as T from '../vendor/three.min.js';
import { h, icon, link, put, ICON } from './dom.js';
const R = Math.PI / 180, E = new T.Euler(), Q0 = new T.Quaternion(), Q1 = new T.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), QY = new T.Quaternion(), ZZ = new T.Vector3(0, 0, 1), YY = new T.Vector3(0, 1, 0), F = new T.Vector3();
export const creditOf = p => ['Photo: ', p.by ? h('span', { 'data-notr': true }, p.by, p.yr ? `, ${p.yr}` : '') : 'author not stated', ', ', p.licUrl ? link(p.licUrl, p.lic || 'licence') : (p.lic || 'licence not stated'), ', via ', p.page ? link(p.page, 'Wikimedia Commons') : 'Wikimedia Commons', '.', p.mod ? ` Changed from the original: ${p.mod}.` : ''];   // p.mod: what data/photo_review.json says was changed in the bundled file
export class Pano {
  constructor(r, el) {
    this.r = r; this.el = el; this.on = false; this.S = new T.Scene(); this.cam = new T.PerspectiveCamera(72, 1, .1, 200); this.yaw = this.pitch = 0; this.auto = true; this.max = 1.45; this.keys = {};
    this.mat = new T.MeshBasicMaterial({ color: '#fff' }); this.ball = new T.Mesh(new T.BufferGeometry(), this.mat); this.S.add(this.ball);
    const P = new Map(); let d = null, pinch = 0;
    el.addEventListener('pointerdown', e => { if (!this.on) return; P.set(e.pointerId, e); d = [e.clientX, e.clientY]; this.auto = false; this.ui?.(); this.look?.(); /* look(): the visitor has taken hold of the photo */ try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } });
    el.addEventListener('pointermove', e => { if (!this.on || !P.has(e.pointerId)) return; P.set(e.pointerId, e); if (P.size === 2) { const [a, b] = [...P.values()], k = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) this.zoom(pinch / k); pinch = k; return; } if (!d) return; const k = this.cam.fov * R / this.el.clientHeight; this.yaw += (e.clientX - d[0]) * k; this.pitch = Math.max(-this.max, Math.min(this.max, this.pitch + (e.clientY - d[1]) * k)); d = [e.clientX, e.clientY]; });
    const up = e => { P.delete(e.pointerId); pinch = 0; if (P.size === 1) { const o = [...P.values()][0]; d = [o.clientX, o.clientY]; } }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { if (!this.on) return; e.preventDefault(); this.zoom(1 + Math.max(-.3, Math.min(.3, e.deltaY * .0012))); }, { passive: false });
    addEventListener('keydown', e => { if (!this.on || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key; if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(k)) { this.keys[k] = 1; this.auto = false; this.ui?.(); e.preventDefault(); } else if (k === '+' || k === '=') this.zoom(.88); else if (k === '-') this.zoom(1.14); });
    addEventListener('keyup', e => { delete this.keys[e.key]; }); addEventListener('blur', () => { this.keys = {}; });
  }
  zoom(k) { this.cam.fov = Math.max(28, Math.min(95, this.cam.fov * k)); this.cam.updateProjectionMatrix(); }
  resize() { const w = this.el.clientWidth, hh = this.el.clientHeight; if (!w || !hh) return; this.cam.aspect = w / hh; this.cam.updateProjectionMatrix(); }
  // it: { f, w, h }. A 2:1 picture wraps the whole sphere; a wider strip is taken as a full turn with less sky and ground.
  open(url, it = {}) {
    const my = this.run = (this.run | 0) + 1;   // a picture that arrives after close(), or after a newer open(), is dropped: the promise then gives null
    return new Promise((res, rej) => new T.TextureLoader().load(url, t => {
      if (my !== this.run) { t.dispose(); return res(null); }
      t.colorSpace = T.SRGBColorSpace; t.anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy()); const w = t.image.width, hh = t.image.height, v = Math.min(Math.PI, 2 * Math.PI * hh / w);
      this.ball.geometry.dispose(); this.ball.geometry = new T.SphereGeometry(60, 96, 48, 0, Math.PI * 2, Math.PI / 2 - v / 2, v).scale(-1, 1, 1); this.mat.map?.dispose(); this.mat.map = t; this.mat.needsUpdate = true;
      this.full = v > 3.1; this.max = this.full ? 1.45 : Math.max(.05, v / 2 - .3); this.yaw = (it.yaw || 0) * R; this.pitch = 0; this.still = 4; this.cam.fov = this.full ? 72 : Math.min(72, v / R * .9); this.auto = !matchMedia('(prefers-reduced-motion:reduce)').matches; this.on = true; this.resize(); res(this);
    }, undefined, () => rej(new Error('The picture could not be loaded'))));
  }
  close() { this.run = (this.run | 0) + 1; this.on = false; this.motion(false); this.mat.map?.dispose(); this.mat.map = null; }
  // Look around by moving the phone. Needs the device's motion sensors, which a browser may refuse; returns whether it worked.
  async motion(on) {
    if (this.dev) { removeEventListener('deviceorientation', this.dev); this.dev = null; } this.gyro = false; this.ori = null; if (!on) return false;
    try {
      if (typeof DeviceOrientationEvent === 'undefined') return false;
      // Inside a Claude artifact the page's host asks the viewer first and reloads the page when they allow, so the answer is
      // used on the next tap. The host is given a second and a half to answer; without one the browser is asked directly.
      const use = globalThis.claude?.use, host = typeof use === 'function' ? await Promise.race([Promise.resolve(use.call(globalThis.claude, 'permissions')).catch(() => null), new Promise(r => setTimeout(r, 1500, null))]) : null;
      if (host) { if (host.state?.('motion') === 'unavailable') return false; await host.request?.(['motion']); }
      if (typeof DeviceOrientationEvent.requestPermission === 'function' && await DeviceOrientationEvent.requestPermission() !== 'granted') return false;
    } catch { return false; }
    this.dev = e => { if (e.alpha != null) this.ori = e; }; addEventListener('deviceorientation', this.dev); await new Promise(r => setTimeout(r, 900));
    if (!this.ori) { removeEventListener('deviceorientation', this.dev); this.dev = null; return false; } this.gyro = true; this.auto = false; this.adj = null; return true;
  }
  tick(dt) {
    if (!this.on) return; const K = this.keys, c = this.cam, s = dt * c.fov * R * .9; if (K.ArrowLeft) this.yaw += s; if (K.ArrowRight) this.yaw -= s; if (K.ArrowUp) this.pitch = Math.min(this.max, this.pitch + s); if (K.ArrowDown) this.pitch = Math.max(-this.max, this.pitch - s); if (this.auto && (this.still = (this.still || 0) - dt) <= 0 /* the subject stays in view for a few seconds first */) this.yaw -= dt * .06;
    if (this.gyro && this.ori) { const o = this.ori, a = (screen.orientation?.angle ?? globalThis.orientation ?? 0) * R; E.set(o.beta * R, o.alpha * R, -o.gamma * R, 'YXZ'); c.quaternion.setFromEuler(E).multiply(Q1).multiply(Q0.setFromAxisAngle(ZZ, -a)); if (this.adj == null) { F.set(0, 0, -1).applyQuaternion(c.quaternion); this.adj = this.yaw - Math.atan2(-F.x, -F.z); this.y0 = this.yaw; } c.quaternion.premultiply(QY.setFromAxisAngle(YY, this.adj + this.yaw - this.y0)); }
    else c.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    this.r.render(this.S, c);
  }
}
// ---- ordinary photos: a dialog with one picture at a time ----
// The caption: its first sentence stands out, the rest follows in ordinary weight (three lines at most, css/app.css).
const capLine = t => { const m = /^(.{12,90}?[.!?])\s+(\S.*)$/s.exec(t); return h('p', { 'data-notr': true } /* the photographer's own caption */, m ? [h('b', null, m[1]), ' ', m[2]] : t.length <= 90 ? h('b', null, t) : t); };
// A picture that can be looked at closely: two fingers or the wheel zoom it (1 to 4 times), a press or a tap zooms in and out, one finger moves it while it is zoomed, and a sideways swipe on the whole picture calls go(1) or go(-1) for the next or the one before. The arrows under the picture do the same as the swipe.
function zoomer(im, go) { const P = new Map(); let s = 1, x = 0, y = 0, d0 = 0, s0 = 1, x0 = 0, y0 = 0, far = 0, t0 = 0;
  const set = () => { const mx = (s - 1) * im.clientWidth / 2, my = (s - 1) * im.clientHeight / 2; x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y)); im.style.transform = s > 1.01 ? `translate(${x}px,${y}px) scale(${s})` : ''; im.classList.toggle('zoomed', s > 1.01); }, gap = () => { const [a, b] = [...P.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  im.addEventListener('pointerdown', e => { try { im.setPointerCapture(e.pointerId); } catch { } P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (P.size === 1) { x0 = e.clientX; y0 = e.clientY; far = 0; t0 = e.timeStamp; } else if (P.size === 2) { d0 = gap(); s0 = s; far = 99; } });
  im.addEventListener('pointermove', e => { const q = P.get(e.pointerId); if (!q) return; const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY; far = Math.max(far, Math.hypot(e.clientX - x0, e.clientY - y0)); if (P.size === 2 && d0) { s = Math.max(1, Math.min(4, s0 * gap() / d0)); set(); } else if (P.size === 1 && s > 1.01) { x += dx; y += dy; set(); } });
  const up = e => { if (!P.delete(e.pointerId) || P.size || e.type === 'pointercancel') return; const dx = e.clientX - x0, dy = e.clientY - y0; if (s <= 1.01 && Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(dy)) go(dx < 0 ? 1 : -1); else if (far < 8 && e.timeStamp - t0 < 500) { s = s > 1.01 ? 1 : 2.2; x = y = 0; set(); } };
  im.addEventListener('pointerup', up); im.addEventListener('pointercancel', up); im.addEventListener('wheel', e => { e.preventDefault(); s = Math.max(1, Math.min(4, s * (e.deltaY < 0 ? 1.2 : 1 / 1.2))); set(); }, { passive: false }); return im; }
export function gallery(pics, i, name, base = 'assets/photos/') {
  let d = document.getElementById('gal'); if (!d) { d = h('dialog', { id: 'gal', 'aria-label': 'Photos' }); document.body.append(d); d.addEventListener('keydown', e => { if (e.key === 'ArrowRight') d.querySelector('#galnext')?.click(); if (e.key === 'ArrowLeft') d.querySelector('#galprev')?.click(); }); }
  const draw = k => { i = (k + pics.length) % pics.length; const p = pics[i]; put(d, h('form', { method: 'dialog' }, h('button', { 'aria-label': 'Close' }, icon(ICON.x))), h('figure', null, zoomer(h('img', { src: p.f.includes('/') ? p.f : base + p.f, alt: p.cap || p.title || name, 'data-notr': !!(p.cap || p.title), width: p.w || 1280, height: p.h || 853, draggable: 'false' }), n => pics.length > 1 && draw(i + n)), h('figcaption', null, capLine(p.cap || name), (c => h('span', null, c.slice(0, 3), h('span', { class: 'nw' }, c.slice(3, 7)), c.slice(7)))(creditOf(p)))),   /* licence and source keep to one line, so the two links never stand one above the other */ pics.length > 1 ? h('div', { class: 'galnav' }, h('button', { type: 'button', class: 'btn', id: 'galprev', 'aria-label': 'Previous photo', on: { click: () => draw(i - 1) } }, icon(ICON.left)), h('span', null, `${i + 1} of ${pics.length}`), h('button', { type: 'button', class: 'btn', id: 'galnext', 'aria-label': 'Next photo', on: { click: () => draw(i + 1) } }, icon(ICON.right))) : null); };
  draw(i); if (!d.open) d.showModal();
}

// Visitors: jointed figures in everyday Indian dress, drawn as a few instanced meshes so a crowd stays cheap.
import * as T from '../vendor/three.min.js';
const C = c => new T.Color(c), PI = Math.PI;
// Vertex colours carry a region: plain = cloth (tinted per person), +2 = skin (tinted by skin tone), -2 = fixed (hair, shoes, trim).
class Mesh {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.v = 0; }
  add(g, col, reg = 0, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) { const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz)), nm = new T.Matrix3().getNormalMatrix(m), P = g.attributes.position, N = g.attributes.normal, v = new T.Vector3(), c = C(col), o = reg === 1 ? 2 : reg === 2 ? -2 : 0; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(c.r + o, c.g + o, c.b + o); } const I = g.index; for (let i = 0; i < I.count; i++) this.i.push(I.getX(i) + this.v); this.v += P.count; return this; }
  tube(pts, ratio, col, reg, seg = 12) { return this.add(new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg), col, reg, 0, 0, 0, 1, 1, ratio); }
  ball(x, y, z, rx, ry, rz, col, reg, a = 0, g = BALL) { return this.add(g, col, reg, x, y, z, rx, ry, rz, a); }
  limb(y, len, r0, r1, col, reg) { return this.add(new T.CylinderGeometry(r0, r1, len, 8).translate(0, -len / 2, 0), col, reg, 0, y, 0); }
  geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
}
const BALL = new T.SphereGeometry(1, 12, 9), DOT = new T.SphereGeometry(1, 6, 4), W = '#ffffff', HAIR = '#17110e', SHOE = '#2a2522';
function head(m, style) { // 0 short hair, 1 bun, 2 braid, 3 turban, 4 cap
  m.add(new T.CylinderGeometry(.04, .046, .09, 8), W, 1, 0, 1.475, 0); m.ball(0, 1.6, .004, .086, .108, .096, W, 1); m.ball(0, 1.585, .094, .013, .02, .016, W, 1, 0, DOT); for (const s of [-1, 1]) { m.ball(s * .032, 1.612, .083, .011, .008, .008, '#120d0b', 2, 0, DOT); m.ball(s * .088, 1.598, .002, .012, .026, .018, W, 1, 0, DOT); }
  if (style === 3) { m.ball(0, 1.675, -.006, .112, .078, .118, W, 0); m.ball(.03, 1.71, .01, .08, .05, .085, '#e9e9e9', 0, .3); } else { m.ball(0, 1.632, -.02, .092, .094, .098, HAIR, 2); if (style === 1) m.ball(0, 1.6, -.11, .05, .05, .045, HAIR, 2); if (style === 2) { m.ball(0, 1.56, -.07, .08, .1, .05, HAIR, 2); m.add(new T.CylinderGeometry(.026, .016, .42, 6), HAIR, 2, 0, 1.3, -.105); } if (style === 4) m.ball(0, 1.69, -.004, .09, .04, .096, '#f1efe8', 2); }
}
const SH = [[.05, 1.47], [.12, 1.452], [.172, 1.39], [.168, 1.3]];
const BODY = [
  m => { m.tube([...SH, [.15, 1.12], [.146, .98], [.152, .86], [.1, .84]].reverse(), .62, W, 0); m.tube([[.153, .9], [.155, .93], [.153, .96]], .62, '#2c2622', 2); head(m, 0); },                      // shirt and trousers
  m => { m.tube([...SH, [.152, 1.12], [.15, .96], [.168, .7], [.186, .5], [.16, .49]].reverse(), .64, W, 0); head(m, 0); },                                                                    // kurta
  m => { m.tube([...SH, [.152, 1.12], [.15, .96], [.168, .7], [.186, .5], [.16, .49]].reverse(), .64, '#efe9dc', 2); head(m, 3); },                                                                    // kurta and turban
  m => { m.tube([[.05, 1.46], [.11, 1.44], [.158, 1.37], [.155, 1.26], [.128, 1.09], [.162, .9], [.166, .62], [.178, .32], [.21, .07], [.19, .05]].reverse(), .7, W, 0); m.tube([[.213, .06], [.214, .1], [.207, .13]], .7, '#d9b04a', 2);
    m.add(new T.BoxGeometry(.11, .64, .02), '#d9d9d9', 0, .01, 1.2, .112, 1, 1, 1, 0, 0, -.62); m.add(new T.BoxGeometry(.13, .7, .02), '#d9d9d9', 0, -.12, 1.08, -.112, 1, 1, 1, .08, 0, .05); m.ball(-.125, 1.44, 0, .05, .03, .09, '#d9d9d9', 0);
    for (const s of [-1, 1]) m.ball(s * .07, .03, .1, .04, .03, .085, SHOE, 2, 0, DOT); head(m, 1); },                                                                                               // sari
  m => { m.tube([[.05, 1.46], [.11, 1.44], [.16, 1.37], [.155, 1.26], [.132, 1.1], [.158, .9], [.172, .66], [.19, .46], [.165, .45]].reverse(), .66, W, 0); m.add(new T.TorusGeometry(.12, .026, 6, 14), '#e8e2d2', 2, 0, 1.39, .05, 1, 1.5, .8, .5); m.add(new T.BoxGeometry(.09, .62, .02), '#e8e2d2', 2, -.12, 1.08, -.108, 1, 1, 1, .06); head(m, 2); }                // salwar kameez
];
const armGeo = sleeve => { const m = new Mesh(); m.limb(0, .3, .05, .043, W, sleeve > 0 ? 0 : 1); m.limb(-.29, .28, .041, .033, W, sleeve > 1 ? 0 : 1); m.ball(0, -.615, .008, .034, .06, .028, W, 1, 0, DOT); m.ball(0, 0, 0, .052, .05, .052, W, sleeve > 0 ? 0 : 1, 0, DOT); return m.geo(); };
const legGeo = () => { const m = new Mesh(); m.limb(0, .47, .078, .058, W, 0); m.limb(-.46, .4, .057, .042, W, 0); m.ball(0, -.875, .045, .046, .034, .115, SHOE, 2, 0, DOT); return m.geo(); };
let MAT = null;
const mat = () => MAT ||= (() => { const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .86 }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tone;').replace('#include <color_vertex>', `vec3 ic_=vec3(1.);
#ifdef USE_INSTANCING_COLOR
ic_=instanceColor.xyz;
#endif
vColor=vec4(1.);vColor.xyz=color.r>1.5?(color.rgb-2.)*tone:color.r<-.5?color.rgb+2.:color.rgb*ic_;`); }; m.customProgramCacheKey = () => 'people'; return m; })();
const SKIN = ['#8d5a3b', '#a9744f', '#c08a62', '#74482e', '#cf9f78', '#9c6846'], SARI = ['#c2185b', '#e8871e', '#1f8a5b', '#27509b', '#c62828', '#e6b422', '#6a3d9a', '#0f8b8d', '#d81b60', '#f06292'], SHIRT = ['#f1efe9', '#bcd0e4', '#8fa3b8', '#d9c9a6', '#5d7a94', '#cfd8dc', '#a94a3f', '#3f5d4a'], KURTA = ['#f4efe2', '#e9dcc0', '#f6f6f6', '#c9d8c0', '#e7c9a1', '#b7c7dd'], PANT = ['#2b3038', '#3a3f55', '#6b6253', '#23262b', '#4a5d7a'], TURBAN = ['#d9482b', '#e8a01e', '#c2185b', '#f1efe9', '#2f7d4f'];
export class People {
  // list: [{x, y, z, a (heading), v (speed), s (scale), w (stride phase)}], updated by the caller; call sync() after moving them
  constructor(scene, list, o = {}) {
    this.list = list; this.g = new T.Group(); scene.add(this.g); const n = list.length, r = Math.random, pick = a => a[(r() * a.length) | 0], by = [[], [], [], [], []];
    for (const p of list) { const u = r(); p.k = u < .3 ? 0 : u < (o.turban ? .36 : .46) ? 1 : u < (o.turban ? .56 : .5) ? 2 : u < .82 ? 3 : 4; if (r() < .12 && p.k !== 2) p.s *= .6 + r() * .16; by[p.k].push(p); }
    const mk = (g, c) => { const m = new T.InstancedMesh(g.clone(), mat(), c); m.geometry.setAttribute('tone', new T.InstancedBufferAttribute(new Float32Array(c * 3), 3)); m.castShadow = true; m.frustumCulled = false; this.g.add(m); return m; }, col = new T.Color();
    this.body = BODY.map((f, k) => { if (!by[k].length) return null; const b = new Mesh(); f(b); return mk(b.geo(), by[k].length); }); const na = [0, 0, 0], legged = list.filter(p => p.k !== 3); for (const p of list) na[p.sl = [1, 2, 2, 1, 2][p.k]] += 2;
    this.arm = [null, na[1] && mk(armGeo(1), na[1]), na[2] && mk(armGeo(2), na[2])]; this.leg = legged.length ? mk(legGeo(), legged.length * 2) : null; const ai = [0, 0, 0]; let li = 0;
    by.forEach((L, k) => L.forEach((p, i) => { p.bi = i; const tone = col.set(pick(SKIN)).toArray(), cloth = pick(k === 3 ? SARI : k === 4 ? SARI : k === 0 ? SHIRT : KURTA), b = this.body[k]; b.setColorAt(i, col.set(k === 2 ? pick(TURBAN) : cloth)); b.geometry.attributes.tone.set(tone, i * 3);
      const A = this.arm[p.sl]; p.ai = ai[p.sl]; ai[p.sl] += 2; for (let j = 0; j < 2; j++) { A.setColorAt(p.ai + j, col.set(k === 2 ? '#efe9dc' : cloth)); A.geometry.attributes.tone.set(tone, (p.ai + j) * 3); }
      if (k !== 3) { p.li = li; li += 2; for (let j = 0; j < 2; j++) { this.leg.setColorAt(p.li + j, col.set(k === 0 ? pick(PANT) : k === 4 ? cloth : '#f1ede2')); this.leg.geometry.attributes.tone.set(tone, (p.li + j) * 3); } } }));
    this.sync(0);
  }
  sync() { const B = this.B ||= new T.Matrix4(), L = this.L ||= new T.Matrix4(), q = this.q ||= new T.Quaternion(), Y = this.Y ||= new T.Vector3(0, 1, 0), P = this.P ||= new T.Vector3(), S = this.S ||= new T.Vector3();
    const Zm = this.Zm ||= new T.Matrix4(), limb = (m, i, x, y, a, z) => { L.makeRotationX(a); if (z) L.premultiply(Zm.makeRotationZ(z)); L.setPosition(x, y, 0); L.premultiply(B); m.setMatrixAt(i, L); };
    for (const p of this.list) { const sw = p.v ? Math.sin(p.w) : 0, st = p.v ? 1 : 0; B.compose(P.set(p.x, p.y + st * Math.abs(Math.cos(p.w)) * .022 * p.s, p.z), q.setFromAxisAngle(Y, p.a), S.setScalar(p.s)); this.body[p.k].setMatrixAt(p.bi, B); const A = this.arm[p.sl]; limb(A, p.ai, -.2, 1.392, sw * .36 - .05, .075); limb(A, p.ai + 1, .2, 1.392, -sw * .36 - .05, -.075); if (p.k !== 3) { limb(this.leg, p.li, -.082, .9, -sw * .46); limb(this.leg, p.li + 1, .082, .9, sw * .46); } }
    for (const m of [...this.body, ...this.arm, this.leg]) if (m) m.instanceMatrix.needsUpdate = true; }
  dispose() { this.g.traverse(o => { if (o.isInstancedMesh) { o.geometry.dispose(); o.dispose(); } }); this.g.removeFromParent(); }
}

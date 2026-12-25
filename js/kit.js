// A small kit of parts for building places: walls, arches, domes, spires, trees, people, plus floors and colliders to walk on.
import * as T from '../vendor/three.min.js';
export const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const col = c => new T.Color(c);
const M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler();

// World-space surface detail: masonry joints, grain, weathering and marble veining, with relief that catches the light.
const LOWQ = typeof matchMedia !== 'undefined' && (matchMedia('(pointer:coarse)').matches || innerWidth < 760);
const HEIGHT = {
  wall: `vec2 wuv(vec3 p){vec3 a=abs(vWn);vec2 uv=a.y>.6?p.xz:(a.x>a.z?p.zy:p.xy);uv/=vec2(1.5,.62);uv.x+=mod(floor(uv.y),2.)*.5;return uv;}
float sH(vec3 p){vec2 uv=wuv(p);vec2 f=abs(fract(uv)-.5);float j=max(smoothstep(.462,.5,f.x),smoothstep(.41,.5,f.y));return -j*.9+hh(vec3(floor(uv),3.))*.22+ns(p*6.)*.4+ns(p*19.)*.2;}`,
  pave: `float sH(vec3 p){vec2 uv=p.xz/1.6;vec2 f=abs(fract(uv)-.5);float j=max(smoothstep(.474,.5,f.x),smoothstep(.474,.5,f.y));return -j*.8+ns(p*5.)*.3+ns(p*17.)*.16;}`,
  smooth: `float sH(vec3 p){return ns(p*7.)*.3+ns(p*23.)*.16;}`,
  ground: `float sH(vec3 p){return ns(p*vec3(2.1,.5,2.1))*.7+ns(p*vec3(8.,1.,8.))*.4+ns(p*27.)*.2;}`,
  rock: `float sH(vec3 p){return ns(p*vec3(.9,3.6,.9))*.9+ns(p*4.3)*.5+ns(p*15.)*.22;}`
}, AMT = { wall: .022, pave: .012, smooth: .0045, ground: .045, rock: .11 };
function detail(mat, kind, hk = kind) {
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
vWp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz; vWn=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
#else
vWp=(modelMatrix*vec4(position,1.)).xyz; vWn=normalize(mat3(modelMatrix)*normal);
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWp; varying vec3 vWn; float gM=0.,gG=.5,gF=1.;
float hh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}
${HEIGHT[hk]}
vec3 bumpN(vec3 N,float amt,float fd){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);float h0=sH(vWp);
${LOWQ ? 'vec2 dH=vec2(dFdx(h0),dFdy(h0))*amt;' : 'vec2 dH=vec2(sH(vWp+dFdx(vWp))-h0,sH(vWp+dFdy(vWp))-h0)*amt;'}
vec3 R1=cross(sy,N),R2=cross(N,sx);float det=dot(sx,R1)*fd;vec3 g=sign(det)*(dH.x*R1+dH.y*R2);return normalize(abs(det)*N-g);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float g1=ns(vWp*.55)*.6+ns(vWp*3.1)*.4; float fade=1.-smoothstep(25.,90.,vViewPosition.z); gG=g1; gF=1.-smoothstep(16.,64.,vViewPosition.z);
diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,${kind === 'ground' ? .86 : .74})*1.04;
diffuseColor.rgb*=(.86+.26*g1)*mix(vec3(1.035,1.,.955),vec3(.965,1.,1.04),ns(vWp*.17));
${kind === 'wall' ? `{vec2 uv=wuv(vWp);float r=floor(uv.y);
vec2 f=abs(fract(uv)-.5);float j=smoothstep(.455,.5,f.x)+smoothstep(.43,.5,f.y);float t=hh(vec3(floor(uv.x),r,3.));
diffuseColor.rgb*=1.-fade*(.2*min(j,1.)-.11*(t-.5));}` : ''}
${kind === 'smooth' || kind === 'pave' ? `{float lum=dot(diffuseColor.rgb,vec3(.3,.59,.11)),sat=max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b)-min(min(diffuseColor.r,diffuseColor.g),diffuseColor.b);gM=smoothstep(.6,.78,lum)*(1.-smoothstep(.07,.17,sat));
float vn=abs(ns(vWp*2.3+vec3(ns(vWp*5.1)*2.2))-.5),v2=abs(ns(vWp*7.7+vec3(ns(vWp*13.)*1.4))-.5);diffuseColor.rgb*=1.-gM*gF*(.055*(1.-smoothstep(0.,.03,vn))+.035*(1.-smoothstep(0.,.02,v2)));}` : ''}
${kind === 'wall' || kind === 'smooth' ? `{float vert=1.-smoothstep(.25,.7,abs(vWn.y));float st=ns(vec3(vWp.x*1.9,vWp.y*.14,vWp.z*1.9));diffuseColor.rgb*=1.-vert*.1*smoothstep(.55,.9,st)*(.5+.5*fade)*(1.-gM*.8);}` : ''}
${kind === 'ground' ? `diffuseColor.rgb*=.9+.2*ns(vWp*vec3(9.,1.,9.))*fade+.1*ns(vWp*.09);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.1,1.02,.82),.5*smoothstep(.5,.8,ns(vWp*vec3(.7,.2,.7))));` : ''}
${kind === 'pave' ? `{vec2 uv=vWp.xz/1.6;vec2 f=abs(fract(uv)-.5);float j=max(smoothstep(.47,.5,f.x),smoothstep(.47,.5,f.y));diffuseColor.rgb*=1.-fade*(.22*j-.1*(hh(vec3(floor(uv),1.))-.5));}` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor=clamp(mix(roughnessFactor,${kind === 'pave' ? '.3' : '.42'},gM*.85)+(gG-.5)*.24,.08,1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if(gF>.01)normal=bumpN(normal,${AMT[hk]}*gF,faceDirection);`);
  };
  mat.customProgramCacheKey = () => 'd' + kind + hk + (LOWQ ? 1 : 0); return mat;
}
// Leaf, needle and frond textures drawn once on a canvas; trees are built from many small cards wearing them.
function leafTex(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = rnd(kind.length * 977 + 11), g = v => `rgb(${v * .88 | 0},${v | 0},${v * .74 | 0})`;
  if (kind === 'clump') for (let i = 0; i < 330; i++) { const a = r() * 6.283, d = Math.pow(r(), .62) * 110, s = 8 + r() * 9, v = 120 + (i / 330) * 80 + r() * 55; x.save(); x.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d * .94); x.rotate(r() * 6.283); x.fillStyle = g(v); x.beginPath(); x.ellipse(0, 0, s, s * .4, 0, 0, 6.283); x.fill(); x.strokeStyle = 'rgba(30,40,10,.28)'; x.lineWidth = 1; x.beginPath(); x.moveTo(-s, 0); x.lineTo(s, 0); x.stroke(); x.restore(); }
  if (kind === 'needle') { x.lineCap = 'round'; const twig = (x0, y0, a, L, w) => { x.strokeStyle = 'rgb(96,84,62)'; x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + Math.cos(a) * L, y0 + Math.sin(a) * L); x.stroke(); for (let t = .04; t < 1; t += 2.6 / L) for (const sd of [-1, 1]) { const px = x0 + Math.cos(a) * L * t, py = y0 + Math.sin(a) * L * t, b = a + sd * (.75 + r() * .4), n = 11 + r() * 9; x.strokeStyle = g(140 + r() * 110); x.lineWidth = 1.7; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(b) * n, py + Math.sin(b) * n); x.stroke(); } }; twig(2, 128, 0, 250, 4); for (let i = 0; i < 9; i++) { const t = .14 + i * .09; for (const sd of [-1, 1]) twig(2 + 250 * t, 128, sd * (.55 + r() * .25), (1 - t) * 120 + 24, 2.4); } }
  if (kind === 'frond') { x.lineCap = 'round'; for (let px = 8; px < 250; px += 4.2) { const t = px / 250, w = 118 * Math.pow(Math.sin(Math.min(1, t * 1.02) * 3.05), .6) * (1 - t * .18); for (const sd of [-1, 1]) { x.strokeStyle = g(150 + r() * 100); x.lineWidth = 3.1; x.beginPath(); x.moveTo(px, 128); x.quadraticCurveTo(px + 12, 128 + sd * w * .5, px + 26 + r() * 6, 128 + sd * (w + r() * 6)); x.stroke(); } } x.strokeStyle = 'rgb(150,150,96)'; x.lineWidth = 4; x.beginPath(); x.moveTo(2, 128); x.lineTo(252, 128); x.stroke(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
export const MATS = {};
export function mats() {
  if (MATS.smooth) return MATS;
  const S = (o, k, h) => detail(new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, ...o }), k, h);
  MATS.smooth = S({ roughness: .75 }, 'smooth'); MATS.wall = S({}, 'wall'); MATS.ground = S({ roughness: 1 }, 'ground'); MATS.pave = S({ roughness: .8 }, 'pave');
  MATS.rock = S({ flatShading: true, roughness: 1 }, 'smooth', 'rock');
  MATS.gold = new T.MeshStandardMaterial({ vertexColors: true, metalness: .85, roughness: .24, emissive: 0x3a2300, emissiveIntensity: .35 });
  MATS.glow = new T.MeshBasicMaterial({ vertexColors: true });
  MATS.two = S({ side: T.DoubleSide }, 'smooth');
  MATS.leaf = new T.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
  MATS.skin = new T.MeshStandardMaterial({ vertexColors: true, roughness: .82 });
  if (typeof document !== 'undefined') for (const n of ['clump', 'needle', 'frond']) { const m = MATS[n] = new T.MeshStandardMaterial({ vertexColors: true, map: leafTex(n), alphaTest: .36, alphaToCoverage: true, side: T.DoubleSide, roughness: .9 }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }; m.customProgramCacheKey = () => 'card'; }
  return MATS;
}
const cache = new Map();
const geo = (key, f) => { if (!cache.has(key)) cache.set(key, f()); return cache.get(key); };

export class Kit {
  constructor(seed = 7) { this.b = {}; this.solids = []; this.floors = []; this.lights = []; this.inst = []; this.extra = []; this.anim = []; this.r = rnd(seed); this.ox = 0; this.oz = 0; }
  // add a geometry with position, scale, rotation, colour and material
  add(g, x, y, z, sx = 1, sy = 1, sz = 1, c = '#ccc', m = 'smooth', ry = 0, rx = 0, rz = 0) {
    Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')); M4.compose(new T.Vector3(x + this.ox, y, z + this.oz), Q, new T.Vector3(sx, sy, sz));
    const B = this.b[m] ||= { p: [], n: [], c: [], i: [], v: 0 }, P = g.attributes.position, N = g.attributes.normal, C = col(c), e = M4.elements;
    const nm = new T.Matrix3().getNormalMatrix(M4), v = new T.Vector3(), gc = g.attributes.color;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(M4); B.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); B.n.push(v.x, v.y, v.z);
      gc ? B.c.push(gc.getX(i) * C.r, gc.getY(i) * C.g, gc.getZ(i) * C.b) : B.c.push(C.r, C.g, C.b);
    }
    const flip = sx * sy * sz < 0, I = g.index;
    for (let i = 0, n = I ? I.count : P.count; i < n; i += 3) { const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, d = I ? I.getX(i + 2) : i + 2; flip ? B.i.push(B.v + a, B.v + d, B.v + b) : B.i.push(B.v + a, B.v + b, B.v + d); }
    B.v += P.count; return this;
  }
  // box: x,z centre; y base. solid blocks walking, top makes it standable.
  box(x, y, z, w, h, d, c, m = 'smooth', o = {}) {
    this.add(geo('box', () => new T.BoxGeometry(1, 1, 1).translate(0, .5, 0)), x, y, z, w, h, d, c, m, o.ry || 0, o.rx || 0, o.rz || 0);
    if (o.solid !== false && !o.ry) this.block(x, z, w, d, y, y + h); if (o.top) this.floor(x, z, w, d, y + h); return this;
  }
  deco(x, y, z, w, h, d, c, m = 'smooth', ry = 0, rx = 0, rz = 0) { return this.box(x, y, z, w, h, d, c, m, { solid: false, ry, rx, rz }); }
  block(x, z, w, d, y0 = 0, y1 = 99) { x += this.ox; z += this.oz; this.solids.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2, y0, y1]); return this; }
  floor(x, z, w, d, y, y2 = y, ax = 'z') { x += this.ox; z += this.oz; this.floors.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2, y, y2, ax]); return this; }
  cyl(x, y, z, r, h, c, m = 'smooth', o = {}) {
    const rt = o.rt ?? r, s = o.s || 16; this.add(geo(`c${(rt / r).toFixed(3)}_${s}`, () => new T.CylinderGeometry(rt / r, 1, 1, s).translate(0, .5, 0)), x, y, z, r, h, r, c, m, o.ry || 0, o.rx || 0, o.rz || 0);
    if (o.solid) this.block(x, z, r * 1.7, r * 1.7, y, y + h); return this;
  }
  ball(x, y, z, sx, sy, sz, c, m = 'smooth', lo) { return this.add(geo(lo === 2 ? 's0' : lo ? 'sl' : 'sp', () => lo ? new T.IcosahedronGeometry(1, lo === 2 ? 0 : 1) : new T.SphereGeometry(1, 20, 14)), x, y, z, sx, sy ?? sx, sz ?? sx, c, m); }
  lathe(x, y, z, pts, c, m = 'smooth', seg = 32, s = 1) { return this.add(new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg), x, y, z, s, s, s, c, m); }
  dome(x, y, z, r, c, o = {}) {
    const h = o.h || 1.05, on = o.onion ?? .08, m = o.m || 'smooth', pts = [];
    for (let i = 0; i <= 22; i++) { const t = i / 22, a = t * Math.PI / 2; pts.push([Math.max(.001, (Math.cos(a) * (1 + on * Math.sin(t * Math.PI) * 1.6)) * (t > .9 ? 1 - (t - .9) * 2 : 1)), Math.sin(a) * h * (1 + on * t * 1.4)]); }
    this.lathe(x, y, z, pts, c, m, o.s || 32, r);
    if (o.in) this.add(new T.SphereGeometry(r * .97, 24, 10, 0, 7, 0, 1.57), x, y, z, 1, h, 1, o.in, 'two');
    if (o.fin !== false) { const f = r * (o.f || .3), t = y + r * h * (1 + on * 1.4) - r * .04; this.cyl(x, t, z, f * .16, f * 1.5, '#e8b23c', 'gold', { rt: f * .03, s: 8 }); this.ball(x, t + f * .3, z, f * .28, f * .24, f * .28, '#e8b23c', 'gold'); this.ball(x, t + f * .75, z, f * .18, f * .16, f * .18, '#e8b23c', 'gold'); }
    return this;
  }
  // wall with a real arched opening you can walk through; runs along x, or along z when turned
  arch(x, y, z, w, h, d, ow, oh, c, o = {}) {
    const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-ow / 2, 0); const sp = o.sp ?? oh * .62;
    s.lineTo(-ow / 2, sp); if (o.flat) { s.lineTo(-ow / 2, oh); s.lineTo(ow / 2, oh); } else if (o.round) s.absarc(0, sp, ow / 2, Math.PI, 0, true); else { s.quadraticCurveTo(-ow / 2, sp + (oh - sp) * .72, 0, oh); s.quadraticCurveTo(ow / 2, sp + (oh - sp) * .72, ow / 2, sp); }
    s.lineTo(ow / 2, sp); s.lineTo(ow / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
    const t = !!o.turn; this.add(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -d / 2), x, y, z, 1, 1, 1, c, o.m || 'wall', t ? Math.PI / 2 : 0);
    if (o.solid !== false) { const pw = (w - ow) / 2; for (const k of [-1, 1]) t ? this.block(x, z + k * (ow + pw) / 2, d, pw, y, y + h) : this.block(x + k * (ow + pw) / 2, z, pw, d, y, y + h); }
    if (o.trim) { const e = .18 * (o.ts || 1), r = new T.Shape(); r.moveTo(-ow / 2 - e * 3, 0); r.lineTo(-ow / 2 - e * 3, oh + e * 4); r.lineTo(ow / 2 + e * 3, oh + e * 4); r.lineTo(ow / 2 + e * 3, 0); r.lineTo(ow / 2 + e * 1.6, 0); r.lineTo(ow / 2 + e * 1.6, oh + e * 2.4); r.lineTo(-ow / 2 - e * 1.6, oh + e * 2.4); r.lineTo(-ow / 2 - e * 1.6, 0); this.add(new T.ExtrudeGeometry(r, { depth: d + .16, bevelEnabled: false }).translate(0, 0, -d / 2 - .08), x, y, z, 1, 1, 1, o.trim, 'smooth', t ? Math.PI / 2 : 0); }
    return this;
  }
  // blind arch: dark recess with a frame, on the face pointing along ry
  niche(x, y, z, w, h, ry = 0, dark = '#3c3029', frame, m = 'smooth') {
    const sh = (W, H) => { const s = new T.Shape(); s.moveTo(-W / 2, 0); s.lineTo(-W / 2, H * .62); s.quadraticCurveTo(-W / 2, H * .9, 0, H); s.quadraticCurveTo(W / 2, H * .9, W / 2, H * .62); s.lineTo(W / 2, 0); return s; };
    const sx = Math.sin(ry), cz = Math.cos(ry);
    if (frame) this.add(geo('nf', () => new T.ExtrudeGeometry(sh(1, 1), { depth: 1, bevelEnabled: false, curveSegments: 6 })), x - sx * .02, y, z - cz * .02, w * 1.22, h * 1.12, .09, frame, m, ry);
    return this.add(geo('nd', () => new T.ShapeGeometry(sh(1, 1), 6)), x + sx * .1, y, z + cz * .1, w, h, 1, dark, 'smooth', ry);
  }
  stairs(x, z, w, y0, y1, run, c, o = {}) { // climbs towards -z from z
    const n = Math.max(2, Math.round((y1 - y0) / (o.rise || .22))), dz = run / n, dy = (y1 - y0) / n, s = o.dir || -1;
    for (let i = 0; i < n; i++) { const L = run - i * dz; this.box(x, y0, z + s * (i * dz + L / 2), w, dy * (i + 1), L, c, o.m || 'smooth', { solid: false }); if (i * 1 === n - 1) break; }
    const za = z, zb = z + s * run; this.floor(x, (za + zb) / 2, w, run, s < 0 ? y1 : y0, s < 0 ? y0 : y1, 'z'); return this;
  }
  stairsX(x, z, w, y0, y1, run, c, s = 1) { const n = Math.max(2, Math.round((y1 - y0) / .22)), dx = run / n, dy = (y1 - y0) / n; for (let i = 0; i < n; i++) { const L = run - i * dx; this.box(x + s * (i * dx + L / 2), y0, z, L, dy * (i + 1), w, c, 'smooth', { solid: false }); } this.floor(x + s * run / 2, z, run, w, s > 0 ? y0 : y1, s > 0 ? y1 : y0, 'x'); return this; }
  merlons(x1, z1, x2, z2, y, c, s = 1) { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.floor(L / (1.5 * s)), ry = -Math.atan2(z2 - z1, x2 - x1); const g = geo('mer', () => { const h = new T.Shape(); h.moveTo(-.5, 0); h.lineTo(-.5, .7); h.quadraticCurveTo(-.4, 1, 0, 1.2); h.quadraticCurveTo(.4, 1, .5, .7); h.lineTo(.5, 0); return new T.ExtrudeGeometry(h, { depth: .5, bevelEnabled: false, curveSegments: 3 }).translate(0, 0, -.25); }); for (let i = 0; i < n; i++) { const t = (i + .5) / n; this.add(g, x1 + (x2 - x1) * t, y, z1 + (z2 - z1) * t, s, s, s, c, 'smooth', ry); } return this; }
  wallRun(x1, z1, x2, z2, h, d, c, o = {}) { const L = Math.hypot(x2 - x1, z2 - z1), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, ax = Math.abs(x2 - x1) > Math.abs(z2 - z1); this.box(cx, o.y || 0, cz, ax ? L : d, h, ax ? d : L, c, o.m || 'wall'); if (o.mer !== false) this.merlons(x1, z1, x2, z2, (o.y || 0) + h, c, o.ms || 1); return this; }
  // loft a ring of points through [height, scale, twist] steps
  loft(x, y, z, ring, prof, c, m = 'smooth', cap = true) {
    const n = ring.length, p = [], ix = []; prof.forEach(([h, s, tw = 0]) => ring.forEach(([a, b]) => { const u = Math.cos(tw), v = Math.sin(tw); p.push((a * u - b * v) * s, h, (a * v + b * u) * s); }));
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; ix.push(a, a + n, b, b, a + n, b + n); }
    if (cap) { const o = (prof.length - 1) * n; for (let i = 1; i < n - 1; i++) ix.push(o, o + i + 1, o + i); }
    let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g = g.toNonIndexed(); g.computeVertexNormals(); return this.add(g, x, y, z, 1, 1, 1, c, m);
  }
  chhatri(x, y, z, s, c, dc = c, n = 4) { this.deco(x, y, z, s * 1.25, s * .12, s * 1.25, c); for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.283; this.cyl(x + Math.cos(a) * s * .62, y + s * .12, z + Math.sin(a) * s * .62, s * .06, s * .85, c, 'smooth', { s: 8 }); } this.deco(x, y + s * .97, z, s * 1.55, s * .1, s * 1.55, c); return this.dome(x, y + s * 1.07, z, s * .55, dc, { h: 1, s: 16 }); }
  minaret(x, z, r, h, c, y = 0, bands) { this.cyl(x, y, z, r, h, c, 'wall', { rt: r * .72, s: 20, solid: true }); for (const t of [.33, .64, .97]) { const q = r * (1 - .28 * t); this.cyl(x, y + h * t, z, q * 1.05, r * .3, bands || c, 'smooth', { rt: q * 1.5, s: 20 }); this.cyl(x, y + h * t + r * .3, z, q * 1.5, r * .22, bands || c, 'smooth', { s: 20 }); } return this.chhatri(x, y + h + r * .3, z, r * 1.25, c, c, 8); }
  // curved north-Indian spire
  shikhara(x, y, z, w, h, c, o = {}) {
    const a = w / 2, r = [], step = (s, t) => [[-a, -a * s], [-a * 1.08, -a * s], [-a * 1.08, -a * t], [-a * 1.16, -a * t]]; // offset faces catch the light like ribs
    const face = []; for (const [u, d] of [[-1, 1], [-.72, 1], [-.72, 1.07], [-.4, 1.07], [-.4, 1.15], [.4, 1.15], [.4, 1.07], [.72, 1.07], [.72, 1], [1, 1]]) face.push([u * a, d * a]);
    for (let k = 0; k < 4; k++) { const cs = [1, 0, -1, 0][k], sn = [0, 1, 0, -1][k]; face.slice(0, -1).forEach(([u, d]) => r.push([u * cs + d * sn, -u * sn + d * cs])); }
    const pr = []; for (let i = 0; i <= 18; i++) { const t = i / 18, s = 1 - .74 * Math.pow(t, 1.9) - .02 * (i % 2); pr.push([t * h, s]); if (i < 18) pr.push([t * h + h / 18 * .7, s * .985]); }
    this.loft(x, y, z, r.reverse(), pr, c, o.m || 'smooth'); const tr = a * .3;   // reversed: loft wants its ring clockwise seen from above, or the faces point inward
    this.cyl(x, y + h, z, tr * .8, h * .03, c); this.ball(x, y + h * 1.055, z, tr * 1.35, h * .035, tr * 1.35, o.gold ? '#e2aa36' : c, o.gold ? 'gold' : 'smooth');
    this.ball(x, y + h * 1.11, z, tr * .5, h * .03, tr * .5, '#e8b23c', 'gold'); this.cyl(x, y + h * 1.12, z, tr * .16, h * .07, '#e8b23c', 'gold', { rt: .02, s: 8 });
    if (o.flag) { this.cyl(x + tr, y + h, z, .07, h * .26, '#ddd', 'smooth', { s: 6 }); this.flag(x + tr, y + h * 1.17, z, h * .13, h * .08, o.flag); }
    return this;
  }
  flag(x, y, z, w, h, c) { const g = new T.PlaneGeometry(w, h, 8, 2).translate(w / 2, h / 2, 0), P = g.attributes.position, b = P.array.slice(), m = new T.Mesh(g, new T.MeshStandardMaterial({ color: c, side: T.DoubleSide, roughness: 1 })); m.position.set(x + this.ox, y, z + this.oz); this.extra.push(m); this.anim.push(t => { for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin(b[i * 3] / w * 5 - t * 5) * w * .09 * b[i * 3] / w); P.needsUpdate = true; }); return this; }
  // stepped south-Indian gateway tower with rows of figures
  gopuram(x, y, z, w, d, h, c, o = {}) {
    const base = h * .22, ow = w * .2, oh = base * .86, pal = o.paint ? ['#d9483b', '#2f8f9d', '#e9b23a', '#3d7a3c', '#d77fa1', '#e8e2d2', '#5b4a9c'] : null, r = this.r;
    this.arch(x, y, z, w, base, d, ow, oh, o.bc || '#b9a383', { flat: 1 }); const n = o.tiers || Math.max(4, Math.round(h / 6)), th = (h * .68) / n;
    for (let i = 0; i < n; i++) {
      const t = i / n, s = .93 * (1 - .5 * t), W = w * s, D = d * s, Y = y + base + i * th; this.deco(x, Y, z, W, th * .78, D, c, 'smooth'); this.deco(x, Y + th * .78, z, W * 1.05, th * .1, D * 1.07, o.bc || c); this.deco(x, Y + th * .88, z, W * .95, th * .12, D * .95, c);
      const m = Math.max(5, Math.round(W / 1.5)); for (const f of [1, -1]) for (let k = 0; k < m; k++) { const px = x + (k + .5 - m / 2) * W / m, pc = pal ? pal[Math.floor(r() * 7)] : c; this.deco(px, Y + th * .08, z + f * D * .5, W / m * .5, th * .46, .5, pc); this.ball(px, Y + th * .62, z + f * D * .5, W / m * .2, th * .13, .3, pal ? pal[Math.floor(r() * 7)] : c, 'smooth', 1); }
      this.niche(x, Y + th * .05, z + D / 2 + .3, W * .1, th * .62, 0, '#2a211c'); this.niche(x, Y + th * .05, z - D / 2 - .3, W * .1, th * .62, Math.PI, '#2a211c');
      for (const f of [1, -1]) for (let k = 0; k < 3; k++) this.deco(x + f * W * .5, Y + th * .1, z + (k - 1) * D * .3, .45, th * .5, D * .14, pal ? pal[Math.floor(r() * 7)] : c);
    }
    const Y = y + base + n * th, W = w * .5, R = d * .27; this.cyl(x - W / 2, Y + R * .5, z, R, W, c, 'smooth', { rz: -Math.PI / 2, s: 20 }); this.deco(x, Y, z, W * .96, R * .6, R * 1.8, c);
    for (let i = 0; i < 7; i++) { const px = x + (i - 3) * W / 7; this.ball(px, Y + R * 1.62, z, .28 * w / 16, .34 * w / 16, .28 * w / 16, '#e8b23c', 'gold', 1); this.cyl(px, Y + R * 1.6, z, .1, w * .07, '#e8b23c', 'gold', { rt: .02, s: 6 }); } return this;
  }
  pillar(x, y, z, r, h, c, o = {}) { if (o.sq) { this.deco(x, y, z, r * 2.5, h * .13, r * 2.5, c); this.deco(x, y + h * .13, z, r * 1.7, h * .3, r * 1.7, c); this.cyl(x, y + h * .43, z, r, h * .22, c, 'smooth', { s: 8 }); this.deco(x, y + h * .65, z, r * 1.8, h * .17, r * 1.8, c); this.deco(x, y + h * .82, z, r * 3.2, h * .1, r * 1.9, c); this.deco(x, y + h * .92, z, r * 2.4, h * .08, r * 2.4, c); } else { this.deco(x, y, z, r * 2.6, h * .06, r * 2.6, c); this.cyl(x, y + h * .06, z, r, h * .8, c, 'smooth', { rt: r * .86, s: 14 }); this.cyl(x, y + h * .86, z, r * .9, h * .07, c, 'smooth', { rt: r * 1.4, s: 14 }); this.deco(x, y + h * .93, z, r * 2.9, h * .07, r * 2.9, c); } if (o.solid !== false) this.block(x, z, r * 2, r * 2, y, y + h); return this; }
  hall(x, y, z, nx, nz, sp, h, r, c, o = {}) { const w = (nx - 1) * sp, d = (nz - 1) * sp; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (o.skip && o.skip(i, j)) continue; this.pillar(x - w / 2 + i * sp, y, z - d / 2 + j * sp, r, h, c, o); } if (o.roof !== false) { this.deco(x, y + h, z, w + sp * .9, o.rh || .7, d + sp * .9, o.rc || c, 'wall'); this.deco(x, y + h + (o.rh || .7), z, w + sp * 1.2, .3, d + sp * 1.2, c); } return this; }
  rock(x, y, z, sx, sy, sz, c, solid) { const g = new T.IcosahedronGeometry(1, 2), P = g.attributes.position, s = this.r() * 90; for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getY(i), d = P.getZ(i), n = 1 + .16 * Math.sin(a * 3.1 + s) * Math.cos(d * 2.7 + s) + .08 * Math.sin(b * 7 + s + a * 5); P.setXYZ(i, a * n, b * n, d * n); } g.computeVertexNormals(); this.add(g, x, y, z, sx, sy, sz, c, 'rock', s); if (solid) this.block(x, z, sx * 1.5, sz * 1.5, y - sy, y + sy * .8); return this; }
  light(x, y, z, c = '#ffb45e', i = 60, d = 30) { this.lights.push([x + this.ox, y, z + this.oz, c, i, d]); return this; }
  lamp(x, y, z) { this.ball(x, y, z, .12, .16, .12, '#ffcf6b', 'glow', 1); return this; }
  sign(x, z, t, ry = 0) { return this; }
  scatter(kind, pts) { this.inst.push([kind, pts.map(p => [p[0] + this.ox, p[1], p[2] + this.oz, p[3] || 1, p[4] || 0])]); return this; }
  ring(kind, n, r0, r1, o = {}) { const L = []; let g = 0; while (L.length < n && g++ < n * 20) { const a = this.r() * 6.283, d = Math.sqrt(r0 * r0 + this.r() * (r1 * r1 - r0 * r0)), x = Math.cos(a) * d + (o.x || 0), z = Math.sin(a) * d + (o.z || 0); if (o.ok && !o.ok(x, z)) continue; L.push([x, o.y ?? NaN, z, (o.s || 1) * (.75 + this.r() * .55), this.r() * 6.28]); } return this.scatter(kind, L); }
  // a model carved in one colour, for statues
  stone(name, x, y, z, s, ry, c) { const t = new Kit(3); MODELS[name](t); for (const m in t.b) { const b = t.b[m], g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); g.setIndex(b.i); this.add(g, x, y, z, s, s, s, c, 'smooth', ry); } return this; }
  build() {
    mats(); const G = new T.Group();
    for (const [m, B] of Object.entries(this.b)) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(B.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(B.c, 3)); g.setIndex(B.i); const q = new T.Mesh(g, MATS[m]); q.castShadow = m !== 'ground' && m !== 'pave' && m !== 'glow'; q.receiveShadow = m !== 'glow'; G.add(q); }
    this.extra.forEach(m => G.add(m)); return G;
  }
}

// ---------- plants, people and animals (instanced) ----------
const part = f => { const k = new Kit(3); f(k); const g = new T.BufferGeometry(), p = [], n = [], c = [], ix = []; let v = 0; for (const B of Object.values(k.b)) { p.push(...B.p); n.push(...B.n); c.push(...B.c); B.i.forEach(i => ix.push(i + v)); v += B.v; } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g; };
const legs = (k, L, W, h, r, c) => { for (const a of [-1, 1]) for (const b of [-1, 1]) k.cyl(a * W, 0, b * L, r, h, c, 'smooth', { rt: r * 1.15, s: 8 }); };
export const MODELS = {
  tree: k => { k.cyl(0, 0, 0, .3, 3.4, '#5f4733', 'leaf', { rt: .16, s: 9 }); for (const [x, z, a] of [[.9, .3, -.5], [-.8, -.4, .55], [.1, -.9, 0]]) k.cyl(x * .2, 2.7, z * .2, .1, 2.2, '#5f4733', 'leaf', { rt: .04, s: 6, rz: a, rx: z * .5 }); for (const [x, y, z, s] of [[0, 4.9, 0, 1.75], [1.2, 4.2, .5, 1.15], [-1.1, 4.4, -.6, 1.2], [.2, 4, -1.3, 1.05], [-.3, 4, 1.3, 1.05], [.3, 6, .1, 1.05]]) k.ball(x, y, z, s, s * .8, s, '#2c4a22', 'leaf', 1); },
  dry: k => { k.cyl(0, 0, 0, .22, 2.7, '#75604a', 'leaf', { rt: .12, s: 8 }); for (const [x, z, a] of [[1, .3, -.75], [-1, -.3, .8], [.1, 1, .1]]) k.cyl(x * .1, 2.2, z * .1, .08, 1.9, '#75604a', 'leaf', { rt: .03, s: 5, rz: a, rx: z * .7 }); for (const [x, y, z, s] of [[0, 3.8, 0, 1.2], [1.4, 3.5, .4, .8], [-1.3, 3.6, -.5, .85]]) k.ball(x, y, z, s, s * .42, s, '#5e6230', 'leaf', 1); },
  pine: k => { k.cyl(0, 0, 0, .26, 10.6, '#4f3b2b', 'leaf', { rt: .04, s: 8 }); for (let i = 0; i < 5; i++) k.cyl(0, 2 + i * 1.75, 0, 1.15 - i * .2, 2.4, '#1f3d2a', 'leaf', { rt: .03, s: 8 }); },
  cypress: k => { k.cyl(0, 0, 0, .14, .7, '#5a4230', 'leaf', { s: 6 }); k.add(new T.SphereGeometry(1, 12, 10), 0, 3.4, 0, .5, 2.8, .5, '#1f3d26', 'leaf'); },
  palm: k => { let x = 0; for (let i = 0; i < 7; i++) { k.cyl(x, i * 1.25, 0, .2 - i * .008, 1.35, i % 2 ? '#8a7356' : '#7c664b', 'leaf', { s: 9, rz: -.07 }); x += .1 + i * .012; } for (let i = 0; i < 4; i++) k.ball(x + Math.cos(i * 1.6) * .3, 8.7, Math.sin(i * 1.6) * .3, .19, .23, .19, '#8a6a2d', 'leaf', 1); },
  bush: k => { k.ball(0, .4, 0, .62, .46, .62, '#33562a', 'leaf', 1); k.ball(.55, .3, .25, .4, .32, .4, '#2f5027', 'leaf', 1); },
  tea: k => { k.ball(0, .42, 0, .78, .5, .62, '#4f9140', 'leaf', 1); k.ball(.05, .62, 0, .66, .34, .52, '#6cae4a', 'leaf', 1); },
  coffee: k => { k.ball(0, .8, 0, .8, .8, .8, '#2f6a36', 'leaf', 1); for (let i = 0; i < 9; i++) k.ball(Math.cos(i * 2.4) * .72, .5 + i * .08, Math.sin(i * 2.4) * .72, .07, .07, .07, '#c22f2b', 'leaf', 2); },
  berry: k => { k.ball(0, .2, 0, .4, .22, .4, '#4b8f3e', 'leaf', 1); for (let i = 0; i < 6; i++) k.ball(Math.cos(i * 1.1) * .38, .13, Math.sin(i * 1.1) * .38, .07, .09, .07, '#d8232f', 'leaf', 2); },
  grass: k => { for (let i = 0; i < 9; i++) { const a = i * 2.4, d = .12 + (i % 3) * .16; k.cyl(Math.cos(a) * d, 0, Math.sin(a) * d, .05, 1.1 + (i % 4) * .25, i % 2 ? '#b5a85a' : '#8f9d4a', 'leaf', { rt: .004, s: 3, rz: Math.cos(a) * -.22, rx: Math.sin(a) * .22 }); } },
  flower: k => { const C = ['#e24a86', '#f3c53b', '#7f6be0', '#ffffff', '#e2643d']; for (let i = 0; i < 7; i++) { const a = i * 2.4, d = .1 + (i % 4) * .14, h = .3 + (i % 3) * .13; k.cyl(Math.cos(a) * d, 0, Math.sin(a) * d, .015, h, '#5c8f45', 'leaf', { s: 3 }); k.ball(Math.cos(a) * d, h, Math.sin(a) * d, .075, .05, .075, C[i % 5], 'leaf', 2); } },
  lily: k => { k.cyl(0, 0, 0, .55, .03, '#4f8c4a', 'leaf', { s: 10 }); k.ball(.25, .12, 0, .16, .13, .16, '#ef9cc0', 'leaf', 1); },
  mangrove: k => { for (let i = 0; i < 7; i++) { const a = i * .9; k.cyl(Math.cos(a) * 1.1, -.4, Math.sin(a) * 1.1, .07, 2.5, '#6b5642', 'leaf', { s: 5, rz: Math.cos(a) * .48, rx: -Math.sin(a) * .48 }); } k.cyl(0, 1.6, 0, .16, 2, '#6b5642', 'leaf', { s: 6 }); for (const [x, y, z, s] of [[0, 4.2, 0, 1.5], [1.3, 3.6, .4, 1], [-1.2, 3.7, -.5, 1.1]]) k.ball(x, y, z, s, s * .7, s, '#2f4f27', 'leaf', 1); },
  house: k => { k.deco(0, 0, 0, 6, 4.4, 5, '#efe5d2', 'wall'); for (const f of [1, -1]) { k.add(new T.BoxGeometry(7, .18, 3.6), 0, 5.3, f * 1.5, 1, 1, 1, '#9c4a3a', 'smooth', 0, f * .55); for (const x of [-1.8, 0, 1.8]) k.deco(x, 1.6, f * 2.5, .9, 1.3, .08, '#3f5561'); } },
  person: k => { k.cyl(0, .42, 0, .2, .98, '#ffffff', 'leaf', { rt: .16, s: 8 }); k.cyl(-.25, .78, 0, .05, .6, '#f2f2f2', 'leaf', { s: 5, rz: -.1 }); k.cyl(.25, .78, 0, .05, .6, '#f2f2f2', 'leaf', { s: 5, rz: .1 }); },
  head: k => { k.ball(0, 1.56, 0, .115, .14, .12, '#a87550', 'leaf', 1); k.ball(0, 1.61, -.025, .125, .12, .125, '#1d1613', 'leaf', 1); k.cyl(-.085, 0, 0, .062, .5, '#3c4152', 'leaf', { s: 6 }); k.cyl(.085, 0, 0, .062, .5, '#3c4152', 'leaf', { s: 6 }); },
  tiger: k => { legs(k, .75, .2, .8, .1, '#d9822b'); k.ball(0, .98, 0, .33, .34, 1.12, '#df8a30'); k.ball(0, .8, 0, .27, .22, .95, '#f2e6d0'); k.ball(0, 1.24, 1.25, .25, .24, .27, '#df8a30'); k.ball(0, 1.16, 1.45, .14, .11, .14, '#f5ecdc'); for (const s of [-1, 1]) { k.ball(s * .17, 1.45, 1.2, .07, .08, .04, '#2a1c12'); k.ball(s * .1, 1.29, 1.47, .028, .028, .028, '#111'); } for (let i = 0; i < 9; i++) { const z = -.85 + i * .2, w = Math.sqrt(Math.max(0, 1 - (z / 1.14) ** 2)); k.add(new T.TorusGeometry(.345 * w, .022, 4, 14, 4), 0, .98, z, 1, 1, 1, '#241711', 'smooth', 0, 0, -.42); } k.cyl(0, 1, -1.05, .05, 1, '#d9822b', 'smooth', { rx: -2.1, s: 6 }); },
  lion: k => { legs(k, .75, .2, .85, .1, '#c79a5b'); k.ball(0, 1.02, 0, .33, .35, 1.1, '#cda364'); k.ball(0, 1.3, 1.02, .42, .46, .32, '#7a4c26', 'leaf', 1); k.ball(0, 1.32, 1.28, .24, .25, .25, '#cda364'); k.ball(0, 1.22, 1.48, .14, .12, .12, '#e3c791'); for (const s of [-1, 1]) k.ball(s * .1, 1.38, 1.49, .028, .028, .028, '#111'); k.cyl(0, 1.05, -1, .045, 1, '#c79a5b', 'smooth', { rx: -2.2, s: 6 }); k.ball(0, .5, -1.8, .09, .12, .09, '#5b3a1e'); },
  elephant: k => { const c = '#77716c'; legs(k, 1, .5, 1.5, .27, c); k.ball(0, 2.1, 0, .98, 1, 1.65, c); k.ball(0, 2.55, 1.85, .62, .68, .6, c); for (const s of [-1, 1]) { k.ball(s * .72, 2.5, 1.65, .1, .62, .5, '#6b6561'); k.cyl(s * .28, 2.1, 2.25, .06, .75, '#f1e8d2', 'smooth', { rx: 1.1, rt: .02, s: 7 }); k.ball(s * .42, 2.72, 2.25, .05, .05, .05, '#151210'); } let y = 2.3, z = 2.4; for (let i = 0; i < 7; i++) { k.ball(0, y, z, .24 - i * .02, .25, .22 - i * .015, c); y -= .28; z += [.12, .07, .02, 0, -.02, .06, .12][i]; } k.cyl(0, 2.3, -1.6, .04, 1.1, c, 'smooth', { rx: 3, s: 5 }); },
  rhino: k => { const c = '#8b857d'; legs(k, .95, .38, .85, .2, c); k.ball(0, 1.3, 0, .72, .7, 1.45, c); k.ball(0, 1.35, .7, .76, .74, .5, '#827c74'); k.ball(0, 1.35, -.7, .75, .73, .55, '#827c74'); k.ball(0, 1.1, 1.75, .36, .38, .62, c); k.cyl(0, 1.3, 2.15, .13, .42, '#4c4640', 'smooth', { rt: .02, s: 8, rx: -.25 }); for (const s of [-1, 1]) { k.ball(s * .27, 1.55, 1.45, .08, .15, .06, '#6f6962'); k.ball(s * .3, 1.2, 1.95, .035, .035, .035, '#111'); } },
  deer: k => { legs(k, .42, .13, .8, .045, '#a9713c'); k.ball(0, .98, 0, .22, .24, .62, '#b97c42'); k.cyl(0, 1.05, .5, .09, .5, '#b97c42', 'smooth', { rx: .5, s: 7 }); k.ball(0, 1.6, .82, .1, .11, .19, '#b97c42'); for (const s of [-1, 1]) { k.cyl(s * .05, 1.68, .72, .018, .6, '#5a4028', 'smooth', { rz: -s * .3, s: 5 }); k.cyl(s * .16, 1.95, .72, .014, .3, '#5a4028', 'smooth', { rx: .7, s: 5 }); } for (let i = 0; i < 12; i++) k.ball((i % 2 ? .19 : -.19), 1 + (i % 3) * .08, -.45 + i * .08, .025, .025, .025, '#f4e8d2', 'leaf', 1); },
  camel: k => { const c = '#c09157'; legs(k, .62, .22, 1.45, .09, c); k.ball(0, 1.85, 0, .42, .45, .95, c); k.ball(0, 2.35, -.05, .3, .42, .4, c); k.deco(0, 2.05, -.05, .95, .12, 1, '#c2264f'); k.deco(0, 2.6, -.05, .5, .1, .7, '#e6a51e'); k.cyl(0, 1.95, .8, .14, 1.25, c, 'smooth', { rx: .55, rt: .1, s: 8 }); k.ball(0, 3.05, 1.62, .14, .15, .3, c); },
  cow: k => { legs(k, .6, .2, .75, .07, '#e4d9c6'); k.ball(0, 1.08, 0, .34, .37, .88, '#efe6d6'); k.ball(0, 1.45, .55, .17, .2, .2, '#e4d9c6'); k.ball(0, 1.35, 1.05, .16, .19, .27, '#efe6d6'); for (const s of [-1, 1]) k.cyl(s * .1, 1.5, 1, .03, .3, '#4a3d31', 'smooth', { rz: -s * .5, rt: .008, s: 5 }); },
  far0: k => MODELS.far(k, 0),
  far: (k, det = 1) => { const g = new T.IcosahedronGeometry(1, det), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), d = .82 + .36 * Math.abs(Math.sin(x * 5.1 + y * 3.3) * Math.cos(z * 4.7 - y * 2.1)); P.setXYZ(i, x * d, y * d, z * d); } const N = g.attributes.normal, v = new T.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const l = v.length(); v.normalize(); v.x += .5 * Math.sin(v.y * 9 + v.z * 5); v.z += .5 * Math.sin(v.x * 8 - v.y * 6); v.y += (l - 1) * 1.2 + .1; v.normalize(); N.setXYZ(i, v.x, v.y, v.z); } /* rounded crowns: the light runs over the corners */ k.add(g, 0, 1.6, 0, 2.6, 2.4, 2.6, '#476f35', 'leaf'); },
  bird: k => { k.ball(0, 0, 0, .07, .06, .2, '#f4f1ea', 'leaf', 1); k.add(new T.BoxGeometry(.8, .015, .16), 0, .03, 0, 1, 1, 1, '#dfe3e4', 'leaf'); },
  boat: k => { const r = [[0, 2.6], [.55, 1.4], [.7, 0], [.55, -1.4], [0, -2.6], [-.55, -1.4], [-.7, 0], [-.55, 1.4]]; k.loft(0, -.15, 0, r, [[0, .7], [.3, .95], [.6, 1.05], [.62, .92], [.35, .85]], '#7b4a2b', 'two', true); k.deco(0, .32, .5, 1, .06, .3, '#c99a5c'); k.deco(0, .32, -.8, 1, .06, .3, '#c99a5c'); },
  jeep: k => { k.deco(0, .55, 0, 1.7, .75, 3.7, '#4f6b3f'); k.deco(0, 1.3, .55, 1.6, .5, .08, '#20292b'); for (const z of [-.3, -1.3]) k.deco(0, 1.2, z, 1.5, .45, .5, '#36342f'); for (const x of [-.8, .8]) for (const z of [-1.15, 1.2]) k.cyl(x - .12, .42, z, .42, .24, '#1c1c1c', 'smooth', { rz: -Math.PI / 2, s: 14 }); k.deco(0, .75, 1.87, 1.3, .3, .06, '#d8d4c4'); }
};
// Leaf cards: [blobs [x,y,z,r], how many, card size, colours]. Normals point out from the crown so a tree shades as one soft mass.
const CARDS = { tree: ['clump', [[0, 5, 0, 2.5], [1.3, 4.2, .5, 1.8], [-1.2, 4.4, -.6, 1.9], [.2, 4, -1.4, 1.7], [-.3, 4, 1.4, 1.7], [.3, 6.3, .1, 1.7]], 54, 2.3, ['#5c9140', '#4c7f35', '#6a9a45', '#44742f'], 4.9], dry: ['clump', [[0, 3.8, 0, 1.9], [1.4, 3.5, .4, 1.35], [-1.3, 3.6, -.5, 1.45]], 22, 1.7, ['#a3a152', '#8e9448', '#b3a557'], 3.6, .55],
  cypress: ['clump', [[0, 1.3, 0, .62], [0, 2.3, 0, .72], [0, 3.3, 0, .72], [0, 4.3, 0, .62], [0, 5.2, 0, .46], [0, 5.9, 0, .3]], 60, .78, ['#2f5c37', '#27502f', '#356540'], 3.4, 1],
  bush: ['clump', [[0, .45, 0, .85], [.6, .35, .3, .55]], 12, 1.05, ['#5c8a3f', '#4f7c37', '#6a9645'], .4], mangrove: ['clump', [[0, 4.2, 0, 2.1], [1.3, 3.6, .4, 1.5], [-1.2, 3.7, -.5, 1.6]], 30, 2, ['#557f39', '#4a7434', '#628c40'], 3.9, .75] };
function cardGeo(n) {
  const P = [], N = [], C = [], U = [], I = [], r = rnd(n.length * 131 + 17), q = new T.Quaternion(), e = new T.Euler(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Color(); let v = 0;
  const quad = (cx, cy, cz, ax, ay, nx, ny, nz, col, sh) => { c.set(col).multiplyScalar(sh); for (const [u, w] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.push(cx + ax.x * (u - .5) + ay.x * (w - .5), cy + ax.y * (u - .5) + ay.y * (w - .5), cz + ax.z * (u - .5) + ay.z * (w - .5)); N.push(nx, ny, nz); C.push(c.r, c.g, c.b); U.push(u, w); } I.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4; };
  if (CARDS[n]) { const [, B, cnt, size, cols, cy, flat = .85] = CARDS[n]; for (let i = 0; i < cnt; i++) { const [bx, by, bz, br] = B[i % B.length], th = r() * 6.283, ph = Math.acos(1 - 1.75 * r()), d = br * (.62 + .42 * r()), dx = Math.sin(ph) * Math.cos(th), dy = Math.cos(ph), dz = Math.sin(ph) * Math.sin(th), x = bx + dx * d, y = by + dy * d * flat, z = bz + dz * d, s = size * (.8 + r() * .5); q.setFromEuler(e.set(r() * 6.283, r() * 6.283, r() * 6.283)); a.set(s, 0, 0).applyQuaternion(q); b.set(0, s, 0).applyQuaternion(q); const l = Math.hypot(x, y - cy + 1.2, z) || 1; quad(x, y, z, a, b, x / l, (y - cy + 1.2) / l, z / l, cols[i % cols.length], .7 + .3 * (dy * .5 + .5) + r() * .1); } }
  if (n === 'pine') for (let t = 0; t < 7; t++) { const y = 2.2 + t * 1.25, L = 2.9 - t * .36, k = 6 + (t < 4 ? 2 : 0); for (let i = 0; i < k; i++) { const th = (i + t * .37) / k * 6.283 + r() * .3, dx = Math.cos(th), dz = Math.sin(th), droop = .34 + r() * .12; a.set(dx * L, -droop * L, dz * L); b.set(-dz * L * .78, 0, dx * L * .78); quad(dx * L * .5, y - droop * L * .5, dz * L * .5, a, b, dx * .45, .85, dz * .45, t % 2 ? '#2f5a3c' : '#356545', .78 + r() * .3); } }
  if (n === 'pine') { a.set(0, 1.9, 0); b.set(1.5, 0, 0); quad(0, 11.2, 0, b, a, 0, 1, 0, '#356545', 1); b.set(0, 0, 1.5); quad(0, 11.2, 0, b, a, 0, 1, 0, '#356545', 1); }
  if (n === 'palm') { const x0 = .96; for (let i = 0; i < 15; i++) { const th = i / 15 * 6.283 + r() * .25, up = i % 3 === 0 ? .55 : i % 3 === 1 ? .12 : -.25, L = 3.5 + r() * .9, dx = Math.cos(th), dz = Math.sin(th); let px = x0, py = 8.95, pz = 0, sl = up; for (let s = 0; s < 3; s++) { const sg = L / 3, ex = px + dx * sg * Math.cos(sl), ey = py + sg * Math.sin(sl), ez = pz + dz * sg * Math.cos(sl), w = 1.7; a.set(ex - px, ey - py, ez - pz); b.set(-dz * w, 0, dx * w); const m = v; quad((px + ex) / 2, (py + ey) / 2, (pz + ez) / 2, a, b, dx * .25, .95, dz * .25, i % 2 ? '#5d9140' : '#4d8236', .85 + r() * .25); for (let j = 0; j < 4; j++) U[(m + j) * 2] = (s + U[(m + j) * 2]) / 3; px = ex; py = ey; pz = ez; sl -= .55; } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
const CG = {}; export const cardsOf = n => (CARDS[n] || n === 'pine' || n === 'palm') ? [CG[n] ||= cardGeo(n), n === 'pine' ? 'needle' : n === 'palm' ? 'frond' : CARDS[n][0]] : null;
const MG = {}; export const model = n => MG[n] ||= part(MODELS[n]);

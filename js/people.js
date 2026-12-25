// Visitors: people with photographed faces, skin and clothes, who walk and stand as recorded people did.
// tools/bake_people.py makes both files from the Microsoft Rocketbox avatar library (MIT licence, Copyright (c) 2020 Microsoft): assets/people.json holds light
// versions, small pictures and the movements and comes first; assets/people_near.json holds the full figures and pictures for those close by.
// The movements of 19 bones lie in a small picture that the graphics chip reads. A garment can take any colour: the fourth channel of a picture says where.
import * as T from '../vendor/three.min.js';
const BONES = 19, PAD = 3, B64 = b => { const s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
let LOAD = null, KIT = null;
const get = async f => { const r = await fetch('assets/' + f); if (!r.ok) throw new Error(f + ': ' + r.status); return r.json(); };
const picture = async (b, small) => { const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; if (small) { o.resizeWidth = 1024; o.resizeHeight = 512; o.resizeQuality = 'high'; } const t = new T.Texture(await createImageBitmap(new Blob([B64(b)], { type: 'image/webp' }), o)); t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = small ? 2 : 6; t.needsUpdate = true; return t; };
const shape = L => { const u = B64(L.v), g = new T.BufferGeometry(), at = (A, off, size, norm) => { const s = 28 / A.BYTES_PER_ELEMENT, V = new A(u.buffer), o = off / A.BYTES_PER_ELEMENT, out = new A(L.nv * size); for (let i = 0; i < L.nv; i++) for (let k = 0; k < size; k++) out[i * size + k] = V[i * s + o + k]; return new T.BufferAttribute(out, size, norm); };
  g.setAttribute('position', at(Int16Array, 0, 4, true)); g.setAttribute('normal', at(Int8Array, 8, 4, true)); g.setAttribute('tint', at(Uint8Array, 12, 4, true)); g.setAttribute('bone', at(Uint8Array, 16, 4, false)); g.setAttribute('share', at(Uint8Array, 20, 4, true)); g.setAttribute('spot', at(Uint16Array, 24, 2, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(B64(L.i).buffer), 1)); return g; };
// The people are fetched once and kept; a walk-through opens without waiting for them. low: a phone, smaller pictures
export const load = low => LOAD ||= (async () => {
  const j = await get('people.json'), rows = j.rows, n = j.people.length, rig = new T.DataTexture(new Uint16Array(B64(j.rig).buffer), BONES * PAD, rows * n, T.RGBAFormat, T.HalfFloatType); rig.minFilter = rig.magFilter = T.LinearFilter; rig.generateMipmaps = false; rig.needsUpdate = true; const pics = await Promise.all(j.people.map(p => picture(p.pic)));
  KIT = { rig, rows, walk: j.walk, idle: j.idle, room: j.room, near: false, P: j.people.map((p, i) => ({ name: p.name, h: p.h, stride: p.stride, secs: p.secs, base: i * rows, geo: [null, shape(p.mesh)], pic: { value: pics[i] } })) };
  KIT.full = (async () => { const q = await get('people_near.json'); for (const [i, p] of q.people.entries()) { const F = KIT.P[i], t = await picture(p.pic, low), old = F.pic.value; F.geo[0] = shape(p.mesh); F.pic.value = t; old.dispose(); } KIT.near = true; })().catch(() => 0); return KIT;
})().catch(e => { LOAD = null; throw e; });

const SKIN_V = `#include <common>
attribute vec4 bone;attribute vec4 share;
#ifdef FOLK
attribute vec4 tint;attribute vec2 spot;attribute vec4 dyeB;attribute vec3 dyeC;attribute vec4 cut;varying vec4 vDye;varying vec4 vSpot;varying vec3 vCut;
#endif
attribute vec4 dyeA;uniform highp sampler2D rig;uniform float rigH;
mat4 bone_(float b,float y){float x=b*3.;vec4 a=texture2D(rig,vec2((x+.5)/57.,y)),c=texture2D(rig,vec2((x+1.5)/57.,y)),d=texture2D(rig,vec2((x+2.5)/57.,y));return mat4(a.x,c.x,d.x,0.,a.y,c.y,d.y,0.,a.z,c.z,d.z,0.,a.w,c.w,d.w,1.);}
mat4 pose_(){float y=(dyeA.w+.5)/rigH;return bone_(bone.x,y)*share.x+bone_(bone.y,y)*share.y+bone_(bone.z,y)*share.z+bone_(bone.w,y)*share.w;}`;
const PLACE = `vec4 rest_=vec4(position.xyz*2.2,1.);vec3 transformed=(pose_()*rest_).xyz;`;
const FRAG = `#include <common>
varying vec4 vDye;varying vec4 vSpot;varying vec3 vCut;varying float vTone;uniform sampler2D pic;uniform float room;float skin_;
vec3 cloth_(vec3 c,vec2 p,float kind,float seed){ // small woven and printed patterns, fading out with distance
  float k=1.-smoothstep(.25,.9,length(fwidth(p))*30.);vec3 light=mix(c,vec3(1.),.5),dark=c*.55;
  if(kind<.5)return c;
  if(kind<1.5){vec2 q=abs(fract(p/.045+seed)-.5);float l=smoothstep(.40,.44,q.x)+smoothstep(.40,.44,q.y);return mix(c,dark,l*.3*k);}
  if(kind<2.5){float l=smoothstep(.30,.36,abs(fract(p.x/.018+seed)-.5));return mix(c,light,l*.45*k);}
  if(kind<3.5){vec2 g=p/.05;g.x+=.5*mod(floor(g.y),2.);vec2 q=fract(g)-.5;float r=length(q*vec2(1.,.8));return mix(c,light,(smoothstep(.15,.11,r)-smoothstep(.08,.04,r)*.6)*.8*k);}
  vec2 g=p/.09;vec2 q=fract(g)-.5;float a=atan(q.y,q.x),r=length(q);c=mix(c,light,smoothstep(.03,-.03,r-.17-.08*cos(a*5.+seed))*.6*k);return mix(c,dark,smoothstep(.02,-.02,r-.06)*k);}`;
const COLOR = `vec4 t_=texture2D(pic,vSpot.xy);vec3 dye_=vDye.rgb;skin_=0.;
if(vSpot.w>.5){if(t_.a<.38)discard;if(vSpot.w>1.5)t_.rgb*=dye_*1.5;}
else{if(t_.a<.98&&vSpot.x<.5&&vDye.w>.5)dye_=cloth_(dye_,vSpot.xy*vec2(3.3,1.65),vDye.w,vCut.x);skin_=t_.a;t_.rgb*=mix(dye_/room,vec3(vTone),t_.a);}
diffuseColor.rgb*=t_.rgb*vSpot.z;`;
let DEPTH = null;
const hook = (m, pic) => { m.onBeforeCompile = s => { s.uniforms.rig = { value: KIT.rig }; s.uniforms.rigH = { value: KIT.rows * KIT.P.length }; s.vertexShader = (pic ? '#define FOLK\nvarying float vTone;\n' : '') + s.vertexShader.replace('#include <common>', SKIN_V).replace('#include <begin_vertex>', PLACE);
    if (pic) { s.uniforms.pic = pic; s.uniforms.room = { value: KIT.room }; s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(mat3(pose_())*normal.xyz);').replace('#include <color_vertex>', 'float slot_=floor(tint.x*255.+.5);vDye=slot_<.5?vec4(dyeA.rgb,cut.x):slot_<1.5?vec4(dyeB.rgb,0.):vec4(dyeC,0.);vTone=dyeB.w;vCut=cut.yzw;vSpot=vec4(spot,tint.z,floor(tint.y*255.+.5));');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', FRAG).replace('#include <color_fragment>', COLOR).replace('#include <normal_fragment_maps>', 'if(vSpot.w>.5)normal=normalize(vNormal);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.62,skin_);'); } }; m.customProgramCacheKey = () => 'people' + (pic ? 1 : 0); return m; };
const mats = () => { for (const F of KIT.P) F.mat ||= hook(new T.MeshStandardMaterial({ roughness: .86, side: T.DoubleSide }), F.pic); DEPTH ||= hook(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }), null); };

const SHIRT = ['#e9e6de', '#a9c1d9', '#6f89a3', '#cdb98f', '#46647f', '#b9c4ca', '#7a3a33', '#3f5d4a', '#2d3c55', '#b98d3e', '#c7d3bd'], KURTA = ['#efe8d8', '#e2d1b0', '#f1f0ec', '#b9cbb0', '#d9b68c', '#9fb4d0', '#6f3631', '#48617d'], PANT = ['#262b35', '#2f3c56', '#5b5344', '#23262b', '#6d6350'], WHITE = ['#e6e1d4', '#efece4', '#dcd3be'], TURBAN = ['#b03a1c', '#c98618', '#9c1a4b', '#e6e2d6', '#24603f', '#23407a'], COAT = ['#4a5058', '#3a4a3e', '#5a4a3a', '#2f3b52', '#7b7466'];
const SARI = ['#93184a', '#bd651b', '#1a6a47', '#21417c', '#962323', '#b98d22', '#523079', '#126a6c', '#a83c67', '#6b2c20', '#2d6388'], SUIT = ['#a5285a', '#20706a', '#bf7328', '#394884', '#7b2d61', '#cfb58e', '#4b7a3b', '#b0453a'], LEG = ['#e8e2d6', '#2b2b33', '#cdbd9b', '#6b293f'], KID = ['#c94f2f', '#2f78b0', '#d9a130', '#3b8757', '#bf4470', '#6c4d9c'], BLAZER = ['#7d434c', '#566a78', '#9c8360', '#4c5a4b', '#bcab90'], SOUTH = ['#f1efe8', '#e9e6de', '#c9d6e2', '#dfd0ae', '#b7cdbd', '#a9c1d9'], TOPI = ['#8c2430', '#2f6b4a', '#7a2c5c', '#b5542a'], TEE = ['#e6e3da', '#8fb0c9', '#c4686b', '#3f5f86', '#5f8a72', '#d8b25a', '#3a3d46', '#b58aa8'], KNIT = ['#6d6256', '#7b3040', '#3d5a54', '#a58a62', '#46506e', '#8b5a3a'];
// what each person wears: colours of the upper garment, the lower one and the third (scarf, dupatta, turban), and the patterns that suit the upper one
const WEAR = { man_shirt: [SHIRT, PANT, SHIRT, [0, 0, 1, 2]], man_older: [SHIRT, PANT, SHIRT, [0, 0, 1]], man_jacket: [COAT, PANT, COAT, [0]], man_kurta: [KURTA, WHITE, KURTA, [0]], man_turban: [WHITE, WHITE, TURBAN, [0]], man_sikh: [SHIRT, PANT, TURBAN, [0, 0, 1]], man_dhoti: [SOUTH, WHITE, WHITE, [0, 0, 1]], man_cap: [COAT, PANT, TOPI, [0]], woman_jacket: [BLAZER, PANT, BLAZER, [0]], woman_cardigan: [KNIT, PANT, KNIT, [0]], woman_tee: [TEE, PANT, TEE, [0, 0, 2]], woman_sweater: [KNIT, PANT, KNIT, [0]], woman_office: [COAT, PANT, COAT, [0]], woman_scarf: [SUIT, LEG, SARI, [0, 3, 4]], woman_suit: [SUIT, LEG, SARI, [0, 3, 4]], woman_sari: [SARI, SARI, SARI, [0]], woman_sari2: [SARI, SARI, SARI, [0]], girl: [KID, PANT, KID, [0, 3]], girl_suit: [KID, LEG, KID, [0, 3]], boy: [KID, PANT, KID, [0]], boy_small: [KID, PANT, KID, [0]] };
// how often each is met: western clothes for most women in general; saris and suits at temples and other religious places; a head scarf seldom, and more where every head is covered
const ODDS = { man_shirt: .15, man_older: .09, man_jacket: .08, man_kurta: .05, man_turban: .004, man_sikh: .006, man_dhoti: .004, man_cap: 0, woman_tee: .09, woman_jacket: .07, woman_cardigan: .07, woman_office: .05, woman_sweater: .04, woman_suit: .05, woman_sari: .03, woman_sari2: .02, woman_scarf: .006, girl: .05, girl_suit: .02, boy: .06, boy_small: .04 };
const FAITH = { man_shirt: .12, man_older: .09, man_jacket: .02, man_kurta: .15, man_turban: .006, man_sikh: .008, man_dhoti: .03, man_cap: 0, woman_tee: .008, woman_jacket: .008, woman_cardigan: .02, woman_office: 0, woman_sweater: .008, woman_suit: .13, woman_sari: .15, woman_sari2: .12, woman_scarf: .006, girl: .02, girl_suit: .05, boy: .05, boy_small: .03 };
// what is worn more, or less, in each part of the country, and the colours usual there. Typical dress, not a rule: every place still has a mixed crowd
const COLD = { man_jacket: 2.6, woman_jacket: 2, woman_cardigan: 2.4, woman_tee: .3, woman_sari: .5, woman_sari2: .5, man_kurta: .7, boy_small: .3 }, SOUTHERN = { man_dhoti: 26, woman_sari: 1.7, woman_sari2: 1.7, man_kurta: .3, man_turban: 0, man_sikh: .3, man_jacket: .3, woman_jacket: .6 }, KASAVU = ['#efe6cf', '#f1ead8', '#ece0c4', '#efe6cf', '#1a6a47', '#93184a'];
const REGION = [
  [/^Punjab$/, { man_sikh: 34, man_turban: 0, man_dhoti: 0, woman_suit: 2.6, woman_sari: .3, woman_sari2: .3, man_kurta: 1.3 }], [/Chandigarh/, { man_sikh: 24, man_turban: 0, woman_suit: 1.8, woman_sari: .4, woman_sari2: .4 }], [/Haryana/, { man_sikh: 6, man_turban: 8, woman_suit: 1.8 }],
  [/Rajasthan/, { man_turban: 34, man_kurta: 1.5, woman_sari: 1.8, woman_sari2: 1.8 }, { woman_sari: ['#c2255c', '#d9480f', '#b98d22', '#962323', '#a83c67'], woman_sari2: ['#d9480f', '#c2255c', '#bd651b', '#1a6a47', '#962323'] }], [/Gujarat/, { man_turban: 9, man_kurta: 1.5, woman_sari: 1.4, woman_sari2: 1.4 }],
  [/Kerala|Lakshadweep/, SOUTHERN, { woman_sari: KASAVU, woman_sari2: KASAVU }], [/Tamil|Karnataka|Andhra|Telangana|Puducherry/, SOUTHERN], [/Goa$/, { man_dhoti: 3, man_turban: 0 }], [/Bengal|Odisha|Tripura/, { man_dhoti: 7, man_kurta: 1.4, woman_sari: 1.7, woman_sari2: 1.7, man_turban: 0 }, { woman_sari2: ['#f0e8d6', '#962323', '#efe6cf', '#93184a'] }],
  [/Assam/, { man_dhoti: 6, man_turban: 0, woman_sari: 1.7, woman_sari2: 1.7 }, { woman_sari: ['#ead9ae', '#e4cf9c', '#efe3c4'], woman_sari2: ['#ead9ae', '#f0e8d6', '#962323'] }], [/Himachal/, { ...COLD, man_cap: 12 }], [/Ladakh|Kashmir|Uttarakhand|Sikkim|Arunachal|Nagaland|Meghalaya|Manipur|Mizoram/, { ...COLD, man_turban: 0, man_dhoti: 0 }], [/Bihar|Jharkhand|Uttar Pradesh|Madhya|Chhattisgarh|Maharashtra/, { man_dhoti: 5 }] ];
const ATTR = [['dyeA', 4], ['dyeB', 4], ['dyeC', 3], ['cut', 4]]   /* the dyes; in their fourth places the moment of the movement and the skin tone */;
export class People {
  // list: [{x, y, z, a (heading), v (speed), s (scale), w (stride phase)}], updated by the caller; call sync() after moving them
  constructor(scene, list, o = {}) {
    this.list = list; this.g = new T.Group(); this.near = o.near || 12; this.gone = false; scene.add(this.g);
    load(o.low).then(() => this.gone || this.dress(o)).catch(() => 0);
  }
  dress(o) {
    mats(); const r = Math.random, pick = a => a[(r() * a.length) | 0], by = KIT.P.map(() => []), id = n => KIT.P.findIndex(p => p.name === n), col = new T.Color(), [, more = {}, tints = {}] = REGION.find(q => q[0].test(o.state || '')) || [], odds = KIT.P.map(p => { const n = p.name, b = (o.faith ? FAITH : ODDS)[n] ?? .03; return [n, n === 'man_cap' ? (more[n] ? .1 : 0) : b * (more[n] ?? 1) * (!o.cover ? 1 : n === 'woman_scarf' ? 12 : n === 'man_sikh' ? 2 : .5)]; }), sum = odds.reduce((a, b) => a + b[1], 0);
    let bag = []; const draw = () => { if (o.only) return id(o.only[this.n0 = (this.n0 ?? -1) + 1] || o.only[0]); if (!bag.length) { for (const [n, w] of odds) for (let i = 0; i < Math.floor(w / sum * 34 + r()); i++) bag.push(id(n)); } return bag.splice((r() * bag.length) | 0, 1)[0]; };
    for (const p of this.list) { const k = p.k = draw(), F = KIT.P[k], W = WEAR[F.name] || WEAR.man_shirt; p.s = F.h < 1.45 ? .88 + r() * .2 : .965 + r() * .07; p.idle = r() < .7 ? 0 : 1; p.beat = r(); p.pace = .85 + r() * .3; p.tone = .84 + r() * .3; const set = a => { col.set(pick(a)); const h = {}; col.getHSL(h); col.setHSL(h.h + (r() - .5) * .02, h.s, Math.min(.92, h.l * (.9 + r() * .2))); return col.toArray(); }; p.dA = set(tints[F.name] || W[0]); p.dB = set(W[1]); p.dC = set(W[2]); p.cut = [pick(W[3]), r() * 6, 0, k]; by[k].push(p); }
    this.by = by; this.sets = KIT.P.map((F, k) => by[k].length ? [null, this.make(F, 1, by[k].length)] : null); if (KIT.near) this.sharpen(); else KIT.full.then(() => this.gone || !KIT.near || this.sharpen());
    this.sync(0, this.eye);
  }
  sharpen() { this.sets.forEach((s, k) => { if (s) s[0] = this.make(KIT.P[k], 0, Math.min(this.by[k].length, this.near)); }); this.sync(0, this.eye); }
  make(F, l, n) { const g = F.geo[l], G = new T.BufferGeometry(); 
    for (const a in g.attributes) G.setAttribute(a, g.attributes[a]); G.setIndex(g.index); for (const [a, s] of ATTR) { const A = new T.InstancedBufferAttribute(new Float32Array(n * s), s); A.setUsage(T.DynamicDrawUsage); G.setAttribute(a, A); }
    const m = new T.InstancedMesh(G, F.mat, n); m.customDepthMaterial = DEPTH; m.castShadow = true; m.receiveShadow = l === 0; m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(T.DynamicDrawUsage); this.g.add(m); return m;
  }
  sync(dt = 0, eye) {
    if (eye) this.eye = eye; if (!this.sets) return; const M4 = this.M4 ||= new T.Matrix4(), q = this.q ||= new T.Quaternion(), Y = this.Y ||= new T.Vector3(0, 1, 0), P = this.P ||= new T.Vector3(), S = this.S ||= new T.Vector3(), E = this.eye;
    if (E) { for (const p of this.list) p.d = Math.hypot(p.x - E.x, p.z - E.z) * (p.lod === 0 ? .92 : 1); const s = this.order ||= [...this.list]; s.sort((a, b) => a.d - b.d); s.forEach((p, i) => p.lod = KIT.near && i < this.near && p.d < 30 ? 0 : 1); } else for (const p of this.list) p.lod = 1;
    this.by.forEach((L, k) => { const F = KIT.P[k], ms = this.sets[k]; if (!ms) return; const n = [0, 0]; for (const p of L) { const m = ms[p.lod], i = n[p.lod]++, A = m.geometry.attributes; let row; if (p.v) { p.beat = (p.beat + dt * p.v / (F.stride * p.s)) % 1; row = p.beat * KIT.walk; } else { p.beat = (p.beat + dt * p.pace / F.secs[p.idle]) % 1; row = KIT.walk + 1 + p.idle * (KIT.idle + 1) + p.beat * KIT.idle; }
        M4.compose(P.set(p.x, p.y, p.z), q.setFromAxisAngle(Y, p.a), S.setScalar(p.s)); m.setMatrixAt(i, M4); A.dyeA.set(p.dA, i * 4); A.dyeA.setW(i, F.base + row); A.dyeB.set(p.dB, i * 4); A.dyeB.setW(i, p.tone); A.dyeC.set(p.dC, i * 3); A.cut.set(p.cut, i * 4); }
      ms.forEach((m, l) => { if (!m) return; m.count = n[l]; m.visible = !!n[l]; if (n[l]) { m.instanceMatrix.needsUpdate = true; for (const [a] of ATTR) m.geometry.attributes[a].needsUpdate = true; } }); });
  }
  dispose() { this.gone = true; this.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); this.g.removeFromParent(); }
}

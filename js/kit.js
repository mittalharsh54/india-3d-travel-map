// A small kit of parts for building places: walls, arches, domes, spires, trees, people, plus floors and colliders to walk on.
import * as T from '../vendor/three.min.js';
import { animal, isAnimal } from './animals.js';
import { solidPlant, leafCard, crown, drawLeaves, rockGeo, tuft, bladeMat } from './flora.js';
export const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const col = c => new T.Color(c);
const M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler();

// Photographed surfaces (assets/tex, from Poly Haven, CC0). Each picture tiles and comes as two files: -c, how much lighter, darker or warmer the
// surface is than its own average, so it takes the colour a scene asks for, and -n, its relief (slope across, slope up, height).
// They are laid on in world space, so stones keep one size everywhere and nothing needs its own unwrapping.
const LOWQ = typeof matchMedia !== 'undefined' && (matchMedia('(pointer:coarse)').matches || innerWidth < 760);
const TEX_PX = LOWQ ? 512 : 1024;   // the larger pictures are for screens that can show them
const SURF = { wall: { t: 'wall', m: 3.4, c: .92, n: 1.05 }, smooth: { t: 'stone', m: 2.6, c: .62, n: .5 }, pave: { t: 'pave', m: 2.8, c: .72, n: .8 }, ground: { t: 'soil', m: 2.6, c: .85, n: .9 }, land: { t: 'soil', m: 2.6, c: .85, n: .9 }, rock: { t: 'rock', m: 5.5, c: 1, n: 1.3 } };
const PIX = {}, waits = [];
const flat = (r, g, b) => { const t = new T.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
function pic(name) { // { c, n }: two uniforms, neutral until the pictures are here
  if (PIX[name]) return PIX[name]; const u = PIX[name] = { c: { value: flat(161, 161, 161) }, n: { value: flat(128, 128, 200) } };
  if (typeof document !== 'undefined') for (const k of ['c', 'n']) waits.push(new Promise(res => { const get = px => new T.TextureLoader().load(`assets/tex/${name}-${k}-${px}.webp`, t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.NoColorSpace; t.anisotropy = LOWQ ? 2 : 6; const old = u[k].value; u[k].value = t; old.dispose(); res(); }, undefined, () => px > 512 ? get(512) : res()); get(TEX_PX); }));
  return u;
}
export const surfaces = () => { mats(); return Promise.all(waits); };   // js/walk.js waits for these, for a moment, before it opens the first scene
// three projections, blended where a face leans; phones take the one that faces it best
const photo = one => `uniform sampler2D tC,tN;

${LOWQ || one ? `void lay(sampler2D C,sampler2D N,vec3 p,vec3 nw,float S,out vec3 col,out vec3 dn,out float hgt){
vec3 a=abs(nw),q=p/S;bool Y=a.y>=max(a.x,a.z),X=!Y&&a.x>a.z;vec2 u=Y?q.xz:X?q.zy:q.xy;
vec3 t=texture2D(C,u).rgb;col=t*t*2.5;t=texture2D(N,u).rgb;hgt=t.z;t.xy=t.xy*2.-1.;dn=Y?vec3(t.x,0.,t.y):X?vec3(0.,t.y,t.x):vec3(t.xy,0.);}` : `void lay(sampler2D C,sampler2D N,vec3 p,vec3 nw,float S,out vec3 col,out vec3 dn,out float hgt){
vec3 a=abs(nw),w=pow(a,vec3(7.));w/=max(w.x+w.y+w.z,1e-4);vec3 q=p/S,qx=dFdx(q),qy=dFdy(q);col=vec3(0.);dn=vec3(0.);hgt=0.;vec3 t;
if(w.x>.02){t=textureGrad(C,q.zy,qx.zy,qy.zy).rgb;col+=w.x*t*t;t=textureGrad(N,q.zy,qx.zy,qy.zy).rgb;dn+=w.x*vec3(0.,t.y*2.-1.,t.x*2.-1.);hgt+=w.x*t.z;}
if(w.y>.02){t=textureGrad(C,q.xz,qx.xz,qy.xz).rgb;col+=w.y*t*t;t=textureGrad(N,q.xz,qx.xz,qy.xz).rgb;dn+=w.y*vec3(t.x*2.-1.,0.,t.y*2.-1.);hgt+=w.y*t.z;}
if(w.z>.02){t=textureGrad(C,q.xy,qx.xy,qy.xy).rgb;col+=w.z*t*t;t=textureGrad(N,q.xy,qx.xy,qy.xy).rgb;dn+=w.z*vec3(t.x*2.-1.,t.y*2.-1.,0.);hgt+=w.z*t.z;}
float s=1./(w.x*step(.02,w.x)+w.y*step(.02,w.y)+w.z*step(.02,w.z));col*=s*2.5;dn*=s;hgt*=s;}`}`;
function detail(mat, kind, hk = kind) {
  const S = SURF[hk], P = pic(S.t), G = kind === 'ground' ? pic('grass') : null;
  mat.onBeforeCompile = s => {
    s.uniforms.tC = P.c; s.uniforms.tN = P.n; if (G) { s.uniforms.gC = G.c; s.uniforms.gNt = G.n; }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
vWp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz; vWn=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
#else
vWp=(modelMatrix*vec4(position,1.)).xyz; vWn=normalize(mat3(modelMatrix)*normal);
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWp; varying vec3 vWn; float gM=0.,gG=.5,gF=1.,gH=.5; vec3 gN=vec3(0.);
float hh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}
${photo(kind === 'ground' || kind === 'pave')}${G ? 'uniform sampler2D gC,gNt;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float zz=vViewPosition.z; gF=1.-smoothstep(45.,170.,zz); gG=ns(vWp*.21)*.65+ns(vWp*1.1)*.35;
{vec3 c0=diffuseColor.rgb;float lum=dot(c0,vec3(.3,.59,.11)),mx=max(max(c0.r,c0.g),c0.b),sat=(mx-min(min(c0.r,c0.g),c0.b))/max(mx,.02);
diffuseColor.rgb=mix(vec3(lum),c0,${kind === 'ground' ? '.84' : '.8'});
${kind === 'smooth' || kind === 'pave' ? 'gM=smoothstep(.6,.76,lum)*(1.-smoothstep(.1,.24,sat));' : ''}   // white stone is polished marble: fine veins instead of pores
vec3 c,n;float h;lay(tC,tN,vWp,vWn,${S.m.toFixed(2)},c,n,h);
${LOWQ ? '' : `{vec3 a=abs(vWn);vec2 q=(a.y>a.x&&a.y>a.z?vWp.zx:a.x>a.z?vWp.yz:vWp.yx)*${(1 / (S.m * 4.3)).toFixed(4)}+.37,g=vec2(max(fwidth(vWp.x),max(fwidth(vWp.y),fwidth(vWp.z)))*${(1 / (S.m * 4.3)).toFixed(4)},0.);vec3 c2=textureGrad(tC,q,g,g.yx).rgb;c2*=c2*2.5;c=mix(c*mix(vec3(1.),c2,.45),c2,smoothstep(14.,70.,zz)*.7);}`}
${G ? `{float lw=smoothstep(.02,.16,(c0.g-max(c0.r,c0.b))/max(c0.g,.02)+(gG-.5)*.1);if(lw>.01){vec2 q=vWp.xz/2.3;vec3 a=texture2D(gC,q).rgb,${LOWQ ? '' : 'b=texture2D(gC,q.yx*.231+.37).rgb,'}d=texture2D(gNt,q).rgb;a*=a*2.5;${LOWQ ? '' : 'b*=b*2.5;a=mix(a*mix(vec3(1.),b,.5),b,smoothstep(10.,60.,zz)*.7);'}c=mix(c,a,lw);n=mix(n,vec3(d.x*2.-1.,0.,d.y*2.-1.)*1.1,lw);h=mix(h,d.z,lw);}}` : ''}
float k=${S.c.toFixed(2)}*mix(1.,${kind === 'pave' ? '.55' : '.2'},gM);${kind === 'smooth' ? 'k*=mix(1.,.6,smoothstep(.35,.75,sat));' : ''}
diffuseColor.rgb*=mix(vec3(1.),c,k);gH=h;gN=n*${S.n.toFixed(2)}*mix(1.,.12,gM)*gF;
diffuseColor.rgb*=(.83+.34*gG)*mix(vec3(1.03,1.,.96),vec3(.975,1.,1.025),gG);
${kind === 'smooth' || kind === 'pave' ? `if(gM>.01){float near=1.-smoothstep(16.,64.,zz),vn=abs(ns(vWp*2.3+vec3(ns(vWp*5.1)*2.2))-.5),v2=abs(ns(vWp*7.7+vec3(ns(vWp*13.)*1.4))-.5);diffuseColor.rgb*=1.-gM*near*(.06*(1.-smoothstep(0.,.07,vn))+.02*(1.-smoothstep(0.,.05,v2)));}` : ''}
${kind === 'wall' || kind === 'smooth' ? `{float vert=1.-smoothstep(.25,.7,abs(vWn.y)),st=ns(vec3(vWp.x*1.9,vWp.y*.14,vWp.z*1.9));diffuseColor.rgb*=1.-vert*.15*smoothstep(.5,.9,st)*(1.-gM*.75);}` : ''}
${kind === 'wall' ? `{vec3 a=abs(vWn);if(a.y<.5){vec2 q=vec2(a.x>a.z?vWp.z:vWp.x,vWp.y)/vec2(.85,.425);float rw=floor(q.y),f=1.-smoothstep(40.,150.,zz);q.x+=.5*mod(rw,2.);float t=fract(sin(dot(vec2(floor(q.x),rw),vec2(127.1,311.7)))*43758.5),w=ns(vWp*vec3(.09,.05,.09)+7.);diffuseColor.rgb*=mix(1.,.86+.26*t,f*(1.-gM));diffuseColor.rgb*=mix(vec3(.8,.79,.8),vec3(1.09,1.07,1.02),smoothstep(.25,.7,w));
vec2 e=abs(fract(q)-.5);float jn=max(smoothstep(.44,.5,e.x),smoothstep(.4,.5,e.y));diffuseColor.rgb*=1.-.17*jn*(smoothstep(6.,18.,zz)-smoothstep(45.,120.,zz))*(1.-gM);}}` : ''}
${kind === 'ground' ? `diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.1,1.02,.82),.5*smoothstep(.5,.8,gG));` : ''}
${hk === 'land' ? `float fr=smoothstep(30.,140.,zz);if(fr>.01){float m1=ns(vWp*vec3(.035,.02,.035)),m2=ns(vWp*.0075+3.),l3=dot(diffuseColor.rgb,vec3(.3,.59,.11)),sn=smoothstep(.55,.75,l3);   // the land beyond: patches of growth, bare earth and, where it is steep, rock in layers
vec3 k=diffuseColor.rgb*mix(vec3(.72,.76,.74),vec3(1.2,1.13,1.),smoothstep(.2,.8,m1*.6+m2*.4));float gr=smoothstep(.02,.16,(diffuseColor.g-max(diffuseColor.r,diffuseColor.b))/max(diffuseColor.g,.02)),sl=1.-vWn.y,m3=${LOWQ ? 'm1' : 'ns(vWp*vec3(.05,.09,.05)+m1*3.)'};k=mix(k,k*mix(vec3(.62,.74,.6),vec3(1.12,1.05,.86),smoothstep(.3,.7,m3*.5+m2*.5)),gr);float rk=smoothstep(.05+.09*gr,.24+.12*gr,sl+(m3-.5)*.2);float ly=${LOWQ ? 'm2' : 'ns(vec3(vWp.x*.02,vWp.y*.05+m1*3.,vWp.z*.02))*.55+m3*.45'};
k=mix(k,mix(vec3(.17,.155,.14),vec3(.42,.38,.33),ly)*mix(1.,.8,m2),rk*mix(.6,.85,sn));${LOWQ ? '' : `if(fr>.02){vec3 q=vWp*vec3(.028,.012,.028);float e=.35,g0=ns(q)+.5*ns(q*2.9);gN+=vec3(g0-ns(q+vec3(e,0,0))-.5*ns((q+vec3(e,0,0))*2.9),0.,g0-ns(q+vec3(0,0,e))-.5*ns((q+vec3(0,0,e))*2.9))*(.35+2.2*smoothstep(.02,.25,sl))*fr;}`}   // gullies
diffuseColor.rgb=mix(diffuseColor.rgb,k,fr);}` : ''}
{float l4=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb*=mix(1.,.8,smoothstep(.5,.95,l4));}}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor=clamp(mix(roughnessFactor,${kind === 'pave' ? '.26' : '.4'},gM*.85)+(gG-.5)*.24-(gH-.5)*.12,.08,1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
normal=normalize(normal+(viewMatrix*vec4(gN,0.)).xyz);`);
  };
  mat.customProgramCacheKey = () => 'p' + kind + hk + (LOWQ ? 1 : 0); return mat;
}
// Carved stone: one sheet of sixteen reliefs (tools/bake_ornament.py). Each corner says where it lies in which tile: attribute o = (across, up, tile).
export const ORN = { star: 0, round: 1, flower: 2, door: 3, lotus: 4, scroll: 5, figures: 6, mirror: 7, medal: 8, coffer: 9, elephant: 10, shrine: 11, window: 12, inlay: 13, bead: 14, net: 15 };
const ornPic = () => { if (PIX.orn) return PIX.orn; const u = PIX.orn = { c: { value: flat(161, 161, 161) }, n: { value: flat(128, 128, 128) } }; if (typeof document !== 'undefined') for (const k of ['c', 'n']) waits.push(new Promise(res => { const get = px => new T.TextureLoader().load(`assets/tex/orn-${k}-${px}.webp`, t => { t.colorSpace = T.NoColorSpace; t.anisotropy = LOWQ ? 4 : 8; u[k].value.dispose(); u[k].value = t; res(); }, undefined, () => px > 1024 ? get(1024) : res()); get(LOWQ ? 1024 : 2048); })); return u; };
function carved(mat) {
  const P = ornPic(); mat.onBeforeCompile = s => {
    s.uniforms.tC = P.c; s.uniforms.tN = P.n;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 o;varying vec3 vO,vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=o;vWp=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D tC,tN;varying vec3 vO,vWp;vec3 oN;float oC;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{vec2 dx=dFdx(vO.xy),dy=dFdy(vO.xy);oC=floor(vO.z+.5);vec2 at=(vec2(mod(oC,4.),3.-floor(oC/4.))+fract(vO.xy)*.984+.008)*.25;
vec3 c=textureGrad(tC,at,dx*.25,dy*.25).rgb;oN=textureGrad(tN,at,dx*.25,dy*.25).rgb;c*=c*2.5;if(oC==6.){vec3 k=diffuseColor.rgb;float st=(max(max(k.r,k.g),k.b)-min(min(k.r,k.g),k.b))/max(max(max(k.r,k.g),k.b),.02);diffuseColor.rgb=mix(k,mix(vec3(.56,.4,.27),k,smoothstep(.45,.62,oN.z)),smoothstep(.45,.65,st));}diffuseColor.rgb*=c;
float g=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(vec3(g),diffuseColor.rgb,.88);}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(oC==7.)roughnessFactor=mix(.8,.06,oN.z);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif(oC==7.)metalnessFactor=oN.z;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 p1=dFdx(vWp),p2=dFdy(vWp);vec2 a=dFdx(vO.xy),b=dFdy(vO.xy);float s=sign(a.x*b.y-a.y*b.x);vec3 X=p1*b.y-p2*a.y,Y=p2*a.x-p1*b.x;X*=s/max(length(X),1e-6);Y*=s/max(length(Y),1e-6);vec2 q=(oN.xy*2.-1.)*1.5;
if(oC==7.&&oN.z>.5){vec2 h=fract(sin(floor(vO.xy*8.)*vec2(12.9898,78.233)+floor(vO.yx*8.)*vec2(39.425,4.1414))*43758.5);q+=(h-.5)*.5;}
normal=normalize(normal+(viewMatrix*vec4(X*q.x+Y*q.y,0.)).xyz);}`);
  }; mat.customProgramCacheKey = () => 'carved'; return mat;
}
// Leaf, needle and frond textures drawn once on a canvas; trees are built from many small cards wearing them.
function leafTex(kind) {
  const c = document.createElement('canvas'); const Z = kind === 'clump' && !LOWQ ? 2 : 1; c.width = c.height = 256 * Z; const x = c.getContext('2d'); x.scale(Z, Z); const r = rnd(kind.length * 977 + 11), g = v => `rgb(${v * .88 | 0},${v | 0},${v * .74 | 0})`;
  if (kind === 'clump') drawLeaves(x, r);
  if (kind === 'needle') { x.lineCap = 'round'; const twig = (x0, y0, a, L, w) => { x.strokeStyle = 'rgb(96,84,62)'; x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + Math.cos(a) * L, y0 + Math.sin(a) * L); x.stroke(); for (let t = .04; t < 1; t += 2.6 / L) for (const sd of [-1, 1]) { const px = x0 + Math.cos(a) * L * t, py = y0 + Math.sin(a) * L * t, b = a + sd * (.75 + r() * .4), n = 11 + r() * 9; x.strokeStyle = g(140 + r() * 110); x.lineWidth = 2.9; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(b) * n, py + Math.sin(b) * n); x.stroke(); } }; twig(2, 128, 0, 250, 4); for (let i = 0; i < 9; i++) { const t = .14 + i * .09; for (const sd of [-1, 1]) twig(2 + 250 * t, 128, sd * (.55 + r() * .25), (1 - t) * 120 + 24, 2.4); } }
  if (kind === 'frond') { x.lineCap = 'round'; for (let px = 8; px < 250; px += 4.2) { const t = px / 250, w = 118 * Math.pow(Math.sin(Math.min(1, t * 1.02) * 3.05), .6) * (1 - t * .18); for (const sd of [-1, 1]) { x.strokeStyle = g(150 + r() * 100); x.lineWidth = 3.1; x.beginPath(); x.moveTo(px, 128); x.quadraticCurveTo(px + 12, 128 + sd * w * .5, px + 26 + r() * 6, 128 + sd * (w + r() * 6)); x.stroke(); } } x.strokeStyle = 'rgb(150,150,96)'; x.lineWidth = 4; x.beginPath(); x.moveTo(2, 128); x.lineTo(252, 128); x.stroke(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
export const MATS = {};
export function mats() {
  if (MATS.smooth) return MATS;
  const S = (o, k, h) => detail(new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, ...o }), k, h);
  MATS.smooth = S({ roughness: .75 }, 'smooth'); MATS.wall = S({}, 'wall'); MATS.ground = S({ roughness: 1 }, 'ground'); MATS.land = S({ roughness: 1 }, 'ground', 'land');   /* land: the real relief round a place, with its growth and rock; ground keeps the colours a scene gives it */ MATS.pave = S({ roughness: .8 }, 'pave');
  MATS.rock = S({ flatShading: true, roughness: 1 }, 'smooth', 'rock'); MATS.boulder = S({ roughness: 1 }, 'smooth', 'rock');   // rock: cliffs with edges; boulder: the worn stones of rock()
  MATS.gold = new T.MeshStandardMaterial({ vertexColors: true, metalness: .85, roughness: .24, emissive: 0x3a2300, emissiveIntensity: .35 });
  MATS.glow = new T.MeshBasicMaterial({ vertexColors: true });
  MATS.two = S({ side: T.DoubleSide }, 'smooth'); MATS.orn = carved(new T.MeshStandardMaterial({ vertexColors: true, roughness: .8 }));
  MATS.leaf = solidPlant(new T.MeshStandardMaterial({ vertexColors: true, roughness: .95 })); MATS.blade = bladeMat(); MATS.pebble = new T.MeshStandardMaterial({ roughness: .95 });
  MATS.skin = new T.MeshStandardMaterial({ vertexColors: true, roughness: .82 });
  if (typeof document !== 'undefined') for (const n of ['clump', 'needle', 'frond']) MATS[n] = leafCard(new T.MeshStandardMaterial({ vertexColors: true, map: leafTex(n), alphaTest: .36, alphaToCoverage: true, side: T.DoubleSide, roughness: .9 }));
  return MATS;
}
const cache = new Map();
const geo = (key, f) => { if (!cache.has(key)) cache.set(key, f()); return cache.get(key); };

// The national flag, drawn to its rule: 3 by 2, saffron, white and green in equal bands, the navy wheel of 24 spokes three quarters of the white band high.
let TIR; function tiranga() { if (TIR || typeof document === 'undefined') return TIR; const c = document.createElement('canvas'); c.width = 384; c.height = 256; const x = c.getContext('2d'), h = 256 / 3; ['#ff9933', '#ffffff', '#138808'].forEach((f, i) => { x.fillStyle = f; x.fillRect(0, i * h, 384, h + 1); }); x.translate(192, 128); x.strokeStyle = x.fillStyle = '#000080'; x.lineWidth = 3; const R = h * .375; x.beginPath(); x.arc(0, 0, R - 1.5, 0, 7); x.stroke(); x.beginPath(); x.arc(0, 0, 5, 0, 7); x.fill(); x.lineWidth = 1.4; for (let i = 0; i < 24; i++) { x.rotate(Math.PI / 12); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, R - 2); x.stroke(); } TIR = new T.CanvasTexture(c); TIR.colorSpace = T.SRGBColorSpace; TIR.anisotropy = 4; return TIR; }
const CARVED = {};   // the animals without their coats
export class Kit {
  constructor(seed = 7) { this.b = {}; this.solids = []; this.floors = []; this.lights = []; this.inst = []; this.extra = []; this.anim = []; this.r = rnd(seed); this.ox = 0; this.oz = 0; this.lean = null; /* [x, z, from height]: what is built while it is set leans that much for each metre up */ }
  // add a geometry with position, scale, rotation, colour and material
  add(g, x, y, z, sx = 1, sy = 1, sz = 1, c = '#ccc', m = 'smooth', ry = 0, rx = 0, rz = 0) {
    Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')); M4.compose(new T.Vector3(x + this.ox, y, z + this.oz), Q, new T.Vector3(sx, sy, sz));
    const B = this.b[m] ||= { p: [], n: [], c: [], i: [], v: 0 }, P = g.attributes.position, N = g.attributes.normal, C = col(c), e = M4.elements;
    const nm = new T.Matrix3().getNormalMatrix(M4), v = new T.Vector3(), gc = g.attributes.color;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(M4); if (this.lean) { v.x += (v.y - this.lean[2]) * this.lean[0]; v.z += (v.y - this.lean[2]) * this.lean[1]; } B.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); B.n.push(v.x, v.y, v.z);
      gc ? B.c.push(gc.getX(i) * C.r, gc.getY(i) * C.g, gc.getZ(i) * C.b) : B.c.push(C.r, C.g, C.b);
    }
    if (m === 'orn') { const U = g.attributes.uv, o = this.o || [0, 1, 1], O = B.o ||= []; for (let i = 0; i < P.count; i++) O.push(U.getX(i) * o[1] + (o[3] || 0), U.getY(i) * o[2] + (o[4] || 0), o[0]); }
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
    this.lathe(x, y, z, pts, c, m, o.s || 32, r); if (r > 1.4 && m === 'smooth' && o.band !== false) this.ornRing('lotus', x, y, z, r * 1.012, r * .2, c, Math.max(2, Math.round(r * 6.283 / (r * .2 * 1.6))), r * (1.012 + on * .55));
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
  // a carved panel standing at x, z on y, facing the way ry points, w wide and h high; nx, ny: how often the tile repeats, u0: where it starts
  orn(t, x, y, z, w, h, c, ry = 0, nx = Math.max(1, Math.round(w / h)), ny = 1, u0 = 0) { this.o = [ORN[t], nx, ny, u0]; this.add(geo('quad', () => new T.PlaneGeometry(1, 1).translate(0, .5, 0)), x + Math.sin(ry) * .03, y, z + Math.cos(ry) * .03, w, h, 1, c, 'orn', ry); this.o = null; return this; }
  // the same round a drum, and lying flat: up for floors, down for ceilings
  ornRing(t, x, y, z, r, h, c, n, rt = r) { this.o = [ORN[t], n || Math.max(3, Math.round(6.283 * r / h)), 1]; this.add(geo(`o${(rt / r).toFixed(3)}`, () => new T.CylinderGeometry(rt / r, 1, 1, 28, 1, true).translate(0, .5, 0)), x, y, z, r, h, r, c, 'orn'); this.o = null; return this; }
  ornFlat(t, x, y, z, w, d, c, s = 3, up = false) { this.o = [ORN[t], Math.max(1, Math.round(w / s)), Math.max(1, Math.round(d / s))]; this.add(geo('quad', () => new T.PlaneGeometry(1, 1).translate(0, .5, 0)), x, y, z + (up ? d / 2 : -d / 2), w, d, 1, c, 'orn', 0, up ? -Math.PI / 2 : Math.PI / 2); this.o = null; return this; }
  // blind arch: dark recess with a frame, on the face pointing along ry
  niche(x, y, z, w, h, ry = 0, dark = '#3c3029', frame, m = 'smooth') {
    const sh = (W, H) => { const s = new T.Shape(); s.moveTo(-W / 2, 0); s.lineTo(-W / 2, H * .62); s.quadraticCurveTo(-W / 2, H * .9, 0, H); s.quadraticCurveTo(W / 2, H * .9, W / 2, H * .62); s.lineTo(W / 2, 0); return s; };
    const sx = Math.sin(ry), cz = Math.cos(ry);
    if (frame) this.add(geo('nf', () => new T.ExtrudeGeometry(sh(1, 1), { depth: 1, bevelEnabled: false, curveSegments: 6 })), x - sx * .02, y, z - cz * .02, w * 1.22, h * 1.12, .09, frame, m, ry);
    // what fills it: a wooden door where one can be walked up to, a stone lattice in dark openings, a carved flower panel in pale ones
    const K = col(dark), lum = K.r * .3 + K.g * .59 + K.b * .11, big = Math.min(w, h * .7) > .55, C2 = frame ? col(frame) : K.clone().lerp(col('#cdb898'), .42);
    if (!big) return this.add(geo('nd', () => new T.ShapeGeometry(sh(1, 1), 6)), x + sx * .1, y, z + cz * .1, w, h, 1, dark, 'smooth', ry);
    const t = lum > .1 ? (w < 4.2 ? 'flower' : 'round') : 'star', C3 = lum > .1 ? K.lerp(col('#ffffff'), .12) : C2.multiplyScalar(.82), q = Math.max(1, Math.round(w / 1.5));
    this.o = t === 'flower' ? [ORN.flower, 1, 1, .5] : [ORN[t], q, Math.max(1, Math.round(q * h / w)), .5 * q]; this.add(geo('nd', () => new T.ShapeGeometry(sh(1, 1), 6)), x + sx * .1, y, z + cz * .1, w, h, 1, '#' + C3.getHexString(), 'orn', ry); this.o = null; return this;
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
  loft(x, y, z, ring, prof, c, m = 'smooth', cap = true, us = 1.4) {
    // a ring given the other way round would turn the faces inward: put it right here (the two-sided material does not mind)
    let A = 0, up = 0; ring.forEach(([a, b], i) => { const [q, r] = ring[(i + 1) % ring.length]; A += a * r - q * b; }); for (let j = 1; j < prof.length; j++) up += (prof[j][0] - prof[j - 1][0]) * (prof[j][1] + prof[j - 1][1]); if (A * up < 0 && m !== 'two') ring = ring.slice().reverse();
    const n = ring.length, p = [], ix = []; prof.forEach(([h, s, tw = 0]) => ring.forEach(([a, b]) => { const u = Math.cos(tw), v = Math.sin(tw); p.push((a * u - b * v) * s, h, (a * v + b * u) * s); }));
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; ix.push(a, a + n, b, b, a + n, b + n); }
    if (cap) { const o = (prof.length - 1) * n; for (let i = 1; i < n - 1; i++) ix.push(o, o + i + 1, o + i); }
    let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g = g.toNonIndexed(); g.computeVertexNormals();
    if (m === 'orn') { const P = g.attributes.position, N = g.attributes.normal, U = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { const j = i - i % 3, ax = Math.abs(N.getX(j)) > Math.abs(N.getZ(j)); U[i * 2] = (ax ? P.getZ(i) : P.getX(i)) / us; U[i * 2 + 1] = P.getY(i) / us; } g.setAttribute('uv', new T.BufferAttribute(U, 2)); this.o = [ORN.net, 1, 1]; }
    this.add(g, x, y, z, 1, 1, 1, c, m); this.o = null; return this;
  }
  chhatri(x, y, z, s, c, dc = c, n = 4) { const slab = (Y, w, h) => n > 4 ? this.cyl(x, Y, z, w * .54, h, c, 'smooth', { s: n, ry: Math.PI / n }) : this.deco(x, Y, z, w, h, w, c); slab(y, s * 1.25, s * .12); for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.283; this.cyl(x + Math.cos(a) * s * .62, y + s * .12, z + Math.sin(a) * s * .62, s * .06, s * .85, c, 'smooth', { s: 8 }); } slab(y + s * .97, s * 1.55, s * .1); return this.dome(x, y + s * 1.07, z, s * (n > 4 ? .68 : .55), dc, { h: 1, s: 16 }); }
  minaret(x, z, r, h, c, y = 0, bands) { this.cyl(x, y, z, r, h, c, 'wall', { rt: r * .72, s: 20, solid: true }); for (const t of [.33, .64, .97]) { const q = r * (1 - .28 * t); this.cyl(x, y + h * t, z, q * 1.05, r * .3, bands || c, 'smooth', { rt: q * 1.5, s: 20 }); this.cyl(x, y + h * t + r * .3, z, q * 1.5, r * .22, bands || c, 'smooth', { s: 20 }); } return this.chhatri(x, y + h + r * .3, z, r * 1.25, c, c, 8); }
  // curved north-Indian spire
  shikhara(x, y, z, w, h, c, o = {}) {
    const a = w / 2, r = [], step = (s, t) => [[-a, -a * s], [-a * 1.08, -a * s], [-a * 1.08, -a * t], [-a * 1.16, -a * t]]; // offset faces catch the light like ribs
    const face = []; for (const [u, d] of [[-1, 1], [-.72, 1], [-.72, 1.07], [-.4, 1.07], [-.4, 1.15], [.4, 1.15], [.4, 1.07], [.72, 1.07], [.72, 1], [1, 1]]) face.push([u * a, d * a]);
    for (let k = 0; k < 4; k++) { const cs = [1, 0, -1, 0][k], sn = [0, 1, 0, -1][k]; face.slice(0, -1).forEach(([u, d]) => r.push([u * cs + d * sn, -u * sn + d * cs])); }
    const pr = []; for (let i = 0; i <= 18; i++) { const t = i / 18, s = 1 - .74 * Math.pow(t, 1.9) - .02 * (i % 2); pr.push([t * h, s]); if (i < 18) pr.push([t * h + h / 18 * .7, s * .985]); }
    this.loft(x, y, z, r.reverse(), pr, c, o.m || 'orn', true, Math.max(.9, w / 7)); const tr = a * .3;   // reversed: loft wants its ring clockwise seen from above, or the faces point inward
    this.cyl(x, y + h, z, tr * .8, h * .03, c); this.ball(x, y + h * 1.055, z, tr * 1.35, h * .035, tr * 1.35, o.gold ? '#e2aa36' : c, o.gold ? 'gold' : 'smooth');
    this.ball(x, y + h * 1.11, z, tr * .5, h * .03, tr * .5, '#e8b23c', 'gold'); this.cyl(x, y + h * 1.12, z, tr * .16, h * .07, '#e8b23c', 'gold', { rt: .02, s: 8 });
    if (o.flag) { this.cyl(x + tr, y + h, z, .07, h * .26, '#ddd', 'smooth', { s: 6 }); this.flag(x + tr, y + h * 1.17, z, h * .13, h * .08, o.flag); }
    return this;
  }
  flag(x, y, z, w, h, c) { const g = new T.PlaneGeometry(w, h, 8, 2).translate(w / 2, h / 2, 0), P = g.attributes.position, b = P.array.slice(), m = new T.Mesh(g, new T.MeshStandardMaterial({ ...(c === 'tiranga' ? { map: tiranga() } : { color: c }), side: T.DoubleSide, roughness: 1 })); m.position.set(x + this.ox, y, z + this.oz); this.extra.push(m); this.anim.push(t => { for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin(b[i * 3] / w * 5 - t * 5) * w * .09 * b[i * 3] / w); P.needsUpdate = true; }); return this; }
  // stepped south-Indian gateway tower with rows of figures
  gopuram(x, y, z, w, d, h, c, o = {}) {
    const base = h * .22, ow = w * .2, oh = base * .86, pal = o.paint ? ['#d9483b', '#2f8f9d', '#e9b23a', '#3d7a3c', '#d77fa1', '#e8e2d2', '#5b4a9c'] : null, r = this.r;
    this.arch(x, y, z, w, base, d, ow, oh, o.bc || '#b9a383', { flat: 1 }); for (const f of [1, -1]) for (const g of [1, -1]) { const pw = (w - ow) / 2, bh = Math.min(base * .5, 3.4); this.orn('shrine', x + g * (ow + pw) / 2, y + base * .3, z + f * d / 2, pw * .92, bh, o.bc || '#b9a383', f > 0 ? 0 : Math.PI, Math.max(1, Math.round(pw * .92 / bh)) * (2 / 3)); } const n = o.tiers || Math.max(4, Math.round(h / 6)), th = (h * .68) / n;
    for (let i = 0; i < n; i++) {
      const t = i / n, s = .93 * (1 - .5 * t), W = w * s, D = d * s, Y = y + base + i * th; this.deco(x, Y, z, W, th * .78, D, c, 'smooth'); this.deco(x, Y + th * .78, z, W * 1.05, th * .1, D * 1.07, o.bc || c); this.deco(x, Y + th * .88, z, W * .95, th * .12, D * .95, c);
      const m = Math.max(5, Math.round(W / 1.5)); for (const f of [1, -1]) for (let k = 0; k < m; k++) { const px = x + (k + .5 - m / 2) * W / m, pc = pal ? pal[Math.floor(r() * 7)] : c; this.deco(px, Y + th * .04, z + f * D * .5, W / m * .8, th * .7, .5, c); this.orn('figures', px, Y + th * .05, z + f * (D * .5 + .26), W / m * .8, th * .68, pc, f > 0 ? 0 : Math.PI, .2, 1, k % 5 * .2); if (k % 2 === 0) this.ball(px, Y + th * .9, z + f * D * .5, W / m * .26, th * .12, .34, pal ? pal[Math.floor(r() * 7)] : c, 'smooth', 1); }
      this.niche(x, Y + th * .05, z + D / 2 + .3, W * .1, th * .62, 0, '#2a211c'); this.niche(x, Y + th * .05, z - D / 2 - .3, W * .1, th * .62, Math.PI, '#2a211c');
      for (const f of [1, -1]) for (let k = 0; k < 3; k++) { const pc = pal ? pal[Math.floor(r() * 7)] : c, dz = z + (k - 1) * D * .3; this.deco(x + f * W * .5, Y + th * .05, dz, .45, th * .7, D * .22, c); this.orn('figures', x + f * (W * .5 + .24), Y + th * .06, dz, D * .22, th * .66, pc, f * Math.PI / 2, .2 * Math.max(1, Math.round(D * .22 / (th * .3))), 1, k * .2); }
    }
    const Y = y + base + n * th, W = w * .5, R = d * .27; this.cyl(x - W / 2, Y + R * .5, z, R, W, c, 'smooth', { rz: -Math.PI / 2, s: 20 }); this.deco(x, Y, z, W * .96, R * .6, R * 1.8, c);
    for (let i = 0; i < 7; i++) { const px = x + (i - 3) * W / 7; this.ball(px, Y + R * 1.62, z, .28 * w / 16, .34 * w / 16, .28 * w / 16, '#e8b23c', 'gold', 1); this.cyl(px, Y + R * 1.6, z, .1, w * .07, '#e8b23c', 'gold', { rt: .02, s: 6 }); } return this;
  }
  pillar(x, y, z, r, h, c, o = {}) { if (o.sq) { this.deco(x, y, z, r * 2.5, h * .13, r * 2.5, c); this.deco(x, y + h * .13, z, r * 1.7, h * .3, r * 1.7, c); this.ornRing('bead', x, y + h * .43, z, r * 1.02, h * .22, c, 3); this.deco(x, y + h * .65, z, r * 1.8, h * .17, r * 1.8, c); this.deco(x, y + h * .82, z, r * 3.2, h * .1, r * 1.9, c); this.deco(x, y + h * .92, z, r * 2.4, h * .08, r * 2.4, c); } else { this.deco(x, y, z, r * 2.6, h * .06, r * 2.6, c); this.cyl(x, y + h * .06, z, r, h * .8, c, 'smooth', { rt: r * .86, s: 14 }); this.cyl(x, y + h * .86, z, r * .9, h * .07, c, 'smooth', { rt: r * 1.4, s: 14 }); this.deco(x, y + h * .93, z, r * 2.9, h * .07, r * 2.9, c); if (r > .16) { this.ornRing('lotus', x, y + h * .06, z, r * 1.06, Math.min(h * .12, r * 2), c, 2); this.ornRing('bead', x, y + h * .7, z, r * .98, Math.min(h * .1, r * 1.6), c, 3); } } if (o.solid !== false) this.block(x, z, r * 2, r * 2, y, y + h); return this; }
  hall(x, y, z, nx, nz, sp, h, r, c, o = {}) { const w = (nx - 1) * sp, d = (nz - 1) * sp; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (o.skip && o.skip(i, j)) continue; this.pillar(x - w / 2 + i * sp, y, z - d / 2 + j * sp, r, h, c, o); } if (o.roof !== false) { this.deco(x, y + h, z, w + sp * .9, o.rh || .7, d + sp * .9, o.rc || c, 'wall'); this.ornFlat('coffer', x, y + h - .03, z, w + sp * .86, d + sp * .86, o.rc || c, sp); this.deco(x, y + h + (o.rh || .7), z, w + sp * 1.2, .3, d + sp * 1.2, c); } return this; }
  rock(x, y, z, sx, sy, sz, c, solid) { const s = this.r() * 90; this.add(rockGeo(Math.max(sx, sy, sz), Math.floor(s * 7)), x, y, z, sx, sy, sz, c, 'boulder', s); if (solid) this.block(x, z, sx * 1.5, sz * 1.5, y - sy, y + sy * .8); return this; }
  light(x, y, z, c = '#ffb45e', i = 60, d = 30) { this.lights.push([x + this.ox, y, z + this.oz, c, i, d]); return this; }
  lamp(x, y, z) {   // a small oil lamp: a shallow bowl and a pointed flame
    this.add(geo('flame', () => new T.LatheGeometry([[0, 0], [.6, .12], [.85, .32], [.7, .56], [.32, .82], [0, 1.1]].map(q => new T.Vector2(...q)), 9)), x, y - .06, z, .075, .24, .075, '#ffcf6b', 'glow');
    this.add(geo('diya', () => new T.LatheGeometry([[0, 0], [.55, .05], [.95, .55], [1, .8], [.8, .7], [0, .45]].map(q => new T.Vector2(...q)), 12)), x, y - .13, z, .13, .1, .13, '#a8702c', 'smooth'); return this; }
  sign(x, z, t, ry = 0) { return this; }
  scatter(kind, pts) { this.inst.push([kind, pts.map(p => [p[0] + this.ox, p[1], p[2] + this.oz, p[3] || 1, p[4] || 0, p[5]])]); return this; }
  ring(kind, n, r0, r1, o = {}) { const L = []; let g = 0; while (L.length < n && g++ < n * 20) { const a = this.r() * 6.283, d = Math.sqrt(r0 * r0 + this.r() * (r1 * r1 - r0 * r0)), x = Math.cos(a) * d + (o.x || 0), z = Math.sin(a) * d + (o.z || 0); if (o.ok && !o.ok(x, z)) continue; L.push([x, o.y ?? NaN, z, (o.s || 1) * (.75 + this.r() * .55), this.r() * 6.28]); } return this.scatter(kind, L); }
  // a model carved in one colour, for statues
  stone(name, x, y, z, s, ry, c, m = 'smooth') { if (isAnimal(name)) { const a = animal(name), g = CARVED[name] ||= new T.BufferGeometry().setAttribute('position', a.attributes.position).setAttribute('normal', a.attributes.normal).setIndex(a.index); return this.add(g, x, y, z, s, s, s, c, m, ry); } const t = new Kit(3); MODELS[name](t); for (const m in t.b) { const b = t.b[m], g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); g.setIndex(b.i); this.add(g, x, y, z, s, s, s, c, 'smooth', ry); } return this; }
  build() {
    mats(); const G = new T.Group();
    for (const [m, B] of Object.entries(this.b)) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(B.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(B.c, 3)); g.setIndex(B.i); if (B.o) g.setAttribute('o', new T.Float32BufferAttribute(B.o, 3)); const q = new T.Mesh(g, MATS[m]); q.castShadow = m !== 'ground' && m !== 'pave' && m !== 'glow'; q.receiveShadow = m !== 'glow'; if (m === 'ground' || m === 'pave') q.renderOrder = 1; G.add(q); }
    this.extra.forEach(m => G.add(m)); return G;
  }
}

// ---------- plants, people and animals (instanced) ----------
const part = f => { const k = new Kit(3); f(k); const g = new T.BufferGeometry(), p = [], n = [], c = [], ix = []; let v = 0; for (const B of Object.values(k.b)) { p.push(...B.p); n.push(...B.n); c.push(...B.c); B.i.forEach(i => ix.push(i + v)); v += B.v; } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g; };
const legs = (k, L, W, h, r, c) => { for (const a of [-1, 1]) for (const b of [-1, 1]) k.cyl(a * W, 0, b * L, r, h, c, 'smooth', { rt: r * 1.15, s: 8 }); };
// a trunk that widens at the root, limbs out to the masses of the crown, and a dark, leafy inside to each mass
const trunk = (k, r, h, c, limbs, masses, inside = '#26401d', flat = .8) => { k.cyl(0, 0, 0, r * 1.5, .5, c, 'leaf', { rt: r, s: 10 }); k.cyl(0, .5, 0, r, h - .5, c, 'leaf', { rt: r * .66, s: 10 }); for (const [x, z, y] of limbs) { const y0 = h - .35, L = Math.hypot(x, y - y0, z), a = Math.atan2(x, z); k.add(geo('limb', () => new T.CylinderGeometry(.3, 1, 1, 6).translate(0, .5, 0)), 0, y0, 0, r * .5, L, r * .5, c, 'leaf', a, Math.acos((y - y0) / L)); } for (const [x, y, z, s] of masses) k.ball(x, y, z, s, s * flat, s, inside, 'leaf', 1); };
// one layer of a conifer: a skirt whose hem hangs in points
const skirt = () => geo('skirt', () => { const g = new T.ConeGeometry(1, 1, 11, 1, true).translate(0, .5, 0), P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) < .5) { const w = i % 2 ? 1.14 : .74; P.setXYZ(i, P.getX(i) * w, i % 2 ? -.09 : .1, P.getZ(i) * w); } g.computeVertexNormals(); return g; });
// a tea bush, plucked flat on top
const hedge = () => { const g = new T.SphereGeometry(1, LOWQ ? 10 : 14, LOWQ ? 5 : 8, 0, 6.2832, 0, 1.62), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), q = 1 + .05 * Math.sin(x * 9) * Math.cos(z * 8); P.setXYZ(i, Math.sign(x) * Math.pow(Math.abs(x), .8) * q, Math.min(y * 1.5, .92 + .08 * y) * (1 + .05 * Math.sin(x * 7 + z * 6)), Math.sign(z) * Math.pow(Math.abs(z), .8) * q); } g.computeVertexNormals(); return g; };
export const MODELS = {
  tree: k => trunk(k, .34, 3.5, '#5f4733', [[1.2, .4, 4.2], [-1.1, -.6, 4.3], [.2, -1.3, 4], [-.3, 1.3, 4], [.2, .1, 5.6]], [[0, 4.9, 0, 1.5], [1.2, 4.2, .5, .95], [-1.1, 4.4, -.6, 1], [.2, 4, -1.3, .85], [-.3, 4, 1.3, .85], [.3, 6, .1, .9]]),
  tree2: k => trunk(k, .3, 2.6, '#6a5340', [[1.7, .3, 3.9], [-1.6, .5, 3.7], [.4, -1.6, 3.8], [-.2, 1.7, 3.6]], [[0, 4.1, 0, 1.4], [1.7, 3.8, .3, 1], [-1.6, 3.7, .5, 1.05], [.4, 3.7, -1.6, .95], [-.2, 3.6, 1.7, .95]]),
  dry: k => trunk(k, .24, 2.5, '#75604a', [[1.4, .4, 3.4], [-1.3, -.5, 3.5], [.1, 1.1, 3.4], [.2, -.9, 3.6]], [[0, 3.75, 0, .8], [1.4, 3.45, .4, .5], [-1.3, 3.55, -.5, .55]], '#4d5128', .5),
  pine: k => { k.cyl(0, 0, 0, .26, 10.6, '#4f3b2b', 'leaf', { rt: .04, s: 8 }); for (let i = 0; i < 7; i++) k.add(skirt(i), 0, 1.7 + i * 1.3, 0, 1.5 - i * .19, 2.2, 1.5 - i * .19, '#24412c', 'leaf', i * .7); k.cyl(0, 10.4, 0, .16, 1.3, '#2c4d34', 'leaf', { rt: .01, s: 6 }); },
  cypress: k => { k.cyl(0, 0, 0, .14, .9, '#5a4230', 'leaf', { s: 6 }); k.add(new T.SphereGeometry(1, 12, 10), 0, 3.3, 0, .36, 2.6, .36, '#23401f', 'leaf'); },
  palm: k => { let x = 0; for (let i = 0; i < 7; i++) { k.cyl(x, i * 1.25, 0, .2 - i * .008, 1.35, i % 2 ? '#857055' : '#7f694e', 'leaf', { s: 14, rz: -.07, rt: .2 - (i + 1) * .008 }); x += .1 + i * .012; } for (let i = 0; i < 4; i++) k.ball(x + Math.cos(i * 1.6) * .3, 8.7, Math.sin(i * 1.6) * .3, .19, .23, .19, '#8a6a2d', 'leaf', 1); },
  bush: k => { k.ball(0, .36, 0, .5, .36, .5, '#2f4d24', 'leaf', 1); k.ball(.52, .26, .25, .32, .25, .32, '#2b4822', 'leaf', 1); },
  tea: k => { k.add(hedge(), 0, 0, 0, .86, .78, .72, '#4c6b2c', 'leaf'); },
  coffee: k => { k.ball(0, .8, 0, .8, .8, .8, '#2f6a36', 'leaf', 1); for (let i = 0; i < 9; i++) k.ball(Math.cos(i * 2.4) * .72, .5 + i * .08, Math.sin(i * 2.4) * .72, .07, .07, .07, '#c22f2b', 'leaf', 2); },
  berry: k => { k.ball(0, .13, 0, .26, .17, .26, '#356f2c', 'leaf', 1); for (let i = 0; i < 16; i++) { const a = i * 2.4, u = i / 16, R = .1 + u * .26; k.add(geo('sl', () => new T.IcosahedronGeometry(1, 1)), Math.cos(a) * R, .36 - u * .2, Math.sin(a) * R, .13, .02, .085, ['#3c7c32', '#4b8f3e', '#5d9f48'][i % 3], 'leaf', -a, 0, -.25 - u * .55); } for (let i = 0; i < 6; i++) k.add(geo('berry', () => new T.LatheGeometry([[0, 0], [.55, .35], [.95, .95], [.8, 1.35], [0, 1.5]].map(q => new T.Vector2(...q)), 9)), Math.cos(i * 1.1) * .37, .01, Math.sin(i * 1.1) * .37, .065, .08, .065, '#d8232f', 'leaf'); },
  grass: k => { k.ball(0, -.1, 0, .06, .05, .06, '#8f8b4c', 'leaf', 2); },   // the blades are the cards below
  flower: k => { const C = ['#c93f74', '#dfb233', '#7362c4', '#efece4', '#c9552f']; for (let i = 0; i < 13; i++) { const a = i * 2.4, d = .08 + (i % 5) * .13, h = .21 + (i % 4) * .09, x = Math.cos(a) * d, z = Math.sin(a) * d; k.cyl(x, 0, z, .007, h, '#5a7a3c', 'leaf', { s: 3 }); k.ball(x, h, z, .052, .03, .052, C[(i * 3 + (i >> 2)) % 5], 'leaf', 2); if (i % 2) k.ball(x + .03, h * .35, z, .05, .012, .022, '#5f7d3e', 'leaf', 2); } },
  lily: k => { k.cyl(0, 0, 0, .55, .03, '#4f8c4a', 'leaf', { s: 10 }); k.ball(.25, .12, 0, .16, .13, .16, '#ef9cc0', 'leaf', 1); },
  mangrove: k => { for (let i = 0; i < 7; i++) { const a = i * .9; k.cyl(Math.cos(a) * 1.1, -.4, Math.sin(a) * 1.1, .07, 2.5, '#6b5642', 'leaf', { s: 5, rz: Math.cos(a) * .48, rx: -Math.sin(a) * .48 }); } k.cyl(0, 1.6, 0, .16, 2, '#6b5642', 'leaf', { s: 6 }); for (const [x, y, z, s] of [[0, 4.2, 0, 1.15], [1.3, 3.6, .4, .75], [-1.2, 3.7, -.5, .85]]) k.ball(x, y, z, s, s * .7, s, '#29431f', 'leaf', 1); },
  house: k => { k.deco(0, 0, 0, 6, 4.4, 5, '#efe5d2', 'wall'); k.deco(0, 0, 0, 6.3, .45, 5.3, '#8f8375', 'pave'); for (const f of [1, -1]) { k.add(new T.BoxGeometry(7, .18, 3.6), 0, 5.3, f * 1.5, 1, 1, 1, '#9c4a3a', 'smooth', 0, f * .55); for (const x of [-1.9, 1.9]) { k.deco(x, 1.6, f * 2.5, 1.1, 1.5, .06, '#f8f1e2'); k.deco(x, 1.7, f * 2.52, .9, 1.3, .08, '#3f5561'); k.deco(x, 1.7, f * 2.54, .06, 1.3, .08, '#f8f1e2'); } k.deco(0, .45, f * 2.51, 1.1, 2.1, .08, '#6b452c'); k.deco(0, 2.7, f * 2.8, 1.7, .1, .8, '#9c4a3a'); } },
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
  // a conifer seen from afar: three ragged skirts on a stem
  farpine: k => { k.cyl(0, 0, 0, .16, 1.4, '#4b392b', 'leaf', { s: 5 }); for (const [y, r, h] of [[.7, 1.5, 2.9], [2.3, 1.16, 2.5], [3.8, .78, 2.3]]) k.add(skirt(y), 0, y, 0, r, h, r, '#2c5237', 'leaf', y); },
  far: (k, det = 1) => { const g = new T.IcosahedronGeometry(1, det), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), d = .82 + .36 * Math.abs(Math.sin(x * 5.1 + y * 3.3) * Math.cos(z * 4.7 - y * 2.1)); P.setXYZ(i, x * d, y * d, z * d); } const N = g.attributes.normal, v = new T.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const l = v.length(); v.normalize(); v.x += .5 * Math.sin(v.y * 9 + v.z * 5); v.z += .5 * Math.sin(v.x * 8 - v.y * 6); v.y += (l - 1) * 1.2 + .1; v.normalize(); N.setXYZ(i, v.x, v.y, v.z); } /* rounded crowns: the light runs over the corners */ k.add(g, 0, 1.6, 0, det && !LOWQ ? 2 : 2.6, det && !LOWQ ? 1.95 : 2.4, det && !LOWQ ? 2 : 2.6, '#476f35', 'leaf'); },
  bird: k => { k.ball(0, 0, 0, .07, .06, .2, '#f4f1ea', 'leaf', 1); k.add(new T.BoxGeometry(.8, .015, .16), 0, .03, 0, 1, 1, 1, '#dfe3e4', 'leaf'); },
  boat: k => { const r = [[0, 2.6], [.55, 1.4], [.7, 0], [.55, -1.4], [0, -2.6], [-.55, -1.4], [-.7, 0], [-.55, 1.4]]; k.loft(0, -.15, 0, r, [[0, .7], [.3, .95], [.6, 1.05], [.62, .92], [.35, .85]], '#7b4a2b', 'two', true); k.deco(0, .32, .5, 1, .06, .3, '#c99a5c'); k.deco(0, .32, -.8, 1, .06, .3, '#c99a5c'); },
  jeep: k => { k.deco(0, .55, 0, 1.7, .75, 3.7, '#4f6b3f'); k.deco(0, 1.3, .55, 1.6, .5, .08, '#20292b'); for (const z of [-.3, -1.3]) k.deco(0, 1.2, z, 1.5, .45, .5, '#36342f'); for (const x of [-.8, .8]) for (const z of [-1.15, 1.2]) k.cyl(x - .12, .42, z, .42, .24, '#1c1c1c', 'smooth', { rz: -Math.PI / 2, s: 14 }); k.deco(0, .75, 1.87, 1.3, .3, .06, '#d8d4c4'); }
};
// Leaf cards: [masses [x, y, z, r], how many, card size, colours, where the light seems to come from, how flat]
const LQ = (a, b) => LOWQ ? a : b, LEAF = ['#6d8848', '#5f7b3e', '#7c9150', '#546e38'], CARDS = {
  far: [[[0, 1.7, 0, 2.1], [.8, 2.5, .4, 1.5], [-.9, 1.4, -.5, 1.7]], 30, 1.9, LEAF, 1.6, .9],
  tree: [[[0, 5, 0, 2.2], [1.3, 4.2, .5, 1.55], [-1.2, 4.4, -.6, 1.6], [.2, 4, -1.4, 1.45], [-.3, 4, 1.4, 1.45], [.3, 6.3, .1, 1.5]], LQ(74, 170), LQ(1.7, 1.32), LEAF, 4.9],
  tree2: [[[0, 4.2, 0, 2], [1.75, 3.9, .3, 1.55], [-1.65, 3.8, .5, 1.6], [.4, 3.8, -1.65, 1.5], [-.2, 3.7, 1.75, 1.5]], LQ(70, 160), LQ(1.7, 1.32), ['#758a44', '#66793a', '#83934d', '#5b6d35'], 4, .78],
  dry: [[[0, 3.8, 0, 1.6], [1.4, 3.5, .4, 1.15], [-1.3, 3.6, -.5, 1.2]], LQ(26, 54), LQ(1.5, 1.15), ['#979250', '#848743', '#a89a58'], 3.6, .5],
  cypress: [[[0, 1.2, 0, .55], [0, 2, 0, .64], [0, 2.8, 0, .66], [0, 3.6, 0, .6], [0, 4.4, 0, .5], [0, 5.1, 0, .38], [0, 5.7, 0, .25], [0, 6.1, 0, .14]], LQ(74, 150), LQ(.66, .52), ['#3a5a33', '#314e2c', '#43643a'], 3.4, 1],
  bush: [[[0, .42, 0, .72], [.58, .32, .28, .48]], LQ(16, 30), LQ(.72, .56), ['#5f7d3e', '#526e35', '#6d8948'], .4],
  tea: [[[0, .56, 0, .8]], LQ(0, 7), .5, ['#839a4c', '#75903f'], .2, .45],
  mangrove: [[[0, 4.2, 0, 1.8], [1.3, 3.6, .4, 1.3], [-1.2, 3.7, -.5, 1.35]], LQ(36, 70), LQ(1.6, 1.3), ['#5a7838', '#4e6b32', '#66823e'], 3.9, .72] };
function cardGeo(n) {
  const P = [], N = [], C = [], U = [], I = [], r = rnd(n.length * 131 + 17), q = new T.Quaternion(), e = new T.Euler(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Color(); let v = 0;
  const quad = (cx, cy, cz, ax, ay, nx, ny, nz, col, sh) => { c.set(col).multiplyScalar(sh); for (const [u, w] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.push(cx + ax.x * (u - .5) + ay.x * (w - .5), cy + ax.y * (u - .5) + ay.y * (w - .5), cz + ax.z * (u - .5) + ay.z * (w - .5)); N.push(nx, ny, nz); C.push(c.r, c.g, c.b); U.push(u, w); } I.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4; };
  if (CARDS[n]) { const [B, cnt, size, cols, cy, flat] = CARDS[n]; return crown(B, cnt, size, cols, cy, flat, n.length); }
  if (n === 'pine') for (let t = 0; t < 7; t++) { const y = 2.2 + t * 1.25, L = 2.9 - t * .36, k = 6 + (t < 4 ? 2 : 0); for (let i = 0; i < k; i++) { const th = (i + t * .37) / k * 6.283 + r() * .3, dx = Math.cos(th), dz = Math.sin(th), droop = .34 + r() * .12; a.set(dx * L, -droop * L, dz * L); b.set(-dz * L * .78, 0, dx * L * .78); quad(dx * L * .5, y - droop * L * .5, dz * L * .5, a, b, dx * .45, .85, dz * .45, t % 2 ? '#34553a' : '#3b5f42', .78 + r() * .3); } }
  if (n === 'palm') { const x0 = .96; for (let i = 0; i < 15; i++) { const th = i / 15 * 6.283 + r() * .25, up = i % 3 === 0 ? .55 : i % 3 === 1 ? .12 : -.25, L = 3.5 + r() * .9, dx = Math.cos(th), dz = Math.sin(th); let px = x0, py = 8.95, pz = 0, sl = up; for (let s = 0; s < 3; s++) { const sg = L / 3, ex = px + dx * sg * Math.cos(sl), ey = py + sg * Math.sin(sl), ez = pz + dz * sg * Math.cos(sl), w = 1.7; a.set(ex - px, ey - py, ez - pz); b.set(-dz * w, 0, dx * w); const m = v; quad((px + ex) / 2, (py + ey) / 2, (pz + ez) / 2, a, b, dx * .25, .95, dz * .25, i % 2 ? '#617f3a' : '#536f32', .85 + r() * .25); for (let j = 0; j < 4; j++) U[(m + j) * 2] = (s + U[(m + j) * 2]) / 3; px = ex; py = ey; pz = ez; sl -= .55; } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
const GRASS = () => tuft(LOWQ ? 15 : 34, 1.45, .34, ['#8d8443', '#6c7a36', '#7a7a3c', '#978a50'], 3, LOWQ ? .02 : .016);
const CG = {}; export const cardsOf = n => n === 'grass' ? [CG[n] ||= GRASS(), 'blade'] : CARDS[n]?.[1] || n === 'pine' || n === 'palm' ? [CG[n] ||= cardGeo(n), n === 'pine' ? 'needle' : n === 'palm' ? 'frond' : 'clump'] : null;
const MG = {}; export { isAnimal }; export const model = n => MG[n] ||= animal(n) || part(MODELS[n]);

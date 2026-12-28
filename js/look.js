// How the map of India is lit and painted (js/map.js): the land with the shape of its mountains in every pixel, water that takes the light of the sun and the sky,
// haze towards the horizon, the land and sea round the map, clouds with their shadows, the towns at night, and finer mountains where the map is close.
import * as T from '../vendor/three.min.js';
import { HEIGHTS } from './heights.js';
export const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const C = c => new T.Color(c), black = () => { const t = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; };
export const NX = 12, NY = 16;   // the squares of the finest level, the same for ground pictures and heights
// metres to map units: hills are lifted more than high mountains, so that both the Ghats and the Himalaya read; India stands a little above its neighbours; the sea lies flat
const TOP = 7.2 /* what 8,000 m come to in the view of all India: the one number to change for taller or lower mountains */, SEA = -.02, rise = (m, k) => m <= 0 ? SEA : .06 + TOP * Math.pow(m / 8000, .9) + .16 * ss(.1, .9, k);
const SNOW = rise(4900, 1), WHITE = rise(5700, 1);
const read = d => { const m = (d[0] * 256 + d[1]) / 4 - 6000; return m; };
// a picture of heights (tools/bake_world.py) as numbers: y in map units and the share of India
export function heights(im) { const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, w, h).data, y = new Float32Array(w * h), k = new Float32Array(w * h); for (let i = 0; i < w * h; i++) { k[i] = d[i * 4 + 2] / 255; y[i] = rise((d[i * 4] * 256 + d[i * 4 + 1]) / 4 - 6000, k[i]); } return { w, h, y, k }; }
// Drawn this tall, a high range would be all needles: its peaks and gorges keep only a part of their difference from the land around them, the range itself its full height.
const KEEP = .35, LOW1 = rise(250, 1), HIGH1 = rise(1300, 1);
export function broad(G, r) { const { w, h } = G, n = w * h; let a = G.y, b = new Float32Array(n); for (let p = 0; p < 2; p++) { const t = new Float32Array(n); for (let j = 0; j < h; j++) { let s = 0, o = j * w; for (let i = -r; i <= r; i++) s += a[o + Math.min(w - 1, Math.max(0, i))]; for (let i = 0; i < w; i++) { t[o + i] = s / (2 * r + 1); s += a[o + Math.min(w - 1, i + r + 1)] - a[o + Math.max(0, i - r)]; } } const s = new Float32Array(w); for (let j = -r; j <= r; j++) for (let i = 0, o = Math.min(h - 1, Math.max(0, j)) * w; i < w; i++) s[i] += t[o + i]; for (let j = 0; j < h; j++) { const o = j * w, d = Math.min(h - 1, j + r + 1) * w, c = Math.max(0, j - r) * w; for (let i = 0; i < w; i++) { b[o + i] = s[i] / (2 * r + 1); s[i] += t[d + i] - t[c + i]; } } a = b; if (!p) b = new Float32Array(n); } return { w, h, y: a }; }
export function soften(G, B, u0 = 0, v0 = 0, du = 1, dv = 1) { const { w, h, y } = G; for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o++) { const c = y[o]; if (c > LOW1) y[o] = c + (1 - KEEP) * ss(LOW1, HIGH1, c) * (sample(B, u0 + i / (w - 1) * du, v0 + j / (h - 1) * dv) - c); } }
export const sample = (G, u, v) => { const { w, h, y } = G, a = Math.min(w - 1.001, Math.max(0, u * (w - 1))), b = Math.min(h - 1.001, Math.max(0, v * (h - 1))), i = a | 0, j = b | 0, p = a - i, q = b - j, o = j * w + i; return (y[o] * (1 - p) + y[o + 1] * p) * (1 - q) + (y[o + w] * (1 - p) + y[o + w + 1] * p) * q; };
const hf = (G, two) => { const n = G.w * G.h, a = new Uint16Array(n * (two ? 2 : 1)), f = T.DataUtils.toHalfFloat; for (let i = 0; i < n; i++) if (two) { a[i * 2] = f(G.y[i]); a[i * 2 + 1] = f(G.k[i]); } else a[i] = f(G.y[i]); const t = new T.DataTexture(a, G.w, G.h, two ? T.RGFormat : T.RedFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 2; t.needsUpdate = true; return t; };
// What the painting needs of the shape of the land at every pixel, worked out once: the slope to the east and to the south, and the mean height a little way off in four directions (the shade in the valleys).
// Taken from the same rounded heights as the picture of heights itself, so that it is what the pixels would work out from it.
function slopes(G, cx, cz) { const { w, h } = G, n = w * h, f = T.DataUtils.toHalfFloat, b = T.DataUtils.fromHalfFloat, y = new Float32Array(n), a = new Uint16Array(n * 4); for (let i = 0; i < n; i++) y[i] = b(f(G.y[i])); const X = i => i < 0 ? 0 : i >= w ? w - 1 : i, Z = j => (j < 0 ? 0 : j >= h ? h - 1 : j) * w;
  for (let j = 0, o = 0; j < h; j++) { const u = Z(j - 1), d = Z(j + 1), m = j * w, A = Z(j - 4), B = Z(j - 3), C = Z(j + 3), D = Z(j + 4); for (let i = 0; i < w; i++, o += 4) { const p = X(i - 4), q = X(i - 3), r = X(i + 3), s = X(i + 4); a[o] = f((y[m + X(i - 1)] - y[m + X(i + 1)]) / (2 * cx)); a[o + 1] = f((y[u + i] - y[d + i]) / (2 * cz));
    a[o + 2] = f((y[A + p] + y[A + q] + y[B + p] + y[B + q] + y[A + r] + y[A + s] + y[B + r] + y[B + s] + y[C + p] + y[C + q] + y[D + p] + y[D + q] + y[C + r] + y[C + s] + y[D + r] + y[D + s]) / 16); } }
  const t = new T.DataTexture(a, w, h, T.RGBAFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; }
// One small tile of noise for everything that drifts: red and alpha are cloud, coarse and fine; green and blue the slopes of small waves.
function noise(n = 256) {
  const mk = (seed, f0, oct) => { let s = seed; const R = () => (s = s * 16807 % 2147483647) / 2147483647, o = new Float32Array(n * n); let amp = 1, sum = 0; for (let q = 0, f = f0; q < oct; q++, f *= 2, amp *= .52) { const g = Float32Array.from({ length: f * f }, R); sum += amp; for (let j = 0; j < n; j++) { const y = j / n * f, b = y | 0, v0 = y - b, v = v0 * v0 * (3 - 2 * v0), B = b % f * f, D = (b + 1) % f * f; for (let i = 0; i < n; i++) { const x = i / n * f, a = x | 0, u0 = x - a, u = u0 * u0 * (3 - 2 * u0), c = a % f, e = (a + 1) % f; o[j * n + i] += amp * ((g[B + c] * (1 - u) + g[B + e] * u) * (1 - v) + (g[D + c] * (1 - u) + g[D + e] * u) * v); } } } return o.map(v => v / sum); };
  const a = mk(7, 4, 6), b = mk(91, 8, 5), w = mk(1234, 16, 4), d = new Uint8Array(n * n * 4), at = (i, j) => w[(j + n) % n * n + (i + n) % n], q = v => Math.max(0, Math.min(255, v * 255 + .5 | 0)); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * n + i; d[o * 4] = q(a[o]); d[o * 4 + 1] = q(.5 + (at(i + 1, j) - at(i - 1, j)) * 2.6); d[o * 4 + 2] = q(.5 + (at(i, j + 1) - at(i, j - 1)) * 2.6); d[o * 4 + 3] = q(b[o]); }
  const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const HAZE = `
uniform vec3 uHz,uSu,uSd,uSky;uniform float uD,uNi;
float hazeAt(vec3 w){float d=length(cameraPosition-w)/uD,o=max(abs(w.x)/178.,abs(w.z)/182.);return max(1.-exp(-pow(max(0.,d-1.1)*.52,1.7)),smoothstep(.55,1.,o));}`;
// The light on the land: what the library's own material works out for one sun and the light of the sky on ground that is quite rough and no metal, with everything left out that is then always the same.
const LIGHT = `
{vec3 Vd=normalize(vViewPosition),Ld=directionalLights[0].direction;float nl=clamp(dot(normal,Ld),0.,1.),nv=clamp(dot(normal,Vd),0.,1.),lit=1.;
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
if(receiveShadow&&nl>0.){
#ifdef SHADOWMAP_TYPE_PCF
vec4 c=vDirectionalShadowCoord[0];c.xyz/=c.w;c.z+=directionalLightShadows[0].shadowBias;
if(c.x>=0.&&c.x<=1.&&c.y>=0.&&c.y<=1.&&c.z<=1.){float a=interleavedGradientNoise(gl_FragCoord.xy)*6.283185307179586;vec2 r=directionalLightShadows[0].shadowRadius/directionalLightShadows[0].shadowMapSize;mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
#define TAP(x,y) texture(directionalShadowMap[0],vec3(c.xy+R*vec2(x,y)*r,c.z))
lit=mix(1.,(${[0, 1, 2, 3, 4].map(i => { const r = Math.sqrt((i + .5) / 5), a = i * 2.399963229728653; return `TAP(${(Math.cos(a) * r).toFixed(7)},${(Math.sin(a) * r).toFixed(7)})`; }).join('+')})*.2,directionalLightShadows[0].shadowIntensity);}
#else
lit=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowIntensity,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
#endif
}
#endif
float vh=clamp(dot(Vd,normalize(Ld+Vd)),0.,1.),F=.04+.96*exp2((-5.55473*vh-6.98316)*vh);vec2 fab=texture2D(dfgLUT,vec2(1.,nv)).rg;float Es=fab.x+fab.y,Fe=.04*fab.x+fab.y,Fa=.04+.96*.047619,Ms=Fe*Fa/(1.-(1.-Es)*Fa)*(1.-Es);
vec3 sun=nl*directionalLights[0].color*lit;reflectedLight.directSpecular=sun*(F*.5/max(nl+nv,1e-6)*RECIPROCAL_PI*(1.+.04*(1./Es-1.)));reflectedLight.directDiffuse=sun*RECIPROCAL_PI*diffuseColor.rgb*(1.-F);
reflectedLight.indirectDiffuse=(ambientLightColor+getHemisphereLightIrradiance(hemisphereLights[0],normal))*RECIPROCAL_PI*diffuseColor.rgb*(1.-Fe-Ms);}`;
export class Look {
  constructor(low, W, H) {
    this.low = low; this.mats = new Set(); this.W = W; this.H = H; const u = this.u = { uT: { value: 0 }, uHz: { value: C('#b9d6df') }, uSky: { value: C('#7fb2d8') }, uSu: { value: C('#fff') }, uSd: { value: new T.Vector3(.4, .8, .4) }, uD: { value: 100 }, uNi: { value: 0 }, uG: { value: .9 }, uCs: { value: 0 }, uVz: { value: 1 }, uNo: { value: noise() }, uHt: { value: null }, uSl: { value: null }, uLi: { value: black() }, uWH: { value: new T.Vector2(W, H) } };
    this.sky = new T.Mesh(new T.SphereGeometry(500, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position.z=gl_Position.w;}', fragmentShader: `varying vec3 d;${HAZE.replace('float hazeAt', 'float hazeAt_')}
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){vec3 v=normalize(d);float y=max(0.,v.y);vec3 c=mix(uHz,uSky,1.-exp(-y*5.));float s=max(dot(v,normalize(vec3(uSd.x,uSd.y*.5,uSd.z))),0.);c+=uSu*(pow(s,8.)*.12+pow(s,90.)*.25)*(1.-uNi);
if(uNi>.3){vec3 q=v*170.,i=floor(q);float r=h(i);if(r>.985){float e=length(fract(q)-.5);c+=vec3(.8,.88,1.)*smoothstep(.28,.0,e)*(r-.985)*60.*uNi*smoothstep(.02,.2,v.y);}}
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` })); this.sky.frustumCulled = false; this.sky.renderOrder = 9; // after everything solid and as far away as can be, so that only the pixels where the sky is seen are painted
  }
  setHeights(G) { this.B = broad(G, Math.round(G.w * .006)); soften(G, this.B); this.G = G; this.u.uHt.value = hf(G, true); if (!this.low) this.u.uSl.value = slopes(G, this.W / (G.w - 1), this.H / (G.h - 1)); this.tx = new T.Vector2(1 / G.w, 1 / G.h); }
  // o.out: the land and sea round the map, flat; o.fine: a square of finer heights, { tex, w, h, x0, z0, dx, dz, mix }
  paint(m, o = {}) {
    const { u, W, H, G } = this, F = o.fine; m.defines = { ...m.defines, ...(o.out ? { OUT: '' } : {}), ...(F ? { FINE: '' } : {}), ...(this.low ? { LOW: '' } : {}) };
    const own = F ? { uFt: { value: F.tex }, uFr: { value: new T.Vector4(F.x0, F.z0, F.dx, F.dz) }, uFw: { value: new T.Vector2(F.w, F.h) }, uMix: F.mix } : {};
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u, own);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vWp;
#ifdef FINE
attribute float y0;uniform float uMix;
#endif`).replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef FINE
transformed.y=mix(y0,position.y,uMix);
#endif
vWp=(modelMatrix*vec4(transformed,1.)).xyz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWp;${HAZE}
uniform float uT,uG,uCs,uVz;uniform sampler2D uNo,uHt,uSl,uLi;uniform vec2 uWH;float wat=0.,ind=0.,lum0=0.,shore=0.,wz=0.,hh=0.;
#ifdef FINE
uniform sampler2D uFt;uniform vec4 uFr;uniform vec2 uFw;uniform float uMix;
#endif
vec2 hUv(vec2 p){return vec2(p.x/uWH.x+.5,p.y/uWH.y+.5);}
vec3 slope(vec2 uv,sampler2D t,vec2 n,vec2 cell,float r){vec2 e=r/n;return normalize(vec3((texture2D(t,uv-vec2(e.x,0.)).r-texture2D(t,uv+vec2(e.x,0.)).r)/(2.*r*cell.x),1.,(texture2D(t,uv-vec2(0.,e.y)).r-texture2D(t,uv+vec2(0.,e.y)).r)/(2.*r*cell.y)));}`)
      .replace('#include <map_fragment>', `
vec4 gT=texture2D(map,vMapUv,-.8);vec3 gS=texture2D(map,vMapUv,2.6).rgb;vec3 g0=sqrt(gT.rgb),g1=sqrt(gS);wat=smoothstep(.13,.27,g0.b-g0.r);shore=wat*(1.-smoothstep(.13,.27,g1.b-g1.r));wz=length(cameraPosition-vWp);
gT.rgb=clamp(gT.rgb+(gT.rgb-gS)*.45,0.,1.);
{vec3 c=pow(gT.rgb,vec3(uG));float l=dot(c,vec3(.25,.65,.1));vec3 e=mix(vec3(l),c,1.02);e*=mix(vec3(1.),vec3(.86,.93,1.02),smoothstep(.03,.24,e.g-e.b)*smoothstep(-.02,.06,e.g-e.r));e=mix(e,vec3(dot(e,vec3(.25,.65,.1))),.22*smoothstep(.10,.45,e.r-e.b));e=mix(e,e*e*(3.-2.*e),.42*smoothstep(.03,.22,l));e*=1.+.35*(1.-smoothstep(0.,.10,l));gT.rgb=max(mix(e,c*vec3(.72,.95,1.06),wat),0.);lum0=sqrt(max(l,0.));}
#ifndef OUT
{vec2 q=texture2D(uHt,hUv(vWp.xz)).rg;hh=q.r;ind=q.g;}
#endif
#ifndef LOW
if(uCs>.01){vec2 q=vWp.xz+uSd.xz/uSd.y*5.;float c=texture2D(uNo,q/88.+uT*vec2(.0011,.0004)).r*.72+texture2D(uNo,q/29.+uT*vec2(.0019,.0006)).a*.28;gT.rgb*=1.-uCs*smoothstep(.54,.72,c)*(1.-.45*ind);}
#endif
diffuseColor*=gT;`)
      .replace('#include <normal_fragment_maps>', `
#ifndef OUT
{float ao=0.;
#ifdef LOW
vec3 n=normalize((vec4(normal,0.)*viewMatrix).xyz);n=normalize(vec3(n.x/uVz,n.y,n.z/uVz));
#else
vec3 sl=texture2D(uSl,hUv(vWp.xz)).rgb,n=normalize(vec3(sl.x,1.,sl.y));
#endif
#if defined(FINE)&&!defined(LOW)
vec2 f=(vWp.xz-uFr.xy)/uFr.zw;vec2 uv=(f*(uFw-1.)+.5)/uFw;n=normalize(mix(n,slope(uv,uFt,uFw,uFr.zw/(uFw-1.),.75),uMix));hh=mix(hh,texture2D(uFt,uv).r,uMix);
#endif
{vec2 e=uWH*.5-abs(vWp.xz);n=normalize(mix(vec3(0.,1.,0.),n,smoothstep(.1,2.4,min(e.x,e.y))));}   // flat where the land round the map takes over
#ifndef LOW
ao=clamp(sl.z-hh,-.3,.5);
#endif
float sn=ind*(1.-wat);if(sn>.5&&hh>${rise(4100, 1).toFixed(3)}){sn*=smoothstep(0.,1.,(hh-${SNOW.toFixed(3)})*${(1 / (WHITE - SNOW)).toFixed(3)}+(texture2D(uNo,vWp.xz*.35).a-.5)*2.5)*smoothstep(.06,.22,n.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.86,.94),sn*.9);}   // lasting snow, from about 4,900 m
n.xz*=uVz;normal=normalize((viewMatrix*vec4(normalize(n),0.)).xyz);diffuseColor.rgb*=1.-ao*.75*(1.-wat);}
#endif`)
      .replace('#include <lights_physical_fragment>', LIGHT).replace('#include <lights_fragment_begin>', '').replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', '')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
{vec3 V=normalize(cameraPosition-vWp),L=normalize(uSd);vec3 col=gl_FragColor.rgb;
if(wat>.01){
float lv=log2(max(wz,2.))-2.2,l0=floor(lv),k=lv-l0;vec2 a=vec2(0.);for(int i=0;i<2;i++){float s=exp2(l0+float(i))*2.6,t=uT*.045;vec2 q=vWp.xz/s;a+=(texture2D(uNo,q+t*vec2(.7,.3)).gb+texture2D(uNo,q*1.7-t*vec2(.4,.8)).gb-1.)*(i==0?1.-k:k);}
float sea=1.-ind;vec3 N=normalize(vec3(a.x,2.6,a.y)),Hv=normalize(V+L);float nh=max(dot(N,Hv),0.),f=pow(1.-max(dot(N,V),0.),4.);
vec3 w=col*(1.+(a.x*L.x+a.y*L.z)*.55*(1.-.6*uNi))+uSky*f*.45*(1.-.8*uNi)+uSu*(pow(nh,260.)*1.5+pow(nh,28.)*.10)*mix(1.,.5,ind)*(1.-.90*uNi);
float fo=shore*smoothstep(60.,14.,wz)*(1.-ind*.9);if(fo>.01){float r=texture2D(uNo,vWp.xz/1.7+uT*.004).r+.25*sin(uT*.7+vWp.x*2.+vWp.z*1.4)*.4;w+=vec3(.5,.56,.55)*smoothstep(.38,.7,fo*(r+.35))*(1.-.75*uNi);}
col=mix(col,w,wat);}
#ifndef OUT
if(uNi>.02){vec2 q=hUv(vWp.xz);q.y=1.-q.y;float l=texture2D(uLi,q).r,b=texture2D(uLi,q,2.5).r,b2=texture2D(uLi,q,4.5).r;col*=mix(1.,mix(.34,.62,ind),uNi);float fi=smoothstep(26.,5.,wz),g=mix(1.,.35+1.5*smoothstep(.3,.75,lum0),fi)*mix(1.,.72+.7*texture2D(uNo,vWp.xz*2.3).a,fi);
col+=uNi*(mix(vec3(1.,.42,.10),vec3(1.,.82,.52),smoothstep(.25,.9,l))*l*(.25+l)*2.6*g+vec3(1.,.40,.10)*(b*b*.9+b2*b2*.9))*(.25+.75*ind);}
#else
col*=mix(1.,.34,uNi);
#endif
col=mix(col,uHz,hazeAt(vWp));gl_FragColor.rgb=col;}`);
    }; m.customProgramCacheKey = () => 'land' + (o.out ? 'o' : '') + (F ? 'f' : '') + (m.defines.LOW === undefined ? '' : 'l'); this.mats.add(m); m.addEventListener('dispose', () => this.mats.delete(m)); return m;
  }
  // the land and sea round the map: a frame of four flat pieces that wears its own small picture; x and z where that picture ends (printed by tools/bake_world.py)
  around(tx) {
    const X = [-193.312, 182.484], Z = [-200.168, 193.839], a = this.W / 2, b = this.H / 2, P = [], U = [], I = []; const q = (x0, z0, x1, z1) => { const n = P.length / 3; for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]) { P.push(x, SEA, z); U.push((x - X[0]) / (X[1] - X[0]), 1 - (z - Z[0]) / (Z[1] - Z[0])); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); }; q(X[0], Z[0], X[1], -b); q(X[0], b, X[1], Z[1]); q(X[0], -b, -a, b); q(a, -b, X[1], b);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); const t = new T.Texture(tx); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
    const m = new T.Mesh(g, this.paint(new T.MeshStandardMaterial({ map: t, roughness: 1 }), { out: true })); m.frustumCulled = false; return m;
  }
  // Clouds: one sheet high over the map, thin over India so that its places stay clear, thicker over the sea and the neighbours. Their shadows are in paint().
  clouds() {
    const m = this.cl = new T.Mesh(new T.PlaneGeometry(380, 390).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...this.u, uO: this.uO = { value: 0 } }, vertexShader: 'varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: `varying vec3 w;uniform float uT,uO;uniform sampler2D uNo,uHt;uniform vec2 uWH;${HAZE}
${this.low ? 'float den(vec2 p){return texture2D(uNo,p/88.+uT*vec2(.0011,.0004)).r;}' : ''}${this.low ? '//' : ''}float den(vec2 p){return texture2D(uNo,p/88.+uT*vec2(.0011,.0004)).r*.72+texture2D(uNo,p/29.+uT*vec2(.0019,.0006)).a*.28;}
void main(){float d=den(w.xz);if(d<.49)discard; /* no cloud here, whatever the finest noise adds */ float a=smoothstep(.55,.78,d${this.low ? '' : '+texture2D(uNo,w.xz/9.).a*.12-.06'});if(a<.004)discard;vec2 q=w.xz/uWH+.5;float i=0.;if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.)i=texture2D(uHt,q).g;float l=clamp(.55+(d-den(w.xz+normalize(uSd.xz+1e-4)*2.6))*5.5,0.,1.);vec3 c=mix(mix(uHz,uSky,.30)*1.02,vec3(1.04)*mix(vec3(1.),uSu,.35),smoothstep(0.,.8,l))*mix(1.,.10,uNi);
gl_FragColor=vec4(mix(c,uHz,hazeAt(w)),a*uO*(1.-.80*i));
#include <colorspace_fragment>
}` })); m.position.y = 7.6; m.renderOrder = 6; m.frustumCulled = false; return m;
  }
  // for a computer that cannot keep up: the plainer painting that phones get
  plain() { if (this.low) return; this.low = true; for (const m of this.mats) { m.defines.LOW = ''; m.needsUpdate = true; } }
  // the light of the hour: k from skyAt (js/walk.js), n 0 by day to 1 at night
  time(k, n, sd, sun) { const u = this.u; u.uSd.value.copy(sd); u.uSu.value.copy(sun); u.uNi.value = n; u.uG.value = .92 - .1 * n; const g = k.gold; u.uHz.value.set('#bcd8e2').lerp(C('#f0c39c'), g * .62).lerp(C('#0d1c30'), n * .97); u.uSky.value.set('#5f9fd2').lerp(C('#7f8fc0'), g * .6).lerp(C('#050b18'), n * .97); if (n > .15) this.lights(); }
  // the picture of the towns comes only when the sun is going down
  lights() { if (this.li) return; this.li = true; const im = new Image(); im.onload = () => { const t = new T.Texture(im); t.anisotropy = 4; t.needsUpdate = true; this.u.uLi.value = t; this.onlight?.(); }; im.onerror = () => { }; im.src = 'assets/lights.webp'; }
  frame(t, D, cam) { const u = this.u; u.uT.value = t; u.uD.value = D; u.uCs.value = this.low ? 0 : .30 * ss(14, 60, D) * (1 - .9 * u.uNi.value); if (this.cl) { const o = this.uO.value = .92 * ss(20, 75, D); this.cl.visible = o > .01; } }
}
// ---- fewer corners where nobody can see the difference ----
// A square of land, nx by ny steps, can be drawn with only every 2nd, 4th or 8th corner of its inside. Along its four sides every level keeps all its corners, so squares of different levels meet without a gap.
export const LEVELS = [1, 2, 4, 8];
const cuts = (n, s) => { const r = []; for (let i = 0; i < n; i += s) r.push(i); if (r.length > 2 && n - r[r.length - 1] < s / 2) r.pop(); r.push(n); return r; };
// calls f(i0, j0, i1, j1, i2, j2) for every triangle of the square with only every s-th corner
function weave(nx, ny, s, f) { const X = cuts(nx, s), Y = cuts(ny, s); for (let b = 0; b + 1 < Y.length; b++) for (let a = 0; a + 1 < X.length; a++) { const x0 = X[a], x1 = X[a + 1], y0 = Y[b], y1 = Y[b + 1], L = !x0 && s > 1, R = x1 === nx && s > 1, N = !y0 && s > 1, S = y1 === ny && s > 1; if (!L && !R && !N && !S) { f(x0, y0, x0, y1, x1, y0); f(x0, y1, x1, y1, x1, y0); continue; }
  // a piece at the side: a fan from the corner that lies on neither side of the square
  const P = []; for (let j = y0; j < y1; j += L ? 1 : y1 - y0) P.push([x0, j]); for (let i = x0; i < x1; i += S ? 1 : x1 - x0) P.push([i, y1]); for (let j = y1; j > y0; j -= R ? 1 : y1 - y0) P.push([x1, j]); for (let i = x1; i > x0; i -= N ? 1 : x1 - x0) P.push([i, y0]);
  const ax = L ? x1 : x0, ay = N ? y1 : y0, k = P.findIndex(p => p[0] === ax && p[1] === ay), n = P.length; for (let q = 1; q + 1 < n; q++) { const u = P[(k + q) % n], v = P[(k + q + 1) % n]; f(ax, ay, u[0], u[1], v[0], v[1]); } } }
// The pattern of a square in all its levels, the same for every square of one size. Its corner (i, j) is the number j * row + i counted from the square's first corner. ix: the corners of the triangles, level by level.
export class Weave {
  constructor(nx, ny, row) { this.lv = LEVELS.map(s => { const I = [], O = [], F = []; weave(nx, ny, s, (ax, ay, bx, by, cx, cy) => { const A = ay * row + ax, B = by * row + bx, C = cy * row + cx; I.push(A, B, C); const D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (s === 1 || !D) return;
      /* every corner of the full square that lies on this triangle, and how the triangle's own corners share in it */ for (let j = Math.min(ay, by, cy), je = Math.max(ay, by, cy); j <= je; j++) for (let i = Math.min(ax, bx, cx), ie = Math.max(ax, bx, cx); i <= ie; i++) { const u = ((i - ax) * (cy - ay) - (cx - ax) * (j - ay)) / D, v = ((bx - ax) * (j - ay) - (i - ax) * (by - ay)) / D; if (u >= 0 && v >= 0 && u + v <= 1 && (u || v) && u !== 1 && v !== 1) { O.push(j * row + i, A, B, C); F.push(u, v); } } }); return { ix: I, O: Int32Array.from(O), F: Float32Array.from(F) }; }); }
  // How far each level strays from the full shape, all but the last few corners in a hundred. y: m numbers for every corner (one: the height; three: the direction it faces); o: the square's first corner.
  stray(y, o, m = 1) { return this.lv.map(({ O, F }) => { let w = 0, sum = 0; const n = F.length / 2; for (let k = 0; k < n; k++) { const e = k * 4, u = F[k * 2], v = F[k * 2 + 1]; let d = 0; for (let q = 0; q < m; q++) { const A = y[(o + O[e + 1]) * m + q], h = A + (y[(o + O[e + 2]) * m + q] - A) * u + (y[(o + O[e + 3]) * m + q] - A) * v - y[(o + O[e]) * m + q]; d += h * h; } sum += d; if (d > w) w = d; } return n ? Math.max(3 * Math.sqrt(sum / n), .4 * Math.sqrt(w)) : 0; }); }
}
// the coarsest level that strays by no more than lim in height and, where the light goes by the corners (the plainer painting), hardly at all in the way it faces (t: more of that where a step is less than a few pixels)
export const level = (e, lim, f, t) => { let l = LEVELS.length - 1; while (l && (e[l] > lim || f && f[l] > .035 * t)) l--; return l; };
// Finer mountains: each square of the finest level that holds hills gets its own piece of land with the real shape of its ridges when the map is close.
// It grows out of the coarse land over a moment; the coarse land leaves that square to it (M.dress).
export class Fine {
  constructor(M, look) { this.M = M; this.look = look; this.sq = new Map(); this.n = M.low ? [96, 80] : [192, 160]; this.max = M.low ? 4 : 12; }
  get(x, z) { const s = this.sq.get(`${Math.min(NX - 1, (x / 100 + .5) * NX | 0)}-${Math.min(NY - 1, (z / this.M.H + .5) * NY | 0)}`); return s?.mesh ? s : null; }
  want(now, mv) {   // the squares in view, the middle of the screen first
    if (now > (this.wt || 0)) { this.wt = now + 80; const M = this.M, W = new Map(); if (M._on && !M.io && M.D < 46) { const P = this.v ||= new T.Vector3(), y0 = M.pad[2], y1 = M.hh - M.pad[1]; for (let a = 0; a < 7; a++) for (let b = 0; b < 6; b++) { M.under(M.pad[0] + (M.w - M.pad[0]) * (.01 + .196 * b), y0 + (y1 - y0) * (.02 + .16 * a), P); const i = Math.floor((P.x / 100 + .5) * NX), j = Math.floor((P.z / M.H + .5) * NY), k = `${i}-${j}`; if (HEIGHTS.has(k)) W.set(k, (W.get(k) || 0) + 1.6 - Math.abs(a - 3) * .15 - Math.abs(b - 2.5) * .15); } }
    const L = [...W].sort((a, b) => b[1] - a[1]).slice(0, this.max); let busy = 0; for (const s of this.sq.values()) if (s.st === 1) busy++;
    for (const [k] of L) { let s = this.sq.get(k); if (!s && busy < 3) { this.sq.set(k, s = { k, st: 1, mix: { value: 0 } }); this.fetch(s); busy++; } if (s) s.was = now; } }
    if (!mv) for (const s of this.sq.values()) if (s.st === 2) { this.build(s); break; }   // one at a time, while the map stands still
    const A = [...this.sq.values()].filter(s => s.mesh).sort((a, b) => a.was - b.was); for (const s of A.slice(0, Math.max(0, A.length - this.max))) this.drop(s); if (!this.M._on && this.M.low) for (const s of A) this.drop(s);
  }
  fetch(s) { const im = new Image(); im.onload = () => (im.decode ? im.decode().catch(() => { }) : Promise.resolve()).then(() => { s.im = im; s.st = 2; }); im.onerror = () => { s.st = 9; }; im.src = `assets/ht/${s.k}.webp`; }
  build(s) {
    const M = this.M, [i, j] = s.k.split('-').map(Number), G = s.G = heights(s.im); s.im = null; const [nx, ny] = this.n, dx = 100 / NX, dz = M.H / NY, x0 = -50 + i * dx, z0 = -M.H / 2 + j * dz, N = nx + 3, R = ny + 3, P = new Float32Array(N * R * 3), Y = new Float32Array(N * R), U = new Float32Array(N * R * 2), Q = new Float32Array(N * R * 3); soften(G, this.look.B, i / NX, j / NY, 1 / NX, 1 / NY);
    // one row more on each side hangs down a little: it hides the seam to the coarser land
    for (let b = 0, o = 0; b < R; b++) for (let a = 0; a < N; a++, o++) { const u = Math.min(1, Math.max(0, (a - 1) / nx)), v = Math.min(1, Math.max(0, (b - 1) / ny)), edge = !a || !b || a === N - 1 || b === R - 1, x = x0 + u * dx, z = z0 + v * dz, d = edge ? .35 : 0; P[o * 3] = x; const c = M.h0(x, z); P[o * 3 + 1] = this.join(c, M.edge(sample(G, u, v), x, z), u, v) - d; P[o * 3 + 2] = z; Y[o] = c - d; U[o * 2] = x / 100 + .5; U[o * 2 + 1] = .5 - z / M.H; Q[o * 3 + 1] = 1; }
    // the triangles are the same for every square: the inside in all its levels, each followed by the row that hangs down
    const o0 = N + 1; if (!this.ix) { this.we = new Weave(nx, ny, N); const I = [], rim = () => { for (let b = 0; b < R - 1; b++) for (let a = 0; a < N - 1; a++) if (!a || !b || a === N - 2 || b === R - 2) { const p = b * N + a; I.push(p, p + N, p + 1, p + 1, p + N, p + N + 1); } }, one = this.we.lv.map(l => { const a = I.length; for (const c of l.ix) I.push(c + o0); rim(); return [a, I.length - a]; }); this.lv = one; this.ix = new T.BufferAttribute(new Uint32Array(I), 1); }
    if (this.look.low) { /* the plainer painting takes the slopes from the corners of the mesh */ const at = (u, v) => sample(G, Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v))), n = new T.Vector3(); for (let b = 0, o = 0; b < R; b++) for (let a = 0; a < N; a++, o++) { const u = (a - 1) / nx, v = (b - 1) / ny, e = .5 / nx, f = .5 / ny; n.set((at(u - e, v) - at(u + e, v)) / (2 * e * dx), 1, (at(u, v - f) - at(u, v + f)) / (2 * f * dz)).normalize().toArray(Q, o * 3); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('y0', new T.BufferAttribute(Y, 1)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setAttribute('normal', new T.BufferAttribute(Q, 3)); g.setIndex(this.ix); { const h = new Float32Array(N * R); for (let o = 0; o < h.length; o++) h[o] = P[o * 3 + 1]; s.e = this.we.stray(h, o0); if (this.look.low) s.f = this.we.stray(Q, o0, 3); } s.l = s.c = 0; g.setDrawRange(...this.lv[0]);
    s.tex = hf(G); const m = s.mat = this.look.paint(new T.MeshStandardMaterial({ map: M.base0, roughness: 1 }), { fine: { tex: s.tex, w: G.w, h: G.h, x0, z0, dx, dz, mix: s.mix } }); s.mesh = new T.Mesh(g, m); s.mesh.receiveShadow = true; s.mesh.scale.y = M.vz; s.mesh.castShadow = M.cast.castShadow; s.mesh.renderOrder = .5; s.mesh.onBeforeShadow = () => g.setDrawRange(...this.lv[s.c]); s.mesh.onAfterShadow = () => g.setDrawRange(...this.lv[s.l]); s.i = i; s.j = j; s.x0 = x0; s.z0 = z0; s.dx = dx; s.dz = dz; s.st = 3; if (M.still) s.mix.value = 1; M.S.add(s.mesh); M.dress(); M.dirty = true; this.seat(s);
  }
  y(s, x, z) { const u = (x - s.x0) / s.dx, v = (z - s.z0) / s.dz, c = this.M.h0(x, z), f = this.join(c, this.M.edge(sample(s.G, u, v), x, z), u, v); return s.mix.value >= 1 ? f : c + (f - c) * s.mix.value; }
  // along its sides a square meets the coarser land exactly (c: that land's height), or the sky would show through a gap between steep pieces
  join(c, f, u, v) { return c + (f - c) * ss(0, .06, Math.min(u, v, 1 - u, 1 - v)); }
  // what stands on a square moves with its ground
  seat(s) { const M = this.M, on = (x, z) => x >= s.x0 && x < s.x0 + s.dx && z >= s.z0 && z < s.z0 + s.dz; for (const o of M.P) if (on(o.x, o.z)) o.y0 = Math.max(.05, M.lift0(o.x, o.z)); M.stand(); const d = M.dots; if (d) { const a = d.geometry.attributes.position; if (s.dn !== d) { s.dn = d; s.di = []; for (let i = 0; i < a.count; i++) if (on(a.getX(i), a.getZ(i))) s.di.push(i); } for (const i of s.di) a.setY(i, Math.max(0, M.lift0(a.getX(i), a.getZ(i))) + .07); if (s.di.length) a.needsUpdate = true; } M.dirty = M.sw = true; }
  scale(v) { for (const s of this.sq.values()) if (s.mesh) s.mesh.scale.y = v; }
  drop(s) { const M = this.M; this.sq.delete(s.k); M.S.remove(s.mesh); s.mesh.geometry.index = null; /* the others still use it */ s.mesh.geometry.dispose(); s.mat.dispose(); s.tex.dispose(); s.mesh = null; M.dress(); this.seat(s); }
  frame(dt) { for (const s of this.sq.values()) if (s.mesh && s.mix.value < 1) { s.mix.value = Math.min(1, s.mix.value + dt * 1.8); this.seat(s); } }
}

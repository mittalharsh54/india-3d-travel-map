// Plants, rocks and grass for the walk-throughs: how leaves and stones are shaped and lit, and what grows on the lawns.
// js/kit.js takes its tree, bush and rock shapes from here; js/walk.js calls meadow() once a scene stands.
import * as T from '../vendor/three.min.js';
const LOWQ = typeof matchMedia !== 'undefined' && (matchMedia('(pointer:coarse)').matches || innerWidth < 760);
// shared by every plant: the time for the wind (it stands still for visitors who ask for less motion) and whether snow lies this month
export const AIR = { t: { value: 0 }, snow: { value: 0 } };
const seq = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ---- a mat of leaves, drawn once: red and green say how each leaf leans, blue how bright it is ----
let MAT = null;
function leafMat() {
  if (MAT) return MAT; const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), r = seq(4711); x.fillStyle = 'rgb(128,128,46)'; x.fillRect(0, 0, N, N);
  for (let i = 0; i < 1500; i++) { const d = i / 1500, px = r() * N, py = r() * N, a = r() * 6.283, s = 6 + r() * 6, nx = 128 + (r() - .5) * 150 | 0, ny = 128 + (r() - .5) * 150 | 0, b = 60 + d * 120 + r() * 60 | 0; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { const X = px + ox, Y = py + oy; if (X < -14 || Y < -14 || X > N + 14 || Y > N + 14) continue; x.save(); x.translate(X, Y); x.rotate(a); x.fillStyle = `rgb(${nx},${ny},${b * .5 | 0})`; x.beginPath(); x.ellipse(1, 1.4, s, s * .44, 0, 0, 6.283); x.fill(); x.fillStyle = `rgb(${nx},${ny},${b})`; x.beginPath(); x.ellipse(0, 0, s, s * .42, 0, 0, 6.283); x.fill(); x.restore(); } }
  MAT = new T.CanvasTexture(c); MAT.wrapS = MAT.wrapT = T.RepeatWrapping; MAT.colorSpace = T.NoColorSpace; MAT.anisotropy = LOWQ ? 2 : 4; return MAT;
}
const VARY = 'varying vec3 vPw,vPn;', PLACE = `
#ifdef USE_INSTANCING
vPw=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;vPn=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
#else
vPw=(modelMatrix*vec4(transformed,1.)).xyz;vPn=normalize(mat3(modelMatrix)*normal);
#endif`;
const NS = `float ph(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float pn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(ph(i),ph(i+vec3(1,0,0)),f.x),mix(ph(i+vec3(0,1,0)),ph(i+vec3(1,1,0)),f.x),f.y),mix(mix(ph(i+vec3(0,0,1)),ph(i+vec3(1,0,1)),f.x),mix(ph(i+vec3(0,1,1)),ph(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
// The solid parts of plants. What is green wears the mat of leaves, what is brown is bark; the rest (birds, petals) stays as it is.
export function solidPlant(mat) {
  mat.onBeforeCompile = s => {
    s.uniforms.tLm = { value: leafMat() }; s.uniforms.uSnow = AIR.snow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VARY).replace('#include <begin_vertex>', '#include <begin_vertex>' + PLACE);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${VARY}uniform sampler2D tLm;uniform float uSnow;vec3 pN=vec3(0.);${NS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{vec3 k=diffuseColor.rgb,a=abs(vPn);float gr=smoothstep(.02,.14,(k.g-max(k.r,k.b))/max(k.g,.02)),z=vViewPosition.z;
if(gr>.01){vec3 q=vPw*${LOWQ ? '1.05' : '1.25'};vec2 u=a.y>=max(a.x,a.z)?q.xz:a.x>a.z?q.zy:q.xy;vec3 t=texture2D(tLm,u).rgb;pN=(a.y>=max(a.x,a.z)?vec3(t.x-.5,0.,t.y-.5):a.x>a.z?vec3(0.,t.y-.5,t.x-.5):vec3(t.xy-.5,0.))*1.9*gr*(1.-smoothstep(40.,130.,z));
float ${LOWQ ? 'c=pn(vPw*.5),d=c' : 'c=pn(vPw*.85),d=pn(vPw*.17)'};diffuseColor.rgb*=mix(1.,mix(.35+1.75*t.z,1.02,smoothstep(50.,190.,z))*(.66+.62*c),gr);diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.86,.96,.9),vec3(1.24,1.07,.78),d),gr);}
float br=smoothstep(.06,.2,(k.r-k.b)/max(k.r,.02))*(1.-gr)*(1.-smoothstep(.35,.6,k.r));if(br>.01){float g=pn(vec3(vPw.x*13.,vPw.y*2.2,vPw.z*13.));diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(dot(k,vec3(.33))),k,.6)*(.55+.95*g),br);}
if(uSnow>0.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.84,.9),uSnow*smoothstep(.28,.62,vPn.y+(pn(vPw*1.7)-.5)*.5)*max(gr,br));}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(pN,0.)).xyz);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular*=.25;reflectedLight.indirectSpecular*=.25;reflectedLight.indirectDiffuse*=1.35;');
  }; mat.customProgramCacheKey = () => 'plant'; return mat;
}
// Cards of leaves and blades of grass: they sway, let the sun through from behind, and are darker deep in the crown (the colours of the corners say how deep).
export function leafCard(mat, blade) {
  mat.onBeforeCompile = s => {
    s.uniforms.uAir = AIR.t; s.uniforms.uSnow = AIR.snow;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VARY}uniform float uAir;${blade ? 'attribute float bend;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
vec3 o_=instanceMatrix[3].xyz;
#else
vec3 o_=vec3(0.);
#endif
${blade ? `float w_=sin(uAir*1.7+o_.x*.35+o_.z*.28)+.5*sin(uAir*3.9+o_.x*1.3-o_.z*.9);transformed.xz+=vec2(.09,.05)*w_*bend*bend;` : `{float w_=uAir*1.1+o_.x*.7+o_.z*.5;vec3 q_=position*1.7;transformed+=vec3(sin(w_+q_.y),sin(w_*1.7+q_.x+q_.z)*.5,cos(w_*.9+q_.x))*.028*smoothstep(.2,3.,position.y+.6);}`}` + PLACE);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${VARY}uniform float uSnow;${NS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
${LOWQ && blade ? '' : 'diffuseColor.rgb*=mix(vec3(.88,.97,.9),vec3(1.2,1.06,.8),pn(vPw*.19));'}
if(uSnow>0.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.84,.9),uSnow*${blade ? '.35' : 'smoothstep(.35,.7,vPn.y+(pn(vPw*2.1)-.5)*.7)'});`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
reflectedLight.directSpecular=vec3(0.);reflectedLight.indirectSpecular=vec3(0.);reflectedLight.indirectDiffuse*=2.1;
#if NUM_DIR_LIGHTS>0
{vec3 L_=directionalLights[0].direction;float th=pow(max(dot(-geometryViewDir,L_),0.),4.)*.5+.16*max(-dot(normal,L_),0.);reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(1.15,1.2,.55)*th*.32;}   // the sun through the leaves
#endif`);
  }; mat.customProgramCacheKey = () => 'leafcard' + (blade ? 'b' : ''); return mat;
}

// ---- crowns: cards laid evenly over the outside of a few round masses, none hidden inside another ----
// masses [x, y, z, r], how many cards, card size, colours, the height the light seems to come from, how flat
export function crown(B, n, size, cols, cy, flat = .9, seed = 7) {
  const P = [], N = [], C = [], U = [], I = [], r = seq(seed * 131 + 17), z = new T.Vector3(0, 0, 1), d = new T.Vector3(), e = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), q = new T.Quaternion(), c = new T.Color(), y0 = Math.min(...B.map(m => m[1] - m[3])), y1 = Math.max(...B.map(m => m[1] + m[3])), A = B.reduce((s, m) => s + m[3] * m[3], 0); let v = 0;
  for (const [bi, m] of B.entries()) { const k = Math.max(3, Math.round(n * m[3] * m[3] / A)); for (let i = 0; i < k; i++) { const y = 1 - 2 * (i + .5) / k, th = i * 2.39996 + bi * 1.3 + r() * .5, h = Math.sqrt(Math.max(0, 1 - y * y)); d.set(Math.cos(th) * h, y, Math.sin(th) * h); const R = m[3] * (.8 + .26 * r()), X = m[0] + d.x * R, Y = m[1] + d.y * R * flat, Z = m[2] + d.z * R; if (B.some(o => o !== m && Math.hypot(X - o[0], (Y - o[1]) / flat, Z - o[2]) < o[3] * .74)) continue;
    const s = size * (.78 + r() * .5); e.set(d.x + (r() - .5) * 1.5, d.y * .8 + (r() - .5) * 1.3, d.z + (r() - .5) * 1.5).normalize(); q.setFromUnitVectors(z, e); const ro = r() * 6.283; a.set(Math.cos(ro) * s, Math.sin(ro) * s, 0).applyQuaternion(q); b.set(-Math.sin(ro) * s, Math.cos(ro) * s, 0).applyQuaternion(q); const up = (Y - y0) / (y1 - y0), sh = (.64 + .44 * up) * (.84 + r() * .28); c.set(cols[(i + bi) % cols.length]).multiplyScalar(sh); const l = Math.hypot(X, Y - cy + 1.2, Z) || 1, nx = X / l * .55 + d.x * .6, ny = (Y - cy + 1.2) / l * .55 + d.y * .6, nz = Z / l * .55 + d.z * .6;
    for (const [u, w] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.push(X + a.x * (u - .5) + b.x * (w - .5), Y + a.y * (u - .5) + b.y * (w - .5), Z + a.z * (u - .5) + b.z * (w - .5)); N.push(nx, ny, nz); C.push(c.r, c.g, c.b); U.push(u, w); } I.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4; } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
// The leaves on a card: sprays of single leaves with the light and the dark ones mixed, and gaps at the edge so that no card reads as a disc.
export function drawLeaves(x, r) {
  const g = (v, w) => `rgb(${v * (.84 + w * .2) | 0},${v | 0},${v * (.6 + w * .14) | 0})`;
  for (let i = 0; i < 130; i++) { const f = i / 130, a = r() * 6.283, d = Math.pow(r(), .6) * 98, cx = 128 + Math.cos(a) * d, cy = 128 + Math.sin(a) * d, dir = a + (r() - .5) * 1.6, L = 20 + r() * 18, base = 142 + f * 78;
    x.strokeStyle = 'rgba(70,66,40,.8)'; x.lineWidth = 1; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(dir) * L, cy + Math.sin(dir) * L); x.stroke();
    for (let j = 0; j < 8; j++) { const t = (j + .6) / 8, sd = j % 2 ? 1 : -1, s = (9 + r() * 4) * (1 - t * .3), b = dir + sd * (.65 + r() * .5), X = cx + Math.cos(dir) * L * t, Y = cy + Math.sin(dir) * L * t, v = base + (r() - .5) * 62; x.save(); x.translate(X, Y); x.rotate(b); x.fillStyle = g(v, r()); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(s * .7, -s * .5, s * 1.6, 0); x.quadraticCurveTo(s * .7, s * .5, 0, 0); x.fill(); x.strokeStyle = `rgba(255,255,200,.16)`; x.lineWidth = .8; x.beginPath(); x.moveTo(0, 0); x.lineTo(s * 1.4, 0); x.stroke(); x.restore(); } }
}

// ---- rocks: a ball worn into planes and cracks, smooth where it is smooth ----
const ROCKS = new Map();
export function rockGeo(size, seed) {
  const det = size > 3.5 ? (LOWQ ? 4 : 6) : size > 1.1 ? (LOWQ ? 3 : 5) : LOWQ ? 2 : 3, k = seed % 7, key = det + ':' + k; if (ROCKS.has(key)) return ROCKS.get(key);
  const s = new T.IcosahedronGeometry(1, det), Q = s.attributes.position, M = new Map(), P = [], I = [], r = seq(k * 977 + 13), pl = Array.from({ length: 11 }, () => { const y = 1 - 2 * r(), a = r() * 6.283, h = Math.sqrt(1 - y * y); return [Math.cos(a) * h, y, Math.sin(a) * h, .66 + r() * .24]; }), o = r() * 40;
  for (let i = 0; i < Q.count; i++) { const x = Q.getX(i), y = Q.getY(i), z = Q.getZ(i), h = `${Math.round(x * 4096)},${Math.round(y * 4096)},${Math.round(z * 4096)}`; let j = M.get(h); if (j === undefined) { let R = 1.06; for (const [a, b, c, d] of pl) { const t = a * x + b * y + c * z; if (t > .05) R = Math.min(R, d / t + .02); }   /* cut flat by a few planes, as weathering along joints does */
      R *= 1 + .06 * Math.sin(x * 3.1 + o) * Math.cos(z * 2.7 + o) + .035 * Math.sin(y * 8 + o + x * 5) + .02 * Math.sin(z * 15 + x * 12 - o) - .05 * Math.pow(Math.max(0, 1 - Math.abs(Math.sin(y * 4.4 + x * 1.2 + o)) * 5), 2); j = P.length / 3; P.push(x * R, y * R, z * R); M.set(h, j); } I.push(j); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); s.dispose(); ROCKS.set(key, g); return g;
}

// ---- what grows on the ground ----
// a tuft of n blades, each two bent leaves; bend: 0 at the root, 1 at the tip
export function tuft(n, h, spread, cols, seed = 5, wide = .016) {
  const P = [], N = [], C = [], B = [], I = [], r = seq(seed * 331 + 7), c = new T.Color(); let v = 0;
  for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * spread, x = Math.cos(a) * d, z = Math.sin(a) * d, H = h * (.55 + r() * .75), f = r() * 6.283, w = wide * (.7 + r() * .7), dx = Math.cos(f), dz = Math.sin(f), l = H * (.2 + r() * .5), la = a + (r() - .5) * 2, lx = Math.cos(la) * l, lz = Math.sin(la) * l; c.set(cols[i % cols.length]).multiplyScalar(.8 + r() * .4);
    for (const [t, k] of [[0, 1], [.55, .8], [1, 0]]) for (const s of k ? [-1, 1] : [0]) { P.push(x + dx * w * s * k + lx * t * t, H * t * (1 - .12 * t), z + dz * w * s * k + lz * t * t); N.push(lx * .5, 1, lz * .5); const q = .72 + .46 * t; C.push(c.r * q, c.g * q, c.b * q); B.push(t); }
    I.push(v, v + 1, v + 2, v + 1, v + 3, v + 2, v + 2, v + 3, v + 4); v += 5; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('bend', new T.Float32BufferAttribute(B, 1)); g.setIndex(I); return g;
}
let BLADE = null; export const bladeMat = () => BLADE ||= leafCard(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .9 }), true);
// The lawn: a square patch of tufts that travels with the visitor and wraps round, so there is grass wherever one stands and none is worked out elsewhere.
// The picture from above (meadow) tells each tuft, on the graphics chip, whether lawn lies there, how high and in what colour.
const LAWN = { map: { value: null }, R: { value: 90 }, L: { value: 20 }, hi: { value: 1 } }; let TURF = null;
function turf() {
  if (TURF) return TURF; const m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .9 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { uMap: LAWN.map, uR: LAWN.R, uL: LAWN.L, uHi: LAWN.hi, uAir: AIR.t });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute float bend;attribute vec4 at;uniform highp sampler2D uMap;uniform float uR,uL,uHi,uAir;varying vec3 vC;`)
      .replace('#include <begin_vertex>', `vec2 g_=mod(at.xy-cameraPosition.xz,uL)-uL*.5+cameraPosition.xz;vec4 m_=texture2D(uMap,g_/(2.*uR)+.5);float d_=distance(g_,cameraPosition.xz)/(uL*.5),k_=m_.a<-900.||abs(g_.x)>uR||abs(g_.y)>uR?0.:1.-smoothstep(.4,1.,d_);
float c_=cos(at.z),s_=sin(at.z),w_=sin(uAir*1.7+g_.x*.35+g_.y*.28)+.5*sin(uAir*3.9+g_.x*1.3-g_.y*.9);vec3 transformed=vec3(position.x*c_-position.z*s_,position.y*at.w*uHi,position.x*s_+position.z*c_);transformed.xz*=.75+.25*uHi;transformed.xz+=vec2(.02,.012)*w_*bend*bend*uHi;
transformed=k_>0.?transformed*k_+vec3(g_.x,m_.a,g_.y):vec3(0.,-9999.,0.);vC=m_.rgb*(.86+.3*fract(at.w*7.3));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vC;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
reflectedLight.directSpecular*=.3;reflectedLight.indirectSpecular=vec3(0.);`); };
  m.customProgramCacheKey = () => 'turf'; return TURF = m;
}
const SHAPES = {};
// The site is drawn once from above, small, into a picture that holds the height and the colour of whatever lies uppermost. Where that is open lawn, grass stands;
// where it is bare soil or sand, a few stones and dry tufts lie. Roofs, floors and paths are uppermost where they are, so nothing grows through them.
export function meadow(W, soil) {
  const r = W.r, R = Math.min(W.s.R, 92), n = LOWQ ? 384 : 768, top = 400, cam = new T.OrthographicCamera(-R, R, R, -R, 1, 1200); cam.up.set(0, 0, -1); cam.position.set(0, top, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const mk = f => new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'attribute vec3 color;varying vec4 q;void main(){vec4 w=modelMatrix*vec4(position,1.);q=vec4(color,w.y);gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec4 q;void main(){gl_FragColor=vec4(q.rgb*${f},q.a);}` }), m1 = mk('1.'), m0 = mk('0.'), rt = new T.WebGLRenderTarget(n, n, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  const S = new T.Scene(); for (const o of [...W.built.children.filter(o => o.isMesh && o.geometry.attributes.color), ...W.ground]) { const q = new T.Mesh(o.geometry, o.material === soil || W.ground.includes(o) ? m1 : m0); q.frustumCulled = false; S.add(q); }
  const D = new Float32Array(n * n * 4), tm = r.toneMapping, was = r.getRenderTarget(), au = r.shadowMap.autoUpdate; let ok = true; try { r.toneMapping = T.NoToneMapping; r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.clear(); r.render(S, cam); r.readRenderTargetPixels(rt, 0, 0, n, n, D); } catch { ok = false; } finally { r.setRenderTarget(was); r.toneMapping = tm; r.shadowMap.autoUpdate = au; rt.dispose(); m1.dispose(); m0.dispose(); } if (!ok) return null;
  const at = (x, z) => { const i = Math.floor((x / R * .5 + .5) * n), j = Math.floor((.5 - z / R * .5) * n); return i < 1 || j < 1 || i > n - 2 || j > n - 2 ? -1 : (j * n + i) * 4; };
  // 1: lawn, 2: soil or sand, 0: anything else; a cell counts only when its neighbours lie about level with it
  const cell = o => { const y = D[o + 3]; for (const d of [4, -4, n * 4, -n * 4]) if (Math.abs(D[o + d + 3] - y) > .4) return 0; const a = D[o], b = D[o + 1], c = D[o + 2]; return b > a * 1.08 && b > c * 1.2 ? 1 : a > b * 1.02 && b > c * 1.12 && a < .85 ? 2 : 0; };
  const L = LAWN.map.value = new T.DataTexture(new Float32Array(n * n * 4), n, n, T.RGBAFormat, T.FloatType), A = L.image.data; let lawn = 0;   // the picture has north at the top; the map is read with z running up
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const e = (j * n + i) * 4, o = ((n - 1 - j) * n + i) * 4, k = i && j && i < n - 1 && j < n - 1 ? cell(o) : 0; if (k === 1) { A[e] = D[o]; A[e + 1] = D[o + 1]; A[e + 2] = D[o + 2]; A[e + 3] = D[o + 3]; lawn++; } else A[e + 3] = -999; } L.needsUpdate = true; W.free.push(L);
  const out = {}, rnd = seq((W.p.n.length * 7919 + 101) % 2147483646 + 1), wild = /nature|wild|hill|beach|water|adventure/.test(W.p.cat);
  if (lawn > n * n * .004) { const N = LOWQ ? 3200 : 20000, g = new T.InstancedBufferGeometry(), b = SHAPES.lawn ||= tuft(LOWQ ? 6 : 5, .1, .1, ['#ffffff', '#eaf2d6', '#f6eecb', '#dbe8c6'], 5, .0085), a = new Float32Array(N * 4); LAWN.L.value = LOWQ ? 10 : 18; LAWN.R.value = R; LAWN.hi.value = wild ? 1.9 : 1; for (let i = 0; i < N; i++) a.set([rnd() * LAWN.L.value, rnd() * LAWN.L.value, rnd() * 6.283, .6 + rnd() * .8], i * 4); for (const k in b.attributes) g.setAttribute(k, b.attributes[k]); g.setIndex(b.index); g.setAttribute('at', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = N; const e = new T.Mesh(g, turf()); e.frustumCulled = false; e.receiveShadow = true; e.renderOrder = 3; e.raycast = () => { }; W.scene.add(e); W.turf = e; out.lawn = N;
    const hs = LAWN.L.value / 2; e.userData.near = (x, z) => { for (let b = -hs; b <= hs; b += hs / 6) for (let a = -hs; a <= hs; a += hs / 6) { const i = Math.floor(((x + a) / R * .5 + .5) * n), j = Math.floor(((z + b) / R * .5 + .5) * n); if (i >= 0 && j >= 0 && i < n && j < n && A[(j * n + i) * 4 + 3] > -900) return true; } return false; }; }   // is there lawn within the patch at all? If not it is left out
  const V = [W.s.start, ...W.s.stops], put = { dry: [], stone: [] }, M = new T.Matrix4(), q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), p = new T.Vector3(), sc = new T.Vector3(), c = new T.Color(), E = new T.Euler();
  for (let i = 0; i < (LOWQ ? 9000 : 26000); i++) { let x, z; if (i % 4) { const s = V[i % V.length], a = rnd() * 6.283, d = Math.pow(rnd(), .72) * 32; x = s[0] + Math.cos(a) * d; z = s[1] + Math.sin(a) * d; } else { x = (rnd() * 2 - 1) * R; z = (rnd() * 2 - 1) * R; } const o = at(x, z), u = rnd(); if (o < 0 || u > .1 || cell(o) !== 2 || W.wet(x, z)) continue; const y = D[o + 3]; if (u < (/beach|temple|monument|city/.test(W.p.cat) ? 0 : W.s.dry || W.p.cat === 'desert' || W.p.cat === 'wild' ? .012 : .004)) put.dry.push([x, y, z, .7 + rnd() * .7, rnd() * 6.283]); else put.stone.push([x, y, z, .012 + Math.pow(rnd(), 6) * .1, rnd() * 6.283, D[o], D[o + 1], D[o + 2]]); }
  const mesh = (L, g, m, f) => { if (!L.length) return; const e = new T.InstancedMesh(g, m, L.length); L.forEach((a, i) => { f(a); M.compose(p, q, sc); e.setMatrixAt(i, M); e.setColorAt(i, c); }); e.receiveShadow = true; e.computeBoundingSphere(); e.raycast = () => { }; W.scene.add(e); };
  mesh(put.dry, SHAPES.dry ||= tuft(16, .26, .13, ['#a79a5c', '#8f8b4c', '#b8a86a', '#7d8446'], 9, .008), bladeMat(), a => { p.set(a[0], a[1] - .02, a[2]); q.setFromAxisAngle(Y, a[4]); sc.setScalar(a[3]); c.set('#ffffff'); });
  mesh(put.stone, rockGeo(.1, 3), W.stones, a => { p.set(a[0], a[1] - a[3] * .25, a[2]); q.setFromEuler(E.set(a[4], a[4] * 2.1, 0)); sc.set(a[3] * 1.3, a[3] * .75, a[3]); const l = .55 + (a[4] % 1) * .4; c.setRGB(a[5] * l + .03, a[6] * l + .03, a[7] * l + .03); });
  out.dry = put.dry.length; out.stone = put.stone.length; return out;
}

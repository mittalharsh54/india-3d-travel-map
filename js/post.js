// Contact shading for the walk-throughs: the scene is drawn to an off-screen image with depth, corners and crevices are
// darkened where nearby surfaces block the sky (ambient occlusion), then the result is tone-mapped to the screen.
import * as T from '../vendor/three.min.js';
const VS = 'varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', LIN = 'float lin(float d){return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}';
// Phones draw straight to the screen, without the passes above. They get the same grading (a touch of contrast, cool shadows, warm lights) at the end of every
// material instead, so a place has one look on every device. Worked out on square roots, close enough to the screen's own curve. The map of India is not tone-mapped and stays as it is.
export const gradeLow = () => { const K = T.ShaderChunk; if (K.tonemapping_fragment.includes('GRADE')) return; K.tonemapping_fragment = `#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
	{ /* GRADE */ vec3 g_=sqrt(max(gl_FragColor.rgb,vec3(0.)));float l_=dot(g_,vec3(.3,.59,.11));g_=mix(vec3(l_),g_,1.08);g_=mix(g_,g_*g_*(3.-2.*g_),.2);g_*=mix(vec3(.985,1.,1.02),vec3(1.02,1.003,.975),l_);gl_FragColor.rgb=g_*g_; }
#endif`; };
export class Post {
  static ok(r) { return r.capabilities.isWebGL2 !== false && (r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float')); }
  constructor(r) {
    this.r = r; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new T.Scene(); this.v = new T.Vector2();
    this.tri = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); this.tri.frustumCulled = false; this.sc.add(this.tri);
    const U = this.U = { tC: { value: null }, tD: { value: null }, tA: { value: null }, tB: { value: null }, nf: { value: new T.Vector2(.08, 16000) }, pj: { value: new T.Vector2(1, 1) }, px: { value: new T.Vector2(1, 1) }, k: { value: .7 } }, o = { uniforms: U, vertexShader: VS, depthTest: false, depthWrite: false };
    this.ao = new T.ShaderMaterial({ ...o, toneMapped: false, fragmentShader: `uniform highp sampler2D tD;uniform vec2 nf,pj,px;varying vec2 u;${LIN}
vec3 P(vec2 q){q=(floor(q/px)+.5)*px;float z=lin(texture2D(tD,q).x);return vec3((q*2.-1.)*pj*z,-z);}   // read at the middle of a depth texel: between two of them the choice changed from row to row and drew bands
void main(){vec2 c=u+px*.25;float d=texture2D(tD,(floor(c/px)+.5)*px).x;if(d>=.9999999){gl_FragColor=vec4(1.);return;}vec3 p=P(c);float z=-p.z;if(z>200.){gl_FragColor=vec4(1.);return;}
vec3 r=P(c+vec2(px.x,0.))-p,l=p-P(c-vec2(px.x,0.)),t=P(c+vec2(0.,px.y))-p,b=p-P(c-vec2(0.,px.y));vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
float R=.55+z*.016,rs=R/(z*pj.y*2.),a0=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),s=0.,bias=.014+.0022*z;
for(int i=0;i<11;i++){float f=(float(i)+.5)/11.,a=a0+f*15.08;vec3 v=P(c+vec2(cos(a)*pj.y/pj.x,sin(a))*f*rs)-p;float vv=dot(v,v),q=max(R*R-vv,0.);s+=q*q*q*max((dot(v,n)-bias)/(vv+.01),0.);}
gl_FragColor=vec4(vec3(max(.18,1.-s*5./(R*R*R*R*R*R)/11.*.9)),1.);}` });
    this.fin = new T.ShaderMaterial({ ...o, fragmentShader: `uniform sampler2D tC,tA,tB;uniform highp sampler2D tD;uniform vec2 nf,px;uniform float k;varying vec2 u;${LIN}
void main(){vec3 c=texture2D(tC,u).rgb;float d=texture2D(tD,u).x;if(d<.9999999){float z=lin(d),a=0.,w=0.;for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++){vec2 o=(vec2(float(i),float(j))-.5)*px*2.;float e=max(0.,1.-abs(lin(texture2D(tD,u+o).x)-z)/(.05*z+.05));a+=texture2D(tA,u+o).r*e;w+=e;}
float ao=mix(w>0.?a/w:1.,1.,smoothstep(80.,190.,z));vec3 b=min(c*.9,vec3(.95));c*=mix(vec3(1.),max(vec3(ao),((ao*(2.0404*b-.3324)+(-4.7951*b+.6417))*ao+(2.7552*b+.6903))*ao),k);}   // light bounces between bright stones, so white corners darken less than dark ones
c+=texture2D(tB,u).rgb*.55;vec2 q=u-.5;c*=1.-.2*pow(dot(q,q)*2.,1.6);gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
vec3 g=gl_FragColor.rgb;float l=dot(g,vec3(.3,.59,.11));g=mix(vec3(l),g,1.07);g=mix(g,g*g*(3.-2.*g),.16);g*=mix(vec3(.985,1.,1.02),vec3(1.02,1.003,.975),l);gl_FragColor.rgb=g+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;   // a touch of contrast, cool shadows and warm lights, and a grain too fine to see that keeps skies free of steps
}` });
    // the glow round the sun, lamps and gilding: what is brighter than white, spread softly
    this.gl = new T.ShaderMaterial({ ...o, uniforms: this.G = { tC: { value: null }, d: { value: new T.Vector2() }, th: { value: 1 } }, toneMapped: false, fragmentShader: `uniform sampler2D tC;uniform vec2 d;uniform float th;varying vec2 u;
void main(){vec3 s=vec3(0.);float w=0.;for(int i=-5;i<=5;i++){float f=float(i),g=exp(-f*f*.09);vec3 c=min(texture2D(tC,u+d*f).rgb,vec3(12.));if(th>0.){float m=max(max(c.r,c.g),c.b);c*=smoothstep(th,th*2.2,m);}s+=c*g;w+=g;}gl_FragColor=vec4(s/w,1.);}` });
  }
  size() { const s = this.r.getDrawingBufferSize(this.v), w = Math.max(2, s.x | 0), h = Math.max(2, s.y | 0); if (this.rt && this.rt.width === w && this.rt.height === h) return; this.dispose(); this.rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: 4, depthTexture: new T.DepthTexture(w, h) }); this.at = new T.WebGLRenderTarget(w >> 1, h >> 1, { depthBuffer: false }); this.g1 = new T.WebGLRenderTarget(w >> 2, h >> 2, { depthBuffer: false, type: T.HalfFloatType }); this.g2 = this.g1.clone(); }
  render(scene, cam) { const r = this.r, U = this.U; this.size(); U.nf.value.set(cam.near, cam.far); const t = Math.tan(cam.fov * Math.PI / 360); U.pj.value.set(t * cam.aspect, t); U.px.value.set(1 / this.rt.width, 1 / this.rt.height);
    r.setRenderTarget(this.rt); r.render(scene, cam); U.tC.value = this.rt.texture; U.tD.value = this.rt.depthTexture; this.tri.material = this.ao; r.setRenderTarget(this.at); r.render(this.sc, this.cam); U.tA.value = this.at.texture; const G = this.G, pass = (from, to, x, y, th) => { G.tC.value = from.texture; G.d.value.set(x / to.width, y / to.height); G.th.value = th; this.tri.material = this.gl; r.setRenderTarget(to); r.render(this.sc, this.cam); }; pass(this.rt, this.g1, 1.3, 0, 1.25); pass(this.g1, this.g2, 0, 1.3, 0); pass(this.g2, this.g1, 3.2, 0, 0); pass(this.g1, this.g2, 0, 3.2, 0); U.tB.value = this.g2.texture; this.tri.material = this.fin; r.setRenderTarget(null); r.render(this.sc, this.cam); }
  dispose() { this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.at?.dispose(); this.g1?.dispose(); this.g2?.dispose(); this.rt = this.at = this.g1 = this.g2 = null; }
}

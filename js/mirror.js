// The reflection in still water: the scene is drawn once more, small, from below the water line, and js/walk.js ripples it.
import * as T from '../vendor/three.min.js';
export class Mirror {
  constructor(low) { this.low = low; this.cam = new T.PerspectiveCamera(); this.m = new T.Matrix4(); this.pl = new T.Plane(); this.q = new T.Vector4(); this.c4 = new T.Vector4(); this.v = new T.Vector3(); this.w = new T.Vector3(); this.up = new T.Vector3(); this.y = 0; this.n = 0; this.sz = new T.Vector2(); this.rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: low ? 0 : 2 }); }
  // hide: what the reflection leaves out, the water itself first of all
  render(r, scene, cam, hide) {
    if (cam.position.y <= this.y + .02) return false; if (this.low && this.n++ % 2) return true;   // phones: every other picture
    r.getDrawingBufferSize(this.sz); const f = this.low ? .34 : .5, w = Math.max(4, this.sz.x * f | 0), h = Math.max(4, this.sz.y * f | 0); if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    const C = this.cam, y2 = 2 * this.y, e = cam.matrixWorld.elements; cam.updateMatrixWorld(); C.position.set(cam.position.x, y2 - cam.position.y, cam.position.z);
    this.v.set(-e[8], -e[9], -e[10]); this.w.set(C.position.x + this.v.x, C.position.y - this.v.y, C.position.z + this.v.z); C.up.set(-e[4], e[5], -e[6]); C.lookAt(this.w); C.near = cam.near; C.far = cam.far; C.updateMatrixWorld(); C.projectionMatrix.copy(cam.projectionMatrix);
    this.m.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(C.projectionMatrix).multiply(C.matrixWorldInverse);
    // the near plane is laid on the water, so nothing under it is drawn
    this.pl.setFromNormalAndCoplanarPoint(this.v.set(0, 1, 0), this.w.set(0, this.y - .03, 0)).applyMatrix4(C.matrixWorldInverse); const p = C.projectionMatrix.elements, c = this.c4.set(this.pl.normal.x, this.pl.normal.y, this.pl.normal.z, this.pl.constant), q = this.q; q.set((Math.sign(c.x) + p[8]) / p[0], (Math.sign(c.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); c.multiplyScalar(2 / c.dot(q)); p[2] = c.x; p[6] = c.y; p[10] = c.z + 1; p[14] = c.w;
    const was = hide.map(o => o.visible), au = r.shadowMap.autoUpdate, rt = r.getRenderTarget(); hide.forEach(o => { o.visible = false; }); r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.clear(); r.render(scene, C); r.setRenderTarget(rt); r.shadowMap.autoUpdate = au; hide.forEach((o, i) => { o.visible = was[i]; }); return true;
  }
  dispose() { this.rt.dispose(); }
}

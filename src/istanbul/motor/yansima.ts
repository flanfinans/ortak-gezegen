/** Durgun sudaki yansıma: şehir, su düzleminin altındaki eş kameradan küçük bir dokuya çizilir; su gölgelendiricisi dalgayla kırıp okur. */
import * as THREE from 'three';
import { ISIK } from './isik';
import { SU_U } from './su';
const YON = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
export class Yansima {
  private rt: THREE.WebGLRenderTarget | null = null; readonly kam = new THREE.PerspectiveCamera(); private d = new THREE.Vector3(); private u = new THREE.Vector3(); private h = new THREE.Vector3(); private duz = new THREE.Plane(); private kd = new THREE.Vector4(); private q = new THREE.Vector4(); private guc = 0;
  /** oran: ekran çözünürlüğünün payı; gizle: yansımada çizilmeyecekler */
  guncelle(r: THREE.WebGLRenderer, s: THREE.Scene, k: THREE.PerspectiveCamera, yk: number, istek: boolean, oran: number, gizle: (THREE.Object3D | undefined)[]) {
    const g = istek ? 1 - THREE.MathUtils.smoothstep(yk, 1300, 2600) : 0; this.guc = g; SU_U.uYansimaVar.value = g; if (g <= 0) return;
    const b = r.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(64, Math.min(1400, Math.round((b.x * oran) / 8) * 8)), h = Math.max(64, Math.round((w * b.y) / b.x / 8) * 8);
    if (!this.rt || this.rt.width !== w || this.rt.height !== h) { this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(w, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true }); SU_U.uYansima.value = this.rt.texture; }
    const c = this.kam, e = k.matrixWorld.elements; c.position.set(k.position.x, -k.position.y, k.position.z); this.d.set(-e[8], e[9], -e[10]); this.u.set(-e[4], e[5], -e[6]).multiplyScalar(1); this.h.copy(c.position).add(this.d); c.up.copy(this.u).normalize(); c.lookAt(this.h); c.updateMatrixWorld(); c.projectionMatrix.copy(k.projectionMatrix); c.projectionMatrixInverse.copy(k.projectionMatrixInverse);
    SU_U.uYansimaM.value.copy(YON).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // su yüzeyinin altını kesen eğik yakın düzlem
    this.duz.set(this.h.set(0, 1, 0), -0.15).applyMatrix4(c.matrixWorldInverse); const D = this.kd.set(this.duz.normal.x, this.duz.normal.y, this.duz.normal.z, this.duz.constant), p = c.projectionMatrix, m = p.elements, q = this.q; q.x = (Math.sign(D.x) + m[8]) / m[0]; q.y = (Math.sign(D.y) + m[9]) / m[5]; q.z = -1; q.w = (1 + m[10]) / m[14]; D.multiplyScalar(2 / D.dot(q)); m[2] = D.x; m[6] = D.y; m[10] = D.z + 1; m[14] = D.w; c.projectionMatrixInverse.copy(p).invert();
    const gor = gizle.map((o) => { const v = o?.visible ?? false; if (o) o.visible = false; return v; }), eskiK = ISIK.uKam.value.clone(), t = r.getRenderTarget(), rk = r.getClearColor(new THREE.Color()), ra = r.getClearAlpha(); SU_U.uYansimaVar.value = 0; const doku = SU_U.uYansima.value; SU_U.uYansima.value = null;
    ISIK.uKam.value.copy(c.position); r.setClearColor(0, 0); r.setRenderTarget(this.rt); r.clear(); r.render(s, c); r.setRenderTarget(t); r.setClearColor(rk, ra); ISIK.uKam.value.copy(eskiK); SU_U.uYansima.value = doku; SU_U.uYansimaVar.value = this.guc; gizle.forEach((o, i) => { if (o) o.visible = gor[i]; });
  }
  birak() { this.rt?.dispose(); }
}

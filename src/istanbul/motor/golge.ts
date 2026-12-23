/** Güneş gölgesi: iki kare harita (yakın keskin, uzak geniş). Güneş sabit olduğu için yalnız odak kayınca ya da yeni bina gelince yeniden çizilir. */
import * as THREE from 'three';
import { ISIK } from './isik';
const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
class Kat {
  rt: THREE.WebGLRenderTarget; kam = new THREE.OrthographicCamera(); merkez = new THREE.Vector3(1e9, 0, 0); yari = 0; kirli = true; son = 0; gunes = new THREE.Vector3();
  constructor(readonly boy: number, readonly u: { value: THREE.Matrix4 }, readonly t: { value: THREE.Texture }) { const d = new THREE.DepthTexture(boy, boy, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; this.rt = new THREE.WebGLRenderTarget(boy, boy, { depthTexture: d, depthBuffer: true, format: THREE.RedFormat, type: THREE.UnsignedByteType, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); t.value = d; }
  ciz(r: THREE.WebGLRenderer, s: THREE.Scene, odak: THREE.Vector3, yari: number, t: number) {
    const g = ISIK.uGunes.value, sag = new THREE.Vector3(0, 1, 0).cross(g).normalize(), ust = g.clone().cross(sag), px = (yari * 2) / this.boy;
    const a = Math.round(odak.dot(sag) / px) * px, b = Math.round(odak.dot(ust) / px) * px, c = odak.dot(g), m = sag.multiplyScalar(a).addScaledVector(ust, b).addScaledVector(g, c); // piksele oturt: kayarken kenar titremesin
    this.merkez.copy(odak); this.yari = yari; this.gunes.copy(g); this.son = t; this.kirli = false; const k = this.kam; k.left = k.bottom = -yari; k.right = k.top = yari; k.near = 1; const boyu = Math.max(yari * 2.2, 1600); k.far = boyu * 2; k.position.copy(m).addScaledVector(g, boyu); k.up.set(0, 1, 0); k.lookAt(m); k.updateProjectionMatrix(); k.updateMatrixWorld();
    this.u.value.copy(BIAS).multiply(k.projectionMatrix).multiply(k.matrixWorldInverse); r.setRenderTarget(this.rt); r.clear(); r.render(s, k); }
}
export class Golge {
  readonly sahne = new THREE.Scene(); private A: Kat; private B: Kat; acik = true; /** yavaş cihazda daha seyrek tazelenir */ seyrek = false; cizim = 0;
  constructor(readonly boy: number) { this.A = new Kat(boy, ISIK.uGolgeMA, ISIK.uGolgeA); this.B = new Kat(boy, ISIK.uGolgeMB, ISIK.uGolgeB); this.sahne.matrixWorldAutoUpdate = true; }
  kirle(yalnizA = false) { this.A.kirli = true; if (!yalnizA) this.B.kirli = true; }
  /** once(yakın mı) her çizimden önce çağrılır (ayrıntı görünürlüğü) */
  guncelle(r: THREE.WebGLRenderer, odak: THREE.Vector3, uzaklik: number, t: number, once: (yakin: boolean) => void) {
    ISIK.uGolgeVar.value.set(this.acik && uzaklik < 2600 ? 1 : 0, this.acik && uzaklik < 16000 ? 1 : 0, 1 / this.boy, 1 / this.boy); if (!this.acik) return;
    const ya = THREE.MathUtils.clamp(uzaklik * 0.85, 230, 900), yb = THREE.MathUtils.clamp(uzaklik * 2.4, 1500, 9000), g = ISIK.uGunes.value;
    const gerek = (k: Kat, y: number, ara: number) => k.merkez.distanceTo(odak) > k.yari * (this.seyrek ? 0.34 : 0.22) || y / k.yari > 1.25 || y / k.yari < 0.72 || k.gunes.distanceTo(g) > 0.002 || (k.kirli && t - k.son > ara);
    const eski = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false;
    if (!this.cizim) { r.setRenderTarget(this.A.rt); r.clear(); r.setRenderTarget(this.B.rt); r.clear(); }
    if (uzaklik < 2600 && gerek(this.A, ya, this.seyrek ? 0.7 : 0.2)) { once(true); this.A.ciz(r, this.sahne, odak, ya * 1.08, t); this.cizim++; } else if (uzaklik < 16000 && gerek(this.B, yb, this.seyrek ? 2 : 0.8)) { once(false); this.B.ciz(r, this.sahne, odak, yb * 1.08, t); this.cizim++; }
    r.setRenderTarget(eski); r.autoClear = ac;
  }
  birak() { this.A.rt.dispose(); this.B.rt.dispose(); }
}

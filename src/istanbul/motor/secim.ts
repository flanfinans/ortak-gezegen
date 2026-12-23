/** Seçili semtin çevresinde araziye oturan beyaz ışıklı çizgi. Kalınlığı her uzaklıkta ekranda aynı görünür. */
import * as THREE from 'three';
import { ISIK, ISIK_GLSL } from './isik';
import type { Veri } from './veri';
import { sinirParcalari } from './sahip';
export class Secim {
  readonly ag: THREE.Mesh; private semt = -1; private t0 = -1; private u = { ...ISIK, uPx: { value: 0.001 }, uAc: { value: 0 } };
  constructor(readonly veri: Veri) {
    this.ag = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: true, uniforms: this.u,
      vertexShader: `in vec3 aN; uniform vec3 uKam; uniform float uPx; out vec3 vD; out vec2 vK; void main(){ float m=distance(uKam,position),w=clamp(m*uPx*5.,1.6,260.); vD=position+vec3(aN.x*w*aN.z,3.+m*.006,aN.y*w*aN.z); vK=vec2(aN.z,0.); gl_Position=projectionMatrix*viewMatrix*vec4(vD,1.); }`,
      fragmentShader: `${ISIK_GLSL} uniform float uAc; in vec3 vD; in vec2 vK; out vec4 o; void main(){ float e=abs(vK.x),ic=smoothstep(.52,.36,e),dis=smoothstep(1.,.45,e); vec3 c=mix(vec3(.02,.05,.08),vec3(1.25,1.22,1.12)*(1.+.12*sin(uSaat*3.)),ic); o=vec4(cikis(c).rgb,(ic*.97+dis*.42*(1.-ic))*uAc); }` }));
    this.ag.frustumCulled = false; this.ag.renderOrder = 45; this.ag.visible = false;
  }
  sec(semt: number) {
    if (semt === this.semt) return; this.semt = semt; this.ag.visible = semt >= 0; this.t0 = -1; if (semt < 0) return;
    const v = this.veri, P: number[] = [], N: number[] = [], I: number[] = [], h = (x: number, z: number) => { const e = 45; return Math.max(0, v.yukseklik(x, z), v.yukseklik(x + e, z) - 3, v.yukseklik(x - e, z) - 3, v.yukseklik(x, z + e) - 3, v.yukseklik(x, z - e) - 3); };
    for (const s of sinirParcalari(v)) { if (s.sol !== semt && s.sag !== semt) continue; const q: number[] = [];
      for (let i = 0; i * 2 < s.p.length; i++) { const x = s.p[i * 2], z = s.p[i * 2 + 1]; if (i) { const a = s.p[i * 2 - 2], b = s.p[i * 2 - 1], u = Math.hypot(x - a, z - b), m = Math.floor(u / 40); for (let k = 1; k <= m; k++) q.push(a + ((x - a) * k) / (m + 1), b + ((z - b) * k) / (m + 1)); if (u < 4 && i * 2 + 2 < s.p.length) continue; } q.push(x, z); }
      const n = q.length / 2; if (n < 2) continue; const t = P.length / 3;
      for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = q[b * 2] - q[a * 2], dz = q[b * 2 + 1] - q[a * 2 + 1], u = Math.hypot(dx, dz) || 1, y = h(q[i * 2], q[i * 2 + 1]); for (const e of [-1, 1]) { P.push(q[i * 2], y, q[i * 2 + 1]); N.push(-dz / u, dx / u, e); } if (i) { const c = t + i * 2; I.push(c - 2, c - 1, c + 1, c - 2, c + 1, c); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aN', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); this.ag.geometry.dispose(); this.ag.geometry = g;
  }
  guncelle(kam: THREE.PerspectiveCamera, boy: number, t: number) { if (!this.ag.visible) return; if (this.t0 < 0) this.t0 = t; this.u.uPx.value = (2 * Math.tan((kam.fov * Math.PI) / 360)) / Math.max(1, boy); this.u.uAc.value = Math.min(1, (t - this.t0) / 0.35); }
}

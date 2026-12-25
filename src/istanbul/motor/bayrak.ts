/**
 * Semt ve yapı bayrakları, suyu aşan geçişler. Bir semtin çoğunluğu kimdeyse ortadaki açık noktada onun bayrağı durur; sahip değişince eskisi iner,
 * yenisi yükselir. Direk şehre göre büyüktür ve uzakta ekranda belli bir boyun altına düşmez; tepeden bakınca kumaş kameraya döner.
 * Yerler: scripts/istanbul/bayraklar.mjs (cami, mezarlık, anıt, bina ve yol üstüne dikilmez).
 */
import * as THREE from 'three';
import { GECISLER, SEMTLER, SIMGELER, type Taraf } from '../../ortak/istanbul/kurallar';
import YER from '../simge/bayrak.json';
import { ISIK, ISIK_GLSL } from './isik';
import { BAYRAK_PARCA } from './sahip';
import type { Veri } from './veri';
/** Bayrak dikilebilen yapılar (semtlerden sonraki sıralar) */
const YAPI = SIMGELER.filter((s) => s.tur !== 'ibadet') as unknown as { id: string; x: number; z: number }[];
export type YapiYeri = (id: string) => { x: number; y: number; z: number } | null;
const N = SEMTLER.length, T = N + YAPI.length, INIS = 0.9, CIKIS = 2.6;
export class SemtBayraklari {
  readonly ag: THREE.Mesh; readonly gecis: THREE.Mesh; private yer = new Float32Array(T * 4); private hal = new Float32Array(T * 4); private hedef = new Uint8Array(T); private bY: THREE.InstancedBufferAttribute; private bH: THREE.InstancedBufferAttribute; private yukT = 9; private ilk = true; private ilkYapi = true; private gecHedef = 0;
  private u = { ...ISIK, uPx: { value: 0.001 }, uDalga: { value: 1 }, uTepe: { value: 0 } }; private ug = { uPx: { value: 0.001 }, uKam: ISIK.uKam, uAcik: { value: 0 } };
  /** yeni bayrak anında dikilsin (hareketi azalt) */ durgun = false;
  constructor(readonly veri: Veri, yapiYeri: YapiYeri) {
    const poz: number[] = [], ix: number[] = [], A = 16, B = 6; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) poz.push(i / A, j / B, 1); for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i; ix.push(a, a + 1, a + A + 2, a, a + A + 2, a + A + 1); }
    const b = poz.length / 3; for (let y = 0; y < 2; y++) for (let k = 0; k < 6; k++) poz.push(k, y, 0); for (let k = 0; k < 6; k++) { const c = (k + 1) % 6; ix.push(b + k, b + c, b + c + 6, b + k, b + c + 6, b + k + 6); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3)); g.setIndex(ix); g.instanceCount = T;
    for (let i = 0; i < N; i++) { const [x, z] = (YER as number[][])[i]; this.yer.set([x, 0, z, 1], i * 4); this.hal[i * 4 + 2] = (i * 0.618) % 1; }
    YAPI.forEach((q, k) => { const y = yapiYeri(q.id) ?? { x: q.x, y: veri.yukseklik(q.x, q.z), z: q.z }, i = N + k; this.yer.set([y.x, y.y, y.z, 0.82], i * 4); this.hal[i * 4 + 2] = (i * 0.618) % 1; });
    g.setAttribute('aB', (this.bY = new THREE.InstancedBufferAttribute(this.yer, 4))); g.setAttribute('aC', (this.bH = new THREE.InstancedBufferAttribute(this.hal, 4)));
    // aB: yer + büyüklük · aC: renk (0 yok, 1 altın, 2 kırmızı), açılma 0–1, evre
    this.ag = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `in vec4 aB,aC; uniform vec3 uKam; uniform float uSaat,uPx,uDalga,uTepe; uniform vec4 uRuzgar; out vec3 vD,vN; out vec2 vK; flat out ivec2 vS; void main(){
      int k=int(aC.x+.5); float m=distance(uKam,aB.xyz),ac=aC.y; vS=ivec2(k,int(position.z)); if(k==0||ac<=.002){ gl_Position=vec4(2.,2.,2.,1.); return; }
      vec3 B=vec3(50.,27.,18.); float ek=mix(17.,11.,smoothstep(12000.,40000.,m)),ol=clamp(m*uPx*ek/B.z,1.,70.)*aB.w,h=B.x*ol*mix(.05,1.,smoothstep(0.,.62,ac));
      vec3 sag=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),yuk=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),up=normalize(mix(vec3(0.,1.,0.),yuk,uTepe)),ru=normalize(mix(normalize(vec3(1.,0.,-.42)),sag,max(uTepe,.55*smoothstep(1500.,5000.,m)))),yn=normalize(cross(ru,up)); vec3 p,nn;
      if(position.z<.5){ float r=max(.42*ol,m*uPx*.7),a=position.x*1.0472; p=sag*cos(a)*r+up*position.y*(h+1.5*ol)+yn*sin(a)*r; nn=normalize(sag*cos(a)+yn*sin(a)); }
      else { float u=position.x,v=position.y,ge=smoothstep(.5,1.,ac),f=uSaat*2.6*uDalga+aC.z*40.-u*5.6+v*.7,g=.75+.9*uRuzgar.z; float sal=(g*sin(f)*.13*u+sin(f*1.7+1.3)*.04*u)*mix(.4,1.,1.-uTepe),eg=cos(f)*g*.7*u; p=ru*u*B.y*ge*ol+yn*sal*B.y*ge*ol+up*(h-(1.-v)*B.z*ol*mix(.2,1.,ge)-u*u*.10*B.z*ol); nn=normalize(yn+ru*eg*.45+up*.1); }
      vK=position.xy; vD=aB.xyz+p; vN=nn; gl_Position=projectionMatrix*viewMatrix*vec4(vD,1.); }`, fragmentShader: BAYRAK_PARCA })); this.ag.frustumCulled = false;
    // —— geçişler: köprü, tünel ve vapur bağlantıları; ince kesik çizgi
    const sira = new Map(SEMTLER.map((s, i) => [s.id, i])), P: number[] = [], Q: number[] = [], I: number[] = []; for (const [a, c] of GECISLER) { const [x0, z0] = (YER as number[][])[sira.get(a)!], [x1, z1] = (YER as number[][])[sira.get(c)!], L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L, t0 = P.length / 3, M = 20; for (let i = 0; i <= M; i++) { const t = i / M, e = Math.sin(t * Math.PI) * L * 0.07; for (const s of [-1, 1]) { P.push(x0 + (x1 - x0) * t + nx * e, 45, z0 + (z1 - z0) * t + nz * e); Q.push(nx * s, nz * s, t * L); } if (i) { const q = t0 + i * 2; I.push(q - 2, q - 1, q + 1, q - 2, q + 1, q); } } }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 3)); gg.setIndex(I);
    this.gecis = new THREE.Mesh(gg, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: false, uniforms: this.ug, vertexShader: `in vec3 aQ; uniform vec3 uKam; uniform float uPx; out float vL,vP; void main(){ float m=distance(uKam,position); vP=m*uPx; vL=aQ.z; gl_Position=projectionMatrix*viewMatrix*vec4(position+vec3(aQ.x,0.,aQ.y)*vP*1.1,1.); }`, fragmentShader: `in float vL,vP; uniform float uAcik; out vec4 o; void main(){ float d=fract(vL/(vP*11.)); if(d>.62) discard; o=vec4(vec3(1.,.98,.92),.9*uAcik); }` })); this.gecis.frustumCulled = false; this.gecis.renderOrder = 41; this.gecis.visible = false;
  }
  /** sahip: 1 Ferhat, 2 Volkan; ötekiler bayraksız · evler: ev semtleri (bayrağı biraz büyük) */
  sahiplik(sahip: ArrayLike<number>, evler: (number | undefined)[]) { for (let i = 0; i < N; i++) { this.hedef[i] = sahip[i] === 1 || sahip[i] === 2 ? sahip[i] : 0; this.yer[i * 4 + 3] = evler.includes(i) ? 1.32 : 1; if (this.ilk || this.durgun) { this.hal[i * 4] = this.hedef[i]; this.hal[i * 4 + 1] = this.hedef[i] ? 1 : 0; } } this.ilk = false; this.bY.needsUpdate = this.bH.needsUpdate = true; }
  /** Yapı bayrakları: Büyük Maç ya da seri kazanınca dikilir */
  yapilar(kim: Record<string, Taraf | null | undefined>) { YAPI.forEach((q, k) => { const i = N + k, h = kim[q.id] === 'ferhat' ? 1 : kim[q.id] === 'volkan' ? 2 : 0; this.hedef[i] = h; if (this.ilkYapi || this.durgun) { this.hal[i * 4] = h; this.hal[i * 4 + 1] = h ? 1 : 0; } }); this.ilkYapi = false; this.bH.needsUpdate = true; }
  gecisler(acik: boolean) { this.gecHedef = acik ? 1 : 0; }
  /** Bayrağın yeri: dünya konumu */
  konum(i: number) { return { x: this.yer[i * 4], y: this.yer[i * 4 + 1], z: this.yer[i * 4 + 2] }; }
  guncelle(kam: THREE.PerspectiveCamera, ekranBoy: number, dt: number) {
    const h = this.hal; let deg = false; for (let i = 0; i < T; i++) { const k = i * 4, he = this.hedef[i]; if (h[k] !== he) { if (h[k] && h[k + 1] > 0) h[k + 1] = Math.max(0, h[k + 1] - dt / INIS); else { h[k] = he; h[k + 1] = 0; } deg = true; } else if (he && h[k + 1] < 1) { h[k + 1] = Math.min(1, h[k + 1] + dt / CIKIS); deg = true; } } if (deg) this.bH.needsUpdate = true;
    if ((this.yukT += dt) > 0.7) { this.yukT = 0; let y2 = false; for (let i = 0; i < N; i++) { const y = Math.max(0, this.veri.yukseklik(this.yer[i * 4], this.yer[i * 4 + 2])) - 0.4; if (Math.abs(y - this.yer[i * 4 + 1]) > 0.05) { this.yer[i * 4 + 1] = y; y2 = true; } } if (y2) this.bY.needsUpdate = true; }
    const px = (2 * Math.tan((kam.fov * Math.PI) / 360)) / Math.max(1, ekranBoy), dik = Math.abs(kam.matrixWorld.elements[9]); this.u.uPx.value = this.ug.uPx.value = px; this.u.uDalga.value = this.durgun ? 0 : 1; const t = Math.min(1, Math.max(0, (dik - 0.78) / 0.2)); this.u.uTepe.value = t * t * (3 - 2 * t);
    const a = this.ug.uAcik; a.value += (this.gecHedef - a.value) * (1 - Math.exp(-dt * 5)); this.gecis.visible = a.value > 0.02;
  }
  birak() { for (const m of [this.ag, this.gecis]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }
}

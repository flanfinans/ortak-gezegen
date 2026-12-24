/** Yağmur ve kar: kameranın çevresinde dönüp duran tek çizim. İşlemcide hesap yok; uzakta ekranı kaplamasın diye seyrelir. */
import * as THREE from 'three';
import { HAVA, ISIK, ISIK_GLSL } from './isik';
import { rastgele } from './yardim';
const KUTU = 18;
export class Yagis {
  readonly ag: THREE.Mesh; private u = { ...ISIK, uKay: { value: new THREE.Vector3() }, uGuc: { value: 0 }, uKarO: { value: 0 }, uPiks: { value: 0.001 }, uOlc: { value: 1 } }; private son = new THREE.Vector3(1e9, 0, 0); private g: THREE.InstancedBufferGeometry; private dus = 0;
  constructor(readonly n: number) {
    const g = (this.g = new THREE.InstancedBufferGeometry()), r = rastgele(311); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = r(); g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = 0;
    this.ag = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: `in vec4 aR; uniform vec3 uKam,uKay; uniform vec4 uRuzgar; uniform float uSaat,uKarO,uPiks,uOlc; out vec2 vK; out float vA; flat out float vT; void main(){
        float kar=step(aR.w,uKarO),B=${KUTU}.; vec3 y=vec3(uRuzgar.x,0.,uRuzgar.y)*uRuzgar.z; float hz=mix(17.+aR.x*6.,1.5+aR.x*1.1,kar);
        vec3 p=aR.xyz*B-uKay; p.y-=uSaat*hz; p.xz+=y.xz*uSaat*mix(7.,2.2,kar); p.x+=kar*sin(uSaat*(.7+aR.y)+aR.z*40.)*.55; p.z+=kar*cos(uSaat*(.6+aR.x)+aR.y*40.)*.55;
        vec3 il=-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])*B*.46; p=mod(p-il,B)-B*.5+il; // kutu kameranın önüne kaydırılır, arkada tane harcanmaz
         vec3 c=p; float m=length(p); vec3 bk=normalize(-p); vec3 e=normalize(vec3(y.x*7.,-hz,y.z*7.)*-1.);
        vec3 d; if(kar>.5){ vec3 s=normalize(cross(vec3(0.,1.,0.),bk)),t=cross(bk,s); float r=max(.010+aR.y*.012,m*uPiks*.95); d=c+s*position.x*r+t*(position.y*2.-1.)*r; }
        else { vec3 s=normalize(cross(e,bk)); float w=max(.0024,m*uPiks*.6); d=c+s*position.x*w+e*position.y*(.34+aR.y*.30); }
        vK=vec2(position.x,position.y*2.-1.); vT=kar; vA=smoothstep(B*.92,B*.6,m)*smoothstep(1.3,2.6,m); gl_Position=projectionMatrix*viewMatrix*vec4(uKam+d*uOlc,1.); }`, // yakın kesme düzlemi uzaktayken taneler aynı ekran yerinde, düzlemin arkasında kalır
      fragmentShader: `${ISIK_GLSL} uniform float uGuc; in vec2 vK; in float vA; flat in float vT; out vec4 o; void main(){ float a=vT>.5?smoothstep(1.,.35,length(vK))*.86:(1.-abs(vK.x))*(1.-vK.y*vK.y)*.42; vec3 c=vT>.5?uGokUfuk*1.25+uGunesRenk*.10+.012:uGokUfuk*1.18+.010; o=vec4(cikis(c).rgb,a*vA*uGuc); }` }));
    this.ag.frustumCulled = false; this.ag.visible = false; this.ag.renderOrder = 80;
  }
  /** uz: kameranın odağa uzaklığı. Uzaktan bakarken kamera çok hızlı gider; taneler savrulmasın diye kayma payı azalır. */
  guncelle(k: THREE.PerspectiveCamera, uz: number, yk: number, h: number) {
    this.u.uOlc.value = Math.max(1, k.near / 1.3);
    const top = Math.min(1, HAVA.yagmur + HAVA.kar), p = k.position; if (this.son.x > 1e8) this.son.copy(p); const c = Math.min(1, 90 / uz), kay = this.u.uKay.value; for (const e of ['x', 'y', 'z'] as const) { kay[e] = (kay[e] + (p[e] - this.son[e]) * c) % KUTU; } this.son.copy(p);
    const gor = 1 - THREE.MathUtils.smoothstep(yk, 2600, 9000); this.u.uGuc.value = gor * Math.min(1, 0.35 + top); this.dus = Math.round(this.n * Math.sqrt(Math.min(1, top)) * (0.45 + 0.55 * gor)); this.g.instanceCount = this.dus; this.ag.visible = top > 0.01 && gor > 0.01; this.u.uKarO.value = top ? HAVA.kar / (HAVA.yagmur + HAVA.kar) : 0; this.u.uPiks.value = (2 * Math.tan(THREE.MathUtils.degToRad(k.fov / 2))) / Math.max(1, h);
  }
}

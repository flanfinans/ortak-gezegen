/** Süren şehir olaylarının haritadaki görüntüsü. Binaları örtmez; ışık huzmesi, boş köprü, duran trafik, kararan semt gibi okunur işaretler. */
import * as THREE from 'three';
import type { SehirOlayTuru } from '../../ortak/istanbul/kurallar';
import type { Canli } from './canli';
import { ISIK, ISIK_GLSL } from './isik';
import { rastgele } from './yardim';
export type OlayYeri = { tur: SehirOlayTuru; x: number; z: number; /** etkilenen semtlerin yerleri */ semtler: { x: number; z: number }[]; /** köprü olayında köprünün kimliği */ kopru?: string };
const HUZME = 6;
export class SehirOlaylari {
  readonly grup = new THREE.Group(); private huzme: THREE.Mesh; private balon: THREE.Mesh; private uH = { ...ISIK, uYerN: { value: [0, 1].map(() => new THREE.Vector4()) } }; private uB = { ...ISIK, uYerN: { value: new THREE.Vector4() } }; private kesintiHedef: THREE.Vector4[] = [];
  constructor(readonly canli: Canli, readonly yuk: (x: number, z: number) => number) {
    this.grup.matrixWorldAutoUpdate = false;
    // konser, festival, maç günü: gece ağır ağır salınan ışık huzmeleri
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(HUZME * 2 * 2); for (let i = 0; i < HUZME * 2; i++) { a[i * 2] = i % HUZME; a[i * 2 + 1] = Math.floor(i / HUZME); } g.setAttribute('aI', new THREE.InstancedBufferAttribute(a, 2)); g.instanceCount = HUZME * 2;
    this.huzme = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, uniforms: this.uH,
      vertexShader: `in vec2 aI; uniform vec4 uYerN[2]; uniform vec3 uKam; uniform float uSaat,uGece; out vec2 vK; flat out float vI; void main(){ vec4 y=uYerN[int(aI.y)]; if(y.w<=0.||uGece<.2){ gl_Position=vec4(2.,2.,2.,1.); return; } float a=aI.x/${HUZME}.*6.2832; vec3 t=y.xyz+vec3(cos(a),0.,sin(a))*34.; float eg=.34+.20*sin(uSaat*.23+aI.x*2.1),yo=a+.7*sin(uSaat*.17+aI.x*1.3); vec3 d=normalize(vec3(cos(yo)*eg,1.,sin(yo)*eg)); float boy=620.; vec3 p=t+d*boy*position.y; vec3 s=normalize(cross(d,normalize(uKam-p))); p+=s*position.x*mix(3.,46.,position.y); vK=position.xy; vI=aI.x; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `${ISIK_GLSL} in vec2 vK; flat in float vI; out vec4 o; void main(){ float e=1.-vK.x*vK.x; float a=e*e*exp(-vK.y*2.6)*smoothstep(1.,.75,vK.y)*smoothstep(.2,1.,uGece)*.62; vec3 c=mod(vI,3.)<.5?vec3(1.,.86,.62):mod(vI,3.)<1.5?vec3(.72,.86,1.):vec3(1.,.70,.74); o=vec4(c*a,1.); }` })); this.huzme.frustumCulled = false; this.huzme.renderOrder = 62; this.huzme.visible = false;
    // sıra dışı olay ve gündüz festivali: göğe bırakılmış fener biçimli balonlar
    const N = 34, b = new THREE.SphereGeometry(1, 14, 10), bg = new THREE.InstancedBufferGeometry(); bg.setAttribute('position', b.getAttribute('position')); bg.setAttribute('normal', b.getAttribute('normal')); bg.setIndex(b.getIndex()); const r = rastgele(19), q = new Float32Array(N * 4); for (let i = 0; i < q.length; i++) q[i] = r(); bg.setAttribute('aR', new THREE.InstancedBufferAttribute(q, 4)); bg.instanceCount = N;
    this.balon = new THREE.Mesh(bg, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.uB, vertexShader: `in vec4 aR; uniform vec4 uYerN,uRuzgar; uniform float uSaat; out vec3 vD,vN; out float vY; flat out float vR; void main(){ float t=fract(aR.w+uSaat*(.006+.004*aR.y)),yu=t*330.; vec2 s=(aR.xz-.5)*230.+uRuzgar.xy*uRuzgar.z*t*300.+vec2(sin(uSaat*.21+aR.x*30.),cos(uSaat*.18+aR.z*30.))*9.; float ol=(3.4+aR.y*2.2)*smoothstep(0.,.06,t)*smoothstep(1.,.88,t); vec3 p=position*vec3(1.,1.22,1.); p.xz*=mix(.72,1.,smoothstep(-1.1,.2,position.y)); vD=uYerN.xyz+vec3(s.x,18.+yu,s.y)+p*ol; vN=normal; vY=position.y; vR=aR.x; gl_Position=projectionMatrix*viewMatrix*vec4(vD,1.); }`,
      fragmentShader: `${ISIK_GLSL} in vec3 vD,vN; in float vY; flat in float vR; out vec4 o; void main(){ vec3 n=normalize(vN),V=normalize(uKam-vD),a=vR<.34?vec3(.80,.32,.16):vR<.67?vec3(.86,.62,.20):vec3(.86,.82,.74); a*=.90+.10*step(.0,sin(atan(vN.z,vN.x)*8.)); vec3 c=isikla(a,n,V,.8,.03,1.,1.)+a*vec3(1.,.72,.42)*uGece*(1.6-.7*vY); o=cikis(pus(c,vD)); }` })); this.balon.frustumCulled = false; this.balon.visible = false;
    this.grup.add(this.huzme, this.balon);
  }
  koy(l: OlayYeri[]) {
    const c = this.canli, sahne = l.filter((o) => o.tur === 'konser' || o.tur === 'festival' || o.tur === 'mac-gunu').slice(0, 2), bal = l.find((o) => o.tur === 'festival' || o.tur === 'sira-disi');
    c.kapaliKopru = new Set(l.flatMap((o) => (o.tur === 'kopru' && o.kopru ? [o.kopru] : []))); c.tikanik = l.flatMap((o) => (o.tur === 'trafik' ? o.semtler.map((s) => ({ x: s.x, z: s.z, r: 1700 })) : [])); c.bogazDurum = l.some((o) => o.tur === 'tanker') ? 'ariza' : l.some((o) => o.tur === 'bogaz') ? 'kapali' : '';
    this.uH.uYerN.value.forEach((v, i) => { const o = sahne[i]; if (o) v.set(o.x, Math.max(0, this.yuk(o.x, o.z)) + 4, o.z, 1); else v.w = 0; }); this.huzme.visible = sahne.length > 0;
    if (bal) this.uB.uYerN.value.set(bal.x, Math.max(0, this.yuk(bal.x, bal.z)), bal.z, 1); this.balon.visible = !!bal;
    const k = l.filter((o) => o.tur === 'elektrik').flatMap((o) => o.semtler).slice(0, 4); this.kesintiHedef = k.map((s) => new THREE.Vector4(s.x, s.z, 1050, 1)); k.forEach((s, i) => { const v = ISIK.uKesinti.value[i]; if (v.x !== s.x || v.y !== s.z) v.set(s.x, s.z, 1050, 0); });
  }
  guncelle(_t: number, dt: number) { ISIK.uKesinti.value.forEach((v, i) => { const h = this.kesintiHedef[i] ? 1 : 0; v.w += (h - v.w) * (1 - Math.exp(-dt * 0.8)); if (v.w < 0.003) v.w = 0; }); }
}

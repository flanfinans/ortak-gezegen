/** Kazanma anı: semtin üstünde patlayıp süzülen parlak kâğıt parçaları; gece kendi ışığıyla havai fişek gibi görünür. Tek çizim, işlemcide hesap yok. */
import * as THREE from 'three';
import { ISIK, ISIK_GLSL } from './isik';
import { SAHIP_GLSL } from './sahip';
import { rastgele } from './yardim';
const N = 1500, SURE = 7.5;
export class Senlik {
  readonly ag: THREE.Mesh; private t0 = -99; private u = { ...ISIK, uYerN: { value: new THREE.Vector3() }, uT: { value: 0 }, uEn: { value: 160 }, uKimin: { value: 1 } };
  constructor() {
    const g = new THREE.InstancedBufferGeometry(), r = rastgele(77); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const a = new Float32Array(N * 4), b = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const p = i % 9, u = r() * 2 - 1, f = r() * 6.2832, s = Math.sqrt(1 - u * u), v = 0.55 + r() * 0.45; a.set([Math.cos(f) * s * v, u * v, Math.sin(f) * s * v, p], i * 4); b.set([r(), r(), r(), r()], i * 4); }
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = N;
    this.ag = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: `in vec4 aA,aB; uniform vec3 uYerN,uKam; uniform float uT,uEn; out vec3 vD; out vec3 vN; out vec4 vR; out float vA; void main(){ float p=aA.w,bas=.15+p*.42+step(4.5,p)*.25,t=uT-bas; if(t<0.||t>4.6){ gl_Position=vec4(2.,2.,2.,1.); return; }
        float ac=p*2.4+.7,yr=uEn*(.25+.75*fract(p*.618)); vec3 m=uYerN+vec3(cos(ac)*yr,uEn*(.55+.4*fract(p*.37)),sin(ac)*yr); float yay=(1.-exp(-t*3.2))*uEn*.42; vec3 c=m+aA.xyz*yay; c.y-=t*t*uEn*.012+t*uEn*.035; c.xz+=vec2(sin(t*2.+aB.x*6.3),cos(t*1.7+aB.y*6.3))*uEn*.012*t;
        float bo=uEn*(.0065+.006*aB.z); float a1=t*(3.+5.*aB.x)+aB.y*6.3,a2=t*(2.+4.*aB.y)+aB.x*6.3; vec3 x=vec3(cos(a1),0.,sin(a1)),y=normalize(vec3(sin(a2)*-sin(a1),cos(a2),sin(a2)*cos(a1))); vD=c+(x*position.x*.55+y*position.y)*bo; vN=cross(x,y); vR=aB; vA=smoothstep(4.6,3.2,t)*smoothstep(0.,.05,t); gl_Position=projectionMatrix*viewMatrix*vec4(vD,1.); }`,
      fragmentShader: `${ISIK_GLSL} ${SAHIP_GLSL} uniform float uKimin; in vec3 vD,vN; in vec4 vR; in float vA; out vec4 o; void main(){ vec3 n=normalize(vN),v=normalize(uKam-vD); if(dot(n,v)<0.) n=-n; vec3 k=uKimin<1.5?ALTIN:KIRMIZI,a=vR.w<.62?k:vR.w<.86?vec3(.92,.88,.78):mix(k,vec3(1.,.8,.55),.5); float pr=pow(max(dot(reflect(-uGunes,n),v),0.),12.); vec3 c=a*(gokAydinlik(n)*.8+uGunesRenk*(max(dot(n,uGunes),0.)*.3+.06))+uGunesRenk*pr*.5+a*uGece*2.2; o=cikis(c); o.a=vA; }` }));
    this.ag.frustumCulled = false; this.ag.visible = false; this.ag.renderOrder = 50;
  }
  basla(x: number, y: number, z: number, kimin: 1 | 2, en: number, t: number) { this.u.uYerN.value.set(x, y, z); this.u.uEn.value = en; this.u.uKimin.value = kimin; this.t0 = t; }
  guncelle(t: number) { const g = t - this.t0; this.ag.visible = g >= 0 && g < SURE + 3; this.u.uT.value = g; }
}

/** Deniz, göl yüzeyi ve gökyüzü. Su sakin ve yavaş akar; parıltı uzakta yumuşar (yanıp sönme olmasın). */
import * as THREE from 'three';
import { ISIK, ISIK_GLSL } from './isik';
import { rastgele } from './yardim';
/** Döşenebilir dalga normali (RG eğim, B yükseklik, A köpük gürültüsü) */
export function dalgaDokusu(n = 256) {
  const h = new Float32Array(n * n), r = rastgele(41), dal: [number, number, number, number][] = []; for (let i = 0; i < 46; i++) { const kx = Math.round((r() - 0.5) * 26), kz = Math.round((r() - 0.5) * 26) || 1, k = Math.hypot(kx, kz); if (k < 2) continue; dal.push([kx, kz, r() * 6.283, 1 / k ** 1.15]); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let v = 0; for (const [a, b, f, g] of dal) v += Math.sin(((a * i + b * j) / n) * 6.283 + f) * g; h[j * n + i] = v; }
  const g = new Float32Array(n * n), G = 16, gr = Array.from({ length: G * G }, () => r()); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let v = 0, a = 0.5; for (let o = 1; o <= 4; o *= 2) { const x = (i / n) * G * o, y = (j / n) * G * o, X = Math.floor(x), Y = Math.floor(y), u = x - X, w = y - Y, su = u * u * (3 - 2 * u), sw = w * w * (3 - 2 * w), q = (p: number, s: number) => gr[(((s % G) + G) % G) * G + (((p % G) + G) % G)]; v += a * ((q(X, Y) * (1 - su) + q(X + 1, Y) * su) * (1 - sw) + (q(X, Y + 1) * (1 - su) + q(X + 1, Y + 1) * su) * sw); a *= 0.5; } g[j * n + i] = v; }
  const d = new Uint8Array(n * n * 4), en = 1.9; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, a = h[j * n + ((i + 1) % n)] - h[j * n + ((i + n - 1) % n)], b = h[((j + 1) % n) * n + i] - h[((j + n - 1) % n) * n + i]; d[k * 4] = 128 + Math.max(-1, Math.min(1, a * en)) * 127; d[k * 4 + 1] = 128 + Math.max(-1, Math.min(1, b * en)) * 127; d[k * 4 + 2] = 128 + Math.max(-1, Math.min(1, h[k] * 0.3)) * 127; d[k * 4 + 3] = Math.min(255, g[k] * 270); }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}
/** Bulut örtüsü gürültüsü (gölge ve gök için), döşenebilir */
export function bulutDokusu(n = 256) { const r = rastgele(9), G = 8, gr = Array.from({ length: 64 * 64 }, () => r()), d = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let v = 0, a = 0.52, m = G; for (let o = 0; o < 5; o++, m *= 2, a *= 0.52) { const x = (i / n) * m, y = (j / n) * m, X = Math.floor(x), Y = Math.floor(y), u = x - X, w = y - Y, su = u * u * (3 - 2 * u), sw = w * w * (3 - 2 * w), mm = Math.min(m, 64), q = (p: number, s: number) => gr[(((s % mm) + mm) % mm) * 64 + (((p % mm) + mm) % mm)]; v += a * ((q(X, Y) * (1 - su) + q(X + 1, Y) * su) * (1 - sw) + (q(X, Y + 1) * (1 - su) + q(X + 1, Y + 1) * su) * sw); } const k = (j * n + i) * 4; d[k] = d[k + 1] = d[k + 2] = Math.min(255, v * 255); d[k + 3] = 255; } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
export const SU_U = { uDalga: { value: null as THREE.Texture | null }, uYansima: { value: null as THREE.Texture | null }, uYansimaVar: { value: 0 }, uYansimaM: { value: new THREE.Matrix4() } };
export const SU_GLSL = /* glsl */ `
uniform sampler2D uDalga,uYansima; uniform float uYansimaVar; uniform mat4 uYansimaM;
/** sig: 0 açık deniz … 1 kıyı; ic: iç su (göl, havuz) */
vec3 suRengi(vec3 p,float sig,float ic,float g){
  vec3 d=uKam-p; float m=length(d); vec3 v=d/m; vec2 q=p.xz; float t=uSaat; float gx=fwidth(q.x)+fwidth(q.y);
  vec4 a=texture(uDalga,q/61.+vec2(.011,.007)*t),b=texture(uDalga,mat2(.79,-.61,.61,.79)*q/23.+vec2(-.013,.017)*t),c=texture(uDalga,mat2(.39,.92,-.92,.39)*q/8.3+vec2(.03,-.021)*t),e=texture(uDalga,q/410.+vec2(.0016,.0021)*t),f=texture(uDalga,q.yx/1900.-vec2(.0004,.0003)*t);
  float yk=exp(-gx*.9),o1=exp(-gx*.09); vec2 s=((a.xy-.5)*.075*mix(.35,1.,o1)+(b.xy-.5)*.075*mix(.12,1.,exp(-gx*.28))+(c.xy-.5)*.07*yk+(e.xy-.5)*.03)*mix(1.,.35,ic); float duz=(f.z*.6+e.z*.4); s*=mix(.7,1.75,smoothstep(.35,.7,duz))*(.86+.95*uRuzgar.z);
  vec3 n=normalize(vec3(-s.x*2.,1.,-s.y*2.)); float nv=max(dot(n,v),.03); float F=.035+.965*pow(1.-nv,3.9); F=min(F,.88);
  vec3 r=reflect(-v,n); r.y=abs(r.y)+.015; vec3 gk=gokRengi(normalize(r));
  if(uYansimaVar>.01){ vec4 k=uYansimaM*vec4(p,1.); vec2 u=k.xy/k.w+s*vec2(.55,1.25)*clamp(260./m,.16,1.); vec4 y=texture(uYansima,clamp(u,.002,.998),1.); y.rgb=dogrusal(clamp(y.rgb/max(y.a,.02),0.,1.))/uPoz; float ya=min(1.,y.a)*uYansimaVar*smoothstep(2.5,.8,p.y); gk=mix(gk,y.rgb*.94,ya); F=mix(F,min(.92,F*1.45+.07),ya); }
  vec3 derin=mix(vec3(.008,.050,.086),vec3(.012,.070,.100),duz),kiyi=vec3(.045,.200,.205); vec3 govde=mix(derin,kiyi,sig*.8)*(1.-ic*.25); float gl=mix(.55,1.,g); vec3 aydin=uGunesRenk*max(uGunes.y,0.)*.30*gl+gokAydinlik(vec3(0,1,0))*.75;
  vec3 x=govde*aydin*1.25; x+=govde*uGunesRenk*pow(max(dot(-v,uGunes)*.5+.5,0.),3.)*.12*gl;
  vec3 h=normalize(uGunes+v); float nh=max(dot(n,h),0.); float pr=mix(1400.,120.,smoothstep(.2,14.,gx)); float par=pow(nh,pr)*(pr+8.)*.018; // güneş parıltısı
  vec3 y=mix(x,gk,F)+uGunesRenk*min(par,2.2)*F*mix(2.6,.75,smoothstep(.75,.3,uGunes.y))*g; return y; }
`;
export class Su {
  readonly deniz: THREE.Mesh; readonly gok: THREE.Mesh; readonly gokU = { uBulutR: { value: 0 }, uYildiz: { value: 0 } };
  constructor(kiyiU: Record<string, THREE.IUniform>) {
    const halka = [0, 60, 200, 600, 1600, 4000, 9000, 20000, 45000, 100000, 220000, 420000], N = 72, p: number[] = [0, 0, 0], ix: number[] = []; for (let h = 1; h < halka.length; h++) for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; p.push(Math.cos(a) * halka[h], 0, Math.sin(a) * halka[h]); } for (let i = 0; i < N; i++) ix.push(0, 1 + ((i + 1) % N), 1 + i); for (let h = 1; h < halka.length - 1; h++) for (let i = 0; i < N; i++) { const a = 1 + (h - 1) * N + i, b = 1 + (h - 1) * N + ((i + 1) % N), c = a + N, d = b + N; ix.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    this.deniz = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...ISIK, ...SU_U, ...kiyiU }, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 60, /* deniz düzeyindeki göller uzaktan çizgilenmesin */ vertexShader: `out vec3 vD; void main(){ vec4 d=modelMatrix*vec4(position,1.); vD=d.xyz; gl_Position=projectionMatrix*viewMatrix*d; }`,
      fragmentShader: `${ISIK_GLSL}${SU_GLSL} uniform sampler2D uGenelV; uniform vec4 uDunya; in vec3 vD; out vec4 o; void main(){ vec2 u=(vD.xz-uDunya.xy)*uDunya.zw; vec2 e=abs(u-.5); float ic=step(max(e.x,e.y),.5); float k=mix(0.,texture(uGenelV,u).r,ic); float uz=(k-.502)*510.*2.; float sig=ic*smoothstep(-190.,-6.,uz); float g=golge(vD,vec3(0,1,0))*bulutGolge(vD); vec3 c=suRengi(vD,sig,0.,g);
        float kp=texture(uDalga,vD.xz/19.+vec2(.01,.006)*uSaat).a; float kf=ic*smoothstep(-16.,-2.,uz)*smoothstep(.50,.85,kp)*.09*exp(-length(uKam-vD)/2600.); { float gz=fwidth(vD.x)+fwidth(vD.z),kb=texture(uDalga,mat2(.8,-.6,.6,.8)*vD.xz/47.+uRuzgar.xy*uSaat*-.03).a*texture(uDalga,vD.xz/11.-uRuzgar.xy*uSaat*.05).a; kf+=smoothstep(.40,.62,kb)*smoothstep(.45,.95,uRuzgar.z)*.55*exp(-gz*.55)*exp(-length(uKam-vD)/3600.); } c+=kf*(uGunesRenk*.2*g+gokAydinlik(vec3(0,1,0))*.4); o=cikis(pus(c,vD)); }` }));
    this.deniz.frustumCulled = false; this.deniz.renderOrder = 50;
    this.gok = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...ISIK, ...this.gokU }, side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth, vertexShader: `out vec3 vV; void main(){ vV=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }`,
      fragmentShader: `${ISIK_GLSL} in vec3 vV; out vec4 o; void main(){ vec3 v=normalize(vV); vec3 c=gokRengi(v); float s=dot(v,uGunes);
        if(v.y>.0){ vec2 u=v.xz/(v.y+.13)*.16+vec2(uSaat*.00018,uSaat*.00007); float n=texture(uBulut,u).r*.62+texture(uBulut,u*2.7+.31).r*.38; float n2=texture(uBulut,u+uGunes.xz*.012).r*.62+texture(uBulut,(u+uGunes.xz*.012)*2.7+.31).r*.38; float k=smoothstep(mix(.66,.20,uHava.x),mix(.84,.44,uHava.x),n)*smoothstep(.02,.22,v.y); float is=clamp(.62+(n-n2)*5.,0.,1.); vec3 b=mix(uGokUfuk*.82+uGokUst*.12,uGunesRenk*.27+uGokUfuk*.55,is)*(1.-uGece*.35); b=mix(b,mix(uGokUfuk*.74,uGokUfuk*1.12,smoothstep(.34,.66,n+(n-n2)*2.)),uHava.w); c=mix(c,b,k*mix(.82,.96,uHava.w)); }
        c=mix(c,uPusRenk+uGunesPus*pow(max(s,0.),5.)*.6,(1.-smoothstep(-.01,.13,v.y))*.55);
        float d=smoothstep(.99985,.99993,s)*(1.-uHava.w); c+=uGunesRenk*d*(uGece>.8?2.:9.)*(1.-smoothstep(.5,.9,texture(uBulut,v.xz/(v.y+.13)*.16).r));
        if(uGece>.6&&v.y>.03){ vec3 q=v*190.; vec3 i=floor(q); float h=karma(i.xy+i.z*37.); vec3 f=fract(q)-.5; float y=step(.9965,h)*smoothstep(.22,.0,length(f)); c+=vec3(.9,.95,1.)*y*(uGece-.6)*1.6*smoothstep(.03,.3,v.y)*(1.-uHava.w)*(1.-uHava.x*.6); }
        o=cikis(c); }` })); this.gok.frustumCulled = false; this.gok.renderOrder = 60;
  }
  guncelle(k: THREE.Vector3) { this.deniz.position.set(Math.round(k.x / 50) * 50, 0, Math.round(k.z / 50) * 50); this.deniz.updateMatrixWorld(); }
}

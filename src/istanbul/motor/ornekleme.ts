/**
 * Zamansal örnekleme: piksel oranı 1 olan büyük ekranda pencere, korkuluk ve kablo gibi bir pikselden küçük parçalar kamera oynarken yanıp söner.
 * Her kare kamera yarım pikselden az kaydırılarak çizilir; önceki karelerin birikimi derinlikten bulunan eski yerinden okunup yeni kareyle karışır.
 * Böylece piksel başına 4 yerine onlarca örnek düşer, ayrıntı kaybolmaz (bulanıklaştırma değil, daha çok örnek). Hareket edenler (araç, dalga, yaprak)
 * komşu renklerin dışına çıkan geçmiş kırpılarak iz bırakmadan çizilir.
 */
import * as THREE from 'three';
import { ISIK } from './isik';
const HALTON = Array.from({ length: 16 }, (_, i) => { const h = (n: number, b: number) => { let f = 1, r = 0; while (n > 0) { f /= b; r += f * (n % b); n = Math.floor(n / b); } return r; }; return [h(i + 1, 2) - 0.5, h(i + 1, 3) - 0.5]; });
const KOSE = `out vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
const BIRLESTIR = /* glsl */ `precision highp float; precision highp sampler2D;
uniform sampler2D uSimdi,uDerin,uGecmis; uniform mat4 uGeri; uniform vec4 uPx; uniform vec2 uKay; uniform float uVar,uPay; uniform vec4 uAyar; in vec2 vU; out vec4 o;
vec3 yc(vec3 c){ return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25))); }
vec3 cy(vec3 c){ return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z); }
/** Keskin (Catmull-Rom) okuma: geçmiş her karede yeniden örneklenirken bulanıklaşmasın */
vec3 gecmis(vec2 u){ vec2 p=u*uPx.xy,m=floor(p-.5)+.5,f=p-m,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2; vec2 a=(m-1.)*uPx.zw,b=(m+w2/w)*uPx.zw,c=(m+2.)*uPx.zw;
  vec4 t=vec4(texture(uGecmis,vec2(b.x,a.y)).rgb,1.)*(w.x*w0.y)+vec4(texture(uGecmis,vec2(a.x,b.y)).rgb,1.)*(w0.x*w.y)+vec4(texture(uGecmis,b).rgb,1.)*(w.x*w.y)+vec4(texture(uGecmis,vec2(c.x,b.y)).rgb,1.)*(w3.x*w.y)+vec4(texture(uGecmis,vec2(b.x,c.y)).rgb,1.)*(w.x*w3.y); return max(t.rgb/t.a,0.); }
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy),s=ivec2(uPx.xy)-1; vec3 m1=vec3(0.),m2=vec3(0.),en=vec3(9.),cok=vec3(-9.),c=vec3(0.),top=vec3(0.); float tw=0.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec3 q=yc(texelFetch(uSimdi,clamp(p+ivec2(i,j),ivec2(0),s),0).rgb); m1+=q; m2+=q*q; en=min(en,q); cok=max(cok,q); vec2 d=vec2(i,j)-uKay; float w=exp(-uAyar.w*dot(d,d)); top+=q*w; tw+=w; if(i==0&&j==0) c=q; }
  if(uPay>0.){ o=vec4(mix(texelFetch(uGecmis,p,0).rgb,cy(c),uPay),1.); return; }
  c=top/tw; vec2 u=gl_FragCoord.xy*uPx.zw,yer=vec2(0.); float z=texelFetch(uDerin,p,0).r; // en yakın komşunun hareketi: kenarlar arka planla sürüklenmez
  for(int k=0;k<4;k++){ ivec2 d=ivec2((k&1)*2-1,(k>>1)*2-1); float q=texelFetch(uDerin,clamp(p+d,ivec2(0),s),0).r; if(q<z){ z=q; yer=vec2(d); } }
  vec2 k=u+yer*uPx.zw; vec4 h=uGeri*vec4(vec3(k,z)*2.-1.,1.); vec2 e=u+(h.xy/h.w*.5+.5)-k;
  if(uVar<.5||h.w<=0.||any(lessThan(e,vec2(0.)))||any(greaterThan(e,vec2(1.)))){ o=vec4(cy(c),1.); return; }
  m1/=9.; m2=sqrt(max(m2/9.-m1*m1,0.)); vec3 g=yc(gecmis(e)),a=max(en,m1-m2*uAyar.x),b=min(cok,m1+m2*uAyar.x),or=(a+b)*.5,ya=(b-a)*.5+1e-4,d=g-or,r=abs(d/ya); float t=max(r.x,max(r.y,r.z)); if(t>1.) g=or+d/t;
  float hiz=length((e-u)*uPx.xy),pay=mix(uAyar.y,uAyar.z,smoothstep(.02,.4,hiz)); o=vec4(cy(mix(g,c,pay)),1.); }`;
const GOSTER = /* glsl */ `precision highp float; precision highp sampler2D; uniform sampler2D uSimdi; uniform float uKeskin; out vec4 o;
float karma(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){ ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(uSimdi,0)-1; vec3 c=texelFetch(uSimdi,p,0).rgb,a=texelFetch(uSimdi,clamp(p+ivec2(1,0),ivec2(0),s),0).rgb,b=texelFetch(uSimdi,clamp(p-ivec2(1,0),ivec2(0),s),0).rgb,d=texelFetch(uSimdi,clamp(p+ivec2(0,1),ivec2(0),s),0).rgb,e=texelFetch(uSimdi,clamp(p-ivec2(0,1),ivec2(0),s),0).rgb;
  vec3 en=min(c,min(min(a,b),min(d,e))),cok=max(c,max(max(a,b),max(d,e))),k=c+(c*4.-a-b-d-e)*uKeskin; o=vec4(clamp(k,en,cok)+(karma(gl_FragCoord.xy)-.5)/255.,1.); }`;
export class Ornekleme {
  private sahneRT: THREE.WebGLRenderTarget | null = null; private g: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] | null = null; private sira = 0; private no = 0; private var_ = false; keskin = 0.25; /** kırpma genişliği (sapma), yeni karenin payı (yavaş, hızlı), süzgeç darlığı */ readonly ayar = new THREE.Vector4(1, 0.06, 0.14, 4); private eski = new THREE.Matrix4(); private vp = new THREE.Matrix4(); private gecici = new THREE.Matrix4();
  private kam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private s = new THREE.Scene(); private ag: THREE.Mesh; private mB: THREE.ShaderMaterial; private mG: THREE.ShaderMaterial;
  /** 0'dan büyükse: bu kadar kareyi durağan toplayıp ideal görüntüyü üretir (yalnız ölçüm için) */ ideal = 0;
  constructor(/** MSAA örneği */ public ornek = 0) {
    const u = { uSimdi: { value: null }, uDerin: { value: null }, uGecmis: { value: null }, uGeri: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector4() }, uKay: { value: new THREE.Vector2() }, uVar: { value: 0 }, uPay: { value: 0 }, uAyar: { value: this.ayar } }, mk = (f: string, un: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: KOSE, fragmentShader: f, uniforms: un, depthTest: false, depthWrite: false });
    this.mB = mk(BIRLESTIR, u); this.mG = mk(GOSTER, { uSimdi: { value: null }, uKeskin: { value: 0.09 } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.ag = new THREE.Mesh(g, this.mB); this.ag.frustumCulled = false; this.s.add(this.ag); this.s.matrixWorldAutoUpdate = false;
  }
  private kur(w: number, h: number) {
    this.birak(false); const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; this.sahneRT = new THREE.WebGLRenderTarget(w, h, { samples: this.ornek, depthTexture: d, depthBuffer: true, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const mk = () => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.g = [mk(), mk()]; this.var_ = false; (this.mB.uniforms.uPx.value as THREE.Vector4).set(w, h, 1 / w, 1 / h);
  }
  /** Kamera sıçradı: birikim geçersiz */
  unut() { this.var_ = false; }
  ciz(r: THREE.WebGLRenderer, sahne: THREE.Scene, k: THREE.PerspectiveCamera) {
    if (this.ideal) { this.var_ = false; for (let i = 0; i < this.ideal; i++) { this.mB.uniforms.uPay.value = 1 / (i + 1); this.adim(r, sahne, k, i === this.ideal - 1); } this.mB.uniforms.uPay.value = 0; this.var_ = false; } else this.adim(r, sahne, k, true);
  }
  private adim(r: THREE.WebGLRenderer, sahne: THREE.Scene, k: THREE.PerspectiveCamera, goster: boolean) {
    const b = r.getDrawingBufferSize(new THREE.Vector2()); if (!this.sahneRT || this.sahneRT.width !== b.x || this.sahneRT.height !== b.y) this.kur(b.x, b.y); const S = this.sahneRT!, G = this.g!, u = this.mB.uniforms, [jx, jy] = HALTON[this.no++ % HALTON.length], P = k.projectionMatrix, p8 = P.elements[8], p9 = P.elements[9];
    ISIK.uOrnek.value.x = this.ornek ? 0 : 1; ISIK.uOrnek.value.y = this.no % 64; this.vp.multiplyMatrices(P, k.matrixWorldInverse); (u.uGeri.value as THREE.Matrix4).multiplyMatrices(this.eski, this.gecici.copy(this.vp).invert()); this.eski.copy(this.vp);
    // görüntü (jx, jy) piksel kadar kayar: ndc = −P8 eklenir
    P.elements[8] = p8 - (jx * 2) / b.x; P.elements[9] = p9 - (jy * 2) / b.y; k.projectionMatrixInverse.copy(P).invert(); r.setRenderTarget(S); r.clear(); r.render(sahne, k); P.elements[8] = p8; P.elements[9] = p9; k.projectionMatrixInverse.copy(P).invert();
    const yeni = G[this.sira ^= 1], es = G[this.sira ^ 1]; u.uSimdi.value = S.texture; u.uDerin.value = S.depthTexture; u.uGecmis.value = es.texture; (u.uKay.value as THREE.Vector2).set(jx, jy); u.uVar.value = this.var_ ? 1 : 0; const ac = r.autoClear; r.autoClear = false; this.ag.material = this.mB; r.setRenderTarget(yeni); r.render(this.s, this.kam); if (goster) { this.ag.material = this.mG; this.mG.uniforms.uSimdi.value = yeni.texture; this.mG.uniforms.uKeskin.value = this.ideal ? 0 : this.keskin; r.setRenderTarget(null); r.render(this.s, this.kam); } r.autoClear = ac; this.var_ = true;
  }
  birak(hepsi = true) { this.sahneRT?.depthTexture?.dispose(); this.sahneRT?.dispose(); this.g?.forEach((q) => q.dispose()); this.sahneRT = null; this.g = null; if (hepsi) { this.mB.dispose(); this.mG.dispose(); this.ag.geometry.dispose(); } }
}

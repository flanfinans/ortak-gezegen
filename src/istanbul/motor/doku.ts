/**
 * Yakın zeminin canlı dokusu (iç içe üç kare): yol, kaldırım, şerit çizgisi, park, bina dibi gölgesi, semt sınırı ve sokak ışığı
 * düz zemine değil bu dokulara çizilir, arazi bunları okur. Yol kenarı uzaklık olarak saklanır; bu yüzden ne kadar yaklaşılırsa yaklaşılsın keskin kalır.
 *  A: R yol kenarına uzaklık, G şerit çizgisi, B semt sınırına uzaklık, A bina dibi gölgesi   (en büyük değer karışımı)
 *  B: RGB alan rengi (alfa ile çarpılı), A örtme     C: RGB sokak lambası ışığı (toplamalı)
 */
import { SAHIP_U, sinirParcalari } from './sahip';
import * as THREE from 'three';
import { S, type Paket, type Veri } from './veri';
export const KATLAR = [420, 1680, 6400], MENZIL = 8;
const DUZ = /* glsl */ `precision highp float; uniform vec4 uKutu; vec4 yer(vec2 p){ return vec4((p-uKutu.xy)*uKutu.z*2.-1.,0.,1.); }`;
const enBuyuk = { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, side: THREE.DoubleSide, glslVersion: THREE.GLSL3 } as const;
const dortgen = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; })();
/** Ortak birim dörtgen üstüne örnek verisi takar (x: 0–1 boyunca, y: ±1 yanlara) */
export function orneklem(n: number, ekle: (g: THREE.InstancedBufferGeometry) => void) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', dortgen.getAttribute('position')); g.setIndex(dortgen.index); g.instanceCount = n; ekle(g); return g; }
const ALAN_RENK: Record<number, [number, number, number]> = { 1: [20, 90, 255], 2: [222, 204, 160], 3: [70, 88, 50], 4: [62, 78, 50], 5: [104, 138, 66], 6: [88, 110, 66], 7: [84, 146, 66], 8: [116, 128, 76], 9: [118, 128, 78], 10: [176, 164, 112], 11: [192, 184, 170], 12: [40, 190, 255], 13: [120, 121, 124], 14: [176, 98, 72], 15: [168, 158, 142], 16: [122, 116, 108], 17: [178, 84, 64], 21: [160, 155, 144], 30: [190, 172, 112], 31: [104, 126, 64], 32: [138, 110, 80], 33: [176, 162, 116], 34: [130, 138, 80], 35: [180, 162, 70] };

export type SokakLambasi = { x: number; z: number; s: number };
class PaketZemin {
  readonly a: THREE.Mesh[] = []; readonly b: THREE.Mesh[] = []; readonly c: THREE.Mesh[] = [];
  constructor(readonly p: Paket, m: ZeminDoku) {
    const d = p.k.d, ox = p.x0, oz = p.z0, yer = (o: THREE.Mesh) => { o.position.set(ox, 0, oz); o.updateMatrix(); o.matrixWorld.copy(o.matrix); o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; o.frustumCulled = false; return o; };
    // yol parçaları: 16 bayt (uçlar, yarı en, sınıf, baştan ve sona uzaklık)
    const yollar = (sec: (s: number) => boolean) => { let n = 0, k = 0; for (let i = 0; i < d.yn.length; i++) if (sec(d.ys[i] & 63)) n += d.yn[i] - 1; const b = new ArrayBuffer(n * 16), i2 = new Int16Array(b), u1 = new Uint8Array(b); let q = 0;
      for (let i = 0; i < d.yn.length; k += d.yn[i] * 2, i++) { const c = d.ys[i] & 63; if (!sec(c)) continue; let t = 0; const L: number[] = [0]; for (let j = 1; j < d.yn[i]; j++) { t += Math.hypot(d.yg[k + j * 2] - d.yg[k + j * 2 - 2], d.yg[k + j * 2 + 1] - d.yg[k + j * 2 - 1]) / S; L.push(t); }
        for (let j = 1; j < d.yn[i]; j++, q++) { i2[q * 8] = d.yg[k + j * 2 - 2]; i2[q * 8 + 1] = d.yg[k + j * 2 - 1]; i2[q * 8 + 2] = d.yg[k + j * 2]; i2[q * 8 + 3] = d.yg[k + j * 2 + 1]; if (c <= 1 && m.kopruda(ox + (d.yg[k + j * 2 - 2] + d.yg[k + j * 2]) / 2 / S, oz + (d.yg[k + j * 2 - 1] + d.yg[k + j * 2 + 1]) / 2 / S) === 1) { i2[q * 8] = i2[q * 8 + 1] = i2[q * 8 + 2] = i2[q * 8 + 3] = -30000; } u1[q * 16 + 8] = d.ye[i]; u1[q * 16 + 9] = d.ys[i]; i2[q * 8 + 5] = Math.min(32000, L[j - 1] * 4); i2[q * 8 + 6] = Math.min(32000, (t - L[j - 1]) * 4); } }
      return orneklem(n, (g) => { const v = new THREE.InstancedInterleavedBuffer(i2, 8); g.setAttribute('aU', new THREE.InterleavedBufferAttribute(v, 4, 0)); g.setAttribute('aE', new THREE.InterleavedBufferAttribute(new THREE.InstancedInterleavedBuffer(u1, 16), 2, 8)); g.setAttribute('aL', new THREE.InterleavedBufferAttribute(v, 2, 5)); }); };
    const tas = yollar((s) => s <= 7 || s === 12), yaya = yollar((s) => s >= 8 && s !== 12); if (tas.instanceCount) this.a.push(yer(new THREE.Mesh(tas, m.mYol))); 
    // alanlar (22: okul, hastane, üniversite bahçesi — doğal bahçe/beton karışımı görünsün diye boyanmaz)
    if (d.ai.length) { const g = new THREE.BufferGeometry(), renk = new Uint8Array((d.av.length / 2) * 3), sn = new Uint8Array(d.av.length / 2); for (let i = 0; i < d.ag.length; i += 3) { const c = ALAN_RENK[d.ag[i]] ?? [160, 155, 144]; for (let q = d.ag[i + 1]; q < d.ag[i + 1] + d.ag[i + 2]; q++) { const v = d.ai[q]; renk[v * 3] = c[0]; renk[v * 3 + 1] = c[1]; renk[v * 3 + 2] = c[2]; sn[v] = d.ag[i]; } } g.setAttribute('aP', new THREE.BufferAttribute(d.av, 2)); g.setAttribute('aR', new THREE.BufferAttribute(renk, 3, true)); g.setAttribute('aS', new THREE.BufferAttribute(sn, 1)); g.setIndex(new THREE.BufferAttribute(d.ai, 1)); const o = yer(new THREE.Mesh(g, m.mAlan)); o.renderOrder = 0; this.b.push(o); }
    // rıhtım kaplaması ve kumsal: kıyı çizgisi boyunca şerit
    { let n = 0; for (const c of d.kn) n += c - 1; const b = new ArrayBuffer(n * 16), i2 = new Int16Array(b), u1 = new Uint8Array(b); let q = 0, k = 0; for (let i = 0; i < d.kn.length; k += d.kn[i] * 2, i++) for (let j = 1; j < d.kn[i]; j++, q++) { i2.set([d.kc[k + j * 2 - 2], d.kc[k + j * 2 - 1], d.kc[k + j * 2], d.kc[k + j * 2 + 1]], q * 8); u1[q * 16 + 8] = d.kt[i] ? 90 : 42; u1[q * 16 + 9] = d.kt[i] ? 21 : 20; }
      if (n) { const g = orneklem(n, (g) => { const v = new THREE.InstancedInterleavedBuffer(i2, 8); g.setAttribute('aU', new THREE.InterleavedBufferAttribute(v, 4, 0)); g.setAttribute('aE', new THREE.InterleavedBufferAttribute(new THREE.InstancedInterleavedBuffer(u1, 16), 2, 8)); g.setAttribute('aL', new THREE.InterleavedBufferAttribute(v, 2, 5)); }); const o = yer(new THREE.Mesh(g, m.mYaya)); o.renderOrder = 1; this.b.push(o); } }
    if (yaya.instanceCount) { const o = yer(new THREE.Mesh(yaya, m.mYaya)); o.renderOrder = 2; this.b.push(o); }
    // kapsama: paket yüklendi (C dokusunun alfası); yüklenmeyen yerde arazi kuşbakışı dokuyu kullanır
    { const o = yer(new THREE.Mesh(dortgen, m.mKapsa)); o.renderOrder = -1; this.c.push(o); }
    // sokak lambaları
    const l = lambalar(p).filter((q) => m.kopruda(ox + q.x, oz + q.z) !== 2); if (l.length) { const v = new Float32Array(l.length * 3); l.forEach((q, i) => v.set([q.x, q.z, q.s], i * 3)); this.c.push(yer(new THREE.Mesh(orneklem(l.length, (g) => g.setAttribute('aL', new THREE.InstancedBufferAttribute(v, 3))), m.mLamba))); }
  }
}
/** Yol kenarı lambaları: paket köşesine göre metre; s: yol sınıfı */
export function lambalar(p: Paket): SokakLambasi[] { const d = p.k.d, o: SokakLambasi[] = []; for (let i = 0, k = 0; i < d.yn.length; k += d.yn[i] * 2, i++) { const s = d.ys[i] & 63; if (s > 8 || s === 7 || d.ys[i] & 64) continue; const ara = s <= 1 ? 38 : s <= 5 ? 30 : 34, en = d.ye[i] / 10 + (s === 8 ? -0.6 : 1.1); let kal = 9 + ((i * 7) % 11), yan = i & 1 ? 1 : -1; for (let j = 1; j < d.yn[i]; j++) { const ax = d.yg[k + j * 2 - 2] / S, az = d.yg[k + j * 2 - 1] / S, dx = d.yg[k + j * 2] / S - ax, dz = d.yg[k + j * 2 + 1] / S - az, L = Math.hypot(dx, dz) || 1e-6; for (; kal < L; kal += ara) { const x = ax + (dx * kal) / L - (dz / L) * en * yan, z = az + (dz * kal) / L + (dx / L) * en * yan; yan = -yan; if (x >= 0 && z >= 0 && x < 2000 && z < 2000) o.push({ x, z, s }); } kal -= L; } } return o; }

export class ZeminDoku {
  /** simgeler.ts kopruda: köprünün kendisi olan yol yere çizilmez */ kopruda: (x: number, z: number) => 0 | 1 | 2 = () => 0;
  readonly A: THREE.WebGLArrayRenderTarget; readonly B: THREE.WebGLArrayRenderTarget; readonly C: THREE.WebGLArrayRenderTarget;
  private sA = new THREE.Scene(); private sB = new THREE.Scene(); private sC = new THREE.Scene(); private kam = new THREE.Camera(); private paket = new Map<Paket, PaketZemin>();
  private merkez = KATLAR.map(() => new THREE.Vector2(1e9, 1e9)); private kirli = [true, true, true]; private ku = { value: new THREE.Vector4() };
  readonly uniform = { uZA: { value: null as THREE.Texture | null }, uZB: { value: null as THREE.Texture | null }, uZC: { value: null as THREE.Texture | null }, uZK: { value: KATLAR.map((s) => new THREE.Vector3(1e7, 1e7, 1 / s)) } };
  readonly mYol; readonly mAlan; readonly mYaya; readonly mLamba; readonly mDip; readonly mSinir; readonly mKapsa;
  cizim = 0;
  constructor(readonly boy: number, uSemt: { value: THREE.Texture | null }) {
    const hedef = (n: number, isik = false) => { const t = new THREE.WebGLArrayRenderTarget(n, n, 3, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: THREE.UnsignedByteType }); t.texture.anisotropy = 8; t.texture.wrapS = t.texture.wrapT = THREE.ClampToEdgeWrapping; void isik; return t; };
    this.A = hedef(boy); this.B = hedef(boy); this.C = hedef(boy / 2, true); this.uniform.uZA.value = this.A.texture; this.uniform.uZB.value = this.B.texture; this.uniform.uZC.value = this.C.texture;
    const uKutu = this.ku, U = { uKutu }, parca = `${DUZ} in vec3 position; in vec4 aU; in vec2 aE,aL; uniform mat4 modelMatrix; out vec2 vQ; flat out vec4 vE; flat out vec2 vL; const float M=${MENZIL.toFixed(1)};
      void parca(float pay){ vec2 o=modelMatrix[3].xz,a=aU.xy/${S}.+o,b=aU.zw/${S}.+o,d=b-a; float L=max(length(d),.01); d/=L; float hw=aE.x*.1,g=hw+pay; vec2 p=mix(a,b,position.x)+d*(position.x*2.-1.)*pay+vec2(-d.y,d.x)*position.y*g; vQ=vec2(dot(p-a,d),dot(p-a,vec2(-d.y,d.x))); vE=vec4(L,hw,mod(aE.y,64.),step(128.,aE.y)); vL=aL*.25; gl_Position=yer(p); }`;
    this.mYol = new THREE.RawShaderMaterial({ ...enBuyuk, uniforms: U, vertexShader: `${parca} void main(){ parca(M); }`, fragmentShader: `${DUZ} in vec2 vQ; flat in vec4 vE; flat in vec2 vL; out vec4 o; const float M=${MENZIL.toFixed(1)};
      float cizgi(float x,float w){ float t=uKutu.w; return clamp((w*.5-abs(x))/t+.5,0.,1.)*min(1.,w/t); }
      void main(){ float bas=vQ.x-clamp(vQ.x,0.,vE.x), d=vE.y-length(vec2(bas,vQ.y)); float s=vE.z,y=vQ.y,u=vL.x+vQ.x,c=0.; float son=vL.y-vQ.x;
        if(s<5.5&&s!=2.&&bas==0.){ float hw=vE.y, kes=step(4.,u)*step(4.,son), kesik=step(fract(u/9.),.42); float kenar=cizgi(abs(y)-hw+.35,.16);
          if(vE.w>.5){ float n=max(2.,floor(hw*2./3.4)); float sr=(y+hw)/(hw*2.)*n; float f=abs(sr-floor(sr+.5))*(hw*2./n); if(floor(sr+.5)>.5&&floor(sr+.5)<n-.5) c=max(c,cizgi(f,.15)*kesik); c=max(c,kenar); }
          else { c=s<4.5?cizgi(abs(y)-.16,.13):cizgi(y,.14)*kesik; if(hw>5.2){ c=max(c,cizgi(abs(y)-hw*.5,.14)*kesik); } c=max(c,kenar*step(s,4.5)); } c*=kes*.86; }
        if(s>11.5){ d=min(vE.y-abs(y),min(vQ.x,vE.x-vQ.x)); float ic=vE.y-abs(y); c=max(cizgi(mod(vQ.x+1.25,2.5)-1.25,.12)*step(.25,ic)*step(ic,5.),cizgi(ic-5.,.10)*0.)*step(.4,min(vQ.x,vE.x-vQ.x))*.8; } // otopark: iki sıra park çizgisi
        o=vec4(clamp(.5+d/(2.*M),0.,1.),c,0.,0.); }` });
    this.mYaya = new THREE.RawShaderMaterial({ uniforms: U, glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `${parca} void main(){ parca(1.); }`, fragmentShader: `${DUZ} in vec2 vQ; flat in vec4 vE; flat in vec2 vL; out vec4 o; void main(){ float d=vE.y-length(vec2(vQ.x-clamp(vQ.x,0.,vE.x),vQ.y)),t=uKutu.w,s=vE.z; vec3 c=s<8.5?vec3(.735,.705,.655):s<9.5?vec3(.70,.675,.63):s<10.5?vec3(.68,.62,.52):s<11.5?vec3(.64,.57,.46):s<20.5?vec3(.74,.715,.67):vec3(.86,.79,.63); float a=clamp(d/(s>20.5?5.:t)+.5,0.,1.)*min(1.,vE.y*2./t); o=vec4(c*a,a); }` });
    this.mAlan = new THREE.RawShaderMaterial({ uniforms: U, glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.NoBlending, vertexShader: `${DUZ} in vec2 aP; in vec3 aR; in float aS; uniform mat4 modelMatrix; flat out vec3 vR; void main(){ vR=aR; gl_Position=yer(aP/${S}.+modelMatrix[3].xz); }`, fragmentShader: `${DUZ} flat in vec3 vR; out vec4 o; void main(){ o=vec4(vR,1.); }` });
    this.mLamba = new THREE.RawShaderMaterial({ uniforms: { ...U, uSemt }, glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: `${DUZ} in vec3 position; in vec3 aL; uniform mat4 modelMatrix; out vec2 vQ; flat out float vS; void main(){ vec2 q=vec2(position.x*2.-1.,position.y); float r=aL.z<1.5?27.:aL.z<5.5?23.:19.; vQ=q; vS=aL.z; gl_Position=yer(aL.xy+modelMatrix[3].xz+q*r); }`, fragmentShader: `${DUZ} in vec2 vQ; flat in float vS; out vec4 o; void main(){ float d=dot(vQ,vQ),k=max(0.,1.-d); k=k*k*k/(1.+d*2.2); o=vec4(k*(vS<5.5?.66:.5),0.,0.,0.); }` });
    this.mDip = new THREE.RawShaderMaterial({ ...enBuyuk, uniforms: U, vertexShader: `${DUZ} in vec3 position; in vec4 aU; uniform mat4 modelMatrix; out vec2 vQ; flat out float vU; void main(){ vec2 o=modelMatrix[3].xz,a=aU.xy/${S}.+o,b=aU.zw/${S}.+o,d=b-a; float L=max(length(d),.01); d/=L; vec2 n=vec2(-d.y,d.x); float g=position.y*.5+.5; vec2 p=mix(a,b,position.x)+d*(position.x*2.-1.)*3.*g+n*(g*4.2-.6*(1.-g)); vQ=vec2(dot(p-a,d),dot(p-a,n)); vU=L; gl_Position=yer(p); }`, fragmentShader: `${DUZ} in vec2 vQ; flat in float vU; out vec4 o; void main(){ float d=length(vec2(vQ.x-clamp(vQ.x,0.,vU),max(vQ.y,0.))); float k=max(0.,1.-d/4.); o=vec4(0.,0.,0.,k*k); }` });
    this.mKapsa = new THREE.RawShaderMaterial({ uniforms: U, glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: `${DUZ} in vec3 position; uniform mat4 modelMatrix; void main(){ gl_Position=yer(modelMatrix[3].xz+vec2(position.x,position.y*.5+.5)*2000.); }`, fragmentShader: `${DUZ} out vec4 o; void main(){ o=vec4(0.,0.,0.,1.); }` });
    this.mSinir = new THREE.RawShaderMaterial({ ...enBuyuk, uniforms: { ...U, ...SAHIP_U }, vertexShader: `${DUZ} precision highp sampler2D; uniform sampler2D uSahipT; in vec3 position; in vec4 aU; in vec2 aS; out vec2 vQ; flat out float vU; flat out ivec2 vS; int kim(float s){ return s<0.?0:int(texelFetch(uSahipT,ivec2(0,int(s+.5)),0).r*255.+.5); } void main(){ vS=ivec2(kim(aS.x),kim(aS.y)); if(vS.x+vS.y==0){ gl_Position=vec4(3.,3.,0.,1.); return; } vec2 a=aU.xy,b=aU.zw,d=b-a; float L=max(length(d),.01); d/=L; vec2 n=vec2(-d.y,d.x),p=mix(a,b,position.x)+d*(position.x*2.-1.)*8.+n*position.y*8.; vQ=vec2(dot(p-a,d),dot(p-a,n)); vU=L; gl_Position=yer(p); }`, fragmentShader: `${DUZ} in vec2 vQ; flat in float vU; flat in ivec2 vS; out vec4 o; void main(){ float d=length(vec2(vQ.x-clamp(vQ.x,0.,vU),vQ.y)); int i=vQ.y>0.?vS.x:vS.y,j=vQ.y>0.?vS.y:vS.x; int ck=fract(vQ.x/26.)<.5?1:2; if(i==3) i=ck; if(j==3) j=3-ck; float ki=max(0.,1.-abs(d-1.)/8.),kd=max(0.,1.-(d+1.)/8.); if(ki<=0.) discard; o=vec4(0.,max(i==1?ki:0.,j==1?kd:0.),max(i==2?ki:0.,j==2?kd:0.),0.); }` });
  }
  /** Semt sınırlarını (bütün şehir) örnek verisi olarak ekler */
  sinirlar(veri: Veri) { const l = sinirParcalari(veri); let n = 0; for (const q of l) n += q.p.length / 2 - 1; const v = new Float32Array(n * 4), t = new Float32Array(n * 2); let o = 0; for (const q of l) for (let j = 1; j * 2 < q.p.length; j++, o++) { v.set([q.p[j * 2 - 2], q.p[j * 2 - 1], q.p[j * 2], q.p[j * 2 + 1]], o * 4); t[o * 2] = q.sol; t[o * 2 + 1] = q.sag; } const m = new THREE.Mesh(orneklem(n, (g) => { g.setAttribute('aU', new THREE.InstancedBufferAttribute(v, 4)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(t, 2)); }), this.mSinir); m.frustumCulled = false; this.sC.add(m); }
  /** Sahiplik değişince bütün katlar yeniden çizilir */
  hepsiKirli() { this.kirli.fill(true); }
  paketEkle(p: Paket) { const z = new PaketZemin(p, this); this.paket.set(p, z); if (z.a.length) this.sA.add(...z.a); if (z.b.length) this.sB.add(...z.b); if (z.c.length) this.sC.add(...z.c); this.kirle(p.x0, p.z0, 2000); }
  paketCikar(p: Paket) { const z = this.paket.get(p); if (!z) return; for (const m of [...z.a, ...z.b, ...z.c]) { m.removeFromParent(); m.geometry.dispose(); } this.paket.delete(p); }
  /** Bina dibi gölgesi (bina.ts'in duvar örnekleri) */
  dipEkle(m: THREE.Mesh, x: number, z: number) { m.userData.dip = { x, z }; this.sA.add(m); this.kirle(x, z, 500); }
  kirle(x: number, z: number, b: number) { for (let k = 0; k < 3; k++) { const m = this.merkez[k], y = KATLAR[k] / 2; if (x < m.x + y && x + b > m.x - y && z < m.y + y && z + b > m.y - y) this.kirli[k] = true; } }
  /** Odak yer değiştirdikçe ilgili katları yeniden çizer; karede en çok bir kat */
  guncelle(r: THREE.WebGLRenderer, x: number, z: number, uzaklik: number) {
    let sec = -1; for (let k = 0; k < 3; k++) { const m = this.merkez[k], pay = KATLAR[k] * 0.11; if (k === 0 && uzaklik > 1500) continue; if (Math.abs(x - m.x) > pay || Math.abs(z - m.y) > pay) { if (sec < 0 || Math.max(Math.abs(x - m.x), Math.abs(z - m.y)) > KATLAR[k] * 0.3) sec = k; this.kirli[k] = true; } else if (this.kirli[k] && sec < 0) sec = k; }
    if (sec < 0) return false; const k = sec, t = KATLAR[k] / this.boy, adim = t * 16, cx = Math.round(x / adim) * adim, cz = Math.round(z / adim) * adim, b = KATLAR[k]; this.merkez[k].set(cx, cz); this.kirli[k] = false; this.ku.value.set(cx - b / 2, cz - b / 2, 1 / b, t); this.uniform.uZK.value[k].set(cx - b / 2, cz - b / 2, 1 / b); this.cizim++;
    for (const [p, q] of this.paket) { const g = p.x0 < cx + b / 2 + 20 && p.x0 + 2000 > cx - b / 2 - 20 && p.z0 < cz + b / 2 + 20 && p.z0 + 2000 > cz - b / 2 - 20; for (const m of q.a) m.visible = g; for (const m of q.b) m.visible = g; for (const m of q.c) m.visible = g; }
    for (const m of this.sA.children) { const q = m.userData.dip as { x: number; z: number } | undefined; if (q) m.visible = k < 2 && q.x < cx + b / 2 + 10 && q.x + 500 > cx - b / 2 - 10 && q.z < cz + b / 2 + 10 && q.z + 500 > cz - b / 2 - 10; }
    const eski = r.getRenderTarget(), ac = r.autoClear, cl = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(); r.autoClear = true; r.setClearColor(0, 0); for (const [h, s] of [[this.A, this.sA], [this.B, this.sB], [this.C, this.sC]] as const) { r.setRenderTarget(h, k); r.render(s, this.kam); } r.setRenderTarget(eski); r.autoClear = ac; r.setClearColor(cl, ca); return true;
  }
  birak() { this.A.dispose(); this.B.dispose(); this.C.dispose(); for (const p of [...this.paket.keys()]) this.paketCikar(p); }
}
/** Arazi gölgelendiricisi için okuma işlevleri */
export const ZEMIN_DOKU_GLSL = /* glsl */ `
uniform sampler2DArray uZA,uZB,uZC; uniform vec3 uZK[3];
/** p: dünya xz; a,b,c dokuları; dönüş: kapsama (0 dışarıda) */
float zeminOku(vec2 p,vec2 gx,vec2 gy,out vec4 a,out vec4 b,out vec3 c){
  float kalan=1.,top=0.,kp=0.; a=vec4(0.);b=vec4(0.);c=vec3(0.);
  for(int i=0;i<3;i++){ vec3 k=uZK[i]; vec2 u=(p-k.xy)*k.z; vec2 e=abs(u-.5); float m=max(e.x,e.y); if(m>=.5) continue; float w=kalan*(1.-smoothstep(.43,.495,m)); if(w<=0.) continue; vec3 q=vec3(u,float(i)); a+=w*textureGrad(uZA,q,gx*k.z,gy*k.z); b+=w*textureGrad(uZB,q,gx*k.z,gy*k.z); vec4 cc=textureGrad(uZC,q,gx*k.z,gy*k.z); c+=w*cc.rgb; kp+=w*cc.a; kalan-=w; top+=w; if(kalan<.004) break; }
  float r=kp/max(top,.001); r=smoothstep(.5,1.,r); float f=r*top/max(kp,.001); a*=f; b*=f; c*=f; return r*top; }
`;

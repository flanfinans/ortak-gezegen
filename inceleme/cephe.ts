/**
 * Yalnız yerel: 12 tarzdan örnek sokaklar. Çekim: node inceleme/cephe-cek.mjs (kullanımı orada).
 * DUVAR_* ve AYRINTI_* gölgelendiricileri motora taşınacak biçimde yazıldı; gerisi (sahne, çatı, zemin) geçicidir.
 */
import * as THREE from 'three';
import { ISIK, ISIK_GLSL, zamanUygula, type Zaman } from '../src/istanbul/motor/isik';
import { MALZEMELER } from '../src/istanbul/motor/kurucu';
import { CEPHE_GLSL, TARZLAR, cepheAksSayisi, cepheAyna, cepheBoya, cepheDokulari, cepheKatSayisi, cepheKatman, cepheRenk, cepheYanik, tohumOran, tohumSayi } from '../src/istanbul/motor/cephe';
import { AYRINTI_GLSL, AyrintiYazici, CATI_EGIM, KORKULUK_MALZEME, type BinaGirdi } from '../src/istanbul/motor/ayrinti';

// ================= DUVAR: örnek başına bir dörtgen (köşe: x 0–1 duvar boyunca, y 0–1 yukarı)
export const DUVAR_KOSE = /* glsl */ `
in vec4 uc;    // x0,z0,x1,z1 (dışarıdan bakınca soldan sağa)
in vec4 olcu;  // zemin kotu, yükseklik, tarz, tohum
in vec4 boya;  // sRGB boya, tür (0–3)
uniform float uTemel; // zeminin altına inen pay (yamaçta boşluk kalmasın)
out vec3 vD; out vec2 vP; flat out vec3 vBoya,vT; flat out ivec3 vKim; flat out vec2 vOl;
void main(){
  vec2 d=uc.zw-uc.xy; float L=length(d),y=mix(-uTemel,olcu.y,position.y); vT=vec3(d.x/L,0.,d.y/L);
  vD=vec3(uc.x+d.x*position.x,olcu.x+y,uc.y+d.y*position.x); vP=vec2(L*position.x,y); vOl=vec2(L,olcu.y); vKim=ivec3(int(olcu.z+.5),int(olcu.w+.5),int(boya.w*255.+.5)); vBoya=boya.rgb;
  gl_Position=projectionMatrix*viewMatrix*vec4(vD,1.);
}`;
export const DUVAR_PARCA = /* glsl */ `
uniform sampler2DArray uCepheRenk,uCepheVeri;
in vec3 vD; in vec2 vP; flat in vec3 vBoya,vT; flat in ivec3 vKim; flat in vec2 vOl; out vec4 renkCikis;
void main(){
  int tarz=vKim.x,tohum=vKim.y; CepheHucre c=cepheHucre(tarz,tohum,vOl.x,vOl.y,vP,vKim.z);
  float ka=float(c.katman); vec2 gx=dFdx(vP)*c.birim,gy=dFdy(vP)*c.birim;
  vec4 r=textureGrad(uCepheRenk,vec3(c.uv,ka),gx,gy),v=textureGrad(uCepheVeri,vec3(c.uv,ka),gx,gy);
  vec3 N=vec3(-vT.z,0.,vT.x),V=normalize(uKam-vD); vec2 q=v.xy*2.-1.; if(c.ayna) q.x=-q.x; vec3 n=normalize(vT*q.x+vec3(0,q.y,0)+N*sqrt(max(1.-dot(q,q),.05)));
  bool kule=tarz==6||tarz==7; float cam=v.z,kir=kule?1.:cepheKir(vP,tohum,vOl.y,tarz==9||tarz==10||tarz==5?.55:1.);
  vec3 a=r.rgb*mix(vec3(1.),dogrusal(clamp(cepheBoya(tarz,tohum,c.aks,c.n,c.kat,c.m,vBoya),0.,1.)),r.a)*mix(kir,1.,cam);
  float ao=mix(1.,.55,exp(-max(vP.y,0.)*.35)*.8); // sokak dibi örtüsü
  vec3 s=isikla(a,n,V,mix(.92,kule?.07:.12,cam),mix(.03,kule?.22:.08,cam),ao,golge(vD,N)*bulutGolge(vD));
  if(uGece>.01){ vec3 i=cepheYanik(tarz,tohum,c.aks,c.kat,c.katman)?cepheIsikRengi(tarz,tohumOran(tohum,c.aks*64+c.kat,91),tohumOran(tohum,c.aks*64+c.kat,92)):vec3(0.); s+=mix(i,cepheIsikOrta(tarz),smoothstep(.35,1.1,c.buyuk))*v.a*(.35+r.rgb*1.5)*uGece*1.7; }
  renkCikis=cikis(pus(s,vD));
}`;
// ================= AYRINTI: ayrinti.ts ağı
export const AYRINTI_KOSE = /* glsl */ `
in vec3 renk; in float mal; out vec3 vD,vN,vR; out vec2 vK; flat out int vM,vNo;
void main(){ int k=gl_VertexID&3; vK=vec2(k==1||k==2?1.:0.,k>1?1.:0.); vNo=gl_VertexID>>2; vM=int(mal+.5); vR=renk; vN=normal; vec4 d=modelMatrix*vec4(position,1.); vD=d.xyz; gl_Position=projectionMatrix*viewMatrix*d; }`;
export const AYRINTI_PARCA = /* glsl */ `
uniform sampler2DArray uCepheRenk,uCepheVeri; in vec3 vD,vN,vR; in vec2 vK; flat in int vM,vNo; out vec4 renkCikis;
void main(){
  vec3 n=normalize(vN),V=normalize(uKam-vD),a=dogrusal(vR); float puruz=.9,f0=.03,ort=1.,g=golge(vD,n)*bulutGolge(vD); vec3 isi=vec3(0.);
  if(vM>=64){ // cephe hücresi
    float ka=float((vM-64)>>1); vec4 r=texture(uCepheRenk,vec3(vK,ka)),v=texture(uCepheVeri,vec3(vK,ka)); vec3 T=vec3(n.z,0.,-n.x); vec2 q=v.xy*2.-1.; n=normalize(T*q.x+vec3(0,q.y,0)+n*sqrt(max(1.-dot(q,q),.05)));
    a=r.rgb*mix(vec3(1.),a,r.a); puruz=mix(.92,.12,v.z); f0=mix(.03,.08,v.z); if(((vM-64)&1)==1) isi=cepheIsikRengi(0,tohumOran(vNo,1,2),tohumOran(vNo,3,4))*v.a*(.35+r.rgb*1.5)*uGece*1.7;
  } else if(vM==16){ ort=korkulukOrtme(vD,n); puruz=.6; } // malzeme: alphaToCoverage
  else if(vM==${MALZEMELER.indexOf('cam')}){ puruz=.1; f0=.1; } else if(vM==${MALZEMELER.indexOf('metal')}){ puruz=.55; f0=.12; }
  else if(vM==${MALZEMELER.indexOf('kiremit')}){ a*=.82+.18*smoothstep(.1,.4,abs(fract((abs(n.x)>abs(n.z)?vD.z:vD.x)/.24)-.5)*2.); }
  else if(vM==${MALZEMELER.indexOf('siva')}) a*=.9+.1*cepheGurultu(vD.xz*1.7+vD.y);
  renkCikis=vec4(cikis(pus(isikla(a,n,V,puruz,f0,1.,g)+isi,vD)).rgb,ort);
}`;
// ================= geçici sahne
const govde = (kose: string, parca: string, ek: Record<string, THREE.IUniform>, golge = false) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...ISIK, ...ek }, vertexShader: kose, fragmentShader: golge ? 'out vec4 c;void main(){c=vec4(1.);}' : ISIK_GLSL + CEPHE_GLSL + AYRINTI_GLSL + parca, side: golge ? THREE.DoubleSide : THREE.FrontSide, ...(parca === AYRINTI_PARCA ? KORKULUK_MALZEME : {}) });
const DUZ_KOSE = `in vec3 renk; out vec3 vD,vN,vR; void main(){ vD=(modelMatrix*vec4(position,1.)).xyz; vN=normal; vR=renk; gl_Position=projectionMatrix*viewMatrix*vec4(vD,1.); }`;
const DUZ_PARCA = `in vec3 vD,vN,vR; out vec4 k; void main(){ vec3 n=normalize(vN),a=dogrusal(vR); if(vR.r>vR.b*1.6&&n.y<.99){ float u=dot(vD.xz,normalize(vec2(n.z,-n.x)+1e-4)),w=fwidth(u/.24); a*=mix(.78+.34*abs(fract(u/.24)-.5)*2.,.95,smoothstep(.3,.9,w))*(.86+.28*cepheGurultu(vD.xz*vec2(2.1,2.3))); } else a*=.88+.24*cepheGurultu(vD.xz*.6); k=cikis(pus(isikla(a,n,normalize(uKam-vD),.9,.03,1.,golge(vD,n)*bulutGolge(vD)),vD)); }`;

type Bina = BinaGirdi & { dik: [number, number, number, number, number]; serbest?: boolean };
class Duz { p: number[] = []; n: number[] = []; c: number[] = [];
  uc(a: number[], b: number[], c: number[], r: number[]) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]) || 1; this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(...r); } }
  dort(a: number[], b: number[], c: number[], d: number[], r: number[]) { this.uc(a, b, c, r); this.uc(a, c, d, r); }
  bitir() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('renk', new THREE.Float32BufferAttribute(this.c, 3)); return g; } }
/** Dikdörtgen bina: merkez, en (x yerel), boy, dönüş */
function binaYap(cx: number, cz: number, en: number, boy: number, ry: number, y: number, h: number, tarz: number, cati: 0 | 1 | 2, tohum: number, tur: number[]): Bina {
  const c = Math.cos(ry), s = Math.sin(ry), p = [[-en / 2, boy / 2], [en / 2, boy / 2], [en / 2, -boy / 2], [-en / 2, -boy / 2]].flatMap(([a, b]) => [cx + a * c + b * s, cz - a * s + b * c]);
  return { p, y, h, tarz, cati, tohum, renk: cepheRenk(tarz, tohum), tur, dik: [cx, cz, en, boy, ry] };
}
function catiCiz(d: Duz, b: Bina) {
  if (b.serbest) { const v = Array.from({ length: b.p.length / 2 }, (_, i) => new THREE.Vector2(b.p[i * 2], b.p[i * 2 + 1])); for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(v, [])) { const P = [i, j, k].map((q) => [v[q].x, b.y + b.h, v[q].y]), a = (P[1][0] - P[0][0]) * (P[2][2] - P[0][2]) - (P[1][2] - P[0][2]) * (P[2][0] - P[0][0]); a > 0 ? d.uc(P[0], P[2], P[1], [0.6, 0.59, 0.56]) : d.uc(P[0], P[1], P[2], [0.6, 0.59, 0.56]); } return; }
  const [cx, cz, en0, boy0, ry] = b.dik, c = Math.cos(ry), s = Math.sin(ry), e = b.cati ? TARZLAR[b.tarz].sacak.en : 0, en = en0 + e * 2, boy = boy0 + e * 2, y = b.y + b.h + (b.cati ? 0.04 : 0), P = (a: number, k: number, h: number) => [cx + a * c + k * s, y + h, cz - a * s + k * c];
  if (!b.cati) { d.dort(P(-en / 2, boy / 2, 0), P(en / 2, boy / 2, 0), P(en / 2, -boy / 2, 0), P(-en / 2, -boy / 2, 0), b.tarz === 8 ? [0.6, 0.62, 0.62] : tohumOran(b.tohum, 1, 9) < 0.25 ? [0.62, 0.42, 0.36] : [0.6, 0.59, 0.56]); return; }
  const k = [[0.576, 0.376, 0.294], [0.6, 0.41, 0.318], [0.525, 0.33, 0.263], [0.553, 0.388, 0.314]][b.tohum & 3], uz = en >= boy, q = Math.min(en, boy) / 2, h = q * CATI_EGIM, m = Math.max(en, boy) / 2 - (b.cati === 1 ? q : 0), A = uz ? P(-m, 0, h) : P(0, m, h), B = uz ? P(m, 0, h) : P(0, -m, h), v = [P(-en / 2, boy / 2, 0), P(en / 2, boy / 2, 0), P(en / 2, -boy / 2, 0), P(-en / 2, -boy / 2, 0)];
  const du = b.cati === 1 ? k : b.renk.map((x) => x * 0.95);
  if (uz) { d.dort(v[0], v[1], B, A, k); d.uc(v[1], v[2], B, du); d.dort(v[2], v[3], A, B, k); d.uc(v[3], v[0], A, du); } else { d.uc(v[0], v[1], A, du); d.dort(v[1], v[2], B, A, k); d.uc(v[2], v[3], B, du); d.dort(v[3], v[0], A, B, k); }
}
/** Sokak: x boyunca bitişik (ya da aralıklı) iki sıra, karşılıklı */
function sokak(L: Bina[], z: number, tarzlar: number[], boyX: number, t0: number, kot = 0) {
  for (const yon of [1, -1]) { let x = -boyX / 2, i = 0; while (x < boyX / 2) { const T = tohumSayi(t0 + z * 7 + yon * 31, i++, 5) & 0x3fffff, o = (a: number) => tohumOran(T, a, 99), tz = tarzlar[Math.floor(o(1) * tarzlar.length)], A = TARZLAR[tz];
    const [en, derin, kat, ara, cati] = ([[11 + o(2) * 7, 12, 4 + o(3) * 3, 0, o(4) < 0.45 ? 0 : 1], [12 + o(2) * 8, 13, 5 + o(3) * 3, 0, o(4) < 0.6 ? 0 : 1], [8 + o(2) * 8, 13, 3 + o(3) * 3, 0, o(4) < 0.4 ? 0 : 1], [9 + o(2) * 8, 11, 2 + o(3) * 1.6, 5, 1], [5 + o(2) * 4, 9, 2 + o(3) * 2.4, 0, 1 + (o(4) < 0.4 ? 1 : 0)], [22 + o(2) * 8, 16, 11 + o(3) * 8, 14, 0], [26 + o(2) * 14, 18, 7 + o(3) * 6, 8, 0], [34, 34, 28 + o(3) * 18, 24, 0], [22 + o(2) * 18, 20, 1 + o(3) * 2, 4, o(4) < 0.5 ? 0 : 2], [12 + o(2) * 5, 11, 2 + o(3), 8, o(4) < 0.4 ? 0 : 1], [20 + o(2) * 12, 15, 5 + o(3) * 3, 3, o(4) < 0.5 ? 0 : 1], [8 + o(2) * 5, 9, 2 + o(3) * 2.6, 1, o(4) < 0.6 ? 0 : 1]] as number[][])[tz];
    const m = Math.floor(kat), h = A.zemin + (m - 1) * A.kat + (o(5) - 0.5) * 0.5, sk = tz !== 5 && tz !== 9 && tz !== 3 && o(6) < (tz === 2 ? 0.8 : 0.5) ? 2 : 1;
    L.push(binaYap(x + en / 2, z + yon * (5.5 + derin / 2), en, derin, yon === 1 ? Math.PI : 0, kot, h, tz, cati as 0 | 1 | 2, T, [sk, 0, 0, 0])); x += en + ara; } }
}
const SAHNE: Record<string, (L: Bina[]) => void> = {
  konut: (L) => [-66, -33, 0, 33, 66].forEach((z) => sokak(L, z * 1.15, [0, 0, 1], 170, 11)), eski: (L) => [-52, -26, 0, 26, 52].forEach((z) => sokak(L, z * 1.15, [4, 4, 4, 0, 11], 130, 22)),
  beyoglu: (L) => [-70, -35, 0, 35, 70].forEach((z) => sokak(L, z * 1.1, [2, 2, 2, 0, 10], 150, 33)), yali: (L) => [-32, 0, 32].forEach((z) => sokak(L, z * 1.15, [3, 3, 9], 130, 44)),
  site: (L) => [-60, 0, 60].forEach((z) => sokak(L, z * 1.1, [5], 220, 55)), is: (L) => [-70, 0, 70].forEach((z) => sokak(L, z * 1.5, [6, 7, 10], 320, 66)), sanayi: (L) => [-34, 17, 68].forEach((z) => sokak(L, z * 1.4, [8, 8, 11], 200, 77)), gecekondu: (L) => [-44, -22, 0, 22, 44].forEach((z) => sokak(L, z * 1.2, [11, 11, 0, 4], 130, 88)),
  cokgen: (L) => { // düzensiz tabanlar, yarısı ters yönde verilir: köşe birleşimleri, çok kenar, dar duvar
    const S = [[[0, 0], [16, 0], [16, -8], [8, -8], [8, -16], [0, -16]], [[0, 0], [14, 3], [12, -11], [-3, -9]], Array.from({ length: 16 }, (_, i) => [8 + 8 * Math.cos(i * -Math.PI / 8), -8 + 8 * Math.sin(i * -Math.PI / 8) * -1 * -1]), [[0, 0], [5, 0], [5, 2], [9, 2], [9, 0], [15, 0], [15, -12], [10, -12], [10, -9], [5, -9], [5, -12], [0, -12]], [[0, 0], [12, 0], [4, -12]]];
    for (let t = 0; t < 12; t++) S.forEach((q, i) => { const T = tohumSayi(t, i, 3) & 0x3fffff, p = q.map(([x, z]) => [x + (i - 2.5) * 24, z + (t - 5.5) * 26]), A = TARZLAR[t], tur = q.map(() => 1), h = A.zemin + (2 + (T % 4)) * A.kat; if (t & 1) p.reverse(); L.push({ p: p.flat(), y: 0, h, tarz: t, cati: 0, tohum: T, renk: cepheRenk(t, T), tur, dik: [0, 0, 0, 0, 0], serbest: true }); }); },
  hepsi: (L) => { [[0], [1], [2], [3], [4], [5], [6], [7], [8], [9], [10], [11]].forEach((t, i) => { const M: Bina[] = []; sokak(M, 0, t, t[0] === 7 ? 60 : 40, 100 + i); for (const b of M) if (b.dik[1] < 0) { const dx = ((i % 6) - 2.5) * 78, dz = i < 6 ? 0 : 110; for (let k = 0; k < 8; k += 2) { (b.p as number[])[k] += dx; (b.p as number[])[k + 1] += dz; } b.dik[0] += dx; b.dik[1] += dz; L.push(b); } }); },
};

const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement); r.outputColorSpace = THREE.LinearSRGBColorSpace;
const DOKU: Record<string, THREE.IUniform> = { uCepheRenk: { value: null }, uCepheVeri: { value: null }, uTemel: { value: 1 } };
const G = 4096, golgeH = new THREE.WebGLRenderTarget(G, G, { depthTexture: new THREE.DepthTexture(G, G, THREE.UnsignedIntType) }); golgeH.depthTexture!.compareFunction = THREE.LessEqualCompare; golgeH.depthTexture!.minFilter = golgeH.depthTexture!.magFilter = THREE.LinearFilter;
const bulut = new Uint8Array(128 * 128 * 4); for (let i = 0; i < 128 * 128; i++) bulut[i * 4] = 128; ISIK.uBulut.value = new THREE.DataTexture(bulut, 128, 128); ISIK.uBulut.value.needsUpdate = true;

type Cekim = { sahne: string; zaman: Zaman; uz: number; aci?: number; yuk?: number; hx?: number; hz?: number; hy?: number; ayrinti?: boolean; fov?: number };
let son = '', nesne: { sahne: THREE.Scene; ag: THREE.Mesh[]; ay: THREE.Mesh; L: Bina[]; bilgi: string } | null = null;
function kur(ad: string) {
  if (son === ad && nesne) return nesne; son = ad; const L: Bina[] = []; SAHNE[ad](L);
  const n = L.reduce((a, b) => a + b.p.length / 2, 0), uc = new Float32Array(n * 4), olcu = new Float32Array(n * 4), boya = new Uint8Array(n * 4), d = new Duz(); let k = 0;
  for (const b of L) { catiCiz(d, b); const m = b.p.length / 2; let al = 0; for (let i = 0; i < m; i++) { const j = (i + 1) % m; al += b.p[i * 2] * b.p[j * 2 + 1] - b.p[j * 2] * b.p[i * 2 + 1]; } for (let i = 0; i < m; i++, k++) { const j0 = (i + 1) % m, [j, i0] = al > 0 ? [i, j0] : [j0, i]; uc.set([b.p[i0 * 2], b.p[i0 * 2 + 1], b.p[j * 2], b.p[j * 2 + 1]], k * 4); olcu.set([b.y, b.h, b.tarz, b.tohum], k * 4); boya.set([b.renk[0] * 255, b.renk[1] * 255, b.renk[2] * 255, b.tur[i]], k * 4); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('uc', new THREE.InstancedBufferAttribute(uc, 4)); g.setAttribute('olcu', new THREE.InstancedBufferAttribute(olcu, 4)); g.setAttribute('boya', new THREE.InstancedBufferAttribute(boya, 4, true)); g.instanceCount = n;
  const Y = new AyrintiYazici(), t0 = performance.now(); for (const b of L) Y.ekle(b); const uc3 = Y.ucgen, ag = Y.bitir(0, 0), ms = performance.now() - t0;
  const z = new Duz(), R = 900; z.dort([-R, 0, R], [R, 0, R], [R, 0, -R], [-R, 0, -R], [0.5, 0.5, 0.49]);
  const sahne = new THREE.Scene(), mk = (ge: THREE.BufferGeometry, a: string, b: string) => { const m = new THREE.Mesh(ge, govde(a, b, DOKU)); m.frustumCulled = false; m.userData.golge = govde(a, '', DOKU, true); m.userData.isik = m.material; sahne.add(m); return m; };
  const ay = mk(ag, AYRINTI_KOSE, AYRINTI_PARCA); nesne = { sahne, ag: [mk(g, DUVAR_KOSE, DUVAR_PARCA), mk(d.bitir(), DUZ_KOSE, DUZ_PARCA), mk(z.bitir(), DUZ_KOSE, DUZ_PARCA), ay], ay, L, bilgi: `${ad}: ${L.length} bina, bina başına ${(uc3 / L.length).toFixed(0)} üçgen, ${ms.toFixed(1)} ms` }; return nesne;
}
function cek(c: Cekim) {
  const s = kur(c.sahne); s.ay.visible = c.ayrinti !== false; zamanUygula(c.zaman);
  const a = ((c.aci ?? 25) * Math.PI) / 180, e = ((c.yuk ?? 24) * Math.PI) / 180, h = new THREE.Vector3(c.hx ?? 0, c.hy ?? 6, c.hz ?? 0), kam = new THREE.PerspectiveCamera(c.fov ?? 38, innerWidth / innerHeight, 1, 5000); kam.position.set(h.x + Math.sin(a) * Math.cos(e) * c.uz, h.y + Math.sin(e) * c.uz, h.z + Math.cos(a) * Math.cos(e) * c.uz); kam.lookAt(h); ISIK.uKam.value.copy(kam.position);
  const R = Math.min(260, 60 + c.uz * 0.7), gk = new THREE.OrthographicCamera(-R, R, R, -R, 1, 2400), gu = ISIK.uGunes.value; gk.position.copy(h).addScaledVector(gu, 1200); gk.lookAt(h); gk.updateMatrixWorld(); gk.updateProjectionMatrix();
  ISIK.uGolgeMA.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(gk.projectionMatrix).multiply(gk.matrixWorldInverse); ISIK.uGolgeVar.value.set(0, 0, 1 / G, 1 / G);
  for (const m of s.ag) m.material = m.userData.golge; r.setRenderTarget(golgeH); r.clear(); r.render(s.sahne, gk); r.setRenderTarget(null); for (const m of s.ag) m.material = m.userData.isik;
  ISIK.uGolgeA.value = ISIK.uGolgeB.value = golgeH.depthTexture!; ISIK.uGolgeVar.value.x = 1; const f = ISIK.uPusRenk.value, uf = c.zaman === 'gece' ? [0.03, 0.05, 0.11] : [f.x, f.y, f.z]; r.setClearColor(new THREE.Color().setRGB(uf[0] ** 0.45, uf[1] ** 0.45, uf[2] ** 0.45, THREE.LinearSRGBColorSpace)); r.render(s.sahne, kam); return s.bilgi;
}
/** TS ile GLSL aynı katmanı veriyor mu; 1000 bina ne kadar sürüyor */
function olc() {
  const N = 1024, gir = `int k=int(gl_FragCoord.y)*${N}+int(gl_FragCoord.x),t=int(tohumSayi(k,1,1)%12u),s=int(tohumSayi(k,2,2)&0x3fffffu),tur=int(tohumSayi(k,3,3)%4u); float L=float(tohumSayi(k,4,4)%6000u)*.01+.003,H=2.5+float(tohumSayi(k,5,5)%5000u)*.01+.003; int n=cepheAksSayisi(t,L),m=cepheKatSayisi(t,H),a=n>0?int(tohumSayi(k,6,6)%uint(n)):0,q=int(tohumSayi(k,7,7)%uint(m)); int c=cepheKatman(t,s,a,n,q,m,tur); vec3 b=cepheBoya(t,s,a,n,q,m,vec3(.8,.7,.6));`;
  const hedef = new THREE.WebGLRenderTarget(N, N), m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...ISIK }, vertexShader: 'void main(){gl_Position=vec4(position.xy*2.,0.,1.);}', fragmentShader: `${ISIK_GLSL}${CEPHE_GLSL}out vec4 o; void main(){${gir} o=vec4(float(c),float(n),float(m)+(cepheAyna(s,a,q,c)?100.:0.)+(cepheYanik(t,s,a,q,c)?50.:0.),floor(b.y*200.+.5))/255.; }` });
  const sh = new THREE.Scene(); sh.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m)); r.setRenderTarget(hedef); r.render(sh, new THREE.Camera()); const px = new Uint8Array(N * N * 4); r.readRenderTargetPixels(hedef, 0, 0, N, N, px); r.setRenderTarget(null); let fark = 0; const say = new Array(96).fill(0);
  for (let k = 0; k < N * N; k++) { const t = tohumSayi(k, 1, 1) % 12, s = tohumSayi(k, 2, 2) & 0x3fffff, tur = tohumSayi(k, 3, 3) % 4, L = (tohumSayi(k, 4, 4) % 6000) * 0.01 + 0.003, H = 2.5 + (tohumSayi(k, 5, 5) % 5000) * 0.01 + 0.003, n = cepheAksSayisi(t, L), kt = cepheKatSayisi(t, H), a = n ? tohumSayi(k, 6, 6) % n : 0, q = tohumSayi(k, 7, 7) % kt, c = cepheKatman(t, s, a, n, q, kt, tur), b = cepheBoya(t, s, a, n, q, kt, [0.8, 0.7, 0.6]); say[c]++; if (px[k * 4] !== c || px[k * 4 + 1] !== n || px[k * 4 + 2] !== kt + (cepheAyna(s, a, q, c) ? 100 : 0) + (cepheYanik(t, s, a, q, c) ? 50 : 0) || Math.abs(px[k * 4 + 3] - Math.floor(b[1] * 200 + 0.5)) > 1) fark++; }
  const M: Bina[] = []; const dag = [0, 0, 0, 0, 0, 1, 1, 1, 4, 4, 4, 11, 11, 2, 3, 5, 9, 8, 10, 6]; for (let i = 0; M.length < 1000; i++) sokak(M, i * 40, dag, 150, 500 + i); M.length = 1000; const sure: number[] = []; let uc3 = 0; const Y = new AyrintiYazici(); for (let k = 0; k < 6; k++) { const t0 = performance.now(); for (const b of M) Y.ekle(b); uc3 = Y.ucgen; Y.bitir(0, 0).dispose(); sure.push(Math.round((performance.now() - t0) * 10) / 10); }
  const tz = TARZLAR.map((T, i) => { const B = M.filter((b) => b.tarz === i); for (const b of B) Y.ekle(b); const u = Y.ucgen; Y.bitir(0, 0).dispose(); return `${T.ad} ${B.length ? Math.round(u / B.length) : '-'}`; });
  return { esitlikFarki: fark, denenen: N * N, kullanilmayanKatman: say.flatMap((v, i) => (v ? [] : [i])), binaBasinaUcgen: Math.round(uc3 / 1000), binSureMs: sure, tarzUcgen: tz.join(' · ') };
}
const W = window as unknown as Record<string, unknown>;
W.baslat = async (boy: 256 | 128) => { const v: Record<string, ArrayBuffer> = {}; for (const a of ['cephe-renk.webp', 'cephe-veri.webp', 'cephe-normal.webp']) v[a] = await (await fetch('/varlik/' + a)).arrayBuffer(); const t0 = performance.now(), d = await cepheDokulari(v, boy); DOKU.uCepheRenk.value = d.renk; DOKU.uCepheVeri.value = d.veri; return performance.now() - t0; };
W.cek = cek; W.olc = olc; W.hazir = true;

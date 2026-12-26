/**
 * Ateş dünyaları: ortak gezegenin sağında ve solunda, onun biçiminde (üstü düzlenmiş küre, platform, LED kenar) iki dünya.
 * Yüzeyde akan kor çatlakları (tek shader), platformda ve yamaçlarda titreyen alevler, yükselen kıvılcımlar, hafif duman.
 * Performans: ışık eklenmez, gölge yok; her dünya ~9 çizim çağrısı. Alevler/kıvılcım/duman nokta (Points) shader'ıdır.
 * Sağdaki dünyadan (Volkan) soldakine (Ferhat) arada bir kuyruklu yıldız gibi alev topu uçar; soldaki dünyadan kalkan füze onu havada vurur, top hiç varamaz.
 * İki dünyanın yörüngesinde süren serinin set sayısı biçiminde birer kaya döner (skorKayasi.ts).
 * Ayarlar "ortak_sahne" tablosunun "ates_dunyalari" satırından gelir (iki panelde de aynı).
 */
import * as THREE from 'three';
import type { SahneAyar } from '../ortak/sahne';
import { skorKayasiKur } from './skorKayasi';
import { adEtiketi, birlestir, type Kalite, type Parca } from './yardimci';

// Kor yüzeyi: koyu kabuk, aralarında parlayan, yavaşça nabız atan çatlaklar; kenarda kor parıltısı
const KOR_VS = /* glsl */`
varying vec3 vP; varying vec3 vN; varying vec3 vV;
void main(){
  vP = position; vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
const KOR_FS = /* glsl */`
uniform float uZaman; uniform float uOlcek; uniform float uDisk; uniform vec3 uKabuk; uniform vec3 uKor; uniform vec3 uParlak;
varying vec3 vP; varying vec3 vN; varying vec3 vV;
float g(vec3 p){ return sin(p.x * 1.7 + sin(p.z * 2.3 + uZaman * 0.25)) * 0.5 + sin(p.y * 2.9 + p.x * 1.1 - uZaman * 0.18) * 0.3 + sin(p.z * 3.7 + p.y * 1.9) * 0.2; }
void main(){
  vec3 p = vP * uOlcek;
  float n = g(p) + 0.5 * g(p * 2.13 + 3.1) + 0.25 * g(p * 4.37 + 7.3);
  float catlak = 1.0 - smoothstep(0.0, 0.16, abs(n));
  float ince = 1.0 - smoothstep(0.0, 0.05, abs(n));
  float nabiz = 0.7 + 0.3 * sin(uZaman * 1.6 + n * 7.0 + p.y);
  float leke = smoothstep(0.35, 0.9, g(p * 0.6 + 11.0)); // geniş kor gölleri
  vec3 renk = uKabuk * (0.75 + 0.25 * g(p * 6.0));
  renk = mix(renk, uKor, clamp(catlak * nabiz + leke * 0.45 * uDisk, 0.0, 1.0));
  renk += uParlak * ince * nabiz * 0.9;
  float kenar = pow(1.0 - max(0.0, dot(normalize(vN), normalize(vV))), 2.2) * (1.0 - uDisk);
  renk += uKor * kenar * 0.8;
  gl_FragColor = vec4(renk, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Alev: titreyen, yukarı incelen damla; boyu uzaklıkla ölçeklenir
const ALEV_VS = /* glsl */`
uniform float uZaman; uniform float uEkran; uniform float uBoyut; attribute float aFaz; attribute float aBoy; varying float vTit;
void main(){
  float tit = 0.72 + 0.28 * sin(uZaman * 9.0 + aFaz) * sin(uZaman * 6.1 + aFaz * 1.7);
  vTit = tit;
  vec3 p = position; p.y += 0.12 * aBoy * sin(uZaman * 5.0 + aFaz);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uBoyut * aBoy * tit * projectionMatrix[1][1] * uEkran * 0.5 / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const ALEV_FS = /* glsl */`
uniform vec3 uAlt; uniform vec3 uUst; varying float vTit;
void main(){
  vec2 c = gl_PointCoord - 0.5; float y = -c.y;
  float gen = mix(0.42, 0.08, clamp(y + 0.5, 0.0, 1.0));
  float d = length(vec2(c.x / gen, (y + 0.2) / 0.62));
  float a = smoothstep(1.0, 0.12, d); if (a < 0.01) discard;
  vec3 col = mix(uAlt, uUst, smoothstep(0.9, 0.05, d));
  gl_FragColor = vec4(col * a * (0.85 + vTit * 0.6), a);
}`;
// Kor parıltısı: alevlerin altında yumuşak hale
const PARILTI_FS = /* glsl */`
uniform vec3 uAlt; varying float vTit;
void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.0) * 0.5 * vTit; if (a < 0.004) discard; gl_FragColor = vec4(uAlt * a, a); }`;
// Kıvılcım ve duman: başlangıç noktasından yukarı süzülür, döngüde yeniden doğar (CPU'da güncelleme yok)
const YUKSEL_VS = /* glsl */`
uniform float uZaman; uniform float uEkran; uniform float uBoyut; uniform float uYukari; uniform float uHiz; uniform float uBuyu;
attribute float aFaz; varying float vF;
void main(){
  float f = fract(uZaman * uHiz + aFaz);
  vF = f;
  vec3 p = position + vec3(sin(uZaman * 1.3 + aFaz * 20.0) * 0.6 * f, f * uYukari, cos(uZaman * 1.1 + aFaz * 17.0) * 0.6 * f);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uBoyut * (1.0 + uBuyu * f) * projectionMatrix[1][1] * uEkran * 0.5 / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const KIVILCIM_FS = /* glsl */`
uniform vec3 uRenk; varying float vF;
void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.2, 1.0, d)) * (1.0 - vF) * smoothstep(0.0, 0.08, vF); if (a < 0.01) discard; gl_FragColor = vec4(uRenk * a, a); }`;
const DUMAN_FS = /* glsl */`
uniform vec3 uRenk; uniform float uOpak; varying float vF;
void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 1.6) * uOpak * sin(vF * 3.14159); if (a < 0.004) discard; gl_FragColor = vec4(uRenk, a); }`;

type Dunya = { kok: THREE.Object3D; guncelle(s: number, dt: number, kamera: THREE.Camera): void; skor?(n: number): void };
/** Süren serideki set sayıları */
export type SeriSkor = { ferhat: number; volkan: number };

// Alev topu: kuyruklu yıldız gibi yay çizerek uçan kor. Baş + kuyruk tek Points; konumlar shader'da ikinci derece
// Bezier eğrisinden hesaplanır (her karede yalnız birkaç uniform değişir, tampon güncellemesi yok).
const TOP_VS = /* glsl */`
uniform float uF; uniform float uKuyruk; uniform vec3 uP0; uniform vec3 uP1; uniform vec3 uP2;
uniform float uZaman; uniform float uEkran; uniform float uBoyut; uniform float uYay;
attribute float aGeri; attribute float aFaz; attribute float aBoy; varying float vG; varying float vA; varying float vHale;
vec3 bez(float f){ float u = 1.0 - f; return u * u * uP0 + 2.0 * u * f * uP1 + f * f * uP2; }
void main(){
  float f = uF - aGeri * uKuyruk;
  vG = aGeri; vHale = step(20.0, aBoy);
  if (f < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; return; }
  vec3 p = bez(f);
  vec3 t = normalize(bez(min(f + 0.01, 1.0)) - bez(max(f - 0.01, 0.0)) + vec3(1e-4));
  vec3 n1 = normalize(cross(t, vec3(0.0, 1.0, 0.0)) + vec3(1e-4)); vec3 n2 = cross(t, n1);
  float ac = aFaz * 6.2832 + uZaman * (2.0 + aFaz * 3.0);
  float yay = aGeri * aGeri * uYay * (0.35 + 0.65 * fract(aFaz * 7.31));
  p += (n1 * cos(ac) + n2 * sin(ac)) * yay + vec3(0.0, aGeri * aGeri * uYay * 0.5, 0.0);
  vA = smoothstep(0.0, 0.05, f) * pow(1.0 - aGeri, 1.4);
  float tit = 0.8 + 0.2 * sin(uZaman * 31.0 + aFaz * 50.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uBoyut * aBoy * tit * (1.0 - 0.55 * aGeri) * projectionMatrix[1][1] * uEkran * 0.5 / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const TOP_FS = /* glsl */`
uniform vec3 uBeyaz; uniform vec3 uSari; uniform vec3 uTuruncu; uniform vec3 uKirmizi; varying float vG; varying float vA; varying float vHale;
void main(){
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = mix(1.0 - smoothstep(0.15, 1.0, d), pow(max(0.0, 1.0 - d), 2.4) * 0.55, vHale) * vA; if (a < 0.004) discard;
  vec3 col = mix(uBeyaz, uSari, smoothstep(0.0, 0.08, vG + d * 0.12));
  col = mix(col, uTuruncu, smoothstep(0.08, 0.35, vG));
  col = mix(col, uKirmizi, smoothstep(0.35, 0.8, vG));
  col = mix(col, uTuruncu, vHale * 0.6);
  gl_FragColor = vec4(col * a * 1.6, a);
}`;
const TOP_DUMAN_FS = /* glsl */`
uniform vec3 uRenk; varying float vG; varying float vA;
void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 1.8) * 0.2 * vA * smoothstep(0.05, 0.3, vG) / max(0.2, pow(1.0 - vG, 1.4)); if (a < 0.004) discard; gl_FragColor = vec4(uRenk, min(a, 0.22)); }`;
// Çarpma: hedefte parlama, yukarı saçılan kıvılcımlar ve yerde genişleyen kor halkası
const CARP_VS = /* glsl */`
uniform float uV; uniform vec3 uMerkez; uniform float uEkran; uniform float uBoyut; uniform float uMenzil;
attribute float aFaz; attribute float aBoy; varying float vA; varying float vF;
void main(){
  float v = uV; vF = aFaz;
  float yol = 1.0 - pow(1.0 - v, 2.6);
  vec3 p = uMerkez + position * yol * uMenzil * (0.55 + 0.45 * aFaz) - vec3(0.0, v * v * uMenzil * 0.35 * step(0.01, length(position)), 0.0);
  vA = pow(1.0 - v, 1.6) * (aBoy > 20.0 ? (1.0 - smoothstep(0.0, 0.5, v)) * 1.4 : 1.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uBoyut * aBoy * (aBoy > 20.0 ? 0.6 + v * 1.4 : 1.0 - 0.5 * v) * projectionMatrix[1][1] * uEkran * 0.5 / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const CARP_FS = /* glsl */`
uniform vec3 uSari; uniform vec3 uTuruncu; varying float vA; varying float vF;
void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 1.8) * vA; if (a < 0.004) discard; gl_FragColor = vec4(mix(uSari, uTuruncu, smoothstep(0.15, 0.85, d + vF * 0.35)), min(1.0, a * 1.2)); }`;

type Uc = { kok: THREE.Vector3; taban: number; r: number };
/** Top yolun bu kadarını alınca vurulur; füze bundan önce kalkar */
const VURUS = 0.64, FUZE_KALKIS = 0.2;
const bezier = (o: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, f: number) => { const u = 1 - f; return o.set(0, 0, 0).addScaledVector(a, u * u).addScaledVector(b, 2 * u * f).addScaledVector(c, f * f); };
/** Füze: burnu +y; boyu 1 */
function fuzeAgi(govde: string, serit: string) {
  const p: Parca[] = [[new THREE.CylinderGeometry(0.075, 0.085, 0.62, 16).translate(0, 0, 0), govde], [new THREE.ConeGeometry(0.075, 0.24, 16).translate(0, 0.43, 0), serit], [new THREE.CylinderGeometry(0.079, 0.079, 0.05, 16).translate(0, 0.2, 0), '#20262e'], [new THREE.CylinderGeometry(0.085, 0.087, 0.06, 16).translate(0, -0.18, 0), serit], [new THREE.CylinderGeometry(0.05, 0.075, 0.1, 12).translate(0, -0.35, 0), '#2a2f36']];
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; p.push([new THREE.BoxGeometry(0.13, 0.2, 0.014).translate(0.13, -0.24, 0).rotateY(a), serit]); p.push([new THREE.BoxGeometry(0.06, 0.07, 0.012).translate(0.095, 0.11, 0).rotateY(a), '#20262e']); }
  return birlestir(p);
}
/** Kaynak dünyanın platformundan hedef dünyaya arada bir alev topu; hedef dünyadan kalkan füze onu havada vurur (iç birimler). */
function alevTopuKur(kalite: Kalite, OL: number, kaynak: Uc, hedef: Uc, d: SahneAyar['ates_dunyalari']['liste'][number], h: SahneAyar['ates_dunyalari']['liste'][number], ayar: SahneAyar['ates_dunyalari']) {
  const dusuk = kalite === 'dusuk', c = (h: string) => new THREE.Color(h);
  const grup = new THREE.Group(); grup.name = 'AlevTopu';
  const zaman = { value: 0 }, ekran = { value: 800 }, v2 = new THREE.Vector2();
  const P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3();
  const ortak = { uF: { value: 0 }, uKuyruk: { value: 0.24 }, uP0: { value: P0 }, uP1: { value: P1 }, uP2: { value: P2 }, uZaman: zaman, uEkran: ekran };
  const nokta = (geri: number[], faz: number[], boy: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Array(geri.length * 3).fill(0), 3));
    g.setAttribute('aGeri', new THREE.Float32BufferAttribute(geri, 1)); g.setAttribute('aFaz', new THREE.Float32BufferAttribute(faz, 1)); g.setAttribute('aBoy', new THREE.Float32BufferAttribute(boy, 1));
    return g;
  };
  // Baş (çekirdek + hale) ve kuyruk
  const N = dusuk ? 64 : 140, geri: number[] = [0, 0], faz: number[] = [0, 0.5], boy: number[] = [12, 52];
  for (let i = 0; i < N; i++) { const k = Math.pow((i + 1) / N, 1.25); geri.push(k); faz.push(Math.random()); boy.push(3.4 + Math.random() * 5 * (1 - k * 0.5)); }
  const top = new THREE.Points(nokta(geri, faz, boy), new THREE.ShaderMaterial({
    uniforms: { ...ortak, uBoyut: { value: 1.25 * OL }, uYay: { value: 9 }, uBeyaz: { value: c('#fffbe8') }, uSari: { value: c(d.alevUst) }, uTuruncu: { value: c('#ff7a18') }, uKirmizi: { value: c(d.alevAlt) } },
    vertexShader: TOP_VS, fragmentShader: TOP_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  top.onBeforeRender = (r) => { ekran.value = r.getDrawingBufferSize(v2).y; };
  // Kuyruğun arkasında incecik duman
  const ND = dusuk ? 14 : 28, dg: number[] = [], df: number[] = [], db: number[] = [];
  for (let i = 0; i < ND; i++) { dg.push(0.15 + 0.85 * (i / ND)); df.push(Math.random()); db.push(6 + Math.random() * 5); }
  const duman = new THREE.Points(nokta(dg, df, db), new THREE.ShaderMaterial({
    uniforms: { ...ortak, uKuyruk: { value: 0.42 }, uBoyut: { value: 1.6 * OL }, uYay: { value: 16 }, uRenk: { value: c(d.duman) } },
    vertexShader: TOP_VS, fragmentShader: TOP_DUMAN_FS, transparent: true, depthWrite: false,
  }));
  // Havadaki patlama: her yöne saçılan korlar, eğik bir düzlemde genişleyen halka ve parlama
  const VUR = new THREE.Vector3(), NC = dusuk ? 60 : 150, cp: number[] = [0, 0, 0], cf: number[] = [0], cb: number[] = [105];
  for (let i = 0; i < NC; i++) {
    const a = Math.random() * Math.PI * 2;
    if (i % 3 === 0) { cp.push(Math.cos(a) * 1.25, Math.sin(a) * 0.42, Math.sin(a) * 1.1); cb.push(3.4); cf.push(1); }
    else { const v = new THREE.Vector3().randomDirection(); cp.push(v.x, v.y, v.z); cb.push(2.4 + Math.random() * 4.6); cf.push(Math.random()); }
  }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cg.setAttribute('aFaz', new THREE.Float32BufferAttribute(cf, 1)); cg.setAttribute('aBoy', new THREE.Float32BufferAttribute(cb, 1));
  const carpU = { uV: { value: 0 }, uMerkez: { value: VUR }, uEkran: ekran, uBoyut: { value: 1.25 * OL }, uMenzil: { value: 38 }, uSari: { value: c('#fff1b0') }, uTuruncu: { value: c(d.alevAlt) } };
  // Normal karışım: kırmızı-turuncu saçılma sarı zeminde de seçilsin
  const carp = new THREE.Points(cg, new THREE.ShaderMaterial({ uniforms: carpU, vertexShader: CARP_VS, fragmentShader: CARP_FS, transparent: true, depthWrite: false }));
  carp.onBeforeRender = (r) => { ekran.value = r.getDrawingBufferSize(v2).y; };
  for (const o of [top, duman, carp]) { o.frustumCulled = false; o.renderOrder = 11; o.visible = false; grup.add(o); }
  duman.renderOrder = 10;
  // Füze ve ardındaki iz
  const F0 = new THREE.Vector3(), F1 = new THREE.Vector3(), fuze = new THREE.Mesh(fuzeAgi('#f2efe6', h.led), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15, emissive: '#ffffff', emissiveIntensity: 0.16 })), FB = 15;
  const NF = dusuk ? 40 : 90, fg: number[] = [0, 0], ff: number[] = [0, 0.5], fb: number[] = [7, 30]; for (let i = 0; i < NF; i++) { const k = Math.pow((i + 1) / NF, 1.15); fg.push(k); ff.push(Math.random()); fb.push(2.6 + Math.random() * 2.6 * (1 - k * 0.4)); }
  const izU = { ...ortak, uF: { value: 0 }, uP0: { value: F0 }, uP1: { value: F1 }, uP2: { value: VUR } };
  const alevIz = new THREE.Points(nokta(fg, ff, fb), new THREE.ShaderMaterial({ uniforms: { ...izU, uKuyruk: { value: 0.3 }, uBoyut: { value: 1.05 * OL }, uYay: { value: 3 }, uBeyaz: { value: c('#ffffff') }, uSari: { value: c('#fff0b8') }, uTuruncu: { value: c(h.alevUst) }, uKirmizi: { value: c(h.alevAlt) } }, vertexShader: TOP_VS, fragmentShader: TOP_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const ig: number[] = [], jf: number[] = [], ib: number[] = [], NI = dusuk ? 22 : 48; for (let i = 0; i < NI; i++) { ig.push(0.04 + 0.96 * (i / NI)); jf.push(Math.random()); ib.push(4.5 + Math.random() * 3.5); }
  const dumanIz = new THREE.Points(nokta(ig, jf, ib), new THREE.ShaderMaterial({ uniforms: { ...izU, uKuyruk: { value: 0.75 }, uBoyut: { value: 1.3 * OL }, uYay: { value: 5 }, uRenk: { value: c('#d9d4c8') } }, vertexShader: TOP_VS, fragmentShader: TOP_DUMAN_FS, transparent: true, depthWrite: false }));
  for (const o of [fuze, alevIz, dumanIz]) { o.frustumCulled = false; o.visible = false; grup.add(o); } alevIz.renderOrder = 11; dumanIz.renderOrder = 10; fuze.scale.setScalar(FB);
  const YUKARI = new THREE.Vector3(0, 1, 0), ta = new THREE.Vector3(), tb = new THREE.Vector3();

  const CARPMA = 1.8;
  let basla = -1, sonraki = -1;
  const bekle = () => ayar.topAralik * (0.55 + Math.random() * 0.9);
  const firlat = (s: number) => {
    const a = Math.random() * Math.PI * 2;
    P0.copy(kaynak.kok).add(new THREE.Vector3(Math.cos(a) * kaynak.r * 0.3, kaynak.taban + 4, Math.sin(a) * kaynak.r * 0.3));
    const b = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * hedef.r * 0.6;
    P2.copy(hedef.kok).add(new THREE.Vector3(Math.cos(b) * rr, hedef.taban + 0.6, Math.sin(b) * rr));
    const yuk = Math.max(P0.y, P2.y) + P0.distanceTo(P2) * (0.32 + Math.random() * 0.14);
    P1.set((P0.x + P2.x) / 2 + (Math.random() - 0.3) * 40, yuk, (P0.z + P2.z) / 2 + (Math.random() - 0.5) * 140);
    // Vuruş noktası bellidir; füze platformdan dik kalkıp oraya kıvrılır
    bezier(VUR, P0, P1, P2, VURUS); const q = Math.random() * Math.PI * 2; F0.copy(hedef.kok).add(ta.set(Math.cos(q) * hedef.r * 0.35, hedef.taban + 1, Math.sin(q) * hedef.r * 0.35)); F1.set(F0.x + (VUR.x - F0.x) * 0.12, Math.max(VUR.y, F0.y) + 6, F0.z + (VUR.z - F0.z) * 0.12);
    basla = s;
  };
  return {
    grup,
    guncelle(s: number) {
      zaman.value = s;
      if (sonraki < 0) sonraki = s + 2 + Math.random() * 2;
      if (basla < 0) { if (s >= sonraki) firlat(s); else return; }
      const sure = ayar.topSure, gecen = s - basla, vurus = Math.pow(VURUS, 1 / 1.3) * sure, kalkis = FUZE_KALKIS * vurus;
      if (gecen < vurus) {
        ortak.uF.value = Math.pow(gecen / sure, 1.3); top.visible = duman.visible = true; carp.visible = false;
        const k = (gecen - kalkis) / (vurus - kalkis); fuze.visible = alevIz.visible = dumanIz.visible = k > 0;
        if (k > 0) { const f = Math.pow(k, 1.55); izU.uF.value = f; bezier(fuze.position, F0, F1, VUR, f); bezier(ta, F0, F1, VUR, Math.min(1, f + 0.01)); bezier(tb, F0, F1, VUR, Math.max(0, f - 0.01)); fuze.quaternion.setFromUnitVectors(YUKARI, ta.sub(tb).normalize()); }
      } else if (gecen < vurus + CARPMA) {
        top.visible = duman.visible = fuze.visible = alevIz.visible = false; carp.visible = true; carpU.uV.value = (gecen - vurus) / CARPMA;
      } else { carp.visible = dumanIz.visible = false; basla = -1; sonraki = s + bekle(); }
    },
  };
}

/** Bir ateş dünyası (iç birimler; kök sahnede OL kat büyütülür). Rastgelelik tohumludur: iki panelde aynı görünür. */
function atesDunyasiKur(kalite: Kalite, R: number, OL: number, d: SahneAyar['ates_dunyalari']['liste'][number], ayar: SahneAyar['ates_dunyalari'], tohum0: number): Dunya {
  let tohum = tohum0;
  const rnd = () => { tohum = (tohum * 9301 + 49297) % 233280; return tohum / 233280; };
  const dusuk = kalite === 'dusuk', seg = dusuk ? 40 : 72;
  const kok = new THREE.Group();
  const TABAN_R = R / 1.32, TABAN_H = Math.sqrt(R ** 2 - TABAN_R ** 2);
  const kesik = Math.acos((TABAN_H - 0.4) / R);
  const c = (h: string) => new THREE.Color(h);
  const zaman = { value: 0 };
  const korM = (disk: boolean) => new THREE.ShaderMaterial({
    uniforms: { uZaman: zaman, uOlcek: { value: 3.2 / R }, uDisk: { value: disk ? 1 : 0 }, uKabuk: { value: c(d.kabuk) }, uKor: { value: c(d.kor) }, uParlak: { value: c(d.parlak) } },
    vertexShader: KOR_VS, fragmentShader: KOR_FS,
  });

  // Gövde (yavaşça döner) ve atmosfer
  const kure = new THREE.Mesh(new THREE.SphereGeometry(R, seg, seg / 2, 0, Math.PI * 2, kesik, Math.PI - kesik), korM(false));
  kok.add(kure);
  const atmU = { uKes: { value: TABAN_H }, uRenk: { value: c(d.atmosfer) } };
  kok.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.1, seg / 2, seg / 4), new THREE.ShaderMaterial({
    uniforms: atmU, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN; varying float vY; void main(){ vN = normalize(normalMatrix * normal); vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform float uKes; uniform vec3 uRenk; varying vec3 vN; varying float vY; void main(){ float i = pow(max(0.0, 0.74 - dot(vN, vec3(0.0,0.0,1.0))), 2.2); float kes = smoothstep(uKes + 6.0, uKes - 6.0, vY); gl_FragColor = vec4(uRenk * i * 2.2 * kes, i * kes); }',
  })));

  // Platform: kor gölü, bazalt pervaz, yan duvar, LED kenar
  const taban = new THREE.Group(); taban.position.y = TABAN_H; kok.add(taban);
  const segT = dusuk ? 64 : 128;
  taban.add(new THREE.Mesh(new THREE.CircleGeometry(TABAN_R - 0.15, segT).rotateX(-Math.PI / 2), korM(true)));
  taban.add(new THREE.Mesh(new THREE.TorusGeometry(TABAN_R - 0.3, 0.55, 8, segT).rotateX(Math.PI / 2).translate(0, 0.1, 0), new THREE.MeshStandardMaterial({ color: d.pervaz, roughness: 0.95, emissive: d.kor, emissiveIntensity: 0.12 })));
  taban.add(new THREE.Mesh(new THREE.CylinderGeometry(TABAN_R + 0.1, TABAN_R + 0.1, 0.8, segT, 1, true).translate(0, -0.4, 0), new THREE.MeshBasicMaterial({ color: c(d.pervaz).multiplyScalar(0.6) })));
  taban.add(new THREE.Mesh(new THREE.TorusGeometry(TABAN_R + 0.15, 0.16, 6, segT * 2).rotateX(Math.PI / 2).translate(0, 0.05, 0), new THREE.MeshBasicMaterial({ color: d.led, toneMapped: false })));

  // Alevler: platformda dağınık ocaklar ve pervaz boyunca halka; yamaçlarda (kürenin üst yarısı) seyrek alevler
  const ALEV = Math.round((dusuk ? 46 : 84) * ayar.alev);
  const pos: number[] = [], faz: number[] = [], boy: number[] = [];
  const parP: number[] = [], parF: number[] = [], parB: number[] = [];
  const ekle = (x: number, y: number, z: number, b: number) => { pos.push(x, y + b * 0.42, z); faz.push(rnd() * 30); boy.push(b); };
  for (let i = 0; i < ALEV; i++) {
    const tur = rnd();
    if (tur < 0.55) { // platform
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (TABAN_R - 2.5);
      const b = 3.2 + rnd() * 4.2; ekle(Math.cos(a) * r, TABAN_H + 0.1, Math.sin(a) * r, b);
      if (i % 3 === 0) { parP.push(Math.cos(a) * r, TABAN_H + 0.6, Math.sin(a) * r); parF.push(rnd() * 30); parB.push(b * 2.6); }
    } else if (tur < 0.75) { // pervaz halkası
      const a = rnd() * Math.PI * 2, r = TABAN_R - 0.8;
      ekle(Math.cos(a) * r, TABAN_H + 0.3, Math.sin(a) * r, 2.4 + rnd() * 2.6);
    } else { // yamaç: kürenin üst kısmında, yüzeye oturmuş
      const a = rnd() * Math.PI * 2, el = 0.15 + rnd() * 0.7; // yükseklik açısı (0: ekvator)
      const yy = Math.sin(el) * R * 0.98, rr = Math.cos(el) * R * 0.98;
      if (yy > TABAN_H - 1) continue;
      ekle(Math.cos(a) * rr, yy, Math.sin(a) * rr, 2.6 + rnd() * 3);
    }
  }
  const v2 = new THREE.Vector2();
  const ekran = { value: 800 };
  const noktalar = (p: number[], f: number[], b: number[], fs: string, uni: Record<string, THREE.IUniform>, sira: number) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aFaz', new THREE.Float32BufferAttribute(f, 1)); g.setAttribute('aBoy', new THREE.Float32BufferAttribute(b, 1));
    const o = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uZaman: zaman, uEkran: ekran, ...uni }, vertexShader: ALEV_VS, fragmentShader: fs, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    o.renderOrder = sira; o.frustumCulled = false; kok.add(o); return o;
  };
  const alev = noktalar(pos, faz, boy, ALEV_FS, { uBoyut: { value: 1.35 * OL }, uAlt: { value: c(d.alevAlt) }, uUst: { value: c(d.alevUst) } }, 7);
  noktalar(parP, parF, parB, PARILTI_FS, { uBoyut: { value: 1.2 * OL }, uAlt: { value: c(d.kor) } }, 6);
  alev.onBeforeRender = (r) => { ekran.value = r.getDrawingBufferSize(v2).y; };

  // Kıvılcımlar ve duman (platformdan yükselir)
  const yukselen = (adet: number, fs: string, uni: Record<string, THREE.IUniform>, blend: THREE.Blending, sira: number) => {
    const p: number[] = [], f: number[] = [];
    for (let i = 0; i < adet; i++) { const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (TABAN_R - 3); p.push(Math.cos(a) * r, TABAN_H + 1, Math.sin(a) * r); f.push(rnd()); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aFaz', new THREE.Float32BufferAttribute(f, 1));
    const o = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uZaman: zaman, uEkran: ekran, ...uni }, vertexShader: YUKSEL_VS, fragmentShader: fs, transparent: true, depthWrite: false, blending: blend }));
    o.renderOrder = sira; o.frustumCulled = false; kok.add(o); return o;
  };
  yukselen(Math.round((dusuk ? 30 : 60) * ayar.alev), KIVILCIM_FS, { uBoyut: { value: 0.9 * OL }, uYukari: { value: R * 0.55 }, uHiz: { value: 0.32 }, uBuyu: { value: -0.5 }, uRenk: { value: c(d.parlak) } }, THREE.AdditiveBlending, 8);
  const DUMAN = Math.round((dusuk ? 8 : 16) * ayar.duman);
  if (DUMAN > 0) yukselen(DUMAN, DUMAN_FS, { uBoyut: { value: 9 * OL }, uYukari: { value: R * 0.8 }, uHiz: { value: 0.05 }, uBuyu: { value: 2.2 }, uRenk: { value: c(d.duman) }, uOpak: { value: 0.22 } }, THREE.NormalBlending, 9);

  // Adı (her zaman okunur, platformun üstünde)
  const ad = adEtiketi(d.ad, d.adRenk); ad.scale.set(46 * 0.85, 9.6 * 0.85, 1); ad.position.y = TABAN_H + R * 0.62 + 10; ad.renderOrder = 10; kok.add(ad);

  return {
    kok,
    guncelle(s: number, dt: number) { zaman.value = s; kure.rotation.y += dt * ayar.donmeHizi; },
  };
}

/**
 * Ateş dünyalarını kurar. Ortak gezegenin iç birimleriyle (R: gezegen.R) yerleştirilir; kök gezegen.olcek kadar büyütülür.
 * taraf "sag" → +x (kameranın sağı), "sol" → −x.
 */
export function atesDunyalariKur(kalite: Kalite, A: SahneAyar) {
  const kok = new THREE.Group(); kok.name = 'AtesDunyalari';
  const ay = A.ates_dunyalari, OL = A.gezegen.olcek;
  kok.scale.setScalar(OL);
  const dunyalar: Dunya[] = [], kayalar: [string, (n: number) => void][] = [];
  if (ay.goster) {
    const R = A.gezegen.R * ay.olcek;
    ay.liste.forEach((d, i) => {
      const yon = d.taraf === 'sol' ? -1 : d.taraf === 'sag' ? 1 : i % 2 ? -1 : 1;
      const w = atesDunyasiKur(kalite, R, OL, d, ay, 131 + i * 977);
      w.kok.position.set(yon * ay.uzaklik, ay.yukseklik, -ay.geri);
      kok.add(w.kok); dunyalar.push(w);
      if (d.id === 'ferhat' || d.id === 'volkan') { const k = skorKayasiKur(kalite, R, OL, d, yon as 1 | -1, 57 + i * 331); w.kok.add(k.kok); dunyalar.push(k); kayalar.push([d.id, (n) => k.skor(n)]); }
    });
    // Sağdaki dünyadan (Volkan) soldakine (Ferhat) arada bir alev topu
    const ki = ay.liste.findIndex((d) => d.taraf === 'sag'), hi = ay.liste.findIndex((d) => d.taraf === 'sol');
    if (ay.alevTopu && ki >= 0 && hi >= 0) {
      const TABAN_H = Math.sqrt(R ** 2 - (R / 1.32) ** 2), uc = (i: number): { kok: THREE.Vector3; taban: number; r: number } => ({ kok: (kok.children[i] as THREE.Object3D).position.clone(), taban: TABAN_H, r: R / 1.32 });
      const t = alevTopuKur(kalite, OL, uc(ki), uc(hi), ay.liste[ki], ay.liste[hi], ay);
      kok.add(t.grup); dunyalar.push({ kok: t.grup, guncelle: (s2) => t.guncelle(s2) });
    }
  }
  /** Kameranın hepsini görebileceği uzaklık (sahne birimi; 0: dünya yok) */
  const kapsam = dunyalar.length ? (ay.uzaklik + A.gezegen.R * ay.olcek * 1.2) * OL : 0;
  return {
    kok, kapsam,
    skor(v: SeriSkor) { for (const [id, f] of kayalar) f(v[id as keyof SeriSkor]); },
    guncelle(t: number, dt: number, kamera: THREE.Camera) { const s = t / 1000; for (const w of dunyalar) w.guncelle(s, dt, kamera); },
    birak() {
      kok.traverse((o) => {
        const ms = o as THREE.Mesh; ms.geometry?.dispose();
        const mats = ms.material ? (Array.isArray(ms.material) ? ms.material : [ms.material]) : [];
        for (const mt of mats) { (mt as THREE.SpriteMaterial).map?.dispose(); mt.dispose(); }
      });
    },
  };
}
export type AtesDunyalari = ReturnType<typeof atesDunyalariKur>;

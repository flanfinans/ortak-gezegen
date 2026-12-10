/**
 * Ateş dünyaları: ortak gezegenin sağında ve solunda, onun biçiminde (üstü düzlenmiş küre, platform, LED kenar) iki dünya.
 * Yüzeyde akan kor çatlakları (tek shader), platformda ve yamaçlarda titreyen alevler, yükselen kıvılcımlar, hafif duman.
 * Performans: ışık eklenmez, gölge yok; her dünya ~9 çizim çağrısı. Alevler/kıvılcım/duman nokta (Points) shader'ıdır.
 * Ayarlar "ortak_sahne" tablosunun "ates_dunyalari" satırından gelir (iki panelde de aynı).
 */
import * as THREE from 'three';
import type { SahneAyar } from '../ortak/sahne';
import { adEtiketi, type Kalite } from './yardimci';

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

type Dunya = { kok: THREE.Object3D; guncelle(s: number, dt: number): void };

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
  const dunyalar: Dunya[] = [];
  if (ay.goster) {
    const R = A.gezegen.R * ay.olcek;
    ay.liste.forEach((d, i) => {
      const yon = d.taraf === 'sol' ? -1 : d.taraf === 'sag' ? 1 : i % 2 ? -1 : 1;
      const w = atesDunyasiKur(kalite, R, OL, d, ay, 131 + i * 977);
      w.kok.position.set(yon * ay.uzaklik, ay.yukseklik, -ay.geri);
      kok.add(w.kok); dunyalar.push(w);
    });
  }
  /** Kameranın hepsini görebileceği uzaklık (sahne birimi; 0: dünya yok) */
  const kapsam = dunyalar.length ? (ay.uzaklik + A.gezegen.R * ay.olcek * 1.2) * OL : 0;
  return {
    kok, kapsam,
    guncelle(t: number, dt: number) { const s = t / 1000; for (const w of dunyalar) w.guncelle(s, dt); },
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

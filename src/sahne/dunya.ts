

/**
 * Ortak gezegen (okyanus gezegeni): üstü düz kesilmiş küre, tamamı okyanus olan platform ve adalar. Bütün ölçüler, yerleşim,
 * renkler ve gece/gündüz ayarları "ortak_sahne" tablosundan (SahneAyar) gelir; burada sabit yerleşim yoktur.
 * Hiçbir dış bağlantı ya da istek yok; dokular tarayıcıda çizilir.
 *
 * Platformun tamamı okyanus (özel gölgelendirici: hafif dalga, güneş yansıması, derinde koyu lacivert, sığda turkuaz, adaların
 * çevresinde beyaz köpük halkası). İki ada: Volkan Adası (kumsal, çimen, palmiyeler, kayalar, ahşap kulübe) ve Ferhat Adası
 * (kumsal, kayalık tepeler, çalılar, palmiyeler, kerpiç kulübe). Kulübelerin önünde temsilî figürler (nefes alır, hafifçe sallanır;
 * üzerine gelince adı görünür). Dokular tarayıcıda çizilir (dış dosya yok).
 *
 * Hafif: ayrıntılar "detay" grubunda (uzaktan gizlenir), gerçek ışık eklenmez (pencere ışıkları parlayan yüzey ve hale),
 * gölgeler yumuşak temas gölgesi dokusuyla.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { adEtiketi, birlestir, buyukTacParcalari, dartTahtasiDokusu, radyal, type Kalite } from './yardimci';
import type { AdaSekli as AdaSekliAyar, SahneAyar } from '../ortak/sahne';

let tohum = 77;
const rnd = () => { tohum = (tohum * 9301 + 49297) % 233280; return tohum / 233280; };
const ara = (a: number, b: number) => a + (b - a) * rnd();

// ---------------------------------------------------------------------------------------------------------------------------
// Dokular (tuvale çizilir)
// ---------------------------------------------------------------------------------------------------------------------------
function tuval(w: number, h: number, ciz: (g: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  ciz(cv.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
const gren = (g: CanvasRenderingContext2D, w: number, h: number, adet: number, a: number) => {
  for (let i = 0; i < adet; i++) { g.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * 0.7})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
};

/** Yatay ahşap tahtalar: tahta başına ton farkı, damarlar, budaklar ve aralarda ince koyu gölge */
const tahtaDoku = (koyu = false) => tuval(512, 512, (g, w, h) => {
  const satir = 8, sh = h / satir;
  for (let i = 0; i < satir; i++) {
    const b = koyu ? 70 + rnd() * 18 : 120 + rnd() * 30;
    g.fillStyle = `rgb(${b + 18},${b * 0.66},${b * 0.4})`; g.fillRect(0, i * sh, w, sh);
    for (let k = 0; k < 14; k++) { // damarlar
      g.strokeStyle = `rgba(${koyu ? 30 : 60},${koyu ? 18 : 35},${koyu ? 8 : 18},${0.18 + rnd() * 0.2})`; g.lineWidth = 0.6 + rnd() * 1.2;
      const y0 = i * sh + rnd() * sh, f = rnd() * 6, gen = 1 + rnd() * 3;
      g.beginPath(); for (let x = 0; x <= w; x += 8) { const y = y0 + Math.sin(x / 40 + f) * gen; if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
    }
    if (rnd() < 0.6) { const x = rnd() * w, y = i * sh + sh * (0.3 + rnd() * 0.4); g.fillStyle = 'rgba(50,28,12,0.55)'; g.beginPath(); g.ellipse(x, y, 7, 4, 0, 0, Math.PI * 2); g.fill(); }
    const ek = rnd() * w; g.fillStyle = 'rgba(20,10,4,0.7)'; g.fillRect(ek, i * sh, 2, sh); // tahta ek yeri
    g.fillStyle = 'rgba(15,8,3,0.85)'; g.fillRect(0, i * sh, w, 2.5); // tahta arası
    g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, i * sh + 2.5, w, 4); // altında ince gölge
    g.fillStyle = 'rgba(255,230,190,0.08)'; g.fillRect(0, (i + 1) * sh - 3, w, 2); // üst kenar ışığı
  }
  gren(g, w, h, 5000, 0.05);
});
/** Kütük kabuğu (dikey çizgiler) */
const kabukDoku = () => tuval(256, 256, (g, w, h) => {
  g.fillStyle = '#5a3c22'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(${rnd() < 0.5 ? '25,14,6' : '120,86,52'},${0.3 + rnd() * 0.4})`; g.lineWidth = 1 + rnd() * 3; const x = rnd() * w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + ara(-8, 8), h / 3, x + ara(-8, 8), h * 0.66, x + ara(-6, 6), h); g.stroke(); }
  gren(g, w, h, 2500, 0.08);
});
/** Kütük kesiti (halkalar) */
const kesitDoku = () => tuval(128, 128, (g, w, h) => {
  g.fillStyle = '#c99a62'; g.fillRect(0, 0, w, h);
  for (let r = 60; r > 2; r -= 4 + rnd() * 3) { g.strokeStyle = `rgba(110,70,35,${0.35 + rnd() * 0.3})`; g.lineWidth = 1.2; g.beginPath(); g.arc(w / 2 + ara(-1, 1), h / 2 + ara(-1, 1), r, 0, Math.PI * 2); g.stroke(); }
  g.strokeStyle = '#4a2f18'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, h / 2, 61, 0, Math.PI * 2); g.stroke();
});
/** Ahşap kaplama çatı (sıra sıra, kaydırmalı padavralar) */
const padavraDoku = () => tuval(512, 512, (g, w, h) => {
  g.fillStyle = '#3a2416'; g.fillRect(0, 0, w, h);
  const sira = 10, sh = h / sira;
  for (let i = 0; i < sira; i++) {
    let x = (i % 2) * -20;
    while (x < w) {
      const pw = 34 + rnd() * 30, b = 52 + rnd() * 26;
      g.fillStyle = `rgb(${b + 14},${b * 0.62},${b * 0.38})`; g.fillRect(x + 1, i * sh, pw - 2, sh - 1);
      for (let k = 0; k < 4; k++) { g.strokeStyle = 'rgba(20,10,4,0.25)'; g.lineWidth = 0.8; const xx = x + rnd() * pw; g.beginPath(); g.moveTo(xx, i * sh); g.lineTo(xx + ara(-2, 2), (i + 1) * sh); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x, i * sh, 2, sh);
      x += pw;
    }
    const gr = g.createLinearGradient(0, i * sh, 0, (i + 1) * sh); gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(0.35, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(255,220,180,0.06)');
    g.fillStyle = gr; g.fillRect(0, i * sh, w, sh);
  }
  gren(g, w, h, 4000, 0.06);
});
/** Taş örgü (baca, ocak) */
const tasDoku = () => tuval(256, 256, (g, w, h) => {
  g.fillStyle = '#5b5650'; g.fillRect(0, 0, w, h);
  const sira = 6, sh = h / sira;
  for (let i = 0; i < sira; i++) {
    let x = (i % 2) * -18;
    while (x < w) { const pw = 30 + rnd() * 26, b = 105 + rnd() * 50; g.fillStyle = `rgb(${b},${b * 0.96},${b * 0.9})`; g.beginPath(); g.roundRect(x + 2, i * sh + 2, pw - 4, sh - 4, 6); g.fill(); x += pw; }
  }
  gren(g, w, h, 4000, 0.1);
});
/** Kil sıva: toprak tonları, lekeler, ince çatlaklar; alt kısım daha koyu */
const kilDoku = () => tuval(512, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#b98a5c'); gr.addColorStop(0.7, '#a97a4e'); gr.addColorStop(1, '#6e4a2c');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const r = 4 + rnd() * 26; g.fillStyle = `rgba(${rnd() < 0.5 ? '90,60,35' : '205,170,125'},${0.06 + rnd() * 0.08})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, r, r * 0.6, rnd() * 3, 0, Math.PI * 2); g.fill(); }
  for (let i = 0; i < 26; i++) { g.strokeStyle = 'rgba(60,38,20,0.35)'; g.lineWidth = 0.8; let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += ara(-12, 12); y += ara(2, 10); g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(200,180,120,0.35)'; g.fillRect(rnd() * w, rnd() * h, ara(3, 7), 1); } // sap parçaları
  gren(g, w, h, 9000, 0.07);
});
/** Saz çatı: yoğun, lifli saman çizgileri; alt kenarı düzensiz (saydam) */
const sazDoku = () => tuval(512, 512, (g, w, h) => {
  g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, w, h);
  g.fillStyle = '#7a5f32'; g.fillRect(0, 0, w, h * 0.9);
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * w, y0 = rnd() * h * 0.85, uz = 30 + rnd() * 70, t = 120 + rnd() * 90;
    g.strokeStyle = `rgba(${t + 30},${t * 0.85},${t * 0.45},${0.35 + rnd() * 0.5})`; g.lineWidth = 0.8 + rnd() * 1.6;
    g.beginPath(); g.moveTo(x, y0); g.lineTo(x + ara(-3, 3), Math.min(h, y0 + uz)); g.stroke();
  }
  for (let i = 0; i < 9; i++) { const y = h * (0.08 + i * 0.1); g.fillStyle = 'rgba(30,20,8,0.25)'; g.fillRect(0, y, w, 3); } // sıra gölgeleri
  // Düzensiz alt saçak: farklı uzunlukta sarkan lifler
  for (let x = 0; x < w; x += 2) { const uz = h * (0.86 + rnd() * 0.13), t = 110 + rnd() * 80; g.strokeStyle = `rgba(${t + 30},${t * 0.82},${t * 0.4},0.95)`; g.lineWidth = 1.5 + rnd(); g.beginPath(); g.moveTo(x, h * 0.84); g.lineTo(x + ara(-2, 2), uz); g.stroke(); }
});
/** Palmiye yaprağı: orta damar ve iki yana yaprakçıklar (saydam zemin) */
const yaprakDoku = () => tuval(512, 128, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  g.strokeStyle = '#5a6b2a'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
  for (let x = 8; x < w - 6; x += 7) {
    const f = x / w, uz = (h / 2 - 4) * Math.sin(Math.PI * Math.min(1, f * 1.15)) * (0.75 + rnd() * 0.25);
    for (const s of [-1, 1]) {
      const t = 90 + rnd() * 50; g.strokeStyle = `rgb(${t * 0.45},${t},${t * 0.32})`; g.lineWidth = 4 + rnd() * 2;
      g.beginPath(); g.moveTo(x, h / 2); g.quadraticCurveTo(x + 10, h / 2 + s * uz * 0.5, x + 20, h / 2 + s * uz); g.stroke();
    }
  }
});
/** Hasır kilim: dokuma deseni, renkli şeritler */
const hasirDoku = () => tuval(256, 256, (g, w, h) => {
  const renk = ['#c9a25c', '#b88a42', '#8c3b2a', '#c9a25c', '#2f5d62', '#c9a25c'];
  for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) {
    const s = Math.floor(y / 32) % renk.length; g.fillStyle = renk[s]; g.fillRect(x, y, 8, 8);
    g.fillStyle = ((x + y) / 8) % 2 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.1)'; g.fillRect(x, y, 8, 4);
  }
  g.strokeStyle = 'rgba(60,40,15,0.6)'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
  gren(g, w, h, 3000, 0.08);
});
/** Pişmiş toprak (çömlek) */
const toprakDoku = () => tuval(256, 128, (g, w, h) => {
  g.fillStyle = '#a8562f'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(${rnd() < 0.5 ? '70,30,15' : '200,120,80'},0.12)`; g.fillRect(0, y, w, 1.5); }
  g.strokeStyle = 'rgba(60,25,10,0.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, h * 0.35); for (let x = 0; x <= w; x += 16) g.lineTo(x, h * 0.35 + (x / 16) % 2 * 6); g.stroke();
  gren(g, w, h, 2500, 0.08);
});
/** Kumaş (kıyafet): ince dokuma */
const kumasDoku = () => tuval(128, 128, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 2) { g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(0, y, w, 1); }
  for (let x = 0; x < w; x += 2) { g.fillStyle = 'rgba(0,0,0,0.04)'; g.fillRect(x, 0, 1, h); }
  gren(g, w, h, 1500, 0.05);
});
/** Arazi taneciği (kum, çim, kaya renkleri köşe renginden gelir; doku yalnızca ayrıntı katar) */
const taneDoku = () => tuval(256, 256, (g, w, h) => {
  g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 14000; i++) { const v = 150 + rnd() * 105; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 1.5, 1 + rnd() * 1.5); }
});
/** Gezegen yüzeyi: açık okyanus (derin lacivertten turkuaza akıntılar, küçük adalar, bulut tülleri) */
function okyanusGezegenDokusu(w: number) {
  return tuval(w, w / 2, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0c2b5c'); gr.addColorStop(0.5, '#0f4f8a'); gr.addColorStop(1, '#0a2550');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 160; i++) { g.strokeStyle = `rgba(${rnd() < 0.5 ? '40,170,200' : '10,30,80'},${0.08 + rnd() * 0.12})`; g.lineWidth = 2 + rnd() * 8; const y = rnd() * H; g.beginPath(); for (let x = 0; x <= W; x += 16) { const yy = y + Math.sin(x / (60 + rnd() * 4) + i) * 10; if (x) g.lineTo(x, yy); else g.moveTo(x, yy); } g.stroke(); }
    for (let i = 0; i < 26; i++) { const x = rnd() * W, y = H * (0.2 + rnd() * 0.6), r = 3 + rnd() * 9; g.fillStyle = 'rgba(64,224,208,0.45)'; g.beginPath(); g.arc(x, y, r * 2.2, 0, Math.PI * 2); g.fill(); g.fillStyle = '#e6d3a3'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.fillStyle = '#4e8a3a'; g.beginPath(); g.arc(x, y, r * 0.6, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${0.05 + rnd() * 0.12})`; g.beginPath(); g.ellipse(rnd() * W, rnd() * H, 20 + rnd() * 80, 4 + rnd() * 10, rnd() * 0.4, 0, Math.PI * 2); g.fill(); }
  });
}

/** Temas gölgesi (yumuşak, koyu, ortası yoğun) */
const golgeDoku = () => tuval(128, 128, (g, w, h) => {
  const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  r.addColorStop(0, 'rgba(0,0,0,0.55)'); r.addColorStop(0.55, 'rgba(0,0,0,0.3)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, h);
}, false);

/** Geometri UV'lerini dünya ölçüsüne göre büyüt (doku tekrarı geometri başına) */
function uvOlcek<T extends THREE.BufferGeometry>(geo: T, su: number, sv: number): T {
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true; return geo;
}
/** Basit 3B gürültü (kayalar, duvar düzensizliği) */
const gurultu = (x: number, y: number, z: number) => Math.sin(x * 1.7 + Math.sin(z * 2.3)) * 0.5 + Math.sin(y * 2.9 + x * 1.1) * 0.3 + Math.sin(z * 3.7 + y * 1.9) * 0.2;

// ---------------------------------------------------------------------------------------------------------------------------
// Adalar: kıyı çizgisi (gölgelendiriciyle ortak), yükseklik ve renk
// ---------------------------------------------------------------------------------------------------------------------------
type AdaSekli = AdaSekliAyar & { tepelik: boolean; tepeler: [number, number, number, number][] };
const kiyiR = (s: AdaSekliAyar, aci: number) => s.r0 * (1 + s.a[0] * Math.sin(3 * aci + s.faz) + s.a[1] * Math.sin(5 * aci + 2 * s.faz) + s.a[2] * Math.sin(2 * aci + 3 * s.faz));

/** Ada üstündeki (yerel) noktanın yüksekliği; su seviyesi 0 */
function yukseklik(s: AdaSekli, x: number, z: number) {
  const dx = x - s.cx, dz = z - s.cz, d = Math.hypot(dx, dz), rn = d / kiyiR(s, Math.atan2(dz, dx));
  if (rn >= 1) return -Math.min(0.9, (rn - 1) * 3.2);
  const kumsal = THREE.MathUtils.smoothstep(1 - rn, 0, 0.22) * 0.38;
  if (rn > 0.78) return kumsal;
  const ic = THREE.MathUtils.smoothstep(0.78 - rn, 0, 0.18);
  let h = 0.38;
  for (const [tx, tz, ty, ts] of s.tepeler) h += ty * Math.exp(-((dx - tx) ** 2 + (dz - tz) ** 2) / (ts * ts)) * ic;
  h += (s.tepelik ? 0.16 : 0.05) * gurultu(x * 0.9, 0, z * 0.9) * ic;
  return h;
}

function adaGeometrisi(s: AdaSekli, rk: SahneAyar['renkler'], halka: number, dilim: number) {
  const pos: number[] = [], renk: number[] = [], uv: number[] = [], idx: number[] = [];
  const c = new THREE.Color(), kum = new THREE.Color(rk.kum), islak = new THREE.Color(rk.islakKum), dip = new THREE.Color(rk.dip);
  const cim = new THREE.Color(rk.cim), cim2 = new THREE.Color(rk.cim2), kuru = new THREE.Color(rk.kuru), toprak = new THREE.Color(rk.toprak), kaya = new THREE.Color(rk.kaya);
  for (let i = 0; i <= halka; i++) {
    const rn = (i / halka) * 1.22;
    for (let j = 0; j <= dilim; j++) {
      const a = (j / dilim) * Math.PI * 2, r = rn * kiyiR(s, a);
      const x = s.cx + Math.cos(a) * r, z = s.cz + Math.sin(a) * r, y = yukseklik(s, x, z);
      pos.push(x, y, z); uv.push(x * 0.35, z * 0.35);
      const n = 0.5 + 0.5 * gurultu(x * 2.1, 1, z * 2.1);
      if (rn > 1.02) c.copy(dip);
      else if (rn > 0.95) c.copy(islak).lerp(kum, (1.02 - rn) / 0.07 * 0.6);
      else if (rn > 0.8) c.copy(kum).offsetHSL(0, 0, (n - 0.5) * 0.05);
      else {
        const gecis = THREE.MathUtils.smoothstep(0.8 - rn, 0, 0.06);
        if (s.tepelik) {
          const kayalik = THREE.MathUtils.smoothstep(y, 1.1, 2.2) * 0.8 + n * 0.25;
          c.copy(kuru).lerp(toprak, n * 0.5).lerp(kaya, Math.min(1, kayalik));
        } else c.copy(cim).lerp(cim2, n);
        c.lerp(kum, 1 - gecis);
      }
      renk.push(c.r, c.g, c.b);
    }
  }
  const sat = dilim + 1;
  for (let i = 0; i < halka; i++) for (let j = 0; j < dilim; j++) {
    const a = i * sat + j, b = a + sat;
    idx.push(a, a + 1, b, a + 1, b + 1, b); // yukarı bakan yüzler
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(renk, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Okyanus gölgelendiricisi
// ---------------------------------------------------------------------------------------------------------------------------
const SU_VS = /* glsl */`
varying vec2 vP; varying vec3 vDunya;
void main(){ vP = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vDunya = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const SU_FS = (n: number) => /* glsl */`
#define ADA_SAY ${n}
uniform float uZaman; uniform vec4 uAda[ADA_SAY]; uniform vec4 uKat[ADA_SAY]; uniform vec2 uDon;
uniform vec3 uGunes; uniform vec3 uGunesRenk; uniform float uOrtam; uniform float uGunduz;
uniform vec3 uDerin; uniform vec3 uOrta; uniform vec3 uSig; uniform vec3 uGok; uniform vec3 uGece; uniform float uTabanR;
varying vec2 vP; varying vec3 vDunya;
float kiyi(vec4 a, vec4 k, vec2 p){ vec2 d = p - a.xy; float ac = atan(d.y, d.x); float r = a.z * (1.0 + k.x*sin(3.0*ac + a.w) + k.y*sin(5.0*ac + 2.0*a.w) + k.z*sin(2.0*ac + 3.0*a.w)); return length(d) - r; }
void main(){
  vec2 p = vP; float t = uZaman;
  float d = 1e4;
  for (int i = 0; i < ADA_SAY; i++) d = min(d, kiyi(uAda[i], uKat[i], p));
  // Dalgalar: birkaç yönlü sinüs dalgasının eğimi (yüzey düz, yalnızca normal ve renk dalgalanır)
  vec2 g = vec2(0.0);
  vec4 D1 = vec4(0.62, 0.78, 0.55, 1.10), D2 = vec4(-0.85, 0.52, 0.82, 1.45), D3 = vec4(0.25, -0.97, 1.35, 1.9), D4 = vec4(-0.4, -0.9, 2.3, 2.6);
  g += D1.xy * D1.z * 0.050 * cos(dot(D1.xy, p) * D1.z + t * D1.w);
  g += D2.xy * D2.z * 0.040 * cos(dot(D2.xy, p) * D2.z + t * D2.w);
  g += D3.xy * D3.z * 0.030 * cos(dot(D3.xy, p) * D3.z + t * D3.w);
  g += D4.xy * D4.z * 0.020 * cos(dot(D4.xy, p) * D4.z + t * D4.w);
  g += vec2(cos(p.x * 5.1 + t * 3.1 + sin(p.y * 4.3)), cos(p.y * 5.7 - t * 2.7 + sin(p.x * 3.9))) * 0.035; // ince kırışıklar
  vec3 nY = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 n = vec3(nY.x * uDon.x + nY.z * uDon.y, nY.y, -nY.x * uDon.y + nY.z * uDon.x);
  vec3 V = normalize(cameraPosition - vDunya);
  // Derinlik: adaya yakın sığ (turkuaz), açıkta koyu lacivert; platform kenarına doğru daha da koyu
  float sig = exp(-max(d, 0.0) / 3.4);
  float orta = exp(-max(d, 0.0) / 10.0);
  vec3 renk = mix(uDerin, uOrta, orta);
  renk = mix(renk, uSig, sig);
  renk *= 1.0 - 0.25 * smoothstep(uTabanR * 0.7, uTabanR, length(p));
  float dif = max(dot(n, uGunes), 0.0);
  vec3 isik = renk * (uOrtam + dif * uGunesRenk * 0.85);
  float F = 0.02 + 0.98 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
  isik = mix(isik, mix(uGece, uGok, uGunduz), F * 0.65);
  vec3 R = reflect(-uGunes, n);
  float parilti = pow(max(dot(R, V), 0.0), 140.0) * 2.2 + pow(max(dot(R, V), 0.0), 18.0) * 0.12;
  isik += uGunesRenk * parilti;
  // Köpük: kıyı boyunca beyaz halka; dalgayla nefes alır, yer yer kopuk
  float kirik = 0.55 + 0.45 * sin(p.x * 3.3 + sin(p.y * 2.7) * 2.0 + t * 0.7) * sin(p.y * 2.9 - t * 0.5);
  float kopuk = smoothstep(0.9 + 0.25 * sin(t * 1.3 + d * 2.0), 0.05, d) * smoothstep(-0.25, 0.08, d);
  float ikinci = smoothstep(0.35, 0.0, abs(d - 1.2 - 0.35 * sin(t * 0.9))) * 0.45 * kirik;
  float kp = clamp(kopuk * (0.65 + 0.35 * kirik) + ikinci, 0.0, 1.0);
  isik = mix(isik, vec3(0.93, 0.97, 1.0) * (uOrtam + 0.8 * dif * uGunesRenk + 0.1), kp * 0.9);
  gl_FragColor = vec4(isik, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ---------------------------------------------------------------------------------------------------------------------------
// Ortak malzemeler
// ---------------------------------------------------------------------------------------------------------------------------
/** Gece/gündüz renk geçişine katılmayan (kendi ışığı olan) malzeme */
const isik = <T extends THREE.Material>(m: T): T => { m.userData.isik = true; return m; };

/**
 * Durağan parçaları malzemeye göre tek ağda birleştirir (yüzlerce küçük parça birkaç çizim çağrısına iner; sahne yavaşlamaz).
 * Sprite, nokta bulutu, örnekli ağ, çok malzemeli ağ, tıklama hedefi ve userData.canli işaretli olanlara (ve altlarına) dokunmaz.
 */
function pisir(kok: THREE.Object3D) {
  kok.updateMatrixWorld(true);
  const ters = kok.matrixWorld.clone().invert(), mt = new THREE.Matrix4();
  const gruplar = new Map<THREE.Material, { geo: THREE.BufferGeometry[]; sira: number }>();
  const sil: THREE.Object3D[] = [];
  kok.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material) || m.userData.id) return;
    for (let a: THREE.Object3D | null = m; a && a !== kok; a = a.parent) if (a.userData.canli) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (const ad of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(ad)) g.deleteAttribute(ad);
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
    g.clearGroups();
    g.applyMatrix4(mt.multiplyMatrices(ters, m.matrixWorld));
    const mat = m.material as THREE.Material;
    let k = gruplar.get(mat); if (!k) { k = { geo: [], sira: 0 }; gruplar.set(mat, k); }
    k.geo.push(g); k.sira = Math.max(k.sira, m.renderOrder); sil.push(m);
  });
  for (const m of sil) m.parent?.remove(m);
  for (const [mat, k] of gruplar) {
    if (!k.geo.every((g) => g.getAttribute('color'))) k.geo.forEach((g) => { if (g.getAttribute('color')) g.deleteAttribute('color'); });
    const b = mergeGeometries(k.geo); k.geo.forEach((g) => g.dispose());
    if (!b) continue;
    const ms = new THREE.Mesh(b, mat); ms.renderOrder = k.sira; kok.add(ms);
  }
  return kok;
}

function malzemeler(dusuk: boolean, kayik: SahneAyar['kayiklar']) {
  const std = (o: THREE.MeshStandardMaterialParameters) => {
    if (!dusuk) return new THREE.MeshStandardMaterial(o);
    const { roughness, metalness, ...l } = o; void roughness; void metalness;
    return new THREE.MeshLambertMaterial(l as THREE.MeshLambertMaterialParameters);
  };
  const tahta = tahtaDoku(), koyuTahta = tahtaDoku(true), kabuk = kabukDoku(), padavra = padavraDoku(), tas = tasDoku(), kil = kilDoku(), saz = sazDoku();
  const yaprak = yaprakDoku(), hasir = hasirDoku(), toprak = toprakDoku(), kumas = kumasDoku(), tane = taneDoku(), kesit = kesitDoku(), golge = golgeDoku();
  const m = {
    tahta: std({ map: tahta, bumpMap: tahta, bumpScale: 2.2, roughness: 0.82, color: '#ffffff' }),
    koyuTahta: std({ map: koyuTahta, bumpMap: koyuTahta, bumpScale: 2, roughness: 0.8 }),
    kabuk: std({ map: kabuk, bumpMap: kabuk, bumpScale: 3, roughness: 0.95 }),
    kesit: std({ map: kesit, roughness: 0.9 }),
    padavra: std({ map: padavra, bumpMap: padavra, bumpScale: 3, roughness: 0.9 }),
    tas: std({ map: tas, bumpMap: tas, bumpScale: 3, roughness: 0.95 }),
    kil: std({ map: kil, bumpMap: kil, bumpScale: 4, roughness: 1 }),
    koyuKil: std({ map: kil, bumpMap: kil, bumpScale: 4, roughness: 1, color: '#9b8270' }),
    saz: std({ map: saz, bumpMap: saz, bumpScale: 3, roughness: 1, alphaTest: 0.45, side: THREE.DoubleSide }),
    yaprak: std({ map: yaprak, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.7 }),
    hasir: std({ map: hasir, bumpMap: hasir, bumpScale: 2, roughness: 0.95 }),
    toprak: std({ map: toprak, bumpMap: toprak, bumpScale: 1.5, roughness: 0.7 }),
    metal: std({ color: '#2d2d30', metalness: 0.85, roughness: 0.35 }),
    pirinc: std({ color: '#b08a3e', metalness: 0.9, roughness: 0.3 }),
    kaya: std({ map: tane, color: '#8b847a', roughness: 0.95 }),
    sicakKaya: std({ map: tane, color: '#93806b', roughness: 0.95 }),
    calI: std({ map: tane, color: '#3d6a2a', roughness: 0.9 }),
    calI2: std({ map: tane, color: '#5b7330', roughness: 0.9 }),
    hindistan: std({ color: '#5a3a1e', roughness: 0.8 }),
    arazi: std({ map: tane, vertexColors: true, roughness: 0.95 }),
    camSari: isik(new THREE.MeshStandardMaterial({ color: '#2a1a08', emissive: '#ffc766', emissiveIntensity: 1.7, roughness: 0.2 })),
    camTuruncu: isik(new THREE.MeshStandardMaterial({ color: '#2a1206', emissive: '#ff8a2a', emissiveIntensity: 1.8, roughness: 0.25 })),
    kor: isik(new THREE.MeshBasicMaterial({ color: '#ff6a1a', toneMapped: false })),
    // Küçük adalar, iskeleler ve kayıklar
    tekne: std({ map: tahta, bumpMap: tahta, bumpScale: 2, roughness: 0.8, side: THREE.DoubleSide, color: kayik.govde }),
    boya: std({ color: kayik.boya, roughness: 0.6 }),
    halat: std({ color: '#b89a6a', roughness: 1 }),
    kuleMetal: std({ color: '#9aa3ad', metalness: 0.7, roughness: 0.45 }),
    beton: std({ map: tane, color: '#a9a49b', roughness: 1 }),
    seramik: std({ color: '#9fd3e6', metalness: 0.1, roughness: 0.15 }),
    sari: std({ color: '#f2c230', roughness: 0.6 }),
    yaprakKoyu: std({ map: tane, color: '#2f6a2c', roughness: 0.9 }),
    yaprakAcik: std({ map: tane, color: '#4f8a34', roughness: 0.9 }),
    yaprakSari: std({ map: tane, color: '#7aa63f', roughness: 0.9 }),
    kirmiziLamba: isik(new THREE.MeshBasicMaterial({ color: '#ff2a2a', toneMapped: false })),
    beyazLamba: isik(new THREE.MeshBasicMaterial({ color: '#fff4d6', toneMapped: false })),
    golge: isik(new THREE.MeshBasicMaterial({ map: golge, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })),
    kumas,
  };
  return m;
}
type Malz = ReturnType<typeof malzemeler>;

const kutu = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, p: THREE.Object3D, tekrar = 1.2) => {
  const g = new THREE.BoxGeometry(w, h, d);
  uvOlcek(g, Math.max(w, d) / tekrar, h / tekrar);
  const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); p.add(m); return m;
};
/** Temas gölgesi düzlemi */
const golgeKoy = (p: THREE.Object3D, m: Malz, x: number, y: number, z: number, sx: number, sz: number) => {
  const g = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2), m.golge); g.position.set(x, y + 0.03, z); g.renderOrder = 1; p.add(g); return g;
};
const hale = (renk: string, s: number) => {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: radyal(renk, 'rgba(0,0,0,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  sp.scale.setScalar(s); sp.userData.gece = true; // gece yanar, gündüz söner
  return sp;
};

// ---------------------------------------------------------------------------------------------------------------------------
// Doğa: palmiye, kaya, çalı
// ---------------------------------------------------------------------------------------------------------------------------
function palmiye(m: Malz, boy: number, egik: number, yon: number, detayli = false) {
  const g = new THREE.Group();
  const nokta: THREE.Vector3[] = [];
  const N = 10;
  for (let i = 0; i <= N; i++) { const f = i / N; nokta.push(new THREE.Vector3(Math.sin(f * 1.4) * egik, f * boy, 0)); }
  const parcalar: THREE.BufferGeometry[] = [];
  const Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
  for (let i = 0; i < N; i++) {
    const a = nokta[i], b = nokta[i + 1], d = b.clone().sub(a), L = d.length();
    const r0 = 0.2 - 0.09 * (i / N), r1 = 0.2 - 0.09 * ((i + 1) / N);
    const c = new THREE.CylinderGeometry(r1 * 0.96, r0 * 1.04, L * 1.02, 12, 1);
    uvOlcek(c, 1, L * 1.4);
    q.setFromUnitVectors(Y, d.normalize()); c.applyQuaternion(q); c.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    parcalar.push(c);
  }
  g.add(new THREE.Mesh(mergeGeometries(parcalar)!, m.kabuk));
  const tepe = nokta[N];
  // Yapraklar: kıvrık, ortası katlanmış şeritler
  const yap: THREE.BufferGeometry[] = [];
  const adet = detayli ? 14 : 9, ic = detayli ? 6 : 0;
  for (let k = 0; k < adet + ic; k++) {
    const genc = k >= adet; // detaylıda ortada kısa, dik genç yapraklar
    const uz = genc ? 1.1 + rnd() * 0.4 : 2.1 + rnd() * 0.6;
    const p = new THREE.PlaneGeometry(uz, genc ? 0.5 : 0.75, 12, 2);
    const pa = p.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i) + uz / 2, z = pa.getY(i);
      pa.setXYZ(i, x, (genc ? 1.1 * x - 0.35 * x * x : 0.55 * x - 0.32 * x * x) - Math.abs(z) * 0.35, z);
    }
    p.computeVertexNormals();
    p.rotateY((k / adet) * Math.PI * 2 + rnd() * 0.3); p.rotateZ(0);
    p.translate(tepe.x, tepe.y, tepe.z);
    yap.push(p);
  }
  g.add(new THREE.Mesh(mergeGeometries(yap)!, m.yaprak));
  for (let k = 0; k < (detayli ? 5 : 3); k++) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), m.hindistan); c.position.set(tepe.x + Math.cos(k * 2.1) * 0.15, tepe.y - 0.15, tepe.z + Math.sin(k * 2.1) * 0.15); g.add(c); }
  g.rotation.y = yon;
  return g;
}
function kaya(mat: THREE.Material, r: number) {
  const geo = new THREE.IcosahedronGeometry(1, 3);
  const pa = geo.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3();
  const o = rnd() * 10;
  for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); const k = 1 + 0.22 * gurultu(v.x * 2 + o, v.y * 2, v.z * 2 - o) + 0.06 * gurultu(v.x * 6, v.y * 6 + o, v.z * 6); v.multiplyScalar(k); pa.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.set(r * ara(0.9, 1.4), r * ara(0.55, 0.85), r * ara(0.8, 1.2)); mesh.rotation.set(rnd() * 0.4, rnd() * 6, rnd() * 0.4);
  return mesh;
}
function cali(m: Malz, r: number) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) { const k = kaya(i % 2 ? m.calI : m.calI2, r * ara(0.55, 0.8)); k.position.set(ara(-0.5, 0.5) * r, r * 0.35, ara(-0.5, 0.5) * r); g.add(k); }
  return g;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Kulübeler
// ---------------------------------------------------------------------------------------------------------------------------
/** Volkan Adası: ahşap kulübe (ön yüz +z). Taban yerel y=0, kaide zemine iner. */
function ahsapKulube(m: Malz) {
  const k = new THREE.Group();
  const W = 4.4, D = 3.6, KAIDE = 0.45, HW = 2.35, HR = 1.45, SACAK = 0.45;
  // Taş kaide (zemine kadar iner) ve döşeme
  kutu(W + 0.3, KAIDE + 0.8, D + 0.3, m.tas, 0, (KAIDE - 0.8) / 2, 0, k, 0.9);
  const F = KAIDE;
  // Duvarlar: yatay tahta
  kutu(W, HW, 0.14, m.tahta, 0, F + HW / 2, D / 2, k);
  kutu(W, HW, 0.14, m.tahta, 0, F + HW / 2, -D / 2, k);
  kutu(0.14, HW, D, m.tahta, W / 2, F + HW / 2, 0, k);
  kutu(0.14, HW, D, m.tahta, -W / 2, F + HW / 2, 0, k);
  // Köşelerde kalın kütük direkler
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const c = new THREE.Mesh(uvOlcek(new THREE.CylinderGeometry(0.19, 0.21, HW + 0.12, 14), 1, 2), m.kabuk);
    c.position.set(sx * W / 2, F + HW / 2, sz * D / 2); k.add(c);
  }
  // Üçgen alınlıklar (ön ve arka)
  const sekil = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(0, HR)]);
  for (const sz of [-1, 1]) {
    const geo = new THREE.ExtrudeGeometry(sekil, { depth: 0.12, bevelEnabled: false });
    uvOlcek(geo, 1 / 1.2, 1 / 1.2);
    const al = new THREE.Mesh(geo, m.tahta); al.position.set(0, F + HW, sz * D / 2 - 0.06); k.add(al);
  }
  // İki eğimli çatı: saçaklar duvarları aşar
  const aci = Math.atan2(HR, W / 2), egimUz = (W / 2 + SACAK) / Math.cos(aci), cU = D + 2 * SACAK;
  for (const sx of [-1, 1]) {
    const g = uvOlcek(new THREE.BoxGeometry(egimUz, 0.13, cU), egimUz / 1.6, cU / 1.6);
    const c = new THREE.Mesh(g, m.padavra);
    c.rotation.z = -sx * aci;
    // Eğimin ortası; alınlığın üstüne otursun diye yüzey normali boyunca kalınlığın yarısı kadar dışarıda
    c.position.set(sx * (egimUz / 2) * Math.cos(aci) + sx * 0.065 * Math.sin(aci), F + HW + HR - (egimUz / 2) * Math.sin(aci) + 0.065 * Math.cos(aci), 0);
    k.add(c);
    // Saçak kenar tahtası
    const ken = kutu(0.06, 0.2, cU, m.koyuTahta, 0, 0, 0, k);
    ken.rotation.z = -sx * aci;
    ken.position.set(sx * (egimUz * Math.cos(aci) - 0.02), F + HW + HR - egimUz * Math.sin(aci) + 0.04, 0);
  }
  const mahya = new THREE.Mesh(uvOlcek(new THREE.CylinderGeometry(0.11, 0.11, D + 2 * SACAK + 0.1, 10).rotateX(Math.PI / 2), 1, 3), m.kabuk);
  mahya.position.set(0, F + HW + HR + 0.17, 0); k.add(mahya);
  // Taş baca (sağ eğimden çıkar)
  const bx = W / 4, by = F + HW + HR * (1 - bx / (W / 2));
  kutu(0.62, 1.7, 0.62, m.tas, bx, by + 0.45, -D / 4, k, 0.7);
  kutu(0.78, 0.12, 0.78, m.tas, bx, by + 1.36, -D / 4, k, 0.7);
  // Veranda: döşeme, destek direkleri, iki basamak, korkuluk
  const VD = 1.5, vz = D / 2 + VD / 2;
  kutu(W + 0.2, 0.12, VD, m.tahta, 0, F - 0.06, vz, k, 1);
  for (const sx of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, F + 0.6, 10), m.kabuk); c.position.set(sx * (W / 2), (F - 0.6) / 2, D / 2 + VD - 0.08); k.add(c); }
  const BAS = 1.3;
  // İki basamak (verandaya 0,15 ve 0,30 yükseklikte), altları zemine kadar iner
  kutu(BAS, 0.6, 0.34, m.koyuTahta, 0, 0.3 - 0.3, D / 2 + VD + 0.5, k, 1);
  kutu(BAS, 0.06, 0.36, m.tahta, 0, 0.15 - 0.03, D / 2 + VD + 0.5, k, 1);
  kutu(BAS, 0.75, 0.32, m.koyuTahta, 0, 0.3 - 0.375, D / 2 + VD + 0.17, k, 1);
  kutu(BAS, 0.06, 0.34, m.tahta, 0, 0.3 - 0.03, D / 2 + VD + 0.17, k, 1);
  const RH = 0.85, korkuluk = new THREE.Group(); korkuluk.position.y = F; k.add(korkuluk);
  const dikme = (x: number, z: number, h = RH, r = 0.055) => kutu(r, h, r, m.koyuTahta, x, h / 2, z, korkuluk, 1);
  const kol = (x0: number, z0: number, x1: number, z1: number) => {
    const L = Math.hypot(x1 - x0, z1 - z0), r = kutu(L, 0.07, 0.09, m.koyuTahta, (x0 + x1) / 2, RH, (z0 + z1) / 2, korkuluk, 1);
    r.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    for (let s = 0.22; s < L - 0.1; s += 0.22) dikme(x0 + (x1 - x0) * (s / L), z0 + (z1 - z0) * (s / L), RH, 0.035);
  };
  const ve = D / 2 + VD - 0.05;
  for (const sx of [-1, 1]) { dikme(sx * W / 2, D / 2 + 0.05, RH, 0.09); dikme(sx * W / 2, ve, RH, 0.09); dikme(sx * BAS / 2, ve, RH, 0.09); kol(sx * W / 2, D / 2 + 0.05, sx * W / 2, ve); kol(sx * W / 2, ve, sx * BAS / 2, ve); }
  // Kapı: koyu tahta, kasa, metal kulp
  const KH = 1.95, KW = 0.95;
  { // Dikey tahtalı kapı: doku 90° döndürülür (UV'ler yer değiştirir)
    const g = new THREE.BoxGeometry(KW, KH, 0.07), uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * (KH / 1.1), uv.getX(i) * (KW / 0.6));
    const kapi = new THREE.Mesh(g, m.koyuTahta); kapi.position.set(0, F + KH / 2, D / 2 + 0.1); k.add(kapi);
  }
  kutu(0.1, KH + 0.1, 0.1, m.kabuk, -KW / 2 - 0.05, F + KH / 2, D / 2 + 0.11, k, 1);
  kutu(0.1, KH + 0.1, 0.1, m.kabuk, KW / 2 + 0.05, F + KH / 2, D / 2 + 0.11, k, 1);
  kutu(KW + 0.3, 0.12, 0.12, m.kabuk, 0, F + KH + 0.05, D / 2 + 0.11, k, 1);
  const kulp = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 8, 16, Math.PI), m.metal); kulp.rotation.z = -Math.PI / 2; kulp.position.set(KW / 2 - 0.15, F + 1.0, D / 2 + 0.17); k.add(kulp);
  const plaka = kutu(0.05, 0.22, 0.02, m.metal, KW / 2 - 0.15, F + 1.0, D / 2 + 0.14, k, 1); void plaka;
  // İki küçük pencere: içeriden sıcak sarı ışık
  for (const sx of [-1, 1]) {
    const x = sx * 1.45, y = F + 1.3, PW = 0.78, PH = 0.68;
    const cam = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), m.camSari); cam.position.set(x, y, D / 2 + 0.075); k.add(cam);
    kutu(PW + 0.16, 0.08, 0.1, m.koyuTahta, x, y + PH / 2 + 0.04, D / 2 + 0.1, k, 1);
    kutu(PW + 0.24, 0.08, 0.18, m.koyuTahta, x, y - PH / 2 - 0.04, D / 2 + 0.13, k, 1);
    kutu(0.08, PH, 0.1, m.koyuTahta, x - PW / 2 - 0.04, y, D / 2 + 0.1, k, 1);
    kutu(0.08, PH, 0.1, m.koyuTahta, x + PW / 2 + 0.04, y, D / 2 + 0.1, k, 1);
    kutu(0.05, PH, 0.05, m.koyuTahta, x, y, D / 2 + 0.1, k, 1);
    kutu(PW, 0.05, 0.05, m.koyuTahta, x, y, D / 2 + 0.1, k, 1);
    const h = hale('rgba(255,200,110,0.55)', 1.8); h.position.set(x, y, D / 2 + 0.25); k.add(h);
  }
  // Yanda fıçı ve odun yığını
  const fici = new THREE.Group(); fici.position.set(W / 2 + 0.55, 0, D / 2 - 0.2); k.add(fici);
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) { const f = i / 10; prof.push(new THREE.Vector2(0.33 + 0.07 * Math.sin(f * Math.PI), f * 0.95)); }
  const govde = new THREE.LatheGeometry(prof, 24); uvOlcek(govde, 6, 1);
  fici.add(new THREE.Mesh(govde, m.tahta));
  const kapak = new THREE.Mesh(new THREE.CircleGeometry(0.335, 24).rotateX(-Math.PI / 2), m.koyuTahta); kapak.position.y = 0.94; fici.add(kapak);
  for (const y of [0.16, 0.79]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.33 + 0.07 * Math.sin((y / 0.95) * Math.PI) + 0.008, 0.018, 6, 32).rotateX(Math.PI / 2), m.metal); r.position.y = y; fici.add(r); }
  const odun = new THREE.Group(); odun.position.set(-W / 2 - 0.62, 0, -0.2); k.add(odun);
  const kutukG = new THREE.CylinderGeometry(0.12, 0.12, 1.3, 12).rotateX(Math.PI / 2); uvOlcek(kutukG, 1, 1);
  const sira = [4, 3, 2, 1];
  // Duvara paralel kütükler, 4-3-2-1 sıra
  sira.forEach((n, s) => { for (let i = 0; i < n; i++) { const o = new THREE.Mesh(kutukG, [m.kabuk, m.kesit, m.kesit]); o.position.set((i - (n - 1) / 2) * 0.245, 0.12 + s * 0.205, ara(-0.06, 0.06)); o.rotation.y = ara(-0.05, 0.05); odun.add(o); } });
  // Yumuşak temas gölgesi
  golgeKoy(k, m, 0, 0, 0.4, W + 2.4, D + 3.4);
  return k;
}

/** Ferhat Adası: kerpiç kulübe (ön yüz +z). */
function kerpicKulube(m: Malz) {
  const k = new THREE.Group();
  const RA = 2.35, RU = 2.15, H = 2.3, KAIDE = 0.25;
  // Koyu toprak kaide
  const kaide = new THREE.Mesh(uvOlcek(new THREE.CylinderGeometry(RA + 0.12, RA + 0.18, KAIDE + 0.6, 48, 1), 6, 0.4), m.koyuKil); kaide.position.y = (KAIDE - 0.6) / 2; k.add(kaide);
  // Duvar: hafif içe eğik, elle sıvanmış gibi düzensiz
  const duvarG = new THREE.CylinderGeometry(RU, RA, H, 64, 12, true);
  {
    const pa = duvarG.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3();
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i); const a = Math.atan2(v.z, v.x), f = (v.y + H / 2) / H;
      const s = 1 + 0.018 * gurultu(a * 3, v.y * 2, 0) + 0.025 * Math.sin(f * Math.PI);
      pa.setXYZ(i, v.x * s, v.y, v.z * s);
    }
    duvarG.computeVertexNormals();
  }
  uvOlcek(duvarG, 3, 1);
  const duvar = new THREE.Mesh(duvarG, m.kil); duvar.position.y = KAIDE + H / 2; k.add(duvar);
  const ic = new THREE.Mesh(new THREE.CircleGeometry(RU, 32).rotateX(Math.PI / 2), m.koyuKil); ic.position.y = KAIDE + H - 0.05; k.add(ic);
  // Sazdan konik çatı: kenarı düzensiz ve lifli
  const CR = 3.05, CH = 2.4;
  const catiG = new THREE.ConeGeometry(CR, CH, 64, 10, true);
  {
    const pa = catiG.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3();
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i); const f = (CH / 2 - v.y) / CH, a = Math.atan2(v.z, v.x);
      const s = 1 + 0.05 * gurultu(a * 5, f * 4, 1) * f + (f > 0.85 ? ara(-0.04, 0.06) : 0);
      pa.setXYZ(i, v.x * s, v.y + (f > 0.9 ? ara(-0.12, 0.05) : 0) + 0.06 * Math.sin(a * 7) * f, v.z * s);
    }
    catiG.computeVertexNormals();
  }
  uvOlcek(catiG, 4, 1);
  const cati = new THREE.Mesh(catiG, m.saz); cati.position.y = KAIDE + H - 0.25 + CH / 2; k.add(cati);
  const ust = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.6, 16), m.saz); ust.position.y = KAIDE + H - 0.25 + CH + 0.1; k.add(ust);
  const ip = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 6, 20).rotateX(Math.PI / 2), m.koyuTahta); ip.position.y = KAIDE + H - 0.25 + CH - 0.15; k.add(ip);
  // Kemerli kapı: kil kasa ve ahşap kapı
  const KW = 0.95, KD = 1.3, kemer = (w: number, d: number) => {
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, d); s.absarc(0, d, w / 2, 0, Math.PI, false); s.lineTo(-w / 2, 0); return s;
  };
  const kasaS = kemer(KW + 0.42, KD); kasaS.holes.push(kemer(KW, KD));
  const kasa = new THREE.Mesh(uvOlcek(new THREE.ExtrudeGeometry(kasaS, { depth: 0.3, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 20 }), 0.8, 0.8), m.koyuKil);
  kasa.position.set(0, KAIDE, RA - 0.2); kasa.scale.z = 1.2; k.add(kasa); // arkası duvara gömülü, önü dışarıda
  const kapi = new THREE.Mesh(uvOlcek(new THREE.ExtrudeGeometry(kemer(KW, KD), { depth: 0.06, bevelEnabled: false, curveSegments: 20 }), 0.9, 0.9), m.koyuTahta);
  kapi.position.set(0, KAIDE, RA + 0.02); k.add(kapi);
  for (const y of [0.4, 1.25]) kutu(KW, 0.07, 0.03, m.metal, 0, KAIDE + y, RA + 0.09, k, 1);
  const halkaK = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 8, 18), m.metal); halkaK.position.set(0.28, KAIDE + 0.95, RA + 0.11); k.add(halkaK);
  // Yuvarlak küçük pencereler: içeriden sıcak turuncu ışık
  for (const a of [-0.95, 0.95]) {
    const r = RA - (1.4 / H) * (RA - RU) + 0.08, y = KAIDE + 1.4; // duvarın o yükseklikteki yarıçapının biraz dışı
    const p = new THREE.Group(); p.position.set(Math.sin(a) * r, y, Math.cos(a) * r); p.rotation.y = a; k.add(p);
    p.add(new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.075, 10, 28), m.koyuKil));
    const cam = new THREE.Mesh(new THREE.CircleGeometry(0.27, 24), m.camTuruncu); cam.position.z = 0.02; p.add(cam);
    const cubuk = kutu(0.04, 0.54, 0.04, m.koyuTahta, 0, 0, 0.05, p, 1); void cubuk;
    const h = hale('rgba(255,150,60,0.5)', 1.5); h.position.z = 0.2; p.add(h);
  }
  // Önde kil çömlekler
  const comlek = (s: number) => {
    const prof = [[0, 0], [0.16, 0], [0.24, 0.1], [0.29, 0.3], [0.25, 0.5], [0.15, 0.62], [0.13, 0.68], [0.17, 0.72], [0.15, 0.74]].map(([x, y]) => new THREE.Vector2(x * s, y * s));
    return new THREE.Mesh(uvOlcek(new THREE.LatheGeometry(prof, 28), 2, 1), m.toprak);
  };
  [[-1.55, 2.75, 1.1], [-1.95, 2.4, 0.8], [-1.2, 3.15, 0.65]].forEach(([x, z, s]) => { const c = comlek(s); c.position.set(x, 0, z); c.rotation.y = rnd() * 6; k.add(c); });
  // Taş ocak: taş halka, odunlar, kor ve titreyen ateş
  const ocak = new THREE.Group(); ocak.position.set(1.75, 0, 2.9); k.add(ocak);
  for (let i = 0; i < 9; i++) { const t = kaya(m.kaya, 0.17); const a = (i / 9) * Math.PI * 2; t.position.set(Math.cos(a) * 0.48, 0.08, Math.sin(a) * 0.48); ocak.add(t); }
  for (let i = 0; i < 3; i++) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8), [m.kabuk, m.kesit, m.kesit]); o.rotation.set(Math.PI / 2 - 0.35, (i / 3) * Math.PI * 2, 0); o.position.y = 0.16; ocak.add(o); }
  const kor = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), m.kor); kor.scale.y = 0.4; ocak.add(kor);
  const alev = hale('rgba(255,140,40,0.9)', 1.1); alev.position.y = 0.35; ocak.add(alev);
  const alev2 = hale('rgba(255,210,120,0.8)', 0.55); alev2.position.y = 0.3; ocak.add(alev2);
  // Hasır kilim kapının önünde
  const kilim = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.95).rotateX(-Math.PI / 2), m.hasir); kilim.position.set(0, 0.035, RA + 0.95); k.add(kilim);
  golgeKoy(k, m, 0, 0, 0.3, 6.6, 6.6);
  return { kok: k, alev, alev2, kor };
}

// ---------------------------------------------------------------------------------------------------------------------------
// Yardımcı: iki nokta arasına kutu kesitli çubuk (kule kafesi, korkuluk)
// ---------------------------------------------------------------------------------------------------------------------------
const Y_EKSEN = new THREE.Vector3(0, 1, 0);
function cubuk(p: THREE.Object3D, mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, k: number, yuvarlak = false) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = yuvarlak ? new THREE.CylinderGeometry(k, k, L, 7, 1) : new THREE.BoxGeometry(k, L, k);
  const m = new THREE.Mesh(g, mat);
  m.quaternion.setFromUnitVectors(Y_EKSEN, d.normalize()); m.position.addVectors(a, b).multiplyScalar(0.5); p.add(m); return m;
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Sarkan kablo/halat (zincir eğrisi) */
function sarkik(p: THREE.Object3D, mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, sarkma: number, r: number) {
  const n: THREE.Vector3[] = [];
  for (let i = 0; i <= 12; i++) { const f = i / 12; n.push(new THREE.Vector3().lerpVectors(a, b, f).add(V(0, -sarkma * 4 * f * (1 - f), 0))); }
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(n), 16, r, 5, false), mat); p.add(m); return m;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Kamp ateşleri: taş halka, çatılmış odun, kor; gece titreyen alev ve yere vuran hafif ışık (tümü 5 çizim çağrısı)
// ---------------------------------------------------------------------------------------------------------------------------
const ALEV_VS = /* glsl */`
uniform float uZaman; uniform float uGece; uniform float uEkran; uniform float uBoyut; attribute float aFaz; varying float vTit;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float tit = 0.78 + 0.22 * sin(uZaman * 11.0 + aFaz) * sin(uZaman * 7.3 + aFaz * 1.7);
  vTit = tit;
  gl_PointSize = uBoyut * tit * uGece * projectionMatrix[1][1] * uEkran * 0.5 / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const ALEV_FS = /* glsl */`
varying float vTit;
void main(){
  vec2 c = gl_PointCoord - 0.5; float y = -c.y;
  float gen = mix(0.4, 0.1, clamp(y + 0.5, 0.0, 1.0));
  float d = length(vec2(c.x / gen, (y + 0.18) / 0.6));
  float a = smoothstep(1.0, 0.15, d); if (a < 0.01) discard;
  vec3 col = mix(vec3(1.0, 0.32, 0.04), vec3(1.0, 0.92, 0.6), smoothstep(0.85, 0.05, d));
  gl_FragColor = vec4(col * a * (0.9 + vTit * 0.6), a);
}`;
const PARILTI_FS = /* glsl */`
varying float vTit;
void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.2) * 0.42 * vTit; if (a < 0.004) discard; gl_FragColor = vec4(vec3(1.0, 0.5, 0.15) * a, a); }`;

function kampAtesleri(m: Malz, yerler: THREE.Vector3[], S: number, OL: number, alevB: number, pariltiB: number) {
  const kok = new THREE.Group(); const n = yerler.length, TAS = 9;
  const tasG = new THREE.IcosahedronGeometry(1, 1);
  { const pa = tasG.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3(); for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); v.multiplyScalar(1 + 0.18 * gurultu(v.x * 2.3, v.y * 2.3, v.z * 2.3)); pa.setXYZ(i, v.x, v.y, v.z); } tasG.computeVertexNormals(); }
  const taslar = new THREE.InstancedMesh(tasG, m.kaya, n * TAS);
  const kutuklar = new THREE.InstancedMesh(uvOlcek(new THREE.CylinderGeometry(0.06, 0.075, 0.9, 7), 1, 1), m.kabuk, n * 4);
  const korM = isik(new THREE.MeshBasicMaterial({ color: '#3a2418', toneMapped: false }));
  const korlar = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), korM, n);
  const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  const pos = new Float32Array(n * 3), pos2 = new Float32Array(n * 3), faz = new Float32Array(n);
  yerler.forEach((y, i) => {
    for (let k = 0; k < TAS; k++) {
      const a = (k / TAS) * Math.PI * 2 + ara(-0.1, 0.1), r = 0.62 * S;
      const t = 0.16 * S * ara(0.85, 1.2);
      mt.compose(p.set(y.x + Math.cos(a) * r, y.y + t * 0.35, y.z + Math.sin(a) * r), q.setFromEuler(e.set(rnd(), rnd() * 6, rnd())), sc.set(t * 1.2, t * 0.75, t));
      taslar.setMatrixAt(i * TAS + k, mt);
    }
    for (let k = 0; k < 4; k++) { // çatılmış odun (çadır biçimi)
      const a = (k / 4) * Math.PI * 2 + i;
      e.set(0.55, a, 0, 'YXZ'); q.setFromEuler(e);
      mt.compose(p.set(y.x - Math.sin(a) * 0.17 * S, y.y + 0.32 * S, y.z - Math.cos(a) * 0.17 * S), q, sc.set(S, S, S));
      kutuklar.setMatrixAt(i * 4 + k, mt);
    }
    mt.compose(p.set(y.x, y.y + 0.02, y.z), q.identity(), sc.set(S, 0.4 * S, S)); korlar.setMatrixAt(i, mt);
    pos.set([y.x, y.y + 0.5 * S, y.z], i * 3); pos2.set([y.x, y.y + 0.3 * S, y.z], i * 3); faz[i] = rnd() * 20;
  });
  kok.add(taslar, kutuklar, korlar);
  const U = { uZaman: { value: 0 }, uGece: { value: 0 }, uEkran: { value: 800 }, uBoyut: { value: alevB * S * OL } };
  const U2 = { uZaman: U.uZaman, uGece: U.uGece, uEkran: U.uEkran, uBoyut: { value: pariltiB * S * OL } };
  const nokta = (pz: Float32Array, u: typeof U, fs: string) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pz, 3)); g.setAttribute('aFaz', new THREE.BufferAttribute(faz, 1));
    const o = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: ALEV_VS, fragmentShader: fs, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    o.renderOrder = 6; kok.add(o); return o;
  };
  const parilti = nokta(pos2, U2, PARILTI_FS), alev = nokta(pos, U, ALEV_FS);
  const v2 = new THREE.Vector2();
  alev.onBeforeRender = (r) => { U.uEkran.value = r.getDrawingBufferSize(v2).y; };
  const gunduzKor = new THREE.Color('#3a2418'), geceKor = new THREE.Color('#ff6a1a');
  return {
    kok,
    guncelle(s: number, gece: number) {
      U.uZaman.value = s; U.uGece.value = gece;
      alev.visible = parilti.visible = gece > 0.01;
      korM.color.copy(gunduzKor).lerp(geceKor, gece * (0.8 + 0.2 * Math.sin(s * 9)));
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------------------
// Ağaç ev (küçük ada): kökleri yayılan kalın gövde, dallar, gür yapraklar; gövdeyi saran güverte, korkuluk, ahşap ev,
// sıcak ışıklı pencereler, ip merdiven, salıncak ve fener dizisi. Ön yüz +z.
// ---------------------------------------------------------------------------------------------------------------------------
function agacEv(m: Malz) {
  const k = new THREE.Group();
  // Gövde: tabanda genişleyen döner profil ve yayılan kökler
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) { const f = i / 14, y = f * 9; prof.push(new THREE.Vector2(0.62 + 0.75 * Math.pow(1 - Math.min(1, f * 4), 2.2) - 0.12 * f, y)); }
  const govdeG = new THREE.LatheGeometry(prof, 18); uvOlcek(govdeG, 3, 5);
  { const pa = govdeG.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3(); for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); const s = 1 + 0.08 * gurultu(v.x * 2, v.y * 0.8, v.z * 2); pa.setXYZ(i, v.x * s, v.y, v.z * s); } govdeG.computeVertexNormals(); }
  k.add(new THREE.Mesh(govdeG, m.kabuk));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    cubuk(k, m.kabuk, V(Math.cos(a) * 0.5, 0.9, Math.sin(a) * 0.5), V(Math.cos(a) * 2.1, -0.15, Math.sin(a) * 2.1), 0.26, true);
  }
  // Dallar ve yaprak kümeleri
  const yaprakG = (r: number) => { const g = new THREE.IcosahedronGeometry(r, 2), pa = g.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3(); for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); v.multiplyScalar(1 + 0.16 * gurultu(v.x * 1.4, v.y * 1.4, v.z * 1.4)); pa.setXYZ(i, v.x, v.y * 0.8, v.z); } g.computeVertexNormals(); return g; };
  const dallar: [number, number, number][] = [[0.4, 6.4, 3.4], [2.2, 6.9, 3.0], [3.9, 6.2, 3.2], [5.3, 7.2, 2.7], [1.3, 8.0, 2.2], [4.6, 8.3, 2.1]];
  for (const [a, y, L] of dallar) {
    const uc = V(Math.cos(a) * L, y + 1.3, Math.sin(a) * L);
    cubuk(k, m.kabuk, V(0, y - 0.6, 0), uc, 0.2, true);
    const kume = new THREE.Mesh(yaprakG(ara(1.7, 2.3)), rnd() < 0.5 ? m.yaprakKoyu : m.yaprakAcik); kume.position.copy(uc).add(V(0, 0.5, 0)); k.add(kume);
    for (let j = 0; j < 3; j++) { // küçük yan kümeler: taç daha gür ve katmanlı
      const yk = new THREE.Mesh(yaprakG(ara(0.8, 1.25)), j % 2 ? m.yaprakAcik : m.yaprakSari);
      yk.position.copy(uc).add(V(ara(-1.7, 1.7), ara(-0.6, 1.4), ara(-1.7, 1.7))); k.add(yk);
    }
  }
  const tepe = new THREE.Mesh(yaprakG(2.7), m.yaprakKoyu); tepe.position.set(0, 10.2, 0); k.add(tepe);
  const tepe2 = new THREE.Mesh(yaprakG(2.1), m.yaprakAcik); tepe2.position.set(1.2, 11.2, -0.8); k.add(tepe2);
  // Güverte (sekizgen) ve destek payandaları
  const GY = 4.4, GR = 3.1;
  const guverte = new THREE.Mesh(uvOlcek(new THREE.CylinderGeometry(GR, GR, 0.2, 8), 3, 0.3), m.tahta); guverte.position.y = GY; k.add(guverte);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; cubuk(k, m.koyuTahta, V(Math.cos(a) * 0.6, GY - 2.2, Math.sin(a) * 0.6), V(Math.cos(a) * (GR - 0.3), GY - 0.1, Math.sin(a) * (GR - 0.3)), 0.16); }
  // Korkuluk: sekiz köşede dikme, üst kol ve aralarda çıtalar (ön yüzde merdiven boşluğu)
  const kose = (i: number) => { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; return V(Math.cos(a) * (GR - 0.1), GY + 0.1, Math.sin(a) * (GR - 0.1)); };
  for (let i = 0; i < 8; i++) {
    const a = kose(i), b = kose(i + 1);
    cubuk(k, m.koyuTahta, a, a.clone().add(V(0, 0.95, 0)), 0.1);
    if (i === 1) continue; // merdiven boşluğu (+z tarafı)
    cubuk(k, m.koyuTahta, a.clone().add(V(0, 0.95, 0)), b.clone().add(V(0, 0.95, 0)), 0.08);
    for (let s = 1; s < 5; s++) { const c = a.clone().lerp(b, s / 5); cubuk(k, m.koyuTahta, c, c.clone().add(V(0, 0.95, 0)), 0.045); }
  }
  // Ev: gövdeyi saran ahşap oda, dört eğimli padavra çatı
  const EW = 3.2, EH = 2.2, EY = GY + 0.1;
  kutu(EW, EH, 0.14, m.tahta, 0, EY + EH / 2, EW / 2, k); kutu(EW, EH, 0.14, m.tahta, 0, EY + EH / 2, -EW / 2, k);
  kutu(0.14, EH, EW, m.tahta, EW / 2, EY + EH / 2, 0, k); kutu(0.14, EH, EW, m.tahta, -EW / 2, EY + EH / 2, 0, k);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, EH + 0.1, 10), m.kabuk); c.position.set(sx * EW / 2, EY + EH / 2, sz * EW / 2); k.add(c); }
  const cati = new THREE.Mesh(uvOlcek(new THREE.ConeGeometry(EW * 0.92, 1.7, 4, 1).rotateY(Math.PI / 4), 3, 1.5), m.padavra); cati.position.y = EY + EH + 0.85; k.add(cati);
  const sacak = new THREE.Mesh(new THREE.CylinderGeometry(EW * 0.92, EW * 0.92, 0.1, 4, 1).rotateY(Math.PI / 4), m.koyuTahta); sacak.position.y = EY + EH + 0.02; k.add(sacak);
  // Kapı (+z), pencereler (dört yüzde), kapı feneri
  kutu(0.9, 1.6, 0.08, m.koyuTahta, 0.6, EY + 0.8, EW / 2 + 0.06, k);
  kutu(1.1, 0.1, 0.12, m.kabuk, 0.6, EY + 1.65, EW / 2 + 0.08, k);
  const pencere = (x: number, z: number, ry: number) => {
    const g = new THREE.Group(); g.position.set(x, EY + 1.25, z); g.rotation.y = ry; k.add(g);
    const cam = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.6), m.camSari); cam.position.z = 0.08; g.add(cam);
    kutu(0.86, 0.08, 0.1, m.koyuTahta, 0, 0.34, 0.08, g, 1); kutu(0.95, 0.08, 0.16, m.koyuTahta, 0, -0.34, 0.1, g, 1);
    kutu(0.08, 0.6, 0.1, m.koyuTahta, -0.39, 0, 0.08, g, 1); kutu(0.08, 0.6, 0.1, m.koyuTahta, 0.39, 0, 0.08, g, 1);
    kutu(0.04, 0.6, 0.04, m.koyuTahta, 0, 0, 0.1, g, 1);
    const h = hale('rgba(255,200,110,0.55)', 1.6); h.position.z = 0.3; g.add(h);
  };
  pencere(-0.75, EW / 2, 0); pencere(EW / 2, 0, Math.PI / 2); pencere(-EW / 2, 0.4, -Math.PI / 2); pencere(0, -EW / 2, Math.PI);
  const fener = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), m.camSari); fener.position.set(1.35, EY + 1.7, EW / 2 + 0.3); k.add(fener);
  const fh = hale('rgba(255,190,90,0.7)', 2.2); fh.position.copy(fener.position); k.add(fh);
  // Güverte kenarında fener dizisi (gece yanar)
  for (let i = 0; i < 8; i++) {
    const a = kose(i).add(V(0, 1.05, 0)), b = kose(i + 1).add(V(0, 1.05, 0));
    if (i === 1) continue;
    const orta = a.clone().lerp(b, 0.5).add(V(0, -0.18, 0));
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), m.camTuruncu); f.position.copy(orta); k.add(f);
    const h = hale('rgba(255,170,80,0.6)', 0.9); h.position.copy(orta); k.add(h);
  }
  // İp merdiven (+z tarafından yere) ve salıncak (dala bağlı)
  const mz = GR * Math.cos(Math.PI / 8) - 0.05, mx = 1.15;
  for (const sx of [-0.35, 0.35]) cubuk(k, m.halat, V(mx + sx, GY, mz), V(mx + sx * 1.1, 0, mz + 1.2), 0.035, true);
  for (let i = 1; i < 11; i++) { const f = i / 11; cubuk(k, m.koyuTahta, V(mx - 0.36 - 0.035 * f, GY * (1 - f), mz + 1.2 * f), V(mx + 0.36 + 0.035 * f, GY * (1 - f), mz + 1.2 * f), 0.07); }
  const sal = V(Math.cos(3.9) * 2.6, 0, Math.sin(3.9) * 2.6);
  for (const sx of [-0.35, 0.35]) cubuk(k, m.halat, V(sal.x + sx, 6.9, sal.z), V(sal.x + sx, 1.0, sal.z), 0.025, true);
  kutu(0.9, 0.07, 0.35, m.koyuTahta, sal.x, 1.0, sal.z, k, 1);
  golgeKoy(k, m, 0, 0.02, 0, 9, 9);
  return k;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Elektrik kulesi (küçük ada): dört ayaklı çelik kafes, çapraz bağlar, üç kat travers kolu, porselen izolatör zincirleri,
// sarkan kablolar, beton ayaklar, çitle çevrili trafo; gece kırmızı ikaz lambaları yanıp söner, çit lambaları yanar.
// ---------------------------------------------------------------------------------------------------------------------------
function elektrikKulesi(m: Malz) {
  const k = new THREE.Group(), kafes = new THREE.Group(); k.add(kafes);
  const H = 17, A0 = 1.9, A1 = 0.42, KAT = 7;
  const yari = (y: number) => A0 + (A1 - A0) * (y / H);
  const kose = (y: number, sx: number, sz: number) => V(sx * yari(y), y, sz * yari(y));
  const K = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  for (let i = 0; i < KAT; i++) {
    const y0 = (i / KAT) * H, y1 = ((i + 1) / KAT) * H;
    for (let c = 0; c < 4; c++) {
      const [ax, az] = K[c], [bx, bz] = K[(c + 1) % 4];
      cubuk(kafes, m.kuleMetal, kose(y0, ax, az), kose(y1, ax, az), 0.16); // ayak
      cubuk(kafes, m.kuleMetal, kose(y1, ax, az), kose(y1, bx, bz), 0.08); // yatay
      cubuk(kafes, m.kuleMetal, kose(y0, ax, az), kose(y1, bx, bz), 0.06); // çapraz (X)
      cubuk(kafes, m.kuleMetal, kose(y0, bx, bz), kose(y1, ax, az), 0.06);
    }
  }
  // Travers kolları: üst ve alt kiriş, aralarında üçgen bağlar
  const kollar: [number, number][] = [[10.2, 4.2], [12.9, 3.6], [15.4, 2.8]];
  const uclar: THREE.Vector3[] = [];
  for (const [y, L] of kollar) for (const s of [-1, 1]) {
    const w = yari(y), ust = y + 0.5;
    for (const z of [-0.35, 0.35]) {
      cubuk(kafes, m.kuleMetal, V(s * w, y, z * (w / 1.2)), V(s * L, y + 0.1, z * 0.25), 0.08);
      cubuk(kafes, m.kuleMetal, V(s * w, ust + 0.4, 0), V(s * L, y + 0.1, z * 0.25), 0.06);
    }
    for (let f = 0.25; f < 1; f += 0.25) { const x = s * (w + (L - w) * f); cubuk(kafes, m.kuleMetal, V(x, y + 0.05, -0.3), V(x, y + 0.05, 0.3), 0.05); }
    uclar.push(V(s * (L - 0.15), y, 0));
  }
  // Tepe: kısa direk ve paratoner
  cubuk(kafes, m.kuleMetal, V(0, H, 0), V(0, H + 1.6, 0), 0.12, true);
  cubuk(kafes, m.metal, V(0, H + 1.6, 0), V(0, H + 2.6, 0), 0.04, true);
  // İzolatör zincirleri (porselen diskler) ve uçlarında kablo tutucu
  for (const u of uclar) {
    for (let i = 0; i < 6; i++) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 12), m.seramik); d.position.set(u.x, u.y - 0.25 - i * 0.16, u.z); kafes.add(d); }
    cubuk(kafes, m.metal, V(u.x, u.y, u.z), V(u.x, u.y - 1.3, u.z), 0.035, true);
  }
  // Kablolar: kol uçlarından ada kenarındaki iki ahşap direğe sarkar
  const direkler = [V(-4.2, 0, -3.6), V(4.2, 0, -3.6)];
  for (const d of direkler) { cubuk(k, m.kabuk, d, d.clone().add(V(0, 6.2, 0)), 0.16, true); cubuk(k, m.koyuTahta, d.clone().add(V(-0.7, 5.9, 0)), d.clone().add(V(0.7, 5.9, 0)), 0.12); }
  uclar.forEach((u, i) => {
    const d = direkler[u.x < 0 ? 0 : 1];
    sarkik(k, m.metal, u.clone().add(V(0, -1.3, 0)), d.clone().add(V((i % 3 - 1) * 0.6, 5.95, 0)), 1.3, 0.035);
  });
  // Beton ayaklar ve çit
  for (const [sx, sz] of K) kutu(0.85, 0.7, 0.85, m.beton, sx * A0, 0.05, sz * A0, k, 0.9);
  const CR = 3.25;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, b = ((i + 1) / 16) * Math.PI * 2;
    const p0 = V(Math.cos(a) * CR, 0, Math.sin(a) * CR), p1 = V(Math.cos(b) * CR, 0, Math.sin(b) * CR);
    cubuk(k, m.metal, p0, p0.clone().add(V(0, 1.25, 0)), 0.06, true);
    for (const y of [0.35, 0.8, 1.2]) cubuk(k, m.kuleMetal, p0.clone().add(V(0, y, 0)), p1.clone().add(V(0, y, 0)), 0.025, true);
  }
  // Trafo kutusu ve sarı uyarı levhası
  kutu(1.3, 1.4, 0.9, m.kuleMetal, 1.1, 0.7, 1.9, k, 1);
  for (let i = 0; i < 5; i++) kutu(1.32, 0.05, 0.92, m.metal, 1.1, 0.25 + i * 0.25, 1.9, k, 1);
  const levha = new THREE.Mesh(new THREE.CircleGeometry(0.28, 3).rotateZ(Math.PI / 2), m.sari); levha.position.set(1.1, 0.95, 2.36); k.add(levha);
  pisir(k);
  // İkaz lambaları (kırmızı, yanıp söner) ve çit lambaları (beyaz): canlı, birleştirilmez
  const lambalar = new THREE.Group(); lambalar.userData.canli = true; k.add(lambalar);
  const kirmizi: THREE.Sprite[] = [], beyaz: THREE.Sprite[] = [], kirmiziM = m.kirmiziLamba.clone(); isik(kirmiziM);
  const lamba = (p: THREE.Vector3) => { const o = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), kirmiziM); o.position.copy(p); lambalar.add(o); const h = hale('rgba(255,40,40,0.9)', 2.6); h.position.copy(p); lambalar.add(h); kirmizi.push(h); };
  lamba(V(0, H + 1.7, 0));
  for (const [y, L] of kollar.slice(1)) for (const s of [-1, 1]) lamba(V(s * L, y + 0.3, 0));
  for (const a of [0.6, 2.5, 4.4]) { const p = V(Math.cos(a) * CR, 1.45, Math.sin(a) * CR); const o = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), m.beyazLamba); o.position.copy(p); lambalar.add(o); const h = hale('rgba(255,240,210,0.7)', 2.2); h.position.copy(p); lambalar.add(h); beyaz.push(h); }
  golgeKoy(k, m, 0, 0.02, 0, 8, 8);
  const kapali = new THREE.Color('#3a1010'), acik = new THREE.Color('#ff2a2a');
  return {
    kok: k,
    guncelle(s: number, gece: number) {
      const yan = 0.5 + 0.5 * Math.sin(s * 3.2), g = gece * (0.25 + 0.75 * yan * yan);
      kirmiziM.color.copy(kapali).lerp(acik, g);
      for (const h of kirmizi) { (h.material as THREE.SpriteMaterial).opacity = g; h.visible = g > 0.01; }
      for (const h of beyaz) { (h.material as THREE.SpriteMaterial).opacity = gece; h.visible = gece > 0.01; }
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------------------
// İskele ve kayık
// ---------------------------------------------------------------------------------------------------------------------------
/** Ahşap iskele: kıyıdan +z yönünde uzanır; y=0 su seviyesi. Uçta bağlama babası ve fener. */
function iskele(m: Malz, L: number) {
  const g = new THREE.Group();
  const W = 1.8, DY = 0.55, TD = 0.36;
  for (let z = 0; z < L; z += TD + 0.05) { const t = kutu(W + ara(-0.05, 0.08), 0.09, TD, m.tahta, ara(-0.03, 0.03), DY, z + TD / 2, g, 1); t.rotation.y = ara(-0.02, 0.02); }
  for (const sx of [-1, 1]) kutu(0.14, 0.18, L, m.koyuTahta, sx * (W / 2 - 0.2), DY - 0.13, L / 2, g, 1);
  for (let z = 0.4; z <= L; z += 1.7) for (const sx of [-1, 1]) {
    const uc = z + 1.7 > L;
    const c = new THREE.Mesh(uvOlcek(new THREE.CylinderGeometry(0.12, 0.13, uc ? 2.2 : 1.8, 10), 1, 1.5), m.kabuk);
    c.position.set(sx * (W / 2 + 0.02), uc ? 0.25 : -0.05, Math.min(z, L - 0.2)); g.add(c);
    if (uc) for (const y of [0.95, 1.08]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.03, 6, 14).rotateX(Math.PI / 2), m.halat); r.position.set(c.position.x, y, c.position.z); g.add(r); }
  }
  // Fener direği ve feneri (gece yanar)
  const fx = -W / 2 - 0.02, fz = L - 0.2;
  const f = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), m.camSari); f.position.set(fx, 1.55, fz); g.add(f);
  kutu(0.36, 0.06, 0.36, m.metal, fx, 1.72, fz, g, 1);
  const h = hale('rgba(255,200,110,0.7)', 2.2); h.position.set(fx, 1.55, fz); g.add(h);
  return g;
}
/** Kürekli küçük kayık (ön +z). Gövde tek parça, içinde iki oturak ve iki kürek. */
function kayik(m: Malz) {
  const k = new THREE.Group();
  const L = 3.4, W = 1.25, D = 0.5, nu = 20, nv = 10;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const gen = (u: number) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), u > 0 ? 1.8 : 3.2)), 0.55);
  const sheer = (u: number) => 0.16 * u * u + (u > 0 ? 0.08 * u : 0);
  for (let i = 0; i <= nu; i++) {
    const u = -1 + (2 * i) / nu, w = gen(u);
    for (let j = 0; j <= nv; j++) {
      const th = (Math.PI * j) / nv;
      pos.push((W / 2) * w * Math.cos(th), -D * Math.sin(th) * (0.35 + 0.65 * w) + sheer(u), (u * L) / 2);
      uv.push(((u + 1) / 2) * (L / 1.2), (j / nv) * 1.4);
    }
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const govde = new THREE.BufferGeometry();
  govde.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); govde.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); govde.setIndex(idx); govde.computeVertexNormals();
  k.add(new THREE.Mesh(govde, m.tekne));
  // Küpeşte (boyalı kenar) ve oturaklar, kürekler
  for (const s of [-1, 1]) {
    const n: THREE.Vector3[] = []; for (let i = 0; i <= nu; i++) { const u = -1 + (2 * i) / nu; n.push(V(s * (W / 2) * gen(u), sheer(u) + 0.02, (u * L) / 2)); }
    k.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(n), 24, 0.05, 6, false), m.boya));
  }
  for (const u of [-0.45, 0.2]) kutu(W * gen(u) - 0.08, 0.06, 0.32, m.koyuTahta, 0, sheer(u) - 0.16, (u * L) / 2, k, 1);
  for (const s of [-1, 1]) {
    cubuk(k, m.koyuTahta, V(s * 0.25, sheer(0) - 0.1, -1.0), V(s * 0.38, sheer(0) - 0.06, 1.15), 0.035, true);
    const kurek = kutu(0.16, 0.025, 0.55, m.koyuTahta, s * 0.39, sheer(0) - 0.05, 1.3, k, 1); kurek.rotation.y = s * 0.06;
  }
  pisir(k);
  return k;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Gece göğü: platformun çevresinde yıldızlar ve ay (yalnızca gece görünür)
// ---------------------------------------------------------------------------------------------------------------------------
// ---------------------------------------------------------------------------------------------------------------------------
// Dart Adası: büyük, gerçekçi dart tahtası (Flân'daki astronotun tuttuğu gibi: siyah-krem dilimler, kırmızı-yeşil halkalar,
// bull, kenarında yumuşak LED halka, saplanmış dartlar); üstünde lider tabelası (en çok maç kazananın adı) ve altın taç.
// Yerel: tabanı y = 0, tahta +z'ye bakar. Tıklama hedefi userData.id = 'OrtakDart'.
// ---------------------------------------------------------------------------------------------------------------------------
const LW = 1024, LH = 400;
function dartTahtasiYapisi(m: Malz, dusuk: boolean) {
  const kok = new THREE.Group();
  const TR = 3.0, MERKEZ_Y = 6.4; // tahtanın (rakam halkası dahil) yarıçapı ve merkezinin yüksekliği
  // Ayak: taş kaide, koyu ahşap direk, arkada payanda
  const ayak = new THREE.Group();
  kutu(3.6, 0.5, 2.4, m.tas, 0, 0.25, -0.4, ayak);
  const direk = new THREE.Mesh(uvOlcek(new THREE.CylinderGeometry(0.28, 0.34, MERKEZ_Y, 12), 1, 2), m.koyuTahta); direk.position.set(0, MERKEZ_Y / 2 + 0.3, -0.55); ayak.add(direk);
  cubuk(ayak, m.koyuTahta, V(0, 0.5, -1.5), V(0, MERKEZ_Y - 1.2, -0.65), 0.16);
  kok.add(pisir(ayak));
  // Tahta: arka kasa, kenar çerçevesi, doku yüzü
  const tahta = new THREE.Group(); tahta.position.set(0, MERKEZ_Y, 0); kok.add(tahta);
  const kasa = new THREE.Mesh(new THREE.CylinderGeometry(TR + 0.45, TR + 0.45, 0.35, 48).rotateX(Math.PI / 2).translate(0, 0, -0.25), m.metal); tahta.add(kasa);
  const doku = dartTahtasiDokusu(dusuk ? 512 : 1024);
  const yuzM = isik(dusuk
    ? new THREE.MeshLambertMaterial({ map: doku, emissiveMap: doku, emissive: '#ffffff', emissiveIntensity: 0.4 })
    : new THREE.MeshStandardMaterial({ map: doku, emissiveMap: doku, emissive: '#ffffff', emissiveIntensity: 0.4, roughness: 0.85 }));
  const yuz = new THREE.Mesh(new THREE.CircleGeometry(TR, 64), yuzM); yuz.position.z = -0.05; tahta.add(yuz);
  // Kenarında yumuşak beyaz LED halka (ince çizgi + hafif hale)
  const ledM = isik(new THREE.MeshBasicMaterial({ color: '#eaf6ff', toneMapped: false }));
  tahta.add(new THREE.Mesh(new THREE.TorusGeometry(TR + 0.22, 0.06, 6, 96), ledM));
  const haleM = isik(new THREE.MeshBasicMaterial({ color: '#bfe4ff', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const haleH = new THREE.Mesh(new THREE.TorusGeometry(TR + 0.22, 0.32, 6, 64), haleM); tahta.add(haleH);
  // Saplanmış dartlar (T20, tek 20, bull yakını, T19): gövde, ok, kanatlar
  const mmB = (TR * 170 / 225) / 170;
  const okM = m.kuleMetal, kanatlar = ['#ff3b5c', '#3bc9ff', '#ffd23b', '#46e38a'].map((c) => isik(new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })));
  ([[103, 90 + 2], [135, 90 - 5], [9, 205], [103, 90 - 162]] as const).forEach(([r, a], i) => {
    const rad = a * Math.PI / 180, d = new THREE.Group();
    d.position.set(Math.cos(rad) * r * mmB, Math.sin(rad) * r * mmB, 0);
    d.rotation.set(-0.42 + i * 0.12, 0.38 - i * 0.22, 0); d.scale.setScalar(9.5); // belirgin açıyla saplı: önden bakınca da görünsün
    const p = (geo: THREE.BufferGeometry, mt: THREE.Material, z: number) => { const o = new THREE.Mesh(geo.rotateX(Math.PI / 2), mt); o.position.z = z; d.add(o); return o; };
    p(new THREE.CylinderGeometry(0.004, 0.004, 0.05, 5), okM, 0.025);
    p(new THREE.CylinderGeometry(0.013, 0.01, 0.1, 8), okM, 0.1);
    p(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 5), m.metal, 0.19);
    for (const rz of [0, Math.PI / 2]) { const k = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.07), kanatlar[i]); k.rotation.set(Math.PI / 2, rz, 0, 'XZY'); k.position.z = 0.215; d.add(k); }
    tahta.add(d);
  });
  // Lider tabelası (Poker Dünyası'ndaki gibi): altın çerçeve, ampul dizisi, "★ LİDER ★", en çok maç kazananın adı; üstünde altın taç
  const cv = document.createElement('canvas'); cv.width = LW; cv.height = LH;
  const liderDoku = new THREE.CanvasTexture(cv); liderDoku.colorSpace = THREE.SRGBColorSpace; liderDoku.anisotropy = 4;
  const liderCiz = (ad: string | null, galibiyet = 0) => {
    const g = cv.getContext('2d')!;
    g.clearRect(0, 0, LW, LH);
    const gr = g.createLinearGradient(0, 0, 0, LH); gr.addColorStop(0, '#0d1f2a'); gr.addColorStop(1, '#04090d');
    g.fillStyle = gr; g.beginPath(); g.roundRect(10, 10, LW - 20, LH - 20, 52); g.fill();
    g.strokeStyle = '#ffd25a'; g.lineWidth = 16; g.shadowColor = '#ffb020'; g.shadowBlur = 36; g.stroke();
    const n = 36; for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#fff4d0' : '#3bc9ff'; g.shadowBlur = 12; const x = 48 + (i * (LW - 96)) / (n - 1); g.beginPath(); g.arc(x, 40, 8, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(x, LH - 40, 8, 0, Math.PI * 2); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowBlur = 14; g.fillStyle = '#ffe7a6'; g.font = '800 60px sans-serif'; g.fillText('🎯  DART LİDERİ  🎯', LW / 2, 104);
    g.shadowColor = '#ffb020'; g.shadowBlur = 40; g.fillStyle = ad ? '#fff3c4' : '#d9c49a'; g.font = `900 ${ad ? 150 : 104}px sans-serif`;
    g.fillText(ad ? ad.toLocaleUpperCase('tr') : 'Henüz lider yok', LW / 2, ad ? 228 : 236, LW * 0.86);
    if (ad) { g.shadowBlur = 10; g.fillStyle = '#9fe7ff'; g.font = '700 50px sans-serif'; g.fillText(`${galibiyet} seri kazandı`, LW / 2, 318); }
    liderDoku.needsUpdate = true;
  };
  liderCiz(null);
  const TW = 9.6, TH = TW * (LH / LW), TY = MERKEZ_Y + TR + 1.2 + TH / 2;
  const altinM = dusuk ? new THREE.MeshLambertMaterial({ color: '#d8ad4c', emissive: '#5a3c08' }) : new THREE.MeshStandardMaterial({ color: '#d8ad4c', metalness: 0.85, roughness: 0.3, emissive: '#4a3206' });
  const cerceve = new THREE.Mesh(birlestir([[new THREE.BoxGeometry(TW + 0.5, TH + 0.5, 0.3), '#d8ad4c'], [new THREE.BoxGeometry(0.22, TY - TH / 2 - MERKEZ_Y - TR + 0.2, 0.22).translate(-TW * 0.3, -TH / 2 - (TY - TH / 2 - MERKEZ_Y - TR) / 2, -0.1), '#d8ad4c'], [new THREE.BoxGeometry(0.22, TY - TH / 2 - MERKEZ_Y - TR + 0.2, 0.22).translate(TW * 0.3, -TH / 2 - (TY - TH / 2 - MERKEZ_Y - TR) / 2, -0.1), '#d8ad4c']]), altinM);
  cerceve.position.set(0, TY, -0.35); kok.add(cerceve);
  const pano = new THREE.Mesh(new THREE.PlaneGeometry(TW, TH), isik(new THREE.MeshBasicMaterial({ map: liderDoku, toneMapped: false }))); pano.position.set(0, TY, -0.18); kok.add(pano);
  const tp = buyukTacParcalari();
  const tacM = dusuk ? new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#6a4a10', side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.22, emissive: '#6a4a10', side: THREE.DoubleSide });
  const tac = new THREE.Group(); tac.position.set(0, TY + TH / 2 + 0.3, -0.35); tac.scale.setScalar(1.25);
  tac.add(new THREE.Mesh(birlestir(tp.altin), isik(tacM)), new THREE.Mesh(birlestir(tp.kurk), isik(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#3a3630' }))),
    new THREE.Mesh(birlestir(tp.kadife), isik(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#2a0408', side: THREE.DoubleSide }))), new THREE.Mesh(birlestir(tp.mucevher), isik(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }))));
  kok.add(tac);
  // Tıklama hedefi (görünmez): tahta + tabela
  const hedef = new THREE.Mesh(new THREE.BoxGeometry(TW + 1, TY + TH / 2 + 3, 2.4), new THREE.MeshBasicMaterial({ visible: false }));
  hedef.position.set(0, (TY + TH / 2 + 3) / 2, 0); hedef.userData.id = 'OrtakDart'; kok.add(hedef);
  let vurgu = 0, vurguHedef = 0;
  return {
    kok, hedef, liderYaz: liderCiz,
    vurgula(v: boolean) { vurguHedef = v ? 1 : 0; },
    guncelle(s: number, dt: number) {
      tac.rotation.y = s * 0.35;
      vurgu += (vurguHedef - vurgu) * (1 - Math.exp(-dt * 10));
      haleM.opacity = 0.22 + 0.35 * vurgu + 0.05 * Math.sin(s * 2);
      yuzM.emissiveIntensity = 0.4 + 0.25 * vurgu;
      haleH.scale.setScalar(1 + 0.03 * vurgu);
    },
  };
}

function geceGogu(R: number) {
  const n = 420, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const th = rnd() * Math.PI * 2, ph = Math.acos(ara(0.05, 1)), r = R * ara(2.2, 2.9);
    p.set([Math.sin(ph) * Math.cos(th) * r, Math.cos(ph) * r * 0.75 + R * 0.1, Math.sin(ph) * Math.sin(th) * r], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const yildizM = new THREE.PointsMaterial({ color: '#dfe8ff', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false });
  const yildiz = new THREE.Points(g, yildizM); yildiz.visible = false; yildiz.name = 'GeceYildizlari';
  const ayDoku = tuval(256, 256, (c, w, h) => {
    const gr = c.createRadialGradient(w / 2, h / 2, w * 0.22, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(230,236,255,0.55)'); gr.addColorStop(1, 'rgba(120,150,255,0)');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#eef1fa'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.2, 0, Math.PI * 2); c.fill();
    for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(150,160,190,0.45)'; c.beginPath(); c.arc(w / 2 + ara(-34, 34), h / 2 + ara(-34, 34), ara(4, 11), 0, Math.PI * 2); c.fill(); }
  });
  const ayM = new THREE.SpriteMaterial({ map: ayDoku, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const ay = new THREE.Sprite(ayM); ay.scale.setScalar(R * 0.55); ay.position.set(-R * 1.5, R * 1.35, -R * 1.9); ay.visible = false;
  return {
    yildiz, ay,
    uygula(gece: number) { yildizM.opacity = gece * 0.95; ayM.opacity = gece; yildiz.visible = ay.visible = gece > 0.01; },
  };
}

// ---------------------------------------------------------------------------------------------------------------------------
// Figür (yaklaşık 1,75 birim)
// ---------------------------------------------------------------------------------------------------------------------------
type FigurAda = { id: string; kisi: string; renk: string; kiyafet: string };
function figurKur(m: Malz, ada: FigurAda, ten: string, sac: string, pantolon: string) {
  const kok = new THREE.Group();
  const dusukStd = (renk: string, harita?: THREE.Texture) => new THREE.MeshStandardMaterial({ color: renk, roughness: 0.75, map: harita ?? null });
  const tenM = new THREE.MeshStandardMaterial({ color: ten, roughness: 0.55 });
  const sacM = dusukStd(sac), pantM = dusukStd(pantolon, m.kumas), ustM = dusukStd(ada.kiyafet, m.kumas), ayakM = dusukStd('#2b2420');
  const govde = new THREE.Group(); kok.add(govde);
  const kapsul = (r: number, l: number, mat: THREE.Material) => new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 14), mat);
  for (const sx of [-1, 1]) {
    const ayak = kapsul(0.065, 0.14, ayakM); ayak.rotation.x = Math.PI / 2; ayak.position.set(sx * 0.1, 0.065, 0.04); kok.add(ayak);
    const bacak = kapsul(0.08, 0.7, pantM); bacak.position.set(sx * 0.1, 0.5, 0); kok.add(bacak);
  }
  const kalca = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.2, 20), pantM); kalca.position.y = 0.9; kalca.scale.z = 0.72; govde.add(kalca);
  // Gövde (tişört/gömlek): döner profil, önden arkaya basık
  const prof = [[0.19, 0.86], [0.2, 0.95], [0.215, 1.15], [0.235, 1.32], [0.24, 1.4], [0.2, 1.46], [0.1, 1.5], [0.06, 1.51]].map(([x, y]) => new THREE.Vector2(x, y));
  const gogus = new THREE.Mesh(uvOlcek(new THREE.LatheGeometry(prof, 28), 3, 2), ustM); gogus.scale.z = 0.7; govde.add(gogus);
  const yaka = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 6, 18).rotateX(Math.PI / 2), ustM); yaka.position.y = 1.5; govde.add(yaka);
  const kollar: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const omuz = new THREE.Group(); omuz.position.set(sx * 0.255, 1.4, 0); govde.add(omuz); kollar.push(omuz);
    const ust = kapsul(0.068, 0.2, ustM); ust.position.y = -0.14; omuz.add(ust);
    const kol = kapsul(0.052, 0.26, tenM); kol.position.y = -0.4; omuz.add(kol);
    const el = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), tenM); el.position.y = -0.58; el.scale.set(0.9, 1.15, 0.7); omuz.add(el);
    omuz.rotation.z = sx * 0.1;
  }
  const boyun = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.1, 12), tenM); boyun.position.y = 1.54; govde.add(boyun);
  const bas = new THREE.Group(); bas.position.y = 1.67; govde.add(bas);
  const kafa = new THREE.Mesh(new THREE.SphereGeometry(0.125, 24, 18), tenM); kafa.scale.set(0.92, 1.08, 1); bas.add(kafa);
  const sacK = new THREE.Mesh(new THREE.SphereGeometry(0.132, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), sacM); sacK.scale.set(0.95, 1.05, 1.04); sacK.position.set(0, 0.012, -0.008); sacK.rotation.x = -0.25; bas.add(sacK);
  for (const sx of [-1, 1]) {
    const kulak = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), tenM); kulak.position.set(sx * 0.115, 0, 0); kulak.scale.set(0.5, 1, 0.8); bas.add(kulak);
    const goz = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), ayakM); goz.position.set(sx * 0.042, 0.015, 0.112); bas.add(goz);
    const kas = kutu(0.04, 0.008, 0.01, sacM, sx * 0.042, 0.045, 0.116, bas, 1); void kas;
  }
  const burun = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), tenM); burun.position.set(0, -0.01, 0.125); burun.scale.set(0.8, 1, 1.2); bas.add(burun);
  // Üzerine gelince görünen ad
  const ad = adEtiketi(ada.kisi || ' ', ada.renk); ad.scale.set(3.2, 0.67, 1); ad.position.y = 2.25;
  (ad.material as THREE.SpriteMaterial).opacity = 0; (ad.material as THREE.SpriteMaterial).depthTest = false; ad.renderOrder = 30; ad.visible = false; kok.add(ad);
  // Tıklama/üzerine gelme hedefi (görünmez)
  const hedef = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.1, 4, 8), new THREE.MeshBasicMaterial({ visible: false }));
  hedef.position.y = 0.95; hedef.userData.id = 'OrtakFigur:' + ada.id; kok.add(hedef);
  const golge = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), m.golge); golge.position.y = 0.03; kok.add(golge);
  const faz = rnd() * 6;
  let vurgu = 0, hedefVurgu = 0;
  return {
    kok, hedef,
    vurgula(on: boolean) { hedefVurgu = on ? 1 : 0; },
    guncelle(s: number, dt: number) {
      const nefes = Math.sin(s * 2.1 + faz);
      gogus.scale.set(1 + 0.012 * nefes, 1 + 0.008 * nefes, 0.7 * (1 + 0.02 * nefes));
      govde.position.y = 0.004 * nefes;
      kok.rotation.z = 0.018 * Math.sin(s * 0.9 + faz);
      bas.rotation.y = 0.12 * Math.sin(s * 0.35 + faz); bas.rotation.x = 0.03 * Math.sin(s * 0.7 + faz);
      kollar[0].rotation.x = 0.05 * Math.sin(s * 1.05 + faz); kollar[1].rotation.x = -0.05 * Math.sin(s * 1.05 + faz);
      vurgu += (hedefVurgu - vurgu) * (1 - Math.exp(-dt * 10));
      (ad.material as THREE.SpriteMaterial).opacity = vurgu; ad.visible = vurgu > 0.02;
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------------------
// Dünya: bütün yerleşim A (ortak_sahne) ayarlarından
// ---------------------------------------------------------------------------------------------------------------------------
export function ortakGezegenKur(kalite: Kalite, A: SahneAyar) {
  tohum = 77;
  const dusuk = kalite === 'dusuk';
  const azHareket = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const kok = new THREE.Group(); kok.name = 'OrtakGezegen';
  const OL = A.gezegen.olcek; kok.scale.setScalar(OL); // her şey iç birimlerle kurulur, sahnede OL kat
  const OLCEK = A.kulubeler.olcek, PALM = A.palmiyeler.olcek;
  const R = A.gezegen.R, seg = dusuk ? 48 : 88;
  const TABAN_R = R / 1.32, TABAN_H = Math.sqrt(R ** 2 - TABAN_R ** 2);
  const kesik = Math.acos((TABAN_H - 0.4) / R);
  // Gezegen gövdesi: okyanus küre (yavaşça döner) ve atmosfer (gece lacivert)
  const yuzeyM = dusuk
    ? new THREE.MeshLambertMaterial({ map: okyanusGezegenDokusu(1024), emissive: A.gezegen.yuzeyIsik, emissiveIntensity: 0.6 })
    : new THREE.MeshStandardMaterial({ map: okyanusGezegenDokusu(2048), roughness: 0.32, metalness: 0.05, emissive: A.gezegen.yuzeyIsik, emissiveIntensity: 0.55 });
  const kure = new THREE.Mesh(new THREE.SphereGeometry(R, seg, seg / 2, 0, Math.PI * 2, kesik, Math.PI - kesik), yuzeyM);
  kok.add(kure);
  const ATM_GUN = new THREE.Color(A.gezegen.atmosferGunduz), ATM_GECE = new THREE.Color(A.gezegen.atmosferGece);
  const atmU = { uKes: { value: TABAN_H }, uRenk: { value: ATM_GUN.clone() } };
  const atm = new THREE.Mesh(new THREE.SphereGeometry(R * 1.08, seg / 2, seg / 4), new THREE.ShaderMaterial({
    uniforms: atmU, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN; varying float vY; void main(){ vN = normalize(normalMatrix * normal); vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform float uKes; uniform vec3 uRenk; varying vec3 vN; varying float vY; void main(){ float i = pow(max(0.0, 0.72 - dot(vN, vec3(0.0,0.0,1.0))), 2.4); float kes = smoothstep(uKes, uKes - 7.0, vY); gl_FragColor = vec4(uRenk * i * 1.8 * kes, i * kes); }',
  }));
  kok.add(atm);

  // Adaların listesi (sıra önemli: rastgele yerleşim ve kayıkların yanı bu sıraya göre): ana adalar, küçük adalar, Dart Adası
  type Kayit = { id: string; s: AdaSekli };
  const anaA = A.ana_adalar.liste, kucukA = A.kucuk_adalar.liste, dartA = A.dart_adasi;
  const tum: Kayit[] = [
    ...anaA.map((a) => ({ id: a.id, s: { ...a.sekil, tepelik: a.arazi === 'tepelik', tepeler: a.tepeler } })),
    ...kucukA.map((a) => ({ id: a.id, s: { ...a.sekil, tepelik: false, tepeler: [[0, 0, a.yapi === 'kule' ? 0.25 : 0.35, 4]] as [number, number, number, number][] } })),
    ...(dartA.goster ? [{ id: 'dart', s: { ...dartA.sekil, tepelik: false, tepeler: [[0, -1, 0.3, 3]] as [number, number, number, number][] } }] : []),
  ];
  const iskeleAyar = (id: string) => A.iskeleler.liste.find((x) => x.ada === id) ?? null;

  // Taban: okyanus platformu, pervaz ve LED kenar
  const taban = new THREE.Group(); taban.position.y = TABAN_H; kok.add(taban);
  const segT = dusuk ? 96 : 176;
  const rk = A.renkler;
  const suU = {
    uZaman: { value: 0 }, uDon: { value: new THREE.Vector2(1, 0) }, uTabanR: { value: TABAN_R },
    uAda: { value: tum.map(({ s }) => new THREE.Vector4(s.cx, s.cz, s.r0, s.faz)) },
    uKat: { value: tum.map(({ s }) => new THREE.Vector4(s.a[0], s.a[1], s.a[2], 0)) },
    uGunes: { value: new THREE.Vector3(...A.gece_gunduz.gunesYon).normalize() }, uGunesRenk: { value: new THREE.Color(A.gece_gunduz.gunesRenk) }, uOrtam: { value: A.gece_gunduz.ortam }, uGunduz: { value: 1 },
    uDerin: { value: new THREE.Color(rk.suDerin) }, uOrta: { value: new THREE.Color(rk.suOrta) }, uSig: { value: new THREE.Color(rk.suSig) },
    uGok: { value: new THREE.Color(rk.gok) }, uGece: { value: new THREE.Color(rk.geceGok) },
  };
  if (!tum.length) { suU.uAda.value.push(new THREE.Vector4(0, 0, -1e3, 0)); suU.uKat.value.push(new THREE.Vector4()); }
  const su = new THREE.Mesh(new THREE.CircleGeometry(TABAN_R - 0.15, segT).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: suU, vertexShader: SU_VS, fragmentShader: SU_FS(Math.max(1, tum.length)) }));
  taban.add(su);
  taban.add(new THREE.Mesh(new THREE.TorusGeometry(TABAN_R - 0.3, 0.5, 10, segT).rotateX(Math.PI / 2).translate(0, 0.08, 0), new THREE.MeshStandardMaterial({ color: A.gezegen.pervazRenk, roughness: 0.9 })));
  taban.add(new THREE.Mesh(new THREE.CylinderGeometry(TABAN_R + 0.1, TABAN_R + 0.1, 0.8, segT, 1, true).translate(0, -0.4, 0), new THREE.MeshLambertMaterial({ color: A.gezegen.yanRenk })));
  taban.add(new THREE.Mesh(new THREE.TorusGeometry(TABAN_R + 0.15, 0.14, 6, segT * 2).rotateX(Math.PI / 2).translate(0, 0.05, 0), new THREE.MeshBasicMaterial({ color: A.gezegen.ledRenk, toneMapped: false })));

  // Ayrıntılar
  const detay = new THREE.Group(); taban.add(detay);
  const m = malzemeler(dusuk, A.kayiklar);
  const figurler: ReturnType<typeof figurKur>[] = [];
  const hedefler: THREE.Object3D[] = [];
  const kampYerleri: THREE.Vector3[] = [];
  let ates: ReturnType<typeof kerpicKulube> | null = null;
  const yukseklikF = (i: number) => (x: number, z: number) => yukseklik(tum[i].s, x, z);
  /** Adanın kıyısında, verilen açıdaki nokta (rn: kıyıya göre oran) */
  const kiyiNoktasi = (i: number, a: number, rn: number) => { const s = tum[i].s, r = rn * kiyiR(s, a); return { x: s.cx + Math.cos(a) * r, z: s.cz + Math.sin(a) * r }; };
  /** Kıyı boyunca palmiye halkası (ortası boş kalır); her ada için tek ağa birleştirilir */
  const palmiyeHalkasi = (i: number, adet: number, rn0: number, rn1: number, bosAci: number[], boy: [number, number], detayli: boolean, olcek = PALM, bosGen = 0.38) => {
    const g = new THREE.Group(), h = yukseklikF(i);
    for (let p = 0; p < adet; p++) {
      const a = (p / adet) * Math.PI * 2 + ara(-0.12, 0.12);
      if (bosAci.some((b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < bosGen)) continue; // iskelenin önü açık
      const { x, z } = kiyiNoktasi(i, a, ara(rn0, rn1));
      const pal = palmiye(m, ara(boy[0], boy[1]), ara(0.7, 1.5), a + ara(-0.3, 0.3), detayli);
      pal.position.set(x, h(x, z) - 0.05, z); pal.scale.setScalar(olcek * ara(0.9, 1.1)); g.add(pal);
    }
    if (g.children.length) detay.add(pisir(g));
  };
  /** Ada etiketi (her zaman okunur) */
  const etiketKoy = (metin: string, renk: string, x: number, y: number, z: number, olcek = 1) => {
    const et = adEtiketi(metin, renk); et.scale.set(21 * olcek, 4.4 * olcek, 1);
    (et.material as THREE.SpriteMaterial).depthTest = false; et.renderOrder = 25; et.position.set(x, y, z); detay.add(et); return et;
  };

  // --- Ana adalar: geniş boş arazi, kulübe, kulübenin önü boş; çevresinde kamp ateşi yerleri
  anaA.forEach((ada, i) => {
    const s = tum[i].s;
    detay.add(new THREE.Mesh(adaGeometrisi(s, rk, dusuk ? 30 : 46, dusuk ? 96 : 160), m.arazi));
    const h = yukseklikF(i);
    const zemin = (x: number, z: number, r: number) => Math.min(h(x - r, z - r), h(x + r, z - r), h(x - r, z + r), h(x + r, z + r), h(x, z));
    const ku = A.kulubeler.liste.find((k) => k.ada === ada.id);
    if (ku) {
      const sag = ku.dx >= 0;
      const kx = s.cx + ku.dx, kz = s.cz + ku.dz, yon = ku.yon;
      const ileri = V(Math.sin(yon), 0, Math.cos(yon)), yan = V(Math.cos(yon), 0, -Math.sin(yon));
      if (ku.tip === 'ahsap') { const k = pisir(ahsapKulube(m)); k.scale.setScalar(OLCEK); k.position.set(kx, zemin(kx, kz, 3.2), kz); k.rotation.y = yon; detay.add(k); }
      else { const k = kerpicKulube(m); k.kor.userData.canli = true; pisir(k.kok); k.kok.scale.setScalar(OLCEK); k.kok.position.set(kx, zemin(kx, kz, 3.3), kz); k.kok.rotation.y = yon; detay.add(k.kok); ates = k; }
      if (ku.figur) {
        const fg = ku.figur;
        const f = figurKur(m, { id: ada.id, kisi: fg.kisi, renk: ada.renk, kiyafet: fg.kiyafet }, fg.ten, fg.sac, fg.pantolon);
        const fp = V(kx, 0, kz).addScaledVector(ileri, 4.7 * OLCEK).addScaledVector(yan, (sag ? 1.2 : -1.2) * OLCEK);
        f.kok.position.set(fp.x, h(fp.x, fp.z), fp.z); f.kok.rotation.y = yon + (sag ? -0.2 : 0.2); f.kok.scale.setScalar(OLCEK);
        detay.add(f.kok); figurler.push(f); hedefler.push(f.hedef);
      }
      // Kamp ateşi yerleri: kulübenin iki yanı ve arkası (ön taraf boş kalır)
      const n = A.kamp_atesleri.adet;
      for (let c = 0; c < n; c++) {
        const a = yon + Math.PI * (0.42 + (n > 1 ? c / (n - 1) : 0.5) * 1.16);
        let px = kx + Math.sin(a) * A.kamp_atesleri.uzaklik * OLCEK, pz = kz + Math.cos(a) * A.kamp_atesleri.uzaklik * OLCEK;
        const d = Math.hypot(px - s.cx, pz - s.cz), lim = 0.8 * kiyiR(s, Math.atan2(pz - s.cz, px - s.cx));
        if (d > lim) { px = s.cx + (px - s.cx) * (lim / d); pz = s.cz + (pz - s.cz) * (lim / d); }
        kampYerleri.push(V(px, h(px, pz), pz));
      }
    }
    // Doğa yalnızca kıyı şeridinde: palmiyeler, kayalar, (tepelikte) çalılar; ortası geniş boş arazi
    const iskeleAci = iskeleAyar(ada.id)?.aci ?? Math.PI / 2;
    const duz = ada.arazi === 'duz';
    palmiyeHalkasi(i, ada.palmiye, 0.8, 0.9, [iskeleAci], A.palmiyeler.anaBoy, false, PALM, 0.3);
    const doga = new THREE.Group();
    for (let p = 0; p < ada.kaya; p++) {
      const a = rnd() * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a - iskeleAci), Math.cos(a - iskeleAci))) < 0.4) continue;
      const { x, z } = kiyiNoktasi(i, a, duz ? ara(0.9, 1.02) : ara(0.78, 1.0));
      const r = duz ? ara(0.5, 1.0) : ara(0.6, 1.6);
      const k = kaya(duz ? m.kaya : m.sicakKaya, r); k.position.set(x, h(x, z) - r * 0.2, z); doga.add(k);
    }
    for (let p = 0; p < ada.cali; p++) {
      const { x, z } = kiyiNoktasi(i, ara(Math.PI * 1.1, Math.PI * 1.9), ara(0.62, 0.85)); // arka kenar, tepelerin dibi
      const c = cali(m, ara(0.6, 1.1)); c.position.set(x, h(x, z) - 0.1, z); doga.add(c);
    }
    if (doga.children.length) detay.add(pisir(doga));
    etiketKoy(ada.ad, ada.renk, s.cx, ada.etiketY, s.cz);
  });

  // --- Küçük adalar: kenarları palmiye halkası, ortası boş; ağaç ev ya da elektrik kulesi. "Yakında" yazısı.
  const yakindaEtiketleri: { id: string; et: THREE.Sprite; vurgu: number; hedef: number; sure: number }[] = [];
  const kuleler: ReturnType<typeof elektrikKulesi>[] = [];
  kucukA.forEach((ka, j) => {
    const i = anaA.length + j, s = tum[i].s, h = yukseklikF(i);
    detay.add(new THREE.Mesh(adaGeometrisi(s, rk, dusuk ? 18 : 26, dusuk ? 64 : 96), m.arazi));
    const yx = s.cx + ka.yapiDx, yz = s.cz + ka.yapiDz;
    if (ka.yapi === 'agacEv') { const e = pisir(agacEv(m)); e.position.set(yx, h(yx, yz) - 0.1, yz); e.rotation.y = ka.yapiYon; detay.add(e); }
    else if (ka.yapi === 'kule') { const k = elektrikKulesi(m); k.kok.position.set(yx, h(yx, yz), yz); k.kok.rotation.y = ka.yapiYon; detay.add(k.kok); kuleler.push(k); }
    palmiyeHalkasi(i, ka.palmiye, 0.86, 0.97, [iskeleAyar(ka.id)?.aci ?? Math.PI / 2], A.palmiyeler.kucukBoy, true, PALM * A.palmiyeler.kucukOlcek, 0.8);
    etiketKoy(ka.ad, ka.renk, s.cx, ka.etiketY, s.cz, 0.78);
    if (ka.yakinda) {
      const yk = adEtiketi('Yakında', '#fbbf24'); yk.scale.set(12, 2.5, 1); yk.position.set(s.cx, ka.etiketY - 3.6, s.cz);
      (yk.material as THREE.SpriteMaterial).depthTest = false; (yk.material as THREE.SpriteMaterial).opacity = 0; yk.visible = false; yk.renderOrder = 26; detay.add(yk);
      yakindaEtiketleri.push({ id: 'OrtakAda:' + ka.id, et: yk, vurgu: 0, hedef: 0, sure: 0 });
    }
    // Tıklama hedefi (görünmez): adanın tamamı
    const hd = new THREE.Mesh(new THREE.CylinderGeometry(s.r0 * 1.08, s.r0 * 1.08, 20, 16), new THREE.MeshBasicMaterial({ visible: false }));
    hd.position.set(s.cx, 9, s.cz); hd.userData.id = 'OrtakAda:' + ka.id; detay.add(hd); hedefler.push(hd);
  });

  // --- Dart Adası: palmiye halkası (iskelenin önü açık), büyük dart tahtası ve üstünde lider tabelası
  const dart = dartA.goster ? (() => {
    const i = tum.length - 1, s = tum[i].s, h = yukseklikF(i);
    detay.add(new THREE.Mesh(adaGeometrisi(s, rk, dusuk ? 16 : 22, dusuk ? 56 : 84), m.arazi));
    palmiyeHalkasi(i, dartA.palmiye, 0.84, 0.95, [iskeleAyar('dart')?.aci ?? Math.PI / 2], A.palmiyeler.dartBoy, true, PALM * A.palmiyeler.dartOlcek, 0.62);
    const d = dartTahtasiYapisi(m, dusuk);
    d.kok.position.set(s.cx, h(s.cx, s.cz + dartA.tahtaDz) - 0.05, s.cz + dartA.tahtaDz); detay.add(d.kok); hedefler.push(d.hedef);
    etiketKoy(dartA.ad, dartA.renk, s.cx, dartA.etiketY, s.cz + dartA.tahtaDz, 0.7);
    return d;
  })() : null;

  // --- İskeleler ve kayıklar: kıyıdan suya uzanan iskele; yanında bağlı, hafifçe sallanan kayık
  const kayiklar: { k: THREE.Object3D; faz: number; x0: number }[] = [];
  tum.forEach(({ id, s }, i) => {
    const ia = iskeleAyar(id); if (!ia || ia.uzunluk <= 0) return;
    const a = ia.aci, kr = kiyiR(s, a), L = Math.min(40, ia.uzunluk);
    const g = new THREE.Group();
    g.position.set(s.cx + Math.cos(a) * kr * 0.88, 0, s.cz + Math.sin(a) * kr * 0.88);
    g.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
    g.add(pisir(iskele(m, L)));
    if (A.kayiklar.goster) {
      const yanX = (i % 2 ? -1 : 1) * 1.75;
      const tk = new THREE.Group(); tk.userData.canli = true; tk.position.set(yanX, 0.12, L - 1.9); g.add(tk);
      tk.add(kayik(m));
      sarkik(g, m.halat, V(Math.sign(yanX) * 0.92, 1.0, L - 0.2), V(yanX, 0.35, L - 0.25), 0.25, 0.03); // bağlama halatı
      kayiklar.push({ k: tk, faz: i * 1.7, x0: yanX });
    }
    detay.add(g);
  });

  // --- Kamp ateşleri, gece göğü
  const kamp = kampAtesleri(m, kampYerleri, OLCEK, OL, A.kamp_atesleri.alevBoyut, A.kamp_atesleri.parilti); detay.add(kamp.kok);
  const gok = geceGogu(R); if (A.gece_gunduz.yildiz) detay.add(gok.yildiz, gok.ay);

  const dunyaAdi = adEtiketi(A.gezegen.ad, A.gezegen.adRenk); dunyaAdi.scale.set(46, 9.6, 1); dunyaAdi.position.y = R - TABAN_H + 46; taban.add(dunyaAdi);

  // Gezegenin kendi çerçevesi (merkez gezegen merkezinde): ortak yapılar buna eklenir
  const yerel = new THREE.Group(); kok.add(yerel);

  // --- Gece/gündüz: ışıksız malzemeler geceleri koyu laciverte çekilir; pencereler, fenerler, ateşler ve ikaz lambaları yanar
  const renkler: [THREE.MeshStandardMaterial | THREE.MeshLambertMaterial, THREE.Color][] = [];
  {
    const gorulen = new Set<THREE.Material>();
    kok.traverse((o) => {
      const ms = (o as THREE.Mesh).material; if (!ms) return;
      for (const mt of Array.isArray(ms) ? ms : [ms]) {
        if (gorulen.has(mt) || mt.userData.isik) continue; gorulen.add(mt);
        if ((mt as THREE.MeshStandardMaterial).isMeshStandardMaterial || (mt as THREE.MeshLambertMaterial).isMeshLambertMaterial) renkler.push([mt as THREE.MeshStandardMaterial, (mt as THREE.MeshStandardMaterial).color.clone()]);
      }
    });
  }
  const haleler: THREE.Sprite[] = [];
  detay.traverse((o) => { if ((o as THREE.Sprite).isSprite && o.userData.gece && !o.parent?.userData.canli) haleler.push(o as THREE.Sprite); });
  const GECE_TON = new THREE.Color(A.gece_gunduz.geceTon), ton = new THREE.Color();
  const gunesRenk = new THREE.Color(A.gece_gunduz.gunesRenk).multiplyScalar(A.gece_gunduz.gunesGuc * 0.42);
  let gece = 0, geceHedef = 0;
  const geceUygula = (g: number) => {
    gece = g;
    ton.setRGB(1, 1, 1).lerp(GECE_TON, g);
    for (const [mt, c] of renkler) mt.color.copy(c).multiply(ton);
    m.camSari.emissiveIntensity = 0.03 + 1.8 * g; m.camTuruncu.emissiveIntensity = 0.03 + 1.9 * g;
    m.beyazLamba.color.setRGB(0.25 + 0.75 * g, 0.24 + 0.72 * g, 0.2 + 0.64 * g);
    for (const h of haleler) { h.material.opacity = g; h.visible = g > 0.01; } // gündüz hiç çizilmez
    atmU.uRenk.value.copy(ATM_GUN).lerp(ATM_GECE, g);
    gok.uygula(g);
  };
  geceUygula(0);

  const v = new THREE.Vector3();
  return {
    kok, detay, hedefler, yerel,
    /** Gezegenin sahnedeki yarıçapı ve platformun yüksekliği (merkezden); ic*: gezegenin kendi (ölçeksiz) birimleri */
    R: R * OL, tabanY: TABAN_H * OL, icR: R, icTabanY: TABAN_H,
    /** Dart lider tabelası: en çok maç kazananın adı (yoksa "Henüz lider yok") */
    dartLiderYaz(ad: string | null, galibiyet = 0) { dart?.liderYaz(ad, galibiyet); },
    /** Varsayılan kamera: adaların önünden (+z), ~38° yukarıdan; hedef ve konum */
    yakinPlan(h: THREE.Vector3, konum: THREE.Vector3) {
      h.set(0, TABAN_H * OL * 0.55, 0);
      v.set(0, 0, 1).multiplyScalar(Math.cos(0.66)).add(konum.set(0, Math.sin(0.66), 0));
      konum.copy(h).addScaledVector(v, R * OL * 4.1);
    },
    /** Üzerine gelince: figürün adı ya da küçük adanın "Yakında" yazısı görünür */
    vurgula(id: string | null) {
      for (const f of figurler) f.vurgula(f.hedef.userData.id === id);
      for (const y of yakindaEtiketleri) y.hedef = y.id === id ? 1 : 0;
      dart?.vurgula(id === 'OrtakDart');
    },
    /** Küçük adaya dokununca: "Yakında" yazısı birkaç saniye görünür */
    yakinda(id: string) { const y = yakindaEtiketleri.find((x) => x.id === id); if (y) y.sure = 2.6; },
    /** Gece (true) / gündüz (false); aninda: geçiş efekti olmadan */
    geceAyarla(g: boolean, aninda = false) { geceHedef = g ? 1 : 0; if (aninda || azHareket) geceUygula(geceHedef); },
    gece: () => gece,
    guncelle(t: number, dt: number) {
      const s = t / 1000;
      kure.rotation.y += dt * A.gezegen.donmeHizi;
      if (gece !== geceHedef) geceUygula(Math.abs(geceHedef - gece) < 0.01 ? geceHedef : gece + (geceHedef - gece) * (1 - Math.exp(-dt * A.gece_gunduz.gecisHizi)));
      suU.uZaman.value = s;
      suU.uGunesRenk.value.copy(gunesRenk).multiplyScalar(1 - 0.72 * gece);
      suU.uOrtam.value = A.gece_gunduz.ortam * (1 - 0.6 * gece);
      suU.uGunduz.value = THREE.MathUtils.clamp(suU.uGunes.value.y * 3 + 0.3, 0, 1) * (1 - gece);
      for (const f of figurler) f.guncelle(s, dt);
      if (ates) {
        const tit = 0.75 + 0.25 * Math.sin(s * 11) * Math.sin(s * 7.3 + 1);
        ates.alev.scale.setScalar(1.1 * tit); ates.alev2.scale.setScalar(0.55 * (0.85 + 0.15 * Math.sin(s * 13)));
        (ates.kor.material as THREE.MeshBasicMaterial).color.setRGB(0.25 + 0.75 * gece, (0.15 + 0.2 * gece) + 0.1 * tit * gece, 0.08);
      }
      kamp.guncelle(s, gece);
      dart?.guncelle(s, dt);
      for (const k of kuleler) k.guncelle(s, gece);
      const sl = A.kayiklar.sallanma;
      for (const k of kayiklar) { // iskeleye bağlı: yerinde hafifçe yükselip alçalır, yalpalar
        k.k.position.y = 0.12 + 0.07 * sl * Math.sin(s * 1.3 + k.faz);
        k.k.position.x = k.x0 + 0.06 * sl * Math.sin(s * 0.45 + k.faz);
        k.k.rotation.z = 0.045 * sl * Math.sin(s * 1.1 + k.faz); k.k.rotation.x = 0.025 * sl * Math.sin(s * 0.9 + k.faz * 1.3); k.k.rotation.y = 0.04 * sl * Math.sin(s * 0.38 + k.faz);
      }
      for (const y of yakindaEtiketleri) {
        y.sure = Math.max(0, y.sure - dt);
        y.vurgu += (Math.max(y.hedef, y.sure > 0 ? 1 : 0) - y.vurgu) * (1 - Math.exp(-dt * 10));
        (y.et.material as THREE.SpriteMaterial).opacity = y.vurgu; y.et.visible = y.vurgu > 0.02;
      }
    },
    /** Bütün geometri, malzeme ve dokuları bırakır (ayar değişince gezegen yeniden kurulur) */
    birak() {
      const dokular = new Set<THREE.Texture>();
      kok.traverse((o) => {
        const ms = o as THREE.Mesh; ms.geometry?.dispose();
        const mats = ms.material ? (Array.isArray(ms.material) ? ms.material : [ms.material]) : [];
        for (const mt of mats) { for (const val of Object.values(mt)) if ((val as THREE.Texture)?.isTexture) dokular.add(val as THREE.Texture); mt.dispose(); }
      });
      for (const d of dokular) d.dispose();
      m.kumas.dispose();
    },
  };
}
export type OrtakGezegen = ReturnType<typeof ortakGezegenKur>;

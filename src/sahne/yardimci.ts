/**
 * Ortak gezegenin çizim yardımcıları (tuvalde dokular, ad etiketi, dart tahtası dokusu, taç, geometri birleştirme).
 * Dış dosya ya da istek yok; her şey tarayıcıda çizilir.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type Kalite = 'dusuk' | 'orta' | 'yuksek';
export type Parca = [THREE.BufferGeometry, string];

export const radyal = (ic: string, dis: string, n = 64) => {
  const cv = document.createElement('canvas'); cv.width = cv.height = n;
  const g = cv.getContext('2d')!, r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  r.addColorStop(0, ic); r.addColorStop(1, dis);
  g.fillStyle = r; g.fillRect(0, 0, n, n);
  return new THREE.CanvasTexture(cv);
};

/** Gezegenin üstünde ad etiketi */
export function adEtiketi(metin: string, renk: string) {
  const cv = document.createElement('canvas'); cv.width = 768; cv.height = 160;
  const g = cv.getContext('2d')!;
  g.font = 'bold 92px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = renk; g.shadowBlur = 28; g.fillStyle = '#ffffff'; g.fillText(metin, 384, 84);
  g.shadowBlur = 0; g.strokeStyle = renk; g.lineWidth = 3; g.strokeText(metin, 384, 84);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
  return s;
}

/** Gerçekçi dart tahtası dokusu: siyah-krem dilimler, kırmızı-yeşil double ve triple halkaları, bull, tel çizgiler, rakamlar */
export function dartTahtasiDokusu(n: number) {
  const cv = document.createElement('canvas'); cv.width = cv.height = n;
  const c = cv.getContext('2d')!, m = n / 2, mm = m / 225;
  c.fillStyle = '#121212'; c.beginPath(); c.arc(m, m, m, 0, Math.PI * 2); c.fill();
  const SIRA = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  const dilim = (r0: number, r1: number, a0: number, a1: number, renk: string) => {
    c.fillStyle = renk; c.beginPath(); c.arc(m, m, r1 * mm, a0, a1); c.arc(m, m, r0 * mm, a1, a0, true); c.closePath(); c.fill();
  };
  const d = Math.PI / 180;
  SIRA.forEach((_, i) => {
    const a0 = (-90 + i * 18 - 9) * d, a1 = a0 + 18 * d;
    const zemin = i % 2 ? '#e9d8ad' : '#1b1b1b', halka = i % 2 ? '#13854a' : '#c8102e';
    dilim(162, 170, a0, a1, halka); dilim(107, 162, a0, a1, zemin); dilim(99, 107, a0, a1, halka); dilim(15.9, 99, a0, a1, zemin);
  });
  c.fillStyle = '#13854a'; c.beginPath(); c.arc(m, m, 15.9 * mm, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#c8102e'; c.beginPath(); c.arc(m, m, 6.35 * mm, 0, Math.PI * 2); c.fill();
  // Tel çizgiler
  c.strokeStyle = 'rgba(200,205,212,0.55)'; c.lineWidth = Math.max(1, n / 512);
  for (const r of [6.35, 15.9, 99, 107, 162, 170]) { c.beginPath(); c.arc(m, m, r * mm, 0, Math.PI * 2); c.stroke(); }
  for (let i = 0; i < 20; i++) { const a = (-90 + i * 18 - 9) * d; c.beginPath(); c.moveTo(m + Math.cos(a) * 15.9 * mm, m + Math.sin(a) * 15.9 * mm); c.lineTo(m + Math.cos(a) * 170 * mm, m + Math.sin(a) * 170 * mm); c.stroke(); }
  // Rakamlar
  c.fillStyle = '#f2f2f2'; c.font = `bold ${Math.round(26 * mm)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  SIRA.forEach((sayi, i) => { const a = (-90 + i * 18) * d; c.fillText(String(sayi), m + Math.cos(a) * 196 * mm, m + Math.sin(a) * 196 * mm); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/**
 * Büyük, ayrıntılı altın kral tacı (yerel: tabanı y = 0, eni ~2.3, yüksekliği ~2.5): mücevherli bant, beyaz kürk kenar,
 * sekiz uç (incili), dört kemer (kemer boyunca inciler), içte kırmızı kadife kubbe, tepede küre ve yıldız.
 * Dönüş: altın, kürk, kadife, mücevher olmak üzere birkaç birleştirilmiş geometri.
 */
export function buyukTacParcalari() {
  const altin: Parca[] = [], kurk: Parca[] = [], kadife: Parca[] = [], mucevher: Parca[] = [];
  altin.push([new THREE.CylinderGeometry(1.08, 1.0, 0.8, 40, 1, true).translate(0, 0.55, 0), '#e8b94a']);
  altin.push([new THREE.CylinderGeometry(1.02, 1.02, 0.8, 40, 1, true).translate(0, 0.55, 0).scale(0.94, 1, 0.94), '#c99a30']);
  altin.push([new THREE.TorusGeometry(1.08, 0.07, 8, 48).rotateX(Math.PI / 2).translate(0, 0.95, 0), '#f3cf6a']);
  altin.push([new THREE.TorusGeometry(1.01, 0.06, 8, 48).rotateX(Math.PI / 2).translate(0, 0.17, 0), '#f3cf6a']);
  kurk.push([new THREE.TorusGeometry(1.06, 0.19, 10, 48).rotateX(Math.PI / 2).translate(0, 0.12, 0), '#f4f1ea']);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; kurk.push([new THREE.SphereGeometry(0.035, 6, 4).translate(Math.cos(a) * 1.24, 0.14, Math.sin(a) * 1.24), '#111111']); }
  // Bant mücevherleri: büyük ön taş ve sırayla kırmızı / mavi / yeşil
  const renkler = ['#ff2d55', '#2da8ff', '#2ee87a'];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, b = i === 3 ? 0.17 : 0.1;
    mucevher.push([new THREE.OctahedronGeometry(b, 0).translate(Math.cos(a) * 1.1, 0.56, Math.sin(a) * 1.1), renkler[i % 3]]);
    altin.push([new THREE.TorusGeometry(b + 0.03, 0.025, 4, 12).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * 1.09, 0.56, Math.sin(a) * 1.09), '#f3cf6a']);
  }
  // Sekiz uç: büyük ve küçük sırayla, uçlarında inci
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, buyuk = i % 2 === 0, h = buyuk ? 0.75 : 0.45;
    altin.push([new THREE.ConeGeometry(buyuk ? 0.2 : 0.14, h, 6).translate(Math.cos(a) * 1.02, 0.95 + h / 2, Math.sin(a) * 1.02), '#e8b94a']);
    kurk.push([new THREE.SphereGeometry(buyuk ? 0.11 : 0.08, 10, 8).translate(Math.cos(a) * 1.02, 0.97 + h, Math.sin(a) * 1.02), '#fffaf0']);
  }
  // Dört kemer (dikey yarım halkalar) ve üzerlerinde inciler
  for (let k = 0; k < 4; k++) {
    const yon = (k / 4) * Math.PI;
    altin.push([new THREE.TorusGeometry(0.98, 0.07, 8, 32, Math.PI).scale(1, 0.95, 1).rotateY(yon).translate(0, 0.95, 0), '#e8b94a']);
    for (let i = 1; i < 10; i++) {
      const t = (i / 10) * Math.PI, x = Math.cos(t) * 0.98, y = Math.sin(t) * 0.98 * 0.95 + 0.95;
      kurk.push([new THREE.SphereGeometry(0.045, 6, 4).translate(x * Math.cos(yon), y, -x * Math.sin(yon)), '#fffaf0']);
    }
  }
  // İçte kırmızı kadife kubbe
  kadife.push([new THREE.SphereGeometry(0.92, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.88, 1).translate(0, 0.95, 0), '#8a0f22']);
  // Tepede küre ve yıldız
  altin.push([new THREE.SphereGeometry(0.2, 16, 12).translate(0, 1.98, 0), '#f3cf6a']);
  altin.push([new THREE.TorusGeometry(0.2, 0.03, 6, 20).translate(0, 1.98, 0), '#c99a30']);
  mucevher.push([new THREE.OctahedronGeometry(0.17, 0).scale(1, 1.5, 1).translate(0, 2.36, 0), '#fff4c2']);
  return { altin, kurk, kadife, mucevher };
}

/** Parçaları köşe renkleriyle tek geometride birleştirir */
export function birlestir(parcalar: Parca[]) {
  const c = new THREE.Color();
  const g = mergeGeometries(parcalar.map(([g0, r]) => {
    const g1 = g0.index ? g0.toNonIndexed() : g0;
    if (g1.attributes.uv) g1.deleteAttribute('uv');
    if (g1.attributes.uv1) g1.deleteAttribute('uv1');
    c.set(r);
    const n = g1.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g1.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (!g1.attributes.normal) g1.computeVertexNormals();
    return g1;
  }))!;
  parcalar.forEach(([g0]) => g0.dispose());
  return g;
}

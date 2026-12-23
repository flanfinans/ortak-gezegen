/** Köprü, hisar, taşıt ve sokak parçalarının ortak geometri yardımcıları. Ag: çok sayıda küçük parçayı tek seferde kurucuya verir. */
import * as THREE from 'three';
import type { Kurucu, Malzeme } from '../motor/kurucu';

export type N3 = [number, number, number];
export type N2 = [number, number];
const cikar = (a: N3, b: N3): N3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const carp = (a: N3, b: N3): N3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const birim = (a: N3): N3 => { const u = Math.hypot(...a) || 1; return [a[0] / u, a[1] / u, a[2] / u]; };
export const ara = (a: number, b: number, t: number) => a + (b - a) * t;
/** a'dan b'ye n parçalık dizi (n + 1 sayı) */
export const dizi = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
/** a'dan b'ye, uçlarda pay bırakmadan yaklaşık `adim` aralıklı orta noktalar */
export const aralik = (a: number, b: number, adim: number) => { const n = Math.max(1, Math.round((b - a) / adim)), s = (b - a) / n; return Array.from({ length: n }, (_, i) => a + s * (i + 0.5)); };
/** Eksenlere paralel dikdörtgen halka (yatay kesit), dıştan bakınca saat yönünün tersi */
export const dortgen = (x: number, y: number, z: number, w: number, d: number): N3[] => [[x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2]];
/** Pahlı dikdörtgen halka */
export const pahli = (x: number, y: number, z: number, w: number, d: number, p: number): N3[] => { const a = w / 2, b = d / 2; return [[x - a + p, y, z + b], [x + a - p, y, z + b], [x + a, y, z + b - p], [x + a, y, z - b + p], [x + a - p, y, z - b], [x - a + p, y, z - b], [x - a, y, z - b + p], [x - a, y, z + b - p]]; };
/** Yuvarlak yatay halka; `sekil` açıya göre yarıçap çarpanı */
export const daire = (x: number, y: number, z: number, r: number, n: number, sekil: (a: number) => number = () => 1, faz = 0): N3[] => Array.from({ length: n }, (_, i) => { const a = faz + (i / n) * Math.PI * 2, q = r * sekil(a); return [x + Math.sin(a) * q, y, z + Math.cos(a) * q]; });

export class Ag {
  private p: number[] = []; private n: number[] = []; private i: number[] = [];
  private don: [x: number, y: number, z: number, c: number, s: number] | null = null;
  private kose(a: N3, n: N3) {
    const d = this.don; if (!d) { this.p.push(a[0], a[1], a[2]); this.n.push(n[0], n[1], n[2]); }
    else { this.p.push(a[0] * d[3] + a[2] * d[4] + d[0], a[1] + d[1], a[2] * d[3] - a[0] * d[4] + d[2]); this.n.push(n[0] * d[3] + n[2] * d[4], n[1], n[2] * d[3] - n[0] * d[4]); }
    return this.p.length / 3 - 1;
  }
  get bos() { return !this.i.length; }
  /** İçinde eklenenleri y ekseninde ry kadar döndürüp taşır (iç içe kullanılabilir) */
  icinde([x, y, z]: N3, ry: number, is: () => void) {
    const e = this.don, c = Math.cos(ry), s = Math.sin(ry);
    this.don = e ? [x * e[3] + z * e[4] + e[0], y + e[1], z * e[3] - x * e[4] + e[2], c * e[3] - s * e[4], s * e[3] + c * e[4]] : [x, y, z, c, s];
    is(); this.don = e; return this;
  }
  /** Üçgen ve dörtgen: köşeler ön yüzden bakınca saat yönünün tersi */
  uc(a: N3, b: N3, c: N3) { const n = birim(carp(cikar(b, a), cikar(c, a))); this.i.push(this.kose(a, n), this.kose(b, n), this.kose(c, n)); return this; }
  dort(a: N3, b: N3, c: N3, d: N3) { const n = birim(carp(cikar(c, a), cikar(d, b))), k = [a, b, c, d].map((q) => this.kose(q, n)); this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); return this; }
  /** Kutu: iki köşe; `yuz` çizilecek yüzler (x X y Y z Z; küçük harf eksi yön) */
  kutu(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, yuz = 'xXyYzZ') {
    for (const f of yuz) {
      if (f === 'x') this.dort([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
      else if (f === 'X') this.dort([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
      else if (f === 'y') this.dort([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
      else if (f === 'Y') this.dort([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
      else if (f === 'z') this.dort([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
      else this.dort([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    }
    return this;
  }
  /** Merkezli kutu: orta x, taban y, orta z */
  blok(x: number, y: number, z: number, w: number, h: number, d: number, yuz?: string) { return this.kutu(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, yuz); }
  /** İki nokta arası çubuk (uçları açık) */
  cubuk(a: N3, b: N3, r: number, n = 4, r2 = r) {
    const t = birim(cikar(b, a)), u = birim(carp(Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], t)), v = carp(t, u), ilk = this.p.length / 3;
    for (let j = 0; j <= n; j++) { const q = (j / n) * Math.PI * 2, c = Math.cos(q), s = Math.sin(q), m: N3 = [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s]; this.kose([a[0] + m[0] * r, a[1] + m[1] * r, a[2] + m[2] * r], m); this.kose([b[0] + m[0] * r2, b[1] + m[1] * r2, b[2] + m[2] * r2], m); }
    for (let j = 0; j < n; j++) { const k = ilk + j * 2; this.i.push(k, k + 2, k + 3, k, k + 3, k + 1); }
    return this;
  }
  /** İki nokta arası dikdörtgen kesitli kiriş: w yatay, h dikey ölçü */
  kiris(a: N3, b: N3, w: number, h: number) {
    const t = birim(cikar(b, a)), s = birim(Math.abs(t[1]) > 0.99 ? [0, 0, 1] : carp(t, [0, 1, 0])), y = carp(s, t);
    const q = (c: N3, i: number, j: number): N3 => [c[0] + s[0] * w * i + y[0] * h * j, c[1] + s[1] * w * i + y[1] * h * j, c[2] + s[2] * w * i + y[2] * h * j];
    const k = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], A = k.map(([i, j]) => q(a, i, j)), B = k.map(([i, j]) => q(b, i, j));
    for (let j = 0; j < 4; j++) { const m = (j + 1) % 4; this.dort(A[j], B[j], B[m], A[m]); }
    return this.dort(A[0], A[1], A[2], A[3]).dort(B[3], B[2], B[1], B[0]);
  }
  /** Kesiti yol boyunca uzatır. Kesit [sağ, yukarı], yol yönünde bakınca saat yönünün tersi; açık kesit için `kapali` = false */
  boyunca(kesit: N2[], yol: N3[], kapali = true, kapak = false) {
    const m = yol.length, cer = yol.map((_, i) => {
      const a = yol[Math.max(0, i - 1)], b = yol[i], c = yol[Math.min(m - 1, i + 1)], d1 = birim([b[0] - a[0], 0, b[2] - a[2]]), d2 = birim([c[0] - b[0], 0, c[2] - b[2]]);
      const g = i === 0 ? d2 : i === m - 1 ? d1 : birim([d1[0] + d2[0], 0, d1[2] + d2[2]]), g1 = i === 0 ? d2 : d1, uz = 1 / Math.max(0.35, g[0] * g1[0] + g[2] * g1[2]);
      return { s: [-g[2], 0, g[0]] as N3, uz };
    });
    const nok = (i: number, [a, b]: N2): N3 => [yol[i][0] + cer[i].s[0] * a * cer[i].uz, yol[i][1] + b, yol[i][2] + cer[i].s[2] * a * cer[i].uz];
    for (let j = 0; j < kesit.length - (kapali ? 0 : 1); j++) {
      const A = kesit[j], B = kesit[(j + 1) % kesit.length], u = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, na = (B[1] - A[1]) / u, ny = -(B[0] - A[0]) / u, ilk = this.p.length / 3;
      for (let i = 0; i < m; i++) { const n: N3 = [cer[i].s[0] * na, ny, cer[i].s[2] * na]; this.kose(nok(i, A), n); this.kose(nok(i, B), n); }
      for (let i = 0; i < m - 1; i++) { const k = ilk + i * 2; this.i.push(k, k + 2, k + 3, k, k + 3, k + 1); }
    }
    if (kapak) for (const t of THREE.ShapeUtils.triangulateShape(kesit.map((a) => new THREE.Vector2(...a)), [])) { const [a, b, c] = t.map((q) => kesit[q]); this.uc(nok(0, a), nok(0, b), nok(0, c)); this.uc(nok(m - 1, c), nok(m - 1, b), nok(m - 1, a)); }
    return this;
  }
  /** Aynı sayıda noktalı yatay halkaları alttan üste birleştirir */
  halkalar(h: N3[][], yumusak = false, kapak = true, kapali = true) {
    const m = h[0].length, son = kapali ? m : m - 1;
    if (!yumusak) { for (let i = 0; i < h.length - 1; i++) for (let j = 0; j < son; j++) { const q = (j + 1) % m; this.dort(h[i][j], h[i][q], h[i + 1][q], h[i + 1][j]); } }
    else {
      const ilk = this.p.length / 3;
      for (let i = 0; i < h.length; i++) for (let j = 0; j < m; j++) {
        const a = h[i][kapali ? (j + 1) % m : Math.min(m - 1, j + 1)], b = h[i][kapali ? (j + m - 1) % m : Math.max(0, j - 1)], c = h[Math.min(h.length - 1, i + 1)][j], d = h[Math.max(0, i - 1)][j];
        this.kose(h[i][j], birim(carp(cikar(a, b), cikar(c, d))));
      }
      for (let i = 0; i < h.length - 1; i++) for (let j = 0; j < son; j++) { const q = (j + 1) % m, a = ilk + i * m + j, b = ilk + i * m + q; this.i.push(a, b, b + m, a, b + m, a + m); }
    }
    if (kapak) this.yelpaze(h[h.length - 1]);
    return this;
  }
  /** Dışbükey çokgeni yelpaze gibi doldurur */
  yelpaze(h: N3[], ters = false) { for (let j = 1; j < h.length - 1; j++) ters ? this.uc(h[0], h[j + 1], h[j]) : this.uc(h[0], h[j], h[j + 1]); return this; }
  koy(k: Kurucu, mal: Malzeme, renk?: string, yer?: N3, donus?: N3) {
    if (!this.i.length) return k;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setIndex(this.i); this.p = []; this.n = []; this.i = [];
    return k.ekle(g, mal, yer, renk, donus);
  }
}

/** Cephe penceresi (xy düzlemi, +z dışarı): koyu cam, çevresinde çıkıntılı söve. Uzak düzeyde yalnız cam çizilir. */
export function pencere(cam: Ag, sove: Ag | null, x: number, y: number, w: number, h: number, o: { kemer?: boolean; c?: number; d?: number; denizlik?: boolean; bolme?: [number, number]; tac?: boolean; z?: number } = {}) {
  const { c = 0.18, d = 0.16, z = 0 } = o, a = w / 2, n = sove ? 8 : 4, yay = (r: number, q: number): N3[] => Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * Math.PI; return [x + Math.cos(t) * r, y + h + Math.sin(t) * r, q]; });
  const cz = z + (sove ? 0.03 : 0.12); cam.dort([x - a, y, cz], [x + a, y, cz], [x + a, y + h, cz], [x - a, y + h, cz]); if (o.kemer) cam.yelpaze(yay(a, cz));
  if (!sove) return;
  for (const s of [-1, 1]) { const p = x + s * a, q = x + s * (a + c); sove.kutu(Math.min(p, q), y, z, Math.max(p, q), y + h, z + d, 'xXZ'); }
  if (o.kemer) { const ic = yay(a, z + d), di = yay(a + c, z + d); for (let i = 0; i < n; i++) sove.dort(ic[i], di[i], di[i + 1], ic[i + 1]).dort([di[i][0], di[i][1], z], [di[i + 1][0], di[i + 1][1], z], di[i + 1], di[i]).dort(ic[i], ic[i + 1], [ic[i + 1][0], ic[i + 1][1], z], [ic[i][0], ic[i][1], z]); }
  else sove.kutu(x - a - c, y + h, z, x + a + c, y + h + c, z + d, 'xXyYZ');
  if (o.tac) sove.kutu(x - a - c - 0.15, y + h + c, z, x + a + c + 0.15, y + h + c + 0.14, z + d + 0.2, 'xXyYZ');
  if (o.denizlik !== false) sove.kutu(x - a - c - 0.1, y - 0.16, z, x + a + c + 0.1, y, z + d + 0.12, 'xXyYZ');
  if (o.bolme) { const [dik, yat] = o.bolme, ust = h + (o.kemer ? a : 0); for (let i = 1; i <= dik; i++) { const u = x - a + (w * i) / (dik + 1), t = o.kemer ? h + Math.sqrt(Math.max(0, a * a - (u - x) ** 2)) : h; sove.kutu(u - 0.04, y, z + 0.03, u + 0.04, y + t, z + 0.09, 'xXZ'); } for (let i = 1; i <= yat; i++) { const v = y + (ust * i) / (yat + 1); if (v < y + h + 0.05) sove.kutu(x - a, v - 0.04, z + 0.03, x + a, v + 0.04, z + 0.085, 'yYZ'); } }
}
/** Kırma çatı: w × d taban, saçak payı p, yükseklik h; mahya uzun kenar boyunca */
export function kirmaCati(g: Ag, x: number, y: number, z: number, w: number, d: number, h: number, p = 0.6, egim = 1) {
  const a = w / 2 + p, b = d / 2 + p, uz = Math.max(0, w >= d ? a - b * egim : b - a * egim), A: N3[] = [[x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], [x - a, y, z - b]];
  const m0: N3 = w >= d ? [x - uz, y + h, z] : [x, y + h, z + uz], m1: N3 = w >= d ? [x + uz, y + h, z] : [x, y + h, z - uz];
  if (w >= d) { if (uz > 0.01) g.dort(A[0], A[1], m1, m0).dort(A[2], A[3], m0, m1); else g.uc(A[0], A[1], m0).uc(A[2], A[3], m0); g.uc(A[1], A[2], m1).uc(A[3], A[0], m0); }
  else { if (uz > 0.01) g.dort(A[1], A[2], m1, m0).dort(A[3], A[0], m0, m1); else g.uc(A[1], A[2], m0).uc(A[3], A[0], m0); g.uc(A[0], A[1], m0).uc(A[2], A[3], m1); }
  return g;
}

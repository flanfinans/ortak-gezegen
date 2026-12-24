/**
 * Yakın bina ayrıntıları: balkon, cumba, silme, saçak, tente, klima, baca, parapet, depo... Hepsi dört köşeli yüzlerden, doğrudan
 * büyüyen dizilere yazılır (three nesnesi kurulmaz). Aks/kat kararları cephe.ts'den gelir; balkon dokudaki kapının önüne düşer.
 *
 * Köşe biçimi kurucu.ts ile aynı: position f32, normal i8, renk u8 (sRGB), mal u8, index. Ek malzeme numaraları (EK_MAL):
 *   16 demir korkuluk → kendi rengiyle, AYRINTI_GLSL'deki `korkuluk` ile çubuklu (bilinmezse dolu koyu levha görünür)
 *   64 + katman*2 + yanık → dokulu cephe hücresi (cumba yüzü): her yüz 4 köşedir ve 4'ün katından başlar, doku köşesi gl_VertexID & 3'tür
 *     (0 sol alt, 1 sağ alt, 2 sağ üst, 3 sol üst). `renk` duvar boyasıdır. Geometri başka ağla birleştirilirse köşe sayısı 4'ün katı kalmalı.
 */
import * as THREE from 'three';
import { MALZEMELER, MALZEME_RENK, type Malzeme } from './kurucu';
import { TARZLAR, cepheAyna, cepheBalkonMu, cepheBoya, cepheCikma, cepheGiris, cepheKatman, cepheOlcu, cepheYanik, tohumSayi, tohumYuzde, type Renk3, tohumOran } from './cephe';

export type BinaGirdi = {
  /** Taban çokgeni [x, z]*n (metre, dünya; x doğu, z güney). Duvar i, p[i] → p[i+1] gider ve +y'den (kuzey yukarı haritada) bakınca dışarısı
   *  gidiş yönünün SAĞINDA kalır; yani haritada saat yönünün tersine döner, dış normal = (-dz, dx)/|d|. Duvara dışarıdan bakınca p[i] soldadır.
   *  Ters verilirse kendisi çevirir. Son nokta ilkini yinelemez. */
  p: ArrayLike<number>; /** zemin kotu */ y: number; /** saçak yüksekliği, zeminden */ h: number; tarz: number; /** düz, kırma, beşik */ cati: 0 | 1 | 2;
  tohum: number; /** duvar boyası, sRGB 0–1 */ renk: [number, number, number]; /** duvar başına 0 yan/arka, 1 konut, 2 dükkânlı, 3 bitişik (ayrıntısız) */ tur: ArrayLike<number>;
};
export const EK_MAL = { korkuluk: 16, hucre: 64 } as const;
/** Kırma/beşik çatıda kabul edilen eğim (yükselme/yatay); çatı saçak ucunda (duvardan sacak.en dışarıda) h kotundan başlar. Baca, çatı penceresi, güneş paneli buna göre oturur */
export const CATI_EGIM = 0.42;
/** korkulukOrtme kullanan malzemeye eklenir: örtme MSAA örneklerine dağılır, renk olduğu gibi yazılır, hedefin alfası değişmez */
export const KORKULUK_MALZEME = { alphaToCoverage: true, transparent: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;

type R255 = readonly [number, number, number];
const onalti = (h: string): R255 => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const M = Object.fromEntries(MALZEMELER.map((a, i) => [a, i])) as Record<Malzeme, number>;
const DEMIR = onalti('#2f3234'), BEYAZ = onalti('#d6d5cf'), BETON = onalti('#a39e94'), KLIMA = onalti('#c9c7bf'), KOYU = onalti('#3a3d3f'), CAM = onalti(MALZEME_RENK.cam), CAM_ACIK = onalti('#6d7070'), GALVANIZ = onalti('#a9adac'), AHSAP = onalti('#7b563b'), YESIL = onalti('#46582f'), TUGLA = onalti('#8a5b48'), PANEL = onalti('#1b2232');
/** Ana çatıyla (bina.ts KIREMIT) aynı renkler ve aynı sıra: cumba ve çatı penceresi üstündeki parçalar ayrı tonda durmasın */
const KIREMIT: R255[] = [[163, 88, 62], [176, 101, 73], [147, 77, 55], [162, 102, 79]];
const TENTE = ['#8d2f2b', '#2f5b46', '#c9b183', '#27466b', '#b5652f', '#e2dccb', '#6b2d3a', '#7c8b52', '#3c4145'].map(onalti);
const TABELA = ['#7a2326', '#1f3f5c', '#2c5a48', '#d8d2c2', '#2b2c2e', '#b8862f', '#8a4a2a', '#e4e0d6', '#4a5a66'].map(onalti);
const CAMASIR = ['#d8dbe0', '#a34a4a', '#4a6a94', '#e3d9b8', '#5e7f6b', '#cfa0a4'].map(onalti);
const SACAK = TARZLAR.map((t) => (t.sacak.renk ? onalti(t.sacak.renk).map((v) => v * 0.87) as unknown as R255 : null)), SILME = TARZLAR.map((t) => (t.silme.renk ? onalti(t.silme.renk).map((v) => v * 0.87) as unknown as R255 : null));
const ON = 1, SOL = 4, SAG = 8, UST = 16, ALT = 32, YAN = 12, HEP = 61; // kutu yüzleri (2: arka)

export class AyrintiYazici {
  private P = new Float32Array(1 << 17); private N = new Int8Array(1 << 17); private C = new Uint8Array(1 << 17); private G = new Uint8Array(1 << 16);
  private v = 0; private tx = 0; private tz = 0; private bos = true;
  // o anki boya ve yerel çerçeve: u duvar boyunca (sağa), y yukarı, w dışarı
  private r = 0; private g = 0; private b = 0; private m = 0; private fx = 0; private fy = 0; private fz = 0; private dx = 1; private dz = 0;
  private X = new Float64Array(64); private Z = new Float64Array(64); private L = new Float64Array(64); private U = new Float64Array(64); private W = new Float64Array(64); private MX = new Float64Array(64); private MZ = new Float64Array(64); private T = new Uint8Array(64); private n = 0;
  private s = 1;
  get ucgen() { return this.v / 2; }

  private boya(c: R255, mal: number, k = 1) { this.r = Math.min(255, c[0] * k); this.g = Math.min(255, c[1] * k); this.b = Math.min(255, c[2] * k); this.m = mal; return this; }
  /** Dört köşe (dışarıdan bakınca saat yönünün tersine), dünya konumu (tx, tz'ye göre) ve normal */
  private yaz(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, dx: number, dy: number, dz: number, nx: number, ny: number, nz: number) {
    let i = this.v * 3, j = this.v;
    if (i + 12 > this.P.length) { const u = this.P.length * 2, P = new Float32Array(u), N = new Int8Array(u), C = new Uint8Array(u), G = new Uint8Array(u); P.set(this.P); N.set(this.N); C.set(this.C); G.set(this.G); this.P = P; this.N = N; this.C = C; this.G = G; }
    const P = this.P, N = this.N, C = this.C, G = this.G, r = this.r, g = this.g, b = this.b, m = this.m; nx *= 127; ny *= 127; nz *= 127;
    P[i] = ax; P[i + 1] = ay; P[i + 2] = az; P[i + 3] = bx; P[i + 4] = by; P[i + 5] = bz; P[i + 6] = cx; P[i + 7] = cy; P[i + 8] = cz; P[i + 9] = dx; P[i + 10] = dy; P[i + 11] = dz;
    for (let k = 0; k < 4; k++, i += 3, j++) { N[i] = nx; N[i + 1] = ny; N[i + 2] = nz; C[i] = r; C[i + 1] = g; C[i + 2] = b; G[j] = m; }
    this.v += 4;
  }
  /** Yerel çerçevede dört köşe (u, y, w) */
  private q(u0: number, y0: number, w0: number, u1: number, y1: number, w1: number, u2: number, y2: number, w2: number, u3: number, y3: number, w3: number, nu: number, ny: number, nw: number) {
    const x = this.fx, y = this.fy, z = this.fz, a = this.dx, c = this.dz; // u = (a, c), w = (-c, a)
    this.yaz(x + u0 * a - w0 * c, y + y0, z + u0 * c + w0 * a, x + u1 * a - w1 * c, y + y1, z + u1 * c + w1 * a, x + u2 * a - w2 * c, y + y2, z + u2 * c + w2 * a, x + u3 * a - w3 * c, y + y3, z + u3 * c + w3 * a, nu * a - nw * c, ny, nu * c + nw * a);
  }
  private kutu(u0: number, u1: number, y0: number, y1: number, w0: number, w1: number, f = HEP) {
    if (f & 1) this.q(u0, y0, w1, u1, y0, w1, u1, y1, w1, u0, y1, w1, 0, 0, 1);
    if (f & 2) this.q(u1, y0, w0, u0, y0, w0, u0, y1, w0, u1, y1, w0, 0, 0, -1);
    if (f & 4) this.q(u0, y0, w0, u0, y0, w1, u0, y1, w1, u0, y1, w0, -1, 0, 0);
    if (f & 8) this.q(u1, y0, w1, u1, y0, w0, u1, y1, w0, u1, y1, w1, 1, 0, 0);
    if (f & 16) this.q(u0, y1, w1, u1, y1, w1, u1, y1, w0, u0, y1, w0, 0, 1, 0);
    if (f & 32) this.q(u0, y0, w0, u1, y0, w0, u1, y0, w1, u0, y0, w1, 0, -1, 0);
  }
  private cerceve(i: number, y: number) { this.fx = this.X[i]; this.fz = this.Z[i]; this.fy = y; this.dx = this.U[i]; this.dz = this.W[i]; }
  private o() { this.s = Math.imul(this.s ^ (this.s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5; const t = this.s ^ (this.s >>> 13); return (Math.imul(t, 0x5bd1e995) >>> 8) / 16777216; }
  private sec<T>(a: readonly T[]) { return a[Math.min(a.length - 1, (this.o() * a.length) | 0)]; }
  /** Bütün çevreyi dolanan silme; dis: duvardan çıkma. yuz: ON | UST | ALT | 2 (iç yüz, `ic` kadar içeride) */
  private halka(y0: number, y1: number, dis: number, yuz: number, ic = 0) {
    const { X, Z, U, W, MX, MZ, n, T } = this;
    for (let i = 0; i < n; i++) {
      const j = i + 1 === n ? 0 : i + 1; if (T[i] === 3 && dis > 0) continue;
      const nx = -W[i], nz = U[i], ax = X[i] + MX[i] * dis, az = Z[i] + MZ[i] * dis, bx = X[j] + MX[j] * dis, bz = Z[j] + MZ[j] * dis, cx = X[j] - MX[j] * ic, cz = Z[j] - MZ[j] * ic, ex = X[i] - MX[i] * ic, ez = Z[i] - MZ[i] * ic;
      if (yuz & 1) this.yaz(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az, nx, 0, nz);
      if (yuz & 16) this.yaz(ax, y1, az, bx, y1, bz, cx, y1, cz, ex, y1, ez, 0, 1, 0);
      if (yuz & 32) this.yaz(ex, y0, ez, cx, y0, cz, bx, y0, bz, ax, y0, az, 0, -1, 0);
      if (yuz & 2) this.yaz(cx, y0, cz, ex, y0, ez, ex, y1, ez, cx, y1, cz, -nx, 0, -nz);
    }
  }
  private iceride(x: number, z: number) { const { X, Z, n } = this; let c = false; for (let i = 0, j = n - 1; i < n; j = i++) if (Z[i] > z !== Z[j] > z && x < ((X[j] - X[i]) * (z - Z[i])) / (Z[j] - Z[i]) + X[i]) c = !c; return c; }
  /** Noktanın en yakın duvara uzaklığı */
  private kenar(x: number, z: number) { const { X, Z, U, W, L, n } = this; let e = 1e9; for (let i = 0; i < n; i++) { const t = Math.min(L[i], Math.max(0, (x - X[i]) * U[i] + (z - Z[i]) * W[i])), a = x - X[i] - U[i] * t, b = z - Z[i] - W[i] * t; e = Math.min(e, a * a + b * b); } return Math.sqrt(e); }

  ekle(b: BinaGirdi) {
    let n = b.p.length >> 1; if (n < 3 || b.h < 2) return; const p = b.p;
    if (this.bos) { this.tx = p[0]; this.tz = p[1]; this.bos = false; }
    if (n > this.X.length) for (const k of ['X', 'Z', 'L', 'U', 'W', 'MX', 'MZ'] as const) this[k] = new Float64Array(n * 2);
    if (n > this.T.length) this.T = new Uint8Array(n * 2);
    const { X, Z, L, U, W, MX, MZ, T } = this; let alan = 0;
    for (let i = 0, j = n - 1; i < n; j = i++) alan += p[j * 2] * p[i * 2 + 1] - p[i * 2] * p[j * 2 + 1];
    const ters = alan > 0; let k = 0;
    for (let i = 0; i < n; i++) { // ters verilmişse duvarların türü de kayar
      const a = ters ? n - 1 - i : i, x = p[a * 2] - this.tx, z = p[a * 2 + 1] - this.tz, tu = b.tur[ters ? (n - 2 - i + n) % n : i] ?? 0; if (k && Math.hypot(x - X[k - 1], z - Z[k - 1]) < 0.05) { T[k - 1] = tu; continue; }
      X[k] = x; Z[k] = z; T[k++] = tu;
    }
    if (k > 1 && Math.hypot(X[0] - X[k - 1], Z[0] - Z[k - 1]) < 0.05) k--;
    n = this.n = k; if (n < 3) return;
    let mx = 0, mz = 0, uzun = 0, cevre = 0; alan = Math.abs(alan) / 2;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, x = X[j] - X[i], z = Z[j] - Z[i], l = Math.hypot(x, z); L[i] = l; U[i] = x / l; W[i] = z / l; mx += X[i] / n; mz += Z[i] / n; cevre += l; if (l > L[uzun]) uzun = i; }
    for (let i = 0; i < n; i++) { const j = (i + n - 1) % n, ax = -W[j] - W[i], az = U[j] + U[i], c = Math.max(0.35, 1 + W[j] * W[i] + U[j] * U[i]); MX[i] = ax / c; MZ[i] = az / c; }

    const t = b.tarz, S = b.tohum, H = b.h, y = b.y, tz = TARZLAR[t], m = cepheOlcu(t, 10, H).m; this.s = tohumSayi(S, 77, 7) | 1;
    const boyaR: R255 = t === 11 ? [b.renk[0] * 168, b.renk[1] * 162, b.renk[2] * 154] : [b.renk[0] * 214, b.renk[1] * 214, b.renk[2] * 214], duvarMal = t === 3 ? M.ahsap : t === 2 ? M.tas : t === 8 ? M.metal : M.siva, sade = n > 14 || H > 45;
    const vb = cepheBoya(t, S, 0, 1, 0, m, b.renk), vurgu: R255 = vb !== b.renk ? [vb[0] * 214, vb[1] * 214, vb[2] * 214] : [boyaR[0] * 0.86, boyaR[1] * 0.84, boyaR[2] * 0.82];
    const kk = tohumYuzde(S, 14, 81), ko = tz.korkuluk, tip = kk < ko[0] ? 0 : kk < ko[0] + ko[1] ? 1 : kk < ko[0] + ko[1] + ko[2] ? 2 : 3;

    // ---- çevre silmeleri ve saçak
    const sr = SACAK[t] ?? boyaR, kisa = tz.sacak, dik = t === 6 || t === 7;
    if (!dik) {
      if (b.cati !== 0 || t === 2 || t === 3 || t === 10) {
        const en = kisa.en * (0.85 + 0.35 * this.o());
        if (t === 2 || t === 10) { this.boya(sr, M.tas); this.halka(y + H - kisa.boy, y + H - kisa.boy * 0.45, en * 0.42, ON | ALT); this.boya(sr, M.tas, 1.04); this.halka(y + H - kisa.boy * 0.45, y + H + 0.02, en, HEP & ~YAN); }
        else { this.boya(sr, t === 3 ? M.ahsap : M.siva); this.halka(y + H - kisa.boy, y + H + 0.03, en, HEP & ~YAN); }
      }
      if (b.cati === 0) { const ph = t === 5 ? 1.05 : 0.55 + 0.45 * this.o(); this.boya(boyaR, t === 8 ? M.metal : M.siva); this.halka(y + H, y + H + ph, 0, ON | 2, 0.18); this.boya(BETON, M.beton, 1.08); this.halka(y + H + ph, y + H + ph + 0.06, 0.05, ON | UST, 0.22); }
      if (tz.silme.her && !sade && n <= 10) { // kat silmeleri (yalnız sokak cepheleri)
        const o = cepheOlcu(t, 10, H), c = SILME[t] ?? boyaR; this.boya(c, t === 2 ? M.tas : t === 3 ? M.ahsap : M.siva);
        for (let i = 0; i < n; i++) if ((T[i] === 1 || T[i] === 2) && L[i] > 2) { this.cerceve(i, y); for (let q = 0; q < m - 1; q += tz.silme.her) { if (q && t === 0 && (S & 3) > 1) break; const yy = o.zemin + q * o.kat, e = tz.silme.en, u = q || t === 2 ? 1 : 1.6; this.kutu(-e, L[i] + e, yy - tz.silme.boy * 0.5 * u, yy + tz.silme.boy * 0.5 * u, 0, e * u, q && e < 0.1 ? ON : ON | UST); } }
      }
    }
    // ---- duvarlar
    let klima = 0, giris = false;
    for (let i = 0; i < n; i++) {
      const tur = T[i], l = L[i]; if (tur === 3 || l < 1.4) continue;
      const o = cepheOlcu(t, l, H), aks = o.aks, na = o.n; this.cerceve(i, y);
      if (dik) { this.dikKayit(t, l, H, o, boyaR, S); if (tur && l > 9 && !giris) { giris = true; const c = o.pah + (cepheGiris(S, na) + 0.5) * aks; this.boya(t === 6 ? KOYU : GALVANIZ, M.metal); this.kutu(c - 3, c + 3, o.zemin * 0.62, o.zemin * 0.62 + 0.3, 0, 2.6); } continue; }
      if (t === 3 && !sade) { this.boya(SACAK[3]!, M.ahsap); this.kutu(0, 0.17, 0, H - 0.1, 0, 0.05, ON | SAG); this.kutu(l - 0.17, l, 0, H - 0.1, 0, 0.05, ON | SOL); } // köşe tahtaları
      if (tur && l > 4 && (t === 0 || t === 4 || t === 11 || t === 8) && this.o() < 0.6) { this.boya(GALVANIZ, M.metal, 0.85); const u = this.o() < 0.5 ? 0.12 : l - 0.24; this.kutu(u, u + 0.12, 0.2, H - 0.1, 0.02, 0.14, ON | (u > 1 ? SOL : SAG)); } // yağmur borusu
      if (!na) continue;
      const [ca, cb] = cepheCikma(t, S, na, m, tur);
      if (cb > ca) this.cumba(b, o, ca, cb, tur, boyaR, duvarMal, i);
      for (let a = 0; a < na; a++) { // balkonlar: yan yana gelenler birleşir
        if (!cepheBalkonMu(t, S, a, na, 1, m, tur)) continue;
        let s = a + 1; if (t !== 2 && t !== 3 && t !== 4) while (s < na && cepheBalkonMu(t, S, s, na, 1, m, tur)) s++;
        const dar = t === 2 ? 0.36 : t === 4 || t === 3 ? 0.2 : 0.14, u0 = o.pah + a * aks + aks * dar, u1 = o.pah + s * aks - aks * dar;
        const der = t === 2 ? 0.85 : t === 10 ? 0.45 : t === 9 ? 1.7 : t === 4 ? 0.8 : t === 3 ? 1.05 : (t === 1 && (S & 7) < 2) ? 0.22 : 1 + tohumYuzde(S, 15, 82) * 0.005;
        const son = t === 2 ? Math.min(m, 4) : t === 3 || t === 4 ? Math.min(m, 2) : m;
        for (let q = 1; q < son; q++) this.balkon(t, u0, u1, o.zemin + (q - 1) * o.kat, der, tip, vurgu, boyaR, m > 5, m > 9, o.kat, S, a * 64 + q, b.renk);
        if (son === m && der > 0.5 && t !== 2 && t !== 4 && (S & 8 || tip === 3)) { this.boya(boyaR, M.siva); this.kutu(u0, u1, H - 0.16, H, 0, der, HEP); }
        a = s - 1;
      }
      for (let a = 0; a < na; a++) { // zemin
        const kt = cepheKatman(t, S, a, na, 0, m, tur), c = o.pah + (a + 0.5) * aks;
        if ((kt & 7) === 7) { let s = a + 1; while (s < na && s >> 1 === a >> 1 && (cepheKatman(t, S, s, na, 0, m, tur) & 7) === 7) s++; this.dukkan(o.pah + a * aks + 0.08, o.pah + s * aks - 0.08, o.zemin); a = s - 1; }
        else if ((kt & 7) === 4 && tur && !giris) { giris = true;
          if (t === 8) { this.boya(GALVANIZ, M.metal); this.kutu(c - 2, c + 2, o.zemin * 0.9, o.zemin * 0.9 + 0.12, 0, 1.3); }
          else { const e = t === 10 ? 2.4 : t === 5 ? 1.7 : 1.05, w = t === 10 ? 2.6 : t === 5 ? 2 : 0.9, hh = o.zemin * (t === 2 ? 0.86 : 0.8); this.boya(t === 2 ? SACAK[2]! : t === 3 || t === 9 ? AHSAP : vurgu, t === 3 || t === 9 ? M.ahsap : M.siva); this.kutu(c - e, c + e, hh, hh + 0.16, 0, w); this.boya(BETON, M.beton); this.kutu(c - e, c + e, 0, 0.16, 0, 0.6, ON | UST | YAN); if (w > 1.9) { this.boya(boyaR, M.siva); for (const q of [-1, 1]) this.kutu(c + q * (e - 0.2) - 0.12, c + q * (e - 0.2) + 0.12, 0, hh, w - 0.4, w - 0.16, HEP & ~UST & ~ALT); } }
        }
      }
      if (klima < 4 && (t === 0 || t === 1 || t === 4 || t === 11 || t === 2)) for (let q = m > 8 ? m - 4 : 0; q < m && klima < 4; q++) for (let a = 0; a < na; a++) { // klima dış üniteleri: dokuda çizili olanın üstüne ya da rastgele
        if (a >= ca && a < cb) continue; const kt = cepheKatman(t, S, a, na, q, m, tur), z = tohumYuzde(S, a * 64 + q, 90); if ((kt & 7) > 2 || kt === 51) continue;
        const tam = kt === 2; if (!tam && z > (t === 11 ? 12 : t === 2 ? 5 : 8)) continue;
        const yon = cepheAyna(S, a, q, kt) ? -1 : 1, c = o.pah + (a + 0.5) * aks + yon * (tam ? 0.44 : 0.4 * aks - 0.35), y0 = (q ? o.zemin + (q - 1) * o.kat : 0) + (q ? 0.16 : 0.3) * o.kat / tz.kat;
        this.boya(KLIMA, M.boya, 0.9 + z * 0.001); this.kutu(c - 0.4, c + 0.4, y0, y0 + 0.56, 0.06, 0.36, HEP & ~ALT); this.boya(KOYU, M.metal, 1.4); this.kutu(c - 0.32, c + 0.14, y0 + 0.06, y0 + 0.5, 0, 0.37, ON); if (++klima >= 4) break;
      }
      if (t === 2 && tur && !sade) { this.boya(SILME[2]!, M.tas, 1.03); for (let q = 1; q < Math.min(m, 4); q++) for (let a = 0; a < na; a++) { if (a >= ca && a < cb) continue; const c = o.pah + (a + 0.5) * aks, yy = o.zemin + (q - 1) * o.kat + o.kat * 0.845; this.kutu(c - 0.8, c + 0.8, yy, yy + 0.13, 0, 0.26, ON | UST); } } // pencere üstü silmesi
    }
    this.cati(b, mx, mz, uzun, alan, m, boyaR);
  }

  private balkon(t: number, u0: number, u1: number, y: number, d: number, tip: number, vurgu: R255, boyaR: R255, sade: boolean, cok: boolean, kat: number, S: number, no: number, renk: Renk3) {
    const z = tohumYuzde(S, no, 91), dolu = t === 3 || t === 9, h = 0.98, tas = t === 2 ? M.tas : t === 3 ? M.ahsap : M.siva;
    if (tip === 0 && t === 0 && z < 9) tip = 3; // tek tük kapatılmış balkon
    if (tip === 1) { // dolu korkuluk: dış kabuk döşemeyle bir, iç yüzü yukarıdan görünür
      this.boya(vurgu, M.siva); this.kutu(u0, u1, y - 0.16, y + h, 0, d, ON | YAN); this.boya(vurgu, M.siva, 0.92); if (!sade) this.q(u1 - 0.1, y, d - 0.1, u0 + 0.1, y, d - 0.1, u0 + 0.1, y + h, d - 0.1, u1 - 0.1, y + h, d - 0.1, 0, 0, -1);
      this.boya(BETON, M.beton); this.q(u0, y + 0.02, d, u1, y + 0.02, d, u1, y + 0.02, 0, u0, y + 0.02, 0, 0, 1, 0); if (!sade) { this.boya(BETON, M.beton, 1.12); this.kutu(u0 - 0.03, u1 + 0.03, y + h, y + h + 0.05, d - 0.12, d + 0.04, ON | UST); }
    } else {
      this.boya(t === 3 ? BEYAZ : boyaR, tas, 0.97); this.kutu(u0, u1, y - 0.16, y + 0.02, 0, d, sade ? ON | UST : ON | YAN | UST);
      if (t === 2 || t === 3) { this.boya(t === 2 ? SACAK[2]! : BEYAZ, tas, 0.94); for (const c of [u0 + 0.12, u1 - 0.12]) this.eli(c, y - 0.16, 0.7, d * 0.75); }
      if (tip === 3) { // kapatılmış balkon: camekân dokulu hücre
        const yanik = tohumYuzde(S, no, 73) < 34 ? 1 : 0, w = d - 0.04; this.boya([renk[0] * 255, renk[1] * 255, renk[2] * 255], EK_MAL.hucre + 51 * 2 + yanik); this.kutu(u0, u1, y + 0.02, y + kat - 0.16, 0, w, ON | YAN); return;
      }
      if (tip === 2) { this.boya(CAM_ACIK, M.cam); this.kutu(u0, u1, y + 0.02, y + h, 0, d - 0.05, ON | YAN); if (!sade) { this.boya(GALVANIZ, M.metal); this.kutu(u0, u1, y + h, y + h + 0.05, d - 0.09, d - 0.02, ON | UST); } }
      else {
        const c = t === 3 ? BEYAZ : t === 11 ? GALVANIZ : S & 16 ? DEMIR : KOYU; this.boya(c, EK_MAL.korkuluk); this.kutu(u0, u1, y + 0.02, y + h, 0, d - 0.05, ON | YAN);
        if (!cok) this.boya(c, M.metal).kutu(u0 - 0.02, u1 + 0.02, y + h, y + h + 0.06, d - 0.09, d - 0.02, dolu ? ON | UST : ON);
      }
    }
    if (sade || t === 2 || d < 0.7) return;
    if (z > 88 && u1 - u0 > 1.6) for (let k = 0, u = u0 + 0.15; k < 3 && u < u1 - 0.5; k++, u += 0.62) { this.boya(CAMASIR[(z + k * 5) % CAMASIR.length], M.boya); this.kutu(u, u + 0.52, y + 0.45 - (k & 1) * 0.15, y + h + 0.1, d, d + 0.03, ON); } // çamaşır
    else if (z > 76) for (let k = 0, u = u0 + 0.15 + (z % 5) * 0.1; k < 2 + (z & 1) && u < u1 - 0.4; k++, u += 0.55 + (z % 3) * 0.2) { this.boya(YESIL, M.cim, 0.75 + ((z * (k + 3)) % 7) * 0.07); const b = 0.16 + ((z + k * 3) % 4) * 0.05; this.q(u, y + h - 0.16, d + 0.06, u + 0.36, y + h - 0.16, d + 0.06, u + 0.28, y + h + b, d - 0.02, u + 0.08, y + h + b, d - 0.02, 0, 0.35, 0.93); this.q(u, y + h - 0.02, d + 0.05, u + 0.36, y + h - 0.02, d + 0.05, u + 0.3, y + h + b * 0.8, d - 0.22, u + 0.06, y + h + b * 0.8, d - 0.22, 0, 0.9, 0.42); } // saksılar
  }
  /** Eliböğründe / konsol: duvardan çıkmaya eğik destek */
  private eli(u: number, y: number, h: number, d: number) { const e = 0.07; this.q(u - e, y - h, 0, u + e, y - h, 0, u + e, y, d, u - e, y, d, 0, -d / Math.hypot(h, d), h / Math.hypot(h, d)); this.q(u - e, y - h, 0, u - e, y, d, u - e, y, 0, u - e, y - h, 0, -1, 0, 0); this.q(u + e, y - h, 0, u + e, y, 0, u + e, y, d, u + e, y - h, 0, 1, 0, 0); }
  private cumba(b: BinaGirdi, o: ReturnType<typeof cepheOlcu>, a0: number, a1: number, tur: number, boyaR: R255, mal: number, i: number) {
    const t = b.tarz, S = b.tohum, eski = t === 3 || t === 4, d = t === 4 ? 0.75 : t === 3 ? 0.95 : t === 2 ? 0.8 : 1.05, u0 = a0 === 0 ? 0 : o.pah + a0 * o.aks, u1 = a1 === o.n ? this.L[i] : o.pah + a1 * o.aks, T = t * 8;
    for (let q = 1; q < o.m; q++) {
      const y0 = o.zemin + (q - 1) * o.kat, y1 = y0 + o.kat, duz = (kt: number, a: number) => { const r = cepheBoya(t, S, a, o.n, q, o.m, b.renk); this.r = r[0] * 255; this.g = r[1] * 255; this.b = r[2] * 255; this.m = EK_MAL.hucre + kt * 2 + (cepheYanik(t, S, a, q, kt) && (kt & 7) !== 6 ? 1 : 0); };
      for (let a = a0; a < a1; a++) { duz(cepheKatman(t, S, a, o.n, q, o.m, tur), a); const x0 = a === a0 ? u0 : o.pah + a * o.aks, x1 = a === a1 - 1 ? u1 : x0 + (a === a0 ? o.pah + (a + 1) * o.aks - x0 : o.aks); this.kutu(x0, x1, y0, y1, 0, d, ON); }
      duz(eski ? T + (q % 3) : T + 6, a0); this.kutu(u0, u1, y0, y1, 0, d, YAN);
    }
    const y = o.zemin, H = b.h; this.boya(boyaR, mal, 0.94); this.kutu(u0, u1, y, y + 0.1, 0, d, ALT);
    this.boya(SILME[t] ?? boyaR, t === 2 ? M.tas : mal); this.kutu(u0 - 0.05, u1 + 0.05, y - 0.08, y + 0.14, 0, d + 0.06, ON | YAN | ALT);
    if (eski || t === 2) { this.boya(t === 2 ? SACAK[2]! : t === 3 ? BEYAZ : AHSAP, t === 2 ? M.tas : M.ahsap); const k = Math.max(1, Math.round((u1 - u0) / 1.7)); for (let q = 0; q <= k; q++) this.eli(u0 + 0.1 + ((u1 - u0 - 0.2) * q) / k, y - 0.08, 0.75, d * 0.85); }
    const s = SACAK[t] ?? boyaR, e = b.cati ? TARZLAR[t].sacak.en : 0.06; this.boya(s, t === 3 ? M.ahsap : M.siva); this.kutu(u0 - e, u1 + e, H - 0.16, H + 0.03, 0, d + e, HEP);
    if (b.cati) { const g = d + e + 1, c = KIREMIT[S & 3], v = H + 0.04 + g * CATI_EGIM, nn = Math.hypot(1, CATI_EGIM); this.boya(c, M.kiremit); this.q(u0 - e, H + 0.04, d + e, u1 + e, H + 0.04, d + e, u1 + e, v, -1, u0 - e, v, -1, 0, 1 / nn, CATI_EGIM / nn); this.q(u0 - e, H + 0.04, d + e, u0 - e, v, -1, u0 - e, H, -1, u0 - e, H + 0.04, d + e, -1, 0, 0); this.q(u1 + e, H + 0.04, d + e, u1 + e, H, -1, u1 + e, v, -1, u1 + e, H + 0.04, d + e, 1, 0, 0); }
    else { this.boya(boyaR, M.siva); this.kutu(u0, u1, H, H + 0.7, d - 0.16, d, ON | YAN | UST | 2); }
  }
  /** Dükkân: tabela kutusu ve çoğunda tente */
  private dukkan(u0: number, u1: number, zh: number) {
    const y = zh * 0.79; this.boya(this.sec(TABELA), M.boya); this.kutu(u0 + 0.05, u1 - 0.05, y, y + zh * 0.15, 0, 0.16, HEP & ~YAN);
    if (this.o() < 0.62) { const d = 1 + this.o() * 0.7, h0 = y - 0.02, h1 = h0 - 0.45 - d * 0.12, k = Math.hypot(d, h0 - h1), c = this.sec(TENTE); this.boya(c, M.boya);
      this.q(u0, h1, d, u1, h1, d, u1, h0, 0.1, u0, h0, 0.1, 0, d / k, (h0 - h1) / k); this.kutu(u0, u1, h1 - 0.22, h1, d, d, ON); this.boya(c, M.boya, 0.6); this.q(u0, h0 - 0.03, 0.1, u1, h0 - 0.03, 0.1, u1, h1 - 0.03, d, u0, h1 - 0.03, d, 0, -1, 0); }
  }
  /** Ofis ve gökdelen: dikey kayıtlar */
  private dikKayit(t: number, l: number, H: number, o: ReturnType<typeof cepheOlcu>, c: R255, S: number) {
    if (!o.n) return; const tip = tohumSayi(S, 1, 51) % 3, bol = l > 45 ? 2 : 1; if (t === 6 && tip === 0) { this.boya(c, M.metal, 1.02); for (let q = 0; q < Math.min(o.m, 12); q++) { const y = o.zemin + q * o.kat; this.kutu(0, l, y - 0.12, y + 0.1, 0, 0.14, ON | UST | ALT); } return; }
    this.boya(t === 7 ? (tip === 2 ? BEYAZ : KOYU) : c, M.metal, t === 7 && tip < 2 ? 1.9 : 0.95); const e = 0.07, d = tip === 1 ? 0.14 : tip === 2 ? 0.3 : 0.24;
    for (let a = 0; a <= o.n; a += bol) { const u = Math.min(l - e, Math.max(e, o.pah + a * o.aks)); this.kutu(u - e, u + e, t === 6 ? o.zemin : 0.2, H, 0, d, ON | YAN); }
  }
  private cati(b: BinaGirdi, mx: number, mz: number, uzun: number, alan: number, m: number, boyaR: R255) {
    const t = b.tarz, y = b.y + b.h, { X, Z, U, W, L, n } = this, ic = this.iceride(mx, mz) ? this.kenar(mx, mz) : 0;
    const orta = (y0: number) => { this.fx = mx; this.fz = mz; this.fy = y0; this.dx = U[uzun]; this.dz = W[uzun]; };
    /** i duvarından içeri e kadar, duvar boyunca k oranında bir nokta; içeride değilse false */
    const yer = (i: number, k: number, e: number) => { const u = L[i] * k, x = X[i] + U[i] * u + W[i] * e, z = Z[i] + W[i] * u - U[i] * e; if (!this.iceride(x, z) || this.kenar(x, z) < e * 0.8) return false; this.fx = x; this.fz = z; this.fy = y; this.dx = U[i]; this.dz = W[i]; return true; };
    const guney = () => { this.dx = 1; this.dz = 0; };
    const baca = (h: number, e: number) => { this.boya(this.o() < 0.35 ? TUGLA : boyaR, M.siva, 0.95); this.kutu(-e, e, 0, h, -0.28, 0.28, ON | 2 | YAN); this.boya(BETON, M.beton); this.kutu(-e - 0.07, e + 0.07, h, h + 0.1, -0.35, 0.35, ON | 2 | YAN | UST); };
    const canak = (h: number, k = 0) => { guney(); const r = 0.42, a = r * 0.707, c = 0.8, s = 0.6, d = (u: number, v: number): [number, number, number] => [u + k, h + v * c, 0.12 - v * s]; this.boya(KLIMA, M.boya, 0.92); // sekizgen: üç dörtgen
      const g: [number, number][] = [[0, -r], [a, -a], [r, 0], [a, a], [0, r], [-a, a], [-r, 0], [-a, -a]]; for (const f of [[7, 0, 1, 2], [6, 7, 2, 3], [5, 6, 3, 4]]) { const [A, B, C, D] = f.map((q) => d(...g[q])); this.q(...A, ...B, ...C, ...D, 0, s, c); if (f[0] === 6) this.q(...B, ...A, ...D, ...C, 0, -s, -c); } this.boya(KOYU, M.metal); this.kutu(k - 0.03, k + 0.03, 0, h, -0.03, 0.03, ON | SAG); };
    const gunes = (e = 0) => { if (e) { this.boya(PANEL, M.cam); const a = 0.14 - 0.95 * e, c = 0.14 + 0.55 * e, l = Math.hypot(1, e); this.q(-1, a, 0.95, 1, a, 0.95, 1, c, -0.55, -1, c, -0.55, 0, 1 / l, e / l); this.boya(GALVANIZ, M.metal); this.q(-1, a - 0.14, 0.95, 1, a - 0.14, 0.95, 1, a, 0.95, -1, a, 0.95, 0, 0, 1); this.boya(BEYAZ, M.boya); this.kutu(-0.9, 0.9, c - 0.1, c + 0.42, -1.05, -0.55, ON | 2 | YAN | UST); return; } guney(); this.boya(PANEL, M.cam); this.q(-1, 0.25, 0.75, 1, 0.25, 0.75, 1, 1.3, -0.45, -1, 1.3, -0.45, 0, 0.75, 0.66); this.boya(GALVANIZ, M.metal); this.q(1, 0.25, 0.7, -1, 0.25, 0.7, -1, 1.25, -0.5, 1, 1.25, -0.5, 0, -0.75, -0.66); this.boya(BEYAZ, M.boya); this.kutu(-0.9, 0.9, 1.25, 1.75, -0.95, -0.42, ON | 2 | YAN | UST); };
    const depo = () => { const g = this.o() < 0.5 ? CAMASIR[2] : GALVANIZ; this.boya(g, M.boya); for (let k = 0; k < 2; k++) this.kutu(-0.6 + k * 1.35, 0.6 + k * 1.35, 0.35, 1.5, -0.5, 0.5, ON | 2 | UST | (k ? SAG : SOL)); };
    if (t === 6 || t === 7) { // taç: parapet, geri çekilmiş makine katı, direk
      this.boya(t === 7 ? SACAK[7]! : boyaR, M.metal); const ph = t === 7 ? 2.6 : 1.3; this.halka(y, y + ph, 0.1, ON | 2, 0.4); this.halka(y + ph - 0.01, y + ph, 0.1, UST, 0.4);
      if (ic > 4) { orta(y); const e = ic * 0.55, k = Math.min(e * 1.7, L[uzun] * 0.34), h = t === 7 ? 5 : 3.4; this.boya(KOYU, M.metal, 1.9); this.kutu(-k, k, 0, h, -e, e, ON | 2 | YAN | UST); this.boya(GALVANIZ, M.metal); for (let q = 0; q < 3; q++) this.kutu(-k * 0.8 + q * k * 0.55, -k * 0.8 + q * k * 0.55 + k * 0.4, h, h + 1.1, -e * 0.5, e * 0.3, ON | 2 | YAN | UST); if (t === 7 && m > 20) { this.boya(BEYAZ, M.metal); this.kutu(-0.16, 0.16, h, h + 11 + this.o() * 10, -0.16, 0.16, ON | 2 | YAN); } }
      return;
    }
    if (b.cati === 0) {
      if (t === 8) { for (let k = 0; k < Math.min(5, 1 + alan / 260); k++) if (yer((uzun + k * 2) % n, 0.2 + this.o() * 0.6, 2 + this.o() * 4)) { this.boya(GALVANIZ, M.metal); this.kutu(-0.9, 0.9, 0, 1.1, -0.7, 0.7, ON | 2 | YAN | UST); } return; }
      if (m >= 3 && ic > 2.2 && tohumOran(b.tohum, 21, 93) < 0.72) { orta(y); const e = Math.min(1.25, ic * 0.45), k = Math.min(1.7, L[uzun] * 0.17); this.boya(boyaR, M.siva); this.kutu(-k, k, 0, 2.4, -e, e, ON | 2 | YAN); this.boya(BETON, M.beton); this.kutu(-k - 0.2, k + 0.2, 2.4, 2.55, -e - 0.2, e + 0.2, ON | 2 | YAN | UST); this.boya(KOYU, M.metal); this.kutu(-0.45, 0.45, 0, 2.05, 0, e + 0.02, ON); }
      const say = m > 9 ? 5 : m > 3 ? 4 : 2; for (let k = 0; k < say; k++) { const i = (uzun + k) % n; if (L[i] < 3 || !yer(i, 0.15 + this.o() * 0.7, 0.9 + this.o() * 1.2)) continue; const z = this.o(); if (z < 0.17) gunes(); else if (z < 0.45) canak(1.3); else if (z < 0.78) baca(1.5 + this.o(), 0.3); else depo(); }
    } else {
      let pw = -1; if (ic > 3.2 && (t === 0 || t === 1 || t === 2 || t === 3 || t === 9) && this.o() < 0.42) for (let i = 0; i < n && pw < 0; i++) if ((this.T[i] === 1 || this.T[i] === 2) && L[i] > 6) pw = i; // çatı katı pencereli duvar
      const bs = alan > 140 ? 3 : alan > 60 ? 2 : 1; for (let k = 0; k < bs; k++) { let i = (uzun + (k & 1 ? n >> 1 : 0)) % n; if (i === pw) i = (i + (n >> 1)) % n; const e = Math.min(1.5, ic * 0.45); if (e > 0.5 && yer(i, 0.18 + this.o() * 0.64, e)) { baca(e * CATI_EGIM + 1.3 + this.o() * 0.9, 0.28 + this.o() * 0.25); if (this.o() < 0.3) canak(e * CATI_EGIM + 2.1, 0.5); } }
      if (pw >= 0) { const i = pw, ad = L[i] > 11 ? 2 : 1; for (let k = 0; k < ad; k++) if (yer(i, (k + 1) / (ad + 1), 1.3)) { const y1 = 1.95, ar = Math.min(y1 / CATI_EGIM - 1.3, 3.2); this.boya(boyaR, M.siva); this.kutu(-0.8, 0.8, 0.2, y1, -ar, 0, ON | YAN); this.boya(BEYAZ, M.boya); this.kutu(-0.62, 0.62, 0.62, 1.78, 0, 0.03, ON); this.boya(CAM, M.cam); this.kutu(-0.54, -0.04, 0.7, 1.7, 0, 0.05, ON); this.kutu(0.04, 0.54, 0.7, 1.7, 0, 0.05, ON);
          this.boya(KIREMIT[b.tohum & 3], M.kiremit); const g = 0.45, q = Math.hypot(1, g); this.q(-1, y1 - 0.08, 0.25, 0, y1 + g - 0.08, 0.25, 0, y1 + g - 0.08, -ar, -1, y1 - 0.08, -ar, -g / q, 1 / q, 0); this.q(0, y1 + g - 0.08, 0.25, 1, y1 - 0.08, 0.25, 1, y1 - 0.08, -ar, 0, y1 + g - 0.08, -ar, g / q, 1 / q, 0); this.boya(boyaR, M.siva); this.q(-0.8, y1, 0, 0.8, y1, 0, 0, y1 + g * 0.8, 0, 0, y1 + g * 0.8, 0, 0, 0, 1); } }
      if (ic > 2.5 && m > 1 && this.o() < (t === 2 || t === 3 || t === 9 ? 0.06 : t === 10 ? 0.1 : 0.27)) for (let i = 0; i < n; i++) if (i !== pw && U[i] > 0.5 && L[i] > 4 && yer(i, 0.3 + this.o() * 0.4, 1.8)) { this.fy += 0.06 + (1.8 + TARZLAR[t].sacak.en) * CATI_EGIM; gunes(CATI_EGIM); break; } // güneye bakan yamaçta güneş enerjisi
    }
  }

  /** Birikenleri tek geometriye çevirir; konumlar (ox, oz) kökenine göre yazılır. Yazıcı sıfırlanır, yeniden kullanılabilir. */
  bitir(ox: number, oz: number): THREE.BufferGeometry {
    const k = this.v, g = new THREE.BufferGeometry(), P = this.P.slice(0, k * 3), I = k > 65535 ? new Uint32Array(k * 1.5) : new Uint16Array(k * 1.5), x = this.tx - ox, z = this.tz - oz;
    for (let i = 0; i < P.length; i += 3) { P[i] += x; P[i + 2] += z; }
    for (let i = 0, j = 0; i < k; i += 4) { I[j++] = i; I[j++] = i + 1; I[j++] = i + 2; I[j++] = i; I[j++] = i + 2; I[j++] = i + 3; }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.N.slice(0, k * 3), 3, true)); g.setAttribute('renk', new THREE.BufferAttribute(this.C.slice(0, k * 3), 3, true)); g.setAttribute('mal', new THREE.BufferAttribute(this.G.slice(0, k), 1)); g.setIndex(new THREE.BufferAttribute(I, 1));
    if (k) g.computeBoundingSphere(); this.v = 0; this.bos = true; return g;
  }
}

/** Ayrıntı ağının gölgelendiricisi için yardımcılar (ISIK_GLSL'den sonra eklenir) */
export const AYRINTI_GLSL = /* glsl */ `
/** Demir korkuluğun örtme oranı (0–1): yakında tek tek çubuk, uzakta ortalama. MSAA varsa malzemede alphaToCoverage açılıp çıkış
 *  alfasına yazılır; hedefin alfası 1 kalsın diye karıştırma da ayrılmalı (KORKULUK_MALZEME) */
float korkulukOrtme(vec3 p,vec3 n){ float u=dot(p.xz,normalize(vec2(n.z,-n.x)+1e-5))/.14,w=max(fwidth(u),.001),c=.3,a=abs(fract(u)-.5); return mix(clamp((c*.5-a)/w+.5,0.,1.),c+.12,smoothstep(.3,.8,w)); }
/** alphaToCoverage yoksa: yakında çubuk arası atılır (false), uzakta gerideki gölgeli balkonla karışık tek renk */
bool korkuluk(vec3 p,vec3 n,inout vec3 a){ float u=dot(p.xz,normalize(vec2(n.z,-n.x)+1e-5))/.14,w=fwidth(u); if(w<.33) return abs(fract(u)-.5)<.15+w*.25; a=mix(vec3(.2,.19,.175),a,.45); return true; }
`;

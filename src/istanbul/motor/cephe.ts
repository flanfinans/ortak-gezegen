/**
 * Cephe düzeni: bir duvarın hangi aksında, hangi katında, dokunun hangi hücresi (katmanı) görünür.
 * Aynı kararı hem duvar gölgelendiricisi (CEPHE_GLSL) hem ayrıntı ağı (ayrinti.ts) verir; iki taraf da yalnız tamsayı karma kullanır,
 * böylece balkon geometrisi dokudaki balkon kapısının tam önüne gelir. Birini değiştiren ötekini de değiştirir (inceleme/cephe-cek.mjs esitlik sınar).
 *
 * Doku dizisi: 96 katman = 12 tarz × 8 yuva. katman = tarz*8 + yuva
 *   0-2 pencere aksı · 3 balkon kapısı (ofis: geniş salon penceresi, gökdelen: banyo penceresi, sanayi: tuğla dolgu; bunlar ortak hücredir)
 *   4 giriş · 5 zemin kat penceresi · 6 sağır duvar · 7 dükkân (0,1,5,8,9,11: yeni · 2,3,4: eski çarşı · 6,7,10: şık)
 * renk = sRGB renk + A boya maskesi: duvar rengi = dogrusal(renk.rgb) * mix(1, boya, renk.a) · veri = normal xy, cam, gece ışığı
 */
import * as THREE from 'three';

export type Renk3 = [number, number, number];
export type Tur = 0 | 1 | 2 | 3; // yan/arka, sokak konut, sokak dükkânlı, 3: komşuya bitişik (hep sağır, ayrıntı konmaz)
export type Tarz = {
  ad: string; /** metre: üst kat, zemin kat, aks genişliği, duvar ucunda bırakılan sağır pay */ kat: number; zemin: number; aks: number; kosePah: number;
  /** pencerenin iki yanındaki sağır pay oranı: aks genişliği değişince pencere değil bu pay esner */ pay: number;
  palet: [string, number][]; katman: { pencere: number[]; balkon: number; zemin: number[]; dukkan: number[]; yan: number };
  /** yüzde: sokak cephesinde balkon, kapalı çıkma/cumba, yan cephede sağır aks */ balkon: number; cikma: number; sagir: number;
  /** korkuluk ağırlıkları: demir, dolu, cam, kapatılmış balkon */ korkuluk: [number, number, number, number];
  sacak: { en: number; boy: number; renk: string | null }; silme: { her: number; en: number; boy: number; renk: string | null }; // renk null: duvar boyası
};
const YENI = [7, 15, 47, 71, 79, 95], ESKI = [23, 31, 39], SIK = [55, 63, 87];
const t = (no: number, ad: string, kat: number, zemin: number, aks: number, kosePah: number, pay: number, balkon: number, cikma: number, sagir: number, korkuluk: Tarz['korkuluk'], sacak: Tarz['sacak'], silme: Tarz['silme'], palet: string): Tarz => ({
  ad, kat, zemin, aks, kosePah, pay, balkon, cikma, sagir, korkuluk, sacak, silme,
  palet: palet.split(' ').map((p) => { const [r, a] = p.split(':'); return ['#' + r, Number(a)]; }),
  katman: { pencere: [no * 8, no * 8 + 1, no * 8 + 2], balkon: [6, 7, 8].includes(no) ? -1 : no * 8 + 3, zemin: [no * 8 + 4, no * 8 + 5], dukkan: no === 2 ? [...ESKI, ...SIK] : no === 3 || no === 4 ? ESKI : no === 6 || no === 7 || no === 10 ? SIK : YENI, yan: no * 8 + 6 },
});
export const TARZLAR: Tarz[] = [
  t(0, 'apartman70', 2.9, 3.4, 3, 0.35, 0.17, 78, 30, 52, [40, 38, 6, 16], { en: 0.45, boy: 0.18, renk: '#d9d4c8' }, { her: 1, en: 0.05, boy: 0.16, renk: '#d5cfc2' }, 'e9e1d0:16 ddd5c6:13 efe9df:9 d8c9ae:12 cfc8bc:8 e6cfae:9 dcc0a4:7 e2d8b4:6 c9b49a:7 b9c3bf:4 c5cdd2:2 d9aa92:4 b8a58f:4 e2cbb9:6'),
  t(1, 'apartman2000', 3, 3.6, 3.3, 0.3, 0.2, 72, 42, 46, [38, 10, 44, 8], { en: 0.4, boy: 0.25, renk: '#efece5' }, { her: 0, en: 0, boy: 0, renk: null }, 'efe8da:13 e8d3a8:9 e2b98b:6 d99f78:4 f1eee8:8 cfd6cf:5 b9c7cf:4 d8c7b4:12 c98f72:4 dedad2:8 e6dab0:5 a9a49b:5 e6cbb0:8'),
  t(2, 'tasbina', 3.9, 4.6, 2.5, 0.45, 0.14, 62, 34, 55, [100, 0, 0, 0], { en: 0.75, boy: 0.55, renk: '#d3c8b2' }, { her: 1, en: 0.16, boy: 0.24, renk: '#d9cfba' }, 'd6cab2:18 cbbfa8:14 ded5c3:14 bfb29b:10 d9c7a5:9 c6b8a6:9 b5aa98:7 dcc9b6:8 e6dfd0:8'),
  t(3, 'ahsap', 3.3, 3.5, 1.7, 0.25, 0.12, 58, 52, 34, [100, 0, 0, 0], { en: 0.85, boy: 0.16, renk: '#efeade' }, { her: 1, en: 0.06, boy: 0.2, renk: '#efeade' }, 'f1ede2:24 e9dfc8:16 a8553f:9 8f4436:5 c9d3bd:9 dfe4da:8 c3d0d6:6 e5cfa6:8 7d6450:8 6b574a:4 d9b9a8:4'),
  t(4, 'tarihi', 3, 3.2, 2, 0.3, 0.17, 34, 66, 50, [92, 8, 0, 0], { en: 0.4, boy: 0.2, renk: '#e6dfd0' }, { her: 1, en: 0.07, boy: 0.14, renk: '#e9e2d4' }, 'e5b96a:7 d98f72:6 c97b63:5 e8dcc2:14 a9bfc4:6 8fb0b5:3 c8d0b4:5 efe8da:12 d8a7a0:6 b96a55:5 dcc79c:9 cdb7a0:9 9aa58c:3 e7c9b4:8'),
  t(5, 'site', 2.9, 3.6, 3.4, 0.4, 0.2, 88, 0, 40, [30, 34, 30, 6], { en: 0.2, boy: 0.35, renk: null }, { her: 0, en: 0, boy: 0, renk: null }, 'ece5d6:18 dfcfb4:12 efece5:14 d9b896:7 d3cdc3:10 c9d0d0:6 e4d8b4:5 d39f7c:4'),
  t(6, 'ofis', 3.7, 4.8, 3, 0.15, 0, 0, 0, 25, [0, 0, 0, 0], { en: 0.2, boy: 0.5, renk: null }, { her: 0, en: 0, boy: 0, renk: null }, 'c9cdcf:16 e4e4e0:14 9aa0a3:12 5f666b:9 b9b3a6:9 d8d2c6:12 8c939a:8'),
  t(7, 'gokdelen', 3.9, 5.5, 3, 0, 0, 0, 0, 0, [0, 0, 0, 0], { en: 0.1, boy: 0.6, renk: '#a9b3b8' }, { her: 0, en: 0, boy: 0, renk: null }, 'a9c0cc:14 97b2c2:14 b4c8cc:10 96a9b0:10 c3cfd2:9 9fb2aa:7 b0a996:5 869bae:9'),
  t(8, 'sanayi', 4.2, 4.8, 4.5, 0.3, 0.1, 0, 0, 55, [0, 0, 0, 0], { en: 0.15, boy: 0.3, renk: '#a5a8a8' }, { her: 0, en: 0, boy: 0, renk: null }, 'd9d4c8:15 c4c2ba:13 a9b5bb:9 cfd4d4:12 b9a78f:7 8fa3ae:7 c8b08c:6 9b9a94:9'),
  t(9, 'villa', 3.1, 3.2, 3.8, 0.45, 0.14, 68, 0, 45, [12, 14, 74, 0], { en: 0.7, boy: 0.22, renk: '#ece7dc' }, { her: 0, en: 0, boy: 0, renk: null }, 'f3f0ea:20 ece4d6:14 e6ddcd:12 e4d3b8:8 d9cdbd:7 dcc3a3:5'),
  t(10, 'otel', 3.3, 4.6, 3, 0.4, 0.2, 55, 0, 32, [70, 0, 30, 0], { en: 0.6, boy: 0.45, renk: '#e9e1d0' }, { her: 3, en: 0.12, boy: 0.22, renk: '#e9e1d0' }, 'e9dfcc:16 efe9de:15 d9cbb2:11 e3cfb0:9 cfc4b2:7 d9b9a0:4'),
  t(11, 'tugla', 2.8, 2.9, 3, 0.2, 0.2, 48, 26, 48, [62, 28, 0, 10], { en: 0.3, boy: 0.16, renk: '#a8a298' }, { her: 0, en: 0, boy: 0, renk: null }, 'f6f3ee:12 efe3d6:10 e9d6c9:8 f7e6d6:8 e2d9d0:8 d3c8bd:6 dfe0d8:4'),
];

/** Tamsayı karma (32 bit, işaretsiz): GLSL'deki tohumSayi ile bit bit aynı */
export function tohumSayi(tohum: number, a = 0, b = 0): number {
  let x = Math.imul(tohum, 0x9e3779b1) ^ Math.imul(a, 0x85ebca6b) ^ Math.imul(b, 0xc2b2ae35);
  x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d); x ^= x >>> 12; x = Math.imul(x, 0x297a2d39); x ^= x >>> 15; return x >>> 0;
}
export const tohumYuzde = (tohum: number, a: number, b: number) => tohumSayi(tohum, a, b) % 100;
/** 0–1 (24 bit; GLSL ile aynı) */
export const tohumOran = (tohum: number, a: number, b: number) => (tohumSayi(tohum, a, b) >>> 8) / 16777216;

const BALKON = TARZLAR.map((a) => a.balkon), CIKMA = TARZLAR.map((a) => a.cikma), SAGIR = TARZLAR.map((a) => a.sagir);
const dm = (v: number) => Math.round(v * 10), AKS = TARZLAR.map((a) => dm(a.aks)), PAH = TARZLAR.map((a) => dm(a.kosePah * 1.0001)), KAT = TARZLAR.map((a) => dm(a.kat)), ZEMIN = TARZLAR.map((a) => dm(a.zemin));
const desi = (v: number) => Math.floor(Math.fround(Math.fround(Math.fround(v) * 10) + 0.5));

export function cepheAksSayisi(tarz: number, uzunluk: number): number { const l = desi(uzunluk) - 2 * PAH[tarz], a = AKS[tarz]; return l * 5 < a * 3 ? 0 : Math.max(1, Math.floor((l * 2 + a) / (a * 2))); }
export function cepheKatSayisi(tarz: number, h: number): number { const k = KAT[tarz], y = desi(h) - ZEMIN[tarz]; return y <= 0 ? 1 : 1 + Math.floor((y * 2 + k) / (k * 2)); }
/** Duvarın ölçüleri (metre): aks sayısı ve eni, uç payı, kat sayısı, zemin ve üst kat yüksekliği */
export function cepheOlcu(tarz: number, uzunluk: number, h: number) {
  const T = TARZLAR[tarz], n = cepheAksSayisi(tarz, uzunluk), m = cepheKatSayisi(tarz, h), pah = n ? PAH[tarz] / 10 : 0, s = h / (T.zemin + (m - 1) * T.kat);
  return { n, m, pah, aks: n ? (uzunluk - 2 * pah) / n : uzunluk, zemin: T.zemin * s, kat: T.kat * s };
}
/** Kapalı çıkma / cumba: birinci kattan yukarı [baş, son) aksları; yoksa [0, 0] */
export function cepheCikma(tarz: number, tohum: number, n: number, m: number, tur: number): [number, number] {
  if (tur === 0 || tur === 3 || n < 1 || m < 2 || m > 9 || tohumYuzde(tohum, 3, 63) >= CIKMA[tarz]) return [0, 0];
  if (n === 1) return tarz === 4 ? [0, 1] : [0, 0];
  const k = tohumSayi(tohum, 4, 64) % 4, y = n >> 1;
  if (n > 6) return [y - 2, y + 2];
  if (tarz === 3 || k === 1) return n >= 3 ? [1, n - 1] : [0, n];
  return k === 0 ? [0, n] : k === 2 ? [0, (n + 1) >> 1] : [y, n];
}
/** Bu aksta (her katta) balkon var mı */
export function cepheBalkonMu(tarz: number, tohum: number, aks: number, n: number, kat: number, m: number, tur: number): boolean {
  if (kat < 1 || n < 1 || tur === 3 || BALKON[tarz] === 0) return false;
  if (tohumYuzde(tohum, tur === 0 ? 0 : 1, 61) >= (tur === 0 ? BALKON[tarz] >> 1 : BALKON[tarz])) return false;
  const c = cepheCikma(tarz, tohum, n, m, tur); if (aks >= c[0] && aks < c[1]) return false;
  const s = Math.min(aks, n - 1 - aks), d = tohumSayi(tohum, 2, 62) % 4;
  if (tarz === 2 || tarz === 3) return s === (n - 1) >> 1 && (tarz === 2 ? kat < 4 : kat === 1);
  if (n === 1) return d < 2;
  if (n === 2) return aks === (tohum & 1);
  if (tarz === 4) return s === (n - 1) >> 1 && kat === 1;
  return d === 0 ? s === 0 : d === 1 ? s === (n - 1) >> 1 : d === 2 ? ((aks + tohum) & 1) === 0 : aks % 3 === (tohum & 1);
}
/** Giriş kapısının aksı */
export function cepheGiris(tohum: number, n: number): number { const g = tohumYuzde(tohum, 5, 65); return g < 60 ? n >> 1 : g < 80 ? 0 : n - 1; }
export function cepheDukkan(tarz: number, tohum: number, aks: number): number {
  const h = tohumSayi(tohum, aks >> 1, 66), y = YENI[h % 6], e = ESKI[h % 3], s = SIK[h % 3], k = (h >>> 8) % 100;
  if (tarz === 6 || tarz === 7 || tarz === 10) return s;
  if (tarz === 2) return k < 60 ? e : k < 85 ? s : y;
  if (tarz === 3 || tarz === 4) return k < 72 ? e : y;
  return k < 88 ? y : s;
}
/** Sıvasız tuğla binanın sokak cephesi çoğu zaman sıvalıdır (yanı, arkası tuğla kalır) */
export const cepheSivali = (tarz: number, tohum: number, tur: number) => tarz === 11 && (tur === 1 || tur === 2) && tohumYuzde(tohum, 16, 83) < 52;
/** Doku katmanı. tur: 0 yan/arka cephe, 1 sokak cephesi konut, 2 sokak cephesi dükkânlı */
export function cepheKatman(tarz: number, tohum: number, aks: number, n: number, kat: number, m: number, tur: number): number {
  const T = tarz * 8;
  if (n < 1 || aks < 0 || aks >= n || kat < 0 || tur === 3) return cepheSivali(tarz, tohum, tur) ? 6 : T + 6;
  const s = tohumYuzde(tohum, 6, 67) < 30 ? aks : Math.min(aks, n - 1 - aks), c = tohumYuzde(tohum, aks, 54);
  if (kat === 0) {
    const g = cepheGiris(tohum, n);
    if (tur === 2) return n >= 3 && aks === g ? T + 4 : cepheDukkan(tarz, tohum, aks);
    if (tur === 1) return aks === g ? T + 4 : cepheSivali(tarz, tohum, tur) ? 5 : T + 5;
    return tarz === 7 || c >= 55 ? T + 5 : T + 6;
  }
  if (tarz === 7) return m > 14 && (kat === m >> 1 || kat === m - 1) ? 62 : T + (tohumSayi(tohum, 1, 51) % 3);
  if (tarz === 6) return tur === 0 && c < SAGIR[6] ? 54 : T + (tohumSayi(tohum, 1, 51) % 3);
  if (tarz === 8) { const sac = tohumYuzde(tohum, 1, 52) < 45; if (tur === 0 && c < SAGIR[8]) return sac ? 70 : 6; return sac ? (c < 55 ? 65 : 66) : c < 72 ? 64 : 67; }
  if (cepheBalkonMu(tarz, tohum, aks, n, kat, m, tur)) return cepheSivali(tarz, tohum, tur) ? 3 : T + 3;
  const y = tohumYuzde(tohum, s, tur === 0 ? 57 : 60), duz = tarz === 0 || tarz === 1 || tarz === 5;
  if (tur === 0) { if (y < SAGIR[tarz]) return T + 6; if (duz && y < SAGIR[tarz] + 18) return 59; } else if (duz && y < 26) return 51;
  if (tarz === 2) { const a = tohumYuzde(tohum, kat === 1 ? 7 : 8, 68); return T + (a < 38 ? 0 : a < 80 ? 1 : 2); }
  const v = tohumYuzde(tohum, aks * 64 + kat, 58), F = cepheSivali(tarz, tohum, tur) ? 0 : T; return F + (v < 44 ? 0 : v < (tarz === 5 ? 90 : 76) ? 1 : 2);
}
/** Hücre aynalanır mı (çeşit iki katına çıkar) */
export const cepheAyna = (tohum: number, aks: number, kat: number, katman: number) => { const y = katman & 7; return (y < 3 || y === 7) && (tohumSayi(tohum, y === 7 ? aks >> 1 : aks, y === 7 ? 71 : kat * 7 + 72) & 1) === 1; };
/** Pencere geceleyin yanık mı (dükkânlarda çoğunlukla) */
export function cepheYanik(tarz: number, tohum: number, aks: number, kat: number, katman: number): boolean {
  const k = tohumYuzde(tohum, aks * 64 + kat, 73), y = katman & 7;
  if (y === 7) return tohumYuzde(tohum, aks >> 1, 74) < 72; if (y === 4) return k < 80;
  if (tarz === 6 || tarz === 7) return k < (tohumYuzde(tohum, kat, 75) < 34 ? 74 : 16);
  return k < (tarz === 10 ? 46 : tarz === 8 ? 10 : 34);
}
/** Vurgu boyası: bazı binalarda zemin kat, bazı akslar ya da son kat başka renk (sRGB 0–1) */
export function cepheBoya(tarz: number, tohum: number, aks: number, n: number, kat: number, m: number, r: Renk3): Renk3 {
  const v = tohumYuzde(tohum, 9, 76), s = Math.min(aks, n - 1 - aks); let e = false;
  if (tarz === 0 || tarz === 4) e = v < 26 && kat <= 0; else if (tarz === 1 || tarz === 9) e = v < 24 ? aks >= 0 && s === (n - 1) >> 1 && kat > 0 : v < 38 ? kat <= 0 : v < 48 && kat === m - 1 && m > 2;
  else if (tarz === 5) e = v < 22 ? aks >= 0 && s % 2 === 1 : v < 34 ? kat > 0 && kat % 4 === 0 : v < 56 && aks >= 0 && s === (n - 1) >> 1;
  if (!e) return r;
  const k = tohumSayi(tohum, 10, 77) % 4;
  return k === 0 ? [r[0] * 0.76, r[1] * 0.74, r[2] * 0.72] : k === 1 ? [r[0] * 0.3 + 0.66, r[1] * 0.3 + 0.65, r[2] * 0.3 + 0.62] : k === 2 ? [r[0] * 0.88, r[1] * 0.76, r[2] * 0.65] : [r[0] * 0.3 + 0.4, r[1] * 0.3 + 0.39, r[2] * 0.3 + 0.38];
}
const PALET = TARZLAR.map((a) => { const top = a.palet.reduce((x, p) => x + p[1], 0); let k = 0; return a.palet.map(([h, g]) => ({ k: (k += g) / top, r: [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as Renk3 })); });
/** Paletten ağırlıklı seçim, hafif sapmayla (sRGB 0–1) */
export function cepheRenk(tarz: number, tohum: number): Renk3 {
  const o = tohumOran(tohum, 11, 78), p = PALET[tarz].find((a) => o < a.k) ?? PALET[tarz][0], g = 0.9 + tohumOran(tohum, 12, 79) * 0.17, s = (tohumOran(tohum, 13, 80) - 0.5) * 0.05;
  // sıvalı konutlarda boya biraz daha renkli: gün ışığı uzakta hepsini aynı bej gösteriyordu
  const d = [0, 1, 4, 5, 9, 11].includes(tarz) ? 1.4 : 1.12, l = p.r[0] * 0.3 + p.r[1] * 0.55 + p.r[2] * 0.15, c = (v: number, e: number) => Math.min(1, Math.max(0, (l + (v - l) * d) * g + e)); return [c(p.r[0], s), c(p.r[1], 0), c(p.r[2], -s)];
}

const dizi = (a: number[]) => `int[12](${a.join(',')})`;
export const CEPHE_GLSL = /* glsl */ `
precision highp int;
const int C_BALKON[12]=${dizi(BALKON)},C_CIKMA[12]=${dizi(CIKMA)},C_SAGIR[12]=${dizi(SAGIR)},C_AKS[12]=${dizi(AKS)},C_PAH[12]=${dizi(PAH)},C_KAT[12]=${dizi(KAT)},C_ZEMIN[12]=${dizi(ZEMIN)},C_PAY[12]=${dizi(TARZLAR.map((a) => Math.round(a.pay * 100)))};
const int C_YENI[6]=int[6](${YENI.join(',')}),C_ESKI[3]=int[3](${ESKI.join(',')}),C_SIK[3]=int[3](${SIK.join(',')});
uint tohumSayi(int t,int a,int b){ uint x=(uint(t)*0x9e3779b1u)^(uint(a)*0x85ebca6bu)^(uint(b)*0xc2b2ae35u); x^=x>>15; x*=0x2c1b3c6du; x^=x>>12; x*=0x297a2d39u; x^=x>>15; return x; }
int tohumYuzde(int t,int a,int b){ return int(tohumSayi(t,a,b)%100u); }
float tohumOran(int t,int a,int b){ return float(tohumSayi(t,a,b)>>8)/16777216.; }
int cepheAksSayisi(int tarz,float uzunluk){ int l=int(floor(uzunluk*10.+.5))-2*C_PAH[tarz],a=C_AKS[tarz]; return l*5<a*3?0:max(1,(l*2+a)/(a*2)); }
int cepheKatSayisi(int tarz,float h){ int k=C_KAT[tarz],y=int(floor(h*10.+.5))-C_ZEMIN[tarz]; return y<=0?1:1+(y*2+k)/(k*2); }
ivec2 cepheCikma(int tarz,int tohum,int n,int m,int tur){
  if(tur==0||tur==3||n<1||m<2||m>9||tohumYuzde(tohum,3,63)>=C_CIKMA[tarz]) return ivec2(0);
  if(n==1) return tarz==4?ivec2(0,1):ivec2(0);
  int k=int(tohumSayi(tohum,4,64)%4u),y=n>>1;
  if(n>6) return ivec2(y-2,y+2);
  if(tarz==3||k==1) return n>=3?ivec2(1,n-1):ivec2(0,n);
  return k==0?ivec2(0,n):k==2?ivec2(0,(n+1)>>1):ivec2(y,n);
}
bool cepheBalkonMu(int tarz,int tohum,int aks,int n,int kat,int m,int tur){
  if(kat<1||n<1||tur==3||C_BALKON[tarz]==0) return false;
  if(tohumYuzde(tohum,tur==0?0:1,61)>=(tur==0?C_BALKON[tarz]>>1:C_BALKON[tarz])) return false;
  ivec2 c=cepheCikma(tarz,tohum,n,m,tur); if(aks>=c.x&&aks<c.y) return false;
  int s=min(aks,n-1-aks),d=int(tohumSayi(tohum,2,62)%4u);
  if(tarz==2||tarz==3) return s==((n-1)>>1)&&(tarz==2?kat<4:kat==1);
  if(n==1) return d<2;
  if(n==2) return aks==(tohum&1);
  if(tarz==4) return s==((n-1)>>1)&&kat==1;
  return d==0?s==0:d==1?s==((n-1)>>1):d==2?((aks+tohum)&1)==0:aks%3==(tohum&1);
}
int cepheGiris(int tohum,int n){ int g=tohumYuzde(tohum,5,65); return g<60?n>>1:g<80?0:n-1; }
int cepheDukkan(int tarz,int tohum,int aks){
  uint h=tohumSayi(tohum,aks>>1,66); int y=C_YENI[int(h%6u)],e=C_ESKI[int(h%3u)],s=C_SIK[int(h%3u)],k=int((h>>8)%100u);
  if(tarz==6||tarz==7||tarz==10) return s;
  if(tarz==2) return k<60?e:k<85?s:y;
  if(tarz==3||tarz==4) return k<72?e:y;
  return k<88?y:s;
}
bool cepheSivali(int tarz,int tohum,int tur){ return tarz==11&&(tur==1||tur==2)&&tohumYuzde(tohum,16,83)<52; }
int cepheKatman(int tarz,int tohum,int aks,int n,int kat,int m,int tur){
  int T=tarz*8;
  if(n<1||aks<0||aks>=n||kat<0||tur==3) return cepheSivali(tarz,tohum,tur)?6:T+6;
  int s=tohumYuzde(tohum,6,67)<30?aks:min(aks,n-1-aks),c=tohumYuzde(tohum,aks,54);
  if(kat==0){
    int g=cepheGiris(tohum,n);
    if(tur==2) return n>=3&&aks==g?T+4:cepheDukkan(tarz,tohum,aks);
    if(tur==1) return aks==g?T+4:cepheSivali(tarz,tohum,tur)?5:T+5;
    return tarz==7||c>=55?T+5:T+6;
  }
  if(tarz==7) return m>14&&(kat==(m>>1)||kat==m-1)?62:T+int(tohumSayi(tohum,1,51)%3u);
  if(tarz==6) return tur==0&&c<C_SAGIR[6]?54:T+int(tohumSayi(tohum,1,51)%3u);
  if(tarz==8){ bool sac=tohumYuzde(tohum,1,52)<45; if(tur==0&&c<C_SAGIR[8]) return sac?70:6; return sac?(c<55?65:66):c<72?64:67; }
  if(cepheBalkonMu(tarz,tohum,aks,n,kat,m,tur)) return cepheSivali(tarz,tohum,tur)?3:T+3;
  int y=tohumYuzde(tohum,s,tur==0?57:60); bool duz=tarz==0||tarz==1||tarz==5;
  if(tur==0){ if(y<C_SAGIR[tarz]) return T+6; if(duz&&y<C_SAGIR[tarz]+18) return 59; } else if(duz&&y<26) return 51;
  if(tarz==2){ int a=tohumYuzde(tohum,kat==1?7:8,68); return T+(a<38?0:a<80?1:2); }
  int v=tohumYuzde(tohum,aks*64+kat,58),F=cepheSivali(tarz,tohum,tur)?0:T; return F+(v<44?0:v<(tarz==5?90:76)?1:2);
}
/** Hücre pikselden küçükken: aks aks değişen katman yerine binanın baskın katmanı (karıncalanmasın) */
int cepheUzakKatman(int tarz,int tohum,int tur){ return cepheSivali(tarz,tohum,tur)?0:tarz==6||tarz==7?tarz*8+int(tohumSayi(tohum,1,51)%3u):tarz==8?(tohumYuzde(tohum,1,52)<45?65:64):tarz*8; }
bool cepheAyna(int tohum,int aks,int kat,int katman){ int y=katman&7; return (y<3||y==7)&&(tohumSayi(tohum,y==7?aks>>1:aks,y==7?71:kat*7+72)&1u)==1u; }
bool cepheYanik(int tarz,int tohum,int aks,int kat,int katman){
  int k=tohumYuzde(tohum,aks*64+kat,73),y=katman&7;
  if(y==7) return tohumYuzde(tohum,aks>>1,74)<72; if(y==4) return k<80;
  if(tarz==6||tarz==7) return k<(tohumYuzde(tohum,kat,75)<34?74:16);
  return k<(tarz==10?56:tarz==8?14:46);
}
vec3 cepheBoya(int tarz,int tohum,int aks,int n,int kat,int m,vec3 r){
  int v=tohumYuzde(tohum,9,76),s=min(aks,n-1-aks); bool e=false;
  if(tarz==0||tarz==4) e=v<26&&kat<=0; else if(tarz==1||tarz==9) e=v<24?aks>=0&&s==((n-1)>>1)&&kat>0:v<38?kat<=0:v<48&&kat==m-1&&m>2;
  else if(tarz==5) e=v<22?aks>=0&&s%2==1:v<34?kat>0&&kat%4==0:v<56&&aks>=0&&s==((n-1)>>1);
  if(!e) return r;
  int k=int(tohumSayi(tohum,10,77)%4u);
  return k==0?r*vec3(.76,.74,.72):k==1?r*.3+vec3(.66,.65,.62):k==2?r*vec3(.88,.76,.65):r*.3+vec3(.4,.39,.38);
}
/** Işık rengi (doğrusal): sıcak ampul, beyaz, soğuk beyaz, arada televizyon mavisi; o 0–1 rastgele */
vec3 cepheIsikRengi(int tarz,float o,float o2){
  bool is=tarz==6||tarz==7||tarz==8; float a=is?.22:tarz==10?.9:.6,b=is?.62:tarz==10?1.:.84;
  vec3 c=o<a?vec3(1.,.6,.27):o<b?vec3(1.,.82,.58):o<.97?vec3(.78,.92,1.):vec3(.35,.55,1.); return c*(.45+.75*o2);
}
/** Hücrenin ortalama gece ışığı: piksel hücreden büyük olunca titremesin diye */
vec3 cepheIsikOrta(int tarz){ return (tarz==6||tarz==7?vec3(.9,.86,.74)*.3:tarz==10?vec3(1.,.66,.36)*.38:tarz==8?vec3(.9,.8,.62)*.08:vec3(1.,.72,.45)*.36); }
/** Bir duvar noktasının hücresi. p: soldan ve zeminden metre (duvara dışarıdan bakınca); L duvar uzunluğu, H zeminden saçağa */
struct CepheHucre{ int katman,aks,kat,n,m; vec2 uv,birim; bool ayna; float buyuk; }; // birim: uv / metre · buyuk: pikselin hücreye oranı
CepheHucre cepheHucre(int tarz,int tohum,float L,float H,vec2 p,int tur){
  CepheHucre c; c.n=cepheAksSayisi(tarz,L); c.m=cepheKatSayisi(tarz,H);
  float A=float(C_AKS[tarz])*.1,K=float(C_KAT[tarz])*.1,Z=float(C_ZEMIN[tarz])*.1,s=H/(Z+float(c.m-1)*K),zh=Z*s,kh=K*s,pah=float(C_PAH[tarz])*.1,y=p.y-zh;
  if(y<0.){ c.kat=p.y<0.?-1:0; c.uv.y=p.y/zh; c.birim.y=1./zh; } else { c.kat=min(int(floor(y/kh)),c.m-2)+1; c.uv.y=y/kh-float(c.kat-1); c.birim.y=1./kh; }
  float ic=L-2.*pah,x=p.x-pah;
  if(c.n<1||x<0.||x>=ic){ c.aks=-1; c.uv.x=p.x/A; c.birim.x=1./A; }
  else { float w=ic/float(c.n),q=float(C_PAY[tarz])*.016,k=clamp(w/A,1.-q,1.+q); c.aks=min(int(floor(x/w)),c.n-1); c.uv.x=.5+(x/w-float(c.aks)-.5)*k; c.birim.x=k/w; }
  vec2 g=fwidth(p)*c.birim; c.buyuk=max(g.x,g.y);
  c.katman=c.buyuk>.9&&c.aks>=0&&tur!=3?cepheUzakKatman(tarz,tohum,tur):cepheKatman(tarz,tohum,c.aks,c.n,c.kat,c.m,tur); c.ayna=cepheAyna(tohum,c.aks,c.kat,c.katman); if(c.ayna){ c.uv.x=1.-c.uv.x; c.birim.x=-c.birim.x; }
  return c;
}
float cepheGurultu(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(karma(i),karma(i+vec2(1,0)),f.x),mix(karma(i+vec2(0,1)),karma(i+vec2(1,1)),f.x),f.y); }
/** Büyük ölçekli kir: saçak altı akıntısı, zemin sıçraması, soluk lekeler (çarpan) */
float cepheKir(vec2 p,int tohum,float H,float eski){
  vec2 q=p+vec2(float(tohum&255)*3.7,0.); float a=cepheGurultu(q*vec2(1.7,.16))*.6+cepheGurultu(q*vec2(5.1,.3))*.4,b=cepheGurultu(q*.21);
  float u=exp(-max(H-p.y,0.)*.42)*smoothstep(.35,.8,a)*.24+exp(-max(p.y,0.)*1.3)*.2+(b-.5)*.16+smoothstep(.55,.9,a)*.05; return 1.-u*eski;
}
`;

/** Atlas (2048×3072, 8×12 hücre) → doku dizileri. varlik: 'cephe-renk.webp', 'cephe-veri.webp', 'cephe-normal.webp' baytları */
export async function cepheDokulari(varlik: Record<string, ArrayBuffer>, boy: 256 | 128): Promise<{ renk: THREE.DataArrayTexture; veri: THREE.DataArrayTexture }> {
  const [r, v, n] = await Promise.all(['cephe-renk.webp', 'cephe-veri.webp', 'cephe-normal.webp'].map(async (ad) => {
    const b = await createImageBitmap(new Blob([varlik[ad]], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const c = typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: b.width, height: b.height }) : new OffscreenCanvas(b.width, b.height);
    const x = c.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D; x.drawImage(b, 0, 0); b.close(); return x.getImageData(0, 0, c.width, c.height);
  }));
  const G = r.width, H = r.width / 8, sat = Math.round(r.height / H), adet = sat * 8, k = H / boy, R = new Uint8Array(adet * boy * boy * 4), V = new Uint8Array(adet * boy * boy * 4), bol = 1 / (k * k);
  let o = 0;
  for (let i = 0; i < adet; i++) for (let y = boy - 1; y >= 0; y--) for (let x = 0; x < boy; x++, o += 4) { // satırlar alttan üste: v = 0 taban
    let a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0;
    for (let j = 0; j < k; j++) for (let l = 0; l < k; l++) { const q = (((i >> 3) * H + y * k + j) * G + (i & 7) * H + x * k + l) * 4; a += r.data[q]; b += r.data[q + 1]; c += r.data[q + 2]; d += v.data[q]; e += n.data[q]; f += n.data[q + 1]; g += v.data[q + 1]; h += v.data[q + 2]; }
    R[o] = a * bol; R[o + 1] = b * bol; R[o + 2] = c * bol; R[o + 3] = d * bol; V[o] = e * bol; V[o + 1] = f * bol; V[o + 2] = g * bol; V[o + 3] = h * bol;
  }
  const yap = (d: Uint8Array<ArrayBuffer>, srgb: boolean) => {
    const t = new THREE.DataArrayTexture(d, boy, boy, adet); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
  };
  return { renk: yap(R, true), veri: yap(V, false) };
}

/**
 * Dart tahtasını pencere görüntüsünde bulur ve yalnız tahtanın dairesini keser (izleyicilere giden tek görüntü budur).
 *
 *  - Yer, tahtanın kendisinden bulunur: iki halkada 20 dilim sırayla kırmızı ve yeşil, aralarında açık ve koyu dilimler. Marka fark etmez.
 *  - Her karede yeniden denetlenir. Halkalar ya da dilimler örtülüyse ya da dairenin içinden uzun düz bir kenar geçiyorsa (bildirim,
 *    pencere, menü) o kare yoktur. Emin olunmayan hiçbir şey gönderilmez.
 *  - Çift halkasının hemen dışı kesilir: rakam çemberine binen koyu bir bildirim tahtadan güvenle ayrılamaz. Rakamları izleyici
 *    sayfası kendisi yazar. Adlar, düğmeler ve pencerenin geri kalanı görüntüye hiç girmez.
 */
export type Pikseller = { w: number; h: number; d: Uint8ClampedArray | Uint8Array };
/** Merkez ve çift halkasının dış yarıçapı (piksel) */
export type TahtaYeri = { x: number; y: number; r: number };
/** Kesilen dairenin yarıçapı ÷ çift halkasının dış yarıçapı */
export const DIS = 1.03;
const CIFT = 0.976, UC = 0.606, ACI = Math.PI / 10;
/** 1 kırmızı · 2 yeşil · 0 başka */
const renk = (d: Pikseller['d'], k: number) => { const r = d[k], g = d[k + 1], b = d[k + 2]; return r > 95 && r - Math.max(g, b) > 45 ? 1 : g > 70 && g - r > 28 && g - b > 12 ? 2 : 0; };
const SIN = Array.from({ length: 20 }, (_, i) => Math.sin(i * ACI)), COS = Array.from({ length: 20 }, (_, i) => -Math.cos(i * ACI)), SIRA = Array.from({ length: 20 }, (_, i) => (i * 7) % 20);

function halka(s: Uint8Array, w: number, h: number, x: number, y: number, r: number, enCokYanlis: number) {
  let iyi = 0, kotu = 0;
  for (const i of SIRA) for (const o of [CIFT, UC]) { const X = Math.round(x + SIN[i] * r * o), Y = Math.round(y + COS[i] * r * o); if (X >= 0 && Y >= 0 && X < w && Y < h && s[Y * w + X] === (i % 2 ? 2 : 1)) iyi++; else if (++kotu > enCokYanlis) return 0; }
  return iyi;
}
/** Küçültülmüş pencere görüntüsünde tahtayı arar (uzun kenarı en çok ~520 piksel) */
export function tahtaBul(g: Pikseller): TahtaYeri | null {
  const { w, h } = g, s = new Uint8Array(w * h); for (let i = 0; i < s.length; i++) s[i] = renk(g.d, i * 4);
  let e: (TahtaYeri & { n: number }) | null = null; const ust = Math.min(w, h) / 2, adim = (r: number) => Math.max(1, r * 0.018);
  for (let r = Math.max(24, Math.min(w, h) * 0.12); r * 1.05 < ust; r += adim(r)) { const p = Math.max(1, Math.round(r * 0.018)); for (let y = Math.ceil(r); y < h - r; y += p) for (let x = Math.ceil(r); x < w - r; x += p) { const n = halka(s, w, h, x, y, r, 12); if (n > (e?.n ?? 27)) e = { x, y, r, n }; } }
  return e && ince(s, w, h, e);
}
/** Aynı puanı veren yerlerin ortası: merkez ve yarıçap yarım pikselin altında oturur */
function ince(s: Uint8Array, w: number, h: number, e: TahtaYeri): TahtaYeri {
  const a = Math.max(0.5, e.r * 0.008), n0 = 4; let en = 0, t = [0, 0, 0, 0];
  for (let k = -n0; k <= n0; k++) for (let j = -n0; j <= n0; j++) for (let i = -n0; i <= n0; i++) { const x = e.x + i * a, y = e.y + j * a, r = e.r + k * a, n = halka(s, w, h, x, y, r, 12); if (n > en) { en = n; t = [0, 0, 0, 0]; } if (n === en) { t[0] += x; t[1] += y; t[2] += r; t[3]++; } }
  return t[3] ? { x: t[0] / t[3], y: t[1] / t[3], r: t[2] / t[3] } : e;
}

export type TahtaDenetimi = { tamam: boolean; halka: number; dilim: number; kenar: number };
/** g: tahtanın çevresinden kesilmiş kare, merkez ortada, kenarı 2·DIS·r */
export function tahtaDenetle(g: Pikseller): TahtaDenetimi {
  const { w, d } = g, m = w / 2, r = m / DIS, al = (a: number, o: number) => { const x = Math.min(w - 1, Math.max(0, Math.round(m + Math.sin(a) * r * o))), y = Math.min(w - 1, Math.max(0, Math.round(m - Math.cos(a) * r * o))); return (y * w + x) * 4; };
  let hal = 0, dil = 0; const cift: boolean[] = [];
  for (let i = 0; i < 20; i++) {
    const a = i * ACI; for (const o of [CIFT, UC]) { let n = 0; for (const f of [-0.09, -0.045, 0, 0.045, 0.09]) if (renk(d, al(a + f, o)) === (i % 2 ? 2 : 1)) n++; if (n >= 3) hal++; if (o === CIFT) cift.push(n >= 3); }
    for (const l of [[0.7, 0.76, 0.82, 0.88], [0.26, 0.34, 0.42, 0.5]]) { let n = 0, t = 0; for (const o of l) for (const f of [-0.06, 0, 0.06]) { const k = al(a + f, o), v = 0.3 * d[k] + 0.59 * d[k + 1] + 0.11 * d[k + 2]; t++; if (i % 2 ? v > 135 : v < 100) n++; } if (n >= t * 0.66) dil++; }
  }
  // uzun düz kenar: tahtada yoktur; üstüne gelen kutunun kenarı dairenin içinden geçer
  const L = new Float32Array(w * w); for (let i = 0; i < L.length; i++) L[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]; let kenar = 0; const dis2 = (r * 1.02) ** 2;
  for (const dik of [0, 1]) for (let j = 2; j < w - 2; j++) for (const yon of [1, -1]) { let kos = 0, bos = 0; for (let i = 1; i < w - 1; i++) { const x = dik ? j : i, y = dik ? i : j; if ((x - m) ** 2 + (y - m) ** 2 > dis2) { kos = bos = 0; continue; } const f = dik ? L[y * w + x + 1] - L[y * w + x - 1] : L[(y + 1) * w + x] - L[(y - 1) * w + x]; if (f * yon > 13) { kos += 1 + bos; bos = 0; if (kos > kenar) kenar = kos; } else if (kos && ++bos > 3) kos = bos = 0; } }
  kenar /= r; const yanYana = cift.some((c, i) => !c && !cift[(i + 1) % 20] && !cift[(i + 2) % 20]); return { tamam: hal >= 34 && dil >= 34 && kenar < 0.56 && !yanYana, halka: hal, dilim: dil, kenar };
}
/** Tahtanın küçük izi (24×24 gri): yalnız "değişti mi" sorusu için */
export function tahtaIzi(g: Pikseller): Float32Array {
  const N = 24, y = new Float32Array(N * N), n = new Float32Array(N * N); for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) { const k = (j * g.w + i) * 4, q = ((j * N / g.h) | 0) * N + ((i * N / g.w) | 0); y[q] += 0.3 * g.d[k] + 0.59 * g.d[k + 1] + 0.11 * g.d[k + 2]; n[q]++; } for (let i = 0; i < y.length; i++) y[i] /= n[i] || 1; return y;
}
/** Kaç hücre belirgin değişti */
export const izFarki = (a: Float32Array, b: Float32Array) => { let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 9) n++; return n; };

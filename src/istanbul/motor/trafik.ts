/** Olağan trafik: İBB'nin geçmiş saatlik kayıtlarından (varliklar/trafik.bin, scripts/istanbul/trafik.mjs) o gün ve saatin hızı ve kalabalığı. Canlı trafik değildir. */
import { enlemBoylam } from '../../ortak/istanbul/konum';
import type { Kap } from './veri';
export type Akis = { /** boş yol hızına oran, 0,2–1 */ hiz: number; /** en kalabalık saate oran, 0–1 */ dolu: number };
/** Kayıt yokken eski görünüm */
export const SABIT: Akis = { hiz: 1, dolu: 0.62 };
const SAAT = 3600e3, B = 360 / 32768, E = 180 / 32768;
/** Türkiye saatinin dilimi: gün türü (0 Pzt–Per, 1 Cuma, 2 Cumartesi, 3 Pazar) × 24 + saat */
export function dilim(an: number) { const t = new Date(an + 3 * SAAT), g = t.getUTCDay(); return (g === 0 ? 3 : g === 6 ? 2 : g === 5 ? 1 : 0) * 24 + t.getUTCHours(); }
export class Trafik {
  private sira = new Map<number, number>(); private genel: Akis[] = []; private a = 0; private b = 0; private u = 0; /** Her dakika artar: hatlar akışını buna bakıp yeniler */ no = 0;
  constructor(private k: Kap<{ n: number }>) {
    const { b, e, v } = k.d, n = k.b.n; for (let i = 0; i < n; i++) this.sira.set(e[i] * 32768 + b[i], i);
    for (let s = 0; s < 96; s++) { let h = 0, d = 0; for (let i = 0; i < n; i++) { const q = v[i * 96 + s]; h += q >> 3; d += q & 7; } this.genel.push({ hiz: 0.2 + (h / n / 7) * 0.8, dolu: d / n / 7 }); }
  }
  /** Saat başında sıçramasın: komşu iki saatin arasında kalır, saat ortasında tam o saattir */
  an(ms: number) { const p = ms - SAAT / 2; this.a = dilim(p); this.b = dilim(p + SAAT); this.u = (((p % SAAT) + SAAT) % SAAT) / SAAT; this.no++; }
  private oku(i: number, s: number): Akis { if (i < 0) return this.genel[s]; const q = this.k.d.v[i * 96 + s]; return { hiz: 0.2 + ((q >> 3) / 7) * 0.8, dolu: (q & 7) / 7 }; }
  /** Noktalardaki ortalama akış; [x, z] çiftleri, yerel metre. Kaydı olmayan yer şehir ortalamasını alır. */
  akis(p: ArrayLike<number>): Akis {
    const n = p.length / 2, l: number[] = []; for (let i = 0; i < n; i++) { const { enlem, boylam } = enlemBoylam(p[i * 2], p[i * 2 + 1]), k = this.sira.get(Math.floor((enlem + 90) / E) * 32768 + Math.floor((boylam + 180) / B)); if (k !== undefined) l.push(k); }
    if (!l.length) l.push(-1); let hiz = 0, dolu = 0; for (const i of l) { const a = this.oku(i, this.a), b = this.oku(i, this.b); hiz += a.hiz + (b.hiz - a.hiz) * this.u; dolu += a.dolu + (b.dolu - a.dolu) * this.u; } return { hiz: hiz / l.length, dolu: dolu / l.length };
  }
}

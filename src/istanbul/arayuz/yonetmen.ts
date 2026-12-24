/** Oyun sahneleri: semt kazanma, otel kapma, düello, simge yapı, kira. Kamerayı uçurur, işaretleri yakar, arayüze hangi aşamada olduğunu söyler. */
import type { Sehir } from '../motor/sehir';
import type { Bakis } from '../motor/kamera';
import { sinirParcalari } from '../motor/sahip';
import type { Olay } from '../../ortak/istanbul/kurallar';
import { SIRA, YERLER, simgeBul, tarafNo } from './mantik';
import { buyukSahne, kartYeri } from './sahneler';
export type SahneBilgi = { olay: Olay; asama: number; ekSemt?: string } | null;
const orta = (l: number[]) => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1]; };
/** Semt sınırının ortası ve yarıçapı */
function cevre(S: Sehir, i: number) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const s of sinirParcalari(S.veri)) if (s.sol === i || s.sag === i) for (let k = 0; k < s.p.length; k += 2) { a = Math.min(a, s.p[k]); b = Math.max(b, s.p[k]); c = Math.min(c, s.p[k + 1]); d = Math.max(d, s.p[k + 1]); } return b < a ? { x: YERLER[i].x, z: YERLER[i].z, r: 500 } : { x: (a + b) / 2, z: (c + d) / 2, r: Math.hypot(b - a, d - c) / 2 }; }
/** Semti güzel gösteren bakış: otelleri çerçeveler, ışığı arkaya, denizi öne alır */
export function semtBakisi(S: Sehir, i: number, dik = false): Bakis {
  const s = YERLER[i], o = S.oteller(i), x = o.length ? orta(o.map((q) => q.x)) : s.x, z = o.length ? orta(o.map((q) => q.z)) : s.z, u = o.map((q) => Math.hypot(q.x - x, q.z - z)).sort((a, b) => a - b), r = Math.min(620, Math.max(170, (u[Math.floor(u.length * 0.75)] ?? 250) * 1.1));
  let az = 0, en = -9; for (let k = 0; k < 16; k++) { const a = -Math.PI + (k / 16) * Math.PI * 2; let p = 0.75 * Math.cos(a + 0.55); for (const m of [1.6, 2.4, 3.4]) if (S.veri.denizMi(x + Math.sin(a) * r * m, z + Math.cos(a) * r * m)) p += 0.36; const on = S.veri.yukseklik(x + Math.sin(a) * r * 2, z + Math.cos(a) * r * 2) - S.veri.yukseklik(x, z); p -= Math.max(0, on) / 60; if (p > en) { en = p; az = a; } }
  const dar = S.tuval.clientWidth < S.tuval.clientHeight ? 1.5 : 1; if (dik) { const c = cevre(S, i); return { x: (x + c.x * 2) / 3, z: (z + c.z * 2) / 3, uz: Math.min(5200, Math.max(900, c.r * 2.3)) * dar, az, eg: 0.72 }; } return { x, z, uz: r * 2.7 * dar, az, eg: 0.44 };
}
export class Yonetmen {
  private gecme: (() => void) | null = null; private atla = false; donus = 0; suren = false;
  constructor(readonly S: Sehir, readonly bildir: (s: SahneBilgi) => void, readonly azHareket: boolean) {}
  /** Oynayan sahneyi hemen sonuna getirir */
  gec() { this.atla = true; this.gecme?.(); }
  kare(dt: number) { if (this.donus && !this.S.kamera.ucuyor) this.S.kamera.hedef.az += this.donus * dt; }
  private bekle(ms: number) { return this.atla ? Promise.resolve() : new Promise<void>((c) => { const z = setTimeout(c, ms); this.gecme = () => { clearTimeout(z); c(); }; }); }
  private async uc(b: Partial<Bakis>, sn: number) { const k = this.S.kamera; if (this.atla || this.azHareket) { k.koy(b); return; } await new Promise<void>((c) => { this.gecme = () => { k.koy(b); c(); }; k.git(b, sn, c); }); }
  private sure(b: Bakis) { const s = this.S.kamera.su, u = Math.hypot(b.x - s.x, b.z - s.z); return Math.min(4.6, 2.2 + Math.log10(1 + u / 400) * 1.5 + Math.abs(Math.log(b.uz / s.uz)) * 0.25); }
  async oyna(o: Olay, uygula: () => void) {
    const S = this.S, k = S.kamera; this.atla = false; this.suren = true;
    const cik = (asama: number, ekSemt?: string) => this.bildir({ olay: o, asama, ekSemt });
    const parlat = async (i: number, renk: 1 | 2, no = 0, son = no) => { S.vurgula(i, no, 4.2, undefined, son); const ot = S.oteller(i).filter((q) => !no || (q.no >= no && q.no <= son)), x = ot.length ? orta(ot.map((q) => q.x)) : YERLER[i].x, z = ot.length ? orta(ot.map((q) => q.z)) : YERLER[i].z; S.senlikYap(x, z, renk, Math.min(200, k.su.uz * 0.2)); };
    try {
      if (o.tur === 'semt') {
        const i = SIRA.get(o.semt)!, b = semtBakisi(S, i); k.kilit = true; S.vurguHazirla(i); uygula(); cik(0); await this.uc({ ...b, uz: b.uz * 1.25, eg: b.eg + 0.08 }, this.sure(b)); this.donus = this.azHareket ? 0 : 0.055; cik(1); await parlat(i, tarafNo(o.kim) as 1 | 2); k.hedef.uz = b.uz; await this.bekle(3400); cik(2); await this.bekle(4200);
      } else if (o.tur === 'otel') {
        const i = SIRA.get(o.semt)!, g = o.geri, b = semtBakisi(S, i); k.kilit = true; const once = this.kapilan(i), ilk = g ? once - o.adet + 1 : once + 1, son = g ? once : once + o.adet; cik(0); const ot = S.oteller(i).filter((q) => q.no >= ilk && q.no <= son);
        const h = ot.length ? { ...b, x: orta(ot.map((q) => q.x)), z: orta(ot.map((q) => q.z)), uz: Math.max(230, Math.min(b.uz, 200 + Math.max(...ot.map((q) => Math.hypot(q.x - ot[0].x, q.z - ot[0].z))) * 1.8)), eg: 0.5 } : b;
        await this.uc({ ...h, uz: h.uz * 1.3 }, this.sure(h)); await this.bekle(500); S.vurguHazirla(i, ilk, son); uygula(); cik(1); this.donus = this.azHareket ? 0 : 0.07; k.hedef.uz = h.uz; await parlat(i, tarafNo(o.kim) as 1 | 2, ilk, son); await this.bekle(3000); cik(2); await this.bekle(3600);
      } else if (o.tur === 'duello') {
        const diger = o.degisen === o.istenen ? o.konan : o.istenen, a = SIRA.get(o.degisen)!, d = SIRA.get(diger)!, bd = semtBakisi(S, d), ba = semtBakisi(S, a); k.kilit = true; cik(0); await this.bekle(1500); cik(1, diger); await this.uc({ ...bd, uz: bd.uz * 1.1 }, this.sure(bd)); this.donus = this.azHareket ? 0 : 0.05; await this.bekle(1500); this.donus = 0; S.vurguHazirla(a); uygula(); cik(1, o.degisen); await this.uc({ ...ba, uz: ba.uz * 1.2 }, this.sure(ba)); this.donus = this.azHareket ? 0 : 0.055; cik(2); k.hedef.uz = ba.uz; await parlat(a, tarafNo(o.kazanan) as 1 | 2); await this.bekle(3000); cik(3); await this.bekle(4200);
      } else if (o.tur === 'simge') {
        const s = simgeBul(o.simge), kopru = o.simge.includes('koprusu'); k.kilit = true; uygula(); cik(0); const b: Bakis = { x: s.x, z: s.z, uz: kopru ? 1500 : 330, az: -0.4, eg: kopru ? 0.2 : 0.3 }; await this.uc(b, this.sure(b)); this.donus = this.azHareket ? 0 : 0.09; cik(1); S.senlikYap(s.x, s.z, tarafNo(o.kim) as 1 | 2, kopru ? 260 : 110); await this.bekle(6200);
      } else if (o.tur === 'anlik-duello' || (o.tur === 'kart' && kartYeri(o)) || o.tur === 'ev') {
        const y = o.tur === 'kart' ? kartYeri(o)! : o.tur === 'ev' ? { semt: o.semt, adet: 0 } : { semt: o.alinan, adet: 1 }, i = SIRA.get(y.semt)!, geri = o.tur === 'kart' && !!o.etki.otel?.geri, no = y.adet ? this.kapilan(i) + (geri ? 0 : 1) : 0, b = semtBakisi(S, i), ot = no ? S.oteller(i).find((q) => q.no === no) : undefined, h = ot ? { ...b, x: ot.x, z: ot.z, uz: 260, eg: 0.46 } : b, renk = tarafNo(o.tur === 'anlik-duello' ? o.kazanan : o.kim) as 1 | 2;
        k.kilit = true; cik(0); await this.uc({ ...h, uz: h.uz * 1.25 }, Math.min(3.2, this.sure(h))); this.donus = this.azHareket ? 0 : 0.06; k.hedef.uz = h.uz; if (no) S.vurguHazirla(i, no, no); uygula(); cik(1); if (no) await parlat(i, renk, no, no); else if (o.tur === 'ev') { S.senlikYap(h.x, h.z, renk, 120); } await this.bekle(3600);
      } else if (o.tur === 'baskan' && buyukSahne(o)) {
        const s = simgeBul('suleymaniye'), b: Bakis = { x: s.x, z: s.z, uz: 900, az: -0.55, eg: 0.2 }; k.kilit = true; cik(0); await this.uc({ ...b, uz: 1300, eg: 0.26 }, this.sure(b)); this.donus = this.azHareket ? 0 : 0.035; k.hedef.uz = b.uz; await this.bekle(2600); uygula(); cik(1); await this.bekle(1700); cik(2); if (o.kim) for (const q of [-1, 0, 1]) S.senlikYap(s.x + q * 170, s.z + Math.abs(q) * 60, tarafNo(o.kim) as 1 | 2, 170); await this.bekle(5600);
      } else if (o.tur === 'sehir-olayi' && buyukSahne(o)) {
        const i = SIRA.get(o.semtler[0]) ?? -1; k.kilit = true; uygula(); cik(0); if (i >= 0) { const b = semtBakisi(S, i, true); await this.uc({ ...b, uz: b.uz * 0.8, eg: 0.5 }, this.sure(b)); this.donus = this.azHareket ? 0 : 0.04; } cik(1); await this.bekle(5600);
      } else { uygula(); if (o.tur !== 'duello-geri') { cik(0); await this.bekle(o.tur === 'mac' || o.tur === 'kira-riski' ? 2600 : 3400); } }
    } finally { this.donus = 0; S.vurguBitir(); k.kilit = false; this.gecme = null; this.suren = false; this.bildir(null); }
  }
  kapilan: (i: number) => number = () => 0;
}

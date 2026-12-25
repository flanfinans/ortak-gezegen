/** Oyun sahneleri: semtin sahibinin değişmesi, el değiştiren oteller, yapılar, evler, tören. Kamerayı uçurur, işaretleri yakar, arayüze hangi aşamada olduğunu söyler. */
import type { Sehir } from '../motor/sehir';
import type { Bakis } from '../motor/kamera';
import { sinirParcalari } from '../motor/sahip';
import { otelSayisi, type Olay, type Taraf } from '../../ortak/istanbul/kurallar';
import { SIRA, YERLER, otelAraligi, simgeBul, tarafNo } from './mantik';
import { buyukSahne, olayYerleri } from './sahneler';
/** gun: toplu gösterilen kira günleri */
export type SahneBilgi = { olay: Olay; asama: number; gun?: number } | null;
/** Yapıyı gösteren bakış */
export function yapiBakisi(id: string): Bakis { const s = simgeBul(id), k = s.tur === 'kopru'; return { x: s.x, z: s.z, uz: k ? 1500 : 360, az: -0.4, eg: k ? 0.2 : 0.3 }; }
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
  async oyna(o: Olay, uygula: () => void, gun?: number) {
    const S = this.S, k = S.kamera; this.atla = false; this.suren = true;
    const cik = (asama: number) => this.bildir({ olay: o, asama, ...(gun ? { gun } : {}) }), renk = (t: Taraf) => tarafNo(t) as 1 | 2;
    /** Semte uçar; oteller yanar, sahibi değiştiyse eski bayrak iner, yenisi yükselir */
    const semtte = async (id: string, kim: Taraf, sahibi: boolean, ilkAsama: number) => {
      const i = SIRA.get(id)!, b = semtBakisi(S, i), [f, v] = this.kac(i), n = (o.p ?? []).reduce((t, [q, t2, m]) => (q === id && t2 === kim && m > 0 ? t + m : t), 0), [ilk, son] = n ? otelAraligi(kim, (kim === 'ferhat' ? f : v) + n, otelSayisi(YERLER[i]), n) : [0, 0], ot = S.oteller(i).filter((q) => n && q.no >= ilk && q.no <= son), by = S.bayrak.konum(i);
      const h: Bakis = sahibi ? { ...b, x: by.x, z: by.z, uz: Math.max(300, Math.min(760, b.uz)), eg: 0.3 } : ot.length ? { ...b, x: orta(ot.map((q) => q.x)), z: orta(ot.map((q) => q.z)), uz: Math.max(230, Math.min(b.uz, 200 + Math.max(...ot.map((q) => Math.hypot(q.x - ot[0].x, q.z - ot[0].z))) * 1.8)), eg: 0.46 } : b;
      k.kilit = true; cik(ilkAsama); await this.uc({ ...h, uz: h.uz * 1.25 }, Math.min(3.8, this.sure(h))); this.donus = this.azHareket ? 0 : 0.055; k.hedef.uz = h.uz; if (n) S.vurguHazirla(i, ilk, son); uygula(); cik(ilkAsama + 1); if (n) S.vurgula(i, ilk, 4.2, undefined, son); S.senlikYap(h.x, h.z, renk(kim), Math.min(200, k.su.uz * 0.2)); await this.bekle(sahibi ? 4600 : 3300);
    };
    const yapida = async (id: string, kim: Taraf) => { const b = yapiBakisi(id), kopru = simgeBul(id).tur === 'kopru', s = simgeBul(id); k.kilit = true; cik(0); await this.uc(b, this.sure(b)); uygula(); this.donus = this.azHareket ? 0 : 0.09; cik(1); S.senlikYap(s.x, s.z, renk(kim), kopru ? 260 : 110); await this.bekle(5400); };
    try {
      if (o.tur === 'simge' || o.tur === 'buyuk-mac') await yapida(o.tur === 'simge' ? o.simge : o.yapi, o.kim);
      else if (o.tur === 'ev-sec' && o.evler.ferhat && o.evler.volkan) { const bak = async (t: Taraf, a: number) => { const i = SIRA.get(o.evler[t]!)!, by = S.bayrak.konum(i), b = { ...semtBakisi(S, i), x: by.x, z: by.z, uz: 620, eg: 0.32 }; await this.uc(b, Math.min(3.4, this.sure(b))); this.donus = this.azHareket ? 0 : 0.05; if (a === 1) uygula(); cik(a); S.senlikYap(by.x, by.z, renk(t), 150); await this.bekle(3300); this.donus = 0; }; k.kilit = true; cik(0); await bak('ferhat', 1); await bak('volkan', 2); }
      else if (o.tur === 'baskan' && buyukSahne(o)) {
        const s = simgeBul('suleymaniye'), b: Bakis = { x: s.x, z: s.z, uz: 900, az: -0.55, eg: 0.2 }; k.kilit = true; cik(0); await this.uc({ ...b, uz: 1300, eg: 0.26 }, this.sure(b)); this.donus = this.azHareket ? 0 : 0.035; k.hedef.uz = b.uz; await this.bekle(2600); uygula(); cik(1); await this.bekle(1700); cik(2); if (o.kim) for (const q of [-1, 0, 1]) S.senlikYap(s.x + q * 170, s.z + Math.abs(q) * 60, renk(o.kim), 170); await this.bekle(5600);
      } else if (o.tur === 'sehir-olayi' && buyukSahne(o)) {
        const i = SIRA.get(o.semtler[0]) ?? -1; k.kilit = true; uygula(); cik(0); if (i >= 0) { const b = semtBakisi(S, i, true); await this.uc({ ...b, uz: b.uz * 0.8, eg: 0.5 }, this.sure(b)); this.donus = this.azHareket ? 0 : 0.04; } cik(1); await this.bekle(5600);
      } else if (buyukSahne(o)) for (const [n, y] of olayYerleri(o).entries()) await semtte(y.semt, y.kim, y.sahibi, n * 2);
      else { uygula(); if (o.tur !== 'al-geri' && o.tur !== 'eski-sonuc') { cik(0); await this.bekle(o.tur === 'kira' || o.tur === 'al' ? 2600 : o.tur === 'eski-mac' ? 5000 : 3200); } }
    } finally { this.donus = 0; S.vurguBitir(); k.kilit = false; this.gecme = null; this.suren = false; this.bildir(null); }
  }
  /** Semtte o an görünen oteller: Ferhat'ın, Volkan'ın */
  kac: (i: number) => [number, number] = () => [0, 0];
}

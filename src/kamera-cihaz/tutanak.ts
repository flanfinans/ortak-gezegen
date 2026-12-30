/** Bu cihazın maç kaydı: saniyelik ölçümlerin toplamı (kamera-ozet.ts). Tek nesne, birkaç sayı; 10 saniyede bir sunucuya kendi sorusunun içinde gider, ayrı istek yapmaz */
import { ozetYaz, type OzetSayi } from '../ortak/istanbul/kamera-ozet';
import type { HatDurum } from './yayin';
export const TUTANAK = { ara: 10_000, /** bundan az kare donma sayılır (saniyede) */ donuk: 3, /** yeni kurulan yayının ilk anları donma sayılmaz (ms) */ isinma: 3_000, /** kamera bu kadar kare vermezse koptu (ms) */ kamera: 1_500 } as const;
const BOS = (): OzetSayi => ({ sn: 0, enAz: 0, boy: 0, fps: 0, kbit: 0, donma: 0, donmaSn: 0, kopma: 0, yeniden: 0, kayip: 0, kayipCok: 0, gecikme: 0, gecikmeCok: 0, kamera: 0 });

export class Tutanak {
  mac: number | null = null; private bitti = false; private o = BOS(); private boylar = new Map<number, number>(); private kare = 0; private bit = 0; private kayip = 0; private gecikme = 0; private gecikmeN = 0; private donuk = false; private kurulan = 0; private sonKur = 0; private bagli = false; private olcumT = 0; private yoklukT = 0; private yoklukSayildi = false; private gitti = -Infinity; private degisti = false;
  /** Süren maç (başlangıcı); null: maç yok. Maç bitince toplam durur, son hali bir kez daha gider */
  macKoy(b: number | null, t: number) {
    if (b === null) { if (this.mac !== null && !this.bitti) { this.bitti = true; this.gitti = -Infinity; } return; } if (b === this.mac) { this.bitti = false; return; }
    this.mac = b; this.bitti = false; this.o = BOS(); this.boylar.clear(); this.kare = this.bit = this.kayip = this.gecikme = this.gecikmeN = this.kurulan = this.olcumT = this.yoklukT = 0; this.donuk = this.bagli = this.degisti = false; this.gitti = t;
  }
  private get acik() { return this.mac !== null && !this.bitti; }
  kuruldu(t: number) { if (!this.acik) return; if (this.kurulan++) this.o.yeniden++; this.sonKur = t; this.olcumT = 0; this.bagli = false; }
  /** Her vuruşta: bağlantı ve kamera yerinde mi. bekler: bilerek kapalı (çevriliyor, durduruldu) */
  vur(t: number, bagli: boolean | null, akiyor: boolean, bekler: boolean) {
    if (!this.acik) return; if (this.bagli && bagli === false) this.o.kopma++; this.bagli = bagli === true;
    if (akiyor || bekler || !this.kurulan) { this.yoklukT = 0; this.yoklukSayildi = false; } else if (!this.yoklukT) this.yoklukT = t; else if (!this.yoklukSayildi && t - this.yoklukT > TUTANAK.kamera) { this.yoklukSayildi = true; this.o.kamera++; this.degisti = true; }
  }
  olc(d: HatDurum, t: number) {
    if (!this.acik) return; const sn = this.olcumT ? Math.min(5, (t - this.olcumT) / 1000) : 1; this.olcumT = t; const o = this.o, p = Math.min(d.en, d.boy); o.sn += sn; this.degisti = true;
    if (t - this.sonKur > TUTANAK.isinma) { const donuk = d.fps < TUTANAK.donuk; if (donuk) { if (!this.donuk) o.donma++; o.donmaSn += sn; } this.donuk = donuk; if (p > 0 && !donuk) { this.boylar.set(p, (this.boylar.get(p) ?? 0) + sn); o.enAz = o.enAz ? Math.min(o.enAz, p) : p; } }
    this.kare += d.fps * sn; this.bit += d.bps * sn; this.kayip += d.kayip * sn; o.kayipCok = Math.max(o.kayipCok, d.kayip * 1000); if (d.gecikme !== null) { this.gecikme += d.gecikme; this.gecikmeN++; o.gecikmeCok = Math.max(o.gecikmeCok, d.gecikme); }
  }
  get ozet(): OzetSayi { const o = this.o, sn = o.sn || 1; return { ...o, boy: [...this.boylar].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0, fps: (this.kare / sn) * 10, kbit: this.bit / sn / 1000, kayip: (this.kayip / sn) * 1000, gecikme: this.gecikmeN ? this.gecikme / this.gecikmeN : 0 }; }
  /** Sunucuya gidecekse {b, v}; zamanı gelmediyse null */
  gonder(t: number): { b: number; v: number[] } | null { if (this.mac === null || !this.degisti || t - this.gitti < TUTANAK.ara) return null; this.gitti = t; this.degisti = false; return { b: this.mac, v: ozetYaz(this.ozet) }; }
}

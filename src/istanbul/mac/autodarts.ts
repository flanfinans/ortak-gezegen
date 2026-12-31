/**
 * Autodarts bağlantısının oyun tarafı. Autodarts'a hiç dokunmaz: tarayıcı eklentisinin ortak alana bıraktığı son kareyi okur,
 * bizim maçla karşılaştırır (esle.ts) ve farkı ortak maça yazdırır.
 *  - Puanı aynı anda tek cihaz yazar; hangisi olduğunu ortak alan söyler (oku). O cihaz susarsa yerini öbürü alır.
 *  - Bağlantı kopunca tuşla giriş açılır, dönünce eksikler tamamlanır ve kendiliğinden sürer.
 *  - Autodarts'ta maç daha açılmadıysa bekler; açılınca kendisi bağlanır.
 * Ekrana ve React'e bağlı değildir.
 */
import { okDegeri, type OtoKare, type OtoKisi, type OtoNeden } from '../../ortak/istanbul/autodarts';
import type { EkCevap } from '../../ortak/istanbul/ek';
import { MAC_HEDEF, type MacDurumu, type No } from '../../ortak/istanbul/mac';
import { OTO, type OtoDurum, type OtoIsleri, type SoruYeri } from '../../ortak/istanbul/oto';
import { esle, surenTur, type EsleSonuc, type OtoYer, type SurenTur } from './esle';
import type { OtoIs } from './otomatik';

/** Autodarts'ta açık olan maçın skoru neden alınmıyor */
export const SEBEP: Record<OtoNeden, string> = { bot: 'Bu maç bota karşı, skor alınmıyor.', tek: 'Autodarts’ta tek oyuncu var, puan yazılmıyor.', cok: 'Bu maçta ikiden fazla kişi var, skor alınmıyor.', tur: 'Bu oyun X01 değil, skor alınmıyor.', baska: 'Bu maç sizin hesaplarınızla açılmamış, skor alınmıyor.' };
/** bekliyor: bağlantı var, Autodarts'ta maç yok · baska: puanı öbür cihaz yazıyor */
export type AdHal = 'kapali' | 'bekliyor' | 'calisiyor' | 'koptu' | 'baska';
/** baglanti: ortak alana ulaşılamıyor · sayfa: Autodarts sayfası kapalı · eklenti: hiç bağlı bilgisayar yok · taban: 501 oynanmıyor */
export type AdNeden = '' | 'baglanti' | 'sayfa' | 'eklenti' | 'taban';
export type AdSoru = /** bu hesaplar kim; yer: adları aynı, hangisinin sorulduğu ne yaptığından anlatılır */ { t: 'kim'; kisi: [OtoKisi, OtoKisi]; yer?: SoruYeri } | /** bağlantıdan önce biten leg'ler */ { t: 'once'; n: number } | /** leg'i Autodarts'ta kim almış; seti: set de biter */ { t: 'kazanan' | 'son-leg'; leg: number; kim: No } | { t: 'puan' } | /** kopukken tuşla girilen turlar Autodarts'ta yok */ { t: 'geride'; n: number };
/** Süreler (ms). leg, set: biten leg yazılmadan önce düzeltmeye bırakılan pay */
export const AD_ARA = { oku: 600, bak: 2500, hata: 1500, kopma: 6000, sira: 200, leg: 1200, set: 3000 };
/** okuyor: skoru bu cihaz yazıyor · durdu: şimdilik yazamıyor, dönünce sürer · elle: oyuncular tuşla girmek istedi */
export type AdYazma = 'okuyor' | 'durdu' | 'elle';
export type AdBag = { iste: (o: OtoIsleri) => Promise<EkCevap>; oku: () => MacDurumu; /** ortak maça gidecek iş kalmadı */ bos: () => boolean; uygula: (l: OtoIs[]) => Promise<unknown>; yazma: (v: AdYazma) => void; degisti: () => void; /** maç ekranı açık ve önde */ onde: () => boolean; saat: () => number; kur: (f: () => void, ms: number) => unknown; birak: (z: unknown) => void };

export class AutodartsOkuma {
  hal: AdHal = 'bekliyor'; neden: AdNeden = ''; elle = false; canli: SurenTur | null = null; soru: AdSoru | null = null; durum: OtoDurum | null = null; /** Autodarts sayfası en son ne kadar önce açıktı (ms); daha sorulmadıysa null */ sayfaYasi: number | null = null;
  private no = -1; private kare: OtoKare | null = null; private zaman: unknown = null; private dur = false; private tur = 0; private sonCevap = 0; private bitis: { imza: string; an: number } | null = null; private kalsin = new Set<string>(); private zorla: number | undefined; private bitir = false; private sayma = ''; private imza = ''; /** okuma kesilirken süren Autodarts maçı: dönünce tuşla girilenler sormadan silinmez */ private ara = '';
  constructor(private a: AdBag) {}
  /** Puanları şu an bu cihaz mı yazıyor */
  get yazar() { return this.hal === 'calisiyor' && !this.elle; }
  /** Sıranın kimde olduğu biliniyor mu. İlk ok atılmadan Autodarts'taki maç daha görülmediyse bilinmez, tahmin edilmez */
  get siraBelli() { return this.elle || this.hal === 'calisiyor' || this.hal === 'koptu' || this.hal === 'kapali' || (this.hal === 'baska' && !!this.durum?.yer && !!this.durum.bag && !this.kare?.bit); }
  basla() { this.sonCevap = this.a.saat(); this.don0(0); }
  kapat() { this.dur = true; this.a.birak(this.zaman); if (this.hal === 'kapali') return; this.hal = 'kapali'; this.canli = null; this.soru = null; this.a.degisti(); }
  tusla() { if (this.elle) return; this.ara = this.kare?.am ?? this.ara; this.elle = true; this.canli = null; this.soru = null; this.a.yazma('elle'); this.a.degisti(); }
  /** Tuşla girişten dön: eldeki skor Autodarts'takiyle baştan karşılaştırılır */
  don() { this.elle = false; this.hal = 'bekliyor'; this.a.degisti(); this.don0(0); }
  ayarla() { this.don0(0); }
  /** Skor değişti: bir şey yapmak gerekmez, her adımda bütünü karşılaştırılır */
  skor() { /* bilerek boş */ }
  // —— sorulara cevap
  async kimler(n: [No, No] | [0, 0]) { const s = this.soru; if (s?.t !== 'kim') return; this.soru = null; this.a.degisti(); await this.a.iste({ t: 'oto-kim', k: [s.kisi[0].k, s.kisi[1].k], n: [n[0], n[1]] }).catch(() => null); this.don0(0); }
  /** "Bizim maçımız değil" yanlışlıkla seçildiyse: eşleme unutulur, yeniden sorulur */
  async yeniden() { await this.a.iste({ t: 'oto-kim-sil' }).catch(() => null); this.don0(0); }
  async once(say: boolean) { this.sayma = this.kare?.am ?? ''; this.soru = null; this.a.degisti(); if (say) { await this.a.iste({ t: 'oto-say' }).catch(() => null); this.don0(0); } }
  /** evet: Autodarts'taki doğru, buradaki ona çevrilir · hayır: buradaki kalır */
  cevap(evet: boolean) { const s = this.soru; if (s?.t !== 'kazanan' && s?.t !== 'son-leg' && s?.t !== 'geride') return; if (evet) { if (s.t === 'geride') this.ara = ''; else if (s.t === 'kazanan') this.zorla = s.leg; else this.bitir = true; } else if (s.t === 'kazanan') this.kalsin.add(`${this.kare?.am}|${s.leg}`); else { this.tusla(); return; } this.soru = null; this.a.degisti(); this.don0(0); }

  private don0(ms: number) { if (this.dur) return; const n = ++this.tur; this.a.birak(this.zaman); this.zaman = this.a.kur(() => { void this.adim().then((x) => { if (n === this.tur && !this.dur) this.don0(x); }); }, ms); }
  private koy(hal: AdHal, neden: AdNeden = '', soru: AdSoru | null = null) {
    if (this.hal !== hal && !this.elle) { if (this.hal === 'calisiyor') this.ara = this.kare?.am ?? ''; this.hal = hal; if (hal === 'calisiyor') this.a.yazma('okuyor'); else if ((hal === 'koptu' && neden !== 'baglanti') || hal === 'bekliyor') this.a.yazma('durdu'); /* ağ yoksa bir şey yazılmaz: dönünce geç kalmış bir "durdu", yerini alan cihazı susturmasın */ } this.neden = neden; if (hal !== 'calisiyor') this.canli = null; this.soru = soru;
    const z = JSON.stringify([this.hal, neden, soru, this.canli, this.durum?.sebep, this.siraBelli, (this.sayfaYasi ?? 0) > OTO.sessiz]); if (z !== this.imza) { this.imza = z; this.a.degisti(); }
  }
  /** Bir kez bakar; sonraki bakışa kadar beklenecek süreyi döner */
  async adim(): Promise<number> {
    let c: EkCevap; try { c = await this.a.iste({ t: 'oto-bak', no: this.no, al: this.elle ? 0 : this.a.onde() ? 2 : 1 }); } catch { if (!this.dur && !this.elle && this.a.saat() - this.sonCevap > AD_ARA.kopma && this.hal !== 'baska') this.koy('koptu', 'baglanti'); return AD_ARA.hata; }
    const o = c.oto; if (this.dur || !o) return AD_ARA.hata; this.sonCevap = this.a.saat(); if (o.kare) this.kare = o.kare; else if (o.no !== this.no) this.kare = null; this.no = o.no; const { kare: _k, ...d } = o; this.durum = d; this.sayfaYasi = c.simdi - o.sayfa;
    if (!o.acik) { if (!this.elle) this.a.yazma('durdu'); this.kapat(); return AD_ARA.bak; }
    if (this.elle) return AD_ARA.bak; const kim: AdSoru | null = o.soru ? { t: 'kim', kisi: o.soru, ...(o.soruYer ? { yer: o.soruYer } : {}) } : null; if (!o.oku) { this.koy('baska', '', kim); return AD_ARA.bak; } // soru iki panelde de görünür, hangisi önce cevaplarsa
    if (!o.baglar.length) { this.koy('koptu', 'eklenti'); return AD_ARA.bak; } if (c.simdi - o.sayfa > OTO.sessiz) { this.koy('koptu', 'sayfa'); return AD_ARA.bak; }
    const k = this.kare; if (kim) { this.koy('bekliyor', '', kim); return AD_ARA.oku; } if (!k || !o.yer || !o.bag) { this.koy('bekliyor'); return AD_ARA.oku; } if (k.ta !== 501) { this.koy('koptu', 'taban'); return AD_ARA.bak; }
    return this.isle(k, o.yer, o.bag);
  }
  private async isle(k: OtoKare, yer: OtoYer, bag: { a: number; b: number; once?: number; ba?: No }): Promise<number> {
    const H = k.l.slice(bag.a), son = H.at(-1); if (!son || (k.bit && !this.gerek(k, yer, bag))) { this.koy('bekliyor'); return AD_ARA.oku; }
    if (!this.a.bos()) return AD_ARA.sira; const d = this.a.oku(); if (bag.ba && d.oyunlar[0].baslayan !== bag.ba) return AD_ARA.sira; /* oyuncular değiştirildi ama eşlemenin ve skorun yalnız biri geldi: ikisi buluşmadan yazılmaz */ const { y, kalan } = this.fark(d, k, yer, bag);
    if (y.neden) { const h = y.leg === undefined ? undefined : k.l[bag.a + y.leg - bag.b]; this.koy('calisiyor', '', y.neden === 'puan' || h?.w === undefined ? { t: 'puan' } : { t: y.neden, leg: y.leg!, kim: yer[h.w] }); return AD_ARA.oku; }
    const geri = y.isler.filter((i) => i.t === 'geri').length; if (this.ara === k.am && geri > 1) { this.koy('calisiyor', '', { t: 'geride', n: geri }); return AD_ARA.oku; } this.ara = '';
    this.zorla = undefined; this.bitir = false; const once = bag.once && this.sayma !== k.am ? { t: 'once' as const, n: bag.once } : null;
    if (y.isler.length) {
      this.koy('calisiyor', '', once); if (y.isler[0].t === 'baslayan') { await this.a.uygula([y.isler[0]]); return AD_ARA.sira; } // ilk leg'e başlayan ayrı yoldan gider, puanlar ondan sonra
      void this.a.uygula(y.isler);
    }
    this.canli = surenTur(this.a.oku(), k, yer, okDegeri, kalan > 0); this.koy('calisiyor', '', once); return kalan ? Math.min(AD_ARA.oku, kalan + 20) : AD_ARA.oku;
  }
  private secenek(k: OtoKare) { return { kalsin: (i: number) => this.kalsin.has(`${k.am}|${i}`), ...(this.zorla === undefined ? {} : { zorla: this.zorla }), bitir: this.bitir }; }
  /** Autodarts'ta maç bitmiş: bizde yazılacak bir şey kaldı mı */
  private gerek(k: OtoKare, yer: OtoYer, bag: { a: number; b: number }) { const y = esle(this.a.oku(), k, yer, bag, this.secenek(k)); return y.isler.length > 0 || !!y.neden || !!this.a.oku().kazanan; }
  /** Yapılacaklar; yeni biten leg'in son turu kısa bir pay bırakılıp yazılır (Autodarts son oku düzeltebilir) */
  private fark(d: MacDurumu, k: OtoKare, yer: OtoYer, bag: { a: number; b: number }): { y: EsleSonuc; kalan: number } {
    const s = this.secenek(k), y = esle(d, k, yer, bag, s), son = k.l.at(-1); if (y.neden || son?.w === undefined || !y.isler.length) { this.bitis = null; return { y, kalan: 0 }; }
    const q = esle(d, k, yer, bag, { ...s, bekle: true }); if (q.neden || JSON.stringify(q.isler) === JSON.stringify(y.isler)) return { y, kalan: 0 };
    const imza = `${k.am}|${k.l.length}|${JSON.stringify(son)}`, an = this.a.saat(); if (this.bitis?.imza !== imza) this.bitis = { imza, an }; const kalan = this.bitis!.an + (d.skor[yer[son.w]] + 1 >= MAC_HEDEF ? AD_ARA.set : AD_ARA.leg) - an; return kalan > 0 ? { y: q, kalan } : { y, kalan: 0 };
  }
}

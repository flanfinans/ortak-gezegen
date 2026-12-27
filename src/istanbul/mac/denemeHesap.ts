/**
 * "Deneme maçı"nın hesabı: Autodarts'tan gelen kareyi gerçek maçtaki kurallarla işler. Hiçbir yere yazmaz, hiçbir kayıt işlevini tanımaz.
 */
import { okDegeri, type OtoKare } from '../../ortak/istanbul/autodarts';
import { macHesapla, type MacDurumu, type MacOlayi, type No } from '../../ortak/istanbul/mac';
import { esle, surenTur, type OtoYer } from './esle';
import { yereleUygula } from './otomatik';

export type DenemeGorunen = { d: MacDurumu; canli: { oyuncu: No; tur: number; oklar: string[] } | null; /** Autodarts'ta maç bitti */ bitti: boolean; /** Autodarts'taki puan bizim kurala uymuyor */ uymaz: boolean };
export class DenemeHesabi {
  private am = ''; private l: MacOlayi[] = [];
  /** kare: Autodarts'ın son hali · yer: hangi hesap hangi oyuncu · adlar: 1. ve 2. oyuncunun adı */
  al(k: OtoKare, yer: OtoYer, adlar: [string, string], an: number): DenemeGorunen {
    const bas = (): MacOlayi[] => [{ tur: 'mac-basladi', zaman: an, oyuncular: adlar, baslayan: yer[k.l[0]?.s ?? 0], puan: k.ta }]; if (k.am !== this.am || !this.l.length) { this.am = k.am; this.l = bas(); }
    let y = esle(macHesapla(this.l), k, yer, { a: 0, b: 0 }, { bitir: true }); if (y.neden) { this.l = bas(); y = esle(macHesapla(this.l), k, yer, { a: 0, b: 0 }, { bitir: true }); } // baştan sayılır
    if (y.isler.length) this.l = yereleUygula(this.l, y.isler, an); const d = macHesapla(this.l); return { d, canli: surenTur(d, k, yer, okDegeri), bitti: k.bit === 1, uymaz: !!y.neden };
  }
}

/**
 * Yayının kalitesi: hangi boy, kaç kare, en çok kaç bit. Saf hesap; bağlantıyı ve kamerayı bilmez.
 *  - Oyuncu görüntüsü 540p 30 kareyle başlar; cihaz ve internet uzun süre rahatsa 720p'ye çıkar.
 *  - Zorlanınca önce 480p'ye iner, daha aşağı inmez; yetmezse kare hızı 24, 20, en az 15 olur.
 *  - Sık inip çıkmaz: inmek için 3 saniye zorluk, çıkmak için uzun süre rahatlık ister; çıktıktan sonra yine zorlandıysa bir dahaki deneme daha geç olur.
 */
import type { KamRol } from '../ortak/istanbul/kamera';

/** p: karenin kısa kenarı · f: kare/sn · b: bit/sn (en yüksekleri kamera.py'deki KUL_TAVAN'ın altında kalmalı) */
export type Basamak = { p: number; f: number; b: number };
export const BASAMAK: Record<KamRol, readonly Basamak[]> = {
  oyuncu: [{ p: 720, f: 30, b: 2_000_000 }, { p: 540, f: 30, b: 1_300_000 }, { p: 480, f: 30, b: 1_000_000 }, { p: 480, f: 24, b: 800_000 }, { p: 480, f: 20, b: 650_000 }, { p: 480, f: 15, b: 500_000 }],
  /** Tahta neredeyse hiç oynamaz: az kare yeter, oklar net seçilsin diye boy yüksektir */
  tahta: [{ p: 720, f: 15, b: 1_100_000 }, { p: 540, f: 15, b: 800_000 }, { p: 480, f: 15, b: 500_000 }],
};
/** Sırası olmayan kamera: bağlı ve hazır durur, az veri yollar. Boyu 480p'nin altına inmez ki sıra gelince bulanık başlamasın */
export const BEKLER: Record<KamRol, Basamak> = { oyuncu: { p: 480, f: 15, b: 450_000 }, tahta: { p: 480, f: 15, b: 300_000 } };
const ILK: Record<KamRol, number> = { oyuncu: 1, tahta: 0 };

export type HatOlcum = { /** ms */ t: number; /** kodlanan ve kameranın verdiği kare hızı */ fps: number; kaynak: number; /** bir karenin kodlanması (ms) */ kodlama: number; /** kodlayıcı işlemci yüzünden kısıyor */ cpu: boolean; /** hattın taşıyabileceği (bit/sn); tarayıcı söylemiyorsa null */ hat: number | null; /** kaybolan paket payı 0–1 */ kayip: number };
export const KAL = { zor: 3_000, ara: 6_000, /** yayın başlayınca ve sıra gelince hattın ölçüsü oturana kadar karar verilmez */ isin: 5_000, geri: 20_000, yukari: 45_000, enCok: 600_000 };

export class Kalite {
  no: number; private kotu = -1; private iyi = -1; private indi = -Infinity; private cikti = -Infinity; private carpan = 1; private isindi = 0; private aktif = false;
  constructor(readonly rol: KamRol) { this.no = ILK[rol]; }
  get simdi() { return BASAMAK[this.rol][this.no]; }
  /** Bu an istenen: sırası gelen (ya da gelmek üzere olan) kendi basamağı, bekleyen hafif yayın */
  istenen(aktif: boolean, t: number): Basamak { if (aktif !== this.aktif) { this.aktif = aktif; this.isindi = t + KAL.isin; this.kotu = this.iyi = -1; } return aktif ? this.simdi : BEKLER[this.rol]; }
  /** Yalnız tam hızda yayındayken ölçülür. true: basamak değişti */
  olc(o: HatOlcum): boolean {
    if (!this.aktif || o.t < this.isindi) return false; const l = BASAMAK[this.rol], s = this.simdi, hedef = o.kaynak > 0 ? Math.min(s.f, o.kaynak) : s.f, dar = o.hat !== null && o.hat < s.b * 0.7;
    if (dar || o.kayip > 0.08 || o.cpu || o.kodlama > 700 / s.f || o.fps < hedef * 0.7) {
      this.iyi = -1; if (this.kotu < 0) this.kotu = o.t; if (this.no === l.length - 1 || o.t - this.kotu < KAL.zor || o.t - this.indi < KAL.ara) return false;
      let y = this.no + 1; if (dar) while (y < l.length - 1 && l[y].b * 0.85 > o.hat!) y++;   // hat birden daraldıysa basamak basamak inilmez
      if (o.t - this.cikti < 120_000) this.carpan = Math.min(this.carpan * 2, 16); this.no = y; this.indi = o.t; this.kotu = -1; return true;
    }
    this.kotu = -1; if (this.iyi < 0 || o.kayip > 0.03 || (o.hat !== null && o.hat < s.b * 1.1)) { this.iyi = o.t; return false; }
    if (!this.no || o.t - this.iyi < Math.min(KAL.enCok, (this.no > ILK[this.rol] ? KAL.geri : KAL.yukari) * this.carpan)) return false; this.no--; this.cikti = o.t; this.iyi = -1; return true;
  }
}

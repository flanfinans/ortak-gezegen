/**
 * İki kameralı yayın geçişi: ok tahtaya saplanınca büyük görüntü kısa süre tahta kamerasına geçer. Yalnız atanın iki kamerası da akıyorsa kullanılır (kamDuzen'de tahta dolu).
 * Tetik, süren turdaki canlı ok sayısının artmasıdır (Autodarts); tuşla girişte canlı ok yoktur, geçiş de olmaz.
 * Okların toplanması sayıyı azaltır, düzeltme aynı sayıda kalır ya da geriye gider: ikisi de geçiş başlatmaz.
 */
import type { Taraf } from './kurallar';
import type { MacDurumu, No } from './mac';
/** ms: birinci ve ikinci ok · üçüncü ok ve leg'i bitiren ok */
export const GECIS = { ok: 1_000, son: 2_500, /** leg ya da tur sonu bu kadar içinde gelen okun haberidir, süre baştan başlamaz */ ayniOk: 1_500, /** leg'in bittiği haberi seyirciye daha geç ulaşır (düzeltme payı + yayın): bitiren ok zaten gösterildiyse süre baştan başlamaz */ legOku: 2_600, /** Autodarts'ı okuyan ekran haberi videodan önce alır: ok görüntüye düşene kadar beklenir */ video: 300 } as const;
/** leg: biten leg sayısı · tur: süren legde yazılmış tur sayısı · ok: süren turda atılmış ok (bilinmiyorsa 0) · biten: son legi alan */
export type GecisAn = { mac: string | number; leg: number; tur: number; sira: Taraf; ok: number; biten: Taraf | null };
export const gecisAni = (d: MacDurumu, mac: string | number, ok: number, kim: (n: No) => Taraf): GecisAn => {
  const son = d.oyunlar.filter((o) => o.kazanan).at(-1)?.kazanan ?? null; return { mac, leg: d.skor[1] + d.skor[2], tur: d.oyunlar.at(-1)?.kazanan ? 0 : d.oyunlar.at(-1)?.turlar.length ?? 0, sira: kim(d.kazanan ?? d.sira), ok, biten: son && kim(son) };
};

export class Gecis {
  /** tahta kamerası bu anda gelir */ bas = 0; /** bu ana kadar durur (isle'ye verilen saatle) */ bitis = 0; /** kimin tahtası */ kim: Taraf | null = null;
  private mac: string | number | null = null; private leg = 0; private tur = 0; private enCok = 0; private enLeg = 0; private son = -Infinity;
  /** canlı ok görülmeyen ardışık tur; ok hiç görülmediyse sonsuz: skor tuşla giriliyordur */ private kor = Infinity;
  /** gecikme: haber ile okun görüntüye düşmesi arasında bırakılan pay */
  constructor(public gecikme = 0) {}
  private koy(kim: Taraf, t: number, sure: number) { const acik = t < this.bitis && this.kim === kim; if (!acik) this.bas = t + this.gecikme; this.kim = kim; this.bitis = Math.max(t, this.bas) + sure; }
  /** leg ya da tur az önceki okla bitti: o ok üçüncü ok sayılır */
  private uzat() { this.bitis = Math.max(this.bitis, this.son + this.gecikme + GECIS.son); }
  /** Ekrandaki maçın her değişiminde (aynı an yine verilirse bir şey olmaz) */
  isle(a: GecisAn, t: number) {
    if (a.mac !== this.mac) { this.mac = a.mac; this.leg = this.enLeg = a.leg; this.tur = a.tur; this.enCok = a.ok; this.bitis = 0; this.kim = null; this.son = -Infinity; this.kor = a.ok ? 0 : Infinity; return; }   // ekran yeni açıldı: tahtadaki oklar eskidir
    if (a.leg < this.leg || (a.leg === this.leg && a.tur < this.tur)) { this.leg = a.leg; this.tur = a.tur; this.enCok = a.ok; return; }   // geri alma, düzeltme
    if (a.leg > this.leg || a.tur > this.tur) {
      const bitti = a.leg - this.leg, bir = bitti ? bitti === 1 && !a.tur : a.tur - this.tur === 1; this.kor = this.enCok ? 0 : this.kor + 1;
      if (bitti === 1 && a.biten) { if (t - this.son < GECIS.legOku && this.kim === a.biten) this.uzat(); else if (a.leg > this.enLeg && this.kor < 3) { this.koy(a.biten, t, GECIS.son); this.son = t; } }
      else if (bir && this.enCok && t - this.son < GECIS.ayniOk) this.uzat();   // üçüncü ok hemen toplandı, bu ekran onu ayrıca görmedi
      this.leg = a.leg; this.tur = a.tur; this.enLeg = Math.max(this.enLeg, a.leg); this.enCok = bir ? 0 : a.ok;   // uzun kopmadan dönüldüyse tahtadaki oklar eskidir
    }
    if (a.ok > this.enCok) { this.enCok = a.ok; this.kor = 0; this.son = t; this.koy(a.sira, t, a.ok >= 3 ? GECIS.son : GECIS.ok); }
  }
}

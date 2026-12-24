/** Uyarlanır kalite: kareler uzun süre geç kalırsa önce yansıma ve uzak ayrıntı düşer, çözünürlük en son ve az düşer (görüntü bulanıklaşmasın). Rahatlayınca bir basamak geri çıkar. */
import type { Kalite, Sehir } from '../motor/sehir';
export class Akicilik {
  basamak = 0; ort = 16; private birikim = 0; private rahat = 0; private n = 0; private yasak = 0; readonly gec: number[] = []; private asil: Kalite;
  constructor(readonly S: Sehir, readonly k: Kalite) { this.asil = { ...k, agac: { ...k.agac } }; }
  /** ms: iki kare arası geçen süre */
  kare(ms: number) {
    if (ms > 400) return; this.n++; this.gec.push(ms); if (this.gec.length > 900) this.gec.splice(0, 300); if (this.n < 90) return; // açılışta yükleme payı
    this.ort += (ms - this.ort) * 0.04; if (this.yasak-- > 0) return;
    if (this.ort > 21) { this.rahat = 0; if (++this.birikim > 70 && this.basamak < 5) this.gecis(1); } else { this.birikim = Math.max(0, this.birikim - 2); if (this.ort < 14 && this.basamak > 0) { if (++this.rahat > 1500) this.gecis(-1); } else if (this.ort > 17.5) this.rahat = 0; }
  }
  private gecis(y: number) {
    this.basamak += y; this.birikim = this.rahat = 0; this.yasak = 120; const b = this.basamak, k = this.k, a = this.asil;
    this.S.yansima = b < 1; const c = b >= 3 ? 0.6 : b >= 2 ? 0.8 : 1; k.agac.yakin = a.agac.yakin * c; k.agac.orta = a.agac.orta * c; k.agac.uzak = a.agac.uzak * (b >= 2 ? 0.7 : 1); k.r0 = a.r0 * c; k.r1 = a.r1 * (b >= 3 ? 0.75 : 1); this.S.golgeSeyrek = b >= 2;
    const tam = Math.min(a.oran, window.devicePixelRatio || 1), oran = Math.max(Math.min(1, tam), tam * (b >= 5 ? 0.75 : b >= 4 ? 0.87 : 1)); /* oran 1 ekranda (büyük monitör) çözünürlük hiç düşmez: düşerse ince parçalar kırılır */ if (Math.abs(this.S.r.getPixelRatio() - oran) > 0.01) { this.S.r.setPixelRatio(oran); this.S.boyut(); }
  }
}

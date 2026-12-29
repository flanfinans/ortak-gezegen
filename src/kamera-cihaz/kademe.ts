/**
 * Telefon ısınır ya da yavaşlarsa takibin kendini hafifletmesi. Sıcaklığı tarayıcı söylemez; belirtisi kare hızının düşmesi, algılamanın
 * uzaması ve kodlayıcının "işlemci yetmiyor" demesidir. 0: tam takip · 1: seyrek algılama · 2: algılama durur, atış yerinin
 * çevresindeki geniş kadraj gider · 3: kameranın kendi görüntüsü olduğu gibi gider (en hafif yol). Yayın hiçbir kademede kesilmez.
 */
export type Yuk = 0 | 1 | 2 | 3;
export type Olcum = { /** ms */ t: number; /** gerçek ve istenen kare hızı */ fps: number; istenen: number; /** bir algılamanın süresi (ms); yoksa 0 */ algi: number; /** kodlayıcı işlemci yüzünden kaliteyi düşürüyor */ cpu: boolean };
export class Kademe {
  yuk: Yuk = 0; private kotu = -1; private iyi = -1; private bekleme = 60_000; private indi = -Infinity;
  olc(o: Olcum): Yuk {
    const zor = o.fps < o.istenen * 0.65 || o.cpu || o.algi > (this.yuk ? 220 : 120);
    if (zor) {
      this.iyi = -1; if (this.kotu < 0) this.kotu = o.t;
      if (o.t - this.kotu >= 4_000 && this.yuk < 3) { // yeni çıkılmış kademede yine zorlandıysa bir dahaki deneme daha geç
        if (o.t - this.indi < 120_000) this.bekleme = Math.min(this.bekleme * 2, 600_000); this.yuk = (this.yuk + 1) as Yuk; this.kotu = -1;
      }
    } else {
      this.kotu = -1; if (this.iyi < 0) this.iyi = o.t;
      if (this.yuk > 0 && o.t - this.iyi >= this.bekleme) { this.yuk = (this.yuk - 1) as Yuk; this.indi = o.t; this.iyi = -1; }
    }
    return this.yuk;
  }
}
/** Kademeye göre algılama aralığı (ms): her karede değil, saniyede 4–5 kez. Sırası olmayan oyuncuda hiç algılanmaz */
export const algiAraligi = (yuk: Yuk, sirada: boolean) => (yuk >= 2 || !sirada ? Infinity : yuk ? 500 : 220);

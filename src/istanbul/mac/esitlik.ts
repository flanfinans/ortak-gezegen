import { digerNo, macHesapla, type MacOlayi, type No } from '../../ortak/istanbul/mac';

/** Deneme düğmesi "Özel leg": maçı kurala uyan atışlarla leg numaralı (0'dan) legin başına getirir. Geçildiyse null. */
export function legeGetir(l: readonly MacOlayi[], leg: number): MacOlayi[] | null {
  let d = macHesapla(l); if (!d.basladi || d.kazanan || d.oyunlar.length - 1 >= leg) return null; const y = [...l], ekle = (o: MacOlayi) => { y.push(o); d = macHesapla(y); };
  if (d.bekleyen) ekle({ tur: 'oyun-bitti', zaman: Date.now(), oyuncu: d.bekleyen.oyuncu, ok: 3 });
  while (d.oyunlar.length - 1 < leg && !d.kazanan) {
    const no = d.oyunlar.length, kaz: No = d.skor[1] <= d.skor[2] ? 1 : 2, yen = digerNo(kaz);
    while (d.oyunlar.length === no && !d.kazanan) { const k = d.kalan[d.sira], p = d.sira === yen ? (k > 100 ? 41 : 0) : k <= 40 ? k : Math.min(60, k - 40); ekle({ tur: 'atis', zaman: Date.now(), oyuncu: d.sira, puan: p }); if (d.bekleyen) ekle({ tur: 'oyun-bitti', zaman: Date.now(), oyuncu: d.bekleyen.oyuncu, ok: 3 }); if (d.oyunlar[no - 1].turlar.length > 90) return null; }
  }
  return y;
}

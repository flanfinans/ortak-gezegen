import { digerNo, macHesapla, type MacOlayi, type No } from '../../ortak/istanbul/mac';

/**
 * Deneme düğmesi "Maç içi düello": maçı kurala uyan ilk eşitliğe (3-3, geçildiyse 4-4) getirir, teklifi maçın kendi akışı açar.
 * Eşitlik artık mümkün değilse null.
 */
export function esitligeGetir(l: readonly MacOlayi[]): MacOlayi[] | null {
  let d = macHesapla(l); if (!d.basladi || d.kazanan) return null; const y = [...l], hedef = [3, 4].find((h) => d.skor[1] <= h && d.skor[2] <= h && !(d.skor[1] === h && d.skor[2] === h)); if (!hedef) return null;
  const ekle = (o: MacOlayi) => { y.push(o); d = macHesapla(y); };
  if (d.bekleyen) ekle({ tur: 'oyun-bitti', zaman: Date.now(), oyuncu: d.bekleyen.oyuncu, ok: 3 });
  while (d.skor[1] < hedef || d.skor[2] < hedef) {
    const no = d.oyunlar.length, kaz: No = d.skor[1] < hedef && (d.skor[1] <= d.skor[2] || d.skor[2] >= hedef) ? 1 : 2, yen = digerNo(kaz); if (d.skor[1] > hedef || d.skor[2] > hedef) return null;
    while (d.oyunlar.length === no && !d.kazanan) { const k = d.kalan[d.sira], p = d.sira === yen ? (k > 100 ? 41 : 0) : k <= 40 ? k : Math.min(60, k - 40); ekle({ tur: 'atis', zaman: Date.now(), oyuncu: d.sira, puan: p }); if (d.bekleyen) ekle({ tur: 'oyun-bitti', zaman: Date.now(), oyuncu: d.bekleyen.oyuncu, ok: 3 }); if (d.oyunlar[no - 1].turlar.length > 90) return null; }
  }
  return y;
}

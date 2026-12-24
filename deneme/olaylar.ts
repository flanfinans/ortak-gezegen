/** Denemenin uydurma olayları ve havası: hepsinde "örnek" yazar, gerçek haber değildir. */
import type { HavaDTO, HavaSaat } from '../src/ortak/istanbul/hava';
import type { SehirOlayi } from '../src/ortak/istanbul/kurallar';
export const ORNEK_OLAYLAR: Omit<SehirOlayi, 'id' | 'zaman' | 'kaynak'>[] = [
  { boy: 'buyuk', tur: 'tanker', baslik: 'Örnek: Arızalanan gemi Boğaz’da römorkör bekledi', semtler: ['kurucesme', 'arnavutkoy-besiktas', 'bebek', 'cengelkoy', 'kandilli'], yuzde: 130 },
  { boy: 'kucuk', tur: 'konser', baslik: 'Örnek: Harbiye konser gecesine hazır', semtler: ['harbiye', 'nisantasi', 'macka'], yuzde: 130 },
  { boy: 'buyuk', tur: 'kopru', baslik: 'Örnek: 15 Temmuz Şehitler Köprüsü trafiğe kapandı', semtler: ['ortakoy', 'balmumcu', 'beylerbeyi'], yuzde: 60, yer: '15-temmuz-koprusu' },
  { boy: 'kucuk', tur: 'elektrik', baslik: 'Örnek: Beyoğlu’nda elektrik kesintisi', semtler: ['cihangir', 'galata'], yuzde: 75 },
  { boy: 'kucuk', tur: 'trafik', baslik: 'Örnek: Beşiktaş’ta trafik kilitlendi', semtler: ['besiktas-carsi', 'yildiz'], yuzde: 80 },
  { boy: 'buyuk', tur: 'festival', baslik: 'Örnek: Kadıköy festival yeri', semtler: ['kadikoy-carsi', 'moda', 'yeldegirmeni'], yuzde: 160 },
];
/** Güne yayılmış örnek hava: parçalı bulut, öğleden sonra hafif yağmur */
export function ornekHava(an: number): HavaDTO {
  const b = Math.floor(an / 3.6e6) - 3, saatler: HavaSaat[] = Array.from({ length: 30 }, (_, i) => { const u = (b + i) % 24, y = u > 13 && u < 17; return { t: (b + i) * 3.6e6, bulut: y ? 90 : 45, yagmur: y ? 0.6 : 0, kar: 0, yerdeKar: 0, gorus: 16000, ruzgar: 18, yon: 30, derece: 9 }; });
  return { kaynak: 'örnek veri', alinma: an, saatler };
}

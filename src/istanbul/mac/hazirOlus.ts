/** "Başlat"tan sonraki hazırlığın saf kuralları: satırda ne görünür, takılı kamera ne zaman tanıtılır. Ekran: HazirlikSatiri.tsx, işler: yerelKamera.ts */
import { KAM, type KamDurum, type SesBen } from '../../ortak/istanbul/kamera';
import type { Taraf } from '../../ortak/istanbul/kurallar';
import type { KamYerel } from '../../ortak/kopruTipleri';

export type HazirMadde = { ad: string; hal: 'tamam' | 'bekliyor' | 'yok'; /** olmuyorsa nedeni */ not?: string };
export const HS = { /** hepsi hazırken bu kadar görünür */ tamam: 2_500, /** bu süreden sonra yalnız olmayanlar kalır */ uzun: 22_000, /** olmayanların uyarısı */ uyari: 12_000 };
/** Şu an gösterilecek maddeler; boşsa satır yoktur. t: satır açılalı (ms) · hazir: hepsi hazır olalı (ms) ya da null */
export function gorunen(l: readonly HazirMadde[], t: number, hazir: number | null): HazirMadde[] {
  if (!l.length || (hazir !== null && hazir > HS.tamam)) return []; if (t < HS.uzun) return [...l]; return t < HS.uzun + HS.uyari ? l.filter((x) => x.hal !== 'tamam') : [];
}

export const YK = { /** ilk yarım dakika · sonrası */ sik: 1_000, seyrek: 3_000, sikSure: 30_000, /** aynı maçta tanıtma denemeleri */ ara: 10_000, enCok: 4 };
/** Sıradaki iş: kod alınacak mı. Saf kural, sınanır */
export function tanitGerek(d: KamYerel, n: number, son: number, t: number): 'oyuncu' | 'tahta' | null { return !d.gerek || n >= YK.enCok || t - son < YK.ara ? null : d.gerek === 'ilk' ? 'oyuncu' : 'tahta'; }
/** Hazırlık satırının kamera ve yayın maddeleri. geliyor: bu oyuncunun görüntüsü yayından geri geliyor (yayın gerçekten çalışıyor) */
export function kameraMaddeleri(ben: Taraf, y: KamYerel | null, k: { d: KamDurum; simdi: number } | null, geliyor: boolean): HazirMadde[] {
  const kayit = k?.d.l.filter((x) => x.kim === ben) ?? [], acik = kayit.some((x) => k!.simdi - x.son < KAM.sessiz), yerel = y?.l ?? [], dolu = (k?.d.kul ?? 0) >= KAM.dur;
  const kamera: HazirMadde = { ad: 'Kamera', hal: 'bekliyor' };
  if (geliyor || yerel.some((x) => x.kamera === 'acik')) kamera.hal = 'tamam';
  else if (y?.engel === 'izin' || yerel.some((x) => x.kamera === 'izin')) Object.assign(kamera, { hal: 'yok', not: 'izin verilmemiş' });
  else if (yerel.some((x) => x.kamera === 'yok') && !acik) Object.assign(kamera, { hal: 'yok', not: 'takılı değil' });
  else if (y?.engel && !yerel.length && !acik) Object.assign(kamera, { hal: 'yok', not: kayit.length ? 'telefonda kamera sayfasını aç' : y.engel === 'hata' ? 'açılamadı' : 'yok' });
  else if (k && !y && !acik) Object.assign(kamera, { hal: 'yok', not: kayit.length ? 'telefonda kamera sayfasını aç' : 'eklenmemiş' });
  if (kamera.hal === 'yok') return [kamera]; return [kamera, geliyor ? { ad: 'Yayın', hal: 'tamam' } : dolu ? { ad: 'Yayın', hal: 'yok', not: 'aylık sınır doldu' } : { ad: 'Yayın', hal: 'bekliyor' }];
}
/** Hazırlık satırının ses maddesi. ses: sunucunun bildiği hal; null iken yayın servisine ulaşılamadı */
export function sesMaddesi(ben: Taraf, y: KamYerel | null, k: { d: KamDurum; simdi: number } | null, ses: SesBen | null): HazirMadde {
  const yerel = y?.l ?? [], acik = k?.d.l.some((x) => x.kim === ben && k.simdi - x.son < KAM.sessiz);
  if (ses?.var || ses?.kapali) return { ad: 'Ses', hal: 'tamam' }; if (yerel.some((x) => x.ses === 'izin') && !ses?.cihaz) return { ad: 'Ses', hal: 'yok', not: 'mikrofon izni verilmemiş' };
  if (ses?.cihaz) return { ad: 'Ses', hal: 'bekliyor' }; if (yerel.length ? yerel.every((x) => x.ses === 'yok') : !!y?.engel) return { ad: 'Ses', hal: 'yok', not: 'mikrofon yok' };
  return k && !y && !acik ? { ad: 'Ses', hal: 'yok', not: 'telefonda kamera sayfasını aç' } : { ad: 'Ses', hal: 'bekliyor' };
}

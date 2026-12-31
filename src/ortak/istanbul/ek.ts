/**
 * Canlı maça bağlı olmayan ortak işler: maçın sohbeti, bitiren okun sonradan düzeltilmesi, kimin neyi değiştirdiği.
 * Panele yeni işlem eklemeden çalışsın diye hepsi 'canli-yaz' yolundan gider (panel içeriğe bakmaz); cevabı istanbul-4.sql verir.
 * Deneme sunucusu deneme/ek.ts ile aynı cevapları üretir.
 */
import { enAzOk, yaklasikLegler, type Dokum } from './dokum';
import type { Taraf } from './kurallar';
import type { KamDurum, KamIsleri } from './kamera';
import type { OtoDeneme, OtoDurum, OtoIsleri } from './oto';
/** no: mesajın sırası · l: yazıldığı andaki leg skoru [Ferhat, Volkan]; bilinmiyorsa null */
export type SohbetMesaji = { no: number; ad: string; t: Taraf; y: string; an: number; l: [number, number] | null };
export type DegisiklikTuru = 'mac-sil' | 'mac-geri' | 'mac-skor' | 'mac-ekle' | 'seri-odendi' | 'seri-deger' | 'ok-duzelt' | 'mesaj-sil' | 'eski-ekle' | 'eski-sil' | 'eski-odendi';
/** b: ilgili maçın başlangıcı (ms), yoksa null */
export type Degisiklik = { id: number; an: number; kim: Taraf | null; tur: DegisiklikTuru; b: number | null; eski: Record<string, unknown> | null; yeni: Record<string, unknown> | null };
export type EkIs =
  /** b: maçın başlangıcı (ms) · son: elindeki son mesaj; yalnız yenileri gelir */
  | { t: 'sohbet'; b: number; son?: number } | { t: 'sohbet-sil'; no: number } | /** hangi maçta kaç mesaj var */ { t: 'sohbet-maclar' }
  /** bitmiş maçta o. leg'i (0'dan) bitiren ok */
  | { t: 'ok-duzelt'; b: number; o: number; ok: 1 | 2 | 3 } | { t: 'degisiklikler' }
  /** yarıda biten, skoru saklanan maçlar · karşı tarafın kaydetmeden bitirdiği maçı yine de kaydet (istanbul-9.sql) */ | YarimIs
  /** Autodarts bağlantısı (istanbul-5.sql) */ | OtoIsleri | /** canlı kamera (istanbul-8.sql) */ KamIsleri;
/** Set tamamlanmadan bitirilen, skoru saklanan maç. Galibi yoktur; para, akçe, ödül ve seri bunu görmez. b, z: başlangıç ve bitiş (ms) · skor: [Ferhat, Volkan] leg · kim: maçı bitiren · yazan: skoru kaydettiren */
export type YarimMac = { b: number; z: number; skor: [number, number]; kim: Taraf; yazan: Taraf };
export type YarimIs = { t: 'yarim' } | { t: 'yarim-kaydet'; /** canlı maçın sırası */ id: number };
export type EkNeden = 'gecersiz' | 'yok' | 'ok' | 'ozel' | 'dolu' | 'yetki' | 'sure' | 'mesgul' | 'odul';
export const EK_METNI: Record<EkNeden, string> = { gecersiz: 'İstek geçersiz.', yok: 'Kayıt bulunamadı.', ok: 'Bu puan o kadar az okla bitmez.', ozel: 'Bu turda üç ok da atıldı; değiştirilemez.', dolu: 'Kamera listesi dolu. Kullanmadığın bir cihazı çıkar.', yetki: 'Bunu yalnız karşı taraf yapabilir.', sure: '24 saat geçti, artık değiştirilemez.', mesgul: 'Set şu an kaydediliyor. Birkaç saniye sonra yeniden dene.', odul: 'Bu setin ödülü kullanılmış ya da seri ödenmiş; oyuncular artık değiştirilemez.' };
export type EkCevap = { simdi: number; ek: true; ok: boolean; neden?: EkNeden; /** sohbet: yeni mesajlar, sonra silinenlerin sırası */ l?: SohbetMesaji[]; sil?: number[]; maclar?: { b: number; n: number }[]; degisiklikler?: Degisiklik[]; yarim?: YarimMac[]; oto?: OtoDurum; /** "Oyuncuları değiştir": dart kaydı da çevrilen maçın başlangıcı (yalnız deneme sunucusu) */ cevir?: number; deneme?: OtoDeneme; kam?: KamDurum; /** yeni bağlantının anahtarı: yalnız bir kez, kurana gösterilir */ kod?: string };
export const EK = { /** bir cevapta en çok */ mesaj: 400, silinen: 100, degisiklik: 60, maclar: 500 };
export const EK_TURLERI: EkIs['t'][] = ['sohbet', 'sohbet-sil', 'sohbet-maclar', 'ok-duzelt', 'degisiklikler'];
/** Eldeki mesajlara yenileri ekler, silinenleri çıkarır */
export function sohbetKat(eski: readonly SohbetMesaji[], yeni: readonly SohbetMesaji[], sil: readonly number[] = []): SohbetMesaji[] {
  const m = new Map(eski.map((x) => [x.no, x])); for (const x of yeni) m.set(x.no, { ...m.get(x.no), ...x, l: x.l ?? m.get(x.no)?.l ?? null }); for (const n of sil) m.delete(n);
  return [...m.values()].sort((a, b) => a.no - b.no);
}
/** "Oyuncuları değiştir" kaydedilmiş sete uygulanınca: skor, leg'leri alanlar ve dökümde leg'lere başlayanlar öbür kişiye geçer */
export const kayitCevir = <T extends { skor1: number; skor2: number; oyunlar: (1 | 2)[]; kazanan: string; kaybeden: string }>(m: T): T => ({ ...m, skor1: m.skor2, skor2: m.skor1, oyunlar: m.oyunlar.map((n) => (3 - n) as 1 | 2), kazanan: m.kaybeden, kaybeden: m.kazanan });
export const dokumCevir = (v: Dokum): Dokum => ({ ...v, l: v.l.map(([b, ...x]) => [3 - b, ...x] as Dokum['l'][number]) });
/** Bitmiş maçın dökümünde o. leg'i bitiren oku değiştirir; olmuyorsa neden. Kazanan, set skoru ve para değişmez */
export function okDuzelt(v: Dokum, o: number, ok: number): Dokum | EkNeden {
  if (!Number.isInteger(o) || ![1, 2, 3].includes(ok)) return 'gecersiz'; const l = v.l?.[o]; if (!Array.isArray(l) || l.length < 3) return 'yok';
  if (ok < enAzOk(l[l.length - 1])) return 'ok'; if (ok < 3 && v.x?.some((x) => x[0] === o && x[1] === l.length - 3)) return 'ozel';
  const y = yaklasikLegler(v).filter((n) => n !== o), { y: _y, ...d } = v; return { ...d, l: v.l.map((q, i) => (i === o ? [q[0], ok, ...q.slice(2)] : q)), ...(y.length ? { y } : {}) };
}

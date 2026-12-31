/** Eklentinin parçaları arasında gidip gelenler */
import type { OtoKare, OtoNeden } from '../src/ortak/istanbul/autodarts';
export const OLAY = 'istanbul-dart-skor';
/** Sayfada görülenlerin özeti: yalnız sayılar ve alan adları */
export type Gorulen = { soket: number; haber: number; kanal: Record<string, number>; alan: string[] };
export type Istek =
  | /** sayfa açıldı: varsa saklanan maç hali istenir */ { t: 'basla' }
  | /** yeni skor · iz: sayfa yenilenirse kaldığı yerden sürsün diye */ { t: 'kare'; s: OtoKare; iz: unknown }
  | /** sayfadaki maç bizim değil; n yoksa öyle bir maç kalmadı */ { t: 'neden'; n: OtoNeden | null }
  | /** sayfadan çıkılıyor: yenileniyor da olabilir */ { t: 'gitti' }
  | /** eklentinin penceresinden */ { t: 'bagla'; kod: string } | { t: 'cikar' } | { t: 'hal' };
/** Arka parçadan sayfadakine */
export type Soru = { t: 'ver' } | { t: 'kayit' };
/** 'ver' sorusunun cevabı */
export type Verilen = { s: OtoKare | null; n?: OtoNeden | null };
/** Oyunun panelinden gelen tek istek: Autodarts sayfasını öne getir, kapalıysa aç. arkada: hiçbir şeyi öne getirme, kapalıysa arka planda aç */
export type DisIstek = { t: 'autodarts'; arkada?: boolean };
export type DisCevap = { acildi: boolean; /** arka planda açabilen sürüm: hiçbir şey öne gelmedi */ arkada?: boolean; /** sayfa kapalıydı, yeni sekme açıldı */ yeni?: boolean };
export type SonDurum = { an: number; /** skor ulaştı */ ok: boolean; neden?: 'anahtar' | 'kapali' | 'gecersiz' | 'ag' | 'sunucu'; bizim?: boolean | null; /** skor şu an öbür bilgisayardan alınıyor */ oteki?: boolean; /** oyunda "Deneme maçı" açık: botlu maçın skoru da yollanır */ deneme?: boolean; /** "bizim maçımız değil" cevapları oyunda silinmiş */ bos?: boolean };
export type Hal = { bagli: boolean; son: SonDurum | null; sayfa: boolean; kare: OtoKare | null; neden: OtoNeden | null };
export type Kayit = { surum: number; an: string; gorulen: Gorulen | null; durumlar: { an: number; d: unknown }[] };

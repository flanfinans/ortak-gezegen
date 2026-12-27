/** Eklentinin parçaları arasında gidip gelenler */
import type { OtoKare } from '../src/ortak/istanbul/autodarts';
export const OLAY = 'istanbul-dart-skor';
/** Sayfada görülenlerin özeti: yalnız sayılar ve alan adları */
export type Gorulen = { soket: number; haber: number; kanal: Record<string, number>; alan: string[] };
export type Istek =
  | /** sayfa açıldı: varsa saklanan maç hali istenir */ { t: 'basla' }
  | /** yeni skor · iz: sayfa yenilenirse kaldığı yerden sürsün diye */ { t: 'kare'; s: OtoKare; iz: unknown }
  | /** eklentinin penceresinden */ { t: 'bagla'; kod: string } | { t: 'cikar' } | { t: 'hal' };
/** Arka parçadan sayfadakine */
export type Soru = { t: 'ver' } | { t: 'kayit' };
export type SonDurum = { an: number; /** skor ulaştı */ ok: boolean; neden?: 'anahtar' | 'kapali' | 'gecersiz' | 'ag' | 'sunucu'; bizim?: boolean | null; /** skor şu an öbür bilgisayardan alınıyor */ oteki?: boolean };
export type Hal = { bagli: boolean; son: SonDurum | null; sayfa: boolean; kare: OtoKare | null };
export type Kayit = { surum: number; an: string; gorulen: Gorulen | null; durumlar: { an: number; d: unknown }[] };

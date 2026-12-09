/**
 * Köprü protokolü (modül ↔ ev sahibi panel) · sürüm 1. Ev sahibi tarafı da bu dosyayı kullanır (ev-sahibi/ klasörü).
 * Mesajların hepsi { kanal: 'ortak-gezegen', protokol: 1, tip, ... } biçimindedir.
 *
 * Ev sahibi → modül:  baslat { ev }  ·  durum { veri: DurumDTO }  ·  cevap { id, ok, veri | hata }
 * Modül → ev sahibi:  hazir { surum }  ·  hata { mesaj }  ·  istek { id, islem, veri }  ·  kapat
 */
import type { OrtakDurumTam } from './kose';
import type { DartDurumDTO } from './dart';

export const KOPRU_KANAL = 'ortak-gezegen';
export const KOPRU_PROTOKOL = 1;

/** Ev sahibinin modüle bir kez verdiği bilgiler */
export type EvBilgi = {
  kalite: 'dusuk' | 'orta' | 'yuksek';
  /** Kullanıcının ortak alandaki adı (ör. "Volkan") */
  ben: string;
  /** Ev sahibinin modül için sakladığı küçük değerler (yarım kalan dart maçı vb.) */
  yerel?: Record<string, string>;
  azHareket?: boolean;
};

/** "ortak_sahne" satırının özeti (kim, ne zaman değiştirdi) */
export type SahneBilgi = { anahtar: string; surum: number; degistiren: string | null; zaman: string };
/** "ortak_sahne_gecmis" kaydı */
export type SahneGecmis = { id: number; anahtar: string; islem: string; eski: unknown; yeni: unknown; eskiSurum: number | null; yeniSurum: number | null; degistiren: string | null; zaman: string };

/** Ev sahibinin gönderdiği ortak alan durumu */
export type DurumDTO = OrtakDurumTam & {
  /** "ortak_sahne" satırları: anahtar → değer (JSON nesnesi) */
  sahne?: { satirlar: Record<string, unknown>; bilgi: SahneBilgi[] } | null;
};

/** İzinli işlemler ve verileri (ev sahibi başka hiçbir işlemi kabul etmez) */
export type IslemVeri = {
  'yapi-ekle': { tur: string; renk: string; ad: string; aci: number; uzaklik: number };
  'yapi-sil': { id: string };
  telsiz: { metin: string };
  gece: { gece: boolean };
  tazele: Record<string, never>;
  'dart-durum': { surum?: string };
  'dart-oyuncu': { ad: string };
  /** Maç 5 oyuna ulaşınca kaydedilir. oyunUcreti: MAÇ DEĞERİ (TL); yalnızca maç yeni bir seri açıyorsa kullanılır (süren seride serinin değeri geçerlidir) */
  'dart-mac': { oyuncu1: string; oyuncu2: string; skor1: number; skor2: number; oyunlar: (1 | 2)[]; oyunUcreti: number; baslangic: string; bitis: string; planlananBitis: string | null };
  /** Eski (maç başına ödeme); seri sisteminde kullanılmaz */
  'dart-odendi': { id: string; odendi: boolean };
  /** Biten serinin "Ödendi" tiki (ödeme tarihi ve kim ortak alanda yazılır) */
  'dart-seri-odendi': { id: string; odendi: boolean };
  /** silindi: true siler, false geri alır (maç gerçekten silinmez; kim/ne zaman ortak alanda yazılır) */
  'dart-sil': { id: string; silindi: boolean };
  'sahne-degistir': { anahtar: string; deger: Record<string, unknown>; surum: number | null };
  'sahne-gecmis': { anahtar?: string };
  'sahne-geri-al': { gecmisId: number };
  'yerel-yaz': { anahtar: string; deger: string | null };
};
export type IslemCevap = {
  'yapi-ekle': unknown; 'yapi-sil': unknown; telsiz: unknown; gece: unknown; tazele: unknown;
  'dart-durum': DartDurumDTO | { surum: string; degismedi: true };
  'dart-oyuncu': unknown; 'dart-mac': unknown; 'dart-odendi': unknown; 'dart-seri-odendi': unknown; 'dart-sil': unknown;
  'sahne-degistir': SahneBilgi; 'sahne-gecmis': SahneGecmis[]; 'sahne-geri-al': SahneBilgi;
  'yerel-yaz': unknown;
};
export type Islem = keyof IslemVeri;
export const ISLEMLER: Islem[] = ['yapi-ekle', 'yapi-sil', 'telsiz', 'gece', 'tazele', 'dart-durum', 'dart-oyuncu', 'dart-mac', 'dart-odendi', 'dart-seri-odendi', 'dart-sil', 'sahne-degistir', 'sahne-gecmis', 'sahne-geri-al', 'yerel-yaz'];

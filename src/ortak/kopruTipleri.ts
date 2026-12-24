/**
 * Köprü protokolü (modül ↔ ev sahibi panel) · sürüm 1. Ev sahibi tarafı da bu dosyayı kullanır (ev-sahibi/ klasörü).
 * Mesajların hepsi { kanal: 'ortak-gezegen', protokol: 1, tip, ... } biçimindedir.
 *
 * Ev sahibi → modül:  baslat { ev }  ·  durum { veri: DurumDTO }  ·  cevap { id, ok, veri | hata }
 * Modül → ev sahibi:  hazir { surum }  ·  hata { mesaj }  ·  istek { id, islem, veri }  ·  kapat
 */
import type { HavaDTO } from './istanbul/hava';
import type { OrtakDurumTam } from './kose';
import type { DartDurumDTO } from './dart';
import type { Hamle, HamleTur, SehirOlayi, Taraf } from './istanbul/kurallar';
import type { Dokum } from './istanbul/dokum';
import type { Adlar, Sayi, Yayin } from './istanbul/izleyici';
import type { CanliCevap, CanliIs, CanliKip } from './istanbul/canli';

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
  /**
   * Ev sahibinin ek yetenekleri (protokol 1'e sonradan eklendi; eski ev sahibi hiç göndermez):
   * 'varlik' (büyük dosyaları modüle iletir; kopru-ev kendiliğinden bildirir) · 'istanbul' (panel sunucusu İstanbul işlemlerini yapabiliyor)
   * 'ekran' (tam ekran ve uyanık ekran; kopru-ev) · 'sokak' (Google Sokak Görünümü'nü ayrı pencerede açar; kopru-ev; oyun içinde açılan sürüm için 'sokak-gomulu' adı ayrıldı, şimdi yok) ·
   * 'izleyici' (panel sunucusu izleyici sayfasını sunuyor) · 'canli' (panel sunucusu ortak canlı maç işlemlerini yapabiliyor; yoksa maç tek ekrandan girilir) · 'deneme' (yerel deneme: örnek veri)
   */
  yetenekler?: string[];
};

/** "ortak_sahne" satırının özeti (kim, ne zaman değiştirdi) */
export type SahneBilgi = { anahtar: string; surum: number; degistiren: string | null; zaman: string };
/** "ortak_sahne_gecmis" kaydı */
export type SahneGecmis = { id: number; anahtar: string; islem: string; eski: unknown; yeni: unknown; eskiSurum: number | null; yeniSurum: number | null; degistiren: string | null; zaman: string };

/** Ev sahibinin gönderdiği ortak alan durumu */
export type DurumDTO = OrtakDurumTam & {
  /** "ortak_sahne" satırları: anahtar → değer (JSON nesnesi) */
  sahne?: { satirlar: Record<string, unknown>; bilgi: SahneBilgi[] } | null;
  /** Yalnız yerel deneme: deneme çubuğunun isteği (no artar) */
  deneme?: { no: number; ad: string };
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
  /** Yayın adresindeki sürümün varlık listesinde (varliklar.json) adı geçen dosya; ev sahibinin içinde biter, sunucuya gitmez */
  varlik: { ad: string };
  'istanbul-durum': { surum?: string };
  /** Sahiplik istemciden gelmez: sunucu kimin yazdığını (kim) ve zamanı kendisi atar, hamleyi kurallarla doğrular */
  'istanbul-hamle': { tur: HamleTur; hedef?: string; semt?: string; konan?: string; baslangic?: string; veri?: Dokum };
  /** Tam ekran ve ekranın uyumaması; ev sahibinin içinde biter. sor: yalnız durumu söyler */
  ekran: { tam?: boolean; uyanik?: boolean; sor?: boolean };
  /** Canlı maça izleyici daveti: kodu ve bağlantıyı sunucu üretir; yeni davet eskisini kapatır */
  'izleyici-davet': Record<string, never>;
  /** Canlı skoru izleyicilere yazar; yayin yoksa yalnız izleyici sayısını sorar. Sunucu yayını yeniden denetler */
  'izleyici-yay': { yayin?: Yayin };
  'izleyici-kapat': Record<string, never>;
  /** Son davetin bağlantısını paylaşır ya da panoya koyar; ev sahibinin içinde biter (modül metin veremez) */
  'izleyici-paylas': Record<string, never>;
  /** Google Sokak Görünümü: modül yalnız enlem ve boylam verir, sınırı ve bağlantıyı ev sahibi kurar */
  sokak: { enlem: number; boylam: number };
  /** Ortak canlı maç ('canli' yeteneği). Kim olduğunu sunucu oturumdan bilir. Açık maç varsa yenisi açılmaz, ona katılınır. ba: ilk oyuna başlayan, u: yeni seri için maç değeri */
  'canli-ac': { ba: 1 | 2; kip: CanliKip; u: number };
  /** surum aynıysa kısa cevap gelir. gor: bu cihaz maçta (yalnız izleyen ekran söylemez) */
  'canli-bak': { surum?: number; gor?: boolean };
  /** n: yazanın gördüğü olay sayısı, k: isteğin anahtarı (aynı istek ikinci kez gelirse yazılmaz) */
  'canli-yaz': { mac: number; n: number; k: string; o: CanliIs };
};
export type IslemCevap = {
  'yapi-ekle': unknown; 'yapi-sil': unknown; telsiz: unknown; gece: unknown; tazele: unknown;
  'dart-durum': DartDurumDTO | { surum: string; degismedi: true };
  'dart-oyuncu': unknown; 'dart-mac': unknown; 'dart-odendi': unknown; 'dart-seri-odendi': unknown; 'dart-sil': unknown;
  'sahne-degistir': SahneBilgi; 'sahne-gecmis': SahneGecmis[]; 'sahne-geri-al': SahneBilgi;
  'yerel-yaz': unknown;
  varlik: ArrayBuffer;
  'istanbul-durum': { surum: string; hamleler: Hamle[]; ben: Taraf; olaylar?: SehirOlayi[]; /** sunucunun saati (ms): ay sonu ve süreli etkiler iki tarafta aynı anda işler */ simdi?: number; /** gerçek hava (saatlik); yalnız görüntü, kurallara girmez */ hava?: HavaDTO | null } | { surum: string; degismedi: true };
  'istanbul-hamle': { id: number };
  ekran: { tam: boolean; uyanik: boolean };
  'izleyici-davet': { baglanti: string; kapanir: number };
  'izleyici-yay': { acik: true; sayi: Sayi; adlar: Adlar; kilit: boolean; kapanir: number } | { acik: false };
  'izleyici-kapat': unknown;
  'izleyici-paylas': { yol: 'paylasildi' | 'kopyalandi' | 'olmadi' };
  sokak: { acildi: boolean };
  'canli-ac': CanliCevap; 'canli-bak': CanliCevap; 'canli-yaz': CanliCevap;
};
export type Islem = keyof IslemVeri;
export const ISLEMLER: Islem[] = ['yapi-ekle', 'yapi-sil', 'telsiz', 'gece', 'tazele', 'dart-durum', 'dart-oyuncu', 'dart-mac', 'dart-odendi', 'dart-seri-odendi', 'dart-sil', 'sahne-degistir', 'sahne-gecmis', 'sahne-geri-al', 'yerel-yaz', 'varlik', 'istanbul-durum', 'istanbul-hamle', 'ekran', 'izleyici-davet', 'izleyici-yay', 'izleyici-kapat', 'izleyici-paylas', 'sokak', 'canli-ac', 'canli-bak', 'canli-yaz'];

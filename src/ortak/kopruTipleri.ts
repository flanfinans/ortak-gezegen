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
import type { EskiSonuc, Hamle, HamleTur, SehirOlayi, Taraf } from './istanbul/kurallar';
import type { Dokum } from './istanbul/dokum';
import type { Adlar, GorselAd, Izleyen, MesajEki, Sayi, Yayin, Plan } from './istanbul/izleyici';
import type { CanliCevap, CanliIs, CanliKip } from './istanbul/canli';
import type { KamCevap, KamSoru } from './istanbul/kamera';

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
   * 'izleyici' (panel sunucusu izleyici sayfasını sunuyor) · 'canli' (panel sunucusu ortak canlı maç işlemlerini yapabiliyor; yoksa maç tek ekrandan girilir) · 'ekran-oku' (skoru ekrandan okuma; kopru-ev, tarayıcı pencere paylaşabiliyorsa) · 'autodarts-ac' (Autodarts sayfasını yeni sekmede açar; kopru-ev) · 'kamera-ic' (bu cihazın kamerası oyunun içinde açılır; kopru-ev) · 'kamera-oto' (takılı kamera kendiliğinden tanıtılır; kopru-ev, bilgisayarda) · 'autodarts-getir' (önce bu bilgisayardaki eklentiye sorar: açık sekmeyi öne getirir, engellenen sekmeyi bildirir; kopru-ev) · 'deneme' (yerel deneme: örnek veri)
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
  /** Ev sahibi yanıtlar, sunucuya gitmez. bak: çalışan ve yayındaki sürüm · gec: yayındaki sürümle yeniden açar */
  'surum-bak': Record<string, never>; 'surum-gec': Record<string, never>;
  /** Yayın adresindeki sürümün varlık listesinde (varliklar.json) adı geçen dosya; ev sahibinin içinde biter, sunucuya gitmez */
  varlik: { ad: string };
  'istanbul-durum': { surum?: string };
  /** Sahiplik istemciden gelmez: sunucu kimin yazdığını (kim) ve zamanı kendisi atar, hamleyi kurallarla doğrular */
  'istanbul-hamle': { tur: HamleTur; hedef?: string; semt?: string; konan?: string; baslangic?: string; veri?: Dokum | EskiSonuc | { o: 0 | 1 } };
  /** Tam ekran ve ekranın uyumaması; ev sahibinin içinde biter. sor: yalnız durumu söyler */
  ekran: { tam?: boolean; uyanik?: boolean; sor?: boolean };
  /** Skoru ekrandan okuma; bütünüyle ev sahibinde biter (ev-sahibi/ekran-oku.ts), sunucuya gitmez. ac: pencere seçtirir · ref: oyunun bildiği skor (ara: elle giriş vardı) · kapat */
  'ekran-oku': { is: 'ac'; ref: OtoRef } | { is: 'ref'; ref: OtoRef; ara?: boolean } | { is: 'ayar' } | { is: 'kapat' } | { /** "Evet, aynı leg": ekrandaki leg sayısı bizimkinden farklı ama leg aynı */ is: 'leg' } | { /** davet açıkken dart tahtasının izleyicilere gitmesi */ is: 'tahta'; ac: boolean; resim: boolean };
  /** Canlı maça izleyici daveti: kodu ve bağlantıyı sunucu üretir; yeni davet eskisini kapatır */
  'izleyici-davet': Record<string, never>;
  /** Canlı skoru izleyicilere yazar; yayin yoksa yalnız izleyici sayısını sorar. Sunucu yayını yeniden denetler */
  'izleyici-yay': { yayin?: Yayin };
  'izleyici-kapat': Record<string, never>;
  /** n: o izleyiciyi sustur ya da sesini aç · null: bütün mesajlar */
  'izleyici-mesaj': { n: number | null; dur: boolean };
  /** Dart tahtasının izleyicilere gitmesini durdurur ya da açar (görüntüyü ev sahibi kendisi yollar, modülden geçmez) */
  'izleyici-tahta': { dur: boolean };
  /** Son davetin bağlantısını paylaşır ya da panoya koyar; ev sahibinin içinde biter (modül metin veremez) */
  'izleyici-paylas': Record<string, never>;
  /** Açık davete davetiye görseli (JPEG, base64) ve başlama saati (ms; 0: saatsiz) ekler */
  'izleyici-davetiye': { yatay?: string; dikey?: string; saat?: number };
  /** Davetiyenin kaynak görselleri: oyuncu fotoğrafları ve hazır görseller. veri null: siler */
  'davetiye-liste': Record<string, never>; 'davetiye-oku': { ad: GorselAd }; 'davetiye-yaz': { ad: GorselAd; veri: string | null };
  /** Dikey davetiyeyi telefona ya da bilgisayara indirir; ev sahibinin içinde biter */
  'davetiye-indir': { veri: string };
  /** ileri tarihli davetiye (istanbul-3.sql): saat ms · gorsel ikisini ayrı ayrı alır · basla: başlayan maçın davetine çevirir · beklet: bırakılan maçtan sonra davet açık kalır · paylas: ev sahibi son listedeki bağlantıyı kullanır */
  'plan-ekle': { saat: number; final: boolean }; 'plan-gorsel': { id: number; yatay?: string; dikey?: string }; 'plan-liste': Record<string, never>; 'plan-iptal': { id: number }; 'plan-basla': { id: number }; 'plan-beklet': Record<string, never>; 'plan-paylas': { id: number };
  /** Google Sokak Görünümü: modül yalnız enlem ve boylam verir, sınırı ve bağlantıyı ev sahibi kurar */
  sokak: { enlem: number; boylam: number };
  /** Autodarts sayfasını öne getirir ya da açar; adresi ev sahibi bilir. yalniz: yalnız eklentiye sorulur, sekme açılmaz · kart: false ise dokunuşun süresi geçtiyse panelin kendi düğmesi çıkmaz */
  'autodarts-ac': { yalniz?: 'eklenti'; kart?: boolean; /** hiçbir şeyi öne getirme: kapalıysa arka planda açılır (yalnız eklentiyle) */ arkada?: boolean };
  /** Ortak canlı maç ('canli' yeteneği). Kim olduğunu sunucu oturumdan bilir. Açık maç varsa yenisi açılmaz, ona katılınır. ba: ilk oyuna başlayan, u: yeni seri için maç değeri */
  'canli-ac': { ba: 1 | 2; kip: CanliKip; u: number };
  /** surum aynıysa kısa cevap gelir. gor: bu cihaz maçta (yalnız izleyen ekran söylemez) */
  'canli-bak': { surum?: number; gor?: boolean };
  /** n: yazanın gördüğü olay sayısı, k: isteğin anahtarı (aynı istek ikinci kez gelirse yazılmaz) */
  'canli-yaz': { mac: number; n: number; k: string; o: CanliIs };
  /** Canlı kameraları izleme ('kamera' yeteneği). b: 'kam-bilet' işinin verdiği izleme bileti; görüntü panelden geçmez, doğrudan yayın servisinden gelir */
  kamera: KamSoru & { b: string };
  /** Kamera sayfasını bu cihazda yeni sekmede açar. kod: 'kam-ekle' işinin tek kullanımlık kodu, yoksa tanıtılmış cihaz için açılır. Adresi ev sahibi bilir */
  'kamera-ac': { kod?: string; /** pencere büyümeden, takılı kamerayı kendisi seçip tanıtır ('kamera-oto' yeteneği) */ oto?: boolean };
  /** Bu bilgisayarın kameraları ('kamera-oto' yeteneği) */ 'kamera-durum': Record<string, never>;
};
/** gerek: takılı ama tanıtılmamış kamera var, 'kam-ekle' kodu isteniyor · engel: izin verilmemiş, takılı değil ya da açılamadı · l: bu bilgisayarda açık kamera sayfalarının hali */
export type KamYerel = { gerek: 'ilk' | 'ikinci' | null; engel: 'izin' | 'yok' | 'hata' | null; l: { kamera?: 'acik' | 'bekliyor' | 'yok' | 'izin'; yayin?: boolean; rol?: 'tahta' | 'oyuncu'; ses?: 'kapali' | 'acik' | 'sessiz' | 'bekliyor' | 'yedek' | 'yok' | 'izin' }[] };
export type IslemCevap = {
  'yapi-ekle': unknown; 'yapi-sil': unknown; telsiz: unknown; gece: unknown; tazele: unknown;
  'dart-durum': DartDurumDTO | { surum: string; degismedi: true };
  'dart-oyuncu': unknown; 'dart-mac': unknown; 'dart-odendi': unknown; 'dart-seri-odendi': unknown; 'dart-sil': unknown;
  'sahne-degistir': SahneBilgi; 'sahne-gecmis': SahneGecmis[]; 'sahne-geri-al': SahneBilgi;
  'yerel-yaz': unknown;
  'surum-bak': { calisan: string; /** yayın adresine ulaşılamadıysa null */ guncel: string | null; sabit: boolean; /** panelin kendi parçasının düzeni (PANEL_DUZENI) */ panel: number }; 'surum-gec': { yeni: boolean };
  varlik: ArrayBuffer;
  'istanbul-durum': { surum: string; hamleler: Hamle[]; ben: Taraf; /** veritabanı düzeni: 2 = istanbul-2.sql çalıştırılmış; yoksa 1 ve yeni hamle düğmeleri görünmez */ s?: number; olaylar?: SehirOlayi[]; /** sunucunun saati (ms): ay sonu ve süreli etkiler iki tarafta aynı anda işler */ simdi?: number; /** gerçek hava (saatlik); yalnız görüntü, kurallara girmez */ hava?: HavaDTO | null } | { surum: string; degismedi: true };
  'istanbul-hamle': { id: number };
  ekran: { tam: boolean; uyanik: boolean };
  'ekran-oku': { durum: 'kapali' | 'seciliyor' | 'calisiyor' };
  'izleyici-davet': { baglanti: string; kapanir: number; /** davetiye görseli eklenebilir (istanbul-2.sql) */ davetiye?: boolean };
  'izleyici-davetiye': unknown; 'davetiye-liste': { ad: GorselAd; an: number }[]; 'davetiye-oku': { veri: string | null }; 'davetiye-yaz': { ad: GorselAd; an: number }[]; 'davetiye-indir': { indi: boolean };
  'izleyici-yay': { acik: true; sayi: Sayi; /** 3. leg bitmeden seçmiş olanlar (istanbul-9.sql) */ bonus?: Sayi; adlar: Adlar; kilit: boolean; kapanir: number; /** davetin bağlı olduğu maçın başlangıcı; istanbul-2.sql yoksa bu ikisi gelmez */ b?: number | null; izleyen?: Izleyen; mesaj?: MesajEki; tahta?: { kapali: boolean; var: boolean; resim: boolean } } | { acik: false };
  'izleyici-kapat': unknown; 'izleyici-mesaj': unknown; 'izleyici-tahta': unknown;
  'izleyici-paylas': { yol: /** secenek: ev sahibi paylaşma menüsünü açtı */ 'secenek' | 'paylasildi' | 'kopyalandi' | 'olmadi' };
  'plan-ekle': Plan; 'plan-gorsel': boolean; 'plan-liste': Plan[]; 'plan-iptal': boolean; /** null: plan öbür panelde başladı ya da süren maç var */ 'plan-basla': { baglanti: string; kapanir: number; final: boolean } | null; 'plan-beklet': boolean; 'plan-paylas': { yol: /** secenek: ev sahibi paylaşma menüsünü açtı */ 'secenek' | 'paylasildi' | 'kopyalandi' | 'olmadi' };
  sokak: { acildi: boolean }; 'autodarts-ac': { acildi: boolean; /** bu bilgisayardaki eklenti yaptı */ eklenti?: boolean; /** arka planda açabilen eklenti: hiçbir şey öne gelmedi */ arkada?: boolean };
  'canli-ac': CanliCevap; 'canli-bak': CanliCevap; 'canli-yaz': CanliCevap; kamera: KamCevap; 'kamera-ac': { acildi: boolean }; 'kamera-durum': KamYerel;
};
/** Tahta görüntüsünün genel kapatma satırı: false ise izleyicilere hiç görüntü gitmez, düğmesi de görünmez */
export const TAHTA_YAYINI_ACIK = true;
export type Islem = keyof IslemVeri;
/** Panelin kendi parçasının (kopru-ev.ts ve sunucu işlemleri) düzeni. Oyun yeni bir panel işlemi isteyince bir artırılır; eski panelde ayarlar bunu söyler. 3: ileri tarihli davetiye · 4: Autodarts bağlantısı · 5: canlı kamera */
export const PANEL_DUZENI = 6;
export const ISLEMLER: Islem[] = ['surum-bak', 'surum-gec', 'yapi-ekle', 'yapi-sil', 'telsiz', 'gece', 'tazele', 'dart-durum', 'dart-oyuncu', 'dart-mac', 'dart-odendi', 'dart-seri-odendi', 'dart-sil', 'sahne-degistir', 'sahne-gecmis', 'sahne-geri-al', 'yerel-yaz', 'varlik', 'istanbul-durum', 'istanbul-hamle', 'ekran', 'ekran-oku', 'plan-ekle', 'plan-gorsel', 'plan-liste', 'plan-iptal', 'plan-basla', 'plan-beklet', 'plan-paylas', 'izleyici-davet', 'izleyici-yay', 'izleyici-kapat', 'izleyici-mesaj', 'izleyici-tahta', 'izleyici-paylas', 'izleyici-davetiye', 'davetiye-liste', 'davetiye-oku', 'davetiye-yaz', 'davetiye-indir', 'sokak', 'autodarts-ac', 'canli-ac', 'canli-bak', 'canli-yaz', 'kamera', 'kamera-ac', 'kamera-durum'];

// ---------------------------------------------------------------- otomatik skor kaynağı (ev → modül, tip 'ekran-olay')
/** 1 Ferhat, 2 Volkan */
export type OtoNo = 1 | 2;
/** Oyunun bildiği skor; diziler [Ferhat, Volkan]. onceki: süren oyundaki son turundan önceki kalan · oncekiOyun: biten son oyunun son turundan önceki hali */
export type OtoRef = { imza: string; kalan: [number, number]; oyun: [number, number]; sira: OtoNo; onceki: [number | null, number | null]; oncekiOyun: { oyuncu: OtoNo; kalan: [number, number] } | null; /** kaçıncı okla bittiği soruluyor */ bekleyen: boolean; bitti: boolean };
export type OtoOneri = { oyuncu: OtoNo; puan: number; bitti?: true };
/** Kaynağın emin olamadığı durum; oneri: onaylanırsa yazılacak turlar (yoksa yalnız elle girilir) */
export type OtoSoru = { kalan: [number, number]; oyun: [number, number] | null; oneri: OtoOneri[] | null; /** puanlar aynı ama ekranda sıra bu oyuncuda */ sira?: OtoNo; /** kalanlar aynı ama ekranda leg sayısı başka (oyun: ekrandaki sayı); evet denirse 'leg' istenir */ leg?: true; /** ekranın, süren turun başındaki hali: istenirse oyun buna getirilir */ ekran?: { kalan: [number, number]; sira: OtoNo }; /** ekranda bizden fazla görünen legler (eksi: az) */ eksik?: [number, number] };
export type OtoOlayIcerik =
  /** ok geldi: bu turda şu ana kadar (yalnız gösterim) */
  | { t: 'ok'; oyuncu: OtoNo; tur: number; ok: number | null; oklar: (string | null)[]; kalan: number }
  /** tur bitti (patlayan tur: puan 0, kalan aynı) */
  | { t: 'tur'; oyuncu: OtoNo; puan: number; kalan: number; oklar?: string[] }
  /** oyuncunun son turu sonradan düzeltildi; kalan: düzeltmeden sonra */
  | { t: 'duzelt'; oyuncu: OtoNo; puan: number; kalan: number }
  /** oyuncunun son turu geri alındı; kalan: o turdan önce */
  | { t: 'geri'; oyuncu: OtoNo; kalan: number }
  /** oyunu bitirdi; ok bilinmiyorsa null (sorulur) */
  | { t: 'oyun'; oyuncu: OtoNo; puan: number; ok: 1 | 2 | 3 | null }
  | { t: 'mac'; oyuncu: OtoNo }
  /** maç daha başlamadı, kaynakta ilk oyuna bu oyuncu başlıyor */
  | { t: 'baslayan'; oyuncu: OtoNo }
  | { t: 'koptu'; neden: 'kapandi' | 'okunmuyor' | 'kucuk' | 'vazgecti' } | { t: 'dondu' }
  | { t: 'soru'; soru: OtoSoru | null };
/** no: kaynağın verdiği artan sıra; aynı olay iki kez gelirse ikincisi atlanır */
export type OtoOlay = OtoOlayIcerik & { no: number };

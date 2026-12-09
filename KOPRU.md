# Köprü protokolü (modül ↔ ev sahibi panel) · sürüm 1

Ortak gezegen modülü, ev sahibi panelin açtığı **yalıtılmış bir çerçevede** çalışır ve dış dünyayla yalnızca
`postMessage` ile konuşur. Ev sahibi tarafı hazır yazılmıştır: [`ev-sahibi/kopru-ev.ts`](ev-sahibi/kopru-ev.ts) ve
[`ev-sahibi/cerceve.ts`](ev-sahibi/cerceve.ts) (yükleyici sayfa).
Her panel bu dosyayı kendi koduna kopyalar ve yalnızca `islem` işlevini kendi sunucusuna/ortak alana bağlar.

## Yalıtım (neden güvenli)

- Çerçeve `sandbox="allow-scripts"` ile açılır, **`allow-same-origin` yok**: modül ayrı, boş bir kökende çalışır. Panelin
  çerezlerine, sayfasına (DOM), API'sine, `localStorage`'ına erişemez; panelin adresine istek atsa bile oturum çerezi gitmez.
- Modülün dosyaları (`ana.js`, `ana.css`) ev sahibi tarafından indirilir ve çerçeveye verilir. İki yol sırayla denenir:
  1. **Yükleyici sayfa** (önerilen): panel kendi adresinden `cerceve.ts`'deki `CERCEVE_HTML`'i `CERCEVE_BASLIKLARI` ile sunar
     (ör. `/ortak-gezegen-cerceve`; başlıklar `sandbox allow-scripts`, `frame-ancestors 'self'`, `X-Frame-Options: SAMEORIGIN`;
     panelin genel `X-Frame-Options: DENY` başlığı bu yola uygulanmamalı) ve `ortakGezegenAc`'a `cerceveSayfasi` olarak verir.
     Sayfa kodu `{ tip: 'kod', js, css }` mesajıyla alır. **Neden:** Mac'te Dock'a eklenen Safari web uygulamaları kapsam
     dışı gezintiyi açmaz; `srcdoc` (about:srcdoc) orada yüklenmez, betik hiç çalışmaz. Panelin kendi adresi kapsam içindedir.
  2. **srcdoc**: dosyalar çerçeveye satır içi gömülür (yükleyici sayfa yoksa ya da 8 sn içinde betiği başlamazsa).

  Çerçevenin
  güvenlik politikası `connect-src 'none'` (ve dış kaynak yok): modül **hiçbir adrese istek atamaz**.
- Modüle giden tek veri ortak alanın durumudur (yapılar, telsiz, gece, dart lideri, sahne ayarları). Modülün istekleri
  yalnızca aşağıdaki **izinli işlemlerdir**; ev sahibi her isteği süzer (izin listesi, en fazla 64 KB düz nesne) ve alanları
  tek tek seçerek kendi sunucusuna iletir. Sunucu da ayrıca doğrular.
- Modülde anahtar, şifre ya da kişisel veri yoktur ve olamaz: depo herkese açıktır.

## Mesajlar

Hepsi `{ kanal: 'ortak-gezegen', protokol: 1, tip, ... }`. Ev sahibi yalnızca kendi çerçevesinden (`e.source`) gelenleri,
modül yalnızca `window.parent`'tan gelenleri dikkate alır.

| Yön | tip | Alanlar |
|---|---|---|
| ev → modül | `baslat` | `ev: { kalite: 'dusuk'\|'orta'\|'yuksek', ben: 'Volkan', yerel?: {…}, azHareket? }` |
| ev → modül | `durum` | `veri: DurumDTO` (her değişiklikte; aşağıda) |
| ev → yükleyici | `kod` | `js, css` — yalnızca yükleyici sayfa yolunda, `yuklendi` gelince |
| ev → modül | `cevap` | `id, ok, veri` ya da `id, ok: false, hata` |
| çerçeve → ev | `yuklendi` | — çerçevenin betiği çalışmaya başladı (modülden önce çalışan küçük öncü betik gönderir; ev sahibi sahnenin kurulması için 90 sn bekler) |
| modül → ev | `hazir` | `surum` — modül çalışıyor (ev sahibi bu sürümü "son çalışan" diye hatırlar) |
| modül → ev | `hata` | `mesaj` — `hazir`dan önce gelirse ev sahibi sıradaki sürüme geçer |
| modül → ev | `istek` | `id, islem, veri` |
| modül → ev | `kapat` | "Dünyaya dön": ev sahibi katmanı kapatır |

### DurumDTO

```ts
{
  surum: string,
  yapilar: { id, tur, renk, ad, aci, uzaklik, kim, benim, zaman }[],
  mesajlar: { id, metin, kim, benim, zaman }[],          // telsiz, eskiden yeniye
  gece?: boolean,                                        // kişinin kendi seçimi
  dartLider?: { ad, galibiyet } | null,
  ortakAlan?: { acik, eksik?, tasima? },
  sahne?: { satirlar: { [anahtar]: object }, bilgi: { anahtar, surum, degistiren, zaman }[] } | null,
}
```

### İzinli işlemler (`istek.islem`)

| islem | veri | Ev sahibinin yaptığı (ortak alanda) |
|---|---|---|
| `yapi-ekle` | `tur, renk, ad, aci, uzaklik` | `ortak_yapilar`'a ekle |
| `yapi-sil` | `id` | `ortak_yapilar`'dan sil (yalnızca kendi yapısı) |
| `telsiz` | `metin` | `ortak_telsiz`'e ekle |
| `gece` | `gece` | `ortak_tercihler` (kişiye özel) |
| `tazele` | — | durumu hemen yeniden oku ve gönder |
| `dart-durum` | `surum?` | oyuncular + maçlar + seriler (`DartDurumDTO`; `seriler`: `ortak_dart_seriler`, tablo yoksa `null` + `seriHata`) ya da `{ surum, degismedi: true }` |
| `dart-oyuncu` | `ad` | `ortak_dart_oyuncular`'a ekle |
| `dart-mac` | `oyuncu1, oyuncu2, skor1, skor2, oyunlar, oyunUcreti, baslangic, bitis, planlananBitis` | `ortak_dart_maclar`'a ekle (`oyunUcreti` → `oyun_ucreti` = maç değeri; maçın serisini veritabanı seçer) |
| `dart-odendi` | `id, odendi` | eski: maçın `odendi` alanı (seri sisteminde kullanılmaz) |
| `dart-seri-odendi` | `id, odendi` | biten serinin `odendi` alanı (`ortak_dart_seriler`; seri bitmemişse veritabanı reddeder) |
| `dart-sil` | `id, silindi` | maçın `silindi` alanı (true: sil, false: geri al; kim/ne zaman veritabanı yazar) |
| `sahne-degistir` | `anahtar, deger, surum` | `ortak_sahne`: `surum` gördüğün sürüm (arada değiştiyse 409), yeni anahtar için `null` |
| `sahne-gecmis` | `anahtar?` | `ortak_sahne_gecmis` son 60 kayıt: `{ id, anahtar, islem, eski, yeni, eskiSurum, yeniSurum, degistiren, zaman }` |
| `sahne-geri-al` | `gecmisId` | `rpc/ortak_sahne_geri_al` |
| `yerel-yaz` | `anahtar, deger` | ev sahibi kendi tarayıcı belleğinde saklar (yarım kalan dart maçı, gece seçimi) |

Başarısız işlemde `cevap.hata` kullanıcıya gösterilecek kısa bir Türkçe metindir.

## Sürüm seçimi ve geri dönüş

1. Panelin sunucusu sürüm sabitlediyse yalnızca o açılır.
2. Değilse `kanal.json`'daki `guncel` → bu tarayıcıda en son çalışan → `gecmis` sırasıyla denenir.
3. Bekleme iki aşamalıdır: çerçeve 15 sn içinde `yuklendi` demeli; sonra sahnenin kurulması için 90 sn beklenir (telefon,
   Safari gibi yavaş ortamlar). Bu sürelerde `hazir` gelmezse ya da ondan önce `hata` gelirse çerçeve kaldırılır, sıradakine
   geçilir. Öncü betik, modül ayağa kalkmadan oluşan hataları da (ör. tarayıcının tanımadığı sözdizimi) `hata` olarak bildirir;
   ekranda gerçek neden görünür.

## Ev sahibi kullanımı (özet)

```ts
const ev = ortakGezegenAc({
  adres: 'https://flanfinans.github.io/ortak-gezegen/', sabitSurum: null, kap: katmanDivi,
  ev: { kalite: 'orta', ben: 'Ferhat' },
  yerelOku: () => JSON.parse(localStorage.getItem('ortak-gezegen:yerel') ?? '{}'),
  yerelYaz: (k, v) => { /* localStorage'a yaz */ },
  islem: async (islem, veri) => { /* izinli işlemi kendi sunucuna / ortak alana ilet; sonucu döndür */ },
  kapat: () => { /* katmanı kapat, kamerayı kendi dünyana uçur */ },
  durum: (d, bilgi) => { /* 'yukleniyor' | 'hazir' | 'hata' göster */ },
});
ev.durumGonder(durum);   // ortak alan her değiştiğinde (Realtime ya da yoklama)
ev.birak();              // katman kapanınca
```

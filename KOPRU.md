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

`baslat` içindeki `ev.yetenekler?: string[]` protokol 1'e sonradan eklendi. **Eski ev sahibi hiç göndermez**: modül o zaman
İstanbul yerine "Panel güncellemesi gerekiyor" yazar; gezegen, dart ve telsiz aynen çalışır. Modül tarafı: `kopru.yetenek(ad)`.

| Yetenek | Kim bildirir | Anlamı |
|---|---|---|
| `varlik` | `kopru-ev.ts` kendiliğinden (güvenli bağlamda) | `varlik` işlemi çalışır |
| `istanbul` | panel (`ortakGezegenAc` → `ev.yetenekler`), yalnız sunucusu İstanbul tablosunu okuyabiliyorsa | `istanbul-durum`, `istanbul-hamle` çalışır |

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
| `varlik` | `ad` | **sunucuya gitmez**: ev sahibi köprüsü yayın adresindeki dosyayı `ArrayBuffer` olarak verir (aşağıda) |
| `istanbul-durum` | `surum?` | `{ surum, hamleler: Hamle[], ben: 'ferhat'\|'volkan', s: 1\|2 }` ya da `{ surum, degismedi: true }` (`ortak_istanbul_hamleler`) |
| `istanbul-hamle` | `tur, hedef?, semt?, konan?, baslangic?` | doğrular, `ortak_istanbul_hamleler`'e ekler; `{ id }` (aşağıda) |

Başarısız işlemde `cevap.hata` kullanıcıya gösterilecek kısa bir Türkçe metindir.

## Varlık yolu (`varlik`)

Büyük modeller, dokular ve bölge verileri `ana.js`'e gömülmez; gerektikçe istenir. Çerçevenin güvenlik politikası değişmez
(`connect-src 'none'`): dosyayı ev sahibi indirir.

- Dosyalar yayın adresinde içerik adresli durur: `<adres>v/<sha256>.bin`. Her sürümün `<adres>s/<sürüm>/varliklar.json`
  dosyası sabit listeyi verir: `{ "<ad>": { "h": "<sha256 hex>", "b": <bayt> } }`. İkisini `scripts/derle.mjs`, depodaki
  `varliklar/` klasöründen üretir; `scripts/yayinla.mjs` `v/`'yi yayın dalının köküne koyar (aynı özet yeniden kopyalanmaz).
- Modül yalnız bir **ad** gönderir (`^[a-z0-9][a-z0-9._-]{0,60}$`, listede olmalı). Adres addan kurulmaz; yalnız listedeki
  özetten. Yayın adresi dışına istek atılmaz (`redirect: 'error'`, `credentials: 'omit'`, no-referrer).
- Sınırlar: dosya ≤ 12 MB · liste ≤ 4000 ad ve ≤ 400 KB · oturum toplamı ≤ 400 MB · aynı anda ≤ 6 indirme.
- Bayt sayısı ve SHA-256 tutmazsa hata döner. Doğrulanan dosya Cache API'de (`ortak-gezegen-varlik`) saklanır; önbellekten
  gelen de yeniden doğrulanır. Cevap `ArrayBuffer`'ı devrederek (transfer) gönderir.
- Ev sahibinin `islem` işlevine `varlik` hiç gelmez.

## İstanbul (`istanbul-durum`, `istanbul-hamle`)

Kuralların tek kaynağı `src/ortak/istanbul/kurallar.ts`'dir. Sahiplik hiçbir yerde saklanmaz: dart maçları + hamle
kayıtlarından her cihazda yeniden hesaplanır. Panel sunucusunun yapacakları:

1. `kim`'i **kendi hesabından** belirler (istekten almaz); zamanı veritabanı yazar.
2. Maçları, serileri ve hamleleri **taze** okur; `ev-sahibi/istanbul_kurallar.py` → `hamle_dene` ile doğrular
   (yanında `oranlar.json` ve `semtler.json`; `istanbul_veri/` klasöründe de olabilir). Geçersizse 409 ve Türkçe neden.
3. `tur`: `semt`, `otel` (`hedef` = maç kimliği, `semt`) · `simge` (`hedef` = seri kimliği, `semt` = simge kimliği) ·
   `duello` (`semt` = istenen, `konan` = ortaya konan) · `duello-geri` · `ilk-oyun`, `mac-birakildi` (`baslangic` = maçın
   başlangıç anı; dart programı kendiliğinden gönderir).
4. `istanbul-durum` cevabındaki `Hamle`: `{ id, tur, kim: 'ferhat'|'volkan', zaman, hedef, semt, konan, baslangic }`.

5. `istanbul-durum` cevabına üç isteğe bağlı alan eklenebilir: `olaylar` (kayda geçmiş şehir olayları, kira etkisi bunlardan
   hesaplanır), `simdi` (sunucunun saati, ms; ay sonu ve süreli etkiler iki tarafta aynı anda işler), `hava` (saatlik hava, yalnız
   görüntü). Alanlar yoksa oyun eskisi gibi çalışır.
6. `tur: 'dokum'`: canlı maçın tur puanları (`veri`). İzleyici seçimleri (`veri.i`, `veri.a`) istekten **okunmaz**, sunucu kendi
   davet kaydından ekler.

7. **İkinci yayın (`yayin/istanbul-2.sql`).** `istanbul-durum` cevabındaki `s` veritabanının düzenidir: 2 ise yeni işler açılır, yoksa
   ya da 1 ise yeni düğmeler hiç görünmez. Yeni türler: `ev-sec` (`semt` = Ferhat'ın evi, `konan` = Volkan'ınki) · `al` (`semt`, `hedef` = kaç otel) ·
   `al-geri` (`hedef` = alımın kimliği, 10 dakika) · `big-fish` (`hedef` = maç, `semt`) · `eski-sonuc` (`veri`: `n` seri numarası, `f` ve `v` skor, `d` set değeri, `o` ödendi, `s?` süren seri) ·
   `eski-sonuc-sil` ve `eski-odendi` (`hedef` = kayıt). `semt`, `otel`, `duello*` artık yeni kayıt olarak kabul edilmez; eski kayıtlar okunur.

### Az veri (on birinci yayın, `yayin/istanbul-11.sql`)

Supabase'in ücretsiz planında aylık 5 GB indirme ve 1 GB kayıt vardır. Aynı şeyi yeniden yeniden okuyan bir panel bunu birkaç maç gecesinde bitirir. Kural: **değişmeyen hiçbir şey ikinci kez indirilmez.**

1. **Değişiklik imzası.** `ortak_istanbul_imza(p_hamle)` → `{ iz: "a.b.c.d" }`: dart kaydı · hamleler (olay ve hava dahil) · gezegen · telsiz. Aynı `iz` her `canli-bak` cevabında da gelir. Sunucu tabloları yalnız kendi parçası
   değişince okur, arada bellekten verir. Kendi yazdığı her şeyden sonra ve `istanbul-hamle` denetiminden önce imzayı yeniden sorar. `p_hamle` elindeki son hamlenin numarasıdır: dönen `eski` değişmediyse yalnız `id=gt.<numara>` okunur.
2. **Anlık kanal.** Supabase Realtime, özel kanal `istanbul`, yayın olayı `d`. Yalnız sunucu bağlanır (kullanıcının oturumuyla); tarayıcı bağlanmaz, seyirci verisini yine `/izle` yolundan alır. Dinlemeye yalnız iki oyuncunun hesabı izinlidir, yazmaya kimse.
   Hazır istemci: `ev-sahibi/anlik.py` (Python, yalnız standart kütüphane). Haberler küçüktür (orta 90 bayt) ve ikiye ayrılır: "şu değişti, sorarsan yenisini al" ve "fark":

   | Haber | Anlamı |
   |---|---|
   | `{n:"canli"}` · `{n:"canli", i, o, s, d, a, x, k}` | canlı maç: baştan oku · `i` numaralı maçın `o` sürümünden `s` sürümüne farkı |
   | `{n:"gor", i, g}` | yalnız "ekran başında" bilgisi |
   | `{n:"oto"}` · `{n:"oto", o, s, an, d, a, x, k}` | Autodarts: baştan oku · karenin farkı |
   | `{n:"davet"}` · `{n:"davet", b, o, s, d, a, x}` | seyirci daveti: baştan oku · seyircinin gördüğü skorun farkı |
   | `{n:"tahta", b, t}` · `izle` · `kam` · `plan` · `dart` · `hamle` · `gezegen` · `telsiz` · `ses` | yeni tahta karesinin numarası (görüntü gitmez) · yalnız "değişti" · `ses`: deneme |

   Fark: `d` değişen alanlar, `a` sonuna eklenen diziler `{alan: [eski uzunluk, [eklenenler]]}`, `x` kalkan alanlar, `k` maçın kamerayı ilgilendiren hali. `o` elindeki sürüm değilse işlenmez, bir kez baştan okunur.
3. **Güven.** Kanala katılınca `ortak_istanbul_ses()` çağrılır; haber gelmezse kanal kapalı sayılır ve sorarak okunur. Kanal açıkken de maçta en geç 4 saniyede bir `canli_bak` sorulur: "ekran başında" bilgisi bununla yazılır, kaçan haber bununla yakalanır.
4. Modül `iz`'i kendisi de kullanır: `dart-durum` ve `istanbul-durum` yalnız ilk iki parça değişince istenir (emniyet için 2 dakikada bir). `iz` gelmiyorsa eskisi gibi sorar.

Deneme: `npm run dene:anlik` (izinler, kopma, susan kanal, baştan sona set). Ölçüm: `node inceleme/egress-olc.mjs`.

### Ortak canlı maç (yetenek: `canli`)

Bir maç, iki panel. Kurallar `src/ortak/istanbul/canli.ts`'te ve aynısı `yayin/istanbul.sql`'de; panel sunucusu kural bilmez, yalnız
aktarır. Oturumu açık kullanıcının anahtarıyla çağırır (kimlik `ortak_istanbul_ben()`'den gelir), istekteki hiçbir ada güvenmez.

| İşlem | İstek | Panel sunucusunun çağırdığı | Cevap |
|---|---|---|---|
| `canli-ac` | `{ ba: 1\|2, kip: 'telefon'\|'ekran', u }` | `ortak_istanbul_canli_ac(p_ba, p_kip, p_u)` | `CanliCevap` |
| `canli-bak` | `{ surum?, gor? }` | `ortak_istanbul_canli_bak(p_surum, p_gor)` | `CanliCevap` ya da `degismedi: true` |
| `canli-yaz` | `{ mac, n, k, o }` | `ortak_istanbul_canli_yaz(p_mac, p_n, p_k, p_o)` | `CanliCevap` |

- Modül maçta 0,9 saniyede bir, maç açık değilken 5 saniyede bir `canli-bak` sorar. Sunucu isteği bekletmemeli (en çok 7 saniye). Cevap ancak anlık kanal dinleniyorsa bellekten verilir (aşağıda "Az veri").
- `ok: false` hata değildir, `neden` ile döner; HTTP 200 verilmeli. Yalnız gerçek hatada (ağ, oturum) 4xx/5xx: modül aynı isteği aynı anahtarla yeniden dener.
- İkinci yayınla cevaba eklenenler (sunucu olduğu gibi aktarır): `davet` (öbür panel gezegendeyken de görünen çağrı), `duz` (son düzeltme; öbür ekranda haber ve "Geri al"),
  maçın içinde `m` (maç başı: Büyük Maç, düellolar, özel leg), `panel` (kimin paneli açık). Yeni işler: `sira`, `son-diger`, `duzelt-geri`, `bas-oy`, `teklif`, `teklif-sil`, `itiraz`, `ozel`. Eski panel bilmediği alanı yok sayar.
- Tablo ve işlevler kurulu değilse ya da sunucu bu üç işlemi bilmiyorsa `canli` bildirilmez; maç hazırlığında yalnız "Tek ekrandan" kalır.
- **Dördüncü yayın (`yayin/istanbul-4.sql`).** Panelde yeni işlem gerekmez. Cevapta `v: 4` varsa yeni işler açılır (`s` hep 2 kalır; panel sunucusu yalnız 2'yi tanır). Cevaba `plan` (sıradaki maç),
  maçın içine `ok` (süren turun okları) ve `yak` (bitiren oku bilinmeyen leg'ler) eklendi. `canli-yaz` ile giden yeni işler: `oklar`, `kip: 'tek'`; maça bağlı olmayanlar `mac: 1, n: 0` ile:
  `sohbet`, `sohbet-maclar`, `sohbet-sil`, `ok-duzelt`, `degisiklikler` (`src/ortak/istanbul/ek.ts`). Sunucu hepsini olduğu gibi aktarır.

- **Beşinci yayın (`yayin/istanbul-5.sql`, Autodarts bağlantısı).** Panelin sunucusunda yeni işlem gerekmez. Cevapta `v: 5` ve `oto` (bağlantı açık mı) vardır. `canli-yaz` ile giden yeni işler (`mac: 1, n: 0`):
  `oto-bak`, `oto-ac`, `oto-bagla`, `oto-kaldir`, `oto-kim`, `oto-kim-sil`, `oto-say` (`src/ortak/istanbul/oto.ts`). Sunucu `o` alanını ve cevaptaki `oto` ile `kod` alanlarını olduğu gibi aktarır, kayda yazmaz.
  Eklentinin skoru tek bir adrese gider (`/izle/skor`, Ferhat'ın izleyici sayfasının sunucusu); öbür panelde böyle bir yol gerekmez.
- **Onuncu yayın (`yayin/istanbul-10.sql`).** Panelin sunucusunda yeni işlem gerekmez. Cevapta `v: 10`; `oto` içinde `yer` (Autodarts'taki iki oyuncunun kim olduğu), `soru`, `soruYer`, `bag.ba` (sete başlayan) olduğu gibi aktarılır.
  `canli-yaz` ile giden yeni iş: `oto-degistir` (`k`: iki oyuncu, `n`: istenen eşleme). O maçta yazılmış puanlar ve kaydedildiyse dart kaydı öbür kişiye geçer; kural veritabanındadır.
- **`autodarts-ac`** (yetenek: `autodarts-ac`, `kopru-ev.ts` kendisi yanıtlar): Autodarts sayfasını öne getirir ya da yeni sekmede açar. Adres sabittir, oyundan gelmez. `autodarts-getir` yeteneği varsa önce bu bilgisayardaki eklentiye sorar (`chrome.runtime.sendMessage`), eklenti açık sekmeyi öne getirir; tarayıcı sekmeyi engellerse `acildi: false` döner. `yalniz: 'eklenti'`: sekme açılmaz · `kart: false`: panelin kendi düğmesi çıkmaz · `arkada: true`: eklenti (1.3.1) sayfayı arka planda açar, hiçbir şey öne gelmez; cevapta `arkada: true` döner.
- **`/izle/skor` cevabı**: `deneme: true` alanı da eklentiye geçer (istanbul-6.sql).

### Skoru ekrandan okuma (yetenek: `ekran-oku`, `kopru-ev.ts` kendisi bildirir)

Bütünüyle ev sahibinde biter (`ev-sahibi/ekran-oku.ts`), sunucuya hiçbir şey gitmez. Tarayıcı pencere paylaşabiliyorsa (`getDisplayMedia`,
güvenli adres) yetenek bildirilir; telefonda ve eski panelde bildirilmez, seçenek görünmez.

| İstek `veri` | Ne yapar |
|---|---|
| `{ is: 'ac', ref }` | kullanıcıya pencere seçtirir, yerleri doğrulatır, okumaya başlar |
| `{ is: 'ref', ref, ara? }` | oyunun bildiği skor; okuyucu her turu buna göre denetler. `ara`: arada tuşla giriş vardı |
| `{ is: 'ayar' }` · `{ is: 'kapat' }` | yeniden ayarla · paylaşımı bitir |
| `{ is: 'leg' }` | "Evet, aynı leg": ekrandaki leg sayısı oyundakinden farklı olsa da okuma sürer (eski panel bu soruyu hiç sormaz) |

`soru` olayında iki isteğe bağlı alan: `ekran` (süren turun başındaki kalanlar ve sıra; varsa oyun "Ekrandaki skoru al" düğmesini gösterir) ve `eksik` (ekranda bizden fazla görünen leg'ler).
| `{ is: 'tahta', ac, resim }` | izleyicilere tahta: açık mı, görüntü de gitsin mi (kapalıyken yalnız ok adları) |

Ev sahibi modüle yalnız `ekran-olay` gönderir (`OtoOlay`: ok, tur, düzeltme, geri alma, oyun, koptu, döndü, soru, sıra). Görüntü modüle hiç gelmez,
diske yazılmaz. Ağa yalnız izleyici daveti varken ve düğmesi açıkken **tahtanın kesilmiş karesi** çıkar (aşağıda, `tahta-yaz`); tahta güvenle bulunamazsa o da çıkmaz. Kutuların yeri `localStorage`'da `ortak-gezegen:ekran-oku` adıyla durur.
Panelin `Permissions-Policy` başlığı `display-capture` iznini kapatmamalı. Kapatmak: `EKRAN_OKU_ACIK = false`.

### İzleyici sayfası (yetenek: `izleyici`)

Panel `ev-sahibi/izleyici-sunucu.ts` işlevini `/izle` altında sunar; sayfa dosyaları modülün yayınlanmış sürümünden gelir.
`izleyici-davet` → `{ baglanti, kapanir }`, `izleyici-yay` → canlı skoru yazar ve sayıları döner, `izleyici-kapat` → iptal.
Bağlantı `https://<panel>/izle#<22 harflik kod>` biçimindedir; kod sunucuda yalnız SHA-256 özetiyle durur. Yetenek bildirilmezse
davet düğmesi hiç görünmez.

Dokuzuncu yayından beri (`istanbul-9.sql`): `/izle/bak` isteği `o: 1` taşıyabilir (soran, oyuncunun kendi cihazıdır; izleyen sayılmaz), cevapta `izliyor` (o an izleyen kişi) vardır.

Yarıda biten maç (`istanbul-9.sql`, cevapta `v: 9`): `canli-yaz` ile giden `birak` işi `kayit: true | false` taşır (skor saklansın mı); set bu arada tamamlandıysa `tamamlandi` döner. Cevapta `kaydetmeden` vardır: karşı tarafın kaydetmeden bitirdiği maçlar, 24 saat. Yeni işler (`mac: 1, n: 0`): `{ t: 'yarim' }` kaydedilmiş yarım maçları verir (cevapta `yarim`), `{ t: 'yarim-kaydet', id }` "Yine de kaydet"tir ve yalnız karşı tarafa açıktır. Kayıt, yetki ve süre veritabanındadır; sunucu `o` alanını ve cevabı olduğu gibi aktarır, ek iş yoktur.
Seyirci maç bitene kadar taraf seçer ve yazar; cevaptaki `bonus`, 3. leg bitmeden seçenlerin sayısıdır ve şehre yalnız onlar etki eder. Skoru, Autodarts'ı okuyan panel beklemeden yayınlar.

Yedinci yayından beri `izleyici-yay` isteğindeki `yayin` iki isteğe bağlı alan daha taşır; panel ikisini de geçirir, bozuksa **yalnız o alanı atar**, yayını reddetmez:
- `ok: { k: 1 | 2, l: (ok adı | null)[], p: 0–180, y?: ([x, y] | null)[] }`: süren turun okları ve tahtadaki yerleri (binde bir, −1500…1500 tam sayı; `yayinOku`).
- `v`: ortak maçın sürümü; geride kalan panel yenisinin üstüne yazmasın.
Seyirci mesajı en çok 120 harf ve emojidir.

İkinci yayın (`istanbul-2.sql` ister; yoksa hepsi sessizce kapalıdır, davet ve skor sürer):

| İşlem | İstek | Ne yapar |
|---|---|---|
| `izleyici-yay` | `yayin?` | cevaba `b`, `izleyen` (kim izliyor), `mesaj`, `tahta: { kapali, var, resim }` eklenir |
| `izleyici-davetiye` | `yatay`, `dikey`, `saat?` | davetiye görselleri (JPEG, base64); bağlantı `/izle?d=<görsel kodu>#<davet kodu>` olur |
| `davetiye-liste` · `davetiye-oku` · `davetiye-yaz` | | Ferhat'ın yüklediği arka plan görselleri |
| `izleyici-mesaj` | `{ n?, dur }` | `n`: o izleyiciyi sustur · `n` yok: bütün mesajları kapat |
| `izleyici-tahta` | `{ dur }` | tahta görüntüsünü kapat ya da aç (iki oyuncu da) |
| `tahta-yaz` | `{ veri, ok, sil? }` | **modül çağıramaz**; ekranı okuyan ev sahibi yollar. WebP ya da JPEG, en çok 60 KB; başka biçim reddedilir |

Açık sayfanın yolları: `/izle/bak` (`s` bildiği sürüm, `m` son mesaj, `t` elindeki kare; yalnız yenileri gelir) · `/izle/sec` · `/izle/mesaj` · `/izle/cik` ·
`/izle/tahta` (son kare ya da 204) · `/izle/d/<görsel kodu>[-dikey].jpg`. Skor ve kare her davet için tek kez okunur, izleyici sayısı veritabanını yormaz.

### Canlı kamera (yetenek: `kamera`)

Görüntü ne modülden ne panel sunucusundan geçer: kamera cihazı yayın servisine (Cloudflare Realtime, WebRTC) yollar, izleyen oradan alır. Panel sunucusu yalnız
bağlantıyı kurar ve **yetkiyi denetler**. Bir panel kameraların sunucusudur (Ferhat'ınki, `kamera.py`); öbürü isteği ona iletir (`ev-sahibi/kamera-ilet.ts`, anahtar istemez).

| İşlem | İstek | Ne yapar |
|---|---|---|
| `kamera` | `{ b, is: 'bak' \| 'baglan' \| 'cevap' \| 'birak' \| 'tazele' \| 'sessiz' \| 'cevir' \| 'ozet', … }` | `POST <kameraların sunucusu>/izle/kamera/oyuncu`; cevap `{ kod, … }` olduğu gibi döner. `b`: `canli-yaz` ile alınan izleme bileti (`kam-bilet`, 12 saat) |
| `kamera-ac` | `{ kod? }` | bu cihazın kamera sayfasını açar: sayfa panelin kendi adresindeyse (`kameraSayfasi`, yetenek `kamera-ic`) oyunun içinde, değilse yeni sekmede. `kopru-ev.ts` kendisi yanıtlar, adresi sunucunun `kamera` cevabındaki `adres` alanından bilir. Kodsuz istek tanıtılmış kameranın ayarını açar. `oto: true`: pencere büyümeden, sayfa takılı kamerayı kendisi seçip tanıtır (yetenek `kamera-oto`) |
| `kamera-durum` | `{}` | bu bilgisayarda takılı ama tanıtılmamış kamera var mı (`gerek`), engel ne (`engel`), açık kamera sayfalarının hali (`l`). `kopru-ev.ts` kendisi yanıtlar; aygıt adları oyuna gitmez |

- Yetenek yalnız sunucuda kamera kuruluysa bildirilir. Bildirilmezse oyunda kameraya dair hiçbir şey görünmez, ekran bugünkü halindedir.
- `canli-yaz` ile giden yeni işler (`mac: 1, n: 0`; `istanbul-8.sql`, cevapta `v: 8`): `kam-bak`, `kam-bilet`, `kam-ekle`, `kam-gorev`, `kam-kaldir`, `kam-yer` (`src/ortak/istanbul/ek.ts`). Sunucu `o` alanını ve cevaptaki `kam` ile `kod` alanlarını olduğu gibi aktarır, **kayda yazmaz**.
- Kamera sayfası `/izle/kamera` (oturumsuz): telefon karekodla açar, kod adreste `#` sonrasındadır, 15 dakika ve tek cihaz içindir. Cihazın kalıcı anahtarı HttpOnly çerezdedir.
- **Oyunun içinde (`kameraSayfasi`):** panel `ortakGezegenAc`'a `kameraSayfasi: '/izle/kamera'` verirse köprü, tanıtılmış kameranın sayfasını kendi kökeninde küçük bir çerçevede arkada tutar. Maç yokken kamera kapalıdır; maç başlayınca sayfa kamerayı kendisi açar, maç bitince 8 saniye içinde kapatır, oyundan çıkınca çerçeve kaldırılır. "YAYINDA" işaretini o sayfa çizer. Gerekenler: panelin ana sayfasında `Permissions-Policy: camera=(self), microphone=(self)`, kamera sayfasında `frame-ancestors 'self'` ve `X-Frame-Options: SAMEORIGIN`. Modülün çerçevesi yalıtık olduğu için kamera izni ona geçmez, kamera çerçevesine ulaşamaz.
- Seyirci sayfası kamerayı ancak `<body data-kamera="1">` varsa sorar (`izleyiciSunucusu({ …, kamera })`), yolu `POST /izle/kamera/izle`.
- **Ses** görüntüden ayrı bağlantıdır; oyuncu başına tek mikrofon yayınlanır, sunucu seçer. Oyuncu kendi sesini kapatır (`is: 'sessiz'`); cihaz birkaç saniyede onaylamazsa sunucu sesi serviste keser. Seyirci mikrofonu hiç istenmez, izleyen ses ya da görüntü yollayamaz. Modülün çerçevesine yalnız `autoplay` izni geçer (oyuncuların sesini çalabilsin).
- `is: 'cevir'` yalnız soran oyuncunun kendi cihazını çevirir (öbürü 403). `is: 'ozet'` son maçın kamera kaydını verir: yalnız sayılar, yalnız sunucunun belleğinde, yalnız iki oyuncuya (`src/ortak/istanbul/kamera-ozet.ts`).
- Atan oyuncunun iki kamerası da bağlıysa büyük görüntü okla birlikte tahta kamerasına geçip döner (`src/ortak/istanbul/gecis.ts`); bunun için panelde iş yoktur.
- Görüntü ve ses hiçbir yerde kaydedilmez; kişi konumu cihazdan çıkmaz.

### Sokak görüntüsü (yetenek: `sokak`, `kopru-ev.ts` kendisi bildirir)

Modül yalnız `{ enlem, boylam }` gönderir. Sayıları ve İstanbul sınırını ev sahibi doğrular, bağlantıyı kendisi kurar. Çerçeveye yeni izin
verilmez, sunucuya bir şey gitmez. Oyunun içinde açılan sürüm için `sokak-gomulu` adı ve kartta yer ayrıldı (Maps Embed API, anahtar ister).

Python karşılığı değişince `testler/istanbul_vektor_testi.py` geçmelidir (`npm test` ikisini de sınar).

## Sürüm seçimi ve geri dönüş

Ayarlardaki "Sürümü güncelle" düğmesi `surum-bak` ve `surum-gec` işlemlerini kullanır; ikisini de `kopru-ev.ts` yanıtlar, sunucuya gitmez.
Düğme oyunun kendisini yeniler. Panelin kendi parçasını (bu klasördeki dosyalar ve sunucu işlemleri) uzaktan **değiştirmez**: dışarıdan gelen kod panelin
sunucusunda kendiliğinden çalışmamalı. Oyun yeni bir panel işlemi isteyince `PANEL_DUZENI` artar ve ayarlarda "panelin bir kez güncellenmeli" yazar.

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

## İleri tarihli davetiye (`plan-*`, istanbul-3.sql)
Hepsi oyuncunun oturumuyla aynı adlı işlevi çağırır; örnek: panelin `ortak_alan.py` dosyası.
- `plan-ekle {saat, final}`: sunucu iki rastgele kod üretir, `ortak_istanbul_plan_ekle(kod, gorsel, saat, final)` çağırır → `{id, saat, final, acan, baglanti}`. Bağlantı: `https://<panel>/izle?d=<gorsel>#<kod>`.
- `plan-gorsel {id, yatay?, dikey?}`, `plan-iptal {id}`, `plan-beklet {}` → doğru/yanlış.
- `plan-liste {}` → aynı biçimde satırlar (veritabanının döndürdüğü `kod` ve `gorsel` bağlantıya çevrilir).
- `plan-basla {id}` → `{baglanti, kapanir, final}` ya da null (öbür panel başlattı ya da süren maç var).
- `plan-paylas {id}` sunucuya gitmez; `kopru-ev.ts` son listedeki bağlantıyı paylaşır.
- `/izle/bak` cevabındaki `plan: true` alanı sayfaya geçirilir.

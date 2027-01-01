# On birinci yayın: daha az veri (HAZIR, yayınlanmadı; 01.01.2027)

1. Süren set yokken `Istanbul-Yayinla-22.command` çalıştırılır. Veritabanı yazısını (`yayin/istanbul-11.sql`) panoya koyar.
2. Supabase → SQL Editor → yapıştır → Run. Süren set varsa kendisi durur. Satırda `tamam` ve `Anlık kanal: kuruldu` yazar. "kurulamadı" yazarsa oyun yine çalışır ama sorarak okur; ekran Claude'a gösterilir.
3. Terminalde "yayınla" yazılır: yedek → sınamalar → panel → modül. Render'a yeni değer girilmez, Supabase'de ayar açılmaz, eklenti değişmez.
4. Volkan'a `yayin/volkan-yazisi-11.md` gider. **Onun paneli güncellenmeden hedef tutmaz** (ölçüm aşağıda).
5. Ertesi gün Supabase → Usage'a bakılır: günlük egress ve log düşmüş olmalı. Gerçek Realtime yalnız burada görülür, yerelde taklidiyle sınandı.

Veritabanı yalnız ekler: işlevler, haber tetikleyicileri ve kanalı iki oyuncuya açan tek kural. Tablo, satır ve eski izinler değişmez. Yalnız SQL çalışıp panel yayınlanmazsa eski panel aynen çalışır.
`istanbul.sql` … `-10.sql` bir daha çalıştırılırsa ardından `istanbul-11.sql` de çalıştırılır.

| Yerel ölçüm, saatlik (iki panel, 3 seyirci, 2 kamera) | Önce | Sonra | Yalnız Ferhat'ın paneli güncel |
|---|---|---|---|
| Canlı maç | 165 MB · 40.800 istek | 13 MB · 8.300 istek | 46 MB · 16.900 istek |
| Oyun açık, maç yok | 253 MB · 32.000 istek | 4 MB · 1.100 istek | 91 MB · 14.900 istek |
| Yalnız gezegen açık | 166 MB · 25.200 istek | 0,3 MB · 330 istek | 83 MB · 13.000 istek |

Volkan yalnız yazıdaki birinci işi yaparsa canlı maç saatte yaklaşık 12.600 istek ve 18 MB olur (tablodan hesap, ayrıca ölçülmedi): hedef yine tutar ama log payı azalır, ayda 39 maç saatinde yaklaşık 0,41 GB.
Yeni kota dönemi 6 Ocak'ta başlar; ondan önce yayınlanırsa bütün dönem düşük geçer.

İstek başına 700 bayt başlık tahmindir. Volkan'ın paneli bu panelin koduyla temsil edildi (kendi kodu görülmedi).

**Geri dönüş (hiçbir kayıt silinmez), bu sırayla:** modül: GitHub'daki `Geri al` işi (1.0.26). Panel: Render'da önceki yayın. Veritabanı: `yayin/istanbul-11-geri-al.sql`. Yalnız SQL'i geri almak da yeter: panel bunu kendisi anlar ve sorarak okur.

---
# Onuncu yayın: Autodarts'taki oyuncu doğru kişiye yazılır (30–31.12.2026, eklenti 1.4.1)

**YAPILDI: 31.12.2026 11:23, sürüm 1.0.26.** Kurulumun sonundaki "Oyuncuları değiştir" satırı "Ortak alana erişim yok" dedi: dart tablosu yalnız oyuncu oturumuyla değişir, SQL Editor oturumsuzdur. İki oyuncunun oturumuyla yeniden denendi, ikisinde de çalıştı; dosya artık oturumla dener. Gerçek Autodarts maçında henüz denenmedi.

1. Süren set yokken `Istanbul-Yayinla-21.command` çalıştırılır. Veritabanı yazısını (`yayin/istanbul-10.sql`) panoya koyar.
2. Supabase → SQL Editor → yapıştır → Run. Süren set varsa kendisi durur. İlk satır `tamam`; altında son iki günün maçları durur (deneme olan varsa oradan görünür). Aynı liste tek başına: `yayin/istanbul-10-bak.sql` (yalnız okur).
3. Terminalde "yayınla" yazılır: yedek → sınamalar (sızma denemesi dahil) → panel → modül → eklenti klasörü.
4. `chrome://extensions`'da eklentinin yenile düğmesine basılır (1.4.1), açık Autodarts sayfası yenilenir.

Panelin sunucusunda yeni iş yoktur. Kurulum eski eşlemeleri bir kez sıfırlar (yedeği `ortak_yedek_10_istanbul_oto`): yanlış cevaplanmış olabilirler.
Eski eklentiyle skor yine doğru kişiye yazılır; yalnız adlar ve sıra ilk oktan önce görünmeyebilir. `istanbul.sql` … `-9.sql` bir daha çalıştırılırsa ardından `istanbul-10.sql` de çalıştırılır.

**Geri dönüş (hiçbir kayıt silinmez), bu sırayla:** modül: GitHub'daki `Geri al` işi (1.0.25). Veritabanı: `yayin/istanbul-10-geri-al.sql`. Eklenti: `Autodarts Eklentisi/arsiv/` içindeki son kopya (1.3.1).

---
# Dokuzuncu yayın: tek tuş, donma ve kopma onarımları (YAPILDI, 30.12.2026 18:43, 1.0.25)

1. Süren set yokken `Istanbul-Yayinla-20.command` çift tıklanır. Veritabanı yazısını (`yayin/istanbul-9.sql`) panoya koyar.
2. Supabase → SQL Editor → yapıştır → Run. Süren set varsa kendisi durur. Son satır: `tamam`. Render'a yeni değer girilmez.
3. Terminalde "yayınla" yazılır: yedek → sınamalar (sızma denemesi dahil) → panel → modül → eklenti klasörü.
4. Panel kapatılıp açılır; maç Chrome'da oynanır (eklenti orada; Safari tabanlı uygulamada "Başlat" Autodarts'ı açamaz, kamera izni yeniden sorulabilir). `chrome://extensions`'da eklentinin yenile düğmesine basılır, açık Autodarts sayfası yenilenir (eklenti 1.3.1).
5. Oyunun ilk açılışında tarayıcı kamera ve mikrofon izni sorar. Sonra yalnız "Başlat".

Önce veritabanı, sonra panel ve modül. Eski eklentiyle skor sürer; yalnız Autodarts sayfası arka planda değil önde açılır.
`istanbul.sql` … `-8.sql` bir daha çalıştırılırsa ardından `istanbul-9.sql` de çalıştırılır.

Yarıda bitirilen maç (30.12.2026): `istanbul-9.sql` ayrıca `ortak_istanbul_yarim` tablosunu ve "Kaydet / Kaydetme / Yine de kaydet" kurallarını kurar. Ayrı bir dosya ya da ek adım yoktur.

**Geri dönüş (hiçbir kayıt silinmez; kaydedilmiş yarım maçlar kilitli tabloda durur, 9 yeniden kurulunca görünür), bu sırayla:** modül: GitHub'daki `Geri al` işi (1.0.24). Panel: Render'da önceki yayın. Veritabanı: `yayin/istanbul-9-geri-al.sql`. Eklenti: `Autodarts Eklentisi/arsiv/` içindeki son kopya. Yalnız kamera sorun çıkarırsa en hızlısı Render'da `KAMERA_UYGULAMA` değerini boşaltmaktır: oyun kamerasız sürer.

---
# Sekizinci yayın: canlı kamera (YAPILDI, 29.12.2026 22:21, 1.0.24)

Yayın dosyası `Istanbul-Yayinla-19.command`. Önce yerel GoPro denemesi: `npm run kamera:canli`, Chrome'da `http://127.0.0.1:3440` (yayın servisi ve Autodarts taklit, gerisi gerçek; kayıtlar bellekte).

1. **Yayın servisi (Ferhat, bir kez).** Cloudflare hesabında Realtime → SFU uygulaması ve TURN anahtarı açılır. Fiyat (29.12.2026, belgeden): ayda ilk 1.000 GB ücretsiz, sonrası GB başına 0,05 dolar.
   Dört değer Render'da panelin ortam değişkenlerine **elle** girilir: `KAMERA_UYGULAMA`, `KAMERA_GIZLI`, `KAMERA_TURN`, `KAMERA_TURN_GIZLI`. Depoya, SQL'e, tarayıcıya girmezler.
2. **Kişi algılama modeli.** `pose_landmarker_lite.task` (Google, Apache-2.0) `.yerel-arac/kisi/` içine konur, `npm run panel:esitle` panele kopyalar. Yoksa takip yoktur: kamera, işaretlenen atış yerinin çevresini geniş yayınlar.
3. Süren set yokken Supabase → SQL Editor → `yayin/istanbul-8.sql` → Run. Süren set varsa kendisi durur.
4. Yedek → `npm run denetle`, `npm test`, `dene:sql:kamera`, `dene:sizma`, panel testleri → panel → modül → bu Mac'teki senkrona 800 GB uyarısı (`araclar/kamera_kullanim.py`).
5. Volkan'a `yayin/volkan-yazisi.md`. Onun paneli güncellenene kadar maç ekranında görüntü görmez ama telefonu kamera olur (karekodu Ferhat gösterir ya da yollar) ve seyirci sayfasını izleyebilir.

Parçalar birbirini beklemez: ortam değişkenleri boşsa, SQL çalışmadıysa ya da panel eskiyse kameraya dair hiçbir şey görünmez, oyun bugünkü gibi çalışır. `istanbul.sql` … `-7.sql` bir daha çalıştırılırsa ardından `istanbul-8.sql` de çalıştırılır.

**Geri dönüş (hiçbir kayıt silinmez):** en hızlısı Render'da `KAMERA_UYGULAMA` değerini boşaltmak. Modül: GitHub'daki `Geri al` işi. Panel: Render'da önceki yayın. Veritabanı: `yayin/istanbul-8-geri-al.sql`.

---
# Yedinci yayın: seyirci sayfası, oklar tek tek ve yerleriyle

1. Süren set yokken `Istanbul-Yayinla-18.command` çift tıklanır. Veritabanı yazısını (`yayin/istanbul-7.sql`) panoya koyar.
2. Supabase → SQL Editor → yapıştır → Run. Süren set varsa kendisi durur. Son satır: `yedekteki_mac`, `yedekteki_mesaj`, `tamam`.
3. Terminalde "yayınla" yazılır: yedek → sınamalar (sızma denemesi dahil) → panel → modül → eklenti klasörü. Bitene kadar set başlatılmaz.
4. `chrome://extensions`'da eklentinin yenile düğmesine basılır, açık Autodarts sayfası bir kez yenilenir (eklenti 1.3.0).

Parçalar birbirini beklemez: eski eklentiyle skor ve oklar sürer, yalnız noktalar gelmez; veritabanı ya da panel eski kalırsa yeni alanlar sessizce düşer, skor durmaz.
`istanbul.sql` … `-6.sql` bir daha çalıştırılırsa ardından `istanbul-7.sql` de çalıştırılır.

**Geri dönüş (hiçbir kayıt silinmez):** modül: GitHub'daki `Geri al` işi. Panel: Render'da önceki yayın. Veritabanı: `yayin/istanbul-7-geri-al.sql` (altıncı yayının hali kalır; uzun mesajlar sohbette durur). Kayıtların kopyası veritabanında `ortak_yedek_7_*` adıyla kilitli durur.

---
# Altıncı yayın: Autodarts'ın açılması, alınmayan maçın nedeni, deneme maçı

1. Süren set yokken `Istanbul-Yayinla-17.command` çift tıklanır. Veritabanı yazısını (`yayin/istanbul-6.sql`) panoya koyar.
2. Supabase → SQL Editor → yapıştır → Run. Süren set varsa kendisi durur. Son satır: `yedekteki_mac`, `baglanti_acik`, `tamam`.
3. Terminalde "yayınla" yazılır: yedek → sınamalar (sızma denemesi dahil) → panel → modül → eklenti klasörü.
4. `chrome://extensions`'da eklentinin yenile düğmesine basılır, sonra açık Autodarts sayfası bir kez yenilenir (eklenti 1.2.0).

Eklentinin açık sekmeyi öne getirebilmesi için panelin adresi eklentide yazmalıdır. Bu depo herkese açık olduğundan adres `.yerel-arac/panel-adresi.txt` dosyasından okunur (her satıra bir adres); GitHub'da derlenen zip'te adres yoktur. Adres yoksa sayfa yeni sekmede açılır, gerisi aynıdır.
`istanbul.sql` … `-5.sql` bir daha çalıştırılırsa ardından `istanbul-6.sql` de çalıştırılır.

**Geri dönüş (hiçbir kayıt silinmez):** modül: GitHub'daki `Geri al` işi. Panel: Render'da önceki yayın. Veritabanı: `yayin/istanbul-6-geri-al.sql` (beşinci yayının hali kalır). Kayıtların kopyası veritabanında `ortak_yedek_6_*` adıyla kilitli durur.

---
# Beşinci yayın: Autodarts bağlantısı (ikinci aşama)

Skorun ana yolu Autodarts'tır, bağlantı AÇIK başlar (Ferhat'ın kararı, 27.12.2026 akşamı). Bilgisayar bağlanana kadar puan tuşla girilir. "Maç ayarı → Autodarts bağlantısı"ndan kapatılırsa tuşla giriş ve yedek olarak ekrandan okuma kalır.

1. Süren set yokken `Istanbul-Yayinla-16.command` çift tıklanır. Veritabanı yazısını (`yayin/istanbul-5.sql`) panoya koyar.
2. Supabase → SQL Editor → yapıştır → Run. Süren set varsa kendisi durur. Son satır: `yedekteki_mac`, `baglanti_acik` (true), `tamam`.
3. Terminalde "yayınla" yazılır: yedek → sınamalar (sızma denemesi dahil) → panel → modül.
4. Eklenti bir kez kurulur (`yayin/volkan-yazisi.md`, 2. bölüm; Ferhat'ın Mac'inde klasör hazırdır). İndirme adresi sürümden bağımsızdır: `eklenti/istanbul-dart-skoru.zip`.

SQL çalışmadan yayınlanırsa oyun eskisi gibi çalışır, "Autodarts bağlantısı" bölümü görünmez. `istanbul.sql`, `-2`, `-3` ya da `-4` bir daha çalıştırılırsa ardından `istanbul-5.sql` de çalıştırılır.
Eklenti kendiliğinden güncellenmez: `EKLENTI_SURUMU` artarsa klasörün içi yenilenir ve `chrome://extensions`'da yenile düğmesine basılır.

**Geri dönüş (hiçbir kayıt silinmez):** en hızlısı ayardan kapatmak. Modül: GitHub'daki `Geri al` işi. Panel: Render'da önceki yayın (`panel-onceki-surum.txt`). Veritabanı: `yayin/istanbul-5-geri-al.sql` tek başına yeter.
Kayıtların kopyası veritabanında `ortak_yedek_5_*` adıyla kilitli durur.

---
# Dördüncü yayın: tek tuşla maç (birinci aşama)

Autodarts eklentisi bu yayında yoktur; skor bugünkü gibi ekrandan okunur ya da tuşla girilir.

1. Süren set yokken `Istanbul-Yayinla-15.command` çift tıklanır. Veritabanı yazısını (`yayin/istanbul-4.sql`) panoya koyar.
2. Supabase → SQL Editor → yapıştır → Run. Süren set varsa kendisi durur. Son satır: `sohbetteki_mesaj` (bulunan eski mesaj), `yedekteki_mac`, `tamam`.
3. Terminalde "yayınla" yazılır: yedek → sınamalar (sızma denemesi dahil) → panel → modül.

SQL çalışmadan yayınlanırsa oyun eskisi gibi çalışır; kalıcı sohbet, bitiren ok düzeltmesi ve değişiklik listesi görünmez.
`istanbul.sql`, `-2` ya da `-3` bir daha çalıştırılırsa ardından `istanbul-4.sql` de çalıştırılır.

**Geri dönüş (hiçbir kayıt silinmez):** modül: GitHub'daki `Geri al` işi, bir önceki sürüm. Panel: Render'da önceki yayın (sürümü yedek klasöründeki `panel-onceki-surum.txt`).
Veritabanı: `yayin/istanbul-4-geri-al.sql`, ardından `istanbul-2.sql` ve `istanbul-3.sql`. Kayıtların kopyası veritabanında `ortak_yedek_4_*` adıyla kilitli durur.

---
# Üçüncü yayın: ileri tarihli davetiye

Sıra: süren maç yokken `yayin/istanbul-3.sql` çalıştırılır ("Success") → `Istanbul-Yayinla-3.command` (panel, sonra modül). SQL çalışmadan yayınlanırsa bölüm hiç görünmez, gerisi çalışır.
`istanbul.sql` ya da `istanbul-2.sql` bir daha çalıştırılırsa ardından `istanbul-3.sql` de çalıştırılır.
Volkan'ın paneli için `KOPRU.md`'deki `plan-*` işlemleri gerekir; eklemezse bölüm onda görünmez.

---
# İstanbul oyununu yayına alma

## İKİNCİ YAYIN (GOREV-5) · hiçbir adımı yapılmadı
İlk yayın 24.12.2026'da yapıldı (modül 1.0.7, panel e5c8907). Aşağıdaki sıra Ferhat "yayına al" deyince uygulanır. İkinci yayın üç parçadır: veritabanı, panel, modül.

1. **Bu Mac'te son kontrol:** `npm run denetle`, `npm test`, `npm run derle`, `node inceleme/sql-dene.mjs`, `node scripts/panel-esitle.mjs ../bulut-panel-istanbul --denetle`,
   `node inceleme/panel-api.mjs` ve `node inceleme/panel-api.mjs ../bulut-panel-istanbul ilk`. Hepsi "tamam" demeli.
2. **Maç oynanmazken yapılır.** Yarım kalmış canlı maç varsa önce bitirilir ya da bırakılır.
3. **Supabase (giriş Ferhat'ta):** yedeğin tarihine bak, SQL Editor'de `yayin/istanbul-2.sql` dosyasının tamamını çalıştır. İki kez çalıştırmak zarar vermez.
   Bir hata çıkarsa hiçbir şey değişmeden durur. Sonraki adımları beklet, eski oyun çalışmaya devam eder.
   - **`yayin/istanbul.sql` ileride yeniden çalıştırılırsa ardından `yayin/istanbul-2.sql` de çalıştırılmalı.** Yoksa eski işlevler geri gelir.
   - Bu dosya çalışınca yayındaki eski panelden otel ve semt seçilemez ("Oyunun kuralları değişti"). Bu yüzden 4 ve 5 hemen arkasından yapılır.
4. **Panel:** `bulut-panel-istanbul` (dal `istanbul-oyunu`) panelin main dalına alınır, Render yayınlar.
5. **Modül:** `package.json` sürümü yükseltilir, `istanbul-oyunu` dalı main'e gönderilir. **main'e gönderme kendiliğinden yayınlar.**
6. **Yayından sonra:** Ferhat İstanbul'u açar, iki evi seçer. Sonra eski maçlar Defter'deki "Eski maç ekle" ile girilir (liste depoda yoktur, `istanbul-oyunu-ornek/eski-maclar.md`).
   Davetiye görselleri panelden yüklenir.
7. **Kısa deneme:** izleyici daveti aç, bağlantıyı kendine at (WhatsApp önizlemesi ancak burada denenebilir), taraf seç, mesaj yaz, daveti iptal et.
8. **Volkan'ın paneli:** aşağıdaki 4. bölümdeki dosyalara `ev-sahibi/tahta.ts` ve `ev-sahibi/tahta-yayin.ts` eklendi (`ekran-oku.ts` bunları ister). Güncelleyene kadar yeni düğmeler onda görünmez.

**SQL çalışmadan panel ve modül yayınlanırsa:** gezegen, dart, canlı maç ve izleyici skoru çalışır; ev seçme, satın alma, eski maç, davetiye, mesaj ve tahta görünmez (yerelde sınandı).
**Temizlik:** izleme kayıtları, mesajlar, davetiye ve tahta karesi panel çalıştıkça ve veritabanında `pg_cron` varsa saat başı silinir. İkisi de yoksa silinmeleri gecikir; kimseye gösterilmezler.
**Yalnız bir parçayı kapatmak:** tahta görüntüsü `TAHTA_YAYINI_ACIK = false` (`kopruTipleri.ts`), mesajlar maç ekranındaki "Mesajları kapat".

---
# İlk yayının adımları (24.12.2026, yapıldı)

Kayıt olarak durur; ikinci yayında yukarıdaki sıra geçerlidir.
SQL bu Mac'te boş bir yerel Postgres'te sınandı (`node inceleme/sql-dene.mjs`), gerçek veritabanında denenmedi. Dart ve taraf
tablolarının sütun adlarının bir bölümü tahmindir (1. adımdaki kontrol bunun içindir).

## 0. Yayından önce (bu Mac'te)
1. `npm run denetle`, `npm test`, `npm run derle`, `node inceleme/sql-dene.mjs`: dördü de hatasız.
2. Ferhat iPhone'da dener (`Istanbul-Telefon-Deneme.command`): ilk açılış 10 saniyenin altında mı, birkaç dakika gezince Safari sayfayı kapatıyor mu.
3. Panel kopyası ikinci görevde **güncellenmedi** (dokunulmadı); bu adım artık zorunlu. Panel kopyasını yenile: `node scripts/panel-esitle.mjs ../bulut-panel-istanbul`, sonra o klasörde `python3 test_istanbul.py`.
4. Panelin `ORTAK_ALAN.md` ve `schema.sql` dosyalarını `yayin/istanbul.sql` ile aynı yap.
5. Panel sunucusuna aşağıdaki "Panel sunucusunun yeni işleri" bölümünü ekle ve dene.

## 1. Supabase (giriş Ferhat'ta)
1. Proje yedeğinin tarihine bak.
2. SQL Editor'de `yayin/istanbul.sql` dosyasının başındaki "ÖNCE KONTROL ET" sorgularını tek tek çalıştır (yalnız okur).
   `ortak_taraflar(kullanici_id, ad)` ve dart sütunları (`seri_id` gibi) farklıysa 1. bölümdeki adları düzelt.
3. Dosyanın tamamını çalıştır. Eksik sütun bulursa hiçbir şey kurmadan durur.
4. Sondaki "SONRA DOĞRULA" sorgularını çalıştır.
Altı yeni tablo kurulur; mevcut dart, gezegen ve telsiz tablolarına dokunulmaz.

| Tablo | Ne tutar | Kim görür |
|---|---|---|
| `ortak_istanbul_hamleler` | semt, otel, düello, maç dökümü | Ferhat ve Volkan okur, ekler; değiştiremez, silemez |
| `ortak_istanbul_davetler` | izleyici daveti ve canlı skor | kimse doğrudan göremez, yalnız işlevler |
| `ortak_istanbul_izleyiciler` | takma ad ve taraf | kimse doğrudan göremez, yalnız işlevler |
| `ortak_istanbul_olaylar` | şehir olayları (haftada 1 büyük, günde 1 küçük) | Ferhat ve Volkan okur, ekler |
| `ortak_istanbul_hava` | son hava (tek satır) | Ferhat ve Volkan okur |
| `ortak_istanbul_canli` | ortak canlı maçın atış sırası (yalnız puanlar) | kimse doğrudan göremez, yalnız işlevler |

### Panel sunucusunun yeni işleri
- `istanbul-durum`: hamlelere `veri` sütununu, cevaba `olaylar`, `hava` ve `simdi` alanlarını ekle.
- `istanbul-hamle`: `dokum` (`baslangic`, `veri`) ve `duello-red` türlerini kabul et. İzleyici seçimini veritabanı kendisi ekler.
- `izleyici-davet`: 16 rastgele baytlık kod üret, `ortak_istanbul_davet_ac(kod)` çağır, `https://<panel>/izle#<kod>` döndür.
- `izleyici-yay`: yayını denetle, `ortak_istanbul_davet_yay(yayin)` çağır. `izleyici-kapat`: `ortak_istanbul_davet_iptal()`.
- `/izle` yolu oturum istemez ve yalnız `ortak_istanbul_izle_bak` ile `ortak_istanbul_izle_sec` işlevlerini çağırır (`ev-sahibi/izleyici-sunucu.ts`
  hazır; Python sunucuda aynı sınırlarla yazılır). İstek sınırı ve adres başına sayaç sunucudadır.
- Bunlar hazır olunca `izleyici` yeteneğini bildir. Bildirilmezse davet düğmesi görünmez, oyunun gerisi çalışır.
- `canli-ac`, `canli-bak`, `canli-yaz`: aynı adlı üç işlevi kullanıcının oturumuyla çağır (`KOPRU.md`, "Ortak canlı maç"). Çalışınca `canli` yeteneğini bildir.
  Bildirilmezse maç eskisi gibi tek ekrandan oynanır.
- Hava ve olay toplama (`scripts/istanbul/olay/`) **zamanlanmadı**. Açmak ayrı karar: önce Open-Meteo'nun şartını oku, sonra `--canli --kuru` ile bir kez dene.

## 2. Oyun modülü (GitHub)
1. Uzak adres bilerek kapalıdır (`yayin-kapali`). Ferhat'ın onayıyla açılır.
2. `istanbul-oyunu` dalı main ile birleştirilir ve gönderilir. **main'e gönderme kendiliğinden yayınlar.**
3. GitHub'daki otomatik derleme testleri çalıştırmaz; 0. adım bu yüzden zorunlu.
4. Yayın bitince panelde gezegen, dart ve telsizi dene. Bu aşamada İstanbul "Panel güncellemesi gerekiyor" der; doğrusu budur.

## 3. Ferhat'ın paneli
1. `bulut-panel-istanbul` içindeki değişiklikler gözden geçirilip panelin main dalına alınır, Render yayınlar.
2. Aç: ortak gezegenin arkasında İstanbul dünyası görünmeli; dokun, uç. Semtler boş, iki tarafta 100.000 akçe görünmeli. Dönüşte sahne bıraktığın yerde olmalı.
3. Bir deneme maçı kaydet, ödül seç, maçı sil: ödül geri gitmeli.

4. Canlı maç aç, telefondan izleyici sayfasına gir, taraf seç, daveti iptal et: sayfa kapanmalı.
5. Volkan'ın paneli de güncellenince: biri "Herkes kendi telefonundan" ile maçı başlatır, öbüründe "Maça katıl" çıkmalı. Birer tur girin, birinin internetini kapatıp açın: skor aynı kalmalı.

6. Ekrandan okuma yalnız okuyan bilgisayarda gerekir (Ferhat'ın Mac'i). Panelin `Permissions-Policy` başlığı varsa `display-capture=(self)` olmalı; yoksa bir şey yapma.
   Autodarts penceresini aç, maçı "Ekrandan oku" ile başlat, pencereyi seç, okunan skoru karşılaştır, bir oyun boyunca izle.

## 4. Volkan'ın paneli
Volkan'ın kendisinin yapması gerekir. Aşağıdaki metin hazır; Ferhat isterse kendisi gönderir.

> Selam, ortak gezegene İstanbul oyunu ekledik: dart maçını kazanan İstanbul'dan semt alıyor. Senin panelinde çalışması için dört şey gerekiyor:
> 1. ortak-gezegen deposundaki `ev-sahibi/kopru-ev.ts` ve `src/ortak/kopruTipleri.ts` dosyalarının güncel halini paneline al.
> 2. Sunucuna iki işlem ekle: `istanbul-durum` ve `istanbul-hamle`. İzleyici daveti istersen üç işlem daha var. Ne alıp ne döndürdükleri KOPRU.md'nin "İstanbul" bölümünde yazıyor.
> 3. Kuralları sunucuda doğrulamak için `ev-sahibi/istanbul_kurallar.py` ile yanındaki `oranlar.json` ve `semtler.json` dosyalarını kopyala.
> 4. Sunucun tabloyu okuyabiliyorsa modülü açarken `istanbul` yeteneğini bildir.
> 5. Canlı maçta kendi puanını kendi panelinden girmek için üç küçük işlem daha var: `canli-ac`, `canli-bak`, `canli-yaz`. Kural yazman gerekmiyor, yalnız veritabanındaki aynı adlı işlevleri senin oturumunla çağırıyorlar (KOPRU.md, "Ortak canlı maç"). Hazır olunca `canli` yeteneğini bildir.
> 6. Skoru ekrandan okuma (`ekran-oku`) için sunucuda iş yok; 1. adımdaki dosyayla gelir. Yanına `ev-sahibi/ekran-oku.ts` dosyasını da al. Ferhat'ın bilgisayarı okurken senin panelin skoru canlı gösterir, bir şey yapman gerekmez.
> Bunları yapana kadar gezegen, dart ve telsiz sende aynen çalışır; İstanbul'a girince "Panel güncellemesi gerekiyor" yazar. 5. adım eksikse maçı Ferhat'ın ekranından ikiniz için girersiniz.

Volkan güncelleyene kadar onun panelinden girilen maçlar sayılır, ama düello kilidini başlatmaz.

## 5. Geri alma
- Modül: GitHub'daki `geri-al` işiyle önceki sürüme dön.
- Panel: Render'da önceki yayına dön.
- Yalnız İstanbul'u kapatmak: `yayin/istanbul-geri-al.sql`. Kayıt silinmez, bütün İstanbul tabloları yeniden adlandırılır; gezegen ve dart çalışmaya devam eder.
- Yalnız sahnedeki İstanbul dünyasını kapatmak: Sahne ayarları → `istanbul_dunyasi` → `"goster": false`. Oyun sürer, eski düğme geri gelir.
- Yalnız izleyici sayfasını kapatmak: aynı dosyanın başındaki iki satır. Oyun sürer, açık davetler hemen kapanır.
- Yalnız ortak canlı maçı kapatmak: yine aynı yerdeki tek satır, ya da panelin `canli` yeteneğini bildirmemesi. Tek ekranlı maç sürer.
- Ekrandan okumayı kaldırmak: `ev-sahibi/ekran-oku.ts` içinde `EKRAN_OKU_ACIK = false`. Seçenek kaybolur, tuşla giriş sürer. Bütünüyle silmek için o dosya ve `kopru-ev.ts` içindeki üç satır yeter.
- Yeniden açmak: tablo adlarındaki `_kapali_...` ekini kaldır, `yayin/istanbul.sql`'i, ardından `yayin/istanbul-2.sql`'i çalıştır. Kayıtlar yerinde durur (yerelde sınandı).
Sıra: önce SQL (İstanbul hemen kapanır), gerekirse panel, en son modül.

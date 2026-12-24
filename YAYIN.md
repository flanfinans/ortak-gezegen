# İstanbul oyununu yayına alma

**Durum: hiçbir adım yapılmadı.** Ferhat "yayına al" deyince bu sırayla uygulanır.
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
- Yalnız İstanbul'u kapatmak: `yayin/istanbul-geri-al.sql`. Kayıt silinmez, altı tablo yeniden adlandırılır; gezegen ve dart çalışmaya devam eder.
- Yalnız sahnedeki İstanbul dünyasını kapatmak: Sahne ayarları → `istanbul_dunyasi` → `"goster": false`. Oyun sürer, eski düğme geri gelir.
- Yalnız izleyici sayfasını kapatmak: aynı dosyanın başındaki iki satır. Oyun sürer, açık davetler hemen kapanır.
- Yalnız ortak canlı maçı kapatmak: yine aynı yerdeki tek satır, ya da panelin `canli` yeteneğini bildirmemesi. Tek ekranlı maç sürer.
- Ekrandan okumayı kaldırmak: `ev-sahibi/ekran-oku.ts` içinde `EKRAN_OKU_ACIK = false`. Seçenek kaybolur, tuşla giriş sürer. Bütünüyle silmek için o dosya ve `kopru-ev.ts` içindeki üç satır yeter.
- Yeniden açmak: tablo adlarındaki `_kapali_...` ekini kaldır, `yayin/istanbul.sql`'i çalıştır. Kayıtlar yerinde durur (yerelde sınandı).
Sıra: önce SQL (İstanbul hemen kapanır), gerekirse panel, en son modül.

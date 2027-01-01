# İstanbul oyunu · ilerleme

> **Gece görevi (30.12.2026):** tek "Başlat", donma ve kopma onarımları, ses ve M tuşu, seyirci, maç bitirme, tahta geçişi, maç kaydı, kamera çevirme. Yayında (30.12.2026 18:43, 1.0.25); adımlar `YAYIN.md`, "Dokuzuncu yayın". Kararlar `KARARLAR.md`, "Gece görevi".
> Gerçek cihazda denenmedi: gerçek Cloudflare üzerinden uzun maç, iPhone'un ön/arka kamerası, Zoom, GoPro'da yırtılma, iki ayrı ev. Denemeler sahte kamera ve sahte yayın servisiyle, gerçek WebRTC ile yapıldı (`SENARYO=… node inceleme/kamera-cek.mjs`).

> **İkinci görev bitti (24.12.2026).** Görev metni: `../istanbul-oyunu-ornek/GOREV-2.md`. Yayında değil. Aşağıdaki "Sabah raporu" ilk sürüme aittir.

## On birinci yayın: daha az veri (hazır, yayınlanmadı; 01.01.2027)
- Supabase'in aylık indirme ve kayıt kotası aşıldı. Sebep: panel sunucusu maç geçmişini, dökümleri, telsizi ve gezegeni değişmese de iki saniyede bir baştan okuyordu.
- [x] Değişiklik imzası ve anlık kanal (`yayin/istanbul-11.sql`, `ev-sahibi/anlik.py`), panelde bellekteki kopyalar (`ortak_alan.py`, `izle_sunucu.py`, `kamera.py`), modülde `src/istanbul/iz.ts`.
- [x] Denemeler: `npm run dene:anlik` (izinler, baştan sona set, üç seyirci, tam kesinti, yalnız kanal kesintisi, susan kanal), `panel:api`, `dene:sql`, `dene:sizma`, tarayıcı denemeleri. Ölçüm: `inceleme/egress-olc.mjs`, sonuçlar `YAYIN.md`.
- [ ] Yayın: `Istanbul-Yayinla-22.command`. Gerçek Realtime ve gerçek Volkan paneli yerelde denenemedi.

## Onuncu yayın: Autodarts'ta kim kim (yayınlandı: 31.12.2026 11:23, 1.0.26; gerçek maçta denenmedi)
- Gerçek denemede puanlar öbür kişiye yazıldı, sıra ve adlar görünmedi. Kodda bulunan nedenler: "Deneme maçı" ekranı eşleme yoksa listedeki ilk oyuncuyu ekranı açan kişi sayıyordu (Autodarts listeyi atış sırasına göre dizer); ilk hal görülmüyordu (site onu ayrı istekle alıyor, eklenti yalnız canlı kanalı dinliyordu); soru, ilk oyuncuyu Ferhat diye öneriyordu ve cevap kalıcıydı. O akşam hangisinin yaşandığı kayıtla doğrulanmadı.
- [x] Eşleme ve sıra (`src/ortak/istanbul/autodarts.ts`, `oto.ts`), "Bu kim?", "Oyuncuları değiştir" (`src/istanbul/mac/Esleme.tsx`), `yayin/istanbul-10.sql`, eklenti 1.4.1.
- [x] Denemeler: `npm test`, `dene:sql` (TS ile SQL aynı), `dene:autodarts` (sahte site, Autodarts verisinin bilinen biçimi), `panel:api` (gerçek sunucu, iki oturum).
- [ ] Yayın: `Istanbul-Yayinla-21.command`. Gerçek Autodarts maçında denenecek; Autodarts'ın misafir oyuncu alanı gerçek maçtan görülmedi.

## Üçüncü görev (24.12.2026)
Görev metni: `istanbul-oyunu-ornek/GOREV-3.md`. Yerel dal `istanbul-oyunu`, hiçbir yere gönderilmedi.

- [x] 5c görüntü kırılması
- [x] 5b küçük düzeltmeler, 5d deneme çubuğu
- [x] 5g ortak canlı maç, 5e ve 5f ekrandan okuma
- [x] 1–5 ortak sahnede İstanbul dünyası
- [x] 6 teslim: `teslim-3/`, `YAYIN.md`, `Istanbul-Deneme.command`

### Nasıl bakılır
`Istanbul-Deneme.command` dosyasına çift tıkla. Ortak gezegen açılır, arkasında İstanbul durur; dokununca uçulur. Alttaki "Deneme" çubuğu örnek olayları başlatır. Şehre doğrudan girmek için adresin sonuna `?istanbul=1` yaz.

`teslim-3/` klasöründe: `gunduz.png`, `gece.png`, `gunduz-yakin.png`, `gece-yakin.png`, `genis-gunduz.png`, `genis-gece.png` (5120×1440), `telefon-gunduz.png`, `telefon-gece.png`, `ucus-gunduz.mp4`, `ucus-gece.mp4`, `ucus-telefon.mp4` ve 5c'nin önce/sonra kayıtları.

### Üçüncü görev · eksik kalanlar
- Ekrandan okuma gerçek Autodarts penceresiyle canlı maçta denenmedi; örnek görüntüler ve sahte skor ekranıyla denendi.
- Görüntü kırılması ölçümle düzeldi; Odyssey ekranında gözle bakmak Ferhat'a kaldı.
- Gerçek iPhone'da denenmedi; telefon sonuçları Mac'te telefon boyu pencereden.
- Ortak canlı maç iki ayrı pencereyle, aynı Mac'te denendi; iki ayrı evden, gerçek Supabase üzerinden denenmedi.
- `Istanbul-Deneme.command` dosyasına çift tıklama denenmedi (görev `open` komutunu yasaklıyor); yazımı ve açtığı sunucu denendi.
- Panel tarafındaki yeni işlemler yazılmadı, SQL çalıştırılmadı, hiçbir şey yayınlanmadı. Adımlar `YAYIN.md` içinde.

### 1–5 · Ortak sahnede İstanbul dünyası
- Ortak gezegenin arkasında, ondan büyük, üstü düz bir maket. Kıyı, tepeler, bina yoğunluğu, semt sınırları, simgeler ve vapur hatları oyunun gerçek harita verisinden küçültüldü (`node scripts/istanbul/dunya.mjs` → `varliklar/dunya.bin` 450 KB, `dunya-renk.webp` 79 KB).
- Ferhat'ın semtleri altın ve yuvarlak bayraklı, Volkan'ınkiler kırmızı ve baklava bayraklı. Semt el değiştirince makette de değişir. Üstünde "İstanbul", altında "Ferhat 21 · Volkan 19", varsa ayın başkanı.
- Dokununca uçuş (2,6 sn), bulut, gerçek şehir. Dönüşte aynı yol tersinden; kamera bırakılan yere döner. Büyük düğme sağ üstte küçük kısayol oldu, aynı uçuşu başlatır. "Hareketi azalt" açıksa uçuş yerine kısa geçiş.
- Sahne İstanbul varken geniş açılır (arkada İstanbul, önde gezegen, yanlarda ateş dünyaları). "Gezegene dön" eskisi gibi yakına gelir.
- 'istanbul' yeteneği olmayan panelde dünya hiç çizilmez, eski düğme durur.
- Dört görüntü turu yapıldı: gündüz, gece, 5120×1440, telefon dik. Baştan sona sınama: `node inceleme/dunya-cek.mjs dene` (dokunma, sürükleme, klavye, dönüş, sahiplik değişimi, yapı kurma, ayardan kapatıp açma, eski panel, hareketi azalt, telefon): hepsi tamam.

Hız (bu Mac, Chrome; aynı bakış, `node inceleme/dunya-cek.mjs hiz`):

| Ekran | Kare aralığı, önce → sonra | Bir karenin çizimi, orta değer | Çizim çağrısı | Üçgen |
|---|---|---|---|---|
| 5120×1440, oran 1 | 16,7 → 16,7 ms (en uzun 16,8) | 1,9 → 2,6 ms | 278 → 298 | 294 bin → 534 bin |
| 1512×945, oran 2 | 16,7 → 16,7 ms (en uzun 16,8) | 1,8 → 2,4 ms | 278 → 298 | 294 bin → 534 bin |
| 390×844, oran 3 (Mac'te telefon boyu) | 16,7 → 16,7 ms (en uzun 16,8) | 1,5 → 1,7 ms | 264 → 284 | 271 bin → 343 bin |

- İlk açılış: sahne 352–391 ms'de hazır (İstanbul yokken), 355–356 ms (varken). Dünya yarım saniye sonra yüklenir; o sırada en çok bir-iki kare 33 ms sürüyor.
- Giriş ve çıkış uçuşu 59,6–59,8 kare/sn. Dokunuştan 3 saniye sonra şehir hazır, 4,4 saniyede bulutlar tamamen kalkıyor (yerel sunucuda; internetten ilk giriş daha uzun sürer, o sırada bulutların üstünde ilerleme çizgisi durur).
- Mac aynı anda dört video parçası işlerken ortak sahne yine 60 kare/sn; uçuş 30–44 kareye düşüyor ve şehir geç geliyor (5–17 sn). O sırada bulutlar kapalı kalıyor, boş ya da siyah ekran çıkmıyor.
- Gerçek telefonda ölçülmedi.
- Yolda bulunan üç kusur düzeldi: sahne ayarlarında hiç kayıt yokken yapılan ilk değişiklik sayfa yenilenene kadar görünmüyordu; simülatör maçında düello teklifi ara sıra hiç açılmıyordu (araya atış giriyordu); deneme çubuğu dizüstü genişliğinde iki satıra taşıp oyunun altını örtüyordu.
- Son kontrol (24.12.2026): 191 birim testi, Python kural vektörleri, SQL, iki panelli maç (masaüstü ve telefon), ekrandan okuma, deneme çubuğu (üç boy), izleyici, hava ve olay, ev ağı: hepsi tamam. İki panelli maç testi 6 koşudan birinde ekran görüntüsü alırken zaman aşımına uğradı; o sırada Mac'te başka bir iş video işliyordu, sonraki 4 koşu temiz.

### 5e ve 5f · Skoru ekrandan okuma
- Hazırlık ekranında "Ekrandan oku" seçeneği var. Ferhat skor penceresini kendisi seçer, okuyucu puan kutularını kendi bulur, Ferhat gördüğünü onaylayıp başlatır. "Autodarts: izin bekleniyor" satırı durur, seçilemez.
- Okuyucu puanı ve sırayı bu bilgisayarda okur. Görüntü cihazdan çıkmaz, diske yazılmaz, yalnız puan ve oklar saklanır.
- Emin olmadığı turu yazmaz, sorar. Pencere kapanırsa maç durmaz, tuşla girişe döner; yeniden bağlanınca kaldığı yerden sürer.
- Sahte skor ekranıyla 48 tam maç, 4985 tur (kopma, düzeltme, geri alma karışık): **yanlış yazılan tur 0**, 148 kez sordu. Komut: `node inceleme/ekran-mac.mjs 48`.
- Örnek gerçek ekran görüntüleri: 4 maç ekranının 8'er değişik hali 32/32 doğru. İstatistik sayfasını skor sanmadı.
- Gerçek pencere paylaşımıyla uçtan uca bir tam maç: iki panel aynı skoru gösterdi, en uzun fark 1,7 saniye, 0 soru, sonuç aynı, tek kayıt. Komut: `node inceleme/okuma-cek.mjs`.
- **Denenmeyen:** gerçek Autodarts penceresiyle canlı maç. Autodarts'a bağlanma izni yoktu; ilk gerçek deneme Ferhat'ta. Ekran düzeni örneklerden çok farklıysa "Kendin bul" ya da elle kutu çizme gerekir.
- Kendin denemek için: Deneme → Canlı maç → "Sahte skor ekranı".

### 5g · Ortak canlı maç: iki panel, bir maç
- Bir panel maçı başlatır, öbüründe "Maça katıl" çıkar. Sıra kimdeyse yalnız onun tuşları açık; öbüründe "Sıra Volkan’da" yazar. Üçüncü ekran "Yalnız izle" ile girer.
- Üç pencereyle baştan sona maç oynandı (`node inceleme/iki-cek.mjs`, hepsi tamam): kopma ve geri dönme, sayfa yenileme, onaylı ve onaysız düzeltme, üç cihazdan aynı anda basma, 3-3'te düello, üç cihazdan aynı anda kaydetme (tek kayıt, tek ödül).
- Gecikme: 0,7–1,3 saniye (rakamın 0,6 saniyelik bekleme payı içinde).
- Telefonda dik ekran, rakibin gitmesi, tek ekrana geçiş, dönüş, maçı birlikte bırakma: `node inceleme/iki-cek.mjs .yerel-arac/iki telefon`.
- Kopan ve cevabı kaybolan ağda 80 tam maç: çift yazma ya da sıra bozulması yok (`testler/istanbul-ortak.test.ts`).
- SQL yazıldı, gerçek veritabanına dokunulmadı. Yerel boş kopyada 24 maç, 3481 rastgele adım: TypeScript kurallarıyla birebir aynı.
- Kendin denemek için: `Istanbul-Deneme.command` → Deneme → Canlı maç → "Volkan’ın ekranını aç". "Bağlantıyı kes" kopmayı dener.

### 5b ve 5d · Küçük düzeltmeler ve deneme çubuğu
- Hava kutusu: yazı ile harita ayrı yerden besleniyordu, artık tek işlevden çıkıyor (`sahneHavasi`). Kar yağarken "-1° kar yağışlı" yazar; açık hava seçilince büyük yazı "Açık hava", küçüğü "Gerçekte 9° …".
- "Altıncı oyun": hata değildi, serinin adıydı (6. serinin 8. maçı); gerçek maçta da böyle yazıyordu. Karışmasın diye canlı maçta artık "6. seri · 8. maç".
- Maç içi düello 0-0'da yalnız deneme düğmesiyle açılıyordu. Sınama 400 maçta bütün skorlara baktı: yalnız 3-3 ve 4-4. Deneme düğmesi de artık maçı 3-3'e getiriyor, teklifi asıl akış açıyor.
- Teklif açıkken arkada "100" yazısı çıkmaz; büyük kutlama gelirse teklif o bitene kadar bekler. "Ferhat kabul" yazısı sarı üstünde beyazdı, koyu oldu.
- Galata Köprüsü'nün mor yolu 5c'de düzeldi.
- Deneme çubuğu: dört grup, aynı anda biri açık, tek dolu düğme, tek satır açıklama. İşe yaramayan düğme soluk ve basınca nedenini söyler. "Küçült" ile tek dokunuşta kapanır; oyunun üstüne hiç binmez. Deneme: `node inceleme/cubuk-cek.mjs` (masaüstü, 5120×1440, telefon; 28 madde).

### 5c · Görüntü kırılması, önce ve sonra
Ölçü: 5120×1440, oran 1. Kamera dört yolda çok yavaş oynar, dünya durur; art arda üç karede gidip gelen pikseller sayılır (on binde). "İdeal", aynı yolun piksel başına 16 örnekli hali: hareketin kendi doğal payı. Sonuç ideale eşit ya da altındaysa titreme kalmamış demektir.

| Yer (gündüz) | Önce kaydır / döndür / yaklaş / uç | Sonra | İdeal |
|---|---|---|---|
| Ortaköy yakın | 95 / 70 / 143 / 309 | 63 / 25 / 84 / 204 | 57 / 38 / 97 / 231 |
| Ortaköy | 47 / 74 / 73 / 162 | 19 / 26 / 42 / 102 | 24 / 41 / 47 / 116 |
| Levent | 274 / 123 / 418 / 623 | 174 / 46 / 305 / 480 | 198 / 72 / 337 / 523 |
| Maslak | 269 / 71 / 346 / 537 | 167 / 24 / 208 / 379 | 169 / 37 / 235 / 415 |
| Esentepe | 457 / 286 / 547 / 830 | 286 / 149 / 366 / 614 | 304 / 186 / 400 / 654 |
| Şişli | 218 / 171 / 441 / 734 | 110 / 56 / 307 / 573 | 96 / 69 / 336 / 603 |
| Ataşehir | 392 / 192 / 622 / 927 | 183 / 47 / 383 / 639 | 229 / 101 / 472 / 747 |
| 15 Temmuz yakın | 28 / 48 / 56 / 92 | 5 / 19 / 24 / 52 | 13 / 27 / 36 / 70 |
| 15 Temmuz | 141 / 84 / 164 / 306 | 91 / 34 / 113 / 234 | 98 / 50 / 124 / 253 |
| 15 Temmuz yolu | 39 / 35 / 90 / 81 | 24 / 4 / 46 / 69 | ölçülmedi |
| FSM | 177 / 53 / 354 / 501 | 108 / 15 / 281 / 415 | 123 / 29 / 295 / 436 |
| Yavuz Sultan Selim | 70 / 18 / 77 / 130 | 29 / 5 / 50 / 93 | ölçülmedi |
| Galata Köprüsü | 86 / 63 / 176 / 270 | 43 / 19 / 127 / 197 | ölçülmedi |
| Haliç metro köprüsü | 140 / 76 / 172 / 293 | 94 / 32 / 127 / 218 | 107 / 46 / 142 / 252 |
| Şehrin geneli | 54 / 39 / 167 / 346 | 13 / 4 / 100 / 262 | 28 / 23 / 134 / 318 |

Gece: Levent 412/339/574/808 → 274/146/443/639 (ideal 296/188/466/664) · Ataşehir 588/454/861/1125 → 323/165/584/872 (ideal 366/196/613/900) · Ortaköy 78/209/110/265 → 29/109/57/163 (ideal 37/130/63/186) · 15 Temmuz 255/229/280/435 → 176/117/187/334 · Galata 131/184/259/359 → 69/78/189/267 · genel 542/356/882/1147 → 273/83/663/955 (ideal 325/178/730/1023).

- Kare süresi (ekran kartı dahil, orta değer): Ortaköy 16,2 → 10,5 ms · Levent 15,8 → 11,0 · Ataşehir 15,4 → 12,0 · 15 Temmuz 18,6 → 12,2 · Yarımada 9,3 → 9,0 · genel 7,5 → 6,8. Yedi uçuşta 60 kare; toplam 4 kısa takılma, en uzunu 67 ms.
- Kayıt: `teslim-3/kirilma-once-sonra-gunduz.mp4` ve `-gece.mp4` (sol önce, sağ sonra; gerçek piksel).
- Bu ölçü yalnız bu Mac'te Chrome'un otomatik penceresinde alındı; Odyssey ekranında gözle bakmak Ferhat'a kaldı.
- Komutlar: `node inceleme/kirilma.mjs <etiket> 5120 1440 1 hepsi gunduz`, `node inceleme/once-sonra.mjs <eski-kopya> <yerler> gunduz`, `node inceleme/sure.mjs 5120 1440 1`.

## İkinci görev · aşamalar
- [x] 1 Kurallar: döküm, fırsatlar, kartlar, başkanlık, olaylar, izleyici evi, rozetler (TS + Python + vektör)
- [x] 2 Canlı maç ekranı, elle giriş, simülatör, kutlamalar, televizyon modu
- [x] 3 Fırsat ve şans kartı ekranları
- [x] 4 Şehir görseli (20'den fazla semt, 5 tur; Mac'te 3024×1890'da 60 kare/sn)
- [x] 5 Rozet vitrini, başkanlık töreni, Defter
- [x] 6 İzleyici sayfası (QR, bağlantı, seçim, kötüye kullanım testleri; `node inceleme/izle-cek.mjs` baştan sona dener)
- [x] 7 Hava, olaylar, haber bandı, sokak görüntüsü (`node inceleme/yasayan-cek.mjs` baştan sona dener; toplama betiği örnek veriyle denendi; canlı kaynağa izin yoktu, yanlışlıkla iki hava isteği gitti, KARARLAR.md)
- [x] 8 Telefon denemesi (ev ağı), akıcılık, hata kontrolü (`Istanbul-Telefon-Deneme.command`, `node inceleme/ev-agi-cek.mjs`; gerçek iPhone ile henüz denenmedi)
- [x] 9 Teslim: deneme çubuğu, `teslim-2/` (12 görüntü, 92 saniyelik kayıt), YAYIN.md, SQL, rapor

### İkinci görev · eksik kalanlar
- Gerçek iPhone'da denenmedi; hız ve bellek bilinmiyor.
- `Istanbul-Deneme.command` son değişiklikten sonra çalıştırılmadı (komuta izin çıkmadı). Yazımı denetlendi; açtığı deneme sunucusu ve sayfa ayrıca denendi.
- Haber kaynakları kapalı, hava ve olay toplama zamanlanmadı. Canlı kaynağa izin yoktu; yanlışlıkla iki hava isteği gitti (KARARLAR.md).
- SQL gerçek Supabase'de çalıştırılmadı; bu Mac'teki boş Postgres'te sınandı (`node inceleme/sql-dene.mjs`).
- Panel tarafı (izleyici yolu, yeni işlemler) yazılmadı; yapılacaklar `YAYIN.md` içinde. Panel kopyasına dokunulmadı.

### İkinci görev · komutlar
- Teslim görüntüleri `node inceleme/teslim-2.mjs resim`, kayıt `node inceleme/teslim-2.mjs kayit`

Dal: `istanbul-oyunu` (yalnız bu bilgisayarda; hiçbir yere gönderilmedi). Görevin tam metni: `.yerel-arac/GOREV.md` (depoya girmez).

## Sabah raporu (24.12.2026)
**Oyun baştan sona oynanıyor. Yayında değil; yalnız bu Mac'te deneme olarak açılıyor.**

### Nasıl denenir
1. Finder'da `ferhat-ofis` klasöründeki **Istanbul-Deneme.command** dosyasına çift tıkla. Tarayıcı açılır.
2. Şehir açılmazsa üstteki **İstanbul** düğmesine bas.
3. Alttaki deneme çubuğunda "Maç kazandım", "Otel kap", "Düello" düğmeleriyle her şeyi dene. Veriler uydurmadır, gerçek kayıtlara dokunmaz.

Önce bakmak istersen: `ortak-gezegen/teslim/` içinde 10 ekran görüntüsü ve 62 saniyelik oyun kaydı var.

### Ne bitti
- Tapu kartı, ödül seçimi, otel kapma, düello, simge yapı seçimi ve kazanma sahneleri.
- Mal varlığı, geçmiş, semt arama, sahiplik haritası, "Sen yokken şu kadar olay oldu" izlemesi, gezegene dönüş.
- Ortaköy-Bebek hattında yaklaşık 5 eleştiri ve düzeltme turu: suda yansıma, meydan taşı, masalar, banklar, tekneler, kıyı evleri, Kuruçeşme'deki ada.
- Şehir genelinde yeşil alanlar, göller, çatı renkleri, gece pencereleri ve köprü ışıkları düzeltildi. Gündüz, gün batımı ve gece seçilebiliyor.
- `YAYIN.md` (yayın adımları), `KARARLAR.md` ve `VARLIKLAR.md` (kaynaklar) yazıldı.

### Ölçülenler (bu Mac, Chrome)
- 3024×1890 çözünürlükte saniyede 60 kare. 7 kamera uçuşunda toplam 4 kısa takılma oldu, en uzunu 0,1 saniye.
- Yavaş harekette titreyen nokta oranı en kötü yerde (Ortaköy) on binde 5.
- Şehir yerel dosyadan 1 saniyenin altında açılıyor. İnternetten açılış ölçülmedi.
- Kural testleri: 76 geçti, 0 kaldı.

### Eksik kalanlar
- **Gerçek iPhone'da denenmedi.** Telefon boyunda yalnız bu Mac'teki Safari motoruyla (WebKit) denendi; akış çalıştı. Telefonda hız, bellek ve açılış süresi bilinmiyor.
- En özenli yerler Boğaz hattı, tarihi yarımada, Taksim, Şişli ve Kadıköy. Dış ilçeler (Silivri, Çatalca, Şile, Arnavutköy, Esenyurt, Tuzla, Pendik gibi) sade; hepsine tek tek bakılmadı.
- Uzak gökdelenler gündüz düz gri-mavi duruyor. Topkapı'nın doğusunda düz koyu yeşil bir parça var.
- Birçok binanın gerçek yüksekliği bilinmiyor, tahminle dolduruldu.
- `Istanbul-Deneme.command` dosyasına çift tıklama denenmedi; açtığı deneme sunucusu ve sayfa denendi.
- Görüntüler istenen `~/Movies/istanbul-oyunu` klasöründe değil: o kopyalamayı içeren komut izin almadı, `teslim/` klasörüne kondu.

### Yayın için senden gerekenler
- Supabase'e giriş ve `yayin/istanbul.sql` için onay. Dosya hiç çalıştırılmadı; bazı sütun adları tahmin, başındaki ön kontrol bunu gösterir.
- Yayın onayı. Panel kopyasındaki `semtler.json` eski; yayından önce eşitlenecek (o klasöre dokunma dediğin için yapılmadı).
- Volkan'ın kendi panelini güncellemesi. Ona gidecek hazır metin `YAYIN.md` içinde. O zamana kadar onda "Panel güncellemesi gerekiyor" yazar.

### Çelebi deneme araçları (WebKit)
- Onarıldı. `webkit-2104` ve `webkit-2413` ikisi de duruyor; ikisi de açılıp basit bir sayfa gösterdi. Çelebi'nin kendi deneme betikleri çalıştırılmadı.
- Not: kurulum komutu indirdiği paketi açarken takıldı (büyük olasılıkla eski Playwright 1.49 ile Node 26 uyuşmuyor). Aynı komutun indirdiği paket elle açıldı. Bir daha gerekirse aynı yol izlenmeli.

## Aşamalar
- [x] Hazırlık, kurallar, bütün İstanbul, arayüz ve sahneler
- [x] Ortaköy-Bebek kalite turları, şehir geneli düzeltmeler, Mac'te akıcılık ve titreme ölçümü
- [x] Teslim dosyaları (`teslim/`, depoya girmez)
- [ ] Gerçek iPhone denemesi
- [ ] Yayın (Ferhat'ın onayı bekleniyor)
- [ ] Dördüncü görevden kalan (24.12.2026, Ferhat işi kısa kesti): yayın kartı, tarayıcıyla uçtan uca ve üç ara durum sınaması, boyut ve ilk açılış ölçümü, ek görüntüler, `ORTAK_ALAN.md`/`schema.sql`/`KOPRU.md`/`KARARLAR.md` güncellemesi yapılmadı.

## Komutlar
- Tip denetimi `npm run denetle` · test `npm test` · derleme `npm run derle`
- Veri hattı `sh scripts/istanbul/hepsi.sh [zemin|paket]` (~2 dk) · simge modelleri `node scripts/istanbul/simge.mjs` (model değişince)
- Görüntü: `ORNEK=1 node inceleme/sehir-cek.mjs '[{"ad":"o1","x":1000,"z":-500,"uz":420,"az":-30,"eg":24,"olc":1}]'` → `.yerel-arac/inceleme/sehir/`
- Akıcılık `node inceleme/hareket.mjs akis 1512 945 2` · titreme `node inceleme/hareket.mjs titreme 1512 945 2` · oyun kaydı `node inceleme/kayit.mjs <cikti.mp4>`
- Hata ayıklama: `node inceleme/dene.mjs '<js>'`
- `semtler.json`, `oranlar.json` ya da `kurallar.ts` değişince `node scripts/panel-esitle.mjs <panel>`; **şu an gerekiyor**, yayın onayıyla yapılacak.

## Beşinci görev (GOREV-5, 25.12.2026 başladı; yayın ve push yok)
Sıra: 7 → 7b → 7c → 7d → 7e → 7f → 7g → 7h → 1 → 6 → 5 → 2 → 7i → 7j → 3 → 4.
- [x] **7 Davetler.** Kaybolmanın sınamayla üretilen iki nedeni: (1) atış yokken "Maçı bırak" daveti sormadan ve iz bırakmadan kapatıyordu; (2) kapanan maçın sürüm numarası yeni davetinkiyle çakışınca öbür panele "değişmedi" gidiyor, yeni davet hiç görünmüyordu. Ayrıca kart yalnız İstanbul açıkken yoklanıyordu. Artık yoklama `ana.tsx`te, liste her iki ekranda; sürüm maçtan maça artar; kapanış nedeni bir gün durur. Sınama: `testler/istanbul-davet.test.ts`, `node inceleme/davet-cek.mjs [klasör] [telefon]`. SQL: `yayin/istanbul-2.sql`.
- [x] **7b Maç ortasında onay yok.** Düello ve kira riski sorulmadan işler; düelloda ilk ok atılana kadar "İtiraz et" (`t: 'itiraz'`, tek ekranda `tur: 'itiraz'`), süre ve `beklemeSaniye` yok. Önceki tur düzeltmesi hemen işler, `duz` alanıyla bildirilir, `t: 'duzelt-geri'` geri alır. Yalnız atışlı maçı iptal sorulur. Eski SQL ile: her panel kendi adına kendiliğinden kabul eder. Ölçüm (`node inceleme/olcum.mjs 7b`, 200 set, 5 tohumun ortalaması; eski düzende iki tarafın %50 kabul ettiği varsayım): düelloyla el değiştiren otel 52 → 101, kira riski olan set 120 → 173, toplam kira 1,95 M → 1,91 M (değişmedi sayılır). Oranlara dokunulmadı.
- [x] **7c–7g Yeni şehir kuralları** (kural sürümü 3). İki ev, bayraklı ve çizgili semt, "Genişle" ile satın alma ve 10 dakika geri alma, Büyük Maç, otel düellosu teklifi, özel leg, tek maç başı ekranı (`mac/MacBasi.tsx`, saf hesapları `mac/bas.ts`). Yapı bayrakları şehirde, makette ve sahibi `renkler()` ile; izleyicide bayraklı harita ve "Bu set / Bu leg" satırı. Eski `kapilan/duello/odul` kuralları kalktı; eski hamleler okunur ama işlemez. Sınamalar yeni kurala göre baştan yazıldı (140), `inceleme/iki-cek.mjs` ve `izle-cek.mjs` güncellendi, tek panel görüntüleri `inceleme/bas-cek.mjs`. Ortak açılış `inceleme/pencere.mjs`.
- [x] **7h Günlük kira ve şahsi kart** (`arayuz/kart.tsx`, hesapları `mantik.ts`: `gunGeliri`, `sonGunler`, `yarinGeliri`, `kiraAraligi`). Kart, birikenin kasaya akması, 7 gün çubukları, en çok kazandıran beş, yarın beklenen, rakibin kartı. Görüntü ve sınama: `inceleme/kira-cek.mjs`.
- [x] **1 Sıra düzeltme.** "Sıra …" yazısı, "Sıra yanlış mı?" düğmesi ya da D tuşu: sıra döner ya da son puan öbür oyuncuya geçer. Onaysız, öbür ekranda haber ve "Geri al". Atış yokken başlayan değişir (maç başı ekranında "Değiştir"). Ekran okumada sıra ayrışınca sorulur; elle çevrilen sıra geri dönmez. "Geri al" sıra çevirmeyi ve puan devrini de geri alır (`istanbul-2.sql` geri dalı).
- [x] **6 Eski maçlar.** Defterde kişi başına tek satır (dokununca set set döküm), "Eski maç ekle" (biten seri ya da süren seriyi skordan başlat), çakışma sorusu, ödendi, silme. Yeni serinin set değeri bir öncekininki. Yeni hamle `eski-odendi`; seri açılmadan yazılan başlangıç skoru `s: 'yeni'` ile ilk açılan seriye bağlanır. `istanbul-2.sql` dart kaydına bir tetikleyici ekler: eski skorla 5'e gelen seriden sonraki set yeni seri açar (bozulursa set yine kaydedilir). Kalan: gezegendeki eski Dart ekranı başlangıç skorunu bilmez, seriyi 0-0'dan gösterir. Tetikleyici gerçek dart tablosunda denenemedi (kurulumu depoda yok), yalnız benzerinde denendi.
- [x] **5 Özel atışlar.** Kural 7b–7g ile birlikte yazılmıştı; bu adımda ekran: puan girilince, o puan üç ayrı triple/double ile atılabiliyorsa 15 sn küçük düğme (basılmazsa ya da yeni atışta kaybolur), oklar okunduysa kendiliğinden. "Üç triple/double" halkası, 100 üstünde kendi kutlamasına eklenir; Big Fish'te lüfer sıçrar. İki panelde ve izleyicide aynı; izleyicide akçe yazmaz. Telefonda tuş takımının altında kalan sıra satırı da düzeldi. Sınama: `inceleme/atis-cek.mjs`. Gelire payı %4.
- [x] **2 Kim izliyor.** Maç ekranında "3 izliyor" (dokununca liste: ad, taraf, izliyor ya da çıktı · saat), kenarda "Ada izlemeye geldi / çıktı / geri geldi" (listeden kapatılır), maç sonunda kaç kişi izledi, en kalabalık an, sonuna kadar kalanlar. Daveti hangi panel açtıysa öbüründe de görünür. Sayfa kapanınca hemen, ses çıkmayınca 25 sn sonra çıktı; kısa kilitlenmede yazı çıkmaz. Kayıt 24 saat sonra silinir. Televizyonda üst üste binen küçük yazılar da düzeldi. Sınama: `inceleme/izleyen-cek.mjs`.
- [x] **7i Davetiye.** "İzleyici davet et" maçın davetiyesini hazırlar (`mac/davetiye.ts`), bağlantı `/izle?d=<görsel kodu>#<davet kodu>` olur: önizleyici davet kodunu görmez. Etiketler sunucudan düz HTML, resim `/izle/d/<görsel kodu>.jpg` (yatay 121–151 KB). Bağlantı açılınca davetiye ve "Canlı izle"; saat yazıldıysa "Maç 21.00’de başlıyor". Bir taraf 4 setteyken "Final Maçı". Kaynak görseller "Davetiye görselleri" altından yüklenir ve silinir, herkes kendi fotoğrafını değiştirir; hazır görsel fotoğraftan yeniyse o kullanılır. Karekod yalnız televizyon modunda. Görseller davet kapandıktan 12 saat sonra (maçtan en geç 14 saat) geçersiz olur. Sınama: `inceleme/davetiye-cek.mjs` (gerçek fotoğraflı çıktılar `.yerel-arac/` içinde kalır). WhatsApp'ın kendi önizlemesi yayınlanmadan denenemez.
- [x] **7j İzleyici mesajları.** İzleyici sayfasında mesaj satırı ve 6 hazır söz; maç ekranının şehir alanında ve izleyicinin haritasında baloncuk (`mac/Baloncuk.tsx`, telefonda en çok 2, öbürlerinde 4). Süzgeç, 8 sn / dakikada 5, susturma ve "Mesajları kapat" veritabanında (`ortak_istanbul_izle_mesaj`, `ortak_istanbul_davet_mesaj`), aynı kurallar `izleyici.ts` → `mesajDenetle`. Yalnız tarafını seçmiş izleyici yazar; ilk legden sonra gelen seçemediği için yazamaz. Emoji kabul edilmez. Bir saatten eski mesaj silinir. Sınama: `inceleme/mesaj-cek.mjs [klasör] [telefon]`. Yük: `python3 -B inceleme/yuk-mesaj.py <panel>`: 50 izleyicide cevap ortası 1 → 2 ms, %95 41 → 42 ms, veritabanı sorusu saniyede 3,1 → 4,5, hata 0 (yerel, 30 ms gecikmeli sahte veritabanı; gerçek sunucuda ölçülmedi). İzleyici sayfasında haritanın altındaki dev işaret kusuru da düzeldi.
- [x] **3 İzleyicilere dart tahtası.** Kaynak yalnız ekran okumanın pencere görüntüsü. `ev-sahibi/tahta.ts` tahtayı kırmızı-yeşil halkalarından bulur ve her karede denetler; `ev-sahibi/tahta-yayin.ts` değişip durulan kareyi yollar (en çok saniyede 1, 480 piksel, 60 KB). **Kesim çift halkasının hemen dışından:** rakam çemberine binen koyu bir bildirim tahtadan güvenle ayrılamadı, o yüzden çember hiç gönderilmez, rakamları izleyici sayfası yazar. Örnek görüntülerde (Unicorn fotoğrafı ve Winmau çizimi) 1.584 yapay bildirimin hepsi yakalandı (`inceleme/tahta-ornek.mjs`). Uçtan uca `inceleme/tahta-cek.mjs`: ok ekrana düşünce izleyicide görünme ortası 0,9 sn, en uzunu 2,0 sn (yerel; gerçek sunucuda ağ payı eklenir). Yük (`inceleme/yuk-mesaj.py`): 50 izleyicide saniyede yaklaşık 300 KB, veritabanı sorusu 3,0 → 3,6. Yedek tahta okunan oklarla çizilir; kapatılınca da oklar gider. Ok adı artık her harfi güvenle okunduysa ve toplamı tutuyorsa yazılır. Genel kapatma: `kopruTipleri.ts` → `TAHTA_YAYINI_ACIK`. SQL bölüm 8. Gerçek Autodarts ekranında canlı denenmedi.
- [x] **4 Kademeli kutlamalar.** `src/istanbul/mac/kademe.ts`: 100–119 ışıkla yazılan puan ve tek halka (1,25 sn) · 120–139 Boğaz dalgası ve iki çeşme (1,6) · 140–159 üç küçük fişek ve köprü ışıkları (2,1) · 160–179 lale, martı, yıldız ve dönen Kız Kulesi feneri (2,6) · 180 bütün ekran, bir adım büyütüldü (5,8). Her kademenin üç çeşidi sırayla gelir. 170 "Big Fish" gösterisini korur. İzleyicide legi bitiren atışta yalnız bitiriş görünür. Akıcılık: işlemci yaklaşık 3 kat yavaşken telefon boyunda bütün kademeler saniyede 59–61 kare (en uzun tek kare 180'de 117 ms); gerçek zayıf telefonda ölçülmedi. Sesin toplam gücü 12 → 40 → 70 → 224 → 497 (`inceleme/ses-olc.mjs`). Görüntü ve video: `inceleme/kutlama-cek.mjs`.
- [x] **Kapanış (25.12.2026).** `teslim-5/` görselleri ve videoları, `KARARLAR.md`, `KOPRU.md`, `YAYIN.md` (ikinci yayının adımları). `inceleme/panel-api.mjs` yeni kurallara uyarlandı: gerçek panel sunucusu, iki SQL ile ve yalnız ilk SQL ile (`ilk`) baştan sona geçer. Yayın, push, Supabase ve Render'a dokunulmadı.
- Denenemeyen: gerçek Autodarts penceresinde canlı tahta yayını · gerçek dart tablosundaki seri tetikleyicisi · WhatsApp önizlemesi · gerçek zayıf telefonda akıcılık. Çalıştırılmayan eski betikler: `mac-senaryo`, `kayit`, `teslim-2`.

## Dördüncü yayın (27.12.2026)
- [x] Birinci aşama yazıldı ve bu Mac'te sınandı: tek tuş, süren maç, dokunmadan leg geçişi ve kayıt, kalıcı sohbet, sesler, küçük ekran, eşit yetki, değişiklik kaydı, bekleyen okuma düzeltmesi.
- [x] Sızma denemesi: Volkan'ın, seyircinin ve oturumsuz birinin yetkisiyle panelin bütün yolları ve veritabanının bütün tabloları denendi, ofis verisi çıkmadı.
- [x] Yayın (27.12.2026 15:36): modül 1.0.20 (6e4e948), panel 392eff7. SQL sonucu: yedekteki maç 29, sohbetteki eski mesaj 0. Gerçek maçta denenmesi bekleniyor.

## Beşinci yayın (ikinci aşama: Autodarts bağlantısı, 27.12.2026)
- [x] Yazıldı ve bu Mac'te sınandı: eklenti (`eklenti/`), skorun gelişi (`src/istanbul/mac/autodarts.ts`, `src/ortak/istanbul/oto.ts`), veritabanı (`yayin/istanbul-5.sql`), panelin `/izle/skor` yolu, ayar ve hesap eşleştirme.
- [x] Uçtan uca deneme gerçek eklentiyle, sahte Autodarts sayfasıyla ve iki evle: `npm run dene:autodarts`, `dene:autodarts:kisa` (ayar maç ortasında kapanır). Denemeler `dist`i açar: önce `npm run derle`.
- [x] Sızma denemesi eklentinin anahtarıyla da yapıldı, ofis verisi çıkmadı.
- [x] Yayındaki sürümde bulunan hata düzeltildi: ekrandan okurken bağlantı koparsa iki okuma art arda gelince okuyucu yeni skoru öğrenmiyor, biten turu kaçırıp soruyordu (`ortak.ts` → `sonIs`). `dene:surdur` art arda beş kez geçti.
- [x] Bağlantı maç ortasında kapatılınca tuşlar gelir, pencere seçtirilmez; telefonda düğmeler ve yer adı üst üste binmez.
- [x] Autodarts ana yol oldu (Ferhat, 27.12.2026 akşamı): bağlantı açık başlar, "Başlat"ın altında bağlı bilgisayar yoksa "Bağla" durur, ekrandan okuma yalnız bağlantı kapalıyken yedek diye görünür.
- [x] Yayın (27.12.2026 20:45): modül 1.0.21 (4f49ecf), panel f9b0c70, `istanbul-5.sql`.
- [ ] Gerçek Autodarts maçında birlikte deneme. Çalışmazsa ayardan kapatılır, tuşla giriş ve yedek ekran okuma kalır. Gerçek hesapta görülmeden bilinemeyenler: maç verisinin gerçek biçimi, telefondan başlatılan maçın bilgisayardaki tahta sayfasında kendiliğinden açılması.

## Altıncı yayın (27.12.2026)
- [x] Yazıldı ve bu Mac'te sınandı: sekme kapanınca haber, öne getirme, büyük "Autodarts'ı aç" düğmesi, alınmayan maçın nedeni, "Deneme maçı", eklenti 1.2.0, `yayin/istanbul-6.sql`. Deneme: `npm run dene:autodarts:ac` (yüklü uygulama penceresi ve açılır pencere engeli dahil).
- [x] Yayın (27.12.2026 21:46): `Istanbul-Yayinla-17.command`, modül 1.0.22 (438bd20), panel c2cdc40.
- [x] Gerçek hesapta denendi (Ferhat, 28.12.2026): Autodarts bağlantısı gerçek maçta sorunsuz çalıştı.

## Yedinci yayın (28.12.2026)
- [x] Seyirci sayfası yenilendi: ilk ekranda leg skoru, kalan puanlar, üç ok kutusu, çizim tahta, sohbet, yazma kutusu; harita altta. Oklar tek tek, bitiriş yolu boş kutularda, tahtada numaralı noktalar, klavye açılınca ince şerit. Hazır mesaj düğmeleri kalktı, 120 harf ve emoji.
- [x] Okun yeri eklentiden seyirciye: `nokta.ts` → `istanbul-7.sql` → `izleyici-yay`. Eklenti 1.3.0. Aynı tahta maç ekranında ve deneme maçında (`OkTahtasi.tsx`).
- [x] Denemeler: `npm run dene:seyirci` (12 ekran boyu, klavye taklidi, Safari'nin motorunda düzen), `dene:autodarts` (eklentiden seyirciye uçtan uca), `dene:mesaj`, `dene:sql`.
- [x] Yayın (28.12.2026 12:01): `Istanbul-Yayinla-18.command`, modül 1.0.23 (8f9e5d9), panel 17f56e5.
- [ ] Gerçek telefonda bakılacak: klavye (iPhone Safari, Android Chrome, WhatsApp içi). Bu Mac'te Xcode yok, yalnız taklit edildi.
- [ ] Gerçek maçta bakılacak: noktaların yeri. Ölçek ve yön herkese açık gerçek atış kayıtlarıyla doğrulandı, kendi maçımızın konumlu kaydı yok.
- Denemeler: `npm run dene:basla`, `dene:iki`, `dene:okuma`, `dene:surdur`, `dene:sayfa` ve `package.json`'daki öbürleri.

## Yarıda bitirilen maçın skoru (30.12.2026; dokuzuncu yayının içinde)
- [x] "Skor kaydedilsin mi?", "Yine de kaydet" (24 saat), Geçmiş'te "yarıda bitti"; ayrı tablo `ortak_istanbul_yarim` (`istanbul-9.sql`). Denemeler: `SENARYO=bitir node inceleme/kamera-cek.mjs` (gerçek panel ve veritabanı kopyası), `dene:sql`, `dene:davet`, `testler/istanbul-canli.test.ts`.
- [x] Yayın (30.12.2026 18:43): `Istanbul-Yayinla-20.command`, modül 1.0.25 (3268e13), panel 9886c4b, `istanbul-9.sql`, eklenti 1.3.1.
- [ ] Gerçek telefonda, iki ayrı evde ve gerçek Autodarts maçında denenecek.

## Sekizinci yayın (canlı kamera, 29.12.2026; yayınlanmadı)
- [x] Kamera cihazı (`src/kamera-cihaz/`), izleme (`src/kamera/`), sunucu ve yetki (panelde `kamera.py`), veritabanı (`istanbul-8.sql`), maç ekranı ve seyirci düzeni, "Kameralar" bölümü.
- [x] Denemeler: `npm run dene:kamera` (sahte kamera ve sahte yayın servisiyle uçtan uca; `SENARYO=duzen|boylar|kutla|saglam|takip|ayni`, `ayni` için `ESKI=<yayındaki sürümün dist klasörü>`), `dene:sql:kamera`, `panel:test:kamera`, `testler/kamera*.test.ts`.
- [ ] Gerçek cihazda denenmedi: iPhone 13 (ısınma, pil, kare hızı), GoPro 9, Safari'de gerçek bağlantı, farklı evler arası bağlantı (TURN), gerçek yayın servisi, gerçek kişi algılama.

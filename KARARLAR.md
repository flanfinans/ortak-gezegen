# İstanbul oyunu · küçük kararlar

Görevde açık bırakılan yerlerde verilen kararlar. Oranların hepsi `src/ortak/istanbul/oranlar.json` içindedir; oradan değişir.

## Kurallar
- Para birimi "akçe", başlangıç 100.000. Gerçek parayla hiçbir bağı yok.
- Kira, o maçın ödülünden ya da düellosundan önce ödenir. Bakiye eksiye düşmez.
- Otel kapmada izin verilen en çok sayı kendiliğinden alınır. El değiştirmeyen semtteki kapılmış oteller yerinde kalır.
- Kapılan oteller, semtin 1'den başlayan otel numaralarıdır (haritada hangi otelin kapıldığı böyle bilinir).
- Silinen maç ödülünü, düellosunu ve kirasını da götürür; sonrası yeniden hesaplanır.
- Ödüller kayıt sırasına göre uygulanır, ilk geçerli kayıt sayılır.
- Düello kilidi "ilk oyun" kaydıyla başlar; 6 saat sonra ya da maç bırakılınca düşer. Misafir maçları sayılmaz.
- Seri, bitiren maç başlangıçtan sonraysa sayılır; simge yapıyı kazanan seçer.
- 24.12.2026 00:00'dan sonraki maçlar sayılır.

## Görünüş
- Ferhat altın üstünde halka, Volkan kırmızı üstünde baklava. Renkleri ayıramayan da şekilden ayırır.
- Varsayılan aydınlık gündüz. Gün batımı ve gece ayrı düğmede.
- Simge yapılar hazır model yerine kodla kuruldu; sadeleştirilmiş yorumlardır, ölçüler gerçeğe yakındır.
- Haritada binası eksik sokaklara tahmini bina konuldu (yaklaşık 178 bin). Bina yüksekliklerinin çoğu tahmindir.
- Okul, hastane ve üniversite bahçeleri ağaçlı gösterilir; gerçek ağaç yerleri değildir.
- Kuruçeşme açığındaki ada sade bir güverte ve havuz yorumudur.

## Teknik
- Yavaş cihazda düşme sırası: su yansıması, uzak ağaç ve ayrıntı, uzak bina, en son çözünürlük (en az %75).
- Sahiplik hiçbir yerde saklanmaz; iki tarafta aynı kayıtlardan hesaplanır.
- Panel değişiklikleri ayrı çalışma kopyasındadır (`bulut-panel-istanbul`). Depo yaklaşık 90 MB büyür.

# İkinci görev (24.12.2026)

## Yeni oranlar (hepsini ben belirledim, `oranlar.json` sürüm 2)
- Şans kartı: 16 kart. 180 atan ya da tek okla bitiren çeker, maçta oyuncu başına en çok 2. Uygulanacak yer yoksa yerine 400 akçe.
- Kira riski: tutarsa kira %50, tutmazsa %150. Fark en az 2 iken sorulur. Riski alan maçı kazanırsa kendi alacağı kira değişmez.
- Bir maçın kirası kartlar ve riskle en çok üç katına çıkar.
- Fırsat kartı 25 saniye bekler, maçta en çok 3 kez çıkar, art arda iki oyunda kira riski sorulmaz.
- Şehir değeri: semt 1.000–12.000, otel 200–2.000 (değer grubuna göre), simge yapı 15.000, ev 100. Kasadaki akçe sayılmaz.
- Başkanın vergisi kiranın %10'u; başkan maçı kaybetse de alır.
- Olay etkisi 7 gün, kira %50 ile %200 arasında, en çok 12 semt.
- Ev: kirası 5 akçe, bir semtte en çok 8. İzleyici evi maç başına 1.

## Yeni kurallar
- Maçın dökümü (tur puanları) dart kaydından hemen önce ayrı bir kayıt olarak yazılır. Kart, fırsat ve rozet yalnız dökümden hesaplanır; döküm dart kaydındaki oyun sırasıyla tutmuyorsa yok sayılır, maç yine sayılır.
- Kartı kimse seçemez: maçın başlama anından hesaplanır, iki tarafta aynı çıkar. Bir maçta aynı oyuncuya aynı kart iki kez gelmez.
- Eski usul elle girilen maçta döküm olmaz: kart ve fırsat da olmaz.
- İki tarafın onayını skoru giren cihaz birlikte kaydeder. Maç skoruna ne kadar güveniliyorsa buna da o kadar güvenilir.
- Boş semtten kartla alınan otel, semt rakibin olursa kapılmış otele döner; kendisinin olursa semte katılır.
- Hiç maç oynanmadıysa ay sonunda tören yapılmaz.
- Rozetlerde skora bağlı olanlar (0-4'ten dönüş, 5-0, seri) oyundan önceki maçlar için de verilir. 180 ve tek ok yalnız dökümü olan maçlardan sayılır.
- "Bütün Boğaz semtleri": iki yakada kıyıdaki 28 semt.

## Canlı maç ekranı
- Maç açılınca şehir geceye geçer (koyu ekranla uyum), kapanınca eski ışığına döner.
- İki ve üç haneli puan kendiliğinden girer; 18 ve altındaki sayılarda Enter gerekir. Bitirişte üç ok şartsa "kaçıncı okla?" sorulmaz.
- Büyük kutlamalar: 180 5,6 saniye, 100 ve üstü bitiriş 4 saniye, maç kazanma 6,2 saniye. Yeni puan yazmak ya da Boşluk kutlamayı geçer.
- Yarım maç yalnız o cihazda saklanır. Kaydederken önce aynı başlangıçlı maç var mı bakılır; ikinci kez yazılmaz.
- Simülatör maçı yalnız deneme sayfasında, örnek veriye kaydedilebilir.
- Rakam yazı tipi cihazdakidir (DIN Condensed); olmayan cihazda dar başka bir yazı tipi çıkar.

## Kart, rozet, başkanlık, Defter
- Kart canlı maçta açılır; kayıttan sonra yalnız bir semti etkilediyse haritada kısa sahnesi oynar, öbürleri küçük şerit olarak geçer.
- Başkanlık töreni yeni ayın ilk dakikasında oluşur, oyun ilk açıldığında oynar. "Ocak 2027 başkanı", aralık sonundaki değerle seçilen kişidir.
- Maç ekranında her oyuncunun son üç rozeti görünür; bütün rozetler mal varlığı ekranındaki vitrindedir.
- Defter'deki "Ödendi" dart programındaki işaretin aynısıdır; iki dokunuş ister.
- Örnek veride 180 yoktur: rastgele kart örnek ödül planını bozardı. Simülatörle denenince rozet ve kart gelir.

## Panel kopyası (24.12.2026, Ferhat'ın kararı)
- `bulut-panel-istanbul` klasörüne bu görevde dokunulmaz (GOREV-2 §0'daki izin geri alındı). Panel tarafında gerekenler yalnız bu depoda dosya ve YAYIN.md adımı olarak durur; `panel-esitle` çalıştırılmaz.

## Şehir görseli, ikinci tur (24.12.2026)
- Haritada boş görünen yerlere tahmini otopark, okul, dükkân, park, bahçe duvarı ve tarla konuldu; gerçek yerleri değildir.
- Gökdelenlerin cephe düzeni, cam rengi ve tepe ışığı tahmindir; gerçek kulelerin birebir kopyası değildir.
- Otel çerçevesi tel kutu değil, saçak ve köşelerde ışık şerididir; yakında duvardaki ince çizgiye döner.
- Gece gökyüzü koyu lacivert, sokak lambaları sıcak sarı; ışık yoğunluğu merkezde artar.

## İzleyiciler (24.12.2026)
- Davet maçtan önce ya da maç sırasında açılır. Aynı anda tek davet geçerlidir; yenisi eskisini kapatır.
- Maç bitmezse davet en geç 12 saat sonra kapanır (maç biterse 2 saat).
- Takma ad 2–16 harf. Seçim ilk oyun bitene kadar değiştirilebilir; sonra gelen yalnız izler.
- En çok 60 taraftar. Taraftar adları maç bitince görünür, maç sürerken yalnız sayılar.
- İptal edilen davetin seçimleri sayılmaz. Evin konacağı semt maçın başlangıç anından hesaplanır, kimse seçemez.
- Simülatör maçı gerçek panelde izleyiciye açılmaz (denemede açılır).
- Sayfayı Ferhat'ın paneli sunar; davet kodu adreste "#" sonrasındadır, sunucu kayıtlarına düşmez.

## Hava, olaylar, sokak görüntüsü (24.12.2026)
- Hava yalnız görüntüdür, parayı değiştirmez. Para etkisi yalnız kayda geçen olay satırından hesaplanır.
- Sis en yoğun hâlinde bile binaları örtmez (en çok üçte iki pus). Kar çatıyı beyazlatır, bayrak ve sahiplik çizgileri açıkta kalır.
- Hava yazısına dokununca haritada açık havaya geçilir; tercih cihazda saklanır.
- Olay yüzdelerini ben belirledim: köprü kapalı 60, köprüde bakım 80, arızalı gemi 130, Boğaz kapalı 85, maç günü 130, derbi 170, konser 130, festival 160, elektrik ve su kesintisi 75, fırtına 65, yoğun kar 60, sağanak 80, ilk kar 125, sis 85, yunuslar 125. Hepsi 50–200 arasında.
- Hava olayının eşikleri: 24 saatte 5 cm kar, saatte 60 km rüzgâr, 35 mm yağmur, 4 saat 800 metrenin altında görüş.
- Süzgeç kelime köküyle çalışır ve bilerek serttir: "kaza", "yangın", "polis", "bakan", "iddia" geçen haber hiç okunmaz. İyi haberi kaçırmak kötü haberi almaktan iyidir.
- Oyuna haberin kendi sözü geçmez; başlığı kalıp yazar. Bu yüzden kişi, sanatçı ve takım adı giremez.
- Haber kaynakları kapalı geldi: adresleri ve şartları doğrulanmadı. Şimdilik yalnız hava açık.
- **Canlı kaynak denemesi yapılmayacaktı, yanlışlıkla iki istek gitti (24.12.2026, 14:46 ve 14:48).** Bu çalışmada dış sitelere erişim izni verilmemişti. Toplama betiği sınama paketine girince kendiliğinden başladı ve Open-Meteo'dan İstanbul'un havasını okudu. Giden bilgi: İstanbul'un koordinatı ve başlıkta "ortak-gezegen/1.0" adı; kişisel bilgi yok. Haber sitelerine istek gitmedi. Gelen iki dosya kullanılmıyor, `.yerel-arac/olay/arsiv/` içinde duruyor. Önlem: betik artık yalnız `--canli` yazılınca ağa çıkar, sınamalarda ağ kapalı, başlıkta proje adı yok.
- Betiğin canlı çalışması bu yüzden bilerek sınanmadı; örnek dosyalarla sınandı (`--ornek`). İlk gerçek çalıştırma Ferhat'ın izniyle: `node scripts/istanbul/olay/topla.mjs --canli --kuru`.
- Çift tıklama sokak kartını açar. Tek tıklama bu yüzden saniyenin dörtte biri kadar bekler; semt seçerken beklemez, çift tıklama da kapalıdır.
- Nokta önce adı olan sokağa oturur; otoyol ancak yakında başka sokak yoksa seçilir. Denizde kart çıkmaz.
- Dokunma izni çerçeveden panele geçmezse panel kendi düğmesini gösterir; ona dokunan açar.

## Telefon denemesi (24.12.2026)
- Ev ağı modu varsayılan kapalıdır, yalnız `Istanbul-Telefon-Deneme.command` açar. Yalnız evdeki özel adrese bağlanır, internete açılmaz.
- Telefondan yalnız okunur: davet açılamaz, izleyici olarak taraf seçilemez. Oyundaki denemeler telefonun kendi sayfasında kalır, sayfa yenilenince silinir.
- Pencere kapanınca biter; açık unutulursa 3 saat sonra kendisi kapanır.
- Ev adresi https olmadığı için telefonun tarayıcısı dosya doğrulama işlevini kapatır. Denemede aynı doğrulamayı `deneme/ozet.ts` yapar; gerçek panel https olduğundan bunu kullanmaz.
- Akıcılık bu Mac'te ölçüldü: bilgisayar boyutunda 60 kare; iPhone'un motoru (WebKit) ve ekran ölçüsüyle ortalama 14-15 ms. **Gerçek iPhone'da ölçülmedi**, telefonun işlemcisi daha yavaştır.

## Görüntü kırılması (24.12.2026, üçüncü görev 5c)
- Neden: 5120×1440, oran 1 ekranda pencere, korkuluk, askı kablosu gibi parçalar bir pikselden ince kalıyor. Kenar yumuşatma (4 örnek) bunlara yetmiyor, kamera oynayınca yanıp sönüyorlar.
- Çözüm bulanıklaştırma değil, daha çok örnek: her kare yarım pikselden az kaydırılarak çizilir, önceki kareler derinlikten bulunan eski yerinden okunup eklenir (`src/istanbul/motor/ornekleme.ts`). Netlik ideal görüntünün %97–100'ü.
- Çözünürlüğü büyütmek (1,25 kat) da denendi; kare süresini 1,5–4 ms uzattı. Sonuç onsuz da ideal düzeyde olduğu için gerek kalmadı.
- Bilgisayarda tuvalin kendi kenar yumuşatması kapandı, yerini bu aldı. Telefon eski yöntemde kaldı (piksel zaten küçük).
- Çizim sırası önden arkaya: bina, ağaç, zemin, deniz, gök. Örtülen zemin boyanmaz; kare süresi bu sayede kısaldı.
- Köprü kabloları, askılar, korkuluklar ve lamba direkleri artık modelin parçası değil, ekrana dönük şerit (`src/istanbul/motor/kablo.ts`): en az bir piksel geniş, uzaklaştıkça saydamlaşır, 14 km'ye kadar aynı liste çizilir.
- Kule pencere ızgarası aralık 5 pikselin altına inince cam tonuna döner, 2 pikselde desen kalmaz.
- Çatıdaki "kırık" şeritler cumba ve çatı penceresi üstündeki küçük örtülerdi: ana çatıdan başka renkteydiler. Artık aynı renk ve aynı kiremit boyası.
- Gece mor-pembe aydınlatma yalnız üç Boğaz köprüsünün kule ve kablolarında; yolları, Galata Köprüsü'nü ve Haliç metrosunu sıcak lamba aydınlatır.
- Oran 1 ekranda uyarlanır kalite çözünürlüğü hiç düşürmez; yük artarsa yansıma, uzak ağaç ve gölge tazeleme azalır.

## Küçük düzeltmeler ve deneme çubuğu (24.12.2026, üçüncü görev 5b ve 5d)
- Dart programındaki seri adları ("Altıncı oyun") aynen durur. Yalnız İstanbul'un canlı maçında "6. seri" yazar, çünkü yanındaki büyük "Oyun 0–0" ile karışıyordu.
- Teklif kartı açıkken 100 ve 140 kutlamasının yazısı çıkmaz, sesi çıkar. 180 ve bitiriş kutlaması öne geçer, kart arkasından döner.
- Çubuk nötr koyu gri: oyunun altın, kırmızı ve kremini kullanmaz, yayında olmadığı belli olur. "Diğer" grubunda ana düğme yok; ikisi de geri planda.
- Modül, yalnız denemede, hangi ekranda olduğunu çubuğa söyler (`ist-ekran`); yayında bu kayıt yapılmaz.

## Ortak canlı maç (24.12.2026, üçüncü görev 5g)
- Varsayılan "Herkes kendi telefonundan"; seçim cihazda hatırlanır. Panel `canli` yeteneğini bildirmiyorsa bu seçim hiç görünmez, maç eskisi gibi tek ekrandan oynanır.
- Kurallar tek yerde: `src/ortak/istanbul/canli.ts`. Aynı kurallar SQL'de bir daha yazılı; `node inceleme/sql-dene.mjs` ikisini binlerce rastgele adımla karşılaştırır.
- Sunucu skor değil atış sırası saklar. Her yazma, yazanın gördüğü olay sayısını taşır: arada başka bir şey yazıldıysa reddedilir. Aynı istek yolda kaybolup yeniden gelirse ikinci kez yazılmaz.
- Tuşa basınca puan hemen görünür, arkadan gönderilir. Bağlantı yoksa saklanır, dönünce bir kez gider.
- Aynı kişinin iki cihazı da girebilir; ilk gelen sayılır.
- Rakibin paneli 30 saniye görünmezse "İkisini de buradan gir" çıkar. Rakip dönünce tek dokunuşla "Herkes kendi girsin".
- Kendi son turunu düzeltmek: rakip atmadıysa hemen; attıysa rakibin onayıyla. Düzeltme oyunu bitirirse sonradan atılan ve artık sığmayan turlar düşer.
- Cevapsız soru 90 saniyede, düello ve kira teklifi 25 saniyede kapanır.
- Maçı bırakmak rakibin onayını ister. Hiç atış yoksa ya da rakip görünmüyorsa sorulmaz.
- Sonucu kim kaydederse kaydetsin izin tek cihaza verilir (45 saniye). Yine de iki kayıt oluşursa kurallar aynı başlangıçlı maçı bir kez sayar, ödül bir kez verilir.
- 6 saat dokunulmayan maç kendiliğinden kapanır, kaydedilmez.
- Yoklama aralığı maçta 0,9 saniye. Ayrı bir canlı bağlantı kurulmadı: paneller zaten böyle çalışıyor, gecikme 1,3 saniyeyi geçmedi.
- SQL semt adının yalnız biçimine bakar; var olan semt mi, onu modül ve maç dökümü denetler.
- Bu Mac'teki boş veritabanı tek bağlantılıdır: aynı anda basma denemesi iki tarayıcı penceresiyle ve deneme sunucusuyla yapıldı, gerçek veritabanı kilitleri denenmedi.

## Skoru ekrandan okuma (24.12.2026, üçüncü görev 5e ve 5f)
- **Okuyucu tarayıcının içinde.** Mac'in kendi yazı tanımasını kullanan yerel yardımcı da düşünüldü; gerek kalmadı: tarayıcıdaki tanıma örnek ekranlarda hatasız çalıştı, ayrı program, kurulum ve izin istemiyor. Tanıyan küçük ağ yalnız Mac'teki yazı tiplerinden üretilen rakamlarla eğitildi (`scripts/rakam-egit.py`); ağırlıkları dosyanın içinde, dışarıdan bir şey inmez.
- **Tek dosya, tek anahtar:** `ev-sahibi/ekran-oku.ts`, `EKRAN_OKU_ACIK`. Autodarts olumsuz cevap verirse `false` yapmak yeter.
- Yalnız seçilen pencerenin görüntüsüne bakar. Autodarts'a istek, tıklama, tuş, eklenti yok. Paylaşım boyunca tarayıcının kendi "paylaşılıyor" uyarısı görünür; gizlenmez.
- Yalnız canlı maçta çalışır; maç bitince, çıkınca ya da sayfa kapanınca paylaşım biter.
- Skorun yerini önce kendisi arar; bulamazsa kutular sürüklenir. Yer bir sonraki maçta hatırlanır.
- Bir değer en az 3 karede ve 0,42 saniye aynı kalmadan sayılmaz. Her tur "önceki kalan − toplam = yeni kalan" ile denetlenir; tutmuyorsa yazılmaz. Olmayan puan (179 gibi) hiç yazılmaz.
- Emin olunmayan her şey sorudur. Doğru görünen bir öneri varsa "Evet" ile yazılır, yoksa "Tuşla düzelt" çıkar.
- Kopukken atılan tur kendiliğinden yazılmaz: dönünce skor karşılaştırılır, fark sorulur.
- Oyunun kaçıncı okla bittiği ekrandan kesin anlaşılmıyorsa oyun eskisi gibi sorar.
- İlk oyuna ekranda öbür oyuncu başlıyorsa, tur atılmadan önce oyundaki başlayan düzeltilir. Bunun için ortak maçta açan kişi, henüz atış yokken başlayanı değiştirebilir (SQL'de de aynı).
- Ortak maçta iki oyuncunun puanını okuyan bilgisayar yazar. Okuma koparsa herkes kendi turunu tuşla girer.
- "Tuşla gir" her an açık. Ekrandan okurken klavyeden basılan rakam yazılmaz, yanlışlıkla çift giriş olmasın diye.

**Bilinen sınırlar**
- Okuyan sekme arkada kalırsa tarayıcı onu yavaşlatır; oyun ve skor penceresi aynı anda görünür olmalı.
- Sıra yarım saniyeden kısa sürede değişirse tur kaçabilir; o zaman yazmaz, sorar.
- Sonraki oyunlara başlayanın sırayla değiştiği varsayılır.
- Süslü ya da tırnaklı yazı tiplerinde "okunamadı" der, yanlış okumaz.
- Örnek ekranlarda oyunun bittiği an (kalan 0), patlayan tur yazısı, boşa giden ok ve bull yoktu; bunlar yalnız sahte ekranla denendi.

**Autodarts'tan izin gelince yapılacaklar**
1. İzin yazısını ve şartlarını oku; hangi verinin hangi yolla alınabileceğini buraya yaz.
2. Bağlantı bilgisi panel sunucusunda dursun; modüle ve depoya hiç girmesin.
3. `src/istanbul/mac/kaynak.ts` içindeki `autodarts` için bir `OtoKaynak` yaz: gelen kayıt → `OtoOlay`. Başka yere dokunma, gerisini `otomatik.ts` yapar.
4. `testler/istanbul-otomatik.test.ts` içindeki sahte kaynak maçlarını yeni kaynağın örnek kayıtlarıyla çoğalt.
5. `acik: true` yap, bir gerçek maçta ekrandan okumayla yan yana dene.
6. Çalışıyorsa ekrandan okumayı kapat (`EKRAN_OKU_ACIK = false`).

## Ortak sahnedeki İstanbul dünyası (24.12.2026, üçüncü görev 1–5)
- **Küre değil, basık bir kâse:** haritanın büyük görünmesi için üstü geniş kesildi, altı basıklaştırıldı; ortak gezegenden 1,9 kat geniş. Örnek çizimdeki yerleşim korundu.
- **Gerçek harita, büyütülmüş simgeler:** kıyı, tepe ve semt sınırları gerçek yerinde. Tepeler üç kat abartıldı; Galata Kulesi, Kız Kulesi, camiler ve köprüler uzaktan seçilsin diye büyütüldü, iç içe girenler birkaç yüz metre kaydırıldı.
- **Açılış geniş:** İstanbul arkada ve yukarıda olduğu için eski yakın bakışta görünmüyor. İstanbul'u olan panelde sahne artık bütün dünyaları gösterecek kadar uzaktan açılır; uzaklık ekranın biçimine göre hesaplanır. "Gezegene dön" eski yakın bakıştır.
- **Arkaya geçince silinir:** kamera gezegenin arkasına döndürülürse İstanbul araya girerdi; o sırada yumuşakça silinir, dönünce gelir.
- **Uçuşta vakit eşitlenir:** ortak sahne geceyse şehir de gece açılır. Şehirde seçilen gün batımı korunur.
- **Şehir bulutlar tamamen kapanınca kurulur**, uçuş sırasında değil; kurulum uçuşu takmasın diye. Yüklenemezse bulutlar açılır, hata yazısı ve "Gezegene dön" görünür.
- **Sahiplik yarım dakikada bir** ve ortak alandan haber geldikçe yenilenir; şehirdeki gibi 6 saniyede bir sormaya gerek yok.
- **Telefonda** 1000 ev grubu ve 4 vapur çizilir (Mac'te 2866 ve 9).
- **Ortak gezegende tek değişiklik:** gece yıldızları artık dünyaların arkasında çiziliyor; yoksa İstanbul'un denizine noktalanıyordu.
- **Ayar:** sahne ayarlarında `istanbul_dunyasi`. Satır eklemek gerekmez; `goster: false` dünyayı kapatır, eski düğme geri gelir.
- **Harita kaynağı** yazısı sağ altta küçük durur (lisans şartı).

# Beşinci görev (25.12.2026)

## İleri tarihli davetiye (istanbul-3.sql, 25.12.2026)
- Davetler bölümünden gün ve saat seçilir (en çok 90 gün sonrası, aynı anda en çok 10). Altın şeritte maçın günü ve saati, altında "Tıkla ve izle" yazar; hazır görsellerde de aynı şeridin üstüne yazılır.
- Bağlantı günler önce gönderilir. Söylenen saate 6 saatten yakın başlayan ilk maça kendiliğinden bağlanır; arada oynanan maçlar onu etkilemez. Maç bırakılırsa bağlantı ölmez, sonraki maçı bekler. Oynanmazsa saatinden 6 saat sonra kapanır.
- Davet kodu yalnız bu planlarda düz saklanır: günler sonra iki panelden de yeniden paylaşılabilsin diye. Maç başlayınca ya da iptalde silinir.
- WhatsApp önizlemesinin başlığı "Ferhat – Volkan · İstanbul Dart Şampiyonası" oldu; "Şimdi" ileri tarihli davetiyede yanlış olurdu.

## Günlük kira (oranlar.json, sürüm 3)
- Kira, setlerin önüne geçmesin diye ilk hâlinin dörtte birine indirildi (Ferhat'ın kararı, 25.12.2026). İlk hâliyle gelirin yalnız onda birinden azı setlerden geliyordu.
- Bir otelin günlük kirası değer grubuna göre 3, 4, 7, 11, 18 akçe; fiyatı 500, 750, 1.200, 1.900, 3.000. Semtin sahibine yarısı kadar fazla gelir. Otel parasını kirayla aylar içinde çıkarır; asıl kazanç maçlardan gelir. Görevdeki "25–30 gün" hedefi bu kararla kalktı.
- Yapıların günlük geliri: köprü 400, müze 250, otel yapısı 200, öbürleri 150; bir tarafın yapılardan aldığı günde 1.000'i geçmez. Evdeki her ek daire kiraya 1 akçe ekler. Camiler ve anıtlar sahiplenilmez.
- Kira gece 00:00'da (İstanbul) o an sahip olunanlarla hesaplanır, saklanmaz. Kimse rakibine kira ödemez; yalnız başkan rakibinin günlük gelirinden %10 vergi alır.
- "Bu maç kira iki kat" gibi kartlar o geceki kiraya çevrildi.
- Kartta "Bugün" bu sabah kasaya giren tutardır (vergi düşülmüş). İlk kiradan önce yerine "Bu gece" beklenen tutar yazar.
- "Sen yokken" toplamı cihaz başınadır: o cihazın son gördüğü olaydan sonrası.

## İzleyici davetiyesi ve mesajlar
- **Davetiyenin adresi ayrı bir kod taşır:** bağlantıda `?d=` görsel kodu, `#` sonrasında davet kodu var. WhatsApp önizlemesi yalnız görseli alır, maça giremez.
- **Televizyondaki karekod davetiyesizdir:** okutan doğrudan maça gelir, karekod da seyrek ve kolay okunur kalır.
- **Mesajı yalnız taraf seçen izleyici yazar.** 60 harf, 8 saniyede bir, dakikada 5. Bağlantı, telefon, e-posta, küfür ve emoji geçmez. Reddedilen mesajın nedeni kısa söylenir, küfürde yalnız "Gönderilemedi." yazar.
- Baloncuklar skora, tahtaya ve tuşlara hiç girmez; kutlama ya da kart çıkınca bekler.

## İzleyicilere tahta görüntüsü
- **Karar Ferhat'ın.** Şartların içeriği üçüncü kişilere dağıtmayı kısıtladığı ve hesabın kapatılabileceği kendisine söylendi; "yap, bir şey olmaz" dedi. Karar onundur.
- Kaynak yalnız ekran okumanın pencere görüntüsüdür. Autodarts'ın sunucusuna, adresine ya da hesabına bağlanılmaz.
- **Rakam çemberi gönderilmez:** çemberin üstüne binen koyu bir bildirim tahtadan güvenle ayrılamadı. Görüntü çift halkasının dışından kesilir, rakamları sayfa kendisi yazar.
- Tahta her karede denetlenir. Üstüne bir şey binmişse o kare atlanır, eskisi kalır; bulunamazsa hiçbir şey gitmez.
- Okunan ok adı ancak bütün harfleri güvenle okunduysa ve üç okun toplamı tur puanını tutuyorsa yazılır. Yoksa boş çizgi kalır.
- Kapatılınca görüntü silinir, okların adı gitmeye devam eder; izleyici sade tahta görür.
- Genel kapatma: `src/ortak/kopruTipleri.ts` içinde `TAHTA_YAYINI_ACIK = false`.

## Kademeli kutlamalar
- 180'in altındaki kademeler yalnız ekranın üst bölümünde (şehir alanı) olur; skor hep okunur. Bütün ekranı yalnız 180 kaplar.
- Kademe başlarken şehir hafifçe kararır; yoksa gece ışıkları gösteriyi bastırıyordu.
- 170 atılınca kendi gösterisi (Big Fish) sürer, 160–179 kademesi onun yerine geçmez.
- Üç çeşit sırayla döner; ikisi art arda aynı olmaz.

## Şehirdeki trafik
- Araçların sıklığı ve hızı İBB'nin geçmiş saatlik kayıtlarından gelir (Kasım 2024): gün türü (Pazartesi–Perşembe, Cuma, Cumartesi, Pazar) ve saat başına, 1 km'lik kareler hâlinde. **Canlı değildir**, ekranda "canlı" yazmaz.
- Canlı kaynak bulunamadı: İBB'nin açık verisi geçmiş ayların kaydı. TomTom'un şartları (1 Aralık 2026) ücretsiz hesabı yalnız iş denemesine açıyor ve sonuçları başkalarına dağıtmayı yasaklıyor; kullanılmadı.
- Yol, beş noktasının ortalamasını alır; saat başında sıçramasın diye komşu iki saat arasında geçiş yapılır. Gece seyrek ve hızlı, iş çıkışında sık ve yavaş akar.
- Kaza, tıkanıklık gibi şehir olayları trafiğin önüne geçer. Dosya okunamazsa araçlar eskisi gibi hep aynı sıklıkta akar.
- Tatil günleri ayrı tutulmaz; o günün olağan trafiği gösterilir.

## Köprü uçları
- Üç Boğaz köprüsünün tabliyesi haritadaki yerinde bitiyordu ama arazi orada 3–20 m aşağıda ya da yukarıdaydı. İki uca istinat duvarlı bağlantı yolu eklendi (`kopruler.ts`, `RAMPA`); yol araziye oturana kadar sürer.
- Köprünün altındaki yere çizilen otoyol ve üstündeki araçlar kaldırıldı: haritadaki o yol köprünün kendisidir (`simgeler.ts`, `kopruda`).
- Yavuz Sultan Selim'in Asya ucunda tepe tabliyeden yüksek olduğu için tabliye son 230 metrede 9 m yükselir.
- Beton duvar ve ankrajlar gece pembe aydınlatma almaz.

## Oteller ve apartmanlar
- Semtteki bina sayısı değişmedi (değer grubuna göre 4–12). Gerçekte kaç otel bulunduysa o kadarı gerçek adıyla otel, kalanı apartmandır; ikisi de alınır ve kira getirir (Ferhat, 25 Aralık 2026: "gelir getiren yalnız otel değil, ev kiraları da var"). Uydurma ya da başka semtten ödünç otel adı yok.
- Apartmanın günlük kirası semtin gerçek konut kirasından gelir (Ferhat, 25 Aralık 2026): ₺/m² · ay değeri 65'e bölünüp yuvarlanır (5–18 akçe). Bölen, bütün apartmanların ortalama kirası eskisiyle aynı kalsın diye seçildi. Otel kirası ve bütün fiyatlar değer grubuna bağlı kaldı.
- Kira verisi `scripts/istanbul/kira-kaynak.mjs`: mahalle ortalaması, yoksa komşudan tahmin, küçük ilçelerde ilçe ortalaması. Bir kerelik alındı, kendiliğinden güncellenmez.
- Yeni kira 27 Aralık 2026 gecesinden başlar (`oranlar.json` → `apartmanKira.baslangic`); önceki gecelerin hesabı, alımlar, başlangıç semtleri değişmez. Kodda iki bina türünün de adı hâlâ "otel" parselidir.
- Ekranda ikisinin ortak adı "bina". Taraftarlardan ve imar affından gelen, günde 1 akçelik "ev" ayrı bir şeydir.
- Ad binanın numarasına bağlıdır; `oteller.json` yeniden üretilirse kimin hangi oteli olduğu değişebilir.

## Göztepe'nin sınırı
- Semt sınırları resmî mahalle sınırlarıdır; tek istisna Göztepe (Ferhat, 25 Aralık 2026). Göztepe Parkı ve doğusundaki sokaklar resmî olarak Caddebostan'dadır, halk arasında Göztepe'dir; oyunda Göztepe'ye geçti (`scripts/istanbul/sinir-goztepe.mjs`).
- Komşuluklar, bina sayıları ve fiyatlar değişmedi. O alanda duran üç Caddebostan oteli haritada Caddebostan'ın içine taşındı.

## Bağlantıyı paylaş
- Bağlantı önce modülün içinde, dokunuşun kendisinde panoya konur (`src/istanbul/mac/kopyala.ts`); panelin panosu dokunuşu görmediği için tarayıcıda reddedilebiliyor. Telefonda panelin paylaşma penceresi yine açılır.

## Gezegenlerde skor kayaları ve füze (Ferhat, 26 Aralık 2026)
- Ferhat ve Volkan gezegenlerinin yörüngesinde, süren serideki set sayısı biçiminde birer kaya döner (`src/sahne/skorKayasi.ts`). Seri bitince yenisi başlayana dek son skor kalır.
- Rakam okunsun diye kaya hep kameraya bakar, öndeyken yavaşlar.
- Volkan'ın gezegeninden gelen alev topunu her seferinde Ferhat'ın gezegeninden kalkan füze havada vurur; top hiç varmaz.
- 26 Aralık 2026: tuş artık panelin kendi sayfasında bir paylaşma menüsü açar (WhatsApp, fotoğrafla gönder, diğer uygulamalar, kopyala). Eski panel ev sahibinde bağlantı kopyalanır.
- WhatsApp gibi önizleyicilere yalnız başlık etiketleri olan sade bir sayfa verilir (`izle_sunucu.py` ONIZLEYICI); kayda "önizleyici" yazılır.
- "Fotoğrafla gönder" fotoğrafı paylaşırken bağlantıyı da kopyalar: AirDrop ve WhatsApp fotoğrafın yanındaki yazıyı düşürüyor.
- Dikey davetiyede "karşı" yerine birbirine uçan iki dart oku var (Ferhat, 26 Aralık 2026). Hazır görselde yazının üstü kapanıp oklar çizilir; ileri tarihli davetiyelerin görseli bir kez kendiliğinden yenilenir (`CIZIM`).
- Okların renkleri fotoğraftakilerle aynıdır: Ferhat siyah, Volkan kırmızı, gövdeler pirinç.
- Planlı maç varsa İstanbul'un üstünde "Sıradaki maç" ilanı durur (`Siradaki.tsx`); saatinden bir saat sonra ya da maç başlayınca kalkar. Eski panelde çıkmaz.
- Davet bağlantılarının adresi istanbuldarts.com (Natro, Render). `IZLE_ADRESI` ortam değişkeniyle değişir, boş bırakılırsa panelin adresi kullanılır. O adresten yalnız `/izle` açılır.
- WhatsApp'ta görselin çıkmaması Ferhat'ın telefonundaki "bağlantı önizlemelerini kapat" ayarındandı (26 Aralık 2026).

## Ekrandan okumada ikinci set (26 Aralık 2026)
- Ferhat: "İkinci sete geçince çalışmıyor. Durdu." Okuyucu, skor programındaki leg sayısını oyundakiyle birebir aynı bekliyordu; ikinci sette orada 5–3 yazarken burada 0–0 olunca hiçbir tur yazılmıyordu.
- Artık aradaki fark öğrenilir. Kaçmış leg olamayacağı belliyse kendiliğinden (önceki set bitmiş, orada maç yeniden açılmış ya da legin ortasında kalanlar aynı); belli değilse "Aynı leg'i mi oynuyorsunuz?" diye bir kez sorulur.
- Maçı öbür panel açtıysa ilk leg'e başlayanı `canli-ac` değiştirmiyordu; okuyan panel artık sırayı çevirir (`baslayanSec`).
- Hesap tutmazken tuşla girişe geçilip dönülünce soru bir daha çıkmıyor, okuma sessizce duruyordu; artık yeniden sorulur.
- "Ekranda ne varsa onu okusun ve onu girsin" (Ferhat, 26 Aralık 2026): hesap tutmayınca "Ekrandaki skoru al" düğmesi çıkar; süren leg'in kalanları ve sırası ekrandakine getirilir. Aradaki turlar bilinmediği için puan en çok 60'lık turlara bölünür: toplam doğrudur, o leg'in ortalaması yaklaşıktır, kaçan 180 ya da özel atış sayılmaz.
- Oyunda hiç olmayan leg kendiliğinden yazılmaz, kazananı düğmeyle seçilir. Seti bitirecek leg böyle yazılmaz, tuşla girilir.
- Bilinen sınır: önceki set 5–2 bitip yeni setin ilk leg'i okunmadan oynandıysa ekrandaki 5–3 önceki setin sonucu sanılır, kaçan leg sorulmaz.

# Dördüncü yayın · birinci aşama (27.12.2026)

## Maç
- "Başlat" son maçtaki tutarı, rakibi ve skor kaynağını kullanır. Düello, davet ve ayarlar kendiliğinden açılmaz. Rakip düello teklif ederse düğmenin yazısı "Ferhat'ın düello teklifi" olur ve sararır; ekranı kaplamaz.
- "Ana ekran"a dönmek maçı kapatmaz. Ekrandan okuma maç ekranı kapalıyken ve gezegendeyken de sürer.
- Atış girilmiş maç kendiliğinden kapanmaz (günler sonra da açılır). Atış girilmemiş maç 6 saatte kapanır.
- Set bitince 15 saniye sonra kendiliğinden kaydedilir; öbür panel açıksa ve ilki kaydetmediyse 21. saniyede o kaydeder. Tek kayıt düşer.
- Kaçıncı okla bitirildiği sorulmaz. Bilinmiyorsa en az ok sayılır, ortalama "~" ile gösterilir. Tek okla bitiriş kartı yalnız kesin bilinince verilir; Geçmiş'ten düzeltilince de verilir.

## Sohbet ve sesler
- Mesaj 15 saniye büyük durur, sonra küçülüp listede kalır. Yukarı kaydıran okurken liste yerinden oynamaz, "2 yeni mesaj" düğmesi çıkar.
- Eski maçların mesajları: bu yayına kadar mesajlar bir saat sonra siliniyordu. SQL veritabanında duranları maçına yerleştirir ve sayısını yazar; bulunmayan uydurulmaz.
- Seyircinin sesi yalnız ilk gelişinde çalar. Kopup dönen için ses hiç çalmaz; bir dakikadan uzun koptuysa yalnız “geri geldi” yazar.

## Eşit yetki
- Volkan'a kapalı olup açılanlar: öbürünün başlangıç semtini işaretlemek, öbür panelin açtığı daveti yayınlamak ve kapatmak, "öbürü semtini seçti" haberi, "sıradaki maç" ilanı (artık ortak maç cevabından gelir, onun panelinde yeni işlem gerekmez), mesaj silme, bitiren oku düzeltme, değişiklik listesi.
- Kural kişiye değil iki tarafa yazılır. Sızma denemesi (depoda yok, yalnız Ferhat'ın Mac'inde) veritabanında kişiye özel işlev kalıp kalmadığına da bakar.
- Bitmiş maçın skoru, silinmesi, para ve ödeme kaydı ile silinen mesajlar değişiklik listesine kendiliğinden düşer; liste silinemez.

# Beşinci yayın · ikinci aşama: Autodarts bağlantısı (27.12.2026)

## Nasıl çalışır
- Tarayıcı eklentisi (`eklenti/`) Autodarts sayfasının kendi bağlantısına gelen maç durumunu dinler. İstek atmaz, sayfanın gönderdiğine, adresine, çerezine ve oturumuna bakmaz. Skor alanları dışındakiler sayfanın dışına çıkmaz.
- Autodarts yazılı izin vermedi; riski Ferhat bilerek aldı. Bu yüzden tek ayarla kapanır; kapalıyken yollanan skor saklanmaz.
- Ana yol Autodarts'tır ve bağlantı AÇIK başlar: Ferhat 27.12.2026 akşamı "ana yol ekran okumak diye bir şey yok" dedi, önceki "gerçek maçta denenene kadar ana yol yapma" kararının yerine geçer. Ekrandan okuma yalnız bağlantı kapalıyken, yedek diye görünür; eskiden seçilmiş olması onu geri getirmez.
- Her haber bütün maçı taşır. Oyun her seferinde Autodarts'ın hali ile kendi halini karşılaştırır ve yalnız farkı yazar: aynı ok iki kez yazılamaz, kopunca kaçanlar tamamlanır, düzeltilen ok düzelir.
- Emin olunamayan yerde (leg'i kimin aldığı farklı görünüyor, seti bitiren leg'in turları hiç görülmedi, kopukken tuşla girilenler Autodarts'ta yok) hiçbir şey yazılmaz, sorulur.

## Kim yazar
- İki bilgisayar açıksa skor son ok atılan bilgisayardan alınır (öbürü 15 saniye susunca geçer). Oyunda da puanı tek cihaz yazar; susarsa 8 saniyede yerini öbürü alır.
- Eklentinin anahtarı yalnız maç skoru bırakabilir, hiçbir şey okuyamaz. Veritabanında özeti durur. Kişi başına en çok 3 bilgisayar; dördüncüsü en eskisini düşürür. İki oyuncu da her bağlantıyı kaldırabilir.
- Skor hangi panelden bağlanırsa bağlansın aynı ortak maça gider. Volkan'ın evinde Ferhat'ın hiçbir yere giriş yapması gerekmez.
- Yalnız ikimizin eşleştirilmiş hesapları arasındaki maç saklanır. Tanınmayan bir çiftin skoru değil yalnız adları sorulur; "Bizim maçımız değil" denirse bir daha sorulmaz.

## Set ve leg
- Autodarts'ta yeni maç açılınca bizim sette sıradaki leg'e bağlanır; önceki setin leg'leri sayılmaz. Yarım kalan leg öbür evde baştan atılıyorsa ilk ok atılana kadar eldeki puanlar durur, sonra Autodarts'taki geçerlidir.
- Biten leg düzeltme için 1,2 saniye, seti bitiren leg 3 saniye bekletilip yazılır.

## Autodarts sayfası ve deneme maçı (27.12.2026)
- "Başlat" ve "Süren maç" önce bu bilgisayardaki eklentiye sorar: Autodarts açıksa öne gelir, kapalıysa açılır. Sekme kapanınca eklenti hemen haber verir. Açılamazsa maç ekranında büyük "Autodarts'ı aç" düğmesi durur; telefonda durmaz.
- Eklenti Autodarts'tan yalnız okur; öne getirmek tarayıcının sekmesiyle ilgilidir, sayfaya istek atılmaz.
- Bota karşı, tek kişilik, ikiden fazla kişili, X01 olmayan ya da başkalarının maçında skor alınmaz, nedeni oyunda yazar.
- "Deneme maçı" ayrı ekrandır ve hiçbir kayıt işlevini tanımaz. Sınır veritabanındadır: süren gerçek maç varken açılmaz, öbür oyuncu ve seyirci göremez, denemenin başlangıç saatiyle hiçbir maç, hamle ya da seyirci yayını yazılamaz.

## Seyirci sayfası ve okun yeri (28.12.2026)
- Autodarts'ın ölçüsü: 1 = çift halkanın dış kenarı (170 mm), x sağa, y yukarı; bizde binde biriyle tam sayı. Nokta her zaman okun yazılan bölümüne düşer; tele değen ok (en çok 1,5 mm) içeri çekilir. Uymuyorsa ya da ok elle düzeltildiyse nokta yok, yalnız bölüm yanar.
- Okun elle girilip girilmediğine yalnız Autodarts sayfasının içinde bakılır; bu bilgi eklentiden dışarı çıkmaz. Dışarı yeni giden tek şey konumdur.
- Konum ve süren turun okları her katmanda isteğe bağlıdır: bozuk ya da eksikse yalnız o alan düşer, skor ve yayın durmaz.
- Yayında maçın sürümü (`v`) gider: iki panel aynı anda yayın yaparken geride kalan yenisinin üstüne yazmaz.
- Bitiriş yolu `kalanYol` ile hesaplanır: atılan oklar düşülür, kalan oklarla bitmiyorsa boş kalır. Var olan tablo yalnız 50, 101, 104, 107 ve 110'da bir ok uzun yol önerdiği için ok azken bu beş sayıda bull'lu yol kullanılır.
- Seyirci sayfası saniyede bir sorar (kalabalıkta sunucu seyreltir). Mesaj süzgeci emojili metne iki kez bakar: emojinin yeri boşken ve emoji hiç yokmuş gibi bitişikken.

## Canlı kamera (29.12.2026)
- Yayın servisi: Cloudflare Realtime (SFU ve TURN). Kamera tek kopya yollar, telefon izleyici sayısından etkilenmez; farklı evlerdeki ağlar TURN ile bağlanır. Eşler arası bağlantı seçilmedi: dört kamera ve seyircilerle telefon her izleyene ayrı kopya yollamak zorunda kalırdı.
- Yetki sunucudadır. Oyuncu bileti veritabanından, seyirci davet kodundan; servis kimliği tarayıcıya hiç gitmez. Davet kapanınca, maç bitince ya da cihaz çıkarılınca bağlantı servis tarafında kesilir.
- Düzen tek işlevdir (`kamDuzen`), maç ekranı ve seyirci sayfası aynısını kullanır. "Bağlı kamera", görüntüsü gerçekten gelen kameradır (son 3 sn); yalnız listede görünmek yetmez.
- Takip gövdeye bağlıdır, kola değil: atışta görüntü oynamaz. Kişi, köşe penceresinin soluna ya da altına yerleştirilir. Yürürken gittiği yönde yer bırakılır. Atış yeri kamera sayfasında dokunularak işaretlenir; arkadan geçen, hızına, boyuna ve o yere uzaklığına göre elenir.
- Cihaz ısınınca tarayıcı bunu söylemez; belirtisi (kare hızı, algılama süresi, kodlayıcının uyarısı) izlenir. Sıra: seyrek algılama → takip durur, geniş kadraj → kameranın kendi görüntüsü. Yayın hiçbirinde kesilmez.
- Telefonda tuşla giriş açıkken görüntü ekranın yarısından küçüktür (yaklaşık %35–40): tuşlar ve skor birlikte sığsın diye. Skor Autodarts'tan gelirken yarısıdır.
- Kutlama ve şans kartı kameralıyken görüntünün alt yarısında oynar; skoru ve köşe penceresini kapatmaz.
- "Aynı yerdeyiz" anahtarı elle açılır: iki panelin aynı evde olduğu güvenle anlaşılamaz.
- Kamera sayfası açık kalmalıdır. iPhone'da ekran kilitlenir ya da başka uygulamaya geçilirse Safari görüntüyü durdurur; dönünce kendiliğinden sürer.

## Aylık görüntü sınırı (29.12.2026)
- Ferhat'ın şartı: 800 GB'ta uyarı, 950 GB'ta kameralar durur, oyun sürer. Servis (Cloudflare Realtime) SFU kullanımını programla okutmuyor; **kendimiz sayarız, tahmindir**.
- Kameranın bağlantısından çıkan bayt (`getStats`) × o an izleyen bağlantı × 1,15 pay. Bildirilmezse en yüksek hız sayılır. Bilerek fazla sayar. Fatura ayının başlangıcı bilinmediği için son 31 gün toplanır (`ortak_istanbul_kam_kul`, gün gün; kimin izlediği yazılmaz).
- Durdurmayı sunucu yapar (`kamera.py`, `KUL_DUR`). Toplam okunamıyorsa da yayın yapılmaz. Eski günler düştükçe kendiliğinden açılır. WhatsApp haberini Mac'teki senkron taşır (`/ajan/kamera`, yalnız okur).

## Tek tuş: kamera oyunun içinde (29.12.2026, Ferhat'ın isteği)
"Hiç bu sayfalar açılmasa, uygulamada Başlat'a basınca kameralar otomatik görülse." Cihaz bir kez tanıtılır, sonra ayrı sayfa açılmaz.
- Maç yokken kamera **kapalı** bekler, ekranda işaret yoktur. "Başlat" kamerayı açar; maç bir an bile onu beklemez. Maç bitince yayın hemen durur, kamera 8 saniye içinde kapanır.
- Kamera açıkken işaret hep görünür ("YAYINDA", "Kamera açık"); dokununca önizleme ve ayar açılır. Oyundan çıkınca yayın durur.
- Kendiliğinden açılırken **başka kameraya geçilmez**: tanıtılan kamera takılı değilse beklenir. Safari kameraların adını sayfa bir kamera açana kadar söylemez; adı doğrulanmadan görüntü yayına verilmez.
- Kamera izni panelin yalnız ana sayfasına açıldı; öbür sayfalar, oyunun modülü ve Çelebi kamera isteyemez.
- Volkan'ın panelinde kameraların sunucusu Ferhat'ın paneli olduğu için sayfa başka kökendedir: onda ayrı sekme sürer.

## Kopan kameranın geri gelmesi (29.12.2026, gerçek GoPro denemesinden)
- GoPro'nun Mac uygulaması kablo her takıldığında kameraya **yeni kimlik** verir (`deviceId` değişir). Kamera kimliğiyle, bulunmazsa **adıyla** aranır (`cekim.bul`).
- `devicechange`'e güvenilmez, yalnız hızlandırır. Kamera açılana kadar 2 sn'de bir (2 dakikadan sonra 5 sn) denenir. Kopan GoPro'nun yerine başka kamera açılmaz.
- Görüntü 6 sn bit bit aynı kalırsa kopma sayılır; geri açılan kamera görüntüsü oynayana kadar yayına verilmez. 10 sn'den uzun kopmada yayın baştan kurulur.
- Mac'te GoPro için Chrome: Safari yeni kimlikli kamerada izni yeniden sorar.

# Gece görevi (30.12.2026)

## Kendiliğinden bulma
- Kamera sırası: GoPro, kabloyla takılı başka kamera, bilgisayarın kendi kamerası. Yakındaki iPhone'un Mac'e verdiği kamera ve mikrofon ile sanal aygıtlar kendiliğinden **açılmaz**; elle seçilir.
- Hatırlanan kamera 8 saniyede gelmezse kabloyla takılı başka kamera geçici açılır, asıl kamera gelince ona dönülür. Elle çıkarılan cihaz geri eklenmez.
- İkinci kamera: görüntüde tahta aranır (kırmızı-yeşil halkalar); emin olunmazsa GoPro oyuncu, öbürü tahta. Elle düzeltme hatırlanır.
- Autodarts sayfası arka planda açılır ve açık kalır; maç yine orada başlatılır. Maç bitince kapatılmaz, seri sürebilir. Oyun Autodarts'ta hiçbir şeye tıklamaz.

## Görüntü kalitesi
- Bekleyen kamera 480p'nin altına inmez; sıra yaklaşınca (öbür oyuncunun ikinci oku) kalite önceden yükselir. Darlıkta önce boy 480p'ye, sonra kare hızı 15'e kadar iner.
- Kişi takibi ayrı iş parçacığında, saniyede 4–5 kez. Tarayıcı bilmiyorsa takip kapalı, kadraj geniştir.
- Görüntüyü boydan boya kesen, yeni ve kalıcı bir çizgi yırtılma sayılır: kamera yeniden açılır, en çok 30 saniyede bir. Düz duvarda sezilemez; "Görüntüyü yenile" elle onarır.

## Ses
- Oyuncu başına tek mikrofon: Zoom, başka harici mikrofon, telefon. "Aynı yerdeyiz" açıksa toplam tek mikrofon.
- M tuşu sesi kapatır ve açar. Her yeni maç ses açık başlar; kapalılık sunucuda tutulur, kopma ve yenileme onu bozmaz. Yazı kutusundayken M harftir.
- Karşı oyuncunun sesi mikrofonu yakalayan cihazda çalar ki yankı orada silinsin.

## Seyirci ve maç sonu
- Seyirci maç bitene kadar taraf seçer ve yazar. Şehre bonus yalnız 3. leg bitmeden seçenlerden; sonradan taraf değiştiren, geri dönse de bonusunu kaybeder.
- "12 izliyor": aynı tarayıcı bir kişidir, 25 saniye ses vermeyen düşer, oyuncular sayılmaz, ad gösterilmez.
- "Maçı bitir"e tek kişi basar; leg ya da ok oynandıysa "Skor kaydedilsin mi?" sorulur (Kaydet, Kaydetme, Vazgeç), 10 saniye geri alabilir. Karşı tarafa onay sorulmaz (Ferhat, 30.12.2026).
- Kaydedilen yarım maç `ortak_dart_maclar`'a değil **ayrı bir tabloya** (`ortak_istanbul_yarim`) yazılır: yalnız leg skoru, "yarıda bitti" etiketi. Galip, ödül, akçe, bonus, seri ve para hesapları bu tabloyu hiç okumaz.
- "Kaydetme" denirse karşı taraf 24 saat içinde "Yine de kaydet" diyebilir; bitiren kendisi diyemez. İkisi aynı anda basarsa biri "Kaydet" dediyse kaydedilir. Süre sunucuda dolar, bağlantının kopması sonucu değiştirmez.

## İki kamera
- Ok algılanınca tahta 1 saniye; üçüncü, leg ve maç bitiren okta 2,5 saniye. Kutlama ve sesi tahta gösterimi bitince başlar. Toplama, düzeltme ve geri alma geçiş yapmaz; tuşla girilen maçta geçiş yoktur.
- Autodarts'ı okuyan ekran 0,3 saniye bekler: haber görüntüden önce geliyor.
- Okun elden çıkışını yakalamak eklenmedi: takip saniyede 15–20 kez çalışmalı (bugünkünün yaklaşık 4 katı), telefon ısınır, yanlış alarm verir. Önce gerçek tahtadaki gecikme görülmeli.

## Maç kaydı
- Her kamera maç boyunca birkaç sayı toplar; özet maç sonunda ve "Kameralar" bölümünde iki oyuncuya görünür. Veritabanına yazılmaz, sunucu yeniden açılınca silinir (son özet oyuncunun tarayıcısında kalır).

## Autodarts'ta kim kim (30.12.2026, gerçek denemede puanlar karışınca)
- Oyuncu önce Autodarts hesabıyla, yoksa adıyla bulunur (büyük küçük harf, Türkçe harf, boşluk fark etmez). Sıra, ilk atan ya da listedeki yer hiçbir zaman ipucu sayılmaz: Autodarts oyuncu listesini her leg'de atış sırasına göre yeniden dizer.
- Belirsizse tahmin yok: bir kez "Bu kim?" sorulur, düğmelerin hiçbiri öne çıkarılmaz. Oklar bekler, cevap gelince işlenir. Tek oyunculu ve botlu maçta puan yazılmaz, nedeni söylenir.
- Eşleme maç boyunca ekranda durur. "Oyuncuları değiştir"e iki oyuncu da basabilir; yazılmış puanlar da taşınır. Setin ödülü kullanıldıysa ya da serisi ödendiyse artık değişmez.
- İlk ok atılmadan ve Autodarts'taki maç görülmeden "Sıra Ferhat'ta" denmez.
- Eklenti, sayfanın kendi attığı "maçın hali" isteğinin cevabına da bakar (adlar ve sıra ilk oktan önce bilinsin diye). Kendisi istek atmaz.

## Az veri (01.01.2027, Supabase kotası aşılınca)
- Sebep canlı maç değildi: panel sunucusu maç geçmişini, dökümleri, telsizi ve gezegeni açık her ekran için iki saniyede bir baştan okuyordu. Maçta inen verinin yüzde 93'ü buydu (yerel ölçüm).
- Anlık yol olarak Supabase Realtime seçildi, uygulamanın kendi sunucusu değil: Volkan'ın paneli veritabanına doğrudan yazar, Ferhat'ın sunucusundan geçmez. Mesajı trigger yollar, iki sunucu dinler, tarayıcı dinlemez.
- Haber yalnız farktır. Görüntü, seyirci adı, mesaj metni, davet kodu ve anahtar kanala hiç girmez.
- Kanala körü körüne güvenilmez: ses gelmeden açık sayılmaz, maçta 4 saniyede bir karşılaştırılır, kaçırırsa 5 dakika yok sayılır.
- Kanal yokken sorma aralığı açılır ama maçta 2,5 saniyeyi geçmez: oyun yavaşlar, durmaz.
- Denenip bırakılan: seyirciyi doğrudan Supabase'e bağlamak (davetin gizliliği ve "Supabase'e yalnız sunucu bağlanır" kuralı bozulurdu).

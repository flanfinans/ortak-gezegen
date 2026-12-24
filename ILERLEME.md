# İstanbul oyunu · ilerleme

> **İkinci görev bitti (24.12.2026).** Görev metni: `../istanbul-oyunu-ornek/GOREV-2.md`. Yayında değil. Aşağıdaki "Sabah raporu" ilk sürüme aittir.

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

## Komutlar
- Tip denetimi `npm run denetle` · test `npm test` · derleme `npm run derle`
- Veri hattı `sh scripts/istanbul/hepsi.sh [zemin|paket]` (~2 dk) · simge modelleri `node scripts/istanbul/simge.mjs` (model değişince)
- Görüntü: `ORNEK=1 node inceleme/sehir-cek.mjs '[{"ad":"o1","x":1000,"z":-500,"uz":420,"az":-30,"eg":24,"olc":1}]'` → `.yerel-arac/inceleme/sehir/`
- Akıcılık `node inceleme/hareket.mjs akis 1512 945 2` · titreme `node inceleme/hareket.mjs titreme 1512 945 2` · oyun kaydı `node inceleme/kayit.mjs <cikti.mp4>`
- Hata ayıklama: `node inceleme/dene.mjs '<js>'`
- `semtler.json`, `oranlar.json` ya da `kurallar.ts` değişince `node scripts/panel-esitle.mjs <panel>`; **şu an gerekiyor**, yayın onayıyla yapılacak.

# İstanbul oyunu · ilerleme

Kesinti olursa buradan devam edilir. Dal: `istanbul-oyunu` (yalnız yerel; uzak depoya hiçbir şey gönderilmez).
Son güncelleme: 24.12.2026 01:50. Ferhat'ın isteğiyle burada durduruldu, terminalde sürecek. Görevin tam metni: `.yerel-arac/GOREV.md` (depoya girmez).

## Aşamalar
- [x] 0. Hazırlık: örnek sahne, köprü belgeleri, erişim kontrolü, paketler, test tarayıcısı
- [x] a. Kurallar ve testleri (`npm test`: 75 geçti, 0 kaldı)
- [ ] b. Bütün İstanbul (sade, oynanabilir): **şehir hazır, oyun arayüzü yok; bu yüzden henüz oynanamıyor**
- [ ] c. Ortaköy-Bebek hattı son kalite (en az 5 tur): başlanmadı
- [ ] d. Kaliteyi yayma
- [ ] e. Sahiplik işaretleri (bayrak, otel çerçevesi, sınır çizgisi hazır), arayüz ve sahneler (başlanmadı)
- [ ] f. Akıcılık, telefon ekranı, hata kontrolü
- [ ] 7. Teslim: deneme sürümü, görüntüler, video, YAYIN.md, VARLIKLAR.md, KARARLAR.md

## Hazır olanlar
- Veri: 39 ilçe, 257 semt, 1422 otel, ~933 bin bina (178 bini gerçek sokaklar boyunca tamamlandı, yükseklikleri tahmin), 2818 cami, `varliklar/` içinde 1584 paket.
- Motor (`src/istanbul/motor/`): `sehir.ts` hepsini yürütür; arazi, su, gölge, bina, ağaç, `simgeler.ts` (25 simge yapı + 2 köprü), `canli.ts` (trafik, vapur, tekne, martı, lamba, camiler), `isaret.ts` (bayrak, otel çerçevesi, uzak sınır), `sahip.ts` (sahiplik dokusu).
- Arayüz için motorda hazır işlevler (`sehir.ts`): `sahiplik(sahip, otel)`, `haritaSec(acik)`, `vurguHazirla / vurgula / vurguBitir(semt, no)`, `semtYer(i)`, `ekranda(x,y,z)`, `zamanSec(z)`, `kamera.git(bakis, sn, bitti)`, `kamera.tikla`, `kamera.yerNokta`, `veri.semtBul(x,z)`. Son eklenen altısı (`haritaSec` … `ekranda`) tip denetiminden geçti ama çalıştırılıp denenmedi.
- Kural, köprü, panel, SQL ve deneme sayfası parçaları hazır: `testler/`, `ev-sahibi/`, `KOPRU.md`, `yayin/istanbul.sql` (hiç çalıştırılmadı), `yayin/istanbul-geri-al.sql`, `deneme/` (127.0.0.1:3210, önce `npm run derle`), panel kopyası `../bulut-panel-istanbul` (orada commit edilmedi), `../Istanbul-Deneme.command` (çift tıklama denenmedi).

## Sıradaki işler (bu sırayla)
1. Oyun arayüzü, yeni dosyalarda (`src/istanbul/arayuz/`): semt etiketleri (uzakta ad + küçük sahiplik işareti, yaklaşınca sade), tapu kartı, ödül seçimi, düello ekranı, iki oyuncunun mal varlığı, maç geçmişi, semt arama, Sahiplik haritası düğmesi, gündüz/gün batımı/gece, OpenStreetMap kaynağı. Kazanma, otel kapma ve düello sahneleri. Kapılan oteller 1..`kapilan` numaralarıdır.
2. Gezegenden giriş: `src/ana.tsx` ve `src/arayuz/Hud.tsx`; İstanbul kendi tuvalinde çalışır, gezegen döngüsü durur. `yetenek('istanbul')` ve `yetenek('varlik')` yoksa "Panel güncellemesi gerekiyor". Deneme sayfası `ist-ac` = 1 yazar.
3. Ortaköy-Bebek, en az 5 eleştiri turu; sonra diğer bölgeler.
4. Akıcılık: uyarlanır kalite, hareketli kayıtta titreme/takılma kontrolü, telefon boyu, WebKit, açılış süresi, bellek.
5. Teslim dosyaları ve `~/Movies/istanbul-oyunu` (klasör boş duruyor).

## Bilinen kusurlar
- İskele üst yüzleri siyah çıkıyordu; üçgen yönü düzeltildi, son görüntüde tek tek bakılmadı.
- Kuruçeşme açıklarındaki ada düz bir levha; üstü boş.
- Sur-ı Sultani içi ve bazı bahçeler boş ve haki; kıyı şeridi ve meydanlar zayıf.
- Tarihi yapı yardımcısı iş bitmeden durduruldu: son değişiklikleri yalnız küçük ölçü ve renk ayarı, bakıldı ve kaydedildi. Saray ve Kapalıçarşı modellerine yakından bakılmadı.
- Ağaçlar: 2560×1440'ta ekranı dolduran koruda 3,2 ms (hedef 3). 15 Temmuz Köprüsü'nün askı halatları eğik çizildi, doğrulanmadı.
- Düzlemsel su yansıması yok. Gece ve gün batımı bu son halde görülmedi.
- iPhone'da hiç denenmedi; bu Mac'te Xcode yok.

## Ölçümler (Mac M6, Chrome, 1600×900, 1×, kısa ölçüm)
Ortanca kare 2,4–5,4 ms, %95'i en çok 9,5 ms. Açılış yerel dosyadan ~0,3 sn. Uzun kayıt ve gerçek ekran çözünürlüğü (2×) ölçülmedi.

## Komutlar
- Tip denetimi `npm run denetle` · test `npm test` · derleme `npm run derle`
- Veri hattı `sh scripts/istanbul/hepsi.sh [zemin|paket]` (~2 dk) · simge modelleri `node scripts/istanbul/simge.mjs` (model değişince)
- Görüntü: `ORNEK=1 node inceleme/sehir-cek.mjs '[{"ad":"o1","x":1000,"z":-500,"uz":420,"az":-30,"eg":24,"olc":1}]'` → `.yerel-arac/inceleme/sehir/`
- Hata ayıklama: `node inceleme/dene.mjs '<js>'`
- `semtler.json`, `oranlar.json` ya da `kurallar.ts` değişince `node scripts/panel-esitle.mjs <panel>`; Edirnekapı değiştiği için **şu an gerekiyor**.

## Erişim ve izinler
- GitHub: yazma yetkisi var (yalnız bakıldı). Supabase: tarayıcıda oturum yok, proje görülemedi; giriş Ferhat'ta.
- `npx`, `npm install`, `mv`, `open` izin penceresi açıyor; gece kullanılmıyor. `.claude` ayarına kural eklenmedi (Claude'a kapalı), hazır metin Ferhat'a verildi.

## Yan etki: onarılacak
- Bu iş için test tarayıcısı kurulurken ortak önbellekteki `webkit-2104` kayboldu. `araclar/celebi_tiklama` bu sürümü istiyor, WebKit denemeleri şu an çalışmaz. Onarım (indirme yapar): o klasörde `node node_modules/playwright-core/cli.js install webkit`. Ardından iki sürümün de (`webkit-2104`, `webkit-2413`) durduğuna bakılmalı.

## KARARLAR.md'ye yazılacaklar
- Para birimi "akçe", başlangıç 100.000. Kira, o maçın ödülünden ya da düellosundan önce ödenir.
- Otel sayısı izin verilen en çok olarak kendiliğinden alınır. El değiştirmeyen semtteki kapılmış oteller yerinde kalır.
- Silinen düello maçı düelloyu iptal eder. Ödüller kayıt sırasına göre uygulanır, ilk geçerli kayıt sayılır.
- Düello kilidi "ilk oyun" kaydıyla başlar, 6 saat sonra ya da maç bırakılınca düşer. Misafir maçları sayılmaz.
- Seri, bitiren maç başlangıçtan sonraysa sayılır; simge yapıyı kazanan seçer. 24.12.2026 00:00'dan sonraki maçlar sayılır.
- Simge yapılar hazır model yerine kodla kuruldu. Panel işi ayrı çalışma kopyasında. Depo ~80 MB büyür.
- Bayrak: Ferhat altın üstünde halka, Volkan kırmızı üstünde baklava (renk seçemeyen de ayırsın).

## YAYIN.md'ye yazılacaklar
- Sıra: SQL → modül (main'e yükleme kendiliğinden yayınlar) → Ferhat'ın paneli → Volkan'ın paneli.
- SQL'deki `ortak_taraflar(kullanici_id, ad)` ve `seri_id` gibi sütun adları tahmin; dosyanın başındaki ön kontrolle doğrulanacak.
- Volkan'a gerekenler: güncel `kopru-ev.ts` + `kopruTipleri`, iki yeni sunucu işlemi, Python kuralları, `istanbul` yeteneği. O zamana kadar onun panelinden girilen maç düello kilidi oluşturmaz. GitHub'daki otomatik derleme testleri çalıştırmıyor.

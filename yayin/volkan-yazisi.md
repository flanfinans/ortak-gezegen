# Volkan'ın Claude'una yapıştırılacak yazı

> Volkan'a onuncu yayından sonra gider. Dokuzuncu yayının yazısını yaptıysa yeni olan yalnız 1. bölümün 3. maddesi, eklentinin 1.4.1 sürümü ve 3. bölümdeki "Skor" satırıdır; ona yalnız kısa yazı (`volkan-yazisi-10.md`) yeter. KAMERA-SUNUCUSU yerine Ferhat'ın panelinin adresi yazılır (depoya yazılmaz). Çizginin altı olduğu gibi kopyalanır.
> Eklentisini yenilemezse skor yine doğru kişiye yazılır; yalnız adlar ve sıra ilk oktan önce görünmeyebilir.
> Panelini yenilemezse maç ekranında Ferhat'ın sesi kendiliğinden başlamayabilir.
> Bunlar yapılmadan da oyun Volkan'da çalışır; oyunun kendisi ona kendiliğinden gelir.

---

Ferhat'la ortak oynadığımız İstanbul dart oyunu için panelimde bir kereye mahsus şunları yap. Oyunun kendisi `github.com/flanfinans/ortak-gezegen` deposundan kendiliğinden güncelleniyor; ona dokunma. 1. bölümü sen yap, 2. bölümde indirmeyi sen yap ve bana yalnız tıklayacağım yerleri sırayla göster. Bitince ne yaptığını kısaca yaz. Panelimin başka hiçbir yerini değiştirme ve panelimin verisini oyuna verme.

## 1. Panel

1. Depodaki şu dosyaların güncel kopyasını panelimdeki eskilerinin yerine koy (yalnız tipleri çıkararak, içeriğini değiştirmeden): `ev-sahibi/kopru-ev.ts` ve onun yeni istediği `ev-sahibi/kamera-aday.ts`, `ev-sahibi/cerceve.ts`, `ev-sahibi/ekran-oku.ts` ve onun istediği dosyalar (`ev-sahibi/tahta.ts`, `ev-sahibi/tahta-yayin.ts`), `src/ortak/kopruTipleri.ts`, `src/ortak/dart.ts`.
   Oyunun çerçevesine bu dosyayla yalnız `autoplay` izni eklenir (Ferhat'ın sesi çalabilsin). Başka izin ekleme.
2. Kuralları sunucuda denetliyorsam `ev-sahibi/istanbul_kurallar.py` ile `src/ortak/istanbul/oranlar.json` ve `src/ortak/istanbul/semtler.json` dosyalarını da güncelle.
3. `KOPRU.md`'yi oku ve sunucumda eksik kalan işlemleri ekle. Büyük ihtimalle eksik olanlar: `plan-ekle`, `plan-gorsel`, `plan-liste`, `plan-iptal`, `plan-basla`, `plan-beklet`, `plan-paylas`. Bunlar yalnız veritabanındaki aynı adlı işlevleri benim oturumumla çağırır, kural yazman gerekmez.
   Autodarts bağlantısının yeni işi `oto-degistir` de `canli-yaz` içinde gelir; işleri tek tek listeliyorsam onu da ekle.
   `canli-yaz` isteğindeki `o` alanını ve `canli-bak` cevabını olduğu gibi aktar, tanımadığın alanı atma.
4. Oyunu yine depodaki `kanal.json`'daki güncel sürümden aç; sürüm sabitleme varsa kaldır.
5. Yeni bir anahtar, şifre ya da izin isteme. Ortak alanın anahtarı ve benim oturumum yalnız sunucuda kalsın.

6. Panel sunucum `/izle/skor` cevabını kendisi süzüyorsa `deneme: true` alanını da geçir.
7. Davetli seyirci için sunucumun süzdüğü alanlar (süzmüyorsa bir şey yapma, olduğu gibi geçsin):
   - `/izle/skor` isteğindeki `s` nesnesi: `c.y` ve `f` alanlarını da geçir (okların tahtadaki yeri).
   - `canli-yaz` isteğinde `t: 'oklar'` olanın `y` alanını geçir.
   - `izleyici-yay` isteğindeki `yayin` nesnesi: `ok` (`{ k, l, p, y? }`, süren turun okları) ve `v` (maçın sürümü) alanlarını da geçir. Bozuklarsa yalnız o alanı at, yayını reddetme. Örnek denetim depoda: `src/ortak/istanbul/izleyici.ts`, `yayinOku` ve `yayinDenetle`.
   - Seyirci mesajı artık en çok 120 harf ve emoji olabilir; sunucumda 60 harf sınırı ya da bu sınırı söyleyen yazı varsa 120 yap. Küfür, bağlantı, telefon, e-posta ve sıklık kuralları veritabanında, onlara dokunma.

8. Canlı kamera. Kameraların sunucusu Ferhat'ın panelidir; benimki yalnız isteği ona iletir, yeni anahtar gerekmez. Adresi `https://KAMERA-SUNUCUSU`, sunucumda ayar olarak dursun:
   - Depodaki `ev-sahibi/kamera-ilet.ts` dosyasını al: `const kamera = kameraIleti('https://KAMERA-SUNUCUSU')`.
   - `kamera` köprü işlemi: oturumum denetlendikten sonra `kamera.oyuncu(veri)` cevabını olduğu gibi döndür. `veri`yi de olduğu gibi yolla: `is` alanında yeni değerler var (`sessiz`, `cevir`, `tazele`, `ozet`, `birak`), tanımadığını atma. Oyunu açarken `kamera` yeteneğini bildir. `kamera-ac` için sunucuda iş yok, 1. maddedeki dosyayla gelir.
   - Seyirci sayfası bende de açılıyorsa `izleyiciSunucusu({ …, kamera })` ver; kendi yazdığım sunucuysa `POST /izle/kamera/izle` isteğini `kamera.izle(istek)` ile yanıtla ve sayfayı `<body data-kamera="1">` ile gönder.
   - `canli-yaz` cevabındaki `kam` ve `kod` alanlarını geçir, kayda yazma.
   - Oyunu açarken `kameraSayfasi` verme: o seçenek yalnız kameraların sunucusu olan panel içindir.
   - İçerik güvenliği kuralım (`Content-Security-Policy`) ya da `Permissions-Policy` için bir şey gevşetme; kamera izni yalnız Ferhat'ın panelindeki kamera sayfasında istenir.
9. Davetli seyirci sayfası bende de açılıyorsa `ev-sahibi/izleyici-sunucu.ts` dosyasını yenile. Kendi yazdığım sunucuysa: `/izle/bak` isteğindeki `o` alanını tanı (`o: 1` ise soran oyuncunun kendi cihazıdır, izleyen sayma), cevaptaki `izliyor` ve `bonus` alanlarını geçir; "ilk leg bitince taraf seçilmez, mesaj yazılmaz" diye bir denetimim varsa kaldır, kural artık veritabanında.

**Bitti sayılması için:** İstanbul'u açınca "Başlat" düğmesi ve menü yazıları görünmeli; "Davetler"de "İleri tarihli maç" bölümü olmalı; "Maç ayarı"nda "Autodarts bağlantısı", "Kameralar" ve "Deneme maçı" bölümleri olmalı; ayarlarda "panelin bir kez güncellenmeli" yazısı çıkmamalı.

## 2. Autodarts eklentisi

Autodarts sayfasına zaten gelen skoru, oyuncu adlarını, sırayı ve okların tahtadaki yerini okuyup oyuna yazan küçük bir Chrome eklentisi (sürüm 1.4.1). Autodarts'a istek atmaz, orada bir şey değiştirmez; şifre, çerez ve oturum okumaz. Yalnız maç skorunu ve okların yerini yazabilir. Kaynağı aynı depoda, `eklenti/` klasöründe; istersen önce oku.

**Senin yapacağın (Claude):**
1. `https://flanfinans.github.io/ortak-gezegen/eklenti/istanbul-dart-skoru.zip` dosyasını indir, içindeki `istanbul-dart-skoru` klasörünü kalıcı bir yere koy (örneğin Belgeler). Bu klasör silinirse eklenti de kapanır.
2. Klasördeki `manifest.json` dosyasına panelimin adresini ekle, başka bir şeyini değiştirme: `"externally_connectable": { "matches": ["https://PANELİMİN-ADRESİ/*"] }`. Böylece "Başlat" açık Autodarts sekmesini öne getirir; eklenti bu adresten yalnız "Autodarts'ı aç" isteğini kabul eder.
3. Eklenti bende zaten kuruluysa aynı klasörün içini yenile ve bana yalnız şunu söyle: `chrome://extensions`'da eklentinin yenile düğmesine bas, sonra açık Autodarts sayfasını yenile. Sürüm 1.4.1 yazmalı. Aşağıdaki adımlara o zaman gerek yok, bağlantı durur.
4. Klasörün yerini bana yaz.

**Benim yapacağım (bir kez, Chrome'da; Safari olmaz):**
1. Adres satırına `chrome://extensions` yaz. Sağ üstte "Geliştirici modu"nu aç.
2. "Paketlenmemiş öğe yükle"ye bas, o klasörü seç.
3. Panelimden İstanbul'u aç: Maç ayarı → Autodarts bağlantısı → "Bu bilgisayarı bağla". Çıkan kodu kopyala.
4. Chrome'un sağ üstünde eklenti simgesinden "İstanbul Dart Skoru"nu aç, kodu yapıştır, "Bağla"ya bas. "Oyuna bağlı." yazmalı.
5. Autodarts sayfası açıksa bir kez yenile.

## 3. Her maçta

- **Skor:** Oyunda "Başlat", Autodarts'ta yeni maç. Puan, Autodarts'ın o an sırada gösterdiği kişiye yazılır. Ekranın altında "Autodarts: … = Ferhat, … = Volkan" yazar; yanlışsa "Oyuncuları değiştir"e basarım, o maçta yazılmış puanlar da doğru kişiye geçer. Tanımadığı bir ad görürse bir kez "Bu kim?" diye sorar; o sırada atılan oklar kaybolmaz. Bilgisayar uykuya geçmesin, Autodarts sekmesi açık kalsın (önde olması gerekmez).
- **Kamera:** Oyunda Maç ayarı → Kameralar → "Kamera ekle"; çıkan karekodu telefonumla bir kez okuturum, kamera ve mikrofon iznini veririm. Telefon bundan sonra tanınır: maçtan önce aynı sayfayı açar, telefonu dik ya da yatay sabitlerim; maç başlayınca kendisi yayına geçer, bitince kapanır. Ekran kilitlenmesin, telefon şarjda olsun. Kamerayı kendi bilgisayarımdan açarsam ayrı bir sekmede açılır ve o sekme açık kalır.
- **Ses:** Yayındayken sesim Ferhat'a ve seyircilere gider. Bilgisayarda M tuşu, telefonda mikrofon düğmesi sesimi kapatır ve açar. Her yeni maç sesim açık başlar.
- **Görüntü takılırsa:** Kameralar → "Görüntüyü yenile". Maç durmaz.
- **Maçı bitir:** Tek kişinin basması yeter, 10 saniye içinde geri alınabilir. Set bitmeden basılırsa "Skor kaydedilsin mi?" diye sorar. Kaydedilen maç Geçmiş'te leg skoruyla ve "yarıda bitti" diye görünür; galibi ve ödülü olmaz, para hesabına girmez. Ferhat kaydetmeden bitirirse bende "Yine de kaydet" düğmesi çıkar, 24 saat geçerlidir. Tersi de aynıdır.

Autodarts bağlantısı "Maç ayarı"ndan kapatılır ya da kaldırılır; bunu Ferhat da ben de yapabiliriz. Kapalıyken ya da çalışmazsa skor tuşla girilir. Kamera ve ses hiçbir yerde kaydedilmez.

# Volkan'ın Claude'una yapıştırılacak yazı

> Volkan'a sekizinci yayından sonra gider. Eski yazıyı daha önce yaptıysa da bu yazı yeterlidir: yeni olan 1. bölümün 8. maddesidir (canlı kamera). KAMERA-SUNUCUSU yerine Ferhat'ın panelinin adresi yazılır (depoya yazılmaz). Çizginin altı olduğu gibi kopyalanır.
> Eklentisini yenilemezse skor ve oklar yine gelir, yalnızca tahtadaki noktalar eksik kalır.
> Bunlar yapılmadan da oyun Volkan'da çalışır; oyunun kendisi ona kendiliğinden gelir.

---

Ferhat'la ortak oynadığımız İstanbul dart oyunu için panelimde bir kereye mahsus şunları yap. Oyunun kendisi `github.com/flanfinans/ortak-gezegen` deposundan kendiliğinden güncelleniyor; ona dokunma. 1. bölümü sen yap, 2. bölümde indirmeyi sen yap ve bana yalnız tıklayacağım yerleri sırayla göster. Bitince ne yaptığını kısaca yaz. Panelimin başka hiçbir yerini değiştirme ve panelimin verisini oyuna verme.

## 1. Panel

1. Depodaki şu dosyaların güncel kopyasını panelimdeki eskilerinin yerine koy (yalnız tipleri çıkararak, içeriğini değiştirmeden): `ev-sahibi/kopru-ev.ts`, `ev-sahibi/cerceve.ts`, `ev-sahibi/ekran-oku.ts` ve onun istediği dosyalar (`ev-sahibi/tahta.ts`, `ev-sahibi/tahta-yayin.ts`), `src/ortak/kopruTipleri.ts`, `src/ortak/dart.ts`.
   Ekrandan okuma düzeltmesi bu dosyalarda: maç benim bilgisayarımdan okunurken ikinci sette durmasın.
2. Kuralları sunucuda denetliyorsam `ev-sahibi/istanbul_kurallar.py` ile `src/ortak/istanbul/oranlar.json` ve `src/ortak/istanbul/semtler.json` dosyalarını da güncelle.
3. `KOPRU.md`'yi oku ve sunucumda eksik kalan işlemleri ekle. Büyük ihtimalle eksik olanlar: `plan-ekle`, `plan-gorsel`, `plan-liste`, `plan-iptal`, `plan-basla`, `plan-beklet`, `plan-paylas`. Bunlar yalnız veritabanındaki aynı adlı işlevleri benim oturumumla çağırır, kural yazman gerekmez.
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
   - `kamera` köprü işlemi: oturumum denetlendikten sonra `kamera.oyuncu(veri)` cevabını olduğu gibi döndür. Oyunu açarken `kamera` yeteneğini bildir. `kamera-ac` için sunucuda iş yok, 1. maddedeki dosyayla gelir.
   - Seyirci sayfası bende de açılıyorsa `izleyiciSunucusu({ …, kamera })` ver; kendi yazdığım sunucuysa `POST /izle/kamera/izle` isteğini `kamera.izle(istek)` ile yanıtla ve sayfayı `<body data-kamera="1">` ile gönder.
   - `canli-yaz` cevabındaki `kam` ve `kod` alanlarını geçir, kayda yazma.
   - İçerik güvenliği kuralım (`Content-Security-Policy`) ya da `Permissions-Policy` için bir şey gevşetme; kamera izni yalnız Ferhat'ın panelindeki kamera sayfasında istenir.

**Bitti sayılması için:** İstanbul'u açınca "Başlat" düğmesi ve menü yazıları görünmeli; "Davetler"de "İleri tarihli maç" bölümü olmalı; "Maç ayarı"nda "Autodarts bağlantısı", "Kameralar" ve "Deneme maçı" bölümleri olmalı; ayarlarda "panelin bir kez güncellenmeli" yazısı çıkmamalı.

## 2. Autodarts eklentisi

Autodarts sayfasına zaten gelen skoru ve okların tahtadaki yerini okuyup oyuna yazan küçük bir Chrome eklentisi (sürüm 1.3.0). Autodarts'a istek atmaz, orada bir şey değiştirmez; şifre, çerez ve oturum okumaz. Yalnız maç skorunu ve okların yerini yazabilir. Kaynağı aynı depoda, `eklenti/` klasöründe; istersen önce oku.

**Senin yapacağın (Claude):**
1. `https://flanfinans.github.io/ortak-gezegen/eklenti/istanbul-dart-skoru.zip` dosyasını indir, içindeki `istanbul-dart-skoru` klasörünü kalıcı bir yere koy (örneğin Belgeler). Bu klasör silinirse eklenti de kapanır.
2. Klasördeki `manifest.json` dosyasına panelimin adresini ekle, başka bir şeyini değiştirme: `"externally_connectable": { "matches": ["https://PANELİMİN-ADRESİ/*"] }`. Böylece "Başlat" açık Autodarts sekmesini öne getirir; eklenti bu adresten yalnız "Autodarts'ı aç" isteğini kabul eder.
3. Eklenti bende zaten kuruluysa aynı klasörün içini yenile ve bana yalnız şunu söyle: `chrome://extensions`'da eklentinin yenile düğmesine bas, sonra açık Autodarts sayfasını yenile. Sürüm 1.3.0 yazmalı. Aşağıdaki adımlara o zaman gerek yok, bağlantı durur.
4. Klasörün yerini bana yaz.

**Benim yapacağım (bir kez, Chrome'da; Safari olmaz):**
1. Adres satırına `chrome://extensions` yaz. Sağ üstte "Geliştirici modu"nu aç.
2. "Paketlenmemiş öğe yükle"ye bas, o klasörü seç.
3. Panelimden İstanbul'u aç: Maç ayarı → Autodarts bağlantısı → "Bu bilgisayarı bağla". Çıkan kodu kopyala.
4. Chrome'un sağ üstünde eklenti simgesinden "İstanbul Dart Skoru"nu aç, kodu yapıştır, "Bağla"ya bas. "Oyuna bağlı." yazmalı.
5. Autodarts sayfası açıksa bir kez yenile.

**Sonra her maçta:** Oyunda "Başlat", Autodarts'ta yeni maç. İlk maçta "Bu hesaplar kimin?" diye bir kez sorar. Maç sürerken bilgisayar uykuya geçmesin, Autodarts sekmesi açık kalsın (önde olması gerekmez).
Bağlantı "Maç ayarı"ndan kapatılır ya da kaldırılır; bunu Ferhat da ben de yapabiliriz. Kapalıyken ya da çalışmazsa skor tuşla girilir.

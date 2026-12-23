# İstanbul oyununu yayına alma

**Durum: hiçbir adım yapılmadı.** Ferhat "yayına al" deyince bu sırayla uygulanır.
SQL gerçek veritabanında denenmedi; sütun adlarının bir bölümü tahmindir (1. adımdaki kontrol bunun içindir).

## 0. Yayından önce (bu Mac'te)
1. `npm run denetle`, `npm test`, `npm run derle`: üçü de hatasız.
2. Ferhat iPhone'da dener: ilk açılış 10 saniyenin altında mı, birkaç dakika gezince Safari sayfayı kapatıyor mu.
3. Panel kopyasını yenile: `node scripts/panel-esitle.mjs ../bulut-panel-istanbul`, sonra o klasörde `python3 test_istanbul.py`.
4. Panelin `ORTAK_ALAN.md` ve `schema.sql` dosyaları `yayin/istanbul.sql` ile aynı mı bak.

## 1. Supabase (giriş Ferhat'ta)
1. Proje yedeğinin tarihine bak.
2. SQL Editor'de `yayin/istanbul.sql` dosyasının başındaki "ÖNCE KONTROL ET" sorgularını tek tek çalıştır (yalnız okur).
   `ortak_taraflar(kullanici_id, ad)` ve dart sütunları (`seri_id` gibi) farklıysa 1. bölümdeki adları düzelt.
3. Dosyanın tamamını çalıştır. Eksik sütun bulursa hiçbir şey kurmadan durur.
4. Sondaki "SONRA DOĞRULA" sorgularını çalıştır.
Yeni tablo kurulur; mevcut dart, gezegen ve telsiz tablolarına dokunulmaz.

## 2. Oyun modülü (GitHub)
1. Uzak adres bilerek kapalıdır (`yayin-kapali`). Ferhat'ın onayıyla açılır.
2. `istanbul-oyunu` dalı main ile birleştirilir ve gönderilir. **main'e gönderme kendiliğinden yayınlar.**
3. GitHub'daki otomatik derleme testleri çalıştırmaz; 0. adım bu yüzden zorunlu.
4. Yayın bitince panelde gezegen, dart ve telsizi dene. Bu aşamada İstanbul "Panel güncellemesi gerekiyor" der; doğrusu budur.

## 3. Ferhat'ın paneli
1. `bulut-panel-istanbul` içindeki değişiklikler gözden geçirilip panelin main dalına alınır, Render yayınlar.
2. Aç: gezegen → İstanbul. Semtler boş, iki tarafta 100.000 akçe görünmeli.
3. Bir deneme maçı kaydet, ödül seç, maçı sil: ödül geri gitmeli.

## 4. Volkan'ın paneli
Volkan'ın kendisinin yapması gerekir. Aşağıdaki metin hazır; Ferhat isterse kendisi gönderir.

> Selam, ortak gezegene İstanbul oyunu ekledik: dart maçını kazanan İstanbul'dan semt alıyor. Senin panelinde çalışması için dört şey gerekiyor:
> 1. ortak-gezegen deposundaki `ev-sahibi/kopru-ev.ts` ve `src/ortak/kopruTipleri.ts` dosyalarının güncel halini paneline al.
> 2. Sunucuna iki işlem ekle: `istanbul-durum` ve `istanbul-hamle`. Ne alıp ne döndürdükleri KOPRU.md'nin "İstanbul" bölümünde yazıyor.
> 3. Kuralları sunucuda doğrulamak için `ev-sahibi/istanbul_kurallar.py` ile yanındaki `oranlar.json` ve `semtler.json` dosyalarını kopyala.
> 4. Sunucun tabloyu okuyabiliyorsa modülü açarken `istanbul` yeteneğini bildir.
> Bunları yapana kadar gezegen, dart ve telsiz sende aynen çalışır; İstanbul'a girince "Panel güncellemesi gerekiyor" yazar.

Volkan güncelleyene kadar onun panelinden girilen maçlar sayılır, ama düello kilidini başlatmaz.

## 5. Geri alma
- Modül: GitHub'daki `geri-al` işiyle önceki sürüme dön.
- Panel: Render'da önceki yayına dön.
- Yalnız İstanbul'u kapatmak: `yayin/istanbul-geri-al.sql`. Kayıt silinmez, tablo yeniden adlandırılır; gezegen ve dart çalışmaya devam eder.
Sıra: önce SQL (İstanbul hemen kapanır), gerekirse panel, en son modül.

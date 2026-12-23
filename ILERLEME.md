# İstanbul oyunu · ilerleme

Kesinti olursa buradan devam edilir. Dal: `istanbul-oyunu` (yalnız yerel; uzak depoya gönderilmez).

## Aşamalar
- [x] 0. Hazırlık: örnek sahne, köprü belgeleri, erişim kontrolü, paketler, test tarayıcısı
- [x] a. Kurallar ve testleri (75 test)
- [ ] b. Bütün İstanbul'un coğrafyası, 39 ilçe, bütün semtler (sade, oynanabilir)
- [ ] c. Ortaköy-Bebek hattı son kalite (en az 5 tur)
- [ ] d. Kaliteyi yayma
- [ ] e. Sahiplik işaretleri, arayüz, sahneler
- [ ] f. Akıcılık, telefon ekranı, hata kontrolü
- [ ] 7. Teslim: deneme sürümü, görüntüler, YAYIN.md

## Erişim kontrolü (24.12.2026)
- GitHub: yazma yetkisi VAR (davet kabul edilmiş; yalnız bakıldı).
- Supabase: tarayıcıda oturum yok, proje görülemedi. Giriş Ferhat'ta.

## Notlar
- Ham veri `.yerel-veri/`, test araçları `.yerel-arac/` (ikisi de depoya girmez).
- İzin penceresi açan komutlar (npx, npm install, mv, open) gece kullanılmıyor; tip denetimi `npm run denetle`, bütün veri hattı `sh scripts/istanbul/hepsi.sh [zemin|paket]`, simge modelleri `node scripts/istanbul/simge.mjs`.
- `.claude` ayar dosyasına izin kuralı eklenmedi (bana kapalı); hazır metin Ferhat'a sohbette verildi.
- İzin gerektirip atlanan adımlar: yok.

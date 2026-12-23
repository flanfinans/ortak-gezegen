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
- Şans kartları yapılmadı, kural yapısında yeri ayrıldı.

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

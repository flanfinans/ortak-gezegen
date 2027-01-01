# Volkan'a on birinci yayından sonra gidecek kısa yazı

> Ferhat gönderir. `yayin/istanbul-11.sql` çalıştıktan ve oyun yayınlandıktan sonra gider. Çizginin altı olduğu gibi kopyalanır; Volkan kendi Claude'una verir.

---

Ferhat'la ortak kullandığımız Supabase projesinin ücretsiz kotası doldu. Böyle sürerse istekler reddedilecek ve İstanbul dart oyunu duracak. Ferhat'ın paneli düzeltildi, benimkinde de düzeltilmesi gerekiyor. Panelimin başka hiçbir yerini değiştirme, veritabanına dokunma, yeni erişim açma.

Sorun büyük ihtimalle şu (önce kodumda doğrula): panelimin sunucusu gezegen açıkken birkaç saniyede bir maç geçmişini, hamleleri, telsizi, yapıları ve sahneyi Supabase'den baştan okuyor. Çoğu zaman hiçbiri değişmemiş oluyor.

**1. Asıl iş (mutlaka).** Sunucum bu tabloları bellekte tutsun, yalnız değişince yeniden okusun:
- Kullanıcının oturumuyla `POST /rest/v1/rpc/ortak_istanbul_imza` çağır (gövde `{}`). Cevap `{ "iz": "a.b.c.d" }`. Parçalar: dart kaydı (`ortak_dart_*`), hamleler (`ortak_istanbul_hamleler`, `_olaylar`, `_hava`), gezegen (`ortak_yapilar`, `ortak_sahne`, `ortak_tercihler`), telsiz (`ortak_telsiz`).
- Bir parça değişmediyse o tabloları okuma, bellektekini ver. İmzayı en sık 5 saniyede bir sor; değişmedikçe aralığı 15 saniyeye kadar aç. Aynı `iz` her `canli-bak` cevabında da gelir, maçta ayrıca sorma.
- Kendi yazdığım her şeyden sonra ve `istanbul-hamle` denetiminden önce imzayı yeniden sor.
- Gezegen kapalıyken ya da sekme arkadayken hiç sorma.
- `canli-bak` cevabında tanımadığın alanı atma (`iz` oyuna ulaşmalı).

**2. İkinci iş (iyi olur).** Canlı maçı saniyede bir sormak yerine anlık kanalı dinle: depodaki `KOPRU.md`, "Az veri" bölümü. Python sunucular için hazır istemci: `ev-sahibi/anlik.py`. Kanala yalnız sunucum bağlansın, tarayıcım bağlanmasın. Kanal koparsa eskisi gibi sorarak sürsün.

Bitince bana yalnız şunu söyle: gezegen açıkken bir dakikada Supabase'e kaç istek gidiyordu, şimdi kaç gidiyor.

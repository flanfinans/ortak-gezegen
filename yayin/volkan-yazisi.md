# Volkan'ın Claude'una yapıştırılacak yazı

> Durum: 1. bölüm hazır. 2. bölüm (Autodarts eklentisi) ikinci yayınla yazılacak. Yazı Volkan'a bir kez, ikisi de hazır olunca gider.
> Bu bölüm yapılmadan da birinci yayın Volkan'da çalışır; oyunun kendisi ona kendiliğinden gelir.

---

Ferhat'la ortak oynadığımız İstanbul dart oyunu için panelimde bir kereye mahsus şunları yap. Oyunun kendisi `github.com/flanfinans/ortak-gezegen` deposundan kendiliğinden güncelleniyor; ona dokunma. Bana iş bırakma, bitince ne yaptığını kısaca yaz. Panelimin başka hiçbir yerini değiştirme ve panelimin verisini oyuna verme.

## 1. Panel

1. Depodaki şu dosyaların güncel kopyasını panelimdeki eskilerinin yerine koy (yalnız tipleri çıkararak, içeriğini değiştirmeden): `ev-sahibi/kopru-ev.ts`, `ev-sahibi/cerceve.ts`, `ev-sahibi/ekran-oku.ts` ve onun istediği dosyalar (`ev-sahibi/tahta.ts`, `ev-sahibi/tahta-yayin.ts`), `src/ortak/kopruTipleri.ts`, `src/ortak/dart.ts`.
   Ekrandan okuma düzeltmesi bu dosyalarda: maç benim bilgisayarımdan okunurken ikinci sette durmasın.
2. Kuralları sunucuda denetliyorsam `ev-sahibi/istanbul_kurallar.py` ile `src/ortak/istanbul/oranlar.json` ve `src/ortak/istanbul/semtler.json` dosyalarını da güncelle.
3. `KOPRU.md`'yi oku ve sunucumda eksik kalan işlemleri ekle. Büyük ihtimalle eksik olanlar: `plan-ekle`, `plan-gorsel`, `plan-liste`, `plan-iptal`, `plan-basla`, `plan-beklet`, `plan-paylas`. Bunlar yalnız veritabanındaki aynı adlı işlevleri benim oturumumla çağırır, kural yazman gerekmez.
   `canli-yaz` isteğindeki `o` alanını ve `canli-bak` cevabını olduğu gibi aktar, tanımadığın alanı atma.
4. Oyunu yine depodaki `kanal.json`'daki güncel sürümden aç; sürüm sabitleme varsa kaldır.
5. Yeni bir anahtar, şifre ya da izin isteme. Ortak alanın anahtarı ve benim oturumum yalnız sunucuda kalsın.

**Bitti sayılması için:** İstanbul'u açınca "Başlat" düğmesi ve menü yazıları görünmeli; "Davetler"de "İleri tarihli maç" bölümü olmalı; ayarlarda "panelin bir kez güncellenmeli" yazısı çıkmamalı.

## 2. Autodarts eklentisi

(İkinci yayınla yazılacak.)

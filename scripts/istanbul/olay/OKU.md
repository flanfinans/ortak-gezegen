# Şehir olayları ve hava: günlük toplama

Günde bir kez çalışacak biçimde yazıldı. **Zamanlaması kurulmadı.** Hiçbir yere bir şey göndermez, yalnız `.yerel-arac/olay/` içine yazar.

- `node scripts/istanbul/olay/topla.mjs --ornek --kuru` · ağa çıkmadan örnek veriyle dener
- `node scripts/istanbul/olay/topla.mjs --canli --kuru` · gerçek havayı okur, ekrana yazar, kaydetmez
- `node scripts/istanbul/olay/topla.mjs --canli` · `hava.json` ve `olaylar.json` yazar; deneme oyunu `hava.json` varsa onu gösterir

`--canli` yazılmadan ağa çıkmaz.

Dosyalar: `kaynaklar.json` (adresler, hangisi açık) · `suzgec.mjs` (yasak konular) · `kalip.mjs` (hangi haber hangi olay, yüzdeler) · `topla.mjs` (sınırlar: haftada 1 büyük, günde 1 küçük).

Haber kaynağı açmadan önce adresini ve kullanım şartını elle doğrula, sonra `acik: true` yap ve önce `--kuru` ile bak.
Canlıya geçince panel bu iki dosyayı tablolara yazar (YAYIN.md); etki o satırdan hesaplanır, iki tarafta aynı çıkar.

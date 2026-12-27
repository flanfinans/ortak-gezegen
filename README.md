# Ortak Gezegen

Volkan ve Ferhat'ın panellerindeki ortak okyanus gezegeni: adalar, Dart Adası, telsiz, yapı düğmeleri, dart skor programı
ve sahne ayarları. Bu depo **tek kaynak**: iki panel de gezegeni buradan yükler. Biri buraya yeni bir özellik ekleyince
diğerinin panelinde de kendiliğinden görünür.

- **Yayın adresi:** https://flanfinans.github.io/ortak-gezegen/ (`kanal.json` güncel sürümü söyler; her sürüm `s/<sürüm>/`)
- **Görünüm ayarları** kodda değil, ortak alandaki `ortak_sahne` tablosundadır (gezegen boyutu, adalar, kulübeler,
  iskeleler, kayıklar, palmiyeler, kamp ateşleri, renkler, gece/gündüz). Gezegendeki **🎨 Sahne ayarları** panelinden
  ikimiz de değiştirebiliriz; her değişiklik kimin/ne zaman yaptığıyla ve eski değeriyle saklanır, "Geri al" ile döner.
- **Yalıtım:** modül panellerin içinde yalıtılmış bir çerçevede çalışır; panellerin hiçbir verisine erişemez, ağa çıkamaz.
  Ayrıntılar ve ev sahibi protokolü: [KOPRU.md](KOPRU.md).

## Kural: bu depoya asla

- anahtar, şifre, token, e-posta, panel adresi ya da kişisel/finans verisi yazma (depo herkese açık);
- ağ isteği (fetch, WebSocket, dış dosya) ekleme: veri yalnızca köprüden gelir, çerçevenin güvenlik politikası zaten engeller;
- köprüye yeni bir işlem eklemeden önce iki panelin ev sahibi tarafını da güncelle (izin listesi `src/ortak/kopruTipleri.ts`).

## Geliştirme

```bash
npm install
npm run gelistir        # http://127.0.0.1:3200/ — panelde ORTAK_GEZEGEN_ADRES=http://127.0.0.1:3200/
npm run denetle         # tip denetimi
npm run derle           # dist/
npm test                # İstanbul kuralları (TypeScript + Python karşılığı)
node deneme/sunucu.mjs  # http://127.0.0.1:3210/ — panelsiz yerel deneme (uydurma veri; önce npm run derle)
```

Klasörler: `src/sahne` (3B: gezegen, adalar, yapı halkası) · `src/arayuz` (telsiz, yapı düğmeleri, dart, sahne ayarları) ·
`src/ortak` (paylaşılan tipler, sahne ayarlarının şeması ve yedek değerleri) · `src/kopru.ts` (modül tarafı köprü) ·
`ev-sahibi/` (panellerin kopyaladığı ev sahibi köprüsü ve çerçeve yükleyici sayfası) · `eklenti/` (Autodarts skorunu okuyan tarayıcı eklentisi).

## Yayın ve geri alma

- `main`'e her push → GitHub Actions: tip denetimi, derleme, yeni sürüm `1.0.<n>` yayın dalına (`gh-pages`) ve
  `kanal.json`'da güncel. İki panel bir sonraki açılışta bu sürümü yükler. Onay adımı yoktur.
- Yeni sürüm panelde açılmazsa (betiği 15 sn içinde başlamazsa, sahnesi 90 sn içinde kurulmazsa ya da hata verirse) panel
  kendiliğinden son çalışan sürüme döner.
- Elle geri alma: **Actions → Geri al → Run workflow** (sürüm boş: bir önceki). Panel sunucusu bir sürümü sabitlemek isterse
  `ORTAK_GEZEGEN_SURUM=1.0.12` ortam değişkenini kullanır.

## Ortak çalışma

Depo `flanfinans` hesabında. Ferhat'ı eklemek için (bir kez): GitHub → depo → **Settings → Collaborators → Add people** →
Ferhat'ın GitHub kullanıcı adı → davet; Ferhat e-postasındaki daveti kabul eder. Ya da komutla:
`gh api -X PUT repos/flanfinans/ortak-gezegen/collaborators/<ferhat-kullanici-adi> -f permission=push`.

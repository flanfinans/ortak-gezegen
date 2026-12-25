# Dış varlıklar ve lisansları

| Varlık | Kaynak | Lisans | Nerede kullanıldı |
|---|---|---|---|
| Yollar, binalar, kıyı, parklar, semt ve ilçe sınırları, vapur hatları | OpenStreetMap, Geofabrik Türkiye özeti (`turkey-latest.osm.pbf`) | ODbL 1.0. "Harita verisi © OpenStreetMap katkıcıları" yazısı oyunun içinde hep görünür | `varliklar/` içindeki şehir paketleri, `semtler.json` |
| Ortak sahnedeki İstanbul maketi (`dunya.bin`, `dunya-renk.webp`) | Yukarıdaki harita ve yükseklik verisinin küçültülmüş hali, simgeler bu projenin modelleri | ODbL 1.0; sahnede "Harita © OpenStreetMap katkıcıları" yazar | Ortak gezegenin arkasındaki İstanbul dünyası |
| Otellerin adları (`oteller.json`) | OpenStreetMap, aynı özet; eksik semtlere elle eklenen otel adları | ODbL 1.0, aynı kaynak yazısı | Tapu kartı ve Genişle ekranı |
| Semtlerin ortalama konut kirası (`semtler.json` → `kira`) | emlakjet.com bölge karşılaştırmaları (Aralık 2026), eksikler için basındaki Endeksa ilçe değerleri | Yalnız ortalama sayılar | Apartman kirası |
| Sokak çizgileri ve adları (`y-*.bin`) | OpenStreetMap, aynı özet | ODbL 1.0, aynı kaynak yazısı | Çift tıklayınca çıkan sokak kartı |
| Saatlik hava (varlık değil, günlük veri) | Open-Meteo (api.open-meteo.com), anahtarsız | CC BY 4.0; ücretsiz uç yalnız ticari olmayan kullanım için, günlük istek sınırı var. Oyunda "Hava: Open-Meteo" yazar. **Bu şart bu turda sitesinden yeniden okunmadı, canlıya almadan önce bak: https://open-meteo.com/en/terms** | Haritadaki hava, hava kaynaklı olaylar |
| Saatlik olağan trafik (`trafik.bin`) | İstanbul Büyükşehir Belediyesi, İBB Açık Veri Portalı, [Saatlik Trafik Yoğunluk Veri Seti](https://data.ibb.gov.tr/dataset/hourly-traffic-density-data-set), Kasım 2024 | Atıf 4.0 Uluslararası ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.tr)) kapsamında lisanslanan kamu sektörü bilgilerini içerir. Veri değiştirildi: saat ve gün türüne göre ortalaması alındı, basamaklandırıldı. İBB'nin bu oyunu desteklediği anlamına gelmez. Oyunda "Trafik: İBB (CC BY 4.0)" yazar | Yollardaki araçların sıklığı ve hızı |
| Arazi yüksekliği | AWS Terrain Tiles (terrarium, z12) | Açık veri; kaynak veri setlerinin (SRTM ve diğerleri) kaynak gösterme şartı geçerlidir: https://github.com/tilezen/joerd/blob/master/docs/attribution.md | Arazi |
| Sıva, taş, asfalt, kaldırım, çim, kiremit, mermer dokuları | Poly Haven (polyhaven.com) | CC0 | `ayrinti.webp`, cephe ve ağaç dokuları |

Kullanılan Poly Haven dokuları: aerial_asphalt_01, aerial_grass_rock, asphalt_02, clay_roof_tiles, clay_roof_tiles_02,
coast_sand_01, cobblestone_floor_04, concrete_pavement, forest_floor, grey_plaster, herringbone_pavement,
large_sandstone_blocks, leafy_grass, marble_01, rock_wall_08, roof_tiles_14, white_plaster_02, white_sandstone_blocks_02.
(İndirilenlerin tamamı; bir bölümü son dokuya girmedi.)

Bu projede üretilenler: bütün simge yapılar, köprüler, camiler, taşıtlar, ağaçlar, cephe ve pencere dokuları, bayraklar, simgeler ve arayüz.
Kütüphaneler: three.js, React (ikisi de MIT). Yazı tipi eklenmedi, cihazın kendi yazı tipleri kullanılır.

ODbL notu: türetilmiş harita verisini (`varliklar/` paketleri) herkese açık yayınlamak, o verinin de ODbL ile sunulmasını gerektirir. Oyunun kodu ve modelleri bundan etkilenmez.

Haber kaynakları (`scripts/istanbul/olay/kaynaklar.json`): TRT Haber ve Anadolu Ajansı RSS adresleri yazılı ama **kapalı** (`acik: false`); adresleri ve kullanım şartları doğrulanmadı. Betik haberin başlığını, metnini ya da görselini oyuna almaz.
Google Sokak Görünümü: görüntü alınmaz ve saklanmaz, yalnız anahtarsız resmî bağlantı ayrı pencerede açılır.

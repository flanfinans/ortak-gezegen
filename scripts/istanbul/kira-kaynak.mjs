/**
 * Semtlerin ortalama konut kirası, ₺/m² · ay (Aralık 2026).
 * Kaynak: emlakjet.com kiralık daire sayfalarındaki "Bölgeler Fiyat Karşılaştırması" (ilan ortalaması; 22–25 Aralık 2026'da okundu).
 * MAHALLE: semtin kendi mahallesinin ya da mahallelerinin ortalaması. Sayfa 1.000 üstünü "1.0B" diye kısaltır; öyle yazılan 1.000 / 1.100 / 1.200 alındı.
 * TAHMIN: sayfada değeri olmayan semt; yanında neye dayandığı yazar. ILCE: mahallesi ayrı alınmayan ilçelerde ilçe ortalaması.
 */
export const MAHALLE = {
  // Kadıköy
  'kadikoy-carsi': 851, moda: 760, fenerbahce: 1000, kalamis: 1000, caddebostan: 1000, suadiye: 974, erenkoy: 902, bostanci: 833, goztepe: 914, feneryolu: 864, kozyatagi: 771, yeldegirmeni: 617, acibadem: 657, hasanpasa: 583, fikirtepe: 671, kiziltoprak: 855, haydarpasa: 617, merdivenkoy: 700, sahrayicedit: 773, kosuyolu: 637,
  // Beşiktaş
  'besiktas-carsi': 617, etiler: 950, levent: 864, ulus: 924, ortakoy: 685, 'arnavutkoy-besiktas': 799, kurucesme: 800, akatlar: 920, gayrettepe: 789, yildiz: 705, dikilitas: 741, akaretler: 782,
  // Sarıyer
  sariyer: 509, emirgan: 605, istinye: 540, yenikoy: 561, tarabya: 553, buyukdere: 514, 'rumeli-hisari': 551, baltalimani: 462, maslak: 863, zekeriyakoy: 853, kilyos: 696, bahcekoy: 457, ayazaga: 941, kirecburnu: 528, uskumrukoy: 879,
  // Fatih
  sultanahmet: 657, laleli: 412, aksaray: 457, fatih: 525, balat: 564, fener: 570, ayvansaray: 546, vefa: 513, kumkapi: 604, yenikapi: 608, samatya: 510, capa: 505, findikzade: 510, yedikule: 503, kocamustafapasa: 492, karagumruk: 523, topkapi: 533, zeyrek: 479,
  // Üsküdar
  uskudar: 641, kuzguncuk: 817, beylerbeyi: 694, cengelkoy: 539, kandilli: 1100, salacak: 649, altunizade: 788, selimiye: 638, baglarbasi: 604, camlica: 470, bulgurlu: 493, kisikli: 479, icadiye: 575, kucuksu: 543,
  // Beyoğlu
  taksim: 707, cihangir: 797, galata: 788, karakoy: 1000, galatasaray: 645, asmalimescit: 801, tophane: 985, findikli: 864, gumussuyu: 754, cukurcuma: 843, tarlabasi: 539, kasimpasa: 401, haskoy: 395, sutluce: 492, kabatas: 874,
  // Şişli
  tesvikiye: 892, osmanbey: 665, sisli: 692, mecidiyekoy: 519, bomonti: 905, ferikoy: 533, kurtulus: 480, pangalti: 618, harbiye: 1200, esentepe: 864, fulya: 645, okmeydani: 520,
  // Beykoz
  kanlica: 554, 'anadolu-hisari': 640, beykoz: 354, pasabahce: 431, cubuklu: 417, kavacik: 440, riva: 651, acarkent: 914,
  // Bakırköy, Eyüpsultan, Ataşehir, Maltepe, Küçükçekmece
  bakirkoy: 704, yesilkoy: 949, florya: 706, atakoy: 926, yesilyurt: 1100, incirli: 813,
  eyup: 426, alibeykoy: 534, kemerburgaz: 761, gokturk: 831, rami: 420, 'pierre-loti': 437,
  atasehir: 718, 'bati-atasehir': 768, icerenkoy: 472, kucukbakkalkoy: 669, kayisdagi: 566,
  maltepe: 635, kucukyali: 687, idealtepe: 705, altintepe: 647, basibuyuk: 594, zumrutevler: 504,
  kucukcekmece: 453, sefakoy: 474, halkali: 540, cennet: 579, atakent: 605,
};
export const TAHMIN = {
  bebek: 1080, // Etiler 950 × satış değeri oranı (Bebek 250 bin, Etiler 220 bin ₺/m², Temmuz 2026 basın listesi)
  nisantasi: 1046, // Teşvikiye 892 ile Harbiye 1.200 ortası
  macka: 958, // Teşvikiye, Harbiye, Vişnezade ortalaması
  saskinbakkal: 987, // Suadiye ile Caddebostan ortası
  balmumcu: 740, // Gayrettepe, Yıldız, Dikilitaş çevresi
  'rumeli-kavagi': 509, 'rumeli-feneri': 399, garipce: 399, agacli: 400, // Sarıyer Merkez; Gümüşdere
  eminonu: 508, sirkeci: 508, beyazit: 508, suleymaniye: 508, cagaloglu: 508, // Fatih ortalaması
  cankurtaran: 657, edirnekapi: 498, // Küçük Ayasofya; Karagümrük ile Atikali
  vanikoy: 820, harem: 643, // Kandilli ile Çengelköy; Selimiye ile Salacak
  sishane: 894, // Şahkulu ile Bereketzade
  'anadolu-kavagi': 365, poyrazkoy: 365, 'anadolu-feneri': 365, polonezkoy: 424, // Akbaba; Beykoz ortalaması
  buyukada: 684, heybeliada: 684, burgazada: 684, kinaliada: 684, // Endeksa ilçe değeri 547 (Mart 2026) × iki kaynak arasındaki fark, 1,25
};
export const ILCE = { Esenyurt: 321, Pendik: 433, Ümraniye: 483, Kağıthane: 521, Sancaktepe: 375, Bahçelievler: 563, Başakşehir: 462, Sultangazi: 348, Beylikdüzü: 385, Sultanbeyli: 321, Avcılar: 419, Arnavutköy: 321, Çekmeköy: 423, Büyükçekmece: 373, Tuzla: 427, Gaziosmanpaşa: 422, Kartal: 542, Bağcılar: 465, Silivri: 299, Zeytinburnu: 813, Bayrampaşa: 471, Esenler: 408, Şile: 457, Çatalca: 373, Güngören: 508 };
export const semtKirasiTL = (s) => MAHALLE[s.id] ?? TAHMIN[s.id] ?? ILCE[s.ilce];

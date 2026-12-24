/**
 * Olay kalıpları: hangi haber hangi şehir olayına dönüşür. Kalıbın bütün şartları tutmazsa olay alınmaz.
 * Başlığı burası yazar: kişi, sanatçı, şirket ya da takım adı geçmez. Yüzdeler oranlar.json sınırları (50–200) içindedir.
 */
import { duz } from './suzgec.mjs';
const BOGAZ_KIYI = ['ortakoy', 'arnavutkoy-besiktas', 'bebek', 'rumeli-hisari', 'emirgan', 'yenikoy', 'tarabya', 'cengelkoy', 'kandilli', 'anadolu-hisari'];
const KOPRULER = [
  { ad: '15 Temmuz Şehitler Köprüsü', yer: '15-temmuz-koprusu', soz: ['15 temmuz sehitler koprusu', 'bogazici koprusu'], semtler: ['ortakoy', 'balmumcu', 'beylerbeyi', 'altunizade'] },
  { ad: 'Fatih Sultan Mehmet Köprüsü', yer: 'fsm-koprusu', soz: ['fatih sultan mehmet koprusu', 'fsm koprusu', 'fsm de '], semtler: ['etiler', 'rumeli-hisari', 'kavacik', 'anadolu-hisari'] },
  { ad: 'Yavuz Sultan Selim Köprüsü', yer: 'yss-koprusu', soz: ['yavuz sultan selim koprusu'], semtler: ['garipce', 'poyrazkoy'] },
  { ad: 'Galata Köprüsü', yer: 'galata-koprusu', soz: ['galata koprusu'], semtler: ['karakoy', 'eminonu'] },
];
/** Etkinlik ve maç yerleri: yalnız yeri tartışmasız olanlar */
const SAHNELER = [
  { ad: 'Harbiye', soz: ['harbiye acikhava', 'cemil topuzlu', 'lutfi kirdar', 'cemal resit rey'], semtler: ['harbiye', 'nisantasi', 'macka'] },
  { ad: 'Maslak', soz: ['volkswagen arena', 'maslak'], semtler: ['maslak', 'ayazaga'] },
  { ad: 'Taksim', soz: ['taksim', 'istiklal caddesi', 'ataturk kultur merkezi', 'akm'], semtler: ['taksim', 'galatasaray', 'cihangir'] },
  { ad: 'Kadıköy', soz: ['kadikoy'], semtler: ['kadikoy-carsi', 'moda', 'yeldegirmeni'] },
  { ad: 'Yenikapı', soz: ['yenikapi'], semtler: ['yenikapi', 'aksaray', 'kumkapi'] },
  { ad: 'Emirgan', soz: ['emirgan korusu', 'lale festivali'], semtler: ['emirgan', 'istinye'] },
  { ad: 'Beşiktaş', soz: ['besiktas meydani', 'kucukciftlik'], semtler: ['besiktas-carsi', 'macka'] },
];
const STATLAR = [
  { ad: 'Beşiktaş', soz: ['tupras stadyumu', 'tupras stadi', 'besiktas park', 'dolmabahce stadi'], semtler: ['besiktas-carsi', 'akaretler', 'macka'] },
  { ad: 'Seyrantepe', soz: ['rams park', 'seyrantepe', 'ali sami yen'], semtler: ['seyrantepe', 'maslak'] },
  { ad: 'Kadıköy', soz: ['sukru saracoglu', 'chobani stadyumu', 'ulker stadyumu'], semtler: ['kadikoy-carsi', 'kiziltoprak', 'fenerbahce'] },
];
const var_ = (m, l) => l.some((k) => m.includes(` ${k}`)), bul = (m, l) => l.filter((x) => var_(m, x.soz)), birTane = (l) => (l.length === 1 ? l[0] : null); // iki yer birden geçiyorsa emin değiliz
const baskaYer = [' canakkale', ' izmir', ' ankara', ' antalya', ' bursa', ' trabzon', ' adana', ' kocaeli', ' izmit', ' yalova', ' mugla'];

/** İlçe adı → o ilçenin semt kimlikleri (kesintiler ilçeyle duyurulur); en çok 6 semt */
export function kesintiYeri(m, semtler) { const l = [...new Set(semtler.map((s) => s.ilce))].filter((i) => m.includes(duz(i).trimEnd() + ' ') || m.includes(`${duz(i).trimEnd()} ilces`)); return l.length === 1 ? { ad: l[0], semtler: semtler.filter((s) => s.ilce === l[0]).slice(0, 6).map((s) => s.id) } : null; }

/** Metinden olay: { tur, boy, baslik, semtler, yuzde, yer? } ya da null */
export function kalipla(metin, semtler) {
  const m = duz(metin); if (baskaYer.some((b) => m.includes(b))) return null;
  const kapali = var_(m, ['kapat', 'kapali', 'kapandi', 'durduruld', 'askiya']), kopru = birTane(bul(m, KOPRULER)), istanbul = m.includes(' istanbul');
  if (kopru && kapali && !var_(m, ['serit', 'yaya', 'manzara'])) return { tur: 'kopru', boy: 'buyuk', baslik: `${kopru.ad} trafiğe kapandı`, semtler: kopru.semtler, yuzde: 60, yer: kopru.yer };
  if (kopru && var_(m, ['serit', 'bakim', 'calisma'])) return { tur: 'trafik', boy: 'kucuk', baslik: `${kopru.ad} çevresinde bakım, trafik ağır`, semtler: kopru.semtler, yuzde: 80, yer: kopru.yer };
  if (m.includes(' istanbul bogazi') && !kopru) {
    if (var_(m, ['tanker', 'gemi']) && var_(m, ['makine ariza', 'dumen ariza', 'ariza'])) return { tur: 'tanker', boy: 'buyuk', baslik: 'Arızalanan gemi Boğaz’da römorkör bekledi', semtler: BOGAZ_KIYI, yuzde: 130 };
    if (kapali && var_(m, ['gemi traf', 'deniz traf', 'transit'])) return { tur: 'bogaz', boy: 'kucuk', baslik: 'Boğaz gemi trafiğine kapandı', semtler: BOGAZ_KIYI, yuzde: 85 };
  }
  const stat = birTane(bul(m, STATLAR)); if (stat && var_(m, ['mac', 'derbi', 'karsilas'])) return var_(m, ['derbi']) ? { tur: 'mac-gunu', boy: 'buyuk', baslik: `${stat.ad} çevresinde derbi günü`, semtler: stat.semtler, yuzde: 170 } : { tur: 'mac-gunu', boy: 'kucuk', baslik: `${stat.ad} çevresinde maç günü`, semtler: stat.semtler, yuzde: 130 };
  const sahne = birTane(bul(m, SAHNELER)); if (sahne && var_(m, ['festival'])) return { tur: 'festival', boy: 'buyuk', baslik: `${sahne.ad} festival yeri`, semtler: sahne.semtler, yuzde: 160 };
  if (sahne && var_(m, ['konser'])) return { tur: 'konser', boy: 'kucuk', baslik: `${sahne.ad} konser gecesine hazır`, semtler: sahne.semtler, yuzde: 130 };
  if (istanbul && var_(m, ['elektrik kesinti', 'su kesinti'])) { const y = kesintiYeri(m, semtler), su = var_(m, ['su kesinti']); if (y && !(su && var_(m, ['elektrik kesinti']))) return { tur: su ? 'su' : 'elektrik', boy: 'kucuk', baslik: `${y.ad} ilçesinde ${su ? 'su' : 'elektrik'} kesintisi`, semtler: y.semtler, yuzde: 75 }; }
  if (istanbul && birTane([['yunus'], ['flamingo'], ['caretta'], ['leylek'], ['gokkusagi']].filter((l) => var_(m, l))) && var_(m, ['bogaz', 'halic', 'sahil', 'gokyuzu'])) return m.includes(' yunus') && m.includes(' bogaz') ? { tur: 'sira-disi', boy: 'kucuk', baslik: 'Yunuslar Boğaz’da göründü', semtler: ['ortakoy', 'bebek', 'cengelkoy', 'kuzguncuk'], yuzde: 125 } : null;
  return null;
}

/** Havadan olay: yalnız ölçülen ya da öngörülen sayılardan; önümüzdeki 24 saate bakar */
export function havadanOlay(h, simdi) {
  const l = h.saatler.filter((s) => s.t >= simdi - 3_600_000 && s.t < simdi + 24 * 3_600_000); if (l.length < 6) return null;
  const top = (a) => l.reduce((t, s) => t + s[a], 0), enCok = (a) => l.reduce((x, s) => (s[a] > x[a] ? s : x), l[0]), r = enCok('ruzgar'), kar = top('kar'), yagmur = top('yagmur'), sisli = l.filter((s) => s.gorus < 800).length;
  if (kar >= 5) return { tur: 'hava', boy: 'buyuk', baslik: 'İstanbul kar altında', semtler: ['camlica', 'etiler', 'levent', 'bahcekoy', 'gokturk', 'atasehir', 'maslak', 'zekeriyakoy'], yuzde: 60 };
  if (r.ruzgar >= 60) { const lodos = r.yon > 125 && r.yon < 250; return { tur: 'hava', boy: 'buyuk', baslik: lodos ? 'Lodos kıyıyı dövüyor' : 'Boğaz’da sert poyraz', semtler: lodos ? ['kadikoy-carsi', 'moda', 'bostanci', 'suadiye', 'yesilkoy', 'bakirkoy', 'kumkapi', 'samatya'] : ['sariyer', 'kilyos', 'rumeli-kavagi', 'anadolu-kavagi', 'beykoz', 'tarabya'], yuzde: 65 }; }
  if (yagmur >= 35) return { tur: 'hava', boy: 'kucuk', baslik: 'Sağanak bütün gün sürecek', semtler: ['eminonu', 'karakoy', 'uskudar', 'besiktas-carsi', 'kadikoy-carsi'], yuzde: 80 };
  if (kar >= 0.5) return { tur: 'hava', boy: 'kucuk', baslik: 'İlk kar düştü, tepeler beyaz', semtler: ['camlica', 'pierre-loti', 'emirgan', 'yildiz'], yuzde: 125 };
  if (sisli >= 4) return { tur: 'hava', boy: 'kucuk', baslik: 'Boğaz’da sis, vapurlar yavaş', semtler: ['uskudar', 'besiktas-carsi', 'karakoy', 'kadikoy-carsi'], yuzde: 85 };
  return null;
}

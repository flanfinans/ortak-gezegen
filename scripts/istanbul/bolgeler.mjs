/** Semtlerin yapı dokusu: bina tarzı dağılımı, tipik kat sayısı, çatı ve doluluk. Tarz numaraları cephe.ts ile aynıdır. */
export const TIP = {
  tarihi: { t: { 4: 42, 0: 36, 2: 11, 11: 6, 3: 5 }, kat: [2, 4], kiremit: 0.72, en: 9, boy: 11, bosluk: 0.6, geri: 1.5, dukkan: 0.45 },
  beyoglu: { t: { 2: 62, 0: 25, 4: 9, 1: 4 }, kat: [4, 6], kiremit: 0.42, en: 11, boy: 15, bosluk: 0.3, geri: 1.5, dukkan: 0.7 },
  bogaz: { t: { 0: 26, 1: 23, 4: 18, 3: 15, 9: 18 }, kat: [2, 4], kiremit: 0.78, en: 13, boy: 13, bosluk: 4, geri: 3, dukkan: 0.22 },
  dolu: { t: { 0: 60, 1: 33, 2: 4, 11: 3 }, kat: [4, 6], kiremit: 0.42, en: 14, boy: 16, bosluk: 0.8, geri: 2, dukkan: 0.42 },
  sisli: { t: { 0: 50, 1: 24, 2: 26 }, kat: [5, 8], kiremit: 0.3, en: 15, boy: 18, bosluk: 0.5, geri: 2, dukkan: 0.55 },
  modern: { t: { 1: 56, 0: 34, 5: 7, 6: 3 }, kat: [5, 9], kiremit: 0.26, en: 19, boy: 19, bosluk: 7, geri: 5, dukkan: 0.3 },
  is: { t: { 6: 34, 1: 34, 0: 26, 7: 6 }, kat: [5, 12], kiremit: 0.08, en: 24, boy: 24, bosluk: 7, geri: 5, dukkan: 0.35 },
  kenar: { t: { 0: 50, 1: 32, 11: 18 }, kat: [3, 6], kiremit: 0.36, en: 13, boy: 14, bosluk: 1.5, geri: 2, dukkan: 0.35 },
  site: { t: { 5: 42, 1: 42, 0: 16 }, kat: [5, 13], kiremit: 0.16, en: 22, boy: 21, bosluk: 11, geri: 7, dukkan: 0.16 },
  villa: { t: { 9: 62, 1: 20, 4: 18 }, kat: [2, 3], kiremit: 0.85, en: 13, boy: 12, bosluk: 9, geri: 6, dukkan: 0.06 },
  koy: { t: { 9: 30, 4: 34, 0: 22, 11: 14 }, kat: [1, 3], kiremit: 0.88, en: 11, boy: 10, bosluk: 9, geri: 5, dukkan: 0.12 },
  ada: { t: { 3: 56, 4: 20, 9: 24 }, kat: [2, 3], kiremit: 0.92, en: 12, boy: 12, bosluk: 6, geri: 4, dukkan: 0.12 },
};
const ILCE = { Adalar: 'ada', Arnavutköy: 'koy', Ataşehir: 'modern', Avcılar: 'dolu', Bağcılar: 'kenar', Bahçelievler: 'dolu', Bakırköy: 'dolu', Başakşehir: 'site', Bayrampaşa: 'kenar', Beşiktaş: 'dolu', Beykoz: 'bogaz', Beylikdüzü: 'site', Beyoğlu: 'beyoglu', Büyükçekmece: 'villa', Çatalca: 'koy', Çekmeköy: 'kenar', Esenler: 'kenar', Esenyurt: 'site', Eyüpsultan: 'kenar', Fatih: 'tarihi', Gaziosmanpaşa: 'kenar', Güngören: 'dolu', Kadıköy: 'modern', Kağıthane: 'kenar', Kartal: 'dolu', Küçükçekmece: 'dolu', Maltepe: 'dolu', Pendik: 'dolu', Sancaktepe: 'kenar', Sarıyer: 'bogaz', Silivri: 'koy', Sultanbeyli: 'kenar', Sultangazi: 'kenar', Şile: 'koy', Şişli: 'sisli', Tuzla: 'dolu', Ümraniye: 'kenar', Üsküdar: 'dolu', Zeytinburnu: 'kenar' };
const OZEL = {
  tarihi: 'Kuzguncuk Hasköy Kasımpaşa Sütlüce Eyüp/Eyüpsultan', dolu: 'Aksaray Laleli Fındıkzade Çapa Fatih Moda Bostancı Yeşilköy Bakırköy Cihangir',
  beyoglu: 'Sirkeci Cağaloğlu Yeldeğirmeni Akaretler', bogaz: 'Bebek Ortaköy Kuruçeşme Arnavutköy/Beşiktaş Beylerbeyi Çengelköy Kandilli Vaniköy Salacak Yeşilyurt Florya', is: 'Levent Maslak Esentepe Mecidiyeköy Kozyatağı Batı_Ataşehir',
  sisli: 'Beşiktaş_Çarşı Gayrettepe Balmumcu Dikilitaş Fındıklı Kabataş Gümüşsuyu Taksim', modern: 'Etiler Ulus Akatlar Altunizade Kısıklı Çamlıca Ataköy Dragos Kavacık Ayazağa Merter', villa: 'Zekeriyaköy Uskumruköy Acarkent Bahçeköy Kemerburgaz Göktürk Alkent_2000 Tepeören Polonezköy Alemdağ',
  koy: 'Kilyos Garipçe Rumeli_Feneri Rumeli_Kavağı Anadolu_Feneri Anadolu_Kavağı Riva Poyrazköy Ömerli Ağaçlı', site: 'Kurtköy Atakent Halkalı Bahçeşehir Kayaşehir', kenar: 'Alibeyköy Samandıra Fikirtepe Okmeydanı',
};
const ozel = new Map(); for (const [t, l] of Object.entries(OZEL)) for (const a of l.split(' ')) { const [ad, il] = a.replace(/_/g, ' ').split('/'); ozel.set(il ? `${ad}/${il}` : ad, t); }
export const semtTipi = (s) => ozel.get(`${s.ad}/${s.ilce}`) ?? ozel.get(s.ad) ?? ILCE[s.ilce];
export const sec = (t, r) => { let k = 0; for (const v of Object.values(t)) k += v; r *= k; for (const [a, v] of Object.entries(t)) if ((r -= v) < 0) return +a; return 0; };

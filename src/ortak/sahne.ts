/**
 * Ortak gezegenin görünüm ayarları ("ortak_sahne" tablosu). Her anahtar tabloda ayrı bir satırdır (deger: JSON nesnesi);
 * iki panel de gezegeni yalnızca bu ayarlardan çizer. Tabloda olmayan ya da biçimi bozuk alanlar için aşağıdaki
 * varsayılanlar kullanılır (gezegen hiçbir zaman bozulmaz).
 *
 * Birimler gezegenin iç birimidir: gezegen R = gezegen.R ile kurulur, kökü gezegen.olcek kadar büyütülür (sahnede R × olcek).
 * Ada şekli: kıyı yarıçapı r(θ) = r0 · (1 + a1·sin(3θ+faz) + a2·sin(5θ+2·faz) + a3·sin(2θ+3·faz)); (cx, cz) adanın merkezi,
 * +z gezegenin önü (kameraya bakan taraf).
 *
 * Bu dosyada hiçbir kişisel veri yoktur: adlar ve etiketler tablodan gelir; buradakiler yalnızca yedek değerlerdir.
 */

export type AdaSekli = { cx: number; cz: number; r0: number; a: [number, number, number]; faz: number };
export type Figur = { kisi: string; ten: string; sac: string; pantolon: string; kiyafet: string };

export type SahneAyar = {
  gezegen: {
    R: number; olcek: number; ad: string; adRenk: string; donmeHizi: number;
    atmosferGunduz: string; atmosferGece: string; ledRenk: string; pervazRenk: string; yanRenk: string; yuzeyIsik: string;
  };
  renkler: {
    suDerin: string; suOrta: string; suSig: string; gok: string; geceGok: string;
    kum: string; islakKum: string; dip: string; cim: string; cim2: string; kuru: string; toprak: string; kaya: string;
  };
  ana_adalar: { liste: { id: string; ad: string; renk: string; sekil: AdaSekli; arazi: 'duz' | 'tepelik'; tepeler: [number, number, number, number][]; palmiye: number; kaya: number; cali: number; etiketY: number }[] };
  kulubeler: { olcek: number; liste: { ada: string; tip: 'ahsap' | 'kerpic'; dx: number; dz: number; yon: number; figur: Figur | null }[] };
  kucuk_adalar: { liste: { id: string; ad: string; renk: string; yapi: 'agacEv' | 'kule' | 'yok'; sekil: AdaSekli; palmiye: number; etiketY: number; yapiDx: number; yapiDz: number; yapiYon: number; yakinda: boolean }[] };
  dart_adasi: { goster: boolean; ad: string; renk: string; sekil: AdaSekli; palmiye: number; tahtaDz: number; etiketY: number };
  iskeleler: { liste: { ada: string; aci: number; uzunluk: number }[] };
  kayiklar: { goster: boolean; boya: string; govde: string; sallanma: number };
  palmiyeler: { olcek: number; anaBoy: [number, number]; kucukBoy: [number, number]; dartBoy: [number, number]; kucukOlcek: number; dartOlcek: number };
  kamp_atesleri: { adet: number; uzaklik: number; alevBoyut: number; parilti: number };
  /** Ortak gezegenin sağında ve solunda ateş dünyaları (alev, kor, duman). Uzunluklar ortak gezegenin iç birimiyle
   *  (sahnede × gezegen.olcek); olcek: ortak gezegene göre büyüklük; uzaklik: merkezden yana (yapı halkasının dışında); geri: arkaya */
  ates_dunyalari: {
    goster: boolean; olcek: number; uzaklik: number; geri: number; yukseklik: number; alev: number; duman: number; donmeHizi: number;
    /** Sağdaki (kırmızı) dünyadan soldakine arada bir kuyruklu alev topu; topAralik: ortalama bekleme (sn), topSure: uçuş (sn) */
    alevTopu: boolean; topAralik: number; topSure: number;
    liste: { id: string; ad: string; taraf: string; adRenk: string; kabuk: string; kor: string; parlak: string; alevAlt: string; alevUst: string; duman: string; atmosfer: string; led: string; pervaz: string }[];
  };
  /** İstanbul dünyası: ortak gezegenin arkasında. Uzunluklar iç birimle; olcek: ortak gezegene göre büyüklük; konum: sağa (+) sola (−);
   *  geri: arkaya; yukseklik: yukarı; egim: öne eğiklik (radyan); donme: gövdenin dönüşü; bina ve hareket: 0–1 çarpan */
  istanbul_dunyasi: {
    goster: boolean; ad: string; adRenk: string; adYukseklik: number; olcek: number; konum: number; geri: number; yukseklik: number; egim: number; donme: number; bina: number; hareket: number;
    led: string; pervaz: string; govdeKoyu: string; govdeAcik: string; damar: string; atmosfer: string; suDerin: string; suSig: string; ferhat: string; volkan: string;
  };
  gece_gunduz: { geceTon: string; gecisHizi: number; gunesYon: [number, number, number]; gunesRenk: string; gunesGuc: number; isikGok: string; isikYer: string; isikGuc: number; ortam: number; arkaPlanGunduz: string; arkaPlanGece: string; yildiz: boolean };
};
export type SahneAnahtar = keyof SahneAyar;
export const SAHNE_ANAHTARLARI: SahneAnahtar[] = ['gezegen', 'renkler', 'ana_adalar', 'kulubeler', 'kucuk_adalar', 'dart_adasi', 'iskeleler', 'kayiklar', 'palmiyeler', 'kamp_atesleri', 'ates_dunyalari', 'istanbul_dunyasi', 'gece_gunduz'];

/** Yedek değerler (tablo okunamazsa). Şekil ve yerleşim tablodaki ilk kurulumla aynıdır; adlar geneldir. */
export const VARSAYILAN: SahneAyar = {
  gezegen: { R: 71, olcek: 2, ad: 'Ortak Köşe', adRenk: '#22d3ee', donmeHizi: 0.02, atmosferGunduz: '#7cedff', atmosferGece: '#5069b3', ledRenk: '#22d3ee', pervazRenk: '#cdb98c', yanRenk: '#3f4a52', yuzeyIsik: '#06223f' },
  renkler: { suDerin: '#071a3d', suOrta: '#0e4f86', suSig: '#2fd3c4', gok: '#9cc6f0', geceGok: '#0d1530', kum: '#e3cf9e', islakKum: '#b39462', dip: '#8f7c55', cim: '#5a8a35', cim2: '#77a043', kuru: '#8a8a4a', toprak: '#8d7552', kaya: '#7d7468' },
  ana_adalar: {
    liste: [
      { id: 'sol', ad: 'Sol Ada', renk: '#fb923c', sekil: { cx: -28, cz: -6, r0: 21, a: [0.05, 0.03, 0.04], faz: 0.7 }, arazi: 'duz', tepeler: [[0, 0, 0.3, 15]], palmiye: 17, kaya: 11, cali: 0, etiketY: 13 },
      { id: 'sag', ad: 'Sağ Ada', renk: '#60a5fa', sekil: { cx: 28, cz: -7, r0: 21.3, a: [0.06, 0.035, 0.04], faz: 2.3 }, arazi: 'tepelik', tepeler: [[6.75, -14.4, 4.5, 5.4], [-5.25, -15.6, 2.8, 4.2], [15.3, -7.5, 1.8, 3.9]], palmiye: 14, kaya: 18, cali: 15, etiketY: 15 },
    ],
  },
  kulubeler: {
    olcek: 1.4,
    liste: [
      { ada: 'sol', tip: 'ahsap', dx: 11, dz: -3.5, yon: -0.75, figur: { kisi: '', ten: '#d9a77f', sac: '#2b1d14', pantolon: '#34363d', kiyafet: '#f97316' } },
      { ada: 'sag', tip: 'kerpic', dx: -11, dz: -3.5, yon: 0.75, figur: { kisi: '', ten: '#c08a62', sac: '#16110d', pantolon: '#1d2a47', kiyafet: '#2563eb' } },
    ],
  },
  kucuk_adalar: {
    liste: [
      { id: 'agacEv', ad: 'Ağaç Ev', renk: '#86efac', yapi: 'agacEv', sekil: { cx: -20, cz: -39.5, r0: 6.1, a: [0.05, 0.03, 0.03], faz: 1.4 }, palmiye: 14, etiketY: 17, yapiDx: -0.6, yapiDz: -1.6, yapiYon: 0.35, yakinda: true },
      { id: 'kule', ad: 'Elektrik Kulesi', renk: '#fde047', yapi: 'kule', sekil: { cx: 20, cz: -39.5, r0: 6.1, a: [0.05, 0.035, 0.03], faz: 3.9 }, palmiye: 14, etiketY: 25, yapiDx: 0.6, yapiDz: -1.6, yapiYon: -0.2, yakinda: true },
    ],
  },
  dart_adasi: { goster: true, ad: 'Dart Adası', renk: '#7dd3fc', sekil: { cx: 0, cz: 13, r0: 4.4, a: [0.04, 0.03, 0.03], faz: 0.3 }, palmiye: 10, tahtaDz: -1.2, etiketY: 21.5 },
  iskeleler: {
    liste: [
      { ada: 'sol', aci: 1.8207963, uzunluk: 10 }, { ada: 'sag', aci: 1.3207963, uzunluk: 10 },
      { ada: 'agacEv', aci: 2.6915927, uzunluk: 5.5 }, { ada: 'kule', aci: 0.45, uzunluk: 5.5 }, { ada: 'dart', aci: 1.5707963, uzunluk: 5.5 },
    ],
  },
  kayiklar: { goster: true, boya: '#2f6f8f', govde: '#e9dccb', sallanma: 1 },
  palmiyeler: { olcek: 1.4, anaBoy: [3.8, 4.8], kucukBoy: [3.6, 4.6], dartBoy: [3.4, 4.2], kucukOlcek: 0.78, dartOlcek: 0.72 },
  kamp_atesleri: { adet: 6, uzaklik: 6.4, alevBoyut: 1.5, parilti: 6.5 },
  ates_dunyalari: {
    goster: true, olcek: 0.6667, uzaklik: 262, geri: 30, yukseklik: 0, alev: 1, duman: 1, donmeHizi: 0.03,
    alevTopu: true, topAralik: 7, topSure: 2.8,
    liste: [
      { id: 'volkan', ad: 'Volkan', taraf: 'sag', adRenk: '#ff3b2f', kabuk: '#5a0805', kor: '#ff2a0a', parlak: '#ffb36b', alevAlt: '#ff2a00', alevUst: '#ffd08a', duman: '#3a2a28', atmosfer: '#ff2a12', led: '#ff3b2f', pervaz: '#3b2320' },
      { id: 'ferhat', ad: 'Ferhat', taraf: 'sol', adRenk: '#ffd60a', kabuk: '#b88a00', kor: '#ffd500', parlak: '#fff6c2', alevAlt: '#ffb000', alevUst: '#fffbe6', duman: '#5a5040', atmosfer: '#ffd000', led: '#ffe14d', pervaz: '#6b5420' },
    ],
  },
  istanbul_dunyasi: {
    goster: true, ad: 'İstanbul', adRenk: '#ffd98a', adYukseklik: 58, olcek: 1.9, konum: 0, geri: 300, yukseklik: 116, egim: 0.3, donme: 0.012, bina: 1, hareket: 1,
    led: '#ffe3ab', pervaz: '#e9d9b6', govdeKoyu: '#071433', govdeAcik: '#143a72', damar: '#ffbe4d', atmosfer: '#ffdca6', suDerin: '#06305c', suSig: '#1d8a9c', ferhat: '#ffb81c', volkan: '#e01b2c',
  },
  gece_gunduz: { geceTon: '#95a0c5', gecisHizi: 3, gunesYon: [0.4, 0.8, 0.3], gunesRenk: '#fff3e0', gunesGuc: 2.4, isikGok: '#cfe0ff', isikYer: '#767b84', isikGuc: 0.9, ortam: 0.45, arkaPlanGunduz: '#0b1030', arkaPlanGece: '#03050f', yildiz: true },
};

// --- Okuma: tablodaki değerleri yedeklerle birleştir (yanlış türdeki alan yok sayılır) -----------------------------------
const nesneMi = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const renkMi = (x: unknown) => typeof x === 'string' && /^#[0-9a-fA-F]{6}$/.test(x);

/** Yedek değerin biçimine göre birleştirir: sayı sonlu sayı, renk "#rrggbb", dizi aynı türde öğeler, nesne özyinelemeli */
function birlestir<T>(yedek: T, gelen: unknown): T {
  if (Array.isArray(yedek)) {
    if (!Array.isArray(gelen)) return yedek;
    if (yedek.length && nesneMi(yedek[0])) return gelen.filter(nesneMi).slice(0, 40).map((g) => birlestir(yedek[0], g)) as T;
    if (yedek.length && typeof yedek[0] === 'number') return (gelen.length === yedek.length && gelen.every((n) => typeof n === 'number' && Number.isFinite(n)) ? gelen : yedek) as T;
    if (yedek.length && Array.isArray(yedek[0])) return gelen.filter((g) => Array.isArray(g) && g.length === (yedek[0] as unknown[]).length && g.every((n) => typeof n === 'number' && Number.isFinite(n))).slice(0, 20) as T;
    return yedek;
  }
  if (nesneMi(yedek)) {
    if (!nesneMi(gelen)) return yedek;
    const s: Record<string, unknown> = {};
    for (const k of Object.keys(yedek)) {
      const y = (yedek as Record<string, unknown>)[k];
      s[k] = y === null ? (nesneMi(gelen[k]) ? gelen[k] : gelen[k] === null ? null : y) : birlestir(y, gelen[k]);
    }
    return s as T;
  }
  if (typeof yedek === 'number') return (typeof gelen === 'number' && Number.isFinite(gelen) ? gelen : yedek) as T;
  if (typeof yedek === 'boolean') return (typeof gelen === 'boolean' ? gelen : yedek) as T;
  if (typeof yedek === 'string') {
    if (renkMi(yedek)) return (renkMi(gelen) ? gelen : yedek) as T;
    return (typeof gelen === 'string' ? gelen.slice(0, 60) : yedek) as T;
  }
  return yedek;
}

/** Liste öğelerinin yedeğini ilk öğeden değil, aynı kimlikli (id/ada) yedekten al */
function listeBirlestir<T extends Record<string, unknown>>(yedekler: T[], gelen: unknown, anahtar: keyof T): T[] {
  if (!Array.isArray(gelen)) return yedekler;
  return gelen.filter(nesneMi).slice(0, 40).map((g, i) => {
    const y = yedekler.find((x) => x[anahtar] === g[anahtar as string]) ?? yedekler[Math.min(i, yedekler.length - 1)];
    return birlestir(y, g);
  });
}

/** Tablodaki satırlardan (anahtar → değer) tam ayar nesnesi */
export function sahneOku(satirlar: Record<string, unknown> | null | undefined): SahneAyar {
  const g = satirlar ?? {};
  const V = VARSAYILAN;
  const s = {} as SahneAyar;
  for (const k of SAHNE_ANAHTARLARI) (s as Record<string, unknown>)[k] = birlestir(V[k], g[k]);
  // Listeler: her öğe kendi kimliğinin yedeğiyle
  const al = (k: SahneAnahtar) => (nesneMi(g[k]) ? (g[k] as Record<string, unknown>).liste : undefined);
  s.ana_adalar.liste = listeBirlestir(V.ana_adalar.liste, al('ana_adalar'), 'id');
  s.kulubeler.liste = listeBirlestir(V.kulubeler.liste, al('kulubeler'), 'ada');
  s.kucuk_adalar.liste = listeBirlestir(V.kucuk_adalar.liste, al('kucuk_adalar'), 'id');
  s.iskeleler.liste = listeBirlestir(V.iskeleler.liste, al('iskeleler'), 'ada');
  s.ates_dunyalari.liste = listeBirlestir(V.ates_dunyalari.liste, al('ates_dunyalari'), 'id').slice(0, 4);
  // Akıl sınırları (bozuk bir değer sahneyi ağırlaştırmasın)
  s.gezegen.R = sinirla(s.gezegen.R, 20, 200); s.gezegen.olcek = sinirla(s.gezegen.olcek, 0.25, 6);
  s.kamp_atesleri.adet = Math.round(sinirla(s.kamp_atesleri.adet, 0, 20));
  for (const a of s.ana_adalar.liste) { a.palmiye = Math.round(sinirla(a.palmiye, 0, 80)); a.kaya = Math.round(sinirla(a.kaya, 0, 80)); a.cali = Math.round(sinirla(a.cali, 0, 80)); }
  for (const a of s.kucuk_adalar.liste) a.palmiye = Math.round(sinirla(a.palmiye, 0, 60));
  s.dart_adasi.palmiye = Math.round(sinirla(s.dart_adasi.palmiye, 0, 60));
  { const d = s.ates_dunyalari; d.olcek = sinirla(d.olcek, 0.2, 1.5); d.uzaklik = sinirla(d.uzaklik, 0, 600); d.geri = sinirla(d.geri, -300, 300); d.yukseklik = sinirla(d.yukseklik, -200, 200); d.alev = sinirla(d.alev, 0, 2); d.duman = sinirla(d.duman, 0, 2); d.donmeHizi = sinirla(d.donmeHizi, -1, 1); d.topAralik = sinirla(d.topAralik, 2, 120); d.topSure = sinirla(d.topSure, 0.8, 8); }
  { const d = s.istanbul_dunyasi; d.olcek = sinirla(d.olcek, 0.5, 3); d.konum = sinirla(d.konum, -600, 600); d.geri = sinirla(d.geri, -600, 900); d.yukseklik = sinirla(d.yukseklik, -400, 500); d.egim = sinirla(d.egim, -0.6, 0.9); d.donme = sinirla(d.donme, -1, 1); d.bina = sinirla(d.bina, 0, 1); d.hareket = sinirla(d.hareket, 0, 4); d.adYukseklik = sinirla(d.adYukseklik, 0, 300); }
  return s;
}
const sinirla = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/**
 * Ortak Köşe · Dart skor programı (elle giriş): istemci ve sunucunun paylaştığı kurallar ve hesaplar.
 * Veri ortak alanda (Supabase: ortak_dart_oyuncular, ortak_dart_maclar, ortak_dart_seriler); panelin finans verisiyle bağı yoktur.
 *
 * Yapı: OYUN → MAÇ → SERİ → ana skor tablosu.
 *  - Maç: her oyunu alan +1; 5 oyuna ilk ulaşan maçı kazanır. Maçta para yoktur.
 *  - Seri: 5 maça ilk ulaşan seriyi kazanır. Seriler numaralıdır: "Birinci oyun", "İkinci oyun"…
 *  - Ana skor tablosu: kazanılan SERİ sayısı (Ferhat iki seri kazandıysa Ferhat 2 – 0).
 *  - Para yalnızca seri bitince: (kazananın maç sayısı − kaybedenin) × maç değeri; kaybeden kazanana öder.
 *    Örnek: 5–3, maç 2.000 TL → 4.000 TL; 5–0 → 10.000 TL. Maç değeri seri başlarken seçilir (varsayılan 2.000 TL).
 *  - Silinen maç seri skorundan da düşer. Bitmiş bir seriden maç silinirse seri yeniden açılır (son seriyse) ya da
 *    "yarıda kaldı" olur (sonrasında yeni seri başlamışsa); yarıda kalan seride para hesaplanmaz.
 * Yeni maçın hangi seriye gideceğine ortak alan (veritabanı) karar verir: son seri bitmemişse ona, bitmişse yeni seri.
 */

/** Maçı kazanmak için oyun sayısı */
export const DART_HEDEF = 5;
/** Seriyi kazanmak için maç sayısı */
export const DART_SERI_HEDEF = 5;
/** Varsayılan maç değeri (TL) */
export const DART_MAC_DEGERI = 2000;
/** Maç değeri (TL): 1 … 1.000.000, tam sayı */
export const DART_UCRET_AZAMI = 1_000_000;
export const DART_OYUNCU_AD_AZAMI = 20;

export type DartMacDTO = {
  id: string;
  /** Bağlı olduğu seri (eski kurulumda yok: null) */
  seriId: string | null;
  oyuncu1: string; oyuncu2: string; skor1: number; skor2: number;
  /** Oyun oyun döküm: her oyunu alan taraf (1 = oyuncu1, 2 = oyuncu2) */
  oyunlar: (1 | 2)[];
  kazanan: string; kaybeden: string;
  baslangic: string; bitis: string; planlananBitis: string | null; sureSn: number;
  ekleyen: string;
  /** Silinmiş (geri alınabilir): seri skoruna, borçlara ve lidere girmez */
  silindi: boolean; silen: string | null; silmeZamani: string | null;
};
export type DartSeriDTO = {
  id: string; no: number; oyuncu1: string; oyuncu2: string;
  /** Bu seride bir maçın değeri (TL), seri boyunca sabit */
  macDegeri: number;
  odendi: boolean; odemeTarihi: string | null; odeyen: string | null;
  olusturan: string | null; olusturmaZamani: string;
};
export type DartDurumDTO = {
  surum: string; oyuncular: string[]; maclar: DartMacDTO[];
  /** Seriler (null: ortak alanda seri tablosu henüz kurulmadı; seriHata nedenini söyler) */
  seriler?: DartSeriDTO[] | null; seriHata?: string;
};
export type DartLider = { ad: string; galibiyet: number } | null;

/** Hesaplanmış seri */
export type DartSeri = DartSeriDTO & {
  /** "Birinci oyun" */
  ad: string;
  /** Kazanılan maç sayıları (oyuncu1, oyuncu2) */
  skor1: number; skor2: number;
  /** Silinmemiş maçları, eskiden yeniye */
  maclar: DartMacDTO[];
  /** suruyor: son seri, 5'e ulaşan yok · bitti: biri 5'e ulaştı · yarim: sonrasında yeni seri başlamış ama bu 5'e ulaşmıyor */
  durum: 'suruyor' | 'bitti' | 'yarim';
  kazanan: string | null; kaybeden: string | null;
  /** Kaybedenin ödeyeceği (yalnızca bitmiş seride; değilse 0) */
  tutar: number;
  /** Serinin bittiği an (5. galibiyet maçının bitişi) */
  bitisZamani: string | null;
};

const BIRLER = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
const BIRLER_SIRA = ['', 'birinci', 'ikinci', 'üçüncü', 'dördüncü', 'beşinci', 'altıncı', 'yedinci', 'sekizinci', 'dokuzuncu'];
const ONLAR = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];
const ONLAR_SIRA = ['', 'onuncu', 'yirminci', 'otuzuncu', 'kırkıncı', 'ellinci', 'altmışıncı', 'yetmişinci', 'sekseninci', 'doksanıncı'];
/** Sıra sayısı sözle: 1 → "Birinci", 23 → "Yirmi üçüncü"; 100 ve üstü rakamla ("100.") */
export function dartSiraSoz(n: number) {
  if (!Number.isInteger(n) || n < 1 || n > 99) return `${n}.`;
  const o = Math.floor(n / 10), b = n % 10;
  const s = b === 0 ? ONLAR_SIRA[o] : (o ? ONLAR[o] + ' ' : '') + BIRLER_SIRA[b];
  return s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
}
/** Sayı sözle (1–99), "Birinci oyun" gibi adlarda değil, açıklamalarda kullanılır */
export const dartSayiSoz = (n: number) => (n >= 1 && n <= 99 ? [ONLAR[Math.floor(n / 10)], BIRLER[n % 10]].filter(Boolean).join(' ') : String(n));
/** Serinin adı: "Birinci oyun", "İkinci oyun" … */
export const dartSeriAdi = (no: number) => `${dartSiraSoz(no)} oyun`;

/** Seri tutarı: (maç farkı) × maç değeri */
export const dartSeriTutar = (s1: number, s2: number, macDegeri: number) => Math.abs(s1 - s2) * macDegeri;

/** Oyun dökümü skorla tutarlı mı: sayılar skora eşit, kimse 5'e ulaştıktan sonra oyun yok */
export function dartDokumGecerli(oyunlar: readonly number[], s1: number, s2: number) {
  let a = 0, b = 0;
  for (const k of oyunlar) {
    if (a >= DART_HEDEF || b >= DART_HEDEF) return false;
    if (k === 1) a++; else if (k === 2) b++; else return false;
  }
  return a === s1 && b === s2;
}

export const tl = (n: number) => `${n.toLocaleString('tr-TR')} TL`;
const zamanSirasi = (a: DartMacDTO, b: DartMacDTO) => a.baslangic.localeCompare(b.baslangic) || a.bitis.localeCompare(b.bitis);

/** Serileri maçlardan hesaplar (no'ya göre artan). Silinmiş maçlar sayılmaz. */
export function dartSerileriHesapla(seriler: readonly DartSeriDTO[], maclar: readonly DartMacDTO[]): DartSeri[] {
  const sirali = [...seriler].sort((a, b) => a.no - b.no);
  const enSon = sirali.length ? sirali[sirali.length - 1].no : 0;
  return sirali.map((s): DartSeri => {
    const ms = maclar.filter((m) => m.seriId === s.id && !m.silindi).sort(zamanSirasi);
    let a = 0, b = 0, bitisZamani: string | null = null;
    for (const m of ms) {
      if (m.kazanan === s.oyuncu1) a++; else if (m.kazanan === s.oyuncu2) b++;
      if (!bitisZamani && (a >= DART_SERI_HEDEF || b >= DART_SERI_HEDEF)) bitisZamani = m.bitis;
    }
    const bitti = a >= DART_SERI_HEDEF || b >= DART_SERI_HEDEF;
    const kazanan = bitti ? (a > b ? s.oyuncu1 : s.oyuncu2) : null;
    return {
      ...s, ad: dartSeriAdi(s.no), skor1: a, skor2: b, maclar: ms,
      durum: bitti ? 'bitti' : s.no === enSon ? 'suruyor' : 'yarim',
      kazanan, kaybeden: kazanan ? (kazanan === s.oyuncu1 ? s.oyuncu2 : s.oyuncu1) : null,
      tutar: bitti ? dartSeriTutar(a, b, s.macDegeri) : 0,
      bitisZamani,
    };
  });
}

/** Süren seri (son seri bitmemişse); yoksa null: sıradaki maç yeni seri açar */
export const dartSurenSeri = (seriler: readonly DartSeri[]) => {
  const son = seriler[seriler.length - 1];
  return son && son.durum === 'suruyor' ? son : null;
};
/** Sıradaki yeni serinin numarası */
export const dartSiradakiNo = (seriler: readonly DartSeri[]) => (seriler.length ? seriler[seriler.length - 1].no + 1 : 1);

export type DartSatir = { ad: string; kazandi: number; kaybetti: number; kazanc: number; kayip: number };
/** Ana skor tablosu: her oyuncunun kazandığı/kaybettiği SERİ sayısı ve toplam kazanç/kayıp (TL); en çok seri kazanan üstte */
export function dartGenelTablo(seriler: readonly DartSeri[], oyuncular: readonly string[] = []): DartSatir[] {
  const t = new Map<string, DartSatir>();
  const al = (ad: string) => { let s = t.get(ad); if (!s) t.set(ad, (s = { ad, kazandi: 0, kaybetti: 0, kazanc: 0, kayip: 0 })); return s; };
  for (const ad of oyuncular) al(ad);
  for (const s of seriler) {
    if (s.durum !== 'bitti' || !s.kazanan || !s.kaybeden) continue;
    const k = al(s.kazanan), y = al(s.kaybeden);
    k.kazandi++; k.kazanc += s.tutar; y.kaybetti++; y.kayip += s.tutar;
  }
  return [...t.values()].sort((a, b) => b.kazandi - a.kazandi || (b.kazanc - b.kayip) - (a.kazanc - a.kayip) || a.ad.localeCompare(b.ad, 'tr'));
}

export type DartBorc = { borclu: string; alacakli: string; tutar: number };
/** Biten ve ödenmemiş serilere göre kim kime toplam ne kadar borçlu (her ikili kendi arasında netleştirilir) */
export function dartBorclar(seriler: readonly DartSeri[]): DartBorc[] {
  const net = new Map<string, number>(); // anahtar "a|b" (a < b): pozitifse b → a'ya borçlu
  for (const s of seriler) {
    if (s.durum !== 'bitti' || s.odendi || s.tutar <= 0 || !s.kazanan || !s.kaybeden) continue;
    const [a, b] = [s.kazanan, s.kaybeden].sort((x, y) => x.localeCompare(y, 'tr'));
    const k = `${a}|${b}`;
    net.set(k, (net.get(k) ?? 0) + (s.kazanan === a ? s.tutar : -s.tutar));
  }
  const sonuc: DartBorc[] = [];
  for (const [k, v] of net) {
    if (v === 0) continue;
    const [a, b] = k.split('|');
    sonuc.push(v > 0 ? { borclu: b, alacakli: a, tutar: v } : { borclu: a, alacakli: b, tutar: -v });
  }
  return sonuc.sort((x, y) => y.tutar - x.tutar);
}

/** Lider: en çok SERİ kazanan (galibiyet = seri sayısı); eşitlikte net kazancı yüksek olan; o da eşitse ikisi. Seri yoksa null */
export function dartLider(seriler: readonly DartSeri[]): DartLider {
  const t = dartGenelTablo(seriler);
  if (!t.length || t[0].kazandi === 0) return null;
  const en = t[0], net = (s: DartSatir) => s.kazanc - s.kayip;
  const esit = t.filter((s) => s.kazandi === en.kazandi && net(s) === net(en));
  return { ad: esit.slice(0, 2).map((s) => s.ad).join(' & '), galibiyet: en.kazandi };
}

/** Süre: "1 sa 05 dk" / "12 dk 30 sn" */
export function dartSure(sn: number) {
  sn = Math.max(0, Math.round(sn));
  const s = Math.floor(sn / 3600), d = Math.floor((sn % 3600) / 60), n = sn % 60;
  return s ? `${s} sa ${String(d).padStart(2, '0')} dk` : `${d} dk ${String(n).padStart(2, '0')} sn`;
}
/** Sayaç: "01:05:09" / "05:09" */
export function dartSayac(ms: number) {
  const sn = Math.max(0, Math.floor(ms / 1000)), s = Math.floor(sn / 3600), d = Math.floor((sn % 3600) / 60), n = sn % 60;
  const p = (x: number) => String(x).padStart(2, '0');
  return s ? `${p(s)}:${p(d)}:${p(n)}` : `${p(d)}:${p(n)}`;
}

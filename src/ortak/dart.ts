/**
 * Ortak Köşe · Dart skor programı (elle giriş): istemci ve sunucunun paylaştığı kurallar ve hesaplar.
 * Veri ortak alanda (Supabase: ortak_dart_oyuncular, ortak_dart_maclar); panelin finans verisiyle hiçbir bağı yoktur.
 *
 * Yapı: OYUN (el) → MAÇ → ana skor tablosu. Bir maçın her oyununu kim aldıysa ona +1; 5 oyuna ilk ulaşan maçı kazanır.
 * Ana skor tablosu kazanılan MAÇ sayısını tutar (Volkan bir maçı 5–3 alırsa tabloda Volkan 1 – 0 Ferhat).
 * Bir oyunun değeri (TL) her maçta elle girilir. Tutar = (kazananın oyun sayısı − kaybedenin) × bir oyunun değeri;
 * kaybeden kazanana öder. Örnek: 5–2, oyun 300 TL → 900 TL.
 */

export const DART_HEDEF = 5;
/** Bir oyunun değeri (TL): 1 … 1.000.000, tam sayı */
export const DART_UCRET_AZAMI = 1_000_000;
export const DART_OYUNCU_AD_AZAMI = 20;

export type DartMacDTO = {
  id: string;
  /** Kronolojik sıra: 1. Maç en eski */
  no: number;
  oyuncu1: string; oyuncu2: string; skor1: number; skor2: number;
  /** Oyun oyun döküm: her oyunu alan taraf (1 = oyuncu1, 2 = oyuncu2) */
  oyunlar: (1 | 2)[];
  /** Bu maçta bir oyunun değeri (TL) */
  oyunUcreti: number;
  kazanan: string; kaybeden: string; tutar: number;
  baslangic: string; bitis: string; planlananBitis: string | null; sureSn: number;
  odendi: boolean; odemeTarihi: string | null; ekleyen: string;
  /** Silinmiş (geri alınabilir): skor tablosuna, borçlara ve lidere girmez. no: silinmişlerde 0 */
  silindi: boolean; silen: string | null; silmeZamani: string | null;
};
export type DartDurumDTO = { surum: string; oyuncular: string[]; maclar: DartMacDTO[] };
export type DartLider = { ad: string; galibiyet: number } | null;

/** Kaybeden kazanana öder: (oyun farkı) × bir oyunun değeri */
export const dartTutar = (s1: number, s2: number, oyunUcreti: number) => Math.abs(s1 - s2) * oyunUcreti;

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

export type DartSatir = { ad: string; kazandi: number; kaybetti: number; kazanc: number; kayip: number };
/** Ana skor tablosu: her oyuncunun kazandığı/kaybettiği MAÇ sayısı ve toplam kazanç/kayıp (TL); en çok maç kazanan üstte */
export function dartGenelTablo(maclar: (Pick<DartMacDTO, 'kazanan' | 'kaybeden' | 'tutar'> & { silindi?: boolean })[]): DartSatir[] {
  const t = new Map<string, DartSatir>();
  const al = (ad: string) => { let s = t.get(ad); if (!s) t.set(ad, (s = { ad, kazandi: 0, kaybetti: 0, kazanc: 0, kayip: 0 })); return s; };
  for (const m of maclar) {
    if (m.silindi) continue; // silinen maç sayılmaz
    const k = al(m.kazanan), y = al(m.kaybeden);
    k.kazandi++; k.kazanc += m.tutar; y.kaybetti++; y.kayip += m.tutar;
  }
  return [...t.values()].sort((a, b) => b.kazandi - a.kazandi || (b.kazanc - b.kayip) - (a.kazanc - a.kayip) || a.ad.localeCompare(b.ad, 'tr'));
}

export type DartBorc = { borclu: string; alacakli: string; tutar: number };
/** Ödenmemiş maçlara göre kim kime toplam ne kadar borçlu: her ikili kendi arasında netleştirilir ("Ödendi" tiklenenler düşer) */
export function dartBorclar(maclar: (Pick<DartMacDTO, 'kazanan' | 'kaybeden' | 'tutar' | 'odendi'> & { silindi?: boolean })[]): DartBorc[] {
  const net = new Map<string, number>(); // anahtar "a|b" (a < b): pozitifse b → a'ya borçlu
  for (const m of maclar) {
    if (m.odendi || m.silindi || m.tutar <= 0) continue;
    const [a, b] = [m.kazanan, m.kaybeden].sort((x, y) => x.localeCompare(y, 'tr'));
    const k = `${a}|${b}`;
    net.set(k, (net.get(k) ?? 0) + (m.kazanan === a ? m.tutar : -m.tutar));
  }
  const sonuc: DartBorc[] = [];
  for (const [k, v] of net) {
    if (v === 0) continue;
    const [a, b] = k.split('|');
    sonuc.push(v > 0 ? { borclu: b, alacakli: a, tutar: v } : { borclu: a, alacakli: b, tutar: -v });
  }
  return sonuc.sort((x, y) => y.tutar - x.tutar);
}

/** Lider: en çok maç kazanan; eşitlikte net kazancı yüksek olan; o da eşitse isimler birlikte. Maç yoksa null */
export function dartLider(maclar: (Pick<DartMacDTO, 'kazanan' | 'kaybeden' | 'tutar'> & { silindi?: boolean })[]): DartLider {
  const t = dartGenelTablo(maclar);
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

/**
 * Autodarts'taki maçın halini bizim maçla karşılaştırır, aradaki farkı kapatacak işleri bulur. Her seferinde maçın bütünü karşılaştırılır:
 *  - aynı kare iki kez gelirse ikincisinde yapılacak iş çıkmaz (aynı atış iki kez yazılmaz)
 *  - arada kare kaçtıysa eksik turlar tamamlanır, Autodarts'ta düzeltilen tur bizde de düzelir
 *  - emin olunamayan durumda hiçbir şey yazılmaz, neden döner; tuşla giriş yedektir
 * Skor kuralı burada yazılmaz: her iş gerçek kurallarla (mac.ts) denenir. Ekrana ve ağa bağlı değildir.
 */
import type { OtoKare, OtoLeg, Taraf01 } from '../../ortak/istanbul/autodarts';
import type { Yer } from '../../ortak/istanbul/nokta';
import { digerNo, etkinOlaylar, macHesapla, turSonucu, type MacDurumu, type MacOlayi, type No } from '../../ortak/istanbul/mac';
import { eksikLeg, ekranaGetir, yereleUygula, type OtoIs } from './otomatik';

/** Autodarts maçının a. leg'i (0'dan) bizim setin b. leg'idir. Yeni setin kaydına eski leg'ler böylece karışmaz */
export type OtoBag = { a: number; b: number };
/** kisi[0] ve kisi[1] bizim hangi oyuncumuz */
export type OtoYer = readonly [No, No];
export type EsleNeden = /** leg'i burada başkası almış görünüyor */ 'kazanan' | /** seti bitiren leg'in turları görülmedi: elle girilir */ 'son-leg' | /** Autodarts'taki puan bizim kurala uymuyor */ 'puan';
export type EsleSonuc = { isler: OtoIs[]; neden?: EsleNeden; /** neden 'kazanan' ise kaçıncı leg (0'dan) */ leg?: number };

/** Hesaplanmış durumdan olay sırası: işler bunun üstünde denenir */
export function olaylar(d: MacDurumu): MacOlayi[] {
  const l: MacOlayi[] = [{ tur: 'mac-basladi', zaman: d.baslangic, oyuncular: d.oyuncular, baslayan: d.oyunlar[0].baslayan, puan: d.puan }];
  d.oyunlar.forEach((o, i) => { for (let j = 0; j <= o.turlar.length; j++) { if (d.cevir.some((q) => q[0] === i && q[1] === j)) l.push({ tur: 'sira', zaman: 0 }); const t = o.turlar[j]; if (t) l.push({ tur: 'atis', zaman: 0, oyuncu: t[0], puan: t[1] }); } if (o.kazanan) l.push({ tur: 'oyun-bitti', zaman: 0, oyuncu: o.kazanan, ok: o.ok || 3 }); });
  return l;
}
type Tur = { n: No; p: number; x?: 't' | 'd' };
/** Leg'in turları: kim, kaç */
const turlar = (h: OtoLeg, yer: OtoYer): Tur[] => h.p.map((p, i) => ({ n: yer[(h.s + i) % 2 as Taraf01], p, x: h.x?.find((q) => q[0] === i)?.[1] }));
const kalanlar = (h: OtoLeg, yer: OtoYer): [number, number, number] => { const k: [number, number, number] = [0, 0, 0]; k[yer[0]] = h.k[0]; k[yer[1]] = h.k[1]; return k; };

export type EsleSecenek = { /** son leg'in bitişi daha yazılmasın (düzeltme gelebilir) */ bekle?: boolean; /** oyuncular "böyle kalsın" dedi: bu leg'in kazananına karışılmaz */ kalsin?: (leg: number) => boolean; /** "Autodarts doğru" dendi: bu leg'den sonrası baştan yazılır */ zorla?: number; /** turları görülmemiş leg seti de bitirebilir */ bitir?: boolean };
/** kare: Autodarts'ın hali · yer: hangi hesap hangi oyuncu */
export function esle(d0: MacDurumu, kare: OtoKare, yer: OtoYer, bag: OtoBag, { bekle = false, kalsin, zorla, bitir = false }: EsleSecenek = {}): EsleSonuc {
  const isler: OtoIs[] = [], H = kare.l.slice(bag.a), son = bag.b + H.length - 1; if (!H.length || !d0.basladi) return { isler };
  let l = olaylar(d0), d = macHesapla(l); const yap = (i: OtoIs) => { isler.push(i); l = etkinOlaylar(yereleUygula(l, [i], 0)); d = macHesapla(l); }, geri = () => { const n = l.length; yap({ t: 'geri' }); return n !== l.length; }, dur = (neden: EsleNeden, leg?: number): EsleSonuc => ({ isler: [], neden, ...(leg === undefined ? {} : { leg }) });
  const sayi = () => d.oyunlar.at(-1)!.turlar.length, simdi = () => d.oyunlar.length - 1;

  // biten leg'ler: kazananı aynıysa dokunulmaz (elle girilmiş ya da yaklaşık yazılmış olabilir)
  for (let i = bag.b; i <= Math.min(son, d.oyunlar.length - 1); i++) {
    const o = d.oyunlar[i], h = H[i - bag.b]; if (!o.kazanan) break; const w = h.w === undefined ? null : yer[h.w]; if (w === o.kazanan || kalsin?.(i)) continue;
    // yalnız en son biten leg geri alınabilir; ondan sonra atış yapılmışsa karar oyunculara kalır
    if (zorla !== i && (i !== (d.kazanan ? simdi() : simdi() - 1) || (!d.kazanan && sayi()) || i !== son)) return dur('kazanan', i); while (d.kazanan || simdi() > i) geri(); break;
  }
  for (let i = simdi(); i <= son && !d.kazanan; i++) {
    const h = H[i - bag.b]; if (!h) break; const w = h.w === undefined ? null : yer[h.w], bitis = w !== null, T = turlar(h, yer), K = kalanlar(h, yer), tam = K[1] === d.puan && K[2] === d.puan && !h.g, sonuncu = i === son;
    if (bitis && bekle && sonuncu) T.pop();
    const yaz = !(bitis && bekle && sonuncu), oklu = sonuncu && !!kare.c?.o.length;
    // yarım kalan leg başka evde baştan atılıyor: ilk ok atılana kadar eldeki puanlar durur
    if (tam && !T.length && !oklu && !bitis && sayi() && i === bag.b) break;
    if (h.g && bitis) { if (!yaz) break; const e = eksikLeg(d, w, bitir); if (!e) return dur('son-leg', i); e.forEach(yap); continue; }
    if (!yetis(T, K, h, tam)) return dur('puan', i);
    if (bitis && yaz && d.oyunlar[i]?.kazanan !== w) return dur('puan', i); if (!bitis || !yaz) break;
  }
  return { isler };

  /** Süren leg'i verilen turlara getirir */
  function yetis(T: Tur[], K: [number, number, number], h: OtoLeg, tam: boolean): boolean {
    const ilk = yer[h.s], atan = (n: number): No => (n % 2 ? digerNo(ilk) : ilk), V = () => d.oyunlar.at(-1)!.turlar, ok = h.w === undefined ? undefined : (h.o ?? 0);
    /** n tur atıldıktan sonraki kalanlar */
    const hal = (n: number) => { const k = [...K]; for (const t of T.slice(0, n)) k[t.n] -= t.p; return k; }, ayni = (n: number) => { const k = hal(n); return d.kalan[1] === k[1] && d.kalan[2] === k[2]; };
    const at = (n: number): boolean => { for (let j = n; j < T.length; j++) { const t = T[j]; if (d.kazanan || d.sira !== t.n) return false; const s = turSonucu(d.kalan[t.n], t.p); if (s === 'gecersiz' || s === 'patladi') return false; yap({ t: 'atis', oyuncu: t.n, puan: t.p, ...(t.x ? { x: t.x } : {}) }); if (s === 'bitti') { if (j < T.length - 1 || ok === undefined) return false; yap({ t: 'bitti', oyuncu: t.n, ok }); } } return true; };
    if (tam) {
      const ortak = () => { const v = V(); let n = 0; while (n < v.length && n < T.length && v[n][0] === T[n].n && v[n][1] === T[n].p) n++; return n; }; let n = ortak();
      if (n === sayi()) { // eldekiler doğru: gerekirse sıra çevrilir, kalanlar eklenir
        if (d.sira !== atan(n)) yap(!n && d.oyunlar.length === 1 ? { t: 'baslayan', oyuncu: atan(n) } : { t: 'sira', oyuncu: atan(n) }); return at(n);
      }
      // turları başka bölünmüş ama aynı yerde (elle ya da kalanlardan yazılmış): yalnız eksik turlar eklenir
      if (n < T.length) for (let q = T.length; q >= Math.max(0, T.length - 6); q--) if (ayni(q) && d.sira === atan(q) && sayi() > 1) return at(q);
      // tek tur başka: düzeltilir
      const v = V(), e = T[n]; if (e && v.length <= T.length && n >= v.length - 2 && v[n][0] === e.n && v.slice(n + 1).every((x, j) => x[0] === T[n + 1 + j].n && x[1] === T[n + 1 + j].p) && !(h.w !== undefined && v.length === T.length)) { const yedek = { l, d, u: isler.length }; yap({ t: 'duzelt', oyuncu: e.n, puan: e.p }); if (ortak() === sayi() && sayi() === v.length) return at(sayi()); l = yedek.l; d = yedek.d; isler.length = yedek.u; }
      while (sayi() > n || d.sira !== atan(n)) { if (sayi() > n) { if (!geri()) return false; } else { if (l.at(-1)?.tur === 'sira') geri(); else yap(!n && d.oyunlar.length === 1 ? { t: 'baslayan', oyuncu: atan(n) } : { t: 'sira', oyuncu: atan(n) }); if (d.sira !== atan(n)) return false; } } n = ortak(); return n === sayi() && at(n);
    }
    // leg'in başı görülmedi: kalan puanlardan tamamlanır
    for (let q = T.length; q >= 0; q--) if (ayni(q) && (d.sira === atan(q) || !sayi())) { if (d.sira !== atan(q)) yap(d.oyunlar.length === 1 ? { t: 'baslayan', oyuncu: atan(q) } : { t: 'sira', oyuncu: atan(q) }); return at(q); }
    const n = h.w === undefined ? T.length : Math.max(0, T.length - 1), k = hal(n), y = ekranaGetir(d, { kalan: [k[1], k[2]], sira: atan(n) }); if (!y) return false; y.forEach(yap); return ayni(n) && d.sira === atan(n) && at(n);
  }
}
/** Süren turun okları bizim oyuncumuzla. yerler: okların tahtadaki yeri (nokta.ts), bilinmiyorsa yok */
export type SurenTur = { oyuncu: No; tur: number; oklar: string[]; yerler?: (Yer | null)[] };
/** Gösterilecek bir şey yoksa null. bitis: leg'i bitiren tur daha yazılmadı, o gösterilsin */
export function surenTur(d: MacDurumu, kare: OtoKare, yer: OtoYer, deger: (o: string) => number, bitis = false): SurenTur | null {
  const c = kare.c ?? (bitis ? kare.f : null); if (!c || !c.o.length || d.kazanan || d.bekleyen || d.sira !== yer[c.p]) return null; return { oyuncu: yer[c.p], tur: c.o.reduce((a, o) => a + deger(o), 0), oklar: [...c.o], ...(c.y ? { yerler: c.y } : {}) };
}

/**
 * Ortak canlı maç: bir maç, iki panel. Kuralların tek yeri burasıdır; deneme sunucusu bu sınıfı doğrudan kullanır, ortak
 * alandaki SQL (yayin/istanbul.sql, "ortak canlı maç" bölümü) aynı kuralları uygular ve inceleme/sql-dene.mjs ikisini karşılaştırır.
 *
 *  - Aynı anda tek maç açık olur. 1. oyuncu Ferhat, 2. oyuncu Volkan. Maçın kimliği başlangıç anıdır (sunucunun saati).
 *  - Skor saklanmaz; yalnız atışların sırası (e) saklanır, skor her yerde aynı işlevle hesaplanır.
 *  - Herkes yalnız kendi turunu yazar. Kimin yazdığı oturumdan gelir. "Tek ekran" ve "ekrandan oku" kiplerinde tek kişi ikisini yazar.
 *  - Her yazma, yazanın gördüğü olay sayısını (n) taşır: arada başka bir şey yazıldıysa reddedilir, sıra bozulmaz.
 *  - Her yazmanın anahtarı (k) vardır: cevap yolda kaybolup aynı istek yeniden gelirse ikinci kez yazılmaz.
 *  - Kayıt izni tek cihaza verilir; maç dart kaydında görünürse maç "kaydedildi" olur.
 *  - Atışı olan maç kendiliğinden kapanmaz: ya biter ya da "Maçı bitir" ile kapanır (istanbul-4.sql).
 *  - Yarıda bitirilen maçın leg skoru istenirse saklanır; basan istemediyse karşı taraf 24 saat içinde yine de kaydeder (istanbul-9.sql).
 *  - Leg'i bitiren okun kaçıncı olduğu bilinmiyorsa sorulmaz: üçüncü ok sayılır, leg "yaklaşık" diye işaretlenir (yak).
 */
import { ORANLAR, SEMTLER, type Taraf } from './kurallar';
import { TUR_PUANLARI, enAzOk, type MacBasi, type Teklif } from './dokum';
import { yerListesi, type Yer } from './nokta';
import type { EkCevap, EkNeden, YarimIs, YarimMac } from './ek';
import { BASLANGIC_PUANI, MAC_HEDEF, digerNo, ozelOlur, turSonucu, type No, type SiraOlayi } from './mac';

export type CanliKip = 'telefon' | 'tek' | 'ekran';
export type CanliOlay = SiraOlayi;
/** Maç başı ekranının ortak hali: ilk atışa kadar değişir. oy: Büyük Maç cevabı (kabul edilen yapı ya da 0) · i: sınır düellosuna itiraz eden · t: otel düellosu teklifleri */
export type CanliBas = { oy: Partial<Record<Taraf, string | 0>>; i?: Taraf; t: Teklif[] };
/** Kurallara giden anlaşma */
export const basAnlasma = (b: CanliBas | null | undefined): MacBasi => ({ ...(b?.oy.ferhat && b.oy.ferhat === b.oy.volkan ? { y: b.oy.ferhat } : {}), ...(b?.i ? { i: 1 as const } : {}), ...(b?.t.length ? { t: b.t } : {}) });
export type Bekleyen =
  /** eski sürümün soruları; artık açılmaz, açık kalmışsa ilk işte kapanır */ | { tur: 'firsat'; son: number } | { tur: 'duzelt'; kim: Taraf; i: number; eski: number; yeni: number; son: number }
  /** "Maçı bitir". kesin: basan (kim) son anına kadar geri alabilir, sonra maç kapanır; karşı tarafın onayı gerekmez. kesin yoksa bitmiş ama kaydedilmemiş maç: karşı taraf onaylar */
  | { tur: 'birak'; kim: Taraf; son: number; kesin?: true; /** skoru kaydettiren; null: kaydedilmeyecek */ kayit?: Taraf | null };
/** Rakip sonradan attığı halde düzeltilen tur: öbür ekrana bildirilir, tek dokunuşla geri alınır. once: düzeltmeden önceki sıra, n: düzeltmeden sonraki uzunluk */
export type Duzeltme = { kim: Taraf; i: number; eski: number; yeni: number; once: CanliOlay[]; n: number; /** önceki yaklaşık leg'ler (varsa) */ yak?: number[]; /** sira: sıra elle verildi (yeni: kimde) · son: son puan öbür oyuncuya geçti (yeni: artık kimin) */ ne?: 'sira' | 'son'; /** maça başlayan değiştiyse eskisi */ ba?: No };
/** Süren turda şu ana kadar atılan oklar: puan daha yazılmadı, yalnız gösterilir. n: yazıldığı andaki olay sayısı · p: okların toplamı · bilinmeyen ok null */
export type CanliOklar = { n: number; kim: No; l: (string | null)[]; p: number; /** okların tahtadaki yeri (nokta.ts), bilinmiyorsa yok */ y?: (Yer | null)[] };
export const OK_ADI = /^(0|25|BULL|[DT]?([1-9]|1[0-9]|20))$/;
export type CanliMacDTO = {
  id: number; surum: number; /** başlangıç ve son oyunun bitişi (ms) */ b: number; z: number; ba: No; /** yeni seri açılırsa dart kaydının istediği maç değeri */ u: number;
  acan: Taraf; kip: CanliKip; /** iki tarafı da yazan (tek ekran, ekrandan oku) */ yazan: Taraf | null; /** ekrandan okuma çalışıyor mu */ okuma: boolean;
  /** tur puanı ≥ 0 · bitiren ok −1…−3 · sıra çevirme, özel atış işareti */ e: CanliOlay[]; g: { o: number; t: string }[]; bek: Bekleyen | null;
  durum: 'suruyor' | 'bitti' | 'kaydediliyor' | 'kaydedildi' | 'birakildi'; /** panelin maçta son görüldüğü an (ms) */ gorulme: Record<Taraf, number>;
  /** davet bu tarafın ekranında ilk ne zaman göründü (0: daha görünmedi); eski ortak alan göndermez */ gordu?: Record<Taraf, number>; /** neden kapandı */ kapanis?: Kapanis | null; duz?: Duzeltme | null; m?: CanliBas | null;
  /** süren turun okları ve bitiren oku kesin bilinmeyen leg'ler (0'dan); istanbul-4.sql yoksa gelmez */ ok?: CanliOklar | null; yak?: number[];
};
/** iptal: çağıran vazgeçti (atış yok) · olmaz: çağrılan "şimdi olmaz" dedi · birakildi: süren maç bırakıldı · bayat: 6 saat hareket yok · kaydedildi */
export type Kapanis = { ne: 'iptal' | 'olmaz' | 'birakildi' | 'bayat' | 'kaydedildi'; kim: Taraf | null; an: number; /** yarıda bitirildi. skoru kaydettiren; null: kaydedilmedi */ kayit?: Taraf | null };
/** Son bir günde kapanan davet (Davetler listesinde soluk görünür) */
export type KapananDavet = { id: number; b: number; acan: Taraf; skor: [number, number]; kapanis: Kapanis };
export type CanliIs =
  | { t: 'atis'; p: number; /** okundu: üç double / üç triple */ x?: 'd' | 't'; /** leg'i bitirdiyse kaçıncı ok; 0: bilinmiyor, sorulmaz. Verilmezse eski ekran gibi sorulur */ ok?: 0 | 1 | 2 | 3 } | /** son tur üç double / üç triple idi */ { t: 'ozel'; x: 'd' | 't' } | /** ok 0: bilinmiyor */ { t: 'bitti'; ok: number } | { t: 'geri' } | { t: 'duzelt'; i: number; p: number; ok?: 0 | 1 | 2 | 3 }
  | /** süren turun okları (yalnız gösterim); boş liste siler */ { t: 'oklar'; kim: No; l: (string | null)[]; p: number; y?: (Yer | null)[] }
  | { t: 'oy'; kabul: boolean } | /** sıra bu oyuncuda olsun */ { t: 'sira'; kim: No } | /** son puan öbür oyuncunundu */ { t: 'son-diger' }
  /** maç başı, ilk atışa kadar. kim: yalnız iki tarafı da yazan ekranda, kimin adına */
  | { t: 'bas-oy'; y: string | 0; kim?: Taraf } | { t: 'teklif'; o: number; a: string; b: string | null; kim?: Taraf } | { t: 'teklif-sil'; i: number; kim?: Taraf } | /** i: teklifin sırası, -1 sınır düellosu · r: 0 vazgeç, 1 itiraz, 2 reddetme kartı */ { t: 'itiraz'; i: number; r: 0 | 1 | 2; kim?: Taraf } | /** öbür tarafın düzeltmesini geri alır (duz.n ile aynı sıra) */ { t: 'duzelt-geri'; ok?: 0 }
  | { t: 'kip'; kip: CanliKip } | { t: 'okuma'; acik: boolean } | { t: 'birak'; /** yarıda biten maçın skoru saklansın mı; verilmezse saklanmaz */ kayit?: boolean } | /** çağrılan daveti geri çevirir (atış yokken) */ { t: 'olmaz' } | /** davet bu ekranda göründü */ { t: 'gordu' } | { t: 'kaydet' } | { t: 'kayit-olmadi' } | { t: 'kaydedildi' };
export type CanliNeden = 'mac-yok' | 'geride' | 'sira-degil' | 'puan' | 'ok' | 'yetki' | 'beklemede' | 'rakip-burada' | 'bitmedi' | 'kapali' | 'tamamlandi' | 'gecersiz';
export const CANLI_METNI: Record<CanliNeden, string> = {
  'mac-yok': 'Bu maç kapanmış.', geride: 'Bu arada skor değişti, bir daha bak.', 'sira-degil': 'Sıra sende değil.', puan: 'Üç okla bu puan atılamaz.', ok: 'Bu kadar okla bitmez.', yetki: 'Yalnız kendi turunu değiştirebilirsin.',
  beklemede: 'Önce açık soruya cevap verin.', 'rakip-burada': 'Rakibin paneli açık; herkes kendi puanını girer.', bitmedi: 'Maç daha bitmedi.', kapali: 'Maç kapandı, değiştirilemez.', tamamlandi: 'Set bu arada tamamlandı.', gecersiz: 'İstek geçersiz.',
};
export type CanliCevap = { simdi: number; mac: CanliMacDTO | null; /** yalnız görülme değişti */ degismedi?: true; /** kayıtların değişiklik imzası: dart · hamleler · gezegen · telsiz (istanbul-11.sql) */ iz?: string; gorulme?: Record<Taraf, number>; ok?: boolean; neden?: CanliNeden; /** kaydetme izni bu cihazda */ izin?: boolean; /** açık maç vardı, ona katılındı */ vardi?: boolean;
  /** ortak alanın sürümü; istanbul-2.sql çalışmadıysa yok. HEP 2 KALIR: panellerin sunucusu tam 2 arar */ s?: number; /** yeni özelliklerin sürümü: 4 = istanbul-4.sql çalışmış, 5 = istanbul-5.sql (Autodarts bağlantısı), 6 = istanbul-6.sql (deneme maçı, skoru alınmayan maçın nedeni), 7 = istanbul-7.sql (okların yeri, seyirciye tek tek oklar), 8 = istanbul-8.sql (canlı kamera), 9 = istanbul-9.sql ("Maçı bitir" tek kişiyle, yarıda biten maçın skoru), 10 = istanbul-10.sql (oyuncu eşlemesi, "Oyuncuları değiştir"), 11 = istanbul-11.sql (değişiklik imzası, anlık kanal) */ v?: number; /** Autodarts bağlantısı açık (tek ayar) */ oto?: boolean; /** günü gelen ilk ileri tarihli maç */ plan?: SiradakiPlan | null; ben?: Taraf; kapanan?: KapananDavet[]; /** karşı tarafın kaydetmeden bitirdiği maçlar: 24 saat "yine de kaydet" denebilir */ kaydetmeden?: KapananDavet[]; /** panellerin bu özelliği en son sorduğu an (0: hiç) */ panel?: Record<Taraf, number> };

export type SiradakiPlan = { id: number; saat: number; final: boolean };
export const CANLI = { /** rakip bu kadar süre görülmezse tek ekrana geçilebilir */ yok: 30_000, okuyucu: 10_000, izin: 45_000, soru: 90_000, /** "Maçı bitir"i geri alma süresi */ geriAl: 10_000, bayat: 6 * 3_600_000, anilir: 120_000, /** kapanan davet listede bu kadar durur */ gun: 86_400_000, kapananAzami: 5, /** panel görülmesi en sık bu arayla yazılır */ panel: 60_000, olayAzami: 900, anahtar: 16, /** görülme anı en sık bu arayla yazılır */ gorulme: 2_000 };
export const KISI: [Taraf, Taraf] = ['ferhat', 'volkan'];
/** Leg ya da ok oynandı mı: oynanmadıysa kaydedilecek skor da yoktur */
export const oynandi = (m: Pick<CanliMacDTO, 'e' | 'ok'>) => m.e.length > 0 || !!m.ok;
export const kisiNo = (t: Taraf): No => (t === 'ferhat' ? 1 : 2);
const digerTaraf = (t: Taraf): Taraf => (t === 'ferhat' ? 'volkan' : 'ferhat');
const tam = (v: unknown, az: number, cok: number): v is number => typeof v === 'number' && Number.isInteger(v) && !Object.is(v, -0) && v >= az && v <= cok;
const SEMT_VAR = new Set(SEMTLER.map((s) => s.id));

export type BasIs = Extract<CanliIs, { t: 'bas-oy' | 'teklif' | 'teklif-sil' | 'itiraz' }>;
export const BOS_BAS: CanliBas = { oy: {}, t: [] };
/** Maç başı ekranındaki bir iş; tek cihazlı maç da aynı işlevi kullanır. kim: işi yapan */
export function basIsle(B: CanliBas, kim: Taraf, o: BasIs): CanliBas | CanliNeden {
  if (o.t === 'bas-oy') return o.y !== 0 && (typeof o.y !== 'string' || !/^[a-z0-9-]{1,60}$/.test(o.y)) ? 'gecersiz' : { ...B, oy: { ...B.oy, [kim]: o.y } };
  if (o.t === 'teklif') return !tam(o.o, 0, 4) || !SEMT_VAR.has(o.a) || (o.b !== null && !SEMT_VAR.has(o.b)) || B.t.filter((x) => x.k === kim).length >= ORANLAR.teklif.oyuncuBasina || B.t.some((x) => x.o === o.o && !x.r) ? 'gecersiz' : { ...B, t: [...B.t, { k: kim, o: o.o, a: o.a, b: o.b }] };
  if (o.t === 'teklif-sil') { const x = tam(o.i, 0, 9) ? B.t[o.i] : undefined; return !x ? 'gecersiz' : x.k !== kim ? 'yetki' : x.r ? 'gecersiz' : { ...B, t: B.t.filter((q) => q !== x) }; }
  if (o.r !== 0 && o.r !== 1 && o.r !== 2) return 'gecersiz'; if (o.i === -1) { const { i: _i, ...y } = B; return o.r ? { ...y, i: kim } : y; }
  const x = tam(o.i, 0, 9) ? B.t[o.i] : undefined; if (!x) return 'gecersiz'; if (x.k === kim) return 'yetki'; if (!o.r && B.t.some((q) => q !== x && q.o === x.o && !q.r)) return 'gecersiz';
  const { r: _r, ...y } = x; return { ...B, t: B.t.map((q) => (q === x ? (o.r ? { ...y, r: o.r } : y) : q)) };
}

const isaret = (x: CanliOlay | undefined, t: string) => typeof x === 'object' && !!x && x.t === t;
/** Sırayı çevirir; hemen önce de çevrildiyse ikisi birbirini götürür */
const cevir = (e: readonly CanliOlay[]): CanliOlay[] => (isaret(e.at(-1), 'sira') ? e.slice(0, -1) : [...e, { t: 'sira' }]);
/** Son puan öbür oyuncunun olursa sıra ne olur; kurala uymuyorsa null */
export function sonDiger(ba: No, e: readonly CanliOlay[]): CanliOlay[] | null {
  const d = canliHesap(ba, e), i = d ? Math.max(d.son[1], d.son[2]) : -1; if (!d || i < 0 || !d.tur || d.bekleyen || d.kazanan) return null;
  const y = [...cevir(e.slice(0, i)), ...e.slice(i).filter((x) => !isaret(x, 'sira'))], q = canliHesap(ba, y); return q && !q.bekleyen && q.oyun === d.oyun ? y : null;
}
export type CanliHesap = { skor: [number, number, number]; kalan: [number, number, number]; sira: No; /** kaçıncı oyun (0'dan) */ oyun: number; /** bu oyunda atılan tur */ tur: number; bekleyen: { oyuncu: No; enAz: 1 | 2 | 3 } | null; kazanan: No | null; /** oyuncunun son turunun e içindeki yeri, yoksa -1 */ son: [number, number, number]; /** son turun sayılan puanı */ sonP: number };
/** Atış sırasından skor; sıra kurala uymuyorsa null. (mac.ts → macHesapla ile aynı sonucu verir, sınanır) */
export function canliHesap(ba: No, e: readonly CanliOlay[]): CanliHesap | null {
  const d: CanliHesap = { skor: [0, 0, 0], kalan: [0, BASLANGIC_PUANI, BASLANGIC_PUANI], sira: ba, oyun: 0, tur: 0, bekleyen: null, kazanan: null, son: [-1, -1, -1], sonP: 0 };
  for (let i = 0; i < e.length; i++) {
    const x = e[i]; if (isaret(x, 'x')) { const o = e[i - 1]; if (d.bekleyen || typeof o !== 'number' || (o < 0 && o !== -3) || !ozelOlur(d.sonP).includes((x as { x: 'd' }).x)) return null; continue; }
    if (d.kazanan) return null;
    if (typeof x === 'object') { if (!x || d.bekleyen) return null; if (x.t === 'sira') d.sira = digerNo(d.sira); else if ((x.t !== 'duello' && x.t !== 'kira') || x.o !== d.oyun) return null; continue; } // eski sürümün fırsatı atlanır
    if (tam(x, 0, 180)) {
      if (d.bekleyen) return null; const n = d.sira, s = turSonucu(d.kalan[n], x); if (s === 'gecersiz') return null;
      d.son[n] = i; d.sonP = s === 'patladi' ? 0 : x; d.tur++; if (s !== 'patladi') d.kalan[n] -= x; if (s === 'bitti') d.bekleyen = { oyuncu: n, enAz: enAzOk(x) as 1 | 2 | 3 }; else d.sira = digerNo(n);
    } else if (tam(x, -3, -1)) {
      const b = d.bekleyen; if (!b || -x < b.enAz) return null; d.bekleyen = null;
      if (++d.skor[b.oyuncu] >= MAC_HEDEF) d.kazanan = b.oyuncu; else { d.oyun++; d.tur = 0; d.kalan = [0, BASLANGIC_PUANI, BASLANGIC_PUANI]; d.sira = d.oyun % 2 ? digerNo(ba) : ba; }
    } else return null;
  }
  return d;
}
/**
 * i. olaydaki turun puanını değiştirir; sonraki olayları kurala uyduğu sürece korur, uymayan ilkinde keser
 * (ör. düzeltilen tur oyunu bitirdiyse rakibin sonraki atışı düşer). Geçersizse null.
 */
export function canliDuzelt(ba: No, e: readonly CanliOlay[], i: number, p: number): CanliOlay[] | null {
  const eski = canliHesap(ba, e.slice(0, i)); if (!eski || typeof e[i] !== 'number' || (e[i] as number) < 0) return null;
  let y: CanliOlay[] = [...e.slice(0, i), p], d = canliHesap(ba, y); if (!d) return null; const o = canliHesap(ba, e.slice(0, i + 1))!;
  let atan = o.bekleyen ? null : o.sira; // özgün sıradaki sonraki oyuncu
  for (let j = i + 1; j < e.length; j++) {
    const x = e[j]; if (isaret(x, 'x') && j <= i + 2) { const z = [...y, x]; if (canliHesap(ba, z)) y = z; continue; } // işaret yeni puana uymuyorsa düşer
    if (typeof x === 'number' && x >= 0 && (atan === null || d.sira !== atan)) break; const z: CanliOlay[] = [...y, x], q = canliHesap(ba, z); if (!q) break; y = z; d = q;
    const s = canliHesap(ba, e.slice(0, j + 1))!; atan = s.bekleyen ? null : s.sira;
  }
  return y;
}
/** Ekrandan okuma şu an çalışıyor mu: açık ve okuyan cihaz görülüyor */
export const okuyor = (m: CanliMacDTO, simdi: number) => m.kip === 'ekran' && m.okuma && !!m.yazan && simdi - m.gorulme[m.yazan] < CANLI.okuyucu;
/** Bu hesap n. oyuncunun turunu yazabilir mi */
export function yazabilir(m: CanliMacDTO, ben: Taraf, n: No, simdi: number): boolean { return m.kip === 'tek' || okuyor(m, simdi) ? ben === m.yazan : ben === KISI[n - 1]; }
const ikisiniYazar = (m: CanliMacDTO, ben: Taraf, simdi: number) => (m.kip === 'tek' || okuyor(m, simdi)) && ben === m.yazan;
export const burada = (m: CanliMacDTO, t: Taraf, simdi: number) => simdi - m.gorulme[t] < CANLI.yok;
export const acikMi = (m: CanliMacDTO) => m.durum === 'suruyor' || m.durum === 'bitti' || m.durum === 'kaydediliyor';

type Kayit = CanliMacDTO & { /** son yazmaların anahtarları */ k: string[]; /** kayıt izninin sahibi ve anı */ izin: { c: string; an: number } | null; guncel: number };
export type CanliAyar = { saat: () => number; /** bu başlangıçlı maç dart kaydında var mı */ kayitli: (b: number) => boolean; plan?: () => SiradakiPlan | null; /** Autodarts bağlantısı açık mı; verilmezse istanbul-5.sql çalışmamış gibi */ oto?: () => boolean };
export class CanliOda {
  private l: Kayit[] = []; private no = 0; private panel: Record<Taraf, number> = { ferhat: 0, volkan: 0 }; private yarim = new Map<number, YarimMac>();
  constructor(private a: CanliAyar) {}
  private disa(m: Kayit): CanliMacDTO { const { k: _k, izin: _i, guncel: _g, ...d } = m; return structuredClone(d); }
  /** Son maç; süresi geçen soru, bayat maç ve dışarıda görülen kayıt burada işlenir */
  private son(): Kayit | null {
    const m = this.l.at(-1), an = this.a.saat(); if (!m) return null;
    if (m.bek && m.bek.son <= an) { const b = m.bek; if (b.tur === 'birak' && b.kesin && m.durum === 'suruyor') { this.kapat(m, 'birakildi', b.kim, b.son); m.kapanis!.kayit = b.kayit ?? null; this.yarimYaz(m); m.guncel = b.son; } m.bek = null; m.surum++; }
    if (acikMi(m) && !m.e.length && an - m.guncel > CANLI.bayat) { this.kapat(m, 'bayat', null, m.guncel + CANLI.bayat); m.surum++; }
    if ((m.durum === 'bitti' || m.durum === 'kaydediliyor') && this.a.kayitli(m.b)) { this.kapat(m, 'kaydedildi', null, an); m.guncel = an; m.surum++; }
    return acikMi(m) || an - m.guncel < CANLI.anilir ? m : null;
  }
  private kapat(m: Kayit, ne: Kapanis['ne'], kim: Taraf | null, an: number) { m.durum = ne === 'kaydedildi' ? 'kaydedildi' : 'birakildi'; m.bek = null; m.kapanis = { ne, kim, an }; }
  /** Kapanan maçın leg skoru; aynı maç ikinci kez yazılmaz, tamamlanmış maç buraya girmez */
  private yarimYaz(m: Kayit) { const k = m.kapanis!, h = canliHesap(m.ba, m.e)!; if (k.kayit && !this.yarim.has(m.b) && !this.a.kayitli(m.b)) this.yarim.set(m.b, { b: m.b, z: k.an, skor: [h.skor[1], h.skor[2]], kim: k.kim!, yazan: k.kayit }); }
  /** Yarıda biten maçlar: geçmişteki liste ve "yine de kaydet". yayin/istanbul-9.sql → ortak_istanbul_yarim_is ile aynı */
  yarimIs(ben: Taraf, o: YarimIs): EkCevap {
    this.son(); const an = this.a.saat(), y: EkCevap = { simdi: an, ek: true, ok: true }, red = (neden: EkNeden): EkCevap => ({ ...y, ok: false, neden });
    if (o.t === 'yarim') return { ...y, yarim: [...this.yarim.values()].sort((a, b) => b.b - a.b).slice(0, 500).map((x) => structuredClone(x)) };
    if (!tam(o.id, 0, 999_999_999_999_999)) return red('gecersiz'); const m = this.l.find((x) => x.id === o.id); if (!m) return red('yok');
    if (m.durum === 'suruyor' && m.bek?.tur === 'birak' && m.bek.kesin) { if (m.bek.kayit) return y; if (m.bek.kim === ben) return red('yetki'); m.bek = { ...m.bek, kayit: ben }; m.surum++; return y; } // 10 saniye dolmadı: kapanınca kaydedilir, geri alınırsa edilmez
    const k = m.kapanis; if (!k || k.kayit === undefined) return red('yok'); if (k.kayit) return y; if (k.kim === ben) return red('yetki'); if (an - k.an >= CANLI.gun) return red('sure');
    k.kayit = ben; this.yarimYaz(m); m.surum++; return y;
  }
  /** Bağlantı ayarı değişti: açık panellere hemen gitsin */
  tazele() { const m = this.son(); if (m) m.surum++; }
  /** Autodarts bağlantısının bildiği maç */
  otoMac() { const m = this.acikKayit(); return m ? { id: m.id, b: m.b, ba: m.ba, biten: canliHesap(m.ba, m.e)!.skor[1] + canliHesap(m.ba, m.e)!.skor[2] } : null; }
  /** "Oyuncuları değiştir" bu maçta şimdi olur mu: yalnız son maç, kayıt o anda yazılmıyorken, bittikten sonra bir gün. odul: kaydedilen setin ödülü kullanılmış */
  cevrilir(id: number, odul = false): 'mesgul' | 'sure' | 'odul' | null { this.son(); const m = this.l.at(-1); return !m || m.id !== id ? null : m.durum === 'kaydediliyor' ? 'mesgul' : m.kapanis && this.a.saat() - m.kapanis.an >= CANLI.gun ? 'sure' : odul && m.durum === 'kaydedildi' ? 'odul' : null; }
  /** Yazılmış bütün puanlar öbür kişiye geçer. Atışların sırası aynı kalır, yalnız ilk leg'e başlayan çevrilir; skor hep ondan hesaplanır.
   *  Dönen: dart kaydı da çevrilecekse maçın başlangıcı. yayin/istanbul-10.sql → ortak_istanbul_oto_degistir ile aynı */
  cevir(id: number): number | null {
    const m = this.l.at(-1); if (!m || m.id !== id) return null; m.ba = digerNo(m.ba); m.ok = null; m.duz = null; m.surum++; const y = this.yarim.get(m.b); if (y) y.skor = [y.skor[1], y.skor[0]]; return m.durum === 'kaydedildi' ? m.b : null;
  }
  protected acikKayit() { const m = this.son(); return m && acikMi(m) ? m : null; }
  private gorundu(ben: Taraf, an: number) { if (an - this.panel[ben] >= CANLI.panel) this.panel[ben] = an; }
  private cevap(ben: Taraf, ek: Partial<CanliCevap> = {}): CanliCevap {
    const m = this.son(), an = this.a.saat(), gunluk = this.l.filter((x) => x.kapanis && an - x.kapanis.an < CANLI.gun), dto = (l: Kayit[]) => l.slice(-CANLI.kapananAzami).reverse().map((x): KapananDavet => ({ id: x.id, b: x.b, acan: x.acan, skor: canliHesap(x.ba, x.e)!.skor.slice(1) as [number, number], kapanis: { ...x.kapanis! } }));
    return { simdi: an, mac: m ? this.disa(m) : null, s: 2, v: this.a.oto ? 10 : 4, ...(this.a.oto ? { oto: this.a.oto(), kaydetmeden: dto(gunluk.filter((x) => x.kapanis!.kayit === null && x.kapanis!.kim !== ben)) } : {}), plan: this.a.plan?.() ?? null, ben, kapanan: dto(gunluk), panel: { ...this.panel }, ...ek };
  }

  /** gor: bu cihaz maç ekranında (yalnız izleyen cihaz söylemez) */
  bak(ben: Taraf, v: { surum?: number; gor?: boolean } = {}): CanliCevap {
    const m = this.son(), an = this.a.saat(); this.gorundu(ben, an); if (m && v.gor === true && acikMi(m) && an - m.gorulme[ben] >= CANLI.gorulme) m.gorulme[ben] = an;
    return m && v.surum === m.surum ? { simdi: an, mac: null, degismedi: true, gorulme: { ...m.gorulme }, panel: { ...this.panel } } : this.cevap(ben);
  }
  ac(ben: Taraf, v: { ba?: unknown; kip?: unknown; u?: unknown }): CanliCevap {
    const m = this.son(), an = this.a.saat(); this.gorundu(ben, an); if (m && acikMi(m)) { m.gorulme[ben] = an; if (!m.e.length && m.acan === ben && (v.ba === 1 || v.ba === 2) && v.ba !== m.ba) { m.ba = v.ba; m.surum++; } return this.cevap(ben, { ok: true, vardi: true }); } // daha atış yoksa açan, ilk oyuna kimin başladığını değiştirebilir
    if ((v.ba !== 1 && v.ba !== 2) || (v.kip !== 'telefon' && v.kip !== 'ekran') || !tam(v.u, 1, 9_999_999)) return this.cevap(ben, { ok: false, neden: 'gecersiz' });
    this.l.push({ id: ++this.no, /* sürüm maçtan maça da artar: eski maçın sürümüyle çakışırsa öbür panel yeni daveti görmezdi */ surum: (this.l.at(-1)?.surum ?? 0) + 1, b: an, z: an, ba: v.ba, u: v.u, acan: ben, kip: v.kip, yazan: v.kip === 'ekran' ? ben : null, okuma: v.kip === 'ekran', e: [], g: [], bek: null, durum: 'suruyor', gorulme: { ferhat: 0, volkan: 0, [ben]: an }, gordu: { ferhat: 0, volkan: 0, [ben]: an }, kapanis: null, duz: null, m: { oy: {}, t: [] }, ok: null, yak: [], k: [], izin: null, guncel: an });
    if (this.l.length > 20) this.l.shift(); return this.cevap(ben, { ok: true });
  }
  yaz(ben: Taraf, v: { mac?: unknown; n?: unknown; k?: unknown; o?: unknown }): CanliCevap {
    const an = this.a.saat(), m = this.son(); if (!m || m.id !== v.mac) return this.cevap(ben, { ok: false, neden: 'mac-yok' });
    const o = v.o as CanliIs | null; if (typeof v.k !== 'string' || !/^[a-z0-9]{4,12}\.[0-9]{1,9}$/.test(v.k) || !o || typeof o !== 'object') return this.cevap(ben, { ok: false, neden: 'gecersiz' });
    const c = v.k.split('.')[0]; if (m.k.includes(v.k)) return this.cevap(ben, { ok: true, ...(m.izin?.c === c && m.durum === 'kaydediliyor' ? { izin: true } : {}) }); // aynı istek ikinci kez geldi
    if (o.t !== 'gordu' && o.t !== 'olmaz') m.gorulme[ben] = an; const soru = m.bek, // daveti görmek ya da geri çevirmek maça katılmak değildir
      r = this.uygula(m, ben, o, v.n, c, an);
    if (typeof r === 'string') { if (m.bek !== soru) m.surum++; return this.cevap(ben, { ok: false, neden: r }); } // soru kapandıysa öbür panel de görsün
    m.k = [...m.k, v.k].slice(-CANLI.anahtar); m.guncel = an; m.surum++; return this.cevap(ben, { ok: true, ...r });
  }
  /** Neden döner ya da (tamamsa) cevaba eklenecekler */
  private uygula(m: Kayit, ben: Taraf, o: CanliIs, n: unknown, c: string, an: number): CanliNeden | Partial<CanliCevap> {
    if (!acikMi(m)) return 'kapali'; const d = canliHesap(m.ba, m.e)!, rakip = digerTaraf(ben), hepsi = ikisiniYazar(m, ben, an), sonTur = Math.max(d.son[1], d.son[2]);
    /* bit: bitiren turda atılan ok (0: bilinmiyor); verilmezse ve üç ok şart değilse soru açık kalır (eski ekran) */
    const koy = (e: CanliOlay[], bit?: unknown) => {
      let y = canliHesap(m.ba, e)!; const b = y.bekleyen, yak = [...m.yak!];
      if (b && (b.enAz === 3 || tam(bit, 0, 3))) { const k = b.enAz === 3 ? 3 : (bit as number) >= b.enAz ? (bit as number) : 0; if (!k) yak.push(y.oyun); e = [...e, -(k || 3)]; m.z = an; y = canliHesap(m.ba, e)!; }
      m.e = e; m.ok = null; m.yak = yak.filter((o) => o < y.skor[1] + y.skor[2]); m.durum = y.kazanan ? 'bitti' : 'suruyor'; if (y.kazanan && m.bek?.tur === 'birak' && m.bek.kesin) m.bek = null; // o arada son leg de bitti: maç tamamlandı sayılır
    }, yakEki = () => (m.yak!.length ? { yak: m.yak! } : {});
    if (m.bek && m.bek.tur !== 'birak') m.bek = null;
    const sirali = o.t === 'atis' || o.t === 'bitti' || o.t === 'geri' || o.t === 'duzelt' || o.t === 'ozel' || o.t === 'sira' || o.t === 'son-diger' || o.t === 'duzelt-geri' || o.t === 'oklar', bas = o.t === 'bas-oy' || o.t === 'teklif' || o.t === 'teklif-sil' || o.t === 'itiraz'; if (sirali && m.durum === 'kaydediliyor') return 'kapali'; if (sirali && n !== m.e.length) return 'geride'; if (bas && m.e.length) return 'geride';
    const kim = bas && hepsi && (o.kim === 'ferhat' || o.kim === 'volkan') ? o.kim : ben, B = m.m!;
    switch (o.t) {
      case 'atis': {
        if (d.kazanan || d.bekleyen) return 'geride'; if (!yazabilir(m, ben, d.sira, an)) return 'sira-degil'; if (!tam(o.p, 0, 180) || !TUR_PUANLARI.has(o.p)) return 'puan'; if (m.e.length >= CANLI.olayAzami) return 'gecersiz';
        let e: CanliOlay[] = [...m.e, o.p]; if (m.duz && (m.duz.ne || KISI[d.sira - 1] !== m.duz.kim)) m.duz = null; const b = canliHesap(m.ba, e)!.bekleyen, x = o.x === 'd' || o.x === 't' ? o.x : null; if (b && x && ozelOlur(o.p).includes(x)) { e.push(-3); m.z = an; } koy(e, o.ok); if (x) { e = [...m.e, { t: 'x', x }]; if (canliHesap(m.ba, e)) m.e = e; } return {}; // üç ok şartsa ya da bitiren ok geldiyse soru açılmaz
      }
      case 'bitti': if (!d.bekleyen) return 'geride'; if (!yazabilir(m, ben, d.bekleyen.oyuncu, an)) return 'sira-degil'; if (o.ok !== 0 && !tam(o.ok, d.bekleyen.enAz, 3)) return 'ok'; koy(m.e, o.ok); return {};
      case 'geri': if (m.duz?.ne === 'son' && m.duz.n === m.e.length) { const z = m.duz.once; m.duz = null; koy(z); return {}; } if (isaret(m.e.at(-1), 'sira')) { m.duz = null; koy(m.e.slice(0, -1)); return {}; } if (sonTur < 0) return 'gecersiz'; if (!hepsi && sonTur !== d.son[kisiNo(ben)]) return 'yetki'; m.duz = null; koy(m.e.slice(0, sonTur)); return {};
      case 'duzelt': {
        if (!tam(o.i, 0, m.e.length - 1) || !(hepsi ? o.i === d.son[1] || o.i === d.son[2] : o.i === d.son[kisiNo(ben)])) return 'yetki'; if (!tam(o.p, 0, 180) || !TUR_PUANLARI.has(o.p)) return 'puan';
        const once = m.e, eski = once[o.i] as number; const yak = yakEki(), y = canliDuzelt(m.ba, m.e, o.i, o.p); if (!y) return 'gecersiz'; koy(y, o.ok);
        m.duz = o.i !== sonTur && eski !== o.p ? { kim: KISI[o.i === d.son[1] ? 0 : 1], i: o.i, eski, yeni: o.p, once, n: m.e.length, ...yak } : null; return {}; // rakip sonradan attıysa hemen işler, ona bildirilir
      }
      case 'ozel': {
        if (sonTur < 0) return 'gecersiz'; if (!hepsi && sonTur !== d.son[kisiNo(ben)]) return 'yetki'; if (o.x !== 'd' && o.x !== 't') return 'gecersiz'; const e: CanliOlay[] = [...m.e, { t: 'x', x: o.x }]; if (!canliHesap(m.ba, e)) return 'gecersiz'; koy(e); return {};
      }
      case 'sira': { // istenen kişi yazılır: iki kişi aynı anda basarsa iki kez dönmez
        if (o.kim !== 1 && o.kim !== 2) return 'gecersiz'; if (d.kazanan || d.bekleyen) return 'geride'; if (d.sira === o.kim) return {}; const once = m.e, ilk = !m.e.length, ba = m.ba; if (m.e.length >= CANLI.olayAzami) return 'gecersiz';
        m.ok = null; if (ilk) m.ba = o.kim; else koy(cevir(m.e)); m.duz = { kim: ben, i: -1, eski: digerNo(o.kim), yeni: o.kim, once, n: m.e.length, ne: 'sira', ...(ilk ? { ba } : {}) }; return {};
      }
      case 'son-diger': {
        const once = m.e, y = sonDiger(m.ba, m.e); if (!y || y.length > CANLI.olayAzami) return 'gecersiz'; koy(y); m.duz = { kim: ben, i: -1, eski: d.son[1] > d.son[2] ? 1 : 2, yeni: d.son[1] > d.son[2] ? 2 : 1, once, n: y.length, ne: 'son' }; return {};
      }
      case 'oy': {
        const b = m.bek; if (b?.tur !== 'birak' || typeof o.kabul !== 'boolean') return 'gecersiz';
        if (b.kesin) { if (o.kabul === (b.kim === ben)) return 'yetki'; if (b.kim === ben) m.bek = null; return {}; } // basan geri alır (kabul: false)
        if (!o.kabul) { m.bek = null; return {}; }
        if (b.kim === ben) return 'yetki'; this.kapat(m, 'birakildi', b.kim, an); return {};
      }
      case 'bas-oy': case 'teklif': case 'teklif-sil': case 'itiraz': { const y = basIsle(B, kim, o); if (typeof y === 'string') return y; m.m = y; return {}; }
      case 'duzelt-geri': {
        const z = m.duz; if (!z) return 'geride'; if (z.kim === ben && !hepsi) return 'yetki'; if (z.ne) { if (m.e.length !== z.n) return 'geride'; if (z.ba) m.ba = z.ba; m.duz = null; koy(z.once); return {}; }
        const e = m.e.length === z.n ? z.once : canliDuzelt(m.ba, m.e, z.i, z.eski); if (!e) return 'gecersiz'; m.duz = null; if (z.yak && m.e.length === z.n) m.yak = z.yak; koy(e, o.ok); return {};
      }
      case 'oklar': {
        if (d.kazanan || d.bekleyen) return 'geride'; if (o.kim !== d.sira || !yazabilir(m, ben, d.sira, an)) return 'sira-degil'; if (!Array.isArray(o.l) || o.l.length > 3 || !o.l.every((x) => x === null || (typeof x === 'string' && OK_ADI.test(x))) || !tam(o.p, 0, 180)) return 'gecersiz';
        const y = yerListesi(o.y, o.l.length); m.ok = o.l.length ? { n: m.e.length, kim: o.kim, l: [...o.l], p: o.p, ...(y ? { y } : {}) } : null; return {};
      }
      case 'kip': if (o.kip === 'telefon') { m.kip = 'telefon'; m.yazan = null; m.okuma = false; } else if (o.kip === 'ekran') { m.kip = 'ekran'; m.yazan = ben; m.okuma = true; } else if (o.kip === 'tek') { if (burada(m, rakip, an)) return 'rakip-burada'; m.kip = 'tek'; m.yazan = ben; m.okuma = false; } else return 'gecersiz'; return {};
      case 'okuma': if (m.kip !== 'ekran' || m.yazan !== ben) return 'yetki'; m.okuma = o.acik === true; return {};
      case 'birak': if (m.durum === 'kaydediliyor') return 'kapali'; if ('kayit' in o && m.durum !== 'suruyor') return 'tamamlandi'; // soru açıkken set tamamlandı: yarıda bitirilemez
        if (m.durum === 'suruyor' && oynandi(m)) { const b = m.bek?.tur === 'birak' && m.bek.kesin ? m.bek : null; if (!b) m.bek = { tur: 'birak', kim: ben, son: an + CANLI.geriAl, kesin: true, kayit: o.kayit === true ? ben : null }; else if (!b.kayit && o.kayit === true) m.bek = { ...b, kayit: ben }; return {}; } // iki kişi aynı anda basarsa ilki geçerli; biri "kaydet" dediyse kaydedilir
        if (m.kip === 'tek' || !m.e.length || !burada(m, rakip, an)) { this.kapat(m, m.e.length ? 'birakildi' : m.acan === ben ? 'iptal' : 'olmaz', ben, an); return {}; } if (m.bek) return 'beklemede'; m.bek = { tur: 'birak', kim: ben, son: an + CANLI.soru }; return {};
      case 'olmaz': if (m.acan === ben) return 'yetki'; if (m.e.length) return 'geride'; this.kapat(m, 'olmaz', ben, an); return {};
      case 'gordu': if (!m.gordu![ben]) m.gordu = { ...m.gordu!, [ben]: an }; return {};
      case 'kaydet': if (m.durum === 'suruyor') return 'bitmedi'; if (m.durum === 'kaydediliyor' && m.izin && m.izin.c !== c && an - m.izin.an < CANLI.izin) return { izin: false }; m.durum = 'kaydediliyor'; m.izin = { c, an }; m.bek = null; return { izin: true };
      case 'kayit-olmadi': if (m.durum !== 'kaydediliyor' || m.izin?.c !== c) return 'yetki'; m.durum = 'bitti'; m.izin = null; return {};
      case 'kaydedildi': return 'bitmedi'; // dart kaydında görünseydi son() zaten kapatırdı
      default: return 'gecersiz';
    }
  }
}

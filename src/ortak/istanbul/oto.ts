/**
 * Autodarts bağlantısının ortak alandaki yarısı: eklentinin yolladığı son skor karesi, bağlı bilgisayarlar, hangi hesabın kim olduğu.
 * Kuralların tek yeri burasıdır; deneme sunucusu bu sınıfı kullanır, yayin/istanbul-5.sql ve -6 aynı kuralları uygular ve
 * inceleme/sql-dene.mjs ikisini karşılaştırır (eşleme kuralı yayin/istanbul-10.sql'dedir).
 *
 *  - Tek ayar (acik) kapalıyken eklentinin yolladığı hiçbir şey saklanmaz, oyun da okumaz.
 *  - Eklentinin anahtarı yalnız kare yazabilir; hiçbir şey okuyamaz. Anahtarın kendisi saklanmaz, özeti saklanır. İki oyuncu da kaldırabilir.
 *  - Kimin kim olduğu önce Autodarts hesabının kimliğinden, yoksa adından bulunur; sırası, ilk atan ya da listedeki yeri hiçbir şey anlatmaz.
 *    İkisi de belli değilse tahmin edilmez: maç kenarda bekler, oyunda bir kez sorulur, cevap gelince bütün okları doğru kişiye işler.
 *  - "Oyuncuları değiştir" eşlemeyi çevirir; o maçta yazılmış puanlar da öbür kişiye geçer (canli.ts → cevir). Adları apaçık olan iki kişi
 *    çevrilirse yalnız o maç için geçerlidir, sonraki maçta adlarına bakılır.
 *  - Aynı anda tek bilgisayarın karesi geçerlidir; oyunda da puanı tek cihaz yazar (okuyan).
 *  - Skoru alınmayan maçın yalnız nedeni saklanır (bota karşı, tek kişilik…). Sayfa kapanınca eklenti söyler, beklenmez.
 *  - "Deneme maçı" ayrı durur: açan kişinin o cihazından başka kimse göremez, gerçek skora hiç karışmaz, süren gerçek maç varken
 *    açılmaz. Veritabanı başlangıcını not eder; o başlangıçla hiçbir maç kaydı yazılamaz (istanbul-6.sql).
 */
import { OTO_NEDENLER, adSade, type OtoKare, type OtoKisi, type OtoNeden, type OtoSoz, type OtoTur } from './autodarts';
import type { Taraf } from './kurallar';
import { yerListesi } from './nokta';

export type OtoIsleri =
  /** no: elindeki karenin sırası · al: puanı bu cihaz yazabilir (2: maç ekranı önde, 1: arkada), 0: yazmayı bırakır; yoksa yalnız bakar */
  | { t: 'oto-bak'; no?: number; al?: 0 | 1 | 2 }
  | /** tek ayar */ { t: 'oto-ac'; acik: boolean } | /** bu bilgisayar için yeni bağlantı */ { t: 'oto-bagla' } | { t: 'oto-kaldir'; id: number }
  /** n: k'deki hesapların oyuncusu (1 Ferhat, 2 Volkan); [0, 0]: bu bizim maçımız değil */
  | { t: 'oto-kim'; k: [string, string]; n: [number, number] } | { t: 'oto-kim-sil' }
  /** "Oyuncuları değiştir": k'deki hesaplar artık n. İstenen hal yazılır: iki kişi aynı anda basarsa iki kez dönmez */ | { t: 'oto-degistir'; k: [string, string]; n: [number, number] }
  /** bağlantıdan önce oynanmış leg'ler de bu sete sayılsın */ | { t: 'oto-say' }
  /** kaydedilmeyen deneme: aç, bak (no: elindeki karenin sırası), kapat */ | { t: 'oto-deneme'; is: 'ac' | 'bak' | 'kapat'; no?: number };
export type OtoBaglanti = { id: number; kim: Taraf; an: number; /** eklenti en son ne zaman ses verdi (0: hiç) */ son: number };
export type OtoDurum = {
  acik: boolean; /** karenin sırası; değişmediyse kare gelmez */ no: number; /** skorun geldiği son an */ an: number; /** Autodarts sayfası en son ne zaman açıktı */ sayfa: number;
  kare?: OtoKare; /** kare[kisi] hangi oyuncu */ yer: [1 | 2, 1 | 2] | null; /** Autodarts leg a = bizim leg b; once: bağlantıdan önce biten leg sayısı, sorulur */ bag: { a: number; b: number; once?: number; /** bu cevap verilirken setin ilk leg'ine başlayan: ekrandaki maç başka bir haldeyse beklenir (istanbul-10.sql) */ ba?: 1 | 2 } | null;
  /** tanınmayan iki hesap */ soru: [OtoKisi, OtoKisi] | null; /** iki adın ikisi de aynıysa hangisinin sorulduğu: ilk leg'e başlayan ya da şu an atan */ soruYer?: SoruYeri; /** puanı bu cihaz yazar */ oku: boolean; baglar: OtoBaglanti[];
  /** Autodarts'ta açık olan maçın skoru neden alınmıyor (istanbul-6.sql) */ sebep?: OtoNeden;
};
/** Kaydedilmeyen deneme maçı. neden: mac: gerçek maç sürüyor · kapali: bağlantı ayarı kapalı · bitti: kapatılmış ya da başka cihazda açılmış */
export type OtoDeneme = { acik: boolean; neden?: 'mac' | 'kapali' | 'bitti'; bas?: number; no?: number; kare?: OtoKare; /** null: ikisi de tanınmadı, bu cihazda sorulur */ yer?: [1 | 2, 1 | 2] | null; /** ikisi de tanındı: Ferhat ve Volkan */ bizim?: boolean; sayfa?: number; sebep?: OtoNeden; /** bağlı bilgisayar var */ bag?: boolean };
export type OtoYazNeden = 'anahtar' | 'kapali' | 'gecersiz';
/** bizim: true skor saklandı ya da saklanabilir · null tanınmayan hesaplar, oyunda soruluyor · false başkalarının maçı */
export type OtoYazCevap = { ok: boolean; neden?: OtoYazNeden; bizim?: boolean | null; /** skor şu an öbür bilgisayardan alınıyor: bu kare kullanılmadı */ oteki?: true; /** bu bilgisayarı bağlayanın deneme maçı açık: botlu maçın skoru da yollanabilir */ deneme?: true; /** "bizim maçımız değil" denmiş hiçbir çift yok: susturulmuş maç yeniden yollanabilir */ bos?: true };
export type SoruYeri = { i: 0 | 1; ne: 'ilk' | 'sira' };
export const OTO = { /** okuyan cihaz bu kadar ses vermezse yerini başkası alır */ okuyan: 8_000, /** öbür bilgisayar bu kadar yeni ok yollamadıysa skor bu bilgisayara geçer */ el: 15_000, /** skoru alınan bilgisayardan bu kadar ses gelmezse kapanmış sayılır */ kapali: 45_000, /** eklentiden bu kadar ses gelmezse bağlantı kopuk sayılır */ sessiz: 75_000, /** deneme maçına bu kadar bakılmazsa kapanmış sayılır (arkadaki sekme dakikada bir bakabilir) */ deneme: 150_000, soru: 90_000, kareAzami: 6_000, tarafBasina: 3, macAzami: 40 };

const kisiMi = (v: unknown): v is OtoKisi => { const k = v as OtoKisi | null; return !!k && typeof k === 'object' && typeof k.k === 'string' && k.k.length >= 2 && k.k.length <= 40 && typeof k.ad === 'string' && k.ad.length <= 40; };
const tam = (v: unknown, az: number, cok: number) => typeof v === 'number' && Number.isInteger(v) && v >= az && v <= cok;
const turMu = (v: unknown): v is OtoTur => { const c = v as OtoTur | null; return !!c && typeof c === 'object' && tam(c.p, 0, 1) && Array.isArray(c.o) && c.o.length <= 3 && c.o.every((o) => typeof o === 'string' && /^(0|25|BULL|[DT]?([1-9]|1\d|20))$/.test(o)); };
const yerEki = (c: OtoTur) => { const y = yerListesi(c.y, c.o.length); return y ? { y } : {}; };
/** Biçim doğruysa yalnız bilinen alanlardan yeniden kurulmuş kare: eklenti başka bir şey bıraktıramaz */
export function kareDenetle(v: unknown): OtoKare | null {
  const m = v as OtoKare | null; if (!m || typeof m !== 'object' || !tam(m.e, 1, 99) || typeof m.am !== 'string' || !/^[0-9A-Za-z_-]{4,80}$/.test(m.am) || !tam(m.ta, 2, 1001) || !Array.isArray(m.kisi) || m.kisi.length !== 2 || !m.kisi.every(kisiMi) || m.kisi[0].k === m.kisi[1].k || !Array.isArray(m.l) || m.l.length > 40) return null;
  for (const x of m.l) if (!x || typeof x !== 'object' || !tam(x.s, 0, 1) || !Array.isArray(x.k) || x.k.length !== 2 || !x.k.every((q) => tam(q, 0, 1001)) || !Array.isArray(x.p) || x.p.length > 200 || !x.p.every((q) => tam(q, 0, 180)) || (x.w !== undefined && !tam(x.w, 0, 1)) || (x.o !== undefined && !tam(x.o, 0, 3)) || (x.x !== undefined && (!Array.isArray(x.x) || !x.x.every((q) => Array.isArray(q) && q.length === 2 && tam(q[0], 0, 200) && (q[1] === 't' || q[1] === 'd')))) || (x.g !== undefined && x.g !== 1)) return null;
  if (m.c !== null && !turMu(m.c)) return null; const f = turMu(m.f) ? m.f : null; // bozuk konum ve bozuk "biten tur" yalnız düşer, skoru durdurmaz
  return { e: m.e, am: m.am, ta: m.ta, kisi: [{ k: m.kisi[0].k, ad: m.kisi[0].ad }, { k: m.kisi[1].k, ad: m.kisi[1].ad }], l: m.l.map((x) => ({ s: x.s, k: x.k, p: x.p, ...(x.x === undefined ? {} : { x: x.x }), ...(x.w === undefined ? {} : { w: x.w }), ...(x.o === undefined ? {} : { o: x.o }), ...(x.g ? { g: 1 as const } : {}) })), c: m.c && { p: m.c.p, o: m.c.o, ...yerEki(m.c), ...(m.c.b === 1 ? { b: 1 as const } : {}) }, ...(f ? { f: { p: f.p, o: f.o, ...yerEki(f) } } : {}), ...(m.bit === 1 ? { bit: 1 as const } : {}), ...(m.bot === 0 || m.bot === 1 ? { bot: m.bot } : {}) };
}
/** Skor yerine gelen kısa söz mü */
export const sozDenetle = (v: unknown): OtoSoz['n'] | null => { const s = v as OtoSoz | null; return !!s && typeof s === 'object' && !('am' in s) && tam(s.e, 1, 99) && (s.n === 'kapandi' || OTO_NEDENLER.includes(s.n)) ? s.n : null; };
/** Addan oyuncu: 1 Ferhat, 2 Volkan; ikisi de geçiyorsa ya da hiçbiri geçmiyorsa null */
export const adNo = (ad: string): 1 | 2 | null => { const s = adSade(ad), f = s.includes('ferhat'), v = s.includes('volkan'); return f === v ? null : f ? 1 : 2; };
/** Aynı adlı iki kişi ancak ne yaptığıyla sorulabilir */
const soruYeri = (k: OtoKare): SoruYeri | null => (adSade(k.kisi[0].ad) !== adSade(k.kisi[1].ad) ? null : k.l.length === 1 && !k.l[0].g ? { i: k.l[0].s, ne: 'ilk' } : k.c ? { i: k.c.p, ne: 'sira' } : null);
const ters = (y: [1 | 2, 1 | 2]): [1 | 2, 1 | 2] => [y[1], y[0]];
const bitenLeg = (k: OtoKare) => k.l.filter((x) => x.w !== undefined).length;

type Bag = OtoBaglanti & { kod: string; /** bu bilgisayarda Autodarts sayfası en son ne zaman açıktı */ sayfa: number };
type Deneme = { c: string; an: number; bas: number; kare: OtoKare | null; metin: string; no: number };
type Mac = { ilk: number; on: number; mac?: number; a?: number; b?: number; once?: number; /** bu maçta eşleme elle çevrildi */ ters?: true };
export class OtoOda {
  private acik = true; private baglar: Bag[] = []; private no = 0; private an = 0; private deg = 0; private sahip = 0; private sebep: { n: OtoNeden; id: number; an: number } | null = null; private denemeler = new Map<Taraf, Deneme>(); private kare: OtoKare | null = null; private metin = ''; private soru: { kisi: [OtoKisi, OtoKisi]; an: number } | null = null; /** sorunun cevabını bekleyen maç */ private bekle: { kare: OtoKare; id: number } | null = null; private kim = new Map<string, 1 | 2>(); private degil = new Set<string>(); private maclar = new Map<string, Mac>(); private okuyan: { c: string; an: number; al: number } | null = null; private sira = 0;
  constructor(private a: { saat: () => number; rastgele: () => string; /** açık gerçek maç var mı */ macVar?: () => boolean }) {}
  get acikMi() { return this.acik; }
  /** Autodarts sayfası en son ne zaman açıktı: kapanan bilgisayar hemen düşer */
  private get sayfa() { return Math.max(0, ...this.baglar.map((x) => x.sayfa)); }
  /** Bu kişinin açık denemesi. Gerçek maç başladıysa deneme bitmiştir */
  private denemesi(kim: Taraf): Deneme | null { const d = this.denemeler.get(kim); return d && this.acik && !this.a.macVar?.() && this.a.saat() - d.an < OTO.deneme ? d : null; }
  /** Önce kimlik, yoksa ad. O kişinin başka bir hesabı zaten biliniyorsa yalnız adı benzeyen yeni hesap sorulur */
  private kimNo(k: OtoKisi): 1 | 2 | null { const x = this.kim.get(k.k); if (x) return x; const n = adNo(k.ad); return n && k.k[0] === 'u' && [...this.kim].some(([q, m]) => q[0] === 'u' && m === n) ? null : n; }
  private yer(k: [OtoKisi, OtoKisi]): [1 | 2, 1 | 2] | null { const x = this.kimNo(k[0]), y = this.kimNo(k[1]); return x && y && x !== y ? [x, y] : null; }
  /** Bu karenin oyuncuları; maç için elle çevrildiyse çevrilmiş hali */
  private yeri(k: OtoKare): [1 | 2, 1 | 2] | null { const y = this.yer(k.kisi); return y && this.maclar.get(k.am)?.ters ? ters(y) : y; }
  /** Maç ilk kez görülüyor. Skor öbür bilgisayardan alınırken ya da oyuncular sorulurken de not edilir: sıra gelene dek biten leg kaybolmasın */
  private macNot(k: OtoKare, an: number) { if (this.maclar.has(k.am)) return; this.maclar.set(k.am, { ilk: an, on: bitenLeg(k) }); if (this.maclar.size > OTO.macAzami) this.maclar.delete(this.maclar.keys().next().value!); }
  private koy(k: OtoKare, id: number, an: number) { const metin = JSON.stringify(k); this.sahip = id; this.an = an; if (metin !== this.metin) { this.kare = k; this.metin = metin; this.no++; this.deg = an; } }
  /** Eklentinin yazdığı. kare null: sayfa açık ama süren maç yok · y: yalnız yoklama, yeni bir şey yok */
  yaz(kod: string, ham: unknown, y = false): OtoYazCevap {
    const an = this.a.saat(), b = this.baglar.find((x) => x.kod === kod); if (!b) return { ok: false, neden: 'anahtar' }; b.son = an; if (!this.acik) return { ok: false, neden: 'kapali' };
    const soz = sozDenetle(ham), sil = () => { if (this.sebep?.id === b.id) this.sebep = null; }, koy = (n: OtoNeden) => { this.sebep = { n, id: b.id, an }; };
    if (soz === 'kapandi') { b.sayfa = 0; if (this.sahip === b.id) this.sahip = 0; sil(); return { ok: true }; } b.sayfa = an; // kapanan sayfanın yerini öbür bilgisayar hemen alır
    if (soz) { koy(soz); return { ok: true, ...(soz === 'bot' && this.denemesi(b.kim) ? { deneme: true as const } : {}), ...(soz === 'baska' && !this.degil.size ? { bos: true as const } : {}) }; }
    if (ham === null || ham === undefined) { sil(); return { ok: true, bizim: null }; } const k = kareDenetle(ham); if (!k || JSON.stringify(k).length > OTO.kareAzami) return { ok: false, neden: 'gecersiz' };
    const dn = this.denemesi(b.kim); if (dn) { const m = JSON.stringify(k); if (m !== dn.metin) { dn.kare = k; dn.metin = m; dn.no++; } sil(); return { ok: true, deneme: true }; } // deneme açıkken bu bilgisayardan gelen hiçbir şey gerçek skora karışmaz
    if (k.bot !== undefined) { koy('bot'); return { ok: true }; }
    if (this.degil.has(`${k.kisi[0].k}|${k.kisi[1].k}`) || this.degil.has(`${k.kisi[1].k}|${k.kisi[0].k}`)) { koy('baska'); return { ok: true, bizim: false }; }
    const o = this.sahip !== b.id && this.baglar.find((x) => x.id === this.sahip), kim = this.yer(k.kisi); sil();
    if (!kim) { if (o && an - o.son < OTO.kapali) return { ok: true, bizim: null }; /* öbür bilgisayardan bizim maç akıyor: tanınmayan maç onu bölmez */ this.macNot(k, an); this.soru = { kisi: k.kisi, an }; this.bekle = { kare: k, id: b.id }; return { ok: true, bizim: null }; }
    k.kisi.forEach((x, i) => { if (x.k[0] === 'u' && !this.kim.has(x.k)) this.kim.set(x.k, kim[i]); }); // adından tanınan hesap bundan sonra kimliğiyle bilinir: adını değiştirse de
    this.soru = null; this.bekle = null; this.macNot(k, an); if (o && an - o.son < OTO.kapali && (y || an - this.deg < OTO.el)) return { ok: true, bizim: true, oteki: true };
    this.koy(k, b.id, an); return { ok: true, bizim: true };
  }
  /** mac: açık ortak maç (kimliği, başlangıcı, biten leg sayısı) */
  bak(cihaz: string, v: { no?: unknown; al?: unknown }, mac: { id: number; b: number; biten: number; ba: 1 | 2 } | null): OtoDurum {
    const an = this.a.saat(), al = v.al === 1 || v.al === 2 ? v.al : 0, o = this.okuyan;
    if (v.al === 0 && o?.c === cihaz) this.okuyan = null; if (al && this.acik && mac && (!o || o.c === cihaz || an - o.an > OTO.okuyan || al > o.al)) this.okuyan = { c: cihaz, an, al };
    const k = this.acik ? this.kare : null, m = k && this.maclar.get(k.am);
    if (k && m && mac && m.mac !== mac.id) { m.mac = mac.id; m.b = mac.biten; const sonra = m.ilk >= mac.b; m.a = sonra ? m.on : bitenLeg(k); if (sonra && m.on && !k.bit && !mac.biten) m.once = m.on; else delete m.once; }
    return { acik: this.acik, no: this.no, an: this.an, sayfa: this.sayfa, ...(k && v.no !== this.no ? { kare: structuredClone(k) } : {}), yer: k ? this.yeri(k) : null, bag: k && m && mac ? { a: m.a!, b: m.b!, ...(m.once ? { once: m.once } : {}), ba: mac.ba } : null,
      ...((s, q) => ({ soru: s ? structuredClone(this.soru!.kisi) : null, ...(s && q ? { soruYer: q } : {}) }))(this.acik && !!this.soru && an - this.soru.an < OTO.soru, this.bekle && soruYeri(this.bekle.kare)), oku: !!al && this.okuyan?.c === cihaz, baglar: this.baglar.map(({ kod: _k, sayfa: _s, ...b }) => ({ ...b })), ...this.sebebi(an) };
  }
  /** Skor öbür bilgisayardan akarken bu bilgisayardaki maçın nedeni söylenmez */
  private sebebi(an: number): { sebep?: OtoNeden } { const s = this.sebep; return this.acik && s && an - s.an < OTO.sessiz && (!this.sahip || this.sahip === s.id || an - this.an >= OTO.kapali) ? { sebep: s.n } : {}; }
  /** Kaydedilmeyen deneme maçı: yalnız açan kişi, yalnız açtığı cihazda */
  deneme(ben: Taraf, cihaz: string, v: { is?: unknown; no?: unknown }): OtoDeneme | null {
    const an = this.a.saat(), engel = !this.acik ? 'kapali' as const : this.a.macVar?.() ? 'mac' as const : null; if (v.is !== 'ac' && v.is !== 'bak' && v.is !== 'kapat') return null;
    if (v.is === 'kapat') { if (this.denemeler.get(ben)?.c === cihaz) this.denemeler.delete(ben); return { acik: false, neden: 'bitti' }; }
    if (engel) { this.denemeler.delete(ben); return { acik: false, neden: engel }; }
    if (v.is === 'ac') this.denemeler.set(ben, { c: cihaz, an, bas: an, kare: null, metin: '', no: 0 });
    const d = this.denemesi(ben); if (!d || d.c !== cihaz) return { acik: false, neden: 'bitti' }; d.an = an; const k = d.kare, b = ben === 'ferhat' ? 1 as const : 2 as const, o = (3 - b) as 1 | 2;
    // yalnız biri tanındıysa öbürü karşısına oturur (kendi adıyla görünür); ikisi de tanınmadıysa kimse yerine konmaz, sorulur
    const x = k && this.kimNo(k.kisi[0]), z = k && this.kimNo(k.kisi[1]), yer: OtoDeneme['yer'] = !k ? null : k.bot !== undefined ? (k.bot ? [b, o] : [o, b]) : x && z ? (x !== z ? [x, z] : null) : x ? [x, (3 - x) as 1 | 2] : z ? [(3 - z) as 1 | 2, z] : null;
    return { acik: true, bas: d.bas, no: d.no, ...(k && v.no !== d.no ? { kare: structuredClone(k) } : {}), yer, ...(k && k.bot === undefined && x && z && x !== z ? { bizim: true } : {}), sayfa: this.sayfa, bag: this.baglar.length > 0, ...this.sebebi(an) };
  }
  ac(acik: boolean) { this.acik = acik; if (!acik) { this.sebep = null; this.denemeler.clear(); this.kare = null; this.metin = ''; this.no++; this.soru = null; this.bekle = null; this.okuyan = null; this.sahip = 0; } }
  bagla(ben: Taraf): string {
    const kod = this.a.rastgele(), l = this.baglar.filter((x) => x.kim === ben); if (l.length >= OTO.tarafBasina) this.kaldir(l[0].id); this.baglar.push({ id: ++this.sira, kim: ben, an: this.a.saat(), son: 0, kod, sayfa: 0 }); return kod;
  }
  kaldir(id: unknown): boolean { const n = this.baglar.length; this.baglar = this.baglar.filter((x) => x.id !== id); return n !== this.baglar.length; }
  eslestir(k: unknown, n: unknown): boolean {
    if (!Array.isArray(k) || k.length !== 2 || !k.every((x) => typeof x === 'string' && x.length >= 2 && x.length <= 40) || k[0] === k[1] || !Array.isArray(n) || n.length !== 2) return false; const c = `${n[0]}${n[1]}`;
    if (c === '00') { this.degil.add(`${k[0]}|${k[1]}`); this.soru = null; this.bekle = null; return true; } if (c !== '12' && c !== '21') return false; this.kim.set(k[0] as string, n[0] as 1); this.kim.set(k[1] as string, n[1] as 1); this.degil.delete(`${k[0]}|${k[1]}`); this.degil.delete(`${k[1]}|${k[0]}`); this.soru = null;
    const q = this.bekle; this.bekle = null; if (q && q.kare.kisi.every((x) => k.includes(x.k)) && this.acik) this.koy(q.kare, q.id, this.a.saat()); return true; // soru dururken atılan oklar da işlenir
  }
  /** Eldeki karenin bağlandığı canlı maç */
  bagliMac(): number | null { return (this.kare && this.maclar.get(this.kare.am)?.mac) ?? null; }
  /** "Oyuncuları değiştir". mac: puanları da çevrilecek canlı maç; eşleme zaten istenen haldeyse ya da maç bağlı değilse yok */
  degistir(k: unknown, n: unknown): { ok: boolean; mac?: number } {
    const q = this.acik ? this.kare : null, y = q && this.yeri(q), c = Array.isArray(n) && n.length === 2 ? `${n[0]}${n[1]}` : ''; if (!q || !y || !Array.isArray(k) || k.length !== 2 || k[0] !== q.kisi[0].k || k[1] !== q.kisi[1].k || (c !== '12' && c !== '21')) return { ok: false };
    const ilk = c === '12' ? 1 : 2; if (y[0] === ilk) return { ok: true }; const m = this.maclar.get(q.am), a = adNo(q.kisi[0].ad), b = adNo(q.kisi[1].ad);
    if (a && b && a !== b && a !== ilk) { if (m) { if (this.yer(q.kisi)![0] === ilk) delete m.ters; else m.ters = true; } } else { this.kim.set(q.kisi[0].k, ilk); this.kim.set(q.kisi[1].k, ilk === 1 ? 2 : 1); if (m) delete m.ters; }
    return { ok: true, ...(m?.mac === undefined ? {} : { mac: m.mac }) };
  }
  eslesmeSil() { this.kim.clear(); this.degil.clear(); for (const m of this.maclar.values()) delete m.ters; this.kare = null; this.metin = ''; this.no++; this.soru = null; this.bekle = null; }
  say(): boolean { const m = this.kare && this.maclar.get(this.kare.am); if (!m?.once) return false; m.a = 0; delete m.once; return true; }
}

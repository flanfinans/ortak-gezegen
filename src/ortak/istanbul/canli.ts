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
 */
import { ORANLAR, SEMTLER, type Taraf } from './kurallar';
import { TUR_PUANLARI, enAzOk, type Firsat } from './dokum';
import { BASLANGIC_PUANI, MAC_HEDEF, digerNo, turSonucu, type No } from './mac';

export type CanliKip = 'telefon' | 'tek' | 'ekran';
export type CanliOlay = number | Firsat;
export type Bekleyen =
  /** eski sürümün soruları; artık açılmaz, açık kalmışsa ilk işte kapanır */ | { tur: 'firsat'; f: Firsat; oy: Taraf[]; son: number } | { tur: 'duzelt'; kim: Taraf; i: number; eski: number; yeni: number; son: number }
  /** atışı olan maçı iptal etmek: maç içindeki tek soru */
  | { tur: 'birak'; kim: Taraf; son: number };
/** Rakip sonradan attığı halde düzeltilen tur: öbür ekrana bildirilir, tek dokunuşla geri alınır. once: düzeltmeden önceki sıra, n: düzeltmeden sonraki uzunluk */
export type Duzeltme = { kim: Taraf; i: number; eski: number; yeni: number; once: CanliOlay[]; n: number };
export type CanliMacDTO = {
  id: number; surum: number; /** başlangıç ve son oyunun bitişi (ms) */ b: number; z: number; ba: No; /** yeni seri açılırsa dart kaydının istediği maç değeri */ u: number;
  acan: Taraf; kip: CanliKip; /** iki tarafı da yazan (tek ekran, ekrandan oku) */ yazan: Taraf | null; /** ekrandan okuma çalışıyor mu */ okuma: boolean;
  /** tur puanı ≥ 0 · bitiren ok −1…−3 · kabul edilen fırsat */ e: CanliOlay[]; g: { o: number; t: string }[]; bek: Bekleyen | null;
  durum: 'suruyor' | 'bitti' | 'kaydediliyor' | 'kaydedildi' | 'birakildi'; /** panelin maçta son görüldüğü an (ms) */ gorulme: Record<Taraf, number>;
  /** davet bu tarafın ekranında ilk ne zaman göründü (0: daha görünmedi); eski ortak alan göndermez */ gordu?: Record<Taraf, number>; /** neden kapandı */ kapanis?: Kapanis | null; duz?: Duzeltme | null; /** bu oyunun düellosuna itiraz eden */ itiraz?: { o: number; kim: Taraf } | null;
};
/** iptal: çağıran vazgeçti (atış yok) · olmaz: çağrılan "şimdi olmaz" dedi · birakildi: süren maç bırakıldı · bayat: 6 saat hareket yok · kaydedildi */
export type Kapanis = { ne: 'iptal' | 'olmaz' | 'birakildi' | 'bayat' | 'kaydedildi'; kim: Taraf | null; an: number };
/** Son bir günde kapanan davet (Davetler listesinde soluk görünür) */
export type KapananDavet = { id: number; b: number; acan: Taraf; skor: [number, number]; kapanis: Kapanis };
export type CanliIs =
  | { t: 'atis'; p: number } | { t: 'bitti'; ok: number } | { t: 'geri' } | { t: 'duzelt'; i: number; p: number }
  | { t: 'oner'; f: Firsat } | { t: 'oy'; kabul: boolean } | /** ilk ok atılana kadar düelloyu bozar */ { t: 'itiraz'; /** yalnız iki tarafı da yazan ekranda: kimin adına */ kim?: Taraf } | /** öbür tarafın düzeltmesini geri alır (duz.n ile aynı sıra) */ { t: 'duzelt-geri' }
  | { t: 'kip'; kip: CanliKip } | { t: 'okuma'; acik: boolean } | { t: 'birak' } | /** çağrılan daveti geri çevirir (atış yokken) */ { t: 'olmaz' } | /** davet bu ekranda göründü */ { t: 'gordu' } | { t: 'kaydet' } | { t: 'kayit-olmadi' } | { t: 'kaydedildi' };
export type CanliNeden = 'mac-yok' | 'geride' | 'sira-degil' | 'puan' | 'ok' | 'yetki' | 'beklemede' | 'rakip-burada' | 'bitmedi' | 'kapali' | 'gecersiz';
export const CANLI_METNI: Record<CanliNeden, string> = {
  'mac-yok': 'Bu maç kapanmış.', geride: 'Bu arada skor değişti, bir daha bak.', 'sira-degil': 'Sıra sende değil.', puan: 'Üç okla bu puan atılamaz.', ok: 'Bu kadar okla bitmez.', yetki: 'Yalnız kendi turunu değiştirebilirsin.',
  beklemede: 'Önce açık soruya cevap verin.', 'rakip-burada': 'Rakibin paneli açık; herkes kendi puanını girer.', bitmedi: 'Maç daha bitmedi.', kapali: 'Maç kapandı, değiştirilemez.', gecersiz: 'İstek geçersiz.',
};
export type CanliCevap = { simdi: number; mac: CanliMacDTO | null; /** yalnız görülme değişti */ degismedi?: true; gorulme?: Record<Taraf, number>; ok?: boolean; neden?: CanliNeden; /** kaydetme izni bu cihazda */ izin?: boolean; /** açık maç vardı, ona katılındı */ vardi?: boolean;
  /** ortak alanın sürümü; istanbul-2.sql çalışmadıysa yok */ s?: number; ben?: Taraf; kapanan?: KapananDavet[]; /** panellerin bu özelliği en son sorduğu an (0: hiç) */ panel?: Record<Taraf, number> };

export const CANLI = { /** rakip bu kadar süre görülmezse tek ekrana geçilebilir */ yok: 30_000, okuyucu: 10_000, izin: 45_000, soru: 90_000, bayat: 6 * 3_600_000, anilir: 120_000, /** kapanan davet listede bu kadar durur */ gun: 86_400_000, kapananAzami: 5, /** panel görülmesi en sık bu arayla yazılır */ panel: 60_000, olayAzami: 900, anahtar: 16, /** görülme anı en sık bu arayla yazılır */ gorulme: 2_000 };
export const KISI: [Taraf, Taraf] = ['ferhat', 'volkan'];
export const kisiNo = (t: Taraf): No => (t === 'ferhat' ? 1 : 2);
const digerTaraf = (t: Taraf): Taraf => (t === 'ferhat' ? 'volkan' : 'ferhat');
const tam = (v: unknown, az: number, cok: number): v is number => typeof v === 'number' && Number.isInteger(v) && !Object.is(v, -0) && v >= az && v <= cok;
const SEMT_VAR = new Set(SEMTLER.map((s) => s.id));

export type CanliHesap = { skor: [number, number, number]; kalan: [number, number, number]; sira: No; /** kaçıncı oyun (0'dan) */ oyun: number; /** bu oyunda atılan tur */ tur: number; bekleyen: { oyuncu: No; enAz: 1 | 2 | 3 } | null; kazanan: No | null; /** oyuncunun son turunun e içindeki yeri, yoksa -1 */ son: [number, number, number] };
/** Atış sırasından skor; sıra kurala uymuyorsa null. (mac.ts → macHesapla ile aynı sonucu verir, sınanır) */
export function canliHesap(ba: No, e: readonly CanliOlay[]): CanliHesap | null {
  const d: CanliHesap = { skor: [0, 0, 0], kalan: [0, BASLANGIC_PUANI, BASLANGIC_PUANI], sira: ba, oyun: 0, tur: 0, bekleyen: null, kazanan: null, son: [-1, -1, -1] };
  for (let i = 0; i < e.length; i++) {
    const x = e[i]; if (d.kazanan) return null;
    if (typeof x === 'object') { if (!x || d.bekleyen || x.o !== d.oyun) return null; continue; }
    if (tam(x, 0, 180)) {
      if (d.bekleyen) return null; const n = d.sira, s = turSonucu(d.kalan[n], x); if (s === 'gecersiz') return null;
      d.son[n] = i; d.tur++; if (s !== 'patladi') d.kalan[n] -= x; if (s === 'bitti') d.bekleyen = { oyuncu: n, enAz: enAzOk(x) as 1 | 2 | 3 }; else d.sira = digerNo(n);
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
    const x = e[j]; if (typeof x === 'number' && x >= 0 && (atan === null || d.sira !== atan)) break; const z: CanliOlay[] = [...y, x], q = canliHesap(ba, z); if (!q) break; y = z; d = q;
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
export type CanliAyar = { saat: () => number; /** bu başlangıçlı maç dart kaydında var mı */ kayitli: (b: number) => boolean };
const firsatMi = (f: unknown): Firsat | null => {
  const x = f as Firsat | null; if (!x || typeof x !== 'object' || !tam(x.o, 0, 8)) return null;
  if (x.t === 'kira') return { o: x.o, t: 'kira' }; return x.t === 'duello' && typeof x.a === 'string' && typeof x.b === 'string' && SEMT_VAR.has(x.a) && SEMT_VAR.has(x.b) && x.a !== x.b ? { o: x.o, t: 'duello', a: x.a, b: x.b } : null;
};

export class CanliOda {
  private l: Kayit[] = []; private no = 0; private panel: Record<Taraf, number> = { ferhat: 0, volkan: 0 };
  constructor(private a: CanliAyar) {}
  private disa(m: Kayit): CanliMacDTO { const { k: _k, izin: _i, guncel: _g, ...d } = m; return structuredClone(d); }
  /** Son maç; süresi geçen soru, bayat maç ve dışarıda görülen kayıt burada işlenir */
  private son(): Kayit | null {
    const m = this.l.at(-1), an = this.a.saat(); if (!m) return null;
    if (m.bek && m.bek.son <= an) { m.bek = null; m.surum++; }
    if (acikMi(m) && an - m.guncel > CANLI.bayat) { this.kapat(m, 'bayat', null, m.guncel + CANLI.bayat); m.surum++; }
    if ((m.durum === 'bitti' || m.durum === 'kaydediliyor') && this.a.kayitli(m.b)) { this.kapat(m, 'kaydedildi', null, an); m.guncel = an; m.surum++; }
    return acikMi(m) || an - m.guncel < CANLI.anilir ? m : null;
  }
  private kapat(m: Kayit, ne: Kapanis['ne'], kim: Taraf | null, an: number) { m.durum = ne === 'kaydedildi' ? 'kaydedildi' : 'birakildi'; m.bek = null; m.kapanis = { ne, kim, an }; }
  protected acikKayit() { const m = this.son(); return m && acikMi(m) ? m : null; }
  private gorundu(ben: Taraf, an: number) { if (an - this.panel[ben] >= CANLI.panel) this.panel[ben] = an; }
  private cevap(ben: Taraf, ek: Partial<CanliCevap> = {}): CanliCevap {
    const m = this.son(), an = this.a.saat(), kapanan = this.l.filter((x) => x.kapanis && an - x.kapanis.an < CANLI.gun).slice(-CANLI.kapananAzami).reverse().map((x): KapananDavet => ({ id: x.id, b: x.b, acan: x.acan, skor: canliHesap(x.ba, x.e)!.skor.slice(1) as [number, number], kapanis: { ...x.kapanis! } }));
    return { simdi: an, mac: m ? this.disa(m) : null, s: 2, ben, kapanan, panel: { ...this.panel }, ...ek };
  }

  /** gor: bu cihaz maç ekranında (yalnız izleyen cihaz söylemez) */
  bak(ben: Taraf, v: { surum?: number; gor?: boolean } = {}): CanliCevap {
    const m = this.son(), an = this.a.saat(); this.gorundu(ben, an); if (m && v.gor === true && acikMi(m) && an - m.gorulme[ben] >= CANLI.gorulme) m.gorulme[ben] = an;
    return m && v.surum === m.surum ? { simdi: an, mac: null, degismedi: true, gorulme: { ...m.gorulme }, panel: { ...this.panel } } : this.cevap(ben);
  }
  ac(ben: Taraf, v: { ba?: unknown; kip?: unknown; u?: unknown }): CanliCevap {
    const m = this.son(), an = this.a.saat(); this.gorundu(ben, an); if (m && acikMi(m)) { m.gorulme[ben] = an; if (!m.e.length && m.acan === ben && (v.ba === 1 || v.ba === 2) && v.ba !== m.ba) { m.ba = v.ba; m.surum++; } return this.cevap(ben, { ok: true, vardi: true }); } // daha atış yoksa açan, ilk oyuna kimin başladığını değiştirebilir
    if ((v.ba !== 1 && v.ba !== 2) || (v.kip !== 'telefon' && v.kip !== 'ekran') || !tam(v.u, 1, 9_999_999)) return this.cevap(ben, { ok: false, neden: 'gecersiz' });
    this.l.push({ id: ++this.no, /* sürüm maçtan maça da artar: eski maçın sürümüyle çakışırsa öbür panel yeni daveti görmezdi */ surum: (this.l.at(-1)?.surum ?? 0) + 1, b: an, z: an, ba: v.ba, u: v.u, acan: ben, kip: v.kip, yazan: v.kip === 'ekran' ? ben : null, okuma: v.kip === 'ekran', e: [], g: [], bek: null, durum: 'suruyor', gorulme: { ferhat: 0, volkan: 0, [ben]: an }, gordu: { ferhat: 0, volkan: 0, [ben]: an }, kapanis: null, duz: null, itiraz: null, k: [], izin: null, guncel: an });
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
    const koy = (e: CanliOlay[]) => { const y = canliHesap(m.ba, e)!; m.e = e; m.durum = y.kazanan ? 'bitti' : 'suruyor'; if (m.itiraz && m.itiraz.o !== y.oyun) m.itiraz = null; };
    if (m.bek && m.bek.tur !== 'birak') m.bek = null;
    const sirali = o.t === 'atis' || o.t === 'bitti' || o.t === 'geri' || o.t === 'duzelt' || o.t === 'oner' || o.t === 'itiraz' || o.t === 'duzelt-geri'; if (sirali && m.durum === 'kaydediliyor') return 'kapali'; if (sirali && n !== m.e.length) return 'geride';
    switch (o.t) {
      case 'atis': {
        if (d.kazanan || d.bekleyen) return 'geride'; if (!yazabilir(m, ben, d.sira, an)) return 'sira-degil'; if (!tam(o.p, 0, 180) || !TUR_PUANLARI.has(o.p)) return 'puan'; if (m.e.length >= CANLI.olayAzami) return 'gecersiz';
        const e: CanliOlay[] = [...m.e, o.p]; if (m.duz && KISI[d.sira - 1] !== m.duz.kim) m.duz = null; if (canliHesap(m.ba, e)!.bekleyen?.enAz === 3) { e.push(-3); m.z = an; } koy(e); return {}; // üç ok şartsa "kaçıncı okla" sorulmaz
      }
      case 'bitti': if (!d.bekleyen) return 'geride'; if (!yazabilir(m, ben, d.bekleyen.oyuncu, an)) return 'sira-degil'; if (!tam(o.ok, d.bekleyen.enAz, 3)) return 'ok'; m.z = an; koy([...m.e, -o.ok]); return {};
      case 'geri': if (sonTur < 0) return 'gecersiz'; if (!hepsi && sonTur !== d.son[kisiNo(ben)]) return 'yetki'; m.duz = null; koy(m.e.slice(0, sonTur)); return {};
      case 'duzelt': {
        if (!tam(o.i, 0, m.e.length - 1) || !(hepsi ? o.i === d.son[1] || o.i === d.son[2] : o.i === d.son[kisiNo(ben)])) return 'yetki'; if (!tam(o.p, 0, 180) || !TUR_PUANLARI.has(o.p)) return 'puan';
        const once = m.e, eski = once[o.i] as number; if (!this.duzelt(m, o.i, o.p, koy, an)) return 'gecersiz';
        m.duz = o.i !== sonTur && eski !== o.p ? { kim: KISI[o.i === d.son[1] ? 0 : 1], i: o.i, eski, yeni: o.p, once, n: m.e.length } : null; return {}; // rakip sonradan attıysa hemen işler, ona bildirilir
      }
      case 'oner': {
        const f = firsatMi(o.f), F = ORANLAR.firsatlar; if (!f) return 'gecersiz'; if (m.bek) return 'beklemede'; const fark = Math.abs(d.skor[1] - d.skor[2]);
        if (d.kazanan || d.bekleyen || d.tur || d.oyun < 1 || f.o !== d.oyun || m.g.length >= F.macBasinaEnFazla || m.g.some((x) => x.o === d.oyun)) return 'geride';
        if (f.t === 'duello' ? fark !== 0 || !F.duelloSkorlari.includes(d.skor[1]) : fark < F.kiraFarki || m.g.some((x) => x.o === d.oyun - 1) || m.g.filter((x) => x.t === 'kira').length >= 2) return 'gecersiz';
        m.g = [...m.g, { o: f.o, t: f.t }]; m.itiraz = null; m.e = [...m.e, f]; return {}; // sorulmaz: itiraz edilmezse geçerlidir
      }
      case 'oy': {
        const b = m.bek; if (b?.tur !== 'birak' || typeof o.kabul !== 'boolean') return 'gecersiz'; if (!o.kabul) { m.bek = null; return {}; }
        if (b.kim === ben) return 'yetki'; this.kapat(m, 'birakildi', b.kim, an); return {};
      }
      case 'itiraz': {
        const f = m.e.at(-1); if (typeof f !== 'object' || f.t !== 'duello' || f.o !== d.oyun || d.tur || d.kazanan) return 'geride'; // ilk ok atıldıysa onaylanmıştır
        m.e = m.e.slice(0, -1); m.itiraz = { o: f.o, kim: hepsi && (o.kim === 'ferhat' || o.kim === 'volkan') ? o.kim : ben }; return {};
      }
      case 'duzelt-geri': {
        const z = m.duz; if (!z) return 'geride'; if (z.kim === ben && !hepsi) return 'yetki';
        const e = m.e.length === z.n ? z.once : canliDuzelt(m.ba, m.e, z.i, z.eski); if (!e) return 'gecersiz'; m.duz = null; if (canliHesap(m.ba, e)!.bekleyen?.enAz === 3) { e.push(-3); m.z = an; } koy(e); return {};
      }
      case 'kip': if (o.kip === 'telefon') { m.kip = 'telefon'; m.yazan = null; m.okuma = false; } else if (o.kip === 'ekran') { m.kip = 'ekran'; m.yazan = ben; m.okuma = true; } else if (o.kip === 'tek') { if (burada(m, rakip, an)) return 'rakip-burada'; m.kip = 'tek'; m.yazan = ben; m.okuma = false; } else return 'gecersiz'; return {};
      case 'okuma': if (m.kip !== 'ekran' || m.yazan !== ben) return 'yetki'; m.okuma = o.acik === true; return {};
      case 'birak': if (m.durum === 'kaydediliyor') return 'kapali'; if (m.kip === 'tek' || !m.e.length || !burada(m, rakip, an)) { this.kapat(m, m.e.length ? 'birakildi' : m.acan === ben ? 'iptal' : 'olmaz', ben, an); return {}; } if (m.bek) return 'beklemede'; m.bek = { tur: 'birak', kim: ben, son: an + CANLI.soru }; return {};
      case 'olmaz': if (m.acan === ben) return 'yetki'; if (m.e.length) return 'geride'; this.kapat(m, 'olmaz', ben, an); return {};
      case 'gordu': if (!m.gordu![ben]) m.gordu = { ...m.gordu!, [ben]: an }; return {};
      case 'kaydet': if (m.durum === 'suruyor') return 'bitmedi'; if (m.durum === 'kaydediliyor' && m.izin && m.izin.c !== c && an - m.izin.an < CANLI.izin) return { izin: false }; m.durum = 'kaydediliyor'; m.izin = { c, an }; m.bek = null; return { izin: true };
      case 'kayit-olmadi': if (m.durum !== 'kaydediliyor' || m.izin?.c !== c) return 'yetki'; m.durum = 'bitti'; m.izin = null; return {};
      case 'kaydedildi': return 'bitmedi'; // dart kaydında görünseydi son() zaten kapatırdı
      default: return 'gecersiz';
    }
  }
  private duzelt(m: Kayit, i: number, p: number, koy: (e: CanliOlay[]) => void, an: number) {
    const e = canliDuzelt(m.ba, m.e, i, p); if (!e) return false; if (canliHesap(m.ba, e)!.bekleyen?.enAz === 3) { e.push(-3); m.z = an; } koy(e); return true;
  }
}

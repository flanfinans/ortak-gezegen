/**
 * Otomatik skor kaynağının ortak iskeleti. Kaynak (bugün ekrandan okuma, izin gelirse Autodarts, sınamada sahte kaynak)
 * yalnız OtoOlay üretir: ok geldi, tur bitti, düzeltildi, geri alındı, oyun bitti, koptu, döndü, emin değilim.
 * Burası onları maçın var olan olaylarına (MacOlayi) çevirir. Kurallar:
 *  - Her olay oyunun o anki skoruyla karşılaştırılır; hesap tutmuyorsa hiçbir şey yazılmaz.
 *  - Aynı olay iki kez gelirse ikincisi etkisizdir (hem numarasından hem skordan anlaşılır).
 *  - Kopunca maç olduğu yerde durur, tuşla giriş açılır; dönünce skor karşılaştırılır ve sürer.
 *  - Tuşla giriş her an açılabilir; o sırada kaynağın dedikleri yazılmaz.
 * Ekrana ve React'e bağlı değildir.
 */
import type { OtoNo, OtoOlay, OtoOlayIcerik, OtoOneri, OtoRef, OtoSoru } from '../../ortak/kopruTipleri';
import { enAzOk } from '../../ortak/istanbul/dokum';
import { BASLANGIC_PUANI, MAC_HEDEF, digerNo, etkinOlaylar, macHesapla, simTur, turSonucu, type MacDurumu, type MacOlayi, type No } from '../../ortak/istanbul/mac';

export type OtoIs = { t: 'atis'; oyuncu: No; puan: number; oklar?: string[]; /** üç triple / üç double (oklar verilmese de biliniyor) */ x?: 't' | 'd' } | { t: 'bitti'; oyuncu: No; /** 0: kaçıncı ok olduğu bilinmiyor; sorulmaz, leg yaklaşık sayılır */ ok: 0 | 1 | 2 | 3 } | { t: 'duzelt'; oyuncu: No; puan: number } | { t: 'geri' } | { t: 'baslayan'; oyuncu: No } | /** sıra bu oyuncuda olsun */ { t: 'sira'; oyuncu: No };
/** ac: kaynağı başlatır · ref: oyunun bildiği skor değişti (ara: arada tuşla giriş vardı) · ayar: yeniden ayarla */
export type OtoKaynak = { dinle: (f: (o: OtoOlay) => void) => () => void; ac: (r: OtoRef) => void; ref: (r: OtoRef, ara: boolean) => void; ayar?: () => void; /** ekrandaki leg sayısı başka olsa da aynı leg */ leg?: () => void; kapat: () => void };

const tur0 = (d: MacDurumu, n: No) => d.oyunlar.at(-1)?.turlar.filter((t) => t[0] === n) ?? [];
/** Oyuncunun süren oyundaki son turundan önceki kalanı; hiç atmadıysa null */
const oncekiKalan = (d: MacDurumu, n: No) => { const t = tur0(d, n); return t.length ? d.puan - t.slice(0, -1).reduce((a, x) => a + x[1], 0) : null; };
/** Biten son oyunun bitiren turundan önceki hali */
function bitenOyun(d: MacDurumu): OtoRef['oncekiOyun'] {
  const o = d.kazanan ? d.oyunlar.at(-1) : d.oyunlar.at(-2); if (!o?.kazanan) return null; const k: [number, number] = [d.puan, d.puan]; for (const [n, p] of o.turlar) k[n - 1] -= p; const son = o.turlar.at(-1)!; k[son[0] - 1] += son[1]; return { oyuncu: o.kazanan, kalan: k };
}
export function refYap(d: MacDurumu): OtoRef {
  const n = d.oyunlar.length, t = d.oyunlar.at(-1)?.turlar.length ?? 0;
  return { imza: `${n}.${t}.${d.kalan[1]}.${d.kalan[2]}.${d.skor[1]}.${d.skor[2]}.${d.sira}.${d.bekleyen ? 1 : 0}`, kalan: [d.kalan[1], d.kalan[2]], oyun: [d.skor[1], d.skor[2]], sira: d.sira, onceki: [oncekiKalan(d, 1), oncekiKalan(d, 2)], oncekiOyun: bitenOyun(d), bekleyen: !!d.bekleyen, bitti: !!d.kazanan };
}
const sonra = (kalan: number, p: number) => (turSonucu(kalan, p) === 'patladi' ? kalan : kalan - p);

/** Olay skora uyuyorsa yapılacaklar; zaten yazılmışsa 'zaten'; tutmuyorsa 'uymadi' (yazılmaz) */
export function karar(o: OtoOlayIcerik, d: MacDurumu): OtoIs[] | 'zaten' | 'uymadi' {
  if (o.t === 'tur') {
    const n = o.oyuncu, s = turSonucu(d.kalan[n], o.puan); if (!d.kazanan && !d.bekleyen && d.sira === n && (s === 'surer' || s === 'patladi') && sonra(d.kalan[n], o.puan) === o.kalan) return [{ t: 'atis', oyuncu: n, puan: o.puan, ...(o.oklar ? { oklar: o.oklar } : {}) }];
    return tur0(d, n).length && d.sira !== n && d.kalan[n] === o.kalan ? 'zaten' : 'uymadi';
  }
  if (o.t === 'oyun') {
    const n = o.oyuncu, az = enAzOk(o.puan), ok = az === 3 ? 3 : o.ok && o.ok >= az ? o.ok : 0;
    if (d.bekleyen) return d.bekleyen.oyuncu === n && d.bekleyen.puan === o.puan ? [{ t: 'bitti', oyuncu: n, ok }] : 'uymadi';
    if (!d.kazanan && d.sira === n && d.kalan[n] === o.puan && turSonucu(d.kalan[n], o.puan) === 'bitti') return [{ t: 'atis', oyuncu: n, puan: o.puan }, { t: 'bitti', oyuncu: n, ok }];
    const b = bitenOyun(d); return b?.oyuncu === n && b.kalan[n - 1] === o.puan && (d.kazanan || !d.oyunlar.at(-1)!.turlar.length) ? 'zaten' : 'uymadi';
  }
  if (o.t === 'duzelt') {
    const n = o.oyuncu, e = oncekiKalan(d, n); if (d.kazanan || d.bekleyen || e === null) return 'uymadi'; if (d.kalan[n] === o.kalan) return 'zaten'; const s = turSonucu(e, o.puan); return (s === 'surer' || s === 'patladi') && sonra(e, o.puan) === o.kalan ? [{ t: 'duzelt', oyuncu: n, puan: o.puan }] : 'uymadi';
  }
  if (o.t === 'geri') {
    const n = o.oyuncu, son = d.oyunlar.at(-1)?.turlar.at(-1); if (d.bekleyen) return d.bekleyen.oyuncu === n && d.bekleyen.puan === o.kalan ? [{ t: 'geri' }] : 'uymadi';
    if (son && !d.kazanan) { if (son[0] === n && oncekiKalan(d, n) === o.kalan) return [{ t: 'geri' }]; } else { const b = bitenOyun(d); if (b?.oyuncu === n && b.kalan[n - 1] === o.kalan) return [{ t: 'geri' }]; }
    return !d.kazanan && d.sira === n && d.kalan[n] === o.kalan ? 'zaten' : 'uymadi';
  }
  if (o.t === 'baslayan') return d.oyunlar.length === 1 && !d.oyunlar[0].turlar.length && !d.kazanan ? (d.sira === o.oyuncu ? 'zaten' : [{ t: 'baslayan', oyuncu: o.oyuncu }]) : 'uymadi';
  if (o.t === 'mac') return d.kazanan === o.oyuncu ? 'zaten' : 'uymadi';
  return 'zaten';
}
/** Önerilen turlar bugünkü skora uyuyorsa yapılacaklar */
export function oneriIsleri(l: OtoOneri[], d: MacDurumu): OtoIs[] | null {
  const y: OtoIs[] = [], k = [...d.kalan]; let n = d.sira; if (d.bekleyen || d.kazanan) return null;
  for (const o of l) { const s = turSonucu(k[n], o.puan); if (o.oyuncu !== n || s === 'gecersiz' || (s === 'bitti') !== !!o.bitti) return null; y.push({ t: 'atis', oyuncu: n, puan: o.puan }); if (s === 'bitti') { y.push({ t: 'bitti', oyuncu: n, ok: enAzOk(o.puan) === 3 ? 3 : 0 }); break; } k[n] = sonra(k[n], o.puan); n = digerNo(n); } return y;
}
/** Ekrandan alınan puan tur tur bilinmez: en çok bu kadarlık turlara bölünür. 100'ün altında kaldığı için kutlama, kart, rozet doğurmaz */
const PARCA = 60;
/** Süren leg'i ekrandaki skora getiren işler: oyun ilerideyse fazla turlar geri alınır, eksik puan turlara bölünüp yazılır. Olmuyorsa null */
export function ekranaGetir(d: MacDurumu, e: NonNullable<OtoSoru['ekran']>): OtoIs[] | null {
  if (d.bekleyen || d.kazanan || !d.basladi || e.kalan.some((x) => x < 2 || x > BASLANGIC_PUANI)) return null; const y: OtoIs[] = [], t = [...d.oyunlar.at(-1)!.turlar], k = [...d.kalan], K = [0, ...e.kalan]; let s = d.sira;
  while (k[1] < K[1] || k[2] < K[2]) { const x = t.pop(); if (!x || d.cevir.some((q) => q[0] === d.oyunlar.length - 1)) return null; k[x[0]] += x[1]; s = x[0]; y.push({ t: 'geri' }); }
  const o = digerNo(s), fazla = e.sira === s ? 0 : 1, D = k.map((x, i) => x - K[i]), n = Math.max(Math.ceil(D[s] / PARCA) - fazla, Math.ceil(D[o] / PARCA), 0), pay = (p: No, kac: number, i: number) => Math.floor(D[p] / kac) + (i < D[p] % kac ? 1 : 0);
  for (let i = 0; i < n + fazla; i++) { y.push({ t: 'atis', oyuncu: s, puan: pay(s, n + fazla, i) }); if (i < n) y.push({ t: 'atis', oyuncu: o, puan: pay(o, n, i) }); } return y;
}
/** Ekranda biten, burada hiç yazılmamış leg: kazananı bellidir, turları bilinmez, düz turlarla kapatılır. Seti bitirecekse null (o leg tuşla girilir; bitir: oyuncular onayladı) */
export function eksikLeg(d: MacDurumu, kazanan: No, bitir = false): OtoIs[] | null {
  if (d.bekleyen || d.kazanan || !d.basladi || (!bitir && d.skor[kazanan] + 1 >= MAC_HEDEF)) return null; const y: OtoIs[] = [], k = [...d.kalan];
  for (let n = d.sira; ; n = digerNo(n)) { const x = k[n], biter = n === kazanan && x <= PARCA, puan = n !== kazanan ? (x > 120 ? 45 : 0) : biter ? x : x > 100 ? PARCA : x - 40; y.push({ t: 'atis', oyuncu: n, puan }); if (biter) return [...y, { t: 'bitti', oyuncu: n, ok: 0 }]; k[n] -= puan; }
}
/** ok 0: kaçıncı ok olduğu bilinmiyor → üçüncü sayılır, leg yaklaşık işaretlenir */
export const legBitti = (oyuncu: No, ok: 0 | 1 | 2 | 3, zaman: number): MacOlayi => ({ tur: 'oyun-bitti', zaman, oyuncu, ok: ok || 3, ...(ok ? {} : { yak: true as const }) });
/** İşleri yalnız bu cihazdaki maça uygular (ortak maçta aynı işler CanliIs olarak gider) */
export function yereleUygula(l: readonly MacOlayi[], isler: readonly OtoIs[], zaman: number): MacOlayi[] {
  let y = [...l];
  for (const i of isler) {
    if (i.t === 'atis') y.push({ tur: 'atis', zaman, oyuncu: i.oyuncu, puan: i.puan, ...(i.oklar ? { oklar: i.oklar } : {}) }, ...(i.x ? [{ tur: 'ozel' as const, zaman, x: i.x }] : []));
    else if (i.t === 'bitti') y.push(legBitti(i.oyuncu, i.ok, zaman)); else if (i.t === 'geri') y.push({ tur: 'duzeltme', zaman });
    else if (i.t === 'sira') { const d = macHesapla(y); if (d.sira !== i.oyuncu && !d.bekleyen && !d.kazanan) { if (d.oyunlar.length === 1 && !d.oyunlar[0].turlar.length) y = yereleUygula(y.filter((o) => o.tur !== 'sira'), [{ t: 'baslayan', oyuncu: i.oyuncu }], zaman); else y.push({ tur: 'sira', zaman }); } }
    else if (i.t === 'baslayan') y = y.map((o) => (o.tur === 'mac-basladi' ? { ...o, baslayan: i.oyuncu } : o));
    else { const e = etkinOlaylar(y); let k = e.length - 1; while (k > 0 && !(e[k].tur === 'atis' && (e[k] as { oyuncu: No }).oyuncu === i.oyuncu)) k--; if (k > 0) y = [...e.slice(0, k), { tur: 'atis', zaman, oyuncu: i.oyuncu, puan: i.puan }, ...e.slice(k + 1)]; }
  }
  return y;
}

/** calisiyor: puanları kaynak yazar · koptu: tuşla giriş açık, dönerse sürer · kapali: başlamadı ya da kapatıldı */
export type OtoHal = 'kapali' | 'seciliyor' | 'calisiyor' | 'koptu';
export class OtoOturum {
  hal: OtoHal = 'kapali'; neden = ''; soru: OtoSoru | null = null; /** kullanıcı tuşla girmeye geçti */ elle = false; /** süren turun okları (yalnız gösterim) */ canli: { oyuncu: No; tur: number; oklar: (string | null)[]; /** ekrandan okurken bilinmez */ yerler?: undefined } | null = null;
  private sonNo = 0; private birak: (() => void) | null = null; private imza = '';
  constructor(private a: { kaynak: OtoKaynak; oku: () => MacDurumu; uygula: (l: OtoIs[]) => void; degisti: () => void; /** kaynağın yazıp yazmadığı değişti (ortak maçta öbür panele söylenir) */ yaziyor?: (v: boolean) => void }) {}
  /** Puanları şu an kaynak mı yazıyor */
  get yazar() { return this.hal === 'calisiyor' && !this.elle; }
  basla() { this.birak ??= this.a.kaynak.dinle((o) => this.olay(o)); this.hal = 'seciliyor'; this.neden = ''; this.soru = null; const r = refYap(this.a.oku()); this.imza = r.imza; this.a.kaynak.ac(r); this.a.degisti(); }
  kapat() { this.birak?.(); this.birak = null; const y = this.yazar; this.hal = 'kapali'; this.soru = null; this.canli = null; this.a.kaynak.kapat(); if (y) this.a.yaziyor?.(false); this.a.degisti(); }
  /** Oyunun skoru değişti (kaynaktan ya da tuştan) */
  skor() { const d = this.a.oku(), r = refYap(d); if (r.imza === this.imza || this.hal === 'kapali') return; this.imza = r.imza; this.canli = null; if (this.soru) { this.soru = null; this.a.degisti(); } this.a.kaynak.ref(r, false); if (d.kazanan) this.kapat(); }
  /** Tek dokunuşla tuşla giriş */
  tusla() { if (this.elle) return; const y = this.yazar; this.elle = true; this.soru = null; this.canli = null; if (y) this.a.yaziyor?.(false); this.a.degisti(); }
  /** Okumaya dön: kaynak çalışıyorsa skor baştan karşılaştırılır, kapandıysa yeniden açılır */
  don() { this.elle = false; if (this.hal === 'calisiyor') { this.a.yaziyor?.(true); this.yeniden(); this.a.degisti(); } else if (this.hal !== 'seciliyor') this.basla(); }
  ayarla() { if (this.a.kaynak.ayar && (this.hal === 'calisiyor' || this.neden === 'okunmuyor' || this.neden === 'kucuk')) this.a.kaynak.ayar(); else this.basla(); }
  private yeniden() { const r = refYap(this.a.oku()); this.imza = r.imza; this.a.kaynak.ref(r, true); }
  /** Sorudaki öneri doğru: yazılır */
  evet() { const s = this.soru, l = s?.oneri ? oneriIsleri(s.oneri, this.a.oku()) : null; this.soru = null; if (l) this.a.uygula(l); this.a.degisti(); this.yeniden(); }
  /** Leg sayısı ekranda başka ama oynanan leg aynı: okuma sürer */
  legEvet() { this.soru = null; this.a.kaynak.leg?.(); this.a.degisti(); }
  /** Ekranda ne yazıyorsa oyun ona getirilir. Leg sayısı başkaysa buradaki kalır, fark öğrenilir */
  ekraniAl() { const s = this.soru, l = s?.ekran ? ekranaGetir(this.a.oku(), s.ekran) : null; if (!l) return; this.soru = null; this.canli = null; if (s!.eksik) this.a.kaynak.leg?.(); if (l.length) this.a.uygula(l); this.a.degisti(); this.yeniden(); }
  /** Ekranda görünen, burada olmayan leg'i bu oyuncu aldı; başka eksik leg kalmadıysa süren leg de ekrana getirilir */
  legAldi(n: No) { const s = this.soru, l = eksikLeg(this.a.oku(), n); if (!s || !l) return; this.soru = null; this.canli = null; this.a.uygula(l); const e = s.eksik; if (s.ekran && e && e[n - 1] === 1 && !e[2 - n]) { const y = ekranaGetir(this.a.oku(), s.ekran); if (y?.length) this.a.uygula(y); } this.a.degisti(); this.yeniden(); }
  /** Ekrandaki sıra doğru: puanlar yerinde kalır, yalnız sıra döner */
  siraEvet() { const s = this.soru?.sira; this.soru = null; if (s) this.a.uygula([{ t: 'sira', oyuncu: s }]); this.a.degisti(); }
  /** Oyundaki sıra doğru: skor değişene kadar bir daha sorulmaz */
  siraKalsin() { this.sus = this.imza; this.soru = null; this.a.degisti(); }
  private sus = '';
  olay(o: OtoOlay) {
    if (o.no <= this.sonNo || this.hal === 'kapali') return; this.sonNo = o.no;
    if (o.t === 'koptu') { const y = this.yazar; this.hal = o.neden === 'vazgecti' && this.hal === 'seciliyor' ? 'kapali' : 'koptu'; this.neden = o.neden; this.soru = null; this.canli = null; if (y || o.neden === 'vazgecti') this.a.yaziyor?.(false); this.a.degisti(); if (this.hal === 'kapali') { this.birak?.(); this.birak = null; } return; }
    if (o.t === 'dondu') { const ilk = !this.yazar; this.hal = 'calisiyor'; this.neden = ''; if (ilk && !this.elle) this.a.yaziyor?.(true); this.a.degisti(); return; }
    if (this.elle) return;
    if (o.t === 'soru') { if (o.soru?.sira && this.sus === this.imza) return; this.soru = o.soru; this.a.degisti(); return; }
    if (o.t === 'ok') { this.canli = { oyuncu: o.oyuncu, tur: o.tur, oklar: o.oklar }; this.a.degisti(); return; }
    const k = karar(o, this.a.oku()); if (Array.isArray(k)) { this.soru = null; this.canli = null; this.a.uygula(k); this.a.degisti(); } else if (k === 'uymadi') this.yeniden(); // yazılmaz; kaynak skoru baştan karşılaştırır, gerekirse sorar
  }
}

/**
 * Bizim uydurduğumuz sahte otomatik kaynak (yalnız deneme sürümü ve sınamalar). Kendi maçını oynar; arada bilerek zorluk çıkarır:
 * sonradan düzeltilen ok, patlayan tur, aynı olayın iki kez gelmesi, maç ortasında kopma.
 */
export function sahteKaynak(a: { rnd?: () => number; hiz?: () => number; kur?: (f: () => void, ms: number) => unknown; /** kaynağın kendi skoru (sınama buna bakar) */ gor?: (l: MacOlayi[]) => void } = {}): OtoKaynak {
  const rnd = a.rnd ?? Math.random, kur = a.kur ?? ((f: () => void, ms: number) => setTimeout(f, ms / (a.hiz?.() ?? 1))), beceri = [0, 0.4, 0.4]; let dinleyen: ((o: OtoOlay) => void) | null = null, no = 0, acik = 0, l: MacOlayi[] = [], sayac = 0;
  const yay = (o: OtoOlayIcerik, iki = false) => { const x = { ...o, no: ++no } as OtoOlay; dinleyen?.(x); if (iki) { dinleyen?.(x); dinleyen?.({ ...x, no: ++no }); } }, koy = (...o: MacOlayi[]) => { l = [...l, ...o]; a.gor?.(l); return macHesapla(l); };
  const at = (ben: number) => {
    if (ben !== acik) return; const d = macHesapla(l); if (d.kazanan) return; const p = d.sira, k = d.kalan[p], n = ++sayac, z = Date.now(), son = (ms: number) => kur(() => at(ben), ms);
    if (n % 23 === 0) { yay({ t: 'koptu', neden: 'okunmuyor' }); kur(() => { if (ben === acik) { yay({ t: 'dondu' }); son(900); } }, 5000); return; } // maç ortasında kopar, döner
    if (n % 11 === 0 && k <= 180 && k > 2) { const top = [...Array(178).keys()].map((i) => 180 - i).find((t) => turSonucu(k, t) === 'patladi'); if (top) { const s = koy({ tur: 'atis', zaman: z, oyuncu: p, puan: top }); yay({ t: 'tur', oyuncu: p, puan: top, kalan: s.kalan[p] }); son(2300); return; } } // patlar
    const t = simTur(k, beceri[p], rnd), s = koy({ tur: 'atis', zaman: z, oyuncu: p, puan: t.puan, oklar: t.oklar });
    t.oklar.forEach((_, i) => kur(() => { if (ben === acik) yay({ t: 'ok', oyuncu: p, tur: 0, ok: i + 1, oklar: t.oklar.slice(0, i + 1), kalan: k }); }, i * 350));
    kur(() => {
      if (ben !== acik) return; if (t.ok) { koy({ tur: 'oyun-bitti', zaman: z, oyuncu: p, ok: t.ok }); yay({ t: 'oyun', oyuncu: p, puan: t.puan, ok: t.ok }, n % 2 === 0); son(4200); return; }
      yay({ t: 'tur', oyuncu: p, puan: t.puan, kalan: s.kalan[p], oklar: t.oklar }, n % 5 === 0); // her beşincisi iki kez gelir
      const y = t.puan >= 20 ? t.puan - 19 : t.puan + 1; if (n % 7 === 0 && turSonucu(k, y) === 'surer') { kur(() => { if (ben !== acik) return; l = yereleUygula(l, [{ t: 'duzelt', oyuncu: p, puan: y }], z); a.gor?.(l); yay({ t: 'duzelt', oyuncu: p, puan: y, kalan: k - y }); son(1800); }, 900); return; } // sonradan düzeltilir
      son(1500);
    }, 1200);
  };
  return {
    dinle: (f) => { dinleyen = f; return () => { dinleyen = null; }; },
    ac: (r) => { const ben = ++acik; l = [{ tur: 'mac-basladi', zaman: Date.now(), oyuncular: ['1', '2'], baslayan: ((r.oyun[0] + r.oyun[1]) % 2 ? digerNo(r.sira) : r.sira) as OtoNo, puan: 501 }]; if (r.kalan[0] !== 501 || r.kalan[1] !== 501 || r.oyun[0] + r.oyun[1]) { yay({ t: 'koptu', neden: 'vazgecti' }); return; } kur(() => { if (ben === acik) { yay({ t: 'dondu' }); at(ben); } }, 700); },
    ref: () => {}, kapat: () => { acik++; },
  };
}

/** Kurallar (3. sürüm): evler, satın alma, sahiplik, gece kirası, maç başı (Büyük Maç, özel leg, otel düellosu), özel atışlar, eski sonuçlar, simge yapılar. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dokumUret } from './dokum-uret';
import type { Dokum, MacBasi, Teklif } from '../src/ortak/istanbul/dokum';
import { KOMSU, binaKirasi, ORANLAR, SEMTLER, SIMGELER, alinabilir, bigFishSemtleri, bosOtel, cogunluk, hamleDene, hesapla, kiraToplami, macBasligi, otelFiyati, otelSayisi, rakip, semtKirasi, yapiToplami, type Durum, type Girdi, type Hamle, type HamleTur, type KuralMac, type Oranlar, type Taraf } from '../src/ortak/istanbul/kurallar';

const EF = 'cihangir', EV = 'moda', T: Taraf[] = ['ferhat', 'volkan'], S = (id: string) => SEMTLER.find((s) => s.id === id)!;
const kartsiz: Oranlar = { ...ORANLAR, sansKartlari: { ...ORANLAR.sansKartlari, acik: false } }, zengin = { ...kartsiz, baslangicBakiyesi: 1_000_000 };
const TEMEL = Date.parse('2027-01-02T09:00:00Z'), iso = (dk: number) => new Date(TEMEL + dk * 60_000).toISOString();
let toh = 5; const r = (n: number) => { toh = (toh * 48271) % 2147483647; return toh % n; };
const sirala = (k: 1 | 2, kay: number) => { const l: number[] = []; let a = 4, b = kay; while (a + b) { if (b && (l.length % 2 || !a)) { l.push(3 - k); b--; } else { l.push(k); a--; } } return [...l, k]; };
class Oyun {
  g: Girdi = { maclar: [], seriler: [], hamleler: [], olaylar: [] }; dk = 0; no = 0;
  constructor(public oran: Oranlar = kartsiz, evler = true) { if (evler) this.h('ev-sec', 'ferhat', { semt: EF, konan: EV }); }
  h(tur: HamleTur, kim: Taraf, ek: Partial<Hamle> = {}) { const h: Hamle = { id: ++this.no, tur, kim, zaman: iso(this.dk), ...ek }; this.dk++; this.g.hamleler.push(h); return h.id; }
  al(kim: Taraf, semt: string, n = 1) { return this.h('al', kim, { semt, hedef: String(n) }); }
  mac(kim: Taraf, kay = 4, ek: { oyunlar?: number[]; m?: MacBasi; dokum?: (d: Dokum) => void; seri?: string; dk?: number } = {}) {
    if (ek.dk !== undefined) this.dk = ek.dk; const b = this.dk, k = kim === 'ferhat' ? 1 : 2, oyunlar = ek.oyunlar ?? sirala(k, kay), id = `m${this.g.maclar.length + 1}`; this.dk += 20;
    if (ek.m || ek.dokum) { const veri = dokumUret(oyunlar, r, { ucuz: true, ...(ek.m ? { m: ek.m } : {}) }); ek.dokum?.(veri); this.h('dokum', kim, { baslangic: iso(b), veri }); }
    this.g.maclar.push({ id, seriId: ek.seri ?? null, oyuncu1: 'Ferhat', oyuncu2: 'Volkan', skor1: k === 1 ? 5 : kay, skor2: k === 1 ? kay : 5, kazanan: k === 1 ? 'Ferhat' : 'Volkan', baslangic: iso(b), bitis: iso(b + 20), silindi: false, oyunlar }); this.dk += 10; return id;
  }
  d(simdi?: number, canli?: string): Durum { return hesapla({ ...this.g, simdi, canli }, SEMTLER, SIMGELER, this.oran); }
  neden(id: number) { return this.d().reddedilen.find((x) => x.id === id)?.neden ?? null; }
  dene(h: Partial<Hamle> & { tur: HamleTur; kim: Taraf }) { return hamleDene(this.g, { zaman: iso(this.dk), ...h }, SEMTLER, SIMGELER, this.oran); }
  /** Başlangıcı aranan özellikte olan ilk dakika */
  ara(f: (b: ReturnType<typeof macBasligi>) => boolean) { const d = this.d(); for (let i = 0; i < 600; i++) if (f(macBasligi(d, iso(this.dk + i), SEMTLER, SIMGELER, this.oran))) { this.dk += i; return macBasligi(d, iso(this.dk), SEMTLER, SIMGELER, this.oran); } throw new Error('bulunamadı'); }
}
const bul = <K extends Durum['olaylar'][number]['tur']>(d: Durum, tur: K) => d.olaylar.filter((o): o is Extract<Durum['olaylar'][number], { tur: K }> => o.tur === tur);
const komsu = (id: string, f: (s: (typeof SEMTLER)[number]) => boolean = () => true) => KOMSU[id].map(S).find((s) => f(s) && s.id !== EF && s.id !== EV)!;

// —— evler
test('iki ev: her biri çoğunluğu alır, semt onların olur; ilk setten sonra değişmez', () => {
  const o = new Oyun(); let d = o.d(); assert.deepEqual(d.reddedilen, []); assert.deepEqual(d.evler, { ferhat: EF, volkan: EV }); for (const [t, e] of [['ferhat', EF], ['volkan', EV]] as [Taraf, string][]) { assert.equal(d.semtler[e][t], cogunluk(S(e))); assert.equal(d.semtler[e].sahip, t); }
  assert.equal(o.dene({ tur: 'ev-sec', kim: 'ferhat', semt: 'galata', konan: 'galata' }), 'ev-ayni'); assert.equal(o.dene({ tur: 'ev-sec', kim: 'ferhat', semt: 'yok' }), 'semt-yok'); assert.equal(o.dene({ tur: 'ev-sec', kim: 'volkan', semt: 'galata' }), 'senin-degil', 'Ferhat kendi evini seçtiyse Volkan değiştiremez');
  assert.equal(o.dene({ tur: 'ev-sec', kim: 'volkan', konan: 'bebek' }), null, 'Volkan kendi evini düzeltebilir'); o.h('ev-sec', 'volkan', { konan: 'bebek' }); d = o.d(); assert.equal(d.semtler[EV].volkan, 0); assert.equal(d.semtler.bebek.sahip, 'volkan'); assert.equal(o.dene({ tur: 'ev-sec', kim: 'ferhat', konan: EV }), 'senin-degil');
  o.mac('ferhat'); assert.equal(o.dene({ tur: 'ev-sec', kim: 'ferhat', semt: 'galata' }), 'ev-kilitli');
});
test('evler seçilmeden satın alma yok; alımdan sonra ev değişmez', () => { const o = new Oyun(zengin, false); assert.equal(o.dene({ tur: 'al', kim: 'ferhat', semt: EF, hedef: '1' }), 'ev-yok'); o.h('ev-sec', 'ferhat', { semt: EF, konan: EV }); o.al('ferhat', EF); assert.equal(o.dene({ tur: 'ev-sec', kim: 'ferhat', semt: 'galata' }), 'ev-alim-var'); });

// —— satın alma
test('set kazanınca akçe gelir; tutar farka göre', () => { for (let k = 0; k < 5; k++) { const o = new Oyun(); o.mac('volkan', k); assert.deepEqual(o.d().bakiye, { ferhat: 0, volkan: ORANLAR.setAkce[(5 - k) as 1] }); } });
test('yalnız kendi semtlerinden ve komşularından alınır; para, boş otel ve rakibin evi sınırı', () => {
  const o = new Oyun(zengin), k = komsu(EF), uzak = SEMTLER.find((s) => s.ilce === 'Şile')!; assert.equal(o.dene({ tur: 'al', kim: 'ferhat', semt: uzak.id, hedef: '1' }), 'uzak'); assert.equal(o.dene({ tur: 'al', kim: 'ferhat', semt: EV, hedef: '1' }), 'ev-semti'); assert.equal(o.dene({ tur: 'al', kim: 'ferhat', semt: k.id, hedef: '13' }), 'otel-kalmadi'); for (const h of ['0', '-1', 'x', '1.5', null]) assert.equal(o.dene({ tur: 'al', kim: 'ferhat', semt: k.id, hedef: h }), 'gecersiz');
  o.al('ferhat', k.id, 2); const d = o.d(); assert.equal(d.semtler[k.id].ferhat, 2); assert.equal(d.bakiye.ferhat, 1_000_000 - 2 * otelFiyati(k)); const iki = KOMSU[k.id].find((x) => !KOMSU[EF].includes(x) && x !== EF && x !== EV)!; assert.equal(o.dene({ tur: 'al', kim: 'ferhat', semt: iki, hedef: '1' }), null, 'alınca çevresi açılır');
  const f = new Oyun(); assert.equal(f.dene({ tur: 'al', kim: 'ferhat', semt: k.id, hedef: '1' }), 'para-yetmiyor');
});
test('semt, otellerin yarısından fazlası kimdeyse onundur; yarı yarıya sahipsizdir', () => {
  const o = new Oyun(zengin); const s = S('karakoy'), n = otelSayisi(s);
  o.h('ev-sec', 'volkan', { konan: 'galata' }); o.al('ferhat', 'tophane'); o.al('ferhat', 'karakoy', n / 2); o.al('volkan', 'karakoy', n / 2); const d = o.d(); assert.deepEqual(d.reddedilen, []);
  assert.deepEqual([d.semtler.karakoy.ferhat, d.semtler.karakoy.volkan, d.semtler.karakoy.sahip, bosOtel(d, s)], [n / 2, n / 2, null, 0]);
});
test('sahibine kira bir buçuk kattır', () => { const o = new Oyun(zengin), k = komsu(EF), c = cogunluk(k); o.al('ferhat', k.id, c - 1); assert.equal(semtKirasi(o.d(), k, 'ferhat'), binaKirasi(k, 'ferhat', c - 1)); o.al('ferhat', k.id); const d = o.d(); assert.equal(d.semtler[k.id].sahip, 'ferhat'); assert.equal(semtKirasi(d, k, 'ferhat'), Math.floor(binaKirasi(k, 'ferhat', c) * 1.5)); assert.deepEqual(bul(d, 'al').at(-1)!.s, [[k.id, 'ferhat', null]]); });
test('geri alma: 10 dakika içinde, araya set girmeden, yalnız alan', () => {
  const o = new Oyun(zengin), k = komsu(EF), a = o.al('ferhat', k.id, 3); assert.equal(o.dene({ tur: 'al-geri', kim: 'volkan', hedef: String(a) }), 'alim-yok'); assert.equal(o.dene({ tur: 'al-geri', kim: 'ferhat', hedef: String(a) }), null); const b = structuredClone(o.g); o.h('al-geri', 'ferhat', { hedef: String(a) }); const d = o.d(); assert.equal(d.bakiye.ferhat, 1_000_000); assert.equal(d.semtler[k.id].ferhat, 0); assert.equal(o.dene({ tur: 'al-geri', kim: 'ferhat', hedef: String(a) }), 'alim-yok');
  o.g = b; o.dk = 13; assert.equal(o.dene({ tur: 'al-geri', kim: 'ferhat', hedef: String(a) }), 'gec'); o.dk = 2; o.g.maclar.push({ id: 'x', seriId: null, oyuncu1: 'Ferhat', oyuncu2: 'Volkan', skor1: 5, skor2: 0, kazanan: 'Ferhat', baslangic: iso(2), bitis: iso(3), silindi: false }); o.dk = 5; assert.equal(o.dene({ tur: 'al-geri', kim: 'ferhat', hedef: String(a) }), 'gec');
});
test('canlı set sürerken satın alma kapalıdır; bırakılınca ya da 6 saat sonra açılır', () => { const o = new Oyun(zengin), al = { tur: 'al' as const, kim: 'ferhat' as Taraf, semt: EF, hedef: '1' }; const b = iso(o.dk); o.h('ilk-oyun', 'volkan', { baslangic: b }); assert.equal(o.dene(al), 'mac-basladi'); o.h('mac-birakildi', 'volkan', { baslangic: b }); assert.equal(o.dene(al), null); o.h('ilk-oyun', 'volkan', { baslangic: iso(o.dk) }); o.dk += 361; assert.equal(o.dene(al), null); });
test('çevresi kapanan taraf en yakın boş semtten alabilir', () => { const d = new Oyun(zengin).d(); for (const id of [EF, ...KOMSU[EF]]) { const s = S(id); d.semtler[id] = { sahip: id === EF ? 'ferhat' : 'volkan', ferhat: id === EF ? otelSayisi(s) : 0, volkan: id === EF ? 0 : otelSayisi(s) }; } const l = alinabilir(d, 'ferhat'); assert.ok(l.length); assert.ok(l.every((x) => !KOMSU[EF].includes(x))); });
test('eski sürümün hamleleri haritaya işlemez ve yenisi yazılamaz', () => { const o = new Oyun(); const m = o.mac('ferhat', 0); const bos = JSON.stringify(o.d().semtler); o.h('semt', 'ferhat', { hedef: m, semt: 'galata' }); o.h('duello', 'volkan', { semt: EF, konan: EV }); const d = o.d(); assert.equal(JSON.stringify(d.semtler), bos); assert.deepEqual(d.reddedilen, []); assert.equal(o.dene({ tur: 'semt', kim: 'ferhat', hedef: m, semt: 'galata' }), 'eski-tur'); });

// —— gece
const GECE = Date.parse('2027-01-02T21:00:00Z');
test('kira İstanbul gece yarısında kasaya girer; yapı geliri ayrı ve sınırlıdır', () => {
  const o = new Oyun(); assert.equal(bul(o.d(GECE - 1), 'kira').length, 0); let d = o.d(GECE); const k = bul(d, 'kira')[0]; assert.equal(k.gun, '2027-01-03'); assert.equal(d.bakiye.ferhat, k.otel.ferhat); assert.equal(k.otel.ferhat, kiraToplami(d, 'ferhat')); assert.equal(bul(o.d(GECE + 3 * 86_400_000), 'kira').length, 4);
  const yapi = SIMGELER.filter((s) => s.tur !== 'ibadet'); assert.equal(yapiToplami({ simgeler: Object.fromEntries(yapi.map((s) => [s.id, 'ferhat'])) }, 'ferhat'), ORANLAR.yapiGunluk); assert.equal(yapiToplami({ simgeler: Object.fromEntries(SIMGELER.filter((s) => s.tur === 'ibadet').map((s) => [s.id, 'ferhat'])) }, 'ferhat'), 0);
  assert.ok(yapi.length >= 20 && yapi.length <= 25, String(yapi.length)); d = o.d(); assert.equal(d.bakiye.ferhat, 0);
});
test('ay sonu en değerli şehir başkan olur ve rakibin gecelik gelirinden onda bir alır', () => {
  const o = new Oyun(zengin); o.al('ferhat', EF, 2); o.mac('ferhat', 4); const AY = Date.parse('2027-01-31T21:00:00Z'), d = o.d(AY); assert.equal(d.baskan, 'ferhat'); assert.equal(bul(d, 'baskan')[0].ay, '2027-02'); const v = bul(o.d(AY + 86_400_000), 'kira').at(-1)!; assert.deepEqual(v.vergi, { kim: 'ferhat', tutar: Math.floor((v.otel.volkan + v.yapi.volkan) / 10) }); assert.equal(o.d(AY - 1).baskan, null);
});

// —— maç başı
test('duyurular başlangıç anından bulunur: aynı an aynı sonuç, yaklaşık dörtte bir Büyük Maç, art arda olmaz', () => {
  const o = new Oyun(), d = o.d(); let n = 0, art = 0, onceki = false; const legler = new Set<number>(); for (let i = 0; i < 3000; i++) { const b = macBasligi({ ...d, sonBuyuk: onceki }, iso(i * 7)); assert.deepEqual(b, macBasligi({ ...d, sonBuyuk: onceki }, iso(i * 7))); if (b.buyuk) { n++; if (onceki) art++; assert.notEqual(SIMGELER.find((s) => s.id === b.buyuk)!.tur, 'ibadet'); } onceki = !!b.buyuk; if (b.ozel) legler.add(b.ozel.leg); }
  assert.equal(art, 0); assert.ok(n / 3000 > 0.21 && n / 3000 < 0.29, String(n / 3000)); assert.deepEqual([...legler].sort(), [1, 2, 3, 4], 'ilk leg hiç özel olmaz');
});
test('Büyük Maç: kabul edilirse yapı kazananın, akçe de gelir; cevap yoksa normal set', () => {
  for (const kabul of [true, false]) { const o = new Oyun(), b = o.ara((x) => !!x.buyuk); assert.equal(o.d(undefined, iso(o.dk)).bas!.buyuk, b.buyuk, 'canlı ekran aynı duyuruyu görür'); o.mac('volkan', 2, { m: kabul ? { y: b.buyuk! } : {} }); const d = o.d(); assert.equal(d.simgeler[b.buyuk!], kabul ? 'volkan' : undefined); assert.equal(bul(d, 'mac')[0].akce, ORANLAR.setAkce[3]); assert.equal(d.sonBuyuk, true); }
  const o = new Oyun(), b = o.ara((x) => !!x.buyuk), baska = SIMGELER.find((s) => s.tur !== 'ibadet' && s.id !== b.buyuk)!.id; o.mac('volkan', 2, { m: { y: baska } }); assert.deepEqual(o.d().simgeler, {}, 'çıkmayan yapı yazılamaz');
});
test('el değiştiren yapı 5 set dinlenir; sahibi savunabilir', () => {
  const o = new Oyun(), b = o.ara((x) => !!x.buyuk); o.mac('volkan', 2, { m: { y: b.buyuk! } }); for (let i = 0; i < 4; i++) o.mac('volkan', 4, { m: {} }); const d = o.d(); d.sonBuyuk = false; for (let i = 0; i < 4000; i++) assert.notEqual(macBasligi(d, iso(i * 3)).buyuk, b.buyuk); d.sayilanMac++; let c = 0; for (let i = 0; i < 4000; i++) if (macBasligi(d, iso(i * 3)).buyuk === b.buyuk) c++; assert.ok(c > 0);
  while (true) { const x = o.ara((q) => !!q.buyuk); if (x.buyuk === b.buyuk) { o.mac('volkan', 4, { m: { y: b.buyuk! } }); break; } o.mac('ferhat', 4, { m: {} }); o.mac('ferhat', 4, { m: {} }); o.dk += 13; } const e = o.d(), k = bul(e, 'buyuk-mac').at(-1)!; assert.equal(k.onceki, 'volkan'); assert.equal(e.simgeler[b.buyuk!], 'volkan');
});
/** İki tarafın da oteli olan bir harita */
const sinirli = () => { const o = new Oyun(zengin); o.h('ev-sec', 'volkan', { konan: 'galata' }); o.al('ferhat', 'tophane', 2); o.al('ferhat', 'cukurcuma', 2); o.al('volkan', 'karakoy', 3); o.al('volkan', 'tophane', 2); const d = o.d(); assert.deepEqual(d.reddedilen, []); return o; };
const legSira = (leg: number, k: 1 | 2) => { const l = [1, 2, 1, 2, 1, 2, 1, 2]; if (l[leg] !== k) l.forEach((x, i) => { l[i] = 3 - x; }); return [...l, k]; };
test('özel leg: bedava iki otel leg’i alana; sınırda birer otel ortada, itiraz edilirse bedava ödüle döner', () => {
  let o = new Oyun(); let b = o.ara((x) => x.ozel?.tur === 'bos'), oz = b.ozel!; o.mac('ferhat', 4, { oyunlar: legSira(oz.leg, 1), m: {} }); let d = o.d(), x = bul(d, 'ozel-leg')[0]; assert.deepEqual([x.kazanan, x.ne, x.semt, x.adet, x.oyun], ['ferhat', 'bos', oz.semt, 2, oz.leg + 1]); assert.equal(d.semtler[oz.semt!].volkan, 0);
  for (const itiraz of [false, true]) { o = sinirli(); b = o.ara((q) => q.ozel?.tur === 'sinir' && !!q.ozel.semt); oz = b.ozel!; const once = o.d(); o.mac('volkan', 4, { oyunlar: legSira(oz.leg, 2), m: itiraz ? { i: 1 } : {} }); d = o.d(); x = bul(d, 'ozel-leg')[0]; assert.deepEqual([x.kazanan, x.ne, x.semt, x.adet], itiraz ? ['volkan', 'bos', oz.semt, 2] : ['volkan', 'sinir', oz.a, 1]); if (!itiraz) assert.equal(d.semtler[oz.a!].ferhat, once.semtler[oz.a!].ferhat - 1); }
});
const teklifle = (t: Teklif[], kazanan: 1 | 2, hazir: (o: Oyun) => void = () => {}) => { const o = sinirli(); hazir(o); const once = o.d(); o.ara((q) => q.ozel?.leg === 4 && q.ozel.tur === 'bos' && !q.buyuk); o.mac(kazanan === 1 ? 'ferhat' : 'volkan', 4, { oyunlar: legSira(1, kazanan), m: { t } }); return { o, once, d: o.d() }; };
test('otel düellosu: kazanırsa istediği otel, kaybederse karşılık verir; akçeyle de olur', () => {
  let { once, d } = teklifle([{ k: 'ferhat', o: 1, a: 'karakoy', b: 'cukurcuma' }], 1); assert.equal(d.semtler.karakoy.volkan, once.semtler.karakoy.volkan - 1); assert.equal(d.semtler.karakoy.ferhat, 1); assert.equal(d.semtler.cukurcuma.ferhat, once.semtler.cukurcuma.ferhat);
  ({ once, d } = teklifle([{ k: 'ferhat', o: 1, a: 'karakoy', b: 'cukurcuma' }], 2)); assert.equal(d.semtler.cukurcuma.volkan, 1); assert.equal(d.semtler.karakoy.volkan, once.semtler.karakoy.volkan);
  ({ once, d } = teklifle([{ k: 'ferhat', o: 1, a: 'karakoy', b: null }], 2)); assert.deepEqual([bul(d, 'otel-duello')[0].semt, bul(d, 'otel-duello')[0].akce], [null, otelFiyati(S('karakoy'))]); assert.equal(d.bakiye.volkan, once.bakiye.volkan + otelFiyati(S('karakoy')) + ORANLAR.setAkce[1]);
  for (const t of [{ k: 'ferhat', o: 1, a: EF, b: null }, { k: 'ferhat', o: 1, a: 'bebek', b: null }, { k: 'ferhat', o: 4, a: 'karakoy', b: null }, { k: 'volkan', o: 1, a: 'cukurcuma', b: 'bebek' }] as Teklif[]) assert.equal(bul(teklifle([t], 1).d, 'otel-duello').length, 0, JSON.stringify(t));
});
test('itiraz: üst üste ikinci teklife edilemez; kart hakkı düelloyu düşürür', () => {
  const t = (r2?: 1 | 2): Teklif => ({ k: 'ferhat', o: 1, a: 'karakoy', b: 'cukurcuma', ...(r2 ? { r: r2 } : {}) }); let { o, d } = teklifle([t(1)], 1); assert.equal(bul(d, 'otel-duello').length, 0); assert.equal(d.itirazli.ferhat, true); o.ara((q) => q.ozel?.leg === 4 && q.ozel.tur === 'bos' && !q.buyuk); o.mac('ferhat', 4, { oyunlar: legSira(1, 1), m: { t: [t(1)] } }); d = o.d(); assert.equal(bul(d, 'otel-duello').length, 1, 'ikinci itiraz sayılmaz'); assert.equal(d.itirazli.ferhat, false);
  assert.equal(bul(teklifle([t(2)], 1).d, 'duello-red').length, 0, 'hak yoksa reddedilemez');
});

// —— özel atışlar
test('üç double 750, üç triple 1.500 + otel; aynı ödül sette en çok iki kez', () => {
  const o = new Oyun(); const x: [number, number, 'd' | 't'][] = []; o.mac('ferhat', 0, { m: {}, dokum: (d) => { for (let i = 0; i < 4; i++) { d.l[i] = i % 2 ? [2, 3, 26, 180, 26, 141, 26, 60, 26, 60, 26, 60] : [1, 3, 60, 26, 60, 26, 60, 26, 180, 26, 141]; x.push([i, i % 2 ? 5 : 0, 'd']); } d.x = x; } }); const l = bul(o.d(), 'atis'); assert.deepEqual(l.map((q) => [q.ne, q.akce, !!q.semt]).sort(), [['double', 750, false], ['double', 750, false], ['triple', 1500, true], ['triple', 1500, true]]);
  const e = new Oyun(); e.mac('ferhat', 0, { dokum: (d) => { d.l[0] = [1, 3, 180, 26, 180, 26, 141]; } }); assert.equal(bul(e.d(), 'atis').length, 0, 'eski sürümün maçında ödül yok');
});
test('Big Fish: bitirirse 5.000 ve sahipsiz bir semt; bitirmezse 1.500', () => {
  const o = new Oyun(), m = o.mac('ferhat', 0, { m: {}, dokum: (d) => { d.l[0] = [1, 3, 180, 26, 151, 26, 170]; d.l[2] = [1, 3, 170, 26, 180, 26, 151 - 0]; d.l[2] = [1, 3, 170, 26, 180, 26, 111, 26, 40]; } }); let d = o.d(); assert.deepEqual(bul(d, 'atis').filter((q) => q.ne === 'big-fish').map((q) => [q.akce, q.bitirdi]), [[5000, true], [1500, false]]); assert.equal(d.haklar.length, 1);
  const s = bigFishSemtleri(d, 'ferhat')[0]; assert.equal(o.dene({ tur: 'big-fish', kim: 'volkan', hedef: m, semt: s }), 'kazanan-degil'); assert.equal(o.dene({ tur: 'big-fish', kim: 'ferhat', hedef: m, semt: EV }), 'semt-dolu'); o.h('big-fish', 'ferhat', { hedef: m, semt: s }); d = o.d(); assert.equal(d.semtler[s].sahip, 'ferhat'); assert.equal(d.haklar.length, 0); assert.equal(o.dene({ tur: 'big-fish', kim: 'ferhat', hedef: m, semt: s }), 'odul-alinmis'); assert.ok(bigFishSemtleri(d, 'ferhat').every((id) => S(id).grup <= 4));
});

// —— eski maçlar, seri, silme
test('oyundan önceki setler tek satırda akçeye döner; elle girilen eski sonuç set başına 4.000', () => {
  const o = new Oyun(), eski = (i: number, k: string, f: number, v: number): KuralMac => ({ id: `e${i}`, seriId: null, oyuncu1: 'Ferhat', oyuncu2: 'Volkan', skor1: f, skor2: v, kazanan: k, baslangic: `2026-11-0${i}T10:00:00Z`, bitis: `2026-11-0${i}T10:30:00Z`, silindi: false }); o.g.maclar.push(eski(1, 'Ferhat', 5, 0), eski(2, 'Ferhat', 5, 4), eski(3, 'Volkan', 2, 5)); let d = o.d(); assert.deepEqual(bul(d, 'eski-mac').map((x) => [x.kim, x.mac, x.akce]), [['ferhat', 2, 14000], ['volkan', 1, 4000]]); assert.equal(d.sayilanMac, 0);
  const a = o.h('eski-sonuc', 'ferhat', { veri: { n: 1, f: 3, v: 1, d: 0, o: 1 } }); assert.equal(o.d().bakiye.ferhat, 26000); assert.equal(o.dene({ tur: 'eski-sonuc', kim: 'volkan', veri: { n: 1, f: 1, v: 1, d: 0, o: 0 } }), 'eski-var'); assert.equal(o.dene({ tur: 'eski-sonuc', kim: 'volkan', veri: { n: 2, f: 0, v: 0, d: 0, o: 0 } }), 'gecersiz'); o.h('eski-sonuc-sil', 'volkan', { hedef: String(a) }); d = o.d(); assert.equal(d.bakiye.ferhat, 14000); assert.deepEqual(d.eskiler, []); assert.equal(o.dene({ tur: 'eski-sonuc-sil', kim: 'ferhat', hedef: String(a) }), 'eski-yok');
});
test('süren seri eski skordan başlar; seriyi kazanan boş bir yapı seçer', () => {
  const o = new Oyun(); o.g.seriler.push({ id: 's', no: 1, oyuncu1: 'Ferhat', oyuncu2: 'Volkan' }); o.h('eski-sonuc', 'ferhat', { veri: { n: 9, f: 4, v: 1, d: 0, o: 0, s: 's' } }); assert.equal(o.dene({ tur: 'simge', kim: 'ferhat', hedef: 's', semt: 'galata-kulesi' }), 'seri-bitmedi'); o.mac('ferhat', 3, { seri: 's' }); let d = o.d(); assert.deepEqual(d.haklar.map((h) => [h.tur, h.kim]), [['simge', 'ferhat']]); assert.equal(o.dene({ tur: 'simge', kim: 'volkan', hedef: 's', semt: 'galata-kulesi' }), 'kazanan-degil'); assert.equal(o.dene({ tur: 'simge', kim: 'ferhat', hedef: 's', semt: SIMGELER.find((s) => s.tur === 'ibadet')!.id }), 'simge-yok'); o.h('simge', 'ferhat', { hedef: 's', semt: 'galata-kulesi' }); d = o.d(); assert.equal(d.simgeler['galata-kulesi'], 'ferhat'); assert.equal(d.haklar.length, 0);
});
test("'yeni' kaydı sonra açılan ilk seriye bağlanır; ödendi işareti akçeyi değiştirmez", () => {
  const o = new Oyun(), k = o.h('eski-sonuc', 'ferhat', { veri: { n: 3, f: 4, v: 1, d: 500, o: 0, s: 'yeni' } }); let d = o.d(); assert.equal(d.eskiler[0].s, 'yeni'); const kasa = { ...d.bakiye }; assert.equal(o.dene({ tur: 'eski-sonuc', kim: 'volkan', veri: { n: 4, f: 1, v: 1, d: 5, o: 0, s: 'yeni' } }), 'eski-var');
  const z = (g: number) => new Date(Date.parse(o.g.hamleler.at(-1)!.zaman) + g).toISOString(); o.g.seriler.push({ id: 'once', no: 1, oyuncu1: 'Ferhat', oyuncu2: 'Volkan', olusturmaZamani: z(-9e6) }, { id: 'c', no: 3, oyuncu1: 'Ferhat', oyuncu2: 'Volkan', olusturmaZamani: z(9e6) }, { id: 'b', no: 2, oyuncu1: 'Ferhat', oyuncu2: 'Volkan', olusturmaZamani: z(6e6) }); assert.equal(o.d().eskiler[0].s, 'b');
  o.h('eski-odendi', 'volkan', { hedef: String(k), veri: { o: 1 } as never }); d = o.d(); assert.equal(d.eskiler[0].o, 1); assert.ok(d.eskiler[0].oz); assert.deepEqual(d.bakiye, kasa); assert.equal(o.dene({ tur: 'eski-odendi', kim: 'ferhat', hedef: '999', veri: { o: 1 } }), 'eski-yok'); assert.equal(o.dene({ tur: 'eski-odendi', kim: 'ferhat', hedef: String(k), veri: { o: 2 } as never }), 'gecersiz');
});
test('silinen set akçesini, yapısını ve otellerini geri götürür', () => { const o = new Oyun(), b = o.ara((x) => !!x.buyuk && !!x.ozel), once = o.d(); o.mac('ferhat', 4, { oyunlar: legSira(b.ozel!.leg, 1), m: { y: b.buyuk! } }); assert.notDeepEqual(o.d().simgeler, {}); o.g.maclar[0].silindi = true; const d = o.d(); assert.deepEqual([d.semtler, d.simgeler, d.bakiye], [once.semtler, once.simgeler, once.bakiye]); });
test('kayıt sırası sonucu değiştirmez; kasa eksiye, otel sayısı sınırın dışına çıkmaz', () => {
  const v = JSON.parse(readFileSync('testler/istanbul-vektorler.json', 'utf8')) as { semtler: typeof SEMTLER; simgeler: typeof SIMGELER; oranlar: Oranlar; vakalar: { ad: string; girdi: Girdi; beklenen: Durum; oranlar?: Oranlar }[] }, k = <X,>(l: X[]) => l.map((x) => ({ x, s: r(1e6) })).sort((a, b) => a.s - b.s).map((x) => x.x), sade = (d: Durum) => ({ ...d, reddedilen: [...d.reddedilen].sort((a, b) => a.id - b.id) });
  for (const x of v.vakalar) { const o = x.oranlar ?? v.oranlar, d = hesapla({ ...x.girdi, maclar: k(x.girdi.maclar), hamleler: k(x.girdi.hamleler), olaylar: k(x.girdi.olaylar ?? []) }, v.semtler, v.simgeler, o); assert.deepEqual(sade(d), sade(x.beklenen), x.ad); for (const t of T) assert.ok(d.bakiye[t] >= 0); for (const s of v.semtler) { const q = d.semtler[s.id]; assert.ok(q.ferhat >= 0 && q.volkan >= 0 && q.ferhat + q.volkan <= otelSayisi(s)); } for (const t of T) if (d.evler[t]) assert.equal(d.semtler[d.evler[t]!].sahip, t, 'ev her zaman sahibinindir'); }
  assert.equal(rakip('ferhat'), 'volkan');
});
test('ev seçimi iki tarafa eşit: kim önce gelirse ikisini de koyar, sonra herkes yalnız kendisininkini değiştirir', () => {
  for (const [ilk, alanI, alanD] of [['ferhat', 'semt', 'konan'], ['volkan', 'konan', 'semt']] as [Taraf, 'semt' | 'konan', 'semt' | 'konan'][]) {
    const o = new Oyun(zengin, false), d = rakip(ilk); o.h('ev-sec', ilk, { semt: EF, konan: EV }); assert.deepEqual(o.d().evler, { ferhat: EF, volkan: EV });
    assert.equal(o.dene({ tur: 'ev-sec', kim: d, [alanD]: 'bebek' }), null, 'öteki kendisininkini düzeltir'); o.h('ev-sec', d, { [alanD]: 'bebek' });
    assert.equal(o.dene({ tur: 'ev-sec', kim: ilk, [alanD]: 'galata' }), 'senin-degil', 'kendi seçtiği evi artık öbürü değiştiremez'); assert.equal(o.dene({ tur: 'ev-sec', kim: ilk, [alanI]: 'galata' }), null);
  }
});

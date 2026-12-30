/** Ortak canlı maç: iki panel, tek kayıt. Sıra, kimlik, düzeltme, ortak onay, kopma, çift istek, aynı anda basma, tek kayıt. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CANLI, CanliOda, basAnlasma, KISI, acikMi, canliDuzelt, canliHesap, kisiNo, yazabilir, type CanliCevap, type CanliIs, type CanliOlay } from '../src/ortak/istanbul/canli';
import { macAc, macHesapla, simTur, type No } from '../src/ortak/istanbul/mac';
import { SEMTLER, hesapla, rakip, type Taraf } from '../src/ortak/istanbul/kurallar';

const rastgele = (t: number) => () => { t = (t * 48271) % 2147483647; return t / 2147483647; };
/** Sahte saat ve dart kaydıyla oda; her cihaz kendi anahtarını üretir */
function kur() {
  const s = { t: 1_800_000_000_000 }, kayit = new Set<number>(), oda = new CanliOda({ saat: () => s.t, kayitli: (b) => kayit.has(b) }); let no = 0;
  const cihaz = (ben: Taraf, ad: string) => ({ ben, bak: (v: { surum?: number; gor?: boolean } = { gor: true }) => oda.bak(ben, v), yaz: (o: CanliIs, n?: number, k = `${ad}.${++no}`) => { const m = oda.bak(ben).mac; return oda.yaz(ben, { mac: m?.id ?? 0, n: n ?? m?.e.length ?? 0, k, o }); } });
  return { s, kayit, oda, f: cihaz('ferhat', 'ffff'), v: cihaz('volkan', 'vvvv'), tv: cihaz('ferhat', 'tttt'), ac: (ba: No = 1, kip = 'telefon') => { const c = oda.ac('ferhat', { ba, kip, u: 2000 }); oda.bak('volkan', { gor: true }); return c; } };
}
const tamam = (c: CanliCevap) => { assert.equal(c.ok, true, c.neden); return c.mac!; }, red = (c: CanliCevap, n: string) => { assert.equal(c.ok, false); assert.equal(c.neden, n); };

test('skor hesabı canlı maç ekranınınkiyle aynı (300 rastgele maç, yarıda ve bitmiş)', () => {
  const r = rastgele(9);
  for (let i = 0; i < 300; i++) {
    const ba = ((i % 2) + 1) as No, e: CanliOlay[] = [], dur = Math.floor(r() * 260); let d = canliHesap(ba, e)!;
    while (!d.kazanan && e.length < dur) { if (d.bekleyen) e.push(-3); else { if (r() < 0.05) e.push({ t: 'sira' }); d = canliHesap(ba, e)!; const s = simTur(d.kalan[d.sira], 0.7, r); e.push(s.puan); } d = canliHesap(ba, e)!; }
    const m = macHesapla(macAc({ s: 1, b: 1, z: 1, ad: ['Ferhat', 'Volkan'], ba, p: 501, k: '', e, u: 1 })!);
    assert.deepEqual([d.skor, d.kazanan ? 0 : d.kalan, d.kazanan ? 0 : d.sira, d.kazanan, d.bekleyen], [m.skor, m.kazanan ? 0 : m.kalan, m.kazanan ? 0 : m.sira, m.kazanan, m.bekleyen && { oyuncu: m.bekleyen.oyuncu, enAz: m.bekleyen.enAz }]);
  }
  for (const e of [[179], [-1], [60, -3], [501], [1.5], [-0], [{ t: 'kira', o: 1 }], [null]]) assert.equal(canliHesap(1, e as CanliOlay[]), null, JSON.stringify(e));
});
test('herkes yalnız kendi turunu yazar; sırası olmayanınki reddedilir', () => {
  const o = kur(); o.ac(1); red(o.v.yaz({ t: 'atis', p: 60 }), 'sira-degil'); tamam(o.f.yaz({ t: 'atis', p: 60 })); red(o.f.yaz({ t: 'atis', p: 60 }), 'sira-degil'); tamam(o.v.yaz({ t: 'atis', p: 45 }));
  red(o.f.yaz({ t: 'atis', p: 179 }), 'puan'); assert.deepEqual(o.f.bak().mac!.e, [60, 45]);
});
test('aynı anda basma: aynı oyuncunun iki cihazından yalnız biri yazılır, sıra bozulmaz', () => {
  const o = kur(); o.ac(1); const n = 0; tamam(o.f.yaz({ t: 'atis', p: 100 }, n)); red(o.tv.yaz({ t: 'atis', p: 100 }, n), 'geride'); red(o.v.yaz({ t: 'atis', p: 26 }, n), 'geride'); tamam(o.v.yaz({ t: 'atis', p: 26 })); assert.deepEqual(o.f.bak().mac!.e, [100, 26]);
});
test('cevap yolda kaybolursa aynı istek yeniden gelir, ikinci kez yazılmaz', () => {
  const o = kur(); o.ac(1); tamam(o.f.yaz({ t: 'atis', p: 100 }, 0, 'ffff.900')); tamam(o.f.yaz({ t: 'atis', p: 100 }, 0, 'ffff.900')); tamam(o.v.yaz({ t: 'atis', p: 41 })); tamam(o.f.yaz({ t: 'atis', p: 100 }, 0, 'ffff.900')); assert.deepEqual(o.f.bak().mac!.e, [100, 41]);
});
test('düzeltme: kendi son turu hemen, rakip attıysa da hemen ve ona bildirilir; başkasınınki hiç', () => {
  const o = kur(); o.ac(1); tamam(o.f.yaz({ t: 'atis', p: 60 })); red(o.v.yaz({ t: 'geri' }), 'yetki'); tamam(o.f.yaz({ t: 'duzelt', i: 0, p: 45 })); assert.deepEqual(o.f.bak().mac!.e, [45]); tamam(o.f.yaz({ t: 'geri' })); assert.deepEqual(o.f.bak().mac!.e, []);
  tamam(o.f.yaz({ t: 'atis', p: 60 })); tamam(o.v.yaz({ t: 'atis', p: 100 })); red(o.f.yaz({ t: 'geri' }), 'yetki'); red(o.v.yaz({ t: 'duzelt', i: 0, p: 1 }), 'yetki');
  let m = tamam(o.f.yaz({ t: 'duzelt', i: 0, p: 85 })); assert.equal(m.bek, null, 'sorulmaz'); assert.deepEqual(m.e, [85, 100]); assert.deepEqual([m.duz?.kim, m.duz?.eski, m.duz?.yeni], ['ferhat', 60, 85]);
  red(o.f.yaz({ t: 'duzelt-geri' }), 'yetki'); m = tamam(o.v.yaz({ t: 'duzelt-geri' })); assert.deepEqual(m.e, [60, 100]); assert.equal(m.duz, null); red(o.v.yaz({ t: 'duzelt-geri' }), 'geride');
  tamam(o.f.yaz({ t: 'duzelt', i: 0, p: 41 })); tamam(o.f.yaz({ t: 'atis', p: 30 })); m = tamam(o.v.yaz({ t: 'duzelt-geri' })); assert.deepEqual(m.e, [60, 100, 30], 'üstüne atış geldiyse yalnız o tur eski haline döner'); tamam(o.v.yaz({ t: 'atis', p: 26 })); tamam(o.f.yaz({ t: 'atis', p: 45 }));
  tamam(o.v.yaz({ t: 'duzelt', i: 3, p: 60 })); assert.ok(o.f.bak().mac!.duz); tamam(o.v.yaz({ t: 'atis', p: 1 })); assert.ok(o.f.bak().mac!.duz, 'düzelten atınca bildirim durur'); m = tamam(o.f.yaz({ t: 'atis', p: 1 })); assert.equal(m.duz, null, 'karşı taraf atınca kapanır');
});
test('düzeltme oyunu bitiriyorsa rakibin sonraki atışı düşer; bitişi bozuyorsa sonraki oyun düşer', () => {
  const bas = [100, 60, 100, 60, 100, 60, 100, 60]; // Ferhat 101 kaldı
  assert.deepEqual(canliDuzelt(1, [...bas, 60, 60], 8, 101), [...bas, 101]); assert.deepEqual(canliDuzelt(1, [...bas, 101, -2, 45, 60], 8, 61), [...bas, 61]); assert.deepEqual(canliDuzelt(1, [...bas, 61, 45], 8, 60), [...bas, 60, 45]); assert.equal(canliDuzelt(1, bas, 0, 179), null); assert.equal(canliDuzelt(1, [...bas, 101, -2], 9, 5), null);
});
test('bitiriş: üç ok şartsa sorulmaz, değilse yalnız bitiren cevaplar; son tur geri alınabilir', () => {
  const o = kur(); o.ac(1); for (const [k, p] of [['f', 180], ['v', 26], ['f', 180], ['v', 26]] as const) tamam(o[k].yaz({ t: 'atis', p })); let m = tamam(o.f.yaz({ t: 'atis', p: 141 })); assert.deepEqual(m.e.slice(-2), [141, -3]);
  for (const [k, p] of [['v', 180], ['f', 26], ['v', 180], ['f', 26], ['v', 101]] as const) tamam(o[k].yaz({ t: 'atis', p })); tamam(o.f.yaz({ t: 'atis', p: 26 })); m = tamam(o.v.yaz({ t: 'atis', p: 40 })); assert.equal(m.e.at(-1), 40); red(o.f.yaz({ t: 'bitti', ok: 1 }), 'sira-degil'); red(o.f.yaz({ t: 'atis', p: 1 }), 'geride'); m = tamam(o.v.yaz({ t: 'bitti', ok: 1 })); assert.deepEqual(canliHesap(1, m.e)!.skor, [0, 1, 1]);
  tamam(o.v.yaz({ t: 'geri' })); assert.deepEqual(canliHesap(1, o.f.bak().mac!.e)!.kalan, [0, 423, 40]);
});
/** 3-3'e kadar hızlı oyunlar */
const oyunAl = (o: ReturnType<typeof kur>, k: Taraf) => { for (;;) { const m = o.oda.bak('ferhat').mac!, d = canliHesap(m.ba, m.e)!, c = d.sira === 1 ? o.f : o.v, x = d.oyun; const y = tamam(c.yaz({ t: 'atis', p: KISI[d.sira - 1] === k ? (d.kalan[d.sira] === 141 ? 141 : 180) : 26 })); if (canliHesap(y.ba, y.e)!.oyun !== x || canliHesap(y.ba, y.e)!.kazanan) return y; } };
test('maç başı: oylar, teklif ve itiraz ilk atışa kadar; sonra kapanır', () => {
  const o = kur(); o.ac(1); const a = SEMTLER[0].id, b = SEMTLER[1].id; tamam(o.f.yaz({ t: 'bas-oy', y: 'galata-kulesi' })); let m = tamam(o.v.yaz({ t: 'bas-oy', y: 'galata-kulesi' })); assert.deepEqual(m.m.oy, { ferhat: 'galata-kulesi', volkan: 'galata-kulesi' }); assert.equal(basAnlasma(m.m).y, 'galata-kulesi'); m = tamam(o.v.yaz({ t: 'bas-oy', y: 0 })); assert.equal(basAnlasma(m.m).y, undefined, 'biri hayır derse normal set');
  tamam(o.f.yaz({ t: 'teklif', o: 1, a, b })); red(o.v.yaz({ t: 'teklif', o: 1, a: b, b: null }), 'gecersiz'); red(o.v.yaz({ t: 'teklif', o: 2, a: 'yok', b: null }), 'gecersiz'); red(o.v.yaz({ t: 'teklif-sil', i: 0 }), 'yetki'); red(o.f.yaz({ t: 'itiraz', i: 0, r: 1 }), 'yetki'); m = tamam(o.v.yaz({ t: 'itiraz', i: 0, r: 1 })); assert.equal(m.m.t[0].r, 1); m = tamam(o.v.yaz({ t: 'itiraz', i: 0, r: 0 })); assert.equal(m.m.t[0].r, undefined);
  tamam(o.f.yaz({ t: 'teklif', o: 3, a, b: null })); red(o.f.yaz({ t: 'teklif', o: 4, a, b }), 'gecersiz'); tamam(o.v.yaz({ t: 'itiraz', i: -1, r: 1 })); o.s.t += 3 * 3_600_000; tamam(o.f.yaz({ t: 'atis', p: 60 })); for (const is of [{ t: 'bas-oy', y: 0 }, { t: 'teklif', o: 0, a, b }, { t: 'itiraz', i: 0, r: 1 }] as CanliIs[]) red(o.v.yaz(is), 'geride'); assert.deepEqual(basAnlasma(o.v.bak().mac!.m), { i: 1, t: [{ k: 'ferhat', o: 1, a, b }, { k: 'ferhat', o: 3, a, b: null }] });
});
test('sıra düzeltme: iki kişi aynı anda basarsa iki kez dönmez; öbür taraf geri alabilir', () => {
  const o = kur(); o.ac(1); tamam(o.f.yaz({ t: 'atis', p: 60 })); let m = tamam(o.f.yaz({ t: 'sira', kim: 1 })); assert.equal(canliHesap(1, m.e)!.sira, 1); assert.deepEqual([m.duz?.ne, m.duz?.yeni], ['sira', 1]); m = tamam(o.v.yaz({ t: 'sira', kim: 1 })); assert.equal(canliHesap(1, m.e)!.sira, 1); m = tamam(o.v.yaz({ t: 'duzelt-geri' })); assert.deepEqual(m.e, [60]); tamam(o.f.yaz({ t: 'sira', kim: 1 })); m = tamam(o.f.yaz({ t: 'atis', p: 45 })); assert.deepEqual(canliHesap(1, m.e)!.kalan, [0, 396, 501]);
  const q = kur(); q.ac(1); m = tamam(q.v.yaz({ t: 'sira', kim: 2 })); assert.equal(m.ba, 2, 'atış yokken başlayan değişir'); m = tamam(q.f.yaz({ t: 'duzelt-geri' })); assert.equal(m.ba, 1);
});
test('son puan öbür oyuncununsa ona geçer', () => { const o = kur(); o.ac(1); tamam(o.f.yaz({ t: 'atis', p: 60 })); const m = tamam(o.v.yaz({ t: 'son-diger' })), d = canliHesap(m.ba, m.e)!; assert.deepEqual(d.kalan, [0, 501, 441]); assert.equal(d.sira, 1); assert.equal(m.duz?.ne, 'son'); assert.deepEqual(tamam(o.f.yaz({ t: 'duzelt-geri' })).e, [60]); tamam(o.v.yaz({ t: 'son-diger' })); assert.deepEqual(tamam(o.v.yaz({ t: 'geri' })).e, [60], 'geri al devri geri alır, puanı silmez'); });
test('bitiriş sorusu, geri alınan bitirme ve kopma sırasında sıra çevirme', () => {
  const o = kur(); o.ac(1); for (const [k, p] of [['f', 180], ['v', 26], ['f', 180], ['v', 26], ['f', 101], ['v', 26], ['f', 40]] as const) tamam(o[k].yaz({ t: 'atis', p })); red(o.v.yaz({ t: 'sira', kim: 2 }), 'geride'); red(o.f.yaz({ t: 'son-diger' }), 'gecersiz'); let m = tamam(o.f.yaz({ t: 'bitti', ok: 1 })); assert.equal(canliHesap(1, m.e)!.sira, 2); red(o.f.yaz({ t: 'son-diger' }), 'gecersiz');
  tamam(o.v.yaz({ t: 'atis', p: 60 })); tamam(o.f.yaz({ t: 'birak' })); m = tamam(o.v.yaz({ t: 'sira', kim: 2 })); assert.equal(canliHesap(1, m.e)!.sira, 2); assert.equal(m.bek?.tur, 'birak', 'bekleme sürer'); red(o.v.yaz({ t: 'oy', kabul: false }), 'yetki'); m = tamam(o.f.yaz({ t: 'oy', kabul: false })); assert.equal(m.bek, null, 'basan geri aldı'); assert.equal(m.durum, 'suruyor'); o.s.t += 10 * 60_000; m = tamam(o.f.yaz({ t: 'sira', kim: 1 })); assert.equal(canliHesap(1, m.e)!.sira, 1, 'öbür panel kopukken de döner');
});
test('maç sonu: kayıt izni tek cihazda; kayıt görününce iki panelde de kapanır, ikinci kayıt yapılamaz', () => {
  const o = kur(); o.ac(1); red(o.f.yaz({ t: 'kaydet' }), 'bitmedi'); let m = o.f.bak().mac!; for (let i = 0; i < 5; i++) m = oyunAl(o, 'ferhat'); assert.equal(m.durum, 'bitti');
  assert.equal(o.f.yaz({ t: 'kaydet' }, undefined, 'ffff.500').izin, true); assert.equal(o.v.yaz({ t: 'kaydet' }).izin, false); assert.equal(o.tv.yaz({ t: 'kaydet' }).izin, false, 'aynı kişinin öbür cihazı da alamaz'); assert.equal(o.f.yaz({ t: 'kaydet' }, undefined, 'ffff.500').izin, true, 'kaybolan cevap'); red(o.f.yaz({ t: 'geri' }), 'kapali');
  red(o.f.yaz({ t: 'kaydedildi' }), 'bitmedi'); o.kayit.add(m.b); assert.equal(o.v.bak().mac!.durum, 'kaydedildi'); red(o.v.yaz({ t: 'kaydet' }), 'kapali'); o.s.t += CANLI.anilir + 1; assert.equal(o.v.bak().mac, null);
  const y = o.oda.ac('volkan', { ba: 2, kip: 'telefon', u: 1000 }); assert.equal(y.vardi, undefined); assert.equal(y.mac!.acan, 'volkan');
});
test('kaydeden cihaz ölürse izin 45 saniye sonra öbürüne geçer; hata olursa hemen', () => {
  const o = kur(); o.ac(1); for (let i = 0; i < 5; i++) oyunAl(o, 'volkan'); assert.equal(o.f.yaz({ t: 'kaydet' }).izin, true); o.s.t += CANLI.izin + 1; assert.equal(o.v.yaz({ t: 'kaydet' }).izin, true); red(o.f.yaz({ t: 'kayit-olmadi' }), 'yetki'); tamam(o.v.yaz({ t: 'kayit-olmadi' })); assert.equal(o.f.yaz({ t: 'kaydet' }).izin, true);
});
test('açma: ikisi birden başlatırsa tek maç olur', () => {
  const o = kur(); const a = o.oda.ac('ferhat', { ba: 1, kip: 'telefon', u: 2000 }), b = o.oda.ac('volkan', { ba: 2, kip: 'telefon', u: 2000 }); assert.equal(b.vardi, true); assert.equal(a.mac!.id, b.mac!.id); for (const v of [{ ba: 3, kip: 'telefon', u: 1 }, { ba: 1, kip: 'x', u: 1 }, { ba: 1, kip: 'telefon', u: 0 }]) { const q = kur(); red(q.oda.ac('ferhat', v), 'gecersiz'); }
});
test('"Maçı bitir": tek kişi yeter, onay istenmez; 10 saniye geri alınır, dolunca maç bir kez kapanır', () => {
  for (const kip of ['telefon', 'ekran'] as const) for (const rakipVar of [true, false]) {
    const o = kur(); o.ac(1, kip); tamam(o.f.yaz({ t: 'atis', p: 60 })); if (!rakipVar) { o.s.t += CANLI.yok + 1; }
    let m = tamam(o.v.yaz({ t: 'birak' })); const son = o.s.t + CANLI.geriAl; assert.deepEqual([m.durum, m.bek], ['suruyor', { tur: 'birak', kim: 'volkan', son, kesin: true, kayit: null }]); assert.deepEqual(m.e, [60], 'skor durur');
    o.s.t += 1000; m = tamam(o.f.yaz({ t: 'birak' })); assert.deepEqual([m.bek!.kim, m.bek!.son], ['volkan', son], 'aynı anda basan ikinci kişi süreyi uzatmaz'); red(o.f.yaz({ t: 'oy', kabul: false }), 'yetki'); red(o.v.yaz({ t: 'oy', kabul: true }), 'yetki'); assert.equal(tamam(o.f.yaz({ t: 'oy', kabul: true })).durum, 'suruyor', 'eski ekranın onayı süreyi kısaltmaz');
    o.s.t = son - 1; m = tamam(o.v.yaz({ t: 'oy', kabul: false })); assert.deepEqual([m.durum, m.bek, m.e], ['suruyor', null, [60]], 'son anda geri alındı, kaldığı yerden sürer'); if (kip === 'telefon') tamam(o.v.yaz({ t: 'atis', p: 45 }));
    m = tamam(o.f.yaz({ t: 'birak' })); const bas = o.s.t; o.s.t += CANLI.geriAl; m = o.v.bak().mac!; assert.deepEqual([m.durum, m.kapanis], ['birakildi', { ne: 'birakildi', kim: 'ferhat', an: bas + CANLI.geriAl, kayit: null }]); const surum = m.surum; assert.equal(o.f.bak().mac!.surum, surum, 'bir kez kapanır'); red(o.f.yaz({ t: 'oy', kabul: false }), 'kapali'); red(o.v.yaz({ t: 'birak' }), 'kapali'); red(o.v.yaz({ t: 'atis', p: 1 }), 'kapali'); assert.equal(o.v.bak().kapanan!.length, 1);
  }
  const o = kur(); o.ac(1); assert.equal(tamam(o.f.yaz({ t: 'birak' })).kapanis?.ne, 'iptal', 'atış yokken hemen iptal'); const q = kur(); q.ac(1); for (let i = 0; i < 4; i++) oyunAl(q, 'ferhat'); tamam(q.v.yaz({ t: 'birak' })); const m = oyunAl(q, 'ferhat'); assert.deepEqual([m.durum, m.bek], ['bitti', null], 'beklerken son leg de biterse maç tamamlanmış sayılır');
});
test('yarıda bitirilen maçın skoru: kaydet, kaydetme, geri al, yine de kaydet, aynı anda basma, 24 saat', () => {
  const kurY = () => { const s = { t: 1_800_000_000_000 }, kayit = new Set<number>(), oda = new CanliOda({ saat: () => s.t, kayitli: (b) => kayit.has(b), oto: () => true }); let no = 0; const c = (ben: Taraf) => ({ yaz: (o: CanliIs, n?: number) => oda.yaz(ben, { mac: oda.bak(ben).mac?.id, n: n ?? oda.bak(ben).mac?.e.length ?? 0, k: `${ben}.${++no}`, o }), bak: () => oda.bak(ben), is: (o: Parameters<CanliOda['yarimIs']>[1]) => oda.yarimIs(ben, o) }); return { s, kayit, oda, f: c('ferhat'), v: c('volkan'), ac: () => oda.ac('ferhat', { ba: 1, kip: 'telefon', u: 2000 }) } as unknown as ReturnType<typeof kur> & { f: { is: CanliOda['yarimIs'] extends (b: Taraf, o: infer O) => infer C ? (o: O) => C : never }; v: { is: CanliOda['yarimIs'] extends (b: Taraf, o: infer O) => infer C ? (o: O) => C : never } }; };
  const basla = () => { const o = kurY(); o.ac(1); oyunAl(o, 'ferhat'); oyunAl(o, 'volkan'); oyunAl(o, 'ferhat'); return { o, m: o.f.bak().mac! }; }, dol = (o: ReturnType<typeof kurY>) => { o.s.t += CANLI.geriAl; }, liste = (o: ReturnType<typeof kurY>) => o.v.is({ t: 'yarim' }).yarim!;
  { // kaydet: süre dolmadan yazılmaz, dolunca bir kez yazılır, karşı tarafa soru gitmez
    const { o, m } = basla(); assert.equal(tamam(o.v.yaz({ t: 'birak', kayit: true })).bek!.tur, 'birak'); assert.deepEqual(liste(o), [], 'geri alma süresi dolmadı'); const an = o.s.t + CANLI.geriAl; dol(o);
    assert.deepEqual(liste(o), [{ b: m.b, z: an, skor: [2, 1], kim: 'volkan', yazan: 'volkan' }]); assert.deepEqual([o.f.bak().mac!.durum, o.f.bak().kaydetmeden, o.v.bak().kaydetmeden], ['birakildi', [], []]); assert.equal(o.f.is({ t: 'yarim-kaydet', id: m.id }).ok, true); assert.equal(liste(o).length, 1, 'ikinci kez yazılmaz');
  }
  { // geri al: hiçbir şey yazılmaz, maç sürer, yeniden basınca yeniden seçilir
    const { o } = basla(); tamam(o.f.yaz({ t: 'birak', kayit: true })); o.s.t += 5000; assert.equal(tamam(o.f.yaz({ t: 'oy', kabul: false })).bek, null); o.s.t += 60_000; assert.deepEqual([o.v.bak().mac!.durum, liste(o)], ['suruyor', []]); const b = tamam(o.f.yaz({ t: 'birak', kayit: false })).bek!; assert.equal('kayit' in b && b.kayit, null);
  }
  { // kaydetme: yalnız karşı tarafa sorulur, 24 saat; basan kendisi kaydedemez, seyirci hesabı zaten giremez
    const { o, m } = basla(); tamam(o.v.yaz({ t: 'birak', kayit: false })); dol(o); assert.deepEqual([liste(o), o.v.bak().kaydetmeden], [[], []]); assert.deepEqual(o.f.bak().kaydetmeden!.map((x) => [x.id, x.skor, x.kapanis.kim, x.kapanis.kayit]), [[m.id, [2, 1], 'volkan', null]]);
    assert.equal(o.v.is({ t: 'yarim-kaydet', id: m.id }).neden, 'yetki'); assert.equal(o.f.is({ t: 'yarim-kaydet', id: 99 }).neden, 'yok'); assert.equal(o.f.is({ t: 'yarim-kaydet', id: 1.5 }).neden, 'gecersiz');
    o.s.t += CANLI.gun - 1; assert.equal(o.f.bak().kaydetmeden!.length, 1, 'son ana kadar'); assert.equal(o.f.is({ t: 'yarim-kaydet', id: m.id }).ok, true); assert.deepEqual(liste(o).map((x) => [x.skor, x.kim, x.yazan]), [[[2, 1], 'volkan', 'ferhat']]); assert.deepEqual(o.f.bak().kaydetmeden, []); assert.equal(o.f.is({ t: 'yarim-kaydet', id: m.id }).ok, true); assert.equal(liste(o).length, 1);
  }
  { const { o, m } = basla(); tamam(o.v.yaz({ t: 'birak', kayit: false })); dol(o); o.f.bak(); o.s.t += CANLI.gun; assert.deepEqual([o.f.bak().kaydetmeden, o.f.is({ t: 'yarim-kaydet', id: m.id }).neden, liste(o)], [[], 'sure', []], '24 saat doldu'); }
  { // beş maç sonra bile kaydedilmemiş olan sorulur
    const { o, m } = basla(); tamam(o.v.yaz({ t: 'birak', kayit: false })); dol(o); o.f.bak(); for (let i = 0; i < 7; i++) { o.s.t += 1000; o.ac(1); tamam(o.f.yaz({ t: 'birak' })); } const c = o.f.bak(); assert.equal(c.kapanan!.some((x) => x.id === m.id), false); assert.deepEqual(c.kaydetmeden!.map((x) => x.id), [m.id]);
  }
  // on saniye dolmadan karşı taraf "yine de kaydet" der: kapanınca yazılır, geri alınırsa yazılmaz
  for (const geri of [false, true]) { const { o, m } = basla(); tamam(o.v.yaz({ t: 'birak', kayit: false })); assert.equal(o.v.is({ t: 'yarim-kaydet', id: m.id }).neden, 'yetki'); assert.equal(o.f.is({ t: 'yarim-kaydet', id: m.id }).ok, true); if (geri) tamam(o.v.yaz({ t: 'oy', kabul: false })); dol(o); assert.deepEqual([o.f.bak().mac!.durum, liste(o).length], geri ? ['suruyor', 0] : ['birakildi', 1]); }
  // ikisi aynı anda bastı: ilki geçerli, biri "kaydet" dediyse sıra ne olursa olsun bir kez kaydedilir
  for (const [bir, iki, n] of [[true, false, 1], [false, true, 1], [true, true, 1], [false, false, 0]] as const) { const { o } = basla(); tamam(o.f.yaz({ t: 'birak', kayit: bir })); tamam(o.v.yaz({ t: 'birak', kayit: iki })); assert.equal((o.f.bak().mac!.bek as { kim: Taraf }).kim, 'ferhat'); dol(o); o.f.bak(); o.v.bak(); assert.equal(liste(o).length, n); }
  { // set bu arada tamamlandı: yarıda bitirilemez, yarım kaydı oluşmaz
    const { o } = basla(); for (let i = 0; i < 2; i++) oyunAl(o, 'ferhat'); tamam(o.v.yaz({ t: 'birak', kayit: false })); assert.deepEqual([oyunAl(o, 'ferhat').durum, o.f.bak().mac!.bek], ['bitti', null]); red(o.v.yaz({ t: 'birak', kayit: false }), 'tamamlandi'); red(o.v.yaz({ t: 'birak', kayit: true }), 'tamamlandi'); dol(o); assert.deepEqual([o.f.bak().mac!.durum, o.f.bak().kaydetmeden, liste(o)], ['bitti', [], []]);
  }
  { // hiç oynanmadı: hemen kapanır, sorulmaz; ilk okun atıldığı turda oynanmış sayılır
    const o = kurY(); o.ac(1); assert.equal(tamam(o.f.yaz({ t: 'birak', kayit: true })).kapanis!.ne, 'iptal'); assert.deepEqual([liste(o), o.v.bak().kaydetmeden], [[], []]); o.ac(1); tamam(o.f.yaz({ t: 'oklar', kim: 1, l: ['T20'], p: 60 })); assert.equal(tamam(o.f.yaz({ t: 'birak', kayit: true })).durum, 'suruyor'); dol(o); assert.deepEqual(liste(o).map((x) => x.skor), [[0, 0]]);
  }
  { const { o } = basla(); tamam(o.f.yaz({ t: 'birak' })); dol(o); assert.equal(o.v.bak().kaydetmeden!.length, 1, 'eski ekran seçim göndermez: karşı tarafa sorulur'); }
});
test('tek ekrana geçiş: rakip buradayken olmaz, görünmüyorsa olur; dönünce herkes yine kendi girer', () => {
  const o = kur(); o.ac(1); red(o.f.yaz({ t: 'kip', kip: 'tek' }), 'rakip-burada'); o.s.t += CANLI.yok + 1; tamam(o.f.yaz({ t: 'kip', kip: 'tek' })); tamam(o.f.yaz({ t: 'atis', p: 60 })); tamam(o.f.yaz({ t: 'atis', p: 45 })); red(o.v.yaz({ t: 'atis', p: 45 }), 'sira-degil'); tamam(o.v.yaz({ t: 'kip', kip: 'telefon' })); red(o.v.yaz({ t: 'atis', p: 45 }), 'sira-degil'); tamam(o.f.yaz({ t: 'atis', p: 45 })); tamam(o.v.yaz({ t: 'atis', p: 45 }));
});
test('ekrandan okuma: okuyan ikisini de yazar ve düzeltir; koparsa herkes kendi turunu girer', () => {
  const o = kur(); o.ac(1, 'ekran'); tamam(o.f.yaz({ t: 'atis', p: 60 })); red(o.v.yaz({ t: 'atis', p: 45 }), 'sira-degil'); tamam(o.f.yaz({ t: 'atis', p: 45 })); tamam(o.f.yaz({ t: 'duzelt', i: 0, p: 57 })); assert.deepEqual(o.v.bak().mac!.e, [57, 45]);
  tamam(o.f.yaz({ t: 'okuma', acik: false })); tamam(o.f.yaz({ t: 'atis', p: 60 })); red(o.f.yaz({ t: 'atis', p: 45 }), 'sira-degil'); tamam(o.v.yaz({ t: 'atis', p: 26 })); red(o.v.yaz({ t: 'okuma', acik: true }), 'yetki'); tamam(o.f.yaz({ t: 'okuma', acik: true })); tamam(o.f.yaz({ t: 'atis', p: 60 })); tamam(o.f.yaz({ t: 'atis', p: 26 }));
  o.s.t += CANLI.okuyucu + 1; tamam(o.f.bak({ gor: false }).mac && o.v.yaz({ t: 'kip', kip: 'telefon' }));
});
test('baştan sona 60 maç: kopan, geciken, iki kez giden istekler ve düzeltmelerle iki panel hep aynı skorda', () => {
  const r = rastgele(77);
  for (let q = 0; q < 60; q++) {
    const o = kur(); o.ac(((q % 2) + 1) as No); let beklenen: CanliOlay[] = [], adim = 0; const goren: Record<Taraf, CanliOlay[]> = { ferhat: [], volkan: [] };
    for (;;) {
      assert.ok(++adim < 4000); o.s.t += 900; const m = o.oda.bak('ferhat').mac!, d = canliHesap(m.ba, m.e)!; assert.deepEqual(m.e, beklenen); if (d.kazanan) break;
      const n = d.bekleyen?.oyuncu ?? d.sira, c = n === 1 ? o.f : o.v, z = n === 1 ? o.v : o.f, is: CanliIs = d.bekleyen ? { t: 'bitti', ok: 3 } : { t: 'atis', p: simTur(d.kalan[n], 0.9, r).puan }, k = `cihz.${adim}`;
      if (r() < 0.25) assert.equal(z.yaz(is.t === 'atis' ? { t: 'atis', p: 60 } : is, m.e.length).ok, false, 'rakip aynı anda bastı'); // yanlış kişi, aynı an
      const y = tamam(c.yaz(is, m.e.length, k)); beklenen = y.e; if (r() < 0.2) { tamam(c.yaz(is, m.e.length, k)); if (r() < 0.5) red(c.yaz(is, m.e.length), 'geride'); } // cevap kayboldu / iki kez basıldı
      if (is.t === 'atis' && r() < 0.05) { const h = canliHesap(y.ba, y.e)!; if (!h.kazanan) { tamam(c.yaz({ t: 'geri' })); beklenen = o.oda.bak('ferhat').mac!.e; } }
      if (r() < 0.04) { const h = canliHesap(m.ba, beklenen)!, ben = (r() < 0.5 ? 'ferhat' : 'volkan') as Taraf, i = h.son[kisiNo(ben)]; if (i >= 0 && !h.kazanan) { const b = ben === 'ferhat' ? o.f : o.v, w = b.yaz({ t: 'duzelt', i, p: 41 }); if (w.ok && w.mac!.bek?.tur === 'duzelt') tamam((ben === 'ferhat' ? o.v : o.f).yaz({ t: 'oy', kabul: r() < 0.7 })); beklenen = o.oda.bak('ferhat').mac!.e; } }
      for (const t of KISI) if (r() < 0.8) goren[t] = o.oda.bak(t).mac!.e; // kopan panel bir süre eski skoru görür
    }
    for (const t of KISI) assert.deepEqual(o.oda.bak(t).mac!.e, beklenen); assert.equal(o.oda.bak(rakip('ferhat')).mac!.durum, 'bitti');
  }
});
test('görülme bilgisi sürümü değiştirmez; değişmediyse kısa cevap gelir', () => { const o = kur(); const m = o.ac(1).mac!; assert.equal(o.v.bak({ surum: m.surum, gor: true }).degismedi, true); assert.ok(o.f.bak({ surum: m.surum }).gorulme!.volkan > 0); assert.ok(yazabilir(m, 'ferhat', 1, o.s.t)); assert.ok(!yazabilir(m, 'ferhat', 2, o.s.t)); });
test('aynı maç dart kaydına iki kez düşse bile oyunda bir kez sayılır', () => {
  const m = { id: 'a', seriId: null, oyuncu1: 'Ferhat', oyuncu2: 'Volkan', skor1: 5, skor2: 2, kazanan: 'Ferhat', baslangic: '2027-01-02T10:00:00.123Z', bitis: '2027-01-02T10:30:00Z', silindi: false }, iki = { ...m, id: 'b', bitis: '2027-01-02T10:30:04Z' };
  const tek = hesapla({ maclar: [m], seriler: [], hamleler: [] }); for (const l of [[m, iki], [iki, m], [m, { ...iki, silindi: true }]]) assert.deepEqual(hesapla({ maclar: l, seriler: [], hamleler: [] }), tek); assert.equal(hesapla({ maclar: [{ ...m, silindi: true }, iki], seriler: [], hamleler: [] }).sayilanMac, 1, 'biri silinirse öbürü kalır');
});

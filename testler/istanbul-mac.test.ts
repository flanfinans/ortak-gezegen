/** Canlı maç: olaylardan skor, düzeltme, bitiriş tablosu, simülatör, döküm, sıra çevirme, özel atış. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TUR_PUANLARI, dokumAc, enAzOk } from '../src/ortak/istanbul/dokum';
import { bitisYolu, dokumYap, macAc, macPaketle, kutlamaBul, macHesapla, macKaydi, okPuani, ortalama, simTur, turSonucu, type MacOlayi, type No } from '../src/ortak/istanbul/mac';

const bas = (o: Partial<Extract<MacOlayi, { tur: 'mac-basladi' }>> = {}): MacOlayi => ({ tur: 'mac-basladi', zaman: 1_800_000_000_000, oyuncular: ['Ferhat', 'Volkan'], baslayan: 1, puan: 501, ...o });
const atis = (oyuncu: No, puan: number): MacOlayi => ({ tur: 'atis', zaman: 0, oyuncu, puan });
const son = (oyuncu: No, ok: 1 | 2 | 3): MacOlayi => ({ tur: 'oyun-bitti', zaman: 5, oyuncu, ok });
const geri: MacOlayi = { tur: 'duzeltme', zaman: 0 };
/** Verilen oyuncu 9 okla kazanır (180-180-141) */
const oyun = (k: No, baslayan: No): MacOlayi[] => (k === baslayan ? [atis(k, 180), atis(k === 1 ? 2 : 1, 60), atis(k, 180), atis(k === 1 ? 2 : 1, 60), atis(k, 141), son(k, 3)] : [atis(baslayan, 60), atis(k, 180), atis(baslayan, 60), atis(k, 180), atis(baslayan, 60), atis(k, 141), son(k, 3)]);
const mac = (kazananlar: No[]) => { const l: MacOlayi[] = [bas()]; kazananlar.forEach((k, i) => l.push(...oyun(k, ((i % 2) + 1) as No))); return l; };

test('bitiriş tablosu: her yol doğru toplanır, çiftle biter, en az ok sayısıyla uyumludur', () => {
  for (let p = 2; p <= 180; p++) {
    const y = bitisYolu(p), n = enAzOk(p); assert.equal(y.length > 0, n > 0, String(p)); if (!y.length) continue;
    assert.equal(y.reduce((a, o) => a + okPuani(o), 0), p); const e = y[y.length - 1]; assert.ok(e[0] === 'D' || e === 'BULL', String(p)); assert.ok(y.length >= n && y.length <= 3, String(p));
  }
  assert.deepEqual([169, 168, 166, 165, 163, 162, 159, 1].map(enAzOk), Array(8).fill(0)); assert.equal(enAzOk(170), 3); assert.equal(enAzOk(50), 1); assert.equal(enAzOk(110), 2);
});
test('atılamayan tur puanları reddedilir', () => { for (const p of [163, 166, 169, 172, 173, 175, 176, 178, 179]) assert.ok(!TUR_PUANLARI.has(p), String(p)); for (const p of [0, 1, 26, 100, 140, 171, 174, 177, 180]) assert.ok(TUR_PUANLARI.has(p), String(p)); });
test('tur sonucu: patlama, 1 kalması ve çiftle bitmeyen puan', () => { assert.equal(turSonucu(40, 40), 'bitti'); assert.equal(turSonucu(40, 39), 'patladi'); assert.equal(turSonucu(40, 60), 'patladi'); assert.equal(turSonucu(159, 159), 'patladi'); assert.equal(turSonucu(501, 179), 'gecersiz'); assert.equal(turSonucu(501, 60), 'surer'); });
test('sıra, kalan, ortalama ve başlayanın dönüşü', () => {
  let d = macHesapla([bas(), atis(1, 100), atis(2, 60)]); assert.deepEqual(d.kalan, [0, 401, 441]); assert.equal(d.sira, 1); assert.equal(ortalama(d.ist[1]), 100);
  d = macHesapla([bas(), atis(2, 60)]); assert.equal(d.kalan[2], 501, 'sırası olmayanın atışı sayılmaz');
  d = macHesapla(mac([1])); assert.deepEqual(d.skor, [0, 1, 0]); assert.equal(d.sira, 2, 'ikinci oyuna öteki başlar'); assert.equal(Math.round(ortalama(d.ist[1])), 167);
});
test('bitiren tur "kaçıncı okla" sorusunu bekler; imkânsız ok kabul edilmez', () => {
  const l = mac([1]).slice(0, -1); let d = macHesapla(l); assert.deepEqual(d.bekleyen, { oyuncu: 1, puan: 141, enAz: 3 }); assert.equal(d.skor[1], 0);
  d = macHesapla([...l, son(1, 2)]); assert.ok(d.bekleyen); d = macHesapla([...l, son(1, 3)]); assert.equal(d.skor[1], 1); assert.deepEqual(d.ist[1].bitisler, [141]);
});
test('patlayan tur 0 yazılır, sıra geçer', () => { const l = [bas({ puan: 101 }), atis(1, 100)]; const d = macHesapla(l); assert.equal(d.kalan[1], 101); assert.equal(d.sonAtis?.patladi, true); assert.equal(d.sira, 2); });
test('düzeltme: son tur, biten oyun ve biten maç geri alınır', () => {
  let d = macHesapla([bas(), atis(1, 100), atis(2, 60), geri]); assert.equal(d.kalan[2], 501); assert.equal(d.sira, 2);
  d = macHesapla([...mac([1]), geri]); assert.equal(d.skor[1], 0); assert.equal(d.kalan[1], 141); assert.equal(d.sira, 1);
  const m = mac([1, 1, 1, 1, 1]); assert.equal(macHesapla(m).kazanan, 1); d = macHesapla([...m, { tur: 'mac-bitti', zaman: 9, oyuncu: 1 }, geri]); assert.equal(d.kazanan, null); assert.equal(d.skor[1], 4);
  d = macHesapla([bas(), geri, geri, atis(1, 45)]); assert.equal(d.kalan[1], 456);
});
test('döküm dart kaydıyla aynı oyun sırasını verir ve geçerlidir', () => {
  const d = macHesapla(mac([1, 2, 2, 1, 1, 2, 1, 1])), k = macKaydi(d)!; assert.deepEqual([k.skor1, k.skor2], [5, 3]); assert.deepEqual(k.oyunlar, [1, 2, 2, 1, 1, 2, 1, 1]);
  const a = dokumAc(dokumYap(d))!; assert.deepEqual(a.oyunlar.map((o) => o.kazanan), k.oyunlar); assert.ok(JSON.stringify(dokumYap(d)).length < 8000);
});
test('simülatör: 200 maç bitiyor, her döküm geçerli, ortalama gerçekçi', () => {
  let t = 11; const r = () => { t = (t * 48271) % 2147483647; return t / 2147483647; }; let top = 0, say = 0, yz = 0;
  for (let i = 0; i < 200; i++) {
    const l: MacOlayi[] = [bas({ baslayan: (i % 2) + 1 as No })]; let d = macHesapla(l), adim = 0;
    while (!d.kazanan) { assert.ok(++adim < 3000); const s = simTur(d.kalan[d.sira], 0.34, r); l.push({ tur: 'atis', zaman: adim, oyuncu: d.sira, puan: s.puan, oklar: s.oklar }); if (s.ok) l.push({ tur: 'oyun-bitti', zaman: adim, oyuncu: d.sira, ok: s.ok }); d = macHesapla(l); }
    assert.ok(dokumAc(dokumYap(d)), `maç ${i}`); for (const n of [1, 2] as const) { top += ortalama(d.ist[n]); say++; yz += d.ist[n].yuzSeksen; }
  }
  assert.ok(top / say > 45 && top / say < 75, `ortalama ${top / say}`); assert.ok(yz > 5, `180 sayısı ${yz}`);
});
test('kutlama düzeyleri', () => {
  const a = macHesapla([bas()]), k = (p: number) => kutlamaBul(a, macHesapla([bas(), atis(1, p)])); assert.equal(k(99), null); assert.equal(k(100), 'yuz'); assert.equal(k(119), 'yuz'); assert.equal(k(120), 'yuzyirmi'); assert.equal(k(139), 'yuzyirmi'); assert.equal(k(140), 'yuzkirk'); assert.equal(k(159), 'yuzkirk'); assert.equal(k(160), 'yuzaltmis'); assert.equal(k(177), 'yuzaltmis'); assert.equal(k(180), 'yuzseksen');
  const l = mac([1]); assert.equal(kutlamaBul(macHesapla(l.slice(0, -1)), macHesapla(l)), 'bitis'); const m = mac([1, 1, 1, 1, 1]); assert.equal(kutlamaBul(macHesapla(m.slice(0, -1)), macHesapla(m)), 'mac'); assert.equal(kutlamaBul(macHesapla(m), macHesapla([...m, geri])), null);
});
test('sıra elle çevrilir ve özel atış yazılır: döküm ikisini de taşır, geçerlidir', () => {
  let d = macHesapla([bas(), { tur: 'sira', zaman: 1 } as MacOlayi, atis(2, 60), { tur: 'ozel', zaman: 1, x: 'd' } as MacOlayi]); assert.deepEqual(d.kalan, [0, 501, 441]); assert.equal(d.sira, 1);
  d = macHesapla([bas(), { tur: 'sira', zaman: 1 } as MacOlayi, atis(2, 60), { tur: 'ozel', zaman: 1, x: 'd' } as MacOlayi, ...oyun(1, 1)]); assert.equal(d.skor[1], 1); const y = dokumYap(d); assert.deepEqual(y.d, [[0, 0]]); assert.deepEqual(y.x, [[0, 0, 'd']]);
});
test('yarım maç saklanıp aynen açılır, bozuk kayıt okunmaz', () => {
  const l = [...mac([1, 2, 1]), { tur: 'sira', zaman: 1 } as MacOlayi, { tur: 'sira', zaman: 1 } as MacOlayi, atis(2, 60), atis(1, 100), geri, atis(1, 85)], p = macPaketle(l, { k: 'elle', u: 2000 })!, d = macHesapla(macAc(JSON.parse(JSON.stringify(p)))!), e = macHesapla(l);
  assert.deepEqual([d.skor, d.kalan, d.sira, d.oyunlar, d.baslangic], [e.skor, e.kalan, e.sira, e.oyunlar, e.baslangic]); for (const v of [null, {}, { ...p, e: ['x'] }, { ...p, e: [-2] }, { ...p, ba: 3 }]) assert.equal(macAc(v), null);
  let t = 3; const r = () => { t = (t * 48271) % 2147483647; return t / 2147483647; }; let q: MacOlayi[] = [bas()], m = macHesapla(q); while (!m.kazanan) { const s = simTur(m.kalan[m.sira], 0.05, r); q.push({ tur: 'atis', zaman: 1, oyuncu: m.sira, puan: s.puan }); if (s.ok) q.push({ tur: 'oyun-bitti', zaman: 1, oyuncu: m.sira, ok: s.ok }); m = macHesapla(q); } assert.ok(JSON.stringify(macPaketle(q, { k: 'elle', u: 1 })).length < 15000);
});

test('sıra çevirme sıfırlık tur değildir: ok, ortalama ve sonraki leg’in başlayanı aynı kalır', () => {
  const l: MacOlayi[] = [bas(), atis(1, 60)], a = macHesapla(l), b = macHesapla([...l, { tur: 'sira', zaman: 1 }]); assert.deepEqual([b.sira, b.kalan, b.ist, b.oyunlar[0].turlar.length], [1, a.kalan, a.ist, 1]); assert.deepEqual(macHesapla([...l, { tur: 'sira', zaman: 1 }, { tur: 'duzeltme', zaman: 1 }]).sira, 2, 'geri al sırayı da döndürür');
  const leg = [...l, { tur: 'sira', zaman: 1 } as MacOlayi, atis(1, 180), atis(2, 26), atis(1, 180), atis(2, 26), atis(1, 81), { tur: 'oyun-bitti', zaman: 1, oyuncu: 1, ok: 3 } as MacOlayi]; const d = macHesapla(leg); assert.equal(d.skor[1], 1); assert.equal(d.sira, 2, 'ikinci leg’e öbür oyuncu başlar'); assert.equal(d.ist[1].ok, 12);
});

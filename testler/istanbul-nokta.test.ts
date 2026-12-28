/** Okun tahtadaki yeri: gerçek atışlarla ölçek ve yön, noktanın hep yazılan bölüme düşmesi. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { okYeri } from '../deneme/sahte-autodarts';
import { HALKA, noktaYeri, SAYI_SIRASI, yerdeki, yerListesi, yerMi, type Yer } from '../src/ortak/istanbul/nokta';

/** Autodarts tahtasının herkese açık kayıtlarından gerçek atışlar (x, y, yazılan bölüm): sverbach/n4-darts, frankvandenbrink/dartspellen, W3D3/dartcade */
const GERCEK: [number, number, string][] = [[0.0029, 0.3003, '20'], [0.1559, 0.0304, '13'], [0.5931, 0.1779, 'T13'], [0.2791, 0.7652, '1'], [-0.0556, 0.8371, '20'], [-0.036, 0.9485, 'D20'], [-0.0792, 0.6895, '20'], [-0.1469, -0.5908, 'T19'], [-0.0885, -0.4752, '19'], [0.0021, 0.6138, 'T20'], [-0.0349, 0.7854, '20'], [0.0081, -0.0215, 'BULL'], [0.2097, 0.5109, '1'], [0.1348, 0.5814, 'T1'], [-0.0085, 0.285, '20'], [-0.2193, 0.4753, '5'], [-0.024, -0.1019, '19'], [0.1056, 0.1235, '18'], [-0.0879, 0.4054, '5'], [0.001, -0.1734, '3'], [-0.0119, 0.1919, '20'], [-0.3933, 0.3147, '9'], [0.0946, 0.2046, '1'], [0.191, 0.5762, 'T1'], [-0.082, 0.79, '20'], [-0.1398, 0.0467, '14'], [-0.5275, -0.7931, 'D7'], [-0.3785, 0.0099, '11'], [0.0038, 0.109, '20'], [-0.1242, -0.1117, '16'], [-0.1061, 0.0796, '9']];
const binde = (x: number, y: number): Yer => [Math.round(x * 1000), Math.round(y * 1000)];
/** çizim noktasından bölüm: y aşağı, yarıçap 100 */
const cizilen = (n: { x: number; y: number }) => yerdeki([n.x * 10, -n.y * 10]);
const HEPSI = ['0', '25', 'BULL', ...SAYI_SIRASI.flatMap((n) => [String(n), `D${n}`, `T${n}`])];

test('gerçek 31 atış: ölçek ve yön doğru, her nokta yazılan bölüme düşer', () => {
  for (const [x, y, o] of GERCEK) { const n = noktaYeri(o, binde(x, y)); assert.ok(n, o); assert.equal(cizilen(n), o, `${o} ${x} ${y}`); assert.ok(Math.hypot(n.x - x * 100, n.y + y * 100) < 1.6, 'nokta yerinden oynamaz'); }
  const ters = (f: (x: number, y: number) => [number, number]) => GERCEK.filter(([x, y, o]) => yerdeki(binde(...f(x, y))) === o).length; assert.ok(ters((x, y) => [x, y]) >= 29); // iki ok tel üstünde
  for (const f of [(x: number, y: number) => [x, -y], (x: number, y: number) => [-x, y], (x: number, y: number) => [y, x], (x: number, y: number) => [x * 1.1, y * 1.1], (x: number, y: number) => [x * 0.9, y * 0.9]] as ((x: number, y: number) => [number, number])[]) assert.ok(ters(f) < 26, 'başka yön ya da ölçek tutmaz');
});
test('her bölümde 200 rastgele ok: nokta hep o bölümde', () => {
  let t = 99; const r = () => { t = (t * 48271) % 2147483647; return t / 2147483647; };
  for (const o of HEPSI) for (let i = 0; i < 200; i++) { const { x, y } = okYeri(o, r), n = noktaYeri(o, binde(x, y)); assert.ok(n, `${o} ${x} ${y}`); assert.equal(cizilen(n), o); }
});
test('tele değen ok içeri çekilir; uzaktaki, düzeltilmiş ve seken okta nokta yoktur', () => {
  for (const o of HEPSI.filter((x) => x !== '0')) for (const k of [0, 1, 2, 3, 4, 5, 6, 7]) { // her bölümün kenarında, 1 mm dışarıda
    const m = /^([DT]?)(\d+)$/.exec(o), i = m ? SAYI_SIRASI.indexOf(+m[2]) : -1, [r0, r1] = o === 'BULL' ? [0, HALKA.bull] : i < 0 ? [HALKA.bull, HALKA.dis] : m![1] === 'T' ? [HALKA.uc0, HALKA.uc1] : m![1] === 'D' ? [HALKA.c0, HALKA.c1] : [HALKA.uc1, HALKA.c0], a = (Math.max(0, i) * Math.PI) / 10 + (k % 3 - 1) * 0.1, R = k % 2 ? r1 + 0.55 : Math.max(0, r0 - 0.55), n = noktaYeri(o, binde((R * Math.sin(a)) / 100, (R * Math.cos(a)) / 100));
    assert.ok(n, `${o} ${k}`); assert.equal(cizilen(n), o, `${o} ${k}`);
  }
  assert.equal(noktaYeri('20', binde(0.0021, 0.6138)), null, 'T20 yerine 20 yazıldı'); assert.equal(noktaYeri('5', binde(0.0029, 0.3003)), null); assert.equal(noktaYeri('0', [0, 0]), null, 'seken ok'); assert.equal(noktaYeri('0', binde(0, 0.5)), null); assert.equal(noktaYeri('0', binde(0, 1.4)), null, 'tahtanın çok dışı'); assert.ok(noktaYeri('0', binde(0.8, 0.8)));
  for (const y of [null, undefined, [1, 2, 3], [0.5, 1], [9999, 0], ['1', 2]]) assert.equal(noktaYeri('20', y as Yer), null); assert.equal(noktaYeri(null, [0, 300]), null); assert.equal(noktaYeri('T25', [0, 300]), null);
});
test('konum listesi: ok sayısıyla aynı, tam sayı; değilse hiç yok sayılır', () => {
  assert.deepEqual(yerListesi([[1, 2], null], 2), [[1, 2], null]); for (const v of [null, [], [null], [[1, 2]], [[1, 2], [3, 1501]], [[1, 2], 'x']]) assert.equal(yerListesi(v, 2), null); assert.ok(yerMi([-1500, 1500])); assert.ok(!yerMi([NaN, 1]));
  assert.ok(Object.is(yerListesi([[-0, 5]], 1)![0]![0], 0));
});

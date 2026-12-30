import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GECIS, Gecis, gecisAni, type GecisAn } from '../src/ortak/istanbul/gecis';
import { macHesapla, type MacOlayi, type No } from '../src/ortak/istanbul/mac';
import type { Taraf } from '../src/ortak/istanbul/kurallar';

const an = (y: Partial<GecisAn>): GecisAn => ({ mac: 1, leg: 0, tur: 0, sira: 'ferhat', ok: 0, biten: null, ...y });
/** o an büyük görüntüde kimin tahtası var */
const kimde = (g: Gecis, t: number) => (t < g.bitis ? g.kim : null);

test('Birinci ve ikinci okta 1 saniye, üçüncüde 2,5 saniye; ok atılana kadar oyuncu', () => {
  const g = new Gecis(); g.isle(an({}), 0); g.isle(an({}), 5000); assert.equal(kimde(g, 5000), null);
  g.isle(an({ ok: 1 }), 6000); assert.equal(kimde(g, 6000), 'ferhat'); assert.equal(kimde(g, 6999), 'ferhat'); assert.equal(kimde(g, 7000), null);
  g.isle(an({ ok: 1 }), 6500); assert.equal(g.bitis, 7000, 'aynı ok süreyi uzatmaz');
  g.isle(an({ ok: 2 }), 9000); assert.equal(g.bitis, 10000); g.isle(an({ ok: 3 }), 12000); assert.equal(g.bitis, 14500);
  g.isle(an({ tur: 1, sira: 'volkan' }), 13000); assert.equal(kimde(g, 14000), 'ferhat', 'oklar erken toplansa da süre dolana kadar atanın tahtası'); assert.equal(kimde(g, 14500), null);
});
test('Hızlı oklarda süre baştan başlar; aynı anda gelen oklar tek geçiştir', () => {
  const g = new Gecis(); g.isle(an({}), 0); g.isle(an({ ok: 1 }), 1000); g.isle(an({ ok: 2 }), 1600); assert.equal(g.bitis, 2600); g.isle(an({ ok: 3 }), 2100); assert.equal(g.bitis, 4600);
  g.isle(an({ tur: 1, sira: 'volkan', ok: 2 }), 9000); assert.deepEqual([g.kim, g.bitis], ['volkan', 10000], 'iki ok bir haberde');
});
test('Okların toplanması, düzeltme ve geri alma geçiş başlatmaz', () => {
  const g = new Gecis(); g.isle(an({}), 0); g.isle(an({ ok: 1 }), 1000); g.isle(an({ ok: 2 }), 3000); g.isle(an({ ok: 1 }), 9000); g.isle(an({ ok: 2 }), 9500); assert.equal(kimde(g, 9500), null, 'silinip yeniden yazılan ok');
  g.isle(an({ ok: 0 }), 10000); g.isle(an({ tur: 1, sira: 'volkan' }), 10100); assert.equal(kimde(g, 10100), null, 'oklar toplandı');
  g.isle(an({ ok: 3 }), 12000); assert.equal(kimde(g, 12000), null, 'son tur geri alındı'); g.isle(an({ tur: 1, sira: 'volkan' }), 12500); assert.equal(kimde(g, 12500), null, 'yeniden yazıldı');
  g.isle(an({ tur: 1, sira: 'volkan', ok: 1 }), 14000); assert.equal(kimde(g, 14000), 'volkan', 'sonraki gerçek ok');
});
test('Leg bitiren ok: tahtada 2,5 saniye; canlı okun haberiyse süre okun geldiği andan sayılır', () => {
  let g = new Gecis(); g.isle(an({ tur: 6 }), 0); g.isle(an({ tur: 6, ok: 1 }), 1000); g.isle(an({ tur: 6, ok: 2 }), 4000); g.isle(an({ leg: 1, biten: 'ferhat', sira: 'volkan' }), 4300); assert.deepEqual([g.kim, g.bitis], ['ferhat', 6500]);
  g = new Gecis(); g.isle(an({ tur: 6 }), 0); g.isle(an({ tur: 6, ok: 1 }), 1000); g.isle(an({ leg: 1, biten: 'ferhat', sira: 'volkan' }), 4000); assert.deepEqual([g.kim, g.bitis], ['ferhat', 6500], 'bitiren okun canlı hâli görülmedi');
  g = new Gecis(); g.isle(an({ tur: 6 }), 0); for (let t = 7; t < 20; t++) g.isle(an({ tur: t, sira: t % 2 ? 'volkan' : 'ferhat' }), t * 1000); g.isle(an({ leg: 1, biten: 'ferhat' }), 30000); assert.equal(kimde(g, 30000), null, 'tuşla girilen maçta geçiş yok');
});
test('Bitiş geri alınıp yeniden yazılınca yeniden gösterilmez; sayfa açılınca tahtadaki eski oklar da', () => {
  const g = new Gecis(); g.isle(an({ tur: 4, ok: 3 }), 0); assert.equal(kimde(g, 0), null, 'ilk bakış'); g.isle(an({ tur: 5, sira: 'volkan', ok: 1 }), 5000); g.isle(an({ leg: 1, biten: 'volkan' }), 9000); assert.equal(kimde(g, 9000), 'volkan');
  g.isle(an({ tur: 5, sira: 'volkan' }), 20000); g.isle(an({ leg: 1, biten: 'volkan' }), 21000); assert.equal(kimde(g, 21000), null); g.isle(an({ mac: 2, ok: 2 }), 22000); assert.equal(kimde(g, 22000), null, 'yeni maç');
});
test('Okuyan ekranda tahta, ok videoya düşünce gelir; açıkken gelen ok beklemez', () => {
  const g = new Gecis(300); g.isle(an({}), 0); g.isle(an({ ok: 1 }), 1000); assert.deepEqual([g.bas, g.bitis], [1300, 2300]); g.isle(an({ ok: 2 }), 1900); assert.deepEqual([g.bas, g.bitis], [1300, 2900]); g.isle(an({ ok: 3 }), 5000); assert.deepEqual([g.bas, g.bitis], [5300, 7800]);
});
test('Üçüncü ok görülmeden tur kapandıysa süre 2,5 saniyeye tamamlanır; sonradan kapanan iki oklu tur geçiş başlatmaz', () => {
  let g = new Gecis(); g.isle(an({}), 0); g.isle(an({ ok: 2 }), 1000); g.isle(an({ tur: 1, sira: 'volkan' }), 2000); assert.deepEqual([g.kim, g.bitis], ['ferhat', 3500]);
  g = new Gecis(); g.isle(an({}), 0); g.isle(an({ ok: 2 }), 1000); g.isle(an({ tur: 1, sira: 'volkan' }), 6000); assert.equal(kimde(g, 6000), null, 'patlayan tur');
});
test('Uzun kopmadan dönüşte tahtadaki oklar geçiş başlatmaz', () => { const g = new Gecis(); g.isle(an({ ok: 1 }), 0); g.isle(an({ tur: 4, ok: 2 }), 60000); assert.equal(kimde(g, 60000), null); g.isle(an({ tur: 4, ok: 3 }), 61000); assert.equal(g.bitis, 61000 + GECIS.son); });

test('gecisAni: leg ve maç bitişi gerçek maç olaylarıyla', () => {
  const kim = (n: No): Taraf => (n === 1 ? 'ferhat' : 'volkan'), l: MacOlayi[] = [{ tur: 'mac-basladi', zaman: 0, oyuncular: ['Ferhat', 'Volkan'], baslayan: 1, puan: 101 }], bak = (ok = 0) => gecisAni(macHesapla(l), 7, ok, kim);
  assert.deepEqual(bak(1), { mac: 7, leg: 0, tur: 0, sira: 'ferhat', ok: 1, biten: null }); l.push({ tur: 'atis', zaman: 1, oyuncu: 1, puan: 61 }); assert.deepEqual([bak().tur, bak().sira], [1, 'volkan']); l.push({ tur: 'atis', zaman: 2, oyuncu: 2, puan: 60 }, { tur: 'atis', zaman: 3, oyuncu: 1, puan: 40 }, { tur: 'oyun-bitti', zaman: 4, oyuncu: 1, ok: 1 });
  assert.deepEqual(bak(), { mac: 7, leg: 1, tur: 0, sira: 'volkan', ok: 0, biten: 'ferhat' }); const g = new Gecis(); l.length = 4; g.isle(bak(), 0); l.push({ tur: 'atis', zaman: 3, oyuncu: 1, puan: 40 }); g.isle(bak(), 900); assert.equal(kimde(g, 900), null);
});

/** Tek tuşlu maçın yeni kuralları: sorulmayan bitiren ok, süren turun okları, kalıcı sohbet, sonradan düzeltme, değişiklik sözleri */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dokumAc, yaklasikLegler, type Dokum } from '../src/ortak/istanbul/dokum';
import { okDuzelt, sohbetKat, type Degisiklik, type SohbetMesaji } from '../src/ortak/istanbul/ek';
import { degisiklikYazi } from '../src/istanbul/arayuz/degisiklik';
import { kartHaklari } from '../src/ortak/istanbul/kurallar';

const D: Dokum = { s: 1, p: 501, l: [[1, 3, 180, 60, 180, 60, 101, 60, 40], [2, 3, 180, 60, 180, 60, 101, 60, 40]], y: [0, 1] };
test('bitiren ok sonradan düzelir: yaklaşık işareti kalkar, kazanan ve puanlar aynı kalır; az okla bitmeyen puan reddedilir', () => {
  assert.ok(dokumAc(D)); const y = okDuzelt(D, 0, 1) as Dokum; assert.deepEqual(yaklasikLegler(y), [1]); assert.equal(y.l[0][1], 1); assert.deepEqual([y.l[0][0], ...y.l[0].slice(2)], [D.l[0][0], ...D.l[0].slice(2)]); assert.deepEqual(dokumAc(y)!.oyunlar.map((o) => o.kazanan), dokumAc(D)!.oyunlar.map((o) => o.kazanan));
  assert.deepEqual(D.y, [0, 1], 'asıl kayıt değişmez'); assert.equal(okDuzelt({ ...D, l: [[1, 3, 180, 0, 180, 0, 141]] }, 0, 1), 'ok'); assert.equal(okDuzelt(D, 5, 1), 'yok'); assert.equal(okDuzelt(D, 0, 4), 'gecersiz'); assert.equal(okDuzelt({ ...D, x: [[0, 6, 'd']] }, 0, 1), 'ozel');
  const z = okDuzelt(y, 1, 2) as Dokum; assert.equal('y' in z, false, 'yaklaşık leg kalmayınca alan da kalkar');
});
test('tek okla bitiriş kartı yaklaşık kayıtla verilmez, kesin bilinince verilir', () => {
  const tek = (d: Dokum) => kartHaklari(dokumAc(d)!.oyunlar).filter((x) => x.neden === 'tek-ok').length; const y: Dokum = { s: 1, p: 501, l: [[1, 3, 100, 60, 100, 60, 100, 60, 100, 60, 61, 26, 40]], y: [0] };
  assert.equal(tek(y), 0); assert.equal(tek(okDuzelt(y, 0, 1) as Dokum), 1);
});
test('sohbet: yeniler eklenir, silinen gider, bilinen leg skoru kaybolmaz', () => {
  const m = (no: number, l: [number, number] | null = null): SohbetMesaji => ({ no, ad: 'Ada', t: 'ferhat', y: `m${no}`, an: no, l }); const a = sohbetKat([], [m(2), m(1, [1, 0])]); assert.deepEqual(a.map((x) => x.no), [1, 2]);
  assert.deepEqual(sohbetKat(a, [m(1), m(3)], [2]).map((x) => [x.no, x.l]), [[1, [1, 0]], [3, null]]);
});
test('değişiklik sözleri: kim, neyi, eskisi ve yenisi; hiçbiri boş kalmaz', () => {
  const y = (x: Partial<Degisiklik>) => degisiklikYazi({ id: 1, an: 0, kim: 'volkan', tur: 'mac-skor', b: Date.parse('2026-12-20T18:00:00Z'), eski: null, yeni: null, ...x });
  assert.deepEqual(y({ eski: { skor2: 3 }, yeni: { skor2: 4 } }), { metin: 'Volkan bitmiş bir setin kaydını değiştirdi', ek: '20 Aralık 21:00 seti: 2. oyuncunun skoru 3 yerine 4' }); assert.match(y({ eski: { oyun_ucreti: 1000 }, yeni: { oyun_ucreti: 1500 } }).ek, /tutar 1\.000 TL yerine 1\.500 TL/);
  assert.equal(y({ tur: 'seri-odendi', b: null, yeni: { odendi: true, no: 6 } }).metin, 'Volkan 6. seriyi ödendi yaptı'); assert.equal(y({ tur: 'ok-duzelt', eski: { o: 1, ok: 3 }, yeni: { o: 1, ok: 1 } }).metin, 'Volkan 2. leg’i bitiren oku düzeltti'); assert.match(y({ tur: 'mesaj-sil', eski: { ad: 'Can', y: 'selam' } }).ek, /Can: selam/);
  for (const tur of ['mac-sil', 'mac-geri', 'mac-skor', 'mac-ekle', 'seri-odendi', 'seri-deger', 'ok-duzelt', 'mesaj-sil', 'eski-ekle', 'eski-sil', 'eski-odendi'] as const) assert.ok(y({ tur, kim: null }).metin.length > 10, tur);
});

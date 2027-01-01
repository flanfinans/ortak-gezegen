import assert from 'node:assert/strict'; import { test } from 'node:test';
import './taklit-pencere';
import { EMNIYET, izDinle, izGeldi, izSifirla, okumali } from '../src/istanbul/iz';
import { kopru } from '../src/kopru';

const k = kopru as unknown as { istek: unknown; yetenek: unknown };
const kur = (cevap: () => unknown, canli = true) => { let n = 0; k.yetenek = (a: string) => a === 'canli' && canli; k.istek = async (ad: string) => { n++; assert.equal(ad, 'canli-bak'); return cevap(); }; izSifirla(); return () => n; };

test('imza: yalnız dart ve hamle parçası değişince haber verilir', () => {
  kur(() => ({})); let n = 0; const birak = izDinle(() => n++);
  izGeldi('a.b.c.d'); assert.equal(n, 1, 'ilk imza: açılışta kaçan değişiklik kalmasın'); izGeldi('a.b.x.y'); izGeldi('a.b.c.d'); assert.equal(n, 1);
  izGeldi('a.e.c.d'); izGeldi('z.e.c.d'); assert.equal(n, 3); izGeldi(undefined); izGeldi(5); izGeldi(''); assert.equal(n, 3); birak(); izGeldi('q.q.q.q'); assert.equal(n, 3);
});
test('imza tazeyse kayıt istenmez, soru da gitmez; emniyet süresi dolunca okunur', async () => {
  const soru = kur(() => ({ iz: 'a.b.c.d' })); const t = 1_000_000; izGeldi('a.b.c.d', t);
  assert.equal(await okumali(t, () => t + 5_000), false); assert.equal(soru(), 0);
  assert.equal(await okumali(t, () => t + EMNIYET + 1), true); assert.equal(soru(), 0);
  assert.equal(await okumali(t, () => t + 30_000), false, 'canlı maç sorulmuyorsa küçük soru'); assert.equal(soru(), 1);
  assert.equal(await okumali(t, () => t + 33_000, 2_500), false); assert.equal(soru(), 2);
});
test('imza yoksa (eski veritabanı, eski panel, kopuk bağlantı) eskisi gibi okunur', async () => {
  const t = 5_000_000; let soru = kur(() => ({ simdi: 1, mac: null })); for (let n = 0; n < 5; n++) assert.equal(await okumali(t, () => t + n * 6_000), true); assert.equal(soru(), 1, 'boşuna sorulmaz');
  soru = kur(() => ({ iz: 'a.b.c.d' }), false); assert.equal(await okumali(t, () => t), true); assert.equal(soru(), 0);
  kur(() => { throw new Error('kopuk'); }); assert.equal(await okumali(t, () => t), true);
});

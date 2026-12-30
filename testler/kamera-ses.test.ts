import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mTusu } from '../src/kamera/mTusu';
import { sesListesi } from '../src/ortak/istanbul/kamera';
import { sesMaddesi } from '../src/istanbul/mac/hazirOlus';

const T = (o: Partial<Parameters<typeof mTusu>[0]> = {}) => ({ key: 'm', repeat: false, metaKey: false, ctrlKey: false, altKey: false, target: null, ...o });
const yazi = { closest: () => ({}) } as unknown as EventTarget;
test('M tuşu: tek basış; basılı tutmak, Cmd, Ctrl, Alt ve yazı alanı sayılmaz', () => {
  assert.equal(mTusu(T()), true); assert.equal(mTusu(T({ key: 'M' })), true);
  for (const o of [{ repeat: true }, { metaKey: true }, { ctrlKey: true }, { altKey: true }, { target: yazi }, { key: 'n' }]) assert.equal(mTusu(T(o)), false, JSON.stringify(Object.keys(o)));
});
test('ses listesi: oyuncu başına tek ses, bozuk kayıt ve başka kişi alınmaz', () => {
  const iz = 'abcdefghijklmnop'; assert.deepEqual(sesListesi([{ kim: 'ferhat', iz }, { kim: 'ferhat', iz: iz + 'q' }, { kim: 'seyirci', iz }, { kim: 'volkan', iz: '<' }, null, { kim: 'volkan', iz }]), [{ kim: 'ferhat', iz }, { kim: 'volkan', iz }]); assert.deepEqual(sesListesi('x'), []);
});
test('hazırlık satırı: ses yayında ya da oyuncu kendi kapattıysa tamam, izin yoksa nedeni yazar', () => {
  const y = (ses: string) => ({ l: [{ ses }] }) as unknown as Parameters<typeof sesMaddesi>[1];
  assert.equal(sesMaddesi('ferhat', null, null, { var: true } as never).hal, 'tamam'); assert.equal(sesMaddesi('ferhat', y('izin'), null, null).not, 'mikrofon izni verilmemiş'); assert.equal(sesMaddesi('ferhat', y('yok'), null, null).not, 'mikrofon yok'); assert.equal(sesMaddesi('ferhat', y('bekliyor'), null, null).hal, 'bekliyor');
});

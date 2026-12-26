/** Sıradaki maç ilanı: hangi plan, ne kadar kaldı. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ILAN_SONRA, kalanYazi, siradakiPlan } from '../src/istanbul/mac/ilan';

const T = Date.UTC(2026, 11, 26, 10), DK = 60_000;
test('en yakın plan seçilir; saati bir saatten fazla geçen ilan kalkar', () => {
  assert.equal(siradakiPlan([], T), null);
  assert.equal(siradakiPlan([{ saat: T + 9 * DK }, { saat: T + 5 * DK }], T)!.saat, T + 5 * DK);
  assert.equal(siradakiPlan([{ saat: T - 10 * DK }], T)!.saat, T - 10 * DK);
  assert.equal(siradakiPlan([{ saat: T - ILAN_SONRA - 1 }], T), null);
});
test('kalan süre', () => {
  for (const [dk, y] of [[0, 'Başlamak üzere'], [42, '42 dakika kaldı'], [60, '1 saat kaldı'], [478, '7 saat 58 dakika kaldı'], [1440, '1 gün kaldı'], [1500, '1 gün 1 saat kaldı'], [7200, '5 gün kaldı']] as const) assert.equal(kalanYazi(T + dk * DK, T), y);
});

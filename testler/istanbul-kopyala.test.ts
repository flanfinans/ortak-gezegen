import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paylasNotu } from '../src/istanbul/mac/kopyala.ts';

test('panel kopyalayamasa da modül kopyaladıysa başarı yazılır', () => {
  assert.match(paylasNotu('olmadi', true), /kopyalandı/);
  assert.match(paylasNotu('kopyalandi', false), /kopyalandı/);
  assert.match(paylasNotu('olmadi', false), /kopyalanamadı/);
  assert.equal(paylasNotu('paylasildi', true), '');
  assert.match(paylasNotu('secenek', true), /ayrıca/);
  assert.equal(paylasNotu('secenek', false), '');
});

/** Vektör dosyası güncel mi: kurallar.ts değiştiyse `node scripts/istanbul-vektor.mjs` yeniden çalıştırılmalı. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RED_METNI, hesapla } from '../src/ortak/istanbul/kurallar';

test('vektör dosyası güncel kurallarla aynı sonucu veriyor', () => {
  const v = JSON.parse(readFileSync('testler/istanbul-vektorler.json', 'utf8'));
  assert.ok(v.vakalar.length >= 40);
  assert.deepEqual(v.redMetni, RED_METNI);
  for (const x of v.vakalar) assert.deepEqual(hesapla(x.girdi, v.semtler, v.simgeler, x.oranlar ?? v.oranlar), x.beklenen, x.ad);
});

test('panelin Python kuralları aynı vektörlerle geçiyor', async () => {
  const { spawnSync } = await import('node:child_process');
  const s = spawnSync('python3', ['-B', 'testler/istanbul_vektor_testi.py'], { encoding: 'utf8' });
  assert.equal(s.status, 0, s.stderr);
});

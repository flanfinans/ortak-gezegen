/** Arayüzün olaylardan kurduğu görünüm, kural motorunun hesabıyla birebir aynı olmalı. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hesapla, kiraToplami, SEMTLER, type Taraf } from '../src/ortak/istanbul/kurallar';
import { tarafNo, varlikOzeti, yansit } from '../src/istanbul/arayuz/mantik';
import { denemeVerisi } from '../deneme/veri';
test('yansıtılan görünüm = hesaplanan durum', () => {
  const d = hesapla(denemeVerisi()), g = yansit(d.olaylar);
  SEMTLER.forEach((s, i) => { const x = d.semtler[s.id]; assert.equal(g.sahip[i], x.sahip ? tarafNo(x.sahip) : 0, s.id); assert.equal(g.kapilan[i], x.kapilan, s.id); });
  assert.deepEqual(g.bakiye, d.bakiye); assert.deepEqual(g.simge, d.simgeler);
  for (const t of ['ferhat', 'volkan'] as Taraf[]) assert.equal(varlikOzeti(g, t).kira, kiraToplami(d, t));
});

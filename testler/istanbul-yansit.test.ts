/** Arayüzün olaylardan kurduğu görünüm, kural motorunun hesabıyla birebir aynı olmalı. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hesapla, kiraToplami, SEMTLER, type Taraf } from '../src/ortak/istanbul/kurallar';
import { renkler, tarafNo, varlikOzeti, yansit } from '../src/istanbul/arayuz/mantik';
import { denemeVerisi } from '../deneme/veri';
test('yansıtılan görünüm = hesaplanan durum', () => {
  const d = hesapla(denemeVerisi()), g = yansit(d.olaylar), r = renkler(g);
  SEMTLER.forEach((s, i) => { const x = d.semtler[s.id]; assert.deepEqual([g.f[i], g.v[i], g.ev[i]], [x.ferhat, x.volkan, x.ev ?? 0], s.id); assert.equal(r[i], x.sahip ? tarafNo(x.sahip) : x.ferhat && x.volkan ? 3 : 0, s.id); });
  assert.deepEqual(g.bakiye, d.bakiye); assert.deepEqual(g.simge, d.simgeler); assert.deepEqual(g.evler, d.evler); assert.equal(g.baskan, d.baskan);
  for (const t of ['ferhat', 'volkan'] as Taraf[]) assert.equal(varlikOzeti(g, t, d).kira, kiraToplami(d, t));
});

/** Arayüzün olaylardan kurduğu görünüm, kural motorunun hesabıyla birebir aynı olmalı. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hesapla, kiraToplami, SEMTLER, type Taraf } from '../src/ortak/istanbul/kurallar';
import { renkler, tarafNo, varlikOzeti, yansit, gunGeliri, kiraAraligi, sonGunler, yarinGeliri } from '../src/istanbul/arayuz/mantik';
import { denemeVerisi } from '../deneme/veri';
test('yansıtılan görünüm = hesaplanan durum', () => {
  const d = hesapla(denemeVerisi()), g = yansit(d.olaylar), r = renkler(g);
  SEMTLER.forEach((s, i) => { const x = d.semtler[s.id]; assert.deepEqual([g.f[i], g.v[i], g.ev[i]], [x.ferhat, x.volkan, x.ev ?? 0], s.id); assert.equal(r[i], x.sahip ? tarafNo(x.sahip) : x.ferhat && x.volkan ? 3 : 0, s.id); });
  assert.deepEqual(g.bakiye, d.bakiye); assert.deepEqual(g.simge, d.simgeler); assert.deepEqual(g.evler, d.evler); assert.equal(g.baskan, d.baskan);
  for (const t of ['ferhat', 'volkan'] as Taraf[]) assert.equal(varlikOzeti(g, t, d).kira, kiraToplami(d, t));
});

test('şahsi kart: günün geliri, birikim ve yarın beklenen, kasaya giren kirayla aynıdır', () => {
  const v = denemeVerisi(Date.parse('2027-02-03T12:00:00Z')), simdi = Date.parse('2027-02-03T12:00:00Z'), bugun = hesapla({ ...v, simdi }), yarin = hesapla({ ...v, simdi: simdi + 86_400_000 }), once = hesapla({ ...v, simdi: simdi + 3 * 86_400_000 }); assert.ok(bugun.baskan, 'vergili örnek');
  for (const t of ['ferhat', 'volkan'] as const) { const g = sonGunler(yarin.olaylar, simdi + 86_400_000); assert.equal(g.length, 7); assert.equal(g[6].gun, '2027-02-04'); assert.equal(gunGeliri(g[6].o!, t).net, yarin.bakiye[t] - bugun.bakiye[t]); assert.equal(yarinGeliri(bugun, simdi, t).net, gunGeliri(g[6].o!, t).net); assert.equal(kiraAraligi(once.olaylar, bugun.olaylar.length, once.olaylar.length, t), once.bakiye[t] - bugun.bakiye[t]); }
  assert.deepEqual(sonGunler([], simdi), []);
});

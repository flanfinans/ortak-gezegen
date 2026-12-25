/** Yerel deneme verisi kurallardan reddedilmeden geçiyor ve istenen görünümü veriyor mu. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hesapla, an } from '../src/ortak/istanbul/kurallar';
import { dartSerileriHesapla } from '../src/ortak/dart';
import { denemeVerisi } from '../deneme/veri';

test('deneme verisi: reddedilen kayıt yok, seriler, semtler, oteller, düellolar ve yapılar yerinde', () => {
  let cizgili = 0;
  for (const simdi of [Date.parse('2026-12-24T01:00:00+03:00'), Date.parse('2026-12-24T09:00:00+03:00'), Date.parse('2027-02-01T12:00:00Z'), Date.parse('2026-12-20T00:00:00Z'), ...Array.from({ length: 24 }, (_, i) => Date.parse('2026-12-25T00:10:00Z') + i * 9_371_000)]) {
    const a = denemeVerisi(simdi), d = hesapla(a);
    assert.deepEqual(d.reddedilen, []);
    assert.equal(d.sayilanMac, 50);
    const seriler = dartSerileriHesapla(a.seriler, a.maclar);
    assert.deepEqual(seriler.map((s) => s.durum), ['bitti', 'bitti', 'bitti', 'bitti', 'bitti', 'suruyor']);
    const semtler = Object.values(d.semtler);
    const f = semtler.filter((s) => s.sahip === 'ferhat').length, v = semtler.filter((s) => s.sahip === 'volkan').length;
    assert.ok(f >= 8 && v >= 8, `semt sayıları ${f}/${v}`);
    assert.ok(d.evler.ferhat && d.evler.volkan); if (semtler.some((x) => !x.sahip && x.ferhat && x.volkan)) cizgili++;
    for (const t of ['otel-duello', 'ozel-leg', 'buyuk-mac', 'al', 'atis'] as const) assert.ok(d.olaylar.some((x) => x.tur === t), t);
    assert.ok(Object.keys(d.simgeler).length >= 5);
    for (const m of a.maclar) assert.ok(an(m.baslangic) < an(m.bitis));
  }
  assert.ok(cizgili >= 14, `çizgili semt olan örnek: ${cizgili}`);
});

/** Yerel deneme verisi kurallardan reddedilmeden geçiyor ve istenen görünümü veriyor mu. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hesapla, an } from '../src/ortak/istanbul/kurallar';
import { dartSerileriHesapla } from '../src/ortak/dart';
import { denemeVerisi } from '../deneme/veri';

test('deneme verisi: reddedilen kayıt yok, seriler, semtler, oteller, düellolar ve bekleyen ödül yerinde', () => {
  for (const simdi of [Date.parse('2026-12-24T01:00:00+03:00'), Date.parse('2026-12-24T09:00:00+03:00'), Date.parse('2027-02-01T12:00:00Z'), Date.parse('2026-12-20T00:00:00Z')]) {
    const a = denemeVerisi(simdi), d = hesapla(a);
    assert.deepEqual(d.reddedilen, []);
    assert.equal(d.sayilanMac, 50);
    const seriler = dartSerileriHesapla(a.seriler, a.maclar);
    assert.deepEqual(seriler.map((s) => s.durum), ['bitti', 'bitti', 'bitti', 'bitti', 'bitti', 'suruyor']);
    const semtler = Object.values(d.semtler);
    const f = semtler.filter((s) => s.sahip === 'ferhat').length, v = semtler.filter((s) => s.sahip === 'volkan').length;
    assert.ok(f >= 18 && v >= 18, `semt sayıları ${f}/${v}`);
    const kapilan = semtler.filter((s) => s.kapilan > 0).length;
    assert.ok(kapilan >= 6 && kapilan <= 8, `kapılmış semt ${kapilan}`);
    assert.equal(d.olaylar.filter((x) => x.tur === 'duello').length, 1);
    assert.equal(d.duello?.istenen, 'bebek');
    assert.equal(d.haklar.filter((x) => x.tur === 'odul').length, 1);
    assert.equal(Object.keys(d.simgeler).length, 5);
    for (const m of a.maclar) assert.ok(an(m.baslangic) < an(m.bitis));
  }
});

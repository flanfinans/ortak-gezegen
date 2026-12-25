/** Semtlerin binaları: gerçek otel adları ve kalan apartmanlar. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import veri from '../src/ortak/istanbul/oteller.json';
import { ORANLAR, SEMTLER, apartmanKirasi, binaKirasi, otelKirasi, otelPayi, otelSayisi } from '../src/ortak/istanbul/kurallar';
import { binaSozu, binalar, siradakiler } from '../src/istanbul/arayuz/oteller';

test('her semtin bina sayısı kadar yeri var, hiçbir otel adı iki kez geçmiyor', () => {
  const o = veri.oteller as Record<string, (string | null)[]>, adlar: string[] = []; assert.equal(Object.keys(o).length, SEMTLER.length);
  for (const s of SEMTLER) { assert.equal(o[s.id].length, otelSayisi(s), s.id); adlar.push(...o[s.id].filter((x): x is string => !!x).map((x) => x.toLocaleLowerCase('tr'))); }
  assert.equal(new Set(adlar).size, adlar.length); assert.ok(adlar.length > 700);
});
test('sahiplik numaraya göre bölünür; otel ve apartman sayısı her durumda tamdır', () => {
  for (const s of SEMTLER) { const n = otelSayisi(s), say = (l: { oteller: string[]; apartman: number }) => l.oteller.length + l.apartman, [f, v, b] = binalar(s.id, 2, 1, n);
    assert.deepEqual([f.kim, say(f), v.kim, say(v), b.kim, say(b)], ['ferhat', 2, 'volkan', 1, null, n - 3]);
    for (const k of ['ferhat', 'volkan'] as const) { const x = siradakiler(s.id, k, 2, 1, n, 1), y = binalar(s.id, k === 'ferhat' ? 3 : 2, k === 'volkan' ? 2 : 1, n).find((q) => q.kim === k)!; assert.equal(say(x), 1); assert.ok(x.oteller.every((a) => y.oteller.includes(a))); } }
  assert.equal(binaSozu({ oteller: ['Bebek Hotel'], apartman: 2 }), 'Bebek Hotel · 2 apartman');
});
test('kuralların otel payı ekrandaki adlarla aynı; apartman kirası semtin gerçek kirasını izler', () => {
  for (const s of SEMTLER) { const N = otelSayisi(s); for (let n = 0; n <= N; n++) { assert.equal(otelPayi(s, 'ferhat', n), binalar(s.id, n, 0, N)[0].oteller.length, s.id); assert.equal(otelPayi(s, 'volkan', n), binalar(s.id, 0, n, N)[1].oteller.length, s.id); } }
  const S = (id: string) => SEMTLER.find((x) => x.id === id)!, k = (id: string) => apartmanKirasi(S(id)); assert.ok(SEMTLER.every((s) => s.kira! > 200 && s.kira! < 1500));
  assert.ok(k('bebek') > k('moda') && k('moda') > k('beykoz') && k('beykoz') >= k('esenyurt')); assert.equal(binaKirasi(S('bebek'), 'ferhat', 7), otelKirasi(S('bebek')) + 6 * k('bebek'));
  assert.equal(apartmanKirasi(S('bebek'), ORANLAR, Date.parse('2026-12-26T00:00:00+03:00') * 1000), otelKirasi(S('bebek')));
});

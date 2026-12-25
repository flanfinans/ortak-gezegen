/** Saatlik olağan trafik: dilimler Türkiye saatiyle, köprü ve Mecidiyeköy iş çıkışında sıkışık, gece boş; saat başında sıçrama yok. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ac, oku } from '../src/istanbul/motor/veri';
import { Trafik, dilim } from '../src/istanbul/motor/trafik';
import { yerel } from '../src/ortak/istanbul/konum';

const ham = readFileSync('varliklar/trafik.bin'), an = (s: string) => Date.parse(`${s}+03:00`), yer = (e: number, b: number) => { const q = yerel(e, b); return [q.x, q.z]; };
const T = new Trafik(oku<{ n: number }>(await ac(new Uint8Array(ham).buffer)));
const oku1 = (s: string, p: number[]) => { T.an(an(s)); return T.akis(p); };

test('gün türü ve saat Türkiye saatiyle bulunur', () => {
  assert.equal(dilim(an('2026-12-25T18:30:00')), 24 + 18); assert.equal(dilim(an('2026-12-26T00:05:00')), 48); assert.equal(dilim(an('2026-12-27T23:59:00')), 72 + 23); assert.equal(dilim(an('2026-12-28T00:00:00')), 0);
});
test('iş çıkışı sıkışık, gece ve pazar sabahı boş', () => {
  for (const [ad, p] of [['Mecidiyeköy', yer(41.0665, 28.9935)], ['15 Temmuz Köprüsü', yer(41.0456, 29.0342)], ['FSM Köprüsü', yer(41.0912, 29.0617)]] as const) {
    const c = oku1('2026-12-25T18:30:00', p), g = oku1('2026-12-24T03:30:00', p), z = oku1('2026-12-27T08:30:00', p);
    assert.ok(c.dolu > 0.8 && c.hiz < 0.7, `${ad} cuma ${JSON.stringify(c)}`); assert.ok(g.dolu < 0.35 && g.hiz > c.hiz, `${ad} gece ${JSON.stringify(g)}`); assert.ok(z.dolu < c.dolu && z.hiz > c.hiz, `${ad} pazar ${JSON.stringify(z)}`);
  }
});
test('saat başında sıçramaz; kaydı olmayan yer şehir ortalamasını alır', () => {
  const p = yer(41.0665, 28.9935), a = oku1('2026-12-25T17:59:00', p), b = oku1('2026-12-25T18:00:00', p); assert.ok(Math.abs(a.hiz - b.hiz) < 0.03 && Math.abs(a.dolu - b.dolu) < 0.03);
  const d = oku1('2026-12-25T18:30:00', [60000, -60000]); assert.ok(d.dolu > 0.5 && d.dolu < 1 && d.hiz > 0.4 && d.hiz < 1); const n = T.no; T.an(0); assert.equal(T.no, n + 1);
});

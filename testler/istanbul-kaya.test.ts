/** Gezegenlerin yörüngesindeki skor kayaları: hangi sayı, hangi biçim. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { seriSkoru } from '../src/istanbul/arayuz/seriler';
import { oyalan, rakamKayasi } from '../src/sahne/skorKayasi';
import { ORANLAR } from '../src/ortak/istanbul/kurallar';

const { ferhat: F, volkan: V } = ORANLAR.oyuncular, saat = (i: number) => new Date(Date.UTC(2026, 11, 26, 10 + i)).toISOString();
const seri = (id: string, no: number, ters = false) => ({ id, no, oyuncu1: ters ? V : F, oyuncu2: ters ? F : V, macDegeri: 1000, odendi: false, odemeTarihi: null, odeyen: null, olusturan: F, olusturmaZamani: saat(0) });
const set = (s: string, i: number, k: string) => ({ id: `${s}${i}`, seriId: s, oyuncu1: F, oyuncu2: V, skor1: k === F ? 5 : 2, skor2: k === F ? 2 : 5, oyunlar: [], kazanan: k, kaybeden: k === F ? V : F, baslangic: saat(i), bitis: saat(i), planlananBitis: null, sureSn: 60, ekleyen: F, silindi: false, silen: null, silmeZamani: null });
const k = (seriler: unknown[], maclar: unknown[]) => ({ seriler, maclar, durum: { eskiler: [] } }) as unknown as Parameters<typeof seriSkoru>[0];

test('kayalar süren serinin set skorunu gösterir', () => {
  assert.deepEqual(seriSkoru(k([seri('a', 1)], [F, F, V, F, F].map((x, i) => set('a', i, x)))), { ferhat: 4, volkan: 1 });
  assert.deepEqual(seriSkoru(k([], [])), { ferhat: 0, volkan: 0 });
});
test('seri bitince yenisi başlayana dek son skor kalır; oyuncu sırası karışmaz', () => {
  const m = [F, F, V, F, F, F].map((x, i) => set('a', i, x));
  assert.deepEqual(seriSkoru(k([seri('a', 1, true)], m)), { ferhat: 5, volkan: 1 });
  assert.deepEqual(seriSkoru(k([seri('a', 1, true), seri('b', 2)], [...m, set('b', 8, V)])), { ferhat: 0, volkan: 1 });
});
test('her rakamın kayası kapalı ve ölçüsünde', () => {
  for (let n = 0; n <= 5; n++) {
    const g = rakamKayasi(n, 0.062, 57), ix = g.getIndex()!.array, kenar = new Map<string, number>(); g.computeBoundingBox(); const b = g.boundingBox!;
    assert.ok(b.max.y - b.min.y > 1.7 && b.max.y - b.min.y < 2.45 && b.max.x < 0.92 && b.min.x > -0.92, `rakam ${n}`);
    for (let i = 0; i < ix.length; i += 3) for (const [a, c] of [[0, 1], [1, 2], [2, 0]]) { const p = ix[i + a], q = ix[i + c], s = p < q ? `${p}|${q}` : `${q}|${p}`; kenar.set(s, (kenar.get(s) ?? 0) + (p < q ? 1 : -1)); }
    assert.ok([...kenar.values()].every((v) => v === 0), `rakam ${n} açık kenar`);
  }
});
test('kaya önde oyalanır', () => { assert.ok(oyalan(0.5) < 0.25 && Math.abs(oyalan(Math.PI) - Math.PI) < 1e-9); });

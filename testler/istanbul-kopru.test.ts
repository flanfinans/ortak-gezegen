/** Köprü uçları: araçların gittiği yol bağlantı yollarıyla birlikte kesintisizdir ve hiçbir yerde dikleşmez. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KOPRU_BILGI } from '../src/istanbul/simge/kopruler';

test('üç Boğaz köprüsünün iki ucunda bağlantı yolu var, eğim en çok yüzde 14', () => {
  const l = Object.entries(KOPRU_BILGI).filter(([, b]) => b.yol); assert.equal(l.length, 3);
  for (const [id, b] of l) {
    const { uc: [p, q], y } = b.yol!, L = Math.hypot(q[0] - p[0], q[1] - p[1]), [u, w] = b.uclar, U = Math.hypot(w[0] - u[0], w[1] - u[1]); assert.ok(L > U + 100, id);
    for (let i = 1; i <= 600; i++) assert.ok(Math.abs(y(i / 600) - y((i - 1) / 600)) / (L / 600) < 0.14, `${id} ${i}`);
    const bas = Math.hypot(u[0] - p[0], u[1] - p[1]) / L; assert.ok(Math.abs(y(bas) - b.tabliyeY(0)) < 0.05 && Math.abs(y(bas + U / L) - b.tabliyeY(1)) < 0.05, `${id} ek yeri`);
  }
});

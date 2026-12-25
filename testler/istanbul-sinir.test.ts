/** Göztepe Parkı çevresi Göztepe'nin; Caddebostan tek parça kalır, her semtin otel binaları kendi sınırında. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { oku, type GenelBilgi } from '../src/istanbul/motor/veri';

const b = gunzipSync(readFileSync('varliklar/genel.bin')), g = oku<GenelBilgi>(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer), { ix, iz } = g.b, id = g.d.id, S = (ad: string) => g.b.semt.indexOf(ad) + 1;
const yer = (x: number, z: number) => id[Math.round((z + 64000) / 62.5) * ix + Math.round((x + 88000) / 62.5)];
test('park ve doğusu Göztepe, merkez ve sahil Caddebostan', () => {
  for (const [x, z] of [[3610, 8384], [3700, 8560], [3900, 8700]]) assert.equal(yer(x, z), S('goztepe'), `${x},${z}`);
  for (const [x, z] of [[4240, 8640], [4108, 8744], [3250, 8400], [3800, 8950]]) assert.equal(yer(x, z), S('caddebostan'), `${x},${z}`);
});
test('Caddebostan ve Göztepe tek parça; Caddebostan otelleri kendi sınırında', () => {
  for (const ad of ['caddebostan', 'goztepe']) { const n = S(ad), l: number[] = []; for (let i = 0; i < ix * iz; i++) if (id[i] === n) l.push(i); const gor = new Set([l[0]]), k = [l[0]]; while (k.length) { const q = k.pop()!; for (const a of [q - 1, q + 1, q - ix, q + ix, q - ix - 1, q - ix + 1, q + ix - 1, q + ix + 1]) if (id[a] === n && !gor.has(a)) { gor.add(a); k.push(a); } } assert.ok(gor.size > l.length * 0.97, `${ad} ${gor.size}/${l.length}`); }
  const o = g.d.ot, no: number[] = []; for (let i = 0; i < o.length; i += 9) if (o[i] === S('caddebostan') - 1) { no.push(o[i + 1]); assert.equal(yer(o[i + 2], o[i + 3]), S('caddebostan')); } assert.deepEqual(no.sort((a, c) => a - c), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

/** Basit ikili kap: [u32 başlık boyu][JSON başlık][4 hizalı bölümler]; gzip'li yazılır. Okuyan: src/istanbul/motor/ikili.ts */
import { gzipSync } from 'node:zlib';
const TUR = [[Uint8Array, 'u1'], [Int8Array, 'i1'], [Uint16Array, 'u2'], [Int16Array, 'i2'], [Uint32Array, 'u4'], [Int32Array, 'i4'], [Float32Array, 'f4']];
export function kapla(bilgi, dizi) {
  const b = {}; let o = 0; const p = []; for (const [k, v] of Object.entries(dizi)) { if (!v) continue; o = (o + 3) & ~3; const t = TUR.find(([T]) => v instanceof T)[1]; b[k] = [t, o, v.length]; p.push([o, v]); o += v.byteLength; }
  const h = Buffer.from(JSON.stringify({ ...bilgi, _: b })); const bas = 4 + h.length, hz = (bas + 3) & ~3, s = Buffer.alloc(hz + o); s.writeUInt32LE(h.length, 0); h.copy(s, 4); for (const [q, v] of p) Buffer.from(v.buffer, v.byteOffset, v.byteLength).copy(s, hz + q); return gzipSync(s, { level: 9 });
}
/** Köşe çiftlerini fark olarak saklar (çizgi başına ilk köşe mutlak) */
export const farkla = (l, S) => { const o = []; for (const g of l) { let px = 0, pz = 0; for (let i = 0; i < g.length; i += 2) { const x = Math.round(g[i] * S), z = Math.round(g[i + 1] * S); o.push(x - px, z - pz); px = x; pz = z; } } return o; };

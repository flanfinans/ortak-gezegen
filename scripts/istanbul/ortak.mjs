/** İstanbul derleme betiklerinin ortak işlevleri: yerel izdüşüm (metre), çokgen işlemleri, veri okuma. */
import v8 from 'node:v8';
import { readFileSync } from 'node:fs';
export const LAT0 = 41.045, LON0 = 29.015, KX = 111320 * Math.cos((LAT0 * Math.PI) / 180), KZ = 111050;
/** x: doğu, z: güney (metre) */
export const xz = (lat, lon) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
export const xz7 = (g) => { const o = new Float64Array(g.length); for (let i = 0; i < g.length; i += 2) { o[i] = (g[i] / 1e7 - LON0) * KX; o[i + 1] = -(g[i + 1] / 1e7 - LAT0) * KZ; } return o; };
export const alan = (h) => { let a = 0; for (let i = 0, n = h.length, j = n - 2; i < n; j = i, i += 2) a += h[j] * h[i + 1] - h[i] * h[j + 1]; return a / 2; };
export const icinde = (h, x, z) => { let c = false; for (let i = 0, n = h.length, j = n - 2; i < n; j = i, i += 2) { const a = h[i + 1], b = h[j + 1]; if (a > z !== b > z && x < ((h[j] - h[i]) * (z - a)) / (b - a) + h[i]) c = !c; } return c; };
export const icindeCok = (hal, x, z) => { let c = false; for (const h of hal) if (icinde(h, x, z)) c = !c; return c; };
export const merkez = (h) => { let a = 0, x = 0, z = 0; const ox = h[0], oz = h[1]; for (let i = 0, n = h.length, j = n - 2; i < n; j = i, i += 2) { const k = (h[j] - ox) * (h[i + 1] - oz) - (h[i] - ox) * (h[j + 1] - oz); a += k; x += (h[j] + h[i] - 2 * ox) * k; z += (h[j + 1] + h[i + 1] - 2 * oz) * k; } return Math.abs(a) < 1e-6 ? [ox, oz] : [ox + x / (3 * a), oz + z / (3 * a)]; };
export const kutu = (h) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < h.length; i += 2) { a = Math.min(a, h[i]); c = Math.max(c, h[i]); b = Math.min(b, h[i + 1]); d = Math.max(d, h[i + 1]); } return [a, b, c, d]; };
export const osm = () => v8.deserialize(readFileSync('.yerel-veri/osm.v8'));
const TR = { ı: 'i', İ: 'i', ş: 's', Ş: 's', ğ: 'g', Ğ: 'g', ü: 'u', Ü: 'u', ö: 'o', Ö: 'o', ç: 'c', Ç: 'c', â: 'a', Â: 'a', î: 'i', û: 'u' };
export const sade = (s) => (s ?? '').replace(/[ıİşŞğĞüÜöÖçÇâÂîû]/g, (c) => TR[c]).toLowerCase().replace(/\b(mahallesi|mh\.?|mah\.?|koyu)\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export const kimlik = (s) => sade(s).replace(/ /g, '-');
/** Tekrarlanabilir rastgele sayı üreteci */
export const rasgele = (t) => { let a = t >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };

/** İzleyici sayfasındaki küçük harita: genel.bin'deki 62,5 m'lik semt ızgarasından sade yollar → src/izle/harita.json (Boğaz çevresi). */
import { gunzipSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
import { D, sadelestir } from './geo.mjs';
const A = 62.5, B = 20, HATA = 95, K = { x0: -13500, z0: -13500, x1: 15500, z1: 14500 };
const ham = gunzipSync(readFileSync('varliklar/genel.bin')), n = ham.readUInt32LE(0), h = JSON.parse(ham.subarray(4, 4 + n)), o = (4 + n + 3) & ~3, [, y, a] = h._.id, id = new Uint16Array(ham.buffer.slice(ham.byteOffset + o + y, ham.byteOffset + o + y + a * 2));
const semtler = JSON.parse(readFileSync('src/ortak/istanbul/semtler.json', 'utf8')).semtler; if (h.semt.some((s, i) => s !== semtler[i].id)) throw new Error('semt sırası tutmuyor');
// Kesit: çerçeve dışı boş sayılır; böylece bütün halkalar kapanır
const i0 = Math.round((K.x0 - D.x0) / A), j0 = Math.round((K.z0 - D.z0) / A), W = Math.round((K.x1 - K.x0) / A), H = Math.round((K.z1 - K.z0) / A), al = (i, j) => (i < 0 || j < 0 || i >= W || j >= H ? 0 : id[(j + j0) * h.ix + i + i0]);
// Köşe ızgarası (W+1)×(H+1): iki farklı semt arasındaki kenarlar
const S = W + 1, komsu = new Map(), ekle = (p, q) => { for (const [x, z] of [[p, q], [q, p]]) { if (!komsu.has(x)) komsu.set(x, []); komsu.get(x).push(z); } };
for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { if (i < W && al(i, j) !== al(i, j - 1)) ekle(j * S + i, j * S + i + 1); if (j < H && al(i, j) !== al(i - 1, j)) ekle(j * S + i, (j + 1) * S + i); }
const kul = new Set(), ka = (p, q) => (p < q ? `${p}|${q}` : `${q}|${p}`), yanlar = (p, q) => { const pi = p % S, pj = (p / S) | 0, qi = q % S, qj = (q / S) | 0; return pj === qj ? [al(Math.min(pi, qi), pj), al(Math.min(pi, qi), pj - 1)] : [al(pi, Math.min(pj, qj)), al(pi - 1, Math.min(pj, qj))]; };
const parca = semtler.map(() => []), yuru = (p, q) => { const c = [p, q]; kul.add(ka(p, q)); while (komsu.get(c.at(-1)).length === 2 && c.at(-1) !== c[0]) { const s = komsu.get(c.at(-1)).find((x) => x !== c.at(-2)); if (kul.has(ka(c.at(-1), s))) break; kul.add(ka(c.at(-1), s)); c.push(s); }
  // Basamakları yumuşatmak için kenar ortalarından geçilir; uçlar yerinde kalır
  const g = [c[0] % S, (c[0] / S) | 0]; for (let i = 0; i + 1 < c.length; i++) g.push(((c[i] % S) + (c[i + 1] % S)) / 2, (((c[i] / S) | 0) + ((c[i + 1] / S) | 0)) / 2); g.push(c.at(-1) % S, (c.at(-1) / S) | 0);
  const s = sadelestir(g.map((v) => v * A), HATA, c[0] === c.at(-1)); for (const t of yanlar(p, q)) if (t) parca[t - 1].push({ a: c[0], b: c.at(-1), g: s }); };
for (const [p, l] of komsu) if (l.length !== 2) for (const q of l) if (!kul.has(ka(p, q))) yuru(p, q); for (const [p, l] of komsu) for (const q of l) if (!kul.has(ka(p, q))) yuru(p, q);
let acik = 0; const yol = parca.map((ps) => {
  const l = ps.slice(); let d = ''; while (l.length) { const f = l.pop(); let c = f.g.slice(), son = f.b; while (son !== f.a) { const k = l.findIndex((p) => p.a === son || p.b === son); if (k < 0) { acik++; break; } const p = l.splice(k, 1)[0]; let g = p.g; if (p.a !== son) { g = []; for (let q = p.g.length - 2; q >= 0; q -= 2) g.push(p.g[q], p.g[q + 1]); } son = p.a === son ? p.b : p.a; c = c.concat(g.slice(2)); }
    const q = []; for (let j = 0; j < c.length; j += 2) { const x = Math.round(c[j] / B), z = Math.round(c[j + 1] / B); if (!q.length || q.at(-2) !== x || q.at(-1) !== z) q.push(x, z); } if (q.length < 8) continue; d += `M${q[0]} ${q[1]}l`; for (let j = 2; j < q.length; j += 2) d += `${j > 2 ? ' ' : ''}${q[j] - q[j - 2]} ${q[j + 1] - q[j - 1]}`; d += 'z'; } return d; });
if (acik) throw new Error(`${acik} açık halka`); const cik = { aciklama: 'scripts/istanbul/mini.mjs üretir. Sınırlar © OpenStreetMap katkıcıları (ODbL).', en: (K.x1 - K.x0) / B, boy: (K.z1 - K.z0) / B, x0: K.x0, z0: K.z0, birim: B, yol };
writeFileSync('src/izle/harita.json', JSON.stringify(cik) + '\n'); console.log('semt', yol.filter(Boolean).length, 'bayt', JSON.stringify(cik).length);

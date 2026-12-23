/** Yükseklik ızgarası (31,25 m), kıyıya işaretli uzaklık, göller, semt sınırları. Çıktı: .yerel-veri/zemin.v8, semt-sinir.v8 */
import v8 from 'node:v8';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { D, NX, NZ, bulaniklastir, doldur, karaCokgenleri, kirpYari, sadelestir, yukseklikOku } from './geo.mjs';
import { alan, icinde, icindeCok, kutu, osm, xz7 } from './ortak.mjs';
const o = osm(), A = D.ad, N = NX * NZ; console.time('zemin');
const { ana, ada } = karaCokgenleri(o.kiyi); const kara = [...ana, ...ada];
const maske = new Uint8Array(N); for (const h of kara) doldur([h], D.x0 - A / 2, D.z0 - A / 2, A, NX, NZ, (x, z) => { maske[z * NX + x] = 1; });
// Kıyıya uzaklık (250 m'ye kadar), kara + deniz −
const uz = new Float32Array(N).fill(1e9), EN = 250;
for (const h of kara) for (let i = 0, n = h.length, j = n - 2; i < n; j = i, i += 2) { const ax = h[j], az = h[j + 1], bx = h[i], bz = h[i + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz; if (L2 === 0) continue; if ((ax <= D.x0 + 5 && bx <= D.x0 + 5) || (ax >= D.x1 - 5 && bx >= D.x1 - 5) || (az <= D.z0 + 5 && bz <= D.z0 + 5) || (az >= D.z1 - 5 && bz >= D.z1 - 5)) continue;
  const a = Math.max(0, Math.floor((Math.min(ax, bx) - EN - D.x0) / A)), b = Math.min(NX - 1, Math.ceil((Math.max(ax, bx) + EN - D.x0) / A)), c = Math.max(0, Math.floor((Math.min(az, bz) - EN - D.z0) / A)), d = Math.min(NZ - 1, Math.ceil((Math.max(az, bz) + EN - D.z0) / A));
  for (let z = c; z <= d; z++) for (let x = a; x <= b; x++) { const px = D.x0 + x * A - ax, pz = D.z0 + z * A - az, t = Math.min(1, Math.max(0, (px * dx + pz * dz) / L2)), q = (px - dx * t) ** 2 + (pz - dz * t) ** 2, k = z * NX + x; if (q < uz[k]) uz[k] = q; } }
for (let k = 0; k < N; k++) uz[k] = Math.min(EN, Math.sqrt(uz[k])) * (maske[k] ? 1 : -1);
const y = await yukseklikOku(A); if (y.nx !== NX || y.nz !== NZ) throw new Error('ızgara'); const h = y.h;
// Denize taşan yükseklikleri temizle, sonra yumuşat (SRTM bina çatılarını da ölçer; şehirde daha çok yumuşar)
for (let k = 0; k < N; k++) if (!maske[k]) h[k] = Math.min(Math.max(h[k], 0), 2);
const ham = h.slice(); bulaniklastir(h, NX, NZ, 1, 2); const yum = ham.slice(); bulaniklastir(yum, NX, NZ, 3, 2);
for (let k = 0; k < N; k++) h[k] = h[k] * 0.35 + yum[k] * 0.65;
// Kıyı düzlüğü: rıhtım 1,5 m; içeri doğru en çok %35 eğim. Deniz düğümleri kara yüksekliğini sürdürür ki kıyı kesiti düzgün olsun
for (let k = 0; k < N; k++) { const d = uz[k]; if (maske[k]) h[k] = Math.max(1.5, Math.min(h[k], d < EN - 1 ? 1.5 + Math.max(0, d - 14) * 0.38 : 1e9)); else h[k] = 1.5; }
// Göller: yüzeyi düz
const goller = []; for (const a of o.alanlar) { if (!(a.t.natural === 'water' || a.t.landuse === 'reservoir' || a.t.landuse === 'basin') || a.t.water === 'pool' || a.t.water === 'fountain') continue; const hal = a.hal.map(xz7), al = hal.reduce((t, q) => t + Math.abs(alan(q)), 0); if (al < 1500) continue; const [x0, z0, x1, z1] = kutu(hal[0]); if (x1 < D.x0 || x0 > D.x1 || z1 < D.z0 || z0 > D.z1) continue; goller.push({ hal, al, ad: a.t.name }); }
for (const g of goller) { const d = []; doldur(g.hal, D.x0 - A / 2, D.z0 - A / 2, A, NX, NZ, (x, z) => { const k = z * NX + x; if (maske[k]) d.push(k); }); if (!d.length) continue; const s = d.map((k) => ham[k]).sort((a, b) => a - b); g.y = Math.max(0.6, s[Math.floor(s.length * 0.2)]); for (const k of d) h[k] = g.y; }
console.log('göl', goller.length, goller.filter((g) => g.al > 2e6).map((g) => `${g.ad}:${Math.round(g.y)}`).join(' '));
// Simge yapıların zemini düzlenir
if (existsSync('.yerel-veri/simge-yer.json')) for (const s of JSON.parse(readFileSync('.yerel-veri/simge-yer.json', 'utf8'))) if (s.duzluk > 0) { const r = s.duzluk, R = r * 1.5 + 40, d = []; const ix = Math.round((s.x - D.x0) / A), iz = Math.round((s.z - D.z0) / A), n = Math.ceil(R / A); let t = 0, c = 0; for (let z = iz - n; z <= iz + n; z++) for (let x = ix - n; x <= ix + n; x++) { const q = Math.hypot(D.x0 + x * A - s.x, D.z0 + z * A - s.z); if (q < R) { d.push([z * NX + x, q]); if (q < Math.max(r, 25) && maske[z * NX + x]) { t += h[z * NX + x]; c++; } } } if (!c) continue; s.y = t / c; for (const [k, q] of d) if (maske[k]) { const w = q < r + 20 ? 1 : 1 - (q - r - 20) / (R - r - 20); h[k] = h[k] * (1 - w) + s.y * w; } }
console.timeEnd('zemin');
// ---- Semtler ----
const { semtler, ilce, mah } = v8.deserialize(readFileSync('.yerel-veri/semt.v8')); console.time('semt');
const ilceAd = Object.keys(ilce), sem = semtler.map((s, i) => ({ ...s, i }));
const mahIl = mah.map((m) => ilceAd.find((i) => icindeCok(ilce[i], ...m.m)));
const poly = sem.map(() => []), izgara = new Uint16Array(N); // 0: yok
const kenar = new Map(), kk = (a, b, c, d) => { const p = `${a.toFixed(1)},${b.toFixed(1)}`, q = `${c.toFixed(1)},${d.toFixed(1)}`; return p < q ? p + '|' + q : q + '|' + p; };
const sinir = [], enYakin = (l, x, z) => l.reduce((a, b) => (Math.hypot(a.m[0] - x, a.m[1] - z) <= Math.hypot(b.m[0] - x, b.m[1] - z) ? a : b));
const disari = new Set(sem.map((s) => s.i));
mah.forEach((m, mi) => { const il = mahIl[mi]; if (!il) return; const ics = sem.filter((s) => s.ilce === il); let l = ics.filter((s) => icindeCok(m.hal, ...s.m)); if (!l.length) l = [enYakin(ics, ...m.m)]; for (const s of l) disari.delete(s.i); m.l = l; m.il = il; });
// Merkezi hiçbir mahalleye düşmeyen semt: en yakın mahalleye eklenir
for (const i of disari) { const s = sem[i]; const m = mah.filter((q) => q.il === s.ilce).reduce((a, b) => (Math.hypot(a.m[0] - s.m[0], a.m[1] - s.m[1]) < Math.hypot(b.m[0] - s.m[0], b.m[1] - s.m[1]) ? a : b)); const tek = m.l.length === 1 && !icindeCok(m.hal, ...m.l[0].m); m.l = tek ? [s] : [...m.l, s]; console.log('mahalleye eklendi:', s.ad, '→', m.ad); }
for (const m of mah) { if (!m.l) continue; const { l } = m;
  for (const s of l) { let hal = m.hal; if (l.length > 1) for (const q of l) if (q !== s) { const a = q.m[0] - s.m[0], b = q.m[1] - s.m[1], c = (q.m[0] ** 2 + q.m[1] ** 2 - s.m[0] ** 2 - s.m[1] ** 2) / 2; hal = hal.map((h) => h && kirpYari(h, a, b, c)).filter(Boolean); } if (hal.length) { poly[s.i].push(hal.map((h) => Array.from(h))); doldur(hal, D.x0 - A / 2, D.z0 - A / 2, A, NX, NZ, (x, z) => { izgara[z * NX + x] = s.i + 1; }); } }
  for (const h of m.hal) for (let i = 0, n = h.length, j = n - 2; i < n; j = i, i += 2) { const L = Math.hypot(h[i] - h[j], h[i + 1] - h[j + 1]); if (L < 0.05) continue; const s = l.length === 1 ? l[0] : enYakin(l, (h[i] + h[j]) / 2, (h[i + 1] + h[j + 1]) / 2), k = kk(h[j], h[j + 1], h[i], h[i + 1]), e = kenar.get(k); if (e) e.b = s.i; else kenar.set(k, { p: [h[j], h[j + 1], h[i], h[i + 1]], a: s.i, b: -1 }); }
  for (let u = 0; u < l.length; u++) for (let v = u + 1; v < l.length; v++) { const s = l[u], q = l[v], mx = (s.m[0] + q.m[0]) / 2, mz = (s.m[1] + q.m[1]) / 2; let dx = -(q.m[1] - s.m[1]), dz = q.m[0] - s.m[0]; const L = Math.hypot(dx, dz); dx /= L; dz /= L; let c = null; for (let t = -9000; t <= 9000; t += 12) { const x = mx + dx * t, z = mz + dz * t, y1 = icindeCok(m.hal, x, z) && Math.hypot(x - s.m[0], z - s.m[1]) <= Math.min(...l.map((w) => Math.hypot(x - w.m[0], z - w.m[1]))) + 0.01; if (y1) { if (!c) { c = [x, z, x, z]; } else { c[2] = x; c[3] = z; } } else if (c) { sinir.push({ p: c, a: s.i, b: q.i }); c = null; } } if (c) sinir.push({ p: c, a: s.i, b: q.i }); } }
const denizde = (x, z) => !maske[Math.round((z - D.z0) / A) * NX + Math.round((x - D.x0) / A)];
let atilan = 0; for (const e of kenar.values()) { if (e.a === e.b) continue; const x = (e.p[0] + e.p[2]) / 2, z = (e.p[1] + e.p[3]) / 2; if (denizde(x, z)) { atilan++; continue; } if (e.b < 0) { const g = izgara[Math.round((z - D.z0) / A) * NX + Math.round((x - D.x0) / A)]; void g; } sinir.push(e); }
// Karada olup boş kalan düğümler (mahalle boşluğu, kıyı dolgusu): en yakın semte yayılır (en çok 25 adım)
{ let cephe = []; for (let k = 0; k < N; k++) if (izgara[k]) cephe.push(k); for (let t = 0; t < 25; t++) { const y2 = []; for (const k of cephe) for (const q of [k - 1, k + 1, k - NX, k + NX]) if (q >= 0 && q < N && !izgara[q] && maske[q]) { izgara[q] = izgara[k]; y2.push(q); } cephe = y2; } }
// Kıyı da sınırdır: kıyı parçası en yakın kara semtine bağlanır
const semtAt = (x, z) => { const a = Math.round((x - D.x0) / A), b = Math.round((z - D.z0) / A); let e = 0, m = 1e9; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = (b + j) * NX + a + i; if (izgara[k] && maske[k]) { const q = i * i + j * j; if (q < m) { m = q; e = izgara[k]; } } } return e; };
for (const h0 of kara) { const h = sadelestir(h0, 1.2, true); for (let i = 0, n = h.length, j = n - 2; i < n; j = i, i += 2) { const s = semtAt((h[i] + h[j]) / 2, (h[i + 1] + h[j + 1]) / 2); if (s) sinir.push({ p: [h[j], h[j + 1], h[i], h[i + 1]], a: s - 1, b: -2 }); } }
const say = new Uint32Array(sem.length + 1); for (let k = 0; k < N; k++) if (maske[k]) say[izgara[k]]++;
const kucuk = sem.filter((s) => say[s.i + 1] * A * A < 60000).map((s) => `${s.ad}/${s.ilce}:${Math.round((say[s.i + 1] * A * A) / 1e4)}ha`); console.log('semt alanı küçük:', kucuk.join(', ') || 'yok', '| sınır parçası', sinir.length, 'denizde atılan', atilan); console.timeEnd('semt');
writeFileSync('.yerel-veri/zemin.v8', v8.serialize({ h, maske, uz, izgara, goller, kara })); writeFileSync('.yerel-veri/semt-sinir.v8', v8.serialize({ poly, sinir }));

/**
 * Semt bayraklarının dikileceği yer: her semtin ortasına yakın, en açık ve yüksek nokta.
 *   node --max-old-space-size=8000 scripts/istanbul/bayraklar.mjs [--yaz]
 * Cami, başka ibadet yeri, mezarlık, anıt, tarihi yapı ve oyundaki yapıların çevresine; binanın, yolun ve suyun üstüne dikilmez.
 * Çıktı: src/istanbul/simge/bayrak.json (semt sırasıyla [x, z]) · denetim: kurala uymayan nokta varsa hata.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { icinde, kutu, merkez, osm, xz7 } from './ortak.mjs';
import { D } from './geo.mjs';
const { semtler, simgeler } = JSON.parse(readFileSync('src/ortak/istanbul/semtler.json', 'utf8')), yerler = JSON.parse(readFileSync('src/istanbul/simge/yerler.json', 'utf8'));
const TUR = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array, u4: Uint32Array, i4: Int32Array, f4: Float32Array };
const ham = gunzipSync(readFileSync('varliklar/genel.bin')), b = ham.buffer.slice(ham.byteOffset, ham.byteOffset + ham.byteLength), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o0 = (4 + n + 3) & ~3, d = {};
for (const [k, [t, y, a]] of Object.entries(h._)) d[k] = new TUR[t](b, o0 + y, a);
const semtAt = (x, z) => { const a = Math.round((x - D.x0) / 62.5), c = Math.round((z - D.z0) / 62.5); return a < 0 || c < 0 || a >= h.ix || c >= h.iz ? -1 : d.id[c * h.ix + a] - 1; };
// yükseklik: genel.bin'deki 250 m'lik ızgara (düzlem öngörüsüyle saklı)
const GH = new Float64Array(d.h.length); for (let j = 0; j * h.nx < d.h.length; j++) for (let i = 0; i < h.nx; i++) { const k = j * h.nx + i; GH[k] = d.h[k] + (i ? GH[k - 1] : 0) + (j ? GH[k - h.nx] : 0) - (i && j ? GH[k - h.nx - 1] : 0); }
const yuk = (x, z) => { const a = (x - D.x0) / 250, c = (z - D.z0) / 250, i = Math.floor(a), j = Math.floor(c), u = a - i, w = c - j, k = j * h.nx + i; return ((GH[k] * (1 - u) + GH[k + 1] * u) * (1 - w) + (GH[k + h.nx] * (1 - u) + GH[k + h.nx + 1] * u) * w) / 8; };

console.log('harita okunuyor'); const O = osm(), HUC = 100, bina = new Map(), yol = new Map(), su = new Map(), yasak = new Map(), kon = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
/** Kutusu değen bütün hücrelere koyar; pay: çevresinde aranacak uzaklık */
const dagit = (m, g, v, pay) => { const [a, c, e, f] = kutu(g); if (e - a > 12000 || f - c > 12000) { /* çok büyük alan: yine de konur */ } for (let i = Math.floor((a - pay) / HUC); i <= Math.floor((e + pay) / HUC); i++) for (let j = Math.floor((c - pay) / HUC); j <= Math.floor((f + pay) / HUC); j++) kon(m, `${i},${j}`, v); };
const MEZAR = (t) => t.landuse === 'cemetery' || t.amenity === 'grave_yard', IBADET = (t) => t.amenity === 'place_of_worship' || t.landuse === 'religious' || t.building === 'mosque' || t.building === 'church' || t.building === 'synagogue', ANIT = (t) => !!t.historic || t.tourism === 'artwork' || t.tourism === 'museum';
for (const q of O.binalar) { const g = xz7(q.g); if (g.length < 6) continue; dagit(bina, g, g, 45); if (IBADET(q.t)) dagit(yasak, g, { g, pay: 60 }, 60); else if (ANIT(q.t)) dagit(yasak, g, { g, pay: 35 }, 35); }
for (const a of O.alanlar) { const g = xz7(a.hal[0]), pay = MEZAR(a.t) ? 30 : IBADET(a.t) ? 45 : ANIT(a.t) ? 30 : a.t.landuse === 'military' || a.t.military ? 20 : 0; if (pay) dagit(yasak, g, { g, pay }, pay); if (a.t.natural === 'water' || a.t.natural === 'beach' || a.t.landuse === 'reservoir' || a.t.landuse === 'basin' || a.t.leisure === 'swimming_pool' || a.t.leisure === 'pitch' || a.t.leisure === 'marina' || a.t.waterway) dagit(su, g, g, 0); }
for (const y of O.yollar) { if (y.t.tunnel === 'yes') continue; const yaya = /pedestrian|footway|path|steps|cycleway|track/.test(y.t.highway), g = xz7(y.g), pay = yaya ? 1.5 : /motorway|trunk|primary/.test(y.t.highway) ? 14 : /secondary|tertiary/.test(y.t.highway) ? 9 : 6; dagit(yol, g, { g, pay }, 16); }
for (const y of O.hatlar) if (y.t.railway && y.t.tunnel !== 'yes') dagit(yol, xz7(y.g), { g: xz7(y.g), pay: 9 }, 16);
for (const s of O.noktalar) { const t = s.t ?? {}; if (!(MEZAR(t) || IBADET(t) || ANIT(t))) continue; const p = xz7(s.g ?? s.p ?? [s.x, s.y]); if (!Number.isFinite(p[0])) continue; dagit(yasak, p, { p, pay: IBADET(t) ? 70 : 30 }, 70); }
for (const s of [...simgeler, ...yerler]) { const p = [s.x, s.z], pay = Math.max(90, (s.haric ?? 0) + 60); dagit(yasak, p, { p, pay }, pay); }
const uz2 = (g, x, z) => { let e = Infinity; for (let i = 0; i + 3 < g.length; i += 2) { const a = g[i], c = g[i + 1], dx = g[i + 2] - a, dz = g[i + 3] - c, L = dx * dx + dz * dz, t = L ? Math.min(1, Math.max(0, ((x - a) * dx + (z - c) * dz) / L)) : 0, q = Math.hypot(x - a - dx * t, z - c - dz * t); if (q < e) e = q; } return e; };
const al = (m, x, z) => m.get(`${Math.floor(x / HUC)},${Math.floor(z / HUC)}`) ?? [];
/** null: olmaz; yoksa en yakın binaya uzaklık (m, en çok 45) */
function acik(x, z, enAz) {
  for (const q of al(yasak, x, z)) if (q.p ? Math.hypot(q.p[0] - x, q.p[1] - z) < q.pay : icinde(q.g, x, z) || uz2(q.g, x, z) < q.pay) return null;
  for (const g of al(su, x, z)) if (icinde(g, x, z)) return null; for (const q of al(yol, x, z)) if (uz2(q.g, x, z) < q.pay) return null;
  let e = 45; for (const g of al(bina, x, z)) { if (icinde(g, x, z)) return null; e = Math.min(e, uz2(g, x, z)); if (e < enAz) return null; } return e;
}
const sonuc = [], kotu = [];
semtler.forEach((s, i) => {
  let en = null; const say = [];
  for (const [cap, adim, enAz] of [[350, 14, 11], [700, 20, 9], [1600, 36, 7], [5000, 90, 6]]) {
    const taban = yuk(s.x, s.z); for (let a = -cap; a <= cap; a += adim) for (let c = -cap; c <= cap; c += adim) { const u = Math.hypot(a, c), x = s.x + a, z = s.z + c; if (u > cap || semtAt(x, z) !== i) continue; if ([[60, 0], [-60, 0], [0, 60], [0, -60]].some(([p, q]) => semtAt(x + p, z + q) < 0)) continue; /* kıyıda da olmasın: direk suya düşer */ const e = acik(x, z, enAz); if (e === null) continue; const p = Math.min(e, 32) / 32 + Math.max(-1, Math.min(1, (yuk(x, z) - taban) / 40)) * 0.7 - (u / 350) * 0.9; if (!en || p > en.p) en = { p, x: Math.round(x), z: Math.round(z), e, u }; }
    say.push(cap); if (en) break;
  }
  if (!en) { kotu.push(s.id); sonuc.push([s.x, s.z]); return; } sonuc.push([en.x, en.z]); s.sonuc = en;
});
const l = semtler.filter((s) => s.sonuc).map((s) => s.sonuc.u).sort((a, c) => a - c);
console.log(`${sonuc.length} semt · merkeze uzaklık: ortanca ${Math.round(l[l.length >> 1])} m, en çok ${Math.round(l.at(-1))} m · yer bulunamayan: ${kotu.join(', ') || 'yok'}`);
console.log('en uzaklar:', semtler.filter((s) => s.sonuc?.u > 600).map((s) => `${s.id} ${Math.round(s.sonuc.u)}`).join(', ') || 'yok');
if (process.argv.includes('--yaz')) { if (kotu.length) throw new Error('bazı semtlere yer bulunamadı'); writeFileSync('src/istanbul/simge/bayrak.json', `${JSON.stringify(sonuc)}\n`); console.log('yazıldı'); }

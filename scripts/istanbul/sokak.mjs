/** Sokak çizgileri ve adları: yollar 8 km'lik bölgelere ayrılır → varliklar/y-<i>-<j>.bin. Yalnız çift tıklayınca o bölgeninki okunur.
 *  node --max-old-space-size=6000 scripts/istanbul/sokak.mjs   (kaynak: .yerel-veri/osm.v8, © OpenStreetMap katkıcıları, ODbL) */
import { readdirSync, writeFileSync } from 'node:fs';
import { osm, xz7 } from './ortak.mjs';
import { farkla, kapla } from './ikili.mjs';
const D = { x0: -88000, z0: -64000, bolge: 8000, BI: 21, BJ: 12 }, S = 3, PAY = 120;
/** 1: sokak, 2: ana yol, 3: araç yolu (yayaya kapalı; yalnız başka sokak yoksa) */
const SINIF = { residential: 1, living_street: 1, pedestrian: 1, unclassified: 1, tertiary: 1, tertiary_link: 2, secondary: 2, secondary_link: 2, primary: 2, primary_link: 2, trunk: 3, trunk_link: 3, motorway: 3, motorway_link: 3 };
const SERVIS = 2; // adı olan servis yolları (iskele, gar, kampüs)
const varB = new Set(readdirSync('varliklar').filter((a) => /^b-\d+-\d+\.bin$/.test(a)).map((a) => a.slice(2, -4))), kutu = new Map();
for (const y of osm().yollar) {
  const s = SINIF[y.t?.highway] ?? (y.t?.highway === 'service' && y.t.name ? SERVIS : 0); if (!s || y.t.tunnel === 'yes' || y.t.access === 'private' || y.t.access === 'no') continue; const g = xz7(y.g), ad = (y.t.name ?? '').trim().replace(/\s+/g, ' ').replace(/(^| )(\p{Ll})(?=\p{L}{2})/gu, (m, b, h) => (/^ (?:ve|ile)$/.test(m) ? m : b + h.toLocaleUpperCase('tr'))).slice(0, 60);
  // uzun çizgi parçalara bölünür: her parça kutusunun değdiği bölgelere yazılır
  for (let a = 0; a + 2 < g.length; a += 30) { const p = Array.from(g.subarray(a, Math.min(g.length, a + 32))); if (p.length < 4) continue; let k = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i += 2) k = [Math.min(k[0], p[i]), Math.min(k[1], p[i + 1]), Math.max(k[2], p[i]), Math.max(k[3], p[i + 1])];
    for (let j = Math.floor((k[1] - PAY - D.z0) / D.bolge); j <= Math.floor((k[3] + PAY - D.z0) / D.bolge); j++) for (let i = Math.floor((k[0] - PAY - D.x0) / D.bolge); i <= Math.floor((k[2] + PAY - D.x0) / D.bolge); i++) { const n = `${i}-${j}`; if (!varB.has(n)) continue; (kutu.get(n) ?? kutu.set(n, []).get(n)).push({ p, s, ad }); } }
}
let top = 0, say = 0; for (const [n, l] of kutu) {
  const [i, j] = n.split('-').map(Number), x0 = D.x0 + i * D.bolge, z0 = D.z0 + j * D.bolge, ad = ['', ...[...new Set(l.map((q) => q.ad).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'))], no = new Map(ad.map((a, k) => [a, k]));
  const yerel = l.map((q) => q.p.map((v, m) => v - (m & 1 ? z0 : x0))).map((g) => g.map((v) => Math.max(-2600, Math.min(10600, v)))); const b = kapla({ i, j, ad }, { n: Uint8Array.from(l, (q) => q.p.length / 2), g: Int16Array.from(farkla(yerel, S)), s: Uint8Array.from(l, (q) => q.s), a: Uint16Array.from(l, (q) => no.get(q.ad)) }); writeFileSync(`varliklar/y-${n}.bin`, b); top += b.length; say += l.length; }
console.log(`${kutu.size} bölge, ${say} sokak parçası, ${(top / 1e6).toFixed(1)} MB`);

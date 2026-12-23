/** Çokgen kırpma, sadeleştirme, tarama; kıyı ve yükseklik ızgarası. */
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { LAT0, LON0, KX, KZ, xz7, kutu, alan } from './ortak.mjs';
const sharp = createRequire(new URL('../../.yerel-arac/package.json', import.meta.url))('sharp');
/** Dünya sınırı (metre): 8 km'lik bölge ve 2 km'lik paketlere tam bölünür */
export const D = { x0: -88000, z0: -64000, x1: 80000, z1: 32000, paket: 2000, bolge: 8000, ad: 31.25 };
export const NX = (D.x1 - D.x0) / D.ad + 1, NZ = (D.z1 - D.z0) / D.ad + 1;

export function kirpKare(h, x0, z0, x1, z1) {
  let g = h; const kes = (ic, ara) => { const o = []; for (let i = 0, n = g.length, j = n - 2; i < n; j = i, i += 2) { const ax = g[j], az = g[j + 1], bx = g[i], bz = g[i + 1], A = ic(ax, az), B = ic(bx, bz); if (A !== B) o.push(...ara(ax, az, bx, bz)); if (B) o.push(bx, bz); } g = o; };
  const X = (v) => (ax, az, bx, bz) => [v, az + ((bz - az) * (v - ax)) / (bx - ax)], Z = (v) => (ax, az, bx, bz) => [ax + ((bx - ax) * (v - az)) / (bz - az), v];
  kes((x) => x >= x0, X(x0)); if (g.length) kes((x) => x <= x1, X(x1)); if (g.length) kes((x, z) => z >= z0, Z(z0)); if (g.length) kes((x, z) => z <= z1, Z(z1));
  return g.length >= 6 ? g : null;
}
/** Yarım düzlemle kırpar: a·x + b·z ≤ c */
export function kirpYari(h, a, b, c) {
  const o = []; for (let i = 0, n = h.length, j = n - 2; i < n; j = i, i += 2) { const da = a * h[j] + b * h[j + 1] - c, db = a * h[i] + b * h[i + 1] - c; if (da <= 0 !== db <= 0) { const t = da / (da - db); o.push(h[j] + (h[i] - h[j]) * t, h[j + 1] + (h[i + 1] - h[j + 1]) * t); } if (db <= 0) o.push(h[i], h[i + 1]); }
  return o.length >= 6 ? o : null;
}
/** Çizgiyi kareye kırpar → parçalar */
export function kirpCizgi(g, x0, z0, x1, z1) {
  const out = []; let c = null;
  for (let i = 0; i + 3 < g.length; i += 2) {
    let ax = g[i], az = g[i + 1], bx = g[i + 2], bz = g[i + 3], t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az; let ok = true;
    for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dz, az - z0], [dz, z1 - az]]) { if (p === 0) { if (q < 0) ok = false; } else { const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); } }
    if (!ok || t0 >= t1) { c = null; continue; }
    const P = [ax + dx * t0, az + dz * t0], Q = [ax + dx * t1, az + dz * t1];
    if (!c || t0 > 0) { c = [...P]; out.push(c); } c.push(...Q); if (t1 < 1) c = null;
  }
  return out;
}
export function sadelestir(g, e, kapali = false) {
  const n = g.length / 2; if (n < 4) return Array.from(g); const tut = new Uint8Array(n); tut[0] = tut[n - 1] = 1; const y = [[0, n - 1]];
  if (kapali) { let m = 0, u = 0; for (let i = 1; i < n - 1; i++) { const d = Math.hypot(g[i * 2] - g[0], g[i * 2 + 1] - g[1]); if (d > u) { u = d; m = i; } } tut[m] = 1; y.length = 0; y.push([0, m], [m, n - 1]); }
  while (y.length) { const [a, b] = y.pop(); const ax = g[a * 2], az = g[a * 2 + 1], dx = g[b * 2] - ax, dz = g[b * 2 + 1] - az, L = Math.hypot(dx, dz) || 1e-9; let u = e, m = -1; for (let i = a + 1; i < b; i++) { const d = L < 1e-6 ? Math.hypot(g[i * 2] - ax, g[i * 2 + 1] - az) : Math.abs((g[i * 2] - ax) * dz - (g[i * 2 + 1] - az) * dx) / L; if (d > u) { u = d; m = i; } } if (m > 0) { tut[m] = 1; y.push([a, m], [m, b]); } }
  const o = []; for (let i = 0; i < n; i++) if (tut[i]) o.push(g[i * 2], g[i * 2 + 1]); return o;
}
/** Çokgeni (delikli: birden çok halka, tek-çift kuralı) ızgaraya doldurur; f(ix, iz) */
export function doldur(hal, x0, z0, ad, nx, nz, f) {
  let zmin = Infinity, zmax = -Infinity; for (const h of hal) for (let i = 1; i < h.length; i += 2) { if (h[i] < zmin) zmin = h[i]; if (h[i] > zmax) zmax = h[i]; }
  const a = Math.max(0, Math.ceil((zmin - z0) / ad - 0.5)), b = Math.min(nz - 1, Math.floor((zmax - z0) / ad - 0.5));
  const satir = new Array(Math.max(0, b - a + 1)); 
  for (const h of hal) for (let i = 0, n = h.length, j = n - 2; i < n; j = i, i += 2) { let ax = h[j], az = h[j + 1], bx = h[i], bz = h[i + 1]; if (az === bz) continue; if (az > bz) { [ax, az, bx, bz] = [bx, bz, ax, az]; }
    const s = Math.max(a, Math.ceil((az - z0) / ad - 0.5)), e = Math.min(b, Math.ceil((bz - z0) / ad - 0.5) - 1); for (let k = s; k <= e; k++) (satir[k - a] ??= []).push(ax + ((bx - ax) * (z0 + (k + 0.5) * ad - az)) / (bz - az)); }
  for (let k = 0; k < satir.length; k++) { const l = satir[k]; if (!l) continue; l.sort((p, q) => p - q); for (let i = 0; i + 1 < l.length; i += 2) { const s = Math.max(0, Math.ceil((l[i] - x0) / ad - 0.5)), e = Math.min(nx - 1, Math.floor((l[i + 1] - x0) / ad - 0.5)); for (let x = s; x <= e; x++) f(x, k + a); } }
}
/** Yönlü kırpma dikdörtgeni + eşyönlü olmayan dikdörtgen: en küçük alanlı çevreleyen dikdörtgen {x,z,w,d,ry} */
export function sarmal(h) {
  let en = null; const n = h.length / 2;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, dx = h[j * 2] - h[i * 2], dz = h[j * 2 + 1] - h[i * 2 + 1], L = Math.hypot(dx, dz); if (L < 1.5) continue; const ux = dx / L, uz = dz / L; let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
    for (let k = 0; k < n; k++) { const p = h[k * 2] * ux + h[k * 2 + 1] * uz, q = -h[k * 2] * uz + h[k * 2 + 1] * ux; a = Math.min(a, p); b = Math.max(b, p); c = Math.min(c, q); d = Math.max(d, q); }
    const A = (b - a) * (d - c); if (!en || A < en.A - 1e-6) { const p = (a + b) / 2, q = (c + d) / 2; en = { A, x: p * ux - q * uz, z: p * uz + q * ux, w: b - a, d: d - c, ry: Math.atan2(-uz, ux) }; } }
  return en;
}
/** Kıyı çizgilerinden kara çokgenleri (OSM: kara solda) */
export function karaCokgenleri(kiyi) {
  const p = kiyi.map((g) => Array.from(g)); const bas = new Map(), an = (x, y) => x + ',' + y; for (const g of p) bas.set(an(g[0], g[1]), g);
  const zincir = [], alindi = new Set(); const sonlar = new Set(p.map((g) => an(g[g.length - 2], g[g.length - 1])));
  const yuru = (g) => { let c = g.slice(); alindi.add(g); for (;;) { const s = bas.get(an(c[c.length - 2], c[c.length - 1])); if (!s || alindi.has(s)) break; alindi.add(s); for (let i = 2; i < s.length; i++) c.push(s[i]); } return c; };
  for (const g of p) if (!alindi.has(g) && !sonlar.has(an(g[0], g[1]))) zincir.push(yuru(g)); for (const g of p) if (!alindi.has(g)) zincir.push(yuru(g));
  const kapali = [], acik = []; for (const z of zincir) { const g = xz7(z); const n = g.length; (g[0] === g[n - 2] && g[1] === g[n - 1] ? kapali : acik).push(Array.from(g)); }
  // Açık zincirler dünya çerçevesine bağlanır; çerçeve üzerinde kara solda kalacak yönde yürünür
  const { x0, z0, x1, z1 } = D, W = x1 - x0, H = z1 - z0, C = 2 * (W + H);
  const cev = (x, z) => { const d = [[Math.abs(z - z1), x - x0], [Math.abs(x - x1), W + (z1 - z)], [Math.abs(z - z0), W + H + (x1 - x)], [Math.abs(x - x0), 2 * W + H + (z - z0)]]; d.sort((a, b) => a[0] - b[0]); return [d[0][1], d[0][0]]; };
  const kose = [[W, x1, z1], [W + H, x1, z0], [2 * W + H, x0, z0], [C, x0, z1]];
  const nok = (t) => { t = ((t % C) + C) % C; return t < W ? [x0 + t, z1] : t < W + H ? [x1, z1 - (t - W)] : t < 2 * W + H ? [x1 - (t - W - H), z0] : [x0, z0 + (t - 2 * W - H)]; };
  const kirp = acik.flatMap((g) => kirpCizgi(g, x0 + 1, z0 + 1, x1 - 1, z1 - 1)).filter((g) => g.length > 6); const uc = kirp.map((g) => ({ g, b: cev(g[0], g[1]), s: cev(g[g.length - 2], g[g.length - 1]) }));
  console.log('kıyı: kapalı', kapali.length, 'açık', acik.length, uc.map((u) => `${Math.round(u.b[1])}/${Math.round(u.s[1])}`).join(' '));
  const iyi = uc.filter((u) => u.b[1] < 1500 && u.s[1] < 1500), kull = new Set(), poly = [];
  for (const u of iyi) { if (kull.has(u)) continue; const c = []; let v = u; do { kull.add(v); for (const q of v.g) c.push(q); let en = null, dm = Infinity; for (const w of iyi) { const d = (((w.b[0] - v.s[0]) % C) + C) % C; if (d < dm && (!kull.has(w) || w === u)) { dm = d; en = w; } }
      for (const [t, x, z] of [...kose, ...kose.map(([t, x, z]) => [t + C, x, z])]) if (t > v.s[0] && t < v.s[0] + dm) c.push(x, z); v = en; } while (v && v !== u); poly.push(c); }
  return { ada: kapali, ana: poly };
}
/** 30 m'lik yükseklik ızgarası (terrarium z12) */
export async function yukseklikOku(ad) {
  const nx = Math.round((D.x1 - D.x0) / ad) + 1, nz = Math.round((D.z1 - D.z0) / ad) + 1, h = new Float32Array(nx * nz), Z = 12, n = 2 ** Z, on = new Map();
  const karo = async (x, y) => { const k = x + ',' + y; if (on.has(k)) return on.get(k); const yol = `.yerel-veri/dem/${Z}-${x}-${y}.png`; let v = null; if (existsSync(yol)) { const { data, info } = await sharp(yol).removeAlpha().raw().toBuffer({ resolveWithObject: true }); v = new Float32Array(65536); for (let i = 0; i < 65536; i++) v[i] = data[i * info.channels] * 256 + data[i * info.channels + 1] + data[i * info.channels + 2] / 256 - 32768; } on.set(k, v); return v; };
  for (let x = 2360; x < 2400; x++) for (let y = 1520; y < 1545; y++) await karo(x, y);
  const pk = (x, y) => { const v = on.get((x >> 8) + ',' + (y >> 8)); return v ? v[(y & 255) * 256 + (x & 255)] : 0; };
  for (let j = 0; j < nz; j++) { const lat = LAT0 - (D.z0 + j * ad) / KZ, s = (lat * Math.PI) / 180, py = ((1 - Math.log(Math.tan(s) + 1 / Math.cos(s)) / Math.PI) / 2) * n * 256 - 0.5, y = Math.floor(py), fy = py - y;
    for (let i = 0; i < nx; i++) { const lon = LON0 + (D.x0 + i * ad) / KX, px = ((lon + 180) / 360) * n * 256 - 0.5, x = Math.floor(px), fx = px - x; h[j * nx + i] = (pk(x, y) * (1 - fx) + pk(x + 1, y) * fx) * (1 - fy) + (pk(x, y + 1) * (1 - fx) + pk(x + 1, y + 1) * fx) * fy; } }
  return { h, nx, nz, ad };
}
export function bulaniklastir(h, nx, nz, r, tur = 2) {
  const t = new Float32Array(h.length);
  for (let k = 0; k < tur; k++) {
    for (let j = 0; j < nz; j++) { let s = 0; for (let i = -r; i <= r; i++) s += h[j * nx + Math.min(nx - 1, Math.max(0, i))]; for (let i = 0; i < nx; i++) { t[j * nx + i] = s / (2 * r + 1); s += h[j * nx + Math.min(nx - 1, i + r + 1)] - h[j * nx + Math.max(0, i - r)]; } }
    for (let i = 0; i < nx; i++) { let s = 0; for (let j = -r; j <= r; j++) s += t[Math.min(nz - 1, Math.max(0, j)) * nx + i]; for (let j = 0; j < nz; j++) { h[j * nx + i] = s / (2 * r + 1); s += t[Math.min(nz - 1, j + r + 1) * nx + i] - t[Math.max(0, j - r) * nx + i]; } }
  }
}

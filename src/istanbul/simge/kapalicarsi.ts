/** Kapalıçarşı: kiremit beşik çatılı sokak ağı, yükselen tonozlu ana caddeler, kurşun kubbeli İç Bedesten ve Sandal Bedesteni, kapılar */
import type { Kurucu, Simge } from '../motor/kurucu';
import { Ag, cephe, dik, dikPlan, diz, kenarlar, kubbe, silme, supur, type Aciklik, type N3 } from './yardimci-tarihi';

const KIR = ['#a25d43', '#955440', '#ab6950', '#94573f', '#a86048'], DUV = '#cdb796', H = 6.2;
const sac = (i: number) => { const a = Math.sin(i * 57.31 + 4.7) * 43758.5453; return a - Math.floor(a); };
/** Beşik çatı parçası: mahya x (yon 0) ya da z (yon 1) boyunca; uçları kalkan duvar */
function besik(cat: Ag, kal: Ag, x0: number, z0: number, x1: number, z1: number, y: number, h: number, yon: number, uc = true, duvar = 0) {
  const q = (a: number, b: number, c: number): N3 => (yon ? [x0 + x1 - (x0 + b), c, z0 + a] : [x0 + a, c, z0 + b]), A = yon ? z1 - z0 : x1 - x0, B = yon ? x1 - x0 : z1 - z0, s = 0.35;
  cat.dort(q(0, B + s, y - 0.12), q(A, B + s, y - 0.12), q(A, B / 2, y + h), q(0, B / 2, y + h)).dort(q(A, -s, y - 0.12), q(0, -s, y - 0.12), q(0, B / 2, y + h), q(A, B / 2, y + h));
  if (uc) kal.dort(q(A, B, y), q(A, 0, y), q(A, B / 2, y + h - 0.06), q(A, B / 2, y + h - 0.06)).dort(q(0, 0, y), q(0, B, y), q(0, B / 2, y + h - 0.06), q(0, B / 2, y + h - 0.06));
  if (duvar) kal.dort(q(0, B, y - duvar), q(A, B, y - duvar), q(A, B, y), q(0, B, y)).dort(q(A, 0, y - duvar), q(0, 0, y - duvar), q(0, 0, y), q(A, 0, y)).dort(q(A, B, y - duvar), q(A, 0, y - duvar), q(A, 0, y), q(A, B, y)).dort(q(0, 0, y - duvar), q(0, B, y - duvar), q(0, B, y), q(0, 0, y));
}
const X0 = -122, X1 = 122, Z0 = -40, Z1 = 68;
/** Doğu–batı ve kuzey–güney sokaklar: [konum, yarı en, ana cadde mi] */
const DB: [number, number, boolean][] = [[46, 3.6, true], [22, 2.2, false], [-2, 2.4, false], [-24, 2.2, false]];
const KG: [number, number, boolean][] = [[-98, 2.2, false], [-74, 2.2, false], [-50, 2.6, true], [-27, 2.2, false], [24, 2.2, false], [46, 2.6, true], [66, 2.2, false], [110, 2.2, false]];
const BED = [{ x: -1.5, z: 7, w: 45, d: 30, nx: 5, nz: 3, h: 10.5 }, { x: 88, z: 3, w: 40, d: 33, nx: 5, nz: 4, h: 9.6 }]; // İç Bedesten, Sandal Bedesteni
function kur(k: Kurucu) {
  const L = k.lod, cat = KIR.map(() => new Ag()), kal = new Ag(), cam = new Ag(), dis = dikPlan(X0, Z0, X1, Z1);
  if (L === 2) supur(k, dis, [[0, -4], [0, H]], 'siva', { renk: DUV, kapak: true, kapakMal: 'kiremit', kapakRenk: '#995a43' });
  else {
    kenarlar(k, dis, 0, (w) => { const n = Math.round(w / (L ? 14 : 5.4)); cephe(k, dik(w, H + 4.4, -4), diz(n, w - 2, { y: 0, w: L ? 7 : 3.4, h: 2.6, tip: 'basik', dolgu: 'ahsap', renk: '#5b4a3c' }).filter((a: Aciklik) => Math.abs(a.x) < w / 2 - 3), { mal: 'siva', renk: DUV, derin: 0.5, kemerN: 8, sove: 0.22, soveMal: 'tas', soveRenk: '#b9a88c' }); });
    silme(k, dis, H - 0.1, 0.5, 0.5, 'tas', '#b9a88c', 'kat'); supur(k, dis, [[0, H + 0.38], [-0.5, H + 0.4]], 'zemin', { renk: '#8f8272', kapak: true });
  }
  const bed = (x: number, z: number, e = 0) => BED.some((b) => Math.abs(x - b.x) < b.w / 2 + e && Math.abs(z - b.z) < b.d / 2 + e);
  // dükkân adaları: sokaklar arasındaki dilimlerde yan yana beşik çatılar
  const xs = [X0, ...KG.flatMap(([x, e]) => [x - e, x + e]), X1], zs = [Z0, ...[...DB].reverse().flatMap(([z, e]) => [z - e, z + e]), Z1]; let no = 0;
  for (let i = 0; i < xs.length; i += 2) for (let j = 0; j < zs.length; j += 2) {
    const a = xs[i] + 0.4, b = xs[i + 1] - 0.4, c = zs[j] + 0.4, d = zs[j + 1] - 0.4, yon = sac(i * 17 + j * 5) > 0.45 ? 1 : 0, U = yon ? b - a : d - c, n = Math.max(1, Math.round(U / (L === 0 ? 4.6 : L === 1 ? 8.5 : 20)));
    if (L === 2 && (i + j) % 4) continue;
    for (let s = 0; s < n; s++, no++) { const p = U / n, u0 = (yon ? a : c) + s * p + 0.15, u1 = u0 + p - 0.3, m = L ? 1 : 1 + Math.floor(sac(no) * 2.4), V = yon ? d - c : b - a;
      for (let t = 0; t < m; t++) { const v0 = (yon ? c : a) + (V * t) / m + 0.1, v1 = (yon ? c : a) + (V * (t + 1)) / m - 0.1, y = H + 0.7 + (L ? 0.4 : sac(no * 3 + t) * 1.5), R: [number, number, number, number] = yon ? [u0, v0, u1, v1] : [v0, u0, v1, u1]; if (bed((R[0] + R[2]) / 2, (R[1] + R[3]) / 2, 1)) continue;
        besik(cat[Math.floor(sac(no * 7 + t) * 5)], kal, ...R, y, (u1 - u0) * 0.27, yon ? 1 : 0, true, L === 2 ? 0 : y - H - 0.3);
        if (!L && sac(no * 11 + t) > 0.6) k.kutu(0.7, 1.7, 0.7, 'tugla', R[0] + (R[2] - R[0]) * 0.3, y + 0.4, R[1] + (R[3] - R[1]) * 0.35, 0, '#a8836c'); } }
  }
  // sokak tonozları: komşularından yüksek, yanlarda tepe pencereleri
  const sokak = (x0: number, z0: number, x1: number, z1: number, ana: boolean, yon: number) => { const y = H + (ana ? 4 : 2.9), r: [number, number, number, number] = [x0, z0, x1, z1]; if (L === 2 && !ana) return; const B = yon ? z1 - z0 : x1 - x0, n = L ? 1 : Math.max(1, Math.round(B / 30));
    for (let s = 0; s < n; s++) { const q: [number, number, number, number] = yon ? [r[0], z0 + (B * s) / n, r[2], z0 + (B * (s + 1)) / n - 0.02] : [x0 + (B * s) / n, r[1], x0 + (B * (s + 1)) / n - 0.02, r[3]]; if (yon && bed((q[0] + q[2]) / 2, (q[1] + q[3]) / 2)) continue; besik(cat[(s + (ana ? 0 : 2)) % 5], kal, ...q, y, ana ? 2 : 1.3, yon, s === 0 || s === n - 1, y - H); }
    if (!L) for (let s = 0; s < B / 6.4; s++) { const t = (s + 0.5) * 6.4; if (t > B - 1) break; for (const f of [0, 1]) { const u = yon ? (f ? x1 + 0.03 : x0 - 0.03) : f ? z1 + 0.03 : z0 - 0.03, c = (yon ? z0 : x0) + t, e = 0.55, yy = y - 1.25; const P = (o: number, h: number): N3 => (yon ? [u, h, c + (f ? -o : o)] : [c + (f ? o : -o), h, u]); cam.dort(P(-e, yy), P(e, yy), P(e, yy + 0.85), P(-e, yy + 0.85)); } } };
  for (const [z, e, ana] of DB) { if (z < 24 && z > -10) { const g = BED.map((b) => [b.x - b.w / 2, b.x + b.w / 2]), p = [X0, ...g.filter((_, i) => Math.abs(z - BED[i].z) < BED[i].d / 2 + 1).flat(), X1]; for (let i = 0; i < p.length; i += 2) if (p[i + 1] - p[i] > 6) sokak(p[i], z - e, p[i + 1], z + e, ana, 0); } else sokak(X0, z - e, X1, z + e, ana, 0); }
  for (const [x, e, ana] of KG) { if (bed(x, 5, 1)) { sokak(x - e, Z0, x + e, -14, ana, 1); sokak(x - e, 24.5, x + e, Z1, ana, 1); } else sokak(x - e, Z0, x + e, Z1, ana, 1); }
  cat.forEach((g, i) => g.koy(k, 'kiremit', KIR[i])); kal.koy(k, 'siva', '#cbb594'); cam.koy(k, 'cam', '#39444b');
  // bedestenler: kurşun kubbe ızgarası
  for (const b of BED) k.icinde([b.x, 0, b.z], 0, () => { const p = dikPlan(-b.w / 2, -b.d / 2, b.w / 2, b.d / 2);
    if (L === 2) supur(k, p, [[0, H - 1], [0, b.h]], 'tas', { renk: '#b9a68c', kapak: true, kapakMal: 'kursun', kapakRenk: '#929ca2' });
    else { kenarlar(k, p, 0, (w) => cephe(k, dik(w, b.h - H + 1, H - 1), L ? [] : diz(Math.round(w / 7), w - 2, { y: H + 1.6, w: 1.1, h: 0.9, bol: [2, 2], sove: 0.15 }), { mal: 'tas', renk: '#b9a68c', derin: 0.3 })); silme(k, p, b.h - 0.4, 0.5, 0.5, 'tas', '#c8b79c', 'kat'); supur(k, p, [[0.1, b.h + 0.08], [-0.2, b.h + 0.25]], 'kursun', { renk: '#929ca2', kapak: true }); }
    const a = b.w / b.nx, c = b.d / b.nz, r = Math.min(a, c) * 0.42; for (let i = 0; i < b.nx; i++) for (let j = 0; j < b.nz; j++) if (L < 2 || (i + j) % 2 === 0) kubbe(k, -b.w / 2 + (i + 0.5) * a, b.h + 0.2, -b.d / 2 + (j + 0.5) * c, r, r * 0.66, { n: 18, renk: '#98a2a8', dilim: 12, alem: L ? 0 : 1.2 }); });
  // Nuruosmaniye ve Beyazıt kapıları (ana caddenin iki ucu), iki yan kapı
  if (L < 2) for (const [x, z, ry, w, h] of [[X1 + 1.05, 46, Math.PI / 2, 13, 12.4], [X0 - 1.05, 46, -Math.PI / 2, 12, 11], [-50, Z1 + 1.05, 0, 9, 9.6], [46, Z0 - 1.05, Math.PI, 9, 9.6]]) k.icinde([x, 0, z], ry, () => {
    cephe(k, [[-w / 2, -3], [w / 2, -3], [w / 2, h], [w * 0.3, h + 0.2], [w * 0.2, h + 1.5], [0, h + 2.1], [-w * 0.2, h + 1.5], [-w * 0.3, h + 0.2], [-w / 2, h]], [{ x: 0, y: 0, w: w * 0.42, h: h * 0.42, tip: 'kemer', dolgu: 'tas', renk: '#463c32' }], { mal: 'mermer', renk: '#d8cbb3', derin: 0.9, kalin: 2.4, sove: 0.5, soveRenk: '#e6dcc8', kemerN: 10 }); if (L) return;
    for (const s of [-1, 1]) k.kutu(0.8, h - 0.6, 0.35, 'mermer', s * w * 0.41, 0, 0.15, 0, '#e6dcc8'); k.kutu(w + 0.5, 0.5, 0.5, 'mermer', 0, h - 0.7, 0.1, 0, '#e6dcc8'); k.kutu(w * 0.5, 1.2, 0.12, 'mermer', 0, h * 0.72, 0.08, 0, '#2f5a4c'); });
}
export const KAPALICARSI: Simge = { id: 'kapalicarsi', yaricap: 142, yukseklik: 15, duzluk: 110, kur };

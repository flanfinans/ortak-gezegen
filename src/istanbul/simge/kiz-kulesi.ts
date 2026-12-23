/** Kız Kulesi: kayalık adacık, taş hisar, beyaz kare gövde, demir balkon, sekizgen köşk, koyu kurşun külah ve bayrak direği */
import * as THREE from 'three';
import type { Kurucu, Simge } from '../motor/kurucu';
import { Ag, cephe, dik, dikPlan, diz, donel, kenarlar, kirma, PI, sec, supur, type N2 } from './yardimci-tarihi';

const BEYAZ = '#e8e0d0', TASR = '#b3a58c', KOYU = '#4d575d';
const sac = (i: number) => { const a = Math.sin(i * 127.1 + 11.7) * 43758.5453; return a - Math.floor(a); };
/** Adanın kıyı çizgisi */
const ADA: N2[] = [[-20.4, -13.5], [-16.8, -16.6], [-4, -17.1], [13.6, -16.6], [17.4, -10.8], [20.8, -3.6], [22.5, 1], [22.8, 13], [21.6, 23], [12, 24.2], [-3, 24.5], [-17, 24.2], [-20.2, 19.5], [-22, 13], [-21, 0]];
function kule(k: Kurucu) {
  const L = k.lod;
  supur(k, ADA, L ? [[3, -3], [0, 0.9]] : [[2.6, -3], [1, -0.6], [0.3, 0.1], [0.3, 0.35], [0, 0.35], [0, 0.9]], 'tas', { renk: '#9d9382', kapak: true, kapakRenk: '#c4baa8' });
  if (!L) { const g = [0, 1].map((t) => { const q = new THREE.IcosahedronGeometry(1, 0); if (t) q.rotateX(0.7); return q; }); // kıyı kayaları
    for (let i = 0; i < 84; i++) { const t = (i / 84) * ADA.length, a = ADA[Math.floor(t)], b = ADA[(Math.floor(t) + 1) % ADA.length], f = t % 1, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f, d = 1 + (1.2 + sac(i) * 2.2) / Math.hypot(x, z), s = 0.7 + sac(i + 90) * 1.25; k.ekle(g[i % 2].clone().scale(1.25, 0.62, 1), 'tas', [x * d, -0.55 + sac(i + 40) * 0.5, z * d], ['#837a6b', '#948a79', '#77705f'][i % 3], [0, sac(i + 7) * 6, 0], [s, s, s]); } }
  // hisar: kaba taş duvar, mazgal dişleri
  const h = dikPlan(-8, -9.1, 8, 4.2); supur(k, h, L === 2 ? [[0, 0], [0, 7.6]] : [[0.35, 0], [0.1, 1.2], [0, 7.2], [0, 7.6], [-0.7, 7.6], [-0.7, 6.7]], 'tas', { renk: TASR, kapak: true, kapakRenk: '#b9ad98' });
  if (!L) { kenarlar(k, h, 0, (w, i) => { const n = Math.round(w / 2); for (let j = 0; j < n; j++) if ((j + i) % 2 === 0 || j === n - 1) k.kutu(0.95, 0.75, 0.62, 'tas', ((j + 0.5) / n - 0.5) * w, 7.55, -0.34, 0, j % 3 ? TASR : '#a89a82'); if (i < 3) for (const x of [-0.28, 0.04, 0.32]) { k.kutu(0.85, 1.25, 0.14, 'tas', x * w, 3.7, 0.08, 0, '#cabda5'); k.kutu(0.5, 0.95, 0.06, 'cam', x * w, 3.85, 0.14); } }); }
  // sıvalı ek yapı ve kiremit çatı
  const e = dikPlan(-8.6, 3.4, 8.8, 9.6); if (L === 2) supur(k, e, [[0, 0], [0, 4.6]], 'siva', { renk: BEYAZ });
  else kenarlar(k, e, 0.9, (w, i) => cephe(k, dik(w, 3.8), i === 0 ? [] : diz(Math.round(w / 1.75), w - 1, { y: 0.9, w: 1, h: 1.55, tip: 'duz', bol: [2, 2], sove: 0.12 }), { mal: 'siva', renk: BEYAZ, derin: 0.22, soveMal: 'ahsap', soveRenk: '#a5745a' }));
  kirma(k, 0.1, 4.7, 6.5, 18.6, 7.4, 1.75, 'kiremit', '#b0604a'); if (!L) k.kutu(18.4, 0.14, 7.2, 'ahsap', 0.1, 4.56, 6.5, 0, '#e2d8c6');
  if (L < 2) { cephe3(k, -1.2, 9.6); }
  // gövde
  k.icinde([-2.5, 0, 5.6], 0, () => {
    const g = new Ag(), y1 = 14.6, a = 3.35, b = 3; for (let i = 0; i < 4; i++) { const f = (i * PI) / 2, R = (x: number, z: number, y: number): [number, number, number] => [x * Math.cos(f) + z * Math.sin(f), y, -x * Math.sin(f) + z * Math.cos(f)]; g.dort(R(-a, a, 0), R(a, a, 0), R(b, b, y1), R(-b, b, y1)); } g.koy(k, 'siva', BEYAZ);
    if (!L) for (let i = 0; i < 4; i++) k.icinde([0, 0, 0], (i * PI) / 2, () => { // köşe taşları ve pencereler
      for (let j = 0; j < 12; j++) { const y = 0.9 + j * 1.14, t = a - ((a - b) * (y + 0.5)) / y1; k.kutu(j % 2 ? 0.95 : 0.6, 1.06, 0.12, 'tas', -t + (j % 2 ? 0.42 : 0.24), y, t, 0, '#cbbfa9'); k.kutu(j % 2 ? 0.6 : 0.95, 1.06, 0.12, 'tas', t - (j % 2 ? 0.24 : 0.42), y, t, 0, '#cbbfa9'); }
      for (const [x, y] of [[0, 11.4], [i % 2 ? 0.9 : -0.9, 8.1]]) { const t = a - ((a - b) * y) / y1; k.icinde([x, y, t + 0.16], 0, () => cephe(k, dik(1.25, 2.1, -0.2), [{ x: 0, y: 0.05, w: 0.72, h: 1.15 }], { renk: '#d3c8b3', derin: 0.12, kalin: 0.3, kemerN: 6 })); }
    });
    // kareden sekizgene açılan konsollu balkon
    const m = 8; donel(k, L ? [[3.2, 14], [4.75, 16.6], [4.75, 17], [2.9, 17.02]] : [[3.24, 13.9], [3.3, 14.4], [3.42, 14.5], [3.5, 15], [4.1, 15.75], [4.2, 15.8], [4.62, 16.4], [4.86, 16.45], [4.86, 16.85], [2.9, 16.9]], sec(k, m, m, 6), 'tas', { renk: '#d6ccb9', koseli: true });
    if (!L) { const p = Array.from({ length: 8 }, (_, i) => { const f = PI / 8 + (i * PI) / 4; return [Math.sin(f) * 4.72, Math.cos(f) * 4.72] as N2; }); // demir korkuluk
      kenarlar(k, p, 16.85, (w) => { for (const y of [0.12, 0.98]) k.kutu(w, 0.08, 0.08, 'metal', 0, y, -0.02, 0, '#33393c'); for (let j = 0; j < 9; j++) k.kutu(0.05, 0.95, 0.05, 'metal', ((j + 0.5) / 9 - 0.5) * w, 0.08, -0.02, 0, '#33393c'); k.kutu(0.13, 1.15, 0.13, 'metal', -w / 2, 0, 0, 0, '#33393c'); }); for (let i = 0; i < 8; i++) { const f = (i * PI) / 4 + PI / 8; k.icinde([0, 0, 0], f, () => k.kutu(0.3, 1.5, 0.9, 'tas', 0, 14.8, 3.55, 0, '#c9bea9')); } }
    // sekizgen köşk
    const r = 3.05; if (L === 2) donel(k, [[r, 17], [r, 21]], 6, 'siva', { renk: BEYAZ, koseli: true });
    else for (let i = 0; i < 8; i++) { const f = (i * PI) / 4, t = r * Math.cos(PI / 8); k.icinde([Math.sin(f) * t, 16.88, Math.cos(f) * t], f, () => { const w = 2 * r * Math.sin(PI / 8); cephe(k, dik(w, 4.1), [{ x: 0, y: 0.75, w: 1.15, h: 1.55, bol: [2, 2] }], { mal: 'siva', renk: BEYAZ, derin: 0.2, sove: 0.12, soveRenk: '#d2c7b3' }); if (!L) k.kutu(0.26, 4.1, 0.26, 'tas', -w / 2, 0, -0.05, 0, '#d6ccb9'); }); }
    donel(k, L ? [[3.1, 20.7], [3.65, 21.2], [3.4, 21.4]] : [[3.05, 20.6], [3.2, 20.7], [3.25, 20.95], [3.6, 21.1], [3.6, 21.35], [3.3, 21.4]], sec(k, 8, 8, 6), 'tas', { renk: '#d6ccb9', koseli: true });
    // çan biçimli koyu kurşun külah
    const kul: N2[] = L === 2 ? [[3.6, 21.3], [2.7, 23.6], [1, 25.2], [0, 27.6]] : [[3.62, 21.36], [3.45, 21.6], [3.3, 22.2], [3.05, 23], [2.6, 23.8], [1.95, 24.5], [1.35, 24.95], [1.2, 25.1]]; donel(k, kul, sec(k, 24, 10, 6), 'kursun', { renk: KOYU });
    if (!L) for (let i = 0; i < 16; i++) { const f = (i / 16) * 2 * PI; k.icinde([0, 0, 0], f, () => k.boru([[0, 21.6, 3.5], [0, 22.2, 3.35], [0, 23, 3.1], [0, 23.8, 2.65], [0, 24.5, 2], [0, 25, 1.3]], 0.06, 'kursun', 3, '#3f484d', 5)); }
    if (L < 2) { donel(k, L ? [[1.25, 25], [1.5, 25.3], [1.05, 25.35], [1.05, 26.5], [0.12, 27.7]] : [[1.2, 25], [1.62, 25.15], [1.62, 25.32], [1.02, 25.34], [1.02, 26.35], [1.3, 26.45], [1.3, 26.6], [1, 26.95], [0.5, 27.4], [0.14, 27.8]], sec(k, 12, 6, 4), 'kursun', { renk: KOYU }); if (!L) for (let i = 0; i < 8; i++) { const f = (i * PI) / 4; k.kutu(0.05, 0.75, 0.05, 'metal', Math.sin(f) * 1.56, 25.3, Math.cos(f) * 1.56, f, '#33393c'); k.kutu(0.42, 0.62, 0.05, 'cam', Math.sin(f) * 1.02, 25.55, Math.cos(f) * 1.02, f); } if (!L) donel(k, [[1.6, 26.02], [1.52, 26.02], [1.52, 26.1], [1.6, 26.1], [1.6, 26.02]].reverse() as N2[], 16, 'metal', { renk: '#33393c' }); }
    // direk ve bayrak
    donel(k, L ? [[0.16, 27.4], [0.1, 36.2]] : [[0.13, 27.7], [0.09, 35.6], [0.2, 35.7], [0.22, 35.95], [0.06, 36.2], [0, 36.9]], sec(k, 6, 4, 3), 'metal', { renk: '#e9e6de' });
    if (L < 2) { const n = sec(k, 8, 2, 1), W = 2.9, H = 1.9, q = (i: number, y: number): [number, number, number] => { const t = i / n; return [0.12 + t * W, 33.2 + y - t * 0.25, Math.sin(t * 5.2) * 0.22 * t]; }; const b = new Ag(); for (let i = 0; i < n; i++) { b.dort(q(i, 0), q(i + 1, 0), q(i + 1, H), q(i, H)); b.dort(q(i + 1, 0), q(i, 0), q(i, H), q(i + 1, H)); } b.koy(k, 'boya', '#c8202b'); if (!L) ayYildiz(k, H, (s, y, f) => { const t = s / W; return [0.12 + s, 33.2 + y - t * 0.25, Math.sin(t * 5.2) * 0.22 * t + f * 0.03]; }); }
  });
  // kırmızı beyaz küçük fener ve iskele
  for (const [y0, y1, r] of [[0.9, 2.3, '#f0ece4'], [2.3, 3.3, '#c23a34'], [3.3, 4.7, '#f0ece4']] as [number, number, string][]) if (L < 2) donel(k, [[1.25 - (y0 - 0.9) * 0.16, y0], [1.25 - (y1 - 0.9) * 0.16, y1]], sec(k, 14, 6, 4), 'boya', { x: -17, z: -13, renk: r }); if (!L) donel(k, [[0.8, 4.7], [0.8, 4.85], [0.3, 4.9], [0.3, 5.5], [0, 5.8]], 10, 'metal', { x: -17, z: -13, renk: '#7a2b28' });
  if (!L) { k.kutu(8, 0.3, 3.4, 'ahsap', 25.4, 0.62, 12, 0, '#8a7258'); for (const x of [23.5, 26, 28.5]) for (const z of [10.5, 13.5]) k.silindir(0.16, 0.16, 4.6, 'ahsap', x, -3, z, 6, '#5f4d3b');
    // teras: alçak taş set, şemsiyeler
    k.kutu(38, 0.55, 0.5, 'tas', 0.5, 0.9, 22.8, 0, '#cfc5b2'); for (let i = 0; i < 10; i++) { const x = -14 + (i % 5) * 7, z = i < 5 ? 14.6 : 19; k.kutu(0.09, 2.5, 0.09, 'ahsap', x, 0.9, z, 0, '#8a6b4c'); donel(k, [[1.75, 2.95], [1.7, 3.05], [0, 3.75]], 8, 'boya', { x, z, renk: i % 3 ? '#efe9dc' : '#e2d7c2', koseli: true }); k.kutu(1.5, 0.72, 0.8, 'ahsap', x + 1.4, 0.9, z, 0, '#9b7c5a'); } }
}
/** Bayrağın dalgalı yüzeyine oturan ay ve yıldız (ölçüler bayrak boyuna oranla) */
function ayYildiz(k: Kurucu, G: number, yuz: (s: number, y: number, f: number) => [number, number, number]) {
  const g = new Ag(), n = 16, a0 = 0.62, ay = (i: number, dis: boolean): N2 => { const t = i / n, a = a0 + t * (2 * PI - 2 * a0), b = 0.79 + t * (2 * PI - 1.58); return dis ? [(0.5 + Math.cos(a) * 0.25) * G, (0.5 + Math.sin(a) * 0.25) * G] : [(0.5625 + Math.cos(b) * 0.2) * G, (0.5 + Math.sin(b) * 0.2) * G]; };
  const yil = (i: number): N2 => { const a = PI + (i * PI) / 5, r = i % 2 ? 0.048 : 0.125; return [(0.82 + Math.cos(a) * r) * G, (0.5 + Math.sin(a) * r) * G]; }, dort = (p: N2[]) => { const [a, b, c, d] = p; g.dort(yuz(...a, 1), yuz(...b, 1), yuz(...c, 1), yuz(...d, 1)).dort(yuz(...d, -1), yuz(...c, -1), yuz(...b, -1), yuz(...a, -1)); };
  for (let i = 0; i < n; i++) dort([ay(i, true), ay(i + 1, true), ay(i + 1, false), ay(i, false)]);
  for (let i = 0; i < 10; i += 2) dort([[0.82 * G, 0.5 * G], yil(i + 9), yil(i), yil(i + 1)]);
  g.koy(k, 'boya', '#f4f1ea');
}
/** Ek yapının ortasındaki üçgen alınlıklı giriş */
function cephe3(k: Kurucu, x: number, z: number) {
  k.icinde([x, 0.9, z + 0.8], 0, () => { cephe(k, [[-2.3, 0], [2.3, 0], [2.3, 3.9], [0, 5.1], [-2.3, 3.9]], [{ x: 0, y: 0, w: 1.5, h: 2.1, dolgu: 'ahsap', renk: '#7d5542' }], { mal: 'siva', renk: '#efe8da', derin: 0.3, sove: 0.14, soveRenk: '#c9bda6' }); for (const s of [-1, 1]) { const g = new Ag(); g.dort([s * 2.6, 3.78, s > 0 ? 0.35 : -3.2], [s * 2.6, 3.78, s > 0 ? -3.2 : 0.35], [0, 5.3, s > 0 ? -3.2 : 0.35], [0, 5.3, s > 0 ? 0.35 : -3.2]); g.koy(k, 'kiremit', '#b0604a'); const y = new Ag(); y.dort([s * 2.3, 0, s > 0 ? 0 : -0.8], [s * 2.3, 0, s > 0 ? -0.8 : 0], [s * 2.3, 3.9, s > 0 ? -0.8 : 0], [s * 2.3, 3.9, s > 0 ? 0 : -0.8]); y.koy(k, 'siva', '#efe8da'); } });
}
export const KIZKULESI: Simge = { id: 'kiz-kulesi', yaricap: 31, yukseklik: 36, duzluk: 30, kur: (k) => { k.icinde([-1.9, 0, 0.4], 0.16, () => kule(k)); } };

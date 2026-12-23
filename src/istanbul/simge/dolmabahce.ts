/** Dolmabahçe Sarayı: Selamlık, Muayede Salonu, Harem, Veliaht Dairesi, rıhtım kapıları ve saat kulesi. Yerel +z deniz */
import type { Kurucu, Simge } from '../motor/kurucu';
import { alinlik, cati, kutle, rihtim, yaliKapisi, type Kat, type Kutle } from './saray-orgu';
import { cephe, dik, dikPlan, donel, kemerKusak, PI, sec, silme, supur, type N2 } from './yardimci-tarihi';

const M = '#ddd3bf', A = '#ebe4d5', DAM = '#a3abaf';
const IKI: Kat[] = [{ h: 6.4, w: 1.5, ph: 3.5, y: 1.1 }, { h: 6.6, w: 1.5, ph: 3.9, y: 1.1, tip: 'kemer' }];
const ort: Omit<Kutle, 'kat' | 'ara'> = { renk: M, acik: A, dam: DAM, taban: 1.4, arkaAra: 7.4 };
const SELAMLIK: N2[] = [[-134.5, 24], [-134.5, -15], [-125, -15.4], [-104.8, -15.4], [-104.8, -20.9], [-80.3, -20.9], [-80.3, -15.6], [-52.6, -15.6], [-52.6, -21.5], [-40.8, -21.5], [-40.8, 23.6], [-50.6, 23.6], [-50.6, 19.4], [-73.6, 19.4], [-73.6, 23.8], [-102.6, 23.8], [-102.6, 19.6], [-125.1, 19.6], [-125.1, 24]];
const HAREM: N2[] = [[53.5, 24.5], [53.5, -20.4], [70, -20.4], [70, -16.4], [95.5, -16.4], [95.5, -20], [111, -20], [111, -114], [150.5, -114], [150.5, 2.8], [147, 2.8], [147, 24.5], [138.2, 24.5], [138.2, 20.2], [116.1, 20.2], [116.1, 24.6], [85.6, 24.6], [85.6, 20.2], [64, 20.2], [64, 24.5]];
const VELIAHT: N2[] = [[158.6, 25.8], [158.6, -12.4], [236.1, -12.4], [236.1, 25.8], [218.9, 25.8], [218.9, 23.3], [177.7, 23.3], [177.7, 25.8]];
/** Kenarın denize bakıp bakmadığı: iki ucu da öndeyse */
const denizde = (p: N2[], z: number) => (i: number) => p[i][1] > z && p[(i + 1) % p.length][1] > z;

function saatKulesi(k: Kurucu) {
  const L = k.lod, R = '#d9cfba', D = '#e4dccb'; if (L < 2) supur(k, dikPlan(-7.5, -7.5, 7.5, 7.5), L ? [[0, -3], [0, 0.9]] : [[1, -3], [1, 0.3], [0.5, 0.3], [0.5, 0.6], [0, 0.6], [0, 0.9]], 'mermer', { renk: '#cbc2b1', kapak: true });
  const kat: [number, number, number][] = [[4.1, 0.9, 7.6], [3.45, 8.5, 7], [2.95, 15.5, 5.6], [2.75, 21.1, 5.2]];
  if (L === 2) { for (const [r, y, h] of [[4, 0, 8.5], [3.3, 8.5, 7], [2.8, 15.5, 10.8]]) k.kutu(2 * r, h, 2 * r, 'mermer', 0, y, 0, 0, R); donel(k, [[2.4, 26.3], [1.6, 27.6], [0, 30]], 4, 'mermer', { renk: R, koseli: true }); return; }
  kat.forEach(([r, y, h], j) => {
    for (let i = 0; i < 4; i++) k.icinde([0, 0, 0], (i * PI) / 2, () => { k.icinde([0, y, r], 0, () => {
      cephe(k, dik(2 * r, h), j < 3 ? [{ x: 0, y: j ? 1.5 : 0.1, w: j === 2 ? 1.4 : 1.9, h: [3.6, 2.4, 2.6][j], tip: j === 2 ? 'duz' : 'kemer', bol: [2, 4], sove: 0.25, dolgu: j ? undefined : 'ahsap', renk: j ? undefined : '#5d4230' }] : [], { mal: 'mermer', renk: R, derin: 0.4, soveRenk: D }); if (L && j < 3) return;
      if (j === 3) { if (L) { k.kutu(2.3, 2.3, 0.12, 'siva', 0, 1.7, 0.02, 0, '#f3efe4'); return; } k.icinde([0, 2.9, 0], 0, () => { kemerKusak(k, 0, 0, 0, [1.2, 1.2], [1.5, 1.5], 0.22, 'mermer', { renk: D, n: 24, a0: 0, a1: 2 * PI }); k.icinde([0, 0, 0.05], PI / 2 - PI / 2, () => { cephe(k, Array.from({ length: 24 }, (_, q) => { const a = (q / 24) * 2 * PI; return [Math.cos(a) * 1.22, Math.sin(a) * 1.22] as N2; }), [], { mal: 'siva', renk: '#f4f0e6' }); for (let q = 0; q < 12; q++) { const a = (q / 12) * 2 * PI; k.kutu(0.1, 0.1, 0.05, 'metal', Math.cos(a) * 1, Math.sin(a) * 1 - 0.05, 0.02, 0, '#23272a'); } k.kutu(0.09, 0.85, 0.05, 'metal', 0, 0, 0.05, 0, '#23272a'); k.kutu(0.55, 0.1, 0.05, 'metal', 0.27, -0.05, 0.05, 0, '#23272a'); }); }); }
      else for (const s of [-1, 1]) for (const q of j === 0 ? [0.94, 0.68] : [0.9, 0.66]) donel(k, [[0.44, 0], [0.42, 0.9], [0.3, 1.05], [0.25, h - 1.7], [0.42, h - 1.1]], 6, 'mermer', { x: s * r * q, z: 0.36, renk: D });
    }); });
    silme(k, dikPlan(-r, -r, r, r), y + h - 1.1, j === 3 ? 0.55 : 0.85, 1.1, 'mermer', D, 'sacak', { kapak: true }); if (!L && j < 3) { const c = r - 0.35; for (const x of [-c, c]) for (const z of [-c, c]) donel(k, [[0.4, 0], [0.4, 0.3], [0.18, 0.45], [0.36, 0.9], [0, 1.45]], 6, 'mermer', { x, y: y + h, z, renk: D }); }
  });
  donel(k, L ? [[2.5, 26.2], [1.6, 27.4], [1.2, 28.6], [0, 29.6]] : [[2.6, 26.25], [2.5, 26.6], [1.7, 26.9], [1.75, 27.4], [2, 27.6], [1.7, 27.9], [1.15, 28.2], [1.2, 28.8], [0.7, 29.3], [0.2, 29.5], [0.12, 30.6], [0, 31.4]], sec(k, 12, 6, 4), 'mermer', { renk: D });
}
/** Muayede Salonu: 36 m'ye çıkan orta kütle, dev kemerli pencereler, çift sütunlar */
function muayede(k: Kurucu) {
  const L = k.lod, on: N2[] = [[-23.4, 20], [-23.4, -14], [-14, -14], [-14, -33], [31.6, -33], [31.6, -14], [39.9, -14], [39.9, 20], [22.4, 20], [22.4, 25.6], [-5.9, 25.6], [-5.9, 20]];
  const H = kutle(k, on, { ...ort, taban: 1.8, kat: [{ h: 13.6, w: 3, ph: 9.8, y: 1.2, tip: 'kemer' }, { h: 8.4, w: 1.5, ph: 4.8, y: 1.2, tip: 'kemer', adet: 2 }], ara: 7.1, arkaAra: 11, on: denizde(on, 15), sacak: 1.4, plaster: 'cift', uzak: dikPlan(-23.4, -14, 39.9, 22) });
  if (L === 2) k.kutu(45, H, 19, 'mermer', 8.8, 0, -23.4, 0, M);
  // saçak üstü taçlar ve ana kubbeyi gizleyen basık çatı
  if (!L) for (const x of [-14.6, 8.2, 31.2]) k.icinde([x, H + 1.4, x === 8.2 ? 25.4 : 19.8], 0, () => cephe(k, [[-3.4, 0], [3.4, 0], [3, 0.7], [1.6, 0.9], [1.2, 1.9], [0, 2.5], [-1.2, 1.9], [-1.6, 0.9], [-3, 0.7]], [], { mal: 'mermer', renk: A, kalin: 0.5 }));
  cati(k, -12.5, -31, 30, 17, H + 0.9, 7.4, DAM, 5); if (L < 2) { cati(k, -22, -12.5, 38.4, 18.5, H + 0.8, 2.6, DAM); if (!L) { k.kutu(7.6, 1.3, 7.6, 'mermer', 8.75, H + 7.6, -7, 0, A); donel(k, [[0.12, H + 8.9], [0.06, H + 19]], 6, 'metal', { x: 8.75, z: -7, renk: '#e8e5de' }); } }
  // yan bağlantı kütleleri
  for (const [x0, x1] of [[-41.3, -23.2], [39.7, 53.6]]) { const p = dikPlan(x0, -17.5, x1, 16), h = kutle(k, p, { ...ort, kat: IKI, ara: 4.8, on: (i) => i === 2 }); cati(k, x0, -16.5, x1, 15, h + 0.9, 1.8, DAM); }
  // deniz merdiveni ve sahanlık
  if (L < 2) { supur(k, dikPlan(-4, 25, 20.5, 32), L ? [[0, -3], [0, 1.8]] : [[2, -3], [2, 0.3], [1.5, 0.3], [1.5, 0.7], [1, 0.7], [1, 1.1], [0.5, 1.1], [0.5, 1.45], [0, 1.45], [0, 1.8]], 'mermer', { renk: '#cfc6b5', kapak: true }); alinlikSutun(k); }
}
/** Orta çıkmanın önündeki dev çift sütunlar */
const alinlikSutun = (k: Kurucu) => { if (k.lod) return; for (let i = 0; i < 5; i++) for (const s of [-0.75, 0.75]) donel(k, [[0.75, 0], [0.75, 1.5], [0.52, 1.8], [0.44, 11.2], [0.78, 12.6]], 9, 'mermer', { x: 8.25 + (i - 2) * 7.02 + s, y: 1.8, z: 26.5, renk: A }); };
function kur(k: Kurucu) {
  const L = k.lod, ara = 4.3;
  if (L < 2) supur(k, dikPlan(-140, 14, 243, 45), [[0, -3], [0, 0.12]], 'cim', { renk: '#7f9360', kapak: true });
  let h = kutle(k, SELAMLIK, { ...ort, kat: IKI, ara, on: denizde(SELAMLIK, 15), uzak: dikPlan(-134.5, -17, -40.8, 22) }); for (const [a, b, c, d] of [[-134, -15, -104, 19], [-104, -20, -73, 23], [-73, -15, -41, 19]]) cati(k, a, b, c, d, h + 0.9, 3, DAM);
  k.icinde([-88.1, 0, 23.8], 0, () => alinlik(k, 15.4, 1.4, 13, 6, 3.4, A, DAM));
  h = kutle(k, HAREM, { ...ort, kat: IKI, ara, on: denizde(HAREM, 15), uzak: [[53.5, 22.5], [53.5, -20], [111, -20], [111, -114], [150.5, -114], [150.5, 22.5]] }); for (const [a, b, c, d] of [[54, -19, 86, 19], [86, -19, 116, 23], [116, -19, 150, 19], [112, -113, 149.5, -67], [112, -66, 149.5, -20]]) cati(k, a, b, c, d, h + 0.9, 3, DAM);
  k.icinde([100.9, 0, 24.6], 0, () => alinlik(k, 15.4, 1.4, 13, 6, 3.4, A, DAM));
  h = kutle(k, VELIAHT, { ...ort, kat: [{ h: 4.6, w: 1.4, ph: 2.6, y: 0.9 }, { h: 5.2, w: 1.4, ph: 3.2, y: 0.9 }, { h: 5, w: 1.4, ph: 3, y: 0.9, tip: 'kemer' }], ara, on: denizde(VELIAHT, 15), uzak: dikPlan(158.6, -12.4, 236.1, 24.5) }); cati(k, 160, -11, 197, 22, h + 0.9, 2.8, DAM); cati(k, 197.4, -11, 235, 22, h + 0.9, 2.8, DAM);
  k.icinde([198.3, 0, 23.3], 0, () => alinlik(k, 19, 1.4, 14.8, 8, 3.2, A, DAM, 3)); muayede(k);
  rihtim(k, -168, 247, 53.6, 47, { renk: A, kapi: [-88, 8.2, 101, 198] });
  if (L < 2) { yaliKapisi(k, -158.4, -61, 6.4, 12, A, PI); for (const s of [-1, 1]) k.kutu(4.6, 7, 3.4, 'mermer', -158.4 + s * 8.2, 0, -60.6, 0, M); } // Saltanat Kapısı
  k.icinde([-380.6, 0, 22.5], 0, () => saatKulesi(k));
}
export const DOLMABAHCE: Simge = { id: 'dolmabahce', yaricap: 250, yukseklik: 34, duzluk: 200, kur: (k) => { k.icinde([3, 0, 8], 0.3683, () => kur(k)); } };

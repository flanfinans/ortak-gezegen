/** Beylerbeyi ve Çırağan sarayları. Yerel +z deniz */
import type { Kurucu, Simge } from '../motor/kurucu';
import { cati, kutle, rihtim, type Kat } from './saray-orgu';
import { cephe, dik, dikPlan, donel, kemerKusak, PI, supur, sutun, type N2 } from './yardimci-tarihi';

const one = (p: N2[], z: number) => (i: number) => p[i][1] > z && p[(i + 1) % p.length][1] > z;

// ---------------------------------------------------------------- Beylerbeyi
const BM = '#cfc6b5', BA = '#e0d8c8', BD = '#a0a8ac';
const BEY: N2[] = [[31.4, 14.3], [31.4, 3.5], [36.7, 3.5], [36.7, -17.7], [31.4, -17.7], [31.4, -26.2], [14.5, -26.2], [14.5, -28.9], [5.8, -28.9], [5.8, -26.2], [-6.4, -26.2], [-6.4, -28.9], [-14.7, -28.9], [-14.7, -26.2], [-32, -26.2], [-32, -18], [-37.3, -18], [-37.3, 3.2], [-32, 3.2], [-32, 14.3], [-18.3, 14.3], [-18.3, 17.4], [-6.4, 17.4], [-6.4, 14.3], [5.8, 14.3], [5.8, 17.4], [17.5, 17.4], [17.5, 14.3]];
function beylerbeyi(k: Kurucu) {
  const L = k.lod, kat: Kat[] = [{ h: 7.6, w: 1.25, ph: 4.4, y: 1.2, orta: 2.1 }, { h: 7.8, w: 1.25, ph: 4.7, y: 1.1, tip: 'kemer', orta: 2.1 }];
  const H = kutle(k, BEY, { kat, ara: 4.1, arkaAra: 4.4, plaster: 'cift', zengin: true, renk: BM, acik: BA, dam: BD, taban: 2.2, on: one(BEY, 10), sacak: 1, uzak: dikPlan(-34, -27, 34, 15.5) });
  for (const [x0, z0, x1, z1] of [[-31, -25, -12, 13], [-11.5, -25, 11, 13], [11.5, -25, 30.5, 13]]) cati(k, x0, z0, x1, z1, H + 0.85, 1.7, BD, 2);
  if (L < 2) for (const s of [-1, 1]) cati(k, s < 0 ? -36.5 : 30, -17, s < 0 ? -30 : 36, 2.6, H + 0.8, 1, BD);
  if (!L) { // çıkmaların iri kemerli orta pencere tacı ve saçak üstü madalyonlar; ortadaki sütunlu giriş
    for (const x of [-12.35, 11.65]) { k.icinde([x, 0, 17.42], 0, () => { kemerKusak(k, 0, 14.6, 0.05, [1.7, 1.7], [2.2, 2.2], 0.34, 'mermer', { renk: BA, n: 14 }); }); }
    for (const x of [-25, 0, 24.5]) k.icinde([x, H + 1.5, 14.1], 0, () => cephe(k, [[-2.2, 0], [2.2, 0], [1.9, 0.5], ...[0.8, 0.5, 0.2].map((t) => [Math.cos(PI * (1 - t)) * 1.5, 0.5 + Math.sin(PI * t) * 1.2] as N2), [-1.9, 0.5]], [], { mal: 'mermer', renk: BA, kalin: 0.45 }));
    k.kutu(12, 0.6, 2.7, 'mermer', -0.3, 8.7, 15.6, 0, BA); for (const x of [-5, -2.3, -1.6, 1, 1.7, 4.4]) sutun(k, x, 2.2, 16.3, 6.5, 0.32, 'mermer', { renk: BA, n: 8 }); k.kutu(12, 0.9, 0.2, 'mermer', -0.3, 9.3, 16.7, 0, BA);
  }
  if (L < 2) { k.kutu(13, 2.2, 5, 'mermer', -0.3, 0, 16, 0, '#c4bbaa'); if (!L) for (let i = 0; i < 6; i++) k.kutu(8, 2.1 - i * 0.35, 0.4, 'mermer', -0.3, 0, 18.7 + i * 0.4, 0, '#c9c0af'); }
  if (L < 2) supur(k, dikPlan(-104, 12, 104, 25), [[0, -3], [0, 0.12]], 'cim', { renk: '#7f9360', kapak: true });
  rihtim(k, -112, 112, 28.4, 25.6, { renk: BA, kapi: [-55, 55], h: 2.8, dolu: true, bosluk: [[-82, -71], [71, 82]] });
  for (const s of [-1, 1]) k.icinde([s * 76.5, 0.2, 24.4], 0, () => denizKosku(k));
}
/** Çadır çatılı deniz köşkü */
function denizKosku(k: Kurucu) {
  const L = k.lod, r = 4.4; if (L === 2) { donel(k, [[r, -1], [r, 4.4]], 6, 'mermer', { renk: BA, koseli: true }); donel(k, [[r + 0.6, 4.4], [1, 6.6], [0, 9.6]], 6, 'mermer', { renk: '#d8d0c1', koseli: true }); return; }
  for (let i = 0; i < 8; i++) { const f = (i * PI) / 4, t = r * Math.cos(PI / 8), w = 2 * r * Math.sin(PI / 8); k.icinde([Math.sin(f) * t, 0, Math.cos(f) * t], f, () => { cephe(k, dik(w, 4.5), [{ x: 0, y: 0.9, w: 1.3, h: 1.7, tip: 'sivri', bol: [2, 3] }], { mal: 'mermer', renk: BA, derin: 0.3, sove: 0.2 }); if (!L) k.kutu(0.4, 5, 0.4, 'mermer', -w / 2, 0, 0, 0, BM); }); }
  donel(k, L ? [[r + 0.5, 4.4], [2.4, 5.4], [1, 7], [0, 9.8]] : [[r, 4.3], [r + 0.75, 4.75], [r + 0.7, 4.95], [3.4, 5.35], [2.2, 6.1], [1.3, 7.2], [0.7, 8.4], [0.3, 9.6]], 8, 'mermer', { renk: '#d8d0c1', koseli: true }); if (!L) donel(k, [[0.3, 9.5], [0.55, 9.9], [0.2, 10.3], [0, 11.2]], 6, 'altin');
}

// ---------------------------------------------------------------- Çırağan
const CM = '#d6cab5', CA = '#e8dfcf', CD = '#86b3a0';
const CIR: N2[] = [[-62.6, 24], [-62.6, -18.6], [59.5, -18.6], [59.5, 24.4], [28.2, 24.4], [28.2, 20.5], [16.7, 20.5], [16.7, 24.2], [-20, 24.2], [-20, 20.2], [-31.6, 20.2], [-31.6, 24]];
function ciragan(k: Kurucu) {
  const L = k.lod, kat: Kat[] = [{ h: 4, w: 1.1, ph: 1.1, y: 1.4, tip: 'duz' }, { h: 7.2, w: 1.7, ph: 4.2, y: 1 }, { h: 7.4, w: 1.7, ph: 4.5, y: 1, tip: 'kemer' }];
  const H = kutle(k, CIR, { kat, ara: 3.7, arkaAra: 5.6, renk: CM, acik: CA, dam: '#8fb5a4', taban: 0.8, on: one(CIR, 15), sacak: 1.1, plaster: 'cift', zengin: true, uzak: dikPlan(-62.6, -18.6, 59.5, 23.5) });
  for (const [x0, x1, h] of [[-61.5, -32, 3.6], [-20.5, 17, 4.4], [29, 58.5, 3.6]]) cati(k, x0, -17.5, x1, 22.5, H + 0.9, h, CD, 3); for (const [x0, x1] of [[-33, -19.5], [16, 30]]) cati(k, x0, -17, x1, 19, H + 0.8, 1.4, CD);
  if (!L) { // girintilerde somaki sütunlu localar
    for (const x of [-25.8, 22.45]) for (const y of [4.8, 12]) { for (const s of [-4.6, -1.7, 1.7, 4.6]) sutun(k, x + s, y, 23, 6.2, 0.3, 'mermer', { renk: '#b98f7e', n: 8 }); k.kutu(11.4, 0.7, 3.6, 'mermer', x, y + 6.2, 22.2, 0, CA); k.kutu(11.4, 0.9, 0.18, 'mermer', x, y + 0.02, 23.4, 0, CA); }
    // orta merdiven: iki kollu
    for (const s of [-1, 1]) for (let i = 0; i < 10; i++) k.kutu(1.05, 4.7 - i * 0.46, 3.2, 'mermer', -1.6 + s * (4.5 + i * 1), 0, 27.4, 0, '#d2c8b7');
  }
  if (L < 2) { k.kutu(8.2, 4.8, 5.4, 'mermer', -1.6, 0, 26.6, 0, CA); k.icinde([-1.6, 0, 29.32], 0, () => cephe(k, dik(3.4, 3.4), [{ x: 0, y: 0, w: 2, h: 1.5, dolgu: 'tas', renk: '#3f3a34' }], { mal: 'mermer', renk: CA, derin: 0.3 })); }
  if (L < 2) { supur(k, dikPlan(-76, 23, 74, 46), [[0, -3], [0, 0.14]], 'tas', { renk: '#c6bcaa', kapak: true }); for (const s of [-1, 1]) for (const [a, b] of [[14, 40], [43, 70]]) { const x = -1.6 + (s * (a + b)) / 2, w = b - a; k.kutu(w, 0.42, 8, 'tas', x, 0, 37, 0, '#b8ae9c'); k.kutu(w - 0.8, 0.5, 7.2, 'cim', x, 0, 37, 0, '#7a9360'); if (!L) for (let i = 0; i < 5; i++) for (const z of [34.4, 39.6]) donel(k, [[0.9, 0.4], [1.05, 1.2], [0.6, 2], [0, 2.3]], 7, 'cim', { x: x + ((i + 0.5) / 5 - 0.5) * (w - 1.4), z, renk: '#5d7c48' }); } }
  rihtim(k, -82, 78, 51.5, 46.5, { renk: CA, kapi: [], h: 1.7, dolu: true, bosluk: [[-5, 2]] });
}
export const BEYLERBEYI: Simge = { id: 'beylerbeyi-sarayi', yaricap: 118, yukseklik: 21, duzluk: 60, kur: (k) => { k.icinde([0, 0, 0], Math.atan2(-0.6, -0.8), () => beylerbeyi(k)); } };
export const CIRAGAN: Simge = { id: 'ciragan', yaricap: 130, yukseklik: 26, duzluk: 80, kur: (k) => { k.icinde([-45, 0, 25], 0.4113, () => ciragan(k)); } };

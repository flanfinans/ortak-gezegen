/** Sultanahmet Camii: dört yarım kubbeli piramit kütle, altı yivli minare, 30 kubbeli avlu, iki katlı yan revaklar, hünkâr kasrı */
import type { Kurucu, Simge } from '../motor/kurucu';
import { avlu, harim, klasikUst, yanRevak, type Klasik } from './klasik';
import { agirlikKulesi, cephe, dik, dikPlan, diz, kenarlar, kirma, minare, PI, silme, supur } from './yardimci-tarihi';

const T = '#cfc6b4', K = '#8a959b', KK = '#6c767c', KF = '#d6cfbf';
const UST: Klasik = { R: 13.9, h: 8.6, yk: 31, kh: 5.2, kn: 28, a: 14.3, dam: 16, yarim: [true, true, true, true], yr: 10.8, yy: 21.4, ykh: 3.2, yh: 5.6, yn: 12, eks: [2, 2, 2, 2], on: [11.5, 1.6], er: 4.7, ekh: 3, eh: 2.3, kr: 3.7, ky: 31.8, tepe: 31.2, dip: 24.6, kose: { x: 21.6, z: 21.4, r: 4.9, kh: 2.9, h: 3.3 }, renk: T, kursun: K, koyu: KK, kasnak: KK, kasnakMal: 'kursun', kafes: KF, cam: '#2a3136', alem: 6.4 };

function kur(k: Kurucu) {
  const L = k.lod;
  if (L < 2) supur(k, dikPlan(-38, -86, 38, 34), [[0, -3], [0, 0.2]], 'tas', { renk: '#b9b0a0', kapak: true });
  harim(k, dikPlan(-27.9, -27.4, 27.9, 28.6), 16, { renk: T, kursun: K, kafes: KF, ara: 4.7, payanda: 1.5, atla: [0], sade: [1, 3] });
  klasikUst(k, UST);
  if (L < 2) for (let i = 0; i < 4; i++) k.icinde([0, 0, 0.4], (i * PI) / 2, () => { for (const s of [-1, 1]) agirlikKulesi(k, s * 13.6, 15.8, 25.9, 1.25, 3.6, 'tas', T, KK); }); // dam kenarı kulecikleri
  for (const s of [-1, 1]) { k.icinde([s * 32.6, 0, 1], (s * PI) / 2, () => yanRevak(k, 9, 5.7, 4.7, 6.6, 4.8, T, K)); }
  avlu(k, { x: 32.5, z0: -82.5, z1: -27.4, der: 8.6, h: 11, nx: 7, nz: 6, r: 2.75, renk: T, kursun: K, kafes: KF, sonH: 11.6 });
  const m = { r: 1.95, mal: 'tas' as const, renk: '#d6cebd', kulahRenk: '#7b868d', n: 11, alem: 2.6, cik: 1.05 };
  for (const s of [-1, 1]) { minare(k, s * 31.2, 29.4, { ...m, h: 64.5, serefe: [22, 34.5, 46], kulah: 11.8, kursu: [2.7, 9], pabuc: 5 }); minare(k, s * 31.2, -28.6, { ...m, h: 64.5, serefe: [22, 34.5, 46], kulah: 11.8, kursu: [2.7, 12.5], pabuc: 4 }); minare(k, s * 30.6, -80.4, { ...m, r: 1.75, h: 55, serefe: [25.5, 38], kulah: 10.5, kursu: [2.4, 12], pabuc: 4 }); }
  // hünkâr kasrı ve rampası (kuzeydoğu köşe)
  const p = dikPlan(40, 23.5, 60.4, 42.6); if (L === 2) supur(k, p, [[0, -3], [0, 10]], 'tas', { renk: T, kapak: true, kapakMal: 'kursun', kapakRenk: K });
  else { kenarlar(k, p, 0, (w) => cephe(k, dik(w, 13, -3), [...diz(5, w - 2, { y: 5.6, w: 1.4, h: 2.1, tip: 'duz', bol: [2, 2] }), ...diz(4, w - 3, { y: 1, w: 1.5, h: 2.3, tip: 'sivri' })], { renk: '#c3b59f', derin: 0.35 })); silme(k, p, 9.4, 0.7, 0.7, 'ahsap', '#8a7a66', 'kat'); kirma(k, 50.2, 10, 33, 22.6, 21.4, 3.2, 'kursun', K); k.kutu(8.2, 9.6, 5, 'tas', 36, -3, 25.6, 0, T); }
}
export const SULTANAHMET: Simge = { id: 'sultanahmet', yaricap: 98, yukseklik: 64, duzluk: 80, kur: (k) => { k.icinde([5.75, 0, 17.5], 0.8093, () => kur(k)); } };
